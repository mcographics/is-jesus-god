# Is Jesus God?

A dark, conversation-first Scripture research application with a standalone Bible Reader and contextual word-study tools.

## What is included

- **Welcome and history:** Enter opens a welcome panel with browser-only data guidance. The top navigation includes a starter Early Church History timeline with primary-source readings.
- **Ask:** a natural-language interface backed by a local, reviewed answer and Scripture collection. Ask indexes the available local verses for references, phrases, and names. An optional comparison searches all registered editions, with no external query calls. Answers distinguish source wording, Christian traditions, and this project's Christian reading.
- **Bible Reader:** 14 separately attributed English editions, including KJV as the default. Book, chapter, verse search, translation switching, contextual cross-references, and passage links are supported.
- **Word study:** subtle interactive highlights only for the reviewed English alignments in Deuteronomy 6:4 and John 1:1. Hover or keyboard focus previews a verified Strong entry; click or tap opens the detailed study panel.
- **Original texts:** BHSA Hebrew and N1904 Greek records, with N1904 Strong-number occurrences. English alignments are not inferred across translations.
- **Contextual research:** Strong's dictionary entries, related occurrences, cross-references, source attribution, and the Bible Reader are available in context without discarding the current passage.
- **Landing page:** the supplied 1914 × 822 banner is split and animated as layered artwork; reduced-motion users see the untouched image.

The app runs in the browser and does not require an account, API key, hosted database, or paid service. Conversations and the last active thread are stored in the current browser with no site account. The history menu supports Word transcripts, importable JSON backups, and clearing history. Browser site data is scoped to the address and protocol; users switching from HTTP to HTTPS can move conversations by exporting and importing a backup. Google Drive export and cloud sync are not included. Ask currently uses reviewed local records and deterministic Scripture lookup; it does **not** call a generative AI or claim to provide comprehensive RAG answers. Unsupported questions receive an explicit limited-evidence response.

## Run locally

```sh
npm ci
npm run dev
```

Create a production build with `npm run build`. The Reader and source datasets are delivered as separate static assets so the whole Bible corpus is not downloaded on initial page load.

## GitHub Pages

The GitHub Pages custom domain is `isjesusgod.online`. Its DNS records still need to point to GitHub Pages before the domain can load. The workflow in `.github/workflows/deploy-pages.yml` builds and deploys on pushes to `main` and on manual workflow dispatch. The build uses relative asset URLs so it works at the custom-domain root and the default project-site path. `public/404.html` restores direct links such as `/reader` after a Pages refresh.

Run `npm run build:pages` to produce the same Pages build locally. GitHub Pages publishes the `dist` artifact through the official Pages Actions workflow.

## Data, attribution, and scope

- Edition coverage, exact verse counts, source hashes, exceptions, and translation licensing notes are documented in [the translation integration audit](docs/translation-integration-audit.md).
- Original-language and lexicon provenance, data versions, attribution, and limitations are listed in [the source inventory](docs/source-inventory.md). BHSA is CC BY-NC 4.0; N1904 is MIT-licensed. Strong dictionary extracts are limited to the identified public-domain fields.
- The cross-reference file identifies the OpenBible.info CC BY snapshot and date in its header; the source inventory records its attribution.
- The Geneva scan and transcription remain excluded because redistribution rights and/or digital provenance have not been verified. The reader does not present them as available editions.
- Raw research archives under `Data/` are kept in the full local project and are excluded from this GitHub repository, except for the cross-reference dataset the app loads. In particular, the large historical BHSA dumps and the unverified 259 MB Geneva scan are not uploaded. The browser-ready, attributed datasets needed by the app are retained under `src/data/`.
- The supplied source archives are needed to rerun some import and hash-audit scripts. The generated browser datasets, source inventory, and translation audit are committed so the deployed site does not depend on those archives at runtime.

The English-to-original-language word alignment remains a reviewed pilot, not a whole-Bible interlinear. Unreviewed words stay unlinked. Lexical definitions are kept distinct from theological interpretation.

## Checks

`npm run build` and `npm run build:pages` type-check and create production assets. `npm test` runs the unit and available inventory checks. `npm run test:e2e` runs the Playwright browser suite after installing Chromium with `npx playwright install chromium`. Tests that compare the original translation archives require the full local `Data/translations/` folder; those source archives are not part of this published repository.

Import and review scripts are in `scripts/`. They are intended for use with the corresponding original source collections in the full local project; running them is not required to build or serve the published site.
