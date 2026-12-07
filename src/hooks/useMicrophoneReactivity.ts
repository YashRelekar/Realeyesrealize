import { useCallback, useEffect, useRef, useState } from 'react';

export interface MicSample {
  rms: number;
  spike: boolean;
}

export function useMicrophoneReactivity(
  enabled: boolean,
  onSample?: (sample: MicSample) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  const stop = useCallback(() => {
    setIsListening(false);
    setLevel(0);
  }, []);

  useEffect(() => {
    if (!enabled) {
      stop();
      setError(null);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let prevRms = 0;
    let smoothRms = 0;
    let uiTick = 0;

    async function start() {
      try {
        if (!window.isSecureContext) {
          throw new Error(
            'Microphone requires a secure connection (HTTPS). Open the app via https:// or localhost.'
          );
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Microphone input is not supported in this browser.');
        }

        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error('Web Audio API is unavailable.');
        }

        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        setIsListening(true);
        setError(null);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.min(1, Math.sqrt(sumSq / data.length) * 3.8);
          smoothRms = smoothRms * 0.72 + rms * 0.28;
          const spike = rms - prevRms > 0.22 && rms > 0.26;
          prevRms = prevRms * 0.8 + rms * 0.2;

          onSampleRef.current?.({ rms: smoothRms, spike });

          uiTick++;
          if (uiTick % 4 === 0) {
            setLevel(smoothRms);
          }

          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Microphone permission denied.'
          );
          setIsListening(false);
        }
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx) {
        void audioCtx.close();
      }
      setIsListening(false);
      setLevel(0);
    };
  }, [enabled, stop]);

  return { isListening, level, error };
}
