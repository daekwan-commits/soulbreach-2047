using System;

namespace Soulbreach.Core.Models
{
    public enum Lifepath
    {
        CorpoAuditor = 0,
        StreetFixer = 1,
        BlackwallDiver = 2
    }

    public enum DistrictId
    {
        SkySpire = 0,
        Undermarket = 1,
        DeadTide = 2
    }

    public enum FactionId
    {
        OrbisKagura = 0,
        BlackwallSyndicate = 1,
        ChromeTigers = 2,
        PacificaWatch = 3,
        CivicFront = 4
    }

    public enum WeaponClass
    {
        Power = 0,
        Tech = 1,
        Smart = 2,
        Katana = 3
    }

    public enum Rarity
    {
        R = 0,
        SR = 1,
        SSR = 2
    }

    public enum CyberwareSlot
    {
        NeuralOs = 0,
        Sandevistan = 1,
        Optics = 2,
        Frame = 3
    }

    public enum QuickhackEffect
    {
        Damage = 0,
        Control = 1,
        Stealth = 2,
        Hijack = 3,
        Purge = 4
    }

    public enum EndingId
    {
        OrbitalAscension = 0,
        BlackwallSingularity = 1,
        CivicLiberation = 2
    }

    public enum SkillCheckStat
    {
        Tech = 0,
        Cool = 1,
        Reflex = 2,
        Body = 3,
        Int = 4
    }

    public enum PartnerSkillId
    {
        NeuralPurge = 0,
        OverclockStim = 1,
        DaemonCascade = 2,
        OrbitalSuppressor = 3,
        HoloDecoy = 4,
        MonowireSweep = 5,
        TacticalPing = 6,
        WeakpointScan = 7
    }

    /// <summary>
    /// Canonical locked string identifiers shared across CoreLogic, Unity, Node.js LiveOps, and the Codex.
    /// </summary>
    public static class CanonicalIds
    {
        // Districts
        public const string DistrictSkySpire = "sky_spire";
        public const string DistrictUndermarket = "undermarket";
        public const string DistrictDeadTide = "dead_tide";

        // Factions
        public const string FactionOrbisKagura = "orbis_kagura";
        public const string FactionBlackwallSyndicate = "blackwall_syndicate";
        public const string FactionChromeTigers = "chrome_tigers";
        public const string FactionPacificaWatch = "pacifica_watch";
        public const string FactionCivicFront = "civic_front";

        // Lifepaths
        public const string LifepathCorpoAuditor = "corpo_auditor";
        public const string LifepathStreetFixer = "street_fixer";
        public const string LifepathBlackwallDiver = "blackwall_diver";

        // Characters (8)
        public const string NpcSeraKang = "sera_kang";
        public const string NpcDocVoss = "doc_voss";
        public const string NpcZeroMori = "zero_mori";
        public const string NpcCaptainReyes = "captain_reyes";
        public const string NpcLyraChen = "lyra_chen";
        public const string NpcBossJin = "boss_jin";
        public const string NpcMamaSolis = "mama_solis";
        public const string NpcDetectiveHan = "detective_han";

        // Partner Skills (8)
        public const string SkillNeuralPurge = "neural_purge";
        public const string SkillOverclockStim = "overclock_stim";
        public const string SkillDaemonCascade = "daemon_cascade";
        public const string SkillOrbitalSuppressor = "orbital_suppressor";
        public const string SkillHoloDecoy = "holo_decoy";
        public const string SkillMonowireSweep = "monowire_sweep";
        public const string SkillTacticalPing = "tactical_ping";
        public const string SkillWeakpointScan = "weakpoint_scan";

        // Endings (3)
        public const string EndingOrbitalAscension = "ending_orbital_ascension";
        public const string EndingBlackwallSingularity = "ending_blackwall_singularity";
        public const string EndingCivicLiberation = "ending_civic_liberation";

        public static readonly string[] AllDistricts = new string[]
        {
            DistrictSkySpire,
            DistrictUndermarket,
            DistrictDeadTide
        };

        public static readonly string[] AllFactions = new string[]
        {
            FactionOrbisKagura,
            FactionBlackwallSyndicate,
            FactionChromeTigers,
            FactionPacificaWatch,
            FactionCivicFront
        };

        public static readonly string[] AllLifepaths = new string[]
        {
            LifepathCorpoAuditor,
            LifepathStreetFixer,
            LifepathBlackwallDiver
        };

        public static readonly string[] AllCharacters = new string[]
        {
            NpcSeraKang,
            NpcDocVoss,
            NpcZeroMori,
            NpcCaptainReyes,
            NpcLyraChen,
            NpcBossJin,
            NpcMamaSolis,
            NpcDetectiveHan
        };

        public static readonly string[] AllPartnerSkills = new string[]
        {
            SkillNeuralPurge,
            SkillOverclockStim,
            SkillDaemonCascade,
            SkillOrbitalSuppressor,
            SkillHoloDecoy,
            SkillMonowireSweep,
            SkillTacticalPing,
            SkillWeakpointScan
        };

        public static readonly string[] AllEndings = new string[]
        {
            EndingOrbitalAscension,
            EndingBlackwallSingularity,
            EndingCivicLiberation
        };

        public static string ToId(DistrictId district)
        {
            switch (district)
            {
                case DistrictId.SkySpire: return DistrictSkySpire;
                case DistrictId.Undermarket: return DistrictUndermarket;
                case DistrictId.DeadTide: return DistrictDeadTide;
                default: throw new ArgumentOutOfRangeException(nameof(district), district, "Unknown DistrictId.");
            }
        }

        public static bool TryParseDistrict(string id, out DistrictId district)
        {
            switch (id)
            {
                case DistrictSkySpire: district = DistrictId.SkySpire; return true;
                case DistrictUndermarket: district = DistrictId.Undermarket; return true;
                case DistrictDeadTide: district = DistrictId.DeadTide; return true;
                default: district = default; return false;
            }
        }

        public static string ToId(FactionId faction)
        {
            switch (faction)
            {
                case FactionId.OrbisKagura: return FactionOrbisKagura;
                case FactionId.BlackwallSyndicate: return FactionBlackwallSyndicate;
                case FactionId.ChromeTigers: return FactionChromeTigers;
                case FactionId.PacificaWatch: return FactionPacificaWatch;
                case FactionId.CivicFront: return FactionCivicFront;
                default: throw new ArgumentOutOfRangeException(nameof(faction), faction, "Unknown FactionId.");
            }
        }

        public static bool TryParseFaction(string id, out FactionId faction)
        {
            switch (id)
            {
                case FactionOrbisKagura: faction = FactionId.OrbisKagura; return true;
                case FactionBlackwallSyndicate: faction = FactionId.BlackwallSyndicate; return true;
                case FactionChromeTigers: faction = FactionId.ChromeTigers; return true;
                case FactionPacificaWatch: faction = FactionId.PacificaWatch; return true;
                case FactionCivicFront: faction = FactionId.CivicFront; return true;
                default: faction = default; return false;
            }
        }

        public static string ToId(Lifepath lifepath)
        {
            switch (lifepath)
            {
                case Lifepath.CorpoAuditor: return LifepathCorpoAuditor;
                case Lifepath.StreetFixer: return LifepathStreetFixer;
                case Lifepath.BlackwallDiver: return LifepathBlackwallDiver;
                default: throw new ArgumentOutOfRangeException(nameof(lifepath), lifepath, "Unknown Lifepath.");
            }
        }

        public static bool TryParseLifepath(string id, out Lifepath lifepath)
        {
            switch (id)
            {
                case LifepathCorpoAuditor: lifepath = Lifepath.CorpoAuditor; return true;
                case LifepathStreetFixer: lifepath = Lifepath.StreetFixer; return true;
                case LifepathBlackwallDiver: lifepath = Lifepath.BlackwallDiver; return true;
                default: lifepath = default; return false;
            }
        }

        public static string ToId(PartnerSkillId skillId)
        {
            switch (skillId)
            {
                case PartnerSkillId.NeuralPurge: return SkillNeuralPurge;
                case PartnerSkillId.OverclockStim: return SkillOverclockStim;
                case PartnerSkillId.DaemonCascade: return SkillDaemonCascade;
                case PartnerSkillId.OrbitalSuppressor: return SkillOrbitalSuppressor;
                case PartnerSkillId.HoloDecoy: return SkillHoloDecoy;
                case PartnerSkillId.MonowireSweep: return SkillMonowireSweep;
                case PartnerSkillId.TacticalPing: return SkillTacticalPing;
                case PartnerSkillId.WeakpointScan: return SkillWeakpointScan;
                default: throw new ArgumentOutOfRangeException(nameof(skillId), skillId, "Unknown PartnerSkillId.");
            }
        }

        public static bool TryParsePartnerSkill(string id, out PartnerSkillId skillId)
        {
            switch (id)
            {
                case SkillNeuralPurge: skillId = PartnerSkillId.NeuralPurge; return true;
                case SkillOverclockStim: skillId = PartnerSkillId.OverclockStim; return true;
                case SkillDaemonCascade: skillId = PartnerSkillId.DaemonCascade; return true;
                case SkillOrbitalSuppressor: skillId = PartnerSkillId.OrbitalSuppressor; return true;
                case SkillHoloDecoy: skillId = PartnerSkillId.HoloDecoy; return true;
                case SkillMonowireSweep: skillId = PartnerSkillId.MonowireSweep; return true;
                case SkillTacticalPing: skillId = PartnerSkillId.TacticalPing; return true;
                case SkillWeakpointScan: skillId = PartnerSkillId.WeakpointScan; return true;
                default: skillId = default; return false;
            }
        }

        public static string ToId(EndingId endingId)
        {
            switch (endingId)
            {
                case EndingId.OrbitalAscension: return EndingOrbitalAscension;
                case EndingId.BlackwallSingularity: return EndingBlackwallSingularity;
                case EndingId.CivicLiberation: return EndingCivicLiberation;
                default: throw new ArgumentOutOfRangeException(nameof(endingId), endingId, "Unknown EndingId.");
            }
        }

        public static bool TryParseEnding(string id, out EndingId endingId)
        {
            switch (id)
            {
                case EndingOrbitalAscension: endingId = EndingId.OrbitalAscension; return true;
                case EndingBlackwallSingularity: endingId = EndingId.BlackwallSingularity; return true;
                case EndingCivicLiberation: endingId = EndingId.CivicLiberation; return true;
                default: endingId = default; return false;
            }
        }

        public static bool IsValidCharacter(string id)
        {
            if (string.IsNullOrEmpty(id))
            {
                return false;
            }

            for (int i = 0; i < AllCharacters.Length; i++)
            {
                if (string.Equals(AllCharacters[i], id, StringComparison.Ordinal))
                {
                    return true;
                }
            }

            return false;
        }
    }
}
