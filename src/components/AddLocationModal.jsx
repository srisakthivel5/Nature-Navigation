import React, { useState, useEffect } from 'react';
import { X, Upload, MapPin, Check } from 'lucide-react';
import { CATEGORIES } from '../data/demoData';

export function AddLocationModal({
  open,
  initialCoords,
  onClose,
  onSubmit,
  onRequestMapPick,
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('drinking_water');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState(initialCoords?.lat?.toFixed(5) || '11.07780');
  const [lng, setLng] = useState(initialCoords?.lng?.toFixed(5) || '76.98970');
  const [openingHours, setOpeningHours] = useState('');
  const [isFree, setIsFree] = useState(true);
  const [hasSeating, setHasSeating] = useState(false);
  const [wheelchairAccessible, setWheelchairAccessible] = useState(false);
  const [waterAvailable, setWaterAvailable] = useState('Water available (observed)');
  const [shadeAvailable, setShadeAvailable] = useState('Partial shade');
  const [imageData, setImageData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialCoords) {
      setLat(initialCoords.lat.toFixed(5));
      setLng(initialCoords.lng.toFixed(5));
    }
  }, [initialCoords]);

  useEffect(() => {
    const paidCats = ['coconut_stall', 'juice_stall', 'buttermilk_stall', 'sugarcane_stall'];
    setIsFree(!paidCats.includes(category));
  }, [category]);

  if (!open) return null;

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Please choose an image smaller than 2.5 MB for local browser storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageData(reader.result);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const parsedLat = parseFloat(lat);
    const parsedLng = parseFloat(lng);
    if (!name.trim()) {
      setError('Please enter a location name.');
      return;
    }
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setError('Please provide valid numeric latitude and longitude coordinates.');
      return;
    }
    const cat = CATEGORIES[category];
    const newLoc = {
      id: `comm-${Date.now()}`,
      name: name.trim(),
      category,
      group: cat?.group || 'nature',
      lat: parsedLat,
      lng: parsedLng,
      latitude: parsedLat,
      longitude: parsedLng,
      is_free: isFree,
      opening_hours: openingHours.trim() || 'Not specified',
      has_seating: hasSeating,
      wheelchair_accessible: wheelchairAccessible,
      description: description.trim() || 'Added by a community explorer.',
      openingHours: openingHours.trim() || 'Not specified',
      waterAvailable,
      seatingAvailable: hasSeating ? 'Seating available' : 'Standing / not listed',
      shadeAvailable,
      accessibility: wheelchairAccessible ? 'Wheelchair accessible' : 'Not specified',
      liveWaterStatus: waterAvailable.toLowerCase().includes('available') ? 'available' : null,
      liveOpenStatus: 'open',
      verificationStatus: 'Community Added',
      source: 'Community Contribution (GeoJSON Local)',
      isDemo: false,
      lastUpdated: new Date().toISOString(),
      image: imageData,
      facilities: [
        cat?.label || category,
        isFree ? 'Free' : 'Paid',
        hasSeating ? 'Seating' : null,
        wheelchairAccessible ? 'Wheelchair Accessible' : null,
      ].filter(Boolean),
    };
    onSubmit(newLoc);
    setName('');
    setDescription('');
    setOpeningHours('');
    setImageData(null);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1200] bg-[#103B2D]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#174C38]/15 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto nn-scroll">
        <div className="sticky top-0 bg-white border-b border-[#174C38]/10 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#202B25]">Add a Cooling Point</h2>
            <p className="text-xs text-[#68756C]">
              New submissions start as{' '}
              <span className="font-semibold text-[#6F4F32]">Community Added</span> until checked locally.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#68756C] hover:bg-[#F7F6EF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#F9E5E4] border border-[#E7A9A6] text-xs font-medium text-[#84201B]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#202B25] mb-1.5">
              Location Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Temple Free Water ATM / Corner Juice Bar"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#174C38]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C38]/30"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#174C38]/20 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#174C38]/30"
              >
                <optgroup label="1. Free Drinking Water">
                  <option value="drinking_water">Public Kiosk / Temple / NGO Water</option>
                  <option value="ro_refill">RO Station / Water ATM</option>
                </optgroup>
                <optgroup label="2. Shade &amp; Rest">
                  <option value="park">Park / Dense Tree Canopy</option>
                  <option value="garden">Public Garden</option>
                  <option value="shaded_rest">Shaded Bus Shelter / Gazebo / Bench</option>
                  <option value="lakeside">Lakeside Spot</option>
                  <option value="walking_path">Shaded Walking Path</option>
                </optgroup>
                <optgroup label="3. AC Public Cooling Shelters">
                  <option value="ac_shelter">AC Library / Hall / Metro / Mall</option>
                </optgroup>
                <optgroup label="4. Affordable Hydration Vendors">
                  <option value="juice_stall">Fruit Juice Bar</option>
                  <option value="coconut_stall">Tender Coconut Stall</option>
                  <option value="buttermilk_stall">Buttermilk / Neer Mor Stall</option>
                  <option value="sugarcane_stall">Sugarcane Juice Vendor</option>
                </optgroup>
                <optgroup label="5. Health &amp; ORS">
                  <option value="health_ors">PHC / Clinic with ORS Packets</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202B25] mb-1.5">
                Opening Hours
              </label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="e.g., 07:00 AM – 06:00 PM"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#174C38]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C38]/30"
              />
            </div>
          </div>

          {/* Standard Boolean Schema Checkboxes */}
          <div className="p-3.5 rounded-xl bg-[#F7F6EF] border border-[#174C38]/12 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-[#202B25] cursor-pointer">
              <input
                type="checkbox"
                checked={isFree}
                onChange={(e) => setIsFree(e.target.checked)}
                className="w-4 h-4 accent-[#174C38]"
              />
              Free access
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-[#202B25] cursor-pointer">
              <input
                type="checkbox"
                checked={hasSeating}
                onChange={(e) => setHasSeating(e.target.checked)}
                className="w-4 h-4 accent-[#174C38]"
              />
              Has seating
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-[#202B25] cursor-pointer">
              <input
                type="checkbox"
                checked={wheelchairAccessible}
                onChange={(e) => setWheelchairAccessible(e.target.checked)}
                className="w-4 h-4 accent-[#174C38]"
              />
              Wheelchair accessible
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#202B25] mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Helpful landmark details, shade timing, ORS or bottle refill notes..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#174C38]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C38]/30 resize-none"
            />
          </div>

          {/* Coordinates */}
          <div className="p-3.5 rounded-xl bg-[#F7F6EF] border border-[#174C38]/12 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#202B25]">Coordinates</span>
              {onRequestMapPick && (
                <button
                  type="button"
                  onClick={onRequestMapPick}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Pick on Map
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#68756C] mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 bg-white text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#68756C] mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 bg-white text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#202B25] mb-1">
                Water / Supply Status
              </label>
              <select
                value={waterAvailable}
                onChange={(e) => setWaterAvailable(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#174C38]/20 text-xs bg-white"
              >
                <option>Water available (observed)</option>
                <option>RO refill observed</option>
                <option>Paid fresh drink vendor</option>
                <option>ORS packets confirmed</option>
                <option>Dry / temporarily empty</option>
                <option>Not confirmed</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202B25] mb-1">
                Shade / Cooling Type
              </label>
              <select
                value={shadeAvailable}
                onChange={(e) => setShadeAvailable(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#174C38]/20 text-xs bg-white"
              >
                <option>Indoor AC cooling</option>
                <option>Heavy tree canopy</option>
                <option>Covered shelter / awning</option>
                <option>Partial shade</option>
                <option>No shade</option>
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border border-dashed border-[#174C38]/30 bg-[#F7F6EF]/60 hover:bg-[#DCE8D8]/30 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-[#174C38]" />
              <span className="text-xs font-medium text-[#202B25]">
                {imageData ? 'Photo attached (click to change)' : 'Upload photo (max 2.5 MB)'}
              </span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
            {imageData && (
              <div className="mt-2 relative w-28 h-18 rounded-lg overflow-hidden border border-[#174C38]/15">
                <img src={imageData} alt="Uploaded preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#68756C] hover:bg-[#F7F6EF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
            >
              <Check className="w-4 h-4" />
              Submit Cooling Point
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
