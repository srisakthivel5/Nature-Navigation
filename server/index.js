// NATURENAV Real-Time Backend API Server
// Zero external dependencies (Node.js built-in http, fs, path, crypto).
// Persists real user submissions, live status patches, reports, favourites & visited places to disk
// AND proxies real-time OSM routed-foot / routed-bike / routed-car & Open-Meteo batch weather with caching.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 5180);
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const STARTED_AT = Date.now();

const DEFAULT_DB = {
  submissions: [],
  reports: [],
  patches: {},
  favourites: [],
  visited: [],
  updatedAt: new Date().toISOString(),
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      patches: parsed.patches && typeof parsed.patches === 'object' ? parsed.patches : {},
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites : [],
      visited: Array.isArray(parsed.visited) ? parsed.visited : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { ...DEFAULT_DB };
  }
}

function writeDb(db) {
  ensureDb();
  const payload = { ...db, updatedAt: new Date().toISOString() };
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  return payload;
}

// Lightweight in-memory server caches for live routing & weather
const routeCache = new Map();
const ROUTE_TTL_MS = 2 * 60 * 1000;
const weatherCache = new Map();
const WEATHER_TTL_MS = 5 * 60 * 1000;

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

async function handleRouteProxy(urlObj, res) {
  const profileParam = (urlObj.searchParams.get('profile') || 'foot').toLowerCase();
  const profile = profileParam === 'bike' ? 'bike' : profileParam === 'driving' ? 'driving' : 'foot';
  const coords = (urlObj.searchParams.get('coords') || '').trim();
  if (!coords || !/^-?\d+(\.\d+)?,-?\d+(\.\d+)?(;-?\d+(\.\d+)?,-?\d+(\.\d+)?)+$/.test(coords)) {
    return sendJson(res, 400, { error: 'Valid coords=lng,lat;lng,lat parameter required.' });
  }

  const cacheKey = `${profile}:${coords}`;
  const cached = routeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < ROUTE_TTL_MS) {
    return sendJson(res, 200, { ...cached.data, _cached: true });
  }

  const qs = 'overview=full&geometries=geojson&steps=true&alternatives=3';
  const routedName = profile === 'driving' ? 'car' : profile;
  const targets = [
    {
      url: `https://routing.openstreetmap.de/routed-${routedName}/route/v1/driving/${coords}?${qs}`,
      label:
        profile === 'foot'
          ? 'OSM routed-foot (includes footpaths, steps & alleys)'
          : profile === 'bike'
          ? 'OSM routed-bike (includes cycleways & lanes)'
          : 'OSM routed-car (live road network)',
    },
    {
      url: `https://router.project-osrm.org/route/v1/${profile}/${coords}?${qs}`,
      label: 'OSRM (OpenStreetMap road network)',
    },
  ];

  let lastErr = 'All live routing servers failed.';
  for (const t of targets) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 11000);
      const r = await fetch(t.url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'NatureNav-Backend/1.0' },
      });
      clearTimeout(timer);
      if (!r.ok) {
        lastErr = `HTTP ${r.status} from ${t.label}`;
        continue;
      }
      const data = await r.json();
      if (data?.routes?.length) {
        const enriched = { ...data, _engineLabel: t.label, _fetchedAt: new Date().toISOString() };
        routeCache.set(cacheKey, { ts: Date.now(), data: enriched });
        return sendJson(res, 200, enriched);
      }
    } catch (err) {
      lastErr = err?.message || lastErr;
    }
  }
  return sendJson(res, 502, { error: lastErr });
}

async function handleWeatherBatchProxy(urlObj, res) {
  const lats = (urlObj.searchParams.get('lats') || '').trim();
  const lngs = (urlObj.searchParams.get('lngs') || '').trim();
  if (!lats || !lngs) return sendJson(res, 400, { error: 'lats and lngs query params required.' });

  const key = `${lats}|${lngs}`;
  const force = urlObj.searchParams.get('force') === '1';
  if (!force) {
    const cached = weatherCache.get(key);
    if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
      return sendJson(res, 200, cached.data);
    }
  }

  try {
    const params = new URLSearchParams({
      latitude: lats,
      longitude: lngs,
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,cloud_cover',
      timezone: 'auto',
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!r.ok) return sendJson(res, 502, { error: `Open-Meteo returned HTTP ${r.status}` });
    const data = await r.json();
    weatherCache.set(key, { ts: Date.now(), data });
    return sendJson(res, 200, data);
  } catch (err) {
    return sendJson(res, 502, { error: err?.message || 'Open-Meteo proxy failed.' });
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const p = urlObj.pathname;

  try {
    if (req.method === 'GET' && p === '/api/health') {
      const db = readDb();
      return sendJson(res, 200, {
        ok: true,
        engine: 'NATURENAV Real-Time API',
        uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
        storage: 'server/data/db.json',
        counts: {
          submissions: db.submissions.length,
          activeSubmissions: db.submissions.filter((s) => s.verificationStatus !== 'rejected').length,
          reports: db.reports.length,
          patches: Object.keys(db.patches).length,
          favourites: db.favourites.length,
          visited: db.visited.length,
        },
        caches: { routes: routeCache.size, weather: weatherCache.size },
        updatedAt: db.updatedAt,
        now: new Date().toISOString(),
      });
    }

    if (req.method === 'GET' && p === '/api/bootstrap') {
      return sendJson(res, 200, readDb());
    }

    if (req.method === 'GET' && p === '/api/routes') {
      return await handleRouteProxy(urlObj, res);
    }

    if (req.method === 'GET' && p === '/api/weather/batch') {
      return await handleWeatherBatchProxy(urlObj, res);
    }

    if (req.method === 'POST' && p === '/api/submissions') {
      const body = await parseBody(req);
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, { error: 'Facility name is required.' });
      }
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return sendJson(res, 400, { error: 'Valid GPS coordinates are required.' });
      }
      const now = new Date().toISOString();
      const entry = {
        ...body,
        id: body.id || `usr-${Date.now()}`,
        name: String(body.name).trim(),
        lat,
        lng,
        verificationStatus: 'pending_verification',
        dataClass: 'user_contributed',
        submittedAt: body.submittedAt || now,
        lastUpdated: now,
      };
      const db = readDb();
      db.submissions = [entry, ...db.submissions.filter((s) => s.id !== entry.id)];
      writeDb(db);
      return sendJson(res, 201, entry);
    }

    const subMatch = p.match(/^\/api\/submissions\/([^/]+)$/);
    if (subMatch) {
      const id = decodeURIComponent(subMatch[1]);
      if (req.method === 'PATCH') {
        const body = await parseBody(req);
        const db = readDb();
        let updated = null;
        db.submissions = db.submissions.map((s) => {
          if (s.id !== id) return s;
          updated = { ...s, ...body, id, lastUpdated: new Date().toISOString() };
          return updated;
        });
        if (!updated) return sendJson(res, 404, { error: 'Submission not found.' });
        writeDb(db);
        return sendJson(res, 200, updated);
      }
      if (req.method === 'DELETE') {
        const db = readDb();
        const before = db.submissions.length;
        db.submissions = db.submissions.filter((s) => s.id !== id);
        db.favourites = db.favourites.filter((x) => x !== id);
        db.visited = db.visited.filter((v) => v.id !== id);
        db.reports = db.reports.filter((r) => r.facilityId !== id);
        writeDb(db);
        return sendJson(res, 200, { deleted: before !== db.submissions.length, id });
      }
    }

    const patchMatch = p.match(/^\/api\/patches\/([^/]+)$/);
    if (patchMatch && req.method === 'POST') {
      const facId = decodeURIComponent(patchMatch[1]);
      const body = await parseBody(req);
      const db = readDb();
      db.patches[facId] = {
        ...(db.patches[facId] || {}),
        ...body,
        lastUpdated: new Date().toISOString(),
      };
      writeDb(db);
      return sendJson(res, 200, { id: facId, patch: db.patches[facId] });
    }

    if (req.method === 'POST' && p === '/api/reports') {
      const body = await parseBody(req);
      if (!body.note || !String(body.note).trim()) {
        return sendJson(res, 400, { error: 'Report note is required.' });
      }
      const report = {
        id: body.id || `rep-${Date.now()}`,
        facilityId: body.facilityId,
        facilityName: body.facilityName || 'Facility',
        note: String(body.note).trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      const db = readDb();
      db.reports = [report, ...db.reports];
      if (report.facilityId) {
        db.patches[report.facilityId] = {
          ...(db.patches[report.facilityId] || {}),
          verificationStatus: 'needs_updating',
          lastUpdated: new Date().toISOString(),
        };
      }
      writeDb(db);
      return sendJson(res, 201, report);
    }

    const repMatch = p.match(/^\/api\/reports\/([^/]+)$/);
    if (repMatch && req.method === 'PATCH') {
      const id = decodeURIComponent(repMatch[1]);
      const body = await parseBody(req);
      const db = readDb();
      let updated = null;
      db.reports = db.reports.map((r) => {
        if (r.id !== id) return r;
        updated = { ...r, ...body, id };
        return updated;
      });
      if (!updated) return sendJson(res, 404, { error: 'Report not found.' });
      writeDb(db);
      return sendJson(res, 200, updated);
    }

    if (req.method === 'PUT' && p === '/api/favourites') {
      const body = await parseBody(req);
      const db = readDb();
      db.favourites = Array.isArray(body.favourites) ? body.favourites : [];
      writeDb(db);
      return sendJson(res, 200, { favourites: db.favourites });
    }

    if (req.method === 'PUT' && p === '/api/visited') {
      const body = await parseBody(req);
      const db = readDb();
      db.visited = Array.isArray(body.visited) ? body.visited : [];
      writeDb(db);
      return sendJson(res, 200, { visited: db.visited });
    }

    return sendJson(res, 404, { error: `Unknown endpoint: ${req.method} ${p}` });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Internal backend error' });
  }
});

ensureDb();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`NATURENAV Real-Time Backend running at http://localhost:${PORT}`);
});
