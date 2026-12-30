#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json.Linq;
using Soulbreach.Core.Models;
using Soulbreach.Runtime.Audio;
using Soulbreach.Runtime.Combat;
using Soulbreach.Runtime.Data;
using Soulbreach.Runtime.Network;
using Soulbreach.Runtime.Player;
using Soulbreach.Runtime.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace Soulbreach.Editor
{
    public static class Halcyon9Bootstrapper
    {
        private const string ArtDir = "Assets/Art/Generated";
        private const string AudioDir = "Assets/Audio";
        private const string DataOutDir = "Assets/Data/Generated";
        private const string MatOutDir = "Assets/Materials/Generated";
        private const string PostProcessPath = DataOutDir + "/Halcyon9_PostProcess.asset";
        private const string ScenePath = "Assets/Scenes/Halcyon9_Main.unity";
        private const string StreamingDataDir = "Assets/StreamingAssets/Data";

        [MenuItem("SOULBREACH/1. Bootstrap Halcyon-9 Vertical Slice")]
        public static void BootstrapVerticalSlice()
        {
            EnsureFolders();
            ConfigureArtImporters();
            ConfigureAudioImporters();
            AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);

            NarrativeEventChannelSO eventChannel = CreateOrUpdateAsset<NarrativeEventChannelSO>(DataOutDir + "/Events/NarrativeEventChannel.asset");
            List<DistrictSO> districts = GenerateDistrictAssets();
            List<CharacterSO> characters = GenerateCharacterAssets();
            List<CyberwareSO> cyberware = GenerateCyberwareAssets();
            List<QuickhackSO> quickhacks = GenerateQuickhackAssets();

            MaterialSet mats = GenerateMaterials();
            VolumeProfile postProcessProfile = CreateOrUpdatePostProcessProfile();
            BuildMainScene(eventChannel, districts, characters, cyberware, quickhacks, mats, postProcessProfile);

            ConfigurePlayerSettings();
            RegisterSceneInBuildSettings(ScenePath);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();

            Debug.Log("[Halcyon9Bootstrapper] Vertical slice bootstrapped successfully: " + ScenePath);
        }

        private static void EnsureFolders()
        {
            string[] folders =
            {
                "Assets/Data/Generated",
                "Assets/Data/Generated/Districts",
                "Assets/Data/Generated/Characters",
                "Assets/Data/Generated/Cyberware",
                "Assets/Data/Generated/Quickhacks",
                "Assets/Data/Generated/Events",
                MatOutDir,
                "Assets/Scenes"
            };

            for (int i = 0; i < folders.Length; i++)
            {
                CreateFolderRecursive(folders[i]);
            }
        }

        private static void CreateFolderRecursive(string assetFolderPath)
        {
            if (AssetDatabase.IsValidFolder(assetFolderPath)) return;
            string parent = Path.GetDirectoryName(assetFolderPath).Replace("\\", "/");
            string name = Path.GetFileName(assetFolderPath);
            if (!AssetDatabase.IsValidFolder(parent))
            {
                CreateFolderRecursive(parent);
            }
            AssetDatabase.CreateFolder(parent, name);
        }

        private static void ConfigureArtImporters()
        {
            if (!Directory.Exists(ArtDir)) return;
            string[] files = Directory.GetFiles(ArtDir, "*.png");
            for (int i = 0; i < files.Length; i++)
            {
                string assetPath = files[i].Replace("\\", "/");
                string fn = Path.GetFileName(assetPath);
                TextureImporter importer = AssetImporter.GetAtPath(assetPath) as TextureImporter;
                if (importer == null) continue;

                bool dirty = false;
                if (fn.StartsWith("npc_", StringComparison.Ordinal) || fn.StartsWith("keyart_", StringComparison.Ordinal))
                {
                    if (importer.textureType != TextureImporterType.Sprite)
                    {
                        importer.textureType = TextureImporterType.Sprite;
                        importer.spriteImportMode = SpriteImportMode.Single;
                        dirty = true;
                    }
                    if (importer.maxTextureSize != 1024)
                    {
                        importer.maxTextureSize = 1024;
                        dirty = true;
                    }
                }
                else if (fn.Contains("billboard_holo_pack"))
                {
                    if (importer.textureType != TextureImporterType.Default)
                    {
                        importer.textureType = TextureImporterType.Default;
                        dirty = true;
                    }
                    if (importer.wrapMode != TextureWrapMode.Clamp)
                    {
                        importer.wrapMode = TextureWrapMode.Clamp;
                        dirty = true;
                    }
                    if (importer.maxTextureSize != 2048)
                    {
                        importer.maxTextureSize = 2048;
                        dirty = true;
                    }
                }

                if (dirty)
                {
                    importer.SaveAndReimport();
                }
            }
        }

        private static void ConfigureAudioImporters()
        {
            if (!Directory.Exists(AudioDir)) return;
            string[] files = Directory.GetFiles(AudioDir, "*.wav");
            for (int i = 0; i < files.Length; i++)
            {
                string assetPath = files[i].Replace("\\", "/");
                string fn = Path.GetFileName(assetPath).ToLowerInvariant();
                AudioImporter importer = AssetImporter.GetAtPath(assetPath) as AudioImporter;
                if (importer == null) continue;

                bool isBgm = fn.StartsWith("bgm_", StringComparison.Ordinal);
                bool isLoop = isBgm || fn.Contains("_loop") || fn.Contains("_hum");
                bool targetForceToMono = !isBgm;
                AudioCompressionFormat targetFormat = (isBgm || isLoop)
                    ? AudioCompressionFormat.Vorbis
                    : AudioCompressionFormat.ADPCM;
                AudioClipLoadType targetLoadType = isBgm
                    ? AudioClipLoadType.Streaming
                    : (isLoop ? AudioClipLoadType.CompressedInMemory : AudioClipLoadType.DecompressOnLoad);
                float targetQuality = isBgm ? 0.70f : 0.65f;

                AudioImporterSampleSettings settings = importer.defaultSampleSettings;
                bool dirty = false;

                if (importer.forceToMono != targetForceToMono)
                {
                    importer.forceToMono = targetForceToMono;
                    dirty = true;
                }
                if (settings.compressionFormat != targetFormat)
                {
                    settings.compressionFormat = targetFormat;
                    dirty = true;
                }
                if (settings.loadType != targetLoadType)
                {
                    settings.loadType = targetLoadType;
                    dirty = true;
                }
                if (settings.sampleRateSetting != AudioSampleRateSetting.PreserveSampleRate)
                {
                    settings.sampleRateSetting = AudioSampleRateSetting.PreserveSampleRate;
                    dirty = true;
                }
                if (targetFormat == AudioCompressionFormat.Vorbis && Mathf.Abs(settings.quality - targetQuality) > 0.01f)
                {
                    settings.quality = targetQuality;
                    dirty = true;
                }

                if (dirty)
                {
                    importer.defaultSampleSettings = settings;
                    importer.SaveAndReimport();
                }
            }
        }

        private static T CreateOrUpdateAsset<T>(string path) where T : ScriptableObject
        {
            T existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing != null) return existing;
            T instance = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(instance, path);
            return instance;
        }

        private static List<DistrictSO> GenerateDistrictAssets()
        {
            List<DistrictSO> list = new List<DistrictSO>();
            string jsonPath = Path.Combine(StreamingDataDir, "districts.json");
            if (!File.Exists(jsonPath)) return list;

            JArray arr = JArray.Parse(File.ReadAllText(jsonPath));
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                string id = jo.Value<string>("id");
                DistrictSO so = CreateOrUpdateAsset<DistrictSO>(DataOutDir + "/Districts/" + id + ".asset");
                so.id = id;
                so.nameKey = jo.Value<string>("nameKey");
                so.summaryKey = jo.Value<string>("summaryKey");
                JObject elev = jo["elevationRangeM"] as JObject;
                if (elev != null)
                {
                    so.elevationMinM = elev.Value<int?>("min") ?? 0;
                    so.elevationMaxM = elev.Value<int?>("max") ?? 0;
                }
                so.weather = jo.Value<string>("weather");
                so.weatherKey = jo.Value<string>("weatherKey");
                so.accentHex = jo.Value<string>("accentHex");
                so.secondaryHex = jo.Value<string>("secondaryHex");
                so.keyArtFile = jo.Value<string>("keyArtFile");
                if (!string.IsNullOrEmpty(so.keyArtFile))
                {
                    so.keyArtSprite = AssetDatabase.LoadAssetAtPath<Sprite>(ArtDir + "/" + so.keyArtFile);
                }

                so.factions.Clear();
                ReadStringList(jo["factions"] as JArray, so.factions);

                so.landmarks.Clear();
                JArray lms = jo["landmarks"] as JArray;
                if (lms != null)
                {
                    for (int j = 0; j < lms.Count; j++)
                    {
                        JObject lm = lms[j] as JObject;
                        if (lm == null) continue;
                        so.landmarks.Add(new LandmarkData
                        {
                            id = lm.Value<string>("id"),
                            nameKey = lm.Value<string>("nameKey"),
                            descKey = lm.Value<string>("descKey"),
                            elevationM = lm.Value<int?>("elevationM") ?? 0
                        });
                    }
                }

                so.enemyArchetypes.Clear();
                JArray ens = jo["enemyArchetypes"] as JArray;
                if (ens != null)
                {
                    for (int j = 0; j < ens.Count; j++)
                    {
                        JObject en = ens[j] as JObject;
                        if (en == null) continue;
                        so.enemyArchetypes.Add(new EnemyArchetypeData
                        {
                            id = en.Value<string>("id"),
                            nameKey = en.Value<string>("nameKey"),
                            descKey = en.Value<string>("descKey"),
                            threatTier = en.Value<int?>("threatTier") ?? 1,
                            weakness = en.Value<string>("weakness")
                        });
                    }
                }

                JObject sw = jo["skywayRoute"] as JObject;
                if (sw != null)
                {
                    so.skywayRoute = new SkywayRouteData
                    {
                        id = sw.Value<string>("id"),
                        code = sw.Value<string>("code"),
                        nameKey = sw.Value<string>("nameKey"),
                        descKey = sw.Value<string>("descKey"),
                        startElevationM = sw.Value<int?>("startElevationM") ?? 0,
                        endElevationM = sw.Value<int?>("endElevationM") ?? 0,
                        speedLimitKmh = sw.Value<int?>("speedLimitKmh") ?? 240
                    };
                }

                EditorUtility.SetDirty(so);
                list.Add(so);
            }
            return list;
        }

        private static List<CharacterSO> GenerateCharacterAssets()
        {
            List<CharacterSO> list = new List<CharacterSO>();
            string jsonPath = Path.Combine(StreamingDataDir, "characters.json");
            if (!File.Exists(jsonPath)) return list;

            JArray arr = JArray.Parse(File.ReadAllText(jsonPath));
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                string id = jo.Value<string>("id");
                CharacterSO so = CreateOrUpdateAsset<CharacterSO>(DataOutDir + "/Characters/" + id + ".asset");
                so.id = id;
                so.nameKey = jo.Value<string>("nameKey");
                so.roleKey = jo.Value<string>("roleKey");
                so.factionId = jo.Value<string>("factionId");
                so.districtId = jo.Value<string>("districtId");
                so.portraitFile = jo.Value<string>("portraitFile");
                if (!string.IsNullOrEmpty(so.portraitFile))
                {
                    so.portraitSprite = AssetDatabase.LoadAssetAtPath<Sprite>(ArtDir + "/" + so.portraitFile);
                }
                so.bioKey = jo.Value<string>("bioKey");
                so.secretKey = jo.Value<string>("secretKey");
                so.speechStyleKey = jo.Value<string>("speechStyleKey");
                so.betrayalConditionKey = jo.Value<string>("betrayalConditionKey");
                so.personalArcId = jo.Value<string>("personalArcId");
                so.rarity = SoulbreachParseHelpers.ParseRarity(jo.Value<string>("rarity"));

                JObject ps = jo["partnerSkill"] as JObject;
                if (ps != null)
                {
                    so.partnerSkill = new PartnerSkillData
                    {
                        id = ps.Value<string>("id"),
                        nameKey = ps.Value<string>("nameKey"),
                        descKey = ps.Value<string>("descKey"),
                        cooldownSec = ps.Value<float?>("cooldownSec") ?? 15f,
                        type = ps.Value<string>("type"),
                        power = ps.Value<float?>("power") ?? 30f
                    };
                }

                so.relationships.Clear();
                JArray rels = jo["relationships"] as JArray;
                if (rels != null)
                {
                    for (int j = 0; j < rels.Count; j++)
                    {
                        JObject r = rels[j] as JObject;
                        if (r == null) continue;
                        so.relationships.Add(new CharacterRelationshipData
                        {
                            targetId = r.Value<string>("targetId"),
                            type = r.Value<string>("type"),
                            weight = r.Value<int?>("weight") ?? 0
                        });
                    }
                }

                so.inBannerIds.Clear();
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);

                EditorUtility.SetDirty(so);
                list.Add(so);
            }
            return list;
        }

        private static List<CyberwareSO> GenerateCyberwareAssets()
        {
            List<CyberwareSO> list = new List<CyberwareSO>();
            string jsonPath = Path.Combine(StreamingDataDir, "cyberware.json");
            if (!File.Exists(jsonPath)) return list;

            JArray arr = JArray.Parse(File.ReadAllText(jsonPath));
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                string id = jo.Value<string>("id");
                CyberwareSO so = CreateOrUpdateAsset<CyberwareSO>(DataOutDir + "/Cyberware/" + id + ".asset");
                so.id = id;
                so.nameKey = jo.Value<string>("nameKey");
                so.descKey = jo.Value<string>("descKey");
                so.slot = SoulbreachParseHelpers.ParseCyberwareSlot(jo.Value<string>("slot"));
                so.rarity = SoulbreachParseHelpers.ParseRarity(jo.Value<string>("rarity"));
                so.craftShardCost = jo.Value<int?>("craftShardCost") ?? 60;
                so.salvageShardValue = jo.Value<int?>("salvageShardValue") ?? 15;
                JObject st = jo["stats"] as JObject;
                if (st != null)
                {
                    so.stats = new CyberwareStatsData
                    {
                        hp = st.Value<float?>("hp") ?? 0f,
                        armor = st.Value<float?>("armor") ?? 0f,
                        ram = st.Value<float?>("ram") ?? 0f,
                        critRate = st.Value<float?>("critRate") ?? 0f,
                        dpsBonus = st.Value<float?>("dpsBonus") ?? 0f,
                        timeDilation = st.Value<float?>("timeDilation") ?? 0f,
                        blackwallResist = st.Value<float?>("blackwallResist") ?? 0f
                    };
                }
                so.inBannerIds.Clear();
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);

                EditorUtility.SetDirty(so);
                list.Add(so);
            }
            return list;
        }

        private static List<QuickhackSO> GenerateQuickhackAssets()
        {
            List<QuickhackSO> list = new List<QuickhackSO>();
            string jsonPath = Path.Combine(StreamingDataDir, "quickhacks.json");
            if (!File.Exists(jsonPath)) return list;

            JArray arr = JArray.Parse(File.ReadAllText(jsonPath));
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                string id = jo.Value<string>("id");
                QuickhackSO so = CreateOrUpdateAsset<QuickhackSO>(DataOutDir + "/Quickhacks/" + id + ".asset");
                so.id = id;
                so.nameKey = jo.Value<string>("nameKey");
                so.descKey = jo.Value<string>("descKey");
                so.rarity = SoulbreachParseHelpers.ParseRarity(jo.Value<string>("rarity"));
                so.ramCost = jo.Value<float?>("ramCost") ?? 2f;
                so.uploadTimeSec = jo.Value<float?>("uploadTimeSec") ?? 1f;
                so.cooldownSec = jo.Value<float?>("cooldownSec") ?? 6f;
                so.baseDamage = jo.Value<float?>("baseDamage") ?? 40f;
                so.blackwallRisk = jo.Value<float?>("blackwallRisk") ?? 0f;
                so.effectType = SoulbreachParseHelpers.ParseQuickhackEffect(jo.Value<string>("effectType"));
                so.craftShardCost = jo.Value<int?>("craftShardCost") ?? 60;
                so.salvageShardValue = jo.Value<int?>("salvageShardValue") ?? 15;
                so.inBannerIds.Clear();
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);

                EditorUtility.SetDirty(so);
                list.Add(so);
            }
            return list;
        }

        private class MaterialSet
        {
            public Material wetAsphalt;
            public Material platinum;
            public Material darkConcrete;
            public Material darkMetal;
            public Material cableMat;
            public Material floodedWater;
            public Material holoCyan;
            public Material holoCrimson;
            public Material windowCyan;
            public Material neonAmber;
            public Material neonMagenta;
            public Material glassBridge;
            public Material lightShaft;
            public Material playerMat;
            public Material bikeMat;
            public Material enemyMat;
            public Material[] billboards = new Material[4];
            public Material skyKeyart;
            public Material underKeyart;
            public Material deadKeyart;
        }

        private static Material CreateOrUpdateMat(string fileName, string shaderName, Color baseColor)
        {
            string path = MatOutDir + "/" + fileName;
            Material mat = AssetDatabase.LoadAssetAtPath<Material>(path);
            Shader sh = Shader.Find(shaderName);
            if (sh == null) sh = Shader.Find("Universal Render Pipeline/Lit");
            if (sh == null) sh = Shader.Find("Standard");

            if (mat == null)
            {
                mat = new Material(sh);
                AssetDatabase.CreateAsset(mat, path);
            }
            else if (mat.shader != sh)
            {
                mat.shader = sh;
            }

            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", baseColor);
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", baseColor);
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static MaterialSet GenerateMaterials()
        {
            MaterialSet ms = new MaterialSet();
            ms.wetAsphalt = CreateOrUpdateMat("Mat_WetAsphalt.mat", "Soulbreach/URP_WetAsphalt", new Color(0.06f, 0.08f, 0.12f, 1f));
            ms.platinum = CreateOrUpdateMat("Mat_PlatinumTower.mat", "Universal Render Pipeline/Lit", new Color(0.76f, 0.84f, 0.92f, 1f));
            if (ms.platinum.HasProperty("_Smoothness")) ms.platinum.SetFloat("_Smoothness", 0.78f);

            ms.darkConcrete = CreateOrUpdateMat("Mat_DarkConcrete.mat", "Universal Render Pipeline/Lit", new Color(0.14f, 0.16f, 0.21f, 1f));
            ms.darkMetal = CreateOrUpdateMat("Mat_DarkMetal.mat", "Universal Render Pipeline/Lit", new Color(0.10f, 0.13f, 0.18f, 1f));
            if (ms.darkMetal.HasProperty("_Smoothness")) ms.darkMetal.SetFloat("_Smoothness", 0.68f);
            if (ms.darkMetal.HasProperty("_Metallic")) ms.darkMetal.SetFloat("_Metallic", 0.72f);

            ms.cableMat = CreateOrUpdateMat("Mat_Cable.mat", "Universal Render Pipeline/Lit", new Color(0.05f, 0.05f, 0.07f, 1f));
            if (ms.cableMat.HasProperty("_Smoothness")) ms.cableMat.SetFloat("_Smoothness", 0.22f);

            ms.floodedWater = CreateOrUpdateMat("Mat_FloodedWater.mat", "Soulbreach/URP_WetAsphalt", new Color(0.03f, 0.05f, 0.09f, 1f));
            if (ms.floodedWater.HasProperty("_NeonTintA")) ms.floodedWater.SetColor("_NeonTintA", new Color(0.66f, 0.33f, 0.97f, 1f));
            if (ms.floodedWater.HasProperty("_NeonTintB")) ms.floodedWater.SetColor("_NeonTintB", new Color(0.08f, 0.72f, 0.65f, 1f));

            ms.holoCyan = CreateOrUpdateMat("Mat_Holo_Cyan.mat", "Soulbreach/URP_HologramScan", new Color(0.22f, 0.74f, 0.97f, 0.75f));
            ms.holoCrimson = CreateOrUpdateMat("Mat_Holo_Crimson.mat", "Soulbreach/URP_HologramScan", new Color(0.95f, 0.16f, 0.28f, 0.88f));
            if (ms.holoCrimson.HasProperty("_RimColor")) ms.holoCrimson.SetColor("_RimColor", new Color(1f, 0.4f, 0.55f, 1f));

            ms.windowCyan = CreateOrUpdateMat("Mat_WindowStrip_Cyan.mat", "Soulbreach/URP_NeonSign", new Color(0.55f, 0.90f, 1f, 1f));
            if (ms.windowCyan.HasProperty("_EmissionColor")) ms.windowCyan.SetColor("_EmissionColor", new Color(0.42f, 0.88f, 1f, 1f));
            if (ms.windowCyan.HasProperty("_EmissionStrength")) ms.windowCyan.SetFloat("_EmissionStrength", 2.2f);
            if (ms.windowCyan.HasProperty("_GlitchStrength")) ms.windowCyan.SetFloat("_GlitchStrength", 0.001f);

            ms.neonAmber = CreateOrUpdateMat("Mat_Neon_Amber.mat", "Soulbreach/URP_NeonSign", new Color(1f, 0.72f, 0.22f, 1f));
            if (ms.neonAmber.HasProperty("_EmissionColor")) ms.neonAmber.SetColor("_EmissionColor", new Color(1f, 0.64f, 0.18f, 1f));
            if (ms.neonAmber.HasProperty("_EmissionStrength")) ms.neonAmber.SetFloat("_EmissionStrength", 2.6f);

            ms.neonMagenta = CreateOrUpdateMat("Mat_Neon_Magenta.mat", "Soulbreach/URP_NeonSign", new Color(1f, 0.20f, 0.58f, 1f));
            if (ms.neonMagenta.HasProperty("_EmissionColor")) ms.neonMagenta.SetColor("_EmissionColor", new Color(1f, 0.24f, 0.64f, 1f));
            if (ms.neonMagenta.HasProperty("_EmissionStrength")) ms.neonMagenta.SetFloat("_EmissionStrength", 2.5f);

            ms.glassBridge = CreateOrUpdateMat("Mat_GlassBridge.mat", "Soulbreach/URP_HologramScan", new Color(0.60f, 0.88f, 1f, 0.35f));
            if (ms.glassBridge.HasProperty("_RimColor")) ms.glassBridge.SetColor("_RimColor", new Color(0.75f, 0.95f, 1f, 1f));
            if (ms.glassBridge.HasProperty("_Alpha")) ms.glassBridge.SetFloat("_Alpha", 0.34f);
            if (ms.glassBridge.HasProperty("_GlitchAmplitude")) ms.glassBridge.SetFloat("_GlitchAmplitude", 0f);
            if (ms.glassBridge.HasProperty("_ScanlineDensity")) ms.glassBridge.SetFloat("_ScanlineDensity", 12f);

            ms.lightShaft = CreateOrUpdateMat("Mat_LightShaft.mat", "Soulbreach/URP_HologramScan", new Color(0.50f, 0.86f, 1f, 0.18f));
            if (ms.lightShaft.HasProperty("_RimColor")) ms.lightShaft.SetColor("_RimColor", new Color(0.70f, 0.92f, 1f, 1f));
            if (ms.lightShaft.HasProperty("_RimPower")) ms.lightShaft.SetFloat("_RimPower", 1.3f);
            if (ms.lightShaft.HasProperty("_Alpha")) ms.lightShaft.SetFloat("_Alpha", 0.16f);
            if (ms.lightShaft.HasProperty("_GlitchAmplitude")) ms.lightShaft.SetFloat("_GlitchAmplitude", 0f);

            ms.playerMat = CreateOrUpdateMat("Mat_Player.mat", "Universal Render Pipeline/Lit", new Color(0.13f, 0.83f, 0.93f, 1f));
            ms.bikeMat = CreateOrUpdateMat("Mat_Hoverbike.mat", "Universal Render Pipeline/Lit", new Color(0.96f, 0.25f, 0.37f, 1f));
            ms.enemyMat = CreateOrUpdateMat("Mat_EnemyDrone.mat", "Universal Render Pipeline/Lit", new Color(0.98f, 0.52f, 0.18f, 1f));

            Texture2D atlas = AssetDatabase.LoadAssetAtPath<Texture2D>(ArtDir + "/billboard_holo_pack.png");
            Vector2[] offsets =
            {
                new Vector2(0f, 0.5f),
                new Vector2(0.5f, 0.5f),
                new Vector2(0f, 0f),
                new Vector2(0.5f, 0f)
            };
            for (int q = 0; q < 4; q++)
            {
                Material bm = CreateOrUpdateMat("Mat_Billboard_Q" + q + ".mat", "Soulbreach/URP_NeonSign", Color.white);
                if (atlas != null && bm.HasProperty("_BaseMap"))
                {
                    bm.SetTexture("_BaseMap", atlas);
                    bm.SetTextureScale("_BaseMap", new Vector2(0.5f, 0.5f));
                    bm.SetTextureOffset("_BaseMap", offsets[q]);
                }
                EditorUtility.SetDirty(bm);
                ms.billboards[q] = bm;
            }

            ms.skyKeyart = BuildKeyartMat("Mat_Keyart_sky_spire.mat", "keyart_sky_spire.png");
            ms.underKeyart = BuildKeyartMat("Mat_Keyart_undermarket.mat", "keyart_undermarket.png");
            ms.deadKeyart = BuildKeyartMat("Mat_Keyart_dead_tide.mat", "keyart_dead_tide.png");
            return ms;
        }

        private static Material BuildKeyartMat(string matName, string pngName)
        {
            Material mat = CreateOrUpdateMat(matName, "Universal Render Pipeline/Unlit", Color.white);
            Texture2D tex = AssetDatabase.LoadAssetAtPath<Texture2D>(ArtDir + "/" + pngName);
            if (tex != null && mat.HasProperty("_BaseMap"))
            {
                mat.SetTexture("_BaseMap", tex);
            }
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static VolumeProfile CreateOrUpdatePostProcessProfile()
        {
            VolumeProfile profile = AssetDatabase.LoadAssetAtPath<VolumeProfile>(PostProcessPath);
            if (profile == null)
            {
                profile = ScriptableObject.CreateInstance<VolumeProfile>();
                AssetDatabase.CreateAsset(profile, PostProcessPath);
            }

            Bloom bloom = EnsureVolumeComponent<Bloom>(profile);
            bloom.active = true;
            bloom.threshold.Override(0.95f);
            bloom.intensity.Override(0.65f);
            bloom.scatter.Override(0.68f);

            Tonemapping tonemapping = EnsureVolumeComponent<Tonemapping>(profile);
            tonemapping.active = true;
            tonemapping.mode.Override(TonemappingMode.ACES);

            Vignette vignette = EnsureVolumeComponent<Vignette>(profile);
            vignette.active = true;
            vignette.intensity.Override(0.28f);
            vignette.smoothness.Override(0.45f);
            vignette.color.Override(new Color(0.02f, 0.03f, 0.08f, 1f));

            ChromaticAberration chroma = EnsureVolumeComponent<ChromaticAberration>(profile);
            chroma.active = true;
            chroma.intensity.Override(0.12f);

            EditorUtility.SetDirty(profile);
            return profile;
        }

        private static T EnsureVolumeComponent<T>(VolumeProfile profile) where T : VolumeComponent
        {
            T comp;
            if (!profile.TryGet(out comp) || comp == null)
            {
                comp = profile.Add<T>(true);
            }
            if (!AssetDatabase.Contains(comp))
            {
                AssetDatabase.AddObjectToAsset(comp, profile);
            }
            EditorUtility.SetDirty(comp);
            return comp;
        }

        private static void BuildMainScene(
            NarrativeEventChannelSO eventChannel,
            List<DistrictSO> districts,
            List<CharacterSO> characters,
            List<CyberwareSO> cyberware,
            List<QuickhackSO> quickhacks,
            MaterialSet mats,
            VolumeProfile postProcessProfile)
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Lighting & Atmospheric Fog
            GameObject lightGo = new GameObject("Directional Light");
            Light light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional;
            light.color = new Color(0.84f, 0.90f, 1f);
            light.intensity = 1.25f;
            lightGo.transform.rotation = Quaternion.Euler(46f, -32f, 0f);
            RenderSettings.fog = true;
            RenderSettings.fogColor = new Color(0.04f, 0.06f, 0.12f);
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.0045f;
            RenderSettings.ambientLight = new Color(0.18f, 0.22f, 0.34f);

            // Global URP Post-Processing Volume (Bloom, ACES Tonemapping, Vignette, ChromaticAberration)
            GameObject ppGo = new GameObject("Global_PostProcessVolume");
            Volume volume = ppGo.AddComponent<Volume>();
            volume.isGlobal = true;
            volume.priority = 1f;
            volume.sharedProfile = postProcessProfile;

            // Spawns
            Transform spawnSky = CreateEmpty("Spawn_SkySpire", new Vector3(0f, 222f, -6f)).transform;
            Transform spawnUnder = CreateEmpty("Spawn_Undermarket", new Vector3(0f, 1.5f, -6f)).transform;
            Transform spawnDead = CreateEmpty("Spawn_DeadTide", new Vector3(0f, -38f, -6f)).transform;

            // --- District 1: sky_spire (Y = +220m) ---
            BuildDistrictSkySpire(mats);

            // --- District 2: undermarket (Y = 0m) ---
            Transform[] skywayWps = BuildDistrictUndermarket(mats);

            // --- District 3: dead_tide (Y = -40m) ---
            BuildDistrictDeadTide(mats);

            // --- Core Managers ---
            GameObject managers = CreateEmpty("GameSystems", Vector3.zero);
            MasterDataLoader loader = managers.AddComponent<MasterDataLoader>();
            loader.SetEventChannel(eventChannel);
            loader.SetPreloadedAssets(districts, characters, cyberware, quickhacks);

            LiveOpsClient liveOps = managers.AddComponent<LiveOpsClient>();
            liveOps.SetEventChannel(eventChannel);

            // --- Audio Manager (DistrictAudioController + 12 auto-loaded WAV clips) ---
            GameObject audioGo = new GameObject("AudioManager");
            audioGo.transform.SetParent(managers.transform, false);
            DistrictAudioController audioCtrl = audioGo.AddComponent<DistrictAudioController>();
            audioCtrl.SetReferences(eventChannel);
            audioCtrl.AssignClips(
                LoadClip("bgm_sky_spire.wav"),
                LoadClip("bgm_undermarket.wav"),
                LoadClip("bgm_dead_tide.wav"),
                LoadClip("sfx_rain_loop.wav"),
                LoadClip("sfx_hoverbike_hum.wav"),
                LoadClip("sfx_gun_smart.wav"),
                LoadClip("sfx_katana_slash.wav"),
                LoadClip("sfx_quickhack_upload.wav"),
                LoadClip("sfx_sandevistan_shift.wav"),
                LoadClip("sfx_holocomms_ping.wav"),
                LoadClip("sfx_gacha_ssr_fanfare.wav"),
                LoadClip("sfx_ui_click.wav"));
            EditorUtility.SetDirty(audioCtrl);

            // --- Player Rig ---
            GameObject player = CreatePrimitive("Player_Runner", PrimitiveType.Capsule, null, spawnUnder.position, new Vector3(0.9f, 1f, 0.9f), mats.playerMat, false);
            CharacterController cc = player.AddComponent<CharacterController>();
            cc.height = 1.9f;
            cc.radius = 0.45f;
            PortraitTouchController touch = player.AddComponent<PortraitTouchController>();
            CombatController combat = player.AddComponent<CombatController>();
            QuickhackScannerController scanner = player.AddComponent<QuickhackScannerController>();

            GameObject camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            Camera cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.03f, 0.05f, 0.10f);
            UniversalAdditionalCameraData camData = camGo.GetComponent<UniversalAdditionalCameraData>();
            if (camData == null) camData = camGo.AddComponent<UniversalAdditionalCameraData>();
            camData.renderPostProcessing = true;
            camGo.AddComponent<AudioListener>();
            CameraRigController camRig = camGo.AddComponent<CameraRigController>();
            camRig.SetTarget(player.transform);

            touch.SetReferences(cam, eventChannel, new[] { spawnSky, spawnUnder, spawnDead });
            combat.SetReferences(touch, camRig, eventChannel);
            scanner.SetReferences(combat, eventChannel);

            // --- Hoverbike Rig ---
            GameObject bike = CreatePrimitive("Hoverbike_Valkyrie", PrimitiveType.Cube, null, new Vector3(3.2f, 1.4f, -4f), new Vector3(1.1f, 0.7f, 2.8f), mats.bikeMat, true);
            HoverbikeController bikeCtrl = bike.AddComponent<HoverbikeController>();
            bikeCtrl.Configure(touch, skywayWps);

            // --- 8 NPC Holo-Comms Kiosks ---
            GameObject npcRoot = CreateEmpty("NPC_HoloKiosks", Vector3.zero);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcSeraKang, CanonicalIds.DistrictSkySpire, new Vector3(-5f, 221.2f, 4f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcCaptainReyes, CanonicalIds.DistrictSkySpire, new Vector3(6f, 221.2f, 5f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcDocVoss, CanonicalIds.DistrictUndermarket, new Vector3(-5.5f, 1.2f, 3f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcLyraChen, CanonicalIds.DistrictUndermarket, new Vector3(5.5f, 1.2f, 6f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcBossJin, CanonicalIds.DistrictUndermarket, new Vector3(-6f, 1.2f, 14f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcMamaSolis, CanonicalIds.DistrictUndermarket, new Vector3(6f, 1.2f, 16f), eventChannel, mats.holoCyan);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcZeroMori, CanonicalIds.DistrictDeadTide, new Vector3(-5f, -38.8f, 5f), eventChannel, mats.holoCrimson);
            SpawnNpcKiosk(npcRoot.transform, CanonicalIds.NpcDetectiveHan, CanonicalIds.DistrictDeadTide, new Vector3(5f, -38.8f, 6f), eventChannel, mats.holoCyan);

            // --- 6 Enemy Patrol Drones (2 per district) ---
            GameObject enemyRoot = CreateEmpty("Enemy_PatrolDrones", Vector3.zero);
            SpawnEnemy(enemyRoot.transform, "en_watch_drone_1", new Vector3(-4f, 221.8f, 10f), 160f, 30f, mats.enemyMat);
            SpawnEnemy(enemyRoot.transform, "en_aegis_enforcer_1", new Vector3(5f, 221.8f, 12f), 220f, 45f, mats.enemyMat);
            SpawnEnemy(enemyRoot.transform, "en_tiger_bladerunner_1", new Vector3(-3f, 1.8f, 9f), 180f, 25f, mats.enemyMat);
            SpawnEnemy(enemyRoot.transform, "en_rogue_riot_mech_1", new Vector3(4f, 1.8f, 13f), 260f, 50f, mats.enemyMat);
            SpawnEnemy(enemyRoot.transform, "en_blackwall_cultist_1", new Vector3(-4f, -38.2f, 12f), 190f, 25f, mats.enemyMat);
            SpawnEnemy(enemyRoot.transform, "en_nyx_phantom_echo_1", new Vector3(4f, -38.2f, 15f), 280f, 40f, mats.enemyMat);

            // --- EventSystem (Input System UI) ---
            GameObject esGo = new GameObject("EventSystem");
            esGo.AddComponent<EventSystem>();
            esGo.AddComponent<InputSystemUIInputModule>();

            // --- SafeArea 9:16 Portrait Canvas ---
            BuildPortraitCanvas(touch, camRig, bikeCtrl, combat, scanner, eventChannel);

            EditorSceneManager.SaveScene(scene, ScenePath);
        }

        private static void BuildDistrictSkySpire(MaterialSet mats)
        {
            GameObject skyRoot = CreateEmpty("District_SkySpire", new Vector3(0f, 220f, 0f));
            CreatePrimitive("Sky_Deck", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, -0.5f, 0f), new Vector3(48f, 1f, 48f), mats.platinum);
            CreatePrimitive("Sky_Deck_Trim_N", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 0.1f, 23.6f), new Vector3(48f, 0.25f, 0.45f), mats.windowCyan, false);
            CreatePrimitive("Sky_Deck_Trim_S", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 0.1f, -23.6f), new Vector3(48f, 0.25f, 0.45f), mats.windowCyan, false);

            // Multi-ring orbital elevator core with glowing energy bands
            CreatePrimitive("Orbital_Tether", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 65f, 14f), new Vector3(4f, 90f, 4f), mats.platinum);
            CreatePrimitive("Orbital_EnergyCore", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 42f, 14f), new Vector3(4.9f, 38f, 4.9f), mats.glassBridge, false);
            CreatePrimitive("Orbital_Ring_Low", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 14f, 14f), new Vector3(18f, 0.6f, 18f), mats.holoCyan, false);
            CreatePrimitive("Orbital_Ring_Mid", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 36f, 14f), new Vector3(22f, 0.6f, 22f), mats.holoCyan, false);
            CreatePrimitive("Orbital_Ring_High", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 58f, 14f), new Vector3(16f, 0.5f, 16f), mats.windowCyan, false);
            CreatePrimitive("Orbital_Ring_Top", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 78f, 14f), new Vector3(12f, 0.45f, 12f), mats.holoCyan, false);

            // Terraced platinum skyscrapers with lit window strips
            CreatePrimitive("Spire_Tower_L", PrimitiveType.Cube, skyRoot.transform, new Vector3(-18f, 28f, 12f), new Vector3(10f, 56f, 10f), mats.platinum);
            CreatePrimitive("Spire_Tower_L_Tier2", PrimitiveType.Cube, skyRoot.transform, new Vector3(-19.5f, 48f, 12f), new Vector3(6.5f, 30f, 7.5f), mats.platinum);
            CreatePrimitive("Spire_Tower_L_Tier3", PrimitiveType.Cube, skyRoot.transform, new Vector3(-20f, 67f, 12f), new Vector3(3.4f, 18f, 4.2f), mats.darkMetal);
            CreatePrimitive("Spire_Tower_R", PrimitiveType.Cube, skyRoot.transform, new Vector3(18f, 34f, 12f), new Vector3(10f, 68f, 10f), mats.platinum);
            CreatePrimitive("Spire_Tower_R_Tier2", PrimitiveType.Cube, skyRoot.transform, new Vector3(19.5f, 58f, 12f), new Vector3(6.8f, 32f, 7.2f), mats.platinum);
            CreatePrimitive("Spire_Tower_R_Tier3", PrimitiveType.Cube, skyRoot.transform, new Vector3(20f, 77f, 12f), new Vector3(3.2f, 20f, 4.0f), mats.darkMetal);
            CreatePrimitive("Spire_Tower_Back_L", PrimitiveType.Cube, skyRoot.transform, new Vector3(-24f, 22f, -6f), new Vector3(9f, 44f, 10f), mats.platinum);
            CreatePrimitive("Spire_Tower_Back_R", PrimitiveType.Cube, skyRoot.transform, new Vector3(24f, 25f, -6f), new Vector3(9f, 50f, 10f), mats.platinum);

            for (int w = 0; w < 6; w++)
            {
                float wy = 8f + w * 8.5f;
                CreatePrimitive("Spire_WinL_" + w, PrimitiveType.Cube, skyRoot.transform, new Vector3(-12.9f, wy, 12f), new Vector3(0.18f, 0.7f, 8.6f), mats.windowCyan, false);
                CreatePrimitive("Spire_WinR_" + w, PrimitiveType.Cube, skyRoot.transform, new Vector3(12.9f, wy + 2f, 12f), new Vector3(0.18f, 0.7f, 8.6f), mats.windowCyan, false);
            }

            // Elevated glass skybridges connecting the terraced towers
            CreatePrimitive("Skybridge_Low_Deck", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 18f, 10f), new Vector3(26f, 0.35f, 4.2f), mats.glassBridge, false);
            CreatePrimitive("Skybridge_Low_RailN", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 18.8f, 12.0f), new Vector3(26f, 0.9f, 0.16f), mats.windowCyan, false);
            CreatePrimitive("Skybridge_Low_RailS", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 18.8f, 8.0f), new Vector3(26f, 0.9f, 0.16f), mats.windowCyan, false);
            CreatePrimitive("Skybridge_High_Deck", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 34f, 10f), new Vector3(26f, 0.35f, 3.6f), mats.glassBridge, false);
            CreatePrimitive("Skybridge_High_RailN", PrimitiveType.Cube, skyRoot.transform, new Vector3(0f, 34.7f, 11.7f), new Vector3(26f, 0.7f, 0.14f), mats.holoCyan, false);

            // Volumetric vertical light shafts
            CreatePrimitive("Sky_LightShaft_L", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(-9f, 42f, 14f), new Vector3(1.6f, 46f, 1.6f), mats.lightShaft, false);
            CreatePrimitive("Sky_LightShaft_R", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(9f, 42f, 14f), new Vector3(1.6f, 46f, 1.6f), mats.lightShaft, false);
            CreatePrimitive("Sky_LightShaft_C", PrimitiveType.Cylinder, skyRoot.transform, new Vector3(0f, 52f, 22f), new Vector3(3.2f, 56f, 3.2f), mats.lightShaft, false);

            CreatePointLight("Sky_OrbitalLight", skyRoot.transform, new Vector3(0f, 18f, 10f), new Color(0.55f, 0.88f, 1f), 4.5f, 34f);
            CreatePrimitive("Sky_Keyart_Vista", PrimitiveType.Quad, skyRoot.transform, new Vector3(0f, 26f, 36f), new Vector3(36f, 64f, 1f), mats.skyKeyart, false);
        }

        private static Transform[] BuildDistrictUndermarket(MaterialSet mats)
        {
            GameObject underRoot = CreateEmpty("District_Undermarket", Vector3.zero);
            CreatePrimitive("Under_Street", PrimitiveType.Cube, underRoot.transform, new Vector3(0f, -0.5f, 0f), new Vector3(60f, 1f, 120f), mats.wetAsphalt);
            CreatePrimitive("Sidewalk_L", PrimitiveType.Cube, underRoot.transform, new Vector3(-11.5f, 0.12f, 8f), new Vector3(5.5f, 0.24f, 92f), mats.darkConcrete);
            CreatePrimitive("Sidewalk_R", PrimitiveType.Cube, underRoot.transform, new Vector3(11.5f, 0.12f, 8f), new Vector3(5.5f, 0.24f, 92f), mats.darkConcrete);
            CreatePrimitive("Street_CenterLane_Glow", PrimitiveType.Cube, underRoot.transform, new Vector3(0f, 0.02f, 10f), new Vector3(0.28f, 0.04f, 84f), mats.windowCyan, false);

            CreatePrimitive("Canyon_Wall_L", PrimitiveType.Cube, underRoot.transform, new Vector3(-18f, 24f, 0f), new Vector3(8f, 48f, 90f), mats.darkConcrete);
            CreatePrimitive("Canyon_Wall_R", PrimitiveType.Cube, underRoot.transform, new Vector3(18f, 24f, 0f), new Vector3(8f, 48f, 90f), mats.darkConcrete);
            CreatePrimitive("Billboard_Q0", PrimitiveType.Quad, underRoot.transform, new Vector3(-13.8f, 11f, 6f), new Vector3(12f, 6.75f, 1f), mats.billboards[0], false).transform.rotation = Quaternion.Euler(0f, -90f, 0f);
            CreatePrimitive("Billboard_Q1", PrimitiveType.Quad, underRoot.transform, new Vector3(13.8f, 14f, 12f), new Vector3(12f, 6.75f, 1f), mats.billboards[1], false).transform.rotation = Quaternion.Euler(0f, 90f, 0f);
            CreatePrimitive("Billboard_Q2", PrimitiveType.Quad, underRoot.transform, new Vector3(-13.8f, 22f, 24f), new Vector3(12f, 6.75f, 1f), mats.billboards[2], false).transform.rotation = Quaternion.Euler(0f, -90f, 0f);
            CreatePrimitive("Billboard_Q3", PrimitiveType.Quad, underRoot.transform, new Vector3(13.8f, 8f, 28f), new Vector3(12f, 6.75f, 1f), mats.billboards[3], false).transform.rotation = Quaternion.Euler(0f, 90f, 0f);

            // Stacked vertical neon canyon arches
            float[] archZs = { -4f, 10f, 24f, 38f };
            for (int a = 0; a < archZs.Length; a++)
            {
                float az = archZs[a];
                float lowY = 12f + (a % 2) * 3f;
                float highY = 26f + (a % 2) * 4f;
                Material trimMat = (a % 2 == 0) ? mats.neonMagenta : mats.windowCyan;

                CreatePrimitive("NeonArch_LowBeam_" + a, PrimitiveType.Cube, underRoot.transform, new Vector3(0f, lowY, az), new Vector3(28f, 1.1f, 1.4f), mats.darkMetal);
                CreatePrimitive("NeonArch_LowGlow_" + a, PrimitiveType.Cube, underRoot.transform, new Vector3(0f, lowY - 0.6f, az), new Vector3(25.5f, 0.25f, 0.4f), trimMat, false);
                CreatePrimitive("NeonArch_HighBeam_" + a, PrimitiveType.Cube, underRoot.transform, new Vector3(0f, highY, az), new Vector3(28f, 1.4f, 1.6f), mats.darkMetal);
                CreatePrimitive("NeonArch_HighGlow_" + a, PrimitiveType.Cube, underRoot.transform, new Vector3(0f, highY - 0.75f, az), new Vector3(26f, 0.28f, 0.45f), (a % 2 == 0) ? mats.windowCyan : mats.neonAmber, false);
            }

            // Elevated hoverbike skyway pillars & viaduct deck
            float[] pillarZs = { -6f, 12f, 30f };
            for (int p = 0; p < pillarZs.Length; p++)
            {
                float pz = pillarZs[p];
                CreatePrimitive("Skyway_Pillar_L_" + p, PrimitiveType.Cube, underRoot.transform, new Vector3(-9.2f, 9f, pz), new Vector3(1.6f, 18f, 1.6f), mats.darkMetal);
                CreatePrimitive("Skyway_Pillar_R_" + p, PrimitiveType.Cube, underRoot.transform, new Vector3(9.2f, 9f, pz), new Vector3(1.6f, 18f, 1.6f), mats.darkMetal);
            }
            CreatePrimitive("Skyway_Viaduct_L", PrimitiveType.Cube, underRoot.transform, new Vector3(-9.2f, 17.6f, 12f), new Vector3(4.2f, 0.8f, 52f), mats.darkMetal);
            CreatePrimitive("Skyway_Viaduct_R", PrimitiveType.Cube, underRoot.transform, new Vector3(9.2f, 17.6f, 12f), new Vector3(4.2f, 0.8f, 52f), mats.darkMetal);

            // Glowing street-food kiosk blocks along both sidewalks
            float[] kioskZs = { -2f, 11f, 22f };
            for (int k = 0; k < kioskZs.Length; k++)
            {
                float kz = kioskZs[k];
                BuildStreetKiosk(underRoot.transform, "KioskStall_L_" + k, new Vector3(-11.2f, 0.24f, kz), 1f, (k % 2 == 0) ? mats.neonAmber : mats.neonMagenta, mats);
                BuildStreetKiosk(underRoot.transform, "KioskStall_R_" + k, new Vector3(11.2f, 0.24f, kz + 4f), -1f, (k % 2 == 0) ? mats.windowCyan : mats.neonAmber, mats);
            }

            CreatePointLight("Under_NeonCyan", underRoot.transform, new Vector3(-6f, 6f, 8f), new Color(0.18f, 0.86f, 1f), 4.2f, 24f);
            CreatePointLight("Under_NeonMagenta", underRoot.transform, new Vector3(6f, 7f, 18f), new Color(1f, 0.22f, 0.56f), 4.2f, 24f);
            CreatePointLight("Under_KioskAmber", underRoot.transform, new Vector3(-8f, 3.2f, -2f), new Color(1f, 0.68f, 0.24f), 3.0f, 16f);

            CreatePrimitive("Under_Keyart_Vista", PrimitiveType.Quad, underRoot.transform, new Vector3(0f, 22f, 52f), new Vector3(36f, 64f, 1f), mats.underKeyart, false);

            // Hoverbike Skyway Checkpoints
            GameObject wpRoot = CreateEmpty("Skyway_Waypoints", Vector3.zero);
            Transform[] skywayWps = new Transform[4];
            Vector3[] wpPos =
            {
                new Vector3(-7f, 6f, 10f),
                new Vector3(7f, 16f, 34f),
                new Vector3(7f, 28f, 12f),
                new Vector3(-7f, 12f, -12f)
            };
            for (int w = 0; w < 4; w++)
            {
                GameObject wp = CreatePrimitive("Skyway_WP_" + w, PrimitiveType.Sphere, wpRoot.transform, wpPos[w], new Vector3(1.2f, 1.2f, 1.2f), mats.holoCyan, false);
                skywayWps[w] = wp.transform;
            }

            // Acid Rain Particle System
            GameObject rainGo = new GameObject("AcidRain_Particles");
            rainGo.transform.position = new Vector3(0f, 34f, 8f);
            ParticleSystem ps = rainGo.AddComponent<ParticleSystem>();
            ParticleSystem.MainModule main = ps.main;
            main.startLifetime = 1.8f;
            main.startSpeed = 24f;
            main.startSize = 0.08f;
            main.maxParticles = 600;
            main.startColor = new Color(0.55f, 0.85f, 1f, 0.45f);
            ParticleSystem.ShapeModule shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(40f, 1f, 60f);
            ParticleSystem.EmissionModule em = ps.emission;
            em.rateOverTime = 240f;
            rainGo.transform.rotation = Quaternion.Euler(90f, 0f, 0f);

            // Rising Street Steam Particle Systems
            CreateSteamEmitter(underRoot.transform, "SteamVent_L", new Vector3(-8.4f, 0.25f, 4f));
            CreateSteamEmitter(underRoot.transform, "SteamVent_R", new Vector3(8.4f, 0.25f, 17f));

            return skywayWps;
        }

        private static void BuildStreetKiosk(Transform parent, string name, Vector3 basePos, float faceDirX, Material signMat, MaterialSet mats)
        {
            GameObject root = CreateEmpty(name, basePos);
            root.transform.SetParent(parent, false);
            CreatePrimitive("Body", PrimitiveType.Cube, root.transform, new Vector3(0f, 1.6f, 0f), new Vector3(2.8f, 3.2f, 4.6f), mats.darkMetal);
            CreatePrimitive("Awning", PrimitiveType.Cube, root.transform, new Vector3(faceDirX * 1.4f, 2.55f, 0f), new Vector3(1.6f, 0.25f, 5.0f), mats.darkConcrete, false);
            CreatePrimitive("SignStrip", PrimitiveType.Cube, root.transform, new Vector3(faceDirX * 2.1f, 2.95f, 0f), new Vector3(0.22f, 0.55f, 4.4f), signMat, false);
            CreatePrimitive("CounterGlow", PrimitiveType.Cube, root.transform, new Vector3(faceDirX * 1.48f, 1.05f, 0f), new Vector3(0.18f, 0.18f, 3.8f), mats.neonAmber, false);
        }

        private static void CreateSteamEmitter(Transform parent, string name, Vector3 localPos)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localRotation = Quaternion.Euler(-90f, 0f, 0f);
            ParticleSystem ps = go.AddComponent<ParticleSystem>();
            ParticleSystem.MainModule main = ps.main;
            main.startLifetime = 2.8f;
            main.startSpeed = 1.6f;
            main.startSize = 1.15f;
            main.maxParticles = 45;
            main.startColor = new Color(0.68f, 0.80f, 0.90f, 0.16f);
            ParticleSystem.ShapeModule shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Circle;
            shape.radius = 0.85f;
            ParticleSystem.EmissionModule em = ps.emission;
            em.rateOverTime = 14f;
        }

        private static void BuildDistrictDeadTide(MaterialSet mats)
        {
            GameObject deadRoot = CreateEmpty("District_DeadTide", new Vector3(0f, -40f, 0f));
            CreatePrimitive("DeadTide_FloodedPlane", PrimitiveType.Cube, deadRoot.transform, new Vector3(0f, -0.5f, 0f), new Vector3(70f, 1f, 70f), mats.floodedWater);

            // Original + additional tilted ruined server monoliths emerging from dark ocean water
            CreatePrimitive("Monolith_01", PrimitiveType.Cube, deadRoot.transform, new Vector3(-12f, 9f, 10f), new Vector3(5f, 18f, 5f), mats.darkConcrete).transform.localRotation = Quaternion.Euler(4f, 8f, -11f);
            CreatePrimitive("Monolith_02", PrimitiveType.Cube, deadRoot.transform, new Vector3(13f, 7f, 14f), new Vector3(6f, 14f, 4f), mats.darkConcrete).transform.localRotation = Quaternion.Euler(-5f, -12f, 13f);
            CreatePrimitive("Monolith_03", PrimitiveType.Cube, deadRoot.transform, new Vector3(-20f, 6f, 20f), new Vector3(4.5f, 16f, 4.5f), mats.darkMetal).transform.localRotation = Quaternion.Euler(8f, 18f, -18f);
            CreatePrimitive("Monolith_04", PrimitiveType.Cube, deadRoot.transform, new Vector3(20f, 8f, 6f), new Vector3(4.8f, 17f, 4.8f), mats.darkMetal).transform.localRotation = Quaternion.Euler(-6f, 22f, 16f);
            CreatePrimitive("Monolith_05", PrimitiveType.Cube, deadRoot.transform, new Vector3(-8f, 4f, -2f), new Vector3(3.4f, 9f, 3.4f), mats.darkConcrete).transform.localRotation = Quaternion.Euler(10f, -8f, -14f);

            // Exposed crimson warning strips on monoliths
            CreatePrimitive("Monolith_01_Strip", PrimitiveType.Cube, deadRoot.transform, new Vector3(-9.8f, 10f, 9.2f), new Vector3(0.2f, 9f, 0.35f), mats.holoCrimson, false);
            CreatePrimitive("Monolith_02_Strip", PrimitiveType.Cube, deadRoot.transform, new Vector3(10.2f, 8f, 13.5f), new Vector3(0.2f, 7f, 0.35f), mats.holoCrimson, false);

            // Overhead sagging cable arches between monoliths
            BuildSaggingCable(deadRoot.transform, "Cable_Arch_A", new Vector3(-11f, 15.5f, 10f), new Vector3(12f, 13.5f, 13.5f), 4.2f, 7, mats.cableMat);
            BuildSaggingCable(deadRoot.transform, "Cable_Arch_B", new Vector3(-19f, 12.5f, 19f), new Vector3(19f, 14.5f, 7f), 5.0f, 7, mats.cableMat);

            // Pulsing crimson Blackwall rift wall + floating shards
            CreatePrimitive("Blackwall_RiftWall", PrimitiveType.Cube, deadRoot.transform, new Vector3(0f, 8f, 22f), new Vector3(28f, 16f, 0.6f), mats.holoCrimson, false);
            Vector3[] shardOffsets =
            {
                new Vector3(-9f, 11f, 19.5f),
                new Vector3(-3.5f, 15f, 20.4f),
                new Vector3(4.2f, 13.5f, 19.8f),
                new Vector3(10.5f, 9.5f, 20.2f),
                new Vector3(0.5f, 6.2f, 18.8f),
                new Vector3(-6.2f, 4.8f, 19.2f)
            };
            Vector3[] shardScales =
            {
                new Vector3(1.1f, 3.8f, 0.45f),
                new Vector3(0.9f, 4.6f, 0.40f),
                new Vector3(1.3f, 3.2f, 0.45f),
                new Vector3(0.85f, 4.1f, 0.40f),
                new Vector3(1.6f, 2.4f, 0.35f),
                new Vector3(0.95f, 2.9f, 0.35f)
            };
            for (int s = 0; s < shardOffsets.Length; s++)
            {
                GameObject shard = CreatePrimitive("Blackwall_Shard_" + s, PrimitiveType.Cube, deadRoot.transform, shardOffsets[s], shardScales[s], mats.holoCrimson, false);
                shard.transform.localRotation = Quaternion.Euler(14f + s * 7f, 22f * s, -18f + s * 9f);
            }

            CreatePointLight("DeadTide_RiftGlow", deadRoot.transform, new Vector3(0f, 9f, 18f), new Color(1f, 0.16f, 0.30f), 5.5f, 36f);
            CreatePointLight("DeadTide_ShardAccent", deadRoot.transform, new Vector3(-9f, 7f, 8f), new Color(0.75f, 0.18f, 0.92f), 2.8f, 20f);
            CreatePrimitive("Dead_Keyart_Vista", PrimitiveType.Quad, deadRoot.transform, new Vector3(0f, 24f, 38f), new Vector3(36f, 64f, 1f), mats.deadKeyart, false);
        }

        private static void BuildSaggingCable(Transform parent, string name, Vector3 start, Vector3 end, float sagDepth, int segments, Material mat)
        {
            GameObject group = CreateEmpty(name, Vector3.zero);
            group.transform.SetParent(parent, false);
            for (int i = 0; i < segments; i++)
            {
                float t0 = i / (float)segments;
                float t1 = (i + 1) / (float)segments;
                Vector3 p0 = Vector3.Lerp(start, end, t0);
                Vector3 p1 = Vector3.Lerp(start, end, t1);
                p0.y -= 4f * sagDepth * t0 * (1f - t0);
                p1.y -= 4f * sagDepth * t1 * (1f - t1);
                Vector3 mid = (p0 + p1) * 0.5f;
                Vector3 dir = p1 - p0;
                float len = dir.magnitude;
                GameObject seg = CreatePrimitive(name + "_S" + i, PrimitiveType.Cylinder, group.transform, mid, new Vector3(0.22f, len * 0.5f, 0.22f), mat, false);
                if (dir.sqrMagnitude > 0.0001f)
                {
                    seg.transform.localRotation = Quaternion.FromToRotation(Vector3.up, dir.normalized);
                }
            }
        }

        private static void CreatePointLight(string name, Transform parent, Vector3 localPos, Color color, float intensity, float range)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            Light l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = range;
        }

        private static AudioClip LoadClip(string fileName)
        {
            return AssetDatabase.LoadAssetAtPath<AudioClip>(AudioDir + "/" + fileName);
        }

        private static void SpawnNpcKiosk(Transform parent, string npcId, string districtId, Vector3 pos, NarrativeEventChannelSO channel, Material mat)
        {
            GameObject kiosk = CreatePrimitive("Kiosk_" + npcId, PrimitiveType.Cylinder, parent, pos, new Vector3(1.1f, 1.2f, 1.1f), mat, true);
            NpcHoloKiosk comp = kiosk.AddComponent<NpcHoloKiosk>();
            comp.Configure(npcId, districtId, channel);
        }

        private static void SpawnEnemy(Transform parent, string id, Vector3 pos, float hp, float armor, Material mat)
        {
            GameObject drone = CreatePrimitive("Enemy_" + id, PrimitiveType.Sphere, parent, pos, new Vector3(1.1f, 1.1f, 1.1f), mat, true);
            EnemyAIController ai = drone.AddComponent<EnemyAIController>();
            ai.Configure(id, hp, armor, true);
        }

        private static void BuildPortraitCanvas(
            PortraitTouchController touch,
            CameraRigController camRig,
            HoverbikeController bike,
            CombatController combat,
            QuickhackScannerController scanner,
            NarrativeEventChannelSO eventChannel)
        {
            Font uiFont = ResolveKoreanFont();

            GameObject canvasGo = new GameObject("Canvas_Portrait9x16", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
            Canvas canvas = canvasGo.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;

            CanvasScaler scaler = canvasGo.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080f, 1920f);
            scaler.matchWidthOrHeight = 0.5f;

            GameObject safeGo = CreateUiObj("SafeAreaRoot", canvasGo.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

            // Top 8% Compact Status Bar
            GameObject topBar = CreateUiPanel("TopStatusBar", safeGo.transform, new Vector2(0f, 0.90f), new Vector2(1f, 1f), new Color(0.03f, 0.05f, 0.10f, 0.72f));
            Slider hpSlider = CreateSlider("HP_Bar", topBar.transform, new Vector2(0.03f, 0.62f), new Vector2(0.36f, 0.84f), new Color(0.95f, 0.25f, 0.37f));
            Slider ramSlider = CreateSlider("RAM_Bar", topBar.transform, new Vector2(0.03f, 0.34f), new Vector2(0.36f, 0.56f), new Color(0.13f, 0.83f, 0.93f));
            Slider corrSlider = CreateSlider("Corruption_Bar", topBar.transform, new Vector2(0.03f, 0.10f), new Vector2(0.36f, 0.28f), new Color(0.66f, 0.33f, 0.97f));

            Text districtTxt = CreateText("DistrictTxt", topBar.transform, uiFont, "언더마켓", 26, TextAnchor.MiddleCenter, new Vector2(0.38f, 0.45f), new Vector2(0.76f, 0.92f));
            Text elevTxt = CreateText("ElevTxt", topBar.transform, uiFont, "+0m", 22, TextAnchor.MiddleCenter, new Vector2(0.38f, 0.08f), new Vector2(0.56f, 0.44f));
            Text compassTxt = CreateText("CompassTxt", topBar.transform, uiFont, "N 0°", 22, TextAnchor.MiddleCenter, new Vector2(0.57f, 0.08f), new Vector2(0.76f, 0.44f));

            Button langBtn = CreateButton("LangToggleBtn", topBar.transform, uiFont, "KR / EN", 18, new Vector2(0.79f, 0.52f), new Vector2(0.97f, 0.90f), new Color(0.12f, 0.20f, 0.32f, 0.95f), out Text langLbl);
            Button liveOpsBtn = CreateButton("LiveOpsBtn", topBar.transform, uiFont, "LIVEOPS", 18, new Vector2(0.79f, 0.10f), new Vector2(0.97f, 0.48f), new Color(0.22f, 0.45f, 0.72f, 0.95f), out _);

            // District Quick-Jump Pills (just below top bar)
            Button skyBtn = CreateButton("Jump_Sky", safeGo.transform, uiFont, "SKY +220m", 16, new Vector2(0.04f, 0.855f), new Vector2(0.32f, 0.892f), new Color(0.06f, 0.28f, 0.42f, 0.86f), out _);
            Button underBtn = CreateButton("Jump_Under", safeGo.transform, uiFont, "STREET 0m", 16, new Vector2(0.36f, 0.855f), new Vector2(0.64f, 0.892f), new Color(0.38f, 0.10f, 0.18f, 0.86f), out _);
            Button deadBtn = CreateButton("Jump_Dead", safeGo.transform, uiFont, "ABYSS -40m", 16, new Vector2(0.68f, 0.855f), new Vector2(0.96f, 0.892f), new Color(0.22f, 0.10f, 0.36f, 0.86f), out _);

            // Floating status / hit / Blackwall alert banner
            Text bannerTxt = CreateText("StatusBanner", safeGo.transform, uiFont, "", 28, TextAnchor.MiddleCenter, new Vector2(0.10f, 0.77f), new Vector2(0.90f, 0.84f));
            bannerTxt.color = new Color(0.98f, 0.84f, 0.35f, 1f);

            // Bottom 35% Thumb Action Arc
            GameObject bottomArc = CreateUiObj("BottomThumbArc", safeGo.transform, new Vector2(0f, 0f), new Vector2(1f, 0.35f), Vector2.zero, Vector2.zero);
            Button qh1 = CreateButton("QH1", bottomArc.transform, uiFont, "과열", 20, new Vector2(0.04f, 0.74f), new Vector2(0.33f, 0.96f), new Color(0.12f, 0.18f, 0.30f, 0.88f), out Text qh1Lbl);
            Button qh2 = CreateButton("QH2", bottomArc.transform, uiFont, "합선", 20, new Vector2(0.36f, 0.74f), new Vector2(0.65f, 0.96f), new Color(0.12f, 0.18f, 0.30f, 0.88f), out Text qh2Lbl);
            Button qh3 = CreateButton("QH3", bottomArc.transform, uiFont, "광학 리부트", 18, new Vector2(0.68f, 0.74f), new Vector2(0.96f, 0.96f), new Color(0.12f, 0.18f, 0.30f, 0.88f), out Text qh3Lbl);

            Button sandeBtn = CreateButton("SandevistanBtn", bottomArc.transform, uiFont, "SANDE", 20, new Vector2(0.45f, 0.46f), new Vector2(0.68f, 0.69f), new Color(0.55f, 0.24f, 0.78f, 0.90f), out _);
            Button fireBtn = CreateButton("FireBtn", bottomArc.transform, uiFont, "FIRE", 26, new Vector2(0.71f, 0.38f), new Vector2(0.96f, 0.69f), new Color(0.92f, 0.22f, 0.34f, 0.92f), out _);
            Button dashBtn = CreateButton("DashBtn", bottomArc.transform, uiFont, "DASH", 22, new Vector2(0.71f, 0.08f), new Vector2(0.96f, 0.34f), new Color(0.14f, 0.62f, 0.86f, 0.92f), out _);
            Button partnerBtn = CreateButton("PartnerBtn", bottomArc.transform, uiFont, "PARTNER", 18, new Vector2(0.45f, 0.22f), new Vector2(0.68f, 0.42f), new Color(0.08f, 0.60f, 0.50f, 0.90f), out _);
            Button bikeBtn = CreateButton("BikeBtn", bottomArc.transform, uiFont, "BIKE", 18, new Vector2(0.45f, 0.04f), new Vector2(0.68f, 0.19f), new Color(0.28f, 0.32f, 0.42f, 0.90f), out _);
            Button camBtn = CreateButton("CamBtn", bottomArc.transform, uiFont, "1P/3P", 16, new Vector2(0.04f, 0.50f), new Vector2(0.22f, 0.68f), new Color(0.16f, 0.20f, 0.28f, 0.82f), out _);
            Button scanBtn = CreateButton("ScanBtn", bottomArc.transform, uiFont, "AR SCAN", 16, new Vector2(0.24f, 0.50f), new Vector2(0.42f, 0.68f), new Color(0.10f, 0.35f, 0.45f, 0.86f), out _);
            Button commsBtn = CreateButton("HoloCommsBtn", bottomArc.transform, uiFont, "HOLO-COMMS", 18, new Vector2(0.04f, 0.04f), new Vector2(0.38f, 0.20f), new Color(0.12f, 0.42f, 0.60f, 0.90f), out _);

            // Holo-Comms Bottom-45% Overlay
            GameObject commsPanel = CreateUiPanel("HoloCommsOverlay", safeGo.transform, new Vector2(0.02f, 0.01f), new Vector2(0.98f, 0.46f), new Color(0.04f, 0.07f, 0.13f, 0.95f));
            Image accentBar = CreateUiPanel("FactionAccent", commsPanel.transform, new Vector2(0f, 0.96f), new Vector2(1f, 1f), new Color(0.22f, 0.74f, 0.97f, 1f)).GetComponent<Image>();
            GameObject portraitGo = CreateUiPanel("PortraitSlot", commsPanel.transform, new Vector2(0.03f, 0.60f), new Vector2(0.27f, 0.93f), new Color(0.12f, 0.16f, 0.24f, 1f));
            Image portraitImg = portraitGo.GetComponent<Image>();
            Text speakerTxt = CreateText("SpeakerTxt", commsPanel.transform, uiFont, "강세라", 26, TextAnchor.MiddleLeft, new Vector2(0.30f, 0.80f), new Vector2(0.78f, 0.94f));
            Text msgTxt = CreateText("MessageTxt", commsPanel.transform, uiFont, "...", 20, TextAnchor.UpperLeft, new Vector2(0.30f, 0.56f), new Vector2(0.96f, 0.79f));
            Text cueTxt = CreateText("ConsequenceCue", commsPanel.transform, uiFont, "", 16, TextAnchor.MiddleLeft, new Vector2(0.03f, 0.50f), new Vector2(0.76f, 0.57f));
            cueTxt.color = new Color(0.38f, 0.95f, 0.72f, 1f);
            GameObject timerRingGo = CreateUiPanel("TimerRing", commsPanel.transform, new Vector2(0.79f, 0.80f), new Vector2(0.86f, 0.93f), new Color(0.98f, 0.75f, 0.18f, 1f));
            Image timerRing = timerRingGo.GetComponent<Image>();
            timerRing.type = Image.Type.Filled;
            timerRing.fillMethod = Image.FillMethod.Radial360;
            timerRingGo.SetActive(false);
            Button commsClose = CreateButton("CloseComms", commsPanel.transform, uiFont, "X", 22, new Vector2(0.88f, 0.81f), new Vector2(0.97f, 0.94f), new Color(0.55f, 0.14f, 0.20f, 0.95f), out _);

            GameObject choiceScroll = CreateUiObj("ChoicesContainer", commsPanel.transform, new Vector2(0.03f, 0.03f), new Vector2(0.97f, 0.49f), Vector2.zero, Vector2.zero);
            VerticalLayoutGroup vlg = choiceScroll.AddComponent<VerticalLayoutGroup>();
            vlg.spacing = 8f;
            vlg.childControlWidth = true;
            vlg.childControlHeight = false;
            vlg.childForceExpandWidth = true;
            vlg.childForceExpandHeight = false;

            HoloCommsDialogueUI commsUi = canvasGo.AddComponent<HoloCommsDialogueUI>();
            commsUi.BindWidgets(commsPanel, portraitImg, accentBar, speakerTxt, msgTxt, cueTxt, timerRing, choiceScroll.GetComponent<RectTransform>(), commsClose, eventChannel);

            // LiveOps Overlay
            GameObject loPanel = CreateUiPanel("LiveOpsOverlay", safeGo.transform, new Vector2(0.04f, 0.10f), new Vector2(0.96f, 0.88f), new Color(0.04f, 0.06f, 0.12f, 0.96f));
            Text balTxt = CreateText("BalancesTxt", loPanel.transform, uiFont, "Eddies: 2,500 | Keys: 12 | Shards: 300 | Pity: 0/80", 19, TextAnchor.MiddleLeft, new Vector2(0.03f, 0.91f), new Vector2(0.86f, 0.98f));
            Button loClose = CreateButton("CloseLiveOps", loPanel.transform, uiFont, "X", 22, new Vector2(0.88f, 0.91f), new Vector2(0.97f, 0.98f), new Color(0.55f, 0.14f, 0.20f, 0.95f), out _);
            Button tGigs = CreateButton("TabGigs", loPanel.transform, uiFont, "GIGS", 18, new Vector2(0.03f, 0.83f), new Vector2(0.25f, 0.89f), new Color(0.14f, 0.24f, 0.38f, 1f), out _);
            Button tCw = CreateButton("TabCw", loPanel.transform, uiFont, "CHROME", 18, new Vector2(0.27f, 0.83f), new Vector2(0.49f, 0.89f), new Color(0.14f, 0.24f, 0.38f, 1f), out _);
            Button tGacha = CreateButton("TabGacha", loPanel.transform, uiFont, "EXTRACT", 18, new Vector2(0.51f, 0.83f), new Vector2(0.73f, 0.89f), new Color(0.14f, 0.24f, 0.38f, 1f), out _);
            Button tSeason = CreateButton("TabSeason", loPanel.transform, uiFont, "SEASON", 18, new Vector2(0.75f, 0.83f), new Vector2(0.97f, 0.89f), new Color(0.14f, 0.24f, 0.38f, 1f), out _);
            Text fbTxt = CreateText("FeedbackTxt", loPanel.transform, uiFont, "Ready", 18, TextAnchor.MiddleCenter, new Vector2(0.03f, 0.02f), new Vector2(0.97f, 0.08f));
            fbTxt.color = new Color(0.32f, 0.86f, 0.96f, 1f);

            GameObject listObj = CreateUiObj("LiveOpsList", loPanel.transform, new Vector2(0.03f, 0.09f), new Vector2(0.97f, 0.81f), Vector2.zero, Vector2.zero);
            VerticalLayoutGroup listVlg = listObj.AddComponent<VerticalLayoutGroup>();
            listVlg.spacing = 8f;
            listVlg.childControlWidth = true;
            listVlg.childControlHeight = false;
            listVlg.childForceExpandWidth = true;
            listVlg.childForceExpandHeight = false;

            LiveOpsMenuUI loUi = canvasGo.AddComponent<LiveOpsMenuUI>();
            loUi.BindWidgets(loPanel, loClose, tGigs, tCw, tGacha, tSeason, balTxt, fbTxt, listObj.GetComponent<RectTransform>(), eventChannel);

            // HUD Controller
            PortraitHudController hud = canvasGo.AddComponent<PortraitHudController>();
            hud.BindWidgets(
                safeGo.GetComponent<RectTransform>(),
                hpSlider, ramSlider, corrSlider,
                districtTxt, elevTxt, compassTxt, bannerTxt,
                langBtn, langLbl,
                fireBtn, dashBtn, sandeBtn, partnerBtn, bikeBtn, camBtn, scanBtn,
                qh1, qh2, qh3, qh1Lbl, qh2Lbl, qh3Lbl,
                commsBtn, liveOpsBtn,
                skyBtn, underBtn, deadBtn);
            hud.BindSystems(touch, camRig, bike, combat, scanner, commsUi, loUi, eventChannel);
        }

        private static Font ResolveKoreanFont()
        {
            string[] candidates = { "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Arial" };
            Font osFont = Font.CreateDynamicFontFromOSFont(candidates, 24);
            if (osFont != null) return osFont;
            return Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        }

        private static GameObject CreateEmpty(string name, Vector3 pos)
        {
            GameObject go = new GameObject(name);
            go.transform.position = pos;
            return go;
        }

        private static GameObject CreatePrimitive(string name, PrimitiveType type, Transform parent, Vector3 localPos, Vector3 scale, Material mat, bool keepCollider = true)
        {
            GameObject go = GameObject.CreatePrimitive(type);
            go.name = name;
            if (parent != null) go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = scale;
            Renderer r = go.GetComponent<Renderer>();
            if (r != null && mat != null) r.sharedMaterial = mat;
            if (!keepCollider)
            {
                Collider col = go.GetComponent<Collider>();
                if (col != null) UnityEngine.Object.DestroyImmediate(col);
            }
            return go;
        }

        private static GameObject CreateUiObj(string name, Transform parent, Vector2 aMin, Vector2 aMax, Vector2 oMin, Vector2 oMax)
        {
            GameObject go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            RectTransform rt = go.GetComponent<RectTransform>();
            rt.anchorMin = aMin;
            rt.anchorMax = aMax;
            rt.offsetMin = oMin;
            rt.offsetMax = oMax;
            return go;
        }

        private static GameObject CreateUiPanel(string name, Transform parent, Vector2 aMin, Vector2 aMax, Color color)
        {
            GameObject go = CreateUiObj(name, parent, aMin, aMax, Vector2.zero, Vector2.zero);
            Image img = go.AddComponent<Image>();
            img.color = color;
            return go;
        }

        private static Text CreateText(string name, Transform parent, Font font, string content, int size, TextAnchor align, Vector2 aMin, Vector2 aMax)
        {
            GameObject go = CreateUiObj(name, parent, aMin, aMax, Vector2.zero, Vector2.zero);
            Text t = go.AddComponent<Text>();
            t.font = font;
            t.text = content;
            t.fontSize = size;
            t.alignment = align;
            t.color = Color.white;
            t.horizontalOverflow = HorizontalWrapMode.Wrap;
            t.verticalOverflow = VerticalWrapMode.Truncate;
            return t;
        }

        private static Button CreateButton(string name, Transform parent, Font font, string label, int fontSize, Vector2 aMin, Vector2 aMax, Color bgColor, out Text outLabel)
        {
            GameObject go = CreateUiPanel(name, parent, aMin, aMax, bgColor);
            Button btn = go.AddComponent<Button>();
            outLabel = CreateText("Label", go.transform, font, label, fontSize, TextAnchor.MiddleCenter, Vector2.zero, Vector2.one);
            return btn;
        }

        private static Slider CreateSlider(string name, Transform parent, Vector2 aMin, Vector2 aMax, Color fillColor)
        {
            GameObject go = CreateUiPanel(name, parent, aMin, aMax, new Color(0.10f, 0.13f, 0.19f, 0.90f));
            Slider slider = go.AddComponent<Slider>();
            slider.minValue = 0f;
            slider.maxValue = 1f;
            slider.value = 1f;
            GameObject fillArea = CreateUiObj("FillArea", go.transform, Vector2.zero, Vector2.one, new Vector2(2f, 2f), new Vector2(-2f, -2f));
            GameObject fill = CreateUiPanel("Fill", fillArea.transform, Vector2.zero, Vector2.one, fillColor);
            slider.fillRect = fill.GetComponent<RectTransform>();
            slider.targetGraphic = fill.GetComponent<Image>();
            return slider;
        }

        private static void ConfigurePlayerSettings()
        {
            PlayerSettings.companyName = "HalcyonLabs";
            PlayerSettings.productName = "SOULBREACH 2047";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
        }

        private static void RegisterSceneInBuildSettings(string scenePath)
        {
            List<EditorBuildSettingsScene> scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            bool found = false;
            for (int i = 0; i < scenes.Count; i++)
            {
                if (string.Equals(scenes[i].path, scenePath, StringComparison.OrdinalIgnoreCase))
                {
                    scenes[i].enabled = true;
                    found = true;
                    break;
                }
            }
            if (!found)
            {
                scenes.Insert(0, new EditorBuildSettingsScene(scenePath, true));
            }
            EditorBuildSettings.scenes = scenes.ToArray();
        }

        private static void ReadStringList(JArray arr, List<string> target)
        {
            if (arr == null || target == null) return;
            for (int i = 0; i < arr.Count; i++)
            {
                string val = arr[i] != null ? arr[i].ToString() : null;
                if (!string.IsNullOrEmpty(val)) target.Add(val);
            }
        }
    }
}
#endif
