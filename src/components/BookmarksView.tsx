import React from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface BookmarksViewProps {
  bookmarks: Array<{ id: string; title: string; url: string; addedAt: string }>;
  onOpenUrl: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onNavigateHome: () => void;
  isDark: boolean;
  language?: AppLanguage;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  bookmarks,
  onOpenUrl,
  onRemoveBookmark,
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
              <Bookmark className="w-4 h-4" />
              <span>{isAr ? 'إدارة المحفوظات' : 'Bookmarks Manager'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
              {isAr ? `الصفحات المفضلة (${bookmarks.length})` : `Bookmarked Pages (${bookmarks.length})`}
            </h1>
          </div>
          <button
            onClick={onNavigateHome}
            className={`astravex-app-card px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              isDark ? 'text-slate-200' : 'text-slate-800'
            }`}
          >
            {isAr ? 'العودة للرئيسية' : 'Back Home'}
          </button>
        </div>

        {bookmarks.length === 0 ? (
          <div className="astravex-app-panel p-12 text-center rounded-2xl space-y-3">
            <Bookmark className="w-10 h-10 mx-auto text-indigo-500/60" />
            <p className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isAr ? 'لا توجد صفحات محفوظة في المفضلة حالياً.' : 'No bookmarked pages saved yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                onClick={() => onOpenUrl(bm.url)}
                className="astravex-app-card group p-4 rounded-2xl cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-1 truncate flex-1">
                  <h3 className="text-sm font-bold truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{bm.title}</h3>
                  <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`} dir="ltr">{bm.url}</p>
                  <span className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>{bm.addedAt}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveBookmark(bm.id);
                  }}
                  className="p-2 rounded-xl hover:bg-rose-500/15 text-rose-500 transition-colors cursor-pointer"
                  title={isAr ? 'حذف من المفضلة' : 'Remove bookmark'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
