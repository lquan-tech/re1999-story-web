#!/usr/bin/env python3
"""
Validate generated wiki-data JSON against required schemas and Compendium README counts.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

EXPECTED_TOTAL_FILES = 692
EXPECTED_TOTAL_UNITS = 7660
EXPECTED_TOTAL_TRAILS = 3151
EXPECTED_PER_LANG = {
    "zh-CN": {"chapters": 147, "storyUnits": 1636, "trails": 671},
    "en": {"chapters": 137, "storyUnits": 1509, "trails": 620},
    "ja": {"chapters": 136, "storyUnits": 1505, "trails": 620},
    "ko": {"chapters": 136, "storyUnits": 1505, "trails": 620},
    "zh-TW": {"chapters": 136, "storyUnits": 1505, "trails": 620},
}


def assert_cond(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def validate(wiki_dir: Path) -> None:
    index_path = wiki_dir / "story_index.json"
    speakers_path = wiki_dir / "speakers.json"
    variants_path = wiki_dir / "name_variants.json"
    assert_cond(index_path.exists(), f"Missing {index_path}")
    assert_cond(speakers_path.exists(), f"Missing {speakers_path}")
    assert_cond(variants_path.exists(), f"Missing {variants_path}")

    index = json.loads(index_path.read_text(encoding="utf-8"))
    speakers = json.loads(speakers_path.read_text(encoding="utf-8"))
    variants = json.loads(variants_path.read_text(encoding="utf-8"))

    for key in ("version", "generatedAt", "stats", "categories"):
        assert_cond(key in index, f"story_index missing '{key}'")

    stats = index["stats"]
    for skey in ("categories", "groups", "chapters", "scenes", "lines", "voicedLines", "videoScenes", "speakers"):
        assert_cond(skey in stats, f"story_index.stats missing '{skey}'")

    assert_cond(stats["chapterFiles"] == EXPECTED_TOTAL_FILES, f"Expected {EXPECTED_TOTAL_FILES} chapter files, got {stats['chapterFiles']}")
    assert_cond(stats["totalStoryUnitsAcrossLangs"] == EXPECTED_TOTAL_UNITS, f"Expected {EXPECTED_TOTAL_UNITS} story units, got {stats['totalStoryUnitsAcrossLangs']}")
    assert_cond(stats["totalTrailsAcrossLangs"] == EXPECTED_TOTAL_TRAILS, f"Expected {EXPECTED_TOTAL_TRAILS} trails, got {stats['totalTrailsAcrossLangs']}")

    for lang, exp in EXPECTED_PER_LANG.items():
        got = stats["languages"].get(lang)
        assert_cond(got == exp, f"Language {lang} mismatch: expected {exp}, got {got}")

    # Validate categories -> groups -> chapters and every chapter JSON + i18n JSON
    chapter_count_check = 0
    seen_chapter_ids: set[str] = set()
    index_speakers_union: set[str] = set()
    chapter_301_entry = None
    for cat in index["categories"]:
        for k in ("id", "label", "labelJp", "groupCount", "chapterCount", "groups"):
            assert_cond(k in cat, f"Category missing '{k}'")
        assert_cond(len(cat["groups"]) == cat["groupCount"], f"groupCount mismatch in {cat['id']}")
        cat_ch_sum = 0
        for grp in cat["groups"]:
            for k in ("id", "title", "titleVi", "titleJp", "titleCn", "chapterCount", "chapters"):
                assert_cond(k in grp, f"Group missing '{k}'")
            assert_cond(len(grp["chapters"]) == grp["chapterCount"], f"chapterCount mismatch in {grp['id']}")
            cat_ch_sum += grp["chapterCount"]
            for ch in grp["chapters"]:
                cid = ch["id"]
                if cid == "301":
                    chapter_301_entry = ch
                index_speakers_union.update(ch["speakers"])
                assert_cond(cid not in seen_chapter_ids, f"Duplicate canonical chapter id: {cid}")
                seen_chapter_ids.add(cid)
                chapter_count_check += 1
                for k in ("id", "part", "title", "synopsis", "sceneCount", "lineCount", "voicedCount", "videoCount", "hasVi", "hasCn", "speakers", "titleVi", "titleCn", "synopsisVi", "synopsisCn"):
                    assert_cond(k in ch, f"Chapter index entry {cid} missing '{k}'")

                ch_file = wiki_dir / "chapters" / f"{cid}.json"
                assert_cond(ch_file.exists(), f"Missing chapter JSON: {ch_file}")
                ch_data = json.loads(ch_file.read_text(encoding="utf-8"))
                for k in ("id", "title", "synopsis", "sceneCount", "lineCount", "voicedCount", "videoCount", "speakers", "scenes"):
                    assert_cond(k in ch_data, f"Chapter {cid} JSON missing '{k}'")
                assert_cond(len(ch_data["scenes"]) == ch["sceneCount"], f"sceneCount mismatch for {cid}")
                assert_cond(ch_data["lineCount"] == ch["lineCount"], f"lineCount mismatch for {cid}")

                scene_ids = {s["id"] for s in ch_data["scenes"]}
                assert_cond(len(scene_ids) == len(ch_data["scenes"]), f"Duplicate scene IDs in chapter {cid}")
                for sc in ch_data["scenes"]:
                    for k in ("id", "title", "lines", "choices"):
                        assert_cond(k in sc, f"Scene {sc.get('id')} in {cid} missing '{k}'")
                    assert_cond(
                        not (len(sc["lines"]) == 0 and len(sc["choices"]) > 0),
                        f"Empty scene with choices in {cid}/{sc['id']}",
                    )
                    for ln in sc["lines"]:
                        for k in ("lineId", "speakerId", "text", "voiceId", "cgId", "videoId"):
                            assert_cond(k in ln, f"Line in {sc['id']} missing '{k}'")
                        if ln["speakerId"] is not None:
                            assert_cond(ln["speakerId"] in speakers, f"Unknown speakerId {ln['speakerId']} in {cid}/{sc['id']}")
                    for c in sc["choices"]:
                        for k in ("index", "text", "targetSceneId"):
                            assert_cond(k in c, f"Choice in {sc['id']} missing '{k}'")
                        assert_cond(c["targetSceneId"] in scene_ids, f"Dangling targetSceneId {c['targetSceneId']} in {cid}/{sc['id']}")

                for lang in ch["languages"]:
                    i18n_file = wiki_dir / "i18n" / lang / f"{cid}.json"
                    assert_cond(i18n_file.exists(), f"Missing i18n file: {i18n_file}")
                    i18n_data = json.loads(i18n_file.read_text(encoding="utf-8"))
                    assert_cond(isinstance(i18n_data.get("lines"), list), f"i18n {lang}/{cid} lines must be a list")
                    assert_cond(isinstance(i18n_data.get("scenes"), list) and len(i18n_data["scenes"]) > 0, f"i18n {lang}/{cid} missing scenes")
                    i18n_scene_ids = {s["id"] for s in i18n_data["scenes"]}
                    for ln in i18n_data["lines"]:
                        assert_cond(ln.get("lineId") and "text" in ln, f"i18n {lang}/{cid} line missing lineId/text")
                        assert_cond(ln.get("sceneId") in i18n_scene_ids, f"i18n {lang}/{cid} line sceneId {ln.get('sceneId')} not in scenes")

        assert_cond(cat_ch_sum == cat["chapterCount"], f"Category {cat['id']} chapterCount mismatch")

    assert_cond(chapter_count_check == stats["chapters"], "Total chapter count mismatch")
    assert_cond(len(speakers) == stats["speakers"], "Speaker count mismatch")
    orphan_speakers = [sid for sid in speakers if sid not in index_speakers_union]
    assert_cond(len(orphan_speakers) == 0, f"Found {len(orphan_speakers)} orphan speakers not in story_index: {orphan_speakers[:5]}")
    for sid, spk in speakers.items():
        for k in ("name", "portraitUrl", "color"):
            assert_cond(k in spk, f"Speaker {sid} missing '{k}'")
        assert_cond(spk.get("lineCount", 0) > 0 and spk.get("chapterCount", 0) > 0, f"Speaker {sid} has zero lineCount/chapterCount")
        purl = spk.get("portraitUrl")
        if purl and isinstance(purl, str) and purl.startswith("/assets/"):
            asset_file = wiki_dir.parent / "public" / purl.lstrip("/")
            assert_cond(asset_file.exists(), f"Speaker {sid} points to missing local asset {asset_file}")
    assert_cond(len(variants.get("pairs", [])) > 0, "name_variants.json has no pairs")

    # Validate Phase 3 VI translations (301 complete + 101 partial + _status.json)
    assert_cond(chapter_301_entry is not None and chapter_301_entry.get("hasVi") is True, "Chapter 301 must have hasVi=True in story_index")
    vi_301_path = wiki_dir / "i18n" / "vi" / "301.json"
    vi_101_path = wiki_dir / "i18n" / "vi" / "101.json"
    vi_status_path = wiki_dir / "i18n" / "vi" / "_status.json"
    assert_cond(vi_301_path.exists(), f"Missing {vi_301_path}")
    assert_cond(vi_101_path.exists(), f"Missing {vi_101_path}")
    assert_cond(vi_status_path.exists(), f"Missing {vi_status_path}")
    vi_301 = json.loads(vi_301_path.read_text(encoding="utf-8"))
    vi_101 = json.loads(vi_101_path.read_text(encoding="utf-8"))
    vi_status = json.loads(vi_status_path.read_text(encoding="utf-8"))
    assert_cond("301" in (vi_status.get("chapters") or []) and "101" in (vi_status.get("chapters") or []), "i18n/vi/_status.json must register both 301 and 101")
    assert_cond(vi_status.get("translatedChapters", 0) >= 2, "translatedChapters must be >= 2")
    prog_map = vi_status.get("progressByChapter") or {}
    assert_cond(prog_map.get("301", {}).get("complete") is True, "301 progressByChapter must be complete=True")
    assert_cond(prog_map.get("101", {}).get("complete") is False and prog_map.get("101", {}).get("translatedLines", 0) >= 186, "101 progressByChapter must track partial >= 186 lines")
    ch_301_base = json.loads((wiki_dir / "chapters" / "301.json").read_text(encoding="utf-8"))
    ch_101_base = json.loads((wiki_dir / "chapters" / "101.json").read_text(encoding="utf-8"))
    assert_cond(len(vi_301.get("lines", [])) == ch_301_base["lineCount"], f"vi/301 line count mismatch: {len(vi_301.get('lines', []))} != {ch_301_base['lineCount']}")
    assert_cond(len(vi_301.get("scenes", [])) == len(ch_301_base["scenes"]), "vi/301 scene count mismatch")
    assert_cond(186 <= len(vi_101.get("lines", [])) < ch_101_base["lineCount"], f"vi/101 line count out of range: {len(vi_101.get('lines', []))}")

    print(
        f"[VALID] All checks passed!\n"
        f"  Categories: {stats['categories']} | Groups: {stats['groups']} | Canonical chapters: {stats['chapters']}\n"
        f"  Compendium files: {stats['chapterFiles']} | Story units (5 langs): {stats['totalStoryUnitsAcrossLangs']} | Trails (5 langs): {stats['totalTrailsAcrossLangs']}\n"
        f"  Canonical scenes: {stats['scenes']} | Canonical lines: {stats['lines']} | Speakers: {stats['speakers']}"
    )


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="wiki-data", help="Path to generated wiki-data directory")
    args = ap.parse_args()
    validate(Path(args.dir))
    return 0


if __name__ == "__main__":
    sys.exit(main())
