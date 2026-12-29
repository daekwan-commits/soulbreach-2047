# SOULBREACH 2047 — 구역 건축 및 수직 지리 (Districts & Vertical Architecture)

할시온-9(Halcyon-9)의 공간 설계는 **해발 +820m에서 해저 -120m까지 총 940미터의 수직 단면**을 하나의 연속된 생태계로 묶는다. 플레이어는 9:16 세로 화면에서 고개를 들 때마다 자신이 속한 계급의 고도를 체감한다.

```text
  +820m ═══ [SKY-SPIRE] Orbital Tether Crown   (#38BDF8 / #F5D08A)
            Executive Rings, Bio-Glass Atriums, Patrol Corridors
  +180m ───────────────────────────────────────────────────────────
  +179m ═══ [UNDERMARKET] Neon Rain Canyon     (#F43F5E / #22D3EE)
            Stacked Tin Towers, Black Bazaar, Civic Clinics, Skyway
    0m ═══════ ZERO ELEVATION LOCK (Sea Level) ════════════════════
   -1m ════ [DEAD TIDE] Submerged Server Ruin  (#A855F7 / #14B8A6)
            Flooded Metro, Sluice Gates, Blackwall Vaults (-120m)
```

---

## 1. 스카이 스파이어 (Sky-Spire) — `sky_spire`

- **키아트:** `keyart_sky_spire.png`
- **고도 범위:** `+180m` ~ `+820m`
- **날씨 / 시간 조명:** 고고도 성층권 박무 & 황금빛 일출 반사 (`Stratospheric Mist / Solar Glare`)
- **컬러 팔레트 (Hex):**
  - Primary Accent: `#38BDF8` (Ice Cyan Glass)
  - Secondary Accent: `#F5D08A` (Champagne Executive Gold)
  - Shadow Base: `#0F172A` (High-Altitude Slate)
- **지배 세력:** `orbis_kagura` (핵심 지배), `pacifica_watch` (치안·궤도 검문 위탁)
- **건축 어휘:** 곡면 탄소유리 아트리움, 초백색 자기부상 교각, 무소음 드론 도크, 정교한 공중 정원(산소 순환 돔). 빗방울은 상층 이온 차폐막에 막혀 흐릿한 무지개 안개로 흩어진다.

### 주요 랜드마크 (Landmarks)
1. **궤도 엘리베이터 앵커 크라운 (Orbital Anchor Crown, +820m):** 저궤도 정거장과 이어지는 티타늄 케이블 고정부. `ending_orbital_ascension`의 핵심 트리거.
2. **스파이어 랩 14 (Spire Lab 14, +540m):** 강세라 박사(`sera_kang`)의 극비 소울싱크 연구동. 유리 바닥 아래 구름이 흐른다.
3. **퍼시픽 워치 검문 데크 (Watch Command Deck, +310m):** 캡틴 레예스(`captain_reyes`)가 지휘하는 중력장 봉쇄 플랫폼.
4. **카구라 영생 로툰다 (Kagura Immortality Rotunda, +640m):** 골드 티어 시민들의 주간 엔그램 백업이 이뤄지는 대리석 홀.

### 순찰 적 유형 (Enemy Patrol Archetypes)
- **Aegis Heavy Enforcer (이지스 중장갑 경비병):** 고방어 실드, 느린 기동, `short_circuit` / `weakpoint_scan` 취약.
- **Kagura Optic Sniper (카구라 광학 저격수):** 고지대 난간 매복, 레이저 경고선 1.2초 후 관통 사격.
- **Watch Interdictor Drone (워치 차단 드론):** 3기 편대 호버링, 플레이어 RAM 재충전을 방해하는 EMP 펄스 방출.

### 호버바이크 스카이웨이 회랑 (Hoverbike Skyway Corridor)
- **루트 코드:** `SKYWAY-ALPHA-01` (`+240m → +610m` 나선형 고속 상승 회랑)
- **특징:** 무균 백색 자기부상 레일, 측풍 보정 오토파일럿 지원, 9:16 하단 한 손 터치 슬라이드로 추월/드리프트/드론 회피.

---

## 2. 언더마켓 (Undermarket) — `undermarket`

- **키아트:** `keyart_undermarket.png`
- **고도 범위:** `+0m` ~ `+179m`
- **날씨 / 시간 조명:** 지속성 산성 폭우 & 홀로그램 네온 반사 (`Acid Rain Noir`)
- **컬러 팔레트 (Hex):**
  - Primary Accent: `#F43F5E` (Neon Crimson)
  - Secondary Accent: `#22D3EE` (Wet Cyan Reflection)
  - Ambient Glow: `#F59E0B` (Amber Noodle Stall Steam)
  - Shadow Base: `#14101B` (Rain-Soaked Asphalt)
- **지배 세력:** `chrome_tigers` (상권·무기·밀수), `civic_front` (클리닉·상호부조·해적 방송국), `pacifica_watch` (외곽 순찰)
- **건축 어휘:** 컨테이너와 콘크리트 슬래브가 수직으로 용접된 고밀도 다층 아케이드, 노출된 고압 배관, 수천 개의 한글/영문/일문 홀로그램 간판이 시야를 겹겹이 가린다.

### 주요 랜드마크 (Landmarks)
1. **타이거 네온 아케이드 (Tiger Neon Arcade, +92m):** 진 태오(`boss_jin`)의 구역 본부. 지하 격투장과 크롬 개조 공방이 맞붙어 있다.
2. **닥터 보스 지하 클리닉 (Voss Back-Alley Clinic, +38m):** 닥터 보스(`doc_voss`)가 무보험 시민과 저항군을 치료하는 청록빛 무균 컨테이너 수술실.
3. **시빅 해적 송신탑 (Civic Pirate Relay Tower, +148m):** 라이라 첸(`lyra_chen`)이 관리하는 불법 메쉬 방송국. `ending_civic_liberation`의 물리적 허브.
4. **솔리스 브로커 라운지 (Solis Broker Lounge, +66m):** 마마 솔리스(`mama_solis`)의 비 온 뒤 차향 가득한 밀실 중개소.
5. **제로 엘리베이션 잠금 게이트 (Zero Elevation Lock, 0m):** 세 구역을 잇는 중앙 수직 허브. 3막 최후의 결전 무대.

### 순찰 적 유형 (Enemy Patrol Archetypes)
- **Chrome Tiger Blade-Runner (타이거 모노와이어 돌격수):** 고속 근접 대시, 패리(Parry) 타이밍 시 큰 경직 발생.
- **Street Scavenger Gunner (스트리트 스캐빈저 총수):** 폐기 샷건과 화염병 투척, 엄폐물 뒤에서 게릴라 사격.
- **Rogue Riot Mech (노후 진압 메크):** 중화기 탑재, 후면 냉각 코어 노출 시 치명타 배율 ×2.5.

### 호버바이크 스카이웨이 회랑 (Hoverbike Skyway Corridor)
- **루트 코드:** `SKYWAY-NEON-02` (`+12m → +155m` 수직 네온 협곡 슬라럼)
- **특징:** 김이 모락거리는 국수 노점 처마와 거대 홀로그램 간판 사이를 300km/h로 스치며 통과하는 9:16 고속 주행 구간.

---

## 3. 데드 타이드 (Dead Tide) — `dead_tide`

- **키아트:** `keyart_dead_tide.png`
- **고도 범위:** `-120m` ~ `-1m`
- **날씨 / 시간 조명:** 침수 해무, 젖은 수압 격벽 & 블랙월 발광 글리치 (`Submerged Abyss / Glitch Aurora`)
- **컬러 팔레트 (Hex):**
  - Primary Accent: `#A855F7` (Blackwall Violet Anomaly)
  - Secondary Accent: `#14B8A6` (Deep Tide Phosphor Teal)
  - Danger Signal: `#EF4444` (Quarantine Seal Red)
  - Shadow Base: `#07060F` (Trench Darkness)
- **지배 세력:** `blackwall_syndicate` (심층 서버 암거 지배), `pacifica_watch` (상부 수문 봉쇄선, 비공식 수색)
- **건축 어휘:** 2039년 대홍수 때 수몰된 구시가지 지하철 터널, 녹슨 방조제 수문, 수중 냉각탑처럼 변한 구형 양자 서버 랙. 공중에는 수천 가닥의 검은 광케이블이 해초처럼 늘어진다.

### 주요 랜드마크 (Landmarks)
1. **수몰 메트로 4호선 (Flooded Metro Line 4, -34m):** 무너진 에스컬레이터 아래로 형사 한도윤(`detective_han`)이 사건 증거를 숨긴 침수 대합실.
2. **북부 4호 수문 잔해 (North Sluice Gate 04, -58m):** 2039년 48만 명을 수몰시킨 고의 개방의 물리적 증거(폭파 볼트 흔적)가 남아 있는 강철 갑문.
3. **블랙월 볼트 0 (Blackwall Vault Zero, -108m):** 제로 모리(`zero_mori`)가 **닉스-0**와 직접 신경 접속하는 해저 극저온 서버 성소. `ending_blackwall_singularity`의 진원지.
4. **고스트 부표 중계소 (Ghost Buoy Relay, -18m):** 9.42GHz 유령 주파수가 상층 언더마켓으로 새어 나가는 틈새 해역.

### 순찰 적 유형 (Enemy Patrol Archetypes)
- **Blackwall Proxy Cultist (블랙월 프록시 광신도):** 반자율 AI 링크로 움직이며 사망 시 소규모 퀵핵 바이러스 확산.
- **Submerged Automaton (심해 유지보수 오토마톤):** 녹슨 중장갑 + 수압 방출 빔, 전기 계열 `short_circuit`에 극도로 취약.
- **Nyx-0 Phantom Echo (닉스-0 유령 에코):** 절반만 실체화된 글리치 개체. 물리 피해 저항 40%, `daemon_cascade` / `cyber_purge` 계열로 무력화 가능.

### 호버바이크 스카이웨이 회랑 (Hoverbike Skyway Corridor)
- **루트 코드:** `SKYWAY-ABYSS-03` (`-15m → -105m` 침수 투명 튜브 터널)
- **특징:** 깨진 강화유리 터널 너머로 검푸른 심해와 발광 블랙월 균열이 번쩍이며, 저시야 오디오 소나를 의지해 통과하는 호러-느와르 질주 루트.
