import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Search,
  LocateFixed,
  Layers,
  Eye,
  Plus,
  User,
  Zap,
  Leaf,
  Flame,
  Navigation,
  RefreshCw,
  Loader2,
  X,
  ChevronUp,
  Info,
  AlertCircle,
  Satellite,
} from 'lucide-react';
import { MAP_TILE_LAYERS, ALL_CATEGORIES } from '../data/categories';
import { getCategorySvgString } from './CategoryIcon';
import { getTempIndicator, getHeatLevelMeta } from '../utils/temperature';
import { formatDistance, formatDuration } from '../utils/geo';
import { getSolarPosition } from '../utils/routeAnalysis';
import { NavigationHud } from './NavigationScreen';

// Full-screen Google Maps-style interactive mobile map (NO dashboard wall, NO hardcoded coords!)
export function MapHomeScreen({
  mapCenter,
  gpsLocation,
  gpsStatus,
  onRequestGps,
  fromLocation,
  destination,
  routes, // { shortest, coolest, hottest }
  selectedRole,
  onSelectRole,
  isRouting,
  routeError,
  routeNotice,
  facilities,
  facilityWeatherById,
  facilityWeatherLoading,
  facilityWeatherError,
  facilityWeatherUpdatedAt,
  onRefreshFacilityWeather,
  canopy,
  waterBodies,
  buildings,
  buildingStats,
  smallPaths,
  backendStatus,
  weather,
  settings,
  onUpdateSettings,
  osmLoading,
  osmError,
  osmLastUpdated,
  onViewportChanged,
  onRefreshOsm,
  onOpenSearch,
  onOpenProfile,
  onOpenTempDashboard,
  tempLevelFilter,
  onChangeTempLevelFilter,
  onOpenCompare,
  onOpenAnalysis,
  onOpenAddFacility,
  onOpenFacility,
  focusCoords,
  // Active turn-by-turn navigation
  navigating,
  activeDetour,
  detourRoute,
  returnRoute,
  onStartNavigation,
  onStopNavigation,
  onTakeDetour,
  onReturnToOriginal,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const tileOverlaysRef = useRef([]);
  const envLayerRef = useRef(null);
  const routesLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const facilityMarkersMapRef = useRef(new Map());
  const gpsMarkerRef = useRef(null);

  const [showMapLayers, setShowMapLayers] = useState(false);
  const [showFacilityLayers, setShowFacilityLayers] = useState(false);
  const [viewportTick, setViewportTick] = useState(0);

  const layerToggles = {
    nature: true,
    hydration: true,
    canopy: true,
    waterBodies: true,
    buildings: true,
    smallPaths: true,
    resting: true,
    ...(settings.layers || {}),
  };

  const toggleLayer = (key) => {
    onUpdateSettings({
      ...settings,
      layers: { ...layerToggles, [key]: !layerToggles[key] },
    });
  };

  // Initialize Leaflet map ONCE with live real-time OSM tiles
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const initialCenter = gpsLocation || mapCenter || { lat: 20.5937, lng: 78.9629 };
    const initialZoom = gpsLocation ? 16 : 5;

    const map = L.map(mapElRef.current, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: initialZoom,
      zoomControl: false,
    });

    // Notify parent of initial visible bbox & zoom so real-time OSM queries work immediately
    setTimeout(() => {
      if (!mapRef.current) return;
      const b = mapRef.current.getBounds();
      const c = mapRef.current.getCenter();
      onViewportChanged(
        {
          south: b.getSouth(),
          west: b.getWest(),
          north: b.getNorth(),
          east: b.getEast(),
        },
        { lat: c.lat, lng: c.lng },
        mapRef.current.getZoom()
      );
    }, 250);

    const layerCfg = MAP_TILE_LAYERS[settings.mapLayer] || MAP_TILE_LAYERS.osm_detailed;
    tileLayerRef.current = L.tileLayer(layerCfg.url, {
      attribution: layerCfg.attribution,
      maxNativeZoom: layerCfg.maxNativeZoom || 18,
      maxZoom: layerCfg.maxZoom || 20,
      detectRetina: Boolean(layerCfg.detectRetina),
    }).addTo(map);
    tileOverlaysRef.current = (layerCfg.overlayUrls || []).map((u) =>
      L.tileLayer(u, {
        maxNativeZoom: layerCfg.overlayMaxNativeZoom || layerCfg.maxNativeZoom || 17,
        maxZoom: layerCfg.maxZoom || 20,
        detectRetina: false,
      }).addTo(map)
    );

    envLayerRef.current = L.layerGroup().addTo(map);
    routesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('moveend', () => {
      const b = map.getBounds();
      const c = map.getCenter();
      setViewportTick((t) => t + 1);
      onViewportChanged(
        {
          south: b.getSouth(),
          west: b.getWest(),
          north: b.getNorth(),
          east: b.getEast(),
        },
        { lat: c.lat, lng: c.lng },
        map.getZoom()
      );
    });

    mapRef.current = map;

    return () => {
      facilityMarkersMapRef.current.clear();
      tileOverlaysRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap live base tile layer + hybrid satellite label overlays dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const cfg = MAP_TILE_LAYERS[settings.mapLayer] || MAP_TILE_LAYERS.osm_detailed;
    if (tileLayerRef.current) tileLayerRef.current.remove();
    for (const ov of tileOverlaysRef.current) ov.remove();
    tileOverlaysRef.current = [];

    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: cfg.maxNativeZoom || 18,
      maxZoom: cfg.maxZoom || 20,
      detectRetina: Boolean(cfg.detectRetina),
    }).addTo(map);
    tileLayerRef.current.bringToBack();

    const overlays = (cfg.overlayUrls || []).map((u) =>
      L.tileLayer(u, {
        maxNativeZoom: cfg.overlayMaxNativeZoom || cfg.maxNativeZoom || 17,
        maxZoom: cfg.maxZoom || 20,
        detectRetina: false,
      }).addTo(map)
    );
    overlays.forEach((ov) => ov.bringToFront());
    tileOverlaysRef.current = overlays;

    // Ensure Leaflet panes stay strictly ordered: base tiles (200) < vectors (420) < markers (650)
    const tilePane = map.getPane('tilePane');
    const overlayPane = map.getPane('overlayPane');
    const markerPane = map.getPane('markerPane');
    if (tilePane) tilePane.style.zIndex = '200';
    if (overlayPane) overlayPane.style.zIndex = '420';
    if (markerPane) markerPane.style.zIndex = '650';

    // Re-sync viewport & markers when switching to Satellite so real-time facilities stay visible
    setViewportTick((t) => t + 1);
    const b = map.getBounds();
    const c = map.getCenter();
    onViewportChanged(
      { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() },
      { lat: c.lat, lng: c.lng },
      map.getZoom()
    );
  }, [settings.mapLayer]);

  // Center map gently when live GPS first arrives (and no active route is shown)
  const centeredOnGpsRef = useRef(false);
  useEffect(() => {
    if (!mapRef.current || !gpsLocation) return;
    const icon = L.divIcon({
      className: 'nn-marker-wrap',
      html: `<div class="nn-user-pulse"><div class="nn-user-core"></div></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    if (gpsMarkerRef.current) {
      gpsMarkerRef.current.setLatLng([gpsLocation.lat, gpsLocation.lng]);
    } else {
      gpsMarkerRef.current = L.marker([gpsLocation.lat, gpsLocation.lng], {
        icon,
        zIndexOffset: 900,
      })
        .bindTooltip('Your real-time GPS location')
        .addTo(mapRef.current);
    }
    if (!centeredOnGpsRef.current && !destination) {
      centeredOnGpsRef.current = true;
      mapRef.current.flyTo([gpsLocation.lat, gpsLocation.lng], 16, { duration: 0.7 });
    }
  }, [gpsLocation, destination]);

  // Render localized OSM canopy & water-body subtle overlays (never recolors base map!)
  useEffect(() => {
    const layer = envLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (layerToggles.canopy) {
      for (const c of (canopy || []).slice(0, 90)) {
        L.circle([c.lat, c.lng], {
          radius: Math.min(120, c.radiusMeters || 45),
          stroke: false,
          fillColor: '#2E7D4F',
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(layer);
      }
    }

    if (layerToggles.waterBodies) {
      for (const w of (waterBodies || []).slice(0, 60)) {
        L.circle([w.lat, w.lng], {
          radius: Math.min(160, w.radiusMeters || 90),
          stroke: false,
          fillColor: '#2B87B3',
          fillOpacity: 0.15,
          interactive: false,
        }).addTo(layer);
      }
    }

    // Real OSM streets, residential lanes, alleys, footpaths, steps & cycleways (every small street visible by default!)
    if (layerToggles.smallPaths && smallPaths?.length > 0) {
      const isSat = Boolean(MAP_TILE_LAYERS[settings.mapLayer]?.isSatellite);
      for (const sp of smallPaths.slice(0, 520)) {
        if (!sp.coords?.length || sp.coords.length < 2) continue;
        const isFoot = ['footway', 'path', 'pedestrian', 'steps', 'alley'].includes(sp.highway);
        const isStreet = ['residential', 'unclassified', 'living_street'].includes(sp.highway);
        const lineColor = isSat
          ? isFoot
            ? '#7DD3FC'
            : isStreet
            ? '#FFFFFF'
            : '#FDE68A'
          : isFoot
          ? '#0F5132'
          : isStreet
          ? '#2563EB'
          : '#4B5563';
        L.polyline(sp.coords, {
          color: lineColor,
          weight: isStreet ? 2.1 : isFoot ? 2.4 : 1.7,
          opacity: isSat ? (isStreet ? 0.72 : 0.85) : isStreet ? 0.28 : 0.55,
          dashArray: sp.highway === 'steps' ? '2 4' : isFoot ? '4 4' : isStreet ? null : '3 5',
        })
          .bindTooltip(
            `${sp.name}${sp.highway ? ` · ${sp.highway.replace(/_/g, ' ')}` : ''}${sp.surface ? ` (${sp.surface})` : ''}`,
            { sticky: true }
          )
          .addTo(layer);
      }
    }

    // Real OSM buildings with height / building:levels tags + solar-direction shadow vector
    if (layerToggles.buildings && buildings?.length > 0) {
      const refCenter = mapCenter || gpsLocation || { lat: buildings[0].lat, lng: buildings[0].lng };
      const solar = getSolarPosition(new Date(), refCenter.lat, refCenter.lng);
      const shadowAzRad = (((solar.azimuthDeg + 180) % 360) * Math.PI) / 180;
      const elevRad = (Math.max(8, solar.altitudeDeg) * Math.PI) / 180;
      const cosLat = Math.cos((refCenter.lat * Math.PI) / 180);

      for (const b of buildings.slice(0, 140)) {
        // Building dot scaled slightly by real height
        L.circle([b.lat, b.lng], {
          radius: Math.max(8, Math.min(26, b.heightMeters * 0.9)),
          stroke: true,
          weight: 1,
          color: '#5C5A54',
          fillColor: '#6D6A62',
          fillOpacity: 0.34,
        })
          .bindTooltip(
            `${b.name || 'Tagged Building'} · ${b.heightMeters} m (${b.basis})`,
            { direction: 'top' }
          )
          .addTo(layer);

        // Projected daylight shadow vector away from sun
        if (solar.isDaylight) {
          const shadowLenM = Math.min(95, b.heightMeters / Math.tan(elevRad));
          const dLat = (Math.cos(shadowAzRad) * shadowLenM) / 111000;
          const dLng = (Math.sin(shadowAzRad) * shadowLenM) / (111000 * cosLat);
          L.polyline(
            [
              [b.lat, b.lng],
              [b.lat + dLat, b.lng + dLng],
            ],
            {
              color: '#3B3F42',
              weight: 5,
              opacity: 0.22,
              lineCap: 'round',
              interactive: false,
            }
          ).addTo(layer);
        }
      }
    }
  }, [canopy, waterBodies, buildings, smallPaths, layerToggles.canopy, layerToggles.waterBodies, layerToggles.buildings, layerToggles.smallPaths, settings.mapLayer, mapCenter, gpsLocation]);

  // Render all 3 distinct routes: Shortest, Coolest, Hottest/Exposed + optional detour
  useEffect(() => {
    const map = mapRef.current;
    const layer = routesLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const styleMap = {
      shortest: { color: '#7A5B3E', dash: '6 8', label: 'Shortest Path' },
      coolest: { color: '#174C38', dash: null, label: 'Coolest Path' },
      hottest: { color: '#C04A22', dash: '10 8', label: 'Hottest / Exposed Path' },
    };

    const drawOrder = ['hottest', 'shortest', 'coolest'].filter((r) => r !== selectedRole);
    drawOrder.push(selectedRole);

    for (const role of drawOrder) {
      const r = routes[role];
      if (!r?.coordinates?.length) continue;
      if (role !== selectedRole && r.distinct === false) continue;

      const isActive = role === selectedRole;
      const st = styleMap[role];

      if (isActive) {
        L.polyline(r.coordinates, {
          color: '#FFFFFF',
          weight: activeDetour ? 7 : 10,
          opacity: 0.9,
          lineJoin: 'round',
          lineCap: 'round',
          interactive: false,
        }).addTo(layer);
      }

      const line = L.polyline(r.coordinates, {
        color: st.color,
        weight: isActive ? (activeDetour ? 4 : 6) : 4,
        opacity: activeDetour ? (isActive ? 0.34 : 0.18) : isActive ? 0.96 : 0.52,
        dashArray: isActive ? null : st.dash || '6 8',
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(layer);

      line.bindTooltip(`${st.label} · ${formatDistance(r.distance)} (${formatDuration(r.duration)})`, {
        sticky: true,
      });
      line.on('click', () => onSelectRole(role));
    }

    // Optional detour BOTH legs simultaneously:
    // Leg 1: Origin -> Facility (Blue)
    // Leg 2: Facility -> Destination (Indigo dashed)
    if (detourRoute?.coordinates?.length) {
      L.polyline(detourRoute.coordinates, {
        color: '#FFFFFF',
        weight: 9,
        opacity: 0.92,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
      L.polyline(detourRoute.coordinates, {
        color: '#0284C7',
        weight: 5.5,
        opacity: 0.98,
        lineJoin: 'round',
        lineCap: 'round',
      })
        .bindTooltip(
          `Detour Leg 1 (To ${activeDetour?.name || 'Stop'}) · ${formatDistance(detourRoute.distance)} (${formatDuration(detourRoute.duration)})`,
          { sticky: true }
        )
        .addTo(layer);
    }
    if (returnRoute?.coordinates?.length) {
      L.polyline(returnRoute.coordinates, {
        color: '#FFFFFF',
        weight: 9,
        opacity: 0.92,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false,
      }).addTo(layer);
      L.polyline(returnRoute.coordinates, {
        color: '#4F46E5',
        weight: 5.5,
        opacity: 0.98,
        dashArray: '10 6',
        lineJoin: 'round',
        lineCap: 'round',
      })
        .bindTooltip(
          `Detour Leg 2 (Stop → ${destination?.name || 'Destination'}) · ${formatDistance(returnRoute.distance)} (${formatDuration(returnRoute.duration)})`,
          { sticky: true }
        )
        .addTo(layer);
    }
    if (activeDetour) {
      const stopIcon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `<div style="display:flex;flex-direction:column;align-items:center;"><div style="padding:2px 7px;border-radius:5px;background:#0284C7;color:#fff;font-size:10px;font-weight:700;margin-bottom:2px;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">Detour Stop</div><div style="width:15px;height:15px;border-radius:9999px;background:#4F46E5;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div></div>`,
        iconSize: [74, 34],
        iconAnchor: [37, 30],
      });
      L.marker([activeDetour.lat, activeDetour.lng], { icon: stopIcon, zIndexOffset: 900 })
        .bindTooltip(`Detour Stop: ${activeDetour.name}`)
        .addTo(layer);
    }

    // From & To pins
    if (destination && fromLocation) {
      const fromIcon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:#2B87B3;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      L.marker([fromLocation.lat, fromLocation.lng], { icon: fromIcon, zIndexOffset: 880 })
        .bindTooltip(`From: ${fromLocation.name}`)
        .addTo(layer);

      const toIcon = L.divIcon({
        className: 'nn-marker-wrap',
        html: `<div style="display:flex;flex-direction:column;align-items:center;"><div style="padding:2px 7px;border-radius:5px;background:#143D2E;color:#fff;font-size:10px;font-weight:700;margin-bottom:2px;box-shadow:0 2px 8px rgba(0,0,0,0.28);white-space:nowrap;">To</div><div style="width:16px;height:16px;border-radius:9999px;background:#174C38;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div></div>`,
        iconSize: [44, 34],
        iconAnchor: [22, 30],
      });
      L.marker([destination.lat, destination.lng], { icon: toIcon, zIndexOffset: 920 })
        .bindTooltip(`To: ${destination.name}`)
        .addTo(layer);
    }
  }, [routes, selectedRole, detourRoute, returnRoute, activeDetour, fromLocation, destination, onSelectRole]);

  // Fit bounds when a new route finishes calculating
  const fittedRouteRef = useRef(null);
  useEffect(() => {
    const r = routes.shortest;
    if (!mapRef.current || !r?.coordinates?.length) return;
    const sig = `${destination?.lat}-${destination?.lng}-${r.distance}`;
    if (fittedRouteRef.current === sig) return;
    fittedRouteRef.current = sig;
    const allPts = [
      ...r.coordinates,
      ...(routes.coolest?.coordinates || []),
      ...(routes.hottest?.coordinates || []),
    ];
    mapRef.current.fitBounds(L.latLngBounds(allPts), {
      paddingTopLeft: [40, 120],
      paddingBottomRight: [40, 210],
      maxZoom: 16,
    });
  }, [routes, destination]);

  // Fit bounds when BOTH detour legs finish loading so From -> Stop -> Destination stay visible together
  useEffect(() => {
    if (!mapRef.current) return;
    const pts = [
      ...(detourRoute?.coordinates || []),
      ...(returnRoute?.coordinates || []),
    ];
    if (pts.length < 2) return;
    mapRef.current.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: [45, 130],
      paddingBottomRight: [45, 220],
      maxZoom: 16,
    });
  }, [detourRoute, returnRoute]);

  // Center map smoothly when user clicks "View on Map" for a specific facility
  useEffect(() => {
    if (!mapRef.current || !focusCoords?.lat || !focusCoords?.lng) return;
    mapRef.current.flyTo([focusCoords.lat, focusCoords.lng], 17, { duration: 0.65 });
  }, [focusCoords]);

  // Render facility markers colored dynamically by EACH FACILITY'S OWN GPS weather!
  // Updates existing marker DOM nodes in-place so outer border colors transition smoothly without flicker.
  // Never reuses user location temperature for individual markers.
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    const markerMap = facilityMarkersMapRef.current;

    const getFacTempState = (f) => {
      const fw = facilityWeatherById?.[f.id];
      if (!fw) {
        return {
          status: facilityWeatherLoading ? 'loading' : 'unavailable',
          temp: null,
          info: getTempIndicator(null, settings.thresholds),
          fw: null,
        };
      }
      if (fw.status === 'ok' && fw.temperature != null && Number.isFinite(Number(fw.temperature))) {
        const t = Number(fw.temperature);
        return {
          status: 'ok',
          temp: t,
          info: getTempIndicator(t, settings.thresholds),
          fw,
        };
      }
      return {
        status: 'unavailable',
        temp: null,
        info: getTempIndicator(null, settings.thresholds),
        fw,
      };
    };

    // Filter facilities by visibility toggles AND active temperature-level filter (using ONLY each facility's own temp!)
    const visible = facilities.filter((f) => {
      if (f.verificationStatus === 'rejected') return false;
      if (f.category === 'resting_place' && !layerToggles.resting) return false;
      if (f.group === 'nature' && f.category !== 'resting_place' && !layerToggles.nature) return false;
      if (f.group === 'hydration' && !layerToggles.hydration) return false;
      if (tempLevelFilter && tempLevelFilter !== 'all') {
        const st = getFacTempState(f);
        if (st.status !== 'ok' || st.info.key !== tempLevelFilter) return false;
      }
      return true;
    });

    // Prioritize user-contributed + high-value cooling/hydration POIs so benches/trees never crowd them out
    const PRIORITY = {
      drinking_water_tap: 9,
      ro_refill: 9,
      water_dispenser: 9,
      cooling_mist: 9,
      tender_coconut: 8,
      juice_bar: 8,
      hospital: 8,
      pharmacy: 7,
      library: 7,
      community_hall: 7,
      metro_station: 7,
      mall: 7,
      park: 6,
      garden: 6,
      temple: 6,
      bus_shelter: 5,
      gazebo: 5,
      coffee_shop: 5,
      lakeside: 5,
      public_toilet: 4,
      tree_shade: 3,
      resting_place: 2,
    };
    const viewBounds = mapRef.current ? mapRef.current.getBounds().pad(0.25) : null;
    const orderedVisible = visible.slice().sort((a, b) => {
      const aUser = a.dataClass === 'user_contributed' ? 1 : 0;
      const bUser = b.dataClass === 'user_contributed' ? 1 : 0;
      if (aUser !== bUser) return bUser - aUser;
      // Facilities currently visible inside the active Satellite/Street viewport always render before off-screen ones!
      if (viewBounds) {
        const aIn = viewBounds.contains([a.lat, a.lng]) ? 1 : 0;
        const bIn = viewBounds.contains([b.lat, b.lng]) ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
      }
      const pDiff = (PRIORITY[b.category] || 3) - (PRIORITY[a.category] || 3);
      if (pDiff !== 0) return pDiff;
      return (b.submittedAt || '').localeCompare(a.submittedAt || '');
    });

    // Fine per-category de-clutter (~15m) so distinct nearby facility categories never erase each other;
    // ALWAYS show ALL user-contributed pins with their exact chosen icon!
    const placedBuckets = new Set();
    const keepIds = new Set();
    const selectedVisible = [];
    for (const f of orderedVisible) {
      const isUser = f.dataClass === 'user_contributed';
      if (isUser) {
        keepIds.add(f.id);
        selectedVisible.push(f);
        continue;
      }
      if (selectedVisible.length >= 220) continue;
      const bucket = `${f.category}:${Math.round(f.lat * 6500)}:${Math.round(f.lng * 6500)}`;
      if (placedBuckets.has(bucket)) continue;
      placedBuckets.add(bucket);
      keepIds.add(f.id);
      selectedVisible.push(f);
    }

    // Remove markers that are no longer visible
    for (const [id, entry] of markerMap.entries()) {
      if (!keepIds.has(id)) {
        layer.removeLayer(entry.marker);
        markerMap.delete(id);
      }
    }

    // Create or smoothly update each marker independently using its own coordinate temperature
    for (const f of selectedVisible) {
      const cat = ALL_CATEGORIES[f.category] || { label: f.category, color: '#174C38' };
      const st = getFacTempState(f);
      const borderColor = st.status === 'ok' ? st.info.bg : '#94A3B8';
      const svg = getCategorySvgString(f.category);

      let pillClass = 'nn-temp-pill';
      let pillStyle = '';
      let pillText = '';
      if (st.status === 'ok') {
        pillStyle = `background:${st.info.bg};color:${st.info.contrastText}`;
        pillText = `${Math.round(st.temp)}°`;
      } else if (st.status === 'loading') {
        pillClass += ' is-loading';
        pillText = '…';
      } else {
        pillClass += ' is-unavailable';
        pillText = '—';
      }

      const tooltipText =
        st.status === 'ok'
          ? `${f.name} · ${cat.label} · ${st.temp.toFixed(1)}°C (${st.info.label}) · Open-Meteo`
          : st.status === 'loading'
          ? `${f.name} · ${cat.label} · Fetching weather…`
          : `${f.name} · ${cat.label} · Temperature unavailable`;

      const existing = markerMap.get(f.id);
      const isUser = f.dataClass === 'user_contributed';
      if (existing) {
        const categoryChanged = existing.category !== f.category;
        existing.facility = f;
        existing.category = f.category;
        const el = existing.marker.getElement();
        const pinEl = el?.querySelector('.nn-pin');
        const pillEl = el?.querySelector('.nn-temp-pill');
        if (!categoryChanged && pinEl && pillEl) {
          pinEl.style.borderColor = borderColor;
          pillEl.className = pillClass;
          pillEl.setAttribute('style', pillStyle);
          pillEl.textContent = pillText;
        } else {
          const icon = L.divIcon({
            className: 'nn-marker-wrap',
            html: `<div class="nn-pin" style="border-color:${borderColor};background:#FFFFFF;width:36px;height:36px;padding:3px;">${svg}<span class="${pillClass}" style="${pillStyle}">${pillText}</span></div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          });
          existing.marker.setIcon(icon);
        }
        existing.marker.setLatLng([f.lat, f.lng]);
        existing.marker.setTooltipContent(tooltipText);
      } else {
        const icon = L.divIcon({
          className: 'nn-marker-wrap',
          html: `<div class="nn-pin" style="border-color:${borderColor};background:#FFFFFF;width:36px;height:36px;padding:3px;">${svg}<span class="${pillClass}" style="${pillStyle}">${pillText}</span></div>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
        const marker = L.marker([f.lat, f.lng], { icon, zIndexOffset: isUser ? 680 : 420 });
        const refEntry = { marker, facility: f, category: f.category };
        marker.on('click', () => onOpenFacility(refEntry.facility));
        marker.bindTooltip(tooltipText, {
          direction: 'top',
          offset: [0, -18],
        });
        marker.addTo(layer);
        markerMap.set(f.id, refEntry);
      }
    }
  }, [facilities, facilityWeatherById, facilityWeatherLoading, settings.thresholds, settings.mapLayer, layerToggles, tempLevelFilter, viewportTick, onOpenFacility]);

  const activeRoute = routes[selectedRole] || routes.shortest;
  const hasRoutes = Boolean(destination && (routes.shortest || isRouting));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#eaeae4]">
      {/* LIVE FULL-SCREEN OPENSTREETMAP */}
      <div ref={mapElRef} className="absolute inset-0 w-full h-full" />

      {/* ACTIVE TURN-BY-TURN NAVIGATION HUD */}
      {navigating && activeRoute && (
        <NavigationHud
          route={activeRoute}
          role={selectedRole}
          destination={destination}
          nearbyStops={facilities.filter((f) => f.accessibility !== 'private').slice(0, 10)}
          activeDetour={activeDetour}
          detourRoute={detourRoute}
          returnRoute={returnRoute}
          onSelectFacility={onOpenFacility}
          onTakeDetour={onTakeDetour}
          onReturnToOriginal={onReturnToOriginal}
          onStopNavigation={onStopNavigation}
        />
      )}

      {/* STANDARD MAP HOME FLOATING CHROME (hidden while turn-by-turn nav is active) */}
      {!navigating && (
        <>
          {/* TOP: Google Maps-style Search Bar + From Pill + Profile Icon */}
          <div className="absolute top-3 left-3 right-3 z-[520] max-w-xl mx-auto space-y-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenSearch('to')}
                className="flex-1 bg-white rounded-full shadow-lg border border-[#174C38]/12 px-4 py-2.5 flex items-center gap-2.5 text-left hover:bg-[#FAFBF9] transition-colors min-w-0"
              >
                <Search className="w-4 h-4 text-[#174C38] shrink-0" />
                <span
                  className={`text-sm truncate ${
                    destination ? 'font-semibold text-[#202B25]' : 'text-[#68756C]'
                  }`}
                >
                  {destination ? destination.name : 'Where to? Search real destination'}
                </span>
              </button>
              <button
                onClick={onOpenProfile}
                aria-label="Open profile"
                className="w-10 h-10 rounded-full bg-white shadow-lg border border-[#174C38]/12 flex items-center justify-center text-[#174C38] shrink-0"
              >
                <User className="w-5 h-5" />
              </button>
            </div>

            {/* Compact From / Weather / Live OSM status chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                onClick={() => onOpenSearch('from')}
                className="shrink-0 bg-white/95 rounded-full px-3 py-1 shadow border border-[#174C38]/12 text-[11px] font-medium text-[#202B25] flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-[#2B87B3]" />
                <span className="max-w-[140px] truncate">
                  {fromLocation?.name || (gpsStatus === 'live' ? 'Current GPS' : 'Set start')}
                </span>
              </button>

              {weather?.temperature != null && (() => {
                const ti = getTempIndicator(weather.temperature, settings.thresholds);
                return (
                  <button
                    onClick={onOpenTempDashboard}
                    title="Open Temperature Monitoring Dashboard"
                    className="shrink-0 rounded-full px-2.5 py-1 shadow border text-[11px] font-bold tabular-nums transition-colors duration-500 inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: ti.bg,
                      color: ti.contrastText,
                      borderColor: ti.bg,
                    }}
                  >
                    <span>{Math.round(weather.temperature)}°C</span>
                    <span className="opacity-90 text-[10px]">{ti.label}</span>
                  </button>
                );
              })()}

              {tempLevelFilter && tempLevelFilter !== 'all' && (
                <button
                  onClick={() => onChangeTempLevelFilter('all')}
                  className="shrink-0 bg-[#202B25] text-white rounded-full px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <span>Filter: {tempLevelFilter.replace('_', ' ')}</span>
                  <X className="w-3 h-3" />
                </button>
              )}

              {facilityWeatherLoading && (
                <span className="shrink-0 bg-white/95 text-[#174C38] rounded-full px-2.5 py-1 shadow border border-[#174C38]/12 text-[10px] font-semibold inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Syncing facility temps…
                </span>
              )}

              {facilityWeatherError && !facilityWeatherLoading && (
                <button
                  onClick={onRefreshFacilityWeather}
                  className="shrink-0 bg-[#FEF2F2] text-[#991B1B] border border-[#FCA5A5] rounded-full px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <AlertCircle className="w-3 h-3" /> Temp retry
                </button>
              )}

              <button
                onClick={onRefreshOsm}
                disabled={osmLoading}
                className="shrink-0 bg-white/95 rounded-full px-2.5 py-1 shadow border border-[#174C38]/12 text-[11px] font-medium text-[#174C38] inline-flex items-center gap-1"
              >
                {osmLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{osmLoading ? 'Updating OSM…' : 'Live OSM'}</span>
              </button>

              {backendStatus?.online && (
                <span
                  title={`Connected to ${backendStatus.engine} (${backendStatus.storage})`}
                  className="shrink-0 bg-[#E3F1E6] text-[#174C38] border border-[#98BE9E] rounded-full px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                  Backend Live
                </span>
              )}

              {osmError && (
                <span className="shrink-0 bg-[#F9E5E4] text-[#84201B] rounded-full px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> OSM retry needed
                </span>
              )}
            </div>
          </div>

          {/* RIGHT SIDE FLOATING CONTROLS: Layers, Visibility, GPS, + Add */}
          <div className="absolute right-3 top-28 z-[520] flex flex-col gap-2">
            <button
              onClick={() => {
                setShowMapLayers((v) => !v);
                setShowFacilityLayers(false);
              }}
              aria-label="Map layers"
              title="Map layer selector"
              className={`w-10 h-10 rounded-full shadow-lg border flex items-center justify-center transition-colors ${
                showMapLayers
                  ? 'bg-[#174C38] text-white border-[#174C38]'
                  : 'bg-white text-[#202B25] border-[#174C38]/12'
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setShowFacilityLayers((v) => !v);
                setShowMapLayers(false);
              }}
              aria-label="Facility layers"
              title="Toggle facility layers"
              className={`w-10 h-10 rounded-full shadow-lg border flex items-center justify-center transition-colors ${
                showFacilityLayers
                  ? 'bg-[#174C38] text-white border-[#174C38]'
                  : 'bg-white text-[#202B25] border-[#174C38]/12'
              }`}
            >
              <Eye className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                const isSat = Boolean(MAP_TILE_LAYERS[settings.mapLayer]?.isSatellite);
                onUpdateSettings({
                  ...settings,
                  mapLayer: isSat ? 'osm_detailed' : 'satellite_hybrid',
                });
              }}
              aria-label="Toggle satellite view"
              title={
                MAP_TILE_LAYERS[settings.mapLayer]?.isSatellite
                  ? 'Switch to street map'
                  : 'Switch to Satellite + Labels view'
              }
              className={`w-10 h-10 rounded-full shadow-lg border flex items-center justify-center transition-colors ${
                MAP_TILE_LAYERS[settings.mapLayer]?.isSatellite
                  ? 'bg-[#174C38] text-white border-[#174C38]'
                  : 'bg-white text-[#202B25] border-[#174C38]/12'
              }`}
            >
              <Satellite className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                onRequestGps();
                if (gpsLocation) {
                  mapRef.current?.flyTo([gpsLocation.lat, gpsLocation.lng], 16, { duration: 0.6 });
                }
              }}
              aria-label="Current location"
              title="Center on current GPS"
              className="w-10 h-10 rounded-full bg-white shadow-lg border border-[#174C38]/12 flex items-center justify-center text-[#2B87B3]"
            >
              <LocateFixed className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenAddFacility}
              aria-label="Add location"
              title="Add new facility"
              className="w-10 h-10 rounded-full bg-[#174C38] hover:bg-[#103B2D] shadow-lg text-white flex items-center justify-center"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Map Layer Popover */}
          {showMapLayers && (
            <div className="absolute right-14 top-28 z-[530] w-64 max-h-[65vh] overflow-y-auto nn-scroll bg-white rounded-xl shadow-xl border border-[#174C38]/15 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#202B25]">Live Map Style</span>
                <button onClick={() => setShowMapLayers(false)}><X className="w-4 h-4 text-[#68756C]" /></button>
              </div>
              {Object.values(MAP_TILE_LAYERS).map((layer) => (
                <button
                  key={layer.id}
                  onClick={() => {
                    onUpdateSettings({ ...settings, mapLayer: layer.id });
                    setShowMapLayers(false);
                  }}
                  className={`w-full text-left p-2 rounded-lg border ${
                    settings.mapLayer === layer.id
                      ? 'bg-[#DCE8D8]/60 border-[#174C38] font-bold text-[#174C38]'
                      : 'border-[#174C38]/10 text-[#202B25]'
                  }`}
                >
                  <div>{layer.label}</div>
                  <div className="text-[10px] font-normal text-[#68756C]">{layer.description}</div>
                </button>
              ))}
            </div>
          )}

          {/* Facility Visibility Popover */}
          {showFacilityLayers && (
            <div className="absolute right-14 top-40 z-[530] w-56 bg-white rounded-xl shadow-xl border border-[#174C38]/15 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#202B25]">Visible Layers</span>
                <button onClick={() => setShowFacilityLayers(false)}><X className="w-4 h-4 text-[#68756C]" /></button>
              </div>
              {[
                ['hydration', 'Drinking water & hydration'],
                ['nature', 'Parks & gardens'],
                ['resting', 'Benches & shelters'],
                ['canopy', 'Tree canopy overlay'],
                ['waterBodies', 'Water bodies overlay'],
                ['smallPaths', `All streets & lanes (${smallPaths?.length ?? 0})`],
                ['buildings', `Building heights (${buildingStats?.withHeightOrLevels ?? 0})`],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-2 cursor-pointer py-0.5">
                  <span className="text-[#202B25]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(layerToggles[key])}
                    onChange={() => toggleLayer(key)}
                    className="w-4 h-4 accent-[#174C38]"
                  />
                </label>
              ))}
              {/* Temperature-Level Filter */}
              <div className="pt-2 border-t border-[#174C38]/10 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#68756C]">
                  Temperature-Level Filter
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => onChangeTempLevelFilter('all')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      !tempLevelFilter || tempLevelFilter === 'all'
                        ? 'bg-[#174C38] text-white border-[#174C38]'
                        : 'bg-white text-[#202B25] border-[#174C38]/15'
                    }`}
                  >
                    All
                  </button>
                  {getHeatLevelMeta(settings.thresholds).map((lvl) => {
                    const active = tempLevelFilter === lvl.key;
                    return (
                      <button
                        key={lvl.key}
                        onClick={() => onChangeTempLevelFilter(active ? 'all' : lvl.key)}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors inline-flex items-center gap-1"
                        style={{
                          backgroundColor: active ? lvl.bg : lvl.softBg,
                          color: active ? lvl.contrastText : lvl.text,
                          borderColor: lvl.border,
                        }}
                        title={`${lvl.label}: ${lvl.rangeLabel}`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: active ? lvl.contrastText : lvl.bg }}
                        />
                        {lvl.rangeLabel.replace('Below ', '<').replace(' and above', '+')}
                      </button>
                    );
                  })}
                </div>
                {onRefreshFacilityWeather && (
                  <button
                    onClick={onRefreshFacilityWeather}
                    disabled={facilityWeatherLoading}
                    className="w-full mt-1 py-1 rounded border border-[#174C38]/15 text-[10px] font-semibold text-[#174C38] hover:bg-[#DCE8D8]/40 inline-flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    {facilityWeatherLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    Refresh individual temps
                  </button>
                )}
              </div>

              {(osmLastUpdated || facilityWeatherUpdatedAt) && (
                <p className="text-[10px] text-[#68756C] pt-1 border-t border-[#174C38]/10 space-y-0.5">
                  {osmLastUpdated && (
                    <span className="block">OSM updated {new Date(osmLastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  )}
                  {facilityWeatherUpdatedAt && (
                    <span className="block">Facility temps {new Date(facilityWeatherUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  )}
                </p>
              )}
            </div>
          )}

          {/* BOTTOM ROUTE SHEET (ONLY when destination selected) */}
          {hasRoutes && (
            <div className="absolute inset-x-0 bottom-14 z-[520] px-2.5 pb-2 max-w-xl mx-auto">
              <div className="bg-white rounded-2xl shadow-2xl border border-[#174C38]/15 p-3 space-y-2.5">
                {isRouting ? (
                  <div className="py-3 flex items-center justify-center gap-2 text-xs font-semibold text-[#174C38]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing OSRM routes, OpenStreetMap canopy &amp; Open-Meteo weather…
                  </div>
                ) : (
                  <>
                    {/* 3 Route Option Pills: Shortest / Coolest / Hottest */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { role: 'shortest', label: 'Shortest', icon: Zap, color: '#7A5B3E', bg: '#F4EEE6' },
                        { role: 'coolest', label: 'Coolest', icon: Leaf, color: '#174C38', bg: '#E3EFE4' },
                        { role: 'hottest', label: 'Exposed', icon: Flame, color: '#C04A22', bg: '#FBECE6' },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const r = routes[opt.role];
                        const active = selectedRole === opt.role;
                        return (
                          <button
                            key={opt.role}
                            onClick={() => r && onSelectRole(opt.role)}
                            className="rounded-xl p-2 text-left border transition-all"
                            style={{
                              borderColor: active ? opt.color : 'rgba(23,76,56,0.12)',
                              backgroundColor: active ? opt.bg : '#FFFFFF',
                            }}
                          >
                            <div
                              className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide"
                              style={{ color: opt.color }}
                            >
                              <Icon className="w-3 h-3 shrink-0" />
                              <span className="truncate">{opt.label}</span>
                            </div>
                            <div className="text-xs font-bold text-[#202B25] tabular-nums mt-0.5">
                              {formatDistance(r?.distance)}
                            </div>
                            <div className="text-[10px] text-[#68756C] tabular-nums truncate">
                              {formatDuration(r?.duration)}
                              {r?.analysis?.comfortScore != null ? ` · ${r.analysis.comfortScore}pts` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {activeDetour && (
                      <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#0284C7]/25 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-bold text-[#0369A1] truncate">
                            Detour via {activeDetour.name}
                          </div>
                          <div className="text-[#1E3A8A]/85 flex flex-wrap items-center gap-x-2 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                              To Stop: {formatDistance(detourRoute?.distance)}
                            </span>
                            <span>→</span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-[#4F46E5]" />
                              To Dest: {formatDistance(returnRoute?.distance)}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={onReturnToOriginal}
                          className="px-2.5 py-1.5 rounded-lg bg-[#174C38] text-white font-semibold shrink-0"
                        >
                          Clear Detour
                        </button>
                      </div>
                    )}

                    {routeNotice && (
                      <p className="text-[10px] text-[#68756C] flex items-start gap-1 leading-snug">
                        <Info className="w-3 h-3 shrink-0 mt-0.5 text-[#399BC5]" />
                        <span>{routeNotice}</span>
                      </p>
                    )}

                    {routeError && (
                      <p className="text-[11px] text-[#84201B] bg-[#F9E5E4] px-2.5 py-1.5 rounded-lg">
                        {routeError}
                      </p>
                    )}

                    {/* Action Row */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={onOpenCompare}
                        className="px-3 py-2.5 rounded-xl border border-[#174C38]/20 text-xs font-semibold text-[#174C38] inline-flex items-center gap-1 shrink-0"
                      >
                        <ChevronUp className="w-4 h-4" /> Compare
                      </button>
                      {(selectedRole === 'coolest' || selectedRole === 'hottest') && activeRoute && (
                        <button
                          onClick={() => onOpenAnalysis(selectedRole)}
                          className="px-3 py-2.5 rounded-xl border border-[#174C38]/20 text-xs font-semibold text-[#202B25] shrink-0"
                        >
                          Why?
                        </button>
                      )}
                      <button
                        onClick={() => onStartNavigation(selectedRole)}
                        disabled={!activeRoute}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#174C38] hover:bg-[#103B2D] text-white text-xs font-bold"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Start
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
