import React, { useState } from 'react';
import {
  Download as DownloadIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Trash2,
  Gauge,
  Plus,
  ExternalLink,
  Puzzle,
  RotateCw,
  FolderOpen,
  Search,
  X,
  FileCheck2,
} from 'lucide-react';
import { DownloadItem, AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface DownloadsViewProps {
  downloads: DownloadItem[];
  speedLimitKbps: number;
  onChangeSpeedLimit: (kbps: number) => void;
  onStartDownload: (url: string) => Promise<void>;
  onControlDownload: (
    id: string,
    action: 'pause' | 'resume' | 'cancel' | 'remove' | 'setLimit',
    speedLimitKbps?: number
  ) => Promise<void>;
  onClearCompleted?: () => void;
  onNavigateHome: () => void;
  isDark: boolean;
  language?: AppLanguage;
}

type DownloadFilter = 'all' | 'active' | 'completed' | 'interrupted';

const getSpeedPresets = (isAr: boolean) => [
  { label: isAr ? 'غير محدود (أقصى سرعة)' : 'Unlimited (Max Speed)', kbps: 0 },
  { label: isAr ? '128 KB/s (توفير فائق)' : '128 KB/s (Ultra Saver)', kbps: 128 },
  { label: '256 KB/s', kbps: 256 },
  { label: '512 KB/s', kbps: 512 },
  { label: '1 MB/s (1024 KB/s)', kbps: 1024 },
  { label: '3 MB/s (3072 KB/s)', kbps: 3072 },
];

function formatBytesHuman(bytes: number | undefined, isAr: boolean): string {
  if (bytes === undefined || bytes < 0) return isAr ? 'غير محدد' : 'Unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

export const DownloadsView: React.FC<DownloadsViewProps> = ({
  downloads,
  speedLimitKbps,
  onChangeSpeedLimit,
  onStartDownload,
  onControlDownload,
  onClearCompleted,
  onNavigateHome,
  isDark,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const speedPresets = getSpeedPresets(isAr);
  const [newUrl, setNewUrl] = useState('');
  const [customKbps, setCustomKbps] = useState(String(speedLimitKbps || 512));
  const [starting, setStarting] = useState(false);
  const [filter, setFilter] = useState<DownloadFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isNativeHost =
    typeof window !== 'undefined' && Boolean(window.BrowserBridge?.getInfo().isNativeHost);
  const hasWebExtDownloads =
    typeof window !== 'undefined' &&
    Boolean((window as any).chrome?.downloads || (window as any).browser?.downloads);

  const counts = {
    all: downloads.length,
    active: downloads.filter(
      (d) => d.status === 'downloading' || d.status === 'paused' || d.state === 'in_progress'
    ).length,
    completed: downloads.filter((d) => d.status === 'completed' || d.state === 'complete').length,
    interrupted: downloads.filter((d) => d.status === 'failed' || d.state === 'interrupted').length,
  };

  const filteredDownloads = downloads.filter((item) => {
    const isCompleted = item.status === 'completed' || item.state === 'complete';
    const isInterrupted = item.status === 'failed' || item.state === 'interrupted';
    const isActive = !isCompleted && !isInterrupted;
    if (filter === 'active' && !isActive) return false;
    if (filter === 'completed' && !isCompleted) return false;
    if (filter === 'interrupted' && !isInterrupted) return false;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay = `${item.filename || ''} ${item.url || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleSubmitDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newUrl.trim();
    if (!clean) return;
    setStarting(true);
    try {
      await onStartDownload(clean);
      setNewUrl('');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-[1440px] mx-auto w-full space-y-6">
        <div
          className={`flex items-center justify-between flex-wrap gap-3 pb-4 border-b ${
            isDark ? 'border-white/10' : 'border-slate-300/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <DownloadIcon className="w-4 h-4" />
              <span>
                {isAr
                  ? 'مدير التحميلات ومراقب التقدّم الحي (onCreated · onChanged · 1000ms)'
                  : 'Downloads Manager & Live Progress Monitor (1000ms)'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              {isAr ? `قائمة التحميلات (${downloads.length})` : `Downloads (${downloads.length})`}
            </h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap ${
                isNativeHost || hasWebExtDownloads
                  ? isDark
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-500/12 border-emerald-300 text-emerald-800'
                  : isDark
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                  : 'bg-sky-500/10 border-sky-300 text-sky-800'
              }`}
            >
              <Puzzle className="w-3.5 h-3.5" />
              <span>
                {isNativeHost
                  ? isAr
                    ? 'مدير التنزيلات الأصلي (WebView2) ✓'
                    : 'Native WebView2 Downloads ✓'
                  : hasWebExtDownloads
                  ? 'chrome.downloads Active ✓'
                  : 'Astravex PC Download Bridge + MV3 Ready'}
              </span>
            </span>
            {isNativeHost && (
              <button
                type="button"
                onClick={() => window.BrowserBridge?.openDownloadsFolder()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>{isAr ? 'فتح مجلد التنزيلات' : 'Open Downloads Folder'}</span>
              </button>
            )}
            {onClearCompleted && counts.completed > 0 && (
              <button
                type="button"
                onClick={onClearCompleted}
                className={`astravex-app-card inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  isDark ? 'text-slate-200 hover:text-rose-300' : 'text-slate-800 hover:text-rose-700'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? `مسح المكتمل (${counts.completed})` : `Clear Done (${counts.completed})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateHome}
              className={`astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                isDark ? 'text-slate-200' : 'text-slate-800'
              }`}
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {/* Network Bandwidth Limiter */}
        <div className="astravex-app-panel p-5 rounded-2xl space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-5 h-5 text-emerald-500" />
              <div>
                <h2 className="text-sm font-bold">
                  {isAr ? 'التحكم في استهلاك التحميل من الإنترنت' : 'Network Bandwidth Limiter'}
                </h2>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr
                    ? 'يراقب البايتات المستلمة (bytesReceived) والحجم الكلي (totalBytes) ويتوقف عن الاستطلاع فور انتهاء التنزيلات النشطة'
                    : 'Tracks received & total bytes in real time and stops polling automatically once active downloads complete'}
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-xl border text-xs font-bold font-mono tabular-nums whitespace-nowrap ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-emerald-500/12 border-emerald-300 text-emerald-800'
              }`}
              dir="ltr"
            >
              {speedLimitKbps > 0 ? `Cap: ${speedLimitKbps} KB/s` : 'Unlimited'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {speedPresets.map((preset) => {
              const active = speedLimitKbps === preset.kbps;
              return (
                <button
                  key={preset.kbps}
                  type="button"
                  onClick={() => {
                    onChangeSpeedLimit(preset.kbps);
                    setCustomKbps(String(preset.kbps));
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'astravex-app-card text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="number"
              min={0}
              max={50000}
              value={customKbps}
              onChange={(e) => setCustomKbps(e.target.value)}
              dir="ltr"
              className={`astravex-app-input w-32 px-3 py-1.5 rounded-xl text-xs outline-none font-mono tabular-nums ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
              placeholder="KB/s"
            />
            <button
              type="button"
              onClick={() => onChangeSpeedLimit(Math.max(0, Math.round(Number(customKbps) || 0)))}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {isAr ? 'تطبيق حد مخصص (KB/s)' : 'Apply Custom Cap (KB/s)'}
            </button>
          </div>
        </div>

        {/* Start New Download Bar */}
        <form
          onSubmit={handleSubmitDownload}
          className="astravex-app-panel p-4 rounded-2xl flex items-center gap-2"
        >
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder={
              isAr
                ? 'أدخل رابط أي ملف لبدء متابعته فورياً حتى الاكتمال (https://...)...'
                : 'Enter any file URL to start tracking download immediately (https://...)...'
            }
            dir="ltr"
            className={`astravex-app-input flex-1 px-3 py-2 rounded-xl text-xs outline-none ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
          />
          <button
            type="submit"
            disabled={starting || !newUrl.trim()}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
          >
            {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{isAr ? 'بدء التحميل' : 'Start Download'}</span>
          </button>
        </form>

        {/* Filter Tabs & Search */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: isAr ? `الكل (${counts.all})` : `All (${counts.all})` },
                { id: 'active', label: isAr ? `النشطة (${counts.active})` : `Active (${counts.active})` },
                { id: 'completed', label: isAr ? `المكتملة (${counts.completed})` : `Completed (${counts.completed})` },
                { id: 'interrupted', label: isAr ? `المتوقفة (${counts.interrupted})` : `Interrupted (${counts.interrupted})` },
              ] as const
            ).map((tabItem) => {
              const isSelected = filter === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setFilter(tabItem.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-600 text-white'
                      : 'astravex-app-card text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tabItem.label}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'ابحث في التنزيلات...' : 'Search downloads...'}
              className={`astravex-app-input w-full ps-9 pe-8 py-1.5 rounded-xl text-xs outline-none ${
                isDark ? 'text-slate-100' : 'text-slate-900'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 text-slate-400 hover:text-slate-200 absolute top-1/2 -translate-y-1/2 end-2.5 cursor-pointer"
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Downloads List */}
        {downloads.length === 0 ? (
          <div className="astravex-app-panel p-12 text-center rounded-2xl space-y-3">
            <DownloadIcon className="w-10 h-10 mx-auto text-sky-500/60" />
            <p className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isAr
                ? 'لا توجد تنزيلات حالياً — يظهر أي عنصر فور بدء التنزيل ويتحدّث كل ثانية حتى يكتمل أو يتوقف.'
                : 'No downloads yet — active files appear immediately and update every second until complete or interrupted.'}
            </p>
          </div>
        ) : filteredDownloads.length === 0 ? (
          <div className="astravex-app-panel p-10 text-center rounded-2xl space-y-2">
            <p className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isAr ? 'لا توجد تنزيلات مطابقة للفلتر أو البحث الحالي.' : 'No downloads match the current filter or search.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3 pb-8">
            {filteredDownloads.map((item) => {
              const total = typeof item.totalBytes === 'number' ? item.totalBytes : -1;
              const received =
                typeof item.bytesReceived === 'number'
                  ? item.bytesReceived
                  : typeof item.downloadedBytes === 'number'
                  ? item.downloadedBytes
                  : 0;
              const pct =
                item.status === 'completed' || item.state === 'complete'
                  ? 100
                  : total > 0
                  ? Math.min(99, Math.floor((received / total) * 100))
                  : item.progress >= 0
                  ? item.progress
                  : null;
              const isIndeterminate =
                (item.status === 'downloading' || item.state === 'in_progress') && pct === null;
              const lifecycleState =
                item.state ||
                (item.status === 'completed'
                  ? 'complete'
                  : item.status === 'failed'
                  ? 'interrupted'
                  : 'in_progress');

              return (
                <div
                  key={item.id}
                  className="astravex-app-card p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-indigo-600/15 text-sky-500 shrink-0">
                        <DownloadIcon className="w-5 h-5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold truncate">{item.filename}</h3>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${
                              lifecycleState === 'complete'
                                ? isDark
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-emerald-50 text-emerald-700'
                                : lifecycleState === 'interrupted'
                                ? isDark
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-rose-50 text-rose-700'
                                : isDark
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {lifecycleState}
                          </span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs flex-wrap tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span dir="ltr">
                            {received > 0 ? formatBytesHuman(received, isAr) : item.size}
                            {total > 0 ? ` / ${formatBytesHuman(total, isAr)}` : ''}
                          </span>
                          <span>•</span>
                          <span>
                            {item.status === 'downloading'
                              ? pct !== null
                                ? isAr
                                  ? `جاري التنزيل ${pct}% (${item.currentSpeedKbps || 0} KB/s)`
                                  : `Downloading ${pct}% (${item.currentSpeedKbps || 0} KB/s)`
                                : isAr
                                ? `جاري الاستقبال — حجم غير محدد (${item.currentSpeedKbps || 0} KB/s)`
                                : `Receiving — unknown size (${item.currentSpeedKbps || 0} KB/s)`
                              : item.status === 'paused'
                              ? isAr
                                ? 'متوقف مؤقتاً (يمكن الاستئناف)'
                                : 'Paused (Resumable)'
                              : item.status === 'completed'
                              ? isAr
                                ? 'مكتمل ✓'
                                : 'Completed ✓'
                              : `${item.error || (isAr ? 'انقطع الاتصال' : 'Connection interrupted')}${
                                  item.canResume ? (isAr ? ' · قابل للاستئناف' : ' · Resumable') : ''
                                }`}
                          </span>
                          {item.speedLimitKbps ? (
                            <span className="text-emerald-500 font-mono" dir="ltr">
                              Cap: {item.speedLimitKbps} KB/s
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.id.startsWith('wv2-') && item.status === 'downloading' && (
                        <button
                          type="button"
                          onClick={() => void onControlDownload(item.id, 'cancel')}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                            isDark ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300' : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                          }`}
                          title={isAr ? 'إلغاء التنزيل' : 'Cancel download'}
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                        </button>
                      )}
                      {item.status === 'downloading' && (
                        <button
                          type="button"
                          onClick={() => void onControlDownload(item.id, 'pause')}
                          className={`p-2 rounded-xl transition-colors cursor-pointer ${
                            isDark ? 'bg-slate-800 hover:bg-slate-700 text-amber-300' : 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                          }`}
                          title={isAr ? 'إيقاف مؤقت' : 'Pause'}
                        >
                          <Pause className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(item.status === 'paused' || (item.status === 'failed' && item.canResume)) && (
                        <button
                          type="button"
                          onClick={() => void onControlDownload(item.id, 'resume')}
                          className={`p-2 rounded-xl transition-colors cursor-pointer ${
                            isDark ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                          }`}
                          title={isAr ? 'استئناف التنزيل' : 'Resume download'}
                        >
                          {item.status === 'failed' ? <RotateCw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      {item.id.startsWith('wv2-') && item.status === 'completed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => window.BrowserBridge?.openDownloadFile(item.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'فتح الملف' : 'Open File'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => window.BrowserBridge?.showDownloadInFolder(item.id)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                              isDark ? 'bg-slate-800 hover:bg-slate-700 text-sky-300' : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
                            }`}
                            title={isAr ? 'عرض في المجلد' : 'Show in folder'}
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>{isAr ? 'المجلد' : 'Folder'}</span>
                          </button>
                        </>
                      )}
                      {item.status === 'completed' && item.id.startsWith('dl-') && (
                        <a
                          href={`/api/downloads/file/${encodeURIComponent(item.id)}`}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isAr ? 'حفظ الملف' : 'Save File'}</span>
                        </a>
                      )}
                      {item.status === 'completed' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                      {item.status === 'downloading' && <Loader2 className="w-5 h-5 text-sky-500 animate-spin" />}
                      {item.status === 'failed' && <AlertCircle className="w-5 h-5 text-rose-500" />}

                      <button
                        type="button"
                        onClick={() => void onControlDownload(item.id, 'remove')}
                        className="p-2 rounded-xl hover:bg-rose-500/15 text-slate-400 hover:text-rose-500 transition-colors"
                        title={isAr ? 'إزالة من السجل' : 'Remove from list'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar (Deterministic when totalBytes > 0, Indeterminate when totalBytes <= 0) */}
                  <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                    {isIndeterminate ? (
                      <div className="h-full w-1/2 browser-loading-bar rounded-full" />
                    ) : (
                      <div
                        className={`h-full transition-all duration-200 ${
                          item.status === 'completed'
                            ? 'bg-emerald-500'
                            : item.status === 'failed'
                            ? 'bg-rose-500'
                            : 'bg-sky-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
