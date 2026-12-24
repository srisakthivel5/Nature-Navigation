import React, { useMemo, useState } from 'react';
import {
  Thermometer,
  Droplets,
  Wind,
  Cloud,
  Sun,
  MapPin,
  RefreshCw,
  Loader2,
  AlertCircle,
  ShieldAlert,
  Clock,
  Sliders,
  LocateFixed,
  Info,
} from 'lucide-react';
import {
  getTempIndicator,
  getHeatLevelMeta,
  getAdditionalRiskNote,
  computeHeatIndexC,
  computeWetBulbC,
  normalizeThresholds,
} from '../utils/temperature';
import { formatLocalTime } from '../utils/geo';

export function TemperatureDashboardScreen({
  weather,
  weatherLoading,
  weatherError,
  locationName,
  gpsStatus,
  coords,
  thresholdsRaw,
  lastRefreshedAt,
  onRefresh,
  onRequestGps,
  onOpenSettings,
  onGoToMapWithFilter,
}) {
  const thresholds = normalizeThresholds(thresholdsRaw);
  const allBands = getHeatLevelMeta(thresholds);
  const [selectedHourIdx, setSelectedHourIdx] = useState(null);

  const hourly = useMemo(() => {
    const src = weather?.hourly || [];
    if (!src.length) return [];
    // Next 18 hours in 2-hour intervals for a clean trend curve
    return src.filter((_, i) => i % 2 === 0).slice(0, 12);
  }, [weather]);

  const activePoint = selectedHourIdx != null ? hourly[selectedHourIdx] : null;
  const shownTemp = activePoint?.temperature ?? weather?.temperature ?? null;
  const shownFeels = activePoint?.feelsLike ?? weather?.feelsLike ?? null;
  const shownHumidity = activePoint?.humidity ?? weather?.humidity ?? null;
  const shownWind = activePoint?.windSpeed ?? weather?.windSpeed ?? null;
  const shownCloud = activePoint?.cloudCover ?? weather?.cloudCover ?? null;
  const shownRad = activePoint?.solarRadiation ?? weather?.solarRadiation ?? null;

  const indicator = getTempIndicator(shownTemp, thresholds);
  const riskNote = getAdditionalRiskNote(shownTemp, shownFeels, shownHumidity);
  const heatIndex = computeHeatIndexC(shownTemp, shownHumidity);
  const wetBulb = computeWetBulbC(shownTemp, shownHumidity);

  // Position of current temperature marker on 18°C–46°C scale
  const scalePosPct =
    shownTemp != null
      ? Math.max(2, Math.min(98, ((Number(shownTemp) - 18) / 28) * 100))
      : null;

  // Build SVG temperature trend chart path from real Open-Meteo hourly points
  const chartData = useMemo(() => {
    const pts = hourly.filter((h) => h.temperature != null && Number.isFinite(Number(h.temperature)));
    if (pts.length < 2) return null;
    const vals = pts.map((p) => Number(p.temperature));
    const minV = Math.floor(Math.min(...vals) - 1.5);
    const maxV = Math.ceil(Math.max(...vals) + 1.5);
    const span = Math.max(4, maxV - minV);
    const W = 560;
    const H = 148;
    const padX = 28;
    const padY = 22;

    const coords = pts.map((p, i) => {
      const x = padX + (i / (pts.length - 1)) * (W - padX * 2);
      const y = padY + (1 - (Number(p.temperature) - minV) / span) * (H - padY * 2 - 14);
      return { ...p, x, y, idx: hourly.indexOf(p) };
    });

    const linePath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H - 22} L ${coords[0].x.toFixed(1)} ${H - 22} Z`;

    return { W, H, coords, linePath, areaPath, minV, maxV };
  }, [hourly]);

  return (
    <div className="min-h-full bg-[#F7F6EF] pb-24">
      {/* Header */}
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-3.5 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-[#202B25] flex items-center gap-2">
              <Thermometer className="w-5 h-5 transition-colors duration-500" style={{ color: indicator.bg }} />
              Temperature Monitor
            </h1>
            <p className="text-[11px] text-[#68756C] flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {locationName ||
                  (coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Waiting for location')}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onRequestGps}
              title="Use current GPS location"
              aria-label="Use current GPS location"
              className="p-2 rounded-lg border border-[#174C38]/15 bg-[#F7F6EF] text-[#2B87B3] hover:bg-[#E3F2F8] transition-colors"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
            <button
              onClick={onRefresh}
              disabled={weatherLoading}
              title="Refresh live weather"
              aria-label="Refresh live weather"
              className="p-2 rounded-lg border border-[#174C38]/15 bg-[#F7F6EF] text-[#174C38] hover:bg-[#DCE8D8] disabled:opacity-50 transition-colors"
            >
              {weatherLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenSettings}
              title="Configure temperature thresholds"
              aria-label="Configure thresholds"
              className="p-2 rounded-lg border border-[#174C38]/15 bg-[#F7F6EF] text-[#202B25] hover:bg-[#ECEEEB] transition-colors"
            >
              <Sliders className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 space-y-4">
        {/* GPS Permission Notice */}
        {gpsStatus === 'denied' && !coords && (
          <div className="bg-white rounded-xl border border-[#FDBA74] p-4 flex items-start gap-3 text-xs">
            <AlertCircle className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="font-bold text-[#9A3412]">Location permission unavailable</div>
              <p className="text-[#68756C] mt-0.5">
                Allow GPS access or search/pan on the map to fetch live weather for your area. We
                never display fabricated readings.
              </p>
            </div>
            <button
              onClick={onRequestGps}
              className="px-3 py-1.5 rounded-lg bg-[#EA580C] text-white font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* API Error State */}
        {weatherError && (
          <div className="bg-[#FEF2F2] rounded-xl border border-[#FCA5A5] p-4 flex items-start gap-3 text-xs">
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="font-bold text-[#991B1B]">Weather API Error</div>
              <p className="text-[#7F1D1D] mt-0.5">{weatherError}</p>
            </div>
            <button
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State (no data yet) */}
        {weatherLoading && shownTemp == null && (
          <div className="bg-white rounded-2xl border border-[#174C38]/12 p-10 flex flex-col items-center gap-3 text-sm text-[#68756C]">
            <Loader2 className="w-6 h-6 animate-spin text-[#174C38]" />
            <span>Fetching live temperature from Open-Meteo…</span>
          </div>
        )}

        {/* HERO TEMPERATURE CARD — smooth color transition on heat level change */}
        {shownTemp != null && (
          <section
            className="rounded-2xl border p-5 sm:p-6 shadow-sm transition-colors duration-500"
            style={{
              backgroundColor: indicator.softBg,
              borderColor: indicator.border,
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider transition-colors duration-500 shadow-xs"
                    style={{
                      backgroundColor: indicator.bg,
                      color: indicator.contrastText,
                    }}
                  >
                    <span className="w-2 h-2 rounded-full bg-current opacity-85" />
                    {indicator.shortLabel}
                  </span>
                  {activePoint && (
                    <button
                      onClick={() => setSelectedHourIdx(null)}
                      className="text-[11px] font-semibold underline text-[#202B25]"
                    >
                      Back to live ({activePoint.hour})
                    </button>
                  )}
                </div>

                <div className="flex items-baseline gap-3 mt-2">
                  <span
                    className="text-6xl sm:text-7xl font-bold tracking-tight tabular-nums leading-none transition-colors duration-500"
                    style={{ color: indicator.text }}
                  >
                    {Math.round(shownTemp)}°C
                  </span>
                  <span className="text-sm font-medium text-[#202B25]/80">
                    {activePoint?.condition || weather?.condition || ''}
                  </span>
                </div>
              </div>

              <div className="text-xs space-y-1 text-[#202B25]/80 sm:text-right">
                <div className="font-semibold text-[#202B25] flex sm:justify-end items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" style={{ color: indicator.bg }} />
                  {locationName || 'Current Area'}
                </div>
                <div className="inline-flex items-center gap-1 text-[11px]">
                  <Clock className="w-3 h-3" />
                  Updated {formatLocalTime(lastRefreshedAt || weather?.observedAt || new Date())}
                </div>
                <div className="text-[10px] opacity-75">
                  Auto-refreshes every 5 min · Open-Meteo
                </div>
              </div>
            </div>

            {/* 5-Band Spectrum Scale Indicator */}
            <div className="mt-6 space-y-2">
              <div className="relative h-3 rounded-full overflow-hidden flex shadow-inner bg-white">
                {allBands.map((b) => (
                  <div
                    key={b.key}
                    className="flex-1 h-full transition-opacity"
                    style={{ backgroundColor: b.bg, opacity: indicator.key === b.key ? 1 : 0.45 }}
                    title={`${b.label}: ${b.rangeLabel}`}
                  />
                ))}
                {scalePosPct != null && (
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-[3px] shadow-md transition-all duration-500"
                    style={{ left: `${scalePosPct}%`, borderColor: indicator.bg }}
                  />
                )}
              </div>
              <div className="flex justify-between text-[10px] font-medium text-[#202B25]/70 tabular-nums">
                <span>&lt;{thresholds.comfortableMax}°</span>
                <span>{thresholds.comfortableMax}–{thresholds.warmMax - 1}°</span>
                <span>{thresholds.warmMax}–{thresholds.hotMax - 1}°</span>
                <span>{thresholds.hotMax}–{thresholds.veryHotMax - 1}°</span>
                <span>{thresholds.veryHotMax}°+</span>
              </div>
            </div>

            {/* Quick Action Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
              {[
                { icon: Thermometer, label: 'Feels Like', value: shownFeels != null ? `${Math.round(shownFeels)}°C` : '—' },
                { icon: Droplets, label: 'Humidity', value: shownHumidity != null ? `${Math.round(shownHumidity)}%` : '—' },
                { icon: Wind, label: 'Wind', value: shownWind != null ? `${Number(shownWind).toFixed(1)} km/h` : '—' },
                { icon: Cloud, label: 'Cloud Cover', value: shownCloud != null ? `${Math.round(shownCloud)}%` : '—' },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="bg-white/90 rounded-xl p-3 border border-black/5"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-[#68756C]">
                      <Icon className="w-3.5 h-3.5" style={{ color: indicator.bg }} />
                      {m.label}
                    </div>
                    <div className="text-lg font-bold text-[#202B25] tabular-nums mt-0.5">
                      {m.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* HEAT SAFETY PRECAUTIONARY MESSAGE */}
        {shownTemp != null && (
          <section
            className="bg-white rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors duration-500"
            style={{ borderColor: indicator.border }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-500"
                style={{ backgroundColor: indicator.softBg, color: indicator.bg }}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-[#202B25]">
                  Heat Safety Guidance · {indicator.label}
                </h2>
                <p className="text-sm font-semibold mt-0.5" style={{ color: indicator.text }}>
                  {indicator.precaution}
                </p>
                <ul className="mt-2 space-y-1 text-xs text-[#68756C] list-disc pl-4">
                  {indicator.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>

            {riskNote && (
              <div className="p-2.5 rounded-lg bg-[#FFF7ED] border border-[#FDBA74] text-xs text-[#9A3412]">
                <strong>Additional risk indicator:</strong> {riskNote}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-2 border-t border-[#174C38]/10 text-[11px] text-[#68756C] tabular-nums">
              <span>Heat Index: <strong className="text-[#202B25]">{heatIndex != null ? `${heatIndex.toFixed(1)}°C` : '—'}</strong></span>
              <span>Wet-Bulb est.: <strong className="text-[#202B25]">{wetBulb != null ? `${wetBulb.toFixed(1)}°C` : '—'}</strong></span>
              <span className="inline-flex items-center gap-1">
                <Sun className="w-3 h-3 text-[#EAB308]" />
                Solar Rad: <strong className="text-[#202B25]">{shownRad != null ? `${Math.round(shownRad)} W/m²` : '—'}</strong>
              </span>
            </div>

            <p className="text-[10px] text-[#68756C] flex items-start gap-1.5">
              <Info className="w-3 h-3 mt-0.5 shrink-0 text-[#3B82F6]" />
              <span>
                Display thresholds only — not medical diagnoses or official IMD/government weather
                warnings. Always follow official local health advisories during severe heat.
              </span>
            </p>
          </section>
        )}

        {/* INTERACTIVE HOURLY TEMPERATURE TREND CHART */}
        {chartData && (
          <section className="bg-white rounded-2xl border border-[#174C38]/12 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#202B25]">Temperature Trend (24h Forecast)</h2>
                <p className="text-[11px] text-[#68756C]">Tap any point to preview its heat level &amp; safety advice.</p>
              </div>
              <span className="text-[10px] text-[#68756C] tabular-nums">
                {chartData.minV}° – {chartData.maxV}°C
              </span>
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <svg
                viewBox={`0 0 ${chartData.W} ${chartData.H}`}
                className="w-full min-w-[440px] h-40"
                role="img"
                aria-label="Hourly outdoor temperature trend chart"
              >
                <defs>
                  <linearGradient id="nnTempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={indicator.bg} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={indicator.bg} stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={chartData.areaPath} fill="url(#nnTempGrad)" />
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke={indicator.bg}
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {chartData.coords.map((pt) => {
                  const ptInfo = getTempIndicator(pt.temperature, thresholds);
                  const active = selectedHourIdx === pt.idx;
                  return (
                    <g
                      key={pt.time}
                      className="cursor-pointer"
                      onClick={() => setSelectedHourIdx(pt.idx)}
                    >
                      <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={active ? 6.5 : 4.5}
                        fill={ptInfo.bg}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 11}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#202B25"
                      >
                        {Math.round(pt.temperature)}°
                      </text>
                      <text
                        x={pt.x}
                        y={chartData.H - 6}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#68756C"
                      >
                        {pt.hour}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>
        )}

        {/* CONFIGURABLE 5-LEVEL LEGEND (Click any level to filter the map!) */}
        <section className="bg-white rounded-2xl border border-[#174C38]/12 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202B25]">Heat Classification Scale</h2>
            <button
              onClick={onOpenSettings}
              className="text-xs font-semibold text-[#174C38] hover:underline"
            >
              Configure ranges
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {allBands.map((b) => {
              const isCurrent = indicator.key === b.key;
              return (
                <button
                  key={b.key}
                  onClick={() => onGoToMapWithFilter(b.key)}
                  className="p-3 rounded-xl border text-left flex items-center gap-3 hover:shadow-xs transition-all"
                  style={{
                    backgroundColor: isCurrent ? b.softBg : '#FFFFFF',
                    borderColor: isCurrent ? b.bg : 'rgba(23,76,56,0.12)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0"
                    style={{ backgroundColor: b.bg }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#202B25] flex items-center gap-2">
                      <span>{b.label}</span>
                      <span className="font-mono text-[10px] text-[#68756C]">{b.rangeLabel}</span>
                    </div>
                    <div className="text-[11px] text-[#68756C] truncate">{b.precaution}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
