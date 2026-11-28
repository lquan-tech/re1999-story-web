#!/usr/bin/env python3
"""
Phase 4 Character Assets & Faction Mapper (`scripts/build_speaker_assets.py`).

1. Maps key speakers in `wiki-data/speakers.json` to local headicon asset IDs.
2. Ensures 128x128 `.webp` archival portrait files exist in `public/assets/headicons/<id>.webp`
   (without overwriting any user-supplied headicons unless `--force` is passed).
3. Assigns `faction` (`foundation`, `manus`, `apeiron`, `zeno`, `civilian`) to all speakers
   for vector Faction Fallback Badges in `SpeakerAvatar.tsx`.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

# speakerId -> headicon asset ID (saved to public/assets/headicons/<asset_id>.webp)
SPEAKER_AVATAR_MAP: dict[str, str] = {
    # Main protagonists & Suitcase crew
    "vertin": "300001",
    "sonetto": "300101",
    "regulus": "302501",
    "apple": "302801",
    "schneider": "300701",
    "sotheby": "300601",
    "druvis": "300501",
    "druvis-iii": "300501",
    "lilya": "302001",
    "matilda": "302401",
    "x": "303701",
    "madam-z": "306601",
    "z": "306601",

    # Apeiron / 1.4 & 1.7 / 1.9 Main Story cast
    "37": "310501",
    "6": "310601",
    "210": "310401",
    "sophia": "310801",
    "marcus": "311001",
    "kakania": "311101",
    "isolde": "311201",
    "windsong": "311301",
    "semmelweis": "311501",
    "enigma": "311601",
    "lucy": "312001",
    "ulrich": "312101",

    # Playable Arcanists
    "jiu-niangzi": "308801",
    "getian": "309101",
    "yenisei": "309501",
    "spathodea": "309701",
    "bkornblume": "304201",
    "shamane": "307601",
    "kaalaa-baunaa": "307501",
    "an-an-lee": "304601",
    "tooth-fairy": "306101",
    "jessica": "306501",
    "melania": "305201",
    "voyager": "303801",
    "centurion": "304301",
    "eternity": "304901",
    "a-knight": "305101",
    "charlie": "301301",
    "baby-blue": "301401",
    "dikke": "301801",
    "balloon-party": "302201",
    "ms-radio": "300305",
    "door": "300306",
    "alien-t": "300301",
    "the-fool": "300302",
    "leilani": "301101",
    "eagle": "301501",

    # Key NPCs & Antagonists
    "male-investigator": "500101",
    "female-investigator": "500101",
    "investigator": "500101",
    "investigator-i": "500101",
    "investigator-ii": "500101",
    "manus-disciple": "501001",
    "the-manus-disciple": "501001",
    "manus-believer": "501101",
    "the-manus-believer": "501101",
    "newsboy": "502001",
    "rockin-girl": "502101",
    "arcana": "304801",
    "constantine": "305401",
    "forget-me-not": "304701",
}

# Explicit faction overrides for key cast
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
    "regulus": "civilian",
    "apple": "civilian",
    "sotheby": "civilian",
    "druvis": "civilian",
    "druvis-iii": "civilian",
    "schneider": "civilian",
    "37": "apeiron",
    "6": "apeiron",
    "210": "apeiron",
    "sophia": "apeiron",
    "arcana": "manus",
    "forget-me-not": "manus",
    "sentinel": "zeno",
}

FACTION_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("manus", ("manus", "arcana", "forget-me-not", "disciple-of-the-manus")),
    ("apeiron", ("apeiron", "gorgias", "theorem", "euthymia", "rationalist")),
    ("zeno", ("zeno", "soldier", "corporal", "cavalry", "garrison", "marshal", "lieutenant", "military")),
    ("foundation", ("foundation", "pavlov", "investigator", "committee", "laplace", "arcane-affairs", "ms-stranger")),
]

FACTION_DEFAULT_STYLE: dict[str, tuple[str, str, str]] = {
    # bg_hex, trim_hex, crest_kind
    "foundation": ("#1b2538", "#d4a853", "key"),
    "manus": ("#2b1620", "#c75a54", "mask"),
    "apeiron": ("#162a2c", "#6ec4db", "triangle"),
    "zeno": ("#23261d", "#9db468", "sword"),
    "civilian": ("#261f19", "#d4a853", "suitcase"),
}


def classify_faction(speaker_id: str, speaker: dict[str, Any]) -> str:
    if speaker_id in SPEAKER_FACTION_OVERRIDES:
        return SPEAKER_FACTION_OVERRIDES[speaker_id]
    hay = " ".join(
        str(speaker.get(k) or "")
        for k in ("name", "nameEn", "nameCn")
    ).lower() + " " + speaker_id.lower()
    for faction, kws in FACTION_KEYWORDS:
        if any(kw in hay for kw in kws):
            return faction
    return "civilian"


def _hex_to_rgb(hx: str) -> tuple[int, int, int]:
    s = hx.lstrip("#")
    if len(s) != 6:
        return (212, 168, 83)
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def _mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        int(c1[0] * (1 - t) + c2[0] * t),
        int(c1[1] * (1 - t) + c2[1] * t),
        int(c1[2] * (1 - t) + c2[2] * t),
    )


def _get_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/timesbd.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ):
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                pass
    return ImageFont.load_default()


def _monogram(name: str) -> str:
    clean = name.replace('"', "").replace("'", "").strip()
    if clean.isdigit():
        return clean[:3]
    parts = [p for p in clean.split() if p]
    if len(parts) >= 2 and parts[0].lower() not in ("the", "mr.", "ms.", "madam"):
        return (parts[0][0] + parts[1][0]).upper()
    if len(parts) >= 2:
        return (parts[-1][0] + (parts[-1][1] if len(parts[-1]) > 1 else "")).upper()
    return clean[:2].upper() or "?"


def _draw_crest(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int, crest: str, color: tuple[int, int, int, int]) -> None:
    if crest == "key":
        # St. Pavlov astrolabe key & shield outline
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=5)
        draw.ellipse((cx - r // 3, cy - r + 14, cx + r // 3, cy - r // 3), outline=color, width=5)
        draw.line((cx, cy - r // 3, cx, cy + r - 12), fill=color, width=6)
        draw.line((cx, cy + r - 24, cx + r // 3, cy + r - 24), fill=color, width=5)
    elif crest == "mask":
        # Manus symmetric diamond + crescent arc
        pts = [(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)]
        draw.polygon(pts, outline=color, width=5)
        draw.arc((cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2), 20, 160, fill=color, width=5)
    elif crest == "triangle":
        # Apeiron geometric sacred triangle & inscribed circle
        pts = [
            (cx, cy - r),
            (cx + int(r * 0.866), cy + r // 2),
            (cx - int(r * 0.866), cy + r // 2),
        ]
        draw.polygon(pts, outline=color, width=5)
        draw.ellipse((cx - r // 3, cy - r // 3 + 4, cx + r // 3, cy + r // 3 + 4), outline=color, width=4)
    elif crest == "sword":
        # Zeno chevron + vertical blade
        draw.line((cx, cy - r, cx, cy + r), fill=color, width=6)
        draw.line((cx - r // 2, cy + r // 3, cx + r // 2, cy + r // 3), fill=color, width=5)
        draw.line((cx - r + 10, cy - 10, cx, cy - r + 16, cx + r - 10, cy - 10), fill=color, width=5)
    else:
        # Timekeeper Suitcase silhouette + top handle
        w = int(r * 0.95)
        h = int(r * 0.68)
        draw.rounded_rectangle((cx - w, cy - h + 8, cx + w, cy + h + 8), radius=12, outline=color, width=5)
        draw.arc((cx - w // 2, cy - h - 16, cx + w // 2, cy - h + 22), 180, 360, fill=color, width=5)


def render_archival_portrait(
    asset_id: str,
    display_name: str,
    speaker_color: str,
    faction: str,
    out_path: Path,
) -> None:
    """Render a crisp 128x128 Art-Deco archival portrait medallion in WebP format."""
    S = 256  # supersample 2x then LANCZOS downsample to 128x128
    cx = cy = S // 2

    bg_hex, trim_hex, crest = FACTION_DEFAULT_STYLE.get(faction, FACTION_DEFAULT_STYLE["civilian"])
    accent = _hex_to_rgb(speaker_color)
    base_bg = _mix(_hex_to_rgb(bg_hex), accent, 0.28)
    dark_edge = _mix(base_bg, (14, 13, 12), 0.65)
    trim = _mix(_hex_to_rgb(trim_hex), accent, 0.35)

    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Radial stepped background disc
    steps = 18
    for i in range(steps, 0, -1):
        t = i / steps
        rad = int((S // 2 - 4) * t)
        col = _mix(base_bg, dark_edge, t * 0.8) + (255,)
        draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=col)

    # Art-deco concentric rings + compass ticks
    outer_r = S // 2 - 10
    inner_r = S // 2 - 24
    ring_col = trim + (235,)
    faint_col = trim + (85,)
    draw.ellipse((cx - outer_r, cy - outer_r, cx + outer_r, cy + outer_r), outline=ring_col, width=5)
    draw.ellipse((cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r), outline=faint_col, width=3)

    hval = int(hashlib.md5(asset_id.encode("utf-8")).hexdigest()[:4], 16)
    for deg_idx in range(12):
        ang = math.radians(deg_idx * 30 + (hval % 15))
        r1 = inner_r + 2
        r2 = outer_r - 3
        draw.line(
            (cx + int(r1 * math.cos(ang)), cy + int(r1 * math.sin(ang)),
             cx + int(r2 * math.cos(ang)), cy + int(r2 * math.sin(ang))),
            fill=trim + (170,),
            width=3,
        )

    # Subtle background faction crest watermark
    _draw_crest(draw, cx, cy, 56, crest, trim + (70,))

    # Bold centered Art-Deco monogram in warm cream/gold
    mono = _monogram(display_name)
    font_size = 78 if len(mono) <= 2 else 62
    font = _get_font(font_size)
    bbox = draw.textbbox((0, 0), mono, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = cx - tw // 2 - bbox[0]
    ty = cy - th // 2 - bbox[1] - 6
    draw.text((tx + 2, ty + 3), mono, font=font, fill=(10, 9, 8, 190))
    draw.text((tx, ty), mono, font=font, fill=(247, 239, 224, 248))

    # Compact bottom ID plate pill
    badge_font = _get_font(20)
    code_txt = asset_id[-4:] if len(asset_id) >= 4 else asset_id
    bb2 = draw.textbbox((0, 0), code_txt, font=badge_font)
    bw = bb2[2] - bb2[0] + 22
    draw.rounded_rectangle(
        (cx - bw // 2, S - 52, cx + bw // 2, S - 26),
        radius=10,
        fill=dark_edge + (220,),
        outline=trim + (200,),
        width=2,
    )
    draw.text(
        (cx - (bb2[2] - bb2[0]) // 2 - bb2[0], S - 50 - bb2[1] + 5),
        code_txt,
        font=badge_font,
        fill=trim + (255,),
    )

    out_128 = img.resize((128, 128), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_128.save(out_path, format="WEBP", quality=88, method=6)


def build_speaker_assets(
    wiki_dir: Path,
    public_dir: Path,
    force_icons: bool = False,
) -> tuple[int, int]:
    speakers_path = wiki_dir / "speakers.json"
    if not speakers_path.exists():
        raise FileNotFoundError(f"Missing {speakers_path}")

    speakers: dict[str, dict[str, Any]] = json.loads(speakers_path.read_text(encoding="utf-8"))
    headicon_dir = public_dir / "assets" / "headicons"
    headicon_dir.mkdir(parents=True, exist_ok=True)

    # Default representative metadata for standalone asset IDs like "300306" ("Door") even if absent from speaker keys
    representative_meta: dict[str, tuple[str, str, str]] = {
        "300306": ("Door", "#c8b99c", "foundation"),
    }

    mapped_count = 0
    for sid, spk in speakers.items():
        faction = classify_faction(sid, spk)
        spk["faction"] = faction
        asset_id = SPEAKER_AVATAR_MAP.get(sid)
        if asset_id:
            spk["portraitUrl"] = f"/assets/headicons/{asset_id}.webp"
            mapped_count += 1
            representative_meta.setdefault(
                asset_id,
                (spk.get("nameEn") or spk.get("name") or sid, spk.get("color") or "#d4a853", faction),
            )
        else:
            spk["portraitUrl"] = None

    created_files = 0
    for asset_id, (disp_name, col, fac) in sorted(representative_meta.items()):
        out_webp = headicon_dir / f"{asset_id}.webp"
        if force_icons or not out_webp.exists():
            render_archival_portrait(asset_id, disp_name, col, fac, out_webp)
            created_files += 1

    speakers_path.write_text(
        json.dumps(speakers, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(
        f"[assets] Updated {len(speakers)} speakers in {speakers_path} "
        f"(mapped portraits: {mapped_count}, unique headicons: {len(representative_meta)}, newly written: {created_files})"
    )
    return mapped_count, len(representative_meta)


def main() -> int:
    cwd = Path.cwd()
    root = cwd if (cwd / "wiki-data").exists() else Path(__file__).resolve().parents[1]
    ap = argparse.ArgumentParser(description="Build speaker avatar WebP assets & faction metadata")
    ap.add_argument("--dir", default=str(root / "wiki-data"), help="Path to wiki-data")
    ap.add_argument("--public-dir", default=str(root / "public"), help="Path to public directory")
    ap.add_argument("--force", action="store_true", help="Regenerate all headicon WebP files")
    args = ap.parse_args()
    build_speaker_assets(Path(args.dir), Path(args.public_dir), force_icons=args.force)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
