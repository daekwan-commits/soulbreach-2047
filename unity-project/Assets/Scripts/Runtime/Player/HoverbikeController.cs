using UnityEngine;
using UnityEngine.InputSystem;

namespace Soulbreach.Runtime.Player
{
    public class HoverbikeController : MonoBehaviour
    {
        [Header("Hover Spring Suspension")]
        [SerializeField] private float targetHoverHeight = 1.35f;
        [SerializeField] private float springStrength = 22f;
        [SerializeField] private float springDamper = 5.5f;
        [SerializeField] private float maxRayDistance = 6f;

        [Header("Handling")]
        [SerializeField] private float cruiseSpeed = 28f;
        [SerializeField] private float autoCruiseSpeed = 34f;
        [SerializeField] private float steerSpeed = 85f;
        [SerializeField] private float tiltAngleMax = 24f;

        [Header("Skyway Auto-Cruise Waypoints")]
        [SerializeField] private Transform[] skywayWaypoints;

        [Header("Rider")]
        [SerializeField] private PortraitTouchController riderController;
        [SerializeField] private Transform riderMountSocket;

        public bool IsMounted { get; private set; }
        public bool IsAutoCruiseActive { get; private set; }

        private int _waypointIndex;
        private float _verticalVelocity;
        private float _currentSpeed;
        private CharacterController _riderCc;
        private CameraRigController _cameraRig;

        private void Start()
        {
            if (riderController != null)
            {
                _riderCc = riderController.GetComponent<CharacterController>();
            }
            if (Camera.main != null)
            {
                _cameraRig = Camera.main.GetComponent<CameraRigController>();
            }
        }

        public void Configure(PortraitTouchController rider, Transform[] waypoints)
        {
            riderController = rider;
            skywayWaypoints = waypoints;
            if (rider != null)
            {
                _riderCc = rider.GetComponent<CharacterController>();
            }
        }

        public void ToggleMount()
        {
            SetMounted(!IsMounted);
        }

        public void SetMounted(bool mounted)
        {
            if (riderController == null)
            {
                return;
            }

            IsMounted = mounted;
            if (mounted)
            {
                transform.position = riderController.transform.position + riderController.transform.forward * 1.2f + Vector3.up * 0.5f;
                transform.rotation = riderController.transform.rotation;
                riderController.IsControlSuspended = true;
                if (_riderCc != null)
                {
                    _riderCc.enabled = false;
                }
                if (_cameraRig != null)
                {
                    _cameraRig.SetTarget(transform);
                }
                IsAutoCruiseActive = skywayWaypoints != null && skywayWaypoints.Length > 0;
            }
            else
            {
                IsAutoCruiseActive = false;
                riderController.transform.position = transform.position + transform.right * 1.5f + Vector3.up * 0.5f;
                if (_riderCc != null)
                {
                    _riderCc.enabled = true;
                }
                riderController.IsControlSuspended = false;
                if (_cameraRig != null)
                {
                    _cameraRig.SetTarget(riderController.transform);
                }
            }
        }

        public void ToggleAutoCruise()
        {
            if (!IsMounted)
            {
                SetMounted(true);
                return;
            }
            IsAutoCruiseActive = !IsAutoCruiseActive && skywayWaypoints != null && skywayWaypoints.Length > 0;
        }

        private void Update()
        {
            if (Keyboard.current != null && Keyboard.current.vKey.wasPressedThisFrame)
            {
                ToggleMount();
            }

            if (!IsMounted)
            {
                UpdateHoverSpring(Time.deltaTime, 0f);
                return;
            }

            float dt = Time.deltaTime;
            float steer = ReadSteerInput();

            if (IsAutoCruiseActive && skywayWaypoints != null && skywayWaypoints.Length > 0)
            {
                Transform wp = skywayWaypoints[_waypointIndex % skywayWaypoints.Length];
                if (wp != null)
                {
                    Vector3 toWp = wp.position - transform.position;
                    Vector3 flat = new Vector3(toWp.x, 0f, toWp.z);
                    if (flat.magnitude < 4.5f)
                    {
                        _waypointIndex = (_waypointIndex + 1) % skywayWaypoints.Length;
                    }
                    else
                    {
                        Quaternion targetRot = Quaternion.LookRotation(flat.normalized, Vector3.up);
                        transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, 4f * dt);
                    }

                    // Gentle vertical skyway glide towards waypoint elevation
                    float nextY = Mathf.Lerp(transform.position.y, wp.position.y + 0.5f, 3f * dt);
                    _currentSpeed = Mathf.Lerp(_currentSpeed, autoCruiseSpeed, 4f * dt);
                    Vector3 nextPos = transform.position + transform.forward * (_currentSpeed * dt);
                    nextPos.y = nextY;
                    transform.position = nextPos;
                }
            }
            else
            {
                float throttle = ReadThrottleInput();
                transform.Rotate(0f, steer * steerSpeed * dt, 0f, Space.World);
                _currentSpeed = Mathf.Lerp(_currentSpeed, throttle * cruiseSpeed, 5f * dt);
                transform.position += transform.forward * (_currentSpeed * dt);
                UpdateHoverSpring(dt, steer);
            }

            // Visual bank angle
            Vector3 euler = transform.eulerAngles;
            float targetRoll = -steer * tiltAngleMax;
            float currentRoll = Mathf.DeltaAngle(0f, euler.z);
            float smoothRoll = Mathf.Lerp(currentRoll, targetRoll, 8f * dt);
            transform.rotation = Quaternion.Euler(euler.x, euler.y, smoothRoll);

            // Lock rider onto mount socket
            if (riderController != null)
            {
                Transform socket = riderMountSocket != null ? riderMountSocket : transform;
                riderController.transform.position = socket.position + Vector3.up * 0.45f;
                riderController.transform.rotation = transform.rotation;
            }
        }

        private float ReadSteerInput()
        {
            float s = 0f;
            if (Keyboard.current != null)
            {
                if (Keyboard.current.aKey.isPressed) s -= 1f;
                if (Keyboard.current.dKey.isPressed) s += 1f;
            }
            if (Mathf.Abs(s) < 0.01f && Gamepad.current != null)
            {
                s = Gamepad.current.leftStick.x.ReadValue();
            }
            return s;
        }

        private float ReadThrottleInput()
        {
            float t = 1f; // Default comfortable cruise forward for one-thumb mobile play
            if (Keyboard.current != null)
            {
                if (Keyboard.current.sKey.isPressed) t = -0.35f;
                else if (Keyboard.current.wKey.isPressed) t = 1.25f;
                else t = 0f;
            }
            return t;
        }

        private void UpdateHoverSpring(float dt, float steer)
        {
            RaycastHit hit;
            if (Physics.Raycast(transform.position + Vector3.up * 0.6f, Vector3.down, out hit, maxRayDistance))
            {
                float currentHeight = hit.distance - 0.6f;
                float error = targetHoverHeight - currentHeight;
                float force = error * springStrength - _verticalVelocity * springDamper;
                _verticalVelocity += force * dt;
                transform.position += Vector3.up * (_verticalVelocity * dt);
            }
            else
            {
                _verticalVelocity = Mathf.Lerp(_verticalVelocity, 0f, 3f * dt);
            }
        }
    }
}
