import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Droplets,
  Armchair,
  Sun,
  Clock,
  Heart,
  Navigation,
  CornerUpLeft,
  Flag,
  CheckCircle2,
  DoorOpen,
  DoorClosed,
  AlertTriangle,
  Lock,
  Info,
  Loader2,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  VERIFICATION_STATUSES,
  DATA_CLASS_LABELS,
} from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import { TempBadge } from './TempBadge';
import { fetchWeatherAt } from '../services/api';
import { getTempIndicator } from '../utils/temperature';
import { formatDistance, formatDateShort, formatLocalTime } from '../utils/geo';

export function FacilityDetailsScreen({
  facility,
  facilityWeather,
  onFacilityWeatherLoaded,
  distanceMeters,
  thresholds,
  isFavourite,
  isActiveDetour,
  hasActiveRoute,
  onClose,
  onToggleFavourite,
  onMarkVisited,
  isVisited,
  onTakeDetour,
  onReturnToOriginal,
  onQuickStatus,
  onReportIssue,
}) {
  const [facWeather, setFacWeather] = useState(facilityWeather?.status === 'ok' ? facilityWeather : null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState('');

  useEffect(() => {
    if (!facility) return;
    // Immediately reflect this facility's own cached batch weather (never global user weather!)
    setFacWeather(facilityWeather?.status === 'ok' ? facilityWeather : null);
    setWeatherError(false);

    let cancelled = false;
    setWeatherLoading(true);
    fetchWeatherAt(facility.lat, facility.lng)
      .then((w) => {
        if (cancelled) return;
        if (w && w.temperature != null) {
          setFacWeather(w);
          setWeatherError(false);
          onFacilityWeatherLoaded?.(facility.id, w);
        } else {
          setFacWeather(null);
          setWeatherError(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWeatherError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facility?.id, facility?.lat, facility?.lng]);

  if (!facility) return null;

  const cat = ALL_CATEGORIES[facility.category] || {
    label: facility.category,
    color: '#174C38',
    bgSoft: '#DCE8D8',
  };
  const vStatus =
    VERIFICATION_STATUSES[facility.verificationStatus] ||
    VERIFICATION_STATUSES.pending_verification;
  const dataClass =
    DATA_CLASS_LABELS[facility.dataClass] || DATA_CLASS_LABELS.map_based;
  const facTempInfo = getTempIndicator(facWeather?.temperature ?? null, thresholds);
  const borderSwatchColor = facWeather?.temperature != null ? facTempInfo.bg : '#94A3B8';

  const submitReport = (e) => {
    e.preventDefault();
    if (!reportNote.trim()) return;
    onReportIssue(facility, reportNote.trim());
    setReportNote('');
    setReportOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[1260] bg-black/35 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg max-h-[88vh] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header Photo if user uploaded */}
        {facility.photo && (
          <div className="h-40 w-full relative bg-[#DCE8D8] shrink-0">
            <img src={facility.photo} alt={facility.name} className="w-full h-full object-cover" />
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 shadow flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto nn-scroll p-4 sm:p-5 space-y-4">
          {/* Top Title Row with Dynamic Temperature-Bordered Circular Icon */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm transition-colors duration-500"
                style={{ border: `3px solid ${borderSwatchColor}` }}
                title={
                  facWeather?.temperature != null
                    ? `${facWeather.temperature.toFixed(1)}°C (${facTempInfo.label})`
                    : 'Temperature unavailable'
                }
              >
                <CategoryIcon category={facility.category} className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold"
                    style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                  >
                    {cat.label}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-semibold"
                    style={{ backgroundColor: dataClass.bg, color: dataClass.color }}
                  >
                    {dataClass.label}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#202B25] leading-snug">{facility.name}</h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-semibold border"
                    style={{
                      backgroundColor: vStatus.bg,
                      color: vStatus.text,
                      borderColor: vStatus.border,
                    }}
                  >
                    {vStatus.label}
                  </span>
                  {facility.accessibility === 'private' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#F9E5E4] text-[#84201B]">
                      <Lock className="w-3 h-3" /> Private / Restricted
                    </span>
                  )}
                  {distanceMeters != null && (
                    <span className="text-xs text-[#68756C] tabular-nums">
                      {formatDistance(distanceMeters)} away
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => onToggleFavourite(facility.id)}
                aria-label="Toggle favourite"
                className={`p-2 rounded-lg border ${
                  isFavourite
                    ? 'bg-[#DCE8D8] border-[#174C38]/30 text-[#174C38]'
                    : 'border-[#174C38]/15 text-[#68756C]'
                }`}
              >
                <Heart className="w-4 h-4" fill={isFavourite ? 'currentColor' : 'none'} />
              </button>
              {!facility.photo && (
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="p-2 rounded-lg hover:bg-[#F7F6EF] text-[#68756C]"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Real-Time Open-Meteo Weather at THIS Facility's Own GPS Coordinates */}
          <div
            className="p-3 rounded-xl border text-xs space-y-1.5 transition-colors duration-500"
            style={{
              backgroundColor: facWeather?.temperature != null ? facTempInfo.softBg : '#F7F6EF',
              borderColor: facWeather?.temperature != null ? facTempInfo.border : 'rgba(23,76,56,0.12)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              {facWeather?.temperature != null ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <TempBadge tempC={facWeather.temperature} thresholds={thresholds} showLabel exact />
                  <span className="text-[#202B25]/80 font-medium">{facWeather.condition}</span>
                  {weatherLoading && <Loader2 className="w-3 h-3 animate-spin text-[#68756C]" />}
                </div>
              ) : weatherLoading ? (
                <span className="inline-flex items-center gap-1.5 text-[#68756C]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Fetching weather for {facility.lat.toFixed(4)}, {facility.lng.toFixed(4)}…
                </span>
              ) : (
                <span className="text-[#475569] font-semibold">
                  {weatherError ? 'Temperature unavailable' : 'Temperature unavailable'}
                </span>
              )}
              <span className="text-[10px] text-[#68756C] tabular-nums shrink-0">
                {facWeather?.observedAt ? formatLocalTime(facWeather.observedAt) : ''}
              </span>
            </div>
            {facWeather && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#68756C] tabular-nums">
                <span>Feels: <strong className="text-[#202B25]">{facWeather.feelsLike != null ? `${Number(facWeather.feelsLike).toFixed(1)}°C` : '—'}</strong></span>
                <span>Humidity: <strong className="text-[#202B25]">{facWeather.humidity ?? '—'}%</strong></span>
                <span>Wind: <strong className="text-[#202B25]">{facWeather.windSpeed != null ? `${Number(facWeather.windSpeed).toFixed(1)} km/h` : '—'}</strong></span>
                <span>Cloud: <strong className="text-[#202B25]">{facWeather.cloudCover ?? '—'}%</strong></span>
              </div>
            )}
            <p className="text-[10px] text-[#68756C] flex items-start gap-1 leading-snug">
              <Info className="w-3 h-3 mt-0.5 shrink-0 text-[#399BC5]" />
              <span>
                <strong>{facWeather?.source || 'Open-Meteo (model-based estimate)'}</strong> for coordinate{' '}
                <span className="font-mono">{facility.lat.toFixed(4)}, {facility.lng.toFixed(4)}</span>
                {facWeather?.gridLat != null && facWeather?.gridLng != null
                  ? ` (model grid ${Number(facWeather.gridLat).toFixed(3)}, ${Number(facWeather.gridLng).toFixed(3)})`
                  : ''}
                . Not an indoor or on-site thermometer reading; nearby locations in the same grid cell can share the same value.
              </span>
            </p>
          </div>

          {facility.description && (
            <p className="text-xs text-[#202B25] leading-relaxed">{facility.description}</p>
          )}

          {/* One-Tap Live Crowdsourcing Status */}
          <div className="grid grid-cols-2 gap-2">
            {facility.group === 'hydration' && (
              <>
                <button
                  onClick={() => onQuickStatus(facility.id, 'water_available')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold border ${
                    facility.liveWaterStatus === 'available'
                      ? 'bg-[#2B87B3] text-white border-[#2B87B3]'
                      : 'bg-white text-[#155D80] border-[#399BC5]/35 hover:bg-[#E3F2F8]'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" /> Water Available
                </button>
                <button
                  onClick={() => onQuickStatus(facility.id, 'water_dry')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold border ${
                    facility.liveWaterStatus === 'dry'
                      ? 'bg-[#C03B34] text-white border-[#C03B34]'
                      : 'bg-white text-[#84201B] border-[#E7A9A6] hover:bg-[#F9E5E4]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Dry / Empty
                </button>
              </>
            )}
            <button
              onClick={() => onQuickStatus(facility.id, 'open')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold border ${
                facility.liveOpenStatus === 'open'
                  ? 'bg-[#174C38] text-white border-[#174C38]'
                  : 'bg-white text-[#174C38] border-[#174C38]/25 hover:bg-[#DCE8D8]/50'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5" /> Open
            </button>
            <button
              onClick={() => onQuickStatus(facility.id, 'closed')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-semibold border ${
                facility.liveOpenStatus === 'closed'
                  ? 'bg-[#8B6848] text-white border-[#8B6848]'
                  : 'bg-white text-[#6F4F32] border-[#D5BFA5] hover:bg-[#F3ECE2]'
              }`}
            >
              <DoorClosed className="w-3.5 h-3.5" /> Closed
            </button>
          </div>

          {/* Metadata Table */}
          <dl className="divide-y divide-[#174C38]/10 text-xs">
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Coordinates
              </dt>
              <dd className="font-mono text-[11px] text-[#202B25] tabular-nums">
                {facility.lat.toFixed(5)}, {facility.lng.toFixed(5)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Hours
              </dt>
              <dd className="text-[#202B25] text-right">
                {facility.openingHours || 'Not listed'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C] inline-flex items-center gap-1.5">
                <Armchair className="w-3.5 h-3.5" /> Seating
              </dt>
              <dd className="text-[#202B25]">
                {facility.seatingAvailable === true
                  ? 'Available'
                  : facility.seatingAvailable === false
                  ? 'None'
                  : 'Not confirmed'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C] inline-flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5" /> Shade
              </dt>
              <dd className="text-[#202B25]">{facility.shadeAvailable || 'Not confirmed'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C]">Source</dt>
              <dd className="text-[#202B25] text-right">{facility.source || 'OpenStreetMap'}</dd>
            </div>
            <div className="py-2 flex justify-between gap-3">
              <dt className="text-[#68756C]">Last Updated</dt>
              <dd className="text-[#202B25]">{formatDateShort(facility.lastUpdated)}</dd>
            </div>
          </dl>

          {/* Report Outdated / Incorrect */}
          {reportOpen ? (
            <form onSubmit={submitReport} className="p-3 rounded-xl bg-[#FBECE1]/70 border border-[#EDBA96] space-y-2">
              <label className="text-xs font-semibold text-[#8A3E0A] block">
                Report outdated or incorrect information
              </label>
              <textarea
                rows={2}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder="e.g., Tap removed, hours changed, private gate..."
                className="w-full px-3 py-2 rounded-lg border border-[#EDBA96] bg-white text-xs resize-none"
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#68756C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-[#B85A3A] text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-[#68756C] hover:text-[#8A3E0A]"
            >
              <Flag className="w-3.5 h-3.5" /> Report outdated or incorrect info
            </button>
          )}
        </div>

        {/* Sticky Bottom CTA */}
        <div className="p-3.5 border-t border-[#174C38]/12 bg-white space-y-2">
          {isActiveDetour ? (
            <button
              onClick={onReturnToOriginal}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#174C38] text-white text-sm font-semibold"
            >
              <CornerUpLeft className="w-4 h-4" /> Return to Original Route
            </button>
          ) : (
            <button
              onClick={() => onTakeDetour(facility)}
              disabled={facility.accessibility === 'private'}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#174C38] hover:bg-[#103B2D] disabled:opacity-50 text-white text-sm font-semibold"
            >
              <Navigation className="w-4 h-4" />
              {facility.accessibility === 'private'
                ? 'Private Location'
                : hasActiveRoute
                ? 'Add as Optional Detour'
                : 'Navigate Here'}
            </button>
          )}

          <button
            onClick={() => onMarkVisited(facility)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#174C38]/18 text-xs font-semibold text-[#174C38]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isVisited ? 'Visited (Saved)' : 'Mark as Visited'}
          </button>
        </div>
      </div>
    </div>
  );
}
