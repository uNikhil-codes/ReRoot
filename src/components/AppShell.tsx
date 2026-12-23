import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronRight,
  Droplets,
  Home,
  Leaf,
  LogOut,
  Play,
  RotateCcw,
  Sprout,
  Wallet,
  X,
} from 'lucide-react';
import type { AppTab, UserProfile, WalletState } from '../types';

interface AppShellProps {
  activeTab: AppTab;
  profile: UserProfile;
  wallet: WalletState;
  treeName: string;
  onSelectTab: (tab: AppTab) => void;
  onSignOut: () => void;
  onResetAll: () => void;
  onReplayIntro: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tree', label: 'My Tree', icon: Sprout },
  { id: 'care', label: 'Care', icon: Droplets },
  { id: 'impact', label: 'Impact', icon: BarChart3 },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  profile,
  wallet,
  treeName,
  onSelectTab,
  onSignOut,
  onResetAll,
  onReplayIntro,
  children,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const initials = profile.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="botanical-canvas relative min-h-screen w-full overflow-x-hidden">
      {/* Drifting emerald/teal luminous orbs refracting right behind clear liquid glass! */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-orb-drift absolute left-[34%] top-[14%] h-[460px] w-[460px] rounded-full bg-[#36c96c]/18 blur-[120px]" />
        <div className="absolute -left-24 bottom-[10%] h-[380px] w-[380px] rounded-full bg-[#1fa06f]/20 blur-[120px]" />
        <div className="absolute -right-24 top-[28%] h-[420px] w-[420px] rounded-full bg-[#1d8e8c]/18 blur-[130px]" />
      </div>

      <div className="relative z-10 flex min-h-screen w-full">
        {/* Minimal Narrow Apple-Style Vertical Left Icon Rail (Desktop) */}
        <aside className="hidden lg:flex lg:w-[76px] lg:shrink-0 lg:flex-col lg:items-center lg:py-4 lg:pl-4">
          <div className="clear-liquid sticky top-4 flex h-[calc(100vh-32px)] w-[60px] flex-col items-center justify-between rounded-full py-3.5">
            {/* Brand Badge */}
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="ios-pill-white flex h-10 w-10 items-center justify-center rounded-full"
              title="ReRoot Home"
            >
              <Leaf className="h-4.5 w-4.5 text-[#f4fff0]" strokeWidth={2.4} />
            </button>

            {/* Primary Nav Icons */}
            <nav aria-label="Primary icon navigation" className="flex flex-col items-center gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 ${
                      active ? 'text-[#f4fff0]' : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="rail-active-pill"
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="ios-pill-white absolute inset-0 rounded-full"
                      />
                    )}
                    <Icon className="relative z-10 h-[18px] w-[18px]" />
                  </button>
                );
              })}
            </nav>

            {/* Utility Controls + Profile Avatar */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onReplayIntro}
                title="Replay 3D Intro"
                aria-label="Replay 3D Intro"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                title="Reset App"
                aria-label="Reset App"
                className="flex h-9 w-9 items-center justify-center rounded-full text-amber-200/75 transition hover:bg-white/10 hover:text-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
              <span
                title={`${profile.name} (${profile.mode === 'demo' ? 'Demo' : 'Local'})`}
                className="mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-[#b9f094]/40 bg-[#49c66c]/20 text-[11px] font-semibold text-[#e6fad7]"
              >
                {initials}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Slim Apple Clear Liquid Glass Bar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 pb-2 pt-3.5 sm:px-6 lg:px-7 lg:pt-4">
            {/* Left Breadcrumb */}
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6fad7] text-[#0c1d10] lg:hidden">
                <Leaf className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <div className="flex min-w-0 items-center gap-1.5 text-[12.5px]">
                <span className="hidden text-white/45 sm:inline">ReRoot</span>
                <ChevronRight className="hidden h-3.5 w-3.5 text-white/30 sm:inline" />
                <span className="truncate font-semibold text-white">{treeName}</span>
                {profile.mode === 'demo' && (
                  <span className="hidden rounded-full border border-[#b9f094]/35 bg-[#70d878]/14 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#d8f7c4] sm:inline">
                    Demo
                  </span>
                )}
              </div>
            </div>

            {/* Center Clear Liquid Glass Segmented Tab Switcher (Desktop) */}
            <nav
              aria-label="Top segmented navigation"
              className="clear-liquid hidden items-center gap-1 rounded-full p-1 lg:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors duration-200 ${
                      active ? 'text-[#f4fff0]' : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="topbar-active-pill"
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="ios-pill-white absolute inset-0 rounded-full"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Wallet & Quick Utility Pills */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('impact')}
                className="clear-liquid liquid-jelly flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
              >
                <Wallet className="h-3.5 w-3.5 text-[#a8f29e]" />
                <span className="tabular-nums">₹{wallet.available}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="ios-icon-btn flex h-8 w-8 items-center justify-center rounded-full text-amber-200 lg:hidden"
                aria-label="Reset App"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="ios-icon-btn flex h-8 w-8 items-center justify-center rounded-full text-white lg:hidden"
                aria-label="Sign Out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 px-4 pb-32 pt-2 sm:px-6 lg:px-7 lg:pb-8 lg:pt-3">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Clear Liquid Glass Bottom Pill Bar */}
      <nav aria-label="Mobile navigation" className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <div className="ios-glass-strong mx-auto flex max-w-md items-center justify-between rounded-full p-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-2 text-[10.5px] font-medium transition-colors duration-200 ${
                  active ? 'text-[#f4fff0]' : 'text-white/65'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="ios-pill-white absolute inset-0 rounded-full"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Reset Confirmation Modal */}
      <AnimatePresence>
        {confirmReset && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
            onClick={() => setConfirmReset(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="ios-glass-strong w-full max-w-sm rounded-[30px] p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[19px] font-semibold text-white">Reset Everything?</h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.5] text-white/70">
                    Permanently clears your local profile, tree passport, uploaded photos, review
                    reports, wallet, and tasks, then restarts from Login.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="ios-icon-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-6 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-full bg-white/10 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-white/15"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetAll();
                  }}
                  className="ios-pill-white flex-1 rounded-full py-2.5 text-[13.5px] font-semibold text-[#5a1510]"
                >
                  Clear &amp; Restart
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
