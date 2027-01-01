import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  RotateCw,
  PlusSquare,
  Copy,
  Star,
  Download,
  FlaskConical,
  Settings,
  MousePointerClick,
  Home,
  Puzzle,
  Terminal,
  Printer,
  RotateCcw,
  ExternalLink,
  EyeOff,
  Eye,
  X,
  Pin,
  PinOff,
  Volume2,
  VolumeX,
  Image as ImageIcon,
  Search,
  Link2,
  Layers,
  Trash2,
  Moon,
  Sun,
  Monitor,
  BookOpen,
  Shield,
  ShieldOff,
  Columns2,
  Languages,
  Camera,
  FileDown,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Code2,
} from 'lucide-react';

import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

export interface ContextMenuState {
  x: number;
  y: number;
  isWebCanvas: boolean;
  targetKind?: 'page' | 'tab' | 'image' | 'link' | 'selection';
  canvasClientX?: number;
  canvasClientY?: number;
  selectedText?: string;
  linkUrl?: string;
  imageUrl?: string;
  tabId?: string;
  tabTitle?: string;
  tabUrl?: string;
  tabIsPinned?: boolean;
  tabIsMuted?: boolean;
  tabIndex?: number;
  tabsCount?: number;
}

interface VortexContextMenuProps {
  menu: ContextMenuState | null;
  embedded?: boolean;
  onClose: () => void;
  isDark: boolean;
  language?: AppLanguage;
  canGoBack: boolean;
  canGoForward: boolean;
  currentUrl: string;
  isBookmarked: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onNewTab: () => void;
  onDuplicateTab: () => void;
  onToggleBookmark: () => void;
  onCopyUrl: () => void;
  onCopySelection: () => void;
  onDownloadCurrent: () => void;
  onOpenDownloads: () => void;
  onOpenFlags: () => void;
  onOpenSettings: () => void;
  onOpenChromeStore: () => void;
  onGoHome: () => void;
  onForwardRightClickToPage?: (clientX: number, clientY: number) => void;
  hasClosedTab?: boolean;
  onReopenClosedTab?: () => void;
  onInspectDevTools?: () => void;
  onViewSource?: () => void;
  onPrintPage?: () => void;
  onOpenLinkSameTab?: (url: string) => void;
  onOpenLinkNewTab?: (url: string) => void;
  wallpaperHidden?: boolean;
  onToggleHideWallpaper?: () => void;
  onCloseTabById?: (tabId: string) => void;
  onCloseOtherTabs?: (tabId: string) => void;
  onCloseAllTabs?: () => void;
  onCloseTabsToRight?: (tabId: string) => void;
  onDuplicateTabById?: (tabId: string) => void;
  onReloadTabById?: (tabId: string) => void;
  onPinTab?: (tabId: string) => void;
  onMuteTab?: (tabId: string) => void;
  onSearchSelection?: (text: string) => void;
  onDownloadUrl?: (url: string, filename?: string) => void;
  siteThemeOverride?: 'auto' | 'dark' | 'light';
  onChangeSiteTheme?: (mode: 'auto' | 'dark' | 'light') => void;
  onOpenReaderMode?: () => void;
  onToggleSplitView?: () => void;
  splitViewEnabled?: boolean;
  siteShieldAllowed?: boolean;
  onToggleSiteShield?: () => void;
  onTranslatePage?: (targetLang: 'ar' | 'en') => void;
  zoomLevel?: number;
  onChangeZoom?: (delta: number) => void;
  onResetZoom?: () => void;
  onCaptureScreenshot?: () => void;
  onSavePage?: () => void;
  onCopyCleanUrl?: () => void;
}

export const VortexContextMenu: React.FC<VortexContextMenuProps> = ({
  menu,
  embedded = false,
  onClose,
  isDark,
  language = 'ar',
  canGoBack,
  canGoForward,
  currentUrl,
  isBookmarked,
  onBack,
  onForward,
  onReload,
  onNewTab,
  onDuplicateTab,
  onToggleBookmark,
  onCopyUrl,
  onCopySelection,
  onDownloadCurrent,
  onOpenDownloads,
  onOpenFlags,
  onOpenSettings,
  onOpenChromeStore,
  onGoHome,
  onForwardRightClickToPage,
  hasClosedTab = false,
  onReopenClosedTab,
  onInspectDevTools,
  onViewSource,
  onPrintPage,
  onOpenLinkSameTab,
  onOpenLinkNewTab,
  wallpaperHidden = false,
  onToggleHideWallpaper,
  onCloseTabById,
  onCloseOtherTabs,
  onCloseAllTabs,
  onCloseTabsToRight,
  onDuplicateTabById,
  onReloadTabById,
  onPinTab,
  onMuteTab,
  onSearchSelection,
  onDownloadUrl,
  siteThemeOverride = 'auto',
  onChangeSiteTheme,
  onOpenReaderMode,
  onToggleSplitView,
  splitViewEnabled = false,
  siteShieldAllowed = false,
  onToggleSiteShield,
  onTranslatePage,
  zoomLevel = 100,
  onChangeZoom,
  onResetZoom,
  onCaptureScreenshot,
  onSavePage,
  onCopyCleanUrl,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  useEffect(() => {
    if (!menu) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (embedded) {
      window.addEventListener('keydown', handleKey, true);
      return () => {
        window.removeEventListener('keydown', handleKey, true);
      };
    }
    const handleOutsidePointer = (e: Event) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleDismiss = () => {
      onClose();
    };
    const handleScrollDismiss = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      onClose();
    };
    window.addEventListener('pointerdown', handleOutsidePointer, true);
    window.addEventListener('mousedown', handleOutsidePointer, true);
    window.addEventListener('touchstart', handleOutsidePointer, true);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('blur', handleDismiss);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('scroll', handleScrollDismiss, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointer, true);
      window.removeEventListener('mousedown', handleOutsidePointer, true);
      window.removeEventListener('touchstart', handleOutsidePointer, true);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('blur', handleDismiss);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('scroll', handleScrollDismiss, true);
    };
  }, [menu, embedded, onClose]);

  if (!menu) return null;

  const trimmedSelection = (menu.selectedText || '').trim();
  const targetKind: 'page' | 'tab' | 'image' | 'link' | 'selection' = menu.targetKind
    ? menu.targetKind
    : menu.tabId
    ? 'tab'
    : menu.imageUrl
    ? 'image'
    : menu.linkUrl
    ? 'link'
    : trimmedSelection
    ? 'selection'
    : 'page';

  const menuW = 286;
  const estMenuH =
    targetKind === 'tab'
      ? 360
      : targetKind === 'image' || targetKind === 'link' || targetKind === 'selection'
      ? 320
      : 600;
  const safeLeft = Math.min(Math.max(8, menu.x), Math.max(8, window.innerWidth - menuW - 8));
  const safeTop = Math.min(Math.max(8, menu.y), Math.max(8, window.innerHeight - Math.min(estMenuH, window.innerHeight - 16) - 8));

  const itemCls = `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-start transition-colors cursor-pointer ${
    isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-slate-900/5 text-slate-900'
  }`;

  const dividerCls = `my-1 border-t ${isDark ? 'border-white/10' : 'border-slate-200/85'}`;

  const act = (fn: () => void) => {
    fn();
    onClose();
  };

  const deriveFilenameFromUrl = (rawUrl: string, fallback: string) => {
    try {
      const p = new URL(rawUrl).pathname;
      const last = p.split('/').filter(Boolean).pop();
      if (last && last.length < 80) return decodeURIComponent(last);
    } catch {}
    return fallback;
  };

  const renderQuickNavStrip = () => (
    <div className={`grid grid-cols-4 gap-1 p-1 border-b mb-1 ${isDark ? 'border-white/10' : 'border-slate-200/85'}`}>
      <button
        type="button"
        disabled={!canGoBack}
        onClick={() => act(onBack)}
        className={`p-2 rounded-xl disabled:opacity-30 flex items-center justify-center cursor-pointer ${
          isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-slate-900/5 text-slate-800'
        }`}
        title={isAr ? 'السابق' : 'Back'}
      >
        <ArrowRight className={`w-4 h-4 ${dir === 'ltr' ? 'rotate-180' : ''}`} />
      </button>
      <button
        type="button"
        disabled={!canGoForward}
        onClick={() => act(onForward)}
        className={`p-2 rounded-xl disabled:opacity-30 flex items-center justify-center cursor-pointer ${
          isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-slate-900/5 text-slate-800'
        }`}
        title={isAr ? 'التالي' : 'Forward'}
      >
        <ArrowLeft className={`w-4 h-4 ${dir === 'ltr' ? 'rotate-180' : ''}`} />
      </button>
      <button
        type="button"
        onClick={() => act(onReload)}
        className={`p-2 rounded-xl flex items-center justify-center cursor-pointer ${
          isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-slate-900/5 text-slate-800'
        }`}
        title={isAr ? 'تحديث الصفحة' : 'Reload page'}
      >
        <RotateCw className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => act(onGoHome)}
        className={`p-2 rounded-xl flex items-center justify-center cursor-pointer ${
          isDark ? 'hover:bg-white/10 text-slate-100' : 'hover:bg-slate-900/5 text-slate-800'
        }`}
        title={isAr ? 'الرئيسية' : 'Home'}
      >
        <Home className="w-4 h-4 text-sky-500" />
      </button>
    </div>
  );

  return (
    <>
      {!embedded && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[9998] bg-transparent"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.button === 2) return;
            onClose();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }}
        />
      )}
      <div
        ref={menuRef}
        dir={dir}
        style={embedded ? undefined : { left: `${safeLeft}px`, top: `${safeTop}px` }}
        className={
          embedded
            ? `w-full max-h-[82vh] overflow-y-auto vortex-smooth-scroll p-1.5 select-none ${
                isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'
              }`
            : `vortex-glass-popover vortex-gpu-pop fixed z-[9999] w-[286px] max-h-[calc(100vh-16px)] overflow-y-auto vortex-smooth-scroll rounded-2xl border p-1.5 shadow-2xl select-none ${
                isDark ? 'border-white/15 text-slate-100' : 'border-white/85 text-slate-900'
              }`
        }
      >
        {/* 1) TAB RIGHT-CLICK MENU */}
        {targetKind === 'tab' && menu.tabId && (
          <div className="space-y-0.5">
            <div className={`px-3 py-1.5 border-b mb-1 flex items-center justify-between gap-2 ${isDark ? 'border-white/10' : 'border-slate-200/85'}`}>
              <span className="text-[11px] font-extrabold truncate">{menu.tabTitle || (isAr ? 'تبويب' : 'Tab')}</span>
              <span className={`text-[10px] font-mono shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>TAB</span>
            </div>

            {onReloadTabById && (
              <button type="button" onClick={() => act(() => onReloadTabById(menu.tabId!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <RotateCw className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'تحديث هذا التبويب' : 'Reload this tab'}</span>
                </span>
              </button>
            )}

            {onDuplicateTabById && (
              <button type="button" onClick={() => act(() => onDuplicateTabById(menu.tabId!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Copy className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{isAr ? 'تكرار التبويب' : 'Duplicate tab'}</span>
                </span>
              </button>
            )}

            {onPinTab && (
              <button type="button" onClick={() => act(() => onPinTab(menu.tabId!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  {menu.tabIsPinned ? (
                    <PinOff className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <Pin className="w-3.5 h-3.5 text-sky-500" />
                  )}
                  <span>
                    {menu.tabIsPinned ? (isAr ? 'إلغاء تثبيت التبويب' : 'Unpin tab') : isAr ? 'تثبيت التبويب' : 'Pin tab'}
                  </span>
                </span>
              </button>
            )}

            {onMuteTab && (
              <button type="button" onClick={() => act(() => onMuteTab(menu.tabId!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  {menu.tabIsMuted ? (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                  )}
                  <span>
                    {menu.tabIsMuted ? (isAr ? 'إلغاء كتم صوت التبويب' : 'Unmute tab') : isAr ? 'كتم صوت التبويب' : 'Mute tab'}
                  </span>
                </span>
              </button>
            )}

            {menu.tabUrl && (
              <button
                type="button"
                onClick={() =>
                  act(() => {
                    navigator.clipboard?.writeText(menu.tabUrl!).catch(() => {});
                  })
                }
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'نسخ رابط التبويب' : 'Copy tab URL'}</span>
                </span>
              </button>
            )}

            <button type="button" onClick={() => act(onNewTab)} className={itemCls}>
              <span className="flex items-center gap-2">
                <PlusSquare className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'فتح تبويب جديد' : 'Open new tab'}</span>
              </span>
            </button>

            <div className={dividerCls} />

            {onCloseTabById && (
              <button
                type="button"
                onClick={() => act(() => onCloseTabById(menu.tabId!))}
                className={`${itemCls} text-rose-500 font-bold`}
              >
                <span className="flex items-center gap-2">
                  <X className="w-3.5 h-3.5 text-rose-500" />
                  <span>{isAr ? 'إغلاق التبويب' : 'Close tab'}</span>
                </span>
              </button>
            )}

            {onCloseOtherTabs && (menu.tabsCount || 0) > 1 && (
              <button type="button" onClick={() => act(() => onCloseOtherTabs(menu.tabId!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isAr ? 'إغلاق التبويبات الأخرى' : 'Close other tabs'}</span>
                </span>
              </button>
            )}

            {onCloseTabsToRight &&
              typeof menu.tabIndex === 'number' &&
              typeof menu.tabsCount === 'number' &&
              menu.tabIndex < menu.tabsCount - 1 && (
                <button type="button" onClick={() => act(() => onCloseTabsToRight(menu.tabId!))} className={itemCls}>
                  <span className="flex items-center gap-2">
                    <ArrowRight className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isAr ? 'إغلاق التبويبات التالية' : 'Close tabs after'}</span>
                  </span>
                </button>
              )}

            {onCloseAllTabs && (
              <button
                type="button"
                onClick={() => act(onCloseAllTabs)}
                className={`${itemCls} text-rose-500 font-bold`}
              >
                <span className="flex items-center gap-2">
                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  <span>{isAr ? 'حذف وإغلاق كل التبويبات' : 'Close all tabs'}</span>
                </span>
              </button>
            )}
          </div>
        )}

        {/* 2) IMAGE RIGHT-CLICK MENU */}
        {targetKind === 'image' && menu.imageUrl && (
          <div className="space-y-0.5">
            {renderQuickNavStrip()}
            <div className={`px-3 py-1 text-[11px] font-bold flex items-center gap-1.5 ${isDark ? 'text-sky-300' : 'text-black'}`}>
              <ImageIcon className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{isAr ? 'خيارات الصورة' : 'Image Options'}</span>
            </div>

            {onOpenLinkNewTab && (
              <button type="button" onClick={() => act(() => onOpenLinkNewTab(menu.imageUrl!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'فتح الصورة في تبويب جديد' : 'Open image in new tab'}</span>
                </span>
              </button>
            )}

            {onOpenLinkSameTab && (
              <button type="button" onClick={() => act(() => onOpenLinkSameTab(menu.imageUrl!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{isAr ? 'عرض الصورة في نفس التبويب' : 'Open image in current tab'}</span>
                </span>
              </button>
            )}

            {onDownloadUrl && (
              <button
                type="button"
                onClick={() =>
                  act(() => onDownloadUrl(menu.imageUrl!, deriveFilenameFromUrl(menu.imageUrl!, 'image.png')))
                }
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'حفظ الصورة باسم...' : 'Save image as...'}</span>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                act(() => {
                  navigator.clipboard?.writeText(menu.imageUrl!).catch(() => {});
                })
              }
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Copy className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'نسخ رابط الصورة' : 'Copy image address'}</span>
              </span>
            </button>

            {menu.linkUrl && onOpenLinkNewTab && (
              <>
                <div className={dividerCls} />
                <button type="button" onClick={() => act(() => onOpenLinkNewTab(menu.linkUrl!))} className={itemCls}>
                  <span className="flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-sky-500" />
                    <span>{isAr ? 'فتح الرابط المرتبط في تبويب جديد' : 'Open linked URL in new tab'}</span>
                  </span>
                </button>
              </>
            )}

            {onInspectDevTools && (
              <>
                <div className={dividerCls} />
                <button type="button" onClick={() => act(onInspectDevTools)} className={itemCls}>
                  <span className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-sky-500" />
                    <span>{isAr ? 'فحص الصورة (DevTools)' : 'Inspect image (DevTools)'}</span>
                  </span>
                  <span className="text-[10px] opacity-60 font-mono">F12</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* 3) LINK RIGHT-CLICK MENU */}
        {targetKind === 'link' && menu.linkUrl && (
          <div className="space-y-0.5">
            {renderQuickNavStrip()}
            <div className="px-3 py-1 text-[10px] font-mono truncate opacity-70" dir="ltr">
              {menu.linkUrl}
            </div>

            {onOpenLinkNewTab && (
              <button type="button" onClick={() => act(() => onOpenLinkNewTab(menu.linkUrl!))} className={`${itemCls} font-bold`}>
                <span className="flex items-center gap-2">
                  <PlusSquare className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'فتح الرابط في تبويب جديد' : 'Open link in new tab'}</span>
                </span>
              </button>
            )}

            {onOpenLinkSameTab && (
              <button type="button" onClick={() => act(() => onOpenLinkSameTab(menu.linkUrl!))} className={itemCls}>
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'الانتقال للرابط في نفس الصفحة' : 'Open link in current tab'}</span>
                </span>
              </button>
            )}

            {onDownloadUrl && /^https?:\/\//i.test(menu.linkUrl) && (
              <button
                type="button"
                onClick={() =>
                  act(() => onDownloadUrl(menu.linkUrl!, deriveFilenameFromUrl(menu.linkUrl!, 'download.html')))
                }
                className={itemCls}
              >
                <span className="flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'حفظ الرابط كملف...' : 'Save link as...'}</span>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                act(() => {
                  navigator.clipboard?.writeText(menu.linkUrl!).catch(() => {});
                })
              }
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Copy className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'نسخ عنوان الرابط' : 'Copy link address'}</span>
              </span>
            </button>

            {trimmedSelection && (
              <button type="button" onClick={() => act(onCopySelection)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Copy className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'نسخ النص المحدد' : 'Copy selected text'}</span>
                </span>
              </button>
            )}
          </div>
        )}

        {/* 4) SELECTED TEXT RIGHT-CLICK MENU */}
        {targetKind === 'selection' && trimmedSelection && (
          <div className="space-y-0.5">
            {renderQuickNavStrip()}
            {onSearchSelection && (
              <button
                type="button"
                onClick={() => act(() => onSearchSelection(trimmedSelection))}
                className={`${itemCls} font-bold`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span className="truncate">
                    {isAr
                      ? `بحث عن "${trimmedSelection.slice(0, 26)}${trimmedSelection.length > 26 ? '...' : ''}"`
                      : `Search "${trimmedSelection.slice(0, 26)}${trimmedSelection.length > 26 ? '...' : ''}"`}
                  </span>
                </span>
              </button>
            )}

            <button type="button" onClick={() => act(onCopySelection)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Copy className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isAr ? 'نسخ النص المحدد' : 'Copy selected text'}</span>
              </span>
              <span className="text-[10px] opacity-60 font-mono">Ctrl+C</span>
            </button>

            {onPrintPage && (
              <button type="button" onClick={() => act(onPrintPage)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Printer className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{isAr ? 'طباعة الصفحة' : 'Print page'}</span>
                </span>
              </button>
            )}

            {onInspectDevTools && (
              <>
                <div className={dividerCls} />
                <button type="button" onClick={() => act(onInspectDevTools)} className={itemCls}>
                  <span className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-sky-500" />
                    <span>{isAr ? 'فحص التحديد (DevTools)' : 'Inspect selection (DevTools)'}</span>
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {/* 5) DEFAULT EMPTY PAGE / CANVAS RIGHT-CLICK MENU */}
        {targetKind === 'page' && (
          <>
            {renderQuickNavStrip()}

            {menu.isWebCanvas &&
              typeof menu.canvasClientX === 'number' &&
              typeof menu.canvasClientY === 'number' &&
              onForwardRightClickToPage && (
                <button
                  type="button"
                  onClick={() => act(() => onForwardRightClickToPage(menu.canvasClientX!, menu.canvasClientY!))}
                  className={itemCls}
                >
                  <span className="flex items-center gap-2">
                    <MousePointerClick className="w-3.5 h-3.5 text-sky-500" />
                    <span>{isAr ? 'قائمة الموقع الداخلية' : 'Site native menu'}</span>
                  </span>
                  <span className="text-[10px] opacity-60">Page</span>
                </button>
              )}

            {/* Distinctive Astravex Quick Studio Panel for ANY website */}
            <div className={`mx-1 my-1.5 p-2 rounded-xl border space-y-2 ${
              isDark ? 'bg-white/[0.04] border-white/10' : 'bg-slate-50/90 border-slate-200/80'
            }`}>
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-sky-400">
                  <Sparkles className="w-3 h-3" />
                  <span>{isAr ? 'أدوات الموقع المميزة' : 'Astravex Site Tools'}</span>
                </span>
                {onResetZoom && onChangeZoom && (
                  <div className="flex items-center gap-0.5" dir="ltr">
                    <button
                      type="button"
                      onClick={() => onChangeZoom(-10)}
                      className={`p-1 rounded-md cursor-pointer ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'}`}
                      title={isAr ? 'تصغير' : 'Zoom out'}
                    >
                      <ZoomOut className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={onResetZoom}
                      className={`px-1 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums cursor-pointer ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'}`}
                      title={isAr ? 'إعادة التكبير إلى 100%' : 'Reset zoom to 100%'}
                    >
                      {zoomLevel}%
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeZoom(10)}
                      className={`p-1 rounded-md cursor-pointer ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200'}`}
                      title={isAr ? 'تكبير' : 'Zoom in'}
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {onChangeSiteTheme && /^https?:\/\//i.test(currentUrl) && (
                <div className={`grid grid-cols-3 gap-1 p-0.5 rounded-lg border ${
                  isDark ? 'bg-black/25 border-white/10' : 'bg-white border-slate-200'
                }`}>
                  {([
                    { id: 'auto', labelAr: 'تلقائي', labelEn: 'Auto', Icon: Monitor },
                    { id: 'dark', labelAr: 'داكن', labelEn: 'Dark', Icon: Moon },
                    { id: 'light', labelAr: 'فاتح', labelEn: 'Light', Icon: Sun },
                  ] as const).map(({ id, labelAr, labelEn, Icon }) => {
                    const active = siteThemeOverride === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => act(() => onChangeSiteTheme(id))}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm'
                            : isDark
                            ? 'text-slate-300 hover:bg-white/10'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                        title={isAr ? `فرض مظهر ${labelAr} داخل الموقع` : `Sync ${labelEn} theme inside this site`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{isAr ? labelAr : labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1">
                {onOpenReaderMode && /^https?:\/\//i.test(currentUrl) && (
                  <button
                    type="button"
                    onClick={() => act(onOpenReaderMode)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/25'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    <BookOpen className="w-3 h-3 shrink-0" />
                    <span className="truncate">{isAr ? 'وضع القراءة' : 'Reader'}</span>
                  </button>
                )}
                {onToggleSplitView && (
                  <button
                    type="button"
                    onClick={() => act(onToggleSplitView)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      splitViewEnabled
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : isDark
                        ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Columns2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{isAr ? 'تقسيم الشاشة' : 'Split View'}</span>
                  </button>
                )}
                {onToggleSiteShield && /^https?:\/\//i.test(currentUrl) && (
                  <button
                    type="button"
                    onClick={() => act(onToggleSiteShield)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      siteShieldAllowed
                        ? isDark
                          ? 'bg-amber-500/15 border-amber-400/35 text-amber-200 hover:bg-amber-500/25'
                          : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                        : isDark
                        ? 'bg-white/5 border-white/10 text-emerald-300 hover:bg-white/10'
                        : 'bg-white border-slate-200 text-emerald-700 hover:bg-slate-100'
                    }`}
                  >
                    {siteShieldAllowed ? (
                      <ShieldOff className="w-3 h-3 shrink-0" />
                    ) : (
                      <Shield className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">
                      {siteShieldAllowed
                        ? isAr ? 'الدرع متوقف' : 'Shield Off'
                        : isAr ? 'الدرع نشط' : 'Shield On'}
                    </span>
                  </button>
                )}
              </div>

              {(onTranslatePage && /^https?:\/\//i.test(currentUrl)) && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => act(() => onTranslatePage('ar'))}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Languages className="w-3 h-3 text-sky-400" />
                    <span>{isAr ? 'ترجمة للعربية' : 'Translate AR'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => act(() => onTranslatePage('en'))}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Languages className="w-3 h-3 text-indigo-400" />
                    <span>{isAr ? 'ترجمة للإنجليزية' : 'Translate EN'}</span>
                  </button>
                </div>
              )}

              {(onCaptureScreenshot || onSavePage || onCopyCleanUrl) && (
                <div className="grid grid-cols-3 gap-1">
                  {onCaptureScreenshot && (
                    <button
                      type="button"
                      onClick={() => act(onCaptureScreenshot)}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                      title={isAr ? 'التقاط صورة للصفحة' : 'Capture screenshot'}
                    >
                      <Camera className="w-3 h-3 text-fuchsia-400" />
                      <span>{isAr ? 'لقطة' : 'Shot'}</span>
                    </button>
                  )}
                  {onSavePage && (
                    <button
                      type="button"
                      onClick={() => act(onSavePage)}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                      title={isAr ? 'حفظ الصفحة أوفلاين' : 'Save page offline'}
                    >
                      <FileDown className="w-3 h-3 text-emerald-400" />
                      <span>{isAr ? 'حفظ' : 'Save'}</span>
                    </button>
                  )}
                  {onCopyCleanUrl && /^https?:\/\//i.test(currentUrl) && (
                    <button
                      type="button"
                      onClick={() => act(onCopyCleanUrl)}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                        isDark ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                      title={isAr ? 'نسخ رابط نظيف بدون تتبع' : 'Copy clean link without trackers'}
                    >
                      <Link2 className="w-3 h-3 text-sky-400" />
                      <span>{isAr ? 'رابط نظيف' : 'Clean'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button type="button" onClick={() => act(onNewTab)} className={itemCls}>
              <span className="flex items-center gap-2">
                <PlusSquare className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'علامة تبويب جديدة' : 'New Tab'}</span>
              </span>
            </button>

            <button type="button" onClick={() => act(onDuplicateTab)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Copy className="w-3.5 h-3.5 text-cyan-500" />
                <span>{isAr ? 'تكرار التبويب الحالي' : 'Duplicate current tab'}</span>
              </span>
            </button>

            {hasClosedTab && onReopenClosedTab && (
              <button type="button" onClick={() => act(onReopenClosedTab)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <RotateCcw className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'إعادة فتح التبويب المغلق' : 'Reopen closed tab'}</span>
                </span>
                <span className="text-[10px] opacity-60 font-mono">Ctrl+Shift+T</span>
              </button>
            )}

            <button type="button" onClick={() => act(onCopyUrl)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Link2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isAr ? 'نسخ رابط الصفحة' : 'Copy page URL'}</span>
              </span>
            </button>

            <button type="button" onClick={() => act(onToggleBookmark)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'text-amber-500 fill-amber-500' : 'text-amber-500'}`} />
                <span>
                  {isBookmarked
                    ? isAr
                      ? 'إزالة من المفضلة'
                      : 'Remove bookmark'
                    : isAr
                    ? 'إضافة للمفضلة'
                    : 'Bookmark page'}
                </span>
              </span>
            </button>

            {onToggleHideWallpaper && (
              <button type="button" onClick={() => act(onToggleHideWallpaper)} className={itemCls}>
                <span className="flex items-center gap-2">
                  {wallpaperHidden ? (
                    <Eye className="w-3.5 h-3.5 text-sky-500" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>
                    {wallpaperHidden
                      ? isAr
                        ? 'إظهار الخلفية'
                        : 'Show wallpaper'
                      : isAr
                      ? 'إخفاء الخلفية'
                      : 'Hide wallpaper'}
                  </span>
                </span>
              </button>
            )}

            <div className={dividerCls} />

            {/^https?:\/\//i.test(currentUrl) && (
              <button type="button" onClick={() => act(onDownloadCurrent)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'تحميل الصفحة عبر Limiter' : 'Download page via Limiter'}</span>
                </span>
              </button>
            )}

            <button type="button" onClick={() => act(onOpenDownloads)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isAr ? 'التنزيلات والسرعة' : 'Downloads & Speed'}</span>
              </span>
            </button>

            <div className={dividerCls} />

            <button type="button" onClick={() => act(onOpenChromeStore)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Puzzle className="w-3.5 h-3.5 text-sky-500" />
                <span>{isAr ? 'سوق الإضافات' : 'Extensions Store'}</span>
              </span>
            </button>

            <button type="button" onClick={() => act(onOpenFlags)} className={itemCls}>
              <span className="flex items-center gap-2">
                <FlaskConical className="w-3.5 h-3.5 text-amber-500" />
                <span>{isAr ? 'Astravex Flags التجريبية' : 'Experimental Flags'}</span>
              </span>
            </button>

            <button type="button" onClick={() => act(onOpenSettings)} className={itemCls}>
              <span className="flex items-center gap-2">
                <Settings className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isAr ? 'الإعدادات والهاردوير' : 'Settings & Hardware'}</span>
              </span>
            </button>

            <div className={dividerCls} />

            {onPrintPage && (
              <button type="button" onClick={() => act(onPrintPage)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Printer className="w-3.5 h-3.5 text-neutral-500" />
                  <span>{isAr ? 'طباعة الصفحة' : 'Print page'}</span>
                </span>
                <span className="text-[10px] opacity-60 font-mono">Ctrl+P</span>
              </button>
            )}

            {onViewSource && (
              <button type="button" onClick={() => act(onViewSource)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isAr ? 'نسخ وعرض مصدر الصفحة' : 'Copy & View Page Source'}</span>
                </span>
              </button>
            )}

            {onInspectDevTools && (
              <button type="button" onClick={() => act(onInspectDevTools)} className={itemCls}>
                <span className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-sky-500" />
                  <span>{isAr ? 'فحص العنصر (DevTools)' : 'Inspect Element (DevTools)'}</span>
                </span>
                <span className="text-[10px] opacity-60 font-mono">F12</span>
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
};
