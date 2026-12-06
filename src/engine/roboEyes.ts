import {
  EyeMood,
  EyeRenderFrame,
  RoboEyesSettings,
  SweatDropState,
} from '../types/roboEyes';

export type RoboSoundEvent =
  | 'blink'
  | 'wink'
  | 'happy'
  | 'tired'
  | 'angry'
  | 'default'
  | 'laugh'
  | 'confused'
  | 'mic-alert';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class RoboEyesEngine {
  private virtualWidth = 240;
  private virtualHeight = 128;

  // Current interpolated state
  private eyeLx = 0;
  private eyeLy = 0;
  private eyeLw = 40;
  private eyeLh = 44;
  private eyeLr = 10;

  private eyeRx = 0;
  private eyeRy = 0;
  private eyeRw = 40;
  private eyeRh = 44;
  private eyeRr = 10;

  private spaceCur = 14;

  // Target gaze in normalized [-1, 1]
  private gazeTargetX = 0;
  private gazeTargetY = 0;
  private manualGazeUntil = 0;

  // Eyelid interpolation
  private eyelidsTiredCur = 0;
  private eyelidsAngryCur = 0;
  private eyelidsHappyCur = 0;

  // Blink / Open state
  private eyeLOpen = true;
  private eyeROpen = true;
  private blinkTimer = 0;
  private nextAutoBlinkAt = 2.4;

  // Idle timer
  private nextIdleMoveAt = 1.8;

  // Auto mood cycle timer
  private nextMoodCycleAt = 9.0;

  // Macro animations
  private laughTimer = 0;
  private confusedTimer = 0;
  private flickerPhase = 0;

  // Mic energy
  private micLevel = 0;
  private lastMicSpikeAt = 0;

  // Sweat drops (3 independent staggered droplets)
  private sweatDrops: SweatDropState[] = [
    { x: 0, y: 2, w: 1, h: 1, yMax: 18, initialX: 28, initialY: 4 },
    { x: 0, y: 2, w: 1, h: 1, yMax: 24, initialX: 0, initialY: 4 },
    { x: 0, y: 2, w: 1, h: 1, yMax: 18, initialX: 210, initialY: 4 },
  ];

  private settings: RoboEyesSettings;
  private onSound?: (event: RoboSoundEvent) => void;
  private onMoodAutoChange?: (mood: EyeMood) => void;

  constructor(
    initialSettings: RoboEyesSettings,
    callbacks?: {
      onSound?: (event: RoboSoundEvent) => void;
      onMoodAutoChange?: (mood: EyeMood) => void;
    }
  ) {
    this.settings = initialSettings;
    this.onSound = callbacks?.onSound;
    this.onMoodAutoChange = callbacks?.onMoodAutoChange;
    this.resetPositionsImmediate();
  }

  public updateSettings(next: RoboEyesSettings) {
    const prevMood = this.settings.mood;
    this.settings = next;
    if (next.mood !== prevMood) {
      this.onSound?.(next.mood);
    }
  }

  public setViewportAspect(aspectRatio: number) {
    const safeAspect = clamp(aspectRatio, 1.3, 2.5);
    this.virtualHeight = 128;
    this.virtualWidth = Math.round(this.virtualHeight * safeAspect);
  }

  public resetPositionsImmediate() {
    const { width, height, borderRadius, spaceBetween } = this.settings.geometry;
    this.eyeLw = width;
    this.eyeLh = height;
    this.eyeLr = borderRadius;
    this.eyeRw = width;
    this.eyeRh = height;
    this.eyeRr = borderRadius;
    this.spaceCur = spaceBetween;
    const totalW = this.settings.cyclops ? width * 1.35 : width * 2 + spaceBetween;
    const baseLx = (this.virtualWidth - totalW) / 2;
    const baseLy = (this.virtualHeight - height) / 2;
    this.eyeLx = baseLx;
    this.eyeLy = baseLy;
    this.eyeRx = baseLx + width + spaceBetween;
    this.eyeRy = baseLy;
  }

  public setManualGaze(normX: number, normY: number, holdSeconds = 2.6) {
    this.gazeTargetX = clamp(normX, -1, 1);
    this.gazeTargetY = clamp(normY, -1, 1);
    this.manualGazeUntil = performance.now() / 1000 + holdSeconds;
  }

  public centerGaze() {
    this.gazeTargetX = 0;
    this.gazeTargetY = 0;
  }

  public triggerBlink(left = true, right = true, silent = false) {
    if (left) this.eyeLOpen = false;
    if (right) this.eyeROpen = false;
    this.blinkTimer = 0.13;
    if (!silent) {
      this.onSound?.(left && right ? 'blink' : 'wink');
    }
  }

  public triggerLaugh() {
    this.laughTimer = 0.56;
    this.confusedTimer = 0;
    this.onSound?.('laugh');
  }

  public triggerConfused() {
    this.confusedTimer = 0.56;
    this.laughTimer = 0;
    this.onSound?.('confused');
  }

  public feedMicrophone(rmsLevel: number, hasOnsetSpike: boolean) {
    this.micLevel = clamp(rmsLevel, 0, 1);
    const now = performance.now() / 1000;
    if (hasOnsetSpike && now - this.lastMicSpikeAt > 1.1) {
      this.lastMicSpikeAt = now;
      // Attentive reaction: glance to a subtle angle and perk eyes
      const rx = (Math.random() * 2 - 1) * 0.72;
      const ry = (Math.random() * 2 - 1) * 0.45;
      this.setManualGaze(rx, ry, 2.0);
      this.onSound?.('mic-alert');
    }
  }

  public getVirtualDimensions() {
    return { width: this.virtualWidth, height: this.virtualHeight };
  }

  public step(dtRaw: number, reducedMotion: boolean): EyeRenderFrame {
    const dt = clamp(dtRaw, 0.001, 0.05);
    const now = performance.now() / 1000;
    const { mood, cyclops, curious, autoBlink, idleWander, autoMoodCycle, sweat, hFlicker, vFlicker, micReactive } =
      this.settings;

    // Scale the configured geometry down if it would overflow the virtual
    // viewport (e.g. portrait fallback, where the aspect ratio is clamped).
    const unscaledTotalW = cyclops
      ? this.settings.geometry.width * 1.35
      : this.settings.geometry.width * 2 + this.settings.geometry.spaceBetween;
    const fit = Math.min(
      1,
      (this.virtualWidth * 0.96) / unscaledTotalW,
      (this.virtualHeight * 0.96) / this.settings.geometry.height,
    );
    const geometry = {
      width: this.settings.geometry.width * fit,
      height: this.settings.geometry.height * fit,
      borderRadius: this.settings.geometry.borderRadius * fit,
      spaceBetween: this.settings.geometry.spaceBetween * fit,
    };

    // 1. Blink timer recovery
    if (this.blinkTimer > 0) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.eyeLOpen = true;
        this.eyeROpen = true;
      }
    }

    // 2. Auto-blinker
    if (autoBlink) {
      this.nextAutoBlinkAt -= dt;
      if (this.nextAutoBlinkAt <= 0) {
        this.triggerBlink(true, true, true);
        this.nextAutoBlinkAt = 2.2 + Math.random() * 3.4;
      }
    }

    // 3. Idle gaze wander (paused briefly after user touch drag)
    if (idleWander && now > this.manualGazeUntil) {
      this.nextIdleMoveAt -= dt;
      if (this.nextIdleMoveAt <= 0) {
        // 35% chance to return near center, else glance around
        if (Math.random() < 0.35) {
          this.gazeTargetX = (Math.random() - 0.5) * 0.25;
          this.gazeTargetY = (Math.random() - 0.5) * 0.2;
        } else {
          this.gazeTargetX = (Math.random() * 2 - 1) * 0.85;
          this.gazeTargetY = (Math.random() * 2 - 1) * 0.65;
        }
        this.nextIdleMoveAt = 1.4 + Math.random() * 2.6;
      }
    } else if (!idleWander && now > this.manualGazeUntil) {
      this.gazeTargetX = 0;
      this.gazeTargetY = 0;
    }

    // 4. Optional auto mood cycling
    if (autoMoodCycle) {
      this.nextMoodCycleAt -= dt;
      if (this.nextMoodCycleAt <= 0) {
        const moods: EyeMood[] = ['default', 'happy', 'tired', 'angry'];
        const candidates = moods.filter((m) => m !== mood);
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        this.settings = { ...this.settings, mood: picked };
        this.onMoodAutoChange?.(picked);
        this.nextMoodCycleAt = 7.0 + Math.random() * 5.0;
      }
    }

    // 5. Macro animation timers
    let laughOffsetY = 0;
    let laughExtraHappy = 0;
    if (this.laughTimer > 0) {
      this.laughTimer = Math.max(0, this.laughTimer - dt);
      if (!reducedMotion) {
        laughOffsetY = Math.sin(this.laughTimer * Math.PI * 14) * 5.5;
      }
      laughExtraHappy = geometry.height * 0.48;
    }

    let confusedOffsetX = 0;
    if (this.confusedTimer > 0) {
      this.confusedTimer = Math.max(0, this.confusedTimer - dt);
      if (!reducedMotion) {
        confusedOffsetX = Math.sin(this.confusedTimer * Math.PI * 14) * 7.0;
      }
    }

    // 6. Flicker
    this.flickerPhase += dt * 48;
    const hFlick = hFlicker && !reducedMotion ? (Math.sin(this.flickerPhase * 1.9) >= 0 ? 2.2 : -2.2) : 0;
    const vFlick = vFlicker && !reducedMotion ? (Math.cos(this.flickerPhase * 2.3) >= 0 ? 1.8 : -1.8) : 0;

    // 7. Target eye geometry & Curiosity outer-eye boost
    const micBoost = micReactive ? this.micLevel * 9.0 : 0;
    const baseW = cyclops ? geometry.width * 1.35 : geometry.width;
    const baseH = geometry.height + micBoost;

    let targetLw = baseW;
    let targetLh = this.eyeLOpen ? baseH : 2.5;
    let targetRw = baseW;
    let targetRh = this.eyeROpen ? baseH : 2.5;

    if (curious && !cyclops) {
      if (this.gazeTargetX < -0.35 && this.eyeLOpen) {
        targetLh *= 1 + Math.min(0.28, (-this.gazeTargetX - 0.35) * 0.42);
      } else if (this.gazeTargetX > 0.35 && this.eyeROpen) {
        targetRh *= 1 + Math.min(0.28, (this.gazeTargetX - 0.35) * 0.42);
      }
    }

    const targetSpace = cyclops ? 0 : geometry.spaceBetween;
    const targetR = clamp(geometry.borderRadius, 1, Math.min(baseW, baseH) / 2);

    // Compute bounds for gaze translation inside virtual screen
    const totalDefaultW = cyclops ? baseW : baseW * 2 + targetSpace;
    const maxOffsetX = Math.max(10, (this.virtualWidth - totalDefaultW) * 0.38);
    const maxOffsetY = Math.max(8, (this.virtualHeight - geometry.height) * 0.36);

    const centerX = (this.virtualWidth - totalDefaultW) / 2 + this.gazeTargetX * maxOffsetX;
    const centerY = (this.virtualHeight - geometry.height) / 2 + this.gazeTargetY * maxOffsetY;

    const targetLx = centerX;
    const targetLy = centerY + (baseH - targetLh) / 2;
    const targetRx = centerX + targetLw + targetSpace;
    const targetRy = centerY + (baseH - targetRh) / 2;

    // Smooth interpolation (fast snappy RoboEyes feel)
    const posLambda = reducedMotion ? 24 : 15;
    const sizeLambda = reducedMotion ? 26 : 18;
    const lidLambda = reducedMotion ? 24 : 14;

    this.eyeLx = damp(this.eyeLx, targetLx, posLambda, dt);
    this.eyeLy = damp(this.eyeLy, targetLy, posLambda, dt);
    this.eyeLw = damp(this.eyeLw, targetLw, sizeLambda, dt);
    this.eyeLh = damp(this.eyeLh, targetLh, sizeLambda * 1.2, dt);
    this.eyeLr = damp(this.eyeLr, targetR, sizeLambda, dt);

    this.eyeRx = damp(this.eyeRx, targetRx, posLambda, dt);
    this.eyeRy = damp(this.eyeRy, targetRy, posLambda, dt);
    this.eyeRw = damp(this.eyeRw, targetRw, sizeLambda, dt);
    this.eyeRh = damp(this.eyeRh, targetRh, sizeLambda * 1.2, dt);
    this.eyeRr = damp(this.eyeRr, targetR, sizeLambda, dt);

    this.spaceCur = damp(this.spaceCur, targetSpace, sizeLambda, dt);

    // 8. Mood eyelid targets (matching FluxGarage RoboEyes ratios)
    const activeMood = this.laughTimer > 0 ? 'happy' : mood;
    const targetTired = activeMood === 'tired' ? geometry.height * 0.48 : 0;
    const targetAngry = activeMood === 'angry' ? geometry.height * 0.48 : 0;
    const targetHappy =
      activeMood === 'happy'
        ? Math.max(geometry.height * 0.48, laughExtraHappy)
        : laughExtraHappy;

    this.eyelidsTiredCur = damp(this.eyelidsTiredCur, targetTired, lidLambda, dt);
    this.eyelidsAngryCur = damp(this.eyelidsAngryCur, targetAngry, lidLambda, dt);
    this.eyelidsHappyCur = damp(this.eyelidsHappyCur, targetHappy, lidLambda, dt);

    // 9. Sweat drops animation
    if (sweat) {
      this.stepSweatDrops(dt, reducedMotion);
    }

    return {
      virtualWidth: this.virtualWidth,
      virtualHeight: this.virtualHeight,
      cyclops,
      left: {
        x: this.eyeLx + confusedOffsetX + hFlick,
        y: this.eyeLy + laughOffsetY + vFlick,
        w: this.eyeLw,
        h: Math.max(2, this.eyeLh),
        r: Math.min(this.eyeLr, this.eyeLw / 2, Math.max(1, this.eyeLh / 2)),
      },
      right: {
        x: this.eyeRx + confusedOffsetX + hFlick,
        y: this.eyeRy + laughOffsetY + vFlick,
        w: this.eyeRw,
        h: Math.max(2, this.eyeRh),
        r: Math.min(this.eyeRr, this.eyeRw / 2, Math.max(1, this.eyeRh / 2)),
      },
      eyelidsTiredHeight: this.eyelidsTiredCur,
      eyelidsAngryHeight: this.eyelidsAngryCur,
      eyelidsHappyBottomOffset: this.eyelidsHappyCur,
      sweatDrops: this.sweatDrops,
      sweatActive: sweat,
    };
  }

  private stepSweatDrops(dt: number, reducedMotion: boolean) {
    const anchors = [
      Math.max(12, this.eyeLx - 18),
      this.virtualWidth * 0.5,
      Math.min(this.virtualWidth - 14, (this.settings.cyclops ? this.eyeLx + this.eyeLw : this.eyeRx + this.eyeRw) + 14),
    ];

    this.sweatDrops.forEach((drop, idx) => {
      if (drop.y <= drop.initialY) {
        drop.initialX = anchors[idx] + (Math.random() - 0.5) * 8;
        drop.x = drop.initialX;
      }
      const speed = reducedMotion ? 8 : 16 + idx * 3;
      drop.y += speed * dt;
      if (drop.y <= drop.yMax * 0.5) {
        drop.w = Math.min(3.5, drop.w + 7 * dt);
        drop.h = Math.min(6.5, drop.h + 13 * dt);
      } else {
        drop.w = Math.max(0.5, drop.w - 5 * dt);
        drop.h = Math.max(0.5, drop.h - 10 * dt);
      }
      if (drop.y >= drop.yMax) {
        drop.y = 3;
        drop.w = 1;
        drop.h = 1;
      }
    });
  }
}
