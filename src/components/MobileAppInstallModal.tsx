import React, { useState } from 'react';
import { Check, ChevronDown, Copy, ExternalLink, Smartphone, Terminal, X } from 'lucide-react';
import { AppLanguage } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MobileAppInstallModalProps {
  open: boolean;
  onClose: () => void;
  language: AppLanguage;
  isDark: boolean;
}

export const MobileAppInstallModal: React.FC<MobileAppInstallModalProps> = ({
  open,
  onClose,
  language,
  isDark,
}) => {
  const isAr = language === 'ar';
  const [copiedKey, setCopiedKey] = useState<'curl' | 'link' | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const { isInstallable, isIOS, isInstalled, install } = usePWAInstall();

  if (!open) return null;

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app';
  const appUrl = `${origin}/?standalone=1`;
  const curlCommand = `curl -fsSL ${origin}/api/mobile-run | bash`;

  const handleCopy = async (text: string, key: 'curl' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[320] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border shadow-2xl p-4 sm:p-5 space-y-4 ${
          isDark
            ? 'bg-slate-900 border-white/15 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-tight">
                {isAr ? 'تثبيت Astravex كتطبيق على الجوال' : 'Install Astravex on Phone'}
              </h3>
              <p className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {isAr
                  ? 'بدون ملفات نصية أو ZIP — يعمل كأيقونة تطبيق بملء الشاشة'
                  : 'No ZIP or script files — runs fullscreen as a home-screen app'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Install / Launch Action */}
        <div className="space-y-2">
          {isInstallable && !isInstalled ? (
            <button
              type="button"
              onClick={async () => {
                await install();
                onClose();
              }}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'تثبيت التطبيق على الشاشة الرئيسية الآن' : 'Install App to Home Screen'}</span>
            </button>
          ) : (
            <a
              href="/?standalone=1"
              onClick={onClose}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>
                {isInstalled
                  ? isAr
                    ? 'التطبيق مثبّت — فتح بملء الشاشة'
                    : 'Already Installed — Open Fullscreen'
                  : isAr
                  ? 'فتح المتصفح بوضع التطبيق (ملء الشاشة)'
                  : 'Open in Fullscreen App Mode'}
              </span>
            </a>
          )}

          <button
            type="button"
            onClick={() => handleCopy(appUrl, 'link')}
            className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
              isDark
                ? 'border-white/15 text-slate-200 hover:bg-white/10'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {copiedKey === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedKey === 'link'
                ? isAr
                  ? 'تم نسخ رابط التطبيق ✓'
                  : 'App link copied ✓'
                : isAr
                ? 'نسخ رابط التطبيق لفتحه في Chrome / Safari'
                : 'Copy link to open in Chrome / Safari'}
            </span>
          </button>
        </div>

        {/* Clear 2-Step Home Screen Install Instructions */}
        <div
          className={`rounded-xl border p-3.5 space-y-2 ${
            isDark ? 'bg-slate-950/60 border-white/10' : 'bg-emerald-50/70 border-emerald-200/80'
          }`}
        >
          <div className={`text-xs font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
            {isIOS
              ? isAr
                ? 'طريقة التثبيت على آيفون (Safari):'
                : 'How to install on iPhone (Safari):'
              : isAr
              ? 'طريقة التثبيت على أندرويد (Chrome):'
              : 'How to install on Android (Chrome):'}
          </div>
          {isIOS ? (
            <ol className={`text-xs space-y-1.5 list-decimal list-inside leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              <li>{isAr ? 'افتح الرابط في متصفح Safari.' : 'Open this link in Safari.'}</li>
              <li>{isAr ? 'اضغط زر المشاركة بالأسفل.' : 'Tap the Share button at the bottom.'}</li>
              <li>{isAr ? 'اختر "إضافة إلى الشاشة الرئيسية".' : 'Tap "Add to Home Screen".'}</li>
            </ol>
          ) : (
            <ol className={`text-xs space-y-1.5 list-decimal list-inside leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              <li>{isAr ? 'افتح الرابط في متصفح Chrome.' : 'Open this link in Chrome.'}</li>
              <li>{isAr ? 'اضغط القائمة (⋮) في أعلى الشاشة.' : 'Tap the menu (⋮) in the top corner.'}</li>
              <li>{isAr ? 'اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".' : 'Tap "Install app" or "Add to Home screen".'}</li>
            </ol>
          )}
          <p className={`text-[11px] pt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {isAr
              ? 'ملاحظة: الجوال لا يشغّل ملفات الأوامر (.sh / .bat) بالضغط عليها بل يعرضها ككتابة نصية. التثبيت من Chrome أو Safari بالأعلى يعطيك أيقونة تطبيق حقيقية.'
              : 'Note: Phones open .sh / .bat script files as plain text instead of installing them. Use Chrome / Safari above to install the real app icon.'}
          </p>
        </div>

        {/* Collapsible Advanced Developer CLI (Termux only) */}
        <div className={`rounded-xl border ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className={`w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold cursor-pointer ${
              isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              {isAr ? 'خيارات متقدمة (لمستخدمي Termux فقط)' : 'Advanced (Termux CLI users only)'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>
          {showAdvanced && (
            <div className={`px-3 pb-3 pt-1 space-y-2 border-t ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr ? 'أمر التشغيل داخل Termux:' : 'Run inside Termux:'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(curlCommand, 'curl')}
                  className="px-2 py-0.5 rounded-md bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'curl' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'curl' ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
              <code
                dir="ltr"
                className={`block text-[10px] font-mono break-all select-all p-2 rounded-lg ${
                  isDark ? 'bg-black/50 text-emerald-300' : 'bg-slate-50 border border-slate-200 text-emerald-800'
                }`}
              >
                {curlCommand}
              </code>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
