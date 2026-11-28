#!/usr/bin/env python3
"""
Parse Reverse1999-Story-Compendium Markdown files into static JSON for re1999-story-web (R2 / Cloudflare Pages).

Supports:
  1. Single-file prototype inspection:
       python scripts/parse_compendium.py <input.md> [output.json]
  2. Full multi-language compendium build (692 chapter files x 5 languages):
       python scripts/parse_compendium.py --compendium ../data/compendium --out wiki-data
"""
from __future__ import annotations

import argparse
import collections
import colorsys
import csv
import datetime as dt
import difflib
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

LANGS = ["en", "ja", "ko", "zh-CN", "zh-TW"]

CATEGORY_META: dict[str, dict[str, str]] = {
    "mainline": {
        "label": "Main Story",
        "labelVi": "Cốt Truyện Chính",
        "labelJp": "メインストーリー",
        "labelKo": "메인 스토리",
        "labelCn": "主线",
        "labelTw": "主線",
    },
    "activity": {
        "label": "Event Story",
        "labelVi": "Cốt Truyện Sự Kiện",
        "labelJp": "イベントストーリー",
        "labelKo": "이벤트 스토리",
        "labelCn": "活动剧情",
        "labelTw": "活動劇情",
    },
    "character": {
        "label": "Character Story",
        "labelVi": "Câu Chuyện Nhân Vật",
        "labelJp": "キャラクターストーリー",
        "labelKo": "캐릭터 스토리",
        "labelCn": "角色剧情",
        "labelTw": "角色劇情",
    },
    "anecdote": {
        "label": "Anecdote",
        "labelVi": "Dật Sử",
        "labelJp": "逸話",
        "labelKo": "일화",
        "labelCn": "轶事",
        "labelTw": "軼事",
    },
    "other": {
        "label": "Other Stories",
        "labelVi": "Chuyện Khác",
        "labelJp": "その他のストーリー",
        "labelKo": "기타 스토리",
        "labelCn": "其他剧情",
        "labelTw": "其他劇情",
    },
    "trails": {
        "label": "Standalone Trails",
        "labelVi": "Dấu Vết Độc Lập",
        "labelJp": "独立小径",
        "labelKo": "독립 트레일",
        "labelCn": "独立小径",
        "labelTw": "獨立小徑",
    },
}

CATEGORY_ORDER = ["mainline", "activity", "character", "anecdote", "other", "trails"]

CURATED_SPEAKER_COLORS: dict[str, str] = {
    "vertin": "#d4a853",
    "sonetto": "#c97a63",
    "regulus": "#e05b4f",
    "apple": "#d94f4f",
    "matilda": "#8a9ad4",
    "sotheby": "#6fb88b",
    "druvis-iii": "#6b9e78",
    "lilya": "#7898c9",
    "schneider": "#b84f5c",
    "x": "#9e8cb8",
    "madam-z": "#8c96a6",
    "37": "#69b3c9",
    "sophia": "#a685b8",
    "210": "#c48466",
    "6": "#c9b37e",
    "marcus": "#8db08b",
    "kakania": "#77a896",
    "isolde": "#9f78a8",
    "windsong": "#7aa8c9",
    "semmelweis": "#a85263",
    "enigma": "#7c91a6",
    "lucy": "#a8a391",
    "ulrich": "#8a99ad",
    "unknown": "#7d776e",
}

CHAPTER_RE = re.compile(r"^#\s+(\S+)\s*·\s*(.+?)\s*$", re.M)
EPISODE_RE = re.compile(r"^##\s+(\d+)\s*·\s*(.+?)\s*$", re.M)
STORY_UNITS_RE = re.compile(r"^-\s+(?:Story units|剧情单元|ストーリー|스토리 유닛|劇情單元)[：:]\s*`?(\d+)`?", re.M)
TRAIL_COUNT_RE = re.compile(r"^-\s+(?:Trail|小径|트레일|小徑)[：:]\s*`?(\d+)`?", re.M)
TOC_HEADING_RE = re.compile(r"^##\s+(?:Contents|目录|目次|목차|目錄)\s*$", re.M)

TRAIL_HEADING_RE = re.compile(r"^###\s+(?:Trail|小径|트레일|小徑)\s*·\s*(.+?)\s*$", re.M)
TRAIL_ELEMENT_RE = re.compile(r"^-\s+(?:Element|元素|要素|요소)[：:]\s*`?([^`\s]+)`?\s*$")
TRAIL_ACTION_RE = re.compile(r"^-\s+(?:Action|操作|동작)[：:]\s*(.+?)\s*$")
TRAIL_DESC_RE = re.compile(r"^-\s+(?:Description|说明|説明|설명|說明)[：:]\s*(.+?)\s*$")

CHOICE_RE = re.compile(
    r"^(?:>|-)\s*\*\*(?:Choice|选项|選択肢|선택지|選項)(?:\s*(\d+))?[：:]?\*\*[：:]?\s*(.*)$"
)
TITLE_CARD_RE = re.compile(
    r"^>\s*\*\*(?:Title card|标题卡|タイトルカード|타이틀 카드|標題卡)[：:]?\*\*[：:]?\s*(.*)$"
)
SUBTITLE_PREFIX_RE = re.compile(
    r"^\*\*(?:Subtitle|副标题|サブタイトル|부제|副標題)[：:]?\*\*[：:]?\s*(.*)$"
)
ACTION_QUOTE_RE = re.compile(
    r"^>\s*\*\*(?:Action|操作|동작)[：:]?\*\*[：:]?\s*(.*)$"
)
SPEAKER_BOLD_INSIDE_RE = re.compile(r"^\*\*([^*]+?)[：:]\*\*\s*(.*)$")
SPEAKER_BOLD_OUTSIDE_RE = re.compile(r"^\*\*([^*]+?)\*\*[：:]\s*(.*)$")
FORUM_HEADER_RE = re.compile(r"^\*\*([^*]+?)\s*·\s*(\d{1,2}:\d{2}:\d{2})\*\*\s*$")
UNBOLD_SPEAKER_RE = re.compile(r"^(\?\?\?|？？？|[A-Za-z][A-Za-z0-9 .'_-]{0,24})[：:]\s+(.+)$")
IMAGE_MD_RE = re.compile(r"^!?\[([^\]]*)\]\((https?://[^)\s]+)\)\s*$")
BOLD_ONLY_RE = re.compile(r"^\*\*([^*]+)\*\*\s*$")
NOTE_H4_RE = re.compile(r"^####\s+(.+?)\s*$")

NO_TRANSCRIPT_MARKERS = (
    "the client has no dialogue transcript for this unit",
    "the source provides no separate story transcript",
    "暂无独立剧情文本",
    "客户端未提供",
    "クライアントに会話テキストはありません",
    "클라이언트에 대화 텍스트가 없습니다",
    "客戶端未提供",
)


def unescape_md(text: str) -> str:
    return text.replace(r"\*", "*").replace(r"\_", "_").strip()


def slugify_speaker(name: str) -> str:
    cleaned = name.strip()
    if cleaned in ("???", "？？？", "?", "？"):
        return "unknown"
    ascii_slug = re.sub(r"[^a-z0-9]+", "-", cleaned.lower()).strip("-")
    if ascii_slug:
        return ascii_slug
    digest = hashlib.sha1(cleaned.encode("utf-8")).hexdigest()[:8]
    return f"spk-{digest}"


def color_for_speaker(speaker_id: str) -> str:
    if speaker_id in CURATED_SPEAKER_COLORS:
        return CURATED_SPEAKER_COLORS[speaker_id]
    h = int(hashlib.md5(speaker_id.encode("utf-8")).hexdigest()[:8], 16)
    hue = (h % 360) / 360.0
    sat = 0.36 + ((h >> 8) % 20) / 100.0
    lit = 0.62 + ((h >> 16) % 14) / 100.0
    r, g, b = colorsys.hls_to_rgb(hue, lit, sat)
    return f"#{int(r*255):02x}{int(g*255):02x}{int(b*255):02x}"


def extract_client_fork_tails(client_body: str) -> list[list[list[str]]]:
    """
    Parse indented choice responses from <!-- client-body:start --> ... <!-- client-body:end -->.
    Returns for each multi-choice fork a list of option texts/line-counts, plus whether a shared
    continuation exists immediately after the last choice branch.
    """
    lines = client_body.splitlines()
    forks: list[dict[str, Any]] = []
    i = 0
    while i < len(lines):
        s = lines[i].strip()
        if s.startswith("- **Choice") or s.startswith("- **选项") or s.startswith("- **選択肢") or s.startswith("- **선택지") or s.startswith("- **選項"):
            # Start collecting consecutive choices in this fork
            fork_branches: list[list[str]] = []
            while i < len(lines):
                cur = lines[i].strip()
                if cur.startswith("- **Choice") or cur.startswith("- **选项") or cur.startswith("- **選択肢") or cur.startswith("- **선택지") or cur.startswith("- **選項"):
                    branch_lines: list[str] = []
                    i += 1
                    while i < len(lines):
                        raw = lines[i]
                        st = raw.strip()
                        if not st:
                            i += 1
                            continue
                        if raw.startswith("  - ") or raw.startswith("    "):
                            branch_lines.append(st[2:].strip() if st.startswith("- ") else st)
                            i += 1
                        else:
                            break
                    fork_branches.append(branch_lines)
                else:
                    break
            forks.append({"branches": fork_branches, "hasContinuationAfter": i < len(lines) and any(l.strip() for l in lines[i:])})
            continue
        i += 1
    return [f for f in forks if len(f["branches"]) >= 2]


def parse_blocks(body: str) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    para_lines: list[str] = []

    def flush_para() -> None:
        nonlocal para_lines
        if para_lines:
            text = unescape_md("\n".join(l.strip() for l in para_lines))
            if text:
                blocks.append({"type": "narration", "text": text})
            para_lines = []

    for raw in body.splitlines():
        s = raw.strip()
        if not s:
            flush_para()
            continue
        if s.startswith("<!--") or s.startswith("<a ") or s in ("---", "***"):
            flush_para()
            continue
        if s.startswith(">"):
            inner = s[1:].strip().lower()
            if any(marker in inner for marker in NO_TRANSCRIPT_MARKERS):
                flush_para()
                continue

        # Choice block
        cm = CHOICE_RE.match(s)
        if cm:
            flush_para()
            idx = int(cm.group(1)) if cm.group(1) else 1
            blocks.append({"type": "choice", "index": idx, "text": unescape_md(cm.group(2))})
            continue

        # Title card
        tm = TITLE_CARD_RE.match(s)
        if tm:
            flush_para()
            blocks.append({"type": "title_card", "text": unescape_md(tm.group(1))})
            continue

        # Action quote (> **Action：** Read)
        am = ACTION_QUOTE_RE.match(s)
        if am:
            flush_para()
            blocks.append({"type": "section", "text": unescape_md(am.group(1))})
            continue

        # Note heading (#### Notes · ...)
        nm = NOTE_H4_RE.match(s)
        if nm:
            flush_para()
            blocks.append({"type": "section", "text": unescape_md(nm.group(1))})
            continue

        # Image markdown ([Image](https://...) or ![alt](https://...))
        im = IMAGE_MD_RE.match(s)
        if im:
            url = im.group(2)
            if any(ext in url.lower() for ext in (".png", ".jpg", ".jpeg", ".webp", ".gif")) or im.group(1).lower() == "image":
                flush_para()
                cg_id = Path(url.split("?")[0]).stem
                blocks.append({
                    "type": "image",
                    "cgId": cg_id,
                    "imageUrl": url,
                    "text": unescape_md(im.group(1)) or cg_id,
                })
                continue

        # Forum post header (**User · 23:34:05**)
        fm = FORUM_HEADER_RE.match(s)
        if fm:
            flush_para()
            blocks.append({
                "type": "section",
                "speaker": unescape_md(fm.group(1)),
                "text": f"{unescape_md(fm.group(1))} · {fm.group(2)}",
            })
            continue

        # Dialogue with bold speaker (**Name:** text or **Name**：text)
        sm = SPEAKER_BOLD_INSIDE_RE.match(s) or SPEAKER_BOLD_OUTSIDE_RE.match(s)
        if sm:
            spk = unescape_md(sm.group(1))
            txt = unescape_md(sm.group(2))
            if spk.lower() in ("choice", "title card", "subtitle", "action", "选项", "選択肢", "선택지", "選項", "标题卡", "タイトルカード", "타이틀 카드", "標題卡"):
                flush_para()
                blocks.append({"type": "section", "text": f"{spk}: {txt}".strip()})
                continue
            flush_para()
            blocks.append({"type": "dialogue", "speaker": spk, "text": txt})
            continue

        # Bold-only cue (**SUMMONING TUTORIAL**, **AFTER SUMMONING**, etc.)
        bm = BOLD_ONLY_RE.match(s)
        if bm:
            flush_para()
            blocks.append({"type": "section", "text": unescape_md(bm.group(1))})
            continue

        if s == "COMBAT:":
            flush_para()
            blocks.append({"type": "section", "text": "COMBAT"})
            continue

        # Unbolded speaker (e.g., `???: ...` in Trails)
        um = UNBOLD_SPEAKER_RE.match(s)
        if um:
            cand = um.group(1).strip()
            if cand.lower() not in ("http", "https", "ip", "note", "notes", "combat", "www"):
                flush_para()
                blocks.append({"type": "dialogue", "speaker": unescape_md(cand), "text": unescape_md(um.group(2))})
                continue

        # Plain blockquote
        if s.startswith(">"):
            flush_para()
            qt = unescape_md(s[1:])
            if qt:
                blocks.append({"type": "quote", "text": qt})
            continue

        para_lines.append(raw)

    flush_para()
    return blocks


def parse_trail_chunk(title: str, chunk: str) -> dict[str, Any]:
    lines = chunk.splitlines()
    element_id = ""
    action = ""
    description = ""
    body_lines: list[str] = []
    in_meta = True
    for l in lines:
        s = l.strip()
        if in_meta:
            if not s:
                continue
            em = TRAIL_ELEMENT_RE.match(s)
            if em:
                element_id = em.group(1).strip()
                continue
            am = TRAIL_ACTION_RE.match(s)
            if am:
                action = unescape_md(am.group(1))
                continue
            dm = TRAIL_DESC_RE.match(s)
            if dm:
                description = unescape_md(dm.group(1))
                continue
            in_meta = False
        body_lines.append(l)

    parsed_blocks = parse_blocks("\n".join(body_lines))
    clean_title = unescape_md(title)
    if (
        parsed_blocks
        and parsed_blocks[0].get("type") == "narration"
        and parsed_blocks[0].get("text", "").strip().lower() == clean_title.strip().lower()
    ):
        parsed_blocks.pop(0)

    return {
        "title": clean_title,
        "elementId": element_id,
        "action": action,
        "description": description,
        "blocks": parsed_blocks,
    }


def extract_episode_parts(chunk: str) -> tuple[str, list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Extract (synopsis, body_blocks, client_forks, trails) from an episode markdown slice.
    """
    # Separate trails first (starting at ### Trail / 小径 / 트레일 / 小徑)
    trail_matches = list(TRAIL_HEADING_RE.finditer(chunk))
    main_chunk = chunk[:trail_matches[0].start()] if trail_matches else chunk

    trails: list[dict[str, Any]] = []
    for i, tm in enumerate(trail_matches):
        t_start = tm.end()
        t_end = trail_matches[i + 1].start() if i + 1 < len(trail_matches) else len(chunk)
        t_body = chunk[t_start:t_end]
        # Strip trailing --- divider if present
        t_body = re.sub(r"\n---\s*$", "", t_body)
        trails.append(parse_trail_chunk(tm.group(1), t_body))

    # Extract client-body choice branch lengths if <details> exists
    cb_m = re.search(r"<!--\s*client-body:start\s*-->(.*?)<!--\s*client-body:end\s*-->", main_chunk, re.S)
    client_forks = extract_client_fork_tails(cb_m.group(1)) if cb_m else []

    # Extract synopsis blockquotes before reader-body (or before non-quote body if no marker)
    rb_m = re.search(r"<!--\s*reader-body:start\s*-->(.*?)<!--\s*reader-body:end\s*-->", main_chunk, re.S)
    if rb_m:
        pre_body = main_chunk[:rb_m.start()]
        body_text = rb_m.group(1)
    else:
        # Remove <details>...</details> and trailing ---
        cleaned = re.sub(r"<details>.*?</details>", "", main_chunk, flags=re.S)
        cleaned = re.sub(r"\n---\s*$", "", cleaned)
        # Split leading > subtitle lines from remaining content
        pre_lines: list[str] = []
        body_start_lines: list[str] = []
        in_pre = True
        for l in cleaned.splitlines():
            s = l.strip()
            if in_pre:
                if not s:
                    continue
                if s.startswith(">") and not TITLE_CARD_RE.match(s) and not CHOICE_RE.match(s):
                    pre_lines.append(s)
                    continue
                in_pre = False
            body_start_lines.append(l)
        pre_body = "\n".join(pre_lines)
        body_text = "\n".join(body_start_lines)

    synopsis_parts: list[str] = []
    for l in pre_body.splitlines():
        s = l.strip()
        if s.startswith(">"):
            inner = s[1:].strip()
            if any(m in inner.lower() for m in NO_TRANSCRIPT_MARKERS):
                continue
            sm = SUBTITLE_PREFIX_RE.match(inner)
            if sm:
                inner = sm.group(1).strip()
            if inner:
                synopsis_parts.append(unescape_md(inner.replace("<br>", "\n")))
    synopsis = "\n".join(synopsis_parts).strip()

    return synopsis, parse_blocks(body_text), client_forks, trails


def parse_chapter_markdown(text: str) -> dict[str, Any]:
    cm = CHAPTER_RE.search(text)
    if not cm:
        raise ValueError("Missing chapter heading '# id · Title'")
    cid, title = cm.group(1).strip(), unescape_md(cm.group(2))

    su_m = STORY_UNITS_RE.search(text)
    tr_m = TRAIL_COUNT_RE.search(text)

    # Chapter synopsis lies between metadata bullets and TOC heading (or first episode)
    toc_m = TOC_HEADING_RE.search(text)
    ep_matches = list(EPISODE_RE.finditer(text))
    syn_end = toc_m.start() if toc_m else (ep_matches[0].start() if ep_matches else len(text))
    header_slice = text[cm.end():syn_end]
    header_slice = re.sub(r"<!--\s*reading-navigation:start\s*-->.*?<!--\s*reading-navigation:end\s*-->", "", header_slice, flags=re.S)
    syn_lines = []
    for l in header_slice.splitlines():
        s = l.strip()
        if not s or s.startswith("- ") or s.startswith("<!--"):
            continue
        syn_lines.append(unescape_md(s))
    chapter_synopsis = "\n".join(syn_lines).strip()

    episodes: list[dict[str, Any]] = []
    for i, em in enumerate(ep_matches):
        eid, etitle = em.group(1).strip(), unescape_md(em.group(2))
        start = em.end()
        end = ep_matches[i + 1].start() if i + 1 < len(ep_matches) else len(text)
        chunk = text[start:end]
        synopsis, blocks, client_forks, trails = extract_episode_parts(chunk)
        episodes.append({
            "id": eid,
            "title": etitle,
            "synopsis": synopsis,
            "blocks": blocks,
            "clientForks": client_forks,
            "trails": trails,
        })

    story_units = int(su_m.group(1)) if su_m else len(episodes)
    trail_count = int(tr_m.group(1)) if tr_m else sum(len(e["trails"]) for e in episodes)

    return {
        "id": cid,
        "title": title,
        "synopsis": chapter_synopsis,
        "storyUnits": story_units,
        "trail": trail_count,
        "episodeCount": len(episodes),
        "episodes": episodes,
    }


def split_blocks_into_scenes(
    unit_id: str,
    title: str,
    synopsis: str,
    blocks: list[dict[str, Any]],
    client_forks: list[dict[str, Any]],
    speaker_resolver: Any,
    next_unit_id: str | None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Convert an episode's flat blocks into playable scenes with choice branching (`targetSceneId`).
    Also returns chapter-level CG entries extracted from image blocks.
    """
    # Group blocks into segments separated by choice forks.
    # A fork starts at Choice 1 (or any Choice when not currently inside consecutive Choice 1..N)
    # and runs until the next Choice 1 (new fork) or end.
    segments: list[dict[str, Any]] = []
    pre_blocks: list[dict[str, Any]] = []
    i = 0
    fork_idx = 0

    while i < len(blocks):
        if blocks[i]["type"] != "choice":
            pre_blocks.append(blocks[i])
            i += 1
            continue

        # We hit a choice fork!
        fork_idx += 1
        options: list[dict[str, Any]] = []
        last_choice_num = 0
        while i < len(blocks) and blocks[i]["type"] == "choice":
            cnum = blocks[i]["index"]
            if options and cnum <= last_choice_num:
                # Started a new fork (e.g., Choice 1 again)
                break
            last_choice_num = cnum
            opt_text = blocks[i]["text"]
            i += 1
            opt_blocks: list[dict[str, Any]] = []
            while i < len(blocks):
                if blocks[i]["type"] == "choice":
                    break
                opt_blocks.append(blocks[i])
                i += 1
            options.append({"index": cnum, "text": opt_text, "blocks": opt_blocks})

        segments.append({"pre": pre_blocks, "forkIdx": fork_idx, "options": options})
        pre_blocks = []

    cgs: list[dict[str, Any]] = []

    def make_lines(scene_id: str, raw_blocks: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out_lines: list[dict[str, Any]] = []
        for l_idx, blk in enumerate(raw_blocks, 1):
            line_id = f"{scene_id}-{l_idx:04d}"
            btype = blk["type"]
            spk_name = blk.get("speaker")
            spk_id = speaker_resolver(spk_name) if spk_name else None
            cg_id = blk.get("cgId")
            img_url = blk.get("imageUrl")
            if img_url and cg_id:
                cgs.append({
                    "id": cg_id,
                    "sceneId": scene_id,
                    "sceneTitle": title,
                    "url": img_url,
                    "caption": blk.get("text", ""),
                })
            line_obj: dict[str, Any] = {
                "lineId": line_id,
                "type": btype,
                "speakerId": spk_id,
                "speakerName": spk_name,
                "text": blk.get("text", ""),
                "voiceId": None,
                "cgId": cg_id,
                "videoId": None,
            }
            if img_url:
                line_obj["imageUrl"] = img_url
            out_lines.append(line_obj)
        return out_lines

    if not segments:
        scene_id = unit_id
        return [
            {
                "id": scene_id,
                "unitId": unit_id,
                "title": title,
                "synopsis": synopsis,
                "isUnitRoot": True,
                "isBranch": False,
                "isTrail": False,
                "nextSceneId": next_unit_id,
                "lines": make_lines(scene_id, pre_blocks),
                "choices": [],
            }
        ], cgs

    # Build chained scenes across forks without creating empty 0-line choice scenes
    scenes: list[dict[str, Any]] = []
    multi_fork_cursor = 0
    seg_scene_ids: list[str] = []

    # First pass: determine canonical scene IDs per segment and resolve merge / single-choice folding
    for seg_i, seg in enumerate(segments):
        is_first = seg_i == 0
        cur_scene_id = unit_id if is_first else f"{unit_id}-s{seg_i + 1}"
        seg_scene_ids.append(cur_scene_id)

    for seg_i, seg in enumerate(segments):
        is_first = seg_i == 0
        cur_scene_id = seg_scene_ids[seg_i]
        f_idx = seg["forkIdx"]
        options = seg["options"]
        has_next_seg = seg_i + 1 < len(segments)
        after_fork_target = seg_scene_ids[seg_i + 1] if has_next_seg else next_unit_id

        # Rule 1: Single choice (`len(options) == 1`) is linear flow
        if len(options) == 1:
            opt = options[0]
            if has_next_seg:
                # Merge Choice 1's response lines directly into the start of the next segment
                segments[seg_i + 1]["pre"] = list(opt["blocks"]) + list(segments[seg_i + 1]["pre"])
                target_id = seg_scene_ids[seg_i + 1]
                # Ensure cur_scene itself is not empty if pre is empty at root
                cur_lines = make_lines(cur_scene_id, seg["pre"])
                if not cur_lines:
                    cur_lines = make_lines(cur_scene_id, [{"type": "section", "text": title}])
                scenes.append({
                    "id": cur_scene_id,
                    "unitId": unit_id,
                    "title": title,
                    "synopsis": synopsis if is_first else "",
                    "isUnitRoot": is_first,
                    "isBranch": False,
                    "isTrail": False,
                    "nextSceneId": target_id,
                    "lines": cur_lines,
                    "choices": [{"index": opt["index"], "text": opt["text"], "targetSceneId": target_id}],
                })
                continue
            else:
                # Final fork of unit
                if opt["blocks"]:
                    b_id = f"{unit_id}-f{f_idx}-c{opt['index']}"
                    cur_lines = make_lines(cur_scene_id, seg["pre"])
                    if not cur_lines:
                        cur_lines = make_lines(cur_scene_id, [{"type": "section", "text": title}])
                    scenes.append({
                        "id": cur_scene_id,
                        "unitId": unit_id,
                        "title": title,
                        "synopsis": synopsis if is_first else "",
                        "isUnitRoot": is_first,
                        "isBranch": False,
                        "isTrail": False,
                        "nextSceneId": b_id,
                        "lines": cur_lines,
                        "choices": [{"index": opt["index"], "text": opt["text"], "targetSceneId": b_id}],
                    })
                    scenes.append({
                        "id": b_id,
                        "unitId": unit_id,
                        "title": f"{title} — Choice {opt['index']}",
                        "synopsis": "",
                        "isUnitRoot": False,
                        "isBranch": True,
                        "branchIndex": opt["index"],
                        "branchLabel": opt["text"],
                        "isTrail": False,
                        "nextSceneId": next_unit_id,
                        "lines": make_lines(b_id, opt["blocks"]),
                        "choices": [],
                    })
                else:
                    target_id = next_unit_id or cur_scene_id
                    cur_lines = make_lines(cur_scene_id, seg["pre"])
                    if not cur_lines:
                        cur_lines = make_lines(cur_scene_id, [{"type": "section", "text": title}])
                    scenes.append({
                        "id": cur_scene_id,
                        "unitId": unit_id,
                        "title": title,
                        "synopsis": synopsis if is_first else "",
                        "isUnitRoot": is_first,
                        "isBranch": False,
                        "isTrail": False,
                        "nextSceneId": target_id if target_id != cur_scene_id else None,
                        "lines": cur_lines,
                        "choices": (
                            [{"index": opt["index"], "text": opt["text"], "targetSceneId": target_id}]
                            if next_unit_id
                            else []
                        ),
                    })
                continue

        # Multi-choice fork (`len(options) >= 2`)
        all_non_last_empty = all(len(o["blocks"]) == 0 for o in options[:-1])

        # Try client-body merge detection first
        merge_tail_blocks: list[dict[str, Any]] = []
        if not all_non_last_empty and multi_fork_cursor < len(client_forks):
            cf = client_forks[multi_fork_cursor]
            multi_fork_cursor += 1
            if len(cf["branches"]) == len(options) and cf["hasContinuationAfter"]:
                last_branch_len = len(cf["branches"][-1])
                last_blocks = options[-1]["blocks"]
                if 0 < last_branch_len < len(last_blocks):
                    merge_tail_blocks = last_blocks[last_branch_len:]
                    options[-1]["blocks"] = last_blocks[:last_branch_len]

        # Rule 3a: Prevent options[-1]["blocks"] from swallowing section/title_card
        if not all_non_last_empty and not merge_tail_blocks and options[-1]["blocks"]:
            last_blks = options[-1]["blocks"]
            for b_i, blk in enumerate(last_blks):
                if blk.get("type") in ("section", "title_card"):
                    merge_tail_blocks = last_blks[b_i:]
                    options[-1]["blocks"] = last_blks[:b_i]
                    break

        # Rule 3b: Text convergence detection (anchor line from earlier option repeated in last option)
        if not all_non_last_empty and not merge_tail_blocks and options[-1]["blocks"]:
            last_blks = options[-1]["blocks"]
            anchors = [
                o["blocks"][-1].get("text", "").strip()
                for o in options[:-1]
                if o["blocks"] and len(o["blocks"][-1].get("text", "").strip()) >= 12
            ]
            if anchors:
                for b_i, blk in enumerate(last_blks):
                    txt = blk.get("text", "").strip()
                    if txt in anchors and b_i + 1 < len(last_blks):
                        merge_tail_blocks = last_blks[b_i + 1:]
                        options[-1]["blocks"] = last_blks[:b_i + 1]
                        break

        # Rule 2: If has_next_seg, fold merge_tail_blocks directly into segments[seg_i + 1]["pre"]
        if merge_tail_blocks and has_next_seg:
            segments[seg_i + 1]["pre"] = list(merge_tail_blocks) + list(segments[seg_i + 1]["pre"])
            merge_tail_blocks = []

        merge_scene_id = f"{unit_id}-f{f_idx}-merge" if (merge_tail_blocks and not has_next_seg) else None

        choices_out: list[dict[str, Any]] = []
        branch_scenes: list[dict[str, Any]] = []

        if all_non_last_empty:
            shared_target = f"{unit_id}-f{f_idx}-shared"
            for o in options:
                choices_out.append({
                    "index": o["index"],
                    "text": o["text"],
                    "targetSceneId": shared_target,
                })
            branch_scenes.append({
                "id": shared_target,
                "unitId": unit_id,
                "title": title,
                "synopsis": "",
                "isUnitRoot": False,
                "isBranch": True,
                "branchIndex": None,
                "branchLabel": " / ".join(o["text"] for o in options),
                "isTrail": False,
                "nextSceneId": after_fork_target,
                "lines": make_lines(shared_target, options[-1]["blocks"]),
                "choices": [],
            })
        else:
            non_empty_indices = [o["index"] for o in options if o["blocks"]]
            for o in options:
                if not o["blocks"]:
                    # Empty choice branch points directly forward instead of creating a 0-line dead branch
                    direct_target = merge_scene_id or after_fork_target
                    if direct_target:
                        choices_out.append({
                            "index": o["index"],
                            "text": o["text"],
                            "targetSceneId": direct_target,
                        })
                    else:
                        b_id = f"{unit_id}-f{f_idx}-c{o['index']}"
                        choices_out.append({
                            "index": o["index"],
                            "text": o["text"],
                            "targetSceneId": b_id,
                        })
                        branch_scenes.append({
                            "id": b_id,
                            "unitId": unit_id,
                            "title": f"{title} — Choice {o['index']}",
                            "synopsis": "",
                            "isUnitRoot": False,
                            "isBranch": True,
                            "branchIndex": o["index"],
                            "branchLabel": o["text"],
                            "isTrail": False,
                            "nextSceneId": None,
                            "lines": make_lines(b_id, [{"type": "narration", "text": o["text"]}]),
                            "choices": [],
                        })
                    continue

                b_id = f"{unit_id}-f{f_idx}-c{o['index']}"
                choices_out.append({
                    "index": o["index"],
                    "text": o["text"],
                    "targetSceneId": b_id,
                })
                b_next = merge_scene_id or after_fork_target
                branch_scenes.append({
                    "id": b_id,
                    "unitId": unit_id,
                    "title": f"{title} — Choice {o['index']}",
                    "synopsis": "",
                    "isUnitRoot": False,
                    "isBranch": True,
                    "branchIndex": o["index"],
                    "branchLabel": o["text"],
                    "isTrail": False,
                    "nextSceneId": b_next,
                    "siblingBranchIds": [
                        f"{unit_id}-f{f_idx}-c{other_idx}"
                        for other_idx in non_empty_indices
                        if other_idx != o["index"]
                    ],
                    "lines": make_lines(b_id, o["blocks"]),
                    "choices": [],
                })

            if merge_scene_id:
                branch_scenes.append({
                    "id": merge_scene_id,
                    "unitId": unit_id,
                    "title": title,
                    "synopsis": "",
                    "isUnitRoot": False,
                    "isBranch": False,
                    "isTrail": False,
                    "nextSceneId": after_fork_target,
                    "lines": make_lines(merge_scene_id, merge_tail_blocks),
                    "choices": [],
                })

        cur_lines = make_lines(cur_scene_id, seg["pre"])
        if not cur_lines and choices_out:
            # Ensure invariant: zero empty scenes with choices (attach scene header cue)
            cur_lines = make_lines(cur_scene_id, [{"type": "section", "text": title}])

        scenes.append({
            "id": cur_scene_id,
            "unitId": unit_id,
            "title": title,
            "synopsis": synopsis if is_first else "",
            "isUnitRoot": is_first,
            "isBranch": False,
            "isTrail": False,
            "nextSceneId": choices_out[0]["targetSceneId"] if choices_out else after_fork_target,
            "lines": cur_lines,
            "choices": choices_out,
        })
        scenes.extend(branch_scenes)

    # Trailing blocks (rare, since pre_blocks after last fork don't exist when loop ends cleanly)
    if pre_blocks:
        tail_id = f"{unit_id}-tail"
        scenes[-1]["nextSceneId"] = tail_id
        scenes.append({
            "id": tail_id,
            "unitId": unit_id,
            "title": title,
            "synopsis": "",
            "isUnitRoot": False,
            "isBranch": False,
            "isTrail": False,
            "nextSceneId": next_unit_id,
            "lines": make_lines(tail_id, pre_blocks),
            "choices": [],
        })

    return scenes, cgs


def assign_group(cat: str, cid: str, order_idx: int) -> tuple[str, dict[str, str]]:
    num = int(cid) if cid.isdigit() else 999999
    if cat == "mainline":
        if num in (301, 101, 102, 103, 104):
            return "mainline-act1", {
                "title": "Act I · 1929 & The Storm",
                "titleVi": "Phần I · 1929 & Cơn Bão",
                "titleJp": "第1部 · 1929とストーム",
                "titleCn": "第一幕 · 1929与暴雨",
            }
        if num in (105, 310, 106, 107, 900001):
            return "mainline-act2", {
                "title": "Act II · Apeiron & The Star",
                "titleVi": "Phần II · Apeiron & Ngôi Sao",
                "titleJp": "第2部 · アペイロンと星",
                "titleCn": "第二幕 · 阿派朗与星",
            }
        if 900002 <= num <= 900029:
            return "mainline-subplots", {
                "title": "Mainline Subplots & Vignettes",
                "titleVi": "Ngoại Truyện Chính Tuyến",
                "titleJp": "メインストーリー外伝",
                "titleCn": "主线外传与短篇",
            }
        return "mainline-act3", {
            "title": "Act III · Across the Storm",
            "titleVi": "Phần III · Vượt Cơn Bão",
            "titleJp": "第3部 · ストームを越えて",
            "titleCn": "第三幕 · 跨越暴雨",
        }
    if cat == "activity":
        if num < 20000:
            return "activity-v1", {
                "title": "Version 1.x Events",
                "titleVi": "Sự Kiện Phiên Bản 1.x",
                "titleJp": "Ver.1.x イベント",
                "titleCn": "1.x 活动剧情",
            }
        if num < 30000:
            return "activity-v2", {
                "title": "Version 2.x Events",
                "titleVi": "Sự Kiện Phiên Bản 2.x",
                "titleJp": "Ver.2.x イベント",
                "titleCn": "2.x 活动剧情",
            }
        return "activity-v3-plus", {
            "title": "Version 3.x–4.x & Special Events",
            "titleVi": "Sự Kiện 3.x–4.x & Đặc Biệt",
            "titleJp": "Ver.3.x–4.x・特別イベント",
            "titleCn": "3.x–4.x 及特别活动",
        }
    if cat == "character":
        if order_idx < 20:
            return "character-arc1", {
                "title": "Character Stories · Part I",
                "titleVi": "Truyện Nhân Vật · Phần I",
                "titleJp": "キャラクターストーリー · I",
                "titleCn": "角色剧情 · 一",
            }
        if order_idx < 40:
            return "character-arc2", {
                "title": "Character Stories · Part II",
                "titleVi": "Truyện Nhân Vật · Phần II",
                "titleJp": "キャラクターストーリー · II",
                "titleCn": "角色剧情 · 二",
            }
        return "character-arc3", {
            "title": "Character Stories · Part III",
            "titleVi": "Truyện Nhân Vật · Phần III",
            "titleJp": "キャラクターストーリー · III",
            "titleCn": "角色剧情 · 三",
        }
    if cat == "anecdote":
        if order_idx < 18:
            return "anecdote-vol1", {
                "title": "Anecdotes · Collection I",
                "titleVi": "Dật Sử · Tập I",
                "titleJp": "逸話 · 第1集",
                "titleCn": "轶事 · 卷一",
            }
        return "anecdote-vol2", {
            "title": "Anecdotes · Collection II",
            "titleVi": "Dật Sử · Tập II",
            "titleJp": "逸話 · 第2集",
            "titleCn": "轶事 · 卷二",
        }
    if cat == "other":
        return "other-all", {
            "title": "Special Modes & Archive",
            "titleVi": "Chế Độ Đặc Biệt & Lưu Trữ",
            "titleJp": "特別記録",
            "titleCn": "特别收录",
        }
    return "trails-all", {
        "title": "Standalone Trails",
        "titleVi": "Dấu Vết Độc Lập",
        "titleJp": "独立小径",
        "titleCn": "独立小径",
    }


def build_name_variants(version: str) -> dict[str, Any]:
    """Generate starter EN <-> Hán-Việt / Vietnamese glossary pairs for proper noun toggling."""
    pairs = [
        {"en": "Timekeeper", "hv": "Người Giữ Thời Gian", "kind": "title", "key": "司辰"},
        {"en": "Vertin", "hv": "Tư Thần (Vertin)", "kind": "character", "key": "维尔汀"},
        {"en": "The Storm", "hv": "Cơn Bão", "kind": "term", "key": "暴雨"},
        {"en": "Arcanist", "hv": "Thần Bí Học Gia", "kind": "term", "key": "神秘学家"},
        {"en": "arcanist", "hv": "thần bí học gia", "kind": "term", "key": "神秘学家"},
        {"en": "St. Pavlov Foundation", "hv": "Quỹ Thánh Pavlov", "kind": "org", "key": "圣洛夫基金会"},
        {"en": "Foundation", "hv": "Tổ Chức Quỹ", "kind": "org", "key": "基金会"},
        {"en": "Manus Vindictae", "hv": "Trọng Tổ Chi Thủ", "kind": "org", "key": "重塑之手"},
        {"en": "Laplace", "hv": "Viện Laplace", "kind": "org", "key": "拉普拉斯"},
        {"en": "Zeno", "hv": "Quân Đoàn Zeno", "kind": "org", "key": "芝诺"},
        {"en": "Uluru", "hv": "Uluru (Ô Lỗ Lỗ)", "kind": "location", "key": "乌卢鲁"},
        {"en": "Apeiron", "hv": "A Phái Lãng (Apeiron)", "kind": "location", "key": "阿派朗"},
        {"en": "Regulus", "hv": "Tinh Đề (Regulus)", "kind": "character", "key": "星锑"},
        {"en": "Sonetto", "hv": "Thập Tứ Hành Thi (Sonetto)", "kind": "character", "key": "十四行诗"},
        {"en": "Lilya", "hv": "Hồng Nỗ Tiễn (Lilya)", "kind": "character", "key": "红弩箭"},
        {"en": "Druvis III", "hv": "Hộc Ký Sinh (Druvis III)", "kind": "character", "key": "槲寄生"},
        {"en": "Bkornblume", "hv": "Bá Lâm Dĩ Đông (Bkornblume)", "kind": "character", "key": "柏林以东"},
        {"en": "Windsong", "hv": "Bắc Phương Tiếu Ca", "kind": "character", "key": "北方哨歌"},
        {"en": "Enigma", "hv": "Ách Mê", "kind": "character", "key": "哑谜"},
        {"en": "Jiu Niangzi", "hv": "Cửu Nương Tử", "kind": "character", "key": "曲娘"},
        {"en": "Liang Yue", "hv": "Lương Nguyệt", "kind": "character", "key": "梁月"},
        {"en": "Getian", "hv": "Cát Thiên", "kind": "character", "key": "葛天"},
        {"en": "Yenisei", "hv": "Diệp Ni Tái", "kind": "character", "key": "叶尼塞"},
        {"en": "Semmelweis", "hv": "Semmelweis", "kind": "character", "key": "塞梅尔维斯"},
        {"en": "Spathodea", "hv": "Khả Nhiên Điểm", "kind": "character", "key": "可燃点"},
        {"en": "Kaalaa Baunaa", "hv": "Già La Ba Na", "kind": "character", "key": "伽菈波那"},
        {"en": "Shamane", "hv": "Tông Mao Sa Lịch", "kind": "character", "key": "鬃毛沙砾"},
        {"en": "Matilda", "hv": "Mã Đế Nhĩ Đạt (Matilda)", "kind": "character", "key": "玛蒂尔达"},
        {"en": "Sotheby", "hv": "Tô Phù Bỉ (Sotheby)", "kind": "character", "key": "苏芙比"},
        {"en": "Madam Z", "hv": "Bà Z", "kind": "character", "key": "Z女士"},
        {"en": "Tooth Fairy", "hv": "Tiên Răng", "kind": "character", "key": "牙仙"},
    ]
    # Also import from sibling ../re1999-vi/glossary if present
    glossary_terms = Path(__file__).resolve().parents[2] / "re1999-vi" / "glossary" / "terms.csv"
    if glossary_terms.exists():
        existing_en = {p["en"].lower() for p in pairs}
        with glossary_terms.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                src = (row.get("source") or "").strip()
                vi = (row.get("vi") or "").strip()
                if src and vi and src.lower() not in existing_en and src != vi:
                    pairs.append({
                        "en": src,
                        "hv": vi,
                        "kind": (row.get("notes") or "term").strip(),
                        "key": row.get("key", src),
                    })
                    existing_en.add(src.lower())
    return {"version": version, "pairs": pairs}


def get_git_commit(repo_dir: Path) -> str:
    try:
        out = subprocess.check_output(
            ["git", "-C", str(repo_dir), "rev-parse", "--short", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        return out or "compendium"
    except Exception:
        return "compendium"


def build_full_compendium(compendium_dir: Path, out_dir: Path) -> None:
    linked_root = compendium_dir / "readable" / "story_reader_linked"
    if not linked_root.exists():
        raise FileNotFoundError(f"Compendium linked directory not found: {linked_root}")

    chapters_manifest_path = compendium_dir / "structured" / "story_reader_completion_20261123" / "chapters.json"
    manifest = json.loads(chapters_manifest_path.read_text(encoding="utf-8")) if chapters_manifest_path.exists() else None

    # 1. Parse all 692 markdown files across all 5 languages
    parsed_by_lang: dict[str, dict[tuple[str, str], dict[str, Any]]] = {l: {} for l in LANGS}
    ordered_keys_by_cat: dict[str, list[str]] = {c: [] for c in CATEGORY_ORDER}
    seen_cat_keys: dict[str, set[str]] = {c: set() for c in CATEGORY_ORDER}

    def register_key(cat: str, cid: str) -> None:
        if cat in seen_cat_keys and cid not in seen_cat_keys[cat]:
            seen_cat_keys[cat].add(cid)
            ordered_keys_by_cat[cat].append(cid)

    if manifest:
        # Preserve canonical reading order from zh-CN first, then en (catches EN-only 900024)
        for lang in ["zh-CN", "en", "ja", "ko", "zh-TW"]:
            for item in manifest["editions"][lang]["chapters"]:
                p = compendium_dir / item["path"]
                cat = p.parent.name
                cid = str(item["chapter_id"])
                register_key(cat, cid)

    lang_counts: dict[str, dict[str, int]] = {}
    for lang in LANGS:
        md_files = sorted(
            p for p in (linked_root / lang).rglob("*.md") if p.name != "README.md"
        )
        su_sum = 0
        tr_sum = 0
        for md in md_files:
            cat = md.parent.name
            parsed = parse_chapter_markdown(md.read_text(encoding="utf-8"))
            cid = parsed["id"]
            register_key(cat, cid)
            parsed["categoryId"] = cat
            parsed["sourceFile"] = str(md.relative_to(linked_root)).replace("\\", "/")
            parsed_by_lang[lang][(cat, cid)] = parsed
            su_sum += parsed["episodeCount"]
            tr_sum += sum(len(e["trails"]) for e in parsed["episodes"])
        lang_counts[lang] = {
            "chapters": len(md_files),
            "storyUnits": su_sum,
            "trails": tr_sum,
        }

    # 2. Build cross-language speaker alignment table (Pass 1: exact episodes/trails + segment runs, Pass 2: SequenceMatcher anchors)
    speaker_votes: dict[str, dict[str, collections.Counter[str]]] = collections.defaultdict(
        lambda: collections.defaultdict(collections.Counter)
    )

    def split_speaker_runs(blocks: list[dict[str, Any]]) -> list[list[str]]:
        runs: list[list[str]] = [[]]
        for b in blocks:
            if b["type"] in ("choice", "section", "title_card"):
                if runs[-1]:
                    runs.append([])
            elif b["type"] == "dialogue" and b.get("speaker"):
                runs[-1].append(b["speaker"])
        return [r for r in runs if r]

    def get_block_pairs_for_lang(en_ch: dict[str, Any], other_ch: dict[str, Any]) -> list[tuple[list[dict[str, Any]], list[dict[str, Any]]]]:
        pairs: list[tuple[list[dict[str, Any]], list[dict[str, Any]]]] = []
        other_eps = {e["id"]: e for e in other_ch["episodes"]}
        for ee in en_ch["episodes"]:
            oe = other_eps.get(ee["id"])
            if not oe:
                continue
            pairs.append((ee["blocks"], oe["blocks"]))
            en_trails = ee["trails"]
            o_trails = oe["trails"]
            o_by_elem = {t["elementId"]: t for t in o_trails if t.get("elementId")}
            for t_idx, et in enumerate(en_trails):
                ot = o_by_elem.get(et.get("elementId", ""))
                if not ot and len(en_trails) == len(o_trails):
                    ot = o_trails[t_idx]
                if ot:
                    pairs.append((et["blocks"], ot["blocks"]))
        return pairs

    def vote_from_lists(en_spks: list[str], o_spks: list[str], lang: str) -> None:
        if len(en_spks) == len(o_spks) and en_spks:
            for es, os_ in zip(en_spks, o_spks):
                speaker_votes[es][lang][os_] += 1

    # Pass 1: Exact episode/trail dialogue sequences & exact segment runs between choices/sections
    mismatched_pairs: list[tuple[str, list[str], list[str]]] = []
    for (cat, cid), en_ch in parsed_by_lang["en"].items():
        for lang in ("ja", "ko", "zh-CN", "zh-TW"):
            other_ch = parsed_by_lang[lang].get((cat, cid))
            if not other_ch:
                continue
            for e_blks, o_blks in get_block_pairs_for_lang(en_ch, other_ch):
                en_spks = [b["speaker"] for b in e_blks if b["type"] == "dialogue" and b.get("speaker")]
                o_spks = [b["speaker"] for b in o_blks if b["type"] == "dialogue" and b.get("speaker")]
                if not en_spks or not o_spks:
                    continue
                if len(en_spks) == len(o_spks):
                    vote_from_lists(en_spks, o_spks, lang)
                else:
                    en_runs = split_speaker_runs(e_blks)
                    o_runs = split_speaker_runs(o_blks)
                    if len(en_runs) == len(o_runs):
                        for er, or_ in zip(en_runs, o_runs):
                            if len(er) == len(or_):
                                vote_from_lists(er, or_, lang)
                            else:
                                mismatched_pairs.append((lang, er, or_))
                    else:
                        mismatched_pairs.append((lang, en_spks, o_spks))

    # Pass 2: Use Pass-1 high-confidence mappings as anchors in SequenceMatcher for mismatched lengths
    pass1_rev: dict[str, dict[str, str]] = {l: {} for l in ("ja", "ko", "zh-CN", "zh-TW")}
    for en_name, by_l in speaker_votes.items():
        for l, cnt in by_l.items():
            if cnt:
                top_loc, top_c = cnt.most_common(1)[0]
                if top_c >= 1:
                    pass1_rev[l].setdefault(top_loc, en_name)

    for lang, er, or_ in mismatched_pairs:
        en_toks = [f"={s}" for s in er]
        o_toks = [f"={pass1_rev[lang][s]}" if s in pass1_rev[lang] else f"?{s}" for s in or_]
        sm = difflib.SequenceMatcher(None, en_toks, o_toks, autojunk=False)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == "replace" and (i2 - i1) == (j2 - j1) and (i2 - i1) <= 6:
                for es, os_ in zip(er[i1:i2], or_[j1:j2]):
                    speaker_votes[es][lang][os_] += 1

    # Recount EN speaker lines accurately across ALL EN episodes + trails
    en_speaker_line_counts: collections.Counter[str] = collections.Counter()
    en_speaker_chapters: dict[str, set[str]] = collections.defaultdict(set)
    for (cat, cid), en_ch in parsed_by_lang["en"].items():
        for ee in en_ch["episodes"]:
            for b in ee["blocks"]:
                if b["type"] == "dialogue" and b.get("speaker"):
                    en_speaker_line_counts[b["speaker"]] += 1
                    en_speaker_chapters[b["speaker"]].add(cid)
            for tr in ee["trails"]:
                for b in tr["blocks"]:
                    if b["type"] == "dialogue" and b.get("speaker"):
                        en_speaker_line_counts[b["speaker"]] += 1
                        en_speaker_chapters[b["speaker"]].add(cid)

    speakers_db: dict[str, dict[str, Any]] = {}
    name_to_id: dict[str, dict[str, str]] = {l: {} for l in LANGS}
    used_ids: set[str] = set()

    def alloc_id(base: str) -> str:
        if base not in used_ids:
            used_ids.add(base)
            return base
        n = 2
        while f"{base}-{n}" in used_ids:
            n += 1
        uid = f"{base}-{n}"
        used_ids.add(uid)
        return uid

    # Register EN-known speakers first (most frequent first for clean slugs)
    all_en_names = sorted(en_speaker_line_counts.keys(), key=lambda x: (-en_speaker_line_counts[x], x))
    for en_name in all_en_names:
        base_slug = slugify_speaker(en_name)
        if base_slug == "unknown" and "unknown" in speakers_db:
            sid = "unknown"
        else:
            sid = alloc_id(base_slug)
        if sid not in speakers_db:
            votes = speaker_votes.get(en_name, {})
            n_ja = votes["ja"].most_common(1)[0][0] if votes.get("ja") else None
            n_ko = votes["ko"].most_common(1)[0][0] if votes.get("ko") else None
            n_cn = votes["zh-CN"].most_common(1)[0][0] if votes.get("zh-CN") else None
            n_tw = votes["zh-TW"].most_common(1)[0][0] if votes.get("zh-TW") else None
            lc = en_speaker_line_counts[en_name]
            cc = len(en_speaker_chapters[en_name])
            speakers_db[sid] = {
                "id": sid,
                "name": en_name,
                "nameEn": en_name,
                "nameJa": n_ja,
                "nameKo": n_ko,
                "nameCn": n_cn,
                "nameTw": n_tw,
                "nameVi": None,
                "portraitUrl": None,
                "color": color_for_speaker(sid),
                "lineCount": lc,
                "chapterCount": cc,
                "isImportant": lc >= 50 or cc >= 3,
            }
        name_to_id["en"][en_name] = sid
        for lang_key, field in (("ja", "nameJa"), ("ko", "nameKo"), ("zh-CN", "nameCn"), ("zh-TW", "nameTw")):
            loc_val = speakers_db[sid].get(field)
            if loc_val and loc_val not in name_to_id[lang_key]:
                name_to_id[lang_key][loc_val] = sid

    # Ensure common unknown aliases resolve cleanly
    for unk in ("???", "？？？", "?", "？"):
        for l in LANGS:
            name_to_id[l].setdefault(unk, "unknown")

    def resolve_speaker(lang: str, raw_name: str | None, cid: str) -> str | None:
        if not raw_name:
            return None
        if raw_name in name_to_id[lang]:
            return name_to_id[lang][raw_name]
        # Try EN or zh-CN reverse match if same script/name
        for other_l in ("en", "zh-CN", "ja", "ko", "zh-TW"):
            if raw_name in name_to_id[other_l]:
                sid = name_to_id[other_l][raw_name]
                name_to_id[lang][raw_name] = sid
                return sid
        # Create a new speaker entry (e.g. CN-only chapter NPC)
        sid = alloc_id(slugify_speaker(raw_name))
        name_to_id[lang][raw_name] = sid
        speakers_db[sid] = {
            "id": sid,
            "name": raw_name,
            "nameEn": raw_name if lang == "en" else None,
            "nameJa": raw_name if lang == "ja" else None,
            "nameKo": raw_name if lang == "ko" else None,
            "nameCn": raw_name if lang == "zh-CN" else None,
            "nameTw": raw_name if lang == "zh-TW" else None,
            "nameVi": None,
            "portraitUrl": None,
            "color": color_for_speaker(sid),
            "lineCount": 0,
            "chapterCount": 0,
            "isImportant": False,
        }
        return sid

    # 3. Convert parsed chapters into output JSON schema
    chapters_out_dir = out_dir / "chapters"
    chapters_out_dir.mkdir(parents=True, exist_ok=True)
    for l in LANGS:
        (out_dir / "i18n" / l).mkdir(parents=True, exist_ok=True)
    (out_dir / "i18n" / "vi").mkdir(parents=True, exist_ok=True)

    def build_chapter_payload(lang: str, ch: dict[str, Any], cat: str, group_id: str, prev_id: str | None, next_id: str | None, avail_langs: list[str]) -> dict[str, Any]:
        cid = ch["id"]
        scenes: list[dict[str, Any]] = []
        cgs: list[dict[str, Any]] = []
        ch_speakers: list[str] = []
        ch_spk_seen: set[str] = set()
        seen_trail_ids: set[str] = set()

        def spk_fn(raw: str | None) -> str | None:
            sid = resolve_speaker(lang, raw, cid)
            if sid and sid not in ch_spk_seen:
                ch_spk_seen.add(sid)
                ch_speakers.append(sid)
            return sid

        eps = ch["episodes"]
        for idx, ep in enumerate(eps):
            eid = ep["id"]
            next_uid = eps[idx + 1]["id"] if idx + 1 < len(eps) else None
            ep_scenes, ep_cgs = split_blocks_into_scenes(
                unit_id=eid,
                title=ep["title"],
                synopsis=ep["synopsis"],
                blocks=ep["blocks"],
                client_forks=ep["clientForks"],
                speaker_resolver=spk_fn,
                next_unit_id=next_uid,
            )
            cgs.extend(ep_cgs)

            # Build attached trails as trail scenes + references on the unit root
            trail_refs: list[dict[str, Any]] = []
            trail_scenes: list[dict[str, Any]] = []
            for t_idx, tr in enumerate(ep["trails"], 1):
                elem_id = tr["elementId"] or f"{eid}-t{t_idx}"
                base_tr_id = f"trail-{elem_id}"
                tr_scene_id = base_tr_id
                suffix = 2
                while tr_scene_id in seen_trail_ids:
                    tr_scene_id = f"{base_tr_id}-{suffix}"
                    suffix += 1
                seen_trail_ids.add(tr_scene_id)

                tr_sub_scenes, tr_cgs = split_blocks_into_scenes(
                    unit_id=tr_scene_id,
                    title=tr["title"],
                    synopsis=tr["description"],
                    blocks=tr["blocks"],
                    client_forks=[],
                    speaker_resolver=spk_fn,
                    next_unit_id=None,
                )
                for ts in tr_sub_scenes:
                    ts["isTrail"] = True
                    ts["elementId"] = tr["elementId"]
                    ts["parentUnitId"] = eid
                    if tr["action"]:
                        ts["action"] = tr["action"]
                cgs.extend(tr_cgs)
                trail_scenes.extend(tr_sub_scenes)
                trail_refs.append({
                    "sceneId": tr_scene_id,
                    "elementId": tr["elementId"],
                    "title": tr["title"],
                    "action": tr["action"],
                    "description": tr["description"],
                })

            if trail_refs and ep_scenes:
                ep_scenes[0]["trails"] = trail_refs
            scenes.extend(ep_scenes)
            scenes.extend(trail_scenes)

        total_lines = sum(len(s["lines"]) for s in scenes)
        return {
            "id": cid,
            "categoryId": cat,
            "groupId": group_id,
            "title": ch["title"],
            "synopsis": ch["synopsis"],
            "defaultLang": lang,
            "languages": avail_langs,
            "prevId": prev_id,
            "nextId": next_id,
            "sceneCount": len(scenes),
            "storyUnitCount": len(eps),
            "trailCount": sum(len(e["trails"]) for e in eps),
            "lineCount": total_lines,
            "voicedCount": 0,
            "videoCount": 0,
            "speakers": ch_speakers,
            "cgs": cgs,
            "scenes": scenes,
        }

    # Pre-assign groups per category in canonical reading order
    cat_chapters_ordered: dict[str, list[tuple[str, str, str]]] = {}
    for cat in CATEGORY_ORDER:
        cids = ordered_keys_by_cat[cat]
        items = []
        for idx, cid in enumerate(cids):
            gid, _ = assign_group(cat, cid, idx)
            items.append((cid, gid, idx))
        cat_chapters_ordered[cat] = items

    total_scenes = 0
    total_lines = 0
    categories_out: list[dict[str, Any]] = []
    total_groups = 0
    real_speaker_lines: collections.Counter[str] = collections.Counter()
    real_speaker_chapters: dict[str, set[str]] = collections.defaultdict(set)

    for cat in CATEGORY_ORDER:
        items = cat_chapters_ordered[cat]
        groups_map: dict[str, dict[str, Any]] = {}
        group_order: list[str] = []

        for idx, (cid, gid, order_idx) in enumerate(items):
            prev_id = items[idx - 1][0] if idx > 0 else None
            next_id = items[idx + 1][0] if idx + 1 < len(items) else None
            avail_langs = [l for l in LANGS if (cat, cid) in parsed_by_lang[l]]
            base_lang = "en" if "en" in avail_langs else avail_langs[0]

            # Build per-language payloads
            lang_payloads: dict[str, dict[str, Any]] = {}
            union_speakers: list[str] = []
            union_seen: set[str] = set()
            lang_speaker_lines: dict[str, collections.Counter[str]] = {}

            for l in avail_langs:
                payload = build_chapter_payload(
                    l, parsed_by_lang[l][(cat, cid)], cat, gid, prev_id, next_id, avail_langs
                )
                lang_payloads[l] = payload
                cnt_l: collections.Counter[str] = collections.Counter()
                for sc in payload["scenes"]:
                    for ln in sc["lines"]:
                        if ln.get("speakerId"):
                            cnt_l[ln["speakerId"]] += 1
                lang_speaker_lines[l] = cnt_l
                for sid in payload["speakers"]:
                    if sid not in union_seen:
                        union_seen.add(sid)
                        union_speakers.append(sid)

            # Update base payload speakers with cross-language union and tally speaker metrics accurately
            base_payload = lang_payloads[base_lang]
            base_payload["speakers"] = union_speakers
            base_cnt = lang_speaker_lines[base_lang]
            for sid in union_speakers:
                real_speaker_chapters[sid].add(cid)
                if base_cnt[sid] > 0:
                    real_speaker_lines[sid] += base_cnt[sid]
                else:
                    # Speaker only appears in a non-base language variant of this chapter
                    real_speaker_lines[sid] += max(
                        (lang_speaker_lines[l][sid] for l in avail_langs), default=1
                    )

            for l in avail_langs:
                p_data = lang_payloads[l]
                p_data["speakers"] = union_speakers
                flat_lines = []
                i18n_scenes = []
                for sc in p_data["scenes"]:
                    sc_meta = {k: v for k, v in sc.items() if k != "lines"}
                    i18n_scenes.append(sc_meta)
                    for ln in sc["lines"]:
                        flat_lines.append({
                            "lineId": ln["lineId"],
                            "sceneId": sc["id"],
                            "speakerId": ln["speakerId"],
                            "speakerName": ln["speakerName"],
                            "type": ln["type"],
                            "text": ln["text"],
                            **({"imageUrl": ln["imageUrl"], "cgId": ln["cgId"]} if ln.get("imageUrl") else {}),
                        })
                i18n_obj = {
                    "id": cid,
                    "lang": l,
                    "title": p_data["title"],
                    "synopsis": p_data["synopsis"],
                    "storyUnitCount": p_data["storyUnitCount"],
                    "trailCount": p_data["trailCount"],
                    "cgs": p_data["cgs"],
                    "scenes": i18n_scenes,
                    "lines": flat_lines,
                }
                (out_dir / "i18n" / l / f"{cid}.json").write_text(
                    json.dumps(i18n_obj, ensure_ascii=False, separators=(",", ":")),
                    encoding="utf-8",
                )

            (chapters_out_dir / f"{cid}.json").write_text(
                json.dumps(base_payload, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )
            total_scenes += base_payload["sceneCount"]
            total_lines += base_payload["lineCount"]

            if gid not in groups_map:
                _, gmeta = assign_group(cat, cid, order_idx)
                groups_map[gid] = {
                    "id": gid,
                    "title": gmeta["title"],
                    "titleVi": gmeta["titleVi"],
                    "titleJp": gmeta["titleJp"],
                    "titleCn": gmeta["titleCn"],
                    "chapterCount": 0,
                    "chapters": [],
                }
                group_order.append(gid)

            en_p = lang_payloads.get("en")
            ja_p = lang_payloads.get("ja")
            ko_p = lang_payloads.get("ko")
            cn_p = lang_payloads.get("zh-CN")
            tw_p = lang_payloads.get("zh-TW")

            groups_map[gid]["chapters"].append({
                "id": cid,
                "part": idx + 1,
                "categoryId": cat,
                "title": base_payload["title"],
                "synopsis": base_payload["synopsis"],
                "titleEn": en_p["title"] if en_p else None,
                "titleJp": ja_p["title"] if ja_p else None,
                "titleKo": ko_p["title"] if ko_p else None,
                "titleCn": cn_p["title"] if cn_p else None,
                "titleTw": tw_p["title"] if tw_p else None,
                "titleVi": None,
                "synopsisEn": en_p["synopsis"] if en_p else None,
                "synopsisJp": ja_p["synopsis"] if ja_p else None,
                "synopsisKo": ko_p["synopsis"] if ko_p else None,
                "synopsisCn": cn_p["synopsis"] if cn_p else None,
                "synopsisTw": tw_p["synopsis"] if tw_p else None,
                "synopsisVi": None,
                "sceneCount": base_payload["sceneCount"],
                "storyUnitCount": base_payload["storyUnitCount"],
                "trailCount": base_payload["trailCount"],
                "lineCount": base_payload["lineCount"],
                "voicedCount": 0,
                "videoCount": 0,
                "hasEn": "en" in lang_payloads,
                "hasJa": "ja" in lang_payloads,
                "hasKo": "ko" in lang_payloads,
                "hasCn": "zh-CN" in lang_payloads,
                "hasTw": "zh-TW" in lang_payloads,
                "hasVi": False,
                "languages": avail_langs,
                "speakers": union_speakers,
            })
            groups_map[gid]["chapterCount"] += 1

        groups_list = [groups_map[gid] for gid in group_order]
        total_groups += len(groups_list)
        cmeta = CATEGORY_META[cat]
        categories_out.append({
            "id": cat,
            "label": cmeta["label"],
            "labelVi": cmeta["labelVi"],
            "labelJp": cmeta["labelJp"],
            "labelKo": cmeta["labelKo"],
            "labelCn": cmeta["labelCn"],
            "labelTw": cmeta["labelTw"],
            "groupCount": len(groups_list),
            "chapterCount": len(items),
            "groups": groups_list,
        })

    # Reconcile speaker metrics accurately across ALL languages & chapters and remove any unused entries
    final_speakers_db: dict[str, dict[str, Any]] = {}
    for sid, sinfo in speakers_db.items():
        ch_count = len(real_speaker_chapters.get(sid, set()))
        ln_count = real_speaker_lines.get(sid, 0)
        if ch_count > 0 and ln_count > 0:
            sinfo["lineCount"] = ln_count
            sinfo["chapterCount"] = ch_count
            sinfo["isImportant"] = ln_count >= 50 or ch_count >= 3
            final_speakers_db[sid] = sinfo
    speakers_db = final_speakers_db

    commit_hash = get_git_commit(compendium_dir)
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()

    total_chapter_files = sum(v["chapters"] for v in lang_counts.values())
    total_units_all_langs = sum(v["storyUnits"] for v in lang_counts.values())
    total_trails_all_langs = sum(v["trails"] for v in lang_counts.values())
    canonical_chapters = sum(c["chapterCount"] for c in categories_out)
    canonical_units = sum(ch["storyUnitCount"] for cat in categories_out for g in cat["groups"] for ch in g["chapters"])
    canonical_trails = sum(ch["trailCount"] for cat in categories_out for g in cat["groups"] for ch in g["chapters"])

    story_index = {
        "version": commit_hash,
        "generatedAt": now_iso,
        "baselines": {
            "cn": "4.1",
            "global": "3.9",
        },
        "stats": {
            "categories": len(categories_out),
            "groups": total_groups,
            "chapters": canonical_chapters,
            "chapterFiles": total_chapter_files,
            "scenes": total_scenes,
            "storyUnits": canonical_units,
            "totalStoryUnitsAcrossLangs": total_units_all_langs,
            "trails": canonical_trails,
            "totalTrailsAcrossLangs": total_trails_all_langs,
            "lines": total_lines,
            "voicedLines": 0,
            "videoScenes": 0,
            "speakers": len(speakers_db),
            "languages": lang_counts,
        },
        "categories": categories_out,
    }

    (out_dir / "story_index.json").write_text(
        json.dumps(story_index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (out_dir / "speakers.json").write_text(
        json.dumps(speakers_db, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (out_dir / "name_variants.json").write_text(
        json.dumps(build_name_variants(commit_hash), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (out_dir / "i18n" / "vi" / "_status.json").write_text(
        json.dumps(
            {
                "lang": "vi",
                "status": "placeholder",
                "message": "Bản dịch tiếng Việt đang được cộng đồng thực hiện (Phase 3).",
                "translatedChapters": 0,
                "totalChapters": canonical_chapters,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        f"[done] Built wiki-data -> {out_dir}\n"
        f"  canonicalChapters={canonical_chapters}, chapterFiles={total_chapter_files}\n"
        f"  totalStoryUnitsAcrossLangs={total_units_all_langs}, totalTrailsAcrossLangs={total_trails_all_langs}\n"
        f"  scenes={total_scenes}, lines={total_lines}, speakers={len(speakers_db)}"
    )

    # Generate built-in VI sample translation for Prologue 301 & sync Phase 3 JSONL chapters
    from build_vi_sample import build_vi_301
    build_vi_301(out_dir)
    from vi_pipeline import import_all
    trans_dir = out_dir.parent / "translations" / "vi"
    import_all(out_dir, trans_dir)
    from build_speaker_assets import build_speaker_assets
    build_speaker_assets(out_dir, out_dir.parent / "public", force_icons=False)


def resolve_default_compendium() -> Path | None:
    cwd = Path.cwd()
    candidates = [
        cwd / "data" / "compendium",
        cwd.parent / "data" / "compendium",
        Path(__file__).resolve().parents[2] / "data" / "compendium",
    ]
    for c in candidates:
        if (c / "readable" / "story_reader_linked").exists():
            return c
    return None


def main() -> int:
    ap = argparse.ArgumentParser(description="Parse Reverse1999-Story-Compendium into static JSON.")
    ap.add_argument("input", nargs="?", help="Optional single .md file to prototype/verify")
    ap.add_argument("output", nargs="?", help="Optional single output .json path")
    ap.add_argument("--compendium", help="Path to cloned Reverse1999-Story-Compendium")
    ap.add_argument("--out", default="wiki-data", help="Output directory for full dataset (default: wiki-data)")
    args = ap.parse_args()

    if args.input:
        inp = Path(args.input)
        parsed = parse_chapter_markdown(inp.read_text(encoding="utf-8"))
        used_ids: set[str] = set()
        spks: dict[str, str] = {}

        def res_spk(raw: str | None) -> str | None:
            if not raw:
                return None
            if raw not in spks:
                base = slugify_speaker(raw)
                uid = base
                n = 2
                while uid in used_ids and base != "unknown":
                    uid = f"{base}-{n}"
                    n += 1
                used_ids.add(uid)
                spks[raw] = uid
            return spks[raw]

        scenes: list[dict[str, Any]] = []
        cgs: list[dict[str, Any]] = []
        eps = parsed["episodes"]
        for i, ep in enumerate(eps):
            nxt = eps[i + 1]["id"] if i + 1 < len(eps) else None
            sc, ep_cgs = split_blocks_into_scenes(
                ep["id"], ep["title"], ep["synopsis"], ep["blocks"], ep["clientForks"], res_spk, nxt
            )
            scenes.extend(sc)
            cgs.extend(ep_cgs)
            for tr_i, tr in enumerate(ep["trails"], 1):
                tid = f"trail-{tr['elementId'] or ep['id'] + '-t' + str(tr_i)}"
                tr_sc, tr_cgs = split_blocks_into_scenes(
                    tid, tr["title"], tr["description"], tr["blocks"], [], res_spk, None
                )
                for ts in tr_sc:
                    ts["isTrail"] = True
                scenes.extend(tr_sc)
                cgs.extend(tr_cgs)

        proto = {
            "id": parsed["id"],
            "title": parsed["title"],
            "synopsis": parsed["synopsis"],
            "sceneCount": len(scenes),
            "storyUnitCount": parsed["episodeCount"],
            "trailCount": sum(len(e["trails"]) for e in eps),
            "lineCount": sum(len(s["lines"]) for s in scenes),
            "voicedCount": 0,
            "videoCount": 0,
            "speakers": list(spks.values()),
            "cgs": cgs,
            "scenes": scenes,
        }
        s = json.dumps(proto, ensure_ascii=False, indent=2)
        if args.output:
            outp = Path(args.output)
            outp.parent.mkdir(parents=True, exist_ok=True)
            outp.write_text(s, encoding="utf-8")
            print(f"[prototype] {inp} -> {outp} ({proto['storyUnitCount']} units, {proto['trailCount']} trails, {proto['sceneCount']} scenes, {proto['lineCount']} lines)")
        else:
            print(s[:3000])
        return 0

    comp_dir = Path(args.compendium) if args.compendium else resolve_default_compendium()
    if not comp_dir or not comp_dir.exists():
        print("Error: Could not locate compendium directory. Pass --compendium <path>.", file=sys.stderr)
        return 1

    build_full_compendium(comp_dir, Path(args.out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
