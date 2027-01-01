import { AppLanguage } from '../types';

export interface NetCreditsState {
  used: number;
  remaining: number;
  max: number;
  resetAt: number;
}

export const MAX_NET_CREDITS = 45;
const STORAGE_KEY = 'astravex_net_credits_v1';
const CLIENT_ID_KEY = 'astravex_net_client_id_v1';

export function getOrCreateNetClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated = `ax-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return 'ax-browser-client';
  }
}

export function loadLocalNetCredits(): NetCreditsState {
  const now = Date.now();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NetCreditsState>;
      if (
        typeof parsed.used === 'number' &&
        typeof parsed.resetAt === 'number' &&
        now < parsed.resetAt
      ) {
        const max = typeof parsed.max === 'number' && parsed.max > 0 ? parsed.max : MAX_NET_CREDITS;
        const used = Math.max(0, Math.min(max, Math.round(parsed.used)));
        return {
          used,
          remaining: Math.max(0, max - used),
          max,
          resetAt: parsed.resetAt,
        };
      }
    }
  } catch {}
  const fresh: NetCreditsState = {
    used: 0,
    remaining: MAX_NET_CREDITS,
    max: MAX_NET_CREDITS,
    resetAt: now + 10 * 60 * 1000,
  };
  saveLocalNetCredits(fresh);
  return fresh;
}

export function saveLocalNetCredits(next: NetCreditsState): NetCreditsState {
  const normalized: NetCreditsState = {
    used: Math.max(0, Math.min(next.max || MAX_NET_CREDITS, Math.round(next.used))),
    remaining: Math.max(0, Math.min(next.max || MAX_NET_CREDITS, Math.round(next.remaining))),
    max: next.max || MAX_NET_CREDITS,
    resetAt: next.resetAt || Date.now() + 10 * 60 * 1000,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('astravex-net-credits-updated', { detail: normalized }));
  } catch {}
  return normalized;
}

export function applyServerCreditsSnapshot(serverCredits: any): NetCreditsState | null {
  if (!serverCredits || typeof serverCredits !== 'object') return null;
  if (typeof serverCredits.remaining !== 'number' || typeof serverCredits.max !== 'number') return null;
  return saveLocalNetCredits({
    used: Number(serverCredits.used || 0),
    remaining: Number(serverCredits.remaining || 0),
    max: Number(serverCredits.max || MAX_NET_CREDITS),
    resetAt: Number(serverCredits.resetAt || Date.now() + 10 * 60 * 1000),
  });
}

export async function syncServerNetCredits(): Promise<NetCreditsState> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return loadLocalNetCredits();
  }
  try {
    const res = await fetch('/api/ai/credits-status', {
      headers: { 'X-Astravex-Client': getOrCreateNetClientId() },
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      const synced = applyServerCreditsSnapshot(data?.credits);
      if (synced) return synced;
    }
  } catch {}
  return loadLocalNetCredits();
}

export function checkCanUseNetAi(
  isOnline: boolean,
  cost = 1,
  lang: AppLanguage = 'ar'
): { ok: boolean; error?: string; credits: NetCreditsState } {
  const credits = loadLocalNetCredits();
  const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (!isOnline || !browserOnline) {
    return {
      ok: false,
      credits,
      error:
        lang === 'ar'
          ? 'ميزة الذكاء الاصطناعي والرصيد مرتبطة بالإنترنت فقط — اتصل بالشبكة أولاً.'
          : 'AI & Net Credits require an active internet connection.',
    };
  }
  if (credits.remaining < cost) {
    return {
      ok: false,
      credits,
      error:
        lang === 'ar'
          ? `تم بلوغ الحد الأقصى لرصيد الشبكة (${credits.max}/${credits.max}). انتظر قليلاً للتجديد التلقائي.`
          : `Net Credits cap reached (${credits.max}/${credits.max}). Please wait briefly for window reset.`,
    };
  }
  return { ok: true, credits };
}
