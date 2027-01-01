import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Database,
  Code,
  ExternalLink,
  RefreshCw,
  BookOpen,
  Code2,
  Newspaper,
  GraduationCap,
  Globe,
  AlertCircle,
  CheckCircle2,
  Compass,
  Image as ImageIcon,
  Film,
} from 'lucide-react';
import { MultiSearchData, AppLanguage } from '../types';
import { getFriendlySiteName } from '../data/pluginsAndSites';
import { getLanguageDir } from '../lib/i18n';

interface SerpApiInspectorProps {
  isDark: boolean;
  onNavigateUrl: (url: string, explicitTitle?: string, favicon?: string) => void;
  language?: AppLanguage;
}

type SearchMode = 'serper-web' | 'serper-images' | 'serper-news' | 'serper-videos' | 'open-apis';

export const SerpApiInspector: React.FC<SerpApiInspectorProps> = ({ isDark, onNavigateUrl, language = 'ar' }) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [query, setQuery] = useState('Artificial Intelligence');
  const [provider, setProvider] = useState<SearchMode>('serper-web');
  const [gl, setGl] = useState('us');
  const [providerStatus, setProviderStatus] = useState<{
    serperConfigured?: boolean;
    nativePcMode?: boolean;
  }>({
    serperConfigured: true,
    nativePcMode: true,
  });
  const [serperData, setSerperData] = useState<any>(null);
  const [multiData, setMultiData] = useState<MultiSearchData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'results' | 'json'>('results');

  useEffect(() => {
    fetch('/api/search-providers/status')
      .then((r) => r.json())
      .then((s) => setProviderStatus(s))
      .catch(() => {});
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setErrorMsg('');

    try {
      if (provider === 'open-apis') {
        const res = await fetch('/api/multi-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: query.trim() }),
        });
        const json = await res.json();
        if (json.results) {
          setMultiData(json.results);
          setSerperData(null);
        } else {
          setErrorMsg(json.error || (isAr ? 'تعذر جلب النتائج.' : 'Could not fetch results.'));
        }
      } else {
        const typeMap: Record<Exclude<SearchMode, 'open-apis'>, string> = {
          'serper-web': 'search',
          'serper-images': 'images',
          'serper-news': 'news',
          'serper-videos': 'videos',
        };
        const res = await fetch('/api/serper', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: query.trim(),
            type: typeMap[provider],
            gl: gl.trim() || 'us',
          }),
        });
        const json = await res.json();
        if (!res.ok || json.error) {
          setErrorMsg(json.error || (isAr ? 'فشل طلب البحث' : 'Search request failed'));
        } else {
          setSerperData({ endpoint: json.endpoint, ...(json.raw || {}) });
          setMultiData(null);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'حدث خطأ أثناء الاتصال بالخادم' : 'Server connection error'));
    } finally {
      setLoading(false);
    }
  };

  const allOpenItems = multiData
    ? [
        ...(multiData.serper || []),
        ...multiData.wikipedia,
        ...multiData.duckduckgo,
        ...multiData.github,
        ...multiData.hackernews,
        ...multiData.openalex,
      ]
    : [];

  const serperList: any[] = serperData
    ? serperData.organic || serperData.images || serperData.news || serperData.videos || []
    : [];

  const resultCount = multiData ? allOpenItems.length : serperList.length;

  return (
    <div
      className={`astravex-app-shell flex-1 flex flex-col h-full overflow-y-auto vortex-smooth-scroll p-6 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
      dir={dir}
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-5xl mx-auto w-full space-y-6"
      >
        <div className="astravex-app-panel p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 text-white shadow-md">
                <Search className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">
                  {isAr ? 'بحث Google والويب السريع' : 'Fast Google & Web Search'}
                </h1>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr
                    ? 'بحث ويب، صور، أخبار، وفيديو بهوية سطح المكتب القياسية.'
                    : 'Web, images, news & video search with standard desktop identity.'}
                </p>
              </div>
            </div>

            <div className={`flex items-center gap-1 p-1 rounded-xl border flex-wrap ${isDark ? 'bg-black/25 border-white/10' : 'bg-white/60 border-slate-300/70'}`}>
              {[
                { id: 'serper-web', label: isAr ? 'الويب' : 'Web', color: 'bg-indigo-600' },
                { id: 'serper-images', label: isAr ? 'الصور' : 'Images', color: 'bg-sky-600' },
                { id: 'serper-news', label: isAr ? 'الأخبار' : 'News', color: 'bg-emerald-600' },
                { id: 'serper-videos', label: isAr ? 'الفيديو' : 'Videos', color: 'bg-rose-600' },
                { id: 'open-apis', label: isAr ? 'المصادر المفتوحة' : 'Open APIs', color: 'bg-violet-600' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setProvider(tab.id as SearchMode);
                    setErrorMsg('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    provider === tab.id
                      ? `${tab.color} text-white`
                      : isDark
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            <div className={provider === 'open-apis' ? 'sm:col-span-2 lg:col-span-4' : 'sm:col-span-2 lg:col-span-3'}>
              <label className={`block text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {isAr ? 'كلمة البحث (Query)' : 'Search Query'}
              </label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
                placeholder={isAr ? 'ابحث عن أي موضوع أو موقع...' : 'Search any topic or website...'}
              />
            </div>

            {provider !== 'open-apis' && (
              <div>
                <label className={`block text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr ? 'المنطقة (gl)' : 'Region (gl)'}
                </label>
                <input
                  type="text"
                  value={gl}
                  onChange={(e) => setGl(e.target.value)}
                  dir="ltr"
                  className={`astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                  placeholder="us"
                />
              </div>
            )}

            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'بحث' : 'Search'}</span>
              </button>
            </div>
          </form>

          {providerStatus.serperConfigured && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'محرك Google Serper API متصل ويعمل بهوية سطح المكتب القياسية.'
                  : 'Google Serper API connected with standard desktop engine identity.'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {(serperData || multiData) && (
          <div className={`flex items-center gap-2 border-b pb-3 ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
            <button
              onClick={() => setActiveTab('results')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-indigo-600 text-white'
                  : 'astravex-app-card text-slate-700 dark:text-slate-300'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>{isAr ? `النتائج (${resultCount})` : `Results (${resultCount})`}</span>
            </button>
            <button
              onClick={() => setActiveTab('json')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-indigo-600 text-white'
                  : 'astravex-app-card text-slate-700 dark:text-slate-300'
              }`}
            >
              <Code className="w-4 h-4" />
              <span>{isAr ? 'JSON الخام' : 'Raw JSON'}</span>
            </button>
          </div>
        )}

        {/* Serper Web Results */}
        {activeTab === 'results' && serperData?.organic && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {serperData.organic.map((res: any, idx: number) => {
              const friendly = getFriendlySiteName(res.link);
              return (
                <div
                  key={idx}
                  className="astravex-app-card p-4 rounded-2xl flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-sky-700 dark:text-sky-400 font-semibold flex items-center gap-1.5">
                        <img
                          src={friendly.favicon}
                          alt={friendly.name}
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 rounded-xs"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                          }}
                        />
                        <span>{friendly.name}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        #{res.position || idx + 1}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{res.title}</h3>
                    <p className={`text-xs line-clamp-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{res.snippet}</p>
                  </div>
                  <div className={`flex items-center justify-between pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                    <button
                      onClick={() => onNavigateUrl(res.link, res.title || friendly.name, friendly.favicon)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>{isAr ? 'فتح في متصفح Astravex' : 'Open in Astravex'}</span>
                    </button>
                    <a
                      href={res.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-xs flex items-center gap-1 ${isDark ? 'text-slate-400 hover:text-sky-400' : 'text-slate-600 hover:text-indigo-600'}`}
                    >
                      <span>{isAr ? 'الموقع الأصلي' : 'Original Site'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Serper Images Results */}
        {activeTab === 'results' && serperData?.images && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {serperData.images.map((img: any, idx: number) => (
              <div
                key={idx}
                className="astravex-app-card rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="h-36 bg-slate-900 overflow-hidden">
                  <img
                    src={img.imageUrl || img.thumbnailUrl}
                    alt={img.title || ''}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="text-xs font-semibold line-clamp-2">{img.title}</div>
                  {img.link && (
                    <button
                      onClick={() => onNavigateUrl(img.link, img.title)}
                      className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span className="truncate">{img.source || (isAr ? 'فتح المصدر' : 'Open source')}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Serper News & Videos Results */}
        {activeTab === 'results' && (serperData?.news || serperData?.videos) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(serperData.news || serperData.videos || []).map((item: any, idx: number) => {
              const friendly = getFriendlySiteName(item.link);
              return (
                <div
                  key={idx}
                  className="astravex-app-card p-4 rounded-2xl flex gap-3"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-24 h-20 rounded-xl object-cover shrink-0 bg-slate-900"
                    />
                  )}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="text-sky-700 dark:text-sky-400 font-semibold truncate">
                          {item.source || item.channel || friendly.name}
                        </span>
                        <span>{item.duration || item.date || ''}</span>
                      </div>
                      <h3 className="text-sm font-bold line-clamp-2 mt-0.5">{item.title}</h3>
                      {item.snippet && <p className={`text-xs line-clamp-2 mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{item.snippet}</p>}
                    </div>
                    <button
                      onClick={() => onNavigateUrl(item.link, item.title || friendly.name, friendly.favicon)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold self-start cursor-pointer"
                    >
                      {serperData.videos ? <Film className="w-3.5 h-3.5" /> : <Newspaper className="w-3.5 h-3.5" />}
                      <span>{isAr ? 'فتح في المتصفح' : 'Open in Browser'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Open APIs Results */}
        {activeTab === 'results' && multiData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allOpenItems.map((res, idx) => {
              const friendly = getFriendlySiteName(res.url);
              return (
                <div
                  key={idx}
                  className="astravex-app-card p-4 rounded-2xl flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        {res.source === 'wikipedia' && <BookOpen className="w-3.5 h-3.5" />}
                        {res.source === 'github' && <Code2 className="w-3.5 h-3.5" />}
                        {res.source === 'hackernews' && <Newspaper className="w-3.5 h-3.5" />}
                        {res.source === 'openalex' && <GraduationCap className="w-3.5 h-3.5" />}
                        {(res.source === 'duckduckgo' || res.source === 'bing' || res.source === 'serper') && (
                          <Globe className="w-3.5 h-3.5" />
                        )}
                        {friendly.name} · {res.source.toUpperCase()}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono">{res.meta}</span>
                    </div>
                    <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-300">{res.title}</h3>
                    <p className={`text-xs line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{res.snippet}</p>
                  </div>
                  <div className={`flex items-center justify-between pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
                    <button
                      onClick={() => onNavigateUrl(res.url, res.title || friendly.name, friendly.favicon)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Compass className="w-3 h-3" />
                      <span>{isAr ? 'فتح في المتصفح' : 'Open in Browser'}</span>
                    </button>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`text-xs flex items-center gap-1 ${isDark ? 'text-slate-400 hover:text-sky-400' : 'text-slate-600 hover:text-indigo-600'}`}
                    >
                      <span>{isAr ? 'الموقع الأصلي' : 'Original Site'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'json' && (serperData || multiData) && (
          <div
            data-ax-keep-color="1"
            className="p-4 rounded-2xl border bg-slate-950/92 border-slate-800 text-emerald-400 font-mono text-xs overflow-x-auto max-h-[550px]"
            dir="ltr"
          >
            <pre>{JSON.stringify(serperData || multiData, null, 2)}</pre>
          </div>
        )}

        {!serperData && !multiData && !loading && (
          <div className="astravex-app-panel p-10 rounded-2xl text-center space-y-2">
            <Database className="w-10 h-10 mx-auto text-sky-500 opacity-75" />
            <p className="text-sm font-semibold">
              {isAr
                ? 'اكتب كلمة البحث واضغط بحث لعرض نتائج Google (الويب، الصور، الأخبار، الفيديو)'
                : 'Enter a query and click Search to view Google Web, Images, News & Videos results'}
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};
