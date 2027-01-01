import crypto from 'node:crypto';

export const ASTRAVEX_WEBCORE_NAME = 'Mozilla Gecko · Astravex Engine';
export const ASTRAVEX_WEBCORE_ARCH =
  'Mozilla Gecko · WebRender GPU · SpiderMonkey JIT · Fission Isolation · HTTP/3 QUIC · APZ Scroll';
export const ASTRAVEX_WEBCORE_VERSION = '2.0.0';

let activeFirefoxVersion = '162.0.2';
let activeChromiumVersion = '146.0.7680.80';

export function getActiveFirefoxVersion(): string {
  return activeFirefoxVersion;
}

export function setActiveFirefoxVersion(raw: unknown): string {
  if (typeof raw === 'string') {
    const cleaned = raw.trim();
    if (/^\d{2,3}\.\d+(?:\.\d+)?$/.test(cleaned)) {
      activeFirefoxVersion = cleaned;
    }
  }
  return activeFirefoxVersion;
}

export function getActiveChromiumVersion(): string {
  return activeChromiumVersion;
}

export function setActiveChromiumVersion(raw: unknown): string {
  if (typeof raw === 'string') {
    const cleaned = raw.trim();
    if (/^\d{2,3}\.\d+\.\d+\.\d+$/.test(cleaned)) {
      activeChromiumVersion = cleaned;
    }
  }
  return activeChromiumVersion;
}

export function buildGeckoDesktopUa(version = activeFirefoxVersion): string {
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${version}) Gecko/20100101 Firefox/${version}`;
}

export function buildGeckoMobileUa(version = activeFirefoxVersion): string {
  return `Mozilla/5.0 (Android 16; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
}

export function buildChromiumDesktopUa(version = activeChromiumVersion): string {
  const major = String(version || '146').split('.')[0] || '146';
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}

export function buildChromiumMobileUa(version = activeChromiumVersion): string {
  const major = String(version || '146').split('.')[0] || '146';
  return `Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Mobile Safari/537.36`;
}

// Default desktop UA now uses Mozilla Gecko / Firefox (auto-synced with Mozilla product-details API)
export const WEBCORE_STANDARD_FETCH_UA =
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:162.0.2) Gecko/20100101 Firefox/162.0.2`;

export const WEBCORE_NATIVE_ENGINE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 AstravexWebCore/2.0.0';

export const WEBCORE_MOBILE_FETCH_UA =
  `Mozilla/5.0 (Android 16; Mobile; rv:162.0.2) Gecko/162.0.2 Firefox/162.0.2`;

export type WebCoreIdentityMode = 'gecko' | 'chromium' | 'auto_native' | 'webcore' | 'custom';

export interface WebCoreIdentityProfile {
  mode: WebCoreIdentityMode;
  userAgent: string;
  platform: string;
  vendor: string;
  engineLabel: string;
  acceptLanguage: string;
  locale: string;
  selfBuild: boolean;
}

export interface WebCoreCodeNodeSummary {
  tag: string;
  id?: string;
  className?: string;
  summary?: string;
}

export interface WebCoreCodeParseResult {
  url: string;
  doctype: string;
  charset: string;
  lang: string;
  dir: string;
  title: string;
  description: string;
  canonicalUrl: string;
  viewport: string;
  faviconUrl: string;
  domBytes: number;
  metrics: {
    totalTags: number;
    stylesheets: number;
    inlineStyleBytes: number;
    scripts: number;
    externalScripts: number;
    inlineScriptBytes: number;
    iframes: number;
    forms: number;
    links: number;
    images: number;
    media: number;
  };
  detectedStack: string[];
  headings: Array<{ tag: string; text: string }>;
  externalScripts: string[];
  externalStylesheets: string[];
  linksSample: Array<{ text: string; href: string }>;
  imagesSample: Array<{ src: string; alt?: string }>;
  astOutline: WebCoreCodeNodeSummary[];
  codePreview: string;
}

export function sanitizeWebCoreUa(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').trim();
  if (!cleaned || cleaned.length > 320) return undefined;
  return cleaned;
}

export function sanitizeWebCoreField(raw: unknown, maxLen = 96): string | undefined {
  if (typeof raw !== 'string') return undefined;
  return raw.replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').trim().slice(0, maxLen);
}

/**
 * AstravexUrlResolver:
 * Unwraps nested proxy/redirector URLs and normalizes comparable URLs.
 */
export const AstravexUrlResolver = {
  unwrap(raw: string, localOrigin = 'http://localhost:3000'): string {
    const trimmed = String(raw || '').replace(/[\r\n\x00-\x1f]/g, '').trim();
    if (!trimmed) return '';
    try {
      let parsed = new URL(trimmed, localOrigin);
      if (parsed.pathname === '/api/web-render' || parsed.pathname === '/api/proxy') {
        const inner = parsed.searchParams.get('url');
        if (inner && /^https?:\/\//i.test(inner)) {
          parsed = new URL(inner);
        }
      }
      if (/(?:^|\.)google\.[a-z.]+$/i.test(parsed.hostname) && /^\/url$/i.test(parsed.pathname)) {
        const dest = parsed.searchParams.get('q') || parsed.searchParams.get('url');
        if (dest && /^https?:\/\//i.test(dest)) return dest;
      }
      if (parsed.origin !== localOrigin && /^https?:$/i.test(parsed.protocol)) {
        return parsed.href;
      }
    } catch {
      // keep raw
    }
    return trimmed;
  },

  normalizeComparable(raw: string): string {
    const trimmed = String(raw || '').trim();
    try {
      const u = new URL(trimmed);
      const cleanPath = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
      return `${u.protocol}//${u.host.toLowerCase()}${cleanPath}${u.search}${u.hash}`;
    } catch {
      return trimmed;
    }
  },
};

function decodeHtmlEntities(input: string): string {
  return String(input || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readAttr(attrBlock: string, attrName: string): string {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = attrBlock.match(re);
  return decodeHtmlEntities(m?.[1] ?? m?.[2] ?? m?.[3] ?? '');
}

/**
 * AstravexHtmlCodeParser:
 * Built-from-scratch lexical HTML/CSS/JS scanner that reads webpage source code
 * and outputs structural metrics, script/style links, detected stack, headings, and DOM outline.
 */
export const AstravexHtmlCodeParser = {
  parse(htmlInput: string, baseUrl: string): WebCoreCodeParseResult {
    const html = String(htmlInput || '');
    const domBytes = Buffer.byteLength(html, 'utf8');

    const doctypeMatch = html.match(/<!doctype\s+([^>]+)>/i);
    const doctype = doctypeMatch ? `<!DOCTYPE ${doctypeMatch[1].trim()}>` : 'html5 (implicit)';

    const htmlTagMatch = html.match(/<html\b([^>]*)>/i);
    const htmlAttrs = htmlTagMatch?.[1] || '';
    const lang = readAttr(htmlAttrs, 'lang') || 'auto';
    const dir = readAttr(htmlAttrs, 'dir') || (/[\u0600-\u06FF]/.test(html.slice(0, 6000)) ? 'rtl' : 'ltr');

    const charsetMatch = html.match(/<meta[^>]+charset\s*=\s*["']?([a-zA-Z0-9._-]+)["']?/i);
    const charset = charsetMatch?.[1]?.toLowerCase() || 'utf-8';

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    let host = 'website';
    try {
      host = new URL(baseUrl).hostname;
    } catch {}
    const title = decodeHtmlEntities(titleMatch?.[1] || '') || host;

    let description = '';
    let viewport = '';
    let canonicalUrl = '';
    let faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;

    const metaMatches = html.matchAll(/<meta\b([^>]*)>/gi);
    for (const m of metaMatches) {
      const attrs = m[1] || '';
      const name = (readAttr(attrs, 'name') || readAttr(attrs, 'property')).toLowerCase();
      const content = readAttr(attrs, 'content');
      if (!content) continue;
      if ((name === 'description' || name === 'og:description') && !description) {
        description = content.slice(0, 280);
      } else if (name === 'viewport' && !viewport) {
        viewport = content.slice(0, 120);
      }
    }

    const externalStylesheets: string[] = [];
    let stylesheets = 0;
    const linkMatches = html.matchAll(/<link\b([^>]*)>/gi);
    for (const m of linkMatches) {
      const attrs = m[1] || '';
      const rel = readAttr(attrs, 'rel').toLowerCase();
      const href = readAttr(attrs, 'href');
      if (!href) continue;
      let absHref = href;
      try {
        absHref = new URL(href, baseUrl).href;
      } catch {}
      if (rel.includes('stylesheet')) {
        stylesheets++;
        if (externalStylesheets.length < 25) externalStylesheets.push(absHref);
      } else if (rel === 'canonical' && !canonicalUrl) {
        canonicalUrl = absHref;
      } else if (rel.includes('icon')) {
        faviconUrl = absHref;
      }
    }

    let inlineStyleBytes = 0;
    const styleBlocks = html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
    for (const m of styleBlocks) {
      stylesheets++;
      inlineStyleBytes += Buffer.byteLength(m[1] || '', 'utf8');
    }

    const externalScripts: string[] = [];
    let scripts = 0;
    let inlineScriptBytes = 0;
    const scriptMatches = html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi);
    for (const m of scriptMatches) {
      scripts++;
      const attrs = m[1] || '';
      const src = readAttr(attrs, 'src');
      if (src) {
        let absSrc = src;
        try {
          absSrc = new URL(src, baseUrl).href;
        } catch {}
        if (externalScripts.length < 25) externalScripts.push(absSrc);
      } else {
        inlineScriptBytes += Buffer.byteLength(m[2] || '', 'utf8');
      }
    }

    const headings: Array<{ tag: string; text: string }> = [];
    const headingMatches = html.matchAll(/<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi);
    for (const m of headingMatches) {
      const cleanTxt = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, ' '));
      if (cleanTxt && headings.length < 18) {
        headings.push({ tag: m[1].toLowerCase(), text: cleanTxt.slice(0, 140) });
      }
    }

    const linksSample: Array<{ text: string; href: string }> = [];
    let links = 0;
    const anchorMatches = html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi);
    for (const m of anchorMatches) {
      links++;
      if (linksSample.length < 24) {
        const href = readAttr(m[1] || '', 'href');
        const text = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, ' '));
        if (href && !href.startsWith('javascript:')) {
          let absHref = href;
          try {
            absHref = new URL(href, baseUrl).href;
          } catch {}
          linksSample.push({ text: (text || absHref).slice(0, 90), href: absHref });
        }
      }
    }

    // Fast structural token scanner for total tags, images, & outline
    let totalTags = 0;
    let iframes = 0;
    let forms = 0;
    let images = 0;
    let media = 0;
    const imagesSample: Array<{ src: string; alt?: string }> = [];
    const seenImageSrcs = new Set<string>();
    const addSampleImage = (rawRef: string, alt?: string) => {
      if (imagesSample.length >= 48) return;
      const cleaned = decodeHtmlEntities(String(rawRef || '')).trim();
      if (!cleaned || cleaned.startsWith('data:image/gif;base64,R0lGOD') || cleaned.startsWith('#') || cleaned.startsWith('javascript:')) return;
      let resolved = cleaned;
      if (!cleaned.startsWith('data:')) {
        try {
          const u = new URL(cleaned, baseUrl);
          if (!/^https?:$/i.test(u.protocol)) return;
          resolved = u.href;
        } catch {
          return;
        }
      }
      if (seenImageSrcs.has(resolved)) return;
      seenImageSrcs.add(resolved);
      imagesSample.push({
        src: resolved,
        alt: alt ? alt.slice(0, 100) : undefined,
      });
    };

    for (const m of html.matchAll(/<meta\b([^>]*)>/gi)) {
      const attrs = m[1] || '';
      const prop = (readAttr(attrs, 'property') || readAttr(attrs, 'name')).toLowerCase();
      if (prop === 'og:image' || prop === 'og:image:secure_url' || prop === 'twitter:image' || prop === 'twitter:image:src') {
        const content = readAttr(attrs, 'content');
        if (content) addSampleImage(content, prop);
      }
    }

    const astOutline: WebCoreCodeNodeSummary[] = [];
    const interestingOutlineTags = new Set([
      'html',
      'head',
      'body',
      'header',
      'nav',
      'main',
      'aside',
      'section',
      'article',
      'footer',
      'form',
      'video',
      'canvas',
      'iframe',
    ]);

    const tagRegex = /<([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*)>/g;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = tagRegex.exec(html)) !== null) {
      totalTags++;
      const tName = tagMatch[1].toLowerCase();
      const attrs = tagMatch[2] || '';
      if (tName === 'img') {
        images++;
        if (imagesSample.length < 48) {
          const alt = readAttr(attrs, 'alt');
          const imgCandidates = [
            readAttr(attrs, 'data-src'),
            readAttr(attrs, 'data-original'),
            readAttr(attrs, 'data-lazy-src'),
            readAttr(attrs, 'data-lazy'),
            readAttr(attrs, 'data-thumb'),
            readAttr(attrs, 'data-image'),
            readAttr(attrs, 'data-url'),
            readAttr(attrs, 'data-bgsrc'),
            readAttr(attrs, 'data-hi-res-src'),
            readAttr(attrs, 'src'),
          ];
          let picked = '';
          for (const cand of imgCandidates) {
            if (!cand) continue;
            if (cand.startsWith('data:') && imgCandidates.some((x) => x && !x.startsWith('data:'))) continue;
            picked = cand;
            break;
          }
          if (!picked) {
            const srcset = readAttr(attrs, 'data-srcset') || readAttr(attrs, 'srcset');
            if (srcset) {
              const firstPart = srcset.split(',')[0]?.trim().split(/\s+/)[0] || '';
              if (firstPart) picked = firstPart;
            }
          }
          if (picked) addSampleImage(picked, alt);
        }
      } else if (tName === 'source') {
        if (imagesSample.length < 48) {
          const ss = readAttr(attrs, 'data-srcset') || readAttr(attrs, 'srcset');
          if (ss) {
            const firstPart = ss.split(',')[0]?.trim().split(/\s+/)[0] || '';
            if (firstPart && /\.(?:png|jpe?g|webp|avif|gif|svg)/i.test(firstPart)) {
              addSampleImage(firstPart);
            }
          }
        }
      } else if (tName === 'iframe') iframes++;
      else if (tName === 'form') forms++;
      else if (tName === 'video' || tName === 'audio') media++;

      if (imagesSample.length < 48 && /url\(/i.test(attrs)) {
        const bgMatch = attrs.match(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/i);
        if (bgMatch?.[1]) addSampleImage(bgMatch[1]);
      }

      if (interestingOutlineTags.has(tName) && astOutline.length < 40) {
        const id = readAttr(attrs, 'id') || undefined;
        const cls = readAttr(attrs, 'class') || undefined;
        astOutline.push({
          tag: tName,
          id,
          className: cls ? cls.split(/\s+/).slice(0, 3).join(' ') : undefined,
        });
      }
    }

    const detectedStack: string[] = [];
    const sampleHead = html.slice(0, 120_000);
    if (/__NEXT_DATA__|\/_next\/static\//i.test(sampleHead)) detectedStack.push('Next.js / React');
    else if (/data-reactroot|react-dom|__REACT_DEVTOOLS/i.test(sampleHead)) detectedStack.push('React');
    if (/__NUXT__|\/_nuxt\//i.test(sampleHead)) detectedStack.push('Nuxt / Vue');
    else if (/data-v-[a-f0-9]+|vue(?:\.runtime)?(?:\.min)?\.js/i.test(sampleHead)) detectedStack.push('Vue.js');
    if (/ng-version=|ng-app/i.test(sampleHead)) detectedStack.push('Angular');
    if (/svelte-|__sveltekit/i.test(sampleHead)) detectedStack.push('SvelteKit');
    if (/astro-island|data-astro-/i.test(sampleHead)) detectedStack.push('Astro');
    if (/\/@vite\/client|vite\/modulepreload/i.test(sampleHead)) detectedStack.push('Vite');
    if (/\btype\s*=\s*["']module["']/i.test(sampleHead)) detectedStack.push('ES Modules');
    if (/tailwindcss|tw-[a-z]+/i.test(sampleHead)) detectedStack.push('Tailwind CSS');
    if (/bootstrap(?:\.min)?\.(?:css|js)/i.test(sampleHead)) detectedStack.push('Bootstrap');
    if (/navigator\.gpu|webgpu/i.test(sampleHead)) detectedStack.push('WebGPU');
    if (/three(?:\.min)?\.js|webgl/i.test(sampleHead)) detectedStack.push('WebGL / 3D');
    if (/\.wasm\b|WebAssembly/i.test(sampleHead)) detectedStack.push('WebAssembly');
    if (/serviceWorker\.register/i.test(sampleHead)) detectedStack.push('PWA / Service Worker');
    if (/ytcfg|ytd-app|player_api/i.test(sampleHead)) detectedStack.push('YouTube SPA / MediaSource');
    if (/wp-content|wp-includes/i.test(sampleHead)) detectedStack.push('WordPress');
    if (detectedStack.length === 0) detectedStack.push('Standard HTML5 / DOM');

    return {
      url: baseUrl,
      doctype,
      charset,
      lang,
      dir,
      title,
      description,
      canonicalUrl,
      viewport,
      faviconUrl,
      domBytes,
      metrics: {
        totalTags,
        stylesheets,
        inlineStyleBytes,
        scripts,
        externalScripts: externalScripts.length,
        inlineScriptBytes,
        iframes,
        forms,
        links,
        images,
        media,
      },
      detectedStack,
      headings,
      externalScripts,
      externalStylesheets,
      linksSample,
      imagesSample,
      astOutline,
      codePreview: html.slice(0, 18_000),
    };
  },
};

export function resolveWebCoreProfile(opts: {
  mode?: string;
  userAgent?: string;
  platform?: string;
  vendor?: string;
  acceptLanguage?: string;
  selfBuild?: boolean;
}): WebCoreIdentityProfile {
  const ua = sanitizeWebCoreUa(opts.userAgent) || '';
  const selfBuild = opts.selfBuild !== false;
  const rawMode = String(opts.mode || '').toLowerCase();
  const isGeckoUa = /Gecko\/\d+|Firefox\/\d+/i.test(ua);
  const mode: WebCoreIdentityMode =
    rawMode === 'chromium' || rawMode === 'chrome' || rawMode === 'blink'
      ? 'chromium'
      : rawMode === 'gecko' || rawMode === 'firefox' || rawMode === 'mozilla' || isGeckoUa
      ? 'gecko'
      : ua
      ? rawMode === 'webcore' || /AstravexWebCore/i.test(ua)
        ? 'webcore'
        : 'custom'
      : rawMode === 'webcore'
      ? 'webcore'
      : rawMode === 'auto_native'
      ? 'auto_native'
      : 'gecko';

  const effectiveUa =
    mode === 'chromium'
      ? ua || buildChromiumDesktopUa(activeChromiumVersion)
      : mode === 'gecko'
      ? ua || buildGeckoDesktopUa(activeFirefoxVersion)
      : mode === 'webcore' && !ua
      ? WEBCORE_NATIVE_ENGINE_UA
      : ua;

  let platform = sanitizeWebCoreField(opts.platform, 48) || '';
  let vendor = opts.vendor !== undefined ? sanitizeWebCoreField(opts.vendor, 64) || '' : '';
  let acceptLanguage = sanitizeWebCoreField(opts.acceptLanguage, 120) || 'ar,en-US;q=0.9,en;q=0.8';

  if (mode !== 'auto_native') {
    if (!platform) {
      if (/Linux|Android/i.test(effectiveUa)) platform = 'Linux x86_64';
      else if (/Macintosh|Mac OS X/i.test(effectiveUa)) platform = 'MacIntel';
      else platform = 'Win32';
    }
    if (mode === 'gecko') {
      // Real Mozilla Firefox always exposes an empty navigator.vendor string
      vendor = '';
    } else if (mode === 'chromium') {
      vendor = vendor || 'Google Inc.';
    } else if (!vendor) {
      vendor = mode === 'webcore' ? 'Astravex WebCore' : 'Astravex Standard';
    }
  }

  const engineLabel =
    mode === 'chromium'
      ? `Chromium Blink/V8 · ${activeChromiumVersion}`
      : mode === 'gecko'
      ? `Mozilla Gecko · Firefox ${activeFirefoxVersion}`
      : mode === 'auto_native'
      ? 'Astravex WebCore v2.0 (Auto Native)'
      : mode === 'webcore'
      ? 'Astravex WebCore v2.0 Native'
      : 'Astravex WebCore v2.0 (Custom Identity)';

  const locale = (acceptLanguage.split(',')[0] || 'en-US').trim() || 'en-US';
  return {
    mode,
    userAgent: effectiveUa,
    platform,
    vendor,
    engineLabel,
    acceptLanguage,
    locale,
    selfBuild,
  };
}

export function compileAstravexWebCoreRuntime(
  profile: WebCoreIdentityProfile,
  flags?: {
    gpuCompositor?: boolean;
    kineticScroll?: boolean;
    frameIsolation?: boolean;
    jsSandbox?: boolean;
    htmlCodeParser?: boolean;
    trackerShield?: boolean;
  }
) {
  const isAutoNative = profile.mode === 'auto_native' && !profile.userAgent.trim();

  const isGecko = profile.mode === 'gecko';
  const isChromium = profile.mode === 'chromium';
  const navSection = isAutoNative
    ? `  // Auto Native mode: native host navigator identity preserved with WebCore telemetry.`
    : `  function bindNav(k, v, allowEmpty) {
    if (!allowEmpty && !v) return;
    try { Object.defineProperty(root.navigator, k, { get: function () { return v; }, configurable: true, enumerable: true }); } catch (e) {}
  }
  bindNav('userAgent', CORE.userAgent, false);
  bindNav('platform', CORE.platform, false);
  bindNav('vendor', CORE.vendor, ${isGecko ? 'true' : 'false'});
  bindNav('language', CORE.locale, false);${isGecko ? `\n  bindNav('productSub', '20100101', false);\n  bindNav('buildID', '20181001000000', false);` : ''}`;

  const generatedCode = `/* ${profile.engineLabel} (Astravex Engine v${ASTRAVEX_WEBCORE_VERSION}) */
(function (root) {
  'use strict';
  var CORE = ${JSON.stringify(
    {
      name: profile.engineLabel,
      version: isChromium ? activeChromiumVersion : isGecko ? activeFirefoxVersion : ASTRAVEX_WEBCORE_VERSION,
      mode: profile.mode,
      userAgent: profile.userAgent || '(native-browser)',
      platform: profile.platform || '(native)',
      vendor: isChromium ? profile.vendor || 'Google Inc.' : isGecko ? '' : profile.vendor || 'Astravex WebCore',
      locale: profile.locale,
      acceptLanguage: profile.acceptLanguage,
      chromiumServices: {
        statusApi: '/api/chromium/status',
        chromeWebStoreApi: '/api/extensions/store',
        desktopLauncher: '/api/electron-desktop-package',
        webview2RuntimeUrl: 'https://go.microsoft.com/fwlink/p/?LinkId=2124703',
      },
      mozillaServices: {
        versionsApi: '/api/firefox/versions',
        statusApi: '/api/firefox/status',
        addonsApi: '/api/extensions/mozilla',
        themesApi: '/api/themes/mozilla',
        mdnSearchApi: '/api/firefox/mdn-search',
        desktopLauncher: '/api/firefox/desktop-package',
      },
      subsystems: {
        htmlCodeParser: flags?.htmlCodeParser !== false,
        gpuCompositor: flags?.gpuCompositor !== false,
        kineticScroll: flags?.kineticScroll !== false,
        frameIsolation: flags?.frameIsolation !== false,
        jsSandbox: flags?.jsSandbox !== false,
        trackerShield: flags?.trackerShield !== false,
      },
      selfBuild: profile.selfBuild,
    },
    null,
    2
  )};
${navSection}
  root.__ASTRAVEX_WEBCORE__ = {
    engine: CORE.name,
    version: CORE.version,
    mode: CORE.mode,
    chromiumServices: CORE.chromiumServices,
    mozillaServices: CORE.mozillaServices,
    subsystems: CORE.subsystems,
    transport: { http3Quic: true, brotli: true, zstd: true, v8FastJson: true },
    getHostRuntime: function () {
      return root.chrome && root.chrome.webview ? 'webview2' : root.AstravexElectron ? 'electron' : 'web';
    },
    getMemorySnapshot: function () {
      var mem = root.performance && root.performance.memory;
      if (!mem) return null;
      return {
        usedMB: Math.round((mem.usedJSHeapSize || 0) / 1048576),
        totalMB: Math.round((mem.totalJSHeapSize || 0) / 1048576),
        limitMB: Math.round((mem.jsHeapSizeLimit || 0) / 1048576)
      };
    },
    inspectDomSummary: function () {
      var doc = root.document;
      if (!doc) return null;
      return {
        url: root.location.href,
        title: doc.title,
        nodes: doc.querySelectorAll('*').length,
        scripts: doc.scripts.length,
        stylesheets: doc.styleSheets.length,
        images: doc.images.length,
        scrollY: root.scrollY || 0,
        host: root.__ASTRAVEX_WEBCORE__.getHostRuntime()
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);`;

  const buildHash = `wc-${crypto.createHash('sha1').update(generatedCode).digest('hex').slice(0, 10)}`;
  return {
    ok: true,
    engineLabel: profile.engineLabel,
    buildHash,
    linkedFields: profile,
    generatedCode,
    lineCount: generatedCode.split('\n').length,
    compiledAt: Date.now(),
  };
}

export function getWebCoreRequestHeaders(
  desktopMode = true,
  customUa?: string,
  acceptLanguageOverride?: string,
  reqUserAgent?: string,
  engineFamily: 'gecko' | 'webcore' | 'chromium' = 'gecko'
): Record<string, string> {
  const safeCustom = sanitizeWebCoreUa(customUa);
  const cleanIncoming = sanitizeWebCoreUa(reqUserAgent);
  const acceptLanguage =
    typeof acceptLanguageOverride === 'string' && acceptLanguageOverride.trim()
      ? acceptLanguageOverride.replace(/[\r\n\x00-\x1f]/g, '').trim().slice(0, 120)
      : 'ar,en-US;q=0.9,en;q=0.8';

  const defaultDesktopUa =
    engineFamily === 'gecko'
      ? buildGeckoDesktopUa(activeFirefoxVersion)
      : engineFamily === 'chromium'
      ? buildChromiumDesktopUa(activeChromiumVersion)
      : cleanIncoming && !/Mobile|Android|iPhone|iPad|iPod/i.test(cleanIncoming)
      ? cleanIncoming
      : buildChromiumDesktopUa(activeChromiumVersion);
  const defaultMobileUa =
    engineFamily === 'gecko'
      ? buildGeckoMobileUa(activeFirefoxVersion)
      : engineFamily === 'chromium'
      ? buildChromiumMobileUa(activeChromiumVersion)
      : cleanIncoming && /Mobile|Android|iPhone|iPad|iPod/i.test(cleanIncoming)
      ? cleanIncoming
      : buildChromiumMobileUa(activeChromiumVersion);

  const activeUa = safeCustom || (desktopMode ? defaultDesktopUa : defaultMobileUa);
  const isFirefoxUa = /Firefox\/\d+|Gecko\/\d+/i.test(activeUa);

  if (isFirefoxUa) {
    // Real Mozilla Firefox does NOT emit Chromium Sec-CH-UA client hints; omit them to stay authentic.
    return {
      'User-Agent': activeUa,
      'Accept-Language': acceptLanguage,
      'Accept-Encoding': 'gzip, deflate, br',
      'Upgrade-Insecure-Requests': '1',
      'DNT': '1',
      'Sec-GPC': '1',
    };
  }

  const chromeMajorMatch = activeUa.match(/Chrome\/(\d+)/i);
  const chromeMajor = chromeMajorMatch ? chromeMajorMatch[1] : '146';

  return {
    'User-Agent': activeUa,
    'Accept-Language': acceptLanguage,
    'Accept-Encoding': 'gzip, deflate, br',
    'Upgrade-Insecure-Requests': '1',
    'Sec-CH-UA': `"Chromium";v="${chromeMajor}", "Not(A:Brand";v="24", "Google Chrome";v="${chromeMajor}"`,
    'Sec-CH-UA-Mobile': desktopMode ? '?0' : '?1',
    'Sec-CH-UA-Platform': desktopMode ? '"Windows"' : '"Android"',
  };
}
