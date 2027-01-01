// Hybrid PC-First + API-Coordinated Image Engine
// Lets images load directly over the user's PC connection first (avoiding datacenter blocks),
// seamlessly falls back via /api/web-proxy when hotlink/CORS blocks occur, and syncs host policies with /api/pc/*.

export type PcHostPolicyMode = 'direct' | 'proxy';
export type PcImageOutcome = 'direct-ok' | 'direct-fail' | 'proxy-ok' | 'proxy-fail';

const hostPolicies = new Map<string, PcHostPolicyMode>();
const reportedOutcomes = new Set<string>();
let profileSyncPromise: Promise<void> | null = null;
let cachedPcId = '';

export function setPcImageAssistClientId(pcId: string) {
  if (pcId) cachedPcId = pcId;
}

export function ensurePcImageHostPolicies(): void {
  if (profileSyncPromise || typeof window === 'undefined') return;
  if (Boolean((window as any).chrome?.webview)) return;
  profileSyncPromise = fetch('/api/pc/profile', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data?.pcId && !cachedPcId) {
        cachedPcId = String(data.pcId);
      }
      if (data?.hostPolicies && typeof data.hostPolicies === 'object') {
        for (const [host, mode] of Object.entries(data.hostPolicies)) {
          if (mode === 'direct' || mode === 'proxy') {
            hostPolicies.set(host.toLowerCase(), mode);
          }
        }
      }
    })
    .catch(() => {});
}

export function getHostFromUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000').hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function isRemoteHttpUrl(rawUrl?: string): boolean {
  return Boolean(rawUrl && /^https?:\/\//i.test(rawUrl.trim()));
}

export function buildApiImageProxyUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim();
  if (!isRemoteHttpUrl(clean)) return clean;
  return `/api/web-proxy?url=${encodeURIComponent(clean)}`;
}

export function getInitialPcImagePlan(rawUrl?: string): {
  initialSrc: string;
  mode: PcHostPolicyMode;
  origUrl: string;
  proxyUrl: string;
} {
  const clean = String(rawUrl || '').trim();
  if (!isRemoteHttpUrl(clean)) {
    return { initialSrc: clean, mode: 'direct', origUrl: clean, proxyUrl: clean };
  }
  ensurePcImageHostPolicies();

  const proxyUrl = buildApiImageProxyUrl(clean);
  const host = getHostFromUrl(clean);
  const policy = host ? hostPolicies.get(host) : undefined;
  const cleanPath = clean.split('?')[0].split('#')[0].toLowerCase();
  const forceProxy =
    clean.toLowerCase().startsWith('http://') ||
    cleanPath.endsWith('.svg') ||
    policy === 'proxy';

  return {
    initialSrc: forceProxy ? proxyUrl : clean,
    mode: forceProxy ? 'proxy' : 'direct',
    origUrl: clean,
    proxyUrl,
  };
}

export function reportPcImageOutcome(rawUrl: string, outcome: PcImageOutcome): void {
  if (!isRemoteHttpUrl(rawUrl) || typeof window === 'undefined') return;
  const host = getHostFromUrl(rawUrl);
  if (!host) return;

  if (outcome === 'proxy-ok' || outcome === 'direct-fail') {
    hostPolicies.set(host, 'proxy');
  } else if (outcome === 'direct-ok' || outcome === 'proxy-fail') {
    hostPolicies.set(host, 'direct');
  }

  const dedupeKey = `${host}:${outcome}`;
  if (reportedOutcomes.has(dedupeKey)) return;
  reportedOutcomes.add(dedupeKey);
  if (typeof window !== 'undefined' && Boolean((window as any).chrome?.webview)) return;

  try {
    const payload = JSON.stringify({
      pcId: cachedPcId || undefined,
      host,
      outcome,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/pc/assist-report', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/pc/assist-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {}
}
