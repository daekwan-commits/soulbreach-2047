using System.Collections.Generic;
using Soulbreach.Core.Models;
using Soulbreach.Core.Narrative;
using Soulbreach.Runtime.Data;
using Soulbreach.Runtime.Network;
using UnityEngine;
using UnityEngine.UI;

namespace Soulbreach.Runtime.UI
{
    public class HoloCommsDialogueUI : MonoBehaviour
    {
        [Header("Overlay Root (Bottom 45%)")]
        [SerializeField] private GameObject panelRoot;
        [SerializeField] private Image portraitImage;
        [SerializeField] private Image factionAccentBar;
        [SerializeField] private Text speakerNameText;
        [SerializeField] private Text messageText;
        [SerializeField] private Text consequenceCueText;
        [SerializeField] private Image timerRingImage;
        [SerializeField] private RectTransform choicesContainer;
        [SerializeField] private Button closeButton;

        [Header("Events")]
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        private DialogueThreadDto _activeThread;
        private DialogueNodeDto _activeNode;
        private float _choiceTimerRemaining;
        private float _choiceTimerTotal;
        private Font _uiFont;
        private readonly List<GameObject> _spawnedButtons = new List<GameObject>();

        public void BindWidgets(
            GameObject root,
            Image portrait,
            Image accentBar,
            Text speakerTxt,
            Text msgTxt,
            Text cueTxt,
            Image timerRing,
            RectTransform choiceRoot,
            Button closeBtn,
            NarrativeEventChannelSO channel)
        {
            panelRoot = root;
            portraitImage = portrait;
            factionAccentBar = accentBar;
            speakerNameText = speakerTxt;
            messageText = msgTxt;
            consequenceCueText = cueTxt;
            timerRingImage = timerRing;
            choicesContainer = choiceRoot;
            closeButton = closeBtn;
            eventChannel = channel;
            if (messageText != null) _uiFont = messageText.font;
        }

        private void OnEnable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnDialogueRequested += OpenForNpc;
                eventChannel.OnLanguageChanged += HandleLanguageChanged;
            }
            if (closeButton != null)
            {
                closeButton.onClick.RemoveAllListeners();
                closeButton.onClick.AddListener(ClosePanel);
            }
        }

        private void OnDisable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnDialogueRequested -= OpenForNpc;
                eventChannel.OnLanguageChanged -= HandleLanguageChanged;
            }
        }

        private void Start()
        {
            if (messageText != null && _uiFont == null)
            {
                _uiFont = messageText.font;
            }
            if (panelRoot != null)
            {
                panelRoot.SetActive(false);
            }
        }

        private void Update()
        {
            if (panelRoot == null || !panelRoot.activeSelf || _activeNode == null || _choiceTimerTotal <= 0f)
            {
                return;
            }

            _choiceTimerRemaining -= Time.unscaledDeltaTime;
            if (timerRingImage != null)
            {
                timerRingImage.fillAmount = Mathf.Clamp01(_choiceTimerRemaining / _choiceTimerTotal);
            }

            if (_choiceTimerRemaining <= 0f)
            {
                _choiceTimerTotal = 0f;
                if (_activeNode.choices != null && _activeNode.choices.Count > 0)
                {
                    SelectChoice(_activeNode.choices[_activeNode.choices.Count - 1]);
                }
            }
        }

        public void OpenForNpc(string npcOrDialogueId)
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader == null)
            {
                return;
            }

            DialogueThreadDto thread = loader.FindDialogueById(npcOrDialogueId);
            if (thread == null)
            {
                thread = loader.FindDialogueForNpc(npcOrDialogueId);
            }
            if (thread == null)
            {
                return;
            }

            _activeThread = thread;
            if (panelRoot != null)
            {
                panelRoot.SetActive(true);
            }
            ShowNode(thread.FindNode(thread.entryNodeId));
        }

        public void ClosePanel()
        {
            _choiceTimerTotal = 0f;
            ClearChoiceButtons();
            if (panelRoot != null)
            {
                panelRoot.SetActive(false);
            }
        }

        private void HandleLanguageChanged(string lang)
        {
            if (panelRoot != null && panelRoot.activeSelf && _activeNode != null)
            {
                ShowNode(_activeNode);
            }
        }

        private void ShowNode(DialogueNodeDto node)
        {
            if (node == null)
            {
                ClosePanel();
                return;
            }

            _activeNode = node;
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader == null) return;

            string speakerId = node.speaker == "player" && _activeThread != null ? _activeThread.npcId : node.speaker;
            CharacterSO ch = loader.GetCharacter(speakerId);

            if (speakerNameText != null)
            {
                speakerNameText.text = ch != null ? loader.T(ch.nameKey) : speakerId;
            }

            if (portraitImage != null)
            {
                Sprite sp = loader.GetPortrait(speakerId);
                portraitImage.sprite = sp;
                portraitImage.enabled = sp != null;
            }

            if (factionAccentBar != null && ch != null)
            {
                FactionData faction = loader.GetFaction(ch.factionId);
                Color col;
                if (faction != null && !string.IsNullOrEmpty(faction.accentHex) && ColorUtility.TryParseHtmlString(faction.accentHex, out col))
                {
                    factionAccentBar.color = col;
                }
            }

            if (messageText != null)
            {
                messageText.text = loader.T(node.textKey);
            }

            _choiceTimerTotal = node.timedSec;
            _choiceTimerRemaining = node.timedSec;
            if (timerRingImage != null)
            {
                timerRingImage.gameObject.SetActive(node.timedSec > 0f);
                timerRingImage.fillAmount = 1f;
            }

            BuildChoiceButtons(node.choices);
        }

        private void BuildChoiceButtons(List<DialogueChoiceDto> choices)
        {
            ClearChoiceButtons();
            if (choicesContainer == null || choices == null) return;
            MasterDataLoader loader = MasterDataLoader.Instance;

            for (int i = 0; i < choices.Count; i++)
            {
                DialogueChoiceDto dto = choices[i];
                if (dto == null) continue;

                string label = loader != null ? loader.T(dto.textKey) : dto.id;
                string tag = BuildCheckTag(dto, loader != null && loader.CurrentLanguage == "en");
                if (!string.IsNullOrEmpty(tag))
                {
                    label = tag + " " + label;
                }

                GameObject btnGo = new GameObject("Choice_" + dto.id, typeof(RectTransform), typeof(Image), typeof(Button), typeof(LayoutElement));
                btnGo.transform.SetParent(choicesContainer, false);

                LayoutElement le = btnGo.GetComponent<LayoutElement>();
                le.preferredHeight = 56f;
                le.flexibleWidth = 1f;

                Image bg = btnGo.GetComponent<Image>();
                bg.color = !string.IsNullOrEmpty(dto.lifepathCheck)
                    ? new Color(0.14f, 0.34f, 0.48f, 0.94f)
                    : new Color(0.10f, 0.14f, 0.22f, 0.92f);

                Button btn = btnGo.GetComponent<Button>();
                DialogueChoiceDto captured = dto;
                btn.onClick.AddListener(() => SelectChoice(captured));

                GameObject txtGo = new GameObject("Label", typeof(RectTransform), typeof(Text));
                txtGo.transform.SetParent(btnGo.transform, false);
                RectTransform txtRt = txtGo.GetComponent<RectTransform>();
                txtRt.anchorMin = Vector2.zero;
                txtRt.anchorMax = Vector2.one;
                txtRt.offsetMin = new Vector2(14f, 4f);
                txtRt.offsetMax = new Vector2(-14f, -4f);

                Text txt = txtGo.GetComponent<Text>();
                txt.font = _uiFont != null ? _uiFont : Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
                txt.fontSize = 18;
                txt.color = Color.white;
                txt.alignment = TextAnchor.MiddleLeft;
                txt.text = label;

                _spawnedButtons.Add(btnGo);
            }
        }

        private void SelectChoice(DialogueChoiceDto dto)
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader == null || loader.Player == null || dto == null) return;

            ChoiceDefinition def = dto.ToCoreChoice();
            ChoiceResult result = ConsequenceWebEngine.ApplyChoice(loader.Player, def);

            if (consequenceCueText != null)
            {
                if (result.Applied)
                {
                    string flagNote = result.FlagsAdded.Count > 0 ? ("FLAG: " + string.Join(", ", result.FlagsAdded)) : "TRUST UPDATED";
                    consequenceCueText.text = flagNote;
                }
                else
                {
                    consequenceCueText.text = result.FailureReason;
                }
            }

            if (LiveOpsClient.Instance != null && _activeThread != null && _activeNode != null)
            {
                LiveOpsClient.Instance.SubmitNarrativeChoice(_activeThread.id, _activeNode.id, dto.id, null, null);
            }

            if (eventChannel != null)
            {
                eventChannel.RaiseChoiceApplied(result);
                eventChannel.RaisePlayerStateChanged();
            }

            if (!string.IsNullOrEmpty(dto.nextNodeId) && _activeThread != null)
            {
                ShowNode(_activeThread.FindNode(dto.nextNodeId));
            }
            else
            {
                ClosePanel();
            }
        }

        private void ClearChoiceButtons()
        {
            for (int i = 0; i < _spawnedButtons.Count; i++)
            {
                if (_spawnedButtons[i] != null)
                {
                    Destroy(_spawnedButtons[i]);
                }
            }
            _spawnedButtons.Clear();
        }

        private static string BuildCheckTag(DialogueChoiceDto dto, bool isEnglish)
        {
            string tag = string.Empty;
            if (!string.IsNullOrEmpty(dto.lifepathCheck))
            {
                if (dto.lifepathCheck == CanonicalIds.LifepathCorpoAuditor)
                    tag += isEnglish ? "[CORPO AUDITOR]" : "[기업 감사관]";
                else if (dto.lifepathCheck == CanonicalIds.LifepathStreetFixer)
                    tag += isEnglish ? "[STREET FIXER]" : "[스트리트 픽서]";
                else if (dto.lifepathCheck == CanonicalIds.LifepathBlackwallDiver)
                    tag += isEnglish ? "[BLACKWALL DIVER]" : "[블랙월 다이버]";
            }
            if (dto.statCheck != null && !string.IsNullOrEmpty(dto.statCheck.stat))
            {
                tag += " [" + dto.statCheck.stat.ToUpperInvariant() + " DC" + dto.statCheck.dc + "]";
            }
            return tag.Trim();
        }
    }
}
