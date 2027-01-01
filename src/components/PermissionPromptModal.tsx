import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Monitor,
  Mic,
  Camera,
  FolderOpen,
  MapPin,
  Bell,
  Download,
  Trash2,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { AppLanguage, PermissionKind } from '../types';
import { getLanguageDir } from '../lib/i18n';

export interface ActivePermissionPrompt {
  id: string;
  kind: PermissionKind;
  sourceUrl?: string;
  targetUrl?: string;
  filename?: string;
  title?: string;
  detail?: string;
  resolve: (decision: 'allow' | 'alwaysAllow' | 'deny') => void;
}

interface PermissionPromptModalProps {
  prompt: ActivePermissionPrompt | null;
  isDark: boolean;
  language: AppLanguage;
}

const RISKY_DOWNLOAD_EXT_RE = /\.(exe|msi|bat|cmd|scr|ps1|vbs|js|jse|jar|apk|dll|com|pif|reg)(?:\?|#|$)/i;

export function getPermissionMeta(kind: PermissionKind, lang: AppLanguage) {
  const isAr = lang === 'ar';
  switch (kind) {
    case 'screen_share':
      return {
        icon: Monitor,
        colorClass: 'text-emerald-400',
        bgClass: 'bg-emerald-500/15 border-emerald-400/35',
        borderAccent: 'border-emerald-400/45',
        btnBg: 'bg-emerald-600 hover:bg-emerald-500',
        title: isAr ? 'طلب مشاركة الشاشة' : 'Screen Sharing Request',
        desc: isAr
          ? 'يريد هذا الموقع التقاط ومشاركة صورة من شاشتك أو نافذتك الحالية.'
          : 'This site wants to capture and share your screen or window.',
        allowLabel: isAr ? 'السماح بمشاركة الشاشة' : 'Share Screen',
        allowAlwaysSupported: true,
      };
    case 'microphone':
      return {
        icon: Mic,
        colorClass: 'text-sky-400',
        bgClass: 'bg-sky-500/15 border-sky-400/35',
        borderAccent: 'border-sky-400/45',
        btnBg: 'bg-sky-600 hover:bg-sky-500',
        title: isAr ? 'طلب الوصول للميكروفون' : 'Microphone Access Request',
        desc: isAr
          ? 'يريد هذا الموقع استخدام الميكروفون لتسجيل الصوت أو المكالمات.'
          : 'This site wants to use your microphone for audio input.',
        allowLabel: isAr ? 'تشغيل الميكروفون' : 'Allow Microphone',
        allowAlwaysSupported: true,
      };
    case 'camera':
      return {
        icon: Camera,
        colorClass: 'text-indigo-400',
        bgClass: 'bg-indigo-500/15 border-indigo-400/35',
        borderAccent: 'border-indigo-400/45',
        btnBg: 'bg-indigo-600 hover:bg-indigo-500',
        title: isAr ? 'طلب الوصول للكاميرا' : 'Camera Access Request',
        desc: isAr
          ? 'يريد هذا الموقع استخدام الكاميرا الخاصة بجهازك.'
          : 'This site wants to access your device camera.',
        allowLabel: isAr ? 'السماح بالكاميرا' : 'Allow Camera',
        allowAlwaysSupported: true,
      };
    case 'file_picker':
      return {
        icon: FolderOpen,
        colorClass: 'text-amber-400',
        bgClass: 'bg-amber-500/15 border-amber-400/35',
        borderAccent: 'border-amber-400/45',
        btnBg: 'bg-amber-600 hover:bg-amber-500',
        title: isAr ? 'طلب اختيار ملف من جهازك' : 'File Picker Request',
        desc: isAr
          ? 'تطلب الصفحة فتح نافذة اختيار ملف لرفع ملفات من جهازك.'
          : 'This page requested to open your local file selector.',
        allowLabel: isAr ? 'فتح اختيار الملفات' : 'Open File Picker',
        allowAlwaysSupported: true,
      };
    case 'geolocation':
      return {
        icon: MapPin,
        colorClass: 'text-rose-400',
        bgClass: 'bg-rose-500/15 border-rose-400/35',
        borderAccent: 'border-rose-400/45',
        btnBg: 'bg-rose-600 hover:bg-rose-500',
        title: isAr ? 'طلب معرفة الموقع الجغرافي' : 'Location Access Request',
        desc: isAr
          ? 'يريد هذا الموقع معرفة موقعك الجغرافي التقريبي أو الدقيق.'
          : 'This site wants to know your current physical location.',
        allowLabel: isAr ? 'السماح بالموقع' : 'Allow Location',
        allowAlwaysSupported: true,
      };
    case 'notifications':
      return {
        icon: Bell,
        colorClass: 'text-cyan-400',
        bgClass: 'bg-cyan-500/15 border-cyan-400/35',
        borderAccent: 'border-cyan-400/45',
        btnBg: 'bg-cyan-600 hover:bg-cyan-500',
        title: isAr ? 'طلب إرسال الإشعارات' : 'Notifications Request',
        desc: isAr
          ? 'يريد هذا الموقع عرض تنبيهات وإشعارات مباشرة على جهازك.'
          : 'This site wants to display desktop notifications.',
        allowLabel: isAr ? 'السماح بالإشعارات' : 'Allow Notifications',
        allowAlwaysSupported: true,
      };
    case 'download_confirm':
      return {
        icon: Download,
        colorClass: 'text-teal-400',
        bgClass: 'bg-teal-500/15 border-teal-400/35',
        borderAccent: 'border-teal-400/45',
        btnBg: 'bg-teal-600 hover:bg-teal-500',
        title: isAr ? 'تأكيد التنزيل وفحص الأمان' : 'Download & Safety Check',
        desc: isAr
          ? 'تم فحص رابط التنزيل ونوع الملف قبل بدء التحميل على جهازك.'
          : 'The file type and download link were inspected before saving to disk.',
        allowLabel: isAr ? 'بدء التنزيل' : 'Start Download',
        allowAlwaysSupported: true,
      };
    case 'delete_confirm':
      return {
        icon: Trash2,
        colorClass: 'text-rose-500',
        bgClass: 'bg-rose-500/15 border-rose-400/35',
        borderAccent: 'border-rose-400/45',
        btnBg: 'bg-rose-600 hover:bg-rose-500',
        title: isAr ? 'تأكيد الحذف النهائي' : 'Confirm Deletion',
        desc: isAr
          ? 'هل أنت متأكد من حذف هذه البيانات؟ لا يمكن التراجع عن هذه العملية بعد تنفيذها.'
          : 'Are you sure you want to delete this item? This action cannot be undone.',
        allowLabel: isAr ? 'تأكيد الحذف' : 'Delete Permanently',
        allowAlwaysSupported: false,
      };
    case 'external_link':
      return {
        icon: ExternalLink,
        colorClass: 'text-violet-400',
        bgClass: 'bg-violet-500/15 border-violet-400/35',
        borderAccent: 'border-violet-400/45',
        btnBg: 'bg-violet-600 hover:bg-violet-500',
        title: isAr ? 'تأكيد الانتقال لرابط خارجي' : 'External Link Confirmation',
        desc: isAr
          ? 'أنت على وشك الانتقال إلى نطاق خارجي أو فتح رابط جديد.'
          : 'You are about to navigate to an external domain or link.',
        allowLabel: isAr ? 'فتح الرابط' : 'Open Link',
        allowAlwaysSupported: true,
      };
  }
}

export const PermissionPromptModal: React.FC<PermissionPromptModalProps> = ({
  prompt,
  isDark,
  language,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  const meta = prompt ? getPermissionMeta(prompt.kind, language) : null;
  const Icon = meta?.icon || ShieldCheck;

  const isRiskyFile = Boolean(
    prompt?.kind === 'download_confirm' &&
      (RISKY_DOWNLOAD_EXT_RE.test(prompt.filename || '') ||
        RISKY_DOWNLOAD_EXT_RE.test(prompt.targetUrl || ''))
  );

  return (
    <AnimatePresence>
      {prompt && meta && (
        <motion.div
          key={prompt.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          role="dialog"
          aria-modal="true"
          dir={dir}
          className="fixed inset-0 z-[250] bg-black/75 flex items-start justify-center pt-12 px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`vortex-glass-popover max-w-md w-full rounded-2xl border p-5 space-y-4 ${
              meta.borderAccent
            } ${isDark ? 'text-slate-100' : 'text-slate-900'}`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.bgClass}`}
              >
                <Icon className={`w-5 h-5 ${meta.colorClass}`} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-extrabold">{prompt.title || meta.title}</h3>
                {(prompt.sourceUrl || prompt.targetUrl) && (
                  <p
                    className={`text-[11px] font-mono truncate mt-0.5 ${
                      isDark ? 'text-sky-300' : 'text-sky-700'
                    }`}
                    dir="ltr"
                  >
                    {prompt.targetUrl || prompt.sourceUrl}
                  </p>
                )}
              </div>
            </div>

            <p className={`text-xs leading-6 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {prompt.detail || meta.desc}
            </p>

            {prompt.kind === 'download_confirm' && (
              <div
                className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                  isRiskyFile
                    ? isDark
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                    : isDark
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                }`}
              >
                {isRiskyFile ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="font-bold truncate">
                    {prompt.filename || (isAr ? 'ملف للتنزيل' : 'Download file')}
                  </div>
                  <div className="text-[11px] opacity-90">
                    {isRiskyFile
                      ? isAr
                        ? 'تحذير أمني: هذا الملف تنفيذي أو سكربت — تأكد من موثوقية الموقع قبل فتحه.'
                        : 'Security warning: Executable or script file detected — verify source before running.'
                      : isAr
                      ? 'فحص الملف قبل التحميل: الامتداد آمن نسبياً ✓'
                      : 'Pre-download check: Safe file extension ✓'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 flex-wrap pt-1">
              <button
                type="button"
                onClick={() => prompt.resolve('deny')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  isDark
                    ? 'bg-white/10 hover:bg-white/20 text-slate-200'
                    : 'bg-slate-200/80 hover:bg-slate-300 text-slate-800'
                }`}
              >
                {isAr ? 'رفض' : 'Deny'}
              </button>

              {meta.allowAlwaysSupported && (
                <button
                  type="button"
                  onClick={() => prompt.resolve('alwaysAllow')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border cursor-pointer ${
                    isDark
                      ? 'border-white/15 bg-white/5 hover:bg-white/15 text-slate-100'
                      : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  {isAr ? 'السماح دائماً' : 'Always Allow'}
                </button>
              )}

              <button
                type="button"
                onClick={() => prompt.resolve('allow')}
                className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${meta.btnBg}`}
              >
                {meta.allowLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
