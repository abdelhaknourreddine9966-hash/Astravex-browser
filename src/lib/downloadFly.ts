export interface DownloadFlyDetail {
  id: string;
  filename?: string;
  url?: string;
  fromX: number;
  fromY: number;
  category: DownloadFileCategory;
  kind: 'start' | 'complete';
}

export type DownloadFileCategory =
  | 'archive'
  | 'installer'
  | 'image'
  | 'video'
  | 'audio'
  | 'code'
  | 'document'
  | 'generic';

const DOWNLOAD_FLY_EVENT = 'astravex:download-fly';
const DOWNLOAD_EXT_RE =
  /\.(?:bat|cmd|exe|msi|msix|zip|rar|7z|tar|gz|bz2|xz|pdf|apk|dmg|iso|appimage|deb|rpm|mp3|mp4|mkv|webm|mov|wav|flac|png|jpe?g|webp|gif|svg|doc|docx|xls|xlsx|ppt|pptx|txt|csv|json)(?:[?#]|$)/i;
const DOWNLOAD_API_RE =
  /\/api\/(?:windows-setup-bat|windows-ready-package|legacy-2025-bat|legacy-2025-package|site-install-bat|site-install-sh|site-desktop-package|downloads\/file\/)/i;

let lastPointerX = 0;
let lastPointerY = 0;
let lastPointerAt = 0;
let listenersInstalled = false;
const recentFlyKeys = new Map<string, number>();
const FLY_DEDUPE_WINDOW_MS = 4000;
const COMPLETE_DEDUPE_WINDOW_MS = 4000;

function normalizeDedupeToken(raw?: string): string {
  if (!raw) return '';
  const s = String(raw).trim().toLowerCase();
  if (!s) return '';
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      return `${u.origin}${u.pathname}`.slice(0, 140);
    }
  } catch {}
  return s.split('?')[0].split('#')[0].slice(0, 140);
}

function shouldSkipDuplicateFly(kind: 'start' | 'complete', name?: string, url?: string): boolean {
  const now = Date.now();
  const windowMs = kind === 'complete' ? COMPLETE_DEDUPE_WINDOW_MS : FLY_DEDUPE_WINDOW_MS;
  if (recentFlyKeys.size > 40) {
    for (const [k, ts] of recentFlyKeys) {
      if (now - ts > 10000) recentFlyKeys.delete(k);
    }
  }
  const keys: string[] = [];
  const normName = normalizeDedupeToken(name);
  const normUrl = normalizeDedupeToken(url);
  if (normName) keys.push(`${kind}:n:${normName}`);
  if (normUrl) keys.push(`${kind}:u:${normUrl}`);
  if (keys.length === 0) keys.push(`${kind}:generic`);

  for (const k of keys) {
    const prev = recentFlyKeys.get(k);
    if (prev && now - prev < windowMs) {
      return true;
    }
  }
  for (const k of keys) {
    recentFlyKeys.set(k, now);
  }
  return false;
}

export function detectDownloadCategory(filename?: string, url?: string): DownloadFileCategory {
  const probe = `${filename || ''} ${url || ''}`.toLowerCase();
  if (/(?:zip|rar|7z|tar|gz|bz2|xz|package)/.test(probe.split('?')[0].split('/').pop() || '') || /windows-ready-package|legacy-2025-package/.test(probe)) {
    return 'archive';
  }
  if (/(?:\.exe|\.msi|\.msix|\.bat|\.cmd|\.apk|\.dmg|\.appimage|\.deb|\.rpm|\.iso)(?:\b|$|\?|#)/.test(probe) || /setup-bat|legacy-2025-bat/.test(probe)) {
    return 'installer';
  }
  if (/(?:\.png|\.jpe?g|\.gif|\.webp|\.svg|\.bmp|\.ico)(?:\b|$|\?|#)/.test(probe)) {
    return 'image';
  }
  if (/(?:\.mp4|\.mkv|\.webm|\.mov|\.avi|\.flv)(?:\b|$|\?|#)/.test(probe)) {
    return 'video';
  }
  if (/(?:\.mp3|\.wav|\.flac|\.ogg|\.m4a|\.aac)(?:\b|$|\?|#)/.test(probe)) {
    return 'audio';
  }
  if (/(?:\.html?|\.js|\.ts|\.tsx|\.jsx|\.css|\.json|\.py|\.cs|\.cpp|\.xml)(?:\b|$|\?|#)/.test(probe)) {
    return 'code';
  }
  if (/(?:\.pdf|\.doc|\.docx|\.xls|\.xlsx|\.ppt|\.pptx|\.txt|\.csv)(?:\b|$|\?|#)/.test(probe)) {
    return 'document';
  }
  return 'generic';
}

function getFallbackOrigin(sourceEl?: Element | null): { x: number; y: number } {
  if (sourceEl && typeof sourceEl.getBoundingClientRect === 'function') {
    const r = sourceEl.getBoundingClientRect();
    if (r.width > 0 || r.height > 0) {
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
  }
  const now = Date.now();
  if (lastPointerAt > 0 && now - lastPointerAt < 4000 && (lastPointerX > 0 || lastPointerY > 0)) {
    return { x: lastPointerX, y: lastPointerY };
  }
  if (typeof window !== 'undefined') {
    return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.42 };
  }
  return { x: 400, y: 300 };
}

function deriveFilename(filename?: string, url?: string): string | undefined {
  if (filename && filename.trim()) return filename.trim();
  if (!url) return undefined;
  if (/windows-setup-bat/i.test(url)) return 'Astravex-Setup-v17.bat';
  if (/windows-ready-package/i.test(url)) return 'Astravex-Browser.zip';
  if (/legacy-2025-bat/i.test(url)) return 'Astravex-2025-Memorial.bat';
  if (/legacy-2025-package/i.test(url)) return 'Astravex-2025-Memorial.zip';
  if (/site-install-bat/i.test(url)) return 'Install-Site-App.bat';
  if (/site-install-sh/i.test(url)) return 'install-site-app.sh';
  if (/site-desktop-package/i.test(url)) return 'Site-Desktop-App.zip';
  if (/^data:/i.test(url)) return 'file';
  try {
    const u = new URL(url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    const last = decodeURIComponent(u.pathname.split('/').pop() || '').trim();
    return last || undefined;
  } catch {
    return undefined;
  }
}

export interface TriggerDownloadFlyOptions {
  filename?: string;
  url?: string;
  sourceEl?: Element | null;
  fromX?: number;
  fromY?: number;
  kind?: 'start' | 'complete';
}

export function triggerDownloadFly(opts: TriggerDownloadFlyOptions = {}): void {
  if (typeof window === 'undefined') return;
  const kind = opts.kind || 'start';
  const name = deriveFilename(opts.filename, opts.url);
  if (shouldSkipDuplicateFly(kind, name, opts.url)) {
    return;
  }

  const fallback = getFallbackOrigin(opts.sourceEl);
  const fromX = typeof opts.fromX === 'number' && Number.isFinite(opts.fromX) ? opts.fromX : fallback.x;
  const fromY = typeof opts.fromY === 'number' && Number.isFinite(opts.fromY) ? opts.fromY : fallback.y;

  const detail: DownloadFlyDetail = {
    id: `fly-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    filename: name,
    url: opts.url,
    fromX,
    fromY,
    category: detectDownloadCategory(name, opts.url),
    kind,
  };

  window.dispatchEvent(new CustomEvent<DownloadFlyDetail>(DOWNLOAD_FLY_EVENT, { detail }));
}

export function subscribeDownloadFly(handler: (detail: DownloadFlyDetail) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (ev: Event) => {
    const custom = ev as CustomEvent<DownloadFlyDetail>;
    if (custom?.detail) handler(custom.detail);
  };
  window.addEventListener(DOWNLOAD_FLY_EVENT, listener);
  return () => window.removeEventListener(DOWNLOAD_FLY_EVENT, listener);
}

export function initDownloadFlyListeners(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  document.addEventListener(
    'pointerdown',
    (ev: PointerEvent) => {
      if (ev.clientX > 0 || ev.clientY > 0) {
        lastPointerX = ev.clientX;
        lastPointerY = ev.clientY;
        lastPointerAt = Date.now();
      }
    },
    { capture: true, passive: true }
  );

  document.addEventListener(
    'click',
    (ev: MouseEvent) => {
      const target = ev.target as Element | null;
      if (!target || typeof target.closest !== 'function') return;
      const anchor = target.closest('a') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.dataset.axInternalDownload === '1') return;

      const rawHref = anchor.getAttribute('href') || '';
      const hasDownloadAttr = anchor.hasAttribute('download');
      const isApiDownload = DOWNLOAD_API_RE.test(rawHref);
      const isFileExt =
        hasDownloadAttr ||
        isApiDownload ||
        (DOWNLOAD_EXT_RE.test(rawHref) && !/^#|^javascript:/i.test(rawHref) && !/legacy-2025-prototype/i.test(rawHref));

      if (!isFileExt) return;

      // For hidden programmatic clicks without coordinates, skip here
      const rect = anchor.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0 && ev.clientX === 0 && ev.clientY === 0) {
        return;
      }

      const fromX = ev.clientX > 0 ? ev.clientX : rect.left + rect.width / 2;
      const fromY = ev.clientY > 0 ? ev.clientY : rect.top + rect.height / 2;
      const dlAttr = anchor.getAttribute('download') || undefined;

      triggerDownloadFly({
        filename: dlAttr && dlAttr.trim() ? dlAttr.trim() : undefined,
        url: rawHref,
        fromX,
        fromY,
        kind: 'start',
      });
    },
    { capture: true, passive: true }
  );
}
