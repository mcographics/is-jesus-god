#!/usr/bin/env python3
"""Import a small, licensed Text-Fabric pilot without changing supplied sources."""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
OSIS_NS = "http://www.bibletechnologies.net/2003/OSIS/namespace"
NS = {"osis": OSIS_NS}

SOURCES: list[dict[str, Any]] = [
    {
        "id": "webp",
        "work": "The Holy Bible",
        "location": "Multiple references",
        "edition": "World English Bible, Protestant edition (WEBP)",
        "language": "English",
        "version": "WEBP; the Phase One record does not pin a dated file release",
        "format": "HTML / existing curated verse records",
        "coverage": "Protestant canon; only the selected existing records are used by the reader",
        "provenance": "https://ebible.org/engwebp/",
        "license": "Public domain, as stated by eBible",
        "redistribution": "Cleared for this local reader subset; retain the eBible provenance link",
    },
    {
        "id": "bhsa-v3",
        "work": "Biblia Hebraica Stuttgartensia Amstelodamensis (BHSA)",
        "location": "Deuteronomy 6:4; Text-Fabric slot nodes 97014-97019",
        "edition": "BHSA Text-Fabric version 3 (written 2017-10-10)",
        "language": "Hebrew (pilot passage)",
        "version": "3",
        "format": "Text-Fabric node features and oslots edges",
        "coverage": "Hebrew Bible dataset; the BHSA also includes Aramaic material, which is not part of this pilot",
        "provenance": "https://github.com/ETCBC/bhsa",
        "license": "CC BY-NC 4.0 for the dataset; the text is based on BHS © 1977 and 1997 Deutsche Bibelgesellschaft",
        "redistribution": "Included under the non-commercial dataset license with DOI attribution; commercial reuse is not cleared",
        "attribution": "ETCBC BHSA, DOI 10.17026/dans-z6y-skyh",
    },
    {
        "id": "n1904-v1.0.0",
        "work": "Greek New Testament",
        "location": "John 1:1; Text-Fabric slot nodes 49033-49049",
        "edition": "Nestle 1904, seventh edition (1913 reprint)",
        "language": "Koine Greek",
        "version": "Text-Fabric 1.0.0, published 2024-07-27",
        "format": "Text-Fabric node features and reference feature",
        "coverage": "New Testament",
        "provenance": "https://github.com/CenterBLC/N1904",
        "license": "MIT for the supplied N1904 dataset package",
        "redistribution": "Included with CBLC attribution and DOI; original source and conversion provenance are recorded in the dataset",
        "attribution": "Center of Biblical Languages and Computing (CBLC), DOI 10.5281/zenodo.13117911",
    },
    {
        "id": "strong-hebrew-osis",
        "work": "Strong's Hebrew Dictionary",
        "location": "Selected Strong entries linked to Deuteronomy 6:4 tokens",
        "edition": "Strong's Exhaustive Concordance Hebrew dictionary (1894 text; OSIS XML revision metadata through 2010-05-24)",
        "language": "English with Hebrew lemmas and transliteration",
        "version": "OSIS XML; source file header revision 2010-05-24",
        "format": "OSIS XML",
        "coverage": "Strong-numbered Hebrew entries; the file also carries material from other works",
        "provenance": "https://github.com/openscriptures/strongs/blob/master/hebrew/StrongHebrewG.xml",
        "license": "The Strong dictionary work is marked Public Domain in the source file; the same XML also includes TWOT/BDB and KJV-related fields",
        "redistribution": "Only Strong entry lemma/transliteration and explanation/exegesis fields are imported; numbered BDB/TWOT outlines and KJV renderings are excluded",
    },
    {
        "id": "strong-greek-xml-1.4",
        "work": "Strong's Greek Dictionary",
        "location": "Selected Strong entries linked to John 1:1 tokens",
        "edition": "Strong's Exhaustive Concordance Greek dictionary (1890 text), XML version 1.4",
        "language": "English with Greek lemmas and transliteration",
        "version": "XML 1.4 (2007-09-14 source release)",
        "format": "XML dictionary entries",
        "coverage": "Greek New Testament Strong-numbered entries",
        "provenance": "https://github.com/openscriptures/strongs/tree/master/greek/StrongsGreekDictionaryXML_1.4",
        "license": "Public domain, stated in the supplied XML prologue",
        "redistribution": "Strong definition/derivation and Greek lemma/transliteration fields are imported; KJV rendering fields are excluded",
    },
    {
        "id": "reviewed-alignments-v1",
        "work": "Is Jesus God? pilot alignment records",
        "location": "Deuteronomy 6:4 and John 1:1",
        "edition": "WEBP to BHSA v3 / N1904 v1.0.0",
        "language": "English ↔ Hebrew / Greek",
        "version": "1",
        "format": "Explicit JSON many-to-many span groups",
        "coverage": "Only the two named pilot verses; no whole-Bible alignment is claimed",
        "provenance": "src/data/reviewed-alignments.json",
        "license": "Project-authored alignment metadata; the source texts retain their own licenses",
        "redistribution": "Included as project curation, with source edition IDs kept distinct",
    },
]

EXPECTED = {
    "deuteronomy-6-4": {
        "reference": "Deuteronomy 6:4",
        "book": "Deuteronomy",
        "chapter": 6,
        "verse": 4,
        "sourceId": "bhsa-v3",
        "language": "Hebrew",
        "versionPath": Path("bhsa/tf/3"),
        "nodes": [97014, 97015, 97016, 97017, 97018, 97019],
    },
    "john-1-1": {
        "reference": "John 1:1",
        "refPrefix": "JHN 1:1!",
        "sourceId": "n1904-v1.0.0",
        "language": "Greek",
        "versionPath": Path("n1904/tf/1.0.0"),
        "nodes": list(range(49033, 49050)),
    },
}

TAG_ALLOWLISTS = {
    "part_of_speech": {"verb", "noun", "article", "preposition", "conjunction", "none", "unknown"},
    "sp": {"verb", "subs", "art", "prep", "conj", "adj", "adv", "pron", "part", "intj", "num", "unknown", "none"},
    "gender": {"masculine", "feminine", "neuter", "unknown", "none"},
    "number": {"singular", "plural", "dual", "unknown", "none"},
    "case": {"nominative", "genitive", "dative", "accusative", "vocative", "unknown", "none"},
    "person": {"p1", "p2", "p3", "first_person", "second_person", "third_person", "unknown", "none"},
    "tense": {"imperfect", "perfect", "aorist", "present", "future", "pluperfect", "imperative", "unknown", "none"},
    "voice": {"active", "middle", "passive", "middlepassive", "unknown", "none"},
    "mood": {"indicative", "subjunctive", "optative", "imperative", "infinitive", "participle", "unknown", "none"},
    "state": {"absolute", "construct", "unknown", "none"},
    "stem": {"qal", "niphal", "piel", "pual", "hiphil", "hophal", "hithpael", "unknown", "none"},
}


def normalize_search(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value.casefold())
    normalized = "".join(char for char in decomposed if unicodedata.category(char) != "Mn").strip()
    return normalized.translate(str.maketrans({"ם": "מ", "ן": "נ", "ך": "כ", "ף": "פ", "ץ": "צ"}))


def read_tf_nodes(path: Path, selected: set[int] | None = None, stop_after: int | None = None) -> dict[int, str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    try:
        start = lines.index("") + 1
    except ValueError as exc:
        raise ValueError(f"Missing Text-Fabric header separator in {path}") from exc
    result: dict[int, str] = {}
    next_node = 1
    first_value = True
    for raw in lines[start:]:
        if raw == "":
            next_node += 1
            continue
        match = re.match(r"^(\d+)\t(.*)$", raw)
        if match:
            node = int(match.group(1))
            value = match.group(2)
        else:
            node = next_node
            value = raw
        first_value = False
        if selected is None or node in selected:
            result[node] = value
        next_node = node + 1
        if stop_after is not None and node >= stop_after:
            if selected is None or selected.issubset(result):
                break
    if first_value:
        raise ValueError(f"No Text-Fabric data rows in {path}")
    return result


def read_tf_ranges(path: Path) -> dict[str, tuple[int, int]]:
    lines = path.read_text(encoding="utf-8").splitlines()
    try:
        start = lines.index("") + 1
    except ValueError as exc:
        raise ValueError(f"Missing Text-Fabric header separator in {path}") from exc
    result: dict[str, tuple[int, int]] = {}
    for raw in lines[start:]:
        match = re.match(r"^(\d+)(?:-(\d+))?\t(.+)$", raw)
        if match:
            result[match.group(3)] = (int(match.group(1)), int(match.group(2) or match.group(1)))
    return result


def parse_ranges(value: str) -> list[int]:
    result: list[int] = []
    for item in value.split(","):
        match = re.fullmatch(r"\s*(\d+)(?:-(\d+))?\s*", item)
        if not match:
            raise ValueError(f"Invalid oslots range: {value!r}")
        first = int(match.group(1))
        last = int(match.group(2) or first)
        result.extend(range(first, last + 1))
    return result


def find_header_version(path: Path) -> str:
    header = path.read_text(encoding="utf-8").split("\n\n", 1)[0]
    match = re.search(r"^@version=(.+)$", header, re.MULTILINE)
    if not match:
        raise ValueError(f"No @version in {path}")
    return match.group(1).strip()


def read_selected_feature(base: Path, name: str, nodes: list[int]) -> dict[int, str]:
    feature_path = base / f"{name}.tf"
    if not feature_path.exists():
        return {}
    wanted = set(nodes)
    return read_tf_nodes(feature_path, wanted, max(wanted))


def build_bhsa_passage(data_root: Path, issues: dict[str, list[Any]]) -> dict[str, Any]:
    base = data_root / EXPECTED["deuteronomy-6-4"]["versionPath"]
    version = find_header_version(base / "text.tf")
    if version != "3":
        raise ValueError(f"Expected BHSA v3, found {version}")
    types = read_tf_ranges(base / "otype.tf")
    book_nodes = read_tf_nodes(base / "book.tf")
    chapter_nodes = read_tf_nodes(base / "chapter.tf")
    verse_nodes = read_tf_nodes(base / "verse.tf")
    book_start, book_end = types["book"]
    chapter_start, chapter_end = types["chapter"]
    verse_start, verse_end = types["verse"]
    books = {node: value for node, value in book_nodes.items() if book_start <= node <= book_end}
    chapters = {node: value for node, value in chapter_nodes.items() if chapter_start <= node <= chapter_end}
    verses = {node: value for node, value in verse_nodes.items() if verse_start <= node <= verse_end}

    target_books = {node for node, name in books.items() if name == "Deuteronomy"}
    chapter_candidates = {node for node, value in chapters.items() if value == "6"}
    verse_candidates = {node for node, value in verses.items() if value == "4"}
    candidate_nodes = target_books | chapter_candidates | verse_candidates
    oslots = read_tf_nodes(base / "oslots.tf", candidate_nodes, max(candidate_nodes))

    def bounds(node: int) -> tuple[int, int]:
        slots = parse_ranges(oslots[node])
        return slots[0], slots[-1]

    if len(target_books) != 1:
        issues["ambiguousMappings"].append({"reference": "Deuteronomy 6:4", "detail": f"Expected one Deuteronomy node; found {len(target_books)}"})
        raise ValueError("Could not identify a unique Deuteronomy book node")
    book_node = next(iter(target_books))
    book_range = bounds(book_node)
    matching_chapters = [node for node in chapter_candidates if book_range[0] <= bounds(node)[0] <= book_range[1]]
    if len(matching_chapters) != 1:
        issues["ambiguousMappings"].append({"reference": "Deuteronomy 6:4", "detail": f"Expected one chapter 6 node; found {len(matching_chapters)}"})
        raise ValueError("Could not identify a unique Deuteronomy chapter 6 node")
    chapter_node = matching_chapters[0]
    chapter_range = bounds(chapter_node)
    matching_verses = [node for node in verse_candidates if chapter_range[0] <= bounds(node)[0] <= chapter_range[1]]
    if len(matching_verses) != 1:
        issues["ambiguousMappings"].append({"reference": "Deuteronomy 6:4", "detail": f"Expected one verse 4 node; found {len(matching_verses)}"})
        raise ValueError("Could not identify a unique Deuteronomy 6:4 verse node")
    verse_node = matching_verses[0]
    token_nodes = parse_ranges(oslots[verse_node])
    expected_nodes = EXPECTED["deuteronomy-6-4"]["nodes"]
    if token_nodes != expected_nodes:
        issues["ambiguousMappings"].append({"reference": "Deuteronomy 6:4", "detail": f"Expected token nodes {expected_nodes}, found {token_nodes}"})
        raise ValueError("BHSA verse token span changed from the reviewed v3 pilot")

    features = {name: read_selected_feature(base, name, token_nodes) for name in [
        "text", "lexeme_utf8", "part_of_speech", "gender", "number", "person", "state", "stem", "tense"
    ]}
    tokens = []
    for node in token_nodes:
        morphology = {
            "partOfSpeech": features["part_of_speech"].get(node),
            "gender": features["gender"].get(node),
            "number": features["number"].get(node),
            "person": features["person"].get(node),
            "state": features["state"].get(node),
            "stem": features["stem"].get(node),
            "tense": features["tense"].get(node),
        }
        clean_morphology: dict[str, str] = {}
        for key, value in morphology.items():
            if not value or value in {"none", "unknown"}:
                continue
            source_field = {"partOfSpeech": "part_of_speech"}.get(key, key)
            allowed = TAG_ALLOWLISTS.get(source_field)
            if allowed is not None and value not in allowed:
                issues["invalidTags"].append({"reference": "Deuteronomy 6:4", "node": node, "field": source_field, "value": value})
                continue
            clean_morphology[key] = value
        form = features["text"].get(node)
        if form is None:
            issues["missingVerses"].append({"reference": "Deuteronomy 6:4", "detail": f"No pointed surface text at slot {node}"})
            raise ValueError(f"Missing BHSA text feature at slot {node}")
        tokens.append({
            "id": f"bhsa-v3-{node}",
            "sourceNodeId": node,
            "form": form,
            "lemma": features["lexeme_utf8"].get(node),
            "normalizedSearch": normalize_search(form),
            "lemmaSearch": normalize_search(features["lexeme_utf8"].get(node, "")),
            "strongNumber": None,
            "strongCandidates": [],
            "transliteration": None,
            "morphology": clean_morphology,
        })
    return {
        "id": "deuteronomy-6-4",
        "reference": "Deuteronomy 6:4",
        "language": "Hebrew",
        "direction": "rtl",
        "sourceRecordId": "bhsa-v3",
        "edition": "BHSA Text-Fabric version 3",
        "sourceNodeId": verse_node,
        "tokens": tokens,
        "exactText": " ".join(token["form"] for token in tokens),
    }


def build_n1904_passage(data_root: Path, issues: dict[str, list[Any]]) -> dict[str, Any]:
    base = data_root / EXPECTED["john-1-1"]["versionPath"]
    version = find_header_version(base / "unicode.tf")
    if version != "1.0.0":
        raise ValueError(f"Expected N1904 v1.0.0, found {version}")
    types = read_tf_ranges(base / "otype.tf")
    word_start, word_end = types["word"]
    refs = read_tf_nodes(base / "ref.tf", stop_after=word_end)
    prefix = EXPECTED["john-1-1"]["refPrefix"]
    token_nodes = sorted(node for node, value in refs.items() if word_start <= node <= word_end and value.startswith(prefix))
    expected_nodes = EXPECTED["john-1-1"]["nodes"]
    if token_nodes != expected_nodes:
        if not token_nodes:
            issues["missingVerses"].append({"reference": "John 1:1", "detail": "No word slots found for JHN 1:1"})
        else:
            issues["ambiguousMappings"].append({"reference": "John 1:1", "detail": f"Expected word slots {expected_nodes}, found {token_nodes}"})
        raise ValueError("N1904 John 1:1 word-slot mapping changed from the reviewed v1.0.0 pilot")
    features = {name: read_selected_feature(base, name, token_nodes) for name in [
        "unicode", "lemma", "strong", "sp", "case", "gender", "number", "person", "tense", "voice", "mood"
    ]}
    tokens = []
    for node in token_nodes:
        morphology = {
            "partOfSpeech": features["sp"].get(node),
            "case": features["case"].get(node),
            "gender": features["gender"].get(node),
            "number": features["number"].get(node),
            "person": features["person"].get(node),
            "tense": features["tense"].get(node),
            "voice": features["voice"].get(node),
            "mood": features["mood"].get(node),
        }
        clean_morphology: dict[str, str] = {}
        for key, value in morphology.items():
            if not value or value in {"none", "unknown"}:
                continue
            source_field = "sp" if key == "partOfSpeech" else key
            allowed = TAG_ALLOWLISTS.get(source_field)
            if allowed is not None and value not in allowed:
                issues["invalidTags"].append({"reference": "John 1:1", "node": node, "field": source_field, "value": value})
                continue
            clean_morphology[key] = value
        form = features["unicode"].get(node)
        if form is None:
            issues["missingVerses"].append({"reference": "John 1:1", "detail": f"No Unicode surface text at slot {node}"})
            raise ValueError(f"Missing N1904 Unicode feature at slot {node}")
        strong_value = features["strong"].get(node, "")
        strong_number = f"G{int(strong_value)}" if strong_value.isdigit() and int(strong_value) > 0 else None
        tokens.append({
            "id": f"n1904-v1.0.0-{node}",
            "sourceNodeId": node,
            "form": form,
            "lemma": features["lemma"].get(node),
            "normalizedSearch": normalize_search(form),
            "lemmaSearch": normalize_search(features["lemma"].get(node, "")),
            "strongNumber": strong_number,
            "transliteration": None,
            "morphology": clean_morphology,
        })
    return {
        "id": "john-1-1",
        "reference": "John 1:1",
        "language": "Greek",
        "direction": "ltr",
        "sourceRecordId": "n1904-v1.0.0",
        "edition": "Nestle 1904, seventh edition (1913 reprint), Text-Fabric 1.0.0",
        "tokens": tokens,
        "exactText": " ".join(token["form"] for token in tokens),
    }


def parse_hebrew_lexicon(path: Path) -> tuple[dict[str, list[dict[str, Any]]], dict[str, dict[str, Any]]]:
    root = ET.parse(path).getroot()
    by_lemma: dict[str, list[dict[str, Any]]] = {}
    by_number: dict[str, dict[str, Any]] = {}
    for entry in root.findall(".//osis:div[@type='entry']", NS):
        number = entry.attrib.get("n")
        if not number:
            continue
        word = entry.find("osis:w", NS)
        if word is None:
            continue
        strong = word.attrib.get("ID", f"H{number}")
        lemma = word.attrib.get("lemma", "")
        transliteration = word.attrib.get("xlit")
        explanation = entry.find("osis:note[@type='explanation']", NS)
        derivation = entry.find("osis:note[@type='exegesis']", NS)
        record = {
            "id": strong,
            "language": "Hebrew",
            "strongNumber": strong,
            "lemma": lemma,
            "transliteration": transliteration,
            "definition": " ".join("".join(explanation.itertext()).split()) if explanation is not None else None,
            "derivation": " ".join("".join(derivation.itertext()).split()) if derivation is not None else None,
            "sourceRecordId": "strong-hebrew-osis",
        }
        by_number[strong] = record
        if lemma:
            by_lemma.setdefault(normalize_search(lemma), []).append(record)
    return by_lemma, by_number


def parse_greek_lexicon(path: Path) -> dict[str, dict[str, Any]]:
    root = ET.parse(path).getroot()
    result: dict[str, dict[str, Any]] = {}
    for entry in root.findall(".//entry"):
        raw_number = entry.attrib.get("strongs")
        if not raw_number or not raw_number.isdigit():
            continue
        strong = f"G{int(raw_number)}"
        greek = entry.find("greek")
        definition = entry.find("strongs_def")
        derivation = entry.find("strongs_derivation")
        result[strong] = {
            "id": strong,
            "language": "Greek",
            "strongNumber": strong,
            "lemma": greek.attrib.get("unicode") if greek is not None else None,
            "transliteration": greek.attrib.get("translit") if greek is not None else None,
            "definition": " ".join("".join(definition.itertext()).split()) if definition is not None else None,
            "derivation": " ".join("".join(derivation.itertext()).split()) if derivation is not None else None,
            "sourceRecordId": "strong-greek-xml-1.4",
        }
    return result


def extract_english_source_text(source_file: Path, source_id: str) -> str:
    content = source_file.read_text(encoding="utf-8")
    match = re.search(
        rf"id:\s*'{re.escape(source_id)}'.{{0,700}}?text:\s*'([^']*)'",
        content,
        re.DOTALL,
    )
    if not match:
        raise ValueError(f"Could not read exact WEBP text for {source_id} in {source_file}")
    return match.group(1)


def attach_reviewed_alignments(data: dict[str, Any], source_file: Path, alignment_file: Path, issues: dict[str, list[Any]]) -> None:
    reviewed = json.loads(alignment_file.read_text(encoding="utf-8"))
    passages_by_id = {passage["id"]: passage for passage in data["passages"]}
    for passage_id, spec in reviewed.items():
        passage = passages_by_id.get(passage_id)
        if passage is None:
            issues["missingVerses"].append({"reference": passage_id, "detail": "Alignment has no imported original-language passage"})
            continue
        english_text = extract_english_source_text(source_file, passage_id)
        passage["englishSourceId"] = passage_id
        passage["englishTextIntegrityCheck"] = "matches-exact-phase-one-source"
        token_ids = {token["id"] for token in passage["tokens"]}
        used_ranges: list[tuple[int, int, str]] = []
        resolved_groups = []
        for group in spec["groups"]:
            group_id = group["id"]
            missing_tokens = [token_id for token_id in group["tokenIds"] if token_id not in token_ids]
            if missing_tokens:
                issues["ambiguousMappings"].append({"reference": passage["reference"], "group": group_id, "detail": f"Token IDs not found: {missing_tokens}"})
                continue
            resolved_spans = []
            for segment in group["english"]:
                phrase = segment["text"]
                occurrence = int(segment.get("occurrence", 1))
                starts = []
                cursor = 0
                while True:
                    found = english_text.find(phrase, cursor)
                    if found < 0:
                        break
                    starts.append(found)
                    cursor = found + 1
                if occurrence < 1 or occurrence > len(starts):
                    issues["ambiguousMappings"].append({"reference": passage["reference"], "group": group_id, "detail": f"Exact English segment {phrase!r} occurrence {occurrence} is unavailable"})
                    continue
                start = starts[occurrence - 1]
                end = start + len(phrase)
                if len(starts) > 1 and "occurrence" not in segment:
                    issues["ambiguousMappings"].append({"reference": passage["reference"], "group": group_id, "detail": f"Repeated English segment {phrase!r} has no explicit occurrence"})
                    continue
                overlap = next((other for other in used_ranges if start < other[1] and end > other[0]), None)
                if overlap:
                    issues["ambiguousMappings"].append({"reference": passage["reference"], "group": group_id, "detail": f"English span overlaps alignment {overlap[2]}"})
                    continue
                used_ranges.append((start, end, group_id))
                resolved_spans.append({"start": start, "end": end, "text": phrase})
            if len(resolved_spans) != len(group["english"]):
                continue
            resolved_groups.append({
                "id": group_id,
                "english": resolved_spans,
                "tokenIds": group["tokenIds"],
                "reviewNote": group.get("reviewNote", ""),
                "reviewStatus": "reviewed",
            })
        passage["alignmentGroups"] = resolved_groups
        passage["unalignedEnglishText"] = []
        cursor = 0
        for start, end, _group_id in sorted(used_ranges):
            if cursor < start:
                passage["unalignedEnglishText"].append({"start": cursor, "end": start, "text": english_text[cursor:start]})
            cursor = end
        if cursor < len(english_text):
            passage["unalignedEnglishText"].append({"start": cursor, "end": len(english_text), "text": english_text[cursor:]})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-root", type=Path, default=ROOT / "Data", help="Folder containing the supplied source packages")
    parser.add_argument("--output", type=Path, default=ROOT / "src/data/interlinear-study.json")
    parser.add_argument("--report", type=Path, default=ROOT / "reports/study-import-report.json")
    args = parser.parse_args()
    data_root = args.data_root.resolve()
    issues: dict[str, list[Any]] = {"missingVerses": [], "ambiguousMappings": [], "invalidTags": []}
    try:
        bhsa = build_bhsa_passage(data_root, issues)
        n1904 = build_n1904_passage(data_root, issues)
        hebrew_xml = data_root / "strongs/hebrew/StrongHebrewG.xml"
        greek_xml = data_root / "strongs/greek/StrongsGreekDictionaryXML_1.4/strongsgreek.xml"
        hebrew_by_lemma, hebrew_by_number = parse_hebrew_lexicon(hebrew_xml)
        greek_by_number = parse_greek_lexicon(greek_xml)
        for token in bhsa["tokens"]:
            matches = hebrew_by_lemma.get(normalize_search(token.get("lemma") or ""), [])
            if len(matches) == 1:
                token["strongNumber"] = matches[0]["strongNumber"]
                token["transliteration"] = matches[0]["transliteration"]
            elif len(matches) > 1:
                token["strongCandidates"] = sorted({match["strongNumber"] for match in matches})
                issues["ambiguousMappings"].append({"reference": bhsa["reference"], "tokenId": token["id"], "candidates": token["strongCandidates"], "detail": f"Hebrew lemma matches {len(matches)} Strong entries; no number attached"})
        for token in n1904["tokens"]:
            entry = greek_by_number.get(token.get("strongNumber") or "")
            if entry:
                token["transliteration"] = entry.get("transliteration")

        lexicon_entries = []
        for strong in sorted(hebrew_by_number.keys() | greek_by_number.keys()):
            entry = hebrew_by_number.get(strong) or greek_by_number.get(strong)
            if entry:
                linked_references = sorted({
                    passage["reference"]
                    for passage in [bhsa, n1904]
                    for token in passage["tokens"]
                    if token.get("strongNumber") == strong
                })
                lexicon_entries.append({**entry, "pilotVerseReferences": linked_references})
        linked_numbers = {
            number for passage in [bhsa, n1904] for token in passage["tokens"]
            for number in [token.get("strongNumber"), *token.get("strongCandidates", [])] if number
        }
        data = {
            "schemaVersion": 1,
            "sources": SOURCES,
            "passages": [bhsa, n1904],
            "lexiconEntries": [entry for entry in lexicon_entries if entry["strongNumber"] in linked_numbers],
        }
        attach_reviewed_alignments(data, ROOT / "src/data/sources.ts", ROOT / "src/data/reviewed-alignments.json", issues)
        # Hebrew lemma links are intentionally strict: no exact lemma match or multiple matches remain unlinked.
        available_entry_ids = {entry["id"] for entry in lexicon_entries}
        for passage in data["passages"]:
            for token in passage["tokens"]:
                token["dictionaryEntryId"] = token.get("strongNumber") if token.get("strongNumber") in available_entry_ids else None
        report = {
            "status": "FAIL" if issues["missingVerses"] else ("PASS WITH WARNINGS" if any(issues.values()) else "PASS"),
            "checkedReferences": [passage["reference"] for passage in data["passages"]],
            "passageTokenCounts": {passage["reference"]: len(passage["tokens"]) for passage in data["passages"]},
            "alignmentGroupCounts": {passage["reference"]: len(passage.get("alignmentGroups", [])) for passage in data["passages"]},
            "unalignedEnglishRanges": {passage["reference"]: [item for item in passage.get("unalignedEnglishText", []) if item["text"].strip()] for passage in data["passages"]},
            **issues,
        }
        data["importReport"] = report
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.output.with_name("strong-dictionaries.json").write_text(json.dumps(lexicon_entries, ensure_ascii=False) + "\n", encoding="utf-8")
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 1 if report["status"] == "FAIL" else 0
    except Exception as exc:  # Report source and mapping failures without altering inputs.
        report = {"status": "FAIL", "error": str(exc), **issues}
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
