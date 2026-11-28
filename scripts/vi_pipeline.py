#!/usr/bin/env python3
"""
Vietnamese translation workflow CLI (Phase 3) for re1999-story-web.

Commands:
  python scripts/vi_pipeline.py export --chapter <id>
  python scripts/vi_pipeline.py import --chapter <id> | --all
  python scripts/vi_pipeline.py status
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PLACEHOLDER_RE = re.compile(r"(\{[A-Za-z0-9_.-]+\}|%[sd]|\\n)")

DEFAULT_SECTIONS_VI: dict[str, str] = {
    "ENTER VERTIN": "NHẬP TÊN VERTIN",
    "ENTER OTHER NAME": "NHẬP TÊN KHÁC",
    "NEXT SCENE": "CHUYỂN CẢNH",
    "COMBAT": "CHIẾN ĐẤU",
    "TALK AGAIN": "NÓI CHUYỆN LẠI",
}

DEFAULT_SPEAKERS_VI: dict[str, str] = {
    "vertin": "Vertin",
    "sonetto": "Sonetto",
    "regulus": "Regulus",
    "apple": "APPLe",
    "druvis_iii": "Druvis III",
    "lilya": "Lilya",
    "matilda": "Matilda",
    "sotheby": "Sotheby",
    "schneider": "Schneider",
    "madam_z": "Madam Z",
    "arcana": "Arcana",
    "forget_me_not": "Forget Me Not",
    "x": "X",
}

EXACT_PUNCTUATION_FILL = {"...", "……", "—", "-", "?!", "!?", "?", "!"}


def resolve_project_root() -> Path:
    cwd = Path.cwd()
    if (cwd / "wiki-data").exists():
        return cwd
    return Path(__file__).resolve().parents[1]


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def dump_json_pretty(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def dump_json_compact(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _extract_placeholders(text: str) -> list[str]:
    return sorted(PLACEHOLDER_RE.findall(text or ""))


def _align_scene_lines(
    en_lines: list[dict[str, Any]],
    cn_lines: list[dict[str, Any]],
) -> list[dict[str, Any] | None]:
    """Align base scene lines to corresponding zh-CN scene lines."""
    if not cn_lines:
        return [None] * len(en_lines)
    if len(en_lines) == len(cn_lines):
        return list(cn_lines)

    en_sigs = [(ln.get("speakerId") or "", ln.get("type") or "") for ln in en_lines]
    cn_sigs = [(ln.get("speakerId") or "", ln.get("type") or "") for ln in cn_lines]
    sm = difflib.SequenceMatcher(None, en_sigs, cn_sigs, autojunk=False)
    aligned: list[dict[str, Any] | None] = [None] * len(en_lines)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag in ("equal", "replace"):
            span = min(i2 - i1, j2 - j1)
            for k in range(span):
                aligned[i1 + k] = cn_lines[j1 + k]
    return aligned


def _load_jsonl_records(jsonl_path: Path) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    if not jsonl_path.exists():
        return records
    for line_no, raw in enumerate(jsonl_path.read_text(encoding="utf-8").splitlines(), start=1):
        stripped = raw.strip()
        if not stripped:
            continue
        try:
            obj = json.loads(stripped)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSON in {jsonl_path}:{line_no}: {exc}") from exc
        if not isinstance(obj, dict) or "key" not in obj or "kind" not in obj:
            raise ValueError(f"Malformed translation record at {jsonl_path}:{line_no}: missing key/kind")
        records.append(obj)
    return records


def build_tm(wiki_dir: Path, trans_dir: Path) -> dict[str, Any]:
    """Build or refresh Translation Memory from name_variants, existing vi/*.json, and translations/vi/*.jsonl."""
    en_to_vi: dict[str, str] = {}
    zh_to_vi: dict[str, str] = {}
    terms_en_to_vi: dict[str, str] = {}
    terms_zh_to_vi: dict[str, str] = {}
    speakers_vi: dict[str, str] = dict(DEFAULT_SPEAKERS_VI)
    sections_vi: dict[str, str] = dict(DEFAULT_SECTIONS_VI)
    sources: set[str] = set()

    # 1. Seed glossary terms from name_variants.json
    variants_path = wiki_dir / "name_variants.json"
    if variants_path.exists():
        variants = load_json(variants_path)
        for pair in variants.get("pairs", []):
            en = (pair.get("en") or "").strip()
            zh = (pair.get("key") or "").strip()
            hv = (pair.get("hv") or "").strip()
            kind = pair.get("kind") or ""
            if hv and en and kind != "character":
                terms_en_to_vi[en] = hv
            if hv and zh and kind != "character":
                terms_zh_to_vi[zh] = hv

    # 2. Extract aligned pairs from compiled wiki-data/i18n/vi/*.json
    vi_dir = wiki_dir / "i18n" / "vi"
    if vi_dir.exists():
        for vi_file in sorted(vi_dir.glob("*.json")):
            if vi_file.name.startswith("_"):
                continue
            cid = vi_file.stem
            base_file = wiki_dir / "chapters" / f"{cid}.json"
            if not base_file.exists():
                continue
            sources.add(cid)
            vi_data = load_json(vi_file)
            base_data = load_json(base_file)
            cn_file = wiki_dir / "i18n" / "zh-CN" / f"{cid}.json"
            cn_data = load_json(cn_file) if cn_file.exists() else None

            if vi_data.get("title") and base_data.get("title"):
                en_to_vi.setdefault(base_data["title"], vi_data["title"])
                if cn_data and cn_data.get("title"):
                    zh_to_vi.setdefault(cn_data["title"], vi_data["title"])
            if vi_data.get("synopsis") and base_data.get("synopsis"):
                en_to_vi.setdefault(base_data["synopsis"], vi_data["synopsis"])
                if cn_data and cn_data.get("synopsis"):
                    zh_to_vi.setdefault(cn_data["synopsis"], vi_data["synopsis"])

            base_scenes_map = {sc["id"]: sc for sc in base_data.get("scenes", [])}
            cn_scenes_map = {sc["id"]: sc for sc in cn_data.get("scenes", [])} if cn_data else {}
            cn_lines_by_sc: dict[str, list[dict[str, Any]]] = {}
            if cn_data:
                for cl in cn_data.get("lines", []):
                    cn_lines_by_sc.setdefault(cl["sceneId"], []).append(cl)

            base_lines_by_id: dict[str, dict[str, Any]] = {}
            cn_line_by_en_line_id: dict[str, str] = {}
            for sc in base_data.get("scenes", []):
                sc_cn_lines = cn_lines_by_sc.get(sc["id"], [])
                aligned_cn = _align_scene_lines(sc.get("lines", []), sc_cn_lines)
                for idx, bln in enumerate(sc.get("lines", [])):
                    base_lines_by_id[bln["lineId"]] = bln
                    if aligned_cn[idx]:
                        cn_line_by_en_line_id[bln["lineId"]] = aligned_cn[idx]["text"]

            for vsc in vi_data.get("scenes", []):
                bsc = base_scenes_map.get(vsc["id"])
                csc = cn_scenes_map.get(vsc["id"])
                if bsc and vsc.get("title"):
                    raw_t = bsc["title"].split(" — Choice ", 1)[0]
                    vi_t = vsc["title"].split(" — Lựa chọn ", 1)[0]
                    en_to_vi.setdefault(raw_t, vi_t)
                    if csc and csc.get("title"):
                        raw_ct = csc["title"].split(" — Choice ", 1)[0].split(" — Lựa chọn ", 1)[0]
                        zh_to_vi.setdefault(raw_ct, vi_t)
                b_choices = {c["index"]: c["text"] for c in (bsc or {}).get("choices", [])}
                c_choices = {c["index"]: c["text"] for c in (csc or {}).get("choices", [])}
                for vc in vsc.get("choices", []):
                    idx = vc["index"]
                    if idx in b_choices and vc.get("text"):
                        en_to_vi.setdefault(b_choices[idx], vc["text"])
                        if idx in c_choices:
                            zh_to_vi.setdefault(c_choices[idx], vc["text"])

            for vln in vi_data.get("lines", []):
                lid = vln.get("lineId", "")
                bln = base_lines_by_id.get(lid)
                if not bln:
                    continue
                vtext = (vln.get("text") or "").strip()
                if not vtext:
                    continue
                btext = (bln.get("text") or "").strip()
                if bln.get("type") == "section":
                    sections_vi.setdefault(btext, vtext)
                elif btext:
                    en_to_vi.setdefault(btext, vtext)
                    ctext = (cn_line_by_en_line_id.get(lid) or "").strip()
                    if ctext:
                        zh_to_vi.setdefault(ctext, vtext)
                sid = bln.get("speakerId")
                vspk = (vln.get("speakerName") or "").strip()
                if sid and vspk:
                    speakers_vi.setdefault(sid, vspk)

    # 3. Also layer any human translations from translations/vi/*.jsonl
    if trans_dir.exists():
        for jf in sorted(trans_dir.glob("*.jsonl")):
            for rec in _load_jsonl_records(jf):
                vi_val = (rec.get("vi") or "").strip()
                if not vi_val:
                    continue
                en_val = (rec.get("en") or "").strip()
                zh_val = (rec.get("zh_cn") or "").strip()
                key = rec["key"]
                if key.startswith("meta:speaker:"):
                    sid = key.split("meta:speaker:", 1)[1]
                    speakers_vi[sid] = vi_val
                else:
                    if en_val:
                        en_to_vi[en_val] = vi_val
                    if zh_val:
                        zh_to_vi[zh_val] = vi_val

    tm = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "sources": sorted(sources),
        "sections": sections_vi,
        "speakers": speakers_vi,
        "termsEnToVi": terms_en_to_vi,
        "termsZhToVi": terms_zh_to_vi,
        "enToVi": en_to_vi,
        "zhToVi": zh_to_vi,
    }
    dump_json_pretty(trans_dir / "_tm.json", tm)
    return tm


def _prefill_vi(
    key: str,
    kind: str,
    en_text: str,
    zh_text: str,
    existing_map: dict[str, str],
    tm: dict[str, Any],
    intra_seen: dict[str, str],
    force: bool = False,
) -> tuple[str, str]:
    """Return (vi_text, source_tag)."""
    if not force and key in existing_map and existing_map[key].strip():
        return existing_map[key].strip(), "existing"

    en_s = (en_text or "").strip()
    zh_s = (zh_text or "").strip()

    if key.startswith("meta:speaker:"):
        sid = key.split("meta:speaker:", 1)[1]
        if sid in tm.get("speakers", {}):
            return tm["speakers"][sid], "tm_speaker"
        if en_s in tm.get("termsEnToVi", {}):
            return tm["termsEnToVi"][en_s], "term"
        if zh_s in tm.get("termsZhToVi", {}):
            return tm["termsZhToVi"][zh_s], "term"
        return "", ""

    if en_s in tm.get("sections", {}):
        return tm["sections"][en_s], "tm_section"
    if en_s in EXACT_PUNCTUATION_FILL:
        return en_s, "punct"
    if en_s and en_s in tm.get("enToVi", {}):
        return tm["enToVi"][en_s], "tm_en"
    if not en_s and zh_s and zh_s in tm.get("zhToVi", {}):
        return tm["zhToVi"][zh_s], "tm_zh"
    if en_s and en_s in tm.get("termsEnToVi", {}):
        return tm["termsEnToVi"][en_s], "term"
    if not en_s and zh_s and zh_s in tm.get("termsZhToVi", {}):
        return tm["termsZhToVi"][zh_s], "term"
    if en_s and en_s in intra_seen:
        return intra_seen[en_s], "dup"
    if not en_s and zh_s and zh_s in intra_seen:
        return intra_seen[zh_s], "dup"
    return "", ""


def export_chapter(
    chapter_id: str,
    wiki_dir: Path,
    trans_dir: Path,
    force: bool = False,
) -> Path:
    base_path = wiki_dir / "chapters" / f"{chapter_id}.json"
    if not base_path.exists():
        raise FileNotFoundError(f"Chapter JSON not found: {base_path}")

    base = load_json(base_path)
    cn_path = wiki_dir / "i18n" / "zh-CN" / f"{chapter_id}.json"
    cn_data = load_json(cn_path) if cn_path.exists() else None
    is_cn_default = base.get("defaultLang") == "zh-CN"

    # Preserve existing translations from translations/vi/<id>.jsonl or wiki-data/i18n/vi/<id>.json
    existing_map: dict[str, str] = {}
    out_path = trans_dir / f"{chapter_id}.jsonl"
    if not force and out_path.exists():
        for rec in _load_jsonl_records(out_path):
            if (rec.get("vi") or "").strip():
                existing_map[rec["key"]] = rec["vi"].strip()

    existing_vi_json = wiki_dir / "i18n" / "vi" / f"{chapter_id}.json"
    if not force and existing_vi_json.exists():
        vdata = load_json(existing_vi_json)
        if vdata.get("title") and not existing_map.get("meta:title"):
            existing_map["meta:title"] = vdata["title"]
        if vdata.get("synopsis") and not existing_map.get("meta:synopsis"):
            existing_map["meta:synopsis"] = vdata["synopsis"]
        for vsc in vdata.get("scenes", []):
            sid = vsc["id"]
            if vsc.get("title") and f"scene_title:{sid}" not in existing_map:
                existing_map[f"scene_title:{sid}"] = vsc["title"]
            if vsc.get("synopsis") and f"meta:scene_synopsis:{sid}" not in existing_map:
                existing_map[f"meta:scene_synopsis:{sid}"] = vsc["synopsis"]
            for vc in vsc.get("choices", []):
                ckey = f"choice:{sid}:{vc['index']}"
                if vc.get("text") and ckey not in existing_map:
                    existing_map[ckey] = vc["text"]
            for vtr in vsc.get("trails", []):
                if vtr.get("description") and f"meta:trail_desc:{vtr['sceneId']}" not in existing_map:
                    existing_map[f"meta:trail_desc:{vtr['sceneId']}"] = vtr["description"]
        for vln in vdata.get("lines", []):
            lkey = f"line:{vln['lineId']}"
            if (vln.get("text") or "").strip() and lkey not in existing_map:
                existing_map[lkey] = vln["text"].strip()
            if vln.get("speakerId") and vln.get("speakerName"):
                skey = f"meta:speaker:{vln['speakerId']}"
                existing_map.setdefault(skey, vln["speakerName"])

    tm = build_tm(wiki_dir, trans_dir)

    cn_scenes_map = {sc["id"]: sc for sc in cn_data.get("scenes", [])} if cn_data else {}
    cn_lines_by_sc: dict[str, list[dict[str, Any]]] = {}
    if cn_data:
        for cl in cn_data.get("lines", []):
            cn_lines_by_sc.setdefault(cl["sceneId"], []).append(cl)

    records: list[dict[str, Any]] = []
    intra_seen: dict[str, str] = {}
    prefill_counts: dict[str, int] = {}

    def emit(key: str, kind: str, speaker: str | None, en_val: str, zh_val: str) -> None:
        vi_val, src = _prefill_vi(key, kind, en_val, zh_val, existing_map, tm, intra_seen, force=force)
        if vi_val:
            prefill_counts[src] = prefill_counts.get(src, 0) + 1
            if not key.startswith("meta:speaker:"):
                if en_val.strip():
                    intra_seen.setdefault(en_val.strip(), vi_val)
                if zh_val.strip():
                    intra_seen.setdefault(zh_val.strip(), vi_val)
        records.append({
            "key": key,
            "kind": kind,
            "speaker": speaker,
            "en": en_val,
            "zh_cn": zh_val,
            "vi": vi_val,
        })

    # 1. Chapter metadata
    ch_en_title = "" if is_cn_default else (base.get("title") or "")
    ch_zh_title = (base.get("title") or "") if is_cn_default else ((cn_data or {}).get("title") or "")
    emit("meta:title", "meta", None, ch_en_title, ch_zh_title)

    ch_en_syn = "" if is_cn_default else (base.get("synopsis") or "")
    ch_zh_syn = (base.get("synopsis") or "") if is_cn_default else ((cn_data or {}).get("synopsis") or "")
    if ch_en_syn or ch_zh_syn:
        emit("meta:synopsis", "meta", None, ch_en_syn, ch_zh_syn)

    # 2. Distinct chapter speakers
    seen_speakers: dict[str, tuple[str, str]] = {}
    for sc in base.get("scenes", []):
        cn_sc_lines = cn_lines_by_sc.get(sc["id"], [])
        aligned_cn = _align_scene_lines(sc.get("lines", []), cn_sc_lines)
        for idx, ln in enumerate(sc.get("lines", [])):
            sid = ln.get("speakerId")
            sname = (ln.get("speakerName") or "").strip()
            if sid and sname and sid not in seen_speakers:
                en_spk = "" if is_cn_default else sname
                zh_spk = sname if is_cn_default else ((aligned_cn[idx] or {}).get("speakerName") or "")
                seen_speakers[sid] = (en_spk, zh_spk)

    for sid, (en_spk, zh_spk) in seen_speakers.items():
        emit(f"meta:speaker:{sid}", "meta", en_spk or zh_spk or sid, en_spk, zh_spk)

    # 3. Scenes -> titles, synopses, trails, lines, choices
    for sc in base.get("scenes", []):
        sc_id = sc["id"]
        csc = cn_scenes_map.get(sc_id)
        sc_en_title = "" if is_cn_default else (sc.get("title") or "")
        sc_zh_title = (sc.get("title") or "") if is_cn_default else ((csc or {}).get("title") or "")
        emit(f"scene_title:{sc_id}", "scene_title", None, sc_en_title, sc_zh_title)

        sc_en_syn = "" if is_cn_default else (sc.get("synopsis") or "")
        sc_zh_syn = (sc.get("synopsis") or "") if is_cn_default else ((csc or {}).get("synopsis") or "")
        if sc_en_syn or sc_zh_syn:
            emit(f"meta:scene_synopsis:{sc_id}", "meta", None, sc_en_syn, sc_zh_syn)

        if sc.get("trails"):
            cn_trails = {t["sceneId"]: t for t in (csc or {}).get("trails", [])}
            for tr in sc["trails"]:
                ctr = cn_trails.get(tr["sceneId"])
                t_en_desc = "" if is_cn_default else (tr.get("description") or "")
                t_zh_desc = (tr.get("description") or "") if is_cn_default else ((ctr or {}).get("description") or "")
                if t_en_desc or t_zh_desc:
                    emit(f"meta:trail_desc:{tr['sceneId']}", "meta", None, t_en_desc, t_zh_desc)

        cn_sc_lines = cn_lines_by_sc.get(sc_id, [])
        aligned_cn = _align_scene_lines(sc.get("lines", []), cn_sc_lines)
        for idx, ln in enumerate(sc.get("lines", [])):
            l_en = "" if is_cn_default else (ln.get("text") or "")
            l_zh = (ln.get("text") or "") if is_cn_default else ((aligned_cn[idx] or {}).get("text") or "")
            spk_label = ln.get("speakerName") or ln.get("speakerId")
            emit(f"line:{ln['lineId']}", "line", spk_label, l_en, l_zh)

        cn_choices = {c["index"]: c.get("text") or "" for c in (csc or {}).get("choices", [])}
        for c in sc.get("choices", []):
            c_en = "" if is_cn_default else (c.get("text") or "")
            c_zh = (c.get("text") or "") if is_cn_default else cn_choices.get(c["index"], "")
            emit(f"choice:{sc_id}:{c['index']}", "choice", None, c_en, c_zh)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8", newline="\n") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    filled = sum(prefill_counts.values())
    print(
        f"[export] {chapter_id} -> {out_path} ({len(records)} rows, pre-filled {filled}/{len(records)}: {prefill_counts})"
    )
    return out_path


def sync_vi_metadata(wiki_dir: Path) -> dict[str, Any]:
    """
    Reconcile wiki-data/i18n/vi/_status.json and wiki-data/story_index.json
    against all compiled wiki-data/i18n/vi/*.json files.
    """
    vi_dir = wiki_dir / "i18n" / "vi"
    index_path = wiki_dir / "story_index.json"
    idx_data = load_json(index_path)

    vi_files = {}
    if vi_dir.exists():
        for f in sorted(vi_dir.glob("*.json")):
            if not f.name.startswith("_"):
                vi_files[f.stem] = load_json(f)

    progress_by_chapter: dict[str, dict[str, Any]] = {}
    chapters_list: list[str] = []
    total_translated_lines = 0
    total_archive_lines = 0
    total_chapters = 0

    for cat in idx_data.get("categories", []):
        cat_id = cat["id"]
        for grp in cat.get("groups", []):
            for ch in grp.get("chapters", []):
                cid = ch["id"]
                total_chapters += 1
                total_lines = int(ch.get("lineCount") or 0)
                total_archive_lines += total_lines

                vdata = vi_files.get(cid)
                if vdata and isinstance(vdata.get("lines"), list) and len(vdata["lines"]) > 0:
                    # Deduplicate/verify line count against base
                    translated_lines = len({ln.get("lineId") for ln in vdata["lines"] if ln.get("lineId")})
                    pct = round(min(100.0, (translated_lines * 100.0 / total_lines)) if total_lines else 100.0, 1)
                    complete = translated_lines >= total_lines
                    total_translated_lines += min(translated_lines, total_lines)
                    chapters_list.append(cid)

                    title_vi = (vdata.get("title") or "").strip() or ch.get("titleVi") or None
                    syn_vi = (vdata.get("synopsis") or "").strip() or ch.get("synopsisVi") or None
                    if title_vi == ch.get("title") and not complete:
                        title_vi = ch.get("titleVi")

                    ch["hasVi"] = True
                    ch["titleVi"] = title_vi
                    ch["synopsisVi"] = syn_vi
                    ch["viTranslatedLines"] = translated_lines
                    ch["viProgress"] = pct
                    ch["viComplete"] = complete
                    if "vi" not in ch["languages"]:
                        ch["languages"].append("vi")

                    progress_by_chapter[cid] = {
                        "title": ch.get("title", cid),
                        "titleVi": title_vi,
                        "categoryId": cat_id,
                        "translatedLines": translated_lines,
                        "totalLines": total_lines,
                        "percent": pct,
                        "complete": complete,
                    }
                else:
                    ch["hasVi"] = False
                    ch["viTranslatedLines"] = 0
                    ch["viProgress"] = 0.0
                    ch["viComplete"] = False
                    if "vi" in ch.get("languages", []):
                        ch["languages"] = [l for l in ch["languages"] if l != "vi"]

    chapters_list = sorted(set(chapters_list), key=lambda x: (len(x), x))
    overall_pct = round(
        (total_translated_lines * 100.0 / total_archive_lines) if total_archive_lines else 0.0, 2
    )
    complete_count = sum(1 for v in progress_by_chapter.values() if v["complete"])
    partial_count = len(progress_by_chapter) - complete_count

    status_obj = {
        "lang": "vi",
        "status": "in_progress" if progress_by_chapter else "placeholder",
        "message": (
            f"Đã dịch hoàn chỉnh {complete_count} chương và đang dịch một phần {partial_count} chương "
            f"({total_translated_lines:,}/{total_archive_lines:,} dòng — {overall_pct}%)."
        ),
        "translatedChapters": len(chapters_list),
        "completeChapters": complete_count,
        "partialChapters": partial_count,
        "totalChapters": total_chapters,
        "totalLinesTranslated": total_translated_lines,
        "totalLines": total_archive_lines,
        "overallPercent": overall_pct,
        "chapters": chapters_list,
        "progressByChapter": progress_by_chapter,
    }

    dump_json_pretty(vi_dir / "_status.json", status_obj)
    dump_json_compact(index_path, idx_data)
    return status_obj


def import_chapter(
    chapter_id: str,
    wiki_dir: Path,
    trans_dir: Path,
    strict: bool = False,
) -> dict[str, Any] | None:
    jsonl_path = trans_dir / f"{chapter_id}.jsonl"
    base_path = wiki_dir / "chapters" / f"{chapter_id}.json"
    if not jsonl_path.exists():
        raise FileNotFoundError(f"Missing translation file: {jsonl_path}")
    if not base_path.exists():
        raise FileNotFoundError(f"Missing base chapter JSON: {base_path}")

    base = load_json(base_path)
    records = _load_jsonl_records(jsonl_path)

    base_scenes_map = {sc["id"]: sc for sc in base.get("scenes", [])}
    base_lines_map: dict[str, tuple[str, dict[str, Any]]] = {}
    base_choices_map: set[tuple[str, int]] = set()
    base_trail_ids: set[str] = set()
    for sc in base.get("scenes", []):
        for ln in sc.get("lines", []):
            base_lines_map[ln["lineId"]] = (sc["id"], ln)
        for c in sc.get("choices", []):
            base_choices_map.add((sc["id"], int(c["index"])))
        for tr in sc.get("trails", []) or []:
            base_trail_ids.add(tr["sceneId"])

    title_vi: str | None = None
    synopsis_vi: str | None = None
    speaker_vi_map: dict[str, str] = {}
    scene_title_vi: dict[str, str] = {}
    scene_syn_vi: dict[str, str] = {}
    trail_desc_vi: dict[str, str] = {}
    choice_vi_map: dict[tuple[str, int], str] = {}
    line_vi_map: dict[str, str] = {}
    placeholder_warnings: list[str] = []

    for rec in records:
        key = rec["key"]
        kind = rec["kind"]
        vi_val = (rec.get("vi") or "").strip()
        en_val = rec.get("en") or ""

        # Structural ID verification
        if kind == "line":
            if not key.startswith("line:"):
                raise ValueError(f"{chapter_id}: line record has invalid key '{key}'")
            lid = key.split("line:", 1)[1]
            if lid not in base_lines_map:
                raise ValueError(f"{chapter_id}: unknown lineId '{lid}' in {jsonl_path}")
            if vi_val:
                line_vi_map[lid] = vi_val
                if en_val and _extract_placeholders(en_val) != _extract_placeholders(vi_val):
                    placeholder_warnings.append(
                        f"{lid}: expected placeholders {_extract_placeholders(en_val)}, got {_extract_placeholders(vi_val)}"
                    )
        elif kind == "scene_title":
            sid = key.split("scene_title:", 1)[1]
            if sid not in base_scenes_map:
                raise ValueError(f"{chapter_id}: unknown sceneId '{sid}' in {jsonl_path}")
            if vi_val:
                scene_title_vi[sid] = vi_val
        elif kind == "choice":
            parts = key.split(":")
            if len(parts) != 3:
                raise ValueError(f"{chapter_id}: malformed choice key '{key}'")
            _, sid, idx_str = parts
            cidx = int(idx_str)
            if (sid, cidx) not in base_choices_map:
                raise ValueError(f"{chapter_id}: unknown choice ({sid}, {cidx}) in {jsonl_path}")
            if vi_val:
                choice_vi_map[(sid, cidx)] = vi_val
        elif kind == "meta":
            if key == "meta:title" and vi_val:
                title_vi = vi_val
            elif key == "meta:synopsis" and vi_val:
                synopsis_vi = vi_val
            elif key.startswith("meta:speaker:") and vi_val:
                spk_id = key.split("meta:speaker:", 1)[1]
                speaker_vi_map[spk_id] = vi_val
            elif key.startswith("meta:scene_synopsis:"):
                sid = key.split("meta:scene_synopsis:", 1)[1]
                if sid not in base_scenes_map:
                    raise ValueError(f"{chapter_id}: unknown sceneId '{sid}' in '{key}'")
                if vi_val:
                    scene_syn_vi[sid] = vi_val
            elif key.startswith("meta:trail_desc:"):
                tsid = key.split("meta:trail_desc:", 1)[1]
                if tsid not in base_trail_ids and tsid not in base_scenes_map:
                    raise ValueError(f"{chapter_id}: unknown trailId '{tsid}' in '{key}'")
                if vi_val:
                    trail_desc_vi[tsid] = vi_val

    if strict and placeholder_warnings:
        raise ValueError(f"Placeholder mismatches in {chapter_id}: {placeholder_warnings[:5]}")
    for w in placeholder_warnings[:10]:
        print(f"  [warn] {chapter_id} placeholder: {w}", file=sys.stderr)

    if not line_vi_map:
        print(f"[import] Skipping {chapter_id}: 0 translated lines in {jsonl_path}")
        return None

    total_lines = int(base.get("lineCount") or 0)
    translated_lines = len(line_vi_map)
    is_partial = translated_lines < total_lines
    percent = round(min(100.0, (translated_lines * 100.0 / total_lines)) if total_lines else 100.0, 1)

    choice_en_to_vi: dict[str, str] = {}
    for (csid, cidx), cvi in choice_vi_map.items():
        bsc = base_scenes_map.get(csid)
        if bsc:
            for c in bsc.get("choices", []):
                if int(c["index"]) == cidx and c.get("text"):
                    choice_en_to_vi[c["text"]] = cvi

    vi_scenes: list[dict[str, Any]] = []
    vi_lines: list[dict[str, Any]] = []

    for sc in base.get("scenes", []):
        sid = sc["id"]
        sc_lines = sc.get("lines", [])
        translated_in_sc = [ln for ln in sc_lines if ln["lineId"] in line_vi_map]
        has_sc_title = sid in scene_title_vi
        has_sc_syn = sid in scene_syn_vi
        translated_choices = [
            {
                "index": c["index"],
                "text": choice_vi_map[(sid, int(c["index"]))],
                "targetSceneId": c["targetSceneId"],
            }
            for c in sc.get("choices", [])
            if (sid, int(c["index"])) in choice_vi_map
        ]

        trails_out = []
        has_trail_updates = False
        for tr in sc.get("trails", []) or []:
            tsid = tr["sceneId"]
            t_title = scene_title_vi.get(tsid, tr["title"])
            t_desc = trail_desc_vi.get(tsid, tr.get("description", ""))
            if tsid in scene_title_vi or tsid in trail_desc_vi:
                has_trail_updates = True
            trails_out.append({**tr, "title": t_title, "description": t_desc})

        include_scene = (not is_partial) or bool(
            translated_in_sc or has_sc_title or has_sc_syn or translated_choices or has_trail_updates
        )
        if include_scene:
            sc_meta = {k: v for k, v in sc.items() if k != "lines"}
            if has_sc_title:
                sc_meta["title"] = scene_title_vi[sid]
            if has_sc_syn:
                sc_meta["synopsis"] = scene_syn_vi[sid]
            if sc_meta.get("branchLabel") and sc_meta["branchLabel"] in choice_en_to_vi:
                sc_meta["branchLabel"] = choice_en_to_vi[sc_meta["branchLabel"]]
            if sc.get("trails"):
                sc_meta["trails"] = trails_out
            if not is_partial:
                # For complete chapters keep all choices (translated or base fallback)
                sc_meta["choices"] = [
                    {
                        "index": c["index"],
                        "text": choice_vi_map.get((sid, int(c["index"])), c["text"]),
                        "targetSceneId": c["targetSceneId"],
                    }
                    for c in sc.get("choices", [])
                ]
            else:
                sc_meta["choices"] = translated_choices
            vi_scenes.append(sc_meta)

        for ln in sc_lines:
            lid = ln["lineId"]
            if lid not in line_vi_map:
                continue
            spk_id = ln.get("speakerId")
            raw_spk = ln.get("speakerName")
            vi_spk = speaker_vi_map.get(spk_id, raw_spk) if spk_id else raw_spk
            entry: dict[str, Any] = {
                "lineId": lid,
                "sceneId": sid,
                "speakerId": spk_id,
                "speakerName": vi_spk,
                "type": ln["type"],
                "text": line_vi_map[lid],
            }
            if ln.get("cgId"):
                entry["cgId"] = ln["cgId"]
            if ln.get("imageUrl"):
                entry["imageUrl"] = ln["imageUrl"]
            vi_lines.append(entry)

    vi_payload = {
        "id": chapter_id,
        "lang": "vi",
        "title": title_vi or base.get("title") or chapter_id,
        "synopsis": synopsis_vi if synopsis_vi is not None else (base.get("synopsis") or ""),
        "storyUnitCount": base.get("storyUnitCount", 0),
        "trailCount": base.get("trailCount", 0),
        "isPartial": is_partial,
        "translatedLines": len(vi_lines),
        "totalLines": total_lines,
        "progress": percent,
        "cgs": base.get("cgs", []),
        "scenes": vi_scenes,
        "lines": vi_lines,
    }

    vi_out_path = wiki_dir / "i18n" / "vi" / f"{chapter_id}.json"
    dump_json_compact(vi_out_path, vi_payload)
    print(
        f"[import] {chapter_id} -> {vi_out_path} ({len(vi_scenes)} scenes, {len(vi_lines)}/{total_lines} lines, {percent}%)"
    )
    return vi_payload


def import_all(wiki_dir: Path, trans_dir: Path, strict: bool = False) -> dict[str, Any]:
    if trans_dir.exists():
        for jf in sorted(trans_dir.glob("*.jsonl")):
            import_chapter(jf.stem, wiki_dir, trans_dir, strict=strict)
    status_obj = sync_vi_metadata(wiki_dir)
    build_tm(wiki_dir, trans_dir)
    return status_obj


def print_status(wiki_dir: Path) -> None:
    index_path = wiki_dir / "story_index.json"
    if not index_path.exists():
        raise FileNotFoundError(f"Missing {index_path}")
    idx_data = load_json(index_path)
    status_path = wiki_dir / "i18n" / "vi" / "_status.json"
    status_data = load_json(status_path) if status_path.exists() else {}
    prog_map = status_data.get("progressByChapter", {})

    print("\n=== Vietnamese Translation Status (Phase 3) ===")
    header = f"{'Category':<24} | {'Ch (Done/Part/Tot)':>18} | {'Lines (VI / Total)':>20} | {'Progress':>8}"
    print(header)
    print("-" * len(header))

    tot_done = tot_part = tot_ch = 0
    tot_vi_lines = tot_all_lines = 0

    for cat in idx_data.get("categories", []):
        c_done = c_part = c_tot = 0
        c_vi_lines = c_all_lines = 0
        for grp in cat.get("groups", []):
            for ch in grp.get("chapters", []):
                cid = ch["id"]
                c_tot += 1
                l_total = int(ch.get("lineCount") or 0)
                c_all_lines += l_total
                p = prog_map.get(cid)
                if p:
                    c_vi_lines += min(int(p.get("translatedLines") or 0), l_total)
                    if p.get("complete"):
                        c_done += 1
                    else:
                        c_part += 1
                elif ch.get("hasVi"):
                    c_done += 1
                    c_vi_lines += l_total

        pct = (c_vi_lines * 100.0 / c_all_lines) if c_all_lines else 0.0
        ch_str = f"{c_done}/{c_part}/{c_tot}"
        ln_str = f"{c_vi_lines:,}/{c_all_lines:,}"
        print(f"{cat['label']:<24} | {ch_str:>18} | {ln_str:>20} | {pct:7.2f}%")
        tot_done += c_done
        tot_part += c_part
        tot_ch += c_tot
        tot_vi_lines += c_vi_lines
        tot_all_lines += c_all_lines

    print("-" * len(header))
    tot_pct = (tot_vi_lines * 100.0 / tot_all_lines) if tot_all_lines else 0.0
    print(
        f"{'TOTAL':<24} | {f'{tot_done}/{tot_part}/{tot_ch}':>18} | "
        f"{f'{tot_vi_lines:,}/{tot_all_lines:,}':>20} | {tot_pct:7.2f}%"
    )

    if prog_map:
        print("\nActive Vietnamese Chapters:")
        for cid, info in sorted(prog_map.items()):
            state = "COMPLETE 100%" if info.get("complete") else f"PARTIAL {info.get('percent', 0)}%"
            tvi = info.get("titleVi") or info.get("title")
            print(
                f"  - #{cid:<7} [{state:<14}] {tvi} ({info.get('translatedLines', 0)}/{info.get('totalLines', 0)} lines)"
            )
    print()


def main() -> int:
    root = resolve_project_root()
    ap = argparse.ArgumentParser(description="Reverse: 1999 Vietnamese Translation CLI Pipeline")
    ap.add_argument("--dir", default=str(root / "wiki-data"), help="Path to wiki-data directory")
    ap.add_argument("--translations-dir", default=str(root / "translations" / "vi"), help="Path to translations/vi")

    sub = ap.add_subparsers(dest="cmd", required=True)

    p_exp = sub.add_parser("export", help="Export chapter to translations/vi/<id>.jsonl")
    p_exp.add_argument("--chapter", required=True, help="Canonical chapter ID (e.g. 101, 301)")
    p_exp.add_argument("--force", action="store_true", help="Overwrite existing translations in JSONL with TM")

    p_imp = sub.add_parser("import", help="Compile translations/vi/<id>.jsonl to wiki-data/i18n/vi/<id>.json")
    p_imp.add_argument("--chapter", help="Single chapter ID to import")
    p_imp.add_argument("--all", action="store_true", help="Import all translations/vi/*.jsonl files")
    p_imp.add_argument("--strict", action="store_true", help="Fail on placeholder mismatches")

    sub.add_parser("status", help="Print Vietnamese translation progress table by Category")

    args = ap.parse_args()
    wiki_dir = Path(args.dir)
    trans_dir = Path(args.translations_dir)

    if args.cmd == "export":
        export_chapter(args.chapter, wiki_dir, trans_dir, force=args.force)
        return 0
    if args.cmd == "import":
        if not args.all and not args.chapter:
            ap.error("import requires --chapter <id> or --all")
        if args.all:
            import_all(wiki_dir, trans_dir, strict=args.strict)
        else:
            import_chapter(args.chapter, wiki_dir, trans_dir, strict=args.strict)
            sync_vi_metadata(wiki_dir)
            build_tm(wiki_dir, trans_dir)
        return 0
    if args.cmd == "status":
        sync_vi_metadata(wiki_dir)
        print_status(wiki_dir)
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
