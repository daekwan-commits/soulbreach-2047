# Milestone 2 (v2.0) Verification Report — SOULBREACH 2047 (Halcyon-9)

- **Date:** 2026-12-30
- **Scope:** Track A (`web-playable/` 9:16 3D + unified backend hosting + Cloud Run bundle) · Track B (Unity 6 audio/3D/URP Post-Processing/Animator/EditMode tests/CI) · Track C (36 branching dialogues, 730 KR/EN keys, 18 AI PNGs, `06-PERSONAL-ARCS-SCRIPTS.md`)
- **Status:** `PASSED` (0 errors across all automated suites & live 3D browser playtest)

## 1. Cross-Layer Automated Audit (`python3 scripts/verify_project.py`)
- `Data OK`: 3 districts, 5 factions (100%), 8 NPCs, 18 cyberware, 12 quickhacks, **36 dialogues**, **730 i18n keys** (692 referenced, 0 missing)
- `Sync CoreLogic->Unity OK`: 10/10 `.cs` SHA-256 identical
- `Sync Data->StreamingAssets OK`: 11/11 `.json` SHA-256 identical
- `Art Mirror OK`: **18/18 valid PNGs** SHA-256 identical across `assets/art/`, `unity-project/Assets/Art/Generated/`, and `codex/art/`
- `Audio Mirror OK`: **12/12 valid 44.1 kHz WAVs** SHA-256 identical across `assets/audio/` and `unity-project/Assets/Audio/`
- `CoreLogic Unity Dual-Compat OK`: 0 forbidden constructs
- `Unity Hygiene OK`: 22 Runtime/Editor scripts, 3 URP shaders, 6 JSON configs (including `Soulbreach.Tests.EditMode.asmdef` & `Unity.RenderPipelines.Core.Runtime` in `Soulbreach.Editor.asmdef`)
- `Backend, Web3D, CI & Codex OK`: 18 OpenAPI paths, 36 dialogues, `web-playable/dist/index.html`, `.github/workflows/ci.yml`

## 2. Build & Test Suites
- `.NET CoreLogic` (`dotnet build -c Release` & `CoreLogic.Tests`): **0 Warning(s), 0 Error(s), 46/46 PASS**
- `backend/` (`npm test` — strict `tsc` + `node:sqlite`): **0 errors, 10/10 PASS** (including static hosting `/`, `/codex/`, `/art/*`, and path traversal blocks)
- `web-playable/` (`tsc --noEmit` & `vite build`): **0 errors**, zero external CDN links, inline SVG favicon
- `codex/build_codex.py`: **692 refs / 730 keys**, 18 WebP previews embedded into `soulbreach_2047_codex.html` (1.91 MB)
- `scripts/build_cloudrun_bundle.py`: `cloudrun-deploy/` ready (`27.76 MiB`, zero `node_modules`)

## 3. Live End-to-End 3D Browser Playtest (`http://127.0.0.1:8766/`)
Verified via browser QA subagent (`visited_origins: http://127.0.0.1:8766`, `blocked_origins: none`):
- **Console / Network Errors:** **0** JS runtime errors, **0** 404 resource errors (including favicon)
- **WebGL 3D Canvas:** Rendered cleanly (`389.5 × 694 px` 9:16 mobile portrait frame), `LIVE` backend badge active
- **Lifepath & 3 Districts:** Selected `블랙월 다이버` (`+1000₡`), teleported and verified visual scene changes across `스파이어` (`sky_spire`), `언더마켓` (`undermarket`), and `데드타이드` (`dead_tide`)
- **Combat & Movement Actions:** Verified `FIRE`, `DASH` (`+120₡ +6SHD`), `QH1 BURN`, `⚡ SLOW` (Sandevistan), `BIKE` (`KURO-X9 MOUNTED`), `3P↔1P` camera switch, and `🤝 ALLY` partner skill cut-in (`제로 모리 ▶ 데몬 캐스케이드` using `/art/cutin_daemon_cascade.png`)
- **Live Holo-Comms API:** Submitted branching choice to `/v1/narrative/choice` → updated `TRUST 0→20`, `FLAGS +sera_data_secured`, `ORBIS_REP +10`, `궤도 승천 7→6 REQ`
- **LiveOps API:** Verified 3 UTC daily gigs & claimed `스파이어 노이즈 주입`; executed `10×` live pull via `/v1/gacha/pull` (`PITY 0/80 → 10/80`, 4 SR + 6 R, duplicate salvage `+30S`)
- **Codex v2.0 Cross-Nav:** Navigated `/` → `/codex/` (HTTP 200, 0 console errors, key visuals rendered, `▶ PLAY 3D LIVE` button verified) → back to `/`
