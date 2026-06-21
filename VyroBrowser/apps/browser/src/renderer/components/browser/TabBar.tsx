import React, { useRef, useCallback, useState, useMemo, useEffect, memo } from 'react';
import { useTabsStore } from '../../store/tabs.store';
import { Tab, DropSide } from './Tab';
import { NEW_TAB_URL } from '@shared/constants';

interface CtxMenu { tabId: string; x: number; y: number; }

// PERF: memo prevents re-render when parent App re-renders due to modal/overlay
// state changes that don't affect the tab strip at all.
const TabBarInner: React.FC = () => {
  const tabs = useTabsStore(s => s.tabs);
  const activeTabId = useTabsStore(s => s.activeTabId);
  const createTab = useTabsStore(s => s.createTab);
  const closeTab = useTabsStore(s => s.closeTab);
  const reorderTabs = useTabsStore(s => s.reorderTabs);
  const pinTab = useTabsStore(s => s.pinTab);
  const unpinTab = useTabsStore(s => s.unpinTab);

  // Pinned tabs render first; order is otherwise stable.
  const ordered = useMemo(
    () => [...tabs].sort((a, b) => Number(b.isPinned) - Number(a.isPinned)),
    [tabs]
  );
  const firstUnpinnedIdx = ordered.findIndex(t => !t.isPinned);
  const hasPinned = ordered.some(t => t.isPinned);

  const dragTabId = useRef<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: DropSide } | null>(null);
  const [ctx, setCtx] = useState<CtxMenu | null>(null);

  const stripRef = useRef<HTMLDivElement>(null);

  // Keep the active tab scrolled into view when it changes (overflow handling).
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeTabId, tabs.length]);

  const handleDragStart = useCallback((tabId: string, e: React.DragEvent) => {
    dragTabId.current = tabId;
    setDraggingId(tabId);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((tabId: string, e: React.DragEvent) => {
    if (dragTabId.current === tabId) { setDropTarget(null); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const side: DropSide = e.clientX < r.left + r.width / 2 ? 'before' : 'after';
    setDropTarget({ id: tabId, side });
  }, []);

  const handleDragEnd = useCallback(() => {
    dragTabId.current = null;
    setDraggingId(null);
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback((targetTabId: string) => {
    const srcId = dragTabId.current;
    const side = dropTarget?.side ?? 'before';
    handleDragEnd();
    if (!srcId || srcId === targetTabId) return;

    const ids = ordered.map(t => t.id);
    const srcIdx = ids.indexOf(srcId);
    let dstIdx = ids.indexOf(targetTabId);
    if (srcIdx === -1 || dstIdx === -1) return;

    ids.splice(srcIdx, 1);
    dstIdx = ids.indexOf(targetTabId);
    ids.splice(side === 'after' ? dstIdx + 1 : dstIdx, 0, srcId);
    reorderTabs(ids);
  }, [ordered, dropTarget, reorderTabs, handleDragEnd]);

  const handleNewTab = () => createTab({ url: NEW_TAB_URL });

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[draggable]')) return;
    handleNewTab();
  };

  // ── Context menu ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    window.addEventListener('click', close);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [ctx]);

  const ctxItem = (label: string, onClick: () => void, danger = false) => (
    <button
      onClick={() => { onClick(); setCtx(null); }}
      className={[
        'w-full text-left px-3 py-1.5 text-[13px] rounded-md transition-colors',
        danger ? 'text-red-400 hover:bg-red-500/10' : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
      ].join(' ')}
    >
      {label}
    </button>
  );

  return (
    <div
      className="flex items-center h-10 bg-[var(--bg-base)] drag border-b border-[var(--border-subtle)] overflow-hidden"
      onDoubleClick={handleDoubleClick}
    >
      {/* Space for macOS traffic lights */}
      <div className="w-20 shrink-0 drag" />

      {/* Tab strip */}
      <div
        ref={stripRef}
        className="flex items-center gap-0.5 flex-1 overflow-x-auto overflow-y-hidden h-full px-1 scrollbar-hide no-drag tab-strip-fade"
      >
        {ordered.map((tab, i) => (
          <React.Fragment key={tab.id}>
            {/* Divider between pinned and unpinned tabs */}
            {hasPinned && i === firstUnpinnedIdx && firstUnpinnedIdx > 0 && (
              <span className="self-stretch my-2 w-px bg-[var(--border-default)] shrink-0" aria-hidden />
            )}
            <Tab
              tab={tab}
              isActive={tab.id === activeTabId}
              isDragging={draggingId === tab.id}
              dropSide={dropTarget?.id === tab.id ? dropTarget.side : null}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
              onDrop={handleDrop}
              onContextMenu={(tabId, x, y) => setCtx({ tabId, x, y })}
            />
          </React.Fragment>
        ))}
      </div>

      {/* New tab button */}
      <button
        onClick={handleNewTab}
        className="no-drag shrink-0 w-8 h-8 mr-2 flex items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        aria-label="New tab"
      >
        <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
        </svg>
      </button>

      {/* Tab context menu */}
      {ctx && (() => {
        const t = tabs.find(tb => tb.id === ctx.tabId);
        if (!t) return null;
        return (
          <div
            className="fixed z-[80] min-w-[180px] p-1 rounded-xl bg-[var(--bg-overlay)] border border-[var(--border-default)] shadow-[var(--shadow-lg)] backdrop-blur-xl"
            style={{ left: ctx.x, top: ctx.y }}
            onClick={e => e.stopPropagation()}
          >
            {ctxItem(t.isPinned ? 'Unpin tab' : 'Pin tab', () => (t.isPinned ? unpinTab(t.id) : pinTab(t.id)))}
            {ctxItem('Duplicate tab', () => createTab({ url: t.url, title: t.title, favicon: t.favicon }))}
            <div className="my-1 h-px bg-[var(--border-subtle)]" />
            {ctxItem('Close tab', () => closeTab(t.id), true)}
            {ctxItem('Close other tabs', () => {
              tabs.filter(o => o.id !== t.id && !o.isPinned).forEach(o => closeTab(o.id));
            }, true)}
          </div>
        );
      })()}
    </div>
  );
};

export const TabBar = memo(TabBarInner);
