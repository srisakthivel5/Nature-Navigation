import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Map,
  Thermometer,
  Trees,
  Droplets,
  PlusCircle,
  User,
} from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { MapHomeScreen } from './components/MapHomeScreen';
import { TemperatureDashboardScreen } from './components/TemperatureDashboardScreen';
import { DestinationSearchScreen } from './components/DestinationSearchScreen';
import { RouteComparisonScreen } from './components/RouteComparisonScreen';
import { RouteAnalysisScreen } from './components/RouteAnalysisScreen';
import { DiscoveryScreen } from './components/DiscoveryScreen';
import { FacilityDetailsScreen } from './components/FacilityDetailsScreen';
import { AddFacilityScreen } from './components/AddFacilityScreen';
import { SelectLocationScreen } from './components/SelectLocationScreen';
import { ContributionsScreen } from './components/ContributionsScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsScreen } from './components/SettingsScreen';
import {
  fetchRouteAlternatives,
  fetchRoute,
  fetchDetourLegs,
  fetchWeatherAt,
  fetchFacilitiesWeatherBatch,
  fetchOsmEnvironment,
  reverseGeocode,
  computeBbox,
} from './services/api';
import { backendApi } from './services/backend';
import {
  analyzeCandidateRoute,
  measureRouteDivergence,
  buildLateralWaypoints,
} from './utils/routeAnalysis';
import { haversineDistance } from './utils/geo';
import { ALL_CATEGORIES } from './data/categories';
import {
  loadSubmissions,
  saveSubmissions,
  loadReports,
  saveReports,
  loadFacilityPatches,
  saveFacilityPatches,
  loadFavourites,
  saveFavourites,
  loadRecentSearches,
  saveRecentSearches,
  loadVisited,
  saveVisited,
  loadSettings,
  saveSettings,
  loadProfile,
  saveProfile,
} from './utils/storage';

function toLocalDatetimeInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function App() {
  // 1. Splash screen (brief intro, tap anytime to jump straight to full-screen Map)
  const [showSplash, setShowSplash] = useState(true);

  // Primary bottom-nav tab: 'map' | 'nature' | 'hydration' | 'contribute' | 'profile'
  const [activeTab, setActiveTab] = useState('map');

  // Connected overlay screens
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialField, setSearchInitialField] = useState('to');
  const [compareOpen, setCompareOpen] = useState(false);
  const [analysisRole, setAnalysisRole] = useState(null); // 'coolest' | 'hottest' | null
  const [addFacilityOpen, setAddFacilityOpen] = useState(false);
  const [addFacilityDraftLoc, setAddFacilityDraftLoc] = useState(null);
  const [pinScreenConfig, setPinScreenConfig] = useState(null); // { mode: 'from' | 'to' | 'add_facility', initialCoords }
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState(null);

  // Live device GPS (no hardcoded fake coordinates!)
  const [gpsLocation, setGpsLocation] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'pending' | 'live' | 'denied'
  const [mapCenter, setMapCenter] = useState(null);
  const [focusCoords, setFocusCoords] = useState(null);
  const [mapBbox, setMapBbox] = useState(null);
  const [mapZoom, setMapZoom] = useState(5);

  // Persisted client-side state (zero hardcoded demo locations)
  const [submissions, setSubmissions] = useState(() => loadSubmissions());
  const [reports, setReports] = useState(() => loadReports());
  const [facilityPatches, setFacilityPatches] = useState(() => loadFacilityPatches());
  const [favourites, setFavourites] = useState(() => loadFavourites());
  const [recentSearches, setRecentSearches] = useState(() => loadRecentSearches());
  const [visited, setVisited] = useState(() => loadVisited());
  const [settings, setSettings] = useState(() => loadSettings());
  const [profile, setProfile] = useState(() => loadProfile());

  // Live OpenStreetMap environment data (real Overpass API results)
  const [osmEnv, setOsmEnv] = useState({
    facilities: [],
    canopy: [],
    waterBodies: [],
    buildings: [],
    smallPaths: [],
    buildingStats: null,
  });
  const [backendStatus, setBackendStatus] = useState({ online: false, engine: '', counts: null, uptimeSec: 0 });
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmError, setOsmError] = useState('');
  const [osmLastUpdated, setOsmLastUpdated] = useState(null);

  // Live Open-Meteo weather monitoring state (periodic refresh, real errors, no fake readings)
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [weatherLastRefreshed, setWeatherLastRefreshed] = useState(null);
  const [locationName, setLocationName] = useState('');
  const [tempLevelFilter, setTempLevelFilter] = useState('all');

  // Individual per-facility weather keyed strictly by facility.id (never falls back to global weather!)
  const [facilityWeatherById, setFacilityWeatherById] = useState({});
  const [facilityWeatherLoading, setFacilityWeatherLoading] = useState(false);
  const [facilityWeatherError, setFacilityWeatherError] = useState('');
  const [facilityWeatherUpdatedAt, setFacilityWeatherUpdatedAt] = useState(null);
  const facilityWeatherByIdRef = useRef({});
  const facilityWeatherInFlightRef = useRef(new Set());
  useEffect(() => {
    facilityWeatherByIdRef.current = facilityWeatherById;
  }, [facilityWeatherById]);

  // Real routing & 3-option environmental comparison state
  const [fromLocation, setFromLocation] = useState(null);
  const [destination, setDestination] = useState(null);
  const [departureTimeIso, setDepartureTimeIso] = useState(() => toLocalDatetimeInputValue(new Date()));
  const [routes, setRoutes] = useState({ shortest: null, coolest: null, hottest: null });
  const [selectedRole, setSelectedRole] = useState('coolest');
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [routeNotice, setRouteNotice] = useState('');

  // Active Navigation + Optional Detour (original destination ALWAYS preserved!)
  const [navigating, setNavigating] = useState(false);
  const [activeDetour, setActiveDetour] = useState(null);
  const [detourRoute, setDetourRoute] = useState(null);
  const [returnRoute, setReturnRoute] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  // Persist user data
  useEffect(() => saveSubmissions(submissions), [submissions]);
  useEffect(() => saveReports(reports), [reports]);
  useEffect(() => saveFacilityPatches(facilityPatches), [facilityPatches]);
  useEffect(() => saveFavourites(favourites), [favourites]);
  useEffect(() => saveRecentSearches(recentSearches), [recentSearches]);
  useEffect(() => saveVisited(visited), [visited]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveProfile(profile), [profile]);

  // Combined real OSM + user-contributed facilities (with live status patches applied)
  const allFacilities = useMemo(() => {
    const merged = [...submissions, ...osmEnv.facilities];
    const seen = new Set();
    return merged
      .filter((f) => {
        if (seen.has(f.id)) return false;
        seen.add(f.id);
        return true;
      })
      .map((f) => (facilityPatches[f.id] ? { ...f, ...facilityPatches[f.id] } : f));
  }, [submissions, osmEnv.facilities, facilityPatches]);

  const submissionsRef = useRef(submissions);
  useEffect(() => {
    submissionsRef.current = submissions;
  }, [submissions]);

  // Real-time GPS request
  const requestGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      notify('Geolocation not supported by this browser.');
      return;
    }
    setGpsStatus('pending');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGpsLocation(next);
        setGpsStatus('live');
        setMapCenter(next);
        setFromLocation((prev) =>
          prev ? prev : { name: 'Current GPS Location', lat: next.lat, lng: next.lng, isGps: true }
        );
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }
    );
  }, [notify]);

  // Request GPS politely on mount
  useEffect(() => {
    requestGps();
  }, [requestGps]);

  // Fetch live Open-Meteo weather + human location name for the user's active location
  const refreshLiveWeather = useCallback(async (targetOverride = null) => {
    const target = targetOverride || gpsLocation || destination || mapCenter;
    if (!target) return;
    setWeatherLoading(true);
    setWeatherError('');
    try {
      const w = await fetchWeatherAt(target.lat, target.lng);
      setWeather(w);
      setWeatherLastRefreshed(new Date().toISOString());
    } catch (err) {
      setWeatherError(err.message || 'Unable to reach Open-Meteo weather service.');
    } finally {
      setWeatherLoading(false);
    }
    try {
      const geo = await reverseGeocode(target.lat, target.lng);
      if (geo?.name) setLocationName(geo.name);
    } catch {
      // Keep coordinates fallback gracefully
    }
  }, [gpsLocation, destination, mapCenter]);

  // Initial & location-change live weather fetch
  useEffect(() => {
    const target = gpsLocation || destination || mapCenter;
    if (!target) return;
    refreshLiveWeather(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gpsLocation?.lat, gpsLocation?.lng, destination?.lat, destination?.lng]);

  // Periodic automatic weather refresh every 5 minutes (user dashboard)
  useEffect(() => {
    const timer = setInterval(() => {
      refreshLiveWeather();
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [refreshLiveWeather]);

  // Fetch INDIVIDUAL weather per facility coordinate via Open-Meteo multi-coordinate batch API
  const syncFacilityWeather = useCallback(
    async (listOverride = null, { force = false } = {}) => {
      const sourceList = (listOverride || allFacilities).filter(
        (f) => f && f.verificationStatus !== 'rejected' && Number.isFinite(Number(f.lat)) && Number.isFinite(Number(f.lng))
      );
      if (sourceList.length === 0) return;

      // Prioritize facilities near active route/destination or current map center (cap at 100)
      const refPt = destination || fromLocation || gpsLocation || mapCenter;
      const prioritized = refPt
        ? sourceList
            .slice()
            .sort(
              (a, b) =>
                haversineDistance(refPt.lat, refPt.lng, a.lat, a.lng) -
                haversineDistance(refPt.lat, refPt.lng, b.lat, b.lng)
            )
            .slice(0, 175)
        : sourceList.slice(0, 175);

      const now = Date.now();
      const staleMs = 8 * 60 * 1000;
      const existing = facilityWeatherByIdRef.current;
      const toFetch = prioritized.filter((f) => {
        if (facilityWeatherInFlightRef.current.has(f.id)) return false;
        if (force) return true;
        const cur = existing[f.id];
        if (!cur) return true;
        const age = cur.fetchedAt ? now - new Date(cur.fetchedAt).getTime() : Infinity;
        return age >= staleMs;
      });
      if (toFetch.length === 0) return;

      toFetch.forEach((f) => facilityWeatherInFlightRef.current.add(f.id));
      setFacilityWeatherLoading(true);
      setFacilityWeatherError('');
      try {
        const batch = await fetchFacilitiesWeatherBatch(toFetch, { force });
        if (Object.keys(batch).length > 0) {
          setFacilityWeatherById((prev) => ({ ...prev, ...batch }));
          setFacilityWeatherUpdatedAt(new Date().toISOString());
          const failedCount = Object.values(batch).filter((v) => v.status !== 'ok').length;
          if (failedCount === Object.keys(batch).length && failedCount > 0) {
            setFacilityWeatherError('Unable to fetch facility temperatures from Open-Meteo.');
          }
        }
      } catch (err) {
        setFacilityWeatherError(err?.message || 'Unable to fetch facility temperatures.');
      } finally {
        toFetch.forEach((f) => facilityWeatherInFlightRef.current.delete(f.id));
        if (facilityWeatherInFlightRef.current.size === 0) {
          setFacilityWeatherLoading(false);
        }
      }
    },
    [allFacilities, destination, fromLocation, gpsLocation, mapCenter]
  );

  // Trigger individual facility weather fetch whenever the facility list changes (debounced)
  const facilitySig = useMemo(
    () =>
      allFacilities
        .slice(0, 120)
        .map((f) => `${f.id}:${Number(f.lat).toFixed(4)},${Number(f.lng).toFixed(4)}`)
        .join('|'),
    [allFacilities]
  );
  useEffect(() => {
    if (!allFacilities.length) return;
    const t = setTimeout(() => {
      syncFacilityWeather(allFacilities, { force: false });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilitySig]);

  // Refresh facility temperatures when the user selects a new destination
  useEffect(() => {
    if (!destination || !allFacilities.length) return;
    const t = setTimeout(() => {
      syncFacilityWeather(allFacilities, { force: true });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination?.lat, destination?.lng]);

  // Periodic automatic refresh of individual facility temperatures every 8 minutes
  useEffect(() => {
    const timer = setInterval(() => {
      syncFacilityWeather(null, { force: true });
    }, 8 * 60 * 1000);
    return () => clearInterval(timer);
  }, [syncFacilityWeather]);

  // Merge single fresh coordinate-specific fetch (e.g., from FacilityDetailsScreen) back into map state
  const handleSingleFacilityWeatherLoaded = useCallback((facId, weatherObj) => {
    if (!facId || !weatherObj) return;
    setFacilityWeatherById((prev) => ({
      ...prev,
      [facId]: {
        status: weatherObj.temperature != null ? 'ok' : 'unavailable',
        facilityId: facId,
        requestedLat: weatherObj.lat,
        requestedLng: weatherObj.lng,
        temperature: weatherObj.temperature ?? null,
        feelsLike: weatherObj.feelsLike ?? null,
        humidity: weatherObj.humidity ?? null,
        windSpeed: weatherObj.windSpeed ?? null,
        cloudCover: weatherObj.cloudCover ?? null,
        condition: weatherObj.condition || 'Variable conditions',
        observedAt: weatherObj.observedAt || new Date().toISOString(),
        fetchedAt: weatherObj.fetchedAt || new Date().toISOString(),
        gridLat: weatherObj.gridLat ?? null,
        gridLng: weatherObj.gridLng ?? null,
        isModelEstimate: true,
        source: weatherObj.source || 'Open-Meteo (model-based current estimate)',
      },
    }));
  }, []);

  // Connect to real-time persistent backend on mount (seamless fallback to localStorage if offline)
  const backendOnlineRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const health = await backendApi.health();
        if (cancelled || !health?.ok) return;
        backendOnlineRef.current = true;
        setBackendStatus({ online: true, ...health });
        const remote = await backendApi.bootstrap();
        if (cancelled) return;
        if (Array.isArray(remote.submissions) && remote.submissions.length > 0) {
          setSubmissions(remote.submissions);
        } else if (submissionsRef.current.length > 0) {
          // One-time seed of existing local device submissions to backend disk DB
          await Promise.allSettled(submissionsRef.current.map((s) => backendApi.createSubmission(s)));
        }
        if (Array.isArray(remote.reports) && remote.reports.length > 0) setReports(remote.reports);
        if (remote.patches && Object.keys(remote.patches).length > 0) setFacilityPatches(remote.patches);
        if (Array.isArray(remote.favourites) && remote.favourites.length > 0) setFavourites(remote.favourites);
        if (Array.isArray(remote.visited) && remote.visited.length > 0) setVisited(remote.visited);
      } catch {
        backendOnlineRef.current = false;
        if (!cancelled) setBackendStatus({ online: false, engine: '', counts: null, uptimeSec: 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch live real-time OSM environment for a bbox
  const loadOsmForBbox = useCallback(async (bbox) => {
    if (!bbox) return null;
    setOsmLoading(true);
    setOsmError('');
    try {
      const env = await fetchOsmEnvironment(bbox);
      setOsmEnv((prev) => {
        const seenFac = new Set(prev.facilities.map((x) => x.id));
        const seenCan = new Set(prev.canopy.map((x) => x.id));
        const seenWat = new Set(prev.waterBodies.map((x) => x.id));
        const seenBld = new Set(prev.buildings.map((x) => x.id));
        const seenPath = new Set((prev.smallPaths || []).map((x) => x.id));
        return {
          facilities: [...prev.facilities, ...env.facilities.filter((x) => !seenFac.has(x.id))].slice(-600),
          canopy: [...prev.canopy, ...env.canopy.filter((x) => !seenCan.has(x.id))].slice(-260),
          waterBodies: [...prev.waterBodies, ...env.waterBodies.filter((x) => !seenWat.has(x.id))].slice(-120),
          buildings: [...prev.buildings, ...env.buildings.filter((x) => !seenBld.has(x.id))].slice(-300),
          smallPaths: [...(prev.smallPaths || []), ...(env.smallPaths || []).filter((x) => !seenPath.has(x.id))].slice(-520),
          buildingStats: env.buildingStats,
        };
      });
      setOsmLastUpdated(env.fetchedAt);
      return env;
    } catch (err) {
      setOsmError(err.message || 'OpenStreetMap Overpass query failed.');
      return null;
    } finally {
      setOsmLoading(false);
    }
  }, []);

  // Polite debounced Overpass refresh when user pans/zooms in close (>= zoom 13), including Satellite exploration
  const lastFetchedBboxRef = useRef(null);
  const handleViewportChanged = useCallback(
    async (bbox, center, zoom) => {
      setMapCenter(center);
      setMapBbox(bbox);
      setMapZoom(zoom);
      if (zoom < 13) return;
      const key = `${bbox.south.toFixed(2)},${bbox.west.toFixed(2)},${bbox.north.toFixed(2)},${bbox.east.toFixed(2)}`;
      if (lastFetchedBboxRef.current === key) return;
      lastFetchedBboxRef.current = key;
      const res = await loadOsmForBbox(bbox);
      // Allow retry if Overpass timed out or returned no result
      if (!res) {
        if (lastFetchedBboxRef.current === key) lastFetchedBboxRef.current = null;
      }
    },
    [loadOsmForBbox]
  );

  // When user switches to Satellite mode, ensure real-time facilities for the current viewport are loaded
  useEffect(() => {
    const isSat = settings.mapLayer === 'satellite_hybrid' || settings.mapLayer === 'satellite';
    if (!isSat || !mapBbox || mapZoom < 13) return;
    const inViewCount = osmEnv.facilities.filter(
      (f) =>
        f.lat >= mapBbox.south &&
        f.lat <= mapBbox.north &&
        f.lng >= mapBbox.west &&
        f.lng <= mapBbox.east
    ).length;
    if (inViewCount === 0) {
      lastFetchedBboxRef.current = null;
      loadOsmForBbox(mapBbox);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.mapLayer]);

  const handleManualOsmRefresh = useCallback(() => {
    const activeRouteCoords = routes[selectedRole]?.coordinates;
    const targetBbox = activeRouteCoords?.length
      ? computeBbox(activeRouteCoords, 0.01)
      : mapBbox || (gpsLocation ? computeBbox(gpsLocation, 0.012) : null);
    if (!targetBbox) {
      notify('Zoom in on a city area or enable GPS first.');
      return;
    }
    loadOsmForBbox(targetBbox);
  }, [routes, selectedRole, mapBbox, gpsLocation, loadOsmForBbox, notify]);

  // CORE ENGINE: Real multi-route generation + 6-criterion environmental scoring
  const runRouteAnalysis = useCallback(
    async (origin, dest, mode = settings.travelMode, depIso = departureTimeIso) => {
      if (!origin || !dest) return;
      setIsRouting(true);
      setRouteError('');
      setRouteNotice('');
      setActiveDetour(null);
      setDetourRoute(null);
      setReturnRoute(null);

      const depDate = depIso ? new Date(depIso) : new Date();

      let baseCandidates = [];
      try {
        baseCandidates = await fetchRouteAlternatives([origin, dest], mode);
      } catch (err) {
        setRouteError(err.message || 'OSRM could not find a road route between these points.');
        setRoutes({ shortest: null, coolest: null, hottest: null });
        setIsRouting(false);
        return;
      }

      const shortestRaw = baseCandidates.slice().sort((a, b) => a.distance - b.distance)[0];

      // Fetch real-time OSM environmental layers along the route corridor
      const bbox = computeBbox(shortestRaw.coordinates, 0.012);
      const envData = await loadOsmForBbox(bbox);

      // Build feasible distinct alternative road routes (never invent straight lines!)
      const candidatePool = [shortestRaw];
      for (const c of baseCandidates) {
        if (!candidatePool.some((p) => !measureRouteDivergence(p, c).isDistinct)) {
          candidatePool.push(c);
        }
      }

      // If OSRM returned fewer than 3 distinct routes, query real lateral road corridors
      if (candidatePool.length < 3) {
        const laterals = buildLateralWaypoints(origin, dest, shortestRaw.distance);
        const lateralResults = await Promise.allSettled(
          laterals.map((wp) => fetchRoute([origin, wp, dest], mode))
        );
        for (const res of lateralResults) {
          if (res.status !== 'fulfilled' || !res.value) continue;
          if (res.value.distance > shortestRaw.distance * 1.95) continue;
          if (candidatePool.every((p) => measureRouteDivergence(p, res.value).isDistinct)) {
            candidatePool.push(res.value);
          }
          if (candidatePool.length >= 4) break;
        }
      }

      // Fetch SPATIAL real-time/forecast Open-Meteo weather (start, midpoints, destination)
      const weatherQueries = candidatePool.map((r) => {
        const pts = r.coordinates;
        const mid = pts[Math.floor(pts.length / 2)] || [origin.lat, origin.lng];
        return Promise.all([
          fetchWeatherAt(origin.lat, origin.lng, depDate).catch(() => null),
          fetchWeatherAt(mid[0], mid[1], depDate).catch(() => null),
          fetchWeatherAt(dest.lat, dest.lng, depDate).catch(() => null),
        ]);
      });
      const allWeatherSamples = await Promise.all(weatherQueries);

      // Update app weather summary with origin/midpoint live reading
      const firstValidW = allWeatherSamples[0]?.find((w) => w && w.temperature != null);
      if (firstValidW) setWeather(firstValidW);

      // Combine real OSM facilities + user-contributed non-rejected facilities
      const combinedFacilities = [
        ...submissionsRef.current.filter((s) => s.verificationStatus !== 'rejected'),
        ...(envData?.facilities || []),
      ];

      // Run transparent 6-criterion scoring on every feasible candidate route
      const scored = candidatePool.map((r, i) =>
        analyzeCandidateRoute({
          route: r,
          envData,
          weatherSamples: allWeatherSamples[i] || [],
          publicFacilities: combinedFacilities,
          departureDate: depDate,
          rawWeights: settings.scoringWeights,
        })
      );

      // Assign the 3 distinct roles honestly
      const shortestPick = {
        ...scored.slice().sort((a, b) => a.distance - b.distance)[0],
        role: 'shortest',
        distinct: true,
      };

      const rankedByComfort = scored
        .slice()
        .sort((a, b) => (b.analysis.comfortScore ?? -1) - (a.analysis.comfortScore ?? -1));

      const coolestBest = rankedByComfort[0];
      const coolestDistinct = measureRouteDivergence(shortestPick, coolestBest).isDistinct;
      const coolestPick = {
        ...coolestBest,
        role: 'coolest',
        distinct: coolestDistinct,
      };

      const hottestBest = rankedByComfort[rankedByComfort.length - 1];
      const hottestDistinct =
        measureRouteDivergence(shortestPick, hottestBest).isDistinct ||
        measureRouteDivergence(coolestPick, hottestBest).isDistinct;
      const hottestPick = {
        ...hottestBest,
        role: 'hottest',
        distinct: hottestDistinct,
      };

      setRoutes({
        shortest: shortestPick,
        coolest: coolestPick,
        hottest: hottestPick,
      });

      if (coolestPick.analysis.confidence === 'Insufficient') {
        setRouteNotice(
          'Insufficient environmental data to reliably identify a cooler route. Showing Shortest Path.'
        );
        setSelectedRole('shortest');
      } else if (!coolestDistinct && !hottestDistinct) {
        setRouteNotice(
          'Only one feasible road corridor was found on OSRM here. Environmental analysis still reflects real OSM & weather data.'
        );
        setSelectedRole('shortest');
      } else {
        setSelectedRole(coolestDistinct ? 'coolest' : 'shortest');
        setRouteNotice(
          coolestPick.analysis.hasBuildingHeightData
            ? `Building shade includes ${coolestPick.analysis.buildingStats?.withHeightOrLevels || 0} OSM buildings with height/level tags.`
            : coolestPick.analysis.buildingStats?.totalMapped > 0
            ? `0 of ${coolestPick.analysis.buildingStats.totalMapped} mapped OSM buildings have height/level tags here — using tree cover & solar data.`
            : coolestPick.analysis.buildingStats?.reason ||
              'No OSM height/level tags found here — shade estimate uses tree cover & solar data.'
        );
      }

      setIsRouting(false);
    },
    [settings.travelMode, settings.scoringWeights, departureTimeIso, loadOsmForBbox]
  );

  const rememberSearch = (place) => {
    setRecentSearches((prev) => {
      const filtered = prev.filter((x) => x.name !== place.name);
      return [place, ...filtered].slice(0, 8);
    });
  };

  const handleSelectFrom = (place) => {
    setFromLocation(place);
    rememberSearch(place);
    if (destination) runRouteAnalysis(place, destination, settings.travelMode, departureTimeIso);
  };

  const handleSelectTo = (place) => {
    setDestination(place);
    rememberSearch(place);
    const origin = fromLocation || gpsLocation;
    if (origin) {
      const normalizedOrigin = fromLocation || {
        name: 'Current GPS Location',
        lat: gpsLocation.lat,
        lng: gpsLocation.lng,
        isGps: true,
      };
      if (!fromLocation) setFromLocation(normalizedOrigin);
      runRouteAnalysis(normalizedOrigin, place, settings.travelMode, departureTimeIso);
    } else {
      notify('Please set your starting location (From) or enable GPS.');
      setSearchInitialField('from');
      setSearchOpen(true);
    }
  };

  const handleUseGpsForFrom = () => {
    if (gpsLocation) {
      const g = { name: 'Current GPS Location', lat: gpsLocation.lat, lng: gpsLocation.lng, isGps: true };
      setFromLocation(g);
      if (destination) runRouteAnalysis(g, destination, settings.travelMode, departureTimeIso);
    } else {
      requestGps();
    }
  };

  const handleTakeDetour = async (facility) => {
    setSelectedFacility(null);
    const origin = fromLocation || gpsLocation;
    if (!origin) {
      notify('Enable GPS or set a starting location first.');
      return;
    }
    if (!destination) {
      handleSelectTo({ name: facility.name, lat: facility.lat, lng: facility.lng, displayName: facility.name });
      return;
    }
    setActiveDetour(facility);
    setDetourRoute(null);
    setReturnRoute(null);
    setActiveTab('map');
    notify(`Calculating detour via ${facility.name}…`);
    try {
      const { toStop, backToDest } = await fetchDetourLegs(
        origin,
        facility,
        destination,
        settings.travelMode
      );
      setDetourRoute(toStop);
      setReturnRoute(backToDest);
      notify(`Detour active via ${facility.name} — both legs shown on map.`);
    } catch {
      setActiveDetour(null);
      notify('Could not calculate both detour legs via live routing.');
    }
  };

  const handleReturnToOriginal = () => {
    setActiveDetour(null);
    setDetourRoute(null);
    setReturnRoute(null);
    notify(`Returned to original destination: ${destination?.name || ''}`);
  };

  const handleAddSubmission = (sub) => {
    setSubmissions((prev) => [sub, ...prev]);
    setAddFacilityOpen(false);
    setAddFacilityDraftLoc(null);
    setActiveTab('contribute');
    if (backendOnlineRef.current) {
      backendApi.createSubmission(sub).catch(() => {});
      notify('Submitted & saved to backend as "Pending verification".');
    } else {
      notify('Submitted as "Pending verification" (stored on this device).');
    }
  };

  const handleUpdateSubmissionStatus = (id, status) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, verificationStatus: status, lastUpdated: new Date().toISOString() } : s))
    );
    if (backendOnlineRef.current) {
      backendApi.updateSubmission(id, { verificationStatus: status }).catch(() => {});
    }
    if (status === 'rejected') {
      setSelectedFacility((curr) => (curr?.id === id ? null : curr));
      if (activeDetour?.id === id) {
        setActiveDetour(null);
        setDetourRoute(null);
        setReturnRoute(null);
      }
      notify('Rejected and removed from map, discovery & active review queue.');
    } else {
      notify(`Facility status updated to "${status.replace(/_/g, ' ')}".`);
    }
  };

  const handleUpdateSubmissionCategory = (id, newCategory) => {
    const cat = ALL_CATEGORIES[newCategory];
    if (!cat) return;
    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, category: newCategory, group: cat.group, lastUpdated: new Date().toISOString() }
          : s
      )
    );
    if (backendOnlineRef.current) {
      backendApi.updateSubmission(id, { category: newCategory, group: cat.group }).catch(() => {});
    }
    setSelectedFacility((curr) =>
      curr?.id === id ? { ...curr, category: newCategory, group: cat.group } : curr
    );
    notify(`Updated icon to "${cat.label}".`);
  };

  const handleDeleteSubmission = (id) => {
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    setFavourites((prev) => prev.filter((x) => x !== id));
    setVisited((prev) => prev.filter((v) => v.id !== id));
    if (backendOnlineRef.current) {
      backendApi.deleteSubmission(id).catch(() => {});
    }
    setFacilityWeatherById((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSelectedFacility((curr) => (curr?.id === id ? null : curr));
    if (activeDetour?.id === id) {
      setActiveDetour(null);
      setDetourRoute(null);
      setReturnRoute(null);
    }
    notify('Submission deleted permanently.');
  };

  const handleQuickStatus = (id, statusType) => {
    const now = new Date().toISOString();
    const map = {
      water_available: { liveWaterStatus: 'available', waterAvailable: 'available', lastUpdated: now },
      water_dry: { liveWaterStatus: 'dry', waterAvailable: 'dry', verificationStatus: 'needs_updating', lastUpdated: now },
      open: { liveOpenStatus: 'open', lastUpdated: now },
      closed: { liveOpenStatus: 'closed', verificationStatus: 'needs_updating', lastUpdated: now },
    };
    const patch = map[statusType];
    if (!patch) return;
    setFacilityPatches((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...patch } }));
    setSelectedFacility((curr) => (curr && curr.id === id ? { ...curr, ...patch } : curr));
    if (backendOnlineRef.current) {
      backendApi.savePatch(id, patch).catch(() => {});
      notify('Live facility status synced to backend.');
    } else {
      notify('Live facility status updated on this device.');
    }
  };

  const handleReportIssue = (facility, note) => {
    const report = {
      id: `rep-${Date.now()}`,
      facilityId: facility.id,
      facilityName: facility.name,
      note,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setReports((prev) => [report, ...prev]);
    setFacilityPatches((prev) => ({
      ...prev,
      [facility.id]: { ...(prev[facility.id] || {}), verificationStatus: 'needs_updating' },
    }));
    setSelectedFacility((curr) =>
      curr && curr.id === facility.id ? { ...curr, verificationStatus: 'needs_updating' } : curr
    );
    if (backendOnlineRef.current) {
      backendApi.createReport(report).catch(() => {});
    }
    notify('Report recorded — marked "Needs updating".');
  };

  const handleToggleFavourite = (id) => {
    setFavourites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      if (backendOnlineRef.current) backendApi.saveFavourites(next).catch(() => {});
      notify(exists ? 'Removed from saved.' : 'Saved to profile.');
      return next;
    });
  };

  const handleMarkVisited = (fac) => {
    setVisited((prev) => {
      if (prev.some((v) => v.id === fac.id)) return prev;
      const next = [{ id: fac.id, name: fac.name, visitedAt: new Date().toISOString() }, ...prev];
      if (backendOnlineRef.current) backendApi.saveVisited(next).catch(() => {});
      notify(`Marked "${fac.name}" as visited.`);
      return next;
    });
  };

  const activeRoute = routes[selectedRole] || routes.shortest;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#F7F6EF] overflow-hidden">
      {showSplash && <SplashScreen onEnter={() => setShowSplash(false)} />}

      {/* Main Active Screen Area */}
      <div className="flex-1 relative overflow-hidden">
        {activeTab === 'map' && (
          <MapHomeScreen
            mapCenter={mapCenter}
            gpsLocation={gpsLocation}
            gpsStatus={gpsStatus}
            onRequestGps={requestGps}
            fromLocation={fromLocation}
            destination={destination}
            routes={routes}
            selectedRole={selectedRole}
            onSelectRole={setSelectedRole}
            isRouting={isRouting}
            routeError={routeError}
            routeNotice={routeNotice}
            facilities={allFacilities}
            facilityWeatherById={facilityWeatherById}
            facilityWeatherLoading={facilityWeatherLoading}
            facilityWeatherError={facilityWeatherError}
            facilityWeatherUpdatedAt={facilityWeatherUpdatedAt}
            onRefreshFacilityWeather={() => syncFacilityWeather(allFacilities, { force: true })}
            canopy={osmEnv.canopy}
            waterBodies={osmEnv.waterBodies}
            buildings={osmEnv.buildings}
            buildingStats={osmEnv.buildingStats}
            smallPaths={osmEnv.smallPaths}
            backendStatus={backendStatus}
            weather={weather}
            settings={settings}
            onUpdateSettings={setSettings}
            osmLoading={osmLoading}
            osmError={osmError}
            osmLastUpdated={osmLastUpdated}
            onViewportChanged={handleViewportChanged}
            onRefreshOsm={handleManualOsmRefresh}
            onOpenSearch={(field) => {
              setSearchInitialField(field || 'to');
              setSearchOpen(true);
            }}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenTempDashboard={() => setActiveTab('temp')}
            tempLevelFilter={tempLevelFilter}
            onChangeTempLevelFilter={setTempLevelFilter}
            onOpenCompare={() => setCompareOpen(true)}
            onOpenAnalysis={(role) => setAnalysisRole(role)}
            onOpenAddFacility={() => {
              setAddFacilityDraftLoc(gpsLocation || mapCenter || null);
              setAddFacilityOpen(true);
            }}
            onOpenFacility={(f) => setSelectedFacility(f)}
            focusCoords={focusCoords}
            navigating={navigating}
            activeDetour={activeDetour}
            detourRoute={detourRoute}
            returnRoute={returnRoute}
            onStartNavigation={(role) => {
              setSelectedRole(role);
              setCompareOpen(false);
              setAnalysisRole(null);
              setNavigating(true);
            }}
            onStopNavigation={() => {
              setNavigating(false);
              setActiveDetour(null);
              setDetourRoute(null);
              setReturnRoute(null);
            }}
            onTakeDetour={handleTakeDetour}
            onReturnToOriginal={handleReturnToOriginal}
          />
        )}

        {activeTab === 'temp' && (
          <div className="absolute inset-0 overflow-y-auto nn-scroll">
            <TemperatureDashboardScreen
              weather={weather}
              weatherLoading={weatherLoading}
              weatherError={weatherError}
              locationName={destination?.name || locationName}
              gpsStatus={gpsStatus}
              coords={gpsLocation || destination || mapCenter}
              thresholdsRaw={settings.thresholds}
              lastRefreshedAt={weatherLastRefreshed}
              onRefresh={() => refreshLiveWeather()}
              onRequestGps={requestGps}
              onOpenSettings={() => setSettingsOpen(true)}
              onGoToMapWithFilter={(levelKey) => {
                setTempLevelFilter(levelKey);
                setActiveTab('map');
              }}
            />
          </div>
        )}

        {activeTab === 'nature' && (
          <div className="absolute inset-0 overflow-y-auto nn-scroll">
            <DiscoveryScreen
              group="nature"
              facilities={allFacilities}
              facilityWeatherById={facilityWeatherById}
              facilityWeatherLoading={facilityWeatherLoading}
              activeRoute={activeRoute}
              destination={destination}
              referenceCenter={fromLocation || gpsLocation || mapCenter}
              thresholds={settings.thresholds}
              osmLoading={osmLoading}
              onRefreshOsm={handleManualOsmRefresh}
              onOpenFacility={(f) => setSelectedFacility(f)}
              onOpenAddFacility={() => {
                setAddFacilityDraftLoc(gpsLocation || mapCenter || null);
                setAddFacilityOpen(true);
              }}
              onGoToMap={() => setActiveTab('map')}
            />
          </div>
        )}

        {activeTab === 'hydration' && (
          <div className="absolute inset-0 overflow-y-auto nn-scroll">
            <DiscoveryScreen
              group="hydration"
              facilities={allFacilities}
              facilityWeatherById={facilityWeatherById}
              facilityWeatherLoading={facilityWeatherLoading}
              activeRoute={activeRoute}
              destination={destination}
              referenceCenter={fromLocation || gpsLocation || mapCenter}
              thresholds={settings.thresholds}
              osmLoading={osmLoading}
              onRefreshOsm={handleManualOsmRefresh}
              onOpenFacility={(f) => setSelectedFacility(f)}
              onOpenAddFacility={() => {
                setAddFacilityDraftLoc(gpsLocation || mapCenter || null);
                setAddFacilityOpen(true);
              }}
              onGoToMap={() => setActiveTab('map')}
            />
          </div>
        )}

        {activeTab === 'contribute' && (
          <div className="absolute inset-0 overflow-y-auto nn-scroll">
            <ContributionsScreen
              submissions={submissions}
              reports={reports}
              adminMode={settings.adminMode}
              onToggleAdminMode={(val) => setSettings({ ...settings, adminMode: val })}
              onUpdateSubmissionStatus={handleUpdateSubmissionStatus}
              onUpdateSubmissionCategory={handleUpdateSubmissionCategory}
              onDeleteSubmission={handleDeleteSubmission}
              onResolveReport={(id) => {
                setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'resolved' } : r)));
                if (backendOnlineRef.current) backendApi.updateReport(id, { status: 'resolved' }).catch(() => {});
              }}
              onOpenAddFacility={() => {
                setAddFacilityDraftLoc(gpsLocation || mapCenter || null);
                setAddFacilityOpen(true);
              }}
              onSelectFacilityOnMap={(f) => {
                setFocusCoords({ lat: f.lat, lng: f.lng, ts: Date.now() });
                setActiveTab('map');
                setSelectedFacility(f);
              }}
            />
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="absolute inset-0 overflow-y-auto nn-scroll">
            <ProfileScreen
              profile={profile}
              onSaveProfile={setProfile}
              submissions={submissions}
              favourites={favourites}
              visited={visited}
              allFacilities={allFacilities}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenContributions={() => setActiveTab('contribute')}
              onOpenFacility={(f) => setSelectedFacility(f)}
            />
          </div>
        )}
      </div>

      {/* Persistent Mobile Bottom Navigation Bar (hidden during active turn-by-turn nav) */}
      {!navigating && (
        <nav
          aria-label="App navigation"
          className="h-14 bg-white border-t border-[#174C38]/12 grid grid-cols-6 items-center z-[560] shrink-0"
        >
          {[
            { id: 'map', label: 'Map', icon: Map },
            { id: 'temp', label: 'Temp', icon: Thermometer },
            { id: 'nature', label: 'Nature', icon: Trees },
            { id: 'hydration', label: 'Hydration', icon: Droplets },
            { id: 'contribute', label: 'Add', icon: PlusCircle },
            { id: 'profile', label: 'Profile', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-full text-[10px] font-semibold transition-colors ${
                  active ? 'text-[#174C38]' : 'text-[#68756C]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.8} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Overlay Screens */}
      {searchOpen && (
        <DestinationSearchScreen
          fromLocation={fromLocation}
          toLocation={destination}
          nearCoords={gpsLocation || mapCenter}
          recentSearches={recentSearches}
          initialField={searchInitialField}
          onClose={() => setSearchOpen(false)}
          onSelectFrom={handleSelectFrom}
          onSelectTo={handleSelectTo}
          onUseGpsForFrom={handleUseGpsForFrom}
          onPickOnMap={(mode) => {
            setSearchOpen(false);
            setPinScreenConfig({
              mode,
              initialCoords: gpsLocation || mapCenter || null,
            });
          }}
        />
      )}

      {compareOpen && destination && (
        <RouteComparisonScreen
          fromLocation={fromLocation || gpsLocation}
          destination={destination}
          routes={routes}
          selectedRole={selectedRole}
          travelMode={settings.travelMode}
          departureTimeIso={departureTimeIso}
          onChangeDepartureTime={(iso) => {
            setDepartureTimeIso(iso);
            if (fromLocation && destination) {
              runRouteAnalysis(fromLocation, destination, settings.travelMode, iso);
            }
          }}
          onChangeTravelMode={(mode) => {
            setSettings({ ...settings, travelMode: mode });
            if (fromLocation && destination) {
              runRouteAnalysis(fromLocation, destination, mode, departureTimeIso);
            }
          }}
          onSelectRole={setSelectedRole}
          onOpenAnalysis={(role) => setAnalysisRole(role)}
          onStartNavigation={(role) => {
            setSelectedRole(role);
            setCompareOpen(false);
            setNavigating(true);
            setActiveTab('map');
          }}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {analysisRole && (
        <RouteAnalysisScreen
          role={analysisRole}
          route={routes[analysisRole]}
          shortestRoute={routes.shortest}
          destination={destination}
          onClose={() => setAnalysisRole(null)}
          onStartNavigation={() => {
            setSelectedRole(analysisRole);
            setAnalysisRole(null);
            setCompareOpen(false);
            setNavigating(true);
            setActiveTab('map');
          }}
        />
      )}

      {selectedFacility && (
        <FacilityDetailsScreen
          facility={selectedFacility}
          distanceMeters={
            fromLocation || gpsLocation
              ? haversineDistance(
                  (fromLocation || gpsLocation).lat,
                  (fromLocation || gpsLocation).lng,
                  selectedFacility.lat,
                  selectedFacility.lng
                )
              : null
          }
          thresholds={settings.thresholds}
          facilityWeather={facilityWeatherById[selectedFacility.id] || null}
          onFacilityWeatherLoaded={handleSingleFacilityWeatherLoaded}
          isFavourite={favourites.includes(selectedFacility.id)}
          isActiveDetour={activeDetour?.id === selectedFacility.id}
          hasActiveRoute={Boolean(destination)}
          isVisited={visited.some((v) => v.id === selectedFacility.id)}
          onClose={() => setSelectedFacility(null)}
          onToggleFavourite={handleToggleFavourite}
          onMarkVisited={handleMarkVisited}
          onTakeDetour={handleTakeDetour}
          onReturnToOriginal={handleReturnToOriginal}
          onQuickStatus={handleQuickStatus}
          onReportIssue={handleReportIssue}
        />
      )}

      {addFacilityOpen && (
        <AddFacilityScreen
          contributorId={profile.contributorId}
          initialLocation={addFacilityDraftLoc}
          onCancel={() => {
            setAddFacilityOpen(false);
            setAddFacilityDraftLoc(null);
          }}
          onRequestPinOnMap={(curr) => {
            setAddFacilityOpen(false);
            setPinScreenConfig({
              mode: 'add_facility',
              initialCoords: curr || gpsLocation || mapCenter || null,
            });
          }}
          onSubmit={handleAddSubmission}
        />
      )}

      {pinScreenConfig && (
        <SelectLocationScreen
          initialCoords={pinScreenConfig.initialCoords}
          title={
            pinScreenConfig.mode === 'add_facility'
              ? 'Pin Facility Location'
              : pinScreenConfig.mode === 'from'
              ? 'Pin Starting Point'
              : 'Pin Destination'
          }
          mapLayerId={settings.mapLayer}
          onCancel={() => {
            if (pinScreenConfig.mode === 'add_facility') setAddFacilityOpen(true);
            setPinScreenConfig(null);
          }}
          onConfirm={(picked) => {
            const mode = pinScreenConfig.mode;
            setPinScreenConfig(null);
            if (mode === 'add_facility') {
              setAddFacilityDraftLoc(picked);
              setAddFacilityOpen(true);
            } else if (mode === 'from') {
              handleSelectFrom(picked);
            } else {
              handleSelectTo(picked);
            }
          }}
        />
      )}

      {settingsOpen && (
        <SettingsScreen
          settings={settings}
          backendStatus={backendStatus}
          onUpdateSettings={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[1800] px-4 py-2 rounded-full bg-[#143D2E] text-white text-xs font-semibold shadow-xl max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
