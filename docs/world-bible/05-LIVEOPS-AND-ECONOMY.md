# SOULBREACH 2047 — 라이브옵스 및 공정 F2P 경제 (LiveOps & Fair-Play Economy)

SOULBREACH 2047은 **스토리 엔딩 및 전투 클리어에 과금 장벽이 없는 공정(Fair-Play) F2P**를 핵심 원칙으로 삼는다. 모든 확률·천장·분해·제작 수치와 일일 기그는 `data/liveops.json`을 단일 진실 공급원(Single Source of Truth)으로 삼아 클라이언트(CoreLogic)와 서버(SQLite 트랜잭션)가 동일하게 계산한다.

---

## 1. 재화 정의 (Currencies)

| 재화 ID | 명칭 (KR / EN) | 주요 획득처 | 용도 |
|---------|----------------|-------------|------|
| `credits` | 에디 (Eddies) | 메인/일일 기그, 적 처치, 탐험 | 사이버웨어 강화, 상점 소비, 치료제 구매 |
| `neural_keys` | 뉴럴 키 (Neural Keys) | 일일 기그, 시즌 패스 무료 트랙, 업적 | 시그널 추출(배너) 1회 = `1 Key`, 10회 = `10 Keys` |
| `chrome_shards` | 크롬 샤드 (Chrome Shards) | 중복 아이템 자동 분해, 일일 기그, 시즌 보상 | 원하는 아이템 **확정 제작(Deterministic Crafting)** |
| `season_xp` | 시즌 경험치 (Season XP) | 일일 기그, 스토리 진행, 전투 챌린지 | 시즌 01 패스 티어 해금 (`1,000 XP / Tier`) |

---

## 2. 시그널 추출(배너) 확률 및 천장 수학 (Exact Pity Math)

- **기본 확률 (Pull 1~64):**
  - `SSR (Mythic/Iconic)`: **0.8%** (`0.008`)
  - `SR (Rare/Military)`: **8.0%** (`0.080`)
  - `R (Standard/Street)`: **91.2%** (`0.912`)
- **소프트 피티 상승 구간 (Soft Pity Ramp: Pull 65~79):**
  - 공식: $P(\text{SSR}) = 0.008 + (\text{pullSinceLastSsr} - 64) \times 0.06$
  - 예: 65번째 뽑기 `6.8%`, 70번째 `36.8%`, 75번째 `66.8%`, 79번째 `90.8%`
- **하드 피티 보장 (Hard Pity):** 마지막 SSR 획득 후 **80번째 뽑기**는 **100% SSR 확정**.
- **SR 천장 보장 (SR Guarantee):** SR/SSR 없이 연속 9회가 지나면 **10번째 뽑기는 최소 SR 이상 확정**.

### 활성 배너 2종 (Launch Banners)
1. **`banner_soul_sync_01` — 소울싱크 시그널 (Soul-Sync Signal)**
   - 픽업 SSR: `cw_os_kagura_sovereign`, `cw_sande_zero_hour`, `sera_kang`, `captain_reyes`
   - 콘셉트: 스카이 스파이어·오르비스 고성능 군용 OS, 산데비스탄 및 질서 진영 파트너.
2. **`banner_blackwall_echo_01` — 블랙월 에코 (Blackwall Echo)**
   - 픽업 SSR: `cw_os_nyx_whisper`, `qh_blackwall_lance`, `zero_mori`, `qh_nyx_puppet`
   - 콘셉트: 데드 타이드 해저 서버 유산, 블랙월 공격 데몬 및 심연 진영 파트너.

---

## 3. 중복 분해 & 확정 제작 비용 (Zero-RNG Salvage & Crafting)

운에 기대지 않고 원하는 빌드를 완성할 수 있도록 모든 사이버웨어(18종)와 퀵핵 데몬(12종)에 동일한 **4:1 결정론적 제작 비율**을 적용한다.

| 희귀도 | 중복 분해 획득량 (`salvageValues`) | 확정 제작 비용 (`craftCosts`) | 비고 |
|--------|-----------------------------------|------------------------------|------|
| `R` | `15 Chrome Shards` | `60 Chrome Shards` | 중복 4개 분해 = 원하는 R 확정 제작 |
| `SR` | `60 Chrome Shards` | `240 Chrome Shards` | 중복 4개 분해 = 원하는 SR 확정 제작 |
| `SSR` | `240 Chrome Shards` | `960 Chrome Shards` | 중복 4개 분해 = 원하는 SSR 확정 제작 (일일 기그·시즌 누적 병행) |

---

## 4. 일일 픽서 기그 UTC 로테이션 (Daily Fixer Gigs)

- 매일 `00:00 UTC` 기준 결정론적 날짜 시드(`yyyy-MM-dd`)로 **3개의 일일 기그**가 자동 배치된다 (`sky_spire` 1건, `undermarket` 1건, `dead_tide` 1건).
- 총 **12종의 템플릿(구역별 4종)**이 순환하며, 유형은 `hack`, `bounty`, `escort`, `intel`, `courier` 5종, 난이도는 `1 ~ 5`로 구성된다.
- 보상 구성: `credits` (`Eddies`), `neuralKeys`, `chromeShards`, `seasonXp`.

---

## 5. 시즌 01: 고스트 프리퀀시 (`season_01_ghost_frequency`)

- **총 티어:** `30 Tiers` (`xpPerTier: 1,000`, 총 `30,000 XP`)
- **무료 트랙 (`freeReward`):** 모든 티어에 에디·뉴럴 키·크롬 샤드 제공. 10/20/30티어 마일스톤에서 대량 뉴럴 키 및 크롬 샤드 지급으로 무과금 유저도 시즌 내 확정 제작 가능.
- **옵션 패스 트랙 (`passReward`):** 추가 재화·한정 홀로그램 프레임/코스메틱 토큰 제공. **스토리 엔딩이나 전투 클리어 필수 요소는 일절 잠그지 않는다.**
