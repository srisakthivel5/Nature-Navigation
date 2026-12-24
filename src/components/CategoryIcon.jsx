import React from 'react';
import { MapPin } from 'lucide-react';
import { ALL_CATEGORIES } from '../data/categories';

// Maps every category key to its exact custom cropped PNG icon from /public/icons/
export function getCategoryIconUrl(category) {
  const cat = ALL_CATEGORIES[category];
  if (cat?.icon) return cat.icon;
  const fallbackMap = {
    drinking_water: '/icons/water-kiosk.png',
    ro_refill: '/icons/ro-station.png',
    coconut_stall: '/icons/tender-coconut.png',
    juice_stall: '/icons/fruit-juice.png',
    buttermilk_stall: '/icons/fruit-juice.png',
    sugarcane_stall: '/icons/fruit-juice.png',
    shaded_rest: '/icons/shaded-seating.png',
    ac_shelter: '/icons/library.png',
    health_ors: '/icons/hospital.png',
    walking_path: '/icons/tree-canopy.png',
  };
  return fallbackMap[category] || null;
}

export function CategoryIcon({ category, className = 'w-6 h-6', alt = '' }) {
  const url = getCategoryIconUrl(category);
  if (!url) {
    return <MapPin className={className} />;
  }
  const label = alt || ALL_CATEGORIES[category]?.label || 'Facility';
  return (
    <img
      src={url}
      alt={label}
      className={`${className} object-contain rounded-md select-none pointer-events-none`}
      loading="lazy"
      draggable={false}
    />
  );
}

// Inline HTML string for Leaflet divIcon markers using the exact custom facility icons
export function getCategorySvgString(category) {
  const url = getCategoryIconUrl(category);
  if (url) {
    return `<img src="${url}" alt="" style="width:24px;height:24px;object-fit:contain;border-radius:6px;display:block;pointer-events:none;" />`;
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#174C38" stroke-width="2.2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
}
