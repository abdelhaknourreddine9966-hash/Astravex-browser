export interface SearchSource {
  title: string;
  url: string;
}

export interface GoogleSearchResultItem {
  title: string;
  url: string;
  displayUrl: string;
  siteName: string;
  favicon?: string;
  snippet?: string;
  badge?: string;
  thumbnail?: string;
  date?: string;
  sitelinks?: Array<{ title: string; url: string }>;
}

export interface BingNewsItem {
  title: string;
  url: string;
  snippet: string;
  sourceName: string;
  favicon: string;
  image?: string;
  publishedAt: string;
}

export interface MultiSearchResultItem {
  title: string;
  url: string;
  snippet: string;
  source:
    | 'serper'
    | 'serpapi'
    | 'scrappa'
    | 'tavily'
    | 'bing'
    | 'wikipedia'
    | 'duckduckgo'
    | 'github'
    | 'hackernews'
    | 'openalex';
  meta?: string;
  favicon?: string;
}

export interface MultiSearchData {
  serper?: MultiSearchResultItem[];
  serpapi?: MultiSearchResultItem[];
  scrappa?: MultiSearchResultItem[];
  tavily?: MultiSearchResultItem[];
  bing?: MultiSearchResultItem[];
  wikipedia: MultiSearchResultItem[];
  duckduckgo: MultiSearchResultItem[];
  github: MultiSearchResultItem[];
  hackernews: MultiSearchResultItem[];
  openalex: MultiSearchResultItem[];
}

export interface WebPageData {
  url: string;
  finalUrl?: string;
  title: string;
  description: string;
  headings: string[];
  paragraphs: string[];
  links: Array<{ text: string; url: string }>;
  images?: Array<{ src: string; alt: string }>;
  favicon?: string;
  trackersDetected: string[];
  blockedCount?: number;
  fetchError?: string;
  canIframe?: boolean;
  iframeHint?: string;
  statusCode?: number;
  responseTimeMs?: number;
  contentType?: string;
  isTextReadable?: boolean;
}

export type WorkspaceId = 'general' | 'work' | 'gaming' | 'study' | 'dev';

export interface WorkspaceDefinition {
  id: WorkspaceId;
  labelAr: string;
  labelEn: string;
  accentHex: string;
}

export const ASTRAVEX_WORKSPACES: WorkspaceDefinition[] = [
  { id: 'general', labelAr: 'عام', labelEn: 'General', accentHex: '#38bdf8' },
  { id: 'work', labelAr: 'عمل', labelEn: 'Work', accentHex: '#818cf8' },
  { id: 'study', labelAr: 'دراسة', labelEn: 'Study', accentHex: '#10b981' },
];

export interface Tab {
  id: string;
  title: string;
  url: string;
  favicon?: string;
  isLoading: boolean;
  loadProgress?: number;
  hasAudio?: boolean;
  isMuted?: boolean;
  isPinned?: boolean;
  isSleeping?: boolean;
  lastActiveAt?: number;
  workspaceId?: WorkspaceId;
  groupName?: string;
  groupColor?: string;
  canGoBack: boolean;
  canGoForward: boolean;
  history: string[];
  historyIndex: number;
  mode:
    | 'home'
    | 'search'
    | 'web'
    | 'ai_labs'
    | 'bookmarks'
    | 'history'
    | 'downloads'
    | 'settings'
    | 'serpapi'
    | 'plugins'
    | 'games'
    | 'cloud_gaming'
    | 'videos'
    | 'messages'
    | 'code'
    | 'flags'
    | 'news'
    | 'astravex_login'
    | 'astravex_cods'
    | 'customize'
    | 'ad';
  searchData?: {
    query: string;
    engine?: string;
    summary: string;
    sources: Array<{ title: string; url: string }>;
    googleResults?: GoogleSearchResultItem[];
    images?: Array<{ url: string; description?: string }>;
    suggestions?: string[];
    searchTimeMs?: number;
    queries: string[];
    multiResults?: MultiSearchData;
  };
  webData?: WebPageData;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  addedAt: string;
  favicon?: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  url: string;
  visitedAt: string;
}

export interface DownloadItem {
  id: string;
  filename: string;
  size: string;
  progress: number;
  status: 'downloading' | 'paused' | 'completed' | 'failed';
  state?: 'in_progress' | 'complete' | 'interrupted';
  canResume?: boolean;
  url: string;
  speedLimitKbps?: number;
  currentSpeedKbps?: number;
  downloadedBytes?: number;
  bytesReceived?: number;
  totalBytes?: number;
  downloadUrl?: string;
  error?: string;
}

export interface CopilotExecutedAction {
  type: string;
  label: string;
  category: 'browser' | 'account' | 'navigation';
  status: 'done' | 'info';
}

export interface GuideStep {
  targetId: string;
  title: string;
  instruction: string;
  hint?: string;
  requireInput?: boolean;
  actionType?: 'click' | 'scroll_down' | 'scroll_up' | 'type' | 'hover';
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: Array<{ title: string; url: string }>;
  executedActions?: CopilotExecutedAction[];
  guideSteps?: GuideStep[];
  fallbackActions?: Array<{ type: string; value: string; secondaryValue?: string; label: string }>;
  suggestions?: string[];
  isError?: boolean;
}

export type VortexThemePreset =
  | 'indigo'
  | 'cyan'
  | 'emerald'
  | 'crimson'
  | 'amber'
  | 'midnight'
  | 'dark'
  | 'oled_black'
  | 'gaming_rgb'
  | 'minimal'
  | 'cyberpunk'
  | 'nature';
export type ScaleMode = 'auto' | 'custom';
export type PermissionKind =
  | 'screen_share'
  | 'microphone'
  | 'camera'
  | 'file_picker'
  | 'geolocation'
  | 'notifications'
  | 'download_confirm'
  | 'delete_confirm'
  | 'external_link';
export type PermissionPolicy = 'ask' | 'allow' | 'deny';
export type VortexPermissionsConfig = Record<PermissionKind, PermissionPolicy>;
export type SitePermissionKey =
  | 'notifications'
  | 'camera'
  | 'microphone'
  | 'geolocation'
  | 'screen_share'
  | 'popups'
  | 'scripts';
export type SitePermissionsMap = Record<string, Partial<Record<SitePermissionKey, PermissionPolicy>>>;
export interface VortexCustomThemeItem {
  id: string;
  name: string;
  description: string;
  preset: VortexThemePreset;
  isDark: boolean;
  wallpaper: string;
  swatchColors: string[];
  source?: string;
}

export type ThemeStoreCategory =
  | 'all'
  | 'firefox'
  | 'anime'
  | 'cyberpunk'
  | 'oled'
  | 'gaming'
  | 'minimal'
  | 'light'
  | 'nature'
  | 'coding'
  | 'community';

export interface ThemePermissions {
  allowWallpaperChange: boolean;
  allowAnimatedWallpaper: boolean;
  allowTransparency: boolean;
  allowBlur: boolean;
  allowCustomAccent: boolean;
  allowReset: boolean;
}

export interface StoreThemeItem {
  id: string;
  name: string;
  category: Exclude<ThemeStoreCategory, 'all'>;
  isDark: boolean;
  bgHex: string;
  surfaceHex: string;
  primaryColor: string;
  accentSecondary: string;
  preset: VortexThemePreset;
  author: string;
  description: string;
  likes: number;
  isCustom?: boolean;
  createdAt?: string;
  wallpaperUrl?: string;
  animatedWallpaper?: boolean;
  transparencyLevel?: number;
  permissions?: ThemePermissions;
  source?: 'amo' | 'xpi' | 'builtin' | 'community';
  xpiUrl?: string;
  amoUrl?: string;
  previewUrl?: string;
  headerImageUrl?: string;
  barBgHex?: string;
  toolbarBgHex?: string;
  tabSelectedBgHex?: string;
  textColor?: string;
  toolbarTextColor?: string;
  omniboxBgHex?: string;
  omniboxTextColor?: string;
  version?: string;
  users?: string;
  rating?: string;
}
export type VortexSplitMode = 'auto' | 'balanced' | 'pc_boost' | 'browser_lite';
export type VortexWebEngine = 'auto' | 'direct' | 'independent' | 'brave';
export type VortexMemorySaverMode = 'off' | 'balanced' | 'maximum';
export type AdaptiveDeviceViewMode = 'auto' | 'pc' | 'mobile';
export type AmbientMusicMood = 'lofi' | 'rain_piano' | 'deep_space' | 'night_focus';
export type AppLanguage =
  | 'ar'
  | 'en'
  | 'fr'
  | 'es'
  | 'de'
  | 'tr'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'pt'
  | 'it'
  | 'hi'
  | 'id'
  | 'ur'
  | 'fa'
  | 'nl'
  | 'pl'
  | 'uk'
  | 'vi'
  | 'th';
export type VortexVpnRegion = 'auto' | 'de' | 'nl' | 'us' | 'jp' | 'uk';
export type VortexVpnTier = 'free' | 'pro';

export interface PlatformProfile {
  platform: 'pc' | 'mobile';
  osName: 'Windows' | 'macOS' | 'Linux' | 'Android' | 'iOS';
  isTouch: boolean;
  recommendDesktopMode: boolean;
  engineSummary: string;
  screenLabel: string;
}

export interface DeviceSpeedProfile {
  tier: 'potato' | 'balanced' | 'turbo';
  labelAr: string;
  labelEn?: string;
  pcClassLabel: string;
  pcClassLabelEn?: string;
  summaryAr: string;
  summaryEn?: string;
  maxVideoQuality: '360p' | '480p' | '720p' | '1080p';
  targetFps: number;
  jpegQuality: number;
  everyNthFrame: number;
  minFrameIntervalMs: number;
  maxWidth: number;
  maxHeight: number;
  dpr: number;
}

export interface VortexFlags {
  webglAcceleration: boolean;
  cloudWebglFallback: boolean;
  gameMode: boolean;
  split5050: boolean;
  bingNewsPass: boolean;
  hardwareAutoLogin: boolean;
  downloadThrottle: boolean;
  lowOverheadUi: boolean;
  desktopH264Turbo: boolean;
  servoParallelLayout: boolean;
  gpuTileCompositor: boolean;
  asyncImageDecoder: boolean;
  memoryDiskCache: boolean;
  processSandbox: boolean;
  liveDownloadPolling: boolean;
  extensionReaderBridge: boolean;
  urlDeepParser: boolean;
}

export const DEFAULT_VORTEX_FLAGS: VortexFlags = {
  webglAcceleration: true,
  cloudWebglFallback: true,
  gameMode: false,
  split5050: true,
  bingNewsPass: true,
  hardwareAutoLogin: true,
  downloadThrottle: true,
  lowOverheadUi: true,
  desktopH264Turbo: true,
  servoParallelLayout: true,
  gpuTileCompositor: true,
  asyncImageDecoder: true,
  memoryDiskCache: true,
  processSandbox: true,
  liveDownloadPolling: true,
  extensionReaderBridge: true,
  urlDeepParser: true,
};

export type SearchEngineProvider = 'astravex' | 'google' | 'duckduckgo' | 'brave' | 'startpage';

export interface SearchEngineOption {
  id: SearchEngineProvider;
  label: string;
  labelAr: string;
  domain: string;
}

export const SEARCH_ENGINE_PROVIDERS: SearchEngineOption[] = [
  { id: 'google', label: 'Google', labelAr: 'Google', domain: 'google.com' },
  { id: 'astravex', label: 'Fast Web Search (Google)', labelAr: 'بحث الويب السريع (Google)', domain: 'astravex://search' },
  { id: 'duckduckgo', label: 'DuckDuckGo', labelAr: 'DuckDuckGo', domain: 'duckduckgo.com' },
  { id: 'brave', label: 'Brave Search', labelAr: 'Brave Search', domain: 'search.brave.com' },
  { id: 'startpage', label: 'Startpage', labelAr: 'Startpage', domain: 'startpage.com' },
];

export function buildSearchEngineUrl(provider: SearchEngineProvider, query: string): string {
  const encoded = encodeURIComponent(query.trim());
  switch (provider) {
    case 'google':
      return `https://www.google.com/search?q=${encoded}`;
    case 'duckduckgo':
      return `https://duckduckgo.com/?q=${encoded}`;
    case 'brave':
      return `https://search.brave.com/search?q=${encoded}`;
    case 'startpage':
      return `https://www.startpage.com/sp/search?query=${encoded}`;
    case 'astravex':
    default:
      return `search:${query.trim()}`;
  }
}

export const ASTRAVEX_WEBCORE_VERSION = '2.0.0';

export const MOZILLA_GECKO_DEFAULT_VERSION = '162.0.2';

export const MOZILLA_GECKO_DESKTOP_UA =
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${MOZILLA_GECKO_DEFAULT_VERSION}) Gecko/20100101 Firefox/${MOZILLA_GECKO_DEFAULT_VERSION}`;

export const MOZILLA_GECKO_MOBILE_UA =
  `Mozilla/5.0 (Android 16; Mobile; rv:${MOZILLA_GECKO_DEFAULT_VERSION}) Gecko/${MOZILLA_GECKO_DEFAULT_VERSION} Firefox/${MOZILLA_GECKO_DEFAULT_VERSION}`;

export const ASTRAVEX_WEBCORE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 AstravexWebCore/2.0.0';

export const ASTRAVEX_CHROMIUM_DEFAULT_VERSION = '146.0.7680.80';

export const ASTRAVEX_STANDARD_COMPAT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';

export type AstravexEngineFamily = 'gecko' | 'webcore' | 'chromium';
export type AstravexHostEngineChoice = 'webview2' | 'chromium';
export type WebCoreScreenProfile = '720p' | '900p' | '1080p' | '1440p' | '4k' | 'native';

export interface AstravexEngineConfig {
  engineFamily?: AstravexEngineFamily;
  pinnedUserAgent: string;
  lockUserAgent: boolean;
  platform: string;
  vendor: string;
  selfLinkAutoBuild: boolean;
  htmlCodeParser: boolean;
  gpuCompositor: boolean;
  kineticScroll: boolean;
  frameIsolation: boolean;
  jsSandbox: boolean;
  trackerShield: boolean;
  dnsOverHttps: boolean;
  webrtcRelayOnly: boolean;
  h264HardwareDecode: boolean;
  directUserNetFirst: boolean;
  screenProfile: WebCoreScreenProfile;
  acceptLanguage: string;
  customPrefs: Record<string, string>;
}

export const MOZILLA_GECKO_PRESET: Partial<AstravexEngineConfig> = {
  engineFamily: 'gecko',
  pinnedUserAgent: MOZILLA_GECKO_DESKTOP_UA,
  lockUserAgent: false,
  platform: 'Win32',
  vendor: '',
  selfLinkAutoBuild: true,
  acceptLanguage: 'ar,en-US;q=0.9,en;q=0.8',
};

export const ASTRAVEX_WEBCORE_PRESET: Partial<AstravexEngineConfig> = {
  engineFamily: 'webcore',
  pinnedUserAgent: ASTRAVEX_WEBCORE_UA,
  lockUserAgent: false,
  platform: 'Win32',
  vendor: 'Astravex WebCore',
  selfLinkAutoBuild: true,
  acceptLanguage: 'ar,en-US;q=0.9,en;q=0.8',
};

export const ASTRAVEX_CHROMIUM_PRESET: Partial<AstravexEngineConfig> = {
  engineFamily: 'chromium',
  pinnedUserAgent: ASTRAVEX_STANDARD_COMPAT_UA,
  lockUserAgent: false,
  platform: 'Win32',
  vendor: 'Google Inc.',
  selfLinkAutoBuild: true,
  acceptLanguage: 'ar,en-US;q=0.9,en;q=0.8',
};

export const DEFAULT_ASTRAVEX_ENGINE_CONFIG: AstravexEngineConfig = {
  engineFamily: 'gecko',
  pinnedUserAgent: '',
  lockUserAgent: false,
  platform: 'Win32',
  vendor: '',
  selfLinkAutoBuild: true,
  htmlCodeParser: true,
  gpuCompositor: true,
  kineticScroll: true,
  frameIsolation: true,
  jsSandbox: true,
  trackerShield: true,
  dnsOverHttps: true,
  webrtcRelayOnly: false,
  h264HardwareDecode: true,
  directUserNetFirst: true,
  screenProfile: 'native',
  acceptLanguage: 'ar,en-US;q=0.9,en;q=0.8',
  customPrefs: {
    'gfx.webrender.all': 'true',
    'network.http.http3.enable': 'true',
    'network.trr.mode': '2',
    'dom.webgpu.enabled': 'true',
    'apz.overscroll.enabled': 'true',
    'fission.autostart': 'true',
    'privacy.trackingprotection.enabled': 'true',
    'browser.tabs.unloadOnLowMemory': 'true',
    'media.hardware-video-decoding.enabled': 'true',
    'toolkit.legacyUserProfileCustomizations.stylesheets': 'true',
  },
};

export interface HardwareDiagnosticInfo {
  hardwareHash: string;
  screenResolution: string;
  colorDepth: number;
  pixelRatio: number;
  cpuCores: number;
  memoryGb: number;
  platform: string;
  timezone: string;
  gpuVendor: string;
  gpuRenderer: string;
  hasWebGL: boolean;
  hasWebGL2: boolean;
  storageType?: 'SSD / NVMe' | 'HDD / قياسي';
  diskLatencyMs?: number;
  storageQuotaMb?: number;
}

export interface SiteInstallSupport {
  url: string;
  installSupported: boolean;
  mode: 'pwa-manifest' | 'desktop-shortcut' | 'none';
  appName: string;
  iconUrl?: string;
  display?: string;
  reason?: string;
}

export interface DevToolsConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'result';
  text: string;
  timestamp: string;
}

export interface DevToolsNetworkEntry {
  id: string;
  url: string;
  method: string;
  type: string;
  status?: number;
  statusText?: string;
  mimeType?: string;
  durationMs?: number;
  failed?: boolean;
  blocked?: boolean;
  timestamp: string;
}

export interface VortexAccountProfile {
  accountId: string;
  email: string;
  displayName: string;
  registeredIp: string;
  networkSubnet?: string;
  backupEmailMasked?: string | null;
  hasBackupEmail?: boolean;
  deviceCount: number;
  networkCount?: number;
  trustScore?: number;
  lastAutosaveAt: string;
}

export interface VaultTrustPromptState {
  status: 'OWNER_RESTORE_PROMPT' | 'ADDITIONAL_VERIFICATION_REQUIRED';
  trustLevel?: 'high' | 'medium';
  deviceMatched: boolean;
  networkMatched: boolean;
  ip?: string;
  subnet?: string;
  message: string;
  restoreChallenge?: string;
  hint?: {
    accountId: string;
    displayName: string;
    maskedEmail: string;
    hasBackupEmail?: boolean;
    lastAutosaveAt?: string;
  };
}

export interface BrowserPlugin {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn?: string;
  version: string;
  author: string;
  category: 'privacy' | 'ai' | 'developer' | 'productivity';
  enabled: boolean;
  installed: boolean;
  pinned: boolean;
  iconName: 'shield' | 'languages' | 'sparkles' | 'moon' | 'code' | 'search';
  url?: string;
  iconUrl?: string;
  source?: 'amo' | 'xpi' | 'chrome' | 'builtin';
  permissions?: string[];
  xpiUrl?: string;
}

export type OmniboxSize = 'compact' | 'comfortable' | 'wide';

export interface WebCorePerformanceTelemetry {
  url: string;
  title: string;
  ts: number;
  source: 'iframe-webcore' | 'app-runtime';
  memory: {
    jsHeapUsedBytes: number;
    jsHeapTotalBytes: number;
    jsHeapLimitBytes: number;
    resourceEntries: number;
  };
  dom: {
    nodes: number;
    scripts: number;
    stylesheets: number;
    images: number;
    domParseMs: number;
    domContentLoadedMs: number;
    mutBatchMs: number;
    mutBatches: number;
    longTaskCount: number;
    maxLongTaskMs: number;
  };
  gpu: {
    compositorEnabled: boolean;
    kineticScrollEnabled: boolean;
    h264Hardware: boolean;
    smartPerf: boolean;
    gpuLayersEstimate: number;
    frozen: boolean;
  };
}

export interface ShieldProtectionSettings {
  enabled: boolean;
  blockAds: boolean;
  blockPopups: boolean;
  blockTrackers: boolean;
  cosmeticFilter: boolean;
  level: 'standard' | 'strict';
  allowlist: string[];
}

export const DEFAULT_SHIELD_SETTINGS: ShieldProtectionSettings = {
  enabled: true,
  blockAds: true,
  blockPopups: true,
  blockTrackers: true,
  cosmeticFilter: true,
  level: 'strict',
  allowlist: [],
};

export type StudioCornerRadius = 'sharp' | 'classic' | 'rounded' | 'ultra';
export type StudioFontFamily = 'jakarta_cairo' | 'tajawal' | 'system' | 'mono' | 'editorial';
export type StudioSidebarPosition = 'start' | 'end' | 'hidden';
export type StudioFxIntensity = 'off' | 'balanced' | 'ultra';
export type StudioStartupMode = 'continue' | 'new_tab' | 'custom_pages';
export type StudioAmbientShapes = 'off' | 'orbs' | 'geometric' | 'hexgrid' | 'waves';
export type StudioSurfaceFinish = 'crystal' | 'frost' | 'obsidian' | 'mesh';
export type StudioTabTransition = 'smooth' | 'snappy' | 'morph';

export interface AstravexStudioConfig {
  brandTitle: string;
  brandSubtitle: string;
  customGreeting: string;
  cornerRadius: StudioCornerRadius;
  fontFamily: StudioFontFamily;
  sidebarPosition: StudioSidebarPosition;
  sidebarCompact: boolean;
  showBottomBar: boolean;
  fxIntensity: StudioFxIntensity;
  clickRipples: boolean;
  uiClickSounds: boolean;
  homeShowBrandLogo: boolean;
  homeShowSearchBar: boolean;
  homeShowVisitedTiles: boolean;
  homeShowPerfCard: boolean;
  homeShowAiCard: boolean;
  homeShowUpdatesCard: boolean;
  homeShowUtilityStrip: boolean;
  // Startup & Launch Settings
  startupMode: StudioStartupMode;
  startupUrls: string[];
  startupRestorePinned: boolean;
  startupAutoFocusOmnibox: boolean;
  confirmCloseMultipleTabs: boolean;
  // Enhanced Visual Effects & Shapes
  ambientShapes: StudioAmbientShapes;
  cursorSpotlight: boolean;
  surfaceFinish: StudioSurfaceFinish;
  tabTransition: StudioTabTransition;
}

export const DEFAULT_ASTRAVEX_STUDIO_CONFIG: AstravexStudioConfig = {
  brandTitle: 'ASTRAVEX',
  brandSubtitle: '',
  customGreeting: '',
  cornerRadius: 'rounded',
  fontFamily: 'jakarta_cairo',
  sidebarPosition: 'start',
  sidebarCompact: false,
  showBottomBar: false,
  fxIntensity: 'ultra',
  clickRipples: true,
  uiClickSounds: false,
  homeShowBrandLogo: true,
  homeShowSearchBar: true,
  homeShowVisitedTiles: true,
  homeShowPerfCard: true,
  homeShowAiCard: true,
  homeShowUpdatesCard: true,
  homeShowUtilityStrip: true,
  startupMode: 'continue',
  startupUrls: ['https://www.google.com'],
  startupRestorePinned: true,
  startupAutoFocusOmnibox: false,
  confirmCloseMultipleTabs: true,
  ambientShapes: 'geometric',
  cursorSpotlight: true,
  surfaceFinish: 'crystal',
  tabTransition: 'smooth',
};

export type CloudServiceId =
  | 'geofs'
  | 'roadarium'
  | 'horizon-flight'
  | 'xbox-cloud'
  | 'gfn'
  | 'luna'
  | 'boosteroid'
  | 'nowgg'
  | 'yandex-games'
  | 'poki'
  | 'itch-html5'
  | 'custom-webgl';

export type GameResolutionPreset = WebCoreScreenProfile;

export interface GameOptimizeRuntimeOptions {
  serviceId: CloudServiceId;
  serviceName: string;
  engine1Family: AstravexEngineFamily;
  engine2Isolated: boolean;
  resolution: GameResolutionPreset;
  targetFps: 30 | 60 | 120;
  keepEverythingBehind: boolean;
  streamMode?: VortexSplitMode;
  webglFallback?: boolean;
}

export interface CloudServiceOptimizeProfile {
  id: CloudServiceId;
  name: string;
  tag: string;
  url: string;
  hostPatterns: string[];
  accentBg: string;
  descAr: string;
  descEn: string;
  // Engine 1: Prepares the website/service and switches website rendering engine
  engine1Family: AstravexEngineFamily;
  engine1LabelAr: string;
  engine1LabelEn: string;
  engine1PrepAr: string;
  engine1PrepEn: string;
  h264HardwareDecode: boolean;
  gpuCompositor: boolean;
  // Engine 2: Isolates the game surface, keeps everything behind you, and locks game settings
  engine2Mode: 'webrtc-video' | 'webgl-canvas' | 'hybrid-iframe';
  defaultResolution: GameResolutionPreset;
  defaultFps: 30 | 60 | 120;
  keepEverythingBehind: boolean;
  webglFallback: boolean;
  streamMode: VortexSplitMode;
  optimizationsAr: string[];
  optimizationsEn: string[];
}

export const GAME_RESOLUTION_SPECS: Record<
  GameResolutionPreset,
  {
    id: GameResolutionPreset;
    label: string;
    width: number;
    height: number;
    dprScale: number;
    descAr: string;
    descEn: string;
  }
> = {
  '720p': {
    id: '720p',
    label: '720p HD',
    width: 1280,
    height: 720,
    dprScale: 0.72,
    descAr: 'أسرع استجابة وأعلى FPS للأجهزة المتوسطة',
    descEn: 'Fastest latency & highest FPS',
  },
  '900p': {
    id: '900p',
    label: '900p HD+',
    width: 1600,
    height: 900,
    dprScale: 0.86,
    descAr: 'توازن مثالي بين الوضوح والسرعة',
    descEn: 'Balanced sharpness & smoothness',
  },
  '1080p': {
    id: '1080p',
    label: '1080p FHD',
    width: 1920,
    height: 1080,
    dprScale: 1.0,
    descAr: 'دقة Full HD قياسية لبث الألعاب السحابية',
    descEn: 'Standard Full HD cloud stream',
  },
  '1440p': {
    id: '1440p',
    label: '1440p QHD',
    width: 2560,
    height: 1440,
    dprScale: 1.25,
    descAr: 'وضوح فائق للشاشات الواسعة',
    descEn: 'Crisp QHD for wide screens',
  },
  '4k': {
    id: '4k',
    label: '4K UHD',
    width: 3840,
    height: 2160,
    dprScale: 1.5,
    descAr: 'أعلى دقة ممكنة مع تسريع GPU',
    descEn: 'Ultra 4K crispness with GPU boost',
  },
  native: {
    id: 'native',
    label: 'Native',
    width: 1920,
    height: 1080,
    dprScale: 1.0,
    descAr: 'مطابقة دقة الشاشة الحالية تلقائياً',
    descEn: 'Match your native display hardware',
  },
};

export const CLOUD_SERVICE_OPTIMIZE_PROFILES: Record<CloudServiceId, CloudServiceOptimizeProfile> = {
  geofs: {
    id: 'geofs',
    name: 'GeoFS Flight Sim',
    tag: 'GPU Safe 3D',
    url: 'https://www.geo-fs.com/geofs.php',
    hostPatterns: ['geo-fs.com', 'geofs.com'],
    accentBg: 'from-cyan-600/35 to-slate-950/85 border-cyan-400/45',
    descAr: 'ضبط مضاد لتوقف الكرت لـ GeoFS ومحاكي Cesium 3D والخرائط الثقيلة',
    descEn: 'Anti-GPU-crash WebGL profile built for GeoFS 3D global terrain & satellite tiles',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (GeoFS GPU Shield)',
    engine1LabelEn: 'Chromium 146 (GeoFS GPU Shield)',
    engine1PrepAr: 'يوقف إعلانات الجانب ويحمي كرت الشاشة بتعطيل AA الثقيل وتحديد دقة Cesium قبل إنشاء الإطار الأول.',
    engine1PrepEn: 'Strips side ads, locks WebGL AA OFF, caps DPR before Cesium boots, and shields against context loss.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '720p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'pc_boost',
    optimizationsAr: [
      'درع حماية الكرت ضد webglcontextlost وتجمد التعريف (TDR)',
      'تقليل ضغط Cesium 3D بضبط DPR آمن وتعطيل Anti-Aliasing الثقيل',
      'رفع حد ذاكرة V8 وتجميد كل التبويبات الخلفية فوراً',
    ],
    optimizationsEn: [
      'WebGL context-lost & Windows GPU TDR crash shield',
      'Caps Cesium 3D pixel density & disables heavy MSAA lag',
      'Raises V8 terrain heap & freezes all background tabs',
    ],
  },
  roadarium: {
    id: 'roadarium',
    name: 'Roadarium / Slow Roads',
    tag: '3D Drive Safe',
    url: 'https://roadarium.com',
    hostPatterns: ['roadarium.com', 'roadrium', 'slowroads.io'],
    accentBg: 'from-amber-600/35 to-slate-950/85 border-amber-400/45',
    descAr: 'محرّك WebGL مستقر لـ Roadarium و Slow Roads بدون تقطيع أو ضغط VRAM',
    descEn: 'Stable WebGL driving profile for Roadarium & Slow Roads without VRAM stutter',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (Roadarium WebGL)',
    engine1LabelEn: 'Chromium 146 (Roadarium WebGL)',
    engine1PrepAr: 'يهيّئ سياق WebGL بوضع high-performance + desynchronized ويمنع تذبذب الفريمات وحرارة الكرت.',
    engine1PrepEn: 'Configures WebGL with desynchronized low-latency buffers and dynamic DPR scaling to stop GPU heat/stutter.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '720p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'pc_boost',
    optimizationsAr: [
      'مُثبّت فريمات ديناميكي يخفض الدقة تلقائياً عند هبوط FPS',
      'منع استهلاك ذاكرة الكرت VRAM وتنظيف الموارد الثقيلة',
      'عزل كامل لنافذة القيادة وإخفاء العناصر الخلفية',
    ],
    optimizationsEn: [
      'Dynamic FPS governor steps resolution cleanly on frame drops',
      'Prevents VRAM spikes & clears stale GPU resource timings',
      'Pure isolated driving viewport with zero shell blur',
    ],
  },
  'horizon-flight': {
    id: 'horizon-flight',
    name: 'Horizon Flight Sim',
    tag: 'Flight GPU Safe',
    url: 'https://horizonflysimulator.com',
    hostPatterns: ['horizonflysimulator.com', 'horizonflight', 'horizon-flight'],
    accentBg: 'from-violet-600/35 to-slate-950/85 border-violet-400/45',
    descAr: 'محسّن خصيصاً لـ Horizon Flight وألعاب الطيران الثقيلة لحماية الكرت من الانهيار',
    descEn: 'Tuned for Horizon Flight & heavy atmospheric 3D sims to stop GPU driver crashes',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (Horizon Flight GPU)',
    engine1LabelEn: 'Chromium 146 (Horizon Flight GPU)',
    engine1PrepAr: 'يحقن حماية الكرت قبل تشغيل مشهد الطيران ثلاثي الأبعاد ويضبط DPR ومنفذ D3D11 المستقر.',
    engine1PrepEn: 'Injects GPU-safe WebGL hooks before 3D flight scene init with stable D3D11 & adaptive pixel ceiling.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '720p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'pc_boost',
    optimizationsAr: [
      'إصلاح توقف الشاشة السوداء عبر تعافي WebGL التلقائي',
      'تعطيل الظلال والمؤثرات الزجاجية المرهقة لكرت الشاشة',
      'تمرير مباشر للكيبورد والماوس وعرض HUD فوري للأداء',
    ],
    optimizationsEn: [
      'Prevents black-screen freezes via instant WebGL context recovery',
      'Strips expensive backdrop blurs & shadow overhead',
      'Direct flight input pass-through + compact live FPS HUD',
    ],
  },
  'xbox-cloud': {
    id: 'xbox-cloud',
    name: 'Xbox Cloud Gaming',
    tag: 'AAA Cloud',
    url: 'https://www.xbox.com/play',
    hostPatterns: ['xbox.com'],
    accentBg: 'from-emerald-600/30 to-slate-950/80 border-emerald-500/35',
    descAr: 'بث ألعاب Xbox الضخمة عبر السحابة بوضع Chromium + WebRTC',
    descEn: 'Stream AAA Xbox games with Chromium + WebRTC tuning',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (توافق Xbox & WebRTC)',
    engine1LabelEn: 'Chromium 146 (Xbox & WebRTC Compat)',
    engine1PrepAr: 'يحوّل محرك الموقع إلى Chromium ويهيّئ تسجيل Microsoft ويد التحكم H.264/WebRTC ويزيل قوائم التسويق.',
    engine1PrepEn: 'Switches site engine to Chromium, prepares Xbox Gamepad/H.264/WebRTC stream, and strips marketing bloat.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webrtc-video',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: false,
    streamMode: 'pc_boost',
    optimizationsAr: ['تفعيل فك تشفير H.264 Hardware للبث', 'عزل فيديو البث وإخفاء القوائم والأشرطة خلفك', 'قفل دقة 1080p · 60 FPS وتقليل تأخير اليد'],
    optimizationsEn: ['Hardware H.264 WebRTC decode', 'Isolate stream video & hide all chrome behind', '1080p · 60 FPS low-latency gamepad path'],
  },
  gfn: {
    id: 'gfn',
    name: 'GeForce NOW',
    tag: 'RTX Cloud',
    url: 'https://play.geforcenow.com',
    hostPatterns: ['geforcenow.com', 'nvidia.com'],
    accentBg: 'from-lime-600/25 to-slate-950/80 border-lime-500/35',
    descAr: 'قوة NVIDIA RTX مع دقة قابلة للتخصيص حتى 1440p/4K',
    descEn: 'NVIDIA RTX streaming tuned up to 1440p / 4K',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (بث NVIDIA WebRTC)',
    engine1LabelEn: 'Chromium 146 (NVIDIA WebRTC)',
    engine1PrepAr: 'يحوّل المحرك الأول إلى Chromium 146 لفتح البث السحابي لـ RTX وتمرير دقة الشاشة المختارة قبل الإطلاق.',
    engine1PrepEn: 'Switches Engine 1 to Chromium 146 for NVIDIA RTX WebRTC and negotiates chosen resolution before launch.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webrtc-video',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: false,
    streamMode: 'pc_boost',
    optimizationsAr: ['بث فيديو معزول بمعدل إطارات ثابت 60/120 FPS', 'إيقاف كل التبويبات والمؤثرات الخلفية فوراً', 'تحسين حدة الشاشة والدقة حسب اختيارك'],
    optimizationsEn: ['Isolated stream at locked 60/120 FPS', 'Freeze background tabs & shell FX immediately', 'Resolution & crispness scaling per choice'],
  },
  luna: {
    id: 'luna',
    name: 'Amazon Luna',
    tag: 'Cloud PC',
    url: 'https://luna.amazon.com',
    hostPatterns: ['luna.amazon'],
    accentBg: 'from-purple-600/30 to-slate-950/80 border-purple-500/35',
    descAr: 'بث سحابي مباشر من المتصفح بزمن استجابة منخفض',
    descEn: 'Direct browser cloud play with low input lag',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (بث Luna)',
    engine1LabelEn: 'Chromium 146 (Luna Stream)',
    engine1PrepAr: 'يجهز جلسة Amazon Luna بمحرك Chromium ويزيل شريط أمازون العلوي والإعلانات قبل التشغيل.',
    engine1PrepEn: 'Prepares Amazon Luna with Chromium engine and strips store headers/banners pre-launch.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webrtc-video',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: false,
    streamMode: 'pc_boost',
    optimizationsAr: ['تسريع فك التشفير + GPU Compositor', 'وضع ملء الشاشة المعزول خلف نافذة البث', 'دعم كامل للوحة المفاتيح ويد التحكم'],
    optimizationsEn: ['GPU compositor + hardware video decode', 'Isolated fullscreen behind the game stream', 'Direct keyboard & controller focus'],
  },
  boosteroid: {
    id: 'boosteroid',
    name: 'Boosteroid',
    tag: '60+ FPS',
    url: 'https://cloud.boosteroid.com',
    hostPatterns: ['boosteroid.com'],
    accentBg: 'from-sky-600/30 to-slate-950/80 border-sky-500/35',
    descAr: 'ألعاب PC عالية الجودة بدون تثبيت بضبط 1080p/60',
    descEn: 'High-FPS cloud PC games tuned for 1080p/60',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (Boosteroid High-FPS)',
    engine1LabelEn: 'Chromium 146 (Boosteroid High-FPS)',
    engine1PrepAr: 'يبني محرك Chromium متوافقاً مع مشغل Boosteroid ويهيئ ممر الصوت والفيديو المباشر.',
    engine1PrepEn: 'Builds Chromium-compatible engine for Boosteroid player with direct A/V stream path.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webrtc-video',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: false,
    streamMode: 'pc_boost',
    optimizationsAr: ['تمرير الماوس ولوحة المفاتيح مباشرة للبث', 'حجز الذاكرة ومنع تقطيع الإطارات', 'إخفاء كل شيء خلف شاشة اللعبة'],
    optimizationsEn: ['Direct mouse/keyboard lock pass-through', 'Frame pacing & memory reservation', 'Keep everything isolated behind stream'],
  },
  nowgg: {
    id: 'nowgg',
    name: 'Now.gg',
    tag: 'Android Cloud',
    url: 'https://now.gg',
    hostPatterns: ['now.gg'],
    accentBg: 'from-rose-600/30 to-slate-950/80 border-rose-500/35',
    descAr: 'ألعاب أندرويد سحابية بدون إعلانات جانبية أو تأخير',
    descEn: 'Instant mobile cloud games without sidebar bloat',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 (Android Cloud)',
    engine1LabelEn: 'Chromium 146 (Android Cloud)',
    engine1PrepAr: 'ينظف إعلانات صفحة Now.gg والقوائم المحيطة في المحرك الأول قبل فتح مشغل البث.',
    engine1PrepEn: 'Strips Now.gg ad overlays & surrounding wrappers in Engine 1 before stream starts.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'hybrid-iframe',
    defaultResolution: '900p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'balanced',
    optimizationsAr: ['إزالة أشرطة الإعلانات والدردشة الجانبية', 'دقة 900p/720p متوازنة لسلاسة عالية', 'عزل نافذة اللعب بملء الشاشة'],
    optimizationsEn: ['Remove sidebars & ad overlays', 'Balanced 900p/720p high smoothness', 'Fullscreen game surface isolation'],
  },
  'yandex-games': {
    id: 'yandex-games',
    name: 'Yandex Games',
    tag: 'Fast WebGL',
    url: 'https://yandex.com/games',
    hostPatterns: ['yandex.com/games', 'yandex.ru/games'],
    accentBg: 'from-amber-600/30 to-slate-950/80 border-amber-500/35',
    descAr: 'مكتبة ضخمة تعمل بمحرك WebCore السريع + عزل كامل',
    descEn: 'Massive HTML5 catalog on ultra-fast WebCore',
    engine1Family: 'webcore',
    engine1LabelAr: 'Astravex WebCore (خفيف وفائق السرعة)',
    engine1LabelEn: 'Astravex WebCore (Ultra-Fast)',
    engine1PrepAr: 'يشغل محرك WebCore الخفيف لتحضير ألعاب HTML5 وتنظيف الكود والإعلانات المدمجة.',
    engine1PrepEn: 'Uses lightweight WebCore engine to pre-clean HTML5 wrappers and embedded ad scripts.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '900p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'balanced',
    optimizationsAr: ['حقن WebGL High-Performance بدون Anti-Alias ثقيل', 'ضبط دقة الرسم ديناميكياً حسب FPS', 'إخفاء أشرطة المتجر والتقييمات خلفك'],
    optimizationsEn: ['High-Performance WebGL without heavy AA', 'Dynamic canvas resolution scaling', 'Hide store headers & sidebars behind game'],
  },
  poki: {
    id: 'poki',
    name: 'Poki Games',
    tag: 'Ultra Lite',
    url: 'https://poki.com',
    hostPatterns: ['poki.com'],
    accentBg: 'from-cyan-600/30 to-slate-950/80 border-cyan-500/35',
    descAr: 'ألعاب خفيفة مثالية للأجهزة الضعيفة بدقة 720p/900p',
    descEn: 'Lightweight WebGL games tuned for weak PCs',
    engine1Family: 'webcore',
    engine1LabelAr: 'Astravex WebCore (توفير الموارد)',
    engine1LabelEn: 'Astravex WebCore (Low Overhead)',
    engine1PrepAr: 'ينظف شبكة الاقتراحات والإعلانات في Poki قبل تحميل الكانفاس لتقليل استهلاك الرام.',
    engine1PrepEn: 'Clears Poki ad/recommendation grids before canvas boot to save RAM.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '720p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'browser_lite',
    optimizationsAr: ['بدء بدقة 720p للحصول على 60 FPS حتى على الأجهزة الضعيفة', 'WebGL Fallback جاهز تلقائياً', 'إبقاء اللعبة وحدها في المقدمة'],
    optimizationsEn: ['Starts at 720p for 60 FPS on weak GPUs', 'Auto WebGL Fallback safety', 'Pure isolated canvas foreground'],
  },
  'itch-html5': {
    id: 'itch-html5',
    name: 'itch.io HTML5',
    tag: 'Indie WebGL',
    url: 'https://itch.io/games/html5',
    hostPatterns: ['itch.io'],
    accentBg: 'from-fuchsia-600/30 to-slate-950/80 border-fuchsia-500/35',
    descAr: 'آلاف ألعاب الـ Indie والـ WebGL بعزل كامل للشاشة',
    descEn: 'Indie HTML5/WebGL titles in full isolated focus',
    engine1Family: 'webcore',
    engine1LabelAr: 'Astravex WebCore (WebGL Indie)',
    engine1LabelEn: 'Astravex WebCore (WebGL Indie)',
    engine1PrepAr: 'يجهز إطارات ألعاب itch.io ويفعّل WebGL عالية الأداء بدون حواف أو تعليقات.',
    engine1PrepEn: 'Prepares itch.io game frames with High-Performance WebGL and hides comment clutter.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'webgl-canvas',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'auto',
    optimizationsAr: ['تكبير إطار اللعبة تلقائياً لملء الشاشة', 'تجميد التعليقات والقوائم الجانبية', 'تحكم مرن بدقة العرض'],
    optimizationsEn: ['Auto-expand game iframe fullscreen', 'Freeze comment & tag clutter behind', 'Flexible per-game resolution control'],
  },
  'custom-webgl': {
    id: 'custom-webgl',
    name: 'Custom Web / Cloud Game',
    tag: 'Dual-Engine',
    url: '',
    hostPatterns: [],
    accentBg: 'from-indigo-600/30 to-slate-950/80 border-indigo-500/35',
    descAr: 'ضبط مزدوج مخصص لأي لعبة ويب أو منصة سحابية تختارها',
    descEn: 'Custom Dual-Engine profile for any web or cloud game URL',
    engine1Family: 'chromium',
    engine1LabelAr: 'Chromium 146 / WebCore المرن',
    engine1LabelEn: 'Chromium 146 / Adaptive WebCore',
    engine1PrepAr: 'يحضر الصفحة وينظف السكربتات الثقيلة والإعلانات قبل تسليم التحكم للمحرك الثاني.',
    engine1PrepEn: 'Pre-cleans heavy scripts and ads in Engine 1 before handing off to Engine 2.',
    h264HardwareDecode: true,
    gpuCompositor: true,
    engine2Mode: 'hybrid-iframe',
    defaultResolution: '1080p',
    defaultFps: 60,
    keepEverythingBehind: true,
    webglFallback: true,
    streamMode: 'auto',
    optimizationsAr: ['المحرك 1 يبني الموقع + المحرك 2 يعزل اللعبة خلف كل شيء', 'تحديد الدقة ومعدل الإطارات بحرية', 'توفير الرام وإيقاف التبويبات الأخرى'],
    optimizationsEn: ['Engine 1 builds site + Engine 2 isolates game', 'Custom Resolution & FPS controls', 'Freeze background tabs to save RAM'],
  },
};

export function matchCloudServiceByUrl(rawUrl: string): CloudServiceOptimizeProfile {
  const lower = String(rawUrl || '').toLowerCase();
  const list = Object.values(CLOUD_SERVICE_OPTIMIZE_PROFILES);
  for (let i = 0; i < list.length; i++) {
    const svc = list[i];
    if (svc.hostPatterns.some((pat) => pat && lower.includes(pat))) {
      return svc;
    }
  }
  return CLOUD_SERVICE_OPTIMIZE_PROFILES['custom-webgl'];
}




