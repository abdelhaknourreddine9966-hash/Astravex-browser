import React, { useState, useRef, useEffect, useMemo } from 'react';
import type { User } from 'firebase/auth';
import { preconnectAndPrewarmUrl } from '../lib/directEmbedPrewarm';
import { PcSmartImage } from './PcSmartImage';
import { DownloadsPopover } from './DownloadsPopover';
import { PWAInstallButton } from './PWAInstallButton';
import { MobileAppInstallModal } from './MobileAppInstallModal';
import { detectNativeBridgeRuntime } from '../lib/browserBridge';
import type { DownloadsPopoverPayload } from './AxNativePopupHost';
import {
  BackHistoryPopoverPanel,
  BackHistoryPopoverState,
  MenuPopoverPanel,
  MenuPopoverState,
  OmniboxDropdownPanel,
  OmniboxDropdownState,
  PluginsPopoverPanel,
  PluginsPopoverState,
  ShieldPopoverPanel,
  ShieldPopoverState,
  SiteInfoPopoverPanel,
  SiteInfoPopoverState,
  TabSearchPopoverPanel,
  TabSearchPopoverState,
  VpnPopoverPanel,
  VpnPopoverState,
  renderHeaderPluginIcon,
} from './HeaderPopovers';
import {
  Globe,
  Plus,
  X,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Sparkles,
  Bookmark as BookmarkIcon,
  BookmarkPlus,
  Download,
  Mic,
  Search,
  Shield,
  Puzzle,
  Volume2,
  Moon,
  Sun,
  LogOut,
  Menu,
  ChevronDown,
  Minus,
  Square,
  Copy,
  Maximize2,
  SlidersHorizontal,
  ZoomIn,
  Star,
  Palette,
  Pin,
  PinOff,
  VolumeX,
  BookOpen,
  Zap,
  LogIn,
  Snowflake,
  Activity,
  Check,
  Trash2,
} from 'lucide-react';
import { VORTEX_THEME_PRESETS } from '../data/themes';
import {
  Tab,
  Bookmark,
  HistoryItem,
  BrowserPlugin,
  VortexThemePreset,
  SiteInstallSupport,
  AppLanguage,
  PlatformProfile,
  VortexVpnRegion,
  VortexVpnTier,
  WorkspaceId,
  ASTRAVEX_WORKSPACES,
  VortexAccountProfile,
  OmniboxSize,
  SearchEngineProvider,
  DownloadItem,
  ShieldProtectionSettings,
  SitePermissionKey,
  SitePermissionsMap,
  PermissionPolicy,
} from '../types';
import { getLanguageDir, getTranslations } from '../lib/i18n';
import { looksLikeNavigableUrl } from '../lib/urlUtils';

interface ResolvedSiteItem {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  favicon?: string;
}

interface BrowserHeaderProps {
  tabs: Tab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onCloseAllTabs?: () => void;
  onNewTab: () => void;
  onSaveAndNewTab?: () => void;
  onNavigate: (url: string, explicitTitle?: string, favicon?: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: (hardReset?: boolean) => void;
  onGoHome: () => void;
  onOpenBookmarks: () => void;
  onOpenHistory: () => void;
  onOpenDownloads: () => void;
  onOpenPlugins: () => void;
  onOpenChromeStore: () => void;
  onOpenSettings: () => void;
  onOpenMessages?: () => void;
  onOpenFlags: () => void;
  isDark: boolean;
  themePreset: VortexThemePreset;
  onToggleTheme: () => void;
  onVoiceSearch: () => void;
  user: User | null;
  vaultProfile?: VortexAccountProfile | null;
  onLogin: () => void;
  onLogout: () => void;
  bookmarks: Bookmark[];
  history: HistoryItem[];
  onToggleBookmarkCurrent: () => void;
  isCurrentBookmarked: boolean;
  plugins: BrowserPlugin[];
  onRunPlugin: (pluginId: string) => void;
  onTogglePlugin: (pluginId: string) => void;
  blockedCount: number;
  activeTrackers: string[];
  shieldEnabled: boolean;
  onToggleShield: () => void;
  shieldSettings?: ShieldProtectionSettings;
  onUpdateShieldSettings?: (patch: Partial<ShieldProtectionSettings>) => void;
  onToggleSiteAllowlist?: (host: string) => void;
  sitePermissions?: SitePermissionsMap;
  onSetSitePermission?: (host: string, key: SitePermissionKey, policy: PermissionPolicy) => void;
  onResetSitePermissions?: (host: string) => void;
  onTestWindowsNotification?: (siteHost?: string) => void;
  onToggleFindBar: () => void;
  zoomLevel: number;
  onChangeZoom: (delta: number) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showBookmarksBar: boolean;
  onToggleBookmarksBar: () => void;
  isOnline?: boolean;
  onCheckConnection?: () => void;
  onDisconnectNetwork?: () => void;
  onConnectNetwork?: () => void;
  onDownloadDesktopPackage?: () => void;
  onDownloadTauriDesktop?: () => void;
  pwaInstallable?: boolean;
  isInstalledPwa?: boolean;
  isIOS?: boolean;
  onInstallPwa?: () => void;
  onShowIosInstallHelp?: () => void;
  closingTabIds?: string[];
  onWindowAction?: (action: 'minimize' | 'maximize' | 'close') => void;
  omniboxInputRef?: React.RefObject<HTMLInputElement | null>;
  siteInstallSupport?: SiteInstallSupport | null;
  devToolsOpen?: boolean;
  onToggleDevTools?: () => void;
  onPinTab?: (id: string) => void;
  onMuteTab?: (id: string) => void;
  onPrintPage?: () => void;
  language?: AppLanguage;
  isScreenSharing?: boolean;
  onStartScreenShare?: () => void;
  onStopScreenShare?: () => void;
  onCaptureScreenshot?: () => void;
  onSavePage?: () => void;
  onCopyShareLink?: () => void;
  onClearHistory?: () => void;
  desktopMode?: boolean;
  onToggleDesktopMode?: () => void;
  platformProfile?: PlatformProfile;
  vpnEnabled?: boolean;
  vpnRegion?: VortexVpnRegion;
  vpnTier?: VortexVpnTier;
  onToggleVpn?: () => void;
  onChangeVpnRegion?: (region: VortexVpnRegion) => void;
  onChangeVpnTier?: (tier: VortexVpnTier) => void;
  splitViewEnabled?: boolean;
  onToggleSplitView?: () => void;
  onSleepIdleTabs?: () => void;
  closedTabs?: Tab[];
  onRestoreClosedTab?: (tabId: string) => void;
  onCloseDuplicateTabs?: () => void;
  fontScale?: number;
  fontScaleMode?: 'auto' | 'custom';
  displayScaleMode?: 'auto' | 'custom';
  bigScreenMode?: boolean;
  onToggleBigScreenMode?: () => void;
  assistantOpen?: boolean;
  onToggleAssistant?: () => void;
  activeWorkspace?: WorkspaceId;
  onSwitchWorkspace?: (ws: WorkspaceId) => void;
  onOpenCommandPalette?: () => void;
  onOverlayStateChange?: (open: boolean) => void;
  onOpenReaderMode?: () => void;
  powerToolsOpen?: boolean;
  onTogglePowerTools?: () => void;
  perfMonitorOpen?: boolean;
  onTogglePerfMonitor?: () => void;
  omniboxSize?: OmniboxSize;
  onChangeOmniboxSize?: (size: OmniboxSize) => void;
  autoRefreshSec?: number;
  onChangeAutoRefreshSec?: (sec: number) => void;
  searchEngine?: SearchEngineProvider;
  onTabContextMenu?: (e: React.MouseEvent, tab: Tab, index: number, visibleCount: number) => void;
  downloads?: DownloadItem[];
  onControlDownload?: (id: string, action: 'pause' | 'resume' | 'cancel' | 'remove') => void | Promise<void>;
  onClearCompletedDownloads?: () => void;
  onTriggerSaveDownload?: (targetUrl: string, filename: string) => void;
  autoOpenDownloadsTick?: number;
  onNavigateToHistoryIndex?: (index: number) => void;
}

export const BrowserHeaderBase: React.FC<BrowserHeaderProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onCloseAllTabs,
  onNewTab,
  onSaveAndNewTab,
  onNavigate,
  onGoBack,
  onNavigateToHistoryIndex,
  onGoForward,
  onReload,
  onGoHome,
  onOpenBookmarks,
  onOpenHistory,
  onOpenDownloads,
  onOpenPlugins,
  onOpenChromeStore,
  onOpenSettings,
  onOpenMessages,
  onOpenFlags,
  isDark,
  themePreset,
  onToggleTheme,
  onVoiceSearch,
  user,
  vaultProfile,
  onLogin,
  onLogout,
  bookmarks,
  history,
  onToggleBookmarkCurrent,
  isCurrentBookmarked,
  plugins,
  onRunPlugin,
  onTogglePlugin,
  blockedCount,
  activeTrackers,
  shieldEnabled,
  onToggleShield,
  shieldSettings,
  onUpdateShieldSettings,
  onToggleSiteAllowlist,
  onToggleFindBar,
  zoomLevel,
  onChangeZoom,
  isFullscreen,
  onToggleFullscreen,
  showBookmarksBar,
  onToggleBookmarksBar,
  isOnline = true,
  onCheckConnection,
  onDisconnectNetwork,
  onConnectNetwork,
  onDownloadDesktopPackage,
  onDownloadTauriDesktop,
  pwaInstallable = false,
  isInstalledPwa = false,
  isIOS = false,
  onInstallPwa,
  onShowIosInstallHelp,
  closingTabIds,
  onWindowAction,
  omniboxInputRef,
  siteInstallSupport,
  devToolsOpen = false,
  onToggleDevTools,
  onPinTab,
  onMuteTab,
  onPrintPage,
  language = 'ar',
  isScreenSharing = false,
  onStartScreenShare,
  onStopScreenShare,
  onCaptureScreenshot,
  onSavePage,
  onCopyShareLink,
  onClearHistory,
  desktopMode = true,
  onToggleDesktopMode,
  vpnEnabled = true,
  vpnRegion = 'auto',
  vpnTier = 'free',
  onToggleVpn,
  onChangeVpnRegion,
  onChangeVpnTier,
  splitViewEnabled = false,
  onToggleSplitView,
  onSleepIdleTabs,
  closedTabs = [],
  onRestoreClosedTab,
  onCloseDuplicateTabs,
  fontScale = 100,
  fontScaleMode = 'auto',
  displayScaleMode = 'auto',
  bigScreenMode = true,
  onToggleBigScreenMode,
  assistantOpen = false,
  onToggleAssistant,
  activeWorkspace = 'general',
  onSwitchWorkspace,
  onOpenCommandPalette,
  onOpenReaderMode,
  powerToolsOpen = false,
  onTogglePowerTools,
  perfMonitorOpen = false,
  onTogglePerfMonitor,
  omniboxSize = 'wide',
  onChangeOmniboxSize,
  autoRefreshSec = 0,
  onChangeAutoRefreshSec,
  searchEngine = 'astravex',
  onTabContextMenu,
  onOverlayStateChange,
  downloads = [],
  onControlDownload,
  onClearCompletedDownloads,
  onTriggerSaveDownload,
  autoOpenDownloadsTick = 0,
  sitePermissions,
  onSetSitePermission,
  onResetSitePermissions,
  onTestWindowsNotification,
}) => {
  const t = getTranslations(language);
  const dir = getLanguageDir(language);
  const isAr = language === 'ar';
  const activeTab = tabs.find((tItem) => tItem.id === activeTabId) || tabs[0];
  const [urlInput, setUrlInput] = useState(activeTab?.url || '');
  const [isOmniboxFocused, setIsOmniboxFocused] = useState(false);
  const [openPopover, setOpenPopover] = useState<
    null | 'tabSearch' | 'siteInfo' | 'vpn' | 'shield' | 'plugins' | 'network' | 'downloads' | 'menu' | 'backHistory'
  >(null);
  const lastAutoOpenTickRef = useRef<number>(autoOpenDownloadsTick);
  useEffect(() => {
    if (autoOpenDownloadsTick > lastAutoOpenTickRef.current) {
      lastAutoOpenTickRef.current = autoOpenDownloadsTick;
      setOpenPopover('downloads');
    }
  }, [autoOpenDownloadsTick]);
  const activeDownloadCount = useMemo(
    () => downloads.filter((d) => d.status === 'downloading').length,
    [downloads]
  );
  const aggregateDownloadProgress = useMemo(() => {
    const active = downloads.filter((d) => d.status === 'downloading');
    if (active.length === 0) return null;
    let sum = 0;
    let known = 0;
    for (const d of active) {
      if (d.totalBytes && d.totalBytes > 0) {
        const rec = d.bytesReceived ?? d.downloadedBytes ?? 0;
        sum += Math.min(100, Math.round((rec / d.totalBytes) * 100));
        known++;
      } else if (d.progress >= 0) {
        sum += Math.min(100, d.progress);
        known++;
      }
    }
    return known > 0 ? Math.round(sum / known) : -1;
  }, [downloads]);
  const [liveGoogleSuggestions, setLiveGoogleSuggestions] = useState<string[]>([]);
  const [resolvedSites, setResolvedSites] = useState<ResolvedSiteItem[]>([]);
  const [omniboxActiveIdx, setOmniboxActiveIdx] = useState<number>(-1);
  const [copiedCleanUrl, setCopiedCleanUrl] = useState<boolean>(false);
  const copyCleanTimerRef = useRef<number | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const tabSearchBtnRef = useRef<HTMLButtonElement>(null);
  const backHistoryBtnRef = useRef<HTMLButtonElement>(null);
  const omniboxFormRef = useRef<HTMLFormElement>(null);
  const siteInfoBtnRef = useRef<HTMLButtonElement>(null);
  const shieldBtnRef = useRef<HTMLButtonElement>(null);
  const pluginsBtnRef = useRef<HTMLButtonElement>(null);
  const downloadsBtnRef = useRef<HTMLButtonElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);
  const [showMobileInstallModal, setShowMobileInstallModal] = useState(false);
  const isNativeHost =
    typeof window !== 'undefined' &&
    (Boolean(window.chrome?.webview) || Boolean((window as any).AstravexElectron));
  const isNativeWebViewPopup =
    detectNativeBridgeRuntime() === 'webview2' && activeTab?.mode === 'web';
  const isNativeWebViewPopupRef = useRef(isNativeWebViewPopup);
  isNativeWebViewPopupRef.current = isNativeWebViewPopup;
  const openPopoverRef = useRef(openPopover);
  openPopoverRef.current = openPopover;
  const headerNativePopupOpenRef = useRef(false);
  const lastNativeClosedRef = useRef<{ kind: string | null; at: number }>({ kind: null, at: 0 });

  const toggleHeaderPopover = (
    kind: 'tabSearch' | 'siteInfo' | 'vpn' | 'shield' | 'plugins' | 'downloads' | 'menu' | 'backHistory'
  ) => {
    if (openPopover === kind) {
      setOpenPopover(null);
      return;
    }
    if (
      isNativeWebViewPopup &&
      lastNativeClosedRef.current.kind === kind &&
      Date.now() - lastNativeClosedRef.current.at < 260
    ) {
      lastNativeClosedRef.current = { kind: null, at: 0 };
      return;
    }
    setOpenPopover(kind);
  };

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.BrowserBridge : undefined;
    if (!bridge?.onStateChange) return;
    return bridge.onStateChange((ev) => {
      if (ev.type === 'window-state' && typeof ev.maximized === 'boolean') {
        setIsWindowMaximized(ev.maximized);
      } else if (ev.type === 'native-popup-closed' && ev.kind) {
        if (ev.kind === 'omnibox') {
          headerNativePopupOpenRef.current = false;
          setIsOmniboxFocused(false);
        } else if (ev.kind === openPopoverRef.current) {
          headerNativePopupOpenRef.current = false;
          lastNativeClosedRef.current = { kind: ev.kind, at: Date.now() };
          setOpenPopover(null);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (activeTab && !isOmniboxFocused) {
      setUrlInput(activeTab.url);
    }
  }, [activeTab?.url, activeTabId, isOmniboxFocused]);

  useEffect(() => {
    const q = urlInput.trim();
    const isUrlOrInternal =
      !q ||
      q.startsWith('search:') ||
      looksLikeNavigableUrl(q);

    if (!isOmniboxFocused || isUrlOrInternal || q.length < 2 || !isOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setLiveGoogleSuggestions([]);
      setResolvedSites([]);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      const [sugRes, siteRes] = await Promise.allSettled([
        fetch(`/api/google-suggest?q=${encodeURIComponent(q)}`, {
          signal: AbortSignal.timeout(4000),
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/resolve-site?q=${encodeURIComponent(q)}`, {
          signal: AbortSignal.timeout(4000),
        }).then((r) => (r.ok ? r.json() : null)),
      ]);
      if (!active) return;
      if (sugRes.status === 'fulfilled' && Array.isArray(sugRes.value?.suggestions)) {
        setLiveGoogleSuggestions(sugRes.value.suggestions.slice(0, 5));
      }
      if (siteRes.status === 'fulfilled' && Array.isArray(siteRes.value?.sites)) {
        setResolvedSites(siteRes.value.sites.slice(0, 4));
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [urlInput, isOmniboxFocused, isOnline]);

  useEffect(() => {
    const handleClickOutside = (e: Event) => {
      const target = e.target as Node | null;
      if (headerRef.current && target && !headerRef.current.contains(target)) {
        setOpenPopover(null);
        setIsOmniboxFocused(false);
      }
    };
    const handleWindowBlur = () => {
      if (isNativeWebViewPopupRef.current && openPopoverRef.current !== null) {
        return;
      }
      setOpenPopover(null);
      setIsOmniboxFocused(false);
    };
    const handleGlobalDismiss = () => {
      setOpenPopover(null);
      setIsOmniboxFocused(false);
    };
    document.addEventListener('pointerdown', handleClickOutside, true);
    document.addEventListener('mousedown', handleClickOutside, true);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('astravex:close-popovers', handleGlobalDismiss);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside, true);
      document.removeEventListener('mousedown', handleClickOutside, true);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('astravex:close-popovers', handleGlobalDismiss);
    };
  }, []);

  // Overlay state notification runs after suggestions are computed below so we only hide native surfaces when a dropdown is actually visible.

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setIsOmniboxFocused(false);
    onNavigate(urlInput.trim());
  };

  const handleOmniboxPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (pasted && looksLikeNavigableUrl(pasted)) {
      e.preventDefault();
      setUrlInput(pasted);
      setIsOmniboxFocused(false);
      onNavigate(pasted);
    }
  };

  const pinnedPlugins = useMemo(
    () => plugins.filter((p) => p.installed && p.enabled && p.pinned),
    [plugins]
  );
  const themeCfg = VORTEX_THEME_PRESETS[themePreset] || VORTEX_THEME_PRESETS.indigo;

  const renderPluginIcon = renderHeaderPluginIcon;

  const getFaviconForUrl = (rawUrl: string) => {
    try {
      const host = new URL(rawUrl).hostname;
      return host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : undefined;
    } catch {
      return undefined;
    }
  };

  const suggestions = useMemo(() => {
    if (!isOmniboxFocused) return [];
    const trimmed = urlInput.trim();
    if (!trimmed) {
      return [
        ...bookmarks.slice(0, 4).map((b) => ({
          type: 'bookmark' as const,
          title: b.title,
          url: b.url,
          favicon: b.favicon || getFaviconForUrl(b.url),
        })),
        ...history.slice(0, 3).map((h) => ({
          type: 'history' as const,
          title: h.title,
          url: h.url,
          favicon: getFaviconForUrl(h.url),
        })),
      ].slice(0, 6);
    }
    const qLower = trimmed.toLowerCase();
    const internalAdHit =
      'astravex://ad'.includes(qLower) || 'promo'.includes(qLower) || 'chrome'.includes(qLower) || 'إعلان'.includes(qLower)
        ? [
            {
              type: 'site' as const,
              title:
                language === 'ar'
                  ? 'astravex://ad · فيديو مقارنة 8 تبويبات كروم vs مليون تاب Astravex'
                  : 'astravex://ad · Chrome 8 Tabs vs Astravex 1M Tabs Demo',
              url: 'astravex://ad',
              favicon: undefined,
            },
          ]
        : [];
    return [
      ...internalAdHit,
      ...resolvedSites.map((s) => ({
        type: 'site' as const,
        title: s.title,
        url: s.url,
        favicon: s.favicon,
      })),
      ...bookmarks
        .filter(
          (b) =>
            b.title.toLowerCase().includes(qLower) ||
            b.url.toLowerCase().includes(qLower)
        )
        .slice(0, 3)
        .map((b) => ({
          type: 'bookmark' as const,
          title: b.title,
          url: b.url,
          favicon: b.favicon || getFaviconForUrl(b.url),
        })),
      ...history
        .filter(
          (h) =>
            h.title.toLowerCase().includes(qLower) ||
            h.url.toLowerCase().includes(qLower)
        )
        .slice(0, 3)
        .map((h) => ({
          type: 'history' as const,
          title: h.title,
          url: h.url,
          favicon: getFaviconForUrl(h.url),
        })),
    ].slice(0, 8);
  }, [isOmniboxFocused, urlInput, resolvedSites, bookmarks, history]);

  const duplicateTabCount = useMemo(() => {
    const normUrl = (raw: string) =>
      String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/#.*$/, '')
        .replace(/\/+$/, '');
    const seen = new Set<string>();
    const ordered = [...tabs].sort((a, b) => {
      if (a.id === activeTabId) return -1;
      if (b.id === activeTabId) return 1;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return 0;
    });
    let count = 0;
    for (const tb of ordered) {
      const key = `${tb.mode}::${normUrl(tb.url)}`;
      if (tb.mode === 'home' && seen.has(key)) {
        count++;
      } else if (seen.has(key) && !tb.isPinned && tb.id !== activeTabId) {
        count++;
      } else {
        seen.add(key);
      }
    }
    return count;
  }, [tabs, activeTabId]);

  const allOmniboxItems = useMemo(() => {
    const googleItems = liveGoogleSuggestions.map((gSug) => ({
      navUrl: gSug,
      title: undefined as string | undefined,
      favicon: undefined as string | undefined,
    }));
    const sugItems = suggestions.map((s) => ({
      navUrl: s.url,
      title: s.title as string | undefined,
      favicon: ('favicon' in s ? s.favicon : undefined) as string | undefined,
    }));
    return [...googleItems, ...sugItems];
  }, [liveGoogleSuggestions, suggestions]);

  useEffect(() => {
    setOmniboxActiveIdx(-1);
  }, [urlInput, isOmniboxFocused]);

  useEffect(() => {
    return () => {
      if (copyCleanTimerRef.current !== null) {
        window.clearTimeout(copyCleanTimerRef.current);
      }
    };
  }, []);

  const handleOmniboxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOmniboxActiveIdx(-1);
      setIsOmniboxFocused(false);
      e.currentTarget.blur();
      return;
    }
    if (!isOmniboxFocused || allOmniboxItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOmniboxActiveIdx((prev) => (prev + 1) % allOmniboxItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOmniboxActiveIdx((prev) => (prev <= 0 ? allOmniboxItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && omniboxActiveIdx >= 0 && allOmniboxItems[omniboxActiveIdx]) {
      e.preventDefault();
      const chosen = allOmniboxItems[omniboxActiveIdx];
      setOmniboxActiveIdx(-1);
      setIsOmniboxFocused(false);
      onNavigate(chosen.navUrl, chosen.title, chosen.favicon);
    }
  };

  const canCopyCleanUrl = Boolean(activeTab?.mode === 'web' && /^https?:\/\//i.test(activeTab?.url || ''));

  const handleCopyCleanUrl = async () => {
    const raw = activeTab?.url || '';
    if (!/^https?:\/\//i.test(raw)) return;
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
      'yclid',
      'mc_cid',
      'mc_eid',
      'igshid',
      'ref_src',
      'si',
    ];
    let clean = raw;
    try {
      const parsed = new URL(raw);
      for (const p of trackingParams) {
        parsed.searchParams.delete(p);
      }
      clean = parsed.toString();
    } catch {}
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
    }
    setCopiedCleanUrl(true);
    if (copyCleanTimerRef.current !== null) {
      window.clearTimeout(copyCleanTimerRef.current);
    }
    copyCleanTimerRef.current = window.setTimeout(() => {
      setCopiedCleanUrl(false);
      copyCleanTimerRef.current = null;
    }, 1600);
  };

  const tabSearchPopoverState: TabSearchPopoverState = useMemo(
    () => ({
      isDark,
      language,
      activeTabId,
      tabs: tabs.map((tb) => ({
        id: tb.id,
        title: tb.title,
        url: tb.url,
        hasAudio: tb.hasAudio,
        isMuted: tb.isMuted,
      })),
      closedTabs: closedTabs.map((ct) => ({
        id: ct.id,
        title: ct.title,
        url: ct.url,
      })),
      duplicateTabCount,
      canMuteTab: Boolean(onMuteTab),
      canCloseDuplicateTabs: Boolean(onCloseDuplicateTabs),
      canSleepIdleTabs: Boolean(onSleepIdleTabs),
      canRestoreClosedTab: Boolean(onRestoreClosedTab),
      canCloseAllTabs: Boolean(onCloseAllTabs),
    }),
    [
      isDark,
      language,
      activeTabId,
      tabs,
      closedTabs,
      duplicateTabCount,
      onMuteTab,
      onCloseDuplicateTabs,
      onSleepIdleTabs,
      onRestoreClosedTab,
      onCloseAllTabs,
    ]
  );

  const backHistoryPopoverState: BackHistoryPopoverState = useMemo(
    () => ({
      isDark,
      language,
      history: activeTab?.history || [],
      historyIndex: activeTab?.historyIndex ?? 0,
    }),
    [isDark, language, activeTab?.history, activeTab?.historyIndex]
  );

  const omniboxDropdownState: OmniboxDropdownState = useMemo(
    () => ({
      isDark,
      language,
      urlInput,
      searchEngine,
      omniboxActiveIdx,
      liveGoogleSuggestions,
      suggestions: suggestions.map((s) => ({
        type: s.type,
        title: s.title,
        url: s.url,
        favicon: 'favicon' in s ? s.favicon : undefined,
      })),
    }),
    [isDark, language, urlInput, searchEngine, omniboxActiveIdx, liveGoogleSuggestions, suggestions]
  );

  const activeSiteHostForInfo = useMemo(() => {
    const rawActiveUrl = String(activeTab?.url || '').trim();
    if (!rawActiveUrl || /^(astravex|about|chrome|edge|vortex):/i.test(rawActiveUrl)) return '';
    try {
      const parsed = new URL(/^https?:\/\//i.test(rawActiveUrl) ? rawActiveUrl : `https://${rawActiveUrl}`);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.hostname.replace(/^www\./i, '').toLowerCase();
      }
    } catch {}
    return '';
  }, [activeTab?.url]);

  const siteInfoPopoverState: SiteInfoPopoverState = useMemo(() => {
    const osNotifPermission: SiteInfoPopoverState['osNotifPermission'] =
      typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    return {
      isDark,
      language,
      shieldEnabled,
      activeTabUrl: activeTab?.url || '',
      activeTabIsWeb: activeTab?.mode === 'web',
      sitePermissionsForHost: activeSiteHostForInfo ? sitePermissions?.[activeSiteHostForInfo] || {} : {},
      osNotifPermission,
      hasSetSitePermission: Boolean(onSetSitePermission),
      hasResetSitePermissions: Boolean(onResetSitePermissions),
      hasTestWindowsNotification: Boolean(onTestWindowsNotification),
      omniboxSize,
      hasChangeOmniboxSize: Boolean(onChangeOmniboxSize),
      autoRefreshSec,
      hasChangeAutoRefreshSec: Boolean(onChangeAutoRefreshSec),
      zoomLevel,
      displayScaleMode,
      fontScale,
      fontScaleMode,
      desktopMode,
      hasToggleDesktopMode: Boolean(onToggleDesktopMode),
      hasSavePage: Boolean(onSavePage),
    };
  }, [
    isDark,
    language,
    shieldEnabled,
    activeTab?.url,
    activeTab?.mode,
    activeSiteHostForInfo,
    sitePermissions,
    onSetSitePermission,
    onResetSitePermissions,
    onTestWindowsNotification,
    omniboxSize,
    onChangeOmniboxSize,
    autoRefreshSec,
    onChangeAutoRefreshSec,
    zoomLevel,
    displayScaleMode,
    fontScale,
    fontScaleMode,
    desktopMode,
    onToggleDesktopMode,
    onSavePage,
  ]);

  const vpnPopoverState: VpnPopoverState = useMemo(
    () => ({
      isDark,
      language,
      vpnEnabled,
      vpnTier,
      vpnRegion,
    }),
    [isDark, language, vpnEnabled, vpnTier, vpnRegion]
  );

  const shieldPopoverState: ShieldPopoverState = useMemo(
    () => ({
      isDark,
      language,
      activeTabUrl: activeTab?.url || '',
      blockedCount,
      activeTrackers,
      shieldEnabled,
      shieldSettings: shieldSettings || {
        enabled: shieldEnabled,
        blockAds: true,
        blockPopups: true,
        blockTrackers: true,
        cosmeticFilter: true,
        level: 'strict',
        allowlist: [],
      },
      hasToggleSiteAllowlist: Boolean(onToggleSiteAllowlist),
      hasUpdateShieldSettings: Boolean(onUpdateShieldSettings),
    }),
    [
      isDark,
      language,
      activeTab?.url,
      blockedCount,
      activeTrackers,
      shieldEnabled,
      shieldSettings,
      onToggleSiteAllowlist,
      onUpdateShieldSettings,
    ]
  );

  const pluginsPopoverState: PluginsPopoverState = useMemo(
    () => ({
      isDark,
      language,
      themePreset,
      plugins,
    }),
    [isDark, language, themePreset, plugins]
  );

  const downloadsPopoverPayload: DownloadsPopoverPayload = useMemo(
    () => ({
      downloads,
      isDark,
      language,
      isNativeHost,
      canClearCompleted: Boolean(onClearCompletedDownloads),
      canTriggerSave: Boolean(onTriggerSaveDownload),
    }),
    [downloads, isDark, language, isNativeHost, onClearCompletedDownloads, onTriggerSaveDownload]
  );

  const menuPopoverState: MenuPopoverState = useMemo(
    () => ({
      isDark,
      language,
      desktopMode,
      hasToggleDesktopMode: Boolean(onToggleDesktopMode),
      isNativeHost,
      splitViewEnabled,
      hasToggleSplitView: Boolean(onToggleSplitView),
      hasSleepIdleTabs: Boolean(onSleepIdleTabs),
      isScreenSharing,
      hasScreenShare: Boolean(onStartScreenShare),
      hasCaptureScreenshot: Boolean(onCaptureScreenshot),
      hasSavePage: Boolean(onSavePage),
      hasCopyShareLink: Boolean(onCopyShareLink),
      zoomLevel,
      bigScreenMode,
      hasToggleBigScreenMode: Boolean(onToggleBigScreenMode),
      isFullscreen,
      hasToggleDevTools: Boolean(onToggleDevTools),
      hasPrintPage: Boolean(onPrintPage),
      hasClearHistory: Boolean(onClearHistory),
      hasOpenMessages: Boolean(onOpenMessages),
    }),
    [
      isDark,
      language,
      desktopMode,
      onToggleDesktopMode,
      isNativeHost,
      splitViewEnabled,
      onToggleSplitView,
      onSleepIdleTabs,
      isScreenSharing,
      onStartScreenShare,
      onCaptureScreenshot,
      onSavePage,
      onCopyShareLink,
      zoomLevel,
      bigScreenMode,
      onToggleBigScreenMode,
      isFullscreen,
      onToggleDevTools,
      onPrintPage,
      onClearHistory,
      onOpenMessages,
    ]
  );

  const handleHeaderPopoverAction = (kind: string, command: string, ...args: unknown[]) => {
    switch (kind) {
      case 'tabSearch':
        if (command === 'selectTab' && typeof args[0] === 'string') {
          onSelectTab(args[0]);
          setOpenPopover(null);
        } else if (command === 'muteTab' && typeof args[0] === 'string') {
          onMuteTab?.(args[0]);
        } else if (command === 'closeTab' && typeof args[0] === 'string') {
          onCloseTab(args[0]);
        } else if (command === 'closeDuplicateTabs') {
          setOpenPopover(null);
          onCloseDuplicateTabs?.();
        } else if (command === 'sleepIdleTabs') {
          setOpenPopover(null);
          onSleepIdleTabs?.();
        } else if (command === 'restoreClosedTab' && typeof args[0] === 'string') {
          onRestoreClosedTab?.(args[0]);
          setOpenPopover(null);
        } else if (command === 'closeAllTabs') {
          setOpenPopover(null);
          onCloseAllTabs?.();
        }
        break;
      case 'backHistory':
        if (command === 'jumpHistory' && typeof args[0] === 'number') {
          onNavigateToHistoryIndex?.(args[0]);
          setOpenPopover(null);
        }
        break;
      case 'omnibox':
        if (command === 'navigate' && typeof args[0] === 'string') {
          setOmniboxActiveIdx(-1);
          setIsOmniboxFocused(false);
          onNavigate(
            args[0],
            typeof args[1] === 'string' ? args[1] : undefined,
            typeof args[2] === 'string' ? args[2] : undefined
          );
        } else if (command === 'hoverIndex' && typeof args[0] === 'number') {
          setOmniboxActiveIdx(args[0]);
          if (typeof args[1] === 'string') preconnectAndPrewarmUrl(args[1]);
        }
        break;
      case 'siteInfo':
        if (command === 'toggleShield') {
          onToggleShield();
        } else if (command === 'resetSitePermissions' && typeof args[0] === 'string') {
          onResetSitePermissions?.(args[0]);
        } else if (
          command === 'setSitePermission' &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'string' &&
          typeof args[2] === 'string'
        ) {
          onSetSitePermission?.(args[0], args[1] as SitePermissionKey, args[2] as PermissionPolicy);
        } else if (command === 'testWindowsNotification') {
          onTestWindowsNotification?.(typeof args[0] === 'string' ? args[0] : undefined);
        } else if (command === 'changeOmniboxSize' && typeof args[0] === 'string') {
          onChangeOmniboxSize?.(args[0] as OmniboxSize);
        } else if (command === 'changeAutoRefreshSec' && typeof args[0] === 'number') {
          onChangeAutoRefreshSec?.(args[0]);
        } else if (command === 'changeZoom' && typeof args[0] === 'number') {
          onChangeZoom(args[0]);
        } else if (command === 'toggleDesktopMode') {
          onToggleDesktopMode?.();
          setOpenPopover(null);
        } else if (command === 'savePage') {
          onSavePage?.();
          setOpenPopover(null);
        } else if (command === 'openSettings') {
          onOpenSettings();
          setOpenPopover(null);
        }
        break;
      case 'vpn':
        if (command === 'toggleVpn') onToggleVpn?.();
        else if (command === 'changeVpnTier' && typeof args[0] === 'string')
          onChangeVpnTier?.(args[0] as VortexVpnTier);
        else if (command === 'changeVpnRegion' && typeof args[0] === 'string')
          onChangeVpnRegion?.(args[0] as VortexVpnRegion);
        break;
      case 'shield':
        if (command === 'toggleSiteAllowlist' && typeof args[0] === 'string') {
          onToggleSiteAllowlist?.(args[0]);
        } else if (command === 'toggleShield') {
          onToggleShield();
        } else if (command === 'updateShieldSettings' && args[0] && typeof args[0] === 'object') {
          onUpdateShieldSettings?.(args[0] as Partial<ShieldProtectionSettings>);
        }
        break;
      case 'plugins':
        if (command === 'openPlugins') {
          setOpenPopover(null);
          onOpenPlugins();
        } else if (command === 'openChromeStore') {
          setOpenPopover(null);
          onOpenChromeStore();
        } else if (command === 'runPlugin' && typeof args[0] === 'string') {
          onRunPlugin(args[0]);
          setOpenPopover(null);
        } else if (command === 'togglePlugin' && typeof args[0] === 'string') {
          onTogglePlugin(args[0]);
        }
        break;
      case 'downloads':
        if (command === 'openAllDownloads') {
          setOpenPopover(null);
          onOpenDownloads();
        } else if (
          command === 'controlDownload' &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'string'
        ) {
          void onControlDownload?.(
            args[0],
            args[1] as 'pause' | 'resume' | 'cancel' | 'remove'
          );
        } else if (command === 'clearCompleted') {
          onClearCompletedDownloads?.();
        } else if (
          command === 'triggerSave' &&
          typeof args[0] === 'string' &&
          typeof args[1] === 'string'
        ) {
          onTriggerSaveDownload?.(args[0], args[1]);
        }
        break;
      case 'menu':
        switch (command) {
          case 'goHome':
            onGoHome();
            setOpenPopover(null);
            break;
          case 'newTab':
            onNewTab();
            setOpenPopover(null);
            break;
          case 'toggleDesktopMode':
            onToggleDesktopMode?.();
            setOpenPopover(null);
            break;
          case 'openDefaultAppsSettings':
            window.BrowserBridge?.openDefaultAppsSettings();
            setOpenPopover(null);
            break;
          case 'toggleSplitView':
            onToggleSplitView?.();
            setOpenPopover(null);
            break;
          case 'sleepIdleTabs':
            onSleepIdleTabs?.();
            setOpenPopover(null);
            break;
          case 'toggleScreenShare':
            if (isScreenSharing) onStopScreenShare?.();
            else onStartScreenShare?.();
            setOpenPopover(null);
            break;
          case 'captureScreenshot':
            onCaptureScreenshot?.();
            setOpenPopover(null);
            break;
          case 'savePage':
            onSavePage?.();
            setOpenPopover(null);
            break;
          case 'copyShareLink':
            onCopyShareLink?.();
            setOpenPopover(null);
            break;
          case 'changeZoom':
            if (typeof args[0] === 'number') onChangeZoom(args[0]);
            break;
          case 'toggleBigScreenMode':
            onToggleBigScreenMode?.();
            break;
          case 'toggleFullscreen':
            onToggleFullscreen();
            setOpenPopover(null);
            break;
          case 'openPlugins':
            onOpenPlugins();
            setOpenPopover(null);
            break;
          case 'openChromeStore':
            onOpenChromeStore();
            setOpenPopover(null);
            break;
          case 'openBookmarks':
            onOpenBookmarks();
            setOpenPopover(null);
            break;
          case 'openHistory':
            onOpenHistory();
            setOpenPopover(null);
            break;
          case 'openDownloads':
            onOpenDownloads();
            setOpenPopover(null);
            break;
          case 'toggleTheme':
            onToggleTheme();
            setOpenPopover(null);
            break;
          case 'openMessages':
            if (onOpenMessages) onOpenMessages();
            else onNavigate('astravex://message');
            setOpenPopover(null);
            break;
          case 'openFlags':
            onOpenFlags();
            setOpenPopover(null);
            break;
          case 'toggleFindBar':
            onToggleFindBar();
            setOpenPopover(null);
            break;
          case 'toggleDevTools':
            onToggleDevTools?.();
            setOpenPopover(null);
            break;
          case 'printPage':
            onPrintPage?.();
            setOpenPopover(null);
            break;
          case 'clearHistory':
            onClearHistory?.();
            setOpenPopover(null);
            break;
          case 'openThemeStore':
            onOpenSettings();
            setTimeout(() => {
              document.getElementById('theme-store-card')?.scrollIntoView({ behavior: 'smooth' });
            }, 150);
            setOpenPopover(null);
            break;
          case 'openSettings':
            onOpenSettings();
            setOpenPopover(null);
            break;
        }
        break;
    }
  };

  const handleHeaderPopoverActionRef = useRef(handleHeaderPopoverAction);
  handleHeaderPopoverActionRef.current = handleHeaderPopoverAction;

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.BrowserBridge : undefined;
    if (!bridge?.onStateChange) return;
    return bridge.onStateChange((ev) => {
      if (ev.type === 'popup-dispatch' && ev.kind && ev.command) {
        const argList = Array.isArray(ev.args) ? ev.args : [];
        handleHeaderPopoverActionRef.current(ev.kind, ev.command, ...argList);
      }
    });
  }, []);

  const omniboxDropdownVisible =
    isOmniboxFocused && (suggestions.length > 0 || liveGoogleSuggestions.length > 0);

  const activeNativePopupKind =
    isNativeWebViewPopup
      ? openPopover && openPopover !== 'network'
        ? openPopover === 'backHistory' && (!activeTab?.history || activeTab.history.length === 0)
          ? null
          : openPopover
        : omniboxDropdownVisible
        ? 'omnibox'
        : null
      : null;

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.BrowserBridge : undefined;
    if (!bridge || detectNativeBridgeRuntime() !== 'webview2') return;
    if (!activeNativePopupKind) {
      if (headerNativePopupOpenRef.current) {
        headerNativePopupOpenRef.current = false;
        bridge.hideNativePopover();
      }
      return;
    }

    let anchorEl: HTMLElement | null = headerRef.current;
    let align: 'left' | 'right' | 'full' = 'right';
    let width = 320;
    let height = 420;
    let noActivate = false;
    let state: unknown = null;

    switch (activeNativePopupKind) {
      case 'tabSearch':
        anchorEl = tabSearchBtnRef.current || headerRef.current;
        align = 'right';
        width = 320;
        height = 420;
        state = tabSearchPopoverState;
        break;
      case 'backHistory':
        anchorEl = backHistoryBtnRef.current || headerRef.current;
        align = 'left';
        width = 320;
        height = 340;
        state = backHistoryPopoverState;
        break;
      case 'omnibox':
        anchorEl = omniboxFormRef.current || headerRef.current;
        align = 'full';
        width = Math.max(280, Math.round(anchorEl?.getBoundingClientRect().width || 420));
        height = 360;
        noActivate = true;
        state = omniboxDropdownState;
        break;
      case 'siteInfo':
        anchorEl = siteInfoBtnRef.current || headerRef.current;
        align = 'left';
        width = 340;
        height = 520;
        state = siteInfoPopoverState;
        break;
      case 'vpn':
        anchorEl = headerRef.current;
        align = 'right';
        width = 320;
        height = 380;
        state = vpnPopoverState;
        break;
      case 'shield':
        anchorEl = shieldBtnRef.current || headerRef.current;
        align = 'right';
        width = 320;
        height = 520;
        state = shieldPopoverState;
        break;
      case 'plugins':
        anchorEl = pluginsBtnRef.current || headerRef.current;
        align = 'right';
        width = 320;
        height = 420;
        state = pluginsPopoverState;
        break;
      case 'downloads':
        anchorEl = downloadsBtnRef.current || headerRef.current;
        align = 'right';
        width = 348;
        height = 440;
        state = downloadsPopoverPayload;
        break;
      case 'menu':
        anchorEl = menuBtnRef.current || headerRef.current;
        align = 'right';
        width = 288;
        height = 560;
        state = menuPopoverState;
        break;
    }

    const rect = anchorEl?.getBoundingClientRect();
    const clampedWidth = Math.min(width, Math.max(240, window.innerWidth - 16));
    const rawX =
      !rect
        ? 16
        : align === 'full' || align === 'left'
        ? rect.left
        : rect.right - clampedWidth;
    const x = Math.max(8, Math.min(window.innerWidth - clampedWidth - 8, Math.round(rawX)));
    const y = Math.max(8, Math.round((rect?.bottom ?? 78) + 6));
    const clampedHeight = Math.min(height, Math.max(180, window.innerHeight - y - 16));

    headerNativePopupOpenRef.current = true;
    bridge.showNativePopover({
      kind: activeNativePopupKind,
      x,
      y,
      width: clampedWidth,
      height: clampedHeight,
      noActivate,
      state,
    });
  }, [
    activeNativePopupKind,
    tabSearchPopoverState,
    backHistoryPopoverState,
    omniboxDropdownState,
    siteInfoPopoverState,
    vpnPopoverState,
    shieldPopoverState,
    pluginsPopoverState,
    downloadsPopoverPayload,
    menuPopoverState,
  ]);

  const hasHeaderOverlay =
    !isNativeWebViewPopup && (openPopover !== null || omniboxDropdownVisible);

  useEffect(() => {
    onOverlayStateChange?.(hasHeaderOverlay);
  }, [hasHeaderOverlay, onOverlayStateChange]);

  useEffect(() => {
    return () => {
      onOverlayStateChange?.(false);
    };
  }, [onOverlayStateChange]);

  return (
    <header
      ref={headerRef}
      className={`vortex-glass-bar vortex-top-chrome relative z-30 flex flex-col w-full max-w-full box-border select-none border-b transition-colors ${
        isDark
          ? 'bg-[#12131a] border-white/10 text-slate-100'
          : 'bg-white border-slate-200/90 text-slate-900'
      }`}
    >
      {/* Row 1: Distinctive Astravex Precision Tab Strip (drag empty space to move native window) */}
      <div
        onMouseDown={(e) => {
          if (e.button !== 0 || e.detail >= 2) return;
          const el = e.target as HTMLElement | null;
          if (!el || el.closest('button, a, input, [data-ax-tab-chip="1"], [data-ax-guide]')) return;
          window.BrowserBridge?.startWindowDrag();
        }}
        onDoubleClick={(e) => {
          const el = e.target as HTMLElement | null;
          if (!el || el.closest('button, a, input, [data-ax-tab-chip="1"], [data-ax-guide]')) return;
          if (isNativeHost) window.BrowserBridge?.maximizeWindow();
          else onToggleFullscreen();
        }}
        className={`vortex-top-tabstrip flex items-end justify-between w-full max-w-full min-w-0 overflow-hidden px-1.5 sm:px-2.5 pt-1.5 sm:pt-2 gap-1 sm:gap-2 ${
          isDark ? '' : 'bg-[#e7edf6]'
        }`}
        dir="ltr"
      >
        <button
          type="button"
          data-ax-guide="btn-home"
          onClick={onGoHome}
          title={t.home}
          className={`vortex-chrome-btn ax-btn-sheen mb-1 p-0.5 rounded-xl border shrink-0 cursor-pointer transition-shadow ${
            isDark
              ? 'border-white/15 bg-white/5 hover:border-indigo-400/60 hover:shadow-[0_0_16px_rgba(99,102,241,0.4)]'
              : 'border-slate-200/90 bg-white hover:border-indigo-300 shadow-2xs hover:shadow-[0_0_14px_rgba(99,102,241,0.22)]'
          }`}
        >
          <img
            src="/assets/aistudio/20261204_150710_ba76f0ce.jpg"
            alt="Astravex"
            className="w-7 h-7 rounded-[10px] object-cover block"
          />
        </button>

        {/* Workspaces Switcher */}
        {onSwitchWorkspace && (
          <div
            dir={dir}
            data-ax-guide="workspaces-bar"
            className={`ax-prismatic-edge hidden md:flex items-center gap-0.5 mb-1 p-0.5 rounded-xl border shrink-0 ${
              isDark ? 'bg-black/35 border-white/12' : 'bg-white/88 border-slate-200/90 shadow-xs'
            }`}
            title={language === 'ar' ? 'مساحات العمل (Workspaces)' : 'Workspaces'}
          >
            {ASTRAVEX_WORKSPACES.map((ws) => {
              const isCurr = activeWorkspace === ws.id;
              const wsCount = tabs.filter((tb) => (tb.workspaceId || 'general') === ws.id).length;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSwitchWorkspace(ws.id)}
                  className={`vortex-chrome-btn flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                    isCurr
                      ? isDark
                        ? 'bg-white/15 text-white'
                        : 'bg-indigo-600 text-white'
                      : isDark
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: ws.accentHex }} />
                  <span>{language === 'ar' ? ws.labelAr : ws.labelEn}</span>
                  {wsCount > 0 && (
                    <span className="opacity-70 font-mono text-[9px]">({wsCount})</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          className="flex items-end gap-1.5 flex-1 min-w-0 overflow-x-auto no-scrollbar pt-1"
          ref={(el) => {
            if (!el) return;
            const prevCount = Number(el.getAttribute('data-ax-tab-count') || '0');
            const prevActive = el.getAttribute('data-ax-last-active');
            if (prevCount === tabs.length && prevActive === activeTabId) return;
            el.setAttribute('data-ax-tab-count', String(tabs.length));
            el.setAttribute('data-ax-last-active', activeTabId);
            if (prevCount > 0 && tabs.length >= prevCount) {
              const chip = el.querySelector(`[data-ax-tab-id="${activeTabId}"]`) as HTMLElement | null;
              if (chip && typeof chip.scrollIntoView === 'function') {
                window.setTimeout(() => {
                  try { chip.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); } catch {}
                }, 40);
              }
            }
          }}
        >
          {(() => {
            const visibleTabs = [...tabs]
              .filter((tab) => !onSwitchWorkspace || (tab.workspaceId || 'general') === activeWorkspace || tab.id === activeTabId)
              .sort((a, b) => (a.isPinned === b.isPinned ? 0 : a.isPinned ? -1 : 1));
            return visibleTabs.map((tab, idx) => {
              const isActive = tab.id === activeTabId;
              const isClosing = closingTabIds?.includes(tab.id) ?? false;
              return (
                <div
                  key={tab.id}
                  data-ax-tab-chip="1"
                  data-ax-tab-id={tab.id}
                  data-ax-pinned={tab.isPinned ? '1' : '0'}
                  onClick={() => {
                    if (!isClosing) onSelectTab(tab.id);
                  }}
                  onDoubleClick={() => {
                    if (!isClosing) onPinTab?.(tab.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onTabContextMenu?.(e, tab, idx, visibleTabs.length);
                  }}
                  title={`${tab.title || 'New Tab'}${tab.hasAudio && !tab.isMuted ? ' · 🔊' : ''}${tab.isSleeping ? ' · ⚡' : ''}`}
                  className={`vortex-tab-chip group relative flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-t-xl text-xs sm:text-[13px] font-semibold cursor-pointer ${
                    isClosing
                      ? 'ax-tab-closing flex-none min-w-0 max-w-0'
                      : tab.isPinned
                      ? 'flex-[0.55_1_0%] basis-0 min-w-[40px] sm:min-w-[48px] max-w-[130px]'
                      : 'flex-1 basis-0 min-w-[44px] sm:min-w-[56px] max-w-[260px]'
                  } h-[36px] sm:h-[42px] ${
                    isActive
                      ? isDark
                        ? 'vortex-active-tab bg-[#1f2230] text-white border-t border-x border-white/18 shadow-[0_-4px_16px_rgba(0,0,0,0.5)]'
                        : 'vortex-active-tab bg-white text-slate-900 border-t border-x border-slate-300/70 shadow-[0_-3px_12px_rgba(15,23,42,0.08)]'
                      : isDark
                      ? 'vortex-inactive-tab bg-white/[0.03] text-slate-300/80 hover:bg-white/10 hover:text-white border-t border-x border-transparent'
                      : 'vortex-inactive-tab bg-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 border-t border-x border-transparent'
                  }`}
                >
                  {isActive && (
                    <span
                      className={`vortex-active-tab-line absolute top-0 left-2 right-2 h-[2.5px] rounded-b-sm bg-gradient-to-r ${themeCfg.accentGradient}`}
                    />
                  )}

                  {tab.groupColor && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tab.groupColor }}
                    />
                  )}

                  {tab.isPinned && (
                    <Pin className="w-3 h-3 text-sky-500 shrink-0" />
                  )}

                  {tab.isSleeping && !(tab.hasAudio && !tab.isMuted) ? (
                    <span
                      className={`inline-flex items-center justify-center w-4 h-4 rounded shrink-0 ${
                        isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
                      }`}
                      title={language === 'ar' ? 'تبويب سريع الاستيقاظ ⚡' : 'Instant-wake sleeping tab ⚡'}
                    >
                      <Snowflake className="w-3 h-3" />
                    </span>
                  ) : tab.isLoading ? (
                    <RotateCw className="w-3.5 h-3.5 text-indigo-500 animate-spin shrink-0" />
                  ) : tab.favicon ? (
                    <PcSmartImage
                      src={tab.favicon}
                      alt=""
                      className="w-4 h-4 rounded-sm shrink-0 object-contain"
                      fallback={<Globe className="w-4 h-4 text-sky-500 shrink-0" />}
                    />
                  ) : (
                    <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMuteTab?.(tab.id);
                    }}
                    title={
                      tab.isMuted
                        ? language === 'ar'
                          ? 'إلغاء كتم صوت التبويب'
                          : 'Unmute tab'
                        : language === 'ar'
                        ? 'كتم صوت التبويب'
                        : 'Mute tab'
                    }
                    data-audio={tab.hasAudio || tab.isMuted ? '1' : '0'}
                    className={`ax-tab-mute p-0.5 rounded shrink-0 transition-opacity cursor-pointer ${
                      tab.isMuted
                        ? 'bg-rose-500/15 text-rose-500 opacity-100'
                        : tab.hasAudio
                        ? 'bg-sky-500/15 text-sky-500 opacity-100 hover:bg-sky-500/25'
                        : isActive
                        ? 'opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
                        : 'opacity-0 group-hover:opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    {tab.isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <Volume2 className={`w-3.5 h-3.5 ${tab.hasAudio ? 'text-sky-500' : isDark ? 'text-slate-300' : 'text-slate-500'}`} />
                    )}
                  </button>

                  <span className="ax-tab-title truncate flex-1 min-w-0 text-left" dir="auto">
                    {tab.title || 'New Tab'}
                  </span>

                  {onPinTab && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPinTab(tab.id);
                      }}
                      data-pinned={tab.isPinned ? '1' : '0'}
                      className={`ax-tab-pin p-0.5 rounded-full transition-opacity shrink-0 cursor-pointer ${
                        tab.isPinned
                          ? 'opacity-75 hover:opacity-100 text-sky-500'
                          : 'opacity-0 group-hover:opacity-70 hover:opacity-100'
                      } ${isDark ? 'hover:bg-white/10' : 'hover:bg-black/10'}`}
                      title={
                        tab.isPinned
                          ? language === 'ar'
                            ? 'إلغاء تثبيت التبويب'
                            : 'Unpin tab'
                          : language === 'ar'
                          ? 'تثبيت التبويب'
                          : 'Pin tab'
                      }
                    >
                      {tab.isPinned ? <PinOff className="w-2.5 h-2.5" /> : <Pin className="w-2.5 h-2.5" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    className={`ax-tab-close p-1 rounded-full transition-all shrink-0 cursor-pointer ${
                      isActive ? 'opacity-80 hover:opacity-100' : 'opacity-55 group-hover:opacity-100'
                    } ${isDark ? 'hover:bg-rose-500/25 hover:text-rose-300' : 'hover:bg-rose-100 hover:text-rose-600 text-slate-500'}`}
                    title={language === 'ar' ? 'إغلاق التبويب' : 'Close tab'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            });
          })()}

          <button
            data-ax-guide="btn-new-tab"
            onClick={onNewTab}
            title={t.newTab}
            className={`vortex-chrome-btn p-1.5 mb-1 rounded-lg shrink-0 cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-white/80 text-slate-700 hover:text-slate-900'
            }`}
          >
            <Plus className="w-4 h-4" />
          </button>

          {onSaveAndNewTab && (
            <button
              type="button"
              data-ax-guide="btn-save-tab"
              onClick={onSaveAndNewTab}
              title={
                language === 'ar'
                  ? 'حفظ التبويب الحالي مع كل شيء فيه وفتح تبويب جديد جاهز'
                  : 'Save current tab & open a ready new tab'
              }
              className={`vortex-chrome-btn flex items-center gap-1 px-1.5 sm:px-2.5 py-1 mb-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                  : 'bg-emerald-50/90 text-emerald-700 border-emerald-200/90 hover:bg-emerald-100/80'
              }`}
            >
              <BookmarkPlus className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              <span className="hidden sm:inline">{language === 'ar' ? 'حفظ' : 'Save'}</span>
            </button>
          )}
          {onCloseAllTabs && (tabs.length > 1 || (tabs[0] && tabs[0].mode !== 'home')) && (
            <button
              type="button"
              onClick={onCloseAllTabs}
              title={
                language === 'ar'
                  ? `حذف وإغلاق كل التبويبات (${tabs.length}) بضغطة واحدة`
                  : `Close all tabs (${tabs.length})`
              }
              className={`vortex-chrome-btn flex items-center gap-1 px-2 py-1 mb-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {language === 'ar' ? `حذف الكل (${tabs.length})` : `Close All (${tabs.length})`}
              </span>
            </button>
          )}
        </div>

        {/* Right Tab Search Dropdown & Window Controls */}
        <div className="flex items-center gap-1 pb-1 shrink-0 relative">
          <button
            ref={tabSearchBtnRef}
            onClick={() => toggleHeaderPopover('tabSearch')}
            className={`vortex-chrome-btn relative flex items-center gap-1 p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-white/80 text-slate-700 hover:text-slate-900'
            }`}
            title={language === 'ar' ? 'مدير التبويبات والبحث والاستعادة' : 'Tab manager, search & recovery'}
          >
            {tabs.length > 1 && (
              <span
                className={`px-1 min-w-[16px] h-[16px] rounded text-[10px] font-bold font-mono tabular-nums flex items-center justify-center ${
                  isDark ? 'bg-indigo-500/25 text-indigo-300' : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                {tabs.length > 99 ? '99+' : tabs.length}
              </span>
            )}
            <ChevronDown className="w-4 h-4" />
          </button>

          <div className="ax-win-cluster hidden sm:flex items-center gap-0.5 pl-1 ml-0.5">
            <button
              type="button"
              onClick={() => {
                if (onWindowAction) onWindowAction('minimize');
                else window.BrowserBridge?.minimizeWindow();
              }}
              className={`ax-win-btn ax-win-btn-min cursor-pointer ${
                isDark
                  ? 'text-slate-300 hover:bg-white/12 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-200/85 hover:text-slate-900'
              }`}
              title={language === 'ar' ? 'تصغير النافذة' : 'Minimize Window'}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (onWindowAction) onWindowAction('maximize');
                else if (isNativeHost) window.BrowserBridge?.maximizeWindow();
                else onToggleFullscreen();
              }}
              className={`ax-win-btn ax-win-btn-max cursor-pointer ${
                isDark
                  ? 'text-slate-300 hover:bg-sky-500/18 hover:text-sky-300'
                  : 'text-slate-600 hover:bg-indigo-500/12 hover:text-indigo-700'
              }`}
              title={
                isWindowMaximized || isFullscreen
                  ? language === 'ar'
                    ? 'استعادة حجم النافذة'
                    : 'Restore Window Size'
                  : language === 'ar'
                  ? 'تكبير / ملء الشاشة'
                  : 'Maximize / Fullscreen'
              }
            >
              {isWindowMaximized || isFullscreen ? (
                <Copy className="w-3.5 h-3.5 -scale-x-100" />
              ) : (
                <Square className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (onWindowAction) onWindowAction('close');
                else window.BrowserBridge?.closeWindow();
              }}
              className={`ax-win-btn ax-win-btn-close cursor-pointer ${
                isDark
                  ? 'text-slate-300 hover:bg-rose-600 hover:text-white hover:shadow-[0_0_14px_rgba(225,29,72,0.55)]'
                  : 'text-slate-600 hover:bg-rose-600 hover:text-white hover:shadow-[0_0_12px_rgba(225,29,72,0.35)]'
              }`}
              title={language === 'ar' ? 'إغلاق التطبيق' : 'Close Astravex'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isNativeWebViewPopup && openPopover === 'tabSearch' && (
            <TabSearchPopoverPanel
              state={tabSearchPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('tabSearch', cmd, ...args)}
              onClose={() => setOpenPopover(null)}
            />
          )}
        </div>
      </div>

      {/* Row 2: Crisp Navigation, Architectural Omnibox & Essential Actions */}
      <div
        dir="ltr"
        className={`vortex-top-toolbar relative flex flex-wrap md:flex-nowrap items-center w-full max-w-full box-border gap-1 sm:gap-1.5 md:gap-2.5 px-2 md:px-3.5 py-1.5 md:py-2 border-b transition-colors duration-200 ${
          isDark
            ? 'bg-[#1c1f2e]/96 border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
            : 'bg-white/96 border-slate-200/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]'
        }`}
      >
        <div className="flex items-center gap-0 sm:gap-0.5 shrink-0">
          <div className="relative flex items-center">
            <button
              data-ax-guide="btn-back"
              onClick={onGoBack}
              disabled={!activeTab?.canGoBack}
              className={`vortex-chrome-btn p-1.5 rounded-lg sm:rounded-r-none sm:rounded-l-lg disabled:opacity-30 cursor-pointer ${
                isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
              }`}
              title={t.back}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              ref={backHistoryBtnRef}
              type="button"
              onClick={() => toggleHeaderPopover('backHistory')}
              disabled={!activeTab?.history || activeTab.history.length <= 1}
              className={`vortex-chrome-btn hidden sm:flex px-1.5 py-2 rounded-r-lg disabled:opacity-20 cursor-pointer text-[10px] items-center justify-center ${
                openPopover === 'backHistory'
                  ? isDark ? 'bg-indigo-600/30 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                  : isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
              }`}
              title={isAr ? 'سجل تصفح هذه التبويب (اختر أي صفحة للرجوع إليها مباشرة)' : 'Tab history stack (jump directly to any page)'}
            >
              ▼
            </button>

            {!isNativeWebViewPopup && openPopover === 'backHistory' && activeTab?.history && (
              <BackHistoryPopoverPanel
                state={backHistoryPopoverState}
                onAction={(cmd, ...args) => handleHeaderPopoverAction('backHistory', cmd, ...args)}
                onClose={() => setOpenPopover(null)}
              />
            )}
          </div>
          <button
            data-ax-guide="btn-forward"
            onClick={onGoForward}
            disabled={!activeTab?.canGoForward}
            className={`vortex-chrome-btn p-1 sm:p-1.5 rounded-lg disabled:opacity-30 cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
            }`}
            title={t.forward}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            data-ax-guide="btn-reload"
            onClick={(e) => onReload(Boolean(e?.shiftKey))}
            className={`vortex-chrome-btn relative p-1 sm:p-1.5 rounded-lg cursor-pointer ${
              autoRefreshSec > 0
                ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                : isDark
                ? 'hover:bg-white/10 text-slate-200'
                : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
            }`}
            title={
              autoRefreshSec > 0
                ? language === 'ar'
                  ? `تحديث تلقائي كل ${autoRefreshSec}ث (اضغط للتحديث الفوري)`
                  : `Auto-refresh every ${autoRefreshSec}s (click to reload now)`
                : t.reload
            }
          >
            <RotateCw
              className={`w-4 h-4 ${activeTab?.isLoading ? 'animate-spin text-indigo-500' : ''}`}
            />
            {autoRefreshSec > 0 && (
              <span className="vortex-rocket-pulse absolute -bottom-1 -right-1 px-1 rounded bg-emerald-600 text-[8px] font-black text-white leading-tight tabular-nums">
                {autoRefreshSec}s
              </span>
            )}
          </button>
          <button
            onClick={onGoHome}
            className={`vortex-chrome-btn hidden sm:flex p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
            }`}
            title={t.home}
          >
            <Home className="w-4 h-4" />
          </button>
          <button
            data-ax-guide="btn-bookmarks-bar"
            onClick={onToggleBookmarksBar}
            className={`vortex-chrome-btn hidden lg:flex p-1.5 rounded-lg cursor-pointer ${
              showBookmarksBar
                ? isDark
                  ? 'text-sky-400 bg-sky-500/15'
                  : 'text-indigo-600 bg-indigo-50'
                : isDark
                ? 'hover:bg-white/10 text-slate-400'
                : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
            title={t.bookmarks}
          >
            <BookmarkIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Crisp Spacious & Resizable Astravex Omnibox */}
        <form
          ref={omniboxFormRef}
          onSubmit={handleUrlSubmit}
          className={`relative order-last md:order-none w-full basis-full md:w-auto md:basis-auto ${
            omniboxSize === 'compact'
              ? 'flex-1 min-w-0 md:min-w-[170px] md:max-w-[400px]'
              : omniboxSize === 'comfortable'
              ? 'flex-1 min-w-0 md:min-w-[230px]'
              : 'md:flex-[2.2_1_0%] min-w-0 md:min-w-[260px] lg:min-w-[340px]'
          }`}
        >
          <div
            className={`ax-prismatic-edge vortex-omnibox-glow vortex-top-omnibox flex items-center rounded-2xl px-3 border shadow-xs transition-all duration-150 ${
              omniboxSize === 'compact' ? 'h-9' : omniboxSize === 'wide' ? 'h-[42px]' : 'h-10'
            } ${
              isOmniboxFocused
                ? isDark
                  ? 'bg-[#11131d] border-sky-400 shadow-[0_0_0_3px_rgba(56,189,248,0.18)]'
                  : 'bg-white border-indigo-500 shadow-[0_0_0_3px_rgba(99,102,241,0.16)]'
                : isDark
                ? 'bg-[#131622]/90 border-white/14 hover:border-white/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'bg-[#eef2f8] border-slate-300/80 hover:bg-[#e7edf6] hover:border-slate-400/70 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]'
            }`}
          >
            <button
              ref={siteInfoBtnRef}
              type="button"
              data-ax-guide="btn-site-info"
              onClick={() => toggleHeaderPopover('siteInfo')}
              className={`vortex-chrome-btn p-1 rounded-md mr-1 shrink-0 cursor-pointer ${
                isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-200/75 text-slate-600 hover:text-slate-900'
              }`}
              title={language === 'ar' ? 'معلومات الصفحة والأمان وحجم شريط البحث' : 'Site info, security & omnibox size'}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <input
              ref={omniboxInputRef}
              data-ax-guide="omnibox-input"
              type="text"
              value={urlInput}
              onFocus={(e) => {
                setIsOmniboxFocused(true);
                const el = e.currentTarget;
                requestAnimationFrame(() => {
                  try { el.select(); } catch {}
                });
              }}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={handleOmniboxKeyDown}
              onPaste={handleOmniboxPaste}
              placeholder={t.omniboxPlaceholder}
              dir="auto"
              className={`flex-1 bg-transparent px-1.5 py-0.5 text-xs sm:text-[13px] font-medium outline-none min-w-0 ${
                isDark ? 'text-slate-100 placeholder:text-slate-400' : 'text-slate-900 placeholder:text-slate-500'
              }`}
            />

            <div className="flex items-center gap-0.5 shrink-0">
              {canCopyCleanUrl && (
                <button
                  type="button"
                  onClick={handleCopyCleanUrl}
                  className={`p-1 rounded-md transition-colors cursor-pointer ${
                    copiedCleanUrl
                      ? 'text-emerald-400 bg-emerald-500/15'
                      : isDark
                      ? 'hover:bg-white/10 text-slate-400 hover:text-slate-200'
                      : 'hover:bg-slate-200 text-slate-600'
                  }`}
                  title={
                    copiedCleanUrl
                      ? language === 'ar'
                        ? 'تم نسخ الرابط النظيف ✓'
                        : 'Clean URL copied ✓'
                      : language === 'ar'
                      ? 'نسخ رابط نظيف بدون تتبّع (إزالة utm/fbclid)'
                      : 'Copy clean URL without tracking params'
                  }
                >
                  {copiedCleanUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}

              {onOpenReaderMode && activeTab?.mode === 'web' && (
                <button
                  type="button"
                  data-ax-guide="btn-reader-mode"
                  onClick={onOpenReaderMode}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-emerald-500/20 text-emerald-400' : 'hover:bg-emerald-100 text-emerald-700'
                  }`}
                  title={language === 'ar' ? 'وضع القراءة المريح (Reader Mode)' : 'Reader Mode'}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">{language === 'ar' ? 'قراءة' : 'Reader'}</span>
                </button>
              )}

              <button
                type="button"
                data-ax-guide="btn-find-page"
                onClick={onToggleFindBar}
                className={`hidden sm:inline-flex p-1 rounded-md transition-colors ${
                  isDark ? 'hover:bg-white/10 text-slate-400 hover:text-slate-200' : 'hover:bg-slate-200 text-slate-600'
                }`}
                title="Ctrl+F"
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-ax-guide="btn-zoom"
                onClick={() => onChangeZoom(zoomLevel >= 120 ? -20 : 10)}
                className={`hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums transition-colors ${
                  zoomLevel !== 100
                    ? 'bg-sky-500/20 text-sky-400'
                    : isDark
                    ? 'hover:bg-white/10 text-slate-400'
                    : 'hover:bg-slate-200 text-slate-600'
                }`}
                title={t.zoomLabel}
              >
                <ZoomIn className="w-3 h-3" />
                {zoomLevel !== 100 && <span>{zoomLevel}%</span>}
              </button>

              <button
                type="button"
                data-ax-guide="btn-bookmark-star"
                onClick={onToggleBookmarkCurrent}
                className={`p-1 rounded-md transition-colors ${
                  isCurrentBookmarked
                    ? 'text-amber-400'
                    : isDark
                    ? 'hover:bg-white/10 text-slate-400 hover:text-amber-300'
                    : 'hover:bg-slate-200 text-slate-600'
                }`}
                title={t.bookmarks}
              >
                <Star className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-amber-400' : ''}`} />
              </button>

              <button
                type="button"
                data-ax-guide="btn-voice-search"
                onClick={onVoiceSearch}
                className={`p-1 rounded-md transition-colors ${
                  isDark ? 'hover:bg-white/10 text-sky-400' : 'hover:bg-slate-200 text-sky-600'
                }`}
                title="Voice Search"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!isNativeWebViewPopup && omniboxDropdownVisible && (
            <OmniboxDropdownPanel
              state={omniboxDropdownState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('omnibox', cmd, ...args)}
              onHoverIndex={(idx) => setOmniboxActiveIdx(idx)}
            />
          )}

          {!isNativeWebViewPopup && openPopover === 'siteInfo' && (
            <SiteInfoPopoverPanel
              state={siteInfoPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('siteInfo', cmd, ...args)}
              onClose={() => setOpenPopover(null)}
            />
          )}
        </form>

        {/* Clean Essential Right Toolbar Strip (responsive labels so the Search Bar stays wide) */}
        <div className="flex items-center gap-0.5 sm:gap-1 ms-auto md:ms-0 shrink-0 relative">
          <button
            ref={shieldBtnRef}
            type="button"
            data-ax-guide="btn-shield"
            onClick={() => toggleHeaderPopover('shield')}
            className={`vortex-chrome-btn relative p-1 sm:p-1.5 rounded-lg cursor-pointer ${
              shieldEnabled
                ? isDark
                  ? 'text-orange-400 hover:bg-white/10'
                  : 'text-orange-600 hover:bg-slate-100'
                : isDark
                ? 'text-slate-500 hover:bg-white/10'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            title={language === 'ar' ? 'درع الحماية وحظر المتتبعات' : 'Privacy Shield & AdBlock'}
          >
            <Shield className="w-4 h-4" />
            {shieldEnabled && blockedCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {blockedCount}
              </span>
            )}
          </button>

          {/* Ctrl+K shortcut remains active via keyboard; removed redundant toolbar button for cleaner bar */}

          {onTogglePowerTools && (
            <button
              type="button"
              data-ax-guide="btn-power-tools"
              onClick={onTogglePowerTools}
              className={`vortex-chrome-btn hidden sm:flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                powerToolsOpen
                  ? 'bg-amber-600 text-white border-amber-500'
                  : isDark
                  ? 'bg-amber-500/12 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                  : 'bg-amber-50/75 text-amber-800 border-amber-200/80 hover:bg-amber-100/80'
              }`}
              title={language === 'ar' ? 'أدوات Astravex الخارقة ومحرك الصاروخ' : 'Astravex Power Tools & Rocket Speed'}
            >
              <Zap className={`w-3.5 h-3.5 ${powerToolsOpen ? 'text-white' : 'text-amber-500'}`} />
              <span className={omniboxSize === 'wide' ? 'hidden 2xl:inline' : 'hidden xl:inline'}>
                {language === 'ar' ? 'الأدوات' : 'Tools'}
              </span>
            </button>
          )}

          {onTogglePerfMonitor && (
            <button
              type="button"
              data-ax-guide="btn-webcore-perf"
              onClick={onTogglePerfMonitor}
              className={`vortex-chrome-btn hidden md:flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                perfMonitorOpen
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : isDark
                  ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                  : 'bg-emerald-50/85 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100/80'
              }`}
              title={language === 'ar' ? 'مراقب أداء محرك WebCore الحي (الذاكرة، DOM، GPU)' : 'WebCore Engine Live Performance Monitor'}
            >
              <Activity className={`w-3.5 h-3.5 ${perfMonitorOpen ? 'text-white' : 'text-emerald-500'}`} />
              <span className={omniboxSize === 'wide' ? 'hidden 2xl:inline' : 'hidden xl:inline'}>
                {language === 'ar' ? 'الأداء' : 'WebCore'}
              </span>
            </button>
          )}

          {onToggleAssistant && (
            <button
              type="button"
              data-ax-guide="btn-assistant"
              onClick={onToggleAssistant}
              className={`vortex-chrome-btn ax-btn-sheen hidden sm:flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-shadow ${
                assistantOpen
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-[0_0_16px_rgba(99,102,241,0.5)]'
                  : isDark
                  ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35 hover:bg-indigo-500/25 hover:shadow-[0_0_14px_rgba(99,102,241,0.28)]'
                  : 'bg-indigo-50/85 text-indigo-700 border-indigo-200/90 hover:bg-indigo-100/80'
              }`}
              title={language === 'ar' ? 'مساعد Astravex الذكي (AI)' : 'Astravex AI Assistant'}
            >
              <Sparkles className={`ax-sparkle-tilt w-3.5 h-3.5 ${assistantOpen ? 'text-white' : 'text-indigo-500'}`} />
              <span className={omniboxSize === 'wide' ? 'hidden xl:inline' : 'hidden lg:inline'}>
                {language === 'ar' ? 'AI' : 'AI'}
              </span>
            </button>
          )}

          {/* Simulated VPN toolbar toggle removed because it does not tunnel OS network traffic */}

          {pinnedPlugins
            .filter((p) => p.id !== 'ad-shield')
            .slice(0, 2)
            .map((plugin) => (
              <button
                key={plugin.id}
                onClick={() => onRunPlugin(plugin.id)}
                className={`vortex-chrome-btn ${omniboxSize === 'wide' ? 'hidden 2xl:flex' : 'hidden xl:flex'} p-1.5 rounded-lg cursor-pointer ${
                  isDark ? 'hover:bg-white/10 text-slate-300 hover:text-sky-300' : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
                title={language === 'ar' ? plugin.name : plugin.nameEn || plugin.name}
              >
                {renderPluginIcon(plugin.iconName, 'w-4 h-4')}
              </button>
            ))}

          <button
            ref={pluginsBtnRef}
            type="button"
            data-ax-guide="btn-plugins"
            onClick={() => toggleHeaderPopover('plugins')}
            className={`vortex-chrome-btn p-1 sm:p-1.5 rounded-lg cursor-pointer ${
              openPopover === 'plugins'
                ? 'bg-indigo-50 text-indigo-600'
                : isDark
                ? 'hover:bg-white/10 text-slate-300'
                : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
            title={t.plugins}
          >
            <Puzzle className="w-4 h-4" />
          </button>

          <button
            ref={downloadsBtnRef}
            type="button"
            data-ax-guide="btn-downloads"
            data-downloads-anchor="true"
            onClick={() => toggleHeaderPopover('downloads')}
            className={`vortex-chrome-btn relative hidden sm:flex p-1.5 rounded-lg cursor-pointer overflow-hidden ${
              openPopover === 'downloads'
                ? isDark
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'bg-sky-50 text-sky-700'
                : activeDownloadCount > 0
                ? isDark
                  ? 'text-sky-400 hover:bg-white/10'
                  : 'text-sky-600 hover:bg-slate-100'
                : isDark
                ? 'hover:bg-white/10 text-slate-300'
                : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
            title={t.downloads}
          >
            <Download className="w-4 h-4" />
            {activeDownloadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-sky-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {activeDownloadCount}
              </span>
            )}
            {aggregateDownloadProgress !== null && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-sky-500/25 overflow-hidden">
                {aggregateDownloadProgress < 0 ? (
                  <span className="block h-full w-1/2 browser-loading-bar" />
                ) : (
                  <span
                    className="block h-full bg-sky-500 transition-all duration-200"
                    style={{ width: `${aggregateDownloadProgress}%` }}
                  />
                )}
              </span>
            )}
          </button>

          <PWAInstallButton
            language={language}
            isDark={isDark}
            isInstalled={isInstalledPwa}
            isInstallable={pwaInstallable}
            isIOS={isIOS}
            isNativeHost={isNativeHost}
            siteInstallSupport={siteInstallSupport}
            onInstall={() => {
              if (onInstallPwa) onInstallPwa();
            }}
            onDownloadInstaller={
              activeTab?.mode === 'web' && /^https?:\/\//i.test(activeTab.url || '')
                ? onDownloadDesktopPackage
                : undefined
            }
            compact
          />

          {!isNativeHost && (() => {
            const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
            const isMobile = /android|iphone|ipad|ipod/i.test(ua);
            if (isMobile) {
              return (
                <button
                  type="button"
                  onClick={() => setShowMobileInstallModal(true)}
                  title={
                    language === 'ar'
                      ? 'تشغيل كتطبيق على الجوال أو نسخ الأمر (بدون ZIP)'
                      : 'Run as mobile app or copy command (No ZIP)'
                  }
                  className="vortex-chrome-btn flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{language === 'ar' ? 'تثبيت كتطبيق' : 'Run App'}</span>
                </button>
              );
            }
            const dl = /mac os x/i.test(ua)
              ? { href: '/api/macos-package', file: 'Astravex-macOS-App.zip', labelAr: 'تحميل Mac', labelEn: 'Download Mac' }
              : /linux/i.test(ua)
              ? { href: '/api/linux-setup-sh', file: 'Astravex-Setup.sh', labelAr: 'تحميل .sh', labelEn: 'Download .sh' }
              : { href: '/api/windows-setup-bat-v17', file: 'Astravex-Setup-v17.bat', labelAr: 'تحميل .bat', labelEn: 'Download .bat' };
            return (
              <a
                href={dl.href}
                download={dl.file}
                target="_self"
                title={
                  language === 'ar'
                    ? `تحميل ملف التثبيت المباشر (${dl.file})`
                    : `Direct download (${dl.file})`
                }
                className="vortex-chrome-btn flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{language === 'ar' ? dl.labelAr : dl.labelEn}</span>
              </a>
            );
          })()}

          <button
            type="button"
            data-ax-guide="btn-theme-toggle"
            onClick={onToggleTheme}
            className={`vortex-chrome-btn hidden sm:flex p-1 sm:p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-amber-300' : 'hover:bg-slate-100 text-slate-700 hover:text-indigo-600'
            }`}
            title={isDark ? t.lightMode : t.darkMode}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {!isNativeHost && (user || vaultProfile ? (
            <div className={`hidden sm:flex items-center gap-1 pl-1 border-l shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <button
                type="button"
                data-ax-guide="btn-account-login"
                onClick={onLogin}
                className={`vortex-chrome-btn flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  isDark
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'
                    : 'bg-emerald-50/85 hover:bg-emerald-100/80 text-emerald-800 border border-emerald-200/90'
                }`}
                title={`${vaultProfile?.email || user?.email || ''} — ${
                  language === 'ar'
                    ? 'افتح astravex.login.com للتبديل أو الإدارة'
                    : 'Open astravex.login.com to switch or manage'
                }`}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[9px] font-black">
                    {(vaultProfile?.displayName || user?.displayName || vaultProfile?.email || user?.email || 'A')[0]?.toUpperCase()}
                  </span>
                )}
                <span className={`${omniboxSize === 'wide' ? 'hidden 2xl:inline' : 'hidden xl:inline'} max-w-[85px] truncate`}>
                  {vaultProfile?.displayName || user?.displayName || (language === 'ar' ? 'حسابي' : 'Account')}
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="vortex-chrome-btn p-1 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                title={language === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-ax-guide="btn-account-login"
              onClick={onLogin}
              className={`vortex-chrome-btn hidden sm:flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                isDark
                  ? 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-400/40 text-indigo-200'
                  : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white'
              }`}
              title={
                language === 'ar'
                  ? 'تسجيل الدخول عبر بوابة الحساب'
                  : 'Sign in via account portal'
              }
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className={omniboxSize === 'wide' ? 'hidden xl:inline' : 'hidden sm:inline'}>
                {language === 'ar' ? 'تسجيل دخول' : 'Sign In'}
              </span>
            </button>
          ))}

          <button
            ref={menuBtnRef}
            data-ax-guide="btn-main-menu"
            onClick={() => toggleHeaderPopover('menu')}
            className={`vortex-chrome-btn p-1 sm:p-1.5 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
            }`}
            title={language === 'ar' ? 'قائمة المتصفح' : 'Browser Menu'}
          >
            <Menu className="w-4 h-4" />
          </button>

          {!isNativeWebViewPopup && openPopover === 'vpn' && (
            <VpnPopoverPanel
              state={vpnPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('vpn', cmd, ...args)}
            />
          )}

          {!isNativeWebViewPopup && openPopover === 'shield' && (
            <ShieldPopoverPanel
              state={shieldPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('shield', cmd, ...args)}
            />
          )}

          {!isNativeWebViewPopup && openPopover === 'plugins' && (
            <PluginsPopoverPanel
              state={pluginsPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('plugins', cmd, ...args)}
              onClose={() => setOpenPopover(null)}
            />
          )}

          {!isNativeWebViewPopup && openPopover === 'downloads' && (
            <DownloadsPopover
              downloads={downloads}
              isDark={isDark}
              language={language}
              isNativeHost={isNativeHost}
              onClose={() => setOpenPopover(null)}
              onOpenAllDownloads={onOpenDownloads}
              onControlDownload={(id, action) => {
                if (onControlDownload) return onControlDownload(id, action);
              }}
              onClearCompleted={onClearCompletedDownloads}
              onTriggerSave={onTriggerSaveDownload}
            />
          )}

          {!isNativeWebViewPopup && openPopover === 'menu' && (
            <MenuPopoverPanel
              state={menuPopoverState}
              onAction={(cmd, ...args) => handleHeaderPopoverAction('menu', cmd, ...args)}
              onClose={() => setOpenPopover(null)}
            />
          )}
        </div>

        {activeTab?.isLoading && (
          <div className="absolute bottom-0 left-0 right-0 h-[2.5px] overflow-hidden">
            <div className="h-full w-1/2 browser-loading-bar" />
          </div>
        )}
      </div>

      {/* Row 3: Pure Bookmarks Bar */}
      {showBookmarksBar && (
        <div
          dir={dir}
          className={`vortex-top-bookmarks flex items-center gap-1.5 px-3 py-1 text-[11px] overflow-x-auto no-scrollbar border-t ${
            isDark ? 'bg-[#171923] border-white/8 text-slate-300' : 'bg-[#f8fafc] border-slate-200/80 text-slate-700'
          }`}
        >
          <button
            onClick={onGoHome}
            className={`vortex-chrome-btn flex items-center gap-1 px-2 py-1 rounded-md font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab?.mode === 'home'
                ? isDark
                  ? 'bg-white/10 text-white'
                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                : isDark
                ? 'hover:bg-white/8'
                : 'hover:bg-slate-200/60 text-slate-700'
            }`}
          >
            <Home className="w-3 h-3 text-indigo-500" />
            <span>{t.home}</span>
          </button>

          <div className={`h-3.5 w-[1px] mx-0.5 shrink-0 ${isDark ? 'bg-white/12' : 'bg-slate-300/80'}`} />

          {bookmarks.slice(0, 10).map((bm) => {
            const bmFavicon = bm.favicon || getFaviconForUrl(bm.url);
            return (
              <button
                key={bm.id}
                onMouseEnter={() => preconnectAndPrewarmUrl(bm.url)}
                onClick={() => onNavigate(bm.url, bm.title, bmFavicon)}
                className={`vortex-chrome-btn flex items-center gap-1.5 px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab?.url === bm.url
                    ? isDark
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-white text-slate-900 font-semibold border border-slate-200/90 shadow-2xs'
                    : isDark
                    ? 'hover:bg-white/8'
                    : 'hover:bg-slate-200/60 text-slate-700'
                }`}
              >
                {bmFavicon && (
                  <PcSmartImage
                    src={bmFavicon}
                    alt=""
                    className="w-3.5 h-3.5 rounded-xs object-contain"
                    hideOnFail
                  />
                )}
                <span className="font-medium max-w-[120px] truncate">{bm.title}</span>
              </button>
            );
          })}

          <div className={`h-3.5 w-[1px] mx-0.5 shrink-0 ${isDark ? 'bg-white/12' : 'bg-slate-300'}`} />

          <button
            onClick={onOpenPlugins}
            className={`flex items-center gap-1 px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab?.mode === 'plugins'
                ? 'bg-sky-500/15 text-sky-400'
                : isDark
                ? 'hover:bg-white/8 text-slate-300'
                : 'hover:bg-slate-200/60 text-slate-700'
            }`}
          >
            <Puzzle className="w-3 h-3 text-sky-400" />
            <span>{t.plugins}</span>
          </button>

          <button
            onClick={onOpenSettings}
            className={`flex items-center gap-1 px-2 py-1 rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab?.mode === 'settings'
                ? 'bg-indigo-500/15 text-indigo-400'
                : isDark
                ? 'hover:bg-white/8 text-slate-300'
                : 'hover:bg-slate-200/60 text-slate-700'
            }`}
          >
            <Palette className="w-3 h-3 text-indigo-400" />
            <span>{t.settings}</span>
          </button>
        </div>
      )}
      <MobileAppInstallModal
        open={showMobileInstallModal}
        onClose={() => setShowMobileInstallModal(false)}
        language={language}
        isDark={isDark}
      />
    </header>
  );
};

export const BrowserHeader = React.memo(BrowserHeaderBase);
