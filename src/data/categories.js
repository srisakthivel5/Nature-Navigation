// NATURENAV Category Definitions — Mapped to custom facility icons in /public/icons/
// Groups: Water Access, Outdoor Cooling, Cooling Centres, Hydration & Refreshments, Health Support, More Amenities
// Zero hardcoded facility locations or preset routes.

export const WATER_ACCESS_CATEGORIES = {
  drinking_water_tap: { id: 'drinking_water_tap', label: 'Water Kiosk', group: 'hydration', section: 'Water Access', color: '#1F7EA8', bgSoft: '#E0F1F8', icon: '/icons/water-kiosk.png' },
  ro_refill: { id: 'ro_refill', label: 'RO Station', group: 'hydration', section: 'Water Access', color: '#155D80', bgSoft: '#D8ECF5', icon: '/icons/ro-station.png' },
  water_dispenser: { id: 'water_dispenser', label: 'Water Vending Machine', group: 'hydration', section: 'Water Access', color: '#2B8FB8', bgSoft: '#E4F3FA', icon: '/icons/water-vending.png' },
  public_hydration: { id: 'public_hydration', label: 'Public Hydration Point', group: 'hydration', section: 'Water Access', color: '#399BC5', bgSoft: '#E7F4FA', icon: '/icons/water-kiosk.png' },
};

export const REFRESHMENT_CATEGORIES = {
  juice_bar: { id: 'juice_bar', label: 'Fruit Juice Bars', group: 'hydration', section: 'Hydration & Refreshments', color: '#D97706', bgSoft: '#FEF3C7', icon: '/icons/fruit-juice.png' },
  tender_coconut: { id: 'tender_coconut', label: 'Tender Coconut Stalls', group: 'hydration', section: 'Hydration & Refreshments', color: '#4D8B31', bgSoft: '#E8F3E2', icon: '/icons/tender-coconut.png' },
  coffee_shop: { id: 'coffee_shop', label: 'Coffee Shops', group: 'hydration', section: 'Hydration & Refreshments', color: '#784E32', bgSoft: '#F3ECE6', icon: '/icons/coffee-shop.png' },
  hydration_other: { id: 'hydration_other', label: 'Other Hydration Facility', group: 'hydration', section: 'Hydration & Refreshments', color: '#568B4C', bgSoft: '#E8F2E5', icon: '/icons/fruit-juice.png' },
};

export const HEALTH_CATEGORIES = {
  hospital: { id: 'hospital', label: 'Hospital', group: 'hydration', section: 'Health Support', color: '#DC2626', bgSoft: '#FEE2E2', icon: '/icons/hospital.png' },
  pharmacy: { id: 'pharmacy', label: 'Pharmacy / Medicals', group: 'hydration', section: 'Health Support', color: '#B91C1C', bgSoft: '#FCE7E7', icon: '/icons/pharmacy.png' },
};

export const OUTDOOR_COOLING_CATEGORIES = {
  park: { id: 'park', label: 'Parks', group: 'nature', section: 'Outdoor Cooling', color: '#174C38', bgSoft: '#DCE8D8', icon: '/icons/park.png' },
  temple: { id: 'temple', label: 'Temple', group: 'nature', section: 'Outdoor Cooling', color: '#D97706', bgSoft: '#FEF3C7', icon: '/icons/temple.png' },
  tree_shade: { id: 'tree_shade', label: 'Tree Canopy', group: 'nature', section: 'Outdoor Cooling', color: '#2E7D4F', bgSoft: '#E3F1E7', icon: '/icons/tree-canopy.png' },
  bus_shelter: { id: 'bus_shelter', label: 'Bus Shelter', group: 'nature', section: 'Outdoor Cooling', color: '#2563EB', bgSoft: '#DBEAFE', icon: '/icons/bus-shelter.png' },
  gazebo: { id: 'gazebo', label: 'Gazebo', group: 'nature', section: 'Outdoor Cooling', color: '#1E3A5F', bgSoft: '#E2E8F0', icon: '/icons/gazebo.png' },
  garden: { id: 'garden', label: 'Public Garden', group: 'nature', section: 'Outdoor Cooling', color: '#1F6B43', bgSoft: '#DCEEE2', icon: '/icons/park.png' },
  green_space_other: { id: 'green_space_other', label: 'Other Green Space', group: 'nature', section: 'Outdoor Cooling', color: '#4E7C44', bgSoft: '#E6EFE3', icon: '/icons/tree-canopy.png' },
};

export const COOLING_CENTRE_CATEGORIES = {
  library: { id: 'library', label: 'Libraries', group: 'nature', section: 'Cooling Centres', color: '#2563EB', bgSoft: '#DBEAFE', icon: '/icons/library.png' },
  community_hall: { id: 'community_hall', label: 'Community Halls', group: 'nature', section: 'Cooling Centres', color: '#1E40AF', bgSoft: '#E0E7FF', icon: '/icons/community-hall.png' },
  metro_station: { id: 'metro_station', label: 'Metro Stations', group: 'nature', section: 'Cooling Centres', color: '#1D4ED8', bgSoft: '#DBEAFE', icon: '/icons/metro-station.png' },
  mall: { id: 'mall', label: 'Malls', group: 'nature', section: 'Cooling Centres', color: '#1E3A8A', bgSoft: '#E0E7FF', icon: '/icons/mall.png' },
};

export const AMENITY_CATEGORIES = {
  lakeside: { id: 'lakeside', label: 'Water Bodies', group: 'nature', section: 'More Amenities', color: '#2B7FA0', bgSoft: '#E1F0F6', icon: '/icons/water-body.png' },
  resting_place: { id: 'resting_place', label: 'Shaded Seating', group: 'nature', section: 'More Amenities', color: '#7A5B3E', bgSoft: '#F1EAE1', icon: '/icons/shaded-seating.png' },
  public_toilet: { id: 'public_toilet', label: 'Public Toilets', group: 'nature', section: 'More Amenities', color: '#334155', bgSoft: '#E2E8F0', icon: '/icons/public-toilet.png' },
  cooling_mist: { id: 'cooling_mist', label: 'Cooling Mist Stations', group: 'hydration', section: 'More Amenities', color: '#0284C7', bgSoft: '#E0F2FE', icon: '/icons/cooling-mist.png' },
};

export const NATURE_CATEGORIES = {
  ...OUTDOOR_COOLING_CATEGORIES,
  ...COOLING_CENTRE_CATEGORIES,
  lakeside: AMENITY_CATEGORIES.lakeside,
  resting_place: AMENITY_CATEGORIES.resting_place,
  public_toilet: AMENITY_CATEGORIES.public_toilet,
};

export const HYDRATION_CATEGORIES = {
  ...WATER_ACCESS_CATEGORIES,
  ...REFRESHMENT_CATEGORIES,
  ...HEALTH_CATEGORIES,
  cooling_mist: AMENITY_CATEGORIES.cooling_mist,
};

export const ALL_CATEGORIES = {
  ...WATER_ACCESS_CATEGORIES,
  ...REFRESHMENT_CATEGORIES,
  ...HEALTH_CATEGORIES,
  ...OUTDOOR_COOLING_CATEGORIES,
  ...COOLING_CENTRE_CATEGORIES,
  ...AMENITY_CATEGORIES,
};

export const VERIFICATION_STATUSES = {
  pending_verification: {
    id: 'pending_verification',
    label: 'Pending verification',
    bg: '#FBF3DC',
    text: '#7D5906',
    border: '#EBD18A',
  },
  verified: {
    id: 'verified',
    label: 'Verified',
    bg: '#E3F1E6',
    text: '#174C38',
    border: '#98BE9E',
  },
  rejected: {
    id: 'rejected',
    label: 'Rejected',
    bg: '#F9E5E4',
    text: '#84201B',
    border: '#E7A9A6',
  },
  needs_updating: {
    id: 'needs_updating',
    label: 'Needs updating',
    bg: '#FBECE1',
    text: '#8A3E0A',
    border: '#EDBA96',
  },
};

export const DATA_CLASS_LABELS = {
  realtime: { label: 'Real-Time', color: '#174C38', bg: '#DCE8D8' },
  time_based: { label: 'Time-Based Estimate', color: '#8A5B0A', bg: '#FBF3DC' },
  map_based: { label: 'Map-Based (OSM)', color: '#1D5E7E', bg: '#E3F2F8' },
  user_contributed: { label: 'User-Contributed', color: '#6F4F32', bg: '#F3ECE2' },
};

export const MAP_TILE_LAYERS = {
  osm_detailed: {
    id: 'osm_detailed',
    label: 'Detailed Street Map (Default)',
    description: 'High-clarity live OSM streets, buildings, footpaths, lanes & steps',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxNativeZoom: 19,
    maxZoom: 20,
    detectRetina: false,
  },
  carto_voyager: {
    id: 'carto_voyager',
    label: 'Retina Street Clarity',
    description: 'Ultra-sharp @2x street typography & clean lane contrast',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxNativeZoom: 20,
    maxZoom: 20,
    detectRetina: false,
  },
  satellite_hybrid: {
    id: 'satellite_hybrid',
    label: 'Satellite + Labels',
    description: 'High-resolution imagery with roads, lanes & place names',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrls: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics, USDA, USGS',
    maxNativeZoom: 18,
    overlayMaxNativeZoom: 17,
    maxZoom: 20,
    detectRetina: false,
    isSatellite: true,
  },
  satellite: {
    id: 'satellite',
    label: 'Satellite View',
    description: 'Pure high-resolution satellite imagery & tree canopy',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics, USDA, USGS',
    maxNativeZoom: 18,
    maxZoom: 20,
    detectRetina: false,
    isSatellite: true,
  },
  osm_topo: {
    id: 'osm_topo',
    label: 'OpenTopoMap',
    description: 'Topographic contours, forests, parks & water bodies',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Style: OpenTopoMap',
    maxNativeZoom: 17,
    maxZoom: 19,
  },
};
