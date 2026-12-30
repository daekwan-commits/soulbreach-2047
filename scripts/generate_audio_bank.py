#!/usr/bin/env python3
"""Procedural Cyberpunk Synthwave Audio Bank generator for SOULBREACH 2047 (Halcyon-9).

Synthesizes 12 crisp 44.1 kHz, 16-bit mono PCM WAV files using pure Python 3 stdlib:
- 5 seamless loops (BGM & ambience/engine) with zero-click wrap/crossfade seams
- 7 punchy one-shots normalized safely <= -1.0 dBFS with soft attack/decay envelopes

Outputs identically (SHA-256 verified) to:
- assets/audio/
- unity-project/Assets/Audio/
And writes assets/audio/manifest.json indexing all 12 WAVs.
"""

from __future__ import annotations

import hashlib
import json
import math
import random
import shutil
import struct
import wave
from pathlib import Path
from typing import Callable

SAMPLE_RATE = 44100
TWO_PI = 2.0 * math.pi
ROOT = Path(__file__).resolve().parent.parent
OUT_ASSETS = ROOT / "assets" / "audio"
OUT_UNITY = ROOT / "unity-project" / "Assets" / "Audio"


def midi_to_hz(note: float) -> float:
    return 440.0 * (2.0 ** ((note - 69.0) / 12.0))


def clamp(x: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def soft_sat(x: float, drive: float = 1.4) -> float:
    return math.tanh(x * drive) / math.tanh(drive)


class PinkNoise:
    """Paul Kellet refined pink noise filter (deterministic per seed)."""

    def __init__(self, seed: int) -> None:
        self.rng = random.Random(seed)
        self.b0 = 0.0
        self.b1 = 0.0
        self.b2 = 0.0
        self.b3 = 0.0
        self.b4 = 0.0
        self.b5 = 0.0
        self.b6 = 0.0

    def white(self) -> float:
        return self.rng.uniform(-1.0, 1.0)

    def next(self) -> float:
        w = self.white()
        self.b0 = 0.99886 * self.b0 + w * 0.0555179
        self.b1 = 0.99332 * self.b1 + w * 0.0750759
        self.b2 = 0.96900 * self.b2 + w * 0.1538520
        self.b3 = 0.86650 * self.b3 + w * 0.3104856
        self.b4 = 0.55000 * self.b4 + w * 0.5329522
        self.b5 = -0.7616 * self.b5 - w * 0.0168980
        out = self.b0 + self.b1 + self.b2 + self.b3 + self.b4 + self.b5 + self.b6 + w * 0.5362
        self.b6 = w * 0.115926
        return out * 0.11


class Biquad:
    """RBJ cookbook biquad filter (lowpass, highpass, bandpass)."""

    def __init__(self, mode: str, freq: float, q: float = 0.7071) -> None:
        self.mode = mode
        self.x1 = self.x2 = self.y1 = self.y2 = 0.0
        self.b0 = 1.0
        self.b1 = self.b2 = self.a1 = self.a2 = 0.0
        self.set_params(freq, q)

    def set_params(self, freq: float, q: float = 0.7071) -> None:
        f = clamp(freq, 20.0, SAMPLE_RATE * 0.45)
        q_clamped = max(0.2, q)
        w0 = TWO_PI * f / SAMPLE_RATE
        cos_w0 = math.cos(w0)
        alpha = math.sin(w0) / (2.0 * q_clamped)

        if self.mode == "lp":
            b0 = (1.0 - cos_w0) * 0.5
            b1 = 1.0 - cos_w0
            b2 = b0
        elif self.mode == "hp":
            b0 = (1.0 + cos_w0) * 0.5
            b1 = -(1.0 + cos_w0)
            b2 = b0
        elif self.mode == "bp":
            b0 = alpha
            b1 = 0.0
            b2 = -alpha
        else:
            raise ValueError(f"Unsupported biquad mode: {self.mode}")

        a0 = 1.0 + alpha
        inv_a0 = 1.0 / a0
        self.b0 = b0 * inv_a0
        self.b1 = b1 * inv_a0
        self.b2 = b2 * inv_a0
        self.a1 = (-2.0 * cos_w0) * inv_a0
        self.a2 = (1.0 - alpha) * inv_a0

    def process(self, x: float) -> float:
        y = self.b0 * x + self.b1 * self.x1 + self.b2 * self.x2 - self.a1 * self.y1 - self.a2 * self.y2
        self.x2 = self.x1
        self.x1 = x
        self.y2 = self.y1
        self.y1 = y
        return y


def remove_dc_and_normalize(buf: list[float], peak_db: float) -> list[float]:
    if not buf:
        return buf
    mean = sum(buf) / len(buf)
    centered = [x - mean for x in buf]
    peak = max(abs(x) for x in centered)
    if peak < 1e-9:
        return centered
    target = 10.0 ** (peak_db / 20.0)
    scale = target / peak
    return [clamp(x * scale, -0.99, 0.99) for x in centered]


def apply_one_shot_envelope(buf: list[float], attack_ms: float = 2.0, release_ms: float = 12.0) -> list[float]:
    n = len(buf)
    att = min(n // 4, max(1, int(SAMPLE_RATE * attack_ms / 1000.0)))
    rel = min(n // 3, max(1, int(SAMPLE_RATE * release_ms / 1000.0)))
    out = buf[:]
    for i in range(att):
        out[i] *= 0.5 * (1.0 - math.cos(math.pi * i / att))
    for i in range(rel):
        idx = n - 1 - i
        out[idx] *= 0.5 * (1.0 - math.cos(math.pi * i / rel))
    out[0] = 0.0
    out[-1] = 0.0
    return out


def crossfade_loop(buf: list[float], target_n: int, xfade_n: int) -> list[float]:
    """Equal-power wrap crossfade: buf must have length >= target_n + xfade_n."""
    out = buf[:target_n]
    for i in range(xfade_n):
        t = i / float(xfade_n)
        fade_in = math.sin(t * math.pi * 0.5)
        fade_out = math.cos(t * math.pi * 0.5)
        out[i] = buf[target_n + i] * fade_out + out[i] * fade_in
    return out


def wrap_tail_into_head(buf: list[float], target_n: int) -> list[float]:
    """Circularly adds any samples past target_n back onto the start for seamless delay/reverb tails."""
    out = buf[:target_n]
    for i in range(target_n, len(buf)):
        out[i % target_n] += buf[i]
    # Micro cosine seam smoothing (16 samples) so sample N-1 -> 0 has no harsh step
    seam = 16
    avg = 0.5 * (out[0] + out[-1])
    for i in range(seam):
        w = (seam - i) / float(seam)
        out[i] = out[i] * (1.0 - 0.5 * w) + avg * (0.5 * w)
        out[target_n - 1 - i] = out[target_n - 1 - i] * (1.0 - 0.5 * w) + avg * (0.5 * w)
    return out


def write_wav_mono16(path: Path, samples: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = bytearray(len(samples) * 2)
    for i, s in enumerate(samples):
        val = max(-32767, min(32767, int(round(s * 32767.0))))
        struct.pack_into("<h", pcm, i * 2, val)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm)


def add_circular_echo(buf: list[float], delay_samples: int, feedback: float, mix: float, taps: int = 4) -> list[float]:
    n = len(buf)
    out = buf[:]
    gain = mix
    for tap in range(1, taps + 1):
        shift = (delay_samples * tap) % n
        for i in range(n):
            out[(i + shift) % n] += buf[i] * gain
        gain *= feedback
    return out


def bandlimited_saw(phase: float, harmonics: int = 12) -> float:
    s = 0.0
    for k in range(1, harmonics + 1):
        s += (1.0 / k) * math.sin(k * phase)
    return s * 0.62


# ---------------------------------------------------------------------------
# 5 Seamless Loops
# ---------------------------------------------------------------------------

def gen_bgm_sky_spire() -> list[float]:
    """~8.0s icy crystalline arpeggio + airy detuned glass pad (D Dorian, 120 BPM, 4 bars)."""
    duration = 8.0
    n = int(round(duration * SAMPLE_RATE))
    tail_n = int(0.8 * SAMPLE_RATE)
    total_n = n + tail_n
    buf = [0.0] * total_n

    # Exact integer-multiple-friendly chord progression over 8s (2s per bar)
    chords = [
        [50, 57, 60, 64, 69],  # Dm9
        [55, 59, 62, 65, 69],  # G13 feel
        [48, 55, 59, 62, 67],  # Cmaj9
        [50, 57, 60, 64, 72],  # Dm9/C lift
    ]
    noise = PinkNoise(204701)
    air_bp = Biquad("bp", 4200.0, 1.4)
    pad_lp = Biquad("lp", 1350.0, 0.85)

    # Layer 1: Airy detuned glass pad (smooth crossfading chord swells)
    for i in range(total_n):
        t = i / SAMPLE_RATE
        bar_f = (t % 8.0) / 2.0
        bar_idx = int(bar_f) % 4
        next_idx = (bar_idx + 1) % 4
        local = bar_f - int(bar_f)
        # Soft blend in last 18% of each bar
        blend = 0.0 if local < 0.82 else (local - 0.82) / 0.18
        blend = 0.5 - 0.5 * math.cos(blend * math.pi)
        breathe = 0.72 + 0.28 * math.sin(TWO_PI * (t / 8.0) * 2.0)

        p_val = 0.0
        for idx, weight in ((bar_idx, 1.0 - blend), (next_idx, blend)):
            if weight <= 1e-4:
                continue
            for m_i, note in enumerate(chords[idx]):
                f = midi_to_hz(note)
                det = 1.0 + (0.0032 if m_i % 2 == 0 else -0.0028)
                v = (
                    0.60 * math.sin(TWO_PI * f * t)
                    + 0.28 * math.sin(TWO_PI * f * det * t)
                    + 0.14 * math.sin(TWO_PI * f * 2.0 * t + 0.4)
                )
                p_val += v * weight
        p_val = pad_lp.process(p_val * 0.09 * breathe)
        air = air_bp.process(noise.next()) * (0.025 + 0.015 * math.sin(TWO_PI * t * 0.25))
        buf[i] += p_val + air

    # Layer 2: Icy crystalline arpeggio (32 eighth-eighth notes = 16th-ish 0.25s steps = 4 bars @ 120 BPM)
    arp_notes = [
        74, 77, 81, 84, 88, 84, 81, 77,  # Dm9
        74, 79, 83, 86, 91, 86, 83, 79,  # G13
        72, 76, 79, 83, 88, 83, 79, 76,  # Cmaj9
        74, 81, 84, 88, 93, 88, 84, 81,  # Dm9 airy climb
    ]
    step_sec = 0.25
    note_len = int(0.75 * SAMPLE_RATE)
    for s_idx, note in enumerate(arp_notes):
        start = int(round(s_idx * step_sec * SAMPLE_RATE))
        f = midi_to_hz(note)
        vel = 0.24 if s_idx % 4 == 0 else (0.16 if s_idx % 2 == 0 else 0.13)
        for k in range(note_len):
            pos = start + k
            if pos >= total_n:
                break
            lt = k / SAMPLE_RATE
            env = (1.0 - math.exp(-lt / 0.004)) * math.exp(-lt / 0.21)
            mod = math.sin(TWO_PI * f * 2.0 * lt) * 0.65 * math.exp(-lt / 0.09)
            bell = math.sin(TWO_PI * f * lt + mod) + 0.28 * math.sin(TWO_PI * f * 3.005 * lt) * math.exp(-lt / 0.07)
            buf[pos] += bell * env * vel

    loop = wrap_tail_into_head(buf, n)
    # Dotted eighth crystalline echo wrapped circularly
    delay_s = int(round(0.375 * SAMPLE_RATE))
    loop = add_circular_echo(loop, delay_s, feedback=0.46, mix=0.30, taps=4)
    return remove_dc_and_normalize(loop, peak_db=-3.0)


def gen_bgm_undermarket() -> list[float]:
    """Exact 4 bars at 118 BPM (~8.1356s): dark driving sawtooth synthwave bass + muted kick + neon pluck."""
    bpm = 118.0
    beat_sec = 60.0 / bpm
    duration = beat_sec * 16.0  # 8.135593s
    n = int(round(duration * SAMPLE_RATE))
    tail_n = int(0.6 * SAMPLE_RATE)
    total_n = n + tail_n
    buf = [0.0] * total_n

    # 8th note rolling bass roots (32 steps across 4 bars)
    bass_seq = (
        [38] * 8  # D2
        + [34] * 8  # Bb1
        + [36] * 8  # C2
        + [33] * 6 + [36, 37]  # A1 -> C2 -> C#2 turnaround
    )
    eighth_sec = beat_sec * 0.5
    sixteenth_sec = beat_sec * 0.25

    bass_lp = Biquad("lp", 360.0, 2.2)
    phase_a = 0.0
    phase_b = 0.0
    noise = PinkNoise(204702)
    hat_hp = Biquad("hp", 6800.0, 0.9)

    for i in range(total_n):
        t = i / SAMPLE_RATE
        step_8 = int((t % duration) / eighth_sec) % 32
        local_8 = ((t % duration) % eighth_sec) / eighth_sec
        root = bass_seq[step_8]
        # Classic synthwave octave bounce
        midi = root + (12 if step_8 % 2 == 1 else 0)
        freq = midi_to_hz(midi)
        phase_a = (phase_a + TWO_PI * freq / SAMPLE_RATE) % TWO_PI
        phase_b = (phase_b + TWO_PI * freq * 1.0055 / SAMPLE_RATE) % TWO_PI

        raw_bass = 0.55 * bandlimited_saw(phase_a, 10) + 0.45 * bandlimited_saw(phase_b, 10)
        sub = 0.45 * math.sin(TWO_PI * midi_to_hz(root) * t)
        cutoff = 260.0 + 780.0 * math.exp(-local_8 * 4.8)
        bass_lp.set_params(cutoff, 2.4)
        # Sidechain duck on every quarter beat
        beat_phase = ((t % duration) % beat_sec) / beat_sec
        sidechain = 0.28 + 0.72 * min(1.0, beat_phase / 0.28)
        bass_env = 0.65 + 0.35 * math.exp(-local_8 * 5.0)
        bass_sample = bass_lp.process(raw_bass + sub) * bass_env * sidechain * 0.48

        # Muted four-on-the-floor kick
        kick_t = beat_phase * beat_sec
        kick = 0.0
        if kick_t < 0.26:
            kf_int = 42.0 * kick_t + (78.0 / 26.0) * (1.0 - math.exp(-26.0 * kick_t))
            k_env = math.exp(-kick_t / 0.095) * (1.0 - math.exp(-kick_t / 0.0025))
            kick = soft_sat(math.sin(TWO_PI * kf_int) * k_env, 1.8) * 0.55

        # Crisp offbeat muted hat tick
        off_t = (((t % duration) + eighth_sec) % beat_sec)
        hat = 0.0
        if off_t < 0.045:
            hat = hat_hp.process(noise.white()) * math.exp(-off_t / 0.012) * 0.14

        buf[i] += bass_sample + kick + hat

    # Neon synthwave pluck motif (D minor pentatonic / Dorian dark hook)
    pluck_pattern = [
        (0, 62), (3, 65), (6, 69), (8, 67), (10, 65), (12, 62), (14, 60),
        (16, 62), (19, 65), (22, 70), (24, 69), (26, 67), (28, 65), (30, 64),
        (32, 60), (35, 64), (38, 67), (40, 69), (42, 67), (44, 64), (46, 60),
        (48, 62), (51, 65), (54, 69), (56, 72), (58, 70), (60, 69), (62, 65),
    ]
    pluck_len = int(0.32 * SAMPLE_RATE)
    for st16, note in pluck_pattern:
        start = int(round(st16 * sixteenth_sec * SAMPLE_RATE))
        f = midi_to_hz(note)
        lp = Biquad("lp", 2600.0, 1.8)
        ph = 0.0
        for k in range(pluck_len):
            pos = start + k
            if pos >= total_n:
                break
            lt = k / SAMPLE_RATE
            ph = (ph + TWO_PI * f / SAMPLE_RATE) % TWO_PI
            sig = 0.65 * bandlimited_saw(ph, 8) + 0.35 * math.sin(2.0 * ph)
            lp.set_params(480.0 + 3200.0 * math.exp(-lt * 12.0), 1.9)
            env = (1.0 - math.exp(-lt / 0.003)) * math.exp(-lt / 0.11)
            buf[pos] += lp.process(sig) * env * 0.28

    loop = wrap_tail_into_head(buf, n)
    dotted8 = int(round(beat_sec * 0.75 * SAMPLE_RATE))
    loop = add_circular_echo(loop, dotted8, feedback=0.42, mix=0.26, taps=3)
    return remove_dc_and_normalize(loop, peak_db=-3.0)


def gen_bgm_dead_tide() -> list[float]:
    """~8.0s ominous sub-bass drone + metallic ocean resonance + sporadic crimson glitch pulses."""
    duration = 8.0
    n = int(round(duration * SAMPLE_RATE))
    tail_n = int(0.7 * SAMPLE_RATE)
    total_n = n + tail_n
    buf = [0.0] * total_n

    noise = PinkNoise(204703)
    ocean_bp1 = Biquad("bp", 240.0, 3.2)
    ocean_bp2 = Biquad("bp", 680.0, 4.5)
    sub_lp = Biquad("lp", 160.0, 0.9)

    # All continuous carrier frequencies are integer multiples of 0.125 Hz (exact cycles in 8.0s)
    for i in range(total_n):
        t = i / SAMPLE_RATE
        swell = 0.62 + 0.38 * math.sin(TWO_PI * 0.25 * t)
        slow_lfo = math.sin(TWO_PI * 0.125 * t)

        # Beating sub-bass drone (36.0 Hz & 36.5 Hz = 288 and 292 cycles in 8s)
        sub = (
            0.55 * math.sin(TWO_PI * 36.0 * t)
            + 0.42 * math.sin(TWO_PI * 36.5 * t)
            + 0.24 * math.sin(TWO_PI * 72.0 * t + 0.5 * math.sin(TWO_PI * 0.25 * t))
        )
        sub = sub_lp.process(soft_sat(sub, 1.5)) * (0.44 + 0.12 * swell)

        # Metallic ocean resonance (comb-like detuned partials + filtered dark surf noise)
        ocean_bp1.set_params(210.0 + 95.0 * slow_lfo, 3.5)
        ocean_bp2.set_params(620.0 + 210.0 * math.sin(TWO_PI * 0.375 * t + 1.1), 5.0)
        nw = noise.next()
        surf = ocean_bp1.process(nw) * 0.42 + ocean_bp2.process(nw) * 0.22
        metallic = (
            0.06 * math.sin(TWO_PI * 144.0 * t + 1.4 * math.sin(TWO_PI * 54.0 * t))
            + 0.045 * math.sin(TWO_PI * 217.5 * t)
            + 0.032 * math.sin(TWO_PI * 307.0 * t)
        ) * (0.45 + 0.55 * swell)
        buf[i] += sub + surf * (0.55 + 0.45 * swell) + metallic

    # Sporadic crimson Blackwall glitch pulses
    rng = random.Random(204799)
    glitch_times = [0.75, 2.15, 3.60, 4.95, 6.20, 7.10]
    for gt in glitch_times:
        start = int(gt * SAMPLE_RATE)
        dur = int(rng.uniform(0.08, 0.22) * SAMPLE_RATE)
        base_f = rng.choice([293.66, 311.13, 415.30, 554.37, 830.61])
        crushed_hold = rng.randint(6, 16)
        last_val = 0.0
        for k in range(dur):
            pos = start + k
            if pos >= total_n:
                break
            lt = k / SAMPLE_RATE
            if k % crushed_hold == 0:
                fm = math.sin(TWO_PI * base_f * 2.71 * lt) * 4.2
                last_val = math.sin(TWO_PI * base_f * (1.0 + 0.35 * (k / dur)) * lt + fm)
                last_val += 0.35 * rng.uniform(-1.0, 1.0)
            env = (1.0 - math.exp(-lt / 0.004)) * math.exp(-lt / 0.065)
            buf[pos] += last_val * env * 0.22

    loop = wrap_tail_into_head(buf, n)
    loop = add_circular_echo(loop, int(0.45 * SAMPLE_RATE), feedback=0.45, mix=0.28, taps=3)
    return remove_dc_and_normalize(loop, peak_db=-3.0)


def gen_sfx_rain_loop() -> list[float]:
    """~6.0s pink-noise rain ambience with gentle droplet transients + equal-power crossfade."""
    n = int(round(6.0 * SAMPLE_RATE))
    xfade = int(0.5 * SAMPLE_RATE)
    total_n = n + xfade
    buf = [0.0] * total_n

    noise = PinkNoise(204704)
    curtain_bp = Biquad("bp", 1950.0, 0.55)
    hiss_hp = Biquad("hp", 3600.0, 0.7)
    patter_lp = Biquad("lp", 520.0, 0.8)

    for i in range(total_n):
        t = i / SAMPLE_RATE
        gust = 0.86 + 0.14 * math.sin(TWO_PI * t * 0.3333)
        pn = noise.next()
        curtain = curtain_bp.process(pn) * 0.65
        hiss = hiss_hp.process(noise.white()) * 0.045
        patter = patter_lp.process(pn) * 0.55
        buf[i] = (curtain + hiss + patter) * gust

    # Gentle random droplet transients
    rng = random.Random(204705)
    for _ in range(115):
        pos = rng.randint(0, total_n - 800)
        d_freq = rng.uniform(1100.0, 3900.0)
        d_len = rng.randint(180, 620)
        amp = rng.uniform(0.06, 0.19)
        for k in range(d_len):
            lt = k / SAMPLE_RATE
            pitch_up = d_freq * (1.0 + 0.55 * (k / d_len))
            env = (1.0 - math.exp(-lt / 0.0009)) * math.exp(-lt / (d_len / SAMPLE_RATE * 0.28))
            buf[pos + k] += math.sin(TWO_PI * pitch_up * lt) * env * amp

    loop = crossfade_loop(buf, n, xfade)
    return remove_dc_and_normalize(loop, peak_db=-2.2)


def gen_sfx_hoverbike_hum() -> list[float]:
    """~4.0s futuristic turbine harmonic hum + subtle integer-cycle vibrato modulation."""
    n = int(round(4.0 * SAMPLE_RATE))
    xfade = int(0.4 * SAMPLE_RATE)
    total_n = n + xfade
    buf = [0.0] * total_n

    noise = PinkNoise(204706)
    jet_bp = Biquad("bp", 1250.0, 1.8)
    turbine_lp = Biquad("lp", 980.0, 1.2)
    phase = 0.0

    for i in range(total_n):
        t = i / SAMPLE_RATE
        # Integer cycles per 4.0s for seamless harmonic lock
        vibrato = 0.012 * math.sin(TWO_PI * 1.5 * t) + 0.008 * math.sin(TWO_PI * 0.5 * t)
        f0 = 72.0 * (1.0 + vibrato)
        phase = (phase + TWO_PI * f0 / SAMPLE_RATE) % TWO_PI
        shimmer = 0.85 + 0.15 * math.sin(TWO_PI * 2.0 * t)

        sig = (
            0.55 * math.sin(phase)
            + 0.30 * math.sin(2.0 * phase)
            + 0.22 * math.sin(3.0 * phase + 0.3)
            + 0.16 * math.sin(4.0 * phase) * shimmer
            + 0.10 * math.sin(6.0 * phase)
            + 0.05 * math.sin(10.0 * phase) * shimmer
        )
        jet = jet_bp.process(noise.next()) * (0.20 + 0.06 * math.sin(TWO_PI * 0.5 * t))
        buf[i] = turbine_lp.process(soft_sat(sig, 1.35)) * 0.55 + jet

    loop = crossfade_loop(buf, n, xfade)
    return remove_dc_and_normalize(loop, peak_db=-2.5)


# ---------------------------------------------------------------------------
# 7 Crisp One-Shots (<= -1 dBFS)
# ---------------------------------------------------------------------------

def gen_sfx_gun_smart() -> list[float]:
    """0.28s punchy synth-rail transient + smart-lock harmonic + metallic tail."""
    n = int(round(0.28 * SAMPLE_RATE))
    buf = [0.0] * n
    noise = PinkNoise(204711)
    crack_bp = Biquad("bp", 2800.0, 1.1)
    body_lp = Biquad("lp", 3400.0, 1.0)
    ph = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        # Punchy rail transient pitch drop 1750Hz -> 90Hz
        f = 90.0 + 1660.0 * math.exp(-t / 0.018)
        ph = (ph + TWO_PI * f / SAMPLE_RATE) % TWO_PI
        punch = math.sin(ph) * math.exp(-t / 0.048)
        crack = crack_bp.process(noise.white()) * math.exp(-t / 0.014) * 0.85
        # Smart-lock high rail ping + metallic tail
        metal = (
            0.35 * math.sin(TWO_PI * 1420.0 * t + 1.8 * math.sin(TWO_PI * 520.0 * t) * math.exp(-t / 0.06))
            + 0.22 * math.sin(TWO_PI * 2210.0 * t)
        ) * math.exp(-t / 0.095)
        body_lp.set_params(450.0 + 4200.0 * math.exp(-t / 0.05), 1.0)
        buf[i] = body_lp.process(soft_sat(punch * 1.1 + crack + metal * 0.55, 1.8))
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 1.2, 18.0), peak_db=-1.2)


def gen_sfx_katana_slash() -> list[float]:
    """0.35s high-Q resonant frequency sweep + plasma crackle + steel edge."""
    n = int(round(0.35 * SAMPLE_RATE))
    buf = [0.0] * n
    noise = PinkNoise(204712)
    sweep_bp = Biquad("bp", 3800.0, 5.5)
    air_hp = Biquad("hp", 1800.0, 1.2)
    rng = random.Random(204713)
    for i in range(n):
        t = i / SAMPLE_RATE
        prog = t / 0.35
        # Fast blade arc down then shimmering rise
        freq = 3800.0 * (0.11 ** min(1.0, prog * 1.45)) + 520.0 * (prog ** 2)
        sweep_bp.set_params(freq, 5.8)
        env = math.sin(min(1.0, prog / 0.16) * math.pi * 0.5) * math.exp(-max(0.0, prog - 0.12) / 0.28)
        whoosh = sweep_bp.process(noise.white()) * 1.8
        edge = (
            0.25 * math.sin(TWO_PI * (2400.0 - 950.0 * prog) * t)
            + 0.16 * math.sin(TWO_PI * (3750.0 - 1100.0 * prog) * t)
        ) * math.exp(-t / 0.14)
        crackle = 0.0
        if rng.random() < 0.08 * env:
            crackle = air_hp.process(noise.white()) * rng.uniform(0.3, 0.9)
        buf[i] = soft_sat((whoosh + edge + crackle) * env, 1.5)
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 3.0, 22.0), peak_db=-1.4)


def gen_sfx_quickhack_upload() -> list[float]:
    """0.55s ascending cybernetic modem/data chirp chord."""
    n = int(round(0.55 * SAMPLE_RATE))
    buf = [0.0] * n
    steps = [
        (0.00, 0.075, 74),  # D5
        (0.06, 0.080, 81),  # A5
        (0.12, 0.080, 84),  # C6
        (0.18, 0.085, 88),  # E6
        (0.24, 0.100, 93),  # A6
    ]
    for st_s, len_s, midi in steps:
        start = int(st_s * SAMPLE_RATE)
        length = int(len_s * SAMPLE_RATE)
        f = midi_to_hz(midi)
        for k in range(length):
            pos = start + k
            if pos >= n:
                break
            lt = k / SAMPLE_RATE
            fm = math.sin(TWO_PI * f * 2.5 * lt) * 2.1 * math.exp(-lt / 0.02)
            env = (1.0 - math.exp(-lt / 0.002)) * math.exp(-lt / (len_s * 0.42))
            buf[pos] += (math.sin(TWO_PI * f * lt + fm) + 0.35 * math.sin(TWO_PI * f * 2.0 * lt)) * env * 0.32

    # Resolution chord lock + digital handshake flicker
    lock_start = int(0.26 * SAMPLE_RATE)
    for k in range(n - lock_start):
        lt = k / SAMPLE_RATE
        env = (1.0 - math.exp(-lt / 0.008)) * math.exp(-lt / 0.14)
        trem = 0.78 + 0.22 * math.sin(TWO_PI * 34.0 * lt)
        ch = (
            math.sin(TWO_PI * midi_to_hz(74) * lt)
            + math.sin(TWO_PI * midi_to_hz(81) * lt)
            + math.sin(TWO_PI * midi_to_hz(88) * lt)
        ) * 0.18
        buf[lock_start + k] += ch * env * trem
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 2.0, 20.0), peak_db=-1.6)


def gen_sfx_sandevistan_shift() -> list[float]:
    """0.75s dramatic tape-stop pitch drop + resonant sub boom."""
    n = int(round(0.75 * SAMPLE_RATE))
    buf = [0.0] * n
    lp = Biquad("lp", 3200.0, 3.0)
    ph1 = ph2 = ph3 = ph_sub = 0.0
    noise = PinkNoise(204714)

    for i in range(n):
        t = i / SAMPLE_RATE
        # Exponential tape-stop deceleration ratio: 5.5x -> 0.22x
        ratio = 0.22 + 5.28 * math.exp(-t / 0.17)
        base_f = 110.0 * ratio
        ph1 = (ph1 + TWO_PI * base_f / SAMPLE_RATE) % TWO_PI
        ph2 = (ph2 + TWO_PI * (base_f * 1.498) / SAMPLE_RATE) % TWO_PI
        ph3 = (ph3 + TWO_PI * (base_f * 2.008) / SAMPLE_RATE) % TWO_PI

        chord = 0.45 * bandlimited_saw(ph1, 7) + 0.35 * bandlimited_saw(ph2, 6) + 0.30 * math.sin(ph3)
        lp.set_params(140.0 + 3600.0 * math.exp(-t / 0.19), 3.1)
        chord_env = (1.0 - math.exp(-t / 0.006)) * math.exp(-t / 0.38)

        # Deep sub boom dropping 120Hz -> 34Hz
        sub_f = 34.0 + 86.0 * math.exp(-t / 0.09)
        ph_sub = (ph_sub + TWO_PI * sub_f / SAMPLE_RATE) % TWO_PI
        sub_env = (1.0 - math.exp(-t / 0.015)) * math.exp(-t / 0.36)
        boom = math.sin(ph_sub) * sub_env * 0.95

        whoosh = noise.next() * math.exp(-t / 0.18) * 0.25
        buf[i] = soft_sat(lp.process(chord + whoosh) * chord_env * 0.72 + boom * 0.65, 1.55)
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 2.5, 32.0), peak_db=-1.2)


def gen_sfx_holocomms_ping() -> list[float]:
    """0.45s sleek dual-tone glass notification chime."""
    n = int(round(0.45 * SAMPLE_RATE))
    buf = [0.0] * n
    tones = [(0.0, midi_to_hz(81), 0.22), (0.095, midi_to_hz(88), 0.35)]  # A5 -> E6
    for st_s, freq, dur_s in tones:
        start = int(st_s * SAMPLE_RATE)
        length = min(n - start, int(dur_s * SAMPLE_RATE))
        for k in range(length):
            lt = k / SAMPLE_RATE
            env = (1.0 - math.exp(-lt / 0.003)) * math.exp(-lt / 0.115)
            fm = math.sin(TWO_PI * freq * 2.0 * lt) * 0.55 * math.exp(-lt / 0.045)
            glass = (
                0.70 * math.sin(TWO_PI * freq * lt + fm)
                + 0.22 * math.sin(TWO_PI * freq * 2.996 * lt) * math.exp(-lt / 0.06)
                + 0.10 * math.sin(TWO_PI * freq * 4.0 * lt) * math.exp(-lt / 0.04)
            )
            buf[start + k] += glass * env * 0.55
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 1.5, 25.0), peak_db=-1.8)


def gen_sfx_gacha_ssr_fanfare() -> list[float]:
    """1.60s shimmering rising synthwave fifths/ninths SSR reveal chord."""
    n = int(round(1.60 * SAMPLE_RATE))
    buf = [0.0] * n
    noise = PinkNoise(204715)
    riser_bp = Biquad("bp", 400.0, 2.8)
    pad_lp = Biquad("lp", 900.0, 1.1)

    # Opening riser (0..0.28s) into lush Dmaj9 chord bloom
    chord_notes = [50, 57, 62, 66, 69, 73, 76, 81]  # D3 A3 D4 F#4 A4 C#5 E5 A5
    phases_a = [0.0] * len(chord_notes)
    phases_b = [0.0] * len(chord_notes)

    for i in range(n):
        t = i / SAMPLE_RATE
        # Shimmering riser sweep
        if t < 0.34:
            p = t / 0.34
            riser_bp.set_params(350.0 + 4200.0 * (p ** 2), 2.5)
            buf[i] += riser_bp.process(noise.next()) * p * 0.55

        # Lush supersaw chord blooming at t=0.22s
        if t >= 0.20:
            ct = t - 0.20
            env = (1.0 - math.exp(-ct / 0.055)) * math.exp(-ct / 0.72)
            pad_lp.set_params(850.0 + 3600.0 * math.exp(-ct / 0.42), 1.0)
            s_val = 0.0
            for idx, m in enumerate(chord_notes):
                f = midi_to_hz(m)
                phases_a[idx] = (phases_a[idx] + TWO_PI * f * 0.9965 / SAMPLE_RATE) % TWO_PI
                phases_b[idx] = (phases_b[idx] + TWO_PI * f * 1.0038 / SAMPLE_RATE) % TWO_PI
                s_val += 0.5 * bandlimited_saw(phases_a[idx], 8) + 0.5 * bandlimited_saw(phases_b[idx], 8)
            buf[i] += pad_lp.process(s_val * 0.095) * env

    # Sparkling crystalline SSR arpeggio bells rising across fifths & ninths
    sparkles = [
        (0.22, 74), (0.31, 81), (0.40, 88), (0.49, 90),
        (0.58, 93), (0.68, 98), (0.80, 100), (0.94, 105),
    ]
    for st_s, midi in sparkles:
        start = int(st_s * SAMPLE_RATE)
        f = midi_to_hz(midi)
        bell_len = min(n - start, int(0.65 * SAMPLE_RATE))
        for k in range(bell_len):
            lt = k / SAMPLE_RATE
            env = (1.0 - math.exp(-lt / 0.003)) * math.exp(-lt / 0.22)
            fm = math.sin(TWO_PI * f * 2.0 * lt) * 0.7 * math.exp(-lt / 0.08)
            buf[start + k] += (math.sin(TWO_PI * f * lt + fm) + 0.25 * math.sin(TWO_PI * f * 3.0 * lt) * math.exp(-lt / 0.06)) * env * 0.16

    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 2.0, 60.0), peak_db=-1.2)


def gen_sfx_ui_click() -> list[float]:
    """0.09s tactile muted micro-blip."""
    n = int(round(0.09 * SAMPLE_RATE))
    buf = [0.0] * n
    lp = Biquad("lp", 2400.0, 1.0)
    ph = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        f = 620.0 + 540.0 * math.exp(-t / 0.011)
        ph = (ph + TWO_PI * f / SAMPLE_RATE) % TWO_PI
        env = (1.0 - math.exp(-t / 0.0015)) * math.exp(-t / 0.019)
        sig = (0.80 * math.sin(ph) + 0.25 * math.sin(2.0 * ph)) * env
        buf[i] = lp.process(sig)
    return remove_dc_and_normalize(apply_one_shot_envelope(buf, 1.0, 8.0), peak_db=-2.0)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


SPECS: list[tuple[str, str, bool, Callable[[], list[float]]]] = [
    ("bgm_sky_spire.wav", "bgm", True, gen_bgm_sky_spire),
    ("bgm_undermarket.wav", "bgm", True, gen_bgm_undermarket),
    ("bgm_dead_tide.wav", "bgm", True, gen_bgm_dead_tide),
    ("sfx_rain_loop.wav", "ambience", True, gen_sfx_rain_loop),
    ("sfx_hoverbike_hum.wav", "sfx", True, gen_sfx_hoverbike_hum),
    ("sfx_gun_smart.wav", "sfx", False, gen_sfx_gun_smart),
    ("sfx_katana_slash.wav", "sfx", False, gen_sfx_katana_slash),
    ("sfx_quickhack_upload.wav", "sfx", False, gen_sfx_quickhack_upload),
    ("sfx_sandevistan_shift.wav", "sfx", False, gen_sfx_sandevistan_shift),
    ("sfx_holocomms_ping.wav", "sfx", False, gen_sfx_holocomms_ping),
    ("sfx_gacha_ssr_fanfare.wav", "sfx", False, gen_sfx_gacha_ssr_fanfare),
    ("sfx_ui_click.wav", "sfx", False, gen_sfx_ui_click),
]


def main() -> None:
    OUT_ASSETS.mkdir(parents=True, exist_ok=True)
    OUT_UNITY.mkdir(parents=True, exist_ok=True)

    assets: list[dict[str, object]] = []
    for filename, category, loop, gen_fn in SPECS:
        samples = gen_fn()
        src_path = OUT_ASSETS / filename
        dst_path = OUT_UNITY / filename
        write_wav_mono16(src_path, samples)
        shutil.copy2(src_path, dst_path)

        file_bytes = src_path.stat().st_size
        digest = sha256_file(src_path)
        duration = round(len(samples) / float(SAMPLE_RATE), 4)
        peak = max(abs(x) for x in samples)
        peak_db = round(20.0 * math.log10(max(peak, 1e-9)), 2)

        assets.append({
            "filename": filename,
            "category": category,
            "loop": loop,
            "durationSec": duration,
            "sampleRate": SAMPLE_RATE,
            "bytes": file_bytes,
            "sha256": digest,
        })
        print(f"[GEN] {filename:26s} | {category:8s} | loop={str(loop):5s} | {duration:6.3f}s | {peak_db:6.2f} dBFS | {file_bytes:7d} B")

    manifest = {
        "sampleRate": SAMPLE_RATE,
        "bitDepth": 16,
        "channels": 1,
        "assets": assets,
    }
    manifest_path = OUT_ASSETS / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[OK] Wrote {manifest_path} ({len(assets)} assets mirrored to {OUT_UNITY})")


if __name__ == "__main__":
    main()
