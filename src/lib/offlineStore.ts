// Persistent Offline-First IndexedDB + RAM Cache for Vortex Browser
// Stores offline webpages, video/site thumbnails (DataURLs), and playable video Blobs.

const DB_NAME = 'vortex_offline_store_v1';
const DB_VERSION = 1;

export interface OfflinePageRecord {
  url: string;
  title: string;
  html: string;
  savedAt: number;
  sizeBytes: number;
}

export interface OfflineVideoBlobRecord {
  id: string;
  title: string;
  channel: string;
  duration: string;
  thumbnailDataUrl: string;
  watchUrl: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: number;
  isLocalFile?: boolean;
  blob: Blob;
}

export type OfflineVideoBlobSummary = Omit<OfflineVideoBlobRecord, 'blob'>;

// Fast L1 RAM Caches
const ramThumbCache = new Map<string, string>();
const ramVideoBlobUrlCache = new Map<string, { url: string; sizeBytes: number }>();
const ramPageCache = new Map<string, OfflinePageRecord>();
const pendingThumbPromises = new Map<string, Promise<string | null>>();

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('pages')) {
        db.createObjectStore('pages', { keyPath: 'url' });
      }
      if (!db.objectStoreNames.contains('thumbnails')) {
        db.createObjectStore('thumbnails', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('videos')) {
        db.createObjectStore('videos', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  return openOfflineDb()
    .then(
      (db) =>
        new Promise<T | null>((resolve) => {
          try {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(key);
            req.onsuccess = () => resolve((req.result as T) || null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        })
    )
    .catch(() => null);
}

function idbPut<T>(storeName: string, value: T): Promise<void> {
  return openOfflineDb()
    .then(
      (db) =>
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).put(value);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        })
    )
    .catch(() => {});
}

function idbDelete(storeName: string, key: string): Promise<void> {
  return openOfflineDb()
    .then(
      (db) =>
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        })
    )
    .catch(() => {});
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openOfflineDb()
    .then(
      (db) =>
        new Promise<T[]>((resolve) => {
          try {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).getAll();
            req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
            req.onerror = () => resolve([]);
          } catch {
            resolve([]);
          }
        })
    )
    .catch(() => []);
}

// ============================================================================
// 1. Offline Webpage Snapshots (Work Offline in WebBrowserView)
// ============================================================================
function normalizePageKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    return u.toString();
  } catch {
    return String(rawUrl || '').trim();
  }
}

const MAX_RAM_PAGES = 6;
let ramPageListCache: Array<Omit<OfflinePageRecord, 'html'>> | null = null;

function setRamPageCached(key: string, rec: OfflinePageRecord): void {
  if (ramPageCache.has(key)) ramPageCache.delete(key);
  ramPageCache.set(key, rec);
  while (ramPageCache.size > MAX_RAM_PAGES) {
    const oldest = ramPageCache.keys().next().value;
    if (oldest) ramPageCache.delete(oldest);
    else break;
  }
}

export async function saveOfflineWebpage(
  rawUrl: string,
  title: string,
  html: string
): Promise<void> {
  if (!rawUrl || !html || html.length < 80) return;
  const key = normalizePageKey(rawUrl);
  // Skip giant multi-megabyte HTML payloads to protect IndexedDB quota & main thread
  if (html.length > 1_500_000) return;

  const rec: OfflinePageRecord = {
    url: key,
    title: String(title || key).slice(0, 180),
    html,
    savedAt: Date.now(),
    sizeBytes: html.length,
  };
  setRamPageCached(key, rec);
  ramPageListCache = null;
  await idbPut('pages', rec);

  // Trim oldest pages beyond 20 cached sites using lightweight metadata cursor
  const metaList = await listOfflineWebpages();
  if (metaList.length > 20) {
    for (const stale of metaList.slice(20)) {
      ramPageCache.delete(stale.url);
      await idbDelete('pages', stale.url);
    }
    ramPageListCache = metaList.slice(0, 20);
  }
}

export async function getOfflineWebpage(rawUrl: string): Promise<OfflinePageRecord | null> {
  const key = normalizePageKey(rawUrl);
  const ram = ramPageCache.get(key);
  if (ram) return ram;
  const fromDb = await idbGet<OfflinePageRecord>('pages', key);
  if (fromDb) {
    setRamPageCached(key, fromDb);
    return fromDb;
  }
  return null;
}

export async function listOfflineWebpages(): Promise<Array<Omit<OfflinePageRecord, 'html'>>> {
  if (ramPageListCache) return ramPageListCache;
  const rows = await openOfflineDb()
    .then(
      (db) =>
        new Promise<Array<Omit<OfflinePageRecord, 'html'>>>((resolve) => {
          const out: Array<Omit<OfflinePageRecord, 'html'>> = [];
          try {
            const tx = db.transaction('pages', 'readonly');
            const req = tx.objectStore('pages').openCursor();
            req.onsuccess = () => {
              const cursor = req.result;
              if (cursor) {
                const v = cursor.value as OfflinePageRecord;
                if (v && v.url) {
                  out.push({
                    url: v.url,
                    title: v.title,
                    savedAt: v.savedAt,
                    sizeBytes: v.sizeBytes,
                  });
                }
                cursor.continue();
              } else {
                resolve(out);
              }
            };
            req.onerror = () => resolve(out);
          } catch {
            resolve(out);
          }
        })
    )
    .catch(() => []);
  rows.sort((a, b) => b.savedAt - a.savedAt);
  ramPageListCache = rows;
  return rows;
}

export async function deleteOfflineWebpage(rawUrl: string): Promise<void> {
  const key = normalizePageKey(rawUrl);
  ramPageCache.delete(key);
  ramPageListCache = null;
  await idbDelete('pages', key);
}

// ============================================================================
// 2. Instant Video & Thumbnail Caching + Hardware Poster Synthesis
// ============================================================================
export function generatePosterDataUrl(
  seedKey: string,
  title: string,
  channel = 'Astravex Cinema',
  duration = '4K'
): string {
  const cached = ramThumbCache.get(`poster:${seedKey}`);
  if (cached) return cached;

  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hueA = Math.abs(hash) % 360;
  const hueB = (hueA + 48) % 360;

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 270;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, 480, 270);
        grad.addColorStop(0, `hsl(${hueA}, 62%, 14%)`);
        grad.addColorStop(0.55, `hsl(${(hueA + 26) % 360}, 58%, 18%)`);
        grad.addColorStop(1, `hsl(${hueB}, 68%, 10%)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 480, 270);

        const glow = ctx.createRadialGradient(340, 80, 10, 340, 80, 170);
        glow.addColorStop(0, `hsla(${hueB}, 90%, 62%, 0.42)`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 480, 270);

        // Subtle scanlines / cinema bars
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let x = 24; x < 456; x += 28) {
          const barH = 18 + ((hash + x * 13) % 52);
          ctx.fillRect(x, 224 - barH, 10, barH);
        }

        // Center play emblem
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.arc(240, 114, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(232, 101);
        ctx.lineTo(255, 114);
        ctx.lineTo(232, 127);
        ctx.closePath();
        ctx.fill();

        // Title & channel
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 176, 480, 94);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
        const cleanTitle = (title || 'Astravex Video').slice(0, 38);
        ctx.fillText(cleanTitle, 20, 212, 440);

        ctx.fillStyle = '#38bdf8';
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${channel.slice(0, 28)} · ${duration}`, 20, 242, 440);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        ramThumbCache.set(`poster:${seedKey}`, dataUrl);
        return dataUrl;
      }
    } catch {}
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(${hueA},62%,14%)"/><stop offset="100%" stop-color="hsl(${hueB},68%,10%)"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><circle cx="240" cy="120" r="28" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><polygon points="233,108 254,120 233,132" fill="#fff"/></svg>`;
  const fallback = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  ramThumbCache.set(`poster:${seedKey}`, fallback);
  return fallback;
}

export async function getCachedThumbnail(key: string): Promise<string | null> {
  if (!key) return null;
  const ram = ramThumbCache.get(key);
  if (ram) return ram;
  const row = await idbGet<{ key: string; dataUrl: string }>('thumbnails', key);
  if (row?.dataUrl) {
    ramThumbCache.set(key, row.dataUrl);
    return row.dataUrl;
  }
  return null;
}

export async function saveCachedThumbnail(key: string, dataUrl: string): Promise<void> {
  if (!key || !dataUrl.startsWith('data:image/')) return;
  ramThumbCache.set(key, dataUrl);
  await idbPut('thumbnails', { key, dataUrl, savedAt: Date.now() });
}

export async function cacheRemoteThumbnail(key: string, remoteUrl: string): Promise<string | null> {
  if (!key || !remoteUrl) return null;
  if (remoteUrl.startsWith('data:image/')) {
    await saveCachedThumbnail(key, remoteUrl);
    return remoteUrl;
  }
  const existing = await getCachedThumbnail(key);
  if (existing) return existing;

  const inflight = pendingThumbPromises.get(key);
  if (inflight) return inflight;

  const job = (async (): Promise<string | null> => {
    try {
      const proxyUrl = remoteUrl.startsWith('/')
        ? remoteUrl
        : `/api/videos/thumb-proxy?url=${encodeURIComponent(remoteUrl)}`;
      const resp = await fetch(proxyUrl, { signal: AbortSignal.timeout(3500) });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (!blob.size || blob.size > 1_200_000) return null;

      // Compress cleanly via HTMLCanvasElement for compact fast IndexedDB + RAM caching
      const dataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        const objUrl = URL.createObjectURL(blob);
        img.onload = () => {
          try {
            const targetW = 480;
            const targetH = Math.max(180, Math.round((img.height / Math.max(1, img.width)) * targetW));
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, targetW, targetH);
              resolve(canvas.toDataURL('image/jpeg', 0.8));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          } finally {
            URL.revokeObjectURL(objUrl);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        };
        img.src = objUrl;
      });

      if (dataUrl) {
        await saveCachedThumbnail(key, dataUrl);
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      pendingThumbPromises.delete(key);
    }
  })();

  pendingThumbPromises.set(key, job);
  return job;
}

/**
 * Uses the user's PC GPU/CPU video decoder + canvas to grab a crisp preview thumbnail
 * directly from a local MP4/WebM/MKV file or Blob.
 */
export async function extractVideoFrameThumbnail(
  videoUrlOrBlob: string | Blob,
  fallbackTitle = 'Local Video'
): Promise<{ thumbnailDataUrl: string; durationText: string }> {
  const isBlob = videoUrlOrBlob instanceof Blob;
  const srcUrl = isBlob ? URL.createObjectURL(videoUrlOrBlob) : videoUrlOrBlob;

  try {
    return await new Promise((resolve) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let done = false;
      const finish = (thumb: string, dur: number) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (isBlob) {
          try { URL.revokeObjectURL(srcUrl); } catch {}
        }
        try {
          video.removeAttribute('src');
          video.load();
        } catch {}
        const secs = Math.max(0, Math.floor(Number.isFinite(dur) ? dur : 0));
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        const durationText = secs > 0 ? `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : 'HD';
        resolve({ thumbnailDataUrl: thumb, durationText });
      };

      const timer = setTimeout(() => {
        finish(generatePosterDataUrl(fallbackTitle, fallbackTitle, 'Local PC'), 0);
      }, 3000);

      video.onloadedmetadata = () => {
        const seekTarget =
          Number.isFinite(video.duration) && video.duration > 1.5
            ? Math.min(3, video.duration * 0.15)
            : 0.1;
        try {
          video.currentTime = seekTarget;
        } catch {
          finish(generatePosterDataUrl(fallbackTitle, fallbackTitle, 'Local PC'), video.duration || 0);
        }
      };

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 480;
          canvas.height = 270;
          const ctx = canvas.getContext('2d');
          if (ctx && video.videoWidth > 0 && video.videoHeight > 0) {
            ctx.drawImage(video, 0, 0, 480, 270);
            finish(canvas.toDataURL('image/jpeg', 0.82), video.duration || 0);
            return;
          }
        } catch {}
        finish(generatePosterDataUrl(fallbackTitle, fallbackTitle, 'Local PC'), video.duration || 0);
      };

      video.onerror = () => {
        finish(generatePosterDataUrl(fallbackTitle, fallbackTitle, 'Local PC'), 0);
      };

      video.src = srcUrl;
    });
  } catch {
    return {
      thumbnailDataUrl: generatePosterDataUrl(fallbackTitle, fallbackTitle, 'Local PC'),
      durationText: 'HD',
    };
  }
}

// ============================================================================
// 3. Offline Video Blob Store + RAM Video ObjectURL Pool
// ============================================================================
const SAVED_VIDEO_META_BACKUP_KEY = 'astravex_saved_video_meta_v1';

function readVideoMetaBackup(): OfflineVideoBlobSummary[] {
  try {
    const raw = localStorage.getItem(SAVED_VIDEO_META_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeVideoMetaBackup(list: OfflineVideoBlobSummary[]): void {
  try {
    // Keep thumbnails compact in localStorage backup
    const compact = list.slice(0, 120).map((item) => ({
      ...item,
      thumbnailDataUrl:
        item.thumbnailDataUrl && item.thumbnailDataUrl.length <= 24_000
          ? item.thumbnailDataUrl
          : '',
    }));
    localStorage.setItem(SAVED_VIDEO_META_BACKUP_KEY, JSON.stringify(compact));
  } catch {}
}

export async function saveOfflineVideoBlob(record: OfflineVideoBlobRecord): Promise<string> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => false);
    }
  } catch {}
  if (record.thumbnailDataUrl) {
    await saveCachedThumbnail(record.id, record.thumbnailDataUrl);
  }
  await idbPut('videos', record);
  try {
    const { blob: _omitBlob, ...summary } = record;
    const prev = readVideoMetaBackup().filter((x) => x.id !== record.id);
    writeVideoMetaBackup([summary, ...prev]);
  } catch {}
  const existing = ramVideoBlobUrlCache.get(record.id);
  if (existing) return existing.url;
  const url = URL.createObjectURL(record.blob);
  ramVideoBlobUrlCache.set(record.id, { url, sizeBytes: record.blob.size });
  return url;
}

export async function getOfflineVideoBlobUrl(id: string): Promise<{ url: string; sizeBytes: number } | null> {
  const ram = ramVideoBlobUrlCache.get(id);
  if (ram) return ram;
  const rec = await idbGet<OfflineVideoBlobRecord>('videos', id);
  if (!rec?.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  const entry = { url, sizeBytes: rec.blob.size };
  ramVideoBlobUrlCache.set(id, entry);
  return entry;
}

export async function listOfflineVideoBlobs(): Promise<OfflineVideoBlobSummary[]> {
  try {
    const all = await idbGetAll<OfflineVideoBlobRecord>('videos');
    const summaries = all
      .sort((a, b) => b.savedAt - a.savedAt)
      .map(({ blob: _omitBlob, ...rest }) => rest);
    if (summaries.length > 0) {
      writeVideoMetaBackup(summaries);
      return summaries;
    }
    return readVideoMetaBackup();
  } catch {
    return readVideoMetaBackup();
  }
}

export async function deleteOfflineVideoBlob(id: string): Promise<void> {
  const ram = ramVideoBlobUrlCache.get(id);
  if (ram) {
    try { URL.revokeObjectURL(ram.url); } catch {}
    ramVideoBlobUrlCache.delete(id);
  }
  try {
    const prev = readVideoMetaBackup().filter((x) => x.id !== id);
    writeVideoMetaBackup(prev);
  } catch {}
  await idbDelete('videos', id);
}

export function getRamVideoPoolStats(): { count: number; totalMb: number } {
  let bytes = 0;
  for (const entry of ramVideoBlobUrlCache.values()) {
    bytes += entry.sizeBytes;
  }
  return {
    count: ramVideoBlobUrlCache.size,
    totalMb: Math.round((bytes / (1024 * 1024)) * 10) / 10,
  };
}
