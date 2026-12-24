import React, { useState } from 'react';
import {
  User,
  Heart,
  CheckCircle2,
  MapPin,
  Settings,
  Edit2,
  Check,
  Plus,
} from 'lucide-react';
import { ALL_CATEGORIES } from '../data/categories';
import { formatDateShort } from '../utils/geo';

export function ProfileScreen({
  profile,
  onSaveProfile,
  submissions,
  favourites,
  visited,
  allFacilities,
  onOpenSettings,
  onOpenContributions,
  onOpenFacility,
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftBio, setDraftBio] = useState(profile.bio || '');

  const favList = allFacilities.filter((f) => favourites.includes(f.id));

  const save = () => {
    onSaveProfile({
      ...profile,
      name: draftName.trim() || 'Explorer',
      bio: draftBio.trim(),
    });
    setEditing(false);
  };

  return (
    <div className="min-h-full bg-[#F7F6EF] pb-20">
      <header className="bg-[#143D2E] text-white px-4 py-6">
        <div className="max-w-2xl mx-auto flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <User className="w-7 h-7 text-[#DCE8D8]" />
            </div>
            {editing ? (
              <div className="space-y-2 flex-1 max-w-xs">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-white/15 border border-white/25 text-white text-sm"
                />
                <input
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="Short note"
                  className="w-full px-3 py-1.5 rounded-lg bg-white/15 border border-white/25 text-white text-xs"
                />
                <div className="flex gap-2">
                  <button
                    onClick={save}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#79A96B] text-[#143D2E] text-xs font-bold"
                  >
                    <Check className="w-3.5 h-3.5" /> Save
                  </button>
                  <button onClick={() => setEditing(false)} className="text-xs text-[#DCE8D8]">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold truncate">{profile.name}</h1>
                  <button
                    onClick={() => setEditing(true)}
                    aria-label="Edit profile"
                    className="p-1 rounded bg-white/10 hover:bg-white/20"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {profile.bio && <p className="text-xs text-[#DCE8D8]/85 mt-0.5">{profile.bio}</p>}
                <p className="text-[11px] font-mono text-[#DCE8D8]/65 mt-1">
                  ID: {profile.contributorId} · Joined {formatDateShort(profile.joinedAt)}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={onOpenSettings}
            aria-label="Settings"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 shrink-0"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        <div className="max-w-2xl mx-auto grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-white/15 text-center">
          <div>
            <div className="text-lg font-bold tabular-nums">{visited.length}</div>
            <div className="text-[11px] text-[#DCE8D8]/75">Visited</div>
          </div>
          <div>
            <div className="text-lg font-bold tabular-nums">{favourites.length}</div>
            <div className="text-[11px] text-[#DCE8D8]/75">Saved</div>
          </div>
          <button onClick={onOpenContributions} className="hover:opacity-90">
            <div className="text-lg font-bold tabular-nums">{submissions.length}</div>
            <div className="text-[11px] text-[#DCE8D8]/75 underline">Contributions</div>
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Saved Favourites */}
        <section className="bg-white rounded-xl border border-[#174C38]/12 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#202B25] flex items-center gap-1.5">
            <Heart className="w-4 h-4 text-[#174C38]" /> Saved Locations ({favList.length})
          </h2>
          {favList.length === 0 ? (
            <p className="text-xs text-[#68756C]">
              Tap the heart on any real facility to save it here.
            </p>
          ) : (
            <div className="divide-y divide-[#174C38]/8">
              {favList.map((f) => (
                <button
                  key={f.id}
                  onClick={() => onOpenFacility(f)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#202B25] truncate">{f.name}</div>
                    <div className="text-[11px] text-[#68756C]">
                      {ALL_CATEGORIES[f.category]?.label}
                    </div>
                  </div>
                  <MapPin className="w-4 h-4 text-[#174C38] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Visited Log */}
        <section className="bg-white rounded-xl border border-[#174C38]/12 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#202B25] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#174C38]" /> Visited Log ({visited.length})
          </h2>
          {visited.length === 0 ? (
            <p className="text-xs text-[#68756C]">
              Mark any park or hydration stop as visited from its details screen.
            </p>
          ) : (
            <div className="divide-y divide-[#174C38]/8 text-xs">
              {visited.map((v) => (
                <div key={v.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#202B25] truncate">{v.name}</span>
                  <span className="text-[11px] text-[#68756C] shrink-0">
                    {formatDateShort(v.visitedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <button
          onClick={onOpenContributions}
          className="w-full py-3 rounded-xl bg-white border border-[#174C38]/15 text-xs font-bold text-[#174C38] inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Manage My Contributions &amp; Admin Review
        </button>
      </div>
    </div>
  );
}
