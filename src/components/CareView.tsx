import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { AppState, EvidenceRecord } from '../types';
import { SAMPLE_PHOTOS, formatTimestamp } from '../store/appStore';
import { measureSamplePhoto, processUploadedPhoto } from '../utils/photoReader';
import { StoredPhoto } from './StoredPhoto';

interface CareViewProps {
  state: AppState;
  onAssignEscrow: (input: {
    title: string;
    instructions: string;
    reward: number;
    deadline: string;
    helperId: string;
  }) => string | undefined;
  onSubmitProof: (taskId: string, ev: EvidenceRecord, simulated: boolean) => void;
  onReleaseEscrow: (taskId: string) => void;
}

const REWARD_PRESETS = [5, 10, 20];

export const CareView: React.FC<CareViewProps> = ({
  state,
  onAssignEscrow,
  onSubmitProof,
  onReleaseEscrow,
}) => {
  const { profile, tree, wallet, helpers, tasks, evidence } = state;
  const proofInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('Morning Watering & Basin Check');
  const [instructions, setInstructions] = useState('Pour 5L clean water slowly around mulch ring and take a clear photo.');
  const [reward, setReward] = useState(10);
  const [deadline, setDeadline] = useState('Tomorrow, 8:00 AM');
  const [helperId, setHelperId] = useState(helpers[0]?.id ?? '');
  const [error, setError] = useState('');
  const [activeTaskForUpload, setActiveTaskForUpload] = useState<string | null>(null);

  if (!profile || !tree) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAssignEscrow({ title, instructions, reward, deadline, helperId });
    setError(err ?? '');
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const taskId = activeTaskForUpload;
    if (!file || !taskId) return;
    if (!file.type.startsWith('image/')) {
      setError('Select a valid image file for helper proof.');
      return;
    }
    const processed = await processUploadedPhoto(file, 'proof');
    const tk = tasks.find((t) => t.id === taskId);
    const helper = helpers.find((h) => h.id === tk?.assignedHelperId);
    const ev: EvidenceRecord = {
      id: `ev-proof-${Date.now()}`,
      treeId: tree.id,
      taskId,
      filename: processed.filename,
      source: 'upload',
      mediaRef: processed.mediaRef,
      sizeBytes: processed.sizeBytes,
      widthPx: processed.widthPx,
      heightPx: processed.heightPx,
      note: 'Helper completion photograph uploaded locally.',
      uploadedAt: formatTimestamp(),
      submittedBy: helper?.name ?? 'Helper',
      status: 'under_review',
    };
    onSubmitProof(taskId, ev, false);
    setActiveTaskForUpload(null);
    e.target.value = '';
  };

  const handleSimulateProof = async (taskId: string) => {
    const tk = tasks.find((t) => t.id === taskId);
    const helper = helpers.find((h) => h.id === tk?.assignedHelperId);
    const sample = SAMPLE_PHOTOS[2];
    const processed = await measureSamplePhoto(sample.src, sample.filename);
    const ev: EvidenceRecord = {
      id: `ev-sim-${Date.now()}`,
      treeId: tree.id,
      taskId,
      filename: sample.filename,
      source: 'sample',
      mediaRef: processed.mediaRef,
      sizeBytes: processed.sizeBytes,
      widthPx: processed.widthPx,
      heightPx: processed.heightPx,
      note: 'Simulated helper proof submitted for local prototype demonstration.',
      uploadedAt: formatTimestamp(),
      submittedBy: `${helper?.name ?? 'Demo Helper'} (Simulated)`,
      status: 'under_review',
    };
    onSubmitProof(taskId, ev, true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#cde5b8]">
            Community Care Delegation
          </p>
          <h1 className="mt-1 font-serif text-[clamp(2rem,4vw,2.55rem)] font-normal leading-tight text-white">
            Virtual Escrow Care.
          </h1>
        </div>
        <div className="ios-glass-soft flex items-center gap-3 rounded-full px-4 py-2 text-[12px] text-white/90">
          <span>Avail: <strong className="tabular-nums">₹{wallet.available}</strong></span>
          <span className="h-3 w-px bg-white/20" />
          <span>Escrow: <strong className="tabular-nums">₹{wallet.escrow}</strong></span>
          <span className="h-3 w-px bg-white/20" />
          <span>Helper: <strong className="tabular-nums text-[#c9eba4]">₹{wallet.helperEarned}</strong></span>
        </div>
      </div>

      {/* Hidden shared proof file picker */}
      <input
        ref={proofInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadProof}
        className="hidden"
      />

      {/* Create & Fund Care Task Card */}
      <section className="ios-glass rounded-[28px] p-6">
        <div className="flex items-center gap-2">
          <Droplets className="h-4.5 w-4.5 text-[#c5e59d]" />
          <h2 className="text-[17px] font-semibold text-white">Assign a Care Task</h2>
        </div>

        {wallet.available < 5 ? (
          <div className="mt-4 rounded-2xl bg-white/[0.05] p-4 text-[13.5px] text-white/75">
            Your available virtual balance is currently <strong>₹{wallet.available}</strong>.
            Complete your <strong>Day-30 check-in</strong> to earn <strong>+₹20</strong> virtual
            credits before holding escrow for a watering helper.
          </div>
        ) : (
          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-white/80">Task</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white outline-none focus:bg-white/[0.11]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-white/80">Deadline</label>
                <input
                  type="text"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white outline-none focus:bg-white/[0.11]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-white/80">
                Care Instructions
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full rounded-2xl border border-white/18 bg-white/10 px-4 py-2.5 text-[13.5px] text-white outline-none focus:border-[#b9e093]/75"
              />
            </div>

            {/* Virtual Escrow Amount Selector */}
            <div>
              <p className="mb-2 text-[12px] font-medium text-white/80">
                Virtual Escrow Hold{' '}
                <span className="text-white/50">
                  (Available ₹{wallet.available} → ₹{Math.max(0, wallet.available - reward)})
                </span>
              </p>
              <div className="inline-flex flex-wrap gap-1 rounded-full bg-white/[0.06] p-1">
                {REWARD_PRESETS.map((amt) => {
                  const disabled = wallet.available < amt;
                  const active = reward === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={disabled}
                      onClick={() => setReward(amt)}
                      className={`rounded-full px-5 py-2 text-[13px] font-semibold transition-all duration-200 ${
                        active
                          ? 'ios-pill-white text-[#f4fff0]'
                          : disabled
                            ? 'cursor-not-allowed text-white/25'
                            : 'text-white/70 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      ₹{amt} Escrow
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Helper Picker */}
            <div>
              <p className="mb-2 text-[12px] font-medium text-white/80">Select Demo Helper</p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {helpers.map((h) => {
                  const active = helperId === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHelperId(h.id)}
                      className={`flex flex-col items-start rounded-2xl p-3.5 text-left transition-all duration-200 ${
                        active
                          ? 'ios-white-card text-[#f4fff0]'
                          : 'bg-white/[0.05] text-white/80 hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl text-[11px] font-semibold ${
                            active ? 'bg-[#1a331c] text-white' : 'bg-white/14 text-white'
                          }`}
                        >
                          {h.initials}
                        </span>
                        <span className={`text-[11px] ${active ? 'text-[#28592b]' : 'text-[#cde5b8]'}`}>
                          {h.distance}
                        </span>
                      </div>
                      <p className="mt-2.5 text-[13.5px] font-semibold">{h.name}</p>
                      <p className={`text-[11px] ${active ? 'text-[#4c624d]' : 'text-white/55'}`}>
                        {h.completedTasks} tasks · {h.aliveRate}% survival
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-[12px] text-rose-100">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="ios-pill-white flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14px] font-semibold transition hover:brightness-95 active:scale-[0.98]"
            >
              <UserCheck className="h-4 w-4" />
              Assign &amp; Hold ₹{reward} in Escrow (₹{wallet.available} → ₹{Math.max(0, wallet.available - reward)})
            </button>
          </form>
        )}
      </section>

      {/* Active & Past Care Tasks */}
      <section className="space-y-3">
        <h2 className="px-1 text-[16px] font-semibold text-white">Delegation Activity</h2>
        {tasks.length === 0 ? (
          <div className="ios-glass-soft rounded-[24px] p-6 text-center text-[13px] text-white/60">
            No delegated tasks yet. Assign a helper above to test virtual escrow.
          </div>
        ) : (
          tasks.map((tk) => {
            const helper = helpers.find((h) => h.id === tk.assignedHelperId);
            const proofEv = tk.proofEvidenceId
              ? evidence.find((e) => e.id === tk.proofEvidenceId)
              : null;

            return (
              <div key={tk.id} className="ios-glass rounded-[28px] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#cde5b8]">
                      {tk.treeName} · {tk.deadline}
                    </span>
                    <h3 className="mt-0.5 text-[18px] font-semibold text-white">{tk.title}</h3>
                    <p className="text-[12.5px] text-white/65">
                      Assigned to <strong className="text-white">{helper?.name}</strong> · Escrow{' '}
                      <strong className="tabular-nums text-white">₹{tk.reward}</strong>
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                      tk.status === 'approved'
                        ? 'bg-[#b9e291]/20 text-[#daf2c1]'
                        : tk.status === 'proof_submitted'
                          ? 'bg-amber-400/20 text-amber-100'
                          : 'bg-white/14 text-white/85'
                    }`}
                  >
                    {tk.status === 'escrowed'
                      ? 'In virtual escrow'
                      : tk.status === 'proof_submitted'
                        ? 'Proof ready to review'
                        : 'Escrow released'}
                  </span>
                </div>

                {/* Step 9B: Upload or Simulate Helper Proof */}
                {tk.status === 'escrowed' && (
                  <div className="mt-4 flex flex-wrap gap-2.5 border-t border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTaskForUpload(tk.id);
                        proofInputRef.current?.click();
                      }}
                      className="ios-pill-white flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Upload Helper Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateProof(tk.id)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-full border border-[#cde5b8]/30 bg-[#b9e093]/12 px-4 py-2.5 text-[13px] font-medium text-[#def5c6] hover:bg-[#b9e093]/20"
                    >
                      <Sparkles className="h-4 w-4" />
                      Simulate Helper Proof (Demo)
                    </button>
                  </div>
                )}

                {/* Step 9C: Proof Preview + Caretaker Approval & Release */}
                {proofEv && (
                  <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-12 sm:items-center">
                    <div className="overflow-hidden rounded-2xl sm:col-span-5">
                      <StoredPhoto
                        mediaRef={proofEv.mediaRef}
                        alt="Helper proof"
                        className="h-36 w-full object-cover"
                      />
                    </div>
                    <div className="space-y-2.5 sm:col-span-7">
                      <p className="text-[12px] text-[#cde5b8]">
                        {tk.proofSimulated ? 'Explicitly simulated helper proof' : 'Uploaded local proof photo'} ·{' '}
                        {proofEv.filename}
                      </p>
                      <p className="text-[13px] text-white/75">{proofEv.note}</p>

                      {tk.status === 'proof_submitted' ? (
                        <button
                          type="button"
                          onClick={() => onReleaseEscrow(tk.id)}
                          className="ios-pill-white flex w-full items-center justify-center gap-2 rounded-full py-3 text-[13.5px] font-semibold"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Approve &amp; Release ₹{tk.reward} to Helper (Wallet stays ₹{wallet.available})
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 rounded-2xl bg-[#b9e291]/14 px-3.5 py-2.5 text-[12.5px] text-[#dcf4c4]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            Released ₹{tk.reward} from escrow to {helper?.name}. No second deduction
                            from your available wallet.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
