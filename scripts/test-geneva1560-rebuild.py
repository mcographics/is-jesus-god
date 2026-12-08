"""Unittest for the exact-scan compiler and its checked editorial checkpoint."""
import json
import runpy
import unittest
from pathlib import Path

script = Path(__file__).with_name('rebuild-geneva1560.py')
tools = runpy.run_path(str(script))
compile_reader = tools['compile_reader']
SAMPLE = script.parent.parent / 'reports/geneva-1560/reviewed-opening-verses.ndjson'


class GenevaRebuild(unittest.TestCase):
    def setUp(self):
        self.records = [json.loads(line) for line in SAMPLE.read_text(encoding='utf-8').splitlines()]
        self.genesis = [verse for verse in self.records if verse['book'] == 'GEN']
        self.coverage = dict(
            sourceSha256=tools['SCAN_SHA256'], reviewStatus='complete',
            pages=[dict(number=n, status='body') for n in range(1, tools['SCAN_PAGES'] + 1)],
            books=[dict(id='GEN', name='Genesis', chapters=[
                dict(number=1, labels=[verse['verse'] for verse in self.genesis])
            ])],
        )

    def test_compiles_reviewed_fixture_preserving_witness(self):
        edition = compile_reader(self.coverage, self.genesis)
        verses = edition['books'][0]['chapters'][0]['verses']
        self.assertEqual(edition['translationId'], 'gnv1560')
        self.assertEqual(verses[6]['sourcePages'], [7])
        self.assertIn('parted the waters', verses[6]['text'])
        self.assertNotIn('separated the waters', verses[6]['text'])
        self.assertTrue(any(v['book'] == 'PSA' and v['chapter'] == 23 and v['verse'] == '1' for v in self.records))

    def test_rejects_incomplete_page_review(self):
        self.coverage['pages'].pop()
        with self.assertRaisesRegex(ValueError, 'ordered review disposition'):
            compile_reader(self.coverage, self.genesis)

    def test_rejects_missing_verse(self):
        with self.assertRaisesRegex(ValueError, 'missing verified verse'):
            compile_reader(self.coverage, self.genesis[1:])

    def test_rejects_duplicate_and_unreviewed_verses(self):
        with self.assertRaisesRegex(ValueError, 'duplicate verse'):
            compile_reader(self.coverage, [*self.genesis, self.genesis[0]])
        self.genesis[0]['reviewed'] = False
        with self.assertRaisesRegex(ValueError, 'Unreviewed record'):
            compile_reader(self.coverage, self.genesis)

    def test_rejects_wrong_source_or_excluded_page(self):
        self.coverage['pages'][6].update(status='excluded', reason='test exclusion')
        with self.assertRaisesRegex(ValueError, 'excluded from the text'):
            compile_reader(self.coverage, self.genesis)
        self.coverage['sourceSha256'] = 'a' * 64
        with self.assertRaisesRegex(ValueError, 'Unrecognized source checksum'):
            compile_reader(self.coverage, self.genesis)


if __name__ == '__main__':
    unittest.main()
