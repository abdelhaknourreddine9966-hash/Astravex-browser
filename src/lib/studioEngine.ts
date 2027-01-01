import {
  AstravexStudioConfig,
  DEFAULT_ASTRAVEX_STUDIO_CONFIG,
  OmniboxSize,
  StudioCornerRadius,
  StudioFontFamily,
  StudioFxIntensity,
  VortexThemePreset,
} from '../types';
import { DEFAULT_WALLPAPER_URL } from '../data/themes';

export const STUDIO_CONFIG_STORAGE_KEY = 'astravex_studio_config_v1';

const RADIUS_MAP: Record<StudioCornerRadius, string> = {
  sharp: '4px',
  classic: '10px',
  rounded: '16px',
  ultra: '24px',
};

const FONT_STACK_MAP: Record<StudioFontFamily, string> = {
  jakarta_cairo: "'Plus Jakarta Sans', 'Cairo', system-ui, sans-serif",
  tajawal: "'Tajawal', 'Plus Jakarta Sans', 'Cairo', sans-serif",
  system: "system-ui, -apple-system, 'Segoe UI', 'Cairo', sans-serif",
  mono: "'JetBrains Mono', 'Cairo', monospace",
  editorial: "'Playfair Display', 'Cairo', Georgia, serif",
};

const OPTIONAL_FONT_LINKS: Partial<Record<StudioFontFamily, string>> = {
  tajawal: 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap',
  editorial: 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&display=swap',
};

const VALID_STARTUP_MODES = new Set(['continue', 'new_tab', 'custom_pages']);
const VALID_SHAPES = new Set(['off', 'orbs', 'geometric', 'hexgrid', 'waves']);
const VALID_FINISHES = new Set(['crystal', 'frost', 'obsidian', 'mesh']);
const VALID_TAB_TRANSITIONS = new Set(['smooth', 'snappy', 'morph']);

export function normalizeStartupUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^astravex:\/\//i.test(trimmed)) return trimmed.toLowerCase();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      return u.toString();
    } catch {
      return null;
    }
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    try {
      return new URL(`https://${trimmed}`).toString();
    } catch {
      return null;
    }
  }
  return null;
}

export function loadStudioConfig(): AstravexStudioConfig {
  try {
    const raw = localStorage.getItem(STUDIO_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AstravexStudioConfig>;
      const safeUrls = Array.isArray(parsed.startupUrls)
        ? parsed.startupUrls
            .filter((u): u is string => typeof u === 'string')
            .map(normalizeStartupUrl)
            .filter((u): u is string => Boolean(u))
            .slice(0, 10)
        : DEFAULT_ASTRAVEX_STUDIO_CONFIG.startupUrls;
      return {
        ...DEFAULT_ASTRAVEX_STUDIO_CONFIG,
        ...parsed,
        brandTitle:
          typeof parsed.brandTitle === 'string' && parsed.brandTitle.trim()
            ? parsed.brandTitle.trim().slice(0, 32)
            : DEFAULT_ASTRAVEX_STUDIO_CONFIG.brandTitle,
        brandSubtitle: typeof parsed.brandSubtitle === 'string' ? parsed.brandSubtitle.slice(0, 64) : '',
        customGreeting: typeof parsed.customGreeting === 'string' ? parsed.customGreeting.slice(0, 100) : '',
        startupMode:
          typeof parsed.startupMode === 'string' && VALID_STARTUP_MODES.has(parsed.startupMode)
            ? parsed.startupMode
            : DEFAULT_ASTRAVEX_STUDIO_CONFIG.startupMode,
        startupUrls: safeUrls.length > 0 ? safeUrls : [...DEFAULT_ASTRAVEX_STUDIO_CONFIG.startupUrls],
        ambientShapes:
          typeof parsed.ambientShapes === 'string' && VALID_SHAPES.has(parsed.ambientShapes)
            ? parsed.ambientShapes
            : DEFAULT_ASTRAVEX_STUDIO_CONFIG.ambientShapes,
        surfaceFinish:
          typeof parsed.surfaceFinish === 'string' && VALID_FINISHES.has(parsed.surfaceFinish)
            ? parsed.surfaceFinish
            : DEFAULT_ASTRAVEX_STUDIO_CONFIG.surfaceFinish,
        tabTransition:
          typeof parsed.tabTransition === 'string' && VALID_TAB_TRANSITIONS.has(parsed.tabTransition)
            ? parsed.tabTransition
            : DEFAULT_ASTRAVEX_STUDIO_CONFIG.tabTransition,
      };
    }
  } catch {}
  return { ...DEFAULT_ASTRAVEX_STUDIO_CONFIG };
}

export function saveStudioConfig(config: AstravexStudioConfig): void {
  try {
    localStorage.setItem(STUDIO_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

export function applyStudioConfigToDom(config: AstravexStudioConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-ax-radius', config.cornerRadius);
  root.setAttribute('data-ax-fx-intensity', config.fxIntensity);
  root.setAttribute('data-ax-shapes', config.ambientShapes || 'geometric');
  root.setAttribute('data-ax-finish', config.surfaceFinish || 'crystal');
  root.setAttribute('data-ax-tab-anim', config.tabTransition || 'smooth');
  root.style.setProperty('--ax-ui-radius', RADIUS_MAP[config.cornerRadius] || '16px');
  root.style.setProperty('--ax-font-stack', FONT_STACK_MAP[config.fontFamily] || FONT_STACK_MAP.jakarta_cairo);

  const fontHref = OPTIONAL_FONT_LINKS[config.fontFamily];
  if (fontHref) {
    const id = `ax-studio-font-${config.fontFamily}`;
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = fontHref;
      document.head.appendChild(link);
    }
  }
}

let sharedAudioCtx: AudioContext | null = null;

export function playStudioUiClick(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.032);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {}
}

export interface StudioFullPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  previewGradient: string;
  isDark: boolean;
  themePreset: VortexThemePreset;
  wallpaper: string;
  transparencyLevel: number;
  glassBlurEnabled: boolean;
  animatedWallpaper: boolean;
  omniboxSize: OmniboxSize;
  showBookmarksBar: boolean;
  customThemeColors: {
    bgHex: string;
    surfaceHex: string;
    primaryColor: string;
    accentSecondary: string;
  } | null;
  studio: Partial<AstravexStudioConfig>;
}

export const ASTRAVEX_STUDIO_PRESETS: StudioFullPreset[] = [
  {
    id: 'cosmic-pro',
    nameAr: 'كوزميك الاحترافي (الافتراضي)',
    nameEn: 'Astravex Cosmic Pro',
    descAr: 'زجاج فضائي متوازن مع مؤثرات فائقة وشريط كامل',
    descEn: 'Balanced cosmic glass with ultra FX and full layout',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #0284c7 100%)',
    isDark: true,
    themePreset: 'indigo',
    wallpaper: DEFAULT_WALLPAPER_URL,
    transparencyLevel: 32,
    glassBlurEnabled: true,
    animatedWallpaper: true,
    omniboxSize: 'comfortable',
    showBookmarksBar: true,
    customThemeColors: null,
    studio: {
      cornerRadius: 'rounded',
      fontFamily: 'jakarta_cairo',
      sidebarPosition: 'start',
      sidebarCompact: false,
      showBottomBar: false,
      fxIntensity: 'ultra',
      clickRipples: true,
      ambientShapes: 'geometric',
      surfaceFinish: 'crystal',
      cursorSpotlight: true,
      tabTransition: 'smooth',
      homeShowBrandLogo: true,
      homeShowSearchBar: true,
      homeShowVisitedTiles: true,
      homeShowPerfCard: true,
      homeShowAiCard: true,
      homeShowUpdatesCard: true,
      homeShowUtilityStrip: true,
    },
  },
  {
    id: 'crystal-daylight',
    nameAr: 'كريستال النهاري المشرق',
    nameEn: 'Crystal Daylight',
    descAr: 'وضع فاتح شفاف بنعومة فائقة وحواف دائرية مريحة',
    descEn: 'Bright frosted glass with ultra-smooth pill edges',
    previewGradient: 'linear-gradient(135deg, #e0f2fe 0%, #eef2ff 50%, #f8fafc 100%)',
    isDark: false,
    themePreset: 'indigo',
    wallpaper: 'gradient:daylight',
    transparencyLevel: 26,
    glassBlurEnabled: true,
    animatedWallpaper: true,
    omniboxSize: 'comfortable',
    showBookmarksBar: true,
    customThemeColors: {
      bgHex: '#eef4ff',
      surfaceHex: '#ffffff',
      primaryColor: '#4f46e5',
      accentSecondary: '#0ea5e9',
    },
    studio: {
      cornerRadius: 'ultra',
      fontFamily: 'tajawal',
      sidebarPosition: 'start',
      sidebarCompact: false,
      showBottomBar: false,
      fxIntensity: 'balanced',
      clickRipples: true,
    },
  },
  {
    id: 'cyber-rgb',
    nameAr: 'سايبر نيون جيمنج',
    nameEn: 'Cyber Neon Gamer',
    descAr: 'توهج أرجواني وسيان مع حواف حادة ومؤثرات قصوى',
    descEn: 'Neon violet & cyan glow with sharp edges & ultra FX',
    previewGradient: 'linear-gradient(135deg, #0b0718 0%, #7c3aed 55%, #06b6d4 100%)',
    isDark: true,
    themePreset: 'cyberpunk',
    wallpaper: 'gradient:aurora',
    transparencyLevel: 44,
    glassBlurEnabled: true,
    animatedWallpaper: true,
    omniboxSize: 'wide',
    showBookmarksBar: true,
    customThemeColors: {
      bgHex: '#100822',
      surfaceHex: '#1a0e36',
      primaryColor: '#ec4899',
      accentSecondary: '#22d3ee',
    },
    studio: {
      cornerRadius: 'sharp',
      fontFamily: 'jakarta_cairo',
      sidebarPosition: 'start',
      sidebarCompact: false,
      showBottomBar: false,
      fxIntensity: 'ultra',
      clickRipples: true,
      uiClickSounds: true,
    },
  },
  {
    id: 'minimal-zen',
    nameAr: 'الهدوء والبساطة المطلقة',
    nameEn: 'Minimalist Zen',
    descAr: 'شاشة نظيفة بدون شريط جانبي أو بطاقات مزدحمة',
    descEn: 'Distraction-free clean shell with hidden rail & focus search',
    previewGradient: 'linear-gradient(135deg, #111827 0%, #1f2937 60%, #374151 100%)',
    isDark: true,
    themePreset: 'minimal',
    wallpaper: 'none',
    transparencyLevel: 0,
    glassBlurEnabled: false,
    animatedWallpaper: false,
    omniboxSize: 'compact',
    showBookmarksBar: false,
    customThemeColors: null,
    studio: {
      cornerRadius: 'classic',
      fontFamily: 'system',
      sidebarPosition: 'hidden',
      sidebarCompact: true,
      showBottomBar: false,
      fxIntensity: 'off',
      clickRipples: false,
      ambientShapes: 'off',
      surfaceFinish: 'obsidian',
      cursorSpotlight: false,
      tabTransition: 'snappy',
      homeShowBrandLogo: true,
      homeShowSearchBar: true,
      homeShowVisitedTiles: true,
      homeShowPerfCard: false,
      homeShowAiCard: false,
      homeShowUpdatesCard: false,
      homeShowUtilityStrip: false,
    },
  },
  {
    id: 'oled-stealth',
    nameAr: 'أسود OLED الخفي',
    nameEn: 'OLED Stealth',
    descAr: 'أسود نقي لتوفير البطارية مع شريط جانبي مضغوط باليمين',
    descEn: 'Pure OLED black with compact end-aligned rail',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #09090b 65%, #10b981 100%)',
    isDark: true,
    themePreset: 'oled_black',
    wallpaper: 'none',
    transparencyLevel: 12,
    glassBlurEnabled: false,
    animatedWallpaper: false,
    omniboxSize: 'compact',
    showBookmarksBar: false,
    customThemeColors: {
      bgHex: '#000000',
      surfaceHex: '#0a0a0d',
      primaryColor: '#10b981',
      accentSecondary: '#38bdf8',
    },
    studio: {
      cornerRadius: 'classic',
      fontFamily: 'jakarta_cairo',
      sidebarPosition: 'end',
      sidebarCompact: true,
      showBottomBar: false,
      fxIntensity: 'balanced',
      clickRipples: true,
    },
  },
  {
    id: 'dev-terminal',
    nameAr: 'استوديو المبرمجين',
    nameEn: 'Developer Terminal',
    descAr: 'خط أحادي العرض مع حواف حادة وشريط استهلاك دائم',
    descEn: 'Monospace typography, crisp corners, and telemetry on',
    previewGradient: 'linear-gradient(135deg, #06131c 0%, #0c2436 55%, #0284c7 100%)',
    isDark: true,
    themePreset: 'gaming_rgb',
    wallpaper: 'gradient:aurora',
    transparencyLevel: 24,
    glassBlurEnabled: true,
    animatedWallpaper: true,
    omniboxSize: 'comfortable',
    showBookmarksBar: true,
    customThemeColors: {
      bgHex: '#08121c',
      surfaceHex: '#0e1d2d',
      primaryColor: '#38bdf8',
      accentSecondary: '#a78bfa',
    },
    studio: {
      cornerRadius: 'sharp',
      fontFamily: 'mono',
      sidebarPosition: 'start',
      sidebarCompact: true,
      showBottomBar: false,
      fxIntensity: 'balanced',
      clickRipples: true,
      ambientShapes: 'hexgrid',
      surfaceFinish: 'mesh',
      cursorSpotlight: true,
      tabTransition: 'snappy',
      homeShowPerfCard: true,
    },
  },
];
