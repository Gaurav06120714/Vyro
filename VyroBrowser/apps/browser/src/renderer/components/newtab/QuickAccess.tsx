// ─────────────────────────────────────────────────────────────────────────────
// QuickAccess — editable New Tab shortcut grid.
//   • Drag-and-drop reordering
//   • Right-click context menu (Rename / Remove)
//   • Inline rename
//   • Add Shortcut tile + dialog
//   • Refined hover states
// ─────────────────────────────────────────────────────────────────────────────
import React, { useRef, useState, useCallback, useEffect } from 'react';
import { useNewTabStore, Shortcut } from '../../store/newtab.store';

interface QuickAccessProps {
  onOpen: (url: string) => void;
}

interface Ctx { id: string; x: number; y: number; }

export const QuickAccess: React.FC<QuickAccessProps> = ({ onOpen }) => {
  const { shortcuts, addShortcut, removeShortcut, renameShortcut, reorderShortcuts } = useNewTabStore();

  const dragId = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ label: '', url: '' });

  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [ctx]);

  const handleDrop = useCallback((targetId: string) => {
    const src = dragId.current;
    dragId.current = null; setDragging(null); setOverId(null);
    if (!src || src === targetId) return;
    const ids = shortcuts.map(s => s.id);
    const from = ids.indexOf(src);
    ids.splice(from, 1);
    ids.splice(ids.indexOf(targetId), 0, src);
    reorderShortcuts(ids);
  }, [shortcuts, reorderShortcuts]);

  const startRename = (s: Shortcut) => { setRenaming(s.id); setRenameVal(s.label); setCtx(null); };
  const commitRename = () => {
    if (renaming) renameShortcut(renaming, renameVal);
    setRenaming(null);
  };

  const submitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.url.trim()) return;
    addShortcut(form.label, form.url);
    setForm({ label: '', url: '' });
    setAdding(false);
  };

  return (
    <div style={{ width: '100%' }}>
      <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 12, textAlign: 'center' }}>
        Quick Access
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }}>
        {shortcuts.map(s => (
          <div
            key={s.id}
            draggable={renaming !== s.id}
            onDragStart={() => { dragId.current = s.id; setDragging(s.id); }}
            onDragOver={e => { e.preventDefault(); if (dragId.current !== s.id) setOverId(s.id); }}
            onDragEnd={() => { dragId.current = null; setDragging(null); setOverId(null); }}
            onDrop={e => { e.preventDefault(); handleDrop(s.id); }}
            onContextMenu={e => { e.preventDefault(); setCtx({ id: s.id, x: e.clientX, y: e.clientY }); }}
            onClick={() => renaming !== s.id && onOpen(s.url)}
            className="speed-dial-item"
            style={{
              cursor: 'pointer',
              opacity: dragging === s.id ? 0.4 : 1,
              outline: overId === s.id ? '2px dashed var(--accent)' : 'none',
              outlineOffset: 3,
              borderRadius: 14,
              transition: 'opacity 150ms ease, outline-color 150ms ease',
            }}
          >
            <div className="speed-dial-icon">
              <img
                src={s.favicon}
                alt={s.label}
                style={{ width: 22, height: 22, borderRadius: 4 }}
                onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }}
              />
            </div>
            {renaming === s.id ? (
              <input
                autoFocus
                value={renameVal}
                onChange={e => setRenameVal(e.target.value)}
                onBlur={commitRename}
                onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null); }}
                onClick={e => e.stopPropagation()}
                style={{
                  width: '100%', textAlign: 'center', fontSize: 11, background: 'var(--bg-active)',
                  border: '1px solid var(--accent)', borderRadius: 6, color: 'var(--text-primary)', outline: 'none', padding: '1px 4px',
                }}
              />
            ) : (
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.label}
              </span>
            )}
          </div>
        ))}

        {/* Add Shortcut tile */}
        <button
          onClick={() => setAdding(true)}
          className="speed-dial-item"
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          aria-label="Add shortcut"
        >
          <div className="speed-dial-icon" style={{ borderStyle: 'dashed' }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="var(--text-tertiary)">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Add</span>
        </button>
      </div>

      {/* Context menu */}
      {ctx && (
        <div
          className="fixed z-[80] min-w-[150px] p-1 rounded-xl"
          style={{ left: ctx.x, top: ctx.y, background: 'var(--bg-overlay)', border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-lg)' }}
          onClick={e => e.stopPropagation()}
        >
          <button onClick={() => { const s = shortcuts.find(x => x.id === ctx.id); if (s) startRename(s); }}
            className="w-full text-left px-3 py-1.5 text-[13px] rounded-md hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-primary)' }}>
            Rename
          </button>
          <button onClick={() => { const s = shortcuts.find(x => x.id === ctx.id); if (s) onOpen(s.url); setCtx(null); }}
            className="w-full text-left px-3 py-1.5 text-[13px] rounded-md hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-primary)' }}>
            Open
          </button>
          <div className="my-1 h-px" style={{ background: 'var(--border-subtle)' }} />
          <button onClick={() => { removeShortcut(ctx.id); setCtx(null); }}
            className="w-full text-left px-3 py-1.5 text-[13px] rounded-md hover:bg-red-500/10 text-red-400">
            Remove
          </button>
        </div>
      )}

      {/* Add dialog */}
      {adding && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={() => setAdding(false)}>
          <form
            onSubmit={submitAdd}
            onClick={e => e.stopPropagation()}
            className="flex flex-col gap-3 p-5 rounded-2xl"
            style={{ width: 360, background: 'var(--bg-overlay)', border: '1px solid var(--border-default)', boxShadow: 'var(--shadow-lg)' }}
          >
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Add shortcut</p>
            <input
              autoFocus value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
              placeholder="example.com"
              style={{ background: 'var(--bg-hover)', border: '1px solid var(--border-default)', borderRadius: 8, padding: '8px 10px', fontSize: 13, color: 'var(--text-primary)', outline: 'none' }}
            />
            <input
              value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
              placeholder="Name (optional)"
              style={{ background: 'var(--bg-hover)', border: '1px solid var(--border-default)', borderRadius: 8, padding: '8px 10px', fontSize: 13, color: 'var(--text-primary)', outline: 'none' }}
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setAdding(false)} style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '6px 12px' }}>Cancel</button>
              <button type="submit" style={{ fontSize: 13, color: '#fff', background: 'var(--accent)', borderRadius: 8, padding: '6px 14px', fontWeight: 500 }}>Add</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
