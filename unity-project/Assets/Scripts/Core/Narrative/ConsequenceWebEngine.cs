using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;

namespace Soulbreach.Core.Narrative
{
    /// <summary>
    /// Evaluates Lifepath/stat-gated narrative choices, applies clamped consequence mutations,
    /// and resolves deterministic branching endings.
    /// </summary>
    public static class ConsequenceWebEngine
    {
        public static ChoiceResult ApplyChoice(PlayerState player, ChoiceDefinition choice, int statRollBonus = 0)
        {
            ChoiceResult result = new ChoiceResult();
            if (choice == null)
            {
                result.Success = false;
                result.Applied = false;
                result.FailureReason = "ChoiceDefinition is null.";
                return result;
            }

            result.ChoiceId = choice.ChoiceId;

            if (player == null)
            {
                result.Success = false;
                result.Applied = false;
                result.FailureReason = "PlayerState is null.";
                return result;
            }

            if (player.NarrativeState == null)
            {
                player.NarrativeState = new NarrativeState();
            }

            NarrativeState narrative = player.NarrativeState;
            narrative.Normalize();

            // 1. Validate Lifepath requirement
            if (!string.IsNullOrEmpty(choice.RequiredLifepath))
            {
                string playerLifepathId = CanonicalIds.ToId(player.Lifepath);
                if (!string.Equals(playerLifepathId, choice.RequiredLifepath, StringComparison.Ordinal))
                {
                    result.Success = false;
                    result.Applied = false;
                    result.LifepathCheckPassed = false;
                    result.FailureReason = "Requires lifepath: " + choice.RequiredLifepath;
                    return result;
                }
            }

            // 2. Validate Stat DC check
            if (choice.SkillCheck != null)
            {
                int total = player.GetStat(choice.SkillCheck.Stat) + statRollBonus;
                result.SkillCheckTotal = total;
                result.SkillCheckDc = choice.SkillCheck.DifficultyClass;
                if (total < choice.SkillCheck.DifficultyClass)
                {
                    result.Success = false;
                    result.Applied = false;
                    result.SkillCheckPassed = false;
                    result.FailureReason = "Failed " + choice.SkillCheck.Stat + " check (" + total + " < DC " + choice.SkillCheck.DifficultyClass + ").";
                    return result;
                }
            }

            // 3. Validate required flags
            if (choice.RequiresAllFlags != null)
            {
                for (int i = 0; i < choice.RequiresAllFlags.Count; i++)
                {
                    string flag = choice.RequiresAllFlags[i];
                    if (!string.IsNullOrEmpty(flag) && !narrative.HasFlag(flag))
                    {
                        result.Success = false;
                        result.Applied = false;
                        result.FailureReason = "Missing required flag: " + flag;
                        return result;
                    }
                }
            }

            // 4. Validate forbidden flags
            if (choice.RequiresNoneFlags != null)
            {
                for (int i = 0; i < choice.RequiresNoneFlags.Count; i++)
                {
                    string flag = choice.RequiresNoneFlags[i];
                    if (!string.IsNullOrEmpty(flag) && narrative.HasFlag(flag))
                    {
                        result.Success = false;
                        result.Applied = false;
                        result.FailureReason = "Blocked by active flag: " + flag;
                        return result;
                    }
                }
            }

            // 5. Validate minimum faction reputation
            if (choice.MinFactionReputation != null)
            {
                for (int i = 0; i < choice.MinFactionReputation.Count; i++)
                {
                    StringIntEntry req = choice.MinFactionReputation[i];
                    if (req == null || string.IsNullOrEmpty(req.Key)) continue;
                    int current = narrative.GetFactionReputation(req.Key);
                    if (current < req.Value)
                    {
                        result.Success = false;
                        result.Applied = false;
                        result.FailureReason = "Insufficient faction rep for " + req.Key + " (" + current + " < " + req.Value + ").";
                        return result;
                    }
                }
            }

            // 6. Validate minimum NPC trust
            if (choice.MinNpcTrust != null)
            {
                for (int i = 0; i < choice.MinNpcTrust.Count; i++)
                {
                    StringIntEntry req = choice.MinNpcTrust[i];
                    if (req == null || string.IsNullOrEmpty(req.Key)) continue;
                    int current = narrative.GetNpcTrust(req.Key);
                    if (current < req.Value)
                    {
                        result.Success = false;
                        result.Applied = false;
                        result.FailureReason = "Insufficient NPC trust for " + req.Key + " (" + current + " < " + req.Value + ").";
                        return result;
                    }
                }
            }

            // All checks passed — apply mutations atomically.
            if (choice.ClearsFlags != null)
            {
                for (int i = 0; i < choice.ClearsFlags.Count; i++)
                {
                    string flag = choice.ClearsFlags[i];
                    if (narrative.RemoveFlag(flag))
                    {
                        result.FlagsCleared.Add(flag);
                    }
                }
            }

            if (choice.SetsFlags != null)
            {
                for (int i = 0; i < choice.SetsFlags.Count; i++)
                {
                    string flag = choice.SetsFlags[i];
                    if (narrative.AddFlag(flag))
                    {
                        result.FlagsAdded.Add(flag);
                    }
                }
            }

            if (choice.FactionRepDeltas != null)
            {
                for (int i = 0; i < choice.FactionRepDeltas.Count; i++)
                {
                    StringIntEntry delta = choice.FactionRepDeltas[i];
                    if (delta == null || string.IsNullOrEmpty(delta.Key)) continue;
                    int updated = narrative.AddFactionReputation(delta.Key, delta.Value);
                    result.UpdatedFactionRep.Add(new StringIntEntry(delta.Key, updated));
                }
            }

            if (choice.NpcTrustDeltas != null)
            {
                for (int i = 0; i < choice.NpcTrustDeltas.Count; i++)
                {
                    StringIntEntry delta = choice.NpcTrustDeltas[i];
                    if (delta == null || string.IsNullOrEmpty(delta.Key)) continue;
                    int updated = narrative.AddNpcTrust(delta.Key, delta.Value);
                    result.UpdatedNpcTrust.Add(new StringIntEntry(delta.Key, updated));
                }
            }

            if (choice.TriggersBetrayalNpcIds != null)
            {
                for (int i = 0; i < choice.TriggersBetrayalNpcIds.Count; i++)
                {
                    string npcId = choice.TriggersBetrayalNpcIds[i];
                    if (string.IsNullOrEmpty(npcId)) continue;
                    narrative.SetNpcBetrayed(npcId, true);
                    result.BetrayalsTriggered.Add(npcId);
                }
            }

            if (choice.QuestStageUpdates != null)
            {
                for (int i = 0; i < choice.QuestStageUpdates.Count; i++)
                {
                    StringIntEntry update = choice.QuestStageUpdates[i];
                    if (update == null || string.IsNullOrEmpty(update.Key)) continue;
                    int updated = narrative.SetQuestStage(update.Key, update.Value);
                    result.UpdatedQuestStages.Add(new StringIntEntry(update.Key, updated));
                }
            }

            narrative.Normalize();
            result.Success = true;
            result.Applied = true;
            return result;
        }

        public static List<EndingEvaluation> EvaluateAllEndings(NarrativeState state, IList<EndingRule> rules)
        {
            if (state == null) state = new NarrativeState();
            if (rules == null) rules = CreateDefaultEndingRules();

            List<EndingEvaluation> evaluations = new List<EndingEvaluation>(rules.Count);

            for (int i = 0; i < rules.Count; i++)
            {
                EndingRule rule = rules[i];
                if (rule == null) continue;

                EndingEvaluation eval = new EndingEvaluation
                {
                    EndingId = rule.EndingId,
                    Priority = rule.Priority,
                    MissingRequirements = new List<string>()
                };

                int metCount = 0;

                if (rule.RequiredFlags != null)
                {
                    for (int j = 0; j < rule.RequiredFlags.Count; j++)
                    {
                        string flag = rule.RequiredFlags[j];
                        if (string.IsNullOrEmpty(flag)) continue;
                        if (state.HasFlag(flag))
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("flag:" + flag);
                        }
                    }
                }

                if (rule.ForbiddenFlags != null)
                {
                    for (int j = 0; j < rule.ForbiddenFlags.Count; j++)
                    {
                        string flag = rule.ForbiddenFlags[j];
                        if (string.IsNullOrEmpty(flag)) continue;
                        if (!state.HasFlag(flag))
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("forbidden_flag:" + flag);
                        }
                    }
                }

                if (rule.MinFactionReputation != null)
                {
                    for (int j = 0; j < rule.MinFactionReputation.Count; j++)
                    {
                        StringIntEntry req = rule.MinFactionReputation[j];
                        if (req == null || string.IsNullOrEmpty(req.Key)) continue;
                        int current = state.GetFactionReputation(req.Key);
                        if (current >= req.Value)
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("faction:" + req.Key + ">=" + req.Value);
                        }
                    }
                }

                if (rule.MinNpcTrust != null)
                {
                    for (int j = 0; j < rule.MinNpcTrust.Count; j++)
                    {
                        StringIntEntry req = rule.MinNpcTrust[j];
                        if (req == null || string.IsNullOrEmpty(req.Key)) continue;
                        int current = state.GetNpcTrust(req.Key);
                        if (current >= req.Value)
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("npc_trust:" + req.Key + ">=" + req.Value);
                        }
                    }
                }

                if (rule.RequiredBetrayals != null)
                {
                    for (int j = 0; j < rule.RequiredBetrayals.Count; j++)
                    {
                        string npcId = rule.RequiredBetrayals[j];
                        if (string.IsNullOrEmpty(npcId)) continue;
                        if (state.IsNpcBetrayed(npcId))
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("betrayed:" + npcId);
                        }
                    }
                }

                if (rule.ForbiddenBetrayals != null)
                {
                    for (int j = 0; j < rule.ForbiddenBetrayals.Count; j++)
                    {
                        string npcId = rule.ForbiddenBetrayals[j];
                        if (string.IsNullOrEmpty(npcId)) continue;
                        if (!state.IsNpcBetrayed(npcId))
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("not_betrayed:" + npcId);
                        }
                    }
                }

                if (rule.MinQuestStages != null)
                {
                    for (int j = 0; j < rule.MinQuestStages.Count; j++)
                    {
                        StringIntEntry req = rule.MinQuestStages[j];
                        if (req == null || string.IsNullOrEmpty(req.Key)) continue;
                        int current = state.GetQuestStage(req.Key);
                        if (current >= req.Value)
                        {
                            metCount++;
                        }
                        else
                        {
                            eval.MissingRequirements.Add("quest:" + req.Key + ">=" + req.Value);
                        }
                    }
                }

                eval.IsEligible = eval.MissingRequirements.Count == 0;
                eval.Score = eval.IsEligible ? (rule.Priority * 100 + metCount) : metCount;
                evaluations.Add(eval);
            }

            // Deterministic ordering: highest Priority first, then Ordinal ascending EndingId tie-breaker.
            evaluations.Sort((a, b) =>
            {
                int priorityCmp = b.Priority.CompareTo(a.Priority);
                if (priorityCmp != 0) return priorityCmp;
                return string.CompareOrdinal(a.EndingId, b.EndingId);
            });

            return evaluations;
        }

        /// <summary>
        /// Deterministically resolves the highest-priority eligible ending.
        /// Tie-breaker: Ordinal ascending <see cref="EndingEvaluation.EndingId"/>.
        /// Safe fallback policy: If no rule is eligible, returns <see cref="CanonicalIds.EndingCivicLiberation"/>
        /// with <see cref="EndingEvaluation.UsedFallback"/> set to <c>true</c> and <see cref="EndingEvaluation.IsEligible"/> set to <c>false</c>.
        /// </summary>
        public static EndingEvaluation ResolveEnding(NarrativeState state, IList<EndingRule> rules)
        {
            List<EndingEvaluation> evaluations = EvaluateAllEndings(state, rules);

            for (int i = 0; i < evaluations.Count; i++)
            {
                if (evaluations[i].IsEligible)
                {
                    return evaluations[i];
                }
            }

            // Safe fallback policy: pick canonical civic liberation evaluation if present, else synthesize one.
            for (int i = 0; i < evaluations.Count; i++)
            {
                if (string.Equals(evaluations[i].EndingId, CanonicalIds.EndingCivicLiberation, StringComparison.Ordinal))
                {
                    EndingEvaluation fallback = evaluations[i];
                    fallback.UsedFallback = true;
                    return fallback;
                }
            }

            return new EndingEvaluation
            {
                EndingId = CanonicalIds.EndingCivicLiberation,
                IsEligible = false,
                UsedFallback = true,
                Priority = 0,
                Score = 0,
                MissingRequirements = new List<string> { "fallback:no_eligible_ending" }
            };
        }

        public static List<EndingRule> CreateDefaultEndingRules()
        {
            return new List<EndingRule>
            {
                new EndingRule
                {
                    EndingId = CanonicalIds.EndingBlackwallSingularity,
                    Priority = 100,
                    RequiredFlags = new List<string> { "nyx_handshake_complete", "ending_path_singularity" },
                    ForbiddenFlags = new List<string> { "nyx_firewall_purged" },
                    MinFactionReputation = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.FactionBlackwallSyndicate, 25)
                    },
                    MinNpcTrust = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.NpcZeroMori, 35)
                    }
                },
                new EndingRule
                {
                    EndingId = CanonicalIds.EndingOrbitalAscension,
                    Priority = 90,
                    RequiredFlags = new List<string> { "orbital_key_forged", "sera_data_secured", "ending_path_ascension" },
                    ForbiddenFlags = new List<string> { "orbital_lift_sabotaged" },
                    MinFactionReputation = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.FactionOrbisKagura, 20),
                        new StringIntEntry(CanonicalIds.FactionPacificaWatch, 15)
                    },
                    MinNpcTrust = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.NpcSeraKang, 30),
                        new StringIntEntry(CanonicalIds.NpcCaptainReyes, 20)
                    }
                },
                new EndingRule
                {
                    EndingId = CanonicalIds.EndingCivicLiberation,
                    Priority = 80,
                    RequiredFlags = new List<string> { "civic_relay_armed", "han_dossier_verified", "ending_path_liberation" },
                    ForbiddenFlags = new List<string> { "engram_vault_locked" },
                    MinFactionReputation = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.FactionCivicFront, 25),
                        new StringIntEntry(CanonicalIds.FactionChromeTigers, 15)
                    },
                    MinNpcTrust = new List<StringIntEntry>
                    {
                        new StringIntEntry(CanonicalIds.NpcLyraChen, 30),
                        new StringIntEntry(CanonicalIds.NpcDocVoss, 25)
                    }
                }
            };
        }
    }
}
