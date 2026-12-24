// Configurable Dynamic Temperature Classification & Heat Safety Monitoring
// NOTE: Initial application display thresholds ONLY — NOT official IMD/government alerts or medical diagnoses.

export const DEFAULT_TEMP_THRESHOLDS = {
  comfortableMax: 20, // < 20°C -> Blue (#3B82F6)
  warmMax: 25,        // 20–24°C -> Green (#16A34A)
  hotMax: 30,         // 25–29°C -> Yellow (#EAB308)
  veryHotMax: 35,     // 30–34°C -> Orange (#EA580C)
  // >= 35°C -> Red (#DC2626)
  alertTemp: 30,
  alertFeelsLike: 33,
};

export const HEAT_LEVEL_ORDER = ['comfortable', 'warm', 'hot', 'very_hot', 'extreme'];

// Safe normalizer if an older saved settings object used old keys
export function normalizeThresholds(raw) {
  if (!raw) return { ...DEFAULT_TEMP_THRESHOLDS };
  return {
    comfortableMax: Number.isFinite(Number(raw.comfortableMax)) ? Number(raw.comfortableMax) : DEFAULT_TEMP_THRESHOLDS.comfortableMax,
    warmMax: Number.isFinite(Number(raw.warmMax)) ? Number(raw.warmMax) : DEFAULT_TEMP_THRESHOLDS.warmMax,
    hotMax: Number.isFinite(Number(raw.hotMax)) ? Number(raw.hotMax) : DEFAULT_TEMP_THRESHOLDS.hotMax,
    veryHotMax: Number.isFinite(Number(raw.veryHotMax)) ? Number(raw.veryHotMax) : DEFAULT_TEMP_THRESHOLDS.veryHotMax,
    alertTemp: Number.isFinite(Number(raw.alertTemp)) ? Number(raw.alertTemp) : DEFAULT_TEMP_THRESHOLDS.alertTemp,
    alertFeelsLike: Number.isFinite(Number(raw.alertFeelsLike)) ? Number(raw.alertFeelsLike) : DEFAULT_TEMP_THRESHOLDS.alertFeelsLike,
  };
}

// NOAA / Steadman Heat Index approximation (°C)
export function computeHeatIndexC(tempC, humidityPct = 50) {
  if (tempC == null || !Number.isFinite(Number(tempC))) return null;
  const T = Number(tempC);
  const R = Math.max(5, Math.min(100, Number(humidityPct ?? 50)));
  if (T < 26.7) return T;

  const Tf = (T * 9) / 5 + 32;
  let HI =
    -42.379 +
    2.04901523 * Tf +
    10.14333127 * R -
    0.22475541 * Tf * R -
    0.00683783 * Tf * Tf -
    0.05481717 * R * R +
    0.00122874 * Tf * Tf * R +
    0.00085282 * Tf * R * R -
    0.00000199 * Tf * Tf * R * R;

  if (R < 13 && Tf >= 80 && Tf <= 112) {
    HI -= ((13 - R) / 4) * Math.sqrt((17 - Math.abs(Tf - 95)) / 17);
  } else if (R > 85 && Tf >= 80 && Tf <= 87) {
    HI += ((R - 85) / 10) * ((87 - Tf) / 5);
  }
  return ((HI - 32) * 5) / 9;
}

// Stull (2011) empirical Wet-Bulb Temperature estimate (°C)
export function computeWetBulbC(tempC, humidityPct = 50) {
  if (tempC == null || !Number.isFinite(Number(tempC))) return null;
  const T = Number(tempC);
  const RH = Math.max(5, Math.min(99, Number(humidityPct ?? 50)));
  return (
    T * Math.atan(0.151977 * Math.pow(RH + 8.313659, 0.5)) +
    Math.atan(T + RH) -
    Math.atan(RH - 1.676331) +
    0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) -
    4.686035
  );
}

export function getHeatLevelMeta(thresholdsRaw) {
  const th = normalizeThresholds(thresholdsRaw);
  return [
    {
      key: 'comfortable',
      label: 'Comfortable',
      shortLabel: 'COMFORTABLE',
      rangeLabel: `Below ${th.comfortableMax}°C`,
      bg: '#3B82F6',
      softBg: '#EFF6FF',
      text: '#1D4ED8',
      border: '#93C5FD',
      contrastText: '#FFFFFF',
      precaution: 'Normal outdoor activities.',
      tips: [
        'Suitable for walking, cycling, and open-air stops.',
        'Carry water for longer journeys as a routine habit.',
      ],
    },
    {
      key: 'warm',
      label: 'Warm',
      shortLabel: 'WARM',
      rangeLabel: `${th.comfortableMax}°C – ${th.warmMax - 1}°C`,
      bg: '#16A34A',
      softBg: '#F0FDF4',
      text: '#15803D',
      border: '#86EFAC',
      contrastText: '#FFFFFF',
      precaution: 'Stay hydrated.',
      tips: [
        'Drink water periodically during outdoor travel.',
        'Prefer shaded paths during midday hours.',
      ],
    },
    {
      key: 'hot',
      label: 'Hot',
      shortLabel: 'HOT',
      rangeLabel: `${th.warmMax}°C – ${th.hotMax - 1}°C`,
      bg: '#EAB308',
      softBg: '#FEFCE8',
      text: '#854D0E',
      border: '#FDE047',
      contrastText: '#1F2937',
      precaution: 'Prefer shaded areas and drink water regularly.',
      tips: [
        'Choose the Coolest Path and plan water refill or coconut stops.',
        'Wear light, breathable clothing and a hat or umbrella.',
      ],
    },
    {
      key: 'very_hot',
      label: 'Very Hot',
      shortLabel: 'VERY HOT',
      rangeLabel: `${th.hotMax}°C – ${th.veryHotMax - 1}°C`,
      bg: '#EA580C',
      softBg: '#FFF7ED',
      text: '#9A3412',
      border: '#FDBA74',
      contrastText: '#FFFFFF',
      precaution: 'Reduce prolonged outdoor exposure.',
      tips: [
        'Take frequent breaks in shaded parks or AC cooling centres.',
        'Rehydrate frequently with water or ORS if sweating heavily.',
      ],
    },
    {
      key: 'extreme',
      label: 'Extreme Heat',
      shortLabel: 'EXTREME HEAT',
      rangeLabel: `${th.veryHotMax}°C and above`,
      bg: '#DC2626',
      softBg: '#FEF2F2',
      text: '#991B1B',
      border: '#FCA5A5',
      contrastText: '#FFFFFF',
      precaution: 'Avoid unnecessary outdoor exposure and follow official local health advisories.',
      tips: [
        'Delay non-essential outdoor trips until cooler morning/evening hours.',
        'Move into AC cooling centres (libraries, halls, malls) or seek medical/PHC support if unwell.',
      ],
    },
  ];
}

// Primary classifier used across dashboard, map markers, badges & filters
export function getTempIndicator(tempC, thresholdsRaw = DEFAULT_TEMP_THRESHOLDS) {
  if (tempC == null || !Number.isFinite(Number(tempC))) {
    return {
      key: 'unknown',
      label: 'Temperature unavailable',
      shortLabel: 'UNAVAILABLE',
      display: '—',
      bg: '#94A3B8',
      softBg: '#F1F5F9',
      text: '#475569',
      border: '#CBD5E1',
      contrastText: '#FFFFFF',
      precaution: 'Live temperature data is currently unavailable for this coordinate.',
      tips: [],
    };
  }
  const th = normalizeThresholds(thresholdsRaw);
  const meta = getHeatLevelMeta(th);
  const t = Number(tempC);

  let chosen = meta[4]; // >= veryHotMax (Extreme Heat)
  if (t < th.comfortableMax) chosen = meta[0];
  else if (t < th.warmMax) chosen = meta[1];
  else if (t < th.hotMax) chosen = meta[2];
  else if (t < th.veryHotMax) chosen = meta[3];

  return {
    ...chosen,
    display: `${Math.round(t)}°C`,
    value: t,
  };
}

// Evaluate additional risk context using feels-like & humidity alongside temperature
export function getAdditionalRiskNote(tempC, feelsLikeC, humidityPct) {
  if (tempC == null || !Number.isFinite(Number(tempC))) return null;
  const notes = [];
  if (feelsLikeC != null && Number(feelsLikeC) - Number(tempC) >= 2.5) {
    notes.push(`Feels ${Math.round(Number(feelsLikeC) - Number(tempC))}°C hotter than air temperature due to humidity/sun.`);
  }
  if (humidityPct != null && Number(humidityPct) >= 70 && Number(tempC) >= 29) {
    notes.push(`High humidity (${Math.round(humidityPct)}%) reduces sweat cooling — perceived heat stress may feel higher.`);
  }
  if (humidityPct != null && Number(humidityPct) <= 25 && Number(tempC) >= 34) {
    notes.push(`Very dry air (${Math.round(humidityPct)}%) increases dehydration risk.`);
  }
  return notes.length ? notes.join(' ') : null;
}

export function getHeatStressLevel(heatIndexC, wetBulbC) {
  const hi = Number(heatIndexC ?? 28);
  const wb = Number(wetBulbC ?? 20);
  if (hi >= 41 || wb >= 30) {
    return {
      key: 'red',
      level: 'Very High Heat Load',
      short: 'Extreme',
      color: '#DC2626',
      softBg: '#FEF2F2',
      text: '#991B1B',
      border: '#FCA5A5',
      advice: 'Avoid unnecessary outdoor exposure and follow official local health advisories.',
    };
  }
  if (hi >= 37 || wb >= 27.5) {
    return {
      key: 'orange',
      level: 'High Heat Load',
      short: 'Very Hot',
      color: '#EA580C',
      softBg: '#FFF7ED',
      text: '#9A3412',
      border: '#FDBA74',
      advice: 'Reduce prolonged outdoor exposure and keep water accessible.',
    };
  }
  if (hi >= 32 || wb >= 24.5) {
    return {
      key: 'yellow',
      level: 'Moderate-High Heat Load',
      short: 'Hot',
      color: '#EAB308',
      softBg: '#FEFCE8',
      text: '#854D0E',
      border: '#FDE047',
      advice: 'Prefer shaded areas and drink water regularly.',
    };
  }
  if (hi >= 27) {
    return {
      key: 'green',
      level: 'Mild Heat Load',
      short: 'Warm',
      color: '#16A34A',
      softBg: '#F0FDF4',
      text: '#15803D',
      border: '#86EFAC',
      advice: 'Stay hydrated during extended outdoor walks.',
    };
  }
  return {
    key: 'blue',
    level: 'Low Outdoor Heat Load',
    short: 'Comfortable',
    color: '#3B82F6',
    softBg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#93C5FD',
    advice: 'Normal outdoor activities.',
  };
}

export function shouldTriggerHeatAlert(weather, thresholdsRaw = DEFAULT_TEMP_THRESHOLDS) {
  if (!weather) return false;
  const th = normalizeThresholds(thresholdsRaw);
  const temp = Number(weather.temperature);
  const feels = Number(weather.feelsLike);
  if (Number.isFinite(temp) && temp >= th.alertTemp) return true;
  if (Number.isFinite(feels) && feels >= th.alertFeelsLike) return true;
  return false;
}
