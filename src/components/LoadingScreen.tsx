import React, { useEffect, useState } from 'react';
import { dismissNativeSplash } from '../game/mach';

interface LoadingScreenProps {
  onComplete: () => void;
}

const SPLASH_IMG = '/src/assets/images/splash_landscape_1797829576319.jpg';

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Dismiss the native APK splash cleanly once React paints our landscape loader
    dismissNativeSplash();
    const start = performance.now();
    const duration = 1800;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        window.setTimeout(onComplete, 180);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d10] flex flex-col justify-end safe-pad">
      <img
        src={SPLASH_IMG}
        alt="BLOODY MARY"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d10]/95 via-[#0b0d10]/20 to-transparent" />

      <div className="relative z-10 w-full px-6 pb-6 sm:px-10 sm:pb-8 flex flex-col items-center gap-3">
        <h1
          className="font-display font-black tracking-[0.14em] text-white leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
          style={{ fontSize: 'clamp(2.4rem, 6vw, 4.4rem)' }}
        >
          BLOODY <span className="text-[#d92638]">MARY</span>
        </h1>

        <div className="w-full max-w-md flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#d92638] to-[#e5a00d] transition-all duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="font-mono-num text-xs font-bold text-white w-9 text-right">{progress}%</span>
        </div>
      </div>
    </div>
  );
};
