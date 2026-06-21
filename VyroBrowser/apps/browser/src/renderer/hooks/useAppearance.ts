import { useEffect } from 'react';
import { usePrefsStore, getAccentPreset } from '../store/prefs.store';

// Applies the selected accent preset to the document root by overriding the
// accent CSS custom properties defined in globals.css. Runs instantly whenever
// the accent changes, on top of the active light/dark theme (handled by useTheme).
export function useAppearance() {
  const accentId = usePrefsStore(s => s.accentId);

  useEffect(() => {
    const a = getAccentPreset(accentId);
    const root = document.documentElement.style;
    const vars: Record<string, string> = {
      '--accent': a.color,
      '--accent-hover': a.hover,
      '--accent-glow': a.glow,
      '--text-accent': a.hover,
      '--vyro-accent': a.hover,
      '--vyro-accent-glow': a.glow,
    };
    for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
  }, [accentId]);
}
