// ─────────────────────────────────────────────────────────────────────────────
// HomeWidgets — optional, dismissible New Tab widgets.
//   • Weather (open-meteo + geolocation, no API key)
//   • Recently Visited (history)
//   • Continue Browsing (recently closed tabs)
//   • Frequently Used Sites (history by visit count)
// Each can be hidden; hidden widgets can be re-added from the chip row.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { useNewTabStore, WidgetVisibility } from '../../store/newtab.store';
import { useTabsStore } from '../../store/tabs.store';
import { ipc, IPC } from '../../lib/ipc';
import { HistoryEntry } from '@shared/types/history';

interface Props { onOpen: (url: string) => void; }

const cardStyle: React.CSSProperties = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-default)',
  borderRadius: 14,
  padding: 14,
};

const WidgetShell: React.FC<{ title: string; onDismiss: () => void; children: React.ReactNode }> = ({ title, onDismiss, children }) => (
  <div style={cardStyle}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
      <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>{title}</span>
      <button onClick={onDismiss} aria-label={`Hide ${title}`} className="newtab-widget-x"
        style={{ color: 'var(--text-tertiary)', lineHeight: 0, opacity: 0.6 }}>
        <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>
    </div>
    {children}
  </div>
);

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <p style={{ fontSize: 12, color: 'var(--text-tertiary)', padding: '8px 0' }}>{text}</p>
);

const SiteRow: React.FC<{ favicon: string | null; title: string; url: string; onOpen: () => void }> = ({ favicon, title, url, onOpen }) => (
  <button onClick={onOpen} className="newtab-site-row"
    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', padding: '5px 6px', borderRadius: 8, background: 'none', border: 'none', cursor: 'pointer' }}>
    <span style={{ width: 16, height: 16, flexShrink: 0, display: 'grid', placeItems: 'center' }}>
      {favicon
        ? <img src={favicon} alt="" style={{ width: 14, height: 14, borderRadius: 3 }} onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
        : <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--bg-active)' }} />}
    </span>
    <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
      {title || url}
    </span>
  </button>
);

// ── Weather ──────────────────────────────────────────────────────────────────
const CODE: Record<number, string> = {
  0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Fog', 51: 'Drizzle', 61: 'Rain', 63: 'Rain', 65: 'Heavy rain',
  71: 'Snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Showers', 95: 'Thunderstorm',
};

const WeatherWidget: React.FC<{ onDismiss: () => void }> = ({ onDismiss }) => {
  const [state, setState] = useState<{ temp: number; desc: string } | null | 'error' | 'loading'>('loading');

  useEffect(() => {
    if (!navigator.geolocation) { setState('error'); return; }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=temperature_2m,weather_code`);
          const j = await r.json();
          setState({ temp: Math.round(j.current.temperature_2m), desc: CODE[j.current.weather_code] ?? 'Weather' });
        } catch { setState('error'); }
      },
      () => setState('error'),
      { timeout: 8000 },
    );
  }, []);

  return (
    <WidgetShell title="Weather" onDismiss={onDismiss}>
      {state === 'loading' && <Empty text="Locating…" />}
      {state === 'error' && <Empty text="Weather unavailable (location off)." />}
      {state && typeof state === 'object' && (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>{state.temp}°</span>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{state.desc}</span>
        </div>
      )}
    </WidgetShell>
  );
};

export const HomeWidgets: React.FC<Props> = ({ onOpen }) => {
  const { widgets, setWidget } = useNewTabStore();
  const closed = useTabsStore(s => s.closedTabsHistory);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const needHistory = widgets.recent || widgets.frequent;
  useEffect(() => {
    if (!needHistory) return;
    ipc.invoke<HistoryEntry[]>(IPC.HISTORY_SEARCH, { query: '', limit: 100, offset: 0 })
      .then(r => setHistory(r ?? []))
      .catch(() => setHistory([]));
  }, [needHistory]);

  const recent = [...history].sort((a, b) => b.lastVisitedAt - a.lastVisitedAt).slice(0, 5);
  const frequent = [...history].sort((a, b) => b.visitCount - a.visitCount).slice(0, 5);

  const anyVisible = widgets.weather || widgets.recent || widgets.continue || widgets.frequent;
  const hidden: { key: keyof WidgetVisibility; label: string }[] = ([
    { key: 'weather', label: 'Weather' },
    { key: 'recent', label: 'Recently Visited' },
    { key: 'continue', label: 'Continue Browsing' },
    { key: 'frequent', label: 'Frequently Used' },
  ] as const).filter(w => !widgets[w.key]);

  return (
    <div style={{ width: '100%' }}>
      {anyVisible && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: hidden.length ? 12 : 0 }}>
          {widgets.weather && <WeatherWidget onDismiss={() => setWidget('weather', false)} />}

          {widgets.recent && (
            <WidgetShell title="Recently Visited" onDismiss={() => setWidget('recent', false)}>
              {recent.length ? recent.map(e => (
                <SiteRow key={e.id} favicon={e.favicon} title={e.title} url={e.url} onOpen={() => onOpen(e.url)} />
              )) : <Empty text="Pages you visit will show up here." />}
            </WidgetShell>
          )}

          {widgets.continue && (
            <WidgetShell title="Continue Browsing" onDismiss={() => setWidget('continue', false)}>
              {closed.length ? closed.slice(0, 5).map((t, i) => (
                <SiteRow key={t.id + i} favicon={null} title={t.title} url={t.url} onOpen={() => onOpen(t.url)} />
              )) : <Empty text="Recently closed tabs will appear here." />}
            </WidgetShell>
          )}

          {widgets.frequent && (
            <WidgetShell title="Frequently Used" onDismiss={() => setWidget('frequent', false)}>
              {frequent.length ? frequent.map(e => (
                <SiteRow key={e.id} favicon={e.favicon} title={e.title} url={e.url} onOpen={() => onOpen(e.url)} />
              )) : <Empty text="Your most-visited sites will appear here." />}
            </WidgetShell>
          )}
        </div>
      )}

      {/* Re-add hidden widgets */}
      {hidden.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>Add widget</span>
          {hidden.map(w => (
            <button key={w.key} onClick={() => setWidget(w.key, true)} className="workspace-chip" style={{ fontSize: 11 }}>
              + {w.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
