// Standard GeoJSON (RFC 7946) & GTFS-flex inspired schema utilities for NATURENAV
// Every spot stores: latitude, longitude, category, is_free, opening_hours,
// has_seating, wheelchair_accessible, plus live crowdsourced status fields.

export function normalizeToGeoAttributes(spot) {
  const isPaidVendor = ['coconut_stall', 'juice_stall', 'buttermilk_stall', 'sugarcane_stall'].includes(
    spot.category
  );

  const isFree =
    typeof spot.is_free === 'boolean'
      ? spot.is_free
      : spot.category === 'drinking_water' ||
        spot.category === 'ro_refill' ||
        spot.category === 'health_ors' ||
        spot.category === 'garden' ||
        spot.category === 'park' ||
        spot.category === 'shaded_rest' ||
        spot.category === 'lakeside' ||
        spot.category === 'walking_path' ||
        spot.category === 'ac_shelter'
      ? true
      : !isPaidVendor;

  const seatingStr = String(spot.seatingAvailable || '').toLowerCase();
  const hasSeating =
    typeof spot.has_seating === 'boolean'
      ? spot.has_seating
      : !(
          seatingStr.includes('standing only') ||
          seatingStr.includes('not listed') ||
          seatingStr === '' ||
          seatingStr === 'no'
        );

  const accessStr = String(spot.accessibility || '').toLowerCase();
  const wheelchairAccessible =
    typeof spot.wheelchair_accessible === 'boolean'
      ? spot.wheelchair_accessible
      : accessStr.includes('wheelchair') ||
        accessStr.includes('step-free') ||
        accessStr.includes('flat') ||
        accessStr.includes('level') ||
        accessStr === 'yes';

  return {
    latitude: Number(spot.lat),
    longitude: Number(spot.lng),
    category: spot.category,
    is_free: isFree,
    opening_hours: spot.opening_hours || spot.openingHours || 'Not listed',
    has_seating: hasSeating,
    wheelchair_accessible: wheelchairAccessible,
  };
}

export function spotToGeoJSONFeature(spot) {
  const std = normalizeToGeoAttributes(spot);
  return {
    type: 'Feature',
    id: spot.id,
    geometry: {
      type: 'Point',
      coordinates: [std.longitude, std.latitude],
    },
    properties: {
      name: spot.name,
      category: std.category,
      cooling_group: spot.group || 'nature',
      latitude: std.latitude,
      longitude: std.longitude,
      is_free: std.is_free,
      opening_hours: std.opening_hours,
      has_seating: std.has_seating,
      wheelchair_accessible: std.wheelchair_accessible,
      shade_info: spot.shadeAvailable || 'Varies',
      water_status: spot.liveWaterStatus || (spot.group === 'hydration' ? 'unverified' : 'not_applicable'),
      open_status: spot.reportedClosed ? 'closed' : spot.liveOpenStatus || 'unknown',
      verification_status: spot.verificationStatus || 'Pending Verification',
      last_updated: spot.lastUpdated || new Date().toISOString(),
      source: spot.source || 'NATURENAV',
    },
  };
}

export function spotsToGeoJSONCollection(spots = [], metadata = {}) {
  return {
    type: 'FeatureCollection',
    name: 'naturenav_cooling_points',
    metadata: {
      schema: 'GeoJSON RFC 7946 / GTFS-flex compatible attributes',
      exported_at: new Date().toISOString(),
      count: spots.length,
      ...metadata,
    },
    features: spots.map(spotToGeoJSONFeature),
  };
}

export function downloadGeoJSON(spots, filename = 'naturenav-cooling-points.geojson') {
  const fc = spotsToGeoJSONCollection(spots);
  const blob = new Blob([JSON.stringify(fc, null, 2)], { type: 'application/geo+json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Overpass Turbo query generator for the current map bounding box
export function generateOverpassTurboQuery(bbox) {
  const s = (bbox?.south ?? 11.05).toFixed(4);
  const w = (bbox?.west ?? 76.96).toFixed(4);
  const n = (bbox?.north ?? 11.10).toFixed(4);
  const e = (bbox?.east ?? 77.02).toFixed(4);
  return `[out:json][timeout:25];
(
  // Parks, gardens & dense tree canopy
  node["leisure"~"^(park|garden|nature_reserve)$"](${s},${w},${n},${e});
  way["leisure"~"^(park|garden|nature_reserve)$"](${s},${w},${n},${e});

  // Public water fountains, RO stations & taps
  node["amenity"~"^(drinking_water|water_point|fountain)$"](${s},${w},${n},${e});
  node["man_made"~"^(water_tap|water_well|water_tower)$"](${s},${w},${n},${e});
  node["shop"="water"](${s},${w},${n},${e});

  // Transit shelters & shaded seating
  node["highway"="bus_stop"]["shelter"="yes"](${s},${w},${n},${e});
  node["amenity"~"^(bench|shelter)$"](${s},${w},${n},${e});

  // Affordable juice, coconut & buttermilk stalls
  node["amenity"="juice_bar"](${s},${w},${n},${e});
  node["shop"~"^(juice|beverages)$"](${s},${w},${n},${e});
  node["name"~"juice|coconut|elaneer|buttermilk|sugarcane",i](${s},${w},${n},${e});

  // AC cooling shelters & PHCs (ORS)
  node["amenity"~"^(library|community_centre|clinic)$"](${s},${w},${n},${e});
  way["shop"="mall"](${s},${w},${n},${e});
);
out center;`;
}

// Google Earth Engine Landsat 8/9 Land Surface Temperature (LST) script for the current bbox
export function generateGeeLandsatLstScript(bbox) {
  const s = (bbox?.south ?? 11.05).toFixed(4);
  const w = (bbox?.west ?? 76.96).toFixed(4);
  const n = (bbox?.north ?? 11.10).toFixed(4);
  const e = (bbox?.east ?? 77.02).toFixed(4);
  return `// Google Earth Engine — Landsat 8/9 Land Surface Temperature (LST)
// Paste into https://code.earthengine.google.com/ to inspect Urban Heat Islands
var aoi = ee.Geometry.Rectangle([${w}, ${s}, ${e}, ${n}]);
Map.centerObject(aoi, 13);

var col = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
  .filterBounds(aoi)
  .filterDate('2025-03-01', '2026-06-30')
  .filter(ee.Filter.lt('CLOUD_COVER', 15));

var toCelsius = function(img) {
  var lst = img.select('ST_B10')
    .multiply(0.00341802)
    .add(149.0)
    .subtract(273.15)
    .rename('LST_C');
  return lst.copyProperties(img, ['system:time_start']);
};

var medianLst = col.map(toCelsius).median().clip(aoi);
var vis = {
  min: 26,
  max: 46,
  palette: ['#2B87B3', '#3B7F4C', '#F5D042', '#E07A22', '#C03B34']
};
Map.addLayer(medianLst, vis, 'Landsat 9 Median LST (°C)');
`;
}
