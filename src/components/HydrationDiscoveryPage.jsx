import React, { useState, useMemo } from 'react';
import {
  Droplets,
  Clock,
  MapPin,
  Heart,
  Plus,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  ArrowRight,
} from 'lucide-react';
import { CATEGORIES, VERIFICATION_BADGES } from '../data/demoData';
import { CategoryIcon } from './CategoryIcon';
import { TempBadge } from './TempBadge';
import {
  haversineDistance,
  distanceToPolyline,
  formatDistance,
  formatDuration,
  formatDateShort,
} from '../utils/geo';

const HYD_FILTERS = [
  { id: 'all', label: 'All Along Route' },
  { id: 'drinking_water', label: 'Free Drinking Water' },
  { id: 'ro_refill', label: 'RO / Water ATM' },
  { id: 'coconut_stall', label: 'Coconut Stalls' },
  { id: 'juice_stall', label: 'Juice Bars' },
  { id: 'buttermilk_stall', label: 'Buttermilk Stalls' },
  { id: 'sugarcane_stall', label: 'Sugarcane Juice' },
  { id: 'health_ors', label: 'PHC / ORS' },
];

export function HydrationDiscoveryPage({
  facilities,
  fromLocation,
  destination,
  activeRoute,
  selectedRouteType,
  userLocation,
  weather,
  thresholds,
  favourites,
  onToggleFavourite,
  onOpenOnMap,
  onOpenAddModal,
  onOpenUpdateModal,
}) {
  const [filter, setFilter] = useState('all');

  const hasActiveJourney = Boolean(destination && fromLocation);

  // Strictly show ONLY hydration facilities near the selected route and destination
  const items = useMemo(() => {
    if (!hasActiveJourney) return [];
    const coords = activeRoute?.coordinates || null;
    const corridorMeters = 1200;
    const destRadiusMeters = 1500;

    return facilities
      .filter((f) => f.group === 'hydration')
      .map((f) => {
        const distFromRoute = coords
          ? distanceToPolyline(f.lat, f.lng, coords)
          : haversineDistance(destination.lat, destination.lng, f.lat, f.lng);
        const distFromDest = haversineDistance(
          destination.lat,
          destination.lng,
          f.lat,
          f.lng
        );
        return { ...f, distFromRoute, distFromDest };
      })
      .filter((f) => f.distFromRoute <= corridorMeters || f.distFromDest <= destRadiusMeters)
      .filter((f) => (filter === 'all' ? true : f.category === filter))
      .sort((a, b) => Math.min(a.distFromRoute, a.distFromDest) - Math.min(b.distFromRoute, b.distFromDest));
  }, [facilities, hasActiveJourney, activeRoute, destination, filter]);

  return (
    <main className="min-h-screen bg-[#F7F6EF]">
      <section className="bg-[#FFFFFF] border-b border-[#174C38]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#2B87B3] mb-2">
                <Droplets className="w-3.5 h-3.5" />
                Hydration Along Your Route
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
                {hasActiveJourney
                  ? 'Water stations and local vendors for your current trip.'
                  : 'Select a route to see drinking water and hydration stops.'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#68756C] leading-relaxed">
                {hasActiveJourney
                  ? 'Showing only water taps, RO refills, tender coconut, buttermilk, juice stalls, and ORS centers near your selected route and destination.'
                  : 'Hydration discoveries update automatically whenever you choose or change your From and To locations on the Interactive Map.'}
              </p>
            </div>

            <button
              onClick={() =>
                onOpenAddModal(
                  destination
                    ? { lat: destination.lat, lng: destination.lng }
                    : { lat: userLocation.lat, lng: userLocation.lng }
                )
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Hydration Point
            </button>
          </div>

          {/* Active Route Journey Strip */}
          {hasActiveJourney && (
            <div className="mt-6 p-3.5 rounded-lg bg-[#F7F6EF] border border-[#174C38]/14 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#202B25]">
                <Navigation className="w-4 h-4 text-[#2B87B3] shrink-0" />
                <span className="font-semibold">{fromLocation.name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#68756C]" />
                <span className="font-semibold">{destination.name}</span>
                {activeRoute && (
                  <span className="text-[#68756C] tabular-nums">
                    · {selectedRouteType === 'coolest' ? 'Coolest Path' : 'Shortest Path'} (
                    {formatDistance(activeRoute.distance)} · {formatDuration(activeRoute.duration)})
                  </span>
                )}
              </div>
              <button
                onClick={() => onOpenOnMap(null)}
                className="font-semibold text-[#174C38] hover:underline"
              >
                Change route on map
              </button>
            </div>
          )}

          {hasActiveJourney && (
            <div className="flex flex-wrap items-center gap-2 mt-6">
              {HYD_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    filter === f.id
                      ? 'bg-[#2B87B3] text-white'
                      : 'bg-[#F7F6EF] text-[#202B25] border border-[#174C38]/12 hover:bg-[#E3F2F8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!hasActiveJourney ? (
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-10 sm:p-14 text-center max-w-2xl mx-auto">
            <span className="w-12 h-12 rounded-xl bg-[#E3F2F8] text-[#2B87B3] flex items-center justify-center mx-auto mb-4">
              <Droplets className="w-6 h-6" />
            </span>
            <h2 className="text-xl font-bold text-[#202B25]">No active destination selected</h2>
            <p className="mt-2 text-sm text-[#68756C] leading-relaxed">
              Open the Interactive Map and enter your <strong>From</strong> and <strong>To</strong>{' '}
              locations. We will list only drinking water taps, RO stations, juice vendors, and ORS
              points relevant to that route.
            </p>
            <button
              onClick={() => onOpenOnMap(null)}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Choose Route on Map
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-12 text-center max-w-2xl mx-auto">
            <p className="text-base font-bold text-[#202B25]">
              No suitable hydration facilities found along this route.
            </p>
            <p className="text-sm text-[#68756C] mt-2">
              Try clearing the category filter, refreshing the area on the map, or adding a local
              water tap or juice stall you know near {destination.name}.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {filter !== 'all' && (
                <button
                  onClick={() => setFilter('all')}
                  className="px-4 py-2 rounded-lg border border-[#174C38]/20 text-xs font-semibold text-[#174C38]"
                >
                  Show all categories
                </button>
              )}
              <button
                onClick={() => onOpenOnMap(null)}
                className="px-4 py-2 rounded-lg bg-[#174C38] text-white text-xs font-semibold"
              >
                Adjust route on Map
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const cat = CATEGORIES[item.category] || {
                label: item.category,
                color: '#2B87B3',
                bgSoft: '#E3F2F8',
              };
              const status =
                VERIFICATION_BADGES[item.verificationStatus] ||
                VERIFICATION_BADGES['Pending Verification'];
              const tempVal =
                weather?.temperature != null
                  ? weather.temperature + (item.demoTempOffset || 0)
                  : null;
              const isFav = favourites.includes(item.id);

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-xl border border-[#174C38]/12 overflow-hidden flex flex-col md:flex-row hover:border-[#399BC5]/45 transition-colors"
                >
                  <div className="md:w-60 h-40 md:h-auto shrink-0 relative bg-[#E3F2F8]">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#2B87B3]/70 p-4">
                        <CategoryIcon category={item.category} className="w-9 h-9 mb-1.5" />
                        <span className="text-[11px] font-medium text-center">
                          Mapped on Route
                        </span>
                      </div>
                    )}
                    {item.isDemo && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#202B25]/80 text-[#F7F6EF] text-[10px] font-medium">
                        Demo Data
                      </span>
                    )}
                  </div>

                  <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold"
                            style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                          >
                            <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
                            {cat.label}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border"
                            style={{
                              backgroundColor: status.bg,
                              color: status.text,
                              borderColor: status.border,
                            }}
                          >
                            {item.verificationStatus === 'Pending Verification' ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            {status.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <TempBadge tempC={tempVal} thresholds={thresholds} compact />
                          <span className="text-xs font-semibold text-[#68756C] tabular-nums">
                            {formatDistance(item.distFromRoute)} off route
                          </span>
                        </div>
                      </div>

                      <h3 className="text-lg font-bold text-[#202B25]">{item.name}</h3>
                      <p className="mt-1.5 text-sm text-[#68756C] leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#174C38]/10">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#202B25]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#68756C]" />
                          {item.openingHours}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#1D5E7E]">
                          <Droplets className="w-3.5 h-3.5 text-[#399BC5]" />
                          {item.waterAvailable}
                        </span>
                        <span className="text-[#68756C]">
                          Updated {formatDateShort(item.lastUpdated)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onToggleFavourite(item.id)}
                          className={`p-2 rounded-lg border transition-colors ${
                            isFav
                              ? 'bg-[#E3F2F8] border-[#399BC5]/40 text-[#1D5E7E]'
                              : 'border-[#174C38]/15 text-[#68756C] hover:text-[#174C38]'
                          }`}
                          aria-label="Save hydration point"
                        >
                          <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          onClick={() => onOpenUpdateModal(item)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#174C38]/18 text-xs font-semibold text-[#202B25] hover:bg-[#F7F6EF]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Update
                        </button>
                        <button
                          onClick={() => onOpenOnMap(item.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-xs font-semibold transition-colors"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          View on Map
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
