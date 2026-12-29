import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type Rarity = 'R' | 'SR' | 'SSR';
export type ItemType = 'cyberware' | 'quickhack' | 'partner';
export type LifepathId = 'corpo_auditor' | 'street_fixer' | 'blackwall_diver';
export type SupportedLang = 'ko' | 'en';

export interface DistrictData {
  id: string;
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
  homeDistrict: string;
  leaderName: string;
  leaderNameKey: string;
  rivals: string[];
  allies: string[];
  repTiers: Array<{ id: string; labelKey: string; minRep: number; maxRep: number; shopPriceModifier: number }>;
}

export interface CharacterData {
  id: string;
  nameKey: string;
  roleKey: string;
  factionId: string;
  districtId: string;
  portraitFile: string;
  bioKey: string;
  secretKey: string;
  speechStyleKey: string;
  betrayalConditionKey: string;
  partnerSkill: {
    id: string;
    nameKey: string;
    descKey: string;
    cooldownSec: number;
    type: string;
    power: number;
  };
  relationships: Array<{ targetId: string; type: string; weight: number }>;
  personalArcId: string;
  rarity: Rarity;
  inBannerIds: string[];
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
  timedSec?: number;
  choices: DialogueChoiceData[];
}

export interface DialogueData {
  id: string;
  npcId: string;
  districtId: string;
  titleKey: string;
  entryNodeId: string;
  nodes: DialogueNodeData[];
}

export interface LifepathPrologueData {
  id: LifepathId;
  nameKey: string;
  summaryKey: string;
  startDistrictId: string;
  startingCredits: number;
  startingItemId: string;
  startingItemType: ItemType;
  startingFactionRep: Record<string, number>;
}

export interface DailyGigTemplateData {
  id: string;
  districtId: string;
  titleKey: string;
  descKey: string;
  type: string;
  difficulty: number;
  rewards: {
    credits: number;
    neuralKeys: number;
    chromeShards: number;
    seasonXp: number;
  };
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

export interface QuestsData {
  mainActs: Array<Record<string, unknown>>;
  lifepathPrologues: LifepathPrologueData[];
  personalArcs: Array<Record<string, unknown>>;
  dailyGigTemplates: DailyGigTemplateData[];
  endings: EndingRuleData[];
}

export interface BannerPoolEntryData {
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
  pool: BannerPoolEntryData[];
}

export interface SeasonRewardData {
  credits?: number;
  neuralKeys?: number;
  chromeShards?: number;
  cosmetic?: string;
}

export interface SeasonTierData {
  tier: number;
  freeReward: SeasonRewardData;
  passReward: SeasonRewardData;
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
    tiers: SeasonTierData[];
  };
}

export interface TimelineEventData {
  year: number;
  era: string;
  titleKey: string;
  descKey: string;
}

export interface CraftableItem {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  nameKey: string;
  craftShardCost: number;
  salvageShardValue: number;
}

export interface MasterDataCounts {
  districts: number;
  factions: number;
  characters: number;
  mainActs: number;
  lifepathPrologues: number;
  personalArcs: number;
  dailyGigTemplates: number;
  endings: number;
  dialogues: number;
  cyberware: number;
  quickhacks: number;
  banners: number;
  seasonTiers: number;
  timelineEvents: number;
  i18nKeysKo: number;
  i18nKeysEn: number;
}

export interface MasterData {
  version: string;
  districts: DistrictData[];
  factions: FactionData[];
  characters: CharacterData[];
  quests: QuestsData;
  dialogues: DialogueData[];
  cyberware: CyberwareData[];
  quickhacks: QuickhackData[];
  liveops: LiveOpsData;
  timeline: TimelineEventData[];
  i18n: {
    ko: Record<string, string>;
    en: Record<string, string>;
  };
  counts: MasterDataCounts;
  craftableById: Map<string, CraftableItem>;
  bannerById: Map<string, BannerData>;
  dialogueById: Map<string, DialogueData>;
  lifepathById: Map<LifepathId, LifepathPrologueData>;
}

const DATA_FILES = [
  'districts.json',
  'factions.json',
  'characters.json',
  'quests.json',
  'dialogues.json',
  'cyberware.json',
  'quickhacks.json',
  'liveops.json',
  'timeline.json',
  path.join('i18n', 'ko.json'),
  path.join('i18n', 'en.json'),
] as const;

export function loadMasterData(dataDir: string): MasterData {
  const hash = crypto.createHash('sha256');
  const rawByFile = new Map<string, string>();

  for (const relPath of DATA_FILES) {
    const fullPath = path.join(dataDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    hash.update(relPath);
    hash.update('\0');
    hash.update(content);
    hash.update('\0');
    rawByFile.set(relPath, content);
  }

  const parse = <T>(relPath: string): T => {
    const content = rawByFile.get(relPath);
    if (content === undefined) {
      throw new Error(`Missing loaded data file: ${relPath}`);
    }
    return JSON.parse(content) as T;
  };

  const districts = parse<DistrictData[]>('districts.json');
  const factions = parse<FactionData[]>('factions.json');
  const characters = parse<CharacterData[]>('characters.json');
  const quests = parse<QuestsData>('quests.json');
  const dialogues = parse<DialogueData[]>('dialogues.json');
  const cyberware = parse<CyberwareData[]>('cyberware.json');
  const quickhacks = parse<QuickhackData[]>('quickhacks.json');
  const liveops = parse<LiveOpsData>('liveops.json');
  const timeline = parse<TimelineEventData[]>('timeline.json');
  const ko = parse<Record<string, string>>(path.join('i18n', 'ko.json'));
  const en = parse<Record<string, string>>(path.join('i18n', 'en.json'));

  const craftableById = new Map<string, CraftableItem>();
  for (const cw of cyberware) {
    craftableById.set(cw.id, {
      itemId: cw.id,
      itemType: 'cyberware',
      rarity: cw.rarity,
      nameKey: cw.nameKey,
      craftShardCost: cw.craftShardCost ?? liveops.economy.craftCosts[cw.rarity],
      salvageShardValue: cw.salvageShardValue ?? liveops.economy.salvageValues[cw.rarity],
    });
  }
  for (const qh of quickhacks) {
    craftableById.set(qh.id, {
      itemId: qh.id,
      itemType: 'quickhack',
      rarity: qh.rarity,
      nameKey: qh.nameKey,
      craftShardCost: qh.craftShardCost ?? liveops.economy.craftCosts[qh.rarity],
      salvageShardValue: qh.salvageShardValue ?? liveops.economy.salvageValues[qh.rarity],
    });
  }
  for (const ch of characters) {
    craftableById.set(ch.id, {
      itemId: ch.id,
      itemType: 'partner',
      rarity: ch.rarity,
      nameKey: ch.nameKey,
      craftShardCost: liveops.economy.craftCosts[ch.rarity],
      salvageShardValue: liveops.economy.salvageValues[ch.rarity],
    });
  }

  const bannerById = new Map<string, BannerData>();
  for (const banner of liveops.banners) {
    bannerById.set(banner.id, banner);
  }

  const dialogueById = new Map<string, DialogueData>();
  for (const dialogue of dialogues) {
    dialogueById.set(dialogue.id, dialogue);
  }

  const lifepathById = new Map<LifepathId, LifepathPrologueData>();
  for (const lp of quests.lifepathPrologues) {
    lifepathById.set(lp.id, lp);
  }

  const counts: MasterDataCounts = {
    districts: districts.length,
    factions: factions.length,
    characters: characters.length,
    mainActs: quests.mainActs.length,
    lifepathPrologues: quests.lifepathPrologues.length,
    personalArcs: quests.personalArcs.length,
    dailyGigTemplates: quests.dailyGigTemplates.length,
    endings: quests.endings.length,
    dialogues: dialogues.length,
    cyberware: cyberware.length,
    quickhacks: quickhacks.length,
    banners: liveops.banners.length,
    seasonTiers: liveops.season.tiers.length,
    timelineEvents: timeline.length,
    i18nKeysKo: Object.keys(ko).length,
    i18nKeysEn: Object.keys(en).length,
  };

  return {
    version: hash.digest('hex'),
    districts,
    factions,
    characters,
    quests,
    dialogues,
    cyberware,
    quickhacks,
    liveops,
    timeline,
    i18n: { ko, en },
    counts,
    craftableById,
    bannerById,
    dialogueById,
    lifepathById,
  };
}
