import React from 'react';
import { RotateCw } from 'lucide-react';

interface OrientationOverlayProps {
  onBypass: () => void;
}

export const OrientationOverlay: React.FC<OrientationOverlayProps> = ({ onBypass }) => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-8 text-center safe-area-inset">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0B0E12] border border-white/10 text-[#BFFBFF]">
        <RotateCw className="h-7 w-7" />
      </div>
      <h1 className="mt-6 text-xl font-semibold tracking-tight text-[#F0F6FA] text-balance">
        Rotate phone to landscape
      </h1>
      <p className="mt-2 max-w-xs text-sm text-[#94A3B8] leading-relaxed">
        RoboFace is calibrated for horizontal robot head mounts. Turn your iPhone sideways for the edge-to-edge visor display.
      </p>
      <button
        type="button"
        onClick={onBypass}
        className="mt-8 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B0E12] border border-white/15 text-xs font-medium text-[#F0F6FA]/80 hover:text-white hover:border-white/30 transition-colors"
      >
        Continue in portrait anyway
      </button>
    </div>
  );
};
