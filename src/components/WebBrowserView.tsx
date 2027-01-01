import React, {
  Suspense,
  useState,
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
  useMemo,
} from 'react';
import {
  Copy,
  Film,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Loader2,
  MessageSquare,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getLocalFileDisplayName, isLocalFileLink } from '../lib/urlUtils';
import { getFriendlySiteName } from '../data/pluginsAndSites';
import { getLanguageDir, getTranslations } from '../lib/i18n';
import {
  getCachedDirectEmbed,
  getDirectCacheKey,
  setClientDirectEmbedCache,
} from '../lib/directEmbedPrewarm';
import {
  deleteOfflineWebpage,
  getOfflineWebpage,
  listOfflineWebpages,
  OfflinePageRecord,
} from '../lib/offlineStore';
import { detectNativeBridgeRuntime } from '../lib/browserBridge';
import {
  AstravexErrorKind,
  AstravexErrorScreen,
  mapErrorCodeToKind,
} from './AstravexErrorScreen';

import {
  AppLanguage,
  AstravexEngineConfig,
  DEFAULT_ASTRAVEX_ENGINE_CONFIG,
  DevToolsConsoleEntry,
  DevToolsNetworkEntry,
  DownloadItem,
  HardwareDiagnosticInfo,
  PermissionPolicy,
  ShieldProtectionSettings,
  SitePermissionKey,
  StoreThemeItem,
  VortexSplitMode,
  VortexVpnRegion,
  VortexVpnTier,
  WebCorePerformanceTelemetry,
  GameOptimizeRuntimeOptions,
} from '../types';

const LazyVortexCinemaPlayer = React.lazy(() =>
  import('./VortexCinemaPlayer').then((m) => ({ default: m.VortexCinemaPlayer }))
);

function isDirectOrHlsVideoUrl(rawUrl: string): boolean {
  const clean = String(rawUrl || '').trim();
  if (!clean) return false;
  if (
    clean.startsWith('blob:') ||
    clean.startsWith('data:video/') ||
    clean.startsWith('/api/videos/offline-file/') ||
    clean.startsWith('/api/videos/stream-proxy')
  ) {
    return true;
  }
  try {
    const u = new URL(clean);
    return /\.(m3u8|mp4|webm|ogg|ogv|mov|m4v|mkv|mp3|wav|flac|aac|m4a)(\?|#|$)/i.test(u.pathname);
  } catch {
    return false;
  }
}

export interface InstalledChromeExtensionPayload {
  id: string;
  name: string;
  description?: string;
  url?: string;
  icon?: string;
  version?: string;
  author?: string;
  source?: 'amo' | 'xpi' | 'chrome' | 'builtin';
  permissions?: string[];
  xpiUrl?: string;
}

export interface DomSnapshotResult {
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

export interface StorageDumpResult {
  cookies: Array<{ name: string; value: string; domain: string; path?: string }>;
  localStorage: Array<{ key: string; value: string }>;
  sessionStorage: Array<{ key: string; value: string }>;
}

export interface WebBrowserViewHandle {
  goBack: () => boolean;
  goForward: () => boolean;
  reload: (hardReset?: boolean) => void;
  navigateTo: (targetUrl: string, title?: string) => void;
  forwardRightClickAt: (clientX: number, clientY: number) => void;
  trimMemory: () => Promise<void>;
  findInPage: (query: string, backwards?: boolean) => Promise<boolean>;
  evalInPage: (expression: string) => Promise<{ ok: boolean; output?: string; error?: string }>;
  getDomSnapshot: () => Promise<DomSnapshotResult | null>;
  getStorageSnapshot: () => Promise<StorageDumpResult>;
  deleteCookie: (name: string) => Promise<void>;
  removeStorageKey: (kind: 'local' | 'session', key: string) => Promise<void>;
  getPerformanceMetrics: () => Promise<Array<{ name: string; value: number }>>;
  runPlugin?: (pluginId: string, enabled?: boolean) => void;
}

interface WebBrowserViewProps {
  url: string;
  isDark: boolean;
  shieldEnabled?: boolean;
  shieldSettings?: ShieldProtectionSettings;
  splitMode?: VortexSplitMode;
  viewportMode?: 'pc' | 'mobile';
  hardwareInfo?: HardwareDiagnosticInfo | null;
  zoomLevel?: number;
  gameMode?: boolean;
  gameOptimize?: GameOptimizeRuntimeOptions | null;
  webglAcceleration?: boolean;
  cloudWebgl?: boolean;
  desktopH264Turbo?: boolean;
  isOnline?: boolean;
  onCheckConnection?: () => Promise<boolean>;
  tabId?: string;
  isActive?: boolean;
  isSplitPane?: boolean;
  onSyncTabMeta?: (
    url: string,
    title?: string,
    navState?: { canGoBack: boolean; canGoForward: boolean; favicon?: string; isLoading?: boolean },
    tabId?: string
  ) => void;
  onInstallExtension?: (ext: InstalledChromeExtensionPayload) => void;
  onRequestContextMenu?: (
    pageX: number,
    pageY: number,
    clientX: number,
    clientY: number,
    extra?: { selectedText?: string; linkUrl?: string; imageUrl?: string }
  ) => void;
  onSiteDownloadStarted?: (dl: DownloadItem) => void;
  onSiteDownloadCompleted?: (dl: DownloadItem & { downloadUrl?: string }) => void;
  onSiteDownloadUrl?: (url: string, filename?: string, autoAccept?: boolean) => void;
  onDevToolsConsole?: (entry: DevToolsConsoleEntry) => void;
  onDevToolsNetwork?: (entry: DevToolsNetworkEntry) => void;
  onLiveFps?: (fps: number) => void;
  onNavigateInternal?: (astravexUrl: string) => void;
  onNotify?: (msg: string) => void;
  onRequestSitePermission?: (payload: {
    kind:
      | 'notifications'
      | 'screen-share'
      | 'microphone'
      | 'camera'
      | 'geolocation'
      | 'file-picker'
      | 'external-link';
    reqId: string;
    url: string;
    title: string;
    targetUrl?: string;
    label?: string;
    respond: (allowed: boolean) => void;
  }) => void;
  onSiteNotification?: (payload: {
    title: string;
    body?: string;
    icon?: string;
    tag?: string;
    url: string;
  }) => void;
  sitePermissions?: Partial<Record<SitePermissionKey, PermissionPolicy>>;
  desktopMode?: boolean;
  onToggleDesktopMode?: () => void;
  language?: AppLanguage;
  vpnEnabled?: boolean;
  vpnRegion?: VortexVpnRegion;
  vpnTier?: VortexVpnTier;
  fontScale?: number;
  lowPowerMotion?: boolean;
  smartPerformance?: boolean;
  devToolsOpen?: boolean;
  perfMonitorActive?: boolean;
  bigScreenMode?: boolean;
  engineConfig?: AstravexEngineConfig;
  installedPlugins?: Array<{ id: string; name: string; category?: string; enabled: boolean }>;
  pcProfileId?: string;
  onApplyAmoTheme?: (theme: StoreThemeItem) => void;
  onCloseMenus?: () => void;
  isMuted?: boolean;
  onAudioStateChange?: (hasAudio: boolean, tabId?: string) => void;
  onBlockedAd?: (count: number, hosts?: string[]) => void;
  onWebCoreTelemetry?: (telemetry: WebCorePerformanceTelemetry) => void;
  onOpenUrlInNewTab?: (url: string, title?: string) => void;
  onOpenPopupWindow?: (url: string, title?: string) => void;
  siteThemeOverride?: 'auto' | 'dark' | 'light';
}

function unwrapWebRenderUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  try {
    let parsed = new URL(trimmed, 'http://localhost:3000');
    if (parsed.pathname === '/api/web-render' || parsed.pathname === '/api/proxy') {
      const inner = parsed.searchParams.get('url');
      if (inner && /^https?:\/\//i.test(inner)) {
        parsed = new URL(inner);
      }
    }
    if (/(?:^|\.)google\.[a-z.]+$/i.test(parsed.hostname) && /^\/url$/i.test(parsed.pathname)) {
      const gDest = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (gDest && /^https?:\/\//i.test(gDest)) {
        return gDest;
      }
    }
    if (
      parsed.origin !== 'http://localhost:3000' &&
      /^https?:$/i.test(parsed.protocol)
    ) {
      return parsed.href;
    }
  } catch {}
  return trimmed;
}

function normalizeComparableUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  try {
    const u = new URL(trimmed);
    const cleanHost = u.host.toLowerCase().replace(/^www\./, '');
    const cleanPath = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
    return `${cleanHost}${cleanPath}${u.search}`;
  } catch {
    return trimmed.toLowerCase().replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/+$/, '');
  }
}

const WebBrowserViewBase = forwardRef<WebBrowserViewHandle, WebBrowserViewProps>(
  (
    {
      url,
      isDark,
      shieldEnabled = true,
      shieldSettings,
      zoomLevel = 100,
      isOnline: parentOnline = true,
      onCheckConnection,
      onSyncTabMeta,
      onRequestContextMenu,
      onSiteDownloadUrl,
      onDevToolsConsole,
      onDevToolsNetwork,
      onLiveFps,
      onNavigateInternal,
      onNotify,
      onRequestSitePermission,
      onSiteNotification,
      sitePermissions,
      desktopMode: desktopModeProp,
      language = 'en',
      vpnEnabled = true,
      vpnRegion = 'auto',
      vpnTier = 'free',
      fontScale = 100,
      lowPowerMotion = false,
      smartPerformance = true,
      devToolsOpen = false,
      perfMonitorActive = false,
      bigScreenMode = true,
      engineConfig,
      installedPlugins = [],
      gameMode = false,
      gameOptimize = null,
      hardwareInfo,
      pcProfileId,
      onApplyAmoTheme,
      onCloseMenus,
      tabId,
      isActive = true,
      isSplitPane = false,
      isMuted = false,
      onAudioStateChange,
      onBlockedAd,
      onWebCoreTelemetry,
      onOpenUrlInNewTab,
      onOpenPopupWindow,
      siteThemeOverride = 'auto',
    },
    ref
  ) => {
    const t = useMemo(() => getTranslations(language), [language]);
    const effectiveSiteIsDark = siteThemeOverride === 'dark' ? true : siteThemeOverride === 'light' ? false : isDark;
    const activeDesktopMode = desktopModeProp !== undefined ? desktopModeProp : true;
    const activeEngine = engineConfig || DEFAULT_ASTRAVEX_ENGINE_CONFIG;

    const [activeUrl, setActiveUrl] = useState<string>(url);
    const [committedIframeUrl, setCommittedIframeUrl] = useState<string>(url);
    const committedIframeUrlRef = useRef<string>(url);
    committedIframeUrlRef.current = committedIframeUrl;
    const actualIframeUrlRef = useRef<string>(url);
    const pendingInFrameNavTimerRef = useRef<number | null>(null);
    const [iframeLoading, setIframeLoading] = useState<boolean>(true);
    const [nativeSnapshotUrl, setNativeSnapshotUrl] = useState<string>('');
    const [reloadKey, setReloadKey] = useState<number>(0);
    const [forceRepair, setForceRepair] = useState<boolean>(false);
    const [stalledNotice, setStalledNotice] = useState<boolean>(false);
    const [siteError, setSiteError] = useState<{
      kind: AstravexErrorKind;
      errorCode?: string;
      url: string;
    } | null>(null);
    const errorPageActiveRef = useRef<boolean>(false);
    const siteHttpErrorRef = useRef<number>(0);
    const gameModeRef = useRef<boolean>(gameMode);
    gameModeRef.current = gameMode;
    const gameOptimizeRef = useRef<GameOptimizeRuntimeOptions | null>(gameOptimize);
    gameOptimizeRef.current = gameOptimize;
    const [directEmbedState, setDirectEmbedState] = useState<'checking' | 'direct' | 'bridge'>(() => {
      if (/^(?:blob:|data:)/i.test(url) || isLocalFileLink(url)) return 'direct';
      return 'bridge';
    });
    const historyRef = useRef<{ stack: string[]; idx: number }>({ stack: [url], idx: 0 });
    const skipExternalUrlSyncRef = useRef<string | null>(null);
    const lastSyncedOutUrlRef = useRef<string>(url);
    const activeUrlRef = useRef<string>(url);
    activeUrlRef.current = activeUrl;

    const [localOnline, setLocalOnline] = useState<boolean>(
      typeof navigator !== 'undefined' ? navigator.onLine : true
    );
    const [checkingNet, setCheckingNet] = useState(false);
    const [forceWebpageView, setForceWebpageView] = useState(false);

    // Offline cached webpage snapshot state
    const [cachedOfflinePage, setCachedOfflinePage] = useState<OfflinePageRecord | null>(null);
    const [savedOfflineSites, setSavedOfflineSites] = useState<Array<Omit<OfflinePageRecord, 'html'>>>([]);
    const [checkingOfflineCache, setCheckingOfflineCache] = useState(false);

    const iframeRef = useRef<HTMLIFrameElement>(null);
    const nativeContainerRef = useRef<HTMLDivElement>(null);
    const lastNativeNavUrlRef = useRef<string>('');
    const lastNativeReloadKeyRef = useRef<number>(0);
    const isNativeWebView2 = useMemo(() => detectNativeBridgeRuntime() === 'webview2', []);
    const isNativeVisible = isActive || isSplitPane;
    const isNativeVisibleRef = useRef<boolean>(isNativeVisible);
    isNativeVisibleRef.current = isNativeVisible;
    const nativeCanGoBackRef = useRef<boolean>(false);
    const nativeCanGoForwardRef = useRef<boolean>(false);
    const snapshotTimerRef = useRef<number | null>(null);
    const lastSnapshotAtRef = useRef<Map<string, number>>(new Map());
    const softRefreshFallbackRef = useRef<number | null>(null);
    const devToolsOpenRef = useRef<boolean>(devToolsOpen);
    devToolsOpenRef.current = devToolsOpen;
    const isActiveRef = useRef<boolean>(isActive);
    isActiveRef.current = isActive;
    const isMutedRef = useRef<boolean>(isMuted);
    isMutedRef.current = isMuted;
    const tabIdRef = useRef<string | undefined>(tabId);
    tabIdRef.current = tabId;
    const fontScaleRef = useRef<number>(fontScale);
    fontScaleRef.current = fontScale;
    const zoomLevelRef = useRef<number>(zoomLevel);
    zoomLevelRef.current = zoomLevel;
    const bigScreenModeRef = useRef<boolean>(bigScreenMode);
    bigScreenModeRef.current = bigScreenMode;

    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-freeze-tab', frozen: !isActive },
          '*'
        );
      } catch {}
    }, [isActive]);
    const pcProfileIdRef = useRef<string | undefined>(pcProfileId);
    pcProfileIdRef.current = pcProfileId;
    const hardwareInfoRef = useRef<HardwareDiagnosticInfo | null | undefined>(hardwareInfo);
    hardwareInfoRef.current = hardwareInfo;
    const onSyncTabMetaRef = useRef(onSyncTabMeta);
    onSyncTabMetaRef.current = onSyncTabMeta;
    const onRequestContextMenuRef = useRef(onRequestContextMenu);
    onRequestContextMenuRef.current = onRequestContextMenu;
    const onSiteDownloadUrlRef = useRef(onSiteDownloadUrl);
    onSiteDownloadUrlRef.current = onSiteDownloadUrl;
    const onDevToolsConsoleRef = useRef(onDevToolsConsole);
    onDevToolsConsoleRef.current = onDevToolsConsole;
    const onDevToolsNetworkRef = useRef(onDevToolsNetwork);
    onDevToolsNetworkRef.current = onDevToolsNetwork;
    const onLiveFpsRef = useRef(onLiveFps);
    onLiveFpsRef.current = onLiveFps;
    const onNavigateInternalRef = useRef(onNavigateInternal);
    onNavigateInternalRef.current = onNavigateInternal;
    const onNotifyRef = useRef(onNotify);
    onNotifyRef.current = onNotify;
    const onRequestSitePermissionRef = useRef(onRequestSitePermission);
    onRequestSitePermissionRef.current = onRequestSitePermission;
    const onSiteNotificationRef = useRef(onSiteNotification);
    onSiteNotificationRef.current = onSiteNotification;
    const installedPluginsRef = useRef(installedPlugins);
    installedPluginsRef.current = installedPlugins;
    const onApplyAmoThemeRef = useRef(onApplyAmoTheme);
    onApplyAmoThemeRef.current = onApplyAmoTheme;
    const onCloseMenusRef = useRef(onCloseMenus);
    onCloseMenusRef.current = onCloseMenus;
    const onAudioStateChangeRef = useRef(onAudioStateChange);
    onAudioStateChangeRef.current = onAudioStateChange;
    const onBlockedAdRef = useRef(onBlockedAd);
    onBlockedAdRef.current = onBlockedAd;
    const perfMonitorActiveRef = useRef(perfMonitorActive);
    perfMonitorActiveRef.current = perfMonitorActive;
    const onWebCoreTelemetryRef = useRef(onWebCoreTelemetry);
    onWebCoreTelemetryRef.current = onWebCoreTelemetry;
    const onOpenUrlInNewTabRef = useRef(onOpenUrlInNewTab);
    onOpenUrlInNewTabRef.current = onOpenUrlInNewTab;
    const onOpenPopupWindowRef = useRef(onOpenPopupWindow);
    onOpenPopupWindowRef.current = onOpenPopupWindow;

    const friendlySite = useMemo(() => getFriendlySiteName(activeUrl), [activeUrl]);
    const effectiveOnline = parentOnline && localOnline;
    useEffect(() => {
      if (isNativeWebView2 && effectiveOnline && tabIdRef.current) {
        window.BrowserBridge?.setMuted(Boolean(isMuted), tabIdRef.current);
        return;
      }
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-mute-tab', muted: Boolean(isMuted) },
          '*'
        );
      } catch {}
    }, [isMuted, isNativeWebView2, effectiveOnline]);

    useEffect(() => {
      if (isNativeWebView2 && effectiveOnline && tabIdRef.current) {
        window.BrowserBridge?.setZoom(zoomLevel, tabIdRef.current);
      }
    }, [zoomLevel, isNativeWebView2, effectiveOnline]);
    const isDirectVideoMode = useMemo(
      () => !forceWebpageView && isDirectOrHlsVideoUrl(activeUrl),
      [activeUrl, forceWebpageView]
    );

    // Fast non-blocking loading safety timer so loading bar never hangs
    const iframeLoadDoneRef = useRef<boolean>(false);
    useEffect(() => {
      if (!iframeLoading) return;
      const timer = window.setTimeout(() => {
        setIframeLoading(false);
      }, 1800);
      return () => window.clearTimeout(timer);
    }, [iframeLoading, activeUrl, directEmbedState, reloadKey, forceRepair]);

    // Independent 8.5s white-screen watchdog in bridge mode (web preview only)
    useEffect(() => {
      iframeLoadDoneRef.current = false;
      if (isNativeWebView2 || !effectiveOnline || isDirectVideoMode || directEmbedState !== 'bridge') return;
      const blankWatchdog = window.setTimeout(() => {
        if (!iframeLoadDoneRef.current) {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            errorPageActiveRef.current = true;
            setStalledNotice(false);
            setSiteError({
              kind: 'offline',
              errorCode: 'ERR_INTERNET_DISCONNECTED',
              url: activeUrlRef.current,
            });
            return;
          }
          setCommittedIframeUrl(activeUrlRef.current);
          committedIframeUrlRef.current = activeUrlRef.current;
          setForceRepair((prev) => {
            if (!prev) {
              setIframeLoading(true);
              return true;
            }
            setStalledNotice(true);
            return prev;
          });
        }
      }, 8500);
      return () => window.clearTimeout(blankWatchdog);
    }, [committedIframeUrl, directEmbedState, reloadKey, forceRepair, effectiveOnline, isDirectVideoMode]);

    // Auto-dismiss any slow-page banner after 5s so no overlay ever stays permanently
    useEffect(() => {
      if (!stalledNotice) return;
      const timer = window.setTimeout(() => {
        setStalledNotice(false);
      }, 5000);
      return () => window.clearTimeout(timer);
    }, [stalledNotice]);

    const clearPendingInFrameNav = useCallback(() => {
      if (pendingInFrameNavTimerRef.current !== null) {
        window.clearTimeout(pendingInFrameNavTimerRef.current);
        pendingInFrameNavTimerRef.current = null;
      }
    }, []);

    const commitUrlToIframe = useCallback(
      (nextUrl: string, forceReloadIfSameCommitted = false) => {
        clearPendingInFrameNav();
        const sameCommitted =
          normalizeComparableUrl(committedIframeUrlRef.current) === normalizeComparableUrl(nextUrl);
        const sameActual =
          normalizeComparableUrl(actualIframeUrlRef.current) === normalizeComparableUrl(nextUrl);
        iframeLoadDoneRef.current = false;
        errorPageActiveRef.current = false;
        siteHttpErrorRef.current = 0;
        setSiteError(null);
        actualIframeUrlRef.current = nextUrl;
        committedIframeUrlRef.current = nextUrl;
        setCommittedIframeUrl(nextUrl);
        setDirectEmbedState(/^(?:blob:|data:)/i.test(nextUrl) ? 'direct' : 'bridge');
        setForceRepair(false);
        setStalledNotice(false);
        setForceWebpageView(false);
        setIframeLoading(true);
        if (sameCommitted && (forceReloadIfSameCommitted || !sameActual)) {
          setReloadKey((k) => k + 1);
        }
      },
      [clearPendingInFrameNav]
    );

    // Sync incoming `url` prop whenever it changes externally (or iframe hasn't committed it)
    useEffect(() => {
      const normIncoming = normalizeComparableUrl(url);
      const sameSkip =
        skipExternalUrlSyncRef.current !== null &&
        normalizeComparableUrl(skipExternalUrlSyncRef.current) === normIncoming;
      const sameActive = normalizeComparableUrl(activeUrlRef.current) === normIncoming;
      const sameActual = normalizeComparableUrl(actualIframeUrlRef.current) === normIncoming;
      const sameLastOut = normalizeComparableUrl(lastSyncedOutUrlRef.current) === normIncoming;
      if (sameSkip && sameActive) {
        skipExternalUrlSyncRef.current = null;
        return;
      }
      if (sameActive && (sameActual || sameLastOut)) {
        skipExternalUrlSyncRef.current = null;
        return;
      }
      skipExternalUrlSyncRef.current = null;
      lastSyncedOutUrlRef.current = url;
      activeUrlRef.current = url;
      setActiveUrl(url);
      commitUrlToIframe(url, true);
      onAudioStateChangeRef.current?.(false, tabIdRef.current);
      const hist = historyRef.current;
      if (normalizeComparableUrl(hist.stack[hist.idx] || '') !== normalizeComparableUrl(url)) {
        const nextStack = [...hist.stack.slice(0, hist.idx + 1), url];
        historyRef.current = { stack: nextStack, idx: nextStack.length - 1 };
      }
    }, [url, commitUrlToIframe]);

    // Route standard web pages through Astravex /api/web-render bridge so every website supports
    // right-click context menu, same-tab link navigation (_blank/window.open), AdShield, and X-Frame bypass.
    useEffect(() => {
      if (/^(?:blob:|data:)/i.test(committedIframeUrl) || isLocalFileLink(committedIframeUrl)) {
        setDirectEmbedState('direct');
        return;
      }
      try {
        const u = new URL(committedIframeUrl, window.location.origin);
        if (u.origin === window.location.origin && u.pathname.startsWith('/sites/')) {
          setDirectEmbedState('direct');
          return;
        }
      } catch {}
      if (!effectiveOnline || isDirectVideoMode) return;
      setDirectEmbedState('bridge');
    }, [committedIframeUrl, effectiveOnline, isDirectVideoMode, forceRepair, activeEngine.directUserNetFirst]);

    // Load IndexedDB offline webpage cache ONLY when offline (zero IndexedDB overhead during normal online browsing)
    useEffect(() => {
      if (effectiveOnline || isDirectVideoMode) {
        setCachedOfflinePage(null);
        setCheckingOfflineCache(false);
        return;
      }
      let cancelled = false;
      setCheckingOfflineCache(true);
      Promise.all([getOfflineWebpage(activeUrl), listOfflineWebpages()])
        .then(([rec, list]) => {
          if (cancelled) return;
          setCachedOfflinePage(rec);
          setSavedOfflineSites(list);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setCheckingOfflineCache(false);
        });
      return () => {
        cancelled = true;
      };
    }, [activeUrl, effectiveOnline, isDirectVideoMode]);

    // Real PC FPS telemetry via requestAnimationFrame (strictly active ONLY when DevTools is open & tab is active)
    useEffect(() => {
      if (!devToolsOpen || !isActive || lowPowerMotion) return;
      let rafId = 0;
      let frames = 0;
      let lastReport = performance.now();
      const tick = (now: number) => {
        if (document.visibilityState === 'hidden') {
          rafId = 0;
          return;
        }
        frames += 1;
        if (now - lastReport >= 1000) {
          onLiveFpsRef.current?.(Math.min(240, Math.round((frames * 1000) / (now - lastReport))));
          frames = 0;
          lastReport = now;
        }
        rafId = requestAnimationFrame(tick);
      };
      const onVis = () => {
        if (document.visibilityState === 'visible' && !rafId) {
          lastReport = performance.now();
          frames = 0;
          rafId = requestAnimationFrame(tick);
        } else if (document.visibilityState === 'hidden' && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };
      rafId = requestAnimationFrame(tick);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', onVis);
      };
    }, [devToolsOpen, isActive, lowPowerMotion]);

    // Sync active extensions & DevTools state into loaded web iframe without rebuilding
    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-apply-plugins', plugins: installedPlugins },
          '*'
        );
      } catch {}
    }, [installedPlugins]);

    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'vortex-game-mode',
            enabled: Boolean(gameMode),
            serviceId: gameOptimize?.serviceId || 'custom-webgl',
            resolution: gameOptimize?.resolution || '1080p',
            targetFps: gameOptimize?.targetFps || 60,
            keepBehind: gameOptimize?.keepEverythingBehind ?? true,
          },
          '*'
        );
      } catch {}
    }, [gameMode, gameOptimize]);

    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-devtools-state', enabled: devToolsOpen },
          '*'
        );
      } catch {}
    }, [devToolsOpen]);

    // Real-time WebCore telemetry polling ONLY when performance widget is open & tab is active
    useEffect(() => {
      const enabled = Boolean(perfMonitorActive && isActive);
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-perf-monitor', enabled, requestSample: enabled },
          '*'
        );
      } catch {}
      if (!enabled) return;
      const pollId = window.setInterval(() => {
        if (document.visibilityState === 'hidden') return;
        try {
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'vortex-perf-monitor', enabled: true, requestSample: true },
            '*'
          );
        } catch {}
      }, 1000);
      return () => {
        window.clearInterval(pollId);
        try {
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'vortex-perf-monitor', enabled: false },
            '*'
          );
        } catch {}
      };
    }, [perfMonitorActive, isActive, committedIframeUrl]);

    // Network online/offline listeners
    useEffect(() => {
      const onUp = () => setLocalOnline(true);
      const onDown = () => setLocalOnline(false);
      window.addEventListener('online', onUp);
      window.addEventListener('offline', onDown);
      return () => {
        window.removeEventListener('online', onUp);
        window.removeEventListener('offline', onDown);
      };
    }, []);

    const navigateInternal = useCallback(
      (nextUrl: string, cleanTitle = '', driveIframeSrc = true, forceReload = false) => {
        const sameActive = normalizeComparableUrl(nextUrl) === normalizeComparableUrl(activeUrlRef.current);
        const sameActual = normalizeComparableUrl(nextUrl) === normalizeComparableUrl(actualIframeUrlRef.current);
        const sameCommitted = normalizeComparableUrl(nextUrl) === normalizeComparableUrl(committedIframeUrlRef.current);
        if (!forceReload && sameActive && sameActual && (sameCommitted || !driveIframeSrc)) {
          setIframeLoading(false);
          return;
        }
        const hist = historyRef.current;
        if (normalizeComparableUrl(hist.stack[hist.idx] || '') !== normalizeComparableUrl(nextUrl)) {
          const nextStack = [...hist.stack.slice(0, hist.idx + 1), nextUrl];
          historyRef.current = { stack: nextStack, idx: nextStack.length - 1 };
        }
        errorPageActiveRef.current = false;
        siteHttpErrorRef.current = 0;
        setSiteError(null);
        setStalledNotice(false);
        skipExternalUrlSyncRef.current = nextUrl;
        lastSyncedOutUrlRef.current = nextUrl;
        activeUrlRef.current = nextUrl;
        setActiveUrl(nextUrl);
        if (driveIframeSrc) {
          commitUrlToIframe(nextUrl, true);
        } else {
          // In-frame navigation (`location.href = makeRenderUrl(...)`) already started; only recover if stalled after 7.5s
          clearPendingInFrameNav();
          iframeLoadDoneRef.current = false;
          setForceWebpageView(false);
          setIframeLoading(true);
          pendingInFrameNavTimerRef.current = window.setTimeout(() => {
            pendingInFrameNavTimerRef.current = null;
            if (
              !iframeLoadDoneRef.current &&
              normalizeComparableUrl(actualIframeUrlRef.current) !== normalizeComparableUrl(nextUrl)
            ) {
              commitUrlToIframe(nextUrl, true);
            }
          }, 7500);
        }
        onAudioStateChangeRef.current?.(false, tabIdRef.current);
        onSyncTabMetaRef.current?.(nextUrl, cleanTitle || undefined, {
          canGoBack: historyRef.current.idx > 0,
          canGoForward: historyRef.current.idx < historyRef.current.stack.length - 1,
        }, tabIdRef.current);
      },
      [commitUrlToIframe, clearPendingInFrameNav]
    );

    const goBackAction = useCallback(() => {
      if (
        isNativeWebView2 &&
        effectiveOnline &&
        !isDirectVideoMode &&
        !/^(?:blob:|data:)/i.test(committedIframeUrlRef.current) &&
        window.BrowserBridge
      ) {
        if (!nativeCanGoBackRef.current) return false;
        window.BrowserBridge.goBack(tabIdRef.current);
        return true;
      }
      const hist = historyRef.current;
      if (hist.idx <= 0) return false;
      hist.idx -= 1;
      const prevUrl = hist.stack[hist.idx];
      skipExternalUrlSyncRef.current = prevUrl;
      lastSyncedOutUrlRef.current = prevUrl;
      activeUrlRef.current = prevUrl;
      setActiveUrl(prevUrl);
      commitUrlToIframe(prevUrl, true);
      onSyncTabMetaRef.current?.(prevUrl, undefined, {
        canGoBack: hist.idx > 0,
        canGoForward: hist.idx < hist.stack.length - 1,
      }, tabIdRef.current);
      return true;
    }, [isNativeWebView2, effectiveOnline, isDirectVideoMode, commitUrlToIframe]);

    const goForwardAction = useCallback(() => {
      if (
        isNativeWebView2 &&
        effectiveOnline &&
        !isDirectVideoMode &&
        !/^(?:blob:|data:)/i.test(committedIframeUrlRef.current) &&
        window.BrowserBridge
      ) {
        if (!nativeCanGoForwardRef.current) return false;
        window.BrowserBridge.goForward(tabIdRef.current);
        return true;
      }
      const hist = historyRef.current;
      if (hist.idx >= hist.stack.length - 1) return false;
      hist.idx += 1;
      const nextUrl = hist.stack[hist.idx];
      skipExternalUrlSyncRef.current = nextUrl;
      lastSyncedOutUrlRef.current = nextUrl;
      activeUrlRef.current = nextUrl;
      setActiveUrl(nextUrl);
      commitUrlToIframe(nextUrl, true);
      onSyncTabMetaRef.current?.(nextUrl, undefined, {
        canGoBack: hist.idx > 0,
        canGoForward: hist.idx < hist.stack.length - 1,
      }, tabIdRef.current);
      return true;
    }, [isNativeWebView2, effectiveOnline, isDirectVideoMode, commitUrlToIframe]);

    const reloadAction = useCallback(
      (hardReset = false) => {
        errorPageActiveRef.current = false;
        siteHttpErrorRef.current = 0;
        setSiteError(null);
        setStalledNotice(false);
        if (isNativeWebView2 && effectiveOnline && !isDirectVideoMode && window.BrowserBridge) {
          setIframeLoading(true);
          window.BrowserBridge.reload(Boolean(hardReset), tabIdRef.current);
          return;
        }
        if (hardReset) {
          commitUrlToIframe(activeUrlRef.current, true);
          return;
        }
        setIframeLoading(true);
        const frame = iframeRef.current;
        if (directEmbedState === 'bridge' && frame?.contentWindow) {
          if (softRefreshFallbackRef.current !== null) {
            window.clearTimeout(softRefreshFallbackRef.current);
          }
          try {
            frame.contentWindow.postMessage(
              { type: 'vortex-in-place-refresh', url: activeUrlRef.current },
              '*'
            );
            softRefreshFallbackRef.current = window.setTimeout(() => {
              softRefreshFallbackRef.current = null;
              setIframeLoading(false);
            }, 2400);
            return;
          } catch {}
        }
        commitUrlToIframe(activeUrlRef.current, true);
      },
      [isNativeWebView2, effectiveOnline, isDirectVideoMode, directEmbedState, commitUrlToIframe]
    );

    // Listen to internal link clicks, passive SPA url sync, downloads, console, and network events from /api/web-render
    useEffect(() => {
      const handler = (ev: MessageEvent) => {
        const frameWin = iframeRef.current?.contentWindow;
        if (!frameWin || ev.source !== frameWin) return;
        const data = ev.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'vortex-nav' && typeof data.url === 'string') {
          const clean = unwrapWebRenderUrl(data.url);
          if (/^https?:\/\//i.test(clean)) {
            const cleanTitle = typeof data.title === 'string' ? data.title.trim() : '';
            // If iframe itself already triggered navigation (location.href = ...), update tab metadata without interrupting iframe.src!
            navigateInternal(clean, cleanTitle, !data.alreadyNavigating);
          }
        } else if (data.type === 'vortex-url-sync') {
          const clean = typeof data.url === 'string' ? unwrapWebRenderUrl(data.url) : activeUrlRef.current;
          const cleanTitle = typeof data.title === 'string' ? data.title.trim() : '';
          const targetUrl = /^https?:\/\//i.test(clean) ? clean : activeUrlRef.current;
          const hist = historyRef.current;
          if (normalizeComparableUrl(hist.stack[hist.idx] || '') !== normalizeComparableUrl(targetUrl)) {
            const nextStack = [...hist.stack.slice(0, hist.idx + 1), targetUrl];
            historyRef.current = { stack: nextStack, idx: nextStack.length - 1 };
          }
          actualIframeUrlRef.current = targetUrl;
          skipExternalUrlSyncRef.current = targetUrl;
          lastSyncedOutUrlRef.current = targetUrl;
          activeUrlRef.current = targetUrl;
          setActiveUrl(targetUrl);
          onSyncTabMetaRef.current?.(targetUrl, cleanTitle || undefined, {
            canGoBack: historyRef.current.idx > 0,
            canGoForward: historyRef.current.idx < historyRef.current.stack.length - 1,
          }, tabIdRef.current);
        } else if (data.type === 'vortex-dom-ready') {
          iframeLoadDoneRef.current = true;
          clearPendingInFrameNav();
          setIframeLoading(false);
          setStalledNotice(false);
          if (!data.errorPageRendered) {
            errorPageActiveRef.current = false;
            setSiteError(null);
          }
          if (softRefreshFallbackRef.current !== null) {
            window.clearTimeout(softRefreshFallbackRef.current);
            softRefreshFallbackRef.current = null;
          }
          try {
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'vortex-apply-plugins', plugins: installedPluginsRef.current },
              '*'
            );
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'vortex-devtools-state', enabled: devToolsOpenRef.current },
              '*'
            );
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'astravex-theme-sync', theme: isDarkRef.current ? 'dark' : 'light' },
              '*'
            );
          } catch {}
          const rawReadyUrl = typeof data.url === 'string' ? unwrapWebRenderUrl(data.url) : '';
          const cleanTitle = typeof data.title === 'string' ? data.title.trim() : '';
          const nextReadyUrl = /^https?:\/\//i.test(rawReadyUrl) ? rawReadyUrl : activeUrlRef.current;
          actualIframeUrlRef.current = nextReadyUrl;
          const urlRedirected = normalizeComparableUrl(nextReadyUrl) !== normalizeComparableUrl(activeUrlRef.current);
          if (urlRedirected) {
            const hist = historyRef.current;
            if (normalizeComparableUrl(hist.stack[hist.idx] || '') !== normalizeComparableUrl(nextReadyUrl)) {
              const nextStack = [...hist.stack.slice(0, hist.idx + 1), nextReadyUrl];
              historyRef.current = { stack: nextStack, idx: nextStack.length - 1 };
            }
            skipExternalUrlSyncRef.current = nextReadyUrl;
            lastSyncedOutUrlRef.current = nextReadyUrl;
            activeUrlRef.current = nextReadyUrl;
            setActiveUrl(nextReadyUrl);
          }
          if (cleanTitle || urlRedirected) {
            lastSyncedOutUrlRef.current = nextReadyUrl;
            onSyncTabMetaRef.current?.(nextReadyUrl, cleanTitle || undefined, {
              canGoBack: historyRef.current.idx > 0,
              canGoForward: historyRef.current.idx < historyRef.current.stack.length - 1,
            }, tabIdRef.current);
          }
        } else if (data.type === 'astravex-command') {
          const cmd = String(data.command || '').toLowerCase();
          if (cmd === 'download' && typeof data.url === 'string') {
            onSiteDownloadUrlRef.current?.(data.url, data.filename || undefined, data.autoAccept !== false);
          } else if ((cmd === 'navigate' || cmd === 'set-url' || cmd === 'change-site') && typeof data.url === 'string') {
            const rawTarget = String(data.url).trim();
            const clean = /^astravex:\/\//i.test(rawTarget) ? rawTarget : unwrapWebRenderUrl(rawTarget);
            if (/^astravex:\/\//i.test(clean)) {
              onNavigateInternalRef.current?.(clean);
            } else if (/^https?:\/\//i.test(clean)) {
              navigateInternal(clean, typeof data.title === 'string' ? data.title : '', true, Boolean(data.forceReload));
            }
          } else if (cmd === 'open-popup' && typeof data.url === 'string') {
            const rawTarget = String(data.url).trim();
            const clean = /^astravex:\/\//i.test(rawTarget) ? rawTarget : unwrapWebRenderUrl(rawTarget);
            const popTitle = typeof data.title === 'string' ? data.title : undefined;
            if (/^astravex:\/\//i.test(clean)) {
              onNavigateInternalRef.current?.(clean);
            } else if (/^https?:\/\//i.test(clean)) {
              if (onOpenPopupWindowRef.current) {
                onOpenPopupWindowRef.current(clean, popTitle);
              } else if (onOpenUrlInNewTabRef.current) {
                onOpenUrlInNewTabRef.current(clean, popTitle);
              } else {
                navigateInternal(clean, popTitle || '', true, true);
              }
            }
          } else if (cmd === 'open-tab' && typeof data.url === 'string') {
            const rawTarget = String(data.url).trim();
            const clean = /^astravex:\/\//i.test(rawTarget) ? rawTarget : unwrapWebRenderUrl(rawTarget);
            const tabTitle = typeof data.title === 'string' ? data.title : undefined;
            if (/^(?:https?:|astravex:)\/\//i.test(clean)) {
              if (data.popup && /^https?:\/\//i.test(clean) && onOpenPopupWindowRef.current) {
                onOpenPopupWindowRef.current(clean, tabTitle);
              } else if (onOpenUrlInNewTabRef.current) {
                onOpenUrlInNewTabRef.current(clean, tabTitle);
              } else if (/^https?:\/\//i.test(clean)) {
                navigateInternal(clean, tabTitle || '', true, true);
              }
            }
          } else if (cmd === 'reload') {
            reloadAction(Boolean(data.hardReset));
          } else if (cmd === 'back') {
            goBackAction();
          } else if (cmd === 'forward') {
            goForwardAction();
          } else if (cmd === 'copy' && typeof data.text === 'string') {
            try {
              void navigator.clipboard?.writeText?.(data.text);
              onNotifyRef.current?.(language === 'ar' ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard');
            } catch {}
          } else if (cmd === 'mute' || cmd === 'unmute') {
            const nextMuted = cmd === 'mute';
            try {
              iframeRef.current?.contentWindow?.postMessage({ type: 'vortex-mute-tab', muted: nextMuted }, '*');
            } catch {}
          } else if (cmd === 'notify' && typeof data.message === 'string') {
            onNotifyRef.current?.(data.message);
          }
        } else if (data.type === 'astravex-amo-theme-installed' && data.theme && typeof data.theme === 'object') {
          onApplyAmoThemeRef.current?.(data.theme as StoreThemeItem);
        } else if (data.type === 'vortex-download' && typeof data.url === 'string') {
          onSiteDownloadUrlRef.current?.(data.url, data.filename || undefined, true);
        } else if (data.type === 'vortex-console' && data.text) {
          if (!devToolsOpenRef.current) return;
          onDevToolsConsoleRef.current?.({
            id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            level: data.level || 'log',
            text: String(data.text),
            timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          });
        } else if (data.type === 'vortex-network' && data.entry) {
          if (!devToolsOpenRef.current) return;
          onDevToolsNetworkRef.current?.(data.entry as DevToolsNetworkEntry);
        } else if (data.type === 'vortex-close-menus') {
          onCloseMenusRef.current?.();
        } else if (data.type === 'vortex-contextmenu') {
          const rect = iframeRef.current?.getBoundingClientRect();
          const cx = Number(data.clientX) || 0;
          const cy = Number(data.clientY) || 0;
          const pageX = (rect?.left || 0) + cx;
          const pageY = (rect?.top || 0) + cy;
          onRequestContextMenuRef.current?.(pageX, pageY, cx, cy, {
            selectedText: typeof data.selectedText === 'string' ? data.selectedText : '',
            linkUrl: typeof data.linkUrl === 'string' ? data.linkUrl : '',
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
          });
        } else if (data.type === 'vortex-audio-state') {
          onAudioStateChangeRef.current?.(Boolean(data.hasAudio), tabIdRef.current);
        } else if (data.type === 'vortex-blocked-ad') {
          const cnt = Math.max(1, Number(data.count) || 1);
          const hosts = Array.isArray(data.hosts) ? data.hosts.map(String) : undefined;
          onBlockedAdRef.current?.(cnt, hosts);
        } else if (data.type === 'vortex-webcore-telemetry' && data.telemetry && typeof data.telemetry === 'object') {
          if (isActiveRef.current) {
            onWebCoreTelemetryRef.current?.({
              ...(data.telemetry as Omit<WebCorePerformanceTelemetry, 'source'>),
              source: 'iframe-webcore',
            });
          }
        } else if (data.type === 'vortex-game-stats') {
          if (isActiveRef.current) {
            window.dispatchEvent(
              new CustomEvent('astravex:game-stats', {
                detail: {
                  fps: Number(data.fps) || 0,
                  frameMs: Number(data.frameMs) || 0,
                  scalePct: Number(data.scalePct) || 100,
                  ctxLost: Number(data.ctxLost) || 0,
                  serviceId: typeof data.serviceId === 'string' ? data.serviceId : 'custom-webgl',
                  nativeBoost: Boolean(data.nativeBoost),
                  offloaded: Number(data.offloaded) || 0,
                  bytesSavedKb: Number(data.bytesSavedKb) || 0,
                  serverOffload: Boolean(data.serverOffload),
                  pausedMedia: Number(data.pausedMedia) || 0,
                },
              })
            );
          }
        } else if (data.type === 'vortex-error-page') {
          errorPageActiveRef.current = true;
          iframeLoadDoneRef.current = true;
          clearPendingInFrameNav();
          setIframeLoading(false);
          setStalledNotice(false);
          if (softRefreshFallbackRef.current !== null) {
            window.clearTimeout(softRefreshFallbackRef.current);
            softRefreshFallbackRef.current = null;
          }
          const rawErr = typeof data.errCode === 'string' ? data.errCode : 'ERR_CONNECTION_FAILED';
          setSiteError({
            kind: mapErrorCodeToKind(rawErr),
            errorCode: rawErr,
            url: String(data.url || activeUrlRef.current),
          });
        } else if (data.type === 'vortex-site-http-status') {
          siteHttpErrorRef.current = Number(data.status) || 500;
          iframeLoadDoneRef.current = true;
          clearPendingInFrameNav();
          setIframeLoading(false);
          setStalledNotice(false);
        } else if (data.type === 'vortex-load-failed') {
          iframeLoadDoneRef.current = true;
          clearPendingInFrameNav();
          setIframeLoading(false);
          const rawErr = typeof data.errCode === 'string' ? data.errCode : 'ERR_CONNECTION_FAILED';
          if (data.errorPageRendered || errorPageActiveRef.current) {
            errorPageActiveRef.current = true;
            setStalledNotice(false);
            setSiteError({
              kind: mapErrorCodeToKind(rawErr),
              errorCode: rawErr,
              url: String(data.url || activeUrlRef.current),
            });
          } else if (!forceRepair) {
            setIframeLoading(true);
            setForceRepair(true);
          } else {
            errorPageActiveRef.current = true;
            setStalledNotice(false);
            setSiteError({
              kind: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : mapErrorCodeToKind(rawErr),
              errorCode: typeof navigator !== 'undefined' && navigator.onLine === false ? 'ERR_INTERNET_DISCONNECTED' : rawErr,
              url: String(data.url || activeUrlRef.current),
            });
          }
        } else if (data.type === 'vortex-site-notification') {
          onSiteNotificationRef.current?.({
            title: String(data.title || friendlySite.name || '').slice(0, 120),
            body: typeof data.body === 'string' ? data.body.slice(0, 300) : undefined,
            icon: typeof data.icon === 'string' ? data.icon.slice(0, 500) : undefined,
            tag: typeof data.tag === 'string' ? data.tag.slice(0, 64) : undefined,
            url: String(data.url || activeUrlRef.current),
          });
        } else if (
          typeof data.reqId === 'string' &&
          (data.type === 'vortex-request-screen-share' ||
            data.type === 'vortex-request-notifications' ||
            data.type === 'vortex-request-microphone' ||
            data.type === 'vortex-request-camera' ||
            data.type === 'vortex-request-geolocation' ||
            data.type === 'vortex-request-file-picker' ||
            data.type === 'vortex-request-external-link')
        ) {
          const kindMap: Record<
            string,
            | 'screen-share'
            | 'notifications'
            | 'microphone'
            | 'camera'
            | 'geolocation'
            | 'file-picker'
            | 'external-link'
          > = {
            'vortex-request-screen-share': 'screen-share',
            'vortex-request-notifications': 'notifications',
            'vortex-request-microphone': 'microphone',
            'vortex-request-camera': 'camera',
            'vortex-request-geolocation': 'geolocation',
            'vortex-request-file-picker': 'file-picker',
            'vortex-request-external-link': 'external-link',
          };
          const mappedKind = kindMap[data.type];
          const targetWin = iframeRef.current?.contentWindow;
          onRequestSitePermissionRef.current?.({
            kind: mappedKind,
            reqId: data.reqId,
            url: String(data.url || activeUrlRef.current),
            title: String(data.title || friendlySite.name || ''),
            targetUrl: typeof data.targetUrl === 'string' ? data.targetUrl : undefined,
            label: typeof data.label === 'string' ? data.label : undefined,
            respond: (allowed: boolean) => {
              targetWin?.postMessage(
                { type: 'vortex-permission-decision', reqId: data.reqId, allowed },
                '*'
              );
              if (mappedKind === 'screen-share') {
                targetWin?.postMessage(
                  { type: 'vortex-screen-share-decision', reqId: data.reqId, allowed },
                  '*'
                );
              } else if (mappedKind === 'notifications') {
                targetWin?.postMessage(
                  { type: 'vortex-notification-decision', reqId: data.reqId, allowed },
                  '*'
                );
              }
            },
          });
        }
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }, [navigateInternal, goBackAction, goForwardAction, reloadAction, language, friendlySite.name, t.loadingTimeoutHome]);

    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'vortex-site-permissions', perms: sitePermissions || {} },
          '*'
        );
      } catch {}
    }, [sitePermissions, iframeLoading, activeUrl]);

    // Native WebView2 host bridge lifecycle: selectTab, navigate, setBounds, hideContent, and event sync
    const useNativeWebSurface =
      isNativeWebView2 &&
      effectiveOnline &&
      !siteError &&
      !isDirectVideoMode &&
      !/^(?:blob:|data:)/i.test(committedIframeUrl);

    useEffect(() => {
      if (!useNativeWebSurface || typeof window === 'undefined') return;
      const bridge = window.BrowserBridge;
      if (!bridge) return;

      const unsubscribe = bridge.onStateChange((ev) => {
        const myTabId = tabIdRef.current;
        const matchesTab = ev.tabId ? ev.tabId === myTabId : isActiveRef.current;
        if (!matchesTab) return;

        if (ev.type === 'overlay-snapshot') {
          if (typeof ev.dataUrl === 'string' && ev.dataUrl.startsWith('data:image/')) {
            setNativeSnapshotUrl(ev.dataUrl);
          }
          return;
        }
        if (ev.type === 'ad-blocked') {
          onBlockedAdRef.current?.(1, ev.host ? [ev.host] : undefined);
          return;
        }
        if (ev.type === 'audio-state') {
          onAudioStateChangeRef.current?.(Boolean(ev.hasAudio), myTabId);
          return;
        }
        if (ev.type === 'favicon-changed' && ev.favicon) {
          onSyncTabMetaRef.current?.(
            activeUrlRef.current,
            undefined,
            {
              canGoBack: nativeCanGoBackRef.current,
              canGoForward: nativeCanGoForwardRef.current,
              favicon: ev.favicon,
            },
            myTabId
          );
          return;
        }
        if (ev.type === 'url-changed' && ev.url) {
          const loadingFlag = typeof ev.isLoading === 'boolean' ? ev.isLoading : false;
          iframeLoadDoneRef.current = !loadingFlag;
          setIframeLoading(loadingFlag);
          if (!loadingFlag) setStalledNotice(false);

          if (ev.isSuccess === false && ev.errorStatus && ev.errorStatus !== 'OperationCanceled') {
            errorPageActiveRef.current = true;
            if (myTabId) {
              bridge.hideContent(myTabId);
            }
            setSiteError({
              kind: mapErrorCodeToKind(ev.errorStatus),
              errorCode: ev.errorStatus,
              url: String(ev.url || activeUrlRef.current),
            });
            return;
          }

          const nextUrl = unwrapWebRenderUrl(ev.url);
          if (typeof ev.canGoBack === 'boolean') nativeCanGoBackRef.current = ev.canGoBack;
          if (typeof ev.canGoForward === 'boolean') nativeCanGoForwardRef.current = ev.canGoForward;
          if (/^https?:\/\//i.test(nextUrl) && !/^https?:\/\/astravex\.local\b/i.test(nextUrl)) {
            if (ev.isSuccess === true) {
              errorPageActiveRef.current = false;
              setSiteError(null);
            }
            lastNativeNavUrlRef.current = normalizeComparableUrl(nextUrl);
            actualIframeUrlRef.current = nextUrl;
            skipExternalUrlSyncRef.current = nextUrl;
            lastSyncedOutUrlRef.current = nextUrl;
            activeUrlRef.current = nextUrl;
            setActiveUrl(nextUrl);
            onSyncTabMetaRef.current?.(
              nextUrl,
              ev.title || undefined,
              {
                canGoBack: nativeCanGoBackRef.current,
                canGoForward: nativeCanGoForwardRef.current,
                favicon: ev.favicon,
                isLoading: loadingFlag,
              },
              myTabId
            );
          }
          return;
        }
        if (ev.type === 'title-changed' && ev.title) {
          onSyncTabMetaRef.current?.(
            activeUrlRef.current,
            ev.title,
            {
              canGoBack: nativeCanGoBackRef.current,
              canGoForward: nativeCanGoForwardRef.current,
            },
            myTabId
          );
          return;
        }
        if (ev.type === 'history-state') {
          if (typeof ev.canGoBack === 'boolean') nativeCanGoBackRef.current = ev.canGoBack;
          if (typeof ev.canGoForward === 'boolean') nativeCanGoForwardRef.current = ev.canGoForward;
          if (typeof ev.isLoading === 'boolean') {
            setIframeLoading(ev.isLoading);
          }
          onSyncTabMetaRef.current?.(
            activeUrlRef.current,
            undefined,
            {
              canGoBack: nativeCanGoBackRef.current,
              canGoForward: nativeCanGoForwardRef.current,
              isLoading: ev.isLoading,
            },
            myTabId
          );
        }
      });

      return () => {
        unsubscribe();
      };
    }, [useNativeWebSurface]);

    useEffect(() => {
      if (!useNativeWebSurface || typeof window === 'undefined') return;
      const bridge = window.BrowserBridge;
      if (!bridge) return;
      const myTabId = tabIdRef.current;

      if (!isNativeVisible) {
        if (myTabId) {
          bridge.hideContent(myTabId);
        }
        return;
      }

      if (myTabId) {
        bridge.selectTab(myTabId, isSplitPane);
        bridge.setMuted(Boolean(isMutedRef.current), myTabId);
        bridge.setZoom(zoomLevelRef.current, myTabId);
      }

      let lastBoundsKey = '';
      let pendingBoundsRaf = 0;
      const sendBoundsNow = () => {
        pendingBoundsRaf = 0;
        const el = nativeContainerRef.current;
        if (!el || !isNativeVisibleRef.current) return;
        const rect = el.getBoundingClientRect();
        if (rect.width >= 20 && rect.height >= 20) {
          const rx = Math.round(rect.left);
          const ry = Math.round(rect.top);
          const rw = Math.round(rect.width);
          const rh = Math.round(rect.height);
          const key = `${rx}:${ry}:${rw}:${rh}:${isSplitPane ? 1 : 0}`;
          if (key === lastBoundsKey) return;
          lastBoundsKey = key;
          bridge.setBounds(rx, ry, rw, rh, myTabId, isSplitPane);
        }
      };
      const sendBounds = () => {
        if (pendingBoundsRaf) return;
        pendingBoundsRaf = window.requestAnimationFrame(sendBoundsNow);
      };

      const cleanUrl = unwrapWebRenderUrl(committedIframeUrl).replace(/[\r\n\x00-\x1f]/g, '').trim();
      const normUrl = normalizeComparableUrl(cleanUrl);
      const reloadChanged = lastNativeReloadKeyRef.current !== reloadKey;
      if (/^https?:\/\//i.test(cleanUrl) && (lastNativeNavUrlRef.current !== normUrl || reloadChanged)) {
        lastNativeNavUrlRef.current = normUrl;
        lastNativeReloadKeyRef.current = reloadKey;
        setIframeLoading(true);
        bridge.navigate(cleanUrl, myTabId, reloadChanged);
      }

      sendBoundsNow();
      const rafId = window.requestAnimationFrame(sendBoundsNow);
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sendBounds) : null;
      if (ro && nativeContainerRef.current) {
        ro.observe(nativeContainerRef.current);
      }
      window.addEventListener('resize', sendBounds, { passive: true });
      window.addEventListener('scroll', sendBounds, { capture: true, passive: true });

      return () => {
        window.cancelAnimationFrame(rafId);
        if (pendingBoundsRaf) window.cancelAnimationFrame(pendingBoundsRaf);
        ro?.disconnect();
        window.removeEventListener('resize', sendBounds);
        window.removeEventListener('scroll', sendBounds, true);
      };
    }, [useNativeWebSurface, isNativeVisible, isSplitPane, committedIframeUrl, reloadKey]);

    useEffect(() => {
      if (!isNativeWebView2) return;
      if (siteError && tabIdRef.current) {
        window.BrowserBridge?.hideContent(tabIdRef.current);
      }
      return () => {
        if (isNativeVisibleRef.current && tabIdRef.current) {
          window.BrowserBridge?.hideContent(tabIdRef.current);
        }
      };
    }, [isNativeWebView2, siteError]);

    useImperativeHandle(
      ref,
      () => ({
        goBack: goBackAction,
        goForward: goForwardAction,
        navigateTo: (targetUrl: string, title?: string) => {
          if (useNativeWebSurface && window.BrowserBridge) {
            const clean = unwrapWebRenderUrl(targetUrl);
            if (/^https?:\/\//i.test(clean)) {
              lastNativeNavUrlRef.current = normalizeComparableUrl(clean);
              setIframeLoading(true);
              window.BrowserBridge.navigate(clean, tabIdRef.current, true);
            }
          }
          navigateInternal(targetUrl, title || '', true, true);
        },
        reload: reloadAction,
        forwardRightClickAt: (cx: number, cy: number) => {
          try {
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'vortex-forward-contextmenu', clientX: cx, clientY: cy },
              '*'
            );
          } catch {}
        },
        trimMemory: async () => {
          lastSnapshotAtRef.current.clear();
          try {
            iframeRef.current?.contentWindow?.postMessage({ type: 'vortex-trim-memory' }, '*');
          } catch {}
        },
        findInPage: async (q: string, backwards = false) => {
          const win = iframeRef.current?.contentWindow as any;
          if (win && typeof win.find === 'function') {
            if (!q) {
              win.getSelection?.()?.removeAllRanges();
              return false;
            }
            return Boolean(win.find(q, false, backwards, true, false, false, false));
          }
          if (typeof (window as any).find === 'function') {
            return Boolean((window as any).find(q, false, backwards, true, false, false, false));
          }
          return false;
        },
        evalInPage: async (expression: string) => {
          try {
            const win = iframeRef.current?.contentWindow as any;
            if (win && typeof win.eval === 'function') {
              const val = win.eval(expression);
              const output =
                val !== undefined
                  ? typeof val === 'object'
                    ? JSON.stringify(val, null, 2)
                    : String(val)
                  : 'undefined';
              return { ok: true, output: output.slice(0, 12000) };
            }
            const localVal = Function(`"use strict"; return (${expression})`)();
            return {
              ok: true,
              output:
                typeof localVal === 'object'
                  ? JSON.stringify(localVal, null, 2)
                  : String(localVal),
            };
          } catch (e: any) {
            return { ok: false, error: e?.message || 'Evaluation failed' };
          }
        },
        getDomSnapshot: async () => {
          try {
            const doc = iframeRef.current?.contentDocument || document;
            const html = doc.documentElement?.outerHTML || '';
            return {
              url: activeUrl,
              title: doc.title || friendlySite.name,
              doctype: doc.doctype ? `<!DOCTYPE ${doc.doctype.name}>` : '<!DOCTYPE html>',
              outerHTML: html.slice(0, 45000),
              truncated: html.length > 45000,
              stats: {
                elements: doc.querySelectorAll('*').length,
                scripts: doc.scripts.length,
                stylesheets: doc.styleSheets.length,
                images: doc.images.length,
                links: doc.links.length,
              },
            };
          } catch {
            return null;
          }
        },
        getStorageSnapshot: async () => {
          const ls: Array<{ key: string; value: string }> = [];
          const ss: Array<{ key: string; value: string }> = [];
          const cookies: Array<{ name: string; value: string; domain: string }> = [];
          try {
            const win = iframeRef.current?.contentWindow || window;
            const doc = iframeRef.current?.contentDocument || document;
            if (doc.cookie) {
              for (const part of doc.cookie.split(';')) {
                const eq = part.indexOf('=');
                if (eq > 0) {
                  cookies.push({
                    name: part.slice(0, eq).trim(),
                    value: part.slice(eq + 1).trim(),
                    domain: new URL(activeUrl).hostname,
                  });
                }
              }
            }
            for (let i = 0; i < Math.min(win.localStorage.length, 60); i++) {
              const k = win.localStorage.key(i);
              if (k) ls.push({ key: k, value: String(win.localStorage.getItem(k) || '').slice(0, 300) });
            }
            for (let i = 0; i < Math.min(win.sessionStorage.length, 60); i++) {
              const k = win.sessionStorage.key(i);
              if (k) ss.push({ key: k, value: String(win.sessionStorage.getItem(k) || '').slice(0, 300) });
            }
          } catch {}
          return { cookies, localStorage: ls, sessionStorage: ss };
        },
        deleteCookie: async (name: string) => {
          try {
            const doc = iframeRef.current?.contentDocument || document;
            doc.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
          } catch {}
        },
        removeStorageKey: async (kind: 'local' | 'session', key: string) => {
          try {
            const win = iframeRef.current?.contentWindow || window;
            const store = kind === 'session' ? win.sessionStorage : win.localStorage;
            store?.removeItem(key);
          } catch {}
        },
        getPerformanceMetrics: async () => {
          try {
            const win = (iframeRef.current?.contentWindow || window) as any;
            const doc = iframeRef.current?.contentDocument || document;
            const mem = win.performance?.memory;
            const metrics: Array<{ name: string; value: number }> = [
              { name: 'Nodes', value: doc.querySelectorAll('*').length },
              { name: 'Documents', value: 1 },
            ];
            if (mem) {
              metrics.push({ name: 'JSHeapUsedSize', value: Number(mem.usedJSHeapSize || 0) });
              metrics.push({ name: 'JSHeapTotalSize', value: Number(mem.totalJSHeapSize || 0) });
            }
            return metrics;
          } catch {
            return [];
          }
        },
        runPlugin: (pluginId: string, enabled?: boolean) => {
          try {
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'vortex-run-plugin', pluginId, enabled },
              '*'
            );
          } catch {}
        },
      }),
      [activeUrl, friendlySite.name, useNativeWebSurface, navigateInternal, goBackAction, goForwardAction, reloadAction]
    );

    const verifyNet = async () => {
      setCheckingNet(true);
      setSiteError(null);
      errorPageActiveRef.current = false;
      try {
        if (onCheckConnection) await onCheckConnection();
      } finally {
        setCheckingNet(false);
      }
    };

    const effectiveShieldHostAllowed = useMemo(() => {
      if (!shieldSettings?.allowlist?.length) return false;
      try {
        const clean = unwrapWebRenderUrl(committedIframeUrl || url);
        if (!/^https?:\/\//i.test(clean)) return false;
        const h = new URL(clean).hostname.replace(/^www\./i, '').toLowerCase();
        return shieldSettings.allowlist.some(
          (a) => a.toLowerCase() === h || h.endsWith('.' + a.toLowerCase())
        );
      } catch {
        return false;
      }
    }, [committedIframeUrl, url, shieldSettings?.allowlist]);
    const effShieldOn = Boolean(shieldEnabled && (shieldSettings ? shieldSettings.enabled : true) && !effectiveShieldHostAllowed);
    const effBlockAds = effShieldOn && (shieldSettings ? shieldSettings.blockAds : true);
    const effBlockPopups = effShieldOn && (shieldSettings ? shieldSettings.blockPopups : true);
    const effBlockTrackers = effShieldOn && (shieldSettings ? shieldSettings.blockTrackers : true) && Boolean(activeEngine.trackerShield);
    const effCosmetic = effShieldOn && (shieldSettings ? shieldSettings.cosmeticFilter : true);
    const effShieldLevel = shieldSettings?.level === 'standard' ? 'medium' : 'high';

    const proxySettingsSigRef = useRef<string | null>(null);
    const proxySettingsSig = `${effShieldOn ? 1 : 0}${effBlockAds ? 1 : 0}${effBlockPopups ? 1 : 0}${effBlockTrackers ? 1 : 0}${effCosmetic ? 1 : 0}${effShieldLevel}|${activeDesktopMode ? 1 : 0}|${vpnEnabled ? 1 : 0}|${vpnRegion || ''}|${vpnTier || ''}|${language || ''}|${activeEngine.engineFamily || 'gecko'}|${activeEngine.pinnedUserAgent || ''}|${activeEngine.platform || ''}|${activeEngine.vendor || ''}|${activeEngine.selfLinkAutoBuild === false ? 0 : 1}|${activeEngine.gpuCompositor ? 1 : 0}|${activeEngine.kineticScroll ? 1 : 0}|${activeEngine.frameIsolation ? 1 : 0}|${activeEngine.jsSandbox ? 1 : 0}|${activeEngine.htmlCodeParser ? 1 : 0}|${activeEngine.h264HardwareDecode ? 1 : 0}|${activeEngine.screenProfile || ''}|${activeEngine.acceptLanguage || ''}|${smartPerformance ? 1 : 0}|${lowPowerMotion ? 1 : 0}`;
    useEffect(() => {
      if (proxySettingsSigRef.current === null) {
        proxySettingsSigRef.current = proxySettingsSig;
        return;
      }
      if (proxySettingsSigRef.current === proxySettingsSig) return;
      proxySettingsSigRef.current = proxySettingsSig;
      const curActive = activeUrlRef.current;
      if (
        curActive &&
        normalizeComparableUrl(curActive) !== normalizeComparableUrl(committedIframeUrlRef.current)
      ) {
        committedIframeUrlRef.current = curActive;
        setCommittedIframeUrl(curActive);
      }
    }, [proxySettingsSig]);

    const isDarkRef = useRef(effectiveSiteIsDark);
    isDarkRef.current = effectiveSiteIsDark;

    const proxyIframeSrc = useMemo(() => {
      const cleanUrl = unwrapWebRenderUrl(committedIframeUrl).replace(/[\r\n\x00-\x1f]/g, '').trim();
      if (/^(?:blob:|data:)/i.test(cleanUrl) || isLocalFileLink(cleanUrl)) {
        return cleanUrl;
      }
      if (directEmbedState === 'direct' && !forceRepair) {
        return cleanUrl;
      }
      if (directEmbedState === 'checking' && !forceRepair) {
        return '';
      }
      // Keep /api/web-render query compact & RFC-clean so Cloud Run edge never rejects long/malformed URLs with HTTP 400
      let q = `/api/web-render?url=${encodeURIComponent(cleanUrl)}`;
      if (!effBlockAds) q += '&shield=0';
      else if (effShieldLevel === 'high') q += '&shieldLevel=high';
      if (!effBlockPopups) q += '&popups=0';
      if (!effCosmetic) q += '&cosmetic=0';
      if (!activeDesktopMode) q += '&desktopMode=0';
      if (!vpnEnabled) {
        q += '&vpn=0';
      } else {
        if (vpnRegion && vpnRegion !== 'auto') q += `&vpnRegion=${encodeURIComponent(vpnRegion)}`;
        if (vpnTier && vpnTier !== 'free') q += `&vpnTier=${encodeURIComponent(vpnTier)}`;
      }
      const curFontScale = Math.round(fontScaleRef.current);
      const curZoomLevel = Math.round(zoomLevelRef.current);
      if (curFontScale !== 100) q += `&fontScale=${curFontScale}`;
      if (curZoomLevel !== 100) q += `&displayScale=${curZoomLevel}`;
      if (!bigScreenModeRef.current) q += '&bigScreen=0';
      if (language && language !== 'ar') q += `&lang=${encodeURIComponent(language)}`;
      const activePcId = pcProfileIdRef.current || hardwareInfoRef.current?.hardwareHash || '';
      if (activePcId) q += `&pcId=${encodeURIComponent(activePcId)}`;
      if (devToolsOpenRef.current) q += '&devtools=1';
      const engineFamily =
        activeEngine.engineFamily === 'chromium'
          ? 'chromium'
          : activeEngine.engineFamily === 'webcore'
          ? 'webcore'
          : 'gecko';
      q += `&engine=${engineFamily}`;
      const customUa = (activeEngine.pinnedUserAgent || '').trim();
      if (customUa) {
        q += `&customUa=${encodeURIComponent(customUa)}`;
      }
      if (activeEngine.platform && activeEngine.platform.trim()) {
        q += `&platform=${encodeURIComponent(activeEngine.platform.trim())}`;
      }
      if (activeEngine.vendor && activeEngine.vendor.trim()) {
        q += `&vendor=${encodeURIComponent(activeEngine.vendor.trim())}`;
      }
      if (activeEngine.selfLinkAutoBuild === false) {
        q += '&selfBuild=0';
      }
      if (!activeEngine.gpuCompositor) q += '&gpu=0';
      if (!activeEngine.kineticScroll) q += '&kineticScroll=0';
      if (!activeEngine.frameIsolation) q += '&frameIsolation=0';
      if (!activeEngine.jsSandbox) q += '&jsSandbox=0';
      if (!activeEngine.htmlCodeParser) q += '&codeParser=0';
      if (!effBlockTrackers) q += '&trackerShield=0';
      if (!activeEngine.h264HardwareDecode) q += '&h264=0';
      if (activeEngine.screenProfile && activeEngine.screenProfile !== 'native' && (gameModeRef.current || activeEngine.screenProfile !== '1080p')) {
        q += `&screenProfile=${encodeURIComponent(activeEngine.screenProfile)}`;
      }
      if (activeEngine.acceptLanguage && activeEngine.acceptLanguage !== DEFAULT_ASTRAVEX_ENGINE_CONFIG.acceptLanguage) {
        q += `&acceptLang=${encodeURIComponent(activeEngine.acceptLanguage)}`;
      }
      if (forceRepair) q += '&repair=1';
      if (smartPerformance || lowPowerMotion) q += '&smartPerf=1';
      if (gameModeRef.current) {
        q += '&gameMode=1';
        const gOpt = gameOptimizeRef.current;
        if (gOpt?.serviceId) q += `&gameService=${encodeURIComponent(gOpt.serviceId)}`;
        if (gOpt?.resolution) q += `&gameRes=${encodeURIComponent(gOpt.resolution)}`;
        if (gOpt?.targetFps) q += `&gameFps=${gOpt.targetFps}`;
        if (gOpt && gOpt.keepEverythingBehind === false) q += '&gameBehind=0';
      }
      q += `&theme=${isDarkRef.current ? 'dark' : 'light'}`;
      if (reloadKey > 0) q += `&refresh=1&r=${reloadKey}`;
      return q;
    }, [committedIframeUrl, directEmbedState, effBlockAds, effBlockPopups, effBlockTrackers, effCosmetic, effShieldLevel, activeDesktopMode, vpnEnabled, vpnRegion, vpnTier, language, activeEngine, forceRepair, smartPerformance, lowPowerMotion, reloadKey]);

    useEffect(() => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'astravex-theme-sync', theme: effectiveSiteIsDark ? 'dark' : 'light' },
          '*'
        );
      } catch {}
    }, [effectiveSiteIsDark]);

    // Clear pending timers on unmount without wiping active iframe src
    useEffect(() => {
      return () => {
        clearPendingInFrameNav();
        if (snapshotTimerRef.current !== null) {
          window.clearTimeout(snapshotTimerRef.current);
          snapshotTimerRef.current = null;
        }
        if (softRefreshFallbackRef.current !== null) {
          window.clearTimeout(softRefreshFallbackRef.current);
          softRefreshFallbackRef.current = null;
        }
      };
    }, [clearPendingInFrameNav]);

    if (isLocalFileLink(activeUrl) && !isNativeWebView2) {
      const displayName = getLocalFileDisplayName(activeUrl);
      const isAr = language === 'ar';
      const handlePickLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const mime = (file.type || '').toLowerCase();
        const name = file.name || displayName || `file-${Date.now()}`;
        const isCodeOrText =
          (mime.startsWith('text/') && mime !== 'text/html') ||
          /\.(cpp|cc|cxx|c|h|hpp|py|js|jsx|ts|tsx|rs|go|java|php|rb|sql|json|xml|css|scss|md|txt|csv|yaml|yml|toml|ini|log|sh|bat|ps1)$/i.test(name);
        if (isCodeOrText) {
          try {
            const text = await file.text();
            const payload = { name, content: text.slice(0, 450000), ts: Date.now() };
            try { sessionStorage.setItem('astravex_dropped_code_v1', JSON.stringify(payload)); } catch {}
            window.dispatchEvent(new CustomEvent('astravex-dropped-code', { detail: payload }));
            onNavigateInternal?.('astravex://code');
            onNotify?.(isAr ? `تم فتح الملف في استوديو الأكواد: ${name}` : `Opened in Code Studio: ${name}`);
            return;
          } catch {}
        }
        const blobUrl = URL.createObjectURL(file);
        if (onNavigateInternal) {
          onNavigateInternal(blobUrl);
        } else {
          activeUrlRef.current = blobUrl;
          setActiveUrl(blobUrl);
          commitUrlToIframe(blobUrl, true);
        }
        onSyncTabMeta?.(blobUrl, name);
        onNotify?.(isAr ? `تم فتح الملف محليًا: ${name}` : `Opened local file: ${name}`);
      };

      return (
        <div
          dir={getLanguageDir(language)}
          className={`flex-1 w-full h-full flex items-center justify-center p-6 ${
            isDark ? 'bg-[#090d16] text-slate-100' : 'bg-[#f4f7fc] text-slate-900'
          }`}
        >
          <div className="astravex-app-panel max-w-lg w-full rounded-2xl p-6 sm:p-7 space-y-5 text-center">
            <div
              className={`w-14 h-14 mx-auto rounded-2xl border flex items-center justify-center ${
                isDark
                  ? 'bg-sky-500/15 border-sky-400/30 text-sky-400'
                  : 'bg-sky-50 border-sky-200 text-sky-600'
              }`}
            >
              <FolderOpen className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold tracking-tight">
                {isAr ? 'قارئ الملفات المحلية' : 'Local File Viewer'}
              </h2>
              <p className={`text-xs leading-6 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {isAr
                  ? 'تم التعرّف على رابط ملف محلي (file://). لأسباب الأمان داخل المتصفح العادي، اختر الملف مباشرة بالضغط على الزر أدناه لفتحه فوراً (HTML، PDF، صور، فيديو، صوت، أو أكواد).'
                  : 'Detected a local file link (file://). For browser security, select the file below to open it immediately (HTML, PDF, images, video, audio, or source code).'}
              </p>
            </div>
            <div
              dir="ltr"
              className={`rounded-xl border px-3.5 py-2.5 text-[11px] font-mono break-all text-left ${
                isDark
                  ? 'bg-black/35 border-white/12 text-sky-300'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {activeUrl}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <label className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors">
                <FolderOpen className="w-4 h-4" />
                <span>{isAr ? 'اختيار وفتح الملف الآن' : 'Choose & Open File'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => void handlePickLocalFile(e)}
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText(activeUrl);
                    onNotify?.(isAr ? 'تم نسخ مسار الملف' : 'File path copied');
                  } catch {}
                }}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isDark
                    ? 'bg-white/8 hover:bg-white/14 border-white/14 text-slate-100'
                    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isAr ? 'نسخ المسار' : 'Copy Path'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!effectiveOnline && !isDirectVideoMode && !/^(?:blob:|data:)/i.test(activeUrl) && !isLocalFileLink(activeUrl)) {
      if (cachedOfflinePage) {
        return (
          <div
            className={`flex-1 w-full h-full flex flex-col overflow-hidden ${
              isDark ? 'bg-[#070b18]' : 'bg-white'
            }`}
          >
            <div
              dir={getLanguageDir(language)}
              className="px-3.5 py-2 bg-emerald-950/90 border-b border-emerald-500/35 text-emerald-100 text-xs flex items-center justify-between gap-3 flex-wrap shrink-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold truncate">{cachedOfflinePage.title}</span>
                <span className="text-[11px] text-emerald-300/90 shrink-0">
                  {language === 'ar' ? '· نسخة محفوظة تعمل بدون إنترنت' : '· Saved Offline Snapshot'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void verifyNet()}
                disabled={checkingNet}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {checkingNet ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wifi className="w-3 h-3" />}
                <span>{language === 'ar' ? 'تحديث عند الاتصال' : 'Refresh Online'}</span>
              </button>
            </div>
            <iframe
              key={`offline-doc-${cachedOfflinePage.url}-${cachedOfflinePage.savedAt}`}
              srcDoc={cachedOfflinePage.html}
              title={cachedOfflinePage.title}
              className="w-full h-full flex-1 border-0 bg-white block"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-presentation allow-pointer-lock allow-orientation-lock"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; gamepad"
            />
          </div>
        );
      }

      return (
        <AstravexErrorScreen
          kind="offline"
          failedUrl={activeUrl}
          isDark={isDark}
          language={language}
          checking={checkingNet}
          checkingCache={checkingOfflineCache}
          onRetry={() => void verifyNet()}
          onGoHome={onNavigateInternal ? () => onNavigateInternal('astravex://home') : undefined}
          onNavigateInternal={onNavigateInternal}
          savedOfflineSites={savedOfflineSites}
          onOpenSavedSite={(siteUrl, siteTitle) => navigateInternal(siteUrl, siteTitle)}
          onDeleteSavedSite={(siteUrl) => {
            void deleteOfflineWebpage(siteUrl).then(() =>
              listOfflineWebpages().then(setSavedOfflineSites)
            );
          }}
          labels={{
            retry: t.retryBtn,
            videos: t.videoLibrary,
            games: t.games3d,
            messages: t.offlineMessages,
          }}
        />
      );
    }

    if (siteError) {
      return (
        <AstravexErrorScreen
          kind={siteError.kind}
          errorCode={siteError.errorCode}
          failedUrl={siteError.url || activeUrl}
          isDark={isDark}
          language={language}
          checking={checkingNet}
          onRetry={() => {
            setSiteError(null);
            errorPageActiveRef.current = false;
            reloadAction(true);
          }}
          onGoHome={onNavigateInternal ? () => onNavigateInternal('astravex://home') : undefined}
          onNavigateInternal={onNavigateInternal}
          savedOfflineSites={savedOfflineSites}
          onOpenSavedSite={(siteUrl, siteTitle) => navigateInternal(siteUrl, siteTitle)}
          labels={{
            retry: t.retryBtn,
            videos: t.videoLibrary,
            games: t.games3d,
            messages: t.offlineMessages,
          }}
        />
      );
    }

    // 1. Sleek Cinema Video Player for direct MP4 / HLS streams (lazy-loaded to keep hls.js off initial startup)
    if (isDirectVideoMode) {
      return (
        <Suspense
          fallback={
            <div className="flex-1 w-full h-full flex items-center justify-center bg-black text-slate-300 text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>{language === 'ar' ? 'جاري تشغيل المشغّل...' : 'Loading player...'}</span>
            </div>
          }
        >
          <LazyVortexCinemaPlayer
            sourceUrl={activeUrl}
            initialTitle={friendlySite.name}
            isOffline={!effectiveOnline}
            isMuted={isMuted}
            language={language}
            onOpenAsWebpage={() => setForceWebpageView(true)}
            onSelectVideoUrl={(nextUrl, nextTitle) => navigateInternal(nextUrl, nextTitle || '')}
          />
        </Suspense>
      );
    }

    // 2. Clean Full-Height Astravex Web Engine Viewport (zero focus-stealing scroll resets)
    return (
      <div
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onRequestContextMenuRef.current?.(e.clientX, e.clientY, e.clientX, e.clientY, {
            selectedText: window.getSelection()?.toString() || '',
          });
        }}
        className={`flex-1 w-full h-full flex flex-col overflow-hidden relative ${
          isDark ? 'bg-[#070b18]' : 'bg-white'
        }`}
      >
        <div
          ref={nativeContainerRef}
          className={`flex-1 w-full h-full relative overflow-hidden flex flex-col ${
            useNativeWebSurface
              ? isDark
                ? 'bg-[#0f172a]'
                : 'bg-slate-100'
              : isDark
              ? 'bg-[#070b18]'
              : 'bg-white'
          }`}
        >
          {useNativeWebSurface && nativeSnapshotUrl && (
            <img
              src={nativeSnapshotUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover object-top select-none pointer-events-none"
            />
          )}
          {iframeLoading && (
            <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-indigo-950/35 overflow-hidden z-20 pointer-events-none">
              <div className="h-full w-1/2 browser-loading-bar" />
            </div>
          )}

          {stalledNotice && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-950/95 text-slate-100 text-xs shadow-lg">
              <span className="font-semibold whitespace-nowrap">
                {language === 'ar' ? 'تعذّر فتح الصفحة — جرب الإصلاح عبر API' : 'Page stalled — try API Auto-Repair'}
              </span>
              {!forceRepair ? (
                <button
                  type="button"
                  onClick={() => {
                    setStalledNotice(false);
                    setCommittedIframeUrl(activeUrlRef.current);
                    committedIframeUrlRef.current = activeUrlRef.current;
                    setIframeLoading(true);
                    setForceRepair(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  {language === 'ar' ? 'إصلاح عبر API' : 'Auto-Repair API'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStalledNotice(false);
                    setIframeLoading(true);
                    setDirectEmbedState('direct');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  {language === 'ar' ? 'فتح مباشر' : 'Direct View'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIframeLoading(false);
                  setStalledNotice(false);
                }}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                ✕
              </button>
            </div>
          )}

          {!useNativeWebSurface && proxyIframeSrc && (
            <iframe
              key="astravex-web-viewport"
              name="astravex-web-viewport"
              ref={iframeRef}
              tabIndex={0}
              src={proxyIframeSrc}
              title={friendlySite.name}
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => {
                iframeLoadDoneRef.current = true;
                clearPendingInFrameNav();
                setIframeLoading(false);
                if (directEmbedState === 'direct') {
                  actualIframeUrlRef.current = activeUrlRef.current;
                } else {
                  actualIframeUrlRef.current = activeUrlRef.current;
                }
                let isDedicatedErrorOrSiteHttp = errorPageActiveRef.current || siteHttpErrorRef.current >= 400;
                try {
                  const frameDoc =
                    iframeRef.current?.contentDocument || iframeRef.current?.contentWindow?.document;
                  const docEl = frameDoc?.documentElement;
                  if (docEl?.getAttribute('data-ax-error-page') === '1') {
                    errorPageActiveRef.current = true;
                    isDedicatedErrorOrSiteHttp = true;
                    setStalledNotice(false);
                  } else if (docEl?.getAttribute('data-ax-site-http-error')) {
                    siteHttpErrorRef.current = Number(docEl.getAttribute('data-ax-site-http-error')) || 500;
                    isDedicatedErrorOrSiteHttp = true;
                    setStalledNotice(false);
                  } else if (
                    directEmbedState === 'bridge' &&
                    (!frameDoc || !frameDoc.body || frameDoc.body.innerHTML.trim() === '')
                  ) {
                    if (!forceRepair) {
                      setIframeLoading(true);
                      setForceRepair(true);
                    } else {
                      setStalledNotice(true);
                    }
                    return;
                  }
                } catch (secErr: any) {
                  if (secErr?.name === 'SecurityError' && !isDedicatedErrorOrSiteHttp && directEmbedState === 'bridge') {
                    // Same-origin /api/web-render threw SecurityError => frame navigated to error page!
                    errorPageActiveRef.current = true;
                    isDedicatedErrorOrSiteHttp = true;
                    setStalledNotice(false);
                    const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                    setSiteError({
                      kind: isOfflineNow ? 'offline' : 'generic',
                      errorCode: isOfflineNow ? 'ERR_INTERNET_DISCONNECTED' : 'ERR_CONNECTION_FAILED',
                      url: activeUrlRef.current,
                    });
                  }
                }
                if (isDedicatedErrorOrSiteHttp) {
                  setStalledNotice(false);
                  if (softRefreshFallbackRef.current !== null) {
                    window.clearTimeout(softRefreshFallbackRef.current);
                    softRefreshFallbackRef.current = null;
                  }
                  return;
                }
                setStalledNotice(false);
                if (softRefreshFallbackRef.current !== null) {
                  window.clearTimeout(softRefreshFallbackRef.current);
                  softRefreshFallbackRef.current = null;
                }
                if (directEmbedState === 'bridge') {
                  try {
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'vortex-apply-plugins', plugins: installedPluginsRef.current },
                      '*'
                    );
                    iframeRef.current?.contentWindow?.postMessage(
                      {
                        type: 'vortex-game-mode',
                        enabled: gameModeRef.current,
                        serviceId: gameOptimizeRef.current?.serviceId || 'custom-webgl',
                        resolution: gameOptimizeRef.current?.resolution || '1080p',
                        targetFps: gameOptimizeRef.current?.targetFps || 60,
                        keepBehind: gameOptimizeRef.current?.keepEverythingBehind ?? true,
                      },
                      '*'
                    );
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'vortex-devtools-state', enabled: devToolsOpenRef.current },
                      '*'
                    );
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'vortex-mute-tab', muted: isMutedRef.current },
                      '*'
                    );
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'vortex-freeze-tab', frozen: !isActiveRef.current },
                      '*'
                    );
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'astravex-theme-sync', theme: isDarkRef.current ? 'dark' : 'light' },
                      '*'
                    );
                  } catch {}
                }
                lastSyncedOutUrlRef.current = activeUrlRef.current;
                onSyncTabMetaRef.current?.(activeUrlRef.current, undefined, {
                  canGoBack: historyRef.current.idx > 0,
                  canGoForward: historyRef.current.idx < historyRef.current.stack.length - 1,
                }, tabIdRef.current);
              }}
              onError={() => {
                iframeLoadDoneRef.current = true;
                clearPendingInFrameNav();
                setIframeLoading(false);
                setStalledNotice(false);
                errorPageActiveRef.current = true;
                const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
                setSiteError({
                  kind: isOfflineNow ? 'offline' : 'generic',
                  errorCode: isOfflineNow ? 'ERR_INTERNET_DISCONNECTED' : 'ERR_CONNECTION_FAILED',
                  url: activeUrlRef.current,
                });
              }}
              className={`w-full h-full flex-1 border-0 block outline-none ${
                iframeLoading && isDark ? 'bg-[#070b18]' : 'bg-white'
              }`}
              sandbox={[
                sitePermissions?.scripts === 'deny' ? '' : 'allow-scripts',
                'allow-same-origin',
                'allow-forms',
                sitePermissions?.popups === 'deny' ? '' : 'allow-popups allow-popups-to-escape-sandbox',
                'allow-downloads',
                'allow-modals',
                'allow-presentation',
                'allow-pointer-lock',
                'allow-orientation-lock',
                'allow-storage-access-by-user-activation',
              ]
                .filter(Boolean)
                .join(' ')}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; display-capture; xr-spatial-tracking; gamepad; web-share"
              allowFullScreen
            />
          )}
        </div>
      </div>
    );
  }
);

WebBrowserViewBase.displayName = 'WebBrowserView';

export const WebBrowserView = React.memo(WebBrowserViewBase);
