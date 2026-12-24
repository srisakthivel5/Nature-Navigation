import React, { useState } from 'react';
import {
  ArrowLeft,
  LocateFixed,
  MapPin,
  Upload,
  Check,
  Trees,
  Droplets,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { NATURE_CATEGORIES, HYDRATION_CATEGORIES, ALL_CATEGORIES } from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import { reverseGeocode } from '../services/api';

export function AddFacilityScreen({
  contributorId,
  initialLocation = null,
  onCancel,
  onRequestPinOnMap,
  onSubmit,
}) {
  const [step, setStep] = useState(1); // 1 Location | 2 Category | 3 Details | 4 Review
  const [loc, setLoc] = useState(initialLocation);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const [group, setGroup] = useState('hydration');
  const [category, setCategory] = useState('');
  const [catErr, setCatErr] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [accessibility, setAccessibility] = useState('public');
  const [waterAvailable, setWaterAvailable] = useState('available');
  const [seatingAvailable, setSeatingAvailable] = useState(false);
  const [shadeAvailable, setShadeAvailable] = useState('partial');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [formErr, setFormErr] = useState('');

  // Keep synced when returning from SelectLocationScreen
  React.useEffect(() => {
    if (initialLocation) setLoc(initialLocation);
  }, [initialLocation]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported on this device.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const info = await reverseGeocode(lat, lng);
          setLoc(info);
        } catch {
          setLoc({ lat, lng, name: 'Current GPS Location', displayName: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
        } finally {
          setGpsLoading(false);
        }
      },
      () => {
        setGpsError('Location permission denied. Please pin manually on the map.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setFormErr('Photo must be under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result);
      setFormErr('');
    };
    reader.readAsDataURL(file);
  };

  const handleFinalSubmit = () => {
    const pickedCat = ALL_CATEGORIES[category];
    const submission = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      category: category || 'drinking_water_tap',
      group: pickedCat?.group || group,
      lat: Number(loc.lat),
      lng: Number(loc.lng),
      address: loc.displayName || loc.name || null,
      description: description.trim() || 'User-submitted real-world location.',
      openingHours: openingHours.trim() || null,
      accessibility,
      waterAvailable: group === 'hydration' ? waterAvailable : null,
      seatingAvailable,
      shadeAvailable,
      additionalInfo: notes.trim() || null,
      photo,
      contributorId,
      submittedAt: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
      verificationStatus: 'pending_verification', // Never auto-verified!
      dataClass: 'user_contributed',
      source: 'User Contribution (Pending Verification)',
    };
    onSubmit(submission);
  };

  const categoryPool = group === 'nature' ? Object.values(NATURE_CATEGORIES) : Object.values(HYDRATION_CATEGORIES);

  return (
    <div className="fixed inset-0 z-[1260] bg-[#F7F6EF] flex flex-col">
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => (step > 1 ? setStep(step - 1) : onCancel())}
            aria-label="Back"
            className="w-9 h-9 rounded-lg hover:bg-[#F7F6EF] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-sm font-bold text-[#202B25]">Add Facility</h1>
            <p className="text-[11px] text-[#68756C]">Step {step} of 4</p>
          </div>
        </div>
        <button onClick={onCancel} className="text-xs font-semibold text-[#68756C]">
          Cancel
        </button>
      </header>

      {/* Progress Hairline */}
      <div className="h-1 bg-[#DCE8D8]">
        <div
          className="h-full bg-[#174C38] transition-all duration-300"
          style={{ width: `${(step / 4) * 100}%` }}
        />
      </div>

      <div className="flex-1 overflow-y-auto nn-scroll p-4 max-w-xl w-full mx-auto space-y-4">
        {/* STEP 1: Select Location */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#202B25]">Select Exact Location</h2>
            <p className="text-xs text-[#68756C]">
              Use your device GPS or tap directly on the live OpenStreetMap to drop a pin.
            </p>

            <button
              onClick={handleUseGps}
              disabled={gpsLoading}
              className="w-full p-4 rounded-xl bg-white border border-[#174C38]/16 hover:border-[#2B87B3] flex items-center gap-3 text-left transition-colors"
            >
              <span className="w-10 h-10 rounded-lg bg-[#E3F2F8] text-[#155D80] flex items-center justify-center shrink-0">
                {gpsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LocateFixed className="w-5 h-5" />}
              </span>
              <div className="flex-1">
                <div className="text-sm font-bold text-[#202B25]">Use Current GPS Location</div>
                <div className="text-xs text-[#68756C]">Retrieves real coordinates from this device</div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#68756C]" />
            </button>

            <button
              onClick={() => onRequestPinOnMap(loc)}
              className="w-full p-4 rounded-xl bg-white border border-[#174C38]/16 hover:border-[#174C38] flex items-center gap-3 text-left transition-colors"
            >
              <span className="w-10 h-10 rounded-lg bg-[#DCE8D8] text-[#174C38] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-bold text-[#202B25]">Pin Location Manually</div>
                <div className="text-xs text-[#68756C]">Tap &amp; drag a marker anywhere on the map</div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#68756C]" />
            </button>

            {gpsError && (
              <p className="text-xs text-[#84201B] bg-[#F9E5E4] p-3 rounded-lg">{gpsError}</p>
            )}

            {loc && (
              <div className="p-3.5 rounded-xl bg-[#DCE8D8]/45 border border-[#174C38]/20 text-xs space-y-1">
                <div className="font-bold text-[#174C38]">Selected Location</div>
                <div className="text-[#202B25] font-medium">{loc.name}</div>
                <div className="font-mono text-[11px] text-[#68756C]">
                  {Number(loc.lat).toFixed(6)}, {Number(loc.lng).toFixed(6)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Category (all 6 groups with custom facility icons) */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#202B25]">Select Category &amp; Map Icon</h2>
            <p className="text-xs text-[#68756C]">
              Tap the exact icon you want displayed on the map for this facility.
            </p>
            {catErr && (
              <div className="p-2.5 rounded-lg bg-[#F9E5E4] text-xs text-[#84201B] font-medium">{catErr}</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setGroup('hydration');
                  if (category && ALL_CATEGORIES[category]?.group !== 'hydration') setCategory('');
                  setCatErr('');
                }}
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                  group === 'hydration'
                    ? 'bg-[#E3F2F8] border-[#2B87B3] text-[#155D80]'
                    : 'bg-white border-[#174C38]/15 text-[#68756C]'
                }`}
              >
                <Droplets className="w-4 h-4" /> Water, Drinks &amp; Health
              </button>
              <button
                onClick={() => {
                  setGroup('nature');
                  if (category && ALL_CATEGORIES[category]?.group !== 'nature') setCategory('');
                  setCatErr('');
                }}
                className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                  group === 'nature'
                    ? 'bg-[#DCE8D8] border-[#174C38] text-[#174C38]'
                    : 'bg-white border-[#174C38]/15 text-[#68756C]'
                }`}
              >
                <Trees className="w-4 h-4" /> Outdoor, AC &amp; Amenities
              </button>
            </div>

            {category && ALL_CATEGORIES[category] && (
              <div className="p-3 rounded-xl bg-white border border-[#174C38]/25 flex items-center gap-3 shadow-xs">
                <span className="w-10 h-10 rounded-full bg-white border-[3px] border-[#174C38] flex items-center justify-center shadow-sm shrink-0">
                  <CategoryIcon category={category} className="w-6 h-6" />
                </span>
                <div className="text-xs min-w-0">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#174C38]">Selected map icon</div>
                  <div className="font-bold text-[#202B25] truncate">{ALL_CATEGORIES[category].label}</div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categoryPool.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setCategory(c.id);
                      setCatErr('');
                    }}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-2 text-center transition-colors relative ${
                      active ? 'border-[#174C38] bg-white shadow-sm ring-1 ring-[#174C38]/25' : 'border-[#174C38]/12 bg-white/80 hover:bg-white'
                    }`}
                  >
                    <CategoryIcon category={c.id} className="w-11 h-11" />
                    <span className="text-[11px] font-semibold text-[#202B25] leading-tight">{c.label}</span>
                    {active && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#174C38] text-white flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: Details */}
        {step === 3 && (
          <div className="space-y-3.5">
            <h2 className="text-lg font-bold text-[#202B25]">Facility Details</h2>
            {formErr && (
              <div className="p-2.5 rounded-lg bg-[#F9E5E4] text-xs text-[#84201B]">{formErr}</div>
            )}
            <div>
              <label className="text-xs font-semibold text-[#202B25] block mb-1">
                Facility Name *
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Bus Stand Free RO Tap"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#174C38]/18 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#202B25] block mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Landmark clues, shade timing, refill details..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-[#174C38]/18 text-sm resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#202B25] block mb-1">
                  Opening Hours
                </label>
                <input
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#174C38]/18 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#202B25] block mb-1">
                  Accessibility
                </label>
                <select
                  value={accessibility}
                  onChange={(e) => setAccessibility(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#174C38]/18 text-xs"
                >
                  <option value="public">Public access</option>
                  <option value="private">Private / Restricted</option>
                </select>
              </div>
            </div>

            {group === 'hydration' && (
              <div>
                <label className="text-xs font-semibold text-[#202B25] block mb-1">
                  Drinking Water Status
                </label>
                <select
                  value={waterAvailable}
                  onChange={(e) => setWaterAvailable(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#174C38]/18 text-xs"
                >
                  <option value="available">Water observed available</option>
                  <option value="unverified">Unverified / unsure</option>
                  <option value="dry">Currently dry</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-[#174C38]/15 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={seatingAvailable}
                  onChange={(e) => setSeatingAvailable(e.target.checked)}
                  className="w-4 h-4 accent-[#174C38]"
                />
                Seating available
              </label>
              <select
                value={shadeAvailable}
                onChange={(e) => setShadeAvailable(e.target.value)}
                className="px-3 py-2 rounded-lg bg-white border border-[#174C38]/18 text-xs"
              >
                <option value="heavy">Heavy shade</option>
                <option value="partial">Partial shade</option>
                <option value="none">Little / no shade</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#202B25] block mb-1">
                Additional Info
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Wheelchair ramp, reusable bottle needed, etc."
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#174C38]/18 text-xs"
              />
            </div>

            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-[#174C38]/30 bg-white text-xs font-medium text-[#202B25] cursor-pointer">
              <Upload className="w-4 h-4 text-[#174C38]" />
              {photo ? 'Photo attached (tap to replace)' : 'Attach optional photo (max 2.5 MB)'}
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
            {photo && (
              <img src={photo} alt="Preview" className="w-28 h-20 object-cover rounded-lg border" />
            )}
          </div>
        )}

        {/* STEP 4: Review & Submit */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#202B25]">Review Submission</h2>
            <div className="bg-white rounded-xl border border-[#174C38]/15 p-4 space-y-3 text-xs">
              {photo && <img src={photo} alt="Preview" className="w-full h-36 object-cover rounded-lg" />}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-white border-[3px] border-[#174C38] flex items-center justify-center shadow-sm shrink-0">
                    <CategoryIcon category={category} className="w-6 h-6" />
                  </span>
                  <span className="font-bold text-base text-[#202B25] truncate">{name}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#FBF3DC] text-[#7D5906] text-[10px] font-semibold shrink-0">
                  Pending verification
                </span>
              </div>
              <dl className="divide-y divide-[#174C38]/10">
                <div className="py-1.5 flex justify-between items-center">
                  <dt className="text-[#68756C]">Map Icon &amp; Category</dt>
                  <dd className="font-medium inline-flex items-center gap-1.5">
                    <CategoryIcon category={category} className="w-4 h-4" />
                    {ALL_CATEGORIES[category]?.label}
                  </dd>
                </div>
                <div className="py-1.5 flex justify-between"><dt className="text-[#68756C]">Coordinates</dt><dd className="font-mono">{Number(loc?.lat).toFixed(5)}, {Number(loc?.lng).toFixed(5)}</dd></div>
                <div className="py-1.5 flex justify-between"><dt className="text-[#68756C]">Access</dt><dd className="capitalize">{accessibility}</dd></div>
                <div className="py-1.5 flex justify-between"><dt className="text-[#68756C]">Hours</dt><dd>{openingHours || 'Not listed'}</dd></div>
              </dl>
              <p className="text-[11px] text-[#68756C] bg-[#F7F6EF] p-2.5 rounded-lg">
                Stored on this device as <strong>Pending verification</strong>. Unverified entries are
                clearly labeled and never shown as confirmed public facilities until reviewed.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Stepper Buttons */}
      <div className="bg-white border-t border-[#174C38]/12 p-3.5">
        <div className="max-w-xl mx-auto flex gap-2">
          {step < 4 ? (
            <button
              onClick={() => {
                if (step === 1 && !loc) {
                  setGpsError('Please select a location using GPS or pin manually.');
                  return;
                }
                if (step === 2 && !category) {
                  setCatErr('Please choose a facility icon / category before continuing.');
                  return;
                }
                if (step === 3 && !name.trim()) {
                  setFormErr('Please enter a facility name.');
                  return;
                }
                setFormErr('');
                setStep(step + 1);
              }}
              className="w-full py-3 rounded-xl bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold"
            >
              Continue
            </button>
          ) : (
            <>
              <button
                onClick={() => setStep(3)}
                className="px-4 py-3 rounded-xl border border-[#174C38]/20 text-sm font-semibold text-[#202B25]"
              >
                Edit
              </button>
              <button
                onClick={handleFinalSubmit}
                className="flex-1 py-3 rounded-xl bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Submit for Verification
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
