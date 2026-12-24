import React from 'react';
import {
  X,
  Clock,
  Droplets,
  Armchair,
  Sun,
  Accessibility,
  Heart,
  Navigation,
  CheckCircle2,
  Edit3,
  Thermometer,
  CalendarClock,
  AlertTriangle,
  CornerUpLeft,
  Info,
  DoorOpen,
  DoorClosed,
  BadgeCheck,
} from 'lucide-react';
import { CATEGORIES, VERIFICATION_BADGES } from '../data/demoData';
import { CategoryIcon } from './CategoryIcon';
import { TempBadge } from './TempBadge';
import { formatDistance, formatDateShort, formatLocalTime } from '../utils/geo';
import { computeHeatIndexC, computeWetBulbC, getHeatStressLevel } from '../utils/temperature';
import { normalizeToGeoAttributes } from '../utils/geojson';

export function FacilityDrawer({
  facility,
  distanceMeters,
  weather,
  thresholds,
  isFavourite,
  isDiscovered,
  isActiveDetour,
  hasOriginalDestination,
  onClose,
  onToggleFavourite,
  onMarkDiscovered,
  onTakeDetour,
  onReturnToOriginal,
  onOpenUpdate,
  onQuickStatus,
  mobileSheet = false,
}) {
  if (!facility) return null;

  const cat = CATEGORIES[facility.category] || {
    label: facility.category,
    color: '#174C38',
    bgSoft: '#DCE8D8',
  };
  const statusStyle =
    VERIFICATION_BADGES[facility.verificationStatus] || VERIFICATION_BADGES['Pending Verification'];
  const effectiveTemp =
    weather?.temperature != null
      ? Number(weather.temperature) + (facility.demoTempOffset || 0)
      : null;
  const effectiveFeels =
    weather?.feelsLike != null
      ? Number(weather.feelsLike) + (facility.demoTempOffset || 0)
      : null;

  const hi = computeHeatIndexC(effectiveTemp, weather?.humidity);
  const wb = computeWetBulbC(effectiveTemp, weather?.humidity);
  const stress = effectiveTemp != null ? getHeatStressLevel(hi, wb) : null;
  const geoAttrs = normalizeToGeoAttributes(facility);

  const localTimeStr = formatLocalTime(new Date());

  return (
    <div
      className={
        mobileSheet
          ? 'bg-[#FFFFFF] rounded-t-2xl border-t border-[#174C38]/15 shadow-2xl max-h-[72vh] overflow-y-auto nn-scroll'
          : 'bg-[#FFFFFF] border border-[#174C38]/14 rounded-xl shadow-xl overflow-y-auto nn-scroll max-h-full'
      }
    >
      {mobileSheet && (
        <div className="sticky top-0 z-10 bg-white pt-2.5 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-[#202B25]/20" />
        </div>
      )}

      {/* Photo Header */}
      {facility.image ? (
        <div className="relative h-40 w-full bg-[#DCE8D8] overflow-hidden">
          <img
            src={facility.image}
            alt={facility.name}
            className="w-full h-full object-cover"
          />
          <button
            onClick={onClose}
            aria-label="Close facility details"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#FFFFFF]/95 text-[#202B25] flex items-center justify-center shadow hover:bg-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white/95 shadow-sm"
              style={{ color: cat.color }}
            >
              <CategoryIcon category={facility.category} className="w-3.5 h-3.5" />
              {cat.label}
            </span>
            {facility.isDemo && (
              <span className="px-2 py-1 rounded-md text-[10px] font-semibold bg-[#202B25]/80 text-[#F7F6EF]">
                Demo Data
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 pt-4 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold"
              style={{ backgroundColor: cat.bgSoft, color: cat.color }}
            >
              <CategoryIcon category={facility.category} className="w-3.5 h-3.5" />
              {cat.label}
            </span>
            {facility.source && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F7F6EF] text-[#68756C] border border-[#174C38]/12">
                {facility.source}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close facility details"
            className="w-8 h-8 rounded-lg hover:bg-[#F7F6EF] text-[#68756C] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="p-4 sm:p-5 space-y-4">
        {/* Title & Status */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-bold text-[#202B25] leading-snug">
              {facility.name}
            </h3>
            <button
              onClick={() => onToggleFavourite(facility.id)}
              aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
              className={`shrink-0 p-2 rounded-lg border transition-colors ${
                isFavourite
                  ? 'bg-[#DCE8D8]/70 border-[#174C38]/30 text-[#174C38]'
                  : 'bg-[#FFFFFF] border-[#174C38]/15 text-[#68756C] hover:text-[#174C38]'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavourite ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border"
              style={{
                backgroundColor: statusStyle.bg,
                color: statusStyle.text,
                borderColor: statusStyle.border,
              }}
            >
              {facility.verificationStatus === 'Pending Verification' ? (
                <AlertTriangle className="w-3 h-3" />
              ) : (
                <CheckCircle2 className="w-3 h-3" />
              )}
              {statusStyle.label}
            </span>

            {/* Standard GeoJSON schema flags */}
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                geoAttrs.is_free
                  ? 'bg-[#E3F1E6] text-[#235931] border-[#A9D1B1]'
                  : 'bg-[#FBF3DC] text-[#7D5906] border-[#EBD18A]'
              }`}
            >
              {geoAttrs.is_free ? 'Free' : 'Paid'}
            </span>
            {geoAttrs.wheelchair_accessible && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#E3F2F8] text-[#1D5E7E] border border-[#A9D5E8]">
                <Accessibility className="w-3 h-3" /> Accessible
              </span>
            )}
            {distanceMeters != null && (
              <span className="text-xs font-medium text-[#68756C] tabular-nums ml-auto">
                {formatDistance(distanceMeters)}
              </span>
            )}
          </div>

          {/* Live crowdsourced badges */}
          {(facility.liveWaterStatus || facility.liveOpenStatus || facility.reportedClosed) && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {facility.liveWaterStatus === 'available' && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#E3F2F8] text-[#1D5E7E] border border-[#399BC5]/40">
                  Water Available (Live Tap)
                </span>
              )}
              {facility.liveWaterStatus === 'dry' && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F9E5E4] text-[#84201B] border border-[#E7A9A6]">
                  Reported Dry / Empty
                </span>
              )}
              {facility.liveOpenStatus === 'open' && !facility.reportedClosed && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#E3F1E6] text-[#235931] border border-[#A9D1B1]">
                  Open Now (Live Tap)
                </span>
              )}
              {facility.reportedClosed && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F9E5E4] text-[#84201B] border border-[#E7A9A6]">
                  Reported Closed
                </span>
              )}
            </div>
          )}
        </div>

        {/* One-Tap Real-Time Crowdsourcing Controls */}
        {onQuickStatus && (
          <div className="p-3 rounded-xl bg-[#F7F6EF] border border-[#174C38]/12 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#174C38] inline-flex items-center gap-1">
                <BadgeCheck className="w-3.5 h-3.5" />
                Live Crowd Status
              </span>
              <span className="text-[10px] text-[#68756C]">Tap to update now</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onQuickStatus(facility.id, 'water_available')}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                  facility.liveWaterStatus === 'available'
                    ? 'bg-[#2B87B3] text-white border-[#2B87B3]'
                    : 'bg-white text-[#1D5E7E] border-[#399BC5]/35 hover:bg-[#E3F2F8]'
                }`}
              >
                <Droplets className="w-3 h-3" />
                Water Available
              </button>
              <button
                type="button"
                onClick={() => onQuickStatus(facility.id, 'water_dry')}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                  facility.liveWaterStatus === 'dry'
                    ? 'bg-[#C03B34] text-white border-[#C03B34]'
                    : 'bg-white text-[#84201B] border-[#E7A9A6] hover:bg-[#F9E5E4]'
                }`}
              >
                <AlertTriangle className="w-3 h-3" />
                Dry / Empty
              </button>
              <button
                type="button"
                onClick={() => onQuickStatus(facility.id, 'open')}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                  facility.liveOpenStatus === 'open' && !facility.reportedClosed
                    ? 'bg-[#174C38] text-white border-[#174C38]'
                    : 'bg-white text-[#174C38] border-[#174C38]/25 hover:bg-[#DCE8D8]/60'
                }`}
              >
                <DoorOpen className="w-3 h-3" />
                Open Now
              </button>
              <button
                type="button"
                onClick={() => onQuickStatus(facility.id, 'closed')}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                  facility.reportedClosed
                    ? 'bg-[#8B6848] text-white border-[#8B6848]'
                    : 'bg-white text-[#6F4F32] border-[#D5BFA5] hover:bg-[#F3ECE2]'
                }`}
              >
                <DoorClosed className="w-3 h-3" />
                Closed
              </button>
            </div>
          </div>
        )}

        {/* Temperature + Heat Index + Wet-Bulb Strip */}
        <div className="p-3 rounded-lg bg-[#F7F6EF] border border-[#174C38]/10 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <TempBadge tempC={effectiveTemp} thresholds={thresholds} showLabel />
            <span className="text-[11px] text-[#68756C] tabular-nums">
              {localTimeStr}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
            <div className="bg-white rounded-md p-2 border border-[#174C38]/8">
              <span className="text-[#68756C] block">Feels Like</span>
              <strong className="text-[#202B25] tabular-nums">
                {effectiveFeels != null ? `${Math.round(effectiveFeels)}°C` : '—'}
              </strong>
            </div>
            <div className="bg-white rounded-md p-2 border border-[#174C38]/8">
              <span className="text-[#68756C] block">Heat Index</span>
              <strong className="text-[#202B25] tabular-nums">
                {hi != null ? `${hi.toFixed(1)}°C` : '—'}
              </strong>
            </div>
            <div className="bg-white rounded-md p-2 border border-[#174C38]/8">
              <span className="text-[#68756C] block">Wet-Bulb</span>
              <strong className="text-[#202B25] tabular-nums">
                {wb != null ? `${wb.toFixed(1)}°C` : '—'}
              </strong>
            </div>
          </div>

          {stress && (
            <div
              className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold border flex items-center justify-between"
              style={{
                backgroundColor: stress.softBg,
                color: stress.text,
                borderColor: stress.border,
              }}
            >
              <span>{stress.level}</span>
              <Thermometer className="w-3.5 h-3.5 shrink-0" />
            </div>
          )}

          <p className="flex items-start gap-1.5 text-[10px] text-[#68756C] leading-snug">
            <Info className="w-3 h-3 mt-0.5 shrink-0 text-[#399BC5]" />
            <span>
              Outdoor weather from Open-Meteo (Wet-Bulb via Stull estimate) — not an indoor reading.
            </span>
          </p>
        </div>

        {/* Description */}
        {facility.description && (
          <p className="text-xs text-[#202B25]/90 leading-relaxed">
            {facility.description}
          </p>
        )}

        {/* Attributes List */}
        <dl className="divide-y divide-[#174C38]/10 text-xs">
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-[#68756C] shrink-0">
              <Clock className="w-3.5 h-3.5" />
              Opening hours
            </dt>
            <dd className="text-right font-medium text-[#202B25]">
              {geoAttrs.opening_hours}
            </dd>
          </div>
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-[#68756C] shrink-0">
              <Droplets className="w-3.5 h-3.5 text-[#399BC5]" />
              Availability
            </dt>
            <dd className="text-right font-medium text-[#202B25]">
              {facility.waterAvailable || 'Check on arrival'}
            </dd>
          </div>
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-[#68756C] shrink-0">
              <Sun className="w-3.5 h-3.5 text-[#8B6848]" />
              Shade
            </dt>
            <dd className="text-right font-medium text-[#202B25]">
              {facility.shadeAvailable || 'Not listed'}
            </dd>
          </div>
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-[#68756C] shrink-0">
              <Armchair className="w-3.5 h-3.5 text-[#8B6848]" />
              Seating
            </dt>
            <dd className="text-right font-medium text-[#202B25]">
              {geoAttrs.has_seating ? facility.seatingAvailable || 'Yes' : 'Not listed / standing'}
            </dd>
          </div>
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="flex items-center gap-1.5 text-[#68756C] shrink-0">
              <CalendarClock className="w-3.5 h-3.5" />
              Last updated
            </dt>
            <dd className="text-right font-medium text-[#202B25]">
              {formatDateShort(facility.lastUpdated)}
            </dd>
          </div>
        </dl>

        {/* Primary Action Buttons */}
        <div className="pt-1 space-y-2">
          {isActiveDetour ? (
            <button
              onClick={onReturnToOriginal}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
            >
              <CornerUpLeft className="w-4 h-4" />
              Return to Original Route
            </button>
          ) : (
            <button
              onClick={() => onTakeDetour(facility)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
            >
              <Navigation className="w-4 h-4" />
              {hasOriginalDestination ? 'Add as Optional Detour' : 'Navigate Here'}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onMarkDiscovered(facility.id)}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                isDiscovered
                  ? 'bg-[#DCE8D8]/75 border-[#174C38]/25 text-[#174C38]'
                  : 'bg-[#FFFFFF] border-[#174C38]/18 text-[#202B25] hover:bg-[#F7F6EF]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isDiscovered ? 'In Passport' : 'Mark Visited'}
            </button>
            <button
              onClick={() => onOpenUpdate(facility)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border border-[#174C38]/18 bg-[#FFFFFF] text-[#202B25] hover:bg-[#F7F6EF] transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Full Edit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
