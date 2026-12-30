# SOULBREACH 2047 — 개인 아크 대본 및 신규 아트 연출 바이블 (Personal Arcs & Visual Staging)

본 문서는 마일스톤 2(Track C)에서 확장된 **8인 핵심 인물 × 3단계 플레이어블 홀로콤(Holo-Comms) 개인 아크(총 24개 분기 트리, 전체 36개)**의 선택지·체크·신뢰도/평판·배신 분기 구조와 **신규 생성 6종 AAA 키 아트(총 18종)**의 시각 연출 가이드를 정의한다.

> **엔딩 밸런스 안전 보장:** 신규 `dlg_arc_*` 트리들은 기존 12개 메인/피벗 대화 트리를 100% 그대로 보존한다. 각 아크의 갈등·배신 경고 분기는 아크 전용 플래그(`arc_*_rift`, `arc_*_strained` 등)만 부여하며, 3대 엔딩의 `forbiddenFlags`(`nyx_firewall_purged`, `orbital_lift_sabotaged`, `engram_vault_locked`)를 의도치 않게 발동하지 않도록 설계되었다.

---

## 1. 데이터 및 로컬라이제이션 총람 (Milestone 2 Snapshot)

- **`data/dialogues.json`**: 기존 12트리 + 신규 개인 아크 24트리 = **총 36트리**
- **`data/quests.json`**: `personalArcs[8].stages[3]` 전 구간에 `dialogueId` 필드 24개 1:1 매핑 완료
- **`data/i18n/ko.json` & `data/i18n/en.json`**: 기존 506키 + 신규 224키 = **총 730키 (한·영 100% 패리티)**
- **`assets/art/manifest.json`**: 기존 12종 + 신규 6종 = **총 18종 PNG** (`assets/art/`, `unity-project/Assets/Art/Generated/`, `codex/art/` 3경로 SHA-256 완전 미러링)

```mermaid
flowchart LR
    Q["quests.json<br/>personalArcs (8 × 3)"] -->|"dialogueId"| D["dialogues.json<br/>dlg_arc_*_s1..s3 (24 trees)"]
    D -->|"titleKey / textKey"| I["i18n/ko.json & en.json<br/>(730 keys, 100% parity)"]
    D -->|"arc_* flags"| F["Arc Conflict & Trust State<br/>(zero forbiddenFlags bleed)"]
    M["manifest.json<br/>(18 PNG assets)"] --> A1["boss_art (2)"]
    M --> A2["vehicle_art (1)"]
    M --> A3["skill_cutin (3)"]
```

---

## 2. 8인 개인 아크 3단계 대본 및 분기 매트릭스 (24 Trees)

### 2.1 강세라 박사 — `sera_kang` (`orbis_kagura` / `sky_spire`)
- **화법 / 테마:** 차갑고 정밀한 임상·학술 어투. 여동생 `강유나`와 죄책감이 건드려지면 문장이 짧아지고 숨을 고른다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 (`lifepath` / `stat`) | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|----------------------------------------|----------------------|-------------|
| `stage1` / `dlg_arc_sera_kang_s1` | 유리탑의 균열 / Crack in the Glass Tower | 4 | `c1a`: `[기업 감사관]` 이중 해시 대조<br>`c2a`: `[지능 >= 10]` 수동 오버라이드 역추적 (`n4` 진입) | `sera_kang` +10~+20 / 갈등 시 -10~-18<br>`orbis_kagura` +6 / 갈등 -6~-10 | `arc_sera_s1_done`, `arc_sera_s1_clean_hash`, `arc_sera_s1_override_found`, `sera_data_secured` |
| `stage2` / `dlg_arc_sera_kang_s2` | 유령 슬롯의 주인 / Owner of the Ghost Slot | 3 | `c1a`: `[기술 >= 11]` 슬롯 14-B(강유나) 부하 80% 차단<br>`c2b`: `[블랙월 다이버]` 에코 지문 차폐 | `sera_kang` +10~+28 / 냉담 -12<br>`civic_front` +6~+10 / `blackwall_syndicate` +5 | `arc_sera_s2_done`, `arc_sera_s2_comforted`, `arc_sera_s2_echo_shielded` |
| `stage3` / `dlg_arc_sera_kang_s3` | 백색 서명 / The White Signature | 3 (`n1`: **18s**) | `c1b`: `[냉정 >= 11]` 승천 코어·감사 원장 이중 서명<br>`c1c`: 서명 거부(갈등 분기 `n3`) | `sera_kang` +16~+26 / 균열 -18~-22<br>`orbis_kagura` +8~+10 / 균열 -12 | `arc_sera_s3_done`, `arc_sera_s3_covenant`, `arc_sera_s3_dual_seal`, `orbital_key_forged`, `arc_sera_s3_rift` |

- **배신 경고 (`n3`):** 스파이어 인명 피해를 방치한 채 블랙월을 강제 개방하거나 연구 데이터를 암시장에 매각할 경우, `captain_reyes`에게 추적 비콘을 넘긴다고 선언.

---

### 2.2 닥터 빅터 보스 — `doc_voss` (`civic_front` / `undermarket`)
- **화법 / 테마:** 산성비와 냉소적 블랙유머를 섞지만 무보험 환자 앞에서는 단호하고 따뜻하다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_doc_voss_s1` | 젖은 수술대 / Wet Operating Table | 3 | `c1a`: `[스트리트 픽서]` 위조 통관 스티커 무균 반입 | `doc_voss` +12~+24 / 손실 -6<br>`civic_front` +6~+13 / `chrome_tigers` +4 | `arc_voss_s1_done`, `arc_voss_s1_sterile_route`, `arc_voss_s1_short_supply` |
| `stage2` / `dlg_arc_doc_voss_s2` | 구시가지 차트 / Old-Quarter Chart | 3 | `c1a`: `[기술 >= 10]` 왼팔 크롬 보조기 내 오르비스 의료 해독 키 추출 (612명 희생자 차트) | `doc_voss` +14~+24 / 불신 -14<br>`civic_front` +5~+8 / 매각 시 -8 | `arc_voss_s2_done`, `arc_voss_s2_key_unlocked`, `arc_voss_s2_confided`, `arc_voss_s2_mistrust` |
| `stage3` / `dlg_arc_doc_voss_s3` | 무보험의 기적 / Miracle for the Uninsured | 3 | `c1b`: `[신체 >= 10]` 추적 차단 코일 수동 접지 및 14개 구역 무료 메쉬 가동 | `doc_voss` +18~+28 / 중단 -12<br>`civic_front` +12~+14 / 중단 -8 | `arc_voss_s3_done`, `arc_voss_s3_open_mesh`, `arc_voss_s3_shielded_mesh`, `arc_voss_s3_paused` |

- **배신 경고 (`n3`):** 시민 무료 신경 치료 금고를 잠가(`engram_vault_locked` 계통 선택) 접근권을 차단하면 수술실 셔터를 영구 봉쇄한다고 경고.

---

### 2.3 제로 모리 — `zero_mori` (`blackwall_syndicate` / `dead_tide`)
- **화법 / 테마:** 낮고 리드미컬한 철학적 독백. `우리`, `파동`, `해수면 아래의 목소리` 은유 사용.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_zero_mori_s1` | 심해의 노크 / Knock from the Deep | 3 | `c1a`: `[블랙월 다이버]` 고스트 부표 무손실 공진 링크 | `zero_mori` +10~+24 / 경계 -10<br>`blackwall_syndicate` +6~+10 / -6 | `arc_zero_s1_done`, `arc_zero_s1_harmonic_sync`, `arc_zero_s1_dampened` |
| `stage2` / `dlg_arc_zero_mori_s2` | 41만 개의 자장가 / Lullaby of 410,000 | 3 | `c1a`: `[지능 >= 11]` 우측 측두부(38% 영구 동기화) 과부하 열 배출 | `zero_mori` +14~+28 / 차단 요구 -14<br>`blackwall_syndicate` +8~+12 / -8 | `arc_zero_s2_done`, `arc_zero_s2_shared_pulse`, `nyx_handshake_complete` |
| `stage3` / `dlg_arc_zero_mori_s3` | 경계선 붕괴 / Breaking the Seam | 3 (`n1`: **18s**) | `c1b`: `[기술 >= 12]` 해수면 0m 브리지 위상 댐퍼 직조 | `zero_mori` +18~+28 / 균열 -18~-22<br>`blackwall_syndicate` +12~+14 / -14 | `arc_zero_s3_done`, `arc_zero_s3_coexist_protocol`, `arc_zero_s3_damper_built`, `arc_zero_s3_rift` |

- **배신 경고 (`n3`):** `nyx_0` 핵심 루트를 소각하려 들 경우 적대적 블랙월 암살 프록시로 돌변해 탈출 터널을 봉쇄한다고 통보.

---

### 2.4 캡틴 마르코 레예스 — `captain_reyes` (`pacifica_watch` / `sky_spire`)
- **화법 / 테마:** 절제된 군인식 보고체. 감정 대신 사상자 수와 작전 허용 오차로 말한다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_captain_reyes_s1` | 검문선의 균열 / Fracture at the Checkpoint | 3 | `c1a`: `[반사신경 >= 10]` 이탈 드론 3기 근접 EMP 온전 포획 | `captain_reyes` +12~+22 / 은닉 -12<br>`pacifica_watch` +8~+10 / -8 | `arc_reyes_s1_done`, `arc_reyes_s1_clean_log`, `reyes_protocol_signed` |
| `stage2` / `dlg_arc_captain_reyes_s2` | 2039년의 사본 / Copy from 2039 | 3 | `c1a`: `[기업 감사관]` 침묵 명령서 강압 서명 타임스탬프 입증 | `captain_reyes` +12~+24 / 추궁 -10<br>`pacifica_watch` +6~+8 / `detective_han` +6~+8 | `arc_reyes_s2_done`, `arc_reyes_s2_confessed`, `arc_reyes_s2_confronted` |
| `stage3` / `dlg_arc_captain_reyes_s3` | 최후의 방어선 / Final Perimeter | 3 (`n1`: **15s**) | `c1b`: `[냉정 >= 11]` 이사회 계엄령 부적법 기각 및 대피 엄호 | `captain_reyes` +18~+28 / 균열 -18~-22<br>`pacifica_watch` +12~+14 / -14 | `arc_reyes_s3_done`, `arc_reyes_s3_evac_priority`, `arc_reyes_s3_mutiny_clean`, `orbital_key_forged`, `arc_reyes_s3_rift` |

- **배신 경고 (`n3`):** 궤도 엘리베이터 민간 대피 통로를 파괴할 경우 전 구역 수배령 및 최정예 요격대를 투입한다고 못 박는다.

---

### 2.5 라이라 첸 — `lyra_chen` (`civic_front` / `undermarket`)
- **화법 / 테마:** 재빠르고 생동감 넘치는 스트리트 슬랭과 풍자. 오프닝 첼로 선율이 2039년 부친의 음성 암호임을 고백.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_lyra_chen_s1` | 전파 간섭 / Static Interference | 3 | `c1a`: `[스트리트 픽서]` 네온 간판 배선함 기생 안테나 설치 | `lyra_chen` +12~+26 / 위축 -8<br>`civic_front` +8~+10 / -4 | `arc_lyra_s1_done`, `arc_lyra_s1_rooftop_boost`, `arc_lyra_s1_live_test` |
| `stage2` / `dlg_arc_lyra_chen_s2` | 해적 타워의 불꽃 / Spark on the Pirate Tower | 3 | `c1a`: `[지능 >= 10]` 첼로 배음 속 위상 키 추출·송신탑 암호 강화 | `lyra_chen` +16~+28 / 삭제 -12<br>`civic_front` +10~+12 | `arc_lyra_s2_done`, `arc_lyra_s2_cipher_decoded`, `civic_relay_armed` |
| `stage3` / `dlg_arc_lyra_chen_s3` | 빗속의 목소리 / Voice in the Rain | 3 (`n1`: **16s**) | `c1b`: `[반사신경 >= 11]` 디코이 주파수로 방해 드론 락온 교란 | `lyra_chen` +18~+28 / 균열 -18~-22<br>`civic_front` +14~+16 / -14 | `arc_lyra_s3_done`, `arc_lyra_s3_citywide_live`, `arc_lyra_s3_unbroken_stream`, `arc_lyra_s3_rift` |

- **배신 경고 (`n3`):** 오픈소스 릴레이를 오르비스 금고에 넘길 경우 플레이어 얼굴을 배신자 1순위로 24시간 전 도시에 생방송 지명수배한다.

---

### 2.6 진 태오 (보스 진) — `boss_jin` (`chrome_tigers` / `undermarket`)
- **화법 / 테마:** 무겁고 짧은 저음. `거리의 룰`과 `빚`으로 말하며 카구라 실험작 모노와이어 코어 발작을 감춘다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_boss_jin_s1` | 네온 아케이드의 예의 / Arcade Etiquette | 3 | `c1a`: `[신체 >= 10]` 최소 유혈 제압<br>`c1b`: `[거리 평판 >= 10]` 진 태오 이름 본보기 | `boss_jin` +16~+24 / 워치 언급 -12<br>`chrome_tigers` +10~+12 / -10 | `arc_jin_s1_done`, `arc_jin_s1_iron_mercy`, `arc_jin_s1_street_example` |
| `stage2` / `dlg_arc_boss_jin_s2` | 강철의 가격 / Price of Steel | 3 | `c1a`: `[스트리트 픽서]` 시빅 공동 방어선 협상 및 무기고 개방 | `boss_jin` +16~+26 / 냉소 -10<br>`chrome_tigers` +12~+14 / `civic_front` +8 | `arc_jin_s2_done`, `arc_jin_s2_shared_arms`, `tiger_armory_opened` |
| `stage3` / `dlg_arc_boss_jin_s3` | 과부하의 밤 / Night of Overload | 3 (`n1`: **15s**) | `c1a`: `[신체 >= 11]` 물리 제압 + 냉각 핀<br>`c1b`: `[기술 >= 11]` 원격 모터 우회 | `boss_jin` +20~+30 / 균열 -18~-22<br>`chrome_tigers` +14~+16 / -12 | `arc_jin_s3_done`, `arc_jin_s3_core_calmed`, `arc_jin_s3_remote_saved`, `arc_jin_s3_rift` |

- **배신 경고 (`n3`):** 마마 솔리스를 배신하거나 타이거즈의 이름을 진흙에 처박으면 과부하 모노와이어 추적조가 플레이어를 먼저 찾는다.

---

### 2.7 엘레나 "마마" 솔리스 — `mama_solis` (`chrome_tigers` / `undermarket`)
- **화법 / 테마:** 우아하고 다정한 호칭(`아가` / `darling`) 속에 서늘한 외교 계산과 경고를 숨긴다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_mama_solis_s1` | 통행료 / The Toll | 3 | `c1a`: `[스트리트 픽서]` 스파이어 화물 일정표 등가교환 | `mama_solis` +12~+24 / 협박 -14<br>`chrome_tigers` +8~+10 / -8 | `arc_solis_s1_done`, `arc_solis_s1_clean_slate`, `solis_debt_cleared` |
| `stage2` / `dlg_arc_mama_solis_s2` | 삼중 채널 / Triple Channel | 3 | `c1a`: `[냉정 >= 11]` 누출자를 역정보 파이프로 무소음 전환 | `mama_solis` +14~+26 / 폭로 주장 -14<br>`chrome_tigers` +8~+10 / -8 | `arc_solis_s2_done`, `arc_solis_s2_leak_turned`, `arc_solis_s2_leak_silenced` |
| `stage3` / `dlg_arc_mama_solis_s3` | 균형의 값 / Cost of Balance | 3 | `c1b`: `[기업 감사관]` 비상 통관 코드로 인도 물자 위장 | `mama_solis` +20~+28 / 균열 -20~-24<br>`chrome_tigers` +8~+10 / `civic_front` +6~+10 | `arc_solis_s3_done`, `arc_solis_s3_balanced_ledger`, `arc_solis_s3_relief_cover`, `arc_solis_s3_rift` |

- **배신 경고 (`n3`):** 이중 장부를 퍼시픽 워치에 넘길 경우 모든 암시장 할인과 안전 가옥 출입 권한이 즉시 영구 말소된다.

---

### 2.8 형사 한도윤 — `detective_han` (`pacifica_watch` / `dead_tide`)
- **화법 / 테마:** 담배 연기 젖은 하드보일드 수사관 어조. 질문엔 질문으로 답하며 오직 물증과 해시만 믿는다.

| 단계 / ID | 제목 (KR / EN) | 노드 | 주요 분기 & 체크 | 신뢰도·평판 핵심 변동 | 주요 플래그 |
|-----------|----------------|------|------------------|----------------------|-------------|
| `stage1` / `dlg_arc_detective_han_s1` | 침수된 대합실 / Submerged Concourse | 3 | `c1a`: `[기술 >= 10]` 오토마톤 IFF 우회 및 무손실 봉인 인양 | `detective_han` +12~+24 / 무단 개봉 -6<br>`civic_front` +6~+8 | `arc_han_s1_done`, `arc_han_s1_sealed_box`, `arc_han_s1_retrieved` |
| `stage2` / `dlg_arc_detective_han_s2` | 북부 4호 수문의 볼트 / Bolts of Gate 04 | 3 | `c1a`: `[지능 >= 11]` 기밀 삭제 시각과 오르비스 결재 해시 교차 복원 | `detective_han` +16~+26 / 의문 -4<br>`civic_front` +10~+12 / `lyra_chen` +8 | `arc_han_s2_done`, `arc_han_s2_warning_restored`, `han_dossier_verified` |
| `stage3` / `dlg_arc_detective_han_s3` | 법정 없는 기소 / Verdict in the Rain | 3 | `c1b`: `[블랙월 다이버]` 라이라·레예스 양측 암호 미러 동시 분산 (`c1a` 라이라 / `c1c` 레예스) | `detective_han` +8~+28 / 균열 -20~-24<br>`civic_front` +10~+14 / `pacifica_watch` +6~+10 | `arc_han_s3_done`, `arc_han_s3_dual_copy`, `arc_han_s3_to_lyra`, `arc_han_s3_to_reyes`, `arc_han_s3_rift` |

- **배신 경고 (`n3`):** 2039년 수문 살인 파일을 폐기하거나 오르비스에 매각하면 영구 잠적해 진상 증언을 거부한다.

---

## 3. 신규 6종 아트 에셋 시각 연출 및 스테이징 가이드

모든 에셋은 텍스트·워터마크·UI 프레임이 없는 페인터리 AAA 네오누아르 사이버펑크 2047 톤으로 통일되었으며, 아래 3개 경로에 동일 SHA-256으로 배치되어 있다:
- `assets/art/<filename>`
- `unity-project/Assets/Art/Generated/<filename>`
- `codex/art/<filename>`

| Asset ID / 파일명 | 카테고리 / `entityId` | 규격 / 비율 | 용량 / SHA-256 (앞 12자리) |
|-------------------|-----------------------|-------------|-----------------------------|
| `boss_nyx_avatar` (`boss_nyx_avatar.png`) | `boss_art` / `nyx_0` | `1024×1024` (`1:1`) | `1,605,381 B` / `11b7fec64b8e` |
| `enemy_orbital_enforcer` (`enemy_orbital_enforcer.png`) | `boss_art` / `orbital_enforcer` | `1024×1024` (`1:1`) | `1,729,611 B` / `dea993f06081` |
| `vehicle_kuro_hoverbike` (`vehicle_kuro_hoverbike.png`) | `vehicle_art` / `kuro_x9` | `1344×756` (`16:9`) | `1,708,375 B` / `ae91c1b2930b` |
| `cutin_neural_purge` (`cutin_neural_purge.png`) | `skill_cutin` / `neural_purge` | `1344×756` (`16:9`) | `1,630,866 B` / `bacf89918f8e` |
| `cutin_daemon_cascade` (`cutin_daemon_cascade.png`) | `skill_cutin` / `daemon_cascade` | `1344×756` (`16:9`) | `1,714,475 B` / `31b8c6bdab52` |
| `cutin_monowire_sweep` (`cutin_monowire_sweep.png`) | `skill_cutin` / `monowire_sweep` | `1344×756` (`16:9`) | `1,713,358 B` / `c6634ed47724` |

### 3.1 보스 & 정예 적 시각 연출 (`boss_art`)
1. **닉스-0 아바타 (`Nyx-0 Avatar` — `boss_nyx_avatar.png`)**
   - **무대:** 데드 타이드 해저 `-108m` 블랙월 볼트 0의 침수 디지털 대성당.
   - **조형/팔레트:** 갈라진 흑요석(Obsidian) 유리 파편과 크림슨-시안 홀로그램 기하 신성(Deity) 마스크. 공중에 매달린 수액 광섬유 케이블이 물결 위 네온 파문과 연결된다.
   - **연출 큐:** Phase 2 전환 시 배경 조명을 `6500K` 시안에서 크림슨 점멸로 전환하고, `9.42GHz` 저주파 웅성거림과 함께 수면 반사 셰이더의 리플 빈도를 2배로 가속한다.
2. **오르비스-카구라 궤도 집행 메크 (`Orbis-Kagura Orbital Enforcer` — `enemy_orbital_enforcer.png`)**
   - **무대:** 스카이 스파이어 고고도(`+540m~+820m`) 폭우 맞은 마천루 옥상 헬리패드.
   - **조형/팔레트:** 무광 플래티넘 화이트 세라믹 장갑판 + 어두운 카본-티타늄 유압 관절 + 아이스-시안 광학 바이저 + 어깨·전완 트윈 콤팩트 레일캐논.
   - **연출 큐:** 레일캐논 충전 전 `1.0s` 동안 배기 증기 및 시안 아크 스파크 텔래그래프를 발생시켜 패리/EMP 퀵핵(`qh_short_circuit`) 타이밍을 시각적으로 명확히 지시한다.

### 3.2 스카이웨이 이동수단 쇼케이스 (`vehicle_art`)
3. **KURO-X9 호버바이크 (`KURO-X9` — `vehicle_kuro_hoverbike.png`)**
   - **무대:** 언더마켓 `SKYWAY-NEON-02` 야간 고가도로(산성 폭우 + 젖은 아스팔트 미러 반사).
   - **조형/팔레트:** 저중심 매트 옵시디언 차체, 마젠타-시안 리펄서 터빈 링, 강렬한 크림슨 테일 라이트 트레일 및 그레이트 배기 수증기.
   - **연출 큐:** 급커브 드리프트 구간에서 휠리스 호버 스파크와 수막 비산을 강조하고, 부스트 시 FOV를 `65° → 82°`로 확장해 `300km/h+` 체감 속도를 부여한다.

### 3.3 파트너 궁극 스킬 컷인 연출 3종 (`skill_cutin`)
모두 기존 캐릭터 포트레이트(`npc_01`, `npc_03`, `npc_06`)를 레퍼런스로 제작해 얼굴·의상·임플란트 일관성을 100% 유지하였다.

1. **강세라 박사 — `Neural Purge` (신경 정화 / `cutin_neural_purge.png`)**
   - **시각 기조:** 플래티넘 실험 가운 & 시안 안면 임플란트 + 거대한 아이스-시안 육각형 방화벽 쉴드가 크림슨 글리치 파편을 산산조각 냄.
   - **컷인 타이밍:** `0.00s` 암전 스냅 → `0.15s` 대각 스피드라인 슬라이드 인 → `0.45s` 방화벽 균열 임팩트 프레임(0.06s 히트스톱) → `0.85s` 전장 복귀 & 오염도 `-35%` 청록 펄스.
2. **제로 모리 — `Daemon Cascade` (데몬 캐스케이드 / `cutin_daemon_cascade.png`)**
   - **시각 기조:** 바이저 크라운 & 매트 블랙 레인 슈라우드 + 폭우 속에서 네온 틸·크림슨 신경 번개 사슬이 공중 보안 드론 3기를 관통 폭발시킴.
   - **컷인 타이밍:** 전경 드론 폭발 플레어와 번개 아크 플래시를 2연속 스트로브로 겹쳐 적 3인 연쇄 과부하 & `RAM +2` 회복 SFX를 강조한다.
3. **진 태오 (보스 진) — `Monowire Sweep` (모노와이어 일섬 / `cutin_monowire_sweep.png`)**
   - **시각 기조:** 무테 안경·금장 칼라 아머·더블 브레스티드 코트 + 빗속 언더마켓 골목을 가로지르는 백열 골드-앰버 열선 모노와이어 동심원 궤적과 불꽃 비산.
   - **컷인 타이밍:** 360도 참격 궤적 2프레임 슬로모션 후 고채도 앰버 컷아웃 플래시로 광역 출혈·치명타 판정을 각인한다.
