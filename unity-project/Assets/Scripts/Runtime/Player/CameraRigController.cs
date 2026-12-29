using UnityEngine;
using UnityEngine.InputSystem;

namespace Soulbreach.Runtime.Player
{
    public class CameraRigController : MonoBehaviour
    {
        [Header("Target")]
        [SerializeField] private Transform target;

        [Header("9:16 Portrait Framing (Show Towering Skyline)")]
        [SerializeField] private Vector3 thirdPersonOffset = new Vector3(0.5f, 2.3f, -6.2f);
        [SerializeField] private Vector3 firstPersonOffset = new Vector3(0f, 1.65f, 0.25f);
        [SerializeField] private float thirdPersonFov = 68f;
        [SerializeField] private float firstPersonFov = 78f;
        [SerializeField] private float thirdPersonLookPitchOffset = 8f; // Upward tilt to frame orbital towers
        [SerializeField] private float followSharpness = 12f;
        [SerializeField] private float lookSensitivity = 0.14f;

        [Header("Hit-Stop / Recoil")]
        [SerializeField] private float shakeDecay = 8f;

        public bool IsFirstPerson { get; private set; }
        public float Yaw { get; private set; }
        public float Pitch { get; private set; } = -6f;

        private Camera _cam;
        private Vector3 _currentOffset;
        private float _shakeIntensity;
        private float _hitStopTimer;

        private void Awake()
        {
            _cam = GetComponent<Camera>();
            _currentOffset = thirdPersonOffset;
            if (_cam != null)
            {
                _cam.fieldOfView = thirdPersonFov;
            }
        }

        public void SetTarget(Transform followTarget)
        {
            target = followTarget;
            if (target != null)
            {
                Yaw = target.eulerAngles.y;
            }
        }

        public void TogglePerspective()
        {
            IsFirstPerson = !IsFirstPerson;
        }

        public void AddRecoil(float pitchKick, float shakeAmount)
        {
            Pitch = Mathf.Clamp(Pitch - pitchKick, -42f, 38f);
            _shakeIntensity = Mathf.Clamp(_shakeIntensity + shakeAmount, 0f, 0.6f);
        }

        public void TriggerHitStop(float durationSeconds = 0.055f)
        {
            _hitStopTimer = Mathf.Max(_hitStopTimer, durationSeconds);
        }

        private void Update()
        {
            if (Keyboard.current != null && Keyboard.current.cKey.wasPressedThisFrame)
            {
                TogglePerspective();
            }

            bool pointerOverUi = UnityEngine.EventSystems.EventSystem.current != null && UnityEngine.EventSystems.EventSystem.current.IsPointerOverGameObject();
            if (Mouse.current != null && Mouse.current.leftButton.isPressed && !pointerOverUi)
            {
                Vector2 delta = Mouse.current.delta.ReadValue();
                Yaw += delta.x * lookSensitivity;
                Pitch = Mathf.Clamp(Pitch - delta.y * lookSensitivity, -42f, 38f);
            }
            else if (Gamepad.current != null)
            {
                Vector2 rs = Gamepad.current.rightStick.ReadValue();
                Yaw += rs.x * 110f * Time.unscaledDeltaTime;
                Pitch = Mathf.Clamp(Pitch - rs.y * 80f * Time.unscaledDeltaTime, -42f, 38f);
            }

            if (_shakeIntensity > 0f)
            {
                _shakeIntensity = Mathf.Max(0f, _shakeIntensity - shakeDecay * Time.unscaledDeltaTime);
            }

            if (_hitStopTimer > 0f)
            {
                _hitStopTimer -= Time.unscaledDeltaTime;
            }
        }

        private void LateUpdate()
        {
            if (target == null)
            {
                return;
            }

            float dt = Time.unscaledDeltaTime;
            Vector3 desiredOffset = IsFirstPerson ? firstPersonOffset : thirdPersonOffset;
            _currentOffset = Vector3.Lerp(_currentOffset, desiredOffset, 1f - Mathf.Exp(-followSharpness * dt));

            if (_cam != null)
            {
                float targetFov = IsFirstPerson ? firstPersonFov : thirdPersonFov;
                _cam.fieldOfView = Mathf.Lerp(_cam.fieldOfView, targetFov, 1f - Mathf.Exp(-followSharpness * dt));
            }

            Quaternion yawRot = Quaternion.Euler(0f, Yaw, 0f);
            Vector3 desiredPos = target.position + yawRot * _currentOffset;
            if (_shakeIntensity > 0.001f)
            {
                desiredPos += Random.insideUnitSphere * (_shakeIntensity * 0.35f);
            }

            transform.position = Vector3.Lerp(transform.position, desiredPos, 1f - Mathf.Exp(-followSharpness * dt));

            if (IsFirstPerson)
            {
                transform.rotation = Quaternion.Euler(Pitch, Yaw, 0f);
            }
            else
            {
                Vector3 lookAnchor = target.position + Vector3.up * 2.2f + yawRot * Vector3.forward * 6f;
                Vector3 dir = lookAnchor - transform.position;
                Quaternion lookRot = Quaternion.LookRotation(dir.normalized, Vector3.up);
                Vector3 euler = lookRot.eulerAngles;
                float adjustedPitch = Pitch - thirdPersonLookPitchOffset;
                transform.rotation = Quaternion.Euler(Mathf.Clamp(adjustedPitch, -40f, 30f), euler.y, 0f);
            }
        }
    }
}
