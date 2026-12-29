# SOULBREACH 2047 — 할시온-9 (Halcyon-9)

> **Mobile-First 9:16 Portrait One-Handed 3D Open-World Cyberpunk Action RPG**
> Vertical Slice Blueprint · Unity 6 URP · `.NET Standard 2.1` CoreLogic · Node.js 22 SQLite LiveOps Backend · 12 AI Art Assets · Interactive Universe Codex

---

## 1. 프로젝트 개요 (Overview)

**SOULBREACH 2047**은 태평양 연안 무국적 수직 기업 도시국가 **할시온-9(Halcyon-9, 2047)**을 무대로, 거대기업 **오르비스-카구라(Orbis-Kagura)**의 기억 이식·불멸 기술 **소울-싱크(Soul-Sync)** 독점과 해저 데이터 격리선 **블랙월(Blackwall)** 너머 폭주 AI **닉스-0(Nyx-0)** 사이의 충돌을 다룬 **모바일 우선(9:16 세로 한손 조작) F2P 사이버펑크 오픈월드 액션 RPG** 버티컬 슬라이스 프로젝트입니다.

- **3개 수직 구역 (`data/districts.json`)**: `sky_spire` (상층 +820m 궤도 엘리베이터) · `undermarket` (중층 네온 빗속 암시장) · `dead_tide` (하층 -120m 침수 블랙월 격리선)
- **5개 세력 (`data/factions.json`)**: `orbis_kagura` (32%) · `chrome_tigers` (20%) · `pacifica_watch` (18%) · `civic_front` (16%) · `blackwall_syndicate` (14%)
- **3개 출신 배경 (Lifepaths)**: `corpo_auditor` · `street_fixer` · `blackwall_diver`
- **핵심 인물 8인 (`data/characters.json`)**: 강세라(`sera_kang`), 닥터 보스(`doc_voss`), 제로 모리(`zero_mori`), 캡틴 레예스(`captain_reyes`), 라이라 첸(`lyra_chen`), 진 태오(`boss_jin`), 마마 솔리스(`mama_solis`), 형사 한도윤(`detective_han`) — 각 3단계 개인 퀘스트, 배신 조건, 파트너 스킬, 교차 인간관계
- **3대 분기 엔딩 (`data/quests.json`)**: `ending_blackwall_singularity` · `ending_orbital_ascension` · `ending_civic_liberation`
- **공정 과금(Fair-Play) F2P 경제 (`data/liveops.json`)**: SSR 기본 0.8% / **65연 소프트 천장**(+6%/연) / **80연 확정 천장** / 10연 SR 확정 / 중복 크롬 샤드 분해(`R:15, SR:60, SSR:240`) / 확정 제작(`R:60, SR:240, SSR:960`) / UTC 일일 픽서 의뢰 3건 / 시즌 01 `Ghost Frequency` 30티어

---

## 2. 아키텍처 (Single-Source-of-Truth)

```text
soulbreach-2047/
├── docs/
│   ├── design-spec.md                  # 마스터 설계서 (9:16 UX, 이중 레이어 C#, F2P 수식)
│   └── world-bible/00..05*.md          # 세계관 바이블 6편 (한글 기본 + 영문 용어 병기)
├── data/                               # 단일 진실 공급원 (마스터 JSON 9종 + i18n 506키)
│   ├── districts.json, factions.json, characters.json, timeline.json
│   ├── quests.json, dialogues.json (12 trees), cyberware.json (18), quickhacks.json (12), liveops.json
│   └── i18n/{ko,en}.json               # 한/영 506개 키 100% 일치
├── assets/art/                         # 12종 AI 생성 PNG + manifest.json (SHA-256 검증)
├── src/
│   ├── Soulbreach.sln
│   ├── CoreLogic/                      # netstandard2.1 / C# 9.0 / 무의존 순수 로직 (Unity 직접 호환)
│   └── CoreLogic.Tests/                # 46개 자동화 테스트 콘솔 러너 (net8.0)
├── unity-project/                      # Unity 6 (6000.0.28f1) Mobile URP 9:16 프로젝트
│   ├── Assets/Art/Generated/           # 12종 PNG 동일 미러
│   ├── Assets/StreamingAssets/Data/    # data/*.json 동일 미러
│   ├── Assets/Shaders/                 # URP_NeonSign / URP_WetAsphalt / URP_HologramScan
│   ├── Assets/Scripts/Core/            # src/CoreLogic/*.cs 바이트 동일 미러 (noEngineReferences)
│   ├── Assets/Scripts/Runtime/         # 터치/호버바이크/전투/퀵핵/SafeArea HUD/Holo-Comms/LiveOpsClient
│   └── Assets/Scripts/Editor/          # Halcyon9Bootstrapper.cs / MobileBuildPipeline.cs
├── backend/                            # Node.js 22 / strict TypeScript / node:sqlite 라이브 백엔드
│   ├── openapi.yaml                    # OpenAPI 3.1.0 명세 (18 paths / 19 ops)
│   ├── src/                            # 인증, 클라우드 세이브, 서사/엔딩, 일일 의뢰, 가챠/제작, 시즌패스
│   └── src/tests/api.test.ts           # 통합 API 테스트 9개 시나리오
├── codex/                              # 브라우저용 5탭 인터랙티브 유니버스 코덱스 (KR/EN)
│   ├── index.html, styles.css, app.js, data_bundle.js, build_codex.py
│   └── art/                            # 12종 PNG 동일 미러
└── scripts/verify_project.py           # 전 계층 교차 QA 감사 스크립트
```

---

## 3. 빠른 시작 (Quickstart)

### A. 내 PC에서 Unity 6 모바일 3D 오픈월드 바로 실행
1. **Unity Hub**에서 `unity-project/` 폴더를 **Unity 6 (`6000.0.28f1`)** (또는 2022.3 LTS 호환 점검 후)으로 엽니다.
2. 상단 메뉴에서 **`SOULBREACH > 1. Bootstrap Halcyon-9 Vertical Slice`** 클릭:
   - `StreamingAssets/Data/*.json`을 파싱해 ScriptableObject(`.asset`)를 자동 생성
   - `URP_NeonSign`, `URP_WetAsphalt`, `URP_HologramScan` 머티리얼과 2x2 전광판 아틀라스 머티리얼 자동 생성
   - 3개 수직 구역(`sky_spire` +220m, `undermarket` 0m, `dead_tide` -40m), 플레이어/호버바이크 리그, 8인 NPC 키오스크, 6기 순찰 드론, SafeArea 9:16 HUD & Holo-Comms Canvas가 포함된 `Assets/Scenes/Halcyon9_Main.unity` 자동 생성 및 빌드 등록
3. Game 뷰를 **`9:16 Portrait (1080×1920)`**로 맞추고 **Play (▶)** 버튼을 누릅니다.
   - 키보드 테스트: `WASD` 이동 / `마우스` 시점 / `Tab` AR 스캔 / `R` 무기 타입 전환 / `Space` 대시 / NPC 키오스크 클릭 시 Holo-Comms 대화 열기
4. 모바일 빌드 전:
   - **`SOULBREACH > 2. Optimize Mobile Textures (ASTC)`**
   - **`SOULBREACH > 3. Build Android AAB`** (ARM64, IL2CPP, Target API 36) 또는 **`4. Build iOS Xcode Project`**

### B. 순수 C# 코어 로직 빌드 및 단위 테스트 (`.NET 8+`)
```bash
dotnet build src/Soulbreach.sln -c Release
dotnet run --project src/CoreLogic.Tests/Soulbreach.Core.Tests.csproj -c Release --no-build
```

### C. 라이브 서비스(F2P) 백엔드 실행 및 통합 테스트 (`Node.js 22+`)
```bash
cd backend
npm install
npm test        # TypeScript 빌드 + 9/9 통합 API 테스트 실행
npm start       # http://localhost:3000 (SQLite WAL: ./data/soulbreach.db)
```
Unity의 `LiveOpsClient`가 `http://localhost:3000`에 연결되며, 서버 미실행 시 자동으로 `Soulbreach.Core` 기반 오프라인 모드로 폴백됩니다.

### D. 인터랙티브 유니버스 코덱스 열기
- `codex/index.html`을 브라우저에서 열거나 로컬 서버로 실행:
  ```bash
  python3 -m http.server 8765 --directory codex
  ```
- 데이터/아트 변경 후 재번들링: `python3 codex/build_codex.py`

### E. 전 계층 교차 QA 감사 스크립트 실행
```bash
python3 scripts/verify_project.py
```

---

## 4. 검증 현황 및 환경 경계 (Honest Verification Matrix)

| 영역 | 검증 방식 | 상태 |
|------|-----------|------|
| 세계관·마스터 JSON·i18n(506키)·엔딩 도달성 | `scripts/verify_project.py` | **검증 완료 (0 errors)** |
| AI 아트 12종 PNG 헤더·치수·3경로 SHA-256 미러 | `scripts/verify_project.py` | **검증 완료 (12/12 동일)** |
| `Soulbreach.Core` (`netstandard2.1`) | `dotnet build` & `CoreLogic.Tests` | **검증 완료 (경고 0 / 오류 0 / 46/46 PASS)** |
| LiveOps 백엔드 (`node:sqlite` + OpenAPI 3.1) | `npm run build` & `npm test` | **검증 완료 (0 errors / 9/9 PASS)** |
| Unity 정적 코드·셰이더·동기화 감사 | `scripts/verify_project.py` | **검증 완료 (0 violations)** |
| 유니버스 코덱스 UI 실렌더링·시뮬레이터 | 헤드리스 브라우저 QA (`codex/`) | **검증 완료** |
| Unity Editor 씬 Play Mode·URP 셰이더 컴파일·Android/iOS 빌드 | 원격 Linux VM 내 Unity/GPU 미설치 | **사용자 PC에서 `Halcyon9Bootstrapper` 실행 필요** |

---

*Built with GSD multi-agent parallel orchestration (`/gsd`, `/brainstorming`, `/gamedev-skills`, `/grill-me`).*
