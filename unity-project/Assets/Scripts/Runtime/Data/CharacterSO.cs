using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;
using UnityEngine;

namespace Soulbreach.Runtime.Data
{
    [Serializable]
    public class PartnerSkillData
    {
        public string id;
        public string nameKey;
        public string descKey;
        public float cooldownSec;
        public string type;
        public float power;
    }

    [Serializable]
    public class CharacterRelationshipData
    {
        public string targetId;
        public string type;
        public int weight;
    }

    [CreateAssetMenu(fileName = "CharacterSO", menuName = "SOULBREACH/Data/Character")]
    public class CharacterSO : ScriptableObject
    {
        public string id;
        public string nameKey;
        public string roleKey;
        public string factionId;
        public string districtId;
        public string portraitFile;
        public Sprite portraitSprite;
        public string bioKey;
        public string secretKey;
        public string speechStyleKey;
        public string betrayalConditionKey;
        public PartnerSkillData partnerSkill = new PartnerSkillData();
        public List<CharacterRelationshipData> relationships = new List<CharacterRelationshipData>();
        public string personalArcId;
        public Rarity rarity = Rarity.SR;
        public List<string> inBannerIds = new List<string>();
    }
}
