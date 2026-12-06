import React, { useState } from 'react';
import {
  Download,
  Eye,
  Mic,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RoboEyesEngine } from '../engine/roboEyes';
import {
  COLOR_PRESETS,
  DEFAULT_ROBO_SETTINGS,
  EyeMood,
  MatrixDensity,
  RoboEyesSettings,
} from '../types/roboEyes';

type DrawerTab = 'emote' | 'motion' | 'style' | 'device';

interface ControlDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: RoboEyesSettings;
  onChange: (updater: (prev: RoboEyesSettings) => RoboEyesSettings) => void;
  engine: RoboEyesEngine;
  micState: {
    isListening: boolean;
    level: number;
    error: string | null;
  };
  wakeLockState: {
    isActive: boolean;
    isSupported: boolean;
  };
  pwaState: {
    isInstallable: boolean;
    isInstalled: boolean;
    isIOS: boolean;
    install: () => Promise<boolean>;
  };
  onUserInteraction: () => void;
}

const MOODS: { id: EyeMood; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'happy', label: 'Happy' },
  { id: 'tired', label: 'Tired' },
  { id: 'angry', label: 'Angry' },
];

export const ControlDrawer: React.FC<ControlDrawerProps> = ({
  open,
  onClose,
  settings,
  onChange,
  engine,
  micState,
  wakeLockState,
  pwaState,
  onUserInteraction,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('emote');
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!open) return null;

  const activeColor =
    COLOR_PRESETS.find((c) => c.id === settings.colorPreset)?.hex ?? '#BFFBFF';

  const setMood = (mood: EyeMood) => {
    onUserInteraction();
    onChange((prev) => ({ ...prev, mood }));
  };

  const toggleFlag = (
    key:
      | 'autoBlink'
      | 'idleWander'
      | 'autoMoodCycle'
      | 'curious'
      | 'cyclops'
      | 'sweat'
      | 'hFlicker'
      | 'vFlicker'
      | 'soundEnabled'
      | 'micReactive'
      | 'keepAwake'
  ) => {
    onUserInteraction();
    onChange((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateGeometry = (
    key: keyof RoboEyesSettings['geometry'],
    value: number
  ) => {
    onChange((prev) => ({
      ...prev,
      geometry: {
        ...prev.geometry,
        [key]: value,
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        aria-label="Robot face controls"
        className="w-full max-w-3xl max-h-[84vh] flex flex-col rounded-t-3xl bg-[#0B0E12]/95 border-t border-x border-white/10 shadow-2xl overflow-hidden"
        style={{
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        }}
      >
        {/* Top bar inside sheet */}
        <div className="flex items-center justify-between gap-4 px-4 pt-3 pb-2 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/60 border border-white/10 overflow-x-auto">
            {(
              [
                { id: 'emote', label: 'Emote', icon: Sparkles },
                { id: 'motion', label: 'Motion', icon: Eye },
                { id: 'style', label: 'Style', icon: Sliders },
                { id: 'device', label: 'Device', icon: Mic },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#182029] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close controls"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable tab body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
          {activeTab === 'emote' && (
            <>
              <div>
                <h2 className="text-xs font-medium text-[#94A3B8] mb-2.5">
                  Expression Mood
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {MOODS.map((m) => {
                    const selected = settings.mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMood(m.id)}
                        style={
                          selected
                            ? {
                                borderColor: activeColor,
                                color: activeColor,
                              }
                            : undefined
                        }
                        className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-white/10'
                            : 'bg-black/50 border-white/10 text-[#F0F6FA] hover:border-white/25'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-xs font-medium text-[#94A3B8] mb-2.5">
                  Quick Reactions
                </h2>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.triggerBlink(true, true);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Blink
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.triggerBlink(true, false);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Wink Left
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.triggerBlink(false, true);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Wink Right
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.triggerLaugh();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Laugh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.triggerConfused();
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Confused
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteraction();
                      engine.setManualGaze(0, 0, 1.5);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs font-medium text-[#F0F6FA] hover:border-white/25 active:scale-[0.98] transition"
                  >
                    Center Gaze
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'motion' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { key: 'autoBlink', title: 'Auto Blink', desc: 'Periodic natural blinking' },
                  { key: 'idleWander', title: 'Idle Wander', desc: 'Autonomous eye glancing' },
                  { key: 'autoMoodCycle', title: 'Auto Mood Cycle', desc: 'Shift moods over time' },
                  { key: 'curious', title: 'Curiosity', desc: 'Outer eye grows when looking wide' },
                  { key: 'cyclops', title: 'Cyclops Mode', desc: 'Merge into a single central eye' },
                  { key: 'sweat', title: 'Sweat Drops', desc: 'Animated upper-corner droplets' },
                  { key: 'hFlicker', title: 'Horizontal Flicker', desc: 'Subtle horizontal shiver' },
                  { key: 'vFlicker', title: 'Vertical Flicker', desc: 'Subtle vertical shiver' },
                ] as const
              ).map(({ key, title, desc }) => {
                const enabled = settings[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleFlag(key)}
                    className="min-h-[52px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 hover:border-white/20 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F0F6FA] truncate">
                        {title}
                      </div>
                      <div className="text-xs text-[#94A3B8] truncate">{desc}</div>
                    </div>
                    <span
                      style={enabled ? { backgroundColor: activeColor } : undefined}
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        enabled ? 'justify-end' : 'justify-start bg-white/15'
                      }`}
                    >
                      <span className="h-5 w-5 rounded-full bg-black shadow-sm" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'style' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#94A3B8] mb-1.5">
                    Renderer Preset
                  </div>
                  <div className="inline-flex p-1 rounded-xl bg-black/60 border border-white/10">
                    {(
                      [
                        { id: 'matrix', label: 'Pixel Matrix' },
                        { id: 'oled', label: 'Smooth OLED' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({ ...prev, displayMode: mode.id }))
                        }
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          settings.displayMode === mode.id
                            ? 'bg-[#182029] text-white'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                {settings.displayMode === 'matrix' && (
                  <div>
                    <div className="text-xs font-medium text-[#94A3B8] mb-1.5">
                      Grid Density
                    </div>
                    <div className="inline-flex p-1 rounded-xl bg-black/60 border border-white/10">
                      {(['coarse', 'medium', 'fine'] as MatrixDensity[]).map(
                        (density) => (
                          <button
                            key={density}
                            type="button"
                            onClick={() =>
                              onChange((prev) => ({
                                ...prev,
                                matrixDensity: density,
                              }))
                            }
                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                              settings.matrixDensity === density
                                ? 'bg-[#182029] text-white'
                                : 'text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {density}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-[#94A3B8] mb-2">
                  LED Phosphor Color
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {COLOR_PRESETS.map((preset) => {
                    const selected = settings.colorPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({ ...prev, colorPreset: preset.id }))
                        }
                        className={`min-h-[44px] flex items-center justify-center gap-2 px-2 py-2 rounded-xl border text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-white/10 border-white/40 text-white'
                            : 'bg-black/50 border-white/10 text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span className="hidden sm:inline truncate">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { key: 'width', label: 'Eye Width', min: 24, max: 128 },
                    { key: 'height', label: 'Eye Height', min: 24, max: 128 },
                    { key: 'borderRadius', label: 'Corner Radius', min: 2, max: 48 },
                    { key: 'spaceBetween', label: 'Eye Spacing', min: 6, max: 72 },
                  ] as const
                ).map(({ key, label, min, max }) => (
                  <label
                    key={key}
                    className="flex flex-col gap-1.5 px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F0F6FA]">{label}</span>
                      <span className="font-mono tabular-nums text-[#94A3B8]">
                        {settings.geometry[key]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={settings.geometry[key]}
                      onChange={(e) =>
                        updateGeometry(key, Number(e.target.value))
                      }
                      style={{ accentColor: activeColor }}
                      className="w-full h-6 cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onChange(() => ({
                      ...DEFAULT_ROBO_SETTINGS,
                      soundEnabled: settings.soundEnabled,
                      micReactive: settings.micReactive,
                      keepAwake: settings.keepAwake,
                    }))
                  }
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-white/15 text-xs font-medium text-[#94A3B8] hover:text-white hover:border-white/30 transition-colors"
                >
                  Reset Geometry & Style
                </button>
              </div>
            </div>
          )}

          {activeTab === 'device' && (
            <div className="space-y-3">
              {/* Sound Chirps */}
              <button
                type="button"
                onClick={() => toggleFlag('soundEnabled')}
                className="w-full min-h-[52px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/50 border border-white/10 hover:border-white/20 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#BFFBFF] shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F0F6FA]">
                      Retro Robot Chirps
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      Synthesized beeps on blinks, moods, and reactions
                    </div>
                  </div>
                </div>
                <span
                  style={
                    settings.soundEnabled ? { backgroundColor: activeColor } : undefined
                  }
                  className={`h-6 w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                    settings.soundEnabled
                      ? 'justify-end'
                      : 'justify-start bg-white/15'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-black shadow-sm" />
                </span>
              </button>

              {/* Microphone Reactivity */}
              <div className="rounded-xl bg-black/50 border border-white/10 px-4 py-3 space-y-2.5">
                <button
                  type="button"
                  onClick={() => toggleFlag('micReactive')}
                  className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Mic
                      className={`w-4 h-4 shrink-0 ${
                        micState.isListening ? 'text-[#5CFFA8]' : 'text-[#94A3B8]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F0F6FA]">
                        Microphone Reactivity
                      </div>
                      <div className="text-xs text-[#94A3B8]">
                        Pulse eye height and glance toward sudden sounds
                      </div>
                    </div>
                  </div>
                  <span
                    style={
                      settings.micReactive ? { backgroundColor: activeColor } : undefined
                    }
                    className={`h-6 w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                      settings.micReactive
                        ? 'justify-end'
                        : 'justify-start bg-white/15'
                    }`}
                  >
                    <span className="h-5 w-5 rounded-full bg-black shadow-sm" />
                  </span>
                </button>

                {settings.micReactive && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-75"
                        style={{
                          width: `${Math.round(micState.level * 100)}%`,
                          backgroundColor: activeColor,
                        }}
                      />
                    </div>
                    {micState.error && (
                      <p className="text-xs text-[#FF5A6E]">{micState.error}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Screen Wake Lock */}
              <button
                type="button"
                onClick={() => toggleFlag('keepAwake')}
                className="w-full min-h-[52px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/50 border border-white/10 hover:border-white/20 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Sun
                    className={`w-4 h-4 shrink-0 ${
                      wakeLockState.isActive ? 'text-[#FFC857]' : 'text-[#94A3B8]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F0F6FA]">
                      Keep Screen Awake
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {wakeLockState.isSupported
                        ? wakeLockState.isActive
                          ? 'Screen Wake Lock active while mounted'
                          : 'Prevent iPhone screen sleep while displayed'
                        : 'Wake Lock unsupported on this browser'}
                    </div>
                  </div>
                </div>
                <span
                  style={
                    settings.keepAwake ? { backgroundColor: activeColor } : undefined
                  }
                  className={`h-6 w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                    settings.keepAwake
                      ? 'justify-end'
                      : 'justify-start bg-white/15'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-black shadow-sm" />
                </span>
              </button>

              {/* In-App PWA Install */}
              {!pwaState.isInstalled &&
                (pwaState.isInstallable || pwaState.isIOS) && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/50 border border-white/10">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F0F6FA]">
                        Install Edge-to-Edge App
                      </div>
                      <div className="text-xs text-[#94A3B8]">
                        Launch fullscreen from your Home Screen offline
                      </div>
                    </div>
                    {pwaState.isInstallable ? (
                      <button
                        type="button"
                        onClick={() => void pwaState.install()}
                        style={{ backgroundColor: activeColor }}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-black flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        Install App
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowIOSGuide(true)}
                        style={{ backgroundColor: activeColor }}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-black flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Download className="w-4 h-4" />
                        Install on iPhone
                      </button>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>
      </section>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#0B0E12] border border-white/15 p-5 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Install RoboFace on iPhone
            </h3>
            <ol className="mt-3 space-y-2 text-sm text-[#CBD5E1]">
              <li>
                1. Tap the <strong className="text-white">Share</strong> button in
                Safari&apos;s toolbar.
              </li>
              <li>
                2. Scroll down and tap{' '}
                <strong className="text-white">Add to Home Screen</strong>.
              </li>
              <li>
                3. Open <strong className="text-white">RoboFace</strong> from your
                Home Screen for a true edge-to-edge display.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
