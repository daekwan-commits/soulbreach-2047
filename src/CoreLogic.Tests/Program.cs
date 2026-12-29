using System;
using System.Collections.Generic;
using Soulbreach.Core.Combat;
using Soulbreach.Core.Economy;
using Soulbreach.Core.LiveOps;
using Soulbreach.Core.Models;
using Soulbreach.Core.Narrative;
using Soulbreach.Core.Netrunning;

namespace Soulbreach.Core.Tests
{
    public static class Program
    {
        private static int _passed;
        private static int _failed;
        private static readonly List<string> _failures = new List<string>();

        public static int Main(string[] args)
        {
            Console.WriteLine("=== SOULBREACH 2047 CoreLogic Test Suite ===");

            // Canonical IDs
            RunTest("CanonicalIds: Exact counts and round-trips", TestCanonicalIds);

            // Combat: Weapon classes & multipliers
            RunTest("Combat: Power ricochet boosts crit chance and damage", TestPowerRicochet);
            RunTest("Combat: Tech armor penetration (base and charged)", TestTechArmorPenetration);
            RunTest("Combat: Smart auto-lock reliability negates evasion", TestSmartAutoLock);
            RunTest("Combat: Katana parry counter and dash strike multipliers", TestKatanaParryAndDash);
            RunTest("Combat: Sandevistan time-dilation DPS multiplier", TestSandevistanMultiplier);
            RunTest("Combat: Weakpoint and revealed weakpoint bonus", TestWeakpointBonus);
            RunTest("Combat: Armor mitigation curve is monotonic and floors damage >= 1", TestArmorCurveAndFloor);

            // Combat: All 8 Partner Skills
            RunTest("PartnerSkill: neural_purge reduces Blackwall corruption and clears warning", TestSkillNeuralPurge);
            RunTest("PartnerSkill: overclock_stim heals HP and restores RAM clamped to max", TestSkillOverclockStim);
            RunTest("PartnerSkill: daemon_cascade tags targets and deals shock damage", TestSkillDaemonCascade);
            RunTest("PartnerSkill: orbital_suppressor deals heavy damage + splash + suppression", TestSkillOrbitalSuppressor);
            RunTest("PartnerSkill: holo_decoy grants shield and evade duration", TestSkillHoloDecoy);
            RunTest("PartnerSkill: monowire_sweep cleaves targets scaled by Reflex", TestSkillMonowireSweep);
            RunTest("PartnerSkill: tactical_ping reveals weakpoints on multiple targets", TestSkillTacticalPing);
            RunTest("PartnerSkill: weakpoint_scan grants crit surge and reveals primary", TestSkillWeakpointScan);
            RunTest("PartnerSkill: rejects unknown skill ID and insufficient RAM", TestSkillValidationErrors);
            RunTest("PartnerSkill: default specs contain all 8 canonical skills", TestDefaultPartnerSkillSpecs);

            // Netrunning: QuickhackEngine
            RunTest("Netrunning: RAM regeneration scales with Int and clamps to MaxRam", TestRamRegeneration);
            RunTest("Netrunning: upload time scales down with Int and cyberware with floor", TestUploadTimeScaling);
            RunTest("Netrunning: rejects cast on insufficient RAM, cooldown, or dead target", TestQuickhackCastGuards);
            RunTest("Netrunning: Daemon Cascade spreads up to MaxCascadeTargets skipping dead/primary", TestQuickhackCascadeSpread);
            RunTest("Netrunning: Blackwall corruption accumulates, warns >= 75, and purges cleanly", TestBlackwallCorruptionAndPurge);
            RunTest("Netrunning: Turret hijack toggles and expires on tick timer", TestTurretHijackExpiration);
            RunTest("Netrunning: Enemy status and runtime cooldown timers expire properly", TestEnemyAndRuntimeTimers);

            // Narrative: ConsequenceWebEngine
            RunTest("Narrative: Lifepath check succeeds on match and fails atomically on mismatch", TestLifepathCheck);
            RunTest("Narrative: Stat DC check respects stat + roll bonus", TestStatDcCheck);
            RunTest("Narrative: Faction reputation clamped to [-100, +100]", TestFactionRepClamping);
            RunTest("Narrative: NPC trust clamped to [0, 100]", TestNpcTrustClamping);
            RunTest("Narrative: Betrayal flag triggers and blocks civic liberation ending", TestBetrayalBlocksEnding);
            RunTest("Narrative: All 3 canonical endings are reachable", TestAllThreeEndingsReachable);
            RunTest("Narrative: Ending priority ordering and deterministic tie-breaker", TestEndingPriorityAndTieBreaker);
            RunTest("Narrative: Locked/ineligible endings report missing requirements + safe fallback", TestEndingIneligibleAndFallback);

            // Economy: GachaAndCraftEngine
            RunTest("Economy: SSR probability math at pulls 1, 64, 65, 70, 79, 80", TestSsrProbabilityCurve);
            RunTest("Economy: SplitMix64 deterministic sequence reproducibility", TestSplitMix64Determinism);
            RunTest("Economy: 80-pull hard pity guarantee across 500 simulated sessions", TestHardPity500Sessions);
            RunTest("Economy: 10-pull SR guarantee across 100 consecutive ten-pulls", TestTenPullSrGuarantee);
            RunTest("Economy: Featured 50/50 guarantee upgrade on next SSR after loss", TestFeaturedSsrGuarantee);
            RunTest("Economy: Duplicate salvage awards R:15 / SR:60 / SSR:240 Chrome Shards", TestDuplicateSalvageValues);
            RunTest("Economy: Deterministic crafting costs, duplicate reject, and insufficient reject", TestDeterministicCrafting);

            // LiveOps: DailyFixerGenerator & SeasonPassTracker
            RunTest("LiveOps: Daily Fixer gigs are deterministic per UTC date across 3 districts", TestDailyFixerDeterminism);
            RunTest("LiveOps: Daily Fixer gigs rotate on next UTC date", TestDailyFixerNextDayRotation);
            RunTest("LiveOps: Season Pass 30-tier unlock math and XP cap", TestSeasonPassUnlockMath);
            RunTest("LiveOps: Season Pass claims grant rewards and block double/locked/out-of-range", TestSeasonPassClaimGuards);

            // PlayerState
            RunTest("PlayerState: Validation detects issues and sanitizes out-of-range values", TestPlayerStateValidation);
            RunTest("PlayerState: Defensive Clone produces fully independent deep copy", TestPlayerStateDeepClone);

            Console.WriteLine();
            Console.WriteLine("Results: " + _passed + " passed, " + _failed + " failed, " + (_passed + _failed) + " total.");
            if (_failed > 0)
            {
                Console.WriteLine("Failures:");
                for (int i = 0; i < _failures.Count; i++)
                {
                    Console.WriteLine("  - " + _failures[i]);
                }
                return 1;
            }

            return 0;
        }

        private static void RunTest(string name, Action body)
        {
            try
            {
                body();
                _passed++;
                Console.WriteLine("[PASS] " + name);
            }
            catch (Exception ex)
            {
                _failed++;
                string msg = name + " -> " + ex.Message;
                _failures.Add(msg);
                Console.WriteLine("[FAIL] " + msg);
            }
        }

        private static void AssertTrue(bool condition, string message)
        {
            if (!condition) throw new InvalidOperationException("Assertion failed: " + message);
        }

        private static void AssertFalse(bool condition, string message)
        {
            if (condition) throw new InvalidOperationException("Assertion failed (expected false): " + message);
        }

        private static void AssertEqual<T>(T expected, T actual, string message)
        {
            if (!EqualityComparer<T>.Default.Equals(expected, actual))
            {
                throw new InvalidOperationException("Assertion failed: " + message + " (expected: " + expected + ", actual: " + actual + ")");
            }
        }

        private static void AssertApprox(double expected, double actual, double epsilon, string message)
        {
            if (Math.Abs(expected - actual) > epsilon)
            {
                throw new InvalidOperationException("Assertion failed: " + message + " (expected: " + expected + ", actual: " + actual + ")");
            }
        }

        private static void TestCanonicalIds()
        {
            AssertEqual(3, CanonicalIds.AllDistricts.Length, "3 districts");
            AssertEqual(5, CanonicalIds.AllFactions.Length, "5 factions");
            AssertEqual(3, CanonicalIds.AllLifepaths.Length, "3 lifepaths");
            AssertEqual(8, CanonicalIds.AllCharacters.Length, "8 characters");
            AssertEqual(8, CanonicalIds.AllPartnerSkills.Length, "8 partner skills");
            AssertEqual(3, CanonicalIds.AllEndings.Length, "3 endings");

            foreach (string id in CanonicalIds.AllDistricts)
            {
                AssertTrue(CanonicalIds.TryParseDistrict(id, out DistrictId d), "Parse district " + id);
                AssertEqual(id, CanonicalIds.ToId(d), "Round-trip district " + id);
            }
            foreach (string id in CanonicalIds.AllFactions)
            {
                AssertTrue(CanonicalIds.TryParseFaction(id, out FactionId f), "Parse faction " + id);
                AssertEqual(id, CanonicalIds.ToId(f), "Round-trip faction " + id);
            }
            foreach (string id in CanonicalIds.AllLifepaths)
            {
                AssertTrue(CanonicalIds.TryParseLifepath(id, out Lifepath lp), "Parse lifepath " + id);
                AssertEqual(id, CanonicalIds.ToId(lp), "Round-trip lifepath " + id);
            }
            foreach (string id in CanonicalIds.AllPartnerSkills)
            {
                AssertTrue(CanonicalIds.TryParsePartnerSkill(id, out PartnerSkillId sk), "Parse skill " + id);
                AssertEqual(id, CanonicalIds.ToId(sk), "Round-trip skill " + id);
            }
            foreach (string id in CanonicalIds.AllEndings)
            {
                AssertTrue(CanonicalIds.TryParseEnding(id, out EndingId end), "Parse ending " + id);
                AssertEqual(id, CanonicalIds.ToId(end), "Round-trip ending " + id);
            }
            foreach (string npc in CanonicalIds.AllCharacters)
            {
                AssertTrue(CanonicalIds.IsValidCharacter(npc), "Valid character " + npc);
            }
            AssertFalse(CanonicalIds.IsValidCharacter("nonexistent_npc"), "Reject unknown npc");
        }

        private static void TestPowerRicochet()
        {
            WeaponStats weapon = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 40f, CritChance = 0.20f, CritMultiplier = 1.5f, RicochetBonusMultiplier = 1.25f };
            TargetStats target = new TargetStats { Armor = 0f };

            CombatHitResult normal = CombatResolver.ResolveHit(weapon, target, new AttackContext { IsRicochet = false, RicochetRoll = 1.0f, CritRoll = 0.30f });
            CombatHitResult ricochet = CombatResolver.ResolveHit(weapon, target, new AttackContext { IsRicochet = true, CritRoll = 0.30f });

            AssertFalse(normal.IsRicochet, "Normal not ricochet");
            AssertFalse(normal.IsCrit, "Normal should not crit at roll 0.30 with 0.20 chance");
            AssertTrue(ricochet.IsRicochet, "Ricochet flagged");
            AssertTrue(ricochet.IsCrit, "Ricochet +0.25 crit chance pushes 0.20 -> 0.45 so 0.30 crits");
            AssertApprox(0.45, ricochet.EffectiveCritChance, 0.0001, "Ricochet crit chance");
            AssertTrue(ricochet.FinalDamage > normal.FinalDamage, "Ricochet deals higher damage");
        }

        private static void TestTechArmorPenetration()
        {
            WeaponStats power = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 50f, CritChance = 0f };
            WeaponStats tech = new WeaponStats { WeaponClass = WeaponClass.Tech, BaseDamage = 50f, CritChance = 0f };
            TargetStats armored = new TargetStats { Armor = 200f };

            CombatHitResult powerHit = CombatResolver.ResolveHit(power, armored, new AttackContext { CritRoll = 0.99f });
            CombatHitResult techHit = CombatResolver.ResolveHit(tech, armored, new AttackContext { CritRoll = 0.99f });
            CombatHitResult techCharged = CombatResolver.ResolveHit(tech, armored, new AttackContext { CritRoll = 0.99f, IsChargedShot = true });

            AssertApprox(0.35, techHit.EffectiveArmorPenetration, 0.0001, "Tech base armor pen");
            AssertApprox(0.55, techCharged.EffectiveArmorPenetration, 0.0001, "Tech charged armor pen");
            AssertTrue(techHit.FinalDamage > powerHit.FinalDamage, "Tech beats Power vs high armor");
            AssertTrue(techCharged.FinalDamage > techHit.FinalDamage, "Charged Tech beats uncharged Tech");
        }

        private static void TestSmartAutoLock()
        {
            WeaponStats smart = new WeaponStats { WeaponClass = WeaponClass.Smart, BaseDamage = 40f, CritChance = 0f, SmartLockBonus = 0.15f };
            TargetStats evasive = new TargetStats { Armor = 0f, Evasion = 0.60f };

            CombatHitResult manual = CombatResolver.ResolveHit(smart, evasive, new AttackContext { IsAutoLocked = false, CritRoll = 0.99f });
            CombatHitResult locked = CombatResolver.ResolveHit(smart, evasive, new AttackContext { IsAutoLocked = true, CritRoll = 0.99f });

            AssertTrue(locked.IsAutoLocked, "Auto-locked flag set");
            AssertTrue(locked.FinalDamage > manual.FinalDamage, "Auto-locked Smart hit deals greater reliable damage");
            AssertApprox(1.15, locked.ClassBonusMultiplier, 0.0001, "Smart auto-lock bonus");
        }

        private static void TestKatanaParryAndDash()
        {
            WeaponStats katana = new WeaponStats { WeaponClass = WeaponClass.Katana, BaseDamage = 50f, CritChance = 0f, ParryCounterMultiplier = 1.75f, DashStrikeMultiplier = 1.35f };
            TargetStats target = new TargetStats { Armor = 100f };

            CombatHitResult plain = CombatResolver.ResolveHit(katana, target, new AttackContext { CritRoll = 0.99f });
            CombatHitResult dash = CombatResolver.ResolveHit(katana, target, new AttackContext { CritRoll = 0.99f, IsDashStrike = true });
            CombatHitResult parry = CombatResolver.ResolveHit(katana, target, new AttackContext { CritRoll = 0.99f, IsParryCounter = true });
            CombatHitResult both = CombatResolver.ResolveHit(katana, target, new AttackContext { CritRoll = 0.99f, IsParryCounter = true, IsDashStrike = true });

            AssertTrue(parry.IsParryCounter, "Parry flag set");
            AssertApprox(0.20, parry.EffectiveArmorPenetration, 0.0001, "Parry armor shred");
            AssertTrue(dash.FinalDamage > plain.FinalDamage, "Dash beats plain");
            AssertTrue(parry.FinalDamage > dash.FinalDamage, "Parry beats dash");
            AssertTrue(both.FinalDamage > parry.FinalDamage, "Parry + dash stacks");
        }

        private static void TestSandevistanMultiplier()
        {
            WeaponStats weapon = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 50f, CritChance = 0f };
            TargetStats target = new TargetStats { Armor = 0f };

            CombatHitResult normal = CombatResolver.ResolveHit(weapon, target, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f, IsSandevistanActive = false });
            CombatHitResult sandy = CombatResolver.ResolveHit(weapon, target, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f, IsSandevistanActive = true, SandevistanDamageMultiplier = 1.3f, SandevistanSpeedMultiplier = 1.5f });

            AssertApprox(1.3, sandy.SandevistanMultiplier, 0.0001, "Sandevistan damage multiplier");
            AssertApprox(1.95, sandy.EffectiveDpsMultiplier, 0.0001, "Sandevistan DPS multiplier");
            AssertEqual(65, sandy.FinalDamage, "50 * 1.3 = 65");
            AssertTrue(sandy.FinalDamage > normal.FinalDamage, "Sandevistan increases hit damage");
        }

        private static void TestWeakpointBonus()
        {
            WeaponStats weapon = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 40f, CritChance = 0f, WeakpointMultiplier = 1.5f };
            TargetStats hidden = new TargetStats { Armor = 0f, WeakpointsRevealed = false };
            TargetStats revealed = new TargetStats { Armor = 0f, WeakpointsRevealed = true };

            CombatHitResult wpHidden = CombatResolver.ResolveHit(weapon, hidden, new AttackContext { IsWeakpointHit = true, CritRoll = 0.99f, RicochetRoll = 1f });
            CombatHitResult wpRevealed = CombatResolver.ResolveHit(weapon, revealed, new AttackContext { IsWeakpointHit = true, CritRoll = 0.99f, RicochetRoll = 1f });

            AssertEqual(60, wpHidden.FinalDamage, "40 * 1.5 = 60");
            AssertEqual(70, wpRevealed.FinalDamage, "40 * 1.75 = 70");
            AssertApprox(0.10, wpRevealed.EffectiveCritChance, 0.0001, "Revealed weakpoint grants +0.10 crit chance");
        }

        private static void TestArmorCurveAndFloor()
        {
            WeaponStats tiny = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 0.2f, CritChance = 0f };
            TargetStats tank = new TargetStats { Armor = 9999f };
            TargetStats zeroArmor = new TargetStats { Armor = 0f };
            TargetStats midArmor = new TargetStats { Armor = 100f };

            CombatHitResult hitFloor = CombatResolver.ResolveHit(tiny, tank, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f });
            AssertEqual(1, hitFloor.FinalDamage, "Damage floor must be >= 1");
            AssertTrue(hitFloor.DamageFloorApplied, "Floor flag set");

            WeaponStats rifle = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 100f, CritChance = 0f };
            CombatHitResult h0 = CombatResolver.ResolveHit(rifle, zeroArmor, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f });
            CombatHitResult h100 = CombatResolver.ResolveHit(rifle, midArmor, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f });
            CombatHitResult hTank = CombatResolver.ResolveHit(rifle, tank, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f });

            AssertEqual(100, h0.FinalDamage, "0 armor -> 100%");
            AssertEqual(50, h100.FinalDamage, "100 armor -> 50%");
            AssertTrue(h0.FinalDamage > h100.FinalDamage && h100.FinalDamage > hTank.FinalDamage, "Monotonic mitigation curve");
        }

        private static void TestSkillNeuralPurge()
        {
            PlayerState player = new PlayerState { BlackwallCorruption = 88f };
            CombatContext ctx = new CombatContext { Player = player };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillNeuralPurge, Power = 30f };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success, "neural_purge succeeds");
            AssertApprox(30f, res.CorruptionReduced, 0.001, "Reduced by 30");
            AssertApprox(58f, player.BlackwallCorruption, 0.001, "88 - 30 = 58");
            AssertTrue(res.BlackwallWarningCleared, "Below 75 clears warning");
        }

        private static void TestSkillOverclockStim()
        {
            PlayerState player = new PlayerState { MaxHp = 100f, CurrentHp = 80f, MaxRam = 10f, CurrentRam = 7f };
            CombatContext ctx = new CombatContext { Player = player };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillOverclockStim, Power = 40f, SecondaryPower = 6f };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success, "overclock_stim succeeds");
            AssertApprox(100f, player.CurrentHp, 0.001, "HP clamped to MaxHp");
            AssertApprox(20f, res.HealingDone, 0.001, "Healed 20");
            AssertApprox(10f, player.CurrentRam, 0.001, "RAM clamped to MaxRam");
            AssertApprox(3f, res.RamRestored, 0.001, "RAM restored 3");
        }

        private static void TestSkillDaemonCascade()
        {
            EnemyHackState e1 = new EnemyHackState { TargetId = "e1", CurrentHp = 100f };
            EnemyHackState e2 = new EnemyHackState { TargetId = "e2", CurrentHp = 100f };
            EnemyHackState e3 = new EnemyHackState { TargetId = "e3", CurrentHp = 0f, IsDefeated = true };
            CombatContext ctx = new CombatContext { Player = new PlayerState(), Targets = new List<EnemyHackState> { e1, e2, e3 } };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillDaemonCascade, SecondaryPower = 15f, DurationSeconds = 8f, MaxTargets = 3 };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success && res.CascadeTagApplied, "Cascade tag applied");
            AssertEqual(2, res.AffectedTargetIds.Count, "Only 2 alive targets affected");
            AssertTrue(e1.HasCascadeTag && e2.HasCascadeTag && !e3.HasCascadeTag, "Dead target skipped");
            AssertApprox(85f, e1.CurrentHp, 0.001, "Shock damage applied");
        }

        private static void TestSkillOrbitalSuppressor()
        {
            EnemyHackState primary = new EnemyHackState { TargetId = "p", CurrentHp = 200f };
            EnemyHackState splash = new EnemyHackState { TargetId = "s", CurrentHp = 200f };
            CombatContext ctx = new CombatContext { Player = new PlayerState(), PrimaryTarget = primary, Targets = new List<EnemyHackState> { primary, splash } };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillOrbitalSuppressor, Power = 100f, MaxTargets = 2, DurationSeconds = 6f };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success && res.SuppressionApplied, "Suppression applied");
            AssertApprox(100f, primary.CurrentHp, 0.001, "Primary took 100");
            AssertApprox(155f, splash.CurrentHp, 0.001, "Splash took 45");
            AssertTrue(primary.IsSuppressed && splash.IsSuppressed, "Both suppressed");
        }

        private static void TestSkillHoloDecoy()
        {
            CombatContext ctx = new CombatContext { Player = new PlayerState() };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillHoloDecoy, Power = 50f, DurationSeconds = 7f };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success, "holo_decoy succeeds");
            AssertApprox(50f, ctx.PlayerShield, 0.001, "Shield granted");
            AssertApprox(7f, ctx.EvadeDurationSeconds, 0.001, "Evade duration set");
        }

        private static void TestSkillMonowireSweep()
        {
            PlayerState player = new PlayerState { StatReflex = 10 }; // 1 + 10*0.05 = 1.5x
            EnemyHackState e1 = new EnemyHackState { TargetId = "e1", CurrentHp = 100f };
            EnemyHackState e2 = new EnemyHackState { TargetId = "e2", CurrentHp = 100f };
            CombatContext ctx = new CombatContext { Player = player, Targets = new List<EnemyHackState> { e1, e2 } };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillMonowireSweep, Power = 40f, MaxTargets = 3 };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success, "monowire_sweep succeeds");
            AssertApprox(40f, e1.CurrentHp, 0.001, "40 * 1.5 = 60 damage dealt");
            AssertApprox(120f, res.TotalDamageDealt, 0.001, "Total cleave = 120");
        }

        private static void TestSkillTacticalPing()
        {
            EnemyHackState e1 = new EnemyHackState { TargetId = "e1", CurrentHp = 50f };
            EnemyHackState e2 = new EnemyHackState { TargetId = "e2", CurrentHp = 50f };
            CombatContext ctx = new CombatContext { Player = new PlayerState(), Targets = new List<EnemyHackState> { e1, e2 } };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillTacticalPing, DurationSeconds = 9f, MaxTargets = 4 };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success && res.WeakpointsRevealed, "Weakpoints revealed");
            AssertTrue(e1.WeakpointsRevealed && e2.WeakpointsRevealed, "All targets pinged");
        }

        private static void TestSkillWeakpointScan()
        {
            EnemyHackState primary = new EnemyHackState { TargetId = "boss", CurrentHp = 500f };
            CombatContext ctx = new CombatContext { Player = new PlayerState(), PrimaryTarget = primary };
            PartnerSkillSpec spec = new PartnerSkillSpec { SkillId = CanonicalIds.SkillWeakpointScan, Power = 0.25f, SecondaryPower = 0.40f, DurationSeconds = 7f };

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(spec, ctx);
            AssertTrue(res.Success && res.WeakpointsRevealed, "weakpoint_scan succeeds");
            AssertApprox(0.25f, ctx.CritChanceSurgeBonus, 0.001, "Crit chance surge");
            AssertApprox(0.40f, ctx.CritDamageSurgeBonus, 0.001, "Crit damage surge");
            AssertTrue(primary.WeakpointsRevealed, "Primary weakpoints revealed");
        }

        private static void TestSkillValidationErrors()
        {
            CombatContext ctx = new CombatContext { Player = new PlayerState { CurrentRam = 1f } };
            PartnerSkillResult unknown = CombatResolver.ResolvePartnerSkill(new PartnerSkillSpec { SkillId = "bad_skill" }, ctx);
            AssertFalse(unknown.Success, "Unknown skill rejected");

            PartnerSkillResult noRam = CombatResolver.ResolvePartnerSkill(new PartnerSkillSpec { SkillId = CanonicalIds.SkillHoloDecoy, RamCost = 5f }, ctx);
            AssertFalse(noRam.Success, "Insufficient RAM rejected");
        }

        private static void TestDefaultPartnerSkillSpecs()
        {
            List<PartnerSkillSpec> defaults = CombatResolver.CreateDefaultPartnerSkillSpecs();
            AssertEqual(8, defaults.Count, "8 default partner skills");
            HashSet<string> ids = new HashSet<string>();
            for (int i = 0; i < defaults.Count; i++) ids.Add(defaults[i].SkillId);
            foreach (string canonical in CanonicalIds.AllPartnerSkills)
            {
                AssertTrue(ids.Contains(canonical), "Contains canonical skill " + canonical);
            }
        }

        private static void TestRamRegeneration()
        {
            PlayerState lowInt = new PlayerState { MaxRam = 10f, CurrentRam = 2f, StatInt = 2 };
            PlayerState highInt = new PlayerState { MaxRam = 10f, CurrentRam = 2f, StatInt = 12 };

            float lowAfter = QuickhackEngine.RegenerateRam(lowInt, 2f);
            float highAfter = QuickhackEngine.RegenerateRam(highInt, 2f);
            AssertTrue(highAfter > lowAfter, "Higher Int regenerates RAM faster");

            float clamped = QuickhackEngine.RegenerateRam(highInt, 100f);
            AssertApprox(10f, clamped, 0.001, "RAM clamps to MaxRam");
        }

        private static void TestUploadTimeScaling()
        {
            QuickhackSpec spec = new QuickhackSpec { QuickhackId = "short_circuit", BaseUploadTimeSeconds = 2.0f };
            PlayerState basePlayer = new PlayerState { StatInt = 0 };
            PlayerState smartPlayer = new PlayerState { StatInt = 10 };

            float t0 = QuickhackEngine.ComputeUploadTime(spec, basePlayer, 0f);
            float tInt = QuickhackEngine.ComputeUploadTime(spec, smartPlayer, 0f);
            float tBoth = QuickhackEngine.ComputeUploadTime(spec, smartPlayer, 0.40f);
            float tFloor = QuickhackEngine.ComputeUploadTime(new QuickhackSpec { BaseUploadTimeSeconds = 0.2f }, new PlayerState { StatInt = 100 }, 0.9f);

            AssertApprox(2.0f, t0, 0.001, "Base upload time");
            AssertTrue(tInt < t0, "Int reduces upload time");
            AssertTrue(tBoth < tInt, "Cyberware further reduces upload time");
            AssertApprox(QuickhackEngine.MinUploadTimeSeconds, tFloor, 0.001, "Upload time floored at MinUploadTimeSeconds");
        }

        private static void TestQuickhackCastGuards()
        {
            PlayerState player = new PlayerState { CurrentRam = 1f, MaxRam = 10f };
            EnemyHackState alive = new EnemyHackState { TargetId = "e1", CurrentHp = 100f };
            EnemyHackState dead = new EnemyHackState { TargetId = "e2", CurrentHp = 0f, IsDefeated = true };
            QuickhackSpec cost3 = new QuickhackSpec { QuickhackId = "overheat", Effect = QuickhackEffect.Damage, RamCost = 3f, CooldownSeconds = 5f };
            QuickhackRuntimeState runtime = new QuickhackRuntimeState();

            QuickhackCastResult noRam = QuickhackEngine.CastQuickhack(cost3, player, alive, null, runtime);
            AssertFalse(noRam.Success, "Insufficient RAM rejected");

            player.CurrentRam = 10f;
            QuickhackCastResult onDead = QuickhackEngine.CastQuickhack(cost3, player, dead, null, runtime);
            AssertFalse(onDead.Success, "Dead target rejected");

            QuickhackCastResult first = QuickhackEngine.CastQuickhack(cost3, player, alive, null, runtime);
            AssertTrue(first.Success, "First cast succeeds");
            QuickhackCastResult onCd = QuickhackEngine.CastQuickhack(cost3, player, alive, null, runtime);
            AssertFalse(onCd.Success, "Cooldown cast rejected");
        }

        private static void TestQuickhackCascadeSpread()
        {
            PlayerState player = new PlayerState { CurrentRam = 10f, MaxRam = 10f };
            EnemyHackState primary = new EnemyHackState { TargetId = "p", CurrentHp = 100f, HasCascadeTag = true };
            EnemyHackState n1 = new EnemyHackState { TargetId = "n1", CurrentHp = 100f };
            EnemyHackState n2 = new EnemyHackState { TargetId = "n2", CurrentHp = 100f };
            EnemyHackState n3 = new EnemyHackState { TargetId = "n3", CurrentHp = 100f };
            EnemyHackState dead = new EnemyHackState { TargetId = "dead", CurrentHp = 0f, IsDefeated = true };

            QuickhackSpec spec = new QuickhackSpec { QuickhackId = "contagion", Effect = QuickhackEffect.Damage, Power = 40f, RamCost = 3f, MaxCascadeTargets = 2, CascadeEffectiveness = 0.5f };
            QuickhackCastResult res = QuickhackEngine.CastQuickhack(spec, player, primary, new List<EnemyHackState> { primary, dead, n1, n2, n3 });

            AssertTrue(res.Success && res.CascadeTriggered, "Cascade triggered");
            AssertEqual(2, res.SpreadTargetIds.Count, "Respects MaxCascadeTargets=2");
            AssertApprox(60f, primary.CurrentHp, 0.001, "Primary took 40");
            AssertApprox(80f, n1.CurrentHp, 0.001, "n1 took 20");
            AssertApprox(80f, n2.CurrentHp, 0.001, "n2 took 20");
            AssertApprox(100f, n3.CurrentHp, 0.001, "n3 untouched past limit");
        }

        private static void TestBlackwallCorruptionAndPurge()
        {
            PlayerState player = new PlayerState { CurrentRam = 10f, MaxRam = 10f, BlackwallCorruption = 60f };
            EnemyHackState target = new EnemyHackState { TargetId = "t1", CurrentHp = 200f };
            QuickhackSpec risky = new QuickhackSpec { QuickhackId = "blackwall_gateway", Effect = QuickhackEffect.Damage, Power = 80f, RamCost = 4f, IsBlackwallDaemon = true, CorruptionCost = 20f };
            QuickhackSpec purge = new QuickhackSpec { QuickhackId = "neural_purge", Effect = QuickhackEffect.Purge, Power = 35f, RamCost = 2f };

            QuickhackCastResult castRisky = QuickhackEngine.CastQuickhack(risky, player, target);
            AssertTrue(castRisky.Success, "Risky cast succeeds");
            AssertApprox(80f, player.BlackwallCorruption, 0.001, "60 + 20 = 80 corruption");
            AssertTrue(castRisky.BlackwallWarningTriggered, "Warning triggered >= 75");

            QuickhackCastResult castPurge = QuickhackEngine.CastQuickhack(purge, player, null);
            AssertTrue(castPurge.Success, "Purge cast succeeds");
            AssertApprox(45f, player.BlackwallCorruption, 0.001, "80 - 35 = 45 corruption");
            AssertFalse(castPurge.BlackwallWarningTriggered, "Warning cleared below 75");
        }

        private static void TestTurretHijackExpiration()
        {
            TurretHackState turret = new TurretHackState { TurretId = "tur_01", IsCamera = false };
            QuickhackEngine.ToggleTurretHijack(turret, true, 5f);
            AssertTrue(turret.IsHijacked && turret.IsHostileToEnemies, "Turret hijacked");

            QuickhackEngine.TickTurretHijack(turret, 3f);
            AssertTrue(turret.IsHijacked, "Still hijacked with 2s remaining");
            AssertApprox(2f, turret.HijackDurationRemaining, 0.001, "2s left");

            QuickhackEngine.TickTurretHijack(turret, 2.5f);
            AssertFalse(turret.IsHijacked, "Hijack expired");
            AssertFalse(turret.IsHostileToEnemies, "Hostility cleared on expire");
        }

        private static void TestEnemyAndRuntimeTimers()
        {
            EnemyHackState enemy = new EnemyHackState { TargetId = "e", CurrentHp = 100f, IsHijacked = true, HijackDurationRemaining = 3f, WeakpointsRevealed = true, WeakpointRevealRemaining = 2f };
            QuickhackRuntimeState runtime = new QuickhackRuntimeState();
            runtime.SetCooldown("overheat", 4f);

            QuickhackEngine.TickTargets(new List<EnemyHackState> { enemy }, 2.5f);
            QuickhackEngine.TickRuntimeState(runtime, 2.5f);
            AssertFalse(enemy.WeakpointsRevealed, "Weakpoint reveal expired");
            AssertTrue(enemy.IsHijacked, "Hijack still active");
            AssertApprox(1.5f, runtime.GetCooldown("overheat"), 0.001, "Cooldown ticked");

            QuickhackEngine.TickTargets(new List<EnemyHackState> { enemy }, 1.0f);
            QuickhackEngine.TickRuntimeState(runtime, 2.0f);
            AssertFalse(enemy.IsHijacked, "Enemy hijack expired");
            AssertApprox(0f, runtime.GetCooldown("overheat"), 0.001, "Cooldown cleared");
        }

        private static void TestLifepathCheck()
        {
            ChoiceDefinition choice = new ChoiceDefinition
            {
                ChoiceId = "audit_backdoor",
                RequiredLifepath = CanonicalIds.LifepathCorpoAuditor,
                SetsFlags = new List<string> { "backdoor_open" }
            };

            PlayerState street = new PlayerState { Lifepath = Lifepath.StreetFixer };
            ChoiceResult fail = ConsequenceWebEngine.ApplyChoice(street, choice);
            AssertFalse(fail.Success || fail.Applied || fail.LifepathCheckPassed, "Wrong lifepath rejected");
            AssertFalse(street.NarrativeState.HasFlag("backdoor_open"), "No state mutation on failure");

            PlayerState corpo = new PlayerState { Lifepath = Lifepath.CorpoAuditor };
            ChoiceResult pass = ConsequenceWebEngine.ApplyChoice(corpo, choice);
            AssertTrue(pass.Success && pass.Applied && pass.LifepathCheckPassed, "Matching lifepath accepted");
            AssertTrue(corpo.NarrativeState.HasFlag("backdoor_open"), "Flag set on success");
        }

        private static void TestStatDcCheck()
        {
            ChoiceDefinition choice = new ChoiceDefinition
            {
                ChoiceId = "decrypt_vault",
                SkillCheck = new SkillCheckSpec(SkillCheckStat.Tech, 10),
                SetsFlags = new List<string> { "vault_unlocked" }
            };

            PlayerState player = new PlayerState { StatTech = 8 };
            ChoiceResult fail = ConsequenceWebEngine.ApplyChoice(player, choice, 1);
            AssertFalse(fail.Success || fail.SkillCheckPassed, "8 + 1 < 10 fails");

            ChoiceResult pass = ConsequenceWebEngine.ApplyChoice(player, choice, 2);
            AssertTrue(pass.Success && pass.SkillCheckPassed, "8 + 2 >= 10 passes");
            AssertTrue(player.NarrativeState.HasFlag("vault_unlocked"), "Flag applied on DC pass");
        }

        private static void TestFactionRepClamping()
        {
            PlayerState player = new PlayerState();
            ChoiceDefinition plus = new ChoiceDefinition
            {
                ChoiceId = "rep_up",
                FactionRepDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.FactionOrbisKagura, 250) }
            };
            ChoiceDefinition minus = new ChoiceDefinition
            {
                ChoiceId = "rep_down",
                FactionRepDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.FactionChromeTigers, -250) }
            };

            ConsequenceWebEngine.ApplyChoice(player, plus);
            ConsequenceWebEngine.ApplyChoice(player, minus);
            AssertEqual(100, player.NarrativeState.GetFactionReputation(CanonicalIds.FactionOrbisKagura), "Clamped at +100");
            AssertEqual(-100, player.NarrativeState.GetFactionReputation(CanonicalIds.FactionChromeTigers), "Clamped at -100");
        }

        private static void TestNpcTrustClamping()
        {
            PlayerState player = new PlayerState();
            ChoiceDefinition up = new ChoiceDefinition
            {
                ChoiceId = "trust_up",
                NpcTrustDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.NpcSeraKang, 150) }
            };
            ChoiceDefinition down = new ChoiceDefinition
            {
                ChoiceId = "trust_down",
                NpcTrustDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.NpcDocVoss, -50) }
            };

            ConsequenceWebEngine.ApplyChoice(player, up);
            ConsequenceWebEngine.ApplyChoice(player, down);
            AssertEqual(100, player.NarrativeState.GetNpcTrust(CanonicalIds.NpcSeraKang), "Trust clamped at 100");
            AssertEqual(0, player.NarrativeState.GetNpcTrust(CanonicalIds.NpcDocVoss), "Trust clamped at 0");
        }

        private static void TestBetrayalBlocksEnding()
        {
            PlayerState player = new PlayerState();
            player.NarrativeState.AddFlag("civic_relay_armed");
            player.NarrativeState.AddFlag("han_dossier_verified");
            player.NarrativeState.AddFlag("ending_path_liberation");
            player.NarrativeState.SetFactionReputation(CanonicalIds.FactionCivicFront, 30);
            player.NarrativeState.SetFactionReputation(CanonicalIds.FactionChromeTigers, 20);
            player.NarrativeState.SetNpcTrust(CanonicalIds.NpcLyraChen, 35);
            player.NarrativeState.SetNpcTrust(CanonicalIds.NpcDocVoss, 30);

            List<EndingRule> rules = new List<EndingRule>
            {
                new EndingRule
                {
                    EndingId = CanonicalIds.EndingCivicLiberation,
                    Priority = 80,
                    RequiredFlags = new List<string> { "civic_relay_armed", "han_dossier_verified", "ending_path_liberation" },
                    ForbiddenBetrayals = new List<string> { CanonicalIds.NpcDetectiveHan }
                }
            };
            EndingEvaluation before = ConsequenceWebEngine.ResolveEnding(player.NarrativeState, rules);
            AssertEqual(CanonicalIds.EndingCivicLiberation, before.EndingId, "Civic ending eligible before betrayal");
            AssertTrue(before.IsEligible, "Eligible flag true");

            ChoiceDefinition betray = new ChoiceDefinition
            {
                ChoiceId = "sell_out_han",
                TriggersBetrayalNpcIds = new List<string> { CanonicalIds.NpcDetectiveHan }
            };
            ConsequenceWebEngine.ApplyChoice(player, betray);
            AssertTrue(player.NarrativeState.IsNpcBetrayed(CanonicalIds.NpcDetectiveHan), "Betrayal persisted");

            List<EndingEvaluation> evals = ConsequenceWebEngine.EvaluateAllEndings(player.NarrativeState, rules);
            EndingEvaluation civic = evals.Find(e => e.EndingId == CanonicalIds.EndingCivicLiberation);
            AssertFalse(civic.IsEligible, "Betrayal locks civic liberation");
            AssertTrue(civic.MissingRequirements.Contains("not_betrayed:" + CanonicalIds.NpcDetectiveHan), "Reports betrayal requirement");
        }

        private static void TestAllThreeEndingsReachable()
        {
            List<EndingRule> rules = ConsequenceWebEngine.CreateDefaultEndingRules();

            NarrativeState orbital = new NarrativeState();
            orbital.AddFlag("orbital_key_forged");
            orbital.AddFlag("sera_data_secured");
            orbital.AddFlag("ending_path_ascension");
            orbital.SetFactionReputation(CanonicalIds.FactionOrbisKagura, 25);
            orbital.SetFactionReputation(CanonicalIds.FactionPacificaWatch, 20);
            orbital.SetNpcTrust(CanonicalIds.NpcSeraKang, 35);
            orbital.SetNpcTrust(CanonicalIds.NpcCaptainReyes, 25);
            EndingEvaluation e1 = ConsequenceWebEngine.ResolveEnding(orbital, rules);
            AssertEqual(CanonicalIds.EndingOrbitalAscension, e1.EndingId, "Orbital reachable");
            AssertTrue(e1.IsEligible && !e1.UsedFallback, "Orbital eligible");

            NarrativeState blackwall = new NarrativeState();
            blackwall.AddFlag("nyx_handshake_complete");
            blackwall.AddFlag("ending_path_singularity");
            blackwall.SetFactionReputation(CanonicalIds.FactionBlackwallSyndicate, 30);
            blackwall.SetNpcTrust(CanonicalIds.NpcZeroMori, 40);
            EndingEvaluation e2 = ConsequenceWebEngine.ResolveEnding(blackwall, rules);
            AssertEqual(CanonicalIds.EndingBlackwallSingularity, e2.EndingId, "Blackwall reachable");
            AssertTrue(e2.IsEligible && !e2.UsedFallback, "Blackwall eligible");

            NarrativeState civic = new NarrativeState();
            civic.AddFlag("civic_relay_armed");
            civic.AddFlag("han_dossier_verified");
            civic.AddFlag("ending_path_liberation");
            civic.SetFactionReputation(CanonicalIds.FactionCivicFront, 30);
            civic.SetFactionReputation(CanonicalIds.FactionChromeTigers, 20);
            civic.SetNpcTrust(CanonicalIds.NpcLyraChen, 35);
            civic.SetNpcTrust(CanonicalIds.NpcDocVoss, 30);
            EndingEvaluation e3 = ConsequenceWebEngine.ResolveEnding(civic, rules);
            AssertEqual(CanonicalIds.EndingCivicLiberation, e3.EndingId, "Civic reachable");
            AssertTrue(e3.IsEligible && !e3.UsedFallback, "Civic eligible");
        }

        private static void TestEndingPriorityAndTieBreaker()
        {
            NarrativeState both = new NarrativeState();
            both.AddFlag("nyx_handshake_complete");
            both.AddFlag("ending_path_singularity");
            both.SetFactionReputation(CanonicalIds.FactionBlackwallSyndicate, 50);
            both.SetNpcTrust(CanonicalIds.NpcZeroMori, 50);
            both.AddFlag("civic_relay_armed");
            both.AddFlag("han_dossier_verified");
            both.AddFlag("ending_path_liberation");
            both.SetFactionReputation(CanonicalIds.FactionCivicFront, 50);
            both.SetFactionReputation(CanonicalIds.FactionChromeTigers, 50);
            both.SetNpcTrust(CanonicalIds.NpcLyraChen, 50);
            both.SetNpcTrust(CanonicalIds.NpcDocVoss, 50);

            EndingEvaluation highest = ConsequenceWebEngine.ResolveEnding(both, ConsequenceWebEngine.CreateDefaultEndingRules());
            AssertEqual(CanonicalIds.EndingBlackwallSingularity, highest.EndingId, "Priority 100 beats 80");

            List<EndingRule> tied = new List<EndingRule>
            {
                new EndingRule { EndingId = CanonicalIds.EndingOrbitalAscension, Priority = 50 },
                new EndingRule { EndingId = CanonicalIds.EndingBlackwallSingularity, Priority = 50 }
            };
            EndingEvaluation tieRes = ConsequenceWebEngine.ResolveEnding(new NarrativeState(), tied);
            AssertEqual(CanonicalIds.EndingBlackwallSingularity, tieRes.EndingId, "Ordinal tie-break picks blackwall < orbital");
        }

        private static void TestEndingIneligibleAndFallback()
        {
            NarrativeState empty = new NarrativeState();
            List<EndingRule> rules = ConsequenceWebEngine.CreateDefaultEndingRules();
            List<EndingEvaluation> evals = ConsequenceWebEngine.EvaluateAllEndings(empty, rules);
            AssertEqual(3, evals.Count, "Reports all 3 endings");
            for (int i = 0; i < evals.Count; i++)
            {
                AssertFalse(evals[i].IsEligible, "All locked for empty state");
                AssertTrue(evals[i].MissingRequirements.Count > 0, "Missing requirements populated");
            }

            EndingEvaluation fallback = ConsequenceWebEngine.ResolveEnding(empty, rules);
            AssertTrue(fallback.UsedFallback, "Fallback flag set");
            AssertFalse(fallback.IsEligible, "Fallback marked ineligible");
            AssertEqual(CanonicalIds.EndingCivicLiberation, fallback.EndingId, "Fallback resolves to civic liberation");
        }

        private static void TestSsrProbabilityCurve()
        {
            GachaConfig cfg = GachaConfig.CreateDefault();
            AssertApprox(0.008, GachaAndCraftEngine.ComputeSsrProbability(1, cfg), 1e-9, "Pull 1 = 0.008");
            AssertApprox(0.008, GachaAndCraftEngine.ComputeSsrProbability(64, cfg), 1e-9, "Pull 64 = 0.008");
            AssertApprox(0.068, GachaAndCraftEngine.ComputeSsrProbability(65, cfg), 1e-9, "Pull 65 = 0.068");
            AssertApprox(0.368, GachaAndCraftEngine.ComputeSsrProbability(70, cfg), 1e-9, "Pull 70 = 0.368");
            AssertApprox(0.908, GachaAndCraftEngine.ComputeSsrProbability(79, cfg), 1e-9, "Pull 79 = 0.908");
            AssertApprox(1.000, GachaAndCraftEngine.ComputeSsrProbability(80, cfg), 1e-9, "Pull 80 = 1.0");
        }

        private static void TestSplitMix64Determinism()
        {
            SplitMix64 a = new SplitMix64(204709UL);
            SplitMix64 b = new SplitMix64(204709UL);
            for (int i = 0; i < 50; i++)
            {
                AssertEqual(a.NextUInt64(), b.NextUInt64(), "Identical SplitMix64 output at step " + i);
            }
        }

        private static List<GachaItemEntry> CreateSamplePool()
        {
            return new List<GachaItemEntry>
            {
                new GachaItemEntry("ssr_kusanagi_mk9", "Kusanagi Mk.9", Rarity.SSR, isFeatured: true),
                new GachaItemEntry("ssr_orbis_deck", "Orbis Cyberdeck", Rarity.SSR, isFeatured: false),
                new GachaItemEntry("sr_sandevistan_v2", "Sandevistan v2", Rarity.SR, isFeatured: true),
                new GachaItemEntry("sr_monowire_pro", "Monowire Pro", Rarity.SR, isFeatured: false),
                new GachaItemEntry("r_street_pistol", "Street Pistol", Rarity.R, isFeatured: false),
                new GachaItemEntry("r_basic_optics", "Basic Optics", Rarity.R, isFeatured: false)
            };
        }

        private static void TestHardPity500Sessions()
        {
            List<GachaItemEntry> pool = CreateSamplePool();
            GachaConfig cfg = GachaConfig.CreateDefault();
            int maxObservedPull = 0;
            int totalSsrs = 0;

            for (int session = 0; session < 500; session++)
            {
                PlayerState player = new PlayerState();
                SplitMix64 rng = new SplitMix64((ulong)(100000 + session));
                bool gotSsr = false;
                for (int pull = 1; pull <= 80; pull++)
                {
                    PullResult res = GachaAndCraftEngine.PullOne(player, pool, rng, cfg);
                    if (res.Rarity == Rarity.SSR)
                    {
                        gotSsr = true;
                        totalSsrs++;
                        if (pull > maxObservedPull) maxObservedPull = pull;
                        AssertEqual(0, player.PityState.PullsSinceLastSsr, "SSR resets pity counter");
                        break;
                    }
                }
                AssertTrue(gotSsr, "Session " + session + " MUST receive SSR by pull 80");
            }

            AssertTrue(maxObservedPull <= 80, "Max observed pull <= 80");
            AssertEqual(500, totalSsrs, "All 500 sessions received SSR");
        }

        private static void TestTenPullSrGuarantee()
        {
            List<GachaItemEntry> pool = CreateSamplePool();
            PlayerState player = new PlayerState();
            SplitMix64 rng = new SplitMix64(99999UL);

            for (int i = 0; i < 100; i++)
            {
                List<PullResult> batch = GachaAndCraftEngine.PullTen(player, pool, rng);
                AssertEqual(10, batch.Count, "PullTen returns 10 results");
                bool hasSrOrBetter = false;
                for (int j = 0; j < batch.Count; j++)
                {
                    if (batch[j].Rarity == Rarity.SR || batch[j].Rarity == Rarity.SSR)
                    {
                        hasSrOrBetter = true;
                        break;
                    }
                }
                AssertTrue(hasSrOrBetter, "10-pull batch " + i + " must contain SR or SSR");
            }
        }

        private static void TestFeaturedSsrGuarantee()
        {
            List<GachaItemEntry> pool = CreateSamplePool();
            PlayerState player = new PlayerState();
            player.PityState.PullsSinceLastSsr = 79; // Force hard pity SSR
            player.PityState.GuaranteedFeaturedSsr = true;
            SplitMix64 rng = new SplitMix64(42UL);

            PullResult res = GachaAndCraftEngine.PullOne(player, pool, rng);
            AssertEqual(Rarity.SSR, res.Rarity, "Hard pity returns SSR");
            AssertTrue(res.WasHardPity, "WasHardPity set");
            AssertTrue(res.IsFeatured, "GuaranteedFeaturedSsr forces featured item");
            AssertFalse(player.PityState.GuaranteedFeaturedSsr, "Guarantee flag consumed");
        }

        private static void TestDuplicateSalvageValues()
        {
            GachaConfig cfg = GachaConfig.CreateDefault();
            AssertEqual(15, cfg.GetSalvageShards(Rarity.R), "R salvage = 15");
            AssertEqual(60, cfg.GetSalvageShards(Rarity.SR), "SR salvage = 60");
            AssertEqual(240, cfg.GetSalvageShards(Rarity.SSR), "SSR salvage = 240");

            PlayerState player = new PlayerState();
            player.AddOwnedItem("ssr_kusanagi_mk9");
            player.PityState.PullsSinceLastSsr = 79;
            player.PityState.GuaranteedFeaturedSsr = true;

            PullResult dup = GachaAndCraftEngine.PullOne(player, CreateSamplePool(), new SplitMix64(7UL), cfg);
            AssertTrue(dup.IsDuplicate, "Duplicate flagged");
            AssertEqual(240, dup.ShardsAwarded, "Duplicate SSR awards 240 shards");
            AssertEqual(240, player.ChromeShards, "Player shards credited");
        }

        private static void TestDeterministicCrafting()
        {
            List<GachaItemEntry> catalog = CreateSamplePool();
            PlayerState player = new PlayerState { ChromeShards = 1000 };

            CraftResult ssr = GachaAndCraftEngine.CraftItem(player, "ssr_kusanagi_mk9", catalog);
            AssertTrue(ssr.Success, "SSR craft succeeds");
            AssertEqual(960, ssr.ShardsSpent, "SSR cost = 960");
            AssertEqual(40, player.ChromeShards, "Remaining = 40");
            AssertTrue(player.OwnsItem("ssr_kusanagi_mk9"), "Owned after craft");

            CraftResult dup = GachaAndCraftEngine.CraftItem(player, "ssr_kusanagi_mk9", catalog);
            AssertFalse(dup.Success, "Duplicate craft rejected");

            CraftResult lowShards = GachaAndCraftEngine.CraftItem(player, "r_street_pistol", catalog);
            AssertFalse(lowShards.Success, "R craft cost 60 rejected when shards = 40");

            CraftResult unknown = GachaAndCraftEngine.CraftItem(player, "missing_item", catalog);
            AssertFalse(unknown.Success, "Unknown item rejected");
        }

        private static void TestDailyFixerDeterminism()
        {
            DateTime morning = new DateTime(2026, 12, 29, 2, 15, 0, DateTimeKind.Utc);
            DateTime night = new DateTime(2026, 12, 29, 23, 59, 59, DateTimeKind.Utc);

            List<DailyGigSpec> g1 = DailyFixerGenerator.GenerateDailyGigs(morning);
            List<DailyGigSpec> g2 = DailyFixerGenerator.GenerateDailyGigs(night);

            AssertEqual(3, g1.Count, "Exactly 3 gigs");
            AssertEqual(CanonicalIds.DistrictSkySpire, g1[0].DistrictId, "Gig 0 in sky_spire");
            AssertEqual(CanonicalIds.DistrictUndermarket, g1[1].DistrictId, "Gig 1 in undermarket");
            AssertEqual(CanonicalIds.DistrictDeadTide, g1[2].DistrictId, "Gig 2 in dead_tide");

            for (int i = 0; i < 3; i++)
            {
                AssertEqual(g1[i].GigId, g2[i].GigId, "Identical GigId on same UTC date");
                AssertEqual(g1[i].RewardCredits, g2[i].RewardCredits, "Identical Credits reward");
                AssertEqual(g1[i].FactionId, g2[i].FactionId, "Identical faction");
                AssertEqual(g1[i].GiverNpcId, g2[i].GiverNpcId, "Identical NPC giver");
                AssertTrue(CanonicalIds.IsValidCharacter(g1[i].GiverNpcId), "Giver is canonical character");
            }
        }

        private static void TestDailyFixerNextDayRotation()
        {
            List<DailyGigSpec> day1 = DailyFixerGenerator.GenerateDailyGigs(new DateTime(2026, 12, 29, 12, 0, 0, DateTimeKind.Utc));
            List<DailyGigSpec> day2 = DailyFixerGenerator.GenerateDailyGigs(new DateTime(2026, 12, 30, 12, 0, 0, DateTimeKind.Utc));

            bool anyDiff = false;
            for (int i = 0; i < 3; i++)
            {
                AssertTrue(day1[i].GigId != day2[i].GigId, "Date-scoped GigId must differ across days");
                if (day1[i].TitleKey != day2[i].TitleKey || day1[i].RewardCredits != day2[i].RewardCredits || day1[i].GiverNpcId != day2[i].GiverNpcId)
                {
                    anyDiff = true;
                }
            }
            AssertTrue(anyDiff, "Next UTC date rotates gig content/rewards");
        }

        private static void TestSeasonPassUnlockMath()
        {
            AssertEqual(0, SeasonPassTracker.GetUnlockedTier(0), "0 XP -> tier 0");
            AssertEqual(0, SeasonPassTracker.GetUnlockedTier(999), "999 XP -> tier 0");
            AssertEqual(1, SeasonPassTracker.GetUnlockedTier(1000), "1000 XP -> tier 1");
            AssertEqual(15, SeasonPassTracker.GetUnlockedTier(15400), "15400 XP -> tier 15");
            AssertEqual(30, SeasonPassTracker.GetUnlockedTier(30000), "30000 XP -> tier 30");
            AssertEqual(30, SeasonPassTracker.GetUnlockedTier(99999), "Clamped at tier 30");

            PlayerState player = new PlayerState();
            SeasonPassTracker.AddXp(player, 50000);
            AssertEqual(30000, player.SeasonXp, "XP capped at 30000");
            AssertEqual(30, SeasonPassTracker.GetAllTierStates(player).Count, "30 total tier states");
        }

        private static void TestSeasonPassClaimGuards()
        {
            PlayerState player = new PlayerState();
            SeasonPassTracker.AddXp(player, 5000); // Unlocks tiers 1..5

            AssertFalse(SeasonPassTracker.ClaimTier(player, 0).Success, "Reject tier 0");
            AssertFalse(SeasonPassTracker.ClaimTier(player, 31).Success, "Reject tier 31");
            AssertFalse(SeasonPassTracker.ClaimTier(player, 6).Success, "Reject locked tier 6");

            SeasonClaimResult claim5 = SeasonPassTracker.ClaimTier(player, 5);
            AssertTrue(claim5.Success, "Milestone tier 5 claim succeeds");
            AssertEqual(3, claim5.TierState.RewardNeuralKeys, "Milestone grants 3 keys");
            AssertEqual("cosmetic_s01_tier_05", claim5.TierState.RewardCosmeticId, "Milestone cosmetic ID");
            AssertTrue(player.NeuralKeys == 3 && player.ChromeShards == 120, "Rewards added to player");

            SeasonClaimResult doubleClaim = SeasonPassTracker.ClaimTier(player, 5);
            AssertFalse(doubleClaim.Success, "Double-claim rejected");
        }

        private static void TestPlayerStateValidation()
        {
            PlayerState bad = new PlayerState
            {
                PlayerId = "",
                Level = 0,
                Credits = -50,
                NeuralKeys = -1,
                ChromeShards = -10,
                SeasonXp = -100,
                MaxHp = 0f,
                CurrentHp = 500f,
                MaxRam = -2f,
                CurrentRam = 5f,
                BlackwallCorruption = 150f,
                StatTech = 0,
                ActivePartnerId = "unknown_npc",
                ClaimedSeasonTiers = new List<int> { 5, 5, 0, 31, 2 },
                OwnedItemIds = new List<string> { "a", "a", "", "b" }
            };

            List<string> issues = bad.GetValidationIssues();
            AssertTrue(issues.Count >= 10, "Issues detected before sanitization");

            bad.Validate();
            AssertEqual(0, bad.GetValidationIssues().Count, "Zero issues after Validate()");
            AssertEqual(1, bad.Level, "Level clamped >= 1");
            AssertEqual(0, bad.Credits, "Credits clamped >= 0");
            AssertEqual(100f, bad.BlackwallCorruption, "Corruption clamped <= 100");
            AssertEqual(2, bad.ClaimedSeasonTiers.Count, "ClaimedSeasonTiers deduped & ranged");
            AssertEqual(2, bad.OwnedItemIds.Count, "OwnedItemIds deduped");
            AssertEqual(CanonicalIds.NpcSeraKang, bad.ActivePartnerId, "Fallback canonical partner");
        }

        private static void TestPlayerStateDeepClone()
        {
            PlayerState original = new PlayerState
            {
                PlayerId = "runner_01",
                Lifepath = Lifepath.BlackwallDiver,
                Credits = 5000
            };
            original.AddOwnedItem("ssr_kusanagi_mk9");
            original.SetEquippedCyberware(CyberwareSlot.Sandevistan, "sr_sandevistan_v2");
            original.NarrativeState.AddFlag("intro_done");
            original.NarrativeState.SetFactionReputation(CanonicalIds.FactionCivicFront, 40);
            original.PityState.PullsSinceLastSsr = 12;

            PlayerState copy = original.Clone();
            copy.Credits = 0;
            copy.AddOwnedItem("r_street_pistol");
            copy.SetEquippedCyberware(CyberwareSlot.Sandevistan, "other_sandy");
            copy.NarrativeState.AddFlag("clone_only");
            copy.NarrativeState.SetFactionReputation(CanonicalIds.FactionCivicFront, -80);
            copy.PityState.PullsSinceLastSsr = 0;

            AssertEqual(5000, original.Credits, "Original credits unchanged");
            AssertFalse(original.OwnsItem("r_street_pistol"), "Original OwnedItemIds unchanged");
            AssertEqual("sr_sandevistan_v2", original.GetEquippedCyberware(CyberwareSlot.Sandevistan), "Original cyberware unchanged");
            AssertFalse(original.NarrativeState.HasFlag("clone_only"), "Original narrative flags unchanged");
            AssertEqual(40, original.NarrativeState.GetFactionReputation(CanonicalIds.FactionCivicFront), "Original rep unchanged");
            AssertEqual(12, original.PityState.PullsSinceLastSsr, "Original pity unchanged");
        }
    }
}
