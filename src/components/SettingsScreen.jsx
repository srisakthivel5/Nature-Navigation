import React from 'react';
import { ArrowLeft, RotateCcw, Sliders, ShieldCheck, Info } from 'lucide-react';
import { DEFAULT_SCORING_WEIGHTS } from '../utils/routeAnalysis';
import { DEFAULT_TEMP_THRESHOLDS } from '../utils/temperature';
import { MAP_TILE_LAYERS } from '../data/categories';

const WEIGHT_LABELS = [
  { key: 'treeCanopy', label: 'Tree canopy & natural shade' },
  { key: 'buildingShade', label: 'Building shadow estimate' },
  { key: 'solarExposure', label: 'Solar exposure' },
  { key: 'temperature', label: 'Temperature conditions' },
  { key: 'waterBodies', label: 'Nearby water bodies' },
  { key: 'facilities', label: 'Hydration & resting facilities' },
];

export function SettingsScreen({ settings, backendStatus, onUpdateSettings, onClose }) {
  const weights = settings.scoringWeights || DEFAULT_SCORING_WEIGHTS;
  const totalWeight = Object.values(weights).reduce((a, b) => a + Number(b || 0), 0);

  const setWeight = (key, val) => {
    onUpdateSettings({
      ...settings,
      scoringWeights: { ...weights, [key]: Math.max(0, Math.min(100, Number(val) || 0)) },
    });
  };

  const setThreshold = (key, val) => {
    onUpdateSettings({
      ...settings,
      thresholds: { ...settings.thresholds, [key]: Number(val) || 0 },
    });
  };

  return (
    <div className="fixed inset-0 z-[1260] bg-[#F7F6EF] flex flex-col">
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-3 flex items-center gap-2.5">
        <button
          onClick={onClose}
          aria-label="Back"
          className="w-9 h-9 rounded-lg hover:bg-[#F7F6EF] flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-sm font-bold text-[#202B25]">Settings</h1>
      </header>

      <div className="flex-1 overflow-y-auto nn-scroll p-4 space-y-4 max-w-2xl w-full mx-auto">
        {/* Route Scoring Weights */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#174C38] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" /> Environmental Scoring Weights
            </h2>
            <button
              onClick={() =>
                onUpdateSettings({ ...settings, scoringWeights: { ...DEFAULT_SCORING_WEIGHTS } })
              }
              className="text-[11px] font-semibold text-[#68756C] inline-flex items-center gap-1 hover:text-[#174C38]"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          <p className="text-[11px] text-[#68756C]">
            Initial model weights (automatically normalized; total currently {totalWeight}%). Not
            measured scientific cooling percentages.
          </p>
          <div className="space-y-3">
            {WEIGHT_LABELS.map((w) => {
              const raw = Number(weights[w.key] ?? 0);
              const pct = totalWeight > 0 ? Math.round((raw / totalWeight) * 100) : 0;
              return (
                <div key={w.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#202B25] font-medium">{w.label}</span>
                    <span className="font-mono text-[11px] text-[#174C38] tabular-nums">
                      {raw} ({pct}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    step="5"
                    value={raw}
                    onChange={(e) => setWeight(w.key, e.target.value)}
                    className="w-full accent-[#174C38]"
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Map Base Layer */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#202B25]">
            Live OpenStreetMap Base Layer
          </h2>
          <div className="space-y-2">
            {Object.values(MAP_TILE_LAYERS).map((layer) => (
              <label
                key={layer.id}
                className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                  settings.mapLayer === layer.id
                    ? 'border-[#174C38] bg-[#DCE8D8]/35'
                    : 'border-[#174C38]/12'
                }`}
              >
                <input
                  type="radio"
                  name="mapLayer"
                  checked={settings.mapLayer === layer.id}
                  onChange={() => onUpdateSettings({ ...settings, mapLayer: layer.id })}
                  className="mt-1 accent-[#174C38]"
                />
                <div className="text-xs">
                  <div className="font-bold text-[#202B25]">{layer.label}</div>
                  <div className="text-[11px] text-[#68756C]">{layer.description}</div>
                </div>
              </label>
            ))}
          </div>
        </section>

        {/* Temperature Indicator Ranges */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#202B25]">
              Facility Marker Border &amp; Temp Bands (°C)
            </h2>
            <button
              onClick={() =>
                onUpdateSettings({ ...settings, thresholds: { ...DEFAULT_TEMP_THRESHOLDS } })
              }
              className="text-[11px] text-[#68756C] hover:text-[#174C38]"
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              ['comfortableMax', 'Comfortable max (< °C) · Blue', '#3B82F6'],
              ['warmMax', 'Warm max (< °C) · Green', '#16A34A'],
              ['hotMax', 'Hot max (< °C) · Yellow', '#EAB308'],
              ['veryHotMax', 'Very Hot max (< °C) · Orange', '#EA580C'],
            ].map(([k, lbl, clr]) => (
              <label key={k} className="space-y-1">
                <span className="text-[11px] text-[#68756C] flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: clr }} />
                  {lbl}
                </span>
                <input
                  type="number"
                  value={settings.thresholds[k] ?? DEFAULT_TEMP_THRESHOLDS[k]}
                  onChange={(e) => setThreshold(k, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/18 tabular-nums"
                />
              </label>
            ))}
          </div>
          <p className="text-[10px] text-[#68756C]">
            At or above <strong>{settings.thresholds.veryHotMax ?? DEFAULT_TEMP_THRESHOLDS.veryHotMax}°C</strong> is classified as <strong style={{ color: '#DC2626' }}>Extreme Heat</strong>. Initial display thresholds only — not official IMD warnings.
          </p>
        </section>

        {/* Preferences & Admin Toggle */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-3 text-xs">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="font-medium text-[#202B25]">Show temperature alerts</span>
            <input
              type="checkbox"
              checked={settings.alertsEnabled}
              onChange={(e) => onUpdateSettings({ ...settings, alertsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#174C38]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-[#174C38]/10">
            <span className="font-medium text-[#202B25] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#174C38]" /> Enable Admin Verification Queue
            </span>
            <input
              type="checkbox"
              checked={settings.adminMode}
              onChange={(e) => onUpdateSettings({ ...settings, adminMode: e.target.checked })}
              className="w-4 h-4 accent-[#174C38]"
            />
          </label>
        </section>

        {/* Real-Time Backend Connection Status */}
        <section
          className={`rounded-xl border p-4 text-xs space-y-1.5 ${
            backendStatus?.online
              ? 'bg-[#E3F1E6]/60 border-[#98BE9E]'
              : 'bg-white border-[#174C38]/14'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#202B25] inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendStatus?.online ? 'bg-[#16A34A]' : 'bg-[#94A3B8]'
                }`}
              />
              {backendStatus?.online ? 'Real-Time Backend Connected' : 'Local Device Mode'}
            </span>
            {backendStatus?.online && (
              <span className="text-[10px] font-mono text-[#174C38]">
                Uptime {backendStatus.uptimeSec ?? 0}s
              </span>
            )}
          </div>
          {backendStatus?.online ? (
            <p className="text-[11px] text-[#174C38]/90">
              {backendStatus.engine} · Persisted to <code>{backendStatus.storage}</code> ·{' '}
              {backendStatus.counts?.activeSubmissions ?? 0} active submissions,{' '}
              {backendStatus.counts?.patches ?? 0} live patches,{' '}
              {backendStatus.counts?.reports ?? 0} reports.
            </p>
          ) : (
            <p className="text-[11px] text-[#68756C]">
              Running with direct live APIs and device <code>localStorage</code>. Start{' '}
              <code>npm run server</code> to enable persistent disk storage &amp; server routing/weather caching.
            </p>
          )}
        </section>

        {/* Data Architecture Transparency */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-4 text-[11px] text-[#68756C] space-y-1.5 leading-relaxed">
          <div className="font-bold text-[#202B25] inline-flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#399BC5]" /> Data Sources &amp; Storage Note
          </div>
          <p>
            <strong>Real-Time:</strong> Live device GPS &amp; Open-Meteo weather observations/hourly
            forecasts.
          </p>
          <p>
            <strong>Time-Based:</strong> SunCalc solar azimuth/elevation &amp; estimated building
            shadows (only from OSM buildings with height/level tags).
          </p>
          <p>
            <strong>Map-Based:</strong> Continuously updated OpenStreetMap tiles, Overpass API
            features (parks, trees, water bodies, benches, drinking water), Nominatim geocoding, and
            OSRM routing.
          </p>
          <p>
            <strong>User-Contributed:</strong> Saved locally on this device (no remote backend
            server configured).
          </p>
        </section>
      </div>
    </div>
  );
}
