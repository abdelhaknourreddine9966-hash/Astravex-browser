import React from 'react';
import {
  Camera,
  Cast,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  Globe,
  KeyRound,
  Loader2,
  MessageSquare,
  RotateCw,
  Search,
  ShieldCheck,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  AstravexHostEngineChoice,
  DownloadItem,
  StudioAmbientShapes,
  VaultTrustPromptState,
} from '../types';
import { getLanguageDir } from '../lib/i18n';

import {
  DAYLIGHT_CRYSTAL_WALLPAPER_URL,
  DEFAULT_WALLPAPER_URL,
  LEGACY_GLASS_WALLPAPER_PATH,
} from '../data/themes';

export const AppWallpaperBackdrop: React.FC<{
  isDark: boolean;
  transparencyLevel: number;
  wallpaper: string;
  animatedWallpaper: boolean;
  lowPowerMotion: boolean;
  ambientShapes?: StudioAmbientShapes;
}> = ({
  isDark,
  transparencyLevel,
  wallpaper,
  animatedWallpaper,
  lowPowerMotion,
  ambientShapes = 'geometric',
}) => {
  const showShapes = ambientShapes !== 'off' && animatedWallpaper && !lowPowerMotion;
  if ((!wallpaper || wallpaper === 'none') && !showShapes) return null;

  const effectiveWallpaper =
    !isDark &&
    (wallpaper === DEFAULT_WALLPAPER_URL || wallpaper === LEGACY_GLASS_WALLPAPER_PATH)
      ? DAYLIGHT_CRYSTAL_WALLPAPER_URL
      : wallpaper;

  const isUrlWallpaper =
    effectiveWallpaper.startsWith('http') ||
    effectiveWallpaper.startsWith('data:image/') ||
    effectiveWallpaper.startsWith('blob:') ||
    effectiveWallpaper.startsWith('/');

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden vortex-gpu-layer" aria-hidden="true">
      {!wallpaper || wallpaper === 'none' ? null : isUrlWallpaper ? (
        <>
          <div
            className={`absolute inset-0 bg-cover bg-center transition-opacity duration-300 ${
              animatedWallpaper && !lowPowerMotion ? 'vortex-animated-wallpaper' : ''
            }`}
            style={{
              backgroundImage: `url("${effectiveWallpaper}")`,
              opacity: isDark
                ? transparencyLevel > 0
                  ? 0.68
                  : 0.34
                : effectiveWallpaper === DAYLIGHT_CRYSTAL_WALLPAPER_URL
                ? transparencyLevel > 0
                  ? 0.72
                  : 0.52
                : 0.28,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: isDark
                ? 'radial-gradient(circle at 20% 15%, rgba(15, 23, 42, 0.35), rgba(7, 10, 20, 0.72))'
                : effectiveWallpaper === DAYLIGHT_CRYSTAL_WALLPAPER_URL
                ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.58) 0%, rgba(242, 246, 255, 0.48) 50%, rgba(241, 245, 255, 0.56) 100%)'
                : 'linear-gradient(155deg, rgba(248, 250, 255, 0.84) 0%, rgba(241, 245, 253, 0.82) 50%, rgba(246, 248, 255, 0.86) 100%)',
            }}
          />
        </>
      ) : (
        <div
          className={`absolute inset-0 ${
            animatedWallpaper && !lowPowerMotion ? 'vortex-animated-wallpaper' : ''
          }`}
          style={{
            background:
              effectiveWallpaper === 'gradient:aurora'
                ? isDark
                  ? 'linear-gradient(135deg, #071324 0%, #0e3a52 48%, #072b24 100%)'
                  : 'linear-gradient(135deg, #e0f2fe 0%, #f0f9ff 48%, #dcfce7 100%)'
                : effectiveWallpaper === 'gradient:daylight'
                ? 'radial-gradient(circle at 12% 14%, rgba(186, 230, 253, 0.85), transparent 45%), radial-gradient(circle at 86% 18%, rgba(199, 210, 254, 0.85), transparent 48%), linear-gradient(145deg, #f8fbff 0%, #eef4ff 48%, #f4f7fb 100%)'
                : effectiveWallpaper === 'gradient:pearl'
                ? 'radial-gradient(circle at 18% 20%, rgba(254, 205, 211, 0.65), transparent 46%), radial-gradient(circle at 82% 80%, rgba(186, 230, 253, 0.72), transparent 50%), linear-gradient(135deg, #fff5f7 0%, #f0f9ff 52%, #f5f3ff 100%)'
                : isDark
                ? 'radial-gradient(circle at 20% 10%, rgba(30, 41, 59, 0.5), rgba(7, 10, 20, 0.92))'
                : 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 50%, #f1f5f9 100%)',
            opacity: isDark ? 0.65 : 0.95,
          }}
        />
      )}
      {showShapes && (ambientShapes === 'orbs' || ambientShapes === 'geometric') && (
        <>
          <div
            className="absolute inset-0 vortex-animated-aurora"
            style={{
              background:
                'radial-gradient(circle at 25% 30%, color-mix(in srgb, var(--vortex-accent) 30%, transparent), transparent 55%), radial-gradient(circle at 80% 70%, color-mix(in srgb, var(--vortex-accent-2) 26%, transparent), transparent 55%)',
            }}
          />
          <div
            className="ax-orb-float-a absolute -top-24 -left-16 w-[44vw] h-[44vw] max-w-[520px] max-h-[520px] rounded-full opacity-45"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(99, 102, 241, 0.28) 0%, rgba(99, 102, 241, 0.08) 45%, transparent 72%)'
                : 'radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, rgba(99, 102, 241, 0.04) 45%, transparent 72%)',
            }}
          />
          <div
            className="ax-orb-float-b absolute -bottom-24 -right-12 w-[42vw] h-[42vw] max-w-[500px] max-h-[500px] rounded-full opacity-45"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(56, 189, 248, 0.26) 0%, rgba(56, 189, 248, 0.07) 45%, transparent 72%)'
                : 'radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(56, 189, 248, 0.05) 45%, transparent 72%)',
            }}
          />
          <div
            className="ax-orb-float-c absolute top-[22%] left-[38%] w-[36vw] h-[36vw] max-w-[440px] max-h-[440px] rounded-full opacity-35"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(167, 139, 250, 0.2) 0%, rgba(16, 185, 129, 0.08) 46%, transparent 72%)'
                : 'radial-gradient(circle, rgba(167, 139, 250, 0.14) 0%, rgba(56, 189, 248, 0.07) 46%, transparent 72%)',
            }}
          />
          <div
            className="ax-aurora-ribbon absolute top-[12%] -left-[15%] w-[130%] h-[34%]"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse at 50% 50%, rgba(129, 140, 248, 0.12) 0%, rgba(56, 189, 248, 0.07) 42%, transparent 74%)'
                : 'radial-gradient(ellipse at 50% 50%, rgba(129, 140, 248, 0.09) 0%, rgba(56, 189, 248, 0.05) 42%, transparent 74%)',
            }}
          />
          <div
            className="ax-orb-float-d absolute top-[48%] right-[12%] w-[32vw] h-[32vw] max-w-[380px] max-h-[380px] rounded-full opacity-35"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(34, 211, 238, 0.18) 0%, rgba(99, 102, 241, 0.08) 50%, transparent 72%)'
                : 'radial-gradient(circle, rgba(56, 189, 248, 0.13) 0%, rgba(129, 140, 248, 0.06) 50%, transparent 72%)',
            }}
          />
          <div
            className="ax-starfield-layer absolute -inset-4 opacity-50"
            style={{
              backgroundImage: isDark
                ? 'radial-gradient(1.5px 1.5px at 14% 22%, rgba(186,230,253,0.75) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 42% 16%, rgba(196,181,253,0.7) 50%, transparent 100%), radial-gradient(2px 2px at 78% 28%, rgba(125,211,252,0.8) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 26% 68%, rgba(165,180,252,0.65) 50%, transparent 100%), radial-gradient(2px 2px at 66% 74%, rgba(56,189,248,0.7) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 88% 58%, rgba(224,231,255,0.7) 50%, transparent 100%), radial-gradient(2px 2px at 51% 45%, rgba(167,139,250,0.55) 50%, transparent 100%)'
                : 'radial-gradient(2px 2px at 18% 24%, rgba(99,102,241,0.38) 50%, transparent 100%), radial-gradient(2px 2px at 54% 18%, rgba(14,165,233,0.34) 50%, transparent 100%), radial-gradient(2px 2px at 82% 32%, rgba(139,92,246,0.32) 50%, transparent 100%), radial-gradient(2px 2px at 30% 72%, rgba(56,189,248,0.32) 50%, transparent 100%)',
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.032]"
            style={{
              backgroundImage: isDark
                ? 'linear-gradient(to right, rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.35) 1px, transparent 1px)'
                : 'linear-gradient(to right, rgba(79,70,229,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(79,70,229,0.28) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
          <div
            className="ax-shooting-star absolute top-[14%] left-[12%] w-32 h-[1.5px] rounded-full"
            style={{
              background: isDark
                ? 'linear-gradient(90deg, transparent, rgba(186,230,253,0.9), rgba(255,255,255,0.95))'
                : 'linear-gradient(90deg, transparent, rgba(99,102,241,0.55), rgba(56,189,248,0.75))',
            }}
          />
          <div
            className="ax-shooting-star-delay absolute top-[28%] left-[4%] w-24 h-[1.5px] rounded-full"
            style={{
              background: isDark
                ? 'linear-gradient(90deg, transparent, rgba(196,181,253,0.85), rgba(255,255,255,0.9))'
                : 'linear-gradient(90deg, transparent, rgba(56,189,248,0.5), rgba(99,102,241,0.7))',
            }}
          />
        </>
      )}
      {showShapes && ambientShapes === 'geometric' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-[0.42] dark:opacity-[0.36]"
          >
            <g className="ax-geo-spin-slow" style={{ transformOrigin: '240px 260px' }}>
              <polygon
                points="240,140 344,200 344,320 240,380 136,320 136,200"
                fill="none"
                stroke={isDark ? 'rgba(56,189,248,0.28)' : 'rgba(79,70,229,0.22)'}
                strokeWidth="1.25"
              />
              <polygon
                points="240,175 314,218 314,302 240,345 166,302 166,218"
                fill="none"
                stroke={isDark ? 'rgba(167,139,250,0.24)' : 'rgba(14,165,233,0.18)'}
                strokeWidth="1"
                strokeDasharray="6 6"
              />
            </g>
            <g className="ax-geo-float-alt" style={{ transformOrigin: '1180px 230px' }}>
              <rect
                x="1100"
                y="150"
                width="160"
                height="160"
                rx="18"
                transform="rotate(38 1180 230)"
                fill={isDark ? 'rgba(99,102,241,0.06)' : 'rgba(99,102,241,0.04)'}
                stroke={isDark ? 'rgba(129,140,248,0.28)' : 'rgba(79,70,229,0.18)'}
                strokeWidth="1.2"
              />
              <circle
                cx="1180"
                cy="230"
                r="116"
                fill="none"
                stroke={isDark ? 'rgba(56,189,248,0.16)' : 'rgba(14,165,233,0.14)'}
                strokeWidth="1"
              />
            </g>
            <g className="ax-geo-spin-rev" style={{ transformOrigin: '1080px 720px' }}>
              <polygon
                points="1080,610 1190,775 970,775"
                fill={isDark ? 'rgba(56,189,248,0.04)' : 'rgba(14,165,233,0.035)'}
                stroke={isDark ? 'rgba(56,189,248,0.22)' : 'rgba(14,165,233,0.16)'}
                strokeWidth="1.2"
              />
            </g>
            <circle
              cx="360"
              cy="710"
              r="92"
              fill="none"
              stroke={isDark ? 'rgba(16,185,129,0.18)' : 'rgba(16,185,129,0.15)'}
              strokeWidth="1.1"
              strokeDasharray="10 12"
              className="ax-geo-spin-slow"
              style={{ transformOrigin: '360px 710px' }}
            />
          </svg>
        </div>
      )}
      {showShapes && ambientShapes === 'hexgrid' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <svg className="w-full h-full opacity-[0.34]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="axHexPattern" width="60" height="52" patternUnits="userSpaceOnUse">
                <path
                  d="M30 0 L60 15 L60 37 L30 52 L0 37 L0 15 Z"
                  fill="none"
                  stroke={isDark ? 'rgba(56,189,248,0.22)' : 'rgba(79,70,229,0.16)'}
                  strokeWidth="0.9"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#axHexPattern)" />
          </svg>
          <div
            className="ax-aurora-ribbon absolute inset-0"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse at 50% 30%, rgba(56,189,248,0.18) 0%, transparent 58%)'
                : 'radial-gradient(ellipse at 50% 30%, rgba(99,102,241,0.12) 0%, transparent 58%)',
            }}
          />
        </div>
      )}
      {showShapes && ambientShapes === 'waves' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div
            className="ax-aurora-ribbon absolute top-[18%] -left-[15%] w-[130%] h-[36%]"
            style={{
              background: isDark
                ? 'radial-gradient(ellipse at 50% 50%, rgba(99,102,241,0.22) 0%, rgba(56,189,248,0.12) 45%, transparent 72%)'
                : 'radial-gradient(ellipse at 50% 50%, rgba(99,102,241,0.12) 0%, rgba(56,189,248,0.08) 45%, transparent 72%)',
            }}
          />
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="ax-wave-drift absolute bottom-0 left-0 w-[120%] -ml-[10%] h-[42vh] opacity-65"
          >
            <path
              fill={isDark ? 'rgba(56,189,248,0.09)' : 'rgba(56,189,248,0.11)'}
              d="M0,192L60,176C120,160,240,128,360,138.7C480,149,600,203,720,213.3C840,224,960,192,1080,165.3C1200,139,1320,117,1380,106.7L1440,96L1440,320L0,320Z"
            />
            <path
              fill={isDark ? 'rgba(99,102,241,0.11)' : 'rgba(99,102,241,0.09)'}
              d="M0,256L80,229.3C160,203,320,149,480,154.7C640,160,800,224,960,240C1120,256,1280,224,1360,208L1440,192L1440,320L0,320Z"
            />
          </svg>
        </div>
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          boxShadow: isDark
            ? 'inset 0 0 110px rgba(3, 6, 18, 0.55)'
            : 'inset 0 0 90px rgba(148, 163, 184, 0.14)',
        }}
      />
    </div>
  );
};

export const DefaultBrowserBanner: React.FC<{
  language: AppLanguage;
  isDark: boolean;
  onOpenDefaultSettings: () => void;
  onDismiss: () => void;
}> = ({ language, isDark, onOpenDefaultSettings, onDismiss }) => (
  <div
    dir={getLanguageDir(language)}
    className={`vortex-glass-bar ax-dropdown-enter px-4 py-1.5 border-b text-xs flex items-center justify-between gap-3 shrink-0 flex-wrap ${
      isDark
        ? 'border-white/10 text-slate-200'
        : 'border-slate-200/80 text-slate-800'
    }`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <Globe className="w-4 h-4 text-indigo-500 shrink-0" />
      <span className="truncate font-semibold">
        {language === 'ar'
          ? 'اجعل Astravex المتصفح الافتراضي لروابط HTTP و HTTPS فقط دون تغيير أيقونات ملفات .html أو الجهاز'
          : 'Set Astravex as your Default Browser for HTTP & HTTPS links only (keeps .html and system file icons untouched)'}
      </span>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onOpenDefaultSettings}
        className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
      >
        {language === 'ar' ? 'ضبط كمتصفح افتراضي' : 'Set as Default'}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
          isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-200/70 text-slate-600 hover:text-slate-900'
        }`}
      >
        ✕
      </button>
    </div>
  </div>
);

export const OfflineStatusBanner: React.FC<{
  isDark: boolean;
  offlineSitesOnlyTitle: string;
  offlineMessagesLabel: string;
  connectLabel: string;
  onOpenMessages: () => void;
  onReconnect: () => void;
}> = ({
  isDark,
  offlineSitesOnlyTitle,
  offlineMessagesLabel,
  connectLabel,
  onOpenMessages,
  onReconnect,
}) => (
  <div
    className={`px-4 py-2 border-b text-xs flex items-center justify-between gap-3 shrink-0 flex-wrap ${
      isDark
        ? 'bg-rose-950/88 border-rose-500/35 text-rose-100'
        : 'bg-rose-50/92 border-rose-300/80 text-rose-900'
    }`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <WifiOff className={`w-4 h-4 shrink-0 ${isDark ? 'text-rose-400' : 'text-rose-600'}`} />
      <span className="truncate font-semibold">{offlineSitesOnlyTitle}</span>
    </div>
    <div className="flex items-center gap-2 shrink-0 flex-wrap">
      <button
        type="button"
        onClick={onOpenMessages}
        className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>{offlineMessagesLabel}</span>
      </button>
      <button
        type="button"
        onClick={onReconnect}
        className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap transition-colors"
      >
        <RotateCw className="w-3.5 h-3.5" />
        <span>{connectLabel}</span>
      </button>
    </div>
  </div>
);

export const FindInPageBar: React.FC<{
  isDark: boolean;
  isAr: boolean;
  findQuery: string;
  placeholder: string;
  onChangeQuery: (val: string) => void;
  onFindNext: () => void;
  onFindPrev: () => void;
  onClose: () => void;
}> = ({
  isDark,
  isAr,
  findQuery,
  placeholder,
  onChangeQuery,
  onFindNext,
  onFindPrev,
  onClose,
}) => (
  <div
    className={`vortex-glass-bar ax-dropdown-enter border-b px-4 py-1.5 flex items-center justify-between gap-2 text-xs ${
      isDark ? 'border-white/10 text-slate-100' : 'border-slate-200/80 text-slate-900'
    }`}
  >
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (findQuery) onFindNext();
      }}
      className="flex items-center gap-2 flex-1 max-w-md"
    >
      <Search className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
      <input
        type="text"
        value={findQuery}
        onChange={(e) => onChangeQuery(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent outline-none"
        autoFocus
      />
      <button
        type="button"
        onClick={onFindPrev}
        className={`p-1 rounded ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200/70 text-slate-700'}`}
        title={isAr ? 'السابق' : 'Previous'}
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onFindNext}
        className={`p-1 rounded ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200/70 text-slate-700'}`}
        title={isAr ? 'التالي' : 'Next'}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
    </form>
    <button
      type="button"
      onClick={onClose}
      className={`p-1 rounded ${isDark ? 'hover:bg-white/10' : 'hover:bg-slate-200/70 text-slate-700'}`}
      title={isAr ? 'إغلاق البحث' : 'Close Find'}
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
);

export const VaultTrustPromptModal: React.FC<{
  trustPrompt: VaultTrustPromptState;
  isAr: boolean;
  isDark?: boolean;
  promptBusy: boolean;
  promptError: string | null;
  promptEmail: string;
  promptPassword: string;
  promptRecoveryPhrase: string;
  promptBackupEmail: string;
  setPromptEmail: (v: string) => void;
  setPromptPassword: (v: string) => void;
  setPromptRecoveryPhrase: (v: string) => void;
  setPromptBackupEmail: (v: string) => void;
  setPromptBusy: (v: boolean) => void;
  setPromptError: (v: string | null) => void;
  onClose: () => void;
  onRestoreTrusted: () => Promise<void>;
  onVaultLogin: (
    email: string,
    password: string,
    opts?: { recoveryPhrase?: string; backupEmail?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onVaultRecover: (payload: {
    email: string;
    recoveryPhrase?: string;
    backupEmail?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}> = ({
  trustPrompt,
  isAr,
  isDark = true,
  promptBusy,
  promptError,
  promptEmail,
  promptPassword,
  promptRecoveryPhrase,
  promptBackupEmail,
  setPromptEmail,
  setPromptPassword,
  setPromptRecoveryPhrase,
  setPromptBackupEmail,
  setPromptBusy,
  setPromptError,
  onClose,
  onRestoreTrusted,
  onVaultLogin,
  onVaultRecover,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    className={`fixed inset-0 z-[120] flex items-center justify-center p-4 ${
      isDark ? 'bg-black/75' : 'bg-slate-900/40'
    }`}
  >
    <div
      className={`vortex-glass-popover vortex-gpu-pop max-w-lg w-full rounded-2xl border p-6 space-y-4 ${
        isDark ? 'border-sky-500/40 text-slate-100' : 'border-slate-200 text-slate-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {trustPrompt.status === 'OWNER_RESTORE_PROMPT' ? (
            <ShieldCheck className="w-7 h-7 text-emerald-500 shrink-0" />
          ) : (
            <KeyRound className="w-7 h-7 text-amber-500 shrink-0" />
          )}
          <div>
            <h2 className="text-base font-extrabold">
              {trustPrompt.status === 'OWNER_RESTORE_PROMPT'
                ? isAr ? 'يبدو أنك المالك السابق، اضغط استعادة.' : 'Looks like you are the owner — click Restore.'
                : isAr ? 'تغيّر الجهاز أو الشبكة — تأكيد إضافي للمتابعة' : 'Device or network changed — extra verification required'}
            </h2>
            {trustPrompt.hint && (
              <p className={`text-[11px] mt-0.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`} dir="ltr">
                {trustPrompt.hint.displayName} ({trustPrompt.hint.maskedEmail})
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`p-1 rounded-lg cursor-pointer ${
            isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{trustPrompt.message}</p>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div
          className={`p-2.5 rounded-xl border ${
            trustPrompt.deviceMatched
              ? isDark
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
              ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <div className="font-bold">{isAr ? '1. الجهاز نفسه' : '1. Same Device'}</div>
          <div>
            {trustPrompt.deviceMatched
              ? isAr ? 'متطابق مع المالك ✓' : 'Matched owner ✓'
              : isAr ? 'جهاز مختلف' : 'Different device'}
          </div>
        </div>
        <div
          className={`p-2.5 rounded-xl border ${
            trustPrompt.networkMatched
              ? isDark
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
              ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <div className="font-bold">{isAr ? '2. الشبكة (عامل مساعد)' : '2. Network (Helper Factor)'}</div>
          <div>
            {trustPrompt.networkMatched
              ? isAr ? `نفس الشبكة ✓ (${trustPrompt.ip})` : `Same network ✓ (${trustPrompt.ip})`
              : isAr ? `شبكة جديدة (${trustPrompt.ip || 'IP جديد'})` : `New network (${trustPrompt.ip || 'New IP'})`}
          </div>
        </div>
      </div>

      {trustPrompt.status === 'OWNER_RESTORE_PROMPT' ? (
        <div className="space-y-3">
          {promptError && (
            <div
              className={`p-2 rounded-xl border text-xs ${
                isDark ? 'bg-rose-500/15 border-rose-500/40 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {promptError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                isDark ? 'bg-white/10 hover:bg-white/20 text-slate-100' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              {isAr ? 'ليس الآن' : 'Not now'}
            </button>
            <button
              type="button"
              disabled={promptBusy}
              onClick={() => void onRestoreTrusted()}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold"
            >
              {promptBusy
                ? isAr ? 'جاري الاستعادة...' : 'Restoring...'
                : isAr ? 'استعادة الحساب الآن' : 'Restore Account Now'}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPromptBusy(true);
            setPromptError(null);
            try {
              if (promptPassword.trim()) {
                const res = await onVaultLogin(promptEmail, promptPassword, {
                  recoveryPhrase: promptRecoveryPhrase.trim() || undefined,
                  backupEmail: promptBackupEmail.trim() || undefined,
                });
                if (!res.ok) setPromptError(res.error || (isAr ? 'تعذر التحقق' : 'Verification failed'));
              } else {
                const res = await onVaultRecover({
                  email: promptEmail,
                  recoveryPhrase: promptRecoveryPhrase.trim() || undefined,
                  backupEmail: promptBackupEmail.trim() || undefined,
                });
                if (!res.ok) setPromptError(res.error || (isAr ? 'تعذر الاسترداد' : 'Recovery failed'));
              }
            } finally {
              setPromptBusy(false);
            }
          }}
          className="space-y-2.5"
        >
          <input
            type="email"
            required
            value={promptEmail}
            onChange={(e) => setPromptEmail(e.target.value)}
            placeholder={isAr ? 'أدخل بريد حسابك الكامل لتأكيده...' : 'Enter your full account email...'}
            dir="ltr"
            className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none"
          />
          <input
            type="password"
            value={promptPassword}
            onChange={(e) => setPromptPassword(e.target.value)}
            placeholder={
              isAr
                ? 'كلمة المرور (أو اتركه فارغاً واستخدم كلمة الاسترداد)...'
                : 'Password (or leave blank & use recovery code)...'
            }
            dir="ltr"
            className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={promptRecoveryPhrase}
              onChange={(e) => setPromptRecoveryPhrase(e.target.value)}
              placeholder={isAr ? 'كلمة الاسترداد (عند تغيير الجهاز والشبكة)' : 'Recovery code (if device & network changed)'}
              dir="ltr"
              className="astravex-app-input px-3 py-2 rounded-xl text-xs outline-none font-mono"
            />
            <input
              type="email"
              value={promptBackupEmail}
              onChange={(e) => setPromptBackupEmail(e.target.value)}
              placeholder={isAr ? 'أو البريد الاحتياطي...' : 'Or backup email...'}
              dir="ltr"
              className="astravex-app-input px-3 py-2 rounded-xl text-xs outline-none"
            />
          </div>
          {promptError && (
            <div
              className={`p-2 rounded-xl border text-xs ${
                isDark ? 'bg-amber-500/15 border-amber-500/40 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {promptError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                isDark ? 'bg-white/10 hover:bg-white/20 text-slate-100' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              {isAr ? 'لاحقاً' : 'Later'}
            </button>
            <button
              type="submit"
              disabled={promptBusy}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold"
            >
              {promptBusy
                ? isAr ? 'جاري التوثيق...' : 'Verifying...'
                : isAr ? 'تأكيد الهوية واعتماد الشبكة الجديدة' : 'Verify Identity & Trust Network'}
            </button>
          </div>
        </form>
      )}
    </div>
  </div>
);

export const IosInstallHelpModal: React.FC<{ isAr: boolean; isDark?: boolean; onClose: () => void }> = ({
  isAr,
  isDark = true,
  onClose,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    className={`fixed inset-0 z-[125] flex items-center justify-center p-4 ${
      isDark ? 'bg-black/75' : 'bg-slate-900/40'
    }`}
  >
    <div
      className={`vortex-glass-popover max-w-sm w-full rounded-2xl border p-5 space-y-3 ${
        isDark ? 'border-indigo-500/40 text-slate-100' : 'border-slate-200 text-slate-900'
      }`}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">
          {isAr ? 'تثبيت كتطبيق مستقل' : 'Install as Standalone App'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className={`p-1 rounded-lg cursor-pointer ${
            isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className={`text-xs leading-6 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
        {isAr
          ? 'اضغط على زر المشاركة في Safari ثم اختر "إضافة إلى الشاشة الرئيسية" لفتح التطبيق بدون شريط المتصفح.'
          : 'Tap the Share button in Safari and choose "Add to Home Screen" to launch Astravex as a standalone app.'}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
      >
        {isAr ? 'حسناً' : 'Got it'}
      </button>
    </div>
  </div>
);

export const FirstRunEngineModal: React.FC<{
  isDark: boolean;
  language: AppLanguage;
  busyChoice: AstravexHostEngineChoice | null;
  nativeWebView2Detected: boolean;
  onChooseWebView2: () => void;
  onChooseChromium: () => void;
}> = ({
  isDark,
  language,
  busyChoice,
  nativeWebView2Detected,
  onChooseWebView2,
  onChooseChromium,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ax-first-run-engine-title"
      dir={dir}
      className="fixed inset-0 z-[135] bg-slate-950/85 flex items-center justify-center p-4"
    >
      <div
        className={`vortex-glass-popover vortex-gpu-pop max-w-lg w-full rounded-2xl border p-6 space-y-5 shadow-2xl ${
          isDark
            ? 'border-sky-500/35 text-slate-100'
            : 'border-sky-300/80 bg-white/95 text-slate-900'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center shrink-0">
            <Cpu className="w-6 h-6 text-sky-400" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 id="ax-first-run-engine-title" className="text-base font-extrabold leading-snug">
              {isAr
                ? 'هل ترغب في تفعيل محرك Astravex المستقل لتشغيل المواقع؟'
                : 'Enable Astravex Standalone Engine?'}
            </h2>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {nativeWebView2Detected
                ? isAr
                  ? 'تم اكتشاف بيئة WebView2 على جهازك. يمكنك تأكيد اعتماده الآن أو اختيار جلب محرك Chromium المدمج.'
                  : 'WebView2 host was detected on this device. Confirm using it now, or switch to the built-in Chromium engine.'
                : isAr
                ? 'يعتمد Astravex عند التشغيل لأول مرة على محرك متصفح حقيقي لعرض المواقع والفيديوهات والخدمات بسرعة واستقرار.'
                : 'On first launch, Astravex configures the core browser engine used to render websites, media, and integrated services.'}
            </p>
          </div>
        </div>

        <div
          className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${
            isDark
              ? 'bg-amber-500/10 border-amber-400/30 text-amber-100'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <span className="font-extrabold">
            {isAr ? 'ملاحظة: ' : 'Note: '}
          </span>
          {isAr
            ? 'ليس شرطاً تثبيت WebView2، ولكن يُوصى بتثبيت برنامج WebView2 للحصول على أفضل أداء. وإذا اخترت «لا»، سيتم جلب محرك كروميوم (Chromium) ليكون محرك المواقع والخدمات بالكامل.'
            : 'Installing WebView2 is not required, however installing the WebView2 runtime is recommended for the best performance. If you choose No, Astravex will fetch and connect Chromium as the engine for all websites and services.'}
          {!nativeWebView2Detected && (
            <p className={`mt-1.5 text-[11px] ${isDark ? 'text-sky-200/90' : 'text-sky-900'}`}>
              {isAr
                ? 'تنبيه المعاينة: داخل المتصفح العادي تعمل المواقع عبر Proxy (/api/web-render)، أما WebView2 الحقيقي بدون بروكسي فيعمل عند تشغيل حزمة Windows C# Desktop بعد تثبيت AstravexWebCoreRuntimeX64.exe.'
                : 'Preview notice: Inside a normal web browser, sites route through the proxy (/api/web-render). Real zero-proxy WebView2 runs inside the Windows C# Desktop package once AstravexWebCoreRuntimeX64.exe is installed.'}
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busyChoice !== null}
            onClick={onChooseWebView2}
            className="ax-btn-sheen vortex-chrome-btn w-full px-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {busyChoice === 'webview2' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>
                {nativeWebView2Detected
                  ? isAr
                    ? 'نعم، استخدام WebView2 الأصلي (موصى به للأداء)'
                    : 'Yes, Use Native WebView2 (Recommended)'
                  : isAr
                  ? 'نعم، تثبيت برنامج WebView2 واستخدامه (موصى به للأداء)'
                  : 'Yes, Install & Use WebView2 (Recommended)'}
              </span>
            </span>
            <CheckCircle2 className="w-4 h-4 text-sky-200 shrink-0" />
          </button>

          <button
            type="button"
            disabled={busyChoice !== null}
            onClick={onChooseChromium}
            className={`w-full px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60 ${
              isDark
                ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-slate-100'
                : 'bg-slate-100 hover:bg-slate-200/80 border-slate-300 text-slate-900'
            }`}
          >
            <span className="flex items-center gap-2.5">
              {busyChoice === 'chromium' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-400" />
              ) : (
                <Globe className="w-4 h-4 shrink-0 text-emerald-500" />
              )}
              <span>
                {isAr
                  ? 'لا، جلب محرك كروميوم (Chromium) وربطه بالمواقع والخدمات'
                  : 'No, Fetch & Use Chromium Engine for Sites & Services'}
              </span>
            </span>
          </button>

          {!nativeWebView2Detected && (
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-[11px]">
              <a
                href="https://go.microsoft.com/fwlink/p/?LinkId=2124701"
                download="AstravexWebCoreRuntimeX64.exe"
                className={`underline hover:opacity-80 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}
              >
                {isAr
                  ? 'مثبت WebView2 x64 الكامل'
                  : 'WebView2 x64 Offline'}
              </a>
              <a
                href="/api/windows-setup-bat-v17"
                download="Astravex-Setup-v17.bat"
                className={`font-bold underline hover:opacity-80 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
              >
                {isAr ? 'مثبت Astravex (.bat)' : 'All-in-One Setup (.bat)'}
              </a>
              <a
                href="/api/windows-ready-package"
                download="Astravex-Windows-WebView2-Ready.zip"
                className={`font-bold underline hover:opacity-80 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}
              >
                {isAr ? 'نسخة Windows جاهزة (.zip)' : 'Ready Windows Pack (.zip)'}
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ScreenSharePipStudio: React.FC<{
  isDark: boolean;
  screenShareLabel: string;
  captureShotLabel: string;
  stopScreenShareLabel: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onCaptureScreenshot: () => void;
  onStopScreenShare: () => void;
}> = ({
  isDark,
  screenShareLabel,
  captureShotLabel,
  stopScreenShareLabel,
  videoRef,
  onCaptureScreenshot,
  onStopScreenShare,
}) => (
  <div
    className={`vortex-glass-popover fixed bottom-[max(4rem,calc(env(safe-area-inset-bottom)+3rem))] right-3 sm:right-4 z-[230] w-[min(320px,calc(100vw-1.5rem))] sm:w-80 rounded-2xl border shadow-2xl overflow-hidden ${
      isDark
        ? 'border-emerald-500/50 text-slate-100'
        : 'border-emerald-400/70 text-slate-900'
    }`}
  >
    <div
      className={`px-3 py-2 border-b flex items-center justify-between gap-2 text-xs ${
        isDark ? 'border-white/10 bg-white/[0.03]' : 'border-emerald-200/80 bg-emerald-50/75'
      }`}
    >
      <span className="flex items-center gap-1.5 font-bold text-emerald-500">
        <Cast className="w-3.5 h-3.5" />
        <span>{screenShareLabel} · ON TOP</span>
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onCaptureScreenshot}
          title={captureShotLabel}
          className="px-2 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/35 text-cyan-600 dark:text-cyan-200 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap"
        >
          <Camera className="w-3 h-3" />
          <span>{captureShotLabel}</span>
        </button>
        <button
          type="button"
          onClick={onStopScreenShare}
          className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold whitespace-nowrap"
        >
          {stopScreenShareLabel}
        </button>
      </div>
    </div>
    <video
      ref={videoRef}
      autoPlay
      muted
      playsInline
      className="w-full aspect-video bg-black object-contain"
    />
  </div>
);

export const DownloadShelfBar: React.FC<{
  language: AppLanguage;
  isDark: boolean;
  isAr: boolean;
  sessionDownloadIds: string[];
  downloads: DownloadItem[];
  downloadsLabel: string;
  onTriggerSave: (targetFile: string, filename: string) => void;
  onOpenDownloadsPage: () => void;
  onDismiss: () => void;
  docked?: boolean;
}> = ({
  language,
  isDark,
  isAr,
  sessionDownloadIds,
  downloads,
  downloadsLabel,
  onTriggerSave,
  onOpenDownloadsPage,
  onDismiss,
  docked = false,
}) => (
  <div
    dir={getLanguageDir(language)}
    className={
      docked
        ? `w-full shrink-0 border-t px-3 py-1.5 flex items-center justify-between gap-2 text-xs z-30 ${
            isDark
              ? 'bg-[#090d1b]/95 border-sky-400/25 text-slate-100'
              : 'bg-white/95 border-sky-300/70 text-slate-900'
          }`
        : `vortex-glass-popover ax-toast-enter fixed bottom-3 right-4 z-[240] max-w-[92vw] flex items-center gap-2 px-3 py-2 rounded-xl border vortex-shadow-elevated vortex-gpu-layer ${
            isDark
              ? 'border-sky-400/35 text-slate-100'
              : 'border-sky-300/80 text-slate-900'
          }`
    }
  >
    <div className={`flex items-center gap-2 overflow-x-auto no-scrollbar ${docked ? 'flex-1 min-w-0' : 'max-w-[70vw]'}`}>
      {sessionDownloadIds
        .map((dlId) => downloads.find((d) => d.id === dlId))
        .filter((d): d is DownloadItem => Boolean(d))
        .slice(0, 3)
        .map((dl) => {
          const isDone = dl.status === 'completed' || dl.state === 'complete';
          const isFailed = dl.status === 'failed' || dl.state === 'interrupted';
          return (
            <div
              key={dl.id}
              className="astravex-app-card flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] shrink-0"
            >
              {isDone ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : isFailed ? (
                <X className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 text-sky-500 animate-spin shrink-0" />
              )}
              <div className="min-w-0 max-w-[170px]">
                <div className="font-bold truncate">{dl.filename}</div>
                <div className="text-[10px] opacity-75 font-mono tabular-nums">
                  {isDone
                    ? dl.size || (isAr ? 'مكتمل ✓' : 'Done ✓')
                    : dl.progress >= 0
                    ? `${dl.progress}% · ${dl.size}`
                    : dl.size}
                </div>
              </div>
              {isDone && (
                <button
                  type="button"
                  onClick={() => {
                    const targetFile = dl.id.startsWith('pc-dl-')
                      ? `/api/web-proxy?url=${encodeURIComponent(dl.url)}&download=1`
                      : dl.downloadUrl || `/api/downloads/file/${encodeURIComponent(dl.id)}`;
                    onTriggerSave(targetFile, dl.filename);
                  }}
                  className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                >
                  {language === 'ar' ? 'حفظ' : 'Save'}
                </button>
              )}
            </div>
          );
        })}
    </div>
    <button
      type="button"
      onClick={onOpenDownloadsPage}
      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0"
    >
      {downloadsLabel}
    </button>
    <button
      type="button"
      onClick={onDismiss}
      title={isAr ? 'إغلاق' : 'Close'}
      className="p-1 rounded-lg hover:bg-slate-500/20 opacity-75 hover:opacity-100 cursor-pointer shrink-0"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
);

export const GlobalDropOverlay: React.FC<{ language: AppLanguage; isDark?: boolean }> = ({
  language,
  isDark = true,
}) => (
  <div
    className={`fixed inset-0 z-[260] border-4 border-dashed border-sky-500 flex items-center justify-center p-6 pointer-events-none ${
      isDark ? 'bg-slate-950/75' : 'bg-slate-100/80'
    }`}
  >
    <div
      className={`vortex-gpu-pop rounded-3xl border px-8 py-6 text-center space-y-2 shadow-2xl max-w-md ${
        isDark ? 'bg-[#0e1526] border-sky-400/50 text-white' : 'bg-white border-sky-300 text-slate-900'
      }`}
    >
      <div
        className={`w-12 h-12 mx-auto rounded-2xl border flex items-center justify-center ${
          isDark ? 'bg-sky-500/20 border-sky-400/40 text-sky-400' : 'bg-sky-50 border-sky-200 text-sky-600'
        }`}
      >
        <Upload className="w-6 h-6" />
      </div>
      <div className="text-base font-extrabold">
        {language === 'ar'
          ? 'أفلت الملف أو الرابط لتشغيله أو تحميله في Astravex'
          : 'Drop File or URL to Open or Download in Astravex'}
      </div>
      <div className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
        {language === 'ar'
          ? 'يدعم الفيديوهات، صفحات HTML، الأكواد البرمجية، الصور، والروابط المباشرة'
          : 'Supports video/audio, HTML pages, source code, images, and download links'}
      </div>
    </div>
  </div>
);
