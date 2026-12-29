using System;
using System.Collections.Generic;
using UnityEngine;

namespace Soulbreach.Runtime.Data
{
    [Serializable]
    public class LandmarkData
    {
        public string id;
        public string nameKey;
        public string descKey;
        public int elevationM;
    }

    [Serializable]
    public class EnemyArchetypeData
    {
        public string id;
        public string nameKey;
        public string descKey;
        public int threatTier;
        public string weakness;
    }

    [Serializable]
    public class SkywayRouteData
    {
        public string id;
        public string code;
        public string nameKey;
        public string descKey;
        public int startElevationM;
        public int endElevationM;
        public int speedLimitKmh;
    }

    [CreateAssetMenu(fileName = "DistrictSO", menuName = "SOULBREACH/Data/District")]
    public class DistrictSO : ScriptableObject
    {
        public string id;
        public string nameKey;
        public string summaryKey;
        public int elevationMinM;
        public int elevationMaxM;
        public string weather;
        public string weatherKey;
        public string accentHex;
        public string secondaryHex;
        public string keyArtFile;
        public Sprite keyArtSprite;
        public List<string> factions = new List<string>();
        public List<LandmarkData> landmarks = new List<LandmarkData>();
        public List<EnemyArchetypeData> enemyArchetypes = new List<EnemyArchetypeData>();
        public SkywayRouteData skywayRoute = new SkywayRouteData();

        public Color GetAccentColor()
        {
            Color color;
            if (!string.IsNullOrEmpty(accentHex) && ColorUtility.TryParseHtmlString(accentHex, out color))
            {
                return color;
            }
            return new Color(0.22f, 0.74f, 0.97f, 1f);
        }

        public Color GetSecondaryColor()
        {
            Color color;
            if (!string.IsNullOrEmpty(secondaryHex) && ColorUtility.TryParseHtmlString(secondaryHex, out color))
            {
                return color;
            }
            return new Color(0.96f, 0.82f, 0.54f, 1f);
        }
    }
}
