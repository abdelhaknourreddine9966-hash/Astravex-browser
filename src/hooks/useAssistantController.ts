import React, { useState, useCallback, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  ASTRAVEX_WORKSPACES,
  AppLanguage,
  BrowserPlugin,
  CopilotExecutedAction,
  CopilotMessage,
  GuideStep,
  OmniboxSize,
  ScaleMode,
  StoreThemeItem,
  Tab,
  VortexAccountProfile,
  VortexFlags,
  VortexMemorySaverMode,
  VortexThemePreset,
  VortexVpnRegion,
  VortexVpnTier,
  WorkspaceId,
} from '../types';
import type { PowerToolsTab } from '../components/PowerToolsDrawer';
import type { WebBrowserViewHandle } from '../components/WebBrowserView';
import { DEFAULT_WALLPAPER_URL } from '../data/themes';
import { focusAudioEngine, FocusSoundKind } from '../lib/focusAudioEngine';
import { getTranslations, SUPPORTED_LANGUAGES } from '../lib/i18n';
import {
  applyServerCreditsSnapshot,
  checkCanUseNetAi,
  getOrCreateNetClientId,
  NetCreditsState,
} from '../lib/netCredits';
import { getAssistantWelcomeText } from '../lib/appHelpers';

interface UseAssistantControllerOptions {
  language: AppLanguage;
  languageRef: React.MutableRefObject<AppLanguage>;
  t: ReturnType<typeof getTranslations>;
  tRef: React.MutableRefObject<ReturnType<typeof getTranslations>>;
  effectiveIsOnline: boolean;
  activeTab: Tab;
  activeTabId: string;
  tabs: Tab[];
  bookmarksCount: number;
  isDark: boolean;
  themePreset: VortexThemePreset;
  wallpaper: string;
  activeStoreTheme: StoreThemeItem | null;
  vpnEnabled: boolean;
  vpnRegion: VortexVpnRegion;
  vpnTier: VortexVpnTier;
  shieldEnabled: boolean;
  flags: VortexFlags;
  memorySaverMode: VortexMemorySaverMode;
  desktopMode: boolean;
  splitTabId: string | null;
  bigScreenMode: boolean;
  lowPowerMotion: boolean;
  fontScale: number;
  displayScale: number;
  showBookmarksBar: boolean;
  user: User | null;
  vaultProfile: VortexAccountProfile | null;
  vaultAutoDetected: boolean;
  localAccountNickname: string;
  vaultTokenRef: React.MutableRefObject<string | null>;
  lastVisibleWallpaperRef: React.MutableRefObject<string>;
  recentActivityRef: React.MutableRefObject<string[]>;
  webViewRef: React.MutableRefObject<WebBrowserViewHandle | null>;
  handleNavigateRef: React.MutableRefObject<(url: string, title?: string, favicon?: string) => Promise<void>>;
  setIsDark: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveStoreTheme: React.Dispatch<React.SetStateAction<StoreThemeItem | null>>;
  setCustomThemeColors: React.Dispatch<React.SetStateAction<any>>;
  setThemePreset: React.Dispatch<React.SetStateAction<VortexThemePreset>>;
  setWallpaper: React.Dispatch<React.SetStateAction<string>>;
  setVpnEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setVpnRegion: React.Dispatch<React.SetStateAction<VortexVpnRegion>>;
  setVpnTier: React.Dispatch<React.SetStateAction<VortexVpnTier>>;
  setPlugins: React.Dispatch<React.SetStateAction<BrowserPlugin[]>>;
  setMemorySaverMode: React.Dispatch<React.SetStateAction<VortexMemorySaverMode>>;
  setDesktopMode: React.Dispatch<React.SetStateAction<boolean>>;
  setBigScreenMode: React.Dispatch<React.SetStateAction<boolean>>;
  setLowPowerMotion: React.Dispatch<React.SetStateAction<boolean>>;
  setFontScaleMode: React.Dispatch<React.SetStateAction<ScaleMode>>;
  setCustomFontScale: React.Dispatch<React.SetStateAction<number>>;
  setDisplayScaleMode: React.Dispatch<React.SetStateAction<ScaleMode>>;
  setCustomDisplayScale: React.Dispatch<React.SetStateAction<number>>;
  setShowBookmarksBar: React.Dispatch<React.SetStateAction<boolean>>;
  setDevToolsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setLanguage: React.Dispatch<React.SetStateAction<AppLanguage>>;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setReaderModeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setVaultProfile: React.Dispatch<React.SetStateAction<VortexAccountProfile | null>>;
  setLocalAccountNickname: React.Dispatch<React.SetStateAction<string>>;
  setNetCredits: React.Dispatch<React.SetStateAction<NetCreditsState>>;
  showToast: (msg: string) => void;
  executeSearch: (queryText: string, engine?: string, tabIdOverride?: string) => Promise<void>;
  handleChangeFlag: (key: keyof VortexFlags, value: boolean) => void;
  handleClearHistoryWithConfirm: () => Promise<void>;
  handleCloseTab: (id: string) => void;
  handleGoBack: () => void;
  handleGoForward: () => void;
  handleLogin: () => void;
  handleCombinedLogout: () => Promise<void>;
  handleManualSaveNow: () => Promise<void>;
  handleNewTab: () => void;
  handleOpenChromeStore: () => void;
  handleOpenPowerTools: (tab?: PowerToolsTab) => void;
  handleReload: (hardReset?: boolean | unknown) => void;
  handleSleepIdleTabs: () => void;
  handleSwitchWorkspace: (id: WorkspaceId) => void;
  handleToggleBookmarkCurrent: () => void;
  handleToggleHideWallpaper: () => void;
  handleToggleSplitView: () => void;
  handleUpdateTrustFactors: (payload: { backupEmail?: string; regenerateRecovery?: boolean }) => Promise<{ ok: boolean }>;
}

export function useAssistantController(opts: UseAssistantControllerOptions) {
  const {
    language,
    languageRef,
    t,
    tRef,
    effectiveIsOnline,
    activeTab,
    activeTabId,
    tabs,
    bookmarksCount,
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
  } = opts;

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantReplying, setAssistantReplying] = useState(false);
  const [guideModePreference, setGuideModePreference] = useState<'coach' | 'auto'>(() => {
    try {
      return localStorage.getItem('astravex_ai_guide_mode_v1') === 'auto' ? 'auto' : 'coach';
    } catch {
      return 'coach';
    }
  });
  const [activeGuide, setActiveGuide] = useState<{
    steps: GuideStep[];
    index: number;
    fallbackActions?: Array<{ type: string; value: string; secondaryValue?: string; label: string }>;
  } | null>(null);
  const [assistantMessages, setAssistantMessages] = useState<CopilotMessage[]>(() => [
    {
      id: 'welcome-astravex-ai',
      role: 'assistant',
      content: getAssistantWelcomeText(language, false),
      timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG' : undefined, {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);

  useEffect(() => {
    setAssistantMessages((prev) =>
      prev.map((msg) => {
        if (msg.id === 'welcome-astravex-ai') {
          return { ...msg, content: getAssistantWelcomeText(language, false) };
        }
        if (msg.id.startsWith('welcome-')) {
          return { ...msg, content: getAssistantWelcomeText(language, true) };
        }
        return msg;
      })
    );
  }, [language]);

  const handleToggleAssistant = useCallback(() => {
    setAssistantOpen((prev) => !prev);
  }, []);

  const handleClearAssistantMessages = useCallback(() => {
    const langNow = languageRef.current;
    setAssistantMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: getAssistantWelcomeText(langNow, true),
        timestamp: new Date().toLocaleTimeString(langNow === 'ar' ? 'ar-EG' : undefined, {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
  }, [languageRef]);

  const executeAssistantActions = useCallback(
    async (
      rawActions: Array<{ type: string; value: string; secondaryValue?: string; label: string }>
    ): Promise<CopilotExecutedAction[]> => {
      const executed: CopilotExecutedAction[] = [];
      const validPresets: VortexThemePreset[] = [
        'indigo', 'cyan', 'emerald', 'crimson', 'amber', 'midnight',
        'dark', 'oled_black', 'gaming_rgb', 'minimal', 'cyberpunk', 'nature',
      ];
      const validRegions: VortexVpnRegion[] = ['auto', 'de', 'nl', 'us', 'jp', 'uk'];
      const validLangs: AppLanguage[] = [
        'ar', 'en', 'fr', 'es', 'de', 'tr', 'ru', 'zh', 'ja', 'ko', 'pt', 'it',
        'hi', 'id', 'ur', 'fa', 'nl', 'pl', 'uk', 'vi', 'th',
      ];
      const curIsAr = languageRef.current === 'ar';

      for (const act of rawActions) {
        const type = String(act.type || '').trim();
        const val = String(act.value || '').trim();
        const sec = String(act.secondaryValue || '').trim();
        const fallbackLabel = String(act.label || '').trim();

        switch (type) {
          case 'set_dark_mode': {
            const wantDark = val.toLowerCase() !== 'light' && val.toLowerCase() !== 'off';
            setIsDark(wantDark);
            const lbl =
              fallbackLabel ||
              (wantDark
                ? curIsAr ? 'تم تفعيل الوضع الليلي' : 'Dark Mode enabled'
                : curIsAr ? 'تم تفعيل الوضع النهاري' : 'Light Mode enabled');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_theme_preset': {
            const preset = validPresets.includes(val as VortexThemePreset) ? (val as VortexThemePreset) : 'indigo';
            setActiveStoreTheme(null);
            setCustomThemeColors(null);
            setThemePreset(preset);
            const lbl = fallbackLabel || (curIsAr ? `تم تغيير مظهر المتصفح (${preset})` : `Theme updated (${preset})`);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'reset_top_theme': {
            setActiveStoreTheme(null);
            setCustomThemeColors(null);
            setThemePreset('indigo');
            const lbl =
              fallbackLabel || (curIsAr ? 'تمت إعادة الشريط العلوي للثيم الافتراضي' : 'Top bar reset to default theme');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'toggle_wallpaper': {
            const wantHide =
              val.toLowerCase() === 'none' || val.toLowerCase() === 'hide' || val.toLowerCase() === 'off';
            if (wantHide) {
              if (wallpaper !== 'none') {
                lastVisibleWallpaperRef.current = wallpaper;
                try {
                  localStorage.setItem('astravex_last_visible_wallpaper_v1', wallpaper);
                } catch {}
              }
              setWallpaper('none');
              const lbl = fallbackLabel || (curIsAr ? 'تم إخفاء الخلفية' : 'Wallpaper hidden');
              showToast(`${lbl} ✓`);
              executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            } else {
              const restoreWp =
                lastVisibleWallpaperRef.current && lastVisibleWallpaperRef.current !== 'none'
                  ? lastVisibleWallpaperRef.current
                  : DEFAULT_WALLPAPER_URL;
              setWallpaper(restoreWp);
              const lbl = fallbackLabel || (curIsAr ? 'تم إظهار الخلفية' : 'Wallpaper restored');
              showToast(`${lbl} ✓`);
              executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            }
            break;
          }
          case 'set_vpn': {
            const on = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setVpnEnabled(on);
            if (on && sec && validRegions.includes(sec as VortexVpnRegion)) {
              setVpnRegion(sec as VortexVpnRegion);
            }
            const lbl = fallbackLabel || (on ? tRef.current.vpnConnected : tRef.current.vpnDisconnected);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_vpn_tier': {
            const tier: VortexVpnTier = val.toLowerCase() === 'pro' ? 'pro' : 'free';
            setVpnTier(tier);
            setVpnEnabled(true);
            const lbl = fallbackLabel || (tier === 'pro' ? tRef.current.proVpn : tRef.current.freeVpn);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_shield': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setPlugins((prev) =>
              prev.map((p) => (p.id === 'ad-shield' ? { ...p, enabled: wantOn, installed: true } : p))
            );
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم تفعيل درع الحماية وحظر الإعلانات' : 'Ad Shield & tracker blocker enabled'
                : curIsAr ? 'تم إيقاف درع الحماية' : 'Ad Shield disabled');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_game_mode': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            handleChangeFlag('gameMode', wantOn);
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم تفعيل وضع الألعاب' : 'Game Mode enabled'
                : curIsAr ? 'تم إيقاف وضع الألعاب' : 'Game Mode disabled');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_memory_saver': {
            const mode: VortexMemorySaverMode =
              val === 'maximum' || val === 'balanced' || val === 'off' ? val : 'balanced';
            setMemorySaverMode(mode);
            const lbl = fallbackLabel || `${tRef.current.memorySaver}: ${mode}`;
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'sleep_idle_tabs': {
            handleSleepIdleTabs();
            const lbl =
              fallbackLabel ||
              (curIsAr ? 'تم تنويم التبويبات الخاملة لتسريع المتصفح' : 'Slept idle tabs for extra speed');
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_desktop_mode': {
            const isPc = val.toLowerCase() !== 'mobile';
            setDesktopMode(isPc);
            const lbl = fallbackLabel || (isPc ? tRef.current.desktopMode : tRef.current.mobileMode);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_split_view': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            if ((wantOn && !splitTabId) || (!wantOn && splitTabId)) {
              handleToggleSplitView();
            }
            const lbl = fallbackLabel || (wantOn ? tRef.current.splitView : tRef.current.closeSplitView);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_big_screen_mode': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setBigScreenMode(wantOn);
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم تفعيل وضع الشاشة الكبيرة' : 'Big Screen mode enabled'
                : curIsAr ? 'تم إيقاف وضع الشاشة الكبيرة' : 'Big Screen mode disabled');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_low_power_motion': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setLowPowerMotion(wantOn);
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم تفعيل وضع الأداء الخفيف' : 'Low-power motion enabled'
                : curIsAr ? 'تم تفعيل المؤثرات الكاملة' : 'Full animations enabled');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_font_scale': {
            if (val.toLowerCase() === 'auto') {
              setFontScaleMode('auto');
            } else {
              const num = Math.min(175, Math.max(75, Math.round(Number(val) || 115)));
              setFontScaleMode('custom');
              setCustomFontScale(num);
            }
            const lbl = fallbackLabel || (curIsAr ? `تم تعديل حجم الخط (${val}%)` : `Font scale updated (${val}%)`);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_display_scale': {
            if (val.toLowerCase() === 'auto') {
              setDisplayScaleMode('auto');
            } else {
              const num = Math.min(200, Math.max(60, Math.round(Number(val) || 110)));
              setDisplayScaleMode('custom');
              setCustomDisplayScale(num);
            }
            const lbl =
              fallbackLabel || (curIsAr ? `تم تعديل تكبير الشاشة (${val}%)` : `Display scale updated (${val}%)`);
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_bookmarks_bar': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setShowBookmarksBar(wantOn);
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم إظهار شريط المفضلة' : 'Bookmarks bar shown'
                : curIsAr ? 'تم إخفاء شريط المفضلة' : 'Bookmarks bar hidden');
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_devtools': {
            const wantOn = val.toLowerCase() !== 'off' && val.toLowerCase() !== 'false';
            setDevToolsOpen(wantOn);
            const lbl =
              fallbackLabel ||
              (wantOn
                ? curIsAr ? 'تم فتح أدوات المطورين' : 'DevTools opened'
                : curIsAr ? 'تم إغلاق أدوات المطورين' : 'DevTools closed');
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'set_language': {
            const lang = validLangs.includes(val as AppLanguage) ? (val as AppLanguage) : 'ar';
            setLanguage(lang);
            const nextT = getTranslations(lang);
            const lbl = fallbackLabel || `${nextT.languageTitle} (${lang.toUpperCase()})`;
            showToast(`${lbl} ✓`);
            executed.push({ type, label: lbl, category: 'browser', status: 'done' });
            break;
          }
          case 'open_section': {
            const map: Record<string, string> = {
              home: 'astravex://home',
              settings: 'astravex://settings',
              videos: 'astravex://home',
              games: 'astravex://home',
              cloud_gaming: 'astravex://home',
              bookmarks: 'astravex://bookmarks',
              history: 'astravex://history',
              downloads: 'astravex://downloads',
              plugins: 'astravex://plugins',
              code: 'astravex://home',
              flags: 'astravex://flags',
              news: 'astravex://news',
              login: 'https://astravex.login.com',
              cods: 'https://astravex.cods',
            };
            if (val === 'chrome_store') {
              handleOpenChromeStore();
            } else {
              void handleNavigateRef.current(map[val] || 'astravex://home');
            }
            const lbl = fallbackLabel || (curIsAr ? `تم فتح قسم ${val}` : `Opened ${val}`);
            executed.push({ type, label: lbl, category: 'navigation', status: 'done' });
            break;
          }
          case 'open_url': {
            if (/^https?:\/\//i.test(val)) {
              void handleNavigateRef.current(val);
              const lbl = fallbackLabel || (curIsAr ? 'تم فتح الموقع' : 'Opened website');
              executed.push({ type, label: lbl, category: 'navigation', status: 'done' });
            }
            break;
          }
          case 'google_search': {
            if (val) {
              const sTab = sec === 'images' || sec === 'videos' || sec === 'news' ? sec : 'all';
              void executeSearch(val, sTab);
              const lbl =
                fallbackLabel || (curIsAr ? `تم البحث في Google عن: ${val}` : `Searched Google for: ${val}`);
              executed.push({ type, label: lbl, category: 'navigation', status: 'done' });
            }
            break;
          }
          case 'new_tab': {
            handleNewTab();
            executed.push({
              type,
              label: fallbackLabel || tRef.current.newTab,
              category: 'navigation',
              status: 'done',
            });
            break;
          }
          case 'close_current_tab': {
            if (tabs.length > 1) {
              handleCloseTab(activeTabId);
              executed.push({
                type,
                label: fallbackLabel || (curIsAr ? 'تم إغلاق التبويب الحالي' : 'Closed current tab'),
                category: 'navigation',
                status: 'done',
              });
            }
            break;
          }
          case 'reload_page': {
            handleReload(false);
            executed.push({
              type,
              label: fallbackLabel || tRef.current.reload,
              category: 'navigation',
              status: 'done',
            });
            break;
          }
          case 'go_back': {
            handleGoBack();
            executed.push({
              type,
              label: fallbackLabel || tRef.current.back,
              category: 'navigation',
              status: 'done',
            });
            break;
          }
          case 'go_forward': {
            handleGoForward();
            executed.push({
              type,
              label: fallbackLabel || tRef.current.forward,
              category: 'navigation',
              status: 'done',
            });
            break;
          }
          case 'bookmark_current_page': {
            handleToggleBookmarkCurrent();
            executed.push({
              type,
              label: fallbackLabel || tRef.current.bookmarks,
              category: 'navigation',
              status: 'done',
            });
            break;
          }
          case 'clear_history': {
            void handleClearHistoryWithConfirm();
            executed.push({
              type,
              label: fallbackLabel || tRef.current.clearHistory,
              category: 'browser',
              status: 'info',
            });
            break;
          }
          case 'update_account_name': {
            if (val) {
              const token = vaultTokenRef.current;
              if (token) {
                try {
                  const res = await fetch('/api/account/update-profile', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ displayName: val }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok && data?.profile) {
                    setVaultProfile(data.profile);
                    setLocalAccountNickname(val);
                    try {
                      localStorage.setItem('astravex_account_nickname_v1', val);
                    } catch {}
                    const lbl =
                      fallbackLabel ||
                      (curIsAr ? `تم تغيير اسم الحساب إلى: ${val}` : `Account name updated to: ${val}`);
                    showToast(`${lbl} ✓`);
                    executed.push({ type, label: lbl, category: 'account', status: 'done' });
                    break;
                  }
                } catch {}
              }
              setLocalAccountNickname(val);
              try {
                localStorage.setItem('astravex_account_nickname_v1', val);
              } catch {}
              const lbl =
                fallbackLabel ||
                (curIsAr ? `تم حفظ اسم ملفك المحلي: ${val}` : `Local profile name saved: ${val}`);
              showToast(`${lbl} ✓`);
              executed.push({ type, label: lbl, category: 'account', status: 'done' });
            }
            break;
          }
          case 'update_backup_email': {
            if (val && val.includes('@')) {
              const res = await handleUpdateTrustFactors({ backupEmail: val });
              if (res.ok) {
                const lbl =
                  fallbackLabel ||
                  (curIsAr ? 'تم تحديث البريد الاحتياطي للحساب' : 'Backup email updated');
                showToast(`${lbl} ✓`);
                executed.push({ type, label: lbl, category: 'account', status: 'done' });
              } else {
                void handleNavigateRef.current('astravex://settings');
                executed.push({
                  type,
                  label: curIsAr
                    ? 'تم فتح إعدادات الحساب لتسجيل الدخول أولاً'
                    : 'Opened account settings to sign in first',
                  category: 'account',
                  status: 'info',
                });
              }
            }
            break;
          }
          case 'regenerate_recovery_code': {
            const res = await handleUpdateTrustFactors({ regenerateRecovery: true });
            if (res.ok) {
              void handleNavigateRef.current('astravex://settings');
              const lbl =
                fallbackLabel ||
                (curIsAr ? 'تم توليد رمز استرداد جديد للحساب' : 'Generated new account recovery code');
              showToast(`${lbl} ✓`);
              executed.push({ type, label: lbl, category: 'account', status: 'done' });
            } else {
              void handleNavigateRef.current('astravex://settings');
              executed.push({
                type,
                label: curIsAr
                  ? 'تم فتح صفحة الحساب لتسجيل الدخول أولاً'
                  : 'Opened account page to sign in first',
                category: 'account',
                status: 'info',
              });
            }
            break;
          }
          case 'sync_account_now': {
            if (vaultTokenRef.current) {
              await handleManualSaveNow();
              executed.push({
                type,
                label:
                  fallbackLabel || (curIsAr ? 'تم حفظ ومزامنة بيانات الحساب الآن' : 'Account data synced now'),
                category: 'account',
                status: 'done',
              });
            } else {
              void handleNavigateRef.current('astravex://settings');
              executed.push({
                type,
                label: curIsAr
                  ? 'تم فتح إعدادات الحساب لربط المزامنة'
                  : 'Opened account settings to connect sync',
                category: 'account',
                status: 'info',
              });
            }
            break;
          }
          case 'open_account_settings': {
            void handleNavigateRef.current('astravex://settings');
            executed.push({
              type,
              label: fallbackLabel || tRef.current.settings,
              category: 'account',
              status: 'done',
            });
            break;
          }
          case 'sign_in_google': {
            handleLogin();
            executed.push({
              type,
              label:
                fallbackLabel ||
                (curIsAr ? 'تم فتح بوابة astravex.login.com لتسجيل الدخول' : 'Opened Astravex Login portal'),
              category: 'account',
              status: 'done',
            });
            break;
          }
          case 'logout_account': {
            void handleCombinedLogout();
            executed.push({
              type,
              label: fallbackLabel || (curIsAr ? 'تم تسجيل الخروج من الحساب' : 'Signed out'),
              category: 'account',
              status: 'done',
            });
            break;
          }
          case 'open_command_palette': {
            setCommandPaletteOpen(true);
            executed.push({
              type,
              label: fallbackLabel || (curIsAr ? 'تم فتح لوحة الأوامر السريعة (Ctrl+K)' : 'Opened Command Palette (Ctrl+K)'),
              category: 'browser',
              status: 'done',
            });
            break;
          }
          case 'open_reader_mode': {
            setReaderModeOpen(true);
            executed.push({
              type,
              label: fallbackLabel || tRef.current.readerMode,
              category: 'browser',
              status: 'done',
            });
            break;
          }
          case 'switch_workspace': {
            const validWs: WorkspaceId[] = ['general', 'work', 'gaming', 'study', 'dev'];
            const targetWs = validWs.includes(val as WorkspaceId) ? (val as WorkspaceId) : 'general';
            handleSwitchWorkspace(targetWs);
            const wsMeta = ASTRAVEX_WORKSPACES.find((w) => w.id === targetWs);
            const wsLabel = curIsAr ? wsMeta?.labelAr || targetWs : wsMeta?.labelEn || targetWs;
            executed.push({
              type,
              label:
                fallbackLabel || (curIsAr ? `تم الانتقال إلى مساحة عمل: ${wsLabel}` : `Switched workspace to: ${wsLabel}`),
              category: 'browser',
              status: 'done',
            });
            break;
          }
          case 'open_power_tools': {
            const validTabs: PowerToolsTab[] = ['notes', 'focus', 'limiter', 'qr', 'snippets'];
            const targetTab = validTabs.includes(val as PowerToolsTab) ? (val as PowerToolsTab) : 'notes';
            handleOpenPowerTools(targetTab);
            executed.push({
              type,
              label: fallbackLabel || (curIsAr ? 'تم فتح درج الأدوات الخارقة' : 'Opened Power Tools Drawer'),
              category: 'browser',
              status: 'done',
            });
            break;
          }
          case 'toggle_focus_sound': {
            const validSounds: FocusSoundKind[] = ['rain', 'waterfall', 'brown', 'ocean', 'focus432', 'off'];
            const targetSound = validSounds.includes(val as FocusSoundKind) ? (val as FocusSoundKind) : 'rain';
            focusAudioEngine.play(targetSound);
            showToast(
              targetSound === 'off'
                ? curIsAr ? 'تم إيقاف الصوت' : 'Sound stopped'
                : curIsAr ? `تم تشغيل الصوت: ${targetSound} ✓` : `Playing ambient sound: ${targetSound} ✓`
            );
            executed.push({
              type,
              label:
                fallbackLabel ||
                (targetSound === 'off'
                  ? curIsAr ? 'تم إيقاف الصوت' : 'Sound stopped'
                  : curIsAr ? 'تم تشغيل الصوت' : 'Ambient sound started'),
              category: 'browser',
              status: 'done',
            });
            break;
          }
          case 'build_project': {
            break;
          }
          default:
            break;
        }
      }
      return executed;
    },
    [
      activeTabId,
      executeSearch,
      handleChangeFlag,
      handleClearHistoryWithConfirm,
      handleCloseTab,
      handleCombinedLogout,
      handleGoBack,
      handleGoForward,
      handleLogin,
      handleManualSaveNow,
      handleNavigateRef,
      handleNewTab,
      handleOpenChromeStore,
      handleOpenPowerTools,
      handleReload,
      handleSleepIdleTabs,
      handleSwitchWorkspace,
      handleToggleBookmarkCurrent,
      handleToggleSplitView,
      handleUpdateTrustFactors,
      languageRef,
      lastVisibleWallpaperRef,
      setActiveStoreTheme,
      setBigScreenMode,
      setCommandPaletteOpen,
      setCustomDisplayScale,
      setCustomFontScale,
      setCustomThemeColors,
      setDesktopMode,
      setDevToolsOpen,
      setDisplayScaleMode,
      setFontScaleMode,
      setIsDark,
      setLanguage,
      setLocalAccountNickname,
      setLowPowerMotion,
      setMemorySaverMode,
      setPlugins,
      setReaderModeOpen,
      setShowBookmarksBar,
      setThemePreset,
      setVaultProfile,
      setVpnEnabled,
      setVpnRegion,
      setVpnTier,
      setWallpaper,
      showToast,
      splitTabId,
      tRef,
      tabs.length,
      vaultTokenRef,
      wallpaper,
    ]
  );

  const handleSendAssistantMessage = useCallback(
    async (text: string, highThinking: boolean, explicitPageContext?: string) => {
      const clean = text.trim();
      if (!clean || assistantReplying) return;

      const userMsg: CopilotMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: clean,
        timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      const netCheck = checkCanUseNetAi(effectiveIsOnline, 1, language);
      if (!netCheck.ok) {
        setAssistantMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content:
              netCheck.error ||
              (language === 'ar'
                ? 'الذكاء الاصطناعي مرتبط بالإنترنت والرصيد فقط.'
                : 'AI requires an active internet connection and available Net Credits.'),
            timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            isError: true,
          },
        ]);
        return;
      }

      const historySnapshot = assistantMessages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setAssistantMessages((prev) => [...prev, userMsg]);
      setAssistantReplying(true);

      try {
        const accountName = vaultProfile?.displayName || user?.displayName || localAccountNickname || null;
        const browserState = {
          currentTabTitle: activeTab?.title || '',
          currentTabUrl: activeTab?.url || '',
          currentTabMode: activeTab?.mode || 'home',
          openTabsCount: tabs.length,
          bookmarksCount,
          isDark,
          themePreset,
          hasCustomTopTheme: Boolean(activeStoreTheme),
          vpnEnabled,
          vpnRegion,
          vpnTier,
          shieldEnabled,
          gameMode: flags.gameMode,
          memorySaverMode,
          desktopMode,
          splitViewEnabled: Boolean(splitTabId),
          bigScreenMode,
          lowPowerMotion,
          fontScale,
          displayScale,
          showBookmarksBar,
          language,
          accountSignedIn: Boolean(vaultProfile || user),
          accountName,
          accountEmail: vaultProfile?.email || user?.email || null,
          hasBackupEmail: Boolean(vaultProfile?.hasBackupEmail),
          vaultAutoDetected,
        };

        const visibleGuideTargets =
          typeof document !== 'undefined'
            ? Array.from(document.querySelectorAll<HTMLElement>('[data-ax-guide]'))
                .map((el) => el.getAttribute('data-ax-guide'))
                .filter((id): id is string => Boolean(id))
            : [];

        let liveDomExcerpt: any = null;
        if (activeTab?.mode === 'web' && webViewRef.current) {
          try {
            liveDomExcerpt = await Promise.race([
              webViewRef.current.getDomSnapshot(),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 350)),
            ]);
          } catch {
            liveDomExcerpt = null;
          }
        }

        const screenSnapshot = {
          activeTab: {
            id: activeTab?.id || '',
            title: activeTab?.title || '',
            url: activeTab?.url || '',
            mode: activeTab?.mode || 'home',
            canGoBack: Boolean(activeTab?.canGoBack),
            canGoForward: Boolean(activeTab?.canGoForward),
          },
          openTabs: tabs.slice(0, 12).map((tItem) => ({
            title: tItem.title,
            url: tItem.url,
            mode: tItem.mode,
            active: tItem.id === activeTabId,
          })),
          recentActivity: recentActivityRef.current,
          visibleGuideTargets,
          liveDomSummary: liveDomExcerpt
            ? {
                title: liveDomExcerpt.title || '',
                headings: Array.isArray(liveDomExcerpt.headings) ? liveDomExcerpt.headings.slice(0, 8) : [],
                textPreview: String(liveDomExcerpt.text || liveDomExcerpt.excerpt || '').slice(0, 1200),
                linksCount: Number(liveDomExcerpt.linksCount || 0),
              }
            : null,
        };

        const pageContext =
          explicitPageContext ||
          (activeTab?.mode === 'web' && activeTab.webData
            ? language === 'ar'
              ? `العنوان: ${activeTab.webData.title}\nالرابط: ${activeTab.url}\nالوصف: ${activeTab.webData.description}\nمقتطف: ${(activeTab.webData.paragraphs || []).slice(0, 8).join('\n')}`
              : `Title: ${activeTab.webData.title}\nURL: ${activeTab.url}\nDescription: ${activeTab.webData.description}\nExcerpt: ${(activeTab.webData.paragraphs || []).slice(0, 8).join('\n')}`
            : activeTab?.mode === 'search' && activeTab.searchData
            ? language === 'ar'
              ? `بحث Google عن: ${activeTab.searchData.query}\nملخص: ${activeTab.searchData.summary}`
              : `Google search for: ${activeTab.searchData.query}\nSummary: ${activeTab.searchData.summary}`
            : null);

        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Astravex-Client': getOrCreateNetClientId(),
          },
          body: JSON.stringify({
            message: clean,
            history: historySnapshot,
            browserState,
            pageContext,
            screenSnapshot,
            guideModePreference,
            highThinking,
            uiLanguage: language,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.credits) {
          const synced = applyServerCreditsSnapshot(data.credits);
          if (synced) setNetCredits(synced);
        }
        if (!res.ok) {
          throw new Error(
            data?.error ||
              (language === 'ar' ? 'تعذر الحصول على رد من المساعد الذكي' : 'Could not get AI assistant response')
          );
        }

        const guideSteps: GuideStep[] = Array.isArray(data.guideSteps) ? data.guideSteps : [];
        const fallbackActions = Array.isArray(data.fallbackActions) ? data.fallbackActions : [];

        const executedActions =
          Array.isArray(data.actions) && data.actions.length > 0
            ? await executeAssistantActions(data.actions)
            : [];

        if (guideSteps.length > 0) {
          setActiveGuide({
            steps: guideSteps,
            index: 0,
            fallbackActions,
          });
        }

        const aiMsg: CopilotMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: String(
            data.reply || (language === 'ar' ? 'تم تنفيذ طلبك بنجاح!' : 'Request completed successfully!')
          ),
          timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          executedActions: executedActions.length > 0 ? executedActions : undefined,
          guideSteps: guideSteps.length > 0 ? guideSteps : undefined,
          fallbackActions: fallbackActions.length > 0 ? fallbackActions : undefined,
          sources:
            Array.isArray(data.sources) && data.sources.length > 0
              ? data.sources
                  .filter((s: any) => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url))
                  .map((s: any) => ({
                    title: String(s.title || s.url),
                    url: String(s.url),
                  }))
              : undefined,
          suggestions: Array.isArray(data.followUpSuggestions) ? data.followUpSuggestions : undefined,
        };
        setAssistantMessages((prev) => [...prev, aiMsg]);
      } catch (err: any) {
        let friendlyErr = String(
          err?.message ||
            (language === 'ar'
              ? 'حدث خطأ أثناء الاتصال بالمساعد الذكي. حاول مرة أخرى.'
              : 'Error contacting AI assistant. Please try again.')
        );
        const quotaMsg =
          language === 'ar'
            ? 'تم بلوغ الحد المجاني المؤقت لنموذج الذكاء الاصطناعي حالياً. يمكنك استخدام أزرار التحكم المباشر في المتصفح أدناه.'
            : 'Temporary free AI rate limit reached. You can use the direct browser control buttons below.';
        if (friendlyErr.trim().startsWith('{') && friendlyErr.includes('"error"')) {
          try {
            const parsed = JSON.parse(friendlyErr);
            if (parsed?.error?.code === 429 || /RESOURCE_EXHAUSTED|quota/i.test(friendlyErr)) {
              friendlyErr = quotaMsg;
            } else if (parsed?.error?.message) {
              friendlyErr = String(parsed.error.message).slice(0, 220);
            }
          } catch {}
        } else if (/429|RESOURCE_EXHAUSTED|exceeded your current quota/i.test(friendlyErr)) {
          friendlyErr = quotaMsg;
        }
        setAssistantMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: friendlyErr,
            timestamp: new Date().toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            isError: true,
          },
        ]);
      } finally {
        setAssistantReplying(false);
      }
    },
    [
      activeStoreTheme,
      activeTab,
      activeTabId,
      assistantMessages,
      assistantReplying,
      bigScreenMode,
      bookmarksCount,
      desktopMode,
      displayScale,
      effectiveIsOnline,
      executeAssistantActions,
      flags.gameMode,
      fontScale,
      guideModePreference,
      isDark,
      language,
      localAccountNickname,
      lowPowerMotion,
      memorySaverMode,
      recentActivityRef,
      setNetCredits,
      shieldEnabled,
      showBookmarksBar,
      splitTabId,
      tabs,
      themePreset,
      user,
      vaultAutoDetected,
      vaultProfile,
      vpnEnabled,
      vpnRegion,
      vpnTier,
      webViewRef,
    ]
  );

  const handleSummarizeActivePage = useCallback(() => {
    void handleSendAssistantMessage(
      languageRef.current === 'ar'
        ? 'لخّص لي الصفحة المفتوحة حالياً في نقاط بسيطة وواضحة.'
        : 'Summarize the currently open page into clear, concise bullet points.',
      false
    );
  }, [handleSendAssistantMessage, languageRef]);

  const handleTranslateActivePage = useCallback(() => {
    const targetLangName =
      SUPPORTED_LANGUAGES.find((l) => l.code === languageRef.current)?.name || 'English';
    void handleSendAssistantMessage(
      languageRef.current === 'ar'
        ? 'ترجم محتوى الصفحة الحالية إلى العربية بشكل مفهوم وبسيط.'
        : `Translate the content of the current page into clear, natural ${targetLangName}.`,
      false
    );
  }, [handleSendAssistantMessage, languageRef]);

  const handleQuickBrowserCommand = useCallback(
    (command: 'login' | 'toggle_vpn' | 'toggle_theme' | 'hide_wallpaper' | 'settings') => {
      switch (command) {
        case 'login':
          handleLogin();
          break;
        case 'toggle_vpn':
          setVpnEnabled((prev) => {
            const next = !prev;
            showToast(next ? `${t.vpnConnected} ✓` : t.vpnDisconnected);
            return next;
          });
          break;
        case 'toggle_theme':
          setIsDark((prev) => !prev);
          showToast(languageRef.current === 'ar' ? 'تم تبديل المظهر بنجاح ✓' : 'Theme toggled ✓');
          break;
        case 'hide_wallpaper':
          handleToggleHideWallpaper();
          break;
        case 'settings':
          void handleNavigateRef.current('astravex://settings');
          break;
      }
    },
    [handleLogin, handleNavigateRef, handleToggleHideWallpaper, languageRef, setIsDark, setVpnEnabled, showToast, t.vpnConnected, t.vpnDisconnected]
  );

  return {
    assistantOpen,
    setAssistantOpen,
    assistantReplying,
    guideModePreference,
    setGuideModePreference,
    activeGuide,
    setActiveGuide,
    assistantMessages,
    setAssistantMessages,
    handleToggleAssistant,
    handleClearAssistantMessages,
    executeAssistantActions,
    handleSendAssistantMessage,
    handleSummarizeActivePage,
    handleTranslateActivePage,
    handleQuickBrowserCommand,
  };
}
