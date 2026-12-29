using System.Collections.Generic;
using Soulbreach.Core.LiveOps;
using Soulbreach.Core.Models;
using Soulbreach.Runtime.Data;
using Soulbreach.Runtime.Network;
using UnityEngine;
using UnityEngine.UI;

namespace Soulbreach.Runtime.UI
{
    public class LiveOpsMenuUI : MonoBehaviour
    {
        [Header("Root & Tabs")]
        [SerializeField] private GameObject panelRoot;
        [SerializeField] private Button closeButton;
        [SerializeField] private Button tabGigsButton;
        [SerializeField] private Button tabCyberwareButton;
        [SerializeField] private Button tabGachaButton;
        [SerializeField] private Button tabSeasonButton;

        [Header("Header Balances")]
        [SerializeField] private Text balancesText;
        [SerializeField] private Text feedbackText;

        [Header("Tab Content Roots")]
        [SerializeField] private RectTransform listContainer;

        [Header("Events")]
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        private int _activeTab;
        private Font _uiFont;
        private readonly List<GameObject> _rows = new List<GameObject>();

        public void BindWidgets(
            GameObject root,
            Button closeBtn,
            Button gigsTab, Button cwTab, Button gachaTab, Button seasonTab,
            Text balTxt, Text fbTxt,
            RectTransform listRoot,
            NarrativeEventChannelSO channel)
        {
            panelRoot = root;
            closeButton = closeBtn;
            tabGigsButton = gigsTab;
            tabCyberwareButton = cwTab;
            tabGachaButton = gachaTab;
            tabSeasonButton = seasonTab;
            balancesText = balTxt;
            feedbackText = fbTxt;
            listContainer = listRoot;
            eventChannel = channel;
            if (balancesText != null) _uiFont = balancesText.font;
        }

        private void OnEnable()
        {
            BindClick(closeButton, ClosePanel);
            BindClick(tabGigsButton, () => SwitchTab(0));
            BindClick(tabCyberwareButton, () => SwitchTab(1));
            BindClick(tabGachaButton, () => SwitchTab(2));
            BindClick(tabSeasonButton, () => SwitchTab(3));
            if (eventChannel != null)
            {
                eventChannel.OnPlayerStateChanged += RefreshCurrentTab;
                eventChannel.OnLanguageChanged += HandleLangChanged;
            }
        }

        private void OnDisable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnPlayerStateChanged -= RefreshCurrentTab;
                eventChannel.OnLanguageChanged -= HandleLangChanged;
            }
        }

        private void Start()
        {
            if (balancesText != null && _uiFont == null)
            {
                _uiFont = balancesText.font;
            }
            if (panelRoot != null)
            {
                panelRoot.SetActive(false);
            }
        }

        public void TogglePanel()
        {
            if (panelRoot == null) return;
            bool next = !panelRoot.activeSelf;
            panelRoot.SetActive(next);
            if (next)
            {
                SwitchTab(_activeTab);
            }
        }

        public void ClosePanel()
        {
            if (panelRoot != null) panelRoot.SetActive(false);
        }

        private void HandleLangChanged(string lang)
        {
            if (panelRoot != null && panelRoot.activeSelf)
            {
                RefreshCurrentTab();
            }
        }

        public void SwitchTab(int tabIndex)
        {
            _activeTab = tabIndex;
            RefreshCurrentTab();
        }

        public void RefreshCurrentTab()
        {
            if (panelRoot == null || !panelRoot.activeSelf) return;

            MasterDataLoader loader = MasterDataLoader.Instance;
            PlayerState p = loader != null ? loader.Player : null;
            if (balancesText != null && p != null)
            {
                balancesText.text = string.Format(
                    "Eddies: {0:N0}   Keys: {1}   Shards: {2}   Pity: {3}/80",
                    p.Credits, p.NeuralKeys, p.ChromeShards, p.PityState != null ? p.PityState.PullsSinceLastSsr : 0);
            }

            ClearRows();
            switch (_activeTab)
            {
                case 0: BuildDailyGigsTab(); break;
                case 1: BuildCyberwareTab(); break;
                case 2: BuildGachaTab(); break;
                case 3: BuildSeasonTab(); break;
            }
        }

        private void BuildDailyGigsTab()
        {
            LiveOpsClient client = LiveOpsClient.Instance;
            MasterDataLoader loader = MasterDataLoader.Instance;
            List<DailyGigSpec> gigs = client != null ? client.CachedDailyGigs : DailyFixerGenerator.GenerateDailyGigs(System.DateTime.UtcNow);

            for (int i = 0; i < gigs.Count; i++)
            {
                DailyGigSpec gig = gigs[i];
                if (gig == null) continue;
                bool done = client != null && client.CompletedGigIds.Contains(gig.GigId);
                string title = loader != null ? loader.T(gig.TitleKey) : gig.TitleKey;
                string label = string.Format("[{0}] {1}\n+{2} Eddies | +{3} Key | +{4} Shards | +{5} XP",
                    gig.DistrictId.ToUpperInvariant(), title,
                    gig.RewardCredits, gig.RewardNeuralKeys, gig.RewardChromeShards, gig.RewardSeasonXp);

                string capturedId = gig.GigId;
                AddRow(label, done ? "DONE" : "CLAIM", !done, () =>
                {
                    if (LiveOpsClient.Instance != null)
                    {
                        LiveOpsClient.Instance.CompleteDailyGig(capturedId, (ok, spec) =>
                        {
                            SetFeedback(ok ? "Gig rewarded!" : "Gig failed / claimed");
                            RefreshCurrentTab();
                        });
                    }
                });
            }
        }

        private void BuildCyberwareTab()
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader == null || loader.Player == null) return;
            PlayerState p = loader.Player;

            for (int i = 0; i < loader.CyberwareCatalog.Count; i++)
            {
                CyberwareSO cw = loader.CyberwareCatalog[i];
                if (cw == null) continue;
                bool owned = p.OwnsItem(cw.id);
                bool equipped = string.Equals(p.GetEquippedCyberware(cw.slot), cw.id, System.StringComparison.Ordinal);
                string name = loader.T(cw.nameKey);
                string label = string.Format("[{0}] {1} ({2})\nHP+{3} RAM+{4} Cost:{5} Shards",
                    cw.rarity, name, cw.slot, cw.stats.hp, cw.stats.ram, cw.craftShardCost);

                string btnTxt = equipped ? "EQUIPPED" : (owned ? "EQUIP" : ("CRAFT " + cw.craftShardCost));
                CyberwareSO captured = cw;
                AddRow(label, btnTxt, !equipped, () =>
                {
                    if (p.OwnsItem(captured.id))
                    {
                        p.SetEquippedCyberware(captured.slot, captured.id);
                        SetFeedback("Equipped: " + loader.T(captured.nameKey));
                        RefreshCurrentTab();
                    }
                    else if (LiveOpsClient.Instance != null)
                    {
                        LiveOpsClient.Instance.CraftItem(captured.id, res =>
                        {
                            SetFeedback(res.Success ? ("Crafted: " + captured.id) : res.FailureReason);
                            RefreshCurrentTab();
                        });
                    }
                });
            }
        }

        private void BuildGachaTab()
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            PlayerState p = loader != null ? loader.Player : null;
            int pity = p != null && p.PityState != null ? p.PityState.PullsSinceLastSsr : 0;
            int shards = p != null ? p.ChromeShards : 0;
            int keys = p != null ? p.NeuralKeys : 0;

            AddRow(string.Format("Signal Extraction — Hard Pity: {0} / 80\nSoft Pity starts at 65 | 10-pull SR+ guaranteed\nNeural Keys: {1} | Chrome Shards: {2}", pity, keys, shards),
                "PULL x1", keys >= 1, () => ExecutePull("banner_soul_sync_01", 1));

            AddRow("Banner: Soul Sync 01 (Sera Kang / Reyes / Zero Hour)\nCost: 10 Neural Keys",
                "PULL x10", keys >= 10, () => ExecutePull("banner_soul_sync_01", 10));

            AddRow("Banner: Blackwall Echo 01 (Zero Mori / Nyx Whisper)\nCost: 10 Neural Keys",
                "PULL x10", keys >= 10, () => ExecutePull("banner_blackwall_echo_01", 10));
        }

        private void ExecutePull(string bannerId, int count)
        {
            if (LiveOpsClient.Instance == null) return;
            LiveOpsClient.Instance.PullGacha(bannerId, count, (ok, results, source) =>
            {
                if (!ok)
                {
                    SetFeedback("Pull failed: " + source);
                    return;
                }
                if (results.Count > 0)
                {
                    PullResult top = results[0];
                    for (int i = 1; i < results.Count; i++)
                    {
                        if (results[i].Rarity > top.Rarity) top = results[i];
                    }
                    SetFeedback(string.Format("[{0}] x{1} ({2}) Best: [{3}] {4}", source, results.Count, bannerId, top.Rarity, top.ItemName));
                }
                RefreshCurrentTab();
            });
        }

        private void BuildSeasonTab()
        {
            LiveOpsClient client = LiveOpsClient.Instance;
            PlayerState p = MasterDataLoader.Instance != null ? MasterDataLoader.Instance.Player : null;
            List<SeasonTierState> tiers = client != null ? client.CachedSeasonTiers : SeasonPassTracker.GetAllTierStates(p);

            int maxShow = Mathf.Min(15, tiers.Count);
            for (int i = 0; i < maxShow; i++)
            {
                SeasonTierState st = tiers[i];
                if (st == null) continue;
                string label = string.Format("Tier {0:00} (XP {1})\n+{2} Eddies | +{3} Keys | +{4} Shards",
                    st.Tier, st.RequiredXp, st.RewardCredits, st.RewardNeuralKeys, st.RewardChromeShards);
                string btnTxt = st.IsClaimed ? "CLAIMED" : (st.IsUnlocked ? "CLAIM" : "LOCKED");
                int tierNum = st.Tier;
                AddRow(label, btnTxt, st.IsUnlocked && !st.IsClaimed, () =>
                {
                    if (LiveOpsClient.Instance != null)
                    {
                        LiveOpsClient.Instance.ClaimSeasonTier(tierNum, res =>
                        {
                            SetFeedback(res.Success ? ("Claimed Tier " + tierNum) : res.FailureReason);
                            RefreshCurrentTab();
                        });
                    }
                });
            }
        }

        private void AddRow(string text, string buttonLabel, bool interactable, UnityEngine.Events.UnityAction onClick)
        {
            if (listContainer == null) return;
            GameObject row = new GameObject("Row", typeof(RectTransform), typeof(Image), typeof(LayoutElement));
            row.transform.SetParent(listContainer, false);

            LayoutElement le = row.GetComponent<LayoutElement>();
            le.preferredHeight = 76f;
            le.flexibleWidth = 1f;

            Image bg = row.GetComponent<Image>();
            bg.color = new Color(0.08f, 0.11f, 0.18f, 0.92f);

            GameObject txtGo = new GameObject("Info", typeof(RectTransform), typeof(Text));
            txtGo.transform.SetParent(row.transform, false);
            RectTransform txtRt = txtGo.GetComponent<RectTransform>();
            txtRt.anchorMin = new Vector2(0f, 0f);
            txtRt.anchorMax = new Vector2(0.72f, 1f);
            txtRt.offsetMin = new Vector2(12f, 6f);
            txtRt.offsetMax = new Vector2(-6f, -6f);

            Text txt = txtGo.GetComponent<Text>();
            txt.font = _uiFont != null ? _uiFont : Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            txt.fontSize = 15;
            txt.color = Color.white;
            txt.alignment = TextAnchor.MiddleLeft;
            txt.text = text;

            GameObject btnGo = new GameObject("ActionBtn", typeof(RectTransform), typeof(Image), typeof(Button));
            btnGo.transform.SetParent(row.transform, false);
            RectTransform btnRt = btnGo.GetComponent<RectTransform>();
            btnRt.anchorMin = new Vector2(0.74f, 0.18f);
            btnRt.anchorMax = new Vector2(0.97f, 0.82f);
            btnRt.offsetMin = Vector2.zero;
            btnRt.offsetMax = Vector2.zero;

            Image btnImg = btnGo.GetComponent<Image>();
            btnImg.color = interactable ? new Color(0.14f, 0.65f, 0.85f, 1f) : new Color(0.25f, 0.28f, 0.34f, 0.85f);

            Button btn = btnGo.GetComponent<Button>();
            btn.interactable = interactable;
            btn.onClick.AddListener(onClick);

            GameObject bLblGo = new GameObject("Lbl", typeof(RectTransform), typeof(Text));
            bLblGo.transform.SetParent(btnGo.transform, false);
            RectTransform bRt = bLblGo.GetComponent<RectTransform>();
            bRt.anchorMin = Vector2.zero;
            bRt.anchorMax = Vector2.one;
            bRt.offsetMin = Vector2.zero;
            bRt.offsetMax = Vector2.zero;

            Text bTxt = bLblGo.GetComponent<Text>();
            bTxt.font = txt.font;
            bTxt.fontSize = 14;
            bTxt.color = Color.white;
            bTxt.alignment = TextAnchor.MiddleCenter;
            bTxt.text = buttonLabel;

            _rows.Add(row);
        }

        private void ClearRows()
        {
            for (int i = 0; i < _rows.Count; i++)
            {
                if (_rows[i] != null) Destroy(_rows[i]);
            }
            _rows.Clear();
        }

        private void SetFeedback(string msg)
        {
            if (feedbackText != null) feedbackText.text = msg;
        }

        private static void BindClick(Button btn, UnityEngine.Events.UnityAction action)
        {
            if (btn == null) return;
            btn.onClick.RemoveAllListeners();
            btn.onClick.AddListener(action);
        }
    }
}
