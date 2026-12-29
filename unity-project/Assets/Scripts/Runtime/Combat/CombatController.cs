using System;
using System.Collections.Generic;
using Soulbreach.Core.Combat;
using Soulbreach.Core.Models;
using Soulbreach.Runtime.Data;
using Soulbreach.Runtime.Player;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Soulbreach.Runtime.Combat
{
    public class CombatController : MonoBehaviour
    {
        [Header("Auto-Lock Aim Assist (Mobile One-Handed)")]
        [SerializeField] private float lockRange = 36f;
        [SerializeField] private float katanaRange = 5.5f;
        [SerializeField] private LayerMask enemyLayerMask = ~0;

        [Header("Active Weapon")]
        [SerializeField] private WeaponClass equippedWeaponClass = WeaponClass.Smart;
        [SerializeField] private float baseWeaponDamage = 32f;

        [Header("References")]
        [SerializeField] private PortraitTouchController touchController;
        [SerializeField] private CameraRigController cameraRig;
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        public EnemyAIController LockedTarget { get; private set; }
        public float PartnerCooldownRemaining { get; private set; }
        public WeaponClass EquippedWeaponClass => equippedWeaponClass;

        public event Action<CombatHitResult, EnemyAIController> OnWeaponHit;
        public event Action<PartnerSkillResult> OnPartnerSkillCast;

        private float _fireCooldown;
        private float _dashCooldown;
        private readonly List<PartnerSkillSpec> _partnerSpecs = CombatResolver.CreateDefaultPartnerSkillSpecs();
        private readonly CombatContext _combatContext = new CombatContext();

        private void Awake()
        {
            if (touchController == null)
            {
                touchController = GetComponent<PortraitTouchController>();
            }
            if (cameraRig == null && Camera.main != null)
            {
                cameraRig = Camera.main.GetComponent<CameraRigController>();
            }
        }

        public void SetReferences(PortraitTouchController touch, CameraRigController cam, NarrativeEventChannelSO channel)
        {
            touchController = touch;
            cameraRig = cam;
            eventChannel = channel;
        }

        private void Update()
        {
            float dt = Time.unscaledDeltaTime;
            if (_fireCooldown > 0f) _fireCooldown = Mathf.Max(0f, _fireCooldown - dt);
            if (_dashCooldown > 0f) _dashCooldown = Mathf.Max(0f, _dashCooldown - dt);
            if (PartnerCooldownRemaining > 0f) PartnerCooldownRemaining = Mathf.Max(0f, PartnerCooldownRemaining - dt);

            UpdateAutoLockTarget();

            if (Keyboard.current != null)
            {
                if (Keyboard.current.spaceKey.wasPressedThisFrame)
                {
                    TriggerKatanaDash();
                }
                if (Keyboard.current.eKey.wasPressedThisFrame)
                {
                    TriggerPartnerSkill();
                }
                if (Keyboard.current.fKey.wasPressedThisFrame)
                {
                    FireActiveWeapon();
                }
                if (Keyboard.current.rKey.wasPressedThisFrame)
                {
                    CycleWeaponClass();
                }
            }
        }

        public void CycleWeaponClass()
        {
            int next = ((int)equippedWeaponClass + 1) % 4;
            equippedWeaponClass = (WeaponClass)next;
        }

        public void SetWeaponClass(WeaponClass weaponClass)
        {
            equippedWeaponClass = weaponClass;
        }

        public EnemyAIController UpdateAutoLockTarget()
        {
            EnemyAIController best = null;
            float bestScore = float.MaxValue;
            Vector3 myPos = transform.position;
            Vector3 myFwd = transform.forward;

#if UNITY_2022_2_OR_NEWER
            EnemyAIController[] enemies = UnityEngine.Object.FindObjectsByType<EnemyAIController>(FindObjectsSortMode.None);
#else
            EnemyAIController[] enemies = new EnemyAIController[0];
#endif
            for (int i = 0; i < enemies.Length; i++)
            {
                EnemyAIController enemy = enemies[i];
                if (enemy == null || !enemy.IsAlive)
                {
                    continue;
                }

                Vector3 delta = enemy.transform.position - myPos;
                float dist = delta.magnitude;
                if (dist > lockRange)
                {
                    continue;
                }

                float angle = Vector3.Angle(myFwd, delta);
                float score = dist + (angle * 0.25f);
                if (score < bestScore)
                {
                    bestScore = score;
                    best = enemy;
                }
            }

            LockedTarget = best;
            return best;
        }

        public void FireActiveWeapon()
        {
            if (_fireCooldown > 0f)
            {
                return;
            }

            EnemyAIController target = LockedTarget;
            if (target == null || !target.IsAlive)
            {
                target = UpdateAutoLockTarget();
            }

            _fireCooldown = equippedWeaponClass == WeaponClass.Power ? 0.22f : 0.30f;

            if (cameraRig != null)
            {
                cameraRig.AddRecoil(equippedWeaponClass == WeaponClass.Tech ? 1.8f : 0.9f, 0.14f);
            }

            if (target == null)
            {
                return;
            }

            WeaponStats weapon = BuildWeaponStats(equippedWeaponClass);
            AttackContext ctx = new AttackContext
            {
                IsAutoLocked = equippedWeaponClass == WeaponClass.Smart,
                IsChargedShot = equippedWeaponClass == WeaponClass.Tech,
                IsRicochet = equippedWeaponClass == WeaponClass.Power && UnityEngine.Random.value < 0.35f,
                IsWeakpointHit = target.HackState.WeakpointsRevealed || UnityEngine.Random.value < 0.25f,
                IsSandevistanActive = touchController != null && touchController.IsSandevistanActive,
                CritRoll = UnityEngine.Random.value,
                RicochetRoll = UnityEngine.Random.value
            };

            CombatHitResult result = CombatResolver.ResolveHit(weapon, target.TargetStats, ctx);
            target.ApplyDamage(result.FinalDamage, result.IsCrit);

            if (result.IsCrit && cameraRig != null)
            {
                cameraRig.TriggerHitStop(0.04f);
            }

            Action<CombatHitResult, EnemyAIController> handler = OnWeaponHit;
            if (handler != null)
            {
                handler.Invoke(result, target);
            }
        }

        public void TriggerKatanaDash()
        {
            if (_dashCooldown > 0f)
            {
                return;
            }

            _dashCooldown = 1.1f;
            EnemyAIController target = LockedTarget != null && LockedTarget.IsAlive ? LockedTarget : UpdateAutoLockTarget();
            Vector3 dashDir = transform.forward;
            if (target != null)
            {
                dashDir = (target.transform.position - transform.position).normalized;
            }

            if (touchController != null)
            {
                touchController.TriggerDash(dashDir, 0.20f);
            }

            if (target != null && Vector3.Distance(transform.position, target.transform.position) <= katanaRange + 4f)
            {
                WeaponStats katana = BuildWeaponStats(WeaponClass.Katana);
                AttackContext ctx = new AttackContext
                {
                    IsDashStrike = true,
                    IsParryCounter = target.IsAttackingTelegraphed,
                    IsSandevistanActive = touchController != null && touchController.IsSandevistanActive,
                    CritRoll = UnityEngine.Random.value
                };

                CombatHitResult result = CombatResolver.ResolveHit(katana, target.TargetStats, ctx);
                target.ApplyDamage(result.FinalDamage, result.IsCrit || result.IsParryCounter);
                if (cameraRig != null)
                {
                    cameraRig.TriggerHitStop(0.06f);
                    cameraRig.AddRecoil(0.5f, 0.22f);
                }

                Action<CombatHitResult, EnemyAIController> handler = OnWeaponHit;
                if (handler != null)
                {
                    handler.Invoke(result, target);
                }
            }
        }

        public PartnerSkillResult TriggerPartnerSkill()
        {
            if (PartnerCooldownRemaining > 0f)
            {
                return null;
            }

            MasterDataLoader loader = MasterDataLoader.Instance;
            PlayerState player = loader != null ? loader.Player : new PlayerState();
            string partnerId = player.ActivePartnerId;

            PartnerSkillSpec chosenSpec = FindSpecForPartner(partnerId);
            if (chosenSpec == null)
            {
                chosenSpec = _partnerSpecs[0];
            }

            _combatContext.Player = player;
            _combatContext.Targets.Clear();
            _combatContext.PrimaryTarget = null;

#if UNITY_2022_2_OR_NEWER
            EnemyAIController[] enemies = UnityEngine.Object.FindObjectsByType<EnemyAIController>(FindObjectsSortMode.None);
#else
            EnemyAIController[] enemies = new EnemyAIController[0];
#endif
            for (int i = 0; i < enemies.Length; i++)
            {
                if (enemies[i] != null && enemies[i].IsAlive)
                {
                    _combatContext.Targets.Add(enemies[i].HackState);
                }
            }

            if (LockedTarget != null && LockedTarget.IsAlive)
            {
                _combatContext.PrimaryTarget = LockedTarget.HackState;
            }

            PartnerSkillResult res = CombatResolver.ResolvePartnerSkill(chosenSpec, _combatContext);
            if (res.Success)
            {
                PartnerCooldownRemaining = chosenSpec.CooldownSeconds;
                // Sync enemy visuals with core HP mutation
                for (int i = 0; i < enemies.Length; i++)
                {
                    if (enemies[i] != null)
                    {
                        enemies[i].SyncFromHackState();
                    }
                }
                if (eventChannel != null)
                {
                    eventChannel.RaisePlayerStateChanged();
                }
            }

            Action<PartnerSkillResult> handler = OnPartnerSkillCast;
            if (handler != null)
            {
                handler.Invoke(res);
            }

            return res;
        }

        private PartnerSkillSpec FindSpecForPartner(string partnerId)
        {
            for (int i = 0; i < _partnerSpecs.Count; i++)
            {
                if (string.Equals(_partnerSpecs[i].PartnerNpcId, partnerId, StringComparison.Ordinal))
                {
                    return _partnerSpecs[i];
                }
            }
            return null;
        }

        private WeaponStats BuildWeaponStats(WeaponClass cls)
        {
            return new WeaponStats
            {
                WeaponId = "wpn_" + cls.ToString().ToLowerInvariant(),
                WeaponClass = cls,
                BaseDamage = cls == WeaponClass.Katana ? baseWeaponDamage * 1.4f : baseWeaponDamage,
                CritChance = cls == WeaponClass.Katana ? 0.25f : 0.18f,
                CritMultiplier = 1.6f,
                WeakpointMultiplier = 1.6f,
                ArmorPenetration = cls == WeaponClass.Tech ? 0.20f : 0.05f,
                SmartLockBonus = 0.20f
            };
        }
    }
}
