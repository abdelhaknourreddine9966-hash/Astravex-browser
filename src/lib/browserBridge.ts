import type { AstravexEngineConfig, AstravexHostEngineChoice, ShieldProtectionSettings, VortexFlags, VortexMemorySaverMode } from '../types';

export type NativeBridgeRuntime = 'webview2' | 'electron' | 'web-preview';

export interface BrowserBridgeInfo {
  runtime: NativeBridgeRuntime;
  engineMode: 'native-webview2' | 'native-electron' | 'preview-iframe';
  htmlRenderer: 'WebView2' | 'Electron' | 'Chromium-Engine' | 'Proxy-Preview';
  htmlParserRole: 'analysis-only';
  preferredHostEngine: AstravexHostEngineChoice | null;
  isNativeHost: boolean;
  supportsNativeUserAgent: boolean;
  supportsNativeAdBlock: boolean;
  webview2PackageId: string;
  webview2PackageVersion: string;
  userAgent: string;
  adBlockEnabled: boolean;
}

export interface BrowserBridgeEventPayload {
  type:
    | 'url-changed'
    | 'title-changed'
    | 'favicon-changed'
    | 'history-state'
    | 'audio-state'
    | 'ad-blocked'
    | 'ua-updated'
    | 'download-started'
    | 'download-progress'
    | 'download-completed'
    | 'overlay-snapshot'
    | 'window-state'
    | 'context-menu'
    | 'open-new-tab'
    | 'native-popup-closed'
    | 'popup-dispatch'
    | 'game-stats';
  tabId?: string;
  url?: string;
  title?: string;
  favicon?: string;
  dataUrl?: string;
  isLoading?: boolean;
  isSuccess?: boolean;
  errorStatus?: string | null;
  hasAudio?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  maximized?: boolean;
  userAgent?: string;
  host?: string;
  x?: number;
  y?: number;
  linkUrl?: string;
  imageUrl?: string;
  selectedText?: string;
  downloadId?: string;
  filename?: string;
  filePath?: string;
  bytesReceived?: number;
  totalBytes?: number;
  canResume?: boolean;
  state?: 'in_progress' | 'paused' | 'complete' | 'interrupted';
  kind?: string;
  command?: string;
  args?: unknown[];
  fps?: number;
  frameMs?: number;
  scalePct?: number;
  ctxLost?: number;
  serviceId?: string;
  nativeBoost?: boolean;
  offloaded?: number;
  bytesSavedKb?: number;
  serverOffload?: boolean;
  pausedMedia?: number;
}

export interface NativePopoverRequest {
  kind:
    | 'shield'
    | 'downloads'
    | 'menu'
    | 'plugins'
    | 'vpn'
    | 'siteInfo'
    | 'tabSearch'
    | 'backHistory'
    | 'omnibox'
    | 'consumption'
    | 'contextMenu';
  x: number;
  y: number;
  width: number;
  height: number;
  noActivate?: boolean;
  anchorBottom?: boolean;
  state: unknown;
}

export interface BrowserBridgeHandlers {
  navigate?: (url: string, tabId?: string) => void;
  goBack?: (tabId?: string) => void;
  goForward?: (tabId?: string) => void;
  reload?: (hardReset?: boolean, tabId?: string) => void;
  setUserAgent?: (ua: string) => void;
  setAdBlockEnabled?: (enabled: boolean) => void;
  setShieldSettings?: (settings: ShieldProtectionSettings) => void;
  hideContent?: (tabId?: string) => void;
  setBounds?: (bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
    dpr?: number;
    tabId?: string;
    asSplit?: boolean;
  }) => void;
  selectTab?: (tabId: string, asSplit?: boolean) => void;
  closeTab?: (tabId: string) => void;
  setMuted?: (muted: boolean, tabId?: string) => void;
  setZoom?: (zoomPercent: number, tabId?: string) => void;
  openDevTools?: (tabId?: string) => void;
  setOverlayHidden?: (hidden: boolean) => void;
  setOverlayCutouts?: (rects: Array<{ x: number; y: number; width: number; height: number }>, dpr?: number) => void;
  getState?: () => { userAgent: string; adBlockEnabled: boolean };
}

export interface BrowserBridgeAPI {
  navigate: (url: string, tabId?: string, force?: boolean) => void;
  setUserAgent: (ua: string) => void;
  goBack: (tabId?: string) => void;
  goForward: (tabId?: string) => void;
  reload: (hardReset?: boolean, tabId?: string) => void;
  setAdBlockEnabled: (enabled: boolean) => void;
  setShieldSettings: (settings: ShieldProtectionSettings) => void;
  hideContent: (tabId?: string) => void;
  setBounds: (
    x: number,
    y: number,
    width: number,
    height: number,
    tabId?: string,
    asSplit?: boolean
  ) => void;
  selectTab: (tabId: string, asSplit?: boolean) => void;
  closeTab: (tabId: string) => void;
  setMuted: (muted: boolean, tabId?: string) => void;
  setZoom: (zoomPercent: number, tabId?: string) => void;
  setPreferredColorScheme: (scheme: 'dark' | 'light') => void;
  openDevTools: (tabId?: string) => void;
  setOverlayHidden: (hidden: boolean) => void;
  setOverlayCutouts: (rects: Array<{ x: number; y: number; width: number; height: number }>, dpr?: number) => void;
  showNativePopover: (req: NativePopoverRequest) => void;
  hideNativePopover: () => void;
  openDownloadsFolder: () => void;
  openDownloadFile: (downloadId: string) => void;
  showDownloadInFolder: (downloadId: string) => void;
  pauseNativeDownload: (downloadId: string) => void;
  resumeNativeDownload: (downloadId: string) => void;
  cancelNativeDownload: (downloadId: string) => void;
  openDefaultAppsSettings: () => void;
  syncGameModeConfig: (config: {
    enabled: boolean;
    serviceId?: string;
    resolution?: string;
    targetFps?: number;
    keepBehind?: boolean;
  }) => void;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  startWindowDrag: () => void;
  getInfo: () => BrowserBridgeInfo;
  onStateChange: (listener: (event: BrowserBridgeEventPayload) => void) => () => void;
}

interface ElectronBridgeHost {
  navigate?: (url: string) => void;
  goBack?: () => void;
  goForward?: () => void;
  reload?: (hardReset?: boolean) => void;
  setUserAgent?: (ua: string) => void;
  setAdBlockEnabled?: (enabled: boolean) => void;
  onEvent?: (cb: (event: BrowserBridgeEventPayload) => void) => () => void;
}

interface WebView2Host {
  postMessage: (message: unknown) => void;
  addEventListener: (type: 'message', listener: (ev: MessageEvent) => void) => void;
  removeEventListener: (type: 'message', listener: (ev: MessageEvent) => void) => void;
}

declare global {
  interface Window {
    BrowserBridge?: BrowserBridgeAPI;
    AstravexElectron?: ElectronBridgeHost;
    chrome?: {
      webview?: WebView2Host;
      [key: string]: unknown;
    };
  }
}

export const WEBVIEW2_PACKAGE_META = {
  id: 'Microsoft.Web.WebView2',
  version: '1.0.4402.50',
  authors: 'Microsoft',
  engine: 'Astravex Standalone Engine',
  nuspecUrl: '/assets/aistudio/Microsoft.Web.WebView2_424434d8.nuspec',
  licenseUrl: '/assets/aistudio/LICENSE_0af8f1b8.txt',
  noticeUrl: '/assets/aistudio/NOTICE_10642378.txt',
  downloadZipUrl: '/api/webview2-desktop-package',
  electronZipUrl: '/api/electron-desktop-package',
  webview2RuntimeInstallerUrl: 'https://go.microsoft.com/fwlink/p/?LinkId=2124703',
  webview2StandaloneX64Url: 'https://go.microsoft.com/fwlink/p/?LinkId=2124701',
} as const;

export const HOST_ENGINE_PREF_STORAGE_KEY = 'astravex_first_run_engine_v1';

export function getPreferredHostEngine(): AstravexHostEngineChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(HOST_ENGINE_PREF_STORAGE_KEY);
    if (raw === 'webview2' || raw === 'chromium') return raw;
  } catch {}
  return null;
}

export function setPreferredHostEngine(choice: AstravexHostEngineChoice): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HOST_ENGINE_PREF_STORAGE_KEY, choice);
  } catch {}
}

export function detectNativeBridgeRuntime(): NativeBridgeRuntime {
  if (typeof window === 'undefined') return 'web-preview';
  if (window.chrome?.webview && typeof window.chrome.webview.postMessage === 'function') {
    return 'webview2';
  }
  if (window.AstravexElectron && typeof window.AstravexElectron.navigate === 'function') {
    return 'electron';
  }
  return 'web-preview';
}

function parseWebView2Message(data: unknown): BrowserBridgeEventPayload | null {
  try {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    const t = String(obj.type || obj.action || '');
    if (
      t === 'url-changed' ||
      t === 'title-changed' ||
      t === 'favicon-changed' ||
      t === 'history-state' ||
      t === 'audio-state' ||
      t === 'ad-blocked' ||
      t === 'ua-updated' ||
      t === 'download-started' ||
      t === 'download-progress' ||
      t === 'download-completed' ||
      t === 'overlay-snapshot' ||
      t === 'window-state' ||
      t === 'context-menu' ||
      t === 'open-new-tab' ||
      t === 'native-popup-closed' ||
      t === 'popup-dispatch' ||
      t === 'game-stats'
    ) {
      return {
        type: t,
        tabId: typeof obj.tabId === 'string' ? obj.tabId : undefined,
        url: typeof obj.url === 'string' ? obj.url : undefined,
        title: typeof obj.title === 'string' ? obj.title : undefined,
        favicon: typeof obj.favicon === 'string' ? obj.favicon : undefined,
        dataUrl: typeof obj.dataUrl === 'string' ? obj.dataUrl : undefined,
        isLoading: typeof obj.isLoading === 'boolean' ? obj.isLoading : undefined,
        isSuccess: typeof obj.isSuccess === 'boolean' ? obj.isSuccess : undefined,
        errorStatus:
          typeof obj.errorStatus === 'string' || obj.errorStatus === null
            ? (obj.errorStatus as string | null)
            : undefined,
        hasAudio: typeof obj.hasAudio === 'boolean' ? obj.hasAudio : undefined,
        canGoBack: typeof obj.canGoBack === 'boolean' ? obj.canGoBack : undefined,
        canGoForward: typeof obj.canGoForward === 'boolean' ? obj.canGoForward : undefined,
        maximized: typeof obj.maximized === 'boolean' ? obj.maximized : undefined,
        userAgent:
          typeof obj.userAgent === 'string'
            ? obj.userAgent
            : typeof obj.ua === 'string'
            ? obj.ua
            : undefined,
        host: typeof obj.host === 'string' ? obj.host : undefined,
        x: typeof obj.x === 'number' ? obj.x : undefined,
        y: typeof obj.y === 'number' ? obj.y : undefined,
        linkUrl: typeof obj.linkUrl === 'string' ? obj.linkUrl : undefined,
        imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl : undefined,
        selectedText: typeof obj.selectedText === 'string' ? obj.selectedText : undefined,
        downloadId: typeof obj.downloadId === 'string' ? obj.downloadId : undefined,
        filename: typeof obj.filename === 'string' ? obj.filename : undefined,
        filePath: typeof obj.filePath === 'string' ? obj.filePath : undefined,
        bytesReceived: typeof obj.bytesReceived === 'number' ? obj.bytesReceived : undefined,
        totalBytes: typeof obj.totalBytes === 'number' ? obj.totalBytes : undefined,
        canResume: typeof obj.canResume === 'boolean' ? obj.canResume : undefined,
        state:
          obj.state === 'in_progress' ||
          obj.state === 'paused' ||
          obj.state === 'complete' ||
          obj.state === 'interrupted'
            ? obj.state
            : undefined,
        kind: typeof obj.kind === 'string' ? obj.kind : undefined,
        command: typeof obj.command === 'string' ? obj.command : undefined,
        args: Array.isArray(obj.args) ? obj.args : undefined,
        fps: typeof obj.fps === 'number' ? obj.fps : undefined,
        frameMs: typeof obj.frameMs === 'number' ? obj.frameMs : undefined,
        scalePct: typeof obj.scalePct === 'number' ? obj.scalePct : undefined,
        ctxLost: typeof obj.ctxLost === 'number' ? obj.ctxLost : undefined,
        serviceId: typeof obj.serviceId === 'string' ? obj.serviceId : undefined,
        nativeBoost: typeof obj.nativeBoost === 'boolean' ? obj.nativeBoost : undefined,
        offloaded: typeof obj.offloaded === 'number' ? obj.offloaded : undefined,
        bytesSavedKb: typeof obj.bytesSavedKb === 'number' ? obj.bytesSavedKb : undefined,
        serverOffload: typeof obj.serverOffload === 'boolean' ? obj.serverOffload : undefined,
        pausedMedia: typeof obj.pausedMedia === 'number' ? obj.pausedMedia : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function installBrowserBridge(handlersRef: { current: BrowserBridgeHandlers }): BrowserBridgeAPI {
  const listeners = new Set<(event: BrowserBridgeEventPayload) => void>();

  const emit = (event: BrowserBridgeEventPayload) => {
    listeners.forEach((cb) => {
      try {
        cb(event);
      } catch {
        // Ignore listener errors to avoid breaking bridge dispatch
      }
    });
  };

  let cleanupNativeEvents: (() => void) | null = null;
  if (typeof window !== 'undefined') {
    const cleanups: Array<() => void> = [];

    // Support CustomEvent('vortex-native-event', { detail: ... }) from C# ExecuteScriptAsync
    const onCustomNativeEvent = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      const parsed = parseWebView2Message(detail);
      if (parsed) emit(parsed);
    };
    window.addEventListener('vortex-native-event', onCustomNativeEvent);
    cleanups.push(() => window.removeEventListener('vortex-native-event', onCustomNativeEvent));

    // Support core.PostWebMessageAsJson(...) from C# WebView2
    if (window.chrome?.webview) {
      const wv = window.chrome.webview;
      const onMsg = (ev: MessageEvent) => {
        const parsed = parseWebView2Message(ev.data);
        if (parsed) emit(parsed);
      };
      wv.addEventListener('message', onMsg);
      cleanups.push(() => wv.removeEventListener('message', onMsg));
    } else if (window.AstravexElectron?.onEvent) {
      cleanups.push(window.AstravexElectron.onEvent(emit));
    }

    cleanupNativeEvents = () => {
      cleanups.forEach((fn) => fn());
    };
  }

  // Send a plain object (NOT JSON.stringify) so WebView2 e.WebMessageAsJson is a real JSON object
  const sendWebView2 = (payload: Record<string, unknown>) => {
    if (typeof window !== 'undefined' && window.chrome?.webview?.postMessage) {
      window.chrome.webview.postMessage(payload);
      return true;
    }
    return false;
  };

  const bridge: BrowserBridgeAPI = {
    navigate: (url: string, tabId?: string, force?: boolean) => {
      const cleanUrl = String(url || '').trim();
      if (!cleanUrl) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'navigate', type: 'navigate', url: cleanUrl };
        if (tabId) msg.tabId = tabId;
        if (force) msg.force = true;
        sendWebView2(msg);
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.navigate?.(cleanUrl);
        return;
      }
      handlersRef.current.navigate?.(cleanUrl, tabId);
    },

    // NOTE: Never spoofs navigator.userAgent inside browser JS.
    // On native hosts (WebView2 / Electron), updates engine-level User-Agent & Client Hints cleanly.
    setUserAgent: (ua: string) => {
      const cleanUa = String(ua || '').trim();
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({
          action: 'setUserAgent',
          type: 'setUserAgent',
          ua: cleanUa,
          userAgent: cleanUa,
        });
        emit({ type: 'ua-updated', userAgent: cleanUa });
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.setUserAgent?.(cleanUa);
        emit({ type: 'ua-updated', userAgent: cleanUa });
        return;
      }
      handlersRef.current.setUserAgent?.(cleanUa);
      emit({ type: 'ua-updated', userAgent: cleanUa });
    },

    goBack: (tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'goBack', type: 'goBack' };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.goBack?.();
        return;
      }
      handlersRef.current.goBack?.(tabId);
    },

    goForward: (tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'goForward', type: 'goForward' };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.goForward?.();
        return;
      }
      handlersRef.current.goForward?.(tabId);
    },

    reload: (hardReset = false, tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'reload', type: 'reload', hardReset: Boolean(hardReset) };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.reload?.(Boolean(hardReset));
        return;
      }
      handlersRef.current.reload?.(Boolean(hardReset), tabId);
    },

    setAdBlockEnabled: (enabled: boolean) => {
      const flag = Boolean(enabled);
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'setAdBlockEnabled', type: 'setAdBlockEnabled', enabled: flag });
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.setAdBlockEnabled?.(flag);
        return;
      }
      handlersRef.current.setAdBlockEnabled?.(flag);
    },

    setShieldSettings: (settings: ShieldProtectionSettings) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({
          action: 'setShieldSettings',
          type: 'setShieldSettings',
          enabled: Boolean(settings.enabled),
          blockAds: Boolean(settings.blockAds),
          blockPopups: Boolean(settings.blockPopups),
          blockTrackers: Boolean(settings.blockTrackers),
          cosmeticFilter: Boolean(settings.cosmeticFilter),
          level: settings.level === 'standard' ? 'standard' : 'strict',
          allowlist: Array.isArray(settings.allowlist) ? settings.allowlist.slice(0, 64) : [],
        });
        return;
      }
      if (runtime === 'electron') {
        window.AstravexElectron?.setAdBlockEnabled?.(Boolean(settings.enabled && settings.blockAds));
        return;
      }
      handlersRef.current.setShieldSettings?.(settings);
    },

    setPreferredColorScheme: (scheme: 'dark' | 'light') => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({
          action: 'setPreferredColorScheme',
          type: 'setPreferredColorScheme',
          scheme: scheme === 'light' ? 'light' : 'dark',
        });
      }
    },

    hideContent: (tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'hideWeb', type: 'hideContent' };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      handlersRef.current.hideContent?.(tabId);
    },

    setBounds: (x: number, y: number, width: number, height: number, tabId?: string, asSplit = false) => {
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const bounds = {
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        width: Math.max(0, Math.round(width)),
        height: Math.max(0, Math.round(height)),
        dpr,
        asSplit: Boolean(asSplit),
      };
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'setBounds', type: 'setBounds', ...bounds };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      handlersRef.current.setBounds?.(tabId ? { ...bounds, tabId } : bounds);
    },

    selectTab: (tabId: string, asSplit = false) => {
      const cleanId = String(tabId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'selectTab', type: 'selectTab', tabId: cleanId, asSplit: Boolean(asSplit) });
        return;
      }
      handlersRef.current.selectTab?.(cleanId, Boolean(asSplit));
    },

    closeTab: (tabId: string) => {
      const cleanId = String(tabId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'closeTab', type: 'closeTab', tabId: cleanId });
        return;
      }
      handlersRef.current.closeTab?.(cleanId);
    },

    setMuted: (muted: boolean, tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'setMuted', type: 'setMuted', muted: Boolean(muted) };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      handlersRef.current.setMuted?.(Boolean(muted), tabId);
    },

    setZoom: (zoomPercent: number, tabId?: string) => {
      const cleanZoom = Math.min(300, Math.max(25, Math.round(Number(zoomPercent) || 100)));
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'setZoom', type: 'setZoom', zoomPercent: cleanZoom };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      handlersRef.current.setZoom?.(cleanZoom, tabId);
    },

    openDevTools: (tabId?: string) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const msg: Record<string, unknown> = { action: 'openDevTools', type: 'openDevTools' };
        if (tabId) msg.tabId = tabId;
        sendWebView2(msg);
        return;
      }
      handlersRef.current.openDevTools?.(tabId);
    },

    setOverlayHidden: (hidden: boolean) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'setOverlayHidden', type: 'setOverlayHidden', hidden: Boolean(hidden) });
        return;
      }
      handlersRef.current.setOverlayHidden?.(Boolean(hidden));
    },

    setOverlayCutouts: (
      _rects: Array<{ x: number; y: number; width: number; height: number }>,
      _dpr?: number
    ) => {
      // Deprecated no-op: menus render in native PopupOverlayForm instead of WebView2 Region cutouts
    },

    showNativePopover: (req: NativePopoverRequest) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        sendWebView2({
          action: 'showNativePopover',
          type: 'showNativePopover',
          kind: req.kind,
          x: Math.round(Number(req.x) || 0),
          y: Math.round(Number(req.y) || 0),
          width: Math.max(140, Math.round(Number(req.width) || 320)),
          height: Math.max(60, Math.round(Number(req.height) || 360)),
          noActivate: Boolean(req.noActivate),
          anchorBottom: Boolean(req.anchorBottom),
          dpr,
          state: req.state,
        });
      }
    },

    hideNativePopover: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'hideNativePopover', type: 'hideNativePopover' });
      }
    },

    openDownloadsFolder: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'openDownloadsFolder', type: 'openDownloadsFolder' });
      }
    },

    openDownloadFile: (downloadId: string) => {
      const cleanId = String(downloadId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'openDownloadFile', type: 'openDownloadFile', downloadId: cleanId });
      }
    },

    showDownloadInFolder: (downloadId: string) => {
      const cleanId = String(downloadId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'showDownloadInFolder', type: 'showDownloadInFolder', downloadId: cleanId });
      }
    },

    pauseNativeDownload: (downloadId: string) => {
      const cleanId = String(downloadId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'pauseDownload', type: 'pauseDownload', downloadId: cleanId });
      }
    },

    resumeNativeDownload: (downloadId: string) => {
      const cleanId = String(downloadId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'resumeDownload', type: 'resumeDownload', downloadId: cleanId });
      }
    },

    cancelNativeDownload: (downloadId: string) => {
      const cleanId = String(downloadId || '').trim();
      if (!cleanId) return;
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'cancelDownload', type: 'cancelDownload', downloadId: cleanId });
      }
    },

    openDefaultAppsSettings: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'openDefaultAppsSettings', type: 'openDefaultAppsSettings' });
      }
    },

    syncGameModeConfig: (config) => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({
          action: 'setGameMode',
          type: 'setGameMode',
          enabled: Boolean(config.enabled),
          serviceId: String(config.serviceId || 'custom-webgl'),
          resolution: String(config.resolution || '720p'),
          targetFps: Number(config.targetFps || 60),
          keepBehind: config.keepBehind !== false,
        });
      }
    },

    minimizeWindow: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'windowMinimize', type: 'windowMinimize' });
        return;
      }
      if (runtime === 'electron') {
        (window.AstravexElectron as any)?.minimize?.();
      }
    },

    maximizeWindow: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'windowMaximize', type: 'windowMaximize' });
        return;
      }
      if (runtime === 'electron') {
        (window.AstravexElectron as any)?.maximize?.();
      }
    },

    closeWindow: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'windowClose', type: 'windowClose' });
        return;
      }
      if (runtime === 'electron') {
        (window.AstravexElectron as any)?.close?.();
        return;
      }
      try {
        window.close();
      } catch {}
    },

    startWindowDrag: () => {
      const runtime = detectNativeBridgeRuntime();
      if (runtime === 'webview2') {
        sendWebView2({ action: 'windowDrag', type: 'windowDrag' });
      }
    },

    getInfo: (): BrowserBridgeInfo => {
      const runtime = detectNativeBridgeRuntime();
      const preferred = getPreferredHostEngine();
      const state = handlersRef.current.getState?.() || {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        adBlockEnabled: true,
      };
      return {
        runtime,
        engineMode:
          runtime === 'webview2'
            ? 'native-webview2'
            : runtime === 'electron'
            ? 'native-electron'
            : 'preview-iframe',
        htmlRenderer:
          runtime === 'webview2'
            ? 'WebView2'
            : runtime === 'electron'
            ? 'Electron'
            : preferred === 'chromium'
            ? 'Chromium-Engine'
            : 'Proxy-Preview',
        htmlParserRole: 'analysis-only',
        preferredHostEngine: preferred,
        isNativeHost: runtime !== 'web-preview',
        supportsNativeUserAgent: runtime !== 'web-preview',
        supportsNativeAdBlock: runtime !== 'web-preview',
        webview2PackageId: WEBVIEW2_PACKAGE_META.id,
        webview2PackageVersion: WEBVIEW2_PACKAGE_META.version,
        userAgent: state.userAgent,
        adBlockEnabled: state.adBlockEnabled,
      };
    },

    onStateChange: (listener: (event: BrowserBridgeEventPayload) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && cleanupNativeEvents) {
          cleanupNativeEvents();
          cleanupNativeEvents = null;
        }
      };
    },
  };

  if (typeof window !== 'undefined') {
    window.BrowserBridge = bridge;
  }
  return bridge;
}

const COMPILED_FLAGS_STORAGE_KEY = 'astravex_compiled_chromium_flags_v1';

/**
 * Translates VortexFlags + AstravexEngineConfig into lean Chromium/WebView2 launch flags.
 * Prioritizes low RAM/CPU usage and smooth site loading (background tabs throttle normally,
 * capped disk cache & renderer process limit).
 */
export function buildChromiumArgs(
  flags: Partial<VortexFlags>,
  engineConfig?: Partial<AstravexEngineConfig>,
  options?: { memorySaverMode?: VortexMemorySaverMode; ramGb?: number }
): string {
  const ramGb =
    options?.ramGb ||
    (typeof navigator !== 'undefined' ? Number((navigator as any).deviceMemory || 0) : 0) ||
    6;
  const aggressiveMemorySaver = options?.memorySaverMode === 'maximum';
  const diskCacheBytes =
    aggressiveMemorySaver || ramGb < 6
      ? 96 * 1024 * 1024
      : ramGb >= 12
      ? 256 * 1024 * 1024
      : 160 * 1024 * 1024;
  // Heavy 3D WebGL sims (GeoFS Cesium, Roadarium, Horizon Flight) need >=512MB JS heap to avoid OOM crashes
  const v8HeapMb = flags.gameMode
    ? ramGb >= 8
      ? 1024
      : 640
    : aggressiveMemorySaver || ramGb < 6
    ? 384
    : ramGb >= 12
    ? 768
    : 512;
  const procLimit = aggressiveMemorySaver || ramGb < 6 ? 4 : 8;

  const args = [
    '--process-per-site',
    `--renderer-process-limit=${procLimit}`,
    `--js-flags=--max-old-space-size=${v8HeapMb}`,
    `--disk-cache-size=${diskCacheBytes}`,
    '--use-angle=d3d11',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-features=msWebOOUI,msPdfOOUI,msEdgeShoppingUI,msEdgeCollections,msEdgeSidebarV2,msEdgeDiscover,msEdgeTranslate,msEdgeReadAloud,msEdgeWallet,msEdgeRewards,WebGPUService',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
  ];

  // 1. GPU Tile Compositor
  if (flags.gpuTileCompositor === false || engineConfig?.gpuCompositor === false) {
    args.push('--disable-gpu-rasterization');
  } else {
    args.push('--enable-gpu-rasterization');
  }

  // 2. Kinetic Smooth Scrolling
  if (engineConfig?.kineticScroll === false) {
    args.push('--disable-smooth-scrolling');
  }

  return args.join(' ');
}

export function syncFlagsToNativeEngine(
  flags: Partial<VortexFlags>,
  engineConfig?: Partial<AstravexEngineConfig>,
  options?: { memorySaverMode?: VortexMemorySaverMode; ramGb?: number }
): string {
  const compiledArgs = buildChromiumArgs(flags, engineConfig, options);
  try {
    localStorage.setItem(COMPILED_FLAGS_STORAGE_KEY, compiledArgs);
  } catch {}
  if (typeof window !== 'undefined' && window.chrome?.webview?.postMessage) {
    window.chrome.webview.postMessage({
      action: 'saveFlags',
      type: 'saveFlags',
      flags: compiledArgs,
    });
  }
  return compiledArgs;
}

export function restartNativeApp(): boolean {
  if (typeof window !== 'undefined' && window.chrome?.webview?.postMessage) {
    window.chrome.webview.postMessage({
      action: 'restartApp',
      type: 'restartApp',
    });
    return true;
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
  return false;
}
