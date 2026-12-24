import React, { useEffect } from 'react';
import { Compass } from 'lucide-react';

export function SplashScreen({ onEnter }) {
  useEffect(() => {
    const t = setTimeout(onEnter, 1100);
    return () => clearTimeout(t);
  }, [onEnter]);

  return (
    <div
      onClick={onEnter}
      className="fixed inset-0 z-[2000] bg-[#143D2E] text-[#F7F6EF] flex flex-col items-center justify-center px-6 cursor-pointer select-none"
    >
      <div className="w-16 h-16 rounded-2xl bg-[#F7F6EF] text-[#143D2E] flex items-center justify-center shadow-xl mb-5">
        <Compass className="w-9 h-9" strokeWidth={2.2} />
      </div>
      <h1 className="text-3xl font-bold tracking-[0.06em] font-display">NATURENAV</h1>
      <p className="mt-2 text-xs text-[#DCE8D8]/80 tracking-wide text-center max-w-xs">
        Real-time OpenStreetMap · Climate-aware routing
      </p>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onEnter();
        }}
        className="mt-8 px-5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold tracking-wide transition-colors"
      >
        Open Map
      </button>
    </div>
  );
}
