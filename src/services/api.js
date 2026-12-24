// NATURENAV Real-Time External Data Services
// Strictly live data — zero hardcoded locations, zero fake weather, zero fake routes.
// Sources:
//   - Nominatim (OpenStreetMap forward & reverse geocoding)
//   - OSRM (real road-network routing + alternatives)
//   - Overpass API (real-time OSM map features: canopy, parks, water bodies, buildings, facilities)
//   - Open-Meteo (real-time & hourly forecast weather with solar radiation & cloud cover)

const weatherCache = new Map();
const facilityWeatherCache = new Map();
const WEATHER_TTL_MS = 8 * 60 * 1000;

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function roundKey(n, decimals = 2) {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

function titleCase(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ');
}

export async function searchDestinations(query, nearCoords = null) {
  if (!query || query.trim().length < 2) return [];
  const params = new URLSearchParams({
    q: query.trim(),
    format: 'jsonv2',
    addressdetails: '1',
    limit: '8',
  });
  if (nearCoords?.lat != null && nearCoords?.lng != null) {
    const d = 0.35;
    params.set(
      'viewbox',
      `${nearCoords.lng - d},${nearCoords.lat + d},${nearCoords.lng + d},${nearCoords.lat - d}`
    );
  }
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Location search failed (HTTP ${res.status}).`);
  const data = await res.json();
  return data.map((item) => ({
    id: `nom-${item.place_id}`,
    name: item.name || item.display_name.split(',')[0],
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    type: item.type || item.class || 'place',
    source: 'OpenStreetMap Nominatim',
  }));
}

export async function reverseGeocode(lat, lng) {
  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lon: lng.toFixed(6),
    format: 'jsonv2',
    zoom: '18',
    addressdetails: '1',
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Address lookup unavailable.');
  const data = await res.json();
  return {
    name:
      data.name ||
      data.address?.road ||
      data.address?.suburb ||
      data.address?.neighbourhood ||
      data.display_name?.split(',')[0] ||
      `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    displayName: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    lat,
    lng,
  };
}

function parseOsrmRoute(route, mode = 'foot', sourceLabel = null) {
  const distance = Number(route.distance) || 0;
  const isDedicatedProfile = Boolean(sourceLabel && sourceLabel.includes('routed-'));
  // dedicated routed-foot / routed-bike / routed-car engines return accurate durations for that mode;
  // fallback demo server returns driving durations so adjust realistically when using fallback.
  const duration = isDedicatedProfile
    ? Math.round(Number(route.duration) || 0)
    : mode === 'foot'
    ? Math.round(distance / 1.33)
    : mode === 'bike'
    ? Math.round(distance / 4.17)
    : Math.round(Number(route.duration) || 0);

  const steps = (route.legs || []).flatMap((leg) =>
    (leg.steps || []).map((s) => {
      const mType = s.maneuver?.type || 'proceed';
      const mod = s.maneuver?.modifier || '';
      const road = s.name || s.ref || (mode === 'foot' ? 'footpath / lane' : '');
      let instruction = titleCase(mType);
      if (mType === 'depart') instruction = road ? `Head out on ${road}` : 'Depart';
      else if (mType === 'arrive') instruction = 'Arrive at destination';
      else if (mType === 'turn' && mod) instruction = road ? `Turn ${mod} onto ${road}` : `Turn ${mod}`;
      else if (mType === 'continue' || mType === 'new name')
        instruction = road ? `Continue on ${road}` : 'Continue straight';
      else if (mType === 'roundabout' || mType === 'rotary')
        instruction = road ? `Enter roundabout toward ${road}` : 'Enter roundabout';
      else if (mod) instruction = road ? `${titleCase(mType)} ${mod} onto ${road}` : `${titleCase(mType)} ${mod}`;
      else if (road) instruction = `Proceed on ${road}`;

      return {
        instruction,
        distance: Number(s.distance) || 0,
        duration: isDedicatedProfile
          ? Math.round(Number(s.duration) || 0)
          : mode === 'foot'
          ? Math.round((Number(s.distance) || 0) / 1.33)
          : mode === 'bike'
          ? Math.round((Number(s.distance) || 0) / 4.17)
          : Math.round(Number(s.duration) || 0),
        location: s.maneuver?.location
          ? [s.maneuver.location[1], s.maneuver.location[0]]
          : null,
        type: mType,
        modifier: mod,
        road,
      };
    })
  );

  return {
    coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    distance,
    duration,
    steps,
    mode,
    source: sourceLabel || 'OSM routing network',
    fetchedAt: new Date().toISOString(),
  };
}

// Multi-engine real-time routing:
// 1. Local real-time backend proxy (/api/routes) when running
// 2. Direct OSM routed-foot / routed-bike / routed-car (includes small footpaths, alleys, steps, cycleways!)
// 3. Fallback to router.project-osrm.org if dedicated OSM routing endpoint is unreachable
export async function fetchRouteAlternatives(points, mode = 'foot') {
  if (!points || points.length < 2) {
    throw new Error('Both start and destination coordinates are required.');
  }
  const profile = mode === 'bike' ? 'bike' : mode === 'driving' ? 'driving' : 'foot';
  const coordStr = points.map((p) => `${Number(p.lng).toFixed(6)},${Number(p.lat).toFixed(6)}`).join(';');
  const query = `overview=full&geometries=geojson&steps=true&alternatives=3`;

  const engineUrls = [
    {
      url: `/api/routes?profile=${profile}&coords=${encodeURIComponent(coordStr)}`,
      label:
        profile === 'foot'
          ? 'NATURENAV Backend · OSM routed-foot (footpaths & alleys)'
          : profile === 'bike'
          ? 'NATURENAV Backend · OSM routed-bike (lanes & cycleways)'
          : 'NATURENAV Backend · OSM routed-car',
      timeout: 7000,
    },
    {
      url: `https://routing.openstreetmap.de/routed-${profile === 'driving' ? 'car' : profile}/route/v1/driving/${coordStr}?${query}`,
      label:
        profile === 'foot'
          ? 'OSM routed-foot (includes footpaths, steps & alleys)'
          : profile === 'bike'
          ? 'OSM routed-bike (includes cycleways & lanes)'
          : 'OSM routed-car (live road network)',
      timeout: 11000,
    },
    {
      url: `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?${query}`,
      label: 'OSRM (OpenStreetMap road network)',
      timeout: 10000,
    },
  ];

  let lastErr = null;
  for (const eng of engineUrls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), eng.timeout);
      const res = await fetch(eng.url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        lastErr = new Error(`Routing returned HTTP ${res.status}.`);
        continue;
      }
      const data = await res.json();
      if (data?.routes?.length) {
        const effectiveLabel = data._engineLabel || eng.label;
        return data.routes.map((r) => parseOsrmRoute(r, mode, effectiveLabel));
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('No connected road or footpath route found.');
}

export async function fetchRoute(points, mode = 'foot') {
  const routes = await fetchRouteAlternatives(points, mode);
  return routes[0];
}

// Guarantee BOTH detour legs (Origin -> Facility AND Facility -> Destination) resolve together.
// Retries a failed leg once and falls back to splitting a 3-point route so both legs render simultaneously.
export async function fetchDetourLegs(origin, stop, destination, mode = 'foot') {
  const [leg1Res, leg2Res] = await Promise.allSettled([
    fetchRoute([origin, stop], mode),
    fetchRoute([stop, destination], mode),
  ]);

  let toStop = leg1Res.status === 'fulfilled' ? leg1Res.value : null;
  let backToDest = leg2Res.status === 'fulfilled' ? leg2Res.value : null;

  // Sequential retry for transient rate limits on public OSRM / routed-foot servers
  if (!toStop) {
    try {
      await new Promise((r) => setTimeout(r, 220));
      toStop = await fetchRoute([origin, stop], mode);
    } catch {
      toStop = null;
    }
  }
  if (!backToDest) {
    try {
      await new Promise((r) => setTimeout(r, 220));
      backToDest = await fetchRoute([stop, destination], mode);
    } catch {
      backToDest = null;
    }
  }

  // Fallback: single 3-waypoint route [origin, stop, destination] split at closest vertex to stop
  if (!toStop || !backToDest) {
    const combined = await fetchRoute([origin, stop, destination], mode);
    const coords = combined.coordinates || [];
    if (coords.length >= 2) {
      let bestIdx = Math.floor(coords.length / 2);
      let bestDistSq = Infinity;
      for (let i = 0; i < coords.length; i++) {
        const dLat = coords[i][0] - Number(stop.lat);
        const dLng = coords[i][1] - Number(stop.lng);
        const dSq = dLat * dLat + dLng * dLng;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
      bestIdx = Math.max(1, Math.min(coords.length - 2, bestIdx));
      const ratio = bestIdx / Math.max(1, coords.length - 1);
      if (!toStop) {
        toStop = {
          ...combined,
          coordinates: coords.slice(0, bestIdx + 1),
          distance: Math.round(combined.distance * ratio),
          duration: Math.round(combined.duration * ratio),
        };
      }
      if (!backToDest) {
        backToDest = {
          ...combined,
          coordinates: coords.slice(bestIdx),
          distance: Math.round(combined.distance * (1 - ratio)),
          duration: Math.round(combined.duration * (1 - ratio)),
        };
      }
    }
  }

  if (!toStop || !backToDest) {
    throw new Error('Could not calculate both detour legs.');
  }
  return { toStop, backToDest };
}

export function describeWeatherCode(code) {
  if (code == null) return 'Unknown sky';
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Fog / Haze';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow / Sleet';
  if (code <= 82) return 'Rain showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Variable conditions';
}

// Fetch real-time + 48-hour forecast weather including cloud cover & shortwave solar radiation
// Uses 4-decimal coordinate precision (~11m) so nearby distinct locations never share a stale cache bucket.
export async function fetchWeatherAt(lat, lng, targetDate = null) {
  const key = `${roundKey(lat, 4)},${roundKey(lng, 4)}`;
  let base = null;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
    base = cached.value;
  } else {
    const params = new URLSearchParams({
      latitude: Number(lat).toFixed(4),
      longitude: Number(lng).toFixed(4),
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,cloud_cover,shortwave_radiation,direct_radiation',
      hourly:
        'temperature_2m,apparent_temperature,relative_humidity_2m,cloud_cover,shortwave_radiation,direct_radiation,wind_speed_10m,weather_code',
      forecast_days: '2',
      timezone: 'auto',
    });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
    if (!res.ok) throw new Error(`Open-Meteo returned HTTP ${res.status}.`);
    const data = await res.json();
    const cur = data.current || {};
    const hourly = data.hourly || {};
    base = {
      lat: Number(lat),
      lng: Number(lng),
      gridLat: data.latitude ?? null,
      gridLng: data.longitude ?? null,
      timezone: data.timezone || 'Local',
      fetchedAt: new Date().toISOString(),
      observedAt: cur.time || new Date().toISOString(),
      current: {
        temperature: cur.temperature_2m ?? null,
        feelsLike: cur.apparent_temperature ?? null,
        humidity: cur.relative_humidity_2m ?? null,
        windSpeed: cur.wind_speed_10m ?? null,
        cloudCover: cur.cloud_cover ?? null,
        solarRadiation: cur.shortwave_radiation ?? null,
        directRadiation: cur.direct_radiation ?? null,
        weatherCode: cur.weather_code ?? null,
        condition: describeWeatherCode(cur.weather_code),
      },
      hourly: (hourly.time || []).map((time, i) => ({
        time,
        hour: time.slice(11, 16),
        temperature: hourly.temperature_2m?.[i] ?? null,
        feelsLike: hourly.apparent_temperature?.[i] ?? null,
        humidity: hourly.relative_humidity_2m?.[i] ?? null,
        cloudCover: hourly.cloud_cover?.[i] ?? null,
        solarRadiation: hourly.shortwave_radiation?.[i] ?? null,
        directRadiation: hourly.direct_radiation?.[i] ?? null,
        windSpeed: hourly.wind_speed_10m?.[i] ?? null,
        weatherCode: hourly.weather_code?.[i] ?? null,
        condition: describeWeatherCode(hourly.weather_code?.[i]),
      })),
      source: 'Open-Meteo (model-based estimate)',
    };
    weatherCache.set(key, { ts: Date.now(), value: base });
  }

  // Pick either current model estimate or nearest hourly forecast matching targetDate
  if (targetDate && targetDate instanceof Date && !Number.isNaN(targetDate.getTime())) {
    const diffMs = targetDate.getTime() - Date.now();
    if (diffMs > 25 * 60 * 1000 && base.hourly.length > 0) {
      let best = base.hourly[0];
      let bestDiff = Infinity;
      for (const h of base.hourly) {
        const t = new Date(h.time).getTime();
        const d = Math.abs(t - targetDate.getTime());
        if (d < bestDiff) {
          bestDiff = d;
          best = h;
        }
      }
      return {
        ...best,
        lat: base.lat,
        lng: base.lng,
        gridLat: base.gridLat,
        gridLng: base.gridLng,
        timezone: base.timezone,
        observedAt: best.time,
        fetchedAt: base.fetchedAt,
        isForecast: true,
        isModelEstimate: true,
        source: 'Open-Meteo (hourly model forecast)',
      };
    }
  }

  return {
    ...base.current,
    lat: base.lat,
    lng: base.lng,
    gridLat: base.gridLat,
    gridLng: base.gridLng,
    timezone: base.timezone,
    observedAt: base.observedAt,
    fetchedAt: base.fetchedAt,
    isForecast: false,
    isModelEstimate: true,
    hourly: base.hourly,
    source: 'Open-Meteo (model-based current estimate)',
    status: base.current.temperature != null ? 'ok' : 'unavailable',
  };
}

// Fetch individual weather per facility using Open-Meteo's multi-coordinate batch API.
// - Never reuses user location temperature.
// - Deduplicates identical 4-decimal coordinates (~11m) to respect API limits.
// - Strictly maps each coordinate response back to its exact facility IDs.
// - Marks failures explicitly as status: 'unavailable' with temperature: null.
export async function fetchFacilitiesWeatherBatch(
  facilities,
  { force = false, chunkSize = 35 } = {}
) {
  const resultsById = {};
  if (!Array.isArray(facilities) || facilities.length === 0) return resultsById;

  const coordGroups = new Map(); // key "lat4,lng4" -> { lat, lng, ids: [] }
  const now = Date.now();

  for (const f of facilities) {
    const lat = Number(f?.lat);
    const lng = Number(f?.lng);
    if (!f?.id || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;

    if (!force) {
      const cached = facilityWeatherCache.get(key);
      if (cached && now - cached.ts < WEATHER_TTL_MS) {
        resultsById[f.id] = {
          ...cached.value,
          facilityId: f.id,
          requestedLat: lat,
          requestedLng: lng,
        };
        continue;
      }
    }

    if (!coordGroups.has(key)) {
      coordGroups.set(key, { key, lat, lng, ids: [] });
    }
    coordGroups.get(key).ids.push(f.id);
  }

  const pending = Array.from(coordGroups.values());
  if (pending.length === 0) return resultsById;

  for (let i = 0; i < pending.length; i += chunkSize) {
    const chunk = pending.slice(i, i + chunkSize);
    const lats = chunk.map((c) => c.lat.toFixed(4)).join(',');
    const lngs = chunk.map((c) => c.lng.toFixed(4)).join(',');
    const params = new URLSearchParams({
      latitude: lats,
      longitude: lngs,
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,cloud_cover',
      timezone: 'auto',
    });

    try {
      let payload = null;
      // Try real-time backend caching proxy first; fall back directly to Open-Meteo if offline
      try {
        const proxyRes = await fetch(
          `/api/weather/batch?lats=${encodeURIComponent(lats)}&lngs=${encodeURIComponent(lngs)}${force ? '&force=1' : ''}`
        );
        if (proxyRes.ok) payload = await proxyRes.json();
      } catch {
        // Fallback to direct Open-Meteo below
      }
      if (!payload) {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
        if (!res.ok) throw new Error(`Open-Meteo returned HTTP ${res.status}.`);
        payload = await res.json();
      }
      const rows = Array.isArray(payload) ? payload : [payload];
      const fetchedAt = new Date().toISOString();

      chunk.forEach((group, idx) => {
        const d = rows[idx];
        const cur = d?.current || null;
        const temp =
          cur && cur.temperature_2m != null && Number.isFinite(Number(cur.temperature_2m))
            ? Number(cur.temperature_2m)
            : null;

        const entry =
          temp != null
            ? {
                status: 'ok',
                temperature: temp,
                feelsLike: cur.apparent_temperature ?? null,
                humidity: cur.relative_humidity_2m ?? null,
                windSpeed: cur.wind_speed_10m ?? null,
                cloudCover: cur.cloud_cover ?? null,
                weatherCode: cur.weather_code ?? null,
                condition: describeWeatherCode(cur.weather_code),
                observedAt: cur.time || fetchedAt,
                fetchedAt,
                timezone: d?.timezone || 'Local',
                gridLat: d?.latitude ?? null,
                gridLng: d?.longitude ?? null,
                isModelEstimate: true,
                source: 'Open-Meteo (model-based current estimate)',
              }
            : {
                status: 'unavailable',
                temperature: null,
                feelsLike: null,
                humidity: null,
                windSpeed: null,
                cloudCover: null,
                condition: 'Temperature unavailable',
                observedAt: null,
                fetchedAt,
                isModelEstimate: true,
                source: 'Open-Meteo',
                error: 'No current temperature returned for this coordinate.',
              };

        if (entry.status === 'ok') {
          facilityWeatherCache.set(group.key, { ts: Date.now(), value: entry });
        }

        for (const facId of group.ids) {
          resultsById[facId] = {
            ...entry,
            facilityId: facId,
            requestedLat: group.lat,
            requestedLng: group.lng,
          };
        }
      });
    } catch (err) {
      const fetchedAt = new Date().toISOString();
      for (const group of chunk) {
        for (const facId of group.ids) {
          resultsById[facId] = {
            status: 'unavailable',
            facilityId: facId,
            requestedLat: group.lat,
            requestedLng: group.lng,
            temperature: null,
            feelsLike: null,
            humidity: null,
            windSpeed: null,
            cloudCover: null,
            condition: 'Temperature unavailable',
            observedAt: null,
            fetchedAt,
            isModelEstimate: true,
            source: 'Open-Meteo',
            error: err?.message || 'Weather API request failed.',
          };
        }
      }
    }
  }

  return resultsById;
}

export function computeBbox(coordsOrCenter, padDeg = 0.01) {
  if (Array.isArray(coordsOrCenter) && coordsOrCenter.length > 0 && Array.isArray(coordsOrCenter[0])) {
    let south = Infinity;
    let north = -Infinity;
    let west = Infinity;
    let east = -Infinity;
    for (const [lat, lng] of coordsOrCenter) {
      if (lat < south) south = lat;
      if (lat > north) north = lat;
      if (lng < west) west = lng;
      if (lng > east) east = lng;
    }
    return { south: south - padDeg, north: north + padDeg, west: west - padDeg, east: east + padDeg };
  }
  const lat = Number(coordsOrCenter?.lat);
  const lng = Number(coordsOrCenter?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { south: lat - padDeg, north: lat + padDeg, west: lng - padDeg, east: lng + padDeg };
}

function parseBuildingHeightMeters(tags = {}) {
  // Never invent building heights! Parse only explicit real OSM height/level tags.
  const toMeters = (raw) => {
    if (raw == null) return null;
    const str = String(raw).trim().toLowerCase();
    // Feet & inches format e.g. 32'6"
    const ftIn = str.match(/^(\d+(?:\.\d+)?)\s*'\s*(\d+(?:\.\d+)?)?\s*"?$/);
    if (ftIn) {
      const feet = parseFloat(ftIn[1]) + (ftIn[2] ? parseFloat(ftIn[2]) / 12 : 0);
      return feet * 0.3048;
    }
    const num = parseFloat(str.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(num) || num <= 0) return null;
    if (str.includes('ft') || str.includes('feet')) return num * 0.3048;
    if (str.includes('cm')) return num / 100;
    return num;
  };

  if (tags.height) {
    const m = toMeters(tags.height);
    if (m != null && m > 0 && m < 600) {
      return { meters: Number(m.toFixed(1)), basis: 'height tag' };
    }
  }
  if (tags.est_height) {
    const m = toMeters(tags.est_height);
    if (m != null && m > 0 && m < 600) {
      return { meters: Number(m.toFixed(1)), basis: 'est_height tag' };
    }
  }
  if (tags['building:levels']) {
    const levels = parseFloat(String(tags['building:levels']).replace(/[^\d.]/g, ''));
    if (Number.isFinite(levels) && levels > 0 && levels < 160) {
      const roofExtra = tags['roof:height'] ? Math.min(20, toMeters(tags['roof:height']) || 0) : 0;
      const baseMeters = levels * 3.2 + roofExtra; // ~3.2m per storey (standard floor-to-floor)
      return {
        meters: Number(baseMeters.toFixed(1)),
        basis: `building:levels (${levels}${roofExtra ? ' + roof' : ''})`,
      };
    }
  }
  if (tags['roof:height']) {
    const m = toMeters(tags['roof:height']);
    if (m != null && m > 1.5 && m < 100) {
      return { meters: Number(m.toFixed(1)), basis: 'roof:height tag' };
    }
  }
  if (tags.min_height) {
    const m = toMeters(tags.min_height);
    if (m != null && m > 2 && m < 500) {
      return { meters: Number((m + 3.2).toFixed(1)), basis: 'min_height tag' };
    }
  }
  return null;
}

function classifyFacilityElement(el) {
  const tags = el.tags || {};
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;

  const accessRaw = String(tags.access || '').toLowerCase();
  const isPrivate = accessRaw === 'private' || accessRaw === 'no' || accessRaw === 'customers';
  const nameLower = String(tags.name || '').toLowerCase();
  const amenity = String(tags.amenity || '').toLowerCase();
  const leisure = String(tags.leisure || '').toLowerCase();
  const natural = String(tags.natural || '').toLowerCase();
  const manMade = String(tags.man_made || '').toLowerCase();
  const shop = String(tags.shop || '').toLowerCase();
  const healthcare = String(tags.healthcare || '').toLowerCase();
  const vending = String(tags.vending || '').toLowerCase();

  let category = null;
  let group = null;
  let defaultName = null;

  // 1. Water Access (Water Kiosk, RO Station, Water Vending Machine)
  if (
    amenity === 'vending_machine' &&
    (vending.includes('water') || vending.includes('drink') || nameLower.match(/\b(water|atm|ro)\b/))
  ) {
    category = 'water_dispenser';
    group = 'hydration';
    defaultName = 'Water Vending Machine';
  } else if (
    shop === 'water' ||
    manMade === 'water_works' ||
    nameLower.match(/\b(ro water|ro station|ro plant|water atm|water refill|purifier|mineral water|aquaguard)\b/)
  ) {
    category = nameLower.match(/\b(atm|vending)\b/) ? 'water_dispenser' : 'ro_refill';
    group = 'hydration';
    defaultName = category === 'water_dispenser' ? 'Water Vending Machine' : 'RO Station';
  } else if (
    amenity === 'drinking_water' ||
    manMade === 'water_tap' ||
    amenity === 'water_point' ||
    (tags.drinking_water === 'yes' && !amenity && !shop)
  ) {
    category = 'drinking_water_tap';
    group = 'hydration';
    defaultName = manMade === 'water_tap' ? 'Water Kiosk / Tap' : 'Water Kiosk';
  } else if (amenity === 'fountain' && tags.drinking_water !== 'no') {
    category = 'water_dispenser';
    group = 'hydration';
    defaultName = 'Water Vending / Fountain';
  }
  // 2. Cooling Mist Stations
  else if (
    manMade === 'water_mist' ||
    tags.water_mist === 'yes' ||
    nameLower.match(/\b(cooling mist|mist station|misting)\b/)
  ) {
    category = 'cooling_mist';
    group = 'hydration';
    defaultName = 'Cooling Mist Station';
  }
  // 3. Health Support (Hospital, Pharmacy / Medicals)
  else if (amenity === 'hospital' || healthcare === 'hospital') {
    category = 'hospital';
    group = 'hydration';
    defaultName = 'Hospital';
  } else if (
    amenity === 'pharmacy' ||
    healthcare === 'pharmacy' ||
    shop === 'chemist' ||
    amenity === 'clinic' ||
    healthcare === 'clinic' ||
    amenity === 'doctors' ||
    healthcare === 'doctor'
  ) {
    category = 'pharmacy';
    group = 'hydration';
    defaultName = amenity === 'clinic' || healthcare === 'clinic' ? 'Medical Clinic / PHC' : 'Pharmacy / Medicals';
  }
  // 4. Hydration & Refreshments (Tender Coconut, Fruit Juice Bars, Coffee Shops)
  else if (nameLower.match(/\b(coconut|elaneer|ilanir|ilneer|nariyal|tender)\b/)) {
    category = 'tender_coconut';
    group = 'hydration';
    defaultName = 'Tender Coconut Stall';
  } else if (
    amenity === 'juice_bar' ||
    shop === 'juice' ||
    shop === 'beverages' ||
    nameLower.match(/\b(juice|buttermilk|sugarcane|sarbath|lassi|cool bar|fresh juice)\b/)
  ) {
    category = 'juice_bar';
    group = 'hydration';
    defaultName = 'Fruit Juice Bar';
  } else if (
    amenity === 'cafe' ||
    shop === 'coffee' ||
    shop === 'tea' ||
    nameLower.match(/\b(coffee|cafe|tea shop|tea stall|chai)\b/)
  ) {
    category = 'coffee_shop';
    group = 'hydration';
    defaultName = 'Coffee Shop';
  }
  // 5. Cooling Centres (Libraries, Community Halls, Metro Stations, Malls)
  else if (amenity === 'library') {
    category = 'library';
    group = 'nature';
    defaultName = 'Public Library';
  } else if (amenity === 'community_centre' || amenity === 'social_centre' || amenity === 'townhall') {
    category = 'community_hall';
    group = 'nature';
    defaultName = 'Community Hall';
  } else if (
    (tags.railway === 'station' || tags.public_transport === 'station') &&
    (tags.station === 'subway' || tags.station === 'light_rail' || tags.subway === 'yes' || nameLower.includes('metro'))
  ) {
    category = 'metro_station';
    group = 'nature';
    defaultName = 'Metro Station';
  } else if (shop === 'mall' || shop === 'department_store') {
    category = 'mall';
    group = 'nature';
    defaultName = 'Shopping Mall (AC)';
  }
  // 6. Outdoor Cooling (Parks, Temple, Tree Canopy, Bus Shelter, Gazebo)
  else if (
    tags.building === 'temple' ||
    (amenity === 'place_of_worship' &&
      (tags.religion === 'hindu' || nameLower.match(/\b(temple|kovil|mandir|amman|murugan|vinayagar|perumal|shiva|shrine)\b/)))
  ) {
    category = 'temple';
    group = 'nature';
    defaultName = 'Temple';
  } else if (tags.highway === 'bus_stop' || amenity === 'bus_station' || (tags.public_transport === 'platform' && tags.shelter === 'yes')) {
    category = 'bus_shelter';
    group = 'nature';
    defaultName = tags.shelter === 'yes' ? 'Bus Shelter' : 'Bus Stop / Shelter';
  } else if (tags.building === 'gazebo' || tags.shelter_type === 'gazebo' || leisure === 'pavilion' || amenity === 'shelter') {
    category = 'gazebo';
    group = 'nature';
    defaultName = tags.building === 'gazebo' || tags.shelter_type === 'gazebo' ? 'Gazebo' : 'Public Shelter';
  } else if (leisure === 'park' || leisure === 'nature_reserve') {
    category = 'park';
    group = 'nature';
    defaultName = 'Park';
  } else if (leisure === 'garden') {
    category = 'garden';
    group = 'nature';
    defaultName = 'Public Garden';
  } else if (natural === 'tree' || natural === 'wood' || natural === 'tree_row' || tags.landuse === 'forest') {
    category = 'tree_shade';
    group = 'nature';
    defaultName = 'Tree Canopy';
  }
  // 7. More Amenities (Water Bodies, Shaded Seating, Public Toilets)
  else if (natural === 'water' || tags.water === 'lake' || tags.water === 'pond' || tags.water === 'reservoir') {
    category = 'lakeside';
    group = 'nature';
    defaultName = tags.water === 'lake' ? 'Lake' : 'Water Body';
  } else if (amenity === 'bench') {
    category = 'resting_place';
    group = 'nature';
    defaultName = 'Shaded Seating';
  } else if (amenity === 'toilets') {
    category = 'public_toilet';
    group = 'nature';
    defaultName = 'Public Toilet';
  }

  if (!category) return null;

  return {
    id: `osm-${el.type}-${el.id}`,
    name: tags.name || tags['name:en'] || defaultName,
    category,
    group,
    lat: Number(lat),
    lng: Number(lng),
    description:
      tags.description ||
      (group === 'hydration'
        ? 'Mapped on OpenStreetMap. Confirm water availability and potability on arrival.'
        : 'Mapped green space, tree canopy, or resting feature from OpenStreetMap.'),
    openingHours: tags.opening_hours || null,
    accessibility: isPrivate ? 'private' : accessRaw === 'public' || accessRaw === 'yes' ? 'public' : 'public_unconfirmed',
    wheelchair: tags.wheelchair || null,
    waterAvailable: group === 'hydration' ? 'unverified' : null,
    seatingAvailable: tags.bench === 'yes' || category === 'resting_place' ? true : null,
    shadeAvailable:
      tags.shade === 'yes' || tags.covered === 'yes' || category === 'tree_shade'
        ? 'reported_shaded'
        : null,
    verificationStatus: 'pending_verification',
    dataClass: 'map_based',
    source: 'OpenStreetMap (Overpass API)',
    lastUpdated: new Date().toISOString(),
    osmTags: {
      amenity: tags.amenity || null,
      leisure: tags.leisure || null,
      natural: tags.natural || null,
      access: tags.access || null,
    },
  };
}

// Helper to post an Overpass query across fallback mirrors
async function postOverpass(query, timeoutMs = 16000) {
  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        lastError = new Error(`Overpass ${endpoint} returned HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      return { data, endpoint };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('All Overpass API endpoints failed to respond.');
}

// Dedicated query for REAL OSM buildings carrying height/level/roof/part tags
// Separated from trees/facilities so untagged footprints or dense trees NEVER cap out height tags!
export async function fetchOsmTaggedBuildings(bbox) {
  if (!bbox) return { buildings: [], buildingStats: { totalMapped: 0, withHeightOrLevels: 0, coveragePct: 0, queried: false, tagBreakdown: {} } };
  const latSpan = bbox.north - bbox.south;
  const lngSpan = bbox.east - bbox.west;
  if (latSpan > 0.2 || lngSpan > 0.2) {
    return {
      buildings: [],
      buildingStats: {
        totalMapped: 0,
        withHeightOrLevels: 0,
        coveragePct: 0,
        queried: false,
        reason: 'Area too wide for building-level height query — zoom in slightly.',
        tagBreakdown: {},
      },
    };
  }

  const b = `${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)}`;
  const taggedQuery = `
    [out:json][timeout:18];
    (
      way["building"]["height"](${b});
      way["building"]["est_height"](${b});
      way["building"]["building:levels"](${b});
      way["building"]["roof:height"](${b});
      way["building"]["min_height"](${b});
      way["building:part"]["height"](${b});
      way["building:part"]["building:levels"](${b});
      relation["building"]["height"](${b});
      relation["building"]["building:levels"](${b});
      relation["building:part"]["height"](${b});
      relation["building:part"]["building:levels"](${b});
    );
    out tags center 450;
  `;

  // Lightweight count query for total building footprints (so coverage % is real!)
  const countQuery = `
    [out:json][timeout:12];
    (
      way["building"](${b});
      relation["building"](${b});
    );
    out count;
  `;

  const [taggedRes, countRes] = await Promise.allSettled([
    postOverpass(taggedQuery, 16000),
    postOverpass(countQuery, 12000),
  ]);

  const buildings = [];
  const tagBreakdown = { height: 0, levels: 0, estHeight: 0, roofOrMin: 0 };
  const seen = new Set();

  if (taggedRes.status === 'fulfilled') {
    for (const el of taggedRes.value.data?.elements || []) {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat == null || lng == null) continue;
      const tags = el.tags || {};
      const heightInfo = parseBuildingHeightMeters(tags);
      if (!heightInfo) continue;
      const id = `b-${el.type}-${el.id}`;
      if (seen.has(id)) continue;
      seen.add(id);

      if (heightInfo.basis === 'height tag') tagBreakdown.height += 1;
      else if (heightInfo.basis.startsWith('building:levels')) tagBreakdown.levels += 1;
      else if (heightInfo.basis === 'est_height tag') tagBreakdown.estHeight += 1;
      else tagBreakdown.roofOrMin += 1;

      buildings.push({
        id,
        lat: Number(lat),
        lng: Number(lng),
        heightMeters: heightInfo.meters,
        basis: heightInfo.basis,
        levels: tags['building:levels'] ? Number(tags['building:levels']) : null,
        name: tags.name || tags['addr:housename'] || null,
        source: 'OpenStreetMap',
      });
    }
  }

  let totalMapped = buildings.length;
  if (countRes.status === 'fulfilled') {
    const cntEl = countRes.value.data?.elements?.[0];
    const parsedTotal = Number(cntEl?.tags?.total || 0);
    if (Number.isFinite(parsedTotal) && parsedTotal >= buildings.length) {
      totalMapped = parsedTotal;
    }
  }

  return {
    buildings,
    buildingStats: {
      totalMapped,
      withHeightOrLevels: buildings.length,
      coveragePct: totalMapped > 0 ? Math.round((buildings.length / totalMapped) * 100) : 0,
      queried: taggedRes.status === 'fulfilled',
      queryFailed: taggedRes.status === 'rejected',
      tagBreakdown,
    },
  };
}

// Fetch real OSM residential streets, local lanes, alleys, footpaths, steps, cycleways & service shortcuts
export async function fetchOsmSmallPaths(bbox) {
  if (!bbox) return [];
  const b = `${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)}`;
  const pathQuery = `
    [out:json][timeout:14];
    (
      way["highway"~"^(residential|unclassified|living_street|pedestrian|footway|path|alley|steps|track|cycleway|service)$"](${b});
    );
    out tags geom 520;
  `;
  try {
    const res = await postOverpass(pathQuery, 14000);
    const paths = [];
    for (const el of res.data?.elements || []) {
      if (!el.geometry?.length || el.geometry.length < 2) continue;
      const tags = el.tags || {};
      const coords = el.geometry.map((pt) => [Number(pt.lat), Number(pt.lon)]);
      paths.push({
        id: `p-${el.id}`,
        highway: tags.highway || 'path',
        name: tags.name || titleCase(tags.highway || 'street'),
        surface: tags.surface || null,
        lit: tags.lit || null,
        access: tags.access || null,
        coords,
      });
    }
    return paths;
  } catch {
    return [];
  }
}

// Fetch complete REAL-TIME OSM environmental context + dedicated facilities (all 21 types) + tagged buildings + small paths
export async function fetchOsmEnvironment(bbox) {
  if (!bbox) throw new Error('Valid bounding box is required for OpenStreetMap query.');
  const b = `${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)}`;

  // Query A: DEDICATED FACILITIES ONLY (trees/grass excluded so ALL 21 facility categories return reliably!)
  const facilitiesQuery = `
    [out:json][timeout:18];
    (
      // Water Access (Kiosks, RO Stations, Vending Machines)
      nwr["amenity"~"^(drinking_water|water_point|fountain)$"](${b});
      nwr["man_made"~"^(water_tap|water_well|water_works|water_mist)$"](${b});
      nwr["amenity"="vending_machine"]["vending"~"water|drinks",i](${b});
      nwr["drinking_water"="yes"](${b});
      nwr["shop"="water"](${b});
      nwr["water_mist"="yes"](${b});
      nwr["name"~"water atm|ro water|ro station|ro plant|water kiosk|water station|drinking water|coconut|elaneer|ilanir|nariyal|juice|buttermilk|sugarcane|sarbath|cool bar|cooling mist",i](${b});

      // Hydration & Refreshments
      nwr["amenity"~"^(juice_bar|cafe)$"](${b});
      nwr["shop"~"^(juice|coffee|tea|beverages)$"](${b});

      // Health Support
      nwr["amenity"~"^(hospital|pharmacy|clinic|doctors)$"](${b});
      nwr["healthcare"~"^(hospital|pharmacy|clinic|doctor)$"](${b});
      nwr["shop"="chemist"](${b});

      // Cooling Centres
      nwr["amenity"~"^(library|community_centre|social_centre|townhall)$"](${b});
      nwr["shop"~"^(mall|department_store)$"](${b});
      nwr["railway"="station"](${b});
      nwr["public_transport"="station"](${b});

      // Outdoor Cooling & More Amenities
      nwr["leisure"~"^(park|garden|nature_reserve|pavilion)$"](${b});
      nwr["amenity"~"^(shelter|toilets|bench)$"](${b});
      nwr["amenity"="place_of_worship"]["religion"="hindu"](${b});
      nwr["amenity"="place_of_worship"]["name"~"temple|kovil|mandir|amman|murugan|shrine",i](${b});
      nwr["building"~"^(temple|gazebo)$"](${b});
      nwr["shelter_type"="gazebo"](${b});
      node["highway"="bus_stop"](${b});
      nwr["amenity"="bus_station"](${b});
      way["natural"="water"](${b});
      relation["natural"="water"](${b});
    );
    out tags center 600;
  `;

  // Query B: Canopy & Water Bodies (for route shade + cooling overlays)
  const canopyWaterQuery = `
    [out:json][timeout:14];
    (
      node["natural"="tree"](${b});
      way["natural"~"^(tree_row|wood)$"](${b});
      way["landuse"~"^(forest|grass|meadow)$"](${b});
      way["leisure"~"^(park|garden|nature_reserve)$"](${b});
      way["natural"="water"](${b});
      way["waterway"~"^(river|stream|canal)$"](${b});
      relation["natural"="water"](${b});
    );
    out tags center 380;
  `;

  // Run Facilities, Canopy/Water, Dedicated Tagged Buildings & Small Paths in parallel!
  const [facRes, envRes, buildingRes, pathsRes] = await Promise.allSettled([
    postOverpass(facilitiesQuery, 18000),
    postOverpass(canopyWaterQuery, 14000),
    fetchOsmTaggedBuildings(bbox),
    fetchOsmSmallPaths(bbox),
  ]);

  if (facRes.status === 'rejected' && envRes.status === 'rejected' && buildingRes.status === 'rejected') {
    throw facRes.reason || envRes.reason || new Error('All Overpass API endpoints failed to respond.');
  }

  const facElements = facRes.status === 'fulfilled' ? facRes.value.data?.elements || [] : [];
  const envElements = envRes.status === 'fulfilled' ? envRes.value.data?.elements || [] : [];
  const endpoint =
    facRes.status === 'fulfilled'
      ? facRes.value.endpoint
      : envRes.status === 'fulfilled'
      ? envRes.value.endpoint
      : 'overpass';

  const facilities = [];
  const canopy = [];
  const waterBodies = [];
  const seenFac = new Set();

  for (const el of facElements) {
    const fac = classifyFacilityElement(el);
    if (fac) {
      const key = `${fac.category}:${fac.name.toLowerCase()}:${Math.round(fac.lat * 3500)}:${Math.round(fac.lng * 3500)}`;
      if (!seenFac.has(key)) {
        seenFac.add(key);
        facilities.push(fac);
      }
    }
  }

  for (const el of envElements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;
    const tags = el.tags || {};

    // Canopy / Green cover features (for route shade scoring)
    if (
      tags.natural === 'tree' ||
      tags.natural === 'tree_row' ||
      tags.natural === 'wood' ||
      tags.landuse === 'forest' ||
      tags.landuse === 'grass' ||
      tags.landuse === 'meadow' ||
      tags.leisure === 'park' ||
      tags.leisure === 'garden' ||
      tags.leisure === 'nature_reserve'
    ) {
      const weight =
        tags.natural === 'wood' || tags.landuse === 'forest'
          ? 1.0
          : tags.leisure === 'park' || tags.leisure === 'nature_reserve'
          ? 0.85
          : tags.leisure === 'garden' || tags.natural === 'tree_row'
          ? 0.7
          : tags.natural === 'tree'
          ? 0.55
          : 0.3;
      canopy.push({
        id: `c-${el.type}-${el.id}`,
        lat: Number(lat),
        lng: Number(lng),
        type: tags.natural || tags.leisure || tags.landuse,
        name: tags.name || null,
        radiusMeters: tags.natural === 'tree' ? 25 : tags.landuse === 'forest' || tags.natural === 'wood' ? 140 : 95,
        shadeWeight: weight,
      });
    }

    // Water bodies
    if (
      tags.natural === 'water' ||
      tags.waterway === 'river' ||
      tags.waterway === 'stream' ||
      tags.waterway === 'canal'
    ) {
      waterBodies.push({
        id: `w-${el.type}-${el.id}`,
        lat: Number(lat),
        lng: Number(lng),
        type: tags.water || tags.waterway || 'water',
        name: tags.name || null,
        radiusMeters: tags.waterway ? 75 : 160,
      });
    }

    // Named tree canopies / woods / reserves from envElements
    if (tags.natural === 'wood' || tags.landuse === 'forest' || (tags.natural === 'tree' && tags.name)) {
      const fac = classifyFacilityElement(el);
      if (fac) {
        const key = `${fac.category}:${fac.name.toLowerCase()}:${Math.round(fac.lat * 3500)}:${Math.round(fac.lng * 3500)}`;
        if (!seenFac.has(key)) {
          seenFac.add(key);
          facilities.push(fac);
        }
      }
    }
  }

  const buildingData =
    buildingRes.status === 'fulfilled'
      ? buildingRes.value
      : {
          buildings: [],
          buildingStats: {
            totalMapped: 0,
            withHeightOrLevels: 0,
            coveragePct: 0,
            queried: false,
            queryFailed: true,
            tagBreakdown: {},
          },
        };

  const smallPaths = pathsRes.status === 'fulfilled' ? pathsRes.value : [];

  return {
    facilities,
    canopy,
    waterBodies,
    buildings: buildingData.buildings,
    buildingStats: buildingData.buildingStats,
    smallPaths,
    elementCount: facElements.length + envElements.length + buildingData.buildings.length + smallPaths.length,
    endpoint,
    fetchedAt: new Date().toISOString(),
    source: 'OpenStreetMap (Overpass API)',
  };
}
