using System;
using System.Collections.Generic;
using System.Globalization;
using Soulbreach.Core.Economy;
using Soulbreach.Core.Models;

namespace Soulbreach.Core.LiveOps
{
    /// <summary>
    /// Deterministically generates 3 daily Fixer gigs (1 per canonical district) keyed strictly by UTC date (yyyy-MM-dd).
    /// </summary>
    public static class DailyFixerGenerator
    {
        private static readonly string[] SkySpireFactions = new string[]
        {
            CanonicalIds.FactionOrbisKagura,
            CanonicalIds.FactionPacificaWatch
        };

        private static readonly string[] SkySpireGivers = new string[]
        {
            CanonicalIds.NpcSeraKang,
            CanonicalIds.NpcCaptainReyes,
            CanonicalIds.NpcDetectiveHan
        };

        private static readonly string[] UndermarketFactions = new string[]
        {
            CanonicalIds.FactionChromeTigers,
            CanonicalIds.FactionCivicFront
        };

        private static readonly string[] UndermarketGivers = new string[]
        {
            CanonicalIds.NpcBossJin,
            CanonicalIds.NpcDocVoss,
            CanonicalIds.NpcMamaSolis
        };

        private static readonly string[] DeadTideFactions = new string[]
        {
            CanonicalIds.FactionBlackwallSyndicate,
            CanonicalIds.FactionCivicFront
        };

        private static readonly string[] DeadTideGivers = new string[]
        {
            CanonicalIds.NpcZeroMori,
            CanonicalIds.NpcLyraChen,
            CanonicalIds.NpcDocVoss
        };

        private static readonly string[] SkySpireTemplates = new string[]
        {
            "gig.sky_spire.audit_intercept",
            "gig.sky_spire.elevator_override",
            "gig.sky_spire.executive_extract",
            "gig.sky_spire.relay_spoof"
        };

        private static readonly string[] UndermarketTemplates = new string[]
        {
            "gig.undermarket.chrome_convoy",
            "gig.undermarket.clinic_supply",
            "gig.undermarket.bounty_sweep",
            "gig.undermarket.ledger_heist"
        };

        private static readonly string[] DeadTideTemplates = new string[]
        {
            "gig.dead_tide.daemon_purge",
            "gig.dead_tide.beacon_restore",
            "gig.dead_tide.blackwall_probe",
            "gig.dead_tide.wreck_salvage"
        };

        public static List<DailyGigSpec> GenerateDailyGigs(DateTime utcDate)
        {
            DateTime normalizedUtc = utcDate.Kind == DateTimeKind.Utc
                ? utcDate.Date
                : utcDate.ToUniversalTime().Date;

            string dateKey = normalizedUtc.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            string compactDate = normalizedUtc.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
            ulong seed = ComputeFnv1a64("SOULBREACH_DAILY_GIGS:" + dateKey);
            SplitMix64 rng = new SplitMix64(seed);

            return new List<DailyGigSpec>
            {
                BuildGig(compactDate, dateKey, CanonicalIds.DistrictSkySpire, SkySpireFactions, SkySpireGivers, SkySpireTemplates, rng),
                BuildGig(compactDate, dateKey, CanonicalIds.DistrictUndermarket, UndermarketFactions, UndermarketGivers, UndermarketTemplates, rng),
                BuildGig(compactDate, dateKey, CanonicalIds.DistrictDeadTide, DeadTideFactions, DeadTideGivers, DeadTideTemplates, rng)
            };
        }

        private static DailyGigSpec BuildGig(
            string compactDate,
            string dateKey,
            string districtId,
            string[] factions,
            string[] givers,
            string[] templates,
            SplitMix64 rng)
        {
            string faction = factions[rng.NextInt(factions.Length)];
            string giver = givers[rng.NextInt(givers.Length)];
            int templateIdx = rng.NextInt(templates.Length);
            int difficulty = 1 + rng.NextInt(3); // 1..3 balanced difficulty band

            int credits = 800 + (difficulty * 450) + (rng.NextInt(4) * 100);
            int neuralKeys = difficulty >= 3 ? 2 : 1;
            int chromeShards = 20 + (difficulty * 15);
            int seasonXp = 250 + (difficulty * 125);

            return new DailyGigSpec
            {
                GigId = "gig_" + compactDate + "_" + districtId + "_" + templateIdx,
                UtcDate = dateKey,
                DistrictId = districtId,
                FactionId = faction,
                GiverNpcId = giver,
                TitleKey = templates[templateIdx],
                Difficulty = difficulty,
                RewardCredits = credits,
                RewardNeuralKeys = neuralKeys,
                RewardChromeShards = chromeShards,
                RewardSeasonXp = seasonXp
            };
        }

        /// <summary>
        /// Stable cross-platform FNV-1a 64-bit hash (unlike string.GetHashCode, which is randomized per process).
        /// </summary>
        private static ulong ComputeFnv1a64(string text)
        {
            const ulong fnvOffsetBasis = 14695981039346656037UL;
            const ulong fnvPrime = 1099511628211UL;

            ulong hash = fnvOffsetBasis;
            for (int i = 0; i < text.Length; i++)
            {
                hash ^= text[i];
                hash *= fnvPrime;
            }
            return hash;
        }
    }

    /// <summary>
    /// Tracks the 30-tier Season 01 ("Ghost Frequency") progression pass (1000 XP per tier) with double-claim guards.
    /// </summary>
    public static class SeasonPassTracker
    {
        public const int TotalTiers = 30;
        public const int XpPerTier = 1000;
        public const int MaxSeasonXp = TotalTiers * XpPerTier;

        public static int GetUnlockedTier(int seasonXp)
        {
            if (seasonXp <= 0)
            {
                return 0;
            }

            int tier = seasonXp / XpPerTier;
            if (tier > TotalTiers)
            {
                return TotalTiers;
            }

            return tier;
        }

        public static int AddXp(PlayerState player, int amount)
        {
            if (player == null) throw new ArgumentNullException(nameof(player));
            if (amount <= 0)
            {
                return player.SeasonXp;
            }

            if (player.SeasonXp < 0)
            {
                player.SeasonXp = 0;
            }

            long next = (long)player.SeasonXp + amount;
            player.SeasonXp = next > MaxSeasonXp ? MaxSeasonXp : (int)next;
            return player.SeasonXp;
        }

        public static bool CanClaimTier(PlayerState player, int tier, out string failureReason)
        {
            if (player == null)
            {
                failureReason = "PlayerState is null.";
                return false;
            }

            if (tier < 1 || tier > TotalTiers)
            {
                failureReason = "Tier out of valid range (1..30).";
                return false;
            }

            int unlocked = GetUnlockedTier(player.SeasonXp);
            if (tier > unlocked)
            {
                failureReason = "Tier " + tier + " is locked (unlocked: " + unlocked + ").";
                return false;
            }

            if (player.HasClaimedSeasonTier(tier))
            {
                failureReason = "Tier " + tier + " has already been claimed.";
                return false;
            }

            failureReason = null;
            return true;
        }

        public static SeasonClaimResult ClaimTier(PlayerState player, int tier)
        {
            string failureReason;
            if (!CanClaimTier(player, tier, out failureReason))
            {
                return new SeasonClaimResult
                {
                    Success = false,
                    FailureReason = failureReason,
                    Tier = tier
                };
            }

            if (player.ClaimedSeasonTiers == null)
            {
                player.ClaimedSeasonTiers = new List<int>();
            }

            player.ClaimedSeasonTiers.Add(tier);
            player.ClaimedSeasonTiers.Sort();

            SeasonTierState state = BuildTierState(tier, player);
            player.Credits += state.RewardCredits;
            player.NeuralKeys += state.RewardNeuralKeys;
            player.ChromeShards += state.RewardChromeShards;

            return new SeasonClaimResult
            {
                Success = true,
                Tier = tier,
                TierState = state
            };
        }

        public static List<SeasonTierState> GetAllTierStates(PlayerState player)
        {
            List<SeasonTierState> tiers = new List<SeasonTierState>(TotalTiers);
            for (int tier = 1; tier <= TotalTiers; tier++)
            {
                tiers.Add(BuildTierState(tier, player));
            }
            return tiers;
        }

        private static SeasonTierState BuildTierState(int tier, PlayerState player)
        {
            int unlocked = player != null ? GetUnlockedTier(player.SeasonXp) : 0;
            bool claimed = player != null && player.HasClaimedSeasonTier(tier);
            bool isMilestone = (tier % 5) == 0;

            return new SeasonTierState
            {
                Tier = tier,
                RequiredXp = tier * XpPerTier,
                IsUnlocked = tier <= unlocked,
                IsClaimed = claimed,
                RewardCredits = 500 + (tier * 100),
                RewardNeuralKeys = isMilestone ? 3 : 1,
                RewardChromeShards = isMilestone ? 120 : 30,
                RewardCosmeticId = isMilestone ? ("cosmetic_s01_tier_" + tier.ToString("00", CultureInfo.InvariantCulture)) : null
            };
        }
    }
}
