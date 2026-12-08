# Bible Reader translation integration audit

The [1560 Geneva rebuild](geneva-1560-rebuild.md) identifies the exact scan, documents why the supplied JSON cannot be imported, and records the new transcription checkpoint. Geneva is not a registered Reader edition.

## Inventory and disposition

The recursive scan found **15 files**: 12 DOCX, two JSON, and one PDF. These represent **14 underlying translations or interlinear editions**, counting JPS and Weymouth separately and Geneva’s two files once. The link index is not an edition.

WEBP and ASV were already available. Twelve editions were added, for **14 selectable editions**. Thirteen represent material discovered in the supplied folder. The Reader defaults to the standardized KJV text from eBible.org.

| Supplied file | Language and scope found | Reader disposition |
| --- | --- | --- |
| `akjv.docx` · American King James Version | English · 66 books, 1189 chapters, 31,102 verse records | AKJV: separately sourced Reader edition |
| `asv.docx` · American Standard Version (1901) | English · 66 books, 1189 chapters, 31,102 verse records | ASV: separately sourced Reader edition |
| `bib.docx` · Berean Interlinear Bible (New Testament) | Greek with English glosses · 27 books, 260 chapters, 7,941 verse records | BIB: separately sourced Reader edition |
| `blb.docx` · Berean Literal Bible (publisher’s early draft) | English · 27 books, 260 chapters, 7,941 verse records | BLB: separately sourced Reader edition |
| `dbt.docx` · Darby Translation | English · 66 books, 1189 chapters, 31,102 verse records | DBY: separately sourced Reader edition |
| `drb.docx` · Douay-Rheims American Edition (1899) | English · 66 books, 1189 chapters, 31,102 verse records | DRA: separately sourced Reader edition |
| `erv.docx` · Revised Version with Apocrypha (1895) | English · 66 books, 1189 chapters, 31,102 verse records | RV: separately sourced Reader edition |
| `geneva_bible1560.pdf` · Geneva Bible (file-labeled 1560) | English · 1,224-page facsimile | hold: 1560 Geneva facsimile; no verified edition-level verse extraction or scan provenance |
| `geneva_bible1560_reader.json` · Geneva Bible (file-labeled 1560) | English · 66 books, 1189 chapters, 30,940 verse records | hold: exact transcription provenance, edition and redistribution of the digital text unverified |
| `jps.docx` · JPS Tanakh Old Testament and Weymouth New Testament | English · 66 books, 1189 chapters, 31,102 verse records | JPS, WNT: JPS 1917 and Unbound Weymouth available as independent editions; original composite printing not asserted |
| `kjv.docx` · King James Version (standardized 1769) | English · 66 books, 1189 chapters, 31,102 verse records | KJV: separately sourced Reader edition |
| `link_index.json` · Verse link index | — · Reference index only | reference index; no Scripture text |
| `slt.docx` · Smith’s Literal Translation (1876 text) | English · 66 books, 1189 chapters, 31,102 verse records | SLT: supplied Scripture text imported |
| `wbt.docx` · Noah Webster Bible (1833) | English · 66 books, 1189 chapters, 31,102 verse records | WBT: separately sourced Reader edition |
| `ylt.docx` · Young’s Literal Translation | English · 66 books, 1189 chapters, 31,102 verse records | YLT: separately sourced Reader edition |

## Registered coverage

Counts use each source edition’s own books and verse labels. Internal gaps are numerical discontinuities, not automatic proof of data loss. Explicit omissions have no supplied verse text. Verse groups are retained as printed.

| Edition | Books | Chapters | Verse records | Numbering gaps | Explicit omissions | Verse groups | Source |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| KJV | 66 | 1189 | 31,102 | 0 | 0 | 0 | [King James Version (standardized 1769)](https://ebible.org/bible/details.php?id=eng-kjv2006) |
| ASV | 66 | 1189 | 31,102 | 0 | 16 | 0 | [American Standard Version (1901)](https://ebible.org/bible/details.php?id=eng-asv) |
| DBY | 66 | 1189 | 31,099 | 3 | 0 | 0 | [Darby Translation](https://ebible.org/bible/details.php?id=engDBY) |
| DRA | 73 | 1334 | 35,811 | 0 | 0 | 0 | [Douay-Rheims American Edition (1899)](https://ebible.org/bible/details.php?id=engDRA) |
| RV | 80 | 1362 | 36,878 | 5 | 42 | 5 | [Revised Version with Apocrypha (1895)](https://ebible.org/bible/details.php?id=eng-rv) |
| JPS | 39 | 929 | 23,145 | 0 | 0 | 0 | [JPS Tanakh (1917)](https://ebible.org/bible/details.php?id=engjps) |
| WBT | 66 | 1189 | 31,102 | 0 | 0 | 0 | [Noah Webster Bible (1833)](https://ebible.org/bible/details.php?id=engwebster) |
| YLT | 66 | 1189 | 31,102 | 0 | 0 | 0 | [Young’s Literal Translation](https://ebible.org/bible/details.php?id=engylt) |
| AKJV | 66 | 1189 | 31,102 | 0 | 0 | 0 | [American King James Version](https://engelbrite.com/inspiredidea.com/home/akj/index.html) |
| BLB | 66 | 1189 | 31,102 | 0 | 16 | 0 | [Berean Literal Bible (publisher’s early draft)](https://berean.bible/downloads.htm) |
| BIB | 27 | 260 | 7,941 | 16 | 0 | 0 | [Berean Interlinear Bible (New Testament)](https://berean.bible/downloads.htm) |
| SLT | 66 | 1189 | 31,102 | 0 | 2 | 0 | [Smith’s Literal Translation (1876 text)](https://digital.pitts.emory.edu/s/digital-collections/item/13956) |
| WNT | 27 | 260 | 7,958 | 0 | 0 | 0 | [Weymouth New Testament (Unbound edition)](https://www.biblesupersearch.com/unbound-downloads/) |
| WEBP | 66 | 1189 | 31,103 | 0 | 5 | 0 | [World English Bible, Protestant edition (WEBP)](https://ebible.org/find/details.php?id=engwebp) |

The machine-readable [inventory](../reports/translation-inventory.audit.json) lists complete book names, exact gap locations, stored source hashes, and file dispositions. DRA and RV retain their additional books. JPS contains the Tanakh; BIB and WNT contain the New Testament. The BLB publisher download identifies itself as an early draft and covers 66 books, unlike the supplied New Testament Word file.

## Exceptions and licensing

- **Geneva JSON:** The filename identifies 1560, but the digital transcription’s exact provenance and redistribution terms could not be established. It has 30,940 verse records and 150 internal numerical gaps. It is excluded pending source identification and verification against the facsimile.
- **Geneva PDF:** Page two identifies a 1560 first printing and a PDF created in 2004. Sampled Scripture pages contain scanned images and page counters rather than usable Scripture text. The file supplies no verified redistribution grant for the digital scan. It is excluded pending scan provenance and verified transcription.
- **KJV:** eBible identifies the source as public domain outside the UK and notes UK Crown printing rights. This audit does not clear a UK publication. See [eBible’s edition rights](https://ebible.org/bible/details.php?id=eng-kjv2006).
- **Berean:** The imported BLB and BIB come from the [publisher’s public-domain downloads](https://berean.bible/downloads.htm), which supersede the legacy notices in the supplied Word copies. BIB retains the original-language text and gloss display rather than presenting glosses as fluent prose.
- **SLT:** The 1876 Scripture text is documented as public domain by [Pitts Theology Library](https://digital.pitts.emory.edu/s/digital-collections/item/13956). The importer extracts marked verses from the supplied Word file, excluding modern headings and notes. The library record identifies the historical edition; the app is not claiming a collated transcription of that scan.
- The original JPS/Weymouth composite has no independent edition identity. The Reader offers separately attributed JPS and Weymouth corpora. The latter is the Unbound snapshot of the [public-domain Weymouth New Testament](https://www.holybiblesociety.org/download/files/text/Weymouth.pdf).
- No supplied files were modified. Separate distributions are identified by the data manifest and their hashes. The Reader keeps edition labels and source links visible, preserves a shared book/chapter/verse location when available, and reports when a requested label is absent. A matching label can denote a different passage in a different versification.

## Reproduction and checks

- Run `python scripts/import-reader-editions.py --check` to extract source records again and compare them with the built data and audit without rewriting either.
- Run `npm test` for inventory coverage and SHA-256 checks.
- Run `npm run test:e2e` for per-edition loading, book/chapter navigation, verse and phrase search, translation switching, and recoverable missing/corrupt-file errors.
