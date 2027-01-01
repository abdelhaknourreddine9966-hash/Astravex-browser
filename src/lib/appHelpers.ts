import { Tab, AppLanguage, VortexPermissionsConfig } from '../types';
import {
  DEFAULT_WALLPAPER_URL,
  LEGACY_GLASS_WALLPAPER_PATH,
  LEGACY_NEBULA_BANNER_PATH,
  VORTEX_WALLPAPERS,
} from '../data/themes';
import { getTranslations } from './i18n';
import { normalizeVortexInternalUrl } from './urlUtils';

export const ASTRAVEX_NEWS_LAST_SHOWN_KEY = 'astravex_news_last_shown_at';
export const PORTAL_CHALLENGE_STORAGE_KEY = 'astravex_portal_challenge_v1';
export const EMPTY_TRACKERS: string[] = [];
export const CHROME_WEB_STORE_URL = 'https://chromewebstore.google.com';
export const GOOGLE_CUSTOM_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '234311006426-a4vvv12o8a2s2g6ca1g5dnf1drn3amen.apps.googleusercontent.com';

export const DEFAULT_PERMISSIONS_CONFIG: VortexPermissionsConfig = {
  screen_share: 'ask',
  microphone: 'ask',
  camera: 'ask',
  file_picker: 'ask',
  geolocation: 'ask',
  notifications: 'ask',
  download_confirm: 'ask',
  delete_confirm: 'ask',
  external_link: 'allow',
};

export function resolveModeFromUrl(url: string): Tab['mode'] {
  const internal = normalizeVortexInternalUrl(url);
  if (internal === 'astravex://home') return 'home';
  if (internal === 'astravex://ai-labs') return 'ai_labs';
  if (internal === 'astravex://serpapi') return 'serpapi';
  if (internal === 'astravex://plugins') return 'plugins';
  if (internal === 'astravex://bookmarks') return 'bookmarks';
  if (internal === 'astravex://history') return 'history';
  if (internal === 'astravex://downloads') return 'downloads';
  if (internal === 'astravex://settings') return 'settings';
  if (internal === 'astravex://flags') return 'flags';
  if (internal === 'astravex://games') return 'home';
  if (internal === 'astravex://cloud-gaming') return 'home';
  if (internal === 'astravex://videos') return 'home';
  if (internal === 'astravex://message') return 'messages';
  if (internal === 'astravex://code') return 'home';
  if (internal === 'astravex://news') return 'news';
  if (internal === 'astravex://ad') return 'ad';
  if (internal === 'astravex://customize') return 'customize';
  if (internal === 'https://astravex.login.com') return 'astravex_login';
  if (internal === 'https://astravex.cods') return 'astravex_cods';
  if (url.startsWith('search:')) return 'search';
  return 'web';
}

export function getTitleForInternalUrl(url: string, lang: AppLanguage = 'ar'): string {
  const internal = normalizeVortexInternalUrl(url) || url;
  const dict = getTranslations(lang);
  const isAr = lang === 'ar';
  switch (internal) {
    case 'astravex://home':
    case 'astravex://games':
    case 'astravex://cloud-gaming':
    case 'astravex://videos':
    case 'astravex://code':
      return 'Astravex';
    case 'astravex://ai-labs':
      return isAr ? 'مختبرات الوسائط' : 'AI Media Labs';
    case 'astravex://serpapi':
      return isAr ? 'مركز Search APIs' : 'Search APIs Center';
    case 'astravex://plugins':
      return dict.plugins;
    case 'astravex://bookmarks':
      return dict.bookmarks;
    case 'astravex://history':
      return dict.history;
    case 'astravex://downloads':
      return dict.downloads;
    case 'astravex://settings':
      return dict.settingsTitle;
    case 'astravex://flags':
      return dict.flags;
    case 'astravex://message':
      return dict.offlineMessages;
    case 'astravex://news':
      return isAr ? 'تحديثات وميزات Astravex · News' : 'Astravex Updates & Features · News';
    case 'astravex://ad':
      return isAr ? 'Astravex vs Chrome · عرض الأداء والسرعة' : 'Astravex vs Chrome · Speed & Memory Showcase';
    case 'astravex://customize':
      return isAr ? 'استوديو التخصيص الكامل · Astravex' : 'Astravex Studio · Full Customizer';
    case 'https://astravex.login.com':
      return isAr ? 'Astravex.Login.com · تسجيل الدخول' : 'Astravex.Login.com · Sign In';
    case 'https://astravex.cods':
      return isAr ? 'Astravex.Cods · كود التحقق' : 'Astravex.Cods · Verification Code';
    default:
      return url;
  }
}

export function getAssistantWelcomeText(lang: AppLanguage, isReset = false): string {
  if (lang === 'ar') {
    return isReset
      ? 'تم بدء محادثة جديدة! اسألني أي شيء أو اطلب مني تغيير أي إعداد في المتصفح أو حسابك وسأفعّله لك فوراً.'
      : 'أهلاً بك! أنا **مساعد Astravex الذكي** (مع رؤية حية للشاشة).\n\nأقدر أشوف الموقع والصفحة المفتوحة أمامك، وأجاوبك على أي سؤال. والأهم: لما تطلب مني ميزة أو إعداد، **أحدد لك مكان الزر بدائرة متوهجة على الشاشة خطوة بخطوة** عشان تضغط بنفسك وتتعلم، أو يمكنك اختيار **"نفّذ عني الآن"** أو **"تنفيذ تلقائي"** لو حبيت أنفذها لك فوراً!';
  }
  return isReset
    ? 'New conversation started! Ask me anything or tell me to change any browser or account setting and I will apply it right away.'
    : 'Welcome! I am the **Astravex AI Assistant** (with live screen awareness).\n\nI can read the active page, answer your questions, and when you ask for a browser setting or tool, I can **highlight the exact button step-by-step on screen** or execute it automatically for you!';
}

export function normalizeWallpaperValue(raw?: string | null): string {
  if (!raw) return DEFAULT_WALLPAPER_URL;
  if (raw === 'none') return 'none';
  if (raw === LEGACY_GLASS_WALLPAPER_PATH) return DEFAULT_WALLPAPER_URL;
  if (raw === LEGACY_NEBULA_BANNER_PATH) {
    return VORTEX_WALLPAPERS.find((w) => w.id === 'ai-nebula')?.url || DEFAULT_WALLPAPER_URL;
  }
  return raw;
}
