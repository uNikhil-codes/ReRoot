import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import type {
  AccountMode,
  AppState,
  AppTab,
  EvidenceRecord,
  ReviewReport,
  TreeCondition,
  TreeOrigin,
} from './types';
import {
  activateBaseline,
  advanceDemoClockToDay30,
  applyWithdraw,
  approveAndReleaseEscrow,
  approveDay30Milestone,
  assignAndEscrowCareTask,
  clearAppStorage,
  createAccountState,
  createEmptyAppState,
  loadAppState,
  registerTree,
  saveAppState,
  submitDay30Evidence,
  submitTaskProof,
} from './store/appStore';
import { clearAllMedia } from './store/idbMedia';
import { CinemaIntro } from './intro/CinemaIntro';
import { LoginScreen } from './components/LoginScreen';
import { TreeRegistrationScreen } from './components/TreeRegistrationScreen';
import { BaselineSubmitScreen } from './components/BaselineSubmitScreen';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { MyTreeView } from './components/MyTreeView';
import { CareView } from './components/CareView';
import { ImpactView } from './components/ImpactView';
import { CursorLeavesOverlay } from './components/CursorLeavesOverlay';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  // Intro plays on every full page refresh & unmounts cleanly afterward (0% WebGL overhead in app!)
  const [showIntro, setShowIntro] = useState(true);
  const [introRunId, setIntroRunId] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  };

  const handleCreateAccount = (name: string, email: string, mode: AccountMode) => {
    const fresh = createAccountState(name, email, mode);
    setState(fresh);
    setActiveTab('home');
    showToast(mode === 'demo' ? 'Entered Demo Account · Start by registering your tree' : `Welcome, ${name.split(' ')[0]}`);
  };

  const handleResumeAccount = () => {
    setState((prev) => ({ ...prev, sessionSignedIn: true }));
    showToast('Resumed saved local session');
  };

  const handleSignOut = () => {
    setState((prev) => ({ ...prev, sessionSignedIn: false }));
    showToast('Signed out · local data preserved');
  };

  const handleResetAll = async () => {
    await clearAllMedia();
    clearAppStorage();
    setState(createEmptyAppState());
    setActiveTab('home');
    showToast('Local data cleared · restarted at login');
  };

  const handleReplayIntro = () => {
    setIntroRunId((n) => n + 1);
    setShowIntro(true);
  };

  const handleRegisterTree = (input: {
    name: string;
    species: string;
    origin: TreeOrigin;
    location: string;
  }) => {
    setState((prev) => {
      const next = registerTree(prev, input);
      if (next.tree) showToast(`Passport ${next.tree.passportCode} created · Day 00 · ₹0`);
      return next;
    });
  };

  const handleSaveBaselinePending = (ev: EvidenceRecord) => {
    setState((prev) => ({
      ...prev,
      evidence: [ev, ...prev.evidence],
      pendingBaselineEvidenceId: ev.id,
    }));
  };

  const handleActivateBaseline = (evidenceId: string, report: ReviewReport) => {
    setState((prev) => activateBaseline(prev, evidenceId, report));
    setActiveTab('home');
    showToast('Day-00 baseline saved · Tree is now active (₹0 reward)');
  };

  const handleAdvanceDay30 = () => {
    setState((prev) => {
      const next = advanceDemoClockToDay30(prev);
      if (next !== prev) showToast('Demo clock advanced to Day 30 · Check-in unlocked');
      return next;
    });
  };

  const handleSubmitDay30 = (ev: EvidenceRecord, condition: TreeCondition) => {
    setState((prev) => submitDay30Evidence(prev, ev, condition));
    showToast('Day-30 photo submitted · Under review');
  };

  const handleApproveDay30 = (evidenceId: string, report: ReviewReport) => {
    setState((prev) => {
      const next = approveDay30Milestone(prev, evidenceId, report);
      if (next !== prev) {
        showToast(`Approved in prototype · Wallet ₹${prev.wallet.available} → ₹${next.wallet.available}`);
      }
      return next;
    });
  };

  const handleAssignEscrow = (input: {
    title: string;
    instructions: string;
    reward: number;
    deadline: string;
    helperId: string;
  }): string | undefined => {
    let err: string | undefined;
    setState((prev) => {
      const res = assignAndEscrowCareTask(prev, input);
      err = res.error;
      if (!res.error) {
        showToast(`₹${input.reward} held in virtual escrow · Wallet ₹${res.next.wallet.available}`);
      }
      return res.next;
    });
    return err;
  };

  const handleSubmitProof = (taskId: string, ev: EvidenceRecord, simulated: boolean) => {
    setState((prev) => submitTaskProof(prev, taskId, ev, simulated));
    showToast(simulated ? 'Simulated helper proof submitted' : 'Helper proof photo submitted');
  };

  const handleReleaseEscrow = (taskId: string) => {
    setState((prev) => {
      const next = approveAndReleaseEscrow(prev, taskId);
      if (next !== prev) {
        showToast(`Escrow released to helper · Wallet stays ₹${next.wallet.available}`);
      }
      return next;
    });
  };

  const handleWithdraw = (input: {
    amount: number;
    method: 'upi' | 'bank';
    destination: string;
    accountName?: string;
    ifsc?: string;
  }): string | undefined => {
    let err: string | undefined;
    setState((prev) => {
      const res = applyWithdraw(prev, input);
      err = res.error;
      if (!res.error) {
        showToast(
          `Simulated ${input.method === 'upi' ? 'UPI' : 'Bank'} withdrawal ₹${input.amount} · Avail ₹${res.next.wallet.available}`,
        );
      }
      return res.next;
    });
    return err;
  };

  const pendingBaselineEv = state.pendingBaselineEvidenceId
    ? state.evidence.find((e) => e.id === state.pendingBaselineEvidenceId) ?? null
    : null;

  return (
    <>
      {!showIntro && (
        <>
          {/* Step 1: Login (Fresh Profile OR Presentation Demo Account) */}
          {!state.sessionSignedIn || !state.profile ? (
            <LoginScreen
              existingProfile={state.profile}
              hasTree={Boolean(state.tree)}
              onCreateAccount={handleCreateAccount}
              onResumeAccount={handleResumeAccount}
              onReplayIntro={handleReplayIntro}
            />
          ) : !state.tree ? (
            /* Step 2: Register Tree (Plant new / Adopt existing) */
            <TreeRegistrationScreen
              profile={state.profile}
              onRegister={handleRegisterTree}
              onSignOut={handleSignOut}
            />
          ) : !state.tree.baselineActive ? (
            /* Steps 3 & 4: Day-00 Baseline Photo + Visible 5-Stage Review */
            <BaselineSubmitScreen
              profile={state.profile}
              tree={state.tree}
              pendingEvidence={pendingBaselineEv}
              onSavePendingEvidence={handleSaveBaselinePending}
              onActivateBaseline={handleActivateBaseline}
              onSignOut={handleSignOut}
            />
          ) : (
            /* Steps 5–12: Main 4-Tab Flow (Home -> My Tree -> Care -> Impact) */
            <AppShell
              activeTab={activeTab}
              profile={state.profile}
              wallet={state.wallet}
              treeName={state.tree.name}
              onSelectTab={setActiveTab}
              onSignOut={handleSignOut}
              onResetAll={handleResetAll}
              onReplayIntro={handleReplayIntro}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  {activeTab === 'home' && (
                    <DashboardView
                      state={state}
                      onNavigate={setActiveTab}
                      onAdvanceDay30={handleAdvanceDay30}
                    />
                  )}
                  {activeTab === 'tree' && (
                    <MyTreeView
                      state={state}
                      onAdvanceDay30={handleAdvanceDay30}
                      onSubmitDay30={handleSubmitDay30}
                      onApproveDay30={handleApproveDay30}
                    />
                  )}
                  {activeTab === 'care' && (
                    <CareView
                      state={state}
                      onAssignEscrow={handleAssignEscrow}
                      onSubmitProof={handleSubmitProof}
                      onReleaseEscrow={handleReleaseEscrow}
                    />
                  )}
                  {activeTab === 'impact' && (
                    <ImpactView
                      state={state}
                      onReportDownloaded={(fmt) => showToast(`Downloaded report (.${fmt})`)}
                      onWithdraw={handleWithdraw}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </AppShell>
          )}
        </>
      )}

      {/* Real tiny falling botanical leaves following cursor (zero lag 120fps canvas!) */}
      <CursorLeavesOverlay />

      {/* Unobstructed Real-Time 3D Cinematic Intro */}
      {showIntro && <CinemaIntro key={introRunId} onComplete={() => setShowIntro(false)} />}

      {/* Clean iOS Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            className="ios-glass-strong pointer-events-none fixed left-1/2 top-4 z-[70] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-center text-[12.5px] font-medium text-white shadow-lg"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#b9e88c]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
