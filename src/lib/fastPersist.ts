import type { Bookmark, BrowserPlugin, HistoryItem, Tab } from '../types';

/**
 * V8 13.8+ Fast-Path JSON Serialization & Idle Persistence Helpers:
 * 1. Never passes replacer/space arguments to JSON.stringify (required for iterative V8 fast path).
 * 2. Normalizes arrays of objects to strict, uniform, monomorphic Hidden Classes
 *    (fixed property order, plain ASCII enumerable keys, no custom .toJSON, no indexed props)
 *    so V8 marks them `fast-json-iterable` and copies keys with zero extra checks.
 * 3. Defers serialization & localStorage writes off active frames via requestIdleCallback,
 *    with automatic synchronous flush on pagehide/beforeunload so zero data is lost.
 */

export function fastJsonSerializePlain(value: unknown): string {
  return JSON.stringify(value);
}

export interface MonomorphicCompactTab {
  id: string;
  title: string;
  url: string;
  favicon: string;
  canGoBack: boolean;
  canGoForward: boolean;
  history: string[];
  historyIndex: number;
  mode: string;
  workspaceId: string;
  isPinned: boolean;
  groupColor: string;
  lastActiveAt: number;
  searchData: {
    query: string;
    engine: string;
    summary: string;
    sources: Array<{ title: string; url: string; domain?: string; snippet?: string }>;
    queries: string[];
    suggestions: string[];
    googleResults: Array<{ title: string; url: string; domain?: string; snippet?: string }>;
    images: Array<{ title?: string; url: string; thumbUrl?: string; domain?: string }>;
  } | null;
}

export function toMonomorphicCompactTabs(tabs: Tab[], limit = 24): MonomorphicCompactTab[] {
  const slice = tabs.slice(0, limit);
  const out: MonomorphicCompactTab[] = new Array(slice.length);
  for (let i = 0; i < slice.length; i++) {
    const tItem = slice[i];
    const sd = tItem.searchData;
    out[i] = {
      id: String(tItem.id || ''),
      title: String(tItem.title || ''),
      url: String(tItem.url || ''),
      favicon: String(tItem.favicon || ''),
      canGoBack: Boolean(tItem.canGoBack),
      canGoForward: Boolean(tItem.canGoForward),
      history: Array.isArray(tItem.history) ? tItem.history.slice(-15) : [],
      historyIndex: Number(tItem.historyIndex || 0),
      mode: String(tItem.mode || 'home'),
      workspaceId: String(tItem.workspaceId || 'general'),
      isPinned: Boolean(tItem.isPinned),
      groupColor: String(tItem.groupColor || ''),
      lastActiveAt: Number(tItem.lastActiveAt || 0),
      searchData: sd
        ? {
            query: String(sd.query || ''),
            engine: String(sd.engine || 'all'),
            summary: String(sd.summary || '').slice(0, 1200),
            sources: Array.isArray(sd.sources) ? sd.sources.slice(0, 6) : [],
            queries: Array.isArray(sd.queries) ? sd.queries.slice(0, 4) : [],
            suggestions: Array.isArray(sd.suggestions) ? sd.suggestions.slice(0, 6) : [],
            googleResults: Array.isArray(sd.googleResults) ? sd.googleResults.slice(0, 8) : [],
            images: Array.isArray(sd.images) ? sd.images.slice(0, 6) : [],
          }
        : null,
    };
  }
  return out;
}

export function toMonomorphicBookmarks(bookmarks: Bookmark[], limit = 100): Bookmark[] {
  const slice = bookmarks.slice(0, limit);
  const out: Bookmark[] = new Array(slice.length);
  for (let i = 0; i < slice.length; i++) {
    const b = slice[i];
    out[i] = {
      id: String(b.id || ''),
      title: String(b.title || ''),
      url: String(b.url || ''),
      addedAt: String(b.addedAt || ''),
      favicon: String(b.favicon || ''),
    };
  }
  return out;
}

export function toMonomorphicHistory(history: HistoryItem[], limit = 150): HistoryItem[] {
  const slice = history.slice(0, limit);
  const out: HistoryItem[] = new Array(slice.length);
  for (let i = 0; i < slice.length; i++) {
    const h = slice[i];
    out[i] = {
      id: String(h.id || ''),
      title: String(h.title || ''),
      url: String(h.url || ''),
      visitedAt: String(h.visitedAt || ''),
    };
  }
  return out;
}

export function toMonomorphicPlugins(plugins: BrowserPlugin[]): BrowserPlugin[] {
  const out: BrowserPlugin[] = new Array(plugins.length);
  for (let i = 0; i < plugins.length; i++) {
    const p = plugins[i];
    out[i] = {
      id: String(p.id || ''),
      name: String(p.name || ''),
      nameEn: String(p.nameEn || ''),
      description: String(p.description || ''),
      descriptionEn: String(p.descriptionEn || ''),
      version: String(p.version || '1.0.0'),
      author: String(p.author || 'Astravex'),
      category: p.category,
      enabled: Boolean(p.enabled),
      installed: Boolean(p.installed),
      pinned: Boolean(p.pinned),
      iconName: p.iconName || 'sparkles',
      url: String(p.url || ''),
      iconUrl: String(p.iconUrl || ''),
      source: p.source || 'builtin',
      permissions: Array.isArray(p.permissions) ? p.permissions : [],
      xpiUrl: String(p.xpiUrl || ''),
    };
  }
  return out;
}

type PendingTask = {
  timerId: number | null;
  idleId: number | null;
  flush: () => void;
};

const pendingTasks = new Map<string, PendingTask>();
let unloadHookInstalled = false;

function ensureUnloadFlushHook() {
  if (unloadHookInstalled || typeof window === 'undefined') return;
  unloadHookInstalled = true;
  const flushAll = () => {
    pendingTasks.forEach((task) => {
      try {
        if (task.timerId !== null) window.clearTimeout(task.timerId);
        if (task.idleId !== null && typeof (window as any).cancelIdleCallback === 'function') {
          (window as any).cancelIdleCallback(task.idleId);
        }
        task.flush();
      } catch {}
    });
    pendingTasks.clear();
  };
  window.addEventListener('pagehide', flushAll);
  window.addEventListener('beforeunload', flushAll);
}

/**
 * Schedules a localStorage JSON write during browser idle time after a debounce delay.
 * Guarantees side-effect-free V8 fast-path JSON serialization without stalling active input frames.
 */
export function scheduleIdleJsonPersist(
  storageKey: string,
  buildPayload: () => unknown,
  debounceMs = 260
): () => void {
  if (typeof window === 'undefined') return () => {};
  ensureUnloadFlushHook();

  const existing = pendingTasks.get(storageKey);
  if (existing) {
    if (existing.timerId !== null) window.clearTimeout(existing.timerId);
    if (existing.idleId !== null && typeof (window as any).cancelIdleCallback === 'function') {
      (window as any).cancelIdleCallback(existing.idleId);
    }
  }

  const flush = () => {
    pendingTasks.delete(storageKey);
    try {
      const payload = buildPayload();
      localStorage.setItem(storageKey, fastJsonSerializePlain(payload));
    } catch {}
  };

  const task: PendingTask = {
    timerId: null,
    idleId: null,
    flush,
  };

  task.timerId = window.setTimeout(() => {
    task.timerId = null;
    const ric = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;
    if (typeof ric === 'function') {
      task.idleId = ric(
        () => {
          task.idleId = null;
          flush();
        },
        { timeout: 900 }
      );
    } else {
      flush();
    }
  }, debounceMs);

  pendingTasks.set(storageKey, task);

  return () => {
    const active = pendingTasks.get(storageKey);
    if (active === task) {
      if (task.timerId !== null) window.clearTimeout(task.timerId);
      if (task.idleId !== null && typeof (window as any).cancelIdleCallback === 'function') {
        (window as any).cancelIdleCallback(task.idleId);
      }
      pendingTasks.delete(storageKey);
    }
  };
}
