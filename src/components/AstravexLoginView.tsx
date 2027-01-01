import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Mail,
  KeyRound,
  ArrowRight,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Home,
  Palette,
  Flame,
  LogOut,
} from 'lucide-react';
import { AppLanguage, HardwareDiagnosticInfo, VortexAccountProfile } from '../types';
import { getLanguageDir } from '../lib/i18n';

export const PORTAL_CHALLENGE_STORAGE_KEY = 'astravex_portal_challenge_v1';

interface KnownPortalAccount {
  accountId: string;
  email: string;
  displayName: string;
  lastAutosaveAt?: string;
}

interface PendingChallenge {
  challengeId: string;
  email: string;
  mode: 'register' | 'login' | 'switch';
  displayName?: string;
}

interface AstravexLoginViewProps {
  isDark: boolean;
  language?: AppLanguage;
  user: User | null;
  vaultProfile: VortexAccountProfile | null;
  hardwareInfo: HardwareDiagnosticInfo | null;
  autosavePayload: Record<string, any>;
  onFirebaseGoogleLogin: () => Promise<User | null>;
  onOpenCodsInNewTab: (challengeId?: string) => void;
  onPortalLoginSuccess: (payload: {
    token: string;
    profile: VortexAccountProfile;
    autosave?: any;
  }) => Promise<void>;
  onLogoutAll: () => void;
  onNavigateHome: () => void;
  showToast: (msg: string) => void;
}

export const AstravexLoginView: React.FC<AstravexLoginViewProps> = ({
  isDark,
  language = 'ar',
  user,
  vaultProfile,
  hardwareInfo,
  autosavePayload,
  onFirebaseGoogleLogin,
  onOpenCodsInNewTab,
  onPortalLoginSuccess,
  onLogoutAll,
  onNavigateHome,
  showToast,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [accountMode, setAccountMode] = useState<'register' | 'switch'>('register');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [knownAccounts, setKnownAccounts] = useState<KnownPortalAccount[]>([]);
  const [pending, setPending] = useState<PendingChallenge | null>(() => {
    try {
      const raw = localStorage.getItem(PORTAL_CHALLENGE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PendingChallenge) : null;
    } catch {
      return null;
    }
  });
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [firebaseBusy, setFirebaseBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [successProfile, setSuccessProfile] = useState<VortexAccountProfile | null>(null);
  const [designPrompt, setDesignPrompt] = useState('');
  const [designBusy, setDesignBusy] = useState(false);
  const [portalDesign, setPortalDesign] = useState(() => ({
    headline: isAr
      ? 'Astravex.Login.com · بوابة الهوية السحابية عبر Firebase'
      : 'Astravex.Login.com · Cloud Identity Portal',
    subtitle: isAr
      ? 'أنشئ حساباً جديداً أو ادخل لحساب آخر — ثم استخرج كود التحقق الضروري من astravex.cods'
      : 'Create a new account or sign in to another profile — then verify using your code from astravex.cods',
    badge: 'Firebase + AI Designed Portal',
    accentHex: '#6366f1',
  }));

  useEffect(() => {
    fetch('/api/astravex-auth/accounts')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.accounts)) {
          setKnownAccounts(d.accounts);
          if (d.accounts.length > 0 && !pending) {
            setAccountMode('switch');
          }
        }
      })
      .catch(() => {});

    fetch('/api/astravex-portal/design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ site: 'login' }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.design) setPortalDesign(d.design);
      })
      .catch(() => {});
  }, [pending]);

  const handleRedesignWithAi = async () => {
    setDesignBusy(true);
    try {
      const r = await fetch('/api/astravex-portal/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site: 'login', prompt: designPrompt }),
      });
      const d = await r.json();
      if (d?.design) {
        setPortalDesign(d.design);
        showToast(isAr ? 'تم تحديث تصميم astravex.login.com بالذكاء الاصطناعي ✨' : 'Updated astravex.login.com portal style with AI ✨');
      }
    } catch {
    } finally {
      setDesignBusy(false);
    }
  };

  const handleFirebaseConnect = async () => {
    setFirebaseBusy(true);
    setErrorMsg(null);
    try {
      const logged = await onFirebaseGoogleLogin();
      if (logged?.email) {
        setEmail(logged.email);
        if (logged.displayName) setDisplayName(logged.displayName);
      }
    } finally {
      setFirebaseBusy(false);
    }
  };

  const handleStartChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg(isAr ? 'يرجى كتابة البريد الإلكتروني أولاً.' : 'Please enter your email address first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessProfile(null);
    try {
      const res = await fetch('/api/astravex-auth/start-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          mode: accountMode === 'register' ? 'register' : 'switch',
          displayName: displayName.trim() || undefined,
          firebaseUid: user?.uid,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.shouldSwitchToLogin) setAccountMode('switch');
        if (data?.shouldSwitchToRegister) setAccountMode('register');
        setErrorMsg(data?.error || (isAr ? 'تعذر بدء عملية تسجيل الدخول' : 'Unable to start sign-in flow'));
        return;
      }
      const nextChallenge: PendingChallenge = {
        challengeId: data.challengeId,
        email: data.email,
        mode: data.mode,
        displayName: displayName.trim() || undefined,
      };
      setPending(nextChallenge);
      setCodeInput('');
      setAttempts(0);
      try {
        localStorage.setItem(PORTAL_CHALLENGE_STORAGE_KEY, JSON.stringify(nextChallenge));
      } catch {}
      showToast(
        isAr
          ? 'تم فتح astravex.cods في تبويب ثانٍ — انسخ الكود وأدخله هنا ✓'
          : 'Opened astravex.cods in a second tab — copy and paste the code here ✓'
      );
      onOpenCodsInNewTab(data.challengeId);
    } catch {
      setErrorMsg(isAr ? 'تعذر الاتصال بخادم التحقق.' : 'Unable to reach the verification server.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyMandatoryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    if (!codeInput.trim()) {
      setAttempts((a) => a + 1);
      setErrorMsg(
        isAr
          ? '❌ الكود ضروري لإتمام تسجيل الدخول! افتح تبويب astravex.cods وأدخل الكود.'
          : '❌ Verification code is required! Open the astravex.cods tab and enter the code.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/astravex-auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: pending.challengeId,
          email: pending.email,
          code: codeInput.trim(),
          hardware: hardwareInfo,
          autosaveState: autosavePayload,
          firebaseUid: user?.uid,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setAttempts(Number(data?.attempts || attempts + 1));
        setErrorMsg(
          data?.error ||
            (isAr
              ? '❌ الكود غير صحيح! يرجى التكرار وإدخال الكود المطابق من موقع astravex.cods.'
              : '❌ Invalid code! Please try again with the matching code from astravex.cods.')
        );
        return;
      }

      try {
        localStorage.removeItem(PORTAL_CHALLENGE_STORAGE_KEY);
      } catch {}
      setPending(null);
      setCodeInput('');
      setSuccessProfile(data.profile);
      await onPortalLoginSuccess({
        token: data.token,
        profile: data.profile,
        autosave: data.autosave,
      });
    } catch {
      setErrorMsg(isAr ? 'تعذر التحقق من الكود الآن. حاول التكرار.' : 'Could not verify the code right now. Please try again.');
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
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Portal Header */}
        <div
          className="astravex-app-panel rounded-3xl p-6 shadow-xl relative overflow-hidden"
          style={{ borderTop: `4px solid ${portalDesign.accentHex}` }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  data-ax-keep-color="1"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold text-white"
                  style={{ backgroundColor: portalDesign.accentHex }}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{portalDesign.badge}</span>
                </span>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-amber-500/15 border-amber-400/35 text-amber-900 dark:text-amber-200">
                  https://astravex.login.com
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black leading-snug">{portalDesign.headline}</h1>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                {portalDesign.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateHome}
              className="astravex-app-card flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>{isAr ? 'الرئيسية' : 'Home'}</span>
            </button>
          </div>

          {/* AI Portal Stylist Bar */}
          <div
            className={`mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2 ${
              isDark ? 'border-white/10' : 'border-slate-300/60'
            }`}
          >
            <Palette className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <input
              type="text"
              value={designPrompt}
              onChange={(e) => setDesignPrompt(e.target.value)}
              placeholder={
                isAr
                  ? 'اطلب من الذكاء الاصطناعي تصميم شكل بوابة الدخول (مثال: مستقبلي نيون أو كلاسيكي أنيق)...'
                  : 'Ask AI to restyle this login portal (e.g., neon futuristic or sleek classic)...'
              }
              className="astravex-app-input flex-1 min-w-0 sm:min-w-[200px] px-3 py-1.5 rounded-xl text-xs outline-none"
            />
            <button
              type="button"
              disabled={designBusy}
              onClick={handleRedesignWithAi}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{designBusy ? (isAr ? 'جاري التصميم...' : 'Styling...') : (isAr ? 'تصميم AI للبوابة' : 'AI Restyle')}</span>
            </button>
          </div>
        </div>

        {/* Currently Logged-in Astravex / Firebase Session Banner */}
        {(vaultProfile || user || successProfile) && (
          <div className="astravex-app-panel rounded-2xl border border-emerald-500/35 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-100">
                  {successProfile
                    ? isAr
                      ? '✅ تم تسجيل الدخول بنجاح في Astravex!'
                      : '✅ Successfully signed in to Astravex!'
                    : isAr
                    ? 'أنت مسجل الدخول حالياً في Astravex'
                    : 'Currently signed in to Astravex'}
                </div>
                <div className="text-xs opacity-90 truncate" dir="ltr">
                  {vaultProfile?.email || user?.email || successProfile?.email} ·{' '}
                  {vaultProfile?.displayName || user?.displayName || successProfile?.displayName}
                  {user ? ' · Firebase Verified ✓' : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNavigateHome}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                {isAr ? 'فتح المتصفح الآن' : 'Open Browser Now'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogoutAll();
                  setSuccessProfile(null);
                  setPending(null);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer bg-rose-500/15 border-rose-500/35 text-rose-800 dark:text-rose-200 hover:bg-rose-500/25"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'تسجيل الخروج / حساب ثاني' : 'Sign Out / Switch Account'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Modified Firebase Auth Card */}
        <div className="astravex-app-panel rounded-3xl p-6 shadow-xl space-y-5">
          {/* Firebase Link Row */}
          <div className="astravex-app-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold">
                  {user
                    ? isAr
                      ? `حساب Firebase مربوط: ${user.email}`
                      : `Linked Firebase Account: ${user.email}`
                    : isAr
                    ? 'ربط اختياري مع حساب Google Firebase'
                    : 'Optional Link with Google Firebase'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isAr
                    ? 'مبني على Firebase Firestore لمزامنة مفضلتك وسجلك مع تحقق astravex.cods'
                    : 'Powered by Firebase Firestore to sync bookmarks & history with astravex.cods verification'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={firebaseBusy}
              onClick={handleFirebaseConnect}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              {firebaseBusy
                ? isAr
                  ? 'جاري فتح Firebase...'
                  : 'Opening Firebase...'
                : user
                ? isAr
                  ? 'تبديل حساب Google Firebase'
                  : 'Switch Google Firebase'
                : isAr
                ? 'ربط حساب Google (Firebase)'
                : 'Link Google (Firebase)'}
            </button>
          </div>

          {/* Pending Step 2: Mandatory Verification Code Entry */}
          {pending ? (
            <form onSubmit={handleVerifyMandatoryCode} className="space-y-4">
              <div className="astravex-app-card p-4 rounded-2xl border border-sky-500/35 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-sm font-extrabold flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>
                      {isAr ? 'مطلوب كود التحقق الضروري من موقع astravex.cods' : 'Verification Code Required from astravex.cods'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCodsInNewTab(pending.challengeId)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isAr ? 'فتح موقع astravex.cods (تبويب 2)' : 'Open astravex.cods (Tab 2)'}</span>
                  </button>
                </div>
                <p className="text-xs leading-relaxed">
                  {isAr ? 'الحساب المستهدف: ' : 'Target account: '}
                  <strong dir="ltr">{pending.email}</strong> (
                  {pending.mode === 'register'
                    ? isAr
                      ? 'إنشاء حساب جديد'
                      : 'New Account'
                    : isAr
                    ? 'الدخول / التبديل لحساب'
                    : 'Sign In / Switch'}
                  ){' '}
                  {isAr
                    ? '— تم فتح astravex.cods في التبويب الثاني لإصدار كودك العشوائي. انسخ الكود وأدخله هنا:'
                    : '— astravex.cods is open in your second tab with your random code. Copy and enter it below:'}
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-extrabold">
                  {isAr ? 'كود التحقق من astravex.cods (ضروري):' : 'Verification Code from astravex.cods (Required):'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder={isAr ? 'مثال: AX-482917' : 'e.g., AX-482917'}
                  autoFocus
                  className="astravex-app-input w-full px-4 py-3 rounded-2xl text-base font-mono font-extrabold tracking-widest outline-none"
                />
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs font-bold bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1">
                    <div>{errorMsg}</div>
                    {attempts > 0 && (
                      <div className="text-[11px] opacity-85">
                        {isAr
                          ? `عدد المحاولات غير الصحيحة: ${attempts} — الكود ضروري ولا يمكن تجاوزه.`
                          : `Failed attempts: ${attempts} — verification code cannot be bypassed.`}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? (isAr ? 'جاري التحقق...' : 'Verifying...') : (isAr ? 'تحقق من الكود وسجّل الدخول' : 'Verify Code & Sign In')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput('');
                    setErrorMsg(null);
                  }}
                  className="astravex-app-card flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تكرير / إعادة المحاولة' : 'Clear / Retry'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPending(null);
                    setErrorMsg(null);
                    setCodeInput('');
                    try {
                      localStorage.removeItem(PORTAL_CHALLENGE_STORAGE_KEY);
                    } catch {}
                  }}
                  className="px-3.5 py-2.5 rounded-2xl text-xs font-bold cursor-pointer text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {isAr ? 'تغيير الإيميل' : 'Change Email'}
                </button>
              </div>
            </form>
          ) : (
            /* Step 1: Enter Email & Choose New Account vs Existing / Second Account */
            <form onSubmit={handleStartChallenge} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMode('register');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center gap-2.5 p-3.5 rounded-2xl border text-start transition-colors cursor-pointer ${
                    accountMode === 'register'
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                      : 'astravex-app-card'
                  }`}
                >
                  <UserPlus className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">{isAr ? 'مستخدم جديد' : 'New User'}</div>
                    <div className="text-[11px] opacity-85">{isAr ? 'إنشاء حساب جديد في Astravex' : 'Create a new Astravex account'}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountMode('switch');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center gap-2.5 p-3.5 rounded-2xl border text-start transition-colors cursor-pointer ${
                    accountMode === 'switch'
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md'
                      : 'astravex-app-card'
                  }`}
                >
                  <Users className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">{isAr ? 'دخول لحساب حالي / حساب ثاني' : 'Existing / Second Account'}</div>
                    <div className="text-[11px] opacity-85">{isAr ? 'ادخل بحسابك أو بدّل لحساب آخر' : 'Sign in or switch to another profile'}</div>
                  </div>
                </button>
              </div>

              {accountMode === 'switch' && knownAccounts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    {isAr ? 'حسابات مسجلة مسبقاً — اضغط لاختيار حساب:' : 'Saved accounts — click to select:'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {knownAccounts.map((acc) => (
                      <button
                        key={acc.accountId}
                        type="button"
                        onClick={() => {
                          setEmail(acc.email);
                          setDisplayName(acc.displayName);
                          setErrorMsg(null);
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          email.trim().toLowerCase() === acc.email.toLowerCase()
                            ? 'bg-sky-600 border-sky-500 text-white'
                            : 'astravex-app-card'
                        }`}
                      >
                        {acc.displayName} ({acc.email})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={accountMode === 'register' ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'البريد الإلكتروني (إيميلك):' : 'Email Address:'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="astravex-app-input w-full pr-9 pl-3 py-2.5 rounded-2xl text-sm outline-none"
                    />
                  </div>
                </div>

                {accountMode === 'register' && (
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {isAr ? 'الاسم الظاهر في المتصفح:' : 'Display Name:'}
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={isAr ? 'مثال: أحمد' : 'e.g., Alex'}
                      className="astravex-app-input w-full px-3.5 py-2.5 rounded-2xl text-sm outline-none"
                    />
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-2xl border flex items-center gap-2 text-xs font-bold bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-extrabold shadow-lg cursor-pointer"
              >
                <span>
                  {busy
                    ? isAr
                      ? 'جاري تجهيز الكود...'
                      : 'Preparing verification code...'
                    : isAr
                    ? 'تسجيل وإصدار كود في astravex.cods (يفتح تبويب ثاني)'
                    : 'Continue & Generate Code in astravex.cods (Opens Tab 2)'}
                </span>
                <ArrowRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
