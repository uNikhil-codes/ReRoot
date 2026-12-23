import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Leaf, LogOut, MapPin, Sprout, Trees } from 'lucide-react';
import type { TreeOrigin, UserProfile } from '../types';

interface TreeRegistrationScreenProps {
  profile: UserProfile;
  onRegister: (input: { name: string; species: string; origin: TreeOrigin; location: string }) => void;
  onSignOut: () => void;
}

const SPECIES_PRESETS = ['Peepal', 'Neem', 'Banyan', 'Jamun', 'Mango', 'Ashoka'];

export const TreeRegistrationScreen: React.FC<TreeRegistrationScreenProps> = ({
  profile,
  onRegister,
  onSignOut,
}) => {
  const [origin, setOrigin] = useState<TreeOrigin>('Planted');
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('Peepal');
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Give your tree a name (e.g., Gate 2 Peepal).');
      return;
    }
    if (species.trim().length < 2) {
      setError('Select or enter a tree species.');
      return;
    }
    if (location.trim().length < 3) {
      setError('Enter the planting or care location.');
      return;
    }
    setError('');
    onRegister({
      name: name.trim(),
      species: species.trim(),
      origin,
      location: location.trim(),
    });
  };

  return (
    <div className="botanical-canvas relative flex min-h-screen flex-col justify-between overflow-x-hidden px-5 py-6 sm:px-8 sm:py-8">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 top-12 h-80 w-80 rounded-full bg-[#a8cf7e]/18 blur-[100px]" />
        <div className="absolute -right-20 bottom-10 h-96 w-96 rounded-full bg-[#7aa35e]/16 blur-[110px]" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white">
            <Leaf className="h-4.5 w-4.5 text-[#1e3a1f]" strokeWidth={2.4} />
          </span>
          <div>
            <p className="text-[15.5px] font-semibold leading-tight text-white">ReRoot</p>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#cde5b8]">
              {profile.name} · {profile.mode === 'demo' ? 'Demo' : 'Local'}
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

      <main className="relative z-10 mx-auto my-8 w-full max-w-[490px]">
        {/* Step Progress Strip */}
        <div className="mb-4 flex items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">
          <span className="rounded-full bg-white/18 px-2.5 py-1 text-white">1 · Register Tree</span>
          <span>→</span>
          <span>2 · Day-00 Photo</span>
          <span>→</span>
          <span>3 · Review</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="ios-glass rounded-[32px] p-6 sm:p-8"
        >
          <h1 className="font-serif text-[clamp(1.9rem,4.5vw,2.45rem)] font-normal leading-[1.06] tracking-[-0.02em] text-white">
            Register your tree.
          </h1>
          <p className="mt-1.5 text-[13.5px] text-white/70">
            Creates a unique Tree Passport starting at <strong>Care Day 00</strong> and{' '}
            <strong>₹0 wallet</strong>.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* Plant New vs Adopt Existing (Apple toggle cards — NO white border!) */}
            <div className="grid grid-cols-2 gap-2.5 rounded-[24px] bg-white/[0.05] p-1.5">
              {(['Planted', 'Adopted'] as TreeOrigin[]).map((opt) => {
                const active = origin === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setOrigin(opt)}
                    className={`flex flex-col items-start gap-1 rounded-[18px] p-3.5 text-left transition-all duration-200 ${
                      active
                        ? 'ios-pill-white text-[#f4fff0]'
                        : 'bg-transparent text-white/65 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {opt === 'Planted' ? (
                      <Sprout className={`h-4.5 w-4.5 ${active ? 'text-[#eaffdf]' : 'text-[#9ee89e]'}`} />
                    ) : (
                      <Trees className={`h-4.5 w-4.5 ${active ? 'text-[#eaffdf]' : 'text-[#9ee89e]'}`} />
                    )}
                    <span className="text-[13.5px] font-semibold">
                      {opt === 'Planted' ? 'Plant new' : 'Adopt existing'}
                    </span>
                    <span className={`text-[11px] ${active ? 'text-[#d9f5c8]/85' : 'text-white/45'}`}>
                      {opt === 'Planted' ? 'Sapling from day 0' : 'Take care of a tree'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="tree-name" className="mb-1.5 block text-[12px] font-medium text-white/80">
                Tree Name
              </label>
              <input
                id="tree-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., East Gate Peepal"
                className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-[14px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
              />
            </div>

            <div>
              <label htmlFor="tree-species" className="mb-1.5 block text-[12px] font-medium text-white/80">
                Species
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {SPECIES_PRESETS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpecies(sp)}
                    className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition-all duration-200 ${
                      species === sp
                        ? 'ios-pill-white text-[#f4fff0]'
                        : 'bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
              <input
                id="tree-species"
                type="text"
                value={species}
                onChange={(e) => setSpecies(e.target.value)}
                placeholder="Or enter species name"
                className="w-full rounded-2xl bg-white/[0.07] px-4 py-2.5 text-[13.5px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
              />
            </div>

            <div>
              <label htmlFor="tree-location" className="mb-1.5 block text-[12px] font-medium text-white/80">
                Location
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                <input
                  id="tree-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Campus East Walk, Hyderabad"
                  className="w-full rounded-2xl bg-white/[0.07] py-3 pl-10 pr-4 text-[14px] text-white placeholder-white/40 outline-none transition focus:bg-white/[0.11]"
                />
              </div>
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
              Generate Tree Passport
              <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
            </button>
          </form>
        </motion.div>
      </main>

      <footer className="relative z-10 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
        Initial State · Day 00 · ₹0 · No Evidence Yet
      </footer>
    </div>
  );
};
