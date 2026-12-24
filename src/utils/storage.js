// Local device persistence for NATURENAV (zero hardcoded demo locations or fake logs)
// Structured cleanly so a REST/MongoDB backend can replace read/write calls directly later.

import { DEFAULT_SCORING_WEIGHTS } from '../utils/routeAnalysis';
import { DEFAULT_TEMP_THRESHOLDS, normalizeThresholds } from '../utils/temperature';

const KEYS = {
  SUBMISSIONS: 'nn_mobile_submissions_v2',
  REPORTS: 'nn_mobile_reports_v2',
  PATCHES: 'nn_mobile_facility_patches_v2',
  FAVOURITES: 'nn_mobile_favourites_v2',
  RECENT_SEARCHES: 'nn_mobile_recent_searches_v2',
  VISITED: 'nn_mobile_visited_v2',
  SETTINGS: 'nn_mobile_settings_v2',
  PROFILE: 'nn_mobile_profile_v2',
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Handle storage quota gracefully
  }
}

function getOrCreateContributorId() {
  try {
    let id = localStorage.getItem('nn_contributor_id_v2');
    if (!id) {
      id = `exp-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('nn_contributor_id_v2', id);
    }
    return id;
  } catch {
    return 'exp-local';
  }
}

export const loadSubmissions = () => read(KEYS.SUBMISSIONS, []);
export const saveSubmissions = (list) => write(KEYS.SUBMISSIONS, list);

export const loadReports = () => read(KEYS.REPORTS, []);
export const saveReports = (list) => write(KEYS.REPORTS, list);

export const loadFacilityPatches = () => read(KEYS.PATCHES, {});
export const saveFacilityPatches = (obj) => write(KEYS.PATCHES, obj);

export const loadFavourites = () => read(KEYS.FAVOURITES, []);
export const saveFavourites = (ids) => write(KEYS.FAVOURITES, ids);

export const loadRecentSearches = () => read(KEYS.RECENT_SEARCHES, []);
export const saveRecentSearches = (items) => write(KEYS.RECENT_SEARCHES, items.slice(0, 8));

export const loadVisited = () => read(KEYS.VISITED, []);
export const saveVisited = (items) => write(KEYS.VISITED, items);

export const loadSettings = () => {
  const saved = read(KEYS.SETTINGS, {});
  const migratedThresholds =
    saved.thresholdSchemaVersion === 2
      ? normalizeThresholds(saved.thresholds)
      : { ...DEFAULT_TEMP_THRESHOLDS };
  const migratedMapLayer =
    saved.mapLayerSchemaVersion === 3 && saved.mapLayer && saved.mapLayer !== 'cyclosm_detailed'
      ? saved.mapLayer
      : 'osm_detailed';
  return {
    scoringWeights: { ...DEFAULT_SCORING_WEIGHTS },
    travelMode: 'foot',
    alertsEnabled: true,
    adminMode: false,
    layers: {
      nature: true,
      hydration: true,
      canopy: true,
      waterBodies: true,
      buildings: true,
      smallPaths: true,
      resting: true,
    },
    ...saved,
    mapLayer: migratedMapLayer,
    mapLayerSchemaVersion: 3,
    thresholds: migratedThresholds,
    thresholdSchemaVersion: 2,
  };
};

export const saveSettings = (s) => write(KEYS.SETTINGS, s);

export const loadProfile = () => ({
  contributorId: getOrCreateContributorId(),
  name: 'Explorer',
  bio: '',
  joinedAt: new Date().toISOString(),
  ...read(KEYS.PROFILE, {}),
});

export const saveProfile = (p) => write(KEYS.PROFILE, p);
