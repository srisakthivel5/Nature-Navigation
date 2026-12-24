import React, { useState } from 'react';
import { X, Download, Copy, Check, Code2, Satellite, Database } from 'lucide-react';
import {
  spotsToGeoJSONCollection,
  downloadGeoJSON,
  generateOverpassTurboQuery,
  generateGeeLandsatLstScript,
} from '../utils/geojson';

export function OpenDataModal({ open, onClose, spots, bbox }) {
  const [tab, setTab] = useState('geojson');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const geojsonPreview = JSON.stringify(
    spotsToGeoJSONCollection(spots.slice(0, 6), { preview_note: 'Showing first 6 of ' + spots.length + ' features' }),
    null,
    2
  );
  const overpassCode = generateOverpassTurboQuery(bbox);
  const geeCode = generateGeeLandsatLstScript(bbox);

  const activeText = tab === 'geojson' ? geojsonPreview : tab === 'overpass' ? overpassCode : geeCode;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-[#103B2D]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#174C38]/16 shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#174C38]/10 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#202B25]">
              Open Data, GeoJSON &amp; Satellite LST
            </h2>
            <p className="text-xs text-[#68756C]">
              Standard RFC 7946 GeoJSON schema, Overpass Turbo query &amp; Google Earth Engine Landsat LST script.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#68756C] hover:bg-[#F7F6EF]"
            aria-label="Close open data modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-[#174C38]/10 flex flex-wrap gap-2">
          {[
            { id: 'geojson', label: `GeoJSON (${spots.length})`, icon: Database },
            { id: 'overpass', label: 'Overpass Turbo (OSM)', icon: Code2 },
            { id: 'gee', label: 'GEE Landsat LST', icon: Satellite },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setCopied(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                  active
                    ? 'border-[#174C38] text-[#174C38]'
                    : 'border-transparent text-[#68756C] hover:text-[#202B25]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 flex-1 overflow-y-auto nn-scroll space-y-3">
          {tab === 'geojson' && (
            <p className="text-xs text-[#68756C] leading-relaxed">
              Every location is normalized to GeoJSON with standardized attributes:{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">latitude</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">longitude</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">category</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">is_free</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">opening_hours</code>,{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">has_seating</code>, and{' '}
              <code className="px-1 py-0.5 rounded bg-[#F7F6EF] text-[#174C38]">wheelchair_accessible</code>.
            </p>
          )}
          {tab === 'overpass' && (
            <p className="text-xs text-[#68756C] leading-relaxed">
              Copy into{' '}
              <a
                href="https://overpass-turbo.eu/"
                target="_blank"
                rel="noreferrer"
                className="text-[#174C38] font-semibold underline"
              >
                overpass-turbo.eu
              </a>{' '}
              to inspect or export live parks, water fountains, transit shelters, cooling centers, and juice stalls for your current map view.
            </p>
          )}
          {tab === 'gee' && (
            <p className="text-xs text-[#68756C] leading-relaxed">
              The in-app Urban Heat Island (LST) overlay uses a real-time modeled preview combining Open-Meteo outdoor temperature with mapped OSM parks and waterbodies. Paste this script into{' '}
              <a
                href="https://code.earthengine.google.com/"
                target="_blank"
                rel="noreferrer"
                className="text-[#174C38] font-semibold underline"
              >
                Google Earth Engine
              </a>{' '}
              to load raw Landsat 9 Thermal Band (`ST_B10`) satellite rasters directly.
            </p>
          )}

          <pre className="p-3.5 rounded-xl bg-[#103B2D] text-[#DCE8D8] text-[11px] leading-relaxed overflow-x-auto nn-scroll font-mono max-h-80">
            {activeText}
          </pre>
        </div>

        <div className="px-5 py-3.5 border-t border-[#174C38]/10 bg-[#F7F6EF]/60 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#174C38]/20 bg-white hover:bg-[#DCE8D8]/40 text-xs font-semibold text-[#174C38]"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Snippet'}
          </button>

          <button
            onClick={() => downloadGeoJSON(spots)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Export All as .geojson
          </button>
        </div>
      </div>
    </div>
  );
}
