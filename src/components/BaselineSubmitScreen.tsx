import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, ImagePlus, Leaf, LogOut, Sparkles } from 'lucide-react';
import type { EvidenceRecord, ReviewReport, TreeCondition, TreePassport, UserProfile } from '../types';
import { SAMPLE_PHOTOS, formatTimestamp } from '../store/appStore';
import { measureSamplePhoto, processUploadedPhoto, type ProcessedPhoto } from '../utils/photoReader';
import { ReviewPipeline } from './ReviewPipeline';

interface BaselineSubmitScreenProps {
  profile: UserProfile;
  tree: TreePassport;
  pendingEvidence: EvidenceRecord | null;
  onSavePendingEvidence: (ev: EvidenceRecord) => void;
  onActivateBaseline: (evidenceId: string, report: ReviewReport) => void;
  onSignOut: () => void;
}

const CONDITIONS: TreeCondition[] = ['Thriving', 'Stable', 'Needs Care'];

export const BaselineSubmitScreen: React.FC<BaselineSubmitScreenProps> = ({
  profile,
  tree,
  pendingEvidence,
  onSavePendingEvidence,
  onActivateBaseline,
  onSignOut,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  const [source, setSource] = useState<'upload' | 'sample'>('upload');
  const [condition, setCondition] = useState<TreeCondition>('Stable');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const processed = await processUploadedPhoto(file, 'baseline');
      setPhoto(processed);
      setSource('upload');
    } catch {
      setError('Could not read that photo. Please try another file.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickSample = async () => {
    setBusy(true);
    setError('');
    const s = SAMPLE_PHOTOS[0];
    const processed = await measureSamplePhoto(s.src, s.filename);
    setPhoto(processed);
    setSource('sample');
    setBusy(false);
  };

  const handleSubmitBaseline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setError('Upload a baseline photograph of your tree before running review.');
      return;
    }
    const ev: EvidenceRecord = {
      id: `ev-d0-${Date.now()}`,
      treeId: tree.id,
      milestoneDay: 0,
      filename: photo.filename,
      source,
      mediaRef: photo.mediaRef,
      sizeBytes: photo.sizeBytes,
      widthPx: photo.widthPx,
      heightPx: photo.heightPx,
      condition,
      note: note.trim() || 'Day-00 baseline photograph recorded.',
      uploadedAt: formatTimestamp(),
      submittedBy: profile.name,
      status: 'under_review',
    };
    onSavePendingEvidence(ev);
  };

  return (
    <div className="botanical-canvas relative flex min-h-screen flex-col justify-between overflow-x-hidden px-5 py-6 sm:px-8 sm:py-8">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 top-12 h-80 w-80 rounded-full bg-[#a8cf7e]/18 blur-[100px]" />
        <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[#7aa35e]/16 blur-[110px]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white">
            <Leaf className="h-4.5 w-4.5 text-[#1e3a1f]" strokeWidth={2.4} />
          </span>
          <div>
            <p className="text-[15.5px] font-semibold leading-tight text-white">ReRoot</p>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#cde5b8]">
              {tree.species} · Day 00
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="ios-icon-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium text-white/90"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </header>

      <main className="relative z-10 mx-auto my-8 w-full max-w-[500px]">
        <div className="mb-4 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">
          <span>1 · Registered</span>
          <span>→</span>
          <span className={`rounded-full px-2.5 py-1 ${!pendingEvidence ? 'bg-white/18 text-white' : ''}`}>
            2 · Day-00 Photo
          </span>
          <span>→</span>
          <span className={`rounded-full px-2.5 py-1 ${pendingEvidence ? 'bg-white/18 text-white' : ''}`}>
            3 · Review
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="ios-glass rounded-[32px] p-6 sm:p-8"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#cde5b8]">
                {tree.name} · {tree.origin}
              </p>
              <h1 className="mt-1 font-serif text-[clamp(1.85rem,4.5vw,2.35rem)] font-normal leading-tight text-white">
                {pendingEvidence ? 'Baseline review.' : 'Day-00 baseline.'}
              </h1>
            </div>
            <span className="rounded-full bg-white/12 px-3 py-1 font-mono text-[10.5px] text-white/80">
              ₹0 Reward
            </span>
          </div>

          {!pendingEvidence ? (
            <form onSubmit={handleSubmitBaseline} className="space-y-4">
              {/* Photo Upload Zone */}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFile}
                className="hidden"
              />
              {photo ? (
                <div className="relative overflow-hidden rounded-[24px] bg-black/25">
                  <img
                    src={photo.previewUrl}
                    alt="Baseline preview"
                    className="h-56 w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 py-3 text-[12px] text-white">
                    <span className="truncate font-medium">{photo.filename}</span>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-[11px] font-medium backdrop-blur-md hover:bg-white/30"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                  className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-[24px] bg-white/[0.06] text-white/85 transition hover:bg-white/[0.10]"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/14">
                    {busy ? <Camera className="h-5 w-5 animate-pulse" /> : <ImagePlus className="h-5 w-5" />}
                  </span>
                  <span className="text-[14px] font-semibold">
                    {busy ? 'Reading photo…' : 'Upload tree photograph'}
                  </span>
                  <span className="text-[11.5px] text-white/55">
                    Saved privately inside IndexedDB in your browser
                  </span>
                </button>
              )}

              {/* Subtle Demo-Mode Sample Option (hidden in Fresh Profile!) */}
              {profile.mode === 'demo' && !photo && (
                <button
                  type="button"
                  onClick={handlePickSample}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#cde5b8]/25 bg-[#b9e093]/10 py-2 text-[12px] font-medium text-[#d8f0c0] transition hover:bg-[#b9e093]/16"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Use sample photo (Demo Account only)
                </button>
              )}

              {/* Condition Selector */}
              <div>
                <p className="mb-2 text-[12px] font-medium text-white/80">Current Condition</p>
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
              </div>

              {/* Optional Care Note */}
              <div>
                <label htmlFor="baseline-note" className="mb-1.5 block text-[12px] font-medium text-white/80">
                  Care Note <span className="text-white/45">(optional)</span>
                </label>
                <textarea
                  id="baseline-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Soil depth, sapling guard, sunlight…"
                  className="w-full resize-none rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-[12px] text-rose-100">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="ios-pill-white flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14.5px] font-semibold transition hover:brightness-95 active:scale-[0.98]"
              >
                Run Baseline Review
              </button>
            </form>
          ) : (
            <ReviewPipeline
              tree={tree}
              evidence={pendingEvidence}
              milestoneDay={0}
              onReviewReady={() => {}}
              actionLabel="Save Baseline & Enter Dashboard"
              actionSubnote="Tree becomes active on Day 00 · No survival reward is issued on Day 00."
              onAction={(report) => onActivateBaseline(pendingEvidence.id, report)}
            />
          )}
        </motion.div>
      </main>

      <footer className="relative z-10 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
        {tree.name} · {tree.species} · {tree.location}
      </footer>
    </div>
  );
};
