// ─────────────────────────────────────────────────────────────────────────────
// SettingsModal — tabbed settings (General · Appearance · Search)
//
// The Keywords management UI is feature-flagged off (ENABLE_KEYWORDS). The tab,
// form, and all controls are preserved below so the feature can be re-enabled by
// flipping a single boolean — backend keyword IPC is left fully intact.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Modal } from '../shared/Modal';
import { useUiStore } from '../../store/ui.store';
import { ipc, IPC } from '../../lib/ipc';
import { KeywordEntry, CustomKeyword } from '@shared/keyword-engine/types';
import { useThemeStore, ThemeMode } from '../../store/theme.store';
import {
  usePrefsStore, ACCENT_PRESETS, StartupBehavior,
  DEFAULT_ACCENT_ID, DEFAULT_STARTUP,
} from '../../store/prefs.store';
import { useSettings } from '../../hooks/useSettings';
import { DEFAULT_SETTINGS, SearchEngine } from '@shared/types/settings';

// ── Feature flags ──────────────────────────────────────────────────────────
// Flip to true to restore the Keywords management tab in Settings.
const ENABLE_KEYWORDS = false;

// ── Types ────────────────────────────────────────────────────────────────────

type Tab = 'general' | 'appearance' | 'search' | 'keywords';

interface KeywordsData {
  builtin: KeywordEntry[];
  custom: CustomKeyword[];
}

// ── Keyword Form ─────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  keyword: '', aliases: '', url: '', searchUrl: '', name: '', favicon: '', category: 'other', enabled: true,
};

const KeywordForm: React.FC<{
  initial?: CustomKeyword | null;
  onSave: (data: any) => void;
  onCancel: () => void;
}> = ({ initial, onSave, onCancel }) => {
  const [form, setForm] = useState(() => initial ? {
    keyword: initial.keyword,
    aliases: initial.aliases.join(', '),
    url: initial.url,
    searchUrl: initial.searchUrl,
    name: initial.name,
    favicon: initial.favicon,
    category: initial.category,
    enabled: initial.enabled,
  } : EMPTY_FORM);

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.keyword.trim() || !form.url.trim() || !form.name.trim()) return;
    onSave({
      id: initial?.id,
      keyword: form.keyword.trim().toLowerCase(),
      aliases: form.aliases.split(',').map(a => a.trim()).filter(Boolean),
      url: form.url.trim(),
      searchUrl: form.searchUrl.trim() || form.url.trim(),
      name: form.name.trim(),
      favicon: form.favicon.trim(),
      category: form.category,
      enabled: form.enabled,
    });
  };

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-vyro-500/50';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-white/40 mb-1">Keyword *</label>
          <input className={inputCls} value={form.keyword} onChange={e => set('keyword', e.target.value)} placeholder="e.g. gh" required />
        </div>
        <div>
          <label className="block text-xs text-white/40 mb-1">Name *</label>
          <input className={inputCls} value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. GitHub" required />
        </div>
      </div>
      <div>
        <label className="block text-xs text-white/40 mb-1">Aliases (comma-separated)</label>
        <input className={inputCls} value={form.aliases} onChange={e => set('aliases', e.target.value)} placeholder="e.g. github, git" />
      </div>
      <div>
        <label className="block text-xs text-white/40 mb-1">Homepage URL *</label>
        <input className={inputCls} value={form.url} onChange={e => set('url', e.target.value)} placeholder="https://github.com" required />
      </div>
      <div>
        <label className="block text-xs text-white/40 mb-1">Search URL (use {'{query}'} placeholder)</label>
        <input className={inputCls} value={form.searchUrl} onChange={e => set('searchUrl', e.target.value)} placeholder="https://github.com/search?q={query}" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-white/40 mb-1">Favicon URL</label>
          <input className={inputCls} value={form.favicon} onChange={e => set('favicon', e.target.value)} placeholder="https://..." />
        </div>
        <div>
          <label className="block text-xs text-white/40 mb-1">Category</label>
          <select className={inputCls} value={form.category} onChange={e => set('category', e.target.value)}>
            {['search','social','video','dev','productivity','shopping','ai','gaming','music','education','news','finance','messaging','storage','maps','streaming','design','other'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-white/70 cursor-pointer select-none">
        <input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} className="w-4 h-4 rounded accent-vyro-500" />
        Enabled
      </label>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="px-4 py-1.5 text-sm text-white/50 hover:text-white transition-colors">Cancel</button>
        <button type="submit" className="px-4 py-1.5 text-sm bg-vyro-600 hover:bg-vyro-500 text-white rounded-lg transition-colors">
          {initial ? 'Save changes' : 'Add keyword'}
        </button>
      </div>
    </form>
  );
};

// ── Keywords Tab ─────────────────────────────────────────────────────────────

const KeywordsTab: React.FC = () => {
  const [data, setData] = useState<KeywordsData>({ builtin: [], custom: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeSection, setActiveSection] = useState<'builtin' | 'custom'>('builtin');
  const [editingCustom, setEditingCustom] = useState<CustomKeyword | null | 'new'>(null);
  const [statusMsg, setStatusMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await ipc.invoke<KeywordsData>(IPC.KEYWORDS_GET_ALL, {});
      setData(result);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 2500);
  };

  const handleToggleBuiltin = async (keyword: string, enabled: boolean) => {
    await ipc.invoke(IPC.KEYWORDS_TOGGLE, { keyword, enabled, isBuiltin: true });
    setData(d => ({
      ...d,
      builtin: d.builtin.map(e => e.keyword === keyword ? { ...e, enabled } : e),
    }));
  };

  const handleToggleCustom = async (keyword: string, enabled: boolean) => {
    await ipc.invoke(IPC.KEYWORDS_TOGGLE, { keyword, enabled, isBuiltin: false });
    setData(d => ({
      ...d,
      custom: d.custom.map(e => e.keyword === keyword ? { ...e, enabled } : e),
    }));
  };

  const handleSaveCustom = async (formData: any) => {
    const saved = await ipc.invoke<CustomKeyword>(IPC.KEYWORDS_SAVE_CUSTOM, formData);
    await load();
    setEditingCustom(null);
    flash(formData.id ? 'Keyword updated.' : 'Keyword added.');
  };

  const handleDeleteCustom = async (keyword: string) => {
    if (!confirm(`Delete keyword "${keyword}"?`)) return;
    await ipc.invoke(IPC.KEYWORDS_DELETE_CUSTOM, { keyword });
    setData(d => ({ ...d, custom: d.custom.filter(c => c.keyword !== keyword) }));
    flash('Keyword deleted.');
  };

  const handleReset = async () => {
    if (!confirm('Reset all built-in keywords to defaults? Custom keywords are unaffected.')) return;
    await ipc.invoke(IPC.KEYWORDS_RESET, {});
    await load();
    flash('Built-in keywords reset to defaults.');
  };

  const handleExport = async () => {
    const json = await ipc.invoke<string>(IPC.KEYWORDS_EXPORT, {});
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'vyro-keywords.json';
    a.click();
    flash('Exported.');
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const count = await ipc.invoke<number>(IPC.KEYWORDS_IMPORT, { json: text });
      await load();
      flash(`Imported ${count} keyword(s).`);
    };
    input.click();
  };

  const q = search.toLowerCase();
  const filteredBuiltin = data.builtin.filter(e =>
    !q || e.keyword.includes(q) || e.name.toLowerCase().includes(q) || e.aliases.some(a => a.includes(q))
  );
  const filteredCustom = data.custom.filter(e =>
    !q || e.keyword.includes(q) || e.name.toLowerCase().includes(q) || e.aliases.some(a => a.includes(q))
  );

  const rowCls = 'flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-white/5 transition-colors group';
  const badgeCls = 'text-xs px-1.5 py-0.5 rounded text-white/30 bg-white/5';

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 bg-white/5 border border-white/8 rounded-lg px-3 py-1.5">
          <svg className="w-3.5 h-3.5 text-white/30" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
          </svg>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter keywords…"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/25 focus:outline-none"
          />
        </div>
        <button onClick={handleImport} className="px-3 py-1.5 text-xs text-white/50 hover:text-white border border-white/8 hover:border-white/20 rounded-lg transition-colors">Import</button>
        <button onClick={handleExport} className="px-3 py-1.5 text-xs text-white/50 hover:text-white border border-white/8 hover:border-white/20 rounded-lg transition-colors">Export</button>
        <button onClick={handleReset} className="px-3 py-1.5 text-xs text-amber-400/70 hover:text-amber-400 border border-amber-500/20 hover:border-amber-500/40 rounded-lg transition-colors">Reset</button>
        <button onClick={() => setEditingCustom('new')} className="px-3 py-1.5 text-xs bg-vyro-600 hover:bg-vyro-500 text-white rounded-lg transition-colors">+ Add</button>
      </div>

      {/* Status flash */}
      {statusMsg && (
        <div className="text-xs text-vyro-400 bg-vyro-500/10 border border-vyro-500/20 rounded-lg px-3 py-2">{statusMsg}</div>
      )}

      {/* Add/Edit form */}
      {editingCustom !== null && (
        <div className="border border-white/10 rounded-xl p-4 bg-white/3">
          <p className="text-xs font-semibold text-white/50 uppercase tracking-wider mb-3">
            {editingCustom === 'new' ? 'New keyword' : `Edit "${(editingCustom as CustomKeyword).keyword}"`}
          </p>
          <KeywordForm
            initial={editingCustom === 'new' ? null : editingCustom as CustomKeyword}
            onSave={handleSaveCustom}
            onCancel={() => setEditingCustom(null)}
          />
        </div>
      )}

      {/* Section tabs */}
      <div className="flex gap-1 border-b border-white/8 pb-0">
        {(['builtin', 'custom'] as const).map(s => (
          <button
            key={s}
            onClick={() => setActiveSection(s)}
            className={[
              'px-4 py-2 text-xs font-medium rounded-t-lg transition-colors',
              activeSection === s ? 'text-white bg-white/8 border-b-2 border-vyro-500' : 'text-white/40 hover:text-white/70',
            ].join(' ')}
          >
            {s === 'builtin' ? `Built-in (${filteredBuiltin.length})` : `Custom (${filteredCustom.length})`}
          </button>
        ))}
      </div>

      {/* Keyword list */}
      <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto pr-1">
        {loading ? (
          <p className="text-xs text-white/30 text-center py-8">Loading…</p>
        ) : activeSection === 'builtin' ? (
          filteredBuiltin.length === 0 ? (
            <p className="text-xs text-white/30 text-center py-8">No built-in keywords match.</p>
          ) : filteredBuiltin.map(e => (
            <div key={e.keyword} className={rowCls}>
              {e.favicon ? (
                <img src={e.favicon} className="w-4 h-4 rounded-sm shrink-0 object-contain" alt="" onError={ev => { (ev.target as HTMLImageElement).style.display = 'none'; }} />
              ) : (
                <div className="w-4 h-4 rounded-sm bg-white/10 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <span className="text-sm text-white font-medium">{e.keyword}</span>
                {e.aliases.length > 0 && (
                  <span className="text-xs text-white/30 ml-2">{e.aliases.join(', ')}</span>
                )}
                <div className="text-xs text-white/30 truncate">{e.name}</div>
              </div>
              <span className={badgeCls}>{e.category}</span>
              <button
                onClick={() => handleToggleBuiltin(e.keyword, !e.enabled)}
                className={[
                  'w-8 h-4 rounded-full transition-colors shrink-0 relative',
                  e.enabled ? 'bg-vyro-600' : 'bg-white/15',
                ].join(' ')}
                title={e.enabled ? 'Disable' : 'Enable'}
              >
                <span className={[
                  'absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all',
                  e.enabled ? 'left-4' : 'left-0.5',
                ].join(' ')} />
              </button>
            </div>
          ))
        ) : (
          filteredCustom.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-xs text-white/30 mb-2">No custom keywords yet.</p>
              <button onClick={() => setEditingCustom('new')} className="text-xs text-vyro-400 hover:text-vyro-300 transition-colors">+ Add your first keyword</button>
            </div>
          ) : filteredCustom.map(e => (
            <div key={e.keyword} className={rowCls}>
              {e.favicon ? (
                <img src={e.favicon} className="w-4 h-4 rounded-sm shrink-0 object-contain" alt="" onError={ev => { (ev.target as HTMLImageElement).style.display = 'none'; }} />
              ) : (
                <div className="w-4 h-4 rounded-sm bg-white/10 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <span className="text-sm text-white font-medium">{e.keyword}</span>
                {e.aliases.length > 0 && (
                  <span className="text-xs text-white/30 ml-2">{e.aliases.join(', ')}</span>
                )}
                <div className="text-xs text-white/30 truncate">{e.name}</div>
              </div>
              <span className={badgeCls}>{e.category}</span>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => setEditingCustom(e)}
                  className="p-1 text-white/30 hover:text-white transition-colors rounded"
                  title="Edit"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                  </svg>
                </button>
                <button
                  onClick={() => handleDeleteCustom(e.keyword)}
                  className="p-1 text-white/30 hover:text-red-400 transition-colors rounded"
                  title="Delete"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
              <button
                onClick={() => handleToggleCustom(e.keyword, !e.enabled)}
                className={[
                  'w-8 h-4 rounded-full transition-colors shrink-0 relative',
                  e.enabled ? 'bg-vyro-600' : 'bg-white/15',
                ].join(' ')}
                title={e.enabled ? 'Disable' : 'Enable'}
              >
                <span className={[
                  'absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all',
                  e.enabled ? 'left-4' : 'left-0.5',
                ].join(' ')} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ── General Tab ───────────────────────────────────────────────────────────────

const GeneralTab: React.FC = () => {
  const [cacheSize, setCacheSize] = useState<string | null>(null);
  const [versionInfo, setVersionInfo] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    ipc.invoke(IPC.APP_GET_CACHE_SIZE).then((r: any) => setCacheSize(r?.mb ?? null));
    ipc.invoke(IPC.APP_GET_VERSION).then((r: any) => setVersionInfo(r));
  }, []);

  const run = async (channel: string, label: string, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(label);
    setMsg(null);
    const r: any = await ipc.invoke(channel as any);
    setBusy(null);
    if (r?.ok === false) {
      setMsg(`Error: ${r.error ?? 'unknown'}`);
    } else if (channel !== IPC.APP_RESET) {
      setMsg(`${label} complete.`);
      if (channel === IPC.APP_CLEAR_CACHE || channel === IPC.APP_CLEAR_GPU_CACHE) {
        ipc.invoke(IPC.APP_GET_CACHE_SIZE).then((r2: any) => setCacheSize(r2?.mb ?? null));
      }
    }
  };

  const btnCls = (color: string) =>
    `flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all disabled:opacity-40 ${color}`;

  return (
    <div className="flex flex-col gap-5 text-sm">
      {/* Version info */}
      <div className="bg-white/3 border border-white/8 rounded-xl p-4 flex flex-col gap-1">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider mb-1">About</p>
        {versionInfo ? (
          <>
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Version</span>
              <span className="text-white font-mono">{versionInfo.version}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Electron</span>
              <span className="text-white/70 font-mono">{versionInfo.electron}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Chrome</span>
              <span className="text-white/70 font-mono">{versionInfo.chrome}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/50">Platform</span>
              <span className="text-white/70 font-mono">{versionInfo.platform} / {versionInfo.arch}</span>
            </div>
          </>
        ) : (
          <p className="text-white/20 text-xs">Loading…</p>
        )}
      </div>

      {/* Cache management */}
      <div className="bg-white/3 border border-white/8 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Cache</p>
          {cacheSize !== null && (
            <span className="text-xs text-white/50 font-mono">{cacheSize} MB used</span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            className={btnCls('bg-white/6 hover:bg-white/10 text-white/80')}
            disabled={!!busy}
            onClick={() => run(IPC.APP_CLEAR_CACHE, 'Clear Cache')}
          >
            {busy === 'Clear Cache' ? 'Clearing…' : 'Clear Browser Cache'}
          </button>
          <button
            className={btnCls('bg-white/6 hover:bg-white/10 text-white/80')}
            disabled={!!busy}
            onClick={() => run(IPC.APP_CLEAR_GPU_CACHE, 'Clear GPU Cache')}
          >
            {busy === 'Clear GPU Cache' ? 'Clearing…' : 'Clear GPU Cache'}
          </button>
        </div>
        <p className="text-xs text-white/25">Clears cached pages and GPU shaders. Your browsing data is kept.</p>
      </div>

      {/* Reset */}
      <div className="bg-white/3 border border-white/8 rounded-xl p-4 flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Reset</p>
        <div className="flex gap-2">
          <button
            className={btnCls('bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20')}
            disabled={!!busy}
            onClick={() => run(
              IPC.APP_RESET,
              'Reset Vyro',
              'This will clear all cookies, sessions, and cached data. Your bookmarks and history are preserved. Vyro will restart. Continue?'
            )}
          >
            {busy === 'Reset Vyro' ? 'Resetting…' : 'Reset Vyro'}
          </button>
        </div>
        <p className="text-xs text-white/25">Clears all sessions and cache. Keeps bookmarks, history, and AI conversations. App will restart.</p>
      </div>

      {msg && (
        <p className={`text-xs px-3 py-2 rounded-lg ${msg.startsWith('Error') ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'}`}>
          {msg}
        </p>
      )}
    </div>
  );
};

// ── Appearance Tab ────────────────────────────────────────────────────────────

const THEME_CARDS: { id: ThemeMode; label: string; hint: string }[] = [
  { id: 'light',  label: 'Light',  hint: 'Bright surfaces' },
  { id: 'dark',   label: 'Dark',   hint: 'Dim, low-glare' },
  { id: 'system', label: 'System', hint: 'Match your OS' },
];

const ThemePreview: React.FC<{ variant: ThemeMode }> = ({ variant }) => {
  // System card shows a split light/dark preview.
  const isDark = variant === 'dark';
  const surface = variant === 'system'
    ? 'linear-gradient(120deg, #f2f2f7 0 50%, #16161a 50% 100%)'
    : isDark ? '#16161a' : '#f2f2f7';
  const bar = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)';
  const dot = 'var(--accent)';
  return (
    <div className="h-16 w-full rounded-lg overflow-hidden border border-white/8" style={{ background: surface }}>
      <div className="flex items-center gap-1 px-2 pt-2">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} />
        <span className="h-1.5 flex-1 rounded-full" style={{ background: bar }} />
      </div>
      <div className="px-2 pt-2 flex flex-col gap-1">
        <span className="h-1.5 w-3/4 rounded-full" style={{ background: bar }} />
        <span className="h-1.5 w-1/2 rounded-full" style={{ background: bar }} />
      </div>
    </div>
  );
};

const AppearanceTab: React.FC = () => {
  const { mode, setMode } = useThemeStore();
  const { accentId, setAccentId, resetPrefs } = usePrefsStore();

  return (
    <div className="flex flex-col gap-6 text-sm">
      {/* Theme */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Theme</p>
        <div className="grid grid-cols-3 gap-3">
          {THEME_CARDS.map(c => {
            const active = mode === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setMode(c.id)}
                className={[
                  'flex flex-col gap-2 p-2.5 rounded-xl border text-left transition-all',
                  active
                    ? 'border-vyro-500/60 bg-vyro-500/10 ring-1 ring-vyro-500/30'
                    : 'border-white/8 hover:border-white/20 hover:bg-white/5',
                ].join(' ')}
              >
                <ThemePreview variant={c.id} />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white font-medium">{c.label}</span>
                  {active && (
                    <svg className="w-4 h-4 text-vyro-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
                <span className="text-xs text-white/35 -mt-1">{c.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accent */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Accent color</p>
        <div className="flex flex-wrap gap-2.5">
          {ACCENT_PRESETS.map(a => {
            const active = accentId === a.id;
            return (
              <button
                key={a.id}
                onClick={() => setAccentId(a.id)}
                title={a.label}
                aria-label={`${a.label} accent`}
                className={[
                  'w-8 h-8 rounded-full transition-transform hover:scale-110 relative',
                  active ? 'ring-2 ring-offset-2 ring-offset-[#16161a]' : '',
                ].join(' ')}
                style={{ background: a.color, ...(active ? { boxShadow: `0 0 0 2px ${a.color}` } : {}) }}
              >
                {active && (
                  <svg className="w-4 h-4 text-white absolute inset-0 m-auto" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => { resetPrefs(); }}
          className="px-3 py-1.5 text-xs text-white/50 hover:text-white border border-white/8 hover:border-white/20 rounded-lg transition-colors"
        >
          Reset appearance
        </button>
      </div>
    </div>
  );
};

// ── Search & Startup Tab ──────────────────────────────────────────────────────

const ENGINES: { id: SearchEngine; label: string; host: string }[] = [
  { id: 'google',     label: 'Google',     host: 'google.com' },
  { id: 'bing',       label: 'Bing',       host: 'bing.com' },
  { id: 'duckduckgo', label: 'DuckDuckGo', host: 'duckduckgo.com' },
  { id: 'brave',      label: 'Brave',      host: 'search.brave.com' },
];

const STARTUP_OPTS: { id: StartupBehavior; label: string; hint: string }[] = [
  { id: 'new-tab',  label: 'Open the New Tab page', hint: 'Start fresh every launch' },
  { id: 'continue', label: 'Continue where you left off', hint: 'Restore your last session' },
  { id: 'home',     label: 'Open your home page', hint: 'Go straight to your homepage' },
];

const SearchTab: React.FC = () => {
  const { settings, saveSetting } = useSettings();
  const { startupBehavior, setStartupBehavior } = usePrefsStore();

  const optRow = (active: boolean) => [
    'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all',
    active ? 'border-vyro-500/50 bg-vyro-500/10' : 'border-white/8 hover:border-white/15 hover:bg-white/5',
  ].join(' ');

  const radio = (active: boolean) => (
    <span className={[
      'w-4 h-4 rounded-full border shrink-0 grid place-items-center',
      active ? 'border-vyro-500' : 'border-white/25',
    ].join(' ')}>
      {active && <span className="w-2 h-2 rounded-full bg-vyro-500" />}
    </span>
  );

  return (
    <div className="flex flex-col gap-6 text-sm">
      {/* Default search engine */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Default search engine</p>
        <div className="grid grid-cols-2 gap-2">
          {ENGINES.map(e => {
            const active = settings.searchEngine === e.id;
            return (
              <button key={e.id} onClick={() => saveSetting('searchEngine', e.id)} className={optRow(active)}>
                {radio(active)}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-white">{e.label}</div>
                  <div className="text-xs text-white/30 truncate">{e.host}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Startup behavior */}
      <div className="flex flex-col gap-3">
        <p className="text-xs text-white/40 font-medium uppercase tracking-wider">On startup</p>
        <div className="flex flex-col gap-2">
          {STARTUP_OPTS.map(o => {
            const active = startupBehavior === o.id;
            return (
              <button key={o.id} onClick={() => setStartupBehavior(o.id)} className={optRow(active)}>
                {radio(active)}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-white">{o.label}</div>
                  <div className="text-xs text-white/30">{o.hint}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ── Backup section (import / export / reset) ─────────────────────────────────

const BackupSection: React.FC<{ flash: (m: string) => void }> = ({ flash }) => {
  const { settings, saveSettings } = useSettings();
  const themeStore = useThemeStore();
  const prefs = usePrefsStore();

  const handleExport = () => {
    const payload = {
      _vyro: 'settings-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      theme: themeStore.mode,
      prefs: { accentId: prefs.accentId, startupBehavior: prefs.startupBehavior },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'vyro-settings.json';
    a.click();
    URL.revokeObjectURL(a.href);
    flash('Settings exported.');
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data._vyro !== 'settings-backup') { flash('Not a valid Vyro settings file.'); return; }
        if (data.settings) await saveSettings(data.settings);
        if (data.theme) themeStore.setMode(data.theme);
        if (data.prefs?.accentId) prefs.setAccentId(data.prefs.accentId);
        if (data.prefs?.startupBehavior) prefs.setStartupBehavior(data.prefs.startupBehavior);
        flash('Settings imported.');
      } catch {
        flash('Could not read that file.');
      }
    };
    input.click();
  };

  const handleReset = async () => {
    if (!confirm('Reset all Vyro settings to their defaults? This affects appearance, search, and general preferences (not your bookmarks or history).')) return;
    await saveSettings(DEFAULT_SETTINGS);
    themeStore.setMode('light');
    prefs.setAccentId(DEFAULT_ACCENT_ID);
    prefs.setStartupBehavior(DEFAULT_STARTUP);
    flash('Settings reset to defaults.');
  };

  return (
    <div className="bg-white/3 border border-white/8 rounded-xl p-4 flex flex-col gap-3">
      <p className="text-xs text-white/40 font-medium uppercase tracking-wider">Backup & reset</p>
      <div className="flex gap-2">
        <button onClick={handleImport} className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-white/6 hover:bg-white/10 text-white/80 transition-all">Import settings</button>
        <button onClick={handleExport} className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-white/6 hover:bg-white/10 text-white/80 transition-all">Export settings</button>
        <button onClick={handleReset} className="flex-1 py-2 px-3 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all">Reset to defaults</button>
      </div>
      <p className="text-xs text-white/25">Export saves appearance, search, and general preferences to a JSON file. Bookmarks and history are not included.</p>
    </div>
  );
};

// ── SettingsModal ─────────────────────────────────────────────────────────────

const ALL_TABS: { id: Tab; label: string; keywords: string }[] = [
  { id: 'general',    label: 'General',    keywords: 'about version cache clear gpu reset backup import export' },
  { id: 'appearance', label: 'Appearance', keywords: 'theme light dark system accent color appearance look' },
  { id: 'search',     label: 'Search',     keywords: 'search engine google bing duckduckgo brave startup home session restore' },
  { id: 'keywords',   label: 'Keywords',   keywords: 'keyword shortcut alias custom builtin' },
];

export const SettingsModal: React.FC = () => {
  const closeModal = useUiStore(s => s.closeModal);
  const [activeTab, setActiveTab] = useState<Tab>('appearance');
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const flash = (msg: string) => { setStatusMsg(msg); setTimeout(() => setStatusMsg(''), 2500); };

  const tabs = useMemo(
    () => ALL_TABS.filter(t => t.id !== 'keywords' || ENABLE_KEYWORDS),
    []
  );

  const q = query.trim().toLowerCase();
  const matchingTabs = useMemo(
    () => q ? tabs.filter(t => t.label.toLowerCase().includes(q) || t.keywords.includes(q)) : tabs,
    [q, tabs]
  );

  // When searching, focus the first matching section automatically.
  const effectiveTab = q && matchingTabs.length > 0 && !matchingTabs.some(t => t.id === activeTab)
    ? matchingTabs[0].id
    : activeTab;

  return (
    <Modal open title="Settings" onClose={closeModal} width="max-w-2xl">
      {/* Settings search */}
      <div className="flex items-center gap-2 bg-white/5 border border-white/8 rounded-lg px-3 py-1.5 mb-4">
        <svg className="w-3.5 h-3.5 text-white/30" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
        </svg>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search settings…"
          className="flex-1 bg-transparent text-sm text-white placeholder:text-white/25 focus:outline-none"
        />
        {query && (
          <button onClick={() => setQuery('')} className="text-white/30 hover:text-white text-xs">Clear</button>
        )}
      </div>

      <div className="flex gap-1 mb-5 border-b border-white/8 -mt-1 pb-0">
        {(q ? matchingTabs : tabs).map(t => (
          <button
            key={t.id}
            onClick={() => { setActiveTab(t.id); }}
            className={[
              'px-4 py-2 text-xs font-medium rounded-t-lg transition-colors',
              effectiveTab === t.id ? 'text-white bg-white/8 border-b-2 border-vyro-500' : 'text-white/40 hover:text-white/70',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
        {q && matchingTabs.length === 0 && (
          <span className="px-2 py-2 text-xs text-white/30">No settings match “{query}”.</span>
        )}
      </div>

      {statusMsg && (
        <div className="mb-4 text-xs text-vyro-400 bg-vyro-500/10 border border-vyro-500/20 rounded-lg px-3 py-2">{statusMsg}</div>
      )}

      <div key={effectiveTab} className="animate-fade-in">
        {effectiveTab === 'general' && (
          <div className="flex flex-col gap-5">
            <GeneralTab />
            <BackupSection flash={flash} />
          </div>
        )}
        {effectiveTab === 'appearance' && <AppearanceTab />}
        {effectiveTab === 'search' && <SearchTab />}
        {ENABLE_KEYWORDS && effectiveTab === 'keywords' && <KeywordsTab />}
      </div>
    </Modal>
  );
};
