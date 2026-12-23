import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import type { EvidenceRecord, ReviewReport, ReviewStageRecord, TreePassport } from '../types';
import { formatTimestamp } from '../store/appStore';

interface ReviewPipelineProps {
  tree: TreePassport;
  evidence: EvidenceRecord;
  milestoneDay: 0 | 30;
  onReviewReady: (report: ReviewReport) => void;
  actionLabel: string;
  actionSubnote: string;
  onAction: (report: ReviewReport) => void;
}

function buildStages(tree: TreePassport, evidence: EvidenceRecord, day: 0 | 30): ReviewStageRecord[] {
  const sizeKb = evidence.sizeBytes ? `${Math.max(1, Math.round(evidence.sizeBytes / 1024))} KB` : 'bundled sample';
  const dimLabel =
    evidence.widthPx && evidence.heightPx
      ? `${evidence.widthPx}×${evidence.heightPx} px · ${sizeKb}`
      : `Readable local image · ${sizeKb}`;

  return [
    {
      id: 'package',
      label: 'Evidence package completeness',
      status: 'pending',
      detail: `Photo attached (${evidence.filename}) · Day-${String(day).padStart(2, '0')} record ready`,
    },
    {
      id: 'dimensions',
      label: 'Image readability and dimensions',
      status: 'pending',
      detail: dimLabel,
    },
    {
      id: 'passport',
      label: 'Tree Passport ID match',
      status: 'pending',
      detail: `Tree identity verified (${tree.name})`,
    },
    {
      id: 'care-details',
      label: 'Required care details',
      status: 'pending',
      detail: `Condition: ${evidence.condition ?? tree.condition} · ${tree.origin} · ${tree.species}`,
    },
    {
      id: 'rules',
      label: 'Prototype approval rules',
      status: 'pending',
      detail:
        day === 0
          ? 'Local prototype baseline check passed · ₹0 survival reward on Day 00'
          : 'Local prototype check passed · No real AI/GPS · Ready to approve +₹20',
    },
  ];
}

export const ReviewPipeline: React.FC<ReviewPipelineProps> = ({
  tree,
  evidence,
  milestoneDay,
  onReviewReady,
  actionLabel,
  actionSubnote,
  onAction,
}) => {
  const [stages, setStages] = useState<ReviewStageRecord[]>(() => buildStages(tree, evidence, milestoneDay));
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [completedReport, setCompletedReport] = useState<ReviewReport | null>(null);

  useEffect(() => {
    const base = buildStages(tree, evidence, milestoneDay);
    setStages(base.map((s, idx) => (idx === 0 ? { ...s, status: 'checking' } : s)));
    setActiveIdx(0);
    setCompletedReport(null);

    let step = 0;
    const timer = window.setInterval(() => {
      const currentIdx = step;
      step += 1;

      setStages((prev) =>
        prev.map((item, idx) => {
          if (idx <= currentIdx) return { ...item, status: 'passed' };
          if (idx === currentIdx + 1) return { ...item, status: 'checking' };
          return item;
        }),
      );
      setActiveIdx(currentIdx + 1);

      if (currentIdx + 1 >= base.length) {
        window.clearInterval(timer);
        const passedStages = base.map((item) => ({ ...item, status: 'passed' as const }));
        const report: ReviewReport = {
          id: `rev-${Date.now()}`,
          treeId: tree.id,
          milestoneDay,
          evidenceId: evidence.id,
          completedAt: formatTimestamp(),
          outcome: milestoneDay === 0 ? 'baseline_active' : 'ready_to_approve',
          stages: passedStages,
        };
        setCompletedReport(report);
        onReviewReady(report);
      }
    }, 850);

    return () => window.clearInterval(timer);
    // Run exactly once per evidence record
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evidence.id]);

  const progress = completedReport
    ? 100
    : Math.min(96, Math.round(((Math.max(0, activeIdx) + 0.35) / stages.length) * 100));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-[#c5e89e]" />
          <p className="text-[14px] font-semibold text-white">
            {completedReport ? 'Visible Review Complete' : 'Running Visible Review…'}
          </p>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#cde5b8]">{progress}%</span>
      </div>

      {/* Smooth thin Apple-style progress bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/14">
        <motion.div
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-[#a6dc7a] to-[#f4fbef]"
        />
      </div>

      {/* 5 Exact Sequential Review Stages */}
      <div className="space-y-2">
        {stages.map((st, idx) => (
          <motion.div
            key={st.id}
            initial={{ opacity: 0.6, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className={`flex items-start gap-3 rounded-2xl px-3.5 py-2.5 transition ${
              st.status === 'passed'
                ? 'bg-[#b9e291]/12'
                : st.status === 'checking'
                  ? 'bg-white/12'
                  : 'bg-white/[0.04]'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {st.status === 'passed' ? (
                <CheckCircle2 className="h-4 w-4 text-[#bce591]" />
              ) : st.status === 'checking' ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <span className="block h-4 w-4 rounded-full bg-white/15" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-white">{st.label}</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-white/65">{st.detail}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {!completedReport && (
        <p className="text-center text-[11.5px] text-white/60">
          {milestoneDay === 0
            ? 'Checking Day-00 baseline package locally…'
            : 'No reward is released while review is processing…'}
        </p>
      )}

      {completedReport && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2 pt-1"
        >
          <button
            type="button"
            onClick={() => onAction(completedReport)}
            className="ios-pill-white flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14px] font-semibold transition hover:brightness-95 active:scale-[0.98]"
          >
            {actionLabel}
          </button>
          <p className="text-center text-[11.5px] text-[#dcead4]/75">{actionSubnote}</p>
        </motion.div>
      )}
    </div>
  );
};
