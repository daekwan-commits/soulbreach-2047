import type { DistrictId } from '../types';

export type SfxName =
  | 'gun'
  | 'rail'
  | 'smart'
  | 'katana'
  | 'quickhack'
  | 'sandevistan'
  | 'hoverbike'
  | 'holoPing'
  | 'ssr'
  | 'hit'
  | 'explosion'
  | 'claim'
  | 'partner';

export class CyberAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private muted = false;
  private currentDistrict: DistrictId = 'undermarket';
  private started = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.24;
      this.masterGain.connect(this.ctx.destination);
      this.started = true;
      this.startMusicLoop();
    } catch {
      // Ignore audio init errors in headless environments.
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.24, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setDistrict(district: DistrictId): void {
    this.currentDistrict = district;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const s = this.step++;

      if (this.currentDistrict === 'sky_spire') {
        // Crystalline ascending arpeggio
        const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 329.63];
        const freq = notes[s % notes.length];
        this.tone(freq, 0.24, 'triangle', 0.045, now);
        if (s % 4 === 0) {
          this.tone(130.81, 0.9, 'sine', 0.06, now);
        }
      } else if (this.currentDistrict === 'undermarket') {
        // Driving cyberpunk synthwave bass
        const bass = [55.0, 55.0, 65.41, 55.0, 73.42, 65.41, 55.0, 49.0];
        const freq = bass[s % bass.length];
        this.tone(freq, 0.16, 'sawtooth', 0.075, now, 340);
        if (s % 2 === 1) {
          this.noiseBurst(0.035, 6500, 0.02, now);
        }
        if (s % 8 === 0 || s % 8 === 5) {
          this.tone(220 * (s % 8 === 0 ? 1 : 1.5), 0.18, 'square', 0.02, now, 1200);
        }
      } else {
        // Ominous Dead Tide sub-drone + glitch ping
        if (s % 4 === 0) {
          this.tone(41.2, 1.15, 'sawtooth', 0.055, now, 160);
          this.tone(43.65, 1.15, 'sine', 0.05, now);
        }
        if (s % 7 === 0) {
          this.tone(880 + (s % 3) * 190, 0.09, 'square', 0.018, now, 1800);
        }
      }
    }, 240);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    startTime: number,
    filterHz?: number,
    freqEnd?: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + dur);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    if (filterHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  private noiseBurst(dur: number, hpHz: number, vol: number, startTime: number): void {
    if (!this.ctx || !this.masterGain) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hpHz;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
  }

  public play(name: SfxName): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'gun':
        this.tone(540, 0.09, 'sawtooth', 0.14, t, 2200, 120);
        this.noiseBurst(0.04, 1400, 0.06, t);
        break;
      case 'rail':
        this.tone(1100, 0.24, 'sawtooth', 0.16, t, 3800, 140);
        this.tone(240, 0.18, 'square', 0.1, t, 900, 60);
        break;
      case 'smart':
        this.tone(360, 0.16, 'triangle', 0.12, t, undefined, 980);
        this.tone(420, 0.18, 'sine', 0.09, t + 0.04, undefined, 1180);
        break;
      case 'katana':
        this.noiseBurst(0.14, 1800, 0.14, t);
        this.tone(920, 0.12, 'sawtooth', 0.12, t, 4200, 210);
        break;
      case 'quickhack':
        this.tone(660, 0.11, 'square', 0.09, t, 3000, 1320);
        this.tone(990, 0.16, 'triangle', 0.09, t + 0.08, undefined, 480);
        break;
      case 'sandevistan':
        this.tone(880, 0.45, 'sawtooth', 0.15, t, 1800, 90);
        this.tone(1760, 0.35, 'sine', 0.08, t, undefined, 220);
        break;
      case 'hoverbike':
        this.tone(95, 0.28, 'sawtooth', 0.11, t, 420, 210);
        break;
      case 'holoPing':
        this.tone(740, 0.08, 'sine', 0.1, t);
        this.tone(1108, 0.14, 'sine', 0.1, t + 0.06);
        break;
      case 'ssr':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, 0.42, 'triangle', 0.13, t + i * 0.09);
        });
        break;
      case 'hit':
        this.tone(180, 0.08, 'square', 0.1, t, 800, 75);
        break;
      case 'explosion':
        this.noiseBurst(0.28, 120, 0.2, t);
        this.tone(110, 0.28, 'sawtooth', 0.18, t, 360, 32);
        break;
      case 'claim':
        this.tone(587.33, 0.1, 'triangle', 0.11, t);
        this.tone(880, 0.18, 'triangle', 0.12, t + 0.07);
        break;
      case 'partner':
        this.tone(330, 0.12, 'sawtooth', 0.12, t, 2200, 660);
        this.tone(495, 0.22, 'triangle', 0.13, t + 0.06, undefined, 990);
        break;
    }
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
