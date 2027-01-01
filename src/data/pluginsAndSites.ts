import { BrowserPlugin } from '../types';

export interface QuickSite {
  id: string;
  name: string;
  url: string;
  domain: string;
  category: 'search' | 'video' | 'dev' | 'social' | 'knowledge';
  accent: string;
  favicon: string;
}

// Intentionally empty: user and the dynamic search engine customize sites without hardcoded presets.
export const POPULAR_SITES: QuickSite[] = [];

export function getFriendlySiteName(rawUrl: string): { name: string; favicon: string } {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const primaryLabel = host.split('.')[0] || host;
    const name = primaryLabel.charAt(0).toUpperCase() + primaryLabel.slice(1);
    return {
      name,
      favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
    };
  } catch {
    return { name: rawUrl, favicon: '' };
  }
}

export const DEFAULT_PLUGINS: BrowserPlugin[] = [
  {
    id: 'ad-shield',
    name: 'درع حظر الإعلانات والمتتبعات',
    nameEn: 'Astravex Ad & Tracker Shield',
    description: 'يحظر الإعلانات والنوافذ المنبثقة والمتتبعات ويزيل جدران منع مانع الإعلانات داخل جميع المواقع.',
    descriptionEn: 'Blocks ads, popups, trackers, and anti-adblock walls directly across websites.',
    version: '2.6.0',
    author: 'Astravex Security',
    category: 'privacy',
    enabled: true,
    installed: true,
    pinned: true,
    iconName: 'shield',
    source: 'builtin',
  },
  {
    id: 'sponsor-skip',
    name: 'تخطي إعلانات الفيديو التلقائي',
    nameEn: 'Auto Video Ad & Sponsor Skipper',
    description: 'يضغط زر التخطي تلقائياً ويسرّع الإعلانات داخل يوتيوب ومنصات الفيديو مع إخفاء الأشرطة المزعجة.',
    descriptionEn: 'Auto-clicks skip buttons, fast-forwards video ads, and hides overlay banners on YouTube and video sites.',
    version: '1.8.0',
    author: 'Astravex Media',
    category: 'productivity',
    enabled: true,
    installed: true,
    pinned: true,
    iconName: 'sparkles',
    source: 'builtin',
  },
  {
    id: 'video-speed',
    name: 'التحكم بسرعة الفيديو (1x–3x)',
    nameEn: 'Video Speed Controller',
    description: 'يضيف شريطاً خفيفاً عائماً داخل صفحات الفيديو للتحكم الفوري بالسرعة من 1x حتى 3x.',
    descriptionEn: 'Adds a lightweight floating controller on video pages to switch playback speed from 1x to 3x.',
    version: '1.4.2',
    author: 'Astravex Media',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'sparkles',
    source: 'builtin',
  },
  {
    id: 'volume-booster',
    name: 'مضخّم الصوت (حتى 250%)',
    nameEn: 'Audio Volume Booster (250%)',
    description: 'يرفع صوت الفيديوهات والمواقع الهادئة حتى 250% مباشرة عبر Web Audio Gain بدون برامج خارجية.',
    descriptionEn: 'Boosts quiet video and site audio up to 250% live via Web Audio Gain.',
    version: '1.2.0',
    author: 'Astravex Audio',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'sparkles',
    source: 'builtin',
  },
  {
    id: 'privacy-clean',
    name: 'منظّف الكوكيز وروابط التتبع',
    nameEn: 'Cookie Wall & Tracker Cleaner',
    description: 'يخفي نوافذ موافقة الكوكيز المزعجة وينظف معاملات التتبع مثل UTM وFBCLID تلقائياً.',
    descriptionEn: 'Dismisses annoying GDPR/cookie consent popups and strips tracking URL parameters automatically.',
    version: '1.5.1',
    author: 'Astravex Privacy',
    category: 'privacy',
    enabled: true,
    installed: true,
    pinned: false,
    iconName: 'shield',
    source: 'builtin',
  },
  {
    id: 'copy-unlock',
    name: 'فتح النسخ والكليك يمين',
    nameEn: 'Unlock Copy & Right-Click',
    description: 'يعيد تفعيل التحديد والنسخ واللصق وقائمة الكليك يمين على المواقع التي تمنع النسخ.',
    descriptionEn: 'Re-enables text selection, copy/paste, and right-click on sites that block them.',
    version: '1.3.0',
    author: 'Astravex Tools',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'code',
    source: 'builtin',
  },
  {
    id: 'reader-focus',
    name: 'وضع القراءة والتركيز الصافي',
    nameEn: 'Reader Focus Mode',
    description: 'يزيل الأشرطة الجانبية والنوافذ المشتتة ويحسّن عرض المقالات للقراءة المريحة.',
    descriptionEn: 'Hides sidebars and distracting banners while widening articles for clean reading.',
    version: '1.2.4',
    author: 'Astravex Tools',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'search',
    source: 'builtin',
  },
  {
    id: 'dark-boost',
    name: 'الوضع الليلي الذكي للمواقع',
    nameEn: 'Smart Night Boost',
    description: 'يحوّل المواقع البيضاء الساطعة إلى مظهر ليلي مريح للعين مع الحفاظ على ألوان الصور والفيديو.',
    descriptionEn: 'Applies an eye-friendly dark contrast filter on bright sites while preserving media colors.',
    version: '2.0.1',
    author: 'Astravex Display',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'moon',
    source: 'builtin',
  },
  {
    id: 'font-crisp',
    name: 'تحسين وضوح الخطوط العربية واللاتينية',
    nameEn: 'Arabic & Latin Font Booster',
    description: 'يحسّن حدة ووضوح الخطوط داخل جميع المواقع العربية والروسية والعالمية.',
    descriptionEn: 'Enhances font crispness and legibility across Arabic, Cyrillic, and Latin websites.',
    version: '1.1.0',
    author: 'Astravex Display',
    category: 'productivity',
    enabled: false,
    installed: true,
    pinned: false,
    iconName: 'languages',
    source: 'builtin',
  },
  {
    id: 'json-formatter',
    name: 'منسق الأكواد و JSON Inspector',
    nameEn: 'JSON & API Formatter',
    description: 'ينسق استجابات JSON و APIs تلقائياً بخط واضح وتباين مريح للمطورين.',
    descriptionEn: 'Automatically formats raw JSON/API responses with clean syntax readability.',
    version: '1.5.0',
    author: 'DevTools Studio',
    category: 'developer',
    enabled: true,
    installed: true,
    pinned: false,
    iconName: 'code',
    source: 'builtin',
  },
];
