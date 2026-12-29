using System;
using System.Collections.Generic;
using Soulbreach.Core.Models;
using Soulbreach.Core.Netrunning;
using UnityEngine;

namespace Soulbreach.Runtime.Combat
{
    public enum EnemyAIState
    {
        Patrol = 0,
        Alert = 1,
        Combat = 2,
        Hacked = 3,
        Hijacked = 4,
        Defeated = 5
    }

    public class EnemyAIController : MonoBehaviour
    {
        [Header("Identity & Stats")]
        [SerializeField] private string enemyId = "en_watch_drone";
        [SerializeField] private float maxHp = 180f;
        [SerializeField] private float armor = 35f;
        [SerializeField] private bool isMechanical = true;

        [Header("Patrol & Detection")]
        [SerializeField] private float patrolSpeed = 2.6f;
        [SerializeField] private float patrolRadius = 5.5f;
        [SerializeField] private float detectRange = 16f;
        [SerializeField] private float attackRange = 9f;
        [SerializeField] private float attackCooldown = 2.4f;

        [Header("VFX")]
        [SerializeField] private Renderer bodyRenderer;

        public EnemyAIState CurrentState { get; private set; } = EnemyAIState.Patrol;
        public TargetStats TargetStats { get; private set; } = new TargetStats();
        public EnemyHackState HackState { get; private set; } = new EnemyHackState();
        public bool IsAlive => HackState.IsAlive() && TargetStats.CurrentHp > 0f;
        public bool IsAttackingTelegraphed { get; private set; }

        public event Action<int, bool> OnDamaged;
        public event Action<EnemyAIController> OnDefeated;

        private Vector3 _homePosition;
        private float _patrolAngle;
        private float _attackTimer;
        private float _flashTimer;
        private Transform _playerTransform;
        private Color _originalColor = Color.white;
        private MaterialPropertyBlock _mpb;
        private readonly List<EnemyHackState> _singleList = new List<EnemyHackState>(1);

        private void Awake()
        {
            _homePosition = transform.position;
            _patrolAngle = UnityEngine.Random.Range(0f, Mathf.PI * 2f);
            _mpb = new MaterialPropertyBlock();

            if (bodyRenderer == null)
            {
                bodyRenderer = GetComponentInChildren<Renderer>();
            }
            if (bodyRenderer != null && bodyRenderer.sharedMaterial != null && bodyRenderer.sharedMaterial.HasProperty("_BaseColor"))
            {
                _originalColor = bodyRenderer.sharedMaterial.GetColor("_BaseColor");
            }

            TargetStats = new TargetStats
            {
                TargetId = enemyId + "_" + GetInstanceID(),
                MaxHp = maxHp,
                CurrentHp = maxHp,
                Armor = armor,
                Evasion = 0.08f,
                IsMechanical = isMechanical
            };

            HackState = new EnemyHackState
            {
                TargetId = TargetStats.TargetId,
                MaxHp = maxHp,
                CurrentHp = maxHp,
                Armor = armor,
                IsMechanical = isMechanical
            };

            _singleList.Add(HackState);
        }

        private void Start()
        {
#if UNITY_2022_2_OR_NEWER
            Soulbreach.Runtime.Player.PortraitTouchController p = UnityEngine.Object.FindAnyObjectByType<Soulbreach.Runtime.Player.PortraitTouchController>();
            if (p != null)
            {
                _playerTransform = p.transform;
            }
#endif
        }

        public void Configure(string id, float hp, float arm, bool mechanical)
        {
            enemyId = id;
            maxHp = hp;
            armor = arm;
            isMechanical = mechanical;
            TargetStats.MaxHp = hp;
            TargetStats.CurrentHp = hp;
            TargetStats.Armor = arm;
            TargetStats.IsMechanical = mechanical;
            HackState.MaxHp = hp;
            HackState.CurrentHp = hp;
            HackState.Armor = arm;
            HackState.IsMechanical = mechanical;
        }

        private void Update()
        {
            if (CurrentState == EnemyAIState.Defeated)
            {
                return;
            }

            float dt = Time.deltaTime;
            QuickhackEngine.TickTargets(_singleList, dt);
            SyncFromHackState();

            if (_flashTimer > 0f)
            {
                _flashTimer -= dt;
                if (_flashTimer <= 0f)
                {
                    RestoreTint();
                }
            }

            if (HackState.IsHijacked)
            {
                CurrentState = EnemyAIState.Hijacked;
                ApplyTint(new Color(0.22f, 0.95f, 0.55f, 1f));
                return;
            }

            if (HackState.IsControlled || HackState.IsStealthBlinded)
            {
                CurrentState = EnemyAIState.Hacked;
                ApplyTint(new Color(0.66f, 0.33f, 0.97f, 1f));
                return;
            }

            if (_playerTransform == null)
            {
                UpdatePatrol(dt);
                return;
            }

            float dist = Vector3.Distance(transform.position, _playerTransform.position);
            if (dist <= attackRange)
            {
                CurrentState = EnemyAIState.Combat;
                UpdateCombat(dt);
            }
            else if (dist <= detectRange)
            {
                CurrentState = EnemyAIState.Alert;
                Vector3 dir = _playerTransform.position - transform.position;
                dir.y = 0f;
                if (dir.sqrMagnitude > 0.01f)
                {
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), 5f * dt);
                    transform.position += dir.normalized * (patrolSpeed * 1.15f * dt);
                }
                IsAttackingTelegraphed = false;
            }
            else
            {
                CurrentState = EnemyAIState.Patrol;
                UpdatePatrol(dt);
                IsAttackingTelegraphed = false;
            }
        }

        private void UpdatePatrol(float dt)
        {
            _patrolAngle += dt * 0.45f;
            Vector3 desired = _homePosition + new Vector3(Mathf.Cos(_patrolAngle) * patrolRadius, 0f, Mathf.Sin(_patrolAngle) * patrolRadius);
            Vector3 delta = desired - transform.position;
            delta.y = 0f;
            if (delta.sqrMagnitude > 0.05f)
            {
                transform.position += delta.normalized * (patrolSpeed * dt);
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(delta.normalized), 4f * dt);
            }
        }

        private void UpdateCombat(float dt)
        {
            Vector3 look = _playerTransform.position - transform.position;
            look.y = 0f;
            if (look.sqrMagnitude > 0.01f)
            {
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(look), 7f * dt);
            }

            _attackTimer += dt;
            IsAttackingTelegraphed = _attackTimer >= attackCooldown - 0.65f;
            if (_attackTimer >= attackCooldown)
            {
                _attackTimer = 0f;
                IsAttackingTelegraphed = false;
                Soulbreach.Runtime.Data.MasterDataLoader loader = Soulbreach.Runtime.Data.MasterDataLoader.Instance;
                if (loader != null && loader.Player != null)
                {
                    loader.Player.CurrentHp = Mathf.Max(1f, loader.Player.CurrentHp - 4f);
                }
            }
        }

        public void ApplyDamage(int amount, bool isCrit)
        {
            if (CurrentState == EnemyAIState.Defeated || amount <= 0)
            {
                return;
            }

            HackState.ApplyDamage(amount);
            TargetStats.CurrentHp = HackState.CurrentHp;

            _flashTimer = 0.14f;
            ApplyTint(isCrit ? new Color(1f, 0.82f, 0.25f, 1f) : new Color(1f, 0.25f, 0.4f, 1f));

            Action<int, bool> handler = OnDamaged;
            if (handler != null)
            {
                handler.Invoke(amount, isCrit);
            }

            if (!HackState.IsAlive())
            {
                HandleDefeated();
            }
        }

        public void SyncFromHackState()
        {
            TargetStats.CurrentHp = HackState.CurrentHp;
            TargetStats.WeakpointsRevealed = HackState.WeakpointsRevealed;
            TargetStats.IsSuppressed = HackState.IsSuppressed;
            if (!HackState.IsAlive() && CurrentState != EnemyAIState.Defeated)
            {
                HandleDefeated();
            }
        }

        private void HandleDefeated()
        {
            CurrentState = EnemyAIState.Defeated;
            IsAttackingTelegraphed = false;
            ApplyTint(new Color(0.15f, 0.15f, 0.18f, 1f));
            Action<EnemyAIController> handler = OnDefeated;
            if (handler != null)
            {
                handler.Invoke(this);
            }
            gameObject.SetActive(false);
        }

        private void ApplyTint(Color col)
        {
            if (bodyRenderer == null) return;
            bodyRenderer.GetPropertyBlock(_mpb);
            _mpb.SetColor("_BaseColor", col);
            bodyRenderer.SetPropertyBlock(_mpb);
        }

        private void RestoreTint()
        {
            ApplyTint(_originalColor);
        }
    }
}
