import { useCallback, useEffect, useRef, useState } from 'react';
import { roboSynth } from './audio/roboSynth';
import { ControlDrawer } from './components/ControlDrawer';
import { OrientationOverlay } from './components/OrientationOverlay';
import { RobotFaceCanvas } from './components/RobotFaceCanvas';
import { RoboEyesEngine, RoboSoundEvent } from './engine/roboEyes';
import { useMicrophoneReactivity } from './hooks/useMicrophoneReactivity';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useWakeLock } from './hooks/useWakeLock';
import {
  DEFAULT_ROBO_SETTINGS,
  EyeMood,
  RoboEyesSettings,
} from './types/roboEyes';

const STORAGE_KEY = 'roboface-settings-v2';

function loadSettings(): RoboEyesSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROBO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RoboEyesSettings>;
    return {
      ...DEFAULT_ROBO_SETTINGS,
      ...parsed,
      geometry: {
        ...DEFAULT_ROBO_SETTINGS.geometry,
        ...(parsed.geometry ?? {}),
      },
    };
  } catch {
    return DEFAULT_ROBO_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<RoboEyesSettings>(loadSettings);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [portraitBypassed, setPortraitBypassed] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Persist settings locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Monitor landscape orientation for horizontal robot mount
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setPortraitBypassed(false);
      }
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const handleSound = useCallback((event: RoboSoundEvent) => {
    roboSynth.play(event, settingsRef.current.soundEnabled);
  }, []);

  const handleMoodAutoChange = useCallback((mood: EyeMood) => {
    setSettings((prev) => (prev.mood === mood ? prev : { ...prev, mood }));
  }, []);

  const engineRef = useRef<RoboEyesEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new RoboEyesEngine(settings, {
      onSound: handleSound,
      onMoodAutoChange: handleMoodAutoChange,
    });
  }

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  const unlockAudio = useCallback(() => {
    roboSynth.unlock();
  }, []);

  const micState = useMicrophoneReactivity(settings.micReactive, (sample) => {
    engineRef.current?.feedMicrophone(sample.rms, sample.spike);
  });

  const wakeLockState = useWakeLock(settings.keepAwake);
  const pwaState = usePWAInstall();

  return (
    <main className="relative h-full w-full bg-black overflow-hidden">
      <RobotFaceCanvas
        engine={engineRef.current}
        settings={settings}
        drawerOpen={drawerOpen}
        onOpenDrawer={() => setDrawerOpen(true)}
        onUserInteraction={unlockAudio}
      />

      <ControlDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        onChange={setSettings}
        engine={engineRef.current}
        micState={micState}
        wakeLockState={wakeLockState}
        pwaState={pwaState}
        onUserInteraction={unlockAudio}
      />

      {isPortrait && !portraitBypassed && (
        <OrientationOverlay onBypass={() => setPortraitBypassed(true)} />
      )}
    </main>
  );
}
