import React from 'react';
import {
  ArrowRight,
  FastForward,
  Leaf,
  MapPin,
} from 'lucide-react';
import type { AppState, AppTab } from '../types';
import { TreeDiorama3D } from './TreeDiorama3D';

interface DashboardViewProps {
  state: AppState;
  onNavigate: (tab: AppTab) => void;
  onAdvanceDay30: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onAdvanceDay30,
}) => {
  const { profile, tree, wallet, tasks } = state;
  if (!profile || !tree) return null;

  const isDemo = profile.mode === 'demo';
  const day30 = tree.milestones.find((m) => m.day === 30);
  const activeTask = tasks[0];
  const day30Approved = day30?.status === 'approved_in_prototype';

  // Single unmistakable next action pill directly under the 3D diorama
  let actionLabel = 'Open My Tree';
  let onPrimaryAction: () => void = () => onNavigate('tree');
  let isClockAdvance = false;

  if (tree.careDay < 30 && day30?.status === 'locked') {
    if (isDemo) {
      actionLabel = 'Advance demo clock → Day 30';
      onPrimaryAction = onAdvanceDay30;
      isClockAdvance = true;
    }
  } else if (day30?.status === 'ready' || day30?.status === 'under_review') {
    actionLabel = day30.status === 'under_review' ? 'Finish Day-30 review' : 'Start Day-30 Check-In';
    onPrimaryAction = () => onNavigate('tree');
  } else if (day30Approved && !activeTask && wallet.available >= 10) {
    actionLabel = 'Delegate watering (₹10 escrow)';
    onPrimaryAction = () => onNavigate('care');
  } else if (activeTask && activeTask.status === 'escrowed') {
    actionLabel = 'Submit helper proof';
    onPrimaryAction = () => onNavigate('care');
  } else if (activeTask && activeTask.status === 'proof_submitted') {
    actionLabel = `Approve & release ₹${activeTask.reward}`;
    onPrimaryAction = () => onNavigate('care');
  } else {
    actionLabel = 'View Impact & Report';
    onPrimaryAction = () => onNavigate('impact');
  }

  const careScore = tree.baselineActive
    ? day30Approved
      ? 86.4
      : tree.careDay >= 30
        ? 64.0
        : 42.0
    : 0;
  const tickPercent = Math.min(94, Math.max(8, careScore));

  // Growth curve marker coordinates
  const curveX = day30Approved ? 98 : tree.careDay >= 30 ? 82 : 28;
  const curveY = day30Approved ? 38 : tree.careDay >= 30 ? 45 : 64;
  const estHeightCm = day30Approved ? 96 : tree.careDay >= 30 ? 74 : 42;

  const milestones = [
    { day: 'Day 00', label: 'Baseline', amt: '₹0', done: tree.baselineActive, active: false },
    { day: 'Day 30', label: 'Check-In', amt: '+₹20', done: day30Approved, active: tree.careDay >= 30 && !day30Approved },
    { day: 'Day 90', label: 'Growth', amt: '+₹40', done: false, active: false },
    { day: 'Day 180', label: 'Strong Tree', amt: '+₹60', done: false, active: false },
  ];
  const progressFillPct = day30Approved ? 33.3 : tree.careDay >= 30 ? 18 : 0;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-110px)] max-w-[1360px] items-center">
      <div className="grid w-full items-center gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN — Tree Identity + Survival Score + Smooth Area Growth Graph */}
        <div className="flex flex-col gap-5 lg:col-span-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="clear-liquid rounded-full px-3 py-1 text-[10.5px] font-medium text-[#d4f7bf]">
                {tree.origin}
              </span>
              <span className="clear-liquid rounded-full px-3 py-1 text-[10.5px] text-white/75">
                {tree.species}
              </span>
            </div>
            <h1 className="mt-3 text-[clamp(2rem,3.4vw,2.75rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-white">
              {tree.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-white/55">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8ff09c]" />
              <span className="truncate">{tree.location}</span>
            </p>
          </div>

          <div className="flex items-stretch gap-3">
            <div className="relative flex flex-col justify-between py-1 font-mono text-[9px] text-white/30">
              <span>100</span>
              <span>75</span>
              <span>50</span>
              <span>25</span>
              <span>0</span>
              <span
                className="absolute -right-2.5 h-2 w-2 rounded-full bg-[#92f598] shadow-[0_0_12px_#92f598] transition-all duration-700"
                style={{ bottom: `${tickPercent}%` }}
              />
            </div>

            <div className="flex-1 pl-2">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#b9f094]">
                Day {String(tree.careDay).padStart(2, '0')} · Survival Index
              </p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="tabular-nums text-[clamp(3.2rem,5vw,4.35rem)] font-semibold leading-none tracking-[-0.05em] text-white">
                  {careScore.toFixed(1)}
                </span>
                <span className="font-mono text-[15px] text-white/40">/100</span>
              </div>
              <div className="mt-2.5 h-px w-full bg-white/10" />
              <p className="mt-2 text-[11.5px] text-white/55">
                Condition: <strong className="text-[#d6f5c2]">{tree.condition}</strong>
              </p>
            </div>
          </div>

          {/* Smooth SVG Area Growth Curve */}
          <div className="clear-liquid liquid-jelly rounded-[26px] p-4">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-white/85">Growth curve</span>
              <span className="font-mono text-[10px] text-[#9df596]">~{estHeightCm} cm</span>
            </div>
            <svg viewBox="0 0 220 82" className="mt-3 h-[78px] w-full overflow-visible">
              <defs>
                <linearGradient id="growthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(120, 240, 148, 0.38)" />
                  <stop offset="100%" stopColor="rgba(120, 240, 148, 0.0)" />
                </linearGradient>
                <linearGradient id="growthLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#5ee68a" />
                  <stop offset="100%" stopColor="#dcfbd0" />
                </linearGradient>
              </defs>
              <line x1="0" y1="24" x2="220" y2="24" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <line x1="0" y1="52" x2="220" y2="52" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <path
                d="M 0 74 C 45 64, 85 48, 130 34 C 165 23, 195 15, 220 10 L 220 78 L 0 78 Z"
                fill="url(#growthAreaGrad)"
              />
              <path
                d="M 0 74 C 45 64, 85 48, 130 34 C 165 23, 195 15, 220 10"
                fill="none"
                stroke="url(#growthLineGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx={curveX} cy={curveY} r="7" fill="rgba(134, 242, 146, 0.28)" />
              <circle cx={curveX} cy={curveY} r="3.6" fill="#e6fad7" />
            </svg>
            <div className="mt-1 flex justify-between font-mono text-[9px] text-white/35">
              <span>D00</span>
              <span>D30</span>
              <span>D90</span>
              <span>D180</span>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN — PURE UNOBSTRUCTED ROTATING 3D POLY HAVEN DIORAMA */}
        <div className="flex flex-col items-center lg:col-span-5">
          <div className="relative h-[380px] w-full sm:h-[440px] lg:h-[480px]">
            <TreeDiorama3D careDay={tree.careDay} rewarded={day30Approved} />
          </div>

          <button
            type="button"
            onClick={onPrimaryAction}
            className="ios-pill-white -mt-2 flex items-center gap-2 rounded-full px-6 py-3.5 text-[13.5px] font-semibold"
          >
            {isClockAdvance && <FastForward className="h-4 w-4" />}
            <span>{actionLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* RIGHT COLUMN — SURVIVAL REWARD TIMELINE (Clean Vertical Infographic) */}
        <div className="lg:col-span-4">
          <section className="clear-liquid rounded-[30px] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Leaf className="h-4 w-4 text-[#94f29b]" />
                <h2 className="text-[15.5px] font-semibold text-white">Survival Reward Timeline</h2>
              </div>
              <span className="font-mono text-[10.5px] text-white/45">Total: ₹120</span>
            </div>

            <div className="relative mt-6 space-y-5 pl-1">
              {/* Vertical track centered through dots */}
              <div className="pointer-events-none absolute bottom-6 left-[24px] top-6 w-[3px] rounded-full bg-white/10">
                <div
                  className="w-full rounded-full bg-gradient-to-b from-[#4ed67e] to-[#daf9c8] shadow-[0_0_12px_rgba(120,242,148,0.55)] transition-all duration-700"
                  style={{ height: `${progressFillPct}%` }}
                />
              </div>

              {milestones.map((m) => (
                <button
                  key={m.day}
                  type="button"
                  onClick={() => onNavigate('tree')}
                  className="liquid-jelly group relative flex w-full items-center justify-between gap-4 rounded-2xl bg-white/[0.035] px-3 py-3 text-left hover:bg-white/[0.07]"
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`relative z-10 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110 ${
                        m.done
                          ? 'bg-gradient-to-br from-[#c8f7a6] to-[#4fd47a] shadow-[0_0_14px_rgba(130,244,146,0.65)]'
                          : m.active
                            ? 'bg-[#b9f094] shadow-[0_0_14px_rgba(185,240,148,0.6)]'
                            : 'bg-[#192b1e]'
                      }`}
                    />
                    <div>
                      <p className="text-[13.5px] font-semibold text-white">{m.day}</p>
                      <p className="text-[11px] text-white/50">{m.label}</p>
                    </div>
                  </div>
                  <span
                    className={`tabular-nums rounded-full px-3 py-1 text-[12.5px] font-semibold ${
                      m.done
                        ? 'bg-[#8be896]/18 text-[#ccf7ba]'
                        : m.active
                          ? 'bg-white/12 text-white'
                          : 'bg-white/[0.05] text-white/65'
                    }`}
                  >
                    {m.amt}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
