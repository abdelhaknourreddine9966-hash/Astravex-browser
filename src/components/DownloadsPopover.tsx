import React from 'react';
import {
  Download,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  Pause,
  Play,
  RotateCw,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  AppWindow,
} from 'lucide-react';
import { AppLanguage, DownloadItem } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface DownloadsPopoverProps {
  downloads: DownloadItem[];
  isDark: boolean;
  language: AppLanguage;
  isNativeHost: boolean;
  embedded?: boolean;
  onClose: () => void;
  onOpenAllDownloads: () => void;
  onControlDownload: (id: string, action: 'pause' | 'resume' | 'cancel' | 'remove') => void | Promise<void>;
  onClearCompleted?: () => void;
  onTriggerSave?: (targetUrl: string, filename: string) => void;
}

const getFileIcon = (filename: string, className: string) => {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) return <FileArchive className={className} />;
  if (['mp4', 'mkv', 'webm', 'mov', 'avi', 'flv'].includes(ext)) return <FileVideo className={className} />;
  if (['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'].includes(ext)) return <FileAudio className={className} />;
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(ext)) return <FileImage className={className} />;
  if (['exe', 'msi', 'apk', 'dmg', 'appimage', 'deb', 'rpm'].includes(ext)) return <AppWindow className={className} />;
  if (['js', 'ts', 'tsx', 'json', 'html', 'css', 'py', 'cpp', 'cs', 'xml'].includes(ext)) return <FileCode className={className} />;
  return <FileText className={className} />;
};

const formatBytes = (bytes?: number) => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const DownloadsPopover: React.FC<DownloadsPopoverProps> = ({
  downloads,
  isDark,
  language,
  isNativeHost,
  embedded = false,
  onClose,
  onOpenAllDownloads,
  onControlDownload,
  onClearCompleted,
  onTriggerSave,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const recent = downloads.slice(0, 6);
  const activeCount = downloads.filter((d) => d.status === 'downloading').length;
  const completedCount = downloads.filter((d) => d.status === 'completed' || d.state === 'complete').length;

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full overflow-hidden ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute ${
              dir === 'rtl' ? 'left-0' : 'right-0'
            } top-10 w-[348px] max-w-[92vw] rounded-2xl border overflow-hidden z-[110] ${
              isDark
                ? 'border-white/15 bg-[#0f1422]/96 text-slate-100 shadow-[0_18px_50px_rgba(0,0,0,0.55)]'
                : 'border-slate-200/95 bg-white/98 text-slate-900 shadow-[0_18px_46px_rgba(15,23,42,0.18)]'
            }`
      }
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200/80 bg-slate-50/70'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              isDark ? 'bg-sky-500/18 text-sky-400' : 'bg-sky-50 text-sky-600'
            }`}
          >
            <Download className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">
              {isAr ? 'تنزيلات Astravex' : 'Astravex Downloads'}
            </div>
            <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {activeCount > 0
                ? isAr
                  ? `${activeCount} جاري التنزيل الآن`
                  : `${activeCount} active`
                : downloads.length > 0
                ? isAr
                  ? `${downloads.length} عنصر حديث`
                  : `${downloads.length} recent`
                : isAr
                ? 'لا توجد ملفات نشطة'
                : 'No active downloads'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isNativeHost && (
            <button
              type="button"
              onClick={() => window.BrowserBridge?.openDownloadsFolder()}
              title={isAr ? 'فتح مجلد التنزيلات' : 'Open downloads folder'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark ? 'hover:bg-white/10 text-slate-300 hover:text-sky-300' : 'hover:bg-slate-200/70 text-slate-600 hover:text-sky-700'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          )}
          {completedCount > 0 && onClearCompleted && (
            <button
              type="button"
              onClick={onClearCompleted}
              title={isAr ? 'مسح المكتمل' : 'Clear completed'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark ? 'hover:bg-white/10 text-slate-400 hover:text-rose-300' : 'hover:bg-slate-200/70 text-slate-500 hover:text-rose-600'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title={isAr ? 'إغلاق' : 'Close'}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-200/70 text-slate-500'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Download Items */}
      <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-200/50 dark:divide-white/5">
        {recent.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-2">
            <div
              className={`w-10 h-10 rounded-2xl mx-auto flex items-center justify-center ${
                isDark ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-400'
              }`}
            >
              <Download className="w-5 h-5" />
            </div>
            <p className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {isAr ? 'لا توجد تنزيلات حديثة بعد' : 'No recent downloads yet'}
            </p>
            <p className={`text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              {isAr ? 'ستظهر جميع ملفاتك هنا مباشرة داخل Astravex' : 'All your downloads appear right here inside Astravex'}
            </p>
          </div>
        ) : (
          recent.map((item) => {
            const isDone = item.status === 'completed' || item.state === 'complete';
            const isPaused = item.status === 'paused';
            const isFailed = item.status === 'failed' || (item.state === 'interrupted' && !isPaused);
            const isActive = item.status === 'downloading';
            const isWv2 = item.id.startsWith('wv2-');
            const received = item.bytesReceived ?? item.downloadedBytes ?? 0;
            const total = item.totalBytes && item.totalBytes > 0 ? item.totalBytes : -1;
            const pct = isDone
              ? 100
              : total > 0
              ? Math.min(99, Math.max(0, Math.round((received / total) * 100)))
              : item.progress >= 0
              ? Math.min(99, item.progress)
              : null;
            const isIndeterminate = isActive && pct === null;

            const statusText = isDone
              ? isAr
                ? 'مكتمل'
                : 'Done'
              : isPaused
              ? isAr
                ? 'متوقف مؤقتاً'
                : 'Paused'
              : isFailed
              ? isAr
                ? 'متوقف / ملغي'
                : 'Interrupted'
              : pct !== null
              ? `${pct}%`
              : isAr
              ? 'جاري التنزيل...'
              : 'Downloading...';

            const sizeDetail =
              total > 0 && !isDone
                ? `${formatBytes(received)} / ${formatBytes(total)}`
                : item.size && item.size !== '—'
                ? item.size
                : formatBytes(received);

            return (
              <div
                key={item.id}
                className={`px-3.5 py-2.5 transition-colors space-y-2 ${
                  isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50/90'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isDone
                        ? isDark
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-emerald-50 text-emerald-600'
                        : isFailed
                        ? isDark
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-rose-50 text-rose-600'
                        : isPaused
                        ? isDark
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-amber-50 text-amber-600'
                        : isDark
                        ? 'bg-sky-500/15 text-sky-400'
                        : 'bg-sky-50 text-sky-600'
                    }`}
                  >
                    {getFileIcon(item.filename, 'w-4 h-4')}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-bold truncate" title={item.filename}>
                        {item.filename}
                      </span>
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                      {isFailed && <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
                    </div>

                    <div
                      className={`mt-0.5 flex items-center justify-between gap-2 text-[10px] tabular-nums ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      <span
                        className={`font-semibold ${
                          isDone
                            ? 'text-emerald-500'
                            : isFailed
                            ? 'text-rose-500'
                            : isPaused
                            ? 'text-amber-500'
                            : 'text-sky-500'
                        }`}
                      >
                        {statusText}
                      </span>
                      <span className="font-mono truncate" dir="ltr">
                        {sizeDetail}
                      </span>
                    </div>

                    {/* Progress bar */}
                    {!isDone && (
                      <div
                        className={`mt-1.5 h-1.5 w-full rounded-full overflow-hidden ${
                          isDark ? 'bg-white/10' : 'bg-slate-200'
                        }`}
                      >
                        {isIndeterminate ? (
                          <div className="h-full w-1/2 browser-loading-bar rounded-full" />
                        ) : (
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              isFailed ? 'bg-rose-500' : isPaused ? 'bg-amber-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }}
                          />
                        )}
                      </div>
                    )}

                    {/* Inline Controls */}
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                      {isActive && (
                        <>
                          <button
                            type="button"
                            onClick={() => void onControlDownload(item.id, 'pause')}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              isDark
                                ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                            }`}
                          >
                            <Pause className="w-3 h-3" />
                            <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onControlDownload(item.id, 'cancel')}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                              isDark
                                ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                            }`}
                          >
                            <X className="w-3 h-3" />
                            <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                          </button>
                        </>
                      )}

                      {(isPaused || (isFailed && item.canResume)) && (
                        <button
                          type="button"
                          onClick={() => void onControlDownload(item.id, 'resume')}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                            isDark
                              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {isFailed ? <RotateCw className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          <span>{isAr ? 'استئناف' : 'Resume'}</span>
                        </button>
                      )}

                      {isDone && isWv2 && isNativeHost && (
                        <>
                          <button
                            type="button"
                            onClick={() => window.BrowserBridge?.openDownloadFile(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{isAr ? 'فتح' : 'Open'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => window.BrowserBridge?.showDownloadInFolder(item.id)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                              isDark ? 'bg-white/10 hover:bg-white/15 text-sky-300' : 'bg-slate-100 hover:bg-slate-200 text-sky-700'
                            }`}
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>{isAr ? 'المجلد' : 'Folder'}</span>
                          </button>
                        </>
                      )}

                      {isDone && !isWv2 && onTriggerSave && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetFile = item.id.startsWith('pc-dl-')
                              ? `/api/web-proxy?url=${encodeURIComponent(item.url)}&download=1`
                              : item.downloadUrl || `/api/downloads/file/${encodeURIComponent(item.id)}`;
                            onTriggerSave(targetFile, item.filename);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>{isAr ? 'حفظ' : 'Save'}</span>
                        </button>
                      )}

                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => void onControlDownload(item.id, 'remove')}
                          title={isAr ? 'إزالة من القائمة' : 'Remove'}
                          className={`ms-auto p-1 rounded-lg transition-colors cursor-pointer ${
                            isDark ? 'hover:bg-rose-500/20 text-slate-500 hover:text-rose-300' : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 border-t ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200/80 bg-slate-50/80'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onOpenAllDownloads();
            onClose();
          }}
          className="flex-1 py-1.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold text-center cursor-pointer transition-colors whitespace-nowrap"
        >
          {isAr ? 'عرض جميع التنزيلات' : 'All Downloads'}
        </button>
        {isNativeHost && (
          <button
            type="button"
            onClick={() => {
              window.BrowserBridge?.openDownloadsFolder();
              onClose();
            }}
            className={`py-1.5 px-2.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isDark ? 'bg-white/8 hover:bg-white/15 text-slate-200' : 'bg-slate-200/75 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{isAr ? 'المجلد' : 'Folder'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
