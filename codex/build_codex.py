#!/usr/bin/env python3
"""Build script for SOULBREACH 2047 — Halcyon-9 Interactive Universe Codex.

Reads canonical JSON data from ../data/ and art metadata from ../assets/art/manifest.json,
validates localization & data invariants, and emits:
  1. ./data_bundle.js  (references ./art/<filename>.png — works over HTTP & file://)
  2. Standalone self-contained HTML artifact with embedded WebP previews (original PNGs untouched)
"""

from __future__ import annotations

import base64
import io
import json
import re
from pathlib import Path
from typing import Any

from PIL import Image

CODEX_DIR = Path(__file__).resolve().parent
REPO_ROOT = CODEX_DIR.parent
DATA_DIR = REPO_ROOT / "data"
I18N_DIR = DATA_DIR / "i18n"
ART_DIR = CODEX_DIR / "art"
MANIFEST_PATH = REPO_ROOT / "assets" / "art" / "manifest.json"

DATA_BUNDLE_OUT = CODEX_DIR / "data_bundle.js"
STANDALONE_OUT = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "ee1fa7c6-eb3b-451d-9767-70a930d405f0/soulbreach_2047_codex.html"
)


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def collect_key_refs(obj: Any, out: set[str]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.endswith("Key") and isinstance(v, str):
                out.add(v)
            else:
                collect_key_refs(v, out)
    elif isinstance(obj, list):
        for item in obj:
            collect_key_refs(item, out)


def safe_json_for_script(payload: Any) -> str:
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    # Prevent premature </script> termination when embedded inline in HTML.
    return raw.replace("</", "<\\/")


def encode_webp_data_uri(img_path: Path, category: str) -> tuple[str, tuple[int, int], int]:
    with Image.open(img_path) as im:
        rgb = im.convert("RGB")
        if category == "portrait":
            rgb.thumbnail((512, 512), Image.Resampling.LANCZOS)
            quality = 86
        elif category == "district_keyart":
            rgb.thumbnail((540, 960), Image.Resampling.LANCZOS)
            quality = 88
        else:
            rgb.thumbnail((800, 450), Image.Resampling.LANCZOS)
            quality = 88
        buf = io.BytesIO()
        rgb.save(buf, format="WEBP", quality=quality, method=6)
        raw_bytes = buf.getvalue()
        b64 = base64.b64encode(raw_bytes).decode("ascii")
        return f"data:image/webp;base64,{b64}", rgb.size, len(raw_bytes)


def replace_block(html: str, start_marker: str, end_marker: str, replacement: str) -> str:
    pattern = re.compile(re.escape(start_marker) + r".*?" + re.escape(end_marker), re.DOTALL)
    if not pattern.search(html):
        raise ValueError(f"Missing marker block: {start_marker} .. {end_marker}")
    return pattern.sub(lambda _: replacement, html, count=1)


def main() -> None:
    datasets = {
        "districts": load_json(DATA_DIR / "districts.json"),
        "factions": load_json(DATA_DIR / "factions.json"),
        "timeline": load_json(DATA_DIR / "timeline.json"),
        "characters": load_json(DATA_DIR / "characters.json"),
        "cyberware": load_json(DATA_DIR / "cyberware.json"),
        "quickhacks": load_json(DATA_DIR / "quickhacks.json"),
        "liveops": load_json(DATA_DIR / "liveops.json"),
        "quests": load_json(DATA_DIR / "quests.json"),
        "dialogues": load_json(DATA_DIR / "dialogues.json"),
    }
    ko = load_json(I18N_DIR / "ko.json")
    en = load_json(I18N_DIR / "en.json")
    manifest = load_json(MANIFEST_PATH)

    # Validate i18n integrity
    key_refs: set[str] = set()
    collect_key_refs(datasets, key_refs)
    missing_ko = sorted(key_refs - set(ko.keys()))
    missing_en = sorted(key_refs - set(en.keys()))
    if missing_ko or missing_en:
        raise SystemExit(
            f"i18n validation failed: missing_ko={missing_ko}, missing_en={missing_en}"
        )

    # Validate territory sum == 100%
    territory_sum = sum(f["territoryPct"] for f in datasets["factions"])
    if territory_sum != 100:
        raise SystemExit(f"Faction territory sum expected 100, got {territory_sum}")

    # Validate art files exist in codex/art (read-only)
    art_paths_map: dict[str, str] = {}
    art_embedded_map: dict[str, str] = {}
    total_webp_bytes = 0

    for entry in manifest["assets"]:
        fname = entry["filename"]
        src_path = ART_DIR / fname
        if not src_path.is_file():
            raise SystemExit(f"Missing art asset in codex/art/: {src_path}")
        art_paths_map[fname] = f"./art/{fname}"
        data_uri, size, byte_len = encode_webp_data_uri(src_path, entry.get("category", "other"))
        art_embedded_map[fname] = data_uri
        total_webp_bytes += byte_len
        print(f"  [art] {fname} -> WebP {size[0]}x{size[1]} ({byte_len / 1024:.1f} KB)")

    base_payload = {
        **datasets,
        "i18n": {"ko": ko, "en": en},
        "manifest": manifest["assets"],
    }

    # 1. Emit ./data_bundle.js (uses ./art/*.png)
    local_bundle = {**base_payload, "art": art_paths_map}
    DATA_BUNDLE_OUT.write_text(
        "/* Auto-generated by codex/build_codex.py — do not edit directly. */\n"
        "window.SOULBREACH_DATA = " + safe_json_for_script(local_bundle) + ";\n",
        encoding="utf-8",
    )

    # 2. Emit standalone single-file HTML artifact (embeds WebP data-URIs)
    index_html = (CODEX_DIR / "index.html").read_text(encoding="utf-8")
    styles_css = (CODEX_DIR / "styles.css").read_text(encoding="utf-8")
    app_js = (CODEX_DIR / "app.js").read_text(encoding="utf-8")

    # Guard against accidental </style> or </script> sequences
    styles_css_safe = styles_css.replace("</style", "<\\/style")
    app_js_safe = app_js.replace("</script", "<\\/script")

    standalone_bundle = {**base_payload, "art": art_embedded_map}
    standalone_html = index_html
    standalone_html = replace_block(
        standalone_html,
        "<!-- EXTERNAL_FONTS_START -->",
        "<!-- EXTERNAL_FONTS_END -->",
        "<!-- Offline self-contained artifact: system + Korean fallback font stack -->",
    )
    standalone_html = replace_block(
        standalone_html,
        "<!-- CODEX_CSS_START -->",
        "<!-- CODEX_CSS_END -->",
        f"<style>\n{styles_css_safe}\n</style>",
    )
    standalone_html = replace_block(
        standalone_html,
        "<!-- CODEX_DATA_START -->",
        "<!-- CODEX_DATA_END -->",
        "<script>\nwindow.SOULBREACH_DATA = "
        + safe_json_for_script(standalone_bundle)
        + ";\n</script>",
    )
    standalone_html = replace_block(
        standalone_html,
        "<!-- CODEX_JS_START -->",
        "<!-- CODEX_JS_END -->",
        f"<script>\n{app_js_safe}\n</script>",
    )

    STANDALONE_OUT.parent.mkdir(parents=True, exist_ok=True)
    STANDALONE_OUT.write_text(standalone_html, encoding="utf-8")

    print("\nBuild complete:")
    print(f"  i18n keys validated : {len(key_refs)} refs (ko={len(ko)}, en={len(en)}, 0 missing)")
    print(f"  territory sum       : {territory_sum}%")
    print(f"  data counts         : {len(datasets['districts'])} districts, {len(datasets['factions'])} factions, "
          f"{len(datasets['characters'])} cast, {len(datasets['dialogues'])} dialogues, "
          f"{len(datasets['cyberware'])} cyberware, {len(datasets['quickhacks'])} quickhacks, "
          f"{len(datasets['timeline'])} timeline events, {len(datasets['quests']['dailyGigTemplates'])} gig templates")
    print(f"  embedded WebP total : {total_webp_bytes / 1024:.1f} KB raw")
    print(f"  data_bundle.js      : {DATA_BUNDLE_OUT.stat().st_size / 1024:.1f} KB ({DATA_BUNDLE_OUT})")
    print(f"  standalone artifact : {STANDALONE_OUT.stat().st_size / (1024 * 1024):.2f} MB ({STANDALONE_OUT})")


if __name__ == "__main__":
    main()
