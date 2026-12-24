import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { ArrowLeft, LocateFixed, Check, Loader2, MapPin } from 'lucide-react';
import { reverseGeocode } from '../services/api';
import { MAP_TILE_LAYERS } from '../data/categories';

export function SelectLocationScreen({
  initialCoords,
  title = 'Select Location on Map',
  confirmLabel = 'Confirm Location',
  mapLayerId = 'osm_detailed',
  onCancel,
  onConfirm,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const startLat = initialCoords?.lat ?? 11.05;
  const startLng = initialCoords?.lng ?? 76.99;

  const [coords, setCoords] = useState({ lat: startLat, lng: startLng });
  const [address, setAddress] = useState(null);
  const [loadingAddr, setLoadingAddr] = useState(false);

  const lookup = async (lat, lng) => {
    setLoadingAddr(true);
    try {
      const info = await reverseGeocode(lat, lng);
      setAddress(info);
    } catch {
      setAddress({
        name: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        displayName: 'Address lookup unavailable — coordinates captured.',
        lat,
        lng,
      });
    } finally {
      setLoadingAddr(false);
    }
  };

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const layerCfg = MAP_TILE_LAYERS[mapLayerId] || MAP_TILE_LAYERS.osm_detailed;

    const map = L.map(mapElRef.current, {
      center: [startLat, startLng],
      zoom: initialCoords ? 16 : 5,
      zoomControl: false,
    });

    L.tileLayer(layerCfg.url, {
      attribution: layerCfg.attribution,
      maxNativeZoom: layerCfg.maxNativeZoom || 18,
      maxZoom: layerCfg.maxZoom || 20,
      detectRetina: Boolean(layerCfg.detectRetina),
    }).addTo(map);
    (layerCfg.overlayUrls || []).forEach((u) =>
      L.tileLayer(u, {
        maxNativeZoom: layerCfg.overlayMaxNativeZoom || layerCfg.maxNativeZoom || 17,
        maxZoom: layerCfg.maxZoom || 20,
        detectRetina: false,
      }).addTo(map)
    );
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'nn-marker-wrap',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#174C38;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;">•</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([startLat, startLng], { icon: pinIcon, draggable: true }).addTo(map);

    marker.on('dragend', () => {
      const p = marker.getLatLng();
      setCoords({ lat: p.lat, lng: p.lng });
      lookup(p.lat, p.lng);
    });

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      setCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
      lookup(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    lookup(startLat, startLng);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        markerRef.current?.setLatLng([next.lat, next.lng]);
        mapRef.current?.flyTo([next.lat, next.lng], 17, { duration: 0.6 });
        lookup(next.lat, next.lng);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="fixed inset-0 z-[1300] bg-[#eaeae4] flex flex-col">
      <div className="relative flex-1">
        <div ref={mapElRef} className="absolute inset-0 w-full h-full" />

        {/* Top bar */}
        <div className="absolute top-3 left-3 right-3 z-[500] flex items-center gap-2">
          <button
            onClick={onCancel}
            aria-label="Cancel location selection"
            className="w-10 h-10 rounded-xl bg-white shadow-md border border-[#174C38]/15 flex items-center justify-center text-[#202B25]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 bg-white/95 rounded-xl px-3.5 py-2.5 shadow-md border border-[#174C38]/15 text-xs font-semibold text-[#202B25] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#174C38] shrink-0" />
            <span className="truncate">{title} — tap or drag pin</span>
          </div>
        </div>

        {/* GPS Button */}
        <button
          onClick={handleUseGps}
          aria-label="Center on current GPS"
          className="absolute right-3 bottom-48 z-[500] w-10 h-10 rounded-xl bg-white shadow-md border border-[#174C38]/15 flex items-center justify-center text-[#174C38]"
        >
          <LocateFixed className="w-5 h-5" />
        </button>

        {/* Bottom Confirm Sheet */}
        <div className="absolute inset-x-0 bottom-0 z-[500] bg-white rounded-t-2xl border-t border-[#174C38]/15 shadow-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#202B25] truncate flex items-center gap-2">
                {loadingAddr && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#174C38]" />}
                <span>{address?.name || 'Selected Pin'}</span>
              </div>
              <p className="text-xs text-[#68756C] line-clamp-2 mt-0.5">
                {address?.displayName || 'Tap map to refine pin position.'}
              </p>
              <p className="text-[11px] font-mono text-[#174C38] mt-1 tabular-nums">
                {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onCancel}
              className="px-4 py-2.5 rounded-lg border border-[#174C38]/20 text-sm font-medium text-[#68756C]"
            >
              Cancel
            </button>
            <button
              onClick={() =>
                onConfirm({
                  lat: coords.lat,
                  lng: coords.lng,
                  name: address?.name || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`,
                  displayName: address?.displayName || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
                })
              }
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold"
            >
              <Check className="w-4 h-4" />
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
