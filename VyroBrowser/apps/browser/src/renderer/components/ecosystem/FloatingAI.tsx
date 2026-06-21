// ─────────────────────────────────────────────────────────────────────────────
// FloatingAI — always-available assistant launcher. Keeps AI one click away from
// anywhere in the browser so it feels integrated rather than a separate panel.
// Hidden while the AI sidebar is already open.
// ─────────────────────────────────────────────────────────────────────────────
import React from 'react';
import { useUiStore } from '../../store/ui.store';

export const FloatingAI: React.FC = () => {
  const sidebarOpen = useUiStore(s => s.sidebarOpen);
  const sidebarPanel = useUiStore(s => s.sidebarPanel);
  const setSidebarPanel = useUiStore(s => s.setSidebarPanel);

  const aiOpen = sidebarOpen && sidebarPanel === 'ai';

  return (
    <button
      onClick={() => setSidebarPanel('ai')}
      aria-label="Ask Vyro AI"
      title="Ask Vyro AI"
      className="no-drag"
      style={{
        position: 'absolute',
        right: 18,
        bottom: 18,
        zIndex: 45,
        width: 44,
        height: 44,
        borderRadius: 9999,
        display: 'grid',
        placeItems: 'center',
        color: '#fff',
        background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
        boxShadow: '0 8px 24px -6px var(--accent-glow), 0 0 0 1px rgba(255,255,255,0.08)',
        opacity: aiOpen ? 0 : 1,
        transform: aiOpen ? 'scale(0.8)' : 'scale(1)',
        pointerEvents: aiOpen ? 'none' : 'auto',
        transition: 'opacity 200ms var(--ease-out-quart), transform 200ms var(--ease-out-quart)',
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z" clipRule="evenodd" />
      </svg>
    </button>
  );
};
