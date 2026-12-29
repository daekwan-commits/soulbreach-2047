using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json.Linq;
using Soulbreach.Core.Models;
using UnityEngine;
using UnityEngine.Networking;

namespace Soulbreach.Runtime.Data
{
    public class MasterDataLoader : MonoBehaviour
    {
        public static MasterDataLoader Instance { get; private set; }

        [Header("Event Channels")]
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        [Header("Localization")]
        [SerializeField] private string defaultLanguage = "ko";

        [Header("Optional Pre-baked ScriptableObjects (from Bootstrapper)")]
        [SerializeField] private List<DistrictSO> preloadedDistricts = new List<DistrictSO>();
        [SerializeField] private List<CharacterSO> preloadedCharacters = new List<CharacterSO>();
        [SerializeField] private List<CyberwareSO> preloadedCyberware = new List<CyberwareSO>();
        [SerializeField] private List<QuickhackSO> preloadedQuickhacks = new List<QuickhackSO>();

        public bool IsLoaded { get; private set; }
        public string CurrentLanguage { get; private set; } = "ko";
        public PlayerState Player { get; private set; }
        public GachaConfig GachaConfig { get; private set; } = GachaConfig.CreateDefault();

        public List<DistrictSO> Districts { get; private set; } = new List<DistrictSO>();
        public List<CharacterSO> Characters { get; private set; } = new List<CharacterSO>();
        public List<CyberwareSO> CyberwareCatalog { get; private set; } = new List<CyberwareSO>();
        public List<QuickhackSO> QuickhackCatalog { get; private set; } = new List<QuickhackSO>();
        public List<FactionData> Factions { get; private set; } = new List<FactionData>();
        public List<DialogueThreadDto> Dialogues { get; private set; } = new List<DialogueThreadDto>();
        public List<BannerDto> Banners { get; private set; } = new List<BannerDto>();
        public List<MainActDto> MainActs { get; private set; } = new List<MainActDto>();
        public List<EndingCatalogDto> Endings { get; private set; } = new List<EndingCatalogDto>();

        public event Action OnDataLoaded;

        private readonly Dictionary<string, string> _koStrings = new Dictionary<string, string>(StringComparer.Ordinal);
        private readonly Dictionary<string, string> _enStrings = new Dictionary<string, string>(StringComparer.Ordinal);
        private readonly Dictionary<string, Sprite> _portraitMap = new Dictionary<string, Sprite>(StringComparer.Ordinal);

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStaticState()
        {
            Instance = null;
        }

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }

            Instance = this;
            CurrentLanguage = string.IsNullOrEmpty(defaultLanguage) ? "ko" : defaultLanguage;

            InitializeDefaultPlayerState();
            SeedFromPreloadedAssets();
        }

        private void Start()
        {
            StartCoroutine(LoadAllCoroutine());
        }

        public void SetEventChannel(NarrativeEventChannelSO channel)
        {
            eventChannel = channel;
        }

        public void SetPreloadedAssets(
            List<DistrictSO> districts,
            List<CharacterSO> characters,
            List<CyberwareSO> cyberware,
            List<QuickhackSO> quickhacks)
        {
            preloadedDistricts = districts ?? new List<DistrictSO>();
            preloadedCharacters = characters ?? new List<CharacterSO>();
            preloadedCyberware = cyberware ?? new List<CyberwareSO>();
            preloadedQuickhacks = quickhacks ?? new List<QuickhackSO>();
            SeedFromPreloadedAssets();
        }

        public NarrativeEventChannelSO GetEventChannel()
        {
            return eventChannel;
        }

        private void InitializeDefaultPlayerState()
        {
            if (Player != null)
            {
                return;
            }

            Player = new PlayerState
            {
                PlayerId = "runner_local_01",
                Lifepath = Lifepath.StreetFixer,
                CurrentDistrict = DistrictId.Undermarket,
                Level = 1,
                Credits = 2500,
                NeuralKeys = 12,
                ChromeShards = 300,
                SeasonXp = 1400,
                MaxHp = 150f,
                CurrentHp = 150f,
                MaxRam = 12f,
                CurrentRam = 12f,
                BlackwallCorruption = 0f,
                StatTech = 8,
                StatCool = 8,
                StatReflex = 8,
                StatBody = 7,
                StatInt = 9,
                ActivePartnerId = CanonicalIds.NpcSeraKang,
                EquippedQuickhacks = new List<string> { "qh_overheat", "qh_short_circuit", "qh_optic_reboot" },
                OwnedItemIds = new List<string>
                {
                    "cw_os_street_deck_mk2",
                    "cw_sande_reflex_chip",
                    "cw_opt_kiro_lite",
                    "cw_frm_dock_subdermal",
                    "qh_overheat",
                    "qh_short_circuit",
                    "qh_optic_reboot"
                }
            };
            Player.SetEquippedCyberware(CyberwareSlot.NeuralOs, "cw_os_street_deck_mk2");
            Player.SetEquippedCyberware(CyberwareSlot.Sandevistan, "cw_sande_reflex_chip");
            Player.SetEquippedCyberware(CyberwareSlot.Optics, "cw_opt_kiro_lite");
            Player.SetEquippedCyberware(CyberwareSlot.Frame, "cw_frm_dock_subdermal");
            Player.Validate();
        }

        private void SeedFromPreloadedAssets()
        {
            if (preloadedDistricts != null && preloadedDistricts.Count > 0)
            {
                Districts = new List<DistrictSO>(preloadedDistricts);
            }
            if (preloadedCharacters != null && preloadedCharacters.Count > 0)
            {
                Characters = new List<CharacterSO>(preloadedCharacters);
                _portraitMap.Clear();
                for (int i = 0; i < Characters.Count; i++)
                {
                    CharacterSO c = Characters[i];
                    if (c != null && c.portraitSprite != null && !string.IsNullOrEmpty(c.id))
                    {
                        _portraitMap[c.id] = c.portraitSprite;
                    }
                }
            }
            if (preloadedCyberware != null && preloadedCyberware.Count > 0)
            {
                CyberwareCatalog = new List<CyberwareSO>(preloadedCyberware);
            }
            if (preloadedQuickhacks != null && preloadedQuickhacks.Count > 0)
            {
                QuickhackCatalog = new List<QuickhackSO>(preloadedQuickhacks);
            }
        }

        public IEnumerator LoadAllCoroutine()
        {
            string baseDir = Path.Combine(Application.streamingAssetsPath, "Data");

            yield return ReadJsonFile(Path.Combine(baseDir, "i18n/ko.json"), json => ParseLocalization(json, _koStrings));
            yield return ReadJsonFile(Path.Combine(baseDir, "i18n/en.json"), json => ParseLocalization(json, _enStrings));
            yield return ReadJsonFile(Path.Combine(baseDir, "factions.json"), ParseFactions);
            yield return ReadJsonFile(Path.Combine(baseDir, "districts.json"), ParseDistrictsIfEmpty);
            yield return ReadJsonFile(Path.Combine(baseDir, "characters.json"), ParseCharactersIfEmpty);
            yield return ReadJsonFile(Path.Combine(baseDir, "cyberware.json"), ParseCyberwareIfEmpty);
            yield return ReadJsonFile(Path.Combine(baseDir, "quickhacks.json"), ParseQuickhacksIfEmpty);
            yield return ReadJsonFile(Path.Combine(baseDir, "dialogues.json"), ParseDialogues);
            yield return ReadJsonFile(Path.Combine(baseDir, "liveops.json"), ParseLiveOps);
            yield return ReadJsonFile(Path.Combine(baseDir, "quests.json"), ParseQuests);

            IsLoaded = true;
            Action loadedHandler = OnDataLoaded;
            if (loadedHandler != null)
            {
                loadedHandler.Invoke();
            }

            if (eventChannel != null)
            {
                eventChannel.RaisePlayerStateChanged();
                eventChannel.RaiseLanguageChanged(CurrentLanguage);
            }
        }

        private IEnumerator ReadJsonFile(string fullPath, Action<string> onLoaded)
        {
            string content = null;
#if UNITY_ANDROID && !UNITY_EDITOR
            using (UnityWebRequest req = UnityWebRequest.Get(fullPath))
            {
                yield return req.SendWebRequest();
                if (req.result == UnityWebRequest.Result.Success)
                {
                    content = req.downloadHandler.text;
                }
                else
                {
                    Debug.LogWarning("[MasterDataLoader] Failed to load " + fullPath + ": " + req.error);
                }
            }
#else
            if (File.Exists(fullPath))
            {
                try
                {
                    content = File.ReadAllText(fullPath);
                }
                catch (Exception ex)
                {
                    Debug.LogWarning("[MasterDataLoader] IO error reading " + fullPath + ": " + ex.Message);
                }
            }
            else
            {
                Debug.LogWarning("[MasterDataLoader] Missing file: " + fullPath);
            }
            yield return null;
#endif
            if (!string.IsNullOrEmpty(content) && onLoaded != null)
            {
                try
                {
                    onLoaded.Invoke(content);
                }
                catch (Exception ex)
                {
                    Debug.LogError("[MasterDataLoader] Parse error for " + fullPath + ": " + ex.Message);
                }
            }
        }

        public void SetLanguage(string langCode)
        {
            string normalized = string.Equals(langCode, "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ko";
            CurrentLanguage = normalized;
            if (eventChannel != null)
            {
                eventChannel.RaiseLanguageChanged(CurrentLanguage);
            }
        }

        public void ToggleLanguage()
        {
            SetLanguage(CurrentLanguage == "ko" ? "en" : "ko");
        }

        public string T(string key)
        {
            if (string.IsNullOrEmpty(key))
            {
                return string.Empty;
            }

            Dictionary<string, string> primary = CurrentLanguage == "en" ? _enStrings : _koStrings;
            Dictionary<string, string> secondary = CurrentLanguage == "en" ? _koStrings : _enStrings;

            string value;
            if (primary.TryGetValue(key, out value))
            {
                return value;
            }
            if (secondary.TryGetValue(key, out value))
            {
                return value;
            }
            return key;
        }

        public DistrictSO GetDistrict(string districtId)
        {
            for (int i = 0; i < Districts.Count; i++)
            {
                DistrictSO d = Districts[i];
                if (d != null && string.Equals(d.id, districtId, StringComparison.Ordinal))
                {
                    return d;
                }
            }
            return null;
        }

        public CharacterSO GetCharacter(string characterId)
        {
            for (int i = 0; i < Characters.Count; i++)
            {
                CharacterSO c = Characters[i];
                if (c != null && string.Equals(c.id, characterId, StringComparison.Ordinal))
                {
                    return c;
                }
            }
            return null;
        }

        public Sprite GetPortrait(string characterId)
        {
            if (string.IsNullOrEmpty(characterId))
            {
                return null;
            }
            Sprite sprite;
            if (_portraitMap.TryGetValue(characterId, out sprite))
            {
                return sprite;
            }
            CharacterSO c = GetCharacter(characterId);
            if (c != null)
            {
                return c.portraitSprite;
            }
            return null;
        }

        public FactionData GetFaction(string factionId)
        {
            for (int i = 0; i < Factions.Count; i++)
            {
                FactionData f = Factions[i];
                if (f != null && string.Equals(f.id, factionId, StringComparison.Ordinal))
                {
                    return f;
                }
            }
            return null;
        }

        public CyberwareSO GetCyberware(string id)
        {
            for (int i = 0; i < CyberwareCatalog.Count; i++)
            {
                CyberwareSO cw = CyberwareCatalog[i];
                if (cw != null && string.Equals(cw.id, id, StringComparison.Ordinal))
                {
                    return cw;
                }
            }
            return null;
        }

        public QuickhackSO GetQuickhack(string id)
        {
            for (int i = 0; i < QuickhackCatalog.Count; i++)
            {
                QuickhackSO qh = QuickhackCatalog[i];
                if (qh != null && string.Equals(qh.id, id, StringComparison.Ordinal))
                {
                    return qh;
                }
            }
            return null;
        }

        public DialogueThreadDto FindDialogueForNpc(string npcId)
        {
            for (int i = 0; i < Dialogues.Count; i++)
            {
                DialogueThreadDto d = Dialogues[i];
                if (d != null && string.Equals(d.npcId, npcId, StringComparison.Ordinal))
                {
                    return d;
                }
            }
            return Dialogues.Count > 0 ? Dialogues[0] : null;
        }

        public DialogueThreadDto FindDialogueById(string dialogueId)
        {
            for (int i = 0; i < Dialogues.Count; i++)
            {
                DialogueThreadDto d = Dialogues[i];
                if (d != null && string.Equals(d.id, dialogueId, StringComparison.Ordinal))
                {
                    return d;
                }
            }
            return null;
        }

        public List<GachaItemEntry> BuildCoreGachaPool(string bannerId = null)
        {
            List<GachaItemEntry> pool = new List<GachaItemEntry>();
            BannerDto banner = null;

            if (!string.IsNullOrEmpty(bannerId))
            {
                for (int i = 0; i < Banners.Count; i++)
                {
                    if (Banners[i] != null && string.Equals(Banners[i].id, bannerId, StringComparison.Ordinal))
                    {
                        banner = Banners[i];
                        break;
                    }
                }
            }

            if (banner == null && Banners.Count > 0)
            {
                banner = Banners[0];
            }

            if (banner != null && banner.pool != null && banner.pool.Count > 0)
            {
                for (int i = 0; i < banner.pool.Count; i++)
                {
                    BannerPoolItemDto item = banner.pool[i];
                    if (item == null || string.IsNullOrEmpty(item.itemId))
                    {
                        continue;
                    }

                    bool featured = banner.featuredSsrIds != null && banner.featuredSsrIds.Contains(item.itemId);
                    Rarity rarity = SoulbreachParseHelpers.ParseRarity(item.rarity);
                    string displayName = ResolveItemDisplayName(item.itemId);
                    pool.Add(new GachaItemEntry(item.itemId, displayName, rarity, featured));
                }
                return pool;
            }

            for (int i = 0; i < CyberwareCatalog.Count; i++)
            {
                CyberwareSO cw = CyberwareCatalog[i];
                if (cw != null)
                {
                    pool.Add(new GachaItemEntry(cw.id, T(cw.nameKey), cw.rarity, cw.rarity == Rarity.SSR));
                }
            }
            for (int i = 0; i < QuickhackCatalog.Count; i++)
            {
                QuickhackSO qh = QuickhackCatalog[i];
                if (qh != null)
                {
                    pool.Add(new GachaItemEntry(qh.id, T(qh.nameKey), qh.rarity, qh.rarity == Rarity.SSR));
                }
            }
            return pool;
        }

        public string ResolveItemDisplayName(string itemId)
        {
            CyberwareSO cw = GetCyberware(itemId);
            if (cw != null) return T(cw.nameKey);
            QuickhackSO qh = GetQuickhack(itemId);
            if (qh != null) return T(qh.nameKey);
            CharacterSO ch = GetCharacter(itemId);
            if (ch != null) return T(ch.nameKey);
            return itemId;
        }

        public List<EndingRule> BuildEndingRules()
        {
            if (Endings == null || Endings.Count == 0)
            {
                return Soulbreach.Core.Narrative.ConsequenceWebEngine.CreateDefaultEndingRules();
            }

            List<EndingRule> rules = new List<EndingRule>(Endings.Count);
            for (int i = 0; i < Endings.Count; i++)
            {
                if (Endings[i] != null)
                {
                    rules.Add(Endings[i].ToCoreRule());
                }
            }
            return rules;
        }

        private void ParseLocalization(string json, Dictionary<string, string> target)
        {
            JObject obj = JObject.Parse(json);
            target.Clear();
            foreach (JProperty prop in obj.Properties())
            {
                target[prop.Name] = prop.Value != null ? prop.Value.ToString() : prop.Name;
            }
        }

        private void ParseFactions(string json)
        {
            JArray arr = JArray.Parse(json);
            Factions.Clear();
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                FactionData f = new FactionData
                {
                    id = jo.Value<string>("id"),
                    nameKey = jo.Value<string>("nameKey"),
                    summaryKey = jo.Value<string>("summaryKey"),
                    ideologyKey = jo.Value<string>("ideologyKey"),
                    accentHex = jo.Value<string>("accentHex"),
                    territoryPct = jo.Value<int?>("territoryPct") ?? 0,
                    homeDistrict = jo.Value<string>("homeDistrict"),
                    leaderName = jo.Value<string>("leaderName"),
                    leaderNameKey = jo.Value<string>("leaderNameKey")
                };
                ReadStringList(jo["rivals"] as JArray, f.rivals);
                ReadStringList(jo["allies"] as JArray, f.allies);
                Factions.Add(f);
            }
        }

        private void ParseDistrictsIfEmpty(string json)
        {
            if (Districts.Count > 0) return;
            JArray arr = JArray.Parse(json);
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                DistrictSO so = ScriptableObject.CreateInstance<DistrictSO>();
                so.id = jo.Value<string>("id");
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
                ReadStringList(jo["factions"] as JArray, so.factions);
                Districts.Add(so);
            }
        }

        private void ParseCharactersIfEmpty(string json)
        {
            if (Characters.Count > 0) return;
            JArray arr = JArray.Parse(json);
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                CharacterSO so = ScriptableObject.CreateInstance<CharacterSO>();
                so.id = jo.Value<string>("id");
                so.nameKey = jo.Value<string>("nameKey");
                so.roleKey = jo.Value<string>("roleKey");
                so.factionId = jo.Value<string>("factionId");
                so.districtId = jo.Value<string>("districtId");
                so.portraitFile = jo.Value<string>("portraitFile");
                so.bioKey = jo.Value<string>("bioKey");
                so.secretKey = jo.Value<string>("secretKey");
                so.speechStyleKey = jo.Value<string>("speechStyleKey");
                so.betrayalConditionKey = jo.Value<string>("betrayalConditionKey");
                so.personalArcId = jo.Value<string>("personalArcId");
                so.rarity = SoulbreachParseHelpers.ParseRarity(jo.Value<string>("rarity"));
                JObject skill = jo["partnerSkill"] as JObject;
                if (skill != null)
                {
                    so.partnerSkill = new PartnerSkillData
                    {
                        id = skill.Value<string>("id"),
                        nameKey = skill.Value<string>("nameKey"),
                        descKey = skill.Value<string>("descKey"),
                        cooldownSec = skill.Value<float?>("cooldownSec") ?? 15f,
                        type = skill.Value<string>("type"),
                        power = skill.Value<float?>("power") ?? 30f
                    };
                }
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);
                Characters.Add(so);
            }
        }

        private void ParseCyberwareIfEmpty(string json)
        {
            if (CyberwareCatalog.Count > 0) return;
            JArray arr = JArray.Parse(json);
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                CyberwareSO so = ScriptableObject.CreateInstance<CyberwareSO>();
                so.id = jo.Value<string>("id");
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
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);
                CyberwareCatalog.Add(so);
            }
        }

        private void ParseQuickhacksIfEmpty(string json)
        {
            if (QuickhackCatalog.Count > 0) return;
            JArray arr = JArray.Parse(json);
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                QuickhackSO so = ScriptableObject.CreateInstance<QuickhackSO>();
                so.id = jo.Value<string>("id");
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
                ReadStringList(jo["inBannerIds"] as JArray, so.inBannerIds);
                QuickhackCatalog.Add(so);
            }
        }

        private void ParseDialogues(string json)
        {
            JArray arr = JArray.Parse(json);
            Dialogues.Clear();
            for (int i = 0; i < arr.Count; i++)
            {
                JObject jo = arr[i] as JObject;
                if (jo == null) continue;
                DialogueThreadDto thread = new DialogueThreadDto
                {
                    id = jo.Value<string>("id"),
                    npcId = jo.Value<string>("npcId"),
                    districtId = jo.Value<string>("districtId"),
                    titleKey = jo.Value<string>("titleKey"),
                    entryNodeId = jo.Value<string>("entryNodeId")
                };

                JArray nodes = jo["nodes"] as JArray;
                if (nodes != null)
                {
                    for (int n = 0; n < nodes.Count; n++)
                    {
                        JObject nObj = nodes[n] as JObject;
                        if (nObj == null) continue;
                        DialogueNodeDto node = new DialogueNodeDto
                        {
                            id = nObj.Value<string>("id"),
                            speaker = nObj.Value<string>("speaker"),
                            textKey = nObj.Value<string>("textKey"),
                            timedSec = nObj.Value<float?>("timedSec") ?? 0f
                        };

                        JArray choices = nObj["choices"] as JArray;
                        if (choices != null)
                        {
                            for (int c = 0; c < choices.Count; c++)
                            {
                                JObject cObj = choices[c] as JObject;
                                if (cObj == null) continue;
                                DialogueChoiceDto choice = new DialogueChoiceDto
                                {
                                    id = cObj.Value<string>("id"),
                                    textKey = cObj.Value<string>("textKey"),
                                    nextNodeId = cObj.Value<string>("nextNodeId"),
                                    lifepathCheck = cObj.Value<string>("lifepathCheck"),
                                    timedSec = cObj.Value<float?>("timedSec") ?? 0f
                                };

                                JObject sc = cObj["statCheck"] as JObject;
                                if (sc != null)
                                {
                                    choice.statCheck = new DialogueStatCheckDto
                                    {
                                        stat = sc.Value<string>("stat"),
                                        dc = sc.Value<int?>("dc") ?? 0
                                    };
                                }

                                ReadStringList(cObj["setsFlags"] as JArray, choice.setsFlags);
                                ReadStringList(cObj["clearsFlags"] as JArray, choice.clearsFlags);
                                ReadStringList(cObj["triggersBetrayalNpcIds"] as JArray, choice.triggersBetrayalNpcIds);
                                ReadIntMap(cObj["factionRepDelta"] as JObject, choice.factionRepDelta);
                                ReadIntMap(cObj["npcTrustDelta"] as JObject, choice.npcTrustDelta);
                                node.choices.Add(choice);
                            }
                        }
                        thread.nodes.Add(node);
                    }
                }
                Dialogues.Add(thread);
            }
        }

        private void ParseLiveOps(string json)
        {
            JObject root = JObject.Parse(json);
            JObject econ = root["economy"] as JObject;
            if (econ != null)
            {
                GachaConfig cfg = GachaConfig.CreateDefault();
                JObject pity = econ["pity"] as JObject;
                if (pity != null)
                {
                    cfg.SsrBaseRate = pity.Value<double?>("ssrBaseRate") ?? cfg.SsrBaseRate;
                    cfg.SrBaseRate = pity.Value<double?>("srBaseRate") ?? cfg.SrBaseRate;
                    cfg.SoftPityStart = pity.Value<int?>("softPityStart") ?? cfg.SoftPityStart;
                    cfg.SoftPityStep = pity.Value<double?>("softPityStep") ?? cfg.SoftPityStep;
                    cfg.HardPityPull = pity.Value<int?>("hardPity") ?? cfg.HardPityPull;
                    cfg.SrGuaranteeInterval = pity.Value<int?>("srGuaranteeInterval") ?? cfg.SrGuaranteeInterval;
                }
                JObject salvage = econ["salvageValues"] as JObject;
                if (salvage != null)
                {
                    cfg.SalvageR = salvage.Value<int?>("R") ?? cfg.SalvageR;
                    cfg.SalvageSr = salvage.Value<int?>("SR") ?? cfg.SalvageSr;
                    cfg.SalvageSsr = salvage.Value<int?>("SSR") ?? cfg.SalvageSsr;
                }
                JObject craft = econ["craftCosts"] as JObject;
                if (craft != null)
                {
                    cfg.CraftR = craft.Value<int?>("R") ?? cfg.CraftR;
                    cfg.CraftSr = craft.Value<int?>("SR") ?? cfg.CraftSr;
                    cfg.CraftSsr = craft.Value<int?>("SSR") ?? cfg.CraftSsr;
                }
                GachaConfig = cfg;
            }

            Banners.Clear();
            JArray banners = root["banners"] as JArray;
            if (banners != null)
            {
                for (int i = 0; i < banners.Count; i++)
                {
                    JObject bo = banners[i] as JObject;
                    if (bo == null) continue;
                    BannerDto b = new BannerDto
                    {
                        id = bo.Value<string>("id"),
                        nameKey = bo.Value<string>("nameKey"),
                        descKey = bo.Value<string>("descKey")
                    };
                    JObject cost = bo["pullCostKeys"] as JObject;
                    if (cost != null)
                    {
                        b.singleCostKeys = cost.Value<int?>("single") ?? 1;
                        b.multiCostKeys = cost.Value<int?>("multi") ?? 10;
                    }
                    ReadStringList(bo["featuredSsrIds"] as JArray, b.featuredSsrIds);
                    JArray pool = bo["pool"] as JArray;
                    if (pool != null)
                    {
                        for (int p = 0; p < pool.Count; p++)
                        {
                            JObject po = pool[p] as JObject;
                            if (po == null) continue;
                            b.pool.Add(new BannerPoolItemDto
                            {
                                itemId = po.Value<string>("itemId"),
                                itemType = po.Value<string>("itemType"),
                                rarity = po.Value<string>("rarity")
                            });
                        }
                    }
                    Banners.Add(b);
                }
            }
        }

        private void ParseQuests(string json)
        {
            JObject root = JObject.Parse(json);
            MainActs.Clear();
            JArray acts = root["mainActs"] as JArray;
            if (acts != null)
            {
                for (int i = 0; i < acts.Count; i++)
                {
                    JObject ao = acts[i] as JObject;
                    if (ao == null) continue;
                    MainActDto act = new MainActDto
                    {
                        id = ao.Value<string>("id"),
                        actNumber = ao.Value<int?>("actNumber") ?? (i + 1),
                        titleKey = ao.Value<string>("titleKey"),
                        summaryKey = ao.Value<string>("summaryKey"),
                        districtId = ao.Value<string>("districtId")
                    };
                    JArray objs = ao["objectives"] as JArray;
                    if (objs != null)
                    {
                        for (int o = 0; o < objs.Count; o++)
                        {
                            JObject oo = objs[o] as JObject;
                            if (oo == null) continue;
                            act.objectives.Add(new QuestObjectiveDto
                            {
                                id = oo.Value<string>("id"),
                                textKey = oo.Value<string>("textKey"),
                                districtId = oo.Value<string>("districtId")
                            });
                        }
                    }
                    MainActs.Add(act);
                }
            }

            Endings.Clear();
            JArray endings = root["endings"] as JArray;
            if (endings != null)
            {
                for (int i = 0; i < endings.Count; i++)
                {
                    JObject eo = endings[i] as JObject;
                    if (eo == null) continue;
                    EndingCatalogDto e = new EndingCatalogDto
                    {
                        id = eo.Value<string>("id"),
                        titleKey = eo.Value<string>("titleKey"),
                        summaryKey = eo.Value<string>("summaryKey"),
                        epilogueKey = eo.Value<string>("epilogueKey"),
                        priority = eo.Value<int?>("priority") ?? 0
                    };
                    ReadStringList(eo["requiredFlags"] as JArray, e.requiredFlags);
                    ReadStringList(eo["forbiddenFlags"] as JArray, e.forbiddenFlags);
                    ReadIntMap(eo["minFactionRep"] as JObject, e.minFactionRep);
                    ReadIntMap(eo["minNpcTrust"] as JObject, e.minNpcTrust);
                    Endings.Add(e);
                }
            }
        }

        private static void ReadStringList(JArray arr, List<string> target)
        {
            if (arr == null || target == null) return;
            for (int i = 0; i < arr.Count; i++)
            {
                string val = arr[i] != null ? arr[i].ToString() : null;
                if (!string.IsNullOrEmpty(val))
                {
                    target.Add(val);
                }
            }
        }

        private static void ReadIntMap(JObject obj, Dictionary<string, int> target)
        {
            if (obj == null || target == null) return;
            foreach (JProperty prop in obj.Properties())
            {
                int val;
                if (int.TryParse(prop.Value.ToString(), out val))
                {
                    target[prop.Name] = val;
                }
            }
        }
    }
}
