import React, { useEffect, useRef, useState } from 'react';
import { EyeCanvasRenderer } from '../engine/eyeRenderer';
import { RoboEyesEngine } from '../engine/roboEyes';
import { RoboEyesSettings } from '../types/roboEyes';

interface RobotFaceCanvasProps {
  engine: RoboEyesEngine;
  settings: RoboEyesSettings;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onUserInteraction: () => void;
}

export const RobotFaceCanvas: React.FC<RobotFaceCanvasProps> = ({
  engine,
  settings,
  drawerOpen,
  onOpenDrawer,
  onUserInteraction,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<EyeCanvasRenderer | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowHint(false), 3800);
    return () => window.clearTimeout(timer);
  }, []);

  // High-DPI resize & animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current) {
      rendererRef.current = new EyeCanvasRenderer();
    }
    const renderer = rendererRef.current;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    motionQuery.addEventListener('change', onMotionChange);

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      engine.setViewportAspect(rect.width / rect.height);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const frame = engine.step(dt, reducedMotion);
      const current = settingsRef.current;
      renderer.render(canvas, frame, {
        displayMode: current.displayMode,
        matrixDensity: current.matrixDensity,
        colorPreset: current.colorPreset,
      });

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, [engine]);

  // Gesture handling: drag gaze, tap wink/blink, double-tap laugh, swipe-up/long-press drawer
  const gestureRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    moved: boolean;
    startedAtBottom: boolean;
    longPressTimer: number | null;
    longPressFired: boolean;
    lastTapAt: number;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    moved: false,
    startedAtBottom: false,
    longPressTimer: null,
    longPressFired: false,
    lastTapAt: 0,
  });

  const clearLongPress = () => {
    if (gestureRef.current.longPressTimer !== null) {
      window.clearTimeout(gestureRef.current.longPressTimer);
      gestureRef.current.longPressTimer = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawerOpen) return;
    onUserInteraction();

    const rect = e.currentTarget.getBoundingClientRect();
    const g = gestureRef.current;
    g.pointerId = e.pointerId;
    g.startX = e.clientX;
    g.startY = e.clientY;
    g.startTime = performance.now();
    g.moved = false;
    g.longPressFired = false;
    g.startedAtBottom = e.clientY >= rect.bottom - Math.max(56, rect.height * 0.16);

    clearLongPress();
    g.longPressTimer = window.setTimeout(() => {
      if (!g.moved && g.pointerId === e.pointerId) {
        g.longPressFired = true;
        onOpenDrawer();
      }
    }, 480);

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId || g.longPressFired || drawerOpen) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      g.moved = true;
      clearLongPress();
    }

    const rect = e.currentTarget.getBoundingClientRect();
    // Bottom-edge swipe up opens drawer
    if (g.startedAtBottom && dy < -38 && Math.abs(dx) < 80) {
      g.pointerId = null;
      clearLongPress();
      onOpenDrawer();
      return;
    }

    // Track gaze toward fingertip
    if (g.moved) {
      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      engine.setManualGaze(normX, normY, 2.4);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;
    g.pointerId = null;
    clearLongPress();

    if (g.longPressFired || drawerOpen) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (!g.moved) {
      const now = performance.now();
      if (now - g.lastTapAt < 280) {
        // Double tap -> laugh
        g.lastTapAt = 0;
        engine.triggerLaugh();
      } else {
        g.lastTapAt = now;
        const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        engine.setManualGaze(normX * 0.65, normY * 0.65, 1.8);

        if (settingsRef.current.cyclops) {
          engine.triggerBlink(true, true);
        } else if (normX < -0.18) {
          engine.triggerBlink(true, false);
        } else if (normX > 0.18) {
          engine.triggerBlink(false, true);
        } else {
          engine.triggerBlink(true, true);
        }
      }
    }
  };

  const handlePointerCancel = () => {
    gestureRef.current.pointerId = null;
    clearLongPress();
  };

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="block w-full h-full touch-none cursor-pointer"
        aria-label="Robot face interactive eye display"
      />

      {/* Ephemeral discovery hint that fades away so the mounted face remains 100% pure */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-4 flex justify-center transition-opacity duration-500 ${
          showHint && !drawerOpen ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="rounded-lg bg-[#0B0E12]/80 border border-white/10 px-3.5 py-1.5 text-xs font-medium text-[#F0F6FA]/80 backdrop-blur-md">
          Drag eyes to look · Tap to wink · Swipe up or hold for controls
        </div>
      </div>

      {/* Subtle invisible bottom-edge swipe hit area + hairline grabber when hovered/tapped */}
      {!drawerOpen && (
        <button
          type="button"
          onClick={() => {
            onUserInteraction();
            onOpenDrawer();
          }}
          aria-label="Open robot controls"
          className="fixed bottom-1 left-1/2 -translate-x-1/2 z-20 flex h-11 w-32 items-end justify-center pb-2 opacity-20 hover:opacity-70 focus-visible:opacity-90 transition-opacity"
        >
          <span className="h-1 w-14 rounded-full bg-white/60" />
        </button>
      )}
    </div>
  );
};
