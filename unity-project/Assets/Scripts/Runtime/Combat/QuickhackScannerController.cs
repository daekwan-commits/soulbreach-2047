using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;
using Soulbreach.Core.Netrunning;
using Soulbreach.Runtime.Data;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Soulbreach.Runtime.Combat
{
    public class QuickhackScannerController : MonoBehaviour
    {
        [Header("Scanner Slow-Mo")]
        [SerializeField] private float scanTimeScale = 0.25f;

        [Header("References")]
        [SerializeField] private CombatController combatController;
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        public bool IsScanning { get; private set; }
        public QuickhackRuntimeState RuntimeState { get; private set; } = new QuickhackRuntimeState();

        public event Action<QuickhackCastResult> OnQuickhackCast;
        public event Action<bool> OnScanModeChanged;

        private float _previousTimeScale = 1f;

        private void Awake()
        {
            if (combatController == null)
            {
                combatController = GetComponent<CombatController>();
            }
        }

        public void SetReferences(CombatController combat, NarrativeEventChannelSO channel)
        {
            combatController = combat;
            eventChannel = channel;
        }

        private void OnDisable()
        {
            if (IsScanning)
            {
                SetScanMode(false);
            }
        }

        private void Update()
        {
            float dt = Time.unscaledDeltaTime;
            MasterDataLoader loader = MasterDataLoader.Instance;
            PlayerState player = loader != null ? loader.Player : null;

            if (player != null)
            {
                QuickhackEngine.RegenerateRam(player, Time.deltaTime, 0.2f);
            }

            QuickhackEngine.TickRuntimeState(RuntimeState, dt);

            if (Keyboard.current != null)
            {
                if (Keyboard.current.digit1Key.wasPressedThisFrame) CastSlot(0);
                if (Keyboard.current.digit2Key.wasPressedThisFrame) CastSlot(1);
                if (Keyboard.current.digit3Key.wasPressedThisFrame) CastSlot(2);
                if (Keyboard.current.tabKey.wasPressedThisFrame) ToggleScanMode();
            }
        }

        public void ToggleScanMode()
        {
            SetScanMode(!IsScanning);
        }

        public void SetScanMode(bool active)
        {
            if (IsScanning == active)
            {
                return;
            }

            IsScanning = active;
            if (active)
            {
                _previousTimeScale = Time.timeScale > 0.05f ? Time.timeScale : 1f;
                Time.timeScale = scanTimeScale;
            }
            else
            {
                Time.timeScale = _previousTimeScale;
            }

            Action<bool> handler = OnScanModeChanged;
            if (handler != null)
            {
                handler.Invoke(active);
            }
        }

        public float GetSlotCooldown(int slotIndex)
        {
            string qhId = GetEquippedQuickhackId(slotIndex);
            return string.IsNullOrEmpty(qhId) ? 0f : RuntimeState.GetCooldown(qhId);
        }

        public string GetEquippedQuickhackId(int slotIndex)
        {
            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader != null && loader.Player != null && loader.Player.EquippedQuickhacks != null)
            {
                if (slotIndex >= 0 && slotIndex < loader.Player.EquippedQuickhacks.Count)
                {
                    return loader.Player.EquippedQuickhacks[slotIndex];
                }
            }

            switch (slotIndex)
            {
                case 0: return "qh_overheat";
                case 1: return "qh_short_circuit";
                case 2: return "qh_optic_reboot";
                default: return null;
            }
        }

        public QuickhackCastResult CastSlot(int slotIndex)
        {
            string qhId = GetEquippedQuickhackId(slotIndex);
            if (string.IsNullOrEmpty(qhId))
            {
                return null;
            }

            MasterDataLoader loader = MasterDataLoader.Instance;
            if (loader == null || loader.Player == null)
            {
                return null;
            }

            QuickhackSO so = loader.GetQuickhack(qhId);
            QuickhackSpec spec = so != null ? so.ToCoreSpec() : BuildFallbackSpec(qhId);

            EnemyAIController primaryEnemy = combatController != null ? combatController.LockedTarget : null;
            if (primaryEnemy == null && combatController != null)
            {
                primaryEnemy = combatController.UpdateAutoLockTarget();
            }

            List<EnemyHackState> nearby = new List<EnemyHackState>();
#if UNITY_2022_2_OR_NEWER
            EnemyAIController[] enemies = UnityEngine.Object.FindObjectsByType<EnemyAIController>(FindObjectsSortMode.None);
#else
            EnemyAIController[] enemies = new EnemyAIController[0];
#endif
            for (int i = 0; i < enemies.Length; i++)
            {
                if (enemies[i] != null && enemies[i].IsAlive)
                {
                    nearby.Add(enemies[i].HackState);
                }
            }

            EnemyHackState primaryState = primaryEnemy != null ? primaryEnemy.HackState : null;
            QuickhackCastResult res = QuickhackEngine.CastQuickhack(
                spec,
                loader.Player,
                primaryState,
                nearby,
                RuntimeState,
                0.1f,
                spec.CanCascade);

            if (res.Success)
            {
                for (int i = 0; i < enemies.Length; i++)
                {
                    if (enemies[i] != null)
                    {
                        enemies[i].SyncFromHackState();
                    }
                }

                if (res.BlackwallWarningTriggered && eventChannel != null)
                {
                    eventChannel.RaiseBlackwallWarning(res.CurrentCorruption);
                }
                if (eventChannel != null)
                {
                    eventChannel.RaisePlayerStateChanged();
                }
            }

            Action<QuickhackCastResult> handler = OnQuickhackCast;
            if (handler != null)
            {
                handler.Invoke(res);
            }

            return res;
        }

        private static QuickhackSpec BuildFallbackSpec(string qhId)
        {
            return new QuickhackSpec
            {
                QuickhackId = qhId,
                Effect = qhId.Contains("optic") ? QuickhackEffect.Control : QuickhackEffect.Damage,
                RamCost = 2f,
                BaseUploadTimeSeconds = 1.0f,
                CooldownSeconds = 5f,
                Power = 65f,
                DurationSeconds = 5f
            };
        }
    }
}
