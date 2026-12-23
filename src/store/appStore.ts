import type {
  AccountMode,
  AppState,
  CareTask,
  EvidenceRecord,
  HelperProfile,
  ReviewReport,
  SamplePhotoOption,
  TreeCondition,
  TreeOrigin,
  TreePassport,
  WalletTransaction,
} from '../types';

export const APP_STORAGE_KEY = 'reroot_app_state_v2';

export const DEMO_ACCOUNT_DEFAULTS = {
  name: 'Aarav Mehta',
  email: 'aarav.demo@reroot.local',
};

export const SAMPLE_PHOTOS: SamplePhotoOption[] = [
  {
    id: 'sample-sapling',
    label: 'Sapling Sanctuary',
    src: '/cinema/07-sanctuary-bg.jpg',
    filename: 'demo-sapling-baseline.jpg',
  },
  {
    id: 'sample-leaf',
    label: 'Peepal Leaf Macro',
    src: '/cinema/06-leaf-macro.jpg',
    filename: 'demo-day30-peepal-leaf.jpg',
  },
  {
    id: 'sample-canopy',
    label: 'Watering & Canopy',
    src: '/cinema/05-forest-canopy.jpg',
    filename: 'demo-care-canopy.jpg',
  },
];

export const DEFAULT_HELPERS: HelperProfile[] = [
  {
    id: 'hlp-ananya',
    name: 'Ananya Rao',
    initials: 'AR',
    roleLabel: 'Campus Volunteer',
    completedTasks: 14,
    aliveRate: 94,
    distance: '160 m away',
    recentWork: 'Watered East Walk Jamun sapling',
  },
  {
    id: 'hlp-rohan',
    name: 'Rohan Kulkarni',
    initials: 'RK',
    roleLabel: 'Local Helper',
    completedTasks: 9,
    aliveRate: 89,
    distance: '310 m away',
    recentWork: 'Checked bamboo guard near Block B',
  },
  {
    id: 'hlp-meera',
    name: 'Meera Nair',
    initials: 'MN',
    roleLabel: 'Student Steward',
    completedTasks: 6,
    aliveRate: 86,
    distance: '420 m away',
    recentWork: 'Refreshed mulch ring at Library lawn',
  },
];

export function formatTimestamp(d = new Date()): string {
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generatePassportCode(species: string): string {
  const prefix = species.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'TRE';
  const num = String(1000 + Math.floor(Math.random() * 8999));
  return `RR-${prefix}-${num}`;
}

export function createEmptyAppState(): AppState {
  return {
    version: 2,
    sessionSignedIn: false,
    profile: null,
    tree: null,
    wallet: {
      available: 0,
      escrow: 0,
      helperEarned: 0,
    },
    evidence: [],
    reviewReports: [],
    tasks: [],
    transactions: [],
    helpers: DEFAULT_HELPERS,
    pendingBaselineEvidenceId: null,
    pendingDay30EvidenceId: null,
    creditedMilestoneKeys: [],
    fundedTaskIds: [],
    releasedTaskIds: [],
  };
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined') return createEmptyAppState();
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return createEmptyAppState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || parsed.version !== 2 || !parsed.wallet) {
      return createEmptyAppState();
    }
    return {
      ...createEmptyAppState(),
      ...parsed,
      helpers: parsed.helpers?.length ? parsed.helpers : DEFAULT_HELPERS,
    };
  } catch {
    return createEmptyAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota issues gracefully
  }
}

export function clearAppStorage(): void {
  try {
    window.localStorage.removeItem(APP_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Step 1: Create fresh local caretaker profile OR start the single presentation Demo Account.
 * Both begin cleanly with ZERO preloaded tree, ₹0 wallet, no evidence, transactions, or tasks.
 */
export function createAccountState(name: string, email: string, mode: AccountMode): AppState {
  const clean = createEmptyAppState();
  return {
    ...clean,
    sessionSignedIn: true,
    profile: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mode,
      createdAt: formatTimestamp(),
    },
  };
}

/**
 * Step 2: Register a new or adopted tree. Strict initial state: Day 00, ₹0 wallet, empty history.
 */
export function registerTree(
  state: AppState,
  input: { name: string; species: string; origin: TreeOrigin; location: string },
): AppState {
  if (!state.profile) return state;
  const now = formatTimestamp();
  const passportCode = generatePassportCode(input.species);
  const tree: TreePassport = {
    id: `tree-${Date.now()}`,
    passportCode,
    name: input.name.trim(),
    species: input.species.trim(),
    origin: input.origin,
    location: input.location.trim(),
    registeredAt: now,
    caretakerName: state.profile.name,
    condition: 'Stable',
    careDay: 0,
    baselineActive: false,
    milestones: [
      { day: 0, label: 'Day-00 Baseline', reward: 0, status: 'ready' },
      { day: 30, label: 'Day-30 Check-In', reward: 20, status: 'locked' },
      { day: 90, label: 'Day-90 Check-In', reward: 40, status: 'locked' },
      { day: 180, label: 'Day-180 Strong', reward: 60, status: 'locked' },
    ],
    careHistory: [
      {
        id: `log-reg-${Date.now()}`,
        date: now,
        action: `${input.origin === 'Planted' ? 'Planted' : 'Adopted'} tree registered · Passport ${passportCode} created`,
        actor: state.profile.name,
      },
    ],
  };
  return {
    ...state,
    tree,
    pendingBaselineEvidenceId: null,
    pendingDay30EvidenceId: null,
  };
}

/**
 * Step 3 -> 4: Complete visible Day-00 Baseline review. Saves report, activates tree, NO reward!
 */
export function activateBaseline(
  state: AppState,
  evidenceId: string,
  report: ReviewReport,
): AppState {
  if (!state.tree) return state;
  const ev = state.evidence.find((e) => e.id === evidenceId);
  if (!ev) return state;
  const now = formatTimestamp();

  return {
    ...state,
    pendingBaselineEvidenceId: null,
    evidence: state.evidence.map((e) =>
      e.id === evidenceId
        ? { ...e, status: 'active_baseline', reviewerNote: 'Day-00 baseline verified locally (no survival reward).' }
        : e,
    ),
    reviewReports: [{ ...report, outcome: 'baseline_active' }, ...state.reviewReports],
    tree: {
      ...state.tree,
      baselineActive: true,
      condition: ev.condition ?? state.tree.condition,
      baselinePhotoRef: ev.mediaRef,
      latestPhotoRef: ev.mediaRef,
      milestones: state.tree.milestones.map((m) =>
        m.day === 0
          ? {
              ...m,
              status: 'active_baseline',
              completedAt: now,
              evidenceId,
              reviewReportId: report.id,
              note: 'Baseline saved · ₹0 reward on Day 00.',
            }
          : m,
      ),
      careHistory: [
        {
          id: `log-base-${Date.now()}`,
          date: now,
          action: 'Day-00 baseline review completed · Tree is now active (₹0 reward)',
          actor: 'Local Review Pipeline',
        },
        ...state.tree.careHistory,
      ],
    },
  };
}

/**
 * Step 6: Advance care clock to Day 30 — STRICTLY allowed in DEMO mode only!
 */
export function advanceDemoClockToDay30(state: AppState): AppState {
  if (!state.profile || state.profile.mode !== 'demo') return state;
  if (!state.tree || !state.tree.baselineActive || state.tree.careDay >= 30) return state;
  const now = formatTimestamp();

  return {
    ...state,
    tree: {
      ...state.tree,
      careDay: 30,
      milestones: state.tree.milestones.map((m) =>
        m.day === 30 && m.status === 'locked'
          ? { ...m, status: 'ready', note: 'Demo clock reached Day 30 · Submit check-in photo.' }
          : m,
      ),
      careHistory: [
        {
          id: `log-d30-clk-${Date.now()}`,
          date: now,
          action: 'Demo care clock advanced from Day 00 to Day 30',
          actor: 'Demo Mode Control',
        },
        ...state.tree.careHistory,
      ],
    },
  };
}

/**
 * Step 7: Mark Day-30 evidence as "Under review" and attach latest photo preview.
 */
export function submitDay30Evidence(
  state: AppState,
  ev: EvidenceRecord,
  condition: TreeCondition,
): AppState {
  if (!state.tree) return state;
  const now = formatTimestamp();
  return {
    ...state,
    pendingDay30EvidenceId: ev.id,
    evidence: [ev, ...state.evidence],
    tree: {
      ...state.tree,
      condition,
      latestPhotoRef: ev.mediaRef,
      milestones: state.tree.milestones.map((m) =>
        m.day === 30
          ? {
              ...m,
              status: 'under_review',
              evidenceId: ev.id,
              note: 'Submitted · running visible 5-stage review.',
            }
          : m,
      ),
      careHistory: [
        {
          id: `log-d30-sub-${Date.now()}`,
          date: now,
          action: `Day-30 check-in evidence submitted (${ev.filename}) · Under review`,
          actor: state.profile?.name ?? 'Caretaker',
        },
        ...state.tree.careHistory,
      ],
    },
  };
}

/**
 * Step 8: Approve Day-30 demo result ONCE -> +₹20 virtual credits (strict idempotency!).
 */
export function approveDay30Milestone(
  state: AppState,
  evidenceId: string,
  report: ReviewReport,
): AppState {
  if (!state.tree || !state.profile) return state;
  const key = `${state.tree.id}:30`;
  if (state.creditedMilestoneKeys.includes(key)) {
    return state; // Zero duplicate rewards!
  }
  const reward = 20;
  const newAvailable = state.wallet.available + reward;
  const now = formatTimestamp();

  const tx: WalletTransaction = {
    id: `tx-d30-${Date.now()}`,
    date: now,
    description: `Day-30 Check-In Reward · ${state.tree.name} (Approved in prototype)`,
    reference: `M-D30 · ${state.tree.passportCode}`,
    bucket: 'available',
    direction: 'credit',
    amount: reward,
    runningAvailable: newAvailable,
    runningEscrow: state.wallet.escrow,
    runningHelper: state.wallet.helperEarned,
    status: 'completed',
    actorLabel: 'Prototype Reward Pool',
  };

  return {
    ...state,
    pendingDay30EvidenceId: null,
    creditedMilestoneKeys: [...state.creditedMilestoneKeys, key],
    wallet: {
      ...state.wallet,
      available: newAvailable,
    },
    evidence: state.evidence.map((e) =>
      e.id === evidenceId
        ? {
            ...e,
            status: 'approved_in_prototype',
            reviewerNote: 'Approved in prototype · +₹20 virtual credits issued once.',
          }
        : e,
    ),
    reviewReports: [{ ...report, outcome: 'approved_in_prototype' }, ...state.reviewReports],
    tree: {
      ...state.tree,
      milestones: state.tree.milestones.map((m) =>
        m.day === 30
          ? {
              ...m,
              status: 'approved_in_prototype',
              completedAt: now,
              evidenceId,
              reviewReportId: report.id,
              note: 'Approved in prototype · +₹20 virtual credits issued.',
            }
          : m,
      ),
      careHistory: [
        {
          id: `log-d30-app-${Date.now()}`,
          date: now,
          action: 'Day-30 milestone Approved in prototype (+₹20 virtual credits)',
          actor: state.profile.name,
        },
        ...state.tree.careHistory,
      ],
    },
    transactions: [tx, ...state.transactions],
  };
}

/**
 * Step 9A: Create & assign a care task, moving reward into virtual escrow (₹20 -> ₹10 available, ₹10 escrow!).
 */
export function assignAndEscrowCareTask(
  state: AppState,
  input: {
    title: string;
    instructions: string;
    reward: number;
    deadline: string;
    helperId: string;
  },
): { next: AppState; error?: string } {
  if (!state.tree || !state.profile) {
    return { next: state, error: 'Register and activate a tree first.' };
  }
  const helper = state.helpers.find((h) => h.id === input.helperId);
  if (!helper) return { next: state, error: 'Select a helper.' };
  if (input.reward <= 0) return { next: state, error: 'Escrow amount must be greater than ₹0.' };
  if (state.wallet.available < input.reward) {
    return {
      next: state,
      error: `Not enough available credits (need ₹${input.reward}, have ₹${state.wallet.available}).`,
    };
  }

  const taskId = `task-${Date.now()}`;
  const now = formatTimestamp();
  const newAvailable = state.wallet.available - input.reward;
  const newEscrow = state.wallet.escrow + input.reward;

  const task: CareTask = {
    id: taskId,
    treeId: state.tree.id,
    treeName: state.tree.name,
    passportCode: state.tree.passportCode,
    title: input.title.trim(),
    instructions: input.instructions.trim(),
    reward: input.reward,
    createdAt: now,
    deadline: input.deadline,
    assignedHelperId: helper.id,
    status: 'escrowed',
    escrowFunded: true,
    escrowReleased: false,
  };

  const tx: WalletTransaction = {
    id: `tx-esc-${Date.now()}`,
    date: now,
    description: `Virtual Escrow Held · ${task.title} → ${helper.name}`,
    reference: `ESC-${taskId.slice(-5).toUpperCase()}`,
    bucket: 'escrow',
    direction: 'debit',
    amount: input.reward,
    runningAvailable: newAvailable,
    runningEscrow: newEscrow,
    runningHelper: state.wallet.helperEarned,
    status: 'locked',
    actorLabel: `${state.profile.name} → Escrow`,
  };

  return {
    next: {
      ...state,
      wallet: {
        ...state.wallet,
        available: newAvailable,
        escrow: newEscrow,
      },
      fundedTaskIds: [...state.fundedTaskIds, taskId],
      tasks: [task, ...state.tasks],
      transactions: [tx, ...state.transactions],
      tree: {
        ...state.tree,
        careHistory: [
          {
            id: `log-esc-${Date.now()}`,
            date: now,
            action: `Delegated "${task.title}" to ${helper.name} (₹${task.reward} held in virtual escrow)`,
            actor: state.profile.name,
          },
          ...state.tree.careHistory,
        ],
      },
    },
  };
}

/**
 * Step 9B: Helper submits proof photo (uploaded or explicitly simulated).
 */
export function submitTaskProof(
  state: AppState,
  taskId: string,
  ev: EvidenceRecord,
  simulated: boolean,
): AppState {
  return {
    ...state,
    evidence: [ev, ...state.evidence],
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: 'proof_submitted',
            proofEvidenceId: ev.id,
            proofSimulated: simulated,
            rejectionReason: undefined,
          }
        : t,
    ),
  };
}

/**
 * Step 9C: Caretaker approves helper proof -> releases escrow to helper!
 * Available wallet stays EXACTLY unchanged (no second deduction!).
 */
export function approveAndReleaseEscrow(state: AppState, taskId: string): AppState {
  if (state.releasedTaskIds.includes(taskId)) return state;
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || !task.escrowFunded || task.escrowReleased) return state;
  if (state.wallet.escrow < task.reward) return state;

  const helper = state.helpers.find((h) => h.id === task.assignedHelperId);
  const helperName = helper?.name ?? 'Demo Helper';
  const now = formatTimestamp();
  const newEscrow = state.wallet.escrow - task.reward;
  const newHelperEarned = state.wallet.helperEarned + task.reward;
  const ref = `REL-${taskId.slice(-5).toUpperCase()}`;

  const escrowOutTx: WalletTransaction = {
    id: `tx-rel-out-${Date.now()}`,
    date: now,
    description: `Escrow Released (No 2nd Deduction) · ${task.title}`,
    reference: ref,
    bucket: 'escrow',
    direction: 'debit',
    amount: task.reward,
    runningAvailable: state.wallet.available,
    runningEscrow: newEscrow,
    runningHelper: newHelperEarned,
    status: 'released',
    actorLabel: 'Virtual Escrow Vault',
  };

  const helperInTx: WalletTransaction = {
    id: `tx-rel-in-${Date.now() + 1}`,
    date: now,
    description: `Care Reward Earned · ${helperName}`,
    reference: ref,
    bucket: 'helper',
    direction: 'credit',
    amount: task.reward,
    runningAvailable: state.wallet.available,
    runningEscrow: newEscrow,
    runningHelper: newHelperEarned,
    status: 'completed',
    actorLabel: `${helperName} (Helper)`,
  };

  return {
    ...state,
    wallet: {
      available: state.wallet.available,
      escrow: newEscrow,
      helperEarned: newHelperEarned,
    },
    releasedTaskIds: [...state.releasedTaskIds, taskId],
    tasks: state.tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'approved', escrowReleased: true } : t,
    ),
    evidence: state.evidence.map((ev) =>
      ev.id === task.proofEvidenceId
        ? { ...ev, status: 'approved_in_prototype', reviewerNote: 'Proof approved · virtual escrow released.' }
        : ev,
    ),
    helpers: state.helpers.map((h) =>
      h.id === task.assignedHelperId
        ? { ...h, completedTasks: h.completedTasks + 1, recentWork: `${task.title} (${task.treeName})` }
        : h,
    ),
    tree: state.tree
      ? {
          ...state.tree,
          careHistory: [
            {
              id: `log-rel-${Date.now()}`,
              date: now,
              action: `Approved ${helperName}'s proof · ₹${task.reward} escrow released (wallet stayed ₹${state.wallet.available})`,
              actor: state.profile?.name ?? 'Caretaker',
            },
            ...state.tree.careHistory,
          ],
        }
      : null,
    transactions: [helperInTx, escrowOutTx, ...state.transactions],
  };
}

/**
 * Simulated Withdrawal (UPI or Direct Bank Transfer) — strictly deducts ONLY from available wallet!
 * Never touches virtual escrow. Always recorded cleanly in the local double-entry ledger.
 */
export function applyWithdraw(
  state: AppState,
  input: {
    amount: number;
    method: 'upi' | 'bank';
    destination: string;
    accountName?: string;
    ifsc?: string;
  },
): { next: AppState; error?: string } {
  if (!state.profile) return { next: state, error: 'Sign in first.' };
  const amt = Math.floor(Number(input.amount));
  if (!Number.isFinite(amt) || amt <= 0) {
    return { next: state, error: 'Enter a withdrawal amount greater than ₹0.' };
  }
  if (amt > state.wallet.available) {
    return {
      next: state,
      error: `Amount exceeds available balance (have ₹${state.wallet.available}; escrow ₹${state.wallet.escrow} is locked).`,
    };
  }
  const dest = input.destination.trim();
  if (input.method === 'upi' && !dest.includes('@')) {
    return { next: state, error: 'Enter a valid UPI ID (e.g., name@okaxis).' };
  }
  if (input.method === 'bank' && dest.length < 6) {
    return { next: state, error: 'Enter a valid bank account number.' };
  }
  if (input.method === 'bank' && (!input.ifsc || input.ifsc.trim().length < 5)) {
    return { next: state, error: 'Enter a valid IFSC code.' };
  }

  const now = formatTimestamp();
  const newAvailable = state.wallet.available - amt;
  const masked =
    input.method === 'upi'
      ? dest
      : `A/C ••••${dest.slice(-4)}${input.ifsc ? ` (${input.ifsc.toUpperCase()})` : ''}`;

  const tx: WalletTransaction = {
    id: `tx-wd-${Date.now()}`,
    date: now,
    description: `Withdrawal (${input.method === 'upi' ? 'UPI' : 'Bank Transfer'}) · ${masked} (Simulated)`,
    reference: `WD-${input.method.toUpperCase()}-${String(Date.now()).slice(-4)}`,
    bucket: 'available',
    direction: 'debit',
    amount: amt,
    runningAvailable: newAvailable,
    runningEscrow: state.wallet.escrow,
    runningHelper: state.wallet.helperEarned,
    status: 'completed',
    actorLabel: `${state.profile.name} (Simulated Payout)`,
  };

  return {
    next: {
      ...state,
      wallet: {
        ...state.wallet,
        available: newAvailable,
      },
      transactions: [tx, ...state.transactions],
    },
  };
}

/**
 * Step 11: Real downloadable report containing current user's tree, reviews, wallet & care records.
 */
export function downloadTreeReport(state: AppState, format: 'html' | 'json'): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const treeName = state.tree?.passportCode ?? 'profile';

  if (format === 'json') {
    const payload = {
      generatedAt: new Date().toISOString(),
      disclaimer:
        'LOCAL PROTOTYPE REPORT — Profile, tree passport, photo reviews, virtual credits, and escrow actions are stored locally in your browser.',
      profile: state.profile,
      tree: state.tree,
      wallet: state.wallet,
      evidence: state.evidence.map(({ mediaRef, ...rest }) => ({
        ...rest,
        storage: mediaRef.startsWith('idb:') ? 'IndexedDB Local Upload' : 'Bundled Sample Photo',
      })),
      reviewReports: state.reviewReports,
      tasks: state.tasks,
      transactions: state.transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ReRoot-Report-${treeName}-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

  const msRows = state.tree
    ? state.tree.milestones
        .map(
          (m) => `<tr>
          <td>Day ${String(m.day).padStart(2, '0')}</td>
          <td>${m.label}</td>
          <td>${m.status.replace(/_/g, ' ')}</td>
          <td>₹${m.reward}</td>
          <td>${m.completedAt ?? '—'}</td>
        </tr>`,
        )
        .join('')
    : `<tr><td colspan="5">No tree registered yet.</td></tr>`;

  const txRows = state.transactions.length
    ? state.transactions
        .map(
          (t) => `<tr>
          <td>${t.date}</td>
          <td>${t.description}<br><small style="color:#5c6e60">${t.reference}</small></td>
          <td>${t.bucket.toUpperCase()}</td>
          <td style="text-align:right;font-weight:600;color:${t.direction === 'credit' ? '#1c5d32' : '#7a4f16'}">${t.direction === 'credit' ? '+' : '−'}₹${t.amount}</td>
          <td style="text-align:right;font-family:monospace">₹${t.runningAvailable} / ₹${t.runningEscrow} / ₹${t.runningHelper}</td>
        </tr>`,
        )
        .join('')
    : `<tr><td colspan="5">No wallet transactions recorded yet.</td></tr>`;

  const taskRows = state.tasks.length
    ? state.tasks
        .map((tk) => {
          const helper = state.helpers.find((h) => h.id === tk.assignedHelperId);
          return `<tr>
            <td>${tk.title}</td>
            <td>${helper?.name ?? 'Helper'}</td>
            <td>₹${tk.reward}</td>
            <td>${tk.proofSimulated ? 'Simulated proof' : tk.proofEvidenceId ? 'Uploaded photo' : 'Pending'}</td>
            <td>${tk.status.replace(/_/g, ' ')}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="5">No delegation tasks yet.</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>ReRoot Report — ${treeName}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #edf3ea; color: #16261a; margin: 0; padding: 36px; }
  .sheet { max-width: 920px; margin: 0 auto; background: #fff; border-radius: 20px; border: 1px solid #d5e1d1; padding: 36px; }
  .banner { background: #fff6e6; border: 1px solid #eed6a4; color: #6e4f16; border-radius: 12px; padding: 12px 16px; font-size: 13px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 26px; }
  h2 { margin-top: 26px; font-size: 15px; border-bottom: 1px solid #e2ebe0; padding-bottom: 6px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
  .kpi { background: #f4f8f2; border: 1px solid #dce6d8; border-radius: 14px; padding: 14px; }
  .kpi span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #5b6e5e; }
  .kpi strong { display: block; font-size: 20px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
  th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e6eee4; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #586c5c; background: #f6f9f4; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="banner"><strong>Local Prototype Report:</strong> All reviews, virtual credits, and escrow transactions are stored locally in this browser for ReRoot demonstration.</div>
    <h1>ReRoot — Tree Passport &amp; Care Report</h1>
    <p style="color:#536657;margin:6px 0 0">Caretaker: ${state.profile?.name ?? '—'} (${state.profile?.email ?? '—'}) · Mode: ${state.profile?.mode ?? 'fresh'} · Generated ${formatTimestamp()}</p>
    ${
      state.tree
        ? `<p style="color:#304535;margin:10px 0 0"><strong>${state.tree.name}</strong> (${state.tree.species}) · Passport <code>${state.tree.passportCode}</code> · ${state.tree.origin} · ${state.tree.location} · Care Day ${String(state.tree.careDay).padStart(2, '0')}</p>`
        : ''
    }
    <div class="grid">
      <div class="kpi"><span>Care Day</span><strong>Day ${String(state.tree?.careDay ?? 0).padStart(2, '0')}</strong></div>
      <div class="kpi"><span>Available Credits</span><strong>₹${state.wallet.available}</strong></div>
      <div class="kpi"><span>Virtual Escrow</span><strong>₹${state.wallet.escrow}</strong></div>
      <div class="kpi"><span>Helper Earned</span><strong>₹${state.wallet.helperEarned}</strong></div>
    </div>
    <h2>Milestone Timeline</h2>
    <table><thead><tr><th>Day</th><th>Milestone</th><th>Status</th><th>Credit</th><th>Completed</th></tr></thead><tbody>${msRows}</tbody></table>
    <h2>Care Delegation &amp; Escrow</h2>
    <table><thead><tr><th>Task</th><th>Helper</th><th>Escrow</th><th>Proof</th><th>Status</th></tr></thead><tbody>${taskRows}</tbody></table>
    <h2>Wallet Transaction Ledger</h2>
    <table><thead><tr><th>Date</th><th>Description</th><th>Bucket</th><th style="text-align:right">Amount</th><th style="text-align:right">Avail / Escrow / Helper</th></tr></thead><tbody>${txRows}</tbody></table>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ReRoot-Report-${treeName}-${dateStamp}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
