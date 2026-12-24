import React from 'react';
import {
  ArrowLeft,
  Footprints,
  Bike,
  Car,
  Zap,
  Leaf,
  Flame,
  Navigation,
  Clock,
  ChevronRight,
  Droplets,
  Trees,
} from 'lucide-react';
import { formatDistance, formatDuration } from '../utils/geo';

export function RouteComparisonScreen({
  fromLocation,
  destination,
  routes, // { shortest, coolest, hottest }
  selectedRole,
  travelMode,
  departureTimeIso,
  onChangeDepartureTime,
  onChangeTravelMode,
  onSelectRole,
  onOpenAnalysis,
  onStartNavigation,
  onClose,
}) {
  const cards = [
    {
      role: 'shortest',
      label: 'Shortest Path',
      icon: Zap,
      accent: '#7A5B3E',
      soft: '#F4EEE6',
      route: routes.shortest,
      tag: 'Min distance',
    },
    {
      role: 'coolest',
      label: 'Coolest Path',
      icon: Leaf,
      accent: '#174C38',
      soft: '#E3EFE4',
      route: routes.coolest,
      tag: routes.coolest?.distinct ? 'Recommended' : 'Same as shortest',
    },
    {
      role: 'hottest',
      label: 'Hottest / Exposed',
      icon: Flame,
      accent: '#C04A22',
      soft: '#FBECE6',
      route: routes.hottest,
      tag: routes.hottest?.distinct ? 'Comparison' : 'Same road network',
    },
  ];

  const activeRoute = routes[selectedRole] || routes.shortest;

  return (
    <div className="fixed inset-0 z-[1220] bg-[#F7F6EF] flex flex-col">
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onClose}
            aria-label="Back to map"
            className="w-9 h-9 rounded-lg hover:bg-[#F7F6EF] flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-5 h-5 text-[#202B25]" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-[#202B25] truncate">Compare Routes</h1>
            <p className="text-[11px] text-[#68756C] truncate">
              {fromLocation?.name} → {destination?.name}
            </p>
          </div>
        </div>

        {/* Mode & Departure Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-[#F7F6EF] rounded-lg p-0.5 border border-[#174C38]/10">
            {[
              { id: 'foot', icon: Footprints, label: 'Walk' },
              { id: 'bike', icon: Bike, label: 'Cycle' },
              { id: 'driving', icon: Car, label: 'Drive' },
            ].map((m) => {
              const Icon = m.icon;
              const active = travelMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => onChangeTravelMode(m.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    active ? 'bg-white text-[#174C38] shadow-xs' : 'text-[#68756C]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#174C38]/15 bg-white text-xs text-[#202B25] ml-auto">
            <Clock className="w-3.5 h-3.5 text-[#174C38]" />
            <input
              type="datetime-local"
              value={departureTimeIso}
              onChange={(e) => onChangeDepartureTime(e.target.value)}
              className="bg-transparent text-xs focus:outline-none tabular-nums"
              aria-label="Departure time"
            />
          </label>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto nn-scroll p-4 space-y-3 max-w-2xl w-full mx-auto">
        {cards.map((c) => {
          const Icon = c.icon;
          const r = c.route;
          const a = r?.analysis;
          const selected = selectedRole === c.role;
          return (
            <div
              key={c.role}
              onClick={() => r && onSelectRole(c.role)}
              className={`bg-white rounded-xl border p-4 cursor-pointer transition-all ${
                selected ? 'shadow-md' : 'opacity-90 hover:opacity-100'
              }`}
              style={{
                borderColor: selected ? c.accent : 'rgba(23,76,56,0.14)',
                borderLeftWidth: '4px',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.soft, color: c.accent }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#202B25]">{c.label}</div>
                    <div className="text-[10px] font-semibold" style={{ color: c.accent }}>
                      {c.tag}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-base font-bold text-[#202B25]">
                    {formatDistance(r?.distance)}
                  </div>
                  <div className="text-xs text-[#68756C]">{formatDuration(r?.duration)}</div>
                </div>
              </div>

              {a && (
                <div className="mt-3 pt-3 border-t border-[#174C38]/8 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#202B25]">
                  <span className="tabular-nums">
                    Comfort: <strong>{a.comfortScore != null ? `${a.comfortScore}/100` : 'N/A'}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Trees className="w-3 h-3 text-[#174C38]" /> Shade {a.estimatedShadePct}%
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Droplets className="w-3 h-3 text-[#2B87B3]" /> {a.hydrationNearbyCount} water
                  </span>
                  <span className="text-[#68756C] tabular-nums">
                    {a.weather.avgTemp != null ? `${a.weather.avgTemp}°C est.` : 'No temp data'}
                  </span>
                  <span className="ml-auto text-[10px] font-semibold text-[#68756C]">
                    {a.confidence} conf.
                  </span>
                </div>
              )}

              {(c.role === 'coolest' || c.role === 'hottest') && r && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAnalysis(c.role);
                  }}
                  className="mt-3 w-full py-2 px-3 rounded-lg bg-[#F7F6EF] hover:bg-[#ECEEEB] text-xs font-semibold text-[#202B25] flex items-center justify-between transition-colors"
                >
                  <span>Inspect full 6-factor analysis</span>
                  <ChevronRight className="w-4 h-4 text-[#68756C]" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-white border-t border-[#174C38]/12 p-3.5">
        <div className="max-w-2xl mx-auto">
          <button
            disabled={!activeRoute}
            onClick={() => onStartNavigation(selectedRole)}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#174C38] hover:bg-[#103B2D] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Navigation className="w-4 h-4" />
            Start {selectedRole === 'coolest' ? 'Coolest' : selectedRole === 'hottest' ? 'Exposed' : 'Shortest'} Navigation
          </button>
        </div>
      </div>
    </div>
  );
}
