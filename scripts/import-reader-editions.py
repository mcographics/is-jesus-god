"""Audit supplied translation files and build Reader editions from attributed sources."""
import hashlib
import json
import re
import sys
import runpy
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / 'src/data'
supplied = root / 'Data/translations'
archives = root / 'Data/bible'
webp = json.loads((data / 'webp-bible.json').read_text(encoding='utf-8'))
canon = {book['id']: book['name'] for book in webp['books']}
titles = {name.casefold(): code for code, name in canon.items()}
titles.update({'psalms': 'PSA', 'psalm': 'PSA', 'songs': 'SNG', 'song of songs': 'SNG', 'song of solomon': 'SNG'})
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
PD = 'Public domain, as identified by the source distributor.'
registry = [
    ('kjv', 'KJV', 'King James Version (standardized 1769)', 'eng-kjv2006', 'kjv.docx'),
    ('asv', 'ASV', 'American Standard Version (1901)', 'eng-asv', 'asv.docx'),
    ('dby', 'DBY', 'Darby Translation', 'engDBY', 'dbt.docx'),
    ('dra', 'DRA', 'Douay-Rheims American Edition (1899)', 'engDRA', 'drb.docx'),
    ('rv', 'RV', 'Revised Version with Apocrypha (1895)', 'eng-rv', 'erv.docx'),
    ('jps', 'JPS', 'JPS Tanakh (1917)', 'engjps', 'jps.docx'),
    ('wbt', 'WBT', 'Noah Webster Bible (1833)', 'engwebster', 'wbt.docx'),
    ('ylt', 'YLT', 'Young’s Literal Translation', 'engylt', 'ylt.docx'),
]
asset_dir = data / 'editions'
asset_dir.mkdir(exist_ok=True)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write(path, value):
    if '--check' in sys.argv:
        if value != json.loads(path.read_text(encoding='utf-8')):
            raise ValueError(f'Generated data differs from source: {path}')
        return
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2 if path.suffixes[-2:] == ['.audit', '.json'] else None) + '\n', encoding='utf-8')

def inspect(books):
    gaps, omitted, ranges = [], [], []
    missing_chapters = []
    for book in books:
        seen = set()
        for chapter in book['chapters']:
            number = chapter['number']
            if number in seen or number < 1 or not chapter['verses']:
                raise ValueError(f"Invalid chapter: {book['name']} {number}")
            seen.add(number)
            labels = [verse['number'] for verse in chapter['verses']]
            if len(labels) != len(set(labels)):
                raise ValueError(f"Duplicate labels: {book['name']} {number}")
            numbers = set()
            for verse in chapter['verses']:
                label, text = verse['number'], verse['text']
                if not re.fullmatch(r'\d+[a-z]?(?:[-–]\d+[a-z]?)?', label) or '\ufffd' in text or '\x00' in text or (not text and verse.get('status') != 'omitted'):
                    raise ValueError(f"Invalid record: {book['name']} {number}:{label}")
                parts = [int(n) for n in re.findall(r'\d+', label)]
                if len(parts) == 2:
                    ranges.append(f"{book['name']} {number}:{label}")
                numbers.update(range(parts[0], parts[-1] + 1))
                if verse.get('status') == 'omitted':
                    omitted.append(f"{book['name']} {number}:{label}")
            gaps.extend(f"{book['name']} {number}:{n}" for n in range(1, max(numbers) + 1) if n not in numbers)
        missing_chapters.extend(f"{book['name']} {n}" for n in range(1, max(seen) + 1) if n not in seen)
    if len({book['id'] for book in books}) != len(books):
        raise ValueError('Duplicate book IDs')
    return dict(books=[book['name'] for book in books], chapters=sum(len(book['chapters']) for book in books),
                verses=sum(len(chapter['verses']) for book in books for chapter in book['chapters']),
                internalVerseGaps=gaps, internalChapterGaps=missing_chapters, omitted=omitted, verseRanges=ranges)

def group(records):
    books = {}
    for code, chapter, verse, text in records:
        book = books.setdefault(code, {'id': code, 'name': canon.get(code, code), 'chapters': {}})
        book['chapters'].setdefault(int(chapter), []).append({'number': str(verse), 'text': text, **({'status': 'omitted'} if not text else {})})
    return [{**book, 'chapters': [{'number': n, 'verses': verses} for n, verses in sorted(book['chapters'].items())]} for book in books.values()]

def docx(path, interlinear=False):
    with zipfile.ZipFile(path) as archive:
        tree = ET.fromstring(archive.read('word/document.xml'))
    book = chapter = verse = None
    pieces = []
    records = []

    def finish():
        if verse is not None:
            records.append((book, chapter, verse, ' '.join(pieces).strip()))

    for para in tree.iter(W + 'p'):
        text = ''.join(t.text or '' for t in para.iter(W + 't')).strip()
        style = para.find(f'{W}pPr/{W}pStyle')
        style = style.get(W + 'val') if style is not None else ''
        heading = re.fullmatch(r'(.+?)\s+(\d+)', text)
        if heading and heading[1].casefold() in titles and not style:
            finish()
            book, chapter, verse = titles[heading[1].casefold()], heading[2], None
            pieces = []
        elif book and style not in {'foot', 'hdg', 'subhdg'}:
            spans = []
            chunk = ''
            marker_seen = False
            for run in para.iter(W + 'r'):
                rstyle = run.find(f'{W}rPr/{W}rStyle')
                value = ''.join(node.text or '' for node in run.iter(W + 't'))
                if rstyle is not None and rstyle.get(W + 'val') == 'reftext1' and re.fullmatch(r'\d+[a-z]?', value.strip()):
                    spans.append((chunk, value.strip()))
                    marker_seen = True
                    chunk = ''
                else:
                    chunk += value
            if marker_seen or (interlinear and style in {'reg', 'red', 'indent1stline', 'indent1stlinered', 'indent1', 'indentred1', 'indent2', 'indent3', 'NormalWeb'}):
                for prior, marker in spans:
                    if verse is not None and prior.strip():
                        pieces.append(prior.strip())
                    finish()
                    verse, pieces = marker, []
                if verse is not None and chunk.strip():
                    pieces.append(chunk.strip())
    finish()
    return group(records)

def usfm(path):
    parse_book = runpy.run_path(str(root / 'scripts/import-webp-bible.py'))['parse_book']
    with zipfile.ZipFile(path) as archive:
        books = []
        for name in sorted(archive.namelist(), key=lambda name: int(name.split('-',1)[0]) if re.match(r'^\d+-',name) else 999):
            if not name.endswith('.usfm') or not re.search(rb'(?m)^\\v\s+\d', archive.read(name)):
                continue
            book = parse_book(archive, name, separate_headings=True)
            if book['id'] in canon and book['name'] != canon[book['id']]:
                book['sourceName'] = book['name']
                book['name'] = canon[book['id']]
            books.append(book)
        return books

def akjv(path):
    with zipfile.ZipFile(path) as archive:
        lines = archive.read('akj-02.txt').decode('cp1252').splitlines()
    order = iter(canon)
    code = None
    records = []
    for line in lines:
        if line.startswith('['):
            code = next(order)
        elif line.strip():
            match = re.fullmatch(r'(\d+):(\d+)\s+(.+)', line)
            if match and code:
                records.append((code, *match.groups()))
            elif records and records[-1][0] == code:
                old_code, chapter, verse, text = records[-1]
                records[-1] = (old_code, chapter, verse, text + ' ' + line.strip())
            else:
                raise ValueError(f'Unexpected AKJV record: {line[:60]}')
    return group(records)

def blb(path):
    rows = path.read_text(encoding='utf-8-sig').splitlines()
    records = []
    for row in rows[3:]:
        if not row.strip():
            continue
        ref, text = row.split('\t', 1)
        match = re.fullmatch(r'(.+) (\d+):(\d+[a-z]?(?:-\d+)?)', ref)
        if not match or match[1].casefold() not in titles:
            raise ValueError(f'Unexpected BLB reference: {ref!r}')
        records.append((titles[match[1].casefold()], match[2], match[3], text))
    return group(records)

def weymouth(path):
    with zipfile.ZipFile(path) as archive:
        lines = archive.read('weymouth_nt_utf8.txt').decode('utf-8-sig').splitlines()
    order = list(canon)
    records = []
    for line in lines:
        if not line.strip() or line.startswith('#'):
            continue
        book, chapter, verse, subverse, _, text = line.split('\t', 5)
        if not re.fullmatch(r'(?:[4-5]\d|6[0-6])N', book):
            raise ValueError(f'Unexpected Weymouth book: {book}')
        records.append((order[int(book[:2])-1], chapter, verse + subverse, text))
    return group(records)

entries = []
def register(id, abbreviation, title, books, source, url, license, language='English'):
    summary = inspect(books)
    metadata = dict(translationId=id, abbreviation=abbreviation, edition=title, language=language, version=title,
                    sourcePage=url, license=license, sourceFile=str(source.relative_to(root)).replace('\\', '/'), sourceSha256=digest(source))
    if id != 'asv':
        write(asset_dir / f'{id}.json', {**metadata, 'books': books})
    entries.append({**metadata, **summary})
    print(f'{id}: {len(books)} books, {summary["chapters"]} chapters, {summary["verses"]} verse records', flush=True)

for id, abbreviation, title, archive_id, filename in registry:
    path = archives / f'{archive_id}_usfm.zip'
    register(id, abbreviation, title, json.loads((data / 'asv-bible.json').read_text(encoding='utf-8'))['books'] if id == 'asv' else usfm(path), path,
             f'https://ebible.org/bible/details.php?id={archive_id}',
             'Public domain outside the UK per eBible; UK Crown rights apply.' if id == 'kjv' else PD)
register('akjv', 'AKJV', 'American King James Version', akjv(archives / 'engelbrite-akj.zip'), archives / 'engelbrite-akj.zip',
         'https://engelbrite.com/inspiredidea.com/home/akj/index.html', 'Public domain dedication by Michael Peter (Stone) Engelbrite, 1999.')
register('blb', 'BLB', 'Berean Literal Bible (publisher’s early draft)', blb(archives / 'berean-blb.txt'), archives / 'berean-blb.txt',
         'https://berean.bible/downloads.htm', 'Public domain dedication by Berean Bible.')
register('bib', 'BIB', 'Berean Interlinear Bible (New Testament)', docx(archives / 'berean-bib.docx', True), archives / 'berean-bib.docx',
         'https://berean.bible/downloads.htm', 'Public domain dedication for official downloads by Berean Bible.', 'Greek with English glosses')
register('slt', 'SLT', 'Smith’s Literal Translation (1876 text)', docx(supplied / 'slt.docx'), supplied / 'slt.docx',
         'https://digital.pitts.emory.edu/s/digital-collections/item/13956', 'Public domain 1876 Scripture text; modern headings and notes excluded.')
register('wnt', 'WNT', 'Weymouth New Testament (Unbound edition)', weymouth(archives / 'weymouth_nt.zip'), archives / 'weymouth_nt.zip',
         'https://www.biblesupersearch.com/unbound-downloads/', 'Public-domain Weymouth text; Unbound Bible digital snapshot.')
entries.append({**{key: webp[key] for key in ('translationId', 'edition', 'version', 'sourcePage', 'license', 'language')},
                'abbreviation': 'WEBP', **inspect(webp['books'])})
write(data / 'reader-editions.json', [{key: entry[key] for key in ('translationId', 'abbreviation', 'edition')} for entry in entries])

file_mapping = {name: id for id, _, _, _, name in registry}
file_mapping.update({f'{id}.docx': id for id in ('akjv','bib','blb','slt')})
inventory = []
for path in sorted(p for p in supplied.rglob('*') if p.is_file()):
    file = path.relative_to(supplied).as_posix()
    item = dict(file=file, format=path.suffix.lower()[1:], sha256=digest(path), readerEdition=file_mapping.get(file))
    if path.suffix == '.docx':
        item['language'] = 'Greek with English glosses' if path.stem == 'bib' else 'English'
        item['abbreviation'] = path.stem.upper()
        item['title'] = next(entry['edition'] for entry in entries if entry['translationId'] == file_mapping[file])
        if path.stem == 'jps':
            item['title'] = 'JPS Tanakh Old Testament and Weymouth New Testament'
            item['readerEditions'] = ['jps', 'wnt']
        try:
            item['coverage'] = inspect(docx(path, path.stem == 'bib'))
        except ValueError as error:
            item['parseIssue'] = str(error)
        item['status'] = 'supplied Scripture text imported' if path.stem == 'slt' else 'separately sourced Reader edition'
        if path.stem == 'jps':
            item['status'] = 'JPS 1917 and Unbound Weymouth available as independent editions; original composite printing not asserted'
    elif path.name == 'geneva_bible1560_reader.json':
        raw = json.loads(path.read_text(encoding='utf-8-sig'))
        item['coverage'] = inspect(group((titles.get(book.casefold(), book), chapter, verse['num'], verse['text'])
                                        for book, record in raw.items() for chapter, detail in record['chapters'].items()
                                        for verse in detail['verses']))
        item.update(language='English', title='Geneva Bible (file-labeled 1560)', abbreviation='GNV', status='hold: exact transcription provenance, edition and redistribution of the digital text unverified')
    elif path.suffix == '.pdf':
        item.update(language='English', title='Geneva Bible (file-labeled 1560)', abbreviation='GNV', status='hold: 1560 Geneva facsimile; no verified edition-level verse extraction or scan provenance')
    elif path.name == 'link_index.json':
        raw = json.loads(path.read_text(encoding='utf-8-sig'))
        item.update(status='reference index; no Scripture text', indexedBooks=list(raw))
    else:
        item.update(status='unsupported source; manual review required')
    inventory.append(item)
write(root / 'reports/translation-inventory.audit.json', {'files': inventory, 'registered': entries})
