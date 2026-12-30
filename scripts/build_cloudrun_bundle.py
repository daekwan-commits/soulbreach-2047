#!/usr/bin/env python3
"""Build a lean, self-contained Cloud Run deploy bundle in ./cloudrun-deploy/.

Bundles ONLY runtime artifacts (zero node_modules, zero devDeps):
- dist/     (compiled backend Node 22 / SQLite JS)
- data/     (canonical JSON + KR/EN i18n)
- public/   (web-playable/dist/ Vite + Three.js production build)
- codex/    (index.html, styles.css, app.js, data_bundle.js — serves /codex/art/* from ./art/)
- art/      (all 18 PNGs, stored once)
- package.json & .gcloudignore
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "cloudrun-deploy"


def dir_size_bytes(path: Path) -> int:
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file())


def main() -> None:
    required = [
        ROOT / "backend" / "dist" / "server.js",
        ROOT / "web-playable" / "dist" / "index.html",
        ROOT / "codex" / "index.html",
        ROOT / "codex" / "data_bundle.js",
        ROOT / "assets" / "art" / "manifest.json",
        ROOT / "data" / "dialogues.json",
    ]
    missing = [str(p.relative_to(ROOT)) for p in required if not p.is_file()]
    if missing:
        raise SystemExit(f"Missing build outputs before bundling: {missing}")

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)

    shutil.copytree(ROOT / "backend" / "dist", OUT / "dist", ignore=shutil.ignore_patterns("tests", "*.map", "*.d.ts"))
    shutil.copytree(ROOT / "data", OUT / "data")
    shutil.copytree(ROOT / "web-playable" / "dist", OUT / "public")
    shutil.copytree(ROOT / "assets" / "art", OUT / "art")

    codex_out = OUT / "codex"
    codex_out.mkdir(parents=True)
    for name in ("index.html", "styles.css", "app.js", "data_bundle.js"):
        shutil.copy2(ROOT / "codex" / name, codex_out / name)

    pkg = {
        "name": "soulbreach-2047-cloudrun",
        "version": "2.0.0",
        "private": True,
        "main": "dist/server.js",
        "engines": {"node": ">=22.0.0"},
        "scripts": {"start": "node dist/server.js"},
    }
    (OUT / "package.json").write_text(json.dumps(pkg, indent=2) + "\n", encoding="utf-8")

    # Procfile makes Cloud Run startup unambiguous with --no-build --base-image=nodejs22
    (OUT / "Procfile").write_text("web: node dist/server.js\n", encoding="utf-8")

    gcloudignore = "\n".join([
        ".git/",
        ".env*",
        "node_modules/",
        "*.map",
        "*.d.ts",
        "*.tsbuildinfo",
        "*.db",
        "*.db-*",
        "*.sqlite*",
        "__pycache__/",
        "*.pyc",
        "",
    ])
    (OUT / ".gcloudignore").write_text(gcloudignore, encoding="utf-8")

    total_mb = dir_size_bytes(OUT) / (1024 * 1024)
    print(f"Cloud Run bundle ready at {OUT} ({total_mb:.2f} MiB)")
    for sub in ("dist", "data", "public", "codex", "art"):
        sz = dir_size_bytes(OUT / sub) / (1024 * 1024)
        print(f"  {sub + '/':<10} {sz:.2f} MiB")


if __name__ == "__main__":
    main()
