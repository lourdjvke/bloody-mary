import React, { useEffect, useState } from 'react';
import { HERO_ARTWORK_URL } from '../game/data';

interface LoadingScreenProps {
  onComplete: () => void;
}

const STAGES = [
  'Initializing 3D renderer and shaders',
  'Generating procedural PBR surfaces',
  'Loading rigged operator assemblies',
  'Assembling modular weapon attachments',
  'Preparing combat environments',
  'Calibrating tactical audio engine',
  'Ready for deployment',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 2200;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const pct = Math.round(eased * 100);
      setProgress(pct);
      setStageIdx(Math.min(STAGES.length - 1, Math.floor(t * STAGES.length)));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        window.setTimeout(onComplete, 240);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d10] flex flex-col justify-between">
      {/* Background Hero Artwork */}
      {!imgError ? (
        <img
          src={HERO_ARTWORK_URL}
          alt="BLOODY MARY tactical operator"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#191d24] via-[#12151a] to-[#2e0e14]" />
      )}

      {/* Contrast scrims */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d10] via-[#0b0d10]/35 to-[#0b0d10]/70" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d10]/75 via-transparent to-[#0b0d10]/65" />

      {/* Top wordmark accent */}
      <div className="relative z-10 px-6 md:px-12 pt-8 flex items-center justify-between">
        <div className="text-xs tracking-[0.22em] text-[#cbd5e1] font-medium">
          Tactical 3D Combat
        </div>
        <button
          onClick={onComplete}
          className="px-3 py-1.5 text-xs font-medium text-[#e2e8f0] hover:text-white border border-white/15 bg-[#0b0d10]/60 transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip
        </button>
      </div>

      {/* Bottom brand & progress */}
      <div className="relative z-10 px-6 md:px-12 pb-10 max-w-2xl w-full">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2.5 h-10 bg-[#d92638]" />
          <h1
            className="font-display font-extrabold tracking-tight text-white leading-none"
            style={{ fontSize: 'clamp(3rem, 7vw, 5.5rem)' }}
          >
            BLOODY MARY
          </h1>
        </div>
        <p className="text-sm text-[#cbd5e1] max-w-lg mb-8 pl-5">
          First-person and third-person mobile tactical warfare. Live Gunsmith engineering, ballistic combat, physical ordnance, and Battle Royale.
        </p>

        <div className="w-full max-w-xl">
          <div className="flex items-center justify-between text-xs text-[#cbd5e1] mb-2">
            <span>{STAGES[stageIdx]}</span>
            <span className="font-mono-num text-white font-semibold">{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-white/12 overflow-hidden">
            <div
              className="h-full bg-[#d92638] transition-all duration-100 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
