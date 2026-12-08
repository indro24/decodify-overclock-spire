/**
 * Zero-asset procedural Web Audio synthesizer.
 *
 * Works 100% offline with no external MP3/OGG files. Safely no-ops in Node/test
 * environments or when muted.
 */

const MUTE_KEY = 'decodify.muted.v1';

type OscType = OscillatorType;

class SoundManager {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this._muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this._muted = false;
    }
  }

  get muted(): boolean {
    return this._muted;
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    if (this._muted) this.stopBgm();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this._muted ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
    return this._muted;
  }

  startBgm(): void {
    if (this._muted || this.bgmTimer || typeof window === 'undefined') return;
    const pattern = [130.81, 164.81, 196.0, 246.94, 196.0, 164.81, 146.83, 196.0];
    this.bgmTimer = setInterval(() => {
      if (this._muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = pattern[this.bgmStep % pattern.length];
      this.bgmStep += 1;
      this.tone(freq, freq, 0.16, 'triangle', 0.016);
    }, 240);
  }

  stopBgm(): void {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscType = 'square',
    volume = 0.08,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  jump(): void {
    this.tone(240, 520, 0.11, 'square', 0.06);
  }

  doubleJump(): void {
    this.tone(380, 760, 0.12, 'triangle', 0.08);
  }

  dash(): void {
    this.tone(620, 180, 0.14, 'sawtooth', 0.07);
  }

  coin(): void {
    this.tone(987, 987, 0.06, 'square', 0.055);
    this.tone(1318, 1318, 0.12, 'square', 0.055, 0.055);
  }

  shard(): void {
    this.tone(660, 660, 0.06, 'triangle', 0.08);
    this.tone(880, 880, 0.06, 'triangle', 0.08, 0.06);
    this.tone(1320, 1760, 0.16, 'triangle', 0.08, 0.12);
  }

  stomp(combo = 1): void {
    const pitchBoost = Math.min(4, Math.max(0, combo - 1)) * 75;
    this.tone(190, 90, 0.11, 'sawtooth', 0.08);
    this.tone(320 + pitchBoost, 480 + pitchBoost, 0.09, 'square', 0.055, 0.04);
  }

  spring(): void {
    this.tone(240, 860, 0.18, 'triangle', 0.09);
  }

  hurt(): void {
    this.tone(220, 85, 0.22, 'sawtooth', 0.1);
  }

  die(): void {
    this.tone(320, 220, 0.14, 'sawtooth', 0.09);
    this.tone(210, 95, 0.28, 'sawtooth', 0.09, 0.14);
  }

  checkpoint(): void {
    this.tone(523, 523, 0.08, 'sine', 0.08);
    this.tone(659, 659, 0.08, 'sine', 0.08, 0.08);
    this.tone(784, 1046, 0.18, 'sine', 0.08, 0.16);
  }

  keycard(): void {
    this.tone(587, 880, 0.09, 'square', 0.06);
    this.tone(1174, 1567, 0.14, 'triangle', 0.07, 0.08);
  }

  unlockGate(): void {
    this.tone(440, 220, 0.12, 'sawtooth', 0.06);
    this.tone(660, 1320, 0.18, 'triangle', 0.08, 0.08);
  }

  switchToggle(): void {
    this.tone(480, 720, 0.08, 'square', 0.055);
  }

  crystal(): void {
    this.tone(740, 1108, 0.12, 'sine', 0.075);
  }

  bossHit(): void {
    this.tone(160, 55, 0.22, 'sawtooth', 0.11);
    this.tone(520, 260, 0.14, 'square', 0.07, 0.06);
  }

  win(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === notes.length - 1 ? 0.28 : 0.1, 'triangle', 0.08, idx * 0.09);
    });
  }

  uiClick(): void {
    this.tone(640, 780, 0.05, 'sine', 0.05);
  }
}

export const sfx = new SoundManager();
