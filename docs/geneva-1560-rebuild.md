# Geneva Bible, 1560: rebuilding the exact scan

**Status:** transcription in progress. No Geneva edition is registered in the Reader, Compare, or search. Do not register an edition until the exact-scan review is complete.

## Source and reason to rebuild

The supplied 1,224-page PDF is byte-for-byte the [Internet Archive facsimile](https://archive.org/details/1560-the-geneva-bible). The [archive metadata](https://archive.org/metadata/1560-the-geneva-bible) and the supplied file agree on byte size (271,526,627) and SHA-1 (`65c15703340ce46231589e993d6df8a335ae1475`). The supplied copy's SHA-256 is pinned by the tooling. The title page identifies the Rouland Hall printing at Geneva in 1560. Publish only the public-domain scripture body, not the image scan or its modern 2004 front matter. The Archive item metadata does not state that the entire PDF is CC0.

The supplied reader JSON has 30,940 records and omits verse label 1 in all 150 Psalms. Treat this as a genuine source mismatch, not a numbering offset: Psalm 1:2 and Psalm 23:2 already contain the second verses. The missing openings are printed on PDF pages 475 and 483 respectively. Genesis 1:7 in PDF page 7 says “parted the waters” where the JSON says “separated the waters.” Genesis 1:6 has “middes” in the scan, “mids” in JSON. The JSON matches the [1599 transcription](https://ebible.org/enggnv/GEN01.htm) at both of those readings. It must not supply text or fill gaps in the 1560 edition.

## Local page review

1. Use Python 3.11+, PyMuPDF and Tesseract with the English language data. Keep the PDF, rendered pages and unchecked OCR out of Git and out of site assets.
2. Start with the Genesis witness pages. The page output includes a checksum/configuration manifest, images, and coordinate-preserving TSV with confidence values. The same range is safe to run again; complete pages are skipped and no verse text is inferred from OCR.
   ```sh
   python scripts/rebuild-geneva1560.py pages /path/to/geneva_bible1560.pdf /path/to/private/1560-evidence --first 7 --last 8
   ```
3. Repeat with the next source page ranges. Transcribe the two main scripture columns in reading order, consulting the images; exclude notes, running heads, catchwords, chapter arguments, and modern matter. Record the printed chapter/verse labels, join words split only by line wrapping, and preserve historical spelling. Normalize long s to s for display, expanding marked scribal abbreviations only where the reading is clear. Record uncertain readings separately, never replace with another translation. Track books and labels from the scan, including separately bound sections, rather than treating the 66-book supplied JSON or modern numbering as the expected coverage.
4. Record one JSON object per checked verse with `book` (the app's USFM book ID), `chapter` (integer), `verse` (printed label string), `text` (body text), `pages` (one PDF page or two consecutive PDF pages), and `reviewed: true`. Keep the PDF page numbers one-based. Document every physical page in a scan-derived coverage JSON: `sourceSha256`, `reviewStatus` (only set to `complete` once checked), `pages` (ordered `{number,status}`, `body` or `excluded`, with a `reason` for exclusions), and `books` (ordered `{id,name,chapters:[{number,labels}]}`). Coverage is independent of the verse file and both are checked against the actual scan, especially first verses, chapter breaks, and page wraps.
5. Compile only after comparing all entries and resolving uncertainties. The compiler rejects the wrong PDF, incomplete page dispositions, missing/duplicate/unreviewed labels, or invalid page witnesses. These tests do not replace editorial verification.
   ```sh
   python scripts/rebuild-geneva1560.py compile /path/to/geneva_bible1560.pdf coverage.json reviewed-verses.jsonl /path/to/private/gnv1560.json
   ```
6. After review, register the generated JSON and attribution in the edition catalog; test exact verse lookup, all-editions search, and Compare. Do not upload the PDF or raw OCR.

## Rebuild checkpoint

PDF pages 7–8 were rendered and machine-readable review coordinates generated. Genesis 1:1–7, Psalm 1:1, and Psalm 23:1 were checked against the page images and entered as a small [editorial checkpoint](../reports/geneva-1560/reviewed-opening-verses.ndjson). This is not a full chapter or a Reader edition. The “parted” reading in Genesis 1:7 is a regression guard against substitution. All other pages and verses remain to be transcribed or reviewed.
