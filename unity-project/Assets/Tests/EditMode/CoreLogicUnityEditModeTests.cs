using System;
using System.Collections.Generic;
using NUnit.Framework;
using Soulbreach.Core.Combat;
using Soulbreach.Core.Economy;
using Soulbreach.Core.LiveOps;
using Soulbreach.Core.Models;
using Soulbreach.Core.Narrative;
using Soulbreach.Core.Netrunning;

namespace Soulbreach.Tests.EditMode
{
    public class CoreLogicUnityEditModeTests
    {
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

        [Test]
        public void CombatResolver_TechBeatsPowerAgainstHeavyArmor()
        {
            WeaponStats power = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 50f, CritChance = 0f };
            WeaponStats tech = new WeaponStats { WeaponClass = WeaponClass.Tech, BaseDamage = 50f, CritChance = 0f };
            TargetStats armored = new TargetStats { Armor = 200f };

            CombatHitResult powerHit = CombatResolver.ResolveHit(power, armored, new AttackContext { CritRoll = 0.99f });
            CombatHitResult techHit = CombatResolver.ResolveHit(tech, armored, new AttackContext { CritRoll = 0.99f });
            CombatHitResult techCharged = CombatResolver.ResolveHit(tech, armored, new AttackContext { CritRoll = 0.99f, IsChargedShot = true });

            Assert.AreEqual(0.35, techHit.EffectiveArmorPenetration, 0.0001);
            Assert.AreEqual(0.55, techCharged.EffectiveArmorPenetration, 0.0001);
            Assert.Greater(techHit.FinalDamage, powerHit.FinalDamage);
            Assert.Greater(techCharged.FinalDamage, techHit.FinalDamage);
        }

        [Test]
        public void CombatResolver_KatanaParryDashAndSandevistanStack()
        {
            WeaponStats katana = new WeaponStats
            {
                WeaponClass = WeaponClass.Katana,
                BaseDamage = 50f,
                CritChance = 0f,
                ParryCounterMultiplier = 1.75f,
                DashStrikeMultiplier = 1.35f
            };
            TargetStats target = new TargetStats { Armor = 100f };

            CombatHitResult baseHit = CombatResolver.ResolveHit(katana, target, new AttackContext { CritRoll = 0.99f });
            CombatHitResult parryDashSandy = CombatResolver.ResolveHit(katana, target, new AttackContext
            {
                CritRoll = 0.99f,
                IsParryCounter = true,
                IsDashStrike = true,
                IsSandevistanActive = true,
                SandevistanDamageMultiplier = 1.3f,
                SandevistanSpeedMultiplier = 1.5f
            });

            Assert.IsTrue(parryDashSandy.IsParryCounter);
            Assert.AreEqual(0.20, parryDashSandy.EffectiveArmorPenetration, 0.0001);
            Assert.AreEqual(1.95, parryDashSandy.EffectiveDpsMultiplier, 0.0001);
            Assert.Greater(parryDashSandy.FinalDamage, baseHit.FinalDamage);
        }

        [Test]
        public void CombatResolver_ArmorCurveFloorsDamageAtOne()
        {
            WeaponStats tiny = new WeaponStats { WeaponClass = WeaponClass.Power, BaseDamage = 0.2f, CritChance = 0f };
            TargetStats tank = new TargetStats { Armor = 9999f };

            CombatHitResult hit = CombatResolver.ResolveHit(tiny, tank, new AttackContext { CritRoll = 0.99f, RicochetRoll = 1f });

            Assert.AreEqual(1, hit.FinalDamage);
            Assert.IsTrue(hit.DamageFloorApplied);
        }

        [Test]
        public void QuickhackEngine_RamRegenAndUploadTimeScaleWithInt()
        {
            PlayerState lowInt = new PlayerState { MaxRam = 10f, CurrentRam = 2f, StatInt = 2 };
            PlayerState highInt = new PlayerState { MaxRam = 10f, CurrentRam = 2f, StatInt = 12 };

            float lowAfter = QuickhackEngine.RegenerateRam(lowInt, 2f);
            float highAfter = QuickhackEngine.RegenerateRam(highInt, 2f);
            Assert.Greater(highAfter, lowAfter);

            QuickhackSpec spec = new QuickhackSpec { QuickhackId = "short_circuit", BaseUploadTimeSeconds = 2.0f };
            float tBase = QuickhackEngine.ComputeUploadTime(spec, lowInt, 0f);
            float tFast = QuickhackEngine.ComputeUploadTime(spec, highInt, 0.35f);
            Assert.Less(tFast, tBase);

            float tFloor = QuickhackEngine.ComputeUploadTime(new QuickhackSpec { BaseUploadTimeSeconds = 0.2f }, new PlayerState { StatInt = 100 }, 0.9f);
            Assert.AreEqual(QuickhackEngine.MinUploadTimeSeconds, tFloor, 0.001f);
        }

        [Test]
        public void QuickhackEngine_CascadeSpreadAndBlackwallWarning()
        {
            PlayerState player = new PlayerState { CurrentRam = 10f, MaxRam = 10f, BlackwallCorruption = 60f };
            EnemyHackState primary = new EnemyHackState { TargetId = "p", CurrentHp = 200f, HasCascadeTag = true };
            EnemyHackState n1 = new EnemyHackState { TargetId = "n1", CurrentHp = 100f };
            EnemyHackState n2 = new EnemyHackState { TargetId = "n2", CurrentHp = 100f };

            QuickhackSpec risky = new QuickhackSpec
            {
                QuickhackId = "blackwall_gateway",
                Effect = QuickhackEffect.Damage,
                Power = 60f,
                RamCost = 4f,
                IsBlackwallDaemon = true,
                CorruptionCost = 20f,
                MaxCascadeTargets = 2,
                CascadeEffectiveness = 0.5f
            };
            QuickhackCastResult res = QuickhackEngine.CastQuickhack(risky, player, primary, new List<EnemyHackState> { primary, n1, n2 });

            Assert.IsTrue(res.Success);
            Assert.IsTrue(res.CascadeTriggered);
            Assert.IsTrue(res.BlackwallWarningTriggered);
            Assert.AreEqual(2, res.SpreadTargetIds.Count);
            Assert.AreEqual(80f, player.BlackwallCorruption, 0.001f);
            Assert.AreEqual(70f, n1.CurrentHp, 0.001f);
            Assert.AreEqual(70f, n2.CurrentHp, 0.001f);
        }

        [Test]
        public void QuickhackEngine_TurretHijackExpiresCleanly()
        {
            TurretHackState turret = new TurretHackState { TurretId = "tur_01", IsCamera = false };
            QuickhackEngine.ToggleTurretHijack(turret, true, 5f);
            Assert.IsTrue(turret.IsHijacked);
            Assert.IsTrue(turret.IsHostileToEnemies);

            QuickhackEngine.TickTurretHijack(turret, 3f);
            Assert.IsTrue(turret.IsHijacked);
            Assert.AreEqual(2f, turret.HijackDurationRemaining, 0.001f);

            QuickhackEngine.TickTurretHijack(turret, 2.5f);
            Assert.IsFalse(turret.IsHijacked);
            Assert.IsFalse(turret.IsHostileToEnemies);
        }

        [Test]
        public void ConsequenceWebEngine_AllThreeCanonicalEndingsReachable()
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
            EndingEvaluation eOrbital = ConsequenceWebEngine.ResolveEnding(orbital, rules);
            Assert.AreEqual(CanonicalIds.EndingOrbitalAscension, eOrbital.EndingId);
            Assert.IsTrue(eOrbital.IsEligible && !eOrbital.UsedFallback);

            NarrativeState blackwall = new NarrativeState();
            blackwall.AddFlag("nyx_handshake_complete");
            blackwall.AddFlag("ending_path_singularity");
            blackwall.SetFactionReputation(CanonicalIds.FactionBlackwallSyndicate, 30);
            blackwall.SetNpcTrust(CanonicalIds.NpcZeroMori, 40);
            EndingEvaluation eBlackwall = ConsequenceWebEngine.ResolveEnding(blackwall, rules);
            Assert.AreEqual(CanonicalIds.EndingBlackwallSingularity, eBlackwall.EndingId);
            Assert.IsTrue(eBlackwall.IsEligible && !eBlackwall.UsedFallback);

            NarrativeState civic = new NarrativeState();
            civic.AddFlag("civic_relay_armed");
            civic.AddFlag("han_dossier_verified");
            civic.AddFlag("ending_path_liberation");
            civic.SetFactionReputation(CanonicalIds.FactionCivicFront, 30);
            civic.SetFactionReputation(CanonicalIds.FactionChromeTigers, 20);
            civic.SetNpcTrust(CanonicalIds.NpcLyraChen, 35);
            civic.SetNpcTrust(CanonicalIds.NpcDocVoss, 30);
            EndingEvaluation eCivic = ConsequenceWebEngine.ResolveEnding(civic, rules);
            Assert.AreEqual(CanonicalIds.EndingCivicLiberation, eCivic.EndingId);
            Assert.IsTrue(eCivic.IsEligible && !eCivic.UsedFallback);
        }

        [Test]
        public void ConsequenceWebEngine_BetrayalBlocksCivicAndClampsBounds()
        {
            PlayerState player = new PlayerState();
            player.NarrativeState.AddFlag("civic_relay_armed");
            player.NarrativeState.AddFlag("han_dossier_verified");
            player.NarrativeState.AddFlag("ending_path_liberation");

            ChoiceDefinition clampChoice = new ChoiceDefinition
            {
                ChoiceId = "rep_trust_overflow",
                FactionRepDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.FactionCivicFront, 250) },
                NpcTrustDeltas = new List<StringIntEntry> { new StringIntEntry(CanonicalIds.NpcLyraChen, 150) },
                TriggersBetrayalNpcIds = new List<string> { CanonicalIds.NpcDetectiveHan }
            };
            ConsequenceWebEngine.ApplyChoice(player, clampChoice);

            Assert.AreEqual(100, player.NarrativeState.GetFactionReputation(CanonicalIds.FactionCivicFront));
            Assert.AreEqual(100, player.NarrativeState.GetNpcTrust(CanonicalIds.NpcLyraChen));
            Assert.IsTrue(player.NarrativeState.IsNpcBetrayed(CanonicalIds.NpcDetectiveHan));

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
            List<EndingEvaluation> evals = ConsequenceWebEngine.EvaluateAllEndings(player.NarrativeState, rules);
            Assert.IsFalse(evals[0].IsEligible);
            Assert.Contains("not_betrayed:" + CanonicalIds.NpcDetectiveHan, evals[0].MissingRequirements);
        }

        [Test]
        public void GachaAndCraftEngine_HardPityGuaranteesSsrByPull80()
        {
            List<GachaItemEntry> pool = CreateSamplePool();
            GachaConfig cfg = GachaConfig.CreateDefault();

            Assert.AreEqual(1.0, GachaAndCraftEngine.ComputeSsrProbability(80, cfg), 1e-9);

            for (int session = 0; session < 50; session++)
            {
                PlayerState player = new PlayerState();
                SplitMix64 rng = new SplitMix64((ulong)(5000 + session));
                bool gotSsr = false;
                for (int pull = 1; pull <= 80; pull++)
                {
                    PullResult res = GachaAndCraftEngine.PullOne(player, pool, rng, cfg);
                    if (res.Rarity == Rarity.SSR)
                    {
                        gotSsr = true;
                        Assert.AreEqual(0, player.PityState.PullsSinceLastSsr);
                        break;
                    }
                }
                Assert.IsTrue(gotSsr, "Hard pity must award SSR within 80 pulls on session " + session);
            }
        }

        [Test]
        public void GachaAndCraftEngine_FeaturedGuaranteeAndDuplicateSalvage()
        {
            List<GachaItemEntry> pool = CreateSamplePool();
            GachaConfig cfg = GachaConfig.CreateDefault();
            PlayerState player = new PlayerState();
            player.AddOwnedItem("ssr_kusanagi_mk9");
            player.PityState.PullsSinceLastSsr = 79;
            player.PityState.GuaranteedFeaturedSsr = true;

            PullResult res = GachaAndCraftEngine.PullOne(player, pool, new SplitMix64(42UL), cfg);

            Assert.AreEqual(Rarity.SSR, res.Rarity);
            Assert.IsTrue(res.WasHardPity);
            Assert.IsTrue(res.IsFeatured);
            Assert.IsTrue(res.IsDuplicate);
            Assert.AreEqual(240, res.ShardsAwarded);
            Assert.AreEqual(240, player.ChromeShards);
            Assert.IsFalse(player.PityState.GuaranteedFeaturedSsr);
        }

        [Test]
        public void GachaAndCraftEngine_DeterministicCraftingAndInsufficientRejection()
        {
            List<GachaItemEntry> catalog = CreateSamplePool();
            PlayerState player = new PlayerState { ChromeShards = 1000 };

            CraftResult ssr = GachaAndCraftEngine.CraftItem(player, "ssr_kusanagi_mk9", catalog);
            Assert.IsTrue(ssr.Success);
            Assert.AreEqual(960, ssr.ShardsSpent);
            Assert.AreEqual(40, player.ChromeShards);
            Assert.IsTrue(player.OwnsItem("ssr_kusanagi_mk9"));

            Assert.IsFalse(GachaAndCraftEngine.CraftItem(player, "ssr_kusanagi_mk9", catalog).Success);
            Assert.IsFalse(GachaAndCraftEngine.CraftItem(player, "r_street_pistol", catalog).Success);
        }

        [Test]
        public void DailyFixerGenerator_UtcDateDeterminismAndRotation()
        {
            DateTime morning = new DateTime(2026, 12, 29, 1, 0, 0, DateTimeKind.Utc);
            DateTime lateNight = new DateTime(2026, 12, 29, 23, 59, 0, DateTimeKind.Utc);
            DateTime nextDay = new DateTime(2026, 12, 30, 12, 0, 0, DateTimeKind.Utc);

            List<DailyGigSpec> g1 = DailyFixerGenerator.GenerateDailyGigs(morning);
            List<DailyGigSpec> g2 = DailyFixerGenerator.GenerateDailyGigs(lateNight);
            List<DailyGigSpec> gNext = DailyFixerGenerator.GenerateDailyGigs(nextDay);

            Assert.AreEqual(3, g1.Count);
            Assert.AreEqual(CanonicalIds.DistrictSkySpire, g1[0].DistrictId);
            Assert.AreEqual(CanonicalIds.DistrictUndermarket, g1[1].DistrictId);
            Assert.AreEqual(CanonicalIds.DistrictDeadTide, g1[2].DistrictId);

            for (int i = 0; i < 3; i++)
            {
                Assert.AreEqual(g1[i].GigId, g2[i].GigId);
                Assert.AreEqual(g1[i].RewardCredits, g2[i].RewardCredits);
                Assert.AreEqual(g1[i].GiverNpcId, g2[i].GiverNpcId);
                Assert.AreNotEqual(g1[i].GigId, gNext[i].GigId);
            }
        }
    }
}
