export function normalizeVortexInternalUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  const lower = trimmed.toLowerCase().replace(/^\/+/, '').replace(/\s*:\/\/\s*/g, '://');
  const routes: Record<string, string> = {
    'astravex://home': 'astravex://home',
    'astravex/home': 'astravex://home',
    'vortex://home': 'astravex://home',
    'copilot://home': 'astravex://home',
    'vortex/home': 'astravex://home',
    'astravex://ai-labs': 'astravex://ai-labs',
    'astravex/ai-labs': 'astravex://ai-labs',
    'vortex://ai-labs': 'astravex://ai-labs',
    'copilot://ai-labs': 'astravex://ai-labs',
    'vortex/ai-labs': 'astravex://ai-labs',
    'astravex://serpapi': 'astravex://serpapi',
    'astravex/serpapi': 'astravex://serpapi',
    'vortex://serpapi': 'astravex://serpapi',
    'copilot://serpapi': 'astravex://serpapi',
    'vortex/serpapi': 'astravex://serpapi',
    'astravex://plugins': 'astravex://plugins',
    'astravex/plugins': 'astravex://plugins',
    'vortex://plugins': 'astravex://plugins',
    'copilot://plugins': 'astravex://plugins',
    'vortex/plugins': 'astravex://plugins',
    'astravex://bookmarks': 'astravex://bookmarks',
    'astravex/bookmarks': 'astravex://bookmarks',
    'vortex://bookmarks': 'astravex://bookmarks',
    'copilot://bookmarks': 'astravex://bookmarks',
    'vortex/bookmarks': 'astravex://bookmarks',
    'astravex://history': 'astravex://history',
    'astravex/history': 'astravex://history',
    'vortex://history': 'astravex://history',
    'copilot://history': 'astravex://history',
    'vortex/history': 'astravex://history',
    'astravex://downloads': 'astravex://downloads',
    'astravex/downloads': 'astravex://downloads',
    'vortex://downloads': 'astravex://downloads',
    'copilot://downloads': 'astravex://downloads',
    'vortex/downloads': 'astravex://downloads',
    'astravex://settings': 'astravex://settings',
    'astravex://setting': 'astravex://settings',
    'astravex/settings': 'astravex://settings',
    'astravex/setting': 'astravex://settings',
    'vortex://settings': 'astravex://settings',
    'vortex://setting': 'astravex://settings',
    'copilot://settings': 'astravex://settings',
    'vortex/settings': 'astravex://settings',
    'vortex/setting': 'astravex://settings',
    'astravex://flags': 'astravex://flags',
    'astravex/flags': 'astravex://flags',
    'vortex://flags': 'astravex://flags',
    'vortex/flags': 'astravex://flags',
    'astravex://games': 'astravex://home',
    'astravex/games': 'astravex://home',
    'vortex://games': 'astravex://home',
    'vortex/games': 'astravex://home',
    'astravex://cloud-gaming': 'astravex://home',
    'astravex/cloud-gaming': 'astravex://home',
    'astravex://cloud': 'astravex://home',
    'astravex/cloud': 'astravex://home',
    'vortex://cloud-gaming': 'astravex://home',
    'vortex/cloud-gaming': 'astravex://home',
    'vortex://cloud': 'astravex://home',
    'vortex/cloud': 'astravex://home',
    'astravex://videos': 'astravex://home',
    'astravex/videos': 'astravex://home',
    'astravex://video': 'astravex://home',
    'astravex/video': 'astravex://home',
    'vortex://videos': 'astravex://home',
    'vortex/videos': 'astravex://home',
    'vortex://video': 'astravex://home',
    'vortex/video': 'astravex://home',
    'astravex://message': 'astravex://message',
    'astravex://messages': 'astravex://message',
    'astravex/message': 'astravex://message',
    'astravex/messages': 'astravex://message',
    'vortex://message': 'astravex://message',
    'vortex://messages': 'astravex://message',
    'vortex/message': 'astravex://message',
    'vortex/messages': 'astravex://message',
    'astravex://code': 'astravex://home',
    'astravex/code': 'astravex://home',
    'astravex://ide': 'astravex://home',
    'vortex://code': 'astravex://home',
    'vortex/code': 'astravex://home',
    'vortex://ide': 'astravex://home',
    'astravex://themes': 'astravex://customize',
    'astravex/themes': 'astravex://customize',
    'vortex://themes': 'astravex://customize',
    'vortex/themes': 'astravex://customize',
    'astravex://customize': 'astravex://customize',
    'astravex/customize': 'astravex://customize',
    'astravex://studio': 'astravex://customize',
    'astravex/studio': 'astravex://customize',
    'astravex://design': 'astravex://customize',
    'astravex://news': 'astravex://news',
    'astravex/news': 'astravex://news',
    'vortex://news': 'astravex://news',
    'vortex/news': 'astravex://news',
    'astravex://login': 'https://astravex.login.com',
    'astravex/login': 'https://astravex.login.com',
    'astravex.login.com': 'https://astravex.login.com',
    'https://astravex.login.com': 'https://astravex.login.com',
    'http://astravex.login.com': 'https://astravex.login.com',
    'astravexlogin.com': 'https://astravex.login.com',
    'https://astravexlogin.com': 'https://astravex.login.com',
    'astravex.com': 'https://astravex.login.com',
    'https://astravex.com': 'https://astravex.login.com',
    'astravex://cods': 'https://astravex.cods',
    'astravex/cods': 'https://astravex.cods',
    'astravex.cods': 'https://astravex.cods',
    'https://astravex.cods': 'https://astravex.cods',
    'http://astravex.cods': 'https://astravex.cods',
    'astravex://ad': 'astravex://ad',
    'astravex/ad': 'astravex://ad',
    'vortex://ad': 'astravex://ad',
    'astravex://promo': 'astravex://ad',
  };
  const strippedTrailing = lower.replace(/\/+$/, '');
  return routes[strippedTrailing] || null;
}

export function isLocalFileLink(rawInput: string): boolean {
  const raw = String(rawInput || '').trim();
  if (!raw) return false;
  if (/^file:\/\//i.test(raw)) return true;
  if (/^file:\/(?!\/)/i.test(raw)) return true;
  if (/^[a-zA-Z]:[\\/][^\r\n]*$/.test(raw)) return true;
  if (/^\\\\[^\\/\r\n]+\\[^\r\n]*$/.test(raw)) return true;
  if (/^(?:~\/|\/(?:Users|home|tmp|var|etc|opt|mnt|media|storage|sdcard)\/)[^\r\n]*$/i.test(raw)) return true;
  return false;
}

export function normalizeLocalFileUrl(rawInput: string): string {
  const raw = String(rawInput || '').trim();
  if (!raw) return '';
  if (/^file:\/\//i.test(raw)) {
    return raw.replace(/\\/g, '/');
  }
  if (/^file:\/(?!\/)/i.test(raw)) {
    return `file:///${raw.slice('file:/'.length).replace(/^\/+/, '').replace(/\\/g, '/')}`;
  }
  if (/^[a-zA-Z]:[\\/]/.test(raw)) {
    return `file:///${raw.replace(/\\/g, '/')}`;
  }
  if (/^\\\\/.test(raw)) {
    return `file:${raw.replace(/\\/g, '/')}`;
  }
  if (raw.startsWith('/')) {
    return `file://${raw}`;
  }
  if (raw.startsWith('~/')) {
    return `file:///${raw}`;
  }
  return raw;
}

export function getLocalFileDisplayName(fileUrl: string): string {
  const normalized = String(fileUrl || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const seg = normalized.split('/').pop() || normalized;
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

export function normalizeNavigableUrl(rawInput: string): string {
  const raw = String(rawInput || '').trim();
  if (!raw) return '';
  const internal = normalizeVortexInternalUrl(raw);
  if (internal) return internal;
  if (isLocalFileLink(raw)) return normalizeLocalFileUrl(raw);
  if (/^(?:blob:|data:|about:|view-source:|ftp:|mailto:|tel:)/i.test(raw)) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^(?:localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[0-1])\.\d+\.\d+|\[[0-9a-f:]+\])(?::\d{1,5})?(?:[/?#]|$)/i.test(raw)) {
    return `http://${raw}`;
  }
  if (/^[a-z0-9-]+(?:\.local|\.lan|\.internal)(?::\d{1,5})?(?:[/?#]|$)/i.test(raw)) {
    return `http://${raw}`;
  }
  return `https://${raw}`;
}

export function looksLikeNavigableUrl(rawInput: string): boolean {
  const raw = String(rawInput || '').trim();
  if (!raw) return false;
  if (normalizeVortexInternalUrl(raw)) return true;
  if (isLocalFileLink(raw)) return true;
  if (/^(?:blob:|data:|about:|view-source:|ftp:|mailto:|tel:)/i.test(raw)) return true;
  if (/\s/.test(raw)) return false;
  if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(raw)) return true;
  if (/^www\.[^\s]+\.[\p{L}0-9-]{2,}/iu.test(raw)) return true;
  // Support any domain including new/long TLDs, punycode (xn--), and Unicode/Arabic IDN domains
  if (/^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:xn--[a-z0-9-]+|[\p{L}]{2,63})(?::\d{1,5})?(?:[/?#][^\s]*)?$/iu.test(raw)) {
    return true;
  }
  // Support localhost:port, IPv4:port, IPv6:port, or intranet hostnames (.local/.lan/host:port)
  if (/^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:]+\])(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(raw)) {
    return true;
  }
  if (/^[a-z0-9-]+(?::\d{1,5})(?:[/?#][^\s]*)?$/i.test(raw)) {
    return true;
  }
  if (/^[a-z0-9-]+(?:\.local|\.lan|\.internal)(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(raw)) {
    return true;
  }
  return false;
}

export function isCompleteExplicitUrlForAutoNav(rawInput: string): boolean {
  const raw = String(rawInput || '').trim();
  if (!raw) return false;
  if (normalizeVortexInternalUrl(raw)) return true;
  if (/^file:\/\/\/.+$/i.test(raw)) return true;
  if (/\s/.test(raw)) return false;
  // Trigger auto-navigation when scheme + domain + valid TLD (incl. new/IDN/punycode TLDs) is present
  if (/^https?:\/\/(?:[\p{L}\p{N}-]+\.)+(?:xn--[a-z0-9-]+|[\p{L}]{2,63})(?::\d{1,5})?(?:[/?#][^\s]*)?$/iu.test(raw)) {
    return true;
  }
  if (/^https?:\/\/(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|\[[0-9a-f:]+\])(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(raw)) {
    return true;
  }
  if (/^www\.(?:[\p{L}\p{N}-]+\.)+(?:xn--[a-z0-9-]+|[\p{L}]{2,63})(?:[/?#][^\s]*)?$/iu.test(raw)) {
    return true;
  }
  if (/^(?:youtu\.be\/[a-z0-9_-]{6,}|(?:m\.)?youtube\.com\/(?:watch\?v=|shorts\/)[a-z0-9_-]{6,})/i.test(raw)) {
    return true;
  }
  return false;
}
