import React, { useState } from 'react';
import {
  Award,
  Heart,
  MapPin,
  Droplets,
  Trees,
  Edit2,
  Check,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { ACHIEVEMENTS, CATEGORIES } from '../data/demoData';
import { CategoryIcon } from './CategoryIcon';
import { formatDateShort } from '../utils/geo';

export function PassportPage({
  profile,
  onSaveProfile,
  allFacilities,
  favourites,
  discovered,
  communityLocations,
  onOpenOnMap,
  onToggleFavourite,
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftArea, setDraftArea] = useState(profile.homeArea);
  const [draftBio, setDraftBio] = useState(profile.bio);

  const favFacilities = allFacilities.filter((f) => favourites.includes(f.id));
  const favNature = favFacilities.filter((f) => f.group === 'nature');
  const favHydration = favFacilities.filter((f) => f.group === 'hydration');

  const discoveredItems = discovered
    .map((d) => ({
      ...d,
      facility: allFacilities.find((f) => f.id === d.id),
    }))
    .filter((d) => d.facility);

  const stats = {
    discoveredCount: discovered.length,
    hydrationCount: discoveredItems.filter((d) => d.facility.group === 'hydration').length + favHydration.length,
    favouritesCount: favourites.length,
    contributionsCount: communityLocations.length,
  };

  const handleSave = () => {
    onSaveProfile({
      ...profile,
      name: draftName.trim() || 'Local Explorer',
      homeArea: draftArea.trim() || 'Bengaluru',
      bio: draftBio.trim(),
    });
    setEditing(false);
  };

  return (
    <main className="min-h-screen bg-[#F7F6EF]">
      {/* Profile Banner */}
      <section className="bg-[#103B2D] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-5">
              <div className="w-16 h-16 rounded-2xl bg-[#79A96B]/25 border border-[#79A96B]/40 flex items-center justify-center shrink-0">
                <Compass className="w-8 h-8 text-[#DCE8D8]" />
              </div>

              {editing ? (
                <div className="space-y-2 w-full max-w-md">
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/10 border border-white/25 text-white text-sm"
                    placeholder="Your explorer name"
                  />
                  <input
                    value={draftArea}
                    onChange={(e) => setDraftArea(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/10 border border-white/25 text-white text-xs"
                    placeholder="Home neighbourhood"
                  />
                  <input
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-white/10 border border-white/25 text-white text-xs"
                    placeholder="Short note"
                  />
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={handleSave}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#79A96B] text-[#103B2D] text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Save
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#79A96B] font-semibold">
                    My Nature Passport
                  </p>
                  <div className="flex items-center gap-3 mt-1">
                    <h1 className="text-2xl sm:text-3xl font-bold">{profile.name}</h1>
                    <button
                      onClick={() => setEditing(true)}
                      aria-label="Edit profile"
                      className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#DCE8D8]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-[#DCE8D8]/85 mt-1">{profile.bio}</p>
                  <p className="text-xs text-[#DCE8D8]/60 mt-1.5">
                    {profile.homeArea} · Exploring since {formatDateShort(profile.joinedAt)}
                  </p>
                </div>
              )}
            </div>

            {/* Clean Passport Summary */}
            <div className="grid grid-cols-3 gap-6 border-t md:border-t-0 md:border-l border-white/15 pt-5 md:pt-0 md:pl-8">
              <div>
                <div className="text-2xl font-bold tabular-nums">{discovered.length}</div>
                <div className="text-xs text-[#DCE8D8]/75">Discovered</div>
              </div>
              <div>
                <div className="text-2xl font-bold tabular-nums">{favourites.length}</div>
                <div className="text-xs text-[#DCE8D8]/75">Saved Spots</div>
              </div>
              <div>
                <div className="text-2xl font-bold tabular-nums">{communityLocations.length}</div>
                <div className="text-xs text-[#DCE8D8]/75">Added</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Achievements */}
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Award className="w-5 h-5 text-[#174C38]" />
            <h2 className="text-xl font-bold text-[#202B25]">Exploration Stamps</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = ach.req(stats);
              return (
                <div
                  key={ach.id}
                  className={`rounded-xl p-4 border transition-colors ${
                    unlocked
                      ? 'bg-white border-[#174C38]/30'
                      : 'bg-[#F7F6EF] border-[#174C38]/12 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                        unlocked
                          ? 'bg-[#DCE8D8] border-[#174C38]/30 text-[#174C38]'
                          : 'bg-white border-[#174C38]/15 text-[#68756C]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-[#68756C]">
                      {ach.progress(stats)}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#202B25]">{ach.title}</h3>
                  <p className="text-xs text-[#68756C] mt-1 leading-snug">{ach.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Saved Nature & Hydration Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section className="bg-white rounded-xl border border-[#174C38]/12 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#202B25] inline-flex items-center gap-2">
                <Trees className="w-4 h-4 text-[#174C38]" />
                Saved Nature Spaces ({favNature.length})
              </h2>
            </div>
            {favNature.length === 0 ? (
              <p className="text-xs text-[#68756C]">
                Heart any park, garden, or shaded bench to save it here.
              </p>
            ) : (
              <div className="space-y-3">
                {favNature.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-lg border border-[#174C38]/10 hover:bg-[#F7F6EF]/70 transition-colors"
                  >
                    <img
                      src={item.image || '/images/garden-walkway.jpg'}
                      alt={item.name}
                      className="w-14 h-14 rounded-lg object-cover shrink-0 bg-[#DCE8D8]"
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={() => onOpenOnMap(item.id)}
                        className="text-sm font-semibold text-[#202B25] hover:text-[#174C38] truncate block text-left"
                      >
                        {item.name}
                      </button>
                      <p className="text-xs text-[#68756C]">
                        {CATEGORIES[item.category]?.label}
                      </p>
                    </div>
                    <button
                      onClick={() => onToggleFavourite(item.id)}
                      className="p-2 text-[#174C38]"
                      aria-label="Remove favourite"
                    >
                      <Heart className="w-4 h-4" fill="currentColor" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-xl border border-[#174C38]/12 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#202B25] inline-flex items-center gap-2">
                <Droplets className="w-4 h-4 text-[#399BC5]" />
                Saved Hydration Points ({favHydration.length})
              </h2>
            </div>
            {favHydration.length === 0 ? (
              <p className="text-xs text-[#68756C]">
                Save favourite water refill stations, coconut carts, or juice stalls.
              </p>
            ) : (
              <div className="space-y-3">
                {favHydration.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-lg border border-[#174C38]/10 hover:bg-[#E3F2F8]/35 transition-colors"
                  >
                    <img
                      src={item.image || '/images/water-station.jpg'}
                      alt={item.name}
                      className="w-14 h-14 rounded-lg object-cover shrink-0 bg-[#E3F2F8]"
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={() => onOpenOnMap(item.id)}
                        className="text-sm font-semibold text-[#202B25] hover:text-[#1D5E7E] truncate block text-left"
                      >
                        {item.name}
                      </button>
                      <p className="text-xs text-[#68756C]">
                        {CATEGORIES[item.category]?.label}
                      </p>
                    </div>
                    <button
                      onClick={() => onToggleFavourite(item.id)}
                      className="p-2 text-[#2B87B3]"
                      aria-label="Remove favourite"
                    >
                      <Heart className="w-4 h-4" fill="currentColor" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Discovered Journal */}
        <section className="bg-white rounded-xl border border-[#174C38]/12 p-6">
          <h2 className="text-base font-bold text-[#202B25] mb-4">
            Visited &amp; Discovered Log ({discoveredItems.length})
          </h2>
          {discoveredItems.length === 0 ? (
            <p className="text-xs text-[#68756C]">
              Open any spot on the map and tap &ldquo;Mark Visited&rdquo; to log it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {discoveredItems.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => onOpenOnMap(entry.facility.id)}
                  className="text-left p-3.5 rounded-lg border border-[#174C38]/10 hover:border-[#174C38]/30 bg-[#F7F6EF]/50 transition-colors flex items-start gap-3"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#DCE8D8] text-[#174C38] flex items-center justify-center shrink-0">
                    <CategoryIcon category={entry.facility.category} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#202B25] truncate">
                      {entry.facility.name}
                    </p>
                    <p className="text-[11px] text-[#68756C] mt-0.5">
                      Visited {formatDateShort(entry.visitedAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="text-center">
          <button
            onClick={() => onOpenOnMap(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#174C38] hover:underline"
          >
            <MapPin className="w-4 h-4" />
            Explore Map to Discover More Places
          </button>
        </div>
      </div>
    </main>
  );
}
