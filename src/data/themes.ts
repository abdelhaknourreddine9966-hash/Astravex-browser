import { VortexThemePreset } from '../types';
import glassWallpaperImg from '../assets/images/firefox_glass_wallpaper_1795763067574.jpg';
import nebulaBannerImg from '../assets/images/web_explorer_banner_1795709073537.jpg';
import daylightCrystalImg from '../assets/images/astravex_daylight_crystal_1797697905400.jpg';

export const DEFAULT_WALLPAPER_URL = glassWallpaperImg;
export const DAYLIGHT_CRYSTAL_WALLPAPER_URL = daylightCrystalImg;
export const LEGACY_GLASS_WALLPAPER_PATH = '/src/assets/images/firefox_glass_wallpaper_1795763067574.jpg';
export const LEGACY_NEBULA_BANNER_PATH = '/src/assets/images/web_explorer_banner_1795709073537.jpg';

export interface ThemePresetConfig {
  id: VortexThemePreset;
  name: string;
  nameEn?: string;
  swatch: string;
  accentGradient: string;
  buttonBg: string;
  buttonHover: string;
  ringColor: string;
  badgeText: string;
  storeFeatured?: boolean;
  storeDesc?: string;
  storeDescEn?: string;
  recommendedDark?: boolean;
  recommendedWallpaper?: string;
}

export const VORTEX_THEME_PRESETS: Record<VortexThemePreset, ThemePresetConfig> = {
  dark: {
    id: 'dark',
    name: 'Dark الاحترافي',
    nameEn: 'Pro Dark',
    swatch: 'from-slate-800 via-indigo-950 to-slate-900',
    accentGradient: 'from-sky-400 via-indigo-400 to-cyan-400',
    buttonBg: 'bg-slate-800',
    buttonHover: 'hover:bg-slate-700',
    ringColor: 'border-sky-400',
    badgeText: 'text-sky-400',
    storeFeatured: true,
    storeDesc: 'داكن متوازن مريح للعين بظلال ناعمة وتباين عالٍ للقراءة الطويلة',
    storeDescEn: 'Balanced dark theme with soft shadows and crisp contrast for long reading sessions',
    recommendedDark: true,
    recommendedWallpaper: 'gradient:midnight',
  },
  oled_black: {
    id: 'oled_black',
    name: 'OLED Black',
    nameEn: 'OLED Black',
    swatch: 'from-black via-zinc-950 to-neutral-900',
    accentGradient: 'from-white via-sky-300 to-zinc-400',
    buttonBg: 'bg-zinc-900',
    buttonHover: 'hover:bg-zinc-800',
    ringColor: 'border-white/70',
    badgeText: 'text-zinc-200',
    storeFeatured: true,
    storeDesc: 'أسود حقيقي #000000 لشاشات OLED لتوفير البطارية وإظهار المحتوى بأعلى نقاء',
    storeDescEn: 'True #000000 black for OLED displays to save battery and maximize clarity',
    recommendedDark: true,
    recommendedWallpaper: 'gradient:midnight',
  },
  gaming_rgb: {
    id: 'gaming_rgb',
    name: 'Gaming RGB',
    nameEn: 'Gaming RGB',
    swatch: 'from-fuchsia-500 via-cyan-400 to-emerald-400',
    accentGradient: 'from-rose-500 via-violet-500 to-cyan-400',
    buttonBg: 'bg-fuchsia-600',
    buttonHover: 'hover:bg-fuchsia-500',
    ringColor: 'border-fuchsia-400',
    badgeText: 'text-fuchsia-400',
    storeFeatured: true,
    storeDesc: 'إضاءة RGB متدرجة ناعمة بلمعان ألعاب احترافي وتأثيرات GPU خفيفة',
    storeDescEn: 'Smooth RGB gradient lighting with pro gaming accents and lightweight GPU effects',
    recommendedDark: true,
    recommendedWallpaper: 'gradient:aurora',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal النقي',
    nameEn: 'Pure Minimal',
    swatch: 'from-slate-200 via-white to-sky-100',
    accentGradient: 'from-slate-600 via-slate-500 to-sky-500',
    buttonBg: 'bg-slate-900',
    buttonHover: 'hover:bg-slate-800',
    ringColor: 'border-slate-400',
    badgeText: 'text-slate-500',
    storeFeatured: true,
    storeDesc: 'بساطة فائقة بلا تشتيت — مثالي للشغل والتركيز في الوضع الفاتح أو الداكن',
    storeDescEn: 'Ultra-clean distraction-free simplicity — ideal for focused work in light or dark mode',
    recommendedDark: false,
    recommendedWallpaper: 'gradient:daylight',
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk نيون',
    nameEn: 'Cyberpunk Neon',
    swatch: 'from-pink-500 via-purple-600 to-cyan-400',
    accentGradient: 'from-pink-500 via-yellow-400 to-cyan-400',
    buttonBg: 'bg-pink-600',
    buttonHover: 'hover:bg-pink-500',
    ringColor: 'border-pink-400',
    badgeText: 'text-pink-400',
    storeFeatured: true,
    storeDesc: 'ألوان مستقبلية سايبر مع توهج نيون أنيق وظلال عميقة',
    storeDescEn: 'Futuristic cyber palette with sleek neon highlights and deep shadows',
    recommendedDark: true,
    recommendedWallpaper: 'gradient:aurora',
  },
  nature: {
    id: 'nature',
    name: 'Nature الطبيعي',
    nameEn: 'Organic Nature',
    swatch: 'from-emerald-400 via-teal-500 to-lime-500',
    accentGradient: 'from-emerald-400 via-lime-400 to-teal-400',
    buttonBg: 'bg-emerald-600',
    buttonHover: 'hover:bg-emerald-500',
    ringColor: 'border-emerald-400',
    badgeText: 'text-emerald-400',
    storeFeatured: true,
    storeDesc: 'ألوان طبيعية هادئة من الغابات والزمرد لراحة العين أثناء التصفح',
    storeDescEn: 'Calm forest and emerald tones engineered for effortless eye comfort',
    recommendedDark: false,
    recommendedWallpaper: 'gradient:pearl',
  },
  indigo: {
    id: 'indigo',
    name: 'Vortex الأزرق الكوني',
    nameEn: 'Astravex Cosmic Indigo',
    swatch: 'from-indigo-500 to-sky-500',
    accentGradient: 'from-indigo-500 via-sky-400 to-purple-500',
    buttonBg: 'bg-indigo-600',
    buttonHover: 'hover:bg-indigo-500',
    ringColor: 'border-indigo-400',
    badgeText: 'text-indigo-400',
  },
  cyan: {
    id: 'cyan',
    name: 'السايبر السماوي',
    nameEn: 'Cyber Cyan',
    swatch: 'from-cyan-400 to-blue-600',
    accentGradient: 'from-cyan-400 via-sky-400 to-blue-500',
    buttonBg: 'bg-cyan-600',
    buttonHover: 'hover:bg-cyan-500',
    ringColor: 'border-cyan-400',
    badgeText: 'text-cyan-400',
  },
  emerald: {
    id: 'emerald',
    name: 'ماتريكس الزمردي',
    nameEn: 'Emerald Matrix',
    swatch: 'from-emerald-400 to-teal-600',
    accentGradient: 'from-emerald-400 via-teal-400 to-cyan-500',
    buttonBg: 'bg-emerald-600',
    buttonHover: 'hover:bg-emerald-500',
    ringColor: 'border-emerald-400',
    badgeText: 'text-emerald-400',
  },
  crimson: {
    id: 'crimson',
    name: 'النبض القرمزي',
    nameEn: 'Crimson Pulse',
    swatch: 'from-rose-500 to-orange-500',
    accentGradient: 'from-rose-500 via-pink-500 to-orange-400',
    buttonBg: 'bg-rose-600',
    buttonHover: 'hover:bg-rose-500',
    ringColor: 'border-rose-400',
    badgeText: 'text-rose-400',
  },
  amber: {
    id: 'amber',
    name: 'الذهبي الملكي',
    nameEn: 'Royal Amber',
    swatch: 'from-amber-400 to-orange-600',
    accentGradient: 'from-amber-400 via-yellow-400 to-orange-500',
    buttonBg: 'bg-amber-600',
    buttonHover: 'hover:bg-amber-500',
    ringColor: 'border-amber-400',
    badgeText: 'text-amber-400',
  },
  midnight: {
    id: 'midnight',
    name: 'الليلي النقي',
    nameEn: 'Pure Midnight',
    swatch: 'from-slate-500 to-zinc-800',
    accentGradient: 'from-slate-300 via-slate-400 to-zinc-500',
    buttonBg: 'bg-slate-700',
    buttonHover: 'hover:bg-slate-600',
    ringColor: 'border-slate-400',
    badgeText: 'text-slate-300',
  },
};

export const VORTEX_THEME_STORE_FEATURED: ThemePresetConfig[] = Object.values(VORTEX_THEME_PRESETS).filter(
  (p) => p.storeFeatured
);

export const VORTEX_WALLPAPERS = [
  {
    id: 'none',
    name: 'بدون خلفية (إخفاء الخلفية)',
    nameEn: 'No Wallpaper (Clean Background)',
    url: 'none',
  },
  {
    id: 'daylight-crystal-photo',
    name: 'كريستال نهاري ثلاثي الأبعاد',
    nameEn: '3D Daylight Crystal Glass',
    url: daylightCrystalImg,
  },
  {
    id: 'frosted-daylight',
    name: 'تدرج نهاري لؤلؤي',
    nameEn: 'Luminous Daylight Gradient',
    url: 'gradient:daylight',
  },
  {
    id: 'aurora-pearl',
    name: 'لؤلؤ الشفق الشفاف',
    nameEn: 'Aurora Pearl',
    url: 'gradient:pearl',
  },
  {
    id: 'glass-sapphire',
    name: 'الزجاج الأزرق',
    nameEn: 'Blue Sapphire Glass',
    url: glassWallpaperImg,
  },
  {
    id: 'ai-nebula',
    name: 'سديم Vortex',
    nameEn: 'Astravex Nebula',
    url: nebulaBannerImg,
  },
  {
    id: 'pure-dark',
    name: 'تدرج ليلي هادئ',
    nameEn: 'Calm Night Gradient',
    url: 'gradient:midnight',
  },
  {
    id: 'aurora-cyber',
    name: 'الشفق السايبر',
    nameEn: 'Cyber Aurora',
    url: 'gradient:aurora',
  },
];
