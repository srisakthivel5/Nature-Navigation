import React from 'react';
import { Compass, Map, Droplets, Thermometer, Users, Shield } from 'lucide-react';

export function AboutPage({ settings, onUpdateSettings, onNavigate }) {
  const th = settings.thresholds;

  const updateThreshold = (key, value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return;
    onUpdateSettings({
      ...settings,
      thresholds: { ...th, [key]: num },
    });
  };

  return (
    <main className="min-h-screen bg-[#F7F6EF]">
      <section className="bg-white border-b border-[#174C38]/12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#174C38] mb-2">
            About NATURENAV
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
            Built to keep your real destination first — and the outdoor world within reach.
          </h1>
          <p className="mt-4 text-base text-[#68756C] leading-relaxed">
            Most mapping tools optimise exclusively for speed across asphalt. NATURENAV keeps your
            intended route untouched while surfacing nearby shade, parks, lakeside benches, public
            drinking water taps, RO refills, and local tender coconut or juice vendors — letting
            you decide if and when to take an optional detour.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Principles */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {[
            {
              icon: Compass,
              title: 'User-Controlled Routing',
              desc: 'We never automatically redirect you away from your destination. Optional detours preserve your original route state.',
            },
            {
              icon: Thermometer,
              title: 'Honest Weather Indicators',
              desc: 'Base maps stay in natural OpenStreetMap colors. Temperature colors only appear on marker badges and info cards as estimated outdoor weather.',
            },
            {
              icon: Droplets,
              title: 'Local Hydration Focus',
              desc: 'Generic commercial shops are excluded. We focus on drinking taps, refill points, coconut carts, sugarcane and fresh juice stalls.',
            },
            {
              icon: Users,
              title: 'Community Verification',
              desc: 'New submissions start as Community Added and are never automatically labeled verified or safe.',
            },
          ].map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="bg-white rounded-xl border border-[#174C38]/12 p-6"
              >
                <Icon className="w-5 h-5 text-[#174C38] mb-3" />
                <h2 className="text-base font-bold text-[#202B25]">{p.title}</h2>
                <p className="mt-1.5 text-sm text-[#68756C] leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </section>

        {/* Configurable Temperature Display Settings */}
        <section className="bg-white rounded-xl border border-[#174C38]/14 p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[#202B25]">
              Configurable Temperature Display Settings
            </h2>
            <p className="text-xs text-[#68756C] mt-1">
              These ranges are adjustable visual display settings — not universal medical or
              health-safety categories.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            {[
              { key: 'coolMax', label: 'Blue / Green (°C)', color: '#2B87B3' },
              { key: 'mildMax', label: 'Green / Yellow (°C)', color: '#3B7F4C' },
              { key: 'warmMax', label: 'Yellow / Orange (°C)', color: '#C99313' },
              { key: 'hotMax', label: 'Orange / Red (°C)', color: '#D46A22' },
            ].map((field) => (
              <div key={field.key}>
                <label className="flex items-center gap-1.5 font-semibold text-[#202B25] mb-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: field.color }}
                  />
                  {field.label}
                </label>
                <input
                  type="number"
                  value={th[field.key]}
                  onChange={(e) => updateThreshold(field.key, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#174C38]/10 flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2.5 text-sm text-[#202B25] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.alertsEnabled}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, alertsEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#174C38]"
              />
              Show subtle outdoor heat notifications above{' '}
              <strong className="tabular-nums">{th.alertTemp}°C</strong>
            </label>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#68756C]">Alert trigger (°C):</span>
              <input
                type="number"
                value={th.alertTemp}
                onChange={(e) => updateThreshold('alertTemp', e.target.value)}
                className="w-16 px-2 py-1 rounded border border-[#174C38]/20 tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Open Data Stack */}
        <section className="bg-white rounded-xl border border-[#174C38]/12 p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-bold text-[#202B25] inline-flex items-center gap-2">
            <Map className="w-5 h-5 text-[#174C38]" />
            Live Open Data Integrations
          </h2>
          <dl className="divide-y divide-[#174C38]/10 text-sm">
            {[
              ['OpenStreetMap & Leaflet.js', 'Unmodified natural map tiles & custom marker overlays.'],
              ['OSRM', 'Real walking, cycling, and driving routes plus optional detour legs.'],
              ['Nominatim', 'Address and destination geocoding search.'],
              ['Overpass API', 'Live nearby mapped parks, gardens, shaded benches, and drinking water taps.'],
              ['Open-Meteo', 'Estimated outdoor temperature, feels-like, humidity, and UV forecasts.'],
              ['Browser Local Storage', 'Client-side persistence for favourites, passport logs, and community submissions.'],
            ].map(([name, desc]) => (
              <div key={name} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="font-semibold text-[#202B25]">{name}</dt>
                <dd className="text-[#68756C] sm:text-right">{desc}</dd>
              </div>
            ))}
          </dl>
          <div className="pt-2 flex items-start gap-2 text-xs text-[#68756C]">
            <Shield className="w-4 h-4 text-[#174C38] shrink-0 mt-0.5" />
            <span>
              Runs completely client-side with no remote account tracking. Installable as a
              Progressive Web App via Web App Manifest and Service Worker shell caching.
            </span>
          </div>
        </section>

        <div className="text-center">
          <button
            onClick={() => onNavigate('map')}
            className="px-6 py-3 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
          >
            Open the Interactive Map
          </button>
        </div>
      </div>
    </main>
  );
}
