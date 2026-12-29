using System;
using System.Collections.Generic;

namespace Soulbreach.Core.Models
{
    [Serializable]
    public class CyberwareSlotEntry
    {
        public CyberwareSlot Slot;
        public string ItemId;

        public CyberwareSlotEntry()
        {
        }

        public CyberwareSlotEntry(CyberwareSlot slot, string itemId)
        {
            Slot = slot;
            ItemId = itemId;
        }

        public CyberwareSlotEntry Clone()
        {
            return new CyberwareSlotEntry(Slot, ItemId);
        }
    }

    [Serializable]
    public class PlayerState
    {
        public const float MaxBlackwallCorruption = 100f;

        public string PlayerId = "player_local";
        public Lifepath Lifepath = Lifepath.StreetFixer;
        public DistrictId CurrentDistrict = DistrictId.SkySpire;
        public int Level = 1;
        public int Credits;
        public int NeuralKeys;
        public int ChromeShards;
        public int SeasonXp;
        public List<int> ClaimedSeasonTiers = new List<int>();
        public float MaxHp = 100f;
        public float CurrentHp = 100f;
        public float MaxRam = 10f;
        public float CurrentRam = 10f;
        public float BlackwallCorruption;
        public int StatTech = 5;
        public int StatCool = 5;
        public int StatReflex = 5;
        public int StatBody = 5;
        public int StatInt = 5;
        public List<CyberwareSlotEntry> EquippedCyberware = new List<CyberwareSlotEntry>();
        public List<string> EquippedQuickhacks = new List<string>();
        public List<string> OwnedItemIds = new List<string>();
        public PityState PityState = new PityState();
        public NarrativeState NarrativeState = new NarrativeState();
        public string ActivePartnerId = CanonicalIds.NpcSeraKang;

        public int GetStat(SkillCheckStat stat)
        {
            switch (stat)
            {
                case SkillCheckStat.Tech: return StatTech;
                case SkillCheckStat.Cool: return StatCool;
                case SkillCheckStat.Reflex: return StatReflex;
                case SkillCheckStat.Body: return StatBody;
                case SkillCheckStat.Int: return StatInt;
                default: return 0;
            }
        }

        public bool OwnsItem(string itemId)
        {
            if (string.IsNullOrEmpty(itemId) || OwnedItemIds == null)
            {
                return false;
            }

            for (int i = 0; i < OwnedItemIds.Count; i++)
            {
                if (string.Equals(OwnedItemIds[i], itemId, StringComparison.Ordinal))
                {
                    return true;
                }
            }

            return false;
        }

        public bool AddOwnedItem(string itemId)
        {
            if (string.IsNullOrEmpty(itemId))
            {
                return false;
            }

            if (OwnedItemIds == null)
            {
                OwnedItemIds = new List<string>();
            }

            if (OwnsItem(itemId))
            {
                return false;
            }

            OwnedItemIds.Add(itemId);
            return true;
        }

        public string GetEquippedCyberware(CyberwareSlot slot)
        {
            if (EquippedCyberware == null)
            {
                return null;
            }

            for (int i = 0; i < EquippedCyberware.Count; i++)
            {
                if (EquippedCyberware[i] != null && EquippedCyberware[i].Slot == slot)
                {
                    return EquippedCyberware[i].ItemId;
                }
            }

            return null;
        }

        public void SetEquippedCyberware(CyberwareSlot slot, string itemId)
        {
            if (EquippedCyberware == null)
            {
                EquippedCyberware = new List<CyberwareSlotEntry>();
            }

            for (int i = 0; i < EquippedCyberware.Count; i++)
            {
                if (EquippedCyberware[i] != null && EquippedCyberware[i].Slot == slot)
                {
                    EquippedCyberware[i].ItemId = itemId;
                    return;
                }
            }

            EquippedCyberware.Add(new CyberwareSlotEntry(slot, itemId));
        }

        public bool HasClaimedSeasonTier(int tier)
        {
            if (ClaimedSeasonTiers == null)
            {
                return false;
            }

            for (int i = 0; i < ClaimedSeasonTiers.Count; i++)
            {
                if (ClaimedSeasonTiers[i] == tier)
                {
                    return true;
                }
            }

            return false;
        }

        public List<string> GetValidationIssues()
        {
            List<string> issues = new List<string>();

            if (string.IsNullOrEmpty(PlayerId)) issues.Add("PlayerId is empty.");
            if (Level < 1) issues.Add("Level must be >= 1.");
            if (Credits < 0) issues.Add("Credits must be >= 0.");
            if (NeuralKeys < 0) issues.Add("NeuralKeys must be >= 0.");
            if (ChromeShards < 0) issues.Add("ChromeShards must be >= 0.");
            if (SeasonXp < 0) issues.Add("SeasonXp must be >= 0.");
            if (MaxHp <= 0f) issues.Add("MaxHp must be > 0.");
            if (CurrentHp < 0f || CurrentHp > MaxHp) issues.Add("CurrentHp out of [0, MaxHp] range.");
            if (MaxRam < 0f) issues.Add("MaxRam must be >= 0.");
            if (CurrentRam < 0f || CurrentRam > MaxRam) issues.Add("CurrentRam out of [0, MaxRam] range.");
            if (BlackwallCorruption < 0f || BlackwallCorruption > MaxBlackwallCorruption) issues.Add("BlackwallCorruption out of [0, 100] range.");
            if (StatTech < 1 || StatCool < 1 || StatReflex < 1 || StatBody < 1 || StatInt < 1) issues.Add("Stats must be >= 1.");
            if (!string.IsNullOrEmpty(ActivePartnerId) && !CanonicalIds.IsValidCharacter(ActivePartnerId)) issues.Add("ActivePartnerId is not a canonical character ID.");
            if (PityState == null) issues.Add("PityState is null.");
            if (NarrativeState == null) issues.Add("NarrativeState is null.");

            return issues;
        }

        /// <summary>
        /// Sanitizes and normalizes all nested state, clamping numeric fields to legal bounds.
        /// </summary>
        public void Validate()
        {
            if (string.IsNullOrEmpty(PlayerId)) PlayerId = "player_local";
            if (Level < 1) Level = 1;
            if (Credits < 0) Credits = 0;
            if (NeuralKeys < 0) NeuralKeys = 0;
            if (ChromeShards < 0) ChromeShards = 0;
            if (SeasonXp < 0) SeasonXp = 0;

            if (MaxHp < 1f) MaxHp = 1f;
            if (CurrentHp < 0f) CurrentHp = 0f;
            if (CurrentHp > MaxHp) CurrentHp = MaxHp;

            if (MaxRam < 0f) MaxRam = 0f;
            if (CurrentRam < 0f) CurrentRam = 0f;
            if (CurrentRam > MaxRam) CurrentRam = MaxRam;

            if (BlackwallCorruption < 0f) BlackwallCorruption = 0f;
            if (BlackwallCorruption > MaxBlackwallCorruption) BlackwallCorruption = MaxBlackwallCorruption;

            if (StatTech < 1) StatTech = 1;
            if (StatCool < 1) StatCool = 1;
            if (StatReflex < 1) StatReflex = 1;
            if (StatBody < 1) StatBody = 1;
            if (StatInt < 1) StatInt = 1;

            if (ClaimedSeasonTiers == null)
            {
                ClaimedSeasonTiers = new List<int>();
            }
            else
            {
                List<int> uniqueTiers = new List<int>(ClaimedSeasonTiers.Count);
                for (int i = 0; i < ClaimedSeasonTiers.Count; i++)
                {
                    int t = ClaimedSeasonTiers[i];
                    if (t >= 1 && t <= 30 && !uniqueTiers.Contains(t))
                    {
                        uniqueTiers.Add(t);
                    }
                }
                uniqueTiers.Sort();
                ClaimedSeasonTiers = uniqueTiers;
            }

            EquippedQuickhacks = DeduplicateStrings(EquippedQuickhacks);
            OwnedItemIds = DeduplicateStrings(OwnedItemIds);

            if (EquippedCyberware == null)
            {
                EquippedCyberware = new List<CyberwareSlotEntry>();
            }
            else
            {
                List<CyberwareSlotEntry> normalizedSlots = new List<CyberwareSlotEntry>(EquippedCyberware.Count);
                for (int i = 0; i < EquippedCyberware.Count; i++)
                {
                    CyberwareSlotEntry entry = EquippedCyberware[i];
                    if (entry == null)
                    {
                        continue;
                    }

                    bool replaced = false;
                    for (int j = 0; j < normalizedSlots.Count; j++)
                    {
                        if (normalizedSlots[j].Slot == entry.Slot)
                        {
                            normalizedSlots[j].ItemId = entry.ItemId;
                            replaced = true;
                            break;
                        }
                    }

                    if (!replaced)
                    {
                        normalizedSlots.Add(entry.Clone());
                    }
                }
                EquippedCyberware = normalizedSlots;
            }

            if (PityState == null)
            {
                PityState = new PityState();
            }
            PityState.Validate();

            if (NarrativeState == null)
            {
                NarrativeState = new NarrativeState();
            }
            NarrativeState.Normalize();

            if (string.IsNullOrEmpty(ActivePartnerId) || !CanonicalIds.IsValidCharacter(ActivePartnerId))
            {
                ActivePartnerId = CanonicalIds.NpcSeraKang;
            }
        }

        public PlayerState Clone()
        {
            PlayerState copy = new PlayerState
            {
                PlayerId = PlayerId,
                Lifepath = Lifepath,
                CurrentDistrict = CurrentDistrict,
                Level = Level,
                Credits = Credits,
                NeuralKeys = NeuralKeys,
                ChromeShards = ChromeShards,
                SeasonXp = SeasonXp,
                ClaimedSeasonTiers = ClaimedSeasonTiers != null ? new List<int>(ClaimedSeasonTiers) : new List<int>(),
                MaxHp = MaxHp,
                CurrentHp = CurrentHp,
                MaxRam = MaxRam,
                CurrentRam = CurrentRam,
                BlackwallCorruption = BlackwallCorruption,
                StatTech = StatTech,
                StatCool = StatCool,
                StatReflex = StatReflex,
                StatBody = StatBody,
                StatInt = StatInt,
                EquippedQuickhacks = EquippedQuickhacks != null ? new List<string>(EquippedQuickhacks) : new List<string>(),
                OwnedItemIds = OwnedItemIds != null ? new List<string>(OwnedItemIds) : new List<string>(),
                PityState = PityState != null ? PityState.Clone() : new PityState(),
                NarrativeState = NarrativeState != null ? NarrativeState.Clone() : new NarrativeState(),
                ActivePartnerId = ActivePartnerId
            };

            copy.EquippedCyberware = new List<CyberwareSlotEntry>();
            if (EquippedCyberware != null)
            {
                for (int i = 0; i < EquippedCyberware.Count; i++)
                {
                    if (EquippedCyberware[i] != null)
                    {
                        copy.EquippedCyberware.Add(EquippedCyberware[i].Clone());
                    }
                }
            }

            copy.Validate();
            return copy;
        }

        private static List<string> DeduplicateStrings(List<string> source)
        {
            List<string> result = new List<string>();
            if (source == null)
            {
                return result;
            }

            for (int i = 0; i < source.Count; i++)
            {
                string value = source[i];
                if (string.IsNullOrEmpty(value))
                {
                    continue;
                }

                bool exists = false;
                for (int j = 0; j < result.Count; j++)
                {
                    if (string.Equals(result[j], value, StringComparison.Ordinal))
                    {
                        exists = true;
                        break;
                    }
                }

                if (!exists)
                {
                    result.Add(value);
                }
            }

            return result;
        }
    }
}
