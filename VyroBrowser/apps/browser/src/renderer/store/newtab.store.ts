// ─────────────────────────────────────────────────────────────────────────────
// newtab.store — persisted New Tab page customization (frontend-only).
//   • shortcuts        — user-editable Quick Access tiles (reorder/rename/add/remove)
//   • widgets          — visibility flags for the optional home widgets
// ─────────────────────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Shortcut {
  id: string;
  label: string;
  url: string;
  favicon: string;
}

export interface WidgetVisibility {
  weather: boolean;
  recent: boolean;       // Recently Visited
  continue: boolean;     // Continue Browsing (recently closed)
  frequent: boolean;     // Frequently Used Sites
}

const DEFAULT_SHORTCUTS: Shortcut[] = [
  { id: 's-youtube', label: 'YouTube', url: 'https://youtube.com', favicon: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=64' },
  { id: 's-google',  label: 'Google',  url: 'https://google.com',  favicon: 'https://www.google.com/s2/favicons?domain=google.com&sz=64' },
  { id: 's-reddit',  label: 'Reddit',  url: 'https://reddit.com',  favicon: 'https://www.google.com/s2/favicons?domain=reddit.com&sz=64' },
  { id: 's-github',  label: 'GitHub',  url: 'https://github.com',  favicon: 'https://www.google.com/s2/favicons?domain=github.com&sz=64' },
  { id: 's-netflix', label: 'Netflix', url: 'https://netflix.com', favicon: 'https://www.google.com/s2/favicons?domain=netflix.com&sz=64' },
  { id: 's-x',       label: 'X',       url: 'https://x.com',       favicon: 'https://www.google.com/s2/favicons?domain=x.com&sz=64' },
];

export const DEFAULT_WIDGETS: WidgetVisibility = {
  weather: false,
  recent: true,
  continue: true,
  frequent: false,
};

export function faviconFor(url: string): string {
  try {
    const host = new URL(url.includes('://') ? url : `https://${url}`).hostname;
    return `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
  } catch {
    return '';
  }
}

export function normalizeUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  return t.includes('://') ? t : `https://${t}`;
}

interface NewTabState {
  shortcuts: Shortcut[];
  widgets: WidgetVisibility;
  addShortcut: (label: string, url: string) => void;
  removeShortcut: (id: string) => void;
  renameShortcut: (id: string, label: string) => void;
  reorderShortcuts: (ids: string[]) => void;
  setWidget: (key: keyof WidgetVisibility, value: boolean) => void;
}

let _seq = 0;
const newId = () => `s-${Date.now().toString(36)}-${_seq++}`;

export const useNewTabStore = create<NewTabState>()(
  persist(
    (set) => ({
      shortcuts: DEFAULT_SHORTCUTS,
      widgets: DEFAULT_WIDGETS,
      addShortcut: (label, url) => set(s => {
        const norm = normalizeUrl(url);
        return {
          shortcuts: [...s.shortcuts, {
            id: newId(),
            label: label.trim() || (() => { try { return new URL(norm).hostname.replace(/^www\./, ''); } catch { return norm; } })(),
            url: norm,
            favicon: faviconFor(norm),
          }],
        };
      }),
      removeShortcut: (id) => set(s => ({ shortcuts: s.shortcuts.filter(x => x.id !== id) })),
      renameShortcut: (id, label) => set(s => ({
        shortcuts: s.shortcuts.map(x => x.id === id ? { ...x, label: label.trim() || x.label } : x),
      })),
      reorderShortcuts: (ids) => set(s => {
        const map = new Map(s.shortcuts.map(x => [x.id, x]));
        return { shortcuts: ids.map(id => map.get(id)).filter(Boolean) as Shortcut[] };
      }),
      setWidget: (key, value) => set(s => ({ widgets: { ...s.widgets, [key]: value } })),
    }),
    { name: 'vyro:newtab' }
  )
);
