import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Clock, Upload } from 'lucide-react';

export function UpdateLocationModal({ facility, onClose, onSaveUpdate }) {
  const [action, setAction] = useState('confirm');
  const [openingHours, setOpeningHours] = useState(facility?.openingHours || '');
  const [waterAvailable, setWaterAvailable] = useState(facility?.waterAvailable || '');
  const [note, setNote] = useState('');
  const [imageData, setImageData] = useState(null);

  if (!facility) return null;

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 2.5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => setImageData(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const patch = {
      lastUpdated: new Date().toISOString(),
      lastNote: note.trim() || undefined,
    };
    if (action === 'confirm') {
      patch.verificationStatus = 'Recently Confirmed';
      patch.reportedClosed = false;
    } else if (action === 'hours') {
      patch.openingHours = openingHours.trim() || facility.openingHours;
      patch.waterAvailable = waterAvailable.trim() || facility.waterAvailable;
      patch.verificationStatus = 'Recently Confirmed';
    } else if (action === 'incorrect') {
      patch.verificationStatus = 'Pending Verification';
    } else if (action === 'closed') {
      patch.reportedClosed = true;
      patch.verificationStatus = 'Pending Verification';
    }
    if (imageData) {
      patch.image = imageData;
    }
    onSaveUpdate(facility.id, patch, action);
    onClose();
  };

  const options = [
    { id: 'confirm', label: 'Confirm still exists', icon: CheckCircle2, desc: 'Updates status to Recently Confirmed.' },
    { id: 'hours', label: 'Update hours / availability', icon: Clock, desc: 'Share observed timings or water status.' },
    { id: 'incorrect', label: 'Report incorrect info', icon: AlertTriangle, desc: 'Marks entry for re-verification.' },
    { id: 'closed', label: 'Report closed location', icon: AlertTriangle, desc: 'Flags this spot as currently closed.' },
  ];

  return (
    <div className="fixed inset-0 z-[1200] bg-[#103B2D]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#174C38]/15 shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto nn-scroll">
        <div className="px-6 py-4 border-b border-[#174C38]/10 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#202B25]">Update Location Info</h2>
            <p className="text-xs text-[#68756C] truncate max-w-xs">{facility.name}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-[#68756C] hover:bg-[#F7F6EF]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {options.map((opt) => {
              const Icon = opt.icon;
              const active = action === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setAction(opt.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#174C38] bg-[#DCE8D8]/45'
                      : 'border-[#174C38]/15 hover:bg-[#F7F6EF]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#202B25]">
                    <Icon className="w-4 h-4 text-[#174C38]" />
                    {opt.label}
                  </div>
                  <p className="text-[11px] text-[#68756C] mt-1">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          {action === 'hours' && (
            <div className="space-y-3 p-3.5 rounded-xl bg-[#F7F6EF] border border-[#174C38]/12">
              <div>
                <label className="block text-xs font-semibold text-[#202B25] mb-1">
                  Updated Opening Hours
                </label>
                <input
                  type="text"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202B25] mb-1">
                  Water / Availability Note
                </label>
                <input
                  type="text"
                  value={waterAvailable}
                  onChange={(e) => setWaterAvailable(e.target.value)}
                  placeholder="e.g., Working tap observed today at 10 AM"
                  className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 bg-white text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#202B25] mb-1">
              Optional Note
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Share what you observed..."
              className="w-full px-3 py-2 rounded-lg border border-[#174C38]/20 text-sm resize-none"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-[#174C38]/25 bg-[#F7F6EF]/60 cursor-pointer text-xs font-medium text-[#202B25]">
              <Upload className="w-4 h-4 text-[#174C38]" />
              {imageData ? 'Updated photo attached' : 'Attach updated photograph (optional)'}
              <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-[#68756C] hover:bg-[#F7F6EF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold"
            >
              Save Update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
