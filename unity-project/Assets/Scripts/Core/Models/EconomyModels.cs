using System;

namespace Soulbreach.Core.Models
{
    [Serializable]
    public class GachaItemEntry
    {
        public string ItemId;
        public string ItemName;
        public Rarity Rarity;
        public bool IsFeatured;
        public int CraftCostOverride;

        public GachaItemEntry()
        {
        }

        public GachaItemEntry(string itemId, string itemName, Rarity rarity, bool isFeatured = false, int craftCostOverride = 0)
        {
            ItemId = itemId;
            ItemName = itemName;
            Rarity = rarity;
            IsFeatured = isFeatured;
            CraftCostOverride = craftCostOverride;
        }

        public GachaItemEntry Clone()
        {
            return new GachaItemEntry(ItemId, ItemName, Rarity, IsFeatured, CraftCostOverride);
        }
    }

    [Serializable]
    public class GachaConfig
    {
        public double SsrBaseRate = 0.008;
        public double SrBaseRate = 0.08;
        public int SoftPityStart = 65;
        public double SoftPityStep = 0.06;
        public int HardPityPull = 80;
        public int SrGuaranteeInterval = 10;
        public double FeaturedRateUpChance = 0.5;

        public int SalvageR = 15;
        public int SalvageSr = 60;
        public int SalvageSsr = 240;

        public int CraftR = 60;
        public int CraftSr = 240;
        public int CraftSsr = 960;

        public int GetSalvageShards(Rarity rarity)
        {
            switch (rarity)
            {
                case Rarity.R: return SalvageR;
                case Rarity.SR: return SalvageSr;
                case Rarity.SSR: return SalvageSsr;
                default: return SalvageR;
            }
        }

        public int GetCraftCost(Rarity rarity)
        {
            switch (rarity)
            {
                case Rarity.R: return CraftR;
                case Rarity.SR: return CraftSr;
                case Rarity.SSR: return CraftSsr;
                default: return CraftR;
            }
        }

        public static GachaConfig CreateDefault()
        {
            return new GachaConfig();
        }
    }

    [Serializable]
    public class PityState
    {
        public int PullsSinceLastSsr;
        public int PullsSinceLastSr;
        public bool GuaranteedFeaturedSsr;
        public int TotalPulls;

        public void Validate()
        {
            if (PullsSinceLastSsr < 0) PullsSinceLastSsr = 0;
            if (PullsSinceLastSr < 0) PullsSinceLastSr = 0;
            if (TotalPulls < 0) TotalPulls = 0;
        }

        public PityState Clone()
        {
            return new PityState
            {
                PullsSinceLastSsr = PullsSinceLastSsr,
                PullsSinceLastSr = PullsSinceLastSr,
                GuaranteedFeaturedSsr = GuaranteedFeaturedSsr,
                TotalPulls = TotalPulls
            };
        }
    }

    [Serializable]
    public class PullResult
    {
        public string ItemId;
        public string ItemName;
        public Rarity Rarity;
        public bool IsFeatured;
        public bool IsDuplicate;
        public int ShardsAwarded;
        public bool WasSoftPity;
        public bool WasHardPity;
        public bool WasSrGuarantee;
        public int PullNumberSinceLastSsr;
        public int TotalPullIndex;
        public double SsrProbabilityUsed;
    }

    [Serializable]
    public class CraftResult
    {
        public bool Success;
        public string FailureReason;
        public string ItemId;
        public Rarity Rarity;
        public int ShardsSpent;
        public int RemainingShards;
    }

    [Serializable]
    public class DailyGigSpec
    {
        public string GigId;
        public string UtcDate;
        public string DistrictId;
        public string FactionId;
        public string GiverNpcId;
        public string TitleKey;
        public int Difficulty;
        public int RewardCredits;
        public int RewardNeuralKeys;
        public int RewardChromeShards;
        public int RewardSeasonXp;
    }

    [Serializable]
    public class SeasonTierState
    {
        public int Tier;
        public int RequiredXp;
        public bool IsUnlocked;
        public bool IsClaimed;
        public int RewardCredits;
        public int RewardNeuralKeys;
        public int RewardChromeShards;
        public string RewardCosmeticId;
    }

    [Serializable]
    public class SeasonClaimResult
    {
        public bool Success;
        public string FailureReason;
        public int Tier;
        public SeasonTierState TierState;
    }
}
