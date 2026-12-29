# REQUIREMENTS — SOULBREACH 2047 (Halcyon-9)

## v1 Requirements

### WORLD — World Bible, Narrative & Master Data
- [ ] **WORLD-01**: 6 World Bible markdown docs (`00-HALCYON9-OVERVIEW.md` .. `05-LIVEOPS-AND-ECONOMY.md`) covering 2026–2047 timeline, 3 districts, 5 factions, 8 character sheets, 3-act main story + consequence web, and fair-play F2P economy.
- [ ] **WORLD-02**: Master JSON datasets (`districts.json`, `factions.json`, `characters.json`, `quests.json`, `dialogues.json`, `cyberware.json`, `quickhacks.json`, `liveops.json`) using locked canonical IDs.
- [ ] **WORLD-03**: 18 Cyberware items, 12 Quickhack daemons, 8 personal 3-stage NPC arcs, 12 Daily Fixer Gig templates, 10+ branching Holo-Comms dialogues with lifepath checks & timed choices, and 3 deterministic ending predicates.
- [ ] **WORLD-04**: Bilingual `data/i18n/ko.json` and `data/i18n/en.json` with 100% key parity covering every referenced text key.

### ART — AI-Generated Art Assets
- [ ] **ART-01**: 8 stylized AAA cyberpunk NPC portraits (`npc_01_sera_kang.png` .. `npc_08_detective_han.png`, `1:1`).
- [ ] **ART-02**: 3 portrait district key visuals (`keyart_sky_spire.png`, `keyart_undermarket.png`, `keyart_dead_tide.png`, `9:16`).
- [ ] **ART-03**: 1 neon holographic billboard texture atlas (`billboard_holo_pack.png`, `16:9`).
- [ ] **ART-04**: All 12 PNGs mirrored identically into `assets/art/`, `unity-project/Assets/Art/Generated/`, and `codex/art/`, indexed by verified `assets/art/manifest.json`.

### CORE — Pure C# CoreLogic (.NET Standard 2.1, Unity Dual-Compat)
- [ ] **CORE-01**: `Soulbreach.Core.csproj` targets `netstandard2.1`, C# 9.0, zero NuGet/Unity dependencies, serializable DTOs, no `record` / file-scoped namespaces / `System.Text.Json`.
- [ ] **CORE-02**: `CombatResolver` (Power/Tech/Smart ranged, Katana dash/parry, Sandevistan slow-mo multiplier, armor/weakpoint, partner assist).
- [ ] **CORE-03**: `QuickhackEngine` (RAM regen, upload queue, Daemon Cascade, Blackwall corruption & Neural Purge, turret/camera hijack).
- [ ] **CORE-04**: `ConsequenceWebEngine` (flags, 5-faction rep `-100..+100`, 8-NPC trust/betrayal, lifepath/stat checks, 3-ending evaluator).
- [ ] **CORE-05**: `GachaAndCraftEngine` (seeded PRNG, 0.8% SSR base, soft pity from pull 65, hard pity at 80, 10-pull SR guarantee, duplicate Chrome Shards, deterministic crafting).
- [ ] **CORE-06**: `DailyFixerGenerator` (UTC-date deterministic 3 daily gigs + Season Pass 30-tier XP/claim tracker).
- [ ] **CORE-07**: Automated test suite (`src/CoreLogic.Tests/`) with 35+ passing assertions covering all modules and round-trip state integrity.

### UNITY — Unity Mobile (URP 9:16 Portrait Vertical Slice)
- [ ] **UNITY-01**: Byte-identical sync of `CoreLogic` into `Assets/Scripts/Core/` (`noEngineReferences: true`) and `data/` into `Assets/StreamingAssets/Data/`.
- [ ] **UNITY-02**: Valid `ProjectVersion.txt`, `Packages/manifest.json`, `Assets/link.xml`, and `SoulbreachInput.inputactions`.
- [ ] **UNITY-03**: 3 mobile-optimized URP HLSL shaders (`URP_NeonSign.shader`, `URP_WetAsphalt.shader`, `URP_HologramScan.shader`).
- [ ] **UNITY-04**: Runtime scripts for Data/SO channels, Portrait 9:16 one-handed player & hoverbike controllers, Combat & Quickhack scanner, Enemy AI, Portrait SafeArea HUD, Holo-Comms Messenger UI, LiveOps UI, and `LiveOpsClient` (matching OpenAPI 1:1 with offline fallback).
- [ ] **UNITY-05**: `Halcyon9Bootstrapper.cs` one-click Editor builder (creates SO `.asset` files, URP materials, 3-district 3D megacity scene, HUD Canvas, build settings) and `MobileBuildPipeline.cs` (ASTC optimization, Android API 36 AAB, iOS Xcode).

### BACK — Live-Service F2P Backend (Node.js 22 / TypeScript / SQLite)
- [ ] **BACK-01**: Complete `backend/openapi.yaml` (OpenAPI 3.1) matching Unity `LiveOpsClient`.
- [ ] **BACK-02**: SQLite-persisted server loading `../data/*.json` directly with auth (`guest`/`register`/`login`, scrypt + HMAC-SHA256 JWT), profile/lifepath, cloud save sync, narrative choice/ending evaluation, daily fixer gigs, server-authoritative gacha pull & crafting, and season pass claim routes.
- [ ] **BACK-03**: Automated API integration tests (`npm test`) exercising full player lifecycle, pity math, crafting, auth guards, and validation errors.

### CODEX — Interactive Universe Codex (HTML)
- [ ] **CODEX-01**: `codex/index.html` responsive mobile/desktop cyberpunk HUD with live KR/EN switch powered by `data/i18n`.
- [ ] **CODEX-02**: 5 interactive tabs: World & 3 Districts, Cast of 8 Dossiers, Holo-Comms & Consequence Web Ending Simulator, Cyberware & Quickhack Loadout Lab, Fair-Play Gacha & Craft + Daily Gigs Simulator.
- [ ] **CODEX-03**: Self-contained HTML artifact in conversation artifact directory (`UserFacing: true`).

### QA — Verification & Delivery
- [ ] **QA-01**: `scripts/verify_project.py` checks JSON cross-refs, i18n parity, CoreLogic/data sync, art presence/sizes, and Unity static hygiene (0 errors).
- [ ] **QA-02**: Browser subagent visual verification of `codex/` (all 5 tabs, images `naturalWidth > 0`, KR/EN toggle, simulators, 0 console errors).
- [ ] **QA-03**: Bilingual `README.md` with PC Unity quickstart, verification matrix, and honest VM vs. PC boundary.
- [ ] **QA-04**: Committed to Git and published to public GitHub repository `daekwan-commits/soulbreach-2047`.

## Out of Scope (v1 Vertical Slice)
- Real-time multiplayer PvP / co-op netcode (single-player + async LiveOps backend only).
- Full voice-acting audio banks or rigged AAA FBX motion-capture characters (placeholder geometry + procedural materials in Editor bootstrapper; art portraits & textures delivered).
- App Store / Google Play live storefront submission.
