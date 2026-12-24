import React, { useState } from 'react';
import {
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  X,
  Droplets,
  Trees,
  Navigation,
  Flag,
} from 'lucide-react';
import { formatDistance, formatDuration } from '../utils/geo';
import { ALL_CATEGORIES } from '../data/categories';

function TurnIcon({ modifier = '', type = '' }) {
  if (type === 'arrive') return <Flag className="w-6 h-6" />;
  if (modifier.includes('left')) return <CornerUpLeft className="w-6 h-6" />;
  if (modifier.includes('right')) return <CornerUpRight className="w-6 h-6" />;
  return <ArrowUp className="w-6 h-6" />;
}

// Overlay chrome shown during active Navigation mode on the full-screen map
export function NavigationHud({
  route,
  role,
  destination,
  nearbyStops,
  activeDetour,
  detourRoute,
  returnRoute,
  onSelectFacility,
  onTakeDetour,
  onReturnToOriginal,
  onStopNavigation,
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const steps = route?.steps || [];
  const currentStep = steps[stepIdx] || {
    instruction: `Proceed toward ${destination?.name || 'destination'}`,
    distance: route?.distance || 0,
  };

  const remainingDist =
    activeDetour && detourRoute && returnRoute
      ? (detourRoute.distance || 0) + (returnRoute.distance || 0)
      : steps.slice(stepIdx).reduce((sum, s) => sum + (s.distance || 0), 0) || route?.distance || 0;
  const remainingDur =
    activeDetour && detourRoute && returnRoute
      ? (detourRoute.duration || 0) + (returnRoute.duration || 0)
      : steps.slice(stepIdx).reduce((sum, s) => sum + (s.duration || 0), 0) || route?.duration || 0;

  return (
    <>
      {/* TOP TURN-BY-TURN BANNER */}
      <div className="absolute top-3 left-3 right-3 z-[620] max-w-lg mx-auto">
        <div className="bg-[#143D2E] text-white rounded-xl shadow-xl p-3.5 flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <TurnIcon modifier={currentStep.modifier} type={currentStep.type} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#DCE8D8]">
              {activeDetour ? `Optional detour: ${activeDetour.name}` : `Step ${stepIdx + 1} of ${Math.max(1, steps.length)}`}
            </div>
            <div className="text-sm font-bold leading-snug line-clamp-2">
              {currentStep.instruction}
            </div>
            <div className="text-[11px] text-[#DCE8D8] tabular-nums mt-0.5">
              {formatDistance(currentStep.distance)}
            </div>
          </div>
          {steps.length > 1 && (
            <button
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold shrink-0"
            >
              Next
            </button>
          )}
        </div>

        {/* Active Detour Return Chip */}
        {activeDetour && (
          <div className="mt-2 bg-[#EFF6FF] border border-[#0284C7]/35 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-md">
            <div className="text-[11px] text-[#0369A1] min-w-0 truncate">
              Preserved: <strong>{destination?.name}</strong> ·{' '}
              <span className="font-semibold text-[#0284C7]">Leg 1: {formatDistance(detourRoute?.distance)}</span> ·{' '}
              <span className="font-semibold text-[#4F46E5]">Leg 2: {formatDistance(returnRoute?.distance)}</span>
            </div>
            <button
              onClick={onReturnToOriginal}
              className="px-2.5 py-1 rounded-md bg-[#174C38] text-white text-[11px] font-semibold shrink-0"
            >
              Return
            </button>
          </div>
        )}
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div className="absolute inset-x-0 bottom-0 z-[620] bg-white border-t border-[#174C38]/15 shadow-2xl rounded-t-2xl p-3.5 space-y-3">
        {/* Nearby Quick Detour Strip */}
        {nearbyStops.length > 0 && !activeDetour && (
          <div className="flex gap-2 overflow-x-auto nn-scroll pb-1">
            {nearbyStops.slice(0, 6).map((f) => {
              const isHyd = f.group === 'hydration';
              return (
                <button
                  key={f.id}
                  onClick={() => (onTakeDetour ? onTakeDetour(f) : onSelectFacility(f))}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#174C38]/15 bg-[#F7F6EF] hover:bg-[#DCE8D8]/50 text-xs"
                >
                  {isHyd ? (
                    <Droplets className="w-3.5 h-3.5 text-[#2B87B3]" />
                  ) : (
                    <Trees className="w-3.5 h-3.5 text-[#174C38]" />
                  )}
                  <span className="font-semibold text-[#202B25] max-w-[130px] truncate">
                    {f.name}
                  </span>
                  <span className="text-[10px] text-[#68756C]">
                    {ALL_CATEGORIES[f.category]?.label?.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold text-[#174C38]">
                {formatDuration(remainingDur)}
              </span>
              <span className="text-xs font-semibold text-[#68756C]">
                ({formatDistance(remainingDist)})
              </span>
            </div>
            <div className="text-[11px] text-[#68756C] truncate flex items-center gap-1">
              <Navigation className="w-3 h-3 text-[#174C38]" />
              {role === 'coolest' ? 'Coolest Path' : role === 'hottest' ? 'Exposed Path' : 'Shortest Path'} → {destination?.name}
            </div>
          </div>

          <button
            onClick={onStopNavigation}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C03B34] hover:bg-[#9E2D27] text-white text-xs font-bold shrink-0"
          >
            <X className="w-4 h-4" />
            Exit
          </button>
        </div>
      </div>
    </>
  );
}
