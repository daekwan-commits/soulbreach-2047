using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;

namespace Soulbreach.Core.Economy
{
    /// <summary>
    /// Deterministic 64-bit SplitMix64 PRNG avoiding System.Random version drift across .NET and Unity runtimes.
    /// </summary>
    public sealed class SplitMix64
    {
        private ulong _state;

        public SplitMix64(ulong seed)
        {
            _state = seed;
        }

        public ulong NextUInt64()
        {
            _state += 0x9E3779B97F4A7C15UL;
            ulong z = _state;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            return z ^ (z >> 31);
        }

        /// <summary>
        /// Returns a uniformly distributed double in [0.0, 1.0).
        /// </summary>
        public double NextDouble()
        {
            return (NextUInt64() >> 11) * (1.0 / (1UL << 53));
        }

        public int NextInt(int maxExclusive)
        {
            if (maxExclusive <= 0) throw new ArgumentOutOfRangeException(nameof(maxExclusive), "maxExclusive must be > 0.");
            ulong range = (ulong)maxExclusive;
            ulong threshold = (0UL - range) % range;
            while (true)
            {
                ulong r = NextUInt64();
                if (r >= threshold)
                {
                    return (int)(r % range);
                }
            }
        }
    }

    /// <summary>
    /// Deterministic gacha extraction (soft/hard pity, 10-pull SR guarantee, featured 50/50, duplicate salvage)
    /// and deterministic Chrome Shard crafting engine.
    /// </summary>
    public static class GachaAndCraftEngine
    {
        /// <summary>
        /// Computes SSR probability for the 1-based pull number since the last SSR.
        /// Default curve: 0.008 for pulls 1..64, 0.008 + (p - 64) * 0.06 for pulls 65..79, 1.0 at pull 80+.
        /// </summary>
        public static double ComputeSsrProbability(int pullNumberSinceLastSsr, GachaConfig config = null)
        {
            if (config == null) config = GachaConfig.CreateDefault();

            if (pullNumberSinceLastSsr >= config.HardPityPull)
            {
                return 1.0;
            }

            if (pullNumberSinceLastSsr < config.SoftPityStart)
            {
                return Clamp01(config.SsrBaseRate);
            }

            int softSteps = pullNumberSinceLastSsr - (config.SoftPityStart - 1);
            double prob = config.SsrBaseRate + (softSteps * config.SoftPityStep);
            return Clamp01(prob);
        }

        public static PullResult PullOne(
            PlayerState player,
            IList<GachaItemEntry> pool,
            SplitMix64 rng,
            GachaConfig config = null)
        {
            if (player == null) throw new ArgumentNullException(nameof(player));
            if (pool == null || pool.Count == 0) throw new ArgumentException("Gacha pool cannot be empty.", nameof(pool));
            if (rng == null) throw new ArgumentNullException(nameof(rng));
            if (config == null) config = GachaConfig.CreateDefault();

            if (player.PityState == null) player.PityState = new PityState();
            if (player.OwnedItemIds == null) player.OwnedItemIds = new List<string>();

            PityState pity = player.PityState;
            pity.Validate();

            int pullNumber = pity.PullsSinceLastSsr + 1;
            int srPullNumber = pity.PullsSinceLastSr + 1;
            double ssrProb = ComputeSsrProbability(pullNumber, config);
            double roll = rng.NextDouble();

            bool wasHardPity = false;
            bool wasSoftPity = false;
            bool wasSrGuarantee = false;
            Rarity chosenRarity;

            if (pullNumber >= config.HardPityPull)
            {
                chosenRarity = Rarity.SSR;
                wasHardPity = true;
            }
            else if (roll < ssrProb)
            {
                chosenRarity = Rarity.SSR;
                wasSoftPity = pullNumber >= config.SoftPityStart;
            }
            else if (srPullNumber >= config.SrGuaranteeInterval)
            {
                chosenRarity = Rarity.SR;
                wasSrGuarantee = true;
            }
            else if (roll < ssrProb + config.SrBaseRate)
            {
                chosenRarity = Rarity.SR;
            }
            else
            {
                chosenRarity = Rarity.R;
            }

            GachaItemEntry chosenItem = PickItemForRarity(pool, chosenRarity, pity, rng, config);
            // Fall back safely if pool lacked the selected rarity.
            chosenRarity = chosenItem.Rarity;

            if (chosenRarity == Rarity.SSR)
            {
                pity.PullsSinceLastSsr = 0;
                pity.PullsSinceLastSr = 0;
            }
            else if (chosenRarity == Rarity.SR)
            {
                pity.PullsSinceLastSsr = pullNumber;
                pity.PullsSinceLastSr = 0;
            }
            else
            {
                pity.PullsSinceLastSsr = pullNumber;
                pity.PullsSinceLastSr = srPullNumber;
            }

            pity.TotalPulls += 1;

            bool isDuplicate = player.OwnsItem(chosenItem.ItemId);
            int shardsAwarded = 0;
            if (isDuplicate)
            {
                shardsAwarded = config.GetSalvageShards(chosenRarity);
                player.ChromeShards += shardsAwarded;
            }
            else
            {
                player.AddOwnedItem(chosenItem.ItemId);
            }

            return new PullResult
            {
                ItemId = chosenItem.ItemId,
                ItemName = chosenItem.ItemName,
                Rarity = chosenRarity,
                IsFeatured = chosenItem.IsFeatured,
                IsDuplicate = isDuplicate,
                ShardsAwarded = shardsAwarded,
                WasSoftPity = wasSoftPity,
                WasHardPity = wasHardPity,
                WasSrGuarantee = wasSrGuarantee,
                PullNumberSinceLastSsr = pullNumber,
                TotalPullIndex = pity.TotalPulls,
                SsrProbabilityUsed = ssrProb
            };
        }

        public static List<PullResult> PullTen(
            PlayerState player,
            IList<GachaItemEntry> pool,
            SplitMix64 rng,
            GachaConfig config = null)
        {
            List<PullResult> results = new List<PullResult>(10);
            for (int i = 0; i < 10; i++)
            {
                results.Add(PullOne(player, pool, rng, config));
            }
            return results;
        }

        public static CraftResult CraftItem(
            PlayerState player,
            string itemId,
            IList<GachaItemEntry> catalog,
            GachaConfig config = null)
        {
            CraftResult result = new CraftResult { ItemId = itemId };
            if (config == null) config = GachaConfig.CreateDefault();

            if (player == null)
            {
                result.Success = false;
                result.FailureReason = "PlayerState is null.";
                return result;
            }

            result.RemainingShards = player.ChromeShards;

            if (string.IsNullOrEmpty(itemId))
            {
                result.Success = false;
                result.FailureReason = "ItemId is empty.";
                return result;
            }

            if (catalog == null || catalog.Count == 0)
            {
                result.Success = false;
                result.FailureReason = "Catalog is empty.";
                return result;
            }

            GachaItemEntry targetItem = null;
            for (int i = 0; i < catalog.Count; i++)
            {
                if (catalog[i] != null && string.Equals(catalog[i].ItemId, itemId, StringComparison.Ordinal))
                {
                    targetItem = catalog[i];
                    break;
                }
            }

            if (targetItem == null)
            {
                result.Success = false;
                result.FailureReason = "Item not found in catalog: " + itemId;
                return result;
            }

            result.Rarity = targetItem.Rarity;

            if (player.OwnsItem(itemId))
            {
                result.Success = false;
                result.FailureReason = "Item already owned: " + itemId;
                return result;
            }

            int cost = targetItem.CraftCostOverride > 0
                ? targetItem.CraftCostOverride
                : config.GetCraftCost(targetItem.Rarity);

            if (player.ChromeShards < cost)
            {
                result.Success = false;
                result.FailureReason = "Insufficient Chrome Shards (" + player.ChromeShards + " < " + cost + ").";
                return result;
            }

            player.ChromeShards -= cost;
            player.AddOwnedItem(itemId);

            result.Success = true;
            result.ShardsSpent = cost;
            result.RemainingShards = player.ChromeShards;
            return result;
        }

        private static GachaItemEntry PickItemForRarity(
            IList<GachaItemEntry> pool,
            Rarity rarity,
            PityState pity,
            SplitMix64 rng,
            GachaConfig config)
        {
            List<GachaItemEntry> featured = new List<GachaItemEntry>();
            List<GachaItemEntry> standard = new List<GachaItemEntry>();

            for (int i = 0; i < pool.Count; i++)
            {
                GachaItemEntry entry = pool[i];
                if (entry == null || entry.Rarity != rarity) continue;
                if (entry.IsFeatured)
                {
                    featured.Add(entry);
                }
                else
                {
                    standard.Add(entry);
                }
            }

            if (featured.Count == 0 && standard.Count == 0)
            {
                // Fallback if caller pool omitted a rarity tier.
                return pool[rng.NextInt(pool.Count)];
            }

            if (rarity == Rarity.SSR && featured.Count > 0)
            {
                if (pity.GuaranteedFeaturedSsr)
                {
                    pity.GuaranteedFeaturedSsr = false;
                    return featured[rng.NextInt(featured.Count)];
                }

                if (standard.Count == 0 || rng.NextDouble() < Clamp01(config.FeaturedRateUpChance))
                {
                    pity.GuaranteedFeaturedSsr = false;
                    return featured[rng.NextInt(featured.Count)];
                }

                pity.GuaranteedFeaturedSsr = true;
                return standard[rng.NextInt(standard.Count)];
            }

            if (featured.Count > 0 && standard.Count > 0)
            {
                if (rng.NextDouble() < Clamp01(config.FeaturedRateUpChance))
                {
                    return featured[rng.NextInt(featured.Count)];
                }
                return standard[rng.NextInt(standard.Count)];
            }

            return featured.Count > 0
                ? featured[rng.NextInt(featured.Count)]
                : standard[rng.NextInt(standard.Count)];
        }

        private static double Clamp01(double value)
        {
            if (value < 0.0) return 0.0;
            if (value > 1.0) return 1.0;
            return value;
        }
    }
}
