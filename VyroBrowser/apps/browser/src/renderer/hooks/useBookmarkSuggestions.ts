// ─────────────────────────────────────────────────────────────────────────────
// useBookmarkSuggestions — lightweight omnibox bookmark matching.
//
// The bookmarks tree is not loaded app-wide, so this hook lazily fetches it once
// (on first use), flattens it, and matches the user's query client-side. Results
// are shaped as KeywordSuggestion so they slot straight into SuggestionDropdown.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useRef } from 'react';
import { ipc, IPC } from '../lib/ipc';
import { Bookmark, BookmarkFolder } from '@shared/types/bookmark';
import { KeywordSuggestion } from '@shared/keyword-engine/types';

function flatten(folders: BookmarkFolder[], out: Bookmark[] = []): Bookmark[] {
  for (const f of folders) {
    if (f.bookmarks) out.push(...f.bookmarks);
    if (f.children?.length) flatten(f.children, out);
  }
  return out;
}

export function useBookmarkSuggestions() {
  const flatRef = useRef<Bookmark[] | null>(null);
  const loadingRef = useRef(false);

  const ensureLoaded = useCallback(async () => {
    if (flatRef.current || loadingRef.current) return;
    loadingRef.current = true;
    try {
      const tree = await ipc.invoke<BookmarkFolder[]>(IPC.BOOKMARKS_GET_TREE);
      flatRef.current = flatten(tree ?? []);
    } catch {
      flatRef.current = [];
    } finally {
      loadingRef.current = false;
    }
  }, []);

  const match = useCallback((query: string, max = 3): KeywordSuggestion[] => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2 || !flatRef.current) return [];
    return flatRef.current
      .filter(b =>
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q)
      )
      .slice(0, max)
      .map<KeywordSuggestion>(b => ({
        type: 'url',
        label: b.title || b.url,
        sublabel: b.url,
        url: b.url,
        favicon: b.favicon ?? '',
        entry: null,
        score: 0,
        group: 'suggestions',
        intent: null,
        usageCount: 0,
        isBookmark: true,
      }));
  }, []);

  return { ensureLoaded, match };
}
