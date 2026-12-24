import React from 'react';
import { ThermometerSun, X, Compass, MapPin } from 'lucide-react';
import { getTempIndicator } from '../utils/temperature';

export function HeatAlertBanner({
  weather,
  thresholds,
  onExploreNearby,
  onViewMap,
  onDismiss,
}) {
  if (!weather) return null;
  const info = getTempIndicator(weather.temperature, thresholds);

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#FFFFFF] border border-[#174C38]/15 rounded-xl shadow-lg p-3.5 max-w-md w-full"
      style={{ borderLeftWidth: '4px', borderLeftColor: info.bg }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
          style={{ backgroundColor: info.softBg, color: info.bg }}
        >
          <ThermometerSun className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#202B25]">
              Outdoor temperature is currently high ({Math.round(weather.temperature)}°C)
            </p>
            <button
              onClick={onDismiss}
              className="p-0.5 rounded text-[#68756C] hover:text-[#202B25] hover:bg-[#F7F6EF]"
              aria-label="Dismiss temperature notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-[#68756C] mt-0.5 leading-relaxed">
            Nearby hydration points and shaded resting places are available along your route.
            Your destination will not change automatically.
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <button
              onClick={onExploreNearby}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#174C38] hover:bg-[#103B2D] text-white text-[11px] font-semibold transition-colors"
            >
              <Compass className="w-3 h-3" />
              Explore Nearby
            </button>
            <button
              onClick={onViewMap}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#DCE8D8]/70 hover:bg-[#DCE8D8] text-[#174C38] text-[11px] font-semibold transition-colors"
            >
              <MapPin className="w-3 h-3" />
              View Map
            </button>
            <button
              onClick={onDismiss}
              className="px-2 py-1 text-[11px] font-medium text-[#68756C] hover:text-[#202B25]"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
