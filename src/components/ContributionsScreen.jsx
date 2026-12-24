import React, { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MapPin,
  ShieldCheck,
  Flag,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { ALL_CATEGORIES, VERIFICATION_STATUSES } from '../data/categories';
import { CategoryIcon } from './CategoryIcon';
import { formatDateShort } from '../utils/geo';

export function ContributionsScreen({
  submissions,
  reports,
  adminMode,
  onToggleAdminMode,
  onUpdateSubmissionStatus,
  onUpdateSubmissionCategory,
  onDeleteSubmission,
  onResolveReport,
  onOpenAddFacility,
  onSelectFacilityOnMap,
}) {
  const [tab, setTab] = useState(adminMode ? 'admin' : 'mine');
  const [showRejected, setShowRejected] = useState(false);

  const activeSubmissions = submissions.filter((s) => s.verificationStatus !== 'rejected');
  const rejectedSubmissions = submissions.filter((s) => s.verificationStatus === 'rejected');
  const pendingCount = submissions.filter((s) => s.verificationStatus === 'pending_verification').length;
  const visibleMine = showRejected ? rejectedSubmissions : activeSubmissions;
  const visibleAdmin = showRejected ? rejectedSubmissions : activeSubmissions;

  return (
    <div className="min-h-full bg-[#F7F6EF] pb-20">
      <header className="bg-white border-b border-[#174C38]/12 px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#202B25]">My Contributions</h1>
            <p className="text-xs text-[#68756C]">
              {submissions.length} submitted · {reports.length} reports
            </p>
          </div>
          <button
            onClick={onOpenAddFacility}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#174C38] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>

        <div className="max-w-2xl mx-auto flex flex-wrap items-center gap-2 mt-3">
          <button
            onClick={() => { setTab('mine'); setShowRejected(false); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'mine' ? 'bg-[#174C38] text-white' : 'bg-[#F7F6EF] text-[#68756C]'
            }`}
          >
            Submitted ({activeSubmissions.length})
          </button>
          <button
            onClick={() => setTab('reports')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'reports' ? 'bg-[#174C38] text-white' : 'bg-[#F7F6EF] text-[#68756C]'
            }`}
          >
            Reports ({reports.length})
          </button>
          <button
            onClick={() => {
              if (!adminMode) onToggleAdminMode(true);
              setTab('admin');
              setShowRejected(false);
            }}
            className={`ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              tab === 'admin'
                ? 'bg-[#143D2E] text-white border-[#143D2E]'
                : 'bg-white text-[#174C38] border-[#174C38]/20'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Review {pendingCount > 0 ? `(${pendingCount})` : ''}
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-3">
        {tab === 'mine' && (
          <div className="space-y-3">
            {rejectedSubmissions.length > 0 && (
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowRejected((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                    showRejected
                      ? 'bg-[#C03B34] text-white border-[#C03B34]'
                      : 'bg-white text-[#84201B] border-[#E7A9A6]'
                  }`}
                >
                  {showRejected ? '← Back to active' : `Rejected (${rejectedSubmissions.length})`}
                </button>
              </div>
            )}

            {visibleMine.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#174C38]/12 p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#202B25]">
                  {showRejected ? 'No rejected submissions' : 'No active contributions'}
                </p>
                <p className="text-xs text-[#68756C]">
                  {showRejected
                    ? 'Rejected items appear here so you can restore or delete them permanently.'
                    : 'Add real drinking water taps, RO refills, parks, or shaded spots to help keep the map accurate.'}
                </p>
              </div>
            ) : (
              visibleMine.map((s) => {
                const vs = VERIFICATION_STATUSES[s.verificationStatus] || VERIFICATION_STATUSES.pending_verification;
                const isRejected = s.verificationStatus === 'rejected';
                return (
                  <div key={s.id} className="bg-white rounded-xl border border-[#174C38]/12 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-white border-2 border-[#174C38]/20 flex items-center justify-center shrink-0">
                          <CategoryIcon category={s.category} className="w-7 h-7" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#202B25] truncate">{s.name}</div>
                          <div className="text-[11px] text-[#68756C]">
                            {ALL_CATEGORIES[s.category]?.label || s.category} · {formatDateShort(s.submittedAt)}
                          </div>
                        </div>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0"
                        style={{ backgroundColor: vs.bg, color: vs.text, borderColor: vs.border }}
                      >
                        {vs.label}
                      </span>
                    </div>

                    {onUpdateSubmissionCategory && !isRejected && (
                      <div className="flex items-center gap-2 text-[11px]">
                        <label className="text-[#68756C] shrink-0">Icon / Category:</label>
                        <select
                          value={s.category}
                          onChange={(e) => onUpdateSubmissionCategory(s.id, e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1 rounded-md border border-[#174C38]/18 bg-[#F7F6EF] text-[#202B25] text-[11px] font-medium"
                        >
                          {Object.values(ALL_CATEGORIES).map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#68756C] pt-1">
                      <span className="font-mono tabular-nums">
                        {s.lat.toFixed(5)}, {s.lng.toFixed(5)}
                      </span>
                      <div className="flex items-center gap-2.5">
                        {isRejected ? (
                          <button
                            onClick={() => onUpdateSubmissionStatus(s.id, 'pending_verification')}
                            className="inline-flex items-center gap-1 text-[#174C38] font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                        ) : (
                          <button
                            onClick={() => onSelectFacilityOnMap(s)}
                            className="inline-flex items-center gap-1 text-[#174C38] font-semibold"
                          >
                            <MapPin className="w-3.5 h-3.5" /> View on Map
                          </button>
                        )}
                        {onDeleteSubmission && (
                          <button
                            onClick={() => onDeleteSubmission(s.id)}
                            className="inline-flex items-center gap-1 text-[#C03B34] font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'reports' && (
          reports.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#174C38]/12 p-8 text-center text-xs text-[#68756C]">
              No reported issues yet. Open any facility to flag outdated or incorrect details.
            </div>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-[#EDBA96] p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#202B25] inline-flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 text-[#B85A3A]" /> {r.facilityName}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#FBECE1] text-[#8A3E0A] font-semibold">
                    {r.status}
                  </span>
                </div>
                <p className="text-[#68756C]">{r.note}</p>
                <div className="flex items-center justify-between pt-1 text-[10px] text-[#68756C]">
                  <span>{formatDateShort(r.createdAt)}</span>
                  {r.status !== 'resolved' && adminMode && (
                    <button
                      onClick={() => onResolveReport(r.id)}
                      className="font-semibold text-[#174C38] underline"
                    >
                      Mark resolved
                    </button>
                  )}
                </div>
              </div>
            ))
          )
        )}

        {tab === 'admin' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-[#DCE8D8]/50 border border-[#174C38]/20 text-[11px] text-[#174C38] flex items-start justify-between gap-3">
              <div>
                <strong>Local Administrator Review Queue:</strong> Verify, reject, or flag submitted
                facilities as needing updates. Rejected items disappear immediately from the map,
                discovery lists, and this active queue.
              </div>
              {rejectedSubmissions.length > 0 && (
                <button
                  onClick={() => setShowRejected((v) => !v)}
                  className={`shrink-0 px-2.5 py-1 rounded-md text-[10px] font-bold border ${
                    showRejected
                      ? 'bg-[#C03B34] text-white border-[#C03B34]'
                      : 'bg-white text-[#84201B] border-[#E7A9A6]'
                  }`}
                >
                  {showRejected ? 'Active Queue' : `Rejected (${rejectedSubmissions.length})`}
                </button>
              )}
            </div>

            {visibleAdmin.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#174C38]/12 p-8 text-center text-xs text-[#68756C]">
                {showRejected
                  ? 'No rejected submissions.'
                  : 'All active submissions have been reviewed.'}
              </div>
            ) : (
              visibleAdmin.map((s) => (
                <div key={s.id} className="bg-white rounded-xl border border-[#174C38]/14 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-white border-2 border-[#174C38]/20 flex items-center justify-center shrink-0">
                        <CategoryIcon category={s.category} className="w-7 h-7" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#202B25]">{s.name}</div>
                        <div className="text-xs text-[#68756C]">
                          {ALL_CATEGORIES[s.category]?.label} · Contributor: {s.contributorId}
                        </div>
                        <div className="text-[11px] text-[#68756C] mt-1">{s.description}</div>
                      </div>
                    </div>
                    {onDeleteSubmission && (
                      <button
                        onClick={() => onDeleteSubmission(s.id)}
                        title="Delete permanently"
                        aria-label="Delete submission"
                        className="p-1.5 rounded-lg text-[#C03B34] hover:bg-[#F9E5E4] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {s.verificationStatus === 'rejected' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => onUpdateSubmissionStatus(s.id, 'pending_verification')}
                        className="py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 border bg-white text-[#174C38] border-[#174C38]/25"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                      <button
                        onClick={() => onDeleteSubmission?.(s.id)}
                        className="py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 border bg-[#C03B34] text-white border-[#C03B34]"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => onUpdateSubmissionStatus(s.id, 'verified')}
                        className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 border ${
                          s.verificationStatus === 'verified'
                            ? 'bg-[#174C38] text-white border-[#174C38]'
                            : 'bg-white text-[#174C38] border-[#174C38]/25'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                      </button>
                      <button
                        onClick={() => onUpdateSubmissionStatus(s.id, 'needs_updating')}
                        className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 border ${
                          s.verificationStatus === 'needs_updating'
                            ? 'bg-[#D46A22] text-white border-[#D46A22]'
                            : 'bg-white text-[#8A3E0A] border-[#EDBA96]'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" /> Update
                      </button>
                      <button
                        onClick={() => onUpdateSubmissionStatus(s.id, 'rejected')}
                        className="py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 border bg-white text-[#84201B] border-[#E7A9A6] hover:bg-[#F9E5E4]"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
