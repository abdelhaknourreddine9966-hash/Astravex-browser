export interface WatchInterestEntry {
  videoId?: string;
  title: string;
  channel?: string;
  query?: string;
  keywords: string[];
  watchedAt: number;
}

const STORAGE_KEY = 'vortex_watch_history_v1';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'official',
  'video',
  'youtube',
  'hd',
  '4k',
  '60fps',
  'live',
  'full',
  'new',
  'في',
  'من',
  'على',
  'إلى',
  'عن',
  'مع',
  'هذا',
  'هذه',
  'فيديو',
  'يوتيوب',
  'مباشر',
  'جديد',
  'كامل',
]);

function extractKeywords(text: string): string[] {
  const cleaned = String(text || '')
    .replace(/[|•·\-_/\\()[\]{}:;!?.,،"'`~@#$%^&*+=<>]/g, ' ')
    .trim();
  if (!cleaned) return [];
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t.toLowerCase()));
  return Array.from(new Set(tokens)).slice(0, 6);
}

export function loadWatchHistory(): WatchInterestEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordWatchInterest(input: {
  videoId?: string;
  title?: string;
  channel?: string;
  query?: string;
}): WatchInterestEntry[] {
  const title = String(input.title || input.query || '').trim().slice(0, 140);
  const query = String(input.query || '').trim().slice(0, 80);
  const channel = String(input.channel || '').trim().slice(0, 80);
  if (!title && !query && !channel) return loadWatchHistory();

  const keywords = extractKeywords(`${query} ${title} ${channel}`);
  const entry: WatchInterestEntry = {
    videoId: input.videoId,
    title: title || query || channel,
    channel: channel || undefined,
    query: query || undefined,
    keywords,
    watchedAt: Date.now(),
  };

  const prev = loadWatchHistory();
  const filtered = prev.filter((item) => {
    if (entry.videoId && item.videoId && item.videoId === entry.videoId) return false;
    if (item.title.toLowerCase() === entry.title.toLowerCase()) return false;
    return true;
  });

  const next = [entry, ...filtered].slice(0, 30);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getTopWatchInterests(limit = 3): string[] {
  const items = loadWatchHistory();
  if (items.length === 0) return [];

  const scores = new Map<string, { label: string; score: number }>();
  items.slice(0, 20).forEach((item, idx) => {
    const weight = Math.max(1, 10 - idx * 0.45);
    if (item.query && item.query.length >= 2) {
      const k = item.query.toLowerCase();
      const cur = scores.get(k);
      scores.set(k, { label: item.query, score: (cur?.score || 0) + weight * 1.6 });
    }
    if (item.channel && !/^youtube$/i.test(item.channel)) {
      const k = item.channel.toLowerCase();
      const cur = scores.get(k);
      scores.set(k, { label: item.channel, score: (cur?.score || 0) + weight * 1.1 });
    }
    for (const kw of item.keywords.slice(0, 3)) {
      const k = kw.toLowerCase();
      const cur = scores.get(k);
      scores.set(k, { label: kw, score: (cur?.score || 0) + weight * 0.8 });
    }
  });

  return Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.label);
}
