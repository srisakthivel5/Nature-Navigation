import React from 'react';
import {
  Plus,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { CATEGORIES, VERIFICATION_BADGES } from '../data/demoData';
import { CategoryIcon } from './CategoryIcon';
import { formatDateShort } from '../utils/geo';

export function CommunityPage({
  userLocation,
  communityLocations,
  allFacilities,
  onOpenAddModal,
  onPickOnMap,
  onOpenUpdateModal,
  onOpenOnMap,
}) {
  const recentlyUpdated = allFacilities
    .slice()
    .sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated))
    .slice(0, 8);

  return (
    <main className="min-h-screen bg-[#F7F6EF]">
      <section className="bg-[#FFFFFF] border-b border-[#174C38]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8B6848] mb-2">
                Community-Powered Mapping
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#202B25] leading-tight">
                Help map the shade and water spots mainstream apps miss.
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#68756C] leading-relaxed max-w-2xl">
                Roadside tender coconut carts, neighbourhood RO refill kiosks, tucked-away benches
                and small pocket gardens rarely appear on standard maps. Submissions are stored
                locally on this browser and begin as <strong>Community Added</strong> until verified.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onOpenAddModal({ lat: userLocation.lat, lng: userLocation.lng })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#174C38] hover:bg-[#103B2D] text-white text-sm font-semibold transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add a Missing Location
                </button>
                <button
                  onClick={onPickOnMap}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#174C38]/25 bg-white hover:bg-[#DCE8D8]/40 text-[#174C38] text-sm font-semibold transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  Pick Coordinates on Map
                </button>
              </div>
            </div>

            {/* Verification Ladder Key */}
            <div className="lg:col-span-5 bg-[#F7F6EF] rounded-xl border border-[#174C38]/12 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#174C38]">
                <ShieldCheck className="w-4 h-4" />
                Verification Status Labels
              </div>
              <div className="space-y-2.5 text-xs">
                {[
                  {
                    status: 'Community Added',
                    note: 'Submitted by a user. Never auto-marked as verified.',
                  },
                  {
                    status: 'Pending Verification',
                    note: 'Mapped externally or flagged for re-checking.',
                  },
                  {
                    status: 'Recently Confirmed',
                    note: 'Confirmed working or updated recently by a visitor.',
                  },
                  {
                    status: 'Verified',
                    note: 'Checked across multiple observations with details.',
                  },
                ].map((row) => {
                  const st = VERIFICATION_BADGES[row.status];
                  return (
                    <div key={row.status} className="flex items-start gap-3">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 w-36 text-center"
                        style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                      >
                        {st.label}
                      </span>
                      <span className="text-[#68756C] leading-snug">{row.note}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* User's own added locations */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold text-[#202B25]">
              Your Submitted Locations ({communityLocations.length})
            </h2>
          </div>

          {communityLocations.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-[#174C38]/25 p-8 text-center">
              <p className="text-sm font-medium text-[#202B25]">
                You haven&apos;t added a location yet.
              </p>
              <p className="text-xs text-[#68756C] mt-1">
                Add a drinking water tap, coconut cart, or shaded park bench to see it appear on
                the map immediately.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {communityLocations.map((loc) => {
                const cat = CATEGORIES[loc.category] || { label: loc.category, color: '#174C38' };
                const st =
                  VERIFICATION_BADGES[loc.verificationStatus] ||
                  VERIFICATION_BADGES['Community Added'];
                return (
                  <div
                    key={loc.id}
                    className="bg-white rounded-xl border border-[#174C38]/14 overflow-hidden flex flex-col justify-between"
                  >
                    {loc.image && (
                      <div className="h-36 bg-[#DCE8D8]">
                        <img
                          src={loc.image}
                          alt={loc.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="inline-flex items-center gap-1 text-xs font-semibold"
                            style={{ color: cat.color }}
                          >
                            <CategoryIcon category={loc.category} className="w-3.5 h-3.5" />
                            {cat.label}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-semibold border"
                            style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                          >
                            {st.label}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[#202B25]">{loc.name}</h3>
                        <p className="text-xs text-[#68756C] mt-1">{loc.description}</p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-[#174C38]/10 text-[11px] text-[#68756C]">
                        <span>Added {formatDateShort(loc.lastUpdated)}</span>
                        <button
                          onClick={() => onOpenOnMap(loc.id)}
                          className="font-semibold text-[#174C38] hover:underline"
                        >
                          View on Map
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Directory table to quickly confirm / update / report existing locations */}
        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#202B25]">
              Confirm or Update Existing Locations
            </h2>
            <p className="text-sm text-[#68756C] mt-1">
              Keep local hydration and shade notes accurate by confirming working spots or flagging
              closed ones.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#174C38]/14 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F6EF] border-b border-[#174C38]/12 text-[11px] font-semibold uppercase tracking-wide text-[#68756C]">
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Updated</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#174C38]/8 text-xs">
                  {recentlyUpdated.map((f) => {
                    const cat = CATEGORIES[f.category] || { label: f.category, color: '#174C38' };
                    const st =
                      VERIFICATION_BADGES[f.verificationStatus] ||
                      VERIFICATION_BADGES['Pending Verification'];
                    return (
                      <tr key={f.id} className="hover:bg-[#F7F6EF]/50 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            onClick={() => onOpenOnMap(f.id)}
                            className="font-semibold text-[#202B25] hover:text-[#174C38] text-left"
                          >
                            {f.name}
                          </button>
                          {f.reportedClosed && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-[#F9E5E4] text-[#84201B] text-[10px] font-semibold">
                              Closed
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#68756C]">
                          <span className="inline-flex items-center gap-1.5">
                            <CategoryIcon category={f.category} className="w-3.5 h-3.5" />
                            {cat.label}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap"
                            style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
                          >
                            {f.verificationStatus === 'Pending Verification' ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <CheckCircle2 className="w-3 h-3" />
                            )}
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#68756C] tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDateShort(f.lastUpdated)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => onOpenUpdateModal(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#174C38]/18 bg-white hover:bg-[#DCE8D8]/50 text-[#174C38] font-semibold transition-colors"
                          >
                            <Edit3 className="w-3 h-3" />
                            Update
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
