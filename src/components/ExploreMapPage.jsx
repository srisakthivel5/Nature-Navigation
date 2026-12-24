import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import L from 'leaflet';
import {
  Search,
  LocateFixed,
  Navigation,
  X,
  CornerUpLeft,
  SlidersHorizontal,
  Loader2,
  MapPin,
  Plus,
  Compass,
  Thermometer,
  Footprints,
  Bike,
  Car,
  ChevronUp,
  ChevronDown,
  AlertCircle,
  RefreshCw,
  ArrowUpDown,
  Leaf,
  Zap,
  Info,
} from 'lucide-react';
import {
  searchDestinations,
  fetchRoute,
  fetchRouteAlternatives,
  fetchWeather,
  discoverRouteFacilities,
} from '../services/api';
import { CATEGORIES, QUICK_DESTINATIONS } from '../data/demoData';
import { getCategorySvgString, CategoryIcon } from './CategoryIcon';
import {
  getTempIndicator,
  computeHeatIndexC,
  computeWetBulbC,
  getHeatStressLevel,
  shouldTriggerHeatAlert,
} from '../utils/temperature';
import {
  haversineDistance,
  distanceToPolyline,
  formatDistance,
  formatDuration,
} from '../utils/geo';
import { FacilityDrawer } from './FacilityDrawer';
import { HeatAlertBanner } from './HeatAlertBanner';
import { TempBadge } from './TempBadge';

const COOLING_FILTERS = [
  { id: 'all', label: 'All Points' },
  { id: 'water', label: 'Free Water' },
  { id: 'shade', label: 'Shade & Parks' },
  { id: 'ac_shelter', label: 'AC Shelters' },
  { id: 'vendor', label: 'Juice & Coconut' },
  { id: 'health', label: 'PHC / ORS' },
];

// Strict geometric divergence check so two routes genuinely take different roads
// (rejects near-identical highway lane swaps like 5162m vs 5173m!)
function measureRouteDivergence(routeA, routeB) {
  if (!routeA?.coordinates?.length || !routeB?.coordinates?.length) {
    return { avgSep: 0, maxSep: 0, isDistinct: false };
  }
  const coordsB = routeB.coordinates;
  const sampleCount = Math.min(20, coordsB.length);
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
  return {
    avgSep,
    maxSep,
    isDistinct: avgSep >= 220 && maxSep >= 420,
  };
}

function areRoutesDistinct(a, b) {
  return measureRouteDivergence(a, b).isDistinct;
}

// Generate perpendicular East/West lateral waypoints off the route midpoint as fallback
function buildLateralWaypoints(origin, dest, offsetMeters = 1200) {
  const midLat = (origin.lat + dest.lat) / 2;
  const midLng = (origin.lng + dest.lng) / 2;
  const cosLat = Math.cos((midLat * Math.PI) / 180);
  const dx = (dest.lng - origin.lng) * cosLat;
  const dy = dest.lat - origin.lat;
  const len = Math.hypot(dx, dy) || 1;
  // Unit perpendicular vector in degree space
  const nx = -dy / len;
  const ny = dx / len;
  const degLat = offsetMeters / 111000;
  const degLng = offsetMeters / (111000 * cosLat);

  return [
    {
      name: 'Shaded Side-Road Corridor A',
      lat: midLat + ny * degLat,
      lng: midLng + nx * degLng,
      synthetic: true,
    },
    {
      name: 'Shaded Side-Road Corridor B',
      lat: midLat - ny * degLat,
      lng: midLng - nx * degLng,
      synthetic: true,
    },
  ];
}

// Compute a realistic route midpoint for outdoor temperature lookup
function getRouteMidpoint(route) {
  if (!route?.coordinates?.length) return null;
  const mid = route.coordinates[Math.floor(route.coordinates.length / 2)];
  return mid ? { lat: mid[0], lng: mid[1] } : null;
}

function evaluateRouteEnvironment(route, facilities, sampledWeather = null) {
  if (!route?.coordinates?.length) {
    return {
      shadeScore: 0,
      coolingCount: 0,
      waterCount: 0,
      sampledTemp: null,
      tempAvailable: false,
      envScore: 0,
    };
  }
  let shadeWeight = 0;
  let coolingCount = 0;
  let waterCount = 0;

  for (const f of facilities) {
    const d = distanceToPolyline(f.lat, f.lng, route.coordinates);
    if (d <= 380) {
      coolingCount += 1;
      if (['park', 'garden', 'lakeside', 'walking_path'].includes(f.category)) shadeWeight += 4;
      else if (f.category === 'ac_shelter') shadeWeight += 3.5;
      else if (f.category === 'shaded_rest') shadeWeight += 2.5;
      else if (['drinking_water', 'ro_refill', 'health_ors'].includes(f.category)) {
        shadeWeight += 1.8;
        waterCount += 1;
      } else {
        shadeWeight += 1.2;
        waterCount += 1;
      }
    }
  }

  const km = Math.max(0.4, (route.distance || 1000) / 1000);
  const shadeScore = Math.min(95, Math.round((shadeWeight / km) * 14));
  const sampledTemp =
    sampledWeather?.temperature != null && Number.isFinite(Number(sampledWeather.temperature))
      ? Number(sampledWeather.temperature)
      : null;
  const tempAvailable = sampledTemp != null;

  // Higher envScore = cooler / more shaded surroundings
  // Prioritize verified lower outdoor temperature when available, plus mapped shade/water proximity
  const tempBonus = tempAvailable ? (45 - sampledTemp) * 3 : 0;
  const envScore = tempBonus + shadeWeight * 1.4;

  return { shadeScore, coolingCount, waterCount, sampledTemp, tempAvailable, envScore };
}

export function ExploreMapPage({
  userLocation,
  locationStatus,
  onRequestLocation,
  allFacilities,
  onMergeOsmFacilities,
  weather,
  onUpdateWeather,
  settings,
  onUpdateSettings,
  favourites,
  discoveredIds,
  onToggleFavourite,
  onMarkDiscovered,
  onOpenAddModal,
  onOpenUpdateModal,
  onQuickStatus,
  preselectedFacilityId,
  onClearPreselected,
  pickMode,
  onCancelPickMode,
  onPickedCoords,
  heatAlertDismissed,
  onDismissHeatAlert,
  // Lifted shared route state synced with Nature & Hydration pages
  fromLocation,
  onChangeFromLocation,
  originalDestination,
  onChangeDestination,
  shortestRoute,
  onChangeShortestRoute,
  coolestRoute,
  onChangeCoolestRoute,
  selectedRouteType,
  onChangeSelectedRouteType,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routesLayerRef = useRef(null);
  const fromMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const allFacilitiesRef = useRef(allFacilities);
  useEffect(() => {
    allFacilitiesRef.current = allFacilities;
  }, [allFacilities]);

  // Search fields
  const [fromQuery, setFromQuery] = useState(fromLocation?.name || 'My Current Location');
  const [toQuery, setToQuery] = useState(originalDestination?.name || '');
  const [activeField, setActiveField] = useState(null); // 'from' | 'to' | null
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Keep input text aligned when navigating back from another page
  useEffect(() => {
    setFromQuery(fromLocation?.name || 'My Current Location');
  }, [fromLocation?.name]);
  useEffect(() => {
    setToQuery(originalDestination?.name || '');
  }, [originalDestination?.name]);

  // Optional detour state (separate from original destination!)
  const [detourDestination, setDetourDestination] = useState(null);
  const [detourRoute, setDetourRoute] = useState(null);
  const [returnRoute, setReturnRoute] = useState(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [routeNote, setRouteNote] = useState('');
  const [travelMode, setTravelMode] = useState(settings.travelMode || 'foot');

  // Panels
  const [activeFilter, setActiveFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [showTempLegend, setShowTempLegend] = useState(false);
  const [tempPreview, setTempPreview] = useState(null); // null = live Open-Meteo, number = preview °C for place markers & badges
  const [selectedFacilityId, setSelectedFacilityId] = useState(null);
  const [showNearbyDrawer, setShowNearbyDrawer] = useState(Boolean(originalDestination));
  const [dismissedIds, setDismissedIds] = useState([]);
  const [osmLoading, setOsmLoading] = useState(false);
  const [osmStatusMsg, setOsmStatusMsg] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(false);

  // Effective weather (live Open-Meteo or user-selected temperature preview — affects ONLY place markers & badges)
  const effectiveWeather = useMemo(() => {
    if (tempPreview == null) return weather;
    return {
      ...(weather || {}),
      temperature: tempPreview,
      feelsLike: tempPreview + 1.5,
      isPreview: true,
    };
  }, [weather, tempPreview]);

  // Compute localized temperature indicators (NEVER applied to map base or page chrome)
  const heatIndexC = useMemo(
    () => computeHeatIndexC(effectiveWeather?.temperature, effectiveWeather?.humidity),
    [effectiveWeather]
  );
  const wetBulbC = useMemo(
    () => computeWetBulbC(effectiveWeather?.temperature, effectiveWeather?.humidity),
    [effectiveWeather]
  );
  const heatStress = useMemo(
    () => getHeatStressLevel(heatIndexC, wetBulbC),
    [heatIndexC, wetBulbC]
  );
  const currentTempIndicator = useMemo(
    () => getTempIndicator(effectiveWeather?.temperature, settings.thresholds),
    [effectiveWeather?.temperature, settings.thresholds]
  );

  // Check if Coolest Path is genuinely distinct from Shortest Path
  const hasDistinctCoolest = useMemo(
    () => Boolean(coolestRoute && shortestRoute && areRoutesDistinct(shortestRoute, coolestRoute)),
    [shortestRoute, coolestRoute]
  );

  // Currently selected primary route (never accidentally falls back to wrong geometry)
  const activeRoute = useMemo(() => {
    if (selectedRouteType === 'coolest' && hasDistinctCoolest) return coolestRoute;
    return shortestRoute || coolestRoute || null;
  }, [selectedRouteType, hasDistinctCoolest, coolestRoute, shortestRoute]);

  const selectedFacility = useMemo(
    () => allFacilities.find((f) => f.id === selectedFacilityId) || null,
    [allFacilities, selectedFacilityId]
  );

  const filteredFacilities = useMemo(() => {
    return allFacilities.filter((f) => {
      if (activeFilter === 'all') return true;
      const cat = CATEGORIES[f.category];
      return cat ? cat.coolingGroup === activeFilter : false;
    });
  }, [allFacilities, activeFilter]);

  // Discoveries dynamically scoped to the currently SELECTED route (Shortest OR Coolest)
  const routeNearbyFacilities = useMemo(() => {
    if (!originalDestination && !showNearbyDrawer) return [];
    const radius = Math.max(settings.routeRadiusMeters || 1200, 1000);
    const coords = activeRoute?.coordinates || null;

    return filteredFacilities
      .filter((f) => !dismissedIds.includes(f.id))
      .map((f) => {
        const distFromStart = haversineDistance(fromLocation.lat, fromLocation.lng, f.lat, f.lng);
        const distFromDest = originalDestination
          ? haversineDistance(originalDestination.lat, originalDestination.lng, f.lat, f.lng)
          : Infinity;
        const distFromRoute = coords ? distanceToPolyline(f.lat, f.lng, coords) : distFromStart;
        return { ...f, distFromStart, distFromDest, distFromRoute };
      })
      .filter((f) =>
        coords ? f.distFromRoute <= radius || f.distFromDest <= 1400 : f.distFromStart <= 2400
      )
      .sort((a, b) => a.distFromRoute - b.distFromRoute)
      .slice(0, 40);
  }, [
    originalDestination,
    activeRoute,
    showNearbyDrawer,
    filteredFacilities,
    fromLocation,
    settings.routeRadiusMeters,
    dismissedIds,
  ]);

  // Initialize Leaflet map ONCE with completely untouched OpenStreetMap styling
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [
        originalDestination ? (fromLocation.lat + originalDestination.lat) / 2 : userLocation.lat,
        originalDestination ? (fromLocation.lng + originalDestination.lng) / 2 : userLocation.lng,
      ],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    routesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    if (activeRoute?.coordinates?.length > 1) {
      map.fitBounds(L.latLngBounds(activeRoute.coordinates), { padding: [80, 80], maxZoom: 16 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pick-on-map mode cursor & click listener
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e) => {
      if (pickMode) {
        onPickedCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    };

    map.on('click', handleClick);
    map.getContainer().style.cursor = pickMode ? 'crosshair' : '';

    return () => {
      map.off('click', handleClick);
      if (map.getContainer()) map.getContainer().style.cursor = '';
    };
  }, [pickMode, onPickedCoords]);

  // User GPS marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const icon = L.divIcon({
      className: 'nn-marker-wrap',
      html: `<div class="nn-user-pulse"><div class="nn-user-core"></div></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
    } else {
      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
        icon,
        zIndexOffset: 880,
      })
        .bindTooltip('Your GPS location', { direction: 'top', offset: [0, -10] })
        .addTo(map);
    }
  }, [userLocation]);

  // Fly to preselected facility from Nature / Hydration / Passport / Community
  useEffect(() => {
    if (!preselectedFacilityId || !mapRef.current) return;
    const fac = allFacilities.find((f) => f.id === preselectedFacilityId);
    if (fac) {
      setSelectedFacilityId(fac.id);
      mapRef.current.flyTo([fac.lat, fac.lng], 16, { duration: 0.65 });
      onClearPreselected();
    }
  }, [preselectedFacilityId, allFacilities, onClearPreselected]);

  // Render facility markers with LOCALIZED temperature badges only
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    filteredFacilities.forEach((f) => {
      const cat = CATEGORIES[f.category] || { color: '#174C38' };
      const isSelected = f.id === selectedFacilityId;
      const isDetour = detourDestination?.id === f.id;
      const tempVal =
        effectiveWeather?.temperature != null
          ? Number(effectiveWeather.temperature) + (f.demoTempOffset || 0)
          : null;
      const tempInfo = getTempIndicator(tempVal, settings.thresholds);

      // Place marker color dynamically follows temperature when available
      const hasTemp = tempVal != null;
      const markerAccent = isDetour ? '#399BC5' : hasTemp ? tempInfo.bg : cat.color;
      const markerBg = isDetour ? '#E3F2F8' : hasTemp ? tempInfo.softBg : '#ffffff';
      const ringStyle = isSelected
        ? 'box-shadow:0 0 0 3px #103B2D, 0 6px 16px rgba(16,59,45,0.34);'
        : '';

      const svg = getCategorySvgString(f.category, markerAccent);
      const tempPillHtml =
        tempVal != null
          ? `<span class="nn-temp-pill" style="background:${tempInfo.bg}">${Math.round(tempVal)}°</span>`
          : '';
      const crowdDot =
        f.liveWaterStatus === 'dry' || f.reportedClosed
          ? `<span style="position:absolute;bottom:-2px;left:-2px;width:10px;height:10px;border-radius:9999px;background:#C03B34;border:1.5px solid #fff;"></span>`
          : f.liveWaterStatus === 'available' || f.liveOpenStatus === 'open'
          ? `<span style="position:absolute;bottom:-2px;left:-2px;width:10px;height:10px;border-radius:9999px;background:#2E8B57;border:1.5px solid #fff;"></span>`
          : '';

      const icon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `
          <div class="nn-pin ${isSelected || isDetour ? 'is-selected' : ''}" style="border-color:${markerAccent};background-color:${markerBg};color:${markerAccent};${ringStyle}">
            ${svg}
            ${tempPillHtml}
            ${crowdDot}
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      const marker = L.marker([f.lat, f.lng], {
        icon,
        zIndexOffset: isSelected ? 800 : isDetour ? 750 : 400,
      });

      marker.on('click', () => {
        setSelectedFacilityId(f.id);
        mapRef.current?.panTo([f.lat, f.lng], { animate: true, duration: 0.4 });
      });

      marker.bindTooltip(
        `${f.name}${tempVal != null ? ` · ${Math.round(tempVal)}°C (${tempInfo.label})` : ''}`,
        { direction: 'top', offset: [0, -18] }
      );

      marker.addTo(layer);
    });
  }, [filteredFacilities, selectedFacilityId, detourDestination, effectiveWeather, settings.thresholds]);

  // Draw Shortest Path, Coolest Path, Optional Detour, and From/To pins cleanly on every switch!
  useEffect(() => {
    const map = mapRef.current;
    const layer = routesLayerRef.current;
    if (!map || !layer) return;

    // Always clear previous route layers completely so old selections never linger
    layer.clearLayers();
    if (fromMarkerRef.current) {
      fromMarkerRef.current.remove();
      fromMarkerRef.current = null;
    }
    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }

    // 1. Draw the UNSELECTED alternative clearly dashed in its own distinct color
    if (hasDistinctCoolest) {
      const inactiveRoute = selectedRouteType === 'coolest' ? shortestRoute : coolestRoute;
      const inactiveLabel =
        selectedRouteType === 'coolest'
          ? `Shortest Path (${formatDistance(shortestRoute.distance)}) — click to switch`
          : `Coolest Path (${formatDistance(coolestRoute.distance)}) — click to switch`;
      const targetType = selectedRouteType === 'coolest' ? 'shortest' : 'coolest';
      const inactiveColor = selectedRouteType === 'coolest' ? '#9C4D19' : '#174C38';

      const altLine = L.polyline(inactiveRoute.coordinates, {
        color: inactiveColor,
        weight: 5,
        opacity: 0.72,
        dashArray: '8 10',
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(layer);

      altLine.bindTooltip(inactiveLabel, { sticky: true });
      altLine.on('click', () => onChangeSelectedRouteType(targetType));
    }

    // 2. Draw the SELECTED active route prominently solid on top with contrasting halo
    if (activeRoute?.coordinates?.length) {
      const isCoolestSelected = selectedRouteType === 'coolest' && hasDistinctCoolest;
      const primaryColor = isCoolestSelected ? '#174C38' : '#9C4D19';
      const casingColor = '#FFFFFF';

      L.polyline(activeRoute.coordinates, {
        color: casingColor,
        weight: detourDestination ? 8 : 11,
        opacity: detourDestination ? 0.55 : 0.92,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);

      L.polyline(activeRoute.coordinates, {
        color: primaryColor,
        weight: detourDestination ? 4 : 6,
        opacity: detourDestination ? 0.6 : 0.98,
        lineJoin: 'round',
        lineCap: 'round',
      })
        .bindTooltip(
          isCoolestSelected
            ? `Active: Coolest Path (${formatDistance(activeRoute.distance)})`
            : `Active: Shortest Path (${formatDistance(activeRoute.distance)})`,
          { sticky: true }
        )
        .addTo(layer);
    }

    // 3. Optional Detour Leg (distinct Water Blue)
    if (detourRoute?.coordinates?.length) {
      L.polyline(detourRoute.coordinates, {
        color: '#399BC5',
        weight: 5,
        opacity: 0.96,
        lineJoin: 'round',
        dashArray: '2 8',
      }).addTo(layer);
    }

    // 4. Return Leg back to Original Destination
    if (returnRoute?.coordinates?.length) {
      L.polyline(returnRoute.coordinates, {
        color: '#103B2D',
        weight: 4,
        opacity: 0.88,
        dashArray: '8 8',
      }).addTo(layer);
    }

    // From Pin
    if (originalDestination && fromLocation) {
      const startIcon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="padding:2px 7px;border-radius:5px;background:#2B87B3;color:#FFFFFF;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.25);margin-bottom:2px;">
              From
            </div>
            <div style="width:14px;height:14px;border-radius:9999px;background:#399BC5;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
          </div>
        `,
        iconSize: [56, 36],
        iconAnchor: [28, 30],
      });
      fromMarkerRef.current = L.marker([fromLocation.lat, fromLocation.lng], {
        icon: startIcon,
        zIndexOffset: 940,
      })
        .bindTooltip(`Start: ${fromLocation.name}`)
        .addTo(map);
    }

    // To Pin
    if (originalDestination) {
      const destIcon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `
          <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
            <div style="padding:2px 8px;border-radius:5px;background:#103B2D;color:#FFFFFF;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);margin-bottom:2px;">
              To
            </div>
            <div style="width:16px;height:16px;border-radius:9999px;background:#174C38;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>
          </div>
        `,
        iconSize: [56, 38],
        iconAnchor: [28, 32],
      });
      destMarkerRef.current = L.marker(
        [originalDestination.lat, originalDestination.lng],
        { icon: destIcon, zIndexOffset: 950 }
      )
        .bindTooltip(`Destination: ${originalDestination.name}`)
        .addTo(map);
    }
  }, [
    shortestRoute,
    coolestRoute,
    hasDistinctCoolest,
    selectedRouteType,
    activeRoute,
    detourRoute,
    returnRoute,
    originalDestination,
    fromLocation,
    detourDestination,
    onChangeSelectedRouteType,
  ]);

  // Discover real cooling points across FULL route bounding box
  const loadLiveCorridorData = useCallback(
    async (coordsOrCenter, padDeg = 0.014) => {
      setOsmLoading(true);
      setOsmStatusMsg('Finding nearby water, shade, parks and local juice stalls...');
      try {
        const result = await discoverRouteFacilities(coordsOrCenter, padDeg);
        if (result.items.length > 0) {
          onMergeOsmFacilities(result.items);
          const waterCnt = result.items.filter((i) => i.group === 'hydration').length;
          const natureCnt = result.items.filter((i) => i.group === 'nature').length;
          setOsmStatusMsg(
            `Found ${result.items.length} route spots (${waterCnt} hydration · ${natureCnt} nature/AC).`
          );
          return result.items;
        }
        setOsmStatusMsg('No extra mapped places found along this route.');
        return [];
      } catch {
        setOsmStatusMsg('OpenStreetMap lookup busy — showing saved points.');
        return [];
      } finally {
        setOsmLoading(false);
      }
    },
    [onMergeOsmFacilities]
  );

  // Debounced Nominatim search
  useEffect(() => {
    if (!activeField) return;
    const raw = activeField === 'from' ? fromQuery : toQuery;
    const trimmed = raw.trim();
    if (trimmed.length < 2 || (activeField === 'from' && trimmed === 'My Current Location')) {
      setSearchResults([]);
      setSearchError('');
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError('');
      try {
        const results = await searchDestinations(trimmed, fromLocation);
        setSearchResults(results);
      } catch {
        setSearchError('Geocoding unavailable. Try again or pick a quick place.');
      } finally {
        setIsSearching(false);
      }
    }, 380);
    return () => clearTimeout(timer);
  }, [fromQuery, toQuery, activeField, fromLocation]);

  // Reliable Shortest Path & Coolest Path calculation
  const calculateRoutes = useCallback(
    async (origin, dest, mode = travelMode) => {
      setDetourDestination(null);
      setDetourRoute(null);
      setReturnRoute(null);
      setDismissedIds([]);
      setShowNearbyDrawer(true);
      setRouteError('');
      setRouteNote('');
      setIsRouting(true);

      let candidates = [];
      try {
        candidates = await fetchRouteAlternatives([origin, dest], mode);
      } catch (err) {
        setRouteError(err.message || 'OSRM routing unavailable — showing direct line preview.');
        const direct = {
          id: 'shortest',
          coordinates: [
            [origin.lat, origin.lng],
            [dest.lat, dest.lng],
          ],
          distance: haversineDistance(origin.lat, origin.lng, dest.lat, dest.lng),
          duration: null,
          isFallback: true,
          isDistinct: false,
          shadeScore: 0,
          coolingCount: 0,
          tempAvailable: false,
          sampledTemp: null,
        };
        onChangeShortestRoute(direct);
        onChangeCoolestRoute(null);
        onChangeSelectedRouteType('shortest');
        setRouteNote('Routing & live weather unavailable — showing direct fallback.');
        setIsRouting(false);
        mapRef.current?.fitBounds(L.latLngBounds(direct.coordinates), { padding: [70, 70] });
        return;
      }

      // Strictly pick minimum-distance route as Shortest Path
      const shortestBase = candidates.slice().sort((a, b) => a.distance - b.distance)[0];

      // Fit map immediately to baseline route
      if (mapRef.current && shortestBase.coordinates.length > 1) {
        mapRef.current.fitBounds(L.latLngBounds(shortestBase.coordinates), {
          padding: [80, 80],
          maxZoom: 16,
        });
      }

      // Fetch real corridor POIs & midpoint weather in parallel
      const midPoint = getRouteMidpoint(shortestBase) || {
        lat: (origin.lat + dest.lat) / 2,
        lng: (origin.lng + dest.lng) / 2,
      };
      const [discoveredNow, baseWeatherRes] = await Promise.all([
        loadLiveCorridorData(shortestBase.coordinates, 0.018),
        fetchWeather(midPoint.lat, midPoint.lng)
          .then((w) => {
            onUpdateWeather(w);
            return w;
          })
          .catch(() => null),
      ]);

      const pool = [...allFacilitiesRef.current, ...discoveredNow];

      // Collect genuinely distinct candidate alternatives
      // (strictly reject near-identical OSRM lane swaps like 5162m vs 5173m!)
      const distinctPool = [shortestBase];
      for (const c of candidates) {
        if (areRoutesDistinct(c, shortestBase)) {
          distinctPool.push(c);
        }
      }

      // Actively build real separate cooling corridors via outdoor parks/lakes/gardens
      // well off the shortest highway (>= 450m lateral separation!)
      if (distinctPool.length === 1) {
        const natureCandidates = pool
          .filter((f) => ['lakeside', 'park', 'garden', 'walking_path'].includes(f.category))
          .map((f) => ({
            f,
            dRoute: distanceToPolyline(f.lat, f.lng, shortestBase.coordinates),
            dOrigin: haversineDistance(origin.lat, origin.lng, f.lat, f.lng),
            dDest: haversineDistance(dest.lat, dest.lng, f.lat, f.lng),
          }))
          .filter(
            (x) =>
              x.dRoute >= 450 &&
              x.dRoute <= 2800 &&
              x.dOrigin > 250 &&
              x.dDest > 250 &&
              x.dOrigin + x.dDest < shortestBase.distance * 1.9
          )
          .sort((a, b) => {
            // Prefer lakeside & parks positioned around 700–1600m laterally off the busy highway
            const scoreA = (a.f.category === 'lakeside' ? 300 : 0) - Math.abs(a.dRoute - 1100);
            const scoreB = (b.f.category === 'lakeside' ? 300 : 0) - Math.abs(b.dRoute - 1100);
            return scoreB - scoreA;
          });

        const waypointQueue = natureCandidates.slice(0, 3).map((x) => x.f);
        // Also try perpendicular West & East side-road corridors if fewer than 2 real green waypoints found
        if (waypointQueue.length < 2) {
          const offset = Math.max(850, Math.min(1800, shortestBase.distance * 0.28));
          waypointQueue.push(...buildLateralWaypoints(origin, dest, offset));
        }

        const altResults = await Promise.allSettled(
          waypointQueue.slice(0, 4).map(async (wp) => {
            const alt = await fetchRoute([origin, wp, dest], mode);
            const div = measureRouteDivergence(shortestBase, alt);
            if (!div.isDistinct) return null;
            if (alt.distance > shortestBase.distance * 1.95) return null;
            return {
              ...alt,
              viaName: wp.synthetic ? wp.name : wp.name,
              avgSepMeters: Math.round(div.avgSep),
            };
          })
        );

        for (const res of altResults) {
          if (res.status === 'fulfilled' && res.value) {
            distinctPool.push(res.value);
          }
        }
      }

      // Sample real Open-Meteo temperature for each distinct candidate route midpoint
      const evaluated = await Promise.all(
        distinctPool.map(async (r, idx) => {
          let w = idx === 0 ? baseWeatherRes : null;
          if (!w) {
            const mp = getRouteMidpoint(r);
            if (mp) {
              w = await fetchWeather(mp.lat, mp.lng).catch(() => null);
            }
          }
          const metrics = evaluateRouteEnvironment(r, pool, w);
          return { ...r, ...metrics };
        })
      );

      const finalShortest = {
        ...evaluated.slice().sort((a, b) => a.distance - b.distance)[0],
        id: 'shortest',
        isDistinct: true,
      };

      const alternativesOnly = evaluated.filter((r) => areRoutesDistinct(r, finalShortest));
      onChangeShortestRoute(finalShortest);

      if (alternativesOnly.length === 0) {
        onChangeCoolestRoute({
          ...finalShortest,
          id: 'coolest',
          isDistinct: false,
        });
        onChangeSelectedRouteType('shortest');
        setRouteNote(
          finalShortest.tempAvailable
            ? 'No separate shaded alternate route was found for this corridor. Displaying the Shortest Path.'
            : 'Temperature data unavailable and no alternate shaded path found. Displaying the Shortest Path.'
        );
      } else {
        // Choose the coolest/most shaded distinct alternative genuinely backed by weather and/or cooling proximity
        const bestAlt = alternativesOnly
          .slice()
          .sort((a, b) => b.envScore - a.envScore || a.distance - b.distance)[0];

        const hasTemp = finalShortest.tempAvailable || bestAlt.tempAvailable;
        const coolestObj = {
          ...bestAlt,
          id: 'coolest',
          isDistinct: true,
          tempBasis: hasTemp ? 'weather-and-shade' : 'shade-only',
        };
        onChangeCoolestRoute(coolestObj);
        onChangeSelectedRouteType('shortest');

        // Fit map to show BOTH distinct corridors clearly side by side!
        if (mapRef.current) {
          const allPts = [...finalShortest.coordinates, ...coolestObj.coordinates];
          mapRef.current.fitBounds(L.latLngBounds(allPts), { padding: [80, 80], maxZoom: 15 });
        }

        if (!hasTemp) {
          setRouteNote(
            'Live temperature unavailable — Coolest Path option ranks by mapped shade & water proximity only.'
          );
        } else if (
          coolestObj.sampledTemp != null &&
          finalShortest.sampledTemp != null &&
          coolestObj.sampledTemp < finalShortest.sampledTemp
        ) {
          setRouteNote(
            `Coolest Path passes through slightly cooler surroundings (${Math.round(coolestObj.sampledTemp)}°C vs ${Math.round(finalShortest.sampledTemp)}°C est.).`
          );
        } else {
          setRouteNote(
            coolestObj.viaName
              ? `Coolest Path routes near ${coolestObj.viaName} for extra shade and hydration stops.`
              : 'Both routes have similar outdoor air temperature; Coolest Path maximizes nearby shade & water stops.'
          );
        }
      }

      setIsRouting(false);
    },
    [
      travelMode,
      loadLiveCorridorData,
      onUpdateWeather,
      onChangeShortestRoute,
      onChangeCoolestRoute,
      onChangeSelectedRouteType,
    ]
  );

  // Switch cleanly between Shortest Path and Coolest Path
  const handleSelectRouteOption = (type) => {
    if (type === 'coolest' && !hasDistinctCoolest) return;
    onChangeSelectedRouteType(type);
    const chosen = type === 'coolest' ? coolestRoute : shortestRoute;
    if (mapRef.current && chosen?.coordinates?.length > 1) {
      mapRef.current.fitBounds(L.latLngBounds(chosen.coordinates), {
        padding: [80, 80],
        maxZoom: 16,
      });
    }
  };

  // Select place for From or To
  const handleSelectPlace = (place) => {
    setActiveField(null);
    setSearchResults([]);
    if (activeField === 'from') {
      const origin = { name: place.name, lat: place.lat, lng: place.lng, isCurrent: false };
      onChangeFromLocation(origin);
      setFromQuery(place.name);
      mapRef.current?.flyTo([place.lat, place.lng], 14, { duration: 0.6 });
      if (originalDestination) {
        calculateRoutes(origin, originalDestination, travelMode);
      }
    } else {
      setToQuery(place.name);
      onChangeDestination(place);
      calculateRoutes(fromLocation, place, travelMode);
    }
  };

  const handleSwapEndpoints = () => {
    if (!originalDestination) return;
    const prevFrom = { ...fromLocation, isCurrent: false };
    const prevTo = { ...originalDestination, isCurrent: false };
    onChangeFromLocation(prevTo);
    setFromQuery(prevTo.name);
    onChangeDestination(prevFrom);
    setToQuery(prevFrom.name);
    calculateRoutes(prevTo, prevFrom, travelMode);
  };

  const handleUseCurrentAsFrom = () => {
    onRequestLocation();
    const cur = {
      name: 'My Current Location',
      lat: userLocation.lat,
      lng: userLocation.lng,
      isCurrent: true,
    };
    onChangeFromLocation(cur);
    setFromQuery('My Current Location');
    setActiveField(null);
    if (originalDestination) {
      calculateRoutes(cur, originalDestination, travelMode);
    }
  };

  const handleLoadCoimbatoreRoute = () => {
    const kct = {
      name: 'Kumaraguru College of Technology',
      lat: 11.0778,
      lng: 76.9897,
      isCurrent: false,
    };
    const dest = {
      name: 'Sivanandhapuram, Coimbatore',
      lat: 11.0537,
      lng: 76.9937,
      displayName: 'Sivanandhapuram, Sathyamangalam Road, Coimbatore',
    };
    onChangeFromLocation(kct);
    setFromQuery(kct.name);
    onChangeDestination(dest);
    setToQuery(dest.name);
    setActiveField(null);
    calculateRoutes(kct, dest, travelMode);
  };

  const handleChangeTravelMode = (newMode) => {
    setTravelMode(newMode);
    onUpdateSettings({ ...settings, travelMode: newMode });
    if (originalDestination) {
      calculateRoutes(fromLocation, originalDestination, newMode);
    }
  };

  const handleTakeDetour = async (facility) => {
    if (!originalDestination) {
      setToQuery(facility.name);
      onChangeDestination({
        name: facility.name,
        lat: facility.lat,
        lng: facility.lng,
      });
      calculateRoutes(fromLocation, facility, travelMode);
      return;
    }

    setDetourDestination(facility);
    setRouteError('');
    setIsRouting(true);
    try {
      const [legToDetour, legBack] = await Promise.all([
        fetchRoute([fromLocation, facility], travelMode),
        fetchRoute([facility, originalDestination], travelMode),
      ]);
      setDetourRoute(legToDetour);
      setReturnRoute(legBack);
      if (mapRef.current) {
        mapRef.current.fitBounds(
          L.latLngBounds([...legToDetour.coordinates, ...legBack.coordinates]),
          { padding: [75, 75], maxZoom: 16 }
        );
      }
    } catch {
      setRouteError('Could not calculate detour via OSRM — showing direct preview.');
      setDetourRoute({
        coordinates: [
          [fromLocation.lat, fromLocation.lng],
          [facility.lat, facility.lng],
        ],
        distance: haversineDistance(fromLocation.lat, fromLocation.lng, facility.lat, facility.lng),
      });
      setReturnRoute({
        coordinates: [
          [facility.lat, facility.lng],
          [originalDestination.lat, originalDestination.lng],
        ],
        distance: haversineDistance(
          facility.lat,
          facility.lng,
          originalDestination.lat,
          originalDestination.lng
        ),
      });
    } finally {
      setIsRouting(false);
    }
  };

  const handleReturnToOriginal = () => {
    setDetourDestination(null);
    setDetourRoute(null);
    setReturnRoute(null);
    if (mapRef.current && activeRoute?.coordinates?.length) {
      mapRef.current.fitBounds(L.latLngBounds(activeRoute.coordinates), {
        padding: [75, 75],
        maxZoom: 16,
      });
    }
  };

  const handleClearNavigation = () => {
    onChangeDestination(null);
    onChangeShortestRoute(null);
    onChangeCoolestRoute(null);
    onChangeSelectedRouteType('shortest');
    setDetourDestination(null);
    setDetourRoute(null);
    setReturnRoute(null);
    setShowNearbyDrawer(false);
    setToQuery('');
    setRouteError('');
    setRouteNote('');
    setOsmStatusMsg('');
  };

  const showAlert =
    settings.alertsEnabled &&
    !heatAlertDismissed &&
    (heatStress.key === 'orange' ||
      heatStress.key === 'red' ||
      shouldTriggerHeatAlert(effectiveWeather, settings.thresholds));

  return (
    <div className="relative h-[calc(100vh-4rem)] w-full overflow-hidden bg-[#eaeae4]">
      {/* Untouched Natural OpenStreetMap Canvas */}
      <div ref={mapElRef} className="absolute inset-0 w-full h-full" />

      {/* Pick-on-map Banner */}
      {pickMode && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[650] bg-[#103B2D] text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-3 text-sm font-medium">
          <MapPin className="w-4 h-4 text-[#79A96B]" />
          <span>Click anywhere on the map to place your location</span>
          <button
            onClick={onCancelPickMode}
            className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold"
          >
            Cancel
          </button>
        </div>
      )}

      {/* TOP LEFT: FROM / TO Route Planner & Route Selector */}
      <div className="absolute top-3.5 left-3.5 right-3.5 sm:right-auto sm:w-[400px] z-[500] space-y-2.5 pointer-events-none">
        <div className="pointer-events-auto bg-[#FFFFFF] rounded-xl border border-[#174C38]/16 shadow-lg overflow-hidden">
          <div className="p-2.5 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex-1 space-y-1.5">
                {/* FROM */}
                <div
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
                    activeField === 'from'
                      ? 'border-[#399BC5] bg-[#E3F2F8]/35'
                      : 'border-[#174C38]/14 bg-[#F7F6EF]/70'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#399BC5] shrink-0" />
                  <input
                    type="text"
                    value={fromQuery}
                    onFocus={() => setActiveField('from')}
                    onChange={(e) => {
                      setFromQuery(e.target.value);
                      setActiveField('from');
                    }}
                    placeholder="From: starting point"
                    className="flex-1 text-xs font-medium text-[#202B25] placeholder-[#68756C] bg-transparent focus:outline-none min-w-0"
                    aria-label="From location"
                  />
                  <button
                    type="button"
                    onClick={handleUseCurrentAsFrom}
                    title="Use current GPS location"
                    className="p-1 text-[#2B87B3] hover:bg-white rounded"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* TO */}
                <div
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
                    activeField === 'to'
                      ? 'border-[#174C38] bg-[#DCE8D8]/30'
                      : 'border-[#174C38]/14 bg-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 text-[#174C38] shrink-0" />
                  <input
                    type="text"
                    value={toQuery}
                    onFocus={() => setActiveField('to')}
                    onChange={(e) => {
                      setToQuery(e.target.value);
                      setActiveField('to');
                    }}
                    placeholder="To: destination (e.g., Sivanandhapuram)"
                    className="flex-1 text-xs font-medium text-[#202B25] placeholder-[#68756C] bg-transparent focus:outline-none min-w-0"
                    aria-label="To destination"
                  />
                  {isSearching && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#174C38]" />}
                  {toQuery && !isSearching && (
                    <button
                      type="button"
                      onClick={handleClearNavigation}
                      aria-label="Clear destination"
                      className="p-0.5 text-[#68756C] hover:text-[#202B25]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSwapEndpoints}
                  title="Swap From and To"
                  aria-label="Swap From and To"
                  className="w-8 h-8 rounded-lg border border-[#174C38]/14 hover:bg-[#DCE8D8]/60 text-[#174C38] flex items-center justify-center transition-colors"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowFilters((s) => !s)}
                  title="Filter map markers"
                  aria-label="Toggle category filters"
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                    showFilters || activeFilter !== 'all'
                      ? 'bg-[#DCE8D8] border-[#174C38]/35 text-[#174C38]'
                      : 'border-[#174C38]/14 text-[#68756C] hover:bg-[#F7F6EF]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Search Suggestions Dropdown */}
          {activeField && (
            <div className="border-t border-[#174C38]/10 max-h-64 overflow-y-auto nn-scroll">
              {searchError && (
                <div className="px-3.5 py-2 text-xs text-[#84201B] bg-[#F9E5E4]/60 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{searchError}</span>
                </div>
              )}

              {(activeField === 'from' ? fromQuery : toQuery).trim().length < 2 ||
              (activeField === 'from' && fromQuery === 'My Current Location') ? (
                <div className="p-2.5 space-y-1">
                  {activeField === 'to' && (
                    <button
                      onClick={handleLoadCoimbatoreRoute}
                      className="w-full text-left px-2.5 py-2 rounded-lg bg-[#DCE8D8]/50 hover:bg-[#DCE8D8] flex items-start gap-2 transition-colors mb-1"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#174C38] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#103B2D]">
                          Try: KCT → Sivanandhapuram (Coimbatore)
                        </div>
                        <div className="text-[10px] text-[#174C38]/80">
                          Finds nearby water, juice shops &amp; shaded stops along the route
                        </div>
                      </div>
                    </button>
                  )}
                  <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-[#68756C]">
                    Quick Locations
                  </p>
                  {QUICK_DESTINATIONS.map((qd) => (
                    <button
                      key={qd.name}
                      onClick={() => handleSelectPlace(qd)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F7F6EF] flex items-start gap-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#174C38] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202B25] truncate">
                          {qd.name}
                        </div>
                        <div className="text-[10px] text-[#68756C] truncate">
                          {qd.displayName}
                        </div>
                      </div>
                    </button>
                  ))}
                  <div className="pt-1 border-t border-[#174C38]/10 px-2 flex justify-end">
                    <button
                      onClick={() => setActiveField(null)}
                      className="text-[11px] font-semibold text-[#174C38]"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : searchResults.length > 0 ? (
                <div className="p-2">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      onClick={() => handleSelectPlace(res)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F7F6EF] flex items-start gap-2"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#174C38] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202B25] truncate">
                          {res.name}
                        </div>
                        <div className="text-[10px] text-[#68756C] truncate">
                          {res.displayName}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                !isSearching && (
                  <div className="px-4 py-3 text-xs text-[#68756C] text-center">
                    No results found. Try adding the city name.
                  </div>
                )
              )}
            </div>
          )}

          {/* Category Filters */}
          {showFilters && (
            <div className="border-t border-[#174C38]/10 px-3 py-2.5 bg-[#F7F6EF]/75 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {COOLING_FILTERS.map((fg) => (
                  <button
                    key={fg.id}
                    onClick={() => setActiveFilter(fg.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      activeFilter === fg.id
                        ? 'bg-[#174C38] text-white'
                        : 'bg-white text-[#202B25] border border-[#174C38]/14 hover:bg-[#DCE8D8]/50'
                    }`}
                  >
                    {fg.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#68756C]">
                  {filteredFacilities.length} markers loaded
                </span>
                <button
                  onClick={() =>
                    activeRoute?.coordinates?.length
                      ? loadLiveCorridorData(activeRoute.coordinates, 0.015)
                      : loadLiveCorridorData({ lat: fromLocation.lat, lng: fromLocation.lng }, 0.016)
                  }
                  disabled={osmLoading}
                  className="inline-flex items-center gap-1 font-semibold text-[#174C38] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${osmLoading ? 'animate-spin' : ''}`} />
                  Refresh Area
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Route Comparison & Active Summary Card */}
        {originalDestination && (
          <div className="pointer-events-auto bg-[#FFFFFF] rounded-xl border border-[#174C38]/16 shadow-lg p-3 space-y-2.5">
            {/* Travel Mode */}
            <div className="flex items-center gap-1.5">
              {[
                { id: 'foot', icon: Footprints, label: 'Walk' },
                { id: 'bike', icon: Bike, label: 'Cycle' },
                { id: 'driving', icon: Car, label: 'Drive' },
              ].map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => handleChangeTravelMode(m.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[#DCE8D8]/85 border-[#174C38]/30 text-[#174C38]'
                        : 'bg-white border-[#174C38]/12 text-[#68756C] hover:bg-[#F7F6EF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {isRouting ? (
              <div className="flex items-center gap-2 text-xs text-[#68756C] bg-[#F7F6EF] px-3 py-2 rounded-lg">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#174C38]" />
                Calculating Shortest &amp; Coolest paths...
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {/* Shortest Path Button */}
                <button
                  type="button"
                  onClick={() => handleSelectRouteOption('shortest')}
                  aria-pressed={selectedRouteType === 'shortest' || !hasDistinctCoolest}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    selectedRouteType === 'shortest' || !hasDistinctCoolest
                      ? 'bg-[#F3ECE2] border-[#8B6848] ring-1 ring-[#8B6848]/35'
                      : 'bg-[#F7F6EF]/60 border-[#174C38]/12 hover:bg-[#F3ECE2]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-[#9C4D19]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-1 rounded-full bg-[#9C4D19]" />
                      Shortest
                    </span>
                    <span className="text-[9px] font-semibold">Min dist</span>
                  </div>
                  <div className="text-xs font-bold text-[#202B25] mt-1 tabular-nums">
                    {formatDistance(shortestRoute?.distance)}
                  </div>
                  <div className="text-[11px] text-[#68756C] tabular-nums">
                    {shortestRoute?.isFallback ? 'Direct est.' : formatDuration(shortestRoute?.duration)}
                  </div>
                  <div className="text-[10px] text-[#68756C] mt-0.5 truncate">
                    {shortestRoute?.coolingCount ?? 0} stops nearby
                    {shortestRoute?.sampledTemp != null
                      ? ` · ${Math.round(shortestRoute.sampledTemp)}°C`
                      : ''}
                  </div>
                </button>

                {/* Coolest Path Button */}
                <button
                  type="button"
                  onClick={() => handleSelectRouteOption('coolest')}
                  disabled={!hasDistinctCoolest}
                  aria-pressed={selectedRouteType === 'coolest' && hasDistinctCoolest}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    !hasDistinctCoolest
                      ? 'bg-[#F7F6EF] border-[#174C38]/10 opacity-65 cursor-not-allowed'
                      : selectedRouteType === 'coolest'
                      ? 'bg-[#DCE8D8]/70 border-[#174C38] ring-1 ring-[#174C38]/35'
                      : 'bg-[#F7F6EF]/60 border-[#174C38]/12 hover:bg-[#DCE8D8]/35'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-[#174C38]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-1 rounded-full bg-[#174C38]" />
                      Coolest
                    </span>
                    <span className="text-[9px] font-semibold">
                      {hasDistinctCoolest ? 'Alternate' : 'None'}
                    </span>
                  </div>
                  {hasDistinctCoolest ? (
                    <>
                      <div className="text-xs font-bold text-[#202B25] mt-1 tabular-nums">
                        {formatDistance(coolestRoute?.distance)}
                      </div>
                      <div className="text-[11px] text-[#68756C] tabular-nums">
                        {formatDuration(coolestRoute?.duration)}
                      </div>
                      <div className="text-[10px] text-[#68756C] mt-0.5 truncate">
                        {coolestRoute?.coolingCount ?? 0} stops · Shade {coolestRoute?.shadeScore ?? 0}%
                        {coolestRoute?.sampledTemp != null
                          ? ` · ${Math.round(coolestRoute.sampledTemp)}°C`
                          : ''}
                      </div>
                    </>
                  ) : (
                    <div className="text-[11px] text-[#68756C] mt-1 leading-snug">
                      No distinct alternate route available
                    </div>
                  )}
                </button>
              </div>
            )}

            {/* Selected Route Summary Strip */}
            {!isRouting && activeRoute && (
              <div className="px-2.5 py-2 rounded-lg bg-[#F7F6EF] border border-[#174C38]/10 text-[11px] flex items-center justify-between gap-2">
                <span className="font-semibold text-[#202B25] truncate">
                  Active:{' '}
                  {selectedRouteType === 'coolest' && hasDistinctCoolest
                    ? 'Coolest Path'
                    : 'Shortest Path'}
                  {selectedRouteType === 'coolest' && coolestRoute?.viaName
                    ? ` (via ${coolestRoute.viaName})`
                    : ''}
                </span>
                <span className="text-[#68756C] tabular-nums shrink-0">
                  {formatDistance(activeRoute.distance)} · {formatDuration(activeRoute.duration)}
                </span>
              </div>
            )}

            {routeNote && (
              <p className="text-[10px] text-[#68756C] flex items-start gap-1.5 leading-snug">
                <Info className="w-3 h-3 shrink-0 mt-0.5 text-[#174C38]" />
                <span>{routeNote}</span>
              </p>
            )}

            {routeError && (
              <p className="text-[11px] text-[#8A3E0A] bg-[#FBECE1] px-2.5 py-1.5 rounded-md">
                {routeError}
              </p>
            )}

            {detourDestination && (
              <div className="p-2.5 rounded-lg bg-[#E3F2F8] border border-[#399BC5]/35 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#1D5E7E]">
                  Optional Detour Active · {detourDestination.name}
                </div>
                <p className="text-[10px] text-[#1D5E7E] tabular-nums">
                  To stop: {formatDistance(detourRoute?.distance)} · To {originalDestination.name}:{' '}
                  {formatDistance(returnRoute?.distance)}
                </p>
                <button
                  onClick={handleReturnToOriginal}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-[#174C38] hover:bg-[#103B2D] text-white text-xs font-semibold"
                >
                  <CornerUpLeft className="w-3.5 h-3.5" />
                  Return to Original Route
                </button>
              </div>
            )}

            {osmStatusMsg && (
              <p className="text-[10px] text-[#68756C] flex items-center gap-1.5">
                {osmLoading && <Loader2 className="w-3 h-3 animate-spin text-[#174C38] shrink-0" />}
                <span className="truncate">{osmStatusMsg}</span>
              </p>
            )}
          </div>
        )}

        {/* Smart Heat Alert */}
        {showAlert && (
          <div className="pointer-events-auto">
            <HeatAlertBanner
              weather={effectiveWeather}
              thresholds={settings.thresholds}
              onExploreNearby={() => {
                setShowNearbyDrawer(true);
                setMobileListOpen(true);
              }}
              onViewMap={() => {
                mapRef.current?.flyTo([fromLocation.lat, fromLocation.lng], 15);
              }}
              onDismiss={onDismissHeatAlert}
            />
          </div>
        )}

        {/* Desktop Route-Scoped Discoveries */}
        {(originalDestination || showNearbyDrawer) && !selectedFacility && (
          <div className="hidden lg:block pointer-events-auto bg-[#FFFFFF] rounded-xl border border-[#174C38]/16 shadow-lg overflow-hidden">
            <div className="px-3 py-2 border-b border-[#174C38]/10 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#174C38]" />
                <h3 className="text-xs font-bold text-[#202B25]">
                  {originalDestination
                    ? `Along ${selectedRouteType === 'coolest' && hasDistinctCoolest ? 'Coolest' : 'Shortest'} Path`
                    : 'Nearby Locations'}
                </h3>
                <span className="text-[11px] text-[#68756C] tabular-nums">
                  ({routeNearbyFacilities.length})
                </span>
              </div>
              {!originalDestination && (
                <button
                  onClick={() => setShowNearbyDrawer(false)}
                  className="text-[#68756C] hover:text-[#202B25]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="max-h-[28vh] overflow-y-auto nn-scroll divide-y divide-[#174C38]/8">
              {routeNearbyFacilities.length === 0 ? (
                <div className="p-4 text-xs text-[#68756C] text-center space-y-2">
                  <p>
                    {osmLoading
                      ? 'Searching along this route...'
                      : 'No matching facilities found along this selected route.'}
                  </p>
                  {!osmLoading && (
                    <button
                      onClick={() =>
                        loadLiveCorridorData(
                          activeRoute?.coordinates || { lat: fromLocation.lat, lng: fromLocation.lng },
                          0.018
                        )
                      }
                      className="text-[11px] font-semibold text-[#174C38] underline"
                    >
                      Scan wider area
                    </button>
                  )}
                </div>
              ) : (
                routeNearbyFacilities.map((f) => {
                  const cat = CATEGORIES[f.category] || { color: '#174C38', label: f.category };
                  const tempVal =
                    effectiveWeather?.temperature != null
                      ? Number(effectiveWeather.temperature) + (f.demoTempOffset || 0)
                      : null;
                  const tempInfo = getTempIndicator(tempVal, settings.thresholds);
                  return (
                    <div
                      key={f.id}
                      className="px-3 py-2 hover:bg-[#F7F6EF]/75 transition-colors flex items-center gap-2"
                    >
                      <button
                        onClick={() => {
                          setSelectedFacilityId(f.id);
                          mapRef.current?.flyTo([f.lat, f.lng], 16, { duration: 0.4 });
                        }}
                        className="flex-1 min-w-0 flex items-start gap-2.5 text-left"
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border"
                          style={{
                            backgroundColor: tempVal != null ? tempInfo.softBg : cat.bgSoft || '#DCE8D8',
                            color: tempVal != null ? tempInfo.bg : cat.color,
                            borderColor: tempVal != null ? tempInfo.border : 'transparent',
                          }}
                        >
                          <CategoryIcon category={f.category} className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#202B25] truncate">
                            {f.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-[#68756C]">
                            <span className="truncate">{cat.label}</span>
                            <span>·</span>
                            <span className="tabular-nums shrink-0">
                              {formatDistance(activeRoute ? f.distFromRoute : f.distFromStart)}
                            </span>
                            {f.liveWaterStatus === 'dry' && (
                              <span className="text-[#C03B34] font-bold">· Dry</span>
                            )}
                            {f.liveWaterStatus === 'available' && (
                              <span className="text-[#174C38] font-bold">· Water OK</span>
                            )}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <TempBadge tempC={tempVal} thresholds={settings.thresholds} compact />
                        <button
                          onClick={() => setDismissedIds((ids) => [...ids, f.id])}
                          aria-label={`Dismiss ${f.name}`}
                          className="p-0.5 text-[#68756C] hover:text-[#202B25] rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* TOP RIGHT: Clean Neutral Controls (Localized Temp Badge Only — No GeoJSON UI!) */}
      <div className="hidden sm:flex flex-col items-end gap-2 absolute top-3.5 right-3.5 z-[500]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowTempLegend((v) => !v)}
            className="inline-flex items-center gap-2 bg-[#FFFFFF] px-3 py-2 rounded-xl border border-[#174C38]/16 shadow-md text-xs font-semibold text-[#202B25] hover:bg-[#F7F6EF] transition-colors"
            title="Show outdoor temperature details & badge key"
          >
            <Thermometer className="w-4 h-4" style={{ color: currentTempIndicator.bg }} />
            <span className="tabular-nums">
              {effectiveWeather?.temperature != null ? `${Math.round(effectiveWeather.temperature)}°C` : '—'}
            </span>
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-semibold border"
              style={{
                backgroundColor: currentTempIndicator.softBg,
                color: currentTempIndicator.text,
                borderColor: currentTempIndicator.border,
              }}
            >
              {currentTempIndicator.label}
            </span>
          </button>

          <button
            onClick={() => onOpenAddModal({ lat: fromLocation.lat, lng: fromLocation.lng })}
            className="inline-flex items-center gap-1.5 bg-[#174C38] hover:bg-[#103B2D] text-white px-3.5 py-2 rounded-xl shadow-md text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Point
          </button>
        </div>

        {/* Localized Temperature Details & Key */}
        {showTempLegend && (
          <div className="bg-white rounded-xl border border-[#174C38]/16 shadow-xl p-4 w-64 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#202B25]">Outdoor Temperature Key</span>
              <button onClick={() => setShowTempLegend(false)} className="text-[#68756C]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              className="p-2.5 rounded-lg border space-y-1 text-[11px]"
              style={{
                backgroundColor: heatStress.softBg,
                borderColor: heatStress.border,
                color: heatStress.text,
              }}
            >
              <div className="font-bold">{heatStress.short}</div>
              <div className="flex items-center gap-3 tabular-nums">
                <span>HI: <strong>{heatIndexC != null ? `${heatIndexC.toFixed(1)}°C` : '—'}</strong></span>
                <span>Wet-Bulb: <strong>{wetBulbC != null ? `${wetBulbC.toFixed(1)}°C` : '—'}</strong></span>
              </div>
            </div>
            <p className="text-[11px] text-[#68756C] leading-snug">
              Temperature colours apply only to marker badges and temperature pills. The map style
              stays natural OpenStreetMap.
            </p>
            <div className="space-y-1.5 text-[11px]">
              {[
                { color: '#2B87B3', range: `Below ${settings.thresholds.coolMax}°C`, label: 'Cool' },
                { color: '#3B7F4C', range: `${settings.thresholds.coolMax}–${settings.thresholds.mildMax}°C`, label: 'Moderate' },
                { color: '#C99313', range: `${settings.thresholds.mildMax}–${settings.thresholds.warmMax}°C`, label: 'Warm' },
                { color: '#D46A22', range: `${settings.thresholds.warmMax}–${settings.thresholds.hotMax}°C`, label: 'High' },
                { color: '#C03B34', range: `Above ${settings.thresholds.hotMax}°C`, label: 'Very High' },
              ].map((b) => (
                <div key={b.label} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: b.color }} />
                    {b.range}
                  </span>
                  <span className="text-[#68756C]">{b.label}</span>
                </div>
              ))}
            </div>
            {/* Quick Test Temperature Buttons (updates place markers & badges only) */}
            <div className="pt-2 border-t border-[#174C38]/10 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#202B25]">Preview Place Colors</span>
                {tempPreview != null && (
                  <button
                    type="button"
                    onClick={() => setTempPreview(null)}
                    className="text-[#174C38] font-semibold hover:underline"
                  >
                    Reset Live
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[22, 28, 32, 36, 39].map((tVal) => {
                  const ti = getTempIndicator(tVal, settings.thresholds);
                  const active = tempPreview === tVal;
                  return (
                    <button
                      key={tVal}
                      type="button"
                      onClick={() => setTempPreview(active ? null : tVal)}
                      className="py-1 rounded text-[10px] font-bold tabular-nums border transition-all"
                      style={{
                        backgroundColor: active ? ti.bg : ti.softBg,
                        color: active ? '#FFFFFF' : ti.text,
                        borderColor: ti.border,
                      }}
                    >
                      {tVal}°
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tracking Status Pill */}
        <div className="bg-white/95 border border-[#174C38]/12 px-2.5 py-1 rounded-lg text-[10px] text-[#68756C] shadow-sm">
          {locationStatus === 'live'
            ? 'Live GPS tracking active'
            : locationStatus === 'pending'
            ? 'Requesting GPS location...'
            : 'Demo center active'}
        </div>
      </div>

      {/* Desktop Right-side Facility Info Drawer */}
      {selectedFacility && (
        <div className="hidden lg:block absolute top-16 right-3.5 bottom-5 w-[365px] z-[520]">
          <FacilityDrawer
            facility={selectedFacility}
            distanceMeters={haversineDistance(
              fromLocation.lat,
              fromLocation.lng,
              selectedFacility.lat,
              selectedFacility.lng
            )}
            weather={effectiveWeather}
            thresholds={settings.thresholds}
            isFavourite={favourites.includes(selectedFacility.id)}
            isDiscovered={discoveredIds.includes(selectedFacility.id)}
            isActiveDetour={detourDestination?.id === selectedFacility.id}
            hasOriginalDestination={!!originalDestination}
            onClose={() => setSelectedFacilityId(null)}
            onToggleFavourite={onToggleFavourite}
            onMarkDiscovered={onMarkDiscovered}
            onTakeDetour={handleTakeDetour}
            onReturnToOriginal={handleReturnToOriginal}
            onOpenUpdate={onOpenUpdateModal}
            onQuickStatus={onQuickStatus}
          />
        </div>
      )}

      {/* Mobile Floating Controls */}
      <button
        onClick={() => onOpenAddModal({ lat: fromLocation.lat, lng: fromLocation.lng })}
        title="Add location"
        aria-label="Add location"
        className="sm:hidden absolute right-2.5 bottom-40 z-[500] w-9 h-9 rounded-lg bg-[#174C38] text-white shadow-md flex items-center justify-center hover:bg-[#103B2D] transition-colors"
      >
        <Plus className="w-4 h-4" />
      </button>

      <button
        onClick={() => {
          onRequestLocation();
          mapRef.current?.flyTo([userLocation.lat, userLocation.lng], 15, { duration: 0.6 });
        }}
        title="Center on my location"
        aria-label="Center on my location"
        className="absolute right-2.5 bottom-28 z-[500] w-9 h-9 rounded-lg bg-white border border-[#202B25]/18 shadow-md flex items-center justify-center text-[#174C38] hover:bg-[#DCE8D8] transition-colors"
      >
        <LocateFixed className="w-4 h-4" />
      </button>

      {/* Mobile Bottom Sheet for Selected Facility */}
      {selectedFacility && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-[700]">
          <FacilityDrawer
            facility={selectedFacility}
            distanceMeters={haversineDistance(
              fromLocation.lat,
              fromLocation.lng,
              selectedFacility.lat,
              selectedFacility.lng
            )}
            weather={effectiveWeather}
            thresholds={settings.thresholds}
            isFavourite={favourites.includes(selectedFacility.id)}
            isDiscovered={discoveredIds.includes(selectedFacility.id)}
            isActiveDetour={detourDestination?.id === selectedFacility.id}
            hasOriginalDestination={!!originalDestination}
            onClose={() => setSelectedFacilityId(null)}
            onToggleFavourite={onToggleFavourite}
            onMarkDiscovered={onMarkDiscovered}
            onTakeDetour={handleTakeDetour}
            onReturnToOriginal={handleReturnToOriginal}
            onOpenUpdate={onOpenUpdateModal}
            onQuickStatus={onQuickStatus}
            mobileSheet
          />
        </div>
      )}

      {/* Mobile Expandable List */}
      {(originalDestination || showNearbyDrawer) && !selectedFacility && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-[650] bg-white rounded-t-2xl border-t border-[#174C38]/15 shadow-2xl">
          <button
            onClick={() => setMobileListOpen((o) => !o)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#202B25]"
          >
            <span className="inline-flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#174C38]" />
              {originalDestination
                ? `Route Stops (${routeNearbyFacilities.length})`
                : `Nearby (${routeNearbyFacilities.length})`}
            </span>
            {mobileListOpen ? (
              <ChevronDown className="w-4 h-4 text-[#68756C]" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#68756C]" />
            )}
          </button>
          {mobileListOpen && (
            <div className="max-h-64 overflow-y-auto nn-scroll divide-y divide-[#174C38]/10 px-2 pb-4">
              {routeNearbyFacilities.map((f) => {
                const cat = CATEGORIES[f.category] || { color: '#174C38', label: f.category };
                const tempVal =
                  effectiveWeather?.temperature != null
                    ? Number(effectiveWeather.temperature) + (f.demoTempOffset || 0)
                    : null;
                const tempInfo = getTempIndicator(tempVal, settings.thresholds);
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      setSelectedFacilityId(f.id);
                      setMobileListOpen(false);
                    }}
                    className="w-full px-2.5 py-2.5 flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: tempVal != null ? tempInfo.softBg : cat.bgSoft || '#DCE8D8',
                          color: tempVal != null ? tempInfo.bg : cat.color,
                          borderColor: tempVal != null ? tempInfo.border : 'transparent',
                        }}
                      >
                        <CategoryIcon category={f.category} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#202B25] truncate">{f.name}</p>
                        <p className="text-[11px] text-[#68756C]">
                          {cat.label} · {formatDistance(f.distFromRoute)}
                        </p>
                      </div>
                    </div>
                    <TempBadge tempC={tempVal} thresholds={settings.thresholds} compact />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
