import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Terminal,
  Code2,
  Network,
  Database,
  Gauge,
  X,
  Trash2,
  RefreshCw,
  Copy,
  Search,
  Play,
  Dock,
} from 'lucide-react';
import {
  DevToolsConsoleEntry,
  DevToolsNetworkEntry,
  HardwareDiagnosticInfo,
  AppLanguage,
} from '../types';
import { computeDeviceSpeedProfile } from '../lib/deviceFingerprint';

type DevToolsTab = 'console' | 'elements' | 'network' | 'storage' | 'performance';

interface DevToolsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  activeUrl: string;
  isWebPage: boolean;
  liveFps: number;
  hardwareInfo: HardwareDiagnosticInfo | null;
  consoleLogs: DevToolsConsoleEntry[];
  networkLogs: DevToolsNetworkEntry[];
  onClearLogs: () => void;
  onAppendConsole: (entry: DevToolsConsoleEntry) => void;
  onTrimMemory?: () => void;
  onEvalInPage?: (expression: string) => Promise<{ ok: boolean; output?: string; error?: string }>;
  onGetDomSnapshot?: () => Promise<DomSnapshot | null>;
  onGetStorageSnapshot?: () => Promise<StorageDump>;
  onDeleteCookie?: (name: string) => Promise<void>;
  onRemoveStorageKey?: (kind: 'local' | 'session', key: string) => Promise<void>;
  onGetPerformanceMetrics?: () => Promise<Array<{ name: string; value: number }>>;
  dockPosition: 'bottom' | 'right';
  onToggleDock: () => void;
  language?: AppLanguage;
}

interface DomSnapshot {
  url: string;
  title: string;
  doctype: string;
  outerHTML: string;
  truncated?: boolean;
  stats: {
    elements: number;
    scripts: number;
    stylesheets: number;
    images: number;
    links: number;
  };
}

interface StorageDump {
  cookies: Array<{ name: string; value: string; domain: string; path?: string }>;
  localStorage: Array<{ key: string; value: string }>;
  sessionStorage: Array<{ key: string; value: string }>;
}

export const DevToolsPanel: React.FC<DevToolsPanelProps> = ({
  isOpen,
  onClose,
  isDark,
  activeUrl,
  isWebPage,
  liveFps,
  hardwareInfo,
  consoleLogs,
  networkLogs,
  onClearLogs,
  onAppendConsole,
  onTrimMemory,
  onEvalInPage,
  onGetDomSnapshot,
  onGetStorageSnapshot,
  onDeleteCookie,
  onRemoveStorageKey,
  onGetPerformanceMetrics,
  dockPosition,
  onToggleDock,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const [activeTab, setActiveTab] = useState<DevToolsTab>('console');
  const [evalInput, setEvalInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [busy, setBusy] = useState(false);

  const [domSnapshot, setDomSnapshot] = useState<DomSnapshot | null>(null);
  const [domSearch, setDomSearch] = useState('');
  const [netFilter, setNetFilter] = useState<'all' | 'xhr' | 'script' | 'stylesheet' | 'image' | 'blocked'>('all');
  const [netSearch, setNetSearch] = useState('');
  const [storageDump, setStorageDump] = useState<StorageDump>({
    cookies: [],
    localStorage: [],
    sessionStorage: [],
  });
  const [perfMetrics, setPerfMetrics] = useState<Array<{ name: string; value: number }>>([]);
  const [copiedDom, setCopiedDom] = useState(false);

  const consoleEndRef = useRef<HTMLDivElement>(null);
  const deviceSpeed = computeDeviceSpeedProfile(hardwareInfo);

  useEffect(() => {
    if (activeTab === 'console' && isOpen) {
      consoleEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [consoleLogs.length, activeTab, isOpen]);

  const fetchDom = useCallback(async () => {
    setBusy(true);
    try {
      if (isWebPage && onGetDomSnapshot) {
        const snap = await onGetDomSnapshot();
        if (snap) {
          setDomSnapshot(snap);
          return;
        }
      }
      const html = document.documentElement?.outerHTML || '';
      setDomSnapshot({
        url: window.location.href,
        title: document.title,
        doctype: '<!DOCTYPE html>',
        outerHTML: html.slice(0, 45000),
        truncated: html.length > 45000,
        stats: {
          elements: document.querySelectorAll('*').length,
          scripts: document.scripts.length,
          stylesheets: document.styleSheets.length,
          images: document.images.length,
          links: document.links.length,
        },
      });
    } catch {} finally {
      setBusy(false);
    }
  }, [isWebPage, onGetDomSnapshot]);

  const fetchStorage = useCallback(async () => {
    setBusy(true);
    try {
      if (isWebPage && onGetStorageSnapshot) {
        const data = await onGetStorageSnapshot();
        setStorageDump(data);
        return;
      }
      const ls: Array<{ key: string; value: string }> = [];
      const ss: Array<{ key: string; value: string }> = [];
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k) ls.push({ key: k, value: String(window.localStorage.getItem(k) || '').slice(0, 300) });
        }
        for (let i = 0; i < window.sessionStorage.length; i++) {
          const k = window.sessionStorage.key(i);
          if (k) ss.push({ key: k, value: String(window.sessionStorage.getItem(k) || '').slice(0, 300) });
        }
      } catch {}
      setStorageDump({ cookies: [], localStorage: ls, sessionStorage: ss });
    } catch {} finally {
      setBusy(false);
    }
  }, [isWebPage, onGetStorageSnapshot]);

  const fetchMetrics = useCallback(async () => {
    if (!isWebPage || !onGetPerformanceMetrics) {
      setPerfMetrics([]);
      return;
    }
    try {
      const list = await onGetPerformanceMetrics();
      setPerfMetrics(Array.isArray(list) ? list : []);
    } catch {}
  }, [isWebPage, onGetPerformanceMetrics]);

  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === 'elements') void fetchDom();
    else if (activeTab === 'storage') void fetchStorage();
    else if (activeTab === 'performance') void fetchMetrics();
  }, [isOpen, activeTab, activeUrl, fetchDom, fetchStorage, fetchMetrics]);

  if (!isOpen) return null;

  const handleEvalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const expr = evalInput.trim();
    if (!expr) return;
    setCmdHistory((prev) => [expr, ...prev.slice(0, 29)]);
    setHistoryIdx(-1);
    setEvalInput('');

    onAppendConsole({
      id: `in-${Date.now()}`,
      level: 'info',
      text: `> ${expr}`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
    });

    try {
      if (isWebPage && onEvalInPage) {
        const res = await onEvalInPage(expr);
        onAppendConsole({
          id: `out-${Date.now()}`,
          level: res.ok ? 'result' : 'error',
          text: res.ok ? String(res.output ?? 'undefined') : String(res.error || 'Error'),
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        });
      } else {
        const result = Function(`"use strict"; return (${expr})`)();
        onAppendConsole({
          id: `out-${Date.now()}`,
          level: 'result',
          text: typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result),
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        });
      }
    } catch (err: any) {
      onAppendConsole({
        id: `err-${Date.now()}`,
        level: 'error',
        text: err?.message || 'Execution error',
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      });
    }
  };

  const filteredNetwork = networkLogs.filter((req) => {
    if (netSearch && !req.url.toLowerCase().includes(netSearch.toLowerCase())) return false;
    if (netFilter === 'all') return true;
    if (netFilter === 'blocked') return Boolean(req.blocked || req.failed);
    const t = (req.type || '').toLowerCase();
    if (netFilter === 'xhr') return t.includes('xhr') || t.includes('fetch');
    if (netFilter === 'script') return t.includes('script');
    if (netFilter === 'stylesheet') return t.includes('stylesheet');
    if (netFilter === 'image') return t.includes('image') || t.includes('media');
    return true;
  });

  const filteredDomLines = domSnapshot
    ? domSnapshot.outerHTML
        .split('\n')
        .filter((line) => !domSearch || line.toLowerCase().includes(domSearch.toLowerCase()))
        .join('\n')
    : '';

  const surfaceCls = isDark
    ? 'vortex-glass-bar border-white/12 text-slate-100'
    : 'vortex-glass-bar border-slate-300/80 text-slate-900';

  const subSurfaceCls = isDark
    ? 'astravex-app-panel border-white/10'
    : 'astravex-app-panel border-slate-200/85';

  const tabs: Array<{ id: DevToolsTab; label: string; icon: React.ReactNode }> = [
    { id: 'elements', label: 'Elements', icon: <Code2 className="w-3.5 h-3.5" /> },
    { id: 'console', label: 'Console', icon: <Terminal className="w-3.5 h-3.5" /> },
    { id: 'network', label: 'Network', icon: <Network className="w-3.5 h-3.5" /> },
    { id: 'storage', label: 'Storage', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'performance', label: 'Performance', icon: <Gauge className="w-3.5 h-3.5" /> },
  ];

  return (
    <section
      aria-label={isAr ? 'أدوات المطور DevTools' : 'Developer Tools (DevTools)'}
      dir="ltr"
      className={`flex flex-col border-t select-text ${surfaceCls} ${
        dockPosition === 'bottom'
          ? 'h-[45dvh] md:h-[310px] w-full shrink-0 border-t'
          : 'fixed inset-y-0 end-0 md:static w-[min(420px,94vw)] md:w-[420px] md:max-w-[46vw] h-full shrink-0 border-l border-t-0 z-50 md:z-auto shadow-2xl md:shadow-none'
      }`}
    >
      {/* Top DevTools Segmented Toolbar */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b border-x-0 border-t-0 text-xs ${subSurfaceCls}`}
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === t.id
                  ? isDark
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-indigo-600 text-white'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  : 'text-slate-700 hover:text-slate-950 hover:bg-slate-900/5'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.id === 'console' && consoleLogs.length > 0 && (
                <span className="font-mono tabular-nums text-[10px] opacity-75">
                  ({consoleLogs.length})
                </span>
              )}
              {t.id === 'network' && networkLogs.length > 0 && (
                <span className="font-mono tabular-nums text-[10px] opacity-75">
                  ({networkLogs.length})
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {(activeTab === 'console' || activeTab === 'network') && (
            <button
              type="button"
              onClick={onClearLogs}
              className={`p-1.5 rounded-md cursor-pointer ${
                isDark ? 'hover:bg-white/10 text-slate-400 hover:text-slate-100' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-950'
              }`}
              title="Clear logs"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'elements') void fetchDom();
              else if (activeTab === 'storage') void fetchStorage();
              else if (activeTab === 'performance') void fetchMetrics();
            }}
            className={`p-1.5 rounded-md cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400 hover:text-slate-100' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-950'
            }`}
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin text-sky-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onToggleDock}
            className={`p-1.5 rounded-md cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400 hover:text-slate-100' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-950'
            }`}
            title={dockPosition === 'bottom' ? 'Dock to side' : 'Dock to bottom'}
          >
            <Dock className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-md cursor-pointer ${
              isDark ? 'hover:bg-rose-500/20 text-slate-400 hover:text-rose-400' : 'hover:bg-rose-500/15 text-slate-600 hover:text-rose-700'
            }`}
            title="Close DevTools (F12)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Console Tab */}
      {activeTab === 'console' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto vortex-smooth-scroll px-3 py-2 space-y-1 font-mono text-[11px]">
            {consoleLogs.length === 0 ? (
              <div className={`py-4 text-center ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
                Console ready — run JavaScript expressions below or inspect page output.
              </div>
            ) : (
              consoleLogs.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-start gap-2 px-2 py-1 rounded border-b ${
                    isDark ? 'border-white/5' : 'border-slate-200/70'
                  } ${
                    entry.level === 'error'
                      ? isDark
                        ? 'bg-rose-500/10 text-rose-300'
                        : 'bg-rose-500/10 text-rose-800'
                      : entry.level === 'warn'
                      ? isDark
                        ? 'bg-amber-500/10 text-amber-300'
                        : 'bg-amber-500/10 text-amber-800'
                      : entry.level === 'result'
                      ? isDark
                        ? 'text-emerald-300'
                        : 'text-emerald-700 font-semibold'
                      : entry.level === 'info'
                      ? isDark
                        ? 'text-sky-300'
                        : 'text-sky-700 font-semibold'
                      : isDark
                      ? 'text-slate-200'
                      : 'text-slate-800'
                  }`}
                >
                  <span className={`text-[10px] tabular-nums shrink-0 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    {entry.timestamp}
                  </span>
                  <pre className="whitespace-pre-wrap break-all flex-1 font-mono">{entry.text}</pre>
                </div>
              ))
            )}
            <div ref={consoleEndRef} />
          </div>

          <form
            onSubmit={handleEvalSubmit}
            className={`flex items-center gap-2 px-3 py-1.5 border-t border-x-0 border-b-0 ${subSurfaceCls}`}
          >
            <span className={`font-mono text-xs font-bold ${isDark ? 'text-sky-400' : 'text-indigo-600'}`}>&gt;</span>
            <input
              type="text"
              value={evalInput}
              onChange={(e) => setEvalInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp' && cmdHistory.length > 0) {
                  e.preventDefault();
                  const next = Math.min(cmdHistory.length - 1, historyIdx + 1);
                  setHistoryIdx(next);
                  setEvalInput(cmdHistory[next] || '');
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const next = historyIdx - 1;
                  setHistoryIdx(next);
                  setEvalInput(next >= 0 ? cmdHistory[next] || '' : '');
                }
              }}
              placeholder="Evaluate JavaScript in page (e.g. document.title)..."
              className="flex-1 bg-transparent text-xs font-mono outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>Run</span>
            </button>
          </form>
        </div>
      )}

      {/* Elements / DOM Inspector Tab */}
      {activeTab === 'elements' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b text-[11px] ${isDark ? 'border-white/10' : 'border-slate-200/80'}`}>
            <div className="astravex-app-input flex items-center gap-2 flex-1 max-w-sm px-2 py-1 rounded">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={domSearch}
                onChange={(e) => setDomSearch(e.target.value)}
                placeholder="Filter DOM HTML lines..."
                className="flex-1 bg-transparent outline-none font-mono"
              />
            </div>

            {domSnapshot && (
              <div className={`hidden md:flex items-center gap-2 font-mono tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <span>DOM: {domSnapshot.stats.elements}</span>
                <span>·</span>
                <span>Scripts: {domSnapshot.stats.scripts}</span>
                <span>·</span>
                <span>CSS: {domSnapshot.stats.stylesheets}</span>
                <span>·</span>
                <span>Links: {domSnapshot.stats.links}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (domSnapshot?.outerHTML) {
                  navigator.clipboard?.writeText(domSnapshot.outerHTML).catch(() => {});
                  setCopiedDom(true);
                  setTimeout(() => setCopiedDom(false), 1500);
                }
              }}
              className="astravex-app-card px-2.5 py-1 rounded text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedDom ? 'Copied' : 'Copy HTML'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-auto vortex-smooth-scroll p-3 font-mono text-[11px] leading-5">
            {domSnapshot ? (
              <pre className={`whitespace-pre-wrap break-all ${isDark ? 'text-sky-200/90' : 'text-indigo-900'}`}>
                {domSnapshot.doctype ? `${domSnapshot.doctype}\n` : ''}
                {filteredDomLines || 'No matching lines.'}
              </pre>
            ) : (
              <div className="text-slate-500 text-center py-6">Loading DOM snapshot...</div>
            )}
          </div>
        </div>
      )}

      {/* Network Inspector Tab */}
      {activeTab === 'network' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b text-[11px] flex-wrap ${isDark ? 'border-white/10' : 'border-slate-200/80'}`}>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'xhr', label: 'Fetch/XHR' },
                  { id: 'script', label: 'JS' },
                  { id: 'stylesheet', label: 'CSS' },
                  { id: 'image', label: 'Media/Img' },
                  { id: 'blocked', label: 'Blocked/Err' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setNetFilter(f.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    netFilter === f.id
                      ? 'bg-sky-600 text-white'
                      : isDark
                      ? 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                      : 'text-slate-700 hover:bg-slate-900/5 hover:text-slate-950'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={netSearch}
              onChange={(e) => setNetSearch(e.target.value)}
              placeholder="Filter URL..."
              className="astravex-app-input px-2 py-1 rounded font-mono outline-none text-[11px] w-48"
            />
          </div>

          <div className="flex-1 overflow-auto vortex-smooth-scroll">
            {filteredNetwork.length === 0 ? (
              <div className="text-slate-500 text-xs text-center py-6">
                No network requests captured for this view yet.
              </div>
            ) : (
              <table className="w-full text-left font-mono text-[11px] border-collapse">
                <thead className={`sticky top-0 border-b ${isDark ? 'bg-[#10162b] border-white/10 text-slate-400' : 'bg-white/95 border-slate-200 text-slate-600'}`}>
                  <tr>
                    <th className="px-3 py-1.5 font-semibold">Status</th>
                    <th className="px-2 py-1.5 font-semibold">Method</th>
                    <th className="px-2 py-1.5 font-semibold">Type</th>
                    <th className="px-2 py-1.5 font-semibold text-right">Time</th>
                    <th className="px-3 py-1.5 font-semibold">URL</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNetwork.map((n) => (
                    <tr
                      key={n.id}
                      className={`border-b ${isDark ? 'border-white/5 hover:bg-white/5' : 'border-slate-200/70 hover:bg-slate-900/5'}`}
                    >
                      <td
                        className={`px-3 py-1.5 tabular-nums font-bold ${
                          n.blocked
                            ? 'text-amber-600 dark:text-amber-400'
                            : n.failed || (n.status && n.status >= 400)
                            ? 'text-rose-600 dark:text-rose-400'
                            : n.status && n.status >= 200
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {n.blocked ? 'BLOCKED' : n.failed ? 'ERR' : n.status || '...'}
                      </td>
                      <td className={`px-2 py-1.5 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{n.method}</td>
                      <td className={`px-2 py-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{n.type}</td>
                      <td className={`px-2 py-1.5 text-right tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {n.durationMs ? `${n.durationMs}ms` : '-'}
                      </td>
                      <td className={`px-3 py-1.5 truncate max-w-[420px] ${isDark ? 'text-slate-200' : 'text-slate-900'}`} title={n.url}>
                        {n.url}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Storage & Cookies Tab */}
      {activeTab === 'storage' && (
        <div className="flex-1 overflow-y-auto vortex-smooth-scroll p-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="astravex-app-card rounded-lg p-3">
            <h4 className={`font-bold mb-2 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>
              Cookies ({storageDump.cookies.length})
            </h4>
            <div className="space-y-1 max-h-44 overflow-y-auto font-mono text-[11px]">
              {storageDump.cookies.length === 0 ? (
                <p className="text-slate-500">No cookies visible.</p>
              ) : (
                storageDump.cookies.map((c, idx) => (
                  <div
                    key={`${c.name}-${idx}`}
                    className={`flex items-center justify-between gap-2 py-1 border-b ${isDark ? 'border-white/5' : 'border-slate-200/70'}`}
                  >
                    <span className={`truncate font-semibold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{c.name}</span>
                    <span className={`truncate max-w-[140px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{c.value}</span>
                    {onDeleteCookie && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteCookie(c.name);
                          void fetchStorage();
                        }}
                        className="text-rose-500 hover:text-rose-400 px-1 cursor-pointer"
                        title="Delete Cookie"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="astravex-app-card rounded-lg p-3">
            <h4 className={`font-bold mb-2 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
              Local & Session Storage ({storageDump.localStorage.length + storageDump.sessionStorage.length})
            </h4>
            <div className="space-y-1 max-h-44 overflow-y-auto font-mono text-[11px]">
              {storageDump.localStorage.length === 0 && storageDump.sessionStorage.length === 0 ? (
                <p className="text-slate-500">Storage empty.</p>
              ) : (
                [
                  ...storageDump.localStorage.map((x) => ({ ...x, kind: 'local' as const })),
                  ...storageDump.sessionStorage.map((x) => ({ ...x, kind: 'session' as const })),
                ].map((item, idx) => (
                  <div
                    key={`${item.kind}-${item.key}-${idx}`}
                    className={`flex items-center justify-between gap-2 py-1 border-b ${isDark ? 'border-white/5' : 'border-slate-200/70'}`}
                  >
                    <span className={`truncate font-semibold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                      [{item.kind}] {item.key}
                    </span>
                    <span className={`truncate max-w-[140px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{item.value}</span>
                    {onRemoveStorageKey && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onRemoveStorageKey(item.kind, item.key);
                          void fetchStorage();
                        }}
                        className="text-rose-500 hover:text-rose-400 px-1 cursor-pointer"
                        title="Remove key"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Performance & Hardware/HDD Profiling Tab */}
      {activeTab === 'performance' && (
        <div className="flex-1 overflow-y-auto vortex-smooth-scroll p-3 space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="astravex-app-card p-2.5 rounded-lg">
              <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>CPU / RAM</div>
              <div className="font-mono font-bold tabular-nums mt-0.5">
                {hardwareInfo?.cpuCores ?? 4} Cores · {hardwareInfo?.memoryGb ?? 4} GB
              </div>
            </div>
            <div className="astravex-app-card p-2.5 rounded-lg">
              <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Disk / Storage Type</div>
              <div className="font-mono font-bold tabular-nums mt-0.5">
                {hardwareInfo?.storageType || 'SSD / NVMe'} ({hardwareInfo?.diskLatencyMs ?? 12}ms)
              </div>
            </div>
            <div className="astravex-app-card p-2.5 rounded-lg">
              <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>PC Profile Tier</div>
              <div className="font-bold text-sky-700 dark:text-sky-400 mt-0.5">
                {isAr
                  ? deviceSpeed.labelAr
                  : deviceSpeed.tier === 'turbo'
                  ? 'Turbo PC + SSD (60 FPS)'
                  : deviceSpeed.tier === 'potato'
                  ? 'Lite PC (Turbo Lite)'
                  : 'Balanced Desktop PC'}
              </div>
            </div>
            <div className="astravex-app-card p-2.5 rounded-lg">
              <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Render FPS</div>
              <div className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {liveFps > 0 ? `${liveFps} FPS` : '60 FPS Native'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              GPU: {hardwareInfo?.gpuRenderer || 'Default Hardware Rasterizer'}
            </div>
            {onTrimMemory && (
              <button
                type="button"
                onClick={onTrimMemory}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Free Page Memory (GC)
              </button>
            )}
          </div>

          {perfMetrics.length > 0 && (
            <div className="astravex-app-card rounded-lg p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              {perfMetrics
                .filter((m) =>
                  ['JSHeapUsedSize', 'JSHeapTotalSize', 'Nodes', 'Documents', 'LayoutCount', 'RecalcStyleCount'].includes(
                    m.name
                  )
                )
                .map((m) => (
                  <div key={m.name} className="flex items-center justify-between gap-2">
                    <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>{m.name}</span>
                    <span className={`font-bold tabular-nums ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                      {m.name.includes('Heap')
                        ? `${Math.round(m.value / (1024 * 1024))}MB`
                        : Math.round(m.value)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
