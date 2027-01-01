import React, { Suspense, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AppLanguage,
  Bookmark,
  BrowserPlugin,
  AstravexEngineConfig,
  AstravexHostEngineChoice,
  DownloadItem,
  HardwareDiagnosticInfo,
  HistoryItem,
  OmniboxSize,
  PermissionKind,
  PermissionPolicy,
  ScaleMode,
  SearchEngineProvider,
  StoreThemeItem,
  Tab,
  ThemePermissions,
  VortexAccountProfile,
  VortexFlags,
  VortexMemorySaverMode,
  VortexPermissionsConfig,
  VortexSplitMode,
  VortexThemePreset,
  VortexVpnRegion,
  VortexVpnTier,
  DeviceSpeedProfile,
  PlatformProfile,
  WorkspaceId,
  WebCorePerformanceTelemetry,
  AstravexStudioConfig,
  GameOptimizeRuntimeOptions,
} from '../types';
import type { StudioFullPreset } from '../lib/studioEngine';
import { getTranslations } from '../lib/i18n';
import { detectNativeBridgeRuntime } from '../lib/browserBridge';
import type { PowerToolsTab } from './PowerToolsDrawer';
import type { InstalledChromeExtensionPayload } from './WebBrowserView';
import { HomeView } from './HomeView';

const SearchResultsView = React.lazy(() => import('./SearchResultsView').then((m) => ({ default: m.SearchResultsView })));
const AILabsView = React.lazy(() => import('./AILabsView').then((m) => ({ default: m.AILabsView })));
const BookmarksView = React.lazy(() => import('./BookmarksView').then((m) => ({ default: m.BookmarksView })));
const HistoryView = React.lazy(() => import('./HistoryView').then((m) => ({ default: m.HistoryView })));
const DownloadsView = React.lazy(() => import('./DownloadsView').then((m) => ({ default: m.DownloadsView })));
const SettingsView = React.lazy(() => import('./SettingsView').then((m) => ({ default: m.SettingsView })));
const SerpApiInspector = React.lazy(() => import('./SerpApiInspector').then((m) => ({ default: m.SerpApiInspector })));
const PluginsView = React.lazy(() => import('./PluginsView').then((m) => ({ default: m.PluginsView })));
const FlagsView = React.lazy(() => import('./FlagsView').then((m) => ({ default: m.FlagsView })));
const MessagesView = React.lazy(() => import('./MessagesView').then((m) => ({ default: m.MessagesView })));
const AstravexNewsView = React.lazy(() => import('./AstravexNewsView').then((m) => ({ default: m.AstravexNewsView })));
const AstravexLoginView = React.lazy(() => import('./AstravexLoginView').then((m) => ({ default: m.AstravexLoginView })));
const AstravexCodsView = React.lazy(() => import('./AstravexCodsView').then((m) => ({ default: m.AstravexCodsView })));
const AstravexAdView = React.lazy(() => import('./AstravexAdView').then((m) => ({ default: m.AstravexAdView })));
const AstravexCustomizerView = React.lazy(() => import('./AstravexCustomizerView').then((m) => ({ default: m.AstravexCustomizerView })));

export interface TabPaneContentProps {
  tab: Tab;
  isCurrentTabActive: boolean;
  isSplitPane?: boolean;
  suppressNativeHide?: boolean;
  isDark: boolean;
  isAr: boolean;
  language: AppLanguage;
  t: ReturnType<typeof getTranslations>;
  effectiveIsOnline: boolean;
  isFullscreen: boolean;
  detectedSpeedProfile: DeviceSpeedProfile;
  hardwareInfo: HardwareDiagnosticInfo | null;
  platformProfile: PlatformProfile;
  isWeakHardware: boolean;
  smartPerformance: boolean;
  lowPowerMotion: boolean;
  themePreset: VortexThemePreset;
  wallpaper: string;
  blockedCount: number;
  shieldEnabled: boolean;
  vpnEnabled: boolean;
  vpnRegion: VortexVpnRegion;
  vpnTier: VortexVpnTier;
  omniboxSize: OmniboxSize;
  searchEngine: SearchEngineProvider;
  plugins: BrowserPlugin[];
  bookmarks: Bookmark[];
  history: HistoryItem[];
  downloads: DownloadItem[];
  downloadSpeedLimitKbps: number;
  flags: VortexFlags;
  engineConfig: AstravexEngineConfig;
  hostEngineChoice?: AstravexHostEngineChoice | null;
  chromiumInfo?: { version: string; live: boolean } | null;
  onSelectHostEngine?: (choice: AstravexHostEngineChoice, options?: { triggerInstaller?: boolean }) => void;
  onOpenEngineSetup?: () => void;
  webCoreTelemetry?: WebCorePerformanceTelemetry | null;
  onTrimMemory?: () => void;
  splitMode: VortexSplitMode;
  desktopMode: boolean;
  memorySaverMode: VortexMemorySaverMode;
  fontScaleMode: ScaleMode;
  fontScale: number;
  customFontScale: number;
  displayScaleMode: ScaleMode;
  displayScale: number;
  customDisplayScale: number;
  bigScreenMode: boolean;
  permissionPolicies: VortexPermissionsConfig;
  activeStoreTheme: StoreThemeItem | null;
  animatedWallpaper: boolean;
  transparencyLevel: number;
  glassBlurEnabled: boolean;
  themePermissions: ThemePermissions;
  customThemeColors: {
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  } | null;
  pwaInstallable: boolean;
  isInstalledPwa: boolean;
  user: User | null;
  vaultProfile: VortexAccountProfile | null;
  vaultAutoDetected: boolean;
  lastRecoveryCode: string | null;
  currentIp: string;
  currentSubnet: string;
  activeWorkspace: WorkspaceId;
  onSelectTab: (id: string) => void;
  onNavigate: (url: string, explicitTitle?: string, favicon?: string) => Promise<void>;
  onOpenUrlInNewTab: (url: string, title?: string, favicon?: string) => void;
  onExecuteSearch: (queryText: string, engine?: string, tabIdOverride?: string) => Promise<void>;
  onReload: (hardReset?: boolean | unknown) => void;
  onGoHome: () => void;
  onOpenChromeStore: () => void;
  onTogglePlugin: (pluginId: string) => void;
  onToggleInstallPlugin: (pluginId: string) => void;
  onTogglePinPlugin: (pluginId: string) => void;
  onRunPlugin: (pluginId: string) => void;
  onMergeChromeExtension: (ext: InstalledChromeExtensionPayload) => void;
  onAddBookmark: (title: string, url: string, favicon?: string) => Promise<void> | void;
  onRemoveBookmark: (id: string) => Promise<void> | void;
  onClearHistoryWithConfirm: () => Promise<void>;
  onChangeSpeedLimit: (kbps: number) => void;
  onStartDownload: (url: string, openView?: boolean) => Promise<void>;
  onControlDownload: (
    id: string,
    action: 'pause' | 'resume' | 'cancel' | 'remove' | 'setLimit',
    speedLimitKbps?: number
  ) => Promise<void>;
  onClearCompletedDownloads?: () => void;
  onChangeFlag: (key: keyof VortexFlags, value: boolean) => void;
  onResetFlags: () => void;
  onUpdateEngineConfig: (patch: Partial<AstravexEngineConfig>) => void;
  onResetEngineConfig: () => void;
  onToggleFullscreen: () => void;
  onOpenCommandPalette: () => void;
  onOpenAssistant: () => void;
  onOpenPowerTools: (tab?: PowerToolsTab) => void;
  onToggleHideWallpaper: () => void;
  onChangeOmniboxSize: (sz: OmniboxSize) => void;
  onChangeSearchEngine: (provider: SearchEngineProvider) => void;
  onToggleVpn: () => void;
  onToggleTheme: () => void;
  onChangeThemePreset: (preset: VortexThemePreset) => void;
  onChangeWallpaper: (wp: string) => void;
  onChangeSplitMode: (mode: VortexSplitMode) => void;
  onDownloadTauriDesktop: () => void;
  onDownloadChromeExtension: () => void;
  onLogin: () => void;
  onDismissRecoveryCode: () => void;
  onVaultRegister: (
    email: string,
    password: string,
    displayName: string,
    backupEmail?: string,
    recoveryPhrase?: string
  ) => Promise<{ ok: boolean; error?: string; recoveryPhraseOnce?: string }>;
  onVaultLogin: (
    email: string,
    password: string,
    options?: { recoveryPhrase?: string; backupEmail?: string }
  ) => Promise<{ ok: boolean; error?: string; requiresStepUp?: boolean }>;
  onVaultRecover: (payload: {
    email: string;
    recoveryPhrase?: string;
    backupEmail?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTrustFactors: (payload: {
    backupEmail?: string;
    regenerateRecovery?: boolean;
  }) => Promise<{ ok: boolean; error?: string; recoveryPhraseOnce?: string }>;
  onVaultLogout: () => Promise<void>;
  onManualSaveNow: () => Promise<void>;
  onRevealCredentials: () => Promise<{ email: string; password: string } | null>;
  onChangeLanguage: (lang: AppLanguage) => void;
  onToggleDesktopMode: () => void;
  onChangeVpnRegion: (reg: VortexVpnRegion) => void;
  onChangeVpnTier: (tier: VortexVpnTier) => void;
  onChangeMemorySaverMode: (mode: VortexMemorySaverMode) => void;
  onSleepIdleTabs: () => void;
  onChangeFontScaleMode: (m: ScaleMode) => void;
  onChangeCustomFontScale: (val: number) => void;
  onChangeDisplayScaleMode: (m: ScaleMode) => void;
  onChangeCustomDisplayScale: (val: number) => void;
  onToggleBigScreenMode: () => void;
  onToggleSmartPerformance: () => void;
  onToggleLowPowerMotion: () => void;
  onChangePermissionPolicy: (kind: PermissionKind, policy: PermissionPolicy) => void;
  onTestPermissionPrompt: (kind: PermissionKind) => void;
  onApplyStoreTheme: (theme: { storeTheme?: StoreThemeItem | null; preset?: VortexThemePreset; name?: string }) => void;
  onToggleAnimatedWallpaper: () => void;
  onChangeTransparencyLevel: (val: number) => void;
  onToggleGlassBlur: () => void;
  onUpdateThemePermissions: (patch: Partial<ThemePermissions>) => void;
  onGrantAllThemePermissions: () => void;
  onResetThemeToDefaults: () => void;
  onUpdateCustomThemeColors: (patch: {
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  }) => void;
  onTriggerPwaInstall: () => Promise<void>;
  onBuildAutosavePayload: () => any;
  onFirebaseGoogleLogin: () => Promise<User | null>;
  onOpenCodsInNewTab: () => void;
  onPortalLoginSuccess: (payload: { token: string; profile: VortexAccountProfile; autosave?: any }) => Promise<void>;
  onCombinedLogout: () => Promise<void>;
  onReturnToLoginTab: () => void;
  onSpawnTestTabs: () => void;
  showToast: (msg: string) => void;
  studioConfig: AstravexStudioConfig;
  showBookmarksBar: boolean;
  onToggleBookmarksBar: () => void;
  onChangeStudioConfig: (patch: Partial<AstravexStudioConfig>) => void;
  onResetAllCustomization: () => void;
  onApplyStudioPreset: (preset: StudioFullPreset) => void;
  openTabUrls?: string[];
}

export const TabPaneContent: React.FC<TabPaneContentProps> = (props) => {
  const {
    tab,
    isCurrentTabActive,
    isSplitPane = false,
    suppressNativeHide = false,
    isDark,
    isAr,
    language,
    t,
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
    searchEngine,
    plugins,
    bookmarks,
    history,
    downloads,
    downloadSpeedLimitKbps,
    flags,
    engineConfig,
    hostEngineChoice,
    chromiumInfo,
    onSelectHostEngine,
    onOpenEngineSetup,
    webCoreTelemetry,
    onTrimMemory,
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
    isInstalledPwa,
    user,
    vaultProfile,
    vaultAutoDetected,
    lastRecoveryCode,
    currentIp,
    currentSubnet,
    onSelectTab,
    onNavigate,
    onOpenUrlInNewTab,
    onExecuteSearch,
    onReload,
    onGoHome,
    onOpenChromeStore,
    onTogglePlugin,
    onToggleInstallPlugin,
    onTogglePinPlugin,
    onRunPlugin,
    onMergeChromeExtension,
    onAddBookmark,
    onRemoveBookmark,
    onClearHistoryWithConfirm,
    onChangeSpeedLimit,
    onStartDownload,
    onControlDownload,
    onClearCompletedDownloads,
    onChangeFlag,
    onResetFlags,
    onUpdateEngineConfig,
    onResetEngineConfig,
    onToggleFullscreen,
    onOpenCommandPalette,
    onOpenAssistant,
    onOpenPowerTools,
    onToggleHideWallpaper,
    onChangeOmniboxSize,
    onChangeSearchEngine,
    onToggleVpn,
    onToggleTheme,
    onChangeThemePreset,
    onChangeWallpaper,
    onChangeSplitMode,
    onDownloadTauriDesktop,
    onDownloadChromeExtension,
    onLogin,
    onDismissRecoveryCode,
    onVaultRegister,
    onVaultLogin,
    onVaultRecover,
    onUpdateTrustFactors,
    onVaultLogout,
    onManualSaveNow,
    onRevealCredentials,
    onChangeLanguage,
    onToggleDesktopMode,
    onChangeVpnRegion,
    onChangeVpnTier,
    onChangeMemorySaverMode,
    onSleepIdleTabs,
    onChangeFontScaleMode,
    onChangeCustomFontScale,
    onChangeDisplayScaleMode,
    onChangeCustomDisplayScale,
    onToggleBigScreenMode,
    onToggleSmartPerformance,
    onToggleLowPowerMotion,
    onChangePermissionPolicy,
    onTestPermissionPrompt,
    onApplyStoreTheme,
    onToggleAnimatedWallpaper,
    onChangeTransparencyLevel,
    onToggleGlassBlur,
    onUpdateThemePermissions,
    onGrantAllThemePermissions,
    onResetThemeToDefaults,
    onUpdateCustomThemeColors,
    onTriggerPwaInstall,
    onBuildAutosavePayload,
    onFirebaseGoogleLogin,
    onOpenCodsInNewTab,
    onPortalLoginSuccess,
    onCombinedLogout,
    onReturnToLoginTab,
    onSpawnTestTabs,
    showToast,
    studioConfig,
    showBookmarksBar,
    onToggleBookmarksBar,
    onChangeStudioConfig,
    onResetAllCustomization,
    onApplyStudioPreset,
    openTabUrls,
  } = props;

  // Hide only this tab's native WebView2 surface when it switches from web to an internal Astravex view
  useEffect(() => {
    if (!isCurrentTabActive || isSplitPane || suppressNativeHide || tab.mode === 'web') return;
    if (detectNativeBridgeRuntime() !== 'webview2') return;
    window.BrowserBridge?.hideContent(tab.id);
  }, [isCurrentTabActive, isSplitPane, suppressNativeHide, tab.id, tab.mode]);

  return (
    <Suspense
      fallback={
        <div className="astravex-app-shell flex-1 flex items-center justify-center">
          <div className="astravex-app-panel px-5 py-3 rounded-2xl flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
            <span>{language === 'ar' ? 'جاري الفتح...' : 'Loading...'}</span>
          </div>
        </div>
      }
    >
      <div
        key={`${tab.id}-${tab.mode}`}
        className="ax-view-enter flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden"
      >

      {tab.mode === 'ad' && (
        <AstravexAdView
          isDark={isDark}
          language={language}
          onNavigateHome={onGoHome}
          isTabActive={isCurrentTabActive}
          tabMuted={Boolean(tab.isMuted)}
          onSpawnTestTabs={onSpawnTestTabs}
        />
      )}

      {tab.mode === 'home' && (
        <HomeView
          onSearch={(q, eng) => onExecuteSearch(q, eng, isSplitPane ? tab.id : undefined)}
          onNavigateUrl={(targetUrl, title, favicon) => {
            onOpenUrlInNewTab(targetUrl, title, favicon);
          }}
          onNavigateMode={(mode) => {
            if (isSplitPane) onSelectTab(tab.id);
            void onNavigate(`astravex://${mode}`);
          }}
          onOpenChromeStore={onOpenChromeStore}
          isDark={isDark}
          themePreset={themePreset}
          wallpaper={wallpaper}
          blockedCount={blockedCount}
          shieldEnabled={shieldEnabled}
          onToggleShield={() => onTogglePlugin('ad-shield')}
          pcClassLabel={
            isAr
              ? detectedSpeedProfile.pcClassLabel
              : detectedSpeedProfile.pcClassLabelEn || detectedSpeedProfile.pcClassLabel
          }
          isOffline={!effectiveIsOnline}
          language={language}
          vpnEnabled={vpnEnabled}
          vpnRegion={vpnRegion}
          vpnTier={vpnTier}
          lowPowerMotion={lowPowerMotion}
          onToggleVpn={!isSplitPane ? onToggleVpn : undefined}
          onOpenCommandPalette={onOpenCommandPalette}
          onOpenAssistant={onOpenAssistant}
          onOpenPowerTools={onOpenPowerTools}
          onToggleHideWallpaper={onToggleHideWallpaper}
          omniboxSize={omniboxSize}
          onChangeOmniboxSize={onChangeOmniboxSize}
          searchEngine={searchEngine}
          onChangeSearchEngine={onChangeSearchEngine}
          history={history}
          bookmarks={bookmarks}
          hardwareInfo={hardwareInfo}
          downloadsCount={downloads.length}
          activePluginsCount={plugins.filter((p) => p.enabled).length}
          studioConfig={studioConfig}
          onOpenCustomize={() => void onNavigate('astravex://customize')}
        />
      )}

      {tab.mode === 'customize' && (
        <AstravexCustomizerView
          isDark={isDark}
          onToggleTheme={onToggleTheme}
          language={language}
          themePreset={themePreset}
          onChangeThemePreset={onChangeThemePreset}
          wallpaper={wallpaper}
          onChangeWallpaper={onChangeWallpaper}
          animatedWallpaper={animatedWallpaper}
          onToggleAnimatedWallpaper={onToggleAnimatedWallpaper}
          transparencyLevel={transparencyLevel}
          onChangeTransparencyLevel={onChangeTransparencyLevel}
          glassBlurEnabled={glassBlurEnabled}
          onToggleGlassBlur={onToggleGlassBlur}
          customThemeColors={customThemeColors}
          onChangeCustomThemeColors={(next) => {
            if (!next) {
              onResetThemeToDefaults();
            } else {
              onUpdateCustomThemeColors(next);
            }
          }}
          omniboxSize={omniboxSize}
          onChangeOmniboxSize={onChangeOmniboxSize}
          showBookmarksBar={showBookmarksBar}
          onToggleBookmarksBar={onToggleBookmarksBar}
          fontScaleMode={fontScaleMode}
          onChangeFontScaleMode={onChangeFontScaleMode}
          customFontScale={customFontScale}
          onChangeCustomFontScale={onChangeCustomFontScale}
          displayScaleMode={displayScaleMode}
          onChangeDisplayScaleMode={onChangeDisplayScaleMode}
          customDisplayScale={customDisplayScale}
          onChangeCustomDisplayScale={onChangeCustomDisplayScale}
          lowPowerMotion={lowPowerMotion}
          onToggleLowPowerMotion={onToggleLowPowerMotion}
          studioConfig={studioConfig}
          onChangeStudioConfig={onChangeStudioConfig}
          onResetAllCustomization={onResetAllCustomization}
          onApplyPreset={onApplyStudioPreset}
          onOpenHome={onGoHome}
          onNotify={showToast}
        />
      )}

      {tab.mode === 'search' && (
        <SearchResultsView
          query={tab.searchData?.query || tab.url.replace(/^search:/, '')}
          activeTab={
            tab.searchData?.engine === 'images' ||
            tab.searchData?.engine === 'videos' ||
            tab.searchData?.engine === 'news'
              ? tab.searchData.engine
              : 'all'
          }
          summary={tab.searchData?.summary || ''}
          sources={tab.searchData?.sources || []}
          googleResults={tab.searchData?.googleResults || []}
          images={tab.searchData?.images || []}
          suggestions={tab.searchData?.suggestions || []}
          searchTimeMs={tab.searchData?.searchTimeMs}
          isLoading={tab.isLoading}
          onFollowUp={(q, nextTab) =>
            void onExecuteSearch(q, nextTab || tab.searchData?.engine || 'all', isSplitPane ? tab.id : undefined)
          }
          onReloadSearch={() => {
            if (isSplitPane) {
              if (tab.searchData?.query) {
                void onExecuteSearch(tab.searchData.query, tab.searchData.engine || 'all', tab.id);
              }
            } else {
              onReload();
            }
          }}
          onOpenUrl={onOpenUrlInNewTab}
          onOpenUrlNewTab={onOpenUrlInNewTab}
          onAddBookmark={onAddBookmark}
          isDark={isDark}
          language={language}
        />
      )}

      {tab.mode === 'ai_labs' && (
        <AILabsView isDark={isDark} onNavigateHome={onGoHome} language={language} />
      )}

      {tab.mode === 'serpapi' && (
        <SerpApiInspector isDark={isDark} onNavigateUrl={onNavigate} language={language} />
      )}

      {tab.mode === 'plugins' && (
        <PluginsView
          plugins={plugins}
          isDark={isDark}
          onTogglePlugin={onTogglePlugin}
          onToggleInstall={onToggleInstallPlugin}
          onTogglePin={onTogglePinPlugin}
          onRunPlugin={onRunPlugin}
          onInstallStoreExtension={(ext) => {
            onMergeChromeExtension(ext);
            showToast(
              isAr
                ? `تمت إضافة "${ext.name}" إلى متصفح Astravex بنجاح`
                : `Added "${ext.name}" to Astravex`
            );
          }}
          onOpenChromeStore={onOpenChromeStore}
          onOpenMozillaStore={() =>
            void onNavigate(
              'https://addons.mozilla.org/firefox/extensions/',
              'Mozilla Add-ons (AMO)',
              'https://addons.mozilla.org/favicon.ico'
            )
          }
          onNavigateHome={onGoHome}
          isOffline={!effectiveIsOnline}
          language={language}
        />
      )}

      {tab.mode === 'bookmarks' && (
        <BookmarksView
          bookmarks={bookmarks}
          onOpenUrl={onNavigate}
          onRemoveBookmark={onRemoveBookmark}
          onNavigateHome={onGoHome}
          isDark={isDark}
          language={language}
        />
      )}

      {tab.mode === 'history' && (
        <HistoryView
          history={history}
          onOpenUrl={onNavigate}
          onClearHistory={() => void onClearHistoryWithConfirm()}
          onNavigateHome={onGoHome}
          isDark={isDark}
          language={language}
        />
      )}

      {tab.mode === 'downloads' && (
        <DownloadsView
          downloads={downloads}
          speedLimitKbps={downloadSpeedLimitKbps}
          onChangeSpeedLimit={onChangeSpeedLimit}
          onStartDownload={(url) => onStartDownload(url, false)}
          onControlDownload={onControlDownload}
          onClearCompleted={onClearCompletedDownloads}
          onNavigateHome={onGoHome}
          isDark={isDark}
          language={language}
        />
      )}

      {tab.mode === 'flags' && (
        <FlagsView
          flags={flags}
          onChangeFlag={onChangeFlag}
          onResetFlags={onResetFlags}
          engineConfig={engineConfig}
          onUpdateEngineConfig={onUpdateEngineConfig}
          onResetEngineConfig={onResetEngineConfig}
          hostEngineChoice={hostEngineChoice}
          onSelectHostEngine={onSelectHostEngine}
          hardwareInfo={hardwareInfo}
          webCoreTelemetry={webCoreTelemetry}
          smartPerformance={smartPerformance}
          onToggleSmartPerformance={onToggleSmartPerformance}
          onTrimMemory={onTrimMemory}
          onOpenSettings={() => void onNavigate('astravex://settings')}
          onNavigateHome={onGoHome}
          onOpenUrl={(targetUrl) => void onNavigate(targetUrl)}
          activeUrl={tab.url}
          installedPluginsCount={plugins.filter((p) => p.installed).length}
          downloadsCount={downloads.length}
          isDark={isDark}
          language={language}
        />
      )}

      {tab.mode === 'news' && (
        <AstravexNewsView isDark={isDark} language={language} onNavigateHome={onGoHome} />
      )}

      {tab.mode === 'astravex_login' && (
        <AstravexLoginView
          isDark={isDark}
          user={user}
          vaultProfile={vaultProfile}
          hardwareInfo={hardwareInfo}
          autosavePayload={onBuildAutosavePayload()}
          onFirebaseGoogleLogin={onFirebaseGoogleLogin}
          onOpenCodsInNewTab={onOpenCodsInNewTab}
          onPortalLoginSuccess={onPortalLoginSuccess}
          onLogoutAll={() => void onCombinedLogout()}
          onNavigateHome={onGoHome}
          showToast={showToast}
          language={language}
        />
      )}

      {tab.mode === 'astravex_cods' && (
        <AstravexCodsView
          isDark={isDark}
          onReturnToLoginTab={onReturnToLoginTab}
          showToast={showToast}
          language={language}
        />
      )}

      {tab.mode === 'messages' && (
        <MessagesView
          isDark={isDark}
          isOffline={!effectiveIsOnline}
          onNavigateHome={onGoHome}
          language={language}
        />
      )}

      {tab.mode === 'settings' && (
        <SettingsView
          isDark={isDark}
          onToggleTheme={onToggleTheme}
          themePreset={themePreset}
          onChangeThemePreset={onChangeThemePreset}
          wallpaper={wallpaper}
          onChangeWallpaper={onChangeWallpaper}
          splitMode={splitMode}
          onChangeSplitMode={onChangeSplitMode}
          onDownloadTauriDesktop={onDownloadTauriDesktop}
          onDownloadChromeExtension={onDownloadChromeExtension}
          onOpenChromeStore={onOpenChromeStore}
          onNavigateHome={onGoHome}
          onNavigateUrl={(targetUrl, title, favicon) => void onNavigate(targetUrl, title, favicon)}
          user={user}
          onLogin={onLogin}
          hardwareInfo={hardwareInfo}
          currentIp={currentIp}
          currentSubnet={currentSubnet}
          webglAcceleration={flags.webglAcceleration}
          onToggleWebglAcceleration={() => onChangeFlag('webglAcceleration', !flags.webglAcceleration)}
          onOpenFlags={() => void onNavigate('astravex://flags')}
          vaultProfile={vaultProfile}
          vaultAutoDetected={vaultAutoDetected}
          lastRecoveryCode={lastRecoveryCode}
          onDismissRecoveryCode={onDismissRecoveryCode}
          onVaultRegister={onVaultRegister}
          onVaultLogin={onVaultLogin}
          onVaultRecover={onVaultRecover}
          onUpdateTrustFactors={onUpdateTrustFactors}
          onVaultLogout={onVaultLogout}
          onManualSaveNow={onManualSaveNow}
          onRevealCredentials={onRevealCredentials}
          language={language}
          onChangeLanguage={onChangeLanguage}
          platformProfile={platformProfile}
          desktopMode={desktopMode}
          onToggleDesktopMode={onToggleDesktopMode}
          vpnEnabled={vpnEnabled}
          vpnRegion={vpnRegion}
          vpnTier={vpnTier}
          onToggleVpn={onToggleVpn}
          onChangeVpnRegion={onChangeVpnRegion}
          onChangeVpnTier={onChangeVpnTier}
          memorySaverMode={memorySaverMode}
          onChangeMemorySaverMode={onChangeMemorySaverMode}
          onSleepIdleTabs={onSleepIdleTabs}
          fontScaleMode={fontScaleMode}
          onChangeFontScaleMode={onChangeFontScaleMode}
          fontScale={fontScale}
          customFontScale={customFontScale}
          onChangeCustomFontScale={onChangeCustomFontScale}
          displayScaleMode={displayScaleMode}
          onChangeDisplayScaleMode={onChangeDisplayScaleMode}
          displayScale={displayScale}
          customDisplayScale={customDisplayScale}
          onChangeCustomDisplayScale={onChangeCustomDisplayScale}
          bigScreenMode={bigScreenMode}
          onToggleBigScreenMode={onToggleBigScreenMode}
          lowPowerMotion={lowPowerMotion}
          smartPerformance={smartPerformance}
          isWeakDevice={isWeakHardware}
          onToggleSmartPerformance={onToggleSmartPerformance}
          onToggleLowPowerMotion={onToggleLowPowerMotion}
          permissionPolicies={permissionPolicies}
          onChangePermissionPolicy={onChangePermissionPolicy}
          onTestPermissionPrompt={onTestPermissionPrompt}
          onApplyStoreTheme={onApplyStoreTheme}
          activeStoreThemeId={activeStoreTheme?.id || null}
          activeStoreTheme={activeStoreTheme}
          animatedWallpaper={animatedWallpaper}
          onToggleAnimatedWallpaper={onToggleAnimatedWallpaper}
          transparencyLevel={transparencyLevel}
          onChangeTransparencyLevel={onChangeTransparencyLevel}
          glassBlurEnabled={glassBlurEnabled}
          onToggleGlassBlur={onToggleGlassBlur}
          themePermissions={themePermissions}
          onUpdateThemePermissions={onUpdateThemePermissions}
          onGrantAllThemePermissions={onGrantAllThemePermissions}
          onResetThemeToDefaults={onResetThemeToDefaults}
          customThemeColors={customThemeColors || undefined}
          onUpdateCustomThemeColors={onUpdateCustomThemeColors}
          pwaInstallable={pwaInstallable}
          isInstalledPwa={isInstalledPwa}
          onInstallPwa={() => void onTriggerPwaInstall()}
          onToggleFullscreen={onToggleFullscreen}
          omniboxSize={omniboxSize}
          onChangeOmniboxSize={onChangeOmniboxSize}
          searchEngine={searchEngine}
          onChangeSearchEngine={onChangeSearchEngine}
          engineConfig={engineConfig}
          hostEngineChoice={hostEngineChoice}
          chromiumInfo={chromiumInfo}
          onSelectHostEngine={onSelectHostEngine}
          onOpenEngineSetup={onOpenEngineSetup}
          studioConfig={studioConfig}
          onChangeStudioConfig={onChangeStudioConfig}
          openTabUrls={openTabUrls}
          onOpenCustomize={() => void onNavigate('astravex://customize')}
        />
      )}
      </div>
    </Suspense>
  );
};
