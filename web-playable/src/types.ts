export type DistrictId = 'sky_spire' | 'undermarket' | 'dead_tide';
export type LifepathId = 'corpo_auditor' | 'street_fixer' | 'blackwall_diver';
export type Lang = 'ko' | 'en';
export type Rarity = 'R' | 'SR' | 'SSR';
export type ItemType = 'cyberware' | 'quickhack' | 'partner';
export type WeaponClass = 'PWR' | 'TECH' | 'SMRT';
export type CameraMode = '3P' | '1P';
export type ApiMode = 'LIVE' | 'OFFLINE';

export interface DistrictData {
  id: DistrictId;
  nameKey: string;
  summaryKey: string;
  elevationRangeM: { min: number; max: number };
  weather: string;
  weatherKey: string;
  accentHex: string;
  secondaryHex: string;
  keyArtFile: string;
  factions: string[];
  landmarks: Array<{ id: string; nameKey: string; descKey: string; elevationM: number }>;
  enemyArchetypes: Array<{ id: string; nameKey: string; descKey: string; threatTier: number; weakness: string }>;
  skywayRoute: {
    id: string;
    code: string;
    nameKey: string;
    descKey: string;
    startElevationM: number;
    endElevationM: number;
    speedLimitKmh: number;
  };
}

export interface FactionData {
  id: string;
  nameKey: string;
  summaryKey: string;
  ideologyKey: string;
  accentHex: string;
  territoryPct: number;
  homeDistrict: DistrictId;
  leaderName: string;
  leaderNameKey: string;
  rivals: string[];
  allies: string[];
}

export interface PartnerSkillData {
  id: string;
  nameKey: string;
  descKey: string;
  cooldownSec: number;
  type: string;
  power: number;
}

export interface CharacterData {
  id: string;
  nameKey: string;
  roleKey: string;
  factionId: string;
  districtId: DistrictId;
  portraitFile: string;
  bioKey: string;
  secretKey: string;
  speechStyleKey: string;
  betrayalConditionKey: string;
  partnerSkill: PartnerSkillData;
  relationships: Array<{ targetId: string; type: string; weight: number }>;
  personalArcId: string;
  rarity: Rarity;
  inBannerIds: string[];
}

export interface DialogueChoiceData {
  id: string;
  textKey: string;
  nextNodeId: string | null;
  lifepathCheck?: LifepathId;
  statCheck?: { stat: string; dc: number };
  setsFlags?: string[];
  clearsFlags?: string[];
  factionRepDelta?: Record<string, number>;
  npcTrustDelta?: Record<string, number>;
}

export interface DialogueNodeData {
  id: string;
  speaker: string;
  textKey: string;
  choices: DialogueChoiceData[];
}

export interface DialogueData {
  id: string;
  npcId: string;
  districtId: DistrictId;
  titleKey: string;
  entryNodeId: string;
  nodes: DialogueNodeData[];
}

export interface CyberwareData {
  id: string;
  nameKey: string;
  descKey: string;
  slot: string;
  rarity: Rarity;
  craftShardCost: number;
  salvageShardValue: number;
  stats: Record<string, number>;
  inBannerIds: string[];
}

export interface QuickhackData {
  id: string;
  nameKey: string;
  descKey: string;
  rarity: Rarity;
  ramCost: number;
  uploadTimeSec: number;
  cooldownSec: number;
  baseDamage: number;
  blackwallRisk: number;
  effectType: string;
  craftShardCost: number;
  salvageShardValue: number;
  inBannerIds: string[];
}

export interface EndingRuleData {
  id: string;
  titleKey: string;
  summaryKey: string;
  epilogueKey: string;
  priority: number;
  requiredFlags: string[];
  forbiddenFlags: string[];
  minFactionRep: Record<string, number>;
  minNpcTrust: Record<string, number>;
}

export interface LifepathPrologueData {
  id: LifepathId;
  nameKey: string;
  summaryKey: string;
  startDistrictId: DistrictId;
  startingCredits: number;
  startingItemId: string;
  startingItemType: ItemType;
  startingFactionRep: Record<string, number>;
}

export interface BannerPoolEntry {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
}

export interface BannerData {
  id: string;
  nameKey: string;
  descKey: string;
  pullCostKeys: { single: number; multi: number };
  featuredSsrIds: string[];
  pool: BannerPoolEntry[];
  pityState?: PityState;
}

export interface SeasonReward {
  credits?: number;
  neuralKeys?: number;
  chromeShards?: number;
  cosmetic?: string;
}

export interface LiveOpsData {
  economy: {
    currencies: Array<{ id: string; nameKey: string; descKey: string }>;
    salvageValues: Record<Rarity, number>;
    craftCosts: Record<Rarity, number>;
    pity: {
      ssrBaseRate: number;
      srBaseRate: number;
      softPityStart: number;
      softPityStep: number;
      hardPity: number;
      srGuaranteeInterval: number;
    };
  };
  banners: BannerData[];
  season: {
    id: string;
    nameKey: string;
    xpPerTier: number;
    maxTier: number;
    tiers: Array<{
      tier: number;
      freeReward: SeasonReward;
      passReward: SeasonReward;
    }>;
  };
}

export interface MasterDataResponse {
  version: string;
  lang?: Lang;
  strings?: Record<string, string>;
  counts: Record<string, number>;
  districts: DistrictData[];
  factions: FactionData[];
  characters: CharacterData[];
  quests: {
    mainActs: Array<Record<string, unknown>>;
    lifepathPrologues: LifepathPrologueData[];
    personalArcs: Array<{ id: string; npcId: string; titleKey: string; stages: Array<Record<string, unknown>> }>;
    dailyGigTemplates: Array<{
      id: string;
      districtId: DistrictId;
      titleKey: string;
      descKey: string;
      type: string;
      difficulty: number;
      rewards: GigRewards;
    }>;
    endings: EndingRuleData[];
  };
  dialogues: DialogueData[];
  cyberware: CyberwareData[];
  quickhacks: QuickhackData[];
  liveops: LiveOpsData;
  timeline: Array<Record<string, unknown>>;
  i18n: Record<string, Record<string, string>>;
}

export interface PublicUser {
  id: string;
  email: string;
  username: string;
  isGuest: boolean;
  createdAt: string;
}

export interface PlayerProfile {
  userId: string;
  lifepath: LifepathId | null;
  currentDistrict: DistrictId;
  level: number;
  credits: number;
  neuralKeys: number;
  chromeShards: number;
  seasonXp: number;
  activePartnerId: string | null;
  updatedAt: string;
}

export interface InventoryItem {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  quantity: number;
  firstAcquiredAt: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: PublicUser;
  profile: PlayerProfile;
}

export interface ProfileResponse {
  user: PublicUser;
  profile: PlayerProfile;
  inventory: InventoryItem[];
}

export interface LifepathResponse {
  profile: PlayerProfile;
  bonus: {
    creditsAdded: number;
    startDistrictId: DistrictId;
    startingItem: InventoryItem;
    updatedFactionRep: Record<string, number>;
  };
}

export interface CloudSaveRecord {
  userId: string;
  slot: number;
  version: number;
  payload: Record<string, unknown>;
  updatedAt: string;
}

export interface NarrativeSnapshot {
  flags: string[];
  factionReputation: Record<string, number>;
  npcTrust: Record<string, number>;
  npcBetrayed: Record<string, boolean>;
}

export interface EndingEvaluation {
  endingId: string;
  titleKey: string;
  summaryKey: string;
  epilogueKey: string;
  priority: number;
  isEligible: boolean;
  usedFallback: boolean;
  score: number;
  missingRequirements: string[];
}

export interface EndingsResolution {
  resolvedEnding: EndingEvaluation;
  endings: EndingEvaluation[];
}

export interface NarrativeStateResponse extends NarrativeSnapshot, EndingsResolution {}

export interface NarrativeChoiceResponse {
  dialogueId: string;
  nodeId: string;
  choiceId: string;
  nextNodeId: string | null;
  lifepathCheckPassed: boolean;
  statCheck: { stat: string; dc: number } | null;
  flagsAdded: string[];
  flagsCleared: string[];
  updatedFactionRep: Record<string, number>;
  updatedNpcTrust: Record<string, number>;
  state: NarrativeSnapshot;
  resolvedEnding: EndingEvaluation;
  endings: EndingEvaluation[];
}

export interface GigRewards {
  credits: number;
  neuralKeys: number;
  chromeShards: number;
  seasonXp: number;
}

export interface DailyGig {
  gigId: string;
  templateId: string;
  utcDate: string;
  districtId: DistrictId;
  factionId: string;
  giverNpcId: string;
  titleKey: string;
  descKey: string;
  type: string;
  difficulty: number;
  rewards: GigRewards;
  completed: boolean;
}

export interface DailyGigsResponse {
  utcDate: string;
  gigs: DailyGig[];
}

export interface CompleteGigResponse {
  gigId: string;
  utcDate: string;
  completedAt: string;
  rewardsGranted: GigRewards;
  profile: PlayerProfile;
  unlockedSeasonTier: number;
}

export interface PityState {
  bannerId: string;
  pullsSinceSsr: number;
  pullsSinceSr: number;
  guaranteedFeatured: boolean;
  totalPulls: number;
}

export interface BannersResponse {
  pityRules: {
    ssrBaseRate: number;
    srBaseRate: number;
    softPityStart: number;
    softPityStep: number;
    hardPity: number;
    srGuaranteeInterval: number;
    featuredRateUpChance: number;
  };
  salvageValues: Record<Rarity, number>;
  craftCosts: Record<Rarity, number>;
  banners: BannerData[];
}

export interface PullOutcome {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  isFeatured: boolean;
  isDuplicate: boolean;
  shardsAwarded: number;
  wasSoftPity: boolean;
  wasHardPity: boolean;
  wasSrGuarantee: boolean;
  pullNumberSinceLastSsr: number;
  totalPullIndex: number;
  ssrProbabilityUsed: number;
}

export interface GachaPullResponse {
  bannerId: string;
  count: number;
  keysSpent: number;
  shardsAwardedTotal: number;
  pulls: PullOutcome[];
  pityState: PityState;
  currencies: {
    credits: number;
    neuralKeys: number;
    chromeShards: number;
    seasonXp: number;
  };
}

export interface CraftResponse {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  shardsSpent: number;
  remainingChromeShards: number;
  inventoryItem: InventoryItem;
}

export interface SeasonTierItem {
  tier: number;
  requiredXp: number;
  isUnlocked: boolean;
  isClaimed: boolean;
  freeReward: SeasonReward;
  passReward: SeasonReward;
}

export interface SeasonCurrentResponse {
  seasonId: string;
  nameKey: string;
  xpPerTier: number;
  maxTier: number;
  seasonXp: number;
  unlockedTier: number;
  claimedTiers: number[];
  tiers: SeasonTierItem[];
}

export interface SeasonClaimResponse {
  seasonId: string;
  tier: number;
  claimedAt: string;
  rewardsGranted: SeasonReward;
  claimedTiers: number[];
  profile: PlayerProfile;
}

export interface ScreenMarker {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
  label?: string;
  color?: string;
  hpRatio?: number;
  portraitFile?: string;
  factionId?: string;
  isTarget?: boolean;
}

export interface CombatEvent {
  type: 'damage' | 'kill' | 'hack' | 'purge' | 'heal' | 'playerHit' | 'partner' | 'alert';
  text: string;
  color: string;
  x?: number;
  y?: number;
  credits?: number;
  shards?: number;
  xp?: number;
}

export interface HudSnapshot {
  district: DistrictId;
  hp: number;
  maxHp: number;
  ram: number;
  maxRam: number;
  corruption: number;
  enemiesAlive: number;
  kills: number;
  mounted: boolean;
  autoCruise: boolean;
  cameraMode: CameraMode;
  weaponClass: WeaponClass;
  sandevistanActive: boolean;
  sandevistanTimeLeft: number;
  sandevistanCooldown: number;
  katanaCooldown: number;
  quickhackCooldowns: [number, number, number];
  partnerCooldown: number;
  partnerId: string;
  lockTarget: ScreenMarker | null;
  npcMarkers: ScreenMarker[];
  nearbyNpcId: string | null;
  speedKmh: number;
  activeBuff: string | null;
}

export interface TelemetrySnapshot {
  frameCount: number;
  drawCalls: number;
  district: DistrictId;
  playerPos: { x: number; y: number; z: number };
  hp: number;
  ram: number;
  corruption: number;
  enemiesAlive: number;
  mounted: boolean;
  autoCruise: boolean;
  cameraMode: CameraMode;
  weaponClass: WeaponClass;
  sandevistanActive: boolean;
  apiMode: ApiMode;
  lastError: string | null;
}

declare global {
  interface Window {
    __SOULBREACH_DEBUG__?: TelemetrySnapshot;
  }
}
