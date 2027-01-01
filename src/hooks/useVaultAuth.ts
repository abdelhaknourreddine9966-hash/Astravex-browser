import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  AppLanguage,
  Bookmark,
  BrowserPlugin,
  AstravexEngineConfig,
  HardwareDiagnosticInfo,
  HistoryItem,
  ScaleMode,
  VaultTrustPromptState,
  VortexAccountProfile,
  VortexFlags,
  VortexMemorySaverMode,
  VortexSplitMode,
  VortexThemePreset,
} from '../types';
import { collectHardwareDiagnostics, computeDeviceSpeedProfile } from '../lib/deviceFingerprint';
import { applySmartPerformanceRocketProfile } from '../lib/rocketEngine';
import { normalizeWallpaperValue } from '../lib/appHelpers';

interface UseVaultAuthOptions {
  languageRef: React.MutableRefObject<AppLanguage>;
  language: AppLanguage;
  isDark: boolean;
  themePreset: VortexThemePreset;
  wallpaper: string;
  splitMode: VortexSplitMode;
  flags: VortexFlags;
  fontScaleMode: ScaleMode;
  customFontScale: number;
  displayScaleMode: ScaleMode;
  customDisplayScale: number;
  lowPowerMotion: boolean;
  smartPerformance: boolean;
  downloadSpeedLimitKbps: number;
  bookmarks: Bookmark[];
  history: HistoryItem[];
  plugins: BrowserPlugin[];
  netDownlinkMbps: number;
  osName: string;
  setIsDark: React.Dispatch<React.SetStateAction<boolean>>;
  setThemePreset: React.Dispatch<React.SetStateAction<VortexThemePreset>>;
  setWallpaper: React.Dispatch<React.SetStateAction<string>>;
  setSplitMode: React.Dispatch<React.SetStateAction<VortexSplitMode>>;
  setFlags: React.Dispatch<React.SetStateAction<VortexFlags>>;
  setDownloadSpeedLimitKbps: React.Dispatch<React.SetStateAction<number>>;
  setBookmarks: React.Dispatch<React.SetStateAction<Bookmark[]>>;
  setHistory: React.Dispatch<React.SetStateAction<HistoryItem[]>>;
  setLanguage: React.Dispatch<React.SetStateAction<AppLanguage>>;
  setFontScaleMode: React.Dispatch<React.SetStateAction<ScaleMode>>;
  setCustomFontScale: React.Dispatch<React.SetStateAction<number>>;
  setDisplayScaleMode: React.Dispatch<React.SetStateAction<ScaleMode>>;
  setCustomDisplayScale: React.Dispatch<React.SetStateAction<number>>;
  setLowPowerMotion: React.Dispatch<React.SetStateAction<boolean>>;
  setMemorySaverMode: React.Dispatch<React.SetStateAction<VortexMemorySaverMode>>;
  setAnimatedWallpaper: React.Dispatch<React.SetStateAction<boolean>>;
  setGlassBlurEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setEngineConfig: React.Dispatch<React.SetStateAction<AstravexEngineConfig>>;
  showToast: (msg: string) => void;
  onNavigateLogin: () => void;
}

export function useVaultAuth(opts: UseVaultAuthOptions) {
  const {
    languageRef,
    language,
    isDark,
    themePreset,
    wallpaper,
    splitMode,
    flags,
    fontScaleMode,
    customFontScale,
    displayScaleMode,
    customDisplayScale,
    lowPowerMotion,
    smartPerformance,
    downloadSpeedLimitKbps,
    bookmarks,
    history,
    plugins,
    netDownlinkMbps,
    osName,
    setIsDark,
    setThemePreset,
    setWallpaper,
    setSplitMode,
    setFlags,
    setDownloadSpeedLimitKbps,
    setBookmarks,
    setHistory,
    setLanguage,
    setFontScaleMode,
    setCustomFontScale,
    setDisplayScaleMode,
    setCustomDisplayScale,
    setLowPowerMotion,
    setMemorySaverMode,
    setAnimatedWallpaper,
    setGlassBlurEnabled,
    setEngineConfig,
    showToast,
    onNavigateLogin,
  } = opts;

  const [user, setUser] = useState<User | null>(null);
  const [hardwareInfo, setHardwareInfo] = useState<HardwareDiagnosticInfo | null>(null);
  const [pcProfileId, setPcProfileId] = useState<string>('');
  const [currentIp, setCurrentIp] = useState<string>('');
  const [currentSubnet, setCurrentSubnet] = useState<string>('');
  const [vaultProfile, setVaultProfile] = useState<VortexAccountProfile | null>(null);
  const [vaultAutoDetected, setVaultAutoDetected] = useState(false);
  const [trustPrompt, setTrustPrompt] = useState<VaultTrustPromptState | null>(null);
  const [lastRecoveryCode, setLastRecoveryCode] = useState<string | null>(null);
  const [promptEmail, setPromptEmail] = useState('');
  const [promptPassword, setPromptPassword] = useState('');
  const [promptRecoveryPhrase, setPromptRecoveryPhrase] = useState('');
  const [promptBackupEmail, setPromptBackupEmail] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
  const [promptBusy, setPromptBusy] = useState(false);

  const vaultTokenRef = useRef<string | null>(null);
  const skipNextAutosaveRef = useRef<boolean>(false);
  const lastAutosaveHashRef = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      try {
        const [{ onAuthStateChanged }, { auth }] = await Promise.all([
          import('firebase/auth'),
          import('../lib/firebase'),
        ]);
        if (cancelled) return;
        unsubscribe = onAuthStateChanged(auth, (currentUser) => {
          setUser(currentUser);
        });
      } catch {}
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const applyAutosaveState = useCallback(
    (autosave: any) => {
      if (!autosave || typeof autosave !== 'object') return;
      skipNextAutosaveRef.current = true;
      if (typeof autosave.isDark === 'boolean') setIsDark(autosave.isDark);
      if (typeof autosave.themePreset === 'string') {
        setThemePreset(autosave.themePreset as VortexThemePreset);
      }
      if (typeof autosave.wallpaper === 'string' && autosave.wallpaper) {
        setWallpaper(normalizeWallpaperValue(autosave.wallpaper));
      }
      if (
        autosave.splitMode === 'auto' ||
        autosave.splitMode === 'balanced' ||
        autosave.splitMode === 'pc_boost' ||
        autosave.splitMode === 'browser_lite'
      ) {
        setSplitMode(autosave.splitMode);
      }
      if (autosave.flags && typeof autosave.flags === 'object') {
        setFlags((prev) => ({ ...prev, ...autosave.flags }));
      }
      if (typeof autosave.downloadSpeedLimitKbps === 'number') {
        setDownloadSpeedLimitKbps(Math.max(0, Math.round(autosave.downloadSpeedLimitKbps)));
      }
      if (Array.isArray(autosave.bookmarks) && autosave.bookmarks.length > 0) {
        setBookmarks(autosave.bookmarks);
      }
      if (Array.isArray(autosave.history) && autosave.history.length > 0) {
        setHistory(autosave.history);
      }
      if (typeof autosave.language === 'string' && autosave.language) {
        setLanguage(autosave.language as AppLanguage);
      }
      if (autosave.fontScaleMode === 'auto' || autosave.fontScaleMode === 'custom') {
        setFontScaleMode(autosave.fontScaleMode);
      }
      if (typeof autosave.customFontScale === 'number') {
        setCustomFontScale(Math.min(175, Math.max(75, Math.round(autosave.customFontScale))));
      }
      if (autosave.displayScaleMode === 'auto' || autosave.displayScaleMode === 'custom') {
        setDisplayScaleMode(autosave.displayScaleMode);
      }
      if (typeof autosave.customDisplayScale === 'number') {
        setCustomDisplayScale(Math.min(225, Math.max(60, Math.round(autosave.customDisplayScale))));
      }
      if (typeof autosave.lowPowerMotion === 'boolean') {
        setLowPowerMotion(autosave.lowPowerMotion);
      }
    },
    [
      setBookmarks,
      setCustomDisplayScale,
      setCustomFontScale,
      setDisplayScaleMode,
      setDownloadSpeedLimitKbps,
      setFlags,
      setFontScaleMode,
      setHistory,
      setIsDark,
      setLanguage,
      setLowPowerMotion,
      setSplitMode,
      setThemePreset,
      setWallpaper,
    ]
  );

  const buildAutosavePayload = useCallback(() => {
    return {
      isDark,
      language,
      themePreset,
      wallpaper,
      splitMode,
      flags,
      fontScaleMode,
      customFontScale,
      displayScaleMode,
      customDisplayScale,
      lowPowerMotion,
      downloadSpeedLimitKbps,
      bookmarks: bookmarks.slice(0, 50),
      history: history.slice(0, 50),
      installedPlugins: plugins
        .filter((p) => p.installed)
        .map((p) => ({ id: p.id, name: p.name, enabled: p.enabled, pinned: p.pinned, url: p.url })),
      savedAt: new Date().toISOString(),
    };
  }, [
    isDark,
    language,
    themePreset,
    wallpaper,
    splitMode,
    flags,
    fontScaleMode,
    customFontScale,
    displayScaleMode,
    customDisplayScale,
    lowPowerMotion,
    downloadSpeedLimitKbps,
    bookmarks,
    history,
    plugins,
  ]);

  useEffect(() => {
    let cancelled = false;
    const startupTimer = window.setTimeout(async () => {
      if (cancelled) return;
      try {
        const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
        const [hw, ipRes] = await Promise.all([
          collectHardwareDiagnostics(),
          onlineNow
            ? fetch('/api/account/ip', { signal: AbortSignal.timeout(1500) })
                .then((r) => r.json())
                .catch(() => ({ ip: '', subnet: '' }))
            : Promise.resolve({ ip: '', subnet: '' }),
        ]);
        if (cancelled) return;
        setHardwareInfo(hw);
        const speedProf = computeDeviceSpeedProfile(hw);
        const isWeakHw = speedProf.tier === 'potato' || hw.cpuCores <= 4 || hw.memoryGb <= 4;
        if (smartPerformance && isWeakHw) {
          let hasExplicitMotionPref = false;
          let hasExplicitMemPref = false;
          try {
            hasExplicitMotionPref = localStorage.getItem('vortex_low_power_motion_v1') !== null;
            hasExplicitMemPref = localStorage.getItem('vortex_memory_saver_mode') !== null;
          } catch {}
          if (!hasExplicitMotionPref || speedProf.tier === 'potato') {
            setLowPowerMotion(true);
          }
          if (!hasExplicitMemPref) {
            setMemorySaverMode('maximum');
          }
          setAnimatedWallpaper(false);
          setGlassBlurEnabled(false);
          applySmartPerformanceRocketProfile(true);
          if (speedProf.tier === 'potato') {
            setEngineConfig((prev) => ({
              ...prev,
              frameIsolation: false,
              customPrefs: {
                ...prev.customPrefs,
                'webcore.worker.pool': '2',
                'webcore.memory.unloadIdleTabs': 'true',
                'webcore.privacy.trackerShield': 'false',
              },
            }));
          }
        }
        if (ipRes?.ip) setCurrentIp(ipRes.ip);
        if (ipRes?.subnet) setCurrentSubnet(ipRes.subnet);

        if (onlineNow) {
          fetch('/api/pc/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              hardware: {
                ...hw,
                screenWidth: typeof window !== 'undefined' ? window.screen?.width : undefined,
                screenHeight: typeof window !== 'undefined' ? window.screen?.height : undefined,
                osName,
                downlinkMbps: netDownlinkMbps,
                tier: speedProf.tier,
              },
            }),
            signal: AbortSignal.timeout(1800),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((reg) => {
              if (!cancelled && reg?.pcProfile?.pcId) {
                setPcProfileId(String(reg.pcProfile.pcId));
              }
            })
            .catch(() => {});
        }

        if (flags.hardwareAutoLogin && onlineNow) {
          const autoRes = await fetch('/api/account/auto-detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hardware: hw }),
            signal: AbortSignal.timeout(1600),
          });
          const data = await autoRes.json().catch(() => ({}));
          if (cancelled) return;
          if (data?.ip) setCurrentIp(data.ip);
          if (data?.subnet) setCurrentSubnet(data.subnet);

          if (data?.found && data?.status === 'OWNER_RESTORE_PROMPT' && data?.restoreChallenge) {
            setTrustPrompt({
              status: 'OWNER_RESTORE_PROMPT',
              message:
                data.message ||
                (languageRef.current === 'ar'
                  ? 'يبدو أنك المالك السابق، اضغط استعادة لاسترجاع حسابك وإعداداتك.'
                  : 'You appear to be the previous owner — click Restore to recover your account and settings.'),
              deviceMatched: Boolean(data.deviceMatched),
              networkMatched: Boolean(data.networkMatched),
              ip: data.ip || '',
              subnet: data.subnet || '',
              restoreChallenge: data.restoreChallenge,
              hint: data.hint,
            });
          } else if (data?.found && data?.status === 'ADDITIONAL_VERIFICATION_REQUIRED') {
            setTrustPrompt({
              status: 'ADDITIONAL_VERIFICATION_REQUIRED',
              message:
                data.message ||
                (languageRef.current === 'ar'
                  ? 'تغيّر الجهاز أو الشبكة — يرجى تأكيد هويتك بكلمة المرور أو كلمة الاسترداد.'
                  : 'Device or network changed — please verify your identity with your password or recovery phrase.'),
              deviceMatched: Boolean(data.deviceMatched),
              networkMatched: Boolean(data.networkMatched),
              ip: data.ip || '',
              subnet: data.subnet || '',
              hint: data.hint,
            });
          }
        }
      } catch {}
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(startupTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!vaultProfile || !vaultTokenRef.current) return;
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const timer = setTimeout(async () => {
      const token = vaultTokenRef.current;
      if (!token) return;
      const autosaveState = buildAutosavePayload();
      const { savedAt: _omitSavedAt, ...comparable } = autosaveState;
      const nextHash = JSON.stringify(comparable);
      if (nextHash === lastAutosaveHashRef.current) return;
      lastAutosaveHashRef.current = nextHash;

      try {
        const res = await fetch('/api/account/autosave', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ autosaveState }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.profile) {
          setVaultProfile(data.profile);
        }
      } catch {}

      if (user) {
        try {
          const [{ db, handleFirestoreError, OperationType }, { doc, setDoc }] = await Promise.all([
            import('../lib/firebase'),
            import('firebase/firestore'),
          ]);
          try {
            await setDoc(doc(db, 'users', user.uid, 'vault', 'autosave'), {
              id: 'autosave',
              ...autosaveState,
              userId: user.uid,
              updatedAt: new Date().toISOString(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/vault/autosave`);
          }
        } catch {}
      }
    }, 8000);
    return () => clearTimeout(timer);
  }, [buildAutosavePayload, vaultProfile, user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let unsubBookmarks: (() => void) | null = null;
    let unsubHistory: (() => void) | null = null;

    void (async () => {
      try {
        const [
          { db, handleFirestoreError, OperationType },
          { collection, doc, getDoc, onSnapshot, query, where },
        ] = await Promise.all([
          import('../lib/firebase'),
          import('firebase/firestore'),
        ]);
        if (cancelled) return;

        const bookmarksQuery = query(
          collection(db, 'users', user.uid, 'bookmarks'),
          where('userId', '==', user.uid)
        );
        unsubBookmarks = onSnapshot(
          bookmarksQuery,
          (snapshot) => {
            const bms: Bookmark[] = [];
            snapshot.forEach((docSnap) => {
              bms.push({ id: docSnap.id, ...docSnap.data() } as Bookmark);
            });
            if (bms.length > 0) setBookmarks(bms);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/bookmarks`);
          }
        );

        const historyQuery = query(
          collection(db, 'users', user.uid, 'history'),
          where('userId', '==', user.uid)
        );
        unsubHistory = onSnapshot(
          historyQuery,
          (snapshot) => {
            const hist: HistoryItem[] = [];
            snapshot.forEach((docSnap) => {
              hist.push({ id: docSnap.id, ...docSnap.data() } as HistoryItem);
            });
            if (hist.length > 0) setHistory(hist);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/history`);
          }
        );

        getDoc(doc(db, 'users', user.uid, 'vault', 'autosave'))
          .then((snap) => {
            if (!cancelled && snap.exists()) {
              applyAutosaveState(snap.data());
            }
          })
          .catch((error) => {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}/vault/autosave`);
          });
      } catch {}
    })();

    return () => {
      cancelled = true;
      if (unsubBookmarks) unsubBookmarks();
      if (unsubHistory) unsubHistory();
    };
  }, [user, applyAutosaveState, setBookmarks, setHistory]);

  const handleFirebaseGoogleLogin = async (): Promise<User | null> => {
    try {
      const { loginWithGoogle } = await import('../lib/firebase');
      const loggedUser = await loginWithGoogle();
      if (loggedUser) {
        showToast(
          languageRef.current === 'ar'
            ? 'تم ربط حساب Google Firebase بنجاح ✓'
            : 'Google Firebase account linked ✓'
        );
      }
      return loggedUser || null;
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-blocked' || code === 'auth/unauthorized-domain') {
        showToast(
          languageRef.current === 'ar'
            ? 'افتح المتصفح في نافذة مستقلة لإتمام ربط حساب Google Firebase'
            : 'Open in a standalone window to complete Google Firebase sign-in'
        );
      } else {
        showToast(
          languageRef.current === 'ar'
            ? 'تعذر إتمام تسجيل الدخول عبر Google'
            : 'Could not complete Google sign-in'
        );
      }
      return null;
    }
  };

  const handleLogin = useCallback(() => {
    onNavigateLogin();
  }, [onNavigateLogin]);

  const handleLogout = async () => {
    try {
      const { logoutUser } = await import('../lib/firebase');
      await logoutUser();
      showToast(languageRef.current === 'ar' ? 'تم تسجيل الخروج' : 'Signed out');
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const handleVaultRegister = async (
    email: string,
    password: string,
    displayName: string,
    backupEmail?: string,
    recoveryPhrase?: string
  ): Promise<{ ok: boolean; error?: string; recoveryPhraseOnce?: string }> => {
    const hw = hardwareInfo || (await collectHardwareDiagnostics());
    setHardwareInfo(hw);
    try {
      const res = await fetch('/api/account/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          displayName,
          backupEmail,
          recoveryPhrase,
          hardware: hw,
          autosaveState: buildAutosavePayload(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.requiresStepUp) {
        return { ok: false, error: data.error };
      }
      if (!res.ok) {
        return {
          ok: false,
          error:
            data?.error ||
            (languageRef.current === 'ar' ? 'تعذر حفظ الحساب' : 'Could not save account'),
        };
      }
      vaultTokenRef.current = data.token;
      setVaultProfile(data.profile);
      setVaultAutoDetected(false);
      setTrustPrompt(null);
      if (data?.recoveryPhraseOnce) {
        setLastRecoveryCode(data.recoveryPhraseOnce);
      }
      showToast(
        languageRef.current === 'ar'
          ? 'تم تفعيل الثقة متعددة العوامل والحفظ التلقائي بنجاح!'
          : 'Multi-factor Trust & Autosave activated!'
      );
      return { ok: true, recoveryPhraseOnce: data?.recoveryPhraseOnce };
    } catch {
      return {
        ok: false,
        error:
          languageRef.current === 'ar'
            ? 'تعذر الاتصال بخادم الحسابات'
            : 'Could not reach accounts server',
      };
    }
  };

  const handleVaultLogin = async (
    email: string,
    password: string,
    options?: { recoveryPhrase?: string; backupEmail?: string }
  ): Promise<{ ok: boolean; error?: string; requiresStepUp?: boolean }> => {
    const hw = hardwareInfo || (await collectHardwareDiagnostics());
    setHardwareInfo(hw);
    try {
      const res = await fetch('/api/account/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          hardware: hw,
          recoveryPhrase: options?.recoveryPhrase,
          backupEmail: options?.backupEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.requiresStepUp) {
        return {
          ok: false,
          requiresStepUp: true,
          error:
            data.error ||
            (languageRef.current === 'ar'
              ? 'تغيّر الجهاز والشبكة — أدخل كلمة الاسترداد أو البريد الاحتياطي.'
              : 'Device & network changed — enter your recovery phrase or backup email.'),
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || (languageRef.current === 'ar' ? 'فشل تسجيل الدخول' : 'Sign-in failed'),
        };
      }
      vaultTokenRef.current = data.token;
      setVaultProfile(data.profile);
      setVaultAutoDetected(false);
      setTrustPrompt(null);
      applyAutosaveState(data.autosave);
      showToast(
        languageRef.current === 'ar'
          ? 'تم التحقق واستعادة بياناتك المحفوظة بنجاح'
          : 'Verified and restored your saved data'
      );
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          languageRef.current === 'ar'
            ? 'تعذر الاتصال بخادم الحسابات'
            : 'Could not reach accounts server',
      };
    }
  };

  const handleVaultRestoreTrusted = async (): Promise<void> => {
    if (!trustPrompt?.restoreChallenge) return;
    setPromptBusy(true);
    setPromptError(null);
    const hw = hardwareInfo || (await collectHardwareDiagnostics());
    setHardwareInfo(hw);
    try {
      const res = await fetch('/api/account/restore-trusted', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restoreChallenge: trustPrompt.restoreChallenge,
          hardware: hw,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.requiresStepUp) {
          setTrustPrompt({
            ...trustPrompt,
            status: 'ADDITIONAL_VERIFICATION_REQUIRED',
            message: data.error,
          });
        } else {
          setPromptError(
            data?.error ||
              (languageRef.current === 'ar'
                ? 'تعذر إتمام الاستعادة السريعة'
                : 'Could not complete quick restore')
          );
        }
        return;
      }
      vaultTokenRef.current = data.token;
      setVaultProfile(data.profile);
      setVaultAutoDetected(true);
      applyAutosaveState(data.autosave);
      setTrustPrompt(null);
      showToast(
        languageRef.current === 'ar'
          ? 'تمت استعادة حسابك الموثوق بضغطة واحدة ✓'
          : 'Trusted account restored with one click ✓'
      );
    } catch {
      setPromptError(
        languageRef.current === 'ar'
          ? 'تعذر الاتصال بخادم الاستعادة'
          : 'Could not reach recovery server'
      );
    } finally {
      setPromptBusy(false);
    }
  };

  const handleVaultRecover = async (payload: {
    email: string;
    recoveryPhrase?: string;
    backupEmail?: string;
    newPassword?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const hw = hardwareInfo || (await collectHardwareDiagnostics());
    setHardwareInfo(hw);
    try {
      const res = await fetch('/api/account/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, hardware: hw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error:
            data?.error ||
            (languageRef.current === 'ar' ? 'تعذر استرداد الحساب' : 'Could not recover account'),
        };
      }
      vaultTokenRef.current = data.token;
      setVaultProfile(data.profile);
      setVaultAutoDetected(false);
      setTrustPrompt(null);
      applyAutosaveState(data.autosave);
      showToast(
        languageRef.current === 'ar'
          ? 'تم استرداد الحساب وتوثيق هذا الجهاز والشبكة ✓'
          : 'Account recovered & device/network verified ✓'
      );
      return { ok: true };
    } catch {
      return {
        ok: false,
        error:
          languageRef.current === 'ar'
            ? 'تعذر الاتصال بخادم الاسترداد'
            : 'Could not reach recovery server',
      };
    }
  };

  const handleUpdateTrustFactors = async (payload: {
    backupEmail?: string;
    regenerateRecovery?: boolean;
  }): Promise<{ ok: boolean; error?: string; recoveryPhraseOnce?: string }> => {
    const token = vaultTokenRef.current;
    if (!token) {
      return {
        ok: false,
        error: languageRef.current === 'ar' ? 'يرجى تسجيل الدخول أولاً' : 'Please sign in first',
      };
    }
    try {
      const res = await fetch('/api/account/update-trust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error:
            data?.error ||
            (languageRef.current === 'ar' ? 'تعذر تحديث عوامل الثقة' : 'Could not update trust factors'),
        };
      }
      if (data?.profile) setVaultProfile(data.profile);
      if (data?.recoveryPhraseOnce) setLastRecoveryCode(data.recoveryPhraseOnce);
      return { ok: true, recoveryPhraseOnce: data?.recoveryPhraseOnce };
    } catch {
      return {
        ok: false,
        error: languageRef.current === 'ar' ? 'تعذر الاتصال بالخادم' : 'Could not reach server',
      };
    }
  };

  const handleVaultLogout = async () => {
    const token = vaultTokenRef.current;
    vaultTokenRef.current = null;
    setVaultProfile(null);
    setVaultAutoDetected(false);
    setLastRecoveryCode(null);
    try {
      await fetch('/api/account/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {}
    showToast(
      languageRef.current === 'ar' ? 'تم تسجيل الخروج من خزنة Astravex' : 'Signed out of Astravex Vault'
    );
  };

  const handleManualSaveNow = async () => {
    const token = vaultTokenRef.current;
    if (!token) {
      showToast(
        languageRef.current === 'ar'
          ? 'قم بتسجيل الحساب أولاً في الإعدادات لتفعيل الحفظ'
          : 'Sign in first in Settings to enable cloud save'
      );
      return;
    }
    const autosaveState = buildAutosavePayload();
    try {
      const res = await fetch('/api/account/autosave', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ autosaveState }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.profile) {
        setVaultProfile(data.profile);
        showToast(
          languageRef.current === 'ar'
            ? 'تم حفظ جميع بياناتك وإعداداتك الآن ✓'
            : 'Saved all your data and settings ✓'
        );
      }
    } catch {
      showToast(languageRef.current === 'ar' ? 'تعذر الحفظ الآن' : 'Could not save right now');
    }
  };

  const handleRevealCredentials = async (): Promise<{ email: string; password: string } | null> => {
    const token = vaultTokenRef.current;
    if (!token) return null;
    try {
      const res = await fetch('/api/account/reveal-credentials', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.email && data?.password) {
        return { email: data.email, password: data.password };
      }
    } catch {}
    showToast(
      languageRef.current === 'ar'
        ? 'تعذر استرجاع بيانات الحساب'
        : 'Could not retrieve account credentials'
    );
    return null;
  };

  return {
    user,
    hardwareInfo,
    setHardwareInfo,
    pcProfileId,
    currentIp,
    currentSubnet,
    vaultProfile,
    setVaultProfile,
    vaultAutoDetected,
    setVaultAutoDetected,
    trustPrompt,
    setTrustPrompt,
    lastRecoveryCode,
    setLastRecoveryCode,
    promptEmail,
    setPromptEmail,
    promptPassword,
    setPromptPassword,
    promptRecoveryPhrase,
    setPromptRecoveryPhrase,
    promptBackupEmail,
    setPromptBackupEmail,
    promptError,
    setPromptError,
    promptBusy,
    setPromptBusy,
    vaultTokenRef,
    applyAutosaveState,
    buildAutosavePayload,
    handleFirebaseGoogleLogin,
    handleLogin,
    handleLogout,
    handleVaultRegister,
    handleVaultLogin,
    handleVaultRestoreTrusted,
    handleVaultRecover,
    handleUpdateTrustFactors,
    handleVaultLogout,
    handleManualSaveNow,
    handleRevealCredentials,
  };
}
