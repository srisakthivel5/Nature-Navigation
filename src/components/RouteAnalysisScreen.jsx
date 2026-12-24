import React from 'react';
import {
  ArrowLeft,
  Leaf,
  Flame,
  Sun,
  Trees,
  Building2,
  Droplets,
  Thermometer,
  Wind,
  Cloud,
  Info,
  Navigation,
  ShieldAlert,
} from 'lucide-react';
import { formatDistance, formatDuration, formatLocalTime } from '../utils/geo';
import { buildRouteExplanation } from '../utils/routeAnalysis';

export function RouteAnalysisScreen({
  role, // 'coolest' | 'hottest'
  route,
  shortestRoute,
  destination,
  onClose,
  onStartNavigation,
}) {
  if (!route?.analysis) {
    return (
      <div className="fixed inset-0 z-[1250] bg-[#F7F6EF] flex flex-col">
        <div className="bg-white border-b border-[#174C38]/12 px-4 py-3 flex items-center gap-3">
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F7F6EF]">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-sm font-bold text-[#202B25]">Route Analysis</h2>
        </div>
        <div className="p-8 text-center text-sm text-[#68756C]">
          No analyzed route data is available yet. Select a destination first.
        </div>
      </div>
    );
  }

  const a = route.analysis;
  const isCoolest = role === 'coolest';
  const explanation = buildRouteExplanation(route, shortestRoute, role);

  const solar = a.solar || {};
  const rad = ((solar.azimuthDeg || 0) - 90) * (Math.PI / 180);
  const sunX = 48 + Math.cos(rad) * 32;
  const sunY = 48 + Math.sin(rad) * 32;

  return (
    <div className="fixed inset-0 z-[1250] bg-[#F7F6EF] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onClose}
            aria-label="Back"
            className="w-9 h-9 rounded-lg hover:bg-[#F7F6EF] flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-5 h-5 text-[#202B25]" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-[#202B25] flex items-center gap-1.5 truncate">
              {isCoolest ? (
                <Leaf className="w-4 h-4 text-[#174C38] shrink-0" />
              ) : (
                <Flame className="w-4 h-4 text-[#C04A22] shrink-0" />
              )}
              {isCoolest ? 'Coolest Path Analysis' : 'Hottest / Exposed Path Analysis'}
            </h1>
            <p className="text-[11px] text-[#68756C] truncate">
              To {destination?.name || 'Destination'} · {formatDistance(route.distance)} ·{' '}
              {formatDuration(route.duration)}
            </p>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border ${
            a.confidence === 'High'
              ? 'bg-[#E3F1E6] text-[#174C38] border-[#98BE9E]'
              : a.confidence === 'Moderate'
              ? 'bg-[#FBF3DC] text-[#7D5906] border-[#EBD18A]'
              : 'bg-[#F9E5E4] text-[#84201B] border-[#E7A9A6]'
          }`}
        >
          {a.confidence} confidence
        </span>
      </header>

      {/* Scrollable Analysis Content */}
      <div className="flex-1 overflow-y-auto nn-scroll p-4 space-y-4 max-w-2xl w-full mx-auto">
        {/* Top Score Summary */}
        <div
          className="bg-white rounded-xl border p-4 space-y-3"
          style={{ borderColor: isCoolest ? 'rgba(23,76,56,0.22)' : 'rgba(192,74,34,0.28)' }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#68756C]">
                {isCoolest ? 'Environmental Comfort Score' : 'Estimated Heat Exposure Score'}
              </div>
              <div
                className="text-4xl font-bold tabular-nums mt-0.5"
                style={{ color: isCoolest ? '#174C38' : '#C04A22' }}
              >
                {isCoolest
                  ? a.comfortScore != null
                    ? `${a.comfortScore}/100`
                    : 'N/A'
                  : a.exposureScore != null
                  ? `${a.exposureScore}/100`
                  : 'N/A'}
              </div>
            </div>
            <div className="text-right text-xs text-[#68756C] space-y-1">
              <div>
                Est. shade: <strong className="text-[#202B25]">{a.estimatedShadePct}%</strong>
              </div>
              <div>
                Sun exposure: <strong className="text-[#202B25]">{a.solarExposurePct}%</strong>
              </div>
              <div>
                Exposed stretches: <strong className="text-[#202B25]">{a.exposedPct}%</strong>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#202B25] leading-relaxed bg-[#F7F6EF] p-3 rounded-lg border border-[#174C38]/10">
            {explanation}
          </p>

          {!isCoolest && (
            <div className="flex items-start gap-2 text-[11px] text-[#8A3E0A] bg-[#FBECE1] p-2.5 rounded-lg border border-[#EDBA96]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Exposure comparison only. This does not claim a road is physically hotter without
                on-ground surface temperature sensors.
              </span>
            </div>
          )}
        </div>

        {/* 6-Criterion Transparent Weighted Breakdown */}
        <div className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#202B25]">
              Weighted Scoring Breakdown
            </h2>
            <span className="text-[10px] text-[#68756C] tabular-nums">
              {a.availableWeightCoveragePct}% model weight backed by data
            </span>
          </div>

          <div className="space-y-3">
            {a.components.map((c) => {
              const pct = c.available && c.score != null ? Math.round(c.score) : null;
              return (
                <div key={c.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#202B25]">
                      {c.label}{' '}
                      <span className="text-[10px] text-[#68756C] tabular-nums">
                        ({Math.round(c.weight * 100)}%)
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-[#202B25]">
                      {pct != null ? `${pct}/100` : 'No data'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#ECEEEB] overflow-hidden">
                    {pct != null && (
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            pct >= 65 ? '#2E7D4F' : pct >= 40 ? '#C99313' : '#C04A22',
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-[#68756C] leading-snug pt-1 border-t border-[#174C38]/8">
            Weights are configurable in Settings and represent model preferences, not measured
            physical cooling contributions. Missing data criteria are excluded and re-normalized.
          </p>
        </div>

        {/* Solar Position & Weather Snapshot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Solar Compass */}
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-4 flex items-center gap-4">
            <svg viewBox="0 0 96 96" className="w-20 h-20 shrink-0" aria-label="Solar azimuth diagram">
              <circle cx="48" cy="48" r="40" fill="#F7F6EF" stroke="#DCE8D8" strokeWidth="2" />
              <text x="48" y="16" textAnchor="middle" fontSize="9" fill="#68756C" fontWeight="700">N</text>
              <text x="84" y="51" textAnchor="middle" fontSize="9" fill="#68756C" fontWeight="700">E</text>
              <text x="48" y="86" textAnchor="middle" fontSize="9" fill="#68756C" fontWeight="700">S</text>
              <text x="12" y="51" textAnchor="middle" fontSize="9" fill="#68756C" fontWeight="700">W</text>
              <circle cx="48" cy="48" r="3" fill="#174C38" />
              {solar.isDaylight && (
                <>
                  <line x1="48" y1="48" x2={sunX} y2={sunY} stroke="#D4881A" strokeWidth="2" strokeDasharray="3 3" />
                  <circle cx={sunX} cy={sunY} r="6" fill="#D4881A" stroke="#fff" strokeWidth="2" />
                </>
              )}
            </svg>
            <div className="text-xs space-y-1">
              <div className="font-bold text-[#202B25] inline-flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-[#D4881A]" />
                {solar.isDaylight ? 'Daylight Exposure' : 'After Sunset / Night'}
              </div>
              <div className="text-[#68756C] tabular-nums">
                Elevation: <strong className="text-[#202B25]">{solar.altitudeDeg}°</strong>
              </div>
              <div className="text-[#68756C] tabular-nums">
                Azimuth: <strong className="text-[#202B25]">{solar.azimuthDeg}°</strong>
              </div>
              <div className="text-[10px] text-[#68756C]">
                Time-based estimate ({formatLocalTime(solar.time)})
              </div>
            </div>
          </div>

          {/* Open-Meteo Weather */}
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#202B25] inline-flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-[#D46A22]" />
                Open-Meteo Weather
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E3F2F8] text-[#155D80] font-semibold">
                {a.weather.isForecast ? 'Forecast' : 'Real-Time'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className="text-[#68756C]">
                Temp: <strong className="text-[#202B25]">{a.weather.avgTemp ?? '—'}°C</strong>
              </div>
              <div className="text-[#68756C]">
                Feels: <strong className="text-[#202B25]">{a.weather.avgFeels ?? '—'}°C</strong>
              </div>
              <div className="text-[#68756C] inline-flex items-center gap-1">
                <Cloud className="w-3 h-3" /> Cloud: <strong className="text-[#202B25]">{a.weather.avgCloud ?? '—'}%</strong>
              </div>
              <div className="text-[#68756C] inline-flex items-center gap-1">
                <Wind className="w-3 h-3" /> Wind: <strong className="text-[#202B25]">{a.weather.avgWind ?? '—'} km/h</strong>
              </div>
            </div>
            <div className="text-[11px] text-[#68756C] tabular-nums">
              Solar rad: <strong className="text-[#202B25]">{a.weather.avgRadiation != null ? `${a.weather.avgRadiation} W/m²` : 'N/A'}</strong> · {a.weather.sampleCount} spatial samples
            </div>
          </div>
        </div>

        {/* Map-Based Data Coverage Honesty */}
        <div className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-2.5 text-xs">
          <h3 className="font-bold text-[#202B25] inline-flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#399BC5]" />
            Data Sources &amp; Limitations
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-start gap-2 bg-[#F7F6EF] p-2.5 rounded-lg">
              <Trees className="w-3.5 h-3.5 text-[#174C38] shrink-0 mt-0.5" />
              <span>
                <strong>Tree &amp; Green Cover (OSM):</strong> {a.treeCanopyPct}% of sampled
                segments are near mapped parks, woods, or trees. Green areas do not guarantee
                continuous roadside shade.
              </span>
            </div>
            <div className="flex items-start gap-2 bg-[#F7F6EF] p-2.5 rounded-lg">
              <Building2 className="w-3.5 h-3.5 text-[#68756C] shrink-0 mt-0.5" />
              <span>
                <strong>Building Heights (OSM):</strong>{' '}
                {a.hasBuildingHeightData
                  ? `${a.buildingStats?.withHeightOrLevels || 0} of ${a.buildingStats?.totalMapped || 0} mapped buildings (${a.buildingStats?.coveragePct || 0}%) have height/level tags (${a.buildingStats?.tagBreakdown?.height || 0} height, ${a.buildingStats?.tagBreakdown?.levels || 0} levels, ${(a.buildingStats?.tagBreakdown?.estHeight || 0) + (a.buildingStats?.tagBreakdown?.roofOrMin || 0)} roof/est).`
                  : a.buildingStats?.totalMapped > 0
                  ? `0 of ${a.buildingStats.totalMapped} mapped OSM buildings have height/level tags in this area — excluded from shadow estimates.`
                  : 'No OSM height or level tags returned in this area — excluded from shadow estimates.'}
              </span>
            </div>
            <div className="flex items-start gap-2 bg-[#F7F6EF] p-2.5 rounded-lg">
              <Droplets className="w-3.5 h-3.5 text-[#2B87B3] shrink-0 mt-0.5" />
              <span>
                <strong>Hydration &amp; Rest:</strong> {a.hydrationNearbyCount} public water &amp;{' '}
                {a.restNearbyCount} resting spots within 400 m (private places excluded).
              </span>
            </div>
            <div className="flex items-start gap-2 bg-[#F7F6EF] p-2.5 rounded-lg">
              <Info className="w-3.5 h-3.5 text-[#68756C] shrink-0 mt-0.5" />
              <span>
                <strong>Water Bodies:</strong> {a.waterBodyCount} sampled segment(s) near mapped
                water (cooling indicator only; access not assumed).
              </span>
            </div>
          </div>
          <p className="text-[10px] text-[#68756C] pt-1">
            Last analyzed: {formatLocalTime(a.analyzedAt)} · Road geometry: OSRM · Weather: Open-Meteo · Map data: OpenStreetMap.
          </p>
        </div>
      </div>

      {/* Bottom Action */}
      <div className="bg-white border-t border-[#174C38]/12 p-3.5">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={onStartNavigation}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
          >
            <Navigation className="w-4 h-4" />
            Start Navigation on {isCoolest ? 'Coolest Path' : 'This Path'}
          </button>
        </div>
      </div>
    </div>
  );
}
