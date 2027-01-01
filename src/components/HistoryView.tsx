import React from 'react';
import { History as HistoryIcon } from 'lucide-react';
import { HistoryItem, AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface HistoryViewProps {
  history: HistoryItem[];
  onOpenUrl: (url: string) => void;
  onClearHistory: () => void;
  onNavigateHome: () => void;
  isDark: boolean;
  language?: AppLanguage;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onOpenUrl,
  onClearHistory,
  onNavigateHome,
  isDark,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  return (
    <div dir={dir} className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      <div className="max-w-[1440px] mx-auto w-full space-y-6">
        <div className={`flex items-center justify-between pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <HistoryIcon className="w-4 h-4" />
              <span>{isAr ? 'سجل التصفح والبحث' : 'Browsing & Search History'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              {isAr ? `سجل التصفح (${history.length})` : `History (${history.length})`}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                onClick={onClearHistory}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isDark
                    ? 'bg-rose-600/20 text-rose-300 border-rose-500/30 hover:bg-rose-600/30'
                    : 'bg-rose-500/10 text-rose-700 border-rose-300 hover:bg-rose-500/20'
                }`}
              >
                {isAr ? 'مسح السجل' : 'Clear History'}
              </button>
            )}
            <button
              onClick={onNavigateHome}
              className={`astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                isDark ? 'text-slate-200' : 'text-slate-800'
              }`}
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="astravex-app-panel p-12 text-center rounded-2xl space-y-3">
            <HistoryIcon className="w-10 h-10 mx-auto text-indigo-500/60" />
            <p className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isAr ? 'سجل التصفح فارغ حالياً.' : 'Your browsing history is currently empty.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenUrl(item.url)}
                className="astravex-app-card group p-4 rounded-xl cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-1 truncate flex-1">
                  <h3 className="text-sm font-bold truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{item.title}</h3>
                  <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`} dir="ltr">{item.url}</p>
                </div>
                <span className={`text-xs shrink-0 tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{item.visitedAt}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
