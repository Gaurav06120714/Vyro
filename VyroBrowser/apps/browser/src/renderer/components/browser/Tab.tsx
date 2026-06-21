import React, { useRef, useState, useCallback } from 'react';
import { Tab as TabType } from '@shared/types/tab';
import { useTabsStore } from '../../store/tabs.store';
import { FaviconImage } from '../shared/FaviconImage';
import { NEW_TAB_URL } from '@shared/constants';

// Vyro spark icon shown on new-tab tabs
const VyroTabIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" className="text-vyro-400/70">
    <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
  </svg>
);

export type DropSide = 'before' | 'after' | null;

interface TabProps {
  tab: TabType;
  isActive: boolean;
  dropSide: DropSide;
  isDragging: boolean;
  onDragStart: (tabId: string, e: React.DragEvent) => void;
  onDragOver: (tabId: string, e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDrop: (tabId: string) => void;
  onContextMenu: (tabId: string, x: number, y: number) => void;
}

const HOVER_PREVIEW_DELAY = 450;

export const Tab: React.FC<TabProps> = ({
  tab, isActive, dropSide, isDragging,
  onDragStart, onDragOver, onDragEnd, onDrop, onContextMenu,
}) => {
  const activateTab = useTabsStore(s => s.activateTab);
  const closeTab = useTabsStore(s => s.closeTab);

  const ref = useRef<HTMLDivElement>(null);
  const previewTimer = useRef<number | null>(null);
  const [preview, setPreview] = useState<{ x: number; y: number } | null>(null);

  const isNewTab = tab.url === NEW_TAB_URL || tab.url === 'about:blank' || !tab.url;

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    closeTab(tab.id);
  };

  const showPreview = useCallback(() => {
    if (isNewTab) return;
    previewTimer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPreview({ x: r.left, y: r.bottom + 6 });
    }, HOVER_PREVIEW_DELAY);
  }, [isNewTab]);

  const hidePreview = useCallback(() => {
    if (previewTimer.current) { clearTimeout(previewTimer.current); previewTimer.current = null; }
    setPreview(null);
  }, []);

  return (
    <>
      <div
        ref={ref}
        draggable
        onDragStart={e => { hidePreview(); onDragStart(tab.id, e); }}
        onDragOver={e => { e.preventDefault(); onDragOver(tab.id, e); }}
        onDragEnd={onDragEnd}
        onDrop={e => { e.preventDefault(); onDrop(tab.id); }}
        onClick={() => activateTab(tab.id)}
        onContextMenu={e => { e.preventDefault(); hidePreview(); onContextMenu(tab.id, e.clientX, e.clientY); }}
        onMouseEnter={showPreview}
        onMouseLeave={hidePreview}
        data-active={isActive ? 'true' : 'false'}
        className={[
          'tab-pill group relative flex items-center gap-1.5 rounded-lg cursor-pointer select-none no-drag shrink-0',
          'transition-all duration-150 ease-out',
          tab.isPinned ? 'tab-pinned px-2 py-1.5 w-10 justify-center' : 'px-2.5 py-1.5 min-w-[100px] max-w-[220px] flex-1',
          isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
          isDragging ? 'tab-dragging' : '',
          dropSide === 'before' ? 'tab-drop-before' : dropSide === 'after' ? 'tab-drop-after' : '',
        ].join(' ')}
        title={tab.isPinned ? (tab.title || 'New Tab') : undefined}
      >
        {/* Favicon / loading ring */}
        <div className="shrink-0 relative w-3.5 h-3.5 flex items-center justify-center">
          {tab.isLoading && <span className="tab-fav-ring" aria-hidden />}
          {isNewTab ? (
            <VyroTabIcon />
          ) : (
            <span key={tab.favicon || 'fav'} className="tab-fav-in flex">
              <FaviconImage src={tab.favicon} title={tab.title} size={14} />
            </span>
          )}
        </div>

        {/* Title — hidden for pinned tabs */}
        {!tab.isPinned && (
          <span className="flex-1 text-[12px] truncate leading-none tracking-tight">
            {tab.title || 'New Tab'}
          </span>
        )}

        {/* Close button — hidden for pinned tabs, visible only on hover */}
        {!tab.isPinned && (
          <button
            onClick={handleClose}
            className={[
              'shrink-0 w-4 h-4 rounded-[5px] flex items-center justify-center',
              'transition-[opacity,background,color,transform] duration-150',
              'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 active:scale-90',
              'hover:bg-[var(--bg-active)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]',
            ].join(' ')}
            aria-label={`Close ${tab.title || 'tab'}`}
          >
            <svg className="w-2.5 h-2.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}

        {/* Animated active indicator */}
        <span className="tab-indicator" aria-hidden />
      </div>

      {/* Hover preview card */}
      {preview && (
        <div className="tab-preview" style={{ left: preview.x, top: preview.y }} role="tooltip">
          <div className="flex items-center gap-2">
            {!isNewTab && <FaviconImage src={tab.favicon} title={tab.title} size={14} />}
            <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">{tab.title || 'New Tab'}</span>
          </div>
          <div className="text-[11px] text-[var(--text-tertiary)] truncate mt-0.5">{tab.url || NEW_TAB_URL}</div>
        </div>
      )}
    </>
  );
};
