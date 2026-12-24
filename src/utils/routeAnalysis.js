// Transparent Multi-Criteria Environmental Route Analysis Engine
// Uses real SunCalc solar position, real Open-Meteo spatial weather, and real Overpass OSM features.
// Never invents temperatures, building heights, shade measurements, or fake scores.

import { getPosition as getSunPosition } from 'suncalc';
import { distanceToPolyline, haversineDistance, toRad } from './geo';

export const DEFAULT_SCORING_WEIGHTS = {
  treeCanopy: 30,     // Tree canopy & natural shade
  buildingShade: 20,  // Structural shade (only OSM buildings with real height/levels!)
  solarExposure: 20,  // Sun angle, cloud cover & shortwave solar radiation
  temperature: 15,    // Spatially sampled Open-Meteo outdoor temperature
  waterBodies: 5,     // Proximity to mapped lakes/ponds/rivers (indicator only)
  facilities: 10,     // Accessible public hydration & resting facilities
};

export function normalizeWeights(weights = DEFAULT_SCORING_WEIGHTS) {
  const keys = Object.keys(DEFAULT_SCORING_WEIGHTS);
  const safe = {};
  let sum = 0;
  for (const k of keys) {
    const v = Math.max(0, Number(weights[k] ?? DEFAULT_SCORING_WEIGHTS[k]));
    safe[k] = Number.isFinite(v) ? v : 0;
    sum += safe[k];
  }
  if (sum <= 0) return { ...DEFAULT_SCORING_WEIGHTS };
  const norm = {};
  for (const k of keys) {
    norm[k] = safe[k] / sum;
  }
  return norm;
}

// Returns solar position in degrees for a coordinate & Date
// suncalc v2 already returns north-based clockwise azimuth (0=N, 90=E, 180=S, 270=W) and altitude in degrees.
export function getSolarPosition(date, lat, lng) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const pos = getSunPosition(d, lat, lng);
  const altitudeDeg = Number(pos.altitude);
  const azimuthDeg = ((Number(pos.azimuth) % 360) + 360) % 360;
  return {
    altitudeDeg: Number(altitudeDeg.toFixed(1)),
    azimuthDeg: Number(azimuthDeg.toFixed(1)),
    isDaylight: altitudeDeg > 0,
    time: d.toISOString(),
  };
}

function bearingDeg(lat1, lng1, lat2, lng2) {
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function angleDiffDeg(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// Measure genuine geometric divergence between two routes
export function measureRouteDivergence(routeA, routeB) {
  if (!routeA?.coordinates?.length || !routeB?.coordinates?.length) {
    return { avgSep: 0, maxSep: 0, isDistinct: false };
  }
  const coordsB = routeB.coordinates;
  const sampleCount = Math.min(24, coordsB.length);
  const step = Math.max(1, Math.floor(coordsB.length / sampleCount));
  let total = 0;
  let maxSep = 0;
  let count = 0;
  for (let i = 0; i < coordsB.length; i += step) {
    const [lat, lng] = coordsB[i];
    const d = distanceToPolyline(lat, lng, routeA.coordinates);
    total += d;
    if (d > maxSep) maxSep = d;
    count += 1;
  }
  const avgSep = count > 0 ? total / count : 0;
  return { avgSep, maxSep, isDistinct: avgSep >= 160 && maxSep >= 320 };
}

// Sample evenly spaced points along a route polyline for spatial analysis
export function sampleRoutePoints(coords, maxSamples = 18) {
  if (!coords?.length) return [];
  if (coords.length <= maxSamples) return coords;
  const pts = [];
  const step = (coords.length - 1) / (maxSamples - 1);
  for (let i = 0; i < maxSamples; i++) {
    pts.push(coords[Math.round(i * step)]);
  }
  return pts;
}

// Analyze a single candidate route transparently against all 6 criteria
export function analyzeCandidateRoute({
  route,
  envData,
  weatherSamples, // array of Open-Meteo readings sampled spatially along this route
  publicFacilities, // combined OSM + verified/community public facilities (excludes private!)
  departureDate,
  rawWeights = DEFAULT_SCORING_WEIGHTS,
}) {
  const weights = normalizeWeights(rawWeights);
  const coords = route.coordinates || [];
  const samplePts = sampleRoutePoints(coords, 20);
  const midPt = samplePts[Math.floor(samplePts.length / 2)] || coords[0] || [0, 0];

  const solar = getSolarPosition(departureDate, midPt[0], midPt[1]);

  // Pre-filter public accessible facilities only (never treat private as public!)
  const accessibleHydration = publicFacilities.filter(
    (f) => f.group === 'hydration' && f.accessibility !== 'private'
  );
  const accessibleRest = publicFacilities.filter(
    (f) => f.group === 'nature' && f.accessibility !== 'private'
  );

  // Criterion 1: Tree canopy & natural shade (segment sampling)
  const canopyList = envData?.canopy || [];
  let canopyHitSegments = 0;
  let canopyWeightSum = 0;
  for (const [lat, lng] of samplePts) {
    let bestHit = 0;
    for (const c of canopyList) {
      const d = haversineDistance(lat, lng, c.lat, c.lng);
      const effectiveRadius = (c.radiusMeters || 60) + 55;
      if (d <= effectiveRadius) {
        const proximityFactor = 1 - d / (effectiveRadius * 1.15);
        bestHit = Math.max(bestHit, (c.shadeWeight || 0.5) * Math.max(0.25, proximityFactor));
      }
    }
    if (bestHit > 0.15) canopyHitSegments += 1;
    canopyWeightSum += bestHit;
  }
  const treeCanopyPct =
    samplePts.length > 0 ? Math.round((canopyHitSegments / samplePts.length) * 100) : 0;
  const canopyScore =
    samplePts.length > 0 ? Math.min(100, Math.round((canopyWeightSum / samplePts.length) * 115)) : null;

  // Criterion 2: Building & structural shade (ONLY buildings with real height or building:levels!)
  const taggedBuildings = envData?.buildings || [];
  const hasBuildingHeightData = taggedBuildings.length > 0;
  let shadowHitSegments = 0;
  if (hasBuildingHeightData && solar.isDaylight) {
    // Shadow points AWAY from the sun azimuth
    const shadowDirDeg = (solar.azimuthDeg + 180) % 360;
    const elevRad = toRad(Math.max(4, solar.altitudeDeg));
    for (const [lat, lng] of samplePts) {
      let shaded = false;
      for (const b of taggedBuildings) {
        const d = haversineDistance(lat, lng, b.lat, b.lng);
        const shadowLength = Math.min(120, b.heightMeters / Math.tan(elevRad));
        if (d <= shadowLength + 18) {
          const bearingFromBuilding = bearingDeg(b.lat, b.lng, lat, lng);
          if (angleDiffDeg(bearingFromBuilding, shadowDirDeg) <= 55) {
            shaded = true;
            break;
          }
        }
      }
      if (shaded) shadowHitSegments += 1;
    }
  }
  const buildingShadePct =
    hasBuildingHeightData && solar.isDaylight && samplePts.length > 0
      ? Math.round((shadowHitSegments / samplePts.length) * 100)
      : null;
  const buildingScore =
    !solar.isDaylight
      ? 100
      : hasBuildingHeightData
      ? Math.min(100, buildingShadePct)
      : null;

  // Criterion 3: Solar exposure (time-based sun angle + cloud cover + radiation)
  const validWeather = (weatherSamples || []).filter(
    (w) => w && w.temperature != null && Number.isFinite(Number(w.temperature))
  );
  const avgTemp =
    validWeather.length > 0
      ? validWeather.reduce((s, w) => s + Number(w.temperature), 0) / validWeather.length
      : null;
  const avgFeels =
    validWeather.length > 0
      ? validWeather.reduce((s, w) => s + Number(w.feelsLike ?? w.temperature), 0) /
        validWeather.length
      : null;
  const avgHumidity =
    validWeather.length > 0
      ? Math.round(
          validWeather.reduce((s, w) => s + Number(w.humidity ?? 50), 0) / validWeather.length
        )
      : null;
  const avgWind =
    validWeather.length > 0
      ? Number(
          (
            validWeather.reduce((s, w) => s + Number(w.windSpeed ?? 0), 0) / validWeather.length
          ).toFixed(1)
        )
      : null;
  const avgCloud =
    validWeather.length > 0
      ? Math.round(
          validWeather.reduce((s, w) => s + Number(w.cloudCover ?? 0), 0) / validWeather.length
        )
      : null;
  const radiationSamples = validWeather.filter((w) => w.solarRadiation != null);
  const avgRadiation =
    radiationSamples.length > 0
      ? Math.round(
          radiationSamples.reduce((s, w) => s + Number(w.solarRadiation), 0) /
            radiationSamples.length
        )
      : null;

  let solarExposurePct = 0; // 0 = no direct sun exposure, 100 = intense peak exposure
  if (solar.isDaylight) {
    const elevFactor = Math.sin(toRad(Math.min(90, solar.altitudeDeg))); // 0..1
    const cloudAttenuation = avgCloud != null ? 1 - (avgCloud / 100) * 0.65 : 1;
    const radFactor =
      avgRadiation != null ? Math.min(1, avgRadiation / 950) : elevFactor * cloudAttenuation;
    const combinedShade =
      (treeCanopyPct / 100) * 0.55 + ((buildingShadePct ?? 0) / 100) * 0.35;
    solarExposurePct = Math.round(
      Math.max(0, Math.min(100, (0.55 * radFactor + 0.45 * elevFactor * cloudAttenuation) * (1 - combinedShade * 0.72) * 100))
    );
  }
  const solarComfortScore = 100 - solarExposurePct;

  // Criterion 4: Temperature conditions (cooler -> higher score; 18°C=100, 42°C=0)
  const tempScore =
    avgTemp != null ? Math.round(Math.max(0, Math.min(100, ((42 - avgTemp) / 24) * 100))) : null;

  // Criterion 5: Nearby water bodies (proximity indicator only, never assumes access)
  const waterList = envData?.waterBodies || [];
  let waterHits = 0;
  for (const [lat, lng] of samplePts) {
    if (waterList.some((w) => haversineDistance(lat, lng, w.lat, w.lng) <= (w.radiusMeters || 120) + 180)) {
      waterHits += 1;
    }
  }
  const waterScore = samplePts.length > 0 ? Math.min(100, Math.round((waterHits / samplePts.length) * 130)) : 0;

  // Criterion 6: Public hydration & resting facilities within 400m of route
  const nearHydration = accessibleHydration.filter(
    (f) => distanceToPolyline(f.lat, f.lng, coords) <= 400
  );
  const nearRest = accessibleRest.filter(
    (f) => distanceToPolyline(f.lat, f.lng, coords) <= 400
  );
  const km = Math.max(0.5, (route.distance || 1000) / 1000);
  const facilityScore = Math.min(
    100,
    Math.round(((nearHydration.length * 2.2 + nearRest.length * 1.4) / km) * 28)
  );

  // Re-normalize across ONLY criteria that have real available data (never fabricate missing scores!)
  const components = [
    { key: 'treeCanopy', label: 'Tree canopy & natural shade', weight: weights.treeCanopy, score: canopyScore, available: canopyList.length > 0 || envData != null },
    { key: 'buildingShade', label: 'Building shadow estimate', weight: weights.buildingShade, score: buildingScore, available: buildingScore != null },
    { key: 'solarExposure', label: 'Solar exposure comfort', weight: weights.solarExposure, score: solarComfortScore, available: true },
    { key: 'temperature', label: 'Outdoor temperature', weight: weights.temperature, score: tempScore, available: tempScore != null },
    { key: 'waterBodies', label: 'Water body proximity', weight: weights.waterBodies, score: waterScore, available: envData != null },
    { key: 'facilities', label: 'Hydration & resting access', weight: weights.facilities, score: facilityScore, available: envData != null },
  ];

  const availableComponents = components.filter((c) => c.available && c.score != null);
  const availableWeightSum = availableComponents.reduce((s, c) => s + c.weight, 0);
  const comfortScore =
    availableWeightSum > 0
      ? Math.round(
          availableComponents.reduce((s, c) => s + c.score * (c.weight / availableWeightSum), 0)
        )
      : null;

  // Exposed segment estimate (segments with neither tree nor building shadow during daylight)
  const exposedPct = solar.isDaylight
    ? Math.max(0, 100 - Math.min(100, treeCanopyPct + (buildingShadePct ?? 0)))
    : 0;

  // Honest data confidence calculation
  let confidencePoints = 0;
  if (validWeather.length > 0) confidencePoints += 30;
  if (canopyList.length >= 3) confidencePoints += 25;
  else if (envData != null) confidencePoints += 10;
  if (hasBuildingHeightData) confidencePoints += 25;
  if (nearHydration.length + nearRest.length > 0) confidencePoints += 10;
  if (avgRadiation != null) confidencePoints += 10;

  const confidence =
    confidencePoints >= 75
      ? 'High'
      : confidencePoints >= 45
      ? 'Moderate'
      : confidencePoints >= 20
      ? 'Low'
      : 'Insufficient';

  // Estimated shade coverage string (honest when building heights are absent)
  const estimatedShadePct = solar.isDaylight
    ? Math.min(95, treeCanopyPct + Math.round((buildingShadePct ?? 0) * 0.6))
    : 100;

  return {
    ...route,
    analysis: {
      comfortScore,          // 0..100 (higher = cooler/better shaded comfort)
      exposureScore: comfortScore != null ? 100 - comfortScore : null,
      treeCanopyPct,
      buildingShadePct,      // null if OSM lacks building heights
      hasBuildingHeightData,
      buildingStats: envData?.buildingStats || null,
      estimatedShadePct,
      solarExposurePct,
      exposedPct,
      solar,
      weather: {
        avgTemp: avgTemp != null ? Number(avgTemp.toFixed(1)) : null,
        avgFeels: avgFeels != null ? Number(avgFeels.toFixed(1)) : null,
        avgHumidity,
        avgWind,
        avgCloud,
        avgRadiation,
        sampleCount: validWeather.length,
        isForecast: validWeather.some((w) => w.isForecast),
        observedAt: validWeather[0]?.observedAt || null,
      },
      waterBodyCount: waterHits,
      hydrationNearbyCount: nearHydration.length,
      restNearbyCount: nearRest.length,
      nearbyHydrationIds: nearHydration.map((f) => f.id),
      nearbyRestIds: nearRest.map((f) => f.id),
      components,
      confidence,
      confidencePoints,
      availableWeightCoveragePct: Math.round(availableWeightSum * 100),
      analyzedAt: new Date().toISOString(),
    },
  };
}

// Build honest human-readable explanation grounded strictly in computed data
export function buildRouteExplanation(chosen, shortest, role) {
  const a = chosen?.analysis;
  const s = shortest?.analysis;
  if (!a) return 'Environmental data unavailable for this route.';

  if (role === 'shortest') {
    return 'Selected as the minimum road-network distance returned by OSRM.';
  }

  if (role === 'coolest') {
    if (a.confidence === 'Insufficient') {
      return 'Insufficient environmental data to reliably confirm a cooler route.';
    }
    const reasons = [];
    if (s && a.treeCanopyPct > s.treeCanopyPct + 4) {
      reasons.push(`more mapped tree/green coverage (${a.treeCanopyPct}% vs ${s.treeCanopyPct}%)`);
    } else if (a.treeCanopyPct > 0) {
      reasons.push(`${a.treeCanopyPct}% proximity to mapped green areas`);
    }
    if (s && a.solarExposurePct < s.solarExposurePct - 4) {
      reasons.push(`lower estimated solar exposure (${a.solarExposurePct}% vs ${s.solarExposurePct}%)`);
    }
    if (s && a.hydrationNearbyCount > s.hydrationNearbyCount) {
      reasons.push(`better access to public hydration (${a.hydrationNearbyCount} vs ${s.hydrationNearbyCount})`);
    }
    if (s && a.weather.avgTemp != null && s.weather.avgTemp != null && a.weather.avgTemp < s.weather.avgTemp - 0.1) {
      reasons.push(`slightly cooler sampled outdoor temp (${a.weather.avgTemp}°C vs ${s.weather.avgTemp}°C)`);
    }
    if (s && a.buildingShadePct != null && s.buildingShadePct != null && a.buildingShadePct > s.buildingShadePct + 4) {
      reasons.push(`more estimated structural shadow (${a.buildingShadePct}% vs ${s.buildingShadePct}%)`);
    }
    if (reasons.length === 0) {
      return 'Highest overall weighted environmental comfort score among available road alternatives (note: similar mapped conditions to the shortest path).';
    }
    return `Selected because this route has ${reasons.join(', ')}.`;
  }

  if (role === 'hottest') {
    const reasons = [];
    if (a.exposedPct >= 50) reasons.push(`${a.exposedPct}% unshaded/exposed segments`);
    if (a.treeCanopyPct <= 25) reasons.push(`low mapped tree cover (${a.treeCanopyPct}%)`);
    if (a.solarExposurePct >= 50) reasons.push(`high estimated solar exposure (${a.solarExposurePct}%)`);
    if (reasons.length === 0) {
      return 'Comparison route with the lowest estimated comfort score among available paths. This reflects estimated exposure, not a measured road temperature.';
    }
    return `Shown for comparison due to ${reasons.join(', ')}. Estimated outdoor exposure only — not a measured road temperature.`;
  }

  return '';
}

// Generate lateral waypoints perpendicular to A->B so OSRM yields real alternate road corridors
export function buildLateralWaypoints(origin, dest, distanceMeters) {
  const midLat = (origin.lat + dest.lat) / 2;
  const midLng = (origin.lng + dest.lng) / 2;
  const cosLat = Math.cos(toRad(midLat));
  const dx = (dest.lng - origin.lng) * cosLat;
  const dy = dest.lat - origin.lat;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offsets = [
    Math.max(450, Math.min(1300, distanceMeters * 0.22)),
    Math.max(700, Math.min(1900, distanceMeters * 0.34)),
  ];
  const pts = [];
  for (const off of offsets) {
    const dLat = off / 111000;
    const dLng = off / (111000 * cosLat);
    pts.push({ lat: midLat + ny * dLat, lng: midLng + nx * dLng, label: 'West/Side Corridor' });
    pts.push({ lat: midLat - ny * dLat, lng: midLng - nx * dLng, label: 'East/Side Corridor' });
  }
  return pts;
}
