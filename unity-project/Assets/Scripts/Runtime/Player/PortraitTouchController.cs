using Soulbreach.Core.Models;
using Soulbreach.Runtime.Data;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.EnhancedTouch;
using Touch = UnityEngine.InputSystem.EnhancedTouch.Touch;

namespace Soulbreach.Runtime.Player
{
    [RequireComponent(typeof(CharacterController))]
    public class PortraitTouchController : MonoBehaviour
    {
        [Header("Movement")]
        [SerializeField] private float moveSpeed = 7.5f;
        [SerializeField] private float sprintMultiplier = 1.4f;
        [SerializeField] private float turnSpeed = 12f;
        [SerializeField] private float gravity = -19.62f;
        [SerializeField] private float autoNavStopDistance = 1.2f;

        [Header("9:16 Portrait Ergonomics")]
        [Range(0.15f, 0.5f)]
        [SerializeField] private float lowerThumbZoneRatio = 0.35f;
        [SerializeField] private float floatingStickRadiusPx = 110f;

        [Header("Sandevistan")]
        [SerializeField] private float sandevistanTimeScale = 0.35f;
        [SerializeField] private float sandevistanDuration = 5.0f;
        [SerializeField] private float sandevistanCooldown = 8.0f;

        [Header("References")]
        [SerializeField] private Camera playerCamera;
        [SerializeField] private NarrativeEventChannelSO eventChannel;
        [SerializeField] private Transform[] districtSpawnPoints;

        public bool IsSandevistanActive { get; private set; }
        public float SandevistanCooldownRemaining { get; private set; }
        public float SandevistanRemaining { get; private set; }
        public bool IsControlSuspended { get; set; }
        public Vector2 MoveInput { get; private set; }
        public bool HasAutoNavTarget { get; private set; }
        public Vector3 AutoNavTarget { get; private set; }
        public string CurrentDistrictId { get; private set; } = CanonicalIds.DistrictUndermarket;

        private CharacterController _cc;
        private Vector3 _velocity;
        private bool _hasActiveTouchStick;
        private int _stickFingerId = -1;
        private Vector2 _stickOriginPx;
        private Vector2 _touchStickDelta;
        private bool _dashImpulsePending;
        private Vector3 _dashDirection;
        private float _dashTimer;
        private float _baseFixedDeltaTime = 0.02f;

        public event System.Action<Vector2, Vector2, bool> OnFloatingStickUpdated;
        public event System.Action<bool> OnSandevistanToggled;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void ResetStaticTimeScale()
        {
            Time.timeScale = 1f;
            Time.fixedDeltaTime = 0.02f;
        }

        private void Awake()
        {
            _cc = GetComponent<CharacterController>();
            _baseFixedDeltaTime = Time.fixedDeltaTime > 0f ? Time.fixedDeltaTime : 0.02f;
            if (playerCamera == null)
            {
                playerCamera = Camera.main;
            }
        }

        private void OnEnable()
        {
            EnhancedTouchSupport.Enable();
        }

        private void OnDisable()
        {
            if (IsSandevistanActive)
            {
                SetSandevistan(false);
            }
            EnhancedTouchSupport.Disable();
        }

        public void SetReferences(Camera cam, NarrativeEventChannelSO channel, Transform[] spawns)
        {
            playerCamera = cam;
            eventChannel = channel;
            districtSpawnPoints = spawns;
        }

        private void Update()
        {
            float unscaledDt = Time.unscaledDeltaTime;
            UpdateSandevistan(unscaledDt);
            UpdateDistrictFromElevation();

            if (IsControlSuspended)
            {
                MoveInput = Vector2.zero;
                return;
            }

            Vector2 stickInput = ReadCombinedMoveInput();
            MoveInput = stickInput;

            if (stickInput.sqrMagnitude > 0.04f)
            {
                HasAutoNavTarget = false;
            }

            HandleTapToAutoNav();

            // Movement runs slightly faster in player perception during Sandevistan.
            float moveDt = IsSandevistanActive ? unscaledDt * 0.72f : Time.deltaTime;
            ApplyMovement(stickInput, moveDt);
        }

        private Vector2 ReadCombinedMoveInput()
        {
            Vector2 combined = Vector2.zero;

            // 1. Mobile lower-35% floating thumbstick
            bool foundStickTouch = false;
            for (int i = 0; i < Touch.activeTouches.Count; i++)
            {
                Touch t = Touch.activeTouches[i];
                if (!_hasActiveTouchStick && t.phase == UnityEngine.InputSystem.TouchPhase.Began)
                {
                    if (t.screenPosition.y <= Screen.height * lowerThumbZoneRatio && t.screenPosition.x <= Screen.width * 0.55f)
                    {
                        if (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject(t.touchId))
                        {
                            _hasActiveTouchStick = true;
                            _stickFingerId = t.touchId;
                            _stickOriginPx = t.screenPosition;
                            _touchStickDelta = Vector2.zero;
                        }
                    }
                }

                if (_hasActiveTouchStick && t.touchId == _stickFingerId)
                {
                    foundStickTouch = true;
                    if (t.phase == UnityEngine.InputSystem.TouchPhase.Ended || t.phase == UnityEngine.InputSystem.TouchPhase.Canceled)
                    {
                        _hasActiveTouchStick = false;
                        _stickFingerId = -1;
                        _touchStickDelta = Vector2.zero;
                    }
                    else
                    {
                        Vector2 raw = t.screenPosition - _stickOriginPx;
                        _touchStickDelta = Vector2.ClampMagnitude(raw / Mathf.Max(40f, floatingStickRadiusPx), 1f);
                    }
                }
            }

            if (_hasActiveTouchStick && !foundStickTouch)
            {
                _hasActiveTouchStick = false;
                _stickFingerId = -1;
                _touchStickDelta = Vector2.zero;
            }

            System.Action<Vector2, Vector2, bool> stickEvt = OnFloatingStickUpdated;
            if (stickEvt != null)
            {
                stickEvt.Invoke(_stickOriginPx, _touchStickDelta, _hasActiveTouchStick);
            }

            combined = _touchStickDelta;

            // 2. Gamepad fallback
            if (combined.sqrMagnitude < 0.01f && Gamepad.current != null)
            {
                combined = Gamepad.current.leftStick.ReadValue();
            }

            // 3. Editor / Keyboard WASD fallback
            if (combined.sqrMagnitude < 0.01f && Keyboard.current != null)
            {
                float x = 0f;
                float y = 0f;
                if (Keyboard.current.aKey.isPressed || Keyboard.current.leftArrowKey.isPressed) x -= 1f;
                if (Keyboard.current.dKey.isPressed || Keyboard.current.rightArrowKey.isPressed) x += 1f;
                if (Keyboard.current.wKey.isPressed || Keyboard.current.upArrowKey.isPressed) y += 1f;
                if (Keyboard.current.sKey.isPressed || Keyboard.current.downArrowKey.isPressed) y -= 1f;
                combined = Vector2.ClampMagnitude(new Vector2(x, y), 1f);
            }

            if (Keyboard.current != null && Keyboard.current.qKey.wasPressedThisFrame)
            {
                ToggleSandevistan();
            }

            return combined;
        }

        private void HandleTapToAutoNav()
        {
            if (playerCamera == null)
            {
                return;
            }

            bool tapped = false;
            Vector2 tapPos = Vector2.zero;

            for (int i = 0; i < Touch.activeTouches.Count; i++)
            {
                Touch t = Touch.activeTouches[i];
                if (t.phase == UnityEngine.InputSystem.TouchPhase.Began && t.touchId != _stickFingerId)
                {
                    if (t.screenPosition.y > Screen.height * lowerThumbZoneRatio && t.screenPosition.y < Screen.height * 0.90f)
                    {
                        if (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject(t.touchId))
                        {
                            tapped = true;
                            tapPos = t.screenPosition;
                            break;
                        }
                    }
                }
            }

            if (!tapped && Mouse.current != null && Mouse.current.rightButton.wasPressedThisFrame)
            {
                if (EventSystem.current == null || !EventSystem.current.IsPointerOverGameObject())
                {
                    tapped = true;
                    tapPos = Mouse.current.position.ReadValue();
                }
            }

            if (!tapped)
            {
                return;
            }

            Ray ray = playerCamera.ScreenPointToRay(tapPos);
            RaycastHit hit;
            if (Physics.Raycast(ray, out hit, 250f))
            {
                Soulbreach.Runtime.UI.NpcHoloKiosk kiosk = hit.collider.GetComponent<Soulbreach.Runtime.UI.NpcHoloKiosk>();
                if (kiosk != null)
                {
                    kiosk.RequestInteract();
                    return;
                }

                AutoNavTarget = hit.point;
                HasAutoNavTarget = true;
            }
        }

        private void ApplyMovement(Vector2 input, float dt)
        {
            if (_dashImpulsePending && _dashTimer > 0f)
            {
                _dashTimer -= dt;
                _cc.Move(_dashDirection * (moveSpeed * 3.1f * dt));
                if (_dashTimer <= 0f)
                {
                    _dashImpulsePending = false;
                }
            }

            Vector3 forward = playerCamera != null ? playerCamera.transform.forward : transform.forward;
            Vector3 right = playerCamera != null ? playerCamera.transform.right : transform.right;
            forward.y = 0f;
            right.y = 0f;
            forward.Normalize();
            right.Normalize();

            Vector3 desiredMove = Vector3.zero;
            if (input.sqrMagnitude > 0.01f)
            {
                desiredMove = (forward * input.y + right * input.x).normalized * (moveSpeed * input.magnitude);
            }
            else if (HasAutoNavTarget)
            {
                Vector3 toTarget = AutoNavTarget - transform.position;
                toTarget.y = 0f;
                if (toTarget.magnitude <= autoNavStopDistance)
                {
                    HasAutoNavTarget = false;
                }
                else
                {
                    desiredMove = toTarget.normalized * moveSpeed;
                }
            }

            if (Keyboard.current != null && Keyboard.current.leftShiftKey.isPressed)
            {
                desiredMove *= sprintMultiplier;
            }

            if (desiredMove.sqrMagnitude > 0.01f)
            {
                Quaternion targetRot = Quaternion.LookRotation(desiredMove.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, turnSpeed * dt);
            }

            if (_cc.isGrounded && _velocity.y < 0f)
            {
                _velocity.y = -2f;
            }
            else
            {
                _velocity.y += gravity * dt;
            }

            Vector3 motion = desiredMove + new Vector3(0f, _velocity.y, 0f);
            _cc.Move(motion * dt);
        }

        public void TriggerDash(Vector3 worldDirection, float durationSec = 0.18f)
        {
            Vector3 dir = worldDirection;
            dir.y = 0f;
            if (dir.sqrMagnitude < 0.01f)
            {
                dir = transform.forward;
            }
            _dashDirection = dir.normalized;
            _dashTimer = Mathf.Max(0.05f, durationSec);
            _dashImpulsePending = true;
            transform.rotation = Quaternion.LookRotation(_dashDirection, Vector3.up);
        }

        public void ToggleSandevistan()
        {
            if (IsSandevistanActive)
            {
                SetSandevistan(false);
            }
            else if (SandevistanCooldownRemaining <= 0f)
            {
                SetSandevistan(true);
            }
        }

        public void SetSandevistan(bool active)
        {
            if (IsSandevistanActive == active)
            {
                return;
            }

            IsSandevistanActive = active;
            if (active)
            {
                SandevistanRemaining = sandevistanDuration;
                Time.timeScale = sandevistanTimeScale;
                Time.fixedDeltaTime = _baseFixedDeltaTime * sandevistanTimeScale;
            }
            else
            {
                SandevistanRemaining = 0f;
                SandevistanCooldownRemaining = sandevistanCooldown;
                Time.timeScale = 1f;
                Time.fixedDeltaTime = _baseFixedDeltaTime;
            }

            System.Action<bool> handler = OnSandevistanToggled;
            if (handler != null)
            {
                handler.Invoke(active);
            }
        }

        private void UpdateSandevistan(float unscaledDt)
        {
            if (IsSandevistanActive)
            {
                SandevistanRemaining -= unscaledDt;
                if (SandevistanRemaining <= 0f)
                {
                    SetSandevistan(false);
                }
            }
            else if (SandevistanCooldownRemaining > 0f)
            {
                SandevistanCooldownRemaining = Mathf.Max(0f, SandevistanCooldownRemaining - unscaledDt);
            }
        }

        public void TeleportToDistrict(string districtId)
        {
            Vector3 dest = new Vector3(0f, 1.5f, 0f);
            if (districtId == CanonicalIds.DistrictSkySpire)
            {
                dest = districtSpawnPoints != null && districtSpawnPoints.Length > 0 && districtSpawnPoints[0] != null
                    ? districtSpawnPoints[0].position
                    : new Vector3(0f, 222f, 0f);
            }
            else if (districtId == CanonicalIds.DistrictUndermarket)
            {
                dest = districtSpawnPoints != null && districtSpawnPoints.Length > 1 && districtSpawnPoints[1] != null
                    ? districtSpawnPoints[1].position
                    : new Vector3(0f, 1.5f, -6f);
            }
            else if (districtId == CanonicalIds.DistrictDeadTide)
            {
                dest = districtSpawnPoints != null && districtSpawnPoints.Length > 2 && districtSpawnPoints[2] != null
                    ? districtSpawnPoints[2].position
                    : new Vector3(0f, -38f, 0f);
            }

            HasAutoNavTarget = false;
            _velocity = Vector3.zero;
            bool wasEnabled = _cc.enabled;
            _cc.enabled = false;
            transform.position = dest;
            _cc.enabled = wasEnabled;
            UpdateDistrictFromElevation();
        }

        private void UpdateDistrictFromElevation()
        {
            float y = transform.position.y;
            string nextDistrict = y >= 140f
                ? CanonicalIds.DistrictSkySpire
                : (y <= -15f ? CanonicalIds.DistrictDeadTide : CanonicalIds.DistrictUndermarket);

            if (nextDistrict != CurrentDistrictId)
            {
                CurrentDistrictId = nextDistrict;
                if (MasterDataLoader.Instance != null && MasterDataLoader.Instance.Player != null)
                {
                    DistrictId parsed;
                    if (CanonicalIds.TryParseDistrict(nextDistrict, out parsed))
                    {
                        MasterDataLoader.Instance.Player.CurrentDistrict = parsed;
                    }
                }

                if (eventChannel != null)
                {
                    eventChannel.RaiseDistrictChanged(CurrentDistrictId);
                }
            }
        }
    }
}
