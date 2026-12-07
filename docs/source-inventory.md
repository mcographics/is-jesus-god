# Phase Two source inventory

For the current Bible Reader editions and the disposition of each supplied translation file, see the [translation integration audit](translation-integration-audit.md). The entries below record earlier import decisions and original-language resources.

This inventory distinguishes the text corpus, its annotation files, dictionary files, alignments, and commentary. The app only publishes the narrow subset identified as imported below. Files that are merely present in `Data/` are not treated as cleared for reuse.

## Imported pilot

| Stable source ID | Exact work / edition | Version, format, coverage | Redistribution status and use |
| --- | --- | --- | --- |
| `webp` | *World English Bible, Protestant edition* (WEBP) | Official eBible USFM archive `Data/bible/engwebp_usfm.zip`; 2020 stable text edition, source files dated 2026-11-24; 66 Protestant canon books, 1,189 chapters, 31,103 numbered verse labels. Five verse labels are omitted in this edition and carry source notes. Generated chapter data is `src/data/webp-bible.json`; import report is `reports/webp-import-report.json`. | eBible's edition details mark the WEBP text public domain and permit copying/redistribution; the translation name remains subject to eBible's trademark caveat. Source and archive provenance are preserved in the generated data. |
| `bhsa-v3` | *Biblia Hebraica Stuttgartensia Amstelodamensis* (BHSA), Text-Fabric v3 | Written 2017-10-10; Text-Fabric node features and `oslots` edges; Hebrew Bible dataset with Hebrew and Aramaic; pilot is Deuteronomy 6:4 only | The supplied README licenses the dataset CC BY-NC 4.0 and requires attribution to DOI `10.17026/dans-z6y-skyh`. BHSA says the text follows BHS, © 1977 and 1997 Deutsche Bibelgesellschaft. This pilot is non-commercial; commercial use is not cleared. The exact pointed surface forms and source morphology are retained. |
| `n1904-v1.0.0` | *Greek New Testament*, Nestle 1904, seventh edition (1913 reprint) | Text-Fabric v1.0.0, published 2024-07-27; Greek New Testament; source `unicode`, `lemma`, `strong`, part-of-speech and morphology features; pilot is John 1:1 | The supplied N1904 package includes an MIT license for CBLC. Attribution and DOI `10.5281/zenodo.13117911` are recorded. Its README describes the transcription and morphology provenance. |
| `strong-hebrew-osis` | James Strong's Hebrew dictionary (1894 text) in Open Scriptures OSIS XML | Supplied `StrongHebrewG.xml`; latest revision metadata in the file is 2010-05-24; Hebrew Strong entries | The XML marks the Strong dictionary work public domain, but the same file also contains TWOT/BDB outlines and KJV-related material. The importer uses only entry lemma, transliteration, `explanation`, and `exegesis`; it excludes numbered outlines, KJV renderings, and other works. Ambiguous BHSA lemma matches remain unlinked. |
| `strong-greek-xml-1.4` | James Strong's Greek dictionary (1890 text), XML 1.4 | Supplied `strongsgreek.xml`; source release dated 2007-09-14; Greek Strong entries | Its prologue identifies the dictionary text as public domain. The importer uses Greek lemma/transliteration and Strong definition/derivation fields, and excludes `kjv_def`. |
| `reviewed-alignments-v1` | Project-authored WEBP ↔ original-language pilot links | Explicit JSON span groups for Deuteronomy 6:4 and John 1:1 only | This is local editorial alignment metadata, not a supplied corpus alignment. It is kept separate from source text and commentary. It records each English span, original token IDs, and source edition IDs. |

### Current alignment coverage

The supplied `strongs_bhsa_alignment.json`, `strongs_bhsa_word_alignment.json`, and `strongs_n1904_word_alignment.json` files are Strong-number keyed tables. They do not provide checked WEBP verse spans, and the local JSON files do not carry their own license or version metadata. They were not imported as verse alignments. `BHS-Strong-no` is identified as a BHSA v4c mapping, while the Hebrew pilot uses BHSA v3; its token mappings are not silently carried across versions.

The reader uses the project-authored alignments in `src/data/reviewed-alignments.json`. It supports one English phrase to multiple Greek tokens in “In the beginning” (John 1:1), multiple English words to one Hebrew token in “our God” (Deuteronomy 6:4), repeated phrases with explicit occurrence numbers, and English text without a direct token link. English text and original tokens are never aligned from word order by the importer.

The importer finds a unique Strong entry by normalized lemma only when there is exactly one candidate. In the current BHSA v3 pilot, the supplied Strong dictionary has multiple candidate entries for five Hebrew tokens; those numbers are listed in `reports/study-import-report.json` and are not attached to those word cards. The `אֱלֹהֵינוּ` token has a unique H430 mapping. N1904 Strong numbers come from that dataset's own `strong.tf` feature. Search-normalized strings are stored separately and are never used for display.

No supplied file provides a reviewed phrase-level grammar explanation. The site therefore displays only token-level tags and does not publish a phrase-level grammar claim.

## Present but not imported

### Translation files

The following supplied Word files are present in `Data/translations/`:

`akjv.docx`, `asv.docx`, `bib.docx`, `blb.docx`, `dbt.docx`, `drb.docx`, `erv.docx`, `jps.docx`, `kjv.docx`, `slt.docx`, `wbt.docx`, and `ylt.docx`.

Their Office metadata identifies Bible Hub / John Isett as document author or creator metadata, but does not provide a reliable publisher, exact edition statement, version date, or redistribution grant. The file-name abbreviations alone are not accepted as proof of the precise edition or its rights. These files remain out of the site until those details are supplied and verified.

Also present, but not imported:

- `geneva_bible1560.pdf` and `geneva_bible1560_reader.json`: filenames identify a Geneva Bible 1560 reader, but the supplied files do not establish a complete provenance and redistribution license for their text/data.
- `The Holy Bible (1791).pdf`, `The Holy Bible (1803).pdf`, `The holy bible (1863).pdf`, and `The Holy Bible (1887).pdf`: scans are present, but file names alone do not establish the exact printing, scan rights, or permission to redistribute extracted text.
- `The New King James Version Study Bible.pdf`: copyrighted modern edition/study material; not imported.
- `link_index.json`: index file with no independent source or redistribution metadata; not imported.

### Other supplied materials

- `Data/strongs/strongs-dictionary.xhtml` is identified in its own header as GPL 3.0 and combines material from multiple sources. It is not imported.
- `Data/strongs/kjv-HG num/` documents a scraped KJV-with-tags source and does not state a redistribution license. It is not imported.
- `Data/cross-references/cross_references.txt` identifies OpenBible.info, CC BY, and the 2025-12-29 snapshot in its TSV header. The reader loads it when requested and sorts results by the supplied votes. Range links open the start verse.
- `Data/strongs/package.json` identifies the Open Scriptures package as version 1.0.2, but has no package-level license field; rights are assessed against the specific XML files and fields above, not inferred from the package name.

## Reimport and validation

The repeatable importer is `scripts/import-study-sources.py`. It reads only the listed Text-Fabric feature files and dictionary XML fields, checks the exact BHSA/N1904 versions and reviewed node IDs, validates the alignments against the existing WEBP source records, and writes:

- `src/data/interlinear-study.json` — the small browser dataset, with exact display tokens, separate normalized search fields, morphology, Strong metadata, and source records.
- `reports/study-import-report.json` — checked references, token/group counts, missing verses, ambiguous mappings, invalid tags, and unaligned English ranges.

Run `python scripts/import-webp-bible.py` from the project root to rebuild the full WEBP chapter data and report from the approved archive. Run `npm run import:study` to rebuild the supplied Hebrew/Greek pilot after placing the supplied `Data/` folder beside the app. The source data in `Data/` is read-only input to these commands; the importers do not rewrite it.

## Conversational research audit

- WEBP and the public-domain eBible ASV (1901) each have 66 books and 1,189 chapters. The ASV import contains 31,102 verse labels. The reader keeps edition selection in the URL. Conversation quotations use WEBP, with ASV comparison available per citation.
- BHSA v3 native browsing has 23,213 verse records in 39 books, including 270 verses with Aramaic tokens. N1904 v1.0.0 native browsing has 7,943 verse records in 27 books. Source word forms are joined with spaces for display. Native numbering is kept separate from WEBP/ASV numbering; the application does not infer an English alignment from matching verse numbers.
- Reviewed English word alignments still cover Deuteronomy 6:4 and John 1:1 only. Pronunciation and broader occurrence mapping are unavailable. Strong's loads 8,674 Hebrew and 5,624 Greek dictionary entries, with number and definition lookup. Ambiguous Hebrew mappings remain unresolved.
- Cross-references use the supplied 2025-12-29 OpenBible.info snapshot. Range destinations open their first verse. The app fetches the reference file only when requested.
- Local answer synthesis verifies quotations against the selected corpus record. It supports explicit passage references, selected concept summaries, reviewed theological commentary, and full-corpus lexical retrieval. It has no embedding index or language model. General historical research, comparative religious databases, and broad semantic reasoning are outside the current evidence base. Follow-up context is limited to the previous question where supported.
- Remaining supplied translation documents, scans, and unmatched alignment tables retain the provenance limitations listed above.

Rebuild the edition assets with `python scripts/import-asv-bible.py` and `python scripts/import-original-verses.py`.

## Interactive Reader

English hover previews and word buttons require a reviewed alignment in WEBP and a verbatim matching span. The supported passages remain Deuteronomy 6:4 and John 1:1. The Reader stores the highlighting preference in the browser. Original-language interlinear controls remain available when English highlighting is turned off.

The optional N1904 concordance is built by `python scripts/import-n1904-occurrences.py` from the original corpus's own Strong and reference features. It contains 5,339 tagged numbers and 109,855 number/verse pairs. Results open the native Greek verse and do not infer links in other translation editions. Hebrew occurrence lists use only reviewed references. The supplied dictionary and morphology records do not provide independently verified pronunciation or a comprehensive contextual sense index.

Cross-references can be explored within the Scripture panel and keep the selected Reader edition. The Reader opens a new location only when requested via Open in Bible Reader.
