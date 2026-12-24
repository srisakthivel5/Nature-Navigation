import React from 'react';
import {
  ArrowRight,
  Compass,
  Droplets,
  Trees,
  Thermometer,
  CornerUpLeft,
  Sun,
  Wind,
  Plus,
  MapPin,
  CheckCircle2,
  Armchair,
} from 'lucide-react';
import { TempBadge } from './TempBadge';
import { CategoryIcon } from './CategoryIcon';
import { CATEGORIES } from '../data/demoData';

export function LandingPage({
  weather,
  thresholds,
  allFacilities,
  onNavigate,
  onOpenOnMap,
  onOpenAddModal,
}) {
  const natureShowcase = allFacilities.filter((f) => f.group === 'nature').slice(0, 3);
  const hydrationShowcase = allFacilities.filter((f) => f.group === 'hydration').slice(0, 4);

  const hourlyPreview = weather?.hourlyTemps
    ? weather.hourlyTemps.filter((_, idx) => idx % 3 === 0).slice(0, 6)
    : [];

  return (
    <main className="bg-[#F7F6EF] text-[#202B25]">
      {/* HERO SECTION — Rich editorial full-bleed nature photograph */}
      <section className="relative min-h-[82vh] max-h-[840px] flex items-end overflow-hidden bg-[#103B2D]">
        <img
          src="/images/hero-canopy.jpg"
          alt="Sunlit stone-paved walking path winding beneath tall arching green park trees"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,59,45,0.22) 0%, rgba(16,59,45,0.48) 52%, rgba(16,59,45,0.88) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-20 pt-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#103B2D]/75 border border-white/25 text-[#F7F6EF] text-xs font-medium mb-6">
              <span className="w-2 h-2 rounded-full bg-[#79A96B]" />
              <span>Climate-Aware Navigation &amp; Local Hydration</span>
              {weather?.temperature != null && (
                <>
                  <span className="opacity-40">|</span>
                  <span className="tabular-nums font-semibold">
                    {Math.round(weather.temperature)}°C est. outdoor
                  </span>
                </>
              )}
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#FFFFFF] leading-[1.08] tracking-tight">
              Navigate Your Destination. Discover the Nature Around You.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#F7F6EF]/88 max-w-xl leading-relaxed">
              Explore hidden green spaces, discover nearby hydration points and stay aware of
              changing weather conditions while travelling.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#FFFFFF] hover:bg-[#DCE8D8] text-[#103B2D] text-sm font-bold transition-colors shadow-sm"
              >
                Explore the Map
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('nature')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#174C38]/80 hover:bg-[#174C38] text-[#FFFFFF] border border-white/30 text-sm font-semibold transition-colors"
              >
                Discover Nature
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* QUIET EDITORIAL STRIP: Key Live Capabilities */}
      <section className="bg-white border-b border-[#174C38]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#68756C]">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <span className="inline-flex items-center gap-2 font-medium text-[#202B25]">
              <Compass className="w-4 h-4 text-[#174C38]" /> OSRM Route Calculation
            </span>
            <span className="inline-flex items-center gap-2 font-medium text-[#202B25]">
              <MapPin className="w-4 h-4 text-[#174C38]" /> OpenStreetMap Base Layer
            </span>
            <span className="inline-flex items-center gap-2 font-medium text-[#202B25]">
              <Droplets className="w-4 h-4 text-[#399BC5]" /> Overpass Nearby Features
            </span>
            <span className="inline-flex items-center gap-2 font-medium text-[#202B25]">
              <Thermometer className="w-4 h-4 text-[#D46A22]" /> Open-Meteo Weather Estimates
            </span>
          </div>
          <span className="text-[11px]">Zero account required · Local-first browser app</span>
        </div>
      </section>

      {/* FEATURE 01 — SMART NAVIGATION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <span className="text-xs font-bold tracking-[0.16em] text-[#174C38]">
              01 — SMART NAVIGATION
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
              Your real destination stays first. Every stop is optional.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#68756C] leading-relaxed">
              Travel to your actual destination while discovering useful places along your route.
              If you choose a shaded bench or tender coconut cart, NATURENAV adds it as a temporary
              detour and keeps your original destination intact so you can resume anytime.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-[#202B25]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#174C38] mt-1 shrink-0" />
                <span>Separate route states for original path, detour, and return leg.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#174C38] mt-1 shrink-0" />
                <span>Dismiss any suggestion to continue uninterrupted.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#174C38] mt-1 shrink-0" />
                <span>Switch freely between walking, cycling, and driving routes.</span>
              </li>
            </ul>
            <button
              onClick={() => onNavigate('map')}
              className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#174C38] hover:text-[#103B2D] group"
            >
              Try destination routing
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-xl border border-[#174C38]/14 p-6 sm:p-8 relative overflow-hidden">
              <div className="flex items-center justify-between mb-4 text-xs">
                <span className="font-semibold text-[#174C38] inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1 rounded-full bg-[#174C38]" />
                  Original Route Preserved
                </span>
                <span className="font-semibold text-[#2B87B3] inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1 rounded-full bg-[#399BC5]" />
                  Optional Detour
                </span>
              </div>

              <svg
                viewBox="0 0 640 240"
                className="w-full h-auto"
                role="img"
                aria-label="Diagram showing original route preserved while taking an optional hydration detour"
              >
                <path
                  d="M 55 150 C 175 140, 290 120, 420 112 C 495 107, 540 96, 585 88"
                  fill="none"
                  stroke="#174C38"
                  strokeWidth="5"
                  strokeOpacity="0.32"
                  strokeLinecap="round"
                />
                <path
                  d="M 190 136 C 245 140, 295 190, 355 186"
                  fill="none"
                  stroke="#399BC5"
                  strokeWidth="4.5"
                  strokeDasharray="6 8"
                  strokeLinecap="round"
                />
                <path
                  d="M 355 186 C 430 180, 495 130, 585 88"
                  fill="none"
                  stroke="#103B2D"
                  strokeWidth="3.5"
                  strokeDasharray="9 7"
                  strokeLinecap="round"
                />
                <circle cx="55" cy="150" r="10" fill="#399BC5" stroke="#FFFFFF" strokeWidth="3.5" />
                <text x="55" y="182" textAnchor="middle" fill="#202B25" fontSize="12" fontWeight="700">
                  Start
                </text>
                <circle cx="355" cy="186" r="13" fill="#FFFFFF" stroke="#399BC5" strokeWidth="3.5" />
                <circle cx="355" cy="186" r="4" fill="#399BC5" />
                <rect x="275" y="206" width="160" height="24" rx="6" fill="#E3F2F8" />
                <text x="355" y="222" textAnchor="middle" fill="#1D5E7E" fontSize="11" fontWeight="600">
                  Optional Coconut / Shade Stop
                </text>
                <circle cx="585" cy="88" r="11" fill="#174C38" stroke="#FFFFFF" strokeWidth="3.5" />
                <rect x="498" y="42" width="132" height="26" rx="6" fill="#103B2D" />
                <text x="564" y="59" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
                  Original Destination
                </text>
              </svg>

              <div className="mt-4 pt-4 border-t border-[#174C38]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#68756C]">
                <span className="inline-flex items-center gap-1.5">
                  <CornerUpLeft className="w-3.5 h-3.5 text-[#174C38]" />
                  One tap resumes your original destination path.
                </span>
                <span className="text-[11px] font-medium">Powered by OSRM</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE 02 — HIDDEN HYDRATION */}
      <section className="bg-white border-y border-[#174C38]/12 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 order-2 lg:order-1">
              <div className="rounded-2xl overflow-hidden border border-[#174C38]/12 aspect-[4/3] bg-[#E3F2F8]">
                <img
                  src="/images/water-station.jpg"
                  alt="Stainless steel public drinking water refill station in a shaded park"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="mt-4 rounded-xl overflow-hidden border border-[#174C38]/12 aspect-[16/9] bg-[#F0E8DE]">
                <img
                  src="/images/juice-stall.jpg"
                  alt="Freshly pressed lime and sugarcane juice glasses on a shaded wooden stall counter"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2">
              <span className="text-xs font-bold tracking-[0.16em] text-[#2B87B3]">
                02 — HIDDEN HYDRATION
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
                Local water points major maps overlook.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#68756C] leading-relaxed max-w-xl">
                Discover nearby drinking-water points, refill stations and local coconut or juice
                vendors — without cluttering results with generic grocery stores or supermarkets.
              </p>

              <div className="mt-8 divide-y divide-[#174C38]/10 border-t border-b border-[#174C38]/10">
                {[
                  'drinking_water',
                  'ro_refill',
                  'coconut_stall',
                  'juice_stall',
                  'sugarcane_stall',
                ].map((key) => {
                  const cat = CATEGORIES[key];
                  return (
                    <div
                      key={key}
                      className="py-4 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                        >
                          <CategoryIcon category={key} className="w-5 h-5" />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-[#202B25]">{cat.label}</h3>
                          <p className="text-xs text-[#68756C]">{cat.shortDesc}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => onNavigate('hydration')}
                        className="text-xs font-semibold text-[#2B87B3] hover:underline shrink-0"
                      >
                        Browse
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onNavigate('hydration')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2B87B3] hover:bg-[#1E6F96] text-white text-sm font-semibold transition-colors"
                >
                  Discover Local Hydration Points
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-[#68756C]">
                  Water safety is flagged honestly as verified or unverified.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE 03 — NATURE DISCOVERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <span className="text-xs font-bold tracking-[0.16em] text-[#174C38]">
              03 — NATURE DISCOVERY
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
              Gardens, banyan shade and quiet lakeside benches.
            </h2>
          </div>
          <button
            onClick={() => onNavigate('nature')}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#174C38] hover:underline shrink-0"
          >
            Explore all green spaces <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {natureShowcase[2] && (
            <button
              onClick={() => onOpenOnMap(natureShowcase[2].id)}
              className="lg:col-span-7 group relative rounded-2xl overflow-hidden min-h-[340px] lg:min-h-[440px] text-left bg-[#103B2D]"
            >
              <img
                src="/images/lakeside-bench.jpg"
                alt="Weathered wooden benches under leafy shade beside a calm lake"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, transparent 40%, rgba(16,59,45,0.88) 100%)',
                }}
              />
              <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 text-white">
                <span className="inline-block px-2.5 py-1 rounded-md bg-white/18 backdrop-blur-sm text-[11px] font-semibold mb-2">
                  Lakeside Resting Place · Demo Data
                </span>
                <h3 className="text-2xl font-bold">{natureShowcase[2].name}</h3>
                <p className="text-sm text-[#DCE8D8] mt-1 max-w-md line-clamp-2">
                  {natureShowcase[2].description}
                </p>
              </div>
            </button>
          )}

          <div className="lg:col-span-5 flex flex-col gap-6">
            {natureShowcase.slice(0, 2).map((item) => (
              <button
                key={item.id}
                onClick={() => onOpenOnMap(item.id)}
                className="flex-1 group bg-white rounded-2xl border border-[#174C38]/12 overflow-hidden flex flex-col sm:flex-row lg:flex-col text-left hover:border-[#174C38]/30 transition-colors"
              >
                <div className="sm:w-44 lg:w-full h-44 relative overflow-hidden shrink-0 bg-[#DCE8D8]">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute top-3 right-3">
                    <TempBadge
                      tempC={
                        weather?.temperature != null
                          ? weather.temperature + (item.demoTempOffset || 0)
                          : null
                      }
                      thresholds={thresholds}
                      compact
                    />
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#174C38] mb-1">
                      <Trees className="w-3.5 h-3.5" />
                      {CATEGORIES[item.category]?.label}
                    </div>
                    <h3 className="text-base font-bold text-[#202B25]">{item.name}</h3>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-[11px] text-[#68756C]">
                    <span className="inline-flex items-center gap-1">
                      <Sun className="w-3 h-3 text-[#8B6848]" /> {item.shadeAvailable.split('(')[0]}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Armchair className="w-3 h-3 text-[#8B6848]" /> Seating
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURE 04 — CLIMATE AWARENESS */}
      <section className="bg-[#DCE8D8]/45 border-y border-[#174C38]/12 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <span className="text-xs font-bold tracking-[0.16em] text-[#8B6848]">
                04 — CLIMATE AWARENESS
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
                Subtle temperature badges — never a cluttered heat map.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#68756C] leading-relaxed">
                The map keeps its crisp natural OpenStreetMap look. Estimated outdoor temperatures
                from Open-Meteo appear only on relevant markers, badges, and facility cards so you
                can judge heat conditions at a glance.
              </p>

              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { c: '#2B87B3', t: `Below ${thresholds.coolMax}°C` },
                  { c: '#3B7F4C', t: `${thresholds.coolMax}–${thresholds.mildMax}°C` },
                  { c: '#C99313', t: `${thresholds.mildMax}–${thresholds.warmMax}°C` },
                  { c: '#D46A22', t: `${thresholds.warmMax}–${thresholds.hotMax}°C` },
                  { c: '#C03B34', t: `Above ${thresholds.hotMax}°C` },
                ].map((band) => (
                  <div
                    key={band.t}
                    className="bg-white rounded-lg px-2.5 py-2 border border-[#174C38]/10 flex items-center gap-2"
                  >
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: band.c }} />
                    <span className="font-medium text-[#202B25] tabular-nums">{band.t}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-[#68756C]">
                Ranges are configurable display settings in About, not universal health-safety rules.
              </p>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#174C38]/14 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#174C38]/10">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#68756C]">
                    Live Outdoor Estimate · Open-Meteo
                  </p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="text-4xl font-bold text-[#202B25] tabular-nums">
                      {weather?.temperature != null ? `${Math.round(weather.temperature)}°C` : '—'}
                    </span>
                    <span className="text-sm text-[#68756C]">
                      {weather?.condition || 'Loading weather...'}
                    </span>
                  </div>
                </div>
                <TempBadge tempC={weather?.temperature} thresholds={thresholds} showLabel />
              </div>

              <div className="grid grid-cols-3 gap-4 py-5 border-b border-[#174C38]/10 text-xs">
                <div>
                  <span className="text-[#68756C] block mb-1">Feels like</span>
                  <span className="text-base font-bold text-[#202B25] tabular-nums">
                    {weather?.feelsLike != null ? `${Math.round(weather.feelsLike)}°C` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#68756C] block mb-1">Humidity</span>
                  <span className="text-base font-bold text-[#202B25] tabular-nums">
                    {weather?.humidity != null ? `${weather.humidity}%` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#68756C] inline-flex items-center gap-1 mb-1">
                    <Wind className="w-3 h-3" /> Wind
                  </span>
                  <span className="text-base font-bold text-[#202B25] tabular-nums block">
                    {weather?.windSpeed != null ? `${weather.windSpeed} km/h` : '—'}
                  </span>
                </div>
              </div>

              {hourlyPreview.length > 0 && (
                <div className="pt-5">
                  <p className="text-[11px] font-semibold text-[#68756C] mb-3">
                    Today&apos;s outdoor trend (estimated)
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {hourlyPreview.map((slot) => (
                      <div
                        key={slot.hour}
                        className="rounded-lg bg-[#F7F6EF] p-2.5 text-center border border-[#174C38]/8"
                      >
                        <div className="text-[11px] text-[#68756C] tabular-nums">{slot.hour}</div>
                        <div className="text-sm font-bold text-[#202B25] mt-1 tabular-nums">
                          {slot.temp != null ? `${Math.round(slot.temp)}°` : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* HOW NATURENAV WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="max-w-xl mb-12">
          <span className="text-xs font-bold tracking-[0.16em] text-[#174C38]">
            HOW IT WORKS
          </span>
          <h2 className="mt-3 text-3xl font-bold text-[#202B25]">
            Built around real journeys, not aimless wandering.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 border-t border-[#174C38]/15 pt-8">
          {[
            {
              step: '01',
              title: 'Set your real destination',
              desc: 'Open the map, allow location access, and search for the cafe, office, or street you actually need to reach.',
            },
            {
              step: '02',
              title: 'See your original route',
              desc: 'OSRM plots your direct path with distance and travel time while keeping OpenStreetMap colors completely natural.',
            },
            {
              step: '03',
              title: 'Notice shade & water nearby',
              desc: 'Nearby gardens, drinking water taps, RO refills, and coconut carts surface along your corridor with outdoor temp badges.',
            },
            {
              step: '04',
              title: 'Optional detour, easy return',
              desc: 'Tap any spot to add a quick detour without losing your original destination, then resume with one tap.',
            },
          ].map((s) => (
            <div key={s.step}>
              <div className="text-2xl font-display font-bold text-[#79A96B] tabular-nums">
                {s.step}
              </div>
              <h3 className="mt-3 text-base font-bold text-[#202B25]">{s.title}</h3>
              <p className="mt-2 text-sm text-[#68756C] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* QUICK HYDRATION PREVIEW STRIP */}
      <section className="bg-white border-t border-[#174C38]/12 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold tracking-[0.16em] text-[#2B87B3]">
                NEARBY HYDRATION PREVIEW
              </span>
              <h2 className="mt-2 text-2xl font-bold text-[#202B25]">
                Demo local refill &amp; vendor spots
              </h2>
            </div>
            <button
              onClick={() => onNavigate('hydration')}
              className="text-sm font-semibold text-[#2B87B3] hover:underline"
            >
              View all hydration points
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {hydrationShowcase.map((h) => {
              const cat = CATEGORIES[h.category];
              return (
                <button
                  key={h.id}
                  onClick={() => onOpenOnMap(h.id)}
                  className="text-left p-4 rounded-xl border border-[#174C38]/12 bg-[#F7F6EF]/50 hover:bg-white hover:border-[#399BC5]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: cat?.bgSoft, color: cat?.color }}
                    >
                      <CategoryIcon category={h.category} className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#174C38]/10 text-[#68756C]">
                      Demo
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#202B25] line-clamp-1">{h.name}</h3>
                  <p className="text-xs text-[#68756C] mt-1">{cat?.label}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* COMMUNITY-POWERED DISCOVERY CTA */}
      <section className="bg-[#174C38] text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#79A96B] mb-2">
              Community-Powered Discovery
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Know a shaded bench or fresh tender coconut stall? Put it on the map.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#DCE8D8]/85 leading-relaxed">
              Help fellow walkers stay cool and hydrated. Confirm working taps, update opening
              hours, or report closed locations directly from the browser.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#FFFFFF] hover:bg-[#DCE8D8] text-[#103B2D] text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add a Location
            </button>
            <button
              onClick={() => onNavigate('community')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/30 hover:bg-white/10 text-white text-sm font-semibold transition-colors"
            >
              Explore Community Hub
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
