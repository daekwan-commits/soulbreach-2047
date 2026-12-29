using Soulbreach.Core.Models;
using Soulbreach.Runtime.Combat;
using Soulbreach.Runtime.Data;
using Soulbreach.Runtime.Player;
using UnityEngine;
using UnityEngine.UI;

namespace Soulbreach.Runtime.UI
{
    public class PortraitHudController : MonoBehaviour
    {
        [Header("SafeArea Root")]
        [SerializeField] private RectTransform safeAreaRoot;

        [Header("Top 8% Status & Compass")]
        [SerializeField] private Slider hpBar;
        [SerializeField] private Slider ramBar;
        [SerializeField] private Slider corruptionBar;
        [SerializeField] private Text districtText;
        [SerializeField] private Text elevationText;
        [SerializeField] private Text compassText;
        [SerializeField] private Text statusBannerText;

        [Header("Action Controls")]
        [SerializeField] private Button langToggleButton;
        [SerializeField] private Text langToggleLabel;
        [SerializeField] private Button fireButton;
        [SerializeField] private Button dashButton;
        [SerializeField] private Button sandevistanButton;
        [SerializeField] private Button partnerButton;
        [SerializeField] private Button hoverbikeButton;
        [SerializeField] private Button cameraToggleButton;
        [SerializeField] private Button scanToggleButton;
        [SerializeField] private Button quickhack1Button;
        [SerializeField] private Button quickhack2Button;
        [SerializeField] private Button quickhack3Button;
        [SerializeField] private Text quickhack1Label;
        [SerializeField] private Text quickhack2Label;
        [SerializeField] private Text quickhack3Label;
        [SerializeField] private Button holoCommsButton;
        [SerializeField] private Button liveOpsButton;
        [SerializeField] private Button districtSkyButton;
        [SerializeField] private Button districtUnderButton;
        [SerializeField] private Button districtDeadButton;

        [Header("System References")]
        [SerializeField] private PortraitTouchController touchController;
        [SerializeField] private CameraRigController cameraRig;
        [SerializeField] private HoverbikeController hoverbike;
        [SerializeField] private CombatController combatController;
        [SerializeField] private QuickhackScannerController quickhackController;
        [SerializeField] private HoloCommsDialogueUI holoCommsUi;
        [SerializeField] private LiveOpsMenuUI liveOpsUi;
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        private Rect _lastSafeArea;
        private float _bannerTimer;

        public void BindWidgets(
            RectTransform safeArea,
            Slider hp, Slider ram, Slider corrupt,
            Text district, Text elevation, Text compass, Text banner,
            Button langBtn, Text langLbl,
            Button fire, Button dash, Button sande, Button partner, Button bike, Button camBtn, Button scanBtn,
            Button qh1, Button qh2, Button qh3, Text qh1Lbl, Text qh2Lbl, Text qh3Lbl,
            Button commsBtn, Button liveOpsBtn,
            Button skyBtn, Button underBtn, Button deadBtn)
        {
            safeAreaRoot = safeArea;
            hpBar = hp;
            ramBar = ram;
            corruptionBar = corrupt;
            districtText = district;
            elevationText = elevation;
            compassText = compass;
            statusBannerText = banner;
            langToggleButton = langBtn;
            langToggleLabel = langLbl;
            fireButton = fire;
            dashButton = dash;
            sandevistanButton = sande;
            partnerButton = partner;
            hoverbikeButton = bike;
            cameraToggleButton = camBtn;
            scanToggleButton = scanBtn;
            quickhack1Button = qh1;
            quickhack2Button = qh2;
            quickhack3Button = qh3;
            quickhack1Label = qh1Lbl;
            quickhack2Label = qh2Lbl;
            quickhack3Label = qh3Lbl;
            holoCommsButton = commsBtn;
            liveOpsButton = liveOpsBtn;
            districtSkyButton = skyBtn;
            districtUnderButton = underBtn;
            districtDeadButton = deadBtn;
        }

        public void BindSystems(
            PortraitTouchController touch,
            CameraRigController cam,
            HoverbikeController bike,
            CombatController combat,
            QuickhackScannerController scanner,
            HoloCommsDialogueUI comms,
            LiveOpsMenuUI liveOps,
            NarrativeEventChannelSO channel)
        {
            touchController = touch;
            cameraRig = cam;
            hoverbike = bike;
            combatController = combat;
            quickhackController = scanner;
            holoCommsUi = comms;
            liveOpsUi = liveOps;
            eventChannel = channel;
        }

        private void OnEnable()
        {
            WireButtonListeners();
            if (eventChannel != null)
            {
                eventChannel.OnDistrictChanged += HandleDistrictChanged;
                eventChannel.OnBlackwallWarning += HandleBlackwallWarning;
                eventChannel.OnLanguageChanged += HandleLanguageChanged;
                eventChannel.OnPlayerStateChanged += RefreshHud;
            }
            if (combatController != null)
            {
                combatController.OnWeaponHit += HandleWeaponHit;
                combatController.OnPartnerSkillCast += HandlePartnerSkill;
            }
            if (quickhackController != null)
            {
                quickhackController.OnQuickhackCast += HandleQuickhackCast;
            }
        }

        private void OnDisable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnDistrictChanged -= HandleDistrictChanged;
                eventChannel.OnBlackwallWarning -= HandleBlackwallWarning;
                eventChannel.OnLanguageChanged -= HandleLanguageChanged;
                eventChannel.OnPlayerStateChanged -= RefreshHud;
            }
            if (combatController != null)
            {
                combatController.OnWeaponHit -= HandleWeaponHit;
                combatController.OnPartnerSkillCast -= HandlePartnerSkill;
            }
            if (quickhackController != null)
            {
                quickhackController.OnQuickhackCast -= HandleQuickhackCast;
            }
        }

        private void WireButtonListeners()
        {
            BindClick(langToggleButton, () =>
            {
                if (MasterDataLoader.Instance != null) MasterDataLoader.Instance.ToggleLanguage();
            });
            BindClick(fireButton, () =>
            {
                if (combatController != null) combatController.FireActiveWeapon();
            });
            BindClick(dashButton, () =>
            {
                if (combatController != null) combatController.TriggerKatanaDash();
            });
            BindClick(sandevistanButton, () =>
            {
                if (touchController != null) touchController.ToggleSandevistan();
            });
            BindClick(partnerButton, () =>
            {
                if (combatController != null) combatController.TriggerPartnerSkill();
            });
            BindClick(hoverbikeButton, () =>
            {
                if (hoverbike != null) hoverbike.ToggleMount();
            });
            BindClick(cameraToggleButton, () =>
            {
                if (cameraRig != null) cameraRig.TogglePerspective();
            });
            BindClick(scanToggleButton, () =>
            {
                if (quickhackController != null) quickhackController.ToggleScanMode();
            });
            BindClick(quickhack1Button, () =>
            {
                if (quickhackController != null) quickhackController.CastSlot(0);
            });
            BindClick(quickhack2Button, () =>
            {
                if (quickhackController != null) quickhackController.CastSlot(1);
            });
            BindClick(quickhack3Button, () =>
            {
                if (quickhackController != null) quickhackController.CastSlot(2);
            });
            BindClick(holoCommsButton, () =>
            {
                if (holoCommsUi != null)
                {
                    string npc = DistrictDefaultNpc(touchController != null ? touchController.CurrentDistrictId : CanonicalIds.DistrictUndermarket);
                    holoCommsUi.OpenForNpc(npc);
                }
            });
            BindClick(liveOpsButton, () =>
            {
                if (liveOpsUi != null) liveOpsUi.TogglePanel();
            });
            BindClick(districtSkyButton, () => Teleport(CanonicalIds.DistrictSkySpire));
            BindClick(districtUnderButton, () => Teleport(CanonicalIds.DistrictUndermarket));
            BindClick(districtDeadButton, () => Teleport(CanonicalIds.DistrictDeadTide));
        }

        private static void BindClick(Button btn, UnityEngine.Events.UnityAction action)
        {
            if (btn == null) return;
            btn.onClick.RemoveAllListeners();
            btn.onClick.AddListener(action);
        }

        private void Teleport(string districtId)
        {
            if (touchController != null)
            {
                touchController.TeleportToDistrict(districtId);
                ShowBanner(LocalizeDistrictName(districtId));
            }
        }

        private void Start()
        {
            ApplySafeArea();
            RefreshHud();
        }

        private void Update()
        {
            if (Screen.safeArea != _lastSafeArea)
            {
                ApplySafeArea();
            }

            if (_bannerTimer > 0f)
            {
                _bannerTimer -= Time.unscaledDeltaTime;
                if (_bannerTimer <= 0f && statusBannerText != null)
                {
                    statusBannerText.text = string.Empty;
                }
            }

            RefreshLiveMeters();
        }

        private void ApplySafeArea()
        {
            if (safeAreaRoot == null) return;
            Rect sa = Screen.safeArea;
            _lastSafeArea = sa;

            if (Screen.width <= 0 || Screen.height <= 0) return;

            Vector2 anchorMin = sa.position;
            Vector2 anchorMax = sa.position + sa.size;
            anchorMin.x /= Screen.width;
            anchorMin.y /= Screen.height;
            anchorMax.x /= Screen.width;
            anchorMax.y /= Screen.height;

            safeAreaRoot.anchorMin = anchorMin;
            safeAreaRoot.anchorMax = anchorMax;
            safeAreaRoot.offsetMin = Vector2.zero;
            safeAreaRoot.offsetMax = Vector2.zero;
        }

        private void RefreshHud()
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (langToggleLabel != null)
            {
                langToggleLabel.text = loader != null && loader.CurrentLanguage == "en" ? "EN / KR" : "KR / EN";
            }

            string distId = touchController != null ? touchController.CurrentDistrictId : CanonicalIds.DistrictUndermarket;
            if (districtText != null)
            {
                districtText.text = LocalizeDistrictName(distId);
            }

            UpdateQuickhackLabels();
            RefreshLiveMeters();
        }

        private void RefreshLiveMeters()
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            PlayerState p = loader != null ? loader.Player : null;
            if (p != null)
            {
                if (hpBar != null) hpBar.value = p.MaxHp > 0f ? p.CurrentHp / p.MaxHp : 0f;
                if (ramBar != null) ramBar.value = p.MaxRam > 0f ? p.CurrentRam / p.MaxRam : 0f;
                if (corruptionBar != null) corruptionBar.value = p.BlackwallCorruption / PlayerState.MaxBlackwallCorruption;
            }

            if (touchController != null && elevationText != null)
            {
                int elev = Mathf.RoundToInt(touchController.transform.position.y);
                elevationText.text = (elev >= 0 ? "+" : "") + elev + "m";
            }

            if (cameraRig != null && compassText != null)
            {
                float yaw = Mathf.Repeat(cameraRig.Yaw, 360f);
                string cardinal = yaw < 45f || yaw >= 315f ? "N" : (yaw < 135f ? "E" : (yaw < 225f ? "S" : "W"));
                compassText.text = cardinal + " " + Mathf.RoundToInt(yaw) + "°";
            }
        }

        private void UpdateQuickhackLabels()
        {
            UpdateQhLabel(0, quickhack1Label, "QH1");
            UpdateQhLabel(1, quickhack2Label, "QH2");
            UpdateQhLabel(2, quickhack3Label, "QH3");
        }

        private void UpdateQhLabel(int slot, Text label, string fallback)
        {
            if (label == null || quickhackController == null) return;
            string qhId = quickhackController.GetEquippedQuickhackId(slot);
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader != null && !string.IsNullOrEmpty(qhId))
            {
                QuickhackSO qh = loader.GetQuickhack(qhId);
                if (qh != null)
                {
                    label.text = loader.T(qh.nameKey);
                    return;
                }
            }
            label.text = fallback;
        }

        private void HandleDistrictChanged(string districtId)
        {
            if (districtText != null)
            {
                districtText.text = LocalizeDistrictName(districtId);
            }
            ShowBanner(LocalizeDistrictName(districtId));
        }

        private void HandleBlackwallWarning(float corruption)
        {
            ShowBanner("⚠ BLACKWALL " + Mathf.RoundToInt(corruption) + "%");
        }

        private void HandleLanguageChanged(string lang)
        {
            RefreshHud();
        }

        private void HandleWeaponHit(CombatHitResult res, EnemyAIController target)
        {
            if (res == null) return;
            ShowBanner((res.IsCrit ? "CRIT " : "HIT ") + res.FinalDamage + (res.IsParryCounter ? " PARRY!" : ""));
        }

        private void HandlePartnerSkill(PartnerSkillResult res)
        {
            if (res == null) return;
            ShowBanner(res.Success ? ("PARTNER: " + res.SkillId) : res.FailureReason);
        }

        private void HandleQuickhackCast(QuickhackCastResult res)
        {
            if (res == null) return;
            if (!res.Success)
            {
                ShowBanner(res.FailureReason);
                return;
            }
            string txt = res.PrimaryDamage > 0f ? ("HACK -" + Mathf.RoundToInt(res.PrimaryDamage)) : ("HACK: " + res.Effect);
            ShowBanner(txt);
        }

        private void ShowBanner(string message)
        {
            if (statusBannerText == null) return;
            statusBannerText.text = message;
            _bannerTimer = 2.6f;
        }

        private static string LocalizeDistrictName(string districtId)
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader != null)
            {
                DistrictSO d = loader.GetDistrict(districtId);
                if (d != null) return loader.T(d.nameKey);
            }
            return districtId;
        }

        private static string DistrictDefaultNpc(string districtId)
        {
            if (districtId == CanonicalIds.DistrictSkySpire) return CanonicalIds.NpcSeraKang;
            if (districtId == CanonicalIds.DistrictDeadTide) return CanonicalIds.NpcZeroMori;
            return CanonicalIds.NpcDocVoss;
        }
    }
}
