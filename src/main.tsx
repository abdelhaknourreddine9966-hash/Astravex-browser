import React, {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {AxNativePopupHost} from './components/AxNativePopupHost.tsx';
import './index.css';

const isAxPopupHost =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('axPopupHost') === '1';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected runtime error' };
  }

  override render() {
    if (this.state.hasError) {
      let savedLang = 'en';
      try {
        savedLang =
          localStorage.getItem('vortex_language_v2') ||
          localStorage.getItem('astravex_language') ||
          localStorage.getItem('vortex_language') ||
          (navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en');
      } catch {}
      const isAr = savedLang === 'ar';
      const dir = isAr || savedLang === 'ur' || savedLang === 'fa' ? 'rtl' : 'ltr';
      return (
        <div
          dir={dir}
          className="min-h-screen w-full bg-[#060916] text-slate-100 flex items-center justify-center p-6 font-sans"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#0e152d] border border-white/10 p-6 text-center space-y-4 shadow-2xl">
            <div className="text-lg font-extrabold text-sky-400">Astravex Browser</div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isAr
                ? 'حدث خلل مؤقت أثناء عرض هذه الواجهة. يمكنك استئناف التصفح مباشرة دون فقدان بياناتك.'
                : 'A temporary display glitch occurred. You can resume browsing immediately without losing your data.'}
            </p>
            {this.state.message && (
              <div className="text-[11px] font-mono text-slate-400 bg-black/30 rounded-lg px-3 py-2 break-words" dir="ltr">
                {this.state.message}
              </div>
            )}
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                {isAr ? 'محاولة الاستئناف' : 'Resume Session'}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
              >
                {isAr ? 'إعادة تحميل المتصفح' : 'Reload Browser'}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

async function clearStaleSwAndCaches(purgeAll: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {}
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => purgeAll || /workbox|precache|vite-pwa|vortex|astravex/i.test(key))
          .map((key) => caches.delete(key).catch(() => false))
      );
    }
  } catch {}
}

if (typeof window !== 'undefined') {
  const showBootRecoveryIfBlank = (rawMsg: string) => {
    try {
      const rootNode = document.getElementById('root');
      if (!rootNode || rootNode.getAttribute('data-ax-mounted') === '1') return;
      if (rootNode.getAttribute('data-ax-recovery-shown') === '1') return;
      rootNode.setAttribute('data-ax-recovery-shown', '1');
      rootNode.textContent = '';

      const wrap = document.createElement('div');
      wrap.className = 'min-h-screen w-full bg-[#060916] text-slate-100 flex items-center justify-center p-6 font-sans';
      wrap.style.cssText = 'min-height:100vh;width:100%;display:flex;align-items:center;justify-content:center;padding:24px;background:#060916;color:#f1f5f9;font-family:system-ui,sans-serif;box-sizing:border-box;';

      const card = document.createElement('div');
      card.style.cssText = 'max-width:420px;width:100%;background:#0e152d;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:24px;text-align:center;';

      const title = document.createElement('div');
      title.textContent = 'Astravex Browser';
      title.style.cssText = 'font-size:18px;font-weight:800;color:#38bdf8;margin-bottom:10px;';

      const desc = document.createElement('p');
      desc.textContent = 'حدث خطأ أثناء تشغيل المتصفح. اضغط الزر أدناه لمسح الذاكرة المؤقتة وإعادة الفتح فوراً.';
      desc.style.cssText = 'font-size:13px;color:#cbd5e1;line-height:1.6;margin:0 0 12px 0;';

      const detail = document.createElement('div');
      detail.textContent = String(rawMsg || 'Startup error').slice(0, 220);
      detail.dir = 'ltr';
      detail.style.cssText = 'font-size:11px;font-family:monospace;color:#94a3b8;background:rgba(0,0,0,.35);border-radius:8px;padding:8px 10px;margin-bottom:16px;word-break:break-word;';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'مسح الكاش وإعادة التشغيل';
      btn.style.cssText = 'background:#0284c7;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-size:12px;font-weight:700;cursor:pointer;';
      btn.addEventListener('click', () => {
        void clearStaleSwAndCaches(true).finally(() => window.location.reload());
      });

      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(detail);
      card.appendChild(btn);
      wrap.appendChild(card);
      rootNode.appendChild(wrap);
    } catch {}
  };

  window.addEventListener('error', (ev) => {
    const msg = ev?.message || ev?.error?.message || 'Script load error';
    showBootRecoveryIfBlank(msg);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev?.reason;
    const msg = reason instanceof Error ? reason.message : String(reason || '');
    if (msg && !/ResizeObserver|WebSocket|offline/i.test(msg)) {
      showBootRecoveryIfBlank(msg);
    }
  });
  window.addEventListener('vite:preloadError', (event) => {
    try {
      event.preventDefault();
      if (!sessionStorage.getItem('ax_chunk_recovered_v1')) {
        sessionStorage.setItem('ax_chunk_recovered_v1', '1');
        void clearStaleSwAndCaches(true).finally(() => window.location.reload());
      }
    } catch {}
  });
}

if (!isAxPopupHost && typeof window !== 'undefined' && 'serviceWorker' in navigator && !/^\/api\//.test(window.location.pathname)) {
  const startSw = () => {
    const run = async () => {
      try {
        const epochKey = 'ax_sw_cache_epoch';
        const targetEpoch = 'v15';
        if (localStorage.getItem(epochKey) !== targetEpoch) {
          localStorage.setItem(epochKey, targetEpoch);
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(
              keys
                .filter((k) => /workbox-precache|vite-pwa|astravex-v(?!15)/i.test(k))
                .map((k) => caches.delete(k).catch(() => false))
            );
          }
        }
      } catch {}

      let reloadingForUpdate = false;
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !reloadingForUpdate) {
          reloadingForUpdate = true;
          window.location.reload();
        }
      });

      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, reg) {
          if (reg) {
            reg.update().catch(() => {});
          }
        },
        onNeedRefresh() {
          void updateSW(true);
        },
        onRegisterError() {
          void clearStaleSwAndCaches(false);
        },
      });
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => void run(), { timeout: 2200 });
    } else {
      window.setTimeout(() => void run(), 900);
    }
  };
  if (document.readyState === 'complete') {
    startSw();
  } else {
    window.addEventListener('load', startSw, { once: true });
  }
}

const isNestedAstravexShell = (() => {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.self !== window.parent &&
      Boolean((window.parent as unknown as Record<string, unknown>).__ASTRAVEX_SHELL__)
    );
  } catch {
    // Cross-origin outer host (e.g. preview container) is completely allowed.
    return false;
  }
})();

if (!isNestedAstravexShell && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__ASTRAVEX_SHELL__ = true;
}

const rootEl = document.getElementById('root')!;
if (isAxPopupHost) {
  rootEl.setAttribute('data-ax-mounted', '1');
  createRoot(rootEl).render(
    <StrictMode>
      <AppErrorBoundary>
        <AxNativePopupHost />
      </AppErrorBoundary>
    </StrictMode>,
  );
} else if (isNestedAstravexShell) {
  // Never mount a duplicate Astravex browser UI inside its own tab iframe.
  let bouncedToSite = false;
  try {
    const m = document.cookie.match(/(?:^|;\s*)ax_px_ref=([^;]+)/);
    const refOrigin = m ? decodeURIComponent(m[1]) : '';
    const now = Date.now();
    const rawGuard = sessionStorage.getItem('ax_root_bounce_v1');
    const prev = rawGuard ? (JSON.parse(rawGuard) as { c?: number; t?: number }) : {};
    const hits = typeof prev.t === 'number' && now - prev.t < 10000 ? Number(prev.c || 0) : 0;
    if (/^https?:\/\//i.test(refOrigin) && hits < 2) {
      sessionStorage.setItem('ax_root_bounce_v1', JSON.stringify({ c: hits + 1, t: now }));
      bouncedToSite = true;
      window.location.replace(`/api/web-render?url=${encodeURIComponent(new URL('/', refOrigin).href)}`);
    } else {
      window.history.back();
    }
  } catch {}
  if (!bouncedToSite) {
    rootEl.setAttribute('data-ax-mounted', '1');
    createRoot(rootEl).render(
      <div className="min-h-screen w-full bg-[#060916] text-slate-200 flex items-center justify-center p-6 text-center text-xs font-sans">
        <div className="max-w-sm space-y-2 rounded-2xl border border-white/10 bg-[#0e152d] p-5">
          <div className="font-bold text-sky-400">Astravex</div>
          <p className="text-slate-300">تم منع فتح واجهة المتصفح داخل تبويب الموقع تلقائياً.</p>
        </div>
      </div>,
    );
  }
} else {
  rootEl.setAttribute('data-ax-mounted', '1');
  createRoot(rootEl).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  );
}
