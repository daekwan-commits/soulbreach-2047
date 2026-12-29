# SOULBREACH 2047 (Halcyon-9) — Master Design Specification

## 1. Architecture Overview

SOULBREACH 2047 uses a **Single-Source-of-Truth Schema Architecture**: `data/*.json` and `data/i18n/{ko,en}.json` power the Unity Mobile client, the Node.js 22 LiveOps Backend, and the Interactive HTML Universe Codex identically. Pure gameplay simulation rules live in `src/CoreLogic/` (`netstandard2.1`, zero external deps) and are mirrored byte-for-byte into `unity-project/Assets/Scripts/Core/`.

```text
                       ┌──────────────────────────┐
                       │   data/*.json + i18n/    │
                       │ (Locked Canonical Schema)│
                       └────┬─────────┬──────┬────┘
                            │         │      │
          ┌─────────────────▼─┐  ┌────▼───┐  ▼──────────────────┐
          │   assets/art/     │  │backend/│  │     codex/       │
          │  (12 AI PNGs +    │  │Node 22 │  │ Interactive HTML │
          │   manifest.json)  │  │SQLite  │  │  Universe Codex  │
          └────────┬──────────┘  └───▲────┘  └──────────────────┘
                   │                 │ HTTP / OpenAPI 3.1
          ┌────────▼─────────────────┴────────────────────┐
          │        unity-project/ (Unity 6 URP 9:16)      │
          │  Assets/Scripts/Core/  ◄── byte-sync from     │
          │  src/CoreLogic/ (netstandard2.1, .NET tested) │
          │  + URP HLSL Shaders + Halcyon9Bootstrapper.cs │
          └───────────────────────────────────────────────┘
```

## 2. Mobile-First 9:16 Portrait One-Handed UX Wireframe

Designed specifically for **single-thumb commute/sofa play** while showcasing Halcyon-9's dizzying vertical megastructures (Sky-Spire orbital elevator towering above rain-drenched Undercity canyons):

```text
┌────────────────────────────────────┐  0%
│ [SAFE AREA]  HP ████  RAM ◆◆◆◆  ⚡ │  Top 8%: Compact Status & Mini-Compass
│  [Sky-Spire]  120m ▲ Objective     │  + District Elevation & Weather Badge
├────────────────────────────────────┤
│                                    │
│      ╔══════════════╗              │
│      ║ ORBITAL LIFT ║  [Holo Ad]   │  Upper 57%: Vertical 3D Megacity View
│      ╚══════════════╝              │  • 3rd-Person default / 1st-Person toggle
│     🌧 Wet Neon Canyon             │  • Auto-Lock AR Reticle + Threat Tags
│           [Target]◄─Quickhack Line │  • Floating Damage & Parry Riposte VFX
│         ┌──(Player)──┐             │  • Hoverbike Skyway Auto-Cruise mode
│         └────────────┘             │
├────────────────────────────────────┤  65%
│  [QH1: Overheat] [QH2: Short] [QH3]│  Lower 35%: Ergonomic Thumb Arc
│  ┌────────┐   [⚡Sandevistan]      │  • Quickhack 1-Tap Bar (RAM slots)
│  │ Touch  │   [🔫 FIRE]  [⚔ DASH]  │  • Floating Left Thumbstick / Auto-Nav
│  │  Pad   │   [🤝 PARTNER] [🏍]    │  • Context Holo-Comms Alert Pill
│  └────────┘                        │  • SafeArea Bottom Home Indicator Pad
└────────────────────────────────────┘  100%
```

### Holo-Comms Messenger Overlay
- Slides smoothly up from the bottom 45% without blocking skyline framing.
- Renders AI-generated `1:1` NPC portrait, faction accent bar, bilingual KR/EN message bubbles, **Lifepath Skill Check badges** (`[기업 감사관]`, `[스트리트 픽서]`, `[블랙월 다이버]`), optional timed decision countdown ring, and live Consequence Flag preview cue.

## 3. Dual-Layer C# Verification Architecture

| Layer | Path | Target | Dependencies | Verified In |
|-------|------|--------|--------------|-------------|
| CoreLogic | `src/CoreLogic/` | `netstandard2.1`, C# 9.0 | ZERO (No NuGet, No UnityEngine) | VM via `dotnet build` & `CoreLogic.Tests` |
| Unity Core Copy | `unity-project/Assets/Scripts/Core/` | `Soulbreach.Core.asmdef` (`noEngineReferences: true`) | Byte-identical mirror of `src/CoreLogic/` | Static diff check + PC Unity Import |
| Unity Runtime/UI/Net | `unity-project/Assets/Scripts/Runtime/` | `Soulbreach.Runtime.asmdef` | URP, InputSystem, uGUI, Newtonsoft.Json | Static Unity hygiene check + PC Play Mode |
| Unity Editor Builder | `unity-project/Assets/Scripts/Editor/` | `Soulbreach.Editor.asmdef` | UnityEditor | PC One-Click `SOULBREACH > 1. Bootstrap Halcyon-9 Vertical Slice` |

**Unity Compatibility Rules enforced on `src/CoreLogic/`:**
- Explicit block namespaces (`namespace Soulbreach.Core.Combat { ... }`), no file-scoped namespaces.
- Plain `[System.Serializable]` classes with public fields/properties (no C# `record` types, no `init` accessors).
- No `System.Text.Json`, no NuGet packages, no `UnityEngine` references.

## 4. Fair-Play F2P Economy & Pity Mathematics

Player-friendly **Cyberware / Quickhack Daemon / Partner Assist** signal extraction designed around **zero dead-end monetization**:

- **Base Rates (per pull)**:
  - `SSR (Mythic/Iconic)`: **0.8%** base (pulls 1–64)
  - `SR (Rare/Military)`: **8.0%** base
  - `R (Standard/Street)`: **91.2%** remainder
- **Soft Pity Ramp (pulls 65–79)**: `P(SSR) = 0.008 + (pullSinceLastSsr - 64) * 0.06` (reaches `90.8%` at pull 79).
- **Hard Pity Guarantee**: Pull **80** since last SSR is **100% guaranteed SSR**.
- **SR Guarantee**: Every **10 pulls** without SR/SSR forces the 10th pull to upgrade to **at least SR**.
- **Duplicate Salvage & Deterministic Crafting**:
  - Duplicate `R` → `15 Chrome Shards`, `SR` → `60 Chrome Shards`, `SSR` → `240 Chrome Shards`.
  - Any catalog item can be **deterministically crafted** (no RNG wall): e.g. `R = 60 Shards`, `SR = 240 Shards`, `SSR = 960 Shards` (also earnable via Daily Fixer Gigs & Season 01 pass).
- **Daily Fixer Gigs**: 3 deterministic UTC-date (`yyyy-MM-dd`) gigs — 1 per district (`sky_spire`, `undermarket`, `dead_tide`) — rewarding Credits (`Eddies`), Neural Keys, Chrome Shards, and Season XP.
- **Season 01 ("Ghost Frequency")**: 30-tier progression track with Free + Optional Cosmetic/Pass rewards (no pay-to-win locked story endings).

## 5. LiveOps Backend OpenAPI Contract (`backend/openapi.yaml`)

Single Node.js 22 HTTP server backed by built-in `node:sqlite` (`DatabaseSync`), reading master catalogs directly from `../data/*.json`:
- `GET /health`
- `GET /v1/master-data`
- `POST /v1/auth/guest`, `POST /v1/auth/register`, `POST /v1/auth/login`
- `GET /v1/profile`, `POST /v1/profile/lifepath`
- `GET /v1/save`, `PUT /v1/save`
- `GET /v1/narrative/state`, `POST /v1/narrative/choice`, `GET /v1/narrative/endings`
- `GET /v1/gigs/daily`, `POST /v1/gigs/:gigId/complete`
- `GET /v1/banners`, `POST /v1/gacha/pull`, `POST /v1/craft`
- `GET /v1/season/current`, `POST /v1/season/claim/:tier`

Auth uses `scrypt` password hashing with random per-user salt and `HMAC-SHA256` JWT tokens. All economic actions (gacha pulls, shard crafting, daily gig claims, season claims) are **100% server-authoritative** inside SQLite transactions.

## 6. Locked Canonical IDs

- **Districts**: `sky_spire`, `undermarket`, `dead_tide`
- **Factions**: `orbis_kagura`, `blackwall_syndicate`, `chrome_tigers`, `pacifica_watch`, `civic_front`
- **Lifepaths**: `corpo_auditor`, `street_fixer`, `blackwall_diver`
- **Characters**: `sera_kang`, `doc_voss`, `zero_mori`, `captain_reyes`, `lyra_chen`, `boss_jin`, `mama_solis`, `detective_han`
- **Partner Skills**: `neural_purge`, `overclock_stim`, `daemon_cascade`, `orbital_suppressor`, `holo_decoy`, `monowire_sweep`, `tactical_ping`, `weakpoint_scan`
- **Endings**: `ending_orbital_ascension`, `ending_blackwall_singularity`, `ending_civic_liberation`
- **Art Files**: `npc_01_sera_kang.png` .. `npc_08_detective_han.png`, `keyart_sky_spire.png`, `keyart_undermarket.png`, `keyart_dead_tide.png`, `billboard_holo_pack.png`
