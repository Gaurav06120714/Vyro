import React, { useRef, useCallback, useEffect, memo } from 'react';
import { useUiStore, SidebarPanel } from '../../store/ui.store';
import { AIPanel } from './AIPanel';
import { HistoryPanel } from './HistoryPanel';
import { BookmarksPanel } from './BookmarksPanel';
import { DownloadsPanel } from './DownloadsPanel';

const PANELS: { id: SidebarPanel; label: string; icon: React.ReactNode }[] = [
  {
    id: 'ai',
    label: 'AI',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    id: 'history',
    label: 'History',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    id: 'bookmarks',
    label: 'Bookmarks',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
      </svg>
    ),
  },
  {
    id: 'downloads',
    label: 'Downloads',
    icon: (
      <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
      </svg>
    ),
  },
];

// PERF: memo — Sidebar re-renders only when sidebarPanel/sidebarWidth actually
// change. Without memo, every tab navigation caused a full Sidebar subtree diff.
const SidebarInner: React.FC = () => {
  const sidebarPanel = useUiStore(s => s.sidebarPanel);
  const sidebarOpen = useUiStore(s => s.sidebarOpen);
  const sidebarWidth = useUiStore(s => s.sidebarWidth);
  const setSidebarPanel = useUiStore(s => s.setSidebarPanel);
  const setSidebarWidth = useUiStore(s => s.setSidebarWidth);
  const setSidebarOpen = useUiStore(s => s.setSidebarOpen);
  const openModal = useUiStore(s => s.openModal);

  // Close on Escape while open.
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen, setSidebarOpen]);

  const resizing = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const onResizeStart = useCallback((e: React.MouseEvent) => {
    resizing.current = true;
    startX.current = e.clientX;
    startWidth.current = sidebarWidth;

    const onMove = (ev: MouseEvent) => {
      if (!resizing.current) return;
      const delta = startX.current - ev.clientX;
      const newWidth = Math.max(280, Math.min(600, startWidth.current + delta));
      setSidebarWidth(newWidth);
    };

    const onUp = () => {
      resizing.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [sidebarWidth, setSidebarWidth]);

  return (
    <div
      className="flex w-full h-full relative"
      style={{ background: 'var(--bg-surface)', borderLeft: '1px solid var(--border-default)', backdropFilter: 'blur(var(--glass-blur))' }}
    >
      {/* Resize handle on left edge */}
      <div
        className="absolute left-0 top-0 w-1.5 h-full cursor-col-resize z-10 transition-colors hover:bg-[var(--accent)]/40"
        onMouseDown={onResizeStart}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
      />

      <div className="flex flex-col flex-1 min-w-0">
        {/* Panel tab bar */}
        <div className="flex items-center gap-0.5 px-2 py-2 border-b shrink-0" style={{ borderColor: 'var(--border-default)' }}>
          {PANELS.map(p => (
            <button
              key={p.id}
              onClick={() => setSidebarPanel(p.id === sidebarPanel ? null : p.id)}
              aria-pressed={sidebarPanel === p.id}
              className={[
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-150',
                'active:scale-[0.98]',
                sidebarPanel === p.id
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
              ].join(' ')}
            >
              {p.icon}
              {p.label}
            </button>
          ))}

          {/* Settings — opens the settings modal */}
          <button
            onClick={() => openModal('settings')}
            aria-label="Settings"
            className="ml-auto p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.53 1.53 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.53 1.53 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.53 1.53 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.532 1.532 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.53 1.53 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.53 1.53 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
            </svg>
          </button>

          {/* Close sidebar */}
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        {/* Panel content — re-fades on panel switch */}
        <div key={sidebarPanel ?? 'none'} className="flex-1 overflow-hidden animate-fade-in">
          {sidebarPanel === 'ai' && <AIPanel />}
          {sidebarPanel === 'history' && <HistoryPanel />}
          {sidebarPanel === 'bookmarks' && <BookmarksPanel />}
          {sidebarPanel === 'downloads' && <DownloadsPanel />}
          {sidebarPanel === null && (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-center px-6">
              <svg className="w-7 h-7 text-[var(--text-tertiary)] opacity-50" viewBox="0 0 20 20" fill="currentColor">
                <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm9 0v12h4V4h-4z" />
              </svg>
              <p className="text-[var(--text-tertiary)] text-xs">Choose a panel above to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const Sidebar = memo(SidebarInner);
