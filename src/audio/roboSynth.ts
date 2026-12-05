import { RoboSoundEvent } from '../engine/roboEyes';

class RoboSynth {
  private ctx: AudioContext | null = null;

  public unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public play(event: RoboSoundEvent, enabled: boolean) {
    if (!enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;

    switch (event) {
      case 'blink': {
        this.tone(ctx, 'sine', 620, 440, now, 0.045, 0.045);
        break;
      }
      case 'wink': {
        this.tone(ctx, 'triangle', 740, 980, now, 0.07, 0.07);
        break;
      }
      case 'default': {
        this.tone(ctx, 'sine', 520, 640, now, 0.08, 0.07);
        break;
      }
      case 'happy': {
        this.tone(ctx, 'triangle', 580, 780, now, 0.09, 0.09);
        this.tone(ctx, 'triangle', 840, 1180, now + 0.08, 0.11, 0.09);
        break;
      }
      case 'tired': {
        this.tone(ctx, 'sine', 420, 220, now, 0.24, 0.08);
        break;
      }
      case 'angry': {
        this.tone(ctx, 'sawtooth', 210, 145, now, 0.18, 0.06);
        this.tone(ctx, 'sawtooth', 165, 130, now + 0.12, 0.14, 0.05);
        break;
      }
      case 'laugh': {
        const notes = [660, 880, 740, 990, 1180];
        notes.forEach((freq, idx) => {
          this.tone(ctx, 'triangle', freq, freq * 1.12, now + idx * 0.075, 0.065, 0.085);
        });
        break;
      }
      case 'confused': {
        this.tone(ctx, 'sine', 480, 680, now, 0.11, 0.08);
        this.tone(ctx, 'sine', 680, 430, now + 0.11, 0.12, 0.08);
        this.tone(ctx, 'sine', 430, 590, now + 0.23, 0.13, 0.07);
        break;
      }
      case 'mic-alert': {
        this.tone(ctx, 'sine', 760, 1040, now, 0.07, 0.06);
        break;
      }
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const roboSynth = new RoboSynth();
