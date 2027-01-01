import React, { useState } from 'react';
import {
  Search,
  X,
  Volume2,
  VolumeX,
  Copy,
  Snowflake,
  RotateCcw,
  Trash2,
  ShieldCheck,
  Lock,
  Unlock,
  ShieldAlert,
  Bell,
  BellRing,
  Camera,
  Mic,
  MapPin,
  MonitorUp,
  ExternalLink,
  Code2,
  SlidersHorizontal,
  Monitor,
  Smartphone,
  FileDown,
  Check,
  Shield,
  Languages,
  Sparkles,
  Moon,
  Code,
  Database,
  Home,
  Plus,
  Gamepad2,
  Columns2,
  MoonStar,
  Cast,
  Share2,
  Maximize2,
  Puzzle,
  Bookmark as BookmarkIcon,
  History as HistoryIcon,
  Download,
  Sun,
  Cloud,
  Film,
  MessageSquare,
  FlaskConical,
  Terminal,
  Printer,
  Palette,
  Globe,
} from 'lucide-react';
import {
  AppLanguage,
  BrowserPlugin,
  OmniboxSize,
  PermissionPolicy,
  SEARCH_ENGINE_PROVIDERS,
  SearchEngineProvider,
  ShieldProtectionSettings,
  SitePermissionKey,
  VortexThemePreset,
  VortexVpnRegion,
  VortexVpnTier,
} from '../types';
import { VORTEX_THEME_PRESETS } from '../data/themes';
import { getLanguageDir, getTranslations } from '../lib/i18n';
import { PcSmartImage } from './PcSmartImage';

export type PopoverActionFn = (command: string, ...args: unknown[]) => void;

export interface TabSearchPopoverState {
  isDark: boolean;
  language: AppLanguage;
  activeTabId: string;
  tabs: Array<{
    id: string;
    title: string;
    url: string;
    hasAudio?: boolean;
    isMuted?: boolean;
  }>;
  closedTabs: Array<{
    id: string;
    title: string;
    url: string;
  }>;
  duplicateTabCount: number;
  canMuteTab: boolean;
  canCloseDuplicateTabs: boolean;
  canSleepIdleTabs: boolean;
  canRestoreClosedTab: boolean;
  canCloseAllTabs: boolean;
}

export const TabSearchPopoverPanel: React.FC<{
  state: TabSearchPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onClose: () => void;
}> = ({ state, embedded = false, onAction, onClose }) => {
  const [tabFilter, setTabFilter] = useState('');
  const { isDark, language, activeTabId, tabs, closedTabs, duplicateTabCount } = state;
  const dir = getLanguageDir(language);

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full p-2.5 text-xs ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover vortex-gpu-pop absolute top-9 right-0 w-80 rounded-2xl border p-2 z-[90] ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <div
        className={`flex items-center gap-2 px-2 py-1.5 mb-2 rounded-lg border ${
          isDark ? 'bg-black/20 border-white/10' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <Search className={`w-3.5 h-3.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
        <input
          type="text"
          value={tabFilter}
          onChange={(e) => setTabFilter(e.target.value)}
          placeholder={language === 'ar' ? 'ابحث في التبويبات المفتوحة...' : 'Search open tabs...'}
          className="w-full bg-transparent text-xs outline-none"
          autoFocus
        />
        {tabFilter && (
          <button
            type="button"
            onClick={() => setTabFilter('')}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="max-h-56 overflow-y-auto space-y-1">
        {tabs
          .filter(
            (tb) =>
              tb.title.toLowerCase().includes(tabFilter.toLowerCase()) ||
              tb.url.toLowerCase().includes(tabFilter.toLowerCase())
          )
          .map((tb) => (
            <div
              key={tb.id}
              className={`w-full flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                tb.id === activeTabId
                  ? 'bg-indigo-600 text-white'
                  : isDark
                  ? 'hover:bg-white/8 text-slate-200'
                  : 'hover:bg-slate-100 text-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onAction('selectTab', tb.id);
                  onClose();
                }}
                className="flex items-center justify-between gap-2 flex-1 min-w-0 text-right cursor-pointer"
              >
                <span className="truncate flex-1 font-medium">{tb.title}</span>
                <span className="text-[10px] opacity-65 truncate max-w-[76px]" dir="ltr">
                  {tb.url.replace(/^https?:\/\//, '')}
                </span>
              </button>
              {tb.hasAudio && state.canMuteTab && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAction('muteTab', tb.id);
                  }}
                  title={
                    tb.isMuted
                      ? language === 'ar'
                        ? 'إلغاء كتم الصوت'
                        : 'Unmute tab'
                      : language === 'ar'
                      ? 'كتم الصوت'
                      : 'Mute tab'
                  }
                  className={`p-1 rounded shrink-0 cursor-pointer ${
                    tb.isMuted
                      ? 'text-rose-400 hover:bg-rose-500/20'
                      : tb.id === activeTabId
                      ? 'text-white/90 hover:bg-white/15'
                      : 'text-sky-400 hover:bg-sky-500/15'
                  }`}
                >
                  {tb.isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAction('closeTab', tb.id);
                }}
                title={language === 'ar' ? 'إغلاق التبويب' : 'Close tab'}
                className="p-1 rounded hover:bg-rose-500/20 hover:text-rose-400 shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
      </div>

      {(state.canCloseDuplicateTabs || state.canSleepIdleTabs) && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {state.canCloseDuplicateTabs && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('closeDuplicateTabs');
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                duplicateTabCount > 0
                  ? isDark
                    ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300'
                    : 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                  : isDark
                  ? 'bg-white/5 hover:bg-white/10 text-slate-300'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
              title={language === 'ar' ? 'إغلاق التبويبات المكررة لتوفير الرام' : 'Close duplicate tabs'}
            >
              <Copy className="w-3 h-3 shrink-0" />
              <span className="truncate">{language === 'ar' ? 'المكررة' : 'Duplicates'}</span>
              {duplicateTabCount > 0 && (
                <span className="px-1 rounded bg-amber-500/30 font-mono text-[10px] tabular-nums">
                  {duplicateTabCount}
                </span>
              )}
            </button>
          )}
          {state.canSleepIdleTabs && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('sleepIdleTabs');
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                isDark
                  ? 'bg-sky-500/18 hover:bg-sky-500/28 text-sky-300'
                  : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
              }`}
              title={language === 'ar' ? 'تجميد التبويبات الخاملة لتسريع الجهاز' : 'Sleep idle tabs to free RAM'}
            >
              <Snowflake className="w-3 h-3 shrink-0" />
              <span className="truncate">{language === 'ar' ? 'تجميد الخامل' : 'Sleep Idle'}</span>
            </button>
          )}
        </div>
      )}

      {closedTabs.length > 0 && state.canRestoreClosedTab && (
        <div className={`mt-2 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between px-1 mb-1">
            <span className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {language === 'ar' ? 'مغلقة مؤخراً' : 'Recently closed'}
            </span>
            <span className="text-[9px] font-mono opacity-55" dir="ltr">
              Ctrl+Shift+T
            </span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1">
            {closedTabs.slice(0, 5).map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => {
                  onAction('restoreClosedTab', ct.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                  isDark ? 'hover:bg-white/8 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <RotateCcw className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate font-medium">{ct.title}</span>
                </div>
                <span className="text-[10px] opacity-55 truncate max-w-[70px]" dir="ltr">
                  {ct.url.replace(/^https?:\/\//, '')}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {state.canCloseAllTabs && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onAction('closeAllTabs');
          }}
          className={`mt-2 w-full py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            isDark
              ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300'
              : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>
            {language === 'ar'
              ? `إغلاق كل التبويبات (${tabs.length})`
              : `Close all tabs (${tabs.length})`}
          </span>
        </button>
      )}
    </div>
  );
};

export interface BackHistoryPopoverState {
  isDark: boolean;
  language: AppLanguage;
  history: string[];
  historyIndex: number;
}

export const BackHistoryPopoverPanel: React.FC<{
  state: BackHistoryPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onClose: () => void;
}> = ({ state, embedded = false, onAction, onClose }) => {
  const { isDark, language, history, historyIndex } = state;
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full overflow-hidden ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute left-0 top-10 w-[320px] max-w-[90vw] rounded-2xl border overflow-hidden z-[110] ${
              isDark
                ? 'border-white/15 bg-[#0f1422]/96 text-slate-100 shadow-[0_18px_50px_rgba(0,0,0,0.55)]'
                : 'border-slate-200/95 bg-white/98 text-slate-900 shadow-[0_18px_46px_rgba(15,23,42,0.18)]'
            }`
      }
    >
      <div
        className={`px-3.5 py-2.5 border-b text-xs font-bold flex items-center justify-between ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <span>
          {isAr
            ? 'سجل صفحات التبويب (اضغط على أي سجل للرجوع إليه)'
            : 'Tab History Stack (Click any page to jump)'}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-white cursor-pointer"
        >
          ✕
        </button>
      </div>
      <div className="max-h-[280px] overflow-y-auto p-1.5 space-y-1">
        {history.map((url, idx) => {
          const isCurrent = idx === historyIndex;
          const isFirst = idx === 0;
          return (
            <button
              key={`hist-${idx}-${url}`}
              type="button"
              onClick={() => {
                onAction('jumpHistory', idx);
                onClose();
              }}
              className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                isCurrent
                  ? isDark
                    ? 'bg-indigo-600/30 text-indigo-300 font-bold border border-indigo-500/40'
                    : 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200'
                  : isDark
                  ? 'hover:bg-white/10 text-slate-300'
                  : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono shrink-0 ${
                    isFirst
                      ? 'bg-emerald-500/20 text-emerald-400 font-bold'
                      : isDark
                      ? 'bg-white/10 text-slate-400'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  #{idx + 1} {isFirst ? (isAr ? 'البداية (الأول)' : 'Start') : ''}
                </span>
                <span className="truncate">{url}</span>
              </div>
              {isCurrent && <span className="text-[10px] text-indigo-400 shrink-0 font-bold">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface OmniboxSuggestionItem {
  type: 'site' | 'bookmark' | 'history';
  title: string;
  url: string;
  favicon?: string;
}

export interface OmniboxDropdownState {
  isDark: boolean;
  language: AppLanguage;
  urlInput: string;
  searchEngine: SearchEngineProvider;
  omniboxActiveIdx: number;
  liveGoogleSuggestions: string[];
  suggestions: OmniboxSuggestionItem[];
}

export const OmniboxDropdownPanel: React.FC<{
  state: OmniboxDropdownState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onHoverIndex?: (idx: number) => void;
}> = ({ state, embedded = false, onAction, onHoverIndex }) => {
  const { isDark, language, urlInput, searchEngine, omniboxActiveIdx, liveGoogleSuggestions, suggestions } =
    state;
  const dir = getLanguageDir(language);

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full p-2 ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover ax-omnibox-popover ax-dropdown-enter absolute left-0 right-0 top-11 rounded-2xl border p-2 z-[90] ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      {urlInput.trim() &&
        !urlInput.startsWith('http') &&
        !urlInput.startsWith('copilot://') &&
        !urlInput.startsWith('vortex://') &&
        !urlInput.startsWith('astravex://') &&
        !/^(?:vortex|astravex)\//i.test(urlInput.trim()) && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onAction('navigate', urlInput.trim());
            }}
            className={`ax-sug-item w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-start mb-1 cursor-pointer ${
              isDark
                ? 'bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {(() => {
                const engMeta = SEARCH_ENGINE_PROVIDERS.find((p) => p.id === searchEngine);
                const engName = language === 'ar' ? engMeta?.labelAr || 'Google' : engMeta?.label || 'Google';
                return language === 'ar'
                  ? `بحث ${engName} عن: "${urlInput}"`
                  : `Search ${engName}: "${urlInput}"`;
              })()}
            </span>
          </button>
        )}

      {liveGoogleSuggestions.map((gSug, idx) => {
        const isActiveRow = idx === omniboxActiveIdx;
        return (
          <button
            key={`gs-${idx}`}
            type="button"
            onMouseEnter={() => {
              onHoverIndex?.(idx);
              onAction('hoverIndex', idx);
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              onAction('navigate', gSug);
            }}
            className={`ax-sug-item w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-right transition-colors cursor-pointer ${
              isActiveRow
                ? isDark
                  ? 'bg-indigo-500/25 text-white ring-1 ring-indigo-400/50'
                  : 'bg-indigo-50 text-indigo-900 ring-1 ring-indigo-300'
                : isDark
                ? 'hover:bg-white/5 text-sky-300'
                : 'hover:bg-slate-100 text-sky-700'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-medium truncate">{gSug}</span>
          </button>
        );
      })}

      {suggestions.map((s, idx) => {
        const flatIdx = liveGoogleSuggestions.length + idx;
        const isActiveRow = flatIdx === omniboxActiveIdx;
        return (
          <button
            key={idx}
            type="button"
            onMouseEnter={() => {
              onHoverIndex?.(flatIdx);
              onAction('hoverIndex', flatIdx, s.url);
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              onAction('navigate', s.url, s.title, s.favicon);
            }}
            className={`ax-sug-item w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs text-right transition-colors cursor-pointer ${
              isActiveRow
                ? isDark
                  ? 'bg-indigo-500/25 text-white ring-1 ring-indigo-400/50'
                  : 'bg-indigo-50 text-indigo-900 ring-1 ring-indigo-300'
                : isDark
                ? 'hover:bg-white/5 text-slate-200'
                : 'hover:bg-slate-100 text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {s.favicon ? (
                <PcSmartImage
                  src={s.favicon}
                  alt={s.title}
                  className="w-4 h-4 rounded-xs shrink-0 object-contain"
                  fallback={<Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                />
              ) : (
                <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="font-semibold truncate">{s.title}</span>
            </div>
            <span className="text-[11px] text-slate-400 truncate max-w-[200px]" dir="ltr">
              {s.url}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export interface SiteInfoPopoverState {
  isDark: boolean;
  language: AppLanguage;
  shieldEnabled: boolean;
  activeTabUrl: string;
  activeTabIsWeb: boolean;
  sitePermissionsForHost: Partial<Record<SitePermissionKey, PermissionPolicy>>;
  osNotifPermission: 'granted' | 'denied' | 'default' | 'unsupported';
  hasSetSitePermission: boolean;
  hasResetSitePermissions: boolean;
  hasTestWindowsNotification: boolean;
  omniboxSize: OmniboxSize;
  hasChangeOmniboxSize: boolean;
  autoRefreshSec: number;
  hasChangeAutoRefreshSec: boolean;
  zoomLevel: number;
  displayScaleMode: 'auto' | 'custom';
  fontScale: number;
  fontScaleMode: 'auto' | 'custom';
  desktopMode: boolean;
  hasToggleDesktopMode: boolean;
  hasSavePage: boolean;
}

export const SiteInfoPopoverPanel: React.FC<{
  state: SiteInfoPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onClose: () => void;
}> = ({ state, embedded = false, onAction, onClose }) => {
  const {
    isDark,
    language,
    shieldEnabled,
    activeTabUrl,
    activeTabIsWeb,
    sitePermissionsForHost,
    osNotifPermission,
    omniboxSize,
    autoRefreshSec,
    zoomLevel,
    displayScaleMode,
    fontScale,
    fontScaleMode,
    desktopMode,
  } = state;
  const t = getTranslations(language);
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  const rawActiveUrl = String(activeTabUrl || '').trim();
  let activeSiteHost = '';
  let activeProtocol: 'https' | 'http' | 'internal' = 'internal';
  if (rawActiveUrl && !/^(astravex|about|chrome|edge|vortex):/i.test(rawActiveUrl)) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(rawActiveUrl) ? rawActiveUrl : `https://${rawActiveUrl}`);
      if (parsed.protocol === 'https:') {
        activeProtocol = 'https';
        activeSiteHost = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      } else if (parsed.protocol === 'http:') {
        activeProtocol = 'http';
        activeSiteHost = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      }
    } catch {}
  }

  const currentSitePerms = activeSiteHost ? sitePermissionsForHost || {} : {};
  const hasSiteOverrides = Object.keys(currentSitePerms).length > 0;
  const permRows: Array<{
    key: SitePermissionKey;
    labelAr: string;
    labelEn: string;
    icon: React.ReactNode;
    defaultPolicy: PermissionPolicy;
    triState?: boolean;
  }> = [
    {
      key: 'notifications',
      labelAr: 'إشعارات الموقع ← ويندوز',
      labelEn: 'Notifications → Windows',
      icon: <Bell className="w-3.5 h-3.5 text-amber-400" />,
      defaultPolicy: 'ask',
      triState: true,
    },
    {
      key: 'camera',
      labelAr: 'الكاميرا',
      labelEn: 'Camera',
      icon: <Camera className="w-3.5 h-3.5 text-sky-400" />,
      defaultPolicy: 'ask',
    },
    {
      key: 'microphone',
      labelAr: 'الميكروفون',
      labelEn: 'Microphone',
      icon: <Mic className="w-3.5 h-3.5 text-indigo-400" />,
      defaultPolicy: 'ask',
    },
    {
      key: 'geolocation',
      labelAr: 'الموقع الجغرافي',
      labelEn: 'Location',
      icon: <MapPin className="w-3.5 h-3.5 text-rose-400" />,
      defaultPolicy: 'ask',
    },
    {
      key: 'screen_share',
      labelAr: 'مشاركة الشاشة',
      labelEn: 'Screen Share',
      icon: <MonitorUp className="w-3.5 h-3.5 text-violet-400" />,
      defaultPolicy: 'ask',
    },
    {
      key: 'popups',
      labelAr: 'النوافذ المنبثقة',
      labelEn: 'Popups',
      icon: <ExternalLink className="w-3.5 h-3.5 text-teal-400" />,
      defaultPolicy: 'deny',
    },
    {
      key: 'scripts',
      labelAr: 'تشغيل السكربتات (JS)',
      labelEn: 'JavaScript',
      icon: <Code2 className="w-3.5 h-3.5 text-emerald-400" />,
      defaultPolicy: 'allow',
    },
  ];

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full max-h-[75vh] overflow-y-auto p-4 space-y-3 ${
              isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'
            }`
          : `vortex-glass-popover vortex-gpu-pop absolute left-0 top-10 w-[340px] max-w-[92vw] max-h-[75vh] overflow-y-auto rounded-2xl border p-4 z-[90] space-y-3 ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-500 font-bold text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {shieldEnabled
              ? isAr
                ? 'درع Astravex مفعل'
                : 'Astravex Shield Active'
              : isAr
              ? 'درع Astravex متوقف'
              : 'Astravex Shield Paused'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAction('toggleShield')}
          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
            shieldEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'
          }`}
        >
          {shieldEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <div
        className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
          activeProtocol === 'https'
            ? isDark
              ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : activeProtocol === 'http'
            ? isDark
              ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-800'
            : isDark
            ? 'bg-sky-500/10 border-sky-400/25 text-sky-200'
            : 'bg-sky-50 border-sky-200 text-sky-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {activeProtocol === 'https' ? (
            <Lock className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
          ) : activeProtocol === 'http' ? (
            <Unlock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-sky-400" />
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-bold truncate">
              {activeSiteHost || (isAr ? 'صفحة داخلية في Astravex' : 'Astravex Internal Page')}
            </div>
            <div className="text-[10px] opacity-80">
              {activeProtocol === 'https'
                ? isAr
                  ? 'اتصال آمن ومشفّر (HTTPS)'
                  : 'Connection is secure (HTTPS)'
                : activeProtocol === 'http'
                ? isAr
                  ? 'اتصال غير مشفّر (HTTP) — احذر من إدخال كلمات المرور'
                  : 'Not secure (HTTP) — avoid entering passwords'
                : isAr
                ? 'واجهة المتصفح المحلية الآمنة'
                : 'Trusted local browser interface'}
            </div>
          </div>
        </div>
      </div>

      {activeSiteHost && state.hasSetSitePermission && (
        <div className={`space-y-2 pt-2 border-t text-xs ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {isAr ? 'أذونات هذا الموقع' : 'Site Permissions'}
            </span>
            {hasSiteOverrides && state.hasResetSitePermissions && (
              <button
                type="button"
                onClick={() => onAction('resetSitePermissions', activeSiteHost)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                  isDark
                    ? 'bg-white/10 hover:bg-white/20 text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {permRows.map((row) => {
              const effectivePolicy: PermissionPolicy = currentSitePerms[row.key] || row.defaultPolicy;
              const options: Array<{ id: PermissionPolicy; label: string }> = row.triState
                ? [
                    { id: 'allow', label: isAr ? 'سماح' : 'Allow' },
                    { id: 'ask', label: isAr ? 'سؤال' : 'Ask' },
                    { id: 'deny', label: isAr ? 'حظر' : 'Block' },
                  ]
                : [
                    { id: 'allow', label: isAr ? 'سماح' : 'Allow' },
                    { id: 'deny', label: isAr ? 'حظر' : 'Block' },
                  ];
              return (
                <div
                  key={row.key}
                  className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 ${
                    isDark ? 'bg-white/[0.04]' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {row.icon}
                    <span className="text-[11px] font-medium truncate">
                      {isAr ? row.labelAr : row.labelEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {options.map((opt) => {
                      const active = effectivePolicy === opt.id;
                      const activeClass =
                        opt.id === 'allow'
                          ? 'bg-emerald-600 text-white'
                          : opt.id === 'deny'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-600 text-white';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onAction('setSitePermission', activeSiteHost, row.key, opt.id)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                            active
                              ? activeClass
                              : isDark
                              ? 'bg-white/10 text-slate-300 hover:bg-white/20'
                              : 'bg-slate-200/80 text-slate-600 hover:bg-slate-300/80'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {state.hasTestWindowsNotification && (
            <div className="pt-1 space-y-1">
              <button
                type="button"
                onClick={() => onAction('testWindowsNotification', activeSiteHost)}
                className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                  isDark
                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-200 hover:bg-amber-500/25'
                    : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{isAr ? 'تجربة إشعار على ويندوز' : 'Test Windows Notification'}</span>
              </button>
              <p className={`text-[10px] text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {osNotifPermission === 'granted'
                  ? isAr
                    ? 'إشعارات ويندوز مفعّلة لهذا المتصفح ✓'
                    : 'Windows notifications are enabled ✓'
                  : osNotifPermission === 'denied'
                  ? isAr
                    ? 'إشعارات النظام محظورة من إعدادات المتصفح أو ويندوز'
                    : 'System notifications are blocked in browser/Windows settings'
                  : osNotifPermission === 'default'
                  ? isAr
                    ? 'سيُطلب إذن إشعارات ويندوز عند الضغط أو وصول أول إشعار'
                    : 'Windows notification permission will be requested when needed'
                  : isAr
                  ? 'تظهر الإشعارات داخل Astravex وتُحوَّل لويندوز عبر نسخه EXE'
                  : 'Alerts show inside Astravex and forward to Windows in the EXE app'}
              </p>
            </div>
          )}
        </div>
      )}

      {!activeSiteHost && state.hasTestWindowsNotification && (
        <button
          type="button"
          onClick={() => onAction('testWindowsNotification')}
          className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
            isDark
              ? 'bg-amber-500/15 border-amber-400/30 text-amber-200 hover:bg-amber-500/25'
              : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
          }`}
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>{isAr ? 'تجربة إشعار على ويندوز' : 'Test Windows Notification'}</span>
        </button>
      )}

      <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
        {t.privacyReport}
      </p>

      <div className={`space-y-2 pt-2 border-t text-xs ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        {state.hasChangeOmniboxSize && (
          <div className="space-y-1.5 pb-1">
            <span className={`block text-[11px] font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {language === 'ar' ? 'حجم شريط البحث والروابط' : 'Search Bar Size'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'compact' as const, label: language === 'ar' ? 'صغير' : 'Compact' },
                  { id: 'comfortable' as const, label: language === 'ar' ? 'متوسط' : 'Medium' },
                  { id: 'wide' as const, label: language === 'ar' ? 'واسع' : 'Wide' },
                ]
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => onAction('changeOmniboxSize', sz.id)}
                  className={`py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    omniboxSize === sz.id
                      ? 'bg-sky-600 border-sky-400 text-white'
                      : isDark
                      ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {state.hasChangeAutoRefreshSec && activeTabIsWeb && (
          <div className="space-y-1.5 pb-1">
            <span className={`block text-[11px] font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
              {language === 'ar' ? 'تحديث تلقائي ذكي للموقع' : 'Auto Site Refresh'}
            </span>
            <div className="grid grid-cols-4 gap-1">
              {[0, 10, 30, 60].map((secVal) => (
                <button
                  key={`ar-${secVal}`}
                  type="button"
                  onClick={() => onAction('changeAutoRefreshSec', secVal)}
                  className={`py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                    autoRefreshSec === secVal
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : isDark
                      ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {secVal === 0 ? (language === 'ar' ? 'إيقاف' : 'Off') : `${secVal}s`}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span>
            {t.zoomLabel} ({displayScaleMode === 'auto' ? (language === 'ar' ? 'تلقائي' : 'Auto') : language === 'ar' ? 'مخصص' : 'Custom'})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAction('changeZoom', -10)}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              -
            </button>
            <span className="font-mono tabular-nums">{zoomLevel}%</span>
            <button
              type="button"
              onClick={() => onAction('changeZoom', 10)}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              +
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
            {language === 'ar' ? 'حجم الخط' : 'Font Scale'} ({fontScaleMode === 'auto' ? 'Auto' : 'Custom'})
          </span>
          <span className="font-mono font-bold tabular-nums">{Math.round(fontScale)}%</span>
        </div>

        {state.hasToggleDesktopMode && activeTabIsWeb && (
          <button
            type="button"
            onClick={() => {
              onAction('toggleDesktopMode');
              onClose();
            }}
            className={`w-full py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-between px-2.5 cursor-pointer ${
              isDark ? 'bg-white/5 hover:bg-white/10 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {desktopMode ? (
                <Monitor className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <Smartphone className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{desktopMode ? t.desktopMode : t.mobileMode}</span>
            </span>
            <span className="text-[10px] font-bold text-sky-500">{desktopMode ? 'PC' : 'Mobile'}</span>
          </button>
        )}

        {state.hasSavePage && activeTabIsWeb && (
          <button
            type="button"
            onClick={() => {
              onAction('savePage');
              onClose();
            }}
            className={`w-full py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              isDark ? 'bg-white/5 hover:bg-white/10 text-cyan-300' : 'bg-slate-100 hover:bg-slate-200 text-cyan-700'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{t.savePage}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onAction('openSettings');
            onClose();
          }}
          className={`w-full py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            isDark ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300' : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{language === 'ar' ? 'إدارة الصلاحيات والأحجام' : 'Permissions & Sizing'}</span>
        </button>
      </div>
    </div>
  );
};

export interface VpnPopoverState {
  isDark: boolean;
  language: AppLanguage;
  vpnEnabled: boolean;
  vpnTier: VortexVpnTier;
  vpnRegion: VortexVpnRegion;
}

export const VpnPopoverPanel: React.FC<{
  state: VpnPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
}> = ({ state, embedded = false, onAction }) => {
  const { isDark, language, vpnEnabled, vpnTier, vpnRegion } = state;
  const t = getTranslations(language);
  const dir = getLanguageDir(language);

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full p-4 space-y-3 ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute right-0 top-10 w-80 max-w-[92vw] rounded-2xl border p-4 z-[90] space-y-3 ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              vpnEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/15 text-slate-400'
            }`}
          >
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold truncate">{t.vpnLabel}</h4>
            <p className="text-[11px] text-emerald-400 truncate">
              {vpnEnabled ? t.vpnConnected : t.vpnDisconnected} · {t.noAccountRequired}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-ax-guide="vpn-toggle-switch"
          onClick={() => onAction('toggleVpn')}
          className={`px-3 py-1 rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer ${
            vpnEnabled ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-700 text-slate-200'
          }`}
        >
          {vpnEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        {(
          [
            { id: 'free' as const, label: t.freeVpn, sub: 'WireGuard · Unlimited' },
            { id: 'pro' as const, label: t.proVpn, sub: 'Multi-Hop · Zero Referer' },
          ]
        ).map((tierOpt) => {
          const active = vpnTier === tierOpt.id;
          return (
            <button
              key={tierOpt.id}
              type="button"
              onClick={() => onAction('changeVpnTier', tierOpt.id)}
              className={`p-2 rounded-xl border text-start transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-400 font-bold'
                  : isDark
                  ? 'border-white/10 bg-black/20 text-slate-300 hover:bg-white/5'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="truncate font-bold">{tierOpt.label}</div>
              <div className="text-[10px] opacity-75 truncate">{tierOpt.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-400">{t.vpnNodeLabel}</div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          {(
            [
              { id: 'auto' as const, name: 'Auto Nearest' },
              { id: 'de' as const, name: 'Germany (DE)' },
              { id: 'nl' as const, name: 'Netherlands (NL)' },
              { id: 'us' as const, name: 'United States (US)' },
              { id: 'uk' as const, name: 'London (UK)' },
              { id: 'jp' as const, name: 'Tokyo (JP)' },
            ]
          ).map((node) => {
            const active = vpnRegion === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onAction('changeVpnRegion', node.id)}
                className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-500/15 text-sky-400 font-bold'
                    : isDark
                    ? 'border-white/10 bg-black/20 text-slate-300 hover:bg-white/5'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="truncate">{node.name}</span>
                {active && <Check className="w-3 h-3 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={`p-2.5 rounded-xl text-[10px] space-y-1 border ${
          isDark ? 'bg-black/25 border-white/10 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Header Scrubbing · WebRTC Guard · Sec-GPC: 1</span>
        </div>
        <div className="text-slate-400">{t.crossPlatformDesc}</div>
      </div>
    </div>
  );
};

export interface ShieldPopoverState {
  isDark: boolean;
  language: AppLanguage;
  activeTabUrl: string;
  blockedCount: number;
  activeTrackers: string[];
  shieldEnabled: boolean;
  shieldSettings: ShieldProtectionSettings;
  hasToggleSiteAllowlist: boolean;
  hasUpdateShieldSettings: boolean;
}

export const ShieldPopoverPanel: React.FC<{
  state: ShieldPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
}> = ({ state, embedded = false, onAction }) => {
  const { isDark, language, activeTabUrl, blockedCount, activeTrackers, shieldSettings } = state;
  const dir = getLanguageDir(language);
  const effSettings: ShieldProtectionSettings = shieldSettings || {
    enabled: state.shieldEnabled,
    blockAds: true,
    blockPopups: true,
    blockTrackers: true,
    cosmeticFilter: true,
    level: 'strict',
    allowlist: [],
  };

  let currentHost = '';
  try {
    const rawCur = activeTabUrl || '';
    if (/^https?:\/\//i.test(rawCur)) {
      currentHost = new URL(rawCur).hostname.replace(/^www\./i, '').toLowerCase();
    }
  } catch {}

  const isHostAllowed = Boolean(
    currentHost &&
      effSettings.allowlist.some(
        (h) => h.toLowerCase() === currentHost || currentHost.endsWith('.' + h.toLowerCase())
      )
  );
  const shieldActiveHere = effSettings.enabled && !isHostAllowed;
  const ruleRows: Array<{
    key: 'blockAds' | 'blockPopups' | 'blockTrackers' | 'cosmeticFilter';
    labelAr: string;
    labelEn: string;
    descAr: string;
    descEn: string;
  }> = [
    {
      key: 'blockAds',
      labelAr: 'حظر الإعلانات',
      labelEn: 'Block Ads',
      descAr: 'شبكات الإعلانات والبانرات',
      descEn: 'Ad networks & banners',
    },
    {
      key: 'blockPopups',
      labelAr: 'حظر النوافذ المنبثقة (Pop-ups)',
      labelEn: 'Block Pop-ups',
      descAr: 'يمنع التبويبات والإعادات التلقائية',
      descEn: 'Blocks pop-ups & redirects',
    },
    {
      key: 'blockTrackers',
      labelAr: 'حظر التتبع (Trackers)',
      labelEn: 'Block Trackers',
      descAr: 'التحليلات وبكسلات المراقبة',
      descEn: 'Analytics & tracking pixels',
    },
    {
      key: 'cosmeticFilter',
      labelAr: 'مسح بقايا الإعلانات والبوب-أب',
      labelEn: 'Cosmetic Cleanup',
      descAr: 'يخفي الفراغات والنوافذ المزعجة',
      descEn: 'Hides ad slots & overlays',
    },
  ];

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full p-4 space-y-3 max-h-[82vh] overflow-y-auto ${
              isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'
            }`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute right-0 top-10 w-80 rounded-2xl border p-4 z-[90] space-y-3 max-h-[82vh] overflow-y-auto ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Shield className={`w-5 h-5 shrink-0 ${shieldActiveHere ? 'text-orange-400' : 'text-slate-400'}`} />
          <div className="min-w-0">
            <h4 className="text-xs font-bold truncate">
              {currentHost
                ? language === 'ar'
                  ? `درع الحماية · ${currentHost}`
                  : `Shield · ${currentHost}`
                : language === 'ar'
                ? 'درع الخصوصية والحماية'
                : 'Privacy & AdBlock Shield'}
            </h4>
            <p className="text-[11px] text-slate-400 truncate">
              {!effSettings.enabled
                ? language === 'ar'
                  ? 'الحماية العامة متوقفة على كل التبويبات'
                  : 'Global protection paused across all tabs'
                : isHostAllowed
                ? language === 'ar'
                  ? 'متوقفة لهذا الموقع فقط (باقي التبويبات محمية)'
                  : 'Off for this site only (other tabs stay protected)'
                : language === 'ar'
                ? 'نشطة لهذا الموقع فقط عند التبديل'
                : 'Active — toggle affects this site only'}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-ax-guide="shield-toggle-switch"
          onClick={() => {
            if (currentHost && state.hasToggleSiteAllowlist && effSettings.enabled) {
              onAction('toggleSiteAllowlist', currentHost);
            } else {
              onAction('toggleShield');
            }
          }}
          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            shieldActiveHere ? 'bg-orange-500 text-white' : 'bg-slate-700 text-slate-300'
          }`}
        >
          {shieldActiveHere ? (language === 'ar' ? 'مفعّل' : 'ON') : language === 'ar' ? 'معطّل' : 'OFF'}
        </button>
      </div>

      {currentHost && (
        <div
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold border ${
            isDark
              ? 'border-white/10 bg-white/5 text-slate-200'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          <span className="truncate">
            {language === 'ar' ? 'الحماية العامة لكل المواقع' : 'Global Shield (all tabs)'}
          </span>
          <button
            type="button"
            onClick={() => onAction('toggleShield')}
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              effSettings.enabled
                ? 'bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500/30'
                : 'bg-slate-500/20 text-slate-400 hover:bg-slate-500/30'
            }`}
          >
            {effSettings.enabled
              ? language === 'ar'
                ? 'مفعّلة للكل'
                : 'ON (All)'
              : language === 'ar'
              ? 'متوقفة للكل'
              : 'OFF (All)'}
          </button>
        </div>
      )}

      <div
        className={`p-2.5 rounded-xl flex items-center justify-between text-xs ${
          isDark ? 'bg-black/20' : 'bg-slate-100'
        }`}
      >
        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
          {language === 'ar' ? 'تم حظره في هذه الجلسة' : 'Blocked this session'}
        </span>
        <span className="font-mono font-bold text-base text-orange-500 tabular-nums">{blockedCount}</span>
      </div>

      <div className={`space-y-1.5 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-400">
            {language === 'ar' ? 'إعدادات الحماية' : 'Protection Settings'}
          </span>
          <div className={`flex rounded-lg p-0.5 text-[10px] font-semibold ${isDark ? 'bg-black/30' : 'bg-slate-200'}`}>
            {(['standard', 'strict'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onAction('updateShieldSettings', { level: lvl })}
                className={`px-2 py-0.5 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effSettings.level === lvl
                    ? 'bg-orange-500 text-white'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'strict'
                  ? language === 'ar'
                    ? 'صارم'
                    : 'Strict'
                  : language === 'ar'
                  ? 'عادي'
                  : 'Standard'}
              </button>
            ))}
          </div>
        </div>

        {ruleRows.map((row) => {
          const checked = effSettings.enabled && !isHostAllowed && effSettings[row.key];
          return (
            <button
              key={row.key}
              type="button"
              disabled={!effSettings.enabled}
              onClick={() => onAction('updateShieldSettings', { [row.key]: !effSettings[row.key] })}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-start transition-colors cursor-pointer ${
                !effSettings.enabled
                  ? 'opacity-45 cursor-not-allowed'
                  : isDark
                  ? 'hover:bg-white/5'
                  : 'hover:bg-slate-100'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold truncate">
                  {language === 'ar' ? row.labelAr : row.labelEn}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {language === 'ar' ? row.descAr : row.descEn}
                </div>
              </div>
              <span
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  checked ? 'bg-orange-500 justify-end' : isDark ? 'bg-slate-700 justify-start' : 'bg-slate-300 justify-start'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow" />
              </span>
            </button>
          );
        })}
      </div>

      {effSettings.allowlist.length > 0 && state.hasToggleSiteAllowlist && (
        <div className={`space-y-1 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="text-[10px] font-semibold text-slate-400">
            {language === 'ar' ? 'المواقع المستثناة (مسموح لها بكل شيء):' : 'Allowed sites (unrestricted):'}
          </div>
          <div className="flex flex-wrap gap-1">
            {effSettings.allowlist.map((host) => (
              <button
                key={host}
                type="button"
                onClick={() => onAction('toggleSiteAllowlist', host)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] cursor-pointer ${
                  isDark ? 'bg-white/10 text-slate-200 hover:bg-rose-500/20' : 'bg-slate-200 text-slate-700 hover:bg-rose-100'
                }`}
                title={language === 'ar' ? 'إزالة من الاستثناءات' : 'Remove exception'}
              >
                <span className="truncate max-w-[140px]">{host}</span>
                <X className="w-2.5 h-2.5 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTrackers.length > 0 && (
        <div className={`space-y-1.5 pt-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="text-[11px] text-slate-400 font-semibold">
            {effSettings.enabled && effSettings.blockTrackers && !isHostAllowed
              ? language === 'ar'
                ? 'الإعلانات والمتتبعات المحجوبة:'
                : 'Blocked Ads & Trackers:'
              : language === 'ar'
              ? 'متتبعات مرصودة (مسموحة حالياً):'
              : 'Detected trackers (currently allowed):'}
          </div>
          {activeTrackers.slice(0, 5).map((tr, i) => (
            <div
              key={i}
              className={`text-[11px] flex items-center gap-1.5 ${
                effSettings.enabled && effSettings.blockTrackers && !isHostAllowed
                  ? 'text-emerald-500'
                  : 'text-amber-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tr}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface PluginsPopoverState {
  isDark: boolean;
  language: AppLanguage;
  themePreset: VortexThemePreset;
  plugins: BrowserPlugin[];
}

export const renderHeaderPluginIcon = (iconName: BrowserPlugin['iconName'], className = 'w-3.5 h-3.5') => {
  switch (iconName) {
    case 'shield':
      return <Shield className={className} />;
    case 'languages':
      return <Languages className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'code':
      return <Code className={className} />;
    case 'search':
      return <Database className={className} />;
  }
};

export const PluginsPopoverPanel: React.FC<{
  state: PluginsPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onClose: () => void;
}> = ({ state, embedded = false, onAction, onClose }) => {
  const { isDark, language, themePreset, plugins } = state;
  const t = getTranslations(language);
  const dir = getLanguageDir(language);
  const themeCfg = VORTEX_THEME_PRESETS[themePreset] || VORTEX_THEME_PRESETS.indigo;

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full p-3 space-y-2.5 ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute right-0 top-10 w-80 rounded-2xl border p-3 z-[90] space-y-2.5 ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <div className={`flex items-center justify-between px-1 pb-2 border-b ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        <span className="text-xs font-bold">{t.plugins}</span>
        <button
          type="button"
          onClick={() => {
            onClose();
            onAction('openPlugins');
          }}
          className="text-[11px] text-sky-400 hover:text-white font-semibold cursor-pointer"
        >
          {language === 'ar' ? 'سوق الإضافات الداخلي' : 'Extensions Store'}
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          onClose();
          onAction('openChromeStore');
        }}
        className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl ${themeCfg.buttonBg} ${themeCfg.buttonHover} text-white text-xs font-bold transition-colors cursor-pointer`}
      >
        <ExternalLink className="w-3.5 h-3.5" />
        <span>{language === 'ar' ? 'فتح chromewebstore.google.com' : 'Open Chrome Web Store'}</span>
      </button>

      <div className="space-y-1 max-h-60 overflow-y-auto">
        {plugins
          .filter((p) => p.installed)
          .map((plugin) => (
            <div
              key={plugin.id}
              className={`flex items-center justify-between gap-2 p-2 rounded-xl transition-colors ${
                isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onAction('runPlugin', plugin.id);
                  onClose();
                }}
                className="flex items-center gap-2.5 flex-1 text-start min-w-0 cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-indigo-500/15 text-indigo-400 shrink-0">
                  {plugin.iconUrl ? (
                    <img
                      src={plugin.iconUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-xs object-contain"
                    />
                  ) : (
                    renderHeaderPluginIcon(plugin.iconName, 'w-4 h-4')
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {language === 'ar' ? plugin.name : plugin.nameEn || plugin.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {plugin.enabled ? (language === 'ar' ? 'نشط' : 'Active') : language === 'ar' ? 'معطّل' : 'Disabled'}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onAction('togglePlugin', plugin.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold shrink-0 cursor-pointer ${
                  plugin.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'
                }`}
              >
                {plugin.enabled ? (language === 'ar' ? 'مفعّل' : 'ON') : language === 'ar' ? 'تشغيل' : 'Enable'}
              </button>
            </div>
          ))}
      </div>
    </div>
  );
};

export interface MenuPopoverState {
  isDark: boolean;
  language: AppLanguage;
  desktopMode: boolean;
  hasToggleDesktopMode: boolean;
  isNativeHost: boolean;
  splitViewEnabled: boolean;
  hasToggleSplitView: boolean;
  hasSleepIdleTabs: boolean;
  isScreenSharing: boolean;
  hasScreenShare: boolean;
  hasCaptureScreenshot: boolean;
  hasSavePage: boolean;
  hasCopyShareLink: boolean;
  zoomLevel: number;
  bigScreenMode: boolean;
  hasToggleBigScreenMode: boolean;
  isFullscreen: boolean;
  hasToggleDevTools: boolean;
  hasPrintPage: boolean;
  hasClearHistory: boolean;
  hasOpenMessages: boolean;
}

export const MenuPopoverPanel: React.FC<{
  state: MenuPopoverState;
  embedded?: boolean;
  onAction: PopoverActionFn;
  onClose: () => void;
}> = ({ state, embedded = false, onAction, onClose }) => {
  const {
    isDark,
    language,
    desktopMode,
    isNativeHost,
    splitViewEnabled,
    isScreenSharing,
    zoomLevel,
    bigScreenMode,
    isFullscreen,
  } = state;
  const t = getTranslations(language);
  const dir = getLanguageDir(language);

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full max-h-[82vh] overflow-y-auto p-2 space-y-1 text-xs ${
              isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'
            }`
          : `vortex-glass-popover vortex-gpu-pop ax-dropdown-enter absolute right-0 top-10 w-72 max-h-[82vh] overflow-y-auto rounded-2xl border p-2 z-[90] space-y-1 text-xs ${
              isDark ? 'border-white/15 text-slate-100' : 'border-slate-200 text-slate-900'
            }`
      }
    >
      <button
        type="button"
        onClick={() => {
          onAction('goHome');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Home className="w-4 h-4 text-sky-400" />
        <span>{t.home}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onAction('newTab');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Plus className="w-4 h-4 text-indigo-400" />
        <span>{t.newTab}</span>
      </button>
      {state.hasToggleDesktopMode && (
        <button
          type="button"
          data-ax-guide="menu-desktop-mode"
          onClick={() => {
            onAction('toggleDesktopMode');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            {desktopMode ? <Monitor className="w-4 h-4 text-sky-400" /> : <Smartphone className="w-4 h-4 text-amber-400" />}
            <span>{desktopMode ? t.desktopMode : t.mobileMode}</span>
          </span>
          <span className="text-[10px] font-bold text-sky-400">{desktopMode ? 'PC' : 'Mobile'}</span>
        </button>
      )}
      {isNativeHost && (
        <button
          type="button"
          data-ax-guide="menu-default-browser"
          onClick={() => {
            onAction('openDefaultAppsSettings');
            onClose();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <Monitor className="w-4 h-4 text-sky-400" />
          <span>{language === 'ar' ? 'تعيين كمتصفح افتراضي (ويندوز)' : 'Set as Default Browser'}</span>
        </button>
      )}
      {state.hasToggleSplitView && (
        <button
          type="button"
          data-ax-guide="menu-split-view"
          onClick={() => {
            onAction('toggleSplitView');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Columns2 className={`w-4 h-4 ${splitViewEnabled ? 'text-indigo-400' : 'text-slate-400'}`} />
            <span>{splitViewEnabled ? t.closeSplitView : t.splitView}</span>
          </span>
        </button>
      )}
      {state.hasSleepIdleTabs && (
        <button
          type="button"
          onClick={() => {
            onAction('sleepIdleTabs');
            onClose();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <MoonStar className="w-4 h-4 text-amber-400" />
          <span>{t.sleepIdleTabs}</span>
        </button>
      )}

      {state.hasScreenShare && (
        <button
          type="button"
          onClick={() => {
            onAction('toggleScreenShare');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isScreenSharing
              ? 'bg-emerald-600/20 text-emerald-300 font-bold'
              : isDark
              ? 'hover:bg-white/5'
              : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Cast className="w-4 h-4 text-emerald-400" />
            <span>{isScreenSharing ? t.stopScreenShare : t.screenShare}</span>
          </span>
        </button>
      )}

      {state.hasCaptureScreenshot && (
        <button
          type="button"
          onClick={() => {
            onAction('captureScreenshot');
            onClose();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <Camera className="w-4 h-4 text-cyan-400" />
          <span>{t.captureShot}</span>
        </button>
      )}

      {state.hasSavePage && (
        <button
          type="button"
          onClick={() => {
            onAction('savePage');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <FileDown className="w-4 h-4 text-sky-400" />
            <span>{t.savePage}</span>
          </span>
          <span className="text-[10px] text-slate-400 font-mono">Ctrl+S</span>
        </button>
      )}

      {state.hasCopyShareLink && (
        <button
          type="button"
          onClick={() => {
            onAction('copyShareLink');
            onClose();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <Share2 className="w-4 h-4 text-indigo-400" />
          <span>{t.copyLink}</span>
        </button>
      )}

      <div className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl ${isDark ? 'bg-black/15' : 'bg-slate-100'}`}>
        <span className="text-[11px] font-semibold">{t.zoomLabel}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onAction('changeZoom', -15)}
            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
              isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-white border border-slate-200 hover:bg-slate-200'
            }`}
          >
            -
          </button>
          <span className="font-mono tabular-nums px-1.5">{zoomLevel}%</span>
          <button
            type="button"
            onClick={() => onAction('changeZoom', 15)}
            className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
              isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-white border border-slate-200 hover:bg-slate-200'
            }`}
          >
            +
          </button>
          {state.hasToggleBigScreenMode && (
            <button
              type="button"
              onClick={() => onAction('toggleBigScreenMode')}
              title={language === 'ar' ? 'شاشة كبيرة للمواقع 1920px+' : 'Big Screen Sites'}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                bigScreenMode
                  ? 'bg-sky-600 text-white'
                  : isDark
                  ? 'bg-white/10 text-slate-300'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              1920+
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onAction('toggleFullscreen');
              onClose();
            }}
            title={isFullscreen ? t.exitFullscreen : t.fullscreen}
            className={`p-1 rounded cursor-pointer ${
              isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-white border border-slate-200 hover:bg-slate-200'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className={`my-1 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`} />

      <button
        type="button"
        data-ax-guide="menu-plugins"
        onClick={() => {
          onAction('openPlugins');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Puzzle className="w-4 h-4 text-sky-400" />
        <span>{t.plugins}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onAction('openChromeStore');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <ExternalLink className="w-4 h-4 text-indigo-400" />
        <span>{t.chromeStore}</span>
      </button>
      <button
        type="button"
        data-ax-guide="menu-bookmarks"
        onClick={() => {
          onAction('openBookmarks');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <BookmarkIcon className="w-4 h-4 text-amber-400" />
        <span>{t.bookmarks}</span>
      </button>
      <button
        type="button"
        data-ax-guide="menu-history"
        onClick={() => {
          onAction('openHistory');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <HistoryIcon className="w-4 h-4 text-slate-400" />
        <span>{t.history}</span>
      </button>
      <button
        type="button"
        data-ax-guide="menu-downloads"
        onClick={() => {
          onAction('openDownloads');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Download className="w-4 h-4 text-slate-400" />
        <span>{t.downloads}</span>
      </button>

      <div className="my-1 border-t border-white/10" />

      <button
        type="button"
        onClick={() => {
          onAction('toggleTheme');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
        <span>{isDark ? t.lightMode : t.darkMode}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onAction('openMessages');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <MessageSquare className="w-4 h-4 text-sky-400" />
        <span>{t.offlineMessages}</span>
      </button>
      <button
        type="button"
        data-ax-guide="menu-flags"
        onClick={() => {
          onAction('openFlags');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <FlaskConical className="w-4 h-4 text-amber-400" />
        <span>{t.flags}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onAction('toggleFindBar');
          onClose();
        }}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Search className="w-4 h-4 text-indigo-400" />
          <span>{t.findInPage}</span>
        </span>
        <span className="text-[10px] text-slate-400 font-mono">Ctrl+F</span>
      </button>
      {state.hasToggleDevTools && (
        <button
          type="button"
          onClick={() => {
            onAction('toggleDevTools');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4 text-sky-400" />
            <span>{t.devTools}</span>
          </span>
          <span className="text-[10px] text-slate-400 font-mono">F12</span>
        </button>
      )}
      {state.hasPrintPage && (
        <button
          type="button"
          onClick={() => {
            onAction('printPage');
            onClose();
          }}
          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
            isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Printer className="w-4 h-4 text-slate-400" />
            <span>{t.printPage}</span>
          </span>
          <span className="text-[10px] text-slate-400 font-mono">Ctrl+P</span>
        </button>
      )}
      {state.hasClearHistory && (
        <button
          type="button"
          onClick={() => {
            onAction('clearHistory');
            onClose();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start text-rose-400 cursor-pointer ${
            isDark ? 'hover:bg-rose-500/10' : 'hover:bg-rose-50'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>{t.clearHistory}</span>
        </button>
      )}
      <button
        type="button"
        data-ax-guide="menu-theme-store"
        onClick={() => {
          onAction('openThemeStore');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Sparkles className="w-4 h-4 text-fuchsia-400" />
        <span>{language === 'ar' ? 'متجر 1080+ ثيم والأنمي' : '1080+ Theme Store'}</span>
      </button>
      <button
        type="button"
        data-ax-guide="menu-settings"
        onClick={() => {
          onAction('openSettings');
          onClose();
        }}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-start cursor-pointer ${
          isDark ? 'hover:bg-white/5' : 'hover:bg-slate-100'
        }`}
      >
        <Palette className="w-4 h-4 text-sky-400" />
        <span>{t.settings}</span>
      </button>
    </div>
  );
};
