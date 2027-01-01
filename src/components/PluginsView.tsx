import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Puzzle,
  Shield,
  Languages,
  Sparkles,
  Moon,
  Code,
  Database,
  Pin,
  PinOff,
  Play,
  Download,
  Trash2,
  CheckCircle2,
  ExternalLink,
  Search,
  Star,
  Store,
  Loader2,
  Upload,
  Flame,
} from 'lucide-react';
import { AppLanguage, BrowserPlugin } from '../types';
import { InstalledChromeExtensionPayload } from './WebBrowserView';
import { getLanguageDir, getTranslations } from '../lib/i18n';

interface StoreExtensionItem {
  id: string;
  guid?: string;
  name: string;
  version?: string;
  author?: string;
  category: string;
  rating: string;
  users: string;
  description: string;
  descriptionEn?: string;
  url: string;
  icon: string;
  xpiUrl?: string;
  permissions?: string[];
  source?: 'amo' | 'xpi' | 'chrome';
}

interface PluginsViewProps {
  plugins: BrowserPlugin[];
  isDark: boolean;
  onTogglePlugin: (id: string) => void;
  onToggleInstall: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRunPlugin: (id: string) => void;
  onInstallStoreExtension: (ext: InstalledChromeExtensionPayload) => void;
  onOpenChromeStore: () => void;
  onOpenMozillaStore?: () => void;
  onNavigateHome: () => void;
  isOffline?: boolean;
  language?: AppLanguage;
}

const PLUGINS_STORE_CACHE_KEY = 'vortex_cached_ext_store_v1';
const MOZILLA_AMO_CACHE_KEY = 'vortex_cached_mozilla_amo_v1';

const OFFLINE_BUILTIN_STORE_ITEMS: StoreExtensionItem[] = [
  {
    id: 'ublock-origin',
    name: 'uBlock Origin',
    version: '1.61.2',
    author: 'Raymond Hill',
    category: 'Privacy & Security',
    rating: '4.9',
    users: '8.5M+',
    description: 'حظر فعال وخفيف للغاية للإعلانات والمتتبعات متوافق مع محرك Astravex WebCore.',
    descriptionEn: 'Efficient, lightweight ad and tracker blocker compatible with the Astravex WebCore engine.',
    url: 'https://addons.mozilla.org/firefox/addon/ublock-origin/',
    icon: '/pwa-192x192.png',
    permissions: ['webRequest', 'webRequestBlocking', 'storage', 'tabs'],
    source: 'amo',
  },
  {
    id: 'darkreader',
    name: 'Dark Reader',
    version: '4.9.96',
    author: 'Dark Reader Ltd',
    category: 'Appearance',
    rating: '4.8',
    users: '2.1M+',
    description: 'وضع داكن مريح للعين على جميع المواقع مع تحكم بالسطوع والتباين.',
    descriptionEn: 'Eye-friendly dark theme on every website with brightness and contrast controls.',
    url: 'https://addons.mozilla.org/firefox/addon/darkreader/',
    icon: '/pwa-192x192.png',
    permissions: ['storage', 'tabs', '<all_urls>'],
    source: 'amo',
  },
  {
    id: 'sponsorblock',
    name: 'SponsorBlock for YouTube',
    version: '5.10',
    author: 'Ajay Ramachandran',
    category: 'Video & Media',
    rating: '4.9',
    users: '1.2M+',
    description: 'تخطي المقاطع الإعلانية والرعايات داخل فيديوهات يوتيوب تلقائياً.',
    descriptionEn: 'Automatically skip sponsored segments and ad reads inside YouTube videos.',
    url: 'https://addons.mozilla.org/firefox/addon/sponsorblock/',
    icon: '/pwa-192x192.png',
    permissions: ['storage', 'scripting'],
    source: 'amo',
  },
  {
    id: 'bitwarden-password-manager',
    name: 'Bitwarden Password Manager',
    version: '2025.1.0',
    author: 'Bitwarden Inc.',
    category: 'Privacy & Security',
    rating: '4.8',
    users: '1.1M+',
    description: 'خزنة كلمات مرور مفتوحة المصدر وآمنة لمزامنة حساباتك.',
    descriptionEn: 'Open-source, secure password vault to sync and autofill your accounts.',
    url: 'https://addons.mozilla.org/firefox/addon/bitwarden-password-manager/',
    icon: '/pwa-192x192.png',
    permissions: ['tabs', 'storage', 'clipboardWrite'],
    source: 'amo',
  },
  {
    id: 'traduzir-paginas-web',
    name: 'TWP - Translate Web Pages',
    version: '10.1.1',
    author: 'Filipe Ps',
    category: 'Productivity',
    rating: '4.8',
    users: '950K+',
    description: 'ترجمة فورية لأي صفحة ويب مباشرة داخل المتصفح بدون نقل الصفحة.',
    descriptionEn: 'Translate any web page inline directly inside the browser without leaving the page.',
    url: 'https://addons.mozilla.org/firefox/addon/traduzir-paginas-web/',
    icon: '/pwa-192x192.png',
    permissions: ['activeTab', 'contextMenus', 'storage'],
    source: 'amo',
  },
  {
    id: 'tampermonkey',
    name: 'Tampermonkey',
    version: '5.3.3',
    author: 'Jan Biniok',
    category: 'Developer Tools',
    rating: '4.7',
    users: '1.4M+',
    description: 'إدارة وتشغيل سكريبتات المستخدم المخصصة لتحسين أي موقع.',
    descriptionEn: 'Manage and run custom userscripts to enhance any website.',
    url: 'https://addons.mozilla.org/firefox/addon/tampermonkey/',
    icon: '/pwa-192x192.png',
    permissions: ['tabs', 'webRequest', 'storage'],
    source: 'amo',
  },
];

export const PluginsView: React.FC<PluginsViewProps> = ({
  plugins,
  isDark,
  onTogglePlugin,
  onToggleInstall,
  onTogglePin,
  onRunPlugin,
  onInstallStoreExtension,
  onOpenChromeStore,
  onOpenMozillaStore,
  onNavigateHome,
  isOffline = false,
  language = 'ar',
}) => {
  const t = getTranslations(language);
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [filter, setFilter] = useState<'mozilla' | 'store' | 'all' | BrowserPlugin['category']>('mozilla');
  const [storeQuery, setStoreQuery] = useState('');
  const [storeItems, setStoreItems] = useState<StoreExtensionItem[]>(OFFLINE_BUILTIN_STORE_ITEMS);
  const [mozillaItems, setMozillaItems] = useState<StoreExtensionItem[]>(OFFLINE_BUILTIN_STORE_ITEMS);
  const [storeLoading, setStoreLoading] = useState(false);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [xpiNotice, setXpiNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const xpiFileInputRef = useRef<HTMLInputElement>(null);

  const loadMozillaCatalog = useCallback(
    async (q: string) => {
      const cleanQ = q.trim();
      if (isOffline) {
        let pool = OFFLINE_BUILTIN_STORE_ITEMS;
        try {
          const raw = localStorage.getItem(MOZILLA_AMO_CACHE_KEY);
          const parsed = raw ? JSON.parse(raw) : null;
          if (Array.isArray(parsed) && parsed.length > 0) pool = parsed;
        } catch {}
        const ql = cleanQ.toLowerCase();
        setMozillaItems(
          !ql
            ? pool
            : pool.filter(
                (item) =>
                  item.name.toLowerCase().includes(ql) ||
                  item.description.toLowerCase().includes(ql) ||
                  item.category.toLowerCase().includes(ql)
              )
        );
        setStoreLoading(false);
        return;
      }

      setStoreLoading(true);
      try {
        const endpoint = cleanQ
          ? `/api/extensions/mozilla?q=${encodeURIComponent(cleanQ)}`
          : `/api/extensions/mozilla`;
        const res = await fetch(endpoint);
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.items) && data.items.length > 0) {
          setMozillaItems(data.items);
          if (!cleanQ) {
            try {
              localStorage.setItem(MOZILLA_AMO_CACHE_KEY, JSON.stringify(data.items.slice(0, 24)));
            } catch {}
          }
        } else if (cleanQ) {
          setMozillaItems([]);
        }
      } catch {
      } finally {
        setStoreLoading(false);
      }
    },
    [isOffline]
  );

  const loadStoreCatalog = useCallback(
    async (q: string) => {
      const cleanQ = q.trim();
      if (isOffline) {
        let pool = OFFLINE_BUILTIN_STORE_ITEMS;
        try {
          const raw = localStorage.getItem(PLUGINS_STORE_CACHE_KEY);
          const parsed = raw ? JSON.parse(raw) : null;
          if (Array.isArray(parsed) && parsed.length > 0) pool = parsed;
        } catch {}
        if (!cleanQ) {
          setStoreItems(pool);
        } else {
          const ql = cleanQ.toLowerCase();
          setStoreItems(
            pool.filter(
              (item) =>
                item.name.toLowerCase().includes(ql) ||
                item.description.toLowerCase().includes(ql) ||
                item.category.toLowerCase().includes(ql)
            )
          );
        }
        setStoreLoading(false);
        return;
      }
      setStoreLoading(true);
      try {
        const endpoint = cleanQ
          ? `/api/extensions/store?q=${encodeURIComponent(cleanQ)}`
          : `/api/extensions/store`;
        const res = await fetch(endpoint);
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.items) && data.items.length > 0) {
          setStoreItems(data.items);
          if (!cleanQ) {
            try {
              localStorage.setItem(PLUGINS_STORE_CACHE_KEY, JSON.stringify(data.items.slice(0, 24)));
            } catch {}
          }
        } else if (cleanQ) {
          setStoreItems([]);
        }
      } catch {
      } finally {
        setStoreLoading(false);
      }
    },
    [isOffline]
  );

  useEffect(() => {
    if (filter !== 'mozilla' && filter !== 'store') return;
    const timer = window.setTimeout(() => {
      if (filter === 'mozilla') {
        void loadMozillaCatalog(storeQuery);
      } else {
        void loadStoreCatalog(storeQuery);
      }
    }, storeQuery.trim() ? 300 : 20);
    return () => window.clearTimeout(timer);
  }, [storeQuery, filter, loadMozillaCatalog, loadStoreCatalog]);

  const handleSearchStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (filter !== 'mozilla' && filter !== 'store') {
      setFilter('mozilla');
    }
    if (filter === 'store') {
      void loadStoreCatalog(storeQuery);
    } else {
      void loadMozillaCatalog(storeQuery);
    }
  };

  const handleInstallFromStore = async (item: StoreExtensionItem, preferXpi = false) => {
    setInstallingId(item.id);
    setXpiNotice(null);
    try {
      const isAmo = preferXpi || item.source === 'amo' || Boolean(item.xpiUrl);
      const endpoint = isAmo ? '/api/extensions/install-xpi' : '/api/extensions/install';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          name: item.name,
          description: item.description,
          url: item.url,
          icon: item.icon,
          version: item.version,
          author: item.author,
          xpiUrl: item.xpiUrl,
          permissions: item.permissions,
          source: isAmo ? 'amo' : 'chrome',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.extension) {
        onInstallStoreExtension({
          id: data.extension.id || item.id,
          name: data.extension.name || item.name,
          description: data.extension.description || item.description,
          url: data.extension.url || item.url,
          icon: data.extension.icon || item.icon,
          version: data.extension.version || item.version,
          author: data.extension.author || item.author,
          source: data.extension.source || (isAmo ? 'amo' : 'chrome'),
          permissions: data.extension.permissions || item.permissions,
          xpiUrl: data.extension.xpiUrl || item.xpiUrl,
        });
        setXpiNotice({
          ok: true,
          text: isAmo
            ? isAr
              ? `تم تثبيت إضافة "${data.extension.name || item.name}" (WebExtension .xpi) بنجاح في Astravex`
              : `Installed "${data.extension.name || item.name}" (WebExtension .xpi) in Astravex`
            : isAr
            ? `تم تثبيت "${item.name}" في Astravex بنجاح`
            : `Installed "${item.name}" in Astravex`,
        });
      }
    } finally {
      setInstallingId(null);
    }
  };

  const handleUploadXpiFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setInstallingId('__xpi_upload__');
    setXpiNotice(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const fileBase64 = btoa(binary);
      const res = await fetch('/api/extensions/install-xpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileBase64, filename: file.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.extension) {
        setXpiNotice({
          ok: false,
          text:
            data?.error ||
            (isAr
              ? 'تعذر قراءة ملف .xpi — تأكد أن الملف يحتوي على manifest.json'
              : 'Failed to read .xpi file — make sure it contains manifest.json'),
        });
        return;
      }
      onInstallStoreExtension({
        id: data.extension.id,
        name: data.extension.name,
        description: data.extension.description,
        url: data.extension.url,
        icon: data.extension.icon,
        version: data.extension.version,
        author: data.extension.author,
        source: 'xpi',
        permissions: data.extension.permissions,
      });
      setFilter('all');
      setXpiNotice({
        ok: true,
        text: isAr
          ? `تم تحليل وتثبيت ملف XPI: "${data.extension.name}" (v${data.extension.version || '1.0.0'})`
          : `Parsed and installed XPI package: "${data.extension.name}" (v${data.extension.version || '1.0.0'})`,
      });
    } catch {
      setXpiNotice({
        ok: false,
        text: isAr ? 'حدث خطأ أثناء قراءة ملف .xpi' : 'Error reading .xpi file',
      });
    } finally {
      setInstallingId(null);
    }
  };

  const installedIds = new Set(
    plugins
      .filter((p) => p.installed)
      .map((p) => p.id.replace(/^(?:cws-|amo-|xpi-)/, ''))
  );

  const findInstalledPluginForStoreItem = (rawId: string) =>
    plugins.find(
      (p) =>
        p.installed &&
        (p.id === rawId ||
          p.id === `amo-${rawId}` ||
          p.id === `xpi-${rawId}` ||
          p.id === `cws-${rawId}`)
    );

  const qLower = storeQuery.trim().toLowerCase();
  const filteredLocal = (
    filter === 'all'
      ? plugins
      : filter === 'store' || filter === 'mozilla'
      ? []
      : plugins.filter((p) => p.category === filter)
  ).filter((p) => {
    if (!qLower) return true;
    return (
      p.name.toLowerCase().includes(qLower) ||
      p.description.toLowerCase().includes(qLower) ||
      p.author.toLowerCase().includes(qLower) ||
      p.category.toLowerCase().includes(qLower)
    );
  });

  const matchingInstalledForStoreSearch = qLower
    ? plugins.filter(
        (p) =>
          p.name.toLowerCase().includes(qLower) ||
          p.description.toLowerCase().includes(qLower) ||
          p.author.toLowerCase().includes(qLower)
      )
    : [];

  const renderIcon = (plugin: BrowserPlugin) => {
    if (plugin.iconUrl) {
      return (
        <img
          src={plugin.iconUrl}
          alt={isAr ? plugin.name : plugin.nameEn || plugin.name}
          referrerPolicy="no-referrer"
          className="w-6 h-6 rounded-md object-contain"
        />
      );
    }
    switch (plugin.iconName) {
      case 'shield':
        return <Shield className="w-5 h-5" />;
      case 'languages':
        return <Languages className="w-5 h-5" />;
      case 'sparkles':
        return <Sparkles className="w-5 h-5" />;
      case 'moon':
        return <Moon className="w-5 h-5" />;
      case 'code':
        return <Code className="w-5 h-5" />;
      case 'search':
        return <Database className="w-5 h-5" />;
    }
  };

  const activeCatalog = filter === 'mozilla' ? mozillaItems : storeItems;

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-[1520px] mx-auto w-full space-y-6">
        <div
          className={`flex items-center justify-between flex-wrap gap-4 pb-4 border-b ${
            isDark ? 'border-white/10' : 'border-slate-300/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-orange-700 dark:text-orange-400">
              <Flame className="w-4 h-4" />
              <span>Mozilla Add-ons (AMO) · WebExtensions (.xpi)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t.pluginsTitle}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isAr
                ? 'ثبّت إضافات Firefox مباشرة من متجر Mozilla (AMO) أو عبر ملفات .xpi، وأدِر جميع إضافاتك من مكان واحد.'
                : 'Install Firefox add-ons directly from Mozilla Add-ons (AMO) or .xpi files, and manage all your extensions in one place.'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={xpiFileInputRef}
              type="file"
              accept=".xpi,.zip"
              className="hidden"
              onChange={(e) => void handleUploadXpiFile(e)}
            />
            <button
              type="button"
              disabled={installingId === '__xpi_upload__'}
              onClick={() => xpiFileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-500 text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {installingId === '__xpi_upload__' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{isAr ? 'تثبيت ملف .xpi' : 'Install .xpi File'}</span>
            </button>
            {onOpenMozillaStore && (
              <button
                type="button"
                onClick={onOpenMozillaStore}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'متجر Mozilla Add-ons' : 'Mozilla Add-ons Store'}</span>
              </button>
            )}
            <button
              onClick={onOpenChromeStore}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.chromeStore}</span>
            </button>
            <button
              onClick={onNavigateHome}
              className="astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              {t.home}
            </button>
          </div>
        </div>

        {xpiNotice && (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              xpiNotice.ok
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/35 text-rose-800 dark:text-rose-300'
            }`}
          >
            <span>{xpiNotice.text}</span>
            <button
              type="button"
              onClick={() => setXpiNotice(null)}
              className="px-2 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Unified Live Plugin Search Bar across Mozilla AMO, Chrome Store & Local Plugins */}
        <form onSubmit={handleSearchStore} className="flex items-center gap-2">
          <div className="astravex-app-input flex-1 flex items-center gap-2 rounded-xl px-3.5 py-2.5">
            <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <input
              type="text"
              value={storeQuery}
              onChange={(e) => {
                const v = e.target.value;
                setStoreQuery(v);
                if (v.trim() && filter !== 'mozilla' && filter !== 'store') {
                  setFilter('mozilla');
                }
              }}
              placeholder={
                filter === 'mozilla'
                  ? isAr
                    ? 'ابحث في متجر Mozilla Add-ons (uBlock, Dark Reader, Privacy Badger...)'
                    : 'Search Mozilla Add-ons (uBlock, Dark Reader, Privacy Badger...)'
                  : t.pluginsSearchPlaceholder
              }
              className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
            />
            {storeQuery && (
              <button
                type="button"
                onClick={() => setStoreQuery('')}
                className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 px-1.5 py-0.5 rounded cursor-pointer"
              >
                ×
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={storeLoading}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {storeLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>{t.pluginsSearchBtn}</span>
          </button>
        </form>

        {/* Filter Tabs (Firefox Add-ons Manager style) */}
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { id: 'mozilla', label: isAr ? 'متجر Mozilla Add-ons (AMO)' : 'Mozilla Add-ons (AMO)', icon: Flame },
            { id: 'store', label: isAr ? 'متجر Chrome & Astravex' : 'Chrome & Astravex Store', icon: Store },
            {
              id: 'all',
              label: isAr
                ? `إدارة الإضافات المثبتة (${plugins.filter((p) => p.installed).length})`
                : `Installed Extensions (${plugins.filter((p) => p.installed).length})`,
              icon: Puzzle,
            },
            { id: 'privacy', label: isAr ? 'الخصوصية والحماية' : 'Privacy & Security' },
            { id: 'developer', label: isAr ? 'المطورون' : 'Developer' },
            { id: 'productivity', label: isAr ? 'الإنتاجية' : 'Productivity' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setFilter(cat.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filter === cat.id
                  ? cat.id === 'mozilla'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'bg-indigo-600 text-white shadow-sm'
                  : 'astravex-app-card'
              }`}
            >
              {cat.icon && <cat.icon className="w-3.5 h-3.5" />}
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Mozilla AMO & Chrome Store Catalogs */}
        {filter === 'mozilla' || filter === 'store' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold text-sky-700 dark:text-sky-400">
                {storeQuery.trim()
                  ? isAr
                    ? `نتائج البحث عن "${storeQuery.trim()}" (${activeCatalog.length})`
                    : `Search results for "${storeQuery.trim()}" (${activeCatalog.length})`
                  : filter === 'mozilla'
                  ? isAr
                    ? `إضافات Firefox الأشهر من Mozilla Add-ons (${activeCatalog.length}) — تثبيت مباشر بصيغة .xpi`
                    : `Popular Firefox add-ons from Mozilla Add-ons (${activeCatalog.length}) — direct .xpi install`
                  : isAr
                  ? `الإضافات الأكثر طلباً في السوق (${activeCatalog.length}) — جاهزة للتثبيت بضغطة واحدة`
                  : `Most popular store add-ons (${activeCatalog.length}) — ready for one-click install`}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['uBlock Origin', 'Dark Reader', 'SponsorBlock', 'Bitwarden'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setStoreQuery(sample)}
                    className="astravex-app-card px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {matchingInstalledForStoreSearch.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                  {isAr
                    ? `نتائج من إضافات Astravex المثبتة (${matchingInstalledForStoreSearch.length})`
                    : `Matches in installed Astravex extensions (${matchingInstalledForStoreSearch.length})`}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {matchingInstalledForStoreSearch.map((plugin) => (
                    <div
                      key={`match-${plugin.id}`}
                      className="astravex-app-card astravex-fast-card vortex-gpu-card p-3.5 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-700 dark:text-indigo-400 shrink-0">
                          {renderIcon(plugin)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {isAr ? plugin.name : plugin.nameEn || plugin.name}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                            {isAr ? plugin.description : plugin.descriptionEn || plugin.description}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          plugin.installed ? onRunPlugin(plugin.id) : onToggleInstall(plugin.id)
                        }
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        {plugin.installed ? (isAr ? 'تشغيل' : 'Launch') : t.installInVortex}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {storeLoading && activeCatalog.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-600 dark:text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400" />
                <span>
                  {filter === 'mozilla'
                    ? isAr
                      ? 'جاري البحث في Mozilla Add-ons (AMO)...'
                      : 'Searching Mozilla Add-ons (AMO)...'
                    : isAr
                    ? 'جاري البحث في سوق الإضافات...'
                    : 'Searching extension store...'}
                </span>
              </div>
            ) : activeCatalog.length === 0 ? (
              <div className="astravex-app-panel p-6 rounded-xl text-center text-xs text-slate-600 dark:text-slate-400">
                {isAr
                  ? `لم يتم العثور على نتائج مطابقة لـ "${storeQuery}" — جرب كلمة أخرى.`
                  : `No results found for "${storeQuery}" — try another keyword.`}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {activeCatalog.slice(0, 18).map((item) => {
                  const isInstalled = installedIds.has(item.id);
                  const matchedPlugin = isInstalled ? findInstalledPluginForStoreItem(item.id) : undefined;
                  const isBusy = installingId === item.id;
                  const isAmoItem = filter === 'mozilla' || item.source === 'amo';
                  return (
                    <div
                      key={`${filter}-${item.id}`}
                      className="astravex-app-card astravex-fast-card vortex-gpu-card p-4 rounded-xl flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={item.icon}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg bg-slate-900/10 dark:bg-black/25 p-1 object-contain shrink-0 border border-slate-300/60 dark:border-white/10"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold truncate" dir="auto">
                              {item.name}
                            </h3>
                            <span className="flex items-center gap-0.5 text-[11px] text-amber-600 dark:text-amber-400 shrink-0 font-mono tabular-nums">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              {item.rating}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-600 dark:text-slate-400 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                isAmoItem
                                  ? 'bg-orange-500/15 text-orange-800 dark:text-orange-300'
                                  : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              }`}
                            >
                              {item.category}
                            </span>
                            {item.version && <span className="font-mono">v{item.version}</span>}
                            <span>{item.users}</span>
                          </div>
                          <p className="text-xs leading-relaxed line-clamp-2 text-slate-700 dark:text-slate-300">
                            {isAr ? item.description : item.descriptionEn || item.description}
                          </p>
                          {Array.isArray(item.permissions) && item.permissions.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap pt-1">
                              {item.permissions.slice(0, 3).map((perm) => (
                                <span
                                  key={perm}
                                  className="px-1.5 py-0.5 rounded bg-slate-900/5 dark:bg-white/5 border border-slate-300/60 dark:border-white/10 text-[9px] font-mono text-slate-700 dark:text-slate-400"
                                >
                                  {perm}
                                </span>
                              ))}
                              {item.permissions.length > 3 && (
                                <span className="text-[9px] text-slate-500 dark:text-slate-400 font-mono">
                                  +{item.permissions.length - 3}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-300/50 dark:border-white/10">
                        {isInstalled ? (
                          <button
                            type="button"
                            onClick={() => onToggleInstall(matchedPlugin?.id || `amo-${item.id}`)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.installedRemove}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleInstallFromStore(item, isAmoItem)}
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer ${
                              isAmoItem
                                ? 'bg-orange-600 hover:bg-orange-500'
                                : 'bg-indigo-600 hover:bg-indigo-500'
                            }`}
                          >
                            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                            <span>{isAmoItem ? (isAr ? 'تثبيت XPI' : 'Install XPI') : t.installInVortex}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onRunPlugin(
                              matchedPlugin?.id || `${isAmoItem ? 'amo' : 'cws'}-${item.id}`
                            )
                          }
                          className="text-[11px] text-sky-700 dark:text-sky-400 hover:underline font-semibold cursor-pointer"
                        >
                          {isAr ? 'صفحة الإضافة' : 'Extension Page'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Firefox-Style Add-ons Manager (about:addons) */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredLocal.map((plugin) => (
              <div
                key={plugin.id}
                className="astravex-app-card astravex-fast-card p-5 rounded-xl flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`p-3 rounded-xl shrink-0 ${
                      plugin.enabled && plugin.installed
                        ? 'bg-indigo-600/20 text-indigo-700 dark:text-indigo-400'
                        : 'bg-slate-900/10 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {renderIcon(plugin)}
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold truncate">
                        {isAr ? plugin.name : plugin.nameEn || plugin.name}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(plugin.source === 'amo' || plugin.source === 'xpi') && (
                          <span className="px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-800 dark:text-orange-300 text-[10px] font-bold">
                            {plugin.source === 'xpi' ? 'XPI' : 'AMO'}
                          </span>
                        )}
                        {plugin.installed && plugin.enabled && (
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'نشط' : 'Active'}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2">
                      <span>{plugin.author}</span>
                      <span>·</span>
                      <span className="font-mono">v{plugin.version}</span>
                    </div>
                    <p className="text-xs leading-relaxed pt-1 text-slate-700 dark:text-slate-300">
                      {isAr ? plugin.description : plugin.descriptionEn || plugin.description}
                    </p>
                    {Array.isArray(plugin.permissions) && plugin.permissions.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap pt-1.5">
                        {plugin.permissions.slice(0, 4).map((perm) => (
                          <span
                            key={perm}
                            className="px-1.5 py-0.5 rounded bg-slate-900/5 dark:bg-white/5 border border-slate-300/60 dark:border-white/10 text-[10px] font-mono text-slate-700 dark:text-slate-400"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-300/50 dark:border-white/10 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {plugin.installed ? (
                      <>
                        <button
                          onClick={() => onTogglePlugin(plugin.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            plugin.enabled
                              ? 'bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600/30'
                              : 'bg-slate-900/10 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-900/20 dark:hover:bg-slate-700'
                          }`}
                        >
                          {plugin.enabled ? (isAr ? 'تعطيل' : 'Disable') : isAr ? 'تفعيل' : 'Enable'}
                        </button>

                        <button
                          onClick={() => onTogglePin(plugin.id)}
                          className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            plugin.pinned
                              ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-300/70 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                          title={
                            plugin.pinned
                              ? isAr
                                ? 'إلغاء التثبيت من الشريط العلوي'
                                : 'Unpin from toolbar'
                              : isAr
                              ? 'تثبيت في الشريط العلوي'
                              : 'Pin to toolbar'
                          }
                        >
                          {plugin.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => onToggleInstall(plugin.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                          title={isAr ? 'إزالة الإضافة' : 'Remove extension'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => onToggleInstall(plugin.id)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تثبيت الإضافة' : 'Install Extension'}</span>
                      </button>
                    )}
                  </div>

                  {plugin.installed && plugin.enabled && (
                    <button
                      onClick={() => onRunPlugin(plugin.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>{isAr ? 'تشغيل' : 'Launch'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
