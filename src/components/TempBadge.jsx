import React from 'react';
import { Thermometer } from 'lucide-react';
import { getTempIndicator } from '../utils/temperature';

export function TempBadge({ tempC, thresholds, compact = false, showLabel = false, exact = false }) {
  const info = getTempIndicator(tempC, thresholds);
  const displayValue =
    tempC != null && Number.isFinite(Number(tempC))
      ? exact
        ? `${Number(tempC).toFixed(1)}°C`
        : info.display
      : '—';

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums border transition-colors duration-300"
        style={{
          backgroundColor: info.softBg,
          color: info.text,
          borderColor: info.border,
        }}
        title={
          tempC != null
            ? `Model-estimated temperature: ${Number(tempC).toFixed(1)}°C (${info.label})`
            : 'Temperature unavailable'
        }
      >
        <span
          className="w-1.5 h-1.5 rounded-full transition-colors duration-300"
          style={{ backgroundColor: info.bg }}
        />
        {displayValue}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums border transition-colors duration-300"
      style={{
        backgroundColor: info.softBg,
        color: info.text,
        borderColor: info.border,
      }}
    >
      <Thermometer className="w-3.5 h-3.5 transition-colors duration-300" style={{ color: info.bg }} />
      <span>{displayValue}</span>
      {showLabel && <span className="opacity-80 font-medium">· {info.label}</span>}
    </span>
  );
}
