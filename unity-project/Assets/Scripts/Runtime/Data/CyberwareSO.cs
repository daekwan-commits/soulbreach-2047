using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;
using UnityEngine;

namespace Soulbreach.Runtime.Data
{
    [Serializable]
    public class CyberwareStatsData
    {
        public float hp;
        public float armor;
        public float ram;
        public float critRate;
        public float dpsBonus;
        public float timeDilation;
        public float blackwallResist;
    }

    [CreateAssetMenu(fileName = "CyberwareSO", menuName = "SOULBREACH/Data/Cyberware")]
    public class CyberwareSO : ScriptableObject
    {
        public string id;
        public string nameKey;
        public string descKey;
        public CyberwareSlot slot = CyberwareSlot.NeuralOs;
        public Rarity rarity = Rarity.R;
        public int craftShardCost = 60;
        public int salvageShardValue = 15;
        public CyberwareStatsData stats = new CyberwareStatsData();
        public List<string> inBannerIds = new List<string>();
    }
}
