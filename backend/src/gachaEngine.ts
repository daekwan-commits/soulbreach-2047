import crypto from 'node:crypto';
import type { BannerData, ItemType, LiveOpsData, Rarity } from './dataLoader';

const MASK64 = 0xffffffffffffffffn;
const GOLDEN_GAMMA = 0x9e3779b97f4a7c15n;
const MIX_MUL_1 = 0xbf58476d1ce4e5b9n;
const MIX_MUL_2 = 0x94d049bb133111ebn;
const DOUBLE_SCALE = 1.0 / 9007199254740992; // 1.0 / (1 << 53)

/**
 * Deterministic 64-bit SplitMix64 PRNG matching CoreLogic (GachaAndCraftEngine.cs) bit-for-bit.
 */
export class SplitMix64 {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed & MASK64;
  }

  public getState(): bigint {
    return this.state;
  }

  public nextUInt64(): bigint {
    this.state = (this.state + GOLDEN_GAMMA) & MASK64;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * MIX_MUL_1) & MASK64;
    z = ((z ^ (z >> 27n)) * MIX_MUL_2) & MASK64;
    return (z ^ (z >> 31n)) & MASK64;
  }

  /**
   * Returns a uniformly distributed double in [0.0, 1.0).
   */
  public nextDouble(): number {
    return Number(this.nextUInt64() >> 11n) * DOUBLE_SCALE;
  }

  /**
   * Bias-free bounded unsigned integer in [0, maxExclusive).
   */
  public nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError('maxExclusive must be a positive integer.');
    }
    const range = BigInt(maxExclusive);
    const threshold = (((1n << 64n) - range) & MASK64) % range;
    while (true) {
      const r = this.nextUInt64();
      if (r >= threshold) {
        return Number(r % range);
      }
    }
  }
}

export function generateRandomSeed64(): bigint {
  return crypto.randomBytes(8).readBigUInt64LE(0);
}

export interface GachaConfig {
  ssrBaseRate: number;
  srBaseRate: number;
  softPityStart: number;
  softPityStep: number;
  hardPityPull: number;
  srGuaranteeInterval: number;
  featuredRateUpChance: number;
  salvageValues: Record<Rarity, number>;
  craftCosts: Record<Rarity, number>;
}

export function buildGachaConfig(economy: LiveOpsData['economy']): GachaConfig {
  return {
    ssrBaseRate: economy.pity.ssrBaseRate,
    srBaseRate: economy.pity.srBaseRate,
    softPityStart: economy.pity.softPityStart,
    softPityStep: economy.pity.softPityStep,
    hardPityPull: economy.pity.hardPity,
    srGuaranteeInterval: economy.pity.srGuaranteeInterval,
    featuredRateUpChance: 0.5,
    salvageValues: { ...economy.salvageValues },
    craftCosts: { ...economy.craftCosts },
  };
}

export interface PityState {
  pullsSinceSsr: number;
  pullsSinceSr: number;
  guaranteedFeatured: boolean;
  totalPulls: number;
}

export interface ResolvedPoolEntry {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  isFeatured: boolean;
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

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * Exact CoreLogic curve:
 * - pulls 1..64: 0.008
 * - pulls 65..79: 0.008 + (p - 64) * 0.06
 * - pull 80+: 1.0
 */
export function computeSsrProbability(pullNumberSinceLastSsr: number, config: GachaConfig): number {
  if (pullNumberSinceLastSsr >= config.hardPityPull) {
    return 1.0;
  }
  if (pullNumberSinceLastSsr < config.softPityStart) {
    return clamp01(config.ssrBaseRate);
  }
  const softSteps = pullNumberSinceLastSsr - (config.softPityStart - 1);
  return clamp01(config.ssrBaseRate + softSteps * config.softPityStep);
}

export function resolveBannerPool(banner: BannerData): ResolvedPoolEntry[] {
  const featuredSet = new Set(banner.featuredSsrIds);
  return banner.pool.map((entry) => ({
    itemId: entry.itemId,
    itemType: entry.itemType,
    rarity: entry.rarity,
    isFeatured: featuredSet.has(entry.itemId),
  }));
}

function pickItemForRarity(
  pool: ResolvedPoolEntry[],
  rarity: Rarity,
  pity: PityState,
  rng: SplitMix64,
  config: GachaConfig
): ResolvedPoolEntry {
  const featured: ResolvedPoolEntry[] = [];
  const standard: ResolvedPoolEntry[] = [];

  for (const entry of pool) {
    if (entry.rarity !== rarity) continue;
    if (entry.isFeatured) {
      featured.push(entry);
    } else {
      standard.push(entry);
    }
  }

  if (featured.length === 0 && standard.length === 0) {
    return pool[rng.nextInt(pool.length)];
  }

  if (rarity === 'SSR' && featured.length > 0) {
    if (pity.guaranteedFeatured) {
      pity.guaranteedFeatured = false;
      return featured[rng.nextInt(featured.length)];
    }

    if (standard.length === 0 || rng.nextDouble() < clamp01(config.featuredRateUpChance)) {
      pity.guaranteedFeatured = false;
      return featured[rng.nextInt(featured.length)];
    }

    pity.guaranteedFeatured = true;
    return standard[rng.nextInt(standard.length)];
  }

  if (featured.length > 0 && standard.length > 0) {
    if (rng.nextDouble() < clamp01(config.featuredRateUpChance)) {
      return featured[rng.nextInt(featured.length)];
    }
    return standard[rng.nextInt(standard.length)];
  }

  return featured.length > 0
    ? featured[rng.nextInt(featured.length)]
    : standard[rng.nextInt(standard.length)];
}

export function pullOne(
  pity: PityState,
  ownedItemIds: Set<string>,
  pool: ResolvedPoolEntry[],
  rng: SplitMix64,
  config: GachaConfig
): PullOutcome {
  if (pool.length === 0) {
    throw new Error('Gacha pool cannot be empty.');
  }

  if (pity.pullsSinceSsr < 0) pity.pullsSinceSsr = 0;
  if (pity.pullsSinceSr < 0) pity.pullsSinceSr = 0;
  if (pity.totalPulls < 0) pity.totalPulls = 0;

  const pullNumber = pity.pullsSinceSsr + 1;
  const srPullNumber = pity.pullsSinceSr + 1;
  const ssrProb = computeSsrProbability(pullNumber, config);
  const roll = rng.nextDouble();

  let wasHardPity = false;
  let wasSoftPity = false;
  let wasSrGuarantee = false;
  let chosenRarity: Rarity;

  if (pullNumber >= config.hardPityPull) {
    chosenRarity = 'SSR';
    wasHardPity = true;
  } else if (roll < ssrProb) {
    chosenRarity = 'SSR';
    wasSoftPity = pullNumber >= config.softPityStart;
  } else if (srPullNumber >= config.srGuaranteeInterval) {
    chosenRarity = 'SR';
    wasSrGuarantee = true;
  } else if (roll < ssrProb + config.srBaseRate) {
    chosenRarity = 'SR';
  } else {
    chosenRarity = 'R';
  }

  const chosenItem = pickItemForRarity(pool, chosenRarity, pity, rng, config);
  chosenRarity = chosenItem.rarity;

  if (chosenRarity === 'SSR') {
    pity.pullsSinceSsr = 0;
    pity.pullsSinceSr = 0;
  } else if (chosenRarity === 'SR') {
    pity.pullsSinceSsr = pullNumber;
    pity.pullsSinceSr = 0;
  } else {
    pity.pullsSinceSsr = pullNumber;
    pity.pullsSinceSr = srPullNumber;
  }

  pity.totalPulls += 1;

  const isDuplicate = ownedItemIds.has(chosenItem.itemId);
  let shardsAwarded = 0;
  if (isDuplicate) {
    shardsAwarded = config.salvageValues[chosenRarity];
  } else {
    ownedItemIds.add(chosenItem.itemId);
  }

  return {
    itemId: chosenItem.itemId,
    itemType: chosenItem.itemType,
    rarity: chosenRarity,
    isFeatured: chosenItem.isFeatured,
    isDuplicate,
    shardsAwarded,
    wasSoftPity,
    wasHardPity,
    wasSrGuarantee,
    pullNumberSinceLastSsr: pullNumber,
    totalPullIndex: pity.totalPulls,
    ssrProbabilityUsed: ssrProb,
  };
}

export function pullMany(
  count: number,
  pity: PityState,
  ownedItemIds: Set<string>,
  pool: ResolvedPoolEntry[],
  rng: SplitMix64,
  config: GachaConfig
): PullOutcome[] {
  const results: PullOutcome[] = [];
  for (let i = 0; i < count; i += 1) {
    results.push(pullOne(pity, ownedItemIds, pool, rng, config));
  }
  return results;
}
