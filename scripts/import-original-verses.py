"""Export native verse labels and source word forms; no English alignment is inferred."""
import json
import re
import runpy
from bisect import bisect_right
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1]
helpers = runpy.run_path(str(root / 'scripts/import-study-sources.py'))
nodes, ranges, slots = (helpers[name] for name in ('read_tf_nodes', 'read_tf_ranges', 'parse_ranges'))

def write(name, data):
    count = sum(len(verses) for chapters in data.values() for verses in chapters.values())
    (root / f'src/data/{name}-verses.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    print(name, len(data), count)

bhsa = root / 'Data/bhsa/tf/3'
types = ranges(bhsa / 'otype.tf')
verse_start, verse_end = types['verse']
bounds = nodes(bhsa / 'oslots.tf')
labels = {kind: nodes(bhsa / f'{kind}.tf') for kind in ('book', 'chapter', 'verse')}
text = nodes(bhsa / 'text.tf', stop_after=types['word'][1])
language = nodes(bhsa / 'language.tf', stop_after=types['word'][1])

def starts(kind):
    lo, hi = types[kind]
    return sorted((int(re.match(r'\d+', bounds[node])[0]), labels[kind][node]) for node in range(lo, hi + 1))

book_starts, chapter_starts = starts('book'), starts('chapter')
book_keys, chapter_keys = [x[0] for x in book_starts], [x[0] for x in chapter_starts]
hebrew = defaultdict(lambda: defaultdict(dict))
aramaic_count = 0
for node in range(verse_start, verse_end + 1):
    words = [slot for slot in slots(bounds[node]) if slot in text]
    if not words:
        continue
    first = words[0]
    book = book_starts[bisect_right(book_keys, first) - 1][1]
    chapter = chapter_starts[bisect_right(chapter_keys, first) - 1][1]
    is_aramaic = any(language.get(word, '').lower() == 'aramaic' for word in words)
    aramaic_count += is_aramaic
    verse = labels['verse'][node]
    if verse in hebrew[book][chapter]:
        raise ValueError(f'Duplicate BHSA verse {book} {chapter}:{verse}')
    hebrew[book][chapter][verse] = [' '.join(text[word] for word in words), 'Aramaic present' if is_aramaic else 'Hebrew']
write('bhsa', hebrew)
print('Verses containing Aramaic', aramaic_count)

greek = defaultdict(lambda: defaultdict(dict))
n1904 = root / 'Data/n1904/tf/1.0.0'
word_end = ranges(n1904 / 'otype.tf')['word'][1]
text = nodes(n1904 / 'unicode.tf', stop_after=word_end)
groups = defaultdict(list)
for node, ref in nodes(n1904 / 'ref.tf', stop_after=word_end).items():
    match = re.fullmatch(r'(\w+) (\d+):(\d+)!\d+', ref)
    if match and node in text:
        groups[match.groups()].append(text[node])
for (book, chapter, verse), words in groups.items():
    greek[book][chapter][verse] = [' '.join(words), 'Greek']
write('n1904', greek)
