import React, { useMemo, useState } from 'react';
import { MapPin, RefreshCw, Loader2, Trees, Droplets, Plus } from 'lucide-react';
import { ALL_CATEGORIES, NATURE_CATEGORIES, HYDRATION_CATEGORIES, VERIFICATION_STATUSES } from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import { TempBadge } from './TempBadge';
import { distanceToPolyline, haversineDistance, formatDistance } from '../utils/geo';

export function DiscoveryScreen({
  group, // 'nature' | 'hydration'
  facilities,
  facilityWeatherById,
  facilityWeatherLoading,
  activeRoute,
  destination,
  referenceCenter,
  thresholds,
  osmLoading,
  onRefreshOsm,
  onOpenFacility,
  onOpenAddFacility,
  onGoToMap,
}) {
  const [catFilter, setCatFilter] = useState('all');

  const isNature = group === 'nature';
  const catMap = isNature ? NATURE_CATEGORIES : HYDRATION_CATEGORIES;

  const list = useMemo(() => {
    const coords = activeRoute?.coordinates || null;
    return facilities
      .filter((f) => f.verificationStatus !== 'rejected')
      .filter((f) => f.group === group && f.accessibility !== 'private')
      .filter((f) => (catFilter === 'all' ? true : f.category === catFilter))
      .map((f) => {
        const distFromRoute = coords
          ? distanceToPolyline(f.lat, f.lng, coords)
          : referenceCenter
          ? haversineDistance(referenceCenter.lat, referenceCenter.lng, f.lat, f.lng)
          : null;
        return { ...f, distFromRoute };
      })
      .filter((f) => (coords ? f.distFromRoute <= 1400 : true))
      .sort((a, b) => (a.distFromRoute ?? 0) - (b.distFromRoute ?? 0));
  }, [facilities, group, catFilter, activeRoute, referenceCenter]);

  return (
    <div className="min-h-full bg-[#F7F6EF] pb-20">
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-4 space-y-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#202B25] flex items-center gap-2">
              {isNature ? (
                <Trees className="w-5 h-5 text-[#174C38]" />
              ) : (
                <Droplets className="w-5 h-5 text-[#2B87B3]" />
              )}
              {isNature ? 'Nature Discovery' : 'Hydration Discovery'}
            </h1>
            <p className="text-[11px] text-[#68756C]">
              {destination
                ? `Real facilities near route to ${destination.name}`
                : 'Real OpenStreetMap & verified locations near map view'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onRefreshOsm}
              disabled={osmLoading}
              aria-label="Refresh OpenStreetMap data"
              className="p-2 rounded-lg border border-[#174C38]/15 bg-[#F7F6EF] text-[#174C38] disabled:opacity-50"
            >
              {osmLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={onOpenAddFacility}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#174C38] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>

        <div className="max-w-2xl mx-auto flex gap-1.5 overflow-x-auto nn-scroll pb-0.5">
          <button
            onClick={() => setCatFilter('all')}
            className={`shrink-0 px-3 py-1 rounded-md text-xs font-semibold ${
              catFilter === 'all' ? 'bg-[#174C38] text-white' : 'bg-[#F7F6EF] text-[#68756C]'
            }`}
          >
            All ({list.length})
          </button>
          {Object.values(catMap).map((c) => (
            <button
              key={c.id}
              onClick={() => setCatFilter(c.id)}
              className={`shrink-0 px-3 py-1 rounded-md text-xs font-semibold ${
                catFilter === c.id ? 'bg-[#174C38] text-white' : 'bg-[#F7F6EF] text-[#68756C]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-2.5">
        {osmLoading && list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#174C38]/12 p-8 text-center text-xs text-[#68756C] flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#174C38]" />
            <span>Querying live OpenStreetMap Overpass API...</span>
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#174C38]/12 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#202B25]">
              No mapped {isNature ? 'nature' : 'hydration'} facilities returned here
            </p>
            <p className="text-xs text-[#68756C] max-w-sm mx-auto leading-relaxed">
              We never invent imaginary locations. Move the map, select a destination, refresh live
              OSM data, or submit a real spot you know.
            </p>
            <div className="flex justify-center gap-2">
              <button
                onClick={onGoToMap}
                className="px-4 py-2 rounded-lg bg-[#174C38] text-white text-xs font-semibold"
              >
                Open Map
              </button>
              <button
                onClick={onOpenAddFacility}
                className="px-4 py-2 rounded-lg border border-[#174C38]/20 text-[#174C38] text-xs font-semibold"
              >
                Add Location
              </button>
            </div>
          </div>
        ) : (
          list.map((f) => {
            const cat = ALL_CATEGORIES[f.category] || { color: '#174C38', bgSoft: '#DCE8D8', label: f.category };
            const vs = VERIFICATION_STATUSES[f.verificationStatus] || VERIFICATION_STATUSES.pending_verification;
            return (
              <button
                key={f.id}
                onClick={() => onOpenFacility(f)}
                className="w-full text-left bg-white rounded-xl border border-[#174C38]/12 hover:border-[#174C38]/30 p-3.5 flex items-center gap-3 transition-colors"
              >
                <span
                  className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                >
                  <CategoryIcon category={f.category} className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#202B25] truncate">{f.name}</div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#68756C] mt-0.5">
                    <span>{cat.label}</span>
                    {f.distFromRoute != null && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">{formatDistance(f.distFromRoute)}</span>
                      </>
                    )}
                    <span>·</span>
                    <span
                      className="px-1.5 py-0.2 rounded text-[10px] font-semibold"
                      style={{ backgroundColor: vs.bg, color: vs.text }}
                    >
                      {vs.label}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {(() => {
                    const fw = facilityWeatherById?.[f.id];
                    if (fw?.status === 'ok' && fw.temperature != null) {
                      return <TempBadge tempC={fw.temperature} thresholds={thresholds} compact exact />;
                    }
                    if (facilityWeatherLoading && !fw) {
                      return (
                        <span className="text-[10px] text-[#68756C] font-medium px-2 py-0.5 rounded bg-[#F1F5F9]">
                          Fetching…
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] text-[#64748B] font-medium px-2 py-0.5 rounded bg-[#F1F5F9]">
                        Temp unavailable
                      </span>
                    );
                  })()}
                  <MapPin className="w-3.5 h-3.5 text-[#68756C]" />
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
