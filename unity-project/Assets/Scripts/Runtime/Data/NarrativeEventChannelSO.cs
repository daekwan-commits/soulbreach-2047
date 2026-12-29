using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;
using UnityEngine;

namespace Soulbreach.Runtime.Data
{
    [CreateAssetMenu(fileName = "NarrativeEventChannelSO", menuName = "SOULBREACH/Events/Narrative Event Channel")]
    public class NarrativeEventChannelSO : ScriptableObject
    {
        private static readonly List<NarrativeEventChannelSO> ActiveChannels = new List<NarrativeEventChannelSO>();

        public event Action<string> OnDialogueRequested;
        public event Action<ChoiceResult> OnChoiceApplied;
        public event Action<string> OnDistrictChanged;
        public event Action<float> OnBlackwallWarning;
        public event Action OnPlayerStateChanged;
        public event Action<string> OnLanguageChanged;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStaticState()
        {
            for (int i = 0; i < ActiveChannels.Count; i++)
            {
                NarrativeEventChannelSO channel = ActiveChannels[i];
                if (channel != null)
                {
                    channel.ClearAllListeners();
                }
            }
            ActiveChannels.Clear();
        }

        private void OnEnable()
        {
            if (!ActiveChannels.Contains(this))
            {
                ActiveChannels.Add(this);
            }
        }

        private void OnDisable()
        {
            ActiveChannels.Remove(this);
        }

        public void ClearAllListeners()
        {
            OnDialogueRequested = null;
            OnChoiceApplied = null;
            OnDistrictChanged = null;
            OnBlackwallWarning = null;
            OnPlayerStateChanged = null;
            OnLanguageChanged = null;
        }

        public void RaiseDialogueRequested(string npcOrDialogueId)
        {
            Action<string> handler = OnDialogueRequested;
            if (handler != null)
            {
                handler.Invoke(npcOrDialogueId);
            }
        }

        public void RaiseChoiceApplied(ChoiceResult result)
        {
            Action<ChoiceResult> handler = OnChoiceApplied;
            if (handler != null)
            {
                handler.Invoke(result);
            }
        }

        public void RaiseDistrictChanged(string districtId)
        {
            Action<string> handler = OnDistrictChanged;
            if (handler != null)
            {
                handler.Invoke(districtId);
            }
        }

        public void RaiseBlackwallWarning(float corruptionLevel)
        {
            Action<float> handler = OnBlackwallWarning;
            if (handler != null)
            {
                handler.Invoke(corruptionLevel);
            }
        }

        public void RaisePlayerStateChanged()
        {
            Action handler = OnPlayerStateChanged;
            if (handler != null)
            {
                handler.Invoke();
            }
        }

        public void RaiseLanguageChanged(string langCode)
        {
            Action<string> handler = OnLanguageChanged;
            if (handler != null)
            {
                handler.Invoke(langCode);
            }
        }
    }
}
