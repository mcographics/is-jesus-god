"""Index native N1904 verse occurrences by its own Strong annotation."""
import json
import re
import runpy
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1]
helper = runpy.run_path(str(root / 'scripts/import-study-sources.py'))
base = root / 'Data/n1904/tf/1.0.0'
if helper['find_header_version'](base / 'unicode.tf') != '1.0.0':
    raise ValueError('Unexpected N1904 corpus version.')
first, last = helper['read_tf_ranges'](base / 'otype.tf')['word']
refs = helper['read_tf_nodes'](base / 'ref.tf', stop_after=last)
strongs = helper['read_tf_nodes'](base / 'strong.tf', stop_after=last)
index = defaultdict(dict)
for node, number in strongs.items():
    ref = re.fullmatch(r'(\w+) (\d+):(\d+)!\d+', refs.get(node, ''))
    if first <= node <= last and number.isdigit() and int(number) > 0 and ref:
        key = f'G{int(number)}'
        verse = ' '.join(ref.groups())
        index[key][verse] = index[key].get(verse, 0) + 1
target = root / 'src/data/n1904-occurrences.json'
target.write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'{len(index)} tagged Strong numbers; {sum(len(verses) for verses in index.values())} number/verse pairs')
