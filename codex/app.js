(() => {
  "use strict";

  const DATA = window.SOULBREACH_DATA;
  if (!DATA) {
    const m = document.getElementById("mount-world");
    if (m) m.textContent = "Failed to load SOULBREACH_DATA bundle.";
    return;
  }

  /* ========================================================================
     1. Security & Formatting Helpers
     ======================================================================== */
  const ESC_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function esc(val) {
    return String(val ?? "").replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  }

  function safeHex(val, fallback = "#00F0FF") {
    return typeof val === "string" && /^#[0-9a-fA-F]{3,8}$/.test(val) ? val : fallback;
  }

  function artSrc(filename) {
    if (DATA.art && typeof DATA.art[filename] === "string") {
      return DATA.art[filename];
    }
    return "./art/" + encodeURIComponent(String(filename || ""));
  }

  function fmtInt(n) {
    return Number(n || 0).toLocaleString(state.lang === "ko" ? "ko-KR" : "en-US");
  }

  function fmtPct(ratio, digits = 1) {
    return (Number(ratio || 0) * 100).toFixed(digits) + "%";
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* ========================================================================
     2. Bilingual UI Chrome & Canonical Enum Labels (KR / EN)
     ======================================================================== */
  const UI = {
    ko: {
      skip: "본문으로 건너뛰기",
      subtitle: "할시온-9 // Neural-OS Codex v1.0",
      footer: "SOULBREACH 2047 // 할시온-9 Wave 1 코덱스 아카이브",
      tab_world: "WORLD",
      tab_cast: "CAST",
      tab_net: "NET",
      tab_loadout: "LOADOUT",
      tab_liveops: "LIVEOPS",
      world_kicker: "SECTOR 00 // VERTICAL ARCHIVE",
      world_stats_districts: "구역",
      world_stats_factions: "세력",
      world_stats_cast: "군상극 인물",
      world_stats_dialogues: "분기 통신",
      world_stats_gear: "사이버웨어·퀵핵",
      world_stats_events: "연대기 기록",
      tower_head_code: "ELEVATION AXIS // +820m TO -120m",
      tower_head_title: "수직 계층 구역 탐색기",
      tower_head_desc: "성층권 스카이 스파이어부터 해수면 0m 언더마켓, 수몰된 데드 타이드까지 3대 구역을 클릭해 랜드마크·적 유형·호버바이크 회랑을 확인하세요.",
      tower_rail_top: "성층권 +820m",
      tower_rail_bot: "심해 해구 -120m",
      zero_lock: "해수면 0m // ZERO ELEVATION LOCK",
      landmarks: "핵심 랜드마크",
      enemies: "위협 적 유형",
      weakness: "약점",
      threat: "위협도",
      skyway_label: "호버바이크 스카이웨이 회랑",
      speed_limit: "제한 속도",
      palette: "환경 팔레트",
      factions_code: "POLITICS // TERRITORY BALANCE",
      factions_title: "5대 세력 판도 및 평판 체계",
      factions_desc: "할시온-9 지배율 합계 100% — 세력별 동맹·적대 관계와 평판 등급별 상점 가격 보정을 확인합니다.",
      allies: "동맹",
      rivals: "적대",
      none: "없음",
      price_mod: "상점 배율",
      home_district: "거점",
      timeline_code: "CHRONOLOGY // 2026–2047",
      timeline_title: "할시온-9 연대기 (10개 사건)",
      timeline_desc: "대홍수(2039)와 고스트 시그널(2046)을 거쳐 2047년 현재에 이르기까지의 핵심 역사.",
      era_all: "전체 시대",
      atlas_code: "MEDIA ATLAS // 2×2 HOLOGRAM",
      atlas_title: "인게임 네온 홀로그램 아틀라스",
      atlas_desc: "실제 렌더링된 billboard_holo_pack.png 텍스처 아틀라스와 구역별 4분할 사인 프리뷰입니다.",
      atlas_full: "원본 아틀라스 (16:9)",
      cast_code: "DOSSIER // 8-CHARACTER ENSEMBLE",
      cast_title: "8인 군상극 인물 도감",
      cast_desc: "초상화를 클릭하면 기밀 스포일러, 파트너 스킬, 3단계 개인 퀘스트 아크, 관계망을 열 수 있습니다.",
      filter_all: "전체",
      rarity_all: "전체 등급",
      open_dossier: "기밀 열람",
      rel_web_code: "TOPOLOGY // RELATIONSHIP CHORD",
      rel_web_title: "8인 관계망 인터랙티브 맵",
      rel_web_desc: "녹색·시안은 우호/협력, 적색은 적대/갈등을 뜻합니다. 노드를 클릭하면 해당 인물의 파일로 이동합니다.",
      secret_locked: "[암호화됨 // 기밀 해제 필요]",
      reveal_secret: "기밀 해제",
      hide_secret: "다시 암호화",
      partner_skill: "파트너 어시스트 스킬",
      personal_arc: "3단계 개인 퀘스트 아크",
      relationships: "연결된 인물 (클릭 시 이동)",
      power_label: "위력",
      type_label: "유형",
      net_code: "HOLO-COMMS // CONSEQUENCE WEB",
      net_title: "홀로-컴즈 통신 & 멀티 엔딩 시뮬레이터",
      net_desc: "12개의 실제 분기 대화를 직접 플레이하고, 라이프패스/능력치 체크·플래그·세력 평판·인물 신뢰도가 3대 엔딩에 미치는 영향을 실시간으로 검증하세요.",
      lifepath_label: "라이프패스 선택 (초기 평판 적용)",
      apply_lifepath: "초기화 적용",
      stats_label: "테스트 능력치 (DC 판정용)",
      calls_label: "통신 채널 목록 (12개 분기 트리)",
      completed: "완료",
      timed_label: "제한 시간 결정",
      pause_timer: "일시정지",
      resume_timer: "재개",
      restart_call: "통신 재시작",
      reset_narrative: "서사 상태 초기화",
      call_ended: "통신이 종료되었습니다. 다른 채널을 선택하거나 우측 엔딩 평가기를 확인하세요.",
      check_pass: "통과",
      check_fail: "미달",
      force_unlock_note: "시뮬레이터 테스트를 위해 조건 미달 선택지도 클릭 가능하지만 경고 태그가 표시됩니다.",
      endings_title: "3대 엔딩 실시간 평가기",
      ending_resolved: "현재 확정 엔딩",
      ending_eligible: "달성 가능",
      ending_blocked: "금지 플래그 위반",
      ending_locked: "조건 미달",
      ending_fallback: "안전 폴백 적용됨 (조건 충족 엔딩 없음 → 시민 해방 기본 반환)",
      req_flags: "필수 플래그",
      forbid_flags: "금지 플래그",
      req_rep: "최소 세력 평판",
      req_trust: "최소 인물 신뢰도",
      show_epilogue: "에필로그 미리보기",
      hide_epilogue: "에필로그 닫기",
      flag_board_title: "서사 플래그 보드 (15종 · 수동 토글 가능)",
      rep_title: "세력 평판 (-100 ~ +100)",
      trust_title: "인물 신뢰도 (0 ~ 100)",
      acts_title: "메인 3막 아크 진행도",
      loadout_code: "CYBERWARE & DAEMON LAB",
      loadout_title: "사이버웨어 & 퀵핵 로드아웃 랩",
      loadout_desc: "4개의 사이버웨어 슬롯과 3개의 퀵핵 슬롯에 장비를 장착해 실시간 스탯·RAM 소모·블랙월 침식 위험도를 계산하세요.",
      cw_slots: "사이버웨어 슬롯 (4)",
      qh_slots: "퀵핵 데몬 슬롯 (3)",
      empty_slot: "비어 있음 — 하단 목록에서 장착",
      unequip: "해제",
      equip: "장착",
      equipped: "장착됨",
      live_stats: "실시간 전투·신경망 텔레메트리",
      preset_default: "기본 세팅",
      preset_netrunner: "블랙월 넷러너",
      preset_ghost: "오르비스 고스트",
      preset_clear: "전체 해제",
      stat_hp: "최대 HP",
      stat_armor: "장갑",
      stat_ram: "최대 RAM",
      stat_crit: "치명타율",
      stat_dps: "DPS 보너스",
      stat_sande: "산데비스탄 감속",
      stat_bw_res: "블랙월 저항",
      stat_bw_risk: "퀵핵 블랙월 위험",
      ram_usage: "RAM 배치 비용",
      ram_overflow: "RAM 한도 초과!",
      bw_exposure: "순수 침식 노출",
      bw_safe: "안전",
      bw_caution: "주의",
      bw_critical: "임계 돌파",
      cw_catalog: "사이버웨어 임플란트 (18종)",
      qh_catalog: "퀵핵 데몬 (12종)",
      search_placeholder: "이름 또는 설명 검색...",
      upload_time: "업로드",
      base_dmg: "기본 피해",
      bw_risk: "블랙월 위험",
      banner_tag: "배너",
      liveops_code: "SIGNAL EXTRACTION // LIVEOPS",
      liveops_title: "신호 추출(공정 가챠) · 확정 제작 · 일일 의뢰",
      liveops_desc: "SplitMix64 결정론적 PRNG, 소프트/하드 피티(65/80), 중복 자동 분해, 크롬 샤드 확정 제작, UTC 날짜 시드 일일 기그 및 시즌 01 패스를 실시간 시뮬레이션합니다.",
      owned_count: "보유 수집률",
      next_ssr_prob: "다음 뽑기 SSR 확률",
      pity_counter: "천장 카운터 (SSR)",
      sr_pity_counter: "SR 확정 카운터",
      featured_5050: "픽업 50/50 상태",
      guaranteed_pickup: "다음 SSR 픽업 확정!",
      standard_5050: "50% 픽업 / 50% 통상",
      pull_1: "1회 추출",
      pull_10: "10회 추출",
      add_keys: "+50 테스트 키",
      add_shards: "+1000 샤드",
      reset_sim: "시뮬 초기화",
      reseed: "시드 변경",
      seed_label: "PRNG 시드",
      featured_ssr: "픽업 SSR",
      last_results: "최근 추출 결과",
      no_pulls_yet: "아직 추출 기록이 없습니다. 1회 또는 10회 추출을 실행하세요.",
      tag_new: "NEW",
      tag_dupe: "중복",
      tag_soft: "소프트 피티",
      tag_hard: "하드 천장",
      tag_sr_guar: "SR 확정",
      tag_featured: "픽업",
      pull_history: "누적 로그 (최근 20건)",
      pity_curve_title: "SSR 확률 곡선 (1~80회 · 65회 +6%/회 램프)",
      craft_title: "확정 크롬 샤드 제작소 (38종 전 품목)",
      craft_desc: "가챠 운에 의존하지 않고 중복 분해 샤드(R:15/SR:60/SSR:240)로 미보유 아이템을 직접 제작합니다 (R:60/SR:240/SSR:960).",
      craft_btn: "제작",
      unowned_only: "미보유만 보기",
      type_all: "전체 유형",
      type_cw: "사이버웨어",
      type_qh: "퀵핵",
      type_partner: "파트너",
      owned_badge: "보유중",
      insufficient_keys: "뉴럴 키가 부족합니다. +50 테스트 키를 눌러 충전하세요.",
      insufficient_shards: "크롬 샤드가 부족합니다.",
      crafted_toast: "제작 완료",
      gig_date_label: "UTC 기준 날짜 (FNV-1a 64-bit 시드)",
      gig_prev: "이전 날",
      gig_today: "오늘(UTC)",
      gig_next: "다음 날",
      gig_complete: "의뢰 완료 (보상 수령)",
      gig_done: "수령 완료",
      gig_giver: "의뢰인",
      season_title: "시즌 01: 고스트 프리퀀시 (30티어)",
      season_add_xp: "+1,000 XP",
      claim_btn: "보상 수령",
      claimed_btn: "수령됨",
      locked_btn: "잠김",
      milestone_label: "코스메틱 마일스톤",
      no_results: "조건에 맞는 항목이 없습니다."
    },
    en: {
      skip: "Skip to main content",
      subtitle: "Halcyon-9 // Neural-OS Codex v1.0",
      footer: "SOULBREACH 2047 // Halcyon-9 Wave 1 Codex Archive",
      tab_world: "WORLD",
      tab_cast: "CAST",
      tab_net: "NET",
      tab_loadout: "LOADOUT",
      tab_liveops: "LIVEOPS",
      world_kicker: "SECTOR 00 // VERTICAL ARCHIVE",
      world_stats_districts: "Districts",
      world_stats_factions: "Factions",
      world_stats_cast: "Cast Dossiers",
      world_stats_dialogues: "Branching Calls",
      world_stats_gear: "Gear & Daemons",
      world_stats_events: "Timeline Events",
      tower_head_code: "ELEVATION AXIS // +820m TO -120m",
      tower_head_title: "Vertical Tower-Stack District Explorer",
      tower_head_desc: "Select any tier from stratospheric Sky-Spire to sea-level Undermarket and flooded Dead Tide to inspect landmarks, enemy archetypes, and hoverbike skyway corridors.",
      tower_rail_top: "STRATOSPHERE +820m",
      tower_rail_bot: "ABYSSAL TRENCH -120m",
      zero_lock: "0m // ZERO ELEVATION LOCK",
      landmarks: "Key Landmarks",
      enemies: "Enemy Archetypes",
      weakness: "Weak",
      threat: "Threat",
      skyway_label: "Hoverbike Skyway Corridor",
      speed_limit: "Speed Limit",
      palette: "Biome Palette",
      factions_code: "POLITICS // TERRITORY BALANCE",
      factions_title: "5-Faction Territory & Politics Balance",
      factions_desc: "Halcyon-9 control sums to exactly 100% — explore alliances, rivalries, leaders, and reputation shop-price modifiers.",
      allies: "Allies",
      rivals: "Rivals",
      none: "None",
      price_mod: "Shop Mod",
      home_district: "Home",
      timeline_code: "CHRONOLOGY // 2026–2047",
      timeline_title: "Halcyon-9 Chronology (10 Events)",
      timeline_desc: "Key historical milestones from the 2026 foundation through the 2039 Great Flood and 2046 Ghost Signal to present-day 2047.",
      era_all: "All Eras",
      atlas_code: "MEDIA ATLAS // 2×2 HOLOGRAM",
      atlas_title: "In-World Neon Billboard Atlas",
      atlas_desc: "Actual billboard_holo_pack.png texture atlas alongside its 4 CSS-sliced holographic ad emblems.",
      atlas_full: "Source Atlas (16:9)",
      cast_code: "DOSSIER // 8-CHARACTER ENSEMBLE",
      cast_title: "Cast of 8 Ensemble Dossiers",
      cast_desc: "Click any portrait to open the classified dossier drawer with spoiler toggle, partner skill, 3-stage quest arc, and relationship links.",
      filter_all: "All",
      rarity_all: "All Rarities",
      open_dossier: "Open Dossier",
      rel_web_code: "TOPOLOGY // RELATIONSHIP CHORD",
      rel_web_title: "8-Node Relationship Web",
      rel_web_desc: "Cyan/green links mark alliances and mentorship; crimson marks rivalry or tension. Click any node to jump straight to that dossier.",
      secret_locked: "[ENCRYPTED // CLEARANCE REQUIRED]",
      reveal_secret: "Reveal Secret",
      hide_secret: "Re-encrypt",
      partner_skill: "Partner Assist Skill",
      personal_arc: "3-Stage Personal Quest Arc",
      relationships: "Connected Contacts (click to jump)",
      power_label: "Power",
      type_label: "Type",
      net_code: "HOLO-COMMS // CONSEQUENCE WEB",
      net_title: "Holo-Comms & Multi-Ending Simulator",
      net_desc: "Play all 12 real branching dialogue trees in a 9:16 mobile Holo-Comms shell and watch lifepath checks, flags, faction rep, and NPC trust drive all 3 endings live.",
      lifepath_label: "Lifepath (applies starting rep)",
      apply_lifepath: "Apply Reset",
      stats_label: "Test Attributes (for DC checks)",
      calls_label: "Comms Channels (12 Branching Trees)",
      completed: "DONE",
      timed_label: "Timed Decision",
      pause_timer: "Pause",
      resume_timer: "Resume",
      restart_call: "Restart Call",
      reset_narrative: "Reset Narrative",
      call_ended: "Call ended. Select another channel or inspect the live Ending Evaluator.",
      check_pass: "PASS",
      check_fail: "FAIL",
      force_unlock_note: "Locked choices remain clickable for designer sandbox testing (with warning badges).",
      endings_title: "3-Ending Live Evaluator",
      ending_resolved: "ACTIVE RESOLVED ENDING",
      ending_eligible: "ELIGIBLE",
      ending_blocked: "FORBIDDEN FLAG HIT",
      ending_locked: "REQUIREMENTS PENDING",
      ending_fallback: "Safe fallback active (no eligible rule → defaults to Civic Liberation)",
      req_flags: "Required Flags",
      forbid_flags: "Forbidden Flags",
      req_rep: "Min Faction Rep",
      req_trust: "Min NPC Trust",
      show_epilogue: "Preview Epilogue",
      hide_epilogue: "Hide Epilogue",
      flag_board_title: "Narrative Flag Board (15 canonical flags · manual toggle)",
      rep_title: "Faction Reputation (-100 to +100)",
      trust_title: "NPC Trust (0 to 100)",
      acts_title: "Main 3-Act Arc Progress",
      loadout_code: "CYBERWARE & DAEMON LAB",
      loadout_title: "Cyberware & Quickhack Loadout Lab",
      loadout_desc: "Equip 4 cyberware slots and 3 quickhack slots to compute live HP, Armor, RAM, Crit%, DPS Bonus, Sandevistan Dilation, and Blackwall Breach Exposure.",
      cw_slots: "Cyberware Slots (4)",
      qh_slots: "Quickhack Daemon Slots (3)",
      empty_slot: "Empty — equip from catalog below",
      unequip: "Remove",
      equip: "Equip",
      equipped: "Equipped",
      live_stats: "Live Neural Telemetry",
      preset_default: "Street Default",
      preset_netrunner: "Blackwall Diver",
      preset_ghost: "Orbital Ghost",
      preset_clear: "Clear All",
      stat_hp: "Max HP",
      stat_armor: "Armor",
      stat_ram: "Max RAM",
      stat_crit: "Crit Rate",
      stat_dps: "DPS Bonus",
      stat_sande: "Time Dilation",
      stat_bw_res: "Blackwall Resist",
      stat_bw_risk: "Quickhack BW Risk",
      ram_usage: "RAM Equipped Cost",
      ram_overflow: "RAM Exceeded!",
      bw_exposure: "Net Breach Exposure",
      bw_safe: "SAFE",
      bw_caution: "CAUTION",
      bw_critical: "CRITICAL",
      cw_catalog: "Cyberware Implants (18)",
      qh_catalog: "Quickhack Daemons (12)",
      search_placeholder: "Filter by name or effect...",
      upload_time: "Upload",
      base_dmg: "Base DMG",
      bw_risk: "BW Risk",
      banner_tag: "Banner",
      liveops_code: "SIGNAL EXTRACTION // LIVEOPS",
      liveops_title: "Fair-Play Gacha · Deterministic Craft · Daily Gigs",
      liveops_desc: "Live SplitMix64 PRNG simulator with 65/80 soft/hard pity, 10-pull SR guarantee, dupe-to-shard salvage, direct Chrome Shard crafting, UTC-seeded daily gigs, and Season 01 Pass.",
      owned_count: "Collection Owned",
      next_ssr_prob: "Next Pull SSR Rate",
      pity_counter: "SSR Pity Counter",
      sr_pity_counter: "SR Guarantee",
      featured_5050: "50/50 Featured Status",
      guaranteed_pickup: "Next SSR Guaranteed Featured!",
      standard_5050: "50% Featured / 50% Standard",
      pull_1: "Pull ×1",
      pull_10: "Pull ×10",
      add_keys: "+50 Test Keys",
      add_shards: "+1000 Shards",
      reset_sim: "Reset Sim",
      reseed: "Re-seed",
      seed_label: "PRNG Seed",
      featured_ssr: "Featured SSRs",
      last_results: "Latest Pull Results",
      no_pulls_yet: "No extractions yet. Run a ×1 or ×10 pull to inspect pity math.",
      tag_new: "NEW",
      tag_dupe: "DUPE",
      tag_soft: "SOFT PITY",
      tag_hard: "HARD PITY",
      tag_sr_guar: "SR GUAR",
      tag_featured: "FEATURED",
      pull_history: "Cumulative Log (last 20)",
      pity_curve_title: "SSR Probability Curve (Pulls 1–80 · +6%/pull ramp at 65)",
      craft_title: "Deterministic Craft Workshop (38 items)",
      craft_desc: "Craft any unowned implant, quickhack, or partner directly with Chrome Shards (R:60 / SR:240 / SSR:960). Dupes salvage to R:15 / SR:60 / SSR:240.",
      craft_btn: "Craft",
      unowned_only: "Unowned only",
      type_all: "All Types",
      type_cw: "Cyberware",
      type_qh: "Quickhacks",
      type_partner: "Partners",
      owned_badge: "OWNED",
      insufficient_keys: "Not enough Neural Keys. Click +50 Test Keys to refill.",
      insufficient_shards: "Insufficient Chrome Shards.",
      crafted_toast: "Crafted",
      gig_date_label: "UTC Date Seed (FNV-1a 64-bit)",
      gig_prev: "Prev Day",
      gig_today: "Today (UTC)",
      gig_next: "Next Day",
      gig_complete: "Complete Gig (+XP)",
      gig_done: "Claimed",
      gig_giver: "Fixer",
      season_title: "Season 01: Ghost Frequency (30 Tiers)",
      season_add_xp: "+1,000 XP",
      claim_btn: "Claim",
      claimed_btn: "Claimed",
      locked_btn: "Locked",
      milestone_label: "Cosmetic Milestone",
      no_results: "No matching items found."
    }
  };

  const ENUMS = {
    weather: {
      stratospheric_mist: { ko: "성층권 안개", en: "Stratospheric Mist" },
      acid_rain_noir: { ko: "산성비 누아르", en: "Acid Rain Noir" },
      submerged_abyss: { ko: "수몰 심연", en: "Submerged Abyss" }
    },
    weakness: {
      electrical: { ko: "전기", en: "Electrical" },
      hijack: { ko: "하이잭", en: "Hijack" },
      optics: { ko: "광학", en: "Optics" },
      parry: { ko: "패링", en: "Parry" },
      purge: { ko: "정화", en: "Purge" },
      rear_core: { ko: "후면 코어", en: "Rear Core" },
      thermal: { ko: "열화", en: "Thermal" }
    },
    era: {
      pre_flood: { ko: "홍수 이전", en: "Pre-Flood" },
      soul_sync: { ko: "소울싱크", en: "Soul-Sync" },
      great_flood: { ko: "대홍수", en: "Great Flood" },
      post_flood: { ko: "홍수 이후", en: "Post-Flood" },
      cold_neon: { ko: "콜드 네온", en: "Cold Neon" },
      ghost_signal: { ko: "고스트 시그널", en: "Ghost Signal" },
      present_day: { ko: "현재 (2047)", en: "Present Day" }
    },
    relType: {
      backchannel_broker: { ko: "비밀 중개인", en: "Backchannel Broker" },
      bitter_enemy: { ko: "철천지 원수", en: "Bitter Enemy" },
      darknet_client: { ko: "다크넷 고객", en: "Darknet Client" },
      estranged_partner: { ko: "소원해진 파트너", en: "Estranged Partner" },
      forensic_ally: { ko: "포렌식 공조", en: "Forensic Ally" },
      former_colleague: { ko: "전 직장 동료", en: "Former Colleague" },
      guarded_ally: { ko: "경계 속 동맹", en: "Guarded Ally" },
      hostile_informant: { ko: "적대적 정보원", en: "Hostile Informant" },
      ideological_rival: { ko: "사상적 라이벌", en: "Ideological Rival" },
      info_trade: { ko: "정보 거래처", en: "Info Trade" },
      mentor: { ko: "멘토", en: "Mentor" },
      protege: { ko: "제자", en: "Protégé" },
      secret_contact: { ko: "비밀 연락책", en: "Secret Contact" },
      supply_partner: { ko: "물자 파트너", en: "Supply Partner" },
      suspicious_rival: { ko: "의심하는 경쟁자", en: "Suspicious Rival" },
      trusted_counsel: { ko: "신뢰하는 참모", en: "Trusted Counsel" },
      truth_ally: { ko: "진실 추적 동지", en: "Truth Ally" },
      uneasy_ally: { ko: "불안한 동맹", en: "Uneasy Ally" }
    },
    skillType: {
      buff: { ko: "버프", en: "Buff" },
      control: { ko: "제어", en: "Control" },
      damage: { ko: "공격", en: "Damage" },
      debuff: { ko: "디버프", en: "Debuff" },
      purge: { ko: "정화", en: "Purge" },
      stealth: { ko: "은신", en: "Stealth" },
      utility: { ko: "지원", en: "Utility" }
    },
    cwSlot: {
      neural_os: { ko: "뉴럴 OS", en: "Neural OS" },
      sandevistan: { ko: "산데비스탄", en: "Sandevistan" },
      optics: { ko: "광학 옵틱", en: "Optics" },
      frame: { ko: "골격 프레임", en: "Frame" }
    },
    qhEffect: {
      damage: { ko: "피해", en: "Damage" },
      control: { ko: "제어", en: "Control" },
      stealth: { ko: "은신", en: "Stealth" },
      hijack: { ko: "하이잭", en: "Hijack" },
      purge: { ko: "정화", en: "Purge" }
    },
    gigType: {
      bounty: { ko: "현상금", en: "Bounty" },
      courier: { ko: "운송", en: "Courier" },
      escort: { ko: "호위", en: "Escort" },
      hack: { ko: "해킹", en: "Hack" },
      intel: { ko: "첩보", en: "Intel" }
    },
    statName: {
      intelligence: { ko: "지능", en: "Intelligence" },
      cool: { ko: "냉정", en: "Cool" },
      street_cred: { ko: "명성", en: "Street Cred" },
      tech: { ko: "기술", en: "Tech" },
      body: { ko: "신체", en: "Body" },
      netrunning: { ko: "넷러닝", en: "Netrunning" }
    },
    cosmetic: {
      holo_frame_cyan_01: { ko: "홀로 프레임: 시안 01", en: "Holo Frame: Cyan 01" },
      trail_neon_rain_01: { ko: "네온 레인 궤적", en: "Neon Rain Trail" },
      title_ghost_listener: { ko: "칭호: 유령 청취자", en: "Title: Ghost Listener" },
      bike_decal_nyx_violet: { ko: "바이크 데칼: 닉스 바이올렛", en: "Bike Decal: Nyx Violet" },
      suit_ghost_frequency_01: { ko: "슈트: 고스트 프리퀀시", en: "Suit: Ghost Frequency" }
    },
    atlasSigns: [
      { pos: "0% 0%", code: "AD-01", ko: "오르비스 궤도 항로 엠블럼", en: "Orbis Orbital Emblem", color: "#00F0FF" },
      { pos: "100% 0%", code: "AD-02", ko: "뉴로-옵틱스 감시 망막", en: "Neuro-Optics Iris Sign", color: "#FF2A85" },
      { pos: "0% 100%", code: "AD-03", ko: "언더마켓 야시장 누들 홀로", en: "Undermarket Noodle Holo", color: "#FFB800" },
      { pos: "100% 100%", code: "AD-04", ko: "블랙월 침식 경고 해골", en: "Blackwall Breach Skull", color: "#FF2E4C" }
    ]
  };

  function ui(k) {
    return (UI[state.lang] && UI[state.lang][k]) || UI.en[k] || k;
  }

  function eLabel(group, k) {
    const entry = ENUMS[group] && ENUMS[group][k];
    return entry ? entry[state.lang] || entry.en : String(k || "");
  }

  function t(key) {
    if (!key) return "";
    const cur = DATA.i18n[state.lang];
    if (cur && Object.prototype.hasOwnProperty.call(cur, key)) return cur[key];
    if (DATA.i18n.en && Object.prototype.hasOwnProperty.call(DATA.i18n.en, key)) return DATA.i18n.en[key];
    return key;
  }

  /* ========================================================================
     3. Lookups & Exact Flag Derivation
     ======================================================================== */
  const districtMap = Object.fromEntries(DATA.districts.map((d) => [d.id, d]));
  const factionMap = Object.fromEntries(DATA.factions.map((f) => [f.id, f]));
  const charMap = Object.fromEntries(DATA.characters.map((c) => [c.id, c]));
  const arcByNpc = Object.fromEntries(DATA.quests.personalArcs.map((a) => [a.npcId, a]));
  const cwMap = Object.fromEntries(DATA.cyberware.map((x) => [x.id, x]));
  const qhMap = Object.fromEntries(DATA.quickhacks.map((x) => [x.id, x]));
  const bannerMap = Object.fromEntries(DATA.liveops.banners.map((b) => [b.id, b]));
  const dlgMap = Object.fromEntries(DATA.dialogues.map((d) => [d.id, d]));

  const ALL_FLAGS = Array.from(
    new Set([
      ...DATA.quests.mainActs.flatMap((a) => a.keyFlags),
      ...DATA.quests.endings.flatMap((e) => [...e.requiredFlags, ...e.forbiddenFlags])
    ])
  ).sort();

  const FORBIDDEN_FLAGS = new Set(DATA.quests.endings.flatMap((e) => e.forbiddenFlags));

  const ALL_CRAFTABLE = [
    ...DATA.cyberware.map((x) => ({
      itemId: x.id,
      itemType: "cyberware",
      rarity: x.rarity,
      nameKey: x.nameKey,
      descKey: x.descKey,
      craftCost: x.craftShardCost
    })),
    ...DATA.quickhacks.map((x) => ({
      itemId: x.id,
      itemType: "quickhack",
      rarity: x.rarity,
      nameKey: x.nameKey,
      descKey: x.descKey,
      craftCost: x.craftShardCost
    })),
    ...DATA.characters.map((c) => ({
      itemId: c.id,
      itemType: "partner",
      rarity: c.rarity,
      nameKey: c.nameKey,
      descKey: c.roleKey,
      craftCost: DATA.liveops.economy.craftCosts[c.rarity]
    }))
  ];

  const DAILY_GIG_TEMPLATES_BY_DISTRICT = {
    sky_spire: DATA.quests.dailyGigTemplates.filter((g) => g.districtId === "sky_spire"),
    undermarket: DATA.quests.dailyGigTemplates.filter((g) => g.districtId === "undermarket"),
    dead_tide: DATA.quests.dailyGigTemplates.filter((g) => g.districtId === "dead_tide")
  };

  function getRepTier(factionId, repValue) {
    const f = factionMap[factionId];
    const tiers = f ? f.repTiers : [];
    for (const tier of tiers) {
      if (repValue >= tier.minRep && repValue <= tier.maxRep) return tier;
    }
    return tiers[2] || { id: "neutral", labelKey: "rep.neutral", shopPriceModifier: 1.0 };
  }

  /* ========================================================================
     4. Deterministic SplitMix64 & FNV-1a 64-bit (Exact C# Parity via BigInt)
     ======================================================================== */
  const MASK64 = (1n << 64n) - 1n;
  const SM_INC = 0x9e3779b97f4a7c15n;
  const SM_M1 = 0xbf58476d1ce4e5b9n;
  const SM_M2 = 0x94d049bb133111ebn;
  const INV_2_53 = 1.0 / 9007199254740992; // 1 / 2^53

  class SplitMix64 {
    constructor(seedBigInt) {
      this.state = BigInt(seedBigInt) & MASK64;
    }
    nextUInt64() {
      this.state = (this.state + SM_INC) & MASK64;
      let z = this.state;
      z = ((z ^ (z >> 30n)) * SM_M1) & MASK64;
      z = ((z ^ (z >> 27n)) * SM_M2) & MASK64;
      return (z ^ (z >> 31n)) & MASK64;
    }
    nextDouble() {
      return Number(this.nextUInt64() >> 11n) * INV_2_53;
    }
    nextInt(maxExclusive) {
      const range = BigInt(maxExclusive);
      const threshold = ((0n - range) & MASK64) % range;
      while (true) {
        const r = this.nextUInt64();
        if (r >= threshold) return Number(r % range);
      }
    }
  }

  function fnv1a64(text) {
    let hash = 14695981039346656037n;
    const prime = 1099511628211n;
    for (let i = 0; i < text.length; i++) {
      hash ^= BigInt(text.charCodeAt(i));
      hash = (hash * prime) & MASK64;
    }
    return hash;
  }

  function computeSsrProbability(pullNumberSinceLastSsr) {
    const p = DATA.liveops.economy.pity;
    if (pullNumberSinceLastSsr >= p.hardPity) return 1.0;
    if (pullNumberSinceLastSsr < p.softPityStart) return clamp(p.ssrBaseRate, 0, 1);
    const softSteps = pullNumberSinceLastSsr - (p.softPityStart - 1);
    return clamp(p.ssrBaseRate + softSteps * p.softPityStep, 0, 1);
  }

  function utcTodayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function shiftUtcDate(dateStr, days) {
    const dt = new Date(dateStr + "T00:00:00Z");
    if (Number.isNaN(dt.getTime())) return utcTodayStr();
    dt.setUTCDate(dt.getUTCDate() + days);
    return dt.toISOString().slice(0, 10);
  }

  function generateDailyGigs(utcDateStr) {
    const seed = fnv1a64("SOULBREACH_DAILY_GIGS:" + utcDateStr);
    const rng = new SplitMix64(seed);
    const compact = utcDateStr.replace(/-/g, "");
    const specs = [
      {
        districtId: "sky_spire",
        factions: ["orbis_kagura", "pacifica_watch"],
        givers: ["sera_kang", "captain_reyes", "detective_han"]
      },
      {
        districtId: "undermarket",
        factions: ["chrome_tigers", "civic_front"],
        givers: ["boss_jin", "doc_voss", "mama_solis"]
      },
      {
        districtId: "dead_tide",
        factions: ["blackwall_syndicate", "civic_front"],
        givers: ["zero_mori", "lyra_chen", "doc_voss"]
      }
    ];
    return specs.map((sp) => {
      const factionId = sp.factions[rng.nextInt(sp.factions.length)];
      const giverNpcId = sp.givers[rng.nextInt(sp.givers.length)];
      const tpls = DAILY_GIG_TEMPLATES_BY_DISTRICT[sp.districtId];
      const tplIdx = rng.nextInt(tpls.length);
      const tpl = tpls[tplIdx];
      const difficulty = 1 + rng.nextInt(3);
      const credits = 800 + difficulty * 450 + rng.nextInt(4) * 100;
      const neuralKeys = difficulty >= 3 ? 2 : 1;
      const chromeShards = 20 + difficulty * 15;
      const seasonXp = 250 + difficulty * 125;
      return {
        gigId: `gig_${compact}_${sp.districtId}_${tplIdx}`,
        utcDate: utcDateStr,
        districtId: sp.districtId,
        factionId,
        giverNpcId,
        tpl,
        difficulty,
        credits,
        neuralKeys,
        chromeShards,
        seasonXp
      };
    });
  }

  /* ========================================================================
     5. Consequence Web Evaluator (Exact C# Parity)
     ======================================================================== */
  function evaluateEndings() {
    const flags = state.net.flags;
    const rep = state.net.factionRep;
    const trust = state.net.npcTrust;

    const evals = DATA.quests.endings.map((rule) => {
      const checks = [];
      const missing = [];
      let forbiddenHit = false;

      for (const fl of rule.requiredFlags) {
        const ok = flags.has(fl);
        checks.push({ kind: "req_flag", label: fl, ok });
        if (!ok) missing.push("flag:" + fl);
      }
      for (const fl of rule.forbiddenFlags) {
        const ok = !flags.has(fl);
        checks.push({ kind: "forbid_flag", label: fl, ok });
        if (!ok) {
          forbiddenHit = true;
          missing.push("forbidden_flag:" + fl);
        }
      }
      for (const [fid, minVal] of Object.entries(rule.minFactionRep)) {
        const cur = rep[fid] ?? 0;
        const ok = cur >= minVal;
        checks.push({ kind: "rep", fid, cur, minVal, ok });
        if (!ok) missing.push(`faction:${fid}>=${minVal}`);
      }
      for (const [nid, minVal] of Object.entries(rule.minNpcTrust)) {
        const cur = trust[nid] ?? 0;
        const ok = cur >= minVal;
        checks.push({ kind: "trust", nid, cur, minVal, ok });
        if (!ok) missing.push(`npc_trust:${nid}>=${minVal}`);
      }

      const met = checks.filter((c) => c.ok).length;
      const total = checks.length;
      const isEligible = missing.length === 0;
      const score = isEligible ? rule.priority * 100 + met : met;
      return {
        rule,
        checks,
        missing,
        met,
        total,
        forbiddenHit,
        isEligible,
        score,
        usedFallback: false
      };
    });

    evals.sort((a, b) => {
      if (b.rule.priority !== a.rule.priority) return b.rule.priority - a.rule.priority;
      return a.rule.id < b.rule.id ? -1 : a.rule.id > b.rule.id ? 1 : 0;
    });

    let resolved = evals.find((e) => e.isEligible);
    if (!resolved) {
      const fb = evals.find((e) => e.rule.id === "ending_civic_liberation") || evals[0];
      if (fb) {
        fb.usedFallback = true;
        resolved = fb;
      }
    }
    return { evals, resolvedId: resolved ? resolved.rule.id : null, usedFallback: Boolean(resolved && resolved.usedFallback) };
  }

  /* ========================================================================
     6. Centralized Application State
     ======================================================================== */
  function buildInitialRep(lifepathId) {
    const rep = {};
    DATA.factions.forEach((f) => { rep[f.id] = 0; });
    const lp = DATA.quests.lifepathPrologues.find((x) => x.id === lifepathId);
    if (lp && lp.startingFactionRep) {
      for (const [fid, val] of Object.entries(lp.startingFactionRep)) {
        rep[fid] = val;
      }
    }
    return rep;
  }

  function buildInitialTrust() {
    const trust = {};
    DATA.characters.forEach((c) => { trust[c.id] = 0; });
    return trust;
  }

  const state = {
    lang: "ko",
    activeTab: "world",
    world: {
      selectedDistrict: "sky_spire",
      eraFilter: "all"
    },
    cast: {
      factionFilter: "all",
      rarityFilter: "all",
      openNpcId: null,
      revealedSecrets: new Set()
    },
    net: {
      lifepath: "street_fixer",
      stats: {
        intelligence: 10,
        cool: 10,
        street_cred: 9,
        tech: 10,
        body: 10,
        netrunning: 10
      },
      activeDlgId: DATA.dialogues[0].id,
      currentNodeId: DATA.dialogues[0].entryNodeId,
      history: [], // { speaker, textKey, isPlayer }
      completedDlgs: new Set(),
      flags: new Set(),
      factionRep: buildInitialRep("street_fixer"),
      npcTrust: buildInitialTrust(),
      timerSec: 0,
      timerMax: 0,
      timerPaused: false,
      revealedEpilogues: new Set()
    },
    loadout: {
      slots: {
        neural_os: "cw_os_street_deck_mk2",
        sandevistan: "cw_sande_reflex_chip",
        optics: "cw_opt_kiro_lite",
        frame: "cw_frm_dock_subdermal"
      },
      quickhacks: ["qh_overheat", "qh_optic_reboot", "qh_ping_ghost"],
      cwSlotFilter: "all",
      cwRarityFilter: "all",
      cwSearch: "",
      qhEffectFilter: "all",
      qhRarityFilter: "all",
      qhSearch: ""
    },
    liveops: {
      bannerId: DATA.liveops.banners[0].id,
      seed: 20470942n,
      rng: new SplitMix64(20470942n),
      credits: 12000,
      neuralKeys: 120,
      chromeShards: 480,
      seasonXp: 4200,
      claimedTiers: new Set([1, 2]),
      claimedGigs: new Set(),
      pity: {
        pullsSinceLastSsr: 0,
        pullsSinceLastSr: 0,
        guaranteedFeaturedSsr: false,
        totalPulls: 0
      },
      owned: new Set(["cw_os_street_deck_mk2", "cw_sande_reflex_chip", "cw_opt_kiro_lite", "cw_frm_dock_subdermal", "qh_overheat"]),
      lastResults: [],
      history: [],
      craftTypeFilter: "all",
      craftRarityFilter: "all",
      craftUnownedOnly: false,
      gigDate: utcTodayStr()
    }
  };

  let timerIntervalId = null;

  // Seed initial dialogue bubble
  function startDialogue(dlgId, keepHistory = false) {
    const dlg = dlgMap[dlgId];
    if (!dlg) return;
    state.net.activeDlgId = dlgId;
    state.net.currentNodeId = dlg.entryNodeId;
    const entryNode = dlg.nodes.find((n) => n.id === dlg.entryNodeId);
    if (!keepHistory) {
      state.net.history = entryNode ? [{ speaker: entryNode.speaker, textKey: entryNode.textKey, isPlayer: entryNode.speaker === "player" }] : [];
    }
    setupTimerForNode(entryNode);
  }
  startDialogue(DATA.dialogues[0].id);

  function setupTimerForNode(node) {
    if (timerIntervalId) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    if (node && node.timedSec) {
      state.net.timerMax = node.timedSec;
      state.net.timerSec = node.timedSec;
      state.net.timerPaused = false;
      timerIntervalId = setInterval(() => {
        if (state.activeTab !== "net" || state.net.timerPaused || !state.net.currentNodeId) return;
        if (state.net.timerSec > 0) {
          state.net.timerSec = Math.max(0, state.net.timerSec - 0.25);
          updateTimerVisualOnly();
        }
      }, 250);
    } else {
      state.net.timerMax = 0;
      state.net.timerSec = 0;
    }
  }

  function updateTimerVisualOnly() {
    const fill = document.getElementById("net-timer-fill");
    const label = document.getElementById("net-timer-sec");
    if (fill && state.net.timerMax > 0) {
      fill.style.width = `${(state.net.timerSec / state.net.timerMax) * 100}%`;
    }
    if (label) {
      label.textContent = `${state.net.timerSec.toFixed(1)}s / ${state.net.timerMax}s`;
    }
  }

  /* ========================================================================
     7. Toast & Live Announcer
     ======================================================================== */
  let toastTimeout = null;
  function showToast(msg) {
    const bar = document.getElementById("toast-bar");
    const sr = document.getElementById("sr-polite");
    if (bar) {
      bar.textContent = msg;
      bar.classList.add("show");
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => bar.classList.remove("show"), 2600);
    }
    if (sr) sr.textContent = msg;
  }

  /* ========================================================================
     8. TAB 1: WORLD // 할시온-9
     ======================================================================== */
  function renderWorld() {
    const mount = document.getElementById("mount-world");
    if (!mount) return;
    const totalGear = DATA.cyberware.length + DATA.quickhacks.length;
    const sel = districtMap[state.world.selectedDistrict] || DATA.districts[0];

    const towerOrder = ["sky_spire", "undermarket", "dead_tide"].map((id) => districtMap[id]).filter(Boolean);
    const totalTerritory = DATA.factions.reduce((acc, f) => acc + f.territoryPct, 0);

    const eras = ["all", ...Array.from(new Set(DATA.timeline.map((e) => e.era)))];
    const filteredTimeline = state.world.eraFilter === "all"
      ? DATA.timeline
      : DATA.timeline.filter((e) => e.era === state.world.eraFilter);

    const towerHtml = towerOrder.map((d, idx) => {
      const accent = safeHex(d.accentHex);
      const isSelected = d.id === sel.id;
      const divider = idx < towerOrder.length - 1
        ? `<div class="tower-tier-divider">
             <span>${idx === 0 ? "▲ +180m SKYWAY GATE" : `▼ ${esc(ui("zero_lock"))}`}</span>
             <span>${esc(d.skywayRoute.code)}</span>
           </div>`
        : "";
      return `
        <button type="button" class="tower-tier-btn" data-district-id="${esc(d.id)}" aria-pressed="${isSelected}" style="--tier-accent:${accent}">
          <div class="tier-visual">
            <img src="${esc(artSrc(d.keyArtFile))}" alt="${esc(t(d.nameKey))}">
            <div class="tier-overlay">
              <div class="tier-elev-badge">${d.elevationRangeM.max >= 0 ? "+" : ""}${d.elevationRangeM.max}m ~ ${d.elevationRangeM.min >= 0 ? "+" : ""}${d.elevationRangeM.min}m</div>
              <div class="tier-bottom">
                <div class="tier-name">${esc(t(d.nameKey))}</div>
                <div class="tier-meta">
                  <span class="chip" style="border-color:${accent};color:${accent}">${esc(t(d.weatherKey))}</span>
                  <span class="chip">${esc(d.skywayRoute.code)}</span>
                </div>
              </div>
            </div>
          </div>
        </button>
        ${divider}
      `;
    }).join("");

    const selAccent = safeHex(sel.accentHex);
    const selSec = safeHex(sel.secondaryHex);

    const detailHtml = `
      <div class="district-detail" style="--dist-accent:${selAccent}">
        <div class="district-hero-img-wrap">
          <img src="${esc(artSrc(sel.keyArtFile))}" alt="${esc(t(sel.nameKey))}">
        </div>
        <div class="district-hero-bar">
          <div>
            <div class="section-code">${esc(sel.id.toUpperCase())} // ${sel.elevationRangeM.min}m .. ${sel.elevationRangeM.max}m</div>
            <h3 class="district-detail-name">${esc(t(sel.nameKey))}</h3>
          </div>
          <div class="filter-row">
            <span class="chip" style="border-color:${selAccent};color:${selAccent}">${esc(t("ui.label.weather"))}: ${esc(t(sel.weatherKey))}</span>
            <span class="swatch-pair">
              <span class="swatch-dot" style="background:${selAccent}" title="${esc(selAccent)}"></span>${esc(selAccent)}
              <span class="swatch-dot" style="background:${selSec}" title="${esc(selSec)}"></span>${esc(selSec)}
            </span>
          </div>
        </div>
        <p class="section-desc">${esc(t(sel.summaryKey))}</p>

        <div class="filter-row">
          ${sel.factions.map((fid) => {
            const f = factionMap[fid];
            const fc = safeHex(f && f.accentHex);
            return `<span class="chip" style="border-color:${fc};color:${fc}">${esc(f ? t(f.nameKey) : fid)}</span>`;
          }).join("")}
        </div>

        <div class="skyway-box">
          <div>
            <div class="section-code">${esc(ui("skyway_label"))} // ${esc(sel.skywayRoute.code)}</div>
            <div style="font-weight:700;font-size:1.02rem;color:#fff">${esc(t(sel.skywayRoute.nameKey))}</div>
            <div class="info-card-desc">${esc(t(sel.skywayRoute.descKey))}</div>
          </div>
          <div class="filter-row">
            <span class="chip amber">${esc(sel.skywayRoute.startElevationM)}m → ${esc(sel.skywayRoute.endElevationM)}m</span>
            <span class="chip cyan">${esc(ui("speed_limit"))}: ${esc(sel.skywayRoute.speedLimitKmh)} km/h</span>
          </div>
        </div>

        <div>
          <h4 class="section-code" style="margin:0 0 8px">${esc(ui("landmarks"))} (${sel.landmarks.length})</h4>
          <div class="sub-grid-2">
            ${[...sel.landmarks].sort((a, b) => b.elevationM - a.elevationM).map((lm) => `
              <div class="info-card">
                <div class="info-card-head">
                  <div class="info-card-title">${esc(t(lm.nameKey))}</div>
                  <span class="chip cyan">${lm.elevationM >= 0 ? "+" : ""}${lm.elevationM}m</span>
                </div>
                <p class="info-card-desc">${esc(t(lm.descKey))}</p>
              </div>
            `).join("")}
          </div>
        </div>

        <div>
          <h4 class="section-code" style="margin:0 0 8px">${esc(ui("enemies"))} (${sel.enemyArchetypes.length})</h4>
          <div class="sub-grid-2">
            ${sel.enemyArchetypes.map((en) => `
              <div class="info-card">
                <div class="info-card-head">
                  <div class="info-card-title">${esc(t(en.nameKey))}</div>
                  <span class="threat-pips" aria-label="${esc(ui("threat"))} ${en.threatTier}/5">
                    ${[1, 2, 3, 4, 5].map((n) => `<span class="threat-pip ${n <= en.threatTier ? "on" : ""}"></span>`).join("")}
                  </span>
                </div>
                <p class="info-card-desc">${esc(t(en.descKey))}</p>
                <div style="margin-top:4px"><span class="chip magenta">${esc(ui("weakness"))}: ${esc(eLabel("weakness", en.weakness))}</span></div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;

    const territoryBarHtml = DATA.factions.map((f) => {
      const fc = safeHex(f.accentHex);
      return `<div class="territory-seg" style="width:${f.territoryPct}%;background:${fc}" title="${esc(t(f.nameKey))}: ${f.territoryPct}%">${f.territoryPct}%</div>`;
    }).join("");

    const factionCardsHtml = DATA.factions.map((f) => {
      const fc = safeHex(f.accentHex);
      const home = districtMap[f.homeDistrict];
      return `
        <article class="faction-card" style="--fac-accent:${fc}">
          <div class="info-card-head">
            <h3 class="info-card-title" style="color:${fc}">${esc(t(f.nameKey))}</h3>
            <span class="chip" style="border-color:${fc};color:${fc}">${f.territoryPct}%</span>
          </div>
          <div class="mono-num" style="font-size:0.74rem;color:var(--ink-muted)">
            ${esc(t("ui.label.leader"))}: <strong style="color:var(--ink-primary)">${esc(t(f.leaderNameKey))}</strong> · ${esc(ui("home_district"))}: ${esc(home ? t(home.nameKey) : f.homeDistrict)}
          </div>
          <p class="info-card-desc">${esc(t(f.summaryKey))}</p>
          <p class="info-card-desc" style="color:#c7d6ec;border-left:2px solid ${fc};padding-left:8px;font-style:italic">${esc(t(f.ideologyKey))}</p>
          <div class="filter-row">
            <span class="chip emerald">${esc(ui("allies"))}: ${f.allies.length ? f.allies.map((a) => esc(t(factionMap[a].nameKey))).join(", ") : esc(ui("none"))}</span>
            <span class="chip crimson">${esc(ui("rivals"))}: ${f.rivals.length ? f.rivals.map((r) => esc(t(factionMap[r].nameKey))).join(", ") : esc(ui("none"))}</span>
          </div>
          <div class="rep-tier-strip" aria-label="${esc(ui("price_mod"))}">
            ${f.repTiers.map((rt) => `
              <div class="rep-tier-cell" title="${rt.minRep}..${rt.maxRep}">
                <div>${esc(t(rt.labelKey))}</div>
                <div style="color:${fc}">×${rt.shopPriceModifier}</div>
              </div>
            `).join("")}
          </div>
        </article>
      `;
    }).join("");

    const timelineHtml = filteredTimeline.map((ev) => {
      const milestone = ev.year === 2039 || ev.year === 2046 || ev.year === 2047;
      return `
        <div class="timeline-item ${milestone ? "milestone" : ""}">
          <div class="info-card-head" style="margin-bottom:4px">
            <span class="mono-num" style="font-size:1.05rem;font-weight:700;color:${milestone ? "var(--accent-crimson)" : "var(--accent-cyan)"}">${ev.year}</span>
            <span class="chip ${milestone ? "crimson" : "cyan"}">${esc(eLabel("era", ev.era))}</span>
          </div>
          <div class="info-card-title">${esc(t(ev.titleKey))}</div>
          <p class="info-card-desc">${esc(t(ev.descKey))}</p>
        </div>
      `;
    }).join("");

    const atlasUrl = esc(artSrc("billboard_holo_pack.png"));

    mount.innerHTML = `
      <section class="hud-frame accent-cyan">
        <div class="hud-surface hero-banner">
          <div>
            <div class="hero-kicker">${esc(ui("world_kicker"))}</div>
            <h2 class="hero-heading">${esc(t("ui.game.title"))} — ${esc(t("ui.game.subtitle"))}</h2>
            <p class="hero-tagline">${esc(t("ui.game.tagline"))}</p>
            <div class="filter-row">
              <button type="button" class="hud-btn primary" data-jump-tab="net">${esc(t("ui.nav.dialogues"))}</button>
              <button type="button" class="hud-btn magenta" data-jump-tab="cast">${esc(t("ui.nav.characters"))}</button>
              <button type="button" class="hud-btn amber" data-jump-tab="liveops">${esc(t("ui.nav.liveops"))}</button>
            </div>
          </div>
          <div class="telemetry-strip">
            <div class="telemetry-tile" style="--tile-accent:#00F0FF">
              <div class="telemetry-val mono-num">${DATA.districts.length}</div>
              <div class="telemetry-label">${esc(ui("world_stats_districts"))}</div>
            </div>
            <div class="telemetry-tile" style="--tile-accent:#FF2A85">
              <div class="telemetry-val mono-num">${DATA.factions.length}</div>
              <div class="telemetry-label">${esc(ui("world_stats_factions"))}</div>
            </div>
            <div class="telemetry-tile" style="--tile-accent:#FFB800">
              <div class="telemetry-val mono-num">${DATA.characters.length}</div>
              <div class="telemetry-label">${esc(ui("world_stats_cast"))}</div>
            </div>
            <div class="telemetry-tile" style="--tile-accent:#10B981">
              <div class="telemetry-val mono-num">${DATA.dialogues.length}</div>
              <div class="telemetry-label">${esc(ui("world_stats_dialogues"))}</div>
            </div>
            <div class="telemetry-tile" style="--tile-accent:#A855F7">
              <div class="telemetry-val mono-num">${totalGear}</div>
              <div class="telemetry-label">${esc(ui("world_stats_gear"))}</div>
            </div>
            <div class="telemetry-tile" style="--tile-accent:#FF2E4C">
              <div class="telemetry-val mono-num">${DATA.timeline.length}</div>
              <div class="telemetry-label">${esc(ui("world_stats_events"))}</div>
            </div>
          </div>
        </div>
      </section>

      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("tower_head_code"))}</span>
              <h2 class="section-title">${esc(ui("tower_head_title"))}</h2>
              <p class="section-desc">${esc(ui("tower_head_desc"))}</p>
            </div>
          </div>
          <div class="tower-explorer-grid">
            <div class="tower-stack">
              <div class="tower-elevation-rail">
                <span>${esc(ui("tower_rail_top"))}</span>
                <span>9:16 VERTICAL STACK</span>
              </div>
              ${towerHtml}
              <div class="tower-elevation-rail" style="padding:8px 6px 2px">
                <span>${esc(ui("tower_rail_bot"))}</span>
                <span>HALCYON-9</span>
              </div>
            </div>
            ${detailHtml}
          </div>
        </div>
      </section>

      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("factions_code"))}</span>
              <h2 class="section-title">${esc(ui("factions_title"))}</h2>
              <p class="section-desc">${esc(ui("factions_desc"))}</p>
            </div>
            <span class="chip emerald">${esc(t("ui.label.territory"))}: ${totalTerritory}%</span>
          </div>
          <div class="territory-bar-wrap" style="margin-bottom:16px">
            <div class="territory-bar" role="img" aria-label="Faction territory balance totaling ${totalTerritory} percent">
              ${territoryBarHtml}
            </div>
          </div>
          <div class="faction-grid">${factionCardsHtml}</div>
        </div>
      </section>

      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("timeline_code"))}</span>
              <h2 class="section-title">${esc(ui("timeline_title"))}</h2>
              <p class="section-desc">${esc(ui("timeline_desc"))}</p>
            </div>
            <div class="filter-row">
              ${eras.map((er) => `
                <button type="button" class="filter-pill" data-era="${esc(er)}" aria-pressed="${state.world.eraFilter === er}">
                  ${er === "all" ? esc(ui("era_all")) : esc(eLabel("era", er))}
                </button>
              `).join("")}
            </div>
          </div>
          <div class="timeline-list">${timelineHtml}</div>
        </div>
      </section>

      <section class="hud-frame accent-magenta">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("atlas_code"))}</span>
              <h2 class="section-title">${esc(ui("atlas_title"))}</h2>
              <p class="section-desc">${esc(ui("atlas_desc"))}</p>
            </div>
          </div>
          <div class="atlas-layout">
            <figure style="margin:0">
              <div class="atlas-full-frame">
                <img src="${atlasUrl}" alt="Halcyon-9 Neon Billboard Hologram Texture Atlas">
              </div>
              <figcaption class="mono-num" style="font-size:0.72rem;color:var(--ink-muted);margin-top:6px">${esc(ui("atlas_full"))} — billboard_holo_pack.png</figcaption>
            </figure>
            <div class="atlas-quads">
              ${ENUMS.atlasSigns.map((s) => `
                <div class="atlas-quad-card" style="border-top:2px solid ${s.color}">
                  <div class="atlas-quad-preview" role="img" aria-label="${esc(s[state.lang])}" style="background-image:url('${atlasUrl}');background-position:${s.pos}"></div>
                  <div class="mono-num" style="font-size:0.68rem;color:${s.color}">${esc(s.code)}</div>
                  <div style="font-size:0.8rem;color:var(--ink-primary)">${esc(s[state.lang])}</div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll("[data-district-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.world.selectedDistrict = btn.dataset.districtId;
        renderWorld();
      });
    });
    mount.querySelectorAll("[data-era]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.world.eraFilter = btn.dataset.era;
        renderWorld();
      });
    });
    mount.querySelectorAll("[data-jump-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab, true));
    });
  }

  /* ========================================================================
     9. TAB 2: CAST // 8인 군상극 + SVG Web + Native <dialog> Dossier
     ======================================================================== */
  function renderCast() {
    const mount = document.getElementById("mount-cast");
    if (!mount) return;

    const filtered = DATA.characters.filter((c) => {
      if (state.cast.factionFilter !== "all" && c.factionId !== state.cast.factionFilter) return false;
      if (state.cast.rarityFilter !== "all" && c.rarity !== state.cast.rarityFilter) return false;
      return true;
    });

    const cardsHtml = filtered.length ? filtered.map((c) => {
      const f = factionMap[c.factionId];
      const d = districtMap[c.districtId];
      const fc = safeHex(f && f.accentHex);
      return `
        <button type="button" class="cast-card" data-open-npc="${esc(c.id)}" style="--fac-accent:${fc}">
          <div class="cast-portrait-wrap">
            <img src="${esc(artSrc(c.portraitFile))}" alt="${esc(t(c.nameKey))}">
            <div class="cast-portrait-badges">
              <span class="chip rarity-${esc(c.rarity)}">${esc(c.rarity)}</span>
              <span class="chip" style="border-color:${fc};color:${fc};background:rgba(7,9,15,0.82)">${esc(f ? t(f.nameKey) : c.factionId)}</span>
            </div>
          </div>
          <div class="cast-card-body">
            <h3 class="cast-name">${esc(t(c.nameKey))}</h3>
            <div class="cast-role">${esc(t(c.roleKey))}</div>
            <div class="filter-row" style="margin-top:2px">
              <span class="chip">${esc(d ? t(d.nameKey) : c.districtId)}</span>
              <span class="chip violet">${esc(eLabel("skillType", c.partnerSkill.type))}</span>
            </div>
            <div class="cast-skill-strip">
              <span>${esc(t(c.partnerSkill.nameKey))}</span>
              <span>CD ${c.partnerSkill.cooldownSec}s</span>
            </div>
          </div>
        </button>
      `;
    }).join("") : `<div class="info-card">${esc(ui("no_results"))}</div>`;

    // Build interactive 8-node SVG Relationship Web
    const cx = 230, cy = 230, R = 165;
    const coords = {};
    DATA.characters.forEach((c, i) => {
      const ang = (Math.PI * 2 * i) / DATA.characters.length - Math.PI / 2;
      coords[c.id] = { x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) };
    });

    const drawnEdges = new Set();
    const edgesSvg = [];
    for (const c of DATA.characters) {
      for (const rel of c.relationships) {
        const edgeKey = [c.id, rel.targetId].sort().join("::");
        if (drawnEdges.has(edgeKey)) continue;
        drawnEdges.add(edgeKey);
        const p1 = coords[c.id];
        const p2 = coords[rel.targetId];
        if (!p1 || !p2) continue;
        const col = rel.weight >= 50 ? "#00F0FF" : rel.weight >= 0 ? "#10B981" : rel.weight >= -30 ? "#FFB800" : "#FF2E4C";
        const dash = rel.weight < 0 ? 'stroke-dasharray="5 4"' : "";
        edgesSvg.push(`<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${col}" stroke-opacity="0.58" stroke-width="${Math.max(1.4, Math.abs(rel.weight) / 28)}" ${dash}/>`);
      }
    }

    const nodesSvg = DATA.characters.map((c) => {
      const p = coords[c.id];
      const fc = safeHex(factionMap[c.factionId] && factionMap[c.factionId].accentHex);
      const shortName = t(c.nameKey).split(" ")[0];
      const ly = p.y < cy - 20 ? p.y - 26 : p.y > cy + 20 ? p.y + 34 : p.y + 34;
      return `
        <g class="rel-node-btn" data-open-npc="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(t(c.nameKey))} — ${esc(ui("open_dossier"))}">
          <circle class="node-ring" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="22" fill="#0B111C" stroke="${fc}" stroke-width="2.5"/>
          <text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" text-anchor="middle" fill="${fc}" font-size="11" font-family="monospace" font-weight="700">${esc(c.rarity)}</text>
          <text x="${p.x.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#E8EFFA" font-size="11" font-weight="600">${esc(shortName)}</text>
        </g>
      `;
    }).join("");

    mount.innerHTML = `
      <section class="hud-frame accent-magenta">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("cast_code"))}</span>
              <h2 class="section-title">${esc(ui("cast_title"))}</h2>
              <p class="section-desc">${esc(ui("cast_desc"))}</p>
            </div>
            <div class="filter-row">
              ${["all", "SSR", "SR"].map((r) => `
                <button type="button" class="filter-pill" data-cast-rarity="${r}" aria-pressed="${state.cast.rarityFilter === r}">
                  ${r === "all" ? esc(ui("rarity_all")) : r}
                </button>
              `).join("")}
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:16px">
            <button type="button" class="filter-pill" data-cast-faction="all" aria-pressed="${state.cast.factionFilter === "all"}">${esc(ui("filter_all"))}</button>
            ${DATA.factions.map((f) => `
              <button type="button" class="filter-pill" data-cast-faction="${esc(f.id)}" aria-pressed="${state.cast.factionFilter === f.id}">
                ${esc(t(f.nameKey))}
              </button>
            `).join("")}
          </div>
          <div class="cast-grid">${cardsHtml}</div>
        </div>
      </section>

      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("rel_web_code"))}</span>
              <h2 class="section-title">${esc(ui("rel_web_title"))}</h2>
              <p class="section-desc">${esc(ui("rel_web_desc"))}</p>
            </div>
          </div>
          <div class="rel-web-container">
            <svg viewBox="0 0 460 460" class="rel-web-svg" role="img" aria-label="8-character relationship graph">
              <circle cx="230" cy="230" r="165" fill="none" stroke="rgba(0,240,255,0.14)" stroke-dasharray="4 6"/>
              ${edgesSvg.join("")}
              ${nodesSvg}
            </svg>
            <div class="sub-grid-2">
              ${DATA.characters.map((c) => {
                const fc = safeHex(factionMap[c.factionId] && factionMap[c.factionId].accentHex);
                return `
                  <button type="button" class="rel-pill-btn" data-open-npc="${esc(c.id)}" style="border-left:3px solid ${fc}">
                    <img src="${esc(artSrc(c.portraitFile))}" alt="">
                    <div style="min-width:0">
                      <div style="font-weight:700;font-size:0.88rem;color:#fff">${esc(t(c.nameKey))}</div>
                      <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary)">${c.relationships.length} links · ${esc(c.rarity)}</div>
                    </div>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll("[data-cast-rarity]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cast.rarityFilter = btn.dataset.castRarity;
        renderCast();
      });
    });
    mount.querySelectorAll("[data-cast-faction]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cast.factionFilter = btn.dataset.castFaction;
        renderCast();
      });
    });
    mount.querySelectorAll("[data-open-npc]").forEach((el) => {
      el.addEventListener("click", () => openDossier(el.dataset.openNpc));
      if (el.tagName !== "BUTTON") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter") openDossier(el.dataset.openNpc);
          if (e.key === " ") e.preventDefault();
        });
        el.addEventListener("keyup", (e) => {
          if (e.key === " ") openDossier(el.dataset.openNpc);
        });
      }
    });
  }

  function openDossier(npcId) {
    const c = charMap[npcId];
    if (!c) return;
    state.cast.openNpcId = npcId;
    renderDossierContent();
    const dlg = document.getElementById("dossier-dialog");
    if (dlg && !dlg.open) dlg.showModal();
  }

  function renderDossierContent() {
    const c = charMap[state.cast.openNpcId];
    const body = document.getElementById("dossier-body");
    const kicker = document.getElementById("dossier-kicker");
    if (!c || !body) return;
    const f = factionMap[c.factionId];
    const d = districtMap[c.districtId];
    const fc = safeHex(f && f.accentHex);
    const arc = arcByNpc[c.id];
    const secretOpen = state.cast.revealedSecrets.has(c.id);

    if (kicker) {
      kicker.textContent = `DOSSIER // ${c.id.toUpperCase()} · ${c.rarity}`;
    }

    body.innerHTML = `
      <div class="dossier-header-grid" style="--fac-accent:${fc}">
        <img class="dossier-portrait" src="${esc(artSrc(c.portraitFile))}" alt="${esc(t(c.nameKey))}">
        <div>
          <div class="filter-row" style="margin-bottom:6px">
            <span class="chip rarity-${esc(c.rarity)}">${esc(c.rarity)}</span>
            <span class="chip" style="border-color:${fc};color:${fc}">${esc(f ? t(f.nameKey) : c.factionId)}</span>
            <span class="chip">${esc(d ? t(d.nameKey) : c.districtId)}</span>
          </div>
          <h1 id="dossier-title" class="dossier-name">${esc(t(c.nameKey))}</h1>
          <div style="color:var(--accent-cyan);font-size:0.95rem;margin-bottom:8px">${esc(t(c.roleKey))}</div>
          <p class="info-card-desc" style="color:var(--ink-primary)">${esc(t(c.bioKey))}</p>
        </div>
      </div>

      <div class="secret-box">
        <div class="info-card-head">
          <span class="mono-num" style="font-size:0.74rem;color:var(--accent-crimson);font-weight:700">${esc(t("ui.label.secret"))}</span>
          <button type="button" class="hud-btn magenta" id="btn-toggle-secret">${secretOpen ? esc(ui("hide_secret")) : esc(ui("reveal_secret"))}</button>
        </div>
        <p class="info-card-desc secret-text ${secretOpen ? "" : "redacted"}" style="color:#ffd8df">
          ${secretOpen ? esc(t(c.secretKey)) : esc(ui("secret_locked"))}
        </p>
      </div>

      <div class="sub-grid-2">
        <div class="info-card">
          <div class="section-code">${esc(t("ui.label.speech"))}</div>
          <p class="info-card-desc" style="color:var(--ink-primary)">${esc(t(c.speechStyleKey))}</p>
        </div>
        <div class="info-card" style="border-left:3px solid var(--accent-crimson)">
          <div class="section-code" style="color:var(--accent-crimson)">${esc(t("ui.label.betrayal"))}</div>
          <p class="info-card-desc" style="color:var(--ink-primary)">${esc(t(c.betrayalConditionKey))}</p>
        </div>
      </div>

      <div class="info-card" style="border-left:3px solid var(--accent-cyan)">
        <div class="info-card-head">
          <div>
            <div class="section-code">${esc(ui("partner_skill"))}</div>
            <div class="info-card-title" style="font-size:1.08rem">${esc(t(c.partnerSkill.nameKey))}</div>
          </div>
          <div class="filter-row">
            <span class="chip violet">${esc(ui("type_label"))}: ${esc(eLabel("skillType", c.partnerSkill.type))}</span>
            <span class="chip cyan">${esc(t("ui.label.cooldown"))}: ${c.partnerSkill.cooldownSec}s</span>
            <span class="chip amber">${esc(ui("power_label"))}: ${c.partnerSkill.power}</span>
          </div>
        </div>
        <p class="info-card-desc">${esc(t(c.partnerSkill.descKey))}</p>
      </div>

      ${arc ? `
        <div>
          <div class="section-code" style="margin-bottom:8px">${esc(ui("personal_arc"))} — ${esc(t(arc.titleKey))}</div>
          <div class="arc-stage-list">
            ${arc.stages.map((st, idx) => `
              <div class="arc-stage-card">
                <div class="info-card-head" style="margin-bottom:4px">
                  <div class="info-card-title">Stage ${idx + 1}: ${esc(t(st.titleKey))}</div>
                  <div class="filter-row">
                    ${st.setsFlags.map((fl) => `<span class="chip cyan">${esc(fl)}</span>`).join("")}
                    ${Object.entries(st.repDelta || {}).map(([fid, dv]) => `<span class="chip ${dv >= 0 ? "emerald" : "crimson"}">${esc(factionMap[fid] ? t(factionMap[fid].nameKey) : fid)} ${dv >= 0 ? "+" : ""}${dv}</span>`).join("")}
                    ${Object.entries(st.trustDelta || {}).map(([nid, dv]) => `<span class="chip amber">Trust ${dv >= 0 ? "+" : ""}${dv}</span>`).join("")}
                  </div>
                </div>
                <p class="info-card-desc">${esc(t(st.summaryKey))}</p>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div>
        <div class="section-code" style="margin-bottom:8px">${esc(ui("relationships"))}</div>
        <div class="rel-pill-grid">
          ${c.relationships.map((rel) => {
            const target = charMap[rel.targetId];
            if (!target) return "";
            const col = rel.weight >= 40 ? "#10B981" : rel.weight >= 0 ? "#00F0FF" : "#FF2E4C";
            return `
              <button type="button" class="rel-pill-btn" data-jump-npc="${esc(target.id)}" style="border-left:3px solid ${col}">
                <img src="${esc(artSrc(target.portraitFile))}" alt="">
                <div style="flex:1;min-width:0">
                  <div style="font-weight:700;font-size:0.88rem;color:#fff">${esc(t(target.nameKey))}</div>
                  <div class="mono-num" style="font-size:0.68rem;color:${col}">${esc(eLabel("relType", rel.type))} (${rel.weight >= 0 ? "+" : ""}${rel.weight})</div>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;

    const secBtn = document.getElementById("btn-toggle-secret");
    if (secBtn) {
      secBtn.addEventListener("click", () => {
        if (state.cast.revealedSecrets.has(c.id)) state.cast.revealedSecrets.delete(c.id);
        else state.cast.revealedSecrets.add(c.id);
        renderDossierContent();
      });
    }
    body.querySelectorAll("[data-jump-npc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cast.openNpcId = btn.dataset.jumpNpc;
        renderDossierContent();
        body.scrollTop = 0;
      });
    });
  }

  /* ========================================================================
     10. TAB 3: NET // 홀로-컴즈 & 엔딩 시뮬레이터
     ======================================================================== */
  function renderNet() {
    const mount = document.getElementById("mount-net");
    if (!mount) return;

    const dlg = dlgMap[state.net.activeDlgId] || DATA.dialogues[0];
    const currentNode = state.net.currentNodeId
      ? dlg.nodes.find((n) => n.id === state.net.currentNodeId)
      : null;

    const messagesHtml = state.net.history.map((m) => {
      const spChar = charMap[m.speaker];
      const spName = m.speaker === "player" ? "YOU" : spChar ? t(spChar.nameKey) : m.speaker;
      const avatar = spChar ? `<img class="msg-avatar" src="${esc(artSrc(spChar.portraitFile))}" alt="">` : "";
      return `
        <div class="msg-row ${m.isPlayer ? "player" : ""}">
          ${m.isPlayer ? "" : avatar}
          <div class="msg-bubble">
            <div class="msg-speaker">${esc(spName)}</div>
            <div>${esc(t(m.textKey))}</div>
          </div>
        </div>
      `;
    }).join("");

    const timerHtml = currentNode && currentNode.timedSec ? `
      <div class="timer-bar-wrap">
        <div class="info-card-head" style="font-family:var(--font-mono);font-size:0.68rem">
          <span style="color:var(--accent-amber)">⏱ ${esc(t("ui.label.timed_choice"))}: <span id="net-timer-sec">${state.net.timerSec.toFixed(1)}s / ${state.net.timerMax}s</span></span>
          <button type="button" class="nudge-btn" id="btn-timer-toggle">${state.net.timerPaused ? esc(ui("resume_timer")) : esc(ui("pause_timer"))}</button>
        </div>
        <div class="timer-track"><div class="timer-fill" id="net-timer-fill" style="width:${(state.net.timerSec / state.net.timerMax) * 100}%"></div></div>
      </div>
    ` : "";

    const choicesHtml = currentNode ? currentNode.choices.map((ch) => {
      const lpReq = ch.lifepathCheck;
      const lpOk = !lpReq || state.net.lifepath === lpReq;
      const scReq = ch.statCheck;
      const scCur = scReq ? (state.net.stats[scReq.stat] ?? 0) : 0;
      const scOk = !scReq || scCur >= scReq.dc;
      const locked = !lpOk || !scOk;
      const lpObj = lpReq ? DATA.quests.lifepathPrologues.find((x) => x.id === lpReq) : null;

      return `
        <button type="button" class="choice-btn ${locked ? "locked" : ""}" data-choice-id="${esc(ch.id)}">
          <div style="font-size:0.86rem;color:#fff;font-weight:600">${esc(t(ch.textKey))}</div>
          <div class="choice-tags">
            ${lpReq ? `<span class="chip ${lpOk ? "emerald" : "crimson"}">${esc(t("ui.label.lifepath_check"))}: ${esc(lpObj ? t(lpObj.nameKey) : lpReq)} [${lpOk ? esc(ui("check_pass")) : esc(ui("check_fail"))}]</span>` : ""}
            ${scReq ? `<span class="chip ${scOk ? "cyan" : "crimson"}">${esc(t("ui.label.stat_check"))}: ${esc(eLabel("statName", scReq.stat))} ${scCur}/${scReq.dc} [${scOk ? esc(ui("check_pass")) : esc(ui("check_fail"))}]</span>` : ""}
            ${(ch.setsFlags || []).map((fl) => `<span class="chip amber">FLAG: ${esc(fl)}</span>`).join("")}
            ${Object.entries(ch.factionRepDelta || {}).map(([fid, dv]) => `<span class="chip ${dv >= 0 ? "emerald" : "crimson"}">${esc(factionMap[fid] ? t(factionMap[fid].nameKey) : fid)} ${dv >= 0 ? "+" : ""}${dv}</span>`).join("")}
            ${Object.entries(ch.npcTrustDelta || {}).map(([nid, dv]) => `<span class="chip violet">${esc(charMap[nid] ? t(charMap[nid].nameKey).split(" ")[0] : nid)} ${dv >= 0 ? "+" : ""}${dv}</span>`).join("")}
          </div>
        </button>
      `;
    }).join("") : `
      <div class="info-card" style="border-color:var(--accent-cyan)">
        <div class="info-card-title" style="color:var(--accent-cyan)">${esc(t("ui.label.end_dialogue"))}</div>
        <p class="info-card-desc">${esc(ui("call_ended"))}</p>
        <div class="filter-row" style="margin-top:6px">
          <button type="button" class="hud-btn" id="btn-restart-call">${esc(ui("restart_call"))}</button>
        </div>
      </div>
    `;

    const { evals, resolvedId, usedFallback } = evaluateEndings();

    const endingsHtml = evals.map((ev) => {
      const e = ev.rule;
      const isActive = e.id === resolvedId;
      const cls = isActive ? "active-resolved" : ev.isEligible ? "eligible" : ev.forbiddenHit ? "blocked" : "";
      const pct = ev.total > 0 ? Math.round((ev.met / ev.total) * 100) : 0;
      const epiOpen = state.net.revealedEpilogues.has(e.id);
      const statusLabel = isActive
        ? (usedFallback ? ui("ending_fallback") : ui("ending_resolved"))
        : ev.isEligible ? ui("ending_eligible") : ev.forbiddenHit ? ui("ending_blocked") : ui("ending_locked");
      const statusClass = isActive && !usedFallback ? "amber" : ev.isEligible ? "emerald" : ev.forbiddenHit ? "crimson" : "cyan";

      return `
        <article class="ending-card ${cls}">
          <div class="info-card-head">
            <span class="chip ${statusClass}">P${e.priority} · ${ev.met}/${ev.total}</span>
            <button type="button" class="nudge-btn" data-toggle-epi="${esc(e.id)}">${epiOpen ? esc(ui("hide_epilogue")) : esc(ui("show_epilogue"))}</button>
          </div>
          <div style="font-family:var(--font-mono);font-size:0.66rem;color:${statusClass === "amber" ? "var(--accent-amber)" : statusClass === "emerald" ? "var(--accent-emerald)" : statusClass === "crimson" ? "var(--accent-crimson)" : "var(--ink-secondary)"}">${esc(statusLabel)}</div>
          <h3 class="info-card-title" style="font-size:1.08rem;color:#fff">${esc(t(e.titleKey))}</h3>
          <p class="info-card-desc">${esc(t(e.summaryKey))}</p>
          <div class="meter-track"><div class="meter-fill" style="width:${pct}%;--meter-color:${ev.forbiddenHit ? "#FF2E4C" : isActive && !usedFallback ? "#FFB800" : "#00F0FF"}"></div></div>
          <div style="display:flex;flex-direction:column;gap:4px;font-family:var(--font-mono);font-size:0.68rem">
            ${ev.checks.map((ck) => {
              if (ck.kind === "req_flag") return `<div style="color:${ck.ok ? "#5eead4" : "#9cb0c9"}">${ck.ok ? "✓" : "○"} ${esc(ui("req_flags"))}: ${esc(ck.label)}</div>`;
              if (ck.kind === "forbid_flag") return `<div style="color:${ck.ok ? "#9cb0c9" : "#ff788b"}">${ck.ok ? "✓" : "✕"} ${esc(ui("forbid_flags"))}: ${esc(ck.label)}</div>`;
              if (ck.kind === "rep") return `<div style="color:${ck.ok ? "#5eead4" : "#9cb0c9"}">${ck.ok ? "✓" : "○"} ${esc(factionMap[ck.fid] ? t(factionMap[ck.fid].nameKey) : ck.fid)}: ${ck.cur}/${ck.minVal}</div>`;
              return `<div style="color:${ck.ok ? "#5eead4" : "#9cb0c9"}">${ck.ok ? "✓" : "○"} ${esc(charMap[ck.nid] ? t(charMap[ck.nid].nameKey) : ck.nid)}: ${ck.cur}/${ck.minVal}</div>`;
            }).join("")}
          </div>
          ${epiOpen ? `<div style="padding:8px 10px;background:rgba(0,0,0,0.45);border-left:2px solid var(--accent-amber);font-size:0.82rem;color:#f3e8c8">${esc(t(e.epilogueKey))}</div>` : ""}
        </article>
      `;
    }).join("");

    mount.innerHTML = `
      <section class="hud-frame accent-cyan">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("net_code"))}</span>
              <h2 class="section-title">${esc(ui("net_title"))}</h2>
              <p class="section-desc">${esc(ui("net_desc"))}</p>
            </div>
            <button type="button" class="hud-btn ghost" id="btn-reset-narrative">${esc(ui("reset_narrative"))}</button>
          </div>

          <div class="net-grid">
            <!-- Left: 9:16 Mobile Holo-Comms Shell -->
            <div class="holophone-shell">
              <div class="holophone-notch">
                <span>● HOLO-COMMS OS</span>
                <span>9.42 GHz // ENC</span>
              </div>

              <div>
                <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary);margin-bottom:4px">${esc(ui("lifepath_label"))}</div>
                <div class="lifepath-strip">
                  ${DATA.quests.lifepathPrologues.map((lp) => `
                    <button type="button" class="lifepath-btn" data-lifepath="${esc(lp.id)}" aria-pressed="${state.net.lifepath === lp.id}">
                      ${esc(t(lp.nameKey))}
                    </button>
                  `).join("")}
                </div>
              </div>

              <div>
                <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary);margin-bottom:4px">${esc(ui("stats_label"))}</div>
                <div class="stat-sliders">
                  ${Object.keys(state.net.stats).map((sk) => `
                    <div class="stat-slider-row">
                      <label for="stat-${sk}"><span>${esc(eLabel("statName", sk))}</span><span>${state.net.stats[sk]}</span></label>
                      <input type="range" id="stat-${sk}" data-stat-key="${sk}" min="4" max="15" value="${state.net.stats[sk]}">
                    </div>
                  `).join("")}
                </div>
              </div>

              <div class="dlg-select-wrap">
                <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary)">${esc(ui("calls_label"))}</div>
                <div class="dlg-list-scroll">
                  ${DATA.dialogues.map((d, i) => {
                    const npc = charMap[d.npcId];
                    const done = state.net.completedDlgs.has(d.id);
                    return `
                      <button type="button" class="dlg-item-btn" data-dlg-id="${esc(d.id)}" aria-pressed="${d.id === dlg.id}">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                          <span class="mono-num" style="color:var(--accent-cyan)">${String(i + 1).padStart(2, "0")}</span>
                          ${esc(t(d.titleKey))}
                        </span>
                        <span class="chip ${done ? "emerald" : ""}">${done ? esc(ui("completed")) : esc(npc ? t(npc.nameKey).split(" ")[0] : d.npcId)}</span>
                      </button>
                    `;
                  }).join("")}
                </div>
              </div>

              ${timerHtml}

              <div class="chat-screen" id="net-chat-screen">
                ${messagesHtml}
              </div>

              <div class="mono-num" style="font-size:0.65rem;color:var(--ink-muted)">${esc(ui("force_unlock_note"))}</div>
              <div class="choice-stack">${choicesHtml}</div>
            </div>

            <!-- Right: Consequence Web & 3-Ending Evaluator -->
            <div class="consequence-col">
              <div>
                <div class="section-code" style="margin-bottom:8px">${esc(ui("endings_title"))}</div>
                <div class="endings-grid">${endingsHtml}</div>
              </div>

              <div class="info-card">
                <div class="section-code" style="margin-bottom:6px">${esc(ui("flag_board_title"))} (${state.net.flags.size}/${ALL_FLAGS.length})</div>
                <div class="flag-board">
                  ${ALL_FLAGS.map((fl) => `
                    <button type="button" class="flag-chip-btn ${FORBIDDEN_FLAGS.has(fl) ? "danger" : ""}" data-toggle-flag="${esc(fl)}" aria-pressed="${state.net.flags.has(fl)}">
                      ${state.net.flags.has(fl) ? "● " : "○ "}${esc(fl)}
                    </button>
                  `).join("")}
                </div>
              </div>

              <div class="rep-trust-grid">
                <div class="info-card">
                  <div class="section-code" style="margin-bottom:4px">${esc(ui("rep_title"))}</div>
                  ${DATA.factions.map((f) => {
                    const val = state.net.factionRep[f.id] ?? 0;
                    const tier = getRepTier(f.id, val);
                    const fc = safeHex(f.accentHex);
                    const pct = ((val + 100) / 200) * 100;
                    return `
                      <div class="meter-row">
                        <div class="meter-row-top">
                          <span style="color:${fc};font-weight:700">${esc(t(f.nameKey))}</span>
                          <div class="nudge-group">
                            <span class="chip">${esc(t(tier.labelKey))} · ×${tier.shopPriceModifier}</span>
                            <button type="button" class="nudge-btn" data-rep-nudge="${esc(f.id)}" data-delta="-10">-10</button>
                            <span class="mono-num" style="min-width:34px;text-align:center">${val > 0 ? "+" : ""}${val}</span>
                            <button type="button" class="nudge-btn" data-rep-nudge="${esc(f.id)}" data-delta="10">+10</button>
                          </div>
                        </div>
                        <div class="meter-track"><div class="meter-fill" style="width:${pct}%;--meter-color:${fc}"></div></div>
                      </div>
                    `;
                  }).join("")}
                </div>

                <div class="info-card">
                  <div class="section-code" style="margin-bottom:4px">${esc(ui("trust_title"))}</div>
                  ${DATA.characters.map((c) => {
                    const val = state.net.npcTrust[c.id] ?? 0;
                    const fc = safeHex(factionMap[c.factionId] && factionMap[c.factionId].accentHex);
                    return `
                      <div class="meter-row">
                        <div class="meter-row-top">
                          <span style="display:flex;align-items:center;gap:6px">
                            <img src="${esc(artSrc(c.portraitFile))}" alt="" width="22" height="22" style="object-fit:cover;border:1px solid ${fc}">
                            <span>${esc(t(c.nameKey))}</span>
                          </span>
                          <div class="nudge-group">
                            <button type="button" class="nudge-btn" data-trust-nudge="${esc(c.id)}" data-delta="-10">-10</button>
                            <span class="mono-num" style="min-width:28px;text-align:center">${val}</span>
                            <button type="button" class="nudge-btn" data-trust-nudge="${esc(c.id)}" data-delta="10">+10</button>
                          </div>
                        </div>
                        <div class="meter-track"><div class="meter-fill" style="width:${val}%;--meter-color:#FFB800"></div></div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>

              <div>
                <div class="section-code" style="margin-bottom:8px">${esc(ui("acts_title"))}</div>
                <div class="acts-grid">
                  ${DATA.quests.mainActs.map((act) => {
                    const litCount = act.keyFlags.filter((fl) => state.net.flags.has(fl)).length;
                    return `
                      <div class="info-card" style="border-top:2px solid var(--accent-cyan)">
                        <div class="info-card-head">
                          <div class="info-card-title">${esc(t(act.titleKey))}</div>
                          <span class="chip cyan">${litCount}/${act.keyFlags.length}</span>
                        </div>
                        <p class="info-card-desc">${esc(t(act.summaryKey))}</p>
                        <div class="filter-row" style="margin-top:4px">
                          ${act.keyFlags.map((fl) => `<span class="chip ${state.net.flags.has(fl) ? "emerald" : ""}">${esc(fl)}</span>`).join("")}
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    const chatEl = document.getElementById("net-chat-screen");
    if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;

    mount.querySelectorAll("[data-lifepath]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lp = btn.dataset.lifepath;
        state.net.lifepath = lp;
        state.net.factionRep = buildInitialRep(lp);
        showToast(`${ui("lifepath_label")}: ${t(DATA.quests.lifepathPrologues.find((x) => x.id === lp).nameKey)}`);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-stat-key]").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.net.stats[inp.dataset.statKey] = Number(inp.value);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-dlg-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        startDialogue(btn.dataset.dlgId);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-choice-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!currentNode) return;
        const ch = currentNode.choices.find((x) => x.id === btn.dataset.choiceId);
        if (!ch) return;
        state.net.history.push({ speaker: "player", textKey: ch.textKey, isPlayer: true });
        for (const fl of ch.setsFlags || []) state.net.flags.add(fl);
        for (const [fid, dv] of Object.entries(ch.factionRepDelta || {})) {
          state.net.factionRep[fid] = clamp((state.net.factionRep[fid] ?? 0) + dv, -100, 100);
        }
        for (const [nid, dv] of Object.entries(ch.npcTrustDelta || {})) {
          state.net.npcTrust[nid] = clamp((state.net.npcTrust[nid] ?? 0) + dv, 0, 100);
        }
        if (ch.nextNodeId) {
          state.net.currentNodeId = ch.nextNodeId;
          const next = dlg.nodes.find((n) => n.id === ch.nextNodeId);
          if (next) state.net.history.push({ speaker: next.speaker, textKey: next.textKey, isPlayer: next.speaker === "player" });
          setupTimerForNode(next);
        } else {
          state.net.currentNodeId = null;
          state.net.completedDlgs.add(dlg.id);
          setupTimerForNode(null);
        }
        renderNet();
      });
    });

    const tBtn = document.getElementById("btn-timer-toggle");
    if (tBtn) {
      tBtn.addEventListener("click", () => {
        state.net.timerPaused = !state.net.timerPaused;
        renderNet();
      });
    }

    const restartBtn = document.getElementById("btn-restart-call");
    if (restartBtn) {
      restartBtn.addEventListener("click", () => {
        startDialogue(dlg.id);
        renderNet();
      });
    }

    const resetBtn = document.getElementById("btn-reset-narrative");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.net.flags.clear();
        state.net.completedDlgs.clear();
        state.net.factionRep = buildInitialRep(state.net.lifepath);
        state.net.npcTrust = buildInitialTrust();
        startDialogue(dlg.id);
        showToast(ui("reset_narrative"));
        renderNet();
      });
    }

    mount.querySelectorAll("[data-toggle-flag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fl = btn.dataset.toggleFlag;
        if (state.net.flags.has(fl)) state.net.flags.delete(fl);
        else state.net.flags.add(fl);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-rep-nudge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fid = btn.dataset.repNudge;
        const delta = Number(btn.dataset.delta);
        state.net.factionRep[fid] = clamp((state.net.factionRep[fid] ?? 0) + delta, -100, 100);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-trust-nudge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nid = btn.dataset.trustNudge;
        const delta = Number(btn.dataset.delta);
        state.net.npcTrust[nid] = clamp((state.net.npcTrust[nid] ?? 0) + delta, 0, 100);
        renderNet();
      });
    });

    mount.querySelectorAll("[data-toggle-epi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const eid = btn.dataset.toggleEpi;
        if (state.net.revealedEpilogues.has(eid)) state.net.revealedEpilogues.delete(eid);
        else state.net.revealedEpilogues.add(eid);
        renderNet();
      });
    });
  }

  /* ========================================================================
     11. TAB 4: LOADOUT // 사이버웨어 & 퀵핵
     ======================================================================== */
  function computeLoadoutStats() {
    const totals = {
      hp: 100,
      armor: 0,
      ram: 10,
      critRate: 0.05,
      dpsBonus: 0,
      timeDilation: 0,
      blackwallResist: 0,
      qhRamCost: 0,
      qhBlackwallRisk: 0
    };
    for (const id of Object.values(state.loadout.slots)) {
      const cw = cwMap[id];
      if (!cw) continue;
      totals.hp += cw.stats.hp;
      totals.armor += cw.stats.armor;
      totals.ram += cw.stats.ram;
      totals.critRate += cw.stats.critRate;
      totals.dpsBonus += cw.stats.dpsBonus;
      totals.timeDilation += cw.stats.timeDilation;
      totals.blackwallResist += cw.stats.blackwallResist;
    }
    for (const id of state.loadout.quickhacks) {
      const qh = qhMap[id];
      if (!qh) continue;
      totals.qhRamCost += qh.ramCost;
      totals.qhBlackwallRisk += qh.blackwallRisk;
    }
    totals.netExposure = Math.max(0, totals.qhBlackwallRisk - totals.blackwallResist * 0.65);
    return totals;
  }

  function renderLoadout() {
    const mount = document.getElementById("mount-loadout");
    if (!mount) return;
    const stats = computeLoadoutStats();
    const ramOver = stats.qhRamCost > stats.ram;
    const bwState = stats.netExposure >= 0.25 ? "critical" : stats.netExposure >= 0.08 ? "caution" : "safe";
    const bwColor = bwState === "critical" ? "#FF2E4C" : bwState === "caution" ? "#FFB800" : "#10B981";

    const filteredCw = DATA.cyberware.filter((x) => {
      if (state.loadout.cwSlotFilter !== "all" && x.slot !== state.loadout.cwSlotFilter) return false;
      if (state.loadout.cwRarityFilter !== "all" && x.rarity !== state.loadout.cwRarityFilter) return false;
      if (state.loadout.cwSearch) {
        const q = state.loadout.cwSearch.toLowerCase();
        if (!t(x.nameKey).toLowerCase().includes(q) && !t(x.descKey).toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const filteredQh = DATA.quickhacks.filter((x) => {
      if (state.loadout.qhEffectFilter !== "all" && x.effectType !== state.loadout.qhEffectFilter) return false;
      if (state.loadout.qhRarityFilter !== "all" && x.rarity !== state.loadout.qhRarityFilter) return false;
      if (state.loadout.qhSearch) {
        const q = state.loadout.qhSearch.toLowerCase();
        if (!t(x.nameKey).toLowerCase().includes(q) && !t(x.descKey).toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const statBars = [
      { label: ui("stat_hp"), val: `${stats.hp}`, pct: (stats.hp / 650) * 100, col: "#10B981" },
      { label: ui("stat_armor"), val: `${stats.armor}`, pct: (stats.armor / 150) * 100, col: "#60A5FA" },
      { label: ui("stat_ram"), val: `${stats.ram}`, pct: (stats.ram / 30) * 100, col: "#00F0FF" },
      { label: ui("stat_crit"), val: fmtPct(stats.critRate, 0), pct: (stats.critRate / 0.65) * 100, col: "#FFB800" },
      { label: ui("stat_dps"), val: `+${fmtPct(stats.dpsBonus, 0)}`, pct: (stats.dpsBonus / 0.9) * 100, col: "#FF2A85" },
      { label: ui("stat_sande"), val: fmtPct(stats.timeDilation, 0), pct: Math.min(100, (stats.timeDilation / 0.85) * 100), col: "#A855F7" },
      { label: ui("stat_bw_res"), val: fmtPct(stats.blackwallResist, 0), pct: Math.min(100, stats.blackwallResist * 100), col: "#38BDF8" },
      { label: ui("stat_bw_risk"), val: fmtPct(stats.qhBlackwallRisk, 0), pct: Math.min(100, stats.qhBlackwallRisk * 100), col: "#FF2E4C" }
    ];

    mount.innerHTML = `
      <section class="hud-frame accent-cyan">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:16px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("loadout_code"))}</span>
              <h2 class="section-title">${esc(ui("loadout_title"))}</h2>
              <p class="section-desc">${esc(ui("loadout_desc"))}</p>
            </div>
            <div class="filter-row">
              <button type="button" class="hud-btn ghost" data-preset="default">${esc(ui("preset_default"))}</button>
              <button type="button" class="hud-btn magenta" data-preset="netrunner">${esc(ui("preset_netrunner"))}</button>
              <button type="button" class="hud-btn" data-preset="ghost">${esc(ui("preset_ghost"))}</button>
              <button type="button" class="hud-btn ghost" data-preset="clear">${esc(ui("preset_clear"))}</button>
            </div>
          </div>

          <div class="loadout-top-grid">
            <div style="display:flex;flex-direction:column;gap:14px">
              <div>
                <div class="section-code" style="margin-bottom:6px">${esc(ui("cw_slots"))}</div>
                <div class="slots-grid-cw">
                  ${["neural_os", "sandevistan", "optics", "frame"].map((slot) => {
                    const cw = cwMap[state.loadout.slots[slot]];
                    const sc = cw ? (cw.rarity === "SSR" ? "#FFB800" : cw.rarity === "SR" ? "#00F0FF" : "#94A3B8") : "#475569";
                    return `
                      <div class="equip-slot ${cw ? "filled" : ""}" style="--slot-color:${sc}">
                        <div class="info-card-head">
                          <span class="mono-num" style="font-size:0.68rem;color:var(--ink-muted)">${esc(eLabel("cwSlot", slot))}</span>
                          ${cw ? `<span class="chip rarity-${esc(cw.rarity)}">${esc(cw.rarity)}</span>` : ""}
                        </div>
                        ${cw ? `
                          <div style="font-weight:700;color:#fff;font-size:0.9rem">${esc(t(cw.nameKey))}</div>
                          <button type="button" class="nudge-btn" style="align-self:flex-start;margin-top:auto" data-unequip-cw="${esc(slot)}">${esc(ui("unequip"))}</button>
                        ` : `<div class="info-card-desc">${esc(ui("empty_slot"))}</div>`}
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>

              <div>
                <div class="section-code" style="margin-bottom:6px">${esc(ui("qh_slots"))}</div>
                <div class="slots-grid-qh">
                  ${[0, 1, 2].map((idx) => {
                    const qh = qhMap[state.loadout.quickhacks[idx]];
                    const sc = qh ? (qh.rarity === "SSR" ? "#FFB800" : qh.rarity === "SR" ? "#00F0FF" : "#94A3B8") : "#475569";
                    return `
                      <div class="equip-slot ${qh ? "filled" : ""}" style="--slot-color:${sc}">
                        <div class="info-card-head">
                          <span class="mono-num" style="font-size:0.68rem;color:var(--ink-muted)">SLOT 0${idx + 1}</span>
                          ${qh ? `<span class="chip cyan">${qh.ramCost} RAM</span>` : ""}
                        </div>
                        ${qh ? `
                          <div style="font-weight:700;color:#fff;font-size:0.86rem">${esc(t(qh.nameKey))}</div>
                          <button type="button" class="nudge-btn" style="align-self:flex-start;margin-top:auto" data-unequip-qh="${idx}">${esc(ui("unequip"))}</button>
                        ` : `<div class="info-card-desc" style="font-size:0.78rem">${esc(ui("empty_slot"))}</div>`}
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            </div>

            <div class="info-card" style="justify-content:space-between;gap:14px">
              <div class="info-card-head">
                <span class="section-code">${esc(ui("live_stats"))}</span>
                <span class="chip" style="border-color:${bwColor};color:${bwColor}">${esc(ui("bw_exposure"))}: ${esc(ui("bw_" + bwState))} (${fmtPct(stats.netExposure, 0)})</span>
              </div>
              <div class="stat-bars-grid">
                ${statBars.map((sb) => `
                  <div>
                    <div class="info-card-head" style="font-family:var(--font-mono);font-size:0.74rem;margin-bottom:3px">
                      <span style="color:var(--ink-secondary)">${esc(sb.label)}</span>
                      <span style="color:${sb.col};font-weight:700">${esc(sb.val)}</span>
                    </div>
                    <div class="meter-track"><div class="meter-fill" style="width:${clamp(sb.pct, 0, 100)}%;--meter-color:${sb.col}"></div></div>
                  </div>
                `).join("")}
              </div>
              <div class="info-card-head" style="padding-top:8px;border-top:1px solid var(--line-subtle)">
                <span class="mono-num" style="font-size:0.78rem;color:${ramOver ? "var(--accent-crimson)" : "var(--ink-primary)"}">
                  ${esc(ui("ram_usage"))}: <strong>${stats.qhRamCost} / ${stats.ram}</strong>
                </span>
                ${ramOver ? `<span class="chip crimson">${esc(ui("ram_overflow"))}</span>` : `<span class="chip emerald">SYNC OK</span>`}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <h2 class="section-title">${esc(ui("cw_catalog"))}</h2>
            <div class="filter-row">
              <input type="search" class="hud-input" id="cw-search-input" value="${esc(state.loadout.cwSearch)}" placeholder="${esc(ui("search_placeholder"))}" aria-label="Search cyberware">
              ${["all", "R", "SR", "SSR"].map((r) => `<button type="button" class="filter-pill" data-cw-rarity="${r}" aria-pressed="${state.loadout.cwRarityFilter === r}">${r === "all" ? esc(ui("rarity_all")) : r}</button>`).join("")}
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:14px">
            ${["all", "neural_os", "sandevistan", "optics", "frame"].map((sl) => `
              <button type="button" class="filter-pill" data-cw-slot="${sl}" aria-pressed="${state.loadout.cwSlotFilter === sl}">
                ${sl === "all" ? esc(ui("filter_all")) : esc(eLabel("cwSlot", sl))}
              </button>
            `).join("")}
          </div>
          <div class="catalog-grid">
            ${filteredCw.length ? filteredCw.map((cw) => {
              const eq = state.loadout.slots[cw.slot] === cw.id;
              const gc = cw.rarity === "SSR" ? "#FFB800" : cw.rarity === "SR" ? "#00F0FF" : "#64748B";
              return `
                <article class="gear-card ${eq ? "equipped" : ""}" style="--gear-accent:${gc}">
                  <div class="info-card-head">
                    <span class="chip rarity-${esc(cw.rarity)}">${esc(cw.rarity)}</span>
                    <span class="chip">${esc(eLabel("cwSlot", cw.slot))}</span>
                  </div>
                  <div class="info-card-title">${esc(t(cw.nameKey))}</div>
                  <p class="info-card-desc">${esc(t(cw.descKey))}</p>
                  <div class="gear-stats-mini">
                    ${cw.stats.hp ? `<span class="chip emerald">HP+${cw.stats.hp}</span>` : ""}
                    ${cw.stats.armor ? `<span class="chip">ARM+${cw.stats.armor}</span>` : ""}
                    ${cw.stats.ram ? `<span class="chip cyan">RAM+${cw.stats.ram}</span>` : ""}
                    ${cw.stats.critRate ? `<span class="chip amber">CRIT+${fmtPct(cw.stats.critRate, 0)}</span>` : ""}
                    ${cw.stats.dpsBonus ? `<span class="chip magenta">DPS+${fmtPct(cw.stats.dpsBonus, 0)}</span>` : ""}
                    ${cw.stats.timeDilation ? `<span class="chip violet">TD ${fmtPct(cw.stats.timeDilation, 0)}</span>` : ""}
                    ${cw.stats.blackwallResist ? `<span class="chip cyan">BWR+${fmtPct(cw.stats.blackwallResist, 0)}</span>` : ""}
                  </div>
                  <div class="info-card-head" style="margin-top:auto;padding-top:6px;border-top:1px dashed var(--line-subtle)">
                    <span class="mono-num" style="font-size:0.68rem;color:var(--ink-muted)">Craft ${cw.craftShardCost} / Salv ${cw.salvageShardValue}</span>
                    <button type="button" class="hud-btn ${eq ? "ghost" : "primary"}" data-equip-cw="${esc(cw.id)}">${eq ? esc(ui("equipped")) : esc(ui("equip"))}</button>
                  </div>
                </article>
              `;
            }).join("") : `<div class="info-card">${esc(ui("no_results"))}</div>`}
          </div>
        </div>
      </section>

      <section class="hud-frame accent-magenta">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <h2 class="section-title">${esc(ui("qh_catalog"))}</h2>
            <div class="filter-row">
              <input type="search" class="hud-input" id="qh-search-input" value="${esc(state.loadout.qhSearch)}" placeholder="${esc(ui("search_placeholder"))}" aria-label="Search quickhacks">
              ${["all", "R", "SR", "SSR"].map((r) => `<button type="button" class="filter-pill" data-qh-rarity="${r}" aria-pressed="${state.loadout.qhRarityFilter === r}">${r === "all" ? esc(ui("rarity_all")) : r}</button>`).join("")}
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:14px">
            ${["all", "damage", "control", "stealth", "hijack", "purge"].map((ef) => `
              <button type="button" class="filter-pill" data-qh-effect="${ef}" aria-pressed="${state.loadout.qhEffectFilter === ef}">
                ${ef === "all" ? esc(ui("filter_all")) : esc(eLabel("qhEffect", ef))}
              </button>
            `).join("")}
          </div>
          <div class="catalog-grid">
            ${filteredQh.length ? filteredQh.map((qh) => {
              const eq = state.loadout.quickhacks.includes(qh.id);
              const gc = qh.rarity === "SSR" ? "#FFB800" : qh.rarity === "SR" ? "#00F0FF" : "#64748B";
              return `
                <article class="gear-card ${eq ? "equipped" : ""}" style="--gear-accent:${gc}">
                  <div class="info-card-head">
                    <span class="chip rarity-${esc(qh.rarity)}">${esc(qh.rarity)}</span>
                    <span class="chip violet">${esc(eLabel("qhEffect", qh.effectType))}</span>
                  </div>
                  <div class="info-card-title">${esc(t(qh.nameKey))}</div>
                  <p class="info-card-desc">${esc(t(qh.descKey))}</p>
                  <div class="gear-stats-mini">
                    <span class="chip cyan">${esc(t("ui.label.ram_cost"))} ${qh.ramCost}</span>
                    <span class="chip">${esc(ui("upload_time"))} ${qh.uploadTimeSec}s</span>
                    <span class="chip">${esc(t("ui.label.cooldown"))} ${qh.cooldownSec}s</span>
                    ${qh.baseDamage ? `<span class="chip magenta">${esc(ui("base_dmg"))} ${qh.baseDamage}</span>` : ""}
                    ${qh.blackwallRisk > 0 ? `<span class="chip crimson">${esc(ui("bw_risk"))} ${fmtPct(qh.blackwallRisk, 0)}</span>` : `<span class="chip emerald">${esc(ui("bw_safe"))}</span>`}
                  </div>
                  <div class="info-card-head" style="margin-top:auto;padding-top:6px;border-top:1px dashed var(--line-subtle)">
                    <span class="mono-num" style="font-size:0.68rem;color:var(--ink-muted)">Craft ${qh.craftShardCost} / Salv ${qh.salvageShardValue}</span>
                    <button type="button" class="hud-btn ${eq ? "ghost" : "primary"}" data-equip-qh="${esc(qh.id)}">${eq ? esc(ui("unequip")) : esc(ui("equip"))}</button>
                  </div>
                </article>
              `;
            }).join("") : `<div class="info-card">${esc(ui("no_results"))}</div>`}
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.dataset.preset;
        if (p === "default") {
          state.loadout.slots = { neural_os: "cw_os_street_deck_mk2", sandevistan: "cw_sande_reflex_chip", optics: "cw_opt_kiro_lite", frame: "cw_frm_dock_subdermal" };
          state.loadout.quickhacks = ["qh_overheat", "qh_optic_reboot", "qh_ping_ghost"];
        } else if (p === "netrunner") {
          state.loadout.slots = { neural_os: "cw_os_nyx_whisper", sandevistan: "cw_sande_watch_tempo", optics: "cw_opt_oracle_eye", frame: "cw_frm_aegis_orbital" };
          state.loadout.quickhacks = ["qh_blackwall_lance", "qh_nyx_puppet", "qh_soul_firewall"];
        } else if (p === "ghost") {
          state.loadout.slots = { neural_os: "cw_os_kagura_sovereign", sandevistan: "cw_sande_zero_hour", optics: "cw_opt_solis_broker", frame: "cw_frm_chrome_carapace" };
          state.loadout.quickhacks = ["qh_memory_wipe", "qh_cyber_purge", "qh_synapse_burn"];
        } else {
          state.loadout.slots = { neural_os: null, sandevistan: null, optics: null, frame: null };
          state.loadout.quickhacks = [];
        }
        renderLoadout();
      });
    });

    mount.querySelectorAll("[data-unequip-cw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.loadout.slots[btn.dataset.unequipCw] = null;
        renderLoadout();
      });
    });
    mount.querySelectorAll("[data-unequip-qh]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.loadout.quickhacks.splice(Number(btn.dataset.unequipQh), 1);
        renderLoadout();
      });
    });
    mount.querySelectorAll("[data-equip-cw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cw = cwMap[btn.dataset.equipCw];
        if (!cw) return;
        state.loadout.slots[cw.slot] = cw.id;
        showToast(`${ui("equip")}: ${t(cw.nameKey)}`);
        renderLoadout();
      });
    });
    mount.querySelectorAll("[data-equip-qh]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.equipQh;
        const idx = state.loadout.quickhacks.indexOf(id);
        if (idx >= 0) {
          state.loadout.quickhacks.splice(idx, 1);
        } else {
          if (state.loadout.quickhacks.length >= 3) state.loadout.quickhacks.shift();
          state.loadout.quickhacks.push(id);
        }
        renderLoadout();
      });
    });

    mount.querySelectorAll("[data-cw-slot]").forEach((btn) => btn.addEventListener("click", () => { state.loadout.cwSlotFilter = btn.dataset.cwSlot; renderLoadout(); }));
    mount.querySelectorAll("[data-cw-rarity]").forEach((btn) => btn.addEventListener("click", () => { state.loadout.cwRarityFilter = btn.dataset.cwRarity; renderLoadout(); }));
    mount.querySelectorAll("[data-qh-effect]").forEach((btn) => btn.addEventListener("click", () => { state.loadout.qhEffectFilter = btn.dataset.qhEffect; renderLoadout(); }));
    mount.querySelectorAll("[data-qh-rarity]").forEach((btn) => btn.addEventListener("click", () => { state.loadout.qhRarityFilter = btn.dataset.qhRarity; renderLoadout(); }));

    const cwS = document.getElementById("cw-search-input");
    if (cwS) cwS.addEventListener("input", () => {
      const pos = cwS.selectionStart;
      state.loadout.cwSearch = cwS.value;
      renderLoadout();
      const el = document.getElementById("cw-search-input");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
    const qhS = document.getElementById("qh-search-input");
    if (qhS) qhS.addEventListener("input", () => {
      const pos = qhS.selectionStart;
      state.loadout.qhSearch = qhS.value;
      renderLoadout();
      const el = document.getElementById("qh-search-input");
      if (el) { el.focus(); el.setSelectionRange(pos, pos); }
    });
  }

  /* ========================================================================
     12. TAB 5: LIVEOPS // Fair-Play Gacha, Craft, Daily Gigs & Season Pass
     ======================================================================== */
  function resolveCatalogItemName(itemId, itemType) {
    if (itemType === "cyberware" || cwMap[itemId]) return t(cwMap[itemId].nameKey);
    if (itemType === "quickhack" || qhMap[itemId]) return t(qhMap[itemId].nameKey);
    if (itemType === "partner" || charMap[itemId]) return t(charMap[itemId].nameKey);
    return itemId;
  }

  function runPullOne() {
    const lo = state.liveops;
    const banner = bannerMap[lo.bannerId];
    const cfg = DATA.liveops.economy.pity;
    const salvage = DATA.liveops.economy.salvageValues;
    const featuredSet = new Set(banner.featuredSsrIds);
    const pool = banner.pool.map((e) => ({ ...e, isFeatured: featuredSet.has(e.itemId) }));

    const pullNum = lo.pity.pullsSinceLastSsr + 1;
    const srPullNum = lo.pity.pullsSinceLastSr + 1;
    const ssrProb = computeSsrProbability(pullNum);
    const roll = lo.rng.nextDouble();

    let chosenRarity = "R";
    let wasHardPity = false;
    let wasSoftPity = false;
    let wasSrGuarantee = false;

    if (pullNum >= cfg.hardPity) {
      chosenRarity = "SSR";
      wasHardPity = true;
    } else if (roll < ssrProb) {
      chosenRarity = "SSR";
      wasSoftPity = pullNum >= cfg.softPityStart;
    } else if (srPullNum >= cfg.srGuaranteeInterval) {
      chosenRarity = "SR";
      wasSrGuarantee = true;
    } else if (roll < ssrProb + cfg.srBaseRate) {
      chosenRarity = "SR";
    }

    const featured = pool.filter((x) => x.rarity === chosenRarity && x.isFeatured);
    const standard = pool.filter((x) => x.rarity === chosenRarity && !x.isFeatured);
    let chosen;
    if (chosenRarity === "SSR" && featured.length > 0) {
      if (lo.pity.guaranteedFeaturedSsr) {
        lo.pity.guaranteedFeaturedSsr = false;
        chosen = featured[lo.rng.nextInt(featured.length)];
      } else if (standard.length === 0 || lo.rng.nextDouble() < 0.5) {
        lo.pity.guaranteedFeaturedSsr = false;
        chosen = featured[lo.rng.nextInt(featured.length)];
      } else {
        lo.pity.guaranteedFeaturedSsr = true;
        chosen = standard[lo.rng.nextInt(standard.length)];
      }
    } else if (featured.length > 0 && standard.length > 0) {
      chosen = lo.rng.nextDouble() < 0.5
        ? featured[lo.rng.nextInt(featured.length)]
        : standard[lo.rng.nextInt(standard.length)];
    } else if (featured.length > 0) {
      chosen = featured[lo.rng.nextInt(featured.length)];
    } else if (standard.length > 0) {
      chosen = standard[lo.rng.nextInt(standard.length)];
    } else {
      chosen = pool[lo.rng.nextInt(pool.length)];
    }

    if (chosen.rarity === "SSR") {
      lo.pity.pullsSinceLastSsr = 0;
      lo.pity.pullsSinceLastSr = 0;
    } else if (chosen.rarity === "SR") {
      lo.pity.pullsSinceLastSsr = pullNum;
      lo.pity.pullsSinceLastSr = 0;
    } else {
      lo.pity.pullsSinceLastSsr = pullNum;
      lo.pity.pullsSinceLastSr = srPullNum;
    }
    lo.pity.totalPulls += 1;

    const isDupe = lo.owned.has(chosen.itemId);
    let shards = 0;
    if (isDupe) {
      shards = salvage[chosen.rarity] || 15;
      lo.chromeShards += shards;
    } else {
      lo.owned.add(chosen.itemId);
    }

    return {
      itemId: chosen.itemId,
      itemType: chosen.itemType,
      rarity: chosen.rarity,
      isFeatured: chosen.isFeatured,
      isDupe,
      shards,
      wasSoftPity,
      wasHardPity,
      wasSrGuarantee,
      pullNum,
      totalPullIndex: lo.pity.totalPulls,
      ssrProb
    };
  }

  function renderPityCurveSvg() {
    const W = 460, H = 170, padL = 38, padR = 16, padT = 16, padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const xOf = (p) => padL + ((p - 1) / 79) * innerW;
    const yOf = (prob) => padT + (1 - prob) * innerH;

    const pts = [];
    for (let p = 1; p <= 80; p++) {
      pts.push(`${xOf(p).toFixed(1)},${yOf(computeSsrProbability(p)).toFixed(1)}`);
    }
    const nextPull = Math.min(80, state.liveops.pity.pullsSinceLastSsr + 1);
    const curProb = computeSsrProbability(nextPull);
    const cx = xOf(nextPull), cy = yOf(curProb);

    return `
      <svg viewBox="0 0 ${W} ${H}" class="pity-curve-svg" role="img" aria-label="SSR probability curve from pull 1 to 80">
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="rgba(148,179,214,0.35)"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="rgba(148,179,214,0.35)"/>
        <line x1="${xOf(65).toFixed(1)}" y1="${padT}" x2="${xOf(65).toFixed(1)}" y2="${H - padB}" stroke="#FFB800" stroke-dasharray="3 4" opacity="0.7"/>
        <text x="${xOf(65).toFixed(1)}" y="${padT + 10}" fill="#FFB800" font-size="9" font-family="monospace" text-anchor="end">Soft 65 </text>
        <text x="${padL - 5}" y="${yOf(1) + 3}" fill="#9cb0c9" font-size="9" font-family="monospace" text-anchor="end">100%</text>
        <text x="${padL - 5}" y="${yOf(0.5) + 3}" fill="#9cb0c9" font-size="9" font-family="monospace" text-anchor="end">50%</text>
        <text x="${padL - 5}" y="${yOf(0) + 3}" fill="#9cb0c9" font-size="9" font-family="monospace" text-anchor="end">0%</text>
        <text x="${xOf(1)}" y="${H - 8}" fill="#9cb0c9" font-size="9" font-family="monospace">1</text>
        <text x="${xOf(40)}" y="${H - 8}" fill="#9cb0c9" font-size="9" font-family="monospace" text-anchor="middle">40</text>
        <text x="${xOf(80)}" y="${H - 8}" fill="#9cb0c9" font-size="9" font-family="monospace" text-anchor="end">80</text>
        <polyline fill="none" stroke="#00F0FF" stroke-width="2.2" points="${pts.join(" ")}"/>
        <line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${H - padB}" stroke="#FF2A85" stroke-dasharray="2 3"/>
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#FF2A85" stroke="#fff" stroke-width="1.5"/>
      </svg>
    `;
  }

  function renderRewardSummary(obj) {
    if (!obj) return "";
    const parts = [];
    if (obj.credits) parts.push(`${fmtInt(obj.credits)} CR`);
    if (obj.neuralKeys) parts.push(`${obj.neuralKeys} Keys`);
    if (obj.chromeShards) parts.push(`${obj.chromeShards} Shards`);
    if (obj.cosmetic) parts.push(`★ ${eLabel("cosmetic", obj.cosmetic)}`);
    return parts.join(" · ");
  }

  function renderLiveops() {
    const mount = document.getElementById("mount-liveops");
    if (!mount) return;
    const lo = state.liveops;
    const banner = bannerMap[lo.bannerId];
    const nextPull = Math.min(80, lo.pity.pullsSinceLastSsr + 1);
    const nextProb = computeSsrProbability(nextPull);
    const unlockedTier = Math.min(30, Math.floor(lo.seasonXp / 1000));
    const dailyGigs = generateDailyGigs(lo.gigDate);

    const craftList = ALL_CRAFTABLE.filter((item) => {
      if (lo.craftTypeFilter !== "all" && item.itemType !== lo.craftTypeFilter) return false;
      if (lo.craftRarityFilter !== "all" && item.rarity !== lo.craftRarityFilter) return false;
      if (lo.craftUnownedOnly && lo.owned.has(item.itemId)) return false;
      return true;
    });

    mount.innerHTML = `
      <section class="hud-frame accent-amber">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <div class="section-title-group">
              <span class="section-code">${esc(ui("liveops_code"))}</span>
              <h2 class="section-title">${esc(ui("liveops_title"))}</h2>
              <p class="section-desc">${esc(ui("liveops_desc"))}</p>
            </div>
            <div class="filter-row">
              <button type="button" class="hud-btn amber" id="btn-add-keys">${esc(ui("add_keys"))}</button>
              <button type="button" class="hud-btn" id="btn-add-shards">${esc(ui("add_shards"))}</button>
              <button type="button" class="hud-btn ghost" id="btn-reset-gacha">${esc(ui("reset_sim"))}</button>
            </div>
          </div>

          <div class="currency-bar" style="margin-bottom:18px">
            <div class="currency-tile" style="--cur-color:#FFB800">
              <div class="telemetry-label">${esc(t("currency.credits.name"))}</div>
              <div class="telemetry-val mono-num">${fmtInt(lo.credits)}</div>
            </div>
            <div class="currency-tile" style="--cur-color:#00F0FF">
              <div class="telemetry-label">${esc(t("currency.neural_keys.name"))}</div>
              <div class="telemetry-val mono-num">${fmtInt(lo.neuralKeys)}</div>
            </div>
            <div class="currency-tile" style="--cur-color:#FF2A85">
              <div class="telemetry-label">${esc(t("currency.chrome_shards.name"))}</div>
              <div class="telemetry-val mono-num">${fmtInt(lo.chromeShards)}</div>
            </div>
            <div class="currency-tile" style="--cur-color:#10B981">
              <div class="telemetry-label">${esc(t("currency.season_xp.name"))}</div>
              <div class="telemetry-val mono-num">${fmtInt(lo.seasonXp)} <span style="font-size:0.85rem;color:var(--ink-secondary)">(T${unlockedTier}/30)</span></div>
            </div>
            <div class="currency-tile" style="--cur-color:#A855F7">
              <div class="telemetry-label">${esc(ui("owned_count"))}</div>
              <div class="telemetry-val mono-num">${lo.owned.size} / ${ALL_CRAFTABLE.length}</div>
            </div>
          </div>

          <div class="gacha-layout">
            <div style="display:flex;flex-direction:column;gap:14px">
              <div class="banner-tabs">
                ${DATA.liveops.banners.map((b) => `
                  <button type="button" class="banner-btn" data-banner-id="${esc(b.id)}" aria-pressed="${b.id === lo.bannerId}">
                    <span class="mono-num" style="font-size:0.68rem;color:var(--accent-cyan)">${b.pool.length} ITEMS · ${b.featuredSsrIds.length} RATE-UP</span>
                    <span style="font-weight:700;font-size:1rem;color:#fff">${esc(t(b.nameKey))}</span>
                    <span class="info-card-desc" style="font-size:0.78rem">${esc(t(b.descKey))}</span>
                  </button>
                `).join("")}
              </div>

              <div class="info-card">
                <div class="section-code" style="margin-bottom:6px">${esc(ui("featured_ssr"))}</div>
                <div class="filter-row">
                  ${banner.featuredSsrIds.map((fid) => {
                    const ch = charMap[fid];
                    return `<span class="chip rarity-SSR" style="padding:4px 8px">
                      ${ch ? `<img src="${esc(artSrc(ch.portraitFile))}" alt="" width="18" height="18" style="object-fit:cover;border-radius:2px">` : ""}
                      ${esc(resolveCatalogItemName(fid, ch ? "partner" : undefined))}
                    </span>`;
                  }).join("")}
                </div>
              </div>

              <div class="filter-row">
                <button type="button" class="hud-btn primary" id="btn-pull-1">${esc(ui("pull_1"))} (1 Key)</button>
                <button type="button" class="hud-btn magenta" id="btn-pull-10">${esc(ui("pull_10"))} (10 Keys)</button>
                <button type="button" class="hud-btn ghost" id="btn-reseed">${esc(ui("reseed"))}</button>
                <span class="mono-num" style="font-size:0.72rem;color:var(--ink-muted)">${esc(ui("seed_label"))}: ${esc(lo.seed.toString())}</span>
              </div>

              <div>
                <div class="section-code" style="margin-bottom:6px">${esc(ui("last_results"))} (${lo.pity.totalPulls} total)</div>
                ${lo.lastResults.length ? `
                  <div class="pull-results-grid">
                    ${lo.lastResults.map((r) => `
                      <div class="pull-card p-${esc(r.rarity)}">
                        <div class="info-card-head">
                          <span class="chip rarity-${esc(r.rarity)}">${esc(r.rarity)}</span>
                          <span class="mono-num" style="font-size:0.65rem;color:var(--ink-muted)">#${r.totalPullIndex}</span>
                        </div>
                        <div style="font-weight:700;font-size:0.86rem;color:#fff">${esc(resolveCatalogItemName(r.itemId, r.itemType))}</div>
                        <div class="choice-tags">
                          ${r.isDupe ? `<span class="chip amber">${esc(ui("tag_dupe"))} +${r.shards}</span>` : `<span class="chip emerald">${esc(ui("tag_new"))}</span>`}
                          ${r.isFeatured ? `<span class="chip magenta">${esc(ui("tag_featured"))}</span>` : ""}
                          ${r.wasHardPity ? `<span class="chip crimson">${esc(ui("tag_hard"))}</span>` : ""}
                          ${r.wasSoftPity ? `<span class="chip amber">${esc(ui("tag_soft"))}</span>` : ""}
                          ${r.wasSrGuarantee ? `<span class="chip cyan">${esc(ui("tag_sr_guar"))}</span>` : ""}
                        </div>
                      </div>
                    `).join("")}
                  </div>
                ` : `<div class="info-card info-card-desc">${esc(ui("no_pulls_yet"))}</div>`}
              </div>
            </div>

            <div class="info-card" style="gap:12px">
              <div class="info-card-head">
                <span class="section-code">${esc(ui("pity_counter"))}</span>
                <span class="mono-num" style="font-size:1.15rem;font-weight:700;color:${lo.pity.pullsSinceLastSsr >= 64 ? "var(--accent-amber)" : "var(--accent-cyan)"}">${lo.pity.pullsSinceLastSsr} / 80</span>
              </div>
              <div class="meter-track"><div class="meter-fill" style="width:${(lo.pity.pullsSinceLastSsr / 80) * 100}%;--meter-color:${lo.pity.pullsSinceLastSsr >= 64 ? "#FFB800" : "#00F0FF"}"></div></div>

              <div class="sub-grid-2">
                <div>
                  <div class="mono-num" style="font-size:0.7rem;color:var(--ink-secondary)">${esc(ui("next_ssr_prob"))} (#${nextPull})</div>
                  <div style="font-family:var(--font-display);font-size:1.35rem;color:#fff">${fmtPct(nextProb, 1)}</div>
                </div>
                <div>
                  <div class="mono-num" style="font-size:0.7rem;color:var(--ink-secondary)">${esc(ui("sr_pity_counter"))}</div>
                  <div style="font-family:var(--font-display);font-size:1.35rem;color:var(--accent-cyan)">${lo.pity.pullsSinceLastSr} / 10</div>
                </div>
              </div>

              <div class="chip ${lo.pity.guaranteedFeaturedSsr ? "amber" : "cyan"}" style="align-self:flex-start">
                ${esc(ui("featured_5050"))}: ${lo.pity.guaranteedFeaturedSsr ? esc(ui("guaranteed_pickup")) : esc(ui("standard_5050"))}
              </div>

              <div>
                <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary);margin-bottom:4px">${esc(ui("pity_curve_title"))}</div>
                ${renderPityCurveSvg()}
              </div>

              ${lo.history.length ? `
                <div>
                  <div class="mono-num" style="font-size:0.68rem;color:var(--ink-secondary);margin-bottom:4px">${esc(ui("pull_history"))}</div>
                  <div style="max-height:130px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;font-family:var(--font-mono);font-size:0.69rem">
                    ${lo.history.slice(0, 20).map((h) => `
                      <div style="display:flex;justify-content:space-between;color:${h.rarity === "SSR" ? "#ffd56b" : h.rarity === "SR" ? "#7df7ff" : "#9cb0c9"}">
                        <span>#${h.totalPullIndex} [${h.rarity}] ${esc(resolveCatalogItemName(h.itemId, h.itemType))}</span>
                        <span>${h.isDupe ? "+" + h.shards : "NEW"}</span>
                      </div>
                    `).join("")}
                  </div>
                </div>
              ` : ""}
            </div>
          </div>
        </div>
      </section>

      <!-- Deterministic Craft Workshop -->
      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <div class="section-title-group">
              <h2 class="section-title">${esc(ui("craft_title"))}</h2>
              <p class="section-desc">${esc(ui("craft_desc"))}</p>
            </div>
            <div class="filter-row">
              <button type="button" class="filter-pill" id="btn-craft-unowned" aria-pressed="${lo.craftUnownedOnly}">${esc(ui("unowned_only"))}</button>
            </div>
          </div>
          <div class="filter-row" style="margin-bottom:14px">
            ${[["all", "type_all"], ["cyberware", "type_cw"], ["quickhack", "type_qh"], ["partner", "type_partner"]].map(([v, lk]) => `
              <button type="button" class="filter-pill" data-craft-type="${v}" aria-pressed="${lo.craftTypeFilter === v}">${esc(ui(lk))}</button>
            `).join("")}
            ${["all", "R", "SR", "SSR"].map((r) => `
              <button type="button" class="filter-pill" data-craft-rarity="${r}" aria-pressed="${lo.craftRarityFilter === r}">${r === "all" ? esc(ui("rarity_all")) : r}</button>
            `).join("")}
          </div>
          <div class="catalog-grid" style="max-height:420px;overflow-y:auto;padding-right:4px">
            ${craftList.map((item) => {
              const owned = lo.owned.has(item.itemId);
              const canAfford = lo.chromeShards >= item.craftCost;
              const gc = item.rarity === "SSR" ? "#FFB800" : item.rarity === "SR" ? "#00F0FF" : "#64748B";
              return `
                <div class="gear-card" style="--gear-accent:${gc}">
                  <div class="info-card-head">
                    <span class="chip rarity-${esc(item.rarity)}">${esc(item.rarity)}</span>
                    <span class="chip">${esc(ui(item.itemType === "cyberware" ? "type_cw" : item.itemType === "quickhack" ? "type_qh" : "type_partner"))}</span>
                  </div>
                  <div class="info-card-title" style="font-size:0.92rem">${esc(t(item.nameKey))}</div>
                  <div class="info-card-head" style="margin-top:auto">
                    <span class="mono-num" style="font-size:0.75rem;color:var(--accent-magenta)">${item.craftCost} Shards</span>
                    ${owned
                      ? `<span class="chip emerald">${esc(ui("owned_badge"))}</span>`
                      : `<button type="button" class="hud-btn ${canAfford ? "primary" : "ghost"}" data-craft-item="${esc(item.itemId)}" ${canAfford ? "" : "disabled"}>${esc(ui("craft_btn"))}</button>`
                    }
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </section>

      <!-- Daily Fixer Gigs Preview -->
      <section class="hud-frame">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:14px">
            <div class="section-title-group">
              <h2 class="section-title">${esc(t("ui.label.daily_gigs"))}</h2>
              <p class="section-desc">${esc(ui("gig_date_label"))}</p>
            </div>
            <div class="filter-row">
              <button type="button" class="hud-btn ghost" id="btn-gig-prev">◀ ${esc(ui("gig_prev"))}</button>
              <label for="gig-date-input" class="visually-hidden">${esc(ui("gig_date_label"))}</label>
              <input type="date" class="hud-input" id="gig-date-input" value="${esc(lo.gigDate)}">
              <button type="button" class="hud-btn ghost" id="btn-gig-next">${esc(ui("gig_next"))} ▶</button>
              <button type="button" class="hud-btn" id="btn-gig-today">${esc(ui("gig_today"))}</button>
            </div>
          </div>
          <div class="gigs-grid">
            ${dailyGigs.map((g) => {
              const dist = districtMap[g.districtId];
              const fac = factionMap[g.factionId];
              const giver = charMap[g.giverNpcId];
              const done = lo.claimedGigs.has(g.gigId);
              const dc = safeHex(dist && dist.accentHex);
              return `
                <article class="gig-card" style="--gig-color:${dc}">
                  <div class="info-card-head">
                    <span class="chip" style="border-color:${dc};color:${dc}">${esc(dist ? t(dist.nameKey) : g.districtId)}</span>
                    <span class="chip violet">${esc(eLabel("gigType", g.tpl.type))} · ★${g.difficulty}</span>
                  </div>
                  <div class="info-card-title">${esc(t(g.tpl.titleKey))}</div>
                  <p class="info-card-desc">${esc(t(g.tpl.descKey))}</p>
                  <div style="display:flex;align-items:center;gap:8px;font-size:0.8rem">
                    ${giver ? `<img src="${esc(artSrc(giver.portraitFile))}" alt="" width="28" height="28" style="object-fit:cover;border:1px solid ${dc}">` : ""}
                    <div>
                      <div style="color:var(--ink-primary);font-weight:600">${esc(ui("gig_giver"))}: ${esc(giver ? t(giver.nameKey) : g.giverNpcId)}</div>
                      <div class="mono-num" style="font-size:0.68rem;color:var(--ink-muted)">${esc(fac ? t(fac.nameKey) : g.factionId)} · ${esc(g.gigId)}</div>
                    </div>
                  </div>
                  <div class="choice-tags">
                    <span class="chip amber">${fmtInt(g.credits)} CR</span>
                    <span class="chip cyan">+${g.neuralKeys} Keys</span>
                    <span class="chip magenta">+${g.chromeShards} Shards</span>
                    <span class="chip emerald">+${g.seasonXp} XP</span>
                  </div>
                  <button type="button" class="hud-btn ${done ? "ghost" : "primary"}" data-claim-gig="${esc(g.gigId)}" data-credits="${g.credits}" data-keys="${g.neuralKeys}" data-shards="${g.chromeShards}" data-xp="${g.seasonXp}" ${done ? "disabled" : ""}>
                    ${done ? esc(ui("gig_done")) : esc(ui("gig_complete"))}
                  </button>
                </article>
              `;
            }).join("")}
          </div>
        </div>
      </section>

      <!-- Season 01 Pass 30-Tier Strip -->
      <section class="hud-frame accent-cyan">
        <div class="hud-surface">
          <div class="section-head" style="margin-bottom:12px">
            <div class="section-title-group">
              <h2 class="section-title">${esc(ui("season_title"))}</h2>
              <p class="section-desc">${esc(t("season.ghost_frequency.name"))} — ${fmtInt(lo.seasonXp)} / 30,000 XP (Tier ${unlockedTier}/30)</p>
            </div>
            <button type="button" class="hud-btn amber" id="btn-add-xp">${esc(ui("season_add_xp"))}</button>
          </div>
          <div class="meter-track" style="height:10px;margin-bottom:14px">
            <div class="meter-fill" style="width:${clamp((lo.seasonXp / 30000) * 100, 0, 100)}%;--meter-color:#00F0FF"></div>
          </div>
          <div class="season-scroller">
            ${DATA.liveops.season.tiers.map((tier) => {
              const unlocked = tier.tier <= unlockedTier;
              const claimed = lo.claimedTiers.has(tier.tier);
              const milestone = Boolean(tier.passReward && tier.passReward.cosmetic);
              return `
                <div class="season-tier-card ${unlocked ? "unlocked" : ""} ${milestone ? "milestone" : ""} ${claimed ? "claimed" : ""}">
                  <div class="info-card-head">
                    <span class="mono-num" style="font-weight:700;color:${milestone ? "var(--accent-amber)" : "var(--accent-cyan)"}">T${String(tier.tier).padStart(2, "0")}</span>
                    ${milestone ? `<span class="chip amber">★</span>` : ""}
                  </div>
                  <div style="font-size:0.68rem;font-family:var(--font-mono);color:var(--ink-muted)">${esc(t("ui.label.free_track"))}</div>
                  <div style="font-size:0.76rem;color:var(--ink-primary)">${esc(renderRewardSummary(tier.freeReward))}</div>
                  <div style="font-size:0.68rem;font-family:var(--font-mono);color:#ff8dc0;margin-top:4px">${esc(t("ui.label.pass_track"))}</div>
                  <div style="font-size:0.76rem;color:#ffd56b">${esc(renderRewardSummary(tier.passReward))}</div>
                  <button type="button" class="nudge-btn" style="margin-top:auto" data-claim-tier="${tier.tier}" ${!unlocked || claimed ? "disabled" : ""}>
                    ${claimed ? esc(ui("claimed_btn")) : unlocked ? esc(ui("claim_btn")) : esc(ui("locked_btn"))}
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll("[data-banner-id]").forEach((btn) => {
      btn.addEventListener("click", () => { lo.bannerId = btn.dataset.bannerId; renderLiveops(); });
    });

    const addKeysBtn = document.getElementById("btn-add-keys");
    if (addKeysBtn) addKeysBtn.addEventListener("click", () => { lo.neuralKeys += 50; showToast("+50 Neural Keys"); renderLiveops(); });

    const addShardsBtn = document.getElementById("btn-add-shards");
    if (addShardsBtn) addShardsBtn.addEventListener("click", () => { lo.chromeShards += 1000; showToast("+1,000 Chrome Shards"); renderLiveops(); });

    const reseedBtn = document.getElementById("btn-reseed");
    if (reseedBtn) reseedBtn.addEventListener("click", () => {
      lo.seed = (lo.seed * 6364136223846793005n + 1442695040888963407n) & MASK64;
      lo.rng = new SplitMix64(lo.seed);
      showToast(`PRNG Seed: ${lo.seed.toString().slice(0, 12)}...`);
      renderLiveops();
    });

    const resetBtn = document.getElementById("btn-reset-gacha");
    if (resetBtn) resetBtn.addEventListener("click", () => {
      lo.rng = new SplitMix64(lo.seed);
      lo.neuralKeys = 120;
      lo.chromeShards = 480;
      lo.pity = { pullsSinceLastSsr: 0, pullsSinceLastSr: 0, guaranteedFeaturedSsr: false, totalPulls: 0 };
      lo.owned = new Set(["cw_os_street_deck_mk2", "cw_sande_reflex_chip", "cw_opt_kiro_lite", "cw_frm_dock_subdermal", "qh_overheat"]);
      lo.lastResults = [];
      lo.history = [];
      showToast(ui("reset_sim"));
      renderLiveops();
    });

    const pull1Btn = document.getElementById("btn-pull-1");
    if (pull1Btn) pull1Btn.addEventListener("click", () => {
      if (lo.neuralKeys < 1) { showToast(ui("insufficient_keys")); return; }
      lo.neuralKeys -= 1;
      const res = runPullOne();
      lo.lastResults = [res];
      lo.history.unshift(res);
      renderLiveops();
    });

    const pull10Btn = document.getElementById("btn-pull-10");
    if (pull10Btn) pull10Btn.addEventListener("click", () => {
      if (lo.neuralKeys < 10) { showToast(ui("insufficient_keys")); return; }
      lo.neuralKeys -= 10;
      const batch = [];
      for (let i = 0; i < 10; i++) {
        const res = runPullOne();
        batch.push(res);
        lo.history.unshift(res);
      }
      lo.lastResults = batch;
      renderLiveops();
    });

    mount.querySelectorAll("[data-craft-type]").forEach((btn) => btn.addEventListener("click", () => { lo.craftTypeFilter = btn.dataset.craftType; renderLiveops(); }));
    mount.querySelectorAll("[data-craft-rarity]").forEach((btn) => btn.addEventListener("click", () => { lo.craftRarityFilter = btn.dataset.craftRarity; renderLiveops(); }));
    const unownedBtn = document.getElementById("btn-craft-unowned");
    if (unownedBtn) unownedBtn.addEventListener("click", () => { lo.craftUnownedOnly = !lo.craftUnownedOnly; renderLiveops(); });

    mount.querySelectorAll("[data-craft-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = ALL_CRAFTABLE.find((x) => x.itemId === btn.dataset.craftItem);
        if (!item || lo.owned.has(item.itemId)) return;
        if (lo.chromeShards < item.craftCost) { showToast(ui("insufficient_shards")); return; }
        lo.chromeShards -= item.craftCost;
        lo.owned.add(item.itemId);
        showToast(`${ui("crafted_toast")}: ${t(item.nameKey)}`);
        renderLiveops();
      });
    });

    const dateInp = document.getElementById("gig-date-input");
    if (dateInp) dateInp.addEventListener("change", () => { if (dateInp.value) { lo.gigDate = dateInp.value; renderLiveops(); } });
    const prevBtn = document.getElementById("btn-gig-prev");
    if (prevBtn) prevBtn.addEventListener("click", () => { lo.gigDate = shiftUtcDate(lo.gigDate, -1); renderLiveops(); });
    const nextBtn = document.getElementById("btn-gig-next");
    if (nextBtn) nextBtn.addEventListener("click", () => { lo.gigDate = shiftUtcDate(lo.gigDate, 1); renderLiveops(); });
    const todayBtn = document.getElementById("btn-gig-today");
    if (todayBtn) todayBtn.addEventListener("click", () => { lo.gigDate = utcTodayStr(); renderLiveops(); });

    mount.querySelectorAll("[data-claim-gig]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const gid = btn.dataset.claimGig;
        if (lo.claimedGigs.has(gid)) return;
        lo.claimedGigs.add(gid);
        lo.credits += Number(btn.dataset.credits);
        lo.neuralKeys += Number(btn.dataset.keys);
        lo.chromeShards += Number(btn.dataset.shards);
        lo.seasonXp = Math.min(30000, lo.seasonXp + Number(btn.dataset.xp));
        showToast(`${ui("gig_done")} (+${btn.dataset.xp} XP)`);
        renderLiveops();
      });
    });

    const addXpBtn = document.getElementById("btn-add-xp");
    if (addXpBtn) addXpBtn.addEventListener("click", () => { lo.seasonXp = Math.min(30000, lo.seasonXp + 1000); renderLiveops(); });

    mount.querySelectorAll("[data-claim-tier]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tn = Number(btn.dataset.claimTier);
        if (lo.claimedTiers.has(tn)) return;
        const spec = DATA.liveops.season.tiers.find((x) => x.tier === tn);
        if (!spec) return;
        lo.claimedTiers.add(tn);
        if (spec.freeReward.credits) lo.credits += spec.freeReward.credits;
        if (spec.freeReward.neuralKeys) lo.neuralKeys += spec.freeReward.neuralKeys;
        if (spec.freeReward.chromeShards) lo.chromeShards += spec.freeReward.chromeShards;
        showToast(`Tier ${tn} ${ui("claimed_btn")}`);
        renderLiveops();
      });
    });
  }

  /* ========================================================================
     13. Header, Language Switch & Accessible Tab Wiring
     ======================================================================== */
  const TAB_ORDER = ["world", "cast", "net", "loadout", "liveops"];

  function syncChromeLang() {
    document.documentElement.lang = state.lang;
    const skip = document.getElementById("skip-link");
    if (skip) skip.textContent = ui("skip");
    const sub = document.getElementById("brand-sub");
    if (sub) sub.textContent = ui("subtitle");
    const ft = document.getElementById("footer-copy");
    if (ft) ft.textContent = ui("footer");
    document.querySelectorAll("[data-ui]").forEach((el) => {
      el.textContent = ui(el.dataset.ui);
    });
    document.getElementById("btn-lang-ko").setAttribute("aria-pressed", String(state.lang === "ko"));
    document.getElementById("btn-lang-en").setAttribute("aria-pressed", String(state.lang === "en"));
    updatePageTitle();
  }

  function updatePageTitle() {
    const label = ui("tab_" + state.activeTab);
    document.title = `${label} | SOULBREACH 2047 — ${t("ui.game.subtitle")}`;
  }

  function renderAllTabs() {
    renderWorld();
    renderCast();
    renderNet();
    renderLoadout();
    renderLiveops();
    const dlg = document.getElementById("dossier-dialog");
    if (dlg && dlg.open && state.cast.openNpcId) renderDossierContent();
  }

  function switchTab(tabId, focusTabBtn = false) {
    if (!TAB_ORDER.includes(tabId)) return;
    state.activeTab = tabId;
    const tabs = Array.from(document.querySelectorAll(".os-tab"));
    for (const btn of tabs) {
      const selected = btn.dataset.tab === tabId;
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("tabindex", selected ? "0" : "-1");
      if (selected) {
        if (focusTabBtn) btn.focus();
        if (btn.scrollIntoView) {
          btn.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
    }
    for (const id of TAB_ORDER) {
      const panel = document.getElementById("panel-" + id);
      if (!panel) continue;
      if (id === tabId) {
        panel.removeAttribute("hidden");
      } else {
        // hidden=until-found degrades gracefully to boolean hidden on older Safari
        panel.hidden = "until-found";
      }
    }
    updatePageTitle();
  }

  function wireShell() {
    const tablist = document.getElementById("primary-tablist");
    const tabs = Array.from(tablist.querySelectorAll(".os-tab"));

    tabs.forEach((btn, idx) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab, false));
      btn.addEventListener("keydown", (e) => {
        let nextIdx = null;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          switchTab(tabs[nextIdx].dataset.tab, true);
        }
      });
    });

    // Support browser find-in-page jumping into hidden="until-found" tab panels
    TAB_ORDER.forEach((id) => {
      const panel = document.getElementById("panel-" + id);
      if (panel) {
        panel.addEventListener("beforematch", () => switchTab(id, false));
      }
    });

    document.getElementById("btn-lang-ko").addEventListener("click", () => {
      if (state.lang === "ko") return;
      state.lang = "ko";
      syncChromeLang();
      renderAllTabs();
    });
    document.getElementById("btn-lang-en").addEventListener("click", () => {
      if (state.lang === "en") return;
      state.lang = "en";
      syncChromeLang();
      renderAllTabs();
    });

    // Native <dialog> dossier drawer + light-dismiss fallback
    const dlg = document.getElementById("dossier-dialog");
    const closeBtn = document.getElementById("dossier-close-btn");
    if (closeBtn && dlg) {
      closeBtn.addEventListener("click", () => dlg.close());
    }
    if (dlg) {
      dlg.addEventListener("close", () => {
        dlg.returnValue = "";
      });
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        const outside = (e) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        dlg.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
        dlg.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e)) dlg.close(); });
      }
    }
  }

  // Boot
  wireShell();
  syncChromeLang();
  renderAllTabs();
  switchTab("world", false);
})();
