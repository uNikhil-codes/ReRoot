export type AppTab = 'home' | 'tree' | 'care' | 'impact';
export type AccountMode = 'fresh' | 'demo';
export type TreeOrigin = 'Planted' | 'Adopted';
export type TreeCondition = 'Thriving' | 'Stable' | 'Needs Care';

export interface SamplePhotoOption {
  id: string;
  label: string;
  src: string;
  filename: string;
}

export interface ReviewStageRecord {
  id: string;
  label: string;
  status: 'pending' | 'checking' | 'passed';
  detail: string;
}

export interface ReviewReport {
  id: string;
  treeId: string;
  milestoneDay: number;
  evidenceId: string;
  completedAt: string;
  outcome: 'baseline_active' | 'ready_to_approve' | 'approved_in_prototype';
  stages: ReviewStageRecord[];
}

export interface EvidenceRecord {
  id: string;
  treeId: string;
  milestoneDay?: number;
  taskId?: string;
  filename: string;
  source: 'upload' | 'sample';
  mediaRef: string;
  sizeBytes?: number;
  widthPx?: number;
  heightPx?: number;
  condition?: TreeCondition;
  note: string;
  uploadedAt: string;
  submittedBy: string;
  status: 'under_review' | 'active_baseline' | 'approved_in_prototype' | 'rejected';
  reviewerNote?: string;
}

export interface TreeMilestone {
  day: 0 | 30 | 90 | 180;
  label: string;
  reward: number; // ₹ virtual credits
  status: 'active_baseline' | 'locked' | 'ready' | 'under_review' | 'approved_in_prototype';
  completedAt?: string;
  evidenceId?: string;
  reviewReportId?: string;
  note?: string;
}

export interface CareLogEntry {
  id: string;
  date: string;
  action: string;
  actor: string;
}

export interface TreePassport {
  id: string;
  passportCode: string;
  name: string;
  species: string;
  origin: TreeOrigin;
  location: string;
  registeredAt: string;
  caretakerName: string;
  condition: TreeCondition;
  careDay: number; // 0 initially, advances to 30 ONLY in demo mode
  baselineActive: boolean;
  baselinePhotoRef?: string;
  latestPhotoRef?: string;
  milestones: TreeMilestone[];
  careHistory: CareLogEntry[];
}

export interface HelperProfile {
  id: string;
  name: string;
  initials: string;
  roleLabel: string;
  completedTasks: number;
  aliveRate: number;
  distance: string;
  recentWork: string;
}

export interface CareTask {
  id: string;
  treeId: string;
  treeName: string;
  passportCode: string;
  title: string;
  instructions: string;
  reward: number; // ₹ held in virtual escrow
  createdAt: string;
  deadline: string;
  assignedHelperId: string;
  status: 'escrowed' | 'proof_submitted' | 'approved' | 'rejected';
  escrowFunded: boolean;
  escrowReleased: boolean;
  proofEvidenceId?: string;
  proofSimulated?: boolean;
  rejectionReason?: string;
}

export type TxBucket = 'available' | 'escrow' | 'helper';

export interface WalletTransaction {
  id: string;
  date: string;
  description: string;
  reference: string;
  bucket: TxBucket;
  direction: 'credit' | 'debit';
  amount: number;
  runningAvailable: number;
  runningEscrow: number;
  runningHelper: number;
  status: 'completed' | 'locked' | 'released';
  actorLabel: string;
}

export interface UserProfile {
  name: string;
  email: string;
  mode: AccountMode;
  createdAt: string;
}

export interface WalletState {
  available: number;
  escrow: number;
  helperEarned: number;
}

export interface AppState {
  version: 2;
  sessionSignedIn: boolean;
  profile: UserProfile | null;
  tree: TreePassport | null;
  wallet: WalletState;
  evidence: EvidenceRecord[];
  reviewReports: ReviewReport[];
  tasks: CareTask[];
  transactions: WalletTransaction[];
  helpers: HelperProfile[];
  /** Pending Day-00 baseline evidence waiting to finish visible review */
  pendingBaselineEvidenceId: string | null;
  /** Pending Day-30 check-in evidence waiting for visible review or approval */
  pendingDay30EvidenceId: string | null;
  /** Idempotency guards prevent duplicate rewards or escrow releases */
  creditedMilestoneKeys: string[];
  fundedTaskIds: string[];
  releasedTaskIds: string[];
}
