# PROJECT: SOULBREACH 2047 — 할시온-9 (Halcyon-9)

## Vision & Elevator Pitch
**SOULBREACH 2047** is a **mobile-first 9:16 portrait one-handed 3D open-world cyberpunk action RPG** set in **Halcyon-9 (할시온-9)**, a stateless Pacific Rim vertical megacity piercing storm clouds via an orbital elevator. Built as a **vertical-slice AAA blueprint** combining:
1. A richly authored universe of **3 contrasting vertical districts**, **5 competing factions**, **3 Lifepaths**, **8 deeply interconnected NPCs (Consequence Web)**, and **3 branching endings**.
2. A **Unity 6 / 2022.3 LTS Mobile (URP)** client with 9:16 portrait thumb-arc controls, Holo-Comms messenger branching dialogues, custom mobile URP shaders (neon, wet asphalt rain ripples, hologram scan), and a one-click Editor bootstrapper (`Halcyon9Bootstrapper.cs`).
3. A **pure `.NET Standard 2.1` C# CoreLogic** library compiled and unit-tested independently in CI/Linux without Unity Engine dependencies.
4. A **runnable Node.js 22 / TypeScript / SQLite Live-Service F2P Backend** implementing server-authoritative fair-play Cyberware/Quickhack/Partner collection (80 hard pity, 65 soft pity, 10-pull SR guarantee, deterministic Chrome Shard crafting), Daily Fixer Gigs, Season 01 pass, and cloud save sync.
5. **12 bespoke AI-generated PNG art assets** (8 NPC portraits, 3 portrait district key visuals, 1 neon hologram billboard atlas), **bilingual KR(primary)/EN i18n**, and an **interactive HTML Universe Codex**.

## Core Value
Deliver an authentic, deeply written, architecturally production-ready **mobile-first cyberpunk RPG universe** where **every technical layer shares one canonical schema (`data/*.json`)**, every testable layer runs & passes automated verification today, and the Unity Mobile client bootstraps into a playable 3D vertical slice on the user's PC with one click.

## Key Decisions (Rounds 1–4 Alignment)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Primary Platform | Mobile-First Service (Android / iOS) | User pivoted explicitly to mobile-first service priority |
| Orientation & UX | 9:16 Portrait One-Handed Play | Vertical megacity skyscrapers & orbital elevator fit 9:16; bottom 35% thumb arc + Holo-Comms messenger UI |
| Game Engine | Unity 6 (`6000.0.28f1`) / 2022.3 LTS Mobile (C# + URP) | Industry standard for mobile 3D F2P; enables `.NET Standard 2.1` shared CoreLogic verification |
| Scope | AAA Vertical Slice | 3 vertical districts + 3-act main story + 8 interconnected NPC arcs + 3 endings + 12 daily gig templates |
| World Setting | Original Pacific Rim Stateless Megacity (`Halcyon-9`, 2047) | Multinational neon noir, orbital elevator, flooded Blackwall ruins |
| Core Conflict | Orbis-Kagura `Soul-Sync` monopoly vs. rogue Blackwall AI `Nyx-0` | Unifies megacorp conspiracy, cybernetic horror, and human identity themes |
| Protagonist | Single protagonist with 3 Lifepaths (`corpo_auditor`, `street_fixer`, `blackwall_diver`) | Maximizes narrative depth & dialogue replayability within slice scope |
| Monetization Model | Fair-Play F2P (Cyberware + Quickhack Daemons + Partner Assists) | 80 hard pity, 65 soft pity ramp, 10-pull SR guarantee, deterministic Chrome Shard crafting, Season Pass |
| LiveOps Backend | Runnable Node.js 22 / TypeScript / SQLite + OpenAPI 3.1 | Single source of truth with `data/*.json`, verifiable via live API integration tests |
| Language & Assets | Korean primary + English bilingual (`i18n`), 12 AI PNGs, Interactive HTML Codex | Full presentation and playability for design review and PC/mobile handoff |
| Repository | Local Git + new Public GitHub repo (`daekwan-commits/soulbreach-2047`) | User requested public GitHub publish |

## Canonical Shared IDs (LOCKED)
- **Districts (3)**: `sky_spire`, `undermarket`, `dead_tide`
- **Factions (5)**: `orbis_kagura`, `blackwall_syndicate`, `chrome_tigers`, `pacifica_watch`, `civic_front`
- **Lifepaths (3)**: `corpo_auditor`, `street_fixer`, `blackwall_diver`
- **Characters (8)**: `sera_kang`, `doc_voss`, `zero_mori`, `captain_reyes`, `lyra_chen`, `boss_jin`, `mama_solis`, `detective_han`
- **Endings (3)**: `ending_orbital_ascension`, `ending_blackwall_singularity`, `ending_civic_liberation`
- **Art Assets (12)**: `npc_01_sera_kang.png` .. `npc_08_detective_han.png`, `keyart_sky_spire.png`, `keyart_undermarket.png`, `keyart_dead_tide.png`, `billboard_holo_pack.png`

## Constraints & Honest Boundaries
- This remote Linux VM has `.NET SDK 8/10`, `Node.js 22.23.5`, `Python 3.12`, and AI image generation — it does **not** have a GPU or Unity Editor binary.
- Therefore, **CoreLogic C#**, **LiveOps Backend API**, **Data/i18n referential integrity**, **Unity static asset/code hygiene**, and **Universe Codex browser rendering** are 100% verified here. Final **Unity URP shader compilation, Editor Play Mode, and Android AAB / iOS Xcode packaging** run on the user's PC via `Halcyon9Bootstrapper.cs` and `MobileBuildPipeline.cs`.

## Evolution
- **Phase 0**: Project init, GSD artifacts, canonical ID lock, design spec.
- **Phase 1 (Wave 1)**: Parallel Lore/Data, AI Art (12 PNGs), and `.NET` CoreLogic + Unit Tests.
- **Phase 2 (Wave 2)**: Parallel Unity Mobile URP + Bootstrapper, LiveOps Backend + API Tests, Interactive Universe Codex.
- **Phase 3 (QA & Publish)**: Cross-layer verification, browser preview check, README, GitHub public repository publish.

---
*Last updated: 2026-12-29 after initialization*
