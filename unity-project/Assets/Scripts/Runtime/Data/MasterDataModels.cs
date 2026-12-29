using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;

namespace Soulbreach.Runtime.Data
{
    [Serializable]
    public class FactionData
    {
        public string id;
        public string nameKey;
        public string summaryKey;
        public string ideologyKey;
        public string accentHex;
        public int territoryPct;
        public string homeDistrict;
        public string leaderName;
        public string leaderNameKey;
        public List<string> rivals = new List<string>();
        public List<string> allies = new List<string>();
    }

    [Serializable]
    public class DialogueStatCheckDto
    {
        public string stat;
        public int dc;
    }

    [Serializable]
    public class DialogueChoiceDto
    {
        public string id;
        public string textKey;
        public string nextNodeId;
        public string lifepathCheck;
        public DialogueStatCheckDto statCheck;
        public float timedSec;
        public List<string> setsFlags = new List<string>();
        public List<string> clearsFlags = new List<string>();
        public List<string> triggersBetrayalNpcIds = new List<string>();
        public Dictionary<string, int> factionRepDelta = new Dictionary<string, int>();
        public Dictionary<string, int> npcTrustDelta = new Dictionary<string, int>();

        public ChoiceDefinition ToCoreChoice()
        {
            ChoiceDefinition def = new ChoiceDefinition
            {
                ChoiceId = id,
                PromptKey = textKey,
                RequiredLifepath = lifepathCheck,
                SetsFlags = setsFlags != null ? new List<string>(setsFlags) : new List<string>(),
                ClearsFlags = clearsFlags != null ? new List<string>(clearsFlags) : new List<string>(),
                TriggersBetrayalNpcIds = triggersBetrayalNpcIds != null ? new List<string>(triggersBetrayalNpcIds) : new List<string>()
            };

            if (statCheck != null && !string.IsNullOrEmpty(statCheck.stat))
            {
                def.SkillCheck = new SkillCheckSpec(ParseSkillStat(statCheck.stat), statCheck.dc);
            }

            if (factionRepDelta != null)
            {
                foreach (KeyValuePair<string, int> kv in factionRepDelta)
                {
                    def.FactionRepDeltas.Add(new StringIntEntry(kv.Key, kv.Value));
                }
            }

            if (npcTrustDelta != null)
            {
                foreach (KeyValuePair<string, int> kv in npcTrustDelta)
                {
                    def.NpcTrustDeltas.Add(new StringIntEntry(kv.Key, kv.Value));
                }
            }

            return def;
        }

        public static SkillCheckStat ParseSkillStat(string statName)
        {
            if (string.IsNullOrEmpty(statName))
            {
                return SkillCheckStat.Cool;
            }

            switch (statName.Trim().ToLowerInvariant())
            {
                case "tech": return SkillCheckStat.Tech;
                case "cool": return SkillCheckStat.Cool;
                case "street_cred": return SkillCheckStat.Cool;
                case "reflex": return SkillCheckStat.Reflex;
                case "body": return SkillCheckStat.Body;
                case "intelligence":
                case "int":
                case "netrunning": return SkillCheckStat.Int;
                default: return SkillCheckStat.Cool;
            }
        }
    }

    [Serializable]
    public class DialogueNodeDto
    {
        public string id;
        public string speaker;
        public string textKey;
        public float timedSec;
        public List<DialogueChoiceDto> choices = new List<DialogueChoiceDto>();
    }

    [Serializable]
    public class DialogueThreadDto
    {
        public string id;
        public string npcId;
        public string districtId;
        public string titleKey;
        public string entryNodeId;
        public List<DialogueNodeDto> nodes = new List<DialogueNodeDto>();

        public DialogueNodeDto FindNode(string nodeId)
        {
            if (string.IsNullOrEmpty(nodeId) || nodes == null)
            {
                return null;
            }

            for (int i = 0; i < nodes.Count; i++)
            {
                if (nodes[i] != null && string.Equals(nodes[i].id, nodeId, StringComparison.Ordinal))
                {
                    return nodes[i];
                }
            }

            return null;
        }
    }

    [Serializable]
    public class BannerPoolItemDto
    {
        public string itemId;
        public string itemType;
        public string rarity;
    }

    [Serializable]
    public class BannerDto
    {
        public string id;
        public string nameKey;
        public string descKey;
        public int singleCostKeys = 1;
        public int multiCostKeys = 10;
        public List<string> featuredSsrIds = new List<string>();
        public List<BannerPoolItemDto> pool = new List<BannerPoolItemDto>();
    }

    [Serializable]
    public class QuestObjectiveDto
    {
        public string id;
        public string textKey;
        public string districtId;
    }

    [Serializable]
    public class MainActDto
    {
        public string id;
        public int actNumber;
        public string titleKey;
        public string summaryKey;
        public string districtId;
        public List<QuestObjectiveDto> objectives = new List<QuestObjectiveDto>();
    }

    [Serializable]
    public class EndingCatalogDto
    {
        public string id;
        public string titleKey;
        public string summaryKey;
        public string epilogueKey;
        public int priority;
        public List<string> requiredFlags = new List<string>();
        public List<string> forbiddenFlags = new List<string>();
        public Dictionary<string, int> minFactionRep = new Dictionary<string, int>();
        public Dictionary<string, int> minNpcTrust = new Dictionary<string, int>();

        public EndingRule ToCoreRule()
        {
            EndingRule rule = new EndingRule
            {
                EndingId = id,
                Priority = priority,
                RequiredFlags = requiredFlags != null ? new List<string>(requiredFlags) : new List<string>(),
                ForbiddenFlags = forbiddenFlags != null ? new List<string>(forbiddenFlags) : new List<string>()
            };

            if (minFactionRep != null)
            {
                foreach (KeyValuePair<string, int> kv in minFactionRep)
                {
                    rule.MinFactionReputation.Add(new StringIntEntry(kv.Key, kv.Value));
                }
            }

            if (minNpcTrust != null)
            {
                foreach (KeyValuePair<string, int> kv in minNpcTrust)
                {
                    rule.MinNpcTrust.Add(new StringIntEntry(kv.Key, kv.Value));
                }
            }

            return rule;
        }
    }

    public static class SoulbreachParseHelpers
    {
        public static Rarity ParseRarity(string raw)
        {
            if (string.IsNullOrEmpty(raw))
            {
                return Rarity.R;
            }

            switch (raw.Trim().ToUpperInvariant())
            {
                case "SSR": return Rarity.SSR;
                case "SR": return Rarity.SR;
                default: return Rarity.R;
            }
        }

        public static CyberwareSlot ParseCyberwareSlot(string raw)
        {
            if (string.IsNullOrEmpty(raw))
            {
                return CyberwareSlot.NeuralOs;
            }

            switch (raw.Trim().ToLowerInvariant())
            {
                case "neural_os": return CyberwareSlot.NeuralOs;
                case "sandevistan": return CyberwareSlot.Sandevistan;
                case "optics": return CyberwareSlot.Optics;
                case "frame": return CyberwareSlot.Frame;
                default: return CyberwareSlot.NeuralOs;
            }
        }

        public static QuickhackEffect ParseQuickhackEffect(string raw)
        {
            if (string.IsNullOrEmpty(raw))
            {
                return QuickhackEffect.Damage;
            }

            switch (raw.Trim().ToLowerInvariant())
            {
                case "damage": return QuickhackEffect.Damage;
                case "control": return QuickhackEffect.Control;
                case "stealth": return QuickhackEffect.Stealth;
                case "hijack": return QuickhackEffect.Hijack;
                case "purge": return QuickhackEffect.Purge;
                default: return QuickhackEffect.Damage;
            }
        }
    }
}
