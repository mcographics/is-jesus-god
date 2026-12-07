"""Import the public-domain eBible.org 1901 ASV archive."""
import json
import runpy
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parse_book = runpy.run_path(str(root / 'scripts/import-webp-bible.py'))['parse_book']
webp = json.loads((root / 'src/data/webp-bible.json').read_text(encoding='utf-8'))
order = {book['id']: index for index, book in enumerate(webp['books'])}
with zipfile.ZipFile(root / 'Data/bible/eng-asv_usfm.zip') as archive:
    files = [name for name in archive.namelist()
             if name.endswith('.usfm') and name.split('-', 1)[-1][:3] in order]
    books = sorted((parse_book(archive, name) for name in files), key=lambda book: order[book['id']])
if [book['id'] for book in books] != list(order) or sum(len(book['chapters']) for book in books) != 1189:
    raise ValueError('Incomplete ASV canon')
data = dict(translationId='asv', edition='American Standard Version (1901)',
            version='eBible edition updated 2026-10-30', sourcePage='https://ebible.org/bible/details.php?id=eng-asv',
            sourceArchive='https://ebible.org/Scriptures/eng-asv_usfm.zip', license='Public domain', books=books)
(root / 'src/data/asv-bible.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
print(len(books), sum(len(chapter['verses']) for book in books for chapter in book['chapters']))
