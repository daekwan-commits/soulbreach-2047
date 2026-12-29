using Soulbreach.Runtime.Data;
using UnityEngine;

namespace Soulbreach.Runtime.UI
{
    public class NpcHoloKiosk : MonoBehaviour
    {
        [SerializeField] private string npcId;
        [SerializeField] private string districtId;
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        public string NpcId => npcId;
        public string DistrictId => districtId;

        public void Configure(string characterId, string targetDistrictId, NarrativeEventChannelSO channel)
        {
            npcId = characterId;
            districtId = targetDistrictId;
            eventChannel = channel;
        }

        public void RequestInteract()
        {
            if (eventChannel != null && !string.IsNullOrEmpty(npcId))
            {
                eventChannel.RaiseDialogueRequested(npcId);
            }
        }
    }
}
