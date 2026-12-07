#!/usr/bin/env python3
"""Import the official eBible WEBP USFM archive into the local chapter dataset."""

from __future__ import annotations

import argparse
import json
import re
import sys
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_INPUT = ROOT / "Data" / "bible" / "engwebp_usfm.zip"
DEFAULT_OUTPUT = ROOT / "src" / "data" / "webp-bible.json"
DEFAULT_REPORT = ROOT / "reports" / "webp-import-report.json"
SOURCE_PAGE = "https://ebible.org/find/details.php?id=engwebp"
SOURCE_ARCHIVE = "https://ebible.org/Scriptures/engwebp_usfm.zip"
SOURCE_VERSION = "2020 stable text edition; source files dated 2026-11-24"

EXPECTED_REFERENCES = [
    ("DEU", 6, 4), ("EXO", 3, 14), ("GAL", 1, 8), ("GAL", 1, 9),
    ("JHN", 1, 1), ("JHN", 1, 3), ("JHN", 1, 14), ("JHN", 8, 58),
    ("JHN", 10, 30), ("JHN", 10, 33), ("JHN", 17, 3), ("JHN", 20, 28),
    ("LUK", 1, 30), ("MAL", 1, 6),
]


def clean_verse(raw: str) -> str:
    """Remove USFM structure/word metadata while retaining the exact text words."""
    raw = re.sub(r"\\[fx]\b.*?\\[fx]\*", " ", raw, flags=re.DOTALL)
    # USFM word tags attach Strong metadata. Keep only the printed word, including
    # cases where a word such as "didn’t" is split around a tagged sub-word.
    raw = re.sub(r"\\\+?w\s+([^|]+)\|[^\\]*\\\+?w\*", r"\1", raw)
    # Formatting and paragraph markers carry no Bible wording. Paired markers
    # such as \wj and \add retain their enclosed text after the markers go.
    raw = re.sub(r"\\[A-Za-z+][A-Za-z0-9+_-]*\*?", " ", raw)
    raw = raw.replace("~", " ")
    raw = re.sub(r"\s+", " ", raw).strip()
    raw = re.sub(r"\s+([,.;:!?…’”])", r"\1", raw)
    if "\\" in raw or "|strong=" in raw:
        raise ValueError(f"Unparsed USFM markup remains in verse text: {raw[:100]!r}")
    return raw


def parse_book(archive: zipfile.ZipFile, filename: str, *, separate_headings: bool = False) -> dict:
    raw = archive.read(filename).decode("utf-8-sig")
    lines = raw.splitlines()
    book_id_line = next((line for line in lines if line.startswith("\\id ")), None)
    book_name_line = next((line for line in lines if line.startswith("\\toc2 ")), None)
    if not book_id_line or not book_name_line:
        raise ValueError(f"Missing USFM book ID/name in {filename}")
    book_id = book_id_line.split()[1]
    book_name = book_name_line[len("\\toc2 "):].strip()
    chapters: list[dict] = []
    chapter: dict | None = None
    current_verse: str | None = None
    verse_lines: list[str] = []
    pending_headings: list[str] = []
    verse_headings: list[str] = []

    def finish_verse() -> None:
        nonlocal current_verse, verse_lines
        if current_verse is None:
            return
        if chapter is None:
            raise ValueError(f"Verse outside a chapter in {filename}")
        raw = " ".join(verse_lines)
        notes = []
        for note in re.findall(r"\\f\b(.*?)\\f\*", raw):
            note = re.sub(r"\\fr\s+[^\\]+", " ", note)
            note = re.sub(r"\\ft\s*", " ", note)
            note = clean_verse(note).removeprefix("+").strip()
            if note:
                notes.append(note)
        text = clean_verse(raw)
        if text:
            chapter["verses"].append({"number": current_verse, "text": text, **({"notes": notes} if notes else {}), **({"headings": verse_headings} if verse_headings else {})})
        elif notes:
            # Some editions retain a verse number whose verse text is absent,
            # while a footnote records a manuscript variant. Preserve the
            # number and exact note without inventing verse wording.
            chapter["verses"].append({"number": current_verse, "text": "", "status": "omitted", "notes": notes})
        else:
            raise ValueError(f"Empty text without an edition note for {book_name} {chapter['number']}:{current_verse}")
        current_verse = None
        verse_lines = []

    for line in lines:
        chapter_match = re.match(r"\\c\s+(\d+)\b", line)
        verse_match = re.match(r"\\v\s+(\d+[a-z]?(?:[-–]\d+[a-z]?)?)\s*(.*)$", line)
        if chapter_match:
            finish_verse()
            chapter = {"number": int(chapter_match.group(1)), "verses": []}
            chapters.append(chapter)
        elif verse_match:
            finish_verse()
            current_verse = verse_match.group(1)
            verse_lines = [verse_match.group(2)]
            verse_headings, pending_headings = pending_headings, []
        elif separate_headings and re.match(r"\\(?:s\d*|d|sp|r|ms\d*)\s", line):
            finish_verse()
            pending_headings.append(clean_verse(line))
        elif current_verse is not None:
            verse_lines.append(line)
    finish_verse()

    if not chapters or any(not item["verses"] for item in chapters):
        raise ValueError(f"Missing chapters or verses in {filename}")
    return {"id": book_id, "name": book_name, "chapters": chapters}


def import_bible(input_path: Path) -> tuple[dict, dict]:
    with zipfile.ZipFile(input_path) as archive:
        filenames = [
            name for name in archive.namelist()
            if name.lower().endswith(".usfm")
            and not name.startswith("00-")
            and not name.startswith("106-")
        ]
        filenames.sort(key=lambda name: int(name.split("-", 1)[0]))
        books = [parse_book(archive, filename) for filename in filenames]

    if len(books) != 66 or len({book["id"] for book in books}) != 66:
        raise ValueError(f"Expected 66 distinct Protestant canon books; found {len(books)}")
    chapter_count = sum(len(book["chapters"]) for book in books)
    verse_count = sum(len(chapter["verses"]) for book in books for chapter in book["chapters"])
    if chapter_count != 1189:
        raise ValueError(f"Expected 1,189 chapters; found {chapter_count}")

    by_key = {
        (book["id"], chapter["number"], verse["number"]): verse
        for book in books
        for chapter in book["chapters"]
        for verse in chapter["verses"]
    }
    missing_references = [
        f"{book} {chapter}:{verse}"
        for book, chapter, verse in EXPECTED_REFERENCES
        if (book, chapter, str(verse)) not in by_key
    ]
    if missing_references:
        raise ValueError(f"Missing existing reader references: {', '.join(missing_references)}")

    data = {
        "translationId": "webp",
        "work": "The Holy Bible",
        "edition": "World English Bible, Protestant edition (WEBP)",
        "language": "English",
        "version": SOURCE_VERSION,
        "sourcePage": SOURCE_PAGE,
        "sourceArchive": SOURCE_ARCHIVE,
        "license": "Public domain; eBible.org trademark applies to the translation name.",
        "books": books,
    }
    omitted_verses = [
        {"reference": f"{book['name']} {chapter['number']}:{verse['number']}", "notes": verse.get("notes", [])}
        for book in books
        for chapter in book["chapters"]
        for verse in chapter["verses"]
        if verse.get("status") == "omitted"
    ]
    report = {
        "status": "PASS",
        "sourcePage": SOURCE_PAGE,
        "sourceArchive": SOURCE_ARCHIVE,
        "sourceVersion": SOURCE_VERSION,
        "books": len(books),
        "chapters": chapter_count,
        "verses": verse_count,
        "missingExistingReaderReferences": missing_references,
        "omittedVerses": omitted_verses,
        "verseLabelsWithSubdivisions": sum(
            1 for key in by_key if not key[2].isdigit()
        ),
    }
    return data, report


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    args = parser.parse_args()

    try:
        data, report = import_bible(args.input)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (OSError, zipfile.BadZipFile, UnicodeDecodeError, ValueError) as error:
        print(json.dumps({"status": "FAIL", "error": str(error)}, ensure_ascii=False, indent=2))
        return 1

    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
