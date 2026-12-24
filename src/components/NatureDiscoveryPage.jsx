import React, { useState, useMemo } from 'react';
import {
  MapPin,
  Heart,
  Sun,
  Armchair,
  Accessibility,
  CalendarClock,
  ArrowUpRight,
  Search,
  Navigation,
  ArrowRight,
  Trees,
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

const NATURE_TABS = [
  { id: 'all', label: 'All Along Route' },
  { id: 'garden', label: 'Gardens' },
  { id: 'park', label: 'Parks & Canopy' },
  { id: 'shaded_rest', label: 'Shelters & Benches' },
  { id: 'ac_shelter', label: 'AC Cooling Shelters' },
  { id: 'lakeside', label: 'Lakeside' },
  { id: 'walking_path', label: 'Shaded Trails' },
];

export function NatureDiscoveryPage({
  facilities,
  fromLocation,
  destination,
  activeRoute,
  selectedRouteType,
  weather,
  thresholds,
  favourites,
  onToggleFavourite,
  onOpenOnMap,
}) {
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');

  const hasActiveJourney = Boolean(destination && fromLocation);

  // Strictly show ONLY nature & resting facilities near the selected route and destination
  const natureItems = useMemo(() => {
    if (!hasActiveJourney) return [];
    const coords = activeRoute?.coordinates || null;
    const corridorMeters = 1200;
    const destRadiusMeters = 1500;

    return facilities
      .filter((f) => f.group === 'nature')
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
      .filter((f) => (tab === 'all' ? true : f.category === tab))
      .filter((f) =>
        search.trim()
          ? f.name.toLowerCase().includes(search.toLowerCase()) ||
            (f.description || '').toLowerCase().includes(search.toLowerCase())
          : true
      )
      .sort((a, b) => Math.min(a.distFromRoute, a.distFromDest) - Math.min(b.distFromRoute, b.distFromDest));
  }, [facilities, hasActiveJourney, activeRoute, destination, tab, search]);

  const featured = natureItems[0];
  const rest = natureItems.slice(1);

  return (
    <main className="min-h-screen bg-[#F7F6EF]">
      <section className="bg-[#FFFFFF] border-b border-[#174C38]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#174C38] mb-2">
                Nature Along Your Route
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
                {hasActiveJourney
                  ? 'Shaded resting spots and parks for your current trip.'
                  : 'Select a route to see nearby parks and shaded resting spots.'}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#68756C] leading-relaxed">
                {hasActiveJourney
                  ? 'Showing only gardens, parks, shaded seating, and cooling shelters along your active route and around your destination.'
                  : 'Nature results are strictly tied to your chosen From and To locations so you never see unrelated places far from your journey.'}
              </p>
            </div>

            {hasActiveJourney && (
              <div className="w-full lg:w-72">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#68756C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter route nature spots..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#F7F6EF] border border-[#174C38]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C38]/25"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Active Route Journey Strip */}
          {hasActiveJourney && (
            <div className="mt-6 p-3.5 rounded-lg bg-[#F7F6EF] border border-[#174C38]/14 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#202B25]">
                <Navigation className="w-4 h-4 text-[#174C38] shrink-0" />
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
              {NATURE_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-[#174C38] text-white'
                      : 'bg-[#F7F6EF] text-[#202B25] border border-[#174C38]/12 hover:bg-[#DCE8D8]/60'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {!hasActiveJourney ? (
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-10 sm:p-14 text-center max-w-2xl mx-auto">
            <span className="w-12 h-12 rounded-xl bg-[#DCE8D8] text-[#174C38] flex items-center justify-center mx-auto mb-4">
              <Trees className="w-6 h-6" />
            </span>
            <h2 className="text-xl font-bold text-[#202B25]">No active destination selected</h2>
            <p className="mt-2 text-sm text-[#68756C] leading-relaxed">
              Open the Interactive Map and pick your <strong>From</strong> and <strong>To</strong>{' '}
              locations. This page will automatically update with parks, gardens, trees, and shaded
              resting locations along that route.
            </p>
            <button
              onClick={() => onOpenOnMap(null)}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Choose Route on Map
            </button>
          </div>
        ) : natureItems.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#174C38]/14 p-12 text-center max-w-2xl mx-auto">
            <p className="text-base font-bold text-[#202B25]">
              No suitable nature facilities found along this route.
            </p>
            <p className="text-sm text-[#68756C] mt-2">
              Try switching to another filter, choosing the Coolest Path, or refreshing nearby map
              data around {destination.name}.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {tab !== 'all' || search ? (
                <button
                  onClick={() => {
                    setTab('all');
                    setSearch('');
                  }}
                  className="px-4 py-2 rounded-lg border border-[#174C38]/20 text-xs font-semibold text-[#174C38] hover:bg-[#F7F6EF]"
                >
                  Clear filters
                </button>
              ) : null}
              <button
                onClick={() => onOpenOnMap(null)}
                className="px-4 py-2 rounded-lg bg-[#174C38] text-white text-xs font-semibold"
              >
                Adjust route on Map
              </button>
            </div>
          </div>
        ) : (
          <>
            {featured && (
              <article className="bg-white rounded-xl border border-[#174C38]/14 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[360px] bg-[#DCE8D8]">
                  <img
                    src={featured.image || '/images/hero-canopy.jpg'}
                    alt={featured.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-white text-[#174C38] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm">
                      <CategoryIcon category={featured.category} className="w-3.5 h-3.5" />
                      {CATEGORIES[featured.category]?.label || featured.category}
                    </span>
                    {featured.isDemo && (
                      <span className="px-2 py-1 rounded-md bg-[#202B25]/80 text-[#F7F6EF] text-[10px] font-semibold">
                        Demo Data
                      </span>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <TempBadge
                        tempC={
                          weather?.temperature != null
                            ? weather.temperature + (featured.demoTempOffset || 0)
                            : null
                        }
                        thresholds={thresholds}
                        showLabel
                      />
                      <span className="text-xs font-medium text-[#68756C] tabular-nums">
                        {formatDistance(featured.distFromRoute)} off route
                      </span>
                    </div>

                    <h2 className="text-2xl font-bold text-[#202B25] leading-snug">
                      {featured.name}
                    </h2>
                    <p className="mt-3 text-sm text-[#68756C] leading-relaxed">
                      {featured.description}
                    </p>

                    <dl className="mt-6 space-y-2.5 text-xs border-t border-[#174C38]/10 pt-5">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1.5 text-[#68756C]">
                          <Sun className="w-3.5 h-3.5 text-[#8B6848]" /> Shade
                        </dt>
                        <dd className="font-semibold text-[#202B25]">{featured.shadeAvailable}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1.5 text-[#68756C]">
                          <Armchair className="w-3.5 h-3.5 text-[#8B6848]" /> Seating
                        </dt>
                        <dd className="font-semibold text-[#202B25]">{featured.seatingAvailable}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="inline-flex items-center gap-1.5 text-[#68756C]">
                          <Accessibility className="w-3.5 h-3.5 text-[#68756C]" /> Accessibility
                        </dt>
                        <dd className="font-semibold text-[#202B25] text-right">
                          {featured.accessibility}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-6 pt-5 border-t border-[#174C38]/10 flex items-center gap-2.5">
                    <button
                      onClick={() => onOpenOnMap(featured.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
                    >
                      <MapPin className="w-4 h-4" />
                      Show on Map
                    </button>
                    <button
                      onClick={() => onToggleFavourite(featured.id)}
                      aria-label="Save favourite"
                      className={`p-2.5 rounded-lg border transition-colors ${
                        favourites.includes(featured.id)
                          ? 'bg-[#DCE8D8]/75 border-[#174C38]/30 text-[#174C38]'
                          : 'border-[#174C38]/18 text-[#68756C] hover:text-[#174C38]'
                      }`}
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={favourites.includes(featured.id) ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                </div>
              </article>
            )}

            {rest.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {rest.map((item) => {
                  const cat = CATEGORIES[item.category] || { label: item.category, color: '#174C38' };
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
                      className="bg-white rounded-xl border border-[#174C38]/12 overflow-hidden flex flex-col hover:border-[#174C38]/30 transition-colors"
                    >
                      {item.image ? (
                        <div className="h-44 relative overflow-hidden bg-[#DCE8D8]">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-3 right-3">
                            <TempBadge tempC={tempVal} thresholds={thresholds} compact />
                          </div>
                        </div>
                      ) : (
                        <div className="px-5 pt-5 flex items-center justify-between">
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-semibold"
                            style={{ color: cat.color }}
                          >
                            <CategoryIcon category={item.category} className="w-4 h-4" />
                            {cat.label}
                          </span>
                          <TempBadge tempC={tempVal} thresholds={thresholds} compact />
                        </div>
                      )}

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#68756C] mb-1.5">
                            <span className="font-semibold text-[#174C38]">{cat.label}</span>
                            <span className="tabular-nums">
                              {formatDistance(item.distFromRoute)} off route
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#202B25] leading-snug">
                            {item.name}
                          </h3>
                          <p className="mt-2 text-xs text-[#68756C] leading-relaxed line-clamp-3">
                            {item.description}
                          </p>

                          <div className="mt-4 space-y-1.5 text-[11px] text-[#202B25]">
                            <div className="flex items-center gap-1.5">
                              <Sun className="w-3.5 h-3.5 text-[#8B6848] shrink-0" />
                              <span className="truncate">{item.shadeAvailable}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Armchair className="w-3.5 h-3.5 text-[#8B6848] shrink-0" />
                              <span className="truncate">{item.seatingAvailable}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[#68756C]">
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                              <span>Updated {formatDateShort(item.lastUpdated)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[#174C38]/10 flex items-center justify-between gap-2">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-semibold border"
                            style={{
                              backgroundColor: status.bg,
                              color: status.text,
                              borderColor: status.border,
                            }}
                          >
                            {status.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => onToggleFavourite(item.id)}
                              aria-label="Toggle favourite"
                              className={`p-1.5 rounded-md border transition-colors ${
                                isFav
                                  ? 'bg-[#DCE8D8] border-[#174C38]/30 text-[#174C38]'
                                  : 'border-[#174C38]/15 text-[#68756C] hover:text-[#174C38]'
                              }`}
                            >
                              <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              onClick={() => onOpenOnMap(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#174C38] hover:bg-[#103B2D] text-white text-xs font-semibold transition-colors"
                            >
                              Map <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
