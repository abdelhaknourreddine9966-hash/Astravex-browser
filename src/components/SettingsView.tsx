import React, { useEffect, useRef, useState } from 'react';
import {
  Settings as SettingsIcon,
  Shield,
  Palette,
  Moon,
  Sun,
  KeyRound,
  CheckCircle2,
  LogIn,
  Image as ImageIcon,
  Puzzle,
  Check,
  Cpu,
  FlaskConical,
  Save,
  Eye,
  EyeOff,
  Monitor,
  Globe,
  LogOut,
  AlertTriangle,
  Cloud,
  Copy,
  RefreshCw,
  Mail,
  ShieldCheck,
  Zap,
  MonitorDown,
  Smartphone,
  ExternalLink,
  Lock,
  MoonStar,
  Sparkles,
  Type,
  SlidersHorizontal,
  Search,
  Loader2,
  BatteryCharging,
  Heart,
  Plus,
  Maximize2,
  Upload,
  Layers,
  RotateCcw,
  Download,
  Flame,
  Star,
} from 'lucide-react';
import { PcSmartImage } from './PcSmartImage';
import type { User } from 'firebase/auth';
import { GOOGLE_CUSTOM_CLIENT_ID } from '../lib/appHelpers';
import {
  VortexThemePreset,
  VortexSplitMode,
  VortexMemorySaverMode,
  HardwareDiagnosticInfo,
  VortexAccountProfile,
  AppLanguage,
  PlatformProfile,
  VortexVpnRegion,
  VortexVpnTier,
  ScaleMode,
  PermissionKind,
  PermissionPolicy,
  VortexPermissionsConfig,
  VortexCustomThemeItem,
  StoreThemeItem,
  ThemeStoreCategory,
  ThemePermissions,
  OmniboxSize,
  SearchEngineProvider,
  SEARCH_ENGINE_PROVIDERS,
  ASTRAVEX_WEBCORE_VERSION,
  ASTRAVEX_CHROMIUM_DEFAULT_VERSION,
  AstravexHostEngineChoice,
  MOZILLA_GECKO_DEFAULT_VERSION,
  AstravexEngineConfig,
  AstravexStudioConfig,
  StudioStartupMode,
} from '../types';
import { normalizeStartupUrl } from '../lib/studioEngine';
import { VORTEX_THEME_PRESETS, VORTEX_THEME_STORE_FEATURED, VORTEX_WALLPAPERS } from '../data/themes';
import { computeDeviceSpeedProfile } from '../lib/deviceFingerprint';
import { SUPPORTED_LANGUAGES, getLanguageDir, getTranslations } from '../lib/i18n';
import { getPermissionMeta } from './PermissionPromptModal';
import {
  WEBVIEW2_PACKAGE_META,
  detectNativeBridgeRuntime,
} from '../lib/browserBridge';

interface SettingsViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  themePreset: VortexThemePreset;
  onChangeThemePreset: (preset: VortexThemePreset) => void;
  wallpaper: string;
  onChangeWallpaper: (url: string) => void;
  splitMode: VortexSplitMode;
  onChangeSplitMode: (mode: VortexSplitMode) => void;
  onOpenChromeStore: () => void;
  onNavigateHome: () => void;
  user: User | null;
  onLogin: () => void;
  hardwareInfo: HardwareDiagnosticInfo | null;
  currentIp: string;
  currentSubnet?: string;
  webglAcceleration: boolean;
  onToggleWebglAcceleration: () => void;
  onOpenFlags: () => void;
  onDownloadTauriDesktop?: () => void;
  onDownloadChromeExtension?: () => void;
  vaultProfile: VortexAccountProfile | null;
  vaultAutoDetected: boolean;
  lastRecoveryCode?: string | null;
  onDismissRecoveryCode?: () => void;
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
  language?: AppLanguage;
  onChangeLanguage?: (lang: AppLanguage) => void;
  platformProfile?: PlatformProfile;
  desktopMode?: boolean;
  onToggleDesktopMode?: () => void;
  onNavigateUrl?: (url: string, title?: string, favicon?: string) => void;
  vpnEnabled?: boolean;
  vpnRegion?: VortexVpnRegion;
  vpnTier?: VortexVpnTier;
  onToggleVpn?: () => void;
  onChangeVpnRegion?: (region: VortexVpnRegion) => void;
  onChangeVpnTier?: (tier: VortexVpnTier) => void;
  memorySaverMode?: VortexMemorySaverMode;
  onChangeMemorySaverMode?: (mode: VortexMemorySaverMode) => void;
  onSleepIdleTabs?: () => void;
  fontScaleMode?: ScaleMode;
  onChangeFontScaleMode?: (mode: ScaleMode) => void;
  fontScale?: number;
  customFontScale?: number;
  onChangeCustomFontScale?: (val: number) => void;
  displayScaleMode?: ScaleMode;
  onChangeDisplayScaleMode?: (mode: ScaleMode) => void;
  displayScale?: number;
  customDisplayScale?: number;
  onChangeCustomDisplayScale?: (val: number) => void;
  lowPowerMotion?: boolean;
  onToggleLowPowerMotion?: () => void;
  smartPerformance?: boolean;
  isWeakDevice?: boolean;
  onToggleSmartPerformance?: () => void;
  permissionPolicies?: VortexPermissionsConfig;
  onChangePermissionPolicy?: (kind: PermissionKind, policy: PermissionPolicy) => void;
  onTestPermissionPrompt?: (kind: PermissionKind) => void;
  onApplyStoreTheme?: (theme: {
    preset: VortexThemePreset;
    isDark?: boolean;
    wallpaper?: string;
    name?: string;
    storeTheme?: StoreThemeItem | null;
  }) => void;
  activeStoreThemeId?: string | null;
  pwaInstallable?: boolean;
  isInstalledPwa?: boolean;
  onInstallPwa?: () => void;
  onToggleFullscreen?: () => void;
  animatedWallpaper?: boolean;
  onToggleAnimatedWallpaper?: () => void;
  transparencyLevel?: number;
  onChangeTransparencyLevel?: (val: number) => void;
  glassBlurEnabled?: boolean;
  onToggleGlassBlur?: () => void;
  themePermissions?: ThemePermissions;
  onUpdateThemePermissions?: (patch: Partial<ThemePermissions>) => void;
  onGrantAllThemePermissions?: () => void;
  onResetThemeToDefaults?: () => void;
  activeStoreTheme?: StoreThemeItem | null;
  customThemeColors?: {
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  };
  onUpdateCustomThemeColors?: (patch: {
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  }) => void;
  bigScreenMode?: boolean;
  onToggleBigScreenMode?: () => void;
  omniboxSize?: OmniboxSize;
  onChangeOmniboxSize?: (size: OmniboxSize) => void;
  searchEngine?: SearchEngineProvider;
  onChangeSearchEngine?: (provider: SearchEngineProvider) => void;
  engineConfig?: AstravexEngineConfig;
  hostEngineChoice?: AstravexHostEngineChoice | null;
  chromiumInfo?: { version: string; live: boolean } | null;
  onSelectHostEngine?: (choice: AstravexHostEngineChoice, options?: { triggerInstaller?: boolean }) => void;
  onOpenEngineSetup?: () => void;
  studioConfig?: AstravexStudioConfig;
  onChangeStudioConfig?: (patch: Partial<AstravexStudioConfig>) => void;
  openTabUrls?: string[];
  onOpenCustomize?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  isDark,
  onToggleTheme,
  themePreset,
  onChangeThemePreset,
  wallpaper,
  onChangeWallpaper,
  splitMode,
  onChangeSplitMode,
  onOpenChromeStore,
  onNavigateHome,
  user,
  onLogin,
  hardwareInfo,
  currentIp,
  currentSubnet,
  webglAcceleration,
  onToggleWebglAcceleration,
  onOpenFlags,
  onDownloadTauriDesktop,
  onDownloadChromeExtension,
  vaultProfile,
  vaultAutoDetected,
  lastRecoveryCode,
  onDismissRecoveryCode,
  onVaultRegister,
  onVaultLogin,
  onVaultRecover,
  onUpdateTrustFactors,
  onVaultLogout,
  onManualSaveNow,
  onRevealCredentials,
  language = 'en',
  onChangeLanguage,
  platformProfile,
  desktopMode = true,
  onToggleDesktopMode,
  onNavigateUrl,
  vpnEnabled = true,
  vpnRegion = 'auto',
  vpnTier = 'free',
  onToggleVpn,
  onChangeVpnRegion,
  onChangeVpnTier,
  memorySaverMode = 'balanced',
  onChangeMemorySaverMode,
  onSleepIdleTabs,
  fontScaleMode = 'auto',
  onChangeFontScaleMode,
  fontScale = 100,
  customFontScale = 100,
  onChangeCustomFontScale,
  displayScaleMode = 'auto',
  onChangeDisplayScaleMode,
  displayScale = 100,
  customDisplayScale = 100,
  onChangeCustomDisplayScale,
  lowPowerMotion = false,
  onToggleLowPowerMotion,
  smartPerformance = true,
  isWeakDevice = false,
  onToggleSmartPerformance,
  permissionPolicies,
  onChangePermissionPolicy,
  onTestPermissionPrompt,
  onApplyStoreTheme,
  activeStoreThemeId,
  pwaInstallable,
  isInstalledPwa,
  onInstallPwa,
  onToggleFullscreen,
  animatedWallpaper = false,
  onToggleAnimatedWallpaper,
  transparencyLevel = 0,
  onChangeTransparencyLevel,
  glassBlurEnabled = true,
  onToggleGlassBlur,
  themePermissions = {
    allowWallpaperChange: true,
    allowAnimatedWallpaper: true,
    allowTransparency: true,
    allowBlur: true,
    allowCustomAccent: true,
    allowReset: true,
  },
  onUpdateThemePermissions,
  onGrantAllThemePermissions,
  onResetThemeToDefaults,
  activeStoreTheme,
  customThemeColors,
  onUpdateCustomThemeColors,
  bigScreenMode = true,
  onToggleBigScreenMode,
  omniboxSize = 'wide',
  onChangeOmniboxSize,
  searchEngine = 'astravex',
  onChangeSearchEngine,
  engineConfig,
  hostEngineChoice = null,
  chromiumInfo = null,
  onSelectHostEngine,
  onOpenEngineSetup,
  studioConfig,
  onChangeStudioConfig,
  openTabUrls,
  onOpenCustomize,
}) => {
  const t = getTranslations(language);
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const deviceSpeed = computeDeviceSpeedProfile(hardwareInfo);
  const [gsiStatus, setGsiStatus] = useState<string>('');
  const [startupUrlDraft, setStartupUrlDraft] = useState<string>('');
  const [startupUrlError, setStartupUrlError] = useState<string>('');
  const [customWallpaperInput, setCustomWallpaperInput] = useState(
    wallpaper.startsWith('http') ? wallpaper : ''
  );
  const [themeSearchQuery, setThemeSearchQuery] = useState('');
  const [themeSearchResults, setThemeSearchResults] = useState<VortexCustomThemeItem[]>([]);
  const [themeSearching, setThemeSearching] = useState(false);

  // 1080-Theme Store (Paginated 24/page + Categories including Anime + Community Publish)
  const [storeCategory, setStoreCategory] = useState<ThemeStoreCategory>('all');
  const [storeThemes, setStoreThemes] = useState<StoreThemeItem[]>([]);
  const [storeCategoriesMeta, setStoreCategoriesMeta] = useState<
    Array<{ id: ThemeStoreCategory; label: string; count: number }>
  >([]);
  const [storePage, setStorePage] = useState(1);
  const [storeTotalPages, setStoreTotalPages] = useState(45);
  const [storeTotalCount, setStoreTotalCount] = useState(1080);
  const [storeLoading, setStoreLoading] = useState(false);
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [pubName, setPubName] = useState('');
  const [pubAuthor, setPubAuthor] = useState('');
  const [pubCategory, setPubCategory] = useState<Exclude<ThemeStoreCategory, 'all'>>('anime');
  const [pubIsDark, setPubIsDark] = useState(true);
  const [pubBgHex, setPubBgHex] = useState('#0d081d');
  const [pubSurfaceHex, setPubSurfaceHex] = useState('#181130');
  const [pubPrimaryHex, setPubPrimaryHex] = useState('#ec4899');
  const [pubSecondaryHex, setPubSecondaryHex] = useState('#22d3ee');
  const [pubWallpaperUrl, setPubWallpaperUrl] = useState('gradient:aurora');
  const [pubAnimatedWallpaper, setPubAnimatedWallpaper] = useState(true);
  const [pubTransparencyLevel, setPubTransparencyLevel] = useState(25);
  const [pubDesc, setPubDesc] = useState('');
  const [pubBusy, setPubBusy] = useState(false);
  const [pubNotice, setPubNotice] = useState<string | null>(null);
  const [standaloneSiteUrl, setStandaloneSiteUrl] = useState('');

  // Mozilla Firefox Themes (AMO .xpi) Store & Local .xpi Theme Installer
  interface FirefoxAmoThemeEntry {
    id: string;
    slug?: string;
    name: string;
    version: string;
    rating: string;
    users: string;
    description: string;
    amoUrl: string;
    previewUrl?: string;
    icon?: string;
    xpiUrl?: string;
    author: string;
    source: 'amo' | 'xpi';
  }
  const [fxThemeQuery, setFxThemeQuery] = useState('');
  const [fxThemes, setFxThemes] = useState<FirefoxAmoThemeEntry[]>([]);
  const [fxThemesLoading, setFxThemesLoading] = useState(false);
  const [fxThemesLive, setFxThemesLive] = useState(true);
  const [fxThemesTotal, setFxThemesTotal] = useState(0);
  const [fxThemesPage, setFxThemesPage] = useState(1);
  const [fxInstallingId, setFxInstallingId] = useState<string | null>(null);
  const [fxThemeNotice, setFxThemeNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fxXpiFileInputRef = useRef<HTMLInputElement>(null);

  const loadMozillaFirefoxThemes = async (qStr: string, pageNum = 1) => {
    setFxThemesLoading(true);
    try {
      const params = new URLSearchParams({
        q: qStr.trim(),
        page: String(pageNum),
        sort: qStr.trim() ? 'relevance' : 'users',
      });
      const res = await fetch(`/api/themes/mozilla?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.items)) {
        setFxThemes(data.items);
        setFxThemesLive(Boolean(data.live));
        setFxThemesTotal(Number(data.total || data.items.length));
        setFxThemesPage(Number(data.page || pageNum));
      }
    } catch {
      setFxThemesLive(false);
    } finally {
      setFxThemesLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadMozillaFirefoxThemes(fxThemeQuery, fxThemesPage);
    }, fxThemeQuery.trim() ? 260 : 40);
    return () => window.clearTimeout(timer);
  }, [fxThemeQuery, fxThemesPage]);

  const handleInstallFirefoxAmoTheme = async (fxItem: FirefoxAmoThemeEntry) => {
    if (!fxItem.xpiUrl) {
      setFxThemeNotice({
        ok: false,
        text: isAr ? 'لا يتوفر رابط .xpi مباشر لهذا الثيم.' : 'No direct .xpi download URL available for this theme.',
      });
      return;
    }
    setFxInstallingId(fxItem.id);
    setFxThemeNotice(null);
    try {
      const res = await fetch('/api/themes/install-xpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          xpiUrl: fxItem.xpiUrl,
          id: fxItem.id,
          name: fxItem.name,
          author: fxItem.author,
          description: fxItem.description,
          previewUrl: fxItem.previewUrl || fxItem.icon,
          amoUrl: fxItem.amoUrl,
          version: fxItem.version,
          users: fxItem.users,
          rating: fxItem.rating,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.theme) {
        const installed = data.theme as StoreThemeItem;
        setFxThemeNotice({
          ok: true,
          text:
            language === 'ar'
              ? `تم تحميل وتفكيك حزمة .xpi وتطبيق ثيم Firefox "${installed.name}" بنجاح!`
              : `Installed & applied Firefox .xpi theme "${installed.name}"!`,
        });
        onApplyStoreTheme?.({
          preset: installed.preset,
          name: installed.name,
          storeTheme: installed,
        });
        void loadThemeStorePage(storeCategory, storePage, themeSearchQuery);
      } else {
        setFxThemeNotice({
          ok: false,
          text: data?.error || (isAr ? 'تعذر تثبيت ثيم Firefox (.xpi)' : 'Failed to install Firefox (.xpi) theme'),
        });
      }
    } catch {
      setFxThemeNotice({
        ok: false,
        text: isAr ? 'تعذر الاتصال بالخادم لتثبيت ثيم .xpi' : 'Could not reach server to install .xpi theme',
      });
    } finally {
      setFxInstallingId(null);
    }
  };

  const handleUploadLocalThemeXpi = (file: File) => {
    if (!file) return;
    setFxInstallingId('__upload__');
    setFxThemeNotice(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const raw = typeof reader.result === 'string' ? reader.result : '';
        const res = await fetch('/api/themes/install-xpi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileBase64: raw,
            filename: file.name,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.theme) {
          const installed = data.theme as StoreThemeItem;
          setFxThemeNotice({
            ok: true,
            text:
              language === 'ar'
                ? `تم تثبيت ملف الثيم المحلي "${installed.name}" (.xpi) وتطبيقه مباشرة!`
                : `Installed local Firefox .xpi theme "${installed.name}"!`,
          });
          onApplyStoreTheme?.({
            preset: installed.preset,
            name: installed.name,
            storeTheme: installed,
          });
          setStoreCategory('firefox');
          setStorePage(1);
          void loadThemeStorePage('firefox', 1, '');
        } else {
          setFxThemeNotice({
            ok: false,
            text: data?.error || (isAr ? 'ملف .xpi غير صالح كثيم Firefox' : 'Invalid Firefox theme .xpi file'),
          });
        }
      } catch {
        setFxThemeNotice({
          ok: false,
          text: isAr ? 'تعذر قراءة أو رفع ملف .xpi' : 'Failed to read or upload .xpi file',
        });
      } finally {
        setFxInstallingId(null);
      }
    };
    reader.onerror = () => {
      setFxInstallingId(null);
      setFxThemeNotice({
        ok: false,
        text: isAr ? 'تعذر قراءة الملف من الجهاز' : 'Failed to read file from device',
      });
    };
    reader.readAsDataURL(file);
  };

  const readImageFileToDataUrl = (file: File, onReady: (dataUrl: string) => void) => {
    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      if (isGif || raw.length <= 300_000) {
        if (raw.length <= 340_000) {
          onReady(raw);
          return;
        }
      }
      // Compress large images onto a compact canvas so it stores & publishes instantaneously
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 1280;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            onReady(canvas.toDataURL('image/jpeg', 0.78));
            return;
          }
        } catch {}
        onReady(raw.slice(0, 340_000));
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const loadThemeStorePage = async (cat: ThemeStoreCategory, pageNum: number, qStr: string) => {
    setStoreLoading(true);
    try {
      const params = new URLSearchParams({
        category: cat,
        page: String(pageNum),
        limit: '24',
        q: qStr.trim(),
      });
      const res = await fetch(`/api/themes/store?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.themes)) {
        setStoreThemes(data.themes);
        setStorePage(Number(data.page || pageNum));
        setStoreTotalPages(Number(data.totalPages || 1));
        setStoreTotalCount(Number(data.catalogSize || data.total || 1080));
        if (Array.isArray(data.categories)) {
          setStoreCategoriesMeta(data.categories);
        }
      }
    } catch {
      // silent transient error
    } finally {
      setStoreLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadThemeStorePage(storeCategory, storePage, themeSearchQuery);
    }, themeSearchQuery.trim() ? 220 : 20);
    return () => window.clearTimeout(timer);
  }, [storeCategory, storePage, themeSearchQuery]);

  const handlePublishTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubName.trim()) return;
    setPubBusy(true);
    setPubNotice(null);
    try {
      const res = await fetch('/api/themes/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: pubName.trim(),
          author: pubAuthor.trim() || (isAr ? 'مستخدم Astravex' : 'Astravex User'),
          category: pubCategory,
          isDark: pubIsDark,
          bgHex: pubBgHex,
          surfaceHex: pubSurfaceHex,
          primaryColor: pubPrimaryHex,
          accentSecondary: pubSecondaryHex,
          wallpaperUrl: pubWallpaperUrl.trim() || 'gradient:aurora',
          animatedWallpaper: pubAnimatedWallpaper,
          transparencyLevel: pubTransparencyLevel,
          permissions: {
            allowWallpaperChange: true,
            allowAnimatedWallpaper: true,
            allowTransparency: true,
            allowBlur: true,
            allowCustomAccent: true,
            allowReset: true,
          },
          description: pubDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.theme) {
        const created = data.theme as StoreThemeItem;
        setPubNotice(
          isAr
            ? `تم نشر "${created.name}" في المتجر (${data.totalCatalog} ثيم)!`
            : `Published "${created.name}" to the Theme Store (${data.totalCatalog} themes)!`
        );
        setPubName('');
        setPubDesc('');
        setShowPublishForm(false);
        setStoreCategory('community');
        setStorePage(1);
        void loadThemeStorePage('community', 1, '');
        onApplyStoreTheme?.({
          preset: created.preset,
          name: created.name,
          storeTheme: created,
        });
      } else {
        setPubNotice(data?.error || (isAr ? 'تعذر نشر الثيم' : 'Failed to publish theme'));
      }
    } catch {
      setPubNotice(isAr ? 'تعذر الاتصال بالمتجر لنشر الثيم' : 'Could not reach Theme Store to publish');
    } finally {
      setPubBusy(false);
    }
  };

  const handleLikeStoreTheme = async (themeId: string) => {
    setStoreThemes((prev) =>
      prev.map((item) => (item.id === themeId ? { ...item, likes: item.likes + 1 } : item))
    );
    try {
      await fetch('/api/themes/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: themeId }),
      });
    } catch {}
  };

  const handleSearchOnlineThemes = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = themeSearchQuery.trim() || 'cyberpunk minimal dark';
    setThemeSearching(true);
    try {
      const res = await fetch(`/api/themes/search?q=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.themes)) {
        setThemeSearchResults(data.themes);
      } else if (Array.isArray(data?.items)) {
        setThemeSearchResults(data.items);
      }
    } catch {
      // silent transient error
    } finally {
      setThemeSearching(false);
    }
  };

  // Vault Multi-Factor Trust State
  const [authTab, setAuthTab] = useState<'register' | 'login' | 'recover'>('register');
  const [vaultEmail, setVaultEmail] = useState('');
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultName, setVaultName] = useState('');
  const [vaultBackupEmail, setVaultBackupEmail] = useState('');
  const [vaultRecoveryPhrase, setVaultRecoveryPhrase] = useState('');
  const [vaultNewPassword, setVaultNewPassword] = useState('');
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [editBackupEmail, setEditBackupEmail] = useState('');
  const [trustNotice, setTrustNotice] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [revealedCreds, setRevealedCreds] = useState<{ email: string; password: string } | null>(
    null
  );
  const [bookmarkletCopied, setBookmarkletCopied] = useState(false);

  const safeLiteBookmarklet =
    "javascript:(()=>{document.querySelectorAll('video,audio').forEach(m=>{try{m.pause();m.autoplay=false;}catch{}});document.querySelectorAll('img,iframe').forEach(el=>{if(!el.loading)el.loading='lazy';});if(!document.getElementById('vortex-lite-style')){const s=document.createElement('style');s.id='vortex-lite-style';s.textContent='*,*::before,*::after{animation:none!important;transition:none!important;}';document.head.appendChild(s);}})();";

  const handleGoogleIdentityPrompt = () => {
    onLogin();
  };

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    setTrustNotice(null);
    setVaultBusy(true);
    try {
      if (authTab === 'register') {
        const res = await onVaultRegister(
          vaultEmail,
          vaultPassword,
          vaultName,
          vaultBackupEmail.trim() || undefined,
          vaultRecoveryPhrase.trim() || undefined
        );
        if (!res.ok) {
          setVaultError(res.error || (isAr ? 'تعذر إتمام التسجيل' : 'Could not complete registration'));
        } else {
          setVaultPassword('');
          setVaultRecoveryPhrase('');
        }
      } else if (authTab === 'login') {
        const res = await onVaultLogin(vaultEmail, vaultPassword, {
          recoveryPhrase: vaultRecoveryPhrase.trim() || undefined,
          backupEmail: vaultBackupEmail.trim() || undefined,
        });
        if (!res.ok) {
          if (res.requiresStepUp) setStepUpRequired(true);
          setVaultError(res.error || (isAr ? 'تعذر تسجيل الدخول' : 'Sign in failed'));
        } else {
          setVaultPassword('');
          setVaultRecoveryPhrase('');
          setStepUpRequired(false);
        }
      } else {
        const res = await onVaultRecover({
          email: vaultEmail,
          recoveryPhrase: vaultRecoveryPhrase.trim() || undefined,
          backupEmail: vaultBackupEmail.trim() || undefined,
          newPassword: vaultNewPassword.trim() || undefined,
        });
        if (!res.ok) {
          setVaultError(res.error || (isAr ? 'تعذر استرداد الحساب' : 'Account recovery failed'));
        } else {
          setVaultRecoveryPhrase('');
          setVaultNewPassword('');
          setTrustNotice(
            isAr
              ? 'تم التحقق من هويتك وإضافة هذا الجهاز والشبكة إلى الثقة بنجاح.'
              : 'Identity verified and this device & network were added to your trusted list.'
          );
        }
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleToggleReveal = async () => {
    if (revealedCreds) {
      setRevealedCreds(null);
      return;
    }
    const creds = await onRevealCredentials();
    if (creds) setRevealedCreds(creds);
  };

  return (
    <div
      dir={dir}
      className={`flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'vortex-ambient-mesh-dark text-slate-100' : 'vortex-ambient-mesh-light text-slate-900'
      }`}
    >
      <div className="max-w-[1520px] mx-auto w-full space-y-6">
        <div className={`flex items-center justify-between flex-wrap gap-3 pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-300/70'}`}>
          <div className="space-y-1">
            <div className={`flex items-center gap-2 text-xs font-semibold ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
              <SettingsIcon className="w-4 h-4" />
              <span dir="ltr">astravex://settings</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t.settingsTitle}
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenFlags}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                isDark
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-amber-500/12 border-amber-500/35 text-amber-800 hover:bg-amber-500/20'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span dir="ltr">astravex://flags</span>
            </button>
            <button
              onClick={onNavigateHome}
              className={`astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                isDark ? 'text-slate-200' : 'text-slate-800'
              }`}
            >
              {t.home}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 pb-8">
          {/* Multi-Language Browser Switcher Card */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Globe className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                <div>
                  <h3 className="text-sm font-bold">{t.languageTitle}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{t.languageDesc}</p>
                </div>
              </div>
              <span className={`text-xs font-mono font-bold uppercase ${isDark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                {language} · {dir.toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SUPPORTED_LANGUAGES.map((langOpt) => {
                const active = language === langOpt.code;
                return (
                  <button
                    key={langOpt.code}
                    type="button"
                    onClick={() => onChangeLanguage?.(langOpt.code)}
                    className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? isDark
                          ? 'border-indigo-400 bg-indigo-500/18 ring-1 ring-indigo-400/45 text-white'
                          : 'border-indigo-500 bg-indigo-500/12 ring-1 ring-indigo-400/45 text-indigo-950'
                        : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-800'}`
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{langOpt.nativeName}</div>
                      <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{langOpt.name}</div>
                    </div>
                    {active && <Check className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Startup & Launch Behavior Settings */}
          {studioConfig && onChangeStudioConfig && (
            <div
              id="startup-settings-card"
              className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
                isDark ? 'border-white/12' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <Zap className={`w-5 h-5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                  <div>
                    <h3 className="text-sm font-bold">
                      {isAr ? 'إعدادات بدء التشغيل (On Startup)' : 'On Startup & Launch'}
                    </h3>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {isAr
                        ? 'تحكم فيما يفتحه المتصفح تلقائياً عند التشغيل وحماية إغلاق التبويبات'
                        : 'Choose what opens when Astravex starts and tab close protection'}
                    </p>
                  </div>
                </div>
                {onOpenCustomize && (
                  <button
                    type="button"
                    onClick={onOpenCustomize}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      isDark
                        ? 'bg-sky-500/12 border-sky-400/30 text-sky-300 hover:bg-sky-500/20'
                        : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isAr ? 'الأشكال والمؤثرات' : 'Shapes & FX Studio'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'continue',
                      titleAr: 'متابعة من حيث توقفت',
                      titleEn: 'Continue where you left off',
                      descAr: 'استعادة كل التبويبات المفتوحة من الجلسة السابقة',
                      descEn: 'Reopen all tabs from your last browsing session',
                    },
                    {
                      id: 'new_tab',
                      titleAr: 'فتح صفحة البداية دائماً',
                      titleEn: 'Open New Tab page',
                      descAr: 'بدء سريع بصفحة بداية نظيفة في كل مرة',
                      descEn: 'Start cleanly on the Astravex Home page every launch',
                    },
                    {
                      id: 'custom_pages',
                      titleAr: 'فتح صفحات محددة',
                      titleEn: 'Open specific pages',
                      descAr: 'تشغيل قائمة المواقع التي تختارها تلقائياً',
                      descEn: 'Automatically launch your chosen startup URLs',
                    },
                  ] as Array<{ id: StudioStartupMode; titleAr: string; titleEn: string; descAr: string; descEn: string }>
                ).map((opt) => {
                  const active = (studioConfig.startupMode || 'continue') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ startupMode: opt.id })}
                      className={`p-3.5 rounded-xl border text-start cursor-pointer transition-colors space-y-1 ${
                        active
                          ? isDark
                            ? 'border-emerald-400 bg-emerald-500/15 text-emerald-100'
                            : 'border-emerald-600 bg-emerald-50 text-emerald-950'
                          : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{isAr ? opt.titleAr : opt.titleEn}</span>
                        {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                      </div>
                      <p className={`text-[11px] leading-snug ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAr ? opt.descAr : opt.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {studioConfig.startupMode === 'custom_pages' && (
                <div className={`pt-3 border-t space-y-3 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={startupUrlDraft}
                      onChange={(e) => {
                        setStartupUrlDraft(e.target.value);
                        if (startupUrlError) setStartupUrlError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const normalized = normalizeStartupUrl(startupUrlDraft);
                          if (!normalized) {
                            setStartupUrlError(isAr ? 'أدخل رابطاً صالحاً مثل google.com أو https://...' : 'Enter a valid URL like google.com');
                            return;
                          }
                          const existing = studioConfig.startupUrls || [];
                          if (!existing.includes(normalized) && existing.length < 10) {
                            onChangeStudioConfig({ startupUrls: [...existing, normalized] });
                          }
                          setStartupUrlDraft('');
                        }
                      }}
                      placeholder={isAr ? 'مثال: google.com أو https://www.geo-fs.com' : 'e.g. google.com or https://www.geo-fs.com'}
                      dir="ltr"
                      className="astravex-app-input flex-1 min-w-0 sm:min-w-[220px] rounded-xl px-3 py-2 text-xs font-medium outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const normalized = normalizeStartupUrl(startupUrlDraft);
                        if (!normalized) {
                          setStartupUrlError(isAr ? 'أدخل رابطاً صالحاً مثل google.com أو https://...' : 'Enter a valid URL like google.com');
                          return;
                        }
                        const existing = studioConfig.startupUrls || [];
                        if (!existing.includes(normalized) && existing.length < 10) {
                          onChangeStudioConfig({ startupUrls: [...existing, normalized] });
                        }
                        setStartupUrlDraft('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إضافة صفحة' : 'Add Page'}</span>
                    </button>
                    {openTabUrls && openTabUrls.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const unique = Array.from(
                            new Set(openTabUrls.map(normalizeStartupUrl).filter((u): u is string => Boolean(u)))
                          ).slice(0, 10);
                          if (unique.length > 0) {
                            onChangeStudioConfig({ startupUrls: unique });
                          }
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                          isDark
                            ? 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                            : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                        }`}
                      >
                        {isAr ? 'استخدام التبويبات المفتوحة حالياً' : 'Use Current Pages'}
                      </button>
                    )}
                  </div>
                  {startupUrlError && (
                    <p className="text-[11px] font-semibold text-rose-500">{startupUrlError}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Google', url: 'https://www.google.com' },
                      { label: 'YouTube', url: 'https://www.youtube.com' },
                      { label: 'GeoFS', url: 'https://www.geo-fs.com' },
                      { label: 'GitHub', url: 'https://github.com' },
                    ].map((quick) => (
                      <button
                        key={quick.url}
                        type="button"
                        onClick={() => {
                          const existing = studioConfig.startupUrls || [];
                          if (!existing.includes(quick.url) && existing.length < 10) {
                            onChangeStudioConfig({ startupUrls: [...existing, quick.url] });
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isDark
                            ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        + {quick.label}
                      </button>
                    ))}
                  </div>
                  <div className="divide-y divide-slate-200/60 dark:divide-white/10 rounded-xl border border-slate-200/70 dark:border-white/10 overflow-hidden">
                    {(studioConfig.startupUrls || []).length === 0 ? (
                      <div className="px-3 py-2.5 text-xs opacity-65">
                        {isAr ? 'لا توجد صفحات مضافة بعد — أضف رابطاً أعلاه.' : 'No startup pages added yet.'}
                      </div>
                    ) : (
                      (studioConfig.startupUrls || []).map((su) => (
                        <div key={su} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <span className="font-mono truncate" dir="ltr">
                            {su}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeStudioConfig({
                                startupUrls: (studioConfig.startupUrls || []).filter((x) => x !== su),
                              })
                            }
                            className="text-rose-500 hover:underline text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            {isAr ? 'حذف' : 'Remove'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className={`grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                {(
                  [
                    {
                      key: 'startupRestorePinned' as const,
                      ar: 'الاحتفاظ بالتبويبات المثبتة عند البدء',
                      en: 'Keep pinned tabs on startup',
                    },
                    {
                      key: 'startupAutoFocusOmnibox' as const,
                      ar: 'تركيز شريط البحث تلقائياً عند البدء',
                      en: 'Auto-focus address bar on launch',
                    },
                    {
                      key: 'confirmCloseMultipleTabs' as const,
                      ar: 'حماية عند إغلاق عدة تبويبات',
                      en: 'Confirm closing multiple tabs',
                    },
                  ]
                ).map((item) => {
                  const val = Boolean(studioConfig[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onChangeStudioConfig({ [item.key]: !val })}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        isDark ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-slate-200 bg-white/80 hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{isAr ? item.ar : item.en}</span>
                      <span
                        className={`font-mono text-[10px] font-bold shrink-0 ${
                          val ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {val ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Default Browser & .html File Icon Setup (Windows Settings -> Apps) */}
          <div
            id="default-browser-card"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <MonitorDown className="w-5 h-5 text-sky-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    {language === 'ar'
                      ? 'المتصفح الافتراضي لروابط الويب فقط (دون تغيير أيقونات الملفات)'
                      : 'Default Browser for Web Links Only (Preserves File Icons)'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'ثبّت Astravex كتطبيق لسطح المكتب، ثم اختره لـ HTTP و HTTPS فقط حتى تبقى أيقونات .html و .svg و .webp وملفات جهازك كما هي دون تغيير.'
                      : 'Install Astravex Desktop and assign it to HTTP & HTTPS links only so your .html, .svg, .webp and system file icons remain unchanged.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const a = document.createElement('a');
                      a.href = 'ms-settings:defaultapps';
                      a.style.display = 'none';
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                    } catch {}
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'تعيين كمتصفح أساسي (إعدادات ويندوز)' : 'Set as Default (Windows Apps)'}</span>
                </button>
                {onDownloadTauriDesktop && (
                  <button
                    type="button"
                    onClick={onDownloadTauriDesktop}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'تثبيت تطبيق سطح المكتب (Tauri)' : 'Install Desktop App (Tauri)'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const regContent = [
                      'Windows Registry Editor Version 5.00',
                      '',
                      '[-HKEY_CURRENT_USER\\Software\\Classes\\AstravexBrowserHTML]',
                      '[-HKEY_CURRENT_USER\\Software\\Classes\\AstravexHTML\\DefaultIcon]',
                      '[-HKEY_CURRENT_USER\\Software\\Classes\\AstravexHTML\\Application]',
                      '[-HKEY_CURRENT_USER\\Software\\Classes\\Applications\\AstravexBrowser.exe\\SupportedTypes]',
                      '[-HKEY_CURRENT_USER\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\FileAssociations]',
                      '',
                      '[HKEY_CURRENT_USER\\Software\\Classes\\AstravexURL]',
                      '@="Astravex Web Link"',
                      '',
                      '[HKEY_CURRENT_USER\\Software\\Classes\\AstravexURL\\shell\\open\\command]',
                      '@="\\"%LOCALAPPDATA%\\\\AstravexBrowser\\\\app\\\\AstravexBrowser.exe\\" \\"%1\\""',
                      '',
                      '[HKEY_CURRENT_USER\\Software\\RegisteredApplications]',
                      '"AstravexBrowser"="Software\\\\Clients\\\\StartMenuInternet\\\\AstravexBrowser\\\\Capabilities"',
                      '',
                      '[HKEY_CURRENT_USER\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities]',
                      '"ApplicationName"="Astravex Browser"',
                      '"ApplicationDescription"="Fast PC-First Desktop Web Browser"',
                      '',
                      '[HKEY_CURRENT_USER\\Software\\Clients\\StartMenuInternet\\AstravexBrowser\\Capabilities\\URLAssociations]',
                      '"http"="AstravexURL"',
                      '"https"="AstravexURL"',
                      '',
                    ].join('\r\n');
                    const blob = new Blob([regContent], { type: 'text/plain;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'Astravex-WebLinks-Only.reg';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    isDark
                      ? 'bg-white/5 border-white/15 hover:bg-white/10 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'ربط الروابط فقط واستعادة أيقونات .html (.reg)' : 'Web Links Only & Keep .html Icons (.reg)'}</span>
                </button>
              </div>
            </div>
            <div className={`grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`font-bold ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>1. {language === 'ar' ? 'فتح إعدادات التطبيقات' : 'Open Apps Settings'}</div>
                <p className="text-[11px] opacity-85 mt-0.5">
                  {language === 'ar' ? 'افتح إعدادات النظام -> التطبيقات -> التطبيقات الافتراضية (Default apps).' : 'Windows Settings -> Apps -> Default apps.'}
                </p>
              </div>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>2. {language === 'ar' ? 'تعيين لروابط الويب فقط' : 'Assign HTTP & HTTPS Only'}</div>
                <p className="text-[11px] opacity-85 mt-0.5">
                  {language === 'ar' ? 'اختر Astravex Browser وحدد تعيين كافتراضي لـ HTTP و HTTPS دون المساس بالملفات.' : 'Choose Astravex Browser for HTTP & HTTPS links only.'}
                </p>
              </div>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`font-bold ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>3. {language === 'ar' ? 'استعادة أيقونات الملفات' : 'Restore File Icons'}</div>
                <p className="text-[11px] opacity-85 mt-0.5">
                  {language === 'ar' ? 'إذا تغيرت أيقونات .html أو .svg أو .webp سابقاً، شغّل Restore-File-Icons.bat لاسترجاعها فوراً.' : 'Run Restore-File-Icons.bat if any .html / .svg / .webp icon changed previously.'}
                </p>
              </div>
            </div>
          </div>

          {/* Standalone Fullscreen App & Site-to-App Launcher */}
          <div
            id="standalone-app-card"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Maximize2 className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    {language === 'ar'
                      ? 'تثبيت Astravex أو أي موقع كتطبيق مستقل بملء الشاشة (بدون شريط المتصفح)'
                      : 'Install Astravex or Any Site as a Standalone Fullscreen App'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'افتح المتصفح نفسه أو أي موقع (مثل YouTube أو GitHub) كتطبيق مستقل Fullscreen خارج Chrome تماماً.'
                      : 'Run Astravex itself or any website as an isolated standalone Fullscreen window outside the browser chrome.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {pwaInstallable && !isInstalledPwa && onInstallPwa && (
                  <button
                    type="button"
                    onClick={onInstallPwa}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MonitorDown className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'تثبيت فوري كتطبيق (PWA)' : 'Install App (PWA)'}</span>
                  </button>
                )}
                {onToggleFullscreen && (
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>{language === 'ar' ? 'وضع ملء الشاشة الفوري' : 'Enter Fullscreen App'}</span>
                  </button>
                )}
                <a
                  href="/api/vortex-standalone-package"
                  download="Astravex-Standalone-Fullscreen-App.zip"
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorDown className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'تطبيق Astravex مستقل للكمبيوتر (.zip)' : 'Astravex Standalone Launcher'}</span>
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.downloadZipUrl}
                  download="Astravex-WebView2-1.0.4402.50-CSharp.zip"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MonitorDown className="w-3.5 h-3.5" />
                  <span>
                    {language === 'ar'
                      ? `C# WebView2 v${WEBVIEW2_PACKAGE_META.version} (.zip)`
                      : `C# WebView2 v${WEBVIEW2_PACKAGE_META.version} (.zip)`}
                  </span>
                </a>
                <a
                  href="/api/electron-desktop-package"
                  download="Astravex-Electron-Browser-Installer.zip"
                  className={`astravex-app-card px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'text-slate-100' : 'text-slate-800'
                  }`}
                >
                  <MonitorDown className={`w-3.5 h-3.5 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                  <span>{language === 'ar' ? 'حزمة Electron + BrowserBridge (.zip)' : 'Electron + BrowserBridge (.zip)'}</span>
                </a>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = standaloneSiteUrl.trim();
                if (!clean) return;
                const full = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
                let hostSlug = 'site';
                let appName = 'Site';
                try {
                  const h = new URL(full).hostname.replace(/^www\./i, '');
                  hostSlug = h.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'site';
                  appName = h.split('.')[0] || hostSlug;
                } catch {}
                const isWindows = typeof navigator !== 'undefined' && /win/i.test(navigator.userAgent || navigator.platform || '');
                const a = document.createElement('a');
                a.href = isWindows
                  ? `/api/site-install-bat?url=${encodeURIComponent(full)}&name=${encodeURIComponent(appName)}`
                  : `/api/site-install-sh?url=${encodeURIComponent(full)}&name=${encodeURIComponent(appName)}`;
                a.download = isWindows ? `Install-${hostSlug}-App.bat` : `install-${hostSlug}-app.sh`;
                document.body.appendChild(a);
                a.click();
                a.remove();
              }}
              className="flex items-center gap-2 flex-wrap pt-1"
            >
              <input
                type="text"
                value={standaloneSiteUrl}
                onChange={(e) => setStandaloneSiteUrl(e.target.value)}
                dir="ltr"
                placeholder={
                  isAr
                    ? 'https://youtube.com — ضع رابط أي موقع لتثبيته كتطبيق Fullscreen مستقل...'
                    : 'https://youtube.com — Enter any site URL to install as a standalone Fullscreen app...'
                }
                className={`astravex-app-input flex-1 min-w-0 sm:min-w-[230px] px-3 py-2 rounded-xl text-xs outline-none ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              />
              <button
                type="submit"
                disabled={!standaloneSiteUrl.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {language === 'ar' ? 'تثبيت الموقع كتطبيق Fullscreen' : 'Install Site as Fullscreen App'}
              </button>
              {standaloneSiteUrl.trim() && onNavigateUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const clean = standaloneSiteUrl.trim();
                    const full = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
                    onToggleFullscreen?.();
                    onNavigateUrl(full);
                  }}
                  className={`astravex-app-card px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    isDark ? 'text-slate-200' : 'text-slate-800'
                  }`}
                >
                  {language === 'ar' ? 'فتح بملء الشاشة الآن' : 'Open Fullscreen Now'}
                </button>
              )}
            </form>
          </div>

          {/* Vortex Multi-Factor Trust (Device + Network Helper + Vortex Cloud + Recovery/Backup Email) */}
          <div
            data-ax-guide="settings-account-section"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-sky-500" />
                <div>
                  <h3 className="text-sm font-bold">
                    {isAr
                      ? 'خزنة Astravex بالثقة متعددة العوامل (Save & Autosave الذكي)'
                      : 'Astravex Multi-Factor Trust Vault (Smart Save & Autosave)'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr
                      ? 'نفس الجهاز ونفس الشبكة بعد الفورمات → يظهر زر استعادة بضغطة واحدة. وإن غيّرت الراوتر أو سافرت يطلب تأكيداً إضافياً بدون أن تفقد حسابك أبداً'
                      : 'Same device & network after a reset → one-click restore appears automatically. Changed router or traveling? Extra verification protects your account without ever losing data.'}
                  </p>
                </div>
              </div>
              {vaultProfile && (
                <span className={`px-2.5 py-1 rounded-lg bg-emerald-500/20 text-[11px] font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                  {vaultAutoDetected
                    ? isAr
                      ? 'تمت الاستعادة الموثوقة ✓'
                      : 'Trusted Restore Active ✓'
                    : isAr
                    ? `درجة الثقة ${vaultProfile.trustScore || 85}% ✓`
                    : `Trust Score ${vaultProfile.trustScore || 85}% ✓`}
                </span>
              )}
            </div>

            {lastRecoveryCode && (
              <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/40 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className={`font-extrabold ${isDark ? 'text-amber-300' : 'text-amber-900'}`}>
                    {isAr
                      ? 'كلمة الاسترداد الاحتياطية الخاصة بك (احفظها الآن):'
                      : 'Your Backup Recovery Phrase (Save it now):'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(lastRecoveryCode).catch(() => {})}
                      className={`px-2.5 py-1 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 font-bold flex items-center gap-1 ${isDark ? 'text-amber-200' : 'text-slate-900'}`}
                    >
                      <Copy className="w-3 h-3" />
                      <span>{isAr ? 'نسخ' : 'Copy'}</span>
                    </button>
                    {onDismissRecoveryCode && (
                      <button
                        type="button"
                        onClick={onDismissRecoveryCode}
                        className={`px-2.5 py-1 rounded-lg ${isDark ? 'bg-white/10 hover:bg-white/20 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-900'}`}
                      >
                        {isAr ? 'تم الحفظ' : 'Saved'}
                      </button>
                    )}
                  </div>
                </div>
                <div
                  dir="ltr"
                  data-ax-keep-color="1"
                  className="font-mono text-sm font-extrabold tracking-wide text-white bg-slate-950/90 px-3 py-2 rounded-lg border border-amber-400/25 select-all"
                >
                  {lastRecoveryCode}
                </div>
                <p className={`text-[11px] ${isDark ? 'text-amber-100/80' : 'text-slate-800'}`}>
                  {isAr
                    ? 'تستطيع بهذه الكلمة (أو عبر البريد الاحتياطي) استرجاع حسابك فوراً حتى لو غيّرت الكمبيوتر والراوتر أو انتقلت لبيت جديد.'
                    : 'Use this phrase (or your backup email) to recover your account instantly even on a new PC, router, or location.'}
                </p>
              </div>
            )}

            {trustNotice && (
              <div className={`p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                {trustNotice}
              </div>
            )}

            {vaultProfile ? (
              <div className="space-y-4">
                {/* 4 Trust Factors Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div className="astravex-app-card p-3 rounded-xl">
                    <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>1. Device</div>
                    <div className={`font-bold mt-0.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                      Trusted ({vaultProfile.deviceCount})
                    </div>
                    <div className={`text-[10px] truncate mt-0.5 ${isDark ? 'text-slate-500' : 'text-slate-600'}`} dir="ltr">
                      {hardwareInfo?.hardwareHash.slice(0, 12) || 'Hardware ID'}
                    </div>
                  </div>
                  <div className="astravex-app-card p-3 rounded-xl">
                    <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>2. Network</div>
                    <div className={`font-mono font-bold mt-0.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`} dir="ltr">
                      {vaultProfile.registeredIp}
                    </div>
                    <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`} dir="ltr">
                      Networks: {vaultProfile.networkCount || 1} ({vaultProfile.networkSubnet || currentSubnet || 'IPv4'})
                    </div>
                  </div>
                  <div className="astravex-app-card p-3 rounded-xl">
                    <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>3. Astravex Cloud</div>
                    <div className="font-bold truncate mt-0.5">{vaultProfile.displayName}</div>
                    <div className={`text-[11px] truncate ${isDark ? 'text-sky-400' : 'text-sky-700'}`} dir="ltr">
                      {vaultProfile.email}
                    </div>
                  </div>
                  <div className="astravex-app-card p-3 rounded-xl">
                    <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>4. Recovery</div>
                    <div className={`font-bold mt-0.5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                      {vaultProfile.hasBackupEmail
                        ? vaultProfile.backupEmailMasked
                        : 'No backup email'}
                    </div>
                    <div className={`text-[10px] ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                      Protected ✓ · {new Date(vaultProfile.lastAutosaveAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>

                {/* Inline Backup Email & Recovery Regeneration */}
                <div className="astravex-app-card p-3.5 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 text-xs">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Mail className={`w-4 h-4 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                    <input
                      type="email"
                      value={editBackupEmail}
                      onChange={(e) => setEditBackupEmail(e.target.value)}
                      placeholder={
                        vaultProfile.backupEmailMasked
                          ? `Update backup (${vaultProfile.backupEmailMasked})...`
                          : 'Add backup email for recovery...'
                      }
                      dir="ltr"
                      className={`astravex-app-input flex-1 rounded-lg px-3 py-1.5 text-xs outline-none min-w-0 ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      disabled={!editBackupEmail.trim() || vaultBusy}
                      onClick={async () => {
                        setVaultError(null);
                        const res = await onUpdateTrustFactors({ backupEmail: editBackupEmail.trim() });
                        if (res.ok) {
                          setEditBackupEmail('');
                          setTrustNotice('Saved ✓');
                        } else if (res.error) {
                          setVaultError(res.error);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white font-bold cursor-pointer"
                    >
                      Save Backup
                    </button>
                    <button
                      type="button"
                      disabled={vaultBusy}
                      onClick={async () => {
                        setVaultError(null);
                        const res = await onUpdateTrustFactors({ regenerateRecovery: true });
                        if (!res.ok && res.error) setVaultError(res.error);
                      }}
                      className={`astravex-app-card px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${isDark ? 'text-slate-200' : 'text-slate-800'}`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Regenerate Code</span>
                    </button>
                  </div>
                </div>

                {revealedCreds && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-between flex-wrap gap-3 text-xs">
                    <div className="space-y-1">
                      <div className={`font-bold ${isDark ? 'text-amber-300' : 'text-amber-900'}`}>
                        {isAr
                          ? 'بيانات حسابك (مرئية لجهازك الموثوق فقط):'
                          : 'Your Account Credentials (Visible on trusted device only):'}
                      </div>
                      <div dir="ltr" className={`font-mono ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                        Email: <span className={isDark ? 'text-sky-300' : 'text-sky-700'}>{revealedCreds.email}</span> · Password:{' '}
                        <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>{revealedCreds.password}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void onManualSaveNow()}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isAr ? 'حفظ يدوي الآن (Save)' : 'Manual Save Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleReveal()}
                    className={`px-3.5 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-amber-300' : 'text-amber-900'}`}
                  >
                    {revealedCreds ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>
                      {revealedCreds
                        ? isAr
                          ? 'إخفاء الإيميل وكلمة المرور'
                          : 'Hide Email & Password'
                        : isAr
                        ? 'عرض بيانات حسابي (حسابي فقط)'
                        : 'Reveal My Credentials'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedCreds(null);
                      void onVaultLogout();
                    }}
                    className={`px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-xs font-bold flex items-center gap-1.5 ${isDark ? 'text-rose-300' : 'text-rose-800'}`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleVaultSubmit} className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setVaultError(null);
                      setStepUpRequired(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      authTab === 'register' ? 'bg-indigo-600 text-white' : isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    New Astravex Cloud Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setVaultError(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      authTab === 'login' ? 'bg-indigo-600 text-white' : isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('recover');
                      setVaultError(null);
                      setStepUpRequired(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      authTab === 'recover' ? 'bg-amber-600 text-white' : isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Recover Account
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {authTab === 'register' && (
                    <input
                      type="text"
                      value={vaultName}
                      onChange={(e) => setVaultName(e.target.value)}
                      placeholder="Display name..."
                      className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  )}
                  <input
                    type="email"
                    required
                    value={vaultEmail}
                    onChange={(e) => setVaultEmail(e.target.value)}
                    placeholder="Account email..."
                    dir="ltr"
                    className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none ${isDark ? 'text-white' : 'text-slate-900'}`}
                  />
                  {authTab !== 'recover' && (
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={vaultPassword}
                      onChange={(e) => setVaultPassword(e.target.value)}
                      placeholder="Password (6+ chars)..."
                      dir="ltr"
                      className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  )}
                  {(authTab === 'register' || authTab === 'recover' || stepUpRequired) && (
                    <input
                      type="email"
                      value={vaultBackupEmail}
                      onChange={(e) => setVaultBackupEmail(e.target.value)}
                      placeholder={
                        authTab === 'register'
                          ? 'Backup email (optional)'
                          : 'Backup email for verification'
                      }
                      dir="ltr"
                      className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  )}
                  {(authTab === 'register' || authTab === 'recover' || stepUpRequired) && (
                    <input
                      type="text"
                      value={vaultRecoveryPhrase}
                      onChange={(e) => setVaultRecoveryPhrase(e.target.value)}
                      placeholder={
                        authTab === 'register'
                          ? 'Recovery phrase (optional)'
                          : 'Recovery phrase (VORTEX-XXXX...)'
                      }
                      dir="ltr"
                      className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  )}
                  {authTab === 'recover' && (
                    <input
                      type="password"
                      minLength={6}
                      value={vaultNewPassword}
                      onChange={(e) => setVaultNewPassword(e.target.value)}
                      placeholder="New password (optional)..."
                      dir="ltr"
                      className={`astravex-app-input px-3 py-2 rounded-xl text-xs outline-none ${isDark ? 'text-white' : 'text-slate-900'}`}
                    />
                  )}
                </div>

                {vaultError && (
                  <div className={`p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs font-bold flex items-center gap-2 ${isDark ? 'text-amber-200' : 'text-amber-900'}`}>
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                    <span>{vaultError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={vaultBusy}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {vaultBusy
                    ? isAr
                      ? 'جاري التحقق من عوامل الثقة...'
                      : 'Verifying trust factors...'
                    : authTab === 'register'
                    ? isAr
                      ? 'إنشاء الحساب وتفعيل الثقة متعددة العوامل'
                      : 'Create Account & Enable Multi-Factor Trust'
                    : authTab === 'recover'
                    ? isAr
                      ? 'استرداد الحساب واعتماد هذا الجهاز والشبكة'
                      : 'Recover Account & Trust This Device'
                    : stepUpRequired
                    ? isAr
                      ? 'تأكيد إضافي ودخول آمن'
                      : 'Verify & Sign In'
                    : isAr
                    ? 'دخول واستعادة الحساب'
                    : 'Sign In & Restore'}
                </button>
              </form>
            )}
          </div>

          {/* Hardware Diagnostics + WebGL + Game Mode */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Monitor className={`w-5 h-5 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                <div>
                  <h3 className="text-sm font-bold">
                    {isAr
                      ? 'فحص الهاردوير، الشاشة، وعتاد الرسوميات'
                      : 'Hardware Diagnostics, Display & GPU Acceleration'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr
                      ? 'يتكيّف المتصفح تلقائياً مع قدرات المعالج والقرص وكرت الشاشة لتشغيل المواقع والفيديوهات على جهازك مباشرة'
                      : 'Astravex automatically adapts to your CPU, storage, and GPU capabilities for smooth direct rendering.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Display</div>
                <div className="font-mono font-bold mt-0.5" dir="ltr">
                  {hardwareInfo?.screenResolution || '...'} ({hardwareInfo?.colorDepth || 24}-bit)
                </div>
              </div>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>CPU & RAM</div>
                <div className="font-mono font-bold mt-0.5" dir="ltr">
                  {hardwareInfo?.cpuCores || 4} Cores · {hardwareInfo?.memoryGb || 4} GB
                </div>
              </div>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Local WebGL</div>
                <div
                  className={`font-bold mt-0.5 ${
                    hardwareInfo?.hasWebGL
                      ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                      : isDark ? 'text-amber-400' : 'text-amber-700'
                  }`}
                >
                  {hardwareInfo?.hasWebGL
                    ? hardwareInfo.hasWebGL2
                      ? 'WebGL 2.0 Active'
                      : 'WebGL 1.0 Active'
                    : 'PC Compatibility'}
                </div>
              </div>
              <div className="astravex-app-card p-3 rounded-xl">
                <div className={`text-[11px] flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <Globe className="w-3 h-3" />
                  <span>Current IP</span>
                </div>
                <div className={`font-mono font-bold mt-0.5 ${isDark ? 'text-sky-400' : 'text-sky-700'}`} dir="ltr">
                  {currentIp || '...'}
                </div>
              </div>
            </div>

            <div className={`flex items-center justify-between flex-wrap gap-2 pt-2 border-t text-xs ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
              <div className={`truncate max-w-md ${isDark ? 'text-slate-400' : 'text-slate-600'}`} dir="ltr">
                GPU: {hardwareInfo?.gpuRenderer || 'Detecting...'} · ID: {hardwareInfo?.hardwareHash.slice(0, 14) || '...'}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onToggleWebglAcceleration}
                  className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                    webglAcceleration
                      ? 'bg-sky-600 text-white'
                      : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-800'}`
                  }`}
                >
                  {webglAcceleration ? 'WebGL Acceleration: ON' : 'WebGL Acceleration: OFF'}
                </button>
              </div>
            </div>
          </div>

          {/* Font Size, Screen Scale & Low-Power Browser Compositor Card */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-5 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-5 h-5 text-sky-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    {language === 'ar'
                      ? 'حجم الكتابة وحجم الشاشة وتقليل استهلاك الجهاز (Auto / Custom)'
                      : 'Font Size, Screen Scale & Low-Power Rendering'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'يتكيّف تلقائياً مع دقة شاشتك الكبيرة أو الصغيرة، أو يمكنك تخصيص حجم الخط وحجم عرض المواقع يدوياً مع توفير طاقة المعالج'
                      : 'Automatically adapts to your monitor resolution or lets you set exact typography & display scales while minimizing CPU/GPU draw.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {onToggleBigScreenMode && (
                  <button
                    type="button"
                    onClick={onToggleBigScreenMode}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      bigScreenMode
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : isDark
                        ? 'bg-white/10 hover:bg-white/15 text-slate-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                    }`}
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span>
                      {bigScreenMode
                        ? language === 'ar'
                          ? 'شاشة كبيرة للمواقع (1920px+): مفعّل ✓'
                          : 'Big Screen Sites (1920px+): ON ✓'
                        : language === 'ar'
                        ? 'تفعيل وضع الشاشة الكبيرة للمواقع'
                        : 'Big Screen Sites: OFF'}
                    </span>
                  </button>
                )}

                {onToggleLowPowerMotion && (
                  <button
                    type="button"
                    onClick={onToggleLowPowerMotion}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      lowPowerMotion
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : isDark
                        ? 'bg-white/10 hover:bg-white/15 text-slate-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                    }`}
                  >
                    <BatteryCharging className="w-4 h-4" />
                    <span>
                      {lowPowerMotion
                        ? language === 'ar'
                          ? 'وضع توفير الطاقة والرسوم: مفعّل ✓'
                          : 'Low-Power Motion: ON ✓'
                        : language === 'ar'
                        ? 'تفعيل وضع تقليل الاستهلاك'
                        : 'Low-Power Motion: OFF'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Control 1: Typography / Font Scale */}
              <div className="astravex-app-card p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Type className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                    <span>{language === 'ar' ? '1. حجم الكتابة والخطوط (حتى 175%)' : '1. Font / Typography Size (up to 175%)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeFontScaleMode?.('auto')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        fontScaleMode === 'auto'
                          ? 'bg-indigo-600 text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                      }`}
                    >
                      {language === 'ar' ? 'تلقائي' : 'Auto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFontScaleMode?.('custom')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        fontScaleMode === 'custom'
                          ? 'bg-indigo-600 text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                      }`}
                    >
                      {language === 'ar' ? 'مخصص' : 'Custom'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={75}
                    max={175}
                    step={5}
                    value={fontScaleMode === 'auto' ? fontScale : customFontScale}
                    onChange={(e) => {
                      onChangeFontScaleMode?.('custom');
                      onChangeCustomFontScale?.(Number(e.target.value));
                    }}
                    className="flex-1 accent-indigo-500 cursor-pointer"
                  />
                  <span className="font-mono font-extrabold text-xs tabular-nums w-12 text-center">
                    {Math.round(fontScale)}%
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[85, 100, 125, 150, 175].map((pct) => (
                    <button
                      key={`fs-${pct}`}
                      type="button"
                      onClick={() => {
                        onChangeFontScaleMode?.('custom');
                        onChangeCustomFontScale?.(pct);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                        Math.round(fontScale) === pct && fontScaleMode === 'custom'
                          ? 'bg-indigo-600 text-white'
                          : isDark
                          ? 'bg-white/8 hover:bg-white/15 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/60 hover:bg-slate-900/10 text-slate-800'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Control 2: Screen / Page GUI Scale (up to 225%) */}
              <div className="astravex-app-card p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Monitor className={`w-4 h-4 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                    <span>{language === 'ar' ? '2. حجم GUI Scale والمواقع (حتى 225%)' : '2. Website GUI Scale & Screen Size (up to 225%)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeDisplayScaleMode?.('auto')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        displayScaleMode === 'auto'
                          ? 'bg-sky-600 text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                      }`}
                    >
                      {language === 'ar' ? 'تلقائي حسب الشاشة' : 'Auto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeDisplayScaleMode?.('custom')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        displayScaleMode === 'custom'
                          ? 'bg-sky-600 text-white'
                          : isDark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                      }`}
                    >
                      {language === 'ar' ? 'مخصص' : 'Custom'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={60}
                    max={225}
                    step={5}
                    value={displayScaleMode === 'auto' ? displayScale : customDisplayScale}
                    onChange={(e) => {
                      onChangeDisplayScaleMode?.('custom');
                      onChangeCustomDisplayScale?.(Number(e.target.value));
                    }}
                    className="flex-1 accent-sky-500 cursor-pointer"
                  />
                  <span className="font-mono font-extrabold text-xs tabular-nums w-12 text-center">
                    {Math.round(displayScale)}%
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[100, 125, 150, 175, 200, 225].map((pct) => (
                    <button
                      key={`ds-${pct}`}
                      type="button"
                      onClick={() => {
                        onChangeDisplayScaleMode?.('custom');
                        onChangeCustomDisplayScale?.(pct);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                        Math.round(displayScale) === pct && displayScaleMode === 'custom'
                          ? 'bg-sky-600 text-white'
                          : isDark
                          ? 'bg-white/8 hover:bg-white/15 text-slate-300'
                          : 'bg-slate-900/5 border border-slate-300/60 hover:bg-slate-900/10 text-slate-800'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {onChangeOmniboxSize && (
              <div className="astravex-app-card p-4 rounded-xl flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Search className={`w-4 h-4 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                  <span>{language === 'ar' ? '3. عرض وحجم شريط البحث العلوي والرئيسي' : '3. Search & Address Bar Width'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'compact' as const, label: language === 'ar' ? 'صغير (Compact)' : 'Compact' },
                      { id: 'comfortable' as const, label: language === 'ar' ? 'متوسط' : 'Medium' },
                      { id: 'wide' as const, label: language === 'ar' ? 'واسع جداً (Wide)' : 'Wide' },
                    ]
                  ).map((sz) => (
                    <button
                      key={`sv-sz-${sz.id}`}
                      type="button"
                      onClick={() => onChangeOmniboxSize(sz.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                        omniboxSize === sz.id
                          ? 'bg-sky-600 border-sky-400 text-white'
                          : isDark
                          ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          : 'bg-slate-900/5 border-slate-300/70 text-slate-800 hover:bg-slate-900/10'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onChangeSearchEngine && (
              <div className="astravex-app-card p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Globe className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                    <span>{language === 'ar' ? '4. محرك البحث الافتراضي (Default Search Engine)' : '4. Default Search Engine'}</span>
                  </div>
                  <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'يفتح البحث مباشرة على خادم المحرك المختار بنفس التبويب لتقليل استهلاك الجهاز'
                      : 'Searches open directly on the selected provider in the same tab for minimal device load'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {SEARCH_ENGINE_PROVIDERS.map((eng) => {
                    const active = searchEngine === eng.id;
                    return (
                      <button
                        key={`sv-eng-${eng.id}`}
                        type="button"
                        onClick={() => onChangeSearchEngine(eng.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
                            : isDark
                            ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            : 'bg-white/80 border-slate-300/80 text-slate-800 hover:bg-white'
                        }`}
                      >
                        {language === 'ar' ? eng.labelAr : eng.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* In-Browser Theme Store + Live Online Theme Search */}
          <div
            id="theme-store-card"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-5 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Palette className={`w-5 h-5 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                <div>
                  <h3 className="text-sm font-bold">
                    {language === 'ar'
                      ? 'متجر الثيمات داخل المتصفح (Astravex Theme Store)'
                      : t.themeCustomizeTitle}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'اختر من ثيمات المتجر الاحترافية أو ابحث عن ثيمات وخلفيات جديدة مباشرة من الإنترنت'
                      : t.themeCustomizeDesc}
                  </p>
                </div>
              </div>
              <button
                onClick={onToggleTheme}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                  isDark
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-slate-900 text-white shadow-sm'
                }`}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{isDark ? t.lightMode : t.darkMode}</span>
              </button>
            </div>

            {/* Official Mozilla Firefox Themes Store (AMO .xpi Live Fetch + Local .xpi Upload) */}
            <div
              className={`astravex-app-panel p-4 rounded-2xl border space-y-4 ${
                isDark
                  ? 'border-orange-500/30'
                  : 'border-orange-300/75'
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-orange-500 to-rose-600 text-white shrink-0">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-extrabold">
                        {language === 'ar'
                          ? 'متجر ثيمات Firefox الرسمية (Mozilla AMO · .xpi)'
                          : 'Official Mozilla Firefox Themes Store (.xpi)'}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          isDark ? 'bg-orange-500/20 text-orange-300' : 'bg-orange-500/15 text-orange-800'
                        }`}
                      >
                        {fxThemesLive ? 'AMO Live .xpi' : 'Offline Cache'}
                      </span>
                      {fxThemesTotal > 0 && (
                        <span className={`text-[11px] font-mono tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {fxThemesTotal.toLocaleString('en-US')}+
                        </span>
                      )}
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {language === 'ar'
                        ? 'يحمل ملف .xpi من متجر فايرفوكس ويغيّر الشريط العلوي فقط (التبويبات وشريط العنوان) — غير مسموح للثيم بتغيير خلفية الصفحة.'
                        : 'Fetches real .xpi theme packages from addons.mozilla.org and styles ONLY the top browser bar — never modifies your page wallpaper.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={fxXpiFileInputRef}
                    type="file"
                    accept=".xpi,.zip"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadLocalThemeXpi(f);
                      e.currentTarget.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={fxInstallingId === '__upload__'}
                    onClick={() => fxXpiFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {fxInstallingId === '__upload__' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{language === 'ar' ? 'تثبيت ملف ثيم .xpi' : 'Install .xpi File'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateUrl?.('https://addons.mozilla.org/firefox/themes/', 'Firefox Themes (AMO)')}
                    className={`astravex-app-card px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      isDark ? 'text-slate-200' : 'text-slate-800'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>addons.mozilla.org</span>
                  </button>
                </div>
              </div>

              {fxThemeNotice && (
                <div
                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                    fxThemeNotice.ok
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800'
                      : isDark
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-rose-500/12 border-rose-500/35 text-rose-800'
                  }`}
                >
                  <span>{fxThemeNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setFxThemeNotice(null)}
                    className="px-1.5 py-0.5 rounded hover:bg-white/10 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Search Mozilla AMO Firefox Themes */}
              <div className="flex items-center gap-2 flex-wrap">
                <div
                  className={`astravex-app-input flex-1 min-w-0 sm:min-w-[220px] flex items-center gap-2 px-3 py-2 rounded-xl ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  <Search className={`w-4 h-4 shrink-0 ${isDark ? 'text-orange-400' : 'text-orange-600'}`} />
                  <input
                    type="text"
                    value={fxThemeQuery}
                    onChange={(e) => {
                      setFxThemeQuery(e.target.value);
                      setFxThemesPage(1);
                    }}
                    placeholder={
                      language === 'ar'
                        ? 'ابحث في ثيمات Firefox الأصلية (مثال: Dark, Anime, Dracula, Neon, Space, Catppuccin)...'
                        : 'Search Mozilla Firefox Themes (Dark, Anime, Dracula, Neon, Space, Catppuccin)...'
                    }
                    className="flex-1 bg-transparent text-xs outline-none"
                  />
                  {fxThemeQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setFxThemeQuery('');
                        setFxThemesPage(1);
                      }}
                      className={`text-xs cursor-pointer ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                    >
                      ✕
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void loadMozillaFirefoxThemes(fxThemeQuery, fxThemesPage)}
                  disabled={fxThemesLoading}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {fxThemesLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>{language === 'ar' ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>

              {/* Quick Mozilla Theme Chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { label: language === 'ar' ? 'الأكثر شهرة' : 'Popular', q: '' },
                  { label: 'Dark OLED', q: 'dark' },
                  { label: 'Anime', q: 'anime' },
                  { label: 'Neon Cyberpunk', q: 'neon' },
                  { label: 'Space Galaxy', q: 'space' },
                  { label: 'Dracula', q: 'dracula' },
                  { label: 'Nature', q: 'nature' },
                  { label: 'Minimal', q: 'minimal' },
                ].map((chip) => {
                  const isSel = fxThemeQuery.trim().toLowerCase() === chip.q;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setFxThemeQuery(chip.q);
                        setFxThemesPage(1);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-orange-600 border-orange-500 text-white'
                          : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-700'}`
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* Firefox AMO Themes Grid */}
              {fxThemesLoading && fxThemes.length === 0 ? (
                <div className={`p-6 text-center text-xs flex items-center justify-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span>{language === 'ar' ? 'جاري جلب ثيمات Firefox من متجر Mozilla...' : 'Loading Firefox Themes from Mozilla AMO...'}</span>
                </div>
              ) : fxThemes.length === 0 ? (
                <div className={`astravex-app-card p-5 rounded-xl text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {language === 'ar'
                    ? 'لم يتم العثور على ثيمات Firefox مطابقة — جرب كلمة بحث أخرى أو ارفع ملف .xpi مباشرة.'
                    : 'No matching Firefox themes found — try another search or upload a .xpi file.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {fxThemes.map((fx) => {
                    const isApplied = activeStoreThemeId === fx.id;
                    const isBusy = fxInstallingId === fx.id;
                    return (
                      <div
                        key={fx.id}
                        className={`astravex-fast-card p-2.5 rounded-xl border flex flex-col justify-between gap-2 ${
                          isApplied
                            ? 'border-orange-400 ring-1 ring-orange-400/50 bg-orange-500/12'
                            : 'astravex-app-card'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="relative h-20 w-full rounded-lg overflow-hidden border border-white/10 bg-slate-900">
                            {fx.previewUrl ? (
                              <PcSmartImage
                                src={fx.previewUrl}
                                alt={fx.name}
                                className="w-full h-full object-cover"
                                fallback={
                                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-orange-950 to-indigo-950">
                                    <Flame className="w-6 h-6 text-orange-400/60" />
                                  </div>
                                }
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-orange-950 to-indigo-950">
                                <Flame className="w-6 h-6 text-orange-400/60" />
                              </div>
                            )}
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-orange-300 text-[9px] font-bold">
                              .xpi
                            </span>
                            {isApplied && (
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold flex items-center gap-0.5">
                                <Check className="w-2.5 h-2.5" />
                                <span>{isAr ? 'نشط' : 'Active'}</span>
                              </span>
                            )}
                          </div>

                          <div className="space-y-0.5">
                            <div className="text-xs font-extrabold truncate" title={fx.name}>
                              {fx.name}
                            </div>
                            <div className={`flex items-center justify-between gap-1 text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              <span className="truncate">{fx.author}</span>
                              <span className={`flex items-center gap-0.5 shrink-0 font-mono ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                                <Star className="w-2.5 h-2.5 fill-amber-400" />
                                {fx.rating}
                              </span>
                            </div>
                            <div className={`text-[10px] flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              <span>{fx.users}</span>
                              <span className="font-mono">v{fx.version}</span>
                            </div>
                          </div>
                        </div>

                        <div className={`flex items-center gap-1.5 pt-1.5 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleInstallFirefoxAmoTheme(fx)}
                            className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 ${
                              isApplied
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                : 'bg-orange-600 hover:bg-orange-500 text-white'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isApplied ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>
                              {isBusy
                                ? language === 'ar'
                                  ? 'جاري التفكيك...'
                                  : 'Installing...'
                                : isApplied
                                ? language === 'ar'
                                  ? 'مُطبّق ✓'
                                  : 'Applied'
                                : language === 'ar'
                                ? 'تثبيت وتطبيق (.xpi)'
                                : 'Install .xpi'}
                            </span>
                          </button>
                          {fx.xpiUrl && (
                            <a
                              href={fx.xpiUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={language === 'ar' ? 'تنزيل ملف .xpi الأصلي' : 'Download raw .xpi'}
                              className={`p-1.5 rounded-lg border text-xs ${
                                isDark
                                  ? 'border-white/12 hover:bg-white/10 text-slate-300'
                                  : 'border-slate-300 hover:bg-slate-200/70 text-slate-700'
                              }`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination for Mozilla AMO Themes */}
              {fxThemes.length > 0 && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    disabled={fxThemesPage <= 1 || fxThemesLoading}
                    onClick={() => setFxThemesPage((p) => Math.max(1, p - 1))}
                    className={`astravex-app-card px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      isDark ? 'text-slate-200' : 'text-slate-800'
                    }`}
                  >
                    {language === 'ar' ? 'السابق' : 'Previous'}
                  </button>
                  <span className={`text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Mozilla AMO · {language === 'ar' ? 'صفحة' : 'Page'} {fxThemesPage}
                  </span>
                  <button
                    type="button"
                    disabled={fxThemes.length < 16 || fxThemesLoading}
                    onClick={() => setFxThemesPage((p) => p + 1)}
                    className={`astravex-app-card px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      isDark ? 'text-slate-200' : 'text-slate-800'
                    }`}
                  >
                    {language === 'ar' ? 'التالي' : 'Next'}
                  </button>
                </div>
              )}
            </div>

            {/* 1,080+ Theme Store Catalog (Anime, Cyberpunk, OLED, Gaming, Minimal, Firefox .xpi, Publish) */}
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-500/15 text-indigo-800'}`}>
                    {storeTotalCount.toLocaleString('en-US')}+ {language === 'ar' ? 'ثيم في المتجر' : 'Themes'}
                  </span>
                  {activeStoreThemeId && (
                    <button
                      type="button"
                      onClick={() =>
                        onApplyStoreTheme?.({
                          preset: themePreset,
                          isDark,
                          storeTheme: null,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${isDark ? 'bg-rose-500/15 text-rose-300' : 'bg-rose-500/15 text-rose-800'}`}
                    >
                      {language === 'ar' ? 'إلغاء ثيم المتجر المخصص' : 'Reset Custom Store Theme'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowPublishForm((v) => !v)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{language === 'ar' ? 'انشر ثيمك في المتجر' : 'Publish Theme'}</span>
                </button>
              </div>

              {pubNotice && (
                <div className={`p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                  {pubNotice}
                </div>
              )}

              {/* Active Theme Permissions & Live Studio (Animated Wallpaper, Transparency, Blur, Color Override) */}
              <div
                className={`astravex-app-panel p-4 rounded-xl border space-y-4 ${
                  isDark ? 'border-sky-500/25' : 'border-sky-300/75'
                }`}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className={`w-4 h-4 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                    <div>
                      <h4 className="text-xs font-extrabold">
                        {language === 'ar'
                          ? `صلاحيات الثيم الحالي (${activeStoreTheme?.name || VORTEX_THEME_PRESETS[themePreset]?.name || 'Astravex'})`
                          : 'Theme Permissions & Live Studio'}
                      </h4>
                      <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {language === 'ar'
                          ? 'تحكّم كامل بالثيم: تغيير الخلفية، تفعيل الحركة (متحركة)، الشفافية، الضبابية، وتعديل الألوان'
                          : 'Full theme control: wallpaper swap, animated motion, transparency, blur, and live accent overrides.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {onGrantAllThemePermissions && (
                      <button
                        type="button"
                        onClick={onGrantAllThemePermissions}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{language === 'ar' ? 'تفعيل كل الصلاحيات' : 'Grant All'}</span>
                      </button>
                    )}
                    {onResetThemeToDefaults && themePermissions.allowReset && (
                      <button
                        type="button"
                        onClick={onResetThemeToDefaults}
                        className={`astravex-app-card px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                          isDark ? 'text-slate-200' : 'text-slate-800'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{language === 'ar' ? 'استعادة الافتراضي' : 'Reset'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Permission Switches Grid */}
                {onUpdateThemePermissions && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {(
                      [
                        { key: 'allowWallpaperChange', labelAr: 'صلاحية تغيير الخلفية', labelEn: 'Allow Wallpaper Change' },
                        { key: 'allowAnimatedWallpaper', labelAr: 'صلاحية الخلفية المتحركة', labelEn: 'Allow Animated Wallpaper' },
                        { key: 'allowTransparency', labelAr: 'صلاحية الشفافية', labelEn: 'Allow Transparency' },
                        { key: 'allowBlur', labelAr: 'صلاحية الضبابية', labelEn: 'Allow Glass Blur' },
                        { key: 'allowCustomAccent', labelAr: 'صلاحية تعديل الألوان', labelEn: 'Allow Custom Colors' },
                        { key: 'allowReset', labelAr: 'صلاحية إعادة الضبط', labelEn: 'Allow Theme Reset' },
                      ] as Array<{ key: keyof ThemePermissions; labelAr: string; labelEn: string }>
                    ).map((perm) => {
                      const allowed = themePermissions[perm.key];
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => onUpdateThemePermissions({ [perm.key]: !allowed })}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                            allowed
                              ? isDark
                                ? 'bg-sky-500/18 border-sky-400/45 text-sky-300'
                                : 'bg-sky-500/15 border-sky-500/45 text-sky-900'
                              : `astravex-app-card ${isDark ? 'text-slate-400' : 'text-slate-600'}`
                          }`}
                        >
                          <Check className={`w-3 h-3 ${allowed ? 'opacity-100' : 'opacity-25'}`} />
                          <span>{isAr ? perm.labelAr : perm.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Live Interactive Theme Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                  {/* Animated Wallpaper + Blur Toggles */}
                  <div className="astravex-app-card p-3 rounded-xl space-y-2">
                    <div className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {isAr ? 'حركة الخلفية والزجاج' : 'Wallpaper Motion & Glass'}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={!themePermissions.allowAnimatedWallpaper}
                        onClick={onToggleAnimatedWallpaper}
                        className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                          animatedWallpaper
                            ? 'bg-purple-600 text-white'
                            : isDark
                            ? 'bg-white/10 text-slate-200'
                            : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {animatedWallpaper
                            ? isAr
                              ? 'خلفية متحركة: مفعّل ✓'
                              : 'Animated: ON ✓'
                            : isAr
                            ? 'تردها متحركة'
                            : 'Animate Wallpaper'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={!themePermissions.allowBlur}
                        onClick={onToggleGlassBlur}
                        className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 ${
                          glassBlurEnabled
                            ? 'bg-sky-600 text-white'
                            : isDark
                            ? 'bg-white/10 text-slate-300'
                            : 'bg-slate-900/5 border border-slate-300/70 text-slate-800'
                        }`}
                      >
                        {glassBlurEnabled ? 'Blur: ON' : 'Blur: OFF'}
                      </button>
                    </div>
                  </div>

                  {/* Transparency Slider */}
                  <div className="astravex-app-card p-3 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                        {isAr ? 'تردّه شفاف (الشفافية)' : 'Glass Transparency'}
                      </span>
                      <span className={`font-mono ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>{transparencyLevel}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      step={5}
                      disabled={!themePermissions.allowTransparency}
                      value={transparencyLevel}
                      onChange={(e) => onChangeTransparencyLevel?.(Number(e.target.value))}
                      className="w-full accent-sky-500 cursor-pointer disabled:opacity-40"
                    />
                    <div className="flex items-center gap-1 flex-wrap">
                      {[0, 20, 40, 60, 80].map((pct) => (
                        <button
                          key={`tr-${pct}`}
                          type="button"
                          disabled={!themePermissions.allowTransparency}
                          onClick={() => onChangeTransparencyLevel?.(pct)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer disabled:opacity-40 ${
                            transparencyLevel === pct
                              ? 'bg-sky-600 text-white'
                              : isDark
                              ? 'bg-white/10 text-slate-300'
                              : 'bg-slate-900/5 border border-slate-300/60 text-slate-800'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Live Color Overrides */}
                  <div className="astravex-app-card p-3 rounded-xl space-y-2">
                    <div className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {isAr ? 'تعديل ألوان الثيم مباشرة' : 'Live Theme Colors'}
                    </div>
                    <div className="flex items-center gap-3 flex-wrap text-[11px]">
                      {[
                        {
                          label: isAr ? 'خلفية' : 'BG',
                          val: customThemeColors?.bgHex || activeStoreTheme?.bgHex || '#070b14',
                          key: 'bgHex' as const,
                        },
                        {
                          label: isAr ? 'شريط' : 'Bar',
                          val: customThemeColors?.surfaceHex || activeStoreTheme?.surfaceHex || '#0f172a',
                          key: 'surfaceHex' as const,
                        },
                        {
                          label: isAr ? 'أساسي' : 'Primary',
                          val: customThemeColors?.primaryColor || activeStoreTheme?.primaryColor || '#38bdf8',
                          key: 'primaryColor' as const,
                        },
                      ].map((c) => (
                        <label key={c.key} className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="color"
                            disabled={!themePermissions.allowCustomAccent}
                            value={c.val}
                            onChange={(e) => onUpdateCustomThemeColors?.({ [c.key]: e.target.value })}
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer disabled:opacity-40"
                          />
                          <span>{c.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* User Theme Publisher Studio */}
              {showPublishForm && (
                <form
                  onSubmit={(e) => void handlePublishTheme(e)}
                  className={`astravex-app-panel p-4 rounded-xl border space-y-3 ${
                    isDark ? 'border-indigo-500/35' : 'border-indigo-300/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`text-xs font-extrabold ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>
                      {language === 'ar' ? 'صمّم وانشر ثيمك للجميع' : 'Create & Publish Your Theme'}
                    </h4>
                    <div
                      className="px-3 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-2"
                      style={{
                        background: pubBgHex,
                        borderColor: pubPrimaryHex,
                        color: pubIsDark ? '#f8fafc' : '#0f172a',
                      }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: pubPrimaryHex }} />
                      <span>{pubName.trim() || (isAr ? 'معاينة الثيم' : 'Theme Preview')}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <input
                      type="text"
                      required
                      value={pubName}
                      onChange={(e) => setPubName(e.target.value)}
                      placeholder={isAr ? 'اسم الثيم (مثال: Sakura Night)...' : 'Theme name (e.g. Sakura Night)...'}
                      className={`astravex-app-input px-3 py-2 rounded-lg outline-none ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    />
                    <input
                      type="text"
                      value={pubAuthor}
                      onChange={(e) => setPubAuthor(e.target.value)}
                      placeholder={isAr ? 'اسم المصمم (اختياري)...' : 'Author name (optional)...'}
                      className={`astravex-app-input px-3 py-2 rounded-lg outline-none ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    />
                    <select
                      value={pubCategory}
                      onChange={(e) => setPubCategory(e.target.value as any)}
                      className={`astravex-app-input px-3 py-2 rounded-lg outline-none ${
                        isDark ? 'bg-slate-900 text-white' : 'text-slate-900'
                      }`}
                    >
                      <option value="anime">{isAr ? 'أنمي (Anime)' : 'Anime'}</option>
                      <option value="cyberpunk">Cyberpunk</option>
                      <option value="oled">OLED Black</option>
                      <option value="gaming">Gaming RGB</option>
                      <option value="minimal">Minimal</option>
                      <option value="light">{isAr ? 'فاتح (Light)' : 'Light'}</option>
                      <option value="nature">{isAr ? 'طبيعة (Nature)' : 'Nature'}</option>
                      <option value="coding">{isAr ? 'برمجة (Coding)' : 'Coding'}</option>
                      <option value="community">{isAr ? 'منشورات المجتمع' : 'Community'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setPubIsDark((v) => !v)}
                      className={`px-3 py-2 rounded-lg border font-bold cursor-pointer ${
                        pubIsDark
                          ? 'bg-slate-900/90 border-white/15 text-sky-300'
                          : 'bg-amber-500/15 border-amber-400/50 text-amber-900'
                      }`}
                    >
                      {pubIsDark ? (isAr ? 'وضع داكن (Dark)' : 'Dark Mode') : (isAr ? 'وضع فاتح (Light)' : 'Light Mode')}
                    </button>
                  </div>

                  <div className="flex items-center gap-4 flex-wrap text-xs">
                    {[
                      { label: isAr ? 'الخلفية' : 'Background', val: pubBgHex, set: setPubBgHex },
                      { label: isAr ? 'الأشرطة' : 'Surfaces', val: pubSurfaceHex, set: setPubSurfaceHex },
                      { label: isAr ? 'اللون الأساسي' : 'Primary', val: pubPrimaryHex, set: setPubPrimaryHex },
                      { label: isAr ? 'اللون الثانوي' : 'Secondary', val: pubSecondaryHex, set: setPubSecondaryHex },
                    ].map((cp) => (
                      <label key={cp.label} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="color"
                          value={cp.val}
                          onChange={(e) => cp.set(e.target.value)}
                          className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                        />
                        <span className="font-semibold">{cp.label}</span>
                      </label>
                    ))}
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pubAnimatedWallpaper}
                        onChange={(e) => setPubAnimatedWallpaper(e.target.checked)}
                        className="accent-purple-500"
                      />
                      <span className="font-semibold">{isAr ? 'خلفية متحركة' : 'Animated Wallpaper'}</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="font-semibold">
                        {isAr ? `شفافية ${pubTransparencyLevel}%` : `Transparency ${pubTransparencyLevel}%`}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={80}
                        step={5}
                        value={pubTransparencyLevel}
                        onChange={(e) => setPubTransparencyLevel(Number(e.target.value))}
                        className="w-24 accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="text"
                      value={pubWallpaperUrl}
                      onChange={(e) => setPubWallpaperUrl(e.target.value)}
                      placeholder={isAr ? 'رابط خلفية أو gradient:aurora ...' : 'Wallpaper URL or gradient:aurora ...'}
                      dir="ltr"
                      className={`astravex-app-input flex-1 min-w-0 sm:min-w-[200px] px-3 py-2 rounded-lg text-xs outline-none ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    />
                    <label
                      className={`px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                        isDark
                          ? 'bg-sky-600/20 border-sky-500/35 text-sky-300'
                          : 'bg-sky-500/15 border-sky-500/35 text-sky-800'
                      }`}
                    >
                      <span>{isAr ? 'رفع خلفية / GIF' : 'Upload Image / GIF'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) readImageFileToDataUrl(file, (d) => setPubWallpaperUrl(d));
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="text"
                      value={pubDesc}
                      onChange={(e) => setPubDesc(e.target.value)}
                      placeholder={isAr ? 'وصف قصير للثيم...' : 'Short theme description...'}
                      className={`astravex-app-input flex-1 min-w-0 sm:min-w-[200px] px-3 py-2 rounded-lg text-xs outline-none ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={pubBusy || !pubName.trim()}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {pubBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{language === 'ar' ? 'نشر وتطبيق الآن' : 'Publish & Apply'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Category Filter Tabs (Anime, Cyberpunk, OLED, Minimal, Gaming, Light, Coding, Community) */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(storeCategoriesMeta.length > 0
                  ? storeCategoriesMeta
                  : [
                      { id: 'all' as const, label: isAr ? 'الكل' : 'All', count: 1080 },
                      { id: 'firefox' as const, label: isAr ? 'ثيمات Firefox (.xpi)' : 'Firefox (.xpi)', count: 0 },
                      { id: 'anime' as const, label: isAr ? 'أنمي Anime' : 'Anime', count: 180 },
                      { id: 'cyberpunk' as const, label: 'Cyberpunk', count: 129 },
                      { id: 'oled' as const, label: 'OLED Black', count: 129 },
                      { id: 'gaming' as const, label: 'Gaming RGB', count: 129 },
                      { id: 'minimal' as const, label: 'Minimal', count: 129 },
                      { id: 'light' as const, label: isAr ? 'فاتح Light' : 'Light', count: 128 },
                      { id: 'nature' as const, label: isAr ? 'طبيعة Nature' : 'Nature', count: 128 },
                      { id: 'coding' as const, label: isAr ? 'برمجة Coding' : 'Coding', count: 128 },
                      { id: 'community' as const, label: isAr ? 'منشورات المستخدمين' : 'Community', count: 0 },
                    ]
                ).map((cat) => {
                  const active = storeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setStoreCategory(cat.id);
                        setStorePage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-600 border-sky-500 text-white'
                          : `astravex-app-card ${isDark ? 'text-slate-300 hover:text-white' : 'text-slate-800'}`
                      }`}
                    >
                      {cat.label} ({cat.count})
                    </button>
                  );
                })}
              </div>

              {/* Search 1080+ Themes & Web Wallpapers */}
              <form onSubmit={handleSearchOnlineThemes} className="flex items-center gap-2 flex-wrap">
                <div
                  className={`astravex-app-input flex-1 min-w-0 sm:min-w-[220px] flex items-center gap-2 px-3 py-2 rounded-xl ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  <Search className={`w-4 h-4 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />
                  <input
                    type="text"
                    value={themeSearchQuery}
                    onChange={(e) => {
                      setThemeSearchQuery(e.target.value);
                      setStorePage(1);
                    }}
                    placeholder={
                      language === 'ar'
                        ? 'ابحث في 1080+ ثيم (مثال: Sakura, Gojo, Cyberpunk, OLED, Dracula)...'
                        : 'Search 1,080+ themes (Anime, Gojo, Cyberpunk, OLED, Dracula)...'
                    }
                    className="flex-1 bg-transparent text-xs outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={themeSearching}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {themeSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{language === 'ar' ? 'بحث خلفيات ويب' : 'Web Wallpapers'}</span>
                </button>
              </form>

              {/* Paginated 24-card grid (zero lag!) */}
              {storeLoading && storeThemes.length === 0 ? (
                <div className={`p-6 text-center text-xs flex items-center justify-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                  <span>{isAr ? 'جاري تحميل الثيمات...' : 'Loading themes...'}</span>
                </div>
              ) : storeThemes.length === 0 ? (
                <div className={`astravex-app-card p-6 rounded-xl text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr
                    ? 'لا توجد ثيمات مطابقة — جرّب تصنيفاً آخر أو انشر ثيمك الأول!'
                    : 'No matching themes found — try another category or publish your first theme!'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {storeThemes.map((item) => {
                    const isActive = activeStoreThemeId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`astravex-fast-card vortex-gpu-card p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                          isActive
                            ? 'border-sky-400 ring-1 ring-sky-400/50 bg-sky-500/12'
                            : 'astravex-app-card'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onApplyStoreTheme?.({
                              preset: item.preset,
                              name: item.name,
                              storeTheme: item,
                            })
                          }
                          className="text-start space-y-2 w-full cursor-pointer"
                        >
                          <div
                            className="h-14 w-full rounded-lg p-2 flex items-center justify-between border border-white/10 bg-cover bg-center"
                            style={{
                              backgroundColor: item.barBgHex || item.bgHex,
                              backgroundImage:
                                item.headerImageUrl && /^(?:data:image\/|https:\/\/)/i.test(item.headerImageUrl)
                                  ? `url("${item.headerImageUrl.replace(/["'()\r\n]/g, '')}")`
                                  : undefined,
                            }}
                          >
                            <div
                              className="h-8 flex-1 rounded-md px-2 flex items-center justify-between gap-1.5"
                              style={{
                                background: item.surfaceHex,
                                opacity: item.transparencyLevel ? Math.max(0.45, 1 - item.transparencyLevel / 140) : 0.92,
                              }}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: item.primaryColor }} />
                                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: item.accentSecondary }} />
                                <span
                                  className="text-[10px] font-bold truncate"
                                  style={{ color: item.textColor || (item.isDark ? '#f8fafc' : '#0f172a') }}
                                >
                                  {item.name.split('·')[0].trim()}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {(item.source === 'amo' || item.source === 'xpi' || item.category === 'firefox') && (
                                  <span className="px-1 py-0.5 rounded bg-orange-500/35 text-[9px] font-bold text-orange-200">
                                    .xpi
                                  </span>
                                )}
                                {item.animatedWallpaper && (
                                  <span className="px-1 py-0.5 rounded bg-purple-500/30 text-[9px] font-bold text-purple-200">
                                    {isAr ? 'متحرك' : 'Animated'}
                                  </span>
                                )}
                                {(item.transparencyLevel || 0) > 0 && (
                                  <span className="px-1 py-0.5 rounded bg-sky-500/30 text-[9px] font-bold text-sky-200">
                                    {isAr ? 'شفاف' : 'Glass'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold truncate">{item.name}</span>
                              {isActive && <Check className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />}
                            </div>
                            <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              {item.description || item.author}
                            </div>
                          </div>
                        </button>

                        <div className={`flex items-center justify-between gap-2 pt-1.5 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                          <button
                            type="button"
                            onClick={() => void handleLikeStoreTheme(item.id)}
                            className={`flex items-center gap-1 text-[11px] font-mono cursor-pointer ${
                              isDark ? 'text-rose-400 hover:text-rose-300' : 'text-rose-600 hover:text-rose-500'
                            }`}
                          >
                            <Heart className="w-3 h-3" />
                            <span>{item.likes}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onApplyStoreTheme?.({
                                preset: item.preset,
                                name: item.name,
                                storeTheme: item,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {isActive ? (isAr ? 'مُطبق ✓' : 'Applied ✓') : (isAr ? 'تطبيق' : 'Apply')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Store Pagination */}
              {storeTotalPages > 1 && (
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1 text-xs">
                  <span className={`font-mono tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Page {storePage} / {storeTotalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={storePage <= 1}
                      onClick={() => setStorePage((p) => Math.max(1, p - 1))}
                      className={`astravex-app-card px-3 py-1.5 rounded-lg font-semibold cursor-pointer disabled:opacity-40 ${
                        isDark ? 'text-slate-200' : 'text-slate-800'
                      }`}
                    >
                      {isAr ? 'السابق' : 'Previous'}
                    </button>
                    <button
                      type="button"
                      disabled={storePage >= storeTotalPages}
                      onClick={() => setStorePage((p) => Math.min(storeTotalPages, p + 1))}
                      className={`astravex-app-card px-3 py-1.5 rounded-lg font-semibold cursor-pointer disabled:opacity-40 ${
                        isDark ? 'text-slate-200' : 'text-slate-800'
                      }`}
                    >
                      {isAr ? 'التالي' : 'Next'}
                    </button>
                  </div>
                </div>
              )}

              {/* Featured Presets Quick Strip */}
              <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                {VORTEX_THEME_STORE_FEATURED.map((preset) => {
                  const active = themePreset === preset.id && !activeStoreThemeId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        if (onApplyStoreTheme) {
                          onApplyStoreTheme({
                            preset: preset.id,
                            name: isAr ? preset.name : preset.nameEn || preset.name,
                            storeTheme: null,
                          });
                        } else {
                          onChangeThemePreset(preset.id);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-start space-y-1 transition-all cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/12 ring-1 ring-sky-400/40'
                          : 'astravex-app-card'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-4 h-4 rounded-md bg-gradient-to-br ${preset.swatch} shrink-0`} />
                        <span className="text-[11px] font-bold truncate">
                          {isAr ? preset.name : preset.nameEn || preset.name}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {themeSearchResults.length > 0 && (
                <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                  {themeSearchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (onApplyStoreTheme) {
                          onApplyStoreTheme({
                            preset: item.preset,
                            name: item.name,
                            storeTheme: null,
                          });
                        } else {
                          onChangeThemePreset(item.preset);
                          onChangeWallpaper(item.wallpaper);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-start space-y-2 transition-all cursor-pointer ${
                        wallpaper === item.wallpaper
                          ? 'border-sky-400 ring-1 ring-sky-400/40 bg-sky-500/12'
                          : 'astravex-app-card'
                      }`}
                    >
                      <div className="h-24 w-full rounded-lg overflow-hidden bg-slate-900">
                        <img
                          src={item.wallpaper}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold truncate">{item.name}</div>
                        <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {item.preset} · {item.isDark ? 'Dark' : 'Light'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Classic Theme Swatches */}
            <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
              {Object.values(VORTEX_THEME_PRESETS).map((preset) => {
                const active = themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeThemePreset(preset.id)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-sky-400 bg-sky-500/12 ring-1 ring-sky-400/40'
                        : 'astravex-app-card'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${preset.swatch} shrink-0`} />
                      <span className="truncate text-[11px]">
                        {isAr ? preset.name : preset.nameEn || preset.name}
                      </span>
                    </div>
                    {active && <Check className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} />}
                  </button>
                );
              })}
            </div>

            <div className={`space-y-2.5 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className={`flex items-center gap-1.5 text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{isAr ? 'خلفية الواجهة الرئيسية' : 'Home Wallpaper'}</span>
                </div>
                <button
                  type="button"
                  data-ax-guide="settings-toggle-wallpaper"
                  onClick={() =>
                    onChangeWallpaper(
                      wallpaper === 'none'
                        ? VORTEX_WALLPAPERS.find((w) => w.url !== 'none')?.url || 'gradient:midnight'
                        : 'none'
                    )
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                    wallpaper === 'none'
                      ? 'bg-sky-600 text-white border-sky-500'
                      : isDark
                      ? 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
                      : 'bg-white/75 hover:bg-white border-slate-300/80 text-slate-800'
                  }`}
                >
                  {wallpaper === 'none' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>
                    {wallpaper === 'none'
                      ? isAr
                        ? 'إظهار الخلفية'
                        : 'Show Wallpaper'
                      : isAr
                      ? 'إخفاء الخلفية بالكامل'
                      : 'Hide Wallpaper'}
                  </span>
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {VORTEX_WALLPAPERS.map((wp) => {
                  const active = wallpaper === wp.url;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => onChangeWallpaper(wp.url)}
                      className={`p-2 rounded-xl border text-center space-y-1.5 transition-all cursor-pointer ${
                        active
                          ? 'border-sky-400 ring-1 ring-sky-400/40 bg-sky-500/12'
                          : 'astravex-app-card'
                      }`}
                    >
                      {wp.url === 'none' ? (
                        <div
                          className={`h-12 w-full rounded-lg flex items-center justify-center border border-dashed ${
                            isDark
                              ? 'bg-[#101423] border-white/20 text-slate-400'
                              : 'bg-slate-100/80 border-slate-300 text-slate-600'
                          }`}
                        >
                          <EyeOff className="w-5 h-5" />
                        </div>
                      ) : wp.url.startsWith('gradient:') ? (
                        <div
                          className={`h-12 w-full rounded-lg ${
                            wp.url === 'gradient:aurora'
                              ? 'bg-gradient-to-br from-indigo-950 via-cyan-900 to-emerald-950'
                              : wp.url === 'gradient:daylight'
                              ? 'bg-gradient-to-br from-sky-200 via-white to-indigo-200 border border-slate-200/70'
                              : wp.url === 'gradient:pearl'
                              ? 'bg-gradient-to-br from-rose-100 via-sky-100 to-violet-100 border border-slate-200/70'
                              : 'bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900'
                          }`}
                        />
                      ) : (
                        <img
                          src={wp.url}
                          alt={isAr ? wp.name : wp.nameEn || wp.name}
                          className="h-12 w-full object-cover rounded-lg"
                        />
                      )}
                      <div className="text-[11px] font-semibold truncate">
                        {isAr ? wp.name : wp.nameEn || wp.name}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!themePermissions.allowWallpaperChange) return;
                    const clean = customWallpaperInput.trim();
                    if (/^https?:\/\//i.test(clean)) {
                      onChangeWallpaper(clean);
                    }
                  }}
                  className="flex-1 min-w-0 sm:min-w-[240px] flex items-center gap-2"
                >
                  <input
                    type="url"
                    disabled={!themePermissions.allowWallpaperChange}
                    value={customWallpaperInput}
                    onChange={(e) => setCustomWallpaperInput(e.target.value)}
                    placeholder={
                      isAr
                        ? 'أو ضع رابط صورة خلفية مخصصة (https://...)...'
                        : 'Or paste a custom wallpaper image URL (https://...)...'
                    }
                    dir="ltr"
                    className={`astravex-app-input flex-1 px-3 py-2 rounded-xl text-xs outline-none disabled:opacity-40 ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!themePermissions.allowWallpaperChange}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </form>
                <label
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    !themePermissions.allowWallpaperChange
                      ? 'opacity-40 pointer-events-none'
                      : isDark
                      ? 'bg-purple-600/20 border-purple-400/35 text-purple-200 hover:bg-purple-600/30'
                      : 'bg-purple-500/15 border-purple-500/35 text-purple-800 hover:bg-purple-500/25'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isAr ? 'رفع صورة / GIF من جهازك' : 'Upload Image / GIF'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!themePermissions.allowWallpaperChange}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) readImageFileToDataUrl(file, (d) => onChangeWallpaper(d));
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Permissions & 9 Interactive Dialogs Control Center */}
          {permissionPolicies && (
            <div
              className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
                isDark ? 'border-white/12' : 'border-white/85'
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  <div>
                    <h3 className="text-sm font-bold">
                      {language === 'ar'
                        ? 'مركز الصلاحيات والنوافذ التفاعلية (9 أنواع)'
                        : 'Permissions & Interactive Dialogs Center (9 Types)'}
                    </h3>
                    <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {language === 'ar'
                        ? 'تحكم في كل طلبات المواقع والأمان (مشاركة الشاشة، الميكروفون، الكاميرا، الملفات، الموقع، الإشعارات، التنزيلات، الحذف، والروابط الخارجية)'
                        : 'Configure site requests & safety confirmations or preview any dialog instantly.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {(
                  [
                    'screen_share',
                    'microphone',
                    'camera',
                    'file_picker',
                    'geolocation',
                    'notifications',
                    'download_confirm',
                    'delete_confirm',
                    'external_link',
                  ] as PermissionKind[]
                ).map((kind) => {
                  const meta = getPermissionMeta(kind, language);
                  const Icon = meta.icon;
                  const policy = permissionPolicies[kind] || 'ask';
                  return (
                    <div
                      key={kind}
                      className="astravex-app-card p-3.5 rounded-xl space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${meta.bgClass}`}>
                            <Icon className={`w-3.5 h-3.5 ${meta.colorClass}`} />
                          </div>
                          <span className="text-xs font-bold truncate">{meta.title}</span>
                        </div>
                        {onTestPermissionPrompt && (
                          <button
                            type="button"
                            onClick={() => onTestPermissionPrompt(kind)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                              isDark ? 'bg-white/10 hover:bg-white/20 text-sky-300' : 'bg-slate-900/5 border border-slate-300/70 hover:bg-slate-900/10 text-sky-700'
                            }`}
                          >
                            {language === 'ar' ? 'معاينة' : 'Test'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1 text-[11px]">
                        {(
                          [
                            { val: 'ask' as const, label: language === 'ar' ? 'اسألني' : 'Ask' },
                            { val: 'allow' as const, label: language === 'ar' ? 'سماح' : 'Allow' },
                            { val: 'deny' as const, label: language === 'ar' ? 'حظر' : 'Deny' },
                          ]
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => onChangePermissionPolicy?.(kind, opt.val)}
                            className={`py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                              policy === opt.val
                                ? opt.val === 'allow'
                                  ? 'bg-emerald-600 text-white'
                                  : opt.val === 'deny'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-indigo-600 text-white'
                                : isDark
                                ? 'bg-white/8 hover:bg-white/15 text-slate-300'
                                : 'bg-slate-900/5 border border-slate-300/60 hover:bg-slate-900/10 text-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Adaptive Speed & 50/50 Performance Split Card */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Zap className="w-5 h-5 text-emerald-500" />
                <div>
                  <h3 className="text-sm font-bold">
                    {isAr
                      ? 'سرعة الموقع والأداء التلقائي حسب جهازك (Adaptive Speed + 50/50)'
                      : 'Adaptive Site Speed & Performance Split (Auto + 50/50)'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr
                      ? 'يقيس قوة المعالج والذاكرة وكرت الشاشة تلقائياً ليضبط إطارات البث ودقة المواقع لأقصى سلاسة بدون تقطيع'
                      : 'Measures CPU, memory, and GPU automatically to tune frame rate and site quality for zero stutter.'}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                  isDark
                    ? 'bg-sky-500/20 border-sky-400/30 text-sky-300'
                    : 'bg-sky-500/15 border-sky-500/35 text-sky-800'
                }`}
              >
                {isAr
                  ? `فئة جهازك: ${deviceSpeed.pcClassLabel} · يوتيوب ${deviceSpeed.maxVideoQuality} · ${deviceSpeed.targetFps} FPS`
                  : `${deviceSpeed.pcClassLabelEn} · YouTube ${deviceSpeed.maxVideoQuality} · ${deviceSpeed.targetFps} FPS`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(
                [
                  {
                    id: 'auto' as const,
                    title: isAr ? 'تلقائي حسب جهازك (موصى به)' : 'Auto Hardware Match (Recommended)',
                    desc: isAr
                      ? `${deviceSpeed.summaryAr} — يضبط السرعة حتى ${deviceSpeed.targetFps} FPS`
                      : `${deviceSpeed.summaryEn} — Tunes speed up to ${deviceSpeed.targetFps} FPS`,
                  },
                  {
                    id: 'balanced' as const,
                    title: isAr ? 'متوازن 50/50' : 'Balanced 50/50',
                    desc: isAr
                      ? 'نصف للمتصفح ونصف للـ PC — أداء ثابت ومستقر'
                      : 'Half for browser, half for PC — steady & reliable performance',
                  },
                  {
                    id: 'browser_lite' as const,
                    title: isAr ? 'توفير خفيف للبطاطا' : 'Lite Potato Saver',
                    desc: isAr
                      ? 'ضغط أقل واستجابة سريعة على الأجهزة الضعيفة والنت البطيء'
                      : 'Lower load & snappy response on low-end PCs and slow networks',
                  },
                  {
                    id: 'pc_boost' as const,
                    title: isAr ? 'أقصى سرعة وجودة (PC Boost)' : 'Max Speed & Quality (PC Boost)',
                    desc: isAr
                      ? 'أولوية لدقة الكمبيوتر العالية 1080p والألعاب السحابية'
                      : 'Prioritizes crisp 1080p desktop playback and Cloud Gaming',
                  },
                ]
              ).map((opt) => {
                const active = splitMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSplitMode(opt.id)}
                    className={`p-3.5 rounded-xl border text-start space-y-1 transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/12 ring-1 ring-emerald-400/40'
                        : 'astravex-app-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{opt.title}</span>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop PC Mode + Chrome Extension MV3 + Tauri WebView2 */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-cyan-500" />
                <div>
                  <h3 className="text-sm font-bold">{t.engineSectionTitle}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{t.engineSectionDesc}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {onDownloadChromeExtension && (
                  <button
                    type="button"
                    onClick={onDownloadChromeExtension}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Puzzle className="w-4 h-4" />
                    <span>{t.downloadChromeExt}</span>
                  </button>
                )}
                {onDownloadTauriDesktop && (
                  <button
                    type="button"
                    onClick={onDownloadTauriDesktop}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <MonitorDown className="w-4 h-4" />
                    <span>Tauri WebView2 (.zip)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Microsoft.Web.WebView2 v1.0.4402.50 Native Bridge & Chromium Host Engine Switcher */}
            <div className="astravex-app-card p-4 rounded-xl space-y-3 border border-emerald-500/30">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span dir="ltr">
                    {hostEngineChoice === 'chromium'
                      ? `Chromium Engine v${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION} · Blink / V8`
                      : `${WEBVIEW2_PACKAGE_META.id} v${WEBVIEW2_PACKAGE_META.version} · window.BrowserBridge`}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400" dir="ltr">
                  {hostEngineChoice === 'chromium'
                    ? 'Engine: Chromium'
                    : hostEngineChoice === 'webview2'
                    ? `Engine: WebView2 (${detectNativeBridgeRuntime()})`
                    : `Host: ${detectNativeBridgeRuntime()}`}
                </span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? detectNativeBridgeRuntime() === 'webview2'
                    ? 'محرك Astravex المستقل الأصلي نشط حالياً — تفتح جميع المواقع مباشرة بدون Proxy أو أي واجهة خارجية.'
                    : 'في معاينة الويب الحالية تمر المواقع عبر Proxy (/api/web-render). لتشغيل تطبيق Astravex المستقل مباشرة بدون بروكسي، نزّل وشغّل مثبت Astravex-Setup.bat.'
                  : detectNativeBridgeRuntime() === 'webview2'
                  ? 'Astravex Standalone Engine is active — websites render directly with zero proxy rewriting or external browser chrome.'
                  : 'In web-preview mode, websites load via Proxy (/api/web-render). To run the real standalone desktop app with zero proxy, download and run Astravex-Setup.bat.'}
              </p>
              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                {onSelectHostEngine && (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectHostEngine('webview2', { triggerInstaller: true })}
                      className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        hostEngineChoice === 'webview2'
                          ? 'bg-sky-600 text-white'
                          : 'bg-sky-600/85 hover:bg-sky-500 text-white'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {language === 'ar'
                          ? 'تثبيت واعتماد WebView2 (موصى به)'
                          : 'Install & Use WebView2 (Recommended)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectHostEngine('chromium')}
                      className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                        hostEngineChoice === 'chromium'
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : isDark
                          ? 'border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/15'
                          : 'border-emerald-500/40 text-emerald-800 hover:bg-emerald-500/10'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>
                        {language === 'ar'
                          ? `جلب واعتماد محرك Chromium (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION})`
                          : `Use Chromium Engine (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION})`}
                      </span>
                    </button>
                  </>
                )}
                {onOpenEngineSetup && (
                  <button
                    type="button"
                    onClick={onOpenEngineSetup}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      isDark
                        ? 'border-white/15 text-slate-200 hover:bg-white/10'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {language === 'ar' ? 'إعادة فتح نافذة الاختيار' : 'Open Setup Prompt'}
                  </button>
                )}
              </div>
              <div
                className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 flex-wrap ${
                  isDark ? 'bg-slate-950/60 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-200'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className={`text-[11px] font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                    {language === 'ar'
                      ? 'تثبيت الجوال: افتح وضع التطبيق ثم اختر "إضافة إلى الشاشة الرئيسية"'
                      : 'Mobile App: Open fullscreen mode, then "Add to Home Screen"'}
                  </div>
                  <div className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {language === 'ar'
                      ? 'ملفات .sh و .bat تُعرض كنص على الجوال، لذلك ثبّت التطبيق من Chrome أو Safari مباشرة.'
                      : 'Script files (.sh / .bat) open as text on phones — install directly from Chrome or Safari.'}
                  </div>
                </div>
                <a
                  href="/?standalone=1"
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Globe className="w-3 h-3" />
                  <span>{language === 'ar' ? 'فتح كتطبيق' : 'Open App'}</span>
                </a>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono pt-1">
                <a
                  href="/api/windows-setup-bat-v17"
                  download="Astravex-Setup-v17.bat"
                  target="_self"
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'ويندوز PC v17.4 (Astravex-Setup-v17.bat)' : 'Windows PC v17.4 (.bat)'}</span>
                </a>
                <a
                  href="/api/mobile-run?download=1"
                  download="astravex-mobile.sh"
                  target="_self"
                  className="px-2.5 py-1 rounded-lg bg-slate-600 hover:bg-slate-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'سكربت Termux فقط (.sh)' : 'Termux CLI Script (.sh)'}</span>
                </a>
                <a
                  href="/api/windows-ready-package"
                  download="Astravex-Windows-WebView2-Ready.zip"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'نسخة Windows جاهزة (بدون أدوات تطوير)' : 'Ready Windows WebView2 (.zip)'}</span>
                </a>
                <a
                  href="/api/android-apk-builder-bat"
                  download="Astravex-APK-Builder.bat"
                  className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'صانع APK تلقائي (Windows .bat)' : 'Auto APK Builder (.bat)'}</span>
                </a>
                <a
                  href="/api/android-apk-builder-sh"
                  download="build-astravex-apk.sh"
                  className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'صانع APK تلقائي (.sh)' : 'Auto APK Builder (.sh)'}</span>
                </a>
                <a
                  href="/api/android-setup-sh"
                  download="Astravex-Android-Setup.sh"
                  className="px-2.5 py-1 rounded-lg bg-green-700 hover:bg-green-600 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'أوامر تثبيت Android (.sh)' : 'Android Setup Script (.sh)'}</span>
                </a>
                <a
                  href="/api/android-package"
                  download="Astravex-Android-App.zip"
                  className="px-2.5 py-1 rounded-lg bg-lime-600 hover:bg-lime-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'مشروع Android 17 SDK (.zip · API 37 · من 5.0+)' : 'Android 17 SDK (.zip · API 37 · minSdk 21)'}</span>
                </a>
                <a
                  href="/api/ios-package"
                  download="Astravex-iOS-App.zip"
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'مشروع Apple iOS SDK (Xcode .zip + IPA)' : 'Apple iOS SDK (Xcode .zip + IPA)'}</span>
                </a>
                <a
                  href="/api/ios-setup-sh"
                  download="Astravex-iOS-Setup.sh"
                  className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'أوامر ربط Xcode على Mac (.sh)' : 'macOS Xcode Setup (.sh)'}</span>
                </a>
                <a
                  href="/api/linux-setup-sh"
                  download="Astravex-Setup.sh"
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-sans font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'مثبت Linux (Astravex-Setup.sh)' : 'Linux Setup (.sh)'}</span>
                </a>
                <a
                  href="/api/linux-package"
                  download="Astravex-Linux-Ready.zip"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-violet-400/35 text-violet-300 hover:bg-white/10' : 'border-violet-400 text-violet-800 hover:bg-violet-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'حزمة Linux (.zip)' : 'Linux Pack (.zip)'}</span>
                </a>
                <a
                  href="/api/legacy-2025-bat"
                  download="Astravex-2025-Memorial.bat"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-amber-400/35 text-amber-300 hover:bg-white/10' : 'border-amber-400 text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'النسخة التذكارية 2025 (.bat)' : '2025 Memorial (.bat)'}</span>
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.webview2StandaloneX64Url}
                  download="AstravexWebCoreRuntimeX64.exe"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-sky-400/35 text-sky-300 hover:bg-white/10' : 'border-sky-400 text-sky-800 hover:bg-sky-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'مثبت WebView2 x64 (بدون إنترنت)' : 'WebView2 x64 Offline (.exe)'}</span>
                </a>
                <a
                  href="/api/tauri-desktop-package"
                  download="Astravex-Tauri-Desktop.zip"
                  target="_self"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-indigo-400/35 text-indigo-300 hover:bg-white/10' : 'border-indigo-400 text-indigo-800 hover:bg-indigo-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'حزمة Tauri Desktop (.zip)' : 'Tauri Desktop (.zip)'}</span>
                </a>
                <a
                  href="/api/windows-restore-icons-bat"
                  download="Restore-File-Icons.bat"
                  target="_self"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-cyan-400/35 text-cyan-300 hover:bg-white/10' : 'border-cyan-400 text-cyan-800 hover:bg-cyan-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'استعادة أيقونات الملفات (.bat)' : 'Restore File Icons (.bat)'}</span>
                </a>
                <a
                  href="/api/android-apk?auto=1"
                  download="Astravex-Android-App.zip"
                  target="_self"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-lime-400/35 text-lime-300 hover:bg-white/10' : 'border-lime-500 text-lime-800 hover:bg-lime-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'تحميل حزمة الأندرويد (.zip)' : 'Android App Pack (.zip)'}</span>
                </a>
                <a
                  href="/api/copilot-ai-bat"
                  download="CopilotAI-Browser-Setup.bat"
                  target="_self"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-fuchsia-400/35 text-fuchsia-300 hover:bg-white/10' : 'border-fuchsia-400 text-fuchsia-800 hover:bg-fuchsia-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'مثبت Copilot AI Browser (.bat)' : 'Copilot AI Browser (.bat)'}</span>
                </a>
                <a
                  href="/api/downloads-catalog?download=1"
                  download="Astravex-Downloads-Catalog.json"
                  target="_self"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-slate-400/35 text-slate-200 hover:bg-white/10' : 'border-slate-400 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'فهرس الروابط المباشر (JSON)' : 'Downloads Catalog (JSON)'}</span>
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.electronZipUrl}
                  download="Astravex-Chromium-Electron-Desktop.zip"
                  className={`px-2.5 py-1 rounded-lg border font-sans font-bold flex items-center gap-1 ${
                    isDark ? 'border-emerald-400/35 text-emerald-300 hover:bg-white/10' : 'border-emerald-400 text-emerald-800 hover:bg-emerald-50'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>{language === 'ar' ? 'تحميل حزمة Chromium Desktop' : 'Chromium Desktop (.zip)'}</span>
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.nuspecUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-2 py-1 rounded-lg border ${
                    isDark ? 'border-white/15 text-sky-300 hover:bg-white/10' : 'border-slate-300 text-sky-700 hover:bg-slate-100'
                  }`}
                >
                  .nuspec
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-2 py-1 rounded-lg border ${
                    isDark ? 'border-white/15 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  LICENSE.txt
                </a>
                <a
                  href={WEBVIEW2_PACKAGE_META.noticeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-2 py-1 rounded-lg border ${
                    isDark ? 'border-white/15 text-slate-300 hover:bg-white/10' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  NOTICE.txt
                </a>
              </div>
            </div>

            {/* Automatic Platform Detection & 3-Layer Desktop Mode */}
            <div className="astravex-app-card p-4 rounded-xl space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  {platformProfile?.platform === 'mobile' ? (
                    <Smartphone className="w-5 h-5 text-amber-500 shrink-0" />
                  ) : (
                    <Monitor className="w-5 h-5 text-sky-500 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-bold">
                      {platformProfile?.platform === 'mobile' ? t.autoPlatformMobile : t.autoPlatformPc} ·{' '}
                      <span className="font-mono">{platformProfile?.osName || 'Windows'}</span> (
                      <span className="font-mono tabular-nums">{platformProfile?.screenLabel || '1920x1080'}</span>)
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {language === 'ar'
                        ? engineConfig?.engineFamily === 'chromium'
                          ? `محرك Chromium (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION}) هو محرك المواقع والخدمات الحالي (${hostEngineChoice === 'webview2' ? 'وضع WebView2' : 'Chromium المستقل'}).`
                          : engineConfig?.engineFamily === 'webcore'
                          ? `محرك Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION} نشط — يمكنك التبديل إلى Chromium أو Mozilla Gecko من استوديو المحرك.`
                          : `محرك Mozilla Gecko (Firefox ${MOZILLA_GECKO_DEFAULT_VERSION}) نشط للمواقع، ويمكنك التبديل إلى Chromium أو WebView2 في أي وقت.`
                        : engineConfig?.engineFamily === 'chromium'
                        ? `Chromium (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION}) is active for all websites and connected services.`
                        : engineConfig?.engineFamily === 'webcore'
                        ? `Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION} active — switch to Chromium or Mozilla Gecko inside Engine Studio.`
                        : `Mozilla Gecko (Firefox ${MOZILLA_GECKO_DEFAULT_VERSION}) is active — switch to Chromium or WebView2 anytime.`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={onOpenFlags}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30'
                        : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 border border-emerald-500/35'
                    }`}
                  >
                    <span>{isAr ? 'استوديو المحرك (Chromium / Gecko)' : 'Engine Studio (Chromium / Gecko)'}</span>
                  </button>
                  {onToggleDesktopMode && (
                    <button
                      type="button"
                      onClick={onToggleDesktopMode}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        desktopMode
                          ? 'bg-sky-600 hover:bg-sky-500 text-white'
                          : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                      }`}
                    >
                      {desktopMode ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                      <span>{desktopMode ? `${t.desktopMode}: ON ✓` : `${t.mobileMode}: ON`}</span>
                    </button>
                  )}
                </div>
              </div>
              <div
                dir="ltr"
                className={`astravex-app-input px-3 py-2 rounded-lg text-[11px] font-mono break-all ${
                  isDark ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              >
                {engineConfig?.pinnedUserAgent?.trim()
                  ? `Active Engine UA: ${engineConfig.pinnedUserAgent}`
                  : engineConfig?.engineFamily === 'chromium'
                  ? `Chromium Blink/V8 (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION}) · Chrome Web Store & WebGPU/WebGL2 Connected`
                  : engineConfig?.engineFamily === 'webcore'
                  ? `WebCore Auto Native: ${typeof navigator !== 'undefined' ? navigator.userAgent : `Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION}`}`
                  : `Mozilla Gecko (Firefox ${MOZILLA_GECKO_DEFAULT_VERSION}) · Mozilla Services API Connected`}
              </div>
            </div>

            <div className="astravex-app-card p-3.5 rounded-xl text-xs flex items-center justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="font-bold">{t.chromeExtTitle}</div>
                <div className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{t.chromeExtDesc}</div>
              </div>
              <span className={`font-mono text-[11px] px-2.5 py-1 rounded-lg shrink-0 ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-500/15 text-indigo-700'}`} dir="ltr">
                manifest.json + index.html (newtab)
              </span>
            </div>
          </div>

          {/* Memory Saver & Safe Lite Page Boost Bookmarklet */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <MoonStar className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="text-sm font-bold">{t.memorySaver}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr
                      ? 'تجميد التبويبات غير النشطة تلقائياً لتحرير الرام على الكمبيوتر، مع وضع خفيف-آمن للثقيل من المواقع'
                      : 'Automatically freeze idle background tabs to free PC RAM, plus a Safe Lite mode for heavy sites.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {onToggleSmartPerformance && (
                  <button
                    type="button"
                    onClick={onToggleSmartPerformance}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      smartPerformance
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : isDark
                        ? 'bg-white/10 hover:bg-white/15 text-slate-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {smartPerformance
                        ? isAr
                          ? 'الأداء الذكي (Smart Performance): مفعّل ✓'
                          : 'Smart Performance: ON ✓'
                        : isAr
                        ? 'تفعيل الأداء الذكي (Smart Performance)'
                        : 'Enable Smart Performance'}
                    </span>
                  </button>
                )}
                {onSleepIdleTabs && (
                  <button
                    type="button"
                    onClick={onSleepIdleTabs}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MoonStar className="w-3.5 h-3.5" />
                    <span>{t.sleepIdleTabs}</span>
                  </button>
                )}
              </div>
            </div>

            {smartPerformance && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 flex-wrap ${
                  isDark
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    {isAr
                      ? isWeakDevice
                        ? 'تم رصد جهاز خفيف/متوسط: تجميد تلقائي للتبويبات كل 45 ثانية، تقليل العمليات الخلفية، وإيقاف التأثيرات الثقيلة لمنع تهنيج الجهاز.'
                        : 'الأداء الذكي نشط: يوزع الرام بذكاء، يوقف رسم العناصر أثناء التمرير السريع، ويمنع تكدس التبويبات في الذاكرة.'
                      : isWeakDevice
                      ? 'Lite/Weak PC detected: auto-sleeping idle tabs after 45s, trimming background processes, and disabling heavy GPU motion.'
                      : 'Smart Performance active: dynamically caps live tabs, pauses hover repaints while scrolling, and prevents RAM bloat.'}
                  </span>
                </div>
              </div>
            )}

            {onChangeMemorySaverMode && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {(
                  [
                    {
                      id: 'off' as const,
                      title: isAr ? 'إيقاف (Off)' : 'Off',
                      desc: isAr ? 'إبقاء كل التبويبات نشطة طوال الوقت' : 'Keep all tabs active at all times',
                    },
                    {
                      id: 'balanced' as const,
                      title: isAr ? 'متوازن (Balanced · 5m)' : 'Balanced (5m)',
                      desc: isAr ? 'تنويم التبويبات الخلفية بعد 5 دقائق خمول' : 'Sleep background tabs after 5 minutes of inactivity',
                    },
                    {
                      id: 'maximum' as const,
                      title: isAr ? 'أقصى توفير (Max · 90s)' : 'Maximum Saver (90s)',
                      desc: isAr ? 'تحرير فوري للرام عند فتح تبويبات كثيرة' : 'Aggressive RAM release when many tabs are open',
                    },
                  ]
                ).map((modeOpt) => {
                  const active = memorySaverMode === modeOpt.id;
                  return (
                    <button
                      key={modeOpt.id}
                      type="button"
                      onClick={() => onChangeMemorySaverMode(modeOpt.id)}
                      className={`p-3 rounded-xl border text-start space-y-1 transition-all cursor-pointer ${
                        active
                          ? isDark
                            ? 'border-indigo-400 bg-indigo-500/15 ring-1 ring-indigo-400/40'
                            : 'border-indigo-500 bg-indigo-500/12 ring-1 ring-indigo-400/40'
                          : 'astravex-app-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{modeOpt.title}</span>
                        {active && <Check className="w-3.5 h-3.5 text-indigo-500 shrink-0" />}
                      </div>
                      <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{modeOpt.desc}</p>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="astravex-app-card p-3.5 rounded-xl space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  <span>
                    {isAr
                      ? `${t.liteBoost} (Bookmarklet خفيف-آمن لأي متصفح)`
                      : `${t.liteBoost} (Safe Lite Bookmarklet for any browser)`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(safeLiteBookmarklet).catch(() => {});
                    setBookmarkletCopied(true);
                    setTimeout(() => setBookmarkletCopied(false), 2000);
                  }}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {bookmarkletCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>
                    {bookmarkletCopied
                      ? isAr
                        ? 'تم النسخ ✓'
                        : 'Copied ✓'
                      : isAr
                      ? 'نسخ كود خفيف-آمن'
                      : 'Copy Safe Lite Code'}
                  </span>
                </button>
              </div>
              <pre
                dir="ltr"
                data-ax-keep-color="1"
                className="text-[10px] font-mono p-2.5 rounded-lg overflow-x-auto select-all bg-slate-950/90 text-emerald-300 border border-white/10"
              >
                {safeLiteBookmarklet}
              </pre>
            </div>
          </div>

          {/* Chrome Web Store Extensions Shortcut */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border flex items-center justify-between flex-wrap gap-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl bg-sky-500/15 ${isDark ? 'text-sky-400' : 'text-sky-600'}`}>
                <Puzzle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold">
                  {isAr ? 'إضافات Chrome Web Store' : 'Chrome Web Store Extensions'}
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr
                    ? 'تصفح سوق Chrome الإلكتروني مباشرة وثبّت الإضافات إلى Astravex بضغطة زر عبر السحابة'
                    : 'Browse the Chrome Web Store directly and install extensions into Astravex in one click.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenChromeStore}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isAr ? 'فتح Chrome Web Store' : 'Open Chrome Web Store'}
            </button>
          </div>

          {/* Google OAuth Client ID & Account (Firebase + astravex.login.com Portal) */}
          <div
            data-ax-guide="settings-firebase-login-card"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-emerald-500" />
                <div>
                  <h3 className="text-sm font-bold">
                    {isAr
                      ? 'بوابة تسجيل الدخول المعدّلة عبر Firebase (astravex.login.com)'
                      : 'Firebase Login Portal (astravex.login.com)'}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {user
                      ? isAr
                        ? `مسجل عبر Firebase كـ ${user.email}`
                        : `Signed in via Firebase as ${user.email}`
                      : vaultProfile
                      ? isAr
                        ? `مسجل في Astravex كـ ${vaultProfile.email}`
                        : `Signed in to Astravex as ${vaultProfile.email}`
                      : isAr
                      ? 'افتح بوابة astravex.login.com المبنية على Firebase لإنشاء حساب أو التبديل لحساب آخر بكود astravex.cods'
                      : 'Open the Firebase-backed astravex.login.com portal to sign in or switch accounts with astravex.cods.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-ax-guide="settings-firebase-login-btn"
                onClick={handleGoogleIdentityPrompt}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {user || vaultProfile
                    ? isAr
                      ? 'إدارة / تبديل الحساب (astravex.login.com)'
                      : 'Manage / Switch Account (astravex.login.com)'
                    : isAr
                    ? 'تسجيل الدخول عبر Firebase'
                    : 'Sign In via Firebase'}
                </span>
              </button>
            </div>

            {gsiStatus && (
              <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                <CheckCircle2 className="w-4 h-4" />
                <span>{gsiStatus}</span>
              </div>
            )}
          </div>

          {/* Integrated Free & Pro VPN + Cross-Platform Support */}
          <div
            data-ax-guide="settings-vpn-section"
            className={`vortex-glass-card p-6 rounded-2xl border space-y-4 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-emerald-500" />
                <div>
                  <h3 className="text-sm font-bold">
                    {t.vpnLabel} · {t.noAccountRequired}
                  </h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t.crossPlatformDesc}
                  </p>
                </div>
              </div>
              {onToggleVpn && (
                <button
                  type="button"
                  onClick={onToggleVpn}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    vpnEnabled ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                  }`}
                >
                  {vpnEnabled ? `${t.vpnConnected} (ON)` : t.vpnDisconnected}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {(
                [
                  { id: 'free' as const, title: t.freeVpn, desc: 'WireGuard ChaCha20 · Zero Account · Header Scrubbing + WebRTC Guard' },
                  { id: 'pro' as const, title: t.proVpn, desc: 'Multi-Hop Routing · Strict Referer Strip · Priority Turbo Nodes' },
                ]
              ).map((opt) => {
                const active = vpnTier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeVpnTier?.(opt.id)}
                    className={`p-3.5 rounded-xl border text-start space-y-1 transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/40'
                        : 'astravex-app-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{opt.title}</span>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
              {(
                [
                  { id: 'auto' as const, label: 'Auto Node' },
                  { id: 'de' as const, label: 'Germany (DE)' },
                  { id: 'nl' as const, label: 'Netherlands (NL)' },
                  { id: 'us' as const, label: 'USA (NY)' },
                  { id: 'uk' as const, label: 'London (UK)' },
                  { id: 'jp' as const, label: 'Tokyo (JP)' },
                ]
              ).map((node) => {
                const active = vpnRegion === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onChangeVpnRegion?.(node.id)}
                    className={`px-3 py-2 rounded-xl border font-semibold text-center cursor-pointer transition-colors ${
                      active
                        ? isDark
                          ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                          : 'border-sky-500 bg-sky-500/15 text-sky-800'
                        : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-800'}`
                    }`}
                  >
                    {node.label}
                  </button>
                );
              })}
            </div>

            <div className={`pt-3 border-t space-y-2 ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
              <div className="text-xs font-bold">{t.crossPlatformTitle}</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-[11px]">
                {[
                  { name: 'Windows PC', detail: 'Tauri WebView2 + Web' },
                  { name: 'macOS', detail: 'Apple Silicon & Intel' },
                  { name: 'Linux', detail: 'AppImage & Web' },
                  { name: 'Android', detail: 'Phones & Tablets' },
                  { name: 'iPhone', detail: 'iOS Safari PWA' },
                  { name: 'iPad', detail: 'Desktop & Touch View' },
                ].map((plat) => (
                  <div
                    key={plat.name}
                    className="astravex-app-card p-2.5 rounded-xl"
                  >
                    <div className={`font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>{plat.name}</div>
                    <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{plat.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Privacy */}
          <div
            className={`vortex-glass-card p-6 rounded-2xl border space-y-2 ${
              isDark ? 'border-white/12' : 'border-white/85'
            }`}
          >
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-orange-400" />
              <h3 className="text-sm font-bold">
                {isAr
                  ? 'حماية Astravex الذكية واستثناء أخبار Bing'
                  : 'Astravex Smart Shield & Bing News Exception'}
              </h3>
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? 'يحظر درع Astravex جميع الإعلانات والمتتبعات عبر الإنترنت باستثناء موجز أخبار Bing المباشرة في أسفل الصفحة الرئيسية — مع VPN مجاني مدمج وتصفح سريع للكمبيوتر بدون الحاجة لأي حساب.'
                : 'Astravex Shield blocks ads and trackers across the web except for the live Bing News feed on your Home page — paired with an integrated free VPN and fast desktop browsing with no account required.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
