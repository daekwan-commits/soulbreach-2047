# ROADMAP — SOULBREACH 2047 (Halcyon-9)

## Phase 0 — Foundation & Design Spec (Coordinator)
**Goal:** Lock canonical IDs, initialize Git & GSD planning state, verify runtime tooling, and write the master architecture design spec.
**Success Criteria:**
1. `.planning/` files (`PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `config.json`) and `docs/design-spec.md` committed.
2. Runtime probe confirms `.NET`, `Node 22` (`node:sqlite`), and `npm`/NuGet status.

## Phase 1 — Wave 1: Universe Data, AI Art & Verified C# CoreLogic (3 Parallel Subagents)
**Goal:** Build the single source of truth lore/JSON/i18n, 12 cohesive AI PNG assets, and Unity-compatible `.NET Standard 2.1` core simulation library with passing tests.
**Parallel Tracks:**
- **Wave 1A (`World & Narrative Director`)**: `docs/world-bible/*.md`, `data/*.json`, `data/i18n/{ko,en}.json` + self-check script.
- **Wave 1B (`Art Director`)**: 12 bespoke PNGs generated via `generate_image`, mirrored to `assets/art/`, `unity-project/Assets/Art/Generated/`, `codex/art/`, plus `assets/art/manifest.json`.
- **Wave 1C (`C# Core Systems Architect`)**: `src/Soulbreach.sln`, `src/CoreLogic/` (`netstandard2.1`, zero deps), `src/CoreLogic.Tests/` (35+ passing tests).
**Success Criteria:**
1. 100% JSON validity & KR/EN key parity.
2. 12 valid non-empty PNGs mirrored across all 3 paths with exact dimensions in `manifest.json`.
3. `dotnet build` & test runner exit 0 with 35+ passing tests.

## Phase 2 — Wave 2: Unity Mobile URP, LiveOps Backend & Universe Codex (3 Parallel Subagents)
**Goal:** Consume Wave 1 artifacts directly to build the Unity Mobile vertical slice project, runnable SQLite LiveOps backend, and interactive HTML Universe Codex.
**Parallel Tracks:**
- **Wave 2D (`Unity Mobile URP Lead`)**: `unity-project/` (`Assets/Scripts/Core/` synced, `StreamingAssets/Data/` synced, 3 URP HLSL shaders, Runtime/UI/Network scripts, `Halcyon9Bootstrapper.cs`, `MobileBuildPipeline.cs`).
- **Wave 2E (`LiveOps Backend Engineer`)**: `backend/` (`openapi.yaml`, Node 22 + TypeScript + `node:sqlite` server, full REST API, integration tests).
- **Wave 2F (`Universe Codex UI Engineer`)**: `codex/` (5-tab responsive KR/EN cyberpunk codex) + self-contained chat HTML artifact.
**Success Criteria:**
1. Unity static hygiene passes (matching filenames/classes, zero deprecated APIs, synced CoreLogic & data).
2. Backend `npm test` exits 0 with 100% passing lifecycle tests.
3. Codex renders all 5 tabs and works standalone with embedded/local art.

## Phase 3 — QA Verification, Browser Preview & Public GitHub Publish (Coordinator + Browser Subagent)
**Goal:** Run cross-layer automated QA, visually verify the Universe Codex in a real browser, document PC handoff, and publish to `daekwan-commits/soulbreach-2047`.
**Success Criteria:**
1. `python3 scripts/verify_project.py` exits 0 with 0 errors.
2. Re-confirmed `.NET` tests & `backend` tests exit 0.
3. Browser subagent confirms all 5 Codex tabs, art images loaded, KR/EN toggle, simulators working, 0 console errors.
4. `README.md`, `.planning/phases/03-verification/VERIFICATION.md`, and `STATE.md` updated.
5. GitHub public repository created & pushed with bookmark `.url.json` artifact.
