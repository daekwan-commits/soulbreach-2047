import type { DailyGigTemplateData, MasterData } from './dataLoader';
import { SplitMix64 } from './gachaEngine';

const FNV_OFFSET_BASIS_64 = 14695981039346656037n;
const FNV_PRIME_64 = 1099511628211n;
const MASK64 = 0xffffffffffffffffn;

const CANONICAL_DISTRICTS = ['sky_spire', 'undermarket', 'dead_tide'] as const;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export interface GeneratedDailyGig {
  gigId: string;
  templateId: string;
  utcDate: string;
  districtId: string;
  factionId: string;
  giverNpcId: string;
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

/**
 * Stable cross-platform FNV-1a 64-bit hash matching CoreLogic (DailyFixerGenerator.cs).
 */
export function computeFnv1a64(text: string): bigint {
  let hash = FNV_OFFSET_BASIS_64;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i));
    hash = (hash * FNV_PRIME_64) & MASK64;
  }
  return hash;
}

export function getCurrentUtcDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isValidUtcDateString(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Deterministically generates 3 daily Fixer gigs (1 per canonical district) from quests.json templates.
 */
export function generateDailyGigs(utcDate: string, masterData: MasterData): GeneratedDailyGig[] {
  const compactDate = utcDate.replace(/-/g, '');
  const seed = computeFnv1a64(`SOULBREACH_DAILY_GIGS:${utcDate}`);
  const rng = new SplitMix64(seed);

  const templatesByDistrict = new Map<string, DailyGigTemplateData[]>();
  for (const template of masterData.quests.dailyGigTemplates) {
    const list = templatesByDistrict.get(template.districtId) ?? [];
    list.push(template);
    templatesByDistrict.set(template.districtId, list);
  }

  const districtFactions = new Map<string, string[]>();
  for (const district of masterData.districts) {
    districtFactions.set(district.id, district.factions);
  }

  const districtGivers = new Map<string, string[]>();
  for (const ch of masterData.characters) {
    const list = districtGivers.get(ch.districtId) ?? [];
    list.push(ch.id);
    districtGivers.set(ch.districtId, list);
  }

  const gigs: GeneratedDailyGig[] = [];
  for (const districtId of CANONICAL_DISTRICTS) {
    const templates = templatesByDistrict.get(districtId);
    if (!templates || templates.length === 0) {
      throw new Error(`No daily gig templates configured for district '${districtId}'.`);
    }

    const template = templates[rng.nextInt(templates.length)];
    const factions = districtFactions.get(districtId) ?? ['civic_front'];
    const givers = districtGivers.get(districtId) ?? ['mama_solis'];

    const factionId = factions[rng.nextInt(factions.length)];
    const giverNpcId = givers[rng.nextInt(givers.length)];

    gigs.push({
      gigId: `gig_${compactDate}_${districtId}_${template.id}`,
      templateId: template.id,
      utcDate,
      districtId,
      factionId,
      giverNpcId,
      titleKey: template.titleKey,
      descKey: template.descKey,
      type: template.type,
      difficulty: template.difficulty,
      rewards: {
        credits: template.rewards.credits,
        neuralKeys: template.rewards.neuralKeys,
        chromeShards: template.rewards.chromeShards,
        seasonXp: template.rewards.seasonXp,
      },
    });
  }

  return gigs;
}
