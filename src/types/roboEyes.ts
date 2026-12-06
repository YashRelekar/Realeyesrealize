export type EyeMood = 'default' | 'happy' | 'tired' | 'angry';

export type DisplayMode = 'matrix' | 'oled';

export type MatrixDensity = 'coarse' | 'medium' | 'fine';

export type ColorPresetId = 'ice-cyan' | 'amber' | 'emerald' | 'coral' | 'pure-white';

export interface ColorPreset {
  id: ColorPresetId;
  label: string;
  hex: string;
  glow: string;
}

export const COLOR_PRESETS: ColorPreset[] = [
  { id: 'ice-cyan', label: 'Ice Cyan', hex: '#BFFBFF', glow: 'rgba(191, 251, 255, 0.35)' },
  { id: 'amber', label: 'Amber', hex: '#FFC857', glow: 'rgba(255, 200, 87, 0.35)' },
  { id: 'emerald', label: 'Emerald', hex: '#5CFFA8', glow: 'rgba(92, 255, 168, 0.35)' },
  { id: 'coral', label: 'Coral', hex: '#FF5A6E', glow: 'rgba(255, 90, 110, 0.38)' },
  { id: 'pure-white', label: 'OLED White', hex: '#F5FAFF', glow: 'rgba(245, 250, 255, 0.28)' },
];

export interface EyeGeometrySettings {
  width: number;       // 24..128 virtual units
  height: number;      // 24..128 virtual units
  borderRadius: number;// 2..48 virtual units
  spaceBetween: number;// 6..72 virtual units
}

export interface RoboEyesSettings {
  mood: EyeMood;
  displayMode: DisplayMode;
  matrixDensity: MatrixDensity;
  colorPreset: ColorPresetId;
  geometry: EyeGeometrySettings;
  autoBlink: boolean;
  idleWander: boolean;
  autoMoodCycle: boolean;
  curious: boolean;
  cyclops: boolean;
  sweat: boolean;
  hFlicker: boolean;
  vFlicker: boolean;
  soundEnabled: boolean;
  micReactive: boolean;
  keepAwake: boolean;
}

export const DEFAULT_ROBO_SETTINGS: RoboEyesSettings = {
  mood: 'default',
  displayMode: 'matrix',
  matrixDensity: 'coarse',
  colorPreset: 'ice-cyan',
  geometry: {
    width: 80,
    height: 88,
    borderRadius: 20,
    spaceBetween: 28,
  },
  autoBlink: true,
  idleWander: true,
  autoMoodCycle: false,
  curious: true,
  cyclops: false,
  sweat: false,
  hFlicker: false,
  vFlicker: false,
  soundEnabled: true,
  micReactive: false,
  keepAwake: true,
};

export interface SweatDropState {
  x: number;
  y: number;
  w: number;
  h: number;
  yMax: number;
  initialX: number;
  initialY: number;
}

export interface EyeRenderFrame {
  virtualWidth: number;
  virtualHeight: number;
  cyclops: boolean;
  left: {
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
  };
  right: {
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
  };
  eyelidsTiredHeight: number;
  eyelidsAngryHeight: number;
  eyelidsHappyBottomOffset: number;
  sweatDrops: SweatDropState[];
  sweatActive: boolean;
}
