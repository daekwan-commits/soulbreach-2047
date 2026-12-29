using System.Collections.Generic;
using Soulbreach.Core.Models;
using UnityEngine;

namespace Soulbreach.Runtime.Data
{
    [CreateAssetMenu(fileName = "QuickhackSO", menuName = "SOULBREACH/Data/Quickhack")]
    public class QuickhackSO : ScriptableObject
    {
        public string id;
        public string nameKey;
        public string descKey;
        public Rarity rarity = Rarity.R;
        public float ramCost = 2f;
        public float uploadTimeSec = 1f;
        public float cooldownSec = 5f;
        public float baseDamage = 50f;
        public float blackwallRisk;
        public QuickhackEffect effectType = QuickhackEffect.Damage;
        public int craftShardCost = 60;
        public int salvageShardValue = 15;
        public List<string> inBannerIds = new List<string>();

        public QuickhackSpec ToCoreSpec()
        {
            return new QuickhackSpec
            {
                QuickhackId = id,
                Effect = effectType,
                RamCost = ramCost,
                BaseUploadTimeSeconds = uploadTimeSec,
                CooldownSeconds = cooldownSec,
                Power = baseDamage > 0f ? baseDamage : 30f,
                DurationSeconds = effectType == QuickhackEffect.Hijack ? 8f : 6f,
                CorruptionCost = blackwallRisk * 100f,
                IsBlackwallDaemon = blackwallRisk >= 0.2f,
                CanCascade = effectType == QuickhackEffect.Damage && rarity == Rarity.SSR,
                MaxCascadeTargets = 3,
                CascadeEffectiveness = 0.65f
            };
        }
    }
}
