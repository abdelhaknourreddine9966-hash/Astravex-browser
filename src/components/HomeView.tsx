import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  Globe,
  CloudSun,
  ShieldCheck,
  Plus,
  X,
  Newspaper,
  Puzzle,
  Download,
  RefreshCw,
  Lock,
  Sparkles,
  Command,
  Zap,
  Headphones,
  QrCode,
  Eye,
  EyeOff,
  Check,
  Activity,
  Cpu,
  Wifi,
  Bookmark as BookmarkIcon,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AppLanguage,
  BingNewsItem,
  Bookmark,
  HardwareDiagnosticInfo,
  HistoryItem,
  OmniboxSize,
  SEARCH_ENGINE_PROVIDERS,
  SearchEngineProvider,
  VortexThemePreset,
  VortexVpnRegion,
  VortexVpnTier,
  AstravexStudioConfig,
} from '../types';
import { getLanguageDir, getTranslations } from '../lib/i18n';
import { looksLikeNavigableUrl, normalizeVortexInternalUrl } from '../lib/urlUtils';
import { preconnectAndPrewarmUrl } from '../lib/directEmbedPrewarm';
import { getFriendlySiteName } from '../data/pluginsAndSites';
import { PcSmartImage } from './PcSmartImage';
import { MobileAppInstallModal } from './MobileAppInstallModal';

interface ResolvedSiteItem {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  favicon?: string;
}

interface HomeViewProps {
  onSearch: (query: string, engine?: string) => void;
  onNavigateUrl: (url: string, explicitTitle?: string, favicon?: string) => void;
  onNavigateMode: (
    mode:
      | 'bookmarks'
      | 'history'
      | 'plugins'
      | 'downloads'
      | 'settings'
      | 'messages'
      | 'flags'
      | 'ad'
  ) => void;
  onOpenChromeStore: () => void;
  isDark: boolean;
  themePreset: VortexThemePreset;
  wallpaper: string;
  blockedCount: number;
  shieldEnabled: boolean;
  onToggleShield: () => void;
  pcClassLabel?: string;
  isOffline?: boolean;
  language?: AppLanguage;
  vpnEnabled?: boolean;
  vpnRegion?: VortexVpnRegion;
  vpnTier?: VortexVpnTier;
  onToggleVpn?: () => void;
  lowPowerMotion?: boolean;
  onOpenCommandPalette?: () => void;
  onOpenAssistant?: () => void;
  onOpenPowerTools?: (tab: 'notes' | 'focus' | 'limiter' | 'qr' | 'snippets') => void;
  onToggleHideWallpaper?: () => void;
  omniboxSize?: OmniboxSize;
  onChangeOmniboxSize?: (size: OmniboxSize) => void;
  searchEngine?: SearchEngineProvider;
  onChangeSearchEngine?: (provider: SearchEngineProvider) => void;
  history?: HistoryItem[];
  bookmarks?: Bookmark[];
  hardwareInfo?: HardwareDiagnosticInfo | null;
  downloadsCount?: number;
  activePluginsCount?: number;
  studioConfig?: AstravexStudioConfig;
  onOpenCustomize?: () => void;
}

interface CustomShortcut {
  id: string;
  name: string;
  url: string;
  favicon: string;
}

interface VisitedTile {
  key: string;
  host: string;
  name: string;
  url: string;
  favicon: string;
  source: 'custom' | 'history' | 'bookmark';
  customId?: string;
}

interface WeatherState {
  city: string;
  temperature: number;
  conditionLabel: string;
  windSpeed: number;
}

const WEATHER_CITIES = [
  { id: 'Mostaganem', labelAr: 'مستغانم', labelEn: 'Mostaganem', lat: 35.9312, lon: 0.0892 },
  { id: 'الجزائر', labelAr: 'الجزائر', labelEn: 'Algiers', lat: 36.7538, lon: 3.0588 },
  { id: 'الرياض', labelAr: 'الرياض', labelEn: 'Riyadh', lat: 24.7136, lon: 46.6753 },
  { id: 'القاهرة', labelAr: 'القاهرة', labelEn: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { id: 'دبي', labelAr: 'دبي', labelEn: 'Dubai', lat: 25.2048, lon: 55.2708 },
];

const HOME_WEATHER_CACHE_KEY = 'vortex_cached_weather_v1';
const HIDDEN_RECENT_HOSTS_KEY = 'astravex_hidden_recent_hosts_v1';

function extractCleanHost(rawUrl: string): string | null {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return null;
    if (host === 'astravex.login.com') return null;
    return host;
  } catch {
    return null;
  }
}

const AstravexWordmark: React.FC<{
  isDark: boolean;
  language: AppLanguage;
  brandTitle?: string;
  brandSubtitle?: string;
}> = ({ isDark, language, brandTitle, brandSubtitle }) => (
  <div className="ax-stagger-1 relative flex flex-col items-center justify-center select-none">
    <div
      aria-hidden="true"
      className="ax-halo-breathe pointer-events-none absolute -top-8 w-72 max-w-[90vw] h-36 rounded-full opacity-60"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse at center, rgba(99,102,241,0.34) 0%, rgba(56,189,248,0.14) 45%, transparent 72%)'
          : 'radial-gradient(ellipse at center, rgba(99,102,241,0.2) 0%, rgba(56,189,248,0.1) 45%, transparent 72%)',
      }}
    />
    <svg
      viewBox="0 0 88 76"
      className="ax-brand-float relative w-16 h-14 sm:w-[76px] sm:h-[66px]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ax-mark-a" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={isDark ? '#ffffff' : '#4f46e5'} />
          <stop offset="55%" stopColor={isDark ? '#e0e7ff' : '#6366f1'} />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id="ax-mark-ring" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.2" />
          <stop offset="50%" stopColor={isDark ? '#a78bfa' : '#7c3aed'} />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <path
        d="M44 6 L72 68 L58 68 L44 35 L30 68 L16 68 Z"
        fill="url(#ax-mark-a)"
      />
      <ellipse
        cx="45"
        cy="47"
        rx="32"
        ry="9.5"
        transform="rotate(-24 45 47)"
        fill="none"
        stroke="url(#ax-mark-ring)"
        strokeWidth="4.2"
        strokeLinecap="round"
        className="ax-orbital-ring"
      />
    </svg>
    <h1
      className={`relative mt-1 text-[26px] sm:text-[42px] font-extrabold tracking-[0.16em] sm:tracking-[0.22em] leading-none uppercase ${
        isDark
          ? 'text-white [text-shadow:0_4px_18px_rgba(139,92,246,0.32)]'
          : 'text-slate-900'
      }`}
    >
      {brandTitle?.trim() || 'ASTRAVEX'}
    </h1>
    <p
      className={`relative mt-2 text-xs sm:text-sm font-medium tracking-[0.18em] ${
        isDark ? 'text-slate-200/80' : 'text-indigo-900/75'
      }`}
    >
      {brandSubtitle?.trim() || (language === 'ar' ? 'متصفح الجيل القادم' : 'Next-Gen Browser')}
    </p>
  </div>
);

const AstravexAiRibbon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="ax-ai-ribbon-tilt w-11 h-11 shrink-0" aria-hidden="true">
    <defs>
      <linearGradient id="ax-ai-1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#6366f1" />
      </linearGradient>
      <linearGradient id="ax-ai-2" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="55%" stopColor="#22c55e" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
    </defs>
    <rect x="6" y="14" width="22" height="22" rx="8" transform="rotate(-14 17 25)" fill="url(#ax-ai-2)" opacity="0.95" />
    <rect x="18" y="10" width="22" height="26" rx="8" transform="rotate(14 29 23)" fill="url(#ax-ai-1)" opacity="0.92" />
  </svg>
);

const HomeViewBase: React.FC<HomeViewProps> = ({
  onSearch,
  onNavigateUrl,
  onNavigateMode,
  isDark,
  wallpaper,
  blockedCount,
  shieldEnabled,
  onToggleShield,
  isOffline = false,
  language = 'ar',
  vpnEnabled = true,
  vpnRegion = 'auto',
  onToggleVpn,
  lowPowerMotion = false,
  onOpenCommandPalette,
  onOpenAssistant,
  onOpenPowerTools,
  onToggleHideWallpaper,
  omniboxSize = 'wide',
  searchEngine = 'astravex',
  onChangeSearchEngine,
  history = [],
  bookmarks = [],
  hardwareInfo = null,
  downloadsCount = 0,
  activePluginsCount = 0,
  studioConfig,
  onOpenCustomize,
}) => {
  const t = getTranslations(language);
  const dir = getLanguageDir(language);
  const isAr = language === 'ar';
  const [query, setQuery] = useState('');
  const [liveSuggestions, setLiveSuggestions] = useState<string[]>([]);
  const [resolvedSites, setResolvedSites] = useState<ResolvedSiteItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [customShortcuts, setCustomShortcuts] = useState<CustomShortcut[]>(() => {
    try {
      const saved = localStorage.getItem('copilot_custom_shortcuts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [hiddenHosts, setHiddenHosts] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(HIDDEN_RECENT_HOSTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showShortcutForm, setShowShortcutForm] = useState(false);
  const [shortcutName, setShortcutName] = useState('');
  const [shortcutUrl, setShortcutUrl] = useState('');
  const [showMobileInstallModal, setShowMobileInstallModal] = useState(false);

  // Lightweight live FPS sampler for the performance gauge (stops when unmounted)
  const [liveFps, setLiveFps] = useState<number>(60);
  useEffect(() => {
    if (lowPowerMotion || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
      return;
    }
    let frames = 0;
    let startTime = performance.now();
    let rafId = 0;
    let active = true;
    const tick = (now: number) => {
      if (!active) return;
      frames++;
      const elapsed = now - startTime;
      if (elapsed >= 1000) {
        const measured = Math.min(144, Math.max(12, Math.round((frames * 1000) / elapsed)));
        setLiveFps(measured);
        frames = 0;
        startTime = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [lowPowerMotion]);

  // Real runtime memory & network info (never fabricated)
  const [memLabel, setMemLabel] = useState<string>('—');
  const [netLabel, setNetLabel] = useState<string>('—');
  useEffect(() => {
    const updateStats = () => {
      try {
        const perfMem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
        if (perfMem && typeof perfMem.usedJSHeapSize === 'number' && perfMem.usedJSHeapSize > 0) {
          const mb = perfMem.usedJSHeapSize / (1024 * 1024);
          setMemLabel(mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`);
        } else if (hardwareInfo?.memoryGb) {
          setMemLabel(`${hardwareInfo.memoryGb} GB`);
        } else {
          setMemLabel(isAr ? 'متوازن' : 'Balanced');
        }
      } catch {
        setMemLabel('—');
      }
      try {
        const conn = (navigator as unknown as { connection?: { downlink?: number; effectiveType?: string } }).connection;
        if (conn && typeof conn.downlink === 'number' && conn.downlink > 0) {
          setNetLabel(`${Math.round(conn.downlink)} Mbps`);
        } else if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          setNetLabel(isAr ? 'غير متصل' : 'Offline');
        } else {
          setNetLabel(vpnEnabled ? 'VPN' : isAr ? 'متصل' : 'Online');
        }
      } catch {
        setNetLabel(isOffline ? (isAr ? 'غير متصل' : 'Offline') : 'Online');
      }
    };
    updateStats();
    const id = window.setInterval(updateStats, 4000);
    return () => window.clearInterval(id);
  }, [hardwareInfo?.memoryGb, isAr, isOffline, vpnEnabled]);

  const [selectedCity, setSelectedCity] = useState(WEATHER_CITIES[0]);
  const [weather, setWeather] = useState<WeatherState>(() => {
    try {
      const raw = localStorage.getItem(HOME_WEATHER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.temperature === 'number') return parsed;
      }
    } catch {}
    return {
      city: 'Mostaganem',
      temperature: 19,
      conditionLabel: 'Clear',
      windSpeed: 3.4,
    };
  });

  const [showNews, setShowNews] = useState(false);
  const [bingNews, setBingNews] = useState<BingNewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('copilot_custom_shortcuts', JSON.stringify(customShortcuts));
    } catch {}
  }, [customShortcuts]);

  useEffect(() => {
    try {
      localStorage.setItem(HIDDEN_RECENT_HOSTS_KEY, JSON.stringify(hiddenHosts.slice(-80)));
    } catch {}
  }, [hiddenHosts]);

  // Build previously visited site tiles directly beneath the search bar (custom + history, falling back to bookmarks)
  const visitedTiles = useMemo<VisitedTile[]>(() => {
    const MAX_TILES = 6;
    const result: VisitedTile[] = [];
    const seenHosts = new Set<string>(hiddenHosts);

    for (const sc of customShortcuts) {
      if (result.length >= MAX_TILES) break;
      const host = extractCleanHost(sc.url) || sc.url;
      seenHosts.add(host);
      result.push({
        key: `custom-${sc.id}`,
        host,
        name: sc.name,
        url: sc.url,
        favicon: sc.favicon,
        source: 'custom',
        customId: sc.id,
      });
    }

    // Aggregate history items by normalized hostname (count + most recent visit)
    const hostMap = new Map<string, { url: string; title: string; count: number; lastTs: number }>();
    for (let idx = 0; idx < history.length; idx++) {
      const item = history[idx];
      const host = extractCleanHost(item.url);
      if (!host || seenHosts.has(host)) continue;
      const parsedTs = Date.parse(item.visitedAt || '');
      const ts = Number.isFinite(parsedTs) && parsedTs > 0 ? parsedTs : history.length - idx;
      const prev = hostMap.get(host);
      if (prev) {
        prev.count += 1;
        if (ts >= prev.lastTs) {
          prev.lastTs = ts;
          prev.url = item.url;
          if (item.title) prev.title = item.title;
        }
      } else {
        hostMap.set(host, {
          url: item.url,
          title: item.title || '',
          count: 1,
          lastTs: ts,
        });
      }
    }

    const rankedHistory = [...hostMap.entries()]
      .sort((a, b) => {
        if (b[1].count !== a[1].count) return b[1].count - a[1].count;
        return b[1].lastTs - a[1].lastTs;
      });

    for (const [host, entry] of rankedHistory) {
      if (result.length >= MAX_TILES) break;
      const friendly = getFriendlySiteName(entry.url);
      result.push({
        key: `hist-${host}`,
        host,
        name: friendly.name || host,
        url: `https://${host}`,
        favicon: friendly.favicon,
        source: 'history',
      });
      seenHosts.add(host);
    }

    // Fill remaining slots with saved bookmarks if user has few history entries
    if (result.length < MAX_TILES) {
      for (const bm of bookmarks) {
        if (result.length >= MAX_TILES) break;
        const host = extractCleanHost(bm.url);
        if (!host || seenHosts.has(host)) continue;
        const friendly = getFriendlySiteName(bm.url);
        result.push({
          key: `bm-${bm.id}`,
          host,
          name: friendly.name || bm.title || host,
          url: bm.url,
          favicon: bm.favicon || friendly.favicon,
          source: 'bookmark',
        });
        seenHosts.add(host);
      }
    }

    return result;
  }, [customShortcuts, history, bookmarks, hiddenHosts]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveSuggestions([]);
      setResolvedSites([]);
      return;
    }
    if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setLiveSuggestions(
        ['astravex://downloads', 'astravex://plugins', 'astravex://bookmarks', 'astravex://settings'].filter((u) =>
          u.includes(trimmed.toLowerCase())
        )
      );
      setResolvedSites([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      const [sugRes, siteRes] = await Promise.allSettled([
        fetch(`/api/google-suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: AbortSignal.timeout(4000),
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/resolve-site?q=${encodeURIComponent(trimmed)}`, {
          signal: AbortSignal.timeout(4000),
        }).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (!active) return;
      if (sugRes.status === 'fulfilled' && Array.isArray(sugRes.value?.suggestions)) {
        setLiveSuggestions(sugRes.value.suggestions.slice(0, 5));
      }
      if (siteRes.status === 'fulfilled' && Array.isArray(siteRes.value?.sites)) {
        setResolvedSites(siteRes.value.sites.slice(0, 3));
      }
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, isOffline]);

  useEffect(() => {
    if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    let active = true;
    const cityLabel = isAr ? selectedCity.labelAr : selectedCity.labelEn;
    fetch(
      `/api/weather?lat=${selectedCity.lat}&lon=${selectedCity.lon}&city=${encodeURIComponent(cityLabel)}`,
      { signal: AbortSignal.timeout(2200) }
    )
      .then((r) => r.json())
      .then((data) => {
        if (!active || typeof data.temperature !== 'number') return;
        const nextWeather: WeatherState = {
          city: data.city || cityLabel,
          temperature: Math.round(data.temperature),
          conditionLabel: data.conditionLabel || 'Clear',
          windSpeed: Number(data.windSpeed ?? 3.2),
        };
        setWeather(nextWeather);
        try {
          localStorage.setItem(HOME_WEATHER_CACHE_KEY, JSON.stringify(nextWeather));
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedCity, isOffline, isAr]);

  const loadBingNews = useCallback(async () => {
    if (isOffline) return;
    setNewsLoading(true);
    try {
      const res = await fetch('/api/bing-news?category=top', { signal: AbortSignal.timeout(2500) });
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setBingNews(data.items.slice(0, 6));
      }
    } catch {} finally {
      setNewsLoading(false);
    }
  }, [isOffline]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    setShowSuggestions(false);
    if (normalizeVortexInternalUrl(clean) || looksLikeNavigableUrl(clean)) {
      onNavigateUrl(clean);
      return;
    }
    onSearch(clean);
  };

  const handleAddShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = shortcutUrl.trim();
    const name = shortcutName.trim();
    if (!rawUrl || !name) return;
    const finalUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const host = extractCleanHost(finalUrl) || finalUrl;
    setHiddenHosts((prev) => prev.filter((h) => h !== host));
    setCustomShortcuts((prev) => [
      ...prev,
      {
        id: `sc-${Date.now()}`,
        name,
        url: finalUrl,
        favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
      },
    ]);
    setShortcutName('');
    setShortcutUrl('');
    setShowShortcutForm(false);
  };

  const handleDismissTile = (tile: VisitedTile) => {
    if (tile.source === 'custom' && tile.customId) {
      setCustomShortcuts((prev) => prev.filter((x) => x.id !== tile.customId));
      return;
    }
    setHiddenHosts((prev) => (prev.includes(tile.host) ? prev : [...prev, tile.host]));
  };

  const totalBlocked = Math.max(0, blockedCount * 19);
  // Arc gauge math for FPS ring (0..120 scale, 220deg arc)
  const fpsPct = Math.min(1, Math.max(0.1, liveFps / 90));
  const arcRadius = 40;
  const arcCircumference = 2 * Math.PI * arcRadius;
  const arcSpan = arcCircumference * 0.72;
  const arcOffset = arcSpan * (1 - fpsPct);

  const glassCardClass = isDark
    ? 'ax-prismatic-edge ax-card-sheen bg-[#12162a]/76 border border-white/14 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.64),inset_0_1px_0_rgba(255,255,255,0.12)] transition-[transform,border-color,background-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-indigo-400/55 hover:shadow-[0_18px_42px_-12px_rgba(56,189,248,0.22)]'
    : 'ax-prismatic-edge ax-card-sheen bg-white/95 border border-slate-200/90 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.05)] transition-[transform,border-color,background-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-[0_16px_34px_-14px_rgba(79,70,229,0.18)]';

  const tileBoxClass = isDark
    ? 'ax-prismatic-edge ax-card-sheen ax-tile-item bg-[#161b32]/72 border border-white/14 hover:bg-[#1e2544]/88 hover:border-violet-400/60 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.1)]'
    : 'ax-prismatic-edge ax-card-sheen ax-tile-item bg-white/95 border border-slate-200/90 hover:bg-white hover:border-indigo-300 shadow-[0_8px_20px_-12px_rgba(15,23,42,0.12),0_1px_3px_rgba(15,23,42,0.04)]';

  return (
    <div
      dir={dir}
      className={`astravex-app-shell relative flex-1 w-full max-w-full min-w-0 overflow-y-auto overflow-x-hidden vortex-smooth-scroll ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="relative z-10 w-full max-w-5xl mx-auto px-3 sm:px-6 pt-5 sm:pt-11 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-5 sm:gap-8">
        {studioConfig?.customGreeting?.trim() && (
          <div
            className={`ax-prismatic-edge px-4 py-1.5 rounded-full text-xs font-bold border ${
              isDark ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-100 shadow-[0_6px_20px_-8px_rgba(99,102,241,0.5)]' : 'bg-white/85 border-indigo-200 text-indigo-800 shadow-sm'
            }`}
          >
            {studioConfig.customGreeting.trim()}
          </div>
        )}

        {/* Centered Astravex Brand Mark */}
        {studioConfig?.homeShowBrandLogo !== false && (
          <AstravexWordmark
            isDark={isDark}
            language={language}
            brandTitle={studioConfig?.brandTitle}
            brandSubtitle={studioConfig?.brandSubtitle}
          />
        )}

        {/* Centered Pill Search Bar */}
        {studioConfig?.homeShowSearchBar !== false && (
        <div
          className={`ax-stagger-2 w-full relative z-30 ${
            omniboxSize === 'compact' ? 'max-w-lg' : omniboxSize === 'wide' ? 'max-w-2xl' : 'max-w-xl'
          }`}
        >
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <div
              className={`ax-prismatic-edge ax-search-glow ax-search-halo group flex items-center rounded-full px-4 sm:px-5 py-1.5 sm:py-2 transition-[transform,box-shadow,border-color] duration-200 ${
                isDark
                  ? 'bg-[#1b1f38]/74 border border-violet-300/45 shadow-[0_0_32px_-6px_rgba(139,92,246,0.48),inset_0_1px_0_rgba(255,255,255,0.22)] focus-within:border-sky-300/85'
                  : 'bg-white border border-slate-200 shadow-[0_12px_30px_-12px_rgba(15,23,42,0.16),0_2px_6px_-2px_rgba(15,23,42,0.05)] focus-within:border-indigo-500 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.14),0_14px_32px_-12px_rgba(79,70,229,0.2)]'
              }`}
            >
              <button
                type="submit"
                data-ax-guide="home-search-submit"
                aria-label={t.pluginsSearchBtn}
                className={`vortex-chrome-btn p-2 rounded-full cursor-pointer transition-colors shrink-0 ${
                  isDark ? 'text-white/90 hover:bg-white/10' : 'text-indigo-600 hover:bg-indigo-50'
                }`}
              >
                <Search className="w-5 h-5 transition-transform duration-200 group-focus-within:scale-110 group-focus-within:text-sky-400" />
              </button>
              <input
                data-ax-guide="home-search-input"
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder={isAr ? 'ابحث في الويب...' : 'Search the web...'}
                className={`flex-1 bg-transparent px-3 py-2 text-sm sm:text-base outline-none font-medium min-w-0 ${
                  isDark
                    ? 'text-white placeholder:text-slate-200/70'
                    : 'text-slate-900 placeholder:text-slate-500'
                }`}
              />
              {onOpenAssistant && (
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  title={isAr ? 'مساعد Astravex AI' : 'Astravex AI Assistant'}
                  className={`vortex-chrome-btn p-2 rounded-full cursor-pointer transition-colors shrink-0 ${
                    isDark
                      ? 'text-sky-200 hover:text-white hover:bg-white/10'
                      : 'text-indigo-600 hover:bg-indigo-50'
                  }`}
                >
                  <Sparkles className="ax-sparkle-tilt w-4 h-4" />
                </button>
              )}
            </div>

            {showSuggestions && (resolvedSites.length > 0 || liveSuggestions.length > 0) && (
              <div
                className={`vortex-glass-popover ax-dropdown-enter absolute left-0 right-0 top-[calc(100%+8px)] rounded-2xl border p-1.5 text-start space-y-0.5 ${
                  isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
                }`}
              >
                {resolvedSites.map((site, idx) => (
                  <button
                    key={`site-${site.url}-${idx}`}
                    type="button"
                    onMouseEnter={() => preconnectAndPrewarmUrl(site.url)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowSuggestions(false);
                      onNavigateUrl(site.url, site.title, site.favicon);
                    }}
                    className={`ax-sug-item w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                      isDark ? 'hover:bg-white/10' : 'hover:bg-slate-900/5 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {site.favicon ? (
                        <PcSmartImage
                          src={site.favicon}
                          alt=""
                          className="w-4 h-4 rounded-xs object-contain shrink-0"
                          fallback={<Globe className="w-4 h-4 text-sky-500 shrink-0" />}
                        />
                      ) : (
                        <Globe className="w-4 h-4 text-sky-500 shrink-0" />
                      )}
                      <span className="font-semibold truncate">{site.title}</span>
                    </div>
                    <span className="text-[11px] text-indigo-600 dark:text-sky-400 font-mono truncate max-w-[160px]" dir="ltr">
                      {site.domain}
                    </span>
                  </button>
                ))}
                {liveSuggestions.map((item, idx) => (
                  <button
                    key={`sug-${idx}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQuery(item);
                      setShowSuggestions(false);
                      onSearch(item);
                    }}
                    className={`ax-sug-item w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer ${
                      isDark ? 'hover:bg-white/10' : 'hover:bg-slate-900/5 text-slate-800'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate">{item}</span>
                  </button>
                ))}
              </div>
            )}
          </form>
        </div>
        )}

        {/* Previously Visited Websites Row (directly under the search bar) */}
        {studioConfig?.homeShowVisitedTiles !== false && (
        <div className="ax-stagger-3 w-full space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
            {visitedTiles.map((tile) => (
              <div key={tile.key} className="relative group">
                <button
                  type="button"
                  onMouseEnter={() => preconnectAndPrewarmUrl(tile.url)}
                  onClick={() => onNavigateUrl(tile.url, tile.name, tile.favicon)}
                  title={`${tile.name} · ${tile.host}`}
                  className={`${tileBoxClass} w-[78px] h-[80px] sm:w-[98px] sm:h-[96px] rounded-2xl flex flex-col items-center justify-center gap-1.5 sm:gap-2 px-1.5 sm:px-2 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5`}
                >
                  <div className="ax-tile-icon-pop w-9 h-9 rounded-xl flex items-center justify-center">
                    <PcSmartImage
                      src={tile.favicon}
                      alt={tile.name}
                      className="w-8 h-8 object-contain rounded-md"
                      fallback={<Globe className={`w-7 h-7 ${isDark ? 'text-sky-300' : 'text-indigo-600'}`} />}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold truncate w-full text-center ${
                      isDark ? 'text-slate-100' : 'text-slate-800'
                    }`}
                  >
                    {tile.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismissTile(tile);
                  }}
                  title={isAr ? 'إزالة من الصفحة الرئيسية' : 'Remove from home'}
                  className="ax-tile-remove-btn opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-slate-900/90 border border-white/20 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {/* Fallback quick tiles when user has no browsing history yet */}
            {visitedTiles.length === 0 &&
              [
                { key: 'bookmarks', label: t.bookmarks, icon: BookmarkIcon, onClick: () => onNavigateMode('bookmarks') },
                { key: 'downloads', label: t.downloads, icon: Download, onClick: () => onNavigateMode('downloads') },
                { key: 'plugins', label: t.plugins, icon: Puzzle, onClick: () => onNavigateMode('plugins') },
                { key: 'settings', label: t.settings, icon: SlidersHorizontal, onClick: () => onNavigateMode('settings') },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    data-ax-guide={`home-shortcut-${item.key}`}
                    type="button"
                    onClick={item.onClick}
                    className={`${tileBoxClass} w-[78px] h-[80px] sm:w-[98px] sm:h-[96px] rounded-2xl flex flex-col items-center justify-center gap-1.5 sm:gap-2 px-1.5 sm:px-2 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5`}
                  >
                    <Icon className={`ax-tile-icon-pop w-7 h-7 ${isDark ? 'text-sky-300' : 'text-indigo-600'}`} />
                    <span className={`text-xs font-semibold truncate w-full text-center ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                      {item.label}
                    </span>
                  </button>
                );
              })}

            {/* Add Site Tile */}
            <button
              type="button"
              onClick={() => setShowShortcutForm((v) => !v)}
              className={`${tileBoxClass} w-[78px] h-[80px] sm:w-[98px] sm:h-[96px] rounded-2xl flex flex-col items-center justify-center gap-1.5 sm:gap-2 px-1.5 sm:px-2 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5`}
            >
              <Plus className={`w-7 h-7 ${isDark ? 'text-white/90' : 'text-slate-700'}`} />
              <span className={`text-xs font-semibold whitespace-nowrap ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                {isAr ? 'إضافة موقع' : 'Add Site'}
              </span>
            </button>
          </div>

          {showShortcutForm && (
            <form
              onSubmit={handleAddShortcut}
              className={`${glassCardClass} max-w-md mx-auto p-3 rounded-2xl flex flex-wrap sm:flex-nowrap items-center gap-2 ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
            >
              <input
                type="text"
                value={shortcutName}
                onChange={(e) => setShortcutName(e.target.value)}
                placeholder={isAr ? 'اسم الموقع' : 'Site name'}
                className={`astravex-app-input w-full sm:w-28 rounded-xl px-2.5 py-1.5 text-xs outline-none ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              />
              <input
                type="text"
                value={shortcutUrl}
                onChange={(e) => setShortcutUrl(e.target.value)}
                placeholder="example.com"
                dir="ltr"
                className={`astravex-app-input flex-1 rounded-xl px-2.5 py-1.5 text-xs outline-none min-w-0 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              />
              <button
                type="submit"
                className="vortex-chrome-btn px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {isAr ? 'إضافة' : 'Add'}
              </button>
            </form>
          )}
        </div>
        )}

        {/* Balanced Bottom Strip matching modular Studio visibility */}
        {(() => {
          const visibleBottomCards = [
            studioConfig?.homeShowPerfCard !== false,
            studioConfig?.homeShowAiCard !== false,
            studioConfig?.homeShowUpdatesCard !== false,
          ].filter(Boolean).length;
          if (visibleBottomCards === 0) return null;
          const colsClass =
            visibleBottomCards === 1
              ? 'grid-cols-1 max-w-xl mx-auto'
              : visibleBottomCards === 2
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-3';
          return (
        <div className={`ax-stagger-4 w-full grid gap-4 ${colsClass} items-stretch`}>
          {/* Card 1: Performance & Game Mode */}
          {studioConfig?.homeShowPerfCard !== false && (
          <div className={`${glassCardClass} rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4`}>
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="ax-fps-arc-glow w-full h-full -rotate-[220deg]" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r={arcRadius}
                  fill="none"
                  stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${arcSpan} ${arcCircumference}`}
                />
                <circle
                  cx="50"
                  cy="50"
                  r={arcRadius}
                  fill="none"
                  stroke="url(#ax-fps-grad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${arcSpan} ${arcCircumference}`}
                  strokeDashoffset={arcOffset}
                  className="transition-[stroke-dashoffset] duration-300 ease-out"
                />
                <defs>
                  <linearGradient id="ax-fps-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <Activity className="w-4 h-4 text-cyan-400 mb-0.5" />
                <div className="flex items-baseline gap-0.5 tabular-nums">
                  <span className={`text-2xl font-extrabold leading-none ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {liveFps}
                  </span>
                  <span className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    FPS
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Cpu className="w-3.5 h-3.5 text-cyan-500" />
                  RAM
                </span>
                <span className="font-semibold tabular-nums" dir="ltr">{memLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  {isAr ? 'الحماية' : 'Shield'}
                </span>
                <button
                  type="button"
                  onClick={onToggleShield}
                  className="font-semibold tabular-nums hover:underline cursor-pointer"
                >
                  {shieldEnabled ? `${totalBlocked}` : isAr ? 'إيقاف' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Wifi className="w-3.5 h-3.5 text-sky-500" />
                  {isAr ? 'الشبكة' : 'Network'}
                </span>
                <span className="font-semibold tabular-nums" dir="ltr">{netLabel}</span>
              </div>
            </div>
          </div>
          )}

          {/* Card 2: Astravex AI */}
          {studioConfig?.homeShowAiCard !== false && (
          <div className={`${glassCardClass} ax-ai-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4`}>
            <div className="flex items-center gap-3.5">
              <AstravexAiRibbon />
              <div className="min-w-0">
                <h2 className={`text-lg font-extrabold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Astravex AI
                </h2>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isAr ? 'مساعدك الذكي أثناء التصفح' : 'Your smart browsing assistant'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAssistant || onOpenCommandPalette}
              className="ax-btn-sheen vortex-chrome-btn w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600 hover:brightness-110 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-[filter,transform] shadow-[0_8px_22px_-8px_rgba(99,102,241,0.65)]"
            >
              <Sparkles className="ax-sparkle-tilt w-4 h-4" />
              <span>{isAr ? 'اسأل الآن' : 'Ask Now'}</span>
            </button>
          </div>
          )}

          {/* Card 3: Updates & Quick Access */}
          {studioConfig?.homeShowUpdatesCard !== false && (
          <div className={`${glassCardClass} rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3`}>
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {isAr ? 'آخر التحديثات' : 'Latest Updates'}
              </h2>
              <p className={`text-xs mt-0.5 font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                Astravex
              </p>
              <ul className="mt-3 space-y-1.5 text-xs">
                {[
                  isAr ? 'أداء أسرع وبث فيديو مستقر' : 'Faster load & stable video streaming',
                  isAr ? 'دعم WebGL2 وأيقونات الخطوط' : 'WebGL2 & icon font compatibility',
                  isAr ? 'حماية متوازنة للإعلانات فقط' : 'Balanced ad-only shield protection',
                ].map((line, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className={isDark ? 'text-slate-200' : 'text-slate-700'}>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={`pt-2 border-t flex flex-wrap items-center justify-center sm:justify-between gap-x-2 gap-y-1 text-[11px] font-semibold ${isDark ? 'border-white/10 text-slate-300' : 'border-slate-200 text-slate-600'}`}>
              <button
                type="button"
                data-ax-guide="home-shortcut-downloads"
                onClick={() => onNavigateMode('downloads')}
                className="hover:text-sky-400 cursor-pointer whitespace-nowrap"
              >
                {t.downloads}{downloadsCount > 0 ? ` (${downloadsCount})` : ''}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                data-ax-guide="home-shortcut-plugins"
                onClick={() => onNavigateMode('plugins')}
                className="hover:text-sky-400 cursor-pointer whitespace-nowrap"
              >
                {t.plugins}{activePluginsCount > 0 ? ` (${activePluginsCount})` : ''}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                data-ax-guide="home-shortcut-settings"
                onClick={() => onNavigateMode('settings')}
                className="hover:text-sky-400 cursor-pointer whitespace-nowrap"
              >
                {t.settings}
              </button>
            </div>
          </div>
          )}
        </div>
          );
        })()}

        {/* Quiet Utility Strip (preserves all existing controls without cluttering above the fold) */}
        {studioConfig?.homeShowUtilityStrip !== false && (
        <div className="w-full flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px]">
          {onChangeSearchEngine && (
            <div className="flex items-center gap-1 flex-wrap justify-center me-2">
              {SEARCH_ENGINE_PROVIDERS.map((eng) => {
                const active = searchEngine === eng.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => onChangeSearchEngine(eng.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : isDark
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    {isAr ? eng.labelAr : eng.label}
                  </button>
                );
              })}
            </div>
          )}

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              isDark ? 'bg-white/8 text-slate-200' : 'bg-white/92 text-slate-800 border border-slate-200/90 shadow-2xs'
            }`}
          >
            <CloudSun className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-semibold tabular-nums">{weather.temperature}°C</span>
            <select
              value={selectedCity.id}
              onChange={(e) => {
                const found = WEATHER_CITIES.find((c) => c.id === e.target.value);
                if (found) setSelectedCity(found);
              }}
              aria-label="Select City"
              className="bg-transparent outline-none cursor-pointer text-[11px]"
            >
              {WEATHER_CITIES.map((c) => (
                <option key={c.id} value={c.id} className="text-slate-900">
                  {isAr ? c.labelAr : c.labelEn}
                </option>
              ))}
            </select>
          </div>

          {onToggleVpn && (
            <button
              type="button"
              onClick={onToggleVpn}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                vpnEnabled
                  ? 'bg-indigo-600/85 text-white'
                  : isDark
                  ? 'bg-white/8 text-slate-300 hover:bg-white/12'
                  : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300'
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>{vpnEnabled ? `VPN · ${vpnRegion.toUpperCase()}` : 'VPN OFF'}</span>
            </button>
          )}

          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              <Command className="w-3 h-3 text-sky-400" />
              <span>Ctrl+K</span>
            </button>
          )}

          {onOpenPowerTools && (
            <>
              <button
                type="button"
                data-ax-guide="home-btn-focus-sounds"
                onClick={() => onOpenPowerTools('focus')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <Headphones className="w-3 h-3 text-emerald-400" />
                <span>{isAr ? 'التركيز' : 'Focus'}</span>
              </button>
              <button
                type="button"
                data-ax-guide="home-btn-notes"
                onClick={() => onOpenPowerTools('notes')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <Zap className="w-3 h-3 text-amber-400" />
                <span>{isAr ? 'ملاحظات' : 'Notes'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPowerTools('qr')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <QrCode className="w-3 h-3 text-violet-400" />
                <span>QR</span>
              </button>
            </>
          )}

          {(() => {
            const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
            const isMobile = /android|iphone|ipad|ipod/i.test(ua);
            if (isMobile) {
              return (
                <button
                  type="button"
                  onClick={() => setShowMobileInstallModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تثبيت على الجوال' : 'Install on Phone'}</span>
                </button>
              );
            }
            const dl = /mac os x/i.test(ua)
              ? { href: '/api/macos-package', file: 'Astravex-macOS-App.zip', labelAr: 'تحميل نسخة Mac (.zip)', labelEn: 'Download macOS (.zip)' }
              : /linux/i.test(ua)
              ? { href: '/api/linux-setup-sh', file: 'Astravex-Setup.sh', labelAr: 'تحميل المثبّت (.sh)', labelEn: 'Download Setup (.sh)' }
              : { href: '/api/windows-setup-bat-v17', file: 'Astravex-Setup-v17.bat', labelAr: 'تحميل المتصفح (.bat)', labelEn: 'Download Setup (.bat)' };
            return (
              <a
                href={dl.href}
                download={dl.file}
                target="_self"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? dl.labelAr : dl.labelEn}</span>
              </a>
            );
          })()}

          {onToggleHideWallpaper && (
            <button
              type="button"
              data-ax-guide="home-btn-hide-wallpaper"
              onClick={onToggleHideWallpaper}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {wallpaper === 'none' ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{wallpaper === 'none' ? (isAr ? 'إظهار الخلفية' : 'Show BG') : isAr ? 'إخفاء الخلفية' : 'Hide BG'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !showNews;
              setShowNews(next);
              if (next && bingNews.length === 0) void loadBingNews();
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
              isDark ? 'bg-white/8 text-slate-200 hover:bg-white/14' : 'bg-white/92 text-slate-700 border border-slate-200/90 shadow-2xs hover:bg-white hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            <Newspaper className="w-3 h-3 text-sky-400" />
            <span>{showNews ? (isAr ? 'إخفاء الأخبار' : 'Hide News') : isAr ? 'الأخبار' : 'News'}</span>
            {newsLoading && <RefreshCw className="w-3 h-3 animate-spin" />}
          </button>
          {onOpenCustomize && (
            <button
              type="button"
              onClick={onOpenCustomize}
              className={`vortex-chrome-btn ax-btn-sheen inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                isDark
                  ? 'bg-indigo-500/22 border border-indigo-400/35 text-indigo-200 hover:bg-indigo-500/32'
                  : 'bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <Sparkles className="w-3 h-3 text-sky-400" />
              <span>{isAr ? 'تخصيص المتصفح' : 'Customize'}</span>
            </button>
          )}
        </div>
        )}

        {showNews && bingNews.length > 0 && (
          <div id="bing-news-section" className="w-full grid gap-3 grid-cols-1 md:grid-cols-3 text-start">
            {bingNews.map((item, idx) => (
              <button
                key={`${item.url}-${idx}`}
                type="button"
                onMouseEnter={() => preconnectAndPrewarmUrl(item.url)}
                onClick={() => onNavigateUrl(item.url, item.title, item.favicon)}
                className={`${glassCardClass} p-3.5 rounded-2xl text-start space-y-1.5 cursor-pointer`}
              >
                <div className="text-[11px] font-semibold text-indigo-500 dark:text-sky-400 truncate">{item.sourceName}</div>
                <div className="text-xs font-bold line-clamp-2">{item.title}</div>
              </button>
            ))}
          </div>
        )}
      </div>
      <MobileAppInstallModal
        open={showMobileInstallModal}
        onClose={() => setShowMobileInstallModal(false)}
        language={language}
        isDark={isDark}
      />
    </div>
  );
};

export const HomeView = React.memo(HomeViewBase);
