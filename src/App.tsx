import React, { Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Tab,
  Bookmark,
  HistoryItem,
  DownloadItem,
  BrowserPlugin,
  VortexThemePreset,
  VortexSplitMode,
  VortexFlags,
  DEFAULT_VORTEX_FLAGS,
  AstravexEngineConfig,
  DEFAULT_ASTRAVEX_ENGINE_CONFIG,
  ASTRAVEX_CHROMIUM_DEFAULT_VERSION,
  ASTRAVEX_CHROMIUM_PRESET,
  AstravexHostEngineChoice,
  VortexAccountProfile,
  SiteInstallSupport,
  DevToolsConsoleEntry,
  DevToolsNetworkEntry,
  VortexMemorySaverMode,
  AppLanguage,
  VortexVpnRegion,
  VortexVpnTier,
  ScaleMode,
  PermissionKind,
  PermissionPolicy,
  VortexPermissionsConfig,
  SitePermissionKey,
  SitePermissionsMap,
  StoreThemeItem,
  ThemePermissions,
  WorkspaceId,
  ASTRAVEX_WORKSPACES,
  OmniboxSize,
  SearchEngineProvider,
  SEARCH_ENGINE_PROVIDERS,
  buildSearchEngineUrl,
  WebCorePerformanceTelemetry,
  ShieldProtectionSettings,
  DEFAULT_SHIELD_SETTINGS,
  AstravexStudioConfig,
  DEFAULT_ASTRAVEX_STUDIO_CONFIG,
  GameOptimizeRuntimeOptions,
  CLOUD_SERVICE_OPTIMIZE_PROFILES,
  matchCloudServiceByUrl,
} from './types';
import {
  StudioFullPreset,
  applyStudioConfigToDom,
  loadStudioConfig,
  playStudioUiClick,
  saveStudioConfig,
} from './lib/studioEngine';
import { applySmartPerformanceRocketProfile, getRocketConfig, subscribeRocketStats } from './lib/rocketEngine';
import { startAutoPerfGuard } from './lib/autoPerfGuard';
import type { PowerToolsTab } from './components/PowerToolsDrawer';
import { DEFAULT_PLUGINS, getFriendlySiteName } from './data/pluginsAndSites';
import { DEFAULT_WALLPAPER_URL } from './data/themes';
import { computeDeviceSpeedProfile } from './lib/deviceFingerprint';
import { recordWatchInterest } from './lib/watchHistory';
import { getLanguageDir, getTranslations } from './lib/i18n';
import {
  loadLocalNetCredits,
  NetCreditsState,
  syncServerNetCredits,
} from './lib/netCredits';
import { detectPlatformProfile, isMobileDeviceBlocked } from './lib/devicePolicy';
import {
  normalizeVortexInternalUrl,
  looksLikeNavigableUrl,
  isLocalFileLink,
  normalizeLocalFileUrl,
  getLocalFileDisplayName,
  normalizeNavigableUrl,
} from './lib/urlUtils';
import { listOfflineWebpages } from './lib/offlineStore';
import { ensurePcImageHostPolicies, setPcImageAssistClientId } from './lib/pcImageAssist';
import { focusAudioEngine } from './lib/focusAudioEngine';
import { deriveWebCoreConfig } from './lib/astravexEngineBuilder';
import {
  BrowserBridgeHandlers,
  WEBVIEW2_PACKAGE_META,
  detectNativeBridgeRuntime,
  getPreferredHostEngine,
  installBrowserBridge,
  setPreferredHostEngine,
  syncFlagsToNativeEngine,
} from './lib/browserBridge';
import {
  scheduleIdleJsonPersist,
  toMonomorphicBookmarks,
  toMonomorphicCompactTabs,
  toMonomorphicHistory,
  toMonomorphicPlugins,
} from './lib/fastPersist';
import {
  ASTRAVEX_NEWS_LAST_SHOWN_KEY,
  CHROME_WEB_STORE_URL,
  DEFAULT_PERMISSIONS_CONFIG,
  EMPTY_TRACKERS,
  PORTAL_CHALLENGE_STORAGE_KEY,
  getTitleForInternalUrl,
  normalizeWallpaperValue,
  resolveModeFromUrl,
} from './lib/appHelpers';
import { useDownloadsManager } from './hooks/useDownloadsManager';
import { useVaultAuth } from './hooks/useVaultAuth';
import { useAssistantController } from './hooks/useAssistantController';
import { PcSmartImage } from './components/PcSmartImage';
import { BrowserHeader } from './components/BrowserHeader';
import { TabPaneContent } from './components/TabPaneContent';
import {
  AppWallpaperBackdrop,
  DefaultBrowserBanner,
  DownloadShelfBar,
  FindInPageBar,
  FirstRunEngineModal,
  GlobalDropOverlay,
  IosInstallHelpModal,
  OfflineStatusBanner,
  ScreenSharePipStudio,
  VaultTrustPromptModal,
} from './components/AppOverlays';
import { DownloadFlyOverlay } from './components/DownloadFlyOverlay';
import { triggerDownloadFly } from './lib/downloadFly';
import {
  WebBrowserView,
  WebBrowserViewHandle,
  InstalledChromeExtensionPayload,
} from './components/WebBrowserView';
import { VortexContextMenu, ContextMenuState } from './components/VortexContextMenu';
import type { ContextMenuPopupPayload } from './components/AxNativePopupHost';
import { ClickRippleOverlay } from './components/ClickRippleOverlay';
import type { ActivePermissionPrompt } from './components/PermissionPromptModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { OfflineIndicator } from './components/PWAInstallButton';
import {
  X,
  Home,
  Bookmark as BookmarkIcon,
  History as HistoryIcon,
  Download,
  Puzzle,
  Settings,
  Columns2,
  ArrowLeftRight,
  Globe,
  Minimize2,
  Sparkles,
  Wrench,
  Command,
  Volume2,
  VolumeX,
  Zap,
  ExternalLink,
  Lock,
  RotateCw,
  Wand2,
} from 'lucide-react';

const DevToolsPanel = React.lazy(() => import('./components/DevToolsPanel').then((m) => ({ default: m.DevToolsPanel })));
const PermissionPromptModal = React.lazy(() => import('./components/PermissionPromptModal').then((m) => ({ default: m.PermissionPromptModal })));
const CopilotSidebar = React.lazy(() => import('./components/CopilotSidebar').then((m) => ({ default: m.CopilotSidebar })));
const SpotlightGuideOverlay = React.lazy(() => import('./components/SpotlightGuideOverlay').then((m) => ({ default: m.SpotlightGuideOverlay })));
const CommandPalette = React.lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const ReaderModeModal = React.lazy(() => import('./components/ReaderModeModal').then((m) => ({ default: m.ReaderModeModal })));
const PowerToolsDrawer = React.lazy(() => import('./components/PowerToolsDrawer').then((m) => ({ default: m.PowerToolsDrawer })));
const WebCorePerformanceWidget = React.lazy(() => import('./components/WebCorePerformanceWidget').then((m) => ({ default: m.WebCorePerformanceWidget })));

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vortex_is_dark_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('vortex_language_v2') as AppLanguage | null;
      if (saved) return saved;
      const supported: AppLanguage[] = ['ar', 'en', 'fr', 'es', 'de', 'tr', 'ru', 'zh', 'ja', 'ko', 'pt', 'it', 'hi', 'id', 'ur', 'fa', 'nl', 'pl', 'uk', 'vi', 'th'];
      const navLang = (typeof navigator !== 'undefined' ? navigator.language : 'ar').toLowerCase().split('-')[0] as AppLanguage;
      return supported.includes(navLang) ? navLang : 'ar';
    } catch {
      return 'ar';
    }
  });
  const t = getTranslations(language);
  const isAr = language === 'ar';
  const languageRef = useRef(language);
  languageRef.current = language;
  const tRef = useRef(t);
  tRef.current = t;
  const [themePreset, setThemePreset] = useState<VortexThemePreset>(() => {
    try {
      return (localStorage.getItem('vortex_theme_preset') as VortexThemePreset) || 'indigo';
    } catch {
      return 'indigo';
    }
  });
  const [wallpaper, setWallpaper] = useState<string>(() => {
    try {
      return normalizeWallpaperValue(localStorage.getItem('vortex_wallpaper'));
    } catch {
      return DEFAULT_WALLPAPER_URL;
    }
  });
  const lastVisibleWallpaperRef = useRef<string>(
    (() => {
      try {
        const savedVisible = normalizeWallpaperValue(
          localStorage.getItem('astravex_last_visible_wallpaper_v1')
        );
        if (savedVisible && savedVisible !== 'none') return savedVisible;
      } catch {}
      return DEFAULT_WALLPAPER_URL;
    })()
  );
  const [splitMode, setSplitMode] = useState<VortexSplitMode>(() => {
    try {
      const saved = localStorage.getItem('vortex_split_mode') as VortexSplitMode | null;
      return saved === 'pc_boost' || saved === 'browser_lite' || saved === 'balanced'
        ? saved
        : 'auto';
    } catch {
      return 'auto';
    }
  });
  const platformProfile = React.useMemo(() => detectPlatformProfile(), []);
  const [desktopMode, setDesktopMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vortex_desktop_mode');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return detectPlatformProfile().recommendDesktopMode;
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('vortex_desktop_mode', String(desktopMode));
    } catch {}
  }, [desktopMode]);
  const [smartPerformance, setSmartPerformance] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('astravex_smart_performance_v1');
      if (saved === '0' || saved === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });
  const [memorySaverMode, setMemorySaverMode] = useState<VortexMemorySaverMode>(() => {
    try {
      const saved = localStorage.getItem('vortex_memory_saver_mode') as VortexMemorySaverMode | null;
      if (saved === 'off' || saved === 'balanced' || saved === 'maximum') return saved;
      const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
      const ram = Number(nav?.deviceMemory || 6);
      return ram < 6 ? 'maximum' : 'balanced';
    } catch {
      return 'balanced';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('vortex_memory_saver_mode', memorySaverMode);
    } catch {}
  }, [memorySaverMode]);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [popupWindow, setPopupWindow] = useState<{ url: string; title: string; key: number } | null>(null);
  const [splitRatio, setSplitRatio] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('astravex_split_ratio_v1'));
      return Number.isFinite(saved) && saved >= 25 && saved <= 75 ? saved : 50;
    } catch {
      return 50;
    }
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [splitUrlInput, setSplitUrlInput] = useState<string>('');
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [vpnEnabled, setVpnEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vortex_vpn_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [vpnRegion, setVpnRegion] = useState<VortexVpnRegion>(() => {
    try {
      const saved = localStorage.getItem('vortex_vpn_region') as VortexVpnRegion | null;
      return saved && ['auto', 'de', 'nl', 'us', 'jp', 'uk'].includes(saved) ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [vpnTier, setVpnTier] = useState<VortexVpnTier>(() => {
    try {
      return localStorage.getItem('vortex_vpn_tier') === 'pro' ? 'pro' : 'free';
    } catch {
      return 'free';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('vortex_vpn_enabled', String(vpnEnabled));
      localStorage.setItem('vortex_vpn_region', vpnRegion);
      localStorage.setItem('vortex_vpn_tier', vpnTier);
    } catch {}
  }, [vpnEnabled, vpnRegion, vpnTier]);
  const [flags, setFlags] = useState<VortexFlags>(() => {
    try {
      const saved = localStorage.getItem('vortex_flags');
      return saved ? { ...DEFAULT_VORTEX_FLAGS, ...JSON.parse(saved), gameMode: false } : DEFAULT_VORTEX_FLAGS;
    } catch {
      return DEFAULT_VORTEX_FLAGS;
    }
  });
  const [engineConfig, setEngineConfig] = useState<AstravexEngineConfig>(() => {
    try {
      const saved = localStorage.getItem('astravex_webcore_config_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return deriveWebCoreConfig(DEFAULT_ASTRAVEX_ENGINE_CONFIG, parsed || {});
      }
    } catch {}
    return DEFAULT_ASTRAVEX_ENGINE_CONFIG;
  });
  useEffect(() => {
    try {
      localStorage.setItem('astravex_webcore_config_v1', JSON.stringify(engineConfig));
    } catch {}
  }, [engineConfig]);
  const [gameOptimize, setGameOptimize] = useState<GameOptimizeRuntimeOptions>(() => {
    try {
      const saved = localStorage.getItem('astravex_game_optimize_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.serviceId) return parsed as GameOptimizeRuntimeOptions;
      }
    } catch {}
    const custom = CLOUD_SERVICE_OPTIMIZE_PROFILES['custom-webgl'];
    return {
      serviceId: custom.id,
      serviceName: custom.name,
      engine1Family: custom.engine1Family,
      engine2Isolated: true,
      resolution: '720p',
      targetFps: custom.defaultFps,
      keepEverythingBehind: custom.keepEverythingBehind,
      streamMode: custom.streamMode,
      webglFallback: true,
    };
  });
  useEffect(() => {
    try {
      localStorage.setItem('astravex_game_optimize_v1', JSON.stringify(gameOptimize));
    } catch {}
  }, [gameOptimize]);
  const [hostEngineChoice, setHostEngineChoice] = useState<AstravexHostEngineChoice | null>(() => {
    const saved = getPreferredHostEngine();
    if (saved) return saved;
    // In Web / PWA mode launch directly into the app without blocking first-run WebView2 runtime prompts
    return detectNativeBridgeRuntime() === 'web-preview' ? 'chromium' : null;
  });
  const [busyHostEngineChoice, setBusyHostEngineChoice] =
    useState<AstravexHostEngineChoice | null>(null);
  const [chromiumInfo, setChromiumInfo] = useState<{ version: string; live: boolean } | null>(null);
  useEffect(() => {
    if (typeof window !== 'undefined' && Boolean((window as any).chrome?.webview)) return;
    let active = true;
    fetch('/api/chromium/status', { signal: AbortSignal.timeout(5500) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.ok) {
          setChromiumInfo({
            version: String(data.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION),
            live: Boolean(data.live),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [searchEngine, setSearchEngine] = useState<SearchEngineProvider>(() => {
    try {
      const raw = localStorage.getItem('vortex_search_engine_v4');
      if (
        raw === 'astravex' ||
        raw === 'google' ||
        raw === 'duckduckgo' ||
        raw === 'brave' ||
        raw === 'startpage'
      ) {
        return raw;
      }
    } catch {}
    return 'google';
  });
  const searchEngineRef = useRef<SearchEngineProvider>(searchEngine);
  useEffect(() => {
    searchEngineRef.current = searchEngine;
    try {
      localStorage.setItem('vortex_search_engine_v4', searchEngine);
    } catch {}
  }, [searchEngine]);
  const [downloadSpeedLimitKbps, setDownloadSpeedLimitKbps] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem('vortex_dl_limit_kbps') || 0);
      return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : 0;
    } catch {
      return 0;
    }
  });

  const [showBookmarksBar, setShowBookmarksBar] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1366
  );
  const [fontScaleMode, setFontScaleMode] = useState<ScaleMode>(() => {
    try {
      return localStorage.getItem('vortex_font_scale_mode_v1') === 'custom' ? 'custom' : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [customFontScale, setCustomFontScale] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem('vortex_custom_font_scale_v1') || 100);
      return Number.isFinite(n) ? Math.min(175, Math.max(75, Math.round(n))) : 100;
    } catch {
      return 100;
    }
  });
  const [displayScaleMode, setDisplayScaleMode] = useState<ScaleMode>(() => {
    try {
      return localStorage.getItem('vortex_display_scale_mode_v1') === 'custom' ? 'custom' : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [customDisplayScale, setCustomDisplayScale] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem('vortex_custom_display_scale_v1') || 100);
      return Number.isFinite(n) ? Math.min(225, Math.max(60, Math.round(n))) : 100;
    } catch {
      return 100;
    }
  });
  const [bigScreenMode, setBigScreenMode] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('vortex_big_screen_mode_v1');
      return raw === null ? true : raw === '1';
    } catch {
      return true;
    }
  });
  const [lowPowerMotion, setLowPowerMotion] = useState<boolean>(() => {
    try {
      const migrated = localStorage.getItem('astravex_fx_unlock_v15_done');
      const saved = localStorage.getItem('vortex_low_power_motion_v1');
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!migrated) {
        localStorage.setItem('astravex_fx_unlock_v15_done', '1');
        if (!reduced) {
          localStorage.setItem('vortex_low_power_motion_v1', 'false');
          localStorage.setItem('vortex_animated_wallpaper_v1', '1');
          return false;
        }
      }
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      const nav = navigator as any;
      const saveData = Boolean(nav.connection?.saveData);
      return saveData || reduced;
    } catch {
      return false;
    }
  });
  const [netDownlinkMbps, setNetDownlinkMbps] = useState<number>(() => {
    try {
      const dl = Number((navigator as any)?.connection?.downlink || 0);
      return Number.isFinite(dl) && dl > 0 ? dl : 25;
    } catch {
      return 25;
    }
  });
  const [permissionPolicies, setPermissionPolicies] = useState<VortexPermissionsConfig>(() => {
    try {
      const saved = localStorage.getItem('vortex_permissions_v1');
      if (saved) {
        return { ...DEFAULT_PERMISSIONS_CONFIG, ...JSON.parse(saved) };
      }
    } catch {}
    return DEFAULT_PERMISSIONS_CONFIG;
  });

  const autoFontScale = viewportWidth < 768 ? 95 : viewportWidth >= 1920 ? 112 : 100;
  const fontScale = fontScaleMode === 'auto' ? autoFontScale : customFontScale;

  const autoDisplayScale =
    bigScreenMode && viewportWidth >= 1920
      ? 125
      : bigScreenMode && viewportWidth >= 1400
      ? 115
      : viewportWidth >= 1024
      ? 100
      : 95;
  const displayScale = displayScaleMode === 'auto' ? autoDisplayScale : customDisplayScale;
  const [defaultBrowserDismissed, setDefaultBrowserDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vortex_default_browser_banner_v1') === '1';
    } catch {
      return false;
    }
  });

  const [findBarOpen, setFindBarOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [toastClosing, setToastClosing] = useState(false);
  const [toastSeq, setToastSeq] = useState(0);
  const [closingTabIds, setClosingTabIds] = useState<string[]>([]);
  const closingTabSetRef = useRef<Set<string>>(new Set());
  const [winAnimState, setWinAnimState] = useState<'idle' | 'minimizing' | 'maximizing' | 'closing' | 'restoring'>('idle');
  const [winOverlay, setWinOverlay] = useState<'none' | 'minimized' | 'closed'>('none');
  const [siteThemeOverrides, setSiteThemeOverrides] = useState<Record<string, 'auto' | 'dark' | 'light'>>(() => {
    try {
      const saved = localStorage.getItem('astravex_site_themes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  useEffect(() => {
    try {
      localStorage.setItem('astravex_site_themes_v1', JSON.stringify(siteThemeOverrides));
    } catch {}
  }, [siteThemeOverrides]);
  const [activeStoreTheme, setActiveStoreTheme] = useState<StoreThemeItem | null>(() => {
    try {
      const saved = localStorage.getItem('vortex_store_theme_v1');
      return saved ? (JSON.parse(saved) as StoreThemeItem) : null;
    } catch {
      return null;
    }
  });
  const [animatedWallpaper, setAnimatedWallpaper] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vortex_animated_wallpaper_v1');
      if (saved === null) return true;
      return saved === '1';
    } catch {
      return true;
    }
  });
  const [transparencyLevel, setTransparencyLevel] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('vortex_transparency_level_v1');
      if (raw === null) return 26;
      const n = Number(raw);
      return Number.isFinite(n) ? Math.min(85, Math.max(0, Math.round(n))) : 26;
    } catch {
      return 26;
    }
  });
  const [glassBlurEnabled, setGlassBlurEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('vortex_glass_blur_v1');
      return raw === '1';
    } catch {
      return false;
    }
  });
  const [themePermissions, setThemePermissions] = useState<ThemePermissions>(() => {
    try {
      const saved = localStorage.getItem('vortex_theme_permissions_v1');
      if (saved) {
        return {
          allowWallpaperChange: true,
          allowAnimatedWallpaper: true,
          allowTransparency: true,
          allowBlur: true,
          allowCustomAccent: true,
          allowReset: true,
          ...JSON.parse(saved),
        };
      }
    } catch {}
    return {
      allowWallpaperChange: true,
      allowAnimatedWallpaper: true,
      allowTransparency: true,
      allowBlur: true,
      allowCustomAccent: true,
      allowReset: true,
    };
  });
  const [customThemeColors, setCustomThemeColors] = useState<{
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('vortex_custom_theme_colors_v1');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [studioConfig, setStudioConfig] = useState<AstravexStudioConfig>(() => loadStudioConfig());

  useEffect(() => {
    saveStudioConfig(studioConfig);
    applyStudioConfigToDom(studioConfig);
  }, [studioConfig]);

  useEffect(() => {
    if (!studioConfig.uiClickSounds) return;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, [role="button"], input[type="range"], input[type="checkbox"]')) {
        playStudioUiClick();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [studioConfig.uiClickSounds]);

  const [blockedCount, setBlockedCount] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [manualOffline, setManualOffline] = useState<boolean>(false);
  const effectiveIsOnline = isOnline && !manualOffline;
  const [netCredits, setNetCredits] = useState<NetCreditsState>(() => loadLocalNetCredits());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [omniboxSize, setOmniboxSize] = useState<OmniboxSize>(() => {
    try {
      const saved = localStorage.getItem('astravex_omnibox_size_v1');
      if (saved === 'compact' || saved === 'comfortable' || saved === 'wide') return saved;
    } catch {}
    return 'wide';
  });
  const [autoRefreshMap, setAutoRefreshMap] = useState<Record<string, number>>({});
  const autoRefreshLastTickRef = useRef<Map<string, number>>(new Map());
  const [rocketGpuEffects, setRocketGpuEffects] = useState<boolean>(() => getRocketConfig().gpuEffects);
  const { isInstallable: pwaInstallable, isInstalled: isInstalledPwa, isIOS, install: installPwa } =
    usePWAInstall();
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);
  const [standaloneAppMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.search.includes('standalone=1') ||
      window.matchMedia?.('(display-mode: standalone)').matches === true
    );
  });

  const webViewRef = useRef<WebBrowserViewHandle | null>(null);
  const webViewHandlesRef = useRef<Map<string, WebBrowserViewHandle>>(new Map());
  const webViewRefSettersRef = useRef<Map<string, (h: WebBrowserViewHandle | null) => void>>(new Map());
  const activeTabIdRef = useRef<string>('');
  const omniboxInputRef = useRef<HTMLInputElement>(null);
  const handleNavigateRef = useRef<(url: string, explicitTitle?: string, favicon?: string) => Promise<void>>(
    async () => {}
  );

  useEffect(() => {
    ensurePcImageHostPolicies();
  }, []);

  useEffect(() => {
    const onCreditsEvt = (e: Event) => {
      const detail = (e as CustomEvent<NetCreditsState>).detail;
      if (detail) setNetCredits(detail);
    };
    window.addEventListener('astravex-net-credits-updated', onCreditsEvt);
    if (effectiveIsOnline) {
      void syncServerNetCredits().then(setNetCredits);
    }
    return () => window.removeEventListener('astravex-net-credits-updated', onCreditsEvt);
  }, [effectiveIsOnline]);

  const [closedTabs, setClosedTabs] = useState<Tab[]>([]);
  const [siteInstallSupport, setSiteInstallSupport] = useState<SiteInstallSupport | null>(null);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const recentActivityRef = useRef<string[]>([]);
  const pushActivity = useCallback((entry: string) => {
    const cleanEntry = String(entry || '').trim();
    if (!cleanEntry) return;
    const stamp = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    recentActivityRef.current = [`[${stamp}] ${cleanEntry}`, ...recentActivityRef.current].slice(0, 14);
  }, []);
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>(() => {
    try {
      const saved = localStorage.getItem('astravex_active_workspace_v1') as WorkspaceId | null;
      if (saved && ASTRAVEX_WORKSPACES.some((w) => w.id === saved)) return saved;
    } catch {}
    return 'general';
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [readerModeOpen, setReaderModeOpen] = useState(false);
  const [powerToolsOpen, setPowerToolsOpen] = useState(false);
  const [powerToolsTab, setPowerToolsTab] = useState<PowerToolsTab>('notes');
  const [perfMonitorOpen, setPerfMonitorOpen] = useState(false);
  const [webCoreTelemetry, setWebCoreTelemetry] = useState<WebCorePerformanceTelemetry | null>(null);
  const [localAccountNickname, setLocalAccountNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('astravex_account_nickname_v1') || '';
    } catch {
      return '';
    }
  });
  const devToolsOpenRef = useRef<boolean>(false);
  devToolsOpenRef.current = devToolsOpen;
  const [devToolsDock, setDevToolsDock] = useState<'bottom' | 'right'>('bottom');
  const [consoleLogs, setConsoleLogs] = useState<DevToolsConsoleEntry[]>([]);
  const [networkLogs, setNetworkLogs] = useState<DevToolsNetworkEntry[]>([]);
  const [liveFps, setLiveFps] = useState(0);
  const [screenShareStream, setScreenShareStream] = useState<MediaStream | null>(null);
  const screenShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const [activePermissionPrompt, setActivePermissionPrompt] =
    useState<ActivePermissionPrompt | null>(null);
  const activePromptRef = useRef<ActivePermissionPrompt | null>(null);
  const permissionQueueRef = useRef<ActivePermissionPrompt[]>([]);
  const shortcutActionsRef = useRef<{
    newTab: () => void;
    closeActiveTab: () => void;
    reopenClosedTab: () => void;
    reload: (hardReset?: boolean) => void;
    goBack: () => void;
    goForward: () => void;
    bookmarkCurrent: () => void;
    openHistory: () => void;
    openDownloads: () => void;
    cycleTab: (dir: 1 | -1) => void;
    toggleFullscreen: () => void;
    printPage: () => void;
  }>({
    newTab: () => {},
    closeActiveTab: () => {},
    reopenClosedTab: () => {},
    reload: () => {},
    goBack: () => {},
    goForward: () => {},
    bookmarkCurrent: () => {},
    openHistory: () => {},
    openDownloads: () => {},
    cycleTab: () => {},
    toggleFullscreen: () => {},
    printPage: () => {},
  });

  useEffect(() => {
    try {
      localStorage.setItem('vortex_theme_preset', themePreset);
    } catch {}
  }, [themePreset]);

  useEffect(() => {
    try {
      localStorage.setItem('vortex_wallpaper', wallpaper);
      if (wallpaper && wallpaper !== 'none') {
        lastVisibleWallpaperRef.current = wallpaper;
        localStorage.setItem('astravex_last_visible_wallpaper_v1', wallpaper);
      }
    } catch {}
  }, [wallpaper]);

  useEffect(() => {
    try {
      localStorage.setItem('vortex_split_mode', splitMode);
    } catch {}
  }, [splitMode]);

  useEffect(() => {
    try {
      localStorage.setItem('vortex_flags', JSON.stringify(flags));
    } catch {}
  }, [flags]);

  useEffect(() => {
    try {
      localStorage.setItem('vortex_dl_limit_kbps', String(downloadSpeedLimitKbps));
    } catch {}
  }, [downloadSpeedLimitKbps]);

  useEffect(() => {
    const unsub = subscribeRocketStats(() => {
      setRocketGpuEffects(getRocketConfig().gpuEffects);
    });
    return unsub;
  }, []);

  // Apply Theme Store & Firefox .xpi Theme strictly to Top Browser Chrome ONLY (never alters page background or wallpaper)
  useEffect(() => {
    const root = document.documentElement;
    const isHexDark = (hex?: string): boolean => {
      const c = String(hex || '').replace('#', '').trim();
      if (c.length !== 6) return isDark;
      const r = parseInt(c.slice(0, 2), 16);
      const g = parseInt(c.slice(2, 4), 16);
      const b = parseInt(c.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.55;
    };
    const shiftHex = (hex: string, delta: number): string => {
      const c = hex.replace('#', '').trim();
      if (c.length !== 6) return hex;
      const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
      const r = clamp(parseInt(c.slice(0, 2), 16) + delta);
      const g = clamp(parseInt(c.slice(2, 4), 16) + delta);
      const b = clamp(parseInt(c.slice(4, 6), 16) + delta);
      return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    };
    const relLum = (hex: string): number => {
      const c = hex.replace('#', '').trim();
      if (c.length !== 6) return 0;
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * lin(parseInt(c.slice(0, 2), 16)) + 0.7152 * lin(parseInt(c.slice(2, 4), 16)) + 0.0722 * lin(parseInt(c.slice(4, 6), 16));
    };
    const ensureReadable = (cand: string | undefined, bg: string): string => {
      const fallback = isHexDark(bg) ? '#f8fafc' : '#0f172a';
      if (!cand || !/^#[0-9a-f]{6}$/i.test(cand.trim())) return fallback;
      const l1 = relLum(cand);
      const l2 = relLum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      return ratio >= 4.5 ? cand.trim() : fallback;
    };
    const isMockupPreviewSvgDataUrl = (url: string): boolean => {
      if (!/^data:image\/svg\+xml;base64,/i.test(url)) return false;
      try {
        const decoded = atob(url.slice(url.indexOf(',') + 1)).slice(0, 4096);
        return (
          /viewBox\s*=\s*["']0\s+0\s+680\s+92["']/i.test(decoded) ||
          /width\s*=\s*["']680(?:px)?["'][^>]*height\s*=\s*["']92(?:px)?["']/i.test(decoded) ||
          /(?:id|class)\s*=\s*["'][^"']*(?:urlbar|tab-selected|toolbar-field|amo-preview|theme-preview)[^"']*["']/i.test(decoded)
        );
      } catch {
        return false;
      }
    };

    const effectiveBarBg =
      customThemeColors?.bgHex || activeStoreTheme?.barBgHex || activeStoreTheme?.bgHex || (isDark ? '#1c1b22' : '#f9f9fb');
    const barDark = isHexDark(effectiveBarBg);
    const effectiveToolbarBg =
      customThemeColors?.surfaceHex ||
      activeStoreTheme?.toolbarBgHex ||
      activeStoreTheme?.surfaceHex ||
      (barDark ? shiftHex(effectiveBarBg, 14) : shiftHex(effectiveBarBg, -6));
    const toolbarDark = isHexDark(effectiveToolbarBg);
    const effectiveTabSelectedBg =
      activeStoreTheme?.tabSelectedBgHex || effectiveToolbarBg;
    const effectiveOmniboxBg =
      activeStoreTheme?.omniboxBgHex ||
      (toolbarDark ? shiftHex(effectiveToolbarBg, -12) : shiftHex(effectiveToolbarBg, 10));

    const effectiveAccent = customThemeColors?.primaryColor || activeStoreTheme?.primaryColor;
    const effectiveAccent2 =
      customThemeColors?.accentSecondary || activeStoreTheme?.accentSecondary || effectiveAccent;

    const effectiveBarText = ensureReadable(activeStoreTheme?.textColor, effectiveBarBg);
    const effectiveToolbarText = ensureReadable(
      activeStoreTheme?.toolbarTextColor || activeStoreTheme?.textColor,
      effectiveToolbarBg
    );
    const effectiveOmniboxText = ensureReadable(
      activeStoreTheme?.omniboxTextColor || activeStoreTheme?.toolbarTextColor || activeStoreTheme?.textColor,
      effectiveOmniboxBg
    );

    const rawHeaderImg = activeStoreTheme?.headerImageUrl || '';
    const safeHeaderImg =
      /^(?:data:image\/|https:\/\/)/i.test(rawHeaderImg) && !isMockupPreviewSvgDataUrl(rawHeaderImg)
        ? rawHeaderImg.replace(/["'()\r\n]/g, '')
        : '';

    const storeThemeBarBg =
      customThemeColors?.bgHex || activeStoreTheme?.barBgHex || activeStoreTheme?.bgHex || '';
    const storeThemeMismatch =
      Boolean(activeStoreTheme || customThemeColors) &&
      !isDark &&
      Boolean(storeThemeBarBg && isHexDark(storeThemeBarBg));

    if ((activeStoreTheme || customThemeColors) && !storeThemeMismatch) {
      root.setAttribute('data-vortex-store-theme', '1');
      root.style.setProperty('--vortex-bar-bg', effectiveBarBg);
      root.style.setProperty('--vortex-toolbar-bg', effectiveToolbarBg);
      root.style.setProperty('--vortex-bar-surface', effectiveTabSelectedBg);
      root.style.setProperty('--vortex-tab-selected-bg', effectiveTabSelectedBg);
      root.style.setProperty('--vortex-omnibox-bg', effectiveOmniboxBg);
      root.style.setProperty('--vortex-bar-text', effectiveBarText);
      root.style.setProperty('--vortex-toolbar-text', effectiveToolbarText);
      root.style.setProperty('--vortex-omnibox-text', effectiveOmniboxText);
      root.style.setProperty('--vortex-accent', effectiveAccent || '#38bdf8');
      root.style.setProperty('--vortex-accent-2', effectiveAccent2 || '#818cf8');
      root.style.setProperty('--vortex-accent-ring', `${effectiveAccent || '#38bdf8'}66`);
      if (safeHeaderImg) {
        root.setAttribute('data-vortex-fx-header', '1');
        root.style.setProperty('--vortex-header-image', `url("${safeHeaderImg}")`);
      } else {
        root.removeAttribute('data-vortex-fx-header');
        root.style.removeProperty('--vortex-header-image');
      }
    } else {
      root.removeAttribute('data-vortex-store-theme');
      root.removeAttribute('data-vortex-fx-header');
      root.style.removeProperty('--vortex-bar-bg');
      root.style.removeProperty('--vortex-toolbar-bg');
      root.style.removeProperty('--vortex-bar-surface');
      root.style.removeProperty('--vortex-tab-selected-bg');
      root.style.removeProperty('--vortex-omnibox-bg');
      root.style.removeProperty('--vortex-bar-text');
      root.style.removeProperty('--vortex-toolbar-text');
      root.style.removeProperty('--vortex-omnibox-text');
      root.style.removeProperty('--vortex-accent');
      root.style.removeProperty('--vortex-accent-2');
      root.style.removeProperty('--vortex-accent-ring');
      root.style.removeProperty('--vortex-header-image');
    }

    if (transparencyLevel > 0) {
      root.setAttribute('data-vortex-transparent', '1');
      const barPct = Math.max(15, Math.round(100 - transparencyLevel));
      const cardPct = Math.max(18, Math.round(96 - transparencyLevel * 0.92));
      const popPct = Math.max(30, Math.round(98 - transparencyLevel * 0.78));
      root.style.setProperty('--vortex-bar-opacity', `${barPct}%`);
      root.style.setProperty('--vortex-card-opacity', `${cardPct}%`);
      root.style.setProperty('--vortex-popover-opacity', `${popPct}%`);
      // Global backdrop-filter blur is intentionally disabled to prevent GPU/PC lag
      root.removeAttribute('data-vortex-glass-blur');
    } else {
      root.removeAttribute('data-vortex-transparent');
      root.removeAttribute('data-vortex-glass-blur');
      root.style.removeProperty('--vortex-bar-opacity');
      root.style.removeProperty('--vortex-card-opacity');
      root.style.removeProperty('--vortex-popover-opacity');
    }

  }, [activeStoreTheme, customThemeColors, transparencyLevel, glassBlurEnabled, isDark]);

  // Persist activeStoreTheme ONLY when activeStoreTheme itself changes (avoids re-serializing base64 theme artwork on dark/transparency toggles)
  useEffect(() => {
    try {
      if (activeStoreTheme) {
        localStorage.setItem('vortex_store_theme_v1', JSON.stringify(activeStoreTheme));
      } else {
        localStorage.removeItem('vortex_store_theme_v1');
      }
    } catch {}
  }, [activeStoreTheme]);

  // Autonomous browser self-optimizer: watches hardware & frame smoothness once per session
  useEffect(() => startAutoPerfGuard(), []);

  useEffect(() => {
    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        setViewportWidth(window.innerWidth || 1366);
      });
    };
    const onVisibilityChange = () => {
      document.documentElement.classList.toggle(
        'vortex-tab-hidden',
        document.visibilityState === 'hidden'
      );
    };
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    onVisibilityChange();
    return () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (screenShareVideoRef.current && screenShareStream) {
      screenShareVideoRef.current.srcObject = screenShareStream;
    }
    return () => {
      if (screenShareStream) {
        screenShareStream.getTracks().forEach((track) => {
          try { track.stop(); } catch {}
        });
      }
    };
  }, [screenShareStream]);

  // Global Standard Browser Keyboard Shortcuts & Native Fullscreen listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.key === 'F12' || (mod && e.shiftKey && key === 'i')) {
        e.preventDefault();
        setDevToolsOpen((prev) => !prev);
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        shortcutActionsRef.current.toggleFullscreen();
        return;
      }
      if (e.key === 'F5' || (mod && key === 'r')) {
        e.preventDefault();
        shortcutActionsRef.current.reload(Boolean(e.shiftKey));
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        shortcutActionsRef.current.goBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        shortcutActionsRef.current.goForward();
        return;
      }
      if (e.altKey && key === 'd') {
        e.preventDefault();
        omniboxInputRef.current?.focus();
        omniboxInputRef.current?.select();
        return;
      }
      if (mod && key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (mod && key === 'l') {
        e.preventDefault();
        omniboxInputRef.current?.focus();
        omniboxInputRef.current?.select();
        return;
      }
      if (mod && e.shiftKey && key === 't') {
        e.preventDefault();
        shortcutActionsRef.current.reopenClosedTab();
        return;
      }
      if (mod && key === 't') {
        e.preventDefault();
        shortcutActionsRef.current.newTab();
        return;
      }
      if (mod && key === 'w') {
        e.preventDefault();
        shortcutActionsRef.current.closeActiveTab();
        return;
      }
      if (e.ctrlKey && e.key === 'Tab') {
        e.preventDefault();
        shortcutActionsRef.current.cycleTab(e.shiftKey ? -1 : 1);
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        shortcutActionsRef.current.bookmarkCurrent();
        return;
      }
      if (mod && key === 'h') {
        e.preventDefault();
        shortcutActionsRef.current.openHistory();
        return;
      }
      if (mod && key === 'j') {
        e.preventDefault();
        shortcutActionsRef.current.openDownloads();
        return;
      }
      if (mod && key === 'f') {
        e.preventDefault();
        setFindBarOpen((prev) => !prev);
        return;
      }
      if (mod && key === 'p') {
        e.preventDefault();
        shortcutActionsRef.current.printPage();
        return;
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setDisplayScaleMode('custom');
        setCustomDisplayScale((prev) => Math.min(150, prev + 10));
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setDisplayScaleMode('custom');
        setCustomDisplayScale((prev) => Math.max(70, prev - 10));
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setDisplayScaleMode('auto');
        setCustomDisplayScale(100);
        return;
      }
      if (e.key === 'Escape') {
        setFindBarOpen(false);
        setContextMenu(null);
        setIsFullscreen(false);
        setCommandPaletteOpen(false);
        setReaderModeOpen(false);
      }
    };
    const onNativeFsChange = () => {
      if (!document.fullscreenElement) {
        // Leave in-app fullscreen controlled explicitly by ESC or header button when blocked in iframe
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onNativeFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onNativeFsChange);
    };
  }, []);

  const toastTimerRef = useRef<number | null>(null);
  const toastExitTimerRef = useRef<number | null>(null);
  const winAnimTimerRef = useRef<number | null>(null);
  const reloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (toastExitTimerRef.current !== null) window.clearTimeout(toastExitTimerRef.current);
      if (winAnimTimerRef.current !== null) window.clearTimeout(winAnimTimerRef.current);
      if (reloadTimerRef.current !== null) window.clearTimeout(reloadTimerRef.current);
    };
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastClosing(true);
    if (toastExitTimerRef.current !== null) window.clearTimeout(toastExitTimerRef.current);
    toastExitTimerRef.current = window.setTimeout(() => {
      toastExitTimerRef.current = null;
      setToast(null);
      setToastClosing(false);
    }, 210);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastExitTimerRef.current !== null) {
      window.clearTimeout(toastExitTimerRef.current);
      toastExitTimerRef.current = null;
    }
    setToastClosing(false);
    setToastSeq((s) => s + 1);
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastClosing(true);
      toastExitTimerRef.current = window.setTimeout(() => {
        toastExitTimerRef.current = null;
        setToast((prev) => (prev === msg ? null : prev));
        setToastClosing(false);
      }, 210);
    }, 3000);
  }, []);

  const handleChangeStudioConfig = useCallback((patch: Partial<AstravexStudioConfig>) => {
    setStudioConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyStudioPreset = useCallback(
    (preset: StudioFullPreset) => {
      setIsDark(preset.isDark);
      setThemePreset(preset.themePreset);
      setWallpaper(preset.wallpaper);
      setTransparencyLevel(preset.transparencyLevel);
      setGlassBlurEnabled(preset.glassBlurEnabled);
      setAnimatedWallpaper(preset.animatedWallpaper);
      setOmniboxSize(preset.omniboxSize);
      setShowBookmarksBar(preset.showBookmarksBar);
      setCustomThemeColors(preset.customThemeColors);
      setStudioConfig((prev) => ({ ...prev, ...preset.studio }));
      showToast(
        languageRef.current === 'ar'
          ? `تم تطبيق قالب التخصيص: ${preset.nameAr} ✓`
          : `Applied studio preset: ${preset.nameEn} ✓`
      );
    },
    [showToast]
  );

  const handleResetAllCustomization = useCallback(() => {
    setThemePreset('indigo');
    setWallpaper(DEFAULT_WALLPAPER_URL);
    setTransparencyLevel(32);
    setGlassBlurEnabled(true);
    setAnimatedWallpaper(true);
    setOmniboxSize('comfortable');
    setShowBookmarksBar(true);
    setCustomThemeColors(null);
    setActiveStoreTheme(null);
    setStudioConfig({ ...DEFAULT_ASTRAVEX_STUDIO_CONFIG });
    showToast(
      languageRef.current === 'ar'
        ? 'تمت استعادة كافة تخصيصات Astravex الافتراضية ✓'
        : 'Restored all default Astravex customizations ✓'
    );
  }, [showToast]);

  const requestPermissionDecision = useCallback(
    (
      payload: {
        kind: PermissionKind;
        sourceUrl?: string;
        targetUrl?: string;
        filename?: string;
        title?: string;
        detail?: string;
      },
      bypassPolicy = false
    ): Promise<'allow' | 'alwaysAllow' | 'deny'> => {
      if (!bypassPolicy) {
        const policy = permissionPolicies[payload.kind] || 'ask';
        if (policy === 'allow') return Promise.resolve('allow');
        if (policy === 'deny') return Promise.resolve('deny');
      }
      return new Promise((resolve) => {
        const promptObj: ActivePermissionPrompt = {
          id: `perm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...payload,
          resolve: (decision) => {
            if (decision === 'alwaysAllow') {
              setPermissionPolicies((prev) => ({ ...prev, [payload.kind]: 'allow' }));
            }
            const next = permissionQueueRef.current.shift() || null;
            activePromptRef.current = next;
            setActivePermissionPrompt(next);
            resolve(decision);
          },
        };
        if (activePromptRef.current) {
          permissionQueueRef.current.push(promptObj);
        } else {
          activePromptRef.current = promptObj;
          setActivePermissionPrompt(promptObj);
        }
      });
    },
    [permissionPolicies]
  );

  const checkInternetConnection = useCallback(
    async (notify = false): Promise<boolean> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        if (notify) showToast(t.offlineSitesOnlyTitle);
        return false;
      }
      try {
        const res = await fetch('/api/health', {
          cache: 'no-store',
          signal: AbortSignal.timeout(1500),
        });
        const data = await res.json().catch(() => ({}));
        const explicitlyOffline = res.ok && data?.online === false;
        const ok = !explicitlyOffline && (typeof navigator === 'undefined' || navigator.onLine !== false);
        setIsOnline(ok);
        if (notify) {
          showToast(ok ? 'Online & Ready ✓' : t.offlineSitesOnlyTitle);
        }
        return ok;
      } catch {
        const browserOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
        setIsOnline(browserOnline);
        if (notify && !browserOnline) showToast(t.offlineSitesOnlyTitle);
        return browserOnline;
      }
    },
    [showToast, t.offlineSitesOnlyTitle]
  );

  useEffect(() => {
    void checkInternetConnection(false);
    const onOnline = () => {
      setIsOnline(true);
      void checkInternetConnection(false);
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast(
        languageRef.current === 'ar'
          ? 'انقطع الإنترنت — يمكنك فتح astravex://message أو المفضلة بدون نت!'
          : 'You are offline — you can open astravex://message or bookmarks offline!'
      );
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [checkInternetConnection, showToast]);

  // Immediately re-localize open internal tab titles, frozen/new tab labels, and assistant welcome when language switches
  useEffect(() => {
    const nextDict = getTranslations(language);
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.mode === 'web' || tab.mode === 'search') return tab;
        const internal = normalizeVortexInternalUrl(tab.url);
        if (internal === 'astravex://home') {
          if (tab.title === 'Astravex') return tab;
          if (/^تبويب مجمد #(\d+)$/.test(tab.title) || /^Frozen Tab #(\d+)$/.test(tab.title)) {
            const num = tab.title.match(/#(\d+)/)?.[1] || '1';
            return { ...tab, title: language === 'ar' ? `تبويب مجمد #${num}` : `Frozen Tab #${num}` };
          }
          if (tab.title === 'تبويب جاهز جديد' || tab.title === 'Ready New Tab') {
            return { ...tab, title: language === 'ar' ? 'تبويب جاهز جديد' : 'Ready New Tab' };
          }
          return { ...tab, title: nextDict.newTab };
        }
        if (internal) {
          return { ...tab, title: getTitleForInternalUrl(internal, language) };
        }
        return tab;
      })
    );
  }, [language]);

  // Plugins state (merge newly shipped built-in working plugins without losing installed extensions)
  const [plugins, setPlugins] = useState<BrowserPlugin[]>(() => {
    try {
      const saved = localStorage.getItem('vortex_browser_plugins');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(
            (p: BrowserPlugin) =>
              p?.id !== 'dark-reader' &&
              p?.id !== 'dev-search' &&
              p?.id !== 'cws-eimadpbcbfnmbkopoojfekhnkhdbieeh'
          );
          const existingIds = new Set(cleaned.map((p: BrowserPlugin) => p?.id));
          const missingBuiltins = DEFAULT_PLUGINS.filter((bp) => !existingIds.has(bp.id));
          return [...cleaned, ...missingBuiltins];
        }
      }
      return DEFAULT_PLUGINS;
    } catch {
      return DEFAULT_PLUGINS;
    }
  });

  useEffect(() => {
    return scheduleIdleJsonPersist('vortex_browser_plugins', () => toMonomorphicPlugins(plugins), 240);
  }, [plugins]);

  const mergeChromeExtensionIntoPlugins = useCallback((ext: InstalledChromeExtensionPayload) => {
    setPlugins((prev) => {
      const prefix = ext.source === 'amo' ? 'amo-' : ext.source === 'xpi' ? 'xpi-' : 'cws-';
      const existing = prev.find(
        (p) =>
          p.id === ext.id ||
          p.id === `${prefix}${ext.id}` ||
          p.id === `cws-${ext.id}` ||
          p.id === `amo-${ext.id}` ||
          p.id === `xpi-${ext.id}`
      );
      if (existing) {
        return prev.map((p) =>
          p.id === existing.id
            ? {
                ...p,
                installed: true,
                enabled: true,
                pinned: true,
                version: ext.version || p.version,
                author: ext.author || p.author,
                source: ext.source || p.source,
                permissions: ext.permissions || p.permissions,
                xpiUrl: ext.xpiUrl || p.xpiUrl,
                iconUrl: ext.icon || p.iconUrl,
              }
            : p
        );
      }
      const nextPlugin: BrowserPlugin = {
        id: `${prefix}${ext.id}`,
        name: ext.name,
        nameEn: ext.name,
        description:
          ext.description ||
          (ext.source === 'amo' || ext.source === 'xpi'
            ? languageRef.current === 'ar'
              ? 'إضافة WebExtension مثبتة ومتوافقة مع محرك Astravex WebCore.'
              : 'Installed WebExtension compatible with Astravex WebCore engine.'
            : languageRef.current === 'ar'
            ? 'إضافة مثبتة من سوق Chrome الإلكتروني.'
            : 'Extension installed from Chrome Web Store.'),
        version: ext.version || '1.0.0',
        author:
          ext.author ||
          (ext.source === 'amo'
            ? 'Mozilla Add-ons (AMO)'
            : ext.source === 'xpi'
            ? 'Firefox .xpi Package'
            : 'Chrome Web Store'),
        category: 'productivity',
        enabled: true,
        installed: true,
        pinned: true,
        iconName: 'code',
        url:
          ext.url ||
          (ext.source === 'amo' || ext.source === 'xpi'
            ? 'https://addons.mozilla.org'
            : CHROME_WEB_STORE_URL),
        iconUrl: ext.icon || undefined,
        source: ext.source || 'chrome',
        permissions: ext.permissions,
        xpiUrl: ext.xpiUrl,
      };
      return [nextPlugin, ...prev];
    });
  }, []);

  useEffect(() => {
    const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
    if (flags.extensionReaderBridge && extApi?.management?.getAll) {
      extApi.management
        .getAll()
        .then((list: any[]) => {
          if (Array.isArray(list)) {
            for (const ext of list) {
              if (ext?.id && ext?.name && ext.enabled !== false) {
                mergeChromeExtensionIntoPlugins({
                  id: String(ext.id),
                  name: String(ext.shortName || ext.name),
                  description: String(
                    ext.description ||
                      `${languageRef.current === 'ar' ? 'إضافة متصفح' : 'Browser extension'} (${
                        (ext.permissions || []).slice(0, 3).join(', ') || 'MV3'
                      })`
                  ),
                  url: CHROME_WEB_STORE_URL,
                  icon: Array.isArray(ext.icons) && ext.icons.length > 0 ? ext.icons[ext.icons.length - 1]?.url : undefined,
                });
              }
            }
          }
        })
        .catch(() => {});
    }

    if (!effectiveIsOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }
    fetch('/api/extensions/list', { signal: AbortSignal.timeout(1500) })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.extensions)) {
          for (const ext of data.extensions) {
            if (ext?.id && ext?.name) mergeChromeExtensionIntoPlugins(ext);
          }
        }
      })
      .catch(() => {});
  }, [effectiveIsOnline, flags.extensionReaderBridge, mergeChromeExtensionIntoPlugins]);

  const [shieldSettings, setShieldSettings] = useState<ShieldProtectionSettings>(() => {
    try {
      const raw = localStorage.getItem('astravex_shield_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            enabled: parsed.enabled !== false,
            blockAds: parsed.blockAds !== false,
            blockPopups: parsed.blockPopups !== false,
            blockTrackers: parsed.blockTrackers !== false,
            cosmeticFilter: parsed.cosmeticFilter !== false,
            level: parsed.level === 'standard' ? 'standard' : 'strict',
            allowlist: Array.isArray(parsed.allowlist)
              ? parsed.allowlist.filter((h: unknown): h is string => typeof h === 'string' && h.trim().length > 0).slice(0, 64)
              : [],
          };
        }
      }
    } catch {}
    return DEFAULT_SHIELD_SETTINGS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('astravex_shield_settings_v1', JSON.stringify(shieldSettings));
    } catch {}
    try {
      window.BrowserBridge?.setShieldSettings?.(shieldSettings);
    } catch {}
  }, [shieldSettings]);

  useEffect(() => {
    try {
      window.BrowserBridge?.setPreferredColorScheme?.(isDark ? 'dark' : 'light');
    } catch {}
  }, [isDark]);

  const handleUpdateShieldSettings = useCallback((patch: Partial<ShieldProtectionSettings>) => {
    setShieldSettings((prev) => {
      const next: ShieldProtectionSettings = { ...prev, ...patch };
      return next;
    });
    if (typeof patch.enabled === 'boolean') {
      setPlugins((prev) =>
        prev.map((p) => (p.id === 'ad-shield' ? { ...p, enabled: Boolean(patch.enabled) } : p))
      );
    }
  }, []);

  const handleToggleSiteAllowlist = useCallback(
    (rawHost: string) => {
      const host = String(rawHost || '').trim().replace(/^www\./i, '').toLowerCase();
      if (!host) return;
      const wasAllowed = shieldSettings.allowlist.some((h) => h.toLowerCase() === host);
      setShieldSettings((prev) => {
        const exists = prev.allowlist.some((h) => h.toLowerCase() === host);
        const allowlist = exists
          ? prev.allowlist.filter((h) => h.toLowerCase() !== host)
          : [host, ...prev.allowlist].slice(0, 64);
        return { ...prev, allowlist };
      });
      showToast(
        wasAllowed
          ? isAr
            ? `تم إعادة تفعيل الحماية لموقع ${host} ✓`
            : `Shield re-enabled for ${host} ✓`
          : isAr
          ? `تم تعطيل الحماية لموقع ${host} فقط (باقي التبويبات محمية)`
          : `Shield paused for ${host} only (other tabs stay protected)`
      );
    },
    [shieldSettings.allowlist, isAr, showToast]
  );

  const shieldEnabled =
    shieldSettings.enabled && (plugins.find((p) => p.id === 'ad-shield')?.enabled ?? true);

  const normalizeSiteHost = useCallback((rawUrl?: string): string => {
    const s = String(rawUrl || '').trim();
    if (!s || /^(astravex|about|chrome|edge|vortex):/i.test(s)) return '';
    try {
      const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
      return '';
    }
  }, []);

  const [sitePermissions, setSitePermissions] = useState<SitePermissionsMap>(() => {
    try {
      const raw = localStorage.getItem('astravex_site_permissions_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as SitePermissionsMap;
      }
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('astravex_site_permissions_v1', JSON.stringify(sitePermissions));
    } catch {}
  }, [sitePermissions]);

  const handleSetSitePermission = useCallback(
    (rawHost: string, key: SitePermissionKey, policy: PermissionPolicy) => {
      const host = normalizeSiteHost(rawHost) || String(rawHost || '').trim().replace(/^www\./i, '').toLowerCase();
      if (!host) return;
      setSitePermissions((prev) => ({
        ...prev,
        [host]: {
          ...(prev[host] || {}),
          [key]: policy,
        },
      }));
      if (key === 'notifications' && policy === 'allow') {
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
          }
        } catch {}
      }
    },
    [normalizeSiteHost]
  );

  const handleResetSitePermissions = useCallback(
    (rawHost: string) => {
      const host = normalizeSiteHost(rawHost) || String(rawHost || '').trim().replace(/^www\./i, '').toLowerCase();
      if (!host) return;
      setSitePermissions((prev) => {
        if (!prev[host]) return prev;
        const next = { ...prev };
        delete next[host];
        return next;
      });
      showToast(
        isAr
          ? `تمت إعادة ضبط أذونات ${host} للوضع الافتراضي ✓`
          : `Reset permissions for ${host} to defaults ✓`
      );
    },
    [normalizeSiteHost, isAr, showToast]
  );

  // Tabs state (honors Startup settings & clamps restored history bounds safely)
  const initialStartupRef = useRef<{ tabs: Tab[]; activeId: string } | null>(null);
  if (!initialStartupRef.current) {
    const startupCfg = loadStudioConfig();
    const createFreshHomeTab = (id = 'tab-1'): Tab => ({
      id,
      title: 'Astravex',
      url: 'astravex://home',
      isLoading: false,
      loadProgress: 0,
      canGoBack: false,
      canGoForward: false,
      history: ['astravex://home'],
      historyIndex: 0,
      mode: 'home',
      lastActiveAt: Date.now(),
    });
    const parseSavedTabs = (): Tab[] => {
      try {
        const raw = localStorage.getItem('astravex_open_tabs_v1');
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((tItem: any) => tItem && typeof tItem.id === 'string' && typeof tItem.url === 'string')
          .slice(0, 24)
          .map((tItem: any) => {
            const safeUrl = String(tItem.url || 'astravex://home');
            const rawHistory = Array.isArray(tItem.history) && tItem.history.length > 0 ? tItem.history : [safeUrl];
            const trimOffset = Math.max(0, rawHistory.length - 15);
            const trimmedHistory = rawHistory.slice(trimOffset);
            const rawIdx = typeof tItem.historyIndex === 'number' ? tItem.historyIndex : rawHistory.length - 1;
            const safeHistoryIndex = Math.max(0, Math.min(trimmedHistory.length - 1, rawIdx - trimOffset));
            return {
              id: tItem.id,
              title: String(tItem.title || 'Astravex'),
              url: safeUrl,
              favicon: typeof tItem.favicon === 'string' ? tItem.favicon : undefined,
              isLoading: false,
              loadProgress: 100,
              canGoBack: safeHistoryIndex > 0,
              canGoForward: safeHistoryIndex < trimmedHistory.length - 1,
              history: trimmedHistory,
              historyIndex: safeHistoryIndex,
              mode: tItem.mode || resolveModeFromUrl(safeUrl),
              workspaceId: tItem.workspaceId,
              isPinned: Boolean(tItem.isPinned),
              groupColor: typeof tItem.groupColor === 'string' ? tItem.groupColor : undefined,
              lastActiveAt: Number(tItem.lastActiveAt) || Date.now(),
              searchData: tItem.searchData
                ? {
                    ...tItem.searchData,
                    googleResults: Array.isArray(tItem.searchData.googleResults)
                      ? tItem.searchData.googleResults.slice(0, 8)
                      : [],
                    images: Array.isArray(tItem.searchData.images)
                      ? tItem.searchData.images.slice(0, 6)
                      : [],
                  }
                : undefined,
            };
          });
      } catch {
        return [];
      }
    };

    const savedTabs = parseSavedTabs();
    const pinnedTabs = startupCfg.startupRestorePinned ? savedTabs.filter((tItem) => tItem.isPinned) : [];
    let resolvedTabs: Tab[] = [];
    let resolvedActiveId = '';

    if (startupCfg.startupMode === 'new_tab') {
      const homeTab = createFreshHomeTab(`tab-home-${Date.now()}`);
      resolvedTabs = [...pinnedTabs, homeTab];
      resolvedActiveId = homeTab.id;
    } else if (startupCfg.startupMode === 'custom_pages' && startupCfg.startupUrls.length > 0) {
      const baseTs = Date.now();
      const customTabs: Tab[] = startupCfg.startupUrls.slice(0, 10).map((u, idx) => ({
        id: `tab-start-${baseTs}-${idx}`,
        title: u.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0] || 'Astravex',
        url: u,
        isLoading: false,
        loadProgress: 0,
        canGoBack: false,
        canGoForward: false,
        history: [u],
        historyIndex: 0,
        mode: resolveModeFromUrl(u),
        lastActiveAt: baseTs,
      }));
      resolvedTabs = [...pinnedTabs, ...customTabs];
      resolvedActiveId = customTabs[0]?.id || resolvedTabs[0]?.id || 'tab-1';
    } else if (savedTabs.length > 0) {
      resolvedTabs = savedTabs;
      try {
        const savedActive = localStorage.getItem('astravex_active_tab_v1');
        if (savedActive && savedTabs.some((tb) => tb.id === savedActive)) {
          resolvedActiveId = savedActive;
        }
      } catch {}
      if (!resolvedActiveId) resolvedActiveId = savedTabs[0].id;
    }

    if (resolvedTabs.length === 0) {
      const fallback = createFreshHomeTab('tab-1');
      resolvedTabs = [fallback];
      resolvedActiveId = fallback.id;
    }
    initialStartupRef.current = { tabs: resolvedTabs, activeId: resolvedActiveId };
  }

  const [tabs, setTabs] = useState<Tab[]>(() => initialStartupRef.current!.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(() => initialStartupRef.current!.activeId);
  const [wakingFlashTab, setWakingFlashTab] = useState<{ id: string; title: string; isMuted?: boolean } | null>(null);
  const wakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const cancelTabsPersist = scheduleIdleJsonPersist(
      'astravex_open_tabs_v1',
      () => toMonomorphicCompactTabs(tabs, 24),
      260
    );
    try {
      localStorage.setItem('astravex_active_tab_v1', activeTabId);
    } catch {}
    return cancelTabsPersist;
  }, [tabs, activeTabId]);

  // Honor Startup auto-focus address bar preference once on launch
  useEffect(() => {
    if (!studioConfig.startupAutoFocusOmnibox) return;
    const timer = window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('.vortex-top-omnibox input, [data-ax-guide="omnibox-input"]');
      input?.focus();
      input?.select?.();
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [isPcDropActive, setIsPcDropActive] = useState(false);
  const pcDropCounterRef = useRef(0);

  // Automatic 3-day trigger for hidden astravex://news release & features/flaws bulletin
  useEffect(() => {
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
    const checkThreeDayNews = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const now = Date.now();
        const raw = localStorage.getItem(ASTRAVEX_NEWS_LAST_SHOWN_KEY);
        if (!raw) {
          localStorage.setItem(ASTRAVEX_NEWS_LAST_SHOWN_KEY, String(now));
          return;
        }
        const lastShown = Number(raw);
        if (!Number.isFinite(lastShown) || lastShown <= 0) {
          localStorage.setItem(ASTRAVEX_NEWS_LAST_SHOWN_KEY, String(now));
          return;
        }
        if (now - lastShown >= THREE_DAYS_MS) {
          localStorage.setItem(ASTRAVEX_NEWS_LAST_SHOWN_KEY, String(now));
          const newsTabId = `tab-news-${now}`;
          setTabs((prev) => {
            if (prev.some((t) => t.mode === 'news')) return prev;
            return [
              ...prev,
              {
                id: newsTabId,
                title: getTitleForInternalUrl('astravex://news', languageRef.current),
                url: 'astravex://news',
                isLoading: false,
                loadProgress: 100,
                canGoBack: false,
                canGoForward: false,
                history: ['astravex://news'],
                historyIndex: 0,
                mode: 'news',
                lastActiveAt: now,
              },
            ];
          });
          setActiveTabId(newsTabId);
        }
      } catch {}
    };

    const startupTimer = window.setTimeout(checkThreeDayNews, 1200);
    const intervalTimer = window.setInterval(checkThreeDayNews, 10 * 60 * 1000);
    return () => {
      window.clearTimeout(startupTimer);
      window.clearInterval(intervalTimer);
    };
  }, []);

  // Bookmarks, History, Downloads (persisted locally for full offline availability)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    try {
      const saved = localStorage.getItem('vortex_bookmarks_v1');
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
    const todayLabel = language === 'ar' ? 'اليوم' : 'Today';
    return [
      {
        id: 'b1',
        title: 'Google',
        url: 'https://www.google.com',
        addedAt: todayLabel,
        favicon: 'https://www.google.com/favicon.ico',
      },
      {
        id: 'b2',
        title: 'GitHub',
        url: 'https://github.com',
        addedAt: todayLabel,
        favicon: 'https://github.com/favicon.ico',
      },
    ];
  });

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('vortex_history_v1');
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
    return [
      {
        id: 'h1',
        title: language === 'ar' ? 'بداية التصفح - Astravex' : 'Start Browsing - Astravex',
        url: 'astravex://home',
        visitedAt: new Date().toLocaleTimeString(language === 'ar' ? 'ar-SA' : undefined),
      },
    ];
  });

  useEffect(() => {
    return scheduleIdleJsonPersist('vortex_bookmarks_v1', () => toMonomorphicBookmarks(bookmarks, 100), 220);
  }, [bookmarks]);

  useEffect(() => {
    return scheduleIdleJsonPersist('vortex_history_v1', () => toMonomorphicHistory(history, 150), 320);
  }, [history]);

  const onNavigateLoginPortal = useCallback(() => {
    void handleNavigateRef.current('https://astravex.login.com');
  }, []);

  const {
    user,
    hardwareInfo,
    setHardwareInfo,
    pcProfileId,
    currentIp,
    currentSubnet,
    vaultProfile,
    setVaultProfile,
    vaultAutoDetected,
    setVaultAutoDetected,
    trustPrompt,
    setTrustPrompt,
    lastRecoveryCode,
    setLastRecoveryCode,
    promptEmail,
    setPromptEmail,
    promptPassword,
    setPromptPassword,
    promptRecoveryPhrase,
    setPromptRecoveryPhrase,
    promptBackupEmail,
    setPromptBackupEmail,
    promptError,
    setPromptError,
    promptBusy,
    setPromptBusy,
    vaultTokenRef,
    applyAutosaveState,
    buildAutosavePayload,
    handleFirebaseGoogleLogin,
    handleLogin,
    handleLogout,
    handleVaultRegister,
    handleVaultLogin,
    handleVaultRestoreTrusted,
    handleVaultRecover,
    handleUpdateTrustFactors,
    handleVaultLogout,
    handleManualSaveNow,
    handleRevealCredentials,
  } = useVaultAuth({
    languageRef,
    language,
    isDark,
    themePreset,
    wallpaper,
    splitMode,
    flags,
    fontScaleMode,
    customFontScale,
    displayScaleMode,
    customDisplayScale,
    lowPowerMotion,
    smartPerformance,
    downloadSpeedLimitKbps,
    bookmarks,
    history,
    plugins,
    netDownlinkMbps,
    osName: platformProfile.osName,
    setIsDark,
    setThemePreset,
    setWallpaper,
    setSplitMode,
    setFlags,
    setDownloadSpeedLimitKbps,
    setBookmarks,
    setHistory,
    setLanguage,
    setFontScaleMode,
    setCustomFontScale,
    setDisplayScaleMode,
    setCustomDisplayScale,
    setLowPowerMotion,
    setMemorySaverMode,
    setAnimatedWallpaper,
    setGlassBlurEnabled,
    setEngineConfig,
    showToast,
    onNavigateLogin: onNavigateLoginPortal,
  });

  useEffect(() => {
    if (pcProfileId) {
      setPcImageAssistClientId(pcProfileId);
      ensurePcImageHostPolicies();
    }
  }, [pcProfileId]);

  const detectedSpeedProfile = computeDeviceSpeedProfile(hardwareInfo);
  const isWeakHardware =
    detectedSpeedProfile.tier === 'potato' ||
    (hardwareInfo ? hardwareInfo.cpuCores <= 4 || hardwareInfo.memoryGb <= 4 : false) ||
    lowPowerMotion;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    root.lang = language;
    root.dir = getLanguageDir(language);
    root.style.fontSize = `${fontScale}%`;
    root.dataset.vortexTheme = themePreset;
    root.dataset.vortexLowPower = lowPowerMotion ? 'true' : 'false';
    root.dataset.vortexSmartPerf = smartPerformance ? '1' : '0';
    const gpuName = String(hardwareInfo?.gpuRenderer || '').toLowerCase();
    const isSoftwareRenderer = /basic\s*render|swiftshader|llvmpipe|softpipe|software\s*adapter|subzero|\bwarp\b|angle.*swiftshader/.test(gpuName);
    const hasWebGL2 = hardwareInfo ? Boolean(hardwareInfo.hasWebGL2) : true;
    const coresCount = hardwareInfo?.cpuCores || (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 4) || 4;
    const ramGb = Math.max(
      hardwareInfo?.memoryGb || (typeof navigator !== 'undefined' ? Number((navigator as any).deviceMemory || 0) : 0) || 6,
      0
    );
    const shouldWebglFallback = Boolean(
      flags.cloudWebglFallback || isSoftwareRenderer || !hasWebGL2 || (flags.gameMode && isWeakHardware)
    );
    const perfMode: 'lite' | 'balanced' | 'ultra' =
      flags.gameMode || isSoftwareRenderer || lowPowerMotion
        ? 'lite'
        : ramGb <= 8 || coresCount <= 6
        ? 'balanced'
        : 'ultra';
    root.dataset.perfMode = perfMode;
    root.dataset.gpuMode = isSoftwareRenderer || !flags.webglAcceleration ? 'software' : 'hardware';
    root.dataset.webglFallback = shouldWebglFallback ? '1' : '0';
    root.dataset.axGameGpu = flags.gameMode
      ? shouldWebglFallback
        ? 'fallback'
        : 'hardware'
      : 'idle';
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.gpuMode = isSoftwareRenderer || !flags.webglAcceleration ? 'software' : 'hardware';
      document.body.classList.toggle('astra-smart-perf', flags.gameMode || lowPowerMotion || !rocketGpuEffects);
    }
    // Pause all non-game shell GPU effects during Game Mode so the active game gets maximum GPU/compositor budget
    root.setAttribute('data-vortex-gpu-fx', !flags.gameMode && !lowPowerMotion && rocketGpuEffects ? '1' : '0');
    root.setAttribute('data-ax-game-mode', flags.gameMode ? '1' : '0');
    if (flags.gameMode) {
      root.setAttribute('data-ax-fx-paused', '1');
    } else if (typeof document !== 'undefined' && document.hasFocus()) {
      root.removeAttribute('data-ax-fx-paused');
    }
    const saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem('vortex_is_dark_v1', String(isDark));
        localStorage.setItem('vortex_language_v2', language);
        localStorage.setItem('vortex_font_scale_mode_v1', fontScaleMode);
        localStorage.setItem('vortex_custom_font_scale_v1', String(customFontScale));
        localStorage.setItem('vortex_display_scale_mode_v1', displayScaleMode);
        localStorage.setItem('vortex_custom_display_scale_v1', String(customDisplayScale));
        localStorage.setItem('vortex_big_screen_mode_v1', bigScreenMode ? '1' : '0');
        localStorage.setItem('vortex_low_power_motion_v1', String(lowPowerMotion));
        localStorage.setItem('astravex_smart_performance_v1', smartPerformance ? '1' : '0');
        localStorage.setItem('vortex_permissions_v1', JSON.stringify(permissionPolicies));
        localStorage.setItem('vortex_animated_wallpaper_v1', animatedWallpaper ? '1' : '0');
        localStorage.setItem('vortex_transparency_level_v1', String(transparencyLevel));
        localStorage.setItem('vortex_glass_blur_v1', glassBlurEnabled ? '1' : '0');
        localStorage.setItem('vortex_theme_permissions_v1', JSON.stringify(themePermissions));
        if (customThemeColors) {
          localStorage.setItem('vortex_custom_theme_colors_v1', JSON.stringify(customThemeColors));
        } else {
          localStorage.removeItem('vortex_custom_theme_colors_v1');
        }
      } catch {}
    }, 220);
    return () => window.clearTimeout(saveTimer);
  }, [
    isDark,
    language,
    fontScale,
    fontScaleMode,
    customFontScale,
    displayScaleMode,
    customDisplayScale,
    bigScreenMode,
    themePreset,
    lowPowerMotion,
    isWeakHardware,
    hardwareInfo,
    smartPerformance,
    memorySaverMode,
    rocketGpuEffects,
    flags.gameMode,
    flags.cloudWebglFallback,
    flags.webglAcceleration,
    permissionPolicies,
    animatedWallpaper,
    transparencyLevel,
    glassBlurEnabled,
    themePermissions,
    customThemeColors,
  ]);

  const softwareGpuGuardAppliedRef = useRef(false);
  useEffect(() => {
    if (softwareGpuGuardAppliedRef.current) return;
    const gpuName = String(hardwareInfo?.gpuRenderer || '').toLowerCase();
    if (/basic\s*render|swiftshader|llvmpipe|software\s*adapter/.test(gpuName)) {
      softwareGpuGuardAppliedRef.current = true;
      setGlassBlurEnabled(false);
      setAnimatedWallpaper(false);
      setLowPowerMotion(true);
      setMemorySaverMode('maximum');
    }
  }, [hardwareInfo?.gpuRenderer]);

  const onNavigateInternalDownload = useCallback((url: string) => {
    void handleNavigateRef.current(url);
  }, []);

  const {
    downloads,
    setDownloads,
    downloadShelfDismissed,
    setDownloadShelfDismissed,
    sessionDownloadIds,
    setSessionDownloadIds,
    autoSavePendingDownloadIdsRef,
    autoSavedDownloadIdsRef,
    triggerLocalPcDownload,
    handleStartDownload,
    handleControlDownload,
    handleChangeSpeedLimit,
  } = useDownloadsManager({
    languageRef,
    effectiveIsOnline,
    downloadSpeedLimitKbps,
    setDownloadSpeedLimitKbps,
    liveDownloadPolling: flags.liveDownloadPolling,
    denyLabel: t.deny,
    showToast,
    requestPermissionDecision,
    onNavigateInternal: onNavigateInternalDownload,
  });

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const splitTab =
    splitTabId && splitTabId !== activeTab.id ? tabs.find((t) => t.id === splitTabId) || null : null;

  useEffect(() => {
    setWebCoreTelemetry(null);
  }, [activeTab?.id, activeTab?.url]);

  const handleSelectTab = useCallback(
    (id: string) => {
      if (id === activeTabId) return;
      const now = Date.now();
      const targetTab = tabs.find((tb) => tb.id === id);
      if (
        !lowPowerMotion &&
        !(smartPerformance && (isWeakHardware || memorySaverMode === 'maximum')) &&
        targetTab?.isSleeping &&
        !(targetTab.hasAudio && !targetTab.isMuted)
      ) {
        if (wakeTimerRef.current !== null) {
          window.clearTimeout(wakeTimerRef.current);
        }
        setWakingFlashTab({ id: targetTab.id, title: targetTab.title, isMuted: targetTab.isMuted });
        wakeTimerRef.current = window.setTimeout(() => {
          wakeTimerRef.current = null;
          setWakingFlashTab(null);
        }, 160);
      }
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id === id) {
            return { ...tab, isSleeping: false, lastActiveAt: now };
          }
          return { ...tab, lastActiveAt: tab.id === activeTabId ? now : tab.lastActiveAt };
        })
      );
      setConsoleLogs((prev) => (prev.length > 60 ? prev.slice(-60) : prev));
      setNetworkLogs((prev) => (prev.length > 60 ? prev.slice(-60) : prev));
      setActiveTabId(id);
    },
    [activeTabId, splitTabId, tabs, lowPowerMotion, smartPerformance, isWeakHardware, memorySaverMode]
  );

  const handleSleepIdleTabs = useCallback(() => {
    let slept = 0;
    setTabs((prev) =>
      prev.map((tab) => {
        if (
          tab.id !== activeTabId &&
          tab.id !== splitTabId &&
          !tab.isPinned &&
          tab.mode !== 'home' &&
          !tab.isSleeping
        ) {
          slept += 1;
          return { ...tab, isSleeping: true };
        }
        return tab;
      })
    );
    showToast(
      slept > 0
        ? `${t.sleepIdleTabs}: ${slept} ✓`
        : language === 'ar'
        ? 'لا توجد تبويبات خاملة لتنويمها حالياً'
        : 'No idle background tabs to sleep'
    );
  }, [activeTabId, splitTabId, showToast, t.sleepIdleTabs, language]);

  // Automatic tab unloading is intentionally disabled so returning to any open tab
  // resumes instantly without refreshing. Users can still manually click "Sleep Idle Tabs"
  // (or press the RAM button in native mode) whenever they want to free memory.

  const handleNewTab = useCallback(() => {
    const now = Date.now();
    const newId = `tab-${now}`;
    const newTab: Tab = {
      id: newId,
      title: tRef.current.newTab,
      url: 'astravex://home',
      isLoading: false,
      loadProgress: 0,
      canGoBack: false,
      canGoForward: false,
      history: ['astravex://home'],
      historyIndex: 0,
      mode: 'home',
      lastActiveAt: now,
      workspaceId: activeWorkspace,
    };
    setTabs((prev) => [
      ...prev.map((tb) =>
        tb.id === activeTabId ? { ...tb, lastActiveAt: now } : tb
      ),
      newTab,
    ]);
    setActiveTabId(newId);
    focusAudioEngine.playUiSound('tab');
  }, [activeWorkspace, activeTabId]);

  const handleToggleHideWallpaper = useCallback(() => {
    setWallpaper((prev) => {
      if (prev === 'none') {
        const restoreWp =
          lastVisibleWallpaperRef.current && lastVisibleWallpaperRef.current !== 'none'
            ? lastVisibleWallpaperRef.current
            : DEFAULT_WALLPAPER_URL;
        showToast(language === 'ar' ? 'تم إظهار الخلفية ✓' : 'Wallpaper shown ✓');
        return restoreWp;
      }
      lastVisibleWallpaperRef.current = prev;
      try {
        localStorage.setItem('astravex_last_visible_wallpaper_v1', prev);
      } catch {}
      showToast(language === 'ar' ? 'تم إخفاء الخلفية ✓' : 'Wallpaper hidden ✓');
      return 'none';
    });
  }, [language, showToast]);

  const handleSaveAndOpenReadyTab = useCallback(() => {
    const now = Date.now();
    const current = tabs.find((tItem) => tItem.id === activeTabId) || tabs[0];
    // Preserve current tab cleanly & auto-bookmark if it holds a webpage/search
    if (current && current.url && current.url !== 'astravex://home') {
      const alreadyBookmarked = bookmarks.some((b) => b.url === current.url);
      if (!alreadyBookmarked) {
        const bmId = `bm-${now}`;
        const cleanTitle = (current.title || current.url).slice(0, 500);
        const cleanUrl = current.url.slice(0, 2000);
        setBookmarks((prev) => [
          {
            id: bmId,
            title: cleanTitle,
            url: cleanUrl,
            addedAt: new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : undefined).slice(0, 100),
            ...(current.favicon ? { favicon: current.favicon } : {}),
          },
          ...prev,
        ]);
      }
    }

    const newId = `tab-${now}`;
    const readyTab: Tab = {
      id: newId,
      title: language === 'ar' ? 'تبويب جاهز جديد' : 'Ready New Tab',
      url: 'astravex://home',
      isLoading: false,
      loadProgress: 0,
      canGoBack: false,
      canGoForward: false,
      history: ['astravex://home'],
      historyIndex: 0,
      mode: 'home',
      lastActiveAt: now,
      workspaceId: activeWorkspace,
    };

    const nextTabs = [
      ...tabs.map((tb) =>
        tb.id === activeTabId ? { ...tb, lastActiveAt: now } : tb
      ),
      readyTab,
    ];
    setTabs(nextTabs);
    setActiveTabId(newId);
    try {
      localStorage.setItem('astravex_saved_session_tabs_v1', JSON.stringify({
        savedAt: now,
        tabs: nextTabs.map((tItem) => ({ id: tItem.id, title: tItem.title, url: tItem.url, mode: tItem.mode })),
      }));
    } catch {}
    showToast(
      language === 'ar'
        ? 'تم حفظ التبويب الحالي وتجميده وفتح تبويب جديد جاهز ✓'
        : 'Saved current tab and opened a ready new tab ✓'
    );
  }, [tabs, activeTabId, splitTabId, bookmarks, activeWorkspace, language, showToast]);

  const lastOpenedExternalUrlRef = useRef<{ url: string; at: number } | null>(null);
  const handleOpenUrlInNewTab = useCallback(
    (inputUrl: string, explicitTitle?: string, explicitFavicon?: string) => {
      const raw = (inputUrl || '').trim();
      if (!raw) return;
      const now = Date.now();
      if (
        lastOpenedExternalUrlRef.current &&
        lastOpenedExternalUrlRef.current.url === raw &&
        now - lastOpenedExternalUrlRef.current.at < 1400
      ) {
        return;
      }
      lastOpenedExternalUrlRef.current = { url: raw, at: now };
      const newId = `tab-${now}`;
      const internalNormalized = normalizeVortexInternalUrl(raw);
      let finalUrl = raw;
      let mode: Tab['mode'] = 'web';
      let title = explicitTitle || raw;
      let favicon = explicitFavicon;

      if (internalNormalized) {
        finalUrl = internalNormalized;
        mode = resolveModeFromUrl(internalNormalized);
        title = getTitleForInternalUrl(internalNormalized, languageRef.current);
      } else if (!raw.startsWith('http://') && !raw.startsWith('https://') && looksLikeNavigableUrl(raw)) {
        finalUrl = `https://${raw}`;
        const friendly = getFriendlySiteName(finalUrl);
        title = explicitTitle || friendly?.name || finalUrl.replace(/^https?:\/\//, '');
        favicon = explicitFavicon || friendly?.favicon;
      } else {
        const friendly = getFriendlySiteName(finalUrl);
        title = explicitTitle || friendly?.name || finalUrl.replace(/^https?:\/\//, '');
        favicon = explicitFavicon || friendly?.favicon;
      }

      const freshTab: Tab = {
        id: newId,
        title,
        url: finalUrl,
        favicon,
        isLoading: false,
        loadProgress: 100,
        canGoBack: false,
        canGoForward: false,
        history: [finalUrl],
        historyIndex: 0,
        mode,
        lastActiveAt: now,
        workspaceId: activeWorkspace,
      };
      setTabs((prev) => [
        ...prev.map((tb) =>
          tb.id === activeTabId ? { ...tb, lastActiveAt: now } : tb
        ),
        freshTab,
      ]);
      setActiveTabId(newId);
    },
    [activeWorkspace, activeTabId]
  );
  const handleOpenUrlInNewTabRef = useRef(handleOpenUrlInNewTab);
  handleOpenUrlInNewTabRef.current = handleOpenUrlInNewTab;

  // Open URL passed via ?openUrl= when Astravex is launched as Windows Default Browser from another app or game
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const sp = new URLSearchParams(window.location.search || '');
      const extUrl = (sp.get('openUrl') || '').trim();
      if (!extUrl) return;
      sp.delete('openUrl');
      const nextQs = sp.toString();
      const nextAddr = window.location.pathname + (nextQs ? `?${nextQs}` : '') + (window.location.hash || '');
      try {
        window.history.replaceState(null, '', nextAddr);
      } catch {}
      handleOpenUrlInNewTabRef.current(extUrl);
    } catch {}
  }, []);

  // Game mode HUD disabled cleanly

  const handleSwitchWorkspace = useCallback(
    (ws: WorkspaceId) => {
      setActiveWorkspace(ws);
      try {
        localStorage.setItem('astravex_active_workspace_v1', ws);
      } catch {}
      const matching = tabs.find((t) => (t.workspaceId || 'general') === ws);
      if (matching) {
        setActiveTabId(matching.id);
      } else {
        const now = Date.now();
        const newId = `tab-${now}`;
        const fresh: Tab = {
          id: newId,
          title: tRef.current.newTab,
          url: 'astravex://home',
          isLoading: false,
          loadProgress: 0,
          canGoBack: false,
          canGoForward: false,
          history: ['astravex://home'],
          historyIndex: 0,
          mode: 'home',
          lastActiveAt: now,
          workspaceId: ws,
        };
        setTabs((prev) => [...prev, fresh]);
        setActiveTabId(newId);
      }
      const meta = ASTRAVEX_WORKSPACES.find((w) => w.id === ws);
      const wsLabel = languageRef.current === 'ar' ? meta?.labelAr || ws : meta?.labelEn || ws;
      showToast(languageRef.current === 'ar' ? `مساحة العمل: ${wsLabel} ✓` : `Workspace: ${wsLabel} ✓`);
    },
    [showToast, tabs]
  );

  const handleOpenPowerTools = useCallback((tab?: PowerToolsTab) => {
    if (tab) setPowerToolsTab(tab);
    setPowerToolsOpen(true);
  }, []);

  const handleToggleSplitView = useCallback(() => {
    if (splitTabId) {
      setSplitTabId(null);
      showToast(t.closeSplitView);
      return;
    }
    const secondary = tabs.find((tab) => tab.id !== activeTabId);
    if (secondary) {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === secondary.id ? { ...tab, isSleeping: false, lastActiveAt: Date.now() } : tab
        )
      );
      setSplitTabId(secondary.id);
      showToast(`${t.splitView} ✓`);
      return;
    }
    const now = Date.now();
    const newId = `tab-${now}`;
    const companion: Tab = {
      id: newId,
      title: t.newTab,
      url: 'astravex://home',
      isLoading: false,
      loadProgress: 0,
      canGoBack: false,
      canGoForward: false,
      history: ['astravex://home'],
      historyIndex: 0,
      mode: 'home',
      lastActiveAt: now,
    };
    setTabs((prev) => [...prev, companion]);
    setSplitTabId(newId);
    showToast(`${t.splitView} ✓`);
  }, [splitTabId, tabs, activeTabId, showToast, t.closeSplitView, t.splitView, t.newTab]);

  const activeSplitUrl = splitTabId ? tabs.find((tb) => tb.id === splitTabId)?.url || '' : '';
  useEffect(() => {
    if (!splitTabId || !activeSplitUrl || activeSplitUrl === 'astravex://home') {
      setSplitUrlInput('');
      return;
    }
    setSplitUrlInput(activeSplitUrl);
  }, [splitTabId, activeSplitUrl]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const isRtlLayout = getLanguageDir(language) === 'rtl';
    const onPointerMove = (ev: PointerEvent) => {
      const el = splitContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPct = isRtlLayout
        ? ((rect.right - ev.clientX) / rect.width) * 100
        : ((ev.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(75, Math.max(25, Math.round(rawPct * 10) / 10));
      setSplitRatio(clamped);
    };
    const onPointerUp = () => {
      setIsDraggingSplit(false);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDraggingSplit, language]);

  useEffect(() => {
    try {
      localStorage.setItem('astravex_split_ratio_v1', String(splitRatio));
    } catch {}
  }, [splitRatio]);

  const handleSwapSplitPanes = useCallback(() => {
    if (!splitTabId || splitTabId === activeTabId) return;
    const prevPrimary = activeTabId;
    const prevSecondary = splitTabId;
    setActiveTabId(prevSecondary);
    setSplitTabId(prevPrimary);
    showToast(language === 'ar' ? 'تم تبديل النوافذ' : 'Swapped split panes');
  }, [splitTabId, activeTabId, showToast, language]);

  const handleSelectSplitTab = useCallback(
    (nextId: string) => {
      if (nextId === '__new__') {
        const now = Date.now();
        const newId = `tab-${now}`;
        const companion: Tab = {
          id: newId,
          title: t.newTab,
          url: 'astravex://home',
          isLoading: false,
          loadProgress: 0,
          canGoBack: false,
          canGoForward: false,
          history: ['astravex://home'],
          historyIndex: 0,
          mode: 'home',
          lastActiveAt: now,
        };
        setTabs((prev) => [...prev, companion]);
        setSplitTabId(newId);
        return;
      }
      if (!nextId || nextId === activeTabId) return;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === nextId ? { ...tab, isSleeping: false, lastActiveAt: Date.now() } : tab
        )
      );
      setSplitTabId(nextId);
    },
    [activeTabId, t.newTab]
  );

  const handleSplitNavigate = useCallback(
    async (rawInput: string) => {
      if (!splitTabId) return;
      const raw = rawInput.trim();
      if (!raw) return;
      const internalNormalized = normalizeVortexInternalUrl(raw);
      if (internalNormalized) {
        const mode = resolveModeFromUrl(internalNormalized);
        const title = getTitleForInternalUrl(internalNormalized, languageRef.current);
        setTabs((prev) =>
          prev.map((tb) => {
            if (tb.id !== splitTabId) return tb;
            const newHistory = [...tb.history.slice(0, tb.historyIndex + 1), internalNormalized];
            return {
              ...tb,
              url: internalNormalized,
              title,
              favicon: undefined,
              mode,
              isLoading: false,
              loadProgress: 100,
              history: newHistory,
              historyIndex: newHistory.length - 1,
              canGoBack: newHistory.length > 1,
              canGoForward: false,
            };
          })
        );
        return;
      }
      if (!looksLikeNavigableUrl(raw)) {
        await executeSearch(raw, 'all', splitTabId);
        return;
      }
      const targetUrl =
        raw.startsWith('http://') || raw.startsWith('https://')
          ? raw
          : /^(?:localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[0-1])\.\d+\.\d+)(?::\d+)?(?:[/?#]|$)/i.test(raw)
          ? `http://${raw}`
          : `https://${raw}`;
      const friendly = getFriendlySiteName(targetUrl);
      const title = friendly?.name || targetUrl.replace(/^https?:\/\//, '');
      const favicon = friendly?.favicon;
      setTabs((prev) =>
        prev.map((tb) => {
          if (tb.id !== splitTabId) return tb;
          const newHistory =
            tb.history[tb.historyIndex] === targetUrl
              ? tb.history
              : [...tb.history.slice(0, tb.historyIndex + 1), targetUrl];
          const nextIdx =
            tb.history[tb.historyIndex] === targetUrl ? tb.historyIndex : newHistory.length - 1;
          return {
            ...tb,
            url: targetUrl,
            title,
            favicon,
            mode: 'web',
            isLoading: false,
            loadProgress: 100,
            isSleeping: false,
            lastActiveAt: Date.now(),
            history: newHistory,
            historyIndex: nextIdx,
            canGoBack: nextIdx > 0,
            canGoForward: false,
          };
        })
      );
      recordHistory(title, targetUrl);
    },
    [splitTabId]
  );

  const handleDuplicateTabById = useCallback((id: string) => {
    const target = tabs.find((tb) => tb.id === id);
    if (!target) return;
    const newId = `tab-${Date.now()}`;
    const cloned: Tab = {
      ...target,
      id: newId,
      isPinned: false,
      history: [...target.history],
      lastActiveAt: Date.now(),
    };
    setTabs((prev) => [...prev, cloned]);
    setActiveTabId(newId);
    showToast(languageRef.current === 'ar' ? 'تم تكرار التبويب' : 'Tab duplicated');
  }, [tabs, showToast]);

  const handleDuplicateTab = () => {
    if (!activeTab) return;
    handleDuplicateTabById(activeTab.id);
  };

  const tabsSnapshotRef = useRef<Tab[]>(tabs);
  tabsSnapshotRef.current = tabs;

  const performCloseTabImmediate = (id: string) => {
    const prevTabs = tabsSnapshotRef.current;
    const targetIdx = prevTabs.findIndex((t) => t.id === id);
    if (targetIdx === -1) return;
    const target = prevTabs[targetIdx];
    const remaining = prevTabs.filter((t) => t.id !== id);
    if (target.mode !== 'home' || remaining.length > 0) {
      setClosedTabs((prevClosed) => [target, ...prevClosed.slice(0, 14)]);
    }
    webViewHandlesRef.current.delete(id);
    webViewRefSettersRef.current.delete(id);
    if (target.mode === 'web') {
      window.BrowserBridge?.closeTab(id);
    }
    if (remaining.length === 0) {
      const now = Date.now();
      const freshId = `tab-${now}`;
      const freshHome: Tab = {
        id: freshId,
        title: tRef.current.newTab,
        url: 'astravex://home',
        isLoading: false,
        loadProgress: 0,
        canGoBack: false,
        canGoForward: false,
        history: ['astravex://home'],
        historyIndex: 0,
        mode: 'home',
        lastActiveAt: now,
        workspaceId: activeWorkspace,
      };
      setTabs([freshHome]);
      setSplitTabId(null);
      setActiveTabId(freshId);
      return;
    }
    setTabs(remaining);
    if (splitTabId === id || remaining.length <= 1) {
      setSplitTabId(null);
    }
    if (activeTabIdRef.current === id) {
      const nextIdx = Math.min(targetIdx, remaining.length - 1);
      setActiveTabId(remaining[nextIdx].id);
    }
  };

  const shouldSkipTabCloseAnim = () => studioConfig.fxIntensity === 'off';

  const handleCloseTab = (id: string) => {
    if (closingTabSetRef.current.has(id)) return;
    const exists = tabs.some((t) => t.id === id);
    if (!exists) return;
    if (shouldSkipTabCloseAnim()) {
      performCloseTabImmediate(id);
      return;
    }
    closingTabSetRef.current.add(id);
    setClosingTabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    window.setTimeout(() => {
      closingTabSetRef.current.delete(id);
      setClosingTabIds((prev) => prev.filter((x) => x !== id));
      performCloseTabImmediate(id);
    }, 295);
  };

  const handleCloseOtherTabs = (keepId: string) => {
    const keepTab = tabs.find((tb) => tb.id === keepId);
    if (!keepTab) return;
    const closed = tabs.filter((tb) => tb.id !== keepId);
    if (closed.length === 0) return;
    const finish = () => {
      const latestKeep = tabsSnapshotRef.current.find((tb) => tb.id === keepId) || keepTab;
      const latestClosed = tabsSnapshotRef.current.filter((tb) => tb.id !== keepId);
      if (latestClosed.length > 0) {
        setClosedTabs((prev) => [...latestClosed, ...prev].slice(0, 15));
        for (const ct of latestClosed) {
          closingTabSetRef.current.delete(ct.id);
          webViewHandlesRef.current.delete(ct.id);
          webViewRefSettersRef.current.delete(ct.id);
          if (ct.mode === 'web') window.BrowserBridge?.closeTab(ct.id);
        }
      }
      setClosingTabIds((prev) => prev.filter((x) => x === keepId));
      setTabs([{ ...latestKeep, isSleeping: false, lastActiveAt: Date.now() }]);
      setSplitTabId(null);
      setActiveTabId(latestKeep.id);
    };
    if (shouldSkipTabCloseAnim()) {
      finish();
      return;
    }
    const ids = closed.map((tb) => tb.id);
    ids.forEach((cid) => closingTabSetRef.current.add(cid));
    setClosingTabIds((prev) => Array.from(new Set([...prev, ...ids])));
    window.setTimeout(finish, 295);
  };

  const closeAllConfirmTsRef = useRef<number>(0);

  useEffect(() => {
    if (!studioConfig.confirmCloseMultipleTabs) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const openWebTabs = tabsSnapshotRef.current.filter((tb) => tb.mode === 'web').length;
      if (openWebTabs > 1) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [studioConfig.confirmCloseMultipleTabs]);

  const handleCloseAllTabs = useCallback(() => {
    const snapshot = [...tabs];
    const totalCount = snapshot.length;
    if (studioConfig.confirmCloseMultipleTabs && totalCount > 1) {
      const nowTs = Date.now();
      if (nowTs - closeAllConfirmTsRef.current > 4000) {
        closeAllConfirmTsRef.current = nowTs;
        showToast(
          languageRef.current === 'ar'
            ? `اضغط مرة أخرى خلال 4 ثوانٍ لتأكيد إغلاق ${totalCount} تبويبات`
            : `Click again within 4s to confirm closing ${totalCount} tabs`
        );
        return;
      }
      closeAllConfirmTsRef.current = 0;
    }
    const finish = () => {
      const closable = snapshot.filter((tb) => tb.mode !== 'home');
      if (closable.length > 0) {
        setClosedTabs((prev) => [...closable, ...prev].slice(0, 15));
      }
      for (const tb of snapshot) {
        closingTabSetRef.current.delete(tb.id);
        webViewHandlesRef.current.delete(tb.id);
        webViewRefSettersRef.current.delete(tb.id);
        if (tb.mode === 'web') window.BrowserBridge?.closeTab(tb.id);
      }
      setClosingTabIds([]);
      const now = Date.now();
      const freshId = `tab-${now}`;
      const freshHome: Tab = {
        id: freshId,
        title: tRef.current.newTab,
        url: 'astravex://home',
        isLoading: false,
        loadProgress: 0,
        canGoBack: false,
        canGoForward: false,
        history: ['astravex://home'],
        historyIndex: 0,
        mode: 'home',
        lastActiveAt: now,
        workspaceId: activeWorkspace,
      };
      setTabs([freshHome]);
      setSplitTabId(null);
      setActiveTabId(freshId);
      showToast(
        languageRef.current === 'ar'
          ? `تم حذف وإغلاق كل التبويبات (${totalCount}) ✓`
          : `Closed all tabs (${totalCount}) ✓`
      );
    };
    if (studioConfig.fxIntensity === 'off') {
      finish();
      return;
    }
    const ids = snapshot.map((tb) => tb.id);
    ids.forEach((cid) => closingTabSetRef.current.add(cid));
    setClosingTabIds((prev) => Array.from(new Set([...prev, ...ids])));
    window.setTimeout(finish, 295);
  }, [tabs, activeWorkspace, showToast, studioConfig.fxIntensity, studioConfig.confirmCloseMultipleTabs]);

  const handleCloseTabsToRight = (anchorId: string) => {
    const visibleTabs = [...tabs]
      .filter((tb) => (tb.workspaceId || 'general') === activeWorkspace || tb.id === activeTabId)
      .sort((a, b) => (a.isPinned === b.isPinned ? 0 : a.isPinned ? -1 : 1));
    const idx = visibleTabs.findIndex((tb) => tb.id === anchorId);
    if (idx === -1 || idx >= visibleTabs.length - 1) return;
    const toRemoveIds = new Set(visibleTabs.slice(idx + 1).map((tb) => tb.id));
    const finish = () => {
      const removed = tabsSnapshotRef.current.filter((tb) => toRemoveIds.has(tb.id));
      const remaining = tabsSnapshotRef.current.filter((tb) => !toRemoveIds.has(tb.id));
      if (removed.length > 0) {
        setClosedTabs((prev) => [...removed, ...prev].slice(0, 15));
        for (const ct of removed) {
          closingTabSetRef.current.delete(ct.id);
          webViewHandlesRef.current.delete(ct.id);
          webViewRefSettersRef.current.delete(ct.id);
          if (ct.mode === 'web') window.BrowserBridge?.closeTab(ct.id);
        }
      }
      setClosingTabIds((prev) => prev.filter((x) => !toRemoveIds.has(x)));
      if (remaining.length === 0) {
        performCloseTabImmediate(anchorId);
        return;
      }
      setTabs(remaining);
      if (splitTabId && toRemoveIds.has(splitTabId)) setSplitTabId(null);
      if (toRemoveIds.has(activeTabIdRef.current)) setActiveTabId(anchorId);
    };
    if (shouldSkipTabCloseAnim()) {
      finish();
      return;
    }
    const ids = Array.from(toRemoveIds);
    ids.forEach((cid) => closingTabSetRef.current.add(cid));
    setClosingTabIds((prev) => Array.from(new Set([...prev, ...ids])));
    window.setTimeout(finish, 295);
  };

  const handleReopenClosedTab = () => {
    const [latest, ...rest] = closedTabs;
    if (!latest) return;
    setClosedTabs(rest);
    const restored: Tab = { ...latest, id: `tab-${Date.now()}` };
    setTabs((prev) => [...prev, restored]);
    setActiveTabId(restored.id);
    showToast(
      languageRef.current === 'ar' ? `تمت إعادة فتح: ${restored.title}` : `Reopened: ${restored.title}`
    );
  };

  const handleRestoreClosedTabById = useCallback(
    (tabId: string) => {
      const target = closedTabs.find((c) => c.id === tabId);
      if (!target) return;
      setClosedTabs((prev) => prev.filter((c) => c.id !== tabId));
      const restored: Tab = { ...target, id: `tab-${Date.now()}` };
      setTabs((prev) => [...prev, restored]);
      setActiveTabId(restored.id);
      showToast(
        languageRef.current === 'ar' ? `تمت إعادة فتح: ${restored.title}` : `Reopened: ${restored.title}`
      );
    },
    [closedTabs]
  );

  const handleCloseDuplicateTabs = useCallback(() => {
    const normUrl = (raw: string) =>
      String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/#.*$/, '')
        .replace(/\/+$/, '');
    const seen = new Set<string>();
    const kept: Tab[] = [];
    const removed: Tab[] = [];
    // Prioritize active and pinned tabs so they are always preserved
    const ordered = [...tabs].sort((a, b) => {
      if (a.id === activeTabId) return -1;
      if (b.id === activeTabId) return 1;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return 0;
    });
    const keepIds = new Set<string>();
    for (const tb of ordered) {
      const key = `${tb.mode}::${normUrl(tb.url)}`;
      if (tb.mode === 'home' && seen.has(key)) {
        removed.push(tb);
      } else if (seen.has(key) && !tb.isPinned && tb.id !== activeTabId) {
        removed.push(tb);
      } else {
        seen.add(key);
        keepIds.add(tb.id);
      }
    }
    if (removed.length === 0) {
      showToast(
        languageRef.current === 'ar' ? 'لا توجد تبويبات مكررة حالياً ✓' : 'No duplicate tabs found ✓'
      );
      return;
    }
    for (const tb of tabs) {
      if (keepIds.has(tb.id)) kept.push(tb);
    }
    setClosedTabs((prev) => [...removed, ...prev].slice(0, 20));
    setTabs(kept);
    if (!kept.some((tb) => tb.id === activeTabId) && kept[0]) {
      setActiveTabId(kept[0].id);
    }
    showToast(
      languageRef.current === 'ar'
        ? `تم إغلاق ${removed.length} تبويب مكرر لتوفير الرام ✓`
        : `Closed ${removed.length} duplicate tab(s) to free RAM ✓`
    );
  }, [tabs, activeTabId]);

  const handleNavigateToHistoryIndex = useCallback((targetIndex: number) => {
    if (!activeTab) return;
    if (targetIndex < 0 || targetIndex >= activeTab.history.length || targetIndex === activeTab.historyIndex) return;
    const targetUrl = activeTab.history[targetIndex];
    const mode = resolveModeFromUrl(targetUrl);
    const friendly = mode === 'web' ? getFriendlySiteName(targetUrl) : null;

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          return {
            ...t,
            url: targetUrl,
            title:
              mode === 'search'
                ? `Astravex: ${targetUrl.slice(7)}`
                : mode === 'web'
                ? friendly?.name || targetUrl.replace(/^https?:\/\//, '')
                : getTitleForInternalUrl(targetUrl),
            favicon:
              mode === 'search'
                ? 'https://www.google.com/favicon.ico'
                : mode === 'web'
                ? friendly?.favicon
                : undefined,
            historyIndex: targetIndex,
            canGoBack: targetIndex > 0,
            canGoForward: targetIndex < t.history.length - 1,
            mode,
          };
        }
        return t;
      })
    );
  }, [activeTab, activeTabId]);

  const handlePinTab = (id: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isPinned: !t.isPinned } : t))
    );
  };

  const handleMuteTab = (id: string) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextMuted = !t.isMuted;
        showToast(
          nextMuted
            ? language === 'ar'
              ? `تم كتم صوت "${t.title}" 🔇`
              : `Muted "${t.title}" 🔇`
            : language === 'ar'
            ? `تم تشغيل صوت "${t.title}" 🔊`
            : `Unmuted "${t.title}" 🔊`
        );
        return { ...t, isMuted: nextMuted };
      })
    );
  };

  const recordHistory = async (title: string, url: string) => {
    const histId = `h-${Date.now()}`;
    const isArNow = languageRef.current === 'ar';
    const cleanTitle = (title || url || (isArNow ? 'صفحة ويب' : 'Web Page')).slice(0, 500);
    const cleanUrl = (url || '').slice(0, 2000);
    pushActivity(`${isArNow ? 'انتقل إلى' : 'Visited'}: ${cleanTitle} (${cleanUrl})`);
    const newHistItem: HistoryItem = {
      id: histId,
      title: cleanTitle,
      url: cleanUrl,
      visitedAt: new Date().toLocaleTimeString(isArNow ? 'ar-SA' : undefined).slice(0, 100),
    };
    setHistory((prev) => [newHistItem, ...prev.slice(0, 99)]);
    if (user) {
      const [{ db, handleFirestoreError, OperationType }, { doc, setDoc }] = await Promise.all([
        import('./lib/firebase'),
        import('firebase/firestore'),
      ]);
      try {
        await setDoc(doc(db, 'users', user.uid, 'history', histId), {
          id: newHistItem.id,
          title: newHistItem.title,
          url: newHistItem.url,
          visitedAt: newHistItem.visitedAt,
          userId: user.uid,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/history/${histId}`);
      }
    }
  };

  const handleCombinedLogout = useCallback(async () => {
    try {
      localStorage.removeItem(PORTAL_CHALLENGE_STORAGE_KEY);
    } catch {}
    if (vaultProfile) {
      await handleVaultLogout();
    }
    if (user) {
      await handleLogout();
    }
    showToast(
      languageRef.current === 'ar'
        ? 'تم تسجيل الخروج من Astravex بالكامل ✓'
        : 'Signed out of Astravex completely ✓'
    );
  }, [vaultProfile, user, showToast]);

  const handleOpenCodsInNewTab = useCallback(
    (_challengeId?: string) => {
      const now = Date.now();
      const codsUrl = 'https://astravex.cods';
      const newTabId = `tab-cods-${now}`;
      const codsTitle = getTitleForInternalUrl(codsUrl, languageRef.current);
      const codsTab: Tab = {
        id: newTabId,
        title: codsTitle,
        url: codsUrl,
        isLoading: false,
        loadProgress: 100,
        canGoBack: false,
        canGoForward: false,
        history: [codsUrl],
        historyIndex: 0,
        mode: 'astravex_cods',
        lastActiveAt: now,
        workspaceId: activeWorkspace,
      };
      setTabs((prev) => [...prev, codsTab]);
      setActiveTabId(newTabId);
      void recordHistory(codsTitle, codsUrl);
    },
    [activeWorkspace, recordHistory]
  );

  const handleReturnToLoginTab = useCallback(() => {
    const existingLoginTab = tabs.find((tItem) => tItem.mode === 'astravex_login');
    if (existingLoginTab) {
      setActiveTabId(existingLoginTab.id);
    } else {
      void handleNavigateRef.current('https://astravex.login.com');
    }
  }, [tabs]);

  const handlePortalLoginSuccess = useCallback(
    async ({
      token,
      profile,
      autosave,
    }: {
      token: string;
      profile: VortexAccountProfile;
      autosave?: any;
    }) => {
      vaultTokenRef.current = token;
      setVaultProfile(profile);
      setVaultAutoDetected(false);
      setTrustPrompt(null);
      if (autosave) {
        applyAutosaveState(autosave);
      }

      const [{ auth, db, handleFirestoreError, OperationType }, { doc, setDoc }] = await Promise.all([
        import('./lib/firebase'),
        import('firebase/firestore'),
      ]);
      const activeFbUser = auth.currentUser;
      if (activeFbUser) {
        const uid = activeFbUser.uid;
        try {
          await setDoc(
            doc(db, 'users', uid),
            {
              email: activeFbUser.email || profile.email,
              displayName: profile.displayName || activeFbUser.displayName || '',
              photoURL: activeFbUser.photoURL || '',
              lastLoginAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        }
        try {
          await setDoc(
            doc(db, 'users', uid, 'vault', 'astravex_portal'),
            {
              id: 'astravex_portal',
              userId: uid,
              email: profile.email,
              displayName: profile.displayName,
              lastPortalLoginAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vault/astravex_portal`);
        }
      }

      showToast(
        languageRef.current === 'ar'
          ? `✅ تم تسجيل الدخول بنجاح باسم ${profile.displayName || profile.email}!`
          : `✅ Signed in as ${profile.displayName || profile.email}!`
      );
    },
    [applyAutosaveState, showToast]
  );

  const executeSearch = async (queryText: string, engine = 'all', tabIdOverride?: string) => {
    const cleanQuery = queryText.trim();
    if (!cleanQuery) return;
    if (normalizeVortexInternalUrl(cleanQuery) || looksLikeNavigableUrl(cleanQuery)) {
      await handleNavigate(cleanQuery);
      return;
    }
    const targetTabId = tabIdOverride || activeTabIdRef.current || activeTabId;
    const netOk = effectiveIsOnline && (typeof navigator === 'undefined' || navigator.onLine !== false);
    const searchUrl = `search:${cleanQuery}`;
    const isArNow = languageRef.current === 'ar';

    if (!netOk) {
      const qLower = cleanQuery.toLowerCase();
      const internalPages = isArNow
        ? [
            { title: 'فيديو مقارنة Astravex vs Chrome (astravex://ad)', url: 'astravex://ad', snippet: 'شاهد انفجار كروم عند 8 تبويبات فقط مقابل فتح مليون تاب على Astravex بدون استهلاك.' },
            { title: 'رسائل وجروبات بدون نت · Astravex Message', url: 'astravex://message', snippet: 'جروبات ومراسلة محلية بدون إنترنت.' },
            { title: 'الإضافات والمتجر · Astravex Plugins', url: 'astravex://plugins', snippet: 'إدارة الإضافات ودرع الحماية.' },
            { title: 'الإعدادات والهاردوير · Astravex Settings', url: 'astravex://settings', snippet: 'تخصيص الثيم واللغة وفحص عتاد الجهاز.' },
            { title: 'Astravex Flags التجريبية', url: 'astravex://flags', snippet: 'إعدادات تسريع الأداء و WebGL2.' },
            { title: 'التنزيلات والسرعة · Downloads', url: 'astravex://downloads', snippet: 'إدارة التنزيلات وتحديد السرعة.' },
            { title: 'المفضلة · Bookmarks', url: 'astravex://bookmarks', snippet: 'قائمة المواقع المحفوظة.' },
            { title: 'سجل التصفح · History', url: 'astravex://history', snippet: 'الروابط والصفحات التي زرتها.' },
            { title: 'الرئيسية · Astravex Home', url: 'astravex://home', snippet: 'الصفحة الرئيسية والاختصارات.' },
          ]
        : [
            { title: 'Astravex vs Chrome Showcase (astravex://ad)', url: 'astravex://ad', snippet: 'See how Chrome crashes at 8 tabs while Astravex handles unlimited frozen tabs at 0% load.' },
            { title: 'Offline Groups & Messages · Astravex Message', url: 'astravex://message', snippet: 'Local groups and messaging without internet.' },
            { title: 'Extensions & Store · Astravex Plugins', url: 'astravex://plugins', snippet: 'Manage add-ons and privacy shield.' },
            { title: 'Settings & Hardware · Astravex Settings', url: 'astravex://settings', snippet: 'Customize themes, language, and hardware diagnostics.' },
            { title: 'Experimental Astravex Flags', url: 'astravex://flags', snippet: 'Performance boost and WebGL2 flags.' },
            { title: 'Downloads & Speed Manager', url: 'astravex://downloads', snippet: 'Manage downloads and bandwidth caps.' },
            { title: 'Bookmarks', url: 'astravex://bookmarks', snippet: 'Your saved websites list.' },
            { title: 'Browsing History', url: 'astravex://history', snippet: 'Visited links and pages.' },
            { title: 'Astravex Home', url: 'astravex://home', snippet: 'Start page and shortcuts.' },
          ];
      const cachedSites = await listOfflineWebpages();
      const offlineHits = [
        ...internalPages.map((p) => ({ ...p, displayLink: p.url })),
        ...cachedSites.map((s) => ({
          title: `${s.title} (${isArNow ? 'محفوظ بدون نت' : 'Offline Cache'})`,
          url: s.url,
          snippet: isArNow
            ? 'نسخة صفحة ويب محفوظة في ذاكرة جهازك وتعمل بدون إنترنت.'
            : 'Web page snapshot saved on your device for offline viewing.',
          displayLink: s.url,
        })),
        ...bookmarks.map((b) => ({
          title: `${b.title} (${tRef.current.bookmarks})`,
          url: b.url,
          snippet: isArNow ? 'موقع مضاف إلى المفضلة.' : 'Saved bookmark.',
          displayLink: b.url,
        })),
        ...history.slice(0, 30).map((h) => ({
          title: h.title,
          url: h.url,
          snippet: `${isArNow ? 'من سجل التصفح' : 'From history'} · ${h.visitedAt}`,
          displayLink: h.url,
        })),
      ];
      const uniqueMap = new Map<string, { title: string; url: string; snippet: string; displayLink: string }>();
      for (const item of offlineHits) {
        if (!uniqueMap.has(item.url)) uniqueMap.set(item.url, item);
      }
      const ranked = Array.from(uniqueMap.values()).filter(
        (item) =>
          item.title.toLowerCase().includes(qLower) ||
          item.url.toLowerCase().includes(qLower) ||
          item.snippet.toLowerCase().includes(qLower)
      );
      const finalResults = (ranked.length > 0 ? ranked : offlineHits.slice(0, 8)).map((r) => ({
        title: r.title,
        url: r.url,
        displayUrl: r.displayLink,
        siteName: r.url.startsWith('astravex://') || r.url.startsWith('vortex://') ? 'Astravex Offline' : 'Saved Cache',
        snippet: r.snippet,
        badge: isArNow ? 'بدون نت' : 'Offline',
      }));
      const sources = finalResults.map((r) => ({ title: r.title, url: r.url }));

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== targetTabId) return t;
          const newHistory =
            t.history[t.historyIndex] === searchUrl
              ? t.history
              : [...t.history.slice(0, t.historyIndex + 1), searchUrl];
          const newIndex =
            t.history[t.historyIndex] === searchUrl ? t.historyIndex : newHistory.length - 1;
          return {
            ...t,
            url: searchUrl,
            title: isArNow ? `${cleanQuery} - بحث أوفلاين Astravex` : `${cleanQuery} - Offline Search`,
            mode: 'search',
            isLoading: false,
            loadProgress: 100,
            history: newHistory,
            historyIndex: newIndex,
            canGoBack: newIndex > 0,
            canGoForward: newIndex < newHistory.length - 1,
            searchData: {
              query: cleanQuery,
              engine,
              summary: isArNow
                ? `وضع عدم الاتصال: تم البحث محلياً في صفحات Astravex والمواقع المحفوظة والمفضلة والسجل (${finalResults.length} نتيجة).`
                : `Offline Mode: Searched locally across Astravex pages, cached sites, bookmarks, and history (${finalResults.length} results).`,
              sources,
              googleResults: finalResults,
              suggestions: ['astravex://message', 'astravex://bookmarks', 'astravex://downloads'],
              searchTimeMs: 2,
              queries: [cleanQuery],
            },
          };
        })
      );
      recordHistory(isArNow ? `بحث أوفلاين: ${cleanQuery}` : `Offline search: ${cleanQuery}`, searchUrl);
      return;
    }

    const activeProvider = searchEngineRef.current;
    if (engine === 'all' && activeProvider !== 'astravex') {
      const providerMeta = SEARCH_ENGINE_PROVIDERS.find((p) => p.id === activeProvider);
      const targetSearchUrl = buildSearchEngineUrl(activeProvider, cleanQuery);
      await handleNavigate(
        targetSearchUrl,
        `${cleanQuery} - ${providerMeta?.label || activeProvider}`
      );
      return;
    }
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === targetTabId) {
          const newHistory =
            t.history[t.historyIndex] === searchUrl
              ? t.history
              : [...t.history.slice(0, t.historyIndex + 1), searchUrl];
          const newIndex =
            t.history[t.historyIndex] === searchUrl ? t.historyIndex : newHistory.length - 1;
          return {
            ...t,
            url: searchUrl,
            title: isArNow ? `${cleanQuery} - بحث Google` : `${cleanQuery} - Google Search`,
            favicon: undefined,
            mode: 'search',
            isLoading: true,
            loadProgress: 35,
            history: newHistory,
            historyIndex: newIndex,
            canGoBack: newIndex > 0,
            canGoForward: newIndex < newHistory.length - 1,
            searchData: {
              query: cleanQuery,
              engine,
              summary: '',
              sources: [],
              googleResults: [],
              images: [],
              suggestions: [],
              queries: [cleanQuery],
            },
          };
        }
        return t;
      })
    );

    recordHistory(isArNow ? `بحث: ${cleanQuery}` : `Search: ${cleanQuery}`, searchUrl);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: cleanQuery, tab: engine }),
        signal: AbortSignal.timeout(14000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || (isArNow ? 'تعذر جلب نتائج البحث' : 'Failed to fetch search results')
        );
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === targetTabId) {
            return {
              ...t,
              isLoading: false,
              loadProgress: 100,
              searchData: {
                query: cleanQuery,
                engine,
                summary: typeof data?.text === 'string' ? data.text : '',
                sources: Array.isArray(data?.sources) ? data.sources : [],
                googleResults: Array.isArray(data?.googleResults) ? data.googleResults : [],
                images: Array.isArray(data?.images) ? data.images : [],
                suggestions: Array.isArray(data?.suggestions) ? data.suggestions : [],
                searchTimeMs: typeof data?.searchTimeMs === 'number' ? data.searchTimeMs : undefined,
                queries: Array.isArray(data?.searchQueries) ? data.searchQueries : [cleanQuery],
                multiResults: data?.multiResults,
              },
            };
          }
          return t;
        })
      );
    } catch (err: any) {
      showToast(err?.message || (isArNow ? 'حدث خطأ أثناء جلب نتائج البحث' : 'Error fetching search results'));
      setTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                isLoading: false,
                loadProgress: 100,
                searchData: {
                  query: cleanQuery,
                  engine,
                  summary: isArNow
                    ? `تعذر إكمال البحث مؤقتاً: ${err?.message || 'حاول مرة أخرى.'}`
                    : `Could not complete search temporarily: ${err?.message || 'Please try again.'}`,
                  sources: [],
                  googleResults: [],
                  queries: [cleanQuery],
                },
              }
            : t
        )
      );
    }
  };

  const handleNavigate = async (
    inputUrlOrQuery: string,
    explicitTitle?: string,
    explicitFavicon?: string
  ) => {
    const raw = inputUrlOrQuery.trim();
    if (!raw) return;
    const targetTabId = activeTabIdRef.current || activeTabId;

    if (raw.startsWith('search:')) {
      await executeSearch(raw.slice('search:'.length), 'all', targetTabId);
      return;
    }

    const internalNormalized = normalizeVortexInternalUrl(raw);
    if (internalNormalized) {
      const mode = resolveModeFromUrl(internalNormalized);
      const title = getTitleForInternalUrl(internalNormalized, languageRef.current);
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === targetTabId) {
            const newHistory = [...t.history.slice(0, t.historyIndex + 1), internalNormalized];
            return {
              ...t,
              url: internalNormalized,
              title,
              favicon: undefined,
              mode,
              isLoading: false,
              loadProgress: 100,
              history: newHistory,
              historyIndex: newHistory.length - 1,
              canGoBack: newHistory.length > 1,
              canGoForward: false,
            };
          }
          return t;
        })
      );
      recordHistory(title, internalNormalized);
      return;
    }

    if (/^(?:blob:|data:)/i.test(raw)) {
      const isArNow = languageRef.current === 'ar';
      const title =
        explicitTitle ||
        (raw.startsWith('blob:')
          ? isArNow
            ? 'ملف محلي · Astravex'
            : 'Local File · Astravex'
          : isArNow
          ? 'بيانات محلية · Astravex'
          : 'Local Data · Astravex');
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === targetTabId) {
            const newHistory = [...t.history.slice(0, t.historyIndex + 1), raw];
            return {
              ...t,
              url: raw,
              title,
              favicon: explicitFavicon,
              mode: 'web',
              isLoading: false,
              loadProgress: 100,
              history: newHistory,
              historyIndex: newHistory.length - 1,
              canGoBack: newHistory.length > 1,
              canGoForward: false,
            };
          }
          return t;
        })
      );
      return;
    }

    if (isLocalFileLink(raw)) {
      const normalizedFileUrl = normalizeLocalFileUrl(raw);
      const isArNow = languageRef.current === 'ar';
      const fileName = getLocalFileDisplayName(normalizedFileUrl);
      const title =
        explicitTitle || (fileName ? `${fileName}` : isArNow ? 'ملف محلي' : 'Local File');
      const currentTargetTab = tabs.find((t) => t.id === targetTabId) || activeTab;
      if (currentTargetTab?.mode === 'web') {
        webViewHandlesRef.current.get(targetTabId)?.navigateTo(normalizedFileUrl, title);
      }
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === targetTabId) {
            const newHistory =
              t.history[t.historyIndex] === normalizedFileUrl
                ? t.history
                : [...t.history.slice(0, t.historyIndex + 1), normalizedFileUrl];
            const nextIdx =
              t.history[t.historyIndex] === normalizedFileUrl
                ? t.historyIndex
                : newHistory.length - 1;
            return {
              ...t,
              url: normalizedFileUrl,
              title,
              favicon: explicitFavicon,
              mode: 'web',
              isLoading: false,
              loadProgress: 100,
              history: newHistory,
              historyIndex: nextIdx,
              canGoBack: nextIdx > 0,
              canGoForward: nextIdx < newHistory.length - 1,
            };
          }
          return t;
        })
      );
      recordHistory(title, normalizedFileUrl);
      return;
    }

    if (!looksLikeNavigableUrl(raw)) {
      await executeSearch(raw, 'all', targetTabId);
      return;
    }

    const targetUrl = normalizeNavigableUrl(raw);
    const friendly = getFriendlySiteName(targetUrl);
    const title = explicitTitle || friendly?.name || targetUrl.replace(/^https?:\/\//, '');
    const favicon = explicitFavicon || friendly?.favicon;

    const currentTargetTab = tabs.find((t) => t.id === targetTabId) || activeTab;
    const matchedHeavyGame = matchCloudServiceByUrl(targetUrl);
    if (
      matchedHeavyGame &&
      (matchedHeavyGame.id === 'geofs' ||
        matchedHeavyGame.id === 'roadarium' ||
        matchedHeavyGame.id === 'horizon-flight')
    ) {
      setGameOptimize((prev) =>
        prev.serviceId === matchedHeavyGame.id
          ? prev
          : {
              serviceId: matchedHeavyGame.id,
              serviceName: matchedHeavyGame.name,
              engine1Family: matchedHeavyGame.engine1Family,
              engine2Isolated: true,
              resolution: matchedHeavyGame.defaultResolution,
              targetFps: matchedHeavyGame.defaultFps,
              keepEverythingBehind: matchedHeavyGame.keepEverythingBehind,
              streamMode: matchedHeavyGame.streamMode,
              webglFallback: matchedHeavyGame.webglFallback,
            }
      );
    }
    if (currentTargetTab?.mode === 'web') {
      webViewHandlesRef.current.get(targetTabId)?.navigateTo(targetUrl, title);
    }

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === targetTabId) {
          const newHistory =
            t.history[t.historyIndex] === targetUrl
              ? t.history
              : [...t.history.slice(0, t.historyIndex + 1), targetUrl];
          const nextIdx =
            t.history[t.historyIndex] === targetUrl ? t.historyIndex : newHistory.length - 1;
          return {
            ...t,
            url: targetUrl,
            title,
            favicon,
            mode: 'web',
            isLoading: false,
            loadProgress: 100,
            history: newHistory,
            historyIndex: nextIdx,
            canGoBack: nextIdx > 0,
            canGoForward: nextIdx < newHistory.length - 1,
          };
        }
        return t;
      })
    );

    recordHistory(title, targetUrl);
    try {
      const parsed = new URL(targetUrl);
      if (/youtube\.com|youtu\.be/i.test(parsed.hostname)) {
        const q = parsed.searchParams.get('search_query');
        const v = parsed.searchParams.get('v');
        if (q) recordWatchInterest({ query: q });
        else if (v) recordWatchInterest({ videoId: v, title });
      }
    } catch {}
  };

  const handleRootDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const dt = e.dataTransfer;
    if (!dt) return;
    const hasFilesOrLinks =
      Array.from(dt.types || []).some((tp) => tp === 'Files' || tp === 'text/uri-list' || tp === 'text/plain');
    if (!hasFilesOrLinks) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    pcDropCounterRef.current += 1;
    if (!isPcDropActive) setIsPcDropActive(true);
  };

  const handleRootDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      pcDropCounterRef.current = 0;
      setIsPcDropActive(false);
    } else {
      pcDropCounterRef.current = Math.max(0, pcDropCounterRef.current - 1);
      if (pcDropCounterRef.current === 0) setIsPcDropActive(false);
    }
  };

  const handleRootDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const files = e.dataTransfer?.files;
    const uriList = e.dataTransfer?.getData('text/uri-list') || '';
    const plainText = e.dataTransfer?.getData('text/plain') || '';
    const hasFiles = !!files && files.length > 0;
    const rawDropText = (uriList || plainText).trim();
    if (!hasFiles && !rawDropText) {
      pcDropCounterRef.current = 0;
      setIsPcDropActive(false);
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    pcDropCounterRef.current = 0;
    setIsPcDropActive(false);

    if (hasFiles && files) {
      const file = files[0];
      const name = file.name || `file-${Date.now()}`;
      const mime = (file.type || '').toLowerCase();

      if (
        mime.startsWith('video/') ||
        mime.startsWith('audio/') ||
        /\.(mp4|webm|mkv|mov|avi|m4v|mp3|wav|ogg|flac|m4a)$/i.test(name)
      ) {
        const blobUrl = URL.createObjectURL(file);
        await handleNavigate(blobUrl, name);
        showToast(language === 'ar' ? `تشغيل محلي على جهازك: ${name}` : `Playing local media: ${name}`);
        return;
      }

      if (mime === 'text/html' || /\.(html|htm)$/i.test(name)) {
        const blobUrl = URL.createObjectURL(file);
        await handleNavigate(blobUrl, name);
        showToast(language === 'ar' ? `تم فتح الصفحة محلياً: ${name}` : `Opened local HTML: ${name}`);
        return;
      }

      if (mime.startsWith('image/')) {
        const blobUrl = URL.createObjectURL(file);
        await handleNavigate(blobUrl, name);
        showToast(language === 'ar' ? `تم عرض الصورة محلياً: ${name}` : `Opened local image: ${name}`);
        return;
      }

      if (mime.startsWith('text/') || mime.includes('json') || mime.includes('xml') || mime.includes('javascript')) {
        try {
          const blobUrl = URL.createObjectURL(file);
          await handleNavigate(blobUrl, name);
          showToast(language === 'ar' ? `تم فتح الملف في المتصفح: ${name}` : `Opened file in browser: ${name}`);
          return;
        } catch {}
      }

      const blobUrl = URL.createObjectURL(file);
      triggerLocalPcDownload(blobUrl, name);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      showToast(language === 'ar' ? `تم استلام الملف وحفظه: ${name}` : `Received file: ${name}`);
      return;
    }

    const firstUrlLine = rawDropText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith('#'));

    if (firstUrlLine && isLocalFileLink(firstUrlLine)) {
      await handleNavigate(normalizeLocalFileUrl(firstUrlLine));
      return;
    }

    if (firstUrlLine && looksLikeNavigableUrl(firstUrlLine)) {
      const normalizedDrop = normalizeNavigableUrl(firstUrlLine);
      if (/^https?:\/\//i.test(normalizedDrop)) {
        try {
          const ctrl = new AbortController();
          const tm = setTimeout(() => ctrl.abort(), 1800);
          const res = await fetch(`/api/inspect-target?url=${encodeURIComponent(normalizedDrop)}`, {
            signal: ctrl.signal,
          });
          clearTimeout(tm);
          const info = await res.json().catch(() => null);
          if (res.ok && info?.command?.command === 'download') {
            void handleStartDownload(info.command.url || normalizedDrop, false, info.command.filename, true);
            return;
          }
        } catch {}
      }
      await handleNavigate(normalizedDrop);
      return;
    }

    if (firstUrlLine) {
      await handleNavigate(firstUrlLine);
    }
  };

  const handleOpenChromeStore = useCallback(() => {
    void handleNavigate(
      CHROME_WEB_STORE_URL,
      'Chrome Web Store',
      'https://ssl.gstatic.com/chrome/webstore/images/icon_48px.png'
    );
  }, []);

  const handleSyncTabMeta = useCallback(
    (
      syncedUrl: string,
      syncedTitle?: string,
      navState?: { canGoBack: boolean; canGoForward: boolean; favicon?: string; isLoading?: boolean },
      explicitTabId?: string
    ) => {
      const cleanUrl = syncedUrl.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) return;
      const targetTabId = explicitTabId || activeTabIdRef.current || activeTabId;
      const friendly = getFriendlySiteName(cleanUrl);
      const isNativeWv2 = detectNativeBridgeRuntime() === 'webview2';
      const resolvedTitle =
        (syncedTitle && syncedTitle.trim()) ||
        friendly.name ||
        cleanUrl.replace(/^https?:\/\//, '');
      const validNativeFavicon =
        navState?.favicon && /^(?:https?:\/\/|data:image\/)/i.test(navState.favicon.trim())
          ? navState.favicon.trim()
          : '';

      setTabs((prev) => {
        const cur = prev.find((t) => t.id === targetTabId && t.mode === 'web');
        if (!cur) return prev;
        const nextFavicon = validNativeFavicon || friendly.favicon || cur.favicon;
        const currentHead = cur.history[cur.historyIndex];
        const urlChanged = currentHead !== cleanUrl;
        const nextHistory = urlChanged
          ? [...cur.history.slice(0, cur.historyIndex + 1), cleanUrl]
          : cur.history;
        const nextIndex = urlChanged ? nextHistory.length - 1 : cur.historyIndex;
        const nextCanGoBack = navState
          ? isNativeWv2
            ? Boolean(navState.canGoBack)
            : navState.canGoBack || nextIndex > 0
          : nextIndex > 0;
        const nextCanGoForward = navState
          ? isNativeWv2
            ? Boolean(navState.canGoForward)
            : navState.canGoForward || nextIndex < nextHistory.length - 1
          : false;
        const nextIsLoading =
          typeof navState?.isLoading === 'boolean' ? navState.isLoading : false;
        const nextLoadProgress = nextIsLoading ? 65 : 100;

        if (
          cur.url === cleanUrl &&
          cur.title === resolvedTitle &&
          cur.favicon === nextFavicon &&
          cur.canGoBack === nextCanGoBack &&
          cur.canGoForward === nextCanGoForward &&
          cur.isLoading === nextIsLoading &&
          !urlChanged
        ) {
          return prev;
        }

        return prev.map((t) =>
          t.id === targetTabId && t.mode === 'web'
            ? {
                ...t,
                url: cleanUrl,
                title: resolvedTitle,
                favicon: nextFavicon,
                isLoading: nextIsLoading,
                loadProgress: nextLoadProgress,
                history: nextHistory,
                historyIndex: nextIndex,
                canGoBack: nextCanGoBack,
                canGoForward: nextCanGoForward,
              }
            : t
        );
      });
    },
    [activeTabId]
  );

  const handleGoBack = () => {
    if (!activeTab) return;
    if (activeTab.mode === 'web') {
      if (webViewRef.current?.goBack()) return;
      if (detectNativeBridgeRuntime() === 'webview2' && activeTab.canGoBack) {
        window.BrowserBridge?.goBack(activeTab.id);
        return;
      }
    }
    if (activeTab.historyIndex <= 0) return;
    const newIndex = activeTab.historyIndex - 1;
    const targetUrl = activeTab.history[newIndex];
    const mode = resolveModeFromUrl(targetUrl);
    const friendly = mode === 'web' ? getFriendlySiteName(targetUrl) : null;

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          return {
            ...t,
            url: targetUrl,
            title:
              mode === 'search'
                ? `Astravex: ${targetUrl.slice(7)}`
                : mode === 'web'
                ? friendly?.name || targetUrl.replace(/^https?:\/\//, '')
                : getTitleForInternalUrl(targetUrl),
            favicon:
              mode === 'search'
                ? 'https://www.google.com/favicon.ico'
                : mode === 'web'
                ? friendly?.favicon
                : undefined,
            historyIndex: newIndex,
            canGoBack: newIndex > 0,
            canGoForward: true,
            mode,
          };
        }
        return t;
      })
    );
  };

  const handleGoForward = () => {
    if (!activeTab) return;
    if (activeTab.mode === 'web') {
      if (webViewRef.current?.goForward()) return;
      if (detectNativeBridgeRuntime() === 'webview2' && activeTab.canGoForward) {
        window.BrowserBridge?.goForward(activeTab.id);
        return;
      }
    }
    if (activeTab.historyIndex >= activeTab.history.length - 1) return;
    const newIndex = activeTab.historyIndex + 1;
    const targetUrl = activeTab.history[newIndex];
    const mode = resolveModeFromUrl(targetUrl);
    const friendly = mode === 'web' ? getFriendlySiteName(targetUrl) : null;

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          return {
            ...t,
            url: targetUrl,
            title:
              mode === 'search'
                ? `Astravex: ${targetUrl.slice(7)}`
                : mode === 'web'
                ? friendly?.name || targetUrl.replace(/^https?:\/\//, '')
                : getTitleForInternalUrl(targetUrl),
            favicon:
              mode === 'search'
                ? 'https://www.google.com/favicon.ico'
                : mode === 'web'
                ? friendly?.favicon
                : undefined,
            historyIndex: newIndex,
            canGoBack: true,
            canGoForward: newIndex < t.history.length - 1,
            mode,
          };
        }
        return t;
      })
    );
  };

  const handleReload = (hardReset: boolean | unknown = false) => {
    if (!activeTab) return;
    const isHardReset = hardReset === true;
    const isArNow = languageRef.current === 'ar';
    if (activeTab.mode === 'web') {
      if (webViewRef.current) {
        webViewRef.current.reload(isHardReset);
      } else if (detectNativeBridgeRuntime() === 'webview2') {
        window.BrowserBridge?.reload(isHardReset, activeTab.id);
      }
      showToast(
        isHardReset
          ? isArNow
            ? 'تمت إعادة بناء الصفحة بالكامل'
            : 'Full page hard-reloaded'
          : isArNow
          ? 'تم تحديث الصفحة في نفس المكان'
          : 'Page reloaded in place'
      );
    } else if (activeTab.mode === 'search' && activeTab.searchData?.query) {
      executeSearch(activeTab.searchData.query, activeTab.searchData.engine || 'all', activeTab.id);
      showToast(isArNow ? 'تم تحديث نتائج البحث' : 'Search results updated');
    } else {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, isLoading: true, loadProgress: 60 } : t))
      );
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
      }
      reloadTimerRef.current = window.setTimeout(() => {
        reloadTimerRef.current = null;
        setTabs((prev) =>
          prev.map((t) => (t.id === activeTab.id ? { ...t, isLoading: false, loadProgress: 100 } : t))
        );
        showToast(languageRef.current === 'ar' ? 'تم تحديث الصفحة' : 'Page reloaded');
      }, 360);
    }
  };

  const handleGoHome = () => {
    void handleNavigate('astravex://home');
  };

  const handleAddBookmark = async (title: string, url: string, favicon?: string) => {
    const bmId = `bm-${Date.now()}`;
    const isArNow = languageRef.current === 'ar';
    const cleanTitle = (title || url || (isArNow ? 'إشارة مرجعية' : 'Bookmark')).slice(0, 500);
    const cleanUrl = (url || '').slice(0, 2000);
    const cleanFavicon = typeof favicon === 'string' && favicon.trim() ? favicon.trim().slice(0, 2000) : undefined;
    const newBm: Bookmark = {
      id: bmId,
      title: cleanTitle,
      url: cleanUrl,
      addedAt: new Date().toLocaleDateString(isArNow ? 'ar-SA' : undefined).slice(0, 100),
      ...(cleanFavicon ? { favicon: cleanFavicon } : {}),
    };
    setBookmarks((prev) => [newBm, ...prev]);
    showToast(isArNow ? 'تمت الإضافة إلى المفضلة' : 'Added to Bookmarks');

    if (user) {
      const [{ db, handleFirestoreError, OperationType }, { doc, setDoc }] = await Promise.all([
        import('./lib/firebase'),
        import('firebase/firestore'),
      ]);
      try {
        await setDoc(doc(db, 'users', user.uid, 'bookmarks', bmId), {
          id: newBm.id,
          title: newBm.title,
          url: newBm.url,
          addedAt: newBm.addedAt,
          ...(cleanFavicon ? { favicon: cleanFavicon } : {}),
          userId: user.uid,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/bookmarks/${bmId}`);
      }
    }
  };

  const handleRemoveBookmark = async (id: string) => {
    const target = bookmarks.find((b) => b.id === id);
    const decision = await requestPermissionDecision({
      kind: 'delete_confirm',
      detail: target?.title || id,
    });
    if (decision === 'deny') return;

    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    showToast(languageRef.current === 'ar' ? 'تمت الإزالة من المفضلة' : 'Removed from Bookmarks');
    if (user) {
      const [{ db, handleFirestoreError, OperationType }, { doc, deleteDoc }] = await Promise.all([
        import('./lib/firebase'),
        import('firebase/firestore'),
      ]);
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/bookmarks/${id}`);
      }
    }
  };

  const handleClearHistoryWithConfirm = useCallback(async () => {
    const decision = await requestPermissionDecision({
      kind: 'delete_confirm',
      detail: language === 'ar' ? `سجل التصفح (${history.length})` : `Browsing History (${history.length})`,
    });
    if (decision === 'deny') return;
    setHistory([]);
    showToast(`${t.clearHistory} ✓`);
  }, [history.length, language, requestPermissionDecision, showToast, t.clearHistory]);

  const currentBookmark = bookmarks.find((b) => b.url === activeTab?.url);
  const handleToggleBookmarkCurrent = () => {
    if (!activeTab) return;
    if (currentBookmark) {
      void handleRemoveBookmark(currentBookmark.id);
    } else {
      void handleAddBookmark(activeTab.title || activeTab.url, activeTab.url, activeTab.favicon);
    }
  };

  const handleTogglePlugin = (pluginId: string) => {
    setPlugins((prev) =>
      prev.map((p) => (p.id === pluginId ? { ...p, enabled: !p.enabled } : p))
    );
  };

  const handleToggleInstallPlugin = (pluginId: string) => {
    const target = plugins.find((p) => p.id === pluginId);
    if (target && target.installed && /^(?:cws-|amo-|xpi-)/.test(pluginId)) {
      fetch('/api/extensions/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pluginId.replace(/^(?:cws-|amo-|xpi-)/, '') }),
      }).catch(() => {});
      setPlugins((prev) => prev.filter((p) => p.id !== pluginId));
      showToast(
        languageRef.current === 'ar'
          ? `تمت إزالة الإضافة: ${target.name}`
          : `Removed extension: ${target.nameEn || target.name}`
      );
      return;
    }
    setPlugins((prev) =>
      prev.map((p) =>
        p.id === pluginId ? { ...p, installed: !p.installed, enabled: !p.installed } : p
      )
    );
  };

  const handleTogglePinPlugin = (pluginId: string) => {
    setPlugins((prev) =>
      prev.map((p) => (p.id === pluginId ? { ...p, pinned: !p.pinned } : p))
    );
  };

  const handleRunPlugin = (pluginId: string) => {
    const existing = plugins.find((p) => p.id === pluginId);
    if (/^(?:cws-|amo-|xpi-)/.test(pluginId)) {
      if (existing) {
        const nextEnabled = !existing.enabled;
        setPlugins((prev) =>
          prev.map((p) => (p.id === pluginId ? { ...p, installed: true, enabled: nextEnabled } : p))
        );
        webViewRef.current?.runPlugin?.(pluginId, nextEnabled);
        showToast(
          nextEnabled
            ? languageRef.current === 'ar'
              ? `تم تشغيل الإضافة داخل الصفحات: ${existing.name} ✓`
              : `Extension active on web pages: ${existing.nameEn || existing.name} ✓`
            : languageRef.current === 'ar'
            ? `تم إيقاف الإضافة مؤقتاً: ${existing.name}`
            : `Extension paused: ${existing.nameEn || existing.name}`
        );
      } else if (pluginId.startsWith('amo-')) {
        const slug = pluginId.replace(/^amo-/, '');
        void handleNavigate(
          `https://addons.mozilla.org/firefox/addon/${encodeURIComponent(slug)}/`,
          'Mozilla Add-ons (AMO)',
          'https://addons.mozilla.org/favicon.ico'
        );
      } else {
        handleOpenChromeStore();
      }
      return;
    }
    if (pluginId === 'ad-shield') {
      const nextVal = !shieldEnabled;
      handleTogglePlugin('ad-shield');
      webViewRef.current?.runPlugin?.('ad-shield', nextVal);
      showToast(
        nextVal
          ? languageRef.current === 'ar'
            ? 'تم تفعيل درع الحماية ✓'
            : 'Protection shield activated ✓'
          : languageRef.current === 'ar'
          ? 'تم إيقاف درع الحماية'
          : 'Protection shield paused'
      );
      return;
    }
    if (existing) {
      const nextEnabled = existing.installed ? !existing.enabled : true;
      setPlugins((prev) =>
        prev.map((p) =>
          p.id === pluginId ? { ...p, installed: true, enabled: nextEnabled } : p
        )
      );
      webViewRef.current?.runPlugin?.(pluginId, nextEnabled);
      showToast(
        nextEnabled
          ? languageRef.current === 'ar'
            ? `تم تشغيل الإضافة فوراً: ${existing.name} ✓`
            : `Plugin activated: ${existing.nameEn || existing.name} ✓`
          : languageRef.current === 'ar'
          ? `تم إيقاف الإضافة: ${existing.name}`
          : `Plugin paused: ${existing.nameEn || existing.name}`
      );
    } else if (pluginId === 'json-formatter') {
      webViewRef.current?.runPlugin?.('json-formatter', true);
      void handleNavigate('astravex://serpapi');
    }
  };

  // Game mode handlers removed

  const handleChangeFlag = (key: keyof VortexFlags, value: boolean) => {
    setFlags((prev) => ({ ...prev, [key]: value }));
    showToast(languageRef.current === 'ar' ? 'تم تحديث إعداد Astravex Flag' : 'Astravex Flag updated');
  };

  const handleResetFlags = () => {
    setFlags(DEFAULT_VORTEX_FLAGS);
    showToast(
      languageRef.current === 'ar'
        ? 'تمت استعادة الإعدادات الافتراضية لـ Astravex Flags'
        : 'Astravex Flags reset to defaults'
    );
  };

  const handleUpdateEngineConfig = (patch: Partial<AstravexEngineConfig>) => {
    setEngineConfig((prev) => deriveWebCoreConfig(prev, patch));
    showToast(
      languageRef.current === 'ar'
        ? 'تم تحديث محرك Astravex WebCore تلقائياً ✓'
        : 'Astravex WebCore engine updated automatically ✓'
    );
  };

  const handleResetEngineConfig = () => {
    setEngineConfig(DEFAULT_ASTRAVEX_ENGINE_CONFIG);
    showToast(
      languageRef.current === 'ar'
        ? 'تمت استعادة وضع التعرف التلقائي للمحرك (Auto Native) ✓'
        : 'Auto Native WebCore identity restored ✓'
    );
  };

  const handleSelectHostEngine = useCallback(
    async (choice: AstravexHostEngineChoice, options?: { triggerInstaller?: boolean }) => {
      setBusyHostEngineChoice(choice);
      const isArNow = languageRef.current === 'ar';
      try {
        if (choice === 'chromium') {
          let resolvedVersion: string = ASTRAVEX_CHROMIUM_DEFAULT_VERSION;
          let isLive = false;
          try {
            const resp = await fetch('/api/chromium/status', {
              signal: AbortSignal.timeout(5500),
            });
            if (resp.ok) {
              const data = await resp.json();
              if (data?.version) resolvedVersion = String(data.version);
              isLive = Boolean(data?.live);
            }
          } catch {}
          setChromiumInfo({ version: resolvedVersion, live: isLive });
          setPreferredHostEngine('chromium');
          setHostEngineChoice('chromium');
          const nextConfig = deriveWebCoreConfig(engineConfig, ASTRAVEX_CHROMIUM_PRESET);
          setEngineConfig(nextConfig);
          syncFlagsToNativeEngine(flags, nextConfig, {
            ramGb: hardwareInfo?.memoryGb,
          });
          showToast(
            isArNow
              ? `تم جلب محرك Chromium ${resolvedVersion} وربطه بالمواقع والخدمات ✓`
              : `Chromium ${resolvedVersion} engine & services activated ✓`
          );
          return;
        }

        setPreferredHostEngine('webview2');
        setHostEngineChoice('webview2');
        const nextConfig = deriveWebCoreConfig(engineConfig, {
          engineFamily: 'chromium',
          pinnedUserAgent: '',
          platform: 'Win32',
          vendor: 'Google Inc.',
          selfLinkAutoBuild: true,
        });
        setEngineConfig(nextConfig);
        syncFlagsToNativeEngine(flags, nextConfig, {
          ramGb: hardwareInfo?.memoryGb,
        });

        const nativeRuntime = detectNativeBridgeRuntime();
        if (options?.triggerInstaller && nativeRuntime !== 'webview2') {
          const link = document.createElement('a');
          link.href = WEBVIEW2_PACKAGE_META.webview2RuntimeInstallerUrl;
          link.download = 'AstravexWebCoreSetup.exe';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          showToast(
            isArNow
              ? 'جاري تنزيل مثبت محرك Astravex المستقل (موصى به للأداء) ✓'
              : 'Downloading official Astravex Standalone Engine runtime (Recommended) ✓'
          );
        } else {
          showToast(
            isArNow
              ? 'تم اعتماد محرك WebView2 الموصى به ✓'
              : 'Recommended WebView2 engine activated ✓'
          );
        }
      } finally {
        setBusyHostEngineChoice(null);
      }
    },
    [engineConfig, flags, hardwareInfo?.memoryGb, showToast]
  );

  // Expose official window.BrowserBridge for external C# WebView2 / Electron hosts
  const browserBridgeHandlersRef = useRef<BrowserBridgeHandlers>({});
  browserBridgeHandlersRef.current = {
    navigate: (url: string) => {
      void handleNavigateRef.current(url);
    },
    goBack: () => {
      handleGoBack();
    },
    goForward: () => {
      handleGoForward();
    },
    reload: (hardReset?: boolean) => {
      handleReload(Boolean(hardReset));
    },
    selectTab: (tabId: string) => {
      setActiveTabId(tabId);
    },
    closeTab: (tabId: string) => {
      handleCloseTab(tabId);
    },
    setUserAgent: (ua: string) => {
      setEngineConfig((prev) => deriveWebCoreConfig(prev, { pinnedUserAgent: ua }));
    },
    setAdBlockEnabled: (enabled: boolean) => {
      const next = Boolean(enabled);
      setShieldSettings((prev) => ({ ...prev, enabled: next }));
      setPlugins((prev) =>
        prev.map((p) => (p.id === 'ad-shield' ? { ...p, enabled: next } : p))
      );
    },
    setShieldSettings: (next: ShieldProtectionSettings) => {
      setShieldSettings(next);
      setPlugins((prev) =>
        prev.map((p) => (p.id === 'ad-shield' ? { ...p, enabled: Boolean(next.enabled) } : p))
      );
    },
    getState: () => ({
      userAgent: engineConfig.pinnedUserAgent || (typeof navigator !== 'undefined' ? navigator.userAgent : ''),
      adBlockEnabled: shieldEnabled,
    }),
  };

  useEffect(() => {
    const bridge = installBrowserBridge(browserBridgeHandlersRef);
    const unsubscribe = bridge.onStateChange((ev) => {
      const targetTabId = ev.tabId || activeTabIdRef.current;
      if (ev.type === 'open-new-tab' && ev.url) {
        handleOpenUrlInNewTabRef.current(ev.url, ev.title, ev.favicon);
        return;
      }
      if (ev.type === 'context-menu') {
        const sel = (ev.selectedText || '').trim();
        const targetKind: ContextMenuState['targetKind'] = ev.imageUrl
          ? 'image'
          : ev.linkUrl
          ? 'link'
          : sel
          ? 'selection'
          : 'page';
        setContextMenu({
          x: Math.max(8, Number(ev.x) || 24),
          y: Math.max(8, Number(ev.y) || 24),
          isWebCanvas: true,
          targetKind,
          canvasClientX: Math.max(8, Number(ev.x) || 24),
          canvasClientY: Math.max(8, Number(ev.y) || 24),
          selectedText: sel,
          linkUrl: ev.linkUrl || undefined,
          imageUrl: ev.imageUrl || undefined,
        });
        return;
      }
      if (ev.type === 'ad-blocked' && ev.host) {
        setBlockedCount((c) => c + 1);
      } else if (ev.type === 'favicon-changed' && ev.favicon) {
        const nextFav = ev.favicon.trim();
        if (/^(?:https?:\/\/|data:image\/)/i.test(nextFav)) {
          setTabs((prev) =>
            prev.map((tItem) =>
              tItem.id === targetTabId && tItem.favicon !== nextFav
                ? { ...tItem, favicon: nextFav }
                : tItem
            )
          );
        }
      } else if (ev.type === 'url-changed' && ev.url) {
        const nextUrl = ev.url;
        const friendly = getFriendlySiteName(nextUrl);
        const validFav =
          ev.favicon && /^(?:https?:\/\/|data:image\/)/i.test(ev.favicon.trim())
            ? ev.favicon.trim()
            : '';
        setTabs((prev) =>
          prev.map((tItem) =>
            tItem.id === targetTabId
              ? {
                  ...tItem,
                  url: nextUrl,
                  title: (ev.title && ev.title.trim()) || friendly.name || tItem.title,
                  favicon: validFav || friendly.favicon || tItem.favicon,
                  isLoading: typeof ev.isLoading === 'boolean' ? ev.isLoading : tItem.isLoading,
                  canGoBack: typeof ev.canGoBack === 'boolean' ? ev.canGoBack : tItem.canGoBack,
                  canGoForward: typeof ev.canGoForward === 'boolean' ? ev.canGoForward : tItem.canGoForward,
                }
              : tItem
          )
        );
      } else if (ev.type === 'title-changed' && ev.title) {
        const nextTitle = ev.title;
        setTabs((prev) =>
          prev.map((tItem) => (tItem.id === targetTabId ? { ...tItem, title: nextTitle } : tItem))
        );
      } else if (ev.type === 'audio-state') {
        const playing = Boolean(ev.hasAudio);
        setTabs((prev) =>
          prev.map((tItem) =>
            tItem.id === targetTabId && Boolean(tItem.hasAudio) !== playing
              ? { ...tItem, hasAudio: playing }
              : tItem
          )
        );
      } else if (ev.type === 'history-state') {
        setTabs((prev) =>
          prev.map((tItem) =>
            tItem.id === targetTabId
              ? {
                  ...tItem,
                  isLoading: typeof ev.isLoading === 'boolean' ? ev.isLoading : tItem.isLoading,
                  canGoBack: typeof ev.canGoBack === 'boolean' ? ev.canGoBack : tItem.canGoBack,
                  canGoForward: typeof ev.canGoForward === 'boolean' ? ev.canGoForward : tItem.canGoForward,
                }
              : tItem
          )
        );
      } else if (
        (ev.type === 'download-started' ||
          ev.type === 'download-progress' ||
          ev.type === 'download-completed') &&
        ev.downloadId
      ) {
        const dlId = ev.downloadId;
        const received = Math.max(0, Number(ev.bytesReceived) || 0);
        const total = typeof ev.totalBytes === 'number' && ev.totalBytes > 0 ? ev.totalBytes : -1;
        const rawState =
          ev.type === 'download-completed'
            ? ev.state === 'interrupted'
              ? 'interrupted'
              : 'complete'
            : ev.state || 'in_progress';
        const status: DownloadItem['status'] =
          rawState === 'complete'
            ? 'completed'
            : rawState === 'paused'
            ? 'paused'
            : rawState === 'interrupted'
            ? 'failed'
            : 'downloading';
        const progress =
          status === 'completed'
            ? 100
            : total > 0
            ? Math.min(99, Math.floor((received / total) * 100))
            : -1;
        const formatSize = (bytes: number) => {
          if (bytes < 1024) return `${bytes} B`;
          if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
          return `${(bytes / 1048576).toFixed(2)} MB`;
        };
        const sizeLabel = total > 0 ? formatSize(total) : received > 0 ? formatSize(received) : '—';
        const displayName = (ev.filename && ev.filename.trim()) || dlId;

        setDownloads((prev) => {
          const idx = prev.findIndex((item) => item.id === dlId);
          const existing = idx >= 0 ? prev[idx] : null;
          const nextItem: DownloadItem = {
            id: dlId,
            filename: displayName !== dlId ? displayName : existing?.filename || dlId,
            url: ev.url || existing?.url || '',
            size: sizeLabel,
            progress,
            status,
            state: rawState === 'paused' ? 'in_progress' : rawState,
            canResume: typeof ev.canResume === 'boolean' ? ev.canResume : existing?.canResume,
            bytesReceived: received,
            downloadedBytes: received,
            totalBytes: total > 0 ? total : existing?.totalBytes,
            currentSpeedKbps: status === 'downloading' ? existing?.currentSpeedKbps || 0 : 0,
          };
          if (idx >= 0) {
            const copy = prev.slice();
            copy[idx] = nextItem;
            return copy;
          }
          return [nextItem, ...prev];
        });

        setSessionDownloadIds((prev) => (prev.includes(dlId) ? prev : [dlId, ...prev]));
        setDownloadShelfDismissed(true);

        if (ev.type === 'download-started') {
          setAutoOpenDownloadsTick((n) => n + 1);
          triggerDownloadFly({ filename: displayName, url: ev.url, kind: 'start' });
          showToast(
            languageRef.current === 'ar'
              ? `بدأ تنزيل: ${displayName}`
              : `Download started: ${displayName}`
          );
        } else if (ev.type === 'download-completed') {
          if (status === 'completed') {
            triggerDownloadFly({ filename: displayName, url: ev.url, kind: 'complete' });
          }
          showToast(
            status === 'completed'
              ? languageRef.current === 'ar'
                ? `اكتمل تنزيل: ${displayName}`
                : `Download complete: ${displayName}`
              : languageRef.current === 'ar'
              ? `توقف تنزيل: ${displayName}`
              : `Download interrupted: ${displayName}`
          );
        }
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        }
      } else {
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
      return next;
    });
  };

  const handleWindowAction = useCallback((action: 'minimize' | 'maximize' | 'close') => {
    const isNative = detectNativeBridgeRuntime() === 'webview2';
    if (winAnimTimerRef.current !== null) {
      window.clearTimeout(winAnimTimerRef.current);
      winAnimTimerRef.current = null;
    }
    if (action === 'maximize') {
      setWinAnimState('maximizing');
      if (isNative) {
        window.BrowserBridge?.maximizeWindow();
      } else {
        handleToggleFullscreen();
      }
      winAnimTimerRef.current = window.setTimeout(() => {
        setWinAnimState('idle');
        winAnimTimerRef.current = null;
      }, 240);
      return;
    }
    if (action === 'minimize') {
      setWinAnimState('minimizing');
      winAnimTimerRef.current = window.setTimeout(() => {
        winAnimTimerRef.current = null;
        if (isNative) {
          window.BrowserBridge?.minimizeWindow();
          setWinAnimState('idle');
        } else {
          setWinOverlay('minimized');
          setWinAnimState('idle');
        }
      }, 210);
      return;
    }
    setWinAnimState('closing');
    winAnimTimerRef.current = window.setTimeout(() => {
      winAnimTimerRef.current = null;
      if (isNative) {
        window.BrowserBridge?.closeWindow();
      } else {
        setWinOverlay('closed');
        setWinAnimState('idle');
      }
    }, 200);
  }, [handleToggleFullscreen]);

  const handleRestoreWindow = useCallback(() => {
    setWinOverlay('none');
    setWinAnimState('restoring');
    if (winAnimTimerRef.current !== null) window.clearTimeout(winAnimTimerRef.current);
    winAnimTimerRef.current = window.setTimeout(() => {
      setWinAnimState('idle');
      winAnimTimerRef.current = null;
    }, 250);
  }, []);

  const getSiteHost = useCallback((rawUrl?: string) => {
    try {
      return new URL(rawUrl || '').hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
      return '';
    }
  }, []);

  const getSiteThemeOverride = useCallback(
    (rawUrl?: string): 'auto' | 'dark' | 'light' => {
      const host = getSiteHost(rawUrl);
      if (!host) return 'auto';
      return siteThemeOverrides[host] || 'auto';
    },
    [getSiteHost, siteThemeOverrides]
  );

  const handleChangeSiteTheme = useCallback(
    (mode: 'auto' | 'dark' | 'light') => {
      const host = getSiteHost(activeTab?.url);
      if (!host) return;
      setSiteThemeOverrides((prev) => ({ ...prev, [host]: mode }));
      const label =
        mode === 'dark'
          ? languageRef.current === 'ar' ? 'الداكن' : 'Dark'
          : mode === 'light'
          ? languageRef.current === 'ar' ? 'الفاتح' : 'Light'
          : languageRef.current === 'ar' ? 'التلقائي' : 'Auto';
      showToast(
        languageRef.current === 'ar'
          ? `تم ضبط مظهر ${host} على ${label} ✓`
          : `Set ${host} theme to ${label} ✓`
      );
    },
    [activeTab?.url, getSiteHost, showToast]
  );

  const handleCopyCleanUrl = useCallback(() => {
    const raw = activeTab?.url || '';
    let cleaned = raw;
    try {
      const u = new URL(raw);
      const dropKeys = ['fbclid', 'gclid', 'yclid', 'mc_cid', 'mc_eid', 'ref_src', 'igsh', 'si'];
      for (const key of Array.from(u.searchParams.keys())) {
        if (/^utm_/i.test(key) || dropKeys.includes(key.toLowerCase())) {
          u.searchParams.delete(key);
        }
      }
      cleaned = u.toString();
    } catch {}
    navigator.clipboard?.writeText(cleaned).catch(() => {});
    showToast(
      languageRef.current === 'ar'
        ? 'تم نسخ الرابط النظيف بدون أدوات تتبع ✓'
        : 'Copied clean link without trackers ✓'
    );
  }, [activeTab?.url, showToast]);

  const handleTranslatePage = useCallback(
    (targetLang: 'ar' | 'en') => {
      const raw = activeTab?.url || '';
      if (!/^https?:\/\//i.test(raw)) return;
      const translateUrl = `https://translate.google.com/translate?sl=auto&tl=${targetLang}&u=${encodeURIComponent(raw)}`;
      handleOpenUrlInNewTab(
        translateUrl,
        targetLang === 'ar' ? `ترجمة · ${activeTab?.title || raw}` : `Translate · ${activeTab?.title || raw}`
      );
    },
    [activeTab?.title, activeTab?.url, handleOpenUrlInNewTab]
  );

  // Cloud gaming handlers removed

  const handleVoiceSearch = () => {
    const speechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const isArNow = languageRef.current === 'ar';
    if (speechRecognition) {
      try {
        const recognition = new speechRecognition();
        recognition.lang = isArNow ? 'ar-SA' : 'en-US';
        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          void executeSearch(transcript);
        };
        recognition.onerror = () => {
          showToast(isArNow ? 'تعذر التقاط الصوت حالياً' : 'Could not capture audio right now');
        };
        recognition.start();
        showToast(isArNow ? 'جاري الاستماع للصوت...' : 'Listening for voice...');
      } catch {
        showToast(isArNow ? 'البحث الصوتي غير مدعوم في هذا المتصفح' : 'Voice search is not supported in this browser');
      }
    } else {
      showToast(isArNow ? 'البحث الصوتي غير مدعوم في هذا المتصفح' : 'Voice search is not supported in this browser');
    }
  };

  const handleToggleSmartPerformance = useCallback(() => {
    setSmartPerformance((prev) => {
      const next = !prev;
      if (next) {
        setMemorySaverMode('maximum');
        applySmartPerformanceRocketProfile(false);
        setEngineConfig((gc) => ({
          ...gc,
          customPrefs: {
            ...gc.customPrefs,
            'webcore.memory.unloadIdleTabs': 'true',
            'webcore.privacy.trackerShield': 'false',
            'webcore.worker.pool': detectedSpeedProfile.tier === 'potato' ? '2' : '4',
          },
        }));
        showToast(
          languageRef.current === 'ar'
            ? 'تم تفعيل Smart Performance (توفير الرام مع الحفاظ على سلاسة الأنيميشن) ✓'
            : 'Smart Performance ON (low RAM with smooth animations kept active) ✓'
        );
      } else {
        setLowPowerMotion(false);
        applySmartPerformanceRocketProfile(false);
        showToast(
          languageRef.current === 'ar'
            ? 'تم إيقاف وضع الأداء الذكي (Smart Performance)'
            : 'Smart Performance OFF'
        );
      }
      return next;
    });
  }, [detectedSpeedProfile.tier, showToast]);

  const handleTriggerPwaInstall = useCallback(async () => {
    const accepted = await installPwa();
    if (accepted) {
      showToast(
        languageRef.current === 'ar'
          ? 'تم تثبيت Astravex كتطبيق مستقل على شريط المهام بنجاح!'
          : 'Astravex installed as a standalone desktop app ✓'
      );
    }
  }, [installPwa, showToast]);

  const handleDownloadDesktopPackage = useCallback(
    (targetUrl?: string) => {
      const rawUrl = targetUrl || (activeTab?.mode === 'web' ? activeTab.url : '');
      const isArNow = languageRef.current === 'ar';
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        showToast(isArNow ? 'افتح موقعاً أولاً لتنزيل مثبّت التطبيق' : 'Open a website first to download its app installer');
        return;
      }
      let hostLabel = 'Site';
      try {
        hostLabel = new URL(rawUrl).hostname.replace(/^www\./i, '');
      } catch {}
      const appTitle = String(siteInstallSupport?.appName || hostLabel.split('.')[0] || 'Site').trim();
      const safeSlug = hostLabel.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'site';
      const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.userAgent || navigator.platform || '');
      const installerEndpoint = isWindows
        ? `/api/site-install-bat?url=${encodeURIComponent(rawUrl)}&name=${encodeURIComponent(appTitle)}`
        : `/api/site-install-sh?url=${encodeURIComponent(rawUrl)}&name=${encodeURIComponent(appTitle)}`;
      const installerFile = isWindows ? `Install-${safeSlug}-App.bat` : `install-${safeSlug}-app.sh`;

      triggerLocalPcDownload(installerEndpoint, installerFile);
      showToast(
        isArNow
          ? `تم تنزيل مثبّت ${appTitle} (${installerFile}) — شغّله لإنشاء الاختصار ✓`
          : `Downloaded ${installerFile} — run it to create shortcuts ✓`
      );
    },
    [activeTab?.mode, activeTab?.url, siteInstallSupport?.appName, showToast, triggerLocalPcDownload]
  );

  const handleDownloadTauriDesktop = useCallback(() => {
    triggerLocalPcDownload('/api/tauri-desktop-package', 'Astravex-Tauri-WebView2-Multiwebview.zip');
    showToast(
      'Downloading Astravex Tauri v2 + WebView2 project — extract & run Setup-And-Run-Windows.bat'
    );
  }, [showToast, triggerLocalPcDownload]);

  const handleDownloadChromeExtension = useCallback(() => {
    triggerLocalPcDownload('/api/chrome-extension-package', 'Astravex-Chrome-Extension-NewTab.zip');
    showToast(`${t.downloadChromeExt} ✓`);
  }, [showToast, t.downloadChromeExt, triggerLocalPcDownload]);

  const handleStopScreenShare = useCallback(() => {
    setScreenShareStream((prev) => {
      if (prev) {
        prev.getTracks().forEach((track) => {
          try { track.stop(); } catch {}
        });
      }
      return null;
    });
    showToast(t.stopScreenShare);
  }, [showToast, t.stopScreenShare]);

  const handleStartScreenShare = useCallback(
    async (payload?: { sourceUrl?: string; title?: string }): Promise<boolean> => {
      const decision = await requestPermissionDecision({
        kind: 'screen_share',
        sourceUrl: payload?.sourceUrl,
        title: payload?.title,
      });
      if (decision === 'deny') {
        showToast(t.deny);
        return false;
      }
      try {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          showToast('Screen sharing is not supported in this context.');
          return false;
        }
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30, max: 60 } },
          audio: false,
        });
        stream.getVideoTracks().forEach((track) => {
          track.onended = () => {
            setScreenShareStream(null);
          };
        });
        setScreenShareStream(stream);
        showToast(`${t.screenShare} ✓`);
        return true;
      } catch {
        showToast(t.deny);
        return false;
      }
    },
    [requestPermissionDecision, showToast, t.deny, t.screenShare]
  );

  const handleRequestSitePermission = useCallback(
    async (payload: {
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
    }) => {
      const siteHost = normalizeSiteHost(payload.url);
      const siteOverrides = siteHost ? sitePermissions[siteHost] : undefined;

      if (payload.kind === 'screen-share') {
        if (siteOverrides?.screen_share === 'deny') {
          showToast(t.deny);
          payload.respond(false);
          return;
        }
        const ok = await handleStartScreenShare({ sourceUrl: payload.url, title: payload.title });
        payload.respond(ok);
        return;
      }

      if (payload.kind === 'notifications') {
        const siteNotifPolicy = siteOverrides?.notifications;
        if (siteNotifPolicy === 'deny') {
          showToast(t.deny);
          payload.respond(false);
          return;
        }
        const decision =
          siteNotifPolicy === 'allow'
            ? 'allow'
            : await requestPermissionDecision({
                kind: 'notifications',
                sourceUrl: payload.url,
                title: payload.title,
              });
        if (decision === 'deny') {
          showToast(t.deny);
          payload.respond(false);
          return;
        }
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
            const perm = await Notification.requestPermission().catch(
              () => 'granted' as NotificationPermission
            );
            if (perm === 'denied') {
              showToast(t.deny);
              payload.respond(false);
              return;
            }
          }
        } catch {}
        showToast(`${t.allowNotifications} ✓`);
        payload.respond(true);
        return;
      }

      const kindMap: Record<
        'microphone' | 'camera' | 'geolocation' | 'file-picker' | 'external-link',
        PermissionKind
      > = {
        microphone: 'microphone',
        camera: 'camera',
        geolocation: 'geolocation',
        'file-picker': 'file_picker',
        'external-link': 'external_link',
      };
      const mappedKind = kindMap[payload.kind];
      const overrideKey =
        mappedKind === 'camera' ||
        mappedKind === 'microphone' ||
        mappedKind === 'geolocation'
          ? mappedKind
          : null;
      const siteOverride = overrideKey ? siteOverrides?.[overrideKey] : undefined;
      if (siteOverride === 'deny') {
        showToast(t.deny);
        payload.respond(false);
        return;
      }
      const decision =
        siteOverride === 'allow'
          ? 'allow'
          : await requestPermissionDecision({
              kind: mappedKind,
              sourceUrl: payload.url,
              targetUrl: payload.targetUrl,
              title: payload.title,
              detail: payload.label,
            });
      const allowed = decision !== 'deny';
      if (!allowed) showToast(t.deny);
      payload.respond(allowed);
    },
    [
      handleStartScreenShare,
      normalizeSiteHost,
      requestPermissionDecision,
      showToast,
      sitePermissions,
      t.allowNotifications,
      t.deny,
    ]
  );

  const deliverWindowsDesktopNotification = useCallback(
    async (opts: { title: string; body?: string; icon?: string; tag?: string; url?: string }) => {
      const safeTitle = String(opts.title || 'Astravex Browser').trim().slice(0, 120) || 'Astravex Browser';
      const safeBody = String(opts.body || '').trim().slice(0, 300);
      const safeTag = String(opts.tag || '').trim().slice(0, 64) || undefined;
      const rawIcon = String(opts.icon || '').trim();
      const safeIcon = /^https?:\/\//i.test(rawIcon) ? rawIcon.slice(0, 500) : undefined;
      const safeUrl = String(opts.url || '').trim().slice(0, 500);

      let sentToNativeShell = false;
      try {
        const wv = (window as unknown as { chrome?: { webview?: { postMessage?: (msg: unknown) => void } } }).chrome?.webview;
        if (wv && typeof wv.postMessage === 'function') {
          wv.postMessage({
            type: 'show-windows-toast',
            title: safeTitle,
            body: safeBody,
            url: safeUrl,
          });
          sentToNativeShell = true;
        }
      } catch {}

      let sentToOsApi = false;
      try {
        if (typeof Notification !== 'undefined') {
          let perm = Notification.permission;
          if (perm === 'default') {
            perm = await Notification.requestPermission().catch(() => 'denied' as NotificationPermission);
          }
          if (perm === 'granted') {
            new Notification(safeTitle, {
              body: safeBody || undefined,
              icon: safeIcon,
              tag: safeTag,
            });
            sentToOsApi = true;
          }
        }
      } catch {}

      if (!sentToNativeShell && !sentToOsApi) {
        showToast(safeBody ? `${safeTitle}: ${safeBody}` : safeTitle);
      }
      return sentToNativeShell || sentToOsApi;
    },
    [showToast]
  );

  const handleSiteNotification = useCallback(
    (payload: { title: string; body?: string; icon?: string; tag?: string; url: string }) => {
      const host = normalizeSiteHost(payload.url);
      const policy = host ? sitePermissions[host]?.notifications : undefined;
      if (policy === 'deny') return;
      if (!policy && permissionPolicies.notifications === 'deny') return;
      void deliverWindowsDesktopNotification({
        title: host ? `${payload.title || host} (${host})` : payload.title,
        body: payload.body,
        icon: payload.icon,
        tag: payload.tag,
        url: payload.url,
      });
    },
    [deliverWindowsDesktopNotification, normalizeSiteHost, permissionPolicies.notifications, sitePermissions]
  );

  const handleTestWindowsNotification = useCallback(
    async (siteHost?: string) => {
      const label = siteHost ? `Astravex • ${siteHost}` : 'Astravex Browser';
      const delivered = await deliverWindowsDesktopNotification({
        title: label,
        body: isAr
          ? 'تم تفعيل تحويل إشعارات المواقع إلى ويندوز بنجاح ✓'
          : 'Website-to-Windows notifications are active ✓',
        tag: 'astravex-test-notification',
      });
      showToast(
        delivered
          ? isAr
            ? 'تم إرسال إشعار تجريبي إلى ويندوز ✓'
            : 'Sent test notification to Windows ✓'
          : isAr
          ? 'اسمح بإشعارات النظام في المتصفح أو ويندوز لعرض الإشعارات خارج التطبيق'
          : 'Allow system notifications in browser/Windows to show desktop alerts'
      );
    },
    [deliverWindowsDesktopNotification, isAr, showToast]
  );

  const handleCaptureScreenshot = useCallback(async () => {
    try {
      const videoEl = screenShareVideoRef.current;
      if (screenShareStream && videoEl && videoEl.videoWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          triggerLocalPcDownload(pngUrl, `astravex-screen-${Date.now()}.png`);
          showToast(`${t.captureShot} ✓`);
          return;
        }
      }
      const snap = await webViewRef.current?.getDomSnapshot();
      const titleText = snap?.title || activeTab?.title || 'Astravex Browser';
      const urlText = snap?.url || activeTab?.url || 'astravex://home';
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, 1280, 720);
        grad.addColorStop(0, '#090d1f');
        grad.addColorStop(1, '#121c3d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 28px system-ui, sans-serif';
        ctx.fillText('Astravex Browser Snapshot', 64, 96);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 38px system-ui, sans-serif';
        ctx.fillText(titleText.slice(0, 56), 64, 175);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '22px monospace';
        ctx.fillText(urlText.slice(0, 80), 64, 235);
        const pngUrl = canvas.toDataURL('image/png');
        triggerLocalPcDownload(pngUrl, `astravex-shot-${Date.now()}.png`);
        showToast(`${t.captureShot} ✓`);
      }
    } catch {
      showToast(languageRef.current === 'ar' ? 'تعذر التقاط الصورة الآن.' : 'Could not capture screenshot right now.');
    }
  }, [activeTab?.title, activeTab?.url, screenShareStream, showToast, t.captureShot, triggerLocalPcDownload]);

  const handleSaveCurrentPage = useCallback(async () => {
    try {
      const snap = await webViewRef.current?.getDomSnapshot();
      const htmlContent =
        snap?.outerHTML ||
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${activeTab?.title || 'Astravex'}</title></head><body><h1>${activeTab?.title || 'Astravex'}</h1><p>${activeTab?.url || ''}</p></body></html>`;
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      triggerLocalPcDownload(blobUrl, `astravex-page-${Date.now()}.html`);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      showToast(`${t.savePage} ✓`);
    } catch {
      showToast(languageRef.current === 'ar' ? 'تعذر حفظ الصفحة.' : 'Could not save the page.');
    }
  }, [activeTab?.title, activeTab?.url, showToast, t.savePage, triggerLocalPcDownload]);

  const handleCopyShareLink = useCallback(async () => {
    const target = activeTab?.url || window.location.href;
    try {
      await navigator.clipboard.writeText(target);
      showToast(`${t.copyLink}: ${target}`);
    } catch {
      showToast(target);
    }
  }, [activeTab?.url, showToast, t.copyLink]);

  activeTabIdRef.current = activeTabId;
  handleNavigateRef.current = handleNavigate;
  const tDesktopLabelRef = useRef(t.desktopMode);
  tDesktopLabelRef.current = t.desktopMode;
  const tMobileLabelRef = useRef(t.mobileMode);
  tMobileLabelRef.current = t.mobileMode;

  useEffect(() => {
    webViewRef.current = webViewHandlesRef.current.get(activeTabId) || null;
    const validIds = new Set(tabs.map((tb) => tb.id));
    for (const id of Array.from(webViewRefSettersRef.current.keys())) {
      if (!validIds.has(id)) {
        webViewRefSettersRef.current.delete(id);
        webViewHandlesRef.current.delete(id);
      }
    }
  }, [activeTabId, tabs]);

  const getWebViewRefSetter = useCallback((tabId: string) => {
    let setter = webViewRefSettersRef.current.get(tabId);
    if (!setter) {
      setter = (handle: WebBrowserViewHandle | null) => {
        if (handle) {
          webViewHandlesRef.current.set(tabId, handle);
          if (activeTabIdRef.current === tabId) {
            webViewRef.current = handle;
          }
        } else {
          webViewHandlesRef.current.delete(tabId);
          if (activeTabIdRef.current === tabId) {
            webViewRef.current = null;
          }
        }
      };
      webViewRefSettersRef.current.set(tabId, setter);
    }
    return setter;
  }, []);

  const installedWebPlugins = useMemo(
    () =>
      plugins
        .filter((p) => p.installed)
        .map((p) => ({ id: p.id, name: p.name, category: p.category, enabled: p.enabled })),
    [plugins]
  );

  // Keep open web tabs mounted (hidden/paused instead of unmounted) so returning to a tab NEVER refreshes it.
  // In native WebView2 host mode, C# pauses hidden tabs with TrySuspendAsync() + Low memory target without losing state.
  // Only tabs explicitly put to sleep by the user ("Sleep Idle Tabs") are unmounted in browser preview mode.
  const keptAliveWebTabs = useMemo(() => {
    const isNativeHost =
      typeof window !== 'undefined' &&
      (Boolean(window.chrome?.webview) || Boolean((window as any).AstravexElectron));
    const maxLive =
      isWeakHardware || memorySaverMode === 'maximum'
        ? 2
        : memorySaverMode === 'balanced' || smartPerformance
        ? isNativeHost ? 4 : 3
        : isNativeHost ? 6 : 5;
    const webCandidates = tabs.filter((tb) => {
      if (tb.mode !== 'web' || tb.id === splitTabId) return false;
      if (tb.id === activeTabId) return true;
      if (tb.hasAudio && !tb.isMuted) return true;
      if (tb.isSleeping) return false;
      return true;
    });
    if (webCandidates.length <= maxLive) return webCandidates;
    const prioritized = [...webCandidates].sort((a, b) => {
      if (a.id === activeTabId) return -1;
      if (b.id === activeTabId) return 1;
      const aAudio = Boolean(a.hasAudio && !a.isMuted);
      const bAudio = Boolean(b.hasAudio && !b.isMuted);
      if (aAudio !== bAudio) return aAudio ? -1 : 1;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
    });
    const allowedIds = new Set(prioritized.slice(0, maxLive).map((tb) => tb.id));
    return webCandidates.filter((tb) => allowedIds.has(tb.id));
  }, [tabs, activeTabId, splitTabId, memorySaverMode, smartPerformance, isWeakHardware]);

  // Keep ONLY active or unmuted-media showcase tabs mounted
  const keptAliveRichTabs = useMemo(() => {
    const richCandidates = tabs.filter((tb) => {
      if (tb.mode !== 'ad' || tb.id === splitTabId) {
        return false;
      }
      if (tb.id === activeTabId) return true;
      if (!tb.isMuted) return true;
      if (tb.isSleeping) return false;
      return true;
    });
    return richCandidates.slice(0, 2);
  }, [tabs, activeTabId, splitTabId]);

  const activeTabUrlRef = useRef(activeTab?.url || '');
  activeTabUrlRef.current = activeTab?.url || '';

  const handleApplyAmoTheme = useCallback(
    (installedTheme: StoreThemeItem) => {
      setActiveStoreTheme(installedTheme);
      setCustomThemeColors(null);
      showToast(
        languageRef.current === 'ar'
          ? `تم تطبيق ثيم Firefox على الشريط العلوي فقط: ${installedTheme.name} ✓`
          : `Applied Firefox top-bar theme: ${installedTheme.name} ✓`
      );
    },
    [showToast]
  );

  // Stable memoized header callbacks so React.memo(BrowserHeader) skips wasted re-renders
  const handleOpenBookmarks = useCallback(() => void handleNavigateRef.current('astravex://bookmarks'), []);
  const handleOpenHistory = useCallback(() => void handleNavigateRef.current('astravex://history'), []);
  const handleOpenDownloads = useCallback(() => void handleNavigateRef.current('astravex://downloads'), []);
  const handleOpenPlugins = useCallback(() => void handleNavigateRef.current('astravex://plugins'), []);
  const handleOpenSettings = useCallback(() => void handleNavigateRef.current('astravex://settings'), []);
  const handleOpenMessages = useCallback(() => void handleNavigateRef.current('astravex://message'), []);
  const handleOpenFlags = useCallback(() => void handleNavigateRef.current('astravex://flags'), []);
  const handleToggleTheme = useCallback(() => setIsDark((prev) => !prev), []);
  const handleChangeOmniboxSize = useCallback(
    (nextSize: OmniboxSize) => {
      setOmniboxSize(nextSize);
      try {
        localStorage.setItem('astravex_omnibox_size_v1', nextSize);
      } catch {}
      const isArNow = languageRef.current === 'ar';
      showToast(
        nextSize === 'compact'
          ? isArNow
            ? 'تم ضبط حجم شريط البحث: صغير ✓'
            : 'Address bar size: Compact ✓'
          : nextSize === 'wide'
          ? isArNow
            ? 'تم ضبط حجم شريط البحث: واسع ✓'
            : 'Address bar size: Wide ✓'
          : isArNow
          ? 'تم ضبط حجم شريط البحث: متوسط ✓'
          : 'Address bar size: Medium ✓'
      );
    },
    [showToast]
  );
  const handleChangeAutoRefreshSec = useCallback(
    (sec: number) => {
      const targetTabId = activeTabIdRef.current;
      if (!targetTabId) return;
      const cleanSec = Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0;
      setAutoRefreshMap((prev) => {
        if (cleanSec <= 0) {
          if (!(targetTabId in prev)) return prev;
          const copy = { ...prev };
          delete copy[targetTabId];
          return copy;
        }
        return { ...prev, [targetTabId]: cleanSec };
      });
      const isArNow = languageRef.current === 'ar';
      if (cleanSec > 0) {
        autoRefreshLastTickRef.current.set(targetTabId, Date.now());
        showToast(
          isArNow
            ? `تم تفعيل تحديث الموقع تلقائياً كل ${cleanSec} ثانية ✓`
            : `Auto-refresh enabled every ${cleanSec}s ✓`
        );
      } else {
        autoRefreshLastTickRef.current.delete(targetTabId);
        showToast(isArNow ? 'تم إيقاف التحديث التلقائي للموقع' : 'Auto-refresh disabled');
      }
    },
    [showToast]
  );
  const handleCloseAllMenus = useCallback(() => {
    setContextMenu(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('astravex:close-popovers'));
    }
  }, []);

  useEffect(() => {
    const activeEntries = Object.entries(autoRefreshMap).filter(([, sec]) => sec > 0);
    if (activeEntries.length === 0) return;
    const timerId = window.setInterval(() => {
      if (!effectiveIsOnline || (typeof document !== 'undefined' && document.hidden)) return;
      const now = Date.now();
      for (const [tabId, sec] of activeEntries) {
        const lastTick = autoRefreshLastTickRef.current.get(tabId) ?? now;
        if (now - lastTick >= sec * 1000) {
          autoRefreshLastTickRef.current.set(tabId, now);
          const handle = webViewHandlesRef.current.get(tabId);
          if (handle) {
            handle.reload(false);
          }
        }
      }
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [autoRefreshMap, effectiveIsOnline]);
  const handleToggleShieldBtn = useCallback(() => {
    const nextEnabled = !shieldSettings.enabled;
    setShieldSettings((prev) => ({ ...prev, enabled: nextEnabled }));
    setPlugins((prev) =>
      prev.map((p) => (p.id === 'ad-shield' ? { ...p, enabled: nextEnabled } : p))
    );
    showToast(
      language === 'ar'
        ? nextEnabled
          ? 'تم تفعيل الحماية (الإعلانات والبوب-أب والتتبع محظورة حسب إعداداتك)'
          : 'تم إيقاف الحماية: كل الإعلانات والنوافذ المنبثقة والتتبع مسموحة الآن'
        : nextEnabled
        ? 'Shield ON (blocking ads, pop-ups & trackers per your rules)'
        : 'Shield OFF: ads, pop-ups & trackers are now allowed'
    );
  }, [shieldSettings.enabled, showToast, language]);
  const handleToggleFindBar = useCallback(() => setFindBarOpen((prev) => !prev), []);
  const handleChangeZoom = useCallback((delta: number) => {
    setDisplayScaleMode('custom');
    setCustomDisplayScale((prev) => Math.min(225, Math.max(60, prev + delta)));
  }, []);
  const handleToggleBigScreenMode = useCallback(() => {
    setBigScreenMode((prev) => {
      const next = !prev;
      showToast(
        next
          ? languageRef.current === 'ar'
            ? 'تم تفعيل وضع الشاشة الكبيرة للمواقع (1920px+) ✓'
            : 'Big Screen Sites mode ON ✓'
          : languageRef.current === 'ar'
          ? 'تم إيقاف وضع الشاشة الكبيرة'
          : 'Big Screen Sites mode OFF'
      );
      return next;
    });
  }, [showToast]);
  const handleToggleBookmarksBar = useCallback(() => setShowBookmarksBar((prev) => !prev), []);
  const handleHeaderCheckConnection = useCallback(() => {
    setManualOffline(false);
    void checkInternetConnection(true);
  }, [checkInternetConnection]);
  const handleDisconnectNetwork = useCallback(() => {
    setManualOffline(true);
    showToast(
      languageRef.current === 'ar'
        ? 'تم إلغاء الاتصال بالإنترنت — تم التحويل لوضع عدم الاتصال'
        : 'Network disconnected — switched to offline mode'
    );
  }, [showToast]);
  const handleDownloadActiveDesktopPackage = useCallback(
    () => handleDownloadDesktopPackage(activeTabUrlRef.current),
    [handleDownloadDesktopPackage]
  );
  const handleInstallPwaClick = useCallback(() => void handleTriggerPwaInstall(), [handleTriggerPwaInstall]);
  const handleShowIosInstallHelp = useCallback(() => setShowIosInstallModal(true), []);
  const handleToggleDevTools = useCallback(() => {
    if (detectNativeBridgeRuntime() === 'webview2' && activeTab.mode === 'web') {
      window.BrowserBridge?.openDevTools(activeTab.id);
    }
    setDevToolsOpen((prev) => !prev);
  }, [activeTab.id, activeTab.mode]);
  const handlePrintPageClick = useCallback(() => shortcutActionsRef.current.printPage(), []);
  const handleStartScreenShareClick = useCallback(() => void handleStartScreenShare(), [handleStartScreenShare]);
  const handleCaptureScreenshotClick = useCallback(() => void handleCaptureScreenshot(), [handleCaptureScreenshot]);
  const handleSavePageClick = useCallback(() => void handleSaveCurrentPage(), [handleSaveCurrentPage]);
  const handleCopyShareLinkClick = useCallback(() => void handleCopyShareLink(), [handleCopyShareLink]);
  const handleClearHistoryClick = useCallback(() => void handleClearHistoryWithConfirm(), [handleClearHistoryWithConfirm]);
  const handleToggleVpn = useCallback(() => {
    setVpnEnabled((prev) => {
      const next = !prev;
      showToast(next ? `${tRef.current.vpnConnected} ✓` : tRef.current.vpnDisconnected);
      return next;
    });
  }, [showToast]);
  const handleChangeVpnRegion = useCallback(
    (reg: VortexVpnRegion) => {
      setVpnRegion(reg);
      setVpnEnabled(true);
      showToast(`VPN Node: ${reg.toUpperCase()} ✓`);
    },
    [showToast]
  );
  const handleChangeVpnTier = useCallback(
    (tier: VortexVpnTier) => {
      setVpnTier(tier);
      setVpnEnabled(true);
      showToast(tier === 'pro' ? `${tRef.current.proVpn} ✓` : `${tRef.current.freeVpn} ✓`);
    },
    [showToast]
  );

  const {
    assistantOpen,
    setAssistantOpen,
    assistantReplying,
    guideModePreference,
    setGuideModePreference,
    activeGuide,
    setActiveGuide,
    assistantMessages,
    handleToggleAssistant,
    handleClearAssistantMessages,
    executeAssistantActions,
    handleSendAssistantMessage,
    handleSummarizeActivePage,
    handleTranslateActivePage,
    handleQuickBrowserCommand,
  } = useAssistantController({
    language,
    languageRef,
    t,
    tRef,
    effectiveIsOnline,
    activeTab,
    activeTabId,
    tabs,
    bookmarksCount: bookmarks.length,
    isDark,
    themePreset,
    wallpaper,
    activeStoreTheme,
    vpnEnabled,
    vpnRegion,
    vpnTier,
    shieldEnabled,
    flags,
    memorySaverMode,
    desktopMode,
    splitTabId,
    bigScreenMode,
    lowPowerMotion,
    fontScale,
    displayScale,
    showBookmarksBar,
    user,
    vaultProfile,
    vaultAutoDetected,
    localAccountNickname,
    vaultTokenRef,
    lastVisibleWallpaperRef,
    recentActivityRef,
    webViewRef,
    handleNavigateRef,
    setIsDark,
    setActiveStoreTheme,
    setCustomThemeColors,
    setThemePreset,
    setWallpaper,
    setVpnEnabled,
    setVpnRegion,
    setVpnTier,
    setPlugins,
    setMemorySaverMode,
    setDesktopMode,
    setBigScreenMode,
    setLowPowerMotion,
    setFontScaleMode,
    setCustomFontScale,
    setDisplayScaleMode,
    setCustomDisplayScale,
    setShowBookmarksBar,
    setDevToolsOpen,
    setLanguage,
    setCommandPaletteOpen,
    setReaderModeOpen,
    setVaultProfile,
    setLocalAccountNickname,
    setNetCredits,
    showToast,
    executeSearch,
    handleChangeFlag,
    handleClearHistoryWithConfirm,
    handleCloseTab,
    handleGoBack,
    handleGoForward,
    handleLogin,
    handleCombinedLogout,
    handleManualSaveNow,
    handleNewTab,
    handleOpenChromeStore,
    handleOpenPowerTools,
    handleReload,
    handleSleepIdleTabs,
    handleSwitchWorkspace,
    handleToggleBookmarkCurrent,
    handleToggleHideWallpaper,
    handleToggleSplitView,
    handleUpdateTrustFactors,
  });

  const isWebView2Runtime = detectNativeBridgeRuntime() === 'webview2';
  const isNativeWebViewActive = isWebView2Runtime && activeTab.mode === 'web';
  const [, setHeaderOverlayOpen] = useState(false);
  const [autoOpenDownloadsTick, setAutoOpenDownloadsTick] = useState(0);
  const handleClearCompletedDownloads = useCallback(() => {
    setDownloads((prev) => prev.filter((d) => d.status === 'downloading' || d.status === 'paused'));
    setSessionDownloadIds((prev) =>
      prev.filter((id) => {
        const hit = downloads.find((d) => d.id === id);
        return hit && (hit.status === 'downloading' || hit.status === 'paused');
      })
    );
  }, [downloads, setDownloads, setSessionDownloadIds]);

  const hasFullscreenDimModal = Boolean(
    hostEngineChoice === null ||
      showIosInstallModal ||
      commandPaletteOpen ||
      readerModeOpen ||
      activePermissionPrompt ||
      trustPrompt ||
      popupWindow ||
      winOverlay !== 'none'
  );

  useEffect(() => {
    if (!isWebView2Runtime) return;
    window.BrowserBridge?.setOverlayHidden(hasFullscreenDimModal);
  }, [isWebView2Runtime, hasFullscreenDimModal]);

  const handleWebCheckConnection = useCallback(() => checkInternetConnection(false), [checkInternetConnection]);
  const handleWebInstallExtension = useCallback(
    (ext: InstalledChromeExtensionPayload) => {
      mergeChromeExtensionIntoPlugins(ext);
      showToast(
        languageRef.current === 'ar'
          ? `تمت إضافة "${ext.name}" إلى متصفح Astravex بنجاح`
          : `Added "${ext.name}" to Astravex`
      );
    },
    [mergeChromeExtensionIntoPlugins, showToast]
  );
  const handleWebRequestContextMenu = useCallback(
    (
      pageX: number,
      pageY: number,
      clientX: number,
      clientY: number,
      extra?: { selectedText?: string; linkUrl?: string; imageUrl?: string }
    ) => {
      const sel = (extra?.selectedText || '').trim();
      const targetKind: ContextMenuState['targetKind'] = extra?.imageUrl
        ? 'image'
        : extra?.linkUrl
        ? 'link'
        : sel
        ? 'selection'
        : 'page';
      setContextMenu({
        x: pageX,
        y: pageY,
        isWebCanvas: true,
        targetKind,
        canvasClientX: clientX,
        canvasClientY: clientY,
        selectedText: sel,
        linkUrl: extra?.linkUrl || undefined,
        imageUrl: extra?.imageUrl || undefined,
      });
    },
    []
  );
  const handleWebAudioStateChange = useCallback((hasAudio: boolean, explicitTabId?: string) => {
    const targetId = explicitTabId || activeTabIdRef.current;
    if (!targetId) return;
    setTabs((prev) => {
      const cur = prev.find((tb) => tb.id === targetId);
      if (!cur || Boolean(cur.hasAudio) === hasAudio) return prev;
      return prev.map((tb) => (tb.id === targetId ? { ...tb, hasAudio } : tb));
    });
  }, []);
  const handleWebBlockedAd = useCallback((count: number) => {
    setBlockedCount((prev) => prev + Math.max(1, Number(count) || 1));
  }, []);
  const handleTabContextMenu = useCallback(
    (e: React.MouseEvent, tab: Tab, index: number, visibleCount: number) => {
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        isWebCanvas: false,
        targetKind: 'tab',
        tabId: tab.id,
        tabTitle: tab.title,
        tabUrl: tab.url,
        tabIsPinned: Boolean(tab.isPinned),
        tabIsMuted: Boolean(tab.isMuted),
        tabIndex: index,
        tabsCount: visibleCount,
      });
    },
    []
  );
  const handleReloadTabById = useCallback(
    (tabId: string) => {
      const target = tabs.find((tb) => tb.id === tabId);
      if (!target) return;
      if (target.mode === 'web') {
        const handle = webViewHandlesRef.current.get(tabId);
        if (handle) {
          handle.reload(false);
          showToast(languageRef.current === 'ar' ? 'تم تحديث التبويب' : 'Tab reloaded');
          return;
        }
      }
      if (target.mode === 'search' && target.searchData?.query) {
        void executeSearch(target.searchData.query, target.searchData.engine || 'all', tabId);
        return;
      }
      setTabs((prev) =>
        prev.map((tb) => (tb.id === tabId ? { ...tb, isLoading: true, loadProgress: 65 } : tb))
      );
      window.setTimeout(() => {
        setTabs((prev) =>
          prev.map((tb) => (tb.id === tabId ? { ...tb, isLoading: false, loadProgress: 100 } : tb))
        );
      }, 280);
    },
    [tabs, showToast]
  );
  const handleSearchSelection = useCallback((selected: string) => {
    const clean = selected.trim();
    if (!clean) return;
    void executeSearch(clean);
  }, []);
  const handleDownloadUrl = useCallback(
    (url: string, filename?: string) => {
      if (!url) return;
      if (/^(?:data:|blob:)/i.test(url)) {
        triggerLocalPcDownload(url, filename || `astravex-${Date.now()}`);
        showToast(languageRef.current === 'ar' ? 'بدأ حفظ الملف على جهازك ✓' : 'Saving file to your device ✓');
        return;
      }
      void handleStartDownload(url, false, filename, true);
    },
    [handleStartDownload, triggerLocalPcDownload, showToast]
  );

  const nativeContextMenuOpenRef = useRef(false);
  const handleNativeContextMenuCommand = useCallback(
    (command: string, ...args: unknown[]) => {
      switch (command) {
        case 'back':
          handleGoBack();
          break;
        case 'forward':
          handleGoForward();
          break;
        case 'reload':
          handleReload();
          break;
        case 'newTab':
          handleNewTab();
          break;
        case 'duplicateTab':
          handleDuplicateTab();
          break;
        case 'toggleBookmark':
          handleToggleBookmarkCurrent();
          break;
        case 'copyUrl':
          navigator.clipboard?.writeText(activeTab.url).catch(() => {});
          showToast(isAr ? 'تم نسخ الرابط' : 'Link copied');
          break;
        case 'copySelection':
          if (contextMenu?.selectedText) {
            navigator.clipboard?.writeText(contextMenu.selectedText).catch(() => {});
            showToast(isAr ? 'تم نسخ النص المحدد' : 'Selected text copied');
          }
          break;
        case 'downloadCurrent':
          if (/^https?:\/\//i.test(activeTab.url)) {
            void handleStartDownload(activeTab.url, true);
          }
          break;
        case 'openDownloads':
          void handleNavigate('astravex://downloads');
          break;
        case 'openFlags':
          void handleNavigate('astravex://flags');
          break;
        case 'openSettings':
          void handleNavigate('astravex://settings');
          break;
        case 'openChromeStore':
          handleOpenChromeStore();
          break;
        case 'goHome':
          handleGoHome();
          break;
        case 'forwardRightClick':
          webViewRef.current?.forwardRightClickAt(Number(args[0]) || 0, Number(args[1]) || 0);
          break;
        case 'reopenClosedTab':
          handleReopenClosedTab();
          break;
        case 'inspectDevTools':
          setDevToolsOpen(true);
          break;
        case 'viewSource':
          setDevToolsOpen(true);
          if (activeTab.mode === 'web' && webViewRef.current) {
            void webViewRef.current.getDomSnapshot().then((snap) => {
              if (snap?.outerHTML) {
                navigator.clipboard?.writeText(snap.outerHTML.slice(0, 200000)).catch(() => {});
                showToast(
                  isAr ? 'تم فتح مصدر الصفحة ونسخ كود HTML ✓' : 'Page source opened & HTML copied ✓'
                );
              }
            }).catch(() => {});
          }
          break;
        case 'printPage':
          handlePrintPageClick();
          break;
        case 'openLinkSameTab':
          if (typeof args[0] === 'string' && args[0]) void handleNavigate(args[0]);
          break;
        case 'openLinkNewTab':
          if (typeof args[0] === 'string' && args[0]) handleOpenUrlInNewTab(args[0]);
          break;
        case 'toggleHideWallpaper':
          handleToggleHideWallpaper();
          break;
        case 'closeTabById':
          if (typeof args[0] === 'string') handleCloseTab(args[0]);
          break;
        case 'closeOtherTabs':
          if (typeof args[0] === 'string') handleCloseOtherTabs(args[0]);
          break;
        case 'closeAllTabs':
          handleCloseAllTabs();
          break;
        case 'closeTabsToRight':
          if (typeof args[0] === 'string') handleCloseTabsToRight(args[0]);
          break;
        case 'duplicateTabById':
          if (typeof args[0] === 'string') handleDuplicateTabById(args[0]);
          break;
        case 'reloadTabById':
          if (typeof args[0] === 'string') handleReloadTabById(args[0]);
          break;
        case 'pinTab':
          if (typeof args[0] === 'string') handlePinTab(args[0]);
          break;
        case 'muteTab':
          if (typeof args[0] === 'string') handleMuteTab(args[0]);
          break;
        case 'searchSelection':
          if (typeof args[0] === 'string') handleSearchSelection(args[0]);
          break;
        case 'downloadUrl':
          if (typeof args[0] === 'string') {
            handleDownloadUrl(args[0], typeof args[1] === 'string' ? args[1] : undefined);
          }
          break;
        case 'changeSiteTheme':
          if (args[0] === 'auto' || args[0] === 'dark' || args[0] === 'light') {
            handleChangeSiteTheme(args[0]);
          }
          break;
        case 'openReaderMode':
          setReaderModeOpen(true);
          break;
        case 'toggleSplitView':
          handleToggleSplitView();
          break;
        case 'toggleSiteShield': {
          const host = getSiteHost(activeTab?.url);
          if (host) handleToggleSiteAllowlist(host);
          break;
        }
        case 'translatePage':
          if (args[0] === 'ar' || args[0] === 'en') handleTranslatePage(args[0]);
          break;
        case 'changeZoom':
          if (typeof args[0] === 'number') handleChangeZoom(args[0]);
          break;
        case 'resetZoom':
          setDisplayScaleMode('auto');
          setCustomDisplayScale(100);
          break;
        case 'captureScreenshot':
          handleCaptureScreenshotClick();
          break;
        case 'savePage':
          handleSavePageClick();
          break;
        case 'copyCleanUrl':
          handleCopyCleanUrl();
          break;
        default:
          break;
      }
    },
    [
      handleGoBack,
      handleGoForward,
      handleReload,
      handleNewTab,
      handleDuplicateTab,
      handleToggleBookmarkCurrent,
      activeTab,
      isAr,
      showToast,
      contextMenu?.selectedText,
      handleStartDownload,
      handleNavigate,
      handleOpenChromeStore,
      handleGoHome,
      handleReopenClosedTab,
      handlePrintPageClick,
      handleOpenUrlInNewTab,
      handleToggleHideWallpaper,
      handleCloseTab,
      handleCloseOtherTabs,
      handleCloseAllTabs,
      handleCloseTabsToRight,
      handleDuplicateTabById,
      handleReloadTabById,
      handlePinTab,
      handleMuteTab,
      handleSearchSelection,
      handleDownloadUrl,
      handleChangeSiteTheme,
      handleToggleSplitView,
      getSiteHost,
      handleToggleSiteAllowlist,
      handleTranslatePage,
      handleChangeZoom,
      handleCaptureScreenshotClick,
      handleSavePageClick,
      handleCopyCleanUrl,
    ]
  );
  const handleNativeContextMenuCommandRef = useRef(handleNativeContextMenuCommand);
  handleNativeContextMenuCommandRef.current = handleNativeContextMenuCommand;

  useEffect(() => {
    if (!isWebView2Runtime) return;
    const bridge = window.BrowserBridge;
    if (!bridge?.onStateChange) return;
    return bridge.onStateChange((ev) => {
      if (ev.type === 'native-popup-closed' && ev.kind === 'contextMenu') {
        nativeContextMenuOpenRef.current = false;
        setContextMenu(null);
      } else if (ev.type === 'popup-dispatch' && ev.kind === 'contextMenu' && ev.command) {
        handleNativeContextMenuCommandRef.current(ev.command, ...(ev.args || []));
      }
    });
  }, [isWebView2Runtime]);

  useEffect(() => {
    const bridge = window.BrowserBridge;
    if (!isNativeWebViewActive || !contextMenu || !bridge?.showNativePopover) {
      if (nativeContextMenuOpenRef.current) {
        nativeContextMenuOpenRef.current = false;
        bridge?.hideNativePopover();
      }
      return;
    }
    nativeContextMenuOpenRef.current = true;
    const menuWidth = 286;
    const approxHeight = 480;
    const x = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, Math.round(contextMenu.x)));
    const y = Math.max(8, Math.min(window.innerHeight - approxHeight - 8, Math.round(contextMenu.y)));
    const siteAllowed = shieldSettings.allowlist.some(
      (h) => h.toLowerCase() === getSiteHost(activeTab?.url)
    );
    const payload: ContextMenuPopupPayload = {
      menu: contextMenu,
      isDark,
      language,
      canGoBack: activeTab.canGoBack,
      canGoForward: activeTab.canGoForward,
      currentUrl: activeTab.url,
      isBookmarked: !!currentBookmark,
      hasClosedTab: closedTabs.length > 0,
      wallpaperHidden: wallpaper === 'none',
      splitViewEnabled: Boolean(splitTab),
      siteShieldAllowed: siteAllowed,
      siteThemeOverride: getSiteThemeOverride(activeTab?.url),
      zoomLevel: displayScale,
    };
    bridge.showNativePopover({
      kind: 'contextMenu',
      x,
      y,
      width: menuWidth,
      height: approxHeight,
      noActivate: false,
      state: payload,
    });
  }, [
    isNativeWebViewActive,
    contextMenu,
    isDark,
    language,
    activeTab.canGoBack,
    activeTab.canGoForward,
    activeTab.url,
    currentBookmark,
    closedTabs.length,
    wallpaper,
    splitTab,
    shieldSettings.allowlist,
    getSiteHost,
    getSiteThemeOverride,
    displayScale,
  ]);
  const handleWebSiteDownloadStarted = useCallback(
    (dl: DownloadItem) => {
      setDownloads((prev) => [dl, ...prev.filter((x) => x.id !== dl.id)]);
      setSessionDownloadIds((prev) => [dl.id, ...prev.filter((x) => x !== dl.id)].slice(0, 6));
      setDownloadShelfDismissed(false);
      triggerDownloadFly({ filename: dl.filename, url: dl.url, kind: 'start' });
      showToast(
        languageRef.current === 'ar'
          ? `بدأ التحميل التلقائي: ${dl.filename}`
          : `Auto-download started: ${dl.filename}`
      );
    },
    [showToast]
  );
  const handleWebSiteDownloadCompleted = useCallback(
    (dl: DownloadItem & { downloadUrl?: string }) => {
      setDownloads((prev) => [dl, ...prev.filter((x) => x.id !== dl.id)]);
      setSessionDownloadIds((prev) => [dl.id, ...prev.filter((x) => x !== dl.id)].slice(0, 6));
      setDownloadShelfDismissed(false);
      if (dl.downloadUrl) {
        triggerLocalPcDownload(dl.downloadUrl, dl.filename);
      }
      showToast(
        languageRef.current === 'ar'
          ? `اكتمل التحميل وجاري حفظه على جهازك: ${dl.filename}`
          : `Download complete, saving to device: ${dl.filename}`
      );
    },
    [showToast, triggerLocalPcDownload]
  );
  const handleWebSiteDownloadUrl = useCallback(
    (dlUrl: string, filename?: string, autoAccept?: boolean) => {
      void handleStartDownload(dlUrl, false, filename, autoAccept);
    },
    [handleStartDownload]
  );
  const handleWebDevToolsConsole = useCallback((entry: DevToolsConsoleEntry) => {
    if (!devToolsOpenRef.current) return;
    setConsoleLogs((prev) => [...prev.slice(-199), entry]);
  }, []);
  const handleWebDevToolsNetwork = useCallback((entry: DevToolsNetworkEntry) => {
    if (!devToolsOpenRef.current) return;
    setNetworkLogs((prev) => [...prev.slice(-199), entry]);
  }, []);
  const handleWebNavigateInternal = useCallback((internalUrl: string) => {
    void handleNavigateRef.current(internalUrl);
  }, []);
  const handleWebToggleDesktopMode = useCallback(() => {
    setDesktopMode((prev) => {
      const next = !prev;
      showToast(next ? `${tDesktopLabelRef.current} ✓` : `${tMobileLabelRef.current} ✓`);
      return next;
    });
  }, [showToast]);

  // Conditional site desktop/PWA support detection when active web URL changes
  useEffect(() => {
    if (
      !effectiveIsOnline ||
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      activeTab?.mode !== 'web' ||
      !/^https?:\/\//i.test(activeTab.url)
    ) {
      setSiteInstallSupport(null);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/site-install-check?url=${encodeURIComponent(activeTab.url)}`,
          { signal: ctrl.signal }
        );
        if (!res.ok) {
          setSiteInstallSupport(null);
          return;
        }
        const data = (await res.json()) as SiteInstallSupport;
        setSiteInstallSupport(data?.installSupported ? data : null);
      } catch {
        if (!ctrl.signal.aborted) setSiteInstallSupport(null);
      }
    }, 250);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [activeTab?.mode, activeTab?.url]);

  // Keep global keyboard shortcuts synced with latest handlers
  shortcutActionsRef.current = {
    newTab: handleNewTab,
    closeActiveTab: () => handleCloseTab(activeTabId),
    reopenClosedTab: handleReopenClosedTab,
    reload: handleReload,
    goBack: handleGoBack,
    goForward: handleGoForward,
    bookmarkCurrent: handleToggleBookmarkCurrent,
    openHistory: () => void handleNavigate('astravex://history'),
    openDownloads: () => void handleNavigate('astravex://downloads'),
    cycleTab: (dir: 1 | -1) => {
      if (tabs.length < 2) return;
      const idx = tabs.findIndex((t) => t.id === activeTabId);
      const nextIdx = (idx + dir + tabs.length) % tabs.length;
      setActiveTabId(tabs[nextIdx].id);
    },
    toggleFullscreen: handleToggleFullscreen,
    printPage: () => {
      try {
        window.print();
      } catch {}
    },
  };

  const handleSpawnTestTabs = useCallback(() => {
    const now = Date.now();
    const sampleTabs: Tab[] = Array.from({ length: 8 }, (_, idx) => ({
      id: `tab-eco-${now}-${idx}`,
      title: languageRef.current === 'ar' ? `تبويب مجمد #${idx + 1}` : `Frozen Tab #${idx + 1}`,
      url: 'astravex://home',
      isLoading: false,
      loadProgress: 100,
      isSleeping: true,
      isMuted: false,
      canGoBack: false,
      canGoForward: false,
      history: ['astravex://home'],
      historyIndex: 0,
      mode: 'home',
      lastActiveAt: now,
      workspaceId: activeWorkspace,
    }));
    setTabs((prev) => [...prev, ...sampleTabs]);
    showToast(
      languageRef.current === 'ar'
        ? 'تم فتح 8 تبويبات مجمدة بيضاء باستهلاك 0% ✓'
        : 'Opened 8 white frozen tabs at 0% RAM ✓'
    );
  }, [activeWorkspace, showToast]);

  const sharedTabPaneProps = {
    isDark,
    isAr,
    language,
    t,
    suppressNativeHide: Boolean(splitTab && splitTab.mode === 'web'),
    effectiveIsOnline,
    isFullscreen,
    detectedSpeedProfile,
    hardwareInfo,
    platformProfile,
    isWeakHardware,
    smartPerformance,
    lowPowerMotion,
    themePreset,
    wallpaper,
    blockedCount,
    shieldEnabled,
    vpnEnabled,
    vpnRegion,
    vpnTier,
    omniboxSize,
    plugins,
    bookmarks,
    history,
    downloads,
    downloadSpeedLimitKbps,
    flags,
    engineConfig,
    webCoreTelemetry,
    onTrimMemory: () => {
      if (activeTab?.mode === 'web') {
        void webViewRef.current?.trimMemory();
      }
      showToast(
        isAr
          ? 'تم تفريغ الذاكرة غير المستخدمة وتحسين الأداء ✓'
          : 'Trimmed unused memory and optimized performance ✓'
      );
    },
    splitMode,
    desktopMode,
    memorySaverMode,
    fontScaleMode,
    fontScale,
    customFontScale,
    displayScaleMode,
    displayScale,
    customDisplayScale,
    bigScreenMode,
    permissionPolicies,
    activeStoreTheme,
    animatedWallpaper,
    transparencyLevel,
    glassBlurEnabled,
    themePermissions,
    customThemeColors,
    pwaInstallable,
    isInstalledPwa: isInstalledPwa || standaloneAppMode,
    user,
    vaultProfile,
    vaultAutoDetected,
    lastRecoveryCode,
    currentIp,
    currentSubnet,
    activeWorkspace,
    onSelectTab: handleSelectTab,
    onNavigate: handleNavigate,
    onOpenUrlInNewTab: handleOpenUrlInNewTab,
    onExecuteSearch: executeSearch,
    onReload: handleReload,
    onGoHome: handleGoHome,
    onOpenChromeStore: handleOpenChromeStore,
    onTogglePlugin: handleTogglePlugin,
    onToggleInstallPlugin: handleToggleInstallPlugin,
    onTogglePinPlugin: handleTogglePinPlugin,
    onRunPlugin: handleRunPlugin,
    onMergeChromeExtension: mergeChromeExtensionIntoPlugins,
    onAddBookmark: handleAddBookmark,
    onRemoveBookmark: handleRemoveBookmark,
    onClearHistoryWithConfirm: handleClearHistoryWithConfirm,
    onChangeSpeedLimit: handleChangeSpeedLimit,
    onStartDownload: handleStartDownload,
    onControlDownload: handleControlDownload,
    onClearCompletedDownloads: () => {
      setDownloads((prev) => {
        const remaining = prev.filter((d) => d.status !== 'completed' && d.state !== 'complete');
        const remainingIds = new Set(remaining.map((d) => d.id));
        setSessionDownloadIds((sPrev) => sPrev.filter((sid) => remainingIds.has(sid)));
        return remaining;
      });
      showToast(
        languageRef.current === 'ar'
          ? 'تم مسح التنزيلات المكتملة من القائمة ✓'
          : 'Cleared completed downloads ✓'
      );
    },
    onChangeFlag: handleChangeFlag,
    onResetFlags: handleResetFlags,
    onUpdateEngineConfig: handleUpdateEngineConfig,
    onResetEngineConfig: handleResetEngineConfig,
    hostEngineChoice,
    chromiumInfo,
    onSelectHostEngine: handleSelectHostEngine,
    onOpenEngineSetup: () => setHostEngineChoice(null),
    onToggleFullscreen: handleToggleFullscreen,
    onOpenCommandPalette: () => setCommandPaletteOpen(true),
    onOpenAssistant: () => setAssistantOpen(true),
    onOpenPowerTools: (tabName?: PowerToolsTab) => handleOpenPowerTools(tabName),
    onToggleHideWallpaper: handleToggleHideWallpaper,
    onChangeOmniboxSize: handleChangeOmniboxSize,
    searchEngine,
    onChangeSearchEngine: (provider: SearchEngineProvider) => {
      setSearchEngine(provider);
      const opt = SEARCH_ENGINE_PROVIDERS.find((p) => p.id === provider);
      showToast(
        languageRef.current === 'ar'
          ? `تم ضبط محرك البحث الافتراضي: ${opt?.labelAr || provider} ✓`
          : `Default search engine set to ${opt?.label || provider} ✓`
      );
    },
    onToggleVpn: handleToggleVpn,
    onToggleTheme: handleToggleTheme,
    onChangeThemePreset: (preset: VortexThemePreset) => {
      setThemePreset(preset);
      showToast(isAr ? 'تم تحديث ثيم Astravex' : 'Astravex theme updated');
    },
    onChangeWallpaper: (wp: string) => {
      setWallpaper(wp);
      showToast(isAr ? 'تم تحديث خلفية المتصفح' : 'Browser wallpaper updated');
    },
    onChangeSplitMode: (mode: VortexSplitMode) => {
      setSplitMode(mode);
      showToast(
        isAr
          ? 'تم تحديث سرعة الموقع والأداء حسب جهازك'
          : 'Performance profile updated for your device'
      );
    },
    onDownloadTauriDesktop: handleDownloadTauriDesktop,
    onDownloadChromeExtension: handleDownloadChromeExtension,
    onLogin: handleLogin,
    onDismissRecoveryCode: () => setLastRecoveryCode(null),
    onVaultRegister: handleVaultRegister,
    onVaultLogin: handleVaultLogin,
    onVaultRecover: handleVaultRecover,
    onUpdateTrustFactors: handleUpdateTrustFactors,
    onVaultLogout: handleVaultLogout,
    onManualSaveNow: handleManualSaveNow,
    onRevealCredentials: handleRevealCredentials,
    onChangeLanguage: (lang: AppLanguage) => {
      setLanguage(lang);
      showToast(getTranslations(lang).settingsTitle);
    },
    onToggleDesktopMode: handleWebToggleDesktopMode,
    onChangeVpnRegion: handleChangeVpnRegion,
    onChangeVpnTier: handleChangeVpnTier,
    onChangeMemorySaverMode: (mode: VortexMemorySaverMode) => {
      setMemorySaverMode(mode);
      showToast(`${t.memorySaver}: ${mode} ✓`);
    },
    onSleepIdleTabs: handleSleepIdleTabs,
    onChangeFontScaleMode: (m: ScaleMode) => {
      setFontScaleMode(m);
      showToast(
        language === 'ar'
          ? `حجم الكتابة: ${m === 'auto' ? 'تلقائي حسب الشاشة' : 'مخصص'}`
          : `Font scaling: ${m}`
      );
    },
    onChangeCustomFontScale: (val: number) => {
      setFontScaleMode('custom');
      setCustomFontScale(Math.min(175, Math.max(75, Math.round(val))));
    },
    onChangeDisplayScaleMode: (m: ScaleMode) => {
      setDisplayScaleMode(m);
      showToast(
        language === 'ar'
          ? `مقياس الشاشة: ${m === 'auto' ? 'تلقائي حسب الدقة' : 'مخصص'}`
          : `Screen scale: ${m}`
      );
    },
    onChangeCustomDisplayScale: (val: number) => {
      setDisplayScaleMode('custom');
      setCustomDisplayScale(Math.min(225, Math.max(60, Math.round(val))));
    },
    onToggleBigScreenMode: handleToggleBigScreenMode,
    onToggleSmartPerformance: handleToggleSmartPerformance,
    onToggleLowPowerMotion: () => {
      setLowPowerMotion((prev) => {
        const next = !prev;
        showToast(
          next
            ? language === 'ar'
              ? 'تم تفعيل وضع تقليل استهلاك الجهاز للأنيميشن ✓'
              : 'Low-power compositor animations ON ✓'
            : language === 'ar'
            ? 'تم تفعيل المؤثرات الكاملة'
            : 'Full smooth animations ON'
        );
        return next;
      });
    },
    onChangePermissionPolicy: (kind: PermissionKind, policy: PermissionPolicy) => {
      setPermissionPolicies((prev) => ({ ...prev, [kind]: policy }));
      showToast(language === 'ar' ? 'تم تحديث سياسة الصلاحية ✓' : 'Permission policy updated ✓');
    },
    onTestPermissionPrompt: (kind: PermissionKind) => {
      void requestPermissionDecision(
        {
          kind,
          sourceUrl: activeTab?.url || 'https://astravex.browser',
          targetUrl:
            kind === 'download_confirm'
              ? 'https://astravex.browser/sample-app.zip'
              : 'https://example.com',
          filename: kind === 'download_confirm' ? 'Astravex-Tool-Setup.zip' : undefined,
          detail: language === 'ar' ? 'معاينة تجريبية لنافذة التأكيد' : 'Interactive dialog preview',
        },
        true
      ).then((dec) => {
        showToast(`${kind}: ${dec}`);
      });
    },
    onApplyStoreTheme: (theme: { storeTheme?: StoreThemeItem | null; preset?: VortexThemePreset; name?: string }) => {
      const st = 'storeTheme' in theme ? theme.storeTheme ?? null : null;
      setActiveStoreTheme(st);
      setCustomThemeColors(null);
      if (!st && theme.preset) {
        setThemePreset(theme.preset);
      }
      showToast(
        language === 'ar'
          ? `تم تطبيق الثيم على الشريط العلوي فقط: ${theme.name || theme.preset} ✓`
          : `Applied top-bar theme: ${theme.name || theme.preset} ✓`
      );
    },
    onToggleAnimatedWallpaper: () => {
      if (!themePermissions.allowAnimatedWallpaper) return;
      setAnimatedWallpaper((v) => {
        const next = !v;
        showToast(
          next
            ? isAr
              ? 'تم تفعيل الخلفية المتحركة ✓'
              : 'Animated wallpaper enabled ✓'
            : isAr
            ? 'تم إيقاف حركة الخلفية'
            : 'Wallpaper animation paused'
        );
        return next;
      });
    },
    onChangeTransparencyLevel: (val: number) => {
      if (!themePermissions.allowTransparency) return;
      setTransparencyLevel(Math.min(85, Math.max(0, Math.round(val))));
    },
    onToggleGlassBlur: () => {
      if (!themePermissions.allowBlur) return;
      setGlassBlurEnabled((v) => !v);
    },
    onUpdateThemePermissions: (patch: Partial<ThemePermissions>) => {
      setThemePermissions((prev) => ({ ...prev, ...patch }));
    },
    onGrantAllThemePermissions: () => {
      setThemePermissions({
        allowWallpaperChange: true,
        allowAnimatedWallpaper: true,
        allowTransparency: true,
        allowBlur: true,
        allowCustomAccent: true,
        allowReset: true,
      });
      showToast(
        isAr
          ? 'تم تفعيل جميع صلاحيات الثيم (الخلفية، الحركة، الشفافية، الألوان) ✓'
          : 'All theme permissions granted ✓'
      );
    },
    onResetThemeToDefaults: () => {
      if (!themePermissions.allowReset) return;
      setCustomThemeColors(null);
      setActiveStoreTheme(null);
      showToast(
        isAr
          ? 'تمت استعادة الشريط العلوي الافتراضي بدون تغيير الخلفية ✓'
          : 'Default top bar restored without altering wallpaper ✓'
      );
    },
    onUpdateCustomThemeColors: (patch: {
      bgHex?: string;
      surfaceHex?: string;
      primaryColor?: string;
      accentSecondary?: string;
    }) => {
      if (!themePermissions.allowCustomAccent) return;
      setCustomThemeColors((prev) => ({ ...(prev || {}), ...patch }));
    },
    onTriggerPwaInstall: handleTriggerPwaInstall,
    onBuildAutosavePayload: buildAutosavePayload,
    onFirebaseGoogleLogin: handleFirebaseGoogleLogin,
    onOpenCodsInNewTab: handleOpenCodsInNewTab,
    onPortalLoginSuccess: handlePortalLoginSuccess,
    onCombinedLogout: handleCombinedLogout,
    onReturnToLoginTab: handleReturnToLoginTab,
    onSpawnTestTabs: handleSpawnTestTabs,
    showToast,
    studioConfig,
    showBookmarksBar,
    onToggleBookmarksBar: handleToggleBookmarksBar,
    onChangeStudioConfig: handleChangeStudioConfig,
    onResetAllCustomization: handleResetAllCustomization,
    onApplyStudioPreset: handleApplyStudioPreset,
    openTabUrls: tabs
      .filter((tb) => /^https?:\/\//i.test(tb.url) || /^astravex:\/\//i.test(tb.url))
      .map((tb) => tb.url),
  };

  return (
    <div
      onDragOver={handleRootDragOver}
      onDragLeave={handleRootDragLeave}
      onDrop={(e) => void handleRootDrop(e)}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          return;
        }
        e.preventDefault();
        const imgEl = target?.closest?.('img') as HTMLImageElement | null;
        const anchorEl = target?.closest?.('a') as HTMLAnchorElement | null;
        const sel = (window.getSelection()?.toString() || '').trim();
        const imageUrl = imgEl?.currentSrc || imgEl?.src || undefined;
        const linkUrl = anchorEl?.href || undefined;
        const targetKind: ContextMenuState['targetKind'] = imageUrl
          ? 'image'
          : linkUrl
          ? 'link'
          : sel
          ? 'selection'
          : 'page';
        setContextMenu({
          x: e.clientX,
          y: e.clientY,
          isWebCanvas: false,
          targetKind,
          selectedText: sel,
          linkUrl,
          imageUrl,
        });
      }}
      className={`ax-window-frame relative flex flex-col h-[100dvh] w-full max-w-full min-w-0 overflow-hidden ${
        winAnimState === 'minimizing'
          ? 'ax-win-minimizing'
          : winAnimState === 'maximizing'
          ? 'ax-win-maximizing'
          : winAnimState === 'closing'
          ? 'ax-win-closing'
          : winAnimState === 'restoring'
          ? 'ax-win-restoring'
          : ''
      } ${
        isDark ? 'vortex-ambient-mesh-dark text-slate-100' : 'vortex-ambient-mesh-light text-slate-900'
      }`}
      dir={getLanguageDir(language)}
    >
      <AppWallpaperBackdrop
        isDark={isDark}
        transparencyLevel={transparencyLevel}
        wallpaper={wallpaper}
        animatedWallpaper={animatedWallpaper}
        lowPowerMotion={lowPowerMotion}
        ambientShapes={studioConfig.ambientShapes}
      />

      {/* Top Desktop Astravex Header (Hidden cleanly during In-App Cinema Fullscreen) */}
      {!isFullscreen ? (
        <div className="relative z-20 shrink-0 w-full max-w-full min-w-0">
        <BrowserHeader
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onCloseAllTabs={handleCloseAllTabs}
          onNewTab={handleNewTab}
          onSaveAndNewTab={handleSaveAndOpenReadyTab}
          onNavigate={handleNavigate}
          onGoBack={handleGoBack}
          onNavigateToHistoryIndex={handleNavigateToHistoryIndex}
          onGoForward={handleGoForward}
          onReload={handleReload}
          onGoHome={handleGoHome}
          onOpenBookmarks={handleOpenBookmarks}
          onOpenHistory={handleOpenHistory}
          onOpenDownloads={handleOpenDownloads}
          onOpenPlugins={handleOpenPlugins}
          onOpenChromeStore={handleOpenChromeStore}
          onOpenSettings={handleOpenSettings}
          onOpenMessages={handleOpenMessages}
          onOpenFlags={handleOpenFlags}
          onDownloadTauriDesktop={handleDownloadTauriDesktop}
          isDark={isDark}
          themePreset={themePreset}
          onToggleTheme={handleToggleTheme}
          onVoiceSearch={handleVoiceSearch}
          user={user}
          vaultProfile={vaultProfile}
          onLogin={handleLogin}
          onLogout={() => void handleCombinedLogout()}
          bookmarks={bookmarks}
          history={history}
          onToggleBookmarkCurrent={handleToggleBookmarkCurrent}
          isCurrentBookmarked={!!currentBookmark}
          plugins={plugins}
          onRunPlugin={handleRunPlugin}
          onTogglePlugin={handleTogglePlugin}
          blockedCount={blockedCount}
          activeTrackers={activeTab?.webData?.trackersDetected || EMPTY_TRACKERS}
          shieldEnabled={shieldEnabled}
          onToggleShield={handleToggleShieldBtn}
          shieldSettings={shieldSettings}
          onUpdateShieldSettings={handleUpdateShieldSettings}
          onToggleSiteAllowlist={handleToggleSiteAllowlist}
          sitePermissions={sitePermissions}
          onSetSitePermission={handleSetSitePermission}
          onResetSitePermissions={handleResetSitePermissions}
          onTestWindowsNotification={handleTestWindowsNotification}
          onToggleFindBar={handleToggleFindBar}
          zoomLevel={displayScale}
          onChangeZoom={handleChangeZoom}
          fontScale={fontScale}
          fontScaleMode={fontScaleMode}
          displayScaleMode={displayScaleMode}
          bigScreenMode={bigScreenMode}
          onToggleBigScreenMode={handleToggleBigScreenMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          showBookmarksBar={showBookmarksBar}
          onToggleBookmarksBar={handleToggleBookmarksBar}
          isOnline={effectiveIsOnline}
          onCheckConnection={handleHeaderCheckConnection}
          onDisconnectNetwork={handleDisconnectNetwork}
          onConnectNetwork={handleHeaderCheckConnection}
          onDownloadDesktopPackage={handleDownloadActiveDesktopPackage}
          pwaInstallable={pwaInstallable}
          isInstalledPwa={isInstalledPwa}
          isIOS={isIOS}
          onInstallPwa={handleInstallPwaClick}
          onShowIosInstallHelp={handleShowIosInstallHelp}
          closingTabIds={closingTabIds}
          onWindowAction={handleWindowAction}
          omniboxInputRef={omniboxInputRef}
          siteInstallSupport={siteInstallSupport}
          devToolsOpen={devToolsOpen}
          onToggleDevTools={handleToggleDevTools}
          onPinTab={handlePinTab}
          onMuteTab={handleMuteTab}
          onPrintPage={handlePrintPageClick}
          language={language}
          isScreenSharing={Boolean(screenShareStream)}
          onStartScreenShare={handleStartScreenShareClick}
          onStopScreenShare={handleStopScreenShare}
          onCaptureScreenshot={handleCaptureScreenshotClick}
          onSavePage={handleSavePageClick}
          onCopyShareLink={handleCopyShareLinkClick}
          onClearHistory={handleClearHistoryClick}
          desktopMode={desktopMode}
          onToggleDesktopMode={handleWebToggleDesktopMode}
          platformProfile={platformProfile}
          vpnEnabled={vpnEnabled}
          vpnRegion={vpnRegion}
          vpnTier={vpnTier}
          onToggleVpn={handleToggleVpn}
          onChangeVpnRegion={handleChangeVpnRegion}
          onChangeVpnTier={handleChangeVpnTier}
          splitViewEnabled={Boolean(splitTab)}
          onToggleSplitView={handleToggleSplitView}
          onSleepIdleTabs={handleSleepIdleTabs}
          closedTabs={closedTabs}
          onRestoreClosedTab={handleRestoreClosedTabById}
          onCloseDuplicateTabs={handleCloseDuplicateTabs}
          assistantOpen={assistantOpen}
          onToggleAssistant={handleToggleAssistant}
          activeWorkspace={activeWorkspace}
          onSwitchWorkspace={handleSwitchWorkspace}
          searchEngine={searchEngine}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOverlayStateChange={setHeaderOverlayOpen}
          onOpenReaderMode={() => setReaderModeOpen(true)}
          powerToolsOpen={powerToolsOpen}
          onTogglePowerTools={() => setPowerToolsOpen((prev) => !prev)}
          perfMonitorOpen={perfMonitorOpen}
          onTogglePerfMonitor={() => setPerfMonitorOpen((prev) => !prev)}
          omniboxSize={omniboxSize}
          onChangeOmniboxSize={handleChangeOmniboxSize}
          autoRefreshSec={autoRefreshMap[activeTabId] || 0}
          onChangeAutoRefreshSec={handleChangeAutoRefreshSec}
          onTabContextMenu={handleTabContextMenu}
          downloads={downloads}
          onControlDownload={handleControlDownload}
          onClearCompletedDownloads={handleClearCompletedDownloads}
          onTriggerSaveDownload={triggerLocalPcDownload}
          autoOpenDownloadsTick={autoOpenDownloadsTick}
        />
        </div>
      ) : (
        <div
          className={`vortex-glass-popover fixed top-2 right-3 z-50 flex items-center gap-2 border px-3 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap shadow-md ${
            isDark ? 'border-sky-400/35 text-slate-100' : 'border-sky-400/55 text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className={`flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              isDark ? 'text-sky-300 hover:text-white' : 'text-sky-700 hover:text-indigo-950'
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{`${t.exitFullscreen} (ESC)`}</span>
          </button>
        </div>
      )}

      {!defaultBrowserDismissed && !isFullscreen && !standaloneAppMode && !isInstalledPwa && detectNativeBridgeRuntime() !== 'web-preview' && (
        <DefaultBrowserBanner
          language={language}
          isDark={isDark}
          onOpenDefaultSettings={() => {
            void handleNavigate('astravex://settings');
            setTimeout(() => {
              document.getElementById('default-browser-card')?.scrollIntoView({ behavior: 'smooth' });
            }, 150);
          }}
          onDismiss={() => {
            setDefaultBrowserDismissed(true);
            try {
              localStorage.setItem('vortex_default_browser_banner_v1', '1');
            } catch {}
          }}
        />
      )}

      {!effectiveIsOnline && (
        <OfflineStatusBanner
          isDark={isDark}
          offlineSitesOnlyTitle={t.offlineSitesOnlyTitle}
          offlineMessagesLabel={t.offlineMessages}
          connectLabel={t.connect}
          onOpenMessages={() => void handleNavigate('astravex://message')}
          onReconnect={() => {
            setManualOffline(false);
            void checkInternetConnection(true);
          }}
        />
      )}

      {findBarOpen && (
        <FindInPageBar
          isDark={isDark}
          isAr={isAr}
          findQuery={findQuery}
          placeholder={t.findInPage}
          onChangeQuery={(val) => {
            setFindQuery(val);
            if (!val) return;
            if (activeTab.mode === 'web') {
              void webViewRef.current?.findInPage(val, false);
            } else if ((window as any).find) {
              (window as any).find(val);
            }
          }}
          onFindPrev={() => {
            if (!findQuery) return;
            if (activeTab.mode === 'web') {
              void webViewRef.current?.findInPage(findQuery, true);
            } else if ((window as any).find) {
              (window as any).find(findQuery, false, true);
            }
          }}
          onFindNext={() => {
            if (!findQuery) return;
            if (activeTab.mode === 'web') {
              void webViewRef.current?.findInPage(findQuery, false);
            } else if ((window as any).find) {
              (window as any).find(findQuery);
            }
          }}
          onClose={() => setFindBarOpen(false)}
        />
      )}

      {/* Main Content + Customizable Quick Access Rail */}
      <div className="flex-1 flex w-full max-w-full min-w-0 min-h-0 overflow-hidden relative z-10">
        {!isFullscreen && studioConfig.sidebarPosition !== 'hidden' && (
          <aside
            aria-label={isAr ? 'شريط الوصول السريع' : 'Quick Access Rail'}
            className={`ax-sidebar-rail ${studioConfig.sidebarCompact ? 'w-[56px]' : 'w-[74px]'} ${
              studioConfig.sidebarPosition === 'end' ? 'order-last border-s' : 'border-e'
            } hidden md:flex flex-col items-center justify-between py-3 px-1.5 shrink-0 z-20 vortex-glass-bar ${
              isDark
                ? 'border-white/10 text-slate-200 bg-[#0d1022]/78'
                : 'border-white/85 text-slate-700 shadow-[inset_1px_0_0_rgba(255,255,255,0.8)]'
            }`}
          >
            <div className="w-full flex flex-col items-center gap-1.5 overflow-y-auto no-scrollbar">
              {[
                {
                  id: 'home',
                  label: isAr ? 'الرئيسية' : 'Home',
                  icon: Home,
                  active: activeTab.mode === 'home',
                  onClick: handleGoHome,
                },
                {
                  id: 'customize',
                  label: isAr ? 'تخصيص' : 'Customize',
                  icon: Wand2,
                  active: activeTab.mode === 'customize',
                  onClick: () => void handleNavigate('astravex://customize'),
                },
                {
                  id: 'history',
                  label: isAr ? 'السجل' : 'History',
                  icon: HistoryIcon,
                  active: activeTab.mode === 'history',
                  onClick: () => void handleNavigate('astravex://history'),
                },
                {
                  id: 'bookmarks',
                  label: isAr ? 'المفضلة' : 'Bookmarks',
                  icon: BookmarkIcon,
                  active: activeTab.mode === 'bookmarks',
                  onClick: () => void handleNavigate('astravex://bookmarks'),
                },
                {
                  id: 'plugins',
                  label: isAr ? 'الإضافات' : 'Add-ons',
                  icon: Puzzle,
                  active: activeTab.mode === 'plugins',
                  onClick: () => void handleNavigate('astravex://plugins'),
                },
                {
                  id: 'downloads',
                  label: isAr ? 'التحميلات' : 'Downloads',
                  icon: Download,
                  active: activeTab.mode === 'downloads',
                  onClick: () => void handleNavigate('astravex://downloads'),
                },
                {
                  id: 'settings',
                  label: isAr ? 'الإعدادات' : 'Settings',
                  icon: Settings,
                  active: activeTab.mode === 'settings',
                  onClick: () => void handleNavigate('astravex://settings'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={item.label}
                    className={`ax-sidebar-btn ax-btn-sheen w-full flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-2xl transition-colors cursor-pointer ${
                      item.active
                        ? isDark
                          ? 'bg-gradient-to-b from-violet-500/45 to-indigo-600/35 border border-violet-300/60 text-white shadow-[0_6px_20px_-6px_rgba(139,92,246,0.65)]'
                          : 'bg-indigo-600 text-white shadow-sm'
                        : isDark
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <Icon className="ax-sidebar-icon w-[18px] h-[18px] shrink-0" />
                    {!studioConfig.sidebarCompact && (
                      <span className="text-[10px] font-semibold leading-tight truncate max-w-full">
                        {item.label}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className={`w-8 h-[1px] my-1 ${isDark ? 'bg-white/12' : 'bg-slate-200'}`} />

              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleAssistant}
                  title={language === 'ar' ? 'مساعد Astravex الذكي (AI)' : 'Astravex AI Assistant'}
                  className={`vortex-chrome-btn p-1.5 rounded-lg cursor-pointer ${
                    assistantOpen
                      ? 'bg-indigo-600 text-white'
                      : isDark
                      ? 'text-indigo-300 hover:bg-white/10'
                      : 'text-indigo-600 hover:bg-indigo-50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  title={language === 'ar' ? 'الأوامر السريعة (Ctrl+K)' : 'Command Palette (Ctrl+K)'}
                  className={`vortex-chrome-btn p-1.5 rounded-lg cursor-pointer ${
                    commandPaletteOpen
                      ? 'bg-sky-600 text-white'
                      : isDark
                      ? 'text-sky-300 hover:bg-white/10'
                      : 'text-sky-600 hover:bg-slate-200/60'
                  }`}
                >
                  <Command className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setPowerToolsOpen((prev) => !prev)}
                  title={language === 'ar' ? 'أدوات المتصفح' : 'Power Tools'}
                  className={`vortex-chrome-btn p-1.5 rounded-lg cursor-pointer ${
                    powerToolsOpen
                      ? 'bg-emerald-600 text-white'
                      : isDark
                      ? 'text-emerald-300 hover:bg-white/10'
                      : 'text-emerald-600 hover:bg-slate-200/60'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </aside>
        )}

        <main
          className={`flex-1 flex min-h-0 overflow-hidden min-w-0 ${
            devToolsOpen && devToolsDock === 'right' ? 'flex-row' : 'flex-col'
          }`}
        >
          <div
            ref={splitContainerRef}
            className={
              splitTab
                ? `flex-1 flex flex-col lg:flex-row gap-2 lg:gap-0 p-2 overflow-hidden min-w-0 min-h-0 ${
                    isDraggingSplit ? 'select-none cursor-col-resize' : ''
                  }`
                : 'flex-1 flex flex-col overflow-hidden min-w-0 min-h-0'
            }
          >
          <div
            style={
              splitTab
                ? ({ '--ax-split-ratio': `${splitRatio}%` } as React.CSSProperties)
                : undefined
            }
            className={
              splitTab
                ? `ax-prismatic-edge relative flex-1 lg:flex-none lg:basis-[var(--ax-split-ratio)] lg:shrink-0 lg:grow-0 flex flex-col overflow-hidden min-w-0 min-h-0 rounded-2xl border ${
                    isDark ? 'border-sky-400/35' : 'border-white/85 shadow-lg'
                  } ${isDraggingSplit ? 'pointer-events-none' : ''}`
                : 'relative flex-1 flex flex-col overflow-hidden min-w-0 min-h-0'
            }
          >
          {wakingFlashTab && wakingFlashTab.id === activeTab.id && (
            <div
              dir={getLanguageDir(language)}
              className="vortex-lightning-wake pointer-events-none absolute inset-0 z-40 bg-white text-slate-900 flex flex-col items-center justify-center gap-3 overflow-hidden"
            >
              <div className="vortex-light-beam absolute inset-y-0 w-40 bg-gradient-to-r from-transparent via-sky-300/60 to-transparent" />
              <div className="relative z-10 w-16 h-16 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-center shadow-sm">
                {wakingFlashTab.isMuted ? (
                  <VolumeX className="w-8 h-8 text-rose-500" />
                ) : (
                  <Volume2 className="w-8 h-8 text-sky-600" />
                )}
              </div>
              <div className="relative z-10 flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>{isAr ? 'استيقاظ بسرعة الضوء...' : 'Light-speed wake...'}</span>
              </div>
            </div>
          )}
          {keptAliveWebTabs.map((wTab) => {
            const isCurrentWebTab = activeTab.mode === 'web' && wTab.id === activeTab.id;
            return (
              <div
                key={wTab.id}
                className={
                  isCurrentWebTab
                    ? 'ax-tab-pane-enter flex-1 flex flex-col overflow-hidden min-w-0 min-h-0'
                    : 'vortex-hidden-tab'
                }
              >
                <WebBrowserView
                  ref={getWebViewRefSetter(wTab.id)}
                  tabId={wTab.id}
                  isActive={isCurrentWebTab}
                  isMuted={Boolean(wTab.isMuted)}
                  url={wTab.url}
                  isDark={isDark}
                  siteThemeOverride={getSiteThemeOverride(wTab.url)}
                  shieldEnabled={shieldEnabled}
                  shieldSettings={shieldSettings}
                  splitMode={splitMode}
                  viewportMode="pc"
                  hardwareInfo={hardwareInfo}
                  zoomLevel={displayScale}
                  fontScale={fontScale}
                  lowPowerMotion={lowPowerMotion}
                  smartPerformance={smartPerformance}
                  devToolsOpen={devToolsOpen}
                  perfMonitorActive={isCurrentWebTab && (perfMonitorOpen || activeTab.mode === 'flags')}
                  bigScreenMode={bigScreenMode}
                  engineConfig={engineConfig}
                  installedPlugins={installedWebPlugins}
                  gameMode={flags.gameMode}
                  gameOptimize={gameOptimize}
                  webglAcceleration={flags.webglAcceleration}
                  cloudWebgl={flags.cloudWebglFallback}
                  desktopH264Turbo={flags.desktopH264Turbo}
                  pcProfileId={pcProfileId}
                  isOnline={effectiveIsOnline}
                  onCheckConnection={handleWebCheckConnection}
                  onSyncTabMeta={handleSyncTabMeta}
                  onInstallExtension={handleWebInstallExtension}
                  onRequestContextMenu={handleWebRequestContextMenu}
                  onSiteDownloadStarted={handleWebSiteDownloadStarted}
                  onSiteDownloadCompleted={handleWebSiteDownloadCompleted}
                  onSiteDownloadUrl={handleWebSiteDownloadUrl}
                  onDevToolsConsole={handleWebDevToolsConsole}
                  onDevToolsNetwork={handleWebDevToolsNetwork}
                  onLiveFps={setLiveFps}
                  onWebCoreTelemetry={isCurrentWebTab ? setWebCoreTelemetry : undefined}
                  onNavigateInternal={handleWebNavigateInternal}
                  onNotify={showToast}
                  onRequestSitePermission={handleRequestSitePermission}
                  onSiteNotification={handleSiteNotification}
                  sitePermissions={sitePermissions[normalizeSiteHost(wTab.url)]}
                  desktopMode={desktopMode}
                  onToggleDesktopMode={handleWebToggleDesktopMode}
                  language={language}
                  vpnEnabled={vpnEnabled}
                  vpnRegion={vpnRegion}
                  vpnTier={vpnTier}
                  onApplyAmoTheme={handleApplyAmoTheme}
                  onCloseMenus={handleCloseAllMenus}
                  onAudioStateChange={handleWebAudioStateChange}
                  onBlockedAd={handleWebBlockedAd}
                  onOpenUrlInNewTab={handleOpenUrlInNewTab}
                  onOpenPopupWindow={(popUrl, popTitle) => {
                    const srcHost = normalizeSiteHost(wTab.url);
                    if (srcHost && sitePermissions[srcHost]?.popups === 'deny') {
                      showToast(isAr ? 'تم حظر النافذة المنبثقة لهذا الموقع' : 'Popup blocked for this site');
                      return;
                    }
                    let clean = String(popUrl || '').trim();
                    try {
                      const u = new URL(clean, window.location.origin);
                      if (u.pathname === '/api/web-render' || u.pathname === '/api/proxy') {
                        const inner = u.searchParams.get('url');
                        if (inner) clean = inner;
                      }
                    } catch {}
                    if (/^https?:\/\//i.test(clean)) {
                      setPopupWindow({ url: clean, title: popTitle || getFriendlySiteName(clean).name || clean, key: Date.now() });
                    }
                  }}
                />
              </div>
            );
          })}

          {keptAliveRichTabs.map((rTab) => {
            const isCurrentRich = rTab.id === activeTab.id;
            return (
              <div
                key={rTab.id}
                className={
                  isCurrentRich
                    ? 'ax-tab-pane-enter flex-1 flex flex-col overflow-hidden min-w-0 min-h-0'
                    : 'vortex-hidden-tab'
                }
              >
                <TabPaneContent
                  tab={rTab}
                  isCurrentTabActive={isCurrentRich}
                  {...sharedTabPaneProps}
                />
              </div>
            );
          })}

          {activeTab.mode !== 'web' &&
            activeTab.mode !== 'ad' && (
              <div className="flex-1 flex flex-col overflow-hidden min-w-0 min-h-0">
                <TabPaneContent
                  tab={activeTab}
                  isCurrentTabActive={true}
                  {...sharedTabPaneProps}
                />
              </div>
            )}
          </div>

          {splitTab && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={isAr ? 'تغيير حجم الشاشة المقسمة' : 'Resize split screen'}
                title={isAr ? 'اسحب لتغيير الحجم · نقر مزدوج لإعادة الضبط 50/50' : 'Drag to resize · Double-click to reset 50/50'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDraggingSplit(true);
                }}
                onDoubleClick={() => setSplitRatio(50)}
                className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group z-20"
              >
                <div
                  className={`w-1 h-16 rounded-full transition-colors ${
                    isDraggingSplit
                      ? 'bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.8)]'
                      : isDark
                      ? 'bg-white/20 group-hover:bg-sky-400/80'
                      : 'bg-slate-400/50 group-hover:bg-sky-500'
                  }`}
                />
              </div>
              <div
                className={`ax-prismatic-edge flex-1 flex flex-col overflow-hidden min-w-0 min-h-0 rounded-2xl border ${
                  isDark ? 'border-white/15 bg-black/25' : 'border-white/85 bg-white/40 shadow-lg'
                }`}
              >
                <div
                  className={`px-2.5 py-1.5 border-b flex items-center gap-2 text-xs shrink-0 vortex-glass-bar ${
                    isDark ? 'border-white/12 text-slate-200' : 'border-white/80 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Columns2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <select
                      aria-label={isAr ? 'اختر تبويباً للشاشة المقسمة' : 'Choose split tab'}
                      value={splitTab.id}
                      onChange={(e) => handleSelectSplitTab(e.target.value)}
                      className={`max-w-[130px] rounded-md px-1.5 py-0.5 text-[11px] font-semibold border outline-none cursor-pointer ${
                        isDark
                          ? 'bg-slate-900/75 border-white/15 text-slate-100'
                          : 'bg-white/85 border-slate-300 text-slate-800'
                      }`}
                    >
                      {tabs
                        .filter((tb) => tb.id !== activeTab.id)
                        .map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {tb.title}
                          </option>
                        ))}
                      <option value="__new__">{isAr ? '+ تبويب جديد' : '+ New Tab'}</option>
                    </select>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSplitNavigate(splitUrlInput);
                    }}
                    className="flex-1 min-w-0"
                  >
                    <input
                      type="text"
                      value={splitUrlInput}
                      onChange={(e) => setSplitUrlInput(e.target.value)}
                      placeholder={isAr ? 'أدخل رابطاً أو ابحث هنا...' : 'Enter URL or search...'}
                      dir="auto"
                      className={`w-full rounded-full px-3 py-1 text-[11px] border outline-none transition-colors ${
                        isDark
                          ? 'bg-black/35 border-white/15 text-slate-100 placeholder:text-slate-400 focus:border-violet-400/70'
                          : 'bg-white/80 border-slate-300 text-slate-800 placeholder:text-slate-500 focus:border-sky-500'
                      }`}
                    />
                  </form>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleSwapSplitPanes}
                      title={isAr ? 'تبديل الجهتين' : 'Swap sides'}
                      className={`p-1 rounded-md border cursor-pointer ${
                        isDark ? 'border-white/15 hover:bg-white/10 text-slate-200' : 'border-slate-300 bg-white/80 hover:bg-white text-slate-700'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTab(splitTab.id)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        isDark ? 'border-white/15 hover:bg-white/10' : 'border-slate-300 bg-white/80 hover:bg-white'
                      }`}
                    >
                      {isAr ? 'تركيز' : 'Focus'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitTabId(null)}
                      title={t.closeSplitView}
                      className="p-1 rounded-md hover:bg-rose-500/20 text-rose-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className={`flex-1 flex flex-col overflow-hidden min-w-0 min-h-0 ${isDraggingSplit ? 'pointer-events-none' : ''}`}>
                {splitTab.mode === 'web' ? (
                  <WebBrowserView
                    tabId={splitTab.id}
                    isActive={false}
                    isSplitPane={true}
                    isMuted={Boolean(splitTab.isMuted)}
                    url={splitTab.url}
                    isDark={isDark}
                    shieldEnabled={shieldEnabled}
                    shieldSettings={shieldSettings}
                    splitMode={splitMode}
                    viewportMode="pc"
                    hardwareInfo={hardwareInfo}
                    zoomLevel={displayScale}
                    fontScale={fontScale}
                    lowPowerMotion={lowPowerMotion}
                    smartPerformance={smartPerformance}
                    devToolsOpen={devToolsOpen}
                    perfMonitorActive={false}
                    bigScreenMode={bigScreenMode}
                    engineConfig={engineConfig}
                    pcProfileId={pcProfileId}
                    installedPlugins={installedWebPlugins}
                    gameMode={flags.gameMode}
                    gameOptimize={gameOptimize}
                    webglAcceleration={flags.webglAcceleration}
                    cloudWebgl={flags.cloudWebglFallback}
                    desktopH264Turbo={flags.desktopH264Turbo}
                    isOnline={effectiveIsOnline}
                    onCheckConnection={handleWebCheckConnection}
                    onSiteDownloadUrl={handleWebSiteDownloadUrl}
                    onNavigateInternal={handleWebNavigateInternal}
                    onNotify={showToast}
                    onRequestSitePermission={handleRequestSitePermission}
                    onSiteNotification={handleSiteNotification}
                    sitePermissions={sitePermissions[normalizeSiteHost(splitTab.url)]}
                    desktopMode={desktopMode}
                    language={language}
                    vpnEnabled={vpnEnabled}
                    vpnRegion={vpnRegion}
                    vpnTier={vpnTier}
                    onApplyAmoTheme={handleApplyAmoTheme}
                    onCloseMenus={handleCloseAllMenus}
                    onAudioStateChange={handleWebAudioStateChange}
                    onBlockedAd={handleWebBlockedAd}
                    onOpenUrlInNewTab={handleOpenUrlInNewTab}
                    onOpenPopupWindow={(popUrl, popTitle) => {
                      const srcHost = normalizeSiteHost(splitTab.url);
                      if (srcHost && sitePermissions[srcHost]?.popups === 'deny') {
                        showToast(isAr ? 'تم حظر النافذة المنبثقة لهذا الموقع' : 'Popup blocked for this site');
                        return;
                      }
                      let clean = String(popUrl || '').trim();
                      try {
                        const u = new URL(clean, window.location.origin);
                        if (u.pathname === '/api/web-render' || u.pathname === '/api/proxy') {
                          const inner = u.searchParams.get('url');
                          if (inner) clean = inner;
                        }
                      } catch {}
                      if (/^https?:\/\//i.test(clean)) {
                        setPopupWindow({ url: clean, title: popTitle || getFriendlySiteName(clean).name || clean, key: Date.now() });
                      }
                    }}
                  />
                ) : (
                  <TabPaneContent
                    tab={splitTab}
                    isCurrentTabActive={true}
                    isSplitPane={true}
                    {...sharedTabPaneProps}
                  />
                )}
                </div>
              </div>
            </>
          )}
          </div>

          {devToolsOpen && (
          <Suspense fallback={null}>
          <DevToolsPanel
            isOpen={devToolsOpen}
            onClose={() => setDevToolsOpen(false)}
            isDark={isDark}
            language={language}
            activeUrl={activeTab.url}
            isWebPage={activeTab.mode === 'web'}
            liveFps={liveFps}
            hardwareInfo={hardwareInfo}
            consoleLogs={consoleLogs}
            networkLogs={networkLogs}
            onClearLogs={() => {
              setConsoleLogs([]);
              setNetworkLogs([]);
            }}
            onAppendConsole={(entry) =>
              setConsoleLogs((prev) => [...prev.slice(-199), entry])
            }
            onTrimMemory={
              activeTab.mode === 'web'
                ? async () => {
                    await webViewRef.current?.trimMemory();
                    showToast(
                      isAr
                        ? 'تم تفريغ الذاكرة غير المستخدمة وتحسين الأداء'
                        : 'Trimmed unused memory and optimized performance'
                    );
                  }
                : undefined
            }
            onEvalInPage={
              activeTab.mode === 'web'
                ? (expr) => webViewRef.current!.evalInPage(expr)
                : undefined
            }
            onGetDomSnapshot={
              activeTab.mode === 'web'
                ? () => webViewRef.current!.getDomSnapshot()
                : undefined
            }
            onGetStorageSnapshot={
              activeTab.mode === 'web'
                ? () => webViewRef.current!.getStorageSnapshot()
                : undefined
            }
            onDeleteCookie={
              activeTab.mode === 'web'
                ? (name) => webViewRef.current!.deleteCookie(name)
                : undefined
            }
            onRemoveStorageKey={
              activeTab.mode === 'web'
                ? (kind, key) => webViewRef.current!.removeStorageKey(kind, key)
                : undefined
            }
            onGetPerformanceMetrics={
              activeTab.mode === 'web'
                ? () => webViewRef.current!.getPerformanceMetrics()
                : undefined
            }
            dockPosition={devToolsDock}
            onToggleDock={() =>
              setDevToolsDock((prev) => (prev === 'bottom' ? 'right' : 'bottom'))
            }
          />
          </Suspense>
          )}
        </main>

        {/* Astravex AI Assistant Sidebar */}
        {assistantOpen && (
          <Suspense fallback={null}>
            <CopilotSidebar
              isOpen={assistantOpen}
              onClose={() => setAssistantOpen(false)}
              messages={assistantMessages}
              isReplying={assistantReplying}
              onSendMessage={(msg, high) => void handleSendAssistantMessage(msg, high)}
              onSummarizePage={handleSummarizeActivePage}
              onTranslatePage={handleTranslateActivePage}
              onClearMessages={handleClearAssistantMessages}
              onOpenUrl={(u, title, fav) => void handleNavigate(u, title, fav)}
              isDark={isDark}
              language={language}
              isOffline={!effectiveIsOnline}
              netCredits={netCredits}
              liveStatus={{
                isDark,
                vpnEnabled,
                shieldEnabled,
                gameMode: flags.gameMode,
                accountName: vaultProfile?.displayName || user?.displayName || localAccountNickname || null,
                accountSignedIn: Boolean(vaultProfile || user),
                currentSiteLabel: activeTab?.title || 'Astravex',
                currentSiteUrl: activeTab?.url || 'astravex://home',
              }}
              guideModePreference={guideModePreference}
              onToggleGuideModePreference={() => {
                setGuideModePreference((prev) => {
                  const next = prev === 'coach' ? 'auto' : 'coach';
                  try {
                    localStorage.setItem('astravex_ai_guide_mode_v1', next);
                  } catch {}
                  showToast(
                    next === 'coach'
                      ? isAr ? 'تم تفعيل وضع المعلّم التفاعلي بالدائرة ✓' : 'Interactive Spotlight Coach mode enabled ✓'
                      : isAr ? 'تم تفعيل وضع التنفيذ التلقائي المباشر ✓' : 'Direct Auto-Execute mode enabled ✓'
                  );
                  return next;
                });
              }}
              onReplayGuideSteps={(steps, fb) => {
                setActiveGuide({
                  steps,
                  index: 0,
                  fallbackActions: fb,
                });
              }}
              onRunFallbackActions={(acts) => {
                setActiveGuide(null);
                void executeAssistantActions(acts);
              }}
              onQuickBrowserCommand={handleQuickBrowserCommand}
            />
          </Suspense>
        )}

        {/* Astravex Power Tools Side Drawer */}
        {powerToolsOpen && (
          <Suspense fallback={null}>
            <PowerToolsDrawer
              isOpen={powerToolsOpen}
              onClose={() => setPowerToolsOpen(false)}
              initialTab={powerToolsTab}
              isDark={isDark}
              language={language}
              activeUrl={activeTab.url}
              activeTitle={activeTab.title}
              downloadSpeedLimitKbps={downloadSpeedLimitKbps}
              onChangeDownloadSpeedLimit={handleChangeSpeedLimit}
              memorySaverMode={memorySaverMode}
              onChangeMemorySaverMode={(mode) => {
                setMemorySaverMode(mode);
                showToast(`${t.memorySaver}: ${mode} ✓`);
              }}
              lowPowerMotion={lowPowerMotion}
              smartPerformance={smartPerformance}
              onToggleSmartPerformance={handleToggleSmartPerformance}
              perfMonitorOpen={perfMonitorOpen}
              onTogglePerfMonitor={() => setPerfMonitorOpen((prev) => !prev)}
              onToggleLowPowerMotion={() => setLowPowerMotion((prev) => !prev)}
              onSleepIdleTabs={handleSleepIdleTabs}
              onCaptureScreenshot={handleCaptureScreenshotClick}
              onSavePage={handleSavePageClick}
              onNotify={showToast}
              autoRefreshSec={autoRefreshMap[activeTabId] || 0}
              onChangeAutoRefreshSec={handleChangeAutoRefreshSec}
            />
          </Suspense>
        )}
        {/* Docked WebCore Engine Performance Panel (WebView2 safe without overlap) */}
        {perfMonitorOpen && isWebView2Runtime && (
          <aside
            className={`fixed inset-y-0 end-0 w-[min(340px,92vw)] md:static md:w-[340px] shrink-0 overflow-y-auto border-s p-3 z-40 md:z-20 shadow-2xl md:shadow-none ${
              isDark ? 'bg-[#0b1020] border-white/10' : 'bg-white/95 border-slate-200'
            }`}
          >
            <Suspense fallback={null}>
              <WebCorePerformanceWidget
                variant="embedded"
                isOpen={perfMonitorOpen}
                onClose={() => setPerfMonitorOpen(false)}
                isDark={isDark}
                language={language}
                activeTabTitle={activeTab.title}
                activeTabUrl={activeTab.url}
                isWebTab={activeTab.mode === 'web'}
                telemetry={webCoreTelemetry}
                hardwareInfo={hardwareInfo}
                engineConfig={engineConfig}
                smartPerformance={smartPerformance}
                onToggleSmartPerformance={handleToggleSmartPerformance}
                onTrimMemory={() => {
                  if (activeTab.mode === 'web') {
                    void webViewRef.current?.trimMemory();
                  }
                  showToast(
                    isAr
                      ? 'تم تفريغ الذاكرة غير المستخدمة وتحسين الأداء ✓'
                      : 'Trimmed unused memory and optimized performance ✓'
                  );
                }}
                onOpenFlags={() => {
                  setPerfMonitorOpen(false);
                  handleOpenFlags();
                }}
              />
            </Suspense>
          </aside>
        )}
      </div>

      {/* Docked Download Shelf & Game Mode Bar in WebView2 (prevents overlap & corner glitches) */}
      {!downloadShelfDismissed && sessionDownloadIds.length > 0 && isWebView2Runtime && (
        <DownloadShelfBar
          docked
          language={language}
          isDark={isDark}
          isAr={isAr}
          sessionDownloadIds={sessionDownloadIds}
          downloads={downloads}
          downloadsLabel={t.downloads}
          onTriggerSave={triggerLocalPcDownload}
          onOpenDownloadsPage={() => void handleNavigate('astravex://downloads')}
          onDismiss={() => setDownloadShelfDismissed(true)}
        />
      )}

      {/* Rich Target-Aware Right-Click Astravex Context Menu */}
      {contextMenu && !isNativeWebViewActive && (
      <VortexContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        isDark={isDark}
        language={language}
        canGoBack={activeTab.canGoBack}
        canGoForward={activeTab.canGoForward}
        currentUrl={activeTab.url}
        isBookmarked={!!currentBookmark}
        onBack={handleGoBack}
        onForward={handleGoForward}
        onReload={handleReload}
        onNewTab={handleNewTab}
        onDuplicateTab={handleDuplicateTab}
        onToggleBookmark={handleToggleBookmarkCurrent}
        onCopyUrl={() => {
          navigator.clipboard?.writeText(activeTab.url).catch(() => {});
          showToast(isAr ? 'تم نسخ الرابط' : 'Link copied');
        }}
        onCopySelection={() => {
          if (contextMenu?.selectedText) {
            navigator.clipboard?.writeText(contextMenu.selectedText).catch(() => {});
            showToast(isAr ? 'تم نسخ النص المحدد' : 'Selected text copied');
          }
        }}
        onDownloadCurrent={() => {
          if (/^https?:\/\//i.test(activeTab.url)) {
            void handleStartDownload(activeTab.url, true);
          }
        }}
        onOpenDownloads={() => void handleNavigate('astravex://downloads')}
        onOpenFlags={() => void handleNavigate('astravex://flags')}
        onOpenSettings={() => void handleNavigate('astravex://settings')}
        onOpenChromeStore={handleOpenChromeStore}
        onGoHome={handleGoHome}
        onForwardRightClickToPage={(cx, cy) => {
          webViewRef.current?.forwardRightClickAt(cx, cy);
        }}
        hasClosedTab={closedTabs.length > 0}
        onReopenClosedTab={handleReopenClosedTab}
        onInspectDevTools={() => setDevToolsOpen(true)}
        onViewSource={async () => {
          setDevToolsOpen(true);
          if (activeTab.mode === 'web' && webViewRef.current) {
            const snap = await webViewRef.current.getDomSnapshot().catch(() => null);
            if (snap?.outerHTML) {
              navigator.clipboard?.writeText(snap.outerHTML.slice(0, 200000)).catch(() => {});
              showToast(
                isAr ? 'تم فتح مصدر الصفحة ونسخ كود HTML ✓' : 'Page source opened & HTML copied ✓'
              );
            }
          }
        }}
        onPrintPage={handlePrintPageClick}
        onOpenLinkSameTab={(url) => void handleNavigate(url)}
        onOpenLinkNewTab={(url) => handleOpenUrlInNewTab(url)}
        wallpaperHidden={wallpaper === 'none'}
        onToggleHideWallpaper={handleToggleHideWallpaper}
        onCloseTabById={handleCloseTab}
        onCloseOtherTabs={handleCloseOtherTabs}
        onCloseAllTabs={handleCloseAllTabs}
        onCloseTabsToRight={handleCloseTabsToRight}
        onDuplicateTabById={handleDuplicateTabById}
        onReloadTabById={handleReloadTabById}
        onPinTab={handlePinTab}
        onMuteTab={handleMuteTab}
        onSearchSelection={handleSearchSelection}
        onDownloadUrl={handleDownloadUrl}
        siteThemeOverride={getSiteThemeOverride(activeTab?.url)}
        onChangeSiteTheme={handleChangeSiteTheme}
        onOpenReaderMode={() => setReaderModeOpen(true)}
        onToggleSplitView={handleToggleSplitView}
        splitViewEnabled={Boolean(splitTab)}
        siteShieldAllowed={shieldSettings.allowlist.some(
          (h) => h.toLowerCase() === getSiteHost(activeTab?.url)
        )}
        onToggleSiteShield={() => {
          const host = getSiteHost(activeTab?.url);
          if (host) handleToggleSiteAllowlist(host);
        }}
        onTranslatePage={handleTranslatePage}
        zoomLevel={displayScale}
        onChangeZoom={handleChangeZoom}
        onResetZoom={() => {
          setDisplayScaleMode('auto');
          setCustomDisplayScale(100);
        }}
        onCaptureScreenshot={handleCaptureScreenshotClick}
        onSavePage={handleSavePageClick}
        onCopyCleanUrl={handleCopyCleanUrl}
      />
      )}

      {trustPrompt && (
        <VaultTrustPromptModal
          trustPrompt={trustPrompt}
          isAr={isAr}
          isDark={isDark}
          promptBusy={promptBusy}
          promptError={promptError}
          promptEmail={promptEmail}
          promptPassword={promptPassword}
          promptRecoveryPhrase={promptRecoveryPhrase}
          promptBackupEmail={promptBackupEmail}
          setPromptEmail={setPromptEmail}
          setPromptPassword={setPromptPassword}
          setPromptRecoveryPhrase={setPromptRecoveryPhrase}
          setPromptBackupEmail={setPromptBackupEmail}
          setPromptBusy={setPromptBusy}
          setPromptError={setPromptError}
          onClose={() => setTrustPrompt(null)}
          onRestoreTrusted={handleVaultRestoreTrusted}
          onVaultLogin={handleVaultLogin}
          onVaultRecover={handleVaultRecover}
        />
      )}

      {popupWindow && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-slate-950/75"
          onClick={() => setPopupWindow(null)}
        >
          <div
            data-ax-overlay-hole="1"
            onClick={(e) => e.stopPropagation()}
            className={`w-[min(94vw,760px)] h-[min(86vh,720px)] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
              isDark
                ? 'bg-[#0b1222]/95 border-white/15 text-slate-100'
                : 'bg-white/95 border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`h-11 px-3.5 flex items-center justify-between gap-2 border-b shrink-0 ${
                isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{popupWindow.title}</div>
                  <div className="text-[10px] opacity-65 truncate font-mono">{popupWindow.url}</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setPopupWindow((prev) => (prev ? { ...prev, key: Date.now() } : prev))
                  }
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-200 text-slate-700'
                  }`}
                  title={isAr ? 'إعادة تحميل النافذة' : 'Reload popup'}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = popupWindow.url;
                    const title = popupWindow.title;
                    setPopupWindow(null);
                    handleOpenUrlInNewTab(target, title);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-white/10 text-sky-300' : 'hover:bg-slate-200 text-indigo-600'
                  }`}
                  title={isAr ? 'فتح في تبويب' : 'Open in tab'}
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isAr ? 'في تبويب' : 'Tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPopupWindow(null)}
                  className="p-1.5 rounded-lg hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                  title={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <iframe
              key={popupWindow.key}
              src={`/api/web-render?url=${encodeURIComponent(popupWindow.url)}&theme=${
                isDark ? 'dark' : 'light'
              }&popups=0&shield=${shieldEnabled ? '1' : '0'}`}
              title={popupWindow.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-storage-access-by-user-activation"
              className="w-full flex-1 border-0 bg-white dark:bg-slate-950"
            />
          </div>
        </div>
      )}

      {showIosInstallModal && (
        <IosInstallHelpModal
          isAr={isAr}
          isDark={isDark}
          onClose={() => setShowIosInstallModal(false)}
        />
      )}

      {hostEngineChoice === null && (
        <FirstRunEngineModal
          isDark={isDark}
          language={language}
          busyChoice={busyHostEngineChoice}
          nativeWebView2Detected={detectNativeBridgeRuntime() === 'webview2'}
          onChooseWebView2={() => void handleSelectHostEngine('webview2', { triggerInstaller: true })}
          onChooseChromium={() => void handleSelectHostEngine('chromium')}
        />
      )}

      {screenShareStream && (
        <ScreenSharePipStudio
          isDark={isDark}
          screenShareLabel={t.screenShare}
          captureShotLabel={t.captureShot}
          stopScreenShareLabel={t.stopScreenShare}
          videoRef={screenShareVideoRef}
          onCaptureScreenshot={() => void handleCaptureScreenshot()}
          onStopScreenShare={handleStopScreenShare}
        />
      )}

      {activePermissionPrompt && (
        <Suspense fallback={null}>
          <PermissionPromptModal
            prompt={activePermissionPrompt}
            isDark={isDark}
            language={language}
          />
        </Suspense>
      )}

      {!downloadShelfDismissed && sessionDownloadIds.length > 0 && !isWebView2Runtime && (
        <DownloadShelfBar
          language={language}
          isDark={isDark}
          isAr={isAr}
          sessionDownloadIds={sessionDownloadIds}
          downloads={downloads}
          downloadsLabel={t.downloads}
          onTriggerSave={triggerLocalPcDownload}
          onOpenDownloadsPage={() => void handleNavigate('astravex://downloads')}
          onDismiss={() => setDownloadShelfDismissed(true)}
        />
      )}

      {isPcDropActive && <GlobalDropOverlay language={language} isDark={isDark} />}

      <DownloadFlyOverlay isDark={isDark} />

      {/* Global Command Palette (Ctrl+K) */}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            isDark={isDark}
            language={language}
            tabs={tabs}
            activeTabId={activeTabId}
            bookmarks={bookmarks}
            history={history}
            activeWorkspace={activeWorkspace}
            vpnEnabled={vpnEnabled}
            shieldEnabled={shieldEnabled}
            splitViewEnabled={Boolean(splitTab)}
            canOpenReader={activeTab.mode === 'web'}
            onSelectTab={handleSelectTab}
            onNewTab={handleNewTab}
            onSwitchWorkspace={handleSwitchWorkspace}
            onNavigate={(u, explicitTitle, favicon) => void handleNavigate(u, explicitTitle, favicon)}
            onSearch={(q) => executeSearch(q)}
            onToggleTheme={handleToggleTheme}
            onToggleVpn={handleToggleVpn}
            onToggleShield={handleToggleShieldBtn}
            onToggleSplitView={handleToggleSplitView}
            onOpenAssistant={() => setAssistantOpen(true)}
            onOpenReaderMode={() => setReaderModeOpen(true)}
            onOpenPowerTools={(tab) => handleOpenPowerTools(tab)}
            onSleepIdleTabs={handleSleepIdleTabs}
            onCaptureScreenshot={handleCaptureScreenshotClick}
          />
        </Suspense>
      )}

      {/* Distraction-Free Reader Mode Modal */}
      {readerModeOpen && (
        <Suspense fallback={null}>
          <ReaderModeModal
            isOpen={readerModeOpen}
            onClose={() => setReaderModeOpen(false)}
            url={activeTab.url}
            title={activeTab.title}
            webData={activeTab.webData}
            isDark={isDark}
            language={language}
            onSummarizeWithAi={(articleText) => {
              setReaderModeOpen(false);
              setAssistantOpen(true);
              void handleSendAssistantMessage(
                isAr
                  ? 'لخّص لي هذا المقال في نقاط بسيطة وواضحة.'
                  : 'Summarize this article into clear, concise bullet points.',
                false,
                articleText
              );
            }}
          />
        </Suspense>
      )}

      {/* Interactive On-Screen AI Circle Spotlight Guide */}
      {activeGuide && activeGuide.steps.length > 0 && (
        <Suspense fallback={null}>
          <SpotlightGuideOverlay
            steps={activeGuide.steps}
            currentIndex={activeGuide.index}
            isDark={isDark}
            language={language}
            hasFallbackActions={Boolean(activeGuide.fallbackActions && activeGuide.fallbackActions.length > 0)}
            onAdvance={() => {
              setActiveGuide((prev) => {
                if (!prev) return null;
                if (prev.index >= prev.steps.length - 1) {
                  showToast(
                    isAr
                      ? 'أحسنت! أتممت جميع الخطوات وتعلمتها بنجاح 🎉'
                      : 'Great job! All steps completed 🎉'
                  );
                  return null;
                }
                return { ...prev, index: prev.index + 1 };
              });
            }}
            onPrev={() => {
              setActiveGuide((prev) => {
                if (!prev || prev.index <= 0) return prev;
                return { ...prev, index: prev.index - 1 };
              });
            }}
            onClose={() => setActiveGuide(null)}
            onAutoExecute={() => {
              const fb = activeGuide.fallbackActions || [];
              setActiveGuide(null);
              if (fb.length > 0) {
                void executeAssistantActions(fb);
              }
            }}
          />
        </Suspense>
      )}

      {/* Real-Time WebCore Engine Performance Dashboard Widget */}
      {perfMonitorOpen && !isWebView2Runtime && (
        <Suspense fallback={null}>
          <WebCorePerformanceWidget
            variant="floating"
            isOpen={perfMonitorOpen}
            onClose={() => setPerfMonitorOpen(false)}
            isDark={isDark}
            language={language}
            activeTabTitle={activeTab.title}
            activeTabUrl={activeTab.url}
            isWebTab={activeTab.mode === 'web'}
            telemetry={webCoreTelemetry}
            hardwareInfo={hardwareInfo}
            engineConfig={engineConfig}
            smartPerformance={smartPerformance}
            onToggleSmartPerformance={handleToggleSmartPerformance}
            onTrimMemory={() => {
              if (activeTab.mode === 'web') {
                void webViewRef.current?.trimMemory();
              }
              showToast(
                isAr
                  ? 'تم تفريغ الذاكرة غير المستخدمة وتحسين الأداء ✓'
                  : 'Trimmed unused memory and optimized performance ✓'
              );
            }}
            onOpenFlags={() => {
              setPerfMonitorOpen(false);
              handleOpenFlags();
            }}
          />
        </Suspense>
      )}

      {/* Minimized / Closed Window Restore Dock (Web Preview Mode) */}
      {winOverlay !== 'none' && (
        <div
          dir={getLanguageDir(language)}
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#060913]/92"
        >
          <div className="vortex-glass-popover ax-toast-enter flex flex-col items-center gap-4 px-8 py-6 rounded-3xl border border-sky-400/35 text-center shadow-2xl">
            <img
              src="/assets/aistudio/20261204_150710_ba76f0ce.jpg"
              alt="Astravex"
              className="w-12 h-12 rounded-2xl object-cover shadow-lg"
            />
            <div>
              <h3 className="text-base font-extrabold text-white">
                {winOverlay === 'minimized'
                  ? isAr ? 'تم تصغير Astravex' : 'Astravex Minimized'
                  : isAr ? 'تم إغلاق النافذة' : 'Window Closed'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isAr ? 'تبويباتك محفوظة وجاهزة للاستعادة فوراً' : 'Your tabs are preserved and ready to restore'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestoreWindow}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-xs font-extrabold shadow-lg hover:brightness-110 transition-all cursor-pointer"
            >
              {isAr ? 'إعادة فتح Astravex' : 'Reopen Astravex'}
            </button>
          </div>
        </div>
      )}

      {/* Animated Toast Notification with Spring Enter, Slide Exit & Countdown Bar */}
      {toast && (!isWebView2Runtime || !isFullscreen) && (
        <button
          key={toastSeq}
          type="button"
          onClick={dismissToast}
          title={isAr ? 'اضغط لإغلاق الإشعار' : 'Click to dismiss'}
          className={`vortex-glass-popover ${toastClosing ? 'ax-toast-exit' : 'ax-toast-enter'} fixed ${
            isWebView2Runtime
              ? 'top-2 left-1/2 -translate-x-1/2'
              : `${isFullscreen ? 'bottom-[max(1rem,env(safe-area-inset-bottom))]' : 'bottom-[max(2.25rem,calc(env(safe-area-inset-bottom)+0.75rem))]'} left-4`
          } z-[245] max-w-[calc(100vw-2rem)] overflow-hidden px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl flex items-center gap-2 cursor-pointer text-start ${
            isDark
              ? 'border-indigo-400/45 text-slate-100 shadow-[0_12px_32px_-8px_rgba(99,102,241,0.45)]'
              : 'border-indigo-400/60 text-slate-900 shadow-[0_12px_28px_-8px_rgba(79,70,229,0.22)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>{toast}</span>
          <span
            aria-hidden="true"
            className="ax-toast-progress absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400"
          />
        </button>
      )}
      {!isWebView2Runtime && <OfflineIndicator isOnline={effectiveIsOnline} language={language} />}
      <ClickRippleOverlay
        isDark={isDark}
        disabled={
          flags.gameMode ||
          lowPowerMotion ||
          studioConfig.fxIntensity === 'off' ||
          (!studioConfig.clickRipples && !studioConfig.cursorSpotlight)
        }
        clickRipples={studioConfig.clickRipples}
        cursorSpotlight={studioConfig.cursorSpotlight}
      />
    </div>
  );
}
