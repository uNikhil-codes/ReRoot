import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  FileJson,
  Landmark,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import type { AppState } from '../types';
import { downloadTreeReport } from '../store/appStore';

interface ImpactViewProps {
  state: AppState;
  onReportDownloaded: (format: 'html' | 'json') => void;
  onWithdraw: (input: {
    amount: number;
    method: 'upi' | 'bank';
    destination: string;
    accountName?: string;
    ifsc?: string;
  }) => string | undefined;
}

export const ImpactView: React.FC<ImpactViewProps> = ({
  state,
  onReportDownloaded,
  onWithdraw,
}) => {
  const { tree, wallet, transactions, tasks, reviewReports } = state;

  const [showWithdraw, setShowWithdraw] = useState(false);
  const [method, setMethod] = useState<'upi' | 'bank'>('upi');
  const [amount, setAmount] = useState<string>(() => (wallet.available >= 10 ? '10' : String(wallet.available || '')));
  const [upiId, setUpiId] = useState('');
  const [accountName, setAccountName] = useState(state.profile?.name ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [wdError, setWdError] = useState('');

  const approvedMilestones = tree
    ? tree.milestones.filter((m) => m.status === 'approved_in_prototype' || m.status === 'active_baseline')
    : [];

  const handleOpenWithdraw = () => {
    setAmount(wallet.available >= 10 ? '10' : wallet.available > 0 ? String(wallet.available) : '');
    setWdError('');
    setShowWithdraw(true);
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onWithdraw({
      amount: Number(amount),
      method,
      destination: method === 'upi' ? upiId : accountNumber,
      accountName: method === 'bank' ? accountName : undefined,
      ifsc: method === 'bank' ? ifsc : undefined,
    });
    if (err) {
      setWdError(err);
      return;
    }
    setWdError('');
    setShowWithdraw(false);
    setUpiId('');
    setAccountNumber('');
    setIfsc('');
  };

  const numericAmt = Math.max(0, Math.floor(Number(amount) || 0));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#cde5b8]">
            Impact &amp; Virtual Wallet
          </p>
          <h1 className="mt-1 font-serif text-[clamp(2rem,4vw,2.55rem)] font-normal leading-tight text-white">
            Your local ledger.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleOpenWithdraw}
            className="ios-pill-white flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-semibold"
          >
            <Landmark className="h-3.5 w-3.5" />
            Withdraw
          </button>
          <button
            type="button"
            onClick={() => {
              downloadTreeReport(state, 'html');
              onReportDownloaded('html');
            }}
            className="ios-icon-btn flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[12.5px] font-medium text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Report
          </button>
          <button
            type="button"
            onClick={() => {
              downloadTreeReport(state, 'json');
              onReportDownloaded('json');
            }}
            className="ios-icon-btn flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[12.5px] font-medium text-white"
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* 3-Bucket Clear Liquid Glass Wallet */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ios-white-card liquid-jelly rounded-[26px] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#c9e8b8]">
              Available
            </span>
            <Wallet className="h-4 w-4 text-[#a4f29e]" />
          </div>
          <p className="tabular-nums mt-2 text-[34px] font-semibold leading-none tracking-[-0.03em] text-white">
            ₹{wallet.available}
          </p>
          <p className="mt-1 text-[11.5px] text-white/60">Withdrawable balance</p>
        </div>

        <div className="clear-liquid liquid-jelly rounded-[26px] p-5">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-white/60">
            Virtual Escrow
          </span>
          <p className="tabular-nums mt-2 text-[34px] font-semibold leading-none tracking-[-0.03em] text-white">
            ₹{wallet.escrow}
          </p>
          <p className="mt-1 text-[11.5px] text-white/55">Locked for active tasks</p>
        </div>

        <div className="clear-liquid liquid-jelly rounded-[26px] p-5">
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-white/60">
            Helper Earned
          </span>
          <p className="tabular-nums mt-2 text-[34px] font-semibold leading-none tracking-[-0.03em] text-[#c9eba4]">
            ₹{wallet.helperEarned}
          </p>
          <p className="mt-1 text-[11.5px] text-white/55">Released after approval</p>
        </div>
      </div>

      {/* Compact Metrics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ios-glass-soft liquid-jelly rounded-[22px] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">Milestones</p>
          <p className="mt-1 text-[22px] font-semibold text-white">{approvedMilestones.length}</p>
        </div>
        <div className="ios-glass-soft liquid-jelly rounded-[22px] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">Reviews</p>
          <p className="mt-1 text-[22px] font-semibold text-white">{reviewReports.length}</p>
        </div>
        <div className="ios-glass-soft liquid-jelly rounded-[22px] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/55">Care Tasks</p>
          <p className="mt-1 text-[22px] font-semibold text-white">{tasks.length}</p>
        </div>
      </div>

      {/* Double-Entry Transaction Ledger */}
      <section className="clear-liquid rounded-[28px] p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold text-white">Wallet Transactions</h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-white/55">
            <ShieldCheck className="h-3.5 w-3.5 text-[#a4f29e]" />
            Double-entry local ledger
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-white/[0.03] p-5 text-center text-[13px] text-white/60">
            No transactions yet. Complete Day-30 check-in to record your first +₹20 credit.
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {transactions.map((tx) => {
              const isCredit = tx.direction === 'credit';
              return (
                <div
                  key={tx.id}
                  className="liquid-jelly flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-4 py-3"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isCredit
                          ? 'bg-[#8be896]/18 text-[#d4f7bf]'
                          : 'bg-amber-400/16 text-amber-200'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-[13.5px] font-medium text-white">{tx.description}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-white/45">
                        {tx.date} · {tx.reference}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={`tabular-nums text-[15px] font-semibold ${
                        isCredit ? 'text-[#c9f8b2]' : 'text-amber-200'
                      }`}
                    >
                      {isCredit ? '+' : '−'}₹{tx.amount}
                    </p>
                    <p className="font-mono text-[10px] text-white/45">
                      A:₹{tx.runningAvailable} · E:₹{tx.runningEscrow} · H:₹{tx.runningHelper}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Honest Prototype Notice */}
      <div className="flex items-center gap-2.5 rounded-2xl bg-white/[0.03] px-4 py-3 text-[12px] text-white/60">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9df098]" />
        Withdrawals (UPI / Bank Transfer) are simulated locally in this prototype — no real money leaves a bank.
      </div>

      {/* ===== iOS CLEAR LIQUID GLASS WITHDRAW MODAL (UPI + BANK TRANSFER!) ===== */}
      <AnimatePresence>
        {showWithdraw && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
            onClick={() => setShowWithdraw(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="ios-glass-strong w-full max-w-md rounded-[30px] p-6"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#b9f094]">
                    Simulated Payout
                  </p>
                  <h3 className="mt-1 text-[21px] font-semibold text-white">Withdraw Funds</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWithdraw(false)}
                  className="ios-icon-btn flex h-8 w-8 items-center justify-center rounded-full text-white"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Segmented UPI vs Direct Bank Transfer */}
              <div className="mt-5 grid grid-cols-2 rounded-full bg-white/[0.06] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMethod('upi');
                    setWdError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium transition-colors duration-200 ${
                    method === 'upi' ? 'ios-pill-white text-[#f4fff0]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  UPI Instant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('bank');
                    setWdError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium transition-colors duration-200 ${
                    method === 'bank' ? 'ios-pill-white text-[#f4fff0]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Bank Transfer
                </button>
              </div>

              <form onSubmit={handleWithdrawSubmit} className="mt-5 space-y-3.5">
                {/* Amount + Quick Chips */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className="text-white/75">Amount (₹)</span>
                    <span className="text-white/50">
                      Available: <strong className="text-[#c9f8b2]">₹{wallet.available}</strong>
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={wallet.available}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-[16px] font-semibold tabular-nums text-white placeholder-white/35 outline-none focus:bg-white/[0.11]"
                  />
                  <div className="mt-2 flex gap-2">
                    {[5, 10, wallet.available]
                      .filter((v, i, arr) => v > 0 && arr.indexOf(v) === i)
                      .map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setAmount(String(chip))}
                          className="ios-icon-btn rounded-full px-3 py-1 text-[11.5px] font-medium text-white/85"
                        >
                          {chip === wallet.available ? `Max (₹${chip})` : `₹${chip}`}
                        </button>
                      ))}
                  </div>
                </div>

                {method === 'upi' ? (
                  <div>
                    <label className="mb-1.5 block text-[12px] text-white/75">UPI ID</label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okaxis"
                      className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-[13.5px] text-white placeholder-white/35 outline-none focus:bg-white/[0.11]"
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="Account holder name"
                      className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white placeholder-white/35 outline-none focus:bg-white/[0.11]"
                    />
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Bank account number"
                      className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white placeholder-white/35 outline-none focus:bg-white/[0.11]"
                    />
                    <input
                      type="text"
                      value={ifsc}
                      onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                      placeholder="IFSC Code (e.g. HDFC0001234)"
                      className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 font-mono text-[13px] text-white placeholder-white/35 outline-none focus:bg-white/[0.11]"
                    />
                  </div>
                )}

                {wdError && (
                  <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-[12px] text-rose-100">
                    {wdError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={wallet.available <= 0}
                  className="ios-pill-white mt-2 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14px] font-semibold disabled:opacity-40"
                >
                  Confirm {method === 'upi' ? 'UPI' : 'Bank'} Withdrawal
                  {numericAmt > 0 && wallet.available >= numericAmt && (
                    <span className="tabular-nums opacity-85">· ₹{numericAmt}</span>
                  )}
                </button>
                <p className="text-center text-[11px] text-white/45">
                  Remaining after withdrawal: ₹{Math.max(0, wallet.available - numericAmt)} · Escrow untouched (₹{wallet.escrow})
                </p>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
