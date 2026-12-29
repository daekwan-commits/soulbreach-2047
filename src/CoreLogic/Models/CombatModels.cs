using System;
using System.Collections.Generic;

namespace Soulbreach.Core.Models
{
    [Serializable]
    public class StringFloatEntry
    {
        public string Key;
        public float Value;

        public StringFloatEntry()
        {
        }

        public StringFloatEntry(string key, float value)
        {
            Key = key;
            Value = value;
        }

        public StringFloatEntry Clone()
        {
            return new StringFloatEntry(Key, Value);
        }
    }

    [Serializable]
    public class WeaponStats
    {
        public string WeaponId;
        public WeaponClass WeaponClass;
        public float BaseDamage = 25f;
        public float FireRatePerSecond = 2f;
        public float CritChance = 0.15f;
        public float CritMultiplier = 1.5f;
        public float WeakpointMultiplier = 1.5f;
        public float ArmorPenetration;
        public float RicochetChance = 0.25f;
        public float RicochetBonusMultiplier = 1.25f;
        public float SmartLockBonus = 0.15f;
        public float ParryCounterMultiplier = 1.75f;
        public float DashStrikeMultiplier = 1.35f;

        public WeaponStats Clone()
        {
            return new WeaponStats
            {
                WeaponId = WeaponId,
                WeaponClass = WeaponClass,
                BaseDamage = BaseDamage,
                FireRatePerSecond = FireRatePerSecond,
                CritChance = CritChance,
                CritMultiplier = CritMultiplier,
                WeakpointMultiplier = WeakpointMultiplier,
                ArmorPenetration = ArmorPenetration,
                RicochetChance = RicochetChance,
                RicochetBonusMultiplier = RicochetBonusMultiplier,
                SmartLockBonus = SmartLockBonus,
                ParryCounterMultiplier = ParryCounterMultiplier,
                DashStrikeMultiplier = DashStrikeMultiplier
            };
        }
    }

    [Serializable]
    public class TargetStats
    {
        public string TargetId;
        public float MaxHp = 100f;
        public float CurrentHp = 100f;
        public float Armor = 40f;
        public float Evasion;
        public bool WeakpointsRevealed;
        public bool IsSuppressed;
        public bool IsStaggered;
        public bool IsMechanical;

        public bool IsAlive()
        {
            return CurrentHp > 0f;
        }

        public TargetStats Clone()
        {
            return new TargetStats
            {
                TargetId = TargetId,
                MaxHp = MaxHp,
                CurrentHp = CurrentHp,
                Armor = Armor,
                Evasion = Evasion,
                WeakpointsRevealed = WeakpointsRevealed,
                IsSuppressed = IsSuppressed,
                IsStaggered = IsStaggered,
                IsMechanical = IsMechanical
            };
        }
    }

    [Serializable]
    public class AttackContext
    {
        public bool IsWeakpointHit;
        public bool IsRicochet;
        public bool IsChargedShot;
        public bool IsAutoLocked;
        public bool IsDashStrike;
        public bool IsParryCounter;
        public bool IsSandevistanActive;
        public float SandevistanDamageMultiplier = 1.30f;
        public float SandevistanSpeedMultiplier = 1.40f;
        public float BonusCritChance;
        public float BonusCritMultiplier;
        public float BonusArmorPenetration;
        public float ExternalDamageMultiplier = 1.0f;
        public float CritRoll = 0.5f;
        public float RicochetRoll = 1.0f;
    }

    [Serializable]
    public class CombatHitResult
    {
        public WeaponClass WeaponClass;
        public int FinalDamage;
        public float RawDamageBeforeMitigation;
        public float ArmorMitigationFactor;
        public float EffectiveArmorPenetration;
        public float WeakpointMultiplier;
        public float ClassBonusMultiplier;
        public float SandevistanMultiplier;
        public float EffectiveDpsMultiplier;
        public float EffectiveCritChance;
        public bool IsCrit;
        public bool IsRicochet;
        public bool IsAutoLocked;
        public bool IsParryCounter;
        public bool IsDashStrike;
        public bool IsWeakpointHit;
        public bool DamageFloorApplied;
    }

    [Serializable]
    public class CombatContext
    {
        public PlayerState Player;
        public EnemyHackState PrimaryTarget;
        public List<EnemyHackState> Targets = new List<EnemyHackState>();
        public float PlayerShield;
        public float EvadeDurationSeconds;
        public float CritChanceSurgeBonus;
        public float CritDamageSurgeBonus;
        public float BuffDurationSeconds;
        public bool BlackwallWarningCleared;
    }

    [Serializable]
    public class PartnerSkillSpec
    {
        public string SkillId;
        public string PartnerNpcId;
        public float Power = 30f;
        public float SecondaryPower = 6f;
        public float DurationSeconds = 6f;
        public int MaxTargets = 3;
        public float RamCost;
        public float CooldownSeconds = 12f;
    }

    [Serializable]
    public class PartnerSkillResult
    {
        public bool Success;
        public string FailureReason;
        public string SkillId;
        public float TotalDamageDealt;
        public float HealingDone;
        public float RamRestored;
        public float CorruptionReduced;
        public float ShieldGranted;
        public float CritChanceBonusGranted;
        public float CritDamageBonusGranted;
        public float EffectDurationSeconds;
        public bool WeakpointsRevealed;
        public bool CascadeTagApplied;
        public bool SuppressionApplied;
        public bool BlackwallWarningCleared;
        public List<string> AffectedTargetIds = new List<string>();
    }

    [Serializable]
    public class QuickhackSpec
    {
        public string QuickhackId;
        public QuickhackEffect Effect;
        public float RamCost = 2f;
        public float BaseUploadTimeSeconds = 1.5f;
        public float CooldownSeconds = 5f;
        public float Power = 35f;
        public float DurationSeconds = 6f;
        public float CorruptionCost;
        public bool IsBlackwallDaemon;
        public bool CanCascade;
        public int MaxCascadeTargets = 3;
        public float CascadeEffectiveness = 0.65f;
    }

    [Serializable]
    public class QuickhackCastResult
    {
        public bool Success;
        public string FailureReason;
        public string QuickhackId;
        public QuickhackEffect Effect;
        public string PrimaryTargetId;
        public float RamSpent;
        public float RemainingRam;
        public float UploadTimeSeconds;
        public float CooldownStartedSeconds;
        public float PrimaryDamage;
        public float CorruptionAdded;
        public float CorruptionReduced;
        public float CurrentCorruption;
        public bool BlackwallWarningTriggered;
        public bool HijackApplied;
        public float HijackDurationSeconds;
        public bool CascadeTriggered;
        public List<string> SpreadTargetIds = new List<string>();
    }

    [Serializable]
    public class EnemyHackState
    {
        public string TargetId;
        public float MaxHp = 100f;
        public float CurrentHp = 100f;
        public float Armor = 40f;
        public bool IsDefeated;
        public bool IsMechanical;
        public bool WeakpointsRevealed;
        public float WeakpointRevealRemaining;
        public bool HasCascadeTag;
        public float CascadeTagRemaining;
        public bool IsSuppressed;
        public float SuppressedRemaining;
        public bool IsControlled;
        public float ControlRemaining;
        public bool IsStealthBlinded;
        public float StealthBlindRemaining;
        public bool IsHijacked;
        public float HijackDurationRemaining;
        public int HackStackCount;

        public bool IsAlive()
        {
            return !IsDefeated && CurrentHp > 0f;
        }

        public void ApplyDamage(float amount)
        {
            if (amount <= 0f || IsDefeated)
            {
                return;
            }

            CurrentHp -= amount;
            if (CurrentHp <= 0f)
            {
                CurrentHp = 0f;
                IsDefeated = true;
            }
        }

        public EnemyHackState Clone()
        {
            return new EnemyHackState
            {
                TargetId = TargetId,
                MaxHp = MaxHp,
                CurrentHp = CurrentHp,
                Armor = Armor,
                IsDefeated = IsDefeated,
                IsMechanical = IsMechanical,
                WeakpointsRevealed = WeakpointsRevealed,
                WeakpointRevealRemaining = WeakpointRevealRemaining,
                HasCascadeTag = HasCascadeTag,
                CascadeTagRemaining = CascadeTagRemaining,
                IsSuppressed = IsSuppressed,
                SuppressedRemaining = SuppressedRemaining,
                IsControlled = IsControlled,
                ControlRemaining = ControlRemaining,
                IsStealthBlinded = IsStealthBlinded,
                StealthBlindRemaining = StealthBlindRemaining,
                IsHijacked = IsHijacked,
                HijackDurationRemaining = HijackDurationRemaining,
                HackStackCount = HackStackCount
            };
        }
    }

    [Serializable]
    public class TurretHackState
    {
        public string TurretId;
        public bool IsCamera;
        public bool IsHijacked;
        public bool IsHostileToEnemies;
        public float HijackDurationRemaining;

        public TurretHackState Clone()
        {
            return new TurretHackState
            {
                TurretId = TurretId,
                IsCamera = IsCamera,
                IsHijacked = IsHijacked,
                IsHostileToEnemies = IsHostileToEnemies,
                HijackDurationRemaining = HijackDurationRemaining
            };
        }
    }

    [Serializable]
    public class QuickhackRuntimeState
    {
        public List<StringFloatEntry> Cooldowns = new List<StringFloatEntry>();
        public string ActiveUploadQuickhackId;
        public string ActiveUploadTargetId;
        public float ActiveUploadRemaining;

        public float GetCooldown(string quickhackId)
        {
            if (string.IsNullOrEmpty(quickhackId) || Cooldowns == null)
            {
                return 0f;
            }

            for (int i = 0; i < Cooldowns.Count; i++)
            {
                if (Cooldowns[i] != null && string.Equals(Cooldowns[i].Key, quickhackId, StringComparison.Ordinal))
                {
                    return Cooldowns[i].Value > 0f ? Cooldowns[i].Value : 0f;
                }
            }

            return 0f;
        }

        public void SetCooldown(string quickhackId, float seconds)
        {
            if (string.IsNullOrEmpty(quickhackId))
            {
                return;
            }

            if (Cooldowns == null)
            {
                Cooldowns = new List<StringFloatEntry>();
            }

            float clamped = seconds > 0f ? seconds : 0f;
            for (int i = 0; i < Cooldowns.Count; i++)
            {
                if (Cooldowns[i] != null && string.Equals(Cooldowns[i].Key, quickhackId, StringComparison.Ordinal))
                {
                    Cooldowns[i].Value = clamped;
                    return;
                }
            }

            if (clamped > 0f)
            {
                Cooldowns.Add(new StringFloatEntry(quickhackId, clamped));
            }
        }
    }
}
