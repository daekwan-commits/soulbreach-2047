# SOULBREACH 2047 — 메인 스토리 3막 및 멀티 엔딩 (Main Story & Consequences)

## 1. 3종 라이프패스 프롤로그 (Lifepath Prologues)

| 라이프패스 ID | 명칭 (KR / EN) | 시작 위치 | 고유 강점 & 초기 보상 | 전용 대화 체크 태그 |
|---------------|----------------|-----------|----------------------|---------------------|
| `corpo_auditor` | 기업 감사관 (Corpo Auditor) | `sky_spire` | 오르비스 감사 키 소유, `+1500 Eddies`, `+10 orbis_kagura`, 기본 `cw_opt_kiro_lite` | `[기업 감사관]` |
| `street_fixer` | 스트리트 픽서 (Street Fixer) | `undermarket` | 암시장 신용 네트워크, `+1200 Eddies`, `+12 chrome_tigers`, `+8 civic_front`, 기본 `cw_sande_reflex_chip` | `[스트리트 픽서]` |
| `blackwall_diver` | 블랙월 다이버 (Blackwall Diver) | `dead_tide` | 심해 프로토콜 내성, `+1000 Eddies`, `+14 blackwall_syndicate`, 기본 `qh_ping_ghost` | `[블랙월 다이버]` |

---

## 2. 메인 스토리 3막 구성 (3-Act Narrative Spine)

### 제1막 — 유령 신호 (`act_1_ghost_signal` / Act I: Ghost Signal)
- **무대:** `sky_spire` ↔ `undermarket`
- **핵심 인물:** `sera_kang`, `captain_reyes`, `mama_solis`
- **줄거리:** 정체불명의 9.42GHz **고스트 시그널**이 주인공의 신경칩을 관통한다. 스파이어 랩 14에서 내부 고발을 시도하던 **강세라 박사**는 주인공에게 소울싱크의 참혹한 원천 기록을 넘기려 하고, **캡틴 레예스**는 이 위험 신호를 격리하려 검문을 조인다. 주인공은 **마마 솔리스**의 중개로 언더마켓으로 내려가 신호의 발신지가 해저 -108m **데드 타이드**임을 해독한다.
- **핵심 플래그:** `act1_signal_decoded`, `sera_data_secured`, `reyes_protocol_signed`, `solis_debt_cleared`

### 제2막 — 부서진 엔그램 (`act_2_fractured_engram` / Act II: Fractured Engram)
- **무대:** `undermarket` ↔ `dead_tide` ↔ `sky_spire`
- **핵심 인물:** `doc_voss`, `lyra_chen`, `boss_jin`, `detective_han`, `zero_mori`
- **줄거리:** 고스트 시그널은 단순한 해킹이 아니라 2039년 대홍수 희생자 41만 명의 **집합 엔그램(닉스-0)**과 강세라의 압축 코어가 공명하는 현상이었다. 플레이어는 **닥터 보스**에게 신경 손상을 진단받고, **라이라 첸**의 해적 송신탑·**진 태오**의 무장 창고·**한도윤 형사**의 수몰 살인 수사 파일·**제로 모리**의 블랙월 심층 다이브 사이에서 동맹과 배신을 선택한다. 이 선택들이 제3막의 모든 엔딩 조건을 결정한다.
- **핵심 플래그:** `civic_relay_armed`, `tiger_armory_opened`, `han_dossier_verified`, `nyx_handshake_complete`, `orbital_key_forged`, 금지 플래그(`nyx_firewall_purged`, `orbital_lift_sabotaged`, `engram_vault_locked`)

### 제3막 — 해수면 0m (`act_3_zero_elevation` / Act III: Zero Elevation)
- **무대:** `sky_spire` / `undermarket` / `dead_tide` 교차점 (**Zero Elevation Lock, 0m**)
- **핵심 인물:** 전원 집결 (이전 선택에 따라 적대/협력 분기)
- **줄거리:** 할시온-9의 궤도 엘리베이터 케이블, 시민 메쉬 방송국, 해저 블랙월 심층 파이프가 모두 만나는 **제로 엘리베이션 락(0m)**에서 최후의 결전이 벌어진다. 폭풍과 붉은 사이렌 속에서 주인공은 할시온-9의 영생 기술과 41만 유령의 운명을 단 한 번의 프로토콜 명령으로 확정한다.
- **핵심 플래그:** `ending_path_ascension`, `ending_path_singularity`, `ending_path_liberation`

---

## 3. 서사 인과관계 다이어그램 (Consequence Web)

```mermaid
flowchart TD
    P["Lifepath Prologue (3종)"] --> A1["Act I: Ghost Signal"]
    A1 --> F_SERA["sera_data_secured"]
    A1 --> F_REYES["reyes_protocol_signed"]
    A1 --> F_SOLIS["solis_debt_cleared"]

    F_SERA --> A2["Act II: Fractured Engram"]
    F_REYES --> A2
    F_SOLIS --> A2

    A2 --> B_ORB["Orbital Cipher Choice"]
    A2 --> B_NYX["Blackwall Tether Choice"]
    A2 --> B_CIV["Civic Relay & Dossier"]

    B_ORB -->|"Accept Cipher"| F_OK["orbital_key_forged"]
    B_ORB -->|"Sabotage Tether"| F_OSAB["orbital_lift_sabotaged"]

    B_NYX -->|"Accept Handshake"| F_NYX["nyx_handshake_complete"]
    B_NYX -->|"Purge Root"| F_NPURGE["nyx_firewall_purged"]

    B_CIV -->|"Arm Relay + Verify File"| F_CIV["civic_relay_armed + han_dossier_verified"]
    B_CIV -->|"Lock Vault"| F_LOCK["engram_vault_locked"]

    F_OK --> A3["Act III: Zero Elevation Lock (0m)"]
    F_NYX --> A3
    F_CIV --> A3

    A3 -->|"Ignite Ascension"| E1["ending_orbital_ascension"]
    A3 -->|"Drop Blackwall"| E2["ending_blackwall_singularity"]
    A3 -->|"Open-Source Broadcast"| E3["ending_civic_liberation"]
```

---

## 4. 3대 엔딩 해금 조건 (Exact Unlock Predicates)

| 엔딩 ID (우선순위) | 필수 플래그 (`requiredFlags`) | 금지 플래그 (`forbiddenFlags`) | 최소 세력 평판 (`minFactionRep`) | 최소 인물 신뢰 (`minNpcTrust`) |
|--------------------|-------------------------------|--------------------------------|----------------------------------|-------------------------------|
| **`ending_blackwall_singularity`** (100) | `nyx_handshake_complete`, `ending_path_singularity` | `nyx_firewall_purged` | `blackwall_syndicate >= 25` | `zero_mori >= 35` |
| **`ending_orbital_ascension`** (90) | `orbital_key_forged`, `sera_data_secured`, `ending_path_ascension` | `orbital_lift_sabotaged` | `orbis_kagura >= 20`, `pacifica_watch >= 15` | `sera_kang >= 30`, `captain_reyes >= 20` |
| **`ending_civic_liberation`** (80) | `civic_relay_armed`, `han_dossier_verified`, `ending_path_liberation` | `engram_vault_locked` | `civic_front >= 25`, `chrome_tigers >= 15` | `lyra_chen >= 30`, `doc_voss >= 25` |

> **검증 보장:** 모든 필수 플래그, 금지 회피 루트, 세력 평판, NPC 신뢰도는 `data/dialogues.json`의 실제 12개 홀로콤 대화 트리 선택지만으로 (추가 노가다 없이) 100% 도달 가능하도록 설계·자동 검증되어 있다.
