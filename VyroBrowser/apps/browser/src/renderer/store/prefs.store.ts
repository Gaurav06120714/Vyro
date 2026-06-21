// ─────────────────────────────────────────────────────────────────────────────
// prefs.store — frontend-only preferences persisted to localStorage.
//
// These live outside the backend AppSettings (settings IPC) on purpose: they are
// pure UI/appearance concerns that the main process does not need to know about,
// so adding them here keeps backend logic untouched. Theme mode is handled
// separately by theme.store.
// ─────────────────────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type StartupBehavior = 'new-tab' | 'continue' | 'home';

/** Curated accent palette. `id` is stable; CSS values applied by useAppearance. */
export interface AccentPreset {
  id: string;
  label: string;
  /** Base accent (buttons, active states). */
  color: string;
  /** Brighter hover/active variant. */
  hover: string;
  /** Glow / focus ring color (rgba). */
  glow: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'indigo', label: 'Indigo', color: '#6366f1', hover: '#818cf8', glow: 'rgba(99,102,241,0.35)' },
  { id: 'violet', label: 'Violet', color: '#8b5cf6', hover: '#a78bfa', glow: 'rgba(139,92,246,0.35)' },
  { id: 'blue',   label: 'Blue',   color: '#3b82f6', hover: '#60a5fa', glow: 'rgba(59,130,246,0.35)' },
  { id: 'cyan',   label: 'Cyan',   color: '#06b6d4', hover: '#22d3ee', glow: 'rgba(6,182,212,0.35)' },
  { id: 'emerald',label: 'Emerald',color: '#10b981', hover: '#34d399', glow: 'rgba(16,185,129,0.35)' },
  { id: 'amber',  label: 'Amber',  color: '#f59e0b', hover: '#fbbf24', glow: 'rgba(245,158,11,0.35)' },
  { id: 'rose',   label: 'Rose',   color: '#f43f5e', hover: '#fb7185', glow: 'rgba(244,63,94,0.35)' },
];

export const DEFAULT_ACCENT_ID = 'indigo';
export const DEFAULT_STARTUP: StartupBehavior = 'new-tab';

export interface PrefsState {
  accentId: string;
  startupBehavior: StartupBehavior;
  setAccentId: (id: string) => void;
  setStartupBehavior: (b: StartupBehavior) => void;
  resetPrefs: () => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      accentId: DEFAULT_ACCENT_ID,
      startupBehavior: DEFAULT_STARTUP,
      setAccentId: (accentId) => set({ accentId }),
      setStartupBehavior: (startupBehavior) => set({ startupBehavior }),
      resetPrefs: () => set({ accentId: DEFAULT_ACCENT_ID, startupBehavior: DEFAULT_STARTUP }),
    }),
    { name: 'vyro:prefs' }
  )
);

export function getAccentPreset(id: string): AccentPreset {
  return ACCENT_PRESETS.find(a => a.id === id) ?? ACCENT_PRESETS[0];
}
