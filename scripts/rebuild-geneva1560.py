#!/usr/bin/env python3
"""Extract private OCR evidence and compile reviewed verse records from the exact 1560 scan."""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

SCAN_SHA256 = 'cbd51c9e50eb81103f72988db83de9f200780404e385466ffd53e9f18fafec55'
SOURCE = 'https://archive.org/details/1560-the-geneva-bible'
SCAN_PAGES = 1224
LABEL = re.compile(r'[1-9]\d*[a-z]?(?:[-–][1-9]\d*[a-z]?)?\Z')
BOOK_ID = re.compile(r'[1-4A-Z][A-Z][A-Z0-9]\Z')


def sha256(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def verify_scan(path):
    if sha256(path) != SCAN_SHA256:
        raise ValueError('Wrong facsimile: SHA-256 does not match the exact 1560 source')


def review_pages(path, output, first, last, jobs, dpi):
    import fitz
    verify_scan(path)
    if not 1 <= first <= last <= SCAN_PAGES or not 72 <= dpi <= 600:
        raise ValueError('Invalid page range or rendering resolution')
    if jobs < 1 or jobs > 16:
        raise ValueError('Job count must be between 1 and 16')
    with fitz.open(path) as scan:
        if scan.page_count != SCAN_PAGES:
            raise ValueError('Unexpected scan page count')
    output.mkdir(parents=True, exist_ok=True)
    run = dict(source=SOURCE, sha256=SCAN_SHA256, dpi=dpi,
               tesseract=subprocess.check_output(['tesseract', '--version'], text=True).splitlines()[0],
               format='page PNG + Tesseract TSV; unchecked, not reader data')
    manifest = output / 'evidence.json'
    if manifest.exists() and json.loads(manifest.read_text(encoding='utf-8')) != run:
        raise ValueError('Evidence directory has a different scan/rendering configuration')
    write_json(manifest, run)
    env = {**os.environ, 'OMP_THREAD_LIMIT': '1'}

    def extract(number):
        stem = f'page-{number:04d}'
        image = output / f'{stem}.png'
        tsv = output / f'{stem}.tsv'
        if image.exists() and tsv.exists():
            return
        with fitz.open(path) as scan:
            pixmap = scan[number - 1].get_pixmap(dpi=dpi, colorspace=fitz.csGRAY, alpha=False)
            image.write_bytes(pixmap.tobytes('png'))
        evidence = subprocess.run(['tesseract', str(image), 'stdout', '-l', 'eng',
                                   '--psm', '11', 'tsv'], env=env,
                                  check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout
        if not evidence.startswith(b'level\tpage_num'):
            raise ValueError(f'Unexpected OCR output on PDF page {number}')
        temporary = tsv.with_suffix('.tmp')
        temporary.write_bytes(evidence)
        temporary.replace(tsv)

    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        for _ in pool.map(extract, range(first, last + 1)):
            pass


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')


def validate_span(value):
    if (not isinstance(value, list) or not 1 <= len(value) <= 2 or
            any(type(x) is not int or not 1 <= x <= SCAN_PAGES for x in value) or
            value != sorted(set(value)) or (len(value) == 2 and value[1] != value[0] + 1)):
        raise ValueError(f'Invalid PDF page witness: {value!r}')
    return value


def validate_text(value):
    if (not isinstance(value, str) or not value or value != ' '.join(value.split()) or
            '\ufffd' in value or '\x00' in value):
        raise ValueError('Empty, malformed, or unnormalized verse text')
    return value


def compile_reader(coverage, records):
    if coverage.get('sourceSha256') != SCAN_SHA256:
        raise ValueError('Unrecognized source checksum')
    if coverage.get('reviewStatus') != 'complete':
        raise ValueError('Reader compilation requires a complete scan-derived coverage review')
    ledger = coverage.get('pages', [])
    if ([page.get('number') for page in ledger] != list(range(1, SCAN_PAGES + 1)) or
            any(page.get('status') not in {'body', 'excluded'} or
                (page['status'] == 'excluded' and not str(page.get('reason', '')).strip())
                for page in ledger)):
        raise ValueError('All scan pages need an ordered review disposition; exclusions require a reason')
    body_pages = {page['number'] for page in ledger if page['status'] == 'body'}
    manifest = coverage['books']
    expected = {}
    order = []
    for book in manifest:
        book_id, name, chapters = book['id'], book['name'], book['chapters']
        if not BOOK_ID.fullmatch(book_id) or not name or book_id in order or not chapters:
            raise ValueError(f'Invalid or duplicate book in coverage: {book_id}')
        order.append(book_id)
        for chapter in chapters:
            n, labels = chapter['number'], chapter['labels']
            if (type(n) is not int or n < 1 or (book_id, n) in expected or not labels or
                    len(set(labels)) != len(labels) or not all(LABEL.fullmatch(label) for label in labels)):
                raise ValueError(f'Invalid or duplicate chapter/verse labels: {book_id} {n}')
            expected[book_id, n] = labels

    if not expected:
        raise ValueError('No scan-derived coverage')
    seen = {}
    for record in records:
        key = record['book'], record['chapter'], record['verse']
        chapter, label = key[:2], key[-1]
        if chapter not in expected or label not in expected[chapter] or key in seen:
            raise ValueError(f'Unexpected or duplicate verse {key}')
        if record.get('reviewed') is not True:
            raise ValueError(f'Unreviewed record at {key}')
        pages = validate_span(record['pages'])
        if not set(pages) <= body_pages:
            raise ValueError(f'Verse cites a PDF page excluded from the text: {key}')
        seen[key] = {'number': label, 'text': validate_text(record['text']), 'sourcePages': pages}
    missing = [f'{book} {chapter}:{label}' for (book, chapter), labels in expected.items()
               for label in labels if (book, chapter, label) not in seen]
    if missing:
        raise ValueError(f'{len(missing)} missing verified verse(s): {", ".join(missing[:12])}')

    return dict(translationId='gnv1560', abbreviation='GNV 1560',
                edition='Geneva Bible (1560 first edition)', language='English',
                version='Rouland Hall, Geneva, 1560; reviewed body-text transcription',
                sourcePage=SOURCE, sourceFile='1560 The Geneva Bible.pdf', sourceSha256=SCAN_SHA256,
                license='Public-domain 1560 scripture text; scan and modern front matter not distributed.',
                books=[dict(id=book['id'], name=book['name'], chapters=[
                    dict(number=chapter['number'], verses=[
                        seen[book['id'], chapter['number'], label] for label in chapter['labels']
                    ]) for chapter in book['chapters']]) for book in manifest])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest='action', required=True)
    evidence = actions.add_parser('pages')
    evidence.add_argument('pdf', type=Path)
    evidence.add_argument('output', type=Path)
    evidence.add_argument('--first', type=int, default=1)
    evidence.add_argument('--last', type=int, default=SCAN_PAGES)
    evidence.add_argument('--jobs', type=int, default=4)
    evidence.add_argument('--dpi', type=int, default=220)
    reader = actions.add_parser('compile')
    reader.add_argument('pdf', type=Path)
    reader.add_argument('coverage', type=Path)
    reader.add_argument('reviewed_verses', type=Path, help='One independently checked verse record per JSON line.')
    reader.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.action == 'pages':
        review_pages(args.pdf, args.output, args.first, args.last, args.jobs, args.dpi)
    else:
        verify_scan(args.pdf)
        coverage = json.loads(args.coverage.read_text(encoding='utf-8'))
        with args.reviewed_verses.open(encoding='utf-8') as verses:
            dataset = compile_reader(coverage, (json.loads(line) for line in verses if line.strip()))
        write_json(args.output, dataset)


if __name__ == '__main__':
    main()
