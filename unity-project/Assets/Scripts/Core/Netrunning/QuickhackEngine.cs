using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;

namespace Soulbreach.Core.Netrunning
{
    /// <summary>
    /// Pure simulation engine for RAM regeneration, quickhack upload scaling, Daemon Cascade chaining,
    /// Blackwall corruption accumulation/purging, and turret/camera hijacking.
    /// </summary>
    public static class QuickhackEngine
    {
        public const float BaseRamRegenPerSecond = 0.8f;
        public const float IntRegenBonusPerPoint = 0.05f;
        public const float IntUploadScalePerPoint = 0.06f;
        public const float MaxCyberwareUploadReduction = 0.75f;
        public const float MinUploadTimeSeconds = 0.25f;
        public const float BlackwallWarningThreshold = 75f;
        public const float MaxBlackwallCorruption = 100f;
        public const float DefaultTurretHijackDuration = 8f;

        public static float RegenerateRam(PlayerState player, float deltaTime, float regenRateBonus = 0f)
        {
            if (player == null || deltaTime <= 0f)
            {
                return player != null ? player.CurrentRam : 0f;
            }

            float intBonus = Math.Max(0, player.StatInt) * IntRegenBonusPerPoint;
            float rate = Math.Max(0f, BaseRamRegenPerSecond + intBonus + regenRateBonus);
            player.CurrentRam = Math.Min(player.MaxRam, player.CurrentRam + (rate * deltaTime));
            if (player.CurrentRam < 0f)
            {
                player.CurrentRam = 0f;
            }

            return player.CurrentRam;
        }

        public static float ComputeUploadTime(QuickhackSpec spec, PlayerState player, float cyberwareUploadReduction = 0f)
        {
            if (spec == null) throw new ArgumentNullException(nameof(spec));

            float baseTime = spec.BaseUploadTimeSeconds > 0f ? spec.BaseUploadTimeSeconds : MinUploadTimeSeconds;
            int intStat = player != null ? Math.Max(0, player.StatInt) : 0;
            float intScale = 1f / (1f + (intStat * IntUploadScalePerPoint));
            float cwClamp = cyberwareUploadReduction;
            if (cwClamp < 0f) cwClamp = 0f;
            if (cwClamp > MaxCyberwareUploadReduction) cwClamp = MaxCyberwareUploadReduction;

            float scaled = baseTime * intScale * (1f - cwClamp);
            return scaled < MinUploadTimeSeconds ? MinUploadTimeSeconds : scaled;
        }

        public static bool CanCast(
            QuickhackSpec spec,
            PlayerState player,
            EnemyHackState target,
            float remainingCooldown,
            out string failureReason)
        {
            if (spec == null)
            {
                failureReason = "QuickhackSpec is null.";
                return false;
            }

            if (player == null)
            {
                failureReason = "PlayerState is null.";
                return false;
            }

            if (spec.Effect != QuickhackEffect.Purge)
            {
                if (target == null)
                {
                    failureReason = "Target is null.";
                    return false;
                }

                if (!target.IsAlive())
                {
                    failureReason = "Target is already defeated.";
                    return false;
                }
            }

            if (remainingCooldown > 0f)
            {
                failureReason = "Quickhack is on cooldown.";
                return false;
            }

            if (player.CurrentRam < spec.RamCost)
            {
                failureReason = "Insufficient RAM.";
                return false;
            }

            failureReason = null;
            return true;
        }

        public static QuickhackCastResult CastQuickhack(
            QuickhackSpec spec,
            PlayerState player,
            EnemyHackState primaryTarget,
            IList<EnemyHackState> nearbyTargets = null,
            QuickhackRuntimeState runtimeState = null,
            float cyberwareUploadReduction = 0f,
            bool allowCascadeSpread = false)
        {
            QuickhackCastResult result = new QuickhackCastResult();

            float cooldownRemaining = (runtimeState != null && spec != null)
                ? runtimeState.GetCooldown(spec.QuickhackId)
                : 0f;

            string failureReason;
            if (!CanCast(spec, player, primaryTarget, cooldownRemaining, out failureReason))
            {
                result.Success = false;
                result.FailureReason = failureReason;
                result.QuickhackId = spec != null ? spec.QuickhackId : null;
                result.RemainingRam = player != null ? player.CurrentRam : 0f;
                result.CurrentCorruption = player != null ? player.BlackwallCorruption : 0f;
                return result;
            }

            result.QuickhackId = spec.QuickhackId;
            result.Effect = spec.Effect;
            result.PrimaryTargetId = primaryTarget != null ? primaryTarget.TargetId : null;

            float ramCost = spec.RamCost > 0f ? spec.RamCost : 0f;
            player.CurrentRam = Math.Max(0f, player.CurrentRam - ramCost);
            result.RamSpent = ramCost;
            result.RemainingRam = player.CurrentRam;

            float uploadTime = ComputeUploadTime(spec, player, cyberwareUploadReduction);
            result.UploadTimeSeconds = uploadTime;

            float cooldown = spec.CooldownSeconds > 0f ? spec.CooldownSeconds : 0f;
            result.CooldownStartedSeconds = cooldown;
            if (runtimeState != null)
            {
                runtimeState.SetCooldown(spec.QuickhackId, cooldown);
                runtimeState.ActiveUploadQuickhackId = spec.QuickhackId;
                runtimeState.ActiveUploadTargetId = result.PrimaryTargetId;
                runtimeState.ActiveUploadRemaining = uploadTime;
            }

            // Apply primary effect.
            if (spec.Effect == QuickhackEffect.Purge)
            {
                float purgeAmount = spec.Power > 0f ? spec.Power : 30f;
                result.CorruptionReduced = PurgeCorruption(player, purgeAmount);
            }
            else
            {
                ApplyEffectToTarget(spec, primaryTarget, 1f, result, isPrimary: true);

                // Blackwall corruption accumulation for risky daemons.
                float corruptionCost = spec.CorruptionCost > 0f ? spec.CorruptionCost : (spec.IsBlackwallDaemon ? 20f : 0f);
                if (corruptionCost > 0f)
                {
                    float before = player.BlackwallCorruption;
                    player.BlackwallCorruption = Math.Min(MaxBlackwallCorruption, before + corruptionCost);
                    result.CorruptionAdded = player.BlackwallCorruption - before;
                }

                // Daemon Cascade spread when flagged on target, spec, or caller override.
                bool shouldCascade = (allowCascadeSpread || spec.CanCascade || primaryTarget.HasCascadeTag)
                    && nearbyTargets != null
                    && nearbyTargets.Count > 0;

                if (shouldCascade)
                {
                    int maxSpread = spec.MaxCascadeTargets > 0 ? spec.MaxCascadeTargets : 3;
                    float effectiveness = spec.CascadeEffectiveness > 0f ? spec.CascadeEffectiveness : 0.65f;
                    int spreadCount = 0;

                    for (int i = 0; i < nearbyTargets.Count && spreadCount < maxSpread; i++)
                    {
                        EnemyHackState candidate = nearbyTargets[i];
                        if (candidate == null || candidate == primaryTarget || !candidate.IsAlive())
                        {
                            continue;
                        }

                        if (!string.IsNullOrEmpty(primaryTarget.TargetId) &&
                            string.Equals(candidate.TargetId, primaryTarget.TargetId, StringComparison.Ordinal))
                        {
                            continue;
                        }

                        ApplyEffectToTarget(spec, candidate, effectiveness, result, isPrimary: false);
                        result.SpreadTargetIds.Add(candidate.TargetId);
                        spreadCount++;
                    }

                    result.CascadeTriggered = spreadCount > 0;
                }
            }

            result.CurrentCorruption = player.BlackwallCorruption;
            result.BlackwallWarningTriggered = IsBlackwallWarning(player);
            result.Success = true;
            return result;
        }

        public static float PurgeCorruption(PlayerState player, float amount)
        {
            if (player == null || amount <= 0f)
            {
                return 0f;
            }

            float before = player.BlackwallCorruption;
            float after = Math.Max(0f, before - amount);
            player.BlackwallCorruption = after;
            return before - after;
        }

        public static bool IsBlackwallWarning(PlayerState player)
        {
            return player != null && player.BlackwallCorruption >= BlackwallWarningThreshold;
        }

        public static void ToggleTurretHijack(TurretHackState turret, bool hijacked, float durationSeconds = DefaultTurretHijackDuration)
        {
            if (turret == null)
            {
                return;
            }

            if (hijacked)
            {
                turret.IsHijacked = true;
                turret.IsHostileToEnemies = true;
                turret.HijackDurationRemaining = durationSeconds > 0f ? durationSeconds : DefaultTurretHijackDuration;
            }
            else
            {
                turret.IsHijacked = false;
                turret.IsHostileToEnemies = false;
                turret.HijackDurationRemaining = 0f;
            }
        }

        public static void TickTurretHijack(TurretHackState turret, float deltaTime)
        {
            if (turret == null || deltaTime <= 0f || !turret.IsHijacked)
            {
                return;
            }

            turret.HijackDurationRemaining -= deltaTime;
            if (turret.HijackDurationRemaining <= 0f)
            {
                turret.HijackDurationRemaining = 0f;
                turret.IsHijacked = false;
                turret.IsHostileToEnemies = false;
            }
        }

        public static void TickTargets(IList<EnemyHackState> targets, float deltaTime)
        {
            if (targets == null || deltaTime <= 0f)
            {
                return;
            }

            for (int i = 0; i < targets.Count; i++)
            {
                EnemyHackState t = targets[i];
                if (t == null)
                {
                    continue;
                }

                if (t.WeakpointRevealRemaining > 0f)
                {
                    t.WeakpointRevealRemaining -= deltaTime;
                    if (t.WeakpointRevealRemaining <= 0f)
                    {
                        t.WeakpointRevealRemaining = 0f;
                        t.WeakpointsRevealed = false;
                    }
                }

                if (t.CascadeTagRemaining > 0f)
                {
                    t.CascadeTagRemaining -= deltaTime;
                    if (t.CascadeTagRemaining <= 0f)
                    {
                        t.CascadeTagRemaining = 0f;
                        t.HasCascadeTag = false;
                    }
                }

                if (t.SuppressedRemaining > 0f)
                {
                    t.SuppressedRemaining -= deltaTime;
                    if (t.SuppressedRemaining <= 0f)
                    {
                        t.SuppressedRemaining = 0f;
                        t.IsSuppressed = false;
                    }
                }

                if (t.ControlRemaining > 0f)
                {
                    t.ControlRemaining -= deltaTime;
                    if (t.ControlRemaining <= 0f)
                    {
                        t.ControlRemaining = 0f;
                        t.IsControlled = false;
                    }
                }

                if (t.StealthBlindRemaining > 0f)
                {
                    t.StealthBlindRemaining -= deltaTime;
                    if (t.StealthBlindRemaining <= 0f)
                    {
                        t.StealthBlindRemaining = 0f;
                        t.IsStealthBlinded = false;
                    }
                }

                if (t.HijackDurationRemaining > 0f)
                {
                    t.HijackDurationRemaining -= deltaTime;
                    if (t.HijackDurationRemaining <= 0f)
                    {
                        t.HijackDurationRemaining = 0f;
                        t.IsHijacked = false;
                    }
                }
            }
        }

        public static void TickRuntimeState(QuickhackRuntimeState runtimeState, float deltaTime)
        {
            if (runtimeState == null || deltaTime <= 0f)
            {
                return;
            }

            if (runtimeState.ActiveUploadRemaining > 0f)
            {
                runtimeState.ActiveUploadRemaining -= deltaTime;
                if (runtimeState.ActiveUploadRemaining <= 0f)
                {
                    runtimeState.ActiveUploadRemaining = 0f;
                    runtimeState.ActiveUploadQuickhackId = null;
                    runtimeState.ActiveUploadTargetId = null;
                }
            }

            if (runtimeState.Cooldowns != null)
            {
                for (int i = runtimeState.Cooldowns.Count - 1; i >= 0; i--)
                {
                    StringFloatEntry entry = runtimeState.Cooldowns[i];
                    if (entry == null)
                    {
                        runtimeState.Cooldowns.RemoveAt(i);
                        continue;
                    }

                    entry.Value -= deltaTime;
                    if (entry.Value <= 0f)
                    {
                        runtimeState.Cooldowns.RemoveAt(i);
                    }
                }
            }
        }

        private static void ApplyEffectToTarget(
            QuickhackSpec spec,
            EnemyHackState target,
            float scale,
            QuickhackCastResult result,
            bool isPrimary)
        {
            float duration = (spec.DurationSeconds > 0f ? spec.DurationSeconds : 6f) * scale;
            target.HackStackCount += 1;

            switch (spec.Effect)
            {
                case QuickhackEffect.Damage:
                    {
                        float dmg = Math.Max(1f, spec.Power * scale);
                        target.ApplyDamage(dmg);
                        if (isPrimary)
                        {
                            result.PrimaryDamage = dmg;
                        }
                        break;
                    }

                case QuickhackEffect.Control:
                    target.IsControlled = true;
                    target.ControlRemaining = Math.Max(target.ControlRemaining, duration);
                    break;

                case QuickhackEffect.Stealth:
                    target.IsStealthBlinded = true;
                    target.StealthBlindRemaining = Math.Max(target.StealthBlindRemaining, duration);
                    break;

                case QuickhackEffect.Hijack:
                    target.IsHijacked = true;
                    target.HijackDurationRemaining = Math.Max(target.HijackDurationRemaining, duration);
                    if (isPrimary)
                    {
                        result.HijackApplied = true;
                        result.HijackDurationSeconds = target.HijackDurationRemaining;
                    }
                    break;
            }
        }
    }
}
