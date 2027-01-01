export interface RocketPerformanceConfig {
  diskCache: boolean;
  hoverPrefetch: boolean;
  lazyMedia: boolean;
  deferJs: boolean;
  compression: boolean;
  gpuEffects: boolean;
}

export interface RocketStats {
  prefetchedUrls: number;
  diskCacheEntries: number;
  compressionMode: 'Brotli (br) + Gzip';
  httpProtocol: 'HTTP/3 Ready (Alt-Svc)';
  activeGpuEffects: boolean;
}

const ROCKET_CONFIG_KEY = 'astravex_rocket_config_v1';
const ROCKET_DISK_CACHE_NAME = 'astravex-rocket-disk-v1';

const DEFAULT_ROCKET_CONFIG: RocketPerformanceConfig = {
  diskCache: true,
  hoverPrefetch: true,
  lazyMedia: true,
  deferJs: true,
  compression: true,
  gpuEffects: true,
};

const prefetchedUrlSet = new Set<string>();
const inFlightPrefetches = new Set<string>();
const listeners = new Set<() => void>();

let currentConfig: RocketPerformanceConfig = (() => {
  try {
    const raw = localStorage.getItem(ROCKET_CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_ROCKET_CONFIG, ...JSON.parse(raw) };
    }
  } catch {}
  return { ...DEFAULT_ROCKET_CONFIG };
})();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

export function getRocketConfig(): RocketPerformanceConfig {
  return currentConfig;
}

export function updateRocketConfig(patch: Partial<RocketPerformanceConfig>): RocketPerformanceConfig {
  currentConfig = { ...currentConfig, ...patch };
  try {
    localStorage.setItem(ROCKET_CONFIG_KEY, JSON.stringify(currentConfig));
  } catch {}
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute(
      'data-vortex-gpu-fx',
      currentConfig.gpuEffects ? '1' : '0'
    );
  }
  notifyListeners();
  return currentConfig;
}

export function applySmartPerformanceRocketProfile(isWeakDevice: boolean): RocketPerformanceConfig {
  return updateRocketConfig({
    diskCache: true,
    hoverPrefetch: !isWeakDevice,
    lazyMedia: true,
    deferJs: true,
    compression: true,
    gpuEffects: !isWeakDevice,
  });
}

export function subscribeRocketStats(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function prefetchPageOnHover(rawUrl: string): void {
  if (typeof window === 'undefined' || !currentConfig.hoverPrefetch) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (Boolean((window as any).chrome?.webview)) return;
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return;
  try {
    const parsed = new URL(rawUrl);
    if (/(?:logout|signout|delete|remove|download)/i.test(parsed.pathname + parsed.search)) return;
    const key = parsed.href;
    if (prefetchedUrlSet.has(key) || inFlightPrefetches.has(key)) return;
    if (prefetchedUrlSet.size > 35) {
      const oldest = prefetchedUrlSet.values().next().value;
      if (oldest) prefetchedUrlSet.delete(oldest);
    }
    inFlightPrefetches.add(key);

    fetch(`/api/web-prefetch?url=${encodeURIComponent(key)}`, {
      priority: 'low',
    } as RequestInit)
      .then((res) => {
        if (res.ok) {
          prefetchedUrlSet.add(key);
          notifyListeners();
        }
      })
      .catch(() => {})
      .finally(() => {
        inFlightPrefetches.delete(key);
      });
  } catch {}
}

export async function warmAssetDiskCache(assetUrl: string): Promise<void> {
  if (typeof window === 'undefined' || !currentConfig.diskCache || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(ROCKET_DISK_CACHE_NAME);
    const hit = await cache.match(assetUrl);
    if (!hit) {
      await cache.add(assetUrl);
      notifyListeners();
    }
  } catch {}
}

export async function clearRocketDiskCache(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  let removed = 0;
  try {
    const keys = await window.caches.keys();
    for (const name of keys) {
      if (name.startsWith('astravex-') || name.startsWith('vortex-')) {
        const deleted = await window.caches.delete(name);
        if (deleted) removed++;
      }
    }
    prefetchedUrlSet.clear();
    notifyListeners();
  } catch {}
  return removed;
}

export async function getRocketStatsSnapshot(): Promise<RocketStats> {
  let diskCacheEntries = 0;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const names = await window.caches.keys();
      for (const name of names) {
        if (name.startsWith('astravex-') || name.startsWith('vortex-')) {
          const cache = await window.caches.open(name);
          const reqs = await cache.keys();
          diskCacheEntries += reqs.length;
        }
      }
    } catch {}
  }
  return {
    prefetchedUrls: prefetchedUrlSet.size,
    diskCacheEntries,
    compressionMode: 'Brotli (br) + Gzip',
    httpProtocol: 'HTTP/3 Ready (Alt-Svc)',
    activeGpuEffects: currentConfig.gpuEffects,
  };
}
