import React, { useEffect, useState, useCallback } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  ArrowLeft,
  ShieldCheck,
  Clock,
  Cpu,
} from 'lucide-react';
import { PORTAL_CHALLENGE_STORAGE_KEY } from './AstravexLoginView';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface ActiveChallenge {
  challengeId: string;
  email: string;
  mode: 'register' | 'login' | 'switch';
  displayName?: string;
  code: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
}

interface AstravexCodsViewProps {
  isDark: boolean;
  language?: AppLanguage;
  onReturnToLoginTab: () => void;
  showToast: (msg: string) => void;
}

export const AstravexCodsView: React.FC<AstravexCodsViewProps> = ({
  isDark,
  language = 'ar',
  onReturnToLoginTab,
  showToast,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [challenge, setChallenge] = useState<ActiveChallenge | null>(null);
  const [standaloneCode, setStandaloneCode] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [design, setDesign] = useState(() => ({
    headline: isAr
      ? 'Astravex.Cods · مولّد أكواد التحقق بالذكاء الاصطناعي'
      : 'Astravex.Cods · Verification Code Generator',
    subtitle: isAr
      ? 'كود أمان عشوائي فوري مرتبط ببوابة astravex.login.com — انسخه لإتمام دخولك'
      : 'Instant secure random verification code linked to astravex.login.com — copy it to sign in',
    badge: 'AI Code Engine · 256-Bit Random',
    accentHex: '#0ea5e9',
  }));

  const loadActiveChallenge = useCallback(async () => {
    let challengeId = '';
    try {
      const raw = localStorage.getItem(PORTAL_CHALLENGE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        challengeId = parsed?.challengeId || '';
      }
    } catch {}

    try {
      const res = await fetch(
        `/api/astravex-auth/cods-active${challengeId ? `?challengeId=${encodeURIComponent(challengeId)}` : ''}`
      );
      const data = await res.json();
      if (data?.activeChallenge) {
        setChallenge(data.activeChallenge);
      } else {
        setChallenge(null);
      }
    } catch {}
  }, []);

  useEffect(() => {
    void loadActiveChallenge();
    const timer = window.setInterval(() => {
      void loadActiveChallenge();
    }, 3000);

    fetch('/api/astravex-portal/design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ site: 'cods' }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.design) setDesign(d.design);
      })
      .catch(() => {});

    return () => window.clearInterval(timer);
  }, [loadActiveChallenge]);

  const activeCode = challenge?.code || standaloneCode;

  const handleCopyCode = () => {
    if (!activeCode) return;
    navigator.clipboard?.writeText(activeCode).catch(() => {});
    setCopied(true);
    showToast(
      isAr
        ? `تم نسخ الكود ${activeCode} — الصقه الآن في astravex.login.com`
        : `Copied code ${activeCode} — paste it into astravex.login.com`
    );
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerateCode = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/astravex-auth/cods-regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId: challenge?.challengeId }),
      });
      const data = await res.json();
      if (data?.code && challenge) {
        setChallenge({ ...challenge, code: data.code });
        showToast(isAr ? `تم توليد كود عشوائي جديد: ${data.code}` : `Generated new random code: ${data.code}`);
      } else if (data?.standaloneCode) {
        setStandaloneCode(data.standaloneCode);
        showToast(isAr ? `تم توليد كود عشوائي: ${data.standaloneCode}` : `Generated random code: ${data.standaloneCode}`);
      }
    } catch {
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      dir={dir}
      className={`astravex-app-shell min-h-full w-full overflow-y-auto px-4 py-8 sm:px-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-2xl mx-auto space-y-5">
        <div
          className="astravex-app-panel rounded-3xl p-6 space-y-4"
          style={{ borderTop: `4px solid ${design.accentHex}` }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                data-ax-keep-color="1"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold text-white"
                style={{ backgroundColor: design.accentHex }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{design.badge}</span>
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  isDark
                    ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                    : 'bg-sky-500/10 border-sky-300 text-sky-900'
                }`}
              >
                https://astravex.cods
              </span>
            </div>

            <button
              type="button"
              onClick={onReturnToLoginTab}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              <span>{isAr ? 'العودة لتبويب astravex.login.com' : 'Return to astravex.login.com Tab'}</span>
            </button>
          </div>

          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black">{design.headline}</h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {design.subtitle}
            </p>
          </div>

          {challenge ? (
            <div
              className={`astravex-app-card p-5 rounded-2xl space-y-4 ${
                isDark ? 'border-sky-400/35' : 'border-sky-300/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>
                    {isAr ? 'كود التحقق النشط للحساب: ' : 'Active verification code for: '}
                    <strong dir="ltr">{challenge.email}</strong>
                  </span>
                </div>
                <span
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                    isDark ? 'bg-white/10 text-amber-300' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>
                    {challenge.mode === 'register'
                      ? isAr
                        ? 'حساب جديد'
                        : 'New Account'
                      : isAr
                      ? 'تبديل / دخول'
                      : 'Switch / Login'}
                  </span>
                </span>
              </div>

              <div
                data-ax-keep-color="1"
                dir="ltr"
                className="py-5 px-4 rounded-2xl bg-slate-950 border-2 border-sky-400/60 text-center shadow-inner"
              >
                <div className="text-[11px] uppercase tracking-widest text-sky-400 font-bold mb-1">
                  ASTRAVEX VERIFICATION CODE
                </div>
                <div className="text-3xl sm:text-4xl font-mono font-black tracking-[0.22em] text-white select-all">
                  {challenge.code}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'نسخ الكود' : 'Copy Code')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCopyCode();
                    onReturnToLoginTab();
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isAr ? 'نسخ والعودة لإدخال الكود في Tab 1' : 'Copy & Return to Tab 1'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRegenerateCode}
                  className={`astravex-app-card flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                    isDark ? 'text-slate-200' : 'text-slate-900'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'توليد كود عشوائي جديد' : 'Generate New Code'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="astravex-app-card p-5 rounded-2xl space-y-4">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-sky-500" />
                <div>
                  <div className="text-sm font-extrabold">
                    {isAr
                      ? 'لا توجد جلسة تسجيل دخول مفتوحة حالياً — مولّد الأكواد العشوائية جاهز'
                      : 'No active sign-in session — Random Code Generator Ready'}
                  </div>
                  <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr
                      ? 'سجّل إيميلك في astravex.login.com وسيظهر كود التحقق المرتبط بحسابك هنا تلقائياً.'
                      : 'Enter your email on astravex.login.com and your linked verification code will appear here automatically.'}
                  </div>
                </div>
              </div>

              {standaloneCode && (
                <div
                  data-ax-keep-color="1"
                  dir="ltr"
                  className="py-3.5 px-4 rounded-xl bg-slate-950 border border-sky-400/50 text-center text-2xl font-mono font-black tracking-widest text-white select-all"
                >
                  {standaloneCode}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRegenerateCode}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAr ? 'توليد كود عشوائي AI' : 'Generate Random Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnToLoginTab}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
                  <span>{isAr ? 'الذهاب إلى astravex.login.com' : 'Go to astravex.login.com'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
