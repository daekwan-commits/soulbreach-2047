using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;

namespace Soulbreach.Core.Combat
{
    /// <summary>
    /// Deterministic weapon combat and canonical partner skill resolution engine.
    /// </summary>
    public static class CombatResolver
    {
        public const float TechBaseArmorPenetration = 0.35f;
        public const float TechChargedBonusArmorPenetration = 0.20f;
        public const float PowerRicochetCritChanceBonus = 0.25f;
        public const float KatanaParryArmorPenetrationBonus = 0.20f;
        public const float SmartEvasionNegation = 0.30f;
        public const float RevealedWeakpointBonusMultiplier = 0.25f;
        public const float RevealedCritChanceBonus = 0.10f;
        public const float BlackwallWarningThreshold = 75f;
        public const float ArmorMitigationConstant = 100f;

        public static CombatHitResult ResolveHit(WeaponStats weapon, TargetStats target, AttackContext context)
        {
            if (weapon == null) throw new ArgumentNullException(nameof(weapon));
            if (target == null) throw new ArgumentNullException(nameof(target));
            if (context == null) context = new AttackContext();

            float baseDamage = weapon.BaseDamage > 0f ? weapon.BaseDamage : 1f;
            float classBonusMultiplier = 1f;
            float armorPen = Clamp01(weapon.ArmorPenetration + context.BonusArmorPenetration);
            float critChance = weapon.CritChance + context.BonusCritChance;
            float critMultiplier = weapon.CritMultiplier > 1f ? weapon.CritMultiplier : 1.5f;
            critMultiplier += Math.Max(0f, context.BonusCritMultiplier);

            bool isRicochet = false;
            bool isAutoLocked = false;
            bool isParryCounter = false;
            bool isDashStrike = false;

            float effectiveEvasion = Clamp(target.Evasion, 0f, 0.75f);

            switch (weapon.WeaponClass)
            {
                case WeaponClass.Power:
                    if (context.IsRicochet || context.RicochetRoll < Clamp01(weapon.RicochetChance))
                    {
                        isRicochet = true;
                        critChance += PowerRicochetCritChanceBonus;
                        float ricochetMult = weapon.RicochetBonusMultiplier > 1f ? weapon.RicochetBonusMultiplier : 1.25f;
                        classBonusMultiplier *= ricochetMult;
                    }
                    break;

                case WeaponClass.Tech:
                    armorPen += TechBaseArmorPenetration;
                    if (context.IsChargedShot)
                    {
                        armorPen += TechChargedBonusArmorPenetration;
                        classBonusMultiplier *= 1.15f;
                    }
                    break;

                case WeaponClass.Smart:
                    if (context.IsAutoLocked)
                    {
                        isAutoLocked = true;
                        float smartBonus = weapon.SmartLockBonus > 0f ? weapon.SmartLockBonus : 0.15f;
                        classBonusMultiplier *= 1f + smartBonus;
                        effectiveEvasion = Math.Max(0f, effectiveEvasion - SmartEvasionNegation);
                    }
                    else
                    {
                        effectiveEvasion = Math.Max(0f, effectiveEvasion - (SmartEvasionNegation * 0.5f));
                    }
                    break;

                case WeaponClass.Katana:
                    if (context.IsParryCounter)
                    {
                        isParryCounter = true;
                        float parryMult = weapon.ParryCounterMultiplier > 1f ? weapon.ParryCounterMultiplier : 1.75f;
                        classBonusMultiplier *= parryMult;
                        armorPen += KatanaParryArmorPenetrationBonus;
                    }
                    if (context.IsDashStrike)
                    {
                        isDashStrike = true;
                        float dashMult = weapon.DashStrikeMultiplier > 1f ? weapon.DashStrikeMultiplier : 1.35f;
                        classBonusMultiplier *= dashMult;
                    }
                    break;
            }

            // Smart auto-lock prevents evasion-driven damage dropoff; other weapons take modest grazing reduction.
            float reliabilityFactor = 1f - (effectiveEvasion * 0.5f);
            if (isAutoLocked && reliabilityFactor < 1f)
            {
                reliabilityFactor = 1f;
            }

            if (target.WeakpointsRevealed)
            {
                critChance += RevealedCritChanceBonus;
            }

            float clampedCritChance = Clamp01(critChance);
            bool isCrit = context.CritRoll < clampedCritChance;

            float weakpointMultiplier = 1f;
            if (context.IsWeakpointHit)
            {
                float baseWp = weapon.WeakpointMultiplier > 1f ? weapon.WeakpointMultiplier : 1.5f;
                weakpointMultiplier = baseWp + (target.WeakpointsRevealed ? RevealedWeakpointBonusMultiplier : 0f);
            }

            float sandevistanDamageMult = 1f;
            float sandevistanSpeedMult = 1f;
            if (context.IsSandevistanActive)
            {
                sandevistanDamageMult = context.SandevistanDamageMultiplier > 0f ? context.SandevistanDamageMultiplier : 1.30f;
                sandevistanSpeedMult = context.SandevistanSpeedMultiplier > 0f ? context.SandevistanSpeedMultiplier : 1.40f;
            }

            float externalMult = context.ExternalDamageMultiplier > 0f ? context.ExternalDamageMultiplier : 1f;

            float rawDamage = baseDamage
                * classBonusMultiplier
                * reliabilityFactor
                * (isCrit ? critMultiplier : 1f)
                * weakpointMultiplier
                * sandevistanDamageMult
                * externalMult;

            float effectiveArmorPen = Clamp01(armorPen);
            float effectiveArmor = Math.Max(0f, target.Armor * (1f - effectiveArmorPen));
            float mitigationFactor = ArmorMitigationConstant / (ArmorMitigationConstant + effectiveArmor);

            float mitigatedDamage = rawDamage * mitigationFactor;
            bool floorApplied = mitigatedDamage < 1f;
            int finalDamage = Math.Max(1, (int)Math.Round(mitigatedDamage, MidpointRounding.AwayFromZero));

            return new CombatHitResult
            {
                WeaponClass = weapon.WeaponClass,
                FinalDamage = finalDamage,
                RawDamageBeforeMitigation = rawDamage,
                ArmorMitigationFactor = mitigationFactor,
                EffectiveArmorPenetration = effectiveArmorPen,
                WeakpointMultiplier = weakpointMultiplier,
                ClassBonusMultiplier = classBonusMultiplier,
                SandevistanMultiplier = sandevistanDamageMult,
                EffectiveDpsMultiplier = sandevistanDamageMult * sandevistanSpeedMult,
                EffectiveCritChance = clampedCritChance,
                IsCrit = isCrit,
                IsRicochet = isRicochet,
                IsAutoLocked = isAutoLocked,
                IsParryCounter = isParryCounter,
                IsDashStrike = isDashStrike,
                IsWeakpointHit = context.IsWeakpointHit,
                DamageFloorApplied = floorApplied
            };
        }

        public static PartnerSkillResult ResolvePartnerSkill(PartnerSkillSpec spec, CombatContext context)
        {
            PartnerSkillResult result = new PartnerSkillResult();

            if (spec == null)
            {
                result.Success = false;
                result.FailureReason = "PartnerSkillSpec is null.";
                return result;
            }

            result.SkillId = spec.SkillId;

            if (context == null || context.Player == null)
            {
                result.Success = false;
                result.FailureReason = "CombatContext or Player is null.";
                return result;
            }

            PartnerSkillId skillId;
            if (!CanonicalIds.TryParsePartnerSkill(spec.SkillId, out skillId))
            {
                result.Success = false;
                result.FailureReason = "Unknown canonical partner skill ID: " + spec.SkillId;
                return result;
            }

            if (spec.RamCost > 0f)
            {
                if (context.Player.CurrentRam < spec.RamCost)
                {
                    result.Success = false;
                    result.FailureReason = "Insufficient RAM for partner skill.";
                    return result;
                }
                context.Player.CurrentRam -= spec.RamCost;
            }

            List<EnemyHackState> aliveTargets = CollectAliveTargets(context);
            int maxTargets = spec.MaxTargets > 0 ? spec.MaxTargets : aliveTargets.Count;
            float duration = spec.DurationSeconds > 0f ? spec.DurationSeconds : 6f;

            switch (skillId)
            {
                case PartnerSkillId.NeuralPurge:
                    {
                        float purgeAmount = spec.Power > 0f ? spec.Power : 30f;
                        float before = context.Player.BlackwallCorruption;
                        float after = Math.Max(0f, before - purgeAmount);
                        context.Player.BlackwallCorruption = after;
                        result.CorruptionReduced = before - after;
                        if (after < BlackwallWarningThreshold)
                        {
                            context.BlackwallWarningCleared = true;
                            result.BlackwallWarningCleared = true;
                        }
                        break;
                    }

                case PartnerSkillId.OverclockStim:
                    {
                        float healPower = spec.Power > 0f ? spec.Power : 35f;
                        float ramBoost = spec.SecondaryPower > 0f ? spec.SecondaryPower : 6f;

                        float hpBefore = context.Player.CurrentHp;
                        context.Player.CurrentHp = Math.Min(context.Player.MaxHp, context.Player.CurrentHp + healPower);
                        result.HealingDone = context.Player.CurrentHp - hpBefore;

                        float ramBefore = context.Player.CurrentRam;
                        context.Player.CurrentRam = Math.Min(context.Player.MaxRam, context.Player.CurrentRam + ramBoost);
                        result.RamRestored = context.Player.CurrentRam - ramBefore;
                        result.EffectDurationSeconds = duration;
                        break;
                    }

                case PartnerSkillId.DaemonCascade:
                    {
                        float tagDamage = spec.SecondaryPower > 0f ? spec.SecondaryPower : 12f;
                        int count = Math.Min(maxTargets, aliveTargets.Count);
                        for (int i = 0; i < count; i++)
                        {
                            EnemyHackState t = aliveTargets[i];
                            t.HasCascadeTag = true;
                            t.CascadeTagRemaining = Math.Max(t.CascadeTagRemaining, duration);
                            t.HackStackCount += 1;
                            t.ApplyDamage(tagDamage);
                            result.TotalDamageDealt += tagDamage;
                            result.AffectedTargetIds.Add(t.TargetId);
                        }
                        result.CascadeTagApplied = count > 0;
                        result.EffectDurationSeconds = duration;
                        break;
                    }

                case PartnerSkillId.OrbitalSuppressor:
                    {
                        float primaryDamage = spec.Power > 0f ? spec.Power : 85f;
                        float splashDamage = primaryDamage * 0.45f;
                        EnemyHackState primary = context.PrimaryTarget != null && context.PrimaryTarget.IsAlive()
                            ? context.PrimaryTarget
                            : (aliveTargets.Count > 0 ? aliveTargets[0] : null);

                        if (primary != null)
                        {
                            primary.ApplyDamage(primaryDamage);
                            primary.IsSuppressed = true;
                            primary.SuppressedRemaining = Math.Max(primary.SuppressedRemaining, duration);
                            result.TotalDamageDealt += primaryDamage;
                            result.AffectedTargetIds.Add(primary.TargetId);
                            result.SuppressionApplied = true;
                        }

                        int splashApplied = 0;
                        for (int i = 0; i < aliveTargets.Count && splashApplied < Math.Max(0, maxTargets - 1); i++)
                        {
                            EnemyHackState t = aliveTargets[i];
                            if (primary != null && t == primary)
                            {
                                continue;
                            }

                            t.ApplyDamage(splashDamage);
                            t.IsSuppressed = true;
                            t.SuppressedRemaining = Math.Max(t.SuppressedRemaining, duration);
                            result.TotalDamageDealt += splashDamage;
                            result.AffectedTargetIds.Add(t.TargetId);
                            result.SuppressionApplied = true;
                            splashApplied++;
                        }
                        result.EffectDurationSeconds = duration;
                        break;
                    }

                case PartnerSkillId.HoloDecoy:
                    {
                        float shield = spec.Power > 0f ? spec.Power : 45f;
                        context.PlayerShield += shield;
                        context.EvadeDurationSeconds = Math.Max(context.EvadeDurationSeconds, duration);
                        result.ShieldGranted = shield;
                        result.EffectDurationSeconds = duration;
                        break;
                    }

                case PartnerSkillId.MonowireSweep:
                    {
                        float baseCleave = spec.Power > 0f ? spec.Power : 42f;
                        float reflexScale = 1f + (Math.Max(0, context.Player.StatReflex) * 0.05f);
                        float cleaveDamage = baseCleave * reflexScale;
                        int count = Math.Min(maxTargets, aliveTargets.Count);
                        for (int i = 0; i < count; i++)
                        {
                            EnemyHackState t = aliveTargets[i];
                            t.ApplyDamage(cleaveDamage);
                            result.TotalDamageDealt += cleaveDamage;
                            result.AffectedTargetIds.Add(t.TargetId);
                        }
                        break;
                    }

                case PartnerSkillId.TacticalPing:
                    {
                        int count = Math.Min(maxTargets, aliveTargets.Count);
                        for (int i = 0; i < count; i++)
                        {
                            EnemyHackState t = aliveTargets[i];
                            t.WeakpointsRevealed = true;
                            t.WeakpointRevealRemaining = Math.Max(t.WeakpointRevealRemaining, duration);
                            result.AffectedTargetIds.Add(t.TargetId);
                        }
                        result.WeakpointsRevealed = count > 0;
                        result.EffectDurationSeconds = duration;
                        break;
                    }

                case PartnerSkillId.WeakpointScan:
                    {
                        float critChanceBonus = spec.Power > 0f && spec.Power <= 1f ? spec.Power : 0.25f;
                        float critDamageBonus = spec.SecondaryPower > 0f ? spec.SecondaryPower : 0.40f;
                        context.CritChanceSurgeBonus = Math.Max(context.CritChanceSurgeBonus, critChanceBonus);
                        context.CritDamageSurgeBonus = Math.Max(context.CritDamageSurgeBonus, critDamageBonus);
                        context.BuffDurationSeconds = Math.Max(context.BuffDurationSeconds, duration);

                        result.CritChanceBonusGranted = critChanceBonus;
                        result.CritDamageBonusGranted = critDamageBonus;
                        result.EffectDurationSeconds = duration;

                        EnemyHackState primary = context.PrimaryTarget != null && context.PrimaryTarget.IsAlive()
                            ? context.PrimaryTarget
                            : (aliveTargets.Count > 0 ? aliveTargets[0] : null);
                        if (primary != null)
                        {
                            primary.WeakpointsRevealed = true;
                            primary.WeakpointRevealRemaining = Math.Max(primary.WeakpointRevealRemaining, duration);
                            result.WeakpointsRevealed = true;
                            result.AffectedTargetIds.Add(primary.TargetId);
                        }
                        break;
                    }
            }

            result.Success = true;
            return result;
        }

        public static List<PartnerSkillSpec> CreateDefaultPartnerSkillSpecs()
        {
            return new List<PartnerSkillSpec>
            {
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillNeuralPurge, PartnerNpcId = CanonicalIds.NpcZeroMori, Power = 35f, SecondaryPower = 0f, DurationSeconds = 1f, MaxTargets = 1, CooldownSeconds = 14f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillOverclockStim, PartnerNpcId = CanonicalIds.NpcDocVoss, Power = 40f, SecondaryPower = 6f, DurationSeconds = 5f, MaxTargets = 1, CooldownSeconds = 15f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillDaemonCascade, PartnerNpcId = CanonicalIds.NpcLyraChen, Power = 15f, SecondaryPower = 12f, DurationSeconds = 8f, MaxTargets = 4, CooldownSeconds = 12f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillOrbitalSuppressor, PartnerNpcId = CanonicalIds.NpcCaptainReyes, Power = 90f, SecondaryPower = 0f, DurationSeconds = 6f, MaxTargets = 3, CooldownSeconds = 18f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillHoloDecoy, PartnerNpcId = CanonicalIds.NpcSeraKang, Power = 50f, SecondaryPower = 0f, DurationSeconds = 6f, MaxTargets = 1, CooldownSeconds = 14f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillMonowireSweep, PartnerNpcId = CanonicalIds.NpcBossJin, Power = 45f, SecondaryPower = 0f, DurationSeconds = 1f, MaxTargets = 4, CooldownSeconds = 10f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillTacticalPing, PartnerNpcId = CanonicalIds.NpcMamaSolis, Power = 0f, SecondaryPower = 0f, DurationSeconds = 8f, MaxTargets = 6, CooldownSeconds = 12f },
                new PartnerSkillSpec { SkillId = CanonicalIds.SkillWeakpointScan, PartnerNpcId = CanonicalIds.NpcDetectiveHan, Power = 0.25f, SecondaryPower = 0.40f, DurationSeconds = 7f, MaxTargets = 1, CooldownSeconds = 12f }
            };
        }

        private static List<EnemyHackState> CollectAliveTargets(CombatContext context)
        {
            List<EnemyHackState> alive = new List<EnemyHackState>();
            if (context.Targets != null)
            {
                for (int i = 0; i < context.Targets.Count; i++)
                {
                    EnemyHackState t = context.Targets[i];
                    if (t != null && t.IsAlive() && !alive.Contains(t))
                    {
                        alive.Add(t);
                    }
                }
            }

            if (context.PrimaryTarget != null && context.PrimaryTarget.IsAlive() && !alive.Contains(context.PrimaryTarget))
            {
                alive.Insert(0, context.PrimaryTarget);
            }

            return alive;
        }

        private static float Clamp01(float value)
        {
            return Clamp(value, 0f, 1f);
        }

        private static float Clamp(float value, float min, float max)
        {
            if (value < min) return min;
            if (value > max) return max;
            return value;
        }
    }
}
