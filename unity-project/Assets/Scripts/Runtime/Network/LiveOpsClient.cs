using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Soulbreach.Core.Economy;
using Soulbreach.Core.LiveOps;
using Soulbreach.Core.Models;
using Soulbreach.Core.Narrative;
using Soulbreach.Runtime.Data;
using UnityEngine;
using UnityEngine.Networking;

namespace Soulbreach.Runtime.Network
{
    public class LiveOpsClient : MonoBehaviour
    {
        public static LiveOpsClient Instance { get; private set; }

        [Header("Server Configuration")]
        [SerializeField] private string baseUrl = "http://localhost:3000";
        [SerializeField] private int timeoutSeconds = 5;
        [SerializeField] private bool offlineFallbackEnabled = true;

        [Header("Events")]
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        public bool IsOnline { get; private set; }
        public string AuthToken { get; private set; }
        public string LastError { get; private set; }
        public List<DailyGigSpec> CachedDailyGigs { get; private set; } = new List<DailyGigSpec>();
        public HashSet<string> CompletedGigIds { get; private set; } = new HashSet<string>(StringComparer.Ordinal);
        public List<SeasonTierState> CachedSeasonTiers { get; private set; } = new List<SeasonTierState>();

        public event Action<bool> OnConnectivityChanged;
        public event Action<string> OnStatusMessage;

        private SplitMix64 _offlineRng;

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
            ulong seed = (ulong)DateTime.UtcNow.Ticks ^ 0x504F5254414954UL;
            _offlineRng = new SplitMix64(seed);
            CachedDailyGigs = DailyFixerGenerator.GenerateDailyGigs(DateTime.UtcNow);
        }

        private void Start()
        {
            RefreshSeasonLocalCache();
            CheckHealth(ok =>
            {
                if (ok && string.IsNullOrEmpty(AuthToken))
                {
                    AuthGuest(null);
                }
            });
        }

        public void SetBaseUrl(string url)
        {
            if (!string.IsNullOrEmpty(url))
            {
                baseUrl = url.TrimEnd('/');
            }
        }

        public void SetEventChannel(NarrativeEventChannelSO channel)
        {
            eventChannel = channel;
        }

        // 1. GET /health
        public void CheckHealth(Action<bool> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/health", null, (ok, body) =>
            {
                SetOnline(ok);
                if (onComplete != null) onComplete.Invoke(ok);
            }));
        }

        // 2. POST /v1/auth/guest
        public void AuthGuest(Action<bool, string> onComplete)
        {
            string shortId = SystemInfo.deviceUniqueIdentifier;
            if (!string.IsNullOrEmpty(shortId) && shortId.Length > 8)
            {
                shortId = shortId.Substring(0, 8);
            }
            JObject payload = new JObject { ["username"] = "Runner_" + (string.IsNullOrEmpty(shortId) ? "Guest" : shortId) };
            StartCoroutine(SendRequest("POST", "/v1/auth/guest", payload.ToString(), (ok, body) =>
            {
                if (ok)
                {
                    ParseAuthResponse(body);
                    SyncPlayerFromJson(body);
                    if (onComplete != null) onComplete.Invoke(true, body);
                }
                else if (offlineFallbackEnabled)
                {
                    AuthToken = "offline_guest_token";
                    EmitStatus("Offline guest mode active");
                    if (onComplete != null) onComplete.Invoke(true, null);
                }
                else
                {
                    if (onComplete != null) onComplete.Invoke(false, LastError);
                }
            }));
        }

        // 3. POST /v1/auth/register
        public void Register(string email, string password, string username, Action<bool, string> onComplete)
        {
            JObject payload = new JObject
            {
                ["email"] = email,
                ["username"] = username,
                ["password"] = password
            };
            StartCoroutine(SendRequest("POST", "/v1/auth/register", payload.ToString(), (ok, body) =>
            {
                if (ok)
                {
                    ParseAuthResponse(body);
                    SyncPlayerFromJson(body);
                }
                if (onComplete != null) onComplete.Invoke(ok, ok ? body : LastError);
            }));
        }

        // 4. POST /v1/auth/login
        public void Login(string email, string password, Action<bool, string> onComplete)
        {
            JObject payload = new JObject
            {
                ["email"] = email,
                ["password"] = password
            };
            StartCoroutine(SendRequest("POST", "/v1/auth/login", payload.ToString(), (ok, body) =>
            {
                if (ok)
                {
                    ParseAuthResponse(body);
                    SyncPlayerFromJson(body);
                }
                if (onComplete != null) onComplete.Invoke(ok, ok ? body : LastError);
            }));
        }

        // 5. GET /v1/profile
        public void GetProfile(Action<bool, string> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/profile", null, (ok, body) =>
            {
                if (ok)
                {
                    SyncPlayerFromJson(body);
                }
                if (onComplete != null) onComplete.Invoke(ok, ok ? body : LastError);
            }));
        }

        // 6. POST /v1/profile/lifepath
        public void SetLifepath(Lifepath lifepath, Action<bool> onComplete)
        {
            string lpId = CanonicalIds.ToId(lifepath);
            JObject payload = new JObject { ["lifepath"] = lpId };
            StartCoroutine(SendRequest("POST", "/v1/profile/lifepath", payload.ToString(), (ok, body) =>
            {
                if (MasterDataLoader.Instance != null && MasterDataLoader.Instance.Player != null)
                {
                    if (ok)
                    {
                        SyncPlayerFromJson(body);
                        MasterDataLoader.Instance.Player.Lifepath = lifepath;
                        NotifyStateChanged();
                    }
                    else if (offlineFallbackEnabled)
                    {
                        MasterDataLoader.Instance.Player.Lifepath = lifepath;
                        NotifyStateChanged();
                    }
                }
                if (onComplete != null) onComplete.Invoke(ok || offlineFallbackEnabled);
            }));
        }

        // 7. GET /v1/save
        public void GetSave(Action<bool, string> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/save?slot=0", null, (ok, body) =>
            {
                if (ok) SyncPlayerFromJson(body);
                if (onComplete != null) onComplete.Invoke(ok, ok ? body : LastError);
            }));
        }

        // 8. PUT /v1/save
        public void PutSave(Action<bool> onComplete)
        {
            PlayerState player = GetPlayer();
            if (player == null)
            {
                if (onComplete != null) onComplete.Invoke(false);
                return;
            }

            JObject envelope = new JObject
            {
                ["slot"] = 0,
                ["payload"] = JObject.Parse(JsonConvert.SerializeObject(player))
            };
            StartCoroutine(SendRequest("PUT", "/v1/save", envelope.ToString(), (ok, body) =>
            {
                if (!ok && offlineFallbackEnabled)
                {
                    EmitStatus("Saved locally (offline)");
                }
                if (onComplete != null) onComplete.Invoke(ok || offlineFallbackEnabled);
            }));
        }

        // 9. GET /v1/narrative/state
        public void GetNarrativeState(Action<bool, string> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/narrative/state", null, (ok, body) =>
            {
                if (onComplete != null) onComplete.Invoke(ok, ok ? body : LastError);
            }));
        }

        // 10. POST /v1/narrative/choice
        public void SubmitNarrativeChoice(string dialogueId, string nodeId, string choiceId, ChoiceDefinition fallbackDefinition, Action<bool, string> onComplete)
        {
            JObject payload = new JObject
            {
                ["dialogueId"] = dialogueId,
                ["nodeId"] = nodeId,
                ["choiceId"] = choiceId
            };
            StartCoroutine(SendRequest("POST", "/v1/narrative/choice", payload.ToString(), (ok, body) =>
            {
                if (ok)
                {
                    if (onComplete != null) onComplete.Invoke(true, body);
                }
                else if (offlineFallbackEnabled && fallbackDefinition != null && GetPlayer() != null)
                {
                    ChoiceResult res = ConsequenceWebEngine.ApplyChoice(GetPlayer(), fallbackDefinition);
                    NotifyStateChanged();
                    if (onComplete != null) onComplete.Invoke(res.Applied, JsonConvert.SerializeObject(res));
                }
                else
                {
                    if (onComplete != null) onComplete.Invoke(false, LastError);
                }
            }));
        }

        // 11. GET /v1/narrative/endings
        public void GetEndings(Action<List<EndingEvaluation>> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/narrative/endings", null, (ok, body) =>
            {
                List<EndingEvaluation> evals;
                if (ok && !string.IsNullOrEmpty(body))
                {
                    try
                    {
                        JObject jo = JObject.Parse(body);
                        JArray arr = jo["endings"] as JArray;
                        if (arr != null)
                        {
                            evals = arr.ToObject<List<EndingEvaluation>>() ?? new List<EndingEvaluation>();
                            if (onComplete != null) onComplete.Invoke(evals);
                            return;
                        }
                    }
                    catch (Exception)
                    {
                        // Fall through to deterministic Core evaluation
                    }
                }

                PlayerState p = GetPlayer();
                List<EndingRule> rules = MasterDataLoader.Instance != null
                    ? MasterDataLoader.Instance.BuildEndingRules()
                    : ConsequenceWebEngine.CreateDefaultEndingRules();
                evals = ConsequenceWebEngine.EvaluateAllEndings(p != null ? p.NarrativeState : new NarrativeState(), rules);
                if (onComplete != null) onComplete.Invoke(evals);
            }));
        }

        // 12. GET /v1/gigs/daily
        public void FetchDailyGigs(Action<List<DailyGigSpec>> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/gigs/daily", null, (ok, body) =>
            {
                if (ok && !string.IsNullOrEmpty(body))
                {
                    try
                    {
                        JObject jo = JObject.Parse(body);
                        JArray arr = jo["gigs"] as JArray;
                        if (arr != null && arr.Count > 0)
                        {
                            CachedDailyGigs.Clear();
                            for (int i = 0; i < arr.Count; i++)
                            {
                                JObject g = arr[i] as JObject;
                                if (g == null) continue;
                                string gid = g.Value<string>("gigId") ?? g.Value<string>("id");
                                bool done = g.Value<bool?>("completed") ?? false;
                                if (done && !string.IsNullOrEmpty(gid)) CompletedGigIds.Add(gid);
                                JObject rewards = g["rewards"] as JObject;
                                CachedDailyGigs.Add(new DailyGigSpec
                                {
                                    GigId = gid,
                                    UtcDate = g.Value<string>("utcDate"),
                                    DistrictId = g.Value<string>("districtId"),
                                    FactionId = g.Value<string>("factionId"),
                                    GiverNpcId = g.Value<string>("giverNpcId"),
                                    TitleKey = g.Value<string>("titleKey"),
                                    Difficulty = g.Value<int?>("difficulty") ?? 1,
                                    RewardCredits = rewards != null ? (rewards.Value<int?>("credits") ?? 1200) : (g.Value<int?>("rewardCredits") ?? 1200),
                                    RewardNeuralKeys = rewards != null ? (rewards.Value<int?>("neuralKeys") ?? 1) : (g.Value<int?>("rewardNeuralKeys") ?? 1),
                                    RewardChromeShards = rewards != null ? (rewards.Value<int?>("chromeShards") ?? 30) : (g.Value<int?>("rewardChromeShards") ?? 30),
                                    RewardSeasonXp = rewards != null ? (rewards.Value<int?>("seasonXp") ?? 350) : (g.Value<int?>("rewardSeasonXp") ?? 350)
                                });
                            }
                            if (onComplete != null) onComplete.Invoke(CachedDailyGigs);
                            return;
                        }
                    }
                    catch (Exception)
                    {
                        // Offline fallback below
                    }
                }

                if (offlineFallbackEnabled)
                {
                    CachedDailyGigs = DailyFixerGenerator.GenerateDailyGigs(DateTime.UtcNow);
                }
                if (onComplete != null) onComplete.Invoke(CachedDailyGigs);
            }));
        }

        // 13. POST /v1/gigs/{gigId}/complete
        public void CompleteDailyGig(string gigId, Action<bool, DailyGigSpec> onComplete)
        {
            if (string.IsNullOrEmpty(gigId))
            {
                if (onComplete != null) onComplete.Invoke(false, null);
                return;
            }

            DailyGigSpec spec = FindGig(gigId);
            StartCoroutine(SendRequest("POST", "/v1/gigs/" + UnityWebRequest.EscapeURL(gigId) + "/complete", "{}", (ok, body) =>
            {
                if (ok)
                {
                    CompletedGigIds.Add(gigId);
                    SyncPlayerFromJson(body);
                    RefreshSeasonLocalCache();
                    NotifyStateChanged();
                    EmitStatus("Gig complete (server verified)");
                    if (onComplete != null) onComplete.Invoke(true, spec);
                }
                else if (offlineFallbackEnabled && spec != null && !CompletedGigIds.Contains(gigId))
                {
                    CompletedGigIds.Add(gigId);
                    ApplyGigRewardsLocal(spec);
                    EmitStatus("Gig complete (offline)");
                    if (onComplete != null) onComplete.Invoke(true, spec);
                }
                else
                {
                    if (onComplete != null) onComplete.Invoke(false, spec);
                }
            }));
        }

        // 14. GET /v1/banners
        public void FetchBanners(Action<bool, string> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/banners", null, (ok, body) =>
            {
                if (onComplete != null) onComplete.Invoke(ok, body);
            }));
        }

        // 15. POST /v1/gacha/pull
        public void PullGacha(string bannerId, int count, Action<bool, List<PullResult>, string> onComplete)
        {
            int safeCount = count >= 10 ? 10 : 1;
            JObject payload = new JObject
            {
                ["bannerId"] = string.IsNullOrEmpty(bannerId) ? "banner_soul_sync_01" : bannerId,
                ["count"] = safeCount
            };

            StartCoroutine(SendRequest("POST", "/v1/gacha/pull", payload.ToString(), (ok, body) =>
            {
                if (ok && !string.IsNullOrEmpty(body))
                {
                    try
                    {
                        JObject jo = JObject.Parse(body);
                        JArray arr = (jo["pulls"] as JArray) ?? (jo["results"] as JArray);
                        if (arr != null)
                        {
                            List<PullResult> parsed = new List<PullResult>(arr.Count);
                            MasterDataLoader dataLoader = MasterDataLoader.Instance;
                            for (int i = 0; i < arr.Count; i++)
                            {
                                JObject po = arr[i] as JObject;
                                if (po == null) continue;
                                string itemId = po.Value<string>("itemId");
                                parsed.Add(new PullResult
                                {
                                    ItemId = itemId,
                                    ItemName = dataLoader != null ? dataLoader.ResolveItemDisplayName(itemId) : itemId,
                                    Rarity = SoulbreachParseHelpers.ParseRarity(po.Value<string>("rarity")),
                                    IsFeatured = po.Value<bool?>("isFeatured") ?? false,
                                    IsDuplicate = po.Value<bool?>("isDuplicate") ?? false,
                                    ShardsAwarded = po.Value<int?>("shardsAwarded") ?? 0,
                                    WasSoftPity = po.Value<bool?>("wasSoftPity") ?? false,
                                    WasHardPity = po.Value<bool?>("wasHardPity") ?? false,
                                    WasSrGuarantee = po.Value<bool?>("wasSrGuarantee") ?? false,
                                    PullNumberSinceLastSsr = po.Value<int?>("pullNumberSinceLastSsr") ?? 0,
                                    TotalPullIndex = po.Value<int?>("totalPullIndex") ?? 0,
                                    SsrProbabilityUsed = po.Value<double?>("ssrProbabilityUsed") ?? 0.0
                                });
                                if (dataLoader != null && dataLoader.Player != null && !string.IsNullOrEmpty(itemId))
                                {
                                    dataLoader.Player.AddOwnedItem(itemId);
                                }
                            }
                            SyncPlayerFromJson(body);
                            NotifyStateChanged();
                            if (onComplete != null) onComplete.Invoke(true, parsed, "server");
                            return;
                        }
                    }
                    catch (Exception)
                    {
                        // Fall through to offline fallback if enabled
                    }
                }

                if (!offlineFallbackEnabled)
                {
                    if (onComplete != null) onComplete.Invoke(false, new List<PullResult>(), LastError);
                    return;
                }

                PlayerState p = GetPlayer();
                MasterDataLoader loader = MasterDataLoader.Instance;
                if (p == null || loader == null)
                {
                    if (onComplete != null) onComplete.Invoke(false, new List<PullResult>(), "Player unavailable");
                    return;
                }

                if (p.NeuralKeys < safeCount)
                {
                    if (onComplete != null) onComplete.Invoke(false, new List<PullResult>(), "Insufficient Neural Keys");
                    return;
                }

                p.NeuralKeys -= safeCount;
                List<GachaItemEntry> pool = loader.BuildCoreGachaPool(bannerId);
                List<PullResult> results = safeCount >= 10
                    ? GachaAndCraftEngine.PullTen(p, pool, _offlineRng, loader.GachaConfig)
                    : new List<PullResult> { GachaAndCraftEngine.PullOne(p, pool, _offlineRng, loader.GachaConfig) };

                NotifyStateChanged();
                EmitStatus("Signal Extraction complete (offline)");
                if (onComplete != null) onComplete.Invoke(true, results, "offline");
            }));
        }

        // 16. POST /v1/craft
        public void CraftItem(string itemId, Action<CraftResult> onComplete)
        {
            JObject payload = new JObject { ["itemId"] = itemId };
            StartCoroutine(SendRequest("POST", "/v1/craft", payload.ToString(), (ok, body) =>
            {
                if (ok && !string.IsNullOrEmpty(body))
                {
                    try
                    {
                        JObject jo = JObject.Parse(body);
                        int remainingShards = jo.Value<int?>("remainingChromeShards") ?? (jo.Value<int?>("remainingShards") ?? 0);
                        CraftResult serverRes = new CraftResult
                        {
                            Success = true,
                            ItemId = jo.Value<string>("itemId") ?? itemId,
                            Rarity = SoulbreachParseHelpers.ParseRarity(jo.Value<string>("rarity")),
                            ShardsSpent = jo.Value<int?>("shardsSpent") ?? 0,
                            RemainingShards = remainingShards
                        };
                        PlayerState pServer = GetPlayer();
                        if (pServer != null)
                        {
                            pServer.ChromeShards = remainingShards;
                            pServer.AddOwnedItem(serverRes.ItemId);
                        }
                        NotifyStateChanged();
                        if (onComplete != null) onComplete.Invoke(serverRes);
                        return;
                    }
                    catch (Exception)
                    {
                        // Offline fallback below
                    }
                }

                PlayerState p = GetPlayer();
                MasterDataLoader loader = MasterDataLoader.Instance;
                if (!offlineFallbackEnabled || p == null || loader == null)
                {
                    if (onComplete != null)
                    {
                        onComplete.Invoke(new CraftResult { Success = false, ItemId = itemId, FailureReason = LastError });
                    }
                    return;
                }

                List<GachaItemEntry> catalog = loader.BuildCoreGachaPool(null);
                CraftResult res = GachaAndCraftEngine.CraftItem(p, itemId, catalog, loader.GachaConfig);
                NotifyStateChanged();
                if (onComplete != null) onComplete.Invoke(res);
            }));
        }

        // 17. GET /v1/season/current
        public void FetchSeasonCurrent(Action<List<SeasonTierState>> onComplete)
        {
            StartCoroutine(SendRequest("GET", "/v1/season/current", null, (ok, body) =>
            {
                if (ok) SyncPlayerFromJson(body);
                RefreshSeasonLocalCache();
                if (onComplete != null) onComplete.Invoke(CachedSeasonTiers);
            }));
        }

        // 18. POST /v1/season/claim/{tier}
        public void ClaimSeasonTier(int tier, Action<SeasonClaimResult> onComplete)
        {
            StartCoroutine(SendRequest("POST", "/v1/season/claim/" + tier, "{}", (ok, body) =>
            {
                PlayerState p = GetPlayer();
                if (p == null)
                {
                    if (onComplete != null) onComplete.Invoke(new SeasonClaimResult { Success = false, Tier = tier, FailureReason = "No player state" });
                    return;
                }

                if (ok)
                {
                    SyncPlayerFromJson(body);
                    RefreshSeasonLocalCache();
                    NotifyStateChanged();
                    if (onComplete != null) onComplete.Invoke(new SeasonClaimResult { Success = true, Tier = tier });
                }
                else if (offlineFallbackEnabled)
                {
                    SeasonClaimResult res = SeasonPassTracker.ClaimTier(p, tier);
                    RefreshSeasonLocalCache();
                    NotifyStateChanged();
                    if (onComplete != null) onComplete.Invoke(res);
                }
                else
                {
                    if (onComplete != null) onComplete.Invoke(new SeasonClaimResult { Success = false, Tier = tier, FailureReason = LastError });
                }
            }));
        }

        private void RefreshSeasonLocalCache()
        {
            CachedSeasonTiers = SeasonPassTracker.GetAllTierStates(GetPlayer());
        }

        private void ApplyGigRewardsLocal(DailyGigSpec spec)
        {
            PlayerState p = GetPlayer();
            if (p == null || spec == null) return;
            p.Credits += spec.RewardCredits;
            p.NeuralKeys += spec.RewardNeuralKeys;
            p.ChromeShards += spec.RewardChromeShards;
            SeasonPassTracker.AddXp(p, spec.RewardSeasonXp);
            RefreshSeasonLocalCache();
            NotifyStateChanged();
        }

        private DailyGigSpec FindGig(string gigId)
        {
            for (int i = 0; i < CachedDailyGigs.Count; i++)
            {
                if (CachedDailyGigs[i] != null && string.Equals(CachedDailyGigs[i].GigId, gigId, StringComparison.Ordinal))
                {
                    return CachedDailyGigs[i];
                }
            }
            return null;
        }

        private void ParseAuthResponse(string body)
        {
            if (string.IsNullOrEmpty(body)) return;
            try
            {
                JObject jo = JObject.Parse(body);
                string token = jo.Value<string>("token") ?? jo.Value<string>("accessToken");
                if (!string.IsNullOrEmpty(token))
                {
                    AuthToken = token;
                }
                SetOnline(true);
            }
            catch (Exception ex)
            {
                LastError = ex.Message;
            }
        }

        private void SyncPlayerFromJson(string body)
        {
            PlayerState p = GetPlayer();
            if (p == null || string.IsNullOrEmpty(body)) return;
            try
            {
                JObject jo = JObject.Parse(body);
                JObject profile = (jo["profile"] as JObject) ?? (jo["currencies"] as JObject) ?? (jo["player"] as JObject) ?? jo;
                if (profile["credits"] != null) p.Credits = profile.Value<int>("credits");
                if (profile["neuralKeys"] != null) p.NeuralKeys = profile.Value<int>("neuralKeys");
                if (profile["chromeShards"] != null) p.ChromeShards = profile.Value<int>("chromeShards");
                if (profile["seasonXp"] != null) p.SeasonXp = profile.Value<int>("seasonXp");

                JArray claimed = jo["claimedTiers"] as JArray;
                if (claimed != null)
                {
                    p.ClaimedSeasonTiers.Clear();
                    for (int i = 0; i < claimed.Count; i++)
                    {
                        int t;
                        if (int.TryParse(claimed[i].ToString(), out t) && !p.ClaimedSeasonTiers.Contains(t))
                        {
                            p.ClaimedSeasonTiers.Add(t);
                        }
                    }
                    p.ClaimedSeasonTiers.Sort();
                }

                JObject pity = (jo["pityState"] as JObject) ?? (profile["pityState"] as JObject);
                if (pity != null && p.PityState != null)
                {
                    p.PityState.PullsSinceLastSsr = pity.Value<int?>("pullsSinceSsr") ?? (pity.Value<int?>("pullsSinceLastSsr") ?? p.PityState.PullsSinceLastSsr);
                    p.PityState.PullsSinceLastSr = pity.Value<int?>("pullsSinceSr") ?? (pity.Value<int?>("pullsSinceLastSr") ?? p.PityState.PullsSinceLastSr);
                    p.PityState.GuaranteedFeaturedSsr = pity.Value<bool?>("guaranteedFeatured") ?? p.PityState.GuaranteedFeaturedSsr;
                    p.PityState.TotalPulls = pity.Value<int?>("totalPulls") ?? p.PityState.TotalPulls;
                }
                p.Validate();
            }
            catch (Exception)
            {
                // Ignore non-profile response envelopes cleanly
            }
        }

        private IEnumerator SendRequest(string method, string path, string jsonBody, Action<bool, string> onDone)
        {
            string url = baseUrl.TrimEnd('/') + path;
            using (UnityWebRequest req = new UnityWebRequest(url, method))
            {
                req.timeout = timeoutSeconds;
                req.downloadHandler = new DownloadHandlerBuffer();

                if (!string.IsNullOrEmpty(jsonBody))
                {
                    byte[] raw = Encoding.UTF8.GetBytes(jsonBody);
                    req.uploadHandler = new UploadHandlerRaw(raw);
                    req.SetRequestHeader("Content-Type", "application/json");
                }

                if (!string.IsNullOrEmpty(AuthToken) && AuthToken != "offline_guest_token")
                {
                    req.SetRequestHeader("Authorization", "Bearer " + AuthToken);
                }

                yield return req.SendWebRequest();

                bool ok = req.result == UnityWebRequest.Result.Success && req.responseCode >= 200 && req.responseCode < 300;
                if (!ok)
                {
                    LastError = string.IsNullOrEmpty(req.error) ? ("HTTP " + req.responseCode) : req.error;
                    if (req.result == UnityWebRequest.Result.ConnectionError)
                    {
                        SetOnline(false);
                    }
                }
                else
                {
                    LastError = null;
                    SetOnline(true);
                }

                string text = req.downloadHandler != null ? req.downloadHandler.text : null;
                if (onDone != null)
                {
                    onDone.Invoke(ok, text);
                }
            }
        }

        private void SetOnline(bool online)
        {
            if (IsOnline != online)
            {
                IsOnline = online;
                Action<bool> evt = OnConnectivityChanged;
                if (evt != null) evt.Invoke(online);
            }
        }

        private void EmitStatus(string msg)
        {
            Action<string> evt = OnStatusMessage;
            if (evt != null) evt.Invoke(msg);
        }

        private void NotifyStateChanged()
        {
            if (eventChannel != null)
            {
                eventChannel.RaisePlayerStateChanged();
            }
        }

        private static PlayerState GetPlayer()
        {
            return MasterDataLoader.Instance != null ? MasterDataLoader.Instance.Player : null;
        }
    }
}
