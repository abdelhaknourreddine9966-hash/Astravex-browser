import React, { useMemo } from 'react';
import {
  Newspaper,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Rocket,
  ShieldCheck,
  Puzzle,
  Cpu,
  ArrowLeft,
} from 'lucide-react';
import { AppLanguage } from '../types';

interface AstravexNewsViewProps {
  isDark: boolean;
  language?: AppLanguage;
  onNavigateHome: () => void;
}

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
export const ASTRAVEX_NEWS_LAST_SHOWN_KEY = 'astravex_news_last_shown_at';

export const AstravexNewsView: React.FC<AstravexNewsViewProps> = ({
  isDark,
  language = 'ar',
  onNavigateHome,
}) => {
  const isAr = language === 'ar';

  const scheduleInfo = useMemo(() => {
    let lastShown = Date.now();
    try {
      const raw = localStorage.getItem(ASTRAVEX_NEWS_LAST_SHOWN_KEY);
      const parsed = raw ? Number(raw) : NaN;
      if (Number.isFinite(parsed) && parsed > 0) {
        lastShown = parsed;
      }
    } catch {}
    const nextDue = lastShown + THREE_DAYS_MS;
    const msRemaining = Math.max(0, nextDue - Date.now());
    const daysLeft = Math.floor(msRemaining / (24 * 60 * 60 * 1000));
    const hoursLeft = Math.floor((msRemaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    return {
      nextDueFormatted: new Date(nextDue).toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
      countdownLabel: isAr
        ? `${daysLeft} يوم و ${hoursLeft} ساعة`
        : `${daysLeft}d ${hoursLeft}h`,
    };
  }, [isAr]);

  const updates = isAr
    ? [
        {
          tag: 'جديد',
          title: 'دعم متجر Mozilla Add-ons (AMO) وملفات .xpi',
          detail:
            'تم ربط Astravex مباشرة بواجهة Mozilla Add-ons v5 مع محلل حقيقي لحزم .xpi لقراءة manifest.json، الإصدار، الأيقونات، والصلاحيات تلقائياً.',
        },
        {
          tag: 'محرك العرض',
          title: 'استقلالية المواقع في بناء نفسها وضبط الشاشة',
          detail:
            'يحافظ المتصفح الآن على وسم viewport الأصلي للمواقع وأبعاد الشاشة الحقيقية (native) دون حقن CSS إجباري أو حظر السكربتات.',
        },
        {
          tag: 'الأداء',
          title: 'ضغط Brotli/Gzip وتخزين ETag + Preconnect',
          detail:
            'تفعيل ضغط الاستجابات وتخزين الأصول المؤقت (304) مع اتصال استباقي وتهيئة الروابط عند تمرير المؤشر لتقليل زمن الفتح.',
        },
        {
          tag: 'سطح المكتب',
          title: 'حزمة التطبيق المستقل Electron + Tauri (.exe)',
          detail:
            'ترقية حزمة التصدير بدعم HTTP/3 QUIC، وتسريع GPU، وجلسات persist:vortex_session، وتسجيل Astravex كمتصفح افتراضي في ويندوز.',
        },
      ]
    : [
        {
          tag: 'New',
          title: 'Mozilla Add-ons (AMO) & .xpi Package Support',
          detail:
            'Integrated Mozilla Add-ons API v5 search alongside a ZIP/manifest.json parser for local and remote .xpi WebExtensions.',
        },
        {
          tag: 'Rendering',
          title: 'Self-Sizing Native Site Autonomy',
          detail:
            'Websites preserve their own viewport meta tags, real screen metrics, native scripts, and modal handling without forced CSS overrides.',
        },
        {
          tag: 'Speed',
          title: 'Brotli/Gzip Compression, ETag & Hover Preconnect',
          detail:
            'Added automatic response compression, 304 asset cache hits, and quiet origin preconnect/prewarm on hover.',
        },
        {
          tag: 'Desktop',
          title: 'Standalone Electron & Tauri (.exe) Export',
          detail:
            'Updated desktop packaging with HTTP/3 QUIC, zero-copy GPU flags, persistent session partition, and Windows default browser registration.',
        },
      ];

  const strengths = isAr
    ? [
        'تخصيص محرك التصفح الكامل (وضع Auto Native للتعرف التلقائي أو Firefox 146، لغة الطلب، ووضع سطح المكتب).',
        'تشغيل الفيديوهات والملفات أوفلاين وحفظ صفحات الويب محلياً في IndexedDB للعمل بدون إنترنت.',
        'مكتبة إضافات مزدوجة: متجر Mozilla (AMO) + ملفات .xpi + Chrome Store.',
        'سوق ثيمات ضخم (1080+ ثيم) مع صلاحيات الخلفية المتحركة والشفافية وتخصيص الألوان.',
        'استوديو برمجة C++ وبايثون والويب، وألعاب 3D ومراسلة محلية تعمل بدون إنترنت.',
      ]
    : [
        'Configurable Auto Native engine profile (or optional Firefox 146.0 override) with direct-first user network loading.',
        'Offline Video Library and IndexedDB webpage snapshots for offline reading.',
        'Dual extension ecosystem supporting Mozilla Add-ons (AMO), .xpi uploads, and Chrome Web Store.',
        '1080+ themes catalog with full wallpaper, transparency, and color customization.',
        'Built-in offline Code Studio, 3D games, and local messaging tools.',
      ];

  const flaws = isAr
    ? [
        {
          title: 'قيود التضمين داخل المتصفح (Iframe Limits)',
          detail:
            'بعض المواقع الكبيرة (مثل تسجيلات دخول Google/OAuth أو مواقع تمنع X-Frame-Options) لا تسمح بتمرير الكوكيز بالكامل داخل متصفح ويب مضيف؛ الحل الكامل هو تشغيل نسخة Electron/Tauri المستقلة.',
        },
        {
          title: 'عزل العمليات (Multi-Process) في نسخة الويب',
          detail:
            'داخل المتصفح العادي تتشارك التبويبات نفس مساحة التنفيذ، بينما يتحقق العزل الحقيقي لكل تبويب عبر BrowserView في حزمة سطح المكتب المستقلة.',
        },
        {
          title: 'نطاق تشغيل إضافات .xpi داخل الويب',
          detail:
            'يتم فحص ملفات .xpi وحفظ بياناتها وصلاحياتها، لكن واجهات فايرفوكس منخفضة المستوى مثل webRequestBlocking لا تعمل بكامل صلاحياتها إلا داخل بيئة سطح مكتب مستقلة.',
        },
        {
          title: 'فروق الأداء عند التحويل لجسر العرض',
          detail:
            'المواقع التي تحظر التضمين المباشر وتنتقل لجسر العرض (/api/web-render) قد تستغرق وقتاً إضافياً مقارنة بالاتصال المباشر في التطبيق المستقل.',
        },
      ]
    : [
        {
          title: 'Host-Browser Iframe Restrictions',
          detail:
            'Strict X-Frame-Options, CSP frame-ancestors, and third-party cookie rules on major sites limit persistent logins inside an embedded web preview; exporting the standalone Electron/Tauri app bypasses these limits.',
        },
        {
          title: 'Renderer Process Isolation in Web Mode',
          detail:
            'In browser-preview mode, tabs share the host renderer; true OS-level per-tab isolation happens inside the standalone Electron BrowserView build.',
        },
        {
          title: 'WebExtension Background API Scope',
          detail:
            '.xpi manifests, icons, and permissions install cleanly, while deep Firefox background APIs such as webRequestBlocking require a native desktop runtime.',
        },
        {
          title: 'Render Bridge Fallback Overhead',
          detail:
            'Sites that disallow direct iframe loading fall back to the render proxy, adding an extra hop compared to native top-level loading.',
        },
      ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-6">
        <div className={`flex items-center justify-between flex-wrap gap-4 pb-5 border-b ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Newspaper className="w-4 h-4" />
              <span dir="ltr">astravex://news</span>
              <span>·</span>
              <span>{isAr ? 'نشرة التحديثات التلقائية (كل 3 أيام)' : '3-Day Update Digest'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAr ? 'تحديثات متصفح Astravex — الميزات والعيوب' : 'Astravex Updates, Features & Known Limitations'}
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? 'هذه الصفحة مخفية ولا تُفتح إلا بكتابة رابط astravex://news مباشرة، أو تظهر لك تلقائياً مرة كل 3 أيام.'
                : 'This hidden internal page is accessible only by entering astravex://news directly or automatically once every 3 days.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onNavigateHome}
            className={`astravex-app-card flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              isDark ? 'text-slate-200' : 'text-slate-800'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
          </button>
        </div>

        {/* 3-Day Schedule Banner */}
        <div
          className={`astravex-app-panel p-4 rounded-2xl flex items-center justify-between flex-wrap gap-3 ${
            isDark ? 'border-sky-500/30 text-sky-100' : 'border-sky-300/70 text-sky-950'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>
              {isAr
                ? `الظهور التلقائي القادم بعد: ${scheduleInfo.countdownLabel} (${scheduleInfo.nextDueFormatted})`
                : `Next automatic 3-day appearance in: ${scheduleInfo.countdownLabel} (${scheduleInfo.nextDueFormatted})`}
            </span>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold">
            Auto Native Engine · Astravex Release Bulletin
          </span>
        </div>

        {/* Section 1: Recent Browser Updates */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-600 dark:text-indigo-400">
            <Rocket className="w-4 h-4" />
            <h2>{isAr ? 'آخر تحديثات المتصفح' : 'Latest Browser Updates'}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {updates.map((u, idx) => (
              <div
                key={idx}
                className="astravex-app-card p-4 rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">{u.title}</h3>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
                    {u.tag}
                  </span>
                </div>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {u.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2 & 3: Features vs Flaws side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Features */}
          <section
            className={`astravex-app-panel p-5 rounded-2xl space-y-4 ${
              isDark ? 'border-emerald-500/25' : 'border-emerald-300/70'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <h2>{isAr ? 'الميزات المتوفرة حالياً' : 'Current Strengths & Features'}</h2>
            </div>
            <ul className="space-y-2.5">
              {strengths.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className={isDark ? 'text-slate-200' : 'text-slate-800'}>{item}</span>
                </li>
              ))}
            </ul>
            <div className={`pt-2 border-t flex items-center gap-4 text-[11px] flex-wrap ${isDark ? 'border-white/10 text-slate-400' : 'border-slate-300/60 text-slate-600'}`}>
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-sky-500" />
                Auto Native Engine
              </span>
              <span className="flex items-center gap-1">
                <Puzzle className="w-3.5 h-3.5 text-orange-500" />
                AMO &amp; .xpi
              </span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Offline Cache
              </span>
            </div>
          </section>

          {/* Honest Flaws / Limitations */}
          <section
            className={`astravex-app-panel p-5 rounded-2xl space-y-4 ${
              isDark ? 'border-amber-500/30' : 'border-amber-300/80'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <h2>{isAr ? 'العيوب والقيود الحالية بصراحة' : 'Honest Known Flaws & Limitations'}</h2>
            </div>
            <div className="space-y-3">
              {flaws.map((f, i) => (
                <div
                  key={i}
                  className="astravex-app-card p-3 rounded-xl space-y-1"
                >
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300">{f.title}</div>
                  <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {f.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
