import React from 'react';
import {
  Wifi,
  Loader2,
  Film,
  Gamepad2,
  MessageSquare,
  HardDrive,
  Trash2,
  RefreshCw,
  Home,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

export type AstravexErrorKind =
  | 'offline'
  | 'dns'
  | 'timeout'
  | 'ssl'
  | 'refused'
  | 'server'
  | 'generic';

export interface SavedOfflinePageItem {
  url: string;
  title: string;
  savedAt: number;
}

interface ErrorCopy {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  tipsAr: string[];
  tipsEn: string[];
  codeLabel: string;
  accent: string;
  bubbleText: string;
}

const ERROR_COPY_MAP: Record<AstravexErrorKind, ErrorCopy> = {
  offline: {
    titleAr: 'أوبس! انقطع خيط الإنترنت',
    titleEn: 'Oops! The internet cable snapped',
    descAr: 'يبدو أن جهازك غير متصل بالإنترنت حالياً. لا تقلق — يمكنك فتح الرسائل المحلية والصفحات المحفوظة أثناء ذلك.',
    descEn: 'Your device looks offline right now. You can still access local messages and your saved offline pages.',
    tipsAr: ['تحقق من اتصال Wi-Fi أو سلك الشبكة', 'جرّب إعادة تشغيل الراوتر إن استمر الانقطاع'],
    tipsEn: ['Check your Wi-Fi or Ethernet cable', 'Try restarting your router if the outage continues'],
    codeLabel: 'ERR_INTERNET_DISCONNECTED',
    accent: '#fb7185',
    bubbleText: '!',
  },
  dns: {
    titleAr: 'تعذّر العثور على عنوان هذا الموقع',
    titleEn: "Couldn't find this website's address",
    descAr: 'الببغاء بحث عن اسم النطاق لكن السلك لم يجد أي عنوان DNS مطابق. ربما يوجد خطأ إملائي في الرابط.',
    descEn: 'We searched for this domain, but no matching DNS address responded. Double-check the URL spelling.',
    tipsAr: ['تأكد من كتابة الرابط بدون أخطاء', 'جرّب تغيير DNS أو التحقق من الشبكة'],
    tipsEn: ['Double-check the website address spelling', 'Check your network or DNS settings'],
    codeLabel: 'ERR_NAME_NOT_RESOLVED',
    accent: '#38bdf8',
    bubbleText: '?',
  },
  timeout: {
    titleAr: 'انتهى الوقت قبل استجابة الموقع',
    titleEn: 'The website took too long to respond',
    descAr: 'الاتصال بطيء جداً أو أن الخادم مشغول حالياً، فتوقف الببغاء منتظراً عودة الإشارة.',
    descEn: 'The connection timed out because the network or remote server was too slow to respond.',
    tipsAr: ['تحقق من سرعة الإنترنت لديك', 'انتظر ثوانٍ ثم أعد المحاولة'],
    tipsEn: ['Check your internet speed', 'Wait a moment and retry'],
    codeLabel: 'ERR_CONNECTION_TIMED_OUT',
    accent: '#f59e0b',
    bubbleText: '...',
  },
  ssl: {
    titleAr: 'اتصال هذا الموقع غير آمن',
    titleEn: 'This connection is not secure',
    descAr: 'رصد Astravex مشكلة في شهادة الأمان (HTTPS)، فقطع السلك فوراً لحماية بياناتك وكلمات مرورك.',
    descEn: 'Astravex detected a certificate (HTTPS) issue and unplugged the line to protect your data.',
    tipsAr: ['تأكد من ضبط التاريخ والوقت في جهازك', 'لا تُدخل بيانات حساسة على موقع مشكوك فيه'],
    tipsEn: ['Verify your device date and time are accurate', 'Avoid entering sensitive info on untrusted sites'],
    codeLabel: 'ERR_CERT_AUTHORITY_INVALID',
    accent: '#f59e0b',
    bubbleText: '!',
  },
  refused: {
    titleAr: 'الخادم رفض أو قطع الاتصال',
    titleEn: 'The server refused or reset the connection',
    descAr: 'حاول الببغاء توصيل السلك بالموقع، لكن الخادم أغلق الاتصال فجأة أو رفض الاستجابة.',
    descEn: 'The remote server abruptly closed or refused the connection before the page could load.',
    tipsAr: ['قد يكون الموقع قيد الصيانة المؤقتة', 'أعد المحاولة بعد قليل أو تحقق من جدار الحماية'],
    tipsEn: ['The site may be under maintenance', 'Retry shortly or check firewall/proxy settings'],
    codeLabel: 'ERR_CONNECTION_REFUSED',
    accent: '#fb7185',
    bubbleText: '×',
  },
  server: {
    titleAr: 'حدث خطأ داخلي في خادم الموقع',
    titleEn: 'The website server returned an error',
    descAr: 'المشكلة من طرف الموقع نفسه وليس من جهازك — حاول تحديث الصفحة لاحقاً.',
    descEn: 'Something went wrong on the website server itself, not your device.',
    tipsAr: ['الموقع يواجه عطل مؤقت من طرفه', 'جرّب تحديث الصفحة بعد دقيقة'],
    tipsEn: ['The site is experiencing a temporary server issue', 'Try refreshing in a minute'],
    codeLabel: 'ERR_HTTP_SERVER_ERROR',
    accent: '#a78bfa',
    bubbleText: '!',
  },
  generic: {
    titleAr: 'تعذّر فتح هذه الصفحة',
    titleEn: 'Unable to load this page',
    descAr: 'حدث خلل غير متوقع أثناء الاتصال بهذا الرابط. تحقّق من الشبكة ثم اضغط إعادة المحاولة.',
    descEn: 'An unexpected error interrupted loading this page. Check your network and try again.',
    tipsAr: ['تحقق من اتصال الإنترنت', 'اضغط إعادة المحاولة لتحميل الصفحة مجدداً'],
    tipsEn: ['Verify your internet connection', 'Press Retry to load the page again'],
    codeLabel: 'ERR_CONNECTION_FAILED',
    accent: '#38bdf8',
    bubbleText: '!',
  },
};

export function mapErrorCodeToKind(rawCode?: string | null): AstravexErrorKind {
  const c = String(rawCode || '').toLowerCase();
  if (!c || c.includes('offline') || c.includes('disconnect') || c.includes('no_internet')) return 'offline';
  if (c.includes('name_not_resolved') || c.includes('hostname') || c.includes('dns')) return 'dns';
  if (c.includes('timeout') || c.includes('timed_out')) return 'timeout';
  if (c.includes('cert') || c.includes('ssl') || c.includes('tls')) return 'ssl';
  if (c.includes('refused') || c.includes('reset') || c.includes('cannot_connect') || c.includes('aborted')) return 'refused';
  if (c.includes('http') || c.includes('500') || c.includes('502') || c.includes('503') || c.includes('server')) return 'server';
  return 'generic';
}

interface AstravexErrorScreenProps {
  kind?: AstravexErrorKind;
  errorCode?: string;
  failedUrl?: string;
  isDark: boolean;
  language: AppLanguage;
  checking?: boolean;
  checkingCache?: boolean;
  onRetry: () => void;
  onGoHome?: () => void;
  onNavigateInternal?: (url: string) => void;
  savedOfflineSites?: SavedOfflinePageItem[];
  onOpenSavedSite?: (url: string, title: string) => void;
  onDeleteSavedSite?: (url: string) => void;
  labels?: {
    retry?: string;
    videos?: string;
    games?: string;
    messages?: string;
  };
}

export const SurprisedParrotSvg: React.FC<{ kind: AstravexErrorKind; accent: string; bubbleText: string; isDark: boolean }> = ({
  kind,
  accent,
  bubbleText,
  isDark,
}) => {
  const cableStroke = isDark ? '#475569' : '#334155';
  const cableHighlight = isDark ? '#94a3b8' : '#64748b';
  const plugBody = isDark ? '#1e293b' : '#e2e8f0';
  const plugEdge = isDark ? '#64748b' : '#94a3b8';

  return (
    <div className="relative mx-auto w-[270px] max-w-full select-none">
      <style>{`
        @keyframes ax-parrot-bob {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-4px) rotate(-1.5deg); }
        }
        @keyframes ax-parrot-blink {
          0%, 92%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(0.12); }
        }
        @keyframes ax-parrot-wing {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-10deg); }
          75% { transform: rotate(6deg); }
        }
        @keyframes ax-cable-left {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(3.2deg); }
        }
        @keyframes ax-cable-right {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-3.2deg); }
        }
        @keyframes ax-spark-pop {
          0%, 100% { opacity: 0.2; transform: scale(0.75); }
          50% { opacity: 1; transform: scale(1.15); }
        }
        @keyframes ax-bubble-float {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-5px) scale(1.06); }
        }
        .ax-parrot-head-anim { animation: ax-parrot-bob 2.6s ease-in-out infinite; transform-origin: 135px 112px; }
        .ax-parrot-eye-anim { animation: ax-parrot-blink 4.2s ease-in-out infinite; transform-origin: center; transform-box: fill-box; }
        .ax-parrot-wing-anim { animation: ax-parrot-wing 1.9s ease-in-out infinite; transform-origin: 112px 92px; }
        .ax-cable-l-anim { animation: ax-cable-left 2.8s ease-in-out infinite; transform-origin: 18px 148px; }
        .ax-cable-r-anim { animation: ax-cable-right 2.8s ease-in-out infinite; transform-origin: 252px 148px; }
        .ax-spark-anim { animation: ax-spark-pop 1.1s ease-in-out infinite; transform-origin: center; transform-box: fill-box; }
        .ax-bubble-anim { animation: ax-bubble-float 2.2s ease-in-out infinite; transform-origin: 196px 40px; }
      `}</style>
      <svg
        viewBox="0 0 270 185"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Surprised cartoon parrot with disconnected internet cable"
      >
        {/* Soft ambient shadow */}
        <ellipse cx="135" cy="172" rx="88" ry="8" fill={isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.08)'} />

        {/* Left disconnected cable half (swaying) */}
        <g className="ax-cable-l-anim">
          <path
            d="M 10 148 C 40 148, 56 160, 82 154 C 95 151, 102 146, 110 145"
            fill="none"
            stroke={cableStroke}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M 10 148 C 40 148, 56 160, 82 154 C 95 151, 102 146, 110 145"
            fill="none"
            stroke={cableHighlight}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* Left snapped Ethernet plug */}
          <g transform="translate(104, 134) rotate(-8)">
            <rect x="0" y="2" width="18" height="20" rx="4" fill={plugBody} stroke={plugEdge} strokeWidth="2" />
            <rect x="17" y="6" width="5" height="12" rx="1.5" fill="#fbbf24" />
            {/* Frayed cut copper wires */}
            <path d="M 22 9 C 28 7, 29 5, 33 4" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 22 12 C 29 12, 31 13, 35 12" fill="none" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 22 15 C 27 17, 29 19, 32 21" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>

        {/* Right disconnected cable half (swaying) */}
        <g className="ax-cable-r-anim">
          <path
            d="M 260 148 C 230 148, 214 160, 188 154 C 175 151, 168 146, 160 145"
            fill="none"
            stroke={cableStroke}
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M 260 148 C 230 148, 214 160, 188 154 C 175 151, 168 146, 160 145"
            fill="none"
            stroke={cableHighlight}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* Right snapped Ethernet plug */}
          <g transform="translate(148, 134) rotate(8)">
            <rect x="0" y="2" width="18" height="20" rx="4" fill={plugBody} stroke={plugEdge} strokeWidth="2" />
            <rect x="-4" y="6" width="5" height="12" rx="1.5" fill="#fbbf24" />
            {/* Frayed cut copper wires */}
            <path d="M -4 9 C -10 7, -12 4, -15 4" fill="none" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M -4 12 C -10 12, -13 11, -16 13" fill="none" stroke="#f97316" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M -4 15 C -9 17, -11 20, -14 21" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        </g>

        {/* Gap sparks & red/accent break indicator between the cut cable ends */}
        <g className="ax-spark-anim">
          <path d="M 135 123 L 138 130 L 133 132 L 136 139" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="129" cy="147" r="2.2" fill="#fbbf24" />
          <circle cx="143" cy="145" r="2.1" fill={accent} />
          <path d="M 132 155 L 138 161 M 138 155 L 132 161" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
        </g>

        {/* Subtle optional prop per error kind */}
        {kind === 'ssl' && (
          <g transform="translate(54, 46)">
            <rect x="0" y="12" width="26" height="20" rx="5" fill="#f59e0b" />
            <path d="M 6 12 V 6 A 7 7 0 0 1 20 6 V 9" fill="none" stroke="#fbbf24" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="13" cy="22" r="2.5" fill="#1e293b" />
          </g>
        )}
        {kind === 'timeout' && (
          <g transform="translate(50, 44)">
            <circle cx="15" cy="15" r="14" fill={isDark ? '#1e293b' : '#fff7ed'} stroke="#f59e0b" strokeWidth="3" />
            <path d="M 15 8 V 15 L 20 18" fill="none" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {kind === 'server' && (
          <g transform="translate(48, 44)">
            <circle cx="12" cy="14" r="9" fill={isDark ? 'rgba(167,139,250,0.35)' : 'rgba(167,139,250,0.45)'} />
            <circle cx="22" cy="10" r="11" fill={isDark ? 'rgba(148,163,184,0.3)' : 'rgba(148,163,184,0.4)'} />
            <circle cx="31" cy="16" r="7" fill={isDark ? 'rgba(167,139,250,0.28)' : 'rgba(167,139,250,0.38)'} />
          </g>
        )}

        {/* Surprised Cartoon Parrot */}
        <g className="ax-parrot-head-anim">
          {/* Tail feathers behind body */}
          <path d="M 118 112 L 96 138 L 106 142 L 126 116 Z" fill="#0284c7" />
          <path d="M 124 114 L 108 144 L 118 144 L 132 118 Z" fill="#fb7185" />

          {/* Legs gripping the invisible perch above the cut cable */}
          <path d="M 125 117 L 122 128 M 119 128 H 127" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
          <path d="M 145 117 L 148 128 M 143 128 H 151" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />

          {/* Main plump turquoise parrot body */}
          <ellipse cx="135" cy="94" rx="28" ry="30" fill="#14b8a6" stroke="#0f766e" strokeWidth="2.5" />
          {/* Golden belly */}
          <ellipse cx="138" cy="101" rx="17" ry="20" fill="#fde68a" />

          {/* Flapping surprised left wing */}
          <g className="ax-parrot-wing-anim">
            <path d="M 113 84 C 92 78, 86 98, 102 108 C 110 112, 117 104, 116 92 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
            <path d="M 96 96 C 95 103, 102 107, 108 106" fill="none" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" />
          </g>

          {/* Right wing slightly raised in shock */}
          <path d="M 157 82 C 176 72, 184 90, 170 102 C 162 108, 156 102, 156 90 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
          <path d="M 172 90 C 172 96, 167 101, 162 101" fill="none" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" />

          {/* Parrot head */}
          <circle cx="135" cy="59" r="24" fill="#14b8a6" stroke="#0f766e" strokeWidth="2.5" />
          {/* Raised startled crest feathers */}
          <path d="M 129 36 C 122 18, 134 15, 135 34 Z" fill="#fb7185" stroke="#e11d48" strokeWidth="1.5" />
          <path d="M 136 35 C 138 14, 149 18, 143 37 Z" fill="#fbbf24" stroke="#d97706" strokeWidth="1.5" />
          <path d="M 123 39 C 112 27, 118 22, 128 36 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.5" />

          {/* White cartoon eye mask cheeks */}
          <ellipse cx="126" cy="56" rx="10" ry="11" fill="#ffffff" stroke="#0f766e" strokeWidth="1.5" />
          <ellipse cx="145" cy="56" rx="10" ry="11" fill="#ffffff" stroke="#0f766e" strokeWidth="1.5" />

          {/* Surprised wide blinking pupils */}
          <g className="ax-parrot-eye-anim">
            <circle cx="126" cy="57" r="3.8" fill="#0f172a" />
            <circle cx="124.8" cy="55.5" r="1.4" fill="#ffffff" />
          </g>
          <g className="ax-parrot-eye-anim">
            <circle cx="145" cy="57" r="3.8" fill="#0f172a" />
            <circle cx="143.8" cy="55.5" r="1.4" fill="#ffffff" />
          </g>

          {/* Raised shocked eyebrows */}
          <path d="M 117 44 Q 125 38 133 43" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M 138 43 Q 146 38 154 44" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />

          {/* Cute rosy blush cheeks */}
          <ellipse cx="116" cy="67" rx="4.5" ry="2.6" fill="#fb7185" opacity="0.55" />
          <ellipse cx="155" cy="67" rx="4.5" ry="2.6" fill="#fb7185" opacity="0.55" />

          {/* Open surprised "O!" cartoon beak */}
          <path d="M 129 63 Q 136 59 144 63 Q 142 74 135 76 Q 130 73 129 63 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2" strokeLinejoin="round" />
          {/* Open mouth dark interior */}
          <ellipse cx="136" cy="72" rx="4.5" ry="5" fill="#7f1d1d" />
          <path d="M 132.5 74 Q 136 72 139.5 74" fill="none" stroke="#fb7185" strokeWidth="2.2" strokeLinecap="round" />

          {/* Comic shock lines around parrot head */}
          <line x1="100" y1="36" x2="90" y2="30" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <line x1="98" y1="48" x2="86" y2="48" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* Floating comic alert bubble (! / ? / ...) */}
        <g className="ax-bubble-anim">
          <circle cx="198" cy="36" r="18" fill={accent} />
          <path d="M 183 45 L 173 53 L 188 50 Z" fill={accent} />
          <text
            x="198"
            y="43"
            textAnchor="middle"
            fontSize={bubbleText.length > 1 ? '16' : '22'}
            fontWeight="900"
            fill="#ffffff"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {bubbleText}
          </text>
        </g>
      </svg>
    </div>
  );
};

export const AstravexErrorScreen: React.FC<AstravexErrorScreenProps> = ({
  kind = 'offline',
  errorCode,
  failedUrl,
  isDark,
  language,
  checking = false,
  checkingCache = false,
  onRetry,
  onGoHome,
  onNavigateInternal,
  savedOfflineSites = [],
  onOpenSavedSite,
  onDeleteSavedSite,
  labels,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const meta = ERROR_COPY_MAP[kind] || ERROR_COPY_MAP.offline;
  const shownCode = errorCode || meta.codeLabel;
  const tips = isAr ? meta.tipsAr : meta.tipsEn;

  return (
    <div
      dir={dir}
      className={`flex-1 w-full h-full flex items-center justify-center p-5 overflow-y-auto ${
        isDark
          ? 'bg-gradient-to-b from-[#070b18] via-[#0c1326] to-[#080d1a]'
          : 'bg-gradient-to-b from-sky-50/70 via-white to-slate-50'
      }`}
    >
      <div
        className={`max-w-xl w-full rounded-3xl border p-6 sm:p-8 text-center space-y-5 ${
          isDark
            ? 'border-white/12 bg-[#10182d]/92 text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.45)]'
            : 'border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.08)]'
        }`}
      >
        {/* Cartoon surprised parrot + cut internet cable */}
        <SurprisedParrotSvg
          kind={kind}
          accent={meta.accent}
          bubbleText={meta.bubbleText}
          isDark={isDark}
        />

        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {isAr ? meta.titleAr : meta.titleEn}
          </h2>
          <p className={`text-xs sm:text-sm leading-relaxed max-w-md mx-auto ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {isAr ? meta.descAr : meta.descEn}
          </p>
        </div>

        {/* Technical error code + failed URL */}
        <div
          dir="ltr"
          className={`inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl font-mono text-[11px] max-w-full ${
            isDark ? 'bg-white/[0.06] text-slate-300 border border-white/10' : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          <span className="font-bold" style={{ color: meta.accent }}>
            {shownCode}
          </span>
          {failedUrl && (
            <span className="opacity-70 truncate max-w-[260px]">{failedUrl}</span>
          )}
        </div>

        {/* Helpful troubleshooting tips */}
        <ul
          className={`text-[11px] sm:text-xs rounded-2xl p-3.5 text-start space-y-1.5 max-w-md mx-auto border ${
            isDark ? 'bg-black/20 border-white/8 text-slate-300' : 'bg-slate-50 border-slate-200/80 text-slate-600'
          }`}
        >
          {tips.map((tip, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.accent }} />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        {/* Actions */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onRetry}
            disabled={checking || checkingCache}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {checking || checkingCache ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : kind === 'offline' ? (
              <Wifi className="w-3.5 h-3.5" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{labels?.retry || (isAr ? 'إعادة المحاولة' : 'Try Again')}</span>
          </button>

          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-white/10 hover:bg-white/15 text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isAr ? 'الرئيسية' : 'Home'}</span>
            </button>
          )}

          {onNavigateInternal && (
            <button
              type="button"
              onClick={() => onNavigateInternal('astravex://message')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{labels?.messages || (isAr ? 'الرسائل' : 'Messages')}</span>
            </button>
          )}
        </div>

        {/* Saved Offline Pages */}
        {savedOfflineSites.length > 0 && onOpenSavedSite && (
          <div
            className={`pt-4 border-t text-start space-y-2 ${
              isDark ? 'border-white/10' : 'border-slate-200'
            }`}
          >
            <div
              className={`text-xs font-bold flex items-center gap-1.5 ${
                isDark ? 'text-emerald-300' : 'text-emerald-700'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `الصفحات المحفوظة للعمل بدون إنترنت (${savedOfflineSites.length})`
                  : `Saved Offline Pages (${savedOfflineSites.length})`}
              </span>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1.5">
              {savedOfflineSites.map((site) => (
                <div
                  key={site.url}
                  className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                    isDark
                      ? 'bg-black/30 border-white/10 hover:border-emerald-400/45'
                      : 'bg-slate-50 border-slate-200 hover:border-emerald-500/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenSavedSite(site.url, site.title)}
                    className="text-start flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="text-xs font-bold truncate">{site.title}</div>
                    <div
                      className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                      dir="ltr"
                    >
                      {site.url}
                    </div>
                  </button>
                  {onDeleteSavedSite && (
                    <button
                      type="button"
                      onClick={() => onDeleteSavedSite(site.url)}
                      title={isAr ? 'حذف' : 'Delete'}
                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
