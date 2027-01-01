import { prefetchPageOnHover } from './rocketEngine';

const MAX_DIRECT_EMBED_CACHE = 120;
const MAX_PRECONNECT_LINKS = 16;

const clientDirectEmbedCache = new Map<string, boolean>();
const inFlightPrewarms = new Set<string>();
const preconnectedOrigins = new Set<string>();

export function getDirectCacheKey(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.origin}${u.pathname}`;
  } catch {
    return raw;
  }
}

export function getCachedDirectEmbed(key: string): boolean | undefined {
  return clientDirectEmbedCache.get(key);
}

export function setClientDirectEmbedCache(key: string, value: boolean): void {
  if (clientDirectEmbedCache.size >= MAX_DIRECT_EMBED_CACHE && !clientDirectEmbedCache.has(key)) {
    const oldest = clientDirectEmbedCache.keys().next().value;
    if (oldest !== undefined) clientDirectEmbedCache.delete(oldest);
  }
  clientDirectEmbedCache.set(key, value);
}

export function preconnectAndPrewarmUrl(rawUrl: string): void {
  if (typeof window === 'undefined' || !rawUrl || !/^https?:\/\//i.test(rawUrl)) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  // Native WebView2 renders websites directly on the user's PC without the server proxy
  if (Boolean((window as any).chrome?.webview)) return;
  try {
    const parsed = new URL(rawUrl);
    if (!preconnectedOrigins.has(parsed.origin) && preconnectedOrigins.size < MAX_PRECONNECT_LINKS) {
      preconnectedOrigins.add(parsed.origin);
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = parsed.origin;
      link.crossOrigin = 'anonymous';
      document.head.appendChild(link);
    }

    prefetchPageOnHover(parsed.href);

    const key = getDirectCacheKey(parsed.href);
    if (clientDirectEmbedCache.has(key) || inFlightPrewarms.has(key)) return;
    inFlightPrewarms.add(key);

    fetch(`/api/direct-embed-check?url=${encodeURIComponent(parsed.href)}`, {
      priority: 'low',
    } as RequestInit)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.canDirectEmbed === 'boolean') {
          setClientDirectEmbedCache(key, data.canDirectEmbed);
        }
      })
      .catch(() => {})
      .finally(() => {
        inFlightPrewarms.delete(key);
      });
  } catch {}
}
