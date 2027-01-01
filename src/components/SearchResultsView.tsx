import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Bookmark,
  Check,
  RotateCw,
  X,
  Plus,
  ArrowUpLeft,
  Eye,
  Image as ImageIcon,
  Video,
  Newspaper,
} from 'lucide-react';
import {
  GoogleSearchResultItem,
  MultiSearchData,
  AppLanguage,
} from '../types';
import { getFriendlySiteName } from '../data/pluginsAndSites';
import { getLanguageDir } from '../lib/i18n';
import { PcSmartImage } from './PcSmartImage';
import { preconnectAndPrewarmUrl } from '../lib/directEmbedPrewarm';

interface SearchResultsViewProps {
  query: string;
  activeTab?: string;
  summary: string;
  sources: Array<{ title: string; url: string }>;
  googleResults?: GoogleSearchResultItem[];
  images?: Array<{ url: string; description?: string; sourceUrl?: string }>;
  suggestions?: string[];
  searchTimeMs?: number;
  queries?: string[];
  multiResults?: MultiSearchData;
  isLoading: boolean;
  onFollowUp: (q: string, tab?: string) => void;
  onReloadSearch: () => void;
  onOpenUrl: (url: string, explicitTitle?: string, favicon?: string) => void;
  onOpenUrlNewTab?: (url: string, explicitTitle?: string, favicon?: string) => void;
  onAddBookmark: (title: string, url: string) => void;
  isDark: boolean;
  language?: AppLanguage;
}

type SearchTabId = 'all' | 'images' | 'videos' | 'news';

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  query,
  activeTab = 'all',
  summary,
  sources,
  googleResults = [],
  images = [],
  suggestions = [],
  searchTimeMs,
  isLoading,
  onFollowUp,
  onReloadSearch,
  onOpenUrl,
  onOpenUrlNewTab,
  onAddBookmark,
  isDark,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [saved, setSaved] = useState(false);
  const [searchInput, setSearchInput] = useState(query);
  const [previewResult, setPreviewResult] = useState<{ url: string; title: string; reloadKey: number } | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setSearchInput(query);
    setPreviewResult(null);
  }, [query, activeTab]);

  useEffect(() => {
    if (!previewResult) return;
    const handleMsg = (ev: MessageEvent) => {
      const frameWin = previewIframeRef.current?.contentWindow;
      if (!frameWin || ev.source !== frameWin) return;
      const d = ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'astravex-command' && typeof d.url === 'string') {
        const cmd = String(d.command || '').toLowerCase();
        if (cmd === 'open-tab' || cmd === 'open-popup' || cmd === 'navigate' || cmd === 'set-url' || cmd === 'change-site') {
          const target = String(d.url).trim();
          if (/^https?:\/\//i.test(target)) {
            const title = typeof d.title === 'string' && d.title.trim() ? d.title.trim() : undefined;
            if (onOpenUrlNewTab) onOpenUrlNewTab(target, title);
            else onOpenUrl(target, title);
          }
        }
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, [previewResult, onOpenUrl, onOpenUrlNewTab]);

  const currentTab: SearchTabId =
    activeTab === 'images' || activeTab === 'videos' || activeTab === 'news'
      ? activeTab
      : 'all';

  const tabs: Array<{ id: SearchTabId; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: isAr ? 'الكل' : 'All', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'images', label: isAr ? 'صور' : 'Images', icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'videos', label: isAr ? 'فيديوهات' : 'Videos', icon: <Video className="w-3.5 h-3.5" /> },
    { id: 'news', label: isAr ? 'أخبار' : 'News', icon: <Newspaper className="w-3.5 h-3.5" /> },
  ];

  const handleSaveBookmark = () => {
    onAddBookmark(`Google: ${query}`, `search:${query}`);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchInput.trim();
    if (!clean) return;
    onFollowUp(clean, currentTab);
  };

  const effectiveResults: GoogleSearchResultItem[] =
    googleResults.length > 0
      ? googleResults
      : sources.map((src) => {
          const friendly = getFriendlySiteName(src.url);
          let displayUrl = src.url;
          try {
            displayUrl = new URL(src.url).hostname.replace(/^www\./, '');
          } catch {}
          return {
            title: src.title || friendly.name,
            url: src.url,
            displayUrl,
            siteName: friendly.name,
            favicon: friendly.favicon,
            snippet: '',
          };
        });

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll ${
        isDark ? 'text-[#e8eaed]' : 'text-[#0f172a]'
      }`}
    >
      {/* Top Bar: Clean Google-powered Search Box & Category Tabs */}
      <div
        className={`vortex-glass-bar sticky top-0 z-20 border-b px-4 sm:px-8 pt-3.5 pb-0 ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="max-w-[1060px] mx-auto space-y-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenUrl(`https://www.google.com/search?q=${encodeURIComponent(query)}`, `${query} - Google`)}
              className="text-xl font-extrabold tracking-tight select-none cursor-pointer whitespace-nowrap shrink-0"
              dir="ltr"
              title={isAr ? 'فتح مباشرة في Google.com' : 'Open directly on Google.com'}
            >
              <span className="text-[#4285F4]">G</span>
              <span className="text-[#EA4335]">o</span>
              <span className="text-[#FBBC05]">o</span>
              <span className="text-[#4285F4]">g</span>
              <span className="text-[#34A853]">l</span>
              <span className="text-[#EA4335]">e</span>
            </button>

            <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0 sm:min-w-[230px] max-w-2xl">
              <div
                className={`astravex-app-input flex items-center rounded-xl h-10 px-3.5 gap-2 transition-colors ${
                  isDark
                    ? 'focus-within:border-sky-400'
                    : 'bg-white border-slate-300 focus-within:border-[#1a73e8]'
                }`}
              >
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={isAr ? 'ابحث في Google والويب...' : 'Search Google & the web...'}
                  className="flex-1 bg-transparent text-sm outline-none min-w-0"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className={`p-1 rounded-lg cursor-pointer ${
                      isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="p-1.5 rounded-lg text-[#1a73e8] hover:bg-[#1a73e8]/10 cursor-pointer"
                  title={isAr ? 'بحث' : 'Search'}
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenUrl(`https://www.google.com/search?q=${encodeURIComponent(query)}`, `${query} - Google`)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'فتح Google.com' : 'Open Google.com'}</span>
              </button>
              <button
                type="button"
                onClick={onReloadSearch}
                className={`p-2 rounded-xl border cursor-pointer ${
                  isDark
                    ? 'border-white/10 text-slate-300 hover:bg-white/10'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
                title={isAr ? 'تحديث' : 'Refresh'}
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleSaveBookmark}
                className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                  saved
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : isDark
                    ? 'border-white/10 text-slate-300 hover:bg-white/10'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
                title={isAr ? 'حفظ' : 'Save'}
              >
                {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
            {tabs.map((t) => {
              const active = currentTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onFollowUp(query, t.id)}
                  className={`flex items-center gap-1.5 pb-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? isDark
                        ? 'border-[#8ab4f8] text-[#8ab4f8]'
                        : 'border-[#1a73e8] text-[#1a73e8]'
                      : isDark
                      ? 'border-transparent text-[#9aa0a6] hover:text-[#e8eaed]'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1060px] w-full mx-auto px-4 sm:px-8 py-6 space-y-5">
        {isLoading ? (
          <div className="space-y-4 animate-pulse max-w-3xl">
            <div className={`h-3 w-48 rounded ${isDark ? 'bg-[#303134]' : 'bg-slate-200'}`} />
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`p-4 rounded-xl border space-y-2 ${
                  isDark ? 'bg-[#1a1d24] border-white/10' : 'bg-white border-slate-200'
                }`}
              >
                <div className={`h-4 w-64 rounded ${isDark ? 'bg-[#303134]' : 'bg-slate-200'}`} />
                <div className={`h-3 w-full rounded ${isDark ? 'bg-[#262932]' : 'bg-slate-100'}`} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div
              className={`flex items-center justify-between gap-2 max-w-3xl text-xs tabular-nums ${
                isDark ? 'text-[#9aa0a6]' : 'text-slate-600'
              }`}
            >
              <span>
                {isAr
                  ? `${effectiveResults.length} نتيجة عبر WebCore${typeof searchTimeMs === 'number' ? ` · ${(searchTimeMs / 1000).toFixed(2)} ث` : ''}`
                  : `${effectiveResults.length} results via WebCore${typeof searchTimeMs === 'number' ? ` · ${(searchTimeMs / 1000).toFixed(2)} s` : ''}`}
              </span>
            </div>

            {summary && (
              <div
                className={`max-w-3xl p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  isDark ? 'bg-[#1a1d24] border-white/10 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                {summary}
              </div>
            )}

            {currentTab === 'images' && images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl">
                {images.slice(0, 16).map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onOpenUrl(img.sourceUrl || img.url, img.description || query)}
                    className={`rounded-xl border overflow-hidden text-start cursor-pointer group ${
                      isDark ? 'bg-[#1a1d24] border-white/10' : 'bg-white border-slate-200'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.description || query}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover group-hover:scale-105 transition-transform"
                    />
                    {img.description && (
                      <div className="p-2 text-[11px] truncate opacity-80">{img.description}</div>
                    )}
                  </button>
                ))}
              </div>
            )}

            <div className="max-w-3xl space-y-3">
              {effectiveResults.length === 0 ? (
                <div
                  className={`p-6 rounded-2xl border text-sm flex items-center justify-between gap-4 flex-wrap ${
                    isDark ? 'bg-[#1a1d24] border-white/10 text-[#bdc1c6]' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <span>
                    {isAr
                      ? `لم يتم العثور على نتائج مطابقة لـ «${query}».`
                      : `No matching results found for "${query}".`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenUrl(`https://www.google.com/search?q=${encodeURIComponent(query)}`, `${query} - Google`)}
                    className="px-4 py-2 rounded-xl bg-[#1a73e8] text-white text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'البحث في Google مباشرة' : 'Search on Google directly'}
                  </button>
                </div>
              ) : (
                effectiveResults.map((item, idx) => (
                  <article
                    key={`${item.url}-${idx}`}
                    onMouseEnter={() => preconnectAndPrewarmUrl(item.url)}
                    className={`p-4 rounded-2xl border space-y-2 transition-colors ${
                      isDark
                        ? 'bg-[#1a1d24] border-white/10 hover:border-white/20'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenUrl(item.url, item.title || item.siteName, item.favicon)}
                        className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            isDark ? 'bg-[#111318] border-white/10' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          {item.favicon ? (
                            <PcSmartImage
                              src={item.favicon}
                              alt={item.siteName}
                              className="w-4 h-4 rounded-xs object-contain"
                              fallback={<Globe className="w-4 h-4 text-[#1a73e8]" />}
                            />
                          ) : (
                            <Globe className="w-4 h-4 text-[#1a73e8]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-[#9aa0a6]' : 'text-slate-600'}`}>
                            <span className="font-medium truncate">{item.siteName}</span>
                            {item.badge && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.badge}</span>
                              </>
                            )}
                          </div>
                          <div
                            className={`text-[11px] truncate max-w-[420px] font-mono ${
                              isDark ? 'text-slate-400' : 'text-slate-500'
                            }`}
                            dir="ltr"
                          >
                            {item.displayUrl}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewResult((prev) =>
                              prev?.url === item.url
                                ? null
                                : { url: item.url, title: item.title || item.siteName, reloadKey: Date.now() }
                            )
                          }
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer border transition-colors ${
                            previewResult?.url === item.url
                              ? 'bg-slate-900 border-slate-900 text-white dark:bg-sky-600 dark:border-sky-500'
                              : isDark
                              ? 'border-white/10 text-slate-300 hover:bg-white/10'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{previewResult?.url === item.url ? (isAr ? 'إغلاق' : 'Close') : isAr ? 'معاينة' : 'Preview'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUrl(item.url, item.title || item.siteName, item.favicon)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-bold cursor-pointer"
                        >
                          <ArrowUpLeft className="w-3.5 h-3.5" />
                          <span>{isAr ? 'فتح' : 'Open'}</span>
                        </button>
                        {onOpenUrlNewTab && (
                          <button
                            type="button"
                            onClick={() => onOpenUrlNewTab(item.url, item.title || item.siteName, item.favicon)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              isDark ? 'border-white/10 text-[#9aa0a6] hover:bg-white/10' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                            title={isAr ? 'فتح في تبويب جديد' : 'Open in new tab'}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenUrl(item.url, item.title || item.siteName, item.favicon)}
                      className="block text-start w-full group cursor-pointer"
                    >
                      <h3
                        className={`text-base font-semibold group-hover:underline leading-snug ${
                          isDark ? 'text-[#8ab4f8]' : 'text-[#1a0dab]'
                        }`}
                      >
                        {item.title}
                      </h3>
                    </button>

                    {item.snippet && (
                      <p
                        dir="auto"
                        className={`text-xs sm:text-[13px] leading-relaxed line-clamp-2 ${
                          isDark ? 'text-[#bdc1c6]' : 'text-slate-600'
                        }`}
                      >
                        {item.snippet}
                      </p>
                    )}

                    {previewResult?.url === item.url && (
                      <div
                        className={`mt-3 rounded-xl border overflow-hidden ${
                          isDark ? 'bg-[#111318] border-white/15' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between gap-2 px-3 py-2 border-b text-xs ${
                            isDark ? 'bg-[#1a1d24] border-white/10 text-[#bdc1c6]' : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span className="truncate font-mono text-[11px]" dir="ltr">
                            {item.url}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewResult({ url: item.url, title: item.title || item.siteName, reloadKey: Date.now() })
                              }
                              className={`p-1 rounded cursor-pointer ${
                                isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'
                              }`}
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenUrl(item.url, item.title || item.siteName, item.favicon)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1a73e8] hover:bg-[#1557b0] text-white font-semibold cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{isAr ? 'فتح كامل' : 'Open full'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewResult(null)}
                              className={`p-1 rounded cursor-pointer ${
                                isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="w-full h-[380px] bg-white">
                          <iframe
                            ref={previewIframeRef}
                            key={`${item.url}-${previewResult.reloadKey}`}
                            loading="lazy"
                            width="600"
                            height="380"
                            sandbox="allow-scripts allow-forms allow-popups"
                            referrerPolicy="no-referrer"
                            title="Site preview"
                            src={`/api/web-render?url=${encodeURIComponent(item.url)}&engine=webcore`}
                            className="w-full h-[380px] border-0 bg-white block"
                          />
                        </div>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>

            {suggestions.length > 0 && (
              <div className={`max-w-3xl pt-4 border-t space-y-2.5 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                <h3 className="text-xs font-bold">{isAr ? 'عمليات بحث ذات صلة' : 'Related Searches'}</h3>
                <div className="flex flex-wrap gap-2">
                  {suggestions.slice(0, 6).map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onFollowUp(s, currentTab)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        isDark
                          ? 'bg-[#1a1d24] border-white/10 text-[#e8eaed] hover:border-white/25'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
