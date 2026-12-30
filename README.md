# SOULBREACH 2047 — 할시온-9 (Halcyon-9) v2.0

> **Mobile-First 9:16 Portrait One-Handed 3D Open-World Cyberpunk Action RPG**
> Live Three.js 3D Playable · Unity 6 URP + Audio + Post-Processing + Animator + EditMode Tests · `.NET Standard 2.1` CoreLogic · Node.js 22 SQLite LiveOps Backend · 18 AI Art Assets · 12 Synthwave WAVs · 36 Branching Dialogues · Interactive Universe Codex v2.0

---

## 1. 프로젝트 개요 (Overview)

**SOULBREACH 2047**은 태평양 연안 무국적 수직 기업 도시국가 **할시온-9(Halcyon-9, 2047)**을 무대로, 거대기업 **오르비스-카구라(Orbis-Kagura)**의 기억 이식·불멸 기술 **소울-싱크(Soul-Sync)** 독점과 해저 데이터 격리선 **블랙월(Blackwall)** 너머 폭주 AI **닉스-0(Nyx-0)** 사이의 충돌을 다룬 **모바일 우선(9:16 세로 한손 조작) F2P 사이버펑크 오픈월드 액션 RPG**입니다.

### v2.0 (Milestone 2) 확장 내용
- **Track A — 9:16 실시간 3D 웹 플레이어블 (`web-playable/`)**: Three.js 기반 3개 구역 실시간 3D 탐험, `KURO-X9` 호버바이크(오토 크루즈), 자동조준 `PWR`/`TECH`/`SMRT` 사격, 카타나 대시, 3슬롯 퀵핵, 산데비스탄 슬로우모션, 파트너 스킬 컷인 연출, Web Audio 합성 신스웨이브, 백엔드 `/v1/*` 라이브 연동(오프라인 자동 폴백)
- **Track B — Unity 6 프로덕션 고도화**: 44.1kHz 사이버펑크 WAV 오디오 뱅크 12종(루프 5 + 원샷 7), `DistrictAudioController.cs`, 3구역 다층 프로시저럴 3D 건축 + URP Global Volume(`Bloom`/`ACES`/`Vignette`/`ChromaticAberration`), `AnimatorBuilder.cs`, Unity EditMode NUnit 테스트 12건, GitHub Actions CI(`.github/workflows/ci.yml`)
- **Track C — 세계관 · 서사 · 아트 풀 확장**: 8인 × 3단계 개인 서사 대화 트리 24종 추가(`dialogues.json` **12 → 36종**), 한/영 `i18n` **506 → 730키**, [06-PERSONAL-ARCS-SCRIPTS.md](docs/world-bible/06-PERSONAL-ARCS-SCRIPTS.md), 신규 AI 아트 6종(보스 `Nyx-0`, `Orbis-Kagura` 기동병, 호버바이크 `KURO-X9`, 캐릭터 레퍼런스 기반 스킬 컷인 3종 → **총 18종 PNG**)

---

## 2. 아키텍처 (Single-Source-of-Truth)

```text
soulbreach-2047/
├── .github/workflows/ci.yml            # GitHub Actions CI (verify_project, dotnet, backend, web-playable)
├── docs/
│   ├── design-spec.md                  # 마스터 설계서 (9:16 UX, 이중 레이어 C#, F2P 수식)
│   └── world-bible/00..06*.md          # 세계관 바이블 7편 (개인 서사 24단계 스크립트 포함)
├── data/                               # 단일 진실 공급원 (마스터 JSON 9종 + i18n 730키)
│   ├── districts.json (3), factions.json (5), characters.json (8), timeline.json (10)
│   ├── quests.json, dialogues.json (36 trees), cyberware.json (18), quickhacks.json (12), liveops.json
│   └── i18n/{ko,en}.json               # 한/영 730개 키 100% 일치
├── assets/
│   ├── art/                            # 18종 AI 생성 PNG + manifest.json (SHA-256 검증)
│   └── audio/                          # 12종 44.1kHz WAV (BGM/앰비언스/SFX) + manifest.json
├── web-playable/                       # Vite + TypeScript + Three.js 9:16 모바일 3D 플레이어블 RPG
├── src/
│   ├── Soulbreach.sln
│   ├── CoreLogic/                      # netstandard2.1 / C# 9.0 / 무의존 순수 로직 (Unity 직접 호환)
│   └── CoreLogic.Tests/                # 46개 자동화 테스트 콘솔 러너 (net8.0)
├── unity-project/                      # Unity 6 (6000.0.28f1) Mobile URP 9:16 프로젝트
│   ├── Assets/Art/Generated/           # 18종 PNG 동일 미러
│   ├── Assets/Audio/                   # 12종 WAV 동일 미러
│   ├── Assets/StreamingAssets/Data/    # data/*.json 동일 미러
│   ├── Assets/Shaders/                 # URP_NeonSign / URP_WetAsphalt / URP_HologramScan
│   ├── Assets/Scripts/Core/            # src/CoreLogic/*.cs 바이트 동일 미러
│   ├── Assets/Scripts/Runtime/         # 조작/호버바이크/전투/퀵핵/오디오/HUD/Holo-Comms/LiveOpsClient
│   ├── Assets/Scripts/Editor/          # Halcyon9Bootstrapper / AnimatorBuilder / MobileBuildPipeline
│   └── Assets/Tests/EditMode/          # Unity NUnit EditMode 테스트 12건
├── backend/                            # Node.js 22 / strict TypeScript / node:sqlite 통합 서버
│   ├── openapi.yaml                    # OpenAPI 3.1.0 명세 (18 paths / 19 ops)
│   ├── src/                            # REST API + /, /codex/, /art/* 안전 정적 서빙
│   └── src/tests/api.test.ts           # 통합 API + 정적 서빙/경로탐색 차단 테스트 10개 시나리오
├── codex/                              # 브라우저용 5탭 인터랙티브 유니버스 코덱스 v2.0 (KR/EN)
└── scripts/
    ├── generate_audio_bank.py          # 순수 Python stdlib 신스웨이브 WAV 합성기
    ├── build_cloudrun_bundle.py        # 무의존 Cloud Run 배포 번들 생성기 (cloudrun-deploy/)
    └── verify_project.py               # 전 계층 교차 QA 감사 스크립트
```

---

## 3. 빠른 시작 (Quickstart)

### A. 통합 웹 서버 로컬 실행 (3D 플레이어블 + 코덱스 v2.0 + SQLite API)
```bash
npm --prefix web-playable install && npm --prefix web-playable run build
npm --prefix backend install && npm --prefix backend test
python3 scripts/build_cloudrun_bundle.py
WEB_DIR=./public CODEX_DIR=./codex ART_DIR=./art DATA_DIR=./data DB_PATH=:memory: PORT=8766 node cloudrun-deploy/dist/server.js
```
- 3D 플레이어블 게임: `http://localhost:8766/`
- 유니버스 코덱스 v2.0: `http://localhost:8766/codex/`
- 헬스 체크 / API: `http://localhost:8766/health`, `/v1/master-data`

### B. 내 PC에서 Unity 6 모바일 버티컬 슬라이스 실행
1. **Unity Hub**에서 `unity-project/` 폴더를 **Unity 6 (`6000.0.28f1`)**로 엽니다.
2. 메뉴 **`SOULBREACH > 1. Bootstrap Halcyon-9 Vertical Slice`** 클릭 (ScriptableObject, URP 머티리얼, Global Post-Processing Volume, 3구역 다층 3D 건축 씬, 12종 오디오 클립, 8인 NPC 키오스크, 6기 드론, SafeArea 9:16 HUD 자동 생성)
3. 메뉴 **`SOULBREACH > 5. Build Animator Controllers`** 클릭 (`Player_Halcyon.controller`, `Drone_Enemy.controller` 생성)
4. Game 뷰를 **`9:16 Portrait (1080×1920)`**로 맞추고 **Play (▶)** 실행
5. 모바일 빌드: **`2. Optimize Mobile Textures (ASTC)`** → **`3. Build Android AAB`** 또는 **`4. Build iOS Xcode Project`**

### C. `.NET` 순수 코어 로직 빌드 및 테스트
```bash
dotnet build src/Soulbreach.sln -c Release
dotnet run --project src/CoreLogic.Tests/Soulbreach.Core.Tests.csproj -c Release --no-build
```

### D. 전 계층 교차 QA 감사 스크립트
```bash
python3 scripts/verify_project.py
```

---

## 4. 검증 현황 및 환경 경계

| 영역 | 검증 방식 | 상태 |
| :--- | :--- | :--- |
| 세계관·JSON·i18n(730키)·대화(36종) | `scripts/verify_project.py` | **PASS (0 errors)** |
| AI 아트 18종 PNG (3경로 미러) | `scripts/verify_project.py` | **PASS (18/18 SHA-256 동일)** |
| 신스웨이브 오디오 12종 WAV (2경로 미러) | `scripts/verify_project.py` | **PASS (12/12 SHA-256 동일)** |
| `Soulbreach.Core` (`netstandard2.1`) | `dotnet build` & `CoreLogic.Tests` | **PASS (0 경고 / 0 오류 / 46/46)** |
| LiveOps 백엔드 + 통합 정적 서빙 | `npm --prefix backend test` | **PASS (0 오류 / 10/10)** |
| 3D 웹 플레이어블 (`web-playable/`) | `tsc --noEmit` & `vite build` | **PASS (0 오류, CDN 0개)** |
| Unity 정적 코드·셰이더·어셈블리 감사 | `scripts/verify_project.py` | **PASS (22스크립트, 3셰이더, 6설정)** |
| Unity Editor Play Mode·URP 셰이더 컴파일·모바일 빌드 | 원격 VM 내 Unity/GPU 미설치 | **사용자 PC에서 실행 필요** |
