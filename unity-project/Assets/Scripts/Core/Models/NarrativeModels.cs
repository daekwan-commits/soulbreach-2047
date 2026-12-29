using System;
using System.Collections.Generic;

namespace Soulbreach.Core.Models
{
    [Serializable]
    public class StringIntEntry
    {
        public string Key;
        public int Value;

        public StringIntEntry()
        {
        }

        public StringIntEntry(string key, int value)
        {
            Key = key;
            Value = value;
        }

        public StringIntEntry Clone()
        {
            return new StringIntEntry(Key, Value);
        }
    }

    [Serializable]
    public class StringBoolEntry
    {
        public string Key;
        public bool Value;

        public StringBoolEntry()
        {
        }

        public StringBoolEntry(string key, bool value)
        {
            Key = key;
            Value = value;
        }

        public StringBoolEntry Clone()
        {
            return new StringBoolEntry(Key, Value);
        }
    }

    [Serializable]
    public class SkillCheckSpec
    {
        public SkillCheckStat Stat;
        public int DifficultyClass;

        public SkillCheckSpec()
        {
        }

        public SkillCheckSpec(SkillCheckStat stat, int difficultyClass)
        {
            Stat = stat;
            DifficultyClass = difficultyClass;
        }
    }

    [Serializable]
    public class ChoiceDefinition
    {
        public string ChoiceId;
        public string PromptKey;
        public string RequiredLifepath;
        public SkillCheckSpec SkillCheck;
        public List<string> RequiresAllFlags = new List<string>();
        public List<string> RequiresNoneFlags = new List<string>();
        public List<StringIntEntry> MinFactionReputation = new List<StringIntEntry>();
        public List<StringIntEntry> MinNpcTrust = new List<StringIntEntry>();
        public List<string> SetsFlags = new List<string>();
        public List<string> ClearsFlags = new List<string>();
        public List<StringIntEntry> FactionRepDeltas = new List<StringIntEntry>();
        public List<StringIntEntry> NpcTrustDeltas = new List<StringIntEntry>();
        public List<string> TriggersBetrayalNpcIds = new List<string>();
        public List<StringIntEntry> QuestStageUpdates = new List<StringIntEntry>();
    }

    [Serializable]
    public class ChoiceResult
    {
        public bool Success;
        public bool Applied;
        public string ChoiceId;
        public string FailureReason;
        public bool LifepathCheckPassed = true;
        public bool SkillCheckPassed = true;
        public int SkillCheckTotal;
        public int SkillCheckDc;
        public List<string> FlagsAdded = new List<string>();
        public List<string> FlagsCleared = new List<string>();
        public List<string> BetrayalsTriggered = new List<string>();
        public List<StringIntEntry> UpdatedFactionRep = new List<StringIntEntry>();
        public List<StringIntEntry> UpdatedNpcTrust = new List<StringIntEntry>();
        public List<StringIntEntry> UpdatedQuestStages = new List<StringIntEntry>();
    }

    [Serializable]
    public class EndingRule
    {
        public string EndingId;
        public int Priority;
        public List<string> RequiredFlags = new List<string>();
        public List<string> ForbiddenFlags = new List<string>();
        public List<StringIntEntry> MinFactionReputation = new List<StringIntEntry>();
        public List<StringIntEntry> MinNpcTrust = new List<StringIntEntry>();
        public List<string> RequiredBetrayals = new List<string>();
        public List<string> ForbiddenBetrayals = new List<string>();
        public List<StringIntEntry> MinQuestStages = new List<StringIntEntry>();
    }

    [Serializable]
    public class EndingEvaluation
    {
        public string EndingId;
        public bool IsEligible;
        public bool UsedFallback;
        public int Priority;
        public int Score;
        public List<string> MissingRequirements = new List<string>();
    }

    [Serializable]
    public class NarrativeState
    {
        public const int MinFactionRep = -100;
        public const int MaxFactionRep = 100;
        public const int MinNpcTrust = 0;
        public const int MaxNpcTrust = 100;

        public List<string> Flags = new List<string>();
        public List<StringIntEntry> FactionReputation = new List<StringIntEntry>();
        public List<StringIntEntry> NpcTrust = new List<StringIntEntry>();
        public List<StringBoolEntry> NpcBetrayed = new List<StringBoolEntry>();
        public List<StringIntEntry> QuestStages = new List<StringIntEntry>();

        public static int ClampFactionRep(int value)
        {
            if (value < MinFactionRep) return MinFactionRep;
            if (value > MaxFactionRep) return MaxFactionRep;
            return value;
        }

        public static int ClampNpcTrust(int value)
        {
            if (value < MinNpcTrust) return MinNpcTrust;
            if (value > MaxNpcTrust) return MaxNpcTrust;
            return value;
        }

        public bool HasFlag(string flag)
        {
            if (string.IsNullOrEmpty(flag) || Flags == null)
            {
                return false;
            }

            for (int i = 0; i < Flags.Count; i++)
            {
                if (string.Equals(Flags[i], flag, StringComparison.Ordinal))
                {
                    return true;
                }
            }

            return false;
        }

        public bool AddFlag(string flag)
        {
            if (string.IsNullOrEmpty(flag))
            {
                return false;
            }

            if (Flags == null)
            {
                Flags = new List<string>();
            }

            if (HasFlag(flag))
            {
                return false;
            }

            Flags.Add(flag);
            return true;
        }

        public bool RemoveFlag(string flag)
        {
            if (string.IsNullOrEmpty(flag) || Flags == null)
            {
                return false;
            }

            bool removed = false;
            for (int i = Flags.Count - 1; i >= 0; i--)
            {
                if (string.Equals(Flags[i], flag, StringComparison.Ordinal))
                {
                    Flags.RemoveAt(i);
                    removed = true;
                }
            }

            return removed;
        }

        public int GetFactionReputation(string factionId)
        {
            return GetIntEntry(FactionReputation, factionId, 0);
        }

        public int SetFactionReputation(string factionId, int value)
        {
            if (string.IsNullOrEmpty(factionId))
            {
                return 0;
            }

            if (FactionReputation == null)
            {
                FactionReputation = new List<StringIntEntry>();
            }

            int clamped = ClampFactionRep(value);
            SetIntEntry(FactionReputation, factionId, clamped);
            return clamped;
        }

        public int AddFactionReputation(string factionId, int delta)
        {
            return SetFactionReputation(factionId, GetFactionReputation(factionId) + delta);
        }

        public int GetNpcTrust(string npcId)
        {
            return GetIntEntry(NpcTrust, npcId, 0);
        }

        public int SetNpcTrust(string npcId, int value)
        {
            if (string.IsNullOrEmpty(npcId))
            {
                return 0;
            }

            if (NpcTrust == null)
            {
                NpcTrust = new List<StringIntEntry>();
            }

            int clamped = ClampNpcTrust(value);
            SetIntEntry(NpcTrust, npcId, clamped);
            return clamped;
        }

        public int AddNpcTrust(string npcId, int delta)
        {
            return SetNpcTrust(npcId, GetNpcTrust(npcId) + delta);
        }

        public bool IsNpcBetrayed(string npcId)
        {
            if (string.IsNullOrEmpty(npcId) || NpcBetrayed == null)
            {
                return false;
            }

            for (int i = 0; i < NpcBetrayed.Count; i++)
            {
                if (NpcBetrayed[i] != null && string.Equals(NpcBetrayed[i].Key, npcId, StringComparison.Ordinal))
                {
                    return NpcBetrayed[i].Value;
                }
            }

            return false;
        }

        public void SetNpcBetrayed(string npcId, bool betrayed)
        {
            if (string.IsNullOrEmpty(npcId))
            {
                return;
            }

            if (NpcBetrayed == null)
            {
                NpcBetrayed = new List<StringBoolEntry>();
            }

            for (int i = 0; i < NpcBetrayed.Count; i++)
            {
                if (NpcBetrayed[i] != null && string.Equals(NpcBetrayed[i].Key, npcId, StringComparison.Ordinal))
                {
                    NpcBetrayed[i].Value = betrayed;
                    return;
                }
            }

            NpcBetrayed.Add(new StringBoolEntry(npcId, betrayed));
        }

        public int GetQuestStage(string questId)
        {
            return GetIntEntry(QuestStages, questId, 0);
        }

        public int SetQuestStage(string questId, int stage)
        {
            if (string.IsNullOrEmpty(questId))
            {
                return 0;
            }

            if (QuestStages == null)
            {
                QuestStages = new List<StringIntEntry>();
            }

            int clamped = stage < 0 ? 0 : stage;
            SetIntEntry(QuestStages, questId, clamped);
            return clamped;
        }

        public void Normalize()
        {
            if (Flags == null)
            {
                Flags = new List<string>();
            }
            else
            {
                List<string> normalizedFlags = new List<string>(Flags.Count);
                for (int i = 0; i < Flags.Count; i++)
                {
                    string f = Flags[i];
                    if (string.IsNullOrEmpty(f))
                    {
                        continue;
                    }

                    bool exists = false;
                    for (int j = 0; j < normalizedFlags.Count; j++)
                    {
                        if (string.Equals(normalizedFlags[j], f, StringComparison.Ordinal))
                        {
                            exists = true;
                            break;
                        }
                    }

                    if (!exists)
                    {
                        normalizedFlags.Add(f);
                    }
                }
                normalizedFlags.Sort(StringComparer.Ordinal);
                Flags = normalizedFlags;
            }

            FactionReputation = NormalizeIntEntries(FactionReputation, MinFactionRep, MaxFactionRep);
            NpcTrust = NormalizeIntEntries(NpcTrust, MinNpcTrust, MaxNpcTrust);
            QuestStages = NormalizeIntEntries(QuestStages, 0, int.MaxValue);
            NpcBetrayed = NormalizeBoolEntries(NpcBetrayed);
        }

        public NarrativeState Clone()
        {
            NarrativeState copy = new NarrativeState();
            if (Flags != null)
            {
                copy.Flags = new List<string>(Flags);
            }

            if (FactionReputation != null)
            {
                copy.FactionReputation = new List<StringIntEntry>(FactionReputation.Count);
                for (int i = 0; i < FactionReputation.Count; i++)
                {
                    if (FactionReputation[i] != null)
                    {
                        copy.FactionReputation.Add(FactionReputation[i].Clone());
                    }
                }
            }

            if (NpcTrust != null)
            {
                copy.NpcTrust = new List<StringIntEntry>(NpcTrust.Count);
                for (int i = 0; i < NpcTrust.Count; i++)
                {
                    if (NpcTrust[i] != null)
                    {
                        copy.NpcTrust.Add(NpcTrust[i].Clone());
                    }
                }
            }

            if (NpcBetrayed != null)
            {
                copy.NpcBetrayed = new List<StringBoolEntry>(NpcBetrayed.Count);
                for (int i = 0; i < NpcBetrayed.Count; i++)
                {
                    if (NpcBetrayed[i] != null)
                    {
                        copy.NpcBetrayed.Add(NpcBetrayed[i].Clone());
                    }
                }
            }

            if (QuestStages != null)
            {
                copy.QuestStages = new List<StringIntEntry>(QuestStages.Count);
                for (int i = 0; i < QuestStages.Count; i++)
                {
                    if (QuestStages[i] != null)
                    {
                        copy.QuestStages.Add(QuestStages[i].Clone());
                    }
                }
            }

            copy.Normalize();
            return copy;
        }

        private static int GetIntEntry(List<StringIntEntry> list, string key, int defaultValue)
        {
            if (string.IsNullOrEmpty(key) || list == null)
            {
                return defaultValue;
            }

            for (int i = 0; i < list.Count; i++)
            {
                if (list[i] != null && string.Equals(list[i].Key, key, StringComparison.Ordinal))
                {
                    return list[i].Value;
                }
            }

            return defaultValue;
        }

        private static void SetIntEntry(List<StringIntEntry> list, string key, int value)
        {
            for (int i = 0; i < list.Count; i++)
            {
                if (list[i] != null && string.Equals(list[i].Key, key, StringComparison.Ordinal))
                {
                    list[i].Value = value;
                    return;
                }
            }

            list.Add(new StringIntEntry(key, value));
        }

        private static List<StringIntEntry> NormalizeIntEntries(List<StringIntEntry> source, int min, int max)
        {
            List<StringIntEntry> result = new List<StringIntEntry>();
            if (source == null)
            {
                return result;
            }

            for (int i = 0; i < source.Count; i++)
            {
                StringIntEntry entry = source[i];
                if (entry == null || string.IsNullOrEmpty(entry.Key))
                {
                    continue;
                }

                int clamped = entry.Value;
                if (clamped < min) clamped = min;
                if (clamped > max) clamped = max;

                SetIntEntry(result, entry.Key, clamped);
            }

            result.Sort((a, b) => string.CompareOrdinal(a.Key, b.Key));
            return result;
        }

        private static List<StringBoolEntry> NormalizeBoolEntries(List<StringBoolEntry> source)
        {
            List<StringBoolEntry> result = new List<StringBoolEntry>();
            if (source == null)
            {
                return result;
            }

            for (int i = 0; i < source.Count; i++)
            {
                StringBoolEntry entry = source[i];
                if (entry == null || string.IsNullOrEmpty(entry.Key))
                {
                    continue;
                }

                bool updated = false;
                for (int j = 0; j < result.Count; j++)
                {
                    if (string.Equals(result[j].Key, entry.Key, StringComparison.Ordinal))
                    {
                        result[j].Value = entry.Value;
                        updated = true;
                        break;
                    }
                }

                if (!updated)
                {
                    result.Add(new StringBoolEntry(entry.Key, entry.Value));
                }
            }

            result.Sort((a, b) => string.CompareOrdinal(a.Key, b.Key));
            return result;
        }
    }
}
