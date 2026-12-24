import React from 'react';
import { Compass } from 'lucide-react';

export function Footer({ onNavigate }) {
  const go = (page) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#103B2D] text-[#DCE8D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/12">
          <div className="md:col-span-5">
            <button
              onClick={() => go('home')}
              className="flex items-center gap-2.5 mb-4 focus:outline-none"
            >
              <span className="w-9 h-9 rounded-lg bg-[#79A96B]/25 border border-[#79A96B]/40 flex items-center justify-center text-[#F7F6EF]">
                <Compass className="w-5 h-5" />
              </span>
              <span className="font-display font-extrabold tracking-tight text-lg text-[#FFFFFF]">
                NATURENAV
              </span>
            </button>
            <p className="text-sm text-[#DCE8D8]/80 max-w-sm leading-relaxed">
              Navigate directly to your real destination while discovering shaded green spaces,
              hidden neighbourhood hydration points, and outdoor weather conditions along the way.
            </p>
            <p className="mt-4 text-xs text-[#DCE8D8]/60 max-w-sm leading-relaxed">
              Maps by OpenStreetMap, routing by OSRM, geocoding by Nominatim, nearby features via
              Overpass API, and outdoor weather estimates via Open-Meteo.
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#79A96B] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button onClick={() => go('map')} className="hover:text-white transition-colors">
                  Interactive Map
                </button>
              </li>
              <li>
                <button onClick={() => go('nature')} className="hover:text-white transition-colors">
                  Nature Discovery
                </button>
              </li>
              <li>
                <button onClick={() => go('hydration')} className="hover:text-white transition-colors">
                  Hydration Points
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#79A96B] mb-4">
              Community
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button onClick={() => go('community')} className="hover:text-white transition-colors">
                  Add a Location
                </button>
              </li>
              <li>
                <button onClick={() => go('passport')} className="hover:text-white transition-colors">
                  My Nature Passport
                </button>
              </li>
              <li>
                <button onClick={() => go('about')} className="hover:text-white transition-colors">
                  About NATURENAV
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#79A96B] mb-4">
              Data Transparency
            </h4>
            <p className="text-xs text-[#DCE8D8]/75 leading-relaxed">
              Temperatures shown are estimated outdoor weather conditions from Open-Meteo, not
              inside-facility measurements. Water safety and availability are never guaranteed
              unless recently confirmed locally.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#DCE8D8]/60">
          <span>NATURENAV · Climate-Aware Navigation &amp; Nature Discovery</span>
          <span>Local-first browser app · Contributions stored on this device</span>
        </div>
      </div>
    </footer>
  );
}
