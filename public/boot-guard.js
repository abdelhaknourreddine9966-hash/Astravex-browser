(function () {
  var root = null;
  var panelShown = false;
  var slowShown = false;
  var mountedCheckTimer = null;

  function getRoot() {
    if (!root) root = document.getElementById('root');
    return root;
  }

  function isMounted() {
    var el = getRoot();
    return Boolean(el && el.getAttribute('data-ax-mounted') === '1');
  }

  function clearCachesAndReload(btn) {
    try {
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'جاري مسح الكاش...';
      }
      var tasks = [];
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then(function (regs) {
              return Promise.all(
                regs.map(function (r) {
                  return r.unregister().catch(function () {});
                })
              );
            })
            .catch(function () {})
        );
      }
      if ('caches' in window && window.caches.keys) {
        tasks.push(
          window.caches
            .keys()
            .then(function (keys) {
              return Promise.all(
                keys.map(function (k) {
                  return window.caches.delete(k).catch(function () {});
                })
              );
            })
            .catch(function () {})
        );
      }
      var finish = function () {
        try {
          var nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set('ax_reset', String(Date.now()));
          window.location.replace(nextUrl.toString());
        } catch (e) {
          window.location.reload();
        }
      };
      if (tasks.length === 0) {
        finish();
        return;
      }
      Promise.race([
        Promise.all(tasks),
        new Promise(function (resolve) {
          window.setTimeout(resolve, 2000);
        }),
      ]).then(finish, finish);
    } catch (e) {
      window.location.reload();
    }
  }

  function makeResetButton(label) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText =
      'padding:9px 16px;border-radius:10px;border:1px solid rgba(56,189,248,0.45);' +
      'background:rgba(14,165,233,0.18);color:#e0f2fe;font-weight:700;font-size:13px;' +
      'cursor:pointer;font-family:inherit;';
    btn.addEventListener('click', function () {
      clearCachesAndReload(btn);
    });
    return btn;
  }

  function showErrorPanel(title, detail) {
    if (isMounted() || panelShown) return;
    var el = getRoot();
    if (!el) return;
    panelShown = true;

    while (el.firstChild) el.removeChild(el.firstChild);

    var wrap = document.createElement('div');
    wrap.dir = 'rtl';
    wrap.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;' +
      'background:#060916;color:#f1f5f9;font-family:Cairo,Plus Jakarta Sans,system-ui,sans-serif;' +
      'padding:24px;box-sizing:border-box;';

    var card = document.createElement('div');
    card.style.cssText =
      'max-width:540px;width:100%;border:1px solid rgba(248,113,113,0.35);' +
      'background:#0f172a;border-radius:16px;padding:22px;box-sizing:border-box;';

    var heading = document.createElement('div');
    heading.style.cssText = 'font-weight:800;font-size:16px;color:#38bdf8;margin-bottom:8px;';
    heading.textContent = title || 'تعذّر تشغيل Astravex Browser';

    var body = document.createElement('pre');
    body.dir = 'ltr';
    body.style.cssText =
      'font-size:12px;color:#fca5a5;white-space:pre-wrap;word-break:break-word;' +
      'margin:0 0 16px;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.8);' +
      'border:1px solid rgba(148,163,184,0.2);max-height:160px;overflow:auto;';
    body.textContent = String(detail || 'Unknown startup error').slice(0, 600);

    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;';
    actions.appendChild(makeResetButton('مسح الكاش وإعادة التشغيل'));

    var reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.textContent = 'إعادة المحاولة';
    reloadBtn.style.cssText =
      'padding:9px 16px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);' +
      'background:transparent;color:#e2e8f0;font-weight:600;font-size:13px;cursor:pointer;font-family:inherit;';
    reloadBtn.addEventListener('click', function () {
      window.location.reload();
    });
    actions.appendChild(reloadBtn);

    card.appendChild(heading);
    card.appendChild(body);
    card.appendChild(actions);
    wrap.appendChild(card);
    el.appendChild(wrap);
  }

  function showSlowLoadNotice() {
    if (isMounted() || panelShown || slowShown) return;
    var el = getRoot();
    if (!el) return;
    var boot = el.querySelector('.ax-boot');
    if (!boot) return;
    slowShown = true;

    var note = document.createElement('div');
    note.dir = 'rtl';
    note.style.cssText =
      'margin-top:8px;max-width:340px;text-align:center;font-size:12px;line-height:1.6;' +
      'color:#94a3b8;padding:0 16px;';
    note.textContent = 'جاري تحميل ملفات المتصفح... إذا استغرق الأمر طويلاً يمكنك مسح الكاش وإعادة الفتح.';

    var btnWrap = document.createElement('div');
    btnWrap.style.cssText = 'margin-top:6px;';
    btnWrap.appendChild(makeResetButton('مسح الكاش وإعادة الفتح'));

    boot.appendChild(note);
    boot.appendChild(btnWrap);
  }

  window.addEventListener(
    'error',
    function (event) {
      if (isMounted()) return;
      var target = event && event.target;
      if (target && target !== window && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
        var src = target.src || target.href || '';
        if (!src) return;
        // Ignore external Google Fonts stylesheet failures so offline loads still boot cleanly
        if (target.tagName === 'LINK' && /^https?:\/\/fonts\.(googleapis|gstatic)\.com/i.test(src)) {
          return;
        }
        // Only treat same-origin scripts/styles as fatal boot errors
        try {
          var parsed = new URL(src, window.location.href);
          if (parsed.origin !== window.location.origin) return;
        } catch (e) {}
        showErrorPanel('فشل تحميل ملف أساسي للمتصفح', src);
        return;
      }
      var msg =
        (event && event.error && (event.error.stack || event.error.message)) ||
        (event && event.message) ||
        'Unknown startup error';
      showErrorPanel('تعذّر تشغيل Astravex Browser', msg);
    },
    true
  );

  window.addEventListener('unhandledrejection', function (event) {
    if (isMounted()) return;
    var reason = event && event.reason;
    var msg = (reason && (reason.stack || reason.message)) || String(reason || 'Unhandled startup rejection');
    showErrorPanel('تعذّر تشغيل Astravex Browser', msg);
  });

  mountedCheckTimer = window.setTimeout(showSlowLoadNotice, 8000);
  window.addEventListener('load', function () {
    if (isMounted() && mountedCheckTimer) {
      window.clearTimeout(mountedCheckTimer);
      mountedCheckTimer = null;
    }
  });
})();
