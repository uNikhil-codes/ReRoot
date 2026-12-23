import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FastForward,
  ImagePlus,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AppState, EvidenceRecord, ReviewReport, TreeCondition } from '../types';
import { SAMPLE_PHOTOS, formatTimestamp } from '../store/appStore';
import { measureSamplePhoto, processUploadedPhoto, type ProcessedPhoto } from '../utils/photoReader';
import { ReviewPipeline } from './ReviewPipeline';
import { StoredPhoto } from './StoredPhoto';

interface MyTreeViewProps {
  state: AppState;
  onAdvanceDay30: () => void;
  onSubmitDay30: (ev: EvidenceRecord, condition: TreeCondition) => void;
  onApproveDay30: (evidenceId: string, report: ReviewReport) => void;
}

const CONDITIONS: TreeCondition[] = ['Thriving', 'Stable', 'Needs Care'];

export const MyTreeView: React.FC<MyTreeViewProps> = ({
  state,
  onAdvanceDay30,
  onSubmitDay30,
  onApproveDay30,
}) => {
  const { profile, tree, evidence, reviewReports, pendingDay30EvidenceId } = state;
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  const [source, setSource] = useState<'upload' | 'sample'>('upload');
  const [condition, setCondition] = useState<TreeCondition>('Thriving');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  if (!profile || !tree) return null;

  const isDemo = profile.mode === 'demo';
  const day30 = tree.milestones.find((m) => m.day === 30);
  const pendingEv = pendingDay30EvidenceId
    ? evidence.find((e) => e.id === pendingDay30EvidenceId) ?? null
    : null;
  const treeEvidence = evidence.filter((e) => e.treeId === tree.id && !e.taskId);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Select a valid image file (JPG, PNG, WebP).');
      return;
    }
    setError('');
    const processed = await processUploadedPhoto(file, 'day30');
    setPhoto(processed);
    setSource('upload');
  };

  const handleUseSample = async () => {
    setError('');
    const sample = SAMPLE_PHOTOS[1];
    const processed = await measureSamplePhoto(sample.src, sample.filename);
    setPhoto(processed);
    setSource('sample');
  };

  const handleSubmitCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setError('Upload a new Day-30 photograph first.');
      return;
    }
    const ev: EvidenceRecord = {
      id: `ev-d30-${Date.now()}`,
      treeId: tree.id,
      milestoneDay: 30,
      filename: photo.filename,
      source,
      mediaRef: photo.mediaRef,
      sizeBytes: photo.sizeBytes,
      widthPx: photo.widthPx,
      heightPx: photo.heightPx,
      condition,
      note: note.trim() || 'Day-30 survival check-in submitted.',
      uploadedAt: formatTimestamp(),
      submittedBy: profile.name,
      status: 'under_review',
    };
    onSubmitDay30(ev, condition);
    setPhoto(null);
    setNote('');
    setShowForm(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Tree Passport Identity Header */}
      <section className="ios-glass overflow-hidden rounded-[30px]">
        <div className="grid gap-0 md:grid-cols-12">
          <div className="relative h-56 bg-black/30 md:col-span-5 md:h-auto">
            {tree.latestPhotoRef && (
              <StoredPhoto
                mediaRef={tree.latestPhotoRef}
                alt={tree.name}
                className="h-full w-full object-cover"
              />
            )}
            <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1 text-[10.5px] font-medium text-white backdrop-blur-md">
              {tree.species} · {tree.origin}
            </span>
          </div>

          <div className="flex flex-col justify-between p-6 md:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#b9e093]/18 px-2.5 py-0.5 text-[11px] font-medium text-[#d7f0be]">
                  {tree.origin}
                </span>
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 font-mono text-[11px] text-white/80">
                  Care Day {String(tree.careDay).padStart(2, '0')}
                </span>
              </div>
              <h1 className="mt-2 font-serif text-[clamp(1.9rem,4vw,2.5rem)] font-normal leading-tight text-white">
                {tree.name}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-[13.5px] text-white/75">
                <MapPin className="h-3.5 w-3.5 text-[#c5e59d]" />
                {tree.species} · {tree.location}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-[12.5px]">
              <div>
                <p className="text-white/50">Caretaker</p>
                <p className="font-medium text-white">{tree.caretakerName}</p>
              </div>
              <div>
                <p className="text-white/50">Condition</p>
                <p className="font-medium text-[#d7f0be]">{tree.condition}</p>
              </div>
              <div>
                <p className="text-white/50">Registered</p>
                <p className="font-medium text-white/85">{tree.registeredAt}</p>
              </div>
              <div>
                <p className="text-white/50">Status</p>
                <p className="font-medium text-white/85">
                  {tree.baselineActive ? 'Active Passport' : 'Awaiting Baseline'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Day-30 Check-In / Demo Clock Control */}
      {(day30?.status === 'locked' && isDemo) && (
        <section className="ios-white-card flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#28592b]">
              Demo Account Control
            </p>
            <p className="mt-0.5 text-[15.5px] font-semibold text-[#162617]">
              Advance care clock to Day 30
            </p>
            <p className="text-[12.5px] text-[#4a624c]">
              Unlocks the Day-30 check-in so you can present the review &amp; +₹20 approval live.
            </p>
          </div>
          <button
            type="button"
            onClick={onAdvanceDay30}
            className="flex items-center gap-2 rounded-full bg-[#1a331c] px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-[#224225]"
          >
            <FastForward className="h-4 w-4 text-[#c8ea9d]" />
            Advance to Day 30
          </button>
        </section>
      )}

      {/* Pending Day-30 Visible Review Pipeline */}
      {pendingEv && day30?.status === 'under_review' && (
        <section className="ios-glass rounded-[28px] p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#cde5b8]">
                Day-30 Check-In · Under Review
              </p>
              <h2 className="mt-1 text-[20px] font-semibold text-white">Visible Milestone Review</h2>
            </div>
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-medium text-amber-100">
              No reward released yet
            </span>
          </div>
          <ReviewPipeline
            tree={tree}
            evidence={pendingEv}
            milestoneDay={30}
            onReviewReady={() => {}}
            actionLabel="Approve demo result · +₹20"
            actionSubnote="Credits ₹20 virtual credits exactly once · Updates Passport timeline."
            onAction={(report) => onApproveDay30(pendingEv.id, report)}
          />
        </section>
      )}

      {/* Day-30 Ready Submission Form */}
      {day30?.status === 'ready' && !pendingEv && (
        <section className="ios-glass rounded-[28px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#cde5b8]">
                Day 30 Unlocked
              </p>
              <h2 className="mt-0.5 text-[20px] font-semibold text-white">
                Submit Day-30 Check-In
              </h2>
            </div>
            {!showForm && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="ios-pill-white rounded-full px-5 py-2.5 text-[13px] font-semibold"
              >
                Upload Check-In Photo
              </button>
            )}
          </div>

          {showForm && (
            <form onSubmit={handleSubmitCheckIn} className="mt-5 space-y-4">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFile}
                className="hidden"
              />
              {photo ? (
                <div className="relative overflow-hidden rounded-[22px]">
                  <img src={photo.previewUrl} alt="Day 30 preview" className="h-48 w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-4 py-2.5 text-[12px] text-white">
                    <span className="truncate">{photo.filename}</span>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="rounded-full bg-white/20 px-3 py-1 text-[11px]"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex h-36 w-full flex-col items-center justify-center gap-1.5 rounded-[22px] bg-white/[0.06] text-white/85 transition hover:bg-white/[0.10]"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-[13.5px] font-medium">Upload new Day-30 photo</span>
                  </button>
                  {isDemo && (
                    <button
                      type="button"
                      onClick={handleUseSample}
                      className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#cde5b8]/25 bg-[#b9e093]/10 py-2 text-[12px] font-medium text-[#d8f0c0]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Use sample Day-30 photo (Demo Account)
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-1 rounded-full bg-white/[0.06] p-1">
                {CONDITIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCondition(c)}
                    className={`rounded-full py-2 text-[12.5px] font-medium transition-all duration-200 ${
                      condition === c
                        ? 'ios-pill-white text-[#f4fff0]'
                        : 'bg-transparent text-white/70 hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional health update note…"
                className="w-full resize-none rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white placeholder-white/40 outline-none focus:bg-white/[0.11]"
              />

              {error && <p className="text-[12px] text-rose-200">{error}</p>}

              <button
                type="submit"
                className="ios-pill-white w-full rounded-full py-3 text-[14px] font-semibold"
              >
                Submit for Visible Review
              </button>
            </form>
          )}
        </section>
      )}

      {/* Milestone Timeline: Day 00 -> Day 30 -> Day 90 -> Day 180 */}
      <section className="ios-glass rounded-[28px] p-6">
        <h2 className="text-[17px] font-semibold text-white">Milestone Timeline</h2>
        <div className="mt-4 space-y-2.5">
          {tree.milestones.map((m) => {
            const done = m.status === 'active_baseline' || m.status === 'approved_in_prototype';
            const statusText =
              m.status === 'active_baseline'
                ? 'Active baseline · ₹0'
                : m.status === 'approved_in_prototype'
                  ? `Approved in prototype · +₹${m.reward}`
                  : m.status === 'under_review'
                    ? 'Under review'
                    : m.status === 'ready'
                      ? `Ready · +₹${m.reward}`
                      : `Locked · +₹${m.reward}`;
            return (
              <div
                key={m.day}
                className="liquid-jelly flex items-center justify-between gap-3 rounded-2xl bg-white/[0.05] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-[11px] font-semibold ${
                      done
                        ? 'bg-[#b9e291]/20 text-[#d8f3bd]'
                        : m.status === 'ready' || m.status === 'under_review'
                          ? 'bg-white/18 text-white'
                          : 'bg-white/6 text-white/40'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : m.status === 'locked' ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <p className="text-[14px] font-medium text-white">
                      Day {String(m.day).padStart(2, '0')} · {m.label}
                    </p>
                    <p className="text-[11.5px] text-white/55">
                      {m.completedAt ?? m.note ?? 'Unlocks automatically on care day.'}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#dcead4]">
                  {statusText}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Submitted Evidence Gallery */}
      <section className="ios-glass rounded-[28px] p-6">
        <h2 className="text-[17px] font-semibold text-white">Baseline &amp; Evidence Photos</h2>
        {treeEvidence.length === 0 ? (
          <p className="mt-3 text-[13px] text-white/55">No evidence submitted yet.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {treeEvidence.map((ev) => (
              <div
                key={ev.id}
                className="overflow-hidden rounded-[22px] bg-white/[0.05]"
              >
                <StoredPhoto
                  mediaRef={ev.mediaRef}
                  alt={ev.filename}
                  className="h-40 w-full object-cover"
                />
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#cde5b8]">
                      Day {String(ev.milestoneDay ?? 0).padStart(2, '0')} · {ev.source}
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] capitalize text-white/75">
                      {ev.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[13px] font-medium text-white">{ev.filename}</p>
                  <p className="mt-0.5 text-[11.5px] text-white/60">{ev.note}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Review Reports */}
      <section className="ios-glass rounded-[28px] p-6">
        <h2 className="text-[17px] font-semibold text-white">Saved Review Reports</h2>
        {reviewReports.length === 0 ? (
          <p className="mt-3 text-[13px] text-white/55">No completed reviews yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {reviewReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl bg-white/[0.05] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-[#b9e291]" />
                    Day-{String(rep.milestoneDay).padStart(2, '0')} Review Report
                  </p>
                  <span className="font-mono text-[10px] text-white/55">{rep.completedAt}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {rep.stages.map((st) => (
                    <span
                      key={st.id}
                      className="rounded-full bg-[#b9e291]/14 px-2.5 py-1 text-[11px] text-[#daf2c1]"
                    >
                      ✓ {st.label}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
