using System.Collections;
using Soulbreach.Core.Models;
using Soulbreach.Runtime.Data;
using UnityEngine;

namespace Soulbreach.Runtime.Audio
{
    public class DistrictAudioController : MonoBehaviour
    {
        [Header("BGM & Ambience Loops")]
        [SerializeField] private AudioClip bgmSkySpire;
        [SerializeField] private AudioClip bgmUndermarket;
        [SerializeField] private AudioClip bgmDeadTide;
        [SerializeField] private AudioClip sfxRainLoop;
        [SerializeField] private AudioClip sfxHoverbikeHum;

        [Header("One-Shot SFX")]
        [SerializeField] private AudioClip sfxGunSmart;
        [SerializeField] private AudioClip sfxKatanaSlash;
        [SerializeField] private AudioClip sfxQuickhackUpload;
        [SerializeField] private AudioClip sfxSandevistanShift;
        [SerializeField] private AudioClip sfxHoloCommsPing;
        [SerializeField] private AudioClip sfxGachaSsrFanfare;
        [SerializeField] private AudioClip sfxUiClick;

        [Header("Mix Settings")]
        [Range(0f, 1f)] [SerializeField] private float masterVolume = 0.9f;
        [Range(0f, 1f)] [SerializeField] private float musicVolume = 0.55f;
        [Range(0f, 1f)] [SerializeField] private float ambienceVolume = 0.65f;
        [Range(0f, 1f)] [SerializeField] private float sfxVolume = 0.85f;
        [Range(0f, 1f)] [SerializeField] private float hoverbikeVolume = 0.35f;
        [SerializeField] private int sfxVoiceCount = 6;
        [SerializeField] private string initialDistrictId = CanonicalIds.DistrictUndermarket;

        [Header("Events (Optional)")]
        [SerializeField] private NarrativeEventChannelSO eventChannel;

        public string CurrentDistrictId { get; private set; }
        public bool IsMasterMuted { get; private set; }
        public bool IsHoverbikeActive { get; private set; }
        public float MasterVolume => masterVolume;
        public float MusicVolume => musicVolume;
        public float AmbienceVolume => ambienceVolume;
        public float SfxVolume => sfxVolume;

        private AudioSource _bgmDeckA;
        private AudioSource _bgmDeckB;
        private bool _usingDeckA = true;
        private float _deckAGain = 1f;
        private float _deckBGain;

        private AudioSource _rainSource;
        private float _rainDistrictGain;
        private float _rainTargetGain;

        private AudioSource _hoverbikeSource;
        private float _hoverbikeGain;
        private Coroutine _hoverbikeFadeRoutine;

        private AudioSource[] _sfxPool;
        private int _nextSfxVoice;
        private Coroutine _transitionRoutine;

        private void Awake()
        {
            InitializeAudioSources();
        }

        private void OnEnable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnDistrictChanged += HandleDistrictChanged;
            }
        }

        private void OnDisable()
        {
            if (eventChannel != null)
            {
                eventChannel.OnDistrictChanged -= HandleDistrictChanged;
            }
        }

        private void Start()
        {
            if (string.IsNullOrEmpty(CurrentDistrictId))
            {
                ApplyDistrictImmediate(initialDistrictId);
            }
        }

        public void SetReferences(NarrativeEventChannelSO channel)
        {
            if (eventChannel != null && isActiveAndEnabled)
            {
                eventChannel.OnDistrictChanged -= HandleDistrictChanged;
            }

            eventChannel = channel;

            if (eventChannel != null && isActiveAndEnabled)
            {
                eventChannel.OnDistrictChanged += HandleDistrictChanged;
            }
        }

        public void AssignClips(
            AudioClip skySpire,
            AudioClip undermarket,
            AudioClip deadTide,
            AudioClip rainLoop,
            AudioClip hoverbikeHum,
            AudioClip gunSmart,
            AudioClip katanaSlash,
            AudioClip quickhackUpload,
            AudioClip sandevistanShift,
            AudioClip holoCommsPing,
            AudioClip gachaSsrFanfare,
            AudioClip uiClick)
        {
            bgmSkySpire = skySpire;
            bgmUndermarket = undermarket;
            bgmDeadTide = deadTide;
            sfxRainLoop = rainLoop;
            sfxHoverbikeHum = hoverbikeHum;
            sfxGunSmart = gunSmart;
            sfxKatanaSlash = katanaSlash;
            sfxQuickhackUpload = quickhackUpload;
            sfxSandevistanShift = sandevistanShift;
            sfxHoloCommsPing = holoCommsPing;
            sfxGachaSsrFanfare = gachaSsrFanfare;
            sfxUiClick = uiClick;
        }

        private void InitializeAudioSources()
        {
            _bgmDeckA = CreateChildSource("BGM_DeckA", true);
            _bgmDeckB = CreateChildSource("BGM_DeckB", true);
            _rainSource = CreateChildSource("Ambience_Rain", true);
            _hoverbikeSource = CreateChildSource("Loop_Hoverbike", true);

            int voiceCount = Mathf.Clamp(sfxVoiceCount, 2, 16);
            _sfxPool = new AudioSource[voiceCount];
            for (int i = 0; i < voiceCount; i++)
            {
                _sfxPool[i] = CreateChildSource("SFX_Voice_" + i, false);
            }

            if (sfxRainLoop != null)
            {
                _rainSource.clip = sfxRainLoop;
            }
            if (sfxHoverbikeHum != null)
            {
                _hoverbikeSource.clip = sfxHoverbikeHum;
            }

            ApplyMixVolumes();
        }

        private AudioSource CreateChildSource(string childName, bool loop)
        {
            GameObject go = new GameObject(childName);
            go.transform.SetParent(transform, false);
            AudioSource src = go.AddComponent<AudioSource>();
            src.playOnAwake = false;
            src.loop = loop;
            src.spatialBlend = 0f;
            src.dopplerLevel = 0f;
            src.volume = 0f;
            return src;
        }

        private void HandleDistrictChanged(string districtId)
        {
            TransitionToDistrict(districtId, 1.4f);
        }

        private void ApplyDistrictImmediate(string districtId)
        {
            CurrentDistrictId = NormalizeDistrictId(districtId);
            AudioClip clip = GetDistrictBgm(CurrentDistrictId);
            _rainDistrictGain = GetDistrictRainLevel(CurrentDistrictId);
            _rainTargetGain = _rainDistrictGain;

            _usingDeckA = true;
            _deckAGain = clip != null ? 1f : 0f;
            _deckBGain = 0f;

            if (_bgmDeckA != null)
            {
                _bgmDeckA.Stop();
                _bgmDeckA.clip = clip;
                if (clip != null)
                {
                    _bgmDeckA.Play();
                }
            }
            if (_bgmDeckB != null)
            {
                _bgmDeckB.Stop();
            }

            if (_rainSource != null && sfxRainLoop != null)
            {
                _rainSource.clip = sfxRainLoop;
                if (_rainDistrictGain > 0.001f && !_rainSource.isPlaying)
                {
                    _rainSource.Play();
                }
                else if (_rainDistrictGain <= 0.001f && _rainSource.isPlaying)
                {
                    _rainSource.Stop();
                }
            }

            ApplyMixVolumes();
        }

        public void TransitionToDistrict(string districtId, float fadeSec = 1.4f)
        {
            string normalized = NormalizeDistrictId(districtId);
            if (_bgmDeckA == null || _bgmDeckB == null)
            {
                InitializeAudioSources();
            }

            AudioClip targetClip = GetDistrictBgm(normalized);
            float targetRain = GetDistrictRainLevel(normalized);

            if (string.Equals(CurrentDistrictId, normalized, System.StringComparison.Ordinal))
            {
                AudioSource activeDeck = _usingDeckA ? _bgmDeckA : _bgmDeckB;
                if (activeDeck != null && activeDeck.clip == targetClip && (targetClip == null || activeDeck.isPlaying))
                {
                    return;
                }
            }

            CurrentDistrictId = normalized;
            _rainTargetGain = targetRain;

            if (_transitionRoutine != null)
            {
                StopCoroutine(_transitionRoutine);
                _transitionRoutine = null;
            }

            float duration = Mathf.Max(0.05f, fadeSec);
            if (!isActiveAndEnabled)
            {
                ApplyDistrictImmediate(normalized);
                return;
            }

            _transitionRoutine = StartCoroutine(CrossfadeRoutine(targetClip, targetRain, duration));
        }

        private IEnumerator CrossfadeRoutine(AudioClip nextClip, float targetRain, float fadeSec)
        {
            AudioSource fromDeck = _usingDeckA ? _bgmDeckA : _bgmDeckB;
            AudioSource toDeck = _usingDeckA ? _bgmDeckB : _bgmDeckA;
            bool nextIsDeckA = !_usingDeckA;
            _usingDeckA = nextIsDeckA;

            float startFromGain = fromDeck != null && fromDeck.isPlaying ? (nextIsDeckA ? _deckBGain : _deckAGain) : 0f;
            float startRainGain = _rainDistrictGain;

            if (toDeck != null)
            {
                toDeck.Stop();
                toDeck.clip = nextClip;
                if (nextClip != null)
                {
                    toDeck.Play();
                }
            }

            if (_rainSource != null && sfxRainLoop != null)
            {
                _rainSource.clip = sfxRainLoop;
                if (targetRain > 0.001f && !_rainSource.isPlaying)
                {
                    _rainSource.Play();
                }
            }

            float elapsed = 0f;
            while (elapsed < fadeSec)
            {
                elapsed += Time.unscaledDeltaTime;
                float t = Mathf.Clamp01(elapsed / fadeSec);
                // Equal-power feel with smooth sine curve
                float fadeIn = nextClip != null ? Mathf.Sin(t * Mathf.PI * 0.5f) : 0f;
                float fadeOut = startFromGain * Mathf.Cos(t * Mathf.PI * 0.5f);

                if (nextIsDeckA)
                {
                    _deckAGain = fadeIn;
                    _deckBGain = fadeOut;
                }
                else
                {
                    _deckBGain = fadeIn;
                    _deckAGain = fadeOut;
                }

                _rainDistrictGain = Mathf.Lerp(startRainGain, targetRain, t);
                ApplyMixVolumes();
                yield return null;
            }

            if (nextIsDeckA)
            {
                _deckAGain = nextClip != null ? 1f : 0f;
                _deckBGain = 0f;
            }
            else
            {
                _deckBGain = nextClip != null ? 1f : 0f;
                _deckAGain = 0f;
            }

            if (fromDeck != null)
            {
                fromDeck.Stop();
            }

            _rainDistrictGain = targetRain;
            if (_rainSource != null && _rainDistrictGain <= 0.001f && _rainSource.isPlaying)
            {
                _rainSource.Stop();
            }

            ApplyMixVolumes();
            _transitionRoutine = null;
        }

        public void SetHoverbikeActive(bool active)
        {
            if (IsHoverbikeActive == active)
            {
                return;
            }

            IsHoverbikeActive = active;
            if (_hoverbikeSource == null)
            {
                InitializeAudioSources();
            }

            if (_hoverbikeFadeRoutine != null)
            {
                StopCoroutine(_hoverbikeFadeRoutine);
                _hoverbikeFadeRoutine = null;
            }

            if (!isActiveAndEnabled)
            {
                _hoverbikeGain = active ? 1f : 0f;
                if (_hoverbikeSource != null && sfxHoverbikeHum != null)
                {
                    _hoverbikeSource.clip = sfxHoverbikeHum;
                    if (active && !_hoverbikeSource.isPlaying)
                    {
                        _hoverbikeSource.Play();
                    }
                    else if (!active && _hoverbikeSource.isPlaying)
                    {
                        _hoverbikeSource.Stop();
                    }
                }
                ApplyMixVolumes();
                return;
            }

            _hoverbikeFadeRoutine = StartCoroutine(FadeHoverbikeRoutine(active, 0.35f));
        }

        private IEnumerator FadeHoverbikeRoutine(bool active, float fadeSec)
        {
            if (_hoverbikeSource == null || sfxHoverbikeHum == null)
            {
                _hoverbikeFadeRoutine = null;
                yield break;
            }

            _hoverbikeSource.clip = sfxHoverbikeHum;
            if (active && !_hoverbikeSource.isPlaying)
            {
                _hoverbikeSource.Play();
            }

            float start = _hoverbikeGain;
            float target = active ? 1f : 0f;
            float elapsed = 0f;
            while (elapsed < fadeSec)
            {
                elapsed += Time.unscaledDeltaTime;
                float t = Mathf.Clamp01(elapsed / fadeSec);
                _hoverbikeGain = Mathf.Lerp(start, target, t);
                ApplyMixVolumes();
                yield return null;
            }

            _hoverbikeGain = target;
            if (!active && _hoverbikeSource.isPlaying)
            {
                _hoverbikeSource.Stop();
            }
            ApplyMixVolumes();
            _hoverbikeFadeRoutine = null;
        }

        public void SetMasterMuted(bool muted)
        {
            IsMasterMuted = muted;
            ApplyMixVolumes();
        }

        public void ToggleMasterMute()
        {
            SetMasterMuted(!IsMasterMuted);
        }

        public void SetMasterVolume(float volume)
        {
            masterVolume = Mathf.Clamp01(volume);
            ApplyMixVolumes();
        }

        public void SetMusicVolume(float volume)
        {
            musicVolume = Mathf.Clamp01(volume);
            ApplyMixVolumes();
        }

        public void SetAmbienceVolume(float volume)
        {
            ambienceVolume = Mathf.Clamp01(volume);
            ApplyMixVolumes();
        }

        public void SetSfxVolume(float volume)
        {
            sfxVolume = Mathf.Clamp01(volume);
            ApplyMixVolumes();
        }

        public void PlayGun()
        {
            PlayOneShotPoly(sfxGunSmart, 0.92f, 0.05f);
        }

        public void PlayKatana()
        {
            PlayOneShotPoly(sfxKatanaSlash, 0.95f, 0.06f);
        }

        public void PlayQuickhack()
        {
            PlayOneShotPoly(sfxQuickhackUpload, 0.85f, 0.04f);
        }

        public void PlaySandevistan()
        {
            PlayOneShotPoly(sfxSandevistanShift, 1.0f, 0.025f);
        }

        public void PlayHoloPing()
        {
            PlayOneShotPoly(sfxHoloCommsPing, 0.80f, 0.02f);
        }

        public void PlayGachaSsr()
        {
            PlayOneShotPoly(sfxGachaSsrFanfare, 0.95f, 0.01f);
        }

        public void PlayUiClick()
        {
            PlayOneShotPoly(sfxUiClick, 0.65f, 0.04f);
        }

        private void PlayOneShotPoly(AudioClip clip, float gain, float pitchJitter)
        {
            if (clip == null || IsMasterMuted)
            {
                return;
            }
            if (_sfxPool == null || _sfxPool.Length == 0)
            {
                InitializeAudioSources();
            }

            AudioSource voice = _sfxPool[_nextSfxVoice];
            _nextSfxVoice = (_nextSfxVoice + 1) % _sfxPool.Length;
            if (voice == null)
            {
                return;
            }

            float jitter = pitchJitter > 0f ? Random.Range(-pitchJitter, pitchJitter) : 0f;
            voice.pitch = 1f + jitter;
            voice.volume = masterVolume * sfxVolume * Mathf.Clamp01(gain);
            voice.clip = clip;
            voice.Play();
        }

        private void ApplyMixVolumes()
        {
            float master = IsMasterMuted ? 0f : masterVolume;
            if (_bgmDeckA != null)
            {
                _bgmDeckA.volume = master * musicVolume * _deckAGain;
            }
            if (_bgmDeckB != null)
            {
                _bgmDeckB.volume = master * musicVolume * _deckBGain;
            }
            if (_rainSource != null)
            {
                _rainSource.volume = master * ambienceVolume * _rainDistrictGain;
            }
            if (_hoverbikeSource != null)
            {
                _hoverbikeSource.volume = master * sfxVolume * hoverbikeVolume * _hoverbikeGain;
            }
        }

        private AudioClip GetDistrictBgm(string districtId)
        {
            if (string.Equals(districtId, CanonicalIds.DistrictSkySpire, System.StringComparison.Ordinal))
            {
                return bgmSkySpire;
            }
            if (string.Equals(districtId, CanonicalIds.DistrictDeadTide, System.StringComparison.Ordinal))
            {
                return bgmDeadTide;
            }
            return bgmUndermarket;
        }

        private static float GetDistrictRainLevel(string districtId)
        {
            if (string.Equals(districtId, CanonicalIds.DistrictSkySpire, System.StringComparison.Ordinal))
            {
                return 0f;
            }
            if (string.Equals(districtId, CanonicalIds.DistrictDeadTide, System.StringComparison.Ordinal))
            {
                return 0.55f;
            }
            return 0.42f;
        }

        private static string NormalizeDistrictId(string districtId)
        {
            if (string.Equals(districtId, CanonicalIds.DistrictSkySpire, System.StringComparison.Ordinal))
            {
                return CanonicalIds.DistrictSkySpire;
            }
            if (string.Equals(districtId, CanonicalIds.DistrictDeadTide, System.StringComparison.Ordinal))
            {
                return CanonicalIds.DistrictDeadTide;
            }
            return CanonicalIds.DistrictUndermarket;
        }
    }
}
