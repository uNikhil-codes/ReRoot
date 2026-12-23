import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Leaf, Play, Sparkles, UserPlus } from 'lucide-react';
import type { AccountMode, UserProfile } from '../types';
import { DEMO_ACCOUNT_DEFAULTS } from '../store/appStore';

interface LoginScreenProps {
  existingProfile: UserProfile | null;
  hasTree: boolean;
  onCreateAccount: (name: string, email: string, mode: AccountMode) => void;
  onResumeAccount: () => void;
  onReplayIntro: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  existingProfile,
  hasTree,
  onCreateAccount,
  onResumeAccount,
  onReplayIntro,
}) => {
  const [tab, setTab] = useState<'fresh' | 'demo'>('fresh');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleFreshSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Enter your full name to create your local caretaker profile.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    onCreateAccount(name.trim(), email.trim(), 'fresh');
  };

  const handleDemoStart = () => {
    setError('');
    onCreateAccount(DEMO_ACCOUNT_DEFAULTS.name, DEMO_ACCOUNT_DEFAULTS.email, 'demo');
  };

  return (
    <div className="botanical-canvas relative flex min-h-screen flex-col justify-between overflow-x-hidden px-5 py-6 sm:px-8 sm:py-8">
      {/* Subtle real botanical sanctuary backdrop behind frosted glass */}
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-22"
        style={{ backgroundImage: "url('/cinema/07-sanctuary-bg.jpg')" }}
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#132214]/75 via-[#182a19]/65 to-[#0e190f]/90" />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.4)]">
            <Leaf className="h-4.5 w-4.5 text-[#1e3a1f]" strokeWidth={2.4} />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.025em] text-white">ReRoot</span>
        </div>

        <button
          type="button"
          onClick={onReplayIntro}
          className="ios-icon-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-white/90"
        >
          <Play className="h-3 w-3 fill-current" />
          Replay Intro
        </button>
      </header>

      {/* Center Apple Liquid Glass Login Card */}
      <main className="relative z-10 mx-auto my-8 flex w-full max-w-[440px] flex-col items-center gap-4">
        {existingProfile && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="ios-glass flex w-full items-center justify-between gap-3 rounded-[24px] px-5 py-3.5"
          >
            <div className="min-w-0">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#cde5b8]">
                Saved {existingProfile.mode === 'demo' ? 'Demo Account' : 'Local Profile'}
              </p>
              <p className="truncate text-[14px] font-semibold text-white">
                {existingProfile.name}
              </p>
              <p className="truncate text-[11.5px] text-white/60">
                {hasTree ? 'Tree passport preserved locally' : 'Continue to tree registration'}
              </p>
            </div>
            <button
              type="button"
              onClick={onResumeAccount}
              className="ios-pill-white shrink-0 rounded-full px-4 py-2 text-[12.5px] font-semibold transition hover:brightness-95 active:scale-[0.97]"
            >
              Resume
            </button>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="ios-glass w-full rounded-[32px] p-7 sm:p-8"
        >
          <div className="text-center">
            <h1 className="font-serif text-[clamp(2.1rem,5vw,2.75rem)] font-normal leading-[1.04] tracking-[-0.03em] text-white">
              Start your tree.
            </h1>
            <p className="mt-2 text-[13.5px] leading-[1.5] text-[#e3ece0]/75">
              Create a fresh local caretaker profile, or switch to the presentation demo account.
            </p>
          </div>

          {/* Segmented Mode Control (borderless iOS toggle style) */}
          <div className="mt-6 grid grid-cols-2 rounded-full bg-white/[0.06] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('fresh');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium transition ${
                tab === 'fresh' ? 'ios-pill-white text-[#152516]' : 'text-white/75 hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              New Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('demo');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium transition ${
                tab === 'demo' ? 'ios-pill-white text-[#152516]' : 'text-white/75 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Demo Account
            </button>
          </div>

          {tab === 'fresh' ? (
            <form onSubmit={handleFreshSubmit} className="mt-6 space-y-3.5">
              <div>
                <label
                  htmlFor="reg-name"
                  className="mb-1.5 block text-[12px] font-medium text-white/80"
                >
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-[14px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-[12px] font-medium text-white/80"
                >
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-[14px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-rose-500/20 px-3 py-2 text-[12px] text-rose-100">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="ios-pill-white mt-2 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14.5px] font-semibold transition hover:brightness-95 active:scale-[0.98]"
              >
                Create Local Profile
                <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
              </button>

              <p className="pt-1 text-center text-[11.5px] leading-[1.45] text-white/55">
                Fresh start: Care Day 00, wallet ₹0, zero preloaded trees, evidence, or tasks.
              </p>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-[#cde5b8]/25 bg-[#b9e093]/10 p-4 text-left">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#d5eebc]">
                  Presentation Demo Mode
                </p>
                <p className="mt-1.5 text-[14px] font-semibold text-white">
                  {DEMO_ACCOUNT_DEFAULTS.name}
                </p>
                <p className="text-[12px] text-white/65">{DEMO_ACCOUNT_DEFAULTS.email}</p>
                <p className="mt-2.5 text-[12px] leading-[1.48] text-white/75">
                  Starts fresh at Tree Registration (Day 00 · ₹0) so you can show the entire flow
                  live—plus unlocks the <strong>Advance to Day 30</strong> demo clock control and
                  optional sample photos.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDemoStart}
                className="ios-pill-white flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[14.5px] font-semibold transition hover:brightness-95 active:scale-[0.98]"
              >
                Enter Demo Account
                <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
              </button>

              <p className="text-center text-[11px] text-white/50">
                Everything runs 100% locally in your browser with no external backend.
              </p>
            </div>
          )}
        </motion.div>
      </main>

      <footer className="relative z-10 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
        ReRoot · Community Afforestation Prototype
      </footer>
    </div>
  );
};
