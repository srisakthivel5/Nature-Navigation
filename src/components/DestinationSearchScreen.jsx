import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Search,
  LocateFixed,
  MapPin,
  Loader2,
  X,
  Clock,
  Navigation,
  AlertCircle,
} from 'lucide-react';
import { searchDestinations } from '../services/api';

export function DestinationSearchScreen({
  fromLocation,
  toLocation,
  nearCoords,
  recentSearches,
  initialField = 'to',
  onClose,
  onSelectFrom,
  onSelectTo,
  onUseGpsForFrom,
  onPickOnMap,
}) {
  const [activeField, setActiveField] = useState(initialField);
  const [fromText, setFromText] = useState(fromLocation?.name || '');
  const [toText, setToText] = useState(toLocation?.name || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const query = activeField === 'from' ? fromText : toText;

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed === 'Current GPS Location') {
      setResults([]);
      setError('');
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const rows = await searchDestinations(trimmed, nearCoords);
        setResults(rows);
      } catch (err) {
        setError(err.message || 'Location search failed. Check your internet connection.');
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, nearCoords]);

  const handleChoose = (place) => {
    if (activeField === 'from') {
      setFromText(place.name);
      onSelectFrom(place);
      if (!toLocation) {
        setActiveField('to');
      } else {
        onClose();
      }
    } else {
      setToText(place.name);
      onSelectTo(place);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] bg-[#F7F6EF] flex flex-col">
      {/* Top Search Header */}
      <div className="bg-white border-b border-[#174C38]/12 px-3 pt-3 pb-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            aria-label="Back to map"
            className="w-9 h-9 rounded-lg hover:bg-[#F7F6EF] flex items-center justify-center text-[#202B25] shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-[#202B25]">
            {activeField === 'from' ? 'Choose starting location' : 'Where to?'}
          </span>
        </div>

        <div className="space-y-2 pl-2 pr-1">
          {/* From */}
          <div
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border transition-colors ${
              activeField === 'from'
                ? 'border-[#2B87B3] bg-[#E3F2F8]/35'
                : 'border-[#174C38]/15 bg-[#F7F6EF]'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#2B87B3] shrink-0" />
            <input
              type="text"
              autoFocus={initialField === 'from'}
              value={fromText}
              onFocus={() => setActiveField('from')}
              onChange={(e) => setFromText(e.target.value)}
              placeholder="Search starting point (From)"
              className="flex-1 bg-transparent text-sm text-[#202B25] placeholder-[#68756C] focus:outline-none min-w-0"
            />
            {fromText && (
              <button
                onClick={() => setFromText('')}
                className="p-0.5 text-[#68756C]"
                aria-label="Clear From"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* To */}
          <div
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border transition-colors ${
              activeField === 'to'
                ? 'border-[#174C38] bg-[#DCE8D8]/30'
                : 'border-[#174C38]/15 bg-[#F7F6EF]'
            }`}
          >
            <Search className="w-4 h-4 text-[#174C38] shrink-0" />
            <input
              type="text"
              autoFocus={initialField === 'to'}
              value={toText}
              onFocus={() => setActiveField('to')}
              onChange={(e) => setToText(e.target.value)}
              placeholder="Search real destination (To)"
              className="flex-1 bg-transparent text-sm text-[#202B25] placeholder-[#68756C] focus:outline-none min-w-0"
            />
            {loading && <Loader2 className="w-4 h-4 animate-spin text-[#174C38]" />}
            {toText && !loading && (
              <button
                onClick={() => setToText('')}
                className="p-0.5 text-[#68756C]"
                aria-label="Clear To"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Actions: Live GPS or Pin on Map */}
        <div className="flex gap-2 pl-2 pr-1">
          <button
            onClick={() => {
              onUseGpsForFrom();
              if (activeField === 'from' && toLocation) onClose();
              else setActiveField('to');
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#E3F2F8] text-[#155D80] text-xs font-semibold hover:bg-[#D5EBF5] transition-colors"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            Use Current GPS
          </button>
          <button
            onClick={() => onPickOnMap(activeField)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#DCE8D8] text-[#174C38] text-xs font-semibold hover:bg-[#CFE1C9] transition-colors"
          >
            <MapPin className="w-3.5 h-3.5" />
            Pin on Map
          </button>
        </div>
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto nn-scroll bg-white">
        {error && (
          <div className="m-4 p-3 rounded-lg bg-[#F9E5E4] border border-[#E7A9A6] text-xs text-[#84201B] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {results.length > 0 ? (
          <div className="divide-y divide-[#174C38]/8">
            <div className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#68756C] bg-[#F7F6EF]">
              OpenStreetMap Live Results
            </div>
            {results.map((r) => (
              <button
                key={r.id}
                onClick={() => handleChoose(r)}
                className="w-full px-4 py-3.5 hover:bg-[#F7F6EF] flex items-start gap-3 text-left transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-[#DCE8D8]/70 text-[#174C38] flex items-center justify-center shrink-0 mt-0.5">
                  <Navigation className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#202B25] truncate">{r.name}</div>
                  <div className="text-xs text-[#68756C] line-clamp-2 mt-0.5">{r.displayName}</div>
                </div>
              </button>
            ))}
          </div>
        ) : query.trim().length >= 2 && !loading ? (
          <div className="p-8 text-center text-sm text-[#68756C]">
            No locations found on OpenStreetMap for &ldquo;{query}&rdquo;. Try adding a city or road name.
          </div>
        ) : (
          <div>
            {recentSearches.length > 0 ? (
              <div className="divide-y divide-[#174C38]/8">
                <div className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#68756C] bg-[#F7F6EF]">
                  Recent Searches
                </div>
                {recentSearches.map((r) => (
                  <button
                    key={`${r.lat}-${r.lng}`}
                    onClick={() => handleChoose(r)}
                    className="w-full px-4 py-3 hover:bg-[#F7F6EF] flex items-start gap-3 text-left"
                  >
                    <Clock className="w-4 h-4 text-[#68756C] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#202B25] truncate">{r.name}</div>
                      <div className="text-xs text-[#68756C] truncate">{r.displayName}</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#202B25]">Search any real place</p>
                <p className="text-xs text-[#68756C] max-w-xs mx-auto leading-relaxed">
                  Powered by live OpenStreetMap Nominatim geocoding. No preset or hardcoded
                  destinations are used.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
