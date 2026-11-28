#!/usr/bin/env python3
"""
Phase 4 Character Assets & Faction Mapper (`scripts/build_speaker_assets.py`).

Modes:
  1) Remote sync (`--sync-remote`):
     Queries `myssal/Reverse-1999-CN-Asset` (`mappings/ArcanistMap.json`,
     `mappings/StorySpriteMap.json`, `mappings/GeneralMap.json`, `singlebg/headicon_small`,
     `singlebg/headicon_monster`), maps speakers in `wiki-data/speakers.json`,
     downloads real official PNG headicons, converts them to 128x128 WebP in
     `public/assets/headicons/<id>.webp`, and writes `scripts/speaker_avatar_manifest.json`.
  2) Fast offline sync (default, used by `parse_compendium.py`):
     Reads `scripts/speaker_avatar_manifest.json` + existing `public/assets/headicons/*.webp`
     and updates `portraitUrl` and `faction` in `wiki-data/speakers.json` in < 0.1s.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import io
import json
import re
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image

ASSET_REPO_OWNER = "myssal"
ASSET_REPO_NAME = "Reverse-1999-CN-Asset"
ASSET_BRANCH = "master"
RAW_BASE = f"https://raw.githubusercontent.com/{ASSET_REPO_OWNER}/{ASSET_REPO_NAME}/{ASSET_BRANCH}"
API_BASE = f"https://api.github.com/repos/{ASSET_REPO_OWNER}/{ASSET_REPO_NAME}"

# Verified overrides mapping compendium speakerId -> official CN-Asset headicon ID
SPEAKER_OVERRIDES: dict[str, str] = {
    "vertin": "300101",
    "sonetto": "302301",
    "regulus": "302501",
    "apple": "302801",
    "druvis": "300301",
    "druvis-iii": "300301",
    "lilya": "300401",
    "sotheby": "300901",
    "x": "301001",
    "schneider": "302901",
    "matilda": "304101",
    "z": "501201",
    "madam-z": "501201",
    "ms-radio": "302701",
    "door": "305901",
    "alien-t": "303401",
    "the-fool": "301201",
    "an-an-lee": "303901",
    "37": "306601",
    "6": "307901",
    "210": "510601",
    "sophia": "508301",
    "arcana": "501901",
    "forget-me-not": "300801",
    "mr-karson": "501301",
    "heinrich": "512301",
    "hofmann": "512101",
    "martha": "617301",
    "grace": "624901",
    "female-investigator": "500101",
    "investigator-i": "500101",
    "investigator": "500101",
    "male-investigator": "500201",
    "investigator-ii": "500201",
    "manus-disciple": "410601",
    "the-manus-disciple": "410601",
    "manus-believer": "410401",
    "the-manus-believer": "410401",
    "newsboy": "616301",
    "little-giant-tommy": "505201",
    "pumpkin-head-jame": "505101",
    "j": "309401",
}

SPEAKER_FACTION_OVERRIDES: dict[str, str] = {
    "vertin": "foundation",
    "sonetto": "foundation",
    "matilda": "foundation",
    "lilya": "foundation",
    "x": "foundation",
    "madam-z": "foundation",
    "z": "foundation",
    "constantine": "foundation",
    "lucy": "foundation",
    "enigma": "foundation",
    "ulrich": "foundation",
    "semmelweis": "foundation",
    "ms-radio": "foundation",
    "mesmer-jr": "foundation",
    "hofmann": "foundation",
    "door": "foundation",
    "regulus": "civilian",
    "apple": "civilian",
    "sotheby": "civilian",
    "druvis": "civilian",
    "druvis-iii": "civilian",
    "schneider": "civilian",
    "mr-karson": "civilian",
    "37": "apeiron",
    "6": "apeiron",
    "210": "apeiron",
    "sophia": "apeiron",
    "arcana": "manus",
    "forget-me-not": "manus",
    "heinrich": "manus",
    "sentinel": "zeno",
    "moldir": "zeno",
}

FACTION_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("manus", ("manus", "arcana", "forget-me-not", "disciple-of-the-manus")),
    ("apeiron", ("apeiron", "gorgias", "theorem", "euthymia", "rationalist")),
    ("zeno", ("zeno", "soldier", "corporal", "cavalry", "garrison", "marshal", "lieutenant", "military")),
    ("foundation", ("foundation", "pavlov", "investigator", "committee", "laplace", "arcane-affairs", "ms-stranger")),
]

# Skip generic filler names so we don't mistakenly give random crowds unique named portraits
GENERIC_SKIP_NORMS = {
    "unknown", "1", "2", "3", "crowd", "guest", "guests", "allguests", "reporter",
    "guard", "guards", "soldier", "soldiers", "man", "woman", "boy", "girl", "child",
    "children", "police", "officer", "waiter", "bartender", "staff", "citizen", "citizens",
    "villager", "villagers", "pedestrian", "narrator", "voice", "radio", "system",
    "游客", "路人", "人群", "群众", "侍者", "警卫", "士兵", "职员", "记者", "男人", "女人",
}


def classify_faction(speaker_id: str, speaker: dict[str, Any]) -> str:
    if speaker_id in SPEAKER_FACTION_OVERRIDES:
        return SPEAKER_FACTION_OVERRIDES[speaker_id]
    hay = (
        " ".join(str(speaker.get(k) or "") for k in ("name", "nameEn", "nameCn")).lower()
        + " "
        + speaker_id.lower()
    )
    for faction, kws in FACTION_KEYWORDS:
        if any(kw in hay for kw in kws):
            return faction
    return "civilian"


def _norm(s: str | None) -> str:
    txt = (s or "").replace("Ⅲ", "III").replace("Ⅱ", "II").replace("Ⅰ", "I")
    txt = txt.replace("·", "").replace("•", "")
    return "".join(ch for ch in txt.lower() if ch.isalnum())


def _http_get_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "re1999-story-web/phase4"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def _http_get_json(url: str) -> Any:
    return json.loads(_http_get_bytes(url).decode("utf-8"))


def _fetch_remote_catalog() -> tuple[dict[str, str], dict[str, str]]:
    """Return (asset_id -> rel_png_path, norm_name -> asset_id)."""
    repo_tree = _http_get_json(f"{API_BASE}/git/trees/{ASSET_BRANCH}")
    singlebg_sha = next(t["sha"] for t in repo_tree["tree"] if t["path"] == "singlebg")
    singlebg_tree = _http_get_json(f"{API_BASE}/git/trees/{singlebg_sha}")

    asset_rel_paths: dict[str, str] = {}
    for folder in ("headicon_monster", "headicon_small"):  # headicon_small overrides monster on collisions
        node = next((t for t in singlebg_tree["tree"] if t["path"] == folder), None)
        if not node:
            continue
        sub = _http_get_json(f"{API_BASE}/git/trees/{node['sha']}")
        for blob in sub["tree"]:
            if blob["type"] == "blob" and blob["path"].lower().endswith(".png"):
                stem = Path(blob["path"]).stem
                asset_rel_paths[stem] = f"singlebg/{folder}/{blob['path']}"

    arcanists = _http_get_json(f"{RAW_BASE}/mappings/ArcanistMap.json")
    sprites = _http_get_json(f"{RAW_BASE}/mappings/StorySpriteMap.json")
    generals = _http_get_json(f"{RAW_BASE}/mappings/GeneralMap.json")

    name_to_asset: dict[str, str] = {}

    # Priority 1: Playable Arcanist base skin portraits
    for row in arcanists:
        l2d = (row.get("live2d") or [{}])[0]
        aid = str(l2d.get("id") or f"{row['id']}01")
        if aid not in asset_rel_paths:
            continue
        for cand in (row.get("nameEng"), row.get("name")):
            nk = _norm(cand)
            if nk and nk not in GENERIC_SKIP_NORMS:
                name_to_asset.setdefault(nk, aid)

    # Priority 2: Story Sprite portraits
    for row in sprites:
        spine_tail = (row.get("spine") or "").rsplit("/", 1)[-1]
        m = re.search(r"(?:^|/|_)(\d{5,7})(?:_|$)", spine_tail)
        if not m:
            continue
        aid = m.group(1)
        if aid not in asset_rel_paths:
            continue
        for cand in (row.get("nameEng"), row.get("name")):
            if not cand or cand.strip() in ("——", "-"):
                continue
            nk = _norm(cand)
            if nk and len(nk) >= 2 and nk not in GENERIC_SKIP_NORMS:
                name_to_asset.setdefault(nk, aid)

    # Priority 3: General enemy/NPC sprites
    for row in generals:
        aid = str(row.get("id") or "")
        if aid not in asset_rel_paths:
            continue
        for cand in (row.get("nameEng"), row.get("name")):
            nk = _norm(cand)
            if nk and len(nk) >= 2 and nk not in GENERIC_SKIP_NORMS:
                name_to_asset.setdefault(nk, aid)

    return asset_rel_paths, name_to_asset


def _download_and_convert_webp(asset_id: str, rel_png_path: str, out_path: Path) -> tuple[str, bool, str]:
    try:
        raw = _http_get_bytes(f"{RAW_BASE}/{rel_png_path}")
        im = Image.open(io.BytesIO(raw)).convert("RGBA")
        if im.size != (128, 128):
            im = im.resize((128, 128), Image.Resampling.LANCZOS)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_path, format="WEBP", quality=86, method=6)
        return asset_id, True, ""
    except Exception as exc:
        return asset_id, False, str(exc)


def sync_remote_assets(
    wiki_dir: Path,
    public_dir: Path,
    manifest_path: Path,
    force: bool = False,
) -> dict[str, str]:
    speakers_path = wiki_dir / "speakers.json"
    speakers: dict[str, dict[str, Any]] = json.loads(speakers_path.read_text(encoding="utf-8"))
    headicon_dir = public_dir / "assets" / "headicons"
    headicon_dir.mkdir(parents=True, exist_ok=True)

    print(f"[assets] Fetching catalog from {ASSET_REPO_OWNER}/{ASSET_REPO_NAME}...")
    asset_rel_paths, name_to_asset = _fetch_remote_catalog()
    print(f"[assets] Catalog ready: {len(asset_rel_paths)} PNGs, {len(name_to_asset)} normalized character names.")

    manifest: dict[str, str] = {}
    for sid, spk in speakers.items():
        aid = SPEAKER_OVERRIDES.get(sid)
        if aid and aid in asset_rel_paths:
            manifest[sid] = aid
            continue
        if _norm(sid) in GENERIC_SKIP_NORMS:
            continue
        for cand in (spk.get("nameEn"), spk.get("nameCn"), spk.get("name"), sid):
            nk = _norm(cand)
            if nk in name_to_asset:
                manifest[sid] = name_to_asset[nk]
                break

    needed_assets = sorted(set(manifest.values()))
    # Remove unused legacy placeholder files cleanly so headicons dir only contains mapped real assets
    for existing in headicon_dir.glob("*.webp"):
        if existing.stem not in set(needed_assets):
            existing.unlink()

    to_fetch = [
        aid for aid in needed_assets
        if force or not (headicon_dir / f"{aid}.webp").exists()
    ]
    print(f"[assets] Matched {len(manifest)} speakers -> {len(needed_assets)} unique assets (downloading {len(to_fetch)})...")

    failures: list[tuple[str, str]] = []
    if to_fetch:
        with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
            futs = [
                pool.submit(_download_and_convert_webp, aid, asset_rel_paths[aid], headicon_dir / f"{aid}.webp")
                for aid in to_fetch
            ]
            for fut in concurrent.futures.as_completed(futs):
                aid, ok, err = fut.result()
                if not ok:
                    failures.append((aid, err))

    if failures:
        print(f"[assets] Warning: {len(failures)} downloads failed: {failures[:5]}")

    # Keep only verified present files in manifest
    verified_manifest = {
        sid: aid for sid, aid in sorted(manifest.items())
        if (headicon_dir / f"{aid}.webp").exists()
    }
    manifest_path.write_text(
        json.dumps(verified_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return verified_manifest


def build_speaker_assets(
    wiki_dir: Path,
    public_dir: Path,
    sync_remote: bool = False,
    force_icons: bool = False,
) -> tuple[int, int]:
    manifest_path = Path(__file__).resolve().parent / "speaker_avatar_manifest.json"
    if sync_remote:
        manifest = sync_remote_assets(wiki_dir, public_dir, manifest_path, force=force_icons)
    elif manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    else:
        manifest = SPEAKER_OVERRIDES

    speakers_path = wiki_dir / "speakers.json"
    if not speakers_path.exists():
        raise FileNotFoundError(f"Missing {speakers_path}")

    speakers: dict[str, dict[str, Any]] = json.loads(speakers_path.read_text(encoding="utf-8"))
    headicon_dir = public_dir / "assets" / "headicons"

    mapped_count = 0
    unique_used: set[str] = set()
    for sid, spk in speakers.items():
        spk["faction"] = classify_faction(sid, spk)
        aid = manifest.get(sid) or SPEAKER_OVERRIDES.get(sid)
        if aid and (headicon_dir / f"{aid}.webp").exists():
            spk["portraitUrl"] = f"/assets/headicons/{aid}.webp"
            mapped_count += 1
            unique_used.add(aid)
        else:
            spk["portraitUrl"] = None

    speakers_path.write_text(
        json.dumps(speakers, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(
        f"[assets] Updated {len(speakers)} speakers in {speakers_path} "
        f"(mapped portraits: {mapped_count}, unique official headicons: {len(unique_used)})"
    )
    return mapped_count, len(unique_used)


def main() -> int:
    cwd = Path.cwd()
    root = cwd if (cwd / "wiki-data").exists() else Path(__file__).resolve().parents[1]
    ap = argparse.ArgumentParser(description="Map and sync Reverse: 1999 official headicons & factions")
    ap.add_argument("--dir", default=str(root / "wiki-data"), help="Path to wiki-data")
    ap.add_argument("--public-dir", default=str(root / "public"), help="Path to public directory")
    ap.add_argument("--sync-remote", action="store_true", help="Fetch real official PNG headicons from Reverse-1999-CN-Asset")
    ap.add_argument("--force", action="store_true", help="Re-download existing WebP files")
    args = ap.parse_args()
    build_speaker_assets(
        Path(args.dir),
        Path(args.public_dir),
        sync_remote=args.sync_remote,
        force_icons=args.force,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
