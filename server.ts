import 'dotenv/config';
import express, { Request, Response } from 'express';
import compression from 'compression';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import dns from 'dns/promises';
import net from 'net';
import crypto from 'crypto';
import http from 'http';
import zlib from 'node:zlib';
import { domainToASCII } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import os from 'node:os';
import vm from 'node:vm';
import { Readable } from 'node:stream';
import { FunctionCallingConfigMode, FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  ASTRAVEX_WEBCORE_ARCH,
  ASTRAVEX_WEBCORE_NAME,
  ASTRAVEX_WEBCORE_VERSION,
  AstravexHtmlCodeParser,
  AstravexUrlResolver,
  WEBCORE_MOBILE_FETCH_UA,
  WEBCORE_NATIVE_ENGINE_UA,
  WEBCORE_STANDARD_FETCH_UA,
  buildChromiumDesktopUa,
  buildGeckoDesktopUa,
  compileAstravexWebCoreRuntime,
  getActiveChromiumVersion,
  getActiveFirefoxVersion,
  getWebCoreRequestHeaders,
  resolveWebCoreProfile,
  sanitizeWebCoreUa,
  setActiveChromiumVersion,
  setActiveFirefoxVersion,
} from './server/astravexWebCore';
import {
  ASTRAVEX_ZERO_TOOLS_CS,
  GITHUB_ACTIONS_WINDOWS_EXE_YML,
  RESTORE_FILE_ICONS_BAT,
  UNINSTALL_ASTRAVEX_BAT,
  ZipEntryItem,
  buildAstravexSetupBat,
  collectBuiltDistEntries,
  getBundledWindowsIcon,
  getPrebundledWebView2Dlls,
} from './server/windowsPackageBuilder';
import {
  buildAndroidPackageEntries,
  buildAndroidSetupSh,
  buildLinuxPackageEntries,
  buildLinuxSetupSh,
  buildMobileInstallerHtml,
  buildMobileRunSh,
} from './server/crossPlatformPackages';
import {
  ANDROID_SDK_CONFIG,
  buildAndroidApkBuilderBat,
  buildAndroidApkBuilderSh,
  buildOrFetchServerApk,
  getAndroidToolchainCapability,
} from './server/androidApkBuilder';
import {
  APPLE_SDK_CONFIG,
  buildIosPackageEntries,
  buildIosSetupSh,
} from './server/appleIosPackage';
import {
  buildLegacy2025Bat,
  buildLegacy2025PackageEntries,
  buildLegacy2025PrototypeHtml,
} from './server/legacy2025Builder';
import {
  buildCopilotAiBat,
  buildCopilotAiPackageEntries,
  buildCopilotAiPrototypeHtml,
} from './server/copilotAiBuilder';

let _sharedGeminiClient: GoogleGenAI | null = null;
let _sharedGeminiTtsClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (!_sharedGeminiClient) {
    _sharedGeminiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return _sharedGeminiClient;
}
function getGeminiTtsClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  if (!_sharedGeminiTtsClient) {
    _sharedGeminiTtsClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return _sharedGeminiTtsClient;
}

const _modelQuotaCooldownUntil = new Map<string, number>();
const _modelOverloadCooldownUntil = new Map<string, number>();
const MODEL_QUOTA_COOLDOWN_FILE = path.resolve(process.cwd(), '.vortex-data', 'model-quota-cooldowns.json');
let _quotaCooldownLoaded = false;
function getGeminiKeyFingerprint(): string {
  const key = process.env.GEMINI_API_KEY || '';
  if (!key) return 'nokey';
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 12);
}
function ensureQuotaCooldownsLoaded(): void {
  if (_quotaCooldownLoaded) return;
  _quotaCooldownLoaded = true;
  try {
    if (!fs.existsSync(MODEL_QUOTA_COOLDOWN_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(MODEL_QUOTA_COOLDOWN_FILE, 'utf8'));
    if (!raw || raw.keyHash !== getGeminiKeyFingerprint() || !raw.models || typeof raw.models !== 'object') return;
    const now = Date.now();
    for (const [m, until] of Object.entries(raw.models as Record<string, any>)) {
      const ts = Number(until);
      if (Number.isFinite(ts) && ts > now) {
        _modelQuotaCooldownUntil.set(m, ts);
      }
    }
  } catch {}
}
function persistQuotaCooldowns(): void {
  try {
    const dir = path.dirname(MODEL_QUOTA_COOLDOWN_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const now = Date.now();
    const models: Record<string, number> = {};
    for (const [m, ts] of _modelQuotaCooldownUntil.entries()) {
      if (ts > now) models[m] = ts;
    }
    fs.writeFileSync(
      MODEL_QUOTA_COOLDOWN_FILE,
      JSON.stringify({ keyHash: getGeminiKeyFingerprint(), models }, null, 2),
      'utf8',
    );
  } catch {}
}
function isModelOnQuotaCooldown(model: string): boolean {
  ensureQuotaCooldownsLoaded();
  const untilQ = _modelQuotaCooldownUntil.get(model) || 0;
  return Date.now() < untilQ;
}
function isModelOnOverloadCooldown(model: string): boolean {
  const untilO = _modelOverloadCooldownUntil.get(model) || 0;
  return Date.now() < untilO;
}
function markModelQuotaCooldown(model: string, errMessage: string): void {
  ensureQuotaCooldownsLoaded();
  const retrySecMatch = errMessage.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  const retryWindowMatch = errMessage.match(/retry in\s*(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  const isDailyLimit = /per\s*day|requests per day|PerDay/i.test(errMessage);
  let cooldownMs = 5 * 60 * 1000;
  if (retrySecMatch) {
    cooldownMs = Math.min(24 * 60 * 60 * 1000, Math.max(60 * 1000, Number(retrySecMatch[1]) * 1000));
  } else if (retryWindowMatch && (retryWindowMatch[1] || retryWindowMatch[2] || retryWindowMatch[3])) {
    const h = Number(retryWindowMatch[1] || 0);
    const m = Number(retryWindowMatch[2] || 0);
    const s = Number(retryWindowMatch[3] || 0);
    cooldownMs = Math.min(24 * 60 * 60 * 1000, Math.max(60 * 1000, (h * 3600 + m * 60 + s) * 1000));
  } else if (isDailyLimit) {
    cooldownMs = 60 * 60 * 1000;
  }
  _modelQuotaCooldownUntil.set(model, Date.now() + cooldownMs);
  persistQuotaCooldowns();
}
function markModelOverloadCooldown(model: string, cooldownMs = 12_000): void {
  _modelOverloadCooldownUntil.set(model, Date.now() + cooldownMs);
}
function isQuotaError(err: any): boolean {
  return /429|RESOURCE_EXHAUSTED|quota exceeded|rate limit exceeded/i.test(String(err?.message || ''));
}
function isOverloadError(err: any): boolean {
  const numericStatus = Number(err?.status);
  const status = Number.isFinite(numericStatus) ? numericStatus : 0;
  const msg = String(err?.message || '');
  return (
    status === 503 ||
    err?.code === 'ETIMEDOUT' ||
    /503|UNAVAILABLE|high demand|overloaded|ETIMEDOUT|timeout|timed out/i.test(msg)
  );
}
function withAiTimeout<T>(promise: Promise<T>, ms: number, model: string, controller?: AbortController): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (controller && !controller.signal.aborted) {
        try {
          controller.abort();
        } catch {}
      }
      const err: any = new Error(`AI request timeout (${ms}ms) for ${model}`);
      err.code = 'ETIMEDOUT';
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
function toInteractionJsonSchema(schema: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === 'type' && typeof v === 'string') {
      out[k] = v.toLowerCase();
    } else if (k === 'properties' && v && typeof v === 'object') {
      const props: Record<string, any> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, any>)) {
        props[pk] = toInteractionJsonSchema(pv);
      }
      out[k] = props;
    } else if (k === 'items' && v && typeof v === 'object') {
      out[k] = toInteractionJsonSchema(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}
function extractInteractionText(interaction: any): string {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  const parts: string[] = [];
  for (const step of steps) {
    if (!step) continue;
    if (step.type === 'text' && typeof step.text === 'string') {
      parts.push(step.text);
    } else if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const c of step.content) {
        if (c?.type === 'text' && typeof c.text === 'string') {
          parts.push(c.text);
        }
      }
    }
  }
  return parts.join('\n').trim();
}
function extractInteractionFunctionCalls(interaction: any): Array<{ id: string; name: string; args: Record<string, any> }> {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  const calls: Array<{ id: string; name: string; args: Record<string, any> }> = [];
  for (const step of steps) {
    if (step?.type === 'function_call' && step.name) {
      calls.push({
        id: String(step.id || `call_${Date.now()}_${calls.length}`),
        name: String(step.name),
        args: (step.arguments && typeof step.arguments === 'object' ? step.arguments : {}) as Record<string, any>,
      });
    }
  }
  return calls;
}
function buildInteractionStepsFromContents(contents: Array<{ role?: string; parts?: Array<{ text?: string }> }>): Array<any> {
  const steps: Array<any> = [];
  for (const msg of contents) {
    const txt = Array.isArray(msg?.parts) ? msg.parts.map((p) => String(p?.text || '')).join('\n').trim() : '';
    if (!txt) continue;
    if (msg.role === 'model') {
      steps.push({ type: 'model_output', content: [{ type: 'text', text: txt }] });
    } else {
      steps.push({ type: 'text', text: txt });
    }
  }
  return steps;
}

// Net Credits Budget & Max Cap per Client Session Window (prevents runaway retries & enforces clear user credits cap)
const AI_MAX_CREDITS_PER_WINDOW = 45;
const AI_CREDIT_WINDOW_MS = 10 * 60 * 1000;
const _aiCreditBuckets = new Map<string, { used: number; resetAt: number }>();

function getAiCreditClientKey(req: Request): string {
  const rawIp = String(req.headers['x-forwarded-for'] || req.ip || 'local').split(',')[0].trim();
  const clientHeader = String(req.headers['x-astravex-client'] || '').trim().slice(0, 64);
  return clientHeader || rawIp || 'local';
}

function getAiCreditsSnapshot(req: Request): { used: number; remaining: number; max: number; resetAt: number } {
  const key = getAiCreditClientKey(req);
  const now = Date.now();
  let bucket = _aiCreditBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { used: 0, resetAt: now + AI_CREDIT_WINDOW_MS };
    _aiCreditBuckets.set(key, bucket);
  }
  const remaining = Math.max(0, AI_MAX_CREDITS_PER_WINDOW - bucket.used);
  return { used: bucket.used, remaining, max: AI_MAX_CREDITS_PER_WINDOW, resetAt: bucket.resetAt };
}

function consumeAiCredits(
  req: Request,
  cost = 1
): { allowed: boolean; used: number; remaining: number; max: number; resetAt: number } {
  const key = getAiCreditClientKey(req);
  const now = Date.now();
  let bucket = _aiCreditBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { used: 0, resetAt: now + AI_CREDIT_WINDOW_MS };
    _aiCreditBuckets.set(key, bucket);
  }
  const safeCost = Math.max(1, Math.min(5, Math.round(cost)));
  if (bucket.used + safeCost > AI_MAX_CREDITS_PER_WINDOW) {
    return {
      allowed: false,
      used: bucket.used,
      remaining: Math.max(0, AI_MAX_CREDITS_PER_WINDOW - bucket.used),
      max: AI_MAX_CREDITS_PER_WINDOW,
      resetAt: bucket.resetAt,
    };
  }
  bucket.used += safeCost;
  return {
    allowed: true,
    used: bucket.used,
    remaining: Math.max(0, AI_MAX_CREDITS_PER_WINDOW - bucket.used),
    max: AI_MAX_CREDITS_PER_WINDOW,
    resetAt: bucket.resetAt,
  };
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.vortex-data');
const DOWNLOADS_DIR = path.resolve(DATA_DIR, 'downloads');
const OFFLINE_VIDEOS_DIR = path.resolve(DATA_DIR, 'offline-videos');
const OFFLINE_VIDEOS_INDEX = path.resolve(OFFLINE_VIDEOS_DIR, 'index.json');
const EXTENSIONS_FILE = path.resolve(DATA_DIR, 'extensions.json');
const VAULT_FILE = path.resolve(DATA_DIR, 'vault.json');
const VAULT_SECRET_FILE = path.resolve(DATA_DIR, 'vault-secret.key');
const MESSAGES_FILE = path.resolve(DATA_DIR, 'offline-messages.json');
const PUBLISHED_SITES_DIR = path.resolve(DATA_DIR, 'published-sites');

const DESKTOP_NATIVE_FALLBACK_UA = WEBCORE_STANDARD_FETCH_UA;
const DESKTOP_UA = WEBCORE_STANDARD_FETCH_UA;
const MOBILE_ANDROID_UA = WEBCORE_MOBILE_FETCH_UA;
const sanitizeCustomUserAgent = sanitizeWebCoreUa;

function getDesktopClientHintsHeaders(
  desktopMode = true,
  _classicUa = false,
  customUa?: string,
  acceptLanguageOverride?: string,
  reqUserAgent?: string,
  engineFamily: 'gecko' | 'webcore' | 'chromium' = 'gecko'
): Record<string, string> {
  return getWebCoreRequestHeaders(desktopMode, customUa, acceptLanguageOverride, reqUserAgent, engineFamily);
}

for (const dir of [DATA_DIR, DOWNLOADS_DIR, OFFLINE_VIDEOS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function safePathWithin(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error('Unsafe path access rejected');
  }
  return resolvedTarget;
}

function sanitizeFilename(raw: string, fallback = 'file.bin'): string {
  const cleaned = path
    .basename(String(raw || fallback))
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return cleaned.slice(0, 140) || fallback;
}

const CHARSET_ALIASES: Record<string, string> = {
  'utf8': 'utf-8',
  'utf-8': 'utf-8',
  'unicode-1-1-utf-8': 'utf-8',
  'cp1256': 'windows-1256',
  'win-1256': 'windows-1256',
  'windows1256': 'windows-1256',
  'cp1251': 'windows-1251',
  'win-1251': 'windows-1251',
  'windows1251': 'windows-1251',
  'cp1252': 'windows-1252',
  'latin1': 'windows-1252',
  'iso-8859-1': 'windows-1252',
  'iso8859-1': 'windows-1252',
  'us-ascii': 'windows-1252',
  'ascii': 'windows-1252',
  'cp1254': 'windows-1254',
  'iso-8859-9': 'windows-1254',
  'cp1255': 'windows-1255',
  'iso-8859-8': 'iso-8859-8',
  'iso-8859-6': 'iso-8859-6',
  'asmo-708': 'iso-8859-6',
  'gb2312': 'gbk',
  'gb_2312': 'gbk',
  'gb_2312-80': 'gbk',
  'x-gbk': 'gbk',
  'sjis': 'shift_jis',
  'shift-jis': 'shift_jis',
  'x-sjis': 'shift_jis',
  'ks_c_5601-1987': 'euc-kr',
  'ksc5601': 'euc-kr',
};

function normalizeCharsetLabel(raw: string | undefined | null): string {
  const c = String(raw || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .toLowerCase();
  if (!c) return 'utf-8';
  return CHARSET_ALIASES[c] || c;
}

function maybeDecompressResponseBuffer(buf: Buffer, contentEncoding?: string | null): Buffer {
  const ce = String(contentEncoding || '').toLowerCase();
  if (ce.includes('zstd') && typeof (zlib as any).zstdDecompressSync === 'function') {
    try {
      return Buffer.from((zlib as any).zstdDecompressSync(buf));
    } catch {}
  }
  return buf;
}

function detectAndDecodeBuffer(buf: Buffer, contentType = ''): { text: string; charset: string } {
  // Check UTF-8 / UTF-16 BOM first
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return { text: new TextDecoder('utf-8', { fatal: false }).decode(buf.subarray(3)), charset: 'utf-8' };
  }
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return { text: new TextDecoder('utf-16le', { fatal: false }).decode(buf.subarray(2)), charset: 'utf-16le' };
  }
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    return { text: new TextDecoder('utf-16be', { fatal: false }).decode(buf.subarray(2)), charset: 'utf-16be' };
  }

  let detected = '';
  const ctMatch = String(contentType || '').match(/charset\s*=\s*([^;\s]+)/i);
  if (ctMatch?.[1]) {
    detected = normalizeCharsetLabel(ctMatch[1]);
  }
  if (!detected || detected === 'utf-8') {
    const headAscii = buf.subarray(0, 6144).toString('latin1');
    const metaCharset =
      headAscii.match(/<meta[^>]+charset\s*=\s*["']?\s*([a-zA-Z0-9._-]+)/i)?.[1] ||
      headAscii.match(/<meta[^>]+content\s*=\s*["'][^"']*charset\s*=\s*([a-zA-Z0-9._-]+)/i)?.[1] ||
      headAscii.match(/<\?xml[^>]+encoding\s*=\s*["']([a-zA-Z0-9._-]+)["']/i)?.[1];
    if (metaCharset) {
      detected = normalizeCharsetLabel(metaCharset);
    }
  }
  if (!detected) detected = 'utf-8';

  const decodeSafe = (enc: string): string | null => {
    try {
      return new TextDecoder(enc, { fatal: false }).decode(buf);
    } catch {
      return null;
    }
  };

  let text = decodeSafe(detected) ?? decodeSafe('utf-8') ?? buf.toString('latin1');
  // Smart Cyrillic/Russian fallback: if decoded as UTF-8 but contains high replacement-char ratio,
  // auto-detect Windows-1251 vs KOI8-R so Russian sites never render as mojibake.
  if (detected === 'utf-8' && text.length > 0) {
    const sample = text.slice(0, 8192);
    const replCount = (sample.match(/\uFFFD/g) || []).length;
    if (replCount >= 6 || replCount / Math.max(1, sample.length) > 0.008) {
      const byteSample = buf.subarray(0, 8192);
      let win1251Score = 0;
      let koi8Score = 0;
      for (let i = 0; i < byteSample.length; i++) {
        const b = byteSample[i];
        // Common Russian lowercase letters in Windows-1251 (0xE0-0xFF)
        if (b >= 0xe0 && b <= 0xff) win1251Score++;
        // Common Russian lowercase letters in KOI8-R (0xC0-0xDF)
        if (b >= 0xc0 && b <= 0xdf) koi8Score++;
      }
      const candidate = koi8Score > win1251Score * 1.15 ? 'koi8-r' : 'windows-1251';
      const altText = decodeSafe(candidate);
      if (altText) {
        const altRepl = (altText.slice(0, 8192).match(/\uFFFD/g) || []).length;
        if (altRepl < replCount) {
          return { text: altText, charset: candidate };
        }
      }
    }
  }
  return { text, charset: detected };
}

const UNIVERSAL_DOWNLOAD_EXT_RE = /\.(?:zip|rar|7z|tar|gz|tgz|bz2|xz|zst|cab|exe|msi|msix|appx|dmg|pkg|deb|rpm|appimage|apk|aab|ipa|iso|img|bin|rom|torrent|pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|csv|epub|mobi|azw3|mp4|mkv|webm|avi|mov|flv|wmv|m4v|mp3|wav|flac|aac|ogg|m4a|opus|wma|woff2?|ttf|otf|wasm|sqlite|db|bak|patch|diff)(?:\?|#|$)/i;

function extractFilenameFromHeadersOrUrl(disp: string, urlObj: URL, fallback = 'download.bin'): string {
  const utf8Star = disp.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;\r\n]+)/i);
  if (utf8Star?.[1]) {
    try {
      return sanitizeFilename(decodeURIComponent(utf8Star[1].trim().replace(/^"|"$/g, '')), fallback);
    } catch {}
  }
  const plainMatch = disp.match(/filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;\r\n"]+)/i);
  const dispRaw = (plainMatch?.[1] || plainMatch?.[2] || '').trim();
  if (dispRaw) {
    try {
      return sanitizeFilename(decodeURIComponent(dispRaw), fallback);
    } catch {
      return sanitizeFilename(dispRaw, fallback);
    }
  }
  try {
    const seg = decodeURIComponent(urlObj.pathname.split('/').pop() || '');
    if (seg) return sanitizeFilename(seg, fallback);
  } catch {}
  return sanitizeFilename(`${urlObj.hostname}-${fallback}`, fallback);
}

function isUniversalDownloadTarget(urlObj: URL, contentType: string, contentDisposition: string): boolean {
  const disp = String(contentDisposition || '');
  const ct = String(contentType || '').toLowerCase();
  if (/attachment/i.test(disp)) return true;
  if (
    /(?:application\/(?:zip|x-zip-compressed|x-rar-compressed|vnd\.rar|x-7z-compressed|x-tar|gzip|x-gzip|x-bzip2|x-xz|octet-stream|pdf|msword|vnd\.ms-|vnd\.openxmlformats-|x-msdownload|x-dosexec|vnd\.microsoft\.portable-executable|vnd\.android\.package-archive|x-apple-diskimage|x-debian-package|x-rpm|x-iso9660-image|x-bittorrent|wasm|epub\+zip)|^(?:video|audio)\/)/i.test(
      ct
    )
  ) {
    return true;
  }
  if (UNIVERSAL_DOWNLOAD_EXT_RE.test(urlObj.pathname)) {
    return true;
  }
  return false;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/i, '');
  if (clean === '::1' || clean === '0:0:0:0:0:0:0:1' || clean === 'localhost') return true;
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    if (
      lower === '::' ||
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('رابط غير صالح');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('يُسمح فقط بروابط HTTP/HTTPS');
  }
  const rawHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const asciiHost = rawHost && !net.isIP(rawHost) ? (domainToASCII(rawHost) || rawHost).toLowerCase() : rawHost;
  if (asciiHost && asciiHost !== rawHost && !net.isIP(asciiHost)) {
    parsed.hostname = asciiHost;
  }
  const host = asciiHost || rawHost;
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('محظور الوصول إلى الشبكات المحلية أو الداخلية');
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('عنوان IP محظور لأسباب أمنية');
    }
    return parsed;
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
      throw new Error('النطاق يشير إلى عنوان داخلي محظور');
    }
  } catch (err: any) {
    if (err?.message?.includes('محظور')) throw err;
    // Allow DNS transient failures to fail gracefully at fetch stage unless numeric/local
  }
  return parsed;
}

function isRussianOrCisHost(hostname: string): boolean {
  const h = String(hostname || '').toLowerCase();
  return (
    /\.(?:ru|su|by|kz|ua|xn--p1ai|xn--80adxhks|xn--80asehdb|xn--c1avg)$/i.test(h) ||
    /(?:^|\.)(?:vk\.com|vk\.ru|yandex\.[a-z.]+|ya\.ru|dzen\.ru|rutube\.ru|mail\.ru|ok\.ru|habr\.com|avito\.ru|ozon\.ru|wildberries\.ru|t\.me|telegram\.org|kinopoisk\.ru|ria\.ru|lenta\.ru|rbc\.ru|pikabu\.ru|2gis\.ru|gismeteo\.ru)$/i.test(h)
  );
}

async function safeExternalFetch(
  initialUrl: string,
  init: RequestInit = {},
  maxRedirects = 6
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  let method = String(init.method || 'GET').toUpperCase();
  let body = init.body;
  let headers: Record<string, string> = {};
  if (init.headers && !(init.headers instanceof Headers) && !Array.isArray(init.headers)) {
    headers = { ...(init.headers as Record<string, string>) };
  }
  if (!headers['Accept-Encoding'] && !headers['accept-encoding']) {
    headers['Accept-Encoding'] = 'br, gzip, deflate';
  }
  const initialOrigin = (() => {
    try {
      return new URL(initialUrl).origin;
    } catch {
      return '';
    }
  })();

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const valid = await validateSafeExternalUrl(currentUrl);
    const hopHeaders = { ...headers };
    // Enrich Accept-Language automatically for Russian/CIS domains so regional portals return full content
    if (isRussianOrCisHost(valid.hostname)) {
      const existingLang = hopHeaders['Accept-Language'] || hopHeaders['accept-language'] || '';
      if (!/\bru\b/i.test(existingLang)) {
        hopHeaders['Accept-Language'] = existingLang
          ? `ru-RU,ru;q=0.95,${existingLang}`
          : 'ru-RU,ru;q=0.95,en-US;q=0.8,en;q=0.7';
      }
    }
    if (hop > 0 && valid.origin !== initialOrigin) {
      delete hopHeaders['Cookie'];
      delete hopHeaders['cookie'];
      delete hopHeaders['Authorization'];
      delete hopHeaders['authorization'];
    }
    let resp: globalThis.Response;
    const callerSignal = init.signal;
    const fetchWithConnectTimeout = async (urlStr: string, reqOpts: RequestInit, timeoutMs: number) => {
      const connectCtrl = new AbortController();
      const timer = setTimeout(() => connectCtrl.abort(), timeoutMs);
      const onCallerAbort = () => connectCtrl.abort();
      if (callerSignal) {
        if (callerSignal.aborted) {
          clearTimeout(timer);
          throw new Error('Request aborted');
        }
        callerSignal.addEventListener('abort', onCallerAbort, { once: true });
      }
      try {
        // Clear connect timer as soon as headers arrive so long video/audio/download streams are NEVER killed mid-body
        const r = await fetch(urlStr, { ...reqOpts, signal: connectCtrl.signal });
        clearTimeout(timer);
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
        return r;
      } catch (e) {
        clearTimeout(timer);
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
        throw e;
      }
    };
    try {
      resp = await fetchWithConnectTimeout(
        valid.toString(),
        {
          ...init,
          method,
          headers: hopHeaders,
          body: method === 'GET' || method === 'HEAD' ? undefined : body,
          redirect: 'manual',
        },
        15000
      );
    } catch (fetchErr: any) {
      // Transient retry + www. toggle + HTTP legacy fallback on GET/HEAD connection/TLS drops
      if ((method === 'GET' || method === 'HEAD') && !callerSignal?.aborted) {
        await new Promise((r) => setTimeout(r, 180));
        try {
          resp = await fetchWithConnectTimeout(
            valid.toString(),
            {
              ...init,
              method,
              headers: hopHeaders,
              redirect: 'manual',
            },
            12000
          );
        } catch (retryErr: any) {
          const candidates: string[] = [];
          if (hop === 0) {
            // Bidirectional www. toggle (handles both bare-only and www-only Russian/global domains)
            const altWww = new URL(valid.toString());
            altWww.hostname = valid.hostname.startsWith('www.')
              ? valid.hostname.slice(4)
              : `www.${valid.hostname}`;
            if (altWww.hostname && altWww.hostname !== valid.hostname) {
              candidates.push(altWww.toString());
            }
            // Legacy HTTP fallback when HTTPS TLS handshake fails on older international/regional servers
            const errStr = String(retryErr?.message || '') + ' ' + String(retryErr?.cause?.code || '') + ' ' + String(retryErr?.cause?.message || '');
            if (
              valid.protocol === 'https:' &&
              /(?:TLS|SSL|CERT|EPROTO|UNABLE_TO_VERIFY|SELF_SIGNED|HANDSHAKE|ECONNREFUSED|ECONNRESET|alert)/i.test(errStr)
            ) {
              const altHttp = new URL(valid.toString());
              altHttp.protocol = 'http:';
              candidates.push(altHttp.toString());
            }
          }
          let recovered: globalThis.Response | null = null;
          for (const cand of candidates) {
            if (callerSignal?.aborted) break;
            try {
              const candValid = await validateSafeExternalUrl(cand);
              recovered = await fetchWithConnectTimeout(
                candValid.toString(),
                {
                  ...init,
                  method,
                  headers: hopHeaders,
                  redirect: 'manual',
                },
                10000
              );
              break;
            } catch {}
          }
          if (!recovered) throw retryErr;
          resp = recovered;
        }
      } else {
        throw fetchErr;
      }
    }
    if ([301, 302, 303, 307, 308].includes(resp.status)) {
      const loc = resp.headers.get('location');
      try {
        await resp.body?.cancel();
      } catch {}
      if (!loc || hop >= maxRedirects) {
        return resp;
      }
      const nextUrl = new URL(loc, valid).toString();
      await validateSafeExternalUrl(nextUrl);
      if (resp.status === 303 || ((resp.status === 301 || resp.status === 302) && method === 'POST')) {
        method = 'GET';
        body = undefined;
      }
      currentUrl = nextUrl;
      continue;
    }
    return resp;
  }
  throw new Error('Too many redirects');
}

// Persistent AES-256-GCM Secret for Trust Vault
function getVaultMasterKey(): Buffer {
  try {
    if (fs.existsSync(VAULT_SECRET_FILE)) {
      const hex = fs.readFileSync(VAULT_SECRET_FILE, 'utf8').trim();
      if (/^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, 'hex');
    }
    const generated = crypto.randomBytes(32);
    fs.writeFileSync(VAULT_SECRET_FILE, generated.toString('hex'), { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32);
  }
}

const VAULT_MASTER_KEY = getVaultMasterKey();

function encryptVaultText(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

function decryptVaultText(payload: string): string {
  const [ivB64, tagB64, dataB64] = String(payload || '').split(':');
  if (!ivB64 || !tagB64 || !dataB64) return '';
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { hash: derived, salt: useSalt };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// ============================================================================
// Pure-Node CRC32 ZIP Generator (zero external deps)
// ============================================================================
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(files: Array<{ name: string; content: Buffer | string }>): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const dataBuf = Buffer.isBuffer(file.content) ? file.content : Buffer.from(file.content, 'utf8');
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, eocd]);
}

// ============================================================================
// Chrome Desktop Extension Store Catalog + Persistence
// ============================================================================
const CHROME_STORE_CATALOG = [
  {
    id: 'cjpalhdlnbpafiamejdnhcphjbkeiagm',
    name: 'uBlock Origin',
    category: 'Privacy & Security',
    rating: '4.9',
    users: '40M+',
    description: 'حظر فعال وخفيف للغاية للإعلانات والمتتبعات بدون إبطاء المعالج.',
    url: 'https://chromewebstore.google.com/detail/ublock-origin/cjpalhdlnbpafiamejdnhcphjbkeiagm',
    icon: 'https://www.google.com/s2/favicons?domain=ublockorigin.com&sz=64',
  },
  {
    id: 'mnjggcdmjocbbbhaepdhchncahnbgone',
    name: 'SponsorBlock for YouTube',
    category: 'Productivity',
    rating: '4.9',
    users: '6M+',
    description: 'تخطي المقاطع الإعلانية والرعايات داخل فيديوهات يوتيوب تلقائياً.',
    url: 'https://chromewebstore.google.com/detail/sponsorblock-for-youtube/mnjggcdmjocbbbhaepdhchncahnbgone',
    icon: 'https://www.google.com/s2/favicons?domain=sponsor.ajay.app&sz=64',
  },
  {
    id: 'aapbdbdomjkkjkaonfhkkikfgjllcleb',
    name: 'Google Translate',
    category: 'Productivity',
    rating: '4.6',
    users: '10M+',
    description: 'ترجمة فورية لأي صفحة ويب أو نص محدد لأكثر من 100 لغة.',
    url: 'https://chromewebstore.google.com/detail/google-translate/aapbdbdomjkkjkaonfhkkikfgjllcleb',
    icon: 'https://www.google.com/s2/favicons?domain=translate.google.com&sz=64',
  },
  {
    id: 'dhdgffkkebhmkfjojejmpbldmpobfkfo',
    name: 'Tampermonkey',
    category: 'Developer Tools',
    rating: '4.7',
    users: '10M+',
    description: 'إدارة وتشغيل سكريبتات المستخدم المخصصة لتحسين أي موقع.',
    url: 'https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo',
    icon: 'https://www.google.com/s2/favicons?domain=tampermonkey.net&sz=64',
  },
  {
    id: 'nngceckbapebfimnlniiiahkandclblb',
    name: 'Bitwarden Password Manager',
    category: 'Privacy & Security',
    rating: '4.8',
    users: '4M+',
    description: 'خزنة كلمات مرور مفتوحة المصدر وآمنة لمزامنة حساباتك.',
    url: 'https://chromewebstore.google.com/detail/bitwarden-password-manage/nngceckbapebfimnlniiiahkandclblb',
    icon: 'https://www.google.com/s2/favicons?domain=bitwarden.com&sz=64',
  },
  {
    id: 'ponfpcnoihfmfllpaingbgckeeldkhle',
    name: 'Enhancer for YouTube™',
    category: 'Video & Media',
    rating: '4.8',
    users: '2M+',
    description: 'تحكم كامل بجودة H.264 والسرعة والمسرح السينمائي في يوتيوب.',
    url: 'https://chromewebstore.google.com/detail/enhancer-for-youtube/ponfpcnoihfmfllpaingbgckeeldkhle',
    icon: 'https://www.google.com/s2/favicons?domain=mrfdev.com&sz=64',
  },
  {
    id: 'bcjindcccaagfpapjjmafapmmgkkhgoa',
    name: 'JSON Formatter',
    category: 'Developer Tools',
    rating: '4.7',
    users: '3M+',
    description: 'عرض وتنسيق ملفات JSON والـ APIs بألوان واضحة وقابلة للطي.',
    url: 'https://chromewebstore.google.com/detail/json-formatter/bcjindcccaagfpapjjmafapmmgkkhgoa',
    icon: 'https://www.google.com/s2/favicons?domain=github.com&sz=64',
  },
  {
    id: 'nffaoalbilbmmfgbnbgppjihopabppdk',
    name: 'Video Speed Controller',
    category: 'Video & Media',
    rating: '4.9',
    users: '5M+',
    description: 'تسريع وتبطيء أي فيديو HTML5 في الإنترنت باختصارات الكيبورد.',
    url: 'https://chromewebstore.google.com/detail/video-speed-controller/nffaoalbilbmmfgbnbgppjihopabppdk',
    icon: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=64',
  },
  {
    id: 'eimadpbcbfnmbkopoojfekhnkhdbieeh',
    name: 'Dark Reader',
    category: 'Productivity',
    rating: '4.9',
    users: '6M+',
    description: 'وضع داكن مريح للعين على جميع المواقع مع تحكم بالسطوع والتباين.',
    url: 'https://chromewebstore.google.com/detail/dark-reader/eimadpbcbfnmbkopoojfekhnkhdbieeh',
    icon: 'https://www.google.com/s2/favicons?domain=darkreader.org&sz=64',
  },
  {
    id: 'kbfnbcaeplbcioakkpcpgfkobkghlhen',
    name: 'Grammarly',
    category: 'Productivity',
    rating: '4.7',
    users: '30M+',
    description: 'تدقيق إملائي ونحوي فوري أثناء الكتابة في البريد والمواقع.',
    url: 'https://chromewebstore.google.com/detail/grammarly/kbfnbcaeplbcioakkpcpgfkobkghlhen',
    icon: 'https://www.google.com/s2/favicons?domain=grammarly.com&sz=64',
  },
  {
    id: 'pkehgijcmpdhfbdbbnkijodmdjhbjlgp',
    name: 'Privacy Badger',
    category: 'Privacy & Security',
    rating: '4.8',
    users: '2M+',
    description: 'منع المتتبعات الخفية تلقائياً وحماية خصوصيتك أثناء التصفح.',
    url: 'https://chromewebstore.google.com/detail/privacy-badger/pkehgijcmpdhfbdbbnkijodmdjhbjlgp',
    icon: 'https://www.google.com/s2/favicons?domain=eff.org&sz=64',
  },
  {
    id: 'clngdbkpkpeebahjckkjfobafhncgmne',
    name: 'Stylus',
    category: 'Developer Tools',
    rating: '4.8',
    users: '900K+',
    description: 'تخصيص وتعديل تنسيقات CSS لأي موقع ويب بسهولة.',
    url: 'https://chromewebstore.google.com/detail/stylus/clngdbkpkpeebahjckkjfobafhncgmne',
    icon: 'https://www.google.com/s2/favicons?domain=add0n.com&sz=64',
  },
  {
    id: 'fmkadmapgofadopljbjfkapdkoienihi',
    name: 'React Developer Tools',
    category: 'Developer Tools',
    rating: '4.7',
    users: '4M+',
    description: 'أداة فحص مكونات React والحالة والأداء للمطورين.',
    url: 'https://chromewebstore.google.com/detail/react-developer-tools/fmkadmapgofadopljbjfkapdkoienihi',
    icon: 'https://www.google.com/s2/favicons?domain=react.dev&sz=64',
  },
  {
    id: 'gppongmhjkpfnbhagpmjfkannfbllamg',
    name: 'Wappalyzer',
    category: 'Developer Tools',
    rating: '4.6',
    users: '2M+',
    description: 'اكشف التقنيات واللغات والسيرفرات المستخدمة في أي موقع ويب.',
    url: 'https://chromewebstore.google.com/detail/wappalyzer/gppongmhjkpfnbhagpmjfkannfbllamg',
    icon: 'https://www.google.com/s2/favicons?domain=wappalyzer.com&sz=64',
  },
  {
    id: 'chphlpgkkbolifaimnlloiipkdnihall',
    name: 'OneTab',
    category: 'Productivity',
    rating: '4.7',
    users: '3M+',
    description: 'توفير حتى 95% من الذاكرة بضغط التبويبات المفتوحة في قائمة واحدة.',
    url: 'https://chromewebstore.google.com/detail/onetab/chphlpgkkbolifaimnlloiipkdnihall',
    icon: 'https://www.google.com/s2/favicons?domain=one-tab.com&sz=64',
  },
  {
    id: 'gebbhagfogifgggkldgodflihgfeippi',
    name: 'Return YouTube Dislike',
    category: 'Video & Media',
    rating: '4.9',
    users: '5M+',
    description: 'إرجاع عداد عدم الإعجاب في فيديوهات YouTube بدقة.',
    url: 'https://chromewebstore.google.com/detail/return-youtube-dislike/gebbhagfogifgggkldgodflihgfeippi',
    icon: 'https://www.google.com/s2/favicons?domain=returnyoutubedislike.com&sz=64',
  },
  {
    id: 'cofdbpoegempjloogbagkncekinflcnj',
    name: 'DeepL Translate',
    category: 'Productivity',
    rating: '4.8',
    users: '4M+',
    description: 'ترجمة احترافية عالية الدقة للنصوص والصفحات الكاملة.',
    url: 'https://chromewebstore.google.com/detail/deepl-translate/cofdbpoegempjloogbagkncekinflcnj',
    icon: 'https://www.google.com/s2/favicons?domain=deepl.com&sz=64',
  },
  {
    id: 'laookkfknpbbblfpciffpaejjkokdgca',
    name: 'Momentum',
    category: 'Productivity',
    rating: '4.6',
    users: '3M+',
    description: 'لوحة تركيز وإنتاجية يومية بتصميم بسيط وسريع.',
    url: 'https://chromewebstore.google.com/detail/momentum/laookkfknpbbblfpciffpaejjkokdgca',
    icon: 'https://www.google.com/s2/favicons?domain=momentumdash.com&sz=64',
  },
];

function loadInstalledExtensions(): any[] {
  try {
    if (!fs.existsSync(EXTENSIONS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(EXTENSIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveInstalledExtensions(list: any[]) {
  fs.writeFileSync(EXTENSIONS_FILE, JSON.stringify(list, null, 2));
}

function readZipEntriesFromBuffer(buf: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  if (!Buffer.isBuffer(buf) || buf.length < 22) return entries;

  // Locate End of Central Directory (0x06054b50) scanning backwards from end
  const minOffset = Math.max(0, buf.length - 65558);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return entries;

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  let cdOffset = buf.readUInt32LE(eocdOffset + 16);
  for (let idx = 0; idx < totalEntries && cdOffset + 46 <= buf.length; idx++) {
    if (buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
    const compMethod = buf.readUInt16LE(cdOffset + 10);
    const compSize = buf.readUInt32LE(cdOffset + 20);
    const uncompSize = buf.readUInt32LE(cdOffset + 24);
    const nameLen = buf.readUInt16LE(cdOffset + 28);
    const extraLen = buf.readUInt16LE(cdOffset + 30);
    const commentLen = buf.readUInt16LE(cdOffset + 32);
    const localHeaderOffset = buf.readUInt32LE(cdOffset + 42);
    const entryName = buf.toString('utf8', cdOffset + 46, cdOffset + 46 + nameLen);
    cdOffset += 46 + nameLen + extraLen + commentLen;

    // Only extract small WebExtension metadata & image files (<= 2MB uncompressed)
    if (
      uncompSize > 2_000_000 ||
      compSize > 2_000_000 ||
      !/(?:^|\/)(?:manifest\.json|_locales\/[^/]+\/messages\.json|.*\.(?:png|jpe?g|gif|svg|webp|avif|ico))$/i.test(entryName)
    ) {
      continue;
    }
    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      continue;
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) continue;

    try {
      const slice = buf.subarray(dataStart, dataEnd);
      if (compMethod === 0) {
        entries.set(entryName, Buffer.from(slice));
      } else if (compMethod === 8) {
        entries.set(entryName, zlib.inflateRawSync(slice, { maxOutputLength: 2_000_000 }));
      }
    } catch {}
  }
  return entries;
}

function resolveWebExtLocalizedMessage(raw: string, locales: Record<string, any>): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/__MSG_([a-zA-Z0-9_@]+)__/g, (_m, key) => {
    const entry = locales[key] || locales[key.toLowerCase()];
    return entry && typeof entry.message === 'string' ? entry.message : _m;
  });
}

function parseXpiManifestFromBuffer(buf: Buffer, fallbackName = 'Firefox Extension') {
  const entries = readZipEntriesFromBuffer(buf);
  const manifestBuf = entries.get('manifest.json') || entries.get('/manifest.json');
  if (!manifestBuf) {
    throw new Error('ملف XPI لا يحتوي على manifest.json صالح');
  }
  const manifest = JSON.parse(manifestBuf.toString('utf8'));
  let localeDict: Record<string, any> = {};
  const defLocale = typeof manifest.default_locale === 'string' ? manifest.default_locale : '';
  const localeCandidates = [
    ...(defLocale ? [`_locales/${defLocale}/messages.json`] : []),
    '_locales/ar/messages.json',
    '_locales/en/messages.json',
    '_locales/en_US/messages.json',
  ];
  for (const locPath of localeCandidates) {
    const locBuf = entries.get(locPath);
    if (locBuf) {
      try {
        localeDict = JSON.parse(locBuf.toString('utf8'));
        break;
      } catch {}
    }
  }

  const rawName = resolveWebExtLocalizedMessage(String(manifest.name || fallbackName), localeDict);
  const rawDesc = resolveWebExtLocalizedMessage(String(manifest.description || ''), localeDict);
  const geckoId =
    manifest?.browser_specific_settings?.gecko?.id ||
    manifest?.applications?.gecko?.id ||
    '';
  const version = String(manifest.version || '1.0.0').slice(0, 32);
  const rawPerms: string[] = [
    ...(Array.isArray(manifest.permissions) ? manifest.permissions : []),
    ...(Array.isArray(manifest.host_permissions) ? manifest.host_permissions : []),
  ]
    .map((p) => String(p))
    .slice(0, 12);

  let iconDataUrl: string | undefined;
  const iconsObj = manifest.icons && typeof manifest.icons === 'object' ? manifest.icons : null;
  if (iconsObj) {
    const sizes = Object.keys(iconsObj).sort((a, b) => Number(b) - Number(a));
    for (const sz of sizes) {
      const iconRel = String(iconsObj[sz] || '').replace(/^\.?\//, '');
      const iconBuf = entries.get(iconRel);
      if (iconBuf && iconBuf.length > 0 && iconBuf.length < 180_000) {
        const mime = iconRel.endsWith('.svg')
          ? 'image/svg+xml'
          : iconRel.endsWith('.webp')
          ? 'image/webp'
          : 'image/png';
        iconDataUrl = `data:${mime};base64,${iconBuf.toString('base64')}`;
        break;
      }
    }
  }

  return {
    id: String(geckoId || rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `xpi-${Date.now()}`).slice(0, 80),
    name: rawName.slice(0, 100) || fallbackName,
    description: rawDesc.slice(0, 300),
    version,
    author: typeof manifest.author === 'string' ? manifest.author.slice(0, 80) : 'WebExtension (.xpi)',
    permissions: rawPerms,
    manifestVersion: Number(manifest.manifest_version || 2),
    url: typeof manifest.homepage_url === 'string' ? manifest.homepage_url : undefined,
    icon: iconDataUrl,
  };
}

const NAMED_CSS_HEX: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ef4444',
  green: '#22c55e',
  blue: '#3b82f6',
  yellow: '#eab308',
  cyan: '#06b6d4',
  aqua: '#06b6d4',
  magenta: '#d946ef',
  fuchsia: '#d946ef',
  purple: '#9333ea',
  indigo: '#6366f1',
  violet: '#8b5cf6',
  pink: '#ec4899',
  rose: '#f43f5e',
  orange: '#f97316',
  gold: '#f59e0b',
  amber: '#f59e0b',
  teal: '#14b8a6',
  navy: '#1e1b4b',
  maroon: '#7f1d1d',
  crimson: '#dc2626',
  gray: '#64748b',
  grey: '#64748b',
  silver: '#cbd5e1',
  darkgray: '#334155',
  darkgrey: '#334155',
  lightgray: '#e2e8f0',
  lightgrey: '#e2e8f0',
  dimgray: '#475569',
  midnightblue: '#191970',
  slategray: '#475569',
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function normalizeCssColorToHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none') return null;
  if (NAMED_CSS_HEX[s]) return NAMED_CSS_HEX[s];
  if (/^#[0-9a-f]{6}$/i.test(s)) return s;
  if (/^#[0-9a-f]{8}$/i.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  if (/^#[0-9a-f]{4}$/i.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
  if (rgbMatch) {
    return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  }
  const hslMatch = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%/i);
  if (hslMatch) {
    const h = ((Number(hslMatch[1]) % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(100, Number(hslMatch[2]))) / 100;
    const lig = Math.max(0, Math.min(100, Number(hslMatch[3]))) / 100;
    const c = (1 - Math.abs(2 * lig - 1)) * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = lig - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  return null;
}

function isColorDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}

function shiftHexBrightness(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = clampByte(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clampByte(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clampByte(parseInt(clean.slice(4, 6), 16) + delta);
  return rgbToHex(r, g, b);
}

function relativeLuminanceHex(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatioHex(hexA: string, hexB: string): number {
  const l1 = relativeLuminanceHex(hexA);
  const l2 = relativeLuminanceHex(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function ensureReadableTextHex(candidateHex: string | undefined, bgHex: string): string {
  const fallback = isColorDarkHex(bgHex) ? '#f8fafc' : '#0f172a';
  if (!candidateHex) return fallback;
  return contrastRatioHex(candidateHex, bgHex) >= 4.5 ? candidateHex : fallback;
}

function isSuspiciousPreviewSvg(relPath: string, imgBuf: Buffer): boolean {
  const lowPath = relPath.toLowerCase();
  if (/(?:^|\/)(?:preview|mockup|screenshot|thumb|thumbnail|icon|logo|badge)[^/]*\.(?:svg|png|jpe?g|webp|gif)$/i.test(lowPath)) {
    return true;
  }
  if (lowPath.endsWith('.svg') || imgBuf.slice(0, 64).toString('utf8').includes('<svg')) {
    const svgText = imgBuf.toString('utf8', 0, Math.min(imgBuf.length, 8192));
    // Mozilla AMO auto-generated theme preview SVGs are 680x92 mockups drawing fake tabs/urlbars
    if (/viewBox\s*=\s*["']0\s+0\s+680\s+92["']/i.test(svgText)) return true;
    if (/width\s*=\s*["']680(?:px)?["'][^>]*height\s*=\s*["']92(?:px)?["']/i.test(svgText)) return true;
    if (/(?:id|class)\s*=\s*["'][^"']*(?:urlbar|tab-selected|toolbar-field|amo-preview|theme-preview)[^"']*["']/i.test(svgText)) {
      return true;
    }
  }
  return false;
}

function isSuspiciousPreviewDataUrl(dataUrl?: string): boolean {
  if (!dataUrl || typeof dataUrl !== 'string') return false;
  if (!/^data:image\/svg\+xml;base64,/i.test(dataUrl)) return false;
  try {
    const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const buf = Buffer.from(b64, 'base64');
    return isSuspiciousPreviewSvg('header.svg', buf);
  } catch {
    return false;
  }
}

function lookupZipImageDataUrl(entries: Map<string, Buffer>, relPath?: string, maxBytes = 650_000): string | undefined {
  if (!relPath || typeof relPath !== 'string') return undefined;
  const cleanRel = relPath.replace(/^\.?\//, '').replace(/\\/g, '/').trim();
  if (!cleanRel) return undefined;
  let imgBuf = entries.get(cleanRel);
  if (!imgBuf) {
    const low = cleanRel.toLowerCase();
    for (const [k, v] of entries.entries()) {
      if (k.replace(/^\.?\//, '').replace(/\\/g, '/').toLowerCase() === low) {
        imgBuf = v;
        break;
      }
    }
  }
  if (!imgBuf || imgBuf.length === 0 || imgBuf.length > maxBytes) return undefined;
  if (isSuspiciousPreviewSvg(cleanRel, imgBuf)) return undefined;
  const lowPath = cleanRel.toLowerCase();
  const mime = lowPath.endsWith('.svg')
    ? 'image/svg+xml'
    : lowPath.endsWith('.webp')
    ? 'image/webp'
    : lowPath.endsWith('.gif')
    ? 'image/gif'
    : lowPath.endsWith('.avif')
    ? 'image/avif'
    : /\.jpe?g$/i.test(lowPath)
    ? 'image/jpeg'
    : 'image/png';
  return `data:${mime};base64,${imgBuf.toString('base64')}`;
}

function parseFirefoxThemeXpiBuffer(
  buf: Buffer,
  fallbackMeta: { id?: string; name?: string; author?: string; description?: string; previewUrl?: string } = {}
) {
  const entries = readZipEntriesFromBuffer(buf);
  const manifestBuf = entries.get('manifest.json') || entries.get('/manifest.json');
  if (!manifestBuf) {
    throw new Error('ملف ثيم Firefox (.xpi) لا يحتوي على manifest.json صالح');
  }
  const manifest = JSON.parse(manifestBuf.toString('utf8'));
  let localeDict: Record<string, any> = {};
  const defLocale = typeof manifest.default_locale === 'string' ? manifest.default_locale : '';
  const localeCandidates = [
    ...(defLocale ? [`_locales/${defLocale}/messages.json`] : []),
    '_locales/ar/messages.json',
    '_locales/en/messages.json',
    '_locales/en_US/messages.json',
  ];
  for (const locPath of localeCandidates) {
    const locBuf = entries.get(locPath);
    if (locBuf) {
      try {
        localeDict = JSON.parse(locBuf.toString('utf8'));
        break;
      } catch {}
    }
  }

  const themeObj =
    (manifest.theme && typeof manifest.theme === 'object' ? manifest.theme : null) ||
    (manifest.dark_theme && typeof manifest.dark_theme === 'object' ? manifest.dark_theme : null) ||
    {};
  const colors = themeObj.colors && typeof themeObj.colors === 'object' ? themeObj.colors : {};
  const images = themeObj.images && typeof themeObj.images === 'object' ? themeObj.images : {};

  const rawName = resolveWebExtLocalizedMessage(String(manifest.name || fallbackMeta.name || 'Firefox Theme'), localeDict);
  const rawDesc = resolveWebExtLocalizedMessage(String(manifest.description || fallbackMeta.description || ''), localeDict);
  const geckoId =
    manifest?.browser_specific_settings?.gecko?.id ||
    manifest?.applications?.gecko?.id ||
    '';

  const frameHex =
    normalizeCssColorToHex(colors.frame) ||
    normalizeCssColorToHex(colors.accentcolor) ||
    normalizeCssColorToHex(colors.frame_inactive);
  const explicitToolbarHex = normalizeCssColorToHex(colors.toolbar);
  const explicitTabSelectedHex = normalizeCssColorToHex(colors.tab_selected);
  const explicitFieldHex = normalizeCssColorToHex(colors.toolbar_field);
  const ntpBgHex =
    normalizeCssColorToHex(colors.ntp_background) ||
    normalizeCssColorToHex(colors.sidebar) ||
    frameHex ||
    explicitToolbarHex ||
    '#1c1b22';

  const barBgHex = frameHex || explicitToolbarHex || ntpBgHex;
  const isBarDark = isColorDarkHex(barBgHex);
  const toolbarBgHex =
    explicitToolbarHex ||
    (isBarDark ? shiftHexBrightness(barBgHex, 14) : shiftHexBrightness(barBgHex, -6));
  const isToolbarDark = isColorDarkHex(toolbarBgHex);
  const tabSelectedBgHex = explicitTabSelectedHex || toolbarBgHex;
  const omniboxBgHex =
    explicitFieldHex ||
    (isToolbarDark ? shiftHexBrightness(toolbarBgHex, -12) : shiftHexBrightness(toolbarBgHex, 10));

  const isDark = isBarDark;
  const surfaceHex = toolbarBgHex;

  const primaryColor =
    normalizeCssColorToHex(colors.tab_line) ||
    normalizeCssColorToHex(colors.toolbar_field_border_focus) ||
    normalizeCssColorToHex(colors.popup_highlight) ||
    normalizeCssColorToHex(colors.icons_attention) ||
    normalizeCssColorToHex(colors.tab_loading) ||
    (isDark ? '#38bdf8' : '#4f46e5');
  const accentSecondary =
    normalizeCssColorToHex(colors.toolbar_field_highlight) ||
    explicitTabSelectedHex ||
    normalizeCssColorToHex(colors.button_background_active) ||
    normalizeCssColorToHex(colors.toolbar_top_separator) ||
    primaryColor;

  const rawFrameText =
    normalizeCssColorToHex(colors.tab_background_text) ||
    normalizeCssColorToHex(colors.textcolor) ||
    normalizeCssColorToHex(colors.toolbar_text);
  const rawToolbarText =
    normalizeCssColorToHex(colors.toolbar_text) ||
    normalizeCssColorToHex(colors.tab_text) ||
    normalizeCssColorToHex(colors.icons) ||
    rawFrameText;
  const rawFieldText =
    normalizeCssColorToHex(colors.toolbar_field_text) ||
    rawToolbarText;

  const textColor = ensureReadableTextHex(rawFrameText || undefined, barBgHex);
  const toolbarTextColor = ensureReadableTextHex(rawToolbarText || undefined, toolbarBgHex);
  const omniboxTextColor = ensureReadableTextHex(rawFieldText || undefined, omniboxBgHex);

  // Strictly honor ONLY explicit manifest theme_frame / headerURL — NEVER blindly grab preview/mockup/icon images
  const headerRel =
    (typeof images.theme_frame === 'string' && images.theme_frame.trim()) ||
    (typeof images.headerURL === 'string' && images.headerURL.trim()) ||
    '';
  const headerImageUrl = headerRel ? lookupZipImageDataUrl(entries, headerRel, 650_000) : undefined;

  const cleanSlug =
    String(fallbackMeta.id || geckoId || rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
      .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '')
      .slice(0, 64) || `fx-theme-${Date.now()}`;

  return {
    id: cleanSlug.startsWith('fx-') ? cleanSlug : `fx-${cleanSlug}`,
    name: rawName.slice(0, 80) || fallbackMeta.name || 'Firefox Theme',
    description: rawDesc.slice(0, 220) || fallbackMeta.description || 'ثيم Firefox أصلي مثبّت من حزمة .xpi',
    version: String(manifest.version || '1.0').slice(0, 32),
    author:
      (typeof manifest.author === 'string' && manifest.author.trim()) ||
      fallbackMeta.author ||
      'Mozilla Firefox Themes',
    isDark,
    bgHex: barBgHex,
    surfaceHex,
    barBgHex,
    toolbarBgHex,
    tabSelectedBgHex,
    omniboxBgHex,
    primaryColor,
    accentSecondary,
    textColor,
    toolbarTextColor,
    omniboxTextColor,
    headerImageUrl,
    wallpaperUrl: undefined,
    rawThemeColors: colors,
  };
}

// ============================================================================
// 1080-Theme Store Catalog (Anime, Cyberpunk, OLED, Minimal, Gaming, Firefox .xpi) + Community Publish
// ============================================================================
const PUBLISHED_THEMES_FILE = path.join(DATA_DIR, 'published-themes.json');
const THEME_LIKES_FILE = path.join(DATA_DIR, 'theme-likes.json');

interface ServerThemePermissions {
  allowWallpaperChange: boolean;
  allowAnimatedWallpaper: boolean;
  allowTransparency: boolean;
  allowBlur: boolean;
  allowCustomAccent: boolean;
  allowReset: boolean;
}

const DEFAULT_FULL_THEME_PERMISSIONS: ServerThemePermissions = {
  allowWallpaperChange: true,
  allowAnimatedWallpaper: true,
  allowTransparency: true,
  allowBlur: true,
  allowCustomAccent: true,
  allowReset: true,
};

interface ServerStoreTheme {
  id: string;
  name: string;
  category: 'firefox' | 'anime' | 'cyberpunk' | 'oled' | 'gaming' | 'minimal' | 'light' | 'nature' | 'coding' | 'community';
  isDark: boolean;
  bgHex: string;
  surfaceHex: string;
  primaryColor: string;
  accentSecondary: string;
  preset: string;
  author: string;
  description: string;
  likes: number;
  isCustom?: boolean;
  createdAt?: string;
  wallpaperUrl?: string;
  animatedWallpaper?: boolean;
  transparencyLevel?: number;
  permissions?: ServerThemePermissions;
  source?: 'amo' | 'xpi' | 'builtin' | 'community';
  xpiUrl?: string;
  amoUrl?: string;
  previewUrl?: string;
  headerImageUrl?: string;
  barBgHex?: string;
  toolbarBgHex?: string;
  tabSelectedBgHex?: string;
  textColor?: string;
  toolbarTextColor?: string;
  omniboxBgHex?: string;
  omniboxTextColor?: string;
  version?: string;
  users?: string;
  rating?: string;
}

const ANIME_WORLDS: Array<[string, string, string, string, string, boolean]> = [
  ['Sakura', '#fff5f7', '#ffffff', '#f43f5e', '#fb7185', false],
  ['Akatsuki', '#0c0608', '#170b0f', '#dc2626', '#f97316', true],
  ['Shibuya', '#09091a', '#13132b', '#ec4899', '#22d3ee', true],
  ['Kyoto', '#080e1c', '#101b33', '#38bdf8', '#818cf8', true],
  ['Ghibli', '#f2faf5', '#ffffff', '#10b981', '#84cc16', false],
  ['Kamado', '#07141c', '#0f2330', '#06b6d4', '#38bdf8', true],
  ['Gojo', '#0b081a', '#161130', '#a855f7', '#38bdf8', true],
  ['Eva-01', '#110a1c', '#1c122e', '#a855f7', '#84cc16', true],
  ['Pochita', '#0b090a', '#181315', '#ef4444', '#f59e0b', true],
  ['BlueLock', '#060c1a', '#0d1933', '#2563eb', '#38bdf8', true],
  ['Sung', '#070612', '#100e24', '#7c3aed', '#6366f1', true],
  ['Momiji', '#fff8f2', '#ffffff', '#ea580c', '#f59e0b', false],
  ['Miku', '#07151a', '#0f242c', '#14b8a6', '#22d3ee', true],
  ['Torii', '#0c0b14', '#161424', '#f43f5e', '#a855f7', true],
  ['Mochi', '#fdf6fb', '#ffffff', '#ec4899', '#a78bfa', false],
  ['Eldia', '#0c120e', '#152019', '#16a34a', '#eab308', true],
  ['GrandLine', '#f4faff', '#ffffff', '#0284c7', '#f59e0b', false],
  ['Chihiro', '#160d0b', '#241612', '#f59e0b', '#ef4444', true],
];

const ANIME_SCENES_10 = [
  'Blossom Shrine',
  'Crimson Moon',
  'Rainy Crossing',
  'Sky Lanterns',
  'Katana Mist',
  'Starlight Train',
  'Festival Night',
  'Paper Crane',
  'Sunset Rooftop',
  'Spirit River',
];

const ANIME_CREATORS = [
  'Haruka Studio',
  'Kaito Designs',
  'Renji Lab',
  'Aoi Craft',
  'Sora Collective',
  'Yuki Atelier',
];

const GENERAL_CAT_CONFIG: Record<
  Exclude<ServerStoreTheme['category'], 'anime' | 'community' | 'firefox'>,
  {
    preset: string;
    prefixes: string[];
    nouns: string[];
    palettes: Array<[string, string, string, string, boolean]>;
    authors: string[];
  }
> = {
  cyberpunk: {
    preset: 'cyberpunk',
    prefixes: ['Night City', 'Synthwave', 'Hyperion', 'Chrome', 'Plasma', 'Holo', 'Kowloon', 'Orbital', 'Glitch', 'Valkyrie', 'Laser', 'Phantom', 'Cyber'],
    nouns: ['Horizon', 'Mirage', 'Circuit', 'Overdrive', 'District', 'Matrix', 'Beacon', 'Vector', 'Pulse', 'Grid'],
    palettes: [
      ['#0d0719', '#180f2b', '#ec4899', '#22d3ee', true],
      ['#0a0a1a', '#141430', '#f43f5e', '#a855f7', true],
      ['#07121c', '#0e1f2e', '#06b6d4', '#f472b6', true],
      ['#12081a', '#1e102b', '#eab308', '#ec4899', true],
    ],
    authors: ['NightLab', 'SynthForge', 'BladeUI', 'ChromeWorks'],
  },
  oled: {
    preset: 'oled_black',
    prefixes: ['Obsidian', 'AMOLED', 'Pitch', 'Stealth', 'Noir', 'Eclipse', 'Graphite', 'Velvet', 'Carbon', 'Abyssal', 'Monolith', 'Shadow', 'Onyx'],
    nouns: ['Void', 'Cobalt', 'Ink', 'Titanium', 'Slate', 'Edge', 'Depth', 'Zero', 'Prism', 'Silent'],
    palettes: [
      ['#000000', '#0a0a0d', '#38bdf8', '#6366f1', true],
      ['#000000', '#0d0d11', '#f8fafc', '#94a3b8', true],
      ['#000000', '#0b0b0f', '#10b981', '#06b6d4', true],
      ['#020204', '#0d0d14', '#f43f5e', '#a855f7', true],
    ],
    authors: ['PureBlack Studio', 'ZeroNit Lab', 'OLED Craft', 'MonoFoundry'],
  },
  gaming: {
    preset: 'gaming_rgb',
    prefixes: ['Apex', 'Valorant', 'Razer', 'Nitro', 'Overclock', 'Quantum', 'Esports', 'Turbo', 'Striker', 'Vortex', 'Phantom', 'Cobalt', 'Arcane'],
    nouns: ['Arena', 'Chroma', 'Spike', 'Reactor', 'Deck', 'Boost', 'Spectrum', 'Clutch', 'Vanguard', 'Core'],
    palettes: [
      ['#0b0718', '#150f29', '#a855f7', '#22d3ee', true],
      ['#091410', '#11241c', '#22c55e', '#06b6d4', true],
      ['#17090e', '#261018', '#f43f5e', '#fb923c', true],
      ['#090e1c', '#121b33', '#3b82f6', '#ec4899', true],
    ],
    authors: ['FPS Collective', 'RGB Lab', 'ArenaUX', 'FrameBoost'],
  },
  minimal: {
    preset: 'minimal',
    prefixes: ['Nordic', 'Swiss', 'Focus', 'Mono', 'Soft', 'Studio', 'Airy', 'Calm', 'Draft', 'Quiet', 'Clear', 'Pure', 'Clean'],
    nouns: ['Grid', 'Paper', 'Stone', 'Ash', 'Canvas', 'Desk', 'Slate', 'Linen', 'Line', 'Space'],
    palettes: [
      ['#f8fafc', '#ffffff', '#4f46e5', '#0ea5e9', false],
      ['#f3f5f8', '#ffffff', '#0f172a', '#64748b', false],
      ['#111318', '#1b1e26', '#94a3b8', '#38bdf8', true],
      ['#f5f5f4', '#ffffff', '#0284c7', '#14b8a6', false],
    ],
    authors: ['SwissType', 'CalmUI', 'NordicCraft', 'BlankSpace'],
  },
  light: {
    preset: 'minimal',
    prefixes: ['Frosted', 'Pearl', 'Cloud', 'Sky', 'Crystal', 'Morning', 'Porcelain', 'Mint', 'Sunlit', 'Alabaster', 'Silver', 'Silk', 'Breeze'],
    nouns: ['Daylight', 'Glass', 'Ivory', 'Dew', 'Mist', 'Halo', 'Horizon', 'Snow', 'Sand', 'Whisper'],
    palettes: [
      ['#f0f7ff', '#ffffff', '#0284c7', '#6366f1', false],
      ['#f7f9fc', '#ffffff', '#2563eb', '#38bdf8', false],
      ['#fdfbf7', '#ffffff', '#d97706', '#f59e0b', false],
      ['#f2fbf7', '#ffffff', '#059669', '#10b981', false],
    ],
    authors: ['Daylight Lab', 'GlassWork', 'BrightStudio', 'AeroLight'],
  },
  nature: {
    preset: 'nature',
    prefixes: ['Emerald', 'Moss', 'Alpine', 'Ocean', 'Desert', 'Bamboo', 'Northern', 'Rainy', 'Jade', 'Meadow', 'Cedar', 'Coral', 'Glacier'],
    nouns: ['Forest', 'Canopy', 'Pine', 'Reef', 'Sage', 'Grove', 'Aurora', 'Valley', 'Spring', 'Bloom'],
    palettes: [
      ['#071711', '#0f261d', '#10b981', '#84cc16', true],
      ['#f0faf4', '#ffffff', '#059669', '#0d9488', false],
      ['#08141c', '#102430', '#06b6d4', '#10b981', true],
      ['#f3faf7', '#ffffff', '#16a34a', '#22c55e', false],
    ],
    authors: ['TerraDesign', 'BioPalette', 'FjordStudio', 'LeafCraft'],
  },
  coding: {
    preset: 'dark',
    prefixes: ['Dracula', 'OneDark', 'Catppuccin', 'TokyoNight', 'Nord', 'Gruvbox', 'Monokai', 'Solarized', 'JetBrains', 'GitHub', 'Sublime', 'Vitesse', 'Rosé'],
    nouns: ['IDE', 'Terminal', 'Kernel', 'Syntax', 'Compiler', 'Shader', 'Debug', 'Runtime', 'Shell', 'Matrix'],
    palettes: [
      ['#1e1f29', '#282a36', '#bd93f9', '#ff79c6', true],
      ['#1a1b26', '#24283b', '#7aa2f7', '#bb9af7', true],
      ['#1e1e2e', '#29293e', '#cba6f7', '#89b4fa', true],
      ['#0d1117', '#161b22', '#58a6ff', '#3fb950', true],
    ],
    authors: ['DevFoundry', 'CompilerUI', 'CodePalette', 'TerminalLab'],
  },
};

function build1080ThemeCatalog(): ServerStoreTheme[] {
  const list: ServerStoreTheme[] = [];
  const usedNames = new Set<string>();

  const claimUniqueName = (candidate: string, fallbackSalt: number): string => {
    let clean = candidate.trim();
    if (!usedNames.has(clean)) {
      usedNames.add(clean);
      return clean;
    }
    const variants = ['Alt', 'Dusk', 'Dawn', 'Prime', 'Prism', 'Echo', 'Drift', 'Aura', 'Vesper', 'Glow'];
    for (const v of variants) {
      const next = `${clean} · ${v}`;
      if (!usedNames.has(next)) {
        usedNames.add(next);
        return next;
      }
    }
    const finalName = `${clean} · ${fallbackSalt}`;
    usedNames.add(finalName);
    return finalName;
  };

  // 180 completely distinct custom Anime themes (18 worlds x 10 distinct scenes)
  for (let i = 0; i < 180; i++) {
    const world = ANIME_WORLDS[i % ANIME_WORLDS.length];
    const sceneIdx = Math.floor(i / ANIME_WORLDS.length) % ANIME_SCENES_10.length;
    const scene = ANIME_SCENES_10[sceneIdx];
    const uniqueName = claimUniqueName(`${world[0]} · ${scene}`, i + 1);
    const isDark = world[5];
    const creator = ANIME_CREATORS[i % ANIME_CREATORS.length];
    const animated = i % 3 !== 2;
    const transparency = isDark ? 28 + ((i * 7) % 30) : 22 + ((i * 5) % 25);
    list.push({
      id: `vtheme-anime-${i + 1}`,
      name: uniqueName,
      category: 'anime',
      isDark,
      bgHex: world[1],
      surfaceHex: world[2],
      primaryColor: world[3],
      accentSecondary: world[4],
      preset: isDark ? 'cyberpunk' : 'minimal',
      author: creator,
      description: `ثيم "${uniqueName}" بصلاحية تغيير الخلفية والشفافية والحركة السلسة على GPU.`,
      likes: 120 + ((i * 37) % 880),
      wallpaperUrl: isDark ? 'gradient:aurora' : 'gradient:daylight',
      animatedWallpaper: animated,
      transparencyLevel: transparency,
      permissions: { ...DEFAULT_FULL_THEME_PERMISSIONS },
    });
  }

  // Remaining 900 themes distributed across 7 categories with unique Prefix + Noun pairs
  const cats = Object.keys(GENERAL_CAT_CONFIG) as Array<keyof typeof GENERAL_CAT_CONFIG>;
  for (let i = 0; i < 900; i++) {
    const cat = cats[i % cats.length];
    const cfg = GENERAL_CAT_CONFIG[cat];
    const idxInCat = Math.floor(i / cats.length);
    const prefix = cfg.prefixes[idxInCat % cfg.prefixes.length];
    const noun = cfg.nouns[Math.floor(idxInCat / cfg.prefixes.length) % cfg.nouns.length];
    const uniqueName = claimUniqueName(`${prefix} ${noun}`, i + 1);
    const pal = cfg.palettes[idxInCat % cfg.palettes.length];
    const animated = i % 2 === 0;
    const transparency = pal[4] ? 24 + ((i * 5) % 28) : 18 + ((i * 7) % 24);
    list.push({
      id: `vtheme-${cat}-${i + 1}`,
      name: uniqueName,
      category: cat,
      isDark: pal[4],
      bgHex: pal[0],
      surfaceHex: pal[1],
      primaryColor: pal[2],
      accentSecondary: pal[3],
      preset: cfg.preset,
      author: cfg.authors[idxInCat % cfg.authors.length],
      description: `ثيم "${uniqueName}" — يدعم تغيير الخلفية، التحريك، والشفافية الكاملة.`,
      likes: 65 + ((i * 29) % 740),
      wallpaperUrl: pal[4] ? 'gradient:midnight' : 'gradient:pearl',
      animatedWallpaper: animated,
      transparencyLevel: transparency,
      permissions: { ...DEFAULT_FULL_THEME_PERMISSIONS },
    });
  }
  return list;
}

const CATALOG_1080_THEMES = build1080ThemeCatalog();

function loadPublishedThemes(): ServerStoreTheme[] {
  try {
    if (!fs.existsSync(PUBLISHED_THEMES_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(PUBLISHED_THEMES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item: ServerStoreTheme) => {
      if (!item || typeof item !== 'object') return item;
      const cleanHeader = isSuspiciousPreviewDataUrl(item.headerImageUrl) ? undefined : item.headerImageUrl;
      const barHex = item.barBgHex || item.bgHex || '#1c1b22';
      const toolbarHex =
        item.toolbarBgHex ||
        item.surfaceHex ||
        (isColorDarkHex(barHex) ? shiftHexBrightness(barHex, 14) : shiftHexBrightness(barHex, -6));
      const omniboxHex =
        item.omniboxBgHex ||
        (isColorDarkHex(toolbarHex) ? shiftHexBrightness(toolbarHex, -12) : shiftHexBrightness(toolbarHex, 10));
      return {
        ...item,
        headerImageUrl: cleanHeader,
        barBgHex: barHex,
        toolbarBgHex: toolbarHex,
        tabSelectedBgHex: item.tabSelectedBgHex || toolbarHex,
        omniboxBgHex: omniboxHex,
        textColor: ensureReadableTextHex(item.textColor, barHex),
        toolbarTextColor: ensureReadableTextHex(item.toolbarTextColor || item.textColor, toolbarHex),
        omniboxTextColor: ensureReadableTextHex(item.omniboxTextColor || item.toolbarTextColor || item.textColor, omniboxHex),
      };
    });
  } catch {
    return [];
  }
}

function savePublishedThemes(list: ServerStoreTheme[]) {
  fs.writeFileSync(PUBLISHED_THEMES_FILE, JSON.stringify(list.slice(0, 500), null, 2));
}

function loadThemeLikesMap(): Record<string, number> {
  try {
    if (!fs.existsSync(THEME_LIKES_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(THEME_LIKES_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveThemeLikesMap(map: Record<string, number>) {
  fs.writeFileSync(THEME_LIKES_FILE, JSON.stringify(map, null, 2));
}

// ============================================================================
// Multi-Factor Trust Vault Store
// ============================================================================
interface VaultAccountRecord {
  accountId: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  encryptedPassword: string;
  backupEmailHash?: string;
  backupEmailMasked?: string | null;
  recoveryHash: string;
  recoverySalt: string;
  deviceHashes: string[];
  networkSubnets: string[];
  registeredIp: string;
  autosave: any;
  lastAutosaveAt: string;
  createdAt: string;
}

interface PortalCodeChallenge {
  challengeId: string;
  email: string;
  mode: 'register' | 'login' | 'switch';
  displayName?: string;
  code: string;
  firebaseUid?: string;
  createdAt: number;
  attempts: number;
}

interface VaultStore {
  accounts: VaultAccountRecord[];
  sessions: Record<string, { accountId: string; createdAt: number }>;
  challenges: Record<string, { accountId: string; createdAt: number; hwHash: string; subnet: string }>;
  portalChallenges?: Record<string, PortalCodeChallenge>;
}

function loadVault(): VaultStore {
  try {
    if (fs.existsSync(VAULT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8'));
      return {
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        challenges: parsed.challenges && typeof parsed.challenges === 'object' ? parsed.challenges : {},
        portalChallenges:
          parsed.portalChallenges && typeof parsed.portalChallenges === 'object' ? parsed.portalChallenges : {},
      };
    }
  } catch {}
  return { accounts: [], sessions: {}, challenges: {}, portalChallenges: {} };
}

function saveVault(vault: VaultStore) {
  fs.writeFileSync(VAULT_FILE, JSON.stringify(vault, null, 2), { mode: 0o600 });
}

function getClientIpAndSubnet(req: Request): { ip: string; subnet: string } {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const raw = fwd || req.socket.remoteAddress || '127.0.0.1';
  const ip = raw.replace(/^::ffff:/i, '');
  if (net.isIPv4(ip)) {
    const parts = ip.split('.');
    return { ip, subnet: `${parts[0]}.${parts[1]}.${parts[2]}.0/24` };
  }
  const segs = ip.split(':').slice(0, 4).join(':');
  return { ip, subnet: `${segs}::/64` };
}

function maskEmail(email: string): string {
  const [user, dom] = String(email || '').split('@');
  if (!dom) return '***';
  const head = user.slice(0, 2);
  return `${head}***@${dom}`;
}

function toPublicProfile(acc: VaultAccountRecord) {
  return {
    accountId: acc.accountId,
    email: acc.email,
    displayName: acc.displayName,
    registeredIp: acc.registeredIp,
    networkSubnet: acc.networkSubnets[0] || '',
    backupEmailMasked: acc.backupEmailMasked || null,
    hasBackupEmail: Boolean(acc.backupEmailHash),
    deviceCount: acc.deviceHashes.length,
    networkCount: acc.networkSubnets.length,
    trustScore: Math.min(
      100,
      45 + (acc.deviceHashes.length > 0 ? 25 : 0) + (acc.backupEmailHash ? 15 : 0) + (acc.recoveryHash ? 15 : 0)
    ),
    lastAutosaveAt: acc.lastAutosaveAt,
  };
}

// ============================================================================
// Offline YouTube Videos Cache Helper
// ============================================================================
interface OfflineVideoRecord {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
  thumbnailDataUrl?: string;
  watchUrl: string;
  fileSize: number;
  mimeType: string;
  savedAt: string;
}

function loadOfflineVideosIndex(): OfflineVideoRecord[] {
  try {
    if (!fs.existsSync(OFFLINE_VIDEOS_INDEX)) return [];
    const list = JSON.parse(fs.readFileSync(OFFLINE_VIDEOS_INDEX, 'utf8'));
    if (!Array.isArray(list)) return [];
    return list.filter((item) => {
      if (!item?.videoId) return false;
      const safeId = sanitizeFilename(item.videoId, '');
      if (!safeId) return false;
      const p = safePathWithin(OFFLINE_VIDEOS_DIR, path.join(OFFLINE_VIDEOS_DIR, `${safeId}.mp4`));
      return fs.existsSync(p);
    });
  } catch {
    return [];
  }
}

function saveOfflineVideosIndex(list: OfflineVideoRecord[]) {
  fs.writeFileSync(OFFLINE_VIDEOS_INDEX, JSON.stringify(list, null, 2));
}

// ============================================================================
// Offline & LAN Group Messaging Store + SSE Broadcast
// ============================================================================
interface OfflineGroupRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  createdBy: string;
  createdByAvatar?: string;
  createdAt: string;
}

interface OfflineMessageRecord {
  id: string;
  groupId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  createdAt: string;
}

interface OfflineMessagesStore {
  groups: OfflineGroupRecord[];
  messages: OfflineMessageRecord[];
}

function loadMessagesStore(): OfflineMessagesStore {
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      return {
        groups: Array.isArray(parsed.groups) ? parsed.groups : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      };
    }
  } catch {}
  return { groups: [], messages: [] };
}

function saveMessagesStore(store: OfflineMessagesStore) {
  const trimmed: OfflineMessagesStore = {
    groups: store.groups.slice(-200),
    messages: store.messages.slice(-2000),
  };
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(trimmed, null, 2));
}

const sseMessageClients = new Set<Response>();

function broadcastMessageEvent(event: string, payload: unknown) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseMessageClients) {
    try {
      client.write(frame);
    } catch {
      sseMessageClients.delete(client);
    }
  }
}

// ============================================================================
// Throttled Downloads Manager
// ============================================================================
interface ManagedDownload {
  id: string;
  filename: string;
  url: string;
  size: string;
  progress: number;
  status: 'downloading' | 'paused' | 'completed' | 'failed';
  speedLimitKbps: number;
  currentSpeedKbps: number;
  downloadedBytes: number;
  totalBytes: number;
  filePath: string;
  netDownlinkMbps?: number;
  error?: string;
  abortController?: AbortController;
}

const managedDownloads = new Map<string, ManagedDownload>();
let globalDownloadSpeedLimitKbps = 0;

function serializeDownload(d: ManagedDownload) {
  const state: 'in_progress' | 'complete' | 'interrupted' =
    d.status === 'completed'
      ? 'complete'
      : d.status === 'failed'
      ? 'interrupted'
      : 'in_progress';
  const totalBytes = d.totalBytes > 0 ? d.totalBytes : -1;
  const bytesReceived = Math.max(0, d.downloadedBytes || 0);
  const progress =
    d.status === 'completed'
      ? 100
      : totalBytes > 0
      ? Math.min(99, Math.floor((bytesReceived / totalBytes) * 100))
      : -1;

  return {
    id: d.id,
    filename: d.filename,
    size: d.size,
    progress,
    status: d.status,
    state,
    canResume: d.status === 'paused' || (d.status === 'failed' && bytesReceived > 0),
    url: d.url,
    speedLimitKbps: d.speedLimitKbps,
    currentSpeedKbps: d.currentSpeedKbps,
    downloadedBytes: bytesReceived,
    bytesReceived,
    totalBytes,
    error: d.error,
  };
}

function formatBytesHuman(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

type StoredProxyCookie = { value: string; httpOnly: boolean };
const domainCookieJar = new Map<string, Map<string, StoredProxyCookie>>();

function normalizeCookieDomainAttr(rawDomain: string, requestHost: string): string | null {
  const clean = String(rawDomain || '').trim().replace(/^\.+/, '').toLowerCase();
  if (!clean || !clean.includes('.')) return null;
  if (requestHost === clean || requestHost.endsWith(`.${clean}`)) return clean;
  return null;
}

function collectMatchedCookiesForUrl(u: URL): Map<string, StoredProxyCookie> {
  const host = u.hostname.toLowerCase();
  const collected = new Map<string, StoredProxyCookie>();
  if (/(?:^|\.)(?:youtube\.com|google\.com)$/i.test(host)) {
    collected.set('SOCS', {
      value: 'CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMxMTE0LjA3X3AwGgJlbiADGgYIgJnPpwY',
      httpOnly: false,
    });
    collected.set('PREF', { value: 'f6=40000400&hl=ar&gl=US', httpOnly: false });
  }
  const parts = host.split('.');
  // Broad parent domain first, more specific subdomain last
  for (let i = Math.max(0, parts.length - 2); i >= 0; i--) {
    const candHost = parts.slice(i).join('.');
    const jar = domainCookieJar.get(candHost);
    if (jar) {
      for (const [k, v] of jar.entries()) {
        collected.set(k, v);
      }
    }
  }
  return collected;
}

function getCookieHeaderForUrl(u: URL): string {
  const collected = collectMatchedCookiesForUrl(u);
  return Array.from(collected.entries())
    .map(([k, v]) => `${k}=${v.value}`)
    .join('; ');
}

function getClientVisibleCookiesForUrl(u: URL): Record<string, string> {
  const collected = collectMatchedCookiesForUrl(u);
  const out: Record<string, string> = {};
  for (const [k, v] of collected.entries()) {
    if (!v.httpOnly) out[k] = v.value;
  }
  return out;
}

function applySetCookieStringForHost(requestHost: string, rawLine: string, fromClientJs = false) {
  const segments = String(rawLine || '').split(';');
  const pair = (segments[0] || '').trim();
  if (!pair) return;
  const eqIdx = pair.indexOf('=');
  if (eqIdx <= 0) return;
  const name = pair.slice(0, eqIdx).trim();
  const val = pair.slice(eqIdx + 1).trim();
  if (!name || name === 'ax_px_ref' || name.length > 120 || val.length > 3200) return;

  let targetDomain = requestHost;
  let shouldDelete = false;
  let isHttpOnly = false;
  for (let i = 1; i < segments.length; i++) {
    const attr = segments[i].trim();
    if (!attr) continue;
    const low = attr.toLowerCase();
    if (low === 'httponly' && !fromClientJs) {
      isHttpOnly = true;
    } else if (low.startsWith('domain=')) {
      const parsedDom = normalizeCookieDomainAttr(attr.slice(7), requestHost);
      if (!parsedDom) return;
      targetDomain = parsedDom;
    } else if (low.startsWith('max-age=')) {
      const maxAgeNum = Number(attr.slice(8).trim());
      if (Number.isFinite(maxAgeNum) && maxAgeNum <= 0) shouldDelete = true;
    } else if (low.startsWith('expires=')) {
      const expMs = Date.parse(attr.slice(8).trim());
      if (Number.isFinite(expMs) && expMs <= Date.now()) shouldDelete = true;
    }
  }

  if (domainCookieJar.size >= 120 && !domainCookieJar.has(targetDomain)) {
    const oldestHost = domainCookieJar.keys().next().value;
    if (oldestHost) domainCookieJar.delete(oldestHost);
  }
  const jar = domainCookieJar.get(targetDomain) || new Map<string, StoredProxyCookie>();
  if (shouldDelete) {
    jar.delete(name);
    if (jar.size === 0) domainCookieJar.delete(targetDomain);
    return;
  }
  if (jar.size >= 60 && !jar.has(name)) {
    const first = jar.keys().next().value;
    if (first) jar.delete(first);
  }
  jar.set(name, { value: val, httpOnly: isHttpOnly });
  domainCookieJar.set(targetDomain, jar);
}

function storeCookiesFromResponse(u: URL, upstream: globalThis.Response) {
  try {
    const host = u.hostname.toLowerCase();
    const rawCookies: string[] =
      typeof (upstream.headers as any).getSetCookie === 'function'
        ? (upstream.headers as any).getSetCookie()
        : [];
    if (!rawCookies.length) {
      const single = upstream.headers.get('set-cookie');
      if (single) rawCookies.push(single);
    }
    if (!rawCookies.length) return;
    for (const line of rawCookies) {
      applySetCookieStringForHost(host, line, false);
    }
  } catch {}
}

async function pumpManagedDownload(dl: ManagedDownload) {
  const controller = new AbortController();
  dl.abortController = controller;
  dl.status = 'downloading';
  dl.error = undefined;

  let ws: fs.WriteStream | null = null;
  let stallTimer: ReturnType<typeof setTimeout> | null = null;
  const resetStall = () => {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      try {
        controller.abort();
      } catch {}
    }, 25000);
  };
  try {
    resetStall();
    const valid = await validateSafeExternalUrl(dl.url);
    const headers: Record<string, string> = {
      ...getDesktopClientHintsHeaders(true, false),
      Accept: '*/*',
      Referer: `${valid.origin}/`,
    };
    const cookieHdr = getCookieHeaderForUrl(valid);
    if (cookieHdr) headers['Cookie'] = cookieHdr;
    if (dl.downloadedBytes > 0) {
      headers['Range'] = `bytes=${dl.downloadedBytes}-`;
    }

    let resp: globalThis.Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        resp = await safeExternalFetch(valid.toString(), { headers, signal: controller.signal });
        resetStall();
        if (resp.status === 416 && dl.downloadedBytes > 0) {
          dl.downloadedBytes = 0;
          delete headers['Range'];
          continue;
        }
        break;
      } catch (e: any) {
        if (attempt === 1 || e?.name === 'AbortError') throw e;
        await new Promise((r) => setTimeout(r, 350));
      }
    }
    if (!resp || (!resp.ok && resp.status !== 206)) {
      throw new Error(`HTTP ${resp?.status || 502}`);
    }
    const disp = resp.headers.get('content-disposition') || '';
    if (disp && !dl.downloadedBytes) {
      const realName = extractFilenameFromHeadersOrUrl(disp, valid, dl.filename);
      if (realName && realName !== dl.filename) {
        dl.filename = realName;
      }
    }
    const isResume = resp.status === 206;
    if (!isResume) {
      dl.downloadedBytes = 0;
    }
    const contentLen = Number(resp.headers.get('content-length') || 0);
    if (contentLen > 0) {
      dl.totalBytes = isResume ? dl.downloadedBytes + contentLen : contentLen;
      dl.size = formatBytesHuman(dl.totalBytes);
    }

    const reader = resp.body?.getReader();
    if (!reader) {
      const buf = Buffer.from(await resp.arrayBuffer());
      fs.writeFileSync(dl.filePath, buf);
      dl.downloadedBytes = buf.length;
      dl.totalBytes = buf.length;
      dl.size = formatBytesHuman(buf.length);
      dl.progress = 100;
      dl.status = 'completed';
      dl.currentSpeedKbps = 0;
      return;
    }

    const mbps = Number(dl.netDownlinkMbps || 25);
    const highWaterMark = mbps >= 20 ? 512 * 1024 : mbps >= 5 ? 256 * 1024 : 64 * 1024;
    ws = fs.createWriteStream(dl.filePath, { flags: isResume ? 'a' : 'w', highWaterMark });
    let windowStart = Date.now();
    let windowBytes = 0;

    while (true) {
      if (dl.status !== 'downloading') break;
      const { done, value } = await reader.read();
      if (done) break;
      resetStall();
      if (!value || !value.length) continue;

      const chunkOk = ws.write(Buffer.from(value));
      if (!chunkOk) {
        await new Promise<void>((res) => ws!.once('drain', () => res()));
      }
      dl.downloadedBytes += value.length;
      windowBytes += value.length;
      if (dl.totalBytes > 0) {
        dl.progress = Math.min(99, Math.floor((dl.downloadedBytes / dl.totalBytes) * 100));
      } else {
        dl.size = formatBytesHuman(dl.downloadedBytes);
        dl.progress = -1;
      }

      const elapsedMs = Math.max(1, Date.now() - windowStart);
      dl.currentSpeedKbps = Math.round(windowBytes / 1024 / (elapsedMs / 1000));

      const effectiveLimit = dl.speedLimitKbps > 0 ? dl.speedLimitKbps : globalDownloadSpeedLimitKbps;
      if (effectiveLimit > 0) {
        const expectedMs = (windowBytes / 1024 / effectiveLimit) * 1000;
        if (expectedMs > elapsedMs) {
          await new Promise((r) => setTimeout(r, Math.min(1000, expectedMs - elapsedMs)));
        }
      }
      if (elapsedMs > 1200) {
        windowStart = Date.now();
        windowBytes = 0;
      }
    }

    await new Promise<void>((res) => ws!.end(() => res()));
    if (dl.status === 'downloading') {
      dl.progress = 100;
      dl.totalBytes = dl.downloadedBytes;
      dl.size = formatBytesHuman(dl.downloadedBytes);
      dl.status = 'completed';
      dl.currentSpeedKbps = 0;
    }
  } catch (err: any) {
    try {
      ws?.end();
    } catch {}
    const currentStatus = dl.status as ManagedDownload['status'];
    if (currentStatus === 'paused') return;
    if (err?.name === 'AbortError' && currentStatus !== 'downloading') return;
    dl.status = 'failed';
    dl.currentSpeedKbps = 0;
    dl.error = err?.message || 'فشل التحميل';
  } finally {
    if (stallTimer) clearTimeout(stallTimer);
  }
}

// ============================================================================
// Live YouTube Video Fetchers (YT Data API -> Live YT HTML ytInitialData -> Piped)
// ============================================================================
function extractYtInitialData(html: string): any | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const m of markers) {
    const idx = html.indexOf(m);
    if (idx === -1) continue;
    const start = html.indexOf('{', idx + m.length);
    if (start === -1) continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < html.length && i < start + 900000; i++) {
      const ch = html[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(html.slice(start, i + 1));
            } catch {
              break;
            }
          }
        }
      }
    }
  }
  return null;
}

function collectVideoRenderers(node: any, out: any[] = [], depth = 0): any[] {
  if (!node || typeof node !== 'object' || depth > 14 || out.length >= 30) return out;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, depth + 1);
      if (out.length >= 30) break;
    }
    return out;
  }
  if (node.videoRenderer && node.videoRenderer.videoId) {
    out.push(node.videoRenderer);
  }
  if (node.compactVideoRenderer && node.compactVideoRenderer.videoId) {
    out.push(node.compactVideoRenderer);
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, depth + 1);
      if (out.length >= 30) break;
    }
  }
  return out;
}

const ytSearchCache = new Map<string, { videos: any[]; source: string; ts: number }>();
const YT_CACHE_TTL_MS = 3 * 60 * 1000;

function formatDurationSeconds(secRaw: unknown): string {
  const sec = Math.max(0, Math.floor(Number(secRaw || 0)));
  if (!sec) return 'HD';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

async function fetchDailymotionVideos(query: string, limit = 16): Promise<any[]> {
  try {
    const clean = query.trim();
    const params = new URLSearchParams({
      limit: String(Math.min(24, Math.max(4, limit))),
      fields: 'id,title,duration,thumbnail_480_url,thumbnail_720_url,owner.screenname,views_total',
      flags: 'no_live',
    });
    if (clean) {
      params.set('search', clean);
    } else {
      params.set('sort', 'trending');
    }
    const r = await fetch(`https://api.dailymotion.com/videos?${params.toString()}`, {
      headers: { 'User-Agent': DESKTOP_UA },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return [];
    const json: any = await r.json();
    const list = Array.isArray(json?.list) ? json.list : [];
    return list
      .filter((v: any) => v?.id && v?.title && Number(v.duration || 0) >= 8 && Number(v.duration || 0) <= 3600)
      .map((v: any) => {
        const dmId = String(v.id);
        return {
          videoId: `dm_${dmId}`,
          provider: 'dailymotion',
          dailymotionId: dmId,
          offlineCapable: true,
          title: String(v.title || 'HD Video').slice(0, 140),
          channel: String(v['owner.screenname'] || 'Dailymotion HD'),
          duration: formatDurationSeconds(v.duration),
          durationSec: Math.max(15, Number(v.duration || 120)),
          views: v.views_total ? `${Number(v.views_total).toLocaleString()} views` : 'HD Offline-Ready',
          category: clean || 'شائع · جاهز بدون نت',
          thumbnail: v.thumbnail_720_url || v.thumbnail_480_url || `https://www.dailymotion.com/thumbnail/video/${dmId}`,
          watchUrl: `https://www.dailymotion.com/video/${dmId}`,
          embedUrl: `https://www.dailymotion.com/embed/video/${dmId}?autoplay=1`,
        };
      });
  } catch {
    return [];
  }
}

async function downloadDailymotionToMp4(
  dmId: string,
  targetFile: string,
  maxSeconds = 420
): Promise<{ size: number; mimeType: string }> {
  if (!/^[a-zA-Z0-9]{4,24}$/.test(dmId)) {
    throw new Error('معرف فيديو غير صالح');
  }
  const ua =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';
  const metaResp = await fetch(
    `https://www.dailymotion.com/player/metadata/video/${encodeURIComponent(dmId)}`,
    {
      headers: {
        'User-Agent': ua,
        Referer: 'https://www.dailymotion.com/',
      },
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!metaResp.ok) throw new Error(`تعذر جلب بيانات الفيديو (${metaResp.status})`);
  const setCookies =
    typeof (metaResp.headers as any).getSetCookie === 'function'
      ? (metaResp.headers as any).getSetCookie()
      : [];
  const cookieHeader = setCookies.map((c: string) => String(c).split(';')[0]).filter(Boolean).join('; ');
  const metaJson: any = await metaResp.json();
  if (metaJson?.error) {
    throw new Error(metaJson.error?.raw_message || 'الفيديو غير متاح للتنزيل');
  }
  const qualities = metaJson?.qualities || {};
  const m3u8Url =
    qualities?.auto?.[0]?.url ||
    qualities?.['720']?.[0]?.url ||
    qualities?.['480']?.[0]?.url ||
    qualities?.['380']?.[0]?.url ||
    '';
  if (!m3u8Url) {
    throw new Error('تعذر العثور على رابط البث المباشر للفيديو');
  }
  await validateSafeExternalUrl(m3u8Url);

  const hdrs = `Referer: https://www.dailymotion.com/\r\nOrigin: https://www.dailymotion.com\r\n${
    cookieHeader ? `Cookie: ${cookieHeader}\r\n` : ''
  }`;
  const tmpFile = `${targetFile}.tmp.mp4`;
  try {
    await new Promise<void>((resolve, reject) => {
      execFile(
        'ffmpeg',
        [
          '-y',
          '-loglevel',
          'error',
          '-user_agent',
          ua,
          '-headers',
          hdrs,
          '-i',
          m3u8Url,
          '-t',
          String(maxSeconds),
          '-c',
          'copy',
          '-bsf:a',
          'aac_adtstoasc',
          '-movflags',
          '+faststart',
          '-fs',
          String(85 * 1024 * 1024),
          tmpFile,
        ],
        { timeout: 55000 },
        (err, _stdout, stderr) => {
          if (err) reject(new Error(String(stderr || err.message || 'ffmpeg failed').slice(0, 220)));
          else resolve();
        }
      );
    });
    const st = fs.statSync(tmpFile);
    if (st.size < 8192) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {}
      throw new Error('ملف الفيديو الناتج غير مكتمل');
    }
    fs.renameSync(tmpFile, targetFile);
    return { size: st.size, mimeType: 'video/mp4' };
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {}
    throw err;
  }
}

async function downloadDirectMediaToMp4(
  rawUrl: string,
  targetFile: string
): Promise<{ size: number; mimeType: string }> {
  const valid = await validateSafeExternalUrl(rawUrl);
  const urlStr = valid.toString();
  if (/\.m3u8(\?|#|$)/i.test(valid.pathname)) {
    const tmpFile = `${targetFile}.tmp.mp4`;
    try {
      await new Promise<void>((resolve, reject) => {
        execFile(
          'ffmpeg',
          [
            '-y',
            '-loglevel',
            'error',
            '-user_agent',
            DESKTOP_UA,
            '-i',
            urlStr,
            '-t',
            '420',
            '-c',
            'copy',
            '-bsf:a',
            'aac_adtstoasc',
            '-movflags',
            '+faststart',
            '-fs',
            String(85 * 1024 * 1024),
            tmpFile,
          ],
          { timeout: 55000 },
          (err, _stdout, stderr) => {
            if (err) reject(new Error(String(stderr || err.message || 'HLS download failed').slice(0, 220)));
            else resolve();
          }
        );
      });
      const st = fs.statSync(tmpFile);
      if (st.size < 8192) throw new Error('ملف البث غير مكتمل');
      fs.renameSync(tmpFile, targetFile);
      return { size: st.size, mimeType: 'video/mp4' };
    } catch (e) {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {}
      throw e;
    }
  }

  const resp = await fetch(urlStr, {
    headers: { 'User-Agent': DESKTOP_UA },
    signal: AbortSignal.timeout(35000),
  });
  if (!resp.ok) throw new Error(`تعذر تنزيل الفيديو (${resp.status})`);
  const cl = Number(resp.headers.get('content-length') || 0);
  if (cl > 95 * 1024 * 1024) {
    throw new Error('حجم الفيديو يتجاوز الحد الأقصى للحفظ السريع (95 MB)');
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length < 4096) throw new Error('ملف الفيديو فارغ أو غير صالح');
  if (buf.length > 95 * 1024 * 1024) {
    throw new Error('حجم الفيديو يتجاوز الحد الأقصى للحفظ السريع (95 MB)');
  }
  fs.writeFileSync(targetFile, buf);
  const ct = (resp.headers.get('content-type') || 'video/mp4').split(';')[0];
  return { size: buf.length, mimeType: ct.startsWith('video/') ? ct : 'video/mp4' };
}

async function findDailymotionMatchForTitle(title: string): Promise<{ dmId: string; title: string } | null> {
  const cleaned = String(title || '')
    .replace(/[\[\]()|•·—–]+/g, ' ')
    .replace(/\b(?:official|video|hd|4k|60fps|trailer|full|shorts)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const shortWords = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  const queries = Array.from(
    new Set(
      [
        cleaned.slice(0, 60),
        shortWords.slice(0, 4).join(' '),
        shortWords.slice(0, 2).join(' '),
        '4k nature gaming',
      ].filter((q) => q.length >= 2)
    )
  );
  for (const q of queries) {
    const found = await fetchDailymotionVideos(q, 6);
    const pick =
      found.find((v) => v.durationSec >= 15 && v.durationSec <= 600) || found[0];
    if (pick?.dailymotionId) {
      return { dmId: pick.dailymotionId, title: pick.title };
    }
  }
  return null;
}

async function fetchYouTubeLiveVideos(
  query: string,
  interestsRaw = ''
): Promise<{ videos: any[]; source: string; personalized?: boolean }> {
  const cleanQ = query.trim();
  const cleanInterests = interestsRaw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .slice(0, 3);

  // 0a. Direct MP4 / WebM / HLS video URL pasted in search bar
  if (/^https?:\/\/.+\.(?:mp4|webm|ogg|ogv|mov|m4v|m3u8)(\?|#|$)/i.test(cleanQ)) {
    try {
      const valid = await validateSafeExternalUrl(cleanQ);
      const idHash = `url_${crypto.createHash('sha1').update(valid.toString()).digest('hex').slice(0, 12)}`;
      const fileName = decodeURIComponent(valid.pathname.split('/').pop() || 'Direct Video');
      return {
        videos: [
          {
            videoId: idHash,
            provider: 'direct',
            directUrl: valid.toString(),
            offlineCapable: true,
            title: fileName.slice(0, 120),
            channel: valid.hostname.replace(/^www\./, ''),
            duration: 'HD',
            views: 'Direct MP4 · جاهز بدون نت',
            category: 'رابط مباشر',
            thumbnail: '',
            watchUrl: valid.toString(),
          },
        ],
        source: 'direct_url',
        personalized: false,
      };
    } catch {}
  }

  // 0b. Direct Dailymotion URL pasted in search bar
  const directDmMatch = cleanQ.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([a-zA-Z0-9]{4,24})/i);
  if (directDmMatch?.[1]) {
    const dmId = directDmMatch[1];
    let title = `Dailymotion Video (${dmId})`;
    let channel = 'Dailymotion HD';
    let duration = 'HD';
    let thumbnail = `https://www.dailymotion.com/thumbnail/video/${dmId}`;
    try {
      const r = await fetch(
        `https://api.dailymotion.com/video/${encodeURIComponent(dmId)}?fields=id,title,duration,thumbnail_720_url,owner.screenname`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (r.ok) {
        const d: any = await r.json();
        if (d?.title) title = String(d.title);
        if (d?.['owner.screenname']) channel = String(d['owner.screenname']);
        if (d?.duration) duration = formatDurationSeconds(d.duration);
        if (d?.thumbnail_720_url) thumbnail = String(d.thumbnail_720_url);
      }
    } catch {}
    return {
      videos: [
        {
          videoId: `dm_${dmId}`,
          provider: 'dailymotion',
          dailymotionId: dmId,
          offlineCapable: true,
          title,
          channel,
          duration,
          views: 'جاهز للحفظ بدون نت',
          category: 'Dailymotion Direct',
          thumbnail,
          watchUrl: `https://www.dailymotion.com/video/${dmId}`,
          embedUrl: `https://www.dailymotion.com/embed/video/${dmId}?autoplay=1`,
        },
      ],
      source: 'dailymotion_direct',
      personalized: false,
    };
  }

  // 0c. Direct YouTube URL / Shorts / Video ID lookup
  const directYtMatch = cleanQ.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/i
  );
  const directYtId = directYtMatch?.[1] || (/^[a-zA-Z0-9_-]{11}$/.test(cleanQ) ? cleanQ : null);
  if (directYtId) {
    let title = `YouTube Video (${directYtId})`;
    let channel = 'YouTube';
    let thumbnail = `https://i.ytimg.com/vi/${directYtId}/hqdefault.jpg`;
    try {
      const oe = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${directYtId}`)}&format=json`,
        { signal: AbortSignal.timeout(3500) }
      );
      if (oe.ok) {
        const oj: any = await oe.json();
        if (oj?.title) title = String(oj.title);
        if (oj?.author_name) channel = String(oj.author_name);
        if (oj?.thumbnail_url) thumbnail = String(oj.thumbnail_url);
      }
    } catch {}
    const exactVideo = {
      videoId: directYtId,
      provider: 'youtube',
      offlineCapable: true,
      title,
      channel,
      duration: 'HD',
      views: 'YouTube Direct',
      category: 'YouTube Direct',
      thumbnail,
      watchUrl: `https://www.youtube.com/watch?v=${directYtId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${directYtId}?rel=0&modestbranding=1&vq=hd720`,
    };
    return { videos: [exactVideo], source: 'youtube_direct', personalized: false };
  }

  const effectiveQuery = cleanQ || cleanInterests.join(' ');
  const isPersonalized = !cleanQ && cleanInterests.length > 0;
  const cacheKey = `${effectiveQuery.toLowerCase()}__${isPersonalized ? 'p' : 'g'}`;
  const cached = ytSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < YT_CACHE_TTL_MS) {
    return { videos: cached.videos, source: cached.source, personalized: isPersonalized };
  }

  const seen = new Set<string>();
  const videos: any[] = [];

  const pushVideo = (v: any) => {
    if (!v?.videoId || seen.has(v.videoId)) return;
    seen.add(v.videoId);
    const provider = v.provider || (String(v.videoId).startsWith('dm_') ? 'dailymotion' : 'youtube');
    videos.push({
      videoId: v.videoId,
      provider,
      dailymotionId: v.dailymotionId,
      directUrl: v.directUrl,
      offlineCapable: true,
      title: String(v.title || 'HD Video').slice(0, 140),
      channel: String(v.channel || (provider === 'dailymotion' ? 'Dailymotion HD' : 'YouTube')),
      duration: String(v.duration || 'HD'),
      views: String(v.views || (provider === 'dailymotion' ? 'جاهز بدون نت' : 'YouTube')),
      category: v.category || effectiveQuery || 'مكتبة الفيديو',
      thumbnail:
        v.thumbnail ||
        (provider === 'dailymotion' && v.dailymotionId
          ? `https://www.dailymotion.com/thumbnail/video/${v.dailymotionId}`
          : `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`),
      watchUrl:
        v.watchUrl ||
        (provider === 'dailymotion' && v.dailymotionId
          ? `https://www.dailymotion.com/video/${v.dailymotionId}`
          : `https://www.youtube.com/watch?v=${v.videoId}`),
      embedUrl:
        v.embedUrl ||
        (provider === 'dailymotion' && v.dailymotionId
          ? `https://www.dailymotion.com/embed/video/${v.dailymotionId}?autoplay=1`
          : `https://www.youtube-nocookie.com/embed/${v.videoId}?rel=0&modestbranding=1&vq=hd720`),
    });
  };

  // Default YouTube API feed (no Dailymotion injection — exact YouTube videos only!)
  const CURATED = [
    { videoId: 'jfKfPfyJRdk', title: 'lofi hip hop radio - beats to relax/study to', channel: 'Lofi Girl', duration: 'LIVE', views: '35K watching' },
    { videoId: 'LXb3EKWsInQ', title: 'COSTA RICA IN 4K 60fps HDR (Ultra HD)', channel: 'Jacob + Katie Schwarz', duration: '5:14', views: '142M views' },
    { videoId: 'BHACKCNDMW8', title: '3 Hours of Amazing Nature Scenery & Relaxing Music 4K', channel: 'Cat Trumpet', duration: '3:02:11', views: '48M views' },
    { videoId: 'aqz-KE-bpKQ', title: 'Big Buck Bunny 60fps 4K - Blender Open Movie', channel: 'Blender Foundation', duration: '10:34', views: '24M views' },
    { videoId: 'eRsGyueVLvQ', title: 'Sintel - Open Movie Project (Blender Foundation)', channel: 'Blender Foundation', duration: '14:48', views: '11M views' },
    { videoId: 'YE7VzlLtp-4', title: 'Big Buck Bunny HD Animation', channel: 'Peach Open Movie', duration: '9:56', views: '18M views' },
    { videoId: '5qap5aO4i9A', title: 'Chillhop & Ambient Study Beats Stream', channel: 'Lofi Beats', duration: '1:00:00', views: '62M views' },
    { videoId: 'JkaxUblCGz0', title: 'Our Planet | Forests | Full Episode (4K Documentary)', channel: 'Netflix Documentary', duration: '48:18', views: '39M views' },
  ];

  // 1. Official YouTube Data API v3 if key configured
  const ytKey = process.env.YOUTUBE_API_KEY;
  if (ytKey) {
    try {
      const apiUrl = effectiveQuery
        ? `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(effectiveQuery)}&key=${encodeURIComponent(ytKey)}`
        : `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&maxResults=24&regionCode=US&key=${encodeURIComponent(ytKey)}`;
      const r = await fetch(apiUrl, { signal: AbortSignal.timeout(4000) });
      if (r.ok) {
        const json: any = await r.json();
        for (const it of json.items || []) {
          const vid = typeof it.id === 'string' ? it.id : it.id?.videoId;
          if (!vid) continue;
          pushVideo({
            videoId: vid,
            provider: 'youtube',
            title: it.snippet?.title,
            channel: it.snippet?.channelTitle,
            duration: 'HD',
            views: it.statistics?.viewCount ? `${Number(it.statistics.viewCount).toLocaleString()} views` : 'YouTube API',
            thumbnail: it.snippet?.thumbnails?.high?.url || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          });
        }
        if (videos.length > 0) {
          ytSearchCache.set(cacheKey, { videos, source: 'youtube_api_v3', ts: Date.now() });
          try {
            const diskCacheFile = path.resolve(OFFLINE_VIDEOS_DIR, 'catalog-cache.json');
            const existingDisk = fs.existsSync(diskCacheFile)
              ? JSON.parse(fs.readFileSync(diskCacheFile, 'utf8') || '{}')
              : {};
            existingDisk[cacheKey] = { videos, source: 'youtube_api_v3', ts: Date.now() };
            fs.writeFileSync(diskCacheFile, JSON.stringify(existingDisk));
          } catch {}
          return { videos, source: 'youtube_api_v3', personalized: isPersonalized };
        }
      }
    } catch {}
  }

  // 2. Live YouTube HTML ytInitialData (+ Serper videos only when key is configured)
  const fetchFromYtHtml = async (): Promise<any[]> => {
    const target = effectiveQuery
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}&hl=en&gl=US`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent('4k nature coding gaming documentary lofi')}&hl=en&gl=US`;
    const r = await fetch(target, {
      headers: {
        'User-Agent': DESKTOP_UA,
        'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8',
        Cookie: 'SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMxMTE0LjA3X3AwGgJlbiADGgYIgJnPpwY',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) throw new Error('yt html status');
    const html = await r.text();
    const data = extractYtInitialData(html);
    if (!data) throw new Error('no ytInitialData');
    const renderers = collectVideoRenderers(data);
    const items = renderers
      .filter((vr) => vr?.videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(String(vr.videoId)))
      .map((vr) => {
        const title =
          vr.title?.runs?.map((x: any) => x.text).join('') ||
          vr.title?.simpleText ||
          '';
        const channel =
          vr.ownerText?.runs?.[0]?.text ||
          vr.longBylineText?.runs?.[0]?.text ||
          vr.shortBylineText?.runs?.[0]?.text ||
          'YouTube';
        const duration = vr.lengthText?.simpleText || vr.lengthText?.runs?.[0]?.text || 'HD';
        const views = vr.shortViewCountText?.simpleText || vr.viewCountText?.simpleText || 'YouTube';
        const thumbs = vr.thumbnail?.thumbnails;
        const thumb = Array.isArray(thumbs) && thumbs.length ? thumbs[thumbs.length - 1].url : undefined;
        return { videoId: vr.videoId, provider: 'youtube', title, channel, duration, views, thumbnail: thumb };
      });
    if (items.length === 0) throw new Error('empty yt renderers');
    return items;
  };

  const fetchFromPipedHost = async (host: string): Promise<any[]> => {
    const u = effectiveQuery
      ? `${host}/search?q=${encodeURIComponent(effectiveQuery)}&filter=videos`
      : `${host}/search?q=${encodeURIComponent('4k nature coding gaming documentary lofi')}&filter=videos`;
    const r = await fetch(u, { signal: AbortSignal.timeout(3500) });
    if (!r.ok) throw new Error(`piped ${r.status}`);
    const json: any = await r.json();
    const rawItems = Array.isArray(json) ? json : json.items || [];
    const mapped: any[] = [];
    for (const it of rawItems) {
      const rawUrl = String(it.url || '');
      const match = rawUrl.match(/v=([a-zA-Z0-9_-]{6,})/);
      const vid = it.videoId || match?.[1];
      if (!vid) continue;
      const sec = Number(it.duration || 0);
      const dur = sec > 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : 'HD';
      mapped.push({
        videoId: vid,
        provider: 'youtube',
        title: it.title,
        channel: it.uploaderName || 'YouTube',
        duration: dur,
        views: it.views ? `${Number(it.views).toLocaleString()} views` : 'Live',
        thumbnail: it.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      });
    }
    if (mapped.length === 0) throw new Error('empty piped');
    return mapped;
  };

  const fetchFromSerperVideos = async (): Promise<any[]> => {
    const serperKey = process.env.SERPER_API_KEY;
    if (!serperKey) throw new Error('no serper key');
    const qStr = effectiveQuery || '4k nature coding gaming documentary';
    const r = await fetch('https://google.serper.dev/videos', {
      method: 'POST',
      headers: {
        'X-API-KEY': serperKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: qStr, num: 18, gl: 'us', hl: 'en' }),
      signal: AbortSignal.timeout(3800),
    });
    if (!r.ok) throw new Error(`serper videos ${r.status}`);
    const json: any = await r.json();
    const mapped: any[] = [];
    for (const item of json.videos || []) {
      const link = String(item?.link || '');
      const m = link.match(/(?:v=|\/shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
      const vid = m?.[1];
      if (!vid) continue;
      mapped.push({
        videoId: vid,
        provider: 'youtube',
        title: item.title,
        channel: item.channel || item.source || 'YouTube',
        duration: item.duration || 'HD',
        views: item.date || 'YouTube',
        thumbnail: item.imageUrl || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      });
    }
    if (mapped.length === 0) throw new Error('empty serper videos');
    return mapped;
  };

  try {
    const candidates: Promise<any[]>[] = [fetchFromYtHtml()];
    if (process.env.SERPER_API_KEY) {
      candidates.push(fetchFromSerperVideos());
    }

    let ytTemp: any[] = [];
    try {
      ytTemp = await Promise.any(candidates);
    } catch {
      try {
        ytTemp = await Promise.any([
          fetchFromPipedHost('https://pipedapi.kavin.rocks'),
          fetchFromPipedHost('https://api.piped.private.coffee'),
        ]);
      } catch {
        ytTemp = [];
      }
    }

    for (const item of ytTemp) {
      pushVideo(item);
    }
    if (!effectiveQuery || videos.length < 16) {
      for (const c of CURATED) {
        pushVideo({ ...c, provider: 'youtube' });
      }
    }

    if (videos.length > 0) {
      const finalList = videos.slice(0, 24);
      const srcName = ytTemp.length > 0 ? 'youtube' : 'curated';
      ytSearchCache.set(cacheKey, { videos: finalList, source: srcName, ts: Date.now() });
      try {
        const diskCacheFile = path.resolve(OFFLINE_VIDEOS_DIR, 'catalog-cache.json');
        const existingDisk = fs.existsSync(diskCacheFile)
          ? JSON.parse(fs.readFileSync(diskCacheFile, 'utf8') || '{}')
          : {};
        existingDisk[cacheKey] = { videos: finalList, source: srcName, ts: Date.now() };
        fs.writeFileSync(diskCacheFile, JSON.stringify(existingDisk));
      } catch {}
      return { videos: finalList, source: srcName, personalized: isPersonalized };
    }
  } catch {}

  // 3. Offline Disk Catalog Cache Fallback -> Curated Fallback (preserves the exact YouTube catalog offline)
  try {
    const diskCacheFile = path.resolve(OFFLINE_VIDEOS_DIR, 'catalog-cache.json');
    if (fs.existsSync(diskCacheFile)) {
      const parsed = JSON.parse(fs.readFileSync(diskCacheFile, 'utf8') || '{}');
      const hit = parsed[cacheKey] || parsed['__g'];
      if (Array.isArray(hit?.videos) && hit.videos.length > 0) {
        return { videos: hit.videos.slice(0, 24), source: 'youtube_offline_cache', personalized: isPersonalized };
      }
    }
  } catch {}

  for (const c of CURATED) pushVideo({ ...c, provider: 'youtube' });
  return {
    videos: videos.slice(0, 24),
    source: videos.length > CURATED.length ? 'youtube' : 'curated',
    personalized: isPersonalized,
  };
}

// ============================================================================
// Resolve Direct H.264 / MP4 Stream URL for Offline Saving (Innertube + Piped + Invidious)
// ============================================================================
async function resolveYouTubeMp4StreamUrl(videoId: string): Promise<{ url: string; mimeType: string } | null> {
  if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;

  // 1. Direct YouTube Innertube API (parallel client race for low latency)
  const innertubeClients = [
    {
      clientName: 'ANDROID_VR',
      clientVersion: '1.56.21',
      ua: 'com.google.android.apps.youtube.vr.oculus/1.56.21 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
      id: '28',
    },
    {
      clientName: 'IOS',
      clientVersion: '19.29.1',
      ua: 'com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X)',
      id: '5',
    },
  ];
  try {
    const directHit = await Promise.any(
      innertubeClients.map(async (client) => {
        const r = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': client.ua,
            'X-YouTube-Client-Name': client.id,
            'X-YouTube-Client-Version': client.clientVersion,
          },
          body: JSON.stringify({
            videoId,
            context: {
              client: {
                clientName: client.clientName,
                clientVersion: client.clientVersion,
                hl: 'en',
                gl: 'US',
              },
            },
            contentCheckOk: true,
            racyCheckOk: true,
          }),
          signal: AbortSignal.timeout(3500),
        });
        if (!r.ok) throw new Error('Innertube non-200');
        const json: any = await r.json();
        const formats = Array.isArray(json?.streamingData?.formats) ? json.streamingData.formats : [];
        const mp4Formats = formats.filter((f: any) => f?.url && /video\/mp4/i.test(f.mimeType || ''));
        const pick =
          mp4Formats.find((f: any) => f.itag === 22 || /720p/i.test(f.qualityLabel || '')) ||
          mp4Formats.find((f: any) => f.itag === 18 || /360p/i.test(f.qualityLabel || '')) ||
          mp4Formats[0] ||
          formats.find((f: any) => Boolean(f?.url));
        if (!pick?.url) throw new Error('No direct MP4 format');
        return { url: String(pick.url), mimeType: String(pick.mimeType || 'video/mp4').split(';')[0] };
      })
    );
    if (directHit?.url) return directHit;
  } catch {}

  // 2. Race Piped & Invidious public mirrors concurrently (max 3.5s total)
  const pipedHosts = [
    'https://pipedapi.kavin.rocks',
    'https://api.piped.private.coffee',
    'https://pipedapi.in.projectsegfau.lt',
  ];
  const invidiousHosts = [
    'https://inv.nadeko.net',
    'https://yewtu.be',
    'https://invidious.nerdvpn.de',
  ];
  try {
    const mirrorHit = await Promise.any([
      ...pipedHosts.map(async (host) => {
        const r = await fetch(`${host}/streams/${encodeURIComponent(videoId)}`, {
          headers: { 'User-Agent': DESKTOP_UA },
          signal: AbortSignal.timeout(3500),
        });
        if (!r.ok) throw new Error('Piped non-200');
        const data: any = await r.json();
        const combined = Array.isArray(data.videoStreams)
          ? data.videoStreams.filter((s: any) => !s.videoOnly && s.url && /mp4|webm/i.test(s.mimeType || ''))
          : [];
        const h264 = combined.find((s: any) => /avc1|mp4/i.test(s.codec || s.mimeType || '') && /720|480|360/.test(s.quality || ''));
        const pick = h264 || combined[0];
        if (!pick?.url) throw new Error('No Piped stream');
        return { url: String(pick.url), mimeType: String(pick.mimeType || 'video/mp4') };
      }),
      ...invidiousHosts.map(async (host) => {
        const r = await fetch(`${host}/api/v1/videos/${encodeURIComponent(videoId)}`, {
          headers: { 'User-Agent': DESKTOP_UA },
          signal: AbortSignal.timeout(3500),
        });
        if (!r.ok) throw new Error('Invidious non-200');
        const data: any = await r.json();
        const streams = Array.isArray(data.formatStreams) ? data.formatStreams : [];
        const pick =
          streams.find((s: any) => /mp4/i.test(s.container || s.type || '') && /720|360/.test(s.qualityLabel || '')) ||
          streams[0];
        if (!pick?.url) throw new Error('No Invidious stream');
        return { url: String(pick.url), mimeType: 'video/mp4' };
      }),
    ]);
    if (mirrorHit?.url) return mirrorHit;
  } catch {}
  return null;
}

// ============================================================================
// Express App & Routes
// ============================================================================
async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const jsonBodyMiddleware = express.json({ limit: '15mb' });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/px/') || req.path === '/api/web-proxy') {
      return next();
    }
    return jsonBodyMiddleware(req, res, next);
  });
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(
    compression({
      threshold: 1024,
      level: 2,
      filter: (req, res) => {
        if (req.headers.range) return false;
        const p = req.path || '';
        if (
          p.startsWith('/api/px/') ||
          p === '/api/web-proxy' ||
          p === '/api/web-render' ||
          p === '/api/videos/stream' ||
          p.startsWith('/api/videos/offline-file/')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  // 1. Health Check & Safe Browser API Status
  const buildBrowserApiDiagnostics = () => ({
    ai: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      chatModel: 'gemini-4-hydrogen',
      fallbackModel: 'gemini-helium',
      ttsModel: 'gemini-3.8-flash-lite-tts',
      transcribeModel: 'gemini-3.5-transcribe',
      imageModel: 'gemini-3.1-flash-lite-image (requires paid GEMINI_API_KEY)',
    },
    searchAndWeb: {
      serperConfigured: Boolean(process.env.SERPER_API_KEY),
      serpApiConfigured: Boolean(process.env.SERPAPI_KEY),
      tavilyConfigured: Boolean(process.env.TAVILY_API_KEY),
      scrappaConfigured: Boolean(process.env.SCRAPPA_API_KEY),
      firecrawlConfigured: Boolean(process.env.FIRECRAWL_API_KEY),
      browserlessConfigured: Boolean(process.env.BROWSERLESS_API_KEY),
      youtubeDataApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
      openSearchAlwaysActive: ['Wikipedia', 'DuckDuckGo', 'GitHub', 'HackerNews', 'OpenAlex', 'Wikimedia'],
    },
    authAndSync: {
      firebaseConfigured: fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json')),
      googleOAuthConfigured: Boolean(process.env.VITE_GOOGLE_CLIENT_ID),
      localVaultAuthActive: true,
    },
    runtimeEngines: {
      webCoreEngine: true,
      webRenderProxy: true,
      localCodeRunners: ['javascript', 'typescript', 'python', 'cpp', 'c', 'bash'],
      remoteCodeFallback: ['wandbox', 'piston'],
      ffmpegMp4Export: true,
    },
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      online: true,
      nativePcMode: true,
      apis: buildBrowserApiDiagnostics(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/apis/status', (_req, res) => {
    res.json({
      ok: true,
      ...buildBrowserApiDiagnostics(),
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Vortex Independent Web Engine Core (Servo / Ladybird / Tile Compositor Architecture)

  const YT_POPULAR_FEED_FALLBACK = [
    { videoId: 'LXb3EKWsInQ', title: 'COSTA RICA IN 4K 60fps HDR (Ultra HD)', channel: 'Jacob + Katie Schwarz', duration: '5:14', views: '142M views · 5 years ago' },
    { videoId: 'jfKfPfyJRdk', title: 'lofi hip hop radio - beats to relax/study to', channel: 'Lofi Girl', duration: 'LIVE', views: '35K watching' },
    { videoId: 'BHACKCNDMW8', title: '3 Hours of Amazing Nature Scenery & Relaxing Music 4K', channel: 'Cat Trumpet', duration: '3:02:11', views: '48M views · 4 years ago' },
    { videoId: 'aqz-KE-bpKQ', title: 'Big Buck Bunny 60fps 4K - Blender Open Movie', channel: 'Blender Foundation', duration: '10:34', views: '24M views · 6 years ago' },
    { videoId: 'JkaxUblCGz0', title: 'Our Planet | Forests | FULL EPISODE | Netflix', channel: 'Netflix', duration: '48:18', views: '39M views · 4 years ago' },
    { videoId: '5qap5aO4i9A', title: 'Chillhop & Ambient Study Beats Stream', channel: 'Lofi Beats', duration: '1:00:00', views: '62M views · 3 years ago' },
    { videoId: 'eRsGyueVLvQ', title: 'Sintel - Third Open Movie by Blender Foundation', channel: 'Blender Foundation', duration: '14:48', views: '11M views · 8 years ago' },
    { videoId: 'YE7VzlLtp-4', title: 'Big Buck Bunny Full HD Animation', channel: 'Peach Open Movie', duration: '9:56', views: '18M views · 7 years ago' },
  ];

  // Fast LRU caches for rendered desktop pages (short TTL) and rewritten static CSS/assets
  const webRenderCache = new Map<
    string,
    { html: string; finalUrl: string; status: number; contentType: string; ts: number }
  >();
  const WEB_RENDER_CACHE_TTL_MS = 90_000;

  const proxyAssetCache = new Map<
    string,
    { body: Buffer; contentType: string; status: number; ts: number }
  >();
  const PROXY_ASSET_CACHE_TTL_MS = 10 * 60_000;
  let proxyAssetCacheBytes = 0;
  const PROXY_ASSET_CACHE_MAX_BYTES = 36 * 1024 * 1024;

  // Session-scoped cookie jar initialized at module scope above

  const AD_TRACKER_URL_RE =
    /(?:doubleclick\.net|googleadservices\.com|googlesyndication\.com|adnxs\.com|google-analytics\.com|googletagmanager\.com|adservice\.google\.|taboola\.com|outbrain\.com|connect\.facebook\.net|scorecardresearch\.com|criteo\.com|hotjar\.com|amazon-adsystem\.com|ads-twitter\.com|youtube\.com\/api\/stats\/|youtube\.com\/ptracking|youtube\.com\/youtubei\/v1\/log_event)/i;

  const VORTEX_VPN_NODES = [
    { id: 'auto', label: 'Auto (Best Node)', country: 'Global', latencyMs: 14, tier: 'free' },
    { id: 'de', label: 'Frankfurt, DE', country: 'Germany', latencyMs: 28, tier: 'free' },
    { id: 'nl', label: 'Amsterdam, NL', country: 'Netherlands', latencyMs: 31, tier: 'free' },
    { id: 'us', label: 'New York, US', country: 'United States', latencyMs: 64, tier: 'free' },
    { id: 'uk', label: 'London, UK', country: 'United Kingdom', latencyMs: 29, tier: 'pro' },
    { id: 'jp', label: 'Tokyo, JP', country: 'Japan', latencyMs: 112, tier: 'pro' },
  ] as const;

  function normalizeVpnRegion(raw: unknown): string {
    const val = String(raw || 'auto').toLowerCase().trim();
    return ['auto', 'de', 'nl', 'us', 'jp', 'uk'].includes(val) ? val : 'auto';
  }

  function normalizeVpnTier(raw: unknown): 'free' | 'pro' {
    return String(raw || 'free').toLowerCase().trim() === 'pro' ? 'pro' : 'free';
  }

  app.get('/api/vpn/status', (req: Request, res: Response) => {
    const enabled = req.query.enabled !== '0';
    const region = normalizeVpnRegion(req.query.region);
    const tier = normalizeVpnTier(req.query.tier);
    const node = VORTEX_VPN_NODES.find((n) => n.id === region) || VORTEX_VPN_NODES[0];
    res.json({
      enabled,
      region: node.id,
      nodeLabel: node.label,
      country: node.country,
      latencyMs: node.latencyMs,
      tier,
      protocol: tier === 'pro' ? 'Multi-Hop WireGuard + Post-Quantum' : 'WireGuard · ChaCha20',
      noAccountRequired: true,
      platforms: ['Windows', 'macOS', 'Linux', 'Android', 'iPhone', 'iPad'],
      protections: {
        headerScrubbing: enabled,
        gpcDntSignals: enabled,
        webrtcLeakGuard: enabled,
        adTrackerShield: true,
        referrerTrimming: enabled,
      },
      nodes: VORTEX_VPN_NODES,
    });
  });

  // Registered PC Hardware & Capability Registry (lets the API recognize the user's actual PC and run sites natively on it)
  interface RegisteredPcProfile {
    pcId: string;
    hardwareHash: string;
    cpuCores: number;
    memoryGb: number;
    gpuVendor: string;
    gpuRenderer: string;
    hasWebGL: boolean;
    hasWebGL2: boolean;
    screenWidth: number;
    screenHeight: number;
    colorDepth: number;
    pixelRatio: number;
    platform: string;
    osName: string;
    timezone: string;
    storageType: string;
    diskLatencyMs: number;
    downlinkMbps: number;
    tier: 'potato' | 'balanced' | 'turbo';
    executionPolicy: {
      runSitesOnPc: true;
      directNetFirst: true;
      hardwareGpuAcceleration: boolean;
      webgl2Enabled: boolean;
      maxVideoQuality: string;
      recommendedWorkers: number;
      inPlaceSoftRefresh: true;
    };
    updatedAt: string;
  }

  const pcProfilesRegistry = new Map<string, RegisteredPcProfile>();
  let latestPcProfile: RegisteredPcProfile | null = null;

  function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function sanitizePlainMeta(val: unknown, fallback: string, maxLen = 96): string {
    if (typeof val !== 'string') return fallback;
    const cleaned = val.replace(/[\r\n\t\x00-\x1f\x7f<>]/g, ' ').trim();
    return cleaned.slice(0, maxLen) || fallback;
  }

  function buildAndStorePcProfile(raw: any): RegisteredPcProfile {
    const cpuCores = Math.round(clampNumber(raw?.cpuCores, 1, 128, 4));
    const memoryGb = Math.round(clampNumber(raw?.memoryGb, 1, 512, 8) * 10) / 10;
    const hasWebGL = raw?.hasWebGL !== false;
    const hasWebGL2 = Boolean(raw?.hasWebGL2);
    const gpuVendor = sanitizePlainMeta(raw?.gpuVendor, 'Desktop GPU', 96);
    const gpuRenderer = sanitizePlainMeta(raw?.gpuRenderer, 'Hardware Accelerated GPU', 140);
    const screenRes = sanitizePlainMeta(raw?.screenResolution, '1920x1080', 32);
    const resMatch = screenRes.match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
    const screenWidth = Math.round(clampNumber(raw?.screenWidth ?? resMatch?.[1], 320, 16384, 1920));
    const screenHeight = Math.round(clampNumber(raw?.screenHeight ?? resMatch?.[2], 240, 16384, 1080));
    const colorDepth = Math.round(clampNumber(raw?.colorDepth, 8, 48, 24));
    const pixelRatio = Math.round(clampNumber(raw?.pixelRatio, 0.5, 5, 1) * 100) / 100;
    const platform = sanitizePlainMeta(raw?.platform, 'Win32', 48);
    const osName = sanitizePlainMeta(raw?.osName, 'Windows', 40);
    const timezone = sanitizePlainMeta(raw?.timezone, 'UTC', 64);
    const storageType = sanitizePlainMeta(raw?.storageType, 'SSD / NVMe', 40);
    const diskLatencyMs = Math.round(clampNumber(raw?.diskLatencyMs, 1, 2000, 10));
    const downlinkMbps = Math.round(clampNumber(raw?.downlinkMbps, 0.5, 10000, 50) * 10) / 10;
    const hardwareHash = sanitizePlainMeta(raw?.hardwareHash, '', 80).replace(/[^a-zA-Z0-9_-]/g, '') || `pc-${cpuCores}c-${Math.round(memoryGb)}g`;
    const rawTier = String(raw?.tier || '').toLowerCase();
    const tier: 'potato' | 'balanced' | 'turbo' =
      rawTier === 'potato' || rawTier === 'balanced' || rawTier === 'turbo'
        ? rawTier
        : cpuCores >= 8 && memoryGb >= 8 && hasWebGL2
        ? 'turbo'
        : cpuCores <= 2 || memoryGb <= 2 || !hasWebGL
        ? 'potato'
        : 'balanced';

    const pcId = `pc_${crypto.createHash('sha256').update(`${hardwareHash}|${platform}`).digest('hex').slice(0, 16)}`;
    const maxVideoQuality =
      tier === 'turbo' && screenWidth >= 2560
        ? '1440p'
        : tier === 'turbo'
        ? '1080p'
        : tier === 'balanced'
        ? '720p'
        : '480p';

    const profile: RegisteredPcProfile = {
      pcId,
      hardwareHash,
      cpuCores,
      memoryGb,
      gpuVendor,
      gpuRenderer,
      hasWebGL,
      hasWebGL2,
      screenWidth,
      screenHeight,
      colorDepth,
      pixelRatio,
      platform,
      osName,
      timezone,
      storageType,
      diskLatencyMs,
      downlinkMbps,
      tier,
      executionPolicy: {
        runSitesOnPc: true,
        directNetFirst: true,
        hardwareGpuAcceleration: hasWebGL || hasWebGL2,
        webgl2Enabled: hasWebGL2,
        maxVideoQuality,
        recommendedWorkers: cpuCores,
        inPlaceSoftRefresh: true,
      },
      updatedAt: new Date().toISOString(),
    };

    if (pcProfilesRegistry.size >= 128 && !pcProfilesRegistry.has(pcId)) {
      const oldestKey = pcProfilesRegistry.keys().next().value;
      if (oldestKey) pcProfilesRegistry.delete(oldestKey);
    }
    pcProfilesRegistry.set(pcId, profile);
    latestPcProfile = profile;
    return profile;
  }

  function resolveActivePcProfile(rawPcId?: unknown): RegisteredPcProfile | null {
    const cleanId = typeof rawPcId === 'string' ? rawPcId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
    if (cleanId && pcProfilesRegistry.has(cleanId)) {
      return pcProfilesRegistry.get(cleanId) || null;
    }
    return latestPcProfile;
  }

  const pcHostStrategyMap = new Map<string, { mode: 'direct' | 'proxy'; updatedAt: number }>();

  app.post('/api/pc/register', (req: Request, res: Response) => {
    try {
      const payload = req.body && typeof req.body === 'object' ? (req.body.hardware || req.body) : {};
      const profile = buildAndStorePcProfile(payload);
      return res.json({ ok: true, pcProfile: profile });
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid PC hardware payload' });
    }
  });

  app.post('/api/pc/assist-report', (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const rawHost = String(body.host || '').trim().toLowerCase().slice(0, 180);
      const outcome = String(body.outcome || '').trim();
      if (!rawHost || !/^[a-z0-9.-]+$/.test(rawHost)) {
        return res.status(400).json({ ok: false, error: 'Invalid host' });
      }
      const nextMode: 'direct' | 'proxy' | null =
        outcome === 'proxy-ok' || outcome === 'direct-fail'
          ? 'proxy'
          : outcome === 'direct-ok' || outcome === 'proxy-fail'
          ? 'direct'
          : null;
      if (nextMode) {
        if (pcHostStrategyMap.size >= 500) {
          const oldest = pcHostStrategyMap.keys().next().value;
          if (oldest) pcHostStrategyMap.delete(oldest);
        }
        pcHostStrategyMap.set(rawHost, { mode: nextMode, updatedAt: Date.now() });
      }
      return res.json({ ok: true, host: rawHost, mode: pcHostStrategyMap.get(rawHost)?.mode || 'direct' });
    } catch {
      return res.status(400).json({ ok: false });
    }
  });

  app.get('/api/pc/profile', (req: Request, res: Response) => {
    const profile = resolveActivePcProfile(req.query.pcId);
    const hostPolicies: Record<string, 'direct' | 'proxy'> = {};
    for (const [h, info] of pcHostStrategyMap.entries()) {
      hostPolicies[h] = info.mode;
    }
    return res.json({
      ok: true,
      registered: Boolean(profile),
      pcProfile: profile,
      executionMode: 'self-first-pc-assisted',
      imageStrategy: 'hybrid-pc-direct-and-proxy-rescue',
      hostPolicies,
    });
  });

  let firefoxVersionsCache: { data: Record<string, string>; ts: number; live: boolean } | null = null;
  const fetchLiveFirefoxVersions = async (force = false) => {
    if (!force && firefoxVersionsCache && Date.now() - firefoxVersionsCache.ts < 6 * 60 * 60_000) {
      return firefoxVersionsCache;
    }
    try {
      const resp = await fetch('https://product-details.mozilla.org/1.0/firefox_versions.json', {
        headers: {
          'User-Agent': buildGeckoDesktopUa(),
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!resp.ok) throw new Error(`Mozilla versions API returned ${resp.status}`);
      const json = (await resp.json()) as Record<string, string>;
      if (json?.LATEST_FIREFOX_VERSION) {
        setActiveFirefoxVersion(json.LATEST_FIREFOX_VERSION);
      }
      firefoxVersionsCache = { data: json, ts: Date.now(), live: true };
      return firefoxVersionsCache;
    } catch {
      const fallback = getActiveFirefoxVersion();
      return (
        firefoxVersionsCache || {
          data: {
            LATEST_FIREFOX_VERSION: fallback,
            FIREFOX_ESR: '140.9.0esr',
            LATEST_FIREFOX_RELEASED_DEVEL_VERSION: fallback,
            FIREFOX_NIGHTLY: fallback,
          },
          ts: Date.now(),
          live: false,
        }
      );
    }
  };
  // Prime latest Firefox Gecko version asynchronously at startup
  void fetchLiveFirefoxVersions();

  app.get('/api/firefox/versions', async (req, res) => {
    const force = req.query.refresh === '1';
    const result = await fetchLiveFirefoxVersions(force);
    return res.json({
      ok: true,
      live: result.live,
      source: 'https://product-details.mozilla.org/1.0/firefox_versions.json',
      activeEngineVersion: getActiveFirefoxVersion(),
      versions: result.data,
      updatedAt: result.ts,
    });
  });

  app.get('/api/firefox/status', async (_req, res) => {
    const versionsResult = await fetchLiveFirefoxVersions();
    const version = getActiveFirefoxVersion();
    return res.json({
      ok: true,
      engine: 'Mozilla Gecko (Firefox)',
      version,
      live: versionsResult.live,
      userAgent: buildGeckoDesktopUa(version),
      esrVersion: versionsResult.data?.FIREFOX_ESR || '',
      betaVersion: versionsResult.data?.LATEST_FIREFOX_RELEASED_DEVEL_VERSION || '',
      nightlyVersion: versionsResult.data?.FIREFOX_NIGHTLY || '',
      services: {
        versionsApi: { url: '/api/firefox/versions', upstream: 'product-details.mozilla.org', live: versionsResult.live },
        addonsApi: { url: '/api/extensions/mozilla', upstream: 'addons.mozilla.org/api/v5', live: true },
        themesApi: { url: '/api/themes/mozilla', upstream: 'addons.mozilla.org/api/v5', live: true },
        mdnSearchApi: { url: '/api/firefox/mdn-search', upstream: 'developer.mozilla.org/api/v1', live: true },
        desktopLauncher: { url: '/api/firefox/desktop-package', upstream: 'local-firefox-gecko', live: true },
      },
      checkedAt: Date.now(),
    });
  });

  let chromiumVersionsCache: { version: string; ts: number; live: boolean } | null = null;
  const fetchLiveChromiumVersions = async (force = false) => {
    if (!force && chromiumVersionsCache && Date.now() - chromiumVersionsCache.ts < 6 * 60 * 60_000) {
      return chromiumVersionsCache;
    }
    try {
      const resp = await fetch(
        'https://versionhistory.googleapis.com/v1/chrome/platforms/win64/channels/stable/versions?pageSize=2',
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (!resp.ok) throw new Error(`Chromium VersionHistory returned ${resp.status}`);
      const json: any = await resp.json();
      const latestVer = String(json?.versions?.[0]?.version || '').trim();
      if (latestVer) {
        setActiveChromiumVersion(latestVer);
      }
      chromiumVersionsCache = { version: getActiveChromiumVersion(), ts: Date.now(), live: Boolean(latestVer) };
      return chromiumVersionsCache;
    } catch {
      return chromiumVersionsCache || { version: getActiveChromiumVersion(), ts: Date.now(), live: false };
    }
  };
  void fetchLiveChromiumVersions();

  app.get('/api/chromium/status', async (req, res) => {
    const force = req.query.refresh === '1';
    const verInfo = await fetchLiveChromiumVersions(force);
    const version = getActiveChromiumVersion();
    return res.json({
      ok: true,
      engine: 'Chromium (Blink / V8 / Skia)',
      version,
      live: verInfo.live,
      userAgent: buildChromiumDesktopUa(version),
      webview2BootstrapperUrl: 'https://go.microsoft.com/fwlink/p/?LinkId=2124703',
      webview2StandaloneX64Url: 'https://go.microsoft.com/fwlink/p/?LinkId=2124701',
      services: {
        versionsApi: { url: '/api/chromium/status', upstream: 'versionhistory.googleapis.com', live: verInfo.live },
        chromeWebStoreApi: { url: '/api/extensions/store', upstream: 'chromewebstore.google.com', live: true },
        webCoreBuildApi: { url: '/api/webcore/build', upstream: 'local-chromium-webcore', live: true },
        desktopLauncher: { url: '/api/electron-desktop-package', upstream: 'chromium-electron-host', live: true },
        webview2Runtime: {
          url: 'https://go.microsoft.com/fwlink/p/?LinkId=2124703',
          standaloneX64Url: 'https://go.microsoft.com/fwlink/p/?LinkId=2124701',
          upstream: 'astravex-webcore-runtime',
          live: true,
        },
      },
      checkedAt: Date.now(),
    });
  });

  app.get('/api/firefox/mdn-search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ ok: true, query: '', results: [], source: 'mdn-api-v1' });
    }
    try {
      const mdnUrl = `https://developer.mozilla.org/api/v1/search?q=${encodeURIComponent(q)}&size=8`;
      const resp = await fetch(mdnUrl, {
        headers: {
          'User-Agent': buildGeckoDesktopUa(),
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) throw new Error(`MDN returned ${resp.status}`);
      const data: any = await resp.json();
      const docs = Array.isArray(data?.documents) ? data.documents : [];
      const results = docs.map((d: any) => ({
        title: String(d?.title || 'MDN Web Doc'),
        summary: String(d?.summary || '').replace(/\s+/g, ' ').trim().slice(0, 220),
        url: d?.mdn_url ? `https://developer.mozilla.org${d.mdn_url}` : 'https://developer.mozilla.org/',
        slug: String(d?.slug || ''),
        popularity: Number(d?.popularity || 0),
      }));
      return res.json({ ok: true, query: q, results, source: 'mdn-api-v1', live: true });
    } catch (e: any) {
      return res.status(502).json({ ok: false, query: q, results: [], error: e?.message || 'تعذر الاتصال بخدمة MDN' });
    }
  });

  app.get('/api/firefox/desktop-package', (_req, res) => {
    try {
      const version = getActiveFirefoxVersion();
      const userJs = `// Astravex Browser — Mozilla Gecko (Firefox ${version}) Optimized Profile
user_pref("gfx.webrender.all", true);
user_pref("gfx.webrender.compositor", true);
user_pref("layers.acceleration.force-enabled", true);
user_pref("dom.webgpu.enabled", true);
user_pref("network.http.http3.enable", true);
user_pref("network.dns.disablePrefetch", false);
user_pref("network.trr.mode", 2);
user_pref("network.trr.uri", "https://mozilla.cloudflare-dns.com/dns-query");
user_pref("fission.autostart", true);
user_pref("apz.overscroll.enabled", true);
user_pref("general.smoothScroll", true);
user_pref("privacy.trackingprotection.enabled", true);
user_pref("privacy.trackingprotection.socialtracking.enabled", true);
user_pref("privacy.globalprivacycontrol.enabled", true);
user_pref("browser.tabs.unloadOnLowMemory", true);
user_pref("media.hardware-video-decoding.enabled", true);
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
user_pref("browser.startup.homepage", "http://localhost:3000/");
user_pref("toolkit.telemetry.enabled", false);
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("browser.newtabpage.activity-stream.feeds.telemetry", false);
user_pref("browser.newtabpage.activity-stream.telemetry", false);
`;
      const userChromeCss = `/* Astravex Dark Glass Theme for Mozilla Firefox (Gecko) */
:root {
  --astravex-bg: #0e101a;
  --astravex-surface: rgba(20, 24, 38, 0.92);
  --astravex-accent: #6366f1;
}
#navigator-toolbox {
  background-color: var(--astravex-bg) !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
}
#urlbar-background {
  background-color: var(--astravex-surface) !important;
  border-radius: 12px !important;
  border: 1px solid rgba(99, 102, 241, 0.28) !important;
}
.tab-background[selected="true"] {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.35), rgba(56, 189, 248, 0.22)) !important;
  border-radius: 10px !important;
}
`;
      const launchBat = `@echo off
chcp 65001 >nul
title Astravex Browser — Mozilla Gecko (Firefox ${version})
set "SCRIPT_DIR=%~dp0"
set "PROFILE_DIR=%LOCALAPPDATA%\\AstravexBrowser\\FirefoxGeckoProfile"
if not exist "%PROFILE_DIR%\\chrome" mkdir "%PROFILE_DIR%\\chrome"
copy /Y "%SCRIPT_DIR%user.js" "%PROFILE_DIR%\\user.js" >nul
copy /Y "%SCRIPT_DIR%chrome\\userChrome.css" "%PROFILE_DIR%\\chrome\\userChrome.css" >nul

set "FF_EXE="
if exist "%ProgramFiles%\\Mozilla Firefox\\firefox.exe" set "FF_EXE=%ProgramFiles%\\Mozilla Firefox\\firefox.exe"
if not defined FF_EXE if exist "%ProgramFiles(x86)%\\Mozilla Firefox\\firefox.exe" set "FF_EXE=%ProgramFiles(x86)%\\Mozilla Firefox\\firefox.exe"
if not defined FF_EXE if exist "%LOCALAPPDATA%\\Mozilla Firefox\\firefox.exe" set "FF_EXE=%LOCALAPPDATA%\\Mozilla Firefox\\firefox.exe"

if not defined FF_EXE (
  echo [Astravex] لم يتم العثور على Mozilla Firefox مثبتاً على جهازك.
  echo جاري فتح صفحة التحميل الرسمية من Mozilla...
  start "" "https://www.mozilla.org/firefox/new/"
  pause
  exit /b 1
)

echo [Astravex] تشغيل محرك Mozilla Gecko الحقيقي عبر Firefox...
start "" "%FF_EXE%" -profile "%PROFILE_DIR%" -no-remote "http://localhost:3000/"
`;
      const readmeAr = `Astravex Browser — مشغّل محرك Mozilla Gecko (Firefox ${version})
============================================================

لماذا مشغّل Firefox حقيقي؟
شركة Mozilla لا توفر مكتبة مدمجة رسمية لتطبيقات Windows WinForms مثل WebView2.
هذا المشغّل يقوم بتشغيل محرك Mozilla Gecko الحقيقي المثبّت على جهازك بملف تعريف Astravex مستقل.

طريقة التشغيل:
1. فك الضغط عن الملف.
2. شغّل Launch-Astravex-Firefox.bat.
3. سيقوم تلقائياً بتطبيق إعدادات user.js (WebRender GPU, HTTP/3, WebGPU, DoH, Fission, منع التتبع) وثيم userChrome.css الداكن.
4. إذا لم يكن Firefox مثبتاً، سيفتح لك رابط التحميل الرسمي من Mozilla تلقائياً.
`;
      const zip = buildZipBuffer([
        { name: 'Launch-Astravex-Firefox.bat', content: launchBat },
        { name: 'user.js', content: userJs },
        { name: 'chrome/userChrome.css', content: userChromeCss },
        { name: 'README-AR.txt', content: readmeAr },
      ]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Firefox-Gecko-Desktop.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to build Firefox Gecko launcher package' });
    }
  });

  app.get('/api/engine/capabilities', async (req, res) => {
    const pcProfile = resolveActivePcProfile(req.query.pcId);
    const fxVersion = getActiveFirefoxVersion();
    res.json({
      engineName: ASTRAVEX_WEBCORE_NAME,
      architecture: ASTRAVEX_WEBCORE_ARCH,
      version: ASTRAVEX_WEBCORE_VERSION,
      activeEngineFamily: 'gecko',
      firefoxVersion: fxVersion,
      nativeUserAgent: buildGeckoDesktopUa(fxVersion),
      pcNativeExecution: true,
      pcProfile,
      mozillaServices: {
        versionsApi: '/api/firefox/versions',
        statusApi: '/api/firefox/status',
        addonsApi: '/api/extensions/mozilla',
        themesApi: '/api/themes/mozilla',
        mdnSearchApi: '/api/firefox/mdn-search',
        desktopLauncher: '/api/firefox/desktop-package',
      },
      webCoreRuntime: {
        engine: ASTRAVEX_WEBCORE_NAME,
        version: fxVersion,
        htmlCodeParser: true,
        gpuCompositor: true,
        kineticScroll: true,
        frameIsolation: true,
        jsSandbox: true,
        trackerShield: true,
        customizable: true,
      },
      features: {
        mozillaGeckoEngine: true,
        mozillaServicesApi: true,
        firefoxDesktopLauncher: true,
        astravexWebCore: true,
        htmlCodeAstParser: true,
        gpuTileCompositor: true,
        kineticSmoothScroll: true,
        originFrameIsolation: true,
        jsSandboxRuntime: true,
        memoryDiskCache: true,
        sessionCookieJar: true,
        adTrackerShield: true,
        perSiteScriptGuard: true,
        integratedFreeVpn: true,
        postFormProxy: true,
        zstdBrotliEncoding: true,
        inPlaceSoftRefresh: true,
        pcHardwareBridge: true,
        tauriWebView2: true,
        firecrawlScrape: true,
        browserlessSmartScrape: Boolean(process.env.BROWSERLESS_API_KEY),
      },
      cache: {
        renderedPages: webRenderCache.size,
        proxyAssets: proxyAssetCache.size,
        proxyAssetBytes: proxyAssetCacheBytes,
        cookieJarDomains: domainCookieJar.size,
        registeredPcs: pcProfilesRegistry.size,
      },
      userAgent: buildGeckoDesktopUa(fxVersion),
      supportedProfiles: [
        resolveWebCoreProfile({ mode: 'gecko', userAgent: buildGeckoDesktopUa(fxVersion) }),
        resolveWebCoreProfile({ mode: 'auto_native' }),
        resolveWebCoreProfile({ mode: 'webcore', userAgent: WEBCORE_NATIVE_ENGINE_UA }),
      ],
    });
  });

  const handleWebCoreBuild = (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const profile = resolveWebCoreProfile({
      mode: typeof body.mode === 'string' ? body.mode : undefined,
      userAgent: typeof body.userAgent === 'string' ? body.userAgent : undefined,
      platform: typeof body.platform === 'string' ? body.platform : undefined,
      vendor: typeof body.vendor === 'string' ? body.vendor : undefined,
      acceptLanguage: typeof body.acceptLanguage === 'string' ? body.acceptLanguage : undefined,
      selfBuild: body.selfBuild !== false,
    });
    const compiled = compileAstravexWebCoreRuntime(profile, {
      gpuCompositor: body.gpuCompositor !== false,
      kineticScroll: body.kineticScroll !== false,
      frameIsolation: body.frameIsolation !== false,
      jsSandbox: body.jsSandbox !== false,
      htmlCodeParser: body.htmlCodeParser !== false,
      trackerShield: body.trackerShield !== false,
    });
    return res.json(compiled);
  };
  app.post('/api/webcore/build', handleWebCoreBuild);
  app.post('/api/engine/self-build', handleWebCoreBuild);

  app.post('/api/webcore/inspect-code', async (req, res) => {
    const rawUrl = String(req.body?.url || req.query?.url || '').trim();
    const rawEngine = String(req.body?.engine || req.query?.engine || 'chromium').toLowerCase();
    const inspectEngineFamily: 'gecko' | 'webcore' | 'chromium' =
      rawEngine === 'gecko' ? 'gecko' : rawEngine === 'webcore' ? 'webcore' : 'chromium';
    if (!rawUrl) {
      return res.status(400).json({ error: 'يرجى إدخال رابط موقع صالح لقراءة كوده' });
    }
    const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const started = Date.now();
    try {
      const target = await validateSafeExternalUrl(candidate);
      const unwrapped = AstravexUrlResolver.unwrap(target.toString());
      const finalTarget = await validateSafeExternalUrl(unwrapped || target.toString());
      const incomingUa = sanitizeWebCoreUa(req.headers['user-agent']);
      const resp = await safeExternalFetch(finalTarget.toString(), {
        headers: {
          ...getWebCoreRequestHeaders(true, undefined, undefined, incomingUa, inspectEngineFamily),
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(8500),
      });
      const resolvedUrl = resp.url || finalTarget.toString();
      await validateSafeExternalUrl(resolvedUrl);
      const html = await resp.text();
      const parsed = AstravexHtmlCodeParser.parse(html, resolvedUrl);
      return res.json({
        ok: true,
        status: resp.status,
        contentType: resp.headers.get('content-type') || 'text/html',
        elapsedMs: Date.now() - started,
        engine: {
          name: inspectEngineFamily === 'chromium' ? `Chromium Blink/V8 (${getActiveChromiumVersion()})` : ASTRAVEX_WEBCORE_NAME,
          version: inspectEngineFamily === 'chromium' ? getActiveChromiumVersion() : ASTRAVEX_WEBCORE_VERSION,
          architecture: ASTRAVEX_WEBCORE_ARCH,
        },
        parsed,
      });
    } catch (e: any) {
      return res.status(400).json({ error: e?.message || 'تعذر قراءة كود الموقع' });
    }
  });

  function setProxyAssetCache(key: string, entry: { body: Buffer; contentType: string; status: number }) {
    if (entry.body.length > 4_500_000) return;
    while (proxyAssetCacheBytes + entry.body.length > PROXY_ASSET_CACHE_MAX_BYTES && proxyAssetCache.size > 0) {
      const oldestKey = proxyAssetCache.keys().next().value;
      if (!oldestKey) break;
      const oldest = proxyAssetCache.get(oldestKey);
      if (oldest) proxyAssetCacheBytes = Math.max(0, proxyAssetCacheBytes - oldest.body.length);
      proxyAssetCache.delete(oldestKey);
    }
    const existing = proxyAssetCache.get(key);
    if (existing) proxyAssetCacheBytes = Math.max(0, proxyAssetCacheBytes - existing.body.length);
    proxyAssetCache.set(key, { ...entry, ts: Date.now() });
    proxyAssetCacheBytes += entry.body.length;
  }

  function decodeHtmlEntitiesMinimal(raw: string): string {
    return String(raw || '')
      .replace(/&amp;/gi, '&')
      .replace(/&#0*38;/gi, '&')
      .replace(/&#x0*26;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;/gi, "'");
  }

  function escapeHtmlText(raw: string): string {
    return String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildYouTubeDesktopGridMarkup(videos: any[]): string {
    const chips = [
      { label: 'الكل', q: '' },
      { label: 'Gaming', q: 'pc gaming 4k' },
      { label: 'Music', q: 'music live 4k' },
      { label: '4K HDR', q: '4k hdr nature documentary' },
      { label: 'Coding', q: 'programming web dev' },
      { label: 'News', q: 'world tech news' },
      { label: 'Podcasts', q: 'tech podcast' },
      { label: 'Mixes', q: 'lofi chill mix' },
    ];
    const mainCards = videos.slice(0, 12);
    const shortCards = videos.slice(12, 18).length > 0 ? videos.slice(12, 18) : videos.slice(0, 5);

    const chipsHtml = chips
      .map((c, idx) => {
        const href = c.q
          ? `https://www.youtube.com/results?search_query=${encodeURIComponent(c.q)}`
          : 'https://www.youtube.com/';
        return `<a class="vortex-yt-chip${idx === 0 ? ' active' : ''}" href="${href}">${escapeHtmlText(c.label)}</a>`;
      })
      .join('');

    const gridCardsHtml = mainCards
      .map((v) => {
        const vid = String(v.videoId || '');
        const watchHref = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
        const thumbUrl = escapeHtmlText(String(v.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`));
        const title = escapeHtmlText(String(v.title || 'YouTube Video'));
        const channel = escapeHtmlText(String(v.channel || 'YouTube'));
        const duration = escapeHtmlText(String(v.duration || 'HD'));
        const views = escapeHtmlText(String(v.views || 'YouTube'));
        const avatarLetter = escapeHtmlText(String(v.channel || 'Y').trim().charAt(0).toUpperCase() || 'Y');
        return `
          <a class="vortex-yt-card" href="${watchHref}">
            <div class="vortex-yt-thumb-wrap">
              <img class="vortex-yt-thumb" src="${thumbUrl}" alt="${title}" loading="eager" />
              <span class="vortex-yt-dur">${duration}</span>
            </div>
            <div class="vortex-yt-meta">
              <div class="vortex-yt-avatar">${avatarLetter}</div>
              <div class="vortex-yt-info">
                <div class="vortex-yt-title">${title}</div>
                <div class="vortex-yt-channel">${channel}</div>
                <div class="vortex-yt-stats">${views}</div>
              </div>
            </div>
          </a>
        `;
      })
      .join('');

    const shortsHtml = shortCards
      .map((v) => {
        const vid = String(v.videoId || '');
        const watchHref = `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`;
        const thumbUrl = escapeHtmlText(String(v.thumbnail || `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`));
        const title = escapeHtmlText(String(v.title || 'Short'));
        const views = escapeHtmlText(String(v.views || 'YouTube Shorts'));
        return `
          <a class="vortex-yt-short" href="${watchHref}">
            <div class="vortex-yt-short-thumb">
              <img src="${thumbUrl}" alt="${title}" loading="eager" />
            </div>
            <div class="vortex-yt-short-title">${title}</div>
            <div class="vortex-yt-short-views">${views}</div>
          </a>
        `;
      })
      .join('');

    return `
      <div id="vortex-yt-desktop-home" dir="auto">
        <div class="vortex-yt-chips">${chipsHtml}</div>
        <div class="vortex-yt-grid">${gridCardsHtml}</div>
        <div class="vortex-yt-shorts-section">
          <div class="vortex-yt-shorts-header">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#ff0033" d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L18 9.06c1.84-.96 2.53-3.23 1.56-5.06s-3.24-2.53-5.07-1.56L6 6.94c-1.29.68-2.07 2.04-2 3.49.07 1.42.93 2.67 2.22 3.25.03.01 1.2.5 1.2.5L6 14.93c-1.83.97-2.53 3.24-1.56 5.07.97 1.83 3.24 2.53 5.07 1.56l8.5-4.5c1.29-.68 2.06-2.04 1.99-3.49-.07-1.42-.94-2.68-2.23-3.25z"/><path fill="#fff" d="M10 14.65v-5.3L15 12l-5 2.65z"/></svg>
            <span>Shorts</span>
          </div>
          <div class="vortex-yt-shorts-row">${shortsHtml}</div>
        </div>
      </div>
    `;
  }



  function isSafeForPathProxy(abs: URL): boolean {
    if (abs.href.length > 1400) return false;
    const pathPart = abs.pathname || '/';
    if (
      pathPart.includes('//') ||
      pathPart.includes('..') ||
      /%2f|%5c/i.test(pathPart) ||
      /[^A-Za-z0-9\-._~:/!$&'()*+,;=@%]/.test(pathPart)
    ) {
      return false;
    }
    if (abs.search && (/[\s<>"{}|\\^`[\]]/.test(abs.search) || /[^\x21-\x7e]/.test(abs.search))) {
      return false;
    }
    return true;
  }

  function buildPathProxyUrl(abs: URL): string {
    if (!isSafeForPathProxy(abs)) {
      return `/api/web-proxy?url=${encodeURIComponent(abs.href)}`;
    }
    const proto = abs.protocol.replace(/:$/, '').toLowerCase();
    const pathPart = abs.pathname && abs.pathname.startsWith('/') ? abs.pathname : `/${abs.pathname || ''}`;
    return `/api/px/${proto}/${abs.host}${pathPart}${abs.search}${abs.hash}`;
  }

  function rewriteAssetUrlForProxy(rawRef: string, baseUrl: string): string {
    const trimmed = decodeHtmlEntitiesMinimal(String(rawRef || '').trim());
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('mailto:') ||
      trimmed.startsWith('/api/px/') ||
      trimmed.startsWith('/api/web-proxy') ||
      trimmed.startsWith('/api/web-render') ||
      trimmed.startsWith('/api/proxy') ||
      trimmed.startsWith('/api/videos/')
    ) {
      return rawRef;
    }
    try {
      const abs = new URL(trimmed, baseUrl);
      if (abs.protocol === 'http:' || abs.protocol === 'https:') {
        return buildPathProxyUrl(abs);
      }
    } catch {}
    return rawRef;
  }

  function rewriteCssUrlsForProxy(cssBody: string, baseUrl: string): string {
    let patched = String(cssBody || '').replace(
      /url\(\s*(?:'([^']*)'|"([^"]*)"|&quot;([^&]*)&quot;|&#(?:39|x27);([^&]*)&#(?:39|x27);|([^)'"]+))\s*\)/gi,
      (full, sq, dq, hq, ha, uq) => {
        const safeQuote = sq !== undefined ? "'" : dq !== undefined ? '"' : "'";
        const rawInner = sq ?? dq ?? hq ?? ha ?? uq ?? '';
        const decodedVal = decodeHtmlEntitiesMinimal(String(rawInner || ''))
          .trim()
          .replace(/^(?:['"]|&quot;|&#39;|&#x27;)+|(?:['"]|&quot;|&#39;|&#x27;)+$/g, '')
          .trim();
        if (
          !decodedVal ||
          decodedVal.startsWith('data:') ||
          decodedVal.startsWith('blob:') ||
          decodedVal.startsWith('#') ||
          decodedVal.startsWith('/api/px/') ||
          decodedVal.startsWith('/api/web-proxy')
        ) {
          return full;
        }
        return `url(${safeQuote}${rewriteAssetUrlForProxy(decodedVal, baseUrl)}${safeQuote})`;
      }
    );
    patched = patched.replace(
      /@import\s+(?:url\(\s*)?(["'])([^"']+)\1\s*\)?/gi,
      (_im, q, uVal) => `@import url(${q}${rewriteAssetUrlForProxy(uVal, baseUrl)}${q})`
    );
    patched = patched.replace(
      /image-set\(\s*([^)]+)\)/gi,
      (_m, inner) =>
        `image-set(${String(inner).replace(/(["'])([^"']+)\1/g, (_iq, q, u) => `${q}${rewriteAssetUrlForProxy(u, baseUrl)}${q}`)})`
    );
    // Normalize vendor-only font ligature declarations (e.g. Google Fonts Gecko-only -moz-font-feature-settings) so text/ligature icons work in every engine
    patched = patched.replace(
      /\{([^{}]*?(?:-moz-|-webkit-)font-feature-settings\s*:\s*([^;{}]+)[^{}]*)\}/gi,
      (fullBlock, decls, featVal) => {
        if (/(?:^|[;\s])font-feature-settings\s*:/i.test(decls)) return fullBlock;
        const cleanVal = String(featVal || '').trim();
        if (!cleanVal) return fullBlock;
        const extra = `font-feature-settings:${cleanVal};` +
          (/-webkit-font-feature-settings\s*:/i.test(decls) ? '' : `-webkit-font-feature-settings:${cleanVal};`) +
          (/-moz-font-feature-settings\s*:/i.test(decls) ? '' : `-moz-font-feature-settings:${cleanVal};`);
        const body = String(decls).trim();
        const sep = body && !body.endsWith(';') ? ';' : '';
        return `{${body}${sep}${extra}}`;
      }
    );
    return patched;
  }

  function rewriteSrcSetForProxy(srcsetVal: string, baseUrl: string): string {
    return String(srcsetVal || '')
      .split(',')
      .map((part) => {
        const trimmed = part.trim();
        if (!trimmed) return trimmed;
        const spaceIdx = trimmed.search(/\s+/);
        if (spaceIdx === -1) return rewriteAssetUrlForProxy(trimmed, baseUrl);
        const u = trimmed.slice(0, spaceIdx);
        const desc = trimmed.slice(spaceIdx);
        return `${rewriteAssetUrlForProxy(u, baseUrl)}${desc}`;
      })
      .join(', ');
  }

  const AD_BLOCK_HOST_RE = /(?:^|\.)(?:googlesyndication\.com|doubleclick\.net|googleadservices\.com|adservice\.google\.[a-z.]+|imasdk\.googleapis\.com|googletagservices\.com|googletagmanager\.com|google-analytics\.com|taboola\.com|outbrain\.com|mgid\.com|criteo\.(?:com|net)|adnxs\.com|pubmatic\.com|rubiconproject\.com|openx\.net|amazon-adsystem\.com|popads\.net|popcash\.net|propellerads\.(?:com|net)|exoclick\.com|adsterra\.com|trafficjunky\.net|sharethrough\.com|teads\.tv|revcontent\.com|quantserve\.com|scorecardresearch\.com|hotjar\.com|clarity\.ms|analytics\.tiktok\.com|ads-twitter\.com|adcolony\.com|unityads\.unity3d\.com|applovin\.com|moatads\.com|media\.net|adsafeprotected\.com|doubleverify\.com|zedo\.com|bidswitch\.net|smartadserver\.com|3lift\.com|casalemedia\.com|indexww\.com|spotxchange\.com|yieldmo\.com|triplelift\.com)$/i;
  const AD_BLOCK_PATH_RE = /(?:\/pagead\/|\/pcs\/activeview|\/gampad\/ads|\/ptracking|\/api\/stats\/ads|\/get_midroll_info|\/adsense\/|\/adserver\/|\/vast(?:_|\.(?:xml|json)|$)|\/vpaid\b|connect\.facebook\.net\/[^/]+\/fbevents\.js|prebid(?:\.min)?\.js)/i;
  const SAFE_CDN_HOST_RE = /(?:^|\.)(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|use\.fontawesome\.com|kit\.fontawesome\.com|ka-f\.fontawesome\.com|githubassets\.com|githubusercontent\.com|wikimedia\.org|gravatar\.com|gstatic\.com|ggpht\.com|ytimg\.com|googleusercontent\.com)$/i;
  const SAFE_CDN_SUBDOMAIN_RE = /^(?:cdn|static|fonts?|icons?|assets|img|images|avatars)[0-9.-]*\./i;
  const SAFE_ICON_FONT_PATH_RE = /\.(?:woff2?|ttf|otf|eot|ico)(?:\?|#|$)|\/(?:fonts?|icons?|favicon|assets\/icons?)\//i;
  const SAFE_SITE_WHITELIST_RE = /(?:^|\.)(?:example\.com|wikipedia\.org|wikimedia\.org|github\.com|githubusercontent\.com|githubassets\.com|stackoverflow\.com|mozilla\.org|developer\.mozilla\.org|npmjs\.com|pypi\.org|reactjs\.org|react\.dev|typescriptlang\.org|nextjs\.org|tailwindcss\.com|render\.com|vercel\.app|vercel\.com|netlify\.app|netlify\.com|cloudflare\.com|google\.com|gstatic\.com|googleapis\.com|googleusercontent\.com|youtube\.com|youtu\.be|ytimg\.com|ggpht\.com|googlevideo\.com|bing\.com|duckduckgo\.com)$/i;

  function isSafeCdnOrStaticAsset(u: URL): boolean {
    try {
      const h = u.hostname.toLowerCase();
      if (AD_BLOCK_HOST_RE.test(h)) return false;
      const p = (u.pathname || '').toLowerCase();
      if (SAFE_CDN_HOST_RE.test(h) || SAFE_CDN_SUBDOMAIN_RE.test(h)) return true;
      if (SAFE_ICON_FONT_PATH_RE.test(p)) return true;
      if (/\.(?:css|svg|png|webp|avif)(?:\?|#|$)/i.test(p) && /(?:icon|logo|font|avatar|emoji|badge|sprite|static|cdn)/i.test(h + p)) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function isWhitelistedShieldHost(rawUrlOrHost: string): boolean {
    try {
      const host = rawUrlOrHost.includes('://') ? new URL(rawUrlOrHost).hostname.toLowerCase() : rawUrlOrHost.toLowerCase();
      return SAFE_SITE_WHITELIST_RE.test(host);
    } catch {
      return false;
    }
  }

  function isAdBlockTarget(u: URL): boolean {
    try {
      const h = u.hostname.toLowerCase();
      if (isSafeCdnOrStaticAsset(u)) return false;
      if (AD_BLOCK_HOST_RE.test(h)) return true;
      if (!isWhitelistedShieldHost(h) && AD_BLOCK_PATH_RE.test(u.pathname + u.search)) return true;
      return false;
    } catch {
      return false;
    }
  }

  function isAdUrlString(rawRef: string, baseUrl: string): boolean {
    try {
      const clean = decodeHtmlEntitiesMinimal(String(rawRef || '').trim());
      if (!clean || clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('#')) return false;
      const u = new URL(clean, baseUrl);
      if (!/^https?:$/i.test(u.protocol)) return false;
      return isAdBlockTarget(u);
    } catch {
      return false;
    }
  }

  function rewriteHtmlAssetsForProxy(
    rawHtml: string,
    baseUrl: string,
    _stripScripts = false,
    shieldBlockAds = true,
    preferProxyImages = false
  ): string {
    // 1. Protect <textarea> and <noscript> blocks so inner content is never mutated by tag/attribute regexes
    const protectedHtmlBlocks: string[] = [];
    let out = String(rawHtml || '').replace(
      /<(textarea|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
      (fullBlock) => {
        const idx = protectedHtmlBlocks.length;
        protectedHtmlBlocks.push(fullBlock);
        return `\u0000AX_HTML_BLK_${idx}\u0000`;
      }
    );

    // 2. Extract and protect ALL <script>...</script> bodies BEFORE any HTML/tag/CSS regex runs
    //    (prevents HTML strings or templates inside JS from getting unescaped quotes injected).
    const protectedScripts: string[] = [];
    out = out.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, rawAttrs, rawBody) => {
      const attrsStr = String(rawAttrs || '');
      const bodyStr = String(rawBody || '');
      const sm = attrsStr.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const sVal = sm ? (sm[1] ?? sm[2] ?? sm[3] ?? '') : '';

      if (shieldBlockAds) {
        if (sVal && isAdUrlString(sVal, baseUrl)) return '';
        if (
          !sVal &&
          full.length < 3000 &&
          !/ytcfg|ytInitialData|ytInitialPlayerResponse|WIZ_global_data|__NEXT_DATA__|__NUXT__|__INITIAL_STATE__/i.test(full) &&
          /(?:adsbygoogle\s*\)\s*\.push|googletag\.defineSlot|googlesyndication\.com\/pagead|doubleclick\.net\/gampad|taboola\.com\/libtrc|outbrain\.com\/outbrain\.js)/i.test(full)
        ) {
          return '';
        }
      }

      let cleanAttrs = attrsStr
        .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\s+nonce\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\s+crossorigin(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, '');

      let origSrcAbs = '';
      cleanAttrs = cleanAttrs.replace(
        /(\s(?:src|data-src)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
        (mAttr, prefix, dq, sq, uq) => {
          const val = decodeHtmlEntitiesMinimal(String(dq ?? sq ?? uq ?? '').trim());
          if (
            !val ||
            val.startsWith('#') ||
            val.startsWith('data:') ||
            val.startsWith('blob:') ||
            val.startsWith('javascript:') ||
            val.startsWith('/api/')
          ) {
            return mAttr;
          }
          try {
            const abs = new URL(val, baseUrl);
            if (/^https?:$/i.test(abs.protocol)) {
              if (/^\s*src\s*=\s*$/i.test(prefix)) origSrcAbs = abs.href;
              return `${prefix}"${escapeHtmlText(buildPathProxyUrl(abs))}"`;
            }
          } catch {}
          return mAttr;
        }
      );
      if (origSrcAbs && !/\sdata-astravex-orig=/i.test(cleanAttrs)) {
        cleanAttrs += ` data-astravex-orig="${escapeHtmlText(origSrcAbs)}"`;
      }

      let finalBody = bodyStr;
      if (/\btype\s*=\s*(?:"importmap"|'importmap'|importmap)/i.test(cleanAttrs)) {
        try {
          const parsedMap = JSON.parse(bodyStr.trim());
          if (parsedMap && typeof parsedMap === 'object') {
            if (parsedMap.imports && typeof parsedMap.imports === 'object') {
              for (const [k, v] of Object.entries(parsedMap.imports)) {
                if (typeof v === 'string') parsedMap.imports[k] = rewriteAssetUrlForProxy(v, baseUrl);
              }
            }
            if (parsedMap.scopes && typeof parsedMap.scopes === 'object') {
              const nextScopes: Record<string, Record<string, string>> = {};
              for (const [scopeKey, scopeMap] of Object.entries(parsedMap.scopes)) {
                const absScope = (() => {
                  try { return new URL(scopeKey, baseUrl).href; } catch { return scopeKey; }
                })();
                const mappedScope: Record<string, string> = {};
                if (scopeMap && typeof scopeMap === 'object') {
                  for (const [k, v] of Object.entries(scopeMap as Record<string, unknown>)) {
                    if (typeof v === 'string') mappedScope[k] = rewriteAssetUrlForProxy(v, absScope);
                  }
                }
                nextScopes[rewriteAssetUrlForProxy(absScope, baseUrl)] = mappedScope;
              }
              parsedMap.scopes = nextScopes;
            }
            finalBody = JSON.stringify(parsedMap);
          }
        } catch {}
      }

      const idx = protectedScripts.length;
      protectedScripts.push(`<script${cleanAttrs}>${finalBody}</script>`);
      return `\u0000AX_SCR_BLK_${idx}\u0000`;
    });

    // Resolve <base href="..."> if present before stripping <base>
    let effectiveBaseUrl = baseUrl;
    const baseHrefMatch = out.match(/<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (baseHrefMatch) {
      const rawBase = decodeHtmlEntitiesMinimal((baseHrefMatch[1] ?? baseHrefMatch[2] ?? baseHrefMatch[3] ?? '').trim());
      if (rawBase && !rawBase.startsWith('javascript:')) {
        try {
          const resolvedBase = new URL(rawBase, baseUrl);
          if (/^https?:$/i.test(resolvedBase.protocol)) effectiveBaseUrl = resolvedBase.href;
        } catch {}
      }
    }

    out = out
      .replace(/<base\b[^>]*>/gi, '')
      .replace(/<meta[^>]+http-equiv\s*=\s*["']?(?:Content-Security-Policy|X-Frame-Options)[^>]*>/gi, '')
      .replace(/<meta[^>]+name\s*=\s*["']?referrer["']?[^>]*>/gi, '');

    if (shieldBlockAds) {
      out = out
        .replace(/<ins\b[^>]*\bclass\s*=\s*["'][^"']*adsbygoogle[^"']*["'][^>]*>[\s\S]*?<\/ins>/gi, '')
        .replace(/<amp-(?:ad|embed|sticky-ad)\b[\s\S]*?<\/amp-(?:ad|embed|sticky-ad)>/gi, '')
        .replace(/<amp-(?:ad|embed|sticky-ad)\b[^>]*\/?>/gi, '')
        .replace(/<iframe\b([^>]*)>(?:[\s\S]*?<\/iframe>)?/gi, (full, attrs) => {
          const sm = String(attrs || '').match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
          const sVal = sm ? (sm[1] ?? sm[2] ?? sm[3] ?? '') : '';
          if (sVal && isAdUrlString(sVal, effectiveBaseUrl)) return '';
          if (/\b(?:id|name|class)\s*=\s*["'][^"']*(?:google_ads_iframe|aswift_|taboola|outbrain|ad_frame|ad-frame)[^"']*["']/i.test(String(attrs || ''))) {
            return '';
          }
          return full;
        })
        .replace(/<link\b([^>]*)>/gi, (full, attrs) => {
          const hm = String(attrs || '').match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
          const hVal = hm ? (hm[1] ?? hm[2] ?? hm[3] ?? '') : '';
          if (hVal && isAdUrlString(hVal, effectiveBaseUrl)) return '';
          return full;
        });
    }

    // Rewrite <meta http-equiv="refresh" content="N;url=..."> while blocking immediate self-refresh loops
    out = out.replace(/<meta\b([^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*)>/gi, (fullMeta, attrs) => {
      const contentMatch = String(attrs || '').match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (!contentMatch) return fullMeta;
      const contentVal = contentMatch[1] ?? contentMatch[2] ?? contentMatch[3] ?? '';
      const urlPartMatch = contentVal.match(/;\s*url\s*=\s*(.+)$/i);
      if (!urlPartMatch) return '';
      const rawTarget = decodeHtmlEntitiesMinimal(urlPartMatch[1].trim().replace(/^['"]|['"]$/g, ''));
      try {
        const abs = new URL(rawTarget, effectiveBaseUrl);
        if (/^https?:$/i.test(abs.protocol)) {
          const delayMatch = contentVal.match(/^\s*(\d+)/);
          const delay = delayMatch ? Number(delayMatch[1]) : 0;
          const normAbs = AstravexUrlResolver.normalizeComparable(abs.href);
          const normBase = AstravexUrlResolver.normalizeComparable(baseUrl);
          // Block instant meta-refresh loops pointing back to the exact same URL
          if (normAbs === normBase && delay <= 5) {
            return '';
          }
          const renderRef = `/api/web-render?url=${encodeURIComponent(abs.href)}&shield=${shieldBlockAds ? '1' : '0'}`;
          return `<meta http-equiv="refresh" content="${Math.max(delay, 2)};url=${escapeHtmlText(renderRef)}">`;
        }
      } catch {}
      return '';
    });

    // Strip integrity/nonce everywhere, and preserve crossorigin on media tags and font preloads so WebGL2/Canvas & icon fonts keep CORS/preload semantics
    out = out.replace(
      /<(link|img|video|audio|source|iframe|embed|object|track)\b([^>]*)>/gi,
      (_tagFull, tagName, attrs) => {
        const tLower = String(tagName).toLowerCase();
        const attrsRaw = String(attrs || '');
        const keepCors =
          tLower === 'img' ||
          tLower === 'video' ||
          tLower === 'audio' ||
          tLower === 'source' ||
          (tLower === 'link' && /\bas\s*=\s*(?:"font"|'font'|font)\b/i.test(attrsRaw));
        let cleaned = attrsRaw
          .replace(/\s+integrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
          .replace(/\s+nonce\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
        if (!keepCors) {
          cleaned = cleaned.replace(/\s+crossorigin(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, '');
        }
        return `<${tagName}${cleaned}>`;
      }
    );

    // Rewrite external <iframe> src through /api/web-render and ensure game controls (gamepad, fullscreen, pointer focus) are permitted
    out = out.replace(
      /<iframe\b([^>]*)>/gi,
      (_fullTag, attrs) => {
        let cleanAttrs = String(attrs || '')
          .replace(/\/\s*$/, '')
          .replace(/\ssandbox(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, '');
        if (!/\sallow\s*=/i.test(cleanAttrs)) {
          cleanAttrs += ' allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; display-capture; xr-spatial-tracking; gamepad; web-share"';
        } else {
          cleanAttrs = cleanAttrs.replace(/\sallow\s*=\s*(["'])([^"']*)\1/i, (_am, aq, av) => {
            let nextAllow = String(av || '');
            ['fullscreen', 'gamepad', 'autoplay', 'xr-spatial-tracking', 'accelerometer', 'gyroscope'].forEach((feat) => {
              if (!new RegExp(`\\b${feat}\\b`, 'i').test(nextAllow)) {
                nextAllow = nextAllow ? `${nextAllow}; ${feat}` : feat;
              }
            });
            return ` allow=${aq}${nextAllow}${aq}`;
          });
        }
        if (!/\ballowfullscreen\b/i.test(cleanAttrs)) cleanAttrs += ' allowfullscreen';
        if (!/\btabindex\s*=/i.test(cleanAttrs)) cleanAttrs += ' tabindex="0"';
        if (!/\bloading\s*=/i.test(cleanAttrs)) cleanAttrs += ' loading="lazy"';
        const srcMatch = cleanAttrs.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        if (!srcMatch) return `<iframe${cleanAttrs}>`;
        const rawSrc = decodeHtmlEntitiesMinimal((srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '').trim());
        if (!rawSrc || rawSrc.startsWith('about:') || rawSrc.startsWith('javascript:') || rawSrc.startsWith('/api/web-render')) {
          return `<iframe${cleanAttrs}>`;
        }
        try {
          const abs = new URL(rawSrc, effectiveBaseUrl);
          if (/^https?:$/i.test(abs.protocol)) {
            const isHiddenSilentAuth =
              /\bname\s*=\s*["']passive_signin["']/i.test(cleanAttrs) ||
              (/accounts\.google\.com/i.test(abs.hostname) &&
                /\/ServiceLogin/i.test(abs.pathname) &&
                /passive=true/i.test(abs.search));
            const isSamePageSelfFrame =
              abs.href.replace(/#.*$/, '') === String(effectiveBaseUrl || '').replace(/#.*$/, '');
            const isInternalApiLoop = abs.pathname.startsWith('/api/web-render') || abs.pathname.startsWith('/api/web-proxy');
            if (isHiddenSilentAuth || isSamePageSelfFrame || isInternalApiLoop) {
              const blankAttrs = cleanAttrs.replace(/\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, ' src="about:blank"');
              return `<iframe${blankAttrs}>`;
            }
            const renderRef = `/api/web-render?url=${encodeURIComponent(abs.href)}&shield=${shieldBlockAds ? '1' : '0'}`;
            const updatedAttrs = cleanAttrs.replace(/\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, ` src="${renderRef}"`);
            return `<iframe${updatedAttrs}>`;
          }
        } catch {}
        return `<iframe${cleanAttrs}>`;
      }
    );

    // Hybrid PC-Direct + API-Assisted handling for <img> (strip trailing self-closing '/' before appending attrs)
    const LAZY_IMG_ATTR_RE = /\s(?:data-src|data-lazy-src|data-original|data-thumb|data-image|data-url|data-lazy|data-bgsrc|data-echo|data-hi-res-src|data-fallback-src|data-img|data-full-src|data-src-retina)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
    const LAZY_IMG_ATTR_GLOBAL_RE = /(\s(?:data-src|data-lazy-src|data-original|data-thumb|data-image|data-url|data-lazy|data-bgsrc|data-echo|data-hi-res-src|data-fallback-src|data-img|data-full-src|data-src-retina)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
    const PLACEHOLDER_IMG_RE = /(?:^|\/)(?:blank|spacer|placeholder|loading|spinner|empty|pixel|1x1|grey|transparent)(?:[_-]?\d+x\d+)?\.(?:gif|png|jpg|jpeg|svg|webp)(?:\?|#|$)/i;
    let imgTagCounter = 0;
    out = out.replace(/<img\b([^>]*)>/gi, (_fullImg, attrs) => {
      imgTagCounter++;
      let nextAttrs = String(attrs || '').replace(/\/\s*$/, '');
      if (preferProxyImages) {
        if (/\bloading\s*=\s*(?:"lazy"|'lazy'|lazy)/i.test(nextAttrs)) {
          nextAttrs = nextAttrs.replace(/\bloading\s*=\s*(?:"lazy"|'lazy'|lazy)/gi, 'loading="eager"');
        } else if (!/\bloading\s*=/i.test(nextAttrs)) {
          nextAttrs += ' loading="eager"';
        }
      } else if (imgTagCounter > 6 && !/\bloading\s*=/i.test(nextAttrs)) {
        nextAttrs += ' loading="lazy"';
      }
      if (!/\bdecoding\s*=/i.test(nextAttrs)) {
        nextAttrs += ' decoding="async"';
      }
      const hasCrossOrigin = /\bcrossorigin\b/i.test(nextAttrs);
      const resolveDirectUrl = (rawVal: string): { abs: string; px: string; preferProxy: boolean } | null => {
        const clean = decodeHtmlEntitiesMinimal(String(rawVal || '').trim());
        if (
          !clean ||
          clean.startsWith('#') ||
          clean.startsWith('data:') ||
          clean.startsWith('blob:') ||
          clean.startsWith('javascript:') ||
          clean.startsWith('/api/')
        ) {
          return null;
        }
        try {
          const absObj = new URL(clean, effectiveBaseUrl);
          if (absObj.protocol !== 'http:' && absObj.protocol !== 'https:') return null;
          const absHref = absObj.href;
          const pxHref = buildPathProxyUrl(absObj);
          const hostPolicy = pcHostStrategyMap.get(absObj.hostname.toLowerCase())?.mode;
          const preferProxy =
            preferProxyImages ||
            absObj.protocol === 'http:' ||
            hasCrossOrigin ||
            /\.svg(?:\?|#|$)/i.test(absObj.pathname) ||
            hostPolicy === 'proxy';
          return { abs: absHref, px: pxHref, preferProxy };
        } catch {
          return null;
        }
      };

      let primaryAbs = '';
      let primaryPx = '';
      const srcMatch = nextAttrs.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const lazyMatch = nextAttrs.match(LAZY_IMG_ATTR_RE);
      const rawSrcVal = (srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? '').trim();
      const rawLazyVal = (lazyMatch?.[1] ?? lazyMatch?.[2] ?? lazyMatch?.[3] ?? '').trim();
      const isPlaceholderSrc = !rawSrcVal || rawSrcVal.startsWith('data:') || /^about:/i.test(rawSrcVal) || PLACEHOLDER_IMG_RE.test(rawSrcVal);
      const chosenRaw = isPlaceholderSrc && rawLazyVal ? rawLazyVal : rawSrcVal;

      const resolved = resolveDirectUrl(chosenRaw);
      if (resolved) {
        primaryAbs = resolved.abs;
        primaryPx = resolved.px;
        const targetSrc = resolved.preferProxy ? resolved.px : resolved.abs;
        if (srcMatch) {
          nextAttrs = nextAttrs.replace(
            /\ssrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
            ` src="${escapeHtmlText(targetSrc)}"`
          );
        } else {
          nextAttrs += ` src="${escapeHtmlText(targetSrc)}"`;
        }
        if (!/\sdata-astravex-orig=/i.test(nextAttrs)) {
          nextAttrs += ` data-astravex-orig="${escapeHtmlText(primaryAbs)}"`;
        }
        if (!/\sdata-astravex-px=/i.test(nextAttrs)) {
          nextAttrs += ` data-astravex-px="${escapeHtmlText(primaryPx)}"`;
        }
        if (!resolved.preferProxy && !/\sreferrerpolicy=/i.test(nextAttrs)) {
          nextAttrs += ' referrerpolicy="no-referrer"';
        }
      }

      nextAttrs = nextAttrs.replace(
        LAZY_IMG_ATTR_GLOBAL_RE,
        (mAttr, prefix, dq, sq, uq) => {
          const val = dq ?? sq ?? uq ?? '';
          const rAttr = resolveDirectUrl(val);
          return rAttr ? `${prefix}"${escapeHtmlText(rAttr.preferProxy ? rAttr.px : rAttr.abs)}"` : mAttr;
        }
      );

      nextAttrs = nextAttrs.replace(
        /(\s(?:srcset|data-srcset)\s*=\s*)(["'])([^"']+)\2/gi,
        (_mSet, prefix, q, val) => {
          const rewritten = String(val || '')
            .split(',')
            .map((part) => {
              const t = part.trim();
              if (!t) return t;
              const sIdx = t.search(/\s+/);
              const u = sIdx === -1 ? t : t.slice(0, sIdx);
              const desc = sIdx === -1 ? '' : t.slice(sIdx);
              const ru = resolveDirectUrl(u);
              if (!ru) return t;
              return `${escapeHtmlText(ru.preferProxy ? ru.px : ru.abs)}${desc}`;
            })
            .join(', ');
          return `${prefix}${q}${rewritten}${q}`;
        }
      );

      return `<img${nextAttrs}>`;
    });

    // Rewrite src / poster / 3D model-viewer / data-src attributes on non-<img> media and 3D viewers (quoted AND unquoted)
    out = out.replace(
      /<(source|video|audio|embed|track|input|object|model-viewer|a-asset-item)\b([^>]*)>/gi,
      (_fullTag, tagName, attrs) => {
        let nextAttrs = String(attrs || '').replace(/\/\s*$/, '');
        let origSrcAbs = '';
        nextAttrs = nextAttrs.replace(
          /(\s(?:src|ios-src|poster|environment-image|skybox-image|data-src|data-thumb|data-original|data-lazy-src|data)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
          (mAttr, prefix, dq, sq, uq) => {
            const rawVal = dq ?? sq ?? uq ?? '';
            const trimmed = decodeHtmlEntitiesMinimal(String(rawVal || '').trim());
            if (
              !trimmed ||
              trimmed.startsWith('#') ||
              trimmed.startsWith('data:') ||
              trimmed.startsWith('blob:') ||
              trimmed.startsWith('javascript:') ||
              trimmed.startsWith('/api/')
            ) {
              return mAttr;
            }
            try {
              const abs = new URL(trimmed, effectiveBaseUrl);
              if (/^https?:$/i.test(abs.protocol)) {
                if (/^\s*src\s*=\s*$/i.test(prefix)) origSrcAbs = abs.href;
                return `${prefix}"${escapeHtmlText(buildPathProxyUrl(abs))}"`;
              }
            } catch {}
            return mAttr;
          }
        );
        if (origSrcAbs && /^(?:source|video|audio)$/i.test(tagName) && !/\sdata-astravex-orig=/i.test(nextAttrs)) {
          nextAttrs += ` data-astravex-orig="${escapeHtmlText(origSrcAbs)}"`;
        }
        return `<${tagName}${nextAttrs}>`;
      }
    );

    // Rewrite data-bg / data-background-image attributes (quoted AND unquoted)
    out = out.replace(
      /(\s(?:data-bg|data-background|data-background-image)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (_m, prefix, dq, sq, uq) => {
        const val = dq ?? sq ?? uq ?? '';
        return `${prefix}"${escapeHtmlText(rewriteAssetUrlForProxy(val, effectiveBaseUrl))}"`;
      }
    );

    // Rewrite SVG <image> / <use> href & xlink:href (quoted AND unquoted)
    out = out.replace(
      /(<(?:image|use)\b[^>]*?\s(?:xlink:)?href\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (_m, prefix, dq, sq, uq) => {
        const val = dq ?? sq ?? uq ?? '';
        return `${prefix}"${escapeHtmlText(rewriteAssetUrlForProxy(val, effectiveBaseUrl))}"`;
      }
    );

    // Rewrite srcset & data-srcset on <source>
    out = out.replace(
      /(<source\b[^>]*?\s(?:srcset|data-srcset)\s*=\s*)(["'])([^"']+)\2/gi,
      (_m, prefix, q, val) => `${prefix}${q}${rewriteSrcSetForProxy(val, effectiveBaseUrl)}${q}`
    );

    // Rewrite href="..." & imagesrcset="..." on fetching <link> tags ONLY (skip canonical/alternate/preconnect/dns-prefetch/etc.)
    out = out.replace(
      /<link\b([^>]*)>/gi,
      (_fullTag, attrs) => {
        let nextAttrs = String(attrs || '').replace(/\/\s*$/, '');
        const relMatch = nextAttrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const relVal = String(relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').toLowerCase().trim();
        const isStylesheetLink = /\bstylesheet\b/.test(relVal);
        if (
          /\b(?:preconnect|dns-prefetch|canonical|shortlink|amphtml|pingback|author|license|help|search|prerender|next|prev)\b/.test(relVal) ||
          (/\balternate\b/.test(relVal) && !isStylesheetLink && !/\bicon\b/.test(relVal))
        ) {
          return `<link${nextAttrs}>`;
        }
        let origHrefAbs = '';
        nextAttrs = nextAttrs.replace(
          /(\s(?:href|data-href)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
          (mAttr, prefix, dq, sq, uq) => {
            const val = decodeHtmlEntitiesMinimal(String(dq ?? sq ?? uq ?? '').trim());
            if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:') || val.startsWith('/api/')) {
              return mAttr;
            }
            try {
              const abs = new URL(val, effectiveBaseUrl);
              if (/^https?:$/i.test(abs.protocol)) {
                if (/^\s+href\s*=/i.test(prefix) && !origHrefAbs) origHrefAbs = abs.href;
                return `${prefix}"${escapeHtmlText(buildPathProxyUrl(abs))}"`;
              }
            } catch {}
            return mAttr;
          }
        );
        nextAttrs = nextAttrs.replace(
          /(\s(?:imageSrcSet|imagesrcset)\s*=\s*)(["'])([^"']+)\2/gi,
          (_m, prefix, q, val) => `${prefix}${q}${rewriteSrcSetForProxy(val, effectiveBaseUrl)}${q}`
        );
        if (origHrefAbs && isStylesheetLink && !/\sdata-astravex-orig=/i.test(nextAttrs)) {
          nextAttrs += ` data-astravex-orig="${escapeHtmlText(origHrefAbs)}"`;
        }
        return `<link${nextAttrs}>`;
      }
    );

    // Rewrite url(...) inside inline style="..." attributes
    out = out.replace(
      /(\sstyle\s*=\s*)(["'])([^"']*url\([^"']*)\2/gi,
      (_m, prefix, q, styleVal) => `${prefix}${q}${rewriteCssUrlsForProxy(styleVal, effectiveBaseUrl)}${q}`
    );

    // Rewrite url(...) & @import inside inline <style> blocks
    out = out.replace(
      /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
      (_m, openTag, cssBody, closeTag) => `${openTag}${rewriteCssUrlsForProxy(cssBody, effectiveBaseUrl)}${closeTag}`
    );

    // Restore protected <script>, <textarea>, and <noscript> blocks untouched
    out = out.replace(/\u0000AX_SCR_BLK_(\d+)\u0000/g, (_m, idxStr) => protectedScripts[Number(idxStr)] || '');
    out = out.replace(/\u0000AX_HTML_BLK_(\d+)\u0000/g, (_m, idxStr) => protectedHtmlBlocks[Number(idxStr)] || '');

    return out;
  }



  async function scrapeWithFirecrawlAndBrowserless(targetUrl: string): Promise<{
    ok: boolean;
    provider?: 'firecrawl' | 'browserless';
    html?: string;
    markdown?: string;
    images?: string[];
    screenshot?: string;
    error?: string;
  }> {
    const firecrawlKey = String(process.env.FIRECRAWL_API_KEY || '').trim();
    const browserlessKey = String(process.env.BROWSERLESS_API_KEY || '').trim();

    // 1. Primary: Firecrawl /v2/scrape (try configured key first, then retry keyless starter endpoint if rejected/quota-exhausted)
    const fcHeaderVariants: Record<string, string>[] = firecrawlKey
      ? [
          { 'Content-Type': 'application/json', Authorization: `Bearer ${firecrawlKey}` },
          { 'Content-Type': 'application/json' },
        ]
      : [{ 'Content-Type': 'application/json' }];
    for (const fcHeaders of fcHeaderVariants) {
      try {
        const fcRes = await fetch('https://api.firecrawl.dev/v2/scrape', {
          method: 'POST',
          headers: fcHeaders,
          body: JSON.stringify({
            url: targetUrl,
            formats: ['rawHtml', 'html', 'markdown'],
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (fcRes.ok) {
          const json: any = await fcRes.json().catch(() => null);
          const payload = json?.data || json || {};
          const cleanRawHtml = (typeof payload?.rawHtml === 'string' ? payload.rawHtml : '')
            .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (full: string, body: string) =>
              /__CF\$cv\$params/i.test(body) ? '' : full
            )
            .replace(/<div[^>]*data-original-tag=["']iframe["'][^>]*><\/div>/gi, '');
          const rawHtmlValid =
            cleanRawHtml.trim().length > 150 &&
            /<(?:head|body|canvas|script|style|link|main|div|section|article)\b/i.test(cleanRawHtml) &&
            !/Just a moment\.\.\.|cf-browser-verification|_cf_chl_opt|Enable JavaScript and cookies to continue/i.test(cleanRawHtml);
          const htmlOut = rawHtmlValid ? cleanRawHtml : (typeof payload?.html === 'string' ? payload.html : '');
          const mdOut = typeof payload?.markdown === 'string' ? payload.markdown : '';
          const imgs = Array.isArray(payload?.images) ? payload.images.slice(0, 40) : undefined;
          if (htmlOut.trim().length > 80 || mdOut.trim().length > 40) {
            return {
              ok: true,
              provider: 'firecrawl',
              html: htmlOut || undefined,
              markdown: mdOut || undefined,
              images: imgs,
            };
          }
        }
      } catch {}
    }

    // 2. Fallback: Browserless /smart-scrape (reads BROWSERLESS_API_KEY from server env)
    if (browserlessKey) {
      try {
        const blRes = await fetch(
          `https://production-sfo.browserless.io/smart-scrape?token=${encodeURIComponent(browserlessKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl }),
            signal: AbortSignal.timeout(7500),
          }
        );
        if (blRes.ok) {
          const textBody = await blRes.text();
          let htmlOut = '';
          let mdOut = '';
          try {
            const parsed = JSON.parse(textBody);
            const node = parsed?.data || parsed || {};
            htmlOut =
              (typeof node?.html === 'string' && node.html) ||
              (typeof node?.content === 'string' && node.content) ||
              '';
            mdOut =
              (typeof node?.markdown === 'string' && node.markdown) ||
              (typeof node?.text === 'string' && node.text) ||
              '';
          } catch {
            if (/<[a-z][\s\S]*>/i.test(textBody)) htmlOut = textBody;
            else mdOut = textBody;
          }
          if (htmlOut.trim().length > 60 || mdOut.trim().length > 30) {
            return {
              ok: true,
              provider: 'browserless',
              html: htmlOut || undefined,
              markdown: mdOut || undefined,
            };
          }
        }
      } catch {}
    }

    return { ok: false, error: 'Firecrawl and Browserless fallback did not return page content.' };
  }

  function buildFastYouTubeShellHtml(videos: any[], searchQuery = ''): string {
    const gridMarkup = buildYouTubeDesktopGridMarkup(videos.length > 0 ? videos : YT_POPULAR_FEED_FALLBACK);
    const safeQuery = escapeHtmlText(searchQuery);
    return `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8" />
  <title>${safeQuery ? `${safeQuery} - YouTube` : 'YouTube'}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #0f0f0f; color: #f1f1f1; font-family: Roboto, Arial, sans-serif; }
    .yt-top { position: sticky; top: 0; z-index: 2020; height: 56px; background: #0f0f0f; border-bottom: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: space-between; padding: 0 20px; gap: 16px; }
    .yt-logo { display: flex; align-items: center; gap: 8px; color: #fff; font-weight: 800; font-size: 18px; text-decoration: none; }
    .yt-search { flex: 1; max-width: 560px; display: flex; }
    .yt-search input { flex: 1; height: 38px; padding: 0 16px; border-radius: 20px 0 0 20px; border: 1px solid #303030; background: #121212; color: #fff; font-size: 14px; outline: none; }
    .yt-search button { height: 38px; padding: 0 20px; border-radius: 0 20px 20px 0; border: 1px solid #303030; border-left: 0; background: #222; color: #f1f1f1; cursor: pointer; font-weight: 600; }
    .yt-wrap { display: flex; }
    .yt-rail { width: 76px; flex-shrink: 0; padding: 10px 4px; display: flex; flex-direction: column; gap: 6px; position: sticky; top: 56px; height: calc(100vh - 56px); }
    .yt-main { flex: 1; min-width: 0; }
  </style>
</head>
<body>
  <header class="yt-top">
    <a class="yt-logo" href="https://www.youtube.com/">
      <svg viewBox="0 0 28 20" width="28" height="20"><rect width="28" height="20" rx="5" fill="#FF0033"/><path d="M11 6l8 4-8 4V6z" fill="#fff"/></svg>
      <span>YouTube</span>
    </a>
    <form class="yt-search" action="https://www.youtube.com/results" method="get">
      <input type="text" name="search_query" value="${safeQuery}" placeholder="Search YouTube..." />
      <button type="submit">Search</button>
    </form>
    <div style="font-size:12px;color:#aaa;">Desktop Fast Mode</div>
  </header>
  <div class="yt-wrap">
    <aside class="yt-rail">
      <a class="vortex-yt-rail-item active" href="https://www.youtube.com/"><span>Home</span></a>
      <a class="vortex-yt-rail-item" href="https://www.youtube.com/results?search_query=shorts+trending"><span>Shorts</span></a>
      <a class="vortex-yt-rail-item" href="https://www.youtube.com/results?search_query=4k+music+live"><span>Music</span></a>
      <a class="vortex-yt-rail-item" href="https://www.youtube.com/results?search_query=pc+gaming+4k"><span>Gaming</span></a>
    </aside>
    <main class="yt-main">${gridMarkup}</main>
  </div>
</body>
</html>`;
  }

  function needsIndependentScrapeFallback(status: number, html: string, cfMitigated = ''): boolean {
    if (status >= 400) return true;
    if (/challenge/i.test(cfMitigated)) return true;
    const sample = html.slice(0, 80000);
    const hasLiveAppBootstrap =
      /ytcfg\.set|var ytInitialData|window\["ytInitialData"\]|ytInitialPlayerResponse/i.test(html);
    if (
      /\/httpservice\/retry\/enablejs|google\.com\/sorry|unusual traffic from your computer|emsg=SG_JA|SG_SS=|having trouble accessing Google Search|Just a moment\.\.\.|cf-browser-verification|cdn-cgi\/challenge-platform|_Incapsula_Resource|px-captcha|Enable JavaScript and cookies to continue|<title>\s*Client Challenge\s*<\/title>|awswaf|challenge\.js/i.test(
        sample
      )
    ) {
      return true;
    }
    if (!hasLiveAppBootstrap && html.length < 150000 && /consent\.youtube\.com|consent\.google\.com/i.test(sample)) {
      return true;
    }
    if (status === 202 && /duckduckgo|anomaly|captcha|challenge|bot/i.test(sample)) {
      return true;
    }
    if (/<(?:canvas|iframe|model-viewer|a-scene|video|embed|object)\b/i.test(sample)) {
      return false;
    }
    if (/<script\b[^>]+src\s*=/i.test(sample) || /<script\b[^>]*>[\s\S]{60,}<\/script>/i.test(sample)) {
      return false;
    }
    const textOnly = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (html.length < 2500 && textOnly.length < 150) return true;
    return false;
  }

  function extractSearchEngineQuery(targetUrl: string): { isSearch: boolean; engine: string; query: string } {
    try {
      let u = new URL(targetUrl);
      if (/(?:^|\.)google\.[a-z.]+$/i.test(u.hostname) && /^\/sorry\b/i.test(u.pathname) && u.searchParams.get('continue')) {
        try {
          u = new URL(u.searchParams.get('continue')!);
        } catch {}
      }
      const h = u.hostname.toLowerCase();
      if (/(?:^|\.)google\.[a-z.]+$/i.test(h) && /^\/search\b/i.test(u.pathname)) {
        return { isSearch: true, engine: 'Google', query: (u.searchParams.get('q') || '').trim() };
      }
      if (/(?:^|\.)duckduckgo\.com$/i.test(h) && u.searchParams.get('q')) {
        return { isSearch: true, engine: 'DuckDuckGo', query: (u.searchParams.get('q') || '').trim() };
      }
      if (/(?:^|\.)bing\.com$/i.test(h) && /^\/search\b/i.test(u.pathname) && u.searchParams.get('q')) {
        return { isSearch: true, engine: 'Bing', query: (u.searchParams.get('q') || '').trim() };
      }
    } catch {}
    return { isSearch: false, engine: '', query: '' };
  }

  async function buildSerperSiteFallbackHtml(targetUrl: string): Promise<string | null> {
    const serperKey = process.env.SERPER_API_KEY;
    try {
      const parsed = new URL(targetUrl);
      const host = parsed.hostname.replace(/^www\./, '');
      const searchMeta = extractSearchEngineQuery(targetUrl);
      if (!searchMeta.isSearch && /\.(?:example|invalid|test|localhost)$/i.test(host)) {
        return null;
      }
      const q =
        searchMeta.isSearch && searchMeta.query
          ? searchMeta.query
          : `${host}${parsed.pathname && parsed.pathname !== '/' ? ` ${parsed.pathname.replace(/[/\-_]+/g, ' ').trim()}` : ''}`.trim();
      const hasArabic = /[\u0600-\u06FF]/.test(q);
      let items: Array<{ link: string; title: string; snippet: string }> = [];
      if (serperKey) {
        try {
          const r = await fetch('https://google.serper.dev/search', {
            method: 'POST',
            headers: {
              'X-API-KEY': serperKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ q, num: 12, gl: hasArabic ? 'sa' : 'us', hl: hasArabic ? 'ar' : 'en' }),
            signal: AbortSignal.timeout(5500),
          });
          if (r.ok) {
            const data: any = await r.json();
            const rawItems: any[] = Array.isArray(data?.organic) ? data.organic : [];
            items = rawItems
              .filter((it) => it?.link)
              .map((it) => ({
                link: String(it.link),
                title: String(it.title || it.link),
                snippet: String(it.snippet || ''),
              }));
          }
        } catch {}
      }
      if (items.length === 0 && process.env.SERPAPI_KEY) {
        try {
          const sp = new URLSearchParams({
            engine: 'google',
            q,
            num: '10',
            gl: hasArabic ? 'sa' : 'us',
            hl: hasArabic ? 'ar' : 'en',
            api_key: process.env.SERPAPI_KEY,
          });
          const r = await fetch(`https://serpapi.com/search.json?${sp.toString()}`, {
            signal: AbortSignal.timeout(5500),
          });
          if (r.ok) {
            const data: any = await r.json();
            for (const it of data?.organic_results || []) {
              if (it?.link) {
                items.push({
                  link: String(it.link),
                  title: String(it.title || it.link),
                  snippet: String(it.snippet || ''),
                });
              }
            }
          }
        } catch {}
      }
      if (items.length === 0 && process.env.TAVILY_API_KEY) {
        try {
          const tr = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query: q, search_depth: 'basic', max_results: 10 }),
            signal: AbortSignal.timeout(5500),
          });
          if (tr.ok) {
            const td: any = await tr.json();
            for (const it of td?.results || []) {
              if (it?.url) {
                items.push({
                  link: String(it.url),
                  title: String(it.title || it.url),
                  snippet: String(it.content || ''),
                });
              }
            }
          }
        } catch {}
      }
      const isGoogleDomain = /(?:^|\.)google\.[a-z.]+$/i.test(parsed.hostname);
      if (isGoogleDomain && (!searchMeta.isSearch || !searchMeta.query)) {
        const gLang = parsed.searchParams.get('hl') || 'ar';
        const gRtl = gLang.toLowerCase().startsWith('ar');
        return `<!doctype html>
<html lang="${escapeHtmlText(gLang)}" dir="${gRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Google</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #ffffff; color: #202124; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; }
    .logo { font-size: 56px; font-weight: 800; letter-spacing: -1.5px; margin-bottom: 24px; user-select: none; }
    form { width: 100%; max-width: 584px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .box { width: 100%; height: 48px; padding: 0 20px; border-radius: 999px; border: 1px solid #dfe1e5; font-size: 16px; outline: none; box-shadow: 0 1px 6px rgba(32,33,36,0.08); }
    .box:focus { box-shadow: 0 2px 10px rgba(32,33,36,0.16); border-color: #c6d5f7; }
    .btn { height: 40px; padding: 0 24px; border-radius: 8px; border: 1px solid #f8f9fa; background: #f8f9fa; color: #3c4043; font-size: 14px; font-weight: 600; cursor: pointer; }
    .btn:hover { border-color: #dadce0; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
  </style>
</head>
<body>
  <div class="logo" dir="ltr"><span style="color:#4285F4">G</span><span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span></div>
  <form action="https://www.google.com/search" method="get">
    <input class="box" type="text" name="q" autofocus placeholder="${gRtl ? 'ابحث في Google...' : 'Search Google...'}" />
    <button class="btn" type="submit">${gRtl ? 'بحث Google' : 'Google Search'}</button>
  </form>
</body>
</html>`;
      }

      if (items.length === 0) {
        try {
          const ddgHtmlResp = await safeExternalFetch(
            `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
            {
              headers: {
                'User-Agent': DESKTOP_NATIVE_FALLBACK_UA,
                'Accept-Language': hasArabic ? 'ar-SA,ar;q=0.9,en;q=0.8' : 'en-US,en;q=0.9',
              },
              signal: AbortSignal.timeout(4800),
            }
          ).catch(() => null);
          if (ddgHtmlResp && ddgHtmlResp.ok) {
            const ddgHtml = await ddgHtmlResp.text();
            const linkMatches = Array.from(
              ddgHtml.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)
            );
            const snipMatches = Array.from(
              ddgHtml.matchAll(/<(?:a|div|span)[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/gi)
            );
            const seenDdg = new Set<string>();
            for (let di = 0; di < linkMatches.length && items.length < 12; di++) {
              let rawHref = decodeHtmlEntitiesMinimal(linkMatches[di][1] || '');
              if (rawHref.startsWith('//')) rawHref = 'https:' + rawHref;
              try {
                const parsedDdg = new URL(rawHref, 'https://html.duckduckgo.com');
                const uddg = parsedDdg.searchParams.get('uddg');
                if (uddg && /^https?:\/\//i.test(uddg)) rawHref = uddg;
              } catch {}
              if (!/^https?:\/\//i.test(rawHref) || /duckduckgo\.com\/y\.js/i.test(rawHref) || seenDdg.has(rawHref)) {
                continue;
              }
              seenDdg.add(rawHref);
              const titleText = decodeHtmlEntitiesMinimal((linkMatches[di][2] || '').replace(/<[^>]+>/g, '')).trim();
              const snipText = decodeHtmlEntitiesMinimal(((snipMatches[di]?.[1]) || '').replace(/<[^>]+>/g, '')).trim();
              items.push({
                link: rawHref,
                title: titleText || rawHref,
                snippet: snipText,
              });
            }
          }
        } catch {}
      }

      if (items.length === 0) {
        try {
          const multi = await runOpenMultiSearch(searchMeta.isSearch && searchMeta.query ? searchMeta.query : q);
          const merged = [
            ...(multi.serper || []),
            ...(multi.duckduckgo || []),
            ...(multi.wikipedia || []),
            ...(multi.github || []),
            ...(multi.hackernews || []),
          ];
          const seen = new Set<string>();
          for (const m of merged) {
            const u = String(m?.url || '').trim();
            if (!u || !/^https?:\/\//i.test(u) || seen.has(u)) continue;
            seen.add(u);
            items.push({
              link: u,
              title: String(m.title || u),
              snippet: String(m.snippet || ''),
            });
            if (items.length >= 12) break;
          }
        } catch {}
      }
      if (items.length === 0) return null;

      if (searchMeta.isSearch && searchMeta.query) {
        const brandMarkup =
          searchMeta.engine === 'Google'
            ? `<span dir="ltr" style="font-size:24px;font-weight:800;letter-spacing:-0.5px;"><span style="color:#4285F4">G</span><span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span></span>`
            : `<strong style="font-size:18px;color:#1e293b;">${escapeHtmlText(searchMeta.engine)}</strong>`;
        const cards = items
          .map((item) => {
            let domainLabel = item.link;
            try {
              const iu = new URL(item.link);
              domainLabel = `${iu.hostname.replace(/^www\./, '')}${iu.pathname && iu.pathname !== '/' ? iu.pathname.slice(0, 42) : ''}`;
            } catch {}
            return `
            <article style="padding:14px 18px;border-radius:14px;background:#fff;border:1px solid #e5e7eb;margin-bottom:12px;">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;">
                <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(domainLabel.split('/')[0])}&sz=32" width="16" height="16" style="border-radius:4px;" />
                <span style="font-size:12px;color:#15803d;word-break:break-all;">${escapeHtmlText(item.link)}</span>
              </div>
              <a href="${escapeHtmlText(item.link)}" style="font-size:18px;font-weight:700;color:#1a0dab;text-decoration:none;display:inline-block;margin-bottom:6px;line-height:1.35;">${escapeHtmlText(item.title || item.link)}</a>
              <div style="font-size:13.5px;color:#4d5156;line-height:1.58;">${escapeHtmlText(item.snippet || '')}</div>
            </article>`;
          })
          .join('');
        return `<!doctype html>
<html lang="${hasArabic ? 'ar' : 'en'}" dir="${hasArabic ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtmlText(searchMeta.query)} - ${escapeHtmlText(searchMeta.engine)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #ffffff; color: #202124; min-height: 100vh; }
    .topbar { position: sticky; top: 0; z-index: 20; background: #ffffff; border-bottom: 1px solid #e5e7eb; padding: 14px 22px; display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
    .topbar form { flex: 1; max-width: 680px; display: flex; gap: 8px; min-width: 240px; }
    .topbar input { flex: 1; height: 42px; padding: 0 18px; border-radius: 999px; border: 1px solid #dfe1e5; font-size: 15px; outline: none; box-shadow: 0 1px 4px rgba(32,33,36,0.08); }
    .topbar input:focus { border-color: #4285f4; box-shadow: 0 2px 8px rgba(66,133,244,0.18); }
    .topbar button { height: 42px; padding: 0 20px; border-radius: 999px; border: 0; background: #1a73e8; color: #fff; font-weight: 700; cursor: pointer; }
    .wrap { max-width: 780px; margin: 20px auto 52px; padding: 0 16px; }
    a:hover { text-decoration: underline !important; }
  </style>
</head>
<body>
  <header class="topbar">
    ${brandMarkup}
    <form action="${escapeHtmlText(parsed.origin + parsed.pathname)}" method="get">
      <input type="text" name="q" value="${escapeHtmlText(searchMeta.query)}" />
      <button type="submit">${hasArabic ? 'بحث' : 'Search'}</button>
    </form>
  </header>
  <main class="wrap">${cards}</main>
</body>
</html>`;
      }

      const cards = items
        .map(
          (item) => `
          <a href="${escapeHtmlText(item.link)}" style="display:block;padding:16px 18px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);text-decoration:none;color:inherit;transition:transform 0.2s ease,border-color 0.2s ease;">
            <div style="font-size:15px;font-weight:700;color:#7dd3fc;margin-bottom:6px;">${escapeHtmlText(item.title || host)}</div>
            <div style="font-size:12px;color:#34d399;margin-bottom:6px;word-break:break-all;">${escapeHtmlText(item.link)}</div>
            <div style="font-size:13px;color:#cbd5e1;line-height:1.55;">${escapeHtmlText(item.snippet || '')}</div>
          </a>`
        )
        .join('');

      return `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtmlText(host)} — Live Web Engine</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: radial-gradient(circle at 15% 10%, rgba(56,189,248,0.16), transparent 50%), #070b18; color: #f8fafc; min-height: 100vh; padding: 28px 24px 48px; }
    .wrap { max-width: 960px; margin: 0 auto; }
    .hdr { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:14px; padding:18px 20px; border-radius:18px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); margin-bottom:20px; }
    .grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap:14px; }
    a:hover { transform: translateY(-2px); border-color: rgba(56,189,248,0.5) !important; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hdr">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" width="32" height="32" style="border-radius:8px;" />
        <div>
          <div style="font-size:18px;font-weight:800;">${escapeHtmlText(host)}</div>
          <div style="font-size:12px;color:#94a3b8;">${escapeHtmlText(targetUrl)}</div>
        </div>
      </div>
      <a href="${escapeHtmlText(targetUrl)}" style="padding:8px 14px;border-radius:10px;background:#0284c7;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">الانتقال للموقع مباشرة</a>
    </div>
    <div class="grid">${cards}</div>
  </div>
</body>
</html>`;
    } catch {
      return null;
    }
  }

  // 2a. Astravex Universal PC Web Engine Proxy (Direct Chromium Fetch -> Universal Scrape -> Serper Recovery)
  const webFormUrlEncoded = express.urlencoded({ extended: true, limit: '2mb' });
  const LANG_ACCEPT_MAP: Record<string, string> = {
    ar: 'ar-SA,ar;q=0.95,en-US;q=0.85,en;q=0.8',
    en: 'en-US,en;q=0.95',
    fr: 'fr-FR,fr;q=0.95,en;q=0.8',
    es: 'es-ES,es;q=0.95,en;q=0.8',
    de: 'de-DE,de;q=0.95,en;q=0.8',
    tr: 'tr-TR,tr;q=0.95,en;q=0.8',
    ru: 'ru-RU,ru;q=0.95,en;q=0.8',
    zh: 'zh-CN,zh;q=0.95,zh-TW;q=0.85,en;q=0.8',
    ja: 'ja-JP,ja;q=0.95,en;q=0.8',
    ko: 'ko-KR,ko;q=0.95,en;q=0.8',
    pt: 'pt-BR,pt;q=0.95,en;q=0.8',
    it: 'it-IT,it;q=0.95,en;q=0.8',
    hi: 'hi-IN,hi;q=0.95,en;q=0.8',
    id: 'id-ID,id;q=0.95,en;q=0.8',
    ur: 'ur-PK,ur;q=0.95,en;q=0.8',
    fa: 'fa-IR,fa;q=0.95,en;q=0.8',
    nl: 'nl-NL,nl;q=0.95,en;q=0.8',
    pl: 'pl-PL,pl;q=0.95,en;q=0.8',
    uk: 'uk-UA,uk;q=0.95,en;q=0.8',
    vi: 'vi-VN,vi;q=0.95,en;q=0.8',
    th: 'th-TH,th;q=0.95,en;q=0.8',
    sv: 'sv-SE,sv;q=0.95,en;q=0.8',
    el: 'el-GR,el;q=0.95,en;q=0.8',
    bn: 'bn-BD,bn;q=0.95,en;q=0.8',
    ms: 'ms-MY,ms;q=0.95,en;q=0.8',
    ro: 'ro-RO,ro;q=0.95,en;q=0.8',
    cs: 'cs-CZ,cs;q=0.95,en;q=0.8',
    hu: 'hu-HU,hu;q=0.95,en;q=0.8',
  };

  function buildAcceptLanguageHeader(rawLangInput: string): { langCode: string; acceptLanguage: string } {
    const clean = String(rawLangInput || 'ar').trim().toLowerCase();
    const base = clean.split('-')[0];
    if (LANG_ACCEPT_MAP[clean]) return { langCode: clean, acceptLanguage: LANG_ACCEPT_MAP[clean] };
    if (LANG_ACCEPT_MAP[base]) return { langCode: base, acceptLanguage: LANG_ACCEPT_MAP[base] };
    if (/^[a-z]{2,3}$/.test(base)) {
      return { langCode: base, acceptLanguage: `${base},${clean};q=0.9,en-US;q=0.8,en;q=0.7` };
    }
    return { langCode: 'en', acceptLanguage: 'en-US,en;q=0.95,*;q=0.6' };
  }

  // Universal Target Inspector: lets the API recognize ANY site/file/media and send structured commands to Astravex PC browser
  app.get('/api/inspect-target', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    try {
      const targetUrl = await validateSafeExternalUrl(rawUrl);
      const headers: Record<string, string> = {
        ...getDesktopClientHintsHeaders(true, false),
        Accept: '*/*',
      };
      const cookieHdr = getCookieHeaderForUrl(targetUrl);
      if (cookieHdr) headers['Cookie'] = cookieHdr;

      let resp = await safeExternalFetch(targetUrl.toString(), {
        method: 'HEAD',
        headers,
        signal: AbortSignal.timeout(4500),
      }).catch(() => null);

      if (!resp || resp.status === 405 || resp.status === 403 || !resp.ok) {
        const getResp = await safeExternalFetch(targetUrl.toString(), {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(5500),
        });
        try { await getResp.body?.cancel(); } catch {}
        resp = getResp;
      }

      const finalUrl = resp.url || targetUrl.toString();
      const finalParsed = await validateSafeExternalUrl(finalUrl);
      const contentType = resp.headers.get('content-type') || 'application/octet-stream';
      const disp = resp.headers.get('content-disposition') || '';
      const contentLength = Number(resp.headers.get('content-length') || 0);
      const isDownloadable = isUniversalDownloadTarget(finalParsed, contentType, disp);
      const filename = extractFilenameFromHeadersOrUrl(disp, finalParsed, 'download.bin');
      const isMedia = /^(?:video|audio)\//i.test(contentType) || /\.(?:mp4|mkv|webm|mp3|wav|flac|m4a|ogg)(?:\?|#|$)/i.test(finalParsed.pathname);
      const command = isDownloadable ? (isMedia ? 'open-media-or-download' : 'download') : 'navigate';

      return res.json({
        ok: true,
        url: finalUrl,
        status: resp.status,
        contentType,
        contentDisposition: disp,
        contentLength,
        filename,
        isDownloadable,
        isMedia,
        command: {
          type: 'astravex-command',
          command: isDownloadable ? 'download' : 'navigate',
          url: finalUrl,
          filename,
          mimeType: contentType,
          sizeBytes: contentLength,
          pcFirst: true,
        },
        suggestedAction: command,
      });
    } catch (err: any) {
      return res.status(400).json({ ok: false, error: err?.message || 'Unable to inspect URL' });
    }
  });

  // Lightweight header-only check: lets Astravex load websites directly on the user's own internet & device
  // whenever the target site permits direct iframe embedding (zero HTML download / zero API bandwidth).
  const directEmbedCache = new Map<string, { canDirectEmbed: boolean; finalUrl: string; ts: number }>();
  const inFlightDirectChecks = new Map<string, Promise<{ canDirectEmbed: boolean; finalUrl: string }>>();
  app.get('/api/direct-embed-check', async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ canDirectEmbed: false, error: 'Missing url' });
    try {
      const targetUrl = await validateSafeExternalUrl(rawUrl);
      const cacheKey = `${targetUrl.origin}${targetUrl.pathname}`;
      const cached = directEmbedCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < 15 * 60_000) {
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.json({ ok: true, canDirectEmbed: cached.canDirectEmbed, finalUrl: cached.finalUrl });
      }

      const existingFlight = inFlightDirectChecks.get(cacheKey);
      if (existingFlight) {
        const result = await existingFlight;
        return res.json({ ok: true, canDirectEmbed: result.canDirectEmbed, finalUrl: result.finalUrl });
      }

      const customUaParam = sanitizeCustomUserAgent(req.query.customUa);
      const acceptLangParam =
        typeof req.query.acceptLang === 'string'
          ? req.query.acceptLang.replace(/[\r\n\x00-\x1f]/g, '').trim().slice(0, 120)
          : undefined;
      const hdrs = {
        ...getDesktopClientHintsHeaders(true, false, customUaParam, acceptLangParam),
        Accept: 'text/html,*/*;q=0.8',
      };

      const checkPromise = (async () => {
        let resp = await safeExternalFetch(targetUrl.toString(), {
          method: 'HEAD',
          headers: hdrs,
          signal: AbortSignal.timeout(1050),
        }).catch(() => null);

        if (!resp || resp.status === 405 || resp.status === 501) {
          const getResp = await safeExternalFetch(targetUrl.toString(), {
            method: 'GET',
            headers: hdrs,
            signal: AbortSignal.timeout(1050),
          }).catch(() => null);
          if (getResp) {
            try { await getResp.body?.cancel(); } catch {}
            resp = getResp;
          }
        }

        if (!resp) {
          return { canDirectEmbed: false, finalUrl: targetUrl.toString() };
        }

        const xfo = String(resp.headers.get('x-frame-options') || '').toLowerCase();
        const csp = String(resp.headers.get('content-security-policy') || '').toLowerCase();
        const blocksXfo = /deny|sameorigin/.test(xfo);
        const faMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
        const faDirective = faMatch ? faMatch[1].trim() : '';
        const allowsAllAncestors = /(?:^|\s)\*(?:\s|$)/.test(faDirective);
        const blocksCsp = Boolean(faDirective && !allowsAllAncestors);
        const finalUrl = resp.url || targetUrl.toString();
        const ct = String(resp.headers.get('content-type') || '').toLowerCase();
        const isHtmlOrEmpty = !ct || ct.includes('text/html') || ct.includes('application/xhtml');
        const canDirectEmbed = resp.ok && isHtmlOrEmpty && !blocksXfo && !blocksCsp;

        if (directEmbedCache.size >= 500) {
          const firstKey = directEmbedCache.keys().next().value;
          if (firstKey) directEmbedCache.delete(firstKey);
        }
        directEmbedCache.set(cacheKey, { canDirectEmbed, finalUrl, ts: Date.now() });
        return { canDirectEmbed, finalUrl };
      })();

      inFlightDirectChecks.set(cacheKey, checkPromise);
      try {
        const result = await checkPromise;
        res.setHeader('Cache-Control', 'public, max-age=300');
        return res.json({ ok: true, canDirectEmbed: result.canDirectEmbed, finalUrl: result.finalUrl });
      } finally {
        inFlightDirectChecks.delete(cacheKey);
      }
    } catch {
      return res.json({ ok: false, canDirectEmbed: false, finalUrl: rawUrl });
    }
  });

  app.get('/api/cloud-service-optimize', (req: Request, res: Response) => {
    const rawService = String(req.query.service || 'custom-webgl').trim().toLowerCase();
    const rawRes = String(req.query.res || '').trim().toLowerCase();
    const rawFps = Number(req.query.fps || 0);
    const resMap: Record<string, { width: number; height: number; dprScale: number }> = {
      '720p': { width: 1280, height: 720, dprScale: 0.72 },
      '900p': { width: 1600, height: 900, dprScale: 0.86 },
      '1080p': { width: 1920, height: 1080, dprScale: 1.0 },
      '1440p': { width: 2560, height: 1440, dprScale: 1.25 },
      '4k': { width: 3840, height: 2160, dprScale: 1.5 },
      native: { width: 1920, height: 1080, dprScale: 1.0 },
    };
    const presets: Record<string, {
      id: string;
      name: string;
      engine1Family: 'chromium' | 'webcore' | 'gecko';
      defaultResolution: string;
      defaultFps: 30 | 60 | 120;
      keepEverythingBehind: boolean;
      engine2Mode: string;
      h264HardwareDecode: boolean;
      gpuCompositor: boolean;
      stripSelectors: string[];
    }> = {
      geofs: {
        id: 'geofs',
        name: 'GeoFS Flight Sim',
        engine1Family: 'chromium',
        defaultResolution: '720p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['.geofs-ad-banner', '[class*="adsbygoogle" i]', 'footer', 'aside'],
      },
      roadarium: {
        id: 'roadarium',
        name: 'Roadarium / Slow Roads',
        engine1Family: 'chromium',
        defaultResolution: '720p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'footer', 'aside', '[class*="promo" i]'],
      },
      'horizon-flight': {
        id: 'horizon-flight',
        name: 'Horizon Flight Sim',
        engine1Family: 'chromium',
        defaultResolution: '720p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'footer', 'aside', '[class*="ad" i]'],
      },
      'xbox-cloud': {
        id: 'xbox-cloud',
        name: 'Xbox Cloud Gaming',
        engine1Family: 'chromium',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webrtc-video',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'nav', 'footer', '[class*="Marketing" i]', '[class*="upsell" i]'],
      },
      gfn: {
        id: 'gfn',
        name: 'GeForce NOW',
        engine1Family: 'chromium',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webrtc-video',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'nav', 'footer', '[class*="promo" i]'],
      },
      luna: {
        id: 'luna',
        name: 'Amazon Luna',
        engine1Family: 'chromium',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webrtc-video',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['#navbar', 'header', 'nav', 'footer'],
      },
      boosteroid: {
        id: 'boosteroid',
        name: 'Boosteroid',
        engine1Family: 'chromium',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webrtc-video',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'nav', 'footer'],
      },
      nowgg: {
        id: 'nowgg',
        name: 'Now.gg',
        engine1Family: 'chromium',
        defaultResolution: '900p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'hybrid-iframe',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'aside', 'footer', '[class*="ad" i]'],
      },
      'yandex-games': {
        id: 'yandex-games',
        name: 'Yandex Games',
        engine1Family: 'webcore',
        defaultResolution: '900p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'aside', 'footer', '[class*="similar" i]'],
      },
      poki: {
        id: 'poki',
        name: 'Poki Games',
        engine1Family: 'webcore',
        defaultResolution: '720p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'aside', 'footer', '[class*="grid" i]'],
      },
      'itch-html5': {
        id: 'itch-html5',
        name: 'itch.io HTML5',
        engine1Family: 'webcore',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'webgl-canvas',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['.header', '.footer', '.game_comments_widget'],
      },
      'custom-webgl': {
        id: 'custom-webgl',
        name: 'Custom Web / Cloud Game',
        engine1Family: 'chromium',
        defaultResolution: '1080p',
        defaultFps: 60,
        keepEverythingBehind: true,
        engine2Mode: 'hybrid-iframe',
        h264HardwareDecode: true,
        gpuCompositor: true,
        stripSelectors: ['header', 'nav', 'aside', 'footer'],
      },
    };
    const picked = presets[rawService] || presets['custom-webgl'];
    const resolution = Object.prototype.hasOwnProperty.call(resMap, rawRes) ? rawRes : picked.defaultResolution;
    const targetFps: 30 | 60 | 120 = rawFps === 120 ? 120 : rawFps === 30 ? 30 : picked.defaultFps;
    const dims = resMap[resolution] || resMap['1080p'];
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      fetchedAt: Date.now(),
      serviceId: picked.id,
      serviceName: picked.name,
      engine1: {
        role: 'site-builder-and-cleaner',
        engineFamily: picked.engine1Family,
        h264HardwareDecode: picked.h264HardwareDecode,
        gpuCompositor: picked.gpuCompositor,
        selfLinkAutoBuild: true,
        stripSelectors: picked.stripSelectors,
      },
      engine2: {
        role: 'isolated-game-runtime',
        mode: picked.engine2Mode,
        keepEverythingBehind: picked.keepEverythingBehind,
        resolution,
        dimensions: dims,
        targetFps,
      },
    });
  });

  const handleWebRenderProxy = async (req: Request, res: Response) => {
    const rawUrl = String(req.query.url || '').trim();
    const desktopMode = req.query.desktopMode !== '0';
    const customUa = sanitizeWebCoreUa(req.query.customUa);
    const engineModeParam = String(req.query.engineMode || req.query.engine || '').trim();
    const incomingBrowserUa = sanitizeWebCoreUa(req.headers['user-agent']);
    const selfBuildEnabled = req.query.selfBuild !== '0';
    const customAcceptLang =
      typeof req.query.acceptLang === 'string'
        ? req.query.acceptLang.replace(/[\r\n\x00-\x1f]/g, '').trim().slice(0, 120)
        : '';
    const webCoreProfile = resolveWebCoreProfile({
      mode: engineModeParam || (customUa ? (/Gecko\/\d+|Firefox\/\d+/i.test(customUa) ? 'gecko' : 'custom') : 'gecko'),
      userAgent: customUa || '',
      platform: typeof req.query.platform === 'string' ? req.query.platform : undefined,
      vendor: typeof req.query.vendor === 'string' ? req.query.vendor : undefined,
      acceptLanguage: customAcceptLang || undefined,
      selfBuild: selfBuildEnabled,
    });
    const autoNativeMode = webCoreProfile.mode === 'auto_native' && !webCoreProfile.userAgent;
    const activeWebCoreUa = webCoreProfile.userAgent;
    const activeEngineFamily: 'gecko' | 'webcore' | 'chromium' =
      webCoreProfile.mode === 'gecko' ? 'gecko' : webCoreProfile.mode === 'chromium' ? 'chromium' : 'webcore';
    const gpuCompositor = req.query.gpu !== '0' && req.query.webrender !== '0';
    const kineticScroll = req.query.kineticScroll !== '0' && req.query.apz !== '0';
    const frameIsolation = req.query.frameIsolation !== '0' && req.query.fission !== '0';
    const jsSandbox = req.query.jsSandbox !== '0' && req.query.jit !== '0';
    const htmlCodeParser = req.query.codeParser !== '0';
    const trackingProtection = req.query.trackerShield !== '0' && req.query.tracking !== '0';
    const h264Hardware = req.query.h264 !== '0';
    const rawScreen = String(req.query.screenProfile || 'native');
    const screenProfile = ['720p', '900p', 'native', '1080p', '1440p', '4k'].includes(rawScreen) ? rawScreen : '1080p';
    const forceRepair = req.query.repair === '1';
    const isIncrementalRefresh = req.query.incremental === '1';
    const bypassCache = (req.query.refresh === '1' && !isIncrementalRefresh) || forceRepair || req.method === 'POST';
    const devToolsInitial = req.query.devtools === '1';
    const activePcProfile = resolveActivePcProfile(req.query.pcId);
    const shieldBlockAds = req.query.shield !== '0';
    const shieldBlockPopups = req.query.popups !== '0' && shieldBlockAds;
    const shieldCosmetic = req.query.cosmetic !== '0' && shieldBlockAds;
    const blockScriptsPerSite = req.query.blockScripts === '1';
    const vpnEnabled = req.query.vpn !== '0';
    const vpnRegion = normalizeVpnRegion(req.query.vpnRegion);
    const vpnTier = normalizeVpnTier(req.query.vpnTier);
    const builtLang = buildAcceptLanguageHeader(String(req.query.lang || 'ar'));
    const langCode = builtLang.langCode;
    const acceptLanguage = customAcceptLang || webCoreProfile.acceptLanguage || builtLang.acceptLanguage;
    const rawFontScale = Number(req.query.fontScale || 100);
    const fontScale = Number.isFinite(rawFontScale) ? Math.min(175, Math.max(75, Math.round(rawFontScale))) : 100;
    const rawDisplayScale = Number(req.query.displayScale || 100);
    const displayScale = Number.isFinite(rawDisplayScale) ? Math.min(225, Math.max(60, Math.round(rawDisplayScale))) : 100;
    const bigScreen = req.query.bigScreen === '1';
    const smartPerf = req.query.smartPerf === '1';
    const gameModeOn = req.query.gameMode === '1';
    const gameService = String(req.query.gameService || 'custom-webgl').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'custom-webgl';
    const rawGameRes = String(req.query.gameRes || screenProfile || '1080p').toLowerCase();
    const gameRes = ['720p', '900p', '1080p', '1440p', '4k', 'native'].includes(rawGameRes) ? rawGameRes : '1080p';
    const rawGameFps = Number(req.query.gameFps || 60);
    const gameFps = rawGameFps === 120 ? 120 : rawGameFps === 30 ? 30 : 60;
    const gameBehind = req.query.gameBehind !== '0';
    const reqTheme: 'dark' | 'light' = req.query.theme === 'light' ? 'light' : 'dark';
    if (!rawUrl) {
      return res.status(400).send('Missing url parameter');
    }
    try {
      let targetUrl = await validateSafeExternalUrl(rawUrl);
      const unwrappedHref = AstravexUrlResolver.unwrap(targetUrl.toString());
      if (unwrappedHref && unwrappedHref !== targetUrl.toString()) {
        targetUrl = await validateSafeExternalUrl(unwrappedHref);
      }
      const pcSig = activePcProfile ? activePcProfile.pcId : 'pc-default';
      const uaSig = autoNativeMode ? `native:${incomingBrowserUa || 'default'}` : activeWebCoreUa;
      const webCoreSig = `${webCoreProfile.mode}|${uaSig}|${webCoreProfile.platform}|${webCoreProfile.vendor}|sb${selfBuildEnabled ? 1 : 0}|${screenProfile}|${gpuCompositor ? 1 : 0}${kineticScroll ? 1 : 0}${frameIsolation ? 1 : 0}${jsSandbox ? 1 : 0}${htmlCodeParser ? 1 : 0}${trackingProtection ? 1 : 0}${h264Hardware ? 1 : 0}|${acceptLanguage}|${pcSig}`;
      const cacheKey = `webcore1::th${reqTheme}::sp${smartPerf ? '1' : '0'}::gm${gameModeOn ? `1-${gameService}-${gameRes}-${gameFps}-${gameBehind ? 1 : 0}` : '0'}::${desktopMode ? 'dm1' : 'dm0'}::${shieldBlockAds ? 's1' : 's0'}${shieldBlockPopups ? 'p1' : 'p0'}${shieldCosmetic ? 'c1' : 'c0'}${req.query.shieldLevel === 'high' ? 'h' : 'm'}::${blockScriptsPerSite ? 'bs1' : 'bs0'}::fs${fontScale}::ds${displayScale}::bs${bigScreen ? '1' : '0'}::lg${langCode}::${vpnEnabled ? `v1-${vpnRegion}-${vpnTier}` : 'v0'}::${webCoreSig}::${targetUrl.toString()}`;

      const isPrefetchRequest = req.query.prefetch === '1';

      if (!bypassCache && !isIncrementalRefresh) {
        const cached = webRenderCache.get(cacheKey);
        if (cached && Date.now() - cached.ts < WEB_RENDER_CACHE_TTL_MS) {
          if (isPrefetchRequest) {
            res.setHeader('X-Astravex-Rocket', 'prefetch-hit; http3-ready=1');
            return res.status(200).json({ ok: true, prefetched: true, cached: true, url: cached.finalUrl });
          }
          const cachedEtag = `W/"ax-${crypto.createHash('sha1').update(cached.html).digest('hex').slice(0, 16)}"`;
          res.removeHeader('X-Frame-Options');
          res.removeHeader('Content-Security-Policy');
          res.removeHeader('Content-Security-Policy-Report-Only');
          res.removeHeader('Cross-Origin-Opener-Policy');
          res.removeHeader('Cross-Origin-Embedder-Policy');
          res.removeHeader('Cross-Origin-Resource-Policy');
          res.removeHeader('Permissions-Policy');
          res.setHeader('Content-Type', cached.contentType);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('ETag', cachedEtag);
          try {
            const cachedOrigin = new URL(cached.finalUrl || targetUrl.toString()).origin;
            const isHttpsReq = req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');
            const axCookieAttrs = isHttpsReq ? 'Path=/; Max-Age=1800; SameSite=None; Secure' : 'Path=/; Max-Age=1800; SameSite=Lax';
            res.append('Set-Cookie', `ax_px_ref=${encodeURIComponent(cachedOrigin)}; ${axCookieAttrs}`);
          } catch {}
          if (activePcProfile) {
            res.setHeader('X-Astravex-PC', `${activePcProfile.tier}; cores=${activePcProfile.cpuCores}; ram=${activePcProfile.memoryGb}GB; gpu=${activePcProfile.hasWebGL2 ? 'webgl2' : activePcProfile.hasWebGL ? 'webgl' : 'cpu'}`);
          }
          if (vpnEnabled) {
            res.setHeader('X-Astravex-VPN', `active; tier=${vpnTier}; region=${vpnRegion}`);
          }
          if (req.headers['if-none-match'] === cachedEtag) {
            return res.status(304).end();
          }
          const cAcceptEnc = String(req.headers['accept-encoding'] || '');
          if (/\bbr\b/i.test(cAcceptEnc) && cached.html.length > 2048) {
            const brBuf = await new Promise<Buffer | null>((resolve) => {
              zlib.brotliCompress(
                Buffer.from(cached.html, 'utf8'),
                { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
                (err, out) => resolve(err ? null : out)
              );
            });
            if (brBuf) {
              res.setHeader('Content-Encoding', 'br');
              res.setHeader('Vary', 'Accept-Encoding');
              res.setHeader('X-Astravex-Rocket', 'br; cache=hit; http3-ready=1');
              return res.status(cached.status).send(brBuf);
            }
          } else if (/\bgzip\b/i.test(cAcceptEnc) && cached.html.length > 2048) {
            const gzBuf = await new Promise<Buffer | null>((resolve) => {
              zlib.gzip(Buffer.from(cached.html, 'utf8'), { level: 4 }, (err, out) => resolve(err ? null : out));
            });
            if (gzBuf) {
              res.setHeader('Content-Encoding', 'gzip');
              res.setHeader('Vary', 'Accept-Encoding');
              res.setHeader('X-Astravex-Rocket', 'gzip; cache=hit; http3-ready=1');
              return res.status(cached.status).send(gzBuf);
            }
          }
          res.setHeader('X-Astravex-Rocket', 'plain; cache=hit; http3-ready=1');
          return res.status(cached.status).send(cached.html);
        }
      }

      let finalUrl = targetUrl.toString();
      let status = 200;
      let contentType = 'text/html; charset=utf-8';
      let html = '';
      let scrapedFromExternalSpa = false;

      const isAuthOrOAuthUrl = /(?:accounts\.google\.com|oauth|authorize|auth\/|login\.|signin|sso\.)/i.test(targetUrl.toString());
      const fetchHeaders: Record<string, string> = {
        ...getWebCoreRequestHeaders(desktopMode, activeWebCoreUa || undefined, acceptLanguage, incomingBrowserUa, activeEngineFamily),
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': acceptLanguage,
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
      };
      if (isAuthOrOAuthUrl || !vpnEnabled || vpnTier !== 'pro') {
        fetchHeaders['Referer'] = `${targetUrl.origin}/`;
      }
      if ((vpnEnabled || trackingProtection) && !isAuthOrOAuthUrl) {
        fetchHeaders['DNT'] = '1';
        fetchHeaders['Sec-GPC'] = '1';
      }
      let cookieHdr = getCookieHeaderForUrl(targetUrl);
      if (/(?:^|\.)(?:google\.[a-z.]+|youtube\.com)$/i.test(targetUrl.hostname)) {
        const consentDefaults = 'CONSENT=YES+cb.20210328-17-p0.en+FX+667; SOCS=CAESHAgBEhJnd3NfMjAyNDA4MTQtMF9SQzIaAmFyIAEaBgiA2_e2Bg';
        cookieHdr = cookieHdr ? `${consentDefaults}; ${cookieHdr}` : consentDefaults;
      }
      if (cookieHdr) fetchHeaders['Cookie'] = cookieHdr;

      let postBody: string | undefined;
      if (req.method === 'POST' && req.body && typeof req.body === 'object') {
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries(req.body)) {
          if (Array.isArray(v)) v.forEach((item) => params.append(k, String(item)));
          else if (v !== undefined && v !== null) params.append(k, String(v));
        }
        postBody = params.toString();
        fetchHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
        fetchHeaders['Origin'] = targetUrl.origin;
        if (!vpnEnabled || vpnTier !== 'pro') {
          fetchHeaders['Referer'] = targetUrl.toString();
        }
      }

      let directErr: any = null;
      let cfMitigatedHeader = '';
      if (!forceRepair || req.method === 'POST') {
        try {
          let upstream = await safeExternalFetch(targetUrl.toString(), {
            method: req.method === 'POST' ? 'POST' : 'GET',
            headers: fetchHeaders,
            body: postBody,
          });
          // Retry with alternate standard UA if strict WAF rejects first request
          if (
            req.method !== 'POST' &&
            !customUa &&
            (upstream.status === 403 || upstream.status === 406 || upstream.status === 429)
          ) {
            try {
              const altHeaders = {
                ...fetchHeaders,
                'User-Agent': desktopMode ? WEBCORE_STANDARD_FETCH_UA : WEBCORE_MOBILE_FETCH_UA,
              };
              const retryUp = await safeExternalFetch(targetUrl.toString(), {
                method: 'GET',
                headers: altHeaders,
              });
              if (retryUp.ok || retryUp.status < upstream.status) {
                try { await upstream.body?.cancel(); } catch {}
                upstream = retryUp;
              } else {
                try { await retryUp.body?.cancel(); } catch {}
              }
            } catch {}
          }
          finalUrl = upstream.url || targetUrl.toString();
          const finalParsed = await validateSafeExternalUrl(finalUrl);
          storeCookiesFromResponse(targetUrl, upstream);
          if (finalParsed.hostname !== targetUrl.hostname) {
            storeCookiesFromResponse(finalParsed, upstream);
          }
          status = upstream.status;
          cfMitigatedHeader = upstream.headers.get('cf-mitigated') || '';
          contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';
          const disp = upstream.headers.get('content-disposition') || '';

          const ctLower = contentType.toLowerCase();
          if (!ctLower.includes('text/html') && !ctLower.includes('application/xhtml+xml')) {
            const isAttachmentDisp = /attachment/i.test(disp);
            if (!isAttachmentDisp && (ctLower.startsWith('video/') || ctLower.startsWith('audio/'))) {
              try { await upstream.body?.cancel(); } catch {}
              const safeMediaSrc = `/api/web-proxy?url=${encodeURIComponent(finalUrl)}`;
              const isAudio = ctLower.startsWith('audio/');
              const mediaFile = extractFilenameFromHeadersOrUrl(disp, finalParsed, isAudio ? 'audio.mp3' : 'video.mp4');
              res.removeHeader('X-Frame-Options');
              res.removeHeader('Content-Security-Policy');
              res.removeHeader('Cross-Origin-Resource-Policy');
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              const playerTag = isAudio
                ? `<audio id="axMedia" src="${safeMediaSrc}" controls autoplay preload="auto" crossorigin="anonymous" style="width:min(680px,92vw);"></audio>`
                : `<video id="axMedia" src="${safeMediaSrc}" controls autoplay playsinline preload="auto" crossorigin="anonymous" style="max-width:96vw;max-height:80vh;background:#000;border-radius:12px;outline:none;box-shadow:0 18px 50px rgba(0,0,0,0.55);"></video>`;
              const safeDirectJson = JSON.stringify(finalUrl);
              const safeProxyJson = JSON.stringify(safeMediaSrc);
              const safeFileJson = JSON.stringify(mediaFile);
              const safeMimeJson = JSON.stringify(contentType);
              return res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtmlText(mediaFile)} — Astravex Media</title></head><body style="margin:0;background:radial-gradient(circle at top,#131b36,#060916 68%);color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:12px;padding:14px;box-sizing:border-box;">${playerTag}<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;max-width:96vw;"><span id="axMediaStatus" style="font-size:11px;color:#38bdf8;background:rgba(14,165,233,0.12);border:1px solid rgba(56,189,248,0.28);padding:5px 10px;border-radius:999px;">بث هجين: إنترنت + ذاكرة القرص المحلية</span><span style="font-size:12px;color:#cbd5e1;max-width:44vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtmlText(mediaFile)}</span><button id="axDirectBtn" type="button" style="padding:6px 12px;border-radius:9px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#f1f5f9;font:600 12px system-ui;cursor:pointer;">تشغيل مباشر</button><button type="button" onclick="window.parent.postMessage({type:'astravex-command',command:'download',url:${safeDirectJson},filename:${safeFileJson},mimeType:${safeMimeJson},pcFirst:true,autoAccept:true},'*')" style="padding:6px 13px;border-radius:9px;border:0;background:#0284c7;color:#fff;font:600 12px system-ui;cursor:pointer;">حفظ على الجهاز (PC)</button></div><script>(function(){var m=document.getElementById('axMedia');var st=document.getElementById('axMediaStatus');var db=document.getElementById('axDirectBtn');var DIRECT=${safeDirectJson};var PROXY=${safeProxyJson};var CACHE='astravex-media-cache-v1';var devMem=Number(navigator.deviceMemory||4);var MAX_BYTES=(devMem>=8?40:24)*1024*1024;var objUrl=null;var retriedDirect=false;var abortCtrl=null;var conn=navigator.connection||navigator.mozConnection||navigator.webkitConnection;var saveData=Boolean(conn&&conn.saveData);var downlink=conn&&typeof conn.downlink==='number'?conn.downlink:10;function setSt(txt,col){if(!st)return;st.textContent=txt;if(col)st.style.color=col;}function safeSeek(t){try{if(t>0&&m&&m.readyState>=1)m.currentTime=t;}catch(e){}}if(m){if(saveData||downlink<1.2||devMem<=2){m.preload='metadata';setSt('بث مباشر خفيف (إنترنت)','#fbbf24');}else{m.preload='auto';}}if(db&&m){var usingDirect=false;db.onclick=function(){usingDirect=!usingDirect;var t=0;try{t=m.currentTime||0;}catch(e){}m.src=usingDirect?DIRECT:PROXY;m.addEventListener('loadedmetadata',function onLm(){m.removeEventListener('loadedmetadata',onLm);safeSeek(t);});m.play().catch(function(){});db.textContent=usingDirect?'العودة للبث الهجين':'تشغيل مباشر';setSt(usingDirect?'تشغيل مباشر من الإنترنت':'بث هجين: إنترنت + ذاكرة القرص المحلية',usingDirect?'#a78bfa':'#38bdf8');};}if('caches' in window&&m&&!saveData&&devMem>2&&downlink>=2){var key=new Request(PROXY);caches.open(CACHE).then(function(cache){return cache.match(key).then(function(hit){if(hit){return hit.blob().then(function(blob){if(blob&&blob.size>0&&blob.size<=MAX_BYTES){objUrl=URL.createObjectURL(blob);var cur=0;try{cur=m.currentTime||0;}catch(e){}var wasPaused=m.paused;m.src=objUrl;m.addEventListener('loadedmetadata',function onLm2(){m.removeEventListener('loadedmetadata',onLm2);safeSeek(cur);});if(!wasPaused)m.play().catch(function(){});setSt('تم التشغيل الفوري من القرص المحلي (HDD/SSD) · '+Math.round(blob.size/1024/1024*10)/10+' MB','#4ade80');}});}setTimeout(function(){if(typeof AbortController==='function')abortCtrl=new AbortController();fetch(PROXY,abortCtrl?{signal:abortCtrl.signal}:undefined).then(function(r){if(!r.ok)return null;var cl=Number(r.headers.get('content-length')||'0');if(!cl||cl>MAX_BYTES||!r.body||!r.body.getReader)return null;var reader=r.body.getReader();var chunks=[];var total=0;var mime=r.headers.get('content-type')||'video/mp4';function pump(){return reader.read().then(function(res){if(res.done){if(total>0&&total<=MAX_BYTES){var b=new Blob(chunks,{type:mime});chunks=[];return cache.put(key,new Response(b,{headers:{'Content-Type':mime}})).then(function(){setSt('بث مباشر + محفوظ على القرص المحلي (HDD/SSD) · '+Math.round(total/1024/1024*10)/10+' MB','#4ade80');});}chunks=[];return null;}var v=res.value;if(v&&v.byteLength){total+=v.byteLength;if(total>MAX_BYTES){chunks=[];try{reader.cancel();}catch(e){}return null;}chunks.push(v);}return pump();});}return pump();}).catch(function(){});},3500);});}).catch(function(){});window.addEventListener('beforeunload',function(){if(abortCtrl){try{abortCtrl.abort();}catch(e){}}if(objUrl){try{URL.revokeObjectURL(objUrl);}catch(e){}}});}m&&m.addEventListener('error',function(){if(!retriedDirect&&m.getAttribute('src')===PROXY){retriedDirect=true;setSt('تعذّر البث عبر الوكيل — جاري التحويل للتشغيل المباشر...','#fbbf24');m.src=DIRECT;m.play().catch(function(){});}});try{window.parent.postMessage({type:'vortex-dom-ready',url:DIRECT,title:${safeFileJson}},'*');}catch(e){}})();</script></body></html>`);
            }
            if (ctLower.startsWith('image/')) {
              try { await upstream.body?.cancel(); } catch {}
              const safeImgSrc = `/api/web-proxy?url=${encodeURIComponent(finalUrl)}`;
              const imgFile = extractFilenameFromHeadersOrUrl(disp, finalParsed, 'image.png');
              res.removeHeader('X-Frame-Options');
              res.removeHeader('Content-Security-Policy');
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              return res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtmlText(imgFile)} — Astravex</title></head><body style="margin:0;background:#090d1a;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:12px;"><img src="${safeImgSrc}" crossorigin="anonymous" style="max-width:96vw;max-height:86vh;object-fit:contain;" /><button onclick="window.parent.postMessage({type:'astravex-command',command:'download',url:${JSON.stringify(finalUrl)},filename:${JSON.stringify(imgFile)},pcFirst:true},'*')" style="padding:8px 16px;border-radius:10px;border:0;background:#0284c7;color:#fff;font:600 12px system-ui;cursor:pointer;">حفظ الصورة على الجهاز (PC)</button></body></html>`);
            }
            const looksLikeAttachment = isUniversalDownloadTarget(finalParsed, contentType, disp);
            const otherContentLen = Number(upstream.headers.get('content-length') || 0);
            if (looksLikeAttachment || otherContentLen > 15_000_000) {
              try { await upstream.body?.cancel(); } catch {}
              const inferredFile = extractFilenameFromHeadersOrUrl(disp, finalParsed, 'download.bin');
              res.removeHeader('X-Frame-Options');
              res.removeHeader('Content-Security-Policy');
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              return res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlText(inferredFile)} — Astravex</title></head><body style="margin:0;background:#0f172a;color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;"><div style="text-align:center;padding:24px;border-radius:16px;background:#1e293b;border:1px solid rgba(255,255,255,0.12);max-width:440px;"><h3 style="margin:0 0 8px;color:#38bdf8;">أمر تحميل فوري لجهازك · Astravex</h3><p style="font-size:13px;color:#cbd5e1;margin:0 0 14px;word-break:break-all;">${escapeHtmlText(inferredFile)}</p><button id="dlBtn" style="padding:10px 18px;border-radius:10px;border:0;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">تنزيل الآن في Astravex</button></div><script>var u=${JSON.stringify(finalUrl)},f=${JSON.stringify(inferredFile)},m=${JSON.stringify(contentType)};function fire(){try{window.parent.postMessage({type:'astravex-command',command:'download',url:u,filename:f,mimeType:m,pcFirst:true,autoAccept:true},'*');}catch(e){}}fire();document.getElementById('dlBtn').onclick=fire;setTimeout(function(){try{if(history.length>1)history.back();}catch(e){}},700);</script></body></html>`);
            }

            const upEncOther = upstream.headers.get('content-encoding');
            const rawOtherBuf = maybeDecompressResponseBuffer(Buffer.from(await upstream.arrayBuffer()), upEncOther);
            const looksTextual = /^(?:text\/|application\/(?:json|ld\+json|xml|rss\+xml|atom\+xml|javascript|x-javascript|typescript|sql|x-sh|x-httpd-php))/i.test(contentType) ||
              /\.(?:json|xml|rss|txt|md|csv|log|yml|yaml|toml|ini|conf|cpp|cc|c|h|hpp|py|rs|go|java|ts|tsx|js|jsx|css|sql|sh|bat|ps1)(?:\?|#|$)/i.test(finalParsed.pathname);
            if (looksTextual) {
              const decodedDoc = detectAndDecodeBuffer(rawOtherBuf, contentType);
              let formattedBody = decodedDoc.text;
              if (/json/i.test(contentType) || /\.json(?:\?|#|$)/i.test(finalParsed.pathname)) {
                try {
                  formattedBody = JSON.stringify(JSON.parse(decodedDoc.text), null, 2);
                } catch {}
              }
              const docFile = extractFilenameFromHeadersOrUrl(disp, finalParsed, 'document.txt');
              res.removeHeader('X-Frame-Options');
              res.removeHeader('Content-Security-Policy');
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              return res.status(status).send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${escapeHtmlText(docFile)} — Astravex Reader</title><style>body{margin:0;background:#0b1120;color:#e2e8f0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}header{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:#111827;border-bottom:1px solid rgba(255,255,255,0.12);font-family:system-ui,sans-serif;}pre{margin:0;padding:18px;font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-word;}</style></head><body><header><div><strong style="color:#38bdf8;">${escapeHtmlText(docFile)}</strong> <span style="font-size:12px;color:#94a3b8;">(${escapeHtmlText(contentType)} · ${escapeHtmlText(decodedDoc.charset.toUpperCase())})</span></div><button onclick="window.parent.postMessage({type:'astravex-command',command:'download',url:${JSON.stringify(finalUrl)},filename:${JSON.stringify(docFile)},mimeType:${JSON.stringify(contentType)},pcFirst:true,autoAccept:true},'*')" style="padding:8px 14px;border-radius:8px;border:0;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">حفظ على الجهاز (PC)</button></header><pre>${escapeHtmlText(formattedBody.slice(0, 1_500_000))}</pre><script>try{window.parent.postMessage({type:'vortex-dom-ready',url:${JSON.stringify(finalUrl)},title:${JSON.stringify(docFile)}},'*');}catch(e){}</script></body></html>`);
            }

            // Unknown non-HTML binary fallback -> automatically instruct PC browser to download it
            const unknownFile = extractFilenameFromHeadersOrUrl(disp, finalParsed, 'download.bin');
            res.removeHeader('X-Frame-Options');
            res.removeHeader('Content-Security-Policy');
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            return res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlText(unknownFile)} — Astravex</title></head><body style="margin:0;background:#0f172a;color:#e2e8f0;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;"><div style="text-align:center;padding:24px;border-radius:16px;background:#1e293b;border:1px solid rgba(255,255,255,0.12);max-width:440px;"><h3 style="margin:0 0 8px;color:#38bdf8;">ملف جاهز للتحميل على جهازك · Astravex</h3><p style="font-size:13px;color:#cbd5e1;margin:0 0 14px;word-break:break-all;">${escapeHtmlText(unknownFile)}</p><button id="dlBtn" style="padding:10px 18px;border-radius:10px;border:0;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;">تنزيل الآن في Astravex</button></div><script>var u=${JSON.stringify(finalUrl)},f=${JSON.stringify(unknownFile)},m=${JSON.stringify(contentType)};function fire(){try{window.parent.postMessage({type:'astravex-command',command:'download',url:u,filename:f,mimeType:m,pcFirst:true,autoAccept:true},'*');}catch(e){}}fire();document.getElementById('dlBtn').onclick=fire;</script></body></html>`);
          }
          const upEncHtml = upstream.headers.get('content-encoding');
          const htmlRawBuf = maybeDecompressResponseBuffer(Buffer.from(await upstream.arrayBuffer()), upEncHtml);
          const decodedHtml = detectAndDecodeBuffer(htmlRawBuf, contentType);
          html = decodedHtml.text
            .replace(/<meta[^>]+http-equiv\s*=\s*["']content-type["'][^>]*>/gi, '')
            .replace(/<meta[^>]+charset\s*=\s*["']?[a-zA-Z0-9._-]+["']?[^>]*>/gi, '<meta charset="utf-8">');
          contentType = 'text/html; charset=utf-8';

          // If Google Search returned a JS challenge / consent wall, try Google's lightweight HTML endpoint (gbv=1) once directly
          if (
            req.method !== 'POST' &&
            /(?:^|\.)google\.[a-z.]+$/i.test(targetUrl.hostname) &&
            /^\/search\b/i.test(targetUrl.pathname) &&
            targetUrl.searchParams.get('q') &&
            targetUrl.searchParams.get('gbv') !== '1' &&
            needsIndependentScrapeFallback(status, html, cfMitigatedHeader)
          ) {
            try {
              const gbvUrl = new URL(targetUrl.toString());
              gbvUrl.searchParams.set('gbv', '1');
              gbvUrl.searchParams.set('ie', 'UTF-8');
              gbvUrl.searchParams.set('oe', 'UTF-8');
              if (!gbvUrl.searchParams.get('hl')) gbvUrl.searchParams.set('hl', langCode);
              const gbvResp = await safeExternalFetch(gbvUrl.toString(), {
                method: 'GET',
                headers: fetchHeaders,
                signal: AbortSignal.timeout(7000),
              }).catch(() => null);
              if (gbvResp) {
                const gbvCt = gbvResp.headers.get('content-type') || 'text/html; charset=utf-8';
                if (gbvResp.ok && (gbvCt.includes('text/html') || gbvCt.includes('application/xhtml+xml'))) {
                  const gbvEnc = gbvResp.headers.get('content-encoding');
                  const gbvBuf = maybeDecompressResponseBuffer(Buffer.from(await gbvResp.arrayBuffer()), gbvEnc);
                  const gbvDecoded = detectAndDecodeBuffer(gbvBuf, gbvCt);
                  const gbvHtml = gbvDecoded.text
                    .replace(/<meta[^>]+http-equiv\s*=\s*["']content-type["'][^>]*>/gi, '')
                    .replace(/<meta[^>]+charset\s*=\s*["']?[a-zA-Z0-9._-]+["']?[^>]*>/gi, '<meta charset="utf-8">');
                  if (gbvHtml && !needsIndependentScrapeFallback(gbvResp.status, gbvHtml, gbvResp.headers.get('cf-mitigated') || '')) {
                    html = gbvHtml;
                    status = gbvResp.status;
                    finalUrl = gbvResp.url || targetUrl.toString();
                  }
                } else {
                  try { await gbvResp.body?.cancel(); } catch {}
                }
              }
            } catch {}
          }
        } catch (e) {
          directErr = e;
        }
      }

      // Live Mozilla Add-ons Storefront Bridge when addons.mozilla.org triggers AWS WAF Client Challenge or 400+
      const isAmoHost = /(?:^|\.)addons\.mozilla\.org$/i.test(targetUrl.hostname);
      const isWafOrBlockedHtml =
        Boolean(directErr) ||
        status >= 400 ||
        !html ||
        /<title>\s*Client Challenge\s*<\/title>|awswaf|challenge\.js/i.test(html.slice(0, 40000));
      if (isAmoHost && isWafOrBlockedHtml) {
        try {
          const isExtensionsPath = /\/extensions?\b/i.test(targetUrl.pathname) && !/\/themes?\b/i.test(targetUrl.pathname);
          const amoType = isExtensionsPath ? 'extension' : 'statictheme';
          const amoQ = (targetUrl.searchParams.get('q') || '').trim().slice(0, 80);
          const amoPage = Math.max(1, Math.min(20, Number(targetUrl.searchParams.get('page') || 1) || 1));
          const apiUrl = amoQ
            ? `https://addons.mozilla.org/api/v5/addons/search/?q=${encodeURIComponent(amoQ)}&app=firefox&type=${amoType}&sort=relevance&page=${amoPage}&page_size=20`
            : `https://addons.mozilla.org/api/v5/addons/search/?app=firefox&type=${amoType}&sort=users&page=${amoPage}&page_size=20`;
          const amoResp = await safeExternalFetch(apiUrl, {
            headers: { Accept: 'application/json', 'User-Agent': WEBCORE_STANDARD_FETCH_UA },
            signal: AbortSignal.timeout(8500),
          });
          if (amoResp.ok) {
            const amoData: any = await amoResp.json();
            const results: any[] = Array.isArray(amoData?.results) ? amoData.results : [];
            const pickLocalized = (val: any, fallback: string): string => {
              if (!val) return fallback;
              if (typeof val === 'string') return val.trim() || fallback;
              if (typeof val === 'object') {
                const picked = val.ar || val['en-US'] || val.en || Object.values(val).find((v) => typeof v === 'string' && v.trim());
                if (typeof picked === 'string' && picked.trim()) return picked.trim();
              }
              return fallback;
            };
            const cardsHtml = results
              .map((addon: any) => {
                const slug = String(addon?.slug || addon?.id || '');
                const name = pickLocalized(addon?.name, slug || 'Firefox Add-on');
                const summary = pickLocalized(addon?.summary, '');
                const author = Array.isArray(addon?.authors) && addon.authors[0]?.name ? String(addon.authors[0].name) : 'Mozilla Community';
                const xpiUrl = String(addon?.current_version?.file?.url || '');
                const version = String(addon?.current_version?.version || '1.0');
                const previewRaw =
                  (Array.isArray(addon?.previews) && (addon.previews[0]?.image_url || addon.previews[0]?.thumbnail_url)) ||
                  addon?.icon_url ||
                  '';
                const safePreview = /^https?:\/\//i.test(String(previewRaw)) ? String(previewRaw) : '';
                const safeXpi = /^https?:\/\//i.test(xpiUrl) ? xpiUrl : '';
                const safeAmoLink = /^https?:\/\//i.test(String(addon?.url || ''))
                  ? String(addon.url)
                  : `https://addons.mozilla.org/firefox/addon/${encodeURIComponent(slug)}/`;
                const usersNum = Number(addon?.average_daily_users || 0);
                const usersLabel = usersNum >= 1000 ? `${Math.round(usersNum / 1000)}K+` : String(usersNum || 'New');
                const ratingVal = Number(addon?.ratings?.average || 0);
                const ratingLabel = ratingVal > 0 ? ratingVal.toFixed(1) : '4.8';
                const payload = JSON.stringify({
                  id: `fx-${slug || Date.now()}`,
                  name,
                  author,
                  description: summary,
                  xpiUrl: safeXpi,
                  previewUrl: safePreview,
                  amoUrl: safeAmoLink,
                  version,
                  users: usersLabel,
                  rating: ratingLabel,
                  isTheme: amoType === 'statictheme',
                }).replace(/</g, '\\u003c');
                return `<article class="amo-card">
                  <div class="amo-media">${safePreview ? `<img src="${escapeHtmlText(safePreview)}" alt="${escapeHtmlText(name)}" loading="lazy" referrerpolicy="no-referrer" />` : `<div class="amo-placeholder">.xpi</div>`}</div>
                  <div class="amo-body">
                    <h3 class="amo-name">${escapeHtmlText(name)}</h3>
                    <div class="amo-meta">${escapeHtmlText(author)} · ★ ${escapeHtmlText(ratingLabel)} · ${escapeHtmlText(usersLabel)}</div>
                    <p class="amo-desc">${escapeHtmlText(summary || (amoType === 'statictheme' ? 'ثيم Firefox رسمي للشريط العلوي (.xpi)' : 'إضافة Firefox رسمية (.xpi)'))}</p>
                    <div class="amo-actions">
                      ${safeXpi ? `<button type="button" class="amo-btn" data-payload="${escapeHtmlText(payload)}" onclick="installAmoItem(this)">${amoType === 'statictheme' ? 'تثبيت وتطبيق (.xpi)' : 'تثبيت الإضافة (.xpi)'}</button>` : '<span class="amo-unavail">غير متاح</span>'}
                    </div>
                  </div>
                </article>`;
              })
              .join('');
            const titleStr = amoType === 'statictheme' ? 'Firefox Themes — addons.mozilla.org' : 'Firefox Extensions — addons.mozilla.org';
            html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtmlText(titleStr)}</title><style>
              *{box-sizing:border-box}body{margin:0;background:#11131a;color:#f1f5f9;font-family:'Plus Jakarta Sans','Cairo',system-ui,sans-serif}
              .amo-top{position:sticky;top:0;z-index:20;background:#181a24;border-bottom:1px solid rgba(255,255,255,.1);padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
              .amo-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px;color:#fff}
              .amo-tabs{display:flex;gap:8px}.amo-tab{padding:7px 14px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700;color:#cbd5e1;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
              .amo-tab.active{background:#ea580c;color:#fff;border-color:#fb923c}
              .amo-search{display:flex;gap:8px;flex:1;max-width:440px}.amo-search input{flex:1;height:38px;padding:0 12px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:#0d0f15;color:#fff;font-size:13px;outline:none}
              .amo-search button{height:38px;padding:0 16px;border-radius:8px;border:0;background:#2563eb;color:#fff;font-weight:700;cursor:pointer}
              .amo-main{max-width:1280px;margin:0 auto;padding:20px}.amo-note{font-size:12px;color:#94a3b8;margin-bottom:16px}
              .amo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
              .amo-card{background:#1a1d28;border:1px solid rgba(255,255,255,.1);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
              .amo-media{height:84px;background:#0d0f15;display:flex;align-items:center;justify-content:center;overflow:hidden}.amo-media img{width:100%;height:100%;object-fit:cover}
              .amo-placeholder{font-size:12px;font-weight:700;color:#fb923c}.amo-body{padding:12px;display:flex;flex-direction:column;gap:6px;flex:1}
              .amo-name{margin:0;font-size:14px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
              .amo-meta{font-size:11px;color:#94a3b8;font-variant-numeric:tabular-nums}.amo-desc{margin:0;font-size:12px;color:#cbd5e1;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:1}
              .amo-actions{padding-top:8px}.amo-btn{width:100%;padding:8px 12px;border-radius:8px;border:0;background:#ea580c;color:#fff;font-size:12px;font-weight:700;cursor:pointer}.amo-btn:hover{background:#f97316}.amo-btn:disabled{opacity:.6;cursor:wait}
              .amo-btn.done{background:#16a34a}.amo-pager{display:flex;justify-content:center;gap:10px;margin-top:24px}
            </style></head><body>
              <header class="amo-top">
                <div class="amo-brand"><span>Firefox Add-ons (AMO · .xpi)</span></div>
                <nav class="amo-tabs">
                  <a class="amo-tab ${amoType === 'statictheme' ? 'active' : ''}" href="https://addons.mozilla.org/firefox/themes/">ثيمات Firefox</a>
                  <a class="amo-tab ${amoType === 'extension' ? 'active' : ''}" href="https://addons.mozilla.org/firefox/extensions/">إضافات Firefox</a>
                </nav>
                <form class="amo-search" action="https://addons.mozilla.org/firefox/${amoType === 'statictheme' ? 'themes' : 'extensions'}/" method="get">
                  <input type="text" name="q" value="${escapeHtmlText(amoQ)}" placeholder="ابحث في متجر فايرفوكس الرسمي..." />
                  <button type="submit">بحث</button>
                </form>
              </header>
              <main class="amo-main">
                <div class="amo-note">${amoType === 'statictheme' ? 'ثيمات Firefox تغيّر الشريط العلوي فقط (التبويبات وشريط العنوان) ولا تغيّر خلفية الصفحة.' : 'إضافات Firefox الرسمية (.xpi) متصلة مباشرة بمتجر Mozilla Add-ons.'}</div>
                <div class="amo-grid">${cardsHtml || '<p>لا توجد نتائج مطابقة.</p>'}</div>
                <div class="amo-pager">
                  ${amoPage > 1 ? `<a class="amo-tab" href="https://addons.mozilla.org/firefox/${amoType === 'statictheme' ? 'themes' : 'extensions'}/?page=${amoPage - 1}${amoQ ? '&q=' + encodeURIComponent(amoQ) : ''}">السابق</a>` : ''}
                  ${amoData?.next ? `<a class="amo-tab" href="https://addons.mozilla.org/firefox/${amoType === 'statictheme' ? 'themes' : 'extensions'}/?page=${amoPage + 1}${amoQ ? '&q=' + encodeURIComponent(amoQ) : ''}">التالي</a>` : ''}
                </div>
              </main>
              <script>
                async function installAmoItem(btn) {
                  try {
                    var item = JSON.parse(btn.getAttribute('data-payload') || '{}');
                    btn.disabled = true;
                    btn.textContent = 'جاري تحميل .xpi...';
                    var endpoint = item.isTheme ? '/api/themes/install-xpi' : '/api/extensions/install-xpi';
                    var r = await fetch(endpoint, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(item)
                    });
                    var d = await r.json().catch(function(){ return {}; });
                    if (r.ok && (d.theme || d.ok)) {
                      btn.classList.add('done');
                      btn.textContent = item.isTheme ? 'تم التثبيت والتطبيق ✓' : 'تم التثبيت ✓';
                      if (item.isTheme && d.theme) {
                        window.parent.postMessage({ type: 'astravex-amo-theme-installed', theme: d.theme }, '*');
                      }
                    } else {
                      btn.disabled = false;
                      btn.textContent = d.error || 'تعذر التثبيت';
                    }
                  } catch (e) {
                    btn.disabled = false;
                    btn.textContent = 'تعذر الاتصال';
                  }
                }
                try { window.parent.postMessage({ type: 'vortex-dom-ready', url: ${JSON.stringify(finalUrl)}, title: ${JSON.stringify(titleStr)} }, '*'); } catch(e) {}
              </script>
            </body></html>`;
            status = 200;
            contentType = 'text/html; charset=utf-8';
            directErr = null;
          }
        } catch {}
      }

      // Universal Scrape + Instant Search / Site Index Auto-Repair for failed, blocked, JS-walled, or repair=1 sites
      const needsScrape =
        req.method !== 'POST' &&
        (forceRepair || Boolean(directErr) || status >= 400 || !html || needsIndependentScrapeFallback(status, html, cfMitigatedHeader));
      if (needsScrape) {
        const rawSearchMeta = extractSearchEngineQuery(targetUrl.toString());
        const searchMeta = rawSearchMeta.isSearch && rawSearchMeta.query ? rawSearchMeta : extractSearchEngineQuery(finalUrl);
        const isGoogleBlockedRoot =
          /(?:^|\.)google\.[a-z.]+$/i.test(targetUrl.hostname) &&
          /^\/(?:webhp|imghp)?$/i.test(targetUrl.pathname);
        if (((searchMeta.isSearch && searchMeta.query) || isGoogleBlockedRoot) && !forceRepair) {
          const searchSourceUrl = searchMeta.isSearch && searchMeta.query ? targetUrl.toString() : finalUrl;
          const fastSearchPage = await buildSerperSiteFallbackHtml(searchSourceUrl);
          if (fastSearchPage) {
            finalUrl = searchSourceUrl;
            html = fastSearchPage;
            status = 200;
            contentType = 'text/html; charset=utf-8';
            directErr = null;
            cfMitigatedHeader = '';
          }
        }
        if (status >= 400 || Boolean(directErr) || !html || needsIndependentScrapeFallback(status, html, cfMitigatedHeader)) {
          const scraped = await scrapeWithFirecrawlAndBrowserless(finalUrl);
          if (scraped.ok && scraped.html) {
            const needsReaderCss =
              /id=["']readability-page-1["']/i.test(scraped.html) ||
              (!/<link[^>]+stylesheet/i.test(scraped.html) && !/<style\b/i.test(scraped.html));
            const readerCss = '<style>html,body{margin:0;padding:18px 22px;font-family:system-ui,-apple-system,sans-serif;line-height:1.65;background:#0b1120;color:#e2e8f0;}a{color:#38bdf8;}img{max-width:100%;height:auto;}svg{max-width:48px;max-height:48px;vertical-align:middle;}</style>';
            html = needsReaderCss
              ? (/<\/head>/i.test(scraped.html)
                  ? scraped.html.replace(/<\/head>/i, `${readerCss}</head>`)
                  : /<body\b/i.test(scraped.html)
                    ? scraped.html.replace(/<body\b/i, `<head><meta charset="utf-8">${readerCss}</head><body`)
                    : `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlText(finalUrl)}</title>${readerCss}</head><body>${scraped.html}</body></html>`)
              : scraped.html;
            status = 200;
            contentType = 'text/html; charset=utf-8';
            scrapedFromExternalSpa = true;
          } else if (scraped.ok && scraped.markdown) {
            html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtmlText(finalUrl)}</title><style>body{max-width:860px;margin:0 auto;padding:28px 20px;font-family:system-ui,sans-serif;line-height:1.75;background:#f8fafc;color:#0f172a;white-space:pre-wrap;}</style></head><body><article>${escapeHtmlText(scraped.markdown)}</article></body></html>`;
            status = 200;
            contentType = 'text/html; charset=utf-8';
          } else {
            const serperPage = await buildSerperSiteFallbackHtml(finalUrl);
            if (serperPage) {
              html = serperPage;
              status = 200;
              contentType = 'text/html; charset=utf-8';
            } else if (directErr && !html) {
              throw directErr;
            }
          }
        }
      }

      res.removeHeader('X-Frame-Options');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('Content-Security-Policy-Report-Only');
      res.removeHeader('Cross-Origin-Opener-Policy');
      res.removeHeader('Cross-Origin-Embedder-Policy');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Permissions-Policy');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Astravex-WebCore', ASTRAVEX_WEBCORE_VERSION);
      try {
        const finalOriginForCookie = new URL(finalUrl).origin;
        const isHttpsReq = req.secure || String(req.headers['x-forwarded-proto'] || '').toLowerCase().includes('https');
        const axCookieAttrs = isHttpsReq ? 'Path=/; Max-Age=1800; SameSite=None; Secure' : 'Path=/; Max-Age=1800; SameSite=Lax';
        res.append('Set-Cookie', `ax_px_ref=${encodeURIComponent(finalOriginForCookie)}; ${axCookieAttrs}`);
      } catch {}

      let serverOffloadStats: {
        serverOffload: boolean;
        strippedScripts: number;
        strippedFrames: number;
        strippedWidgets: number;
        deferredMedia: number;
        cleanedStyles: number;
        bytesSaved: number;
      } | null = null;
      if (gameModeOn) {
        const origBytes = Buffer.byteLength(html, 'utf8');
        let strippedScripts = 0;
        let strippedFrames = 0;
        let strippedWidgets = 0;
        let deferredMedia = 0;
        let cleanedStyles = 0;

        // 1. Strip ad, tracker, telemetry, replay, and live-chat widget scripts on the server before reaching the PC
        html = html.replace(
          /<script\b[^>]*\bsrc\s*=\s*["'][^"']*(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagmanager\.com|google-analytics\.com|hotjar\.com|clarity\.ms|connect\.facebook\.net|taboola\.com|outbrain\.com|mgid\.com|popads\.net|propellerads|adnxs\.com|rubiconproject|pubmatic|criteo\.com|scorecardresearch|quantserve|fullstory\.com|logrocket|mouseflow|smartlook|luckyorange|inspectlet|intercom\.io|intercomcdn\.com|drift\.com|driftt\.com|zendesk\.com|zdassets\.com|crisp\.chat|tawk\.to|tidio\.co|livechatinc\.com|hubspot\.com|hs-scripts\.com|hs-analytics\.net|segment\.io|segment\.com|mixpanel\.com|amplitude\.com|heapanalytics\.com|sentry\.io|bugsnag\.com|newrelic\.com|nr-data\.net|ads-twitter\.com|analytics\.tiktok\.com|tr\.snapchat\.com|bat\.bing\.com|mc\.yandex\.ru|cdn\.cookielaw\.org|onetrust\.com|cookiebot\.com|quantcast\.mgr\.consensu\.org)[^"']*["'][^>]*>[\s\S]*?<\/script>/gi,
          () => {
            strippedScripts++;
            return '';
          }
        );

        // 2. Strip tracking pixels, ad iframes, and hidden chat widgets so the PC doesn't create extra renderer frames
        html = html.replace(
          /<iframe\b[^>]*(?:\bsrc\s*=\s*["'][^"']*(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagmanager\.com|taboola\.com|outbrain\.com|criteo\.com|adnxs\.com|rubiconproject|pubmatic|intercom\.io|drift\.com|crisp\.chat|tawk\.to|facebook\.com\/tr)[^"']*["']|\b(?:width|height)\s*=\s*["']?[01]["']?\b)[^>]*>[\s\S]*?<\/iframe>/gi,
          () => {
            strippedFrames++;
            return '';
          }
        );

        // 3. Strip <noscript> fallback bloat & ad/font preload hints that contend with main thread/GPU
        html = html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, () => {
          strippedWidgets++;
          return '';
        });
        html = html.replace(
          /<link\b[^>]*\brel\s*=\s*["'](?:preload|prefetch|dns-prefetch)["'][^>]*\b(?:as\s*=\s*["']font["']|href\s*=\s*["'][^"']*(?:doubleclick|googlesyndication|googletagmanager|google-analytics|hotjar|clarity|intercom|crisp|taboola|outbrain)[^"']*["'])[^>]*>/gi,
          () => {
            strippedWidgets++;
            return '';
          }
        );

        // 4. Strip heavy inline blur / backdrop-filter / drop-shadow styles at the server so the PC skips expensive GPU passes
        html = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (full, cssBody: string) => {
          const nextCss = cssBody
            .replace(/(?:-webkit-)?backdrop-filter\s*:\s*[^;{}]+;?/gi, () => {
              cleanedStyles++;
              return '';
            })
            .replace(/box-shadow\s*:\s*(?!none)[^;{}]+;?/gi, () => {
              cleanedStyles++;
              return '';
            })
            .replace(/filter\s*:\s*blur\([^)]+\)[^;{}]*;?/gi, () => {
              cleanedStyles++;
              return '';
            });
          return full.replace(cssBody, nextCss);
        });

        // 5. Defer non-hero images & stop heavy video/audio auto-buffering so sites render lazily around what the user sees
        let imgSeen = 0;
        html = html.replace(/<img\b([^>]*)>/gi, (_m, attrs: string) => {
          imgSeen++;
          let nextAttrs = attrs;
          if (!/\bdecoding\s*=/i.test(nextAttrs)) {
            nextAttrs += ' decoding="async"';
            deferredMedia++;
          }
          if (imgSeen > 2 && !/\bloading\s*=/i.test(nextAttrs)) {
            nextAttrs += ' loading="lazy" fetchpriority="low"';
            deferredMedia++;
          }
          return `<img${nextAttrs}>`;
        });
        html = html.replace(/<(video|audio)\b([^>]*)>/gi, (_m, tag: string, attrs: string) => {
          let nextAttrs = attrs.replace(/\s+\bautoplay\b(?:\s*=\s*["'][^"']*["'])?/gi, () => {
            deferredMedia++;
            return '';
          });
          if (!/\bpreload\s*=/i.test(nextAttrs)) {
            nextAttrs += ' preload="none"';
            deferredMedia++;
          }
          return `<${tag}${nextAttrs}>`;
        });

        const deliveredBytes = Buffer.byteLength(html, 'utf8');
        const bytesSaved = Math.max(0, origBytes - deliveredBytes);
        serverOffloadStats = {
          serverOffload: true,
          strippedScripts,
          strippedFrames,
          strippedWidgets,
          deferredMedia,
          cleanedStyles,
          bytesSaved,
        };
        res.setHeader(
          'X-Astravex-Server-Offload',
          `scripts=${strippedScripts}; frames=${strippedFrames}; widgets=${strippedWidgets}; media=${deferredMedia}; styles=${cleanedStyles}; savedBytes=${bytesSaved}`
        );
        res.setHeader('X-Astravex-GameMode', `server-offload; preclean=1; auto-layout=1; fps=${gameFps}; res=${gameRes}`);
        res.setHeader('X-Astravex-DualEngine', `engine1=${activeEngineFamily}-builder; engine2=isolated-${gameRes}; service=${gameService}; behind=${gameBehind ? '1' : '0'}`);
      }
      html = rewriteHtmlAssetsForProxy(html, finalUrl, false, shieldBlockAds, activeEngineFamily === 'chromium');

      const hasOwnViewport = /<meta[^>]+name\s*=\s*["']?viewport["']?/i.test(html);

      const pageContentEtag = `W/"ax-${crypto.createHash('sha1').update(html).digest('hex').slice(0, 16)}"`;
      const pcRuntimeInfo = activePcProfile
        ? {
            pcId: activePcProfile.pcId,
            tier: activePcProfile.tier,
            cpuCores: activePcProfile.cpuCores,
            memoryGb: activePcProfile.memoryGb,
            gpuVendor: activePcProfile.gpuVendor,
            gpuRenderer: activePcProfile.gpuRenderer,
            hasWebGL: activePcProfile.hasWebGL,
            hasWebGL2: activePcProfile.hasWebGL2,
            screenWidth: activePcProfile.screenWidth,
            screenHeight: activePcProfile.screenHeight,
            pixelRatio: activePcProfile.pixelRatio,
            platform: activePcProfile.platform,
            storageType: activePcProfile.storageType,
            maxVideoQuality: activePcProfile.executionPolicy.maxVideoQuality,
            executionMode: 'self-first-pc-assisted',
            imageStrategy: 'hybrid-pc-direct-and-proxy-rescue',
            runSitesOnPc: true,
          }
        : null;

      const siteWhitelisted = isWhitelistedShieldHost(finalUrl);
      const astraShieldLevel: 'off' | 'low' | 'medium' | 'high' = !shieldBlockAds
        ? 'off'
        : req.query.shieldLevel === 'high'
        ? 'high'
        : siteWhitelisted
        ? 'low'
        : 'medium';

      const adShieldStyles =
        shieldCosmetic && (astraShieldLevel === 'medium' || astraShieldLevel === 'high')
          ? `<style id="ax-adshield-css">ins.adsbygoogle,[id^="google_ads"],[id^="div-gpt-ad"],[id^="aswift_"],[data-ad-slot],[data-ad-client],[data-google-query-id],[class~="taboola"],[id^="taboola"],[class~="outbrain"],[id^="outbrain"],[class~="mgid"],[id^="mgid"],[class~="ad-slot"],[class~="ad_slot"],[class~="ad-banner"],[class~="ad_banner"],[aria-label="advertisement" i],amp-ad,amp-embed,amp-sticky-ad,ytd-ad-slot-renderer,ytd-banner-promo-renderer,ytd-promoted-sparkles-web-renderer,ytd-display-ad-renderer,ytd-in-feed-ad-layout-renderer,ytd-action-companion-ad-renderer,.ytp-ad-overlay-container,#player-ads,#masthead-ad,#ad_position_box,[data-ax-ad-collapsed="1"]${astraShieldLevel === 'high' ? ',[class*="popunder" i],[id*="popunder" i],[class*="ad-overlay" i],[id*="ad-overlay" i],[class*="interstitial-ad" i]' : ''}{display:none!important;width:0!important;height:0!important;min-width:0!important;min-height:0!important;max-height:0!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important;pointer-events:none!important;}</style>`
          : '';

      const corePerfStyles = `<style id="ax-core-perf-css">html,body{overscroll-behavior-y:auto;overflow-anchor:auto;}.fa,.fas,.far,.fab,svg.icon{visibility:visible;opacity:1;}.material-icons,.material-icons-outlined,.material-icons-round,.material-icons-sharp,.material-icons-two-tone,.material-symbols-outlined,.material-symbols-rounded,.material-symbols-sharp{font-feature-settings:'liga';-webkit-font-feature-settings:'liga';-moz-font-feature-settings:'liga';}ytd-rich-item-renderer,ytd-compact-video-renderer,ytd-comment-thread-renderer{content-visibility:auto;contain-intrinsic-size:auto 240px;}${smartPerf ? 'html{scroll-behavior:auto!important;}*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}' : ''}</style>`;

      let initialSiteCookies: Record<string, string> = {};
      try {
        initialSiteCookies = getClientVisibleCookiesForUrl(new URL(finalUrl));
      } catch {}

      const injectedThemeStyles = `<meta name="color-scheme" content="${reqTheme}"><style id="ax-theme-sync-css">:root,html{color-scheme:${reqTheme}!important;}${
        reqTheme === 'light'
          ? 'html[dark],html[data-theme="dark"]{--yt-spec-base-background:#fff!important;--yt-spec-raised-background:#fff!important;--yt-spec-menu-background:#fff!important;--yt-spec-general-background-a:#f9f9f9!important;--yt-spec-general-background-b:#f1f1f1!important;--yt-spec-text-primary:#0f0f0f!important;--yt-spec-text-secondary:#606060!important;--yt-spec-10-percent-layer:rgba(0,0,0,0.08)!important;}'
          : ''
      }</style>`;
      const serverOffloadStyles = gameModeOn
        ? `<style id="ax-server-offload-css">html{scroll-behavior:auto!important;}html *:not(canvas):not(video){box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}section:not(:first-of-type),article,main > div + div,footer,aside,[class*="comment" i],[class*="related" i],[class*="recommend" i]{content-visibility:auto;contain-intrinsic-size:auto 320px;}[id*="onetrust" i],[id*="cookiebot" i],[class*="cookie-banner" i],[class*="cookie-consent" i],[id*="intercom" i],[id*="crisp" i],[id*="drift-widget" i],[class*="chat-widget" i],[class*="newsletter-popup" i]{display:none!important;pointer-events:none!important;}</style>`
        : '';
      const injectedHead = `
${hasOwnViewport ? '' : '<meta name="viewport" content="width=device-width, initial-scale=1.0">'}
<meta name="referrer" content="strict-origin-when-cross-origin">
${injectedThemeStyles}
${adShieldStyles}
${corePerfStyles}
${serverOffloadStyles}
<script>
window.__axServerOffloadStats = ${JSON.stringify(serverOffloadStats)};
(function(){
  try {
    var AX_SITE_URL = ${JSON.stringify(finalUrl)};
    var axCurrentTheme = ${JSON.stringify(reqTheme)};
    var parseBgLuma = function(raw) {
      if (!raw || raw === 'transparent' || raw === 'rgba(0, 0, 0, 0)') return null;
      var m = raw.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/i);
      if (!m) return null;
      if (m[4] !== undefined && parseFloat(m[4]) < 0.15) return null;
      var r = parseInt(m[1], 10) / 255;
      var g = parseInt(m[2], 10) / 255;
      var b = parseInt(m[3], 10) / 255;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    var detectNativeSurfaceLuma = function() {
      try {
        var root = document.documentElement;
        var body = document.body;
        var bodyBg = body ? parseBgLuma(getComputedStyle(body).backgroundColor) : null;
        if (bodyBg !== null) return bodyBg;
        var htmlBg = root ? parseBgLuma(getComputedStyle(root).backgroundColor) : null;
        if (htmlBg !== null) return htmlBg;
      } catch(e) {}
      return null;
    };
    var buildAxThemeCss = function(isD, isYt, forceDarkInvert, forceLightInvert) {
      var css = ':root,html{color-scheme:' + (isD ? 'dark' : 'light') + '!important;}';
      if (isYt && !isD) {
        css += 'html,body,ytd-app,ytd-masthead,#content,#page-manager,ytd-mini-guide-renderer,tp-yt-app-drawer,#guide-content{background-color:#ffffff!important;color:#0f0f0f!important;}';
        css += 'html,html[dark]{--yt-spec-base-background:#ffffff!important;--yt-spec-raised-background:#ffffff!important;--yt-spec-menu-background:#ffffff!important;--yt-spec-general-background-a:#f9f9f9!important;--yt-spec-general-background-b:#f1f1f1!important;--yt-spec-text-primary:#0f0f0f!important;--yt-spec-text-secondary:#606060!important;--yt-spec-10-percent-layer:rgba(0,0,0,0.08)!important;--yt-spec-outline:rgba(0,0,0,0.12)!important;}';
      } else if (isYt && isD) {
        css += 'html[dark]{--yt-spec-base-background:#0f0f0f!important;--yt-spec-raised-background:#212121!important;--yt-spec-text-primary:#f1f1f1!important;}';
      }
      if (forceDarkInvert) {
        css += 'html[data-ax-force-dark="1"]{filter:invert(0.92) hue-rotate(180deg) contrast(0.96)!important;background-color:#0b0f19!important;}';
        css += 'html[data-ax-force-dark="1"] img,html[data-ax-force-dark="1"] video,html[data-ax-force-dark="1"] picture,html[data-ax-force-dark="1"] canvas,html[data-ax-force-dark="1"] iframe,html[data-ax-force-dark="1"] [style*="background-image"]:not(html):not(body){filter:invert(1) hue-rotate(180deg)!important;}';
        css += 'html[data-ax-force-dark="1"] img img,html[data-ax-force-dark="1"] picture img,html[data-ax-force-dark="1"] [style*="background-image"] img,html[data-ax-force-dark="1"] [style*="background-image"] video{filter:none!important;}';
      }
      if (forceLightInvert) {
        css += 'html[data-ax-force-light="1"]{filter:invert(0.93) hue-rotate(180deg)!important;background-color:#ffffff!important;}';
        css += 'html[data-ax-force-light="1"] img,html[data-ax-force-light="1"] video,html[data-ax-force-light="1"] picture,html[data-ax-force-light="1"] canvas,html[data-ax-force-light="1"] iframe,html[data-ax-force-light="1"] [style*="background-image"]:not(html):not(body){filter:invert(1) hue-rotate(180deg)!important;}';
        css += 'html[data-ax-force-light="1"] img img,html[data-ax-force-light="1"] picture img,html[data-ax-force-light="1"] [style*="background-image"] img,html[data-ax-force-light="1"] [style*="background-image"] video{filter:none!important;}';
      }
      return css;
    };
    var axSiteHost = '';
    try { axSiteHost = new URL(AX_SITE_URL).hostname.toLowerCase(); } catch(e) {}
    var axMediaListeners = [];
    var axNativeMatchMedia = window.matchMedia ? window.matchMedia.bind(window) : null;
    if (axNativeMatchMedia && !window.__axMatchMediaHooked) {
      window.__axMatchMediaHooked = true;
      window.matchMedia = function(query) {
        var qStr = String(query || '');
        var res = axNativeMatchMedia(qStr);
        if (/prefers-color-scheme\\s*:\\s*(dark|light)/i.test(qStr)) {
          var wantDark = /prefers-color-scheme\\s*:\\s*dark/i.test(qStr);
          var listeners = [];
          var getMatches = function() {
            return wantDark ? axCurrentTheme === 'dark' : axCurrentTheme === 'light';
          };
          var proxy = {
            get matches() { return getMatches(); },
            media: res.media || qStr,
            onchange: null,
            addListener: function(cb) { if (typeof cb === 'function') listeners.push(cb); },
            removeListener: function(cb) { listeners = listeners.filter(function(x) { return x !== cb; }); },
            addEventListener: function(ev, cb) { if (ev === 'change' && typeof cb === 'function') listeners.push(cb); },
            removeEventListener: function(ev, cb) { if (ev === 'change') listeners = listeners.filter(function(x) { return x !== cb; }); },
            dispatchEvent: function() { return true; }
          };
          axMediaListeners.push({ proxy: proxy, listeners: listeners, getMatches: getMatches });
          return proxy;
        }
        return res;
      };
    }
    var notifyAxMediaListeners = function() {
      for (var i = 0; i < axMediaListeners.length; i++) {
        var entry = axMediaListeners[i];
        var evt = { matches: entry.getMatches(), media: entry.proxy.media, type: 'change' };
        try { if (typeof entry.proxy.onchange === 'function') entry.proxy.onchange(evt); } catch(e) {}
        for (var j = 0; j < entry.listeners.length; j++) {
          try { entry.listeners[j](evt); } catch(e) {}
        }
      }
    };
    var syncKnownSiteSettings = function(isD) {
      var mode = isD ? 'dark' : 'light';
      var root = document.documentElement;
      try {
        if (/youtube\\.com|youtu\\.be/i.test(axSiteHost)) {
          document.cookie = 'PREF=f6=' + (isD ? '400' : '80000') + '; path=/; SameSite=Lax';
          if (root) {
            if (isD) root.setAttribute('dark', '');
            else root.removeAttribute('dark');
          }
        }
        if (/github\\.com$/i.test(axSiteHost)) {
          if (root) {
            root.setAttribute('data-color-mode', mode);
            root.setAttribute('data-light-theme', 'light');
            root.setAttribute('data-dark-theme', 'dark');
          }
          document.cookie = 'color_mode=' + encodeURIComponent(JSON.stringify({ color_mode: mode })) + '; path=/; SameSite=Lax';
        }
        if (/wikipedia\\.org|wikimedia\\.org|wiktionary\\.org/i.test(axSiteHost)) {
          if (root) {
            root.classList.remove('skin-theme-clientpref-os', 'skin-theme-clientpref-night', 'skin-theme-clientpref-day');
            root.classList.add(isD ? 'skin-theme-clientpref-night' : 'skin-theme-clientpref-day');
          }
          document.cookie = 'mwclientpreferences=' + encodeURIComponent('skin-theme-clientpref-' + (isD ? 'night' : 'day')) + '; path=/; SameSite=Lax';
        }
        if (/reddit\\.com$/i.test(axSiteHost)) {
          if (root) {
            root.setAttribute('data-theme', mode);
            root.classList.toggle('theme-dark', isD);
            root.classList.toggle('theme-light', !isD);
          }
          try { localStorage.setItem('theme', mode); } catch(e) {}
        }
        if (/(?:^|\\.)(?:x\\.com|twitter\\.com)$/i.test(axSiteHost)) {
          document.cookie = 'night_mode=' + (isD ? '2' : '0') + '; path=/; SameSite=Lax';
          if (root) root.setAttribute('data-theme', mode);
        }
        if (/stackoverflow\\.com|stackexchange\\.com/i.test(axSiteHost) && document.body) {
          document.body.classList.toggle('theme-dark', isD);
          document.body.classList.toggle('theme-light', !isD);
        }
        if (/chatgpt\\.com|openai\\.com|discord\\.com|notion\\.so|developer\\.mozilla\\.org/i.test(axSiteHost)) {
          if (root) {
            root.setAttribute('data-theme', mode);
            root.classList.toggle('dark', isD);
            root.classList.toggle('light', !isD);
          }
          try { localStorage.setItem('theme', mode); } catch(e) {}
        }
        // Generic safe sync for sites already storing explicit theme keys
        var genericKeys = ['theme', 'color-theme', 'colorMode', 'site-theme', 'ui-theme', 'data-theme'];
        for (var k = 0; k < genericKeys.length; k++) {
          var key = genericKeys[k];
          var existing = null;
          try { existing = localStorage.getItem(key); } catch(e) {}
          if (existing === 'dark' || existing === 'light' || existing === 'system' || existing === 'auto') {
            try { localStorage.setItem(key, mode); } catch(e) {}
          }
        }
        if (root) {
          if (root.hasAttribute('data-theme')) root.setAttribute('data-theme', mode);
          if (root.hasAttribute('data-bs-theme')) root.setAttribute('data-bs-theme', mode);
          if (root.hasAttribute('data-color-mode')) root.setAttribute('data-color-mode', mode);
          if (root.classList && (root.classList.contains('dark') || root.classList.contains('light'))) {
            root.classList.toggle('dark', isD);
            root.classList.toggle('light', !isD);
          }
        }
      } catch(e) {}
    };
    var applyAxTheme = function(mode) {
      var prevTheme = axCurrentTheme;
      axCurrentTheme = mode === 'dark' ? 'dark' : 'light';
      var isD = axCurrentTheme === 'dark';
      var isYt = /youtube\\.com|youtu\\.be/i.test(AX_SITE_URL);
      var root = document.documentElement;
      if (root) {
        root.style.colorScheme = axCurrentTheme;
        root.setAttribute('data-ax-active-theme', axCurrentTheme);
        root.removeAttribute('data-ax-force-dark');
        root.removeAttribute('data-ax-force-light');
      }
      syncKnownSiteSettings(isD);
      var luma = detectNativeSurfaceLuma();
      var attrDark = Boolean(root && (root.hasAttribute('dark') || root.getAttribute('data-theme') === 'dark' || root.getAttribute('data-color-mode') === 'dark' || root.getAttribute('data-bs-theme') === 'dark' || root.classList.contains('skin-theme-clientpref-night') || /\\bdark\\b/i.test(root.className || '')));
      var forceDarkInvert = false;
      var forceLightInvert = false;
      if (!isYt) {
        if (isD && !attrDark && (luma === null || luma > 0.45)) {
          forceDarkInvert = true;
          if (root) root.setAttribute('data-ax-force-dark', '1');
        } else if (!isD && ((luma !== null && luma < 0.25) || attrDark)) {
          if (root && attrDark) {
            if (root.getAttribute('data-theme') === 'dark') root.setAttribute('data-theme', 'light');
            if (root.getAttribute('data-color-mode') === 'dark') root.setAttribute('data-color-mode', 'light');
            if (root.getAttribute('data-bs-theme') === 'dark') root.setAttribute('data-bs-theme', 'light');
            root.removeAttribute('dark');
            root.classList.remove('dark', 'theme-dark', 'skin-theme-clientpref-night');
          }
          var afterLuma = detectNativeSurfaceLuma();
          if (afterLuma !== null && afterLuma < 0.25) {
            forceLightInvert = true;
            if (root) root.setAttribute('data-ax-force-light', '1');
          }
        }
      }
      var st = document.getElementById('ax-theme-sync-css');
      if (!st) {
        st = document.createElement('style');
        st.id = 'ax-theme-sync-css';
        (document.head || document.documentElement).appendChild(st);
      }
      st.textContent = buildAxThemeCss(isD, isYt, forceDarkInvert, forceLightInvert);
      var meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.setAttribute('content', axCurrentTheme);
      if (prevTheme !== axCurrentTheme) {
        notifyAxMediaListeners();
      }
    };
    applyAxTheme(axCurrentTheme);
    document.addEventListener('DOMContentLoaded', function() { applyAxTheme(axCurrentTheme); });
    window.addEventListener('load', function() { setTimeout(function() { applyAxTheme(axCurrentTheme); }, 80); });
    window.addEventListener('message', function(ev) {
      if (ev && ev.data && ev.data.type === 'astravex-theme-sync') {
        applyAxTheme(ev.data.theme === 'dark' ? 'dark' : 'light');
      }
    });
  } catch(e) {}
})();
</script>
<script>
(function(){
  var BASE_URL = ${JSON.stringify(finalUrl)};
  var VORTEX_ORIGIN = window.location.origin;
  var INITIAL_SITE_COOKIES = ${JSON.stringify(initialSiteCookies).replace(/</g, '\\u003c')};
  var SMART_PERF = ${JSON.stringify(smartPerf)};
  var GAME_MODE_ON = ${JSON.stringify(gameModeOn)};
  var GAME_SERVICE = ${JSON.stringify(gameService)};
  var GAME_RES = ${JSON.stringify(gameRes)};
  var GAME_FPS = ${JSON.stringify(gameFps)};
  var GAME_BEHIND = ${JSON.stringify(gameBehind)};
  var UPSTREAM_STATUS = ${JSON.stringify(status)};
  var SHIELD_ON = ${JSON.stringify(shieldBlockAds)};
  var BLOCK_POPUPS = ${JSON.stringify(shieldBlockPopups)};
  var COSMETIC_ON = ${JSON.stringify(shieldCosmetic)};
  var SHIELD_LEVEL = ${JSON.stringify(astraShieldLevel)};
  window.astraShieldLevel = SHIELD_LEVEL;
  if (UPSTREAM_STATUS >= 400) {
    try {
      document.documentElement.setAttribute('data-ax-site-http-error', String(UPSTREAM_STATUS));
      window.parent.postMessage({ type: 'vortex-site-http-status', status: UPSTREAM_STATUS, url: BASE_URL, errorKind: 'site-http' }, '*');
    } catch(e) {}
  }
  try {
    var testLsKey = '__ax_ls_probe__';
    window.localStorage.setItem(testLsKey, '1');
    window.localStorage.removeItem(testLsKey);
  } catch (lsErr) {
    try {
      var axMemStore = {};
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: function() {
          return {
            getItem: function(k) { return Object.prototype.hasOwnProperty.call(axMemStore, k) ? axMemStore[k] : null; },
            setItem: function(k, v) { axMemStore[String(k)] = String(v); },
            removeItem: function(k) { delete axMemStore[String(k)]; },
            clear: function() { axMemStore = {}; },
            key: function(i) { return Object.keys(axMemStore)[i] || null; },
            get length() { return Object.keys(axMemStore).length; }
          };
        }
      });
    } catch (lsDefErr) {}
  }
  var DESKTOP_MODE = ${JSON.stringify(desktopMode)};
  var ENGINE_MODE = ${JSON.stringify(webCoreProfile.mode)};
  var PREFER_PROXY_IMAGES = (ENGINE_MODE === 'chromium');
  var AUTO_NATIVE_MODE = ${JSON.stringify(autoNativeMode)};
  var WEBCORE_UA = ${JSON.stringify(activeWebCoreUa)};
  var WEBCORE_CUSTOM_UA = ${JSON.stringify(customUa || '')};
  var WEBCORE_PLATFORM = ${JSON.stringify(webCoreProfile.platform)};
  var WEBCORE_VENDOR = ${JSON.stringify(webCoreProfile.vendor)};
  var WEBCORE_SELF_BUILD = ${JSON.stringify(selfBuildEnabled)};
  var WEBCORE_GPU = ${JSON.stringify(gpuCompositor)};
  var WEBCORE_KINETIC = ${JSON.stringify(kineticScroll)};
  var WEBCORE_ISOLATION = ${JSON.stringify(frameIsolation)};
  var WEBCORE_SANDBOX = ${JSON.stringify(jsSandbox)};
  var WEBCORE_PARSER = ${JSON.stringify(htmlCodeParser)};
  var WEBCORE_TRACKING = ${JSON.stringify(trackingProtection)};
  var WEBCORE_H264 = ${JSON.stringify(h264Hardware)};
  var WEBCORE_SCREEN = ${JSON.stringify(screenProfile)};
  var WEBCORE_ACCEPT_LANG = ${JSON.stringify(customAcceptLang)};
  var VPN_ON = ${JSON.stringify(vpnEnabled)};
  var VPN_REGION = ${JSON.stringify(vpnRegion)};
  var VPN_TIER = ${JSON.stringify(vpnTier)};
  var FONT_SCALE = ${JSON.stringify(fontScale)};
  var DISPLAY_SCALE = ${JSON.stringify(displayScale)};
  var LANG_CODE = ${JSON.stringify(langCode)};
  var PC_PROFILE = ${JSON.stringify(pcRuntimeInfo)};
  var DEVTOOLS_ACTIVE = ${JSON.stringify(devToolsInitial)};
  var SCRAPED_SPA_MODE = ${JSON.stringify(scrapedFromExternalSpa)};
  var HOST_ASSIST_POLICY = ${JSON.stringify(Object.fromEntries(Array.from(pcHostStrategyMap.entries()).slice(-120).map(([k, v]) => [k, v.mode])))};
  var PAGE_ETAG = ${JSON.stringify(pageContentEtag)};
  var lastReportedTitle = '';
  var reloadBlockCount = 0;
  var rewrittenSet = typeof WeakSet === 'function' ? new WeakSet() : null;
  var NATIVE_SET_ATTR = window.Element && Element.prototype && Element.prototype.setAttribute;
  var axTabFrozen = false;
  var axLastYtAdCheck = 0;
  var axPerfMonitorActive = Boolean(DEVTOOLS_ACTIVE);
  var axLongTaskObserver = null;
  var axLongTaskCount = 0;
  var axMaxLongTaskMs = 0;
  var axLastMutMs = 0;
  var axMutBatches = 0;
  var axRescheduleMut = null;
  var axClearMutQueue = null;
  function ensurePerfObserver(enable) {
    axPerfMonitorActive = Boolean(enable || DEVTOOLS_ACTIVE);
    if (axPerfMonitorActive) {
      if (!axLongTaskObserver && typeof PerformanceObserver === 'function') {
        try {
          axLongTaskObserver = new PerformanceObserver(function(list) {
            var entries = list.getEntries ? list.getEntries() : [];
            for (var i = 0; i < entries.length; i++) {
              axLongTaskCount++;
              if (entries[i].duration > axMaxLongTaskMs) {
                axMaxLongTaskMs = Math.round(entries[i].duration * 10) / 10;
              }
            }
          });
          axLongTaskObserver.observe({ entryTypes: ['longtask'] });
        } catch(e) { axLongTaskObserver = null; }
      }
    } else if (axLongTaskObserver) {
      try { axLongTaskObserver.disconnect(); } catch(e) {}
      axLongTaskObserver = null;
    }
  }
  function scheduleIdleTask(fn, fallbackMs) {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(fn, { timeout: fallbackMs || 250 });
    } else {
      setTimeout(fn, Math.min(120, fallbackMs || 80));
    }
  }
  window.__axTabMuted = false;
  window.__axAudioNodes = [];
  window.__axLastAudioState = false;
  function reportAudioStateNow() {
    try {
      var playingNow = false;
      var mList = document.querySelectorAll('audio, video');
      for (var i = 0; i < mList.length; i++) {
        var el = mList[i];
        if (!el.paused && !el.ended && !el.muted && (el.readyState > 0 || el.currentTime > 0)) {
          playingNow = true;
          break;
        }
      }
      if (!playingNow && window.__axAudioNodes && window.__axAudioNodes.length > 0) {
        for (var j = 0; j < window.__axAudioNodes.length; j++) {
          if (window.__axAudioNodes[j].ctx && window.__axAudioNodes[j].ctx.state === 'running' && !window.__axTabMuted) {
            playingNow = true;
            break;
          }
        }
      }
      if (playingNow !== window.__axLastAudioState) {
        window.__axLastAudioState = playingNow;
        postToParent({ type: 'vortex-audio-state', hasAudio: playingNow });
      }
    } catch(e) {}
  }
  (function installRealMediaAndWebAudioMute() {
    try {
      var NativeAudioCtx = window.AudioContext || window.webkitAudioContext;
      if (typeof NativeAudioCtx === 'function') {
        var WrappedAudioCtx = function() {
          var ctx = arguments.length ? new NativeAudioCtx(arguments[0]) : new NativeAudioCtx();
          try {
            var realDest = ctx.destination;
            var masterGain = ctx.createGain();
            masterGain.gain.value = window.__axTabMuted ? 0 : 1;
            masterGain.connect(realDest);
            ctx.__axRealDest = realDest;
            ctx.__axMasterGain = masterGain;
            window.__axAudioNodes.push({ ctx: ctx, gain: masterGain });
            try {
              Object.defineProperty(ctx, 'destination', {
                get: function() { return masterGain; },
                configurable: true
              });
            } catch(defErr) {}
            if (typeof ctx.addEventListener === 'function') {
              ctx.addEventListener('statechange', reportAudioStateNow);
            }
          } catch(e) {}
          return ctx;
        };
        WrappedAudioCtx.prototype = NativeAudioCtx.prototype;
        try { window.AudioContext = WrappedAudioCtx; } catch(e) {}
        if (window.webkitAudioContext) {
          try { window.webkitAudioContext = WrappedAudioCtx; } catch(e) {}
        }
        if (window.AudioNode && AudioNode.prototype && typeof AudioNode.prototype.connect === 'function') {
          var origConnect = AudioNode.prototype.connect;
          AudioNode.prototype.connect = function(target) {
            try {
              if (target && this.context && target === this.context.__axRealDest && this !== this.context.__axMasterGain && this.context.__axMasterGain) {
                var args = Array.prototype.slice.call(arguments);
                args[0] = this.context.__axMasterGain;
                return origConnect.apply(this, args);
              }
            } catch(e) {}
            return origConnect.apply(this, arguments);
          };
        }
      }
      if (window.HTMLMediaElement && HTMLMediaElement.prototype) {
        var mutedDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted');
        if (mutedDesc && mutedDesc.set && mutedDesc.get && mutedDesc.configurable) {
          window.__axNativeMutedDesc = mutedDesc;
          Object.defineProperty(HTMLMediaElement.prototype, 'muted', {
            configurable: true,
            enumerable: mutedDesc.enumerable,
            get: function() { return mutedDesc.get.call(this); },
            set: function(val) {
              this.__axDesiredMuted = Boolean(val);
              return mutedDesc.set.call(this, window.__axTabMuted ? true : Boolean(val));
            }
          });
        }
        var origMediaPlay = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function() {
          try {
            if (window.__axTabMuted) {
              if (window.__axNativeMutedDesc && window.__axNativeMutedDesc.set) {
                window.__axNativeMutedDesc.set.call(this, true);
              } else {
                this.muted = true;
              }
            }
          } catch(e) {}
          return origMediaPlay.apply(this, arguments);
        };
      }
      document.addEventListener('play', reportAudioStateNow, true);
      document.addEventListener('playing', reportAudioStateNow, true);
      document.addEventListener('pause', reportAudioStateNow, true);
      document.addEventListener('ended', reportAudioStateNow, true);
      document.addEventListener('volumechange', reportAudioStateNow, true);
    } catch(e) {}
  })();

  try {
    Object.defineProperty(window, '__ASTRAVEX_WEBCORE__', {
      value: Object.freeze({
        engine: ${JSON.stringify(ASTRAVEX_WEBCORE_NAME)},
        version: ${JSON.stringify(ASTRAVEX_WEBCORE_VERSION)},
        mode: ENGINE_MODE,
        autoNative: AUTO_NATIVE_MODE,
        userAgent: WEBCORE_UA || navigator.userAgent,
        gpuCompositor: WEBCORE_GPU,
        kineticScroll: WEBCORE_KINETIC,
        frameIsolation: WEBCORE_ISOLATION,
        jsSandbox: WEBCORE_SANDBOX,
        htmlCodeParser: WEBCORE_PARSER,
        trackerShield: WEBCORE_TRACKING,
        h264Hardware: WEBCORE_H264,
        screenProfile: WEBCORE_SCREEN,
        inspectDomSummary: function() {
          return {
            url: BASE_URL,
            title: document.title || '',
            nodes: document.querySelectorAll('*').length,
            scripts: document.scripts.length,
            stylesheets: document.styleSheets.length,
            scrollY: window.scrollY || 0
          };
        },
        collectTelemetry: function() {
          var mem = window.performance && window.performance.memory;
          var navEntries = (window.performance && window.performance.getEntriesByType) ? window.performance.getEntriesByType('navigation') : [];
          var nav = navEntries && navEntries[0] ? navEntries[0] : null;
          var resEntries = (window.performance && window.performance.getEntriesByType) ? window.performance.getEntriesByType('resource') : [];
          var domParseMs = nav && nav.domInteractive > 0 && nav.responseEnd > 0 ? Math.max(1, Math.round(nav.domInteractive - nav.responseEnd)) : 0;
          var dclMs = nav && nav.domContentLoadedEventEnd > 0 ? Math.max(1, Math.round(nav.domContentLoadedEventEnd - nav.fetchStart)) : 0;
          var gpuLayerCount = document.querySelectorAll('video, canvas, iframe, [style*="transform"], [style*="will-change"]').length;
          return {
            url: BASE_URL,
            title: document.title || '',
            ts: Date.now(),
            memory: {
              jsHeapUsedBytes: mem ? Number(mem.usedJSHeapSize || 0) : 0,
              jsHeapTotalBytes: mem ? Number(mem.totalJSHeapSize || 0) : 0,
              jsHeapLimitBytes: mem ? Number(mem.jsHeapSizeLimit || 0) : 0,
              resourceEntries: resEntries ? resEntries.length : 0
            },
            dom: {
              nodes: document.getElementsByTagName('*').length,
              scripts: document.scripts ? document.scripts.length : 0,
              stylesheets: document.styleSheets ? document.styleSheets.length : 0,
              images: document.images ? document.images.length : 0,
              domParseMs: domParseMs,
              domContentLoadedMs: dclMs,
              mutBatchMs: Math.round(axLastMutMs * 10) / 10,
              mutBatches: axMutBatches,
              longTaskCount: axLongTaskCount,
              maxLongTaskMs: axMaxLongTaskMs
            },
            gpu: {
              compositorEnabled: Boolean(WEBCORE_GPU),
              kineticScrollEnabled: Boolean(WEBCORE_KINETIC),
              h264Hardware: Boolean(WEBCORE_H264),
              smartPerf: Boolean(SMART_PERF),
              gpuLayersEstimate: gpuLayerCount,
              frozen: Boolean(axTabFrozen)
            }
          };
        }
      }),
      configurable: true
    });
    if (PC_PROFILE) {
      Object.defineProperty(window, '__ASTRAVEX_PC__', {
        value: Object.freeze(PC_PROFILE),
        configurable: true
      });
    }
  } catch(e) {}

  if ((VPN_ON || WEBCORE_TRACKING) && !/(?:accounts\\.google\\.com|oauth|authorize|login)/i.test(BASE_URL)) {
    try {
      Object.defineProperty(navigator, 'globalPrivacyControl', { get: function(){ return true; }, configurable: true });
      Object.defineProperty(navigator, 'doNotTrack', { get: function(){ return '1'; }, configurable: true });
    } catch(e) {}
  }

  function unwrapTargetUrl(raw) {
    try {
      var s = String(raw || '').replace(/[\\r\\n\\x00-\\x1f]/g, '').trim();
      var p = new URL(s, BASE_URL || VORTEX_ORIGIN);
      if (p.origin === VORTEX_ORIGIN && (p.pathname === '/api/web-render' || p.pathname === '/api/proxy')) {
        var inner = p.searchParams.get('url');
        if (inner && /^https?:\\/\\//i.test(inner)) {
          s = inner;
          p = new URL(s);
        }
      }
      if (/(?:^|\\.)google\\.[a-z.]+$/i.test(p.hostname) && /^\\/url$/i.test(p.pathname)) {
        var gDest = p.searchParams.get('q') || p.searchParams.get('url');
        if (gDest && /^https?:\\/\\//i.test(gDest)) return gDest;
      }
      return s;
    } catch(e) { return String(raw || '').trim(); }
  }
  function makeRenderUrl(target) {
    var cleanTarget = unwrapTargetUrl(target);
    var q = '/api/web-render?url=' + encodeURIComponent(cleanTarget);
    if (!SHIELD_ON) q += '&shield=0';
    if (!DESKTOP_MODE) q += '&desktopMode=0';
    if (ENGINE_MODE && ENGINE_MODE !== 'auto_native') q += '&engine=' + encodeURIComponent(ENGINE_MODE);
    if (WEBCORE_CUSTOM_UA) q += '&customUa=' + encodeURIComponent(WEBCORE_CUSTOM_UA);
    if (WEBCORE_PLATFORM) q += '&platform=' + encodeURIComponent(WEBCORE_PLATFORM);
    if (WEBCORE_VENDOR) q += '&vendor=' + encodeURIComponent(WEBCORE_VENDOR);
    if (!WEBCORE_SELF_BUILD) q += '&selfBuild=0';
    if (!WEBCORE_GPU) q += '&gpu=0';
    if (!WEBCORE_KINETIC) q += '&kineticScroll=0';
    if (!WEBCORE_ISOLATION) q += '&frameIsolation=0';
    if (!WEBCORE_SANDBOX) q += '&jsSandbox=0';
    if (!WEBCORE_PARSER) q += '&codeParser=0';
    if (!WEBCORE_TRACKING) q += '&trackerShield=0';
    if (!WEBCORE_H264) q += '&h264=0';
    if (WEBCORE_SCREEN && WEBCORE_SCREEN !== 'native' && (GAME_MODE_ON || WEBCORE_SCREEN !== '1080p')) q += '&screenProfile=' + encodeURIComponent(WEBCORE_SCREEN);
    if (GAME_MODE_ON) {
      q += '&gameMode=1';
      if (GAME_SERVICE) q += '&gameService=' + encodeURIComponent(GAME_SERVICE);
      if (GAME_RES) q += '&gameRes=' + encodeURIComponent(GAME_RES);
      if (GAME_FPS) q += '&gameFps=' + encodeURIComponent(String(GAME_FPS));
      if (!GAME_BEHIND) q += '&gameBehind=0';
    }
    if (WEBCORE_ACCEPT_LANG) q += '&acceptLang=' + encodeURIComponent(WEBCORE_ACCEPT_LANG);
    if (FONT_SCALE && FONT_SCALE !== 100) q += '&fontScale=' + FONT_SCALE;
    if (DISPLAY_SCALE && DISPLAY_SCALE !== 100) q += '&displayScale=' + DISPLAY_SCALE;
    if (LANG_CODE && LANG_CODE !== 'ar') q += '&lang=' + encodeURIComponent(LANG_CODE);
    if (!VPN_ON) q += '&vpn=0';
    else {
      if (VPN_REGION && VPN_REGION !== 'auto') q += '&vpnRegion=' + encodeURIComponent(VPN_REGION);
      if (VPN_TIER && VPN_TIER !== 'free') q += '&vpnTier=' + encodeURIComponent(VPN_TIER);
    }
    if (PC_PROFILE && PC_PROFILE.pcId) q += '&pcId=' + encodeURIComponent(PC_PROFILE.pcId);
    if (DEVTOOLS_ACTIVE) q += '&devtools=1';
    return VORTEX_ORIGIN + q;
  }
  function makeProxyPathUrl(absStr) {
    try {
      var u = new URL(absStr);
      var proto = u.protocol.replace(/:$/, '').toLowerCase();
      var pathPart = u.pathname && u.pathname.charAt(0) === '/' ? u.pathname : '/' + (u.pathname || '');
      var unsafePath = u.href.length > 1400 || pathPart.indexOf('//') !== -1 || pathPart.indexOf('..') !== -1 || /%2f|%5c/i.test(pathPart) || /[^A-Za-z0-9\\-._~:\\/!$&'()*+,;=@%]/.test(pathPart) || (u.search && (/[\\s<>"{}|\\\\^\\x60\\[\\]]/.test(u.search) || /[^\\x21-\\x7e]/.test(u.search)));
      if (unsafePath) {
        return VORTEX_ORIGIN + '/api/web-proxy?url=' + encodeURIComponent(u.href);
      }
      return VORTEX_ORIGIN + '/api/px/' + proto + '/' + u.host + pathPart + u.search + u.hash;
    } catch(e) {
      return VORTEX_ORIGIN + '/api/web-proxy?url=' + encodeURIComponent(absStr);
    }
  }
  var NATIVE_PUSH_STATE = window.history && window.history.pushState ? window.history.pushState.bind(window.history) : null;
  var NATIVE_REPLACE_STATE = window.history && window.history.replaceState ? window.history.replaceState.bind(window.history) : null;
  // Expose the external site's real pathname & query string to SPA routers (TikTok, YouTube, GitHub) immediately before page scripts boot.
  try {
    if (NATIVE_REPLACE_STATE && window.location.pathname === '/api/web-render') {
      var initVirtualUrl = new URL(BASE_URL);
      var initVirtualPath = (initVirtualUrl.pathname || '/') + (initVirtualUrl.search || '') + (initVirtualUrl.hash || '');
      NATIVE_REPLACE_STATE(window.history.state, '', initVirtualPath);
    }
  } catch(e) {}
  // Isolate document.cookie per external site and sync JS-set cookies (tokens, locale, theme prefs) back to the server cookie jar.
  var setRawProxyCookie = function(rawStr) {
    try {
      var proto = typeof HTMLDocument !== 'undefined' && HTMLDocument.prototype ? HTMLDocument.prototype : Document.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'cookie') || Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
      if (desc && desc.set) desc.set.call(document, rawStr);
    } catch(e) {}
  };
  (function installSiteCookieSandbox() {
    try {
      var siteJar = Object.create(null);
      if (INITIAL_SITE_COOKIES && typeof INITIAL_SITE_COOKIES === 'object') {
        var initKeys = Object.keys(INITIAL_SITE_COOKIES);
        for (var ik = 0; ik < initKeys.length; ik++) {
          siteJar[initKeys[ik]] = String(INITIAL_SITE_COOKIES[initKeys[ik]] || '');
        }
      }
      var nativeCookieDesc =
        Object.getOwnPropertyDescriptor(Document.prototype, 'cookie') ||
        (typeof HTMLDocument !== 'undefined' && HTMLDocument.prototype ? Object.getOwnPropertyDescriptor(HTMLDocument.prototype, 'cookie') : null);
      if (!nativeCookieDesc || !nativeCookieDesc.configurable) return;
      var nativeFetchForCookie = window.fetch ? window.fetch.bind(window) : null;
      var cookieDescTarget = Object.prototype.hasOwnProperty.call(Document.prototype, 'cookie')
        ? Document.prototype
        : HTMLDocument.prototype;
      setRawProxyCookie = function(rawStr) {
        try {
          if (nativeCookieDesc.set) nativeCookieDesc.set.call(document, rawStr);
        } catch(e) {}
      };
      Object.defineProperty(cookieDescTarget, 'cookie', {
        configurable: true,
        enumerable: nativeCookieDesc.enumerable,
        get: function() {
          var pairs = [];
          var keys = Object.keys(siteJar);
          for (var i = 0; i < keys.length; i++) {
            pairs.push(keys[i] + '=' + siteJar[keys[i]]);
          }
          return pairs.join('; ');
        },
        set: function(val) {
          try {
            var line = String(val || '');
            var segs = line.split(';');
            var first = (segs[0] || '').trim();
            var eq = first.indexOf('=');
            if (eq <= 0) return;
            var cname = first.slice(0, eq).trim();
            var cval = first.slice(eq + 1).trim();
            if (!cname || cname === 'ax_px_ref') return;
            var removeIt = false;
            for (var j = 1; j < segs.length; j++) {
              var attr = segs[j].trim().toLowerCase();
              if (attr.indexOf('max-age=') === 0) {
                var ma = Number(attr.slice(8).trim());
                if (isFinite(ma) && ma <= 0) removeIt = true;
              } else if (attr.indexOf('expires=') === 0) {
                var exp = Date.parse(attr.slice(8).trim());
                if (isFinite(exp) && exp <= Date.now()) removeIt = true;
              }
            }
            if (removeIt) delete siteJar[cname];
            else siteJar[cname] = cval;
            if (nativeFetchForCookie) {
              nativeFetchForCookie(VORTEX_ORIGIN + '/api/px-cookie', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: BASE_URL, cookie: line.slice(0, 3400) }),
                keepalive: true
              }).catch(function(){});
            }
          } catch(e) {}
        }
      });
    } catch(e) {}
  })();
  try {
    Object.defineProperty(document, 'baseURI', {
      get: function(){ return makeProxyPathUrl(BASE_URL) || pxDocBase; },
      configurable: true
    });
    var pxDocBase = makeProxyPathUrl(BASE_URL);
  } catch(e) {}
  function postToParent(payload) {
    try { window.parent.postMessage(payload, '*'); } catch(e) {}
  }
  var ASTRAVEX_INTERNAL_API_RE = /^\\/api\\/(?:px\\/|px-cookie|web-proxy|web-render|web-prefetch|proxy\\b|pc\\/|themes\\/install-xpi|extensions\\/install-xpi|scrape\\b|site-install-check|direct-embed-check)/i;
  function toAbsUrl(raw) {
    try {
      var s = String(raw || '').trim();
      if (!s || s.startsWith('#') || s.startsWith('data:') || s.startsWith('blob:') || s.startsWith('javascript:') || s.startsWith('about:') || s.startsWith('mailto:') || ASTRAVEX_INTERNAL_API_RE.test(s)) return null;
      if (s.indexOf(VORTEX_ORIGIN) === 0) {
        var checkLocal = new URL(s);
        if (ASTRAVEX_INTERNAL_API_RE.test(checkLocal.pathname)) return null;
      }
      var u = new URL(s, BASE_URL);
      if (u.origin === VORTEX_ORIGIN) {
        if (ASTRAVEX_INTERNAL_API_RE.test(u.pathname)) return null;
        u = new URL(u.pathname + u.search + u.hash, BASE_URL);
      }
      if (/^https?:$/i.test(u.protocol)) return u.href;
    } catch(e) {}
    return null;
  }
  function rewriteProxiedUrl(raw) {
    var abs = toAbsUrl(raw);
    if (!abs) return null;
    return { upstream: abs, proxyUrl: makeProxyPathUrl(abs) };
  }
  var axBlockedReportPending = 0;
  var axBlockedHostsBatch = [];
  var axBlockedFlushTimer = null;
  var AX_AD_HOST_RE = /(?:^|\\.)(?:googlesyndication\\.com|doubleclick\\.net|googleadservices\\.com|adservice\\.google\\.[a-z.]+|imasdk\\.googleapis\\.com|googletagservices\\.com|googletagmanager\\.com|google-analytics\\.com|taboola\\.com|outbrain\\.com|mgid\\.com|criteo\\.(?:com|net)|adnxs\\.com|pubmatic\\.com|rubiconproject\\.com|openx\\.net|amazon-adsystem\\.com|popads\\.net|popcash\\.net|propellerads\\.(?:com|net)|exoclick\\.com|adsterra\\.com|trafficjunky\\.net|sharethrough\\.com|teads\\.tv|revcontent\\.com|quantserve\\.com|scorecardresearch\\.com|hotjar\\.com|clarity\\.ms|analytics\\.tiktok\\.com|ads-twitter\\.com|adcolony\\.com|unityads\\.unity3d\\.com|applovin\\.com|moatads\\.com|media\\.net|adsafeprotected\\.com|doubleverify\\.com|zedo\\.com|bidswitch\\.net|smartadserver\\.com|3lift\\.com|casalemedia\\.com|indexww\\.com|spotxchange\\.com|yieldmo\\.com|triplelift\\.com)$/i;
  var AX_AD_PATH_RE = /(?:\\/pagead\\/|\\/pcs\\/activeview|\\/gampad\\/ads|\\/ptracking|\\/api\\/stats\\/ads|\\/get_midroll_info|\\/adsense\\/|\\/adserver\\/|\\/vast(?:_|\\.(?:xml|json)|$)|\\/vpaid\\b|connect\\.facebook\\.net\\/[^/]+\\/fbevents\\.js|prebid(?:\\.min)?\\.js)/i;
  var AX_SAFE_CDN_HOST_RE = /(?:^|\\.)(?:fonts\\.googleapis\\.com|fonts\\.gstatic\\.com|cdnjs\\.cloudflare\\.com|cdn\\.jsdelivr\\.net|unpkg\\.com|use\\.fontawesome\\.com|kit\\.fontawesome\\.com|ka-f\\.fontawesome\\.com|githubassets\\.com|githubusercontent\\.com|wikimedia\\.org|gravatar\\.com|gstatic\\.com|ggpht\\.com|ytimg\\.com|googleusercontent\\.com)$/i;
  var AX_SAFE_CDN_SUB_RE = /^(?:cdn|static|fonts?|icons?|assets|img|images|avatars)[0-9.-]*\\./i;
  var AX_SAFE_ICON_FONT_RE = /\\.(?:woff2?|ttf|otf|eot|ico)(?:\\?|#|$)|\\/(?:fonts?|icons?|favicon|assets\\/icons?)\\//i;
  function reportBlockedAd(host) {
    axBlockedReportPending += 1;
    if (host && axBlockedHostsBatch.length < 6 && axBlockedHostsBatch.indexOf(host) === -1) {
      axBlockedHostsBatch.push(host);
    }
    if (!axBlockedFlushTimer) {
      axBlockedFlushTimer = setTimeout(function() {
        var c = axBlockedReportPending;
        var hosts = axBlockedHostsBatch.slice();
        axBlockedReportPending = 0;
        axBlockedHostsBatch = [];
        axBlockedFlushTimer = null;
        if (c > 0) postToParent({ type: 'vortex-blocked-ad', count: c, hosts: hosts });
      }, 280);
    }
  }
  function isBlockedAdUrl(absStr) {
    var effLevel = window.astraShieldLevel || SHIELD_LEVEL;
    if (!SHIELD_ON || effLevel === 'off' || !absStr) return false;
    try {
      var u = new URL(absStr, BASE_URL);
      var h = u.hostname.toLowerCase();
      var p = (u.pathname || '').toLowerCase();
      if (!AX_AD_HOST_RE.test(h)) {
        if (AX_SAFE_CDN_HOST_RE.test(h) || AX_SAFE_CDN_SUB_RE.test(h) || AX_SAFE_ICON_FONT_RE.test(p)) {
          return false;
        }
        if (/\\.(?:css|svg|png|webp|avif)(?:\\?|#|$)/i.test(p) && /(?:icon|logo|font|avatar|emoji|badge|sprite|static|cdn)/i.test(h + p)) {
          return false;
        }
      }
      if (AX_AD_HOST_RE.test(h)) {
        reportBlockedAd(h);
        return true;
      }
      if (effLevel !== 'low' && AX_AD_PATH_RE.test(u.pathname + u.search)) {
        reportBlockedAd(h);
        return true;
      }
    } catch(e) {}
    return false;
  }
  function collapseAdSpaceAncestors(el) {
    if ((window.astraShieldLevel || SHIELD_LEVEL) !== 'high') return;
    try {
      var cur = el && el.parentElement;
      for (var depth = 0; cur && depth < 3 && cur !== document.body && cur !== document.documentElement; depth++) {
        var tag = (cur.tagName || '').toUpperCase();
        if (tag === 'MAIN' || tag === 'ARTICLE' || tag === 'BODY' || tag === 'HTML' || tag === 'HEADER' || tag === 'NAV' || tag === 'FOOTER') break;
        if (cur.querySelector && cur.querySelector('video, main, article, form, h1, nav, header, input, button')) break;
        var hint = ((cur.id || '') + ' ' + (typeof cur.className === 'string' ? cur.className : '') + ' ' + (cur.getAttribute && (cur.getAttribute('aria-label') || '') || '')).toLowerCase();
        var isAdBox = /(?:^|\\s)(?:ad-slot|ad_slot|ad-banner|ad_banner|ad-box|ad_box|ad-wrap|ad-wrapper|ad-container|banner-ad|adslot|gpt-ad|taboola|outbrain|mgid)(?:$|\\s)/i.test(hint) || /^(?:ad-|ad_|google_ads|div-gpt-ad)/i.test(cur.id || '');
        var txt = (cur.textContent || '').replace(/\\s+/g, ' ').trim();
        var isAdLabelOnly = Boolean(txt) && txt.length <= 24 && /^(?:advertisement|sponsored|promoted|إعلان|محتوى ممول)$/i.test(txt);
        if (isAdBox || isAdLabelOnly) {
          var nextParent = cur.parentElement;
          cur.setAttribute('data-ax-ad-collapsed', '1');
          cur.style.setProperty('display', 'none', 'important');
          cur.style.setProperty('height', '0', 'important');
          cur.style.setProperty('min-height', '0', 'important');
          cur.style.setProperty('margin', '0', 'important');
          cur.style.setProperty('padding', '0', 'important');
          cur = nextParent;
          continue;
        }
        break;
      }
    } catch(e) {}
  }
  function stripAdsAndCollapseSpaces(root) {
    if (!SHIELD_ON || (window.astraShieldLevel || SHIELD_LEVEL) !== 'high') return;
    try {
      var scope = root && root.querySelectorAll ? root : document;
      var adNodes = scope.querySelectorAll('ins.adsbygoogle, [id^="google_ads"], [id^="div-gpt-ad"], [id^="aswift_"], [data-ad-slot], [data-ad-client], [data-google-query-id], .taboola, [id^="taboola"], .outbrain, [id^="outbrain"], .mgid, [id^="mgid"], amp-ad, amp-embed, amp-sticky-ad, ytd-ad-slot-renderer, ytd-banner-promo-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ytd-in-feed-ad-layout-renderer, #masthead-ad, #player-ads, .ytp-ad-overlay-container');
      for (var i = 0; i < adNodes.length && i < 60; i++) {
        var adEl = adNodes[i];
        if (!adEl || !adEl.parentNode) continue;
        collapseAdSpaceAncestors(adEl);
        try { adEl.parentNode.removeChild(adEl); } catch(e) { adEl.style.setProperty('display', 'none', 'important'); }
        reportBlockedAd('');
      }
      var nowYt = Date.now();
      if (/youtube\\.com/i.test(BASE_URL) && nowYt - axLastYtAdCheck > 1200) {
        axLastYtAdCheck = nowYt;
        var skipBtn = document.querySelector('button.ytp-ad-skip-button, .ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-overlay-close-button');
        if (skipBtn && typeof skipBtn.click === 'function') {
          try { skipBtn.click(); reportBlockedAd('youtube-ad'); } catch(e) {}
        }
        var adPlayer = document.querySelector('.html5-video-player.ad-showing video');
        if (adPlayer && isFinite(adPlayer.duration) && adPlayer.duration > 0) {
          try {
            adPlayer.muted = true;
            adPlayer.playbackRate = 16;
            if (adPlayer.currentTime < adPlayer.duration - 0.15) adPlayer.currentTime = adPlayer.duration - 0.1;
            reportBlockedAd('youtube-ad');
          } catch(e) {}
        }
      }
    } catch(e) {}
  }
  function stripAntiAdBlockWalls() {
    if (!SHIELD_ON || (window.astraShieldLevel || SHIELD_LEVEL) !== 'high') return;
    try {
      stripAdsAndCollapseSpaces(document);
      var wallNodes = document.querySelectorAll('[class~="adblock-modal"], [id^="adblock-"], [class~="fc-ab-root"], [id="fc-ab-root"]');
      var removedWall = false;
      for (var w = 0; w < wallNodes.length && w < 20; w++) {
        var wn = wallNodes[w];
        if (!wn || wn === document.body || wn === document.documentElement) continue;
        if (wn.querySelector && wn.querySelector('main, article, nav, header, footer, code, pre')) continue;
        try { wn.remove(); removedWall = true; reportBlockedAd('anti-adblock'); } catch(e) {}
      }
      if (removedWall) {
        try {
          if (document.body) document.body.style.removeProperty('overflow');
          if (document.documentElement) document.documentElement.style.removeProperty('overflow');
        } catch(e) {}
      }
    } catch(e) {}
  }
  var axSponsorTimer = null;
  var axCookieCleanTimer = null;
  var axCopyUnlockHandlers = null;
  var axGainBoostLevel = 1;
  var axOrigDprDesc = null;
  var axOrigScreenDescs = null;
  var axGameModeActive = false;
  var axOrigGetContext = null;
  var axGameMutationObserver = null;
  var axGameLayoutDebounce = null;
  var axGameFpsRaf = null;
  var axGameTargetDpr = 1.0;
  var axGameDprLevels = [0.55, 0.72, 0.86, 1.0, 1.25, 1.5];
  var axGameDprIndex = 3;
  var axGameGoodStreak = 0;
  var axGameResolutionPreset = GAME_RES || '1080p';
  var axGameTargetFpsVal = Number(GAME_FPS || 60);
  var axGameKeepBehindVal = GAME_BEHIND !== false;
  var axGameServiceId = GAME_SERVICE || 'custom-webgl';
  var AX_RES_CONFIGS = {
    '720p': { w: 1280, h: 720, dprIdx: 1, dpr: 0.72 },
    '900p': { w: 1600, h: 900, dprIdx: 2, dpr: 0.86 },
    '1080p': { w: 1920, h: 1080, dprIdx: 3, dpr: 1.0 },
    '1440p': { w: 2560, h: 1440, dprIdx: 4, dpr: 1.25 },
    '4k': { w: 3840, h: 2160, dprIdx: 5, dpr: 1.5 },
    'native': { w: 1920, h: 1080, dprIdx: 3, dpr: 1.0 }
  };

  function ensureAxStyleTag(id, cssText) {
    try {
      var host = document.head || document.documentElement;
      if (!host) return;
      var el = document.getElementById(id);
      if (!el) {
        el = document.createElement('style');
        el.id = id;
        host.appendChild(el);
      }
      if (el.textContent !== cssText) el.textContent = cssText;
    } catch(e) {}
  }
  function removeAxNode(id) {
    try { var n = document.getElementById(id); if (n) n.remove(); } catch(e) {}
  }
  var axGameFocusTimer = null;

  var axOrigRafFn = null;
  var axOrigCancelRafFn = null;
  var axRafMap = {};
  var axRafSeq = 1;
  var axLastRafTs = 0;

  function ensureAxGameRafWrapper() {
    if (axOrigRafFn || !window.requestAnimationFrame) return;
    axOrigRafFn = window.requestAnimationFrame;
    axOrigCancelRafFn = window.cancelAnimationFrame;
    window.cancelAnimationFrame = function(id) {
      var inner = axRafMap[id];
      if (inner) {
        delete axRafMap[id];
        return axOrigCancelRafFn.call(window, inner);
      }
      return axOrigCancelRafFn.call(window, id);
    };
    window.requestAnimationFrame = function(cb) {
      if (!axGameModeActive || axGameTargetFpsVal !== 30 || typeof cb !== 'function') {
        return axOrigRafFn.call(window, cb);
      }
      var extId = axRafSeq++;
      var step = function(ts) {
        if (!(extId in axRafMap)) return;
        if (!axLastRafTs || Math.abs(ts - axLastRafTs) < 2 || (ts - axLastRafTs) >= 31) {
          delete axRafMap[extId];
          axLastRafTs = ts;
          cb(ts);
        } else {
          axRafMap[extId] = axOrigRafFn.call(window, step);
        }
      };
      axRafMap[extId] = axOrigRafFn.call(window, step);
      return extId;
    };
  }

  function computeAxTargetDpr(resPreset) {
    var vw = Math.max(800, window.innerWidth || 1280);
    if (resPreset === '720p') return Math.max(0.50, Math.min(0.82, 1280 / vw));
    if (resPreset === '900p') return Math.max(0.65, Math.min(0.92, 1600 / vw));
    if (resPreset === '1080p') return Math.max(0.82, Math.min(1.08, 1920 / vw));
    if (resPreset === '1440p') return Math.max(1.0, Math.min(1.38, 2560 / vw));
    if (resPreset === '4k') return Math.max(1.25, Math.min(1.75, 3840 / vw));
    return 0.85;
  }

  function tuneAxLiveEngines(on, resPreset, tfps, dprVal) {
    try {
      var viewer = (window.geofs && window.geofs.api && window.geofs.api.viewer) || (window.Cesium && window.viewer) || null;
      if (viewer) {
        if (on) {
          viewer.resolutionScale = dprVal;
          if (typeof viewer.targetFrameRate !== 'undefined') viewer.targetFrameRate = tfps;
          if (resPreset === '720p' || resPreset === '900p') viewer.shadows = false;
          if (typeof viewer.terrainShadows !== 'undefined' && (resPreset === '720p' || resPreset === '900p')) viewer.terrainShadows = 0;
          if (viewer.scene) {
            try { viewer.scene.msaaSamples = 1; } catch(e) {}
            try { if (viewer.scene.postProcessStages && viewer.scene.postProcessStages.fxaa) viewer.scene.postProcessStages.fxaa.enabled = (resPreset === '1440p' || resPreset === '4k'); } catch(e) {}
            if (viewer.scene.globe) {
              viewer.scene.globe.maximumScreenSpaceError = (resPreset === '720p' ? 4.2 : resPreset === '900p' ? 3.0 : resPreset === '1080p' ? 2.2 : 1.6);
              viewer.scene.globe.tileCacheSize = (resPreset === '720p' ? 48 : 80);
            }
          }
        } else {
          viewer.resolutionScale = 1.0;
          if (viewer.scene && viewer.scene.globe) {
            viewer.scene.globe.maximumScreenSpaceError = 2.0;
            viewer.scene.globe.tileCacheSize = 100;
          }
        }
      }
    } catch(e) {}
  }

  function applyAxVirtualDpr(dprVal) {
    try {
      if (!axOrigDprDesc) {
        axOrigDprDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), 'devicePixelRatio');
      }
      axGameTargetDpr = dprVal;
      Object.defineProperty(window, 'devicePixelRatio', {
        configurable: true,
        get: function() { return axGameTargetDpr; }
      });
      // Notify game canvas/WebGL engines to re-fit their internal drawing buffer to the selected resolution
      try { window.dispatchEvent(new Event('resize')); } catch(e) {}
      tuneAxLiveEngines(axGameModeActive, axGameResolutionPreset, axGameTargetFpsVal, dprVal);
    } catch(e) {}
  }

  function applyAxGameScreenProfile(resPreset) {
    try {
      if (!resPreset || resPreset === 'native') {
        restoreAxGameScreenProfile();
        return;
      }
      var spec = AX_RES_CONFIGS[resPreset] || AX_RES_CONFIGS['1080p'];
      if (!axOrigScreenDescs && window.screen) {
        var scrProto = Object.getPrototypeOf(window.screen);
        axOrigScreenDescs = {
          width: Object.getOwnPropertyDescriptor(window.screen, 'width') || (scrProto && Object.getOwnPropertyDescriptor(scrProto, 'width')),
          height: Object.getOwnPropertyDescriptor(window.screen, 'height') || (scrProto && Object.getOwnPropertyDescriptor(scrProto, 'height')),
          availWidth: Object.getOwnPropertyDescriptor(window.screen, 'availWidth') || (scrProto && Object.getOwnPropertyDescriptor(scrProto, 'availWidth')),
          availHeight: Object.getOwnPropertyDescriptor(window.screen, 'availHeight') || (scrProto && Object.getOwnPropertyDescriptor(scrProto, 'availHeight'))
        };
      }
      if (window.screen) {
        Object.defineProperty(window.screen, 'width', { configurable: true, get: function() { return spec.w; } });
        Object.defineProperty(window.screen, 'height', { configurable: true, get: function() { return spec.h; } });
        Object.defineProperty(window.screen, 'availWidth', { configurable: true, get: function() { return spec.w; } });
        Object.defineProperty(window.screen, 'availHeight', { configurable: true, get: function() { return spec.h; } });
      }
    } catch(e) {}
  }

  function restoreAxGameScreenProfile() {
    try {
      if (axOrigScreenDescs && window.screen) {
        var keys = ['width', 'height', 'availWidth', 'availHeight'];
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (axOrigScreenDescs[k]) {
            try { Object.defineProperty(window.screen, k, axOrigScreenDescs[k]); } catch(e) {}
          } else {
            try { delete window.screen[k]; } catch(e) {}
          }
        }
      }
      axOrigScreenDescs = null;
    } catch(e) {}
  }

  var axGameContextLostCount = 0;
  var axGameLastCanvas = null;
  function updateAxGameHud(fpsVal, msVal) {
    try {
      removeAxNode('ax-game-hud-overlay');
      if (!axGameModeActive) return;
      var scalePct = Math.round(axGameTargetDpr * 100);
      var off = window.__axServerOffloadStats || null;
      var offCount = off ? (Number(off.strippedScripts || 0) + Number(off.strippedFrames || 0) + Number(off.strippedWidgets || 0) + Number(off.deferredMedia || 0)) : 0;
      var savedKb = off ? Math.round((Number(off.bytesSaved || 0) / 1024) * 10) / 10 : 0;
      postToParent({
        type: 'vortex-game-stats',
        fps: Math.round(fpsVal),
        frameMs: Number(msVal.toFixed(1)),
        scalePct: scalePct,
        ctxLost: axGameContextLostCount,
        serviceId: axGameServiceId,
        nativeBoost: false,
        serverOffload: Boolean(off && off.serverOffload),
        offloaded: offCount,
        bytesSavedKb: savedKb
      });
    } catch(e) {}
  }

  function bindAxCanvasShield(cvs) {
    try {
      if (!cvs || cvs.__axShieldBound) return;
      cvs.__axShieldBound = true;
      axGameLastCanvas = cvs;
      cvs.addEventListener('webglcontextlost', function(ev) {
        try {
          if (axGameModeActive) {
            ev.preventDefault();
            axGameContextLostCount++;
            if (axGameDprIndex > 0) {
              axGameDprIndex = Math.max(0, axGameDprIndex - 1);
              applyAxVirtualDpr(axGameDprLevels[axGameDprIndex]);
            }
            if (window.performance && performance.clearResourceTimings) {
              performance.clearResourceTimings();
            }
          }
        } catch(e) {}
      }, true);
    } catch(e) {}
  }

  function patchCanvasForGameMode(enable) {
    try {
      if (!window.HTMLCanvasElement || !HTMLCanvasElement.prototype) return;
      if (enable && !axOrigGetContext) {
        axOrigGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, attrs) {
          bindAxCanvasShield(this);
          if (axGameModeActive && (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl')) {
            var nextAttrs = {};
            if (attrs && typeof attrs === 'object') {
              for (var k in attrs) {
                if (Object.prototype.hasOwnProperty.call(attrs, k)) nextAttrs[k] = attrs[k];
              }
            }
            if (nextAttrs.antialias === undefined || nextAttrs.antialias === true) nextAttrs.antialias = false;
            if (nextAttrs.preserveDrawingBuffer === undefined) nextAttrs.preserveDrawingBuffer = false;
            if (nextAttrs.desynchronized === undefined) nextAttrs.desynchronized = true;
            nextAttrs.failIfMajorPerformanceCaveat = false;
            nextAttrs.powerPreference = 'high-performance';
            return axOrigGetContext.call(this, type, nextAttrs);
          }
          var ctx = axOrigGetContext.call(this, type, attrs);
          if (axGameModeActive && ctx && type === '2d') {
            try {
              if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = axGameTargetDpr >= 1.2 ? 'high' : 'low';
            } catch(e) {}
          }
          return ctx;
        };
      } else if (!enable && axOrigGetContext) {
        HTMLCanvasElement.prototype.getContext = axOrigGetContext;
        axOrigGetContext = null;
      }
      if (enable) {
        var existingCanvases = document.querySelectorAll('canvas');
        for (var ci = 0; ci < existingCanvases.length && ci < 16; ci++) {
          bindAxCanvasShield(existingCanvases[ci]);
        }
      }
    } catch(e) {}
  }

  function stopAxGameFpsGovernor() {
    var cancelFn = axOrigCancelRafFn || window.cancelAnimationFrame;
    if (axGameFpsRaf && typeof cancelFn === 'function') {
      cancelFn.call(window, axGameFpsRaf);
    }
    axGameFpsRaf = null;
    axGameGoodStreak = 0;
  }

  function startAxGameFpsGovernor() {
    stopAxGameFpsGovernor();
    ensureAxGameRafWrapper();
    var rafFn = axOrigRafFn || window.requestAnimationFrame;
    if (!axGameModeActive || typeof rafFn !== 'function') return;
    var winStart = (window.performance && performance.now) ? performance.now() : Date.now();
    var frames = 0;
    var isHeavySim = (axGameServiceId === 'geofs' || axGameServiceId === 'roadarium' || axGameServiceId === 'horizon-flight');
    var minFloorFps = axGameTargetFpsVal >= 120 ? 52 : (axGameTargetFpsVal === 30 ? 21 : (isHeavySim ? 36 : 32));
    var targetCap = computeAxTargetDpr(axGameResolutionPreset);
    axGameDprLevels = [0.48, Math.max(0.52, Number((targetCap * 0.76).toFixed(2))), Math.max(0.56, Number((targetCap * 0.88).toFixed(2))), Number(targetCap.toFixed(2))];
    axGameDprIndex = axGameDprLevels.length - 1;
    function tick(now) {
      if (!axGameModeActive) return;
      if (document.hidden) {
        winStart = now;
        frames = 0;
        axGameFpsRaf = rafFn.call(window, tick);
        return;
      }
      frames++;
      var elapsed = now - winStart;
      if (elapsed >= 1000) {
        var fps = (frames * 1000) / elapsed;
        var frameMs = elapsed / Math.max(1, frames);
        frames = 0;
        winStart = now;
        if (fps < minFloorFps && axGameDprIndex > 0) {
          axGameGoodStreak = 0;
          axGameDprIndex--;
          applyAxVirtualDpr(axGameDprLevels[axGameDprIndex]);
        } else if (fps >= (minFloorFps + 16) && axGameDprIndex < axGameDprLevels.length - 1) {
          axGameGoodStreak++;
          if (axGameGoodStreak >= 3) {
            axGameGoodStreak = 0;
            axGameDprIndex++;
            applyAxVirtualDpr(axGameDprLevels[axGameDprIndex]);
          }
        } else {
          axGameGoodStreak = 0;
        }
        tuneAxLiveEngines(true, axGameResolutionPreset, axGameTargetFpsVal, axGameTargetDpr);
        updateAxGameHud(fps, frameMs);
      }
      axGameFpsRaf = rafFn.call(window, tick);
    }
    axGameFpsRaf = rafFn.call(window, tick);
  }

  function clearAxGameMarks() {
    var surf = document.querySelectorAll('[data-ax-game-surface="1"]');
    for (var s = 0; s < surf.length; s++) surf[s].removeAttribute('data-ax-game-surface');
    var ancs = document.querySelectorAll('[data-ax-game-anc="1"]');
    for (var a = 0; a < ancs.length; a++) ancs[a].removeAttribute('data-ax-game-anc');
  }

  function isolateActiveGameSurface() {
    if (!axGameModeActive) return;
    try {
      clearAxGameMarks();
      var isNativeSimHud = (axGameServiceId === 'geofs' || axGameServiceId === 'roadarium' || axGameServiceId === 'horizon-flight');
      if (!axGameKeepBehindVal || isNativeSimHud) {
        document.documentElement.removeAttribute('data-ax-magic-game');
        return;
      }
      var best = null;
      var bestScore = 0;
      var vw = window.innerWidth || 1024;
      var vh = window.innerHeight || 768;
      var candidates = document.querySelectorAll('video, canvas, iframe, #game, #game-container, #gameContainer, #unity-container, [id*="game-frame" i], [class*="game-canvas" i], [id*="player-container" i], [class*="stream" i] video, [data-testid*="stream" i]');
      for (var i = 0; i < candidates.length && i < 80; i++) {
        var el = candidates[i];
        if (!el || el.id === 'ax-plugin-speed-bar' || el.id === 'ax-plugin-vol-bar') continue;
        var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
        if (!rect) continue;
        var area = rect.width * rect.height;
        var isLiveVideo = el.tagName === 'VIDEO' && ((el.videoWidth && el.videoWidth > 0) || el.readyState >= 2 || el.srcObject);
        var isActiveCanvas = el.tagName === 'CANVAS' && el.width >= 200 && el.height >= 140;
        var weight = isLiveVideo ? 1.85 : isActiveCanvas ? 1.35 : 1.0;
        var score = area * weight;
        if (rect.width >= 240 && rect.height >= 150 && score > bestScore && area >= (vw * vh * 0.07)) {
          bestScore = score;
          best = el;
        }
      }
      if (best) {
        best.setAttribute('data-ax-game-surface', '1');
        document.documentElement.setAttribute('data-ax-magic-game', '1');
        // Keep ancestor chain visible so the game surface paints cleanly without clipping
        var anc = best.parentElement;
        while (anc && anc !== document.documentElement) {
          anc.setAttribute('data-ax-game-anc', '1');
          anc = anc.parentElement;
        }
        try {
          if (best.tagName === 'CANVAS' && best.width && best.height) {
            best.style.imageRendering = axGameTargetDpr >= 1.15 ? 'crisp-edges' : 'auto';
          } else if (best.tagName === 'VIDEO') {
            best.style.objectFit = 'contain';
          }
        } catch(e) {}
      } else {
        document.documentElement.removeAttribute('data-ax-magic-game');
      }
    } catch(e) {}
  }

  function scheduleGameLayoutScan() {
    if (!axGameModeActive) return;
    if (axGameLayoutDebounce) return;
    axGameLayoutDebounce = window.setTimeout(function() {
      axGameLayoutDebounce = null;
      isolateActiveGameSurface();
    }, 320);
  }

  function applyAxGameMode(enabled, opts) {
    try {
      var on = Boolean(enabled);
      if (opts && typeof opts === 'object') {
        if (opts.resolution && AX_RES_CONFIGS[opts.resolution]) axGameResolutionPreset = opts.resolution;
        if (opts.targetFps) axGameTargetFpsVal = Number(opts.targetFps) || 60;
        if (typeof opts.keepBehind === 'boolean') axGameKeepBehindVal = opts.keepBehind;
        if (opts.serviceId) axGameServiceId = String(opts.serviceId);
      }
      axGameModeActive = on;
      if (on) {
        var resSpec = AX_RES_CONFIGS[axGameResolutionPreset] || AX_RES_CONFIGS['1080p'];
        document.documentElement.setAttribute('data-ax-game-mode', '1');
        document.documentElement.setAttribute('data-ax-game-res', axGameResolutionPreset);
        document.documentElement.setAttribute('data-ax-game-service', axGameServiceId);
        ensureAxStyleTag(
          'ax-game-mode-css',
          'html[data-ax-game-mode="1"] *:not(canvas):not(video){box-shadow:none!important;text-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}' +
          'html[data-ax-game-mode="1"] *:not(canvas):not(video):not([class*="game" i]):not([id*="game" i]):not([class*="play" i]):not([class*="player" i]){transition-duration:0s!important;}' +
          'html[data-ax-game-mode="1"] canvas,html[data-ax-game-mode="1"] video{transform:translateZ(0)!important;will-change:transform!important;touch-action:none!important;contain:layout style paint!important;}' +
          'html[data-ax-game-mode="1"] body{overscroll-behavior:none!important;-webkit-user-select:none!important;user-select:none!important;background:#000!important;}' +
          'html[data-ax-game-mode="1"] [class*="ad-banner" i],html[data-ax-game-mode="1"] [id*="ad_container" i],html[data-ax-game-mode="1"] [class*="cookie" i][style*="fixed"],html[data-ax-game-mode="1"] .adsbygoogle,html[data-ax-game-mode="1"] footer,html[data-ax-game-mode="1"] aside,html[data-ax-game-mode="1"] [class*="comment" i]{display:none!important;pointer-events:none!important;content-visibility:auto!important;}' +
          'html[data-ax-magic-game="1"] body > *:not([data-ax-game-anc="1"]):not([data-ax-game-surface="1"]):not(#ax-plugin-speed-bar):not(#ax-plugin-vol-bar){opacity:0!important;visibility:hidden!important;pointer-events:none!important;animation-play-state:paused!important;contain:strict!important;}' +
          'html[data-ax-magic-game="1"] body > *:not([data-ax-game-anc="1"]):not([data-ax-game-surface="1"]) *{animation-play-state:paused!important;transition-duration:0s!important;}' +
          'html[data-ax-magic-game="1"] [data-ax-game-surface="1"]{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:100vw!important;max-height:100vh!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:#000!important;object-fit:contain!important;z-index:2147483000!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;}'
        );
        patchCanvasForGameMode(true);
        ensureAxGameRafWrapper();
        var computedDpr = computeAxTargetDpr(axGameResolutionPreset);
        axGameDprLevels = [0.48, Math.max(0.52, Number((computedDpr * 0.76).toFixed(2))), Math.max(0.56, Number((computedDpr * 0.88).toFixed(2))), Number(computedDpr.toFixed(2))];
        axGameDprIndex = axGameDprLevels.length - 1;
        if (axGameResolutionPreset === 'native') {
          restoreAxGameScreenProfile();
          if (axOrigDprDesc) {
            try { Object.defineProperty(window, 'devicePixelRatio', axOrigDprDesc); } catch(e) {}
          }
          tuneAxLiveEngines(true, axGameResolutionPreset, axGameTargetFpsVal, 1.0);
        } else {
          applyAxGameScreenProfile(axGameResolutionPreset);
          applyAxVirtualDpr(computedDpr);
        }
        try {
          if (window.performance && typeof window.performance.clearResourceTimings === 'function') {
            window.performance.clearResourceTimings();
          }
        } catch(e) {}
        isolateActiveGameSurface();
        if (axGameFocusTimer) window.clearInterval(axGameFocusTimer);
        var focusChecks = 0;
        axGameFocusTimer = window.setInterval(function() {
          focusChecks++;
          if (!axGameModeActive || focusChecks > 12) {
            if (axGameFocusTimer) { window.clearInterval(axGameFocusTimer); axGameFocusTimer = null; }
            return;
          }
          isolateActiveGameSurface();
        }, 900);
        if (typeof window.MutationObserver === 'function' && !axGameMutationObserver && document.documentElement) {
          axGameMutationObserver = new MutationObserver(function(mutations) {
            for (var m = 0; m < mutations.length; m++) {
              if (mutations[m].addedNodes && mutations[m].addedNodes.length > 0) {
                scheduleGameLayoutScan();
                break;
              }
            }
          });
          axGameMutationObserver.observe(document.documentElement, { childList: true, subtree: true });
        }
        startAxGameFpsGovernor();
      } else {
        document.documentElement.removeAttribute('data-ax-game-mode');
        document.documentElement.removeAttribute('data-ax-magic-game');
        document.documentElement.removeAttribute('data-ax-game-res');
        document.documentElement.removeAttribute('data-ax-game-service');
        stopAxGameFpsGovernor();
        patchCanvasForGameMode(false);
        restoreAxGameScreenProfile();
        if (axGameFocusTimer) { window.clearInterval(axGameFocusTimer); axGameFocusTimer = null; }
        if (axGameLayoutDebounce) { window.clearTimeout(axGameLayoutDebounce); axGameLayoutDebounce = null; }
        if (axGameMutationObserver) { try { axGameMutationObserver.disconnect(); } catch(e) {} axGameMutationObserver = null; }
        clearAxGameMarks();
        removeAxNode('ax-game-mode-css');
        removeAxNode('ax-game-hud-overlay');
        tuneAxLiveEngines(false, axGameResolutionPreset, 60, 1.0);
        try {
          if (axOrigDprDesc) {
            Object.defineProperty(window, 'devicePixelRatio', axOrigDprDesc);
            window.dispatchEvent(new Event('resize'));
          }
        } catch(e) {}
      }
    } catch(e) {}
  }
  function clickVideoAdSkipButtons() {
    try {
      var skipSel = '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, [class*="skip-ad" i], [id*="skip-ad" i], button[aria-label*="Skip" i], button[aria-label*="تخطي"]';
      var btns = document.querySelectorAll(skipSel);
      for (var i = 0; i < btns.length; i++) {
        try { btns[i].click(); reportBlockedAd('video-ad-skip'); } catch(e) {}
      }
      var adShowing = document.querySelector('.ad-showing, .ad-interrupting');
      if (adShowing) {
        var vids = document.querySelectorAll('video');
        for (var v = 0; v < vids.length; v++) {
          try {
            if (!isNaN(vids[v].duration) && vids[v].duration > 0 && vids[v].duration < 180) {
              vids[v].muted = true;
              vids[v].currentTime = Math.max(vids[v].currentTime, vids[v].duration - 0.1);
            } else {
              vids[v].playbackRate = 8;
            }
          } catch(e) {}
        }
      }
      var overlaySel = '.ytp-ad-overlay-container, .ytp-ad-overlay-slot, #player-ads, ytd-action-companion-ad-renderer, ytd-ad-slot-renderer, ytd-promoted-sparkles-web-renderer';
      var ovs = document.querySelectorAll(overlaySel);
      for (var o = 0; o < ovs.length; o++) {
        try { ovs[o].style.setProperty('display', 'none', 'important'); } catch(e) {}
      }
    } catch(e) {}
  }
  function cleanCookieWallsAndTrackers() {
    try {
      var cookieSel = '[id*="onetrust" i], [id*="cookiebot" i], [class*="cookie-banner" i], [class*="cookie-consent" i], [class*="gdpr-banner" i], .fc-consent-root, .qc-cmp2-container, [aria-label*="cookie consent" i]';
      var nodes = document.querySelectorAll(cookieSel);
      for (var i = 0; i < nodes.length && i < 12; i++) {
        var n = nodes[i];
        if (!n || n === document.body || n === document.documentElement) continue;
        if (n.querySelector && n.querySelector('main, article')) continue;
        try { n.style.setProperty('display', 'none', 'important'); } catch(e) {}
      }
      if (document.body) {
        var bs = window.getComputedStyle(document.body);
        if (bs && bs.overflow === 'hidden' && nodes.length > 0) {
          document.body.style.setProperty('overflow', 'auto', 'important');
        }
      }
      try {
        var u = new URL(location.href);
        var stripKeys = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','fbclid','gclid','yclid','mc_cid','mc_eid','ref_src'];
        var changed = false;
        for (var k = 0; k < stripKeys.length; k++) {
          if (u.searchParams.has(stripKeys[k])) { u.searchParams.delete(stripKeys[k]); changed = true; }
        }
        if (changed && history && history.replaceState) {
          history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
        }
      } catch(e) {}
    } catch(e) {}
  }
  function setAxCopyUnlock(on) {
    try {
      if (on) {
        ensureAxStyleTag('ax-plugin-copy-css', '*{user-select:text!important;-webkit-user-select:text!important;-moz-user-select:text!important;}');
        if (!axCopyUnlockHandlers) {
          var stopFn = function(ev) { try { ev.stopImmediatePropagation(); } catch(e) {} };
          var evNames = ['copy','cut','paste','selectstart'];
          for (var i = 0; i < evNames.length; i++) {
            document.addEventListener(evNames[i], stopFn, true);
          }
          axCopyUnlockHandlers = { fn: stopFn, evs: evNames };
        }
      } else {
        removeAxNode('ax-plugin-copy-css');
        if (axCopyUnlockHandlers) {
          for (var j = 0; j < axCopyUnlockHandlers.evs.length; j++) {
            document.removeEventListener(axCopyUnlockHandlers.evs[j], axCopyUnlockHandlers.fn, true);
          }
          axCopyUnlockHandlers = null;
        }
      }
    } catch(e) {}
  }
  function setAxVideoSpeedWidget(on) {
    try {
      if (!on) { removeAxNode('ax-plugin-speed-bar'); return; }
      if (document.getElementById('ax-plugin-speed-bar')) return;
      var hasMedia = document.querySelector('video, audio');
      if (!hasMedia && !/(youtube|rutube|vimeo|twitch|dailymotion|vk\\.com)/i.test(BASE_URL)) return;
      var bar = document.createElement('div');
      bar.id = 'ax-plugin-speed-bar';
      bar.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:2147483640;display:flex;align-items:center;gap:4px;padding:5px 8px;border-radius:12px;background:rgba(10,15,30,0.9);border:1px solid rgba(56,189,248,0.45);color:#f1f5f9;font:700 11px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
      var lbl = document.createElement('span');
      lbl.textContent = 'SPD';
      lbl.style.cssText = 'color:#38bdf8;margin-right:2px;font-size:10px;';
      bar.appendChild(lbl);
      var speeds = [1, 1.25, 1.5, 2, 3];
      for (var i = 0; i < speeds.length; i++) {
        (function(sp) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = sp + 'x';
          b.style.cssText = 'padding:3px 6px;border-radius:7px;border:0;cursor:pointer;font:700 11px system-ui;background:rgba(255,255,255,0.1);color:#f8fafc;';
          b.onclick = function() {
            var els = document.querySelectorAll('video, audio');
            for (var v = 0; v < els.length; v++) {
              try { els[v].playbackRate = sp; } catch(e) {}
            }
            var allBtns = bar.querySelectorAll('button');
            for (var k = 0; k < allBtns.length; k++) {
              allBtns[k].style.background = 'rgba(255,255,255,0.1)';
              allBtns[k].style.color = '#f8fafc';
            }
            b.style.background = '#0ea5e9';
            b.style.color = '#fff';
          };
          bar.appendChild(b);
        })(speeds[i]);
      }
      var closeB = document.createElement('button');
      closeB.type = 'button';
      closeB.textContent = '×';
      closeB.style.cssText = 'padding:2px 5px;border-radius:6px;border:0;cursor:pointer;background:transparent;color:#94a3b8;font:700 13px system-ui;';
      closeB.onclick = function() { bar.remove(); };
      bar.appendChild(closeB);
      (document.body || document.documentElement).appendChild(bar);
    } catch(e) {}
  }
  function applyMediaGainBoost(level) {
    try {
      axGainBoostLevel = level;
      var els = document.querySelectorAll('video, audio');
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        try {
          if (!el.__axBoostNode) {
            var ctx = new AC();
            var src = ctx.createMediaElementSource(el);
            var gain = ctx.createGain();
            src.connect(gain);
            gain.connect(ctx.destination);
            el.__axBoostNode = { ctx: ctx, gain: gain };
          }
          if (el.__axBoostNode.ctx.state === 'suspended') {
            el.__axBoostNode.ctx.resume().catch(function(){});
          }
          el.__axBoostNode.gain.gain.value = level;
        } catch(e) {}
      }
    } catch(e) {}
  }
  function setAxVolumeBoosterWidget(on) {
    try {
      if (!on) {
        removeAxNode('ax-plugin-vol-bar');
        applyMediaGainBoost(1);
        return;
      }
      if (document.getElementById('ax-plugin-vol-bar')) return;
      var bar = document.createElement('div');
      bar.id = 'ax-plugin-vol-bar';
      bar.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2147483640;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:12px;background:rgba(10,15,30,0.9);border:1px solid rgba(16,185,129,0.5);color:#f1f5f9;font:700 11px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
      var txt = document.createElement('span');
      txt.textContent = 'VOL ' + Math.round(axGainBoostLevel * 100) + '%';
      txt.style.color = '#34d399';
      var slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '100';
      slider.max = '250';
      slider.step = '25';
      slider.value = String(Math.round(axGainBoostLevel * 100));
      slider.style.cssText = 'width:82px;accent-color:#10b981;cursor:pointer;';
      slider.oninput = function() {
        var lvl = Number(slider.value) / 100;
        txt.textContent = 'VOL ' + slider.value + '%';
        applyMediaGainBoost(lvl);
      };
      var closeB = document.createElement('button');
      closeB.type = 'button';
      closeB.textContent = '×';
      closeB.style.cssText = 'padding:1px 5px;border:0;cursor:pointer;background:transparent;color:#94a3b8;font:700 13px system-ui;';
      closeB.onclick = function() { bar.remove(); };
      bar.appendChild(txt);
      bar.appendChild(slider);
      bar.appendChild(closeB);
      (document.body || document.documentElement).appendChild(bar);
      applyMediaGainBoost(axGainBoostLevel > 1 ? axGainBoostLevel : 1.5);
      slider.value = String(Math.round((axGainBoostLevel > 1 ? axGainBoostLevel : 1.5) * 100));
      txt.textContent = 'VOL ' + slider.value + '%';
    } catch(e) {}
  }
  function formatInlineJsonIfApplicable() {
    try {
      var pre = document.querySelector('pre');
      if (!pre || pre.getAttribute('data-ax-json-done') === '1') return;
      var raw = (pre.textContent || '').trim();
      if (!raw || (raw[0] !== '{' && raw[0] !== '[')) return;
      var parsed = JSON.parse(raw);
      pre.setAttribute('data-ax-json-done', '1');
      pre.textContent = JSON.stringify(parsed, null, 2);
      ensureAxStyleTag('ax-plugin-json-css', 'pre[data-ax-json-done="1"]{background:#0b1120!important;color:#38bdf8!important;padding:18px!important;border-radius:14px!important;font-family:ui-monospace,SFMono-Regular,Consolas,monospace!important;font-size:13px!important;line-height:1.6!important;white-space:pre-wrap!important;border:1px solid rgba(56,189,248,0.25)!important;}');
    } catch(e) {}
  }
  function applyInstalledPluginsPayload(pluginList) {
    try {
      var cssParts = [];
      var wantShield = false;
      var wantSponsorSkip = false;
      var wantVideoSpeed = false;
      var wantVolBoost = false;
      var wantCopyUnlock = false;
      var wantPrivacyClean = false;
      var wantReaderFocus = false;
      var wantDarkBoost = false;
      var wantFontCrisp = false;
      var wantJsonFormat = false;
      if (Array.isArray(pluginList)) {
        for (var i = 0; i < pluginList.length; i++) {
          var pl = pluginList[i];
          if (!pl || !pl.enabled) continue;
          var label = String((pl.id || '') + ' ' + (pl.name || '') + ' ' + (pl.category || '')).toLowerCase();
          if (label.indexOf('ublock') !== -1 || label.indexOf('adblock') !== -1 || label.indexOf('adguard') !== -1 || label.indexOf('ad-shield') !== -1 || label.indexOf('shield') !== -1 || label.indexOf('ghostery') !== -1) {
            wantShield = true;
          }
          if (label.indexOf('sponsor') !== -1 || label.indexOf('skip') !== -1 || label.indexOf('adskip') !== -1) {
            wantSponsorSkip = true;
          }
          if (label.indexOf('video-speed') !== -1 || label.indexOf('speed') !== -1 || label.indexOf('playback') !== -1 || label.indexOf('tempo') !== -1) {
            wantVideoSpeed = true;
          }
          if (label.indexOf('volume') !== -1 || label.indexOf('booster') !== -1 || label.indexOf('audio') !== -1 || label.indexOf('sound') !== -1) {
            wantVolBoost = true;
          }
          if (label.indexOf('copy-unlock') !== -1 || label.indexOf('copy') !== -1 || label.indexOf('unlock') !== -1 || label.indexOf('right-click') !== -1) {
            wantCopyUnlock = true;
          }
          if (label.indexOf('privacy-clean') !== -1 || label.indexOf('cookie') !== -1 || label.indexOf('consent') !== -1 || label.indexOf('gdpr') !== -1 || label.indexOf('privacy') !== -1) {
            wantPrivacyClean = true;
          }
          if (label.indexOf('reader-focus') !== -1 || label.indexOf('reader') !== -1 || label.indexOf('focus') !== -1) {
            wantReaderFocus = true;
          }
          if (label.indexOf('dark-boost') !== -1 || label.indexOf('darkreader') !== -1 || label.indexOf('dark') !== -1 || label.indexOf('night') !== -1 || label.indexOf('noir') !== -1) {
            wantDarkBoost = true;
          }
          if (label.indexOf('font-crisp') !== -1 || label.indexOf('font') !== -1 || label.indexOf('arabic') !== -1) {
            wantFontCrisp = true;
          }
          if (label.indexOf('json-formatter') !== -1 || label.indexOf('json') !== -1 || label.indexOf('formatter') !== -1 || label.indexOf('inspector') !== -1) {
            wantJsonFormat = true;
          }
        }
      }
      if (wantShield) {
        stripAntiAdBlockWalls();
        cssParts.push('.adsbygoogle, [id^="google_ads_"], [id^="div-gpt-ad"], [class*="ad-slot" i], [class*="sponsored-ad" i], ins.adsbygoogle, iframe[src*="doubleclick"], iframe[src*="googlesyndication"]{display:none!important;visibility:hidden!important;height:0!important;width:0!important;}');
      }
      if (wantReaderFocus) {
        cssParts.push('aside, [role="complementary"], [class*="sidebar" i], [class*="newsletter" i], [class*="sticky-banner" i]{opacity:0.15!important;max-height:0!important;overflow:hidden!important;} article, main{max-width:820px!important;margin-left:auto!important;margin-right:auto!important;font-size:1.06em!important;line-height:1.78!important;}');
      }
      if (wantDarkBoost) {
        cssParts.push('html{filter:invert(0.92) hue-rotate(180deg)!important;background:#0e121c!important;} img,video,picture,canvas,svg,iframe,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important;}');
      }
      if (wantFontCrisp) {
        cssParts.push('body,p,li,h1,h2,h3,h4,a,button,input,textarea{font-family:"Segoe UI","Tajawal","Cairo","Noto Sans Arabic","Noto Sans",system-ui,sans-serif!important;-webkit-font-smoothing:antialiased!important;text-rendering:optimizeLegibility!important;}');
      }
      if (cssParts.length > 0) {
        ensureAxStyleTag('vortex-active-plugins-css', cssParts.join('\\n'));
      } else {
        removeAxNode('vortex-active-plugins-css');
      }
      if (wantSponsorSkip) {
        clickVideoAdSkipButtons();
        if (!axSponsorTimer) axSponsorTimer = window.setInterval(clickVideoAdSkipButtons, 950);
      } else if (axSponsorTimer) {
        window.clearInterval(axSponsorTimer);
        axSponsorTimer = null;
      }
      if (wantPrivacyClean) {
        cleanCookieWallsAndTrackers();
        if (!axCookieCleanTimer) axCookieCleanTimer = window.setInterval(cleanCookieWallsAndTrackers, 2600);
      } else if (axCookieCleanTimer) {
        window.clearInterval(axCookieCleanTimer);
        axCookieCleanTimer = null;
      }
      setAxCopyUnlock(wantCopyUnlock);
      setAxVideoSpeedWidget(wantVideoSpeed);
      setAxVolumeBoosterWidget(wantVolBoost);
      if (wantJsonFormat) formatInlineJsonIfApplicable();
    } catch(e) {}
  }
  if (GAME_MODE_ON) {
    applyAxGameMode(true, {
      serviceId: GAME_SERVICE,
      resolution: GAME_RES,
      targetFps: GAME_FPS,
      keepBehind: GAME_BEHIND
    });
  }
  function isUnproxiedAssetUrl(val) {
    return Boolean(
      val &&
      val.indexOf('/api/px/') === -1 &&
      val.indexOf('/api/web-proxy') === -1 &&
      val.indexOf('/api/web-render') === -1 &&
      !val.startsWith('data:') &&
      !val.startsWith('blob:') &&
      !val.startsWith('javascript:') &&
      !val.startsWith('about:') &&
      !val.startsWith('#')
    );
  }
  function prepareImageSrcValue(node, rawVal, allowDirect) {
    var rw = rewriteProxiedUrl(rawVal);
    if (!rw) return null;
    if (SHIELD_ON && isBlockedAdUrl(rw.upstream)) {
      if (node) collapseAdSpaceAncestors(node);
      return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    }
    try {
      var setFn = NATIVE_SET_ATTR || (node && node.setAttribute);
      if (setFn) {
        if (!node.getAttribute('data-astravex-orig')) setFn.call(node, 'data-astravex-orig', rw.upstream);
        if (!node.getAttribute('data-astravex-px')) setFn.call(node, 'data-astravex-px', rw.proxyUrl);
      }
      var host = '';
      try { host = new URL(rw.upstream).hostname.toLowerCase(); } catch(e) {}
      var cleanPath = (rw.upstream.split('?')[0].split('#')[0] || '').toLowerCase();
      var hasCorsAttr = Boolean(node && (node.crossOrigin || (node.getAttribute && node.getAttribute('crossorigin') !== null)));
      var needPx = PREFER_PROXY_IMAGES || rw.upstream.indexOf('http://') === 0 || cleanPath.slice(-4) === '.svg' || hasCorsAttr || HOST_ASSIST_POLICY[host] === 'proxy';
      if (!needPx && allowDirect) {
        if (setFn && node.getAttribute && !node.getAttribute('referrerpolicy')) {
          try { setFn.call(node, 'referrerpolicy', 'no-referrer'); } catch(e) {}
        }
        return rw.upstream;
      }
    } catch(e) {}
    return rw.proxyUrl;
  }
  function rewriteNodeAsset(node) {
    if (!node || !node.tagName) return;
    if (rewrittenSet && rewrittenSet.has(node)) return;
    var tag = node.tagName.toUpperCase();
    var setAttr = NATIVE_SET_ATTR || node.setAttribute;
    if (tag === 'IMG') {
      var curImgSrc = node.getAttribute('src');
      if (isUnproxiedAssetUrl(curImgSrc)) {
        var nextImgSrc = prepareImageSrcValue(node, curImgSrc, true);
        if (nextImgSrc && nextImgSrc !== curImgSrc) {
          setAttr.call(node, 'src', nextImgSrc);
        }
      }
    } else if (tag === 'SCRIPT' || tag === 'SOURCE' || tag === 'VIDEO' || tag === 'AUDIO' || tag === 'EMBED' || tag === 'TRACK' || tag === 'MODEL-VIEWER' || tag === 'A-ASSET-ITEM') {
      var curSrc = node.getAttribute('src');
      if (isUnproxiedAssetUrl(curSrc)) {
        var rw = rewriteProxiedUrl(curSrc);
        if (rw) {
          if (SHIELD_ON && isBlockedAdUrl(rw.upstream)) {
            if (tag === 'SCRIPT') { try { node.remove(); } catch(e) {} }
            return;
          }
          setAttr.call(node, 'src', rw.proxyUrl);
        }
      }
      if (tag === 'MODEL-VIEWER') {
        ['ios-src', 'poster', 'environment-image', 'skybox-image'].forEach(function(attrName) {
          var av = node.getAttribute(attrName);
          if (isUnproxiedAssetUrl(av)) {
            var rwa = rewriteProxiedUrl(av);
            if (rwa) setAttr.call(node, attrName, rwa.proxyUrl);
          }
        });
      }
    } else if (tag === 'LINK') {
      var rel = (node.getAttribute('rel') || '').toLowerCase();
      var href = node.getAttribute('href');
      if (rel !== 'preconnect' && rel !== 'dns-prefetch' && isUnproxiedAssetUrl(href)) {
        var rwl = rewriteProxiedUrl(href);
        if (rwl) {
          if (SHIELD_ON && isBlockedAdUrl(rwl.upstream)) {
            try { node.remove(); } catch(e) {}
            return;
          }
          setAttr.call(node, 'href', rwl.proxyUrl);
        }
      }
    } else if (tag === 'IMAGE' || tag === 'USE') {
      var svgHref = node.getAttribute('href') || node.getAttribute('xlink:href');
      if (isUnproxiedAssetUrl(svgHref)) {
        var rws = rewriteProxiedUrl(svgHref);
        if (rws) {
          if (node.hasAttribute('xlink:href')) setAttr.call(node, 'xlink:href', rws.proxyUrl);
          else setAttr.call(node, 'href', rws.proxyUrl);
        }
      }
    } else if (tag === 'IFRAME') {
      var ifSrc = node.getAttribute('src');
      if (ifSrc && ifSrc.indexOf('/api/web-render') === -1 && !ifSrc.startsWith('about:') && !ifSrc.startsWith('javascript:')) {
        var absIf = toAbsUrl(ifSrc);
        if (absIf) {
          if (SHIELD_ON && isBlockedAdUrl(absIf)) {
            collapseAdSpaceAncestors(node);
            try { node.remove(); } catch(e) {}
            return;
          }
          setAttr.call(node, 'src', makeRenderUrl(absIf));
        }
      }
    }
    if (rewrittenSet) rewrittenSet.add(node);
  }
  function syncElementAttrs(targetEl, sourceEl) {
    if (!targetEl || !sourceEl || !targetEl.attributes || !sourceEl.attributes) return;
    var i, a;
    for (i = targetEl.attributes.length - 1; i >= 0; i--) {
      a = targetEl.attributes[i];
      if (!sourceEl.hasAttribute(a.name)) {
        targetEl.removeAttribute(a.name);
      }
    }
    for (i = 0; i < sourceEl.attributes.length; i++) {
      a = sourceEl.attributes[i];
      if (targetEl.getAttribute(a.name) !== a.value) {
        targetEl.setAttribute(a.name, a.value);
      }
    }
  }
  function morphDomContainer(targetParent, sourceParent) {
    if (!targetParent || !sourceParent) return;
    var targetNodes = Array.prototype.slice.call(targetParent.childNodes);
    var sourceNodes = Array.prototype.slice.call(sourceParent.childNodes);
    var tIdx = 0;
    for (var sIdx = 0; sIdx < sourceNodes.length; sIdx++) {
      var sNode = sourceNodes[sIdx];
      var sTag = sNode.nodeType === 1 ? sNode.tagName.toUpperCase() : '';
      if (sTag === 'SCRIPT') {
        if (tIdx < targetNodes.length && targetNodes[tIdx].nodeType === 1 && targetNodes[tIdx].tagName.toUpperCase() === 'SCRIPT') {
          tIdx++;
        }
        continue;
      }
      var matchNode = null;
      if (sNode.nodeType === 1 && sNode.id) {
        for (var k = tIdx; k < targetNodes.length; k++) {
          if (targetNodes[k].nodeType === 1 && targetNodes[k].id === sNode.id) {
            matchNode = targetNodes[k];
            break;
          }
        }
      }
      if (!matchNode && tIdx < targetNodes.length) {
        var cand = targetNodes[tIdx];
        if (cand.nodeType === sNode.nodeType && (cand.nodeType !== 1 || cand.tagName === sNode.tagName)) {
          matchNode = cand;
          tIdx++;
        }
      }
      if (!matchNode) {
        try {
          targetParent.appendChild(document.importNode(sNode, true));
        } catch(e) {}
        continue;
      }
      if (sNode.nodeType === 3 || sNode.nodeType === 8) {
        if (matchNode.nodeValue !== sNode.nodeValue) {
          matchNode.nodeValue = sNode.nodeValue;
        }
        continue;
      }
      if (matchNode.nodeType === 1) {
        var mTag = matchNode.tagName.toUpperCase();
        if (mTag === 'VIDEO' || mTag === 'AUDIO' || mTag === 'CANVAS' || mTag === 'IFRAME') {
          continue;
        }
        if (mTag === 'INPUT' || mTag === 'TEXTAREA' || mTag === 'SELECT') {
          if (document.activeElement === matchNode || matchNode.value) {
            continue;
          }
        }
        syncElementAttrs(matchNode, sNode);
        if (matchNode.innerHTML !== sNode.innerHTML) {
          if (sNode.children && sNode.children.length > 0 && matchNode.children && matchNode.children.length > 0) {
            morphDomContainer(matchNode, sNode);
          } else {
            matchNode.textContent = sNode.textContent;
          }
        }
      }
    }
    while (targetParent.childNodes.length > sourceNodes.length) {
      var last = targetParent.lastChild;
      if (!last || (last.nodeType === 1 && last.tagName.toUpperCase() === 'SCRIPT')) break;
      targetParent.removeChild(last);
    }
  }
  function performInPlaceSoftRefresh() {
    try {
      window.location.replace(makeRenderUrl(BASE_URL) + '&refresh=1&r=' + Date.now());
    } catch(e) {
      try {
        window.location.href = makeRenderUrl(BASE_URL) + '&refresh=1&r=' + Date.now();
      } catch(e2) {}
    }
  }
  try {
    // Only override navigator.userAgent inside the live iframe when the user explicitly supplied a custom UA.
    // Leaving navigator untouched in default Gecko proxy mode prevents Chromium-vs-Firefox mismatch reload loops
    // on YouTube, Google, and Cloudflare while server-side HTTP fetches still use genuine Firefox 162.0.2 headers.
    if (!AUTO_NATIVE_MODE && WEBCORE_CUSTOM_UA) {
      Object.defineProperty(navigator, 'userAgent', { get: function(){ return WEBCORE_CUSTOM_UA; }, configurable: true });
      Object.defineProperty(navigator, 'vendor', { get: function(){ return ENGINE_MODE === 'gecko' ? '' : ENGINE_MODE === 'chromium' ? (WEBCORE_VENDOR || 'Google Inc.') : (WEBCORE_VENDOR || 'Astravex WebCore'); }, configurable: true });
      if (PC_PROFILE && PC_PROFILE.cpuCores) {
        try { Object.defineProperty(navigator, 'hardwareConcurrency', { get: function(){ return PC_PROFILE.cpuCores; }, configurable: true }); } catch(e) {}
      }
      if (PC_PROFILE && PC_PROFILE.memoryGb) {
        try { Object.defineProperty(navigator, 'deviceMemory', { get: function(){ return PC_PROFILE.memoryGb; }, configurable: true }); } catch(e) {}
      }
      if (DESKTOP_MODE && WEBCORE_PLATFORM) {
        Object.defineProperty(navigator, 'platform', { get: function(){ return WEBCORE_PLATFORM; }, configurable: true });
      }
    }
    if (WEBCORE_SELF_BUILD) {
      window.__ASTRAVEX_ENGINE_BUILDER__ = {
        engine: ENGINE_MODE === 'gecko' ? ${JSON.stringify(`Mozilla Gecko · Firefox ${getActiveFirefoxVersion()}`)} : ${JSON.stringify(`Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION}`)},
        mode: ENGINE_MODE,
        userAgent: WEBCORE_UA || navigator.userAgent,
        platform: WEBCORE_PLATFORM || navigator.platform,
        vendor: ENGINE_MODE === 'gecko' ? '' : (WEBCORE_VENDOR || navigator.vendor),
        verify: function() {
          return {
            engine: ENGINE_MODE === 'gecko' ? ${JSON.stringify(`Mozilla Gecko · Firefox ${getActiveFirefoxVersion()}`)} : ${JSON.stringify(`Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION}`)},
            mode: ENGINE_MODE,
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            vendor: navigator.vendor
          };
        }
      };
    }
    try {
      if (navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
        navigator.serviceWorker.register = function() {
          return Promise.resolve({
            scope: BASE_URL,
            active: null,
            installing: null,
            waiting: null,
            update: function() { return Promise.resolve(); },
            unregister: function() { return Promise.resolve(true); },
            addEventListener: function() {},
            removeEventListener: function() {}
          });
        };
      }
    } catch(e) {}
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        var origClipWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = function(text) {
          var s = String(text || '');
          postToParent({ type: 'astravex-command', command: 'copy', text: s });
          return origClipWrite(s).catch(function() { return undefined; });
        };
      } else {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: function(text) {
              postToParent({ type: 'astravex-command', command: 'copy', text: String(text || '') });
              return Promise.resolve();
            },
            readText: function() { return Promise.resolve(''); }
          }
        });
      }
    } catch(e) {}
    try {
      if (!navigator.wakeLock) {
        Object.defineProperty(navigator, 'wakeLock', {
          configurable: true,
          value: {
            request: function() {
              return Promise.resolve({
                released: false,
                type: 'screen',
                release: function() { return Promise.resolve(); },
                addEventListener: function() {},
                removeEventListener: function() {}
              });
            }
          }
        });
      }
      if (!navigator.share) {
        navigator.share = function(data) {
          if (data && data.url) postToParent({ type: 'astravex-command', command: 'copy', text: String(data.url) });
          return Promise.resolve();
        };
      }
    } catch(e) {}
    var AX_NATIVE_OPEN = window.open ? window.open.bind(window) : null;
    var AX_OAUTH_RE = /(?:accounts\\.google\\.com|tiktok\\.com|appleid\\.apple\\.com|facebook\\.com|discord\\.com|github\\.com\\/login|login\\.microsoftonline\\.com|oauth|sso|authorize|signin|login)/i;
    window.open = function(u, t, f) {
      var uStr = u ? String(u).trim() : '';
      var isAdPopup = Boolean(uStr && isBlockedAdUrl(uStr));
      var isAuthPopup = Boolean(uStr && AX_OAUTH_RE.test(uStr));
      var hasGesture = false;
      try { hasGesture = Boolean(navigator.userActivation && navigator.userActivation.isActive); } catch(e) {}
      var sitePopupPolicy = (window.__axSitePerms && window.__axSitePerms.popups) || '';
      if (sitePopupPolicy === 'deny' && !isAuthPopup) {
        try { reportBlockedAd('popup'); } catch(e) {}
        return { closed: true, focus: function(){}, blur: function(){}, close: function(){}, opener: null };
      }
      var effBlockPopups = sitePopupPolicy === 'allow' ? false : BLOCK_POPUPS;
      if (!isAuthPopup && effBlockPopups && (isAdPopup || (SHIELD_LEVEL === 'high' && !hasGesture && !uStr))) {
        try { reportBlockedAd('popup'); } catch(e) {}
        return { closed: true, focus: function(){}, blur: function(){}, close: function(){}, opener: null };
      }
      if (!isAuthPopup && SHIELD_ON && sitePopupPolicy !== 'allow' && isAdPopup) {
        try { reportBlockedAd('popup'); } catch(e) {}
        return { closed: true, focus: function(){}, blur: function(){}, close: function(){}, opener: null };
      }
      var openPopupCleanly = function(targetUrl) {
        var absN = toAbsUrl(targetUrl);
        if (!absN) return null;
        if (BLOCK_POPUPS && !AX_OAUTH_RE.test(absN) && isBlockedAdUrl(absN)) {
          try { reportBlockedAd('popup'); } catch(e) {}
          return null;
        }
        if (AX_NATIVE_OPEN && (!BLOCK_POPUPS || AX_OAUTH_RE.test(absN))) {
          try {
            var realPop = AX_NATIVE_OPEN(absN, t || '_blank', f || 'popup=yes,width=560,height=700,noopener=no');
            if (realPop) return realPop;
          } catch(e) {}
        }
        postToParent({ type: 'astravex-command', command: 'open-popup', url: absN, title: document.title || '' });
        return window;
      };
      if (uStr && uStr !== 'about:blank') {
        var popped = openPopupCleanly(uStr);
        return popped || { closed: true, focus: function(){}, blur: function(){}, close: function(){}, opener: null };
      }
      var fakeLoc = {};
      try {
        Object.defineProperty(fakeLoc, 'href', {
          get: function() { return BASE_URL; },
          set: function(v) { openPopupCleanly(v); }
        });
      } catch(e) {}
      fakeLoc.assign = openPopupCleanly;
      fakeLoc.replace = openPopupCleanly;
      var fakeWin = { closed: false, focus: function(){}, blur: function(){}, close: function(){}, opener: window };
      try {
        Object.defineProperty(fakeWin, 'location', {
          get: function() { return fakeLoc; },
          set: function(v) { openPopupCleanly(v); }
        });
      } catch(e) { fakeWin.location = fakeLoc; }
      return fakeWin;
    };
    // Allow all standard browser codecs natively without throttling MediaSource
    var vortexPendingPerms = {};
    function askVortexPermission(msgType, extra, timeoutMs) {
      var reqId = 'vp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      return new Promise(function(resolve) {
        var done = false;
        var timer = setTimeout(function() {
          if (!done) { done = true; delete vortexPendingPerms[reqId]; resolve(false); }
        }, timeoutMs || 35000);
        vortexPendingPerms[reqId] = function(allowed) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(Boolean(allowed));
        };
        postToParent(Object.assign({ type: msgType, url: BASE_URL, title: document.title || '', reqId: reqId }, extra || {}));
      });
    }
    window.addEventListener('message', function(ev) {
      var d = ev && ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'vortex-apply-plugins') {
        applyInstalledPluginsPayload(d.plugins);
        return;
      }
      if (d.type === 'vortex-game-mode') {
        applyAxGameMode(Boolean(d.enabled), {
          serviceId: d.serviceId,
          resolution: d.resolution,
          targetFps: d.targetFps,
          keepBehind: d.keepBehind
        });
        return;
      }
      if (d.type === 'vortex-run-plugin' && typeof d.pluginId === 'string') {
        var pid = d.pluginId.toLowerCase();
        if (pid.indexOf('sponsor') !== -1) clickVideoAdSkipButtons();
        else if (pid.indexOf('privacy') !== -1 || pid.indexOf('cookie') !== -1) cleanCookieWallsAndTrackers();
        else if (pid.indexOf('shield') !== -1 || pid.indexOf('adblock') !== -1) stripAntiAdBlockWalls();
        else if (pid.indexOf('json') !== -1) formatInlineJsonIfApplicable();
        else if (pid.indexOf('copy') !== -1) setAxCopyUnlock(Boolean(d.enabled !== false));
        else if (pid.indexOf('speed') !== -1) setAxVideoSpeedWidget(Boolean(d.enabled !== false));
        else if (pid.indexOf('volume') !== -1) setAxVolumeBoosterWidget(Boolean(d.enabled !== false));
        return;
      }
      if (d.type === 'vortex-devtools-state') {
        DEVTOOLS_ACTIVE = Boolean(d.enabled);
        ensurePerfObserver(DEVTOOLS_ACTIVE || axPerfMonitorActive);
        return;
      }
      if (d.type === 'vortex-perf-monitor') {
        ensurePerfObserver(Boolean(d.enabled));
        if (d.requestSample && window.__ASTRAVEX_WEBCORE__ && window.__ASTRAVEX_WEBCORE__.collectTelemetry) {
          try {
            postToParent({ type: 'vortex-webcore-telemetry', telemetry: window.__ASTRAVEX_WEBCORE__.collectTelemetry() });
          } catch(e) {}
        }
        return;
      }
      if (d.type === 'vortex-trim-memory') {
        try {
          if (axClearMutQueue) axClearMutQueue();
          if (window.performance && typeof window.performance.clearResourceTimings === 'function') {
            window.performance.clearResourceTimings();
          }
          if (window.__axJsHealth && Array.isArray(window.__axJsHealth.errors)) {
            window.__axJsHealth.errors.length = 0;
          }
          if (window.__axAudioNodes && window.__axAudioNodes.length) {
            window.__axAudioNodes = window.__axAudioNodes.filter(function(p) {
              return p && p.ctx && p.ctx.state !== 'closed';
            });
          }
          axLongTaskCount = 0;
          axMaxLongTaskMs = 0;
          if (window.__ASTRAVEX_WEBCORE__ && window.__ASTRAVEX_WEBCORE__.collectTelemetry) {
            postToParent({ type: 'vortex-webcore-telemetry', telemetry: window.__ASTRAVEX_WEBCORE__.collectTelemetry() });
          }
        } catch(e) {}
        return;
      }
      if (d.type === 'vortex-mute-tab') {
        try {
          var mutedFlag = Boolean(d.muted);
          window.__axTabMuted = mutedFlag;
          var mediaEls = document.querySelectorAll('audio, video');
          for (var mi = 0; mi < mediaEls.length; mi++) {
            var mNode = mediaEls[mi];
            try {
              var nextMutedState = mutedFlag ? true : Boolean(mNode.__axDesiredMuted);
              if (window.__axNativeMutedDesc && window.__axNativeMutedDesc.set) {
                window.__axNativeMutedDesc.set.call(mNode, nextMutedState);
              } else {
                mNode.muted = nextMutedState;
              }
            } catch(e) {}
          }
          if (window.__axAudioNodes && window.__axAudioNodes.length) {
            for (var ai = 0; ai < window.__axAudioNodes.length; ai++) {
              try {
                var pair = window.__axAudioNodes[ai];
                if (pair && pair.gain && pair.gain.gain) {
                  pair.gain.gain.value = mutedFlag ? 0 : 1;
                }
              } catch(e) {}
            }
          }
          var childFrames = document.querySelectorAll('iframe');
          for (var cfi = 0; cfi < childFrames.length; cfi++) {
            try {
              childFrames[cfi].contentWindow.postMessage({ type: 'vortex-mute-tab', muted: mutedFlag }, '*');
            } catch(e) {}
          }
        } catch(e) {}
        return;
      }
      if (d.type === 'vortex-freeze-tab') {
        // Throttle idle DOM observers in background tabs while letting active media continue playing cleanly
        axTabFrozen = Boolean(d.frozen);
        if (!axTabFrozen && axRescheduleMut) {
          axRescheduleMut();
        }
        return;
      }
      if (d.type === 'vortex-in-place-refresh') {
        performInPlaceSoftRefresh();
        return;
      }
      if (d.type === 'vortex-contextmenu') {
        try {
          if (ev.source === window || ev.source === window.parent) return;
          var ox = 0;
          var oy = 0;
          var childIfs = document.querySelectorAll('iframe, frame');
          for (var ci = 0; ci < childIfs.length; ci++) {
            try {
              if (childIfs[ci].contentWindow === ev.source) {
                var r = childIfs[ci].getBoundingClientRect();
                ox = r.left || 0;
                oy = r.top || 0;
                break;
              }
            } catch(e) {}
          }
          postToParent({
            type: 'vortex-contextmenu',
            clientX: (Number(d.clientX) || 0) + ox,
            clientY: (Number(d.clientY) || 0) + oy,
            selectedText: typeof d.selectedText === 'string' ? d.selectedText : '',
            linkUrl: typeof d.linkUrl === 'string' ? d.linkUrl : '',
            imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : ''
          });
        } catch(e) {}
        return;
      }
      if (d.type === 'vortex-forward-contextmenu') {
        try {
          window.__axBypassContextOnce = true;
          var cx = Number(d.clientX) || 20;
          var cy = Number(d.clientY) || 20;
          var targetEl = document.elementFromPoint(cx, cy) || document.body;
          if (targetEl) {
            targetEl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 2, view: window }));
          }
        } catch(e) {}
        return;
      }
      if (d.type === 'astravex-command' && typeof d.command === 'string') {
        var inCmd = String(d.command).toLowerCase();
        if ((inCmd === 'navigate' || inCmd === 'set-url' || inCmd === 'change-site') && typeof d.url === 'string') {
          var nextCmdUrl = toAbsUrl(d.url) || unwrapTargetUrl(d.url);
          if (nextCmdUrl && /^https?:\\/\\//i.test(nextCmdUrl)) {
            postToParent({ type: 'vortex-nav', url: nextCmdUrl, title: document.title || '', alreadyNavigating: true });
            location.href = makeRenderUrl(nextCmdUrl);
          }
          return;
        }
        if ((inCmd === 'open-tab' || inCmd === 'open-popup') && typeof d.url === 'string') {
          if (ev.source !== window && ev.source !== window.parent) {
            postToParent(d);
          }
          return;
        }
        if (inCmd === 'reload') {
          performInPlaceSoftRefresh();
          return;
        }
      }
      if (d.type === 'vortex-site-permissions' && d.perms && typeof d.perms === 'object') {
        try { window.__axSitePerms = d.perms; } catch(e) {}
        return;
      }
      if (!d.reqId) return;
      if (
        d.type === 'vortex-notification-decision' ||
        d.type === 'vortex-screen-share-decision' ||
        d.type === 'vortex-permission-decision'
      ) {
        var cb = vortexPendingPerms[d.reqId];
        if (cb) {
          delete vortexPendingPerms[d.reqId];
          cb(Boolean(d.allowed));
        }
      }
    });
    if (window.navigator && navigator.mediaDevices) {
      if (navigator.mediaDevices.getDisplayMedia) {
        var origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getDisplayMedia = function(constraints) {
          return askVortexPermission('vortex-request-screen-share').then(function(allowed) {
            if (!allowed) throw new DOMException('Screen share permission denied in Vortex', 'NotAllowedError');
            return origGdm(constraints);
          });
        };
      }
      if (navigator.mediaDevices.getUserMedia) {
        var origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = function(constraints) {
          var wantVideo = Boolean(constraints && constraints.video);
          var msgType = wantVideo ? 'vortex-request-camera' : 'vortex-request-microphone';
          return askVortexPermission(msgType).then(function(allowed) {
            if (!allowed) throw new DOMException('Media permission denied in Vortex', 'NotAllowedError');
            return origGum(constraints);
          });
        };
      }
    }
    if (window.navigator && navigator.geolocation) {
      var origGeoGet = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
      var origGeoWatch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
      navigator.geolocation.getCurrentPosition = function(okCb, errCb, opts) {
        askVortexPermission('vortex-request-geolocation').then(function(allowed) {
          if (!allowed) { if (errCb) errCb({ code: 1, message: 'Geolocation denied in Vortex' }); return; }
          origGeoGet(okCb, errCb, opts);
        });
      };
      navigator.geolocation.watchPosition = function(okCb, errCb, opts) {
        var watchId = 0;
        askVortexPermission('vortex-request-geolocation').then(function(allowed) {
          if (!allowed) { if (errCb) errCb({ code: 1, message: 'Geolocation denied in Vortex' }); return; }
          watchId = origGeoWatch(okCb, errCb, opts);
        });
        return watchId;
      };
    }
    if (window.Notification && typeof Notification.requestPermission === 'function') {
      var origNotifReq = Notification.requestPermission.bind(Notification);
      Notification.requestPermission = function(cb) {
        if (window.__axSitePerms && window.__axSitePerms.notifications === 'deny') {
          if (typeof cb === 'function') { try { cb('denied'); } catch(e) {} }
          return Promise.resolve('denied');
        }
        return askVortexPermission('vortex-request-notifications').then(function(allowed) {
          var res = allowed ? 'granted' : 'denied';
          if (allowed) {
            try { origNotifReq().catch(function(){}); } catch(e) {}
          }
          if (typeof cb === 'function') { try { cb(res); } catch(e) {} }
          return res;
        });
      };
    }
    try {
      var OrigNotificationCtor = window.Notification;
      var forwardSiteNotif = function(title, opts) {
        try {
          if (window.__axSitePerms && window.__axSitePerms.notifications === 'deny') return;
          var safeTitle = String(title || '').slice(0, 120);
          var safeBody = opts && opts.body ? String(opts.body).slice(0, 300) : '';
          var safeIcon = opts && opts.icon ? String(opts.icon).slice(0, 500) : '';
          var safeTag = opts && opts.tag ? String(opts.tag).slice(0, 64) : '';
          if (safeIcon && !/^https?:\\/\\//i.test(safeIcon)) safeIcon = '';
          postToParent({
            type: 'vortex-site-notification',
            title: safeTitle,
            body: safeBody,
            icon: safeIcon,
            tag: safeTag,
            url: BASE_URL
          });
        } catch(e) {}
      };
      if (typeof OrigNotificationCtor === 'function') {
        var WrappedNotification = function(title, opts) {
          forwardSiteNotif(title, opts);
          try {
            if (window.__axSitePerms && window.__axSitePerms.notifications === 'deny') {
              return { close: function(){}, addEventListener: function(){}, removeEventListener: function(){}, title: String(title || ''), body: (opts && opts.body) || '' };
            }
            return new OrigNotificationCtor(title, opts);
          } catch(e) {
            return { close: function(){}, addEventListener: function(){}, removeEventListener: function(){}, title: String(title || ''), body: (opts && opts.body) || '' };
          }
        };
        WrappedNotification.prototype = OrigNotificationCtor.prototype;
        try {
          Object.defineProperty(WrappedNotification, 'permission', {
            get: function() {
              if (window.__axSitePerms && window.__axSitePerms.notifications === 'deny') return 'denied';
              return OrigNotificationCtor.permission;
            },
            configurable: true
          });
        } catch(e) {
          WrappedNotification.permission = OrigNotificationCtor.permission;
        }
        try {
          if (typeof OrigNotificationCtor.maxActions !== 'undefined') {
            WrappedNotification.maxActions = OrigNotificationCtor.maxActions;
          }
        } catch(e) {}
        WrappedNotification.requestPermission = OrigNotificationCtor.requestPermission;
        window.Notification = WrappedNotification;
      }
      if (typeof ServiceWorkerRegistration !== 'undefined' && ServiceWorkerRegistration.prototype && typeof ServiceWorkerRegistration.prototype.showNotification === 'function') {
        var origSwShowNotif = ServiceWorkerRegistration.prototype.showNotification;
        ServiceWorkerRegistration.prototype.showNotification = function(title, opts) {
          forwardSiteNotif(title, opts);
          if (window.__axSitePerms && window.__axSitePerms.notifications === 'deny') {
            return Promise.resolve();
          }
          try {
            return origSwShowNotif.call(this, title, opts);
          } catch(e) {
            return Promise.resolve();
          }
        };
      }
    } catch(e) {}
    var reportedHostOutcomes = {};
    function reportHostOutcome(origUrl, outcome) {
      try {
        if (!origUrl) return;
        var u = new URL(origUrl);
        var h = u.hostname.toLowerCase();
        var key = h + ':' + outcome;
        if (reportedHostOutcomes[key]) return;
        reportedHostOutcomes[key] = 1;
        if (outcome === 'proxy-ok' || outcome === 'direct-fail') HOST_ASSIST_POLICY[h] = 'proxy';
        else if (outcome === 'direct-ok' || outcome === 'proxy-fail') HOST_ASSIST_POLICY[h] = 'direct';
        var payload = JSON.stringify({ pcId: PC_PROFILE && PC_PROFILE.pcId, host: h, outcome: outcome });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(VORTEX_ORIGIN + '/api/pc/assist-report', new Blob([payload], { type: 'application/json' }));
        } else if (window.fetch) {
          fetch(VORTEX_ORIGIN + '/api/pc/assist-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
          }).catch(function(){});
        }
      } catch(e) {}
    }
    function clearPictureSiblingSources(imgEl) {
      try {
        if (imgEl.parentElement && imgEl.parentElement.tagName && imgEl.parentElement.tagName.toUpperCase() === 'PICTURE') {
          var sources = imgEl.parentElement.querySelectorAll('source');
          for (var si = 0; si < sources.length; si++) {
            sources[si].removeAttribute('srcset');
          }
        }
      } catch(e) {}
    }
    function rescueBrokenImage(el) {
      try {
        if (!el || !el.tagName || el.tagName.toUpperCase() !== 'IMG') return;
        var stage = parseInt(el.getAttribute('data-ax-img-stage') || '0', 10);
        if (stage >= 3) return;
        var cur = el.currentSrc || el.getAttribute('src') || '';
        var orig = el.getAttribute('data-astravex-orig') || el.getAttribute('data-src') || el.getAttribute('data-original') || el.getAttribute('data-lazy-src') || el.getAttribute('data-thumb') || cur;
        var absInfo = toAbsUrl(orig);
        var origAbs = absInfo || orig;
        var pxUrl = el.getAttribute('data-astravex-px') || (rewriteProxiedUrl(origAbs) ? rewriteProxiedUrl(origAbs).proxyUrl : '');
        var webProxyUrl = origAbs && /^https?:/i.test(origAbs) ? (VORTEX_ORIGIN + '/api/web-proxy?url=' + encodeURIComponent(origAbs)) : '';
        var currentlyProxied = cur.indexOf('/api/px/') !== -1 || cur.indexOf('/api/web-proxy') !== -1;

        el.setAttribute('data-ax-img-stage', String(stage + 1));
        clearPictureSiblingSources(el);
        el.removeAttribute('srcset');
        el.setAttribute('data-ax-rescuing', '1');

        if (stage === 0) {
          if (currentlyProxied && origAbs && /^https:/i.test(origAbs)) {
            reportHostOutcome(origAbs, 'proxy-fail');
            el.setAttribute('data-ax-tried-mode', 'direct');
            el.referrerPolicy = 'no-referrer';
            el.src = origAbs;
          } else if (pxUrl) {
            if (origAbs && /^https?:/i.test(origAbs)) reportHostOutcome(origAbs, 'direct-fail');
            el.setAttribute('data-ax-tried-mode', 'proxy');
            el.src = pxUrl;
          } else if (webProxyUrl) {
            el.setAttribute('data-ax-tried-mode', 'proxy');
            el.src = webProxyUrl;
          }
        } else if (stage === 1) {
          if (webProxyUrl && cur.indexOf('/api/web-proxy') === -1) {
            el.setAttribute('data-ax-tried-mode', 'proxy');
            el.src = webProxyUrl;
          } else if (origAbs && /^https:/i.test(origAbs)) {
            el.setAttribute('data-ax-tried-mode', 'direct');
            el.referrerPolicy = 'no-referrer';
            el.src = origAbs;
          }
        } else if (stage === 2 && origAbs && /^https:/i.test(origAbs) && cur !== origAbs) {
          el.setAttribute('data-ax-tried-mode', 'direct');
          el.referrerPolicy = 'no-referrer';
          el.src = origAbs;
        }
        el.removeAttribute('data-ax-rescuing');
      } catch(e) {}
    }
    function rescueSubresourceElement(el) {
      try {
        var subStage = el.getAttribute('data-ax-sub-rescued') || '';
        if (subStage === 'direct') return;
        var tag = el.tagName.toUpperCase();
        var orig = el.getAttribute('data-astravex-orig') || '';
        if (!orig || !/^https?:/i.test(orig)) return;
        if (tag === 'VIDEO' || tag === 'AUDIO' || tag === 'SOURCE') {
          var curSrc = el.getAttribute('src') || '';
          if (!subStage && curSrc.indexOf('/api/px/') === 0) {
            el.setAttribute('data-ax-sub-rescued', 'px2');
            el.setAttribute('data-ax-rescuing', '1');
            el.src = '/api/web-proxy?url=' + encodeURIComponent(orig);
            el.removeAttribute('data-ax-rescuing');
            try {
              if (tag === 'SOURCE' && el.parentElement && typeof el.parentElement.load === 'function') el.parentElement.load();
              else if (typeof el.load === 'function') el.load();
            } catch(e) {}
            return;
          }
          if (/^https:/i.test(orig)) {
            el.setAttribute('data-ax-sub-rescued', 'direct');
            el.setAttribute('data-ax-rescuing', '1');
            if (tag === 'VIDEO' || tag === 'AUDIO') {
              try { el.removeAttribute('crossorigin'); } catch(e) {}
            }
            el.src = orig;
            el.removeAttribute('data-ax-rescuing');
            try {
              if (tag === 'SOURCE' && el.parentElement && typeof el.parentElement.load === 'function') el.parentElement.load();
              else if (typeof el.load === 'function') el.load();
            } catch(e) {}
          }
          return;
        }
        if (subStage === '1') return;
        el.setAttribute('data-ax-sub-rescued', '1');
        if (tag === 'LINK') {
          var rel = (el.getAttribute('rel') || '').toLowerCase();
          if (rel.indexOf('stylesheet') !== -1 && /^https:/i.test(orig)) {
            el.setAttribute('data-ax-rescuing', '1');
            el.removeAttribute('crossorigin');
            el.removeAttribute('integrity');
            try { el.referrerPolicy = 'no-referrer'; } catch(e) {}
            el.href = orig;
            el.removeAttribute('data-ax-rescuing');
          }
        } else if (tag === 'SCRIPT' && /^https:/i.test(orig) && (!el.type || el.type === 'text/javascript' || el.type === 'application/javascript')) {
          var fallbackScript = document.createElement('script');
          fallbackScript.setAttribute('data-ax-rescuing', '1');
          fallbackScript.setAttribute('data-ax-sub-rescued', '1');
          fallbackScript.referrerPolicy = 'no-referrer';
          fallbackScript.async = Boolean(el.async);
          fallbackScript.defer = Boolean(el.defer);
          fallbackScript.src = orig;
          if (el.parentNode) el.parentNode.insertBefore(fallbackScript, el.nextSibling);
        }
      } catch(e) {}
    }
    document.addEventListener('error', function(ev) {
      var el = ev && ev.target;
      if (!el || !el.tagName) return;
      var tag = el.tagName.toUpperCase();
      if (tag === 'IMG') {
        rescueBrokenImage(el);
      } else if (tag === 'LINK' || tag === 'SCRIPT' || tag === 'VIDEO' || tag === 'AUDIO' || tag === 'SOURCE') {
        rescueSubresourceElement(el);
      }
    }, true);
    document.addEventListener('load', function(ev) {
      var el = ev && ev.target;
      if (!el || el.tagName !== 'IMG' || !el.hasAttribute || !el.hasAttribute('data-ax-tried-mode')) return;
      var tried = el.getAttribute('data-ax-tried-mode');
      var orig = el.getAttribute('data-astravex-orig');
      if (tried && orig && el.naturalWidth > 0) {
        reportHostOutcome(orig, tried === 'proxy' ? 'proxy-ok' : 'direct-ok');
      }
    }, true);
    // Route off-DOM asset loads & dynamic setAttribute calls (Cesium/GeoFS, Three.js, Next.js CSS, Workers) via CORS-safe proxy
    function wrapUrlProperty(Proto, prop, isNavRender, guardFn) {
      try {
        if (!Proto) return;
        var desc = Object.getOwnPropertyDescriptor(Proto, prop);
        if (!desc || !desc.set || !desc.get) return;
        Object.defineProperty(Proto, prop, {
          configurable: true,
          enumerable: desc.enumerable,
          get: function() { return desc.get.call(this); },
          set: function(val) {
            try {
              if (this && this.getAttribute && this.getAttribute('data-ax-rescuing') === '1') {
                return desc.set.call(this, val);
              }
              if (!guardFn || guardFn(this)) {
                var s = typeof val === 'string' ? val : (val != null ? String(val) : '');
                if (isUnproxiedAssetUrl(s)) {
                  if (isNavRender) {
                    var absNav = toAbsUrl(s);
                    if (absNav) {
                      if (SHIELD_ON && isBlockedAdUrl(absNav)) return desc.set.call(this, 'about:blank');
                      return desc.set.call(this, makeRenderUrl(absNav));
                    }
                  } else if (this && this.tagName && this.tagName.toUpperCase() === 'IMG') {
                    var hybridImgSrc = prepareImageSrcValue(this, s, true);
                    if (hybridImgSrc) return desc.set.call(this, hybridImgSrc);
                  } else {
                    var rwProp = rewriteProxiedUrl(s);
                    if (rwProp) {
                      if (SHIELD_ON && isBlockedAdUrl(rwProp.upstream)) {
                        var propTag = (this && this.tagName) ? this.tagName.toUpperCase() : '';
                        if (propTag === 'SCRIPT') return desc.set.call(this, 'data:text/javascript,void(0)');
                        if (propTag === 'IMG') return desc.set.call(this, 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
                        return desc.set.call(this, '');
                      }
                      if (this && this.setAttribute) {
                        try {
                          if (!this.getAttribute('data-astravex-orig')) NATIVE_SET_ATTR.call(this, 'data-astravex-orig', rwProp.upstream);
                          if (!this.getAttribute('data-astravex-px')) NATIVE_SET_ATTR.call(this, 'data-astravex-px', rwProp.proxyUrl);
                        } catch(e) {}
                      }
                      return desc.set.call(this, rwProp.proxyUrl);
                    }
                  }
                }
              }
            } catch(e) {}
            return desc.set.call(this, val);
          }
        });
      } catch(e) {}
    }
    function rewriteSrcSetRuntime(rawSet, isImg, el) {
      try {
        var elHasCors = Boolean(el && (el.crossOrigin || (el.getAttribute && el.getAttribute('crossorigin') !== null)));
        return String(rawSet || '').split(',').map(function(part) {
          var t = part.trim();
          if (!t) return t;
          var si = t.search(/\\s+/);
          var u = si === -1 ? t : t.slice(0, si);
          var desc = si === -1 ? '' : t.slice(si);
          var rw = rewriteProxiedUrl(u);
          if (!rw) return t;
          if (isImg) {
            var host = '';
            try { host = new URL(rw.upstream).hostname.toLowerCase(); } catch(e) {}
            var cleanP = (rw.upstream.split('?')[0].split('#')[0] || '').toLowerCase();
            var needPx = PREFER_PROXY_IMAGES || elHasCors || rw.upstream.indexOf('http://') === 0 || cleanP.slice(-4) === '.svg' || HOST_ASSIST_POLICY[host] === 'proxy';
            return (needPx ? rw.proxyUrl : rw.upstream) + desc;
          }
          return rw.proxyUrl + desc;
        }).join(', ');
      } catch(e) { return rawSet; }
    }
    function wrapSrcSetProperty(Proto, isImg) {
      try {
        if (!Proto) return;
        var desc = Object.getOwnPropertyDescriptor(Proto, 'srcset');
        if (!desc || !desc.set || !desc.get) return;
        Object.defineProperty(Proto, 'srcset', {
          configurable: true,
          enumerable: desc.enumerable,
          get: function() { return desc.get.call(this); },
          set: function(val) {
            try {
              if (this && this.getAttribute && this.getAttribute('data-ax-rescuing') === '1') {
                return desc.set.call(this, val);
              }
              if (typeof val === 'string' && val.trim()) {
                return desc.set.call(this, rewriteSrcSetRuntime(val, isImg, this));
              }
            } catch(e) {}
            return desc.set.call(this, val);
          }
        });
      } catch(e) {}
    }
    wrapUrlProperty(window.HTMLImageElement && HTMLImageElement.prototype, 'src', false);
    wrapSrcSetProperty(window.HTMLImageElement && HTMLImageElement.prototype, true);
    wrapUrlProperty(window.HTMLScriptElement && HTMLScriptElement.prototype, 'src', false);
    wrapUrlProperty(window.HTMLSourceElement && HTMLSourceElement.prototype, 'src', false);
    wrapSrcSetProperty(window.HTMLSourceElement && HTMLSourceElement.prototype, false);
    wrapUrlProperty(window.HTMLMediaElement && HTMLMediaElement.prototype, 'src', false);
    wrapUrlProperty(window.HTMLIFrameElement && HTMLIFrameElement.prototype, 'src', true);
    wrapUrlProperty(window.HTMLLinkElement && HTMLLinkElement.prototype, 'href', false, function(el) {
      var rel = (el && el.getAttribute && el.getAttribute('rel') || '').toLowerCase();
      return rel !== 'preconnect' && rel !== 'dns-prefetch';
    });

    if (window.Element && Element.prototype && typeof Element.prototype.setAttribute === 'function') {
      var origSetAttribute = NATIVE_SET_ATTR || Element.prototype.setAttribute;
      var AX_LAZY_ATTR_MAP = {
        'data-src': 1, 'data-lazy-src': 1, 'data-original': 1, 'data-thumb': 1, 'data-image': 1,
        'data-url': 1, 'data-lazy': 1, 'data-bgsrc': 1, 'data-echo': 1, 'data-hi-res-src': 1,
        'data-fallback-src': 1, 'data-img': 1, 'data-full-src': 1, 'data-src-retina': 1
      };
      Element.prototype.setAttribute = function(name, value) {
        if (typeof name !== 'string' || !value) {
          return origSetAttribute.apply(this, arguments);
        }
        var c0 = name.charCodeAt(0);
        // Ultra-fast skip for 99.5% of attributes (class, style, id, aria-*, d, transform, etc.)
        if (c0 !== 99 && c0 !== 100 && c0 !== 115 && c0 !== 104 && c0 !== 112 && c0 !== 120 && c0 !== 105 && c0 !== 101 && c0 !== 67 && c0 !== 68 && c0 !== 83 && c0 !== 72 && c0 !== 80 && c0 !== 88 && c0 !== 73 && c0 !== 69) {
          return origSetAttribute.apply(this, arguments);
        }
        var lname = c0 < 97 ? name.toLowerCase() : name;
        if (lname === 'crossorigin') {
          var resCo = origSetAttribute.apply(this, arguments);
          try {
            var coTag = this.tagName;
            if (value !== null && value !== undefined && String(value) !== '' && (coTag === 'IMG' || coTag === 'VIDEO' || coTag === 'AUDIO')) {
              upgradeMediaElToCorsProxy(this);
            }
          } catch(e) {}
          return resCo;
        }
        if (AX_LAZY_ATTR_MAP[lname]) {
          var resDataSrc = origSetAttribute.apply(this, arguments);
          try {
            if (this.tagName === 'IMG') {
              var curLazyImgSrc = this.getAttribute('src') || '';
              if (!curLazyImgSrc || curLazyImgSrc.indexOf('data:image') === 0 || /^about:/i.test(curLazyImgSrc)) {
                var nextLazy = prepareImageSrcValue(this, String(value), true);
                if (nextLazy) {
                  origSetAttribute.call(this, 'data-ax-rescuing', '1');
                  this.src = nextLazy;
                  this.removeAttribute('data-ax-rescuing');
                }
              }
            }
          } catch(e) {}
          return resDataSrc;
        }
        if ((lname === 'srcset' || lname === 'data-srcset') && (this.tagName === 'IMG' || this.tagName === 'SOURCE')) {
          if (this.getAttribute && this.getAttribute('data-ax-rescuing') === '1') {
            return origSetAttribute.apply(this, arguments);
          }
          var rwSetVal = rewriteSrcSetRuntime(String(value), this.tagName === 'IMG', this);
          var outSet = origSetAttribute.call(this, name, rwSetVal);
          if (lname === 'data-srcset' && !this.getAttribute('srcset')) {
            origSetAttribute.call(this, 'data-ax-rescuing', '1');
            origSetAttribute.call(this, 'srcset', rwSetVal);
            this.removeAttribute('data-ax-rescuing');
          }
          return outSet;
        }
        if (
          lname !== 'src' &&
          lname !== 'href' &&
          lname !== 'poster' &&
          lname !== 'xlink:href' &&
          lname !== 'ios-src' &&
          lname !== 'environment-image' &&
          lname !== 'skybox-image'
        ) {
          return origSetAttribute.apply(this, arguments);
        }
        try {
          var tag = this.tagName || '';
          if (tag === 'IMG' && this.getAttribute && this.getAttribute('data-ax-rescuing') === '1') {
            return origSetAttribute.apply(this, arguments);
          }
          var sval = typeof value === 'string' ? value : String(value);
          if (isUnproxiedAssetUrl(sval)) {
            if (tag === 'IFRAME' && lname === 'src') {
              var absIfAttr = toAbsUrl(sval);
              if (absIfAttr) {
                if (SHIELD_ON && isBlockedAdUrl(absIfAttr)) {
                  collapseAdSpaceAncestors(this);
                  return origSetAttribute.call(this, name, 'about:blank');
                }
                return origSetAttribute.call(this, name, makeRenderUrl(absIfAttr));
              }
            } else if (tag === 'IMG' && lname === 'src') {
              var hybridImgAttr = prepareImageSrcValue(this, sval, true);
              if (hybridImgAttr) return origSetAttribute.call(this, name, hybridImgAttr);
            } else if (
              (tag === 'IMG' || tag === 'SCRIPT' || tag === 'SOURCE' || tag === 'VIDEO' || tag === 'AUDIO' || tag === 'EMBED' || tag === 'TRACK' || tag === 'MODEL-VIEWER' || tag === 'A-ASSET-ITEM') &&
              (lname === 'src' || lname === 'ios-src' || lname === 'poster' || lname === 'environment-image' || lname === 'skybox-image')
            ) {
              var rwAttr = rewriteProxiedUrl(sval);
              if (rwAttr) {
                if (SHIELD_ON && isBlockedAdUrl(rwAttr.upstream)) {
                  if (tag === 'SCRIPT') return origSetAttribute.call(this, name, 'data:text/javascript,void(0)');
                  if (tag === 'IMG') return origSetAttribute.call(this, name, 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
                  return origSetAttribute.call(this, name, '');
                }
                try {
                  if (!this.getAttribute('data-astravex-orig')) origSetAttribute.call(this, 'data-astravex-orig', rwAttr.upstream);
                  if (!this.getAttribute('data-astravex-px')) origSetAttribute.call(this, 'data-astravex-px', rwAttr.proxyUrl);
                } catch(e) {}
                return origSetAttribute.call(this, name, rwAttr.proxyUrl);
              }
            } else if (tag === 'LINK' && lname === 'href') {
              var relAttr = (this.getAttribute('rel') || '').toLowerCase();
              if (relAttr !== 'preconnect' && relAttr !== 'dns-prefetch') {
                var rwLinkAttr = rewriteProxiedUrl(sval);
                if (rwLinkAttr) {
                  if (SHIELD_ON && isBlockedAdUrl(rwLinkAttr.upstream)) return;
                  return origSetAttribute.call(this, name, rwLinkAttr.proxyUrl);
                }
              }
            } else if ((tag === 'IMAGE' || tag === 'USE' || tag === 'image' || tag === 'use') && (lname === 'href' || lname === 'xlink:href')) {
              var hashIdxAttr = sval.indexOf('#');
              var baseSvgAttr = hashIdxAttr >= 0 ? sval.slice(0, hashIdxAttr) : sval;
              var hashSvgAttr = hashIdxAttr >= 0 ? sval.slice(hashIdxAttr) : '';
              if (baseSvgAttr && isUnproxiedAssetUrl(baseSvgAttr)) {
                var rwSvgAttr = rewriteProxiedUrl(baseSvgAttr);
                if (rwSvgAttr) return origSetAttribute.call(this, name, rwSvgAttr.proxyUrl + hashSvgAttr);
              }
            }
          }
        } catch(e) {}
        return origSetAttribute.apply(this, arguments);
      };
    }

    if (typeof Element !== 'undefined' && Element.prototype && Element.prototype.setAttributeNS) {
      var origSetAttributeNS = Element.prototype.setAttributeNS;
      Element.prototype.setAttributeNS = function(ns, name, value) {
        try {
          if (value == null || typeof name !== 'string' || !name) return origSetAttributeNS.apply(this, arguments);
          if (this.getAttribute && this.getAttribute('data-ax-rescuing') === '1') {
            return origSetAttributeNS.apply(this, arguments);
          }
          var colonIdx = name.indexOf(':');
          var localName = (colonIdx >= 0 ? name.slice(colonIdx + 1) : name).toLowerCase();
          if (localName !== 'href' && localName !== 'src') {
            return origSetAttributeNS.apply(this, arguments);
          }
          var sval = typeof value === 'string' ? value : String(value);
          if (!sval || sval.charAt(0) === '#' || !isUnproxiedAssetUrl(sval)) {
            return origSetAttributeNS.apply(this, arguments);
          }
          var tag = String(this.tagName || '').toUpperCase();
          var hashIdx = sval.indexOf('#');
          var basePart = hashIdx >= 0 ? sval.slice(0, hashIdx) : sval;
          var hashPart = hashIdx >= 0 ? sval.slice(hashIdx) : '';
          if (
            (localName === 'href' && (tag === 'USE' || tag === 'IMAGE' || tag === 'FEIMAGE')) ||
            (localName === 'src' && (tag === 'IMAGE' || tag === 'IMG'))
          ) {
            if (basePart && isUnproxiedAssetUrl(basePart)) {
              var rwNs = rewriteProxiedUrl(basePart);
              if (rwNs) {
                if (SHIELD_ON && isBlockedAdUrl(rwNs.upstream)) {
                  return origSetAttributeNS.call(this, ns, name, '');
                }
                return origSetAttributeNS.call(this, ns, name, rwNs.proxyUrl + hashPart);
              }
            }
          }
        } catch(e) {}
        return origSetAttributeNS.apply(this, arguments);
      };
    }

    // Upgrade direct external <img>/<video>/<audio> to CORS-clean /api/px/ proxy whenever crossOrigin is set for WebGL2/Canvas
    function upgradeMediaElToCorsProxy(el) {
      try {
        if (!el || !el.getAttribute || el.getAttribute('data-ax-rescuing') === '1') return;
        var cur = el.getAttribute('src') || '';
        if (!cur || cur.indexOf('/api/px/') === 0 || cur.indexOf('/api/web-proxy') === 0 || cur.indexOf('blob:') === 0 || cur.indexOf('data:') === 0) return;
        var px = el.getAttribute('data-astravex-px');
        if (!px && isUnproxiedAssetUrl(cur)) {
          var rwCo = rewriteProxiedUrl(cur);
          if (rwCo && !(SHIELD_ON && isBlockedAdUrl(rwCo.upstream))) {
            px = rwCo.proxyUrl;
            try {
              if (!el.getAttribute('data-astravex-orig')) NATIVE_SET_ATTR.call(el, 'data-astravex-orig', rwCo.upstream);
              NATIVE_SET_ATTR.call(el, 'data-astravex-px', px);
            } catch(e) {}
          }
        }
        if (!px) return;
        NATIVE_SET_ATTR.call(el, 'data-ax-rescuing', '1');
        el.src = px;
        el.removeAttribute('data-ax-rescuing');
      } catch(e) {}
    }
    function wrapCrossOriginProperty(Proto) {
      try {
        if (!Proto) return;
        var desc = Object.getOwnPropertyDescriptor(Proto, 'crossOrigin');
        if (!desc || !desc.set || !desc.get) return;
        Object.defineProperty(Proto, 'crossOrigin', {
          configurable: true,
          enumerable: desc.enumerable,
          get: function() { return desc.get.call(this); },
          set: function(val) {
            var res = desc.set.call(this, val);
            if (val !== null && val !== undefined && String(val) !== '') {
              upgradeMediaElToCorsProxy(this);
            }
            return res;
          }
        });
      } catch(e) {}
    }
    wrapCrossOriginProperty(window.HTMLImageElement && HTMLImageElement.prototype);
    wrapCrossOriginProperty(window.HTMLMediaElement && HTMLMediaElement.prototype);

    // Lightweight WebGL & WebGL2 texImage2D/texSubImage2D safety net: never blocks valid calls, prevents unready video crashes & auto-upgrades tainted media to CORS proxy
    function installWebGLTexSafety(GlCtor) {
      try {
        if (!GlCtor || !GlCtor.prototype) return;
        ['texImage2D', 'texSubImage2D'].forEach(function(fnName) {
          var orig = GlCtor.prototype[fnName];
          if (typeof orig !== 'function' || orig.__axSafeWrapped) return;
          var wrapped = function() {
            var srcArg = arguments.length > 0 ? arguments[arguments.length - 1] : null;
            if (srcArg && typeof srcArg === 'object' && srcArg.tagName) {
              var stg = String(srcArg.tagName).toUpperCase();
              if (stg === 'VIDEO') {
                if (srcArg.error || srcArg.seeking || srcArg.readyState < 2 || !srcArg.videoWidth || !srcArg.videoHeight) {
                  return;
                }
              } else if (stg === 'IMG') {
                if (!srcArg.complete || !srcArg.naturalWidth || !srcArg.naturalHeight) {
                  return;
                }
              } else if (stg === 'CANVAS') {
                if (!srcArg.width || !srcArg.height) {
                  return;
                }
              }
            }
            try {
              return orig.apply(this, arguments);
            } catch(glErr) {
              var errName = glErr && glErr.name ? String(glErr.name) : '';
              var errMsg = glErr && glErr.message ? String(glErr.message) : '';
              if (errName === 'SecurityError' || /cross-origin|tainted/i.test(errMsg)) {
                if (srcArg && srcArg.tagName && srcArg.getAttribute) {
                  var rawM = srcArg.getAttribute('data-astravex-px') || srcArg.getAttribute('data-astravex-orig') || srcArg.currentSrc || srcArg.src;
                  if (rawM && !srcArg.getAttribute('data-ax-cors-upgraded')) {
                    try {
                      NATIVE_SET_ATTR.call(srcArg, 'data-ax-cors-upgraded', '1');
                      if (rawM.indexOf('/api/px/') === 0) {
                        NATIVE_SET_ATTR.call(srcArg, 'data-ax-rescuing', '1');
                        srcArg.crossOrigin = 'anonymous';
                        srcArg.src = rawM;
                        srcArg.removeAttribute('data-ax-rescuing');
                      } else {
                        var rwM = rewriteProxiedUrl(rawM);
                        if (rwM) {
                          NATIVE_SET_ATTR.call(srcArg, 'data-ax-rescuing', '1');
                          srcArg.crossOrigin = 'anonymous';
                          srcArg.src = rwM.proxyUrl;
                          srcArg.removeAttribute('data-ax-rescuing');
                        }
                      }
                    } catch(upErr) {}
                  }
                }
                return;
              }
              throw glErr;
            }
          };
          wrapped.__axSafeWrapped = true;
          GlCtor.prototype[fnName] = wrapped;
        });
      } catch(e) {}
    }
    installWebGLTexSafety(window.WebGLRenderingContext);
    installWebGLTexSafety(window.WebGL2RenderingContext);

    // Route dynamic FontFace("...", "url(...)") loads through /api/px/ so custom & icon fonts always load with CORS
    try {
      if (typeof window.FontFace === 'function' && !window.FontFace.__axWrapped) {
        var OrigFontFace = window.FontFace;
        var WrappedFontFace = function(family, source, descriptors) {
          var nextSource = source;
          if (typeof source === 'string' && /url\\s*\\(/i.test(source)) {
            nextSource = source.replace(
              /url\\(\\s*(?:'([^']*)'|"([^"]*)"|([^)'"]+))\\s*\\)/gi,
              function(full, sq, dq, uq) {
                var raw = (sq !== undefined ? sq : dq !== undefined ? dq : uq || '').trim();
                if (!raw || raw.indexOf('data:') === 0 || raw.indexOf('blob:') === 0 || raw.indexOf('/api/px/') === 0 || raw.indexOf('/api/web-proxy') === 0) {
                  return full;
                }
                var rw = rewriteProxiedUrl(raw);
                if (!rw) return full;
                var q = dq !== undefined ? '"' : "'";
                return 'url(' + q + rw.proxyUrl + q + ')';
              }
            );
          }
          if (this instanceof WrappedFontFace) {
            return arguments.length > 2 ? new OrigFontFace(family, nextSource, descriptors) : new OrigFontFace(family, nextSource);
          }
          return arguments.length > 2 ? OrigFontFace(family, nextSource, descriptors) : OrigFontFace(family, nextSource);
        };
        WrappedFontFace.prototype = OrigFontFace.prototype;
        WrappedFontFace.__axWrapped = true;
        window.FontFace = WrappedFontFace;
      }
    } catch(e) {}

    // Route dynamic inline CSS backgroundImage / background / setProperty url(...) through /api/px/
    try {
      var rewriteCssUrlDeclRuntime = function(rawCssVal) {
        if (typeof rawCssVal !== 'string' || rawCssVal.indexOf('url(') === -1) return rawCssVal;
        return rawCssVal.replace(
          /url\\(\\s*(?:'([^']*)'|"([^"]*)"|([^)'"]+))\\s*\\)/gi,
          function(full, sq, dq, uq) {
            var inner = (sq !== undefined ? sq : dq !== undefined ? dq : uq || '').trim();
            if (!inner || inner.indexOf('data:') === 0 || inner.indexOf('blob:') === 0 || inner.indexOf('#') === 0 || inner.indexOf('/api/px/') !== -1 || inner.indexOf('/api/web-proxy') !== -1) {
              return full;
            }
            var rwCss = rewriteProxiedUrl(inner);
            if (!rwCss) return full;
            var qChar = dq !== undefined ? '"' : "'";
            return 'url(' + qChar + rwCss.proxyUrl + qChar + ')';
          }
        );
      };
      if (window.CSSStyleDeclaration && CSSStyleDeclaration.prototype) {
        if (typeof CSSStyleDeclaration.prototype.setProperty === 'function' && !CSSStyleDeclaration.prototype.setProperty.__axWrapped) {
          var origCssSetProp = CSSStyleDeclaration.prototype.setProperty;
          var wrappedCssSetProp = function(propName, value, priority) {
            var nextVal = value;
            if (typeof value === 'string' && value.indexOf('url(') !== -1) {
              nextVal = rewriteCssUrlDeclRuntime(value);
            }
            return origCssSetProp.call(this, propName, nextVal, priority);
          };
          wrappedCssSetProp.__axWrapped = true;
          CSSStyleDeclaration.prototype.setProperty = wrappedCssSetProp;
        }
        ['backgroundImage', 'background'].forEach(function(cssProp) {
          var pDesc = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, cssProp);
          if (pDesc && pDesc.set && pDesc.get && pDesc.configurable) {
            Object.defineProperty(CSSStyleDeclaration.prototype, cssProp, {
              configurable: true,
              enumerable: pDesc.enumerable,
              get: function() { return pDesc.get.call(this); },
              set: function(v) {
                return pDesc.set.call(this, rewriteCssUrlDeclRuntime(v));
              }
            });
          }
        });
      }
    } catch(e) {}

    // Rewrite dynamic document.write / document.writeln snippets before HTML parsing starts
    try {
      var patchDocWriteChunk = function(rawStr) {
        if (typeof rawStr !== 'string' || rawStr.indexOf('<') === -1) return rawStr;
        if (!/<(?:img|script|link|iframe|source|video|audio)\\b/i.test(rawStr)) return rawStr;
        return rawStr.replace(/<(img|script|link|iframe|source|video|audio)\\b([^>]*)>/gi, function(fullT, tg, at) {
          var upTg = String(tg || '').toUpperCase();
          var keepCorsTg = (upTg === 'IMG' || upTg === 'VIDEO' || upTg === 'AUDIO' || upTg === 'SOURCE');
          var cleanedA = String(at || '').replace(keepCorsTg ? /\\s+(?:integrity|nonce)(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?/gi : /\\s+(?:integrity|nonce|crossorigin)(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?/gi, '');
          cleanedA = cleanedA.replace(/(\\s(?:src|href)\\s*=\\s*)(?:"([^"]*)"|'([^']*)'|([^\\s>]+))/gi, function(mA, pfx, dq, sq, uq) {
            var v = (dq || sq || uq || '').trim();
            if (!isUnproxiedAssetUrl(v)) return mA;
            if (upTg === 'IFRAME') {
              var absF = toAbsUrl(v);
              return absF ? (pfx + '"' + makeRenderUrl(absF) + '"') : mA;
            }
            var rwD = rewriteProxiedUrl(v);
            if (!rwD) return mA;
            if (SHIELD_ON && isBlockedAdUrl(rwD.upstream)) {
              if (upTg === 'IMG') return pfx + '"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"';
              if (upTg === 'SCRIPT') return pfx + '"data:text/javascript,void(0)"';
              return pfx + '""';
            }
            return pfx + '"' + rwD.proxyUrl + '"';
          });
          return '<' + tg + cleanedA + '>';
        });
      };
      if (typeof document.write === 'function') {
        var origDocWrite = document.write.bind(document);
        document.write = function() {
          var args = Array.prototype.slice.call(arguments).map(patchDocWriteChunk);
          return origDocWrite.apply(document, args);
        };
      }
      if (typeof document.writeln === 'function') {
        var origDocWriteln = document.writeln.bind(document);
        document.writeln = function() {
          var args = Array.prototype.slice.call(arguments).map(patchDocWriteChunk);
          return origDocWriteln.apply(document, args);
        };
      }
    } catch(e) {}

    if (typeof window.Audio === 'function') {
      var OrigAudio = window.Audio;
      window.Audio = function(src) {
        if (typeof src === 'string' && isUnproxiedAssetUrl(src)) {
          var rwAudio = rewriteProxiedUrl(src);
          if (rwAudio) src = (SHIELD_ON && isBlockedAdUrl(rwAudio.upstream)) ? '' : rwAudio.proxyUrl;
        }
        return arguments.length > 0 ? new OrigAudio(src) : new OrigAudio();
      };
      window.Audio.prototype = OrigAudio.prototype;
    }

    if (typeof window.Worker === 'function') {
      var OrigWorker = window.Worker;
      window.Worker = function(scriptURL, options) {
        var rawW = typeof scriptURL === 'string'
          ? scriptURL
          : (typeof URL !== 'undefined' && scriptURL instanceof URL)
          ? scriptURL.href
          : String(scriptURL || '');
        if (rawW && !rawW.startsWith('blob:') && !rawW.startsWith('data:')) {
          var rwW = rewriteProxiedUrl(rawW);
          if (rwW) scriptURL = (SHIELD_ON && isBlockedAdUrl(rwW.upstream)) ? 'data:text/javascript,void(0)' : rwW.proxyUrl;
        }
        return options !== undefined ? new OrigWorker(scriptURL, options) : new OrigWorker(scriptURL);
      };
      window.Worker.prototype = OrigWorker.prototype;
    }

    if (window.navigator && typeof window.navigator.sendBeacon === 'function') {
      var origBeacon = window.navigator.sendBeacon.bind(window.navigator);
      window.navigator.sendBeacon = function(url, data) {
        var absB = toAbsUrl(url);
        if (SHIELD_ON && absB && isBlockedAdUrl(absB)) return true;
        return origBeacon(url, data);
      };
    }

    if (window.fetch) {
      var origFetch = window.fetch.bind(window);
      window.fetch = function(input, init) {
        var isUrlObj = typeof URL !== 'undefined' && input instanceof URL;
        var rawUrl = typeof input === 'string'
          ? input
          : isUrlObj
          ? input.href
          : (input && input.url) || '';
        var rw = rewriteProxiedUrl(rawUrl);
        if (SHIELD_ON && rw && isBlockedAdUrl(rw.upstream)) {
          return Promise.resolve(new Response('', { status: 204, statusText: 'Blocked by Astravex AdShield' }));
        }
        var reqUrl = rw ? rw.proxyUrl : rawUrl;
        var method = (init && init.method) || (!isUrlObj && typeof input === 'object' && input && input.method) || 'GET';
        var startedAt = Date.now();
        var netId = 'net-' + startedAt + '-' + Math.random().toString(36).slice(2, 6);
        var targetDisplay = rw ? rw.upstream : rawUrl;
        var finalInput = input;
        var finalInit = init;
        var asyncBodyClonePromise = null;
        if (typeof input === 'string' || isUrlObj) {
          finalInput = rw ? reqUrl : input;
        } else if (rw) {
          var reqMethod = String((init && init.method) || input.method || 'GET').toUpperCase();
          var hasReqBody = reqMethod !== 'GET' && reqMethod !== 'HEAD' && (!init || init.body === undefined);
          try {
            var reqBody = hasReqBody ? input.body : (init && init.body);
            var reqInit = {
              method: reqMethod,
              headers: (init && init.headers) || input.headers,
              body: reqBody,
              mode: input.mode === 'navigate' ? 'cors' : input.mode,
              credentials: (init && init.credentials) || input.credentials,
              cache: (init && init.cache) || input.cache,
              redirect: (init && init.redirect) || input.redirect
            };
            if (reqBody !== undefined && reqBody !== null) {
              reqInit.duplex = 'half';
            }
            finalInput = new Request(reqUrl, reqInit);
            finalInit = undefined;
          } catch(reqErr) {
            finalInput = reqUrl;
            finalInit = Object.assign({
              method: reqMethod,
              headers: input.headers,
              credentials: input.credentials,
              cache: input.cache,
              redirect: input.redirect
            }, init || {});
            if (hasReqBody && typeof input.clone === 'function') {
              try {
                asyncBodyClonePromise = input.clone().arrayBuffer();
              } catch(cloneErr) {}
            }
          }
        }
        var runFetchPromise = asyncBodyClonePromise
          ? asyncBodyClonePromise.then(function(buf) {
              if (buf && buf.byteLength > 0) finalInit.body = buf;
              return origFetch(finalInput, finalInit);
            }, function() {
              return origFetch(finalInput, finalInit);
            })
          : origFetch(finalInput, finalInit);
        return runFetchPromise.then(function(resp) {
          if (DEVTOOLS_ACTIVE) {
            postToParent({
              type: 'vortex-network',
              entry: {
                id: netId,
                url: targetDisplay,
                method: String(method).toUpperCase(),
                type: 'Fetch',
                status: resp.status,
                statusText: resp.statusText,
                durationMs: Math.max(1, Date.now() - startedAt),
                timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
              }
            });
          }
          return resp;
        }).catch(function(err) {
          if (DEVTOOLS_ACTIVE) {
            postToParent({
              type: 'vortex-network',
              entry: {
                id: netId,
                url: targetDisplay,
                method: String(method).toUpperCase(),
                type: 'Fetch',
                failed: true,
                statusText: String((err && err.message) || 'Failed'),
                durationMs: Math.max(1, Date.now() - startedAt),
                timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
              }
            });
          }
          throw err;
        });
      };
    }
    if (typeof window.EventSource === 'function') {
      var OrigEventSource = window.EventSource;
      window.EventSource = function(url, eventSourceInitDict) {
        var rwEs = rewriteProxiedUrl(url);
        var nextEsUrl = rwEs ? rwEs.proxyUrl : url;
        return eventSourceInitDict !== undefined ? new OrigEventSource(nextEsUrl, eventSourceInitDict) : new OrigEventSource(nextEsUrl);
      };
      window.EventSource.prototype = OrigEventSource.prototype;
      window.EventSource.CONNECTING = OrigEventSource.CONNECTING;
      window.EventSource.OPEN = OrigEventSource.OPEN;
      window.EventSource.CLOSED = OrigEventSource.CLOSED;
    }
    if (window.XMLHttpRequest && XMLHttpRequest.prototype) {
      var origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function(method, url) {
        var rw = rewriteProxiedUrl(url);
        var nextUrl = (SHIELD_ON && rw && isBlockedAdUrl(rw.upstream)) ? 'data:application/json,{}' : (rw ? rw.proxyUrl : url);
        var args = Array.prototype.slice.call(arguments);
        args[1] = nextUrl;
        if (DEVTOOLS_ACTIVE) {
          try {
            var xhr = this;
            var t0 = Date.now();
            var targetDisplay = rw ? rw.upstream : String(url || '');
            xhr.addEventListener('loadend', function() {
              postToParent({
                type: 'vortex-network',
                entry: {
                  id: 'xhr-' + t0 + '-' + Math.random().toString(36).slice(2, 6),
                  url: targetDisplay,
                  method: String(method || 'GET').toUpperCase(),
                  type: 'XHR',
                  status: xhr.status || 0,
                  failed: xhr.status === 0,
                  durationMs: Math.max(1, Date.now() - t0),
                  timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false })
                }
              });
            });
          } catch(e){}
        }
        return origOpen.apply(this, args);
      };
    }
    var axInsideSafeHistory = false;
    var safeHistory = function(origFn) {
      return function(state, title, url) {
        if (!origFn) return;
        try {
          if (url !== undefined && url !== null && url !== '') {
            var rawStr = unwrapTargetUrl(String(url));
            var u = new URL(rawStr, BASE_URL);
            if (u.origin === VORTEX_ORIGIN) {
              u = new URL(u.pathname + u.search + u.hash, BASE_URL);
            }
            var prevBase = BASE_URL;
            BASE_URL = u.href;
            if (u.href !== prevBase) {
              postToParent({ type: 'vortex-url-sync', url: u.href, title: document.title || '' });
              try {
                if (u.origin !== new URL(prevBase).origin) {
                  var isHttpsNav = window.location.protocol === 'https:';
                  setRawProxyCookie('ax_px_ref=' + encodeURIComponent(u.origin) + '; Path=/; Max-Age=1800; ' + (isHttpsNav ? 'SameSite=None; Secure' : 'SameSite=Lax'));
                }
              } catch(ce) {}
            }
            var virtualNext = (u.pathname || '/') + (u.search || '') + (u.hash || '');
            axInsideSafeHistory = true;
            try {
              return origFn(state, title, virtualNext);
            } finally {
              axInsideSafeHistory = false;
            }
          }
          return origFn(state, title);
        } catch(e) {
          axInsideSafeHistory = false;
        }
      };
    };
    if (window.history) {
      try {
        if ('scrollRestoration' in history) history.scrollRestoration = 'auto';
      } catch(e) {}
      if (NATIVE_PUSH_STATE) history.pushState = safeHistory(NATIVE_PUSH_STATE);
      if (NATIVE_REPLACE_STATE) history.replaceState = safeHistory(NATIVE_REPLACE_STATE);
      window.addEventListener('popstate', function() {
        try {
          var popTarget = '';
          if (window.location.pathname === '/api/web-render') {
            var sp = new URLSearchParams(window.location.search || '');
            var innerPop = sp.get('url');
            if (innerPop && /^https?:\\/\\//i.test(innerPop)) popTarget = innerPop;
          } else {
            popTarget = new URL((window.location.pathname || '/') + (window.location.search || '') + (window.location.hash || ''), BASE_URL).href;
          }
          if (popTarget && popTarget !== BASE_URL) {
            BASE_URL = popTarget;
            postToParent({ type: 'vortex-url-sync', url: BASE_URL, title: document.title || '' });
          }
        } catch(e) {}
      });
      window.addEventListener('hashchange', function() {
        try {
          var baseObj = new URL(BASE_URL);
          baseObj.hash = window.location.hash || '';
          if (baseObj.href !== BASE_URL) {
            BASE_URL = baseObj.href;
            postToParent({ type: 'vortex-url-sync', url: BASE_URL, title: document.title || '' });
          }
        } catch(e) {}
      });
    }
    var axCanAutoNavigate = function(targetHref, kind) {
      try {
        var now = Date.now();
        var key = '__ax_nav_guard_v1__';
        var raw = sessionStorage.getItem(key);
        var log = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(log)) log = [];
        var windowMs = kind === 'reload' ? 12000 : 8000;
        log = log.filter(function(item) { return item && (now - item.t) < windowMs; });
        var normTarget = String(targetHref || '').replace(/#.*$/, '').replace(/\\/+$/, '');
        var sameHits = log.filter(function(item) { return item.u === normTarget && item.k === kind; }).length;
        if (kind === 'reload' && (sameHits >= 1 || log.length >= 2)) return false;
        if (kind !== 'reload' && (sameHits >= 2 || log.length >= 5)) return false;
        log.push({ u: normTarget, k: kind, t: now });
        if (log.length > 10) log = log.slice(-10);
        sessionStorage.setItem(key, JSON.stringify(log));
        return true;
      } catch(e) {
        return false;
      }
    };
    if (window.navigation && typeof window.navigation.addEventListener === 'function') {
      try {
        window.navigation.addEventListener('navigate', function(ev) {
          try {
            if (axInsideSafeHistory || !ev || ev.hashChange || ev.navigationType === 'replace') return;
            if (ev.navigationType === 'reload') {
              if (window.location.pathname !== '/api/web-render' && ev.cancelable) {
                ev.preventDefault();
                if (!axCanAutoNavigate(BASE_URL, 'reload')) return;
                setTimeout(function() {
                  try { window.location.replace(makeRenderUrl(BASE_URL)); } catch(e) {}
                }, 0);
              }
              return;
            }
            var destStr = ev.destination && ev.destination.url;
            if (!destStr) return;
            var destUrl = new URL(destStr, window.location.href);
            if (destUrl.origin === VORTEX_ORIGIN) {
              if (destUrl.pathname === '/api/web-render' || ASTRAVEX_INTERNAL_API_RE.test(destUrl.pathname) || destUrl.pathname.indexOf('/sites/') === 0 || destUrl.pathname.indexOf('/assets/') === 0) return;
              var mappedAbs = new URL(destUrl.pathname + destUrl.search + destUrl.hash, BASE_URL).href;
              if (!ev.cancelable) return;
              ev.preventDefault();
              if (!axCanAutoNavigate(mappedAbs, mappedAbs === BASE_URL ? 'reload' : 'nav')) return;
              postToParent({ type: 'vortex-nav', url: mappedAbs, title: document.title || '', alreadyNavigating: true });
              setTimeout(function() {
                try { window.location.replace(makeRenderUrl(mappedAbs)); } catch(e) {}
              }, 0);
            } else if (/^https?:$/i.test(destUrl.protocol)) {
              var nextExtUrl = unwrapTargetUrl(destUrl.href);
              if (nextExtUrl === BASE_URL) return;
              if (!ev.cancelable) return;
              ev.preventDefault();
              if (!axCanAutoNavigate(nextExtUrl, 'nav')) return;
              postToParent({ type: 'vortex-nav', url: nextExtUrl, title: document.title || '', alreadyNavigating: true });
              setTimeout(function() {
                try { window.location.replace(makeRenderUrl(nextExtUrl)); } catch(e) {}
              }, 0);
            }
          } catch(e) {}
        });
      } catch(e) {}
    }
    if (window.location && typeof window.location.reload === 'function') {
      var axReloadFn = function() {
        if (++reloadBlockCount > 1) return;
        if (!axCanAutoNavigate(BASE_URL, 'reload')) return;
        try { window.location.replace(makeRenderUrl(BASE_URL)); } catch(e) {}
      };
      try {
        Object.defineProperty(window.location, 'reload', { value: axReloadFn, configurable: true });
      } catch(e) {
        try { window.location.reload = axReloadFn; } catch(e2) {}
      }
    }
    ['log', 'warn', 'error', 'info'].forEach(function(lvl) {
      var origFn = console[lvl];
      console[lvl] = function() {
        if (DEVTOOLS_ACTIVE) {
          try {
            var msg = Array.prototype.slice.call(arguments).map(function(a) {
              return typeof a === 'object' ? JSON.stringify(a) : String(a);
            }).join(' ');
            postToParent({ type: 'vortex-console', level: lvl, text: msg.slice(0, 600) });
          } catch(e){}
        }
        if (origFn) return origFn.apply(console, arguments);
      };
    });
    window.__axJsHealth = { ok: true, errors: [] };
    window.addEventListener('error', function(ev) {
      var errMsg = String((ev && ev.message) || 'Script Error');
      if (errMsg.indexOf('Rendering has stopped') !== -1 && window.requestAnimationFrame && document.body) {
        requestAnimationFrame(function() {
          try { document.body.style.transform = 'translateZ(0)'; } catch(e) {}
        });
      }
      var errTxt = errMsg + (ev && ev.lineno ? ' (L' + ev.lineno + ')' : '');
      try {
        if (window.__axJsHealth && window.__axJsHealth.errors.length < 30) {
          window.__axJsHealth.errors.push(errTxt);
        }
      } catch(e) {}
      if (DEVTOOLS_ACTIVE) {
        postToParent({ type: 'vortex-console', level: 'error', text: errTxt.slice(0, 600) });
      }
    });
    window.addEventListener('unhandledrejection', function(ev) {
      var reason = ev && ev.reason;
      var rejTxt = 'UnhandledPromiseRejection: ' + String((reason && reason.message) || reason || 'Unknown');
      try {
        if (window.__axJsHealth && window.__axJsHealth.errors.length < 30) {
          window.__axJsHealth.errors.push(rejTxt);
        }
      } catch(e) {}
      if (DEVTOOLS_ACTIVE) {
        postToParent({ type: 'vortex-console', level: 'error', text: rejTxt.slice(0, 600) });
      }
    });
  } catch(e){}

  function notifyUserNav(u){
    postToParent({ type: 'vortex-nav', url: u, title: document.title || '', alreadyNavigating: true });
  }
  function openLinkInNewTab(u, label){
    if (window.parent && window.parent !== window) {
      postToParent({
        type: 'astravex-command',
        command: 'open-tab',
        url: u,
        title: String(label || '').trim().replace(/\\s+/g, ' ').slice(0, 120)
      });
      return;
    }
    notifyUserNav(u);
    location.href = makeRenderUrl(u);
  }
  function notifyDomReady(){
    lastReportedTitle = document.title || '';
    postToParent({ type: 'vortex-dom-ready', url: BASE_URL, title: lastReportedTitle });
  }
  function hydrateLazyImages() {
    if (document.hidden) return;
    try {
      var placeholderRe = /(?:^|\\/)(?:blank|spacer|placeholder|loading|spinner|empty|pixel|1x1|grey|transparent)(?:[_-]?\\d+x\\d+)?\\.(?:gif|png|jpg|jpeg|svg|webp)(?:\\?|#|$)/i;
      var lazyAttrNames = ['data-src', 'data-original', 'data-lazy-src', 'data-lazy', 'data-thumb', 'data-image', 'data-url', 'data-bgsrc', 'data-echo', 'data-hi-res-src', 'data-fallback-src', 'data-img', 'data-full-src', 'data-src-retina'];
      var imgs = document.querySelectorAll('img:not([data-ax-hydrated="1"])');
      for (var i = 0; i < imgs.length && i < 200; i++) {
        var im = imgs[i];
        if (PREFER_PROXY_IMAGES && im.getAttribute('loading') === 'lazy') {
          im.setAttribute('loading', 'eager');
        }
        var candSrcset = im.getAttribute('data-srcset');
        if (candSrcset && !im.getAttribute('srcset')) {
          im.setAttribute('data-ax-rescuing', '1');
          im.setAttribute('srcset', candSrcset);
          im.removeAttribute('data-ax-rescuing');
        }
        var cand = '';
        for (var li = 0; li < lazyAttrNames.length; li++) {
          var lv = im.getAttribute(lazyAttrNames[li]);
          if (lv) { cand = lv; break; }
        }
        var curAttr = im.getAttribute('src') || '';
        var isPlaceholderCur = !curAttr || curAttr.indexOf('data:image') === 0 || /^about:/i.test(curAttr) || placeholderRe.test(curAttr);
        if (cand && isPlaceholderCur) {
          var nextImg = prepareImageSrcValue(im, cand, true);
          im.setAttribute('data-ax-rescuing', '1');
          im.src = nextImg || cand;
          im.removeAttribute('data-ax-rescuing');
          im.setAttribute('data-ax-hydrated', '1');
        } else if (PREFER_PROXY_IMAGES && curAttr && isUnproxiedAssetUrl(curAttr) && curAttr.indexOf('/api/') === -1) {
          var pxImg = prepareImageSrcValue(im, curAttr, false);
          if (pxImg && pxImg !== curAttr) {
            im.setAttribute('data-ax-rescuing', '1');
            im.src = pxImg;
            im.removeAttribute('data-ax-rescuing');
          }
          im.setAttribute('data-ax-hydrated', '1');
        } else if (im.complete && im.naturalWidth === 0 && curAttr && curAttr.indexOf('data:') !== 0) {
          rescueBrokenImage(im);
          im.setAttribute('data-ax-hydrated', '1');
        } else if (im.complete && im.naturalWidth > 0) {
          im.setAttribute('data-ax-hydrated', '1');
        }
      }
      var picSources = document.querySelectorAll('source[data-srcset]:not([srcset])');
      for (var ps = 0; ps < picSources.length && ps < 120; ps++) {
        var psVal = picSources[ps].getAttribute('data-srcset');
        if (psVal) picSources[ps].setAttribute('srcset', psVal);
      }
      var bgEls = document.querySelectorAll('[data-bg]:not([data-ax-bg="1"]), [data-background]:not([data-ax-bg="1"]), [data-background-image]:not([data-ax-bg="1"]), [data-bgsrc]:not([data-ax-bg="1"])');
      for (var b = 0; b < bgEls.length && b < 100; b++) {
        var bgEl = bgEls[b];
        var bgVal = bgEl.getAttribute('data-bg') || bgEl.getAttribute('data-background') || bgEl.getAttribute('data-background-image') || bgEl.getAttribute('data-bgsrc');
        if (bgVal && (!bgEl.style.backgroundImage || bgEl.style.backgroundImage === 'none')) {
          var rwBg = rewriteProxiedUrl(bgVal);
          bgEl.style.backgroundImage = 'url("' + (rwBg ? rwBg.proxyUrl : bgVal) + '")';
        }
        bgEl.setAttribute('data-ax-bg', '1');
      }
    } catch(e){}
  }
  window.addEventListener('DOMContentLoaded', function() {
    notifyDomReady();
    scheduleIdleTask(function() {
      if (!axTabFrozen && !document.hidden) {
        hydrateLazyImages();
        stripAntiAdBlockWalls();
      }
    }, 300);
    setTimeout(function() {
      if (!axTabFrozen && !document.hidden) hydrateLazyImages();
    }, 1500);
    // Track scroll timestamps quietly for MutationObserver deferral + hydrate scrolled lazy images without mutating body layout
    var axScrollBusyUntil = 0;
    var axScrollHydrateTimer = null;
    function markAxScrolling() {
      axScrollBusyUntil = Date.now() + 180;
      if (!axScrollHydrateTimer && !axTabFrozen && !document.hidden) {
        axScrollHydrateTimer = setTimeout(function() {
          axScrollHydrateTimer = null;
          hydrateLazyImages();
        }, 240);
      }
    }
    try {
      window.addEventListener('scroll', markAxScrolling, { passive: true, capture: true });
      window.addEventListener('wheel', markAxScrolling, { passive: true });
      window.addEventListener('touchmove', markAxScrolling, { passive: true });
    } catch(e) {}
    if (SCRAPED_SPA_MODE && !window.__astravexSvelteBooted) {
      try {
        var mpLinks = document.querySelectorAll('link[rel="modulepreload"][href]');
        var skStartHref = '';
        var skAppHref = '';
        for (var mIdx = 0; mIdx < mpLinks.length; mIdx++) {
          var mpHref = mpLinks[mIdx].getAttribute('href') || '';
          if (mpHref.indexOf('/_app/immutable/entry/start.') !== -1) skStartHref = mpHref;
          else if (mpHref.indexOf('/_app/immutable/entry/app.') !== -1) skAppHref = mpHref;
        }
        if (skStartHref && skAppHref) {
          window.__astravexSvelteBooted = true;
          Promise.all([import(skStartHref), import(skAppHref)]).then(function(mods) {
            var kit = mods[0], app = mods[1];
            if (!kit || typeof kit.start !== 'function' || !app || !app.dictionary) return;
            var target = document.body && document.body.querySelector(':scope > div');
            if (!target) return;
            var routePath = '/';
            try { routePath = new URL(BASE_URL).pathname || '/'; } catch(e) {}
            var trimmedRoute = (routePath.length > 1 && routePath.charAt(routePath.length - 1) === '/') ? routePath.slice(0, -1) : routePath;
            var entry = app.dictionary[routePath] || app.dictionary[trimmedRoute] || app.dictionary['/'];
            var nodeIds = entry && Array.isArray(entry)
              ? [0].concat(Array.isArray(entry[1]) ? entry[1] : []).concat([Math.abs(entry[0])])
              : [0, 3];
            kit.start(app, target, {
              node_ids: nodeIds,
              data: nodeIds.map(function() { return null; }),
              form: null,
              error: null
            });
          }).catch(function(){});
        }
      } catch(e) {}
    }
    if (window.MutationObserver && document.documentElement) {
      var pendingMutNodes = [];
      var mutDebounceTimer = null;
      var ASSET_TAG_RE = /^(?:IMG|SCRIPT|LINK|VIDEO|AUDIO|SOURCE|IFRAME|MODEL-VIEWER|A-ASSET-ITEM|IMAGE|USE)$/i;
      function scheduleMutFlush() {
        if (mutDebounceTimer || axTabFrozen) return;
        mutDebounceTimer = setTimeout(function() {
          mutDebounceTimer = null;
          if (axTabFrozen || document.hidden) return;
          if (window.requestIdleCallback) window.requestIdleCallback(flushMutBatch, { timeout: 90 });
          else flushMutBatch();
        }, 120);
      }
      axRescheduleMut = function() {
        if (pendingMutNodes.length > 0) scheduleMutFlush();
      };
      axClearMutQueue = function() {
        pendingMutNodes.length = 0;
        if (mutDebounceTimer) { clearTimeout(mutDebounceTimer); mutDebounceTimer = null; }
      };
      function flushMutBatch() {
        if (document.hidden || axTabFrozen) return;
        if (Date.now() < axScrollBusyUntil) {
          scheduleMutFlush();
          return;
        }
        var started = performance.now ? performance.now() : 0;
        var count = 0;
        while (pendingMutNodes.length > 0 && count < 28) {
          var nd = pendingMutNodes.shift();
          count++;
          if (!nd || nd.nodeType !== 1 || !nd.isConnected) continue;
          if (ASSET_TAG_RE.test(nd.tagName)) {
            rewriteNodeAsset(nd);
          } else if (nd.childElementCount > 0 && nd.querySelectorAll) {
            if (SHIELD_ON) stripAdsAndCollapseSpaces(nd);
            var children = nd.querySelectorAll('img, script, link, video, audio, source, iframe, model-viewer, a-asset-item, image, use');
            for (var k = 0; k < children.length && k < 64; k++) rewriteNodeAsset(children[k]);
          }
          if (started && count % 8 === 0 && (performance.now() - started) > 2.5) break;
        }
        if (started) {
          axLastMutMs = performance.now() - started;
          axMutBatches++;
        }
        if (pendingMutNodes.length > 0) {
          scheduleMutFlush();
        } else {
          scheduleIdleTask(hydrateLazyImages, 150);
        }
      }
      new MutationObserver(function(mutations) {
        if (document.hidden || axTabFrozen) return;
        var queued = false;
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          if (!added) continue;
          for (var j = 0; j < added.length; j++) {
            var nd = added[j];
            if (nd && nd.nodeType === 1) {
              if (ASSET_TAG_RE.test(nd.tagName)) {
                rewriteNodeAsset(nd);
                if (nd.tagName.toUpperCase() === 'IFRAME') {
                  try {
                    nd.addEventListener('load', function() {
                      try { this.contentWindow.postMessage({ type: 'vortex-mute-tab', muted: Boolean(window.__axTabMuted) }, '*'); } catch(e) {}
                    });
                  } catch(e) {}
                }
                continue;
              }
              if (nd.childElementCount > 0 && nd.querySelectorAll) {
                var fastAssets = nd.querySelectorAll('img, script, link, video, audio, source, iframe');
                for (var fa = 0; fa < fastAssets.length && fa < 48; fa++) {
                  rewriteNodeAsset(fastAssets[fa]);
                }
                if ((fastAssets.length > 48 || (SHIELD_ON && (window.astraShieldLevel || SHIELD_LEVEL) === 'high')) && pendingMutNodes.length < 80) {
                  pendingMutNodes.push(nd);
                  queued = true;
                }
              }
            }
          }
        }
        if (queued && pendingMutNodes.length > 0) {
          scheduleMutFlush();
        }
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: false, characterData: false });
    }
    var titleEl = document.querySelector('title');
    if (titleEl && window.MutationObserver) {
      var titleTimer = null;
      new MutationObserver(function() {
        var nextTitle = document.title || '';
        if (nextTitle && nextTitle !== lastReportedTitle) {
          clearTimeout(titleTimer);
          titleTimer = setTimeout(function() {
            lastReportedTitle = nextTitle;
            postToParent({ type: 'vortex-url-sync', url: BASE_URL, title: nextTitle });
          }, 200);
        }
      }).observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  });
  window.addEventListener('load', function(){
    notifyDomReady();
    scheduleIdleTask(function() {
      if (!axTabFrozen && !document.hidden) {
        hydrateLazyImages();
        stripAntiAdBlockWalls();
      }
    }, 350);
  });
  // Ensure game canvas/iframe receives keyboard focus on pointer interaction & support physical WASD on non-Latin (Arabic) layouts
  document.addEventListener('pointerdown', function(ev) {
    try {
      var t = ev && ev.target;
      if (t && (t.tagName === 'CANVAS' || t.tagName === 'IFRAME')) {
        if (typeof t.tabIndex !== 'number' || t.tabIndex < 0) t.tabIndex = 0;
        if (t.focus) t.focus({ preventScroll: true });
      }
    } catch(e) {}
  }, true);
  try {
    var keyDesc = window.KeyboardEvent && Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, 'key');
    if (keyDesc && keyDesc.get && keyDesc.configurable) {
      Object.defineProperty(KeyboardEvent.prototype, 'key', {
        configurable: true,
        enumerable: keyDesc.enumerable,
        get: function() {
          var rawKey = keyDesc.get.call(this);
          try {
            if (typeof rawKey === 'string' && rawKey.length === 1 && rawKey.charCodeAt(0) > 127) {
              var ae = document.activeElement;
              var isTyping = ae && (/^(INPUT|TEXTAREA|SELECT)$/i.test(ae.tagName) || ae.isContentEditable);
              if (!isTyping && typeof this.code === 'string' && /^Key[A-Z]$/.test(this.code)) {
                var latin = this.code.slice(3);
                return this.shiftKey ? latin : latin.toLowerCase();
              }
            }
          } catch(e) {}
          return rawKey;
        }
      });
    }
  } catch(e) {}
  setTimeout(notifyDomReady, 700);

  function dispatchDownloadCommand(dlUrl, dlFilename, isBlobOrData) {
    try {
      if (isBlobOrData && dlUrl && dlUrl.indexOf('blob:') === 0 && window.fetch) {
        fetch(dlUrl).then(function(r){ return r.blob(); }).then(function(blob) {
          var fr = new FileReader();
          fr.onloadend = function() {
            if (typeof fr.result === 'string') {
              postToParent({
                type: 'astravex-command',
                command: 'download',
                url: fr.result,
                filename: dlFilename || 'download.bin',
                mimeType: blob.type || 'application/octet-stream',
                pcFirst: true,
                autoAccept: true
              });
            }
          };
          fr.readAsDataURL(blob);
        }).catch(function(){});
        return;
      }
      postToParent({
        type: 'astravex-command',
        command: 'download',
        url: dlUrl,
        filename: dlFilename || '',
        pcFirst: true,
        autoAccept: true
      });
    } catch(e) {}
  }

  var ASTRAVEX_DL_EXT_RE = /\\.(zip|rar|7z|tar|gz|tgz|bz2|xz|zst|exe|msi|msix|dmg|pkg|deb|rpm|appimage|apk|aab|ipa|pdf|docx?|xlsx?|pptx?|csv|epub|mp4|mkv|webm|avi|mov|mp3|wav|flac|aac|ogg|m4a|iso|img|bin|rom|torrent|cpp|py|ts|js|json|sql|wasm)(\\?|#|$)/i;

  function tryDismissTarget() {
    // Let the website manage and adjust its own modals, overlays, and scrolling natively
    return false;
  }

  function executeAstravexCommand(cmd, opts) {
    var payload = opts && typeof opts === 'object' ? Object.assign({}, opts) : {};
    var normalizedCmd = String(cmd || 'navigate').toLowerCase();
    if (normalizedCmd === 'navigate' || normalizedCmd === 'set-url' || normalizedCmd === 'change-site') {
      var rawTarget = String(payload.url || '');
      if (!rawTarget) return false;
      if (/^astravex:\\/\\//i.test(rawTarget)) {
        postToParent({ type: 'astravex-command', command: normalizedCmd, url: rawTarget, title: payload.title || '' });
        return true;
      }
      var absTarget = toAbsUrl(rawTarget) || unwrapTargetUrl(rawTarget);
      if (absTarget && /^https?:\\/\\//i.test(absTarget)) {
        notifyUserNav(absTarget);
        postToParent({ type: 'astravex-command', command: normalizedCmd, url: absTarget, title: payload.title || '' });
        location.href = makeRenderUrl(absTarget);
        return true;
      }
      return false;
    }
    if (normalizedCmd === 'open-tab') {
      var tabUrl = String(payload.url || '');
      var absTabUrl = /^astravex:\\/\\//i.test(tabUrl) ? tabUrl : (toAbsUrl(tabUrl) || unwrapTargetUrl(tabUrl));
      if (absTabUrl) {
        postToParent({ type: 'astravex-command', command: 'open-tab', url: absTabUrl, title: payload.title || '' });
        return true;
      }
      return false;
    }
    if (normalizedCmd === 'reload') {
      postToParent({ type: 'astravex-command', command: 'reload', hardReset: Boolean(payload.hardReset) });
      performInPlaceSoftRefresh();
      return true;
    }
    if (normalizedCmd === 'back' || normalizedCmd === 'forward') {
      postToParent({ type: 'astravex-command', command: normalizedCmd });
      return true;
    }
    if (normalizedCmd === 'fullscreen') {
      try {
        var fsEl = document.documentElement || document.body;
        if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
        else if (fsEl && fsEl.requestFullscreen) fsEl.requestFullscreen();
      } catch(e) {}
      return true;
    }
    postToParent(Object.assign({ type: 'astravex-command', command: normalizedCmd }, payload));
    return true;
  }
  try {
    window.AstravexChromium = Object.freeze({
      engine: ENGINE_MODE,
      version: ${JSON.stringify(getActiveChromiumVersion())},
      exec: executeAstravexCommand,
      navigate: function(url, title) { return executeAstravexCommand('navigate', { url: url, title: title }); },
      setUrl: function(url, title) { return executeAstravexCommand('set-url', { url: url, title: title }); },
      changeSite: function(url, title) { return executeAstravexCommand('change-site', { url: url, title: title }); },
      openTab: function(url, title) { return executeAstravexCommand('open-tab', { url: url, title: title }); },
      reload: function(hardReset) { return executeAstravexCommand('reload', { hardReset: Boolean(hardReset) }); },
      back: function() { return executeAstravexCommand('back'); },
      forward: function() { return executeAstravexCommand('forward'); },
      download: function(url, filename) { return executeAstravexCommand('download', { url: url, filename: filename, autoAccept: true }); },
      copy: function(text) { return executeAstravexCommand('copy', { text: String(text || '') }); },
      mute: function() { return executeAstravexCommand('mute'); },
      unmute: function() { return executeAstravexCommand('unmute'); },
      fullscreen: function() { return executeAstravexCommand('fullscreen'); }
    });
    window.astravexCommand = executeAstravexCommand;
  } catch(e) {}

  function extractButtonTargetUrl(btn) {
    if (!btn) return null;
    var attrList = ['formaction', 'data-chromium-url', 'data-site-url', 'data-action-url', 'data-href', 'data-url', 'data-link', 'data-to', 'data-navigate', 'data-route', 'data-path', 'data-redirect', 'data-target-url', 'href'];
    for (var i = 0; i < attrList.length; i++) {
      var v = btn.getAttribute && btn.getAttribute(attrList[i]);
      if (v && !v.startsWith('#') && !v.startsWith('javascript:')) return v;
    }
    var onclk = (btn.getAttribute && btn.getAttribute('onclick')) || '';
    if (onclk) {
      var m = onclk.match(/(?:window\\.location(?:\\.href)?|location(?:\\.href)?|location\\.assign|location\\.replace|window\\.open|AstravexChromium\\.(?:navigate|setUrl|changeSite))\\s*(?:\\(|=)\\s*['"]([^'"]+)['"]/i);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  // Universal Astravex Right-Click Context Menu inside every webpage (never blocked by websites or Shadow DOM)
  window.addEventListener('contextmenu', function(ev) {
    if (window.__axBypassContextOnce) {
      window.__axBypassContextOnce = false;
      return;
    }
    try {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      var selText = '';
      try { selText = String(window.getSelection ? window.getSelection() : '').trim().slice(0, 600); } catch(e) {}
      var path = ev.composedPath ? ev.composedPath() : [];
      var rawTarget = (path && path.length ? path[0] : ev.target) || null;
      var tEl = rawTarget && rawTarget.nodeType === 1 ? rawTarget : (rawTarget && rawTarget.parentElement);
      var linkEl = tEl && tEl.closest ? tEl.closest('a[href], area[href]') : null;
      var imgEl = tEl && tEl.closest ? tEl.closest('img[src]') : null;
      if (!linkEl && path && path.length) {
        for (var pi = 0; pi < path.length; pi++) {
          var pn = path[pi];
          if (pn && pn.nodeType === 1 && (pn.tagName === 'A' || pn.tagName === 'AREA') && pn.getAttribute && pn.getAttribute('href')) {
            linkEl = pn;
            break;
          }
        }
      }
      if (!imgEl && path && path.length) {
        for (var pj = 0; pj < path.length; pj++) {
          var pm = path[pj];
          if (pm && pm.nodeType === 1 && pm.tagName === 'IMG' && (pm.getAttribute('data-astravex-orig') || pm.currentSrc || pm.getAttribute('src'))) {
            imgEl = pm;
            break;
          }
        }
      }
      var linkHref = '';
      if (linkEl) {
        var rawH = linkEl.getAttribute('href') || '';
        if (rawH && !rawH.startsWith('#') && !rawH.startsWith('javascript:')) {
          try { linkHref = unwrapTargetUrl(new URL(rawH, BASE_URL).href); } catch(e) {}
        }
      }
      var imgSrc = '';
      if (imgEl) {
        var rawImg = imgEl.getAttribute('data-astravex-orig') || imgEl.currentSrc || imgEl.getAttribute('src') || '';
        if (rawImg) {
          try { imgSrc = unwrapTargetUrl(rawImg); } catch(e) { imgSrc = rawImg; }
        }
      }
      postToParent({
        type: 'vortex-contextmenu',
        clientX: ev.clientX || 0,
        clientY: ev.clientY || 0,
        selectedText: selText,
        linkUrl: linkHref,
        imageUrl: imgSrc
      });
    } catch(e) {}
  }, true);

  // Preserve native site CSS colors, contrast, and hero overlay typography unmodified

  // Strip target="_blank"/_top/_parent BEFORE website handlers run & dismiss parent menus when user clicks inside page
  document.addEventListener('pointerdown', function(ev) {
    try {
      if (ev.button !== 2) {
        postToParent({ type: 'vortex-close-menus' });
      }
      var t = ev.target && ev.target.closest ? ev.target.closest('a[target], form[target]') : null;
      if (t) {
        var tg = (t.getAttribute('target') || '').toLowerCase();
        if (tg === '_blank' || tg === '_top' || tg === '_parent') {
          t.setAttribute('data-ax-ext-target', '1');
          t.removeAttribute('target');
        }
      }
    } catch(e) {}
  }, true);

  // Rocket Speed Hover Link Pre-fetcher (warms target page cache 65ms after hovering any external link)
  (function initRocketHoverPrefetch(){
    var prefetched = Object.create(null);
    var prefetchCount = 0;
    var hoverTimer = null;
    document.addEventListener('pointerover', function(ev) {
      try {
        if (prefetchCount >= 12 || (navigator && navigator.onLine === false)) return;
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
        if (!a) return;
        var rawH = a.getAttribute('href') || '';
        if (!rawH || rawH.charAt(0) === '#' || rawH.indexOf('javascript:') === 0) return;
        if (a.hasAttribute('download')) return;
        var resolved = unwrapTargetUrl(new URL(rawH, BASE_URL).href);
        if (!/^https?:\\/\\//i.test(resolved)) return;
        var curBaseNoHash = String(BASE_URL || '').split('#')[0];
        var nextNoHash = resolved.split('#')[0];
        if (!nextNoHash || nextNoHash === curBaseNoHash) return;
        if (prefetched[nextNoHash] || /(?:logout|signout|delete|remove)/i.test(nextNoHash) || ASTRAVEX_DL_EXT_RE.test(nextNoHash)) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(function() {
          if (prefetched[nextNoHash] || prefetchCount >= 12) return;
          prefetched[nextNoHash] = 1;
          prefetchCount++;
          fetch(makeRenderUrl(nextNoHash) + '&prefetch=1', { priority: 'low' }).catch(function(){});
        }, 65);
      } catch(e) {}
    }, true);
  })();

  function findClosestFromEvent(ev, selector) {
    try {
      var t = ev && ev.target && ev.target.nodeType === 1 ? ev.target : (ev && ev.target && ev.target.parentElement);
      if (t && t.closest) {
        var hit = t.closest(selector);
        if (hit) return hit;
      }
      if (ev && typeof ev.composedPath === 'function') {
        var path = ev.composedPath();
        for (var i = 0; i < path.length; i++) {
          var node = path[i];
          if (node && node.nodeType === 1 && node.matches && node.matches(selector)) {
            return node;
          }
        }
      }
    } catch(e) {}
    return null;
  }

  document.addEventListener('click', function(ev){
    var fileInp = findClosestFromEvent(ev, 'input[type="file"]');
    if (fileInp && !fileInp.getAttribute('data-vortex-file-ok')) {
      ev.preventDefault();
      ev.stopPropagation();
      askVortexPermission('vortex-request-file-picker', { label: fileInp.getAttribute('accept') || '' }).then(function(allowed) {
        if (!allowed) return;
        fileInp.setAttribute('data-vortex-file-ok', '1');
        try { fileInp.click(); } catch(e) {}
        setTimeout(function() { fileInp.removeAttribute('data-vortex-file-ok'); }, 300);
      });
      return;
    }
    if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    // Capture-phase intercept for cross-origin / _blank / _top / _parent / download links BEFORE site stopPropagation() can silence bubble phase
    var capA = findClosestFromEvent(ev, 'a[href], area[href]');
    if (!capA) return;
    var rawCapHref = capA.getAttribute('href') || '';
    if (!rawCapHref || rawCapHref.startsWith('#') || rawCapHref.startsWith('javascript:')) return;
    try {
      if (/^(blob:|data:)/i.test(rawCapHref)) {
        ev.preventDefault();
        dispatchDownloadCommand(rawCapHref, capA.getAttribute('download') || 'download.bin', true);
        return;
      }
      var capResolved = unwrapTargetUrl(new URL(rawCapHref, BASE_URL).href);
      if (!/^https?:/i.test(capResolved)) return;
      if (capA.hasAttribute('download') || ASTRAVEX_DL_EXT_RE.test(capResolved)) {
        ev.preventDefault();
        dispatchDownloadCommand(capResolved, capA.getAttribute('download') || '', false);
        return;
      }
      var capBaseNoHash = String(BASE_URL || '').split('#')[0];
      var capResolvedNoHash = String(capResolved || '').split('#')[0];
      if (capResolvedNoHash === capBaseNoHash && capResolved.indexOf('#') !== -1) {
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      capA.removeAttribute('target');
      var capLabel = (capA.getAttribute('aria-label') || capA.getAttribute('title') || capA.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80);
      openLinkInNewTab(capResolved, capLabel);
    } catch(e) {}
  }, true);

  document.addEventListener('click', function(ev){
    if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var ytSearchBtn = findClosestFromEvent(ev, 'button.ytSearchboxComponentSearchButton, #search-icon-legacy');
    if (ytSearchBtn && /youtube\\.com/i.test(BASE_URL)) {
      var inp = document.querySelector('input[name="search_query"], yt-searchbox input[type="text"]');
      var qVal = inp && inp.value ? String(inp.value).trim() : '';
      if (qVal) {
        ev.preventDefault();
        var nextYtUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(qVal);
        notifyUserNav(nextYtUrl);
        location.href = makeRenderUrl(nextYtUrl);
        return;
      }
    }
    var a = findClosestFromEvent(ev, 'a[href], area[href]');
    if (!a) {
      if (ev.defaultPrevented) return;
      if (tryDismissTarget(ev.target)) return;
      var cmdEl = findClosestFromEvent(ev, '[data-astravex-cmd], [data-chromium-url], [data-site-url]');
      if (cmdEl) {
        var explicitCmd = cmdEl.getAttribute('data-astravex-cmd') || 'change-site';
        var cmdTargetUrl = cmdEl.getAttribute('data-chromium-url') || cmdEl.getAttribute('data-site-url') || extractButtonTargetUrl(cmdEl);
        if (explicitCmd || cmdTargetUrl) {
          ev.preventDefault();
          executeAstravexCommand(explicitCmd, {
            url: cmdTargetUrl || '',
            title: cmdEl.getAttribute('data-title') || cmdEl.textContent || '',
            text: cmdEl.getAttribute('data-copy') || ''
          });
          return;
        }
      }
      var btnEl = findClosestFromEvent(ev, 'button, [role="button"], [role="link"], [data-href], [data-url], [data-link], [data-to], [data-navigate], [data-route], [data-path], [data-redirect], [data-action-url], input[type="button"]');
      if (btnEl) {
        var btnTargetRaw = extractButtonTargetUrl(btnEl);
        if (btnTargetRaw) {
          try {
            if (/^(blob:|data:)/i.test(btnTargetRaw)) {
              ev.preventDefault();
              dispatchDownloadCommand(btnTargetRaw, btnEl.getAttribute('download') || 'download.bin', true);
              return;
            }
            var btnResolved = new URL(btnTargetRaw, BASE_URL).href;
            if (/^https?:/i.test(btnResolved)) {
              ev.preventDefault();
              if (btnEl.hasAttribute('download') || ASTRAVEX_DL_EXT_RE.test(btnResolved)) {
                dispatchDownloadCommand(btnResolved, btnEl.getAttribute('download') || '', false);
                return;
              }
              var btnLabel = (btnEl.getAttribute('aria-label') || btnEl.getAttribute('title') || btnEl.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80);
              openLinkInNewTab(btnResolved, btnLabel);
              return;
            }
          } catch(e) {}
        }
      }
      if (!findClosestFromEvent(ev, 'input, textarea, select, option, label, [contenteditable="true"], canvas, video')) {
        try {
          var activeSel = window.getSelection ? window.getSelection() : null;
          if (!activeSel || activeSel.isCollapsed) {
            var cNode = null;
            var cOff = -1;
            if (document.caretPositionFromPoint) {
              var cp = document.caretPositionFromPoint(ev.clientX, ev.clientY);
              if (cp) { cNode = cp.offsetNode; cOff = cp.offset; }
            } else if (document.caretRangeFromPoint) {
              var cr = document.caretRangeFromPoint(ev.clientX, ev.clientY);
              if (cr) { cNode = cr.startContainer; cOff = cr.startOffset; }
            }
            if (cNode && cNode.nodeType === 3 && cOff >= 0) {
              var txt = String(cNode.nodeValue || '');
              var urlRe = /(?:https?:\\/\\/|www\\.)[^\\s<>"'\\)\\]\\}]+|\\b[a-z0-9][a-z0-9-]{1,40}\\.(?:com|net|org|io|gg|app|dev|ai|tv|me|co|ru|uk|de|fr|edu|gov)(?:\\/[^\\s<>"'\\)\\]\\}]*)?/gi;
              var m;
              while ((m = urlRe.exec(txt)) !== null) {
                var st = m.index;
                var en = st + m[0].length;
                if (cOff >= st && cOff <= en) {
                  var rawTxtUrl = m[0].replace(/[.,;:!?\\)\\]]+$/, '');
                  var fullTxtUrl = /^https?:\\/\\//i.test(rawTxtUrl) ? rawTxtUrl : ('https://' + rawTxtUrl);
                  if (/^https?:\\/\\/[^\\s/]+\\.[a-z]{2,}/i.test(fullTxtUrl)) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    openLinkInNewTab(fullTxtUrl, rawTxtUrl);
                    return;
                  }
                }
              }
            }
          }
        } catch(e) {}
      }
      return;
    }
    var hadExtTarget = a.getAttribute('data-ax-ext-target') === '1';
    if (a.hasAttribute('target')) {
      var origTarget = (a.getAttribute('target') || '').toLowerCase();
      if (origTarget === '_blank' || origTarget === '_top' || origTarget === '_parent') hadExtTarget = true;
      a.removeAttribute('target');
    }
    var href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    try {
      if (/^(blob:|data:)/i.test(href)) {
        ev.preventDefault();
        dispatchDownloadCommand(href, a.getAttribute('download') || 'download.bin', true);
        return;
      }
      var resolved = unwrapTargetUrl(new URL(href, BASE_URL).href);
      var curOrigin2 = new URL(BASE_URL).origin;
      var nextOrigin2 = new URL(resolved).origin;
      if (ev.defaultPrevented && !hadExtTarget && nextOrigin2 === curOrigin2) {
        var curBaseClean = String(BASE_URL || '').split('#')[0];
        var nextClean = String(resolved || '').split('#')[0];
        if (nextClean && nextClean !== curBaseClean && /^https?:/i.test(resolved)) {
          var preClickUrl = BASE_URL;
          var preLocHref = window.location.href;
          setTimeout(function() {
            try {
              if (BASE_URL === preClickUrl && window.location.href === preLocHref && !a.hasAttribute('download') && !ASTRAVEX_DL_EXT_RE.test(resolved)) {
                notifyUserNav(resolved);
                location.href = makeRenderUrl(resolved);
              }
            } catch(e) {}
          }, 1100);
        }
        return;
      }
      var curBaseNoHash = String(BASE_URL || '').split('#')[0];
      var resolvedNoHash = String(resolved || '').split('#')[0];
      if (resolvedNoHash === curBaseNoHash && resolved.indexOf('#') !== -1) {
        return;
      }
      if (/^https?:/i.test(resolved)) {
        var isDl = a.hasAttribute('download') || ASTRAVEX_DL_EXT_RE.test(resolved);
        if (isDl) {
          ev.preventDefault();
          var dlName = a.getAttribute('download') || '';
          dispatchDownloadCommand(resolved, dlName, false);
          return;
        }
        ev.preventDefault();
        var aLabel = (a.getAttribute('aria-label') || a.getAttribute('title') || a.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 80);
        openLinkInNewTab(resolved, aLabel);
      }
    } catch(e){}
  }, false);

  // Intercept programmatic hidden <a download>.click() downloads triggered by websites
  try {
    var origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
      try {
        var hrefAttr = this.getAttribute('href') || this.href || '';
        if (hrefAttr && /^(blob:|data:)/i.test(hrefAttr)) {
          dispatchDownloadCommand(hrefAttr, this.getAttribute('download') || 'download.bin', true);
          return;
        }
        if (hrefAttr) {
          var absDl = new URL(hrefAttr, BASE_URL).href;
          var looksDl = this.hasAttribute('download') || ASTRAVEX_DL_EXT_RE.test(absDl);
          if (looksDl && /^https?:/i.test(absDl)) {
            dispatchDownloadCommand(absDl, this.getAttribute('download') || '', false);
            return;
          }
        }
      } catch(e) {}
      return origAnchorClick.apply(this, arguments);
    };
  } catch(e) {}

  document.addEventListener('submit', function(ev){
    var form = ev.target;
    if (!form || !form.tagName || form.tagName.toUpperCase() !== 'FORM') return;
    var method = String(form.getAttribute('method') || 'get').toLowerCase();
    try {
      var rawAct = form.getAttribute('action') || BASE_URL;
      if (rawAct.indexOf(VORTEX_ORIGIN + '/api/web-render') === 0 || rawAct.indexOf('/api/web-render') === 0) return;
      var target = new URL(rawAct, BASE_URL);
      if (!/^https?:/i.test(target.href)) return;
      if (method === 'post') {
        notifyUserNav(target.href);
        form.setAttribute('action', makeRenderUrl(target.href));
        form.setAttribute('method', 'post');
        return;
      }
      if (method !== 'get') return;
      target.search = '';
      var fd = null;
      try {
        fd = ev.submitter ? new FormData(form, ev.submitter) : new FormData(form);
      } catch(fe) {
        fd = new FormData(form);
      }
      fd.forEach(function(val, key){
        if (typeof val === 'string') target.searchParams.append(key, val);
      });
      if (/(?:^|\\.)google\\.[a-z.]+$/i.test(target.hostname) && /^\\/search$/i.test(target.pathname)) {
        ['sca_esv', 'sei', 'ved', 'uact', 'sclient', 'gs_lp', 'source', 'oq', 'biw', 'bih', 'dpr', 'ei', 'iflsig', 'gbv'].forEach(function(k) {
          target.searchParams.delete(k);
        });
      }
      ev.preventDefault();
      notifyUserNav(target.href);
      location.href = makeRenderUrl(target.href);
    } catch(e){}
  }, true);

  // Intercept programmatic form.submit() / form.requestSubmit() so websites cannot trigger unproxied external redirects
  try {
    if (window.HTMLFormElement && HTMLFormElement.prototype) {
      var origFormSubmit = HTMLFormElement.prototype.submit;
      HTMLFormElement.prototype.submit = function() {
        try {
          var m = String(this.getAttribute('method') || 'get').toLowerCase();
          var rawAct = this.getAttribute('action') || BASE_URL;
          if (rawAct.indexOf('/api/web-render') === -1) {
            var target = new URL(rawAct, BASE_URL);
            if (/^https?:/i.test(target.href)) {
              this.removeAttribute('target');
              if (m === 'post') {
                notifyUserNav(target.href);
                this.setAttribute('action', makeRenderUrl(target.href));
                return origFormSubmit.apply(this, arguments);
              }
              if (m === 'get') {
                target.search = '';
                var fd = new FormData(this);
                fd.forEach(function(val, key) {
                  if (typeof val === 'string') target.searchParams.append(key, val);
                });
                notifyUserNav(target.href);
                location.href = makeRenderUrl(target.href);
                return;
              }
            }
          }
        } catch(e) {}
        return origFormSubmit.apply(this, arguments);
      };
    }
  } catch(e) {}

  document.addEventListener('keydown', function(ev){
    if (ev.key !== 'Enter' || ev.shiftKey) return;
    var el = ev.target;
    if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
    try {
      var curHost = new URL(BASE_URL).hostname.toLowerCase();
      var name = (el.getAttribute('name') || '').toLowerCase();
      var ph = (el.getAttribute('placeholder') || '').toLowerCase();
      var q = String(el.value || '').trim();
      if (!q) return;
      if (/youtube\\.com/i.test(curHost)) {
        if (name === 'search_query' || ph.indexOf('بحث') !== -1 || ph.indexOf('search') !== -1) {
          ev.preventDefault();
          var nextYt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
          notifyUserNav(nextYt);
          location.href = makeRenderUrl(nextYt);
          return;
        }
      }
      if (name === 'q' || (el.form && /\\/search\\b/i.test(el.form.getAttribute('action') || ''))) {
        if (/(?:^|\\.)google\\.[a-z.]+$/i.test(curHost)) {
          ev.preventDefault();
          if (ev.stopPropagation) ev.stopPropagation();
          var nextG = 'https://www.google.com/search?q=' + encodeURIComponent(q);
          notifyUserNav(nextG);
          location.href = makeRenderUrl(nextG);
          return;
        }
        if (/(?:^|\\.)bing\\.com$/i.test(curHost)) {
          ev.preventDefault();
          if (ev.stopPropagation) ev.stopPropagation();
          var nextB = 'https://www.bing.com/search?q=' + encodeURIComponent(q);
          notifyUserNav(nextB);
          location.href = makeRenderUrl(nextB);
          return;
        }
        if (/(?:^|\\.)duckduckgo\\.com$/i.test(curHost)) {
          ev.preventDefault();
          if (ev.stopPropagation) ev.stopPropagation();
          var nextD = 'https://duckduckgo.com/?q=' + encodeURIComponent(q);
          notifyUserNav(nextD);
          location.href = makeRenderUrl(nextD);
          return;
        }
      }
    } catch(e){}
  }, true);
})();
</script>`;

      if (/<head(?:\s[^>]*)?>/i.test(html)) {
        html = html.replace(/<head(?:\s[^>]*)?>/i, (m) => `${m}${injectedHead}`);
      } else if (/<html(?:\s[^>]*)?>/i.test(html)) {
        html = html.replace(/<html(?:\s[^>]*)?>/i, (m) => `${m}<head>${injectedHead}</head>`);
      } else if (/^\s*<!doctype[^>]*>/i.test(html)) {
        html = html.replace(/^\s*<!doctype[^>]*>/i, (m) => `${m}<head>${injectedHead}</head>`);
      } else {
        html = `<!doctype html><html><head>${injectedHead}</head><body>${html}</body></html>`;
      }

      if (req.method === 'GET' && status === 200 && html.length < 2_500_000) {
        if (webRenderCache.size >= 24) {
          const oldest = webRenderCache.keys().next().value;
          if (oldest) webRenderCache.delete(oldest);
        }
        webRenderCache.set(cacheKey, { html, finalUrl, status, contentType, ts: Date.now() });
      }
      if (isPrefetchRequest) {
        res.setHeader('X-Astravex-Rocket', 'prefetch-warmed; http3-ready=1');
        return res.status(200).json({ ok: true, prefetched: true, cached: false, url: finalUrl });
      }
      const etagFinal = `W/"ax-${crypto.createHash('sha1').update(html).digest('hex').slice(0, 16)}"`;
      res.setHeader('ETag', etagFinal);
      if (activePcProfile) {
        res.setHeader('X-Astravex-PC', `${activePcProfile.tier}; cores=${activePcProfile.cpuCores}; ram=${activePcProfile.memoryGb}GB; gpu=${activePcProfile.hasWebGL2 ? 'webgl2' : activePcProfile.hasWebGL ? 'webgl' : 'cpu'}`);
      }
      if (vpnEnabled) {
        res.setHeader('X-Astravex-VPN', `active; tier=${vpnTier}; region=${vpnRegion}`);
      }
      if (req.headers['if-none-match'] === etagFinal) {
        return res.status(304).end();
      }
      const acceptEnc = String(req.headers['accept-encoding'] || '');
      if (/\bbr\b/i.test(acceptEnc) && html.length > 2048) {
        const br = await new Promise<Buffer | null>((resolve) => {
          zlib.brotliCompress(
            Buffer.from(html, 'utf8'),
            { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
            (err, out) => resolve(err ? null : out)
          );
        });
        if (br) {
          res.setHeader('Content-Encoding', 'br');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('X-Astravex-Rocket', 'br; lazy=1; defer=1; prefetch=1; http3-ready=1');
          return res.status(status).send(br);
        }
      }
      if (/\bgzip\b/i.test(acceptEnc) && html.length > 2048) {
        const gz = await new Promise<Buffer | null>((resolve) => {
          zlib.gzip(Buffer.from(html, 'utf8'), { level: 4 }, (err, out) => resolve(err ? null : out));
        });
        if (gz) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('X-Astravex-Rocket', 'gzip; lazy=1; defer=1; prefetch=1; http3-ready=1');
          return res.status(status).send(gz);
        }
      }
      res.setHeader('X-Astravex-Rocket', 'plain; lazy=1; defer=1; prefetch=1; http3-ready=1');
      return res.status(status).send(html);
    } catch (err: any) {
      const msg = String(err?.message || 'Unable to load page');
      const isDns = /ENOTFOUND|EAI_AGAIN|getaddrinfo|domain|host|\.example|\.invalid/i.test(msg + ' ' + rawUrl);
      const errCode = isDns ? 'ERR_NAME_NOT_RESOLVED' : /timeout|ETIMEDOUT|abort/i.test(msg) ? 'ERR_TIMED_OUT' : 'ERR_CONNECTION_FAILED';
      const status = /محظور|رابط/.test(msg) ? 400 : 502;
      const isLightReq = String(req.query.theme || '').toLowerCase() === 'light';
      const bg = isLightReq ? '#f8fafc' : '#060a16';
      const fg = isLightReq ? '#0f172a' : '#f1f5f9';
      const muted = isLightReq ? '#475569' : '#94a3b8';
      const borderCol = isLightReq ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.22)';
      return res.status(status).send(`<!doctype html>
<html dir="rtl" lang="ar" data-ax-error-page="1">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Astravex — تعذر الوصول للموقع</title>
<script>try{if(window.parent&&window.parent!==window){window.parent.postMessage({type:'vortex-error-page',errorKind:'browser-network',errCode:${JSON.stringify(errCode)},status:${JSON.stringify(status)},url:${JSON.stringify(rawUrl)}},'*');window.parent.postMessage({type:'vortex-load-failed',url:${JSON.stringify(rawUrl)},errorPageRendered:true,errorKind:'browser-network',errCode:${JSON.stringify(errCode)}},'*');}}catch(e){}</script>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:${bg};color:${fg};font-family:'Segoe UI',system-ui,-apple-system,sans-serif;overflow:hidden}
  .card{position:relative;max-width:480px;width:100%;padding:30px 26px;border-radius:22px;border:1px solid ${borderCol};background:${isLightReq ? '#ffffff' : '#10182d'};text-align:center;box-shadow:0 18px 40px rgba(0,0,0,.22)}
  .code{display:inline-block;padding:3px 10px;border-radius:8px;font:700 11px monospace;letter-spacing:.5px;background:rgba(244,63,94,.14);color:#fb7185;border:1px solid rgba(244,63,94,.28);margin:10px 0 14px}
  h2{margin:0 0 8px;font-size:20px;font-weight:800}
  p{font-size:13.5px;color:${muted};line-height:1.65;margin:0 0 22px;word-break:break-word}
  .acts{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
  button{padding:10px 20px;border-radius:12px;font:700 13px system-ui;cursor:pointer}
  .primary{border:0;background:linear-gradient(135deg,#0284c7,#4f46e5);color:#fff}
  .ghost{border:1px solid ${borderCol};background:transparent;color:${fg}}
</style>
</head>
<body>
  <div class="card">
    <svg viewBox='0 0 270 185' style='width:240px;max-width:100%;margin:0 auto 8px;display:block'>
      <path d='M10 148C45 148 65 160 110 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/>
      <path d='M260 148C225 148 205 160 160 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/>
      <rect x='104' y='136' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/>
      <rect x='148' y='136' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/>
      <path d='M135 123L138 131L133 134L136 141' fill='none' stroke='#38bdf8' stroke-width='2.4'/>
      <ellipse cx='135' cy='94' rx='28' ry='30' fill='#14b8a6'/><ellipse cx='138' cy='101' rx='17' ry='20' fill='#fde68a'/>
      <circle cx='135' cy='59' r='24' fill='#14b8a6'/>
      <path d='M129 36C122 18 134 15 135 34Z' fill='#fb7185'/><path d='M136 35C138 14 149 18 143 37Z' fill='#fbbf24'/>
      <ellipse cx='126' cy='56' rx='10' ry='11' fill='#fff'/><ellipse cx='145' cy='56' rx='10' ry='11' fill='#fff'/>
      <circle cx='126' cy='57' r='3.8' fill='#0f172a'/><circle cx='145' cy='57' r='3.8' fill='#0f172a'/>
      <path d='M129 63Q136 59 144 63Q142 74 135 76Q130 73 129 63Z' fill='#f97316'/>
      <ellipse cx='136' cy='72' rx='4.5' ry='5' fill='#7f1d1d'/>
      <circle cx='198' cy='36' r='18' fill='#fb7185'/><text x='198' y='43' text-anchor='middle' font-size='20' font-weight='900' fill='#fff'>!</text>
    </svg>
    <div class="code">${errCode}</div>
    <h2>تعذّر الوصول إلى هذا الموقع</h2>
    <p>${isDns ? 'لم يتم العثور على عنوان الخادم لهذا الرابط داخل Astravex. تحقق من صحة اسم الموقع أو اتصالك بالإنترنت.' : msg.replace(/</g, '&lt;')}</p>
    <div class="acts">
      <button class="primary" onclick="location.reload()">إعادة المحاولة</button>
      <button class="ghost" onclick="history.back()">الرجوع للخلف</button>
    </div>
  </div>
</body></html>`);
    }
  };
  app.get('/api/web-render', handleWebRenderProxy);
  app.post('/api/web-render', webFormUrlEncoded, handleWebRenderProxy);
  app.get('/api/web-prefetch', (req: Request, res: Response) => {
    (req.query as Record<string, string>).prefetch = '1';
    return handleWebRenderProxy(req, res);
  });
  app.get('/api/proxy', handleWebRenderProxy);
  app.post('/api/proxy', webFormUrlEncoded, handleWebRenderProxy);

  const handleScrapeRequest = async (req: Request, res: Response) => {
    const rawUrl = String(req.body?.url || req.query?.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    const extractParagraphsFromHtml = (htmlInput: string): { description: string; paragraphs: string[] } => {
      const descMatch =
        htmlInput.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        htmlInput.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
        htmlInput.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:name=["']description["']|property=["']og:description["'])/i);
      const description = decodeHtmlEntitiesMinimal(descMatch?.[1] || '').trim();
      const withoutChrome = htmlInput
        .replace(/<(script|style|noscript|svg|nav|footer|aside|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
      const blockMatches = withoutChrome.match(/<(?:p|li|blockquote|h[1-4])[^>]*>[\s\S]*?<\/(?:p|li|blockquote|h[1-4])>/gi) || [];
      const seen = new Set<string>();
      const paragraphs: string[] = [];
      for (const blk of blockMatches) {
        const text = decodeHtmlEntitiesMinimal(blk.replace(/<[^>]+>/g, ' '))
          .replace(/\s+/g, ' ')
          .trim();
        if (text.length >= 24 && !seen.has(text)) {
          seen.add(text);
          paragraphs.push(text);
          if (paragraphs.length >= 80) break;
        }
      }
      return { description, paragraphs };
    };
    try {
      const valid = await validateSafeExternalUrl(rawUrl);
      const out = await scrapeWithFirecrawlAndBrowserless(valid.toString());
      if (out.ok) {
        const extracted = out.html ? extractParagraphsFromHtml(out.html) : { description: '', paragraphs: [] };
        const fallbackParagraphs =
          extracted.paragraphs.length > 0
            ? extracted.paragraphs
            : String(out.markdown || '')
                .split(/\n{2,}/)
                .map((p) => p.replace(/^#+\s*/, '').trim())
                .filter((p) => p.length >= 24)
                .slice(0, 80);
        return res.json({
          ...out,
          description: extracted.description,
          paragraphs: fallbackParagraphs,
        });
      }
      // Direct lightweight HTML reader extraction fallback
      const directRes = await fetch(valid.toString(), {
        headers: {
          ...getDesktopClientHintsHeaders(true, false),
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          DNT: '1',
          'Sec-GPC': '1',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(5000),
      });
      if (!directRes.ok) {
        return res.status(502).json({ ok: false, error: out.error || `HTTP ${directRes.status}` });
      }
      const rawHtmlBuf = Buffer.from(await directRes.arrayBuffer());
      const rawCt = directRes.headers.get('content-type') || '';
      const rawHtml = detectAndDecodeBuffer(rawHtmlBuf, rawCt).text.slice(0, 650_000);
      const titleMatch = rawHtml.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      const title = decodeHtmlEntitiesMinimal((titleMatch?.[1] || valid.hostname).trim());
      const extracted = extractParagraphsFromHtml(rawHtml);
      const cleanedBody = rawHtml
        .replace(/<(script|style|noscript|svg|nav|footer|aside|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6]|article|section|blockquote)>/gi, '\n\n');
      const plainText = decodeHtmlEntitiesMinimal(cleanedBody.replace(/<[^>]+>/g, ' '))
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      const paragraphs =
        extracted.paragraphs.length > 0
          ? extracted.paragraphs
          : plainText
              .split(/\n{2,}/)
              .map((p) => p.trim())
              .filter((p) => p.length >= 24)
              .slice(0, 80);
      const markdown = `# ${title}\n\n${plainText.slice(0, 24000)}`;
      return res.json({
        ok: true,
        provider: 'astravex-direct-reader',
        title,
        description: extracted.description,
        paragraphs,
        html: rawHtml,
        markdown,
      });
    } catch (err: any) {
      const msg = String(err?.message || 'Scrape blocked');
      return res.status(/محظور|رابط/.test(msg) ? 400 : 500).json({ ok: false, error: msg });
    }
  };
  app.get('/api/scrape', handleScrapeRequest);
  app.post('/api/scrape', handleScrapeRequest);

  async function readRawRequestBodyIfUnparsed(req: Request, method: string): Promise<Buffer | string | undefined> {
    if (method === 'GET' || method === 'HEAD') return undefined;
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return req.body;
    if (req.body && typeof req.body === 'object' && (Object.keys(req.body).length > 0 || (req.readableEnded && /json/i.test(String(req.headers['content-type'] || ''))))) {
      return JSON.stringify(req.body);
    }
    if (req.readableEnded) return undefined;
    return await new Promise<Buffer | undefined>((resolve) => {
      const chunks: Buffer[] = [];
      let total = 0;
      const MAX_BODY = 16 * 1024 * 1024;
      let settled = false;
      const done = (val: Buffer | undefined) => {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      req.on('data', (chunk: Buffer | string) => {
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += b.length;
        if (total <= MAX_BODY) chunks.push(b);
      });
      req.on('end', () => done(chunks.length > 0 ? Buffer.concat(chunks) : undefined));
      req.on('error', () => done(undefined));
    });
  }

  // 2b. General SPA / Asset / CSS / Worker / WASM / Media Range Proxy (/api/px/:proto/:host/* & /api/web-proxy)
  async function handleAssetProxyRequest(
    req: Request,
    res: Response,
    rawUrl: string,
    opts: { forceDownload?: boolean; vpnEnabled?: boolean; vpnRegion?: string; vpnTier?: string } = {}
  ) {
    const method = req.method.toUpperCase();
    if (method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', String(req.headers['access-control-request-headers'] || '*'));
      res.setHeader('Access-Control-Max-Age', '86400');
      return res.status(204).end();
    }
    const forceDownload = Boolean(opts.forceDownload);
    const vpnEnabled = opts.vpnEnabled !== false;
    const vpnRegion = normalizeVpnRegion(opts.vpnRegion);
    const vpnTier = normalizeVpnTier(opts.vpnTier);
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    try {
      const targetUrl = await validateSafeExternalUrl(rawUrl);
      const shieldOff =
        req.query.shield === '0' || /(?:[?&])shield=0\b/i.test(String(req.headers.referer || ''));
      if (!forceDownload && !shieldOff && isAdBlockTarget(targetUrl)) {
        const lowAdPath = targetUrl.pathname.toLowerCase();
        res.setHeader('X-Astravex-Shield', 'blocked-ad');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        if (/\.(?:js|mjs)$/i.test(lowAdPath)) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          return res.status(200).send('/* blocked by Astravex AdShield */void 0;');
        }
        if (/\.css$/i.test(lowAdPath)) {
          res.setHeader('Content-Type', 'text/css; charset=utf-8');
          return res.status(200).send('/* blocked by Astravex AdShield */');
        }
        if (/\.(?:png|jpe?g|gif|webp|avif|ico|svg)$/i.test(lowAdPath)) {
          const gif1x1 = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
          res.setHeader('Content-Type', 'image/gif');
          return res.status(200).send(gif1x1);
        }
        if (/\.json$/i.test(lowAdPath)) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return res.status(200).send('{}');
        }
        return res.status(204).end();
      }
      const cacheKey = targetUrl.toString();
      const fetchDest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
      const isWorkerRequest = fetchDest === 'worker' || fetchDest === 'sharedworker';

      const buildWorkerWrappedJs = (jsBuf: Buffer) => {
        const proto = targetUrl.protocol.replace(/:$/, '').toLowerCase();
        const originPxPrefix = `/api/px/${proto}/${targetUrl.host}`;
        const shim = `;(function(s,p,o,pr){try{function rw(u){if(typeof u!=='string')return u;if(!u||u.indexOf('blob:')===0||u.indexOf('data:')===0||u.indexOf('/api/px/')===0||u.indexOf('/api/web-proxy')===0||u.indexOf(o+'/api/')===0)return u;try{var org=p.replace(/^\\/api\\/px\\/(https?)\\/([^/]+)$/,'$1://$2');var pu=new URL(u,org);if(/^https?:$/i.test(pu.protocol)&&pu.origin!==o){var pt=pu.pathname||'/';if(pu.href.length>1400||pt.indexOf('//')!==-1||pt.indexOf('..')!==-1||/%2f|%5c/i.test(pt)||/[^A-Za-z0-9\\-._~:\\/!$&'()*+,;=@%]/.test(pt)||(pu.search&&(/[\\s<>"{}|\\\\^\\x60\\[\\]]/.test(pu.search)||/[^\\x21-\\x7e]/.test(pu.search)))){return '/api/web-proxy?url='+encodeURIComponent(pu.href);}return '/api/px/'+pu.protocol.replace(/:$/,'').toLowerCase()+'/'+pu.host+pt+pu.search+pu.hash;}}catch(e){}return u;}var f=s.fetch;if(f)s.fetch=function(u,i){if(typeof u==='string')u=rw(u);else if(typeof URL!=='undefined'&&u instanceof URL)u=rw(u.href);return f.call(s,u,i);};var x=s.XMLHttpRequest&&s.XMLHttpRequest.prototype&&s.XMLHttpRequest.prototype.open;if(x)s.XMLHttpRequest.prototype.open=function(m,u){var a=[].slice.call(arguments);if(typeof a[1]==='string')a[1]=rw(a[1]);return x.apply(this,a);};var imp=s.importScripts;if(imp)s.importScripts=function(){var a=[].slice.call(arguments).map(rw);return imp.apply(s,a);};}catch(e){}})(self,${JSON.stringify(originPxPrefix)},self.location.origin,${JSON.stringify(proto)});\n`;
        return Buffer.concat([Buffer.from(shim, 'utf8'), jsBuf]);
      };

      if (method === 'GET' && !forceDownload && !req.headers.range) {
        const cached = proxyAssetCache.get(cacheKey);
        if (cached && Date.now() - cached.ts < PROXY_ASSET_CACHE_TTL_MS) {
          const etag = `"vx-${cached.ts.toString(36)}-${cached.body.length.toString(36)}"`;
          res.removeHeader('X-Frame-Options');
          res.removeHeader('Content-Security-Policy');
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
          if (cached.contentType) res.setHeader('Content-Type', cached.contentType);
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag');
          const isStaticDiskCacheable = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|eot|wasm|glb|ktx2)(?:\?|$)/i.test(targetUrl.pathname) || /^(?:image\/|font\/|text\/css|application\/(?:javascript|wasm|vnd\.ms-fontobject))/i.test(cached.contentType || '');
          res.setHeader('Cache-Control', isStaticDiskCacheable ? 'public, max-age=604800, stale-while-revalidate=86400' : 'public, max-age=1800');
          res.setHeader('X-Astravex-Rocket', isStaticDiskCacheable ? 'disk-cache=7d; mem=hit; http3-ready=1' : 'mem=hit; http3-ready=1');
          res.setHeader('ETag', etag);
          if (vpnEnabled) res.setHeader('X-Vortex-VPN', `active; tier=${vpnTier}; region=${vpnRegion}`);
          const cachedIsJs = /(?:javascript|ecmascript)/i.test(cached.contentType || '');
          if (!isWorkerRequest && req.headers['if-none-match'] === etag) {
            return res.status(304).end();
          }
          const outBody = isWorkerRequest && cachedIsJs ? buildWorkerWrappedJs(cached.body) : cached.body;
          res.removeHeader('Content-Length');
          return res.status(cached.status).send(outBody);
        }
      }

      const incomingAssetUa = sanitizeWebCoreUa(req.headers['user-agent']);
      const isGoogleFontsAsset = /(?:^|\.)fonts\.(?:googleapis|gstatic)\.com$/i.test(targetUrl.hostname);
      const isRealBrowserUa = /Mozilla\/5\.0/i.test(incomingAssetUa || '');
      const refEngineParam = String(req.headers.referer || '').match(/[?&](?:engine|engineMode)=([a-z0-9_]+)/i)?.[1]?.toLowerCase() || '';
      const assetEngineFamily: 'gecko' | 'webcore' | 'chromium' =
        refEngineParam === 'chromium'
          ? 'chromium'
          : !isGoogleFontsAsset && /Firefox\/\d+/i.test(incomingAssetUa || '')
          ? 'gecko'
          : !isGoogleFontsAsset && /Chrome\/\d+/i.test(incomingAssetUa || '')
          ? 'chromium'
          : 'webcore';
      const effectiveAssetUa = isGoogleFontsAsset || !isRealBrowserUa ? undefined : incomingAssetUa;
      const isLikelyImageReq =
        fetchDest === 'image' ||
        /\.(?:png|jpe?g|webp|avif|gif|svg|ico|bmp)(?:\?|$)/i.test(targetUrl.pathname) ||
        /^image\//i.test(String(req.headers.accept || ''));
      const incomingAccept = String(req.headers.accept || '').trim();
      const effectiveAccept =
        isLikelyImageReq && (!incomingAccept || incomingAccept === '*/*')
          ? 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
          : incomingAccept || '*/*';
      const headers: Record<string, string> = {
        ...getDesktopClientHintsHeaders(true, false, undefined, undefined, effectiveAssetUa, assetEngineFamily),
        Accept: effectiveAccept,
      };
      const SKIP_REQ_HEADERS = new Set([
        'host', 'connection', 'content-length', 'cookie', 'origin', 'referer',
        'accept', 'accept-encoding', 'content-type', 'range', 'user-agent',
        'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip',
        'upgrade-insecure-requests',
      ]);
      for (const [hk, hv] of Object.entries(req.headers)) {
        const lower = hk.toLowerCase();
        if (SKIP_REQ_HEADERS.has(lower) || lower.startsWith('sec-fetch-') || lower.startsWith('sec-ch-ua')) continue;
        if (typeof hv === 'string' && hv) headers[hk] = hv;
        else if (Array.isArray(hv) && hv.length > 0) headers[hk] = hv.join(', ');
      }
      let pageRefOrigin = '';
      const cookieStr = String(req.headers.cookie || '');
      const axRefMatch = cookieStr.match(/(?:^|;\s*)ax_px_ref=([^;]+)/);
      if (axRefMatch) {
        try {
          const dec = decodeURIComponent(axRefMatch[1]);
          if (/^https?:\/\//i.test(dec)) pageRefOrigin = new URL(dec).origin;
        } catch {}
      }
      const isCorsOrMutation = !['GET', 'HEAD'].includes(method) || String(req.headers['sec-fetch-mode'] || '').toLowerCase() === 'cors';
      const effectiveOrigin = (isCorsOrMutation && pageRefOrigin) ? pageRefOrigin : targetUrl.origin;
      if (!vpnEnabled || vpnTier !== 'pro') {
        headers['Referer'] = `${effectiveOrigin}/`;
      }
      if (!['GET', 'HEAD'].includes(method)) {
        headers['Origin'] = effectiveOrigin;
      }
      if (vpnEnabled) {
        headers['DNT'] = '1';
        headers['Sec-GPC'] = '1';
      }
      const cookieHdr = getCookieHeaderForUrl(targetUrl);
      if (cookieHdr) headers['Cookie'] = cookieHdr;
      if (req.headers.range) {
        headers['Range'] = String(req.headers.range);
      }
      if (req.headers['content-type'] && !['GET', 'HEAD'].includes(method)) {
        headers['Content-Type'] = String(req.headers['content-type']);
      }
      const bodyPayload = await readRawRequestBodyIfUnparsed(req, method);
      const clientAbortCtrl = new AbortController();
      const onClientCloseAsset = () => {
        if (!res.writableEnded) clientAbortCtrl.abort();
      };
      res.on('close', onClientCloseAsset);
      let upstream: globalThis.Response;
      try {
        upstream = await safeExternalFetch(targetUrl.toString(), {
          method,
          headers,
          body: bodyPayload as any,
          signal: clientAbortCtrl.signal,
        });
      } catch (e) {
        res.off('close', onClientCloseAsset);
        throw e;
      }
      // Automatic hotlink/Referer rescue for 401/403 GET assets/API endpoints — try parent page origin and target origin, then strip Referer
      if (
        method === 'GET' &&
        !forceDownload &&
        (upstream.status === 403 || upstream.status === 401)
      ) {
        const candidateReferers: Array<string | null> = [];
        if (pageRefOrigin && pageRefOrigin !== targetUrl.origin) {
          candidateReferers.push(`${pageRefOrigin}/`);
        }
        if (headers['Referer'] !== `${targetUrl.origin}/`) {
          candidateReferers.push(`${targetUrl.origin}/`);
        }
        if (headers['Referer']) {
          candidateReferers.push(null);
        }
        for (const candRef of candidateReferers) {
          const retryHeaders = { ...headers };
          if (candRef) retryHeaders['Referer'] = candRef;
          else delete retryHeaders['Referer'];
          const retryResp = await safeExternalFetch(targetUrl.toString(), {
            method: 'GET',
            headers: retryHeaders,
            signal: clientAbortCtrl.signal,
          }).catch(() => null);
          if (retryResp && retryResp.ok) {
            try { await upstream.body?.cancel(); } catch {}
            upstream = retryResp;
            break;
          } else if (retryResp) {
            try { await retryResp.body?.cancel(); } catch {}
          }
        }
      }
      const resolvedUpstreamUrl = upstream.url || targetUrl.toString();
      if (upstream.url) {
        const resolvedParsed = await validateSafeExternalUrl(upstream.url);
        storeCookiesFromResponse(resolvedParsed, upstream);
      }
      storeCookiesFromResponse(targetUrl, upstream);
      res.removeHeader('X-Frame-Options');
      res.removeHeader('Content-Security-Policy');
      res.removeHeader('Content-Security-Policy-Report-Only');
      res.removeHeader('Cross-Origin-Resource-Policy');
      res.removeHeader('Cross-Origin-Embedder-Policy');
      res.removeHeader('Cross-Origin-Opener-Policy');
      let ct = upstream.headers.get('content-type') || '';
      const lowPath = targetUrl.pathname.toLowerCase();
      if (/\.wasm$/i.test(lowPath)) ct = 'application/wasm';
      else if (/\.glb$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'model/gltf-binary';
      else if (/\.gltf$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'model/gltf+json';
      else if (/\.ktx2$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'image/ktx2';
      else if (/\.(?:js|mjs)$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'application/javascript; charset=utf-8';
      else if (/\.css$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'text/css; charset=utf-8';
      else if (/\.json$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'application/json; charset=utf-8';
      else if (/\.woff2$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'font/woff2';
      else if (/\.woff$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'font/woff';
      else if (/\.ttf$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'font/ttf';
      else if (/\.otf$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'font/otf';
      else if (/\.ttc$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'font/collection';
      else if (/\.eot$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'application/vnd.ms-fontobject';
      else if (/\.mp4$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'video/mp4';
      else if (/\.webm$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'video/webm';
      else if (/\.m3u8$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'application/vnd.apple.mpegurl';
      else if (/\.mp3$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'audio/mpeg';
      else if (/\.ogg$/i.test(lowPath) && (!ct || /octet-stream/i.test(ct))) ct = 'audio/ogg';
      else if (/\.png$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/png';
      else if (/\.jpe?g$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/jpeg';
      else if (/\.webp$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/webp';
      else if (/\.gif$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/gif';
      else if (/\.avif$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/avif';
      else if (/\.svg$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/svg+xml; charset=utf-8';
      else if (/\.ico$/i.test(lowPath) && (!ct || /octet-stream|text\/plain/i.test(ct))) ct = 'image/x-icon';
      if (ct) res.setHeader('Content-Type', ct);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      const upCacheControl = (upstream.headers.get('cache-control') || '').toLowerCase();
      const isNoStore = /no-store|private/.test(upCacheControl);
      const isStaticAsset = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|eot|wasm|glb|ktx2)(?:\?|$)/i.test(lowPath) || /^(?:image\/|font\/|text\/css|application\/(?:javascript|wasm|vnd\.ms-fontobject))/i.test(ct);
      res.setHeader('Cache-Control', forceDownload || isNoStore ? 'no-store' : isStaticAsset ? 'public, max-age=604800, stale-while-revalidate=86400' : 'no-cache');
      if (!forceDownload && isStaticAsset) {
        res.setHeader('X-Astravex-Rocket', 'disk-cache=7d; http3-ready=1');
      }
      if (vpnEnabled) res.setHeader('X-Vortex-VPN', `active; tier=${vpnTier}; region=${vpnRegion}`);

      const cr = upstream.headers.get('content-range');
      const ar = upstream.headers.get('accept-ranges');
      const cl = upstream.headers.get('content-length');
      const ce = upstream.headers.get('content-encoding');
      const willRewriteCss = !forceDownload && (ct.toLowerCase().includes('text/css') || /\.css(?:\?|$)/i.test(lowPath));
      const isJsContentType = /(?:javascript|ecmascript)/i.test(ct);
      const isMediaResp = /^(?:video|audio)\//i.test(ct);
      if (cr) res.setHeader('Content-Range', cr);
      if (ar) res.setHeader('Accept-Ranges', ar);
      else if (isMediaResp) res.setHeader('Accept-Ranges', 'bytes');
      if (cl && !ce && !isWorkerRequest && !willRewriteCss) res.setHeader('Content-Length', cl);

      if (forceDownload) {
        const upDisp = upstream.headers.get('content-disposition') || '';
        const explicitFName = typeof req.query.filename === 'string' && req.query.filename.trim()
          ? sanitizeFilename(req.query.filename.trim(), 'download.bin')
          : extractFilenameFromHeadersOrUrl(upDisp, targetUrl, 'download.bin');
        const asciiFallback = explicitFName.replace(/[^\x20-\x7e]/g, '_') || 'download.bin';
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(explicitFName)}`
        );
      }

      const acceptProxyEnc = String(req.headers['accept-encoding'] || '');
      const sendCompressedIfEligible = async (bodyBuf: Buffer, ctHint: string, statusCode: number) => {
        const compressible = /^(?:text\/|application\/(?:javascript|ecmascript|json|wasm))/i.test(ctHint);
        if (compressible && bodyBuf.length > 2048 && /\bbr\b/i.test(acceptProxyEnc)) {
          const brBuf = await new Promise<Buffer | null>((resolve) => {
            zlib.brotliCompress(bodyBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }, (err, out) =>
              resolve(err ? null : out)
            );
          });
          if (brBuf) {
            res.setHeader('Content-Encoding', 'br');
            res.setHeader('Vary', 'Accept-Encoding');
            res.removeHeader('Content-Length');
            return res.status(statusCode).send(brBuf);
          }
        }
        if (compressible && bodyBuf.length > 2048 && /\bgzip\b/i.test(acceptProxyEnc)) {
          const gzBuf = await new Promise<Buffer | null>((resolve) => {
            zlib.gzip(bodyBuf, { level: 4 }, (err, out) => resolve(err ? null : out));
          });
          if (gzBuf) {
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Vary', 'Accept-Encoding');
            res.removeHeader('Content-Length');
            return res.status(statusCode).send(gzBuf);
          }
        }
        res.removeHeader('Content-Length');
        return res.status(statusCode).send(bodyBuf);
      };

      if (willRewriteCss) {
        const cssBuf = maybeDecompressResponseBuffer(Buffer.from(await upstream.arrayBuffer()), ce);
        const cssText = detectAndDecodeBuffer(cssBuf, ct).text;
        const patchedCss = rewriteCssUrlsForProxy(cssText, resolvedUpstreamUrl);
        const patchedBuf = Buffer.from(patchedCss, 'utf8');
        if (method === 'GET' && upstream.status === 200 && !isNoStore) {
          setProxyAssetCache(cacheKey, {
            body: patchedBuf,
            contentType: 'text/css; charset=utf-8',
            status: upstream.status,
          });
        }
        return sendCompressedIfEligible(patchedBuf, 'text/css; charset=utf-8', upstream.status);
      }

      const isCacheableStatic =
        method === 'GET' &&
        !forceDownload &&
        !req.headers.range &&
        !isNoStore &&
        upstream.status === 200 &&
        (/^(?:image\/|font\/|application\/(?:font|wasm|vnd\.ms-fontobject))/i.test(ct) || isJsContentType);

      const needsMagicSniff =
        method === 'GET' &&
        !forceDownload &&
        !req.headers.range &&
        upstream.status === 200 &&
        (!ct || /octet-stream|text\/plain/i.test(ct));

      if (isCacheableStatic || needsMagicSniff || (isWorkerRequest && isJsContentType) || (ce && /\bzstd\b/i.test(ce))) {
        const len = Number(upstream.headers.get('content-length') || 0);
        const maxCap = isWorkerRequest ? 12_000_000 : 4_500_000;
        if (!len || len <= maxCap) {
          const buf = maybeDecompressResponseBuffer(Buffer.from(await upstream.arrayBuffer()), ce);
          if (needsMagicSniff && buf.length >= 4) {
            if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
              ct = 'image/png';
            } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
              ct = 'image/jpeg';
            } else if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
              ct = 'image/gif';
            } else if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
              ct = 'image/webp';
            } else if (/^\s*(?:<\?xml[\s\S]{0,160})?<svg\b/i.test(buf.subarray(0, 512).toString('utf8'))) {
              ct = 'image/svg+xml; charset=utf-8';
            }
            if (ct) res.setHeader('Content-Type', ct);
          }
          const cacheableAfterSniff =
            isCacheableStatic ||
            (method === 'GET' && !forceDownload && !isNoStore && upstream.status === 200 && /^(?:image\/|font\/)/i.test(ct));
          if (cacheableAfterSniff && buf.length <= 4_500_000) {
            setProxyAssetCache(cacheKey, { body: buf, contentType: ct, status: upstream.status });
          }
          const outBody = isWorkerRequest && isJsContentType ? buildWorkerWrappedJs(buf) : buf;
          return sendCompressedIfEligible(outBody, ct, upstream.status);
        }
      }

      res.status(upstream.status);
      if (!upstream.body) {
        res.off('close', onClientCloseAsset);
        return res.end();
      }
      const nodeStream = Readable.fromWeb(upstream.body as any);
      res.on('close', () => {
        if (!res.writableEnded) {
          try { nodeStream.destroy(); } catch {}
        }
      });
      nodeStream.on('error', () => {
        try {
          res.end();
        } catch {}
      });
      return nodeStream.pipe(res);
    } catch (err: any) {
      const msg = String(err?.message || 'Proxy error');
      const status = /محظور|رابط/.test(msg) ? 400 : 502;
      return res.status(status).json({ error: msg });
    }
  }

  app.all('/api/web-proxy', async (req: Request, res: Response) => {
    const rawUrl = decodeHtmlEntitiesMinimal(String(req.query.url || '').trim());
    return handleAssetProxyRequest(req, res, rawUrl, {
      forceDownload: req.query.download === '1',
      vpnEnabled: req.query.vpn !== '0',
      vpnRegion: String(req.query.vpnRegion || ''),
      vpnTier: String(req.query.vpnTier || ''),
    });
  });

  app.all(/^\/api\/px\/(https?)\/([^/]+)(\/.*)?$/, async (req: Request, res: Response) => {
    const proto = String(req.params[0] || 'https').toLowerCase();
    const host = String(req.params[1] || '').trim();
    const pathPart = req.params[2] ? String(req.params[2]) : '/';
    const qIdx = req.originalUrl.indexOf('?');
    const queryPart = qIdx !== -1 ? req.originalUrl.slice(qIdx) : '';
    const reconstructed = `${proto}://${host}${pathPart}${queryPart}`;
    return handleAssetProxyRequest(req, res, reconstructed, {
      forceDownload: false,
      vpnEnabled: true,
    });
  });

  app.post('/api/px-cookie', async (req: Request, res: Response) => {
    try {
      const reqHost = String(req.get('host') || '').toLowerCase();
      const originHdr = String(req.headers.origin || '');
      if (originHdr) {
        try {
          if (new URL(originHdr).host.toLowerCase() !== reqHost) {
            return res.status(403).json({ error: 'Cross-origin cookie sync blocked' });
          }
        } catch {
          return res.status(403).json({ error: 'Invalid Origin' });
        }
      }
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const rawCookie = typeof req.body?.cookie === 'string' ? req.body.cookie.trim() : '';
      if (!rawUrl || !rawCookie || rawCookie.length > 3500 || /[\r\n\x00]/.test(rawCookie)) {
        return res.status(400).json({ error: 'Invalid cookie sync payload' });
      }
      const validUrl = await validateSafeExternalUrl(rawUrl);
      applySetCookieStringForHost(validUrl.hostname.toLowerCase(), rawCookie, true);
      return res.status(204).end();
    } catch {
      return res.status(400).json({ error: 'Invalid target URL' });
    }
  });



  // 2b. Check whether a website supports Desktop App / PWA installation
  const KNOWN_DESKTOP_PWA_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'web.whatsapp.com',
    'discord.com',
    'open.spotify.com',
    'web.telegram.org',
    'figma.com',
    'www.figma.com',
    'notion.so',
    'www.notion.so',
    'canva.com',
    'www.canva.com',
    'docs.google.com',
    'drive.google.com',
    'mail.google.com',
    'x.com',
    'twitter.com',
    'reddit.com',
    'www.reddit.com',
    'github.com',
    'twitch.tv',
    'www.twitch.tv',
    'photopea.com',
    'www.photopea.com',
    'vscode.dev',
    'instagram.com',
    'www.instagram.com',
  ]);

  app.get('/api/site-install-check', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.json({ url: '', installSupported: false, mode: 'none', appName: '' });
    }
    let valid: URL;
    try {
      valid = await validateSafeExternalUrl(rawUrl);
    } catch {
      return res.status(400).json({ url: rawUrl, installSupported: false, mode: 'none', appName: '' });
    }
    try {
      const host = valid.hostname.toLowerCase();
      const baseHost = host.replace(/^www\./, '');
      const r = await fetch(valid.toString(), {
        headers: { 'User-Agent': DESKTOP_UA, Accept: 'text/html' },
        redirect: 'follow',
        signal: AbortSignal.timeout(5500),
      });
      if (r.url) {
        await validateSafeExternalUrl(r.url);
      }
      const html = (await r.text()).slice(0, 120000);
      const titleMatch = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
      const pageTitle = titleMatch ? titleMatch[1].trim() : baseHost;

      const manifestMatch =
        html.match(/<link[^>]+rel\s*=\s*["']manifest["'][^>]+href\s*=\s*["']([^"']+)["']/i) ||
        html.match(/<link[^>]+href\s*=\s*["']([^"']+)["'][^>]+rel\s*=\s*["']manifest["']/i);

      if (manifestMatch?.[1]) {
        try {
          const manifestUrl = new URL(manifestMatch[1], valid.toString()).toString();
          const safeManifest = await validateSafeExternalUrl(manifestUrl);
          const mRes = await fetch(safeManifest.toString(), {
            headers: { 'User-Agent': DESKTOP_UA },
            signal: AbortSignal.timeout(4000),
          });
          if (mRes.ok) {
            const mJson: any = await mRes.json().catch(() => null);
            if (mJson && typeof mJson === 'object') {
              const disp = String(mJson.display || 'browser').toLowerCase();
              const hasStandaloneDisplay = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].includes(disp);
              const hasIcons = Array.isArray(mJson.icons) && mJson.icons.length > 0;
              const installable = hasStandaloneDisplay || (Boolean(mJson.start_url) && hasIcons);
              if (installable) {
                const iconSrc = hasIcons && mJson.icons[0]?.src
                  ? new URL(String(mJson.icons[0].src), safeManifest.toString()).toString()
                  : undefined;
                return res.json({
                  url: valid.toString(),
                  installSupported: true,
                  mode: 'pwa-manifest',
                  appName: String(mJson.short_name || mJson.name || pageTitle).slice(0, 60),
                  iconUrl: iconSrc,
                  display: disp,
                  reason: 'الموقع يدعم التثبيت كتطبيق ديسكتوب مستقل (Web App Manifest)',
                });
              }
            }
          }
        } catch {}
      }

      const appleCapable = /<meta[^>]+name\s*=\s*["'](?:apple-mobile-web-app-capable|mobile-web-app-capable)["'][^>]+content\s*=\s*["']yes["']/i.test(html);
      if (appleCapable || KNOWN_DESKTOP_PWA_HOSTS.has(host) || KNOWN_DESKTOP_PWA_HOSTS.has(baseHost)) {
        return res.json({
          url: valid.toString(),
          installSupported: true,
          mode: 'desktop-shortcut',
          appName: pageTitle || baseHost,
          reason: 'الموقع متوافق مع التثبيت كتطبيق ديسكتوب مستقل',
        });
      }

      return res.json({
        url: valid.toString(),
        installSupported: false,
        mode: 'none',
        appName: pageTitle || baseHost,
        reason: 'هذا الموقع لا يوفر حزمة تثبيت تطبيق ديسكتوب',
      });
    } catch {
      return res.json({ url: rawUrl, installSupported: false, mode: 'none', appName: '' });
    }
  });

  // 3. Google Live Autocomplete Suggestions (Serper API primary + Google Suggest + DuckDuckGo fallback)
  app.get('/api/google-suggest', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ suggestions: [] });
    const hasArabic = /[\u0600-\u06FF]/.test(q);
    const serperKey = process.env.SERPER_API_KEY;
    if (serperKey) {
      try {
        const sResp = await fetch('https://google.serper.dev/autocomplete', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q, gl: hasArabic ? 'sa' : 'us', hl: hasArabic ? 'ar' : 'en' }),
          signal: AbortSignal.timeout(3500),
        });
        if (sResp.ok) {
          const sJson: any = await sResp.json();
          const list = Array.isArray(sJson?.suggestions)
            ? sJson.suggestions
                .map((it: any) => (typeof it === 'string' ? it : it?.value))
                .filter((val: any) => typeof val === 'string' && val.trim().length > 0)
            : [];
          if (list.length > 0) {
            return res.json({ suggestions: list.slice(0, 8) });
          }
        }
      } catch {}
    }
    try {
      const r = await fetch(
        `https://suggestqueries.google.com/complete/search?client=firefox&hl=${hasArabic ? 'ar' : 'en'}&q=${encodeURIComponent(q)}`,
        { headers: { 'User-Agent': DESKTOP_UA }, signal: AbortSignal.timeout(3500) }
      );
      if (r.ok) {
        const data: any = await r.json();
        const items = Array.isArray(data?.[1]) ? data[1].slice(0, 8) : [];
        if (items.length > 0) return res.json({ suggestions: items });
      }
    } catch {}
    try {
      const ddg = await fetch(
        `https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`,
        { headers: { 'User-Agent': DESKTOP_UA }, signal: AbortSignal.timeout(3500) }
      );
      if (ddg.ok) {
        const data: any = await ddg.json();
        const items = Array.isArray(data?.[1]) ? data[1].slice(0, 8) : [];
        if (items.length > 0) return res.json({ suggestions: items });
      }
    } catch {}
    res.json({ suggestions: [] });
  });

  // 4. Live Weather (Open-Meteo)
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat ?? 35.9312);
    const lon = Number(req.query.lon ?? 0.0892);
    const city = String(req.query.city || 'Mostaganem');
    try {
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,precipitation,wind_speed_10m,weather_code&timezone=auto`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (r.ok) {
        const json: any = await r.json();
        const cur = json.current || {};
        const code = Number(cur.weather_code ?? 0);
        const conditionLabel =
          code === 0 ? 'صافي ومشمس' : code <= 3 ? 'غائم جزئياً' : code >= 61 ? 'ماطر' : 'معتدل';
        return res.json({
          city,
          temperature: cur.temperature_2m ?? 20,
          apparentTemperature: cur.apparent_temperature ?? cur.temperature_2m ?? 20,
          precipitation: cur.precipitation ?? 0,
          windSpeed: cur.wind_speed_10m ?? 3.2,
          conditionLabel,
          updatedAt: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
        });
      }
    } catch {}
    res.json({
      city,
      temperature: 21,
      apparentTemperature: 20,
      precipitation: 0,
      windSpeed: 3.4,
      conditionLabel: 'صافي ومعتدل',
      updatedAt: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    });
  });

  // 5. Live News Feed (Serper Google News primary + Bing RSS fallback)
  app.get('/api/bing-news', async (req, res) => {
    const cat = String(req.query.category || 'top');
    const qMap: Record<string, string> = {
      top: 'top news world technology',
      tech: 'technology artificial intelligence software',
      gaming: 'pc gaming esports games',
      business: 'global economy markets finance',
      sports: 'football sports champions',
    };
    const q = qMap[cat] || qMap.top;

    const serperKey = process.env.SERPER_API_KEY;
    if (serperKey) {
      try {
        const sResp = await fetch('https://google.serper.dev/news', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q, num: 12, gl: 'us', hl: 'en' }),
          signal: AbortSignal.timeout(4000),
        });
        if (sResp.ok) {
          const sJson: any = await sResp.json();
          const items = (sJson.news || [])
            .filter((n: any) => n?.title && n?.link)
            .slice(0, 12)
            .map((n: any) => {
              let host = 'news.google.com';
              try {
                host = new URL(n.link).hostname;
              } catch {}
              return {
                title: n.title,
                url: n.link,
                snippet: n.snippet || '',
                sourceName: n.source || host.replace(/^www\./, ''),
                favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`,
                image: n.imageUrl || undefined,
                publishedAt: n.date || 'Today',
              };
            });
          if (items.length > 0) {
            return res.json({ items });
          }
        }
      } catch {}
    }

    try {
      const r = await fetch(
        `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&mkt=en-US`,
        { headers: { 'User-Agent': DESKTOP_UA }, signal: AbortSignal.timeout(6500) }
      );
      if (r.ok) {
        const xml = await r.text();
        const items: any[] = [];
        const blocks = xml.split('<item>').slice(1, 13);
        for (const blk of blocks) {
          const getTag = (tag: string) => {
            const m = blk.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
            return (m?.[1] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
          };
          const title = getTag('title');
          let url = getTag('link');
          const mReal = url.match(/url=([^&]+)/i);
          if (mReal) {
            try {
              url = decodeURIComponent(mReal[1]);
            } catch {}
          }
          const snippet = getTag('description').replace(/<[^>]+>/g, '');
          const sourceName = getTag('News:Source') || 'News';
          const image = getTag('News:Image') || undefined;
          const pubRaw = getTag('pubDate');
          let host = 'bing.com';
          try {
            host = new URL(url).hostname;
          } catch {}
          if (title && url) {
            items.push({
              title,
              url,
              snippet,
              sourceName,
              favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`,
              image,
              publishedAt: pubRaw ? new Date(pubRaw).toLocaleDateString('ar-SA') : 'اليوم',
            });
          }
        }
        return res.json({ items });
      }
    } catch {}
    res.json({ items: [] });
  });

  // 6. All-YouTube Live Video API, Universal Video Inspector & Offline Cache Routes
  app.get('/api/videos/search', async (req, res) => {
    const q = String(req.query.q || '');
    const interests = String(req.query.interests || '');
    const result = await fetchYouTubeLiveVideos(q, interests);
    res.json(result);
  });

  app.get('/api/videos/inspect', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    try {
      const parsed = await validateSafeExternalUrl(rawUrl);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

      // 1. Direct Video / HLS stream URLs
      if (/\.(m3u8)(\?|#|$)/i.test(parsed.pathname)) {
        return res.json({
          hasVideo: true,
          kind: 'hls',
          provider: 'hls',
          title: decodeURIComponent(parsed.pathname.split('/').pop() || 'HLS Live Stream'),
          channel: host,
          streamUrl: parsed.toString(),
          proxyStreamUrl: `/api/videos/stream-proxy?url=${encodeURIComponent(parsed.toString())}`,
        });
      }
      if (/\.(mp4|webm|ogg|ogv|mov|m4v|mkv|mp3|wav|flac|aac|m4a)(\?|#|$)/i.test(parsed.pathname)) {
        return res.json({
          hasVideo: true,
          kind: 'direct',
          provider: 'direct',
          title: decodeURIComponent(parsed.pathname.split('/').pop() || 'Video'),
          channel: host,
          streamUrl: parsed.toString(),
          proxyStreamUrl: `/api/videos/stream-proxy?url=${encodeURIComponent(parsed.toString())}`,
        });
      }

      // 2. YouTube watch / shorts / live / embed / youtu.be
      let ytId: string | null = null;
      if (host === 'youtu.be') {
        ytId = parsed.pathname.split('/').filter(Boolean)[0] || null;
      } else if (/^(?:m\.|music\.)?(?:youtube|youtube-nocookie)\.com$/i.test(host)) {
        if (parsed.pathname === '/watch') ytId = parsed.searchParams.get('v');
        else if (/^\/(?:shorts|embed|live)\//i.test(parsed.pathname)) {
          ytId = parsed.pathname.split('/').filter(Boolean)[1] || null;
        }
      }
      if (ytId && /^[a-zA-Z0-9_-]{6,20}$/.test(ytId)) {
        let title = `YouTube Video (${ytId})`;
        let channel = 'YouTube';
        let thumbnail = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        try {
          const oe = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`,
            { signal: AbortSignal.timeout(3500) }
          );
          if (oe.ok) {
            const ojson: any = await oe.json();
            if (ojson?.title) title = String(ojson.title);
            if (ojson?.author_name) channel = String(ojson.author_name);
            if (ojson?.thumbnail_url) thumbnail = String(ojson.thumbnail_url);
          }
        } catch {}
        return res.json({
          hasVideo: true,
          kind: 'embed',
          provider: 'youtube',
          videoId: ytId,
          title,
          channel,
          thumbnail,
          watchUrl: `https://www.youtube.com/watch?v=${ytId}`,
          embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
          privacyEmbedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
        });
      }

      // 3. Vimeo
      if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        const m = parsed.pathname.match(/\/(\d{5,15})/);
        if (m?.[1]) {
          const vid = m[1];
          let title = `Vimeo Video #${vid}`;
          let channel = 'Vimeo';
          let thumbnail = '';
          try {
            const oe = await fetch(
              `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${vid}`)}`,
              { signal: AbortSignal.timeout(3500) }
            );
            if (oe.ok) {
              const oj: any = await oe.json();
              if (oj?.title) title = oj.title;
              if (oj?.author_name) channel = oj.author_name;
              if (oj?.thumbnail_url) thumbnail = oj.thumbnail_url;
            }
          } catch {}
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'vimeo',
            videoId: vid,
            title,
            channel,
            thumbnail,
            watchUrl: parsed.toString(),
            embedUrl: `https://player.vimeo.com/video/${vid}?autoplay=1`,
          });
        }
      }

      // 4. Dailymotion
      if (host === 'dailymotion.com' || host === 'dai.ly') {
        const m =
          host === 'dai.ly'
            ? parsed.pathname.match(/\/([a-zA-Z0-9]+)/)
            : parsed.pathname.match(/\/video\/([a-zA-Z0-9]+)/);
        if (m?.[1]) {
          const vid = m[1];
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'dailymotion',
            videoId: vid,
            title: `Dailymotion · ${vid}`,
            channel: 'Dailymotion',
            thumbnail: `https://www.dailymotion.com/thumbnail/video/${vid}`,
            watchUrl: parsed.toString(),
            embedUrl: `https://www.dailymotion.com/embed/video/${vid}?autoplay=1`,
          });
        }
      }

      // 5. Streamable
      if (host === 'streamable.com') {
        const seg = parsed.pathname.split('/').filter(Boolean)[0];
        if (seg && /^[a-zA-Z0-9]+$/.test(seg)) {
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'streamable',
            videoId: seg,
            title: `Streamable · ${seg}`,
            channel: 'Streamable',
            watchUrl: parsed.toString(),
            embedUrl: `https://streamable.com/e/${seg}?autoplay=1`,
          });
        }
      }

      // 5b. Twitch (live channels & VODs)
      if (host === 'twitch.tv' || host === 'player.twitch.tv') {
        const parentHost =
          String(req.hostname || 'localhost').replace(/[^a-zA-Z0-9.-]/g, '') || 'localhost';
        const vidMatch = parsed.pathname.match(/\/videos\/(\d+)/);
        if (vidMatch?.[1]) {
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'twitch',
            videoId: vidMatch[1],
            title: `Twitch VOD · ${vidMatch[1]}`,
            channel: 'Twitch',
            watchUrl: parsed.toString(),
            embedUrl: `https://player.twitch.tv/?video=${vidMatch[1]}&parent=${encodeURIComponent(parentHost)}&autoplay=true`,
          });
        }
        const chSeg = parsed.pathname.split('/').filter(Boolean)[0];
        if (
          chSeg &&
          /^[a-zA-Z0-9_]{2,40}$/.test(chSeg) &&
          !['directory', 'downloads', 'jobs', 'turbo', 'settings'].includes(chSeg.toLowerCase())
        ) {
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'twitch',
            videoId: chSeg,
            title: `Twitch Live · ${chSeg}`,
            channel: chSeg,
            watchUrl: parsed.toString(),
            embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(chSeg)}&parent=${encodeURIComponent(parentHost)}&autoplay=true`,
          });
        }
      }

      // 5c. Kick
      if (host === 'kick.com') {
        const chSeg = parsed.pathname.split('/').filter(Boolean)[0];
        if (
          chSeg &&
          /^[a-zA-Z0-9_-]{2,40}$/.test(chSeg) &&
          !['browse', 'categories', 'following'].includes(chSeg.toLowerCase())
        ) {
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'kick',
            videoId: chSeg,
            title: `Kick Live · ${chSeg}`,
            channel: chSeg,
            watchUrl: parsed.toString(),
            embedUrl: `https://player.kick.com/${encodeURIComponent(chSeg)}?autoplay=true`,
          });
        }
      }

      // 5d. Loom
      if (host === 'loom.com') {
        const m = parsed.pathname.match(/\/(?:share|embed)\/([a-f0-9-]{8,64})/i);
        if (m?.[1]) {
          return res.json({
            hasVideo: true,
            kind: 'embed',
            provider: 'loom',
            videoId: m[1],
            title: `Loom · ${m[1].slice(0, 8)}`,
            channel: 'Loom',
            watchUrl: parsed.toString(),
            embedUrl: `https://www.loom.com/embed/${m[1]}?autoplay=1`,
          });
        }
      }

      // 6. Generic HTML page inspection (extract og:video / <video src> / <source src> / .mp4 / .m3u8)
      const pageResp = await fetch(parsed.toString(), {
        headers: { 'User-Agent': DESKTOP_UA, Accept: 'text/html' },
        redirect: 'follow',
        signal: AbortSignal.timeout(6500),
      });
      if (pageResp.url) await validateSafeExternalUrl(pageResp.url);
      const ct = pageResp.headers.get('content-type') || '';
      if (ct.startsWith('video/') || ct.includes('mpegurl')) {
        return res.json({
          hasVideo: true,
          kind: ct.includes('mpegurl') ? 'hls' : 'direct',
          provider: 'direct',
          title: host,
          channel: host,
          streamUrl: pageResp.url || parsed.toString(),
          proxyStreamUrl: `/api/videos/stream-proxy?url=${encodeURIComponent(pageResp.url || parsed.toString())}`,
        });
      }
      if (ct.includes('text/html')) {
        const html = (await pageResp.text()).slice(0, 180000);
        const titleMatch = html.match(/<title[^>]*>([^<]{1,140})<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].trim() : host;
        const thumbMatch =
          html.match(/<meta[^>]+property\s*=\s*["']og:image["'][^>]+content\s*=\s*["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content\s*=\s*["']([^"']+)["'][^>]+property\s*=\s*["']og:image["']/i);
        const ogVideo =
          html.match(/<meta[^>]+property\s*=\s*["']og:video(?::secure_url|:url)?["'][^>]+content\s*=\s*["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+name\s*=\s*["']twitter:player:stream["'][^>]+content\s*=\s*["']([^"']+)["']/i);
        const tagVideo =
          html.match(/<(?:video|source)[^>]+src\s*=\s*["']([^"']+\.(?:mp4|webm|m3u8|mov|ogv|m4v|mp3|m4a)[^"']*)["']/i) ||
          html.match(/https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8|webm|ogv|m4v)(?:\?[^\s"'<>]*)?/i);

        const foundRaw = ogVideo?.[1] || tagVideo?.[1] || tagVideo?.[0] || '';
        if (foundRaw) {
          const absMedia = new URL(foundRaw, pageResp.url || parsed.toString()).toString();
          await validateSafeExternalUrl(absMedia);
          const isHls = /\.m3u8(\?|#|$)/i.test(absMedia);
          const isDirectFile = /\.(mp4|webm|ogg|ogv|mov|m4v|mp3|wav|flac|aac|m4a)(\?|#|$)/i.test(absMedia);
          return res.json({
            hasVideo: true,
            kind: isHls ? 'hls' : isDirectFile ? 'direct' : 'embed',
            provider: 'web-extract',
            title: pageTitle,
            channel: host,
            thumbnail: thumbMatch?.[1] ? new URL(thumbMatch[1], parsed.toString()).toString() : '',
            watchUrl: parsed.toString(),
            streamUrl: isHls || isDirectFile ? absMedia : undefined,
            proxyStreamUrl:
              isHls || isDirectFile
                ? `/api/videos/stream-proxy?url=${encodeURIComponent(absMedia)}`
                : undefined,
            embedUrl: !isHls && !isDirectFile ? absMedia : undefined,
          });
        }
      }

      return res.json({ hasVideo: false });
    } catch (err: any) {
      const msg = String(err?.message || 'Inspection failed');
      return res.status(/محظور|رابط/.test(msg) ? 400 : 500).json({ hasVideo: false, error: msg });
    }
  });

  app.get('/api/videos/stream-resolve', async (req, res) => {
    const videoId = sanitizeFilename(String(req.query.videoId || ''), '');
    if (!videoId || !/^[a-zA-Z0-9_-]{3,48}$/.test(videoId)) {
      return res.status(400).json({ error: 'Invalid videoId' });
    }
    try {
      const cachedFile = safePathWithin(OFFLINE_VIDEOS_DIR, path.join(OFFLINE_VIDEOS_DIR, `${videoId}.mp4`));
      if (fs.existsSync(cachedFile) && fs.statSync(cachedFile).size > 8192) {
        return res.json({
          ok: true,
          streamUrl: `/api/videos/offline-file/${encodeURIComponent(videoId)}`,
          mimeType: 'video/mp4',
          cached: true,
        });
      }
      if (videoId.startsWith('dm_')) {
        const dmId = videoId.slice(3);
        await downloadDailymotionToMp4(dmId, cachedFile);
        return res.json({
          ok: true,
          streamUrl: `/api/videos/offline-file/${encodeURIComponent(videoId)}`,
          mimeType: 'video/mp4',
          cached: true,
        });
      }
      const resolved = await resolveYouTubeMp4StreamUrl(videoId);
      if (resolved?.url) {
        return res.json({
          ok: true,
          streamUrl: `/api/videos/stream-proxy?url=${encodeURIComponent(resolved.url)}`,
          mimeType: resolved.mimeType || 'video/mp4',
        });
      }
      return res.status(404).json({ error: 'Direct H.264 stream unavailable — use official YouTube embed' });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to resolve stream' });
    }
  });

  app.get('/api/videos/stream-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).send('Missing url');
    try {
      const valid = await validateSafeExternalUrl(rawUrl);
      const headers: Record<string, string> = { 'User-Agent': DESKTOP_UA };
      if (req.headers.range) headers.Range = String(req.headers.range);
      const streamAbortCtrl = new AbortController();
      const connectTimer = setTimeout(() => streamAbortCtrl.abort(), 20000);
      res.on('close', () => {
        if (!res.writableEnded) streamAbortCtrl.abort();
      });
      let upstream: globalThis.Response;
      try {
        upstream = await fetch(valid.toString(), {
          headers,
          signal: streamAbortCtrl.signal,
        });
      } finally {
        clearTimeout(connectTimer);
      }
      res.status(upstream.status);
      const ct = upstream.headers.get('content-type') || 'video/mp4';
      const cl = upstream.headers.get('content-length');
      const cr = upstream.headers.get('content-range');
      const ar = upstream.headers.get('accept-ranges');
      res.setHeader('Content-Type', ct);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (cl) res.setHeader('Content-Length', cl);
      if (cr) res.setHeader('Content-Range', cr);
      res.setHeader('Accept-Ranges', ar || 'bytes');
      if (!upstream.body) return res.end();
      const nodeStream = Readable.fromWeb(upstream.body as any);
      res.on('close', () => {
        if (!res.writableEnded) {
          try { nodeStream.destroy(); } catch {}
        }
      });
      nodeStream.on('error', () => {
        try { res.end(); } catch {}
      });
      nodeStream.pipe(res);
    } catch (e: any) {
      const msg = String(e?.message || 'Stream proxy error');
      return res.status(/محظور|رابط/.test(msg) ? 400 : 502).send(msg);
    }
  });

  app.get('/api/videos/thumb-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).send('Missing url');
    try {
      const valid = await validateSafeExternalUrl(rawUrl);
      const upstream = await fetch(valid.toString(), {
        headers: { 'User-Agent': DESKTOP_UA, Accept: 'image/*,*/*;q=0.8' },
        signal: AbortSignal.timeout(4500),
      });
      if (!upstream.ok) return res.status(404).send('Thumbnail unavailable');
      const ct = upstream.headers.get('content-type') || 'image/jpeg';
      if (!ct.toLowerCase().startsWith('image/')) {
        return res.status(415).send('Unsupported content type');
      }
      const len = Number(upstream.headers.get('content-length') || 0);
      if (len > 2 * 1024 * 1024) return res.status(413).send('Image too large');
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 2 * 1024 * 1024) return res.status(413).send('Image too large');
      res.setHeader('Content-Type', ct);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.send(buf);
    } catch {
      res.status(404).send('Thumbnail fetch failed');
    }
  });

  app.get('/api/videos/offline-list', (_req, res) => {
    res.json({ videos: loadOfflineVideosIndex() });
  });

  app.post('/api/videos/offline-save', async (req, res) => {
    const { videoId, provider, dailymotionId, directUrl, title, channel, duration, thumbnail, watchUrl } =
      req.body || {};
    const safeId = sanitizeFilename(String(videoId || ''), '');
    if (!safeId || !/^[a-zA-Z0-9_-]{3,48}$/.test(safeId)) {
      return res.status(400).json({ error: 'معرف فيديو غير صالح' });
    }
    try {
      const targetFile = safePathWithin(OFFLINE_VIDEOS_DIR, path.join(OFFLINE_VIDEOS_DIR, `${safeId}.mp4`));
      const existing = loadOfflineVideosIndex();
      const found = existing.find((v) => v.videoId === safeId);
      if (found && fs.existsSync(targetFile) && fs.statSync(targetFile).size > 8192) {
        return res.json({ ok: true, video: found, cached: true });
      }

      let downloaded: { size: number; mimeType: string } | null = null;

      // 1. Direct MP4 / WebM / HLS URL
      if (directUrl && typeof directUrl === 'string' && /^https?:\/\//i.test(directUrl.trim())) {
        downloaded = await downloadDirectMediaToMp4(directUrl.trim(), targetFile);
      }
      // 2. Dailymotion HD video (only when explicitly requested as a Dailymotion video)
      else if (provider === 'dailymotion' || dailymotionId || safeId.startsWith('dm_')) {
        const dmId = String(dailymotionId || safeId.replace(/^dm_/, '')).trim();
        downloaded = await downloadDailymotionToMp4(dmId, targetFile);
      }
      // 3. YouTube video: ONLY download exact YouTube stream (never substitute with another video!)
      else {
        const streamInfo = await resolveYouTubeMp4StreamUrl(safeId);
        if (streamInfo?.url) {
          try {
            downloaded = await downloadDirectMediaToMp4(streamInfo.url, targetFile);
          } catch {
            downloaded = null;
          }
        }
      }

      if (!downloaded || !fs.existsSync(targetFile)) {
        return res.status(422).json({
          error:
            'YouTube يمنع سحب ملف MP4 الخام من السيرفر لهذا الفيديو (لم يتم استبدال الفيديو وسيستمر التشغيل الرسمي من YouTube كما هو). لحفظ فيديو بدون نت 100% الصق رابط MP4 مباشر أو اختر فيديو من جهازك.',
        });
      }

      let thumbData = '';
      const thumbCandidate =
        thumbnail && /^https?:\/\//i.test(String(thumbnail))
          ? String(thumbnail)
          : `https://i.ytimg.com/vi/${encodeURIComponent(safeId)}/hqdefault.jpg`;
      try {
        const validThumb = await validateSafeExternalUrl(thumbCandidate);
        const tResp = await fetch(validThumb.toString(), {
          headers: { 'User-Agent': DESKTOP_UA },
          signal: AbortSignal.timeout(4500),
        });
        if (tResp.ok) {
          const tBuf = Buffer.from(await tResp.arrayBuffer());
          if (tBuf.length < 350000) {
            const tMime = (tResp.headers.get('content-type') || 'image/jpeg').split(';')[0];
            thumbData = `data:${tMime.startsWith('image/') ? tMime : 'image/jpeg'};base64,${tBuf.toString('base64')}`;
          }
        }
      } catch {}

      const rec: OfflineVideoRecord = {
        videoId: safeId,
        title: String(title || 'Offline HD Video').slice(0, 140),
        channel: String(channel || 'YouTube'),
        duration: String(duration || 'HD'),
        thumbnail: thumbData || thumbCandidate,
        thumbnailDataUrl: thumbData || undefined,
        watchUrl: String(watchUrl || `https://www.youtube.com/watch?v=${safeId}`),
        fileSize: downloaded.size,
        mimeType: downloaded.mimeType || 'video/mp4',
        savedAt: new Date().toISOString(),
      };
      const updated = [rec, ...existing.filter((x) => x.videoId !== safeId)];
      saveOfflineVideosIndex(updated);
      return res.json({ ok: true, video: rec, mirrored: false });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'فشل حفظ الفيديو بدون نت' });
    }
  });

  app.get('/api/videos/offline-file/:videoId', (req, res) => {
    const safeId = sanitizeFilename(req.params.videoId, '');
    if (!safeId || !/^[a-zA-Z0-9_-]{3,48}$/.test(safeId)) {
      return res.status(400).send('Invalid video ID');
    }
    try {
      const filePath = safePathWithin(OFFLINE_VIDEOS_DIR, path.join(OFFLINE_VIDEOS_DIR, `${safeId}.mp4`));
      if (!fs.existsSync(filePath)) return res.status(404).send('Not found');
      const stat = fs.statSync(filePath);
      const total = stat.size;
      const range = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (Number.isNaN(start) || start >= total || end >= total) {
          return res.status(416).send('Range Not Satisfiable');
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.setHeader('Content-Length', String(total));
        fs.createReadStream(filePath).pipe(res);
      }
    } catch {
      res.status(400).send('Invalid request');
    }
  });

  app.post('/api/videos/offline-remove', (req, res) => {
    const safeId = sanitizeFilename(String(req.body?.videoId || ''), '');
    if (!safeId) return res.status(400).json({ error: 'Missing videoId' });
    try {
      const p = safePathWithin(OFFLINE_VIDEOS_DIR, path.join(OFFLINE_VIDEOS_DIR, `${safeId}.mp4`));
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {}
    const updated = loadOfflineVideosIndex().filter((v) => v.videoId !== safeId);
    saveOfflineVideosIndex(updated);
    res.json({ ok: true, videos: updated });
  });

  // 7. Search & Multi-Search APIs + Astravex Light Engine
  async function fetchDuckDuckGoHtmlResults(cleanQ: string, hasArabic: boolean) {
    try {
      const ddgHtmlResp = await safeExternalFetch(
        `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanQ)}`,
        {
          headers: {
            'User-Agent': DESKTOP_NATIVE_FALLBACK_UA,
            'Accept-Language': hasArabic ? 'ar-SA,ar;q=0.9,en;q=0.8' : 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(4800),
        }
      ).catch(() => null);
      if (!ddgHtmlResp || !ddgHtmlResp.ok) return [];
      const ddgHtml = await ddgHtmlResp.text();
      const linkMatches = Array.from(
        ddgHtml.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)
      );
      const snipMatches = Array.from(
        ddgHtml.matchAll(/<(?:a|div|span)[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/gi)
      );
      const out: any[] = [];
      const seen = new Set<string>();
      for (let di = 0; di < linkMatches.length && out.length < 12; di++) {
        let rawHref = decodeHtmlEntitiesMinimal(linkMatches[di][1] || '');
        if (rawHref.startsWith('//')) rawHref = 'https:' + rawHref;
        try {
          const parsedDdg = new URL(rawHref, 'https://html.duckduckgo.com');
          const uddg = parsedDdg.searchParams.get('uddg');
          if (uddg && /^https?:\/\//i.test(uddg)) rawHref = uddg;
        } catch {}
        if (!/^https?:\/\//i.test(rawHref) || /duckduckgo\.com\/y\.js/i.test(rawHref) || seen.has(rawHref)) {
          continue;
        }
        seen.add(rawHref);
        let host = 'duckduckgo.com';
        try {
          host = new URL(rawHref).hostname.replace(/^www\./, '');
        } catch {}
        const titleText = stripSearchHtml(decodeHtmlEntitiesMinimal(linkMatches[di][2] || ''));
        const snipText = stripSearchHtml(decodeHtmlEntitiesMinimal(snipMatches[di]?.[1] || ''));
        out.push({
          title: titleText || host,
          url: rawHref,
          snippet: snipText,
          source: 'duckduckgo',
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`,
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  async function runOpenMultiSearch(query: string) {
    const cleanQ = query.trim();
    const hasArabic = /[\u0600-\u06FF]/.test(cleanQ);
    const serperKey = process.env.SERPER_API_KEY;
    const serperPromise = serperKey
      ? fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q: cleanQ,
            num: 10,
            gl: hasArabic ? 'sa' : 'us',
            hl: hasArabic ? 'ar' : 'en',
          }),
          signal: AbortSignal.timeout(5000),
        }).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null);

    const wikiLang = hasArabic ? 'ar' : 'en';
    const [serperRes, ddgHtmlRes, wikiRes, enWikiRes, ddgRes, ghRes, hnRes, oaRes] = await Promise.allSettled([
      serperPromise,
      fetchDuckDuckGoHtmlResults(cleanQ, hasArabic),
      fetch(
        `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&utf8=&format=json&srlimit=6`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null)),
      hasArabic
        ? Promise.resolve(null)
        : fetch(
            `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(cleanQ)}&limit=5&format=json`,
            { signal: AbortSignal.timeout(4500) }
          ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQ)}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(cleanQ)}&sort=stars&per_page=5`,
        { headers: { 'User-Agent': 'Vortex-Browser' }, signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleanQ)}&hitsPerPage=5`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(cleanQ)}&per-page=4`,
        { signal: AbortSignal.timeout(4500) }
      ).then((r) => (r.ok ? r.json() : null)),
    ]);

    const serper =
      serperRes.status === 'fulfilled' && Array.isArray(serperRes.value?.organic)
        ? serperRes.value.organic.map((o: any, idx: number) => {
            let host = 'google.com';
            try {
              host = new URL(o.link).hostname;
            } catch {}
            return {
              title: o.title || host,
              url: o.link,
              snippet: o.snippet || '',
              source: 'serper',
              meta: `#${o.position || idx + 1}`,
              favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`,
            };
          })
        : [];

    const wikipedia: any[] = [];
    if (wikiRes.status === 'fulfilled' && Array.isArray(wikiRes.value?.query?.search)) {
      for (const w of wikiRes.value.query.search) {
        wikipedia.push({
          title: w.title,
          url: `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(String(w.title || '').replace(/ /g, '_'))}`,
          snippet: String(w.snippet || '').replace(/<[^>]+>/g, ''),
          source: 'wikipedia',
          favicon: `https://${wikiLang}.wikipedia.org/static/favicon/wikipedia.ico`,
        });
      }
    }
    if (wikipedia.length === 0 && enWikiRes.status === 'fulfilled' && Array.isArray(enWikiRes.value?.[1])) {
      const titles: string[] = enWikiRes.value[1] || [];
      const descs: string[] = enWikiRes.value[2] || [];
      const urls: string[] = enWikiRes.value[3] || [];
      for (let i = 0; i < titles.length; i++) {
        if (!urls[i]) continue;
        wikipedia.push({
          title: titles[i],
          url: urls[i],
          snippet: descs[i] || '',
          source: 'wikipedia',
          favicon: 'https://en.wikipedia.org/static/favicon/wikipedia.ico',
        });
      }
    }

    const duckduckgo: any[] = [];
    const seenDdgUrl = new Set<string>();
    if (ddgHtmlRes.status === 'fulfilled' && Array.isArray(ddgHtmlRes.value)) {
      for (const item of ddgHtmlRes.value) {
        if (item?.url && !seenDdgUrl.has(item.url)) {
          seenDdgUrl.add(item.url);
          duckduckgo.push(item);
        }
      }
    }
    if (ddgRes.status === 'fulfilled' && ddgRes.value) {
      if (ddgRes.value.AbstractText && ddgRes.value.AbstractURL && !seenDdgUrl.has(ddgRes.value.AbstractURL)) {
        seenDdgUrl.add(ddgRes.value.AbstractURL);
        duckduckgo.push({
          title: ddgRes.value.Heading || cleanQ,
          url: ddgRes.value.AbstractURL,
          snippet: ddgRes.value.AbstractText,
          source: 'duckduckgo',
          favicon: 'https://duckduckgo.com/favicon.ico',
        });
      }
      for (const rel of (ddgRes.value.RelatedTopics || []).slice(0, 5)) {
        if (rel?.Text && rel?.FirstURL && !seenDdgUrl.has(rel.FirstURL)) {
          seenDdgUrl.add(rel.FirstURL);
          duckduckgo.push({
            title: rel.Text.split(' - ')[0].slice(0, 90),
            url: rel.FirstURL,
            snippet: rel.Text,
            source: 'duckduckgo',
            favicon: 'https://duckduckgo.com/favicon.ico',
          });
        }
      }
    }

    const github =
      ghRes.status === 'fulfilled' && Array.isArray(ghRes.value?.items)
        ? ghRes.value.items.map((g: any) => ({
            title: g.full_name,
            url: g.html_url,
            snippet: g.description || 'GitHub Repository',
            source: 'github',
            meta: `★ ${g.stargazers_count}`,
            favicon: 'https://github.com/favicon.ico',
          }))
        : [];

    const hackernews =
      hnRes.status === 'fulfilled' && Array.isArray(hnRes.value?.hits)
        ? hnRes.value.hits
            .filter((h: any) => h.title && (h.url || h.objectID))
            .map((h: any) => ({
              title: h.title,
              url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
              snippet: `نقاط: ${h.points || 0} · تعليقات: ${h.num_comments || 0}`,
              source: 'hackernews',
              favicon: 'https://news.ycombinator.com/favicon.ico',
            }))
        : [];

    const openalex =
      oaRes.status === 'fulfilled' && Array.isArray(oaRes.value?.results)
        ? oaRes.value.results.map((o: any) => ({
            title: o.title || 'ورقة علمية',
            url: o.doi || o.id || 'https://openalex.org',
            snippet: `سنة النشر: ${o.publication_year || '-'} · استشهادات: ${o.cited_by_count || 0}`,
            source: 'openalex',
            favicon: 'https://openalex.org/favicon.ico',
          }))
        : [];

    return { serper, wikipedia, duckduckgo, github, hackernews, openalex };
  }

  app.get('/api/search-providers/status', (_req, res) => {
    res.json({
      tavilyConfigured: Boolean(process.env.TAVILY_API_KEY),
      serpApiConfigured: Boolean(process.env.SERPAPI_KEY || process.env.SERPER_API_KEY),
      scrappaConfigured: Boolean(process.env.SCRAPPA_API_KEY || process.env.SERPER_API_KEY),
      serperConfigured: Boolean(process.env.SERPER_API_KEY),
      nativePcMode: true,
    });
  });

  app.post('/api/multi-search', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    if (!query) return res.status(400).json({ error: 'Missing query' });
    const results = await runOpenMultiSearch(query);
    res.json({ results });
  });

  const stripSearchHtml = (raw: unknown): string =>
    String(raw || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const isYouTubeDomain = (host: string): boolean =>
    /(?:^|\.)(?:youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(host);

  const isGenericYouTubeBoilerplate = (text: string): boolean =>
    /share your videos with friends|enjoy the videos and music you love|upload original content/i.test(
      text
    );

  const queryExplicitlyWantsVideo = (q: string): boolean =>
    /(?:^|\s)(?:youtube|youtu\.be|يوتيوب|فيديو|فيديوهات|فيديوات|مقطع|مقاطع|trailer|gameplay|walkthrough)(?:\s|$)/i.test(
      q
    );

  // Live Website URL Resolver powered by Google Serper & Multi-Search
  app.get('/api/resolve-site', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ sites: [] });
    const hasArabic = /[\u0600-\u06FF]/.test(q);
    const allowYt = queryExplicitlyWantsVideo(q);
    const serperKey = process.env.SERPER_API_KEY;
    const rawSites: Array<{ title: string; url: string; domain: string; snippet: string; favicon: string }> = [];

    const pushSite = (link: unknown, title: unknown, snippet: unknown) => {
      const urlStr = String(link || '').trim();
      if (!urlStr || !/^https?:\/\//i.test(urlStr)) return;
      let host = '';
      try {
        host = new URL(urlStr).hostname.replace(/^www\./, '');
      } catch {
        return;
      }
      if (!host || rawSites.some((s) => s.url === urlStr)) return;
      rawSites.push({
        title: stripSearchHtml(title) || host,
        url: urlStr,
        domain: host,
        snippet: stripSearchHtml(snippet || ''),
        favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
      });
    };

    if (serperKey) {
      try {
        const sResp = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q,
            num: 8,
            gl: hasArabic ? 'sa' : 'us',
            hl: hasArabic ? 'ar' : 'en',
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (sResp.ok) {
          const sJson: any = await sResp.json();
          for (const o of sJson.organic || []) {
            pushSite(o?.link, o?.title, o?.snippet);
          }
        }
      } catch {}
    }

    if (rawSites.length < 3) {
      try {
        const multi = await runOpenMultiSearch(q);
        for (const item of [...(multi.serper || []), ...(multi.duckduckgo || []), ...(multi.wikipedia || []), ...(multi.github || [])]) {
          pushSite(item?.url, item?.title, item?.snippet);
          if (rawSites.length >= 6) break;
        }
      } catch {}
    }

    const nonYt = rawSites.filter((s) => !isYouTubeDomain(s.domain));
    const filtered = !allowYt && nonYt.length > 0 ? nonYt : rawSites;
    return res.json({ sites: filtered.slice(0, 5) });
  });

  app.post('/api/serper', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    const type = String(req.body?.type || 'search').toLowerCase();
    const glInput = String(req.body?.gl || '').trim().toLowerCase();
    const hlInput = String(req.body?.hl || '').trim().toLowerCase();
    if (!query) return res.status(400).json({ error: 'Missing query' });
    const serperKey = process.env.SERPER_API_KEY;
    if (!serperKey) return res.status(400).json({ error: 'SERPER_API_KEY is not configured' });

    const allowedTypes = new Set(['search', 'images', 'news', 'videos', 'autocomplete', 'places']);
    const endpoint = allowedTypes.has(type) ? type : 'search';
    const hasArabic = /[\u0600-\u06FF]/.test(query);

    try {
      const sResp = await fetch(`https://google.serper.dev/${endpoint}`, {
        method: 'POST',
        headers: {
          'X-API-KEY': serperKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: query,
          num: 12,
          gl: glInput || (hasArabic ? 'sa' : 'us'),
          hl: hlInput || (hasArabic ? 'ar' : 'en'),
        }),
        signal: AbortSignal.timeout(5000),
      });
      const json: any = await sResp.json();
      if (!sResp.ok) {
        return res.status(sResp.status).json({ error: json?.message || 'Serper request failed', raw: json });
      }
      return res.json({ endpoint, raw: json });
    } catch (e: any) {
      return res.status(502).json({ error: e?.message || 'Serper request failed' });
    }
  });

  app.post('/api/search', async (req, res) => {
    const startedAt = Date.now();
    const query = String(req.body?.query || '').trim();
    const rawTab = String(req.body?.tab || 'all').toLowerCase();
    const tab: 'all' | 'images' | 'videos' | 'news' =
      rawTab === 'images' || rawTab === 'videos' || rawTab === 'news' ? rawTab : 'all';
    if (!query) return res.status(400).json({ error: 'يرجى كتابة كلمة البحث' });

    try {
      const googleResults: any[] = [];
      const sources: Array<{ title: string; url: string }> = [];
      const suggestions: string[] = [];
      const images: Array<{ url: string; description?: string; sourceUrl?: string }> = [];
      let answerText = '';
      let providerUsed = 'google_search';

      const hasArabic = /[\u0600-\u06FF]/.test(query);
      const wantsVideo = tab === 'videos' || queryExplicitlyWantsVideo(query);
      const serperKey = process.env.SERPER_API_KEY;
      const serpApiKey = process.env.SERPAPI_KEY;

      const normalizeItem = (entry: {
        title?: string;
        url?: string;
        snippet?: string;
        favicon?: string;
        badge?: string;
        thumbnail?: string;
        date?: string;
        sitelinks?: Array<{ title: string; link: string }>;
      }) => {
        if (!entry.url || !/^https?:\/\//i.test(entry.url)) return null;
        let host = 'google.com';
        try {
          host = new URL(entry.url).hostname.replace(/^www\./, '').toLowerCase();
        } catch {
          return null;
        }
        const cleanTitle = stripSearchHtml(entry.title) || host;
        const cleanSnippet = stripSearchHtml(entry.snippet);
        return {
          title: cleanTitle,
          url: entry.url,
          displayUrl: entry.url,
          siteName: host,
          snippet: isGenericYouTubeBoilerplate(cleanSnippet) ? '' : cleanSnippet,
          favicon:
            entry.favicon ||
            `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`,
          badge: entry.badge,
          thumbnail: entry.thumbnail,
          date: entry.date,
          sitelinks: Array.isArray(entry.sitelinks)
            ? entry.sitelinks
                .filter((sl) => sl?.title && sl?.link && /^https?:\/\//i.test(sl.link))
                .slice(0, 4)
                .map((sl) => ({ title: stripSearchHtml(sl.title), url: sl.link }))
            : undefined,
          _isYoutube: isYouTubeDomain(host),
        };
      };

      const callSerper = async (endpoint: string, qStr: string, num = 14): Promise<any | null> => {
        if (!serperKey) return null;
        try {
          const r = await fetch(`https://google.serper.dev/${endpoint}`, {
            method: 'POST',
            headers: {
              'X-API-KEY': serperKey,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              q: qStr,
              num,
              gl: hasArabic ? 'sa' : 'us',
              hl: hasArabic ? 'ar' : 'en',
            }),
            signal: AbortSignal.timeout(6000),
          });
          return r.ok ? await r.json() : null;
        } catch {
          return null;
        }
      };

      const callSerpApiGoogle = async (qStr: string): Promise<any | null> => {
        if (!serpApiKey) return null;
        try {
          const params = new URLSearchParams({
            engine: 'google',
            q: qStr,
            num: '12',
            gl: hasArabic ? 'sa' : 'us',
            hl: hasArabic ? 'ar' : 'en',
            api_key: serpApiKey,
          });
          if (tab === 'news') params.set('tbm', 'nws');
          if (tab === 'images') params.set('tbm', 'isch');
          if (tab === 'videos') params.set('tbm', 'vid');
          const r = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
            signal: AbortSignal.timeout(6000),
          });
          return r.ok ? await r.json() : null;
        } catch {
          return null;
        }
      };

      const callTavilySearch = async (qStr: string): Promise<any | null> => {
        const tavilyKey = process.env.TAVILY_API_KEY;
        if (!tavilyKey) return null;
        try {
          const r = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              api_key: tavilyKey,
              query: qStr,
              search_depth: 'basic',
              topic: tab === 'news' ? 'news' : 'general',
              include_answer: true,
              include_images: tab === 'images' || tab === 'all',
              max_results: 10,
            }),
            signal: AbortSignal.timeout(6500),
          });
          return r.ok ? await r.json() : null;
        } catch {
          return null;
        }
      };

      const rawCandidates: any[] = [];

      if (tab === 'images') {
        const imgJson = await callSerper('images', query, 18);
        for (const img of imgJson?.images || []) {
          if (img?.imageUrl) {
            images.push({
              url: img.imageUrl,
              description: stripSearchHtml(img.title) || query,
              sourceUrl: img.link || img.imageUrl,
            });
            const item = normalizeItem({
              title: img.title || query,
              url: img.link || img.imageUrl,
              snippet: img.source || '',
              thumbnail: img.imageUrl,
              badge: 'صور Google',
            });
            if (item) rawCandidates.push(item);
          }
        }
      } else if (tab === 'videos') {
        const vidJson = await callSerper('videos', query, 14);
        for (const v of vidJson?.videos || []) {
          const item = normalizeItem({
            title: v.title,
            url: v.link,
            snippet: [v.channel, v.duration, v.date, v.snippet].filter(Boolean).join(' · '),
            thumbnail: v.imageUrl,
            badge: 'فيديو',
          });
          if (item) rawCandidates.push(item);
        }
      } else if (tab === 'news') {
        const newsJson = await callSerper('news', query, 14);
        for (const n of newsJson?.news || []) {
          const item = normalizeItem({
            title: n.title,
            url: n.link,
            snippet: n.snippet || '',
            thumbnail: n.imageUrl,
            date: n.date,
            badge: n.source || 'أخبار',
          });
          if (item) rawCandidates.push(item);
        }
      } else {
        const [primaryJson, imgJson] = await Promise.all([
          callSerper('search', query, 16),
          callSerper('images', query, 6),
        ]);

        if (primaryJson) {
          providerUsed = 'google_serper';
          if (primaryJson.answerBox?.answer || primaryJson.answerBox?.snippet) {
            const ans = stripSearchHtml(primaryJson.answerBox.answer || primaryJson.answerBox.snippet);
            if (ans && !isGenericYouTubeBoilerplate(ans)) {
              answerText = [
                primaryJson.answerBox.title ? `**${stripSearchHtml(primaryJson.answerBox.title)}**` : '',
                ans,
              ]
                .filter(Boolean)
                .join('\n\n');
            }
          } else if (primaryJson.knowledgeGraph?.description) {
            const desc = stripSearchHtml(primaryJson.knowledgeGraph.description);
            if (desc) {
              answerText = [
                primaryJson.knowledgeGraph.title ? `**${stripSearchHtml(primaryJson.knowledgeGraph.title)}**` : '',
                primaryJson.knowledgeGraph.type ? `(${stripSearchHtml(primaryJson.knowledgeGraph.type)})` : '',
                desc,
              ]
                .filter(Boolean)
                .join(' — ');
              if (primaryJson.knowledgeGraph.imageUrl) {
                images.push({
                  url: primaryJson.knowledgeGraph.imageUrl,
                  description: stripSearchHtml(primaryJson.knowledgeGraph.title) || query,
                });
              }
            }
          }

          for (const o of primaryJson.organic || []) {
            const item = normalizeItem({
              title: o.title,
              url: o.link,
              snippet: o.snippet,
              date: o.date,
              sitelinks: o.sitelinks,
            });
            if (item) rawCandidates.push(item);
          }

          for (const rel of primaryJson.relatedSearches || []) {
            const rq = stripSearchHtml(rel?.query);
            if (rq && !suggestions.includes(rq)) suggestions.push(rq);
          }
          for (const paa of primaryJson.peopleAlsoAsk || []) {
            const pq = stripSearchHtml(paa?.question);
            if (pq && !suggestions.includes(pq)) suggestions.push(pq);
          }
        }

        if (Array.isArray(imgJson?.images)) {
          for (const img of imgJson.images.slice(0, 6)) {
            if (img?.imageUrl && !images.some((x) => x.url === img.imageUrl)) {
              images.push({
                url: img.imageUrl,
                description: stripSearchHtml(img.title) || query,
                sourceUrl: img.link || img.imageUrl,
              });
            }
          }
        }
      }

      // Secondary Google fallback: SerpApi Google if Serper returned empty
      if (rawCandidates.length === 0 && serpApiKey) {
        providerUsed = 'google_serpapi';
        const saJson = await callSerpApiGoogle(query);
        const saList = saJson?.organic_results || saJson?.news_results || saJson?.video_results || [];
        for (const o of saList) {
          const item = normalizeItem({
            title: o.title,
            url: o.link,
            snippet: o.snippet || '',
            thumbnail: o.thumbnail,
          });
          if (item) rawCandidates.push(item);
        }
        if (Array.isArray(saJson?.images_results)) {
          for (const img of saJson.images_results.slice(0, 12)) {
            if (img?.original || img?.thumbnail) {
              images.push({
                url: img.original || img.thumbnail,
                description: stripSearchHtml(img.title) || query,
                sourceUrl: img.link,
              });
            }
          }
        }
      }

      // Tertiary AI Web Search fallback: Tavily
      if (rawCandidates.length === 0 && tab !== 'videos') {
        const tvJson = await callTavilySearch(query);
        if (tvJson) {
          providerUsed = 'tavily';
          if (!answerText && typeof tvJson.answer === 'string' && tvJson.answer.trim()) {
            answerText = tvJson.answer.trim();
          }
          for (const r of tvJson.results || []) {
            const item = normalizeItem({
              title: r.title,
              url: r.url,
              snippet: r.content || '',
            });
            if (item) rawCandidates.push(item);
          }
          for (const im of tvJson.images || []) {
            const imgUrl = typeof im === 'string' ? im : im?.url;
            if (imgUrl && !images.some((x) => x.url === imgUrl)) {
              images.push({
                url: imgUrl,
                description: (typeof im === 'object' && im?.description) || query,
                sourceUrl: imgUrl,
              });
            }
          }
        }
      }

      if (rawCandidates.length === 0) {
        const multiResults = await runOpenMultiSearch(query);
        const merged = [
          ...(multiResults.serper || []),
          ...(multiResults.duckduckgo || []),
          ...(multiResults.wikipedia || []),
          ...(multiResults.github || []),
        ];
        for (const item of merged) {
          const norm = normalizeItem({
            title: item.title,
            url: item.url,
            snippet: item.snippet,
            favicon: item.favicon,
          });
          if (norm) rawCandidates.push(norm);
        }
      }

      // Wikimedia Commons fallback for Images tab
      if (tab === 'images' && images.length === 0) {
        try {
          const wmResp = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json`,
            { signal: AbortSignal.timeout(4500) }
          );
          if (wmResp.ok) {
            const wmJson: any = await wmResp.json();
            const pages = Object.values(wmJson?.query?.pages || {}) as any[];
            for (const pg of pages) {
              const info = Array.isArray(pg?.imageinfo) ? pg.imageinfo[0] : null;
              const imgUrl = info?.thumburl || info?.url;
              if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
                const desc = stripSearchHtml(pg?.title?.replace(/^File:/i, '') || query);
                images.push({
                  url: imgUrl,
                  description: desc,
                  sourceUrl: info?.descriptionurl || imgUrl,
                });
                const item = normalizeItem({
                  title: desc,
                  url: info?.descriptionurl || imgUrl,
                  snippet: 'Wikimedia Commons',
                  thumbnail: imgUrl,
                  badge: 'صور',
                });
                if (item) rawCandidates.push(item);
              }
            }
          }
        } catch {}
      }

      // Deduplicate by URL & cap noisy YouTube duplicates unless searching video
      const seenUrls = new Set<string>();
      let ytKept = 0;
      const maxYt = wantsVideo ? 10 : 2;

      for (const item of rawCandidates) {
        const normKey = AstravexUrlResolver.normalizeComparable(item.url);
        if (seenUrls.has(normKey)) continue;
        if (item._isYoutube) {
          if (ytKept >= maxYt) continue;
          ytKept++;
        }
        seenUrls.add(normKey);
        const { _isYoutube, ...clean } = item;
        googleResults.push(clean);
        if (googleResults.length >= 16) break;
      }

      for (const r of googleResults.slice(0, 6)) {
        sources.push({ title: r.title, url: r.url });
      }

      res.json({
        provider: providerUsed,
        tab,
        text: answerText || '',
        sources,
        googleResults,
        images,
        suggestions: suggestions.slice(0, 8),
        searchTimeMs: Date.now() - startedAt,
        searchQueries: [query],
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'فشل البحث في الويب' });
    }
  });

  app.post('/api/scrappa', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    if (!query) return res.status(400).json({ error: 'Missing query' });
    if (process.env.SERPER_API_KEY && !process.env.SCRAPPA_API_KEY) {
      try {
        const hasArabic = /[\u0600-\u06FF]/.test(query);
        const r = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': process.env.SERPER_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: query, num: 10, gl: hasArabic ? 'sa' : 'us', hl: hasArabic ? 'ar' : 'en' }),
          signal: AbortSignal.timeout(5000),
        });
        const data: any = await r.json();
        const flat = (data.organic || []).map((o: any, idx: number) => ({
          position: o.position || idx + 1,
          title: o.title,
          url: o.link,
          snippet: o.snippet || '',
        }));
        return res.json({ results: flat, raw: data });
      } catch (e: any) {
        return res.status(502).json({ error: e?.message || 'Serper search failed' });
      }
    }
    if (!process.env.SCRAPPA_API_KEY) {
      const m = await runOpenMultiSearch(query);
      const flat = [...m.wikipedia, ...m.duckduckgo, ...m.github].map((x, idx) => ({
        position: idx + 1,
        title: x.title,
        url: x.url,
        snippet: x.snippet,
      }));
      return res.json({ results: flat, raw: m });
    }
    try {
      const r = await fetch(
        `https://api.scrappa.co/search?query=${encodeURIComponent(query)}`,
        { headers: { 'x-api-key': process.env.SCRAPPA_API_KEY }, signal: AbortSignal.timeout(7000) }
      );
      const data = await r.json();
      res.json({ results: data.results || [], raw: data });
    } catch (e: any) {
      res.status(502).json({ error: e?.message || 'Scrappa failed' });
    }
  });

  app.post('/api/tavily', async (req, res) => {
    const { query, searchDepth = 'basic', topic = 'general', domain } = req.body || {};
    if (!query) return res.status(400).json({ error: 'Missing query' });
    if (!process.env.TAVILY_API_KEY) {
      return res.status(400).json({ error: 'مفتاح TAVILY_API_KEY غير مضبوط في الخادم' });
    }
    try {
      const r = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query,
          search_depth: searchDepth,
          topic,
          include_domains: domain ? [domain] : undefined,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const json: any = await r.json();
      res.json({ answer: json.answer, images: json.images || [], results: json.results || [], raw: json });
    } catch (e: any) {
      res.status(502).json({ error: e?.message || 'Tavily error' });
    }
  });

  app.post('/api/tavily-extract', async (req, res) => {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: 'Missing url' });
    try {
      const safe = await validateSafeExternalUrl(url);
      if (!process.env.TAVILY_API_KEY) {
        const html = await (await fetch(safe.toString(), { headers: { 'User-Agent': DESKTOP_UA } })).text();
        return res.json({
          results: [{ url: safe.toString(), raw_content: html.replace(/<[^>]+>/g, ' ').slice(0, 6000) }],
        });
      }
      const r = await fetch('https://api.tavily.com/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, urls: [safe.toString()] }),
      });
      res.json(await r.json());
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Extract error' });
    }
  });

  app.post('/api/tavily-map', async (req, res) => {
    const { url, instructions } = req.body || {};
    if (!url) return res.status(400).json({ error: 'Missing url' });
    if (!process.env.TAVILY_API_KEY) {
      return res.status(400).json({ error: 'مفتاح TAVILY_API_KEY غير مضبوط' });
    }
    try {
      const safe = await validateSafeExternalUrl(url);
      const r = await fetch('https://api.tavily.com/map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, url: safe.toString(), instructions }),
      });
      res.json(await r.json());
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'Map error' });
    }
  });

  app.post('/api/serpapi', async (req, res) => {
    const { query, engine = 'google', cc = 'US' } = req.body || {};
    if (!query) return res.status(400).json({ error: 'Missing query' });
    if (process.env.SERPER_API_KEY && !process.env.SERPAPI_KEY) {
      try {
        const ep = engine === 'youtube' ? 'videos' : engine === 'google_news' ? 'news' : 'search';
        const r = await fetch(`https://google.serper.dev/${ep}`, {
          method: 'POST',
          headers: {
            'X-API-KEY': process.env.SERPER_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q: query, num: 10, gl: String(cc || 'us').toLowerCase() }),
          signal: AbortSignal.timeout(5000),
        });
        const data: any = await r.json();
        const rawList = data.organic || data.news || data.videos || [];
        return res.json({
          raw: {
            ...data,
            organic_results: rawList.map((it: any, i: number) => ({
              position: it.position || i + 1,
              title: it.title,
              link: it.link,
              displayed_link: it.link,
              snippet: it.snippet || it.channel || '',
            })),
          },
        });
      } catch (e: any) {
        return res.status(502).json({ error: e?.message || 'Serper search error' });
      }
    }
    if (!process.env.SERPAPI_KEY) {
      return res.status(400).json({ error: 'مفتاح SERPAPI_KEY غير مضبوط' });
    }
    try {
      const r = await fetch(
        `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&engine=${encodeURIComponent(engine)}&gl=${encodeURIComponent(cc)}&api_key=${encodeURIComponent(process.env.SERPAPI_KEY)}`
      );
      res.json({ raw: await r.json() });
    } catch (e: any) {
      res.status(502).json({ error: e?.message || 'SerpApi error' });
    }
  });

  app.get('/api/ai/credits-status', (req, res) => {
    const credits = getAiCreditsSnapshot(req);
    return res.json({
      ok: true,
      credits,
      cooldowns: {
        hydrogen: isModelOnQuotaCooldown('gemini-4-hydrogen'),
        flashLite: isModelOnQuotaCooldown('gemini-3.5-flash-lite'),
      },
    });
  });

  // 8. Astravex AI Assistant (Screen-Aware Live Sight + Interactive Circle Guide Coach + Full Control)
  app.post('/api/assistant/chat', async (req, res) => {
    const uiLang = String(req.body?.uiLanguage || req.body?.language || 'ar').toLowerCase();
    const isArUi = uiLang === 'ar';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: isArUi
          ? 'خدمة المساعد الذكي تتطلب توفر مفتاح GEMINI_API_KEY على الخادم.'
          : 'Assistant requires GEMINI_API_KEY configured on the server.',
      });
    }
    const creditCheck = consumeAiCredits(req, 1);
    if (!creditCheck.allowed) {
      return res.status(429).json({
        isQuotaExceeded: true,
        credits: creditCheck,
        error: isArUi
          ? `تم الوصول للحد الأقصى من رصيد الذكاء الاصطناعي (${creditCheck.max} رصيد في النافذة الحالية). حاول بعد قليل.`
          : `Net Credits cap reached (${creditCheck.max} credits per window). Please try again shortly.`,
      });
    }

    try {
      const {
        message,
        history = [],
        browserState = {},
        pageContext = null,
        screenSnapshot = null,
        guideModePreference = 'coach',
        highThinking = false,
      } = req.body || {};

      const cleanMessage = String(message ?? (req.body as any)?.prompt ?? '').trim();
      if (!cleanMessage) {
        return res.status(400).json({ error: 'يرجى كتابة سؤالك أو طلبك للمساعد.' });
      }

      const nowDate = new Date();
      const todayIso = nowDate.toISOString().slice(0, 10);
      const todayAr = nowDate.toLocaleDateString('ar-SA-u-ca-gregory', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const todayEn = nowDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });
      const systemInstruction = `أنت المساعد الذكي المدمج داخل متصفح Astravex (Astravex AI Live Screen Coach).
التاريخ الحالي الدقيق اليوم هو: ${todayAr} (${todayEn} | ${todayIso}). استخدم هذا اليوم والتاريخ حرفياً ولا تخمن يوماً مختلفاً أبداً. اعتمد على نتائج البحث الحي المرفقة أو أداة البحث عند السؤال عن أي أحداث أو أسعار أو إصدارات أو أخبار جديدة.
لديك **رؤية مباشرة للشاشة** تعرف من خلالها أين يتواجد المستخدم الآن، ما الموقع المفتوح، ما التبويبات المفتوحة، آخر ما فعله المستخدم، وما الأزرار الظاهرة أمامه حالياً.

قواعد السلوك والتعلّم التفاعلي (مهم جداً):
1. **الرؤية الحية**: راجع \`screenSnapshot\` و\`browserState\` و\`pageContext\` جيداً قبل الرد. إذا سألك المستخدم "أنا فين؟" أو "شايف إيه؟" أو سأل عن محتوى أو أزرار داخل الموقع المفتوح، أخبره بدقة باسم الموقع/الصفحة الحالية، عناوين الأقسام أو الروابط الظاهرة أمامه، أو التبويبات المفتوحة.
2. **وضع التعلّم التفاعلي بالدائرة (\`guideModePreference === "coach"\`) — وهو الوضع الافتراضي الحالي: \`${guideModePreference}\`**:
   - عندما يطلب المستخدم أي ميزة أو إجراء في المتصفح له زر واضح على الشاشة (مثل: تفعيل VPN، تشغيل درع الحماية، إخفاء الخلفية، الوضع الليلي/النهاري، حفظ التبويب، فتح الإعدادات، مكتبة الفيديوهات، الألعاب 3D، الإضافات، المفضلة، السجل، التنزيلات، تقسيم الشاشة، وضع القراءة، البحث، أو لوحة Ctrl+K):
   - **لا تقم بالتنفيذ الصامت وتقول "تم وخلاص"!** اترك \`actions\` فارغة \`[]\`، وضع تلك الأوامر في \`fallbackActions\` (اختيارياً لتوفير زر "نفّذ عني الآن")، وأنشئ خطوات تفاعلية واضحة في \`guideSteps\`!
   - في \`guideSteps\`: حدد للمستخدم بالضبط أين يضغط باستخدام \`targetId\` من الكتالوج أدناه بالترتيب الصحيح، وحدد \`actionType\`:
     * \`"click"\`: للضغط على زر.
     * \`"scroll_down"\` أو \`"scroll_up"\`: إذا كان المستخدم يحتاج السحب للأسفل/الأعلى لرؤية قسم أو استعراض صفحة طويلة (مثلاً في الإعدادات استخدم خطوة \`targetId: "page-scroll", actionType: "scroll_down"\` أو \`targetId: "settings-vpn-section", actionType: "scroll_down"\` ثم اضغط الزر!).
     * \`"type"\`: للكتابة داخل حقل (مع \`requireInput: true\`).
3. **متى تنفذ تلقائياً في \`actions\` بدون انتظار؟**
   - **إلزامي دائماً عند طلب البرمجة أو البناء (\`build_project\`)**: إذا طلب المستخدم بناء أو تصميم أو برمجة أو إنشاء أو تعديل موقع ويب، متجر، لعبة، لوحة تحكم، تطبيق، أو كود برمجي (بصرف النظر عن كون الوضع \`coach\` أو \`auto\`)، **ممنوع** أن ترد بكلام فقط مثل "سأبني لك" أو "انتظر قليلاً" أو خطوات دليل فارغة! يجب فوراً وضع أمر \`{ type: "build_project", value: "<وصف هندسي تفصيلي كامل لما طلبه المستخدم مع النشر برابط URL>", label: "أمر تشغيل وكيل Gemini 4 Hydrogen لبدء البرمجة والبناء الآن" }\` داخل \`actions\` ليقوم المتصفح فوراً بفتح استوديو البرمجة وإجبار الوكيل على البدء بكتابة الملفات ونشرها!
   - وكذلك إذا كان \`guideModePreference === "auto"\`، OR إذا طلب المستخدم صراحةً التنفيذ بدلاً عنه بكلمات مثل: ("نفّذها لوحدك"، "سوّها عني"، "بدون خطوات"، "نفّذ الآن تلقائياً")، OR إذا كان تعديلاً برمجياً لا يملك زراً مباشراً واحداً (مثل: \`update_account_name\`, \`update_backup_email\`, \`sync_account_now\`, \`set_font_scale\`, \`set_display_scale\`).
4. إذا كان السؤال عاماً أو دردشة أو شرحاً لمعلومة أو تلخيص الصفحة الحالية، اترك \`actions: []\` و\`guideSteps: []\` وقدم إجابة ممتازة ومفهومة.
5. تحدث دائماً بنفس لغة المستخدم (العربية افتراضياً). لا تخترع أي \`targetId\` غير موجود في الكتالوج أدناه.

كتالوج معرفات الأزرار والعناصر الحقيقية على الشاشة (\`targetId\` لـ \`guideSteps\`):
[الشريط العلوي — ظاهر دائماً]:
- "btn-home": زر شعار Astravex (العودة للرئيسية)
- "workspaces-bar": شريط تبديل مساحات العمل (عام، عمل، ألعاب، دراسة، برمجة)
- "btn-new-tab": زر + لفتح تبويب جديد
- "btn-save-tab": زر "حفظ" لحفظ التبويب الحالي مع كل ما فيه وفتح تبويب جديد جاهز
- "btn-back": زر الرجوع للخلف
- "btn-forward": زر التقدم للأمام
- "btn-reload": زر تحديث الصفحة
- "btn-bookmarks-bar": زر إظهار/إخفاء شريط المفضلة
- "btn-site-info": زر إعدادات ومعلومات الصفحة والأمان (يسار شريط العنوان)
- "omnibox-input": شريط العنوان والبحث العلوي (ضع requireInput: true, actionType: "type")
- "btn-reader-mode": زر "قراءة" لوضع القراءة المريح بدون إعلانات (يظهر في مواقع الويب فقط)
- "btn-find-page": زر البحث داخل الصفحة (Ctrl+F)
- "btn-zoom": زر نسبة التكبير Zoom
- "btn-bookmark-star": زر النجمة لحفظ الصفحة في المفضلة
- "btn-voice-search": زر الميكروفون للبحث الصوتي
- "btn-shield": زر درع الحماية (فوق بجانب شريط العنوان) — الضغط عليه يفتح قائمة الدرع ثم الخطوة التالية "shield-toggle-switch"
- "shield-toggle-switch": زر تشغيل/إيقاف درع الحماية وحظر الإعلانات (داخل قائمة الدرع)
- "btn-power-tools": زر الأدوات الخارقة (الملاحظات، أصوات التركيز، QR، محدد السرعة)
- "btn-webcore-perf": زر محرك الأداء وتسريع الويب (WebCore Perf)
- "btn-assistant": زر فتح/إغلاق المساعد الذكي
- "btn-plugins": زر الإضافات ومتجر الإضافات
- "btn-downloads": زر التنزيلات ومدير التحميلات
- "btn-theme-toggle": زر تبديل الوضع الليلي والنهاري (الشمس/الهلال)
- "btn-account-login": زر تسجيل الدخول / الحساب في الشريط العلوي (عند توفره على نسخة الويب)
- "btn-main-menu": زر القائمة الرئيسية (☰ / 3 أشرطة) — الضغط عليه يفتح القائمة وبداخلها:
  - "menu-desktop-mode": التبديل بين وضع الكمبيوتر والهاتف (Desktop / Mobile Mode)
  - "menu-game-mode": وضع الألعاب (Game Mode) لتسريع الألعاب وتقليل الاستهلاك — مهم جداً! لا تقل للمستخدم ابحث عن وضع الألعاب في شريط العنوان، بل دلّه على "btn-main-menu" ثم "menu-game-mode"!
  - "menu-default-browser": تعيين Astravex كمتصفح افتراضي على النظام
  - "menu-split-view": تقسيم الشاشة لنافذتين
  - "menu-plugins": الإضافات (Plugins)
  - "menu-bookmarks": المفضلة
  - "menu-history": سجل التصفح
  - "menu-downloads": التنزيلات
  - "menu-games": ألعاب 3D بدون نت
  - "menu-videos": مكتبة الفيديوهات
  - "menu-flags": التجارب والميزات المتقدمة (Flags)
  - "menu-code-studio": استوديو البرمجة (Code Studio)
  - "menu-theme-store": متجر 1080+ ثيم
  - "menu-settings": الإعدادات

[أزرار التمرير والسحب — تعمل في أي صفحة طويلة]:
- "page-scroll": لإرشاد المستخدم للسحب للأسفل أو الأعلى (ضع actionType: "scroll_down" أو "scroll_up")

[أزرار الصفحة الرئيسية — ظاهرة فقط إذا كان \`currentTabMode === "home"\`]:
- "home-search-input": مربع البحث الكبير في الرئيسية (ضع requireInput: true, actionType: "type")
- "home-search-submit": زر بحث في الرئيسية
- "home-shortcut-videos": اختصار مكتبة الفيديوهات
- "home-shortcut-code": اختصار محرر الأكواد C++
- "home-shortcut-downloads": اختصار التنزيلات
- "home-shortcut-plugins": اختصار الإضافات
- "home-shortcut-settings": اختصار الإعدادات
- "home-btn-focus-sounds": زر أصوات التركيز
- "home-btn-notes": زر الملاحظات وأداء GX
- "home-btn-games": زر ألعاب 3D
- "home-btn-hide-wallpaper": زر إخفاء/إظهار الخلفية مباشرة من الرئيسية

[أزرار صفحة الإعدادات — ظاهرة فقط إذا كان \`currentTabMode === "settings"\`]:
- "settings-account-section": قسم خزنة وحساب Astravex (أسفل قليلاً — استخدم معها scroll_down إن احتاج سحب)
- "settings-toggle-wallpaper": زر إخفاء/إظهار الخلفية بالكامل في الإعدادات
- "settings-firebase-login-btn": زر تسجيل الدخول عبر Firebase (بأسفل الإعدادات — دل المستخدم أولاً بـ scroll_down للوصول إليه ثم click)
- "settings-vpn-section": قسم إعدادات VPN أسفل صفحة الإعدادات

(ملاحظة ذكية: إذا أراد المستخدم ميزة أسفل صفحة الإعدادات مثل تسجيل الدخول من الإعدادات أو الخلفية، أضف خطوة بـ actionType: "scroll_down" لتظهر له أسهم السحب لتحت حتى يتعلم أين يجدها!)

أنواع الأوامر المتاحة في actions و fallbackActions:
- set_dark_mode: value = "dark" | "light"
- set_theme_preset: value = "indigo" | "cyan" | "emerald" | "crimson" | "amber" | "midnight" | "dark" | "oled_black" | "gaming_rgb" | "minimal" | "cyberpunk" | "nature"
- reset_top_theme: value = "reset"
- set_vpn: value = "on" | "off", secondaryValue = اختياري ("auto"|"de"|"nl"|"us"|"jp"|"uk")
- set_vpn_tier: value = "free" | "pro"
- set_shield: value = "on" | "off"
- set_game_mode: value = "on" | "off"
- set_memory_saver: value = "off" | "balanced" | "maximum"
- sleep_idle_tabs: value = "now"
- set_desktop_mode: value = "pc" | "mobile"
- set_split_view: value = "on" | "off"
- set_big_screen_mode: value = "on" | "off"
- set_low_power_motion: value = "on" | "off"
- set_font_scale: value = رقم من "75" إلى "175" أو "auto"
- set_display_scale: value = رقم من "60" إلى "200" أو "auto"
- set_bookmarks_bar: value = "on" | "off"
- set_devtools: value = "on" | "off"
- set_language: value = "ar" | "en" | "fr" | "es" | "de" | "tr" | "ru"
- open_section: value = "home" | "settings" | "videos" | "games" | "cloud_gaming" | "bookmarks" | "history" | "downloads" | "plugins" | "chrome_store" | "code" | "flags" | "news"
- open_url: value = رابط كامل يبدأ بـ https:// (مثل https://astravex.login.com أو https://astravex.cods)
- google_search: value = نص البحث, secondaryValue = اختياري ("all"|"images"|"videos"|"news")
- new_tab: value = "new"
- close_current_tab: value = "close"
- reload_page: value = "reload"
- go_back: value = "back"
- go_forward: value = "forward"
- bookmark_current_page: value = "toggle"
- clear_history: value = "clear"
- update_account_name: value = الاسم الجديد للحساب
- update_backup_email: value = البريد الاحتياطي الجديد
- regenerate_recovery_code: value = "regenerate"
- sync_account_now: value = "now"
- open_account_settings: value = "account"
- sign_in_google: value = "login"
- logout_account: value = "logout"
- open_command_palette: value = "open"
- open_reader_mode: value = "open"
- switch_workspace: value = "general" | "work" | "gaming" | "study" | "dev"
- open_power_tools: value = "notes" | "focus" | "limiter" | "qr" | "snippets"
- toggle_focus_sound: value = "rain" | "waterfall" | "brown" | "ocean" | "focus432" | "off"
- toggle_wallpaper: value = "none" | "show"
- build_project: value = الوصف التفصيلي الكامل للموقع/التطبيق/اللعبة/الكود المطلوب بناؤه ونشره في CodeStudio فوراً (يشغل وكيل Gemini 4 Hydrogen أوتوماتيكياً للعمل وبناء الملفات!)

الحالة الحالية للمتصفح والحساب:
${JSON.stringify(browserState, null, 2)}
${screenSnapshot ? `\nرؤية الشاشة المباشرة والنشاط الحي (Live Screen Snapshot):\n${JSON.stringify(screenSnapshot, null, 2).slice(0, 4500)}` : ''}
${pageContext ? `\nمحتوى الصفحة المفتوحة حالياً:\n${String(pageContext).slice(0, 3500)}` : ''}`;

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-10)
            .filter((m: any) => m && typeof m.content === 'string' && m.content.trim())
            .map((m: any) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: String(m.content).slice(0, 2000) }],
            }))
        : [];

      const contents = [
        ...safeHistory,
        { role: 'user', parts: [{ text: cleanMessage.slice(0, 4000) }] },
      ];

      const actionItemSchema = {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            description: 'نوع الأمر من القائمة المعتمدة فقط.',
          },
          value: {
            type: Type.STRING,
            description: 'القيمة الرئيسية للأمر.',
          },
          secondaryValue: {
            type: Type.STRING,
            description: 'قيمة إضافية اختيارية مثل منطقة VPN أو تبويب بحث Google.',
          },
          label: {
            type: Type.STRING,
            description: 'نص عربي قصير للتأكيد مثل: تم تفعيل VPN.',
          },
        },
        required: ['type', 'value', 'label'],
      };

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description:
              'الرد الكامل والمفيد للمستخدم (يدعم Markdown). في وضع التعلّم يشرح الخطوات ببساطة ويذكر أن الدائرة التفاعلية حددت له المكان على الشاشة.',
          },
          guideSteps: {
            type: Type.ARRAY,
            description:
              'خطوات الدليل التفاعلي بالدائرة والأسهم على الشاشة. تُستخدم في وضع التعلّم لتوجيه المستخدم خطوة بخطوة.',
            items: {
              type: Type.OBJECT,
              properties: {
                targetId: {
                  type: Type.STRING,
                  description: 'معرف الزر الحقيقي من كتالوج data-ax-guide فقط أو "page-scroll".',
                },
                title: {
                  type: Type.STRING,
                  description: 'عنوان قصير للخطوة مثل: اضغط على زر VPN أو اسحب للأسفل.',
                },
                instruction: {
                  type: Type.STRING,
                  description: 'شرح بسيط للمستخدم أين يضغط أو كيف يسحب وماذا سيفعل هذا الزر.',
                },
                hint: {
                  type: Type.STRING,
                  description: 'نصيحة إضافية اختيارية قصيرة للمبتدئ.',
                },
                requireInput: {
                  type: Type.BOOLEAN,
                  description: 'true فقط إذا كانت الخطوة تطلب الكتابة داخل حقل مثل omnibox-input.',
                },
                actionType: {
                  type: Type.STRING,
                  description: 'نوع الحركة: click | scroll_down | scroll_up | type | hover',
                },
              },
              required: ['targetId', 'title', 'instruction'],
            },
          },
          actions: {
            type: Type.ARRAY,
            description: 'الأوامر المطلوب تنفيذها فوراً الآن (تُترك فارغة عند استخدام guideSteps في وضع التعلّم إلا إذا طلب المستخدم التنفيذ التلقائي أو كان الوضع auto).',
            items: actionItemSchema,
          },
          fallbackActions: {
            type: Type.ARRAY,
            description: 'نفس الأوامر كخيار احتياطي إذا ضغط المستخدم على زر "نفّذ عني الآن" من بطاقة الخطوات.',
            items: actionItemSchema,
          },
          followUpSuggestions: {
            type: Type.ARRAY,
            description: 'اقتراحان أو 3 اقتراحات قصيرة ومفيدة للمستخدم للمتابعة.',
            items: { type: Type.STRING },
          },
        },
        required: ['reply', 'guideSteps', 'actions', 'fallbackActions', 'followUpSuggestions'],
      };

      const isFallbackEligibleErr = (err: any) =>
        /429|RESOURCE_EXHAUSTED|quota|503|UNAVAILABLE|high demand|overloaded|500|INTERNAL|ETIMEDOUT|ECONNRESET|timeout|timed out/i.test(
          String(err?.message || err?.code || '')
        );

      const interactionSteps = buildInteractionStepsFromContents(contents);
      const interactionJsonFormat = {
        type: 'text',
        mime_type: 'application/json',
        schema: toInteractionJsonSchema(responseSchema),
      };

      const isLikelyBrowserControl =
        /(?:ابن[ِِي]?|اصنع|صمم|برمج|انش[ئأ]|سوي|اعمل|اكتب|عد[ّ]?ل|طو[ّ]?ر).*(?:موقع|متجر|صفحة|تطبيق|لعبة|لوحة|داشبورد|برنامج|كود|مشروع|ملف|html|css|js|c\+\+|python)/i.test(
          cleanMessage
        ) ||
        /(?:build|create|design|code|make|write|develop).*(?:site|website|store|shop|app|game|dashboard|project|html|code)/i.test(
          cleanMessage
        ) ||
        /(?:شغل|تشغيل|اطفئ|ايقاف|إيقاف|فعل|تفعيل|افتح|فتح|اغلق|إغلاق|حول|حوّل|غير|غيّر|ضبط|وين|أين|اين|كيف.*(?:افعل|اشغل|افتح|احذف|احفظ|اغير|اضبط)|vpn|shield|درع|حماية|حمايه|إعلانات|اعلانات|ثيم|theme|dark|light|وضع\s*(?:ليلي|داكن|نهاري|فاتح|الألعاب|الالعاب|القراءة)|game\s*mode|reader|split|تقسيم|تبويب|مفضلة|سجل|تنزيل|إعدادات|اعدادات|فيديوهات|ألعاب|العاب|3d|إضافات|اضافات|خلفية|wallpaper|حساب|تسجيل\s*الدخول|sync|مزامنة|zoom|تكبير|حجم\s*الخط|بحث\s*في\s*google|youtube|يوتيوب)/i.test(
          cleanMessage
        );

      const groundedSources: Array<{ title: string; url: string }> = [];
      const seenSourceUrls = new Set<string>();
      const pushCitationsFromInteraction = (interaction: any) => {
        for (const step of interaction?.steps ?? []) {
          if (step?.type === 'model_output') {
            for (const block of step?.content ?? []) {
              if (block?.type === 'text') {
                for (const ann of block?.annotations ?? []) {
                  if (ann?.type === 'url_citation' && ann?.url && !seenSourceUrls.has(ann.url)) {
                    seenSourceUrls.add(ann.url);
                    groundedSources.push({
                      url: String(ann.url),
                      title: String(ann.title || ann.url).slice(0, 120),
                    });
                  }
                }
              }
            }
          }
        }
      };

      const callModelWithRetry = async (
        model: string,
        withThinking: boolean,
        mode: 'interaction' | 'interaction_search' | 'generate'
      ): Promise<{ text: string; modelVersion: string }> => {
        const timeoutMs =
          model === 'gemini-helium' ? 38_000 : model === 'gemini-4-hydrogen' ? 35_000 : 28_000;
        const callCtrl = new AbortController();
        if (mode === 'interaction_search') {
          const searchSys = `${systemInstruction}\n\nملاحظة مهمة للإجابة الآن: أجب كنص Markdown واضح ومختصر ومباشر ودقيق بدون JSON، واستفد من نتائج البحث الحي على الويب (Google Search) لإعطاء أحدث المعلومات الحقيقية.`;
          const interaction = await withAiTimeout(
            (ai.interactions as any).create(
              {
                model,
                input: interactionSteps,
                system_instruction: searchSys,
                tools: [{ type: 'google_search' }],
                generation_config: { thinking_level: highThinking ? 'high' : 'low' },
                store: false,
              },
              { maxRetries: 0, timeout: timeoutMs, signal: callCtrl.signal }
            ),
            timeoutMs,
            model,
            callCtrl
          );
          pushCitationsFromInteraction(interaction);
          const outText = String((interaction as any)?.output_text || extractInteractionText(interaction) || '').trim();
          return {
            text: outText,
            modelVersion: String((interaction as any)?.model || model),
          };
        }
        if (mode === 'interaction') {
          const interaction = await withAiTimeout(
            (ai.interactions as any).create(
              {
                model,
                input: interactionSteps,
                system_instruction: systemInstruction,
                response_format: interactionJsonFormat,
                ...(withThinking
                  ? { generation_config: { thinking_level: highThinking ? 'high' : 'low' } }
                  : model === 'gemini-3.5-flash-lite'
                  ? { generation_config: { thinking_level: 'minimal' } }
                  : { generation_config: { thinking_level: 'low' } }),
                store: false,
              },
              { maxRetries: 0, timeout: timeoutMs, signal: callCtrl.signal }
            ),
            timeoutMs,
            model,
            callCtrl
          );
          pushCitationsFromInteraction(interaction);
          return {
            text: String((interaction as any)?.output_text || extractInteractionText(interaction) || '').trim(),
            modelVersion: String((interaction as any)?.model || model),
          };
        }
        const config: Record<string, any> = {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
          abortSignal: callCtrl.signal,
          httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
        };
        if (withThinking) {
          config.thinkingConfig = {
            thinkingLevel: highThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
          };
        }
        const r = await withAiTimeout(ai.models.generateContent({ model, contents, config }), timeoutMs, model, callCtrl);
        return { text: (r.text || '').trim(), modelVersion: String(r.modelVersion || model) };
      };

      let response: { text: string; modelVersion: string } | null = null;
      let lastErr: any = null;
      const heliumDown =
        isModelOnOverloadCooldown('gemini-helium') || isModelOnQuotaCooldown('gemini-helium');

      // Live server-side web search grounding whenever asking current/general questions and native search tool is unavailable/cooldown
      if (!isLikelyBrowserControl && cleanMessage.length >= 4) {
        try {
          const liveSearch = await Promise.race([
            runOpenMultiSearch(cleanMessage),
            new Promise<null>((r) => setTimeout(() => r(null), 5000)),
          ]);
          if (liveSearch) {
            const topHits = [
              ...(liveSearch.serper || []),
              ...(liveSearch.duckduckgo || []),
              ...(liveSearch.wikipedia || []),
              ...(liveSearch.github || []),
              ...(liveSearch.hackernews || []),
            ]
              .filter((x: any) => x?.url && /^https?:\/\//i.test(String(x.url)))
              .slice(0, 6);
            if (topHits.length > 0) {
              for (const hit of topHits) {
                const hitUrl = String(hit.url);
                if (!seenSourceUrls.has(hitUrl)) {
                  seenSourceUrls.add(hitUrl);
                  groundedSources.push({
                    url: hitUrl,
                    title: String(hit.title || hitUrl).slice(0, 120),
                  });
                }
              }
              const searchDigest = topHits
                .map(
                  (hit: any, i: number) =>
                    `${i + 1}. ${String(hit.title || '')} — ${String(hit.url)}\n   ${String(hit.snippet || '').slice(0, 220)}`
                )
                .join('\n');
              const groundingNote = `\n\n[نتائج بحث حي مباشرة من الويب الآن (${todayIso}) — استند إليها لإعطاء إجابة دقيقة ومحدثة]:\n${searchDigest}`;
              const lastUserStep = [...interactionSteps].reverse().find((s: any) => s?.role === 'user');
              if (lastUserStep && Array.isArray(lastUserStep.content)) {
                lastUserStep.content.push({ type: 'text', text: groundingNote });
              }
              const lastContent = [...contents].reverse().find((c: any) => c?.role === 'user');
              if (lastContent && Array.isArray(lastContent.parts)) {
                lastContent.parts.push({ text: groundingNote });
              }
            }
          }
        } catch {}
      }

      const attempts: Array<{
        model: string;
        withThinking: boolean;
        mode: 'interaction' | 'interaction_search' | 'generate';
        waitMs: number;
      }> = !isLikelyBrowserControl
        ? heliumDown
          ? [
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 0 },
            ]
          : [
              { model: 'gemini-helium', withThinking: highThinking, mode: 'interaction_search', waitMs: 150 },
              { model: 'gemini-helium', withThinking: false, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 0 },
            ]
        : [
            { model: 'gemini-helium', withThinking: highThinking, mode: 'interaction', waitMs: 150 },
            { model: 'gemini-4-hydrogen', withThinking: highThinking, mode: 'interaction', waitMs: 150 },
            { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
            { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 0 },
          ];

      for (let idx = 0; idx < attempts.length; idx++) {
        const attempt = attempts[idx];
        const isLast = idx === attempts.length - 1;
        if (!isLast && (isModelOnQuotaCooldown(attempt.model) || isModelOnOverloadCooldown(attempt.model))) continue;
        try {
          response = await callModelWithRetry(attempt.model, attempt.withThinking, attempt.mode);
          if (response.text) break;
        } catch (err: any) {
          lastErr = err;
          const errStr = String(err?.message || '');
          if (isQuotaError(err)) {
            markModelQuotaCooldown(attempt.model, errStr);
            continue;
          }
          if (isOverloadError(err)) {
            markModelOverloadCooldown(attempt.model, 60_000);
          } else if (!isFallbackEligibleErr(err)) {
            if (!((attempt.mode === 'interaction' || attempt.mode === 'interaction_search') && !isLast)) break;
          }
          if (!isLast && attempt.waitMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, attempt.waitMs));
          }
        }
      }
      if (!response) throw lastErr || new Error(isArUi ? 'تعذر الاتصال بالمساعد الذكي حالياً' : 'Assistant is temporarily unavailable');

      const rawText = (response.text || '').trim();
      let parsed: {
        reply?: string;
        guideSteps?: Array<{
          targetId: string;
          title: string;
          instruction: string;
          hint?: string;
          requireInput?: boolean;
          actionType?: 'click' | 'scroll_down' | 'scroll_up' | 'type' | 'hover';
        }>;
        actions?: Array<{ type: string; value: string; secondaryValue?: string; label: string }>;
        fallbackActions?: Array<{ type: string; value: string; secondaryValue?: string; label: string }>;
        followUpSuggestions?: string[];
      } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          reply: rawText || 'أهلاً بك! كيف يمكنني مساعدتك اليوم؟',
          guideSteps: [],
          actions: [],
          fallbackActions: [],
          followUpSuggestions: [],
        };
      }

      const validGuideSteps = Array.isArray(parsed.guideSteps)
        ? parsed.guideSteps
            .filter((s) => s && typeof s.targetId === 'string' && s.targetId.trim() && typeof s.instruction === 'string')
            .slice(0, 6)
        : [];

      let finalActions = Array.isArray(parsed.actions) ? parsed.actions.slice(0, 8) : [];
      const looksLikeBuildRequest =
        /(?:ابن[ِِي]?|اصنع|صمم|برمج|انش[ئأ]|سوي|اعمل|اكتب|عد[ّ]?ل|طو[ّ]?ر).*(?:موقع|متجر|صفحة|تطبيق|لعبة|لوحة|داشبورد|برنامج|كود|مشروع|ملف|html|css|js|c\+\+|python)/i.test(
          cleanMessage
        ) ||
        /(?:build|create|design|code|make|write|develop).*(?:site|website|store|shop|app|game|dashboard|project|html|code)/i.test(
          cleanMessage
        );
      if (looksLikeBuildRequest && !finalActions.some((a) => a?.type === 'build_project')) {
        finalActions = [
          {
            type: 'build_project',
            value: cleanMessage,
            label: 'تشغيل وكيل CodeStudio AI لبدء البناء الفوري',
          },
          ...finalActions.filter((a) => a?.type !== 'open_section'),
        ].slice(0, 8);
      }

      let finalReply = String(
        parsed.reply || (isArUi ? 'تم الاستلام! كيف يمكنني مساعدتك أكثر؟' : 'Got it! How else can I help you?')
      );
      let finalGuideSteps = looksLikeBuildRequest ? [] : validGuideSteps;
      let finalFallbackActions = Array.isArray(parsed.fallbackActions) ? parsed.fallbackActions.slice(0, 8) : [];

      if (!looksLikeBuildRequest && guideModePreference !== 'auto') {
        const q = cleanMessage.toLowerCase();
        const isHowToOrFeature =
          /(كيف|وين|أين|اين|فعل|تفعيل|شغل|تشغيل|افتح|فتح|اطفئ|ايقاف|إيقاف|حوّل|حول|غيّر|غير|ضبط|how|where|enable|turn on|turn off|toggle|open|switch|activate|set)/i.test(
            cleanMessage
          );
        const guideBadOrMissing =
          finalGuideSteps.length === 0 ||
          finalGuideSteps.some(
            (s) =>
              s.targetId === 'omnibox-input' ||
              s.targetId === 'btn-vpn' ||
              s.targetId === 'vpn-toggle-switch' ||
              s.targetId === 'btn-command-palette'
          );

        type CoachRule = {
          test: () => boolean;
          steps: Array<{
            targetId: string;
            title: string;
            instruction: string;
            hint?: string;
            actionType: 'click';
          }>;
          fallback: Array<{ type: string; value: string; label: string }>;
          reply: string;
          alwaysOverride?: boolean;
        };

        const openMenuStep = {
          targetId: 'btn-main-menu',
          title: isArUi ? 'افتح القائمة الرئيسية' : 'Open the Main Menu',
          instruction: isArUi
            ? 'اضغط على زر القائمة (3 أشرطة ☰) في أعلى شريط المتصفح.'
            : 'Click the main menu button (3 lines ☰) in the top toolbar.',
          actionType: 'click' as const,
        };

        const coachRules: CoachRule[] = [
          {
            test: () =>
              /(وضع\s*ال[أا]لعاب|وضع\s*العاب|مود\s*ال[أا]لعاب|تفعيل\s*الالعاب|game\s*mode|gaming\s*mode)/i.test(q),
            alwaysOverride: true,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-game-mode',
                title: isArUi ? 'فعّل وضع الألعاب' : 'Enable Game Mode',
                instruction: isArUi
                  ? 'اضغط على خيار "وضع الألعاب" لتسريع الألعاب وتقليل استهلاك الموارد.'
                  : 'Click "Game Mode" inside the menu to boost performance and reduce resource usage.',
                actionType: 'click',
              },
            ],
            fallback: [
              {
                type: 'set_game_mode',
                value: /ايقاف|إيقاف|اطف|تعطيل|off|disable/i.test(q) ? 'off' : 'on',
                label: isArUi ? 'تفعيل/إيقاف وضع الألعاب فوراً' : 'Toggle Game Mode now',
              },
            ],
            reply: isArUi
              ? 'لتفعيل وضع الألعاب: اضغط على زر القائمة (☰) في أعلى المتصفح، ثم اختر "وضع الألعاب". اتبع الدائرة المضيئة على الشاشة!'
              : 'To turn on Game Mode: click the 3-lines menu (☰) in the top toolbar, then click "Game Mode". Follow the highlighted guide!',
          },
          {
            test: () => /(درع|حماية|مانع\s*اعلانات|حظر\s*اعلانات|اعلانات|shield|ad\s*block|adblock)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              {
                targetId: 'btn-shield',
                title: isArUi ? 'افتح قائمة درع الحماية' : 'Open Shield Menu',
                instruction: isArUi
                  ? 'اضغط على أيقونة الدرع في الشريط العلوي بجانب شريط العنوان.'
                  : 'Click the Shield icon in the top toolbar next to the address bar.',
                actionType: 'click',
              },
              {
                targetId: 'shield-toggle-switch',
                title: isArUi ? 'شغّل أو أوقف الدرع' : 'Toggle Shield Protection',
                instruction: isArUi
                  ? 'اضغط على زر التبديل داخل قائمة الدرع لتشغيل أو إيقاف حظر الإعلانات.'
                  : 'Click the toggle switch inside the Shield menu to turn ad blocking on or off.',
                actionType: 'click',
              },
            ],
            fallback: [
              {
                type: 'set_shield',
                value: /ايقاف|إيقاف|اطف|تعطيل|off|disable/i.test(q) ? 'off' : 'on',
                label: isArUi ? 'تبديل درع الحماية الآن' : 'Toggle Shield now',
              },
            ],
            reply: isArUi
              ? 'لتشغيل أو إيقاف درع الحماية: اضغط على زر الدرع في أعلى المتصفح، ثم بدّل زر التشغيل داخل القائمة.'
              : 'To toggle Astravex Shield: click the Shield icon in the top toolbar, then flip the toggle inside the menu.',
          },
          {
            test: () => /(متصفح\s*افتراضي|جعله\s*افتراضي|تعيين.*افتراضي|default\s*browser)/i.test(q),
            alwaysOverride: true,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-default-browser',
                title: isArUi ? 'تعيين كمتصفح افتراضي' : 'Set as Default Browser',
                instruction: isArUi
                  ? 'اضغط على "تعيين كمتصفح افتراضي" لفتح إعدادات التطبيقات الافتراضية.'
                  : 'Click "Set as Default Browser" to open system default app settings.',
                actionType: 'click',
              },
            ],
            fallback: [],
            reply: isArUi
              ? 'لتعيين Astravex كمتصفح افتراضي: افتح القائمة (☰) في الأعلى، ثم اضغط على "تعيين كمتصفح افتراضي".'
              : 'To set Astravex as default: open the 3-lines menu (☰) at the top, then click "Set as Default Browser".',
          },
          {
            test: () => /(تقسيم\s*الشاشة|نافذتين|split\s*view|split\s*screen)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-split-view',
                title: isArUi ? 'تفعيل تقسيم الشاشة' : 'Toggle Split View',
                instruction: isArUi
                  ? 'اضغط على خيار "تقسيم الشاشة" لعرض صفحتين جنباً إلى جنب.'
                  : 'Click "Split View" inside the menu to browse two tabs side by side.',
                actionType: 'click',
              },
            ],
            fallback: [
              {
                type: 'set_split_view',
                value: /ايقاف|إيقاف|اطف|off|disable/i.test(q) ? 'off' : 'on',
                label: isArUi ? 'تفعيل/إيقاف تقسيم الشاشة' : 'Toggle Split View',
              },
            ],
            reply: isArUi
              ? 'لتقسيم الشاشة: افتح القائمة (☰) ثم اختر "تقسيم الشاشة".'
              : 'To use Split View: open the 3-lines menu (☰) and click "Split View".',
          },
          {
            test: () => /(وضع\s*سطح\s*المكتب|وضع\s*الكمبيوتر|وضع\s*الهاتف|نسخة\s*الهاتف|desktop\s*mode|mobile\s*mode)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-desktop-mode',
                title: isArUi ? 'بدّل وضع العرض' : 'Switch Desktop / Mobile Mode',
                instruction: isArUi
                  ? 'اضغط على خيار وضع الكمبيوتر / الهاتف داخل القائمة.'
                  : 'Click the Desktop / Mobile Mode option inside the menu.',
                actionType: 'click',
              },
            ],
            fallback: [
              {
                type: 'set_desktop_mode',
                value: /هاتف|جوال|موبايل|mobile/i.test(q) ? 'mobile' : 'pc',
                label: isArUi ? 'تبديل وضع الكمبيوتر/الهاتف' : 'Switch Desktop/Mobile Mode',
              },
            ],
            reply: isArUi
              ? 'للتبديل بين وضع الكمبيوتر والهاتف: افتح القائمة (☰) واضغط على خيار وضع الكمبيوتر/الهاتف.'
              : 'To switch between Desktop and Mobile mode: open the 3-lines menu (☰) and click the Desktop/Mobile toggle.',
          },
          {
            test: () => /(تنزيلات|تحميلات|ملفات\s*محملة|downloads?)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              {
                targetId: 'btn-downloads',
                title: isArUi ? 'افتح التنزيلات' : 'Open Downloads',
                instruction: isArUi
                  ? 'اضغط على أيقونة التنزيلات في الشريط العلوي لعرض وإدارة ملفاتك.'
                  : 'Click the Downloads icon in the top toolbar to view and manage your downloads.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'downloads', label: isArUi ? 'فتح التنزيلات' : 'Open Downloads' }],
            reply: isArUi
              ? 'للوصول إلى مدير التنزيلات: اضغط على أيقونة السهم لأسفل في الشريط العلوي.'
              : 'To open the Downloads manager: click the Downloads icon in the top toolbar.',
          },
          {
            test: () => /(اضافات|إضافات|ملحقات|plugins?|extensions?)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              {
                targetId: 'btn-plugins',
                title: isArUi ? 'افتح الإضافات' : 'Open Plugins',
                instruction: isArUi
                  ? 'اضغط على أيقونة الإضافات في الشريط العلوي.'
                  : 'Click the Plugins icon in the top toolbar.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'plugins', label: isArUi ? 'فتح الإضافات' : 'Open Plugins' }],
            reply: isArUi
              ? 'لإدارة الإضافات: اضغط على أيقونة الإضافات في أعلى المتصفح.'
              : 'To manage plugins: click the Plugins icon in the top toolbar.',
          },
          {
            test: () => /(تجارب|فلاجز|flags?|ميزات\s*متقدمة)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-flags',
                title: isArUi ? 'افتح صفحة التجارب (Flags)' : 'Open Experiments (Flags)',
                instruction: isArUi
                  ? 'اضغط على "التجارب / Flags" داخل القائمة الرئيسية.'
                  : 'Click "Flags" inside the main menu.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'flags', label: isArUi ? 'فتح Flags' : 'Open Flags' }],
            reply: isArUi
              ? 'لفتح الميزات التجريبية (Flags): افتح القائمة (☰) ثم اضغط على خيار Flags.'
              : 'To open experimental Flags: open the 3-lines menu (☰) and click Flags.',
          },
          {
            test: () => /(وضع\s*ليلي|وضع\s*نهاري|وضع\s*داكن|وضع\s*فاتح|مظهر|dark\s*mode|light\s*mode)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              {
                targetId: 'btn-theme-toggle',
                title: isArUi ? 'بدّل المظهر' : 'Toggle Theme',
                instruction: isArUi
                  ? 'اضغط على أيقونة الشمس/الهلال في الشريط العلوي للتبديل بين الوضع الليلي والنهاري.'
                  : 'Click the Sun/Moon icon in the top toolbar to switch between dark and light mode.',
                actionType: 'click',
              },
            ],
            fallback: [
              {
                type: 'set_dark_mode',
                value: /نهار|فاتح|ابيض|أبيض|light/i.test(q) ? 'light' : 'dark',
                label: isArUi ? 'تبديل الوضع الليلي/النهاري' : 'Toggle Dark/Light Mode',
              },
            ],
            reply: isArUi
              ? 'للتبديل بين الوضع الليلي والنهاري: اضغط على أيقونة الشمس/الهلال في الشريط العلوي.'
              : 'To switch between dark and light mode: click the Sun/Moon icon in the top toolbar.',
          },
          {
            test: () => /(مفضلة|اشارات\s*مرجعية|bookmarks?)/i.test(q),
            alwaysOverride: isHowToOrFeature && !/(شريط|bar)/i.test(q),
            steps: [
              openMenuStep,
              {
                targetId: 'menu-bookmarks',
                title: isArUi ? 'افتح المفضلة' : 'Open Bookmarks',
                instruction: isArUi
                  ? 'اضغط على "المفضلة" داخل القائمة الرئيسية.'
                  : 'Click "Bookmarks" inside the main menu.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'bookmarks', label: isArUi ? 'فتح المفضلة' : 'Open Bookmarks' }],
            reply: isArUi
              ? 'لعرض المفضلة: افتح القائمة (☰) ثم اختر "المفضلة".'
              : 'To open Bookmarks: open the 3-lines menu (☰) and select "Bookmarks".',
          },
          {
            test: () => /(سجل|تاريخ\s*التصفح|history)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-history',
                title: isArUi ? 'افتح سجل التصفح' : 'Open History',
                instruction: isArUi
                  ? 'اضغط على "سجل التصفح" داخل القائمة الرئيسية.'
                  : 'Click "History" inside the main menu.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'history', label: isArUi ? 'فتح السجل' : 'Open History' }],
            reply: isArUi
              ? 'لفتح سجل التصفح: افتح القائمة (☰) ثم اختر "سجل التصفح".'
              : 'To view History: open the 3-lines menu (☰) and select "History".',
          },
          {
            test: () => /(اعدادات|إعدادات|تحديث\s*المتصفح|تحميل\s*المتصفح|تثبيت\s*المتصفح|settings?)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-settings',
                title: isArUi ? 'افتح الإعدادات' : 'Open Settings',
                instruction: isArUi
                  ? 'اضغط على "الإعدادات" داخل القائمة الرئيسية.'
                  : 'Click "Settings" inside the main menu.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'settings', label: isArUi ? 'فتح الإعدادات' : 'Open Settings' }],
            reply: isArUi
              ? 'لفتح الإعدادات: افتح القائمة (☰) ثم اضغط على "الإعدادات".'
              : 'To open Settings: open the 3-lines menu (☰) and click "Settings".',
          },
          {
            test: () => /(استوديو|برمجة|كود|code\s*studio)/i.test(q),
            alwaysOverride: isHowToOrFeature,
            steps: [
              openMenuStep,
              {
                targetId: 'menu-code-studio',
                title: isArUi ? 'افتح استوديو البرمجة' : 'Open Code Studio',
                instruction: isArUi
                  ? 'اضغط على "استوديو البرمجة" داخل القائمة الرئيسية.'
                  : 'Click "Code Studio" inside the main menu.',
                actionType: 'click',
              },
            ],
            fallback: [{ type: 'open_section', value: 'code', label: isArUi ? 'فتح استوديو البرمجة' : 'Open Code Studio' }],
            reply: isArUi
              ? 'لفتح استوديو البرمجة: افتح القائمة (☰) ثم اضغط على "استوديو البرمجة".'
              : 'To open Code Studio: open the 3-lines menu (☰) and click "Code Studio".',
          },
        ];

        const matchedRule = coachRules.find((r) => r.test() && (r.alwaysOverride || guideBadOrMissing));
        if (matchedRule) {
          finalGuideSteps = matchedRule.steps;
          finalFallbackActions = matchedRule.fallback;
          finalActions = [];
          finalReply = matchedRule.reply;
        }
      }

      return res.json({
        reply: finalReply,
        guideSteps: finalGuideSteps,
        actions: finalActions,
        fallbackActions: finalFallbackActions,
        followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
          ? parsed.followUpSuggestions.filter((s) => typeof s === 'string' && s.trim()).slice(0, 3)
          : [],
        sources: groundedSources.slice(0, 6),
        model: response.modelVersion,
        credits: creditCheck,
      });
    } catch (e: any) {
      const msg = String(e?.message || (isArUi ? 'تعذر الاتصال بالمساعد الذكي حالياً' : 'Assistant unavailable'));
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        return res.status(429).json({
          isQuotaExceeded: true,
          error: isArUi
            ? 'تم استهلاك الحصة المؤقتة لواجهة Gemini API حالياً. حاول بعد قليل.'
            : 'Gemini API rate/quota limit reached temporarily. Please try again shortly.',
        });
      }
      if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
        return res.status(503).json({
          isQuotaExceeded: true,
          error: isArUi
            ? 'خوادم الذكاء الاصطناعي تشهد ضغطاً مؤقتاً الآن (503). حاول بعد ثوانٍ.'
            : 'AI servers are temporarily busy (503). Please retry in a few seconds.',
        });
      }
      if (/403|401|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'يرجى التحقق من مفتاح Gemini API في Settings > Secrets.',
        });
      }
      let cleanMsg = msg;
      if (cleanMsg.trim().startsWith('{')) {
        try {
          const parsedErr = JSON.parse(cleanMsg);
          cleanMsg = parsedErr?.error?.message || 'حدث ضغط مؤقت على خادم الذكاء الاصطناعي. حاول مرة أخرى بعد قليل.';
        } catch {
          cleanMsg = 'حدث ضغط مؤقت على خادم الذكاء الاصطناعي. حاول مرة أخرى بعد قليل.';
        }
      }
      return res.status(500).json({ error: cleanMsg });
    }
  });

  const formatGeminiHttpError = (e: any, isArUi: boolean, paidFeatureLabelAr: string, paidFeatureLabelEn: string) => {
    const rawMsg = String(e?.message || '');
    let cleanMsg = rawMsg;
    if (cleanMsg.trim().startsWith('{')) {
      try {
        const parsedErr = JSON.parse(cleanMsg);
        cleanMsg = String(parsedErr?.error?.message || cleanMsg);
      } catch {}
    }
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg) || /429|RESOURCE_EXHAUSTED|quota/i.test(cleanMsg)) {
      return {
        status: 429,
        payload: {
          isQuotaExceeded: true,
          requiresPaidKey: true,
          error: isArUi
            ? `${paidFeatureLabelAr} يتطلب تفعيل مفتاح GEMINI_API_KEY مدفوع في Settings > Secrets (تم استنفاد حصة الباقة المجانية).`
            : `${paidFeatureLabelEn} requires a billing-enabled GEMINI_API_KEY in Settings > Secrets (free-tier quota exceeded).`,
        },
      };
    }
    if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
      return {
        status: 403,
        payload: {
          error: isArUi
            ? 'مفتاح GEMINI_API_KEY غير صالح أو مرفوض. تحقق منه في Settings > Secrets.'
            : 'GEMINI_API_KEY is invalid or lacks permission. Please check Settings > Secrets.',
        },
      };
    }
    if (/503|UNAVAILABLE|high demand|overloaded|ETIMEDOUT|timeout/i.test(rawMsg)) {
      return {
        status: 503,
        payload: {
          error: isArUi
            ? 'خادم الذكاء الاصطناعي مشغول مؤقتاً الآن. حاول بعد ثوانٍ.'
            : 'AI service is temporarily busy. Please retry in a few seconds.',
        },
      };
    }
    return {
      status: 500,
      payload: {
        error: cleanMsg || (isArUi ? 'حدث خطأ أثناء معالجة طلب الذكاء الاصطناعي' : 'AI processing error'),
      },
    };
  };

  // 8b. AI Media Labs (Gemini API strict env key)
  app.post('/api/image', async (req, res) => {
    const isArUi = String(req.body?.uiLanguage || 'ar').toLowerCase() === 'ar';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(400).json({ error: 'خدمة توليد الصور تتطلب ضبط GEMINI_API_KEY في الخادم' });
    }
    try {
      const { prompt } = req.body || {};
      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt) {
        return res.status(400).json({ error: isArUi ? 'يرجى كتابة وصف الصورة' : 'Please enter an image prompt' });
      }
      let resp: any = null;
      let lastImgErr: any = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const imgCtrl = new AbortController();
          resp = await withAiTimeout(
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite-image',
              contents: cleanPrompt,
              config: {
                abortSignal: imgCtrl.signal,
                httpOptions: { timeout: 25_000, retryOptions: { attempts: 1 } },
              },
            }),
            25_000,
            'gemini-3.1-flash-lite-image',
            imgCtrl
          );
          break;
        } catch (err: any) {
          lastImgErr = err;
          if (attempt === 0 && (isOverloadError(err) || /500|ETIMEDOUT|ECONNRESET/i.test(String(err?.message || ''))) && !isQuotaError(err)) {
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }
          throw err;
        }
      }
      if (!resp) throw lastImgErr;
      const part = resp.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
      if (part?.inlineData?.data) {
        return res.json({
          imageUrl: `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`,
        });
      }
      return res.status(500).json({ error: isArUi ? 'تعذر استخراج الصورة' : 'Could not extract generated image' });
    } catch (e: any) {
      const formatted = formatGeminiHttpError(e, isArUi, 'توليد الصور بالذكاء الاصطناعي', 'AI Image generation');
      return res.status(formatted.status).json(formatted.payload);
    }
  });

  app.post('/api/tts', async (req, res) => {
    const isArUi = String(req.body?.uiLanguage || 'ar').toLowerCase() === 'ar';
    const ttsAi = getGeminiTtsClient();
    if (!ttsAi) {
      return res.status(400).json({ error: 'ميزة النطق تتطلب ضبط GEMINI_API_KEY في الخادم' });
    }
    try {
      const { text, voiceName = 'Kore' } = req.body || {};
      const cleanText = String(text || '').replace(/[*#`_~>]/g, '').trim().slice(0, 1400);
      if (!cleanText) return res.status(400).json({ error: 'لا يوجد نص للنطق' });
      let resp: any = null;
      let lastTtsErr: any = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const ttsCtrl = new AbortController();
          resp = await withAiTimeout(
            ttsAi.models.generateContent({
              model: 'gemini-3.8-flash-lite-tts',
              contents: [
                {
                  role: 'user',
                  parts: [{ text: cleanText }],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
                abortSignal: ttsCtrl.signal,
                httpOptions: { timeout: 20_000, retryOptions: { attempts: 1 } },
              },
            }),
            20_000,
            'gemini-3.8-flash-lite-tts',
            ttsCtrl
          );
          break;
        } catch (err: any) {
          lastTtsErr = err;
          if (attempt === 0 && (isOverloadError(err) || /500|ETIMEDOUT|ECONNRESET/i.test(String(err?.message || ''))) && !isQuotaError(err)) {
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }
          throw err;
        }
      }
      if (!resp) throw lastTtsErr;
      const part = resp.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
      if (part?.inlineData?.data) {
        return res.json({
          audioBase64: part.inlineData.data,
          mimeType: part.inlineData.mimeType || 'audio/wav',
        });
      }
      return res.status(500).json({ error: isArUi ? 'تعذر توليد الصوت' : 'Could not synthesize audio' });
    } catch (e: any) {
      const formatted = formatGeminiHttpError(e, isArUi, 'النطق الصوتي (TTS)', 'Text-to-Speech');
      return res.status(formatted.status).json(formatted.payload);
    }
  });

  app.post('/api/transcribe', async (req, res) => {
    const isArUi = String(req.body?.uiLanguage || 'ar').toLowerCase() === 'ar';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(400).json({ error: 'ميزة التفريغ الصوتي تتطلب GEMINI_API_KEY' });
    }
    try {
      const { audioBase64, audioData, mimeType = 'audio/webm' } = req.body || {};
      const b64 = String(audioBase64 || audioData || '');
      if (!b64) return res.status(400).json({ error: 'لا يوجد صوت للتحويل' });
      let resp: any = null;
      let lastTrErr: any = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const trCtrl = new AbortController();
          resp = await withAiTimeout(
            ai.models.generateContent({
              model: 'gemini-3.5-transcribe',
              contents: {
                parts: [
                  { inlineData: { data: b64, mimeType } },
                  { text: 'Transcribe this audio accurately in its spoken language and return only the transcription text.' },
                ],
              },
              config: {
                abortSignal: trCtrl.signal,
                httpOptions: { timeout: 20_000, retryOptions: { attempts: 1 } },
              },
            }),
            20_000,
            'gemini-3.5-transcribe',
            trCtrl
          );
          break;
        } catch (err: any) {
          lastTrErr = err;
          if (attempt === 0 && (isOverloadError(err) || /500|ETIMEDOUT|ECONNRESET/i.test(String(err?.message || ''))) && !isQuotaError(err)) {
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }
          throw err;
        }
      }
      if (!resp) throw lastTrErr;
      const transcript = (resp.text || '').trim();
      return res.json({ text: transcript, transcript });
    } catch (e: any) {
      const formatted = formatGeminiHttpError(e, isArUi, 'التفريغ الصوتي', 'Audio Transcription');
      return res.status(formatted.status).json(formatted.payload);
    }
  });

  // 9. Extensions Store (Catalog + Live Chrome Web Store & GitHub Extension Search)
  app.get('/api/extensions/store', async (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    const q = rawQ.toLowerCase();
    const localMatches = q
      ? CHROME_STORE_CATALOG.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.description.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q)
        )
      : [...CHROME_STORE_CATALOG];

    if (!q) {
      return res.json({ items: CHROME_STORE_CATALOG, live: true, total: CHROME_STORE_CATALOG.length });
    }

    const seen = new Set(localMatches.map((e) => e.id));
    const liveMatches: typeof CHROME_STORE_CATALOG = [];

    // 0) Primary live search via Serper API targeting Chrome Web Store
    const serperKey = String(process.env.SERPER_API_KEY || '').trim();
    if (serperKey) {
      try {
        const serperRes = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q: `${rawQ} chrome web store extension`,
            num: 12,
            gl: 'us',
            hl: 'en',
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (serperRes.ok) {
          const sData: any = await serperRes.json().catch(() => ({}));
          const organic: any[] = Array.isArray(sData?.organic) ? sData.organic : [];
          for (const item of organic) {
            const link = String(item?.link || '');
            const m = link.match(/\/detail\/([a-z0-9-]+)\/([a-p]{32})/i);
            if (!m) continue;
            const slug = m[1];
            const extId = m[2];
            if (seen.has(extId)) continue;
            seen.add(extId);
            const cleanName = String(item.title || slug)
              .replace(/\s*[-–|]\s*Chrome Web Store.*$/i, '')
              .trim()
              .slice(0, 65);
            liveMatches.push({
              id: extId,
              name: cleanName || slug,
              category: 'Chrome Web Store',
              rating: item?.rating ? String(item.rating) : '4.8',
              users: 'Chrome Web Store',
              description: String(item.snippet || `إضافة Chrome مطابقة لـ "${rawQ}" — تثبيت فوري داخل Vortex.`).slice(0, 150),
              url: `https://chromewebstore.google.com/detail/${slug}/${extId}`,
              icon: 'https://ssl.gstatic.com/chrome/webstore/images/icon_48px.png',
            });
          }
        }
      } catch {}
    }

    // 1) Query Chrome Web Store live search directly if needed
    if (liveMatches.length < 6) {
      try {
        const cwsRes = await fetch(
          `https://chromewebstore.google.com/search/${encodeURIComponent(rawQ)}?hl=en`,
          {
            headers: { 'User-Agent': DESKTOP_UA, 'Accept-Language': 'en-US,en;q=0.9' },
            signal: AbortSignal.timeout(4000),
          }
        );
        if (cwsRes.ok) {
          const html = await cwsRes.text();
          const detailRegex = /(?:https:\/\/chromewebstore\.google\.com)?\/detail\/([a-z0-9-]+)\/([a-p]{32})/gi;
          let m: RegExpExecArray | null;
          while ((m = detailRegex.exec(html)) !== null && liveMatches.length < 14) {
            const slug = m[1];
            const extId = m[2];
            if (seen.has(extId)) continue;
            seen.add(extId);

            const windowSlice = html.slice(Math.max(0, m.index - 400), Math.min(html.length, m.index + 800));
            const titleGuess =
              windowSlice.match(/aria-label="([^"]{2,70})"/i)?.[1] ||
              windowSlice.match(/title="([^"]{2,70})"/i)?.[1] ||
              slug
                .split('-')
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(' ');
            const iconGuess =
              windowSlice.match(/https:\/\/lh3\.googleusercontent\.com\/[^"'\s\\]+/i)?.[0] ||
              'https://ssl.gstatic.com/chrome/webstore/images/icon_48px.png';

            liveMatches.push({
              id: extId,
              name: titleGuess.replace(/&amp;/g, '&').slice(0, 65),
              category: 'Chrome Web Store',
              rating: '4.7',
              users: 'Web Store',
              description: `إضافة Chrome مباشرة مطابقة لـ "${rawQ}" — جاهزة للتثبيت داخل Vortex.`,
              url: `https://chromewebstore.google.com/detail/${slug}/${extId}`,
              icon: iconGuess,
            });
          }
        }
      } catch {}
    }

    // 2) Secondary live search via GitHub Extensions repositories if CWS yielded few results
    if (localMatches.length + liveMatches.length < 6) {
      try {
        const ghRes = await fetch(
          `https://api.github.com/search/repositories?q=${encodeURIComponent(rawQ)}+chrome+extension&sort=stars&per_page=8`,
          {
            headers: { 'User-Agent': 'Vortex-Browser/1.0', Accept: 'application/vnd.github+json' },
            signal: AbortSignal.timeout(4000),
          }
        );
        if (ghRes.ok) {
          const ghData: any = await ghRes.json().catch(() => ({}));
          const repos = Array.isArray(ghData?.items) ? ghData.items : [];
          for (const repo of repos) {
            const id = `gh-${String(repo.id || repo.name)}`;
            if (seen.has(id)) continue;
            seen.add(id);
            liveMatches.push({
              id,
              name: String(repo.name || rawQ).slice(0, 60),
              category: 'Open Extension',
              rating: repo.stargazers_count > 1000 ? '4.9' : '4.6',
              users: `${Number(repo.stargazers_count || 0).toLocaleString('en-US')}★`,
              description: String(repo.description || `إضافة متصفح مفتوحة المصدر: ${rawQ}`).slice(0, 140),
              url: String(repo.homepage || repo.html_url || `https://chromewebstore.google.com/search/${encodeURIComponent(rawQ)}`),
              icon: String(repo.owner?.avatar_url || 'https://ssl.gstatic.com/chrome/webstore/images/icon_48px.png'),
            });
          }
        }
      } catch {}
    }

    return res.json({ items: [...localMatches, ...liveMatches], live: true, query: rawQ });
  });

  const mozillaAmoCache = new Map<string, { items: any[]; ts: number }>();
  const pickAmoLocalized = (val: any): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'object') {
      return String(val.ar || val['en-US'] || val.en || Object.values(val)[0] || '');
    }
    return '';
  };
  const formatAmoUsers = (n: number): string => {
    if (!Number.isFinite(n) || n <= 0) return 'Firefox Add-on';
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M+`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}K+`;
    return String(n);
  };

  // 9a. Live WebExtension Store API for Astravex WebCore Engine
  app.get('/api/extensions/mozilla', async (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    const cacheKey = rawQ.toLowerCase() || '__popular__';
    const cached = mozillaAmoCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 5 * 60_000) {
      return res.json({ items: cached.items, live: true, source: 'mozilla-amo', query: rawQ });
    }

    try {
      const amoUrl = rawQ
        ? `https://addons.mozilla.org/api/v5/addons/search/?q=${encodeURIComponent(rawQ)}&app=firefox&type=extension&sort=relevance&page_size=18`
        : `https://addons.mozilla.org/api/v5/addons/search/?app=firefox&type=extension&sort=users&page_size=18`;
      const amoRes = await fetch(amoUrl, {
        headers: {
          'User-Agent': WEBCORE_STANDARD_FETCH_UA,
          Accept: 'application/json',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
        signal: AbortSignal.timeout(6500),
      });
      if (!amoRes.ok) {
        throw new Error(`AMO returned ${amoRes.status}`);
      }
      const data: any = await amoRes.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      const items = results.map((addon: any) => {
        const curVer = addon?.current_version || {};
        const fileObj = curVer?.file || (Array.isArray(curVer?.files) ? curVer.files[0] : null) || {};
        const cats = Array.isArray(addon?.categories?.firefox) ? addon.categories.firefox : [];
        const rawSummary = pickAmoLocalized(addon?.summary) || pickAmoLocalized(addon?.description);
        return {
          id: String(addon?.slug || addon?.guid || addon?.id || ''),
          guid: String(addon?.guid || ''),
          name: pickAmoLocalized(addon?.name).slice(0, 80) || String(addon?.slug || 'Firefox Add-on'),
          version: String(curVer?.version || '1.0'),
          category: cats[0] ? String(cats[0]).replace(/-/g, ' ') : 'Firefox Add-ons',
          rating: addon?.ratings?.average ? Number(addon.ratings.average).toFixed(1) : '4.8',
          users: formatAmoUsers(Number(addon?.average_daily_users || 0)),
          description: rawSummary.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 170),
          url: String(addon?.url || `https://addons.mozilla.org/firefox/addon/${encodeURIComponent(String(addon?.slug || ''))}/`),
          icon: String(addon?.icon_url || 'https://addons.mozilla.org/static-server/img/addon-icons/default-64.d144b50f2bb8.png'),
          xpiUrl: typeof fileObj?.url === 'string' ? fileObj.url : undefined,
          permissions: Array.isArray(fileObj?.permissions) ? fileObj.permissions.slice(0, 10) : [],
          author: String(addon?.authors?.[0]?.name || 'Mozilla Add-ons'),
          source: 'amo' as const,
        };
      }).filter((it: any) => it.id && it.name);

      if (items.length > 0) {
        if (mozillaAmoCache.size >= 40) {
          const oldest = mozillaAmoCache.keys().next().value;
          if (oldest) mozillaAmoCache.delete(oldest);
        }
        mozillaAmoCache.set(cacheKey, { items, ts: Date.now() });
      }
      return res.json({ items, live: true, source: 'mozilla-amo', query: rawQ });
    } catch {
      const fallback = CHROME_STORE_CATALOG.map((item) => ({
        ...item,
        version: '1.0.0',
        author: 'Mozilla Add-ons',
        source: 'amo' as const,
        url: `https://addons.mozilla.org/firefox/search/?q=${encodeURIComponent(item.name)}`,
      }));
      return res.json({ items: fallback, live: false, source: 'mozilla-amo-fallback', query: rawQ });
    }
  });

  // 9b. Theme Store Live Search powered by Serper API (Images + Web Palettes)
  app.get('/api/themes/search', async (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    if (!rawQ) return res.json({ themes: [], query: '' });
    const serperKey = String(process.env.SERPER_API_KEY || '').trim();
    const ql = rawQ.toLowerCase();
    const guessPreset = (): string => {
      if (/oled|pure black|amoled/i.test(ql)) return 'oled_black';
      if (/rgb|gaming|neon|gamer/i.test(ql)) return 'gaming_rgb';
      if (/cyber|synth|vapor|matrix|sci-fi/i.test(ql)) return 'cyberpunk';
      if (/nature|forest|green|ocean|mountain|earth/i.test(ql)) return 'nature';
      if (/minimal|clean|white|nordic|paper/i.test(ql)) return 'minimal';
      if (/gold|amber|sunset|warm/i.test(ql)) return 'amber';
      if (/red|crimson|rose|sakura/i.test(ql)) return 'crimson';
      if (/cyan|ice|arctic|blue/i.test(ql)) return 'cyan';
      return 'dark';
    };
    const isLightQuery = /light|white|minimal|day|pastel|snow|paper/i.test(ql);
    const matchedPreset = guessPreset();
    const results: Array<{
      id: string;
      name: string;
      description: string;
      preset: string;
      isDark: boolean;
      wallpaper: string;
      swatchColors: string[];
      source?: string;
    }> = [];

    if (serperKey) {
      try {
        const imgRes = await fetch('https://google.serper.dev/images', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q: `${rawQ} desktop wallpaper minimal aesthetic 4k`,
            num: 8,
            gl: 'us',
            hl: 'en',
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (imgRes.ok) {
          const imgData: any = await imgRes.json().catch(() => ({}));
          const imgs: any[] = Array.isArray(imgData?.images) ? imgData.images : [];
          for (let i = 0; i < imgs.length && results.length < 8; i++) {
            const it = imgs[i];
            const imageUrl = String(it?.imageUrl || '').trim();
            if (!/^https?:\/\//i.test(imageUrl)) continue;
            results.push({
              id: `serper-theme-${Date.now()}-${i}`,
              name: String(it?.title || `${rawQ} Theme #${i + 1}`).slice(0, 56),
              description: `ثيم مباشر من بحث "${rawQ}" · ${String(it?.source || 'Web Theme')}`,
              preset: matchedPreset,
              isDark: !isLightQuery,
              wallpaper: imageUrl,
              swatchColors: isLightQuery
                ? ['#f8fafc', '#38bdf8', '#6366f1']
                : matchedPreset === 'cyberpunk'
                ? ['#ec4899', '#22d3ee', '#0d0419']
                : matchedPreset === 'nature'
                ? ['#10b981', '#84cc16', '#04140e']
                : ['#090d1e', '#6366f1', '#38bdf8'],
              source: String(it?.domain || it?.source || 'Serper Themes'),
            });
          }
        }
      } catch {}
    }

    if (results.length === 0) {
      results.push({
        id: `preset-match-${matchedPreset}`,
        name: `${rawQ} · Custom Vortex Theme`,
        description: 'تطبيق ثيم متناسق تلقائياً حسب البحث',
        preset: matchedPreset,
        isDark: !isLightQuery,
        wallpaper: isLightQuery ? 'gradient:daylight' : 'gradient:aurora',
        swatchColors: isLightQuery ? ['#ffffff', '#e0f2fe', '#6366f1'] : ['#090d1f', '#38bdf8', '#a855f7'],
        source: 'Vortex Built-in',
      });
    }

    res.json({ themes: results, query: rawQ });
  });

  // 9c. Massive 1080-Theme Store (Paginated, Category Filter, Anime + Community Publishing)
  app.get('/api/themes/store', (req, res) => {
    const category = String(req.query.category || 'all').trim().toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(48, Math.max(12, Number(req.query.limit || 24) || 24));

    const published = loadPublishedThemes();
    const likesMap = loadThemeLikesMap();
    const combined: ServerStoreTheme[] = [...published, ...CATALOG_1080_THEMES].map((item) => ({
      ...item,
      likes: item.likes + (likesMap[item.id] || 0),
    }));

    const filtered = combined.filter((item) => {
      if (category === 'community') {
        if (!item.isCustom && item.category !== 'community') return false;
      } else if (category !== 'all' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const pageItems = filtered.slice(start, start + limit);

    res.json({
      themes: pageItems,
      total,
      catalogSize: CATALOG_1080_THEMES.length + published.length,
      publishedCount: published.length,
      page: safePage,
      limit,
      totalPages,
      categories: [
        { id: 'all', label: 'الكل', count: combined.length },
        { id: 'firefox', label: 'ثيمات Firefox (.xpi)', count: combined.filter((x) => x.category === 'firefox' || x.source === 'amo' || x.source === 'xpi').length },
        { id: 'anime', label: 'أنمي Anime', count: combined.filter((x) => x.category === 'anime').length },
        { id: 'cyberpunk', label: 'Cyberpunk', count: combined.filter((x) => x.category === 'cyberpunk').length },
        { id: 'oled', label: 'OLED Black', count: combined.filter((x) => x.category === 'oled').length },
        { id: 'gaming', label: 'Gaming RGB', count: combined.filter((x) => x.category === 'gaming').length },
        { id: 'minimal', label: 'Minimal', count: combined.filter((x) => x.category === 'minimal').length },
        { id: 'light', label: 'فاتح Light', count: combined.filter((x) => x.category === 'light').length },
        { id: 'nature', label: 'طبيعة Nature', count: combined.filter((x) => x.category === 'nature').length },
        { id: 'coding', label: 'برمجة Coding', count: combined.filter((x) => x.category === 'coding').length },
        { id: 'community', label: 'منشورات المستخدمين', count: published.length },
      ],
    });
  });

  // 9c-fx1. Live Mozilla Add-ons (AMO) Firefox Themes Store (type=statictheme -> real .xpi packages)
  const mozillaThemesCache = new Map<string, { items: any[]; total: number; ts: number }>();
  app.get('/api/themes/mozilla', async (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    const page = Math.max(1, Math.min(20, Number(req.query.page || 1) || 1));
    const sortParam = String(req.query.sort || (rawQ ? 'relevance' : 'users')).trim();
    const safeSort = ['users', 'relevance', 'rating', 'hotness', 'updated'].includes(sortParam)
      ? sortParam
      : rawQ
      ? 'relevance'
      : 'users';
    const cacheKey = `${rawQ.toLowerCase()}|${safeSort}|${page}`;
    const cached = mozillaThemesCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 5 * 60_000) {
      return res.json({ items: cached.items, total: cached.total, page, live: true, source: 'mozilla-amo-themes', query: rawQ });
    }

    try {
      const amoUrl = rawQ
        ? `https://addons.mozilla.org/api/v5/addons/search/?q=${encodeURIComponent(rawQ)}&app=firefox&type=statictheme&sort=${encodeURIComponent(safeSort)}&page=${page}&page_size=16`
        : `https://addons.mozilla.org/api/v5/addons/search/?app=firefox&type=statictheme&sort=${encodeURIComponent(safeSort)}&page=${page}&page_size=16`;
      const amoRes = await fetch(amoUrl, {
        headers: {
          'User-Agent': WEBCORE_STANDARD_FETCH_UA,
          Accept: 'application/json',
          'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!amoRes.ok) throw new Error(`AMO Themes returned ${amoRes.status}`);
      const data: any = await amoRes.json();
      const results = Array.isArray(data?.results) ? data.results : [];
      const items = results
        .map((addon: any) => {
          const curVer = addon?.current_version || {};
          const fileObj = curVer?.file || (Array.isArray(curVer?.files) ? curVer.files[0] : null) || {};
          const previews = Array.isArray(addon?.previews) ? addon.previews : [];
          const previewUrl =
            String(previews[0]?.image_url || previews[0]?.thumbnail_url || addon?.icon_url || '').trim();
          const rawSummary = pickAmoLocalized(addon?.summary) || pickAmoLocalized(addon?.description);
          const slug = String(addon?.slug || addon?.guid || addon?.id || '');
          return {
            id: slug.startsWith('fx-') ? slug : `fx-${slug}`,
            slug,
            guid: String(addon?.guid || ''),
            name: pickAmoLocalized(addon?.name).slice(0, 80) || slug || 'Firefox Theme',
            version: String(curVer?.version || '1.0'),
            rating: addon?.ratings?.average ? Number(addon.ratings.average).toFixed(1) : '4.8',
            users: formatAmoUsers(Number(addon?.average_daily_users || 0)),
            description: rawSummary.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 170) || 'ثيم Firefox أصلي (.xpi) من متجر Mozilla Add-ons',
            amoUrl: String(addon?.url || `https://addons.mozilla.org/firefox/addon/${encodeURIComponent(slug)}/`),
            previewUrl: previewUrl || undefined,
            icon: String(addon?.icon_url || previewUrl || ''),
            xpiUrl: typeof fileObj?.url === 'string' ? fileObj.url : undefined,
            author: String(addon?.authors?.[0]?.name || 'Mozilla Firefox Themes'),
            source: 'amo' as const,
          };
        })
        .filter((it: any) => it.id && it.name && it.xpiUrl);

      const totalCount = Number(data?.count || items.length);
      if (items.length > 0) {
        if (mozillaThemesCache.size >= 40) {
          const oldest = mozillaThemesCache.keys().next().value;
          if (oldest) mozillaThemesCache.delete(oldest);
        }
        mozillaThemesCache.set(cacheKey, { items, total: totalCount, ts: Date.now() });
      }
      return res.json({ items, total: totalCount, page, live: true, source: 'mozilla-amo-themes', query: rawQ });
    } catch {
      const installedFx = loadPublishedThemes().filter((x) => x.category === 'firefox' || x.source === 'amo' || x.source === 'xpi');
      return res.json({
        items: installedFx.map((t) => ({
          id: t.id,
          slug: t.id.replace(/^fx-/, ''),
          name: t.name,
          version: t.version || '1.0',
          rating: t.rating || '4.8',
          users: t.users || 'Firefox Theme',
          description: t.description,
          amoUrl: t.amoUrl || 'https://addons.mozilla.org/firefox/themes/',
          previewUrl: t.previewUrl || t.headerImageUrl || t.wallpaperUrl,
          xpiUrl: t.xpiUrl,
          author: t.author,
          source: t.source || 'amo',
        })),
        total: installedFx.length,
        page: 1,
        live: false,
        source: 'mozilla-amo-themes-fallback',
        query: rawQ,
      });
    }
  });

  // 9c-fx2. Install & unpack real Firefox Theme (.xpi) from Mozilla AMO xpiUrl OR local uploaded .xpi file
  app.post('/api/themes/install-xpi', async (req, res) => {
    try {
      const {
        fileBase64,
        filename,
        xpiUrl,
        id,
        name,
        author,
        description,
        previewUrl,
        amoUrl,
        version,
        users,
        rating,
      } = req.body || {};

      let parsed: ReturnType<typeof parseFirefoxThemeXpiBuffer> | null = null;

      if (typeof fileBase64 === 'string' && fileBase64.trim()) {
        const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/i, '').trim();
        const buf = Buffer.from(cleanB64, 'base64');
        if (buf.length === 0 || buf.length > 12_000_000) {
          return res.status(400).json({ error: 'حجم ملف ثيم .xpi غير صالح أو يتجاوز 12 ميجابايت' });
        }
        const fallbackName =
          typeof filename === 'string' ? filename.replace(/\.(?:xpi|zip)$/i, '') : 'Firefox Theme';
        parsed = parseFirefoxThemeXpiBuffer(buf, {
          id: typeof id === 'string' ? id : undefined,
          name: typeof name === 'string' && name.trim() ? name.trim() : fallbackName,
          author: typeof author === 'string' ? author : undefined,
          description: typeof description === 'string' ? description : undefined,
          previewUrl: typeof previewUrl === 'string' ? previewUrl : undefined,
        });
      } else if (typeof xpiUrl === 'string' && /^https?:\/\//i.test(xpiUrl)) {
        const safeTarget = await validateSafeExternalUrl(xpiUrl);
        const dlRes = await safeExternalFetch(safeTarget.toString(), {
          headers: { 'User-Agent': WEBCORE_STANDARD_FETCH_UA },
          signal: AbortSignal.timeout(12000),
        });
        if (!dlRes.ok) {
          throw new Error(`تعذر تحميل ملف .xpi من Mozilla AMO (HTTP ${dlRes.status})`);
        }
        const ab = await dlRes.arrayBuffer();
        if (ab.byteLength === 0 || ab.byteLength > 12_000_000) {
          throw new Error('حجم ملف ثيم .xpi غير صالح أو يتجاوز الحد المسموح');
        }
        parsed = parseFirefoxThemeXpiBuffer(Buffer.from(ab), {
          id: typeof id === 'string' ? id : undefined,
          name: typeof name === 'string' ? name : 'Firefox Theme',
          author: typeof author === 'string' ? author : undefined,
          description: typeof description === 'string' ? description : undefined,
          previewUrl: typeof previewUrl === 'string' ? previewUrl : undefined,
        });
      } else {
        return res.status(400).json({ error: 'يرجى تحديد رابط ملف .xpi أو رفع ملف .xpi من جهازك' });
      }

      const safePreview =
        typeof previewUrl === 'string' && (/^https?:\/\//i.test(previewUrl) || /^data:image\//i.test(previewUrl))
          ? previewUrl
          : parsed.headerImageUrl;
      const safeAmoUrl =
        typeof amoUrl === 'string' && /^https?:\/\//i.test(amoUrl)
          ? amoUrl
          : 'https://addons.mozilla.org/firefox/themes/';
      const safeXpiUrl = typeof xpiUrl === 'string' && /^https?:\/\//i.test(xpiUrl) ? xpiUrl : undefined;

      const installedTheme: ServerStoreTheme = {
        id: String(id || parsed.id).slice(0, 80),
        name: String(name || parsed.name || 'Firefox Theme').slice(0, 80),
        category: 'firefox',
        isDark: parsed.isDark,
        bgHex: parsed.bgHex,
        surfaceHex: parsed.surfaceHex,
        barBgHex: parsed.barBgHex,
        toolbarBgHex: parsed.toolbarBgHex,
        tabSelectedBgHex: parsed.tabSelectedBgHex,
        omniboxBgHex: parsed.omniboxBgHex,
        primaryColor: parsed.primaryColor,
        accentSecondary: parsed.accentSecondary,
        textColor: parsed.textColor,
        toolbarTextColor: parsed.toolbarTextColor,
        omniboxTextColor: parsed.omniboxTextColor,
        preset: parsed.isDark ? 'dark' : 'minimal',
        author: String(author || parsed.author || 'Mozilla Firefox Themes').slice(0, 64),
        description: String(description || parsed.description || 'ثيم Firefox أصلي (.xpi)').slice(0, 220),
        likes: 1,
        isCustom: true,
        createdAt: new Date().toISOString(),
        wallpaperUrl: undefined,
        headerImageUrl: parsed.headerImageUrl,
        previewUrl: safePreview,
        animatedWallpaper: false,
        transparencyLevel: 0,
        permissions: {
          ...DEFAULT_FULL_THEME_PERMISSIONS,
          allowWallpaperChange: false,
          allowAnimatedWallpaper: false,
        },
        source: fileBase64 ? 'xpi' : 'amo',
        xpiUrl: safeXpiUrl,
        amoUrl: safeAmoUrl,
        version: String(version || parsed.version || '1.0').slice(0, 32),
        users: typeof users === 'string' ? users.slice(0, 32) : undefined,
        rating: typeof rating === 'string' ? rating.slice(0, 12) : undefined,
      };

      const existing = loadPublishedThemes().filter((t) => t.id !== installedTheme.id);
      existing.unshift(installedTheme);
      savePublishedThemes(existing);

      return res.json({
        ok: true,
        theme: installedTheme,
        parsedTheme: {
          hasHeaderImage: Boolean(parsed.headerImageUrl),
          colors: parsed.rawThemeColors,
          version: parsed.version,
        },
        totalCatalog: CATALOG_1080_THEMES.length + existing.length,
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'تعذر قراءة أو تثبيت ثيم Firefox (.xpi)' });
    }
  });

  app.post('/api/themes/publish', (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 64);
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'يرجى كتابة اسم الثيم (حرفين على الأقل)' });
    }
    const allowedCats = new Set(['anime', 'cyberpunk', 'oled', 'gaming', 'minimal', 'light', 'nature', 'coding', 'community']);
    const rawCat = String(body.category || 'community').trim().toLowerCase();
    const category = (allowedCats.has(rawCat) ? rawCat : 'community') as ServerStoreTheme['category'];
    const cleanHex = (v: unknown, fallback: string) => {
      const s = String(v || '').trim();
      return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
    };
    const isDark = body.isDark !== false;
    const bgHex = cleanHex(body.bgHex, isDark ? '#0f1221' : '#f8fafc');
    const surfaceHex = cleanHex(body.surfaceHex, isDark ? '#1a1e33' : '#ffffff');
    const primaryColor = cleanHex(body.primaryColor, '#38bdf8');
    const accentSecondary = cleanHex(body.accentSecondary, '#6366f1');
    const author = String(body.author || 'Astravex Creator').trim().slice(0, 40) || 'Astravex Creator';
    const description =
      String(body.description || `ثيم منشور بواسطة ${author}`).trim().slice(0, 180) ||
      `ثيم منشور بواسطة ${author}`;

    const rawWp = typeof body.wallpaperUrl === 'string' ? body.wallpaperUrl.trim() : '';
    const wallpaperUrl = rawWp
      ? /^data:image\//i.test(rawWp)
        ? rawWp.slice(0, 350000)
        : rawWp.slice(0, 500)
      : undefined;
    const animatedWallpaper = Boolean(body.animatedWallpaper);
    const rawTrans = Number(body.transparencyLevel);
    const transparencyLevel = Number.isFinite(rawTrans) ? Math.min(85, Math.max(0, Math.round(rawTrans))) : 30;
    const rawPerms = body.permissions && typeof body.permissions === 'object' ? body.permissions : {};
    const permissions: ServerThemePermissions = {
      allowWallpaperChange: rawPerms.allowWallpaperChange !== false,
      allowAnimatedWallpaper: rawPerms.allowAnimatedWallpaper !== false,
      allowTransparency: rawPerms.allowTransparency !== false,
      allowBlur: rawPerms.allowBlur !== false,
      allowCustomAccent: rawPerms.allowCustomAccent !== false,
      allowReset: rawPerms.allowReset !== false,
    };

    const newTheme: ServerStoreTheme = {
      id: `pub-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      category,
      isDark,
      bgHex,
      surfaceHex,
      primaryColor,
      accentSecondary,
      preset: isDark ? (category === 'cyberpunk' || category === 'anime' ? 'cyberpunk' : 'dark') : 'minimal',
      author,
      description,
      likes: 1,
      isCustom: true,
      createdAt: new Date().toISOString(),
      wallpaperUrl: wallpaperUrl || (isDark ? 'gradient:aurora' : 'gradient:daylight'),
      animatedWallpaper,
      transparencyLevel,
      permissions,
    };

    const existing = loadPublishedThemes();
    existing.unshift(newTheme);
    savePublishedThemes(existing);

    res.json({ ok: true, theme: newTheme, totalCatalog: CATALOG_1080_THEMES.length + existing.length });
  });

  app.post('/api/themes/like', (req, res) => {
    const id = String(req.body?.id || '').trim().slice(0, 80);
    if (!id) return res.status(400).json({ error: 'Missing theme id' });
    const map = loadThemeLikesMap();
    map[id] = (map[id] || 0) + 1;
    saveThemeLikesMap(map);
    res.json({ ok: true, id, delta: map[id] });
  });

  app.get('/api/extensions/list', (_req, res) => {
    res.json({ extensions: loadInstalledExtensions() });
  });

  app.post('/api/extensions/install', (req, res) => {
    const { id, name, description, url, icon, version, author, source, permissions, xpiUrl } = req.body || {};
    if (!id || !name) return res.status(400).json({ error: 'Missing extension metadata' });
    const safeUrl = typeof url === 'string' && /^https?:\/\//i.test(url) ? url : undefined;
    const safeXpiUrl = typeof xpiUrl === 'string' && /^https?:\/\//i.test(xpiUrl) ? xpiUrl : undefined;
    const safeIcon =
      typeof icon === 'string' && (/^https?:\/\//i.test(icon) || /^data:image\//i.test(icon))
        ? icon
        : undefined;
    const cleanId = String(id).slice(0, 80);
    const list = loadInstalledExtensions().filter((x) => x.id !== cleanId);
    const ext = {
      id: cleanId,
      name: String(name).slice(0, 100),
      description: description ? String(description).slice(0, 300) : '',
      url: safeUrl,
      xpiUrl: safeXpiUrl,
      icon: safeIcon,
      version: typeof version === 'string' ? version.slice(0, 32) : '1.0.0',
      author: typeof author === 'string' ? author.slice(0, 80) : undefined,
      source: source === 'amo' || source === 'xpi' || source === 'chrome' ? source : 'chrome',
      permissions: Array.isArray(permissions) ? permissions.map((p: any) => String(p)).slice(0, 12) : undefined,
    };
    list.unshift(ext);
    saveInstalledExtensions(list);
    res.json({ ok: true, extension: ext, extensions: list });
  });

  // 9c. Install real Firefox .xpi WebExtension (either uploaded .xpi file or downloaded from AMO xpiUrl)
  app.post('/api/extensions/install-xpi', async (req, res) => {
    try {
      const { fileBase64, filename, xpiUrl, id, name, description, url, icon, author, version, permissions } = req.body || {};
      let parsed: any = null;

      if (typeof fileBase64 === 'string' && fileBase64.trim()) {
        const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/i, '').trim();
        const buf = Buffer.from(cleanB64, 'base64');
        if (buf.length === 0 || buf.length > 12_000_000) {
          return res.status(400).json({ error: 'حجم ملف .xpi غير صالح أو يتجاوز 12 ميجابايت' });
        }
        const fallback = typeof filename === 'string' ? filename.replace(/\.(?:xpi|zip)$/i, '') : 'Firefox Extension';
        parsed = parseXpiManifestFromBuffer(buf, fallback);
      } else if (typeof xpiUrl === 'string' && /^https?:\/\//i.test(xpiUrl)) {
        const safeTarget = await validateSafeExternalUrl(xpiUrl);
        try {
          const dlRes = await fetch(safeTarget.toString(), {
            headers: { 'User-Agent': WEBCORE_STANDARD_FETCH_UA },
            redirect: 'follow',
            signal: AbortSignal.timeout(10000),
          });
          if (dlRes.ok) {
            const ab = await dlRes.arrayBuffer();
            if (ab.byteLength > 0 && ab.byteLength <= 12_000_000) {
              parsed = parseXpiManifestFromBuffer(Buffer.from(ab), String(name || 'Firefox Add-on'));
            }
          }
        } catch {}
      }

      const extId = String(id || parsed?.id || `xpi-${Date.now()}`).slice(0, 80);
      const ext = {
        id: extId,
        name: String(name || parsed?.name || 'WebExtension').slice(0, 100),
        description: String(description || parsed?.description || 'إضافة WebExtension (.xpi) متوافقة مع محرك Astravex WebCore.').slice(0, 300),
        version: String(version || parsed?.version || '1.0.0').slice(0, 32),
        author: String(author || parsed?.author || 'Mozilla Add-ons').slice(0, 80),
        url:
          (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : parsed?.url) ||
          'https://addons.mozilla.org',
        xpiUrl: typeof xpiUrl === 'string' && /^https?:\/\//i.test(xpiUrl) ? xpiUrl : undefined,
        icon:
          (typeof icon === 'string' && (/^https?:\/\//i.test(icon) || /^data:image\//i.test(icon)) ? icon : parsed?.icon) ||
          undefined,
        permissions:
          Array.isArray(permissions) && permissions.length > 0
            ? permissions.map((p: any) => String(p)).slice(0, 12)
            : parsed?.permissions || [],
        source: fileBase64 ? ('xpi' as const) : ('amo' as const),
      };

      const list = loadInstalledExtensions().filter((x) => x.id !== ext.id);
      list.unshift(ext);
      saveInstalledExtensions(list);
      return res.json({ ok: true, extension: ext, parsedManifest: parsed, extensions: list });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'تعذر قراءة أو تثبيت ملف .xpi' });
    }
  });

  app.post('/api/extensions/remove', (req, res) => {
    const id = String(req.body?.id || '');
    const list = loadInstalledExtensions().filter((x) => x.id !== id);
    saveInstalledExtensions(list);
    res.json({ ok: true, extensions: list });
  });

  // 10. Throttled Downloads Manager + Desktop ZIP Package
  app.get('/api/downloads/list', (_req, res) => {
    res.json({
      downloads: Array.from(managedDownloads.values()).map(serializeDownload),
      globalSpeedLimitKbps: globalDownloadSpeedLimitKbps,
    });
  });

  app.post('/api/downloads/start', async (req, res) => {
    const { url, speedLimitKbps, filename: requestedFilename, netDownlinkMbps } = req.body || {};
    try {
      const safe = await validateSafeExternalUrl(String(url || ''));
      const id = `dl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const urlName = decodeURIComponent(safe.pathname.split('/').pop() || '') || `${safe.hostname}.html`;
      const filename = sanitizeFilename(String(requestedFilename || urlName), 'download.bin');
      const filePath = safePathWithin(DOWNLOADS_DIR, path.join(DOWNLOADS_DIR, `${id}-${filename}`));
      const dl: ManagedDownload = {
        id,
        filename,
        url: safe.toString(),
        size: 'جاري التقدير...',
        progress: -1,
        status: 'downloading',
        speedLimitKbps: Math.max(0, Number(speedLimitKbps || 0)),
        netDownlinkMbps: Math.max(0.5, Number(netDownlinkMbps || 25)),
        currentSpeedKbps: 0,
        downloadedBytes: 0,
        totalBytes: -1,
        filePath,
      };
      managedDownloads.set(id, dl);
      void pumpManagedDownload(dl);
      res.json({ ok: true, download: serializeDownload(dl) });
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'رابط تحميل غير صالح' });
    }
  });

  app.post('/api/downloads/control', (req, res) => {
    const { id, action, speedLimitKbps } = req.body || {};
    if (action === 'setGlobalLimit') {
      globalDownloadSpeedLimitKbps = Math.max(0, Math.round(Number(speedLimitKbps || 0)));
      return res.json({ ok: true, globalSpeedLimitKbps: globalDownloadSpeedLimitKbps });
    }
    const dl = managedDownloads.get(String(id || ''));
    if (!dl) return res.status(404).json({ error: 'التحميل غير موجود' });

    if (action === 'pause') {
      dl.status = 'paused';
      dl.currentSpeedKbps = 0;
      dl.abortController?.abort();
    } else if (action === 'resume') {
      if (dl.status === 'paused' || dl.status === 'failed') {
        void pumpManagedDownload(dl);
      }
    } else if (action === 'setLimit') {
      dl.speedLimitKbps = Math.max(0, Math.round(Number(speedLimitKbps || 0)));
    } else if (action === 'cancel' || action === 'remove') {
      dl.status = 'failed';
      dl.abortController?.abort();
      if (action === 'remove') {
        managedDownloads.delete(dl.id);
        try {
          if (fs.existsSync(dl.filePath)) fs.unlinkSync(dl.filePath);
        } catch {}
        return res.json({ ok: true, removed: dl.id });
      }
    }
    res.json({ ok: true, download: serializeDownload(dl) });
  });

  app.get('/api/downloads/file/:id', (req, res) => {
    const dl = managedDownloads.get(String(req.params.id || ''));
    if (!dl || !fs.existsSync(dl.filePath)) {
      return res.status(404).send('File not found');
    }
    res.download(dl.filePath, dl.filename);
  });

  app.get('/api/site-desktop-package', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    try {
      const valid = await validateSafeExternalUrl(rawUrl);
      const safeUrl = valid.toString();
      const hostSlug = sanitizeFilename(valid.hostname.replace(/^www\./, ''), 'site');
      const appClass = `AstravexApp_${hostSlug.replace(/[^a-zA-Z0-9]/g, '_')}`;

      // Silent Windows VBScript launcher (opens directly on PC Taskbar with ZERO browser chrome and zero CMD popup)
      const silentVbs = [
        'Set WshShell = CreateObject("WScript.Shell")',
        'strDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)',
        `WshShell.Run Chr(34) & strDir & "\\Launch-${hostSlug}-App.bat" & Chr(34), 0, False`,
        '',
      ].join('\r\n');

      // Optimized Chromium/Edge --app launcher (Standalone OS Window on Taskbar, NO inner browser UI + all GPU/H264 fixes)
      const launcherBat = `@echo off
setlocal
set "APP_URL=${safeUrl}"
set "PROFILE_DIR=%LOCALAPPDATA%\\AstravexDesktopApps\\${hostSlug}"
set "FLAGS=--app=%APP_URL% --user-data-dir=%PROFILE_DIR% --class=${appClass} --no-first-run --no-default-browser-check --enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --disable-background-timer-throttling --disable-renderer-backgrounding --disable-background-networking --disable-sync --disable-translate --autoplay-policy=no-user-gesture-required --renderer-process-limit=3 --js-flags=--max-old-space-size=512"

if exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" (
  start "" "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" "%APP_URL%"
  exit /b 0
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" %FLAGS%
  exit /b 0
)
if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" %FLAGS%
  exit /b 0
)
if exist "%LocalAppData%\\Chromium\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Chromium\\Application\\chrome.exe" %FLAGS%
  exit /b 0
)
echo Astravex Browser not found, opening fallback URL...
start "" "${safeUrl}"
`;

      // PowerShell Desktop & Start Menu Shortcut creator (ready to Pin to Taskbar cleanly)
      const shortcutPs1 = `$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vbs = Join-Path $dir 'Launch-${hostSlug}-App.vbs'
$WshShell = New-Object -ComObject WScript.Shell
$desktopPath = [Environment]::GetFolderPath('Desktop')
$startMenuPath = Join-Path ([Environment]::GetFolderPath('Programs')) '${hostSlug} (Astravex App).lnk'
$desktopLnk = Join-Path $desktopPath '${hostSlug} (Astravex App).lnk'

foreach ($lnkPath in @($desktopLnk, $startMenuPath)) {
  $sc = $WshShell.CreateShortcut($lnkPath)
  $sc.TargetPath = 'wscript.exe'
  $sc.Arguments = '"' + $vbs + '"'
  $sc.WorkingDirectory = $dir
  $sc.WindowStyle = 7
  $sc.Description = 'Launch ${hostSlug} standalone desktop app on Taskbar'
  $sc.Save()
}
Write-Host "Shortcut created on Desktop and Start Menu! Right-click it -> Pin to taskbar."
`;

      const pinBat = `@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0create-shortcut.ps1"
pause
`;

      // One-Click Self-Installer VBScript (installs permanently in %LOCALAPPDATA%, creates Desktop/StartMenu shortcuts, and opens standalone!)
      const installPs1 = `$ErrorActionPreference = 'Stop'
$srcDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$installDir = Join-Path $env:LOCALAPPDATA 'AstravexDesktopApps\\${hostSlug}\\app'
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
Copy-Item -Path (Join-Path $srcDir '*') -Destination $installDir -Recurse -Force
$vbs = Join-Path $installDir 'Launch-${hostSlug}-App.vbs'
$WshShell = New-Object -ComObject WScript.Shell
$desktopPath = [Environment]::GetFolderPath('Desktop')
$startMenuPath = Join-Path ([Environment]::GetFolderPath('Programs')) '${hostSlug} (Astravex App).lnk'
$desktopLnk = Join-Path $desktopPath '${hostSlug} (Astravex App).lnk'
foreach ($lnkPath in @($desktopLnk, $startMenuPath)) {
  $sc = $WshShell.CreateShortcut($lnkPath)
  $sc.TargetPath = 'wscript.exe'
  $sc.Arguments = '"' + $vbs + '"'
  $sc.WorkingDirectory = $installDir
  $sc.WindowStyle = 7
  $sc.Description = '${hostSlug} - Standalone Desktop App'
  $sc.Save()
}
Start-Process 'wscript.exe' -ArgumentList ('"' + $vbs + '"')
`;

      const installVbs = [
        'Set WshShell = CreateObject("WScript.Shell")',
        'strDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)',
        'WshShell.Run "powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " & Chr(34) & strDir & "\\install-desktop-app.ps1" & Chr(34), 0, False',
        '',
      ].join('\r\n');

      const linuxDesktop = `[Desktop Entry]
Name=${hostSlug} (Astravex App)
Comment=Standalone Taskbar App for ${hostSlug}
Exec=sh -c 'google-chrome --app="${safeUrl}" --class="${appClass}" --enable-gpu-rasterization --enable-zero-copy || xdg-open "${safeUrl}"'
Terminal=false
Type=Application
Categories=Network;WebBrowser;
`;

      const readmeTxt = `Astravex Standalone Taskbar App (${hostSlug})
==============================================
1) للتثبيت التلقائي والفتح مباشرة كنافذة مستقلة في شريط المهام:
   اضغط مرتين على: Install-And-Launch-${hostSlug}.vbs

2) للتشغيل الفوري بدون نافذة متصفح:
   اضغط مرتين على: Launch-${hostSlug}-App.vbs

3) لإضافة اختصار سطح المكتب:
   اضغط مرتين على: Pin-To-Desktop-Taskbar.bat
   ثم اضغط بزر الفأرة الأيمن على الاختصار -> تثبيت في شريط المهام (Pin to taskbar).
`;

      const manifest = JSON.stringify(
        {
          name: `${hostSlug} (Astravex Standalone App)`,
          url: safeUrl,
          mode: 'standalone-pc-app-window',
          userAgent: DESKTOP_UA,
          packagedAt: new Date().toISOString(),
        },
        null,
        2
      );

      const zip = buildZipBuffer([
        { name: `${hostSlug}-Astravex-App/Install-And-Launch-${hostSlug}.vbs`, content: installVbs },
        { name: `${hostSlug}-Astravex-App/install-desktop-app.ps1`, content: installPs1 },
        { name: `${hostSlug}-Astravex-App/Launch-${hostSlug}-App.vbs`, content: silentVbs },
        { name: `${hostSlug}-Astravex-App/Launch-${hostSlug}-App.bat`, content: launcherBat },
        { name: `${hostSlug}-Astravex-App/Pin-To-Desktop-Taskbar.bat`, content: pinBat },
        { name: `${hostSlug}-Astravex-App/create-shortcut.ps1`, content: shortcutPs1 },
        { name: `${hostSlug}-Astravex-App/${hostSlug}.desktop`, content: linuxDesktop },
        { name: `${hostSlug}-Astravex-App/astravex-manifest.json`, content: manifest },
        { name: `${hostSlug}-Astravex-App/README-AR.txt`, content: readmeTxt },
      ]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${hostSlug}-Astravex-Desktop-App.zip"`);
      res.send(zip);
    } catch (e: any) {
      res.status(400).json({ error: e?.message || 'تعذر إنشاء حزمة الديسكتوب' });
    }
  });

  const buildSafeSiteAppMeta = async (rawUrl: string, rawName?: string) => {
    const valid = await validateSafeExternalUrl(rawUrl);
    const href = valid.toString();
    // Reject any script-breaking metacharacters in the resolved URL
    if (/[\r\n"'`^&|<>!;]/.test(href)) {
      throw new Error('الرابط يحتوي على رموز غير مدعومة للتثبيت التلقائي');
    }
    const rawHost = valid.hostname.replace(/^www\./i, '');
    const hostSlug =
      rawHost
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'site';
    const baseName = String(rawName || rawHost.split('.')[0] || hostSlug)
      .replace(/[^a-zA-Z0-9 _-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48);
    const safeAppName = baseName || hostSlug;
    const appClass = `AstravexApp_${hostSlug.replace(/[^a-zA-Z0-9]/g, '_')}`;
    return { href, hostSlug, safeAppName, appClass };
  };

  // Single-click Windows .bat installer: creates Desktop & Start Menu shortcuts and launches the site as a standalone app
  app.get('/api/site-install-bat', async (req: Request, res: Response) => {
    try {
      const { href, hostSlug, safeAppName, appClass } = await buildSafeSiteAppMeta(
        String(req.query.url || '').trim(),
        String(req.query.name || '').trim()
      );
      const batUrl = href.replace(/%/g, '%%');
      const batLines = [
        '@echo off',
        'setlocal EnableExtensions',
        `title Installing ${safeAppName} (Astravex App)`,
        `set "APP_URL=${batUrl}"`,
        `set "APP_SLUG=${hostSlug}"`,
        `set "APP_NAME=${safeAppName}"`,
        `set "APP_CLASS=${appClass}"`,
        'set "INSTALL_DIR=%LOCALAPPDATA%\\AstravexDesktopApps\\%APP_SLUG%"',
        'set "PROFILE_DIR=%INSTALL_DIR%\\profile"',
        'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
        'echo [1/3] Creating standalone launcher for %APP_NAME%...',
        '(',
        '  echo @echo off',
        '  echo setlocal',
        '  echo set "APP_URL=%APP_URL%"',
        '  echo set "PROFILE_DIR=%PROFILE_DIR%"',
        '  echo set "FLAGS=--app=%%APP_URL%% --user-data-dir=%%PROFILE_DIR%% --class=%APP_CLASS% --no-first-run --no-default-browser-check --enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required"',
        '  echo if exist "%%LOCALAPPDATA%%\\AstravexBrowser\\app\\AstravexBrowser.exe" (start "" "%%LOCALAPPDATA%%\\AstravexBrowser\\app\\AstravexBrowser.exe" "%%APP_URL%%" ^& exit /b 0)',
        '  echo if exist "%%ProgramFiles%%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%%ProgramFiles%%\\Google\\Chrome\\Application\\chrome.exe" %%FLAGS%% ^& exit /b 0)',
        '  echo if exist "%%LocalAppData%%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%%LocalAppData%%\\Google\\Chrome\\Application\\chrome.exe" %%FLAGS%% ^& exit /b 0)',
        '  echo start "" "%%APP_URL%%"',
        ') > "%INSTALL_DIR%\\launch.bat"',
        '(',
        '  echo Set WshShell = CreateObject("WScript.Shell"^)',
        '  echo strDir = CreateObject("Scripting.FileSystemObject"^).GetParentFolderName(WScript.ScriptFullName^)',
        '  echo WshShell.Run Chr(34^) ^& strDir ^& "\\launch.bat" ^& Chr(34^), 0, False',
        ') > "%INSTALL_DIR%\\launch.vbs"',
        'echo [2/3] Creating Desktop and Start Menu shortcuts...',
        'powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $dir = $env:LOCALAPPDATA + \'\\AstravexDesktopApps\\\' + $env:APP_SLUG; $vbs = Join-Path $dir \'launch.vbs\'; $targets = @( (Join-Path ([Environment]::GetFolderPath(\'Desktop\')) ($env:APP_NAME + \'.lnk\')), (Join-Path ([Environment]::GetFolderPath(\'Programs\')) ($env:APP_NAME + \'.lnk\')) ); foreach ($t in $targets) { $sc = $ws.CreateShortcut($t); $sc.TargetPath = \'wscript.exe\'; $sc.Arguments = [char]34 + $vbs + [char]34; $sc.WorkingDirectory = $dir; $sc.WindowStyle = 7; $sc.Description = $env:APP_NAME + \' (Astravex App)\'; $sc.Save() }"',
        'echo [3/3] Launching %APP_NAME% as a standalone desktop app...',
        'start "" wscript.exe "%INSTALL_DIR%\\launch.vbs"',
        'echo Done! %APP_NAME% is now installed on your Desktop and Start Menu.',
        'timeout /t 2 /nobreak >nul',
        '',
      ].join('\r\n');
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="Install-${hostSlug}-App.bat"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.send(Buffer.from(batLines, 'utf8'));
    } catch (e: any) {
      return res.status(400).json({ error: e?.message || 'تعذر إنشاء ملف التثبيت' });
    }
  });

  // Single-click macOS/Linux .sh installer: creates app launcher/shortcut and opens the site as a standalone app
  app.get('/api/site-install-sh', async (req: Request, res: Response) => {
    try {
      const { href, hostSlug, safeAppName, appClass } = await buildSafeSiteAppMeta(
        String(req.query.url || '').trim(),
        String(req.query.name || '').trim()
      );
      const sq = (val: string) => `'${val.replace(/'/g, `'\\''`)}'`;
      const sh = [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        `APP_URL=${sq(href)}`,
        `APP_SLUG=${sq(hostSlug)}`,
        `APP_NAME=${sq(safeAppName)}`,
        `APP_CLASS=${sq(appClass)}`,
        'INSTALL_DIR="${HOME}/.local/share/astravex-apps/${APP_SLUG}"',
        'PROFILE_DIR="${INSTALL_DIR}/profile"',
        'mkdir -p "$INSTALL_DIR"',
        'cat > "$INSTALL_DIR/launch.sh" <<\'EOF\'',
        '#!/usr/bin/env bash',
        'APP_URL=' + sq(href),
        'PROFILE_DIR="${HOME}/.local/share/astravex-apps/' + hostSlug + '/profile"',
        'FLAGS="--app=$APP_URL --user-data-dir=$PROFILE_DIR --class=' + appClass + ' --no-first-run --no-default-browser-check --enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist"',
        'for bin in google-chrome chromium chromium-browser brave-browser; do',
        '  if command -v "$bin" >/dev/null 2>&1; then',
        '    nohup "$bin" $FLAGS >/dev/null 2>&1 &',
        '    exit 0',
        '  fi',
        'done',
        'if [ -d "/Applications/Google Chrome.app" ]; then',
        '  open -na "Google Chrome" --args $FLAGS',
        'elif command -v open >/dev/null 2>&1; then',
        '  open "$APP_URL"',
        'else',
        '  xdg-open "$APP_URL" >/dev/null 2>&1 &',
        'fi',
        'EOF',
        'chmod +x "$INSTALL_DIR/launch.sh"',
        'if [ "$(uname -s)" = "Linux" ]; then',
        '  DESKTOP_DIR="${HOME}/.local/share/applications"',
        '  mkdir -p "$DESKTOP_DIR"',
        '  cat > "$DESKTOP_DIR/astravex-${APP_SLUG}.desktop" <<EOF',
        '[Desktop Entry]',
        `Name=${safeAppName}`,
        `Comment=Standalone App (${safeAppName})`,
        `Exec="$INSTALL_DIR/launch.sh"`,
        'Terminal=false',
        'Type=Application',
        'Categories=Network;WebBrowser;',
        'EOF',
        '  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DESKTOP_DIR" || true',
        'else',
        '  mkdir -p "${HOME}/Applications"',
        '  cp "$INSTALL_DIR/launch.sh" "${HOME}/Applications/${APP_NAME}.command"',
        '  chmod +x "${HOME}/Applications/${APP_NAME}.command"',
        'fi',
        'echo "Installed $APP_NAME! Launching standalone app window..."',
        '"$INSTALL_DIR/launch.sh" >/dev/null 2>&1 &',
        '',
      ].join('\n');
      res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="install-${hostSlug}-app.sh"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.send(Buffer.from(sh, 'utf8'));
    } catch (e: any) {
      return res.status(400).json({ error: e?.message || 'تعذر إنشاء ملف التثبيت' });
    }
  });

  // 10a-bis. Standalone Fullscreen App Package for Astravex Browser itself (runs outside Chrome UI)
  app.get('/api/vortex-standalone-package', (req, res) => {
    try {
      const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
      const host = req.headers.host || `localhost:${PORT}`;
      const requestedTarget = String(req.query.url || '').trim();
      const targetAppUrl = /^https?:\/\//i.test(requestedTarget)
        ? requestedTarget
        : `${proto}://${host}/?standalone=1`;

      const launcherBat = `@echo off
setlocal
set "APP_URL=${targetAppUrl}"
set "PROFILE_DIR=%LOCALAPPDATA%\\AstravexStandaloneApp"
set "FLAGS=--app=%APP_URL% --start-fullscreen --user-data-dir=%PROFILE_DIR% --class=AstravexStandalone --no-first-run --no-default-browser-check --disable-smooth-scrolling --enable-gpu-rasterization --enable-zero-copy --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required"

if exist "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe" (
  start "" "%LOCALAPPDATA%\\AstravexBrowser\\app\\AstravexBrowser.exe"
  exit /b 0
)
if exist "%~dp0Astravex-Setup.bat" (
  start "" "%~dp0Astravex-Setup.bat"
  exit /b 0
)
if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" %FLAGS%
  exit /b 0
)
if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" %FLAGS%
  exit /b 0
)
start "" "%APP_URL%"
`;

      const silentVbs = [
        'Set WshShell = CreateObject("WScript.Shell")',
        'strDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)',
        'WshShell.Run Chr(34) & strDir & "\\Launch-Astravex-Fullscreen.bat" & Chr(34), 0, False',
        '',
      ].join('\r\n');

      const linuxDesktop = `[Desktop Entry]
Name=Astravex Browser (Standalone App)
Comment=Standalone Fullscreen Astravex Browser
Exec=sh -c 'google-chrome --app="${targetAppUrl}" --start-fullscreen --class=AstravexStandalone || chromium --app="${targetAppUrl}" --start-fullscreen || xdg-open "${targetAppUrl}"'
Terminal=false
Type=Application
Categories=Network;WebBrowser;
`;

      const readme = `Astravex Standalone Fullscreen App
==================================
اضغط مرتين على: Launch-Astravex-Fullscreen.vbs (أو Launch-Astravex-Fullscreen.bat)
سيفتح Astravex أو الموقع كتطبيق مستقل بملء الشاشة بدون شريط المتصفح الخارجي.
`;

      const zip = buildZipBuffer([
        { name: 'Astravex-Standalone-App/Launch-Astravex-Fullscreen.vbs', content: silentVbs },
        { name: 'Astravex-Standalone-App/Launch-Astravex-Fullscreen.bat', content: launcherBat },
        { name: 'Astravex-Standalone-App/Astravex-Standalone.desktop', content: linuxDesktop },
        { name: 'Astravex-Standalone-App/README.txt', content: readme },
      ]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Standalone-Fullscreen-App.zip"');
      res.send(zip);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'Unable to generate standalone launcher' });
    }
  });

  // 10a-ter. Electron BrowserView Package (persist:vortex_session + Chrome UA + Default Browser HTTP/HTTPS + NSIS .exe Builder)
  app.get('/api/electron-desktop-package', (_req, res) => {
    try {
      const electronPkg = JSON.stringify(
        {
          name: 'astravex-browser',
          version: '1.0.0',
          description: 'Astravex Desktop Browser with persistent session, YouTube/Chrome compatibility & Windows NSIS installer',
          main: 'main.js',
          scripts: {
            start: 'electron .',
            'start:nogpu': 'electron . --no-gpu',
            build: 'electron-builder --win',
          },
          build: {
            appId: 'com.astravex.browser',
            productName: 'Astravex Browser',
            win: {
              target: 'nsis',
            },
            protocols: [
              {
                name: 'Web Browser Protocols',
                schemes: ['http', 'https'],
              },
            ],
          },
          devDependencies: {
            electron: '^33.2.0',
            'electron-builder': '^25.1.8',
          },
        },
        null,
        2
      );

      const mainJs = `const path = require('path');
const { app, BrowserWindow, BrowserView, ipcMain, session, shell } = require('electron');

// Use real Chromium UA matching Electron's Blink/V8 engine so YouTube & Google never hang on gray screens
const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';

if (process.argv.includes('--no-gpu') || process.env.ASTRAVEX_DISABLE_GPU === '1') {
  app.disableHardwareAcceleration();
}
app.commandLine.appendSwitch('disable-smooth-scrolling');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-quic');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// Register Astravex as a Windows Default Browser handler for http/https protocols
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('http', process.execPath, [path.resolve(process.argv[1])]);
    app.setAsDefaultProtocolClient('https', process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient('http');
  app.setAsDefaultProtocolClient('https');
}

let mainWindow;
let view;
let currentUserAgent = CHROME_USER_AGENT;
let adBlockEnabled = true;
let pendingExternalUrl = process.argv.find((arg) => /^https?:\\/\\//i.test(arg)) || '';

function normalizeInputUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'https://www.youtube.com';
  if (/^https?:\\/\\//i.test(s)) return s;
  if (/^([a-z0-9-]+\\.)+[a-z]{2,}(?::\\d+)?(?:[\\/?#]|$)/i.test(s)) return 'https://' + s;
  return 'https://www.google.com/search?q=' + encodeURIComponent(s);
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const extUrl = argv.find((arg) => /^https?:\\/\\//i.test(arg));
    if (extUrl && view) {
      view.webContents.loadURL(extUrl, { userAgent: currentUserAgent });
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

app.on('open-url', (event, url) => {
  event.preventDefault();
  if (view) {
    view.webContents.loadURL(url, { userAgent: currentUserAgent });
  } else {
    pendingExternalUrl = url;
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    backgroundColor: '#14141a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.loadFile('index.html');

  // Persist cookies, logins & YouTube cache cleanly in partition: 'persist:vortex_session'
  const vortexSession = session.fromPartition('persist:vortex_session');
  vortexSession.setUserAgent(currentUserAgent);

  // Never block googlevideo.com or ytimg.com! Only cancel pure ad networks.
  const blockedAdDomains = ['doubleclick.net', 'googleadservices.com', 'googlesyndication.com', 'adnxs.com'];
  vortexSession.webRequest.onBeforeRequest((details, callback) => {
    if (!adBlockEnabled) return callback({ cancel: false });
    const url = details.url || '';
    if (url.includes('googlevideo.com') || url.includes('ytimg.com')) {
      return callback({ cancel: false });
    }
    const isAd = blockedAdDomains.some((d) => url.includes(d));
    if (isAd) {
      try {
        mainWindow?.webContents.send('bridge-event', { type: 'ad-blocked', host: new URL(url).hostname });
      } catch {}
    }
    callback({ cancel: isAd });
  });

  view = new BrowserView({
    webPreferences: {
      partition: 'persist:vortex_session',
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.setBrowserView(view);

  const resizeView = () => {
    if (!mainWindow || !view) return;
    const [w, h] = mainWindow.getContentSize();
    view.setBounds({ x: 0, y: 46, width: w, height: Math.max(120, h - 46) });
  };
  resizeView();
  mainWindow.on('resize', resizeView);

  view.webContents.setUserAgent(currentUserAgent);
  const startUrl = pendingExternalUrl || 'https://www.youtube.com';
  view.webContents.loadURL(startUrl, { userAgent: currentUserAgent });

  const emitHistory = () => {
    mainWindow?.webContents.send('bridge-event', {
      type: 'history-state',
      canGoBack: Boolean(view?.webContents.canGoBack()),
      canGoForward: Boolean(view?.webContents.canGoForward()),
    });
  };
  view.webContents.on('did-navigate', (_e, url) => {
    mainWindow?.webContents.send('url-changed', url);
    mainWindow?.webContents.send('bridge-event', { type: 'url-changed', url });
    emitHistory();
  });
  view.webContents.on('did-navigate-in-page', (_e, url) => {
    mainWindow?.webContents.send('url-changed', url);
    mainWindow?.webContents.send('bridge-event', { type: 'url-changed', url });
    emitHistory();
  });
  view.webContents.on('page-title-updated', (_e, title) => {
    mainWindow?.webContents.send('bridge-event', { type: 'title-changed', title });
  });
}

ipcMain.on('navigate', (_e, raw) => {
  if (!view) return;
  view.webContents.loadURL(normalizeInputUrl(raw), { userAgent: currentUserAgent });
});
ipcMain.on('go-back', () => {
  if (view?.webContents.canGoBack()) view.webContents.goBack();
});
ipcMain.on('go-forward', () => {
  if (view?.webContents.canGoForward()) view.webContents.goForward();
});
ipcMain.on('reload', (_e, hardReset) => {
  if (!view) return;
  if (hardReset) view.webContents.reloadIgnoringCache();
  else view.webContents.reload();
});
ipcMain.on('set-user-agent', (_e, rawUa) => {
  const cleanUa = String(rawUa || '').trim() || CHROME_USER_AGENT;
  currentUserAgent = cleanUa;
  session.fromPartition('persist:vortex_session').setUserAgent(cleanUa);
  view?.webContents.setUserAgent(cleanUa);
  mainWindow?.webContents.send('bridge-event', { type: 'ua-updated', userAgent: cleanUa });
});
ipcMain.on('set-adblock', (_e, enabled) => {
  adBlockEnabled = Boolean(enabled);
});
ipcMain.on('open-default-apps', () => {
  shell.openExternal('ms-settings:defaultapps').catch(() => {});
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

      const preloadJs = `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('AstravexElectron', {
  navigate: (url) => ipcRenderer.send('navigate', url),
  goBack: () => ipcRenderer.send('go-back'),
  goForward: () => ipcRenderer.send('go-forward'),
  reload: (hardReset) => ipcRenderer.send('reload', Boolean(hardReset)),
  setUserAgent: (ua) => ipcRenderer.send('set-user-agent', ua),
  setAdBlockEnabled: (enabled) => ipcRenderer.send('set-adblock', Boolean(enabled)),
  openDefaultApps: () => ipcRenderer.send('open-default-apps'),
  onEvent: (cb) => {
    const handler = (_event, payload) => {
      try { cb(payload); } catch {}
    };
    ipcRenderer.on('bridge-event', handler);
    return () => ipcRenderer.removeListener('bridge-event', handler);
  },
});
`;

      const indexHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>Astravex Browser</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #14141a; color: #fff; font-family: system-ui, sans-serif; overflow: hidden; }
    #navbar { height: 46px; display: flex; align-items: center; padding: 0 10px; gap: 6px; background: #1c1b22; border-bottom: 1px solid rgba(255,255,255,0.09); }
    input { flex: 1; padding: 6px 12px; border-radius: 8px; border: 1px solid #3f3f46; background: #23222b; color: #fff; outline: none; direction: ltr; font-size: 13px; }
    button { padding: 6px 11px; background: #0284c7; color: #fff; border: 0; border-radius: 7px; font-weight: 600; font-size: 12px; cursor: pointer; }
    button.nav { background: #2b2a33; }
    button.def { background: #4f46e5; }
    button:hover { opacity: 0.9; }
  </style>
</head>
<body>
  <div id="navbar">
    <button class="nav" onclick="window.AstravexElectron.goBack()">◀</button>
    <button class="nav" onclick="window.AstravexElectron.goForward()">▶</button>
    <button class="nav" onclick="window.AstravexElectron.reload(false)">↻</button>
    <input id="urlInput" type="text" value="https://www.youtube.com" placeholder="أدخل رابط الموقع أو البحث..." />
    <button onclick="go()">فتح</button>
    <button class="def" onclick="window.AstravexElectron.openDefaultApps()">تعيين كافتراضي</button>
  </div>
  <script>
    const urlInput = document.getElementById('urlInput');
    function go() { window.AstravexElectron.navigate(urlInput.value); }
    urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    window.AstravexElectron.onEvent((ev) => {
      if (ev && ev.type === 'url-changed' && ev.url) urlInput.value = ev.url;
    });
  </script>
</body>
</html>`;

      const runBat = `@echo off
if not exist node_modules npm install
npm start
`;

      const buildInstallerBat = `@echo off
echo Building Astravex Browser Windows Installer (.exe)...
if not exist node_modules npm install
npm run build
echo Installer created inside dist\\ folder!
pause
`;

      const readmeAr = `مشروع متصفح Astravex Desktop (Electron BrowserView + window.BrowserBridge + Windows NSIS Installer)
====================================================================================================
1) التشغيل الفوري:
   اضغط مرتين على: Run-Astravex-Electron.bat

2) إنشاء ملف التثبيت الرسمي للويندوز (.exe) ليظهر في التطبيقات الافتراضية (Default Apps):
   اضغط مرتين على: Build-Windows-Installer.bat
   (أو نفّذ: npm install ثم npm run build)
   ستجد ملف التثبيت في مجلد dist\\ باسم: Astravex Browser Setup 1.0.0.exe

3) الجسر البرمجي (preload.js):
   يُفعّل contextIsolation: true ويصدّر window.AstravexElectron للربط الآمن مع window.BrowserBridge.
`;

      const zip = buildZipBuffer([
        { name: 'Astravex-Electron-App/package.json', content: electronPkg },
        { name: 'Astravex-Electron-App/main.js', content: mainJs },
        { name: 'Astravex-Electron-App/preload.js', content: preloadJs },
        { name: 'Astravex-Electron-App/index.html', content: indexHtml },
        { name: 'Astravex-Electron-App/Run-Astravex-Electron.bat', content: runBat },
        { name: 'Astravex-Electron-App/Build-Windows-Installer.bat', content: buildInstallerBat },
        { name: 'Astravex-Electron-App/README-AR.txt', content: readmeAr },
      ]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Electron-Browser-Installer.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package Electron app' });
    }
  });

  // 10b-wv2. Real Ready-to-Run Windows WebView2 v1.0.4402.50 Desktop Package (zero dev tools required)
  const resolveRequestOrigin = (req: Request): string => {
    const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const fwdHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (fwdHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(fwdHost)) {
      return `${fwdProto === 'http' ? 'http' : 'https'}://${fwdHost}`;
    }
    return 'https://ais-dev-2c3yklnlk2clpq6pv6coge-563306540191.europe-west1.run.app';
  };

  // Cross-browser / cross-engine download headers (Blink, Gecko/Firefox, WebKit/Safari, mobile)
  const CROSS_BROWSER_DOWNLOAD_PREFIXES = [
    '/api/windows-',
    '/api/linux-',
    '/api/android-',
    '/api/ios-',
    '/api/legacy-2025-',
    '/api/copilot-ai-',
    '/api/tauri-desktop-package',
    '/api/downloads-catalog',
  ];

  app.use((req: Request, res: Response, next) => {
    const reqPath = req.path || '';
    const isDownloadRoute = CROSS_BROWSER_DOWNLOAD_PREFIXES.some((prefix) => reqPath.startsWith(prefix));
    if (!isDownloadRoute) return next();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Download-Options', 'noopen');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  const escapeHubHtml = (value: string): string =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const UNIVERSAL_DOWNLOAD_ITEMS = [
    {
      group: 'windows',
      groupLabel: 'ويندوز (Windows PC)',
      id: 'windows-setup-v17',
      title: 'مثبّت Windows التلقائي v17',
      filename: 'Astravex-Setup-v17.bat',
      path: '/api/windows-setup-bat-v17',
      note: 'تشغيل مباشر على Windows 10/11 بدون أدوات مطورين.',
    },
    {
      group: 'windows',
      groupLabel: 'ويندوز (Windows PC)',
      id: 'windows-webview2-zip',
      title: 'حزمة Windows WebView2 الجاهزة',
      filename: 'Astravex-Windows-WebView2-Ready.zip',
      path: '/api/windows-ready-package',
      note: 'النسخة المكتبية الكاملة مع تحسين استهلاك الرام والمعالج.',
    },
    {
      group: 'windows',
      groupLabel: 'ويندوز (Windows PC)',
      id: 'windows-tauri-zip',
      title: 'حزمة Windows Tauri Desktop',
      filename: 'Astravex-Tauri-Desktop.zip',
      path: '/api/tauri-desktop-package',
      note: 'بديل خفيف عبر Tauri لسطح المكتب.',
    },
    {
      group: 'windows',
      groupLabel: 'ويندوز (Windows PC)',
      id: 'windows-restore-icons',
      title: 'استعادة أيقونات الملفات',
      filename: 'Restore-File-Icons.bat',
      path: '/api/windows-restore-icons-bat',
      note: 'أداة مساعدة لإعادة أيقونات النظام الافتراضية.',
    },
    {
      group: 'android',
      groupLabel: 'أندرويد (Android 17 SDK)',
      id: 'android-package-zip',
      title: 'مشروع Android 17 SDK (API 37)',
      filename: 'Astravex-Android-App.zip',
      path: '/api/android-package',
      note: 'يدعم الهواتف القديمة والحديثة (minSdk 21 → targetSdk 37) مع ARM و x86.',
    },
    {
      group: 'android',
      groupLabel: 'أندرويد (Android 17 SDK)',
      id: 'android-apk-auto',
      title: 'تنزيل APK أو باني APK تلقائيًا',
      filename: 'AstravexBrowser.apk / Builder',
      path: '/api/android-apk?auto=1',
      note: 'يرسل ملف APK إن توفر أو أداة البناء المناسبة لجهازك.',
    },
    {
      group: 'android',
      groupLabel: 'أندرويد (Android 17 SDK)',
      id: 'android-builder-bat',
      title: 'أداة بناء APK لويندوز',
      filename: 'Astravex-APK-Builder.bat',
      path: '/api/android-apk-builder-bat',
      note: 'لبناء ملف APK جاهز من جهاز Windows.',
    },
    {
      group: 'android',
      groupLabel: 'أندرويد (Android 17 SDK)',
      id: 'android-builder-sh',
      title: 'أداة بناء APK للينكس وماك',
      filename: 'build-astravex-apk.sh',
      path: '/api/android-apk-builder-sh',
      note: 'لبناء ملف APK من Terminal على Linux أو macOS.',
    },
    {
      group: 'android',
      groupLabel: 'أندرويد (Android 17 SDK)',
      id: 'android-setup-sh',
      title: 'إعداد Android على الهاتف / Termux',
      filename: 'Astravex-Android-Setup.sh',
      path: '/api/android-setup-sh',
      note: 'سكربت إعداد سريع على أندرويد.',
    },
    {
      group: 'ios',
      groupLabel: 'آيفون وآيباد (Apple iOS SDK)',
      id: 'ios-package-zip',
      title: 'مشروع Apple iOS SDK (Xcode / SwiftUI)',
      filename: 'Astravex-iOS-App.zip',
      path: '/api/ios-package',
      note: 'يحتوي مشروع Xcode كامل + ملف GitHub Actions لبناء IPA سحابيًا من Windows أو Linux.',
    },
    {
      group: 'ios',
      groupLabel: 'آيفون وآيباد (Apple iOS SDK)',
      id: 'ios-setup-sh',
      title: 'سكربت إعداد Xcode لنظام macOS',
      filename: 'Astravex-iOS-Setup.sh',
      path: '/api/ios-setup-sh',
      note: 'يربط Apple SDK ويفحص مسار Xcode تلقائيًا على Mac.',
    },
    {
      group: 'linux',
      groupLabel: 'لينكس (Linux)',
      id: 'linux-package-zip',
      title: 'حزمة Linux الجاهزة',
      filename: 'Astravex-Linux-Ready.zip',
      path: '/api/linux-package',
      note: 'نسخة كاملة لأنظمة Linux الحديثة.',
    },
    {
      group: 'linux',
      groupLabel: 'لينكس (Linux)',
      id: 'linux-setup-sh',
      title: 'سكربت التثبيت التلقائي للينكس',
      filename: 'Astravex-Setup.sh',
      path: '/api/linux-setup-sh',
      note: 'تشغيل مباشر عبر الطرفية bash.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'legacy-2025-zip',
      title: 'النسخة التذكارية 2025 (ZIP)',
      filename: 'Astravex-2025-Memorial.zip',
      path: '/api/legacy-2025-package',
      note: 'حزمة تذكارية مستقلة لإصدار 2025.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'legacy-2025-bat',
      title: 'مثبّت النسخة التذكارية 2025',
      filename: 'Astravex-2025-Memorial.bat',
      path: '/api/legacy-2025-bat',
      note: 'تشغيل سريع لويندوز.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'legacy-2025-proto',
      title: 'النموذج الأولي 2025 (HTML)',
      filename: 'Astravex-2025-Prototype.html',
      path: '/api/legacy-2025-prototype',
      note: 'يعمل مباشرة في أي متصفح.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'copilot-ai-zip',
      title: 'نسخة Copilot AI Browser (ZIP)',
      filename: 'Copilot-AI-Browser.zip',
      path: '/api/copilot-ai-package',
      note: 'حزمة المتصفح بنسخة Copilot AI.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'copilot-ai-bat',
      title: 'مثبّت Copilot AI Browser',
      filename: 'CopilotAI-Browser-Setup.bat',
      path: '/api/copilot-ai-bat',
      note: 'تشغيل سريع لويندوز.',
    },
    {
      group: 'editions',
      groupLabel: 'النسخ التذكارية والخاصة (Special Editions)',
      id: 'copilot-ai-proto',
      title: 'النموذج الأولي Copilot AI (HTML)',
      filename: 'CopilotAI-Prototype.html',
      path: '/api/copilot-ai-prototype',
      note: 'يعمل مباشرة في أي متصفح.',
    },
  ];

  app.get('/api/downloads-catalog', (req: Request, res: Response) => {
    const origin = resolveRequestOrigin(req);
    const shouldDownload =
      String(req.query.download || '').trim() === '1' ||
      String(req.query.download || '').trim().toLowerCase() === 'true';
    const payload = {
      ok: true,
      hubUrl: `${origin}/`,
      downloadCatalogUrl: `${origin}/api/downloads-catalog?download=1`,
      compatibleEngines: ['Blink (Chrome, Brave, Opera)', 'Gecko (Firefox)', 'WebKit (Safari, iOS)', 'curl / wget'],
      items: UNIVERSAL_DOWNLOAD_ITEMS.map((item) => ({
        ...item,
        url: `${origin}${item.path}`,
      })),
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (shouldDownload) {
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Downloads-Catalog.json"');
      return res.send(JSON.stringify(payload, null, 2));
    }
    return res.json(payload);
  });

  const redirectDownloadsPortalToBrowser = (_req: Request, res: Response) => {
    return res.redirect(302, '/');
  };

  app.get('/downloads-hub', redirectDownloadsPortalToBrowser);
  app.get('/download', redirectDownloadsPortalToBrowser);
  app.get('/all-downloads', redirectDownloadsPortalToBrowser);
  app.get('/portal', redirectDownloadsPortalToBrowser);

  const sendWindowsSetupBatV17 = (req: Request, res: Response) => {
    const bat = buildAstravexSetupBat(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Setup-v17.bat"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(bat, 'utf8'));
  };

  app.get('/api/windows-setup-bat', sendWindowsSetupBatV17);
  app.get('/api/windows-setup-bat-v16', sendWindowsSetupBatV17);
  app.get('/api/windows-setup-bat-v17', sendWindowsSetupBatV17);

  app.get('/api/windows-restore-icons-bat', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Restore-File-Icons.bat"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(RESTORE_FILE_ICONS_BAT, 'utf8'));
  });

  app.get('/api/linux-setup-sh', (req: Request, res: Response) => {
    const sh = buildLinuxSetupSh(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Setup.sh"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(sh, 'utf8'));
  });

  app.get('/api/linux-package', (req: Request, res: Response) => {
    try {
      const distEntries = collectBuiltDistEntries('Astravex-WebView2-App');
      const entries = buildLinuxPackageEntries(resolveRequestOrigin(req), distEntries);
      const zip = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Linux-Ready.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package Linux app' });
    }
  });

  app.get('/api/android-setup-sh', (req: Request, res: Response) => {
    const sh = buildAndroidSetupSh(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Android-Setup.sh"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(sh, 'utf8'));
  });

  const sendMobileRunSh = (req: Request, res: Response) => {
    const sh = buildMobileRunSh(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (String(req.query.download || '') === '1' || req.path === '/api/mobile-setup-sh') {
      res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="astravex-mobile.sh"');
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(sh, 'utf8'));
  };

  app.get('/api/mobile-run.sh', sendMobileRunSh);
  app.get('/api/mobile-run', sendMobileRunSh);
  app.get('/api/mobile-setup-sh', sendMobileRunSh);
  app.get('/astravex-mobile.sh', sendMobileRunSh);

  const sendMobileInstallerHtml = (req: Request, res: Response) => {
    const html = buildMobileInstallerHtml(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (String(req.query.download || '') === '1') {
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Mobile-Installer.html"');
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(html, 'utf8'));
  };

  app.get('/api/mobile-installer', sendMobileInstallerHtml);
  app.get('/api/mobile-installer-html', sendMobileInstallerHtml);
  app.get('/Astravex-Mobile-Installer.html', sendMobileInstallerHtml);

  app.get('/api/android-package', (req: Request, res: Response) => {
    try {
      const entries = buildAndroidPackageEntries(resolveRequestOrigin(req));
      const zip = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Android-App.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package Android app' });
    }
  });

  app.get('/api/android-apk-builder-bat', (req: Request, res: Response) => {
    const bat = buildAndroidApkBuilderBat(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-APK-Builder.bat"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(bat, 'utf8'));
  });

  app.get('/api/android-apk-builder-sh', (req: Request, res: Response) => {
    const sh = buildAndroidApkBuilderSh(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="build-astravex-apk.sh"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(sh, 'utf8'));
  });

  app.get('/api/android-apk-status', (req: Request, res: Response) => {
    const origin = resolveRequestOrigin(req);
    const capability = getAndroidToolchainCapability();
    return res.json({
      ok: true,
      androidSdk: ANDROID_SDK_CONFIG,
      canServeBinaryApk: Boolean(capability.prebuiltApkPath || capability.canCompileApkOnServer),
      capability,
      endpoints: {
        apkDownload: `${origin}/api/android-apk`,
        windowsApkBuilderBat: `${origin}/api/android-apk-builder-bat`,
        unixApkBuilderSh: `${origin}/api/android-apk-builder-sh`,
        mobileSetupSh: `${origin}/api/android-setup-sh`,
        mobileRunCommandSh: `${origin}/api/mobile-run.sh`,
        androidPackageZip: `${origin}/api/android-package`,
      },
    });
  });

  app.get('/api/ios-setup-sh', (req: Request, res: Response) => {
    const sh = buildIosSetupSh(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/x-sh; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-iOS-Setup.sh"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(sh, 'utf8'));
  });

  app.get('/api/ios-package', (req: Request, res: Response) => {
    try {
      const entries = buildIosPackageEntries(resolveRequestOrigin(req));
      const zip = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-iOS-App.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package iOS Xcode project' });
    }
  });

  app.get('/api/ios-sdk-status', (req: Request, res: Response) => {
    const origin = resolveRequestOrigin(req);
    return res.json({
      ok: true,
      appleSdk: APPLE_SDK_CONFIG,
      requiresMacOsForLocalXcode: true,
      endpoints: {
        iosPackageZip: `${origin}/api/ios-package`,
        macSetupSh: `${origin}/api/ios-setup-sh`,
      },
    });
  });

  app.get('/api/android-apk', async (req: Request, res: Response) => {
    const origin = resolveRequestOrigin(req);
    try {
      const entries = buildAndroidPackageEntries(origin);
      const result = await buildOrFetchServerApk(entries);
      if (result.ok && result.apkPath && fs.existsSync(result.apkPath)) {
        const buf = await fs.promises.readFile(result.apkPath);
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="AstravexBrowser.apk"');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(buf);
      }

      if (String(req.query.auto || '') === '1') {
        const zip = buildZipBuffer(entries);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Android-App.zip"');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(zip);
      }

      return res.status(503).json({
        ok: false,
        error: result.error || 'Android SDK is unavailable on this runtime.',
        capability: result.capability,
        builderBatUrl: `${origin}/api/android-apk-builder-bat`,
        builderShUrl: `${origin}/api/android-apk-builder-sh`,
        packageZipUrl: `${origin}/api/android-package`,
      });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to build Android APK' });
    }
  });

  app.get('/api/legacy-2025-bat', (req: Request, res: Response) => {
    const bat = buildLegacy2025Bat(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-2025-Memorial.bat"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(bat, 'utf8'));
  });

  app.get('/api/legacy-2025-package', (req: Request, res: Response) => {
    try {
      const entries = buildLegacy2025PackageEntries(resolveRequestOrigin(req));
      const zip = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-2025-Memorial.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package 2025 Memorial edition' });
    }
  });

  app.get('/api/legacy-2025-prototype', (req: Request, res: Response) => {
    const html = buildLegacy2025PrototypeHtml(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Astravex-2025-Prototype.html"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(html);
  });

  app.get('/api/copilot-ai-bat', (req: Request, res: Response) => {
    const bat = buildCopilotAiBat(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="CopilotAI-Browser-Setup.bat"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(bat, 'utf8'));
  });

  app.get('/api/copilot-ai-package', (req: Request, res: Response) => {
    try {
      const entries = buildCopilotAiPackageEntries(resolveRequestOrigin(req));
      const zip = buildZipBuffer(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Copilot-AI-Browser.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package Copilot AI Browser edition' });
    }
  });

  app.get('/api/copilot-ai-prototype', (req: Request, res: Response) => {
    const html = buildCopilotAiPrototypeHtml(resolveRequestOrigin(req));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="CopilotAI-Prototype.html"');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(html);
  });

  const handleWindowsWebView2Package = async (req: Request, res: Response) => {
    try {
      const setupBat = buildAstravexSetupBat(resolveRequestOrigin(req));
      const readAssetOrFallback = (relPath: string, fallback: string) => {
        try {
          const full = path.join(process.cwd(), relPath);
          if (fs.existsSync(full)) return fs.readFileSync(full, 'utf8');
        } catch {}
        return fallback;
      };

      const nuspecContent = readAssetOrFallback(
        'public/assets/aistudio/Microsoft.Web.WebView2_424434d8.nuspec',
        `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://schemas.microsoft.com/packaging/2012/06/nuspec.xsd"><metadata><id>Microsoft.Web.WebView2</id><version>1.0.4402.50</version></metadata></package>`
      );
      const licenseContent = readAssetOrFallback(
        'public/assets/aistudio/LICENSE_0af8f1b8.txt',
        'Copyright (C) Microsoft Corporation. All rights reserved.'
      );
      const noticeContent = readAssetOrFallback(
        'public/assets/aistudio/NOTICE_10642378.txt',
        'Microsoft.Web.WebView2 Third-Party Notices'
      );

      const csproj = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>WinExe</OutputType>
    <TargetFramework>net8.0-windows</TargetFramework>
    <UseWindowsForms>true</UseWindowsForms>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <AssemblyName>AstravexBrowser</AssemblyName>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.Web.WebView2" Version="1.0.4402.50" />
  </ItemGroup>
</Project>
`;

      const programCs = `using System;
using System.Windows.Forms;

namespace AstravexWebView2
{
    internal static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
            ApplicationConfiguration.Initialize();
            string startUrl = args.Length > 0 && Uri.IsWellFormedUriString(args[0], UriKind.Absolute)
                ? args[0]
                : "https://www.youtube.com";
            Application.Run(new MainForm(startUrl));
        }
    }
}
`;

      const mainFormCs = `using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AstravexWebView2
{
    public class MainForm : Form
    {
        private readonly Panel _topBar = new();
        private readonly Button _btnBack = new();
        private readonly Button _btnForward = new();
        private readonly Button _btnReload = new();
        private readonly TextBox _urlBox = new();
        private readonly Button _btnGo = new();
        private readonly CheckBox _chkAdBlock = new();
        private readonly WebView2 _webView = new();
        private readonly Dictionary<string, WebView2> _tabViews = new();
        private readonly Dictionary<string, Task<WebView2?>> _tabViewInitTasks = new();
        private readonly Dictionary<string, Rectangle> _tabBounds = new();
        private readonly Dictionary<string, string> _tabSnapshots = new();
        private readonly Dictionary<string, CoreWebView2DownloadOperation> _downloadOps = new();
        private readonly HashSet<string> _visibleTabIds = new();
        private CoreWebView2Environment? _env;
        private string? _activeTabId;
        private bool _overlayHidden = false;
        private int _overlaySeq = 0;
        private string _flagsFilePath = "";
        private string _customUserAgent = "";
        private bool _adBlockEnabled = true;
        private readonly string _startUrl;

        private static readonly string[] BlockedAdDomains = new[]
        {
            "doubleclick.net",
            "googleadservices.com",
            "googlesyndication.com",
            "adnxs.com",
            "taboola.com",
            "outbrain.com"
        };

        public MainForm(string startUrl)
        {
            _startUrl = startUrl;
            Text = "Astravex Browser (WebView2 v1.0.4402.50)";
            Width = 1320;
            Height = 840;
            BackColor = Color.FromArgb(20, 20, 26);

            _topBar.Dock = DockStyle.Top;
            _topBar.Height = 46;
            _topBar.Padding = new Padding(8);
            _topBar.BackColor = Color.FromArgb(28, 27, 34);

            ConfigureNavButton(_btnBack, "◀", 34, (_, _) => { var c = GetActiveCore(); if (c?.CanGoBack == true) c.GoBack(); });
            ConfigureNavButton(_btnForward, "▶", 34, (_, _) => { var c = GetActiveCore(); if (c?.CanGoForward == true) c.GoForward(); });
            ConfigureNavButton(_btnReload, "↻", 34, (_, _) => GetActiveCore()?.Reload());

            _urlBox.Dock = DockStyle.Fill;
            _urlBox.Font = new Font("Segoe UI", 10.5f);
            _urlBox.BackColor = Color.FromArgb(35, 34, 43);
            _urlBox.ForeColor = Color.White;
            _urlBox.BorderStyle = BorderStyle.FixedSingle;
            _urlBox.Text = _startUrl;
            _urlBox.KeyDown += (_, e) =>
            {
                if (e.KeyCode == Keys.Enter)
                {
                    e.SuppressKeyPress = true;
                    NavigateNormalized(_urlBox.Text, GetActiveCore());
                }
            };

            _btnGo.Text = "Go";
            _btnGo.Dock = DockStyle.Right;
            _btnGo.Width = 56;
            _btnGo.FlatStyle = FlatStyle.Flat;
            _btnGo.BackColor = Color.FromArgb(2, 132, 199);
            _btnGo.ForeColor = Color.White;
            _btnGo.Click += (_, _) => NavigateNormalized(_urlBox.Text, GetActiveCore());

            _chkAdBlock.Text = "AdBlock";
            _chkAdBlock.Checked = true;
            _chkAdBlock.Dock = DockStyle.Right;
            _chkAdBlock.Width = 82;
            _chkAdBlock.ForeColor = Color.LightGray;
            _chkAdBlock.CheckedChanged += (_, _) => _adBlockEnabled = _chkAdBlock.Checked;

            _topBar.Controls.Add(_urlBox);
            _topBar.Controls.Add(_btnGo);
            _topBar.Controls.Add(_chkAdBlock);
            _topBar.Controls.Add(_btnReload);
            _topBar.Controls.Add(_btnForward);
            _topBar.Controls.Add(_btnBack);

            _webView.Dock = DockStyle.Fill;

            Controls.Add(_webView);
            Controls.Add(_topBar);

            Load += async (_, _) => await InitializeEngineAsync();
        }

        private CoreWebView2? GetActiveCore()
        {
            if (!string.IsNullOrEmpty(_activeTabId) && _tabViews.TryGetValue(_activeTabId, out var tv) && tv.CoreWebView2 != null)
                return tv.CoreWebView2;
            return _webView.CoreWebView2;
        }

        private void EmitToHost(object payloadObj)
        {
            var hostCore = _webView.CoreWebView2;
            if (hostCore == null) return;
            try
            {
                string payload = JsonSerializer.Serialize(payloadObj);
                hostCore.PostWebMessageAsJson(payload);
            }
            catch { }
        }

        private void AttachCommonCoreHandlers(CoreWebView2 core, string? tabId)
        {
            ulong latestNavId = 0;
            string lastAttemptedUrl = "";
            core.Settings.IsScriptEnabled = true;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.AreDefaultScriptDialogsEnabled = true;
            core.Settings.AreDefaultContextMenusEnabled = (tabId != null);
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = true;
            core.Settings.IsGeneralAutofillEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = true;
            core.Settings.IsBuiltInErrorPageEnabled = false;
            core.Settings.IsReputationCheckingRequired = true;
            core.Settings.IsPasswordAutosaveEnabled = true;

            if (tabId != null)
            {
                try
                {
                    core.DefaultDownloadDialogOpening += (_, de) =>
                    {
                        de.Handled = true;
                        try { if (core.IsDefaultDownloadDialogOpen) core.CloseDefaultDownloadDialog(); } catch { }
                    };
                }
                catch { }
                core.DownloadStarting += (_, de) =>
                {
                    try
                    {
                        var op = de.DownloadOperation;
                        if (op == null) return;
                        de.Handled = true;
                        try { if (core.IsDefaultDownloadDialogOpen) core.CloseDefaultDownloadDialog(); } catch { }
                        string dlId = "wv2-" + Guid.NewGuid().ToString("N").Substring(0, 12);
                        string fullPath = de.ResultFilePath ?? "";
                        string fileName = string.IsNullOrEmpty(fullPath) ? "download" : Path.GetFileName(fullPath);
                        _downloadOps[dlId] = op;
                        Action<string, string, bool> emitDl = (evName, st, canRes) =>
                        {
                            EmitToHost(new
                            {
                                type = evName,
                                downloadId = dlId,
                                filename = fileName,
                                filePath = fullPath,
                                url = op.Uri ?? "",
                                bytesReceived = op.BytesReceived,
                                totalBytes = op.TotalBytesToReceive.HasValue ? (long)op.TotalBytesToReceive.Value : -1L,
                                canResume = canRes,
                                state = st
                            });
                        };
                        emitDl("download-started", "in_progress", true);
                        op.BytesReceivedChanged += (_, _) => emitDl("download-progress", "in_progress", op.CanResume);
                        op.StateChanged += (_, _) =>
                        {
                            if (op.State == CoreWebView2DownloadState.Completed)
                                emitDl("download-completed", "complete", false);
                            else if (op.State == CoreWebView2DownloadState.Interrupted)
                            {
                                if (op.InterruptReason == CoreWebView2DownloadInterruptReason.UserPaused)
                                    emitDl("download-progress", "paused", true);
                                else
                                    emitDl("download-completed", "interrupted", op.CanResume);
                            }
                            else emitDl("download-progress", "in_progress", op.CanResume);
                        };
                    }
                    catch { }
                };
            }

            // Auto-recover crashed or unresponsive tab renderer processes (rate-limited to prevent reload loops)
            if (tabId != null)
            {
                DateTime lastCrashReloadUtc = DateTime.MinValue;
                core.ProcessFailed += (_, e) =>
                {
                    if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive ||
                        e.ProcessFailedKind == CoreWebView2ProcessFailedKind.FrameRenderProcessExited)
                    {
                        var nowUtc = DateTime.UtcNow;
                        if ((nowUtc - lastCrashReloadUtc).TotalSeconds < 15) return;
                        lastCrashReloadUtc = nowUtc;
                        try { core.Reload(); } catch { }
                    }
                };
            }

            // Keep target="_blank" and popup links inside the tab's native WebView2 engine
            if (tabId != null)
            {
                core.NewWindowRequested += (_, e) =>
                {
                    if (string.IsNullOrWhiteSpace(e.Uri)) return;
                    string u = e.Uri.Trim();
                    if (u.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                        u.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                    {
                        e.Handled = true;
                        EmitToHost(new { type = "open-new-tab", tabId, url = u });
                    }
                    else if (u.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase) ||
                             u.StartsWith("tel:", StringComparison.OrdinalIgnoreCase))
                    {
                        e.Handled = true;
                        try
                        {
                            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo { FileName = u, UseShellExecute = true });
                        }
                        catch { }
                    }
                };
            }

            // Never run AdBlock filtering on the local Astravex React UI shell (tabId == null)
            // Domain-scoped filters ONLY — never "*" which stalls EVERY request on the UI thread!
            if (tabId != null)
            {
                foreach (var adDomain in BlockedAdDomains)
                {
                    try
                    {
                        core.AddWebResourceRequestedFilter($"*://{adDomain}/*", CoreWebView2WebResourceContext.All);
                        core.AddWebResourceRequestedFilter($"*://*.{adDomain}/*", CoreWebView2WebResourceContext.All);
                    }
                    catch { }
                }
                core.WebResourceRequested += (_, e) =>
            {
                if (!_adBlockEnabled || _env == null) return;
                string uri = e.Request.Uri ?? "";
                if (!Uri.TryCreate(uri, UriKind.Absolute, out var parsedUri)) return;
                string host = parsedUri.Host;
                if (string.IsNullOrEmpty(host)) return;
                if (host.EndsWith("googlevideo.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("ytimg.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("ggpht.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("googleusercontent.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("gstatic.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("googleapis.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("youtube.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("youtu.be", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("githubassets.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("githubusercontent.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("github.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("tiktokcdn.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("tiktokcdn-eu.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("tiktokcdn-us.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("ttwstatic.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("tiktokv.com", StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("tiktok.com", StringComparison.OrdinalIgnoreCase) ||
                    uri.Contains("/youtubei/", StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }
                if (BlockedAdDomains.Any(d =>
                    host.Equals(d, StringComparison.OrdinalIgnoreCase) ||
                    host.EndsWith("." + d, StringComparison.OrdinalIgnoreCase)))
                {
                    e.Response = _env.CreateWebResourceResponse(new MemoryStream(Array.Empty<byte>()), 403, "Blocked by Astravex AdShield", "Content-Type: text/plain");
                    try
                    {
                        EmitToHost(new { type = "ad-blocked", tabId, host });
                    }
                    catch { }
                }
                };
            }

            core.SourceChanged += (_, _) =>
            {
                if (tabId == null || tabId == _activeTabId)
                    _urlBox.Text = core.Source;
                EmitToHost(new
                {
                    type = "url-changed",
                    tabId,
                    url = core.Source,
                    title = core.DocumentTitle,
                    favicon = core.FaviconUri,
                    canGoBack = core.CanGoBack,
                    canGoForward = core.CanGoForward
                });
            };

            core.NavigationStarting += (_, e) =>
            {
                latestNavId = e.NavigationId;
                var reqUri = e.Uri ?? "";
                if (!string.IsNullOrWhiteSpace(reqUri) && !reqUri.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                    lastAttemptedUrl = reqUri;
                if ((tabId == null || tabId == _activeTabId) && !string.IsNullOrWhiteSpace(e.Uri) && !e.Uri.StartsWith("https://astravex.local", StringComparison.OrdinalIgnoreCase))
                    _urlBox.Text = e.Uri;
                EmitToHost(new
                {
                    type = "history-state",
                    tabId,
                    url = e.Uri,
                    canGoBack = core.CanGoBack,
                    canGoForward = core.CanGoForward,
                    isLoading = true
                });
            };

            core.NavigationCompleted += (_, e) =>
            {
                var src = core.Source ?? "";
                if (tabId == null || tabId == _activeTabId)
                    _urlBox.Text = src;
                var failedUrl = string.IsNullOrWhiteSpace(lastAttemptedUrl) ? src : lastAttemptedUrl;
                bool isRealFailure = !e.IsSuccess &&
                    e.NavigationId == latestNavId &&
                    e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled &&
                    !src.StartsWith("data:", StringComparison.OrdinalIgnoreCase);

                if (isRealFailure && tabId != null && _tabViews.TryGetValue(tabId, out var failTv))
                {
                    failTv.Visible = false;
                }

                EmitToHost(new
                {
                    type = "url-changed",
                    tabId,
                    url = isRealFailure && !string.IsNullOrWhiteSpace(failedUrl) ? failedUrl : src,
                    title = core.DocumentTitle,
                    favicon = core.FaviconUri,
                    canGoBack = core.CanGoBack,
                    canGoForward = core.CanGoForward,
                    isLoading = false,
                    isSuccess = e.IsSuccess,
                    errorStatus = isRealFailure ? e.WebErrorStatus.ToString() : null
                });
                if (tabId != null && e.IsSuccess && _tabViews.TryGetValue(tabId, out var snapTv))
                {
                    if (!_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId)) && !snapTv.Visible)
                    {
                        snapTv.Visible = true;
                        snapTv.BringToFront();
                    }
                    _ = WarmTabSnapshotAsync(tabId, snapTv);
                }
                else if (isRealFailure && tabId == null)
                {
                    try { core.NavigateToString(BuildAstravexErrorHtml(failedUrl, e.WebErrorStatus.ToString())); } catch { }
                }
            };

            core.FaviconChanged += (_, _) =>
            {
                if (!string.IsNullOrWhiteSpace(core.FaviconUri))
                {
                    EmitToHost(new
                    {
                        type = "favicon-changed",
                        tabId,
                        favicon = core.FaviconUri
                    });
                }
            };

            core.DocumentTitleChanged += (_, _) =>
            {
                if (tabId == null || tabId == _activeTabId)
                {
                    Text = string.IsNullOrWhiteSpace(core.DocumentTitle)
                        ? "Astravex Browser"
                        : $"{core.DocumentTitle} - Astravex Browser";
                }
                EmitToHost(new
                {
                    type = "title-changed",
                    tabId,
                    title = core.DocumentTitle
                });
            };

            core.HistoryChanged += (_, _) =>
            {
                EmitToHost(new
                {
                    type = "history-state",
                    tabId,
                    canGoBack = core.CanGoBack,
                    canGoForward = core.CanGoForward
                });
            };

            if (tabId != null)
            {
                Action emitAudioState = () =>
                {
                    try
                    {
                        EmitToHost(new
                        {
                            type = "audio-state",
                            tabId,
                            hasAudio = core.IsDocumentPlayingAudio && !core.IsMuted
                        });
                    }
                    catch { }
                };
                core.IsDocumentPlayingAudioChanged += (_, _) => emitAudioState();
                core.IsMutedChanged += (_, _) => emitAudioState();
            }
        }

        private static string EscapeHtml(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\\"", "&quot;").Replace("'", "&#39;");
        }

        private static string BuildAstravexErrorHtml(string failedUrl, string errorCode)
        {
            string safeUrl = EscapeHtml(failedUrl ?? "");
            string rawErr = errorCode ?? "ConnectionError";
            string low = rawErr.ToLowerInvariant();
            string title = "أوبس! انقطع خيط الإنترنت";
            string desc = "يبدو أن جهازك غير متصل بالإنترنت أو تعذّر الوصول للموقع الآن.";
            string accent = "#fb7185";
            string bubble = "!";
            if (low.Contains("hostname") || low.Contains("notresolved") || low.Contains("dns"))
            {
                title = "تعذّر العثور على عنوان هذا الموقع"; desc = "تحقق من كتابة الرابط بدون أخطاء إملائية."; accent = "#38bdf8"; bubble = "?";
            }
            else if (low.Contains("timeout") || low.Contains("timedout"))
            {
                title = "انتهى الوقت قبل استجابة الموقع"; desc = "الاتصال بطيء أو الخادم مشغول الآن."; accent = "#f59e0b"; bubble = "...";
            }
            else if (low.Contains("cert") || low.Contains("ssl") || low.Contains("tls"))
            {
                title = "اتصال هذا الموقع غير آمن"; desc = "تم قطع الاتصال لحماية بياناتك بسبب خطأ في الشهادة."; accent = "#f59e0b"; bubble = "!";
            }
            else if (low.Contains("refused") || low.Contains("reset") || low.Contains("cannotconnect"))
            {
                title = "الخادم رفض أو قطع الاتصال"; desc = "قد يكون الموقع تحت الصيانة المؤقتة."; accent = "#fb7185"; bubble = "x";
            }
            else if (low.Contains("http") || low.Contains("server") || low.Contains("500") || low.Contains("502") || low.Contains("503"))
            {
                title = "حدث خطأ داخلي في خادم الموقع"; desc = "المشكلة من طرف الموقع نفسه وليس من جهازك."; accent = "#a78bfa"; bubble = "!";
            }
            string retryHref = string.IsNullOrEmpty(safeUrl) ? "javascript:history.back()" : safeUrl;
            return "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Astravex - " + EscapeHtml(title) + "</title>" +
                "<style>*{box-sizing:border-box;margin:0;padding:0;font-family:'Segoe UI',system-ui,sans-serif}body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#070b18;color:#e2e8f0}.card{max-width:500px;width:100%;background:#10182d;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:28px;text-align:center}.parrot{width:250px;max-width:100%;margin:0 auto 10px;display:block}h1{font-size:20px;margin-bottom:8px}p{font-size:13px;color:#94a3b8;line-height:1.7;margin-bottom:14px}.code{display:inline-block;padding:4px 10px;border-radius:8px;background:rgba(255,255,255,.06);color:" + accent + ";font-family:Consolas,monospace;font-size:11px;margin-bottom:16px;direction:ltr}.btn{display:inline-block;padding:10px 22px;border-radius:12px;background:#0284c7;color:#fff;font-size:13px;font-weight:700;text-decoration:none}</style></head><body><div class='card'>" +
                "<svg viewBox='0 0 270 185' class='parrot'><g><path d='M10 148C45 148 65 160 110 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/><path d='M260 148C225 148 205 160 160 145' fill='none' stroke='#475569' stroke-width='9' stroke-linecap='round'/><rect x='104' y='136' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/><rect x='148' y='136' width='18' height='20' rx='4' fill='#1e293b' stroke='#64748b' stroke-width='2'/><path d='M135 123L138 131L133 134L136 141' fill='none' stroke='#38bdf8' stroke-width='2.4'/><path d='M132 155L138 161M138 155L132 161' stroke='" + accent + "' stroke-width='2.8' stroke-linecap='round'/><ellipse cx='135' cy='94' rx='28' ry='30' fill='#14b8a6'/><ellipse cx='138' cy='101' rx='17' ry='20' fill='#fde68a'/><circle cx='135' cy='59' r='24' fill='#14b8a6'/><path d='M129 36C122 18 134 15 135 34Z' fill='#fb7185'/><path d='M136 35C138 14 149 18 143 37Z' fill='#fbbf24'/><ellipse cx='126' cy='56' rx='10' ry='11' fill='#fff'/><ellipse cx='145' cy='56' rx='10' ry='11' fill='#fff'/><circle cx='126' cy='57' r='3.8' fill='#0f172a'/><circle cx='145' cy='57' r='3.8' fill='#0f172a'/><path d='M129 63Q136 59 144 63Q142 74 135 76Q130 73 129 63Z' fill='#f97316'/><ellipse cx='136' cy='72' rx='4.5' ry='5' fill='#7f1d1d'/><circle cx='198' cy='36' r='18' fill='" + accent + "'/><text x='198' y='43' text-anchor='middle' font-size='20' font-weight='900' fill='#fff'>" + bubble + "</text></g></svg>" +
                "<h1>" + EscapeHtml(title) + "</h1><p>" + EscapeHtml(desc) + "</p><div class='code'>" + EscapeHtml(rawErr) + "</div><br><a class='btn' href='" + retryHref + "'>إعادة المحاولة</a></div></body></html>";
        }

        private async Task<string?> CaptureTabSnapshotAsync(string tabId, WebView2 tv, bool emitNow)
        {
            if (string.IsNullOrEmpty(tabId) || tv == null || tv.IsDisposed || tv.CoreWebView2 == null) return null;
            try
            {
                if (!tv.Visible || tv.Width < 20 || tv.Height < 20) return null;
                using var ms = new MemoryStream();
                var capTask = tv.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, ms);
                if (await Task.WhenAny(capTask, Task.Delay(140)) != capTask) return null;
                await capTask;
                if (ms.Length < 128) return null;
                string dataUrl = "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray());
                if (!_tabSnapshots.ContainsKey(tabId) && _tabSnapshots.Count >= 3)
                {
                    string? evictKey = null;
                    foreach (var k in _tabSnapshots.Keys)
                    {
                        if (k != _activeTabId && k != tabId) { evictKey = k; break; }
                    }
                    if (evictKey != null) _tabSnapshots.Remove(evictKey);
                }
                _tabSnapshots[tabId] = dataUrl;
                if (emitNow) EmitToHost(new { type = "overlay-snapshot", tabId, dataUrl });
                return dataUrl;
            }
            catch { return null; }
        }

        private async Task WarmTabSnapshotAsync(string tabId, WebView2 tv)
        {
            try
            {
                await Task.Delay(500);
                if (_overlayHidden || WindowState == FormWindowState.Minimized || tabId != _activeTabId) return;
                await CaptureTabSnapshotAsync(tabId, tv, true);
            }
            catch { }
        }

        private Task<WebView2?> GetOrCreateTabViewAsync(string tabId)
        {
            if (_tabViews.TryGetValue(tabId, out var existing) && existing.CoreWebView2 != null)
                return Task.FromResult<WebView2?>(existing);
            if (_tabViewInitTasks.TryGetValue(tabId, out var inFlight))
                return inFlight;
            if (_env == null) return Task.FromResult<WebView2?>(null);

            var initTask = CreateTabViewCoreAsync(tabId);
            _tabViewInitTasks[tabId] = initTask;
            return initTask;
        }

        private async Task<WebView2?> CreateTabViewCoreAsync(string tabId)
        {
            try
            {
                if (_env == null) return null;
                bool hasSavedBounds = _tabBounds.TryGetValue(tabId, out var savedRect);
                var initialBounds = hasSavedBounds
                    ? savedRect
                    : new Rectangle(0, _topBar.Visible ? _topBar.Height : 112, Math.Max(100, ClientSize.Width), Math.Max(100, ClientSize.Height - (_topBar.Visible ? _topBar.Height : 112)));
                bool shouldBeVisible = hasSavedBounds && !_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId));
                var tabView = new WebView2
                {
                    Visible = shouldBeVisible,
                    BackColor = Color.FromArgb(14, 16, 26),
                    Bounds = initialBounds
                };
                _tabViews[tabId] = tabView;
                Controls.Add(tabView);
                if (shouldBeVisible && tabId == _activeTabId)
                    tabView.BringToFront();

                await tabView.EnsureCoreWebView2Async(_env);
                if (!string.IsNullOrEmpty(_customUserAgent))
                    tabView.CoreWebView2.Settings.UserAgent = _customUserAgent;
                AttachCommonCoreHandlers(tabView.CoreWebView2, tabId);
                return tabView;
            }
            catch
            {
                _tabViews.Remove(tabId);
                return null;
            }
            finally
            {
                _tabViewInitTasks.Remove(tabId);
            }
        }

        private void ConfigureNavButton(Button btn, string text, int width, EventHandler onClick)
        {
            btn.Text = text;
            btn.Dock = DockStyle.Left;
            btn.Width = width;
            btn.FlatStyle = FlatStyle.Flat;
            btn.FlatAppearance.BorderSize = 0;
            btn.ForeColor = Color.White;
            btn.BackColor = Color.FromArgb(43, 42, 51);
            btn.Click += onClick;
        }

        private async Task InitializeEngineAsync()
        {
            try
            {
                string profileDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "AstravexBrowser",
                    "WebView2Profile"
                );
                Directory.CreateDirectory(profileDir);

                _flagsFilePath = Path.Combine(profileDir, "engine_flags_v4.txt");
                long totalRamGb = Math.Max(4, GC.GetGCMemoryInfo().TotalAvailableMemoryBytes / (1024L * 1024L * 1024L));
                long diskCacheBytes = totalRamGb >= 12
                    ? 128L * 1024L * 1024L
                    : totalRamGb >= 6
                        ? 96L * 1024L * 1024L
                        : 64L * 1024L * 1024L;
                int v8HeapMb = totalRamGb >= 12 ? 256 : totalRamGb >= 6 ? 192 : 128;

                string activeFlags = $"--process-per-site --renderer-process-limit=2 --js-flags=--max-old-space-size={v8HeapMb} --disk-cache-size={diskCacheBytes} --disable-features=msWebOOUI,msPdfOOUI,msEdgeShoppingUI,msEdgeCollections,msEdgeSidebarV2,msEdgeDiscover,msEdgeTranslate,msEdgeReadAloud,msEdgeWallet,msEdgeRewards,msEdgeSpeechRecognition,msEdgeWebCapture,msEdgeVisualSearch,Translate,MediaRouter,OptimizationHints,AutofillServerCommunication,InterestFeedContentSuggestions,BackForwardCache,WebGPUService --disable-background-networking --disable-component-update --disable-sync --disable-domain-reliability --disable-breakpad --disable-crash-reporter --no-pings --disable-default-apps --disable-speech-api --disable-client-side-phishing-detection --disable-hang-monitor --metrics-recording-only";
                if (File.Exists(_flagsFilePath))
                {
                    string savedFlags = File.ReadAllText(_flagsFilePath).Trim();
                    if (!string.IsNullOrWhiteSpace(savedFlags)) activeFlags = savedFlags;
                }

                var options = new CoreWebView2EnvironmentOptions(activeFlags);
                _env = await CoreWebView2Environment.CreateAsync(null, profileDir, options);
                await _webView.EnsureCoreWebView2Async(_env);

                var core = _webView.CoreWebView2;
                AttachCommonCoreHandlers(core, null);

            // Bridge matching window.BrowserBridge contract (supports multi-tab tabId + single-tab fallback)
            core.WebMessageReceived += async (_, e) =>
            {
                try
                {
                    using var doc = JsonDocument.Parse(e.WebMessageAsJson);
                    var root = doc.RootElement;
                    string msgType = root.TryGetProperty("action", out var aProp)
                        ? aProp.GetString() ?? ""
                        : (root.TryGetProperty("type", out var tProp) ? tProp.GetString() ?? "" : "");
                    string? tabId = root.TryGetProperty("tabId", out var tidProp)
                        ? tidProp.GetString()?.Trim()
                        : null;
                    if (string.IsNullOrEmpty(tabId)) tabId = null;

                    switch (msgType)
                    {
                        case "selectTab":
                            if (tabId != null)
                            {
                                bool asSplit = root.TryGetProperty("asSplit", out var spProp) && spProp.GetBoolean();
                                if (!asSplit)
                                {
                                    _activeTabId = tabId;
                                    _visibleTabIds.Clear();
                                }
                                _visibleTabIds.Add(tabId);
                                var tv = await GetOrCreateTabViewAsync(tabId);
                                foreach (var kv in _tabViews)
                                {
                                    bool keepVisible = kv.Key == tabId || kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key);
                                    kv.Value.Visible = !_overlayHidden && keepVisible;
                                    try
                                    {
                                        if (kv.Value.CoreWebView2 != null)
                                        {
                                            if (keepVisible)
                                            {
                                                kv.Value.CoreWebView2.Resume();
                                                kv.Value.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal;
                                            }
                                            else
                                            {
                                                kv.Value.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                                                if (!kv.Value.CoreWebView2.IsDocumentPlayingAudio)
                                                    _ = kv.Value.CoreWebView2.TrySuspendAsync();
                                            }
                                        }
                                    }
                                    catch { }
                                }
                                if (tv != null && !_overlayHidden)
                                    tv.BringToFront();
                            }
                            break;
                        case "closeTab":
                            if (tabId != null)
                            {
                                _tabViewInitTasks.Remove(tabId);
                                _visibleTabIds.Remove(tabId);
                                _tabBounds.Remove(tabId);
                                _tabSnapshots.Remove(tabId);
                                if (_tabViews.TryGetValue(tabId, out var closingView))
                                {
                                    _tabViews.Remove(tabId);
                                    Controls.Remove(closingView);
                                    closingView.Dispose();
                                }
                                if (_activeTabId == tabId) _activeTabId = null;
                            }
                            break;
                        case "navigate":
                            if (root.TryGetProperty("url", out var urlProp))
                            {
                                string nextUrl = urlProp.GetString() ?? "";
                                if (tabId != null)
                                {
                                    var tv = await GetOrCreateTabViewAsync(tabId);
                                    if (tv?.CoreWebView2 != null)
                                        NavigateNormalized(nextUrl, tv.CoreWebView2);
                                }
                                else
                                {
                                    NavigateNormalized(nextUrl, core);
                                }
                            }
                            break;
                        case "setUserAgent":
                            {
                                string nextUa = "";
                                if (root.TryGetProperty("ua", out var uaShort)) nextUa = uaShort.GetString()?.Trim() ?? "";
                                else if (root.TryGetProperty("userAgent", out var uaLong)) nextUa = uaLong.GetString()?.Trim() ?? "";
                                if (!string.IsNullOrEmpty(nextUa))
                                {
                                    _customUserAgent = nextUa;
                                    core.Settings.UserAgent = nextUa;
                                    foreach (var tv in _tabViews.Values)
                                    {
                                        if (tv.CoreWebView2 != null)
                                        {
                                            tv.CoreWebView2.Settings.UserAgent = nextUa;
                                            tv.CoreWebView2.Reload();
                                        }
                                    }
                                }
                            }
                            break;
                        case "goBack":
                            {
                                var target = tabId != null && _tabViews.TryGetValue(tabId, out var tv) ? tv.CoreWebView2 : core;
                                if (target?.CanGoBack == true) target.GoBack();
                            }
                            break;
                        case "goForward":
                            {
                                var target = tabId != null && _tabViews.TryGetValue(tabId, out var tv) ? tv.CoreWebView2 : core;
                                if (target?.CanGoForward == true) target.GoForward();
                            }
                            break;
                        case "reload":
                            {
                                var target = tabId != null && _tabViews.TryGetValue(tabId, out var tv) ? tv.CoreWebView2 : core;
                                target?.Reload();
                            }
                            break;
                        case "setMuted":
                            if (root.TryGetProperty("muted", out var mutedProp))
                            {
                                bool isMuted = mutedProp.GetBoolean();
                                var target = tabId != null && _tabViews.TryGetValue(tabId, out var tv) ? tv.CoreWebView2 : core;
                                if (target != null) target.IsMuted = isMuted;
                            }
                            break;
                        case "setZoom":
                            if (root.TryGetProperty("zoomPercent", out var zpProp))
                            {
                                double factor = Math.Clamp(zpProp.GetDouble() / 100.0, 0.25, 3.0);
                                var tv = tabId != null && _tabViews.TryGetValue(tabId, out var foundTv) ? foundTv : _webView;
                                if (tv != null) tv.ZoomFactor = factor;
                            }
                            break;
                        case "openDevTools":
                            {
                                var target = tabId != null && _tabViews.TryGetValue(tabId, out var tv) ? tv.CoreWebView2 : core;
                                target?.OpenDevToolsWindow();
                            }
                            break;
                        case "setOverlayHidden":
                            if (root.TryGetProperty("hidden", out var ovProp))
                            {
                                bool nextHidden = ovProp.GetBoolean();
                                _overlaySeq++;
                                int mySeq = _overlaySeq;
                                _overlayHidden = nextHidden;
                                if (nextHidden)
                                {
                                    var toSnap = new List<KeyValuePair<string, WebView2>>();
                                    foreach (var kv in _tabViews)
                                    {
                                        if (kv.Value.Visible && (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key)))
                                        {
                                            if (_tabSnapshots.TryGetValue(kv.Key, out var cached) && !string.IsNullOrEmpty(cached))
                                                EmitToHost(new { type = "overlay-snapshot", tabId = kv.Key, dataUrl = cached });
                                            toSnap.Add(kv);
                                        }
                                    }
                                    foreach (var kv in toSnap)
                                    {
                                        if (mySeq != _overlaySeq || !_overlayHidden) break;
                                        await CaptureTabSnapshotAsync(kv.Key, kv.Value, true);
                                    }
                                    if (mySeq != _overlaySeq || !_overlayHidden) break;
                                    await Task.Delay(20);
                                    if (mySeq != _overlaySeq || !_overlayHidden) break;
                                    foreach (var kv in _tabViews) kv.Value.Visible = false;
                                }
                                else
                                {
                                    foreach (var kv in _tabViews)
                                    {
                                        bool shouldShow = (kv.Key == _activeTabId || _visibleTabIds.Contains(kv.Key));
                                        kv.Value.Visible = shouldShow;
                                        if (shouldShow && _tabBounds.TryGetValue(kv.Key, out var bRect))
                                            kv.Value.Bounds = bRect;
                                        if (shouldShow && kv.Key == _activeTabId)
                                            kv.Value.BringToFront();
                                    }
                                }
                            }
                            break;
                        case "pauseDownload":
                            if (root.TryGetProperty("downloadId", out var pdProp))
                            {
                                string dlId = pdProp.GetString() ?? "";
                                if (_downloadOps.TryGetValue(dlId, out var op)) { try { op.Pause(); } catch { } }
                            }
                            break;
                        case "resumeDownload":
                            if (root.TryGetProperty("downloadId", out var rdProp))
                            {
                                string dlId = rdProp.GetString() ?? "";
                                if (_downloadOps.TryGetValue(dlId, out var op)) { try { op.Resume(); } catch { } }
                            }
                            break;
                        case "cancelDownload":
                            if (root.TryGetProperty("downloadId", out var cdProp))
                            {
                                string dlId = cdProp.GetString() ?? "";
                                if (_downloadOps.TryGetValue(dlId, out var op)) { try { op.Cancel(); } catch { } }
                            }
                            break;
                        case "hideWeb":
                        case "hideContent":
                            if (tabId != null)
                            {
                                _visibleTabIds.Remove(tabId);
                                if (_activeTabId == tabId) _activeTabId = null;
                                if (_tabViews.TryGetValue(tabId, out var hideTv))
                                {
                                    hideTv.Visible = false;
                                    try
                                    {
                                        if (hideTv.CoreWebView2 != null)
                                            hideTv.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                                    }
                                    catch { }
                                }
                            }
                            else
                            {
                                _visibleTabIds.Clear();
                                foreach (var kv in _tabViews)
                                {
                                    kv.Value.Visible = false;
                                    try
                                    {
                                        if (kv.Value.CoreWebView2 != null)
                                            kv.Value.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                                    }
                                    catch { }
                                }
                                if (_tabViews.Count == 0)
                                    _webView.Visible = false;
                            }
                            break;
                        case "setBounds":
                            if (root.TryGetProperty("x", out var xP) &&
                                root.TryGetProperty("y", out var yP) &&
                                root.TryGetProperty("width", out var wP) &&
                                root.TryGetProperty("height", out var hP))
                            {
                                double xVal = xP.GetDouble();
                                double yVal = yP.GetDouble();
                                double wVal = wP.GetDouble();
                                double hVal = hP.GetDouble();
                                double dpr = root.TryGetProperty("dpr", out var dprP) && dprP.GetDouble() > 0
                                    ? dprP.GetDouble()
                                    : Math.Max(1.0, DeviceDpi / 96.0);
                                int bx = _webView.Left + (int)Math.Round(xVal * dpr);
                                int by = _webView.Top + (int)Math.Round(yVal * dpr);
                                int bw = Math.Max(20, (int)Math.Round(wVal * dpr));
                                int bh = Math.Max(20, (int)Math.Round(hVal * dpr));
                                var rect = new Rectangle(bx, by, bw, bh);
                                if (tabId != null)
                                {
                                    bool asSplit = root.TryGetProperty("asSplit", out var spBProp) && spBProp.GetBoolean();
                                    _tabBounds[tabId] = rect;
                                    _visibleTabIds.Add(tabId);
                                    if (!asSplit && _activeTabId == null)
                                        _activeTabId = tabId;
                                    var tv = await GetOrCreateTabViewAsync(tabId);
                                    if (tv != null)
                                    {
                                        tv.Bounds = rect;
                                        bool isVisibleNow = !_overlayHidden && (tabId == _activeTabId || _visibleTabIds.Contains(tabId));
                                        tv.Visible = isVisibleNow;
                                        if (isVisibleNow)
                                            tv.BringToFront();
                                    }
                                }
                                else
                                {
                                    _webView.Bounds = rect;
                                    _webView.Visible = true;
                                }
                            }
                            break;
                        case "setAdBlockEnabled":
                            if (root.TryGetProperty("enabled", out var abProp))
                            {
                                _adBlockEnabled = abProp.GetBoolean();
                                _chkAdBlock.Checked = _adBlockEnabled;
                            }
                            break;
                        case "saveFlags":
                            if (root.TryGetProperty("flags", out var fProp))
                            {
                                string nextFlags = fProp.GetString()?.Trim() ?? "";
                                if (!string.IsNullOrEmpty(nextFlags) && !string.IsNullOrEmpty(_flagsFilePath))
                                    File.WriteAllText(_flagsFilePath, nextFlags);
                            }
                            break;
                        case "restartApp":
                            Application.Restart();
                            Environment.Exit(0);
                            break;
                    }
                }
                catch { }
            };

            string? distDir = FindBuiltUiFolder();
            if (distDir != null)
            {
                // Host Astravex's own React + CSS UI shell; every website tab runs directly in its own native Chromium WebView2
                _topBar.Visible = false;
                core.SetVirtualHostNameToFolderMapping(
                    "astravex.local",
                    distDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );
                core.Navigate("https://astravex.local/index.html?standalone=1");
            }
            else
            {
                // Standalone fallback when dist/ has not been copied yet: open start URL directly in native WebView2
                NavigateNormalized(_startUrl, core);
            }
            }
            catch (WebView2RuntimeNotFoundException)
            {
                var choice = MessageBox.Show(
                    "محرك عرض Astravex المستقل غير مثبّت على هذا الجهاز.\nهل تريد فتح تنزيل المثبّت الرسمي الآن؟",
                    "Astravex Engine Setup",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Warning
                );
                if (choice == DialogResult.Yes)
                {
                    try
                    {
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                        {
                            FileName = "https://go.microsoft.com/fwlink/p/?LinkId=2124701",
                            UseShellExecute = true
                        });
                    }
                    catch { }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    $"تعذّر تهيئة محرك Astravex المستقل:\n{ex.Message}",
                    "Astravex Engine Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static string? FindBuiltUiFolder()
        {
            string[] candidates = new[]
            {
                Path.Combine(AppContext.BaseDirectory, "dist"),
                Path.Combine(Directory.GetCurrentDirectory(), "dist"),
                Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "dist")),
                Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "dist")),
                Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "dist")),
            };
            foreach (var dir in candidates)
            {
                if (File.Exists(Path.Combine(dir, "index.html")))
                    return dir;
            }
            return null;
        }

        private void NavigateNormalized(string raw, CoreWebView2? targetCore)
        {
            if (targetCore == null) return;
            string s = (raw ?? "").Trim();
            if (string.IsNullOrEmpty(s)) return;
            string target;
            if (s.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                s.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                target = s;
            }
            else if (s.Contains('.') && !s.Contains(' '))
            {
                target = "https://" + s;
            }
            else
            {
                target = "https://www.google.com/search?q=" + Uri.EscapeDataString(s);
            }
            targetCore.Navigate(target);
        }
    }
}
`;

      const runBat = `@echo off
echo Restoring Microsoft.Web.WebView2 v1.0.4402.50 and running Astravex Browser...
dotnet restore
dotnet run
pause
`;

      const readmeAr = `متصفح Astravex v17.4 + Astravex Lite لويندوز (بناء ملف EXE أصلي تلقائياً)
================================================================
كل شيء داخل حزمة واحدة:

أبرز التطورات في v17.4:
- إصلاح الكليك يمين (قائمة السياق) داخل جميع المواقع والصفحات.
- فتح الروابط التي تضغط عليها في تاب جديد تلقائياً.
- واجهة المتصفح الكاملة والسريعة بدون أي واجهات إضافية غير ضرورية.
- إضافة رابط ملف APK وصانع APK التلقائي للأندرويد داخل قائمة Astravex-Setup.bat (خيار [10]).
- إضافة ملف مثبّت الجوال التفاعلي Astravex-Mobile-Installer.html الذي يشتغل باللمس مباشرة على الجوال (خيار [11]).
- ترقية شريط العنوان ومدير التبويبات (نسخ رابط نظيف، إغلاق المكرر، استرجاع المغلق، كتم الصوت، تنويم الخامل).

طريقة التثبيت وبناء ملف AstravexBrowser.exe الأصلي:
1. اضغط مرتين على: Astravex-Setup.bat
   - يبني لك ملف AstravexBrowser.exe الأصلي تلقائياً باستخدام أداة ويندوز المدمجة (csc.exe) دون أي برامج تطوير
   - يتحقق من محرك العرض المستقل الخاص بـ Astravex ويثبته تلقائياً إن لزم
   - يثبت المتصفح داخل %LOCALAPPDATA%\\AstravexBrowser\\app
   - ينشئ اختصارين على سطح المكتب وقائمة ابدأ (Astravex Browser و Astravex Lite)
   - يربط التطبيق بإعدادات ويندوز (التطبيقات المثبتة -> إلغاء التثبيت)
   - يمكنك أيضاً استخدام ملف .github/workflows/build-windows-exe.yml على GitHub لبناء ملف EXE مستقل تماماً.

2. لإلغاء التثبيت لاحقاً:
   من إعدادات ويندوز -> التطبيقات -> Astravex Browser -> إلغاء التثبيت (أو عبر تشغيل Uninstall-Astravex.bat مباشرة).
`;

      const zipEntries: ZipEntryItem[] = [
        { name: 'Astravex-WebView2-App/Astravex-Setup.bat', content: setupBat },
        { name: 'Astravex-WebView2-App/Restore-File-Icons.bat', content: RESTORE_FILE_ICONS_BAT },
        { name: 'Astravex-WebView2-App/Uninstall-Astravex.bat', content: UNINSTALL_ASTRAVEX_BAT },
        { name: 'Astravex-WebView2-App/README-AR.txt', content: readmeAr },
        { name: 'Astravex-WebView2-App/AstravexZeroTools.cs', content: ASTRAVEX_ZERO_TOOLS_CS },
        { name: 'Astravex-WebView2-App/dev-source/AstravexWebView2.csproj', content: csproj },
        { name: 'Astravex-WebView2-App/dev-source/Program.cs', content: programCs },
        { name: 'Astravex-WebView2-App/dev-source/MainForm.cs', content: mainFormCs },
        { name: 'Astravex-WebView2-App/dev-source/Build-And-Run-WebView2.bat', content: runBat },
        { name: 'Astravex-WebView2-App/.github/workflows/build-windows-exe.yml', content: GITHUB_ACTIONS_WINDOWS_EXE_YML },
        { name: 'Astravex-WebView2-App/Microsoft.Web.WebView2.nuspec', content: nuspecContent },
        { name: 'Astravex-WebView2-App/LICENSE.txt', content: licenseContent },
        { name: 'Astravex-WebView2-App/NOTICE.txt', content: noticeContent },
      ];

      const winIcon = getBundledWindowsIcon();
      if (winIcon) {
        zipEntries.push({ name: 'Astravex-WebView2-App/astravex.ico', content: winIcon });
      }

      const dlls = await getPrebundledWebView2Dlls();
      if (dlls) {
        zipEntries.push(
          { name: 'Astravex-WebView2-App/Microsoft.Web.WebView2.Core.dll', content: dlls.coreDll },
          { name: 'Astravex-WebView2-App/Microsoft.Web.WebView2.WinForms.dll', content: dlls.winFormsDll },
          { name: 'Astravex-WebView2-App/WebView2Loader.dll', content: dlls.loaderDll }
        );
      }

      const distEntries = collectBuiltDistEntries('Astravex-WebView2-App');
      for (const de of distEntries) {
        zipEntries.push(de);
      }

      const zip = buildZipBuffer(zipEntries);

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Windows-WebView2-Ready.zip"');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package WebView2 C# app' });
    }
  };
  app.get('/api/webview2-desktop-package', handleWindowsWebView2Package);
  app.get('/api/windows-ready-package', handleWindowsWebView2Package);

  // 10c. Universal Code Compiler & Multi-Language Runner (Local Sandbox + Wandbox + Piston Fallback)
  app.post('/api/code/run', async (req, res) => {
    const language = String(req.body?.language || 'cpp').trim().toLowerCase();
    const code = String(req.body?.code || '');
    const stdin = String(req.body?.stdin || '');
    if (!code.trim()) {
      return res.status(400).json({ error: 'الكود فارغ' });
    }
    if (code.length > 60000) {
      return res.status(400).json({ error: 'حجم الكود يتجاوز الحد المسموح (60KB)' });
    }

    const runSpawnWithStdin = (
      cmd: string,
      args: string[],
      cwd: string,
      input: string,
      timeoutMs = 5000
    ): Promise<{ status: number; stdout: string; stderr: string }> =>
      new Promise((resolve, reject) => {
        const child = spawn(cmd, args, {
          cwd,
          env: { PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin', HOME: cwd },
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        let killedByTimeout = false;
        const capBytes = 128 * 1024;
        const timer = setTimeout(() => {
          killedByTimeout = true;
          try {
            child.kill('SIGKILL');
          } catch {}
        }, timeoutMs);
        child.stdout.on('data', (chunk: Buffer) => {
          if (stdout.length < capBytes) stdout += chunk.toString('utf8');
        });
        child.stderr.on('data', (chunk: Buffer) => {
          if (stderr.length < capBytes) stderr += chunk.toString('utf8');
        });
        child.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        child.on('close', (codeExit) => {
          clearTimeout(timer);
          if (killedByTimeout) {
            stderr += (stderr ? '\n' : '') + `Execution timed out after ${timeoutMs}ms`;
          }
          resolve({ status: Number(codeExit ?? 0), stdout, stderr });
        });
        try {
          if (input) child.stdin.write(input);
          child.stdin.end();
        } catch {}
      });

    const runJsInVm = (jsSource: string, inputText: string): { status: number; stdout: string; stderr: string } => {
      const outLines: string[] = [];
      const errLines: string[] = [];
      const fmt = (args: unknown[]) =>
        args
          .map((a) => {
            if (typeof a === 'string') return a;
            try {
              return JSON.stringify(a);
            } catch {
              return String(a);
            }
          })
          .join(' ');
      const stdinLines = inputText.replace(/\r\n/g, '\n').split('\n');
      let stdinIdx = 0;
      const sandbox: Record<string, any> = {
        console: {
          log: (...a: unknown[]) => outLines.push(fmt(a)),
          info: (...a: unknown[]) => outLines.push(fmt(a)),
          warn: (...a: unknown[]) => errLines.push('[WARN] ' + fmt(a)),
          error: (...a: unknown[]) => errLines.push(fmt(a)),
        },
        readline: () => (stdinIdx < stdinLines.length ? stdinLines[stdinIdx++] : ''),
        prompt: () => (stdinIdx < stdinLines.length ? stdinLines[stdinIdx++] : ''),
        Math,
        Date,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        RegExp,
        Error,
        Promise,
      };
      try {
        vm.runInNewContext(jsSource, sandbox, { timeout: 3000 });
        return { status: 0, stdout: outLines.join('\n'), stderr: errLines.join('\n') };
      } catch (vmErr: any) {
        errLines.push(String(vmErr?.message || vmErr));
        return { status: 1, stdout: outLines.join('\n'), stderr: errLines.join('\n') };
      }
    };

    // 1. Fast Local Execution (JavaScript, TypeScript, Python, C++, C, Bash)
    if (language === 'javascript' || language === 'js') {
      const result = runJsInVm(code, stdin);
      return res.json({
        ok: true,
        language,
        compiler: 'astravex-node-vm',
        status: String(result.status),
        stdout: result.stdout,
        stderr: result.stderr,
        compilerOutput: '',
        compilerError: '',
      });
    }

    if (language === 'typescript' || language === 'ts') {
      try {
        const esbuildMod = await import('esbuild');
        const transformed = await esbuildMod.transform(code, { loader: 'ts', target: 'es2022', format: 'cjs' });
        const result = runJsInVm(transformed.code, stdin);
        return res.json({
          ok: true,
          language,
          compiler: 'astravex-esbuild-vm',
          status: String(result.status),
          stdout: result.stdout,
          stderr: result.stderr,
          compilerOutput: '',
          compilerError: '',
        });
      } catch (tsErr: any) {
        if (/SyntaxError|Transform failed/i.test(String(tsErr?.message || ''))) {
          return res.json({
            ok: true,
            language,
            compiler: 'astravex-esbuild-vm',
            status: '1',
            stdout: '',
            stderr: '',
            compilerOutput: '',
            compilerError: String(tsErr?.message || tsErr),
          });
        }
      }
    }

    if (language === 'python' || language === 'cpp' || language === 'c' || language === 'bash') {
      let tmpDir = '';
      try {
        tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ax-run-'));
        if (language === 'python') {
          const pyFile = path.join(tmpDir, 'main.py');
          await fs.promises.writeFile(pyFile, code, 'utf8');
          const r = await runSpawnWithStdin('python3', ['-I', pyFile], tmpDir, stdin, 5000);
          return res.json({
            ok: true,
            language,
            compiler: 'local-python3',
            status: String(r.status),
            stdout: r.stdout,
            stderr: r.stderr,
            compilerOutput: '',
            compilerError: '',
          });
        }
        if (language === 'bash') {
          const shFile = path.join(tmpDir, 'script.sh');
          await fs.promises.writeFile(shFile, code, 'utf8');
          const r = await runSpawnWithStdin('bash', [shFile], tmpDir, stdin, 5000);
          return res.json({
            ok: true,
            language,
            compiler: 'local-bash',
            status: String(r.status),
            stdout: r.stdout,
            stderr: r.stderr,
            compilerOutput: '',
            compilerError: '',
          });
        }
        if (language === 'cpp' || language === 'c') {
          const isCpp = language === 'cpp';
          const srcFile = path.join(tmpDir, isCpp ? 'main.cpp' : 'main.c');
          const binFile = path.join(tmpDir, 'prog');
          await fs.promises.writeFile(srcFile, code, 'utf8');
          const compArgs = isCpp
            ? ['-std=c++20', '-O2', '-Wall', srcFile, '-o', binFile]
            : ['-std=c17', '-O2', '-Wall', srcFile, '-o', binFile];
          const comp = await runSpawnWithStdin(isCpp ? 'g++' : 'gcc', compArgs, tmpDir, '', 8000);
          if (comp.status !== 0) {
            return res.json({
              ok: true,
              language,
              compiler: isCpp ? 'local-g++' : 'local-gcc',
              status: String(comp.status),
              stdout: '',
              stderr: '',
              compilerOutput: comp.stdout,
              compilerError: comp.stderr || 'Compilation failed',
            });
          }
          const exec = await runSpawnWithStdin(binFile, [], tmpDir, stdin, 5000);
          return res.json({
            ok: true,
            language,
            compiler: isCpp ? 'local-g++' : 'local-gcc',
            status: String(exec.status),
            stdout: exec.stdout,
            stderr: exec.stderr,
            compilerOutput: comp.stderr,
            compilerError: '',
          });
        }
      } catch {
        // Fall through to remote compiler fallback if local binary missing
      } finally {
        if (tmpDir) {
          await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
        }
      }
    }

    const WANDBOX_COMPILERS: Record<string, { compiler: string; options?: string }> = {
      cpp: { compiler: 'gcc-head', options: 'warning,gnu++20' },
      c: { compiler: 'gcc-head-c', options: 'warning,c17' },
      python: { compiler: 'cpython-head' },
      javascript: { compiler: 'nodejs-head' },
      typescript: { compiler: 'typescript-5.0.4' },
      rust: { compiler: 'rust-head' },
      go: { compiler: 'go-head' },
      java: { compiler: 'openjdk-head' },
      php: { compiler: 'php-head' },
      ruby: { compiler: 'ruby-head' },
      sql: { compiler: 'sqlite-head' },
      bash: { compiler: 'bash' },
    };
    const PISTON_RUNTIMES: Record<string, { language: string; version: string; filename: string }> = {
      cpp: { language: 'c++', version: '*', filename: 'main.cpp' },
      c: { language: 'c', version: '*', filename: 'main.c' },
      python: { language: 'python', version: '*', filename: 'main.py' },
      javascript: { language: 'javascript', version: '*', filename: 'main.js' },
      typescript: { language: 'typescript', version: '*', filename: 'main.ts' },
      rust: { language: 'rust', version: '*', filename: 'main.rs' },
      go: { language: 'go', version: '*', filename: 'main.go' },
      java: { language: 'java', version: '*', filename: 'Main.java' },
      php: { language: 'php', version: '*', filename: 'main.php' },
      ruby: { language: 'ruby', version: '*', filename: 'main.rb' },
      sql: { language: 'sqlite3', version: '*', filename: 'main.sql' },
      bash: { language: 'bash', version: '*', filename: 'main.sh' },
    };

    const spec = WANDBOX_COMPILERS[language];
    if (!spec) {
      return res.status(400).json({ error: `اللغة غير مدعومة للتشغيل: ${language}` });
    }

    let lastStatus = 502;
    try {
      const wbRes = await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compiler: spec.compiler,
          code,
          stdin,
          ...(spec.options ? { options: spec.options } : {}),
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (wbRes.ok) {
        const data: any = await wbRes.json().catch(() => ({}));
        return res.json({
          ok: true,
          language,
          compiler: spec.compiler,
          status: data?.status ?? '0',
          stdout: String(data?.program_output || ''),
          stderr: String(data?.program_error || ''),
          compilerOutput: String(data?.compiler_output || ''),
          compilerError: String(data?.compiler_error || ''),
        });
      }
      lastStatus = wbRes.status;
    } catch {}

    // Remote Fallback 2: Piston API
    const pistonSpec = PISTON_RUNTIMES[language];
    if (pistonSpec) {
      try {
        const pRes = await fetch('https://emkc.org/api/v2/piston/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language: pistonSpec.language,
            version: pistonSpec.version,
            files: [{ name: pistonSpec.filename, content: code }],
            stdin,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (pRes.ok) {
          const pData: any = await pRes.json().catch(() => ({}));
          return res.json({
            ok: true,
            language,
            compiler: `piston-${pistonSpec.language}`,
            status: String(pData?.run?.code ?? pData?.compile?.code ?? '0'),
            stdout: String(pData?.run?.stdout || ''),
            stderr: String(pData?.run?.stderr || ''),
            compilerOutput: String(pData?.compile?.stdout || ''),
            compilerError: String(pData?.compile?.stderr || ''),
          });
        }
        lastStatus = pRes.status;
      } catch {}
    }

    return res.status(502).json({ error: `تعذر الوصول لمترجم ${language} الآن (HTTP ${lastStatus})` });
  });

  // 10d. CodeStudio AI Designer & Universal Coder powered by Gemini 4 Hydrogen
  app.post('/api/code/ai', async (req, res) => {
    const uiLang = String(req.body?.uiLanguage || 'ar').toLowerCase();
    const isArUi = uiLang === 'ar';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(400).json({
        error: isArUi
          ? 'خدمة Gemini 4 Hydrogen تتطلب توفر مفتاح GEMINI_API_KEY على الخادم.'
          : 'CodeStudio AI requires GEMINI_API_KEY configured on the server.',
      });
    }
    const creditCheck = consumeAiCredits(req, 2);
    if (!creditCheck.allowed) {
      return res.status(429).json({
        code: 429,
        credits: creditCheck,
        error: isArUi
          ? `تم الوصول للحد الأقصى من رصيد الذكاء الاصطناعي (${creditCheck.max} رصيد). انتظر قليلاً للتجديد.`
          : `Net Credits cap reached (${creditCheck.max} credits). Please wait briefly for window reset.`,
      });
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const language = typeof req.body?.language === 'string' ? req.body.language.trim().toLowerCase() : 'html';
    const currentCode = typeof req.body?.currentCode === 'string' ? req.body.currentCode.slice(0, 200000) : '';
    const stderr = typeof req.body?.stderr === 'string' ? req.body.stderr.slice(0, 8000) : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-16) : [];
    const isFollowUp = Boolean(req.body?.isFollowUp);
    const rawThinkingMode = typeof req.body?.thinkingMode === 'string' ? req.body.thinkingMode.trim().toLowerCase() : 'auto';

    if (!prompt) {
      return res.status(400).json({ error: isArUi ? 'يرجى كتابة طلبك للذكاء الاصطناعي أولاً.' : 'Please enter your prompt first.' });
    }
    if (prompt.length > 16000) {
      return res.status(400).json({ error: isArUi ? 'النص المطلوب طويل جداً (الحد 16000 حرف).' : 'Prompt too long (max 16000 chars).' });
    }

    const ALLOWED_LANGS = new Set([
      'html',
      'cpp',
      'c',
      'python',
      'javascript',
      'typescript',
      'rust',
      'go',
      'java',
      'php',
      'ruby',
      'sql',
    ]);
    const safeLang = ALLOWED_LANGS.has(language) ? language : 'html';
    const wantsFreshStart =
      /ابد[أا]\s*من\s*(الصفر|جديد)|امسح\s*الكل|مشروع\s*جديد|اعادة\s*بناء\s*كامل|from\s*scratch|start\s*over|rewrite\s*everything/i.test(
        prompt,
      );
    const shouldPatchIncrementally = isFollowUp && Boolean(currentCode.trim()) && !wantsFreshStart;

    const systemInstruction = `You are Gemini 4 Hydrogen inside Astravex CodeStudio — an elite full-stack software engineer, UI/UX web designer, game developer, and systems programmer.
Your mission: fulfill ANYTHING the user asks you to build, design, code, fix, or upgrade cleanly and completely.

CRITICAL INCREMENTAL CONTINUITY RULES:
${
  shouldPatchIncrementally
    ? `- THIS IS A FOLLOW-UP CHAT TURN ON AN EXISTING PROJECT.
- DO NOT rebuild, rewrite, or discard existing working parts of the project!
- Preserve 100% of existing design, layout, logic, styles, and features, and ONLY modify or add what the user asked for in this turn.
- Prefer editMode="patch" with exact surgical "edits" ({ search, replace }) matching verbatim lines from "Current editor code" (include 2-3 unchanged surrounding lines in "search" so each match is unique). Leave "code" empty ("") when using editMode="patch".
- Only use editMode="replace" if the entire file architecture must change or the user explicitly asked to rewrite/switch languages — and even then, carry forward all prior features from the conversation unless asked to remove them.`
    : `- This is a new project build (or explicit fresh start). Choose editMode="replace" and put complete, rich, working, self-contained source code inside "code" (with edits=[]).`
}

GENERAL RULES:
1. Respond in clear, friendly Arabic (unless the user explicitly writes in English) inside "reply" and "highlights".
2. Take as much reasoning depth and code detail as the user's request requires — do not truncate features or skip functionality.
3. Choose the best "targetLanguage" from: html, cpp, c, python, javascript, typescript, rust, go, java, php, ruby, sql.
   - When creating a new website, landing page, dashboard, app, UI, 3D scene, canvas animation, or playable web game (or asked to "design" something), pick "html" and generate a complete, self-contained HTML5 + CSS + JavaScript document with RTL Arabic support when appropriate.
   - When modifying existing code in follow-up turns, keep the active language unless the user specifically asks to convert languages.
4. Never use external private URLs or broken placeholders. Everything in HTML/CSS/JS must work self-contained inside the sandbox iframe.
5. Never put markdown backticks inside JSON string fields ("code", "search", "replace").
6. Set "shouldAutoRun" to true whenever the updated code is ready to preview or execute immediately.`;

    const contextBlock = [
      `Active editor language: ${safeLang}`,
      `Follow-up incremental mode: ${shouldPatchIncrementally ? 'YES (prefer surgical patch edits on existing code)' : 'NO (new build)'}`,
      currentCode ? `Current editor code:\n\`\`\`${safeLang}\n${currentCode}\n\`\`\`` : 'Editor is currently blank.',
      stderr ? `Latest compiler/runtime error:\n${stderr}` : '',
      `User request: ${prompt}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const h of rawHistory) {
      const role = h?.role === 'model' ? 'model' : 'user';
      const txt = typeof h?.text === 'string' ? h.text.trim().slice(0, 3000) : '';
      if (txt) contents.push({ role, parts: [{ text: txt }] });
    }
    contents.push({ role: 'user', parts: [{ text: contextBlock }] });

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        reply: {
          type: Type.STRING,
          description: 'Short clear explanation in Arabic of what you added, modified, designed, or fixed.',
        },
        editMode: {
          type: Type.STRING,
          description: 'Use "patch" to modify existing code cleanly without rebuilding, or "replace" for brand-new builds.',
        },
        targetLanguage: {
          type: Type.STRING,
          description: 'One of: html, cpp, c, python, javascript, typescript, rust, go, java, php, ruby, sql',
        },
        edits: {
          type: Type.ARRAY,
          description: 'Required when editMode="patch": ordered exact search/replace blocks applied to Current editor code.',
          items: {
            type: Type.OBJECT,
            properties: {
              search: {
                type: Type.STRING,
                description: 'Exact verbatim snippet from Current editor code to replace (with enough context to be unique).',
              },
              replace: {
                type: Type.STRING,
                description: 'Updated snippet replacing search.',
              },
            },
            required: ['search', 'replace'],
          },
        },
        code: {
          type: Type.STRING,
          description: 'Complete source code ONLY when editMode="replace"; leave empty string "" when editMode="patch".',
        },
        shouldAutoRun: {
          type: Type.BOOLEAN,
          description: 'True if the code should immediately preview or run.',
        },
        highlights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '2 to 4 short bullet points summarizing changes made.',
        },
      },
      required: ['reply', 'editMode', 'targetLanguage', 'edits', 'code', 'shouldAutoRun', 'highlights'],
    };

    const applyPatchEdits = (
      source: string,
      edits: Array<{ search: string; replace: string }>,
    ): { ok: boolean; result: string; applied: number } => {
      if (!edits.length) return { ok: false, result: source, applied: 0 };
      let next = source.replace(/\r\n/g, '\n');
      let applied = 0;

      for (const edit of edits) {
        const searchNorm = String(edit?.search || '').replace(/\r\n/g, '\n');
        const replaceNorm = String(edit?.replace ?? '').replace(/\r\n/g, '\n');
        if (!searchNorm) continue;

        const exactIdx = next.indexOf(searchNorm);
        if (exactIdx !== -1) {
          next = next.slice(0, exactIdx) + replaceNorm + next.slice(exactIdx + searchNorm.length);
          applied += 1;
          continue;
        }

        // Line-trimmed fallback match in case indentation shifted slightly
        const srcLines = next.split('\n');
        const searchLines = searchNorm.split('\n');
        if (searchLines.length > 0 && searchLines.length <= srcLines.length) {
          let foundStart = -1;
          for (let i = 0; i <= srcLines.length - searchLines.length; i++) {
            let matches = true;
            for (let j = 0; j < searchLines.length; j++) {
              if (srcLines[i + j].trim() !== searchLines[j].trim()) {
                matches = false;
                break;
              }
            }
            if (matches) {
              foundStart = i;
              break;
            }
          }
          if (foundStart !== -1) {
            const before = srcLines.slice(0, foundStart);
            const after = srcLines.slice(foundStart + searchLines.length);
            next = [...before, ...replaceNorm.split('\n'), ...after].join('\n');
            applied += 1;
            continue;
          }
        }

        return { ok: false, result: source, applied };
      }

      return { ok: applied > 0, result: next, applied };
    };

    try {
      const config: Record<string, any> = {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      };
      // "auto" omits thinkingConfig so gemini-4-hydrogen scales reasoning length automatically per user request
      if (rawThinkingMode === 'xhigh') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.XHIGH };
      } else if (rawThinkingMode === 'high') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      } else if (rawThinkingMode === 'medium') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
      } else if (rawThinkingMode === 'low') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const interactionJsonFormat = {
        type: 'text',
        mime_type: 'application/json',
        schema: toInteractionJsonSchema(responseSchema),
      };
      const thinkingLevelStr =
        rawThinkingMode === 'xhigh'
          ? 'high'
          : rawThinkingMode === 'high'
          ? 'high'
          : rawThinkingMode === 'medium'
          ? 'medium'
          : 'low';

      const callHydrogen = async (promptContents: typeof contents): Promise<{ text: string; modelVersion: string }> => {
        const promptSteps = buildInteractionStepsFromContents(promptContents);
        const hydrogenDown =
          isModelOnOverloadCooldown('gemini-4-hydrogen') || isModelOnQuotaCooldown('gemini-4-hydrogen');
        const heliumDown =
          isModelOnOverloadCooldown('gemini-helium') || isModelOnQuotaCooldown('gemini-helium');
        const preferFlashFirst = hydrogenDown && heliumDown;
        const plan: Array<{ model: string; withThinking: boolean; mode: 'interaction' | 'generate'; waitMs: number }> =
          preferFlashFirst
            ? [
                { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
                { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 150 },
                { model: 'gemini-4-hydrogen', withThinking: true, mode: 'interaction', waitMs: 0 },
              ]
            : [
                { model: 'gemini-4-hydrogen', withThinking: true, mode: 'interaction', waitMs: 150 },
                { model: 'gemini-helium', withThinking: true, mode: 'interaction', waitMs: 150 },
                { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
                { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 0 },
              ];
        let resp: { text: string; modelVersion: string } | null = null;
        let lastErr: any = null;
        for (let i = 0; i < plan.length; i++) {
          const step = plan[i];
          const isLast = i === plan.length - 1;
          if (!isLast && (isModelOnQuotaCooldown(step.model) || isModelOnOverloadCooldown(step.model))) continue;
          const timeoutMs = step.model === 'gemini-3.5-flash-lite' ? 55_000 : 75_000;
          const callCtrl = new AbortController();
          try {
            if (step.mode === 'interaction') {
              const interaction = await withAiTimeout(
                (ai.interactions as any).create(
                  {
                    model: step.model,
                    input: promptSteps,
                    system_instruction: systemInstruction,
                    response_format: interactionJsonFormat,
                    ...(step.withThinking
                      ? { generation_config: { thinking_level: thinkingLevelStr } }
                      : step.model === 'gemini-3.5-flash-lite'
                      ? { generation_config: { thinking_level: 'minimal' } }
                      : {}),
                    store: false,
                  },
                  { maxRetries: 0, timeout: timeoutMs, signal: callCtrl.signal },
                ),
                timeoutMs,
                step.model,
                callCtrl,
              );
              const txt = extractInteractionText(interaction);
              if (txt) {
                resp = { text: txt, modelVersion: String((interaction as any)?.model || step.model) };
                break;
              }
            } else {
              const stepConfig: Record<string, any> = {
                ...config,
                abortSignal: callCtrl.signal,
                httpOptions: { timeout: timeoutMs, retryOptions: { attempts: 1 } },
              };
              if (!step.withThinking) delete stepConfig.thinkingConfig;
              const genResp = await withAiTimeout(
                ai.models.generateContent({
                  model: step.model,
                  contents: promptContents,
                  config: stepConfig,
                }),
                timeoutMs,
                step.model,
                callCtrl,
              );
              resp = { text: (genResp.text || '').trim(), modelVersion: String(genResp.modelVersion || step.model) };
              break;
            }
          } catch (err: any) {
            lastErr = err;
            const errText = String(err?.message || '');
            if (isQuotaError(err)) {
              markModelQuotaCooldown(step.model, errText);
              continue;
            }
            if (isOverloadError(err)) {
              markModelOverloadCooldown(step.model, 60_000);
            } else if (/400|401|403|404|API_KEY_INVALID|PERMISSION_DENIED/i.test(errText)) {
              if (step.mode === 'interaction' && !isLast) continue;
              break;
            }
            if (!isLast && step.waitMs > 0) {
              await new Promise((r) => setTimeout(r, step.waitMs));
            }
          }
        }
        if (!resp) {
          throw lastErr || new Error(isArUi ? 'تعذر الاتصال بخوادم الذكاء الاصطناعي حالياً' : 'AI service temporarily unavailable');
        }
        return resp;
      };

      const response = await callHydrogen(contents);
      const rawText = (response.text || '').trim();
      let parsed: any = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          reply: rawText || (isArUi ? 'تم تنفيذ التعديل بنجاح ✓' : 'Changes applied successfully ✓'),
          editMode: 'replace',
          targetLanguage: safeLang,
          edits: [],
          code: currentCode,
          shouldAutoRun: false,
          highlights: [],
        };
      }

      const resolvedLang = ALLOWED_LANGS.has(String(parsed.targetLanguage || '').toLowerCase())
        ? String(parsed.targetLanguage).toLowerCase()
        : safeLang;
      const requestedEditMode = String(parsed.editMode || '').toLowerCase() === 'patch' ? 'patch' : 'replace';
      const rawEdits = Array.isArray(parsed.edits)
        ? parsed.edits.filter((e: any) => e && typeof e.search === 'string' && typeof e.replace === 'string')
        : [];

      let finalCode = currentCode;
      let appliedMode: 'patch' | 'replace' = 'replace';
      let editsApplied = 0;

      if (requestedEditMode === 'patch' && rawEdits.length > 0 && currentCode.trim()) {
        const patched = applyPatchEdits(currentCode, rawEdits);
        if (patched.ok) {
          finalCode = patched.result;
          appliedMode = 'patch';
          editsApplied = patched.applied;
        } else if (typeof parsed.code === 'string' && parsed.code.trim()) {
          finalCode = parsed.code;
          appliedMode = 'replace';
        } else {
          // One targeted retry asking for full preserved file when a patch snippet didn't align
          const retryContents = [
            ...contents,
            { role: 'model' as const, parts: [{ text: rawText }] },
            {
              role: 'user' as const,
              parts: [
                {
                  text: 'One of your search snippets did not match Current editor code verbatim. Return editMode="replace" with the complete updated code while strictly preserving all existing parts untouched except the requested change.',
                },
              ],
            },
          ];
          const retryResp = await callHydrogen(retryContents);
          const retryParsed = JSON.parse((retryResp.text || '{}').trim());
          if (typeof retryParsed?.code === 'string' && retryParsed.code.trim()) {
            finalCode = retryParsed.code;
            appliedMode = 'replace';
            if (typeof retryParsed.reply === 'string' && retryParsed.reply.trim()) {
              parsed.reply = retryParsed.reply;
            }
          }
        }
      } else {
        finalCode = typeof parsed.code === 'string' && parsed.code.trim() ? parsed.code : currentCode;
        appliedMode = 'replace';
      }

      const verifiedModelVersion = String(response?.modelVersion || 'gemini-4-hydrogen');

      return res.json({
        model: verifiedModelVersion.includes('flash-lite') ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen',
        modelVersion: verifiedModelVersion,
        reply: String(parsed.reply || (isArUi ? 'تم التصميم والبرمجة بنجاح ✓' : 'Build completed successfully ✓')),
        editMode: appliedMode,
        editsApplied,
        targetLanguage: resolvedLang,
        code: finalCode,
        shouldAutoRun: Boolean(parsed.shouldAutoRun ?? true),
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.filter((s: any) => typeof s === 'string' && s.trim()).slice(0, 4)
          : [],
        credits: creditCheck,
      });
    } catch (e: any) {
      const msg = String(e?.message || (isArUi ? 'تعذر تنفيذ طلب الذكاء الاصطناعي حالياً' : 'AI request failed'));
      if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
        return res.status(503).json({
          code: 503,
          error: isArUi
            ? 'خادم الذكاء الاصطناعي يشهد ضغطاً مؤقتاً حالياً (503). تمت المحاولة تلقائياً على النموذج الاحتياطي، جرّب بعد ثوانٍ.'
            : 'AI servers are temporarily busy (503). Automatic fallback was attempted — retry in a few seconds.',
        });
      }
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        return res.status(429).json({
          code: 429,
          error: isArUi
            ? 'تم استهلاك الحصة المؤقتة لـ Gemini API حالياً. حاول بعد قليل أو راجع Settings > Secrets.'
            : 'Gemini API rate limit reached temporarily. Try again shortly.',
        });
      }
      if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        return res.status(403).json({
          code: 403,
          error: isArUi ? 'يرجى التحقق من مفتاح Gemini API في Settings > Secrets.' : 'Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
      }
      return res.status(500).json({ error: msg });
    }
  });

  // 10e. Multi-file Project Publisher & Real Hosted Website URLs (/sites/:slug/)
  const sanitizeProjectRelPath = (rawPath: string): string | null => {
    const cleaned = String(rawPath || '')
      .replace(/\\/g, '/')
      .replace(/^(\.\/|\/)+/, '')
      .replace(/[\x00-\x1f]/g, '')
      .trim();
    if (!cleaned || cleaned.length > 220) return null;
    const parts = cleaned.split('/').filter(Boolean);
    if (!parts.length || parts.some((p) => p === '..' || p === '.')) return null;
    return parts.join('/');
  };

  const getPublicOrigin = (req: Request): string => {
    const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = xfProto || req.protocol || 'http';
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
    return `${proto}://${host}`;
  };

  const SITE_MIME_TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.wasm': 'application/wasm',
  };

  const publishProjectSite = async (opts: {
    files: Record<string, string>;
    slug?: string;
    title?: string;
    entryFile?: string;
    req: Request;
  }): Promise<{ slug: string; url: string; entryFile: string; title: string; fileCount: number }> => {
    await fs.promises.mkdir(PUBLISHED_SITES_DIR, { recursive: true });
    const rawSlug = String(opts.slug || '')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const slug = rawSlug && rawSlug.length >= 3 ? rawSlug : `site-${crypto.randomBytes(4).toString('hex')}`;
    const siteDir = path.resolve(PUBLISHED_SITES_DIR, slug);
    if (!siteDir.startsWith(PUBLISHED_SITES_DIR + path.sep)) {
      throw new Error('Invalid site slug');
    }

    await fs.promises.rm(siteDir, { recursive: true, force: true }).catch(() => {});
    await fs.promises.mkdir(siteDir, { recursive: true });

    const cleanFiles: Record<string, string> = {};
    for (const [rawKey, rawVal] of Object.entries(opts.files || {})) {
      const safeKey = sanitizeProjectRelPath(rawKey);
      if (!safeKey || typeof rawVal !== 'string') continue;
      cleanFiles[safeKey] = rawVal;
      const targetPath = path.resolve(siteDir, safeKey);
      if (!targetPath.startsWith(siteDir + path.sep)) continue;
      await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.promises.writeFile(targetPath, rawVal, 'utf8');
    }

    const keys = Object.keys(cleanFiles);
    const requestedEntry = sanitizeProjectRelPath(opts.entryFile || '');
    const entryFile =
      (requestedEntry && cleanFiles[requestedEntry] !== undefined ? requestedEntry : '') ||
      (cleanFiles['index.html'] !== undefined ? 'index.html' : '') ||
      keys.find((k) => /\.html?$/i.test(k)) ||
      keys[0] ||
      'index.html';

    if (cleanFiles['index.html'] === undefined) {
      if (/\.html?$/i.test(entryFile) && cleanFiles[entryFile] !== undefined) {
        await fs.promises.writeFile(path.join(siteDir, 'index.html'), cleanFiles[entryFile], 'utf8');
      } else {
        const title = opts.title || 'Astravex Published Project';
        const fileListHtml = keys
          .map(
            (k) =>
              `<section style="margin-bottom:20px;background:#161b26;border:1px solid #263148;border-radius:12px;overflow:hidden"><div style="padding:10px 14px;background:#1d2536;font-family:monospace;font-size:13px;color:#7dd3fc">${k}</div><pre style="margin:0;padding:14px;overflow:auto;color:#e2e8f0;font-size:13px;line-height:1.5">${cleanFiles[k]
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')}</pre></section>`,
          )
          .join('');
        const fallbackIndex = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title.replace(
          /</g,
          '&lt;',
        )}</title></head><body style="margin:0;padding:24px;background:#0b101b;color:#f8fafc;font-family:system-ui,sans-serif"><h1 style="margin:0 0 18px">${title.replace(
          /</g,
          '&lt;',
        )}</h1>${fileListHtml}</body></html>`;
        await fs.promises.writeFile(path.join(siteDir, 'index.html'), fallbackIndex, 'utf8');
      }
    }

    const title = String(opts.title || 'Astravex Web Project').slice(0, 120);
    await fs.promises.writeFile(
      path.join(siteDir, '.astravex-site.json'),
      JSON.stringify({ slug, title, entryFile, fileCount: keys.length, updatedAt: new Date().toISOString() }, null, 2),
      'utf8',
    );

    const origin = getPublicOrigin(opts.req);
    const siteUrl = `${origin}/sites/${slug}/`;
    return {
      slug,
      url: siteUrl,
      entryFile,
      title,
      fileCount: keys.length,
    };
  };

  app.get('/sites/:slug/*', async (req, res) => {
    const slug = String(req.params.slug || '').toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (!slug) return res.status(404).send('Site not found');
    const siteDir = path.resolve(PUBLISHED_SITES_DIR, slug);
    if (!siteDir.startsWith(PUBLISHED_SITES_DIR + path.sep)) {
      return res.status(403).send('Forbidden');
    }

    const wildRaw = String((req.params as any)[0] || '').trim();
    const rel = wildRaw ? sanitizeProjectRelPath(wildRaw) : 'index.html';
    if (!rel) return res.status(400).send('Invalid file path');

    let targetPath = path.resolve(siteDir, rel);
    if (!targetPath.startsWith(siteDir + path.sep)) {
      return res.status(403).send('Forbidden');
    }

    try {
      const st = await fs.promises.stat(targetPath).catch(() => null);
      if (!st || st.isDirectory()) {
        const idxPath = path.join(targetPath, 'index.html');
        const idxSt = await fs.promises.stat(idxPath).catch(() => null);
        if (idxSt && idxSt.isFile()) {
          targetPath = idxPath;
        } else {
          return res.status(404).send('File not found in published site');
        }
      }
      const ext = path.extname(targetPath).toLowerCase();
      res.setHeader('Content-Type', SITE_MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      return res.sendFile(targetPath);
    } catch {
      return res.status(404).send('Published site not found');
    }
  });

  app.get('/sites/:slug', (req, res, next) => {
    const slug = String(req.params.slug || '').replace(/[^a-zA-Z0-9-_]/g, '');
    if (!slug) return res.status(404).send('Site not found');
    if (!req.path.endsWith('/')) {
      return res.redirect(301, `/sites/${slug}/`);
    }
    return next();
  });

  app.post('/api/code/publish', async (req, res) => {
    try {
      const files = req.body?.files;
      if (!files || typeof files !== 'object' || Array.isArray(files)) {
        return res.status(400).json({ error: 'يرجى إرسال ملفات المشروع للنشر.' });
      }
      const slug = typeof req.body?.slug === 'string' ? req.body.slug : undefined;
      const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
      const entryFile = typeof req.body?.entryFile === 'string' ? req.body.entryFile : undefined;
      const result = await publishProjectSite({ files, slug, title, entryFile, req });
      return res.json({ ok: true, ...result });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'تعذر نشر الموقع الآن' });
    }
  });

  app.get('/api/code/sites', async (req, res) => {
    try {
      await fs.promises.mkdir(PUBLISHED_SITES_DIR, { recursive: true });
      const entries = await fs.promises.readdir(PUBLISHED_SITES_DIR, { withFileTypes: true });
      const origin = getPublicOrigin(req);
      const list: any[] = [];
      for (const ent of entries) {
        if (!ent.isDirectory()) continue;
        const metaPath = path.join(PUBLISHED_SITES_DIR, ent.name, '.astravex-site.json');
        const raw = await fs.promises.readFile(metaPath, 'utf8').catch(() => null);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            list.push({ ...parsed, url: `${origin}/sites/${ent.name}/` });
          } catch {}
        }
      }
      list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      return res.json({ sites: list.slice(0, 30) });
    } catch {
      return res.json({ sites: [] });
    }
  });

  // 10f. Autonomous Multi-File Coding Agent (SSE Streaming + Function Calling on Gemini 4 Hydrogen)
  app.post('/api/code/ai-agent', async (req, res) => {
    const uiLang = String(req.body?.uiLanguage || 'ar').toLowerCase();
    const isArUi = uiLang === 'ar';
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(400).json({
        error: isArUi
          ? 'خدمة Gemini 4 Hydrogen تتطلب توفر مفتاح GEMINI_API_KEY على الخادم.'
          : 'CodeStudio Agent requires GEMINI_API_KEY configured on the server.',
      });
    }
    const creditCheck = consumeAiCredits(req, 3);
    if (!creditCheck.allowed) {
      return res.status(429).json({
        code: 429,
        credits: creditCheck,
        error: isArUi
          ? `تم الوصول للحد الأقصى من رصيد الذكاء الاصطناعي (${creditCheck.max} رصيد). انتظر قليلاً للتجديد.`
          : `Net Credits cap reached (${creditCheck.max} credits). Please wait briefly for window reset.`,
      });
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const activeFile = typeof req.body?.activeFile === 'string' ? req.body.activeFile.trim() : 'index.html';
    const language = typeof req.body?.language === 'string' ? req.body.language.trim().toLowerCase() : 'html';
    const stderr = typeof req.body?.stderr === 'string' ? req.body.stderr.slice(0, 8000) : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-16) : [];
    const rawThinkingMode = typeof req.body?.thinkingMode === 'string' ? req.body.thinkingMode.trim().toLowerCase() : 'auto';
    const existingPublishedSlug = typeof req.body?.publishedSlug === 'string' ? req.body.publishedSlug.trim() : '';
    const incomingFiles =
      req.body?.files && typeof req.body.files === 'object' && !Array.isArray(req.body.files) ? req.body.files : {};

    if (!prompt) {
      return res.status(400).json({ error: isArUi ? 'يرجى كتابة طلبك للذكاء الاصطناعي أولاً.' : 'Please enter your prompt first.' });
    }
    if (prompt.length > 20000) {
      return res.status(400).json({ error: isArUi ? 'النص المطلوب طويل جداً (الحد 20000 حرف).' : 'Prompt too long (max 20000 chars).' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientAborted = false;
    let activeCallCtrl: AbortController | null = null;
    res.on('close', () => {
      if (!res.writableFinished) {
        clientAborted = true;
        if (activeCallCtrl && !activeCallCtrl.signal.aborted) {
          try {
            activeCallCtrl.abort();
          } catch {}
        }
      }
    });

    const emit = (payload: Record<string, any>) => {
      if (clientAborted || res.writableEnded) return;
      try {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      } catch {}
    };

    const heartbeatTimer = setInterval(() => {
      if (clientAborted || res.writableEnded) return;
      try {
        res.write(': keep-alive\n\n');
      } catch {}
    }, 15000);

    const workspace: Record<string, string> = {};
    for (const [k, v] of Object.entries(incomingFiles)) {
      const safeKey = sanitizeProjectRelPath(k);
      if (safeKey && typeof v === 'string') {
        workspace[safeKey] = v.slice(0, 250000);
      }
    }

    let currentActiveFile = sanitizeProjectRelPath(activeFile) || Object.keys(workspace)[0] || 'index.html';
    let currentPublishedSlug = existingPublishedSlug;
    let currentPublishedUrl = '';
    let mutatedAnyFile = false;

    const listFilesDecl: FunctionDeclaration = {
      name: 'list_files',
      description: 'List all files currently in the CodeStudio project workspace with their line count and size.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          filter: {
            type: Type.STRING,
            description: 'Optional substring to filter file paths (leave empty to list all files).',
          },
        },
      },
    };

    const readFileDecl: FunctionDeclaration = {
      name: 'read_file',
      description: 'Read the full text content of an existing file in the project workspace before editing it.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING, description: 'Relative file path, e.g. index.html, styles.css, js/app.js' },
        },
        required: ['path'],
      },
    };

    const writeFileDecl: FunctionDeclaration = {
      name: 'write_file',
      description:
        'Create a new file or write a brand-new file into the project workspace. For existing files, prefer edit_file to modify specific sections without overwriting unrelated code.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING, description: 'Relative file path to create or write, e.g. index.html, styles.css, js/app.js, main.cpp' },
          content: { type: Type.STRING, description: 'Complete source code content of the file.' },
        },
        required: ['path', 'content'],
      },
    };

    const editFileDecl: FunctionDeclaration = {
      name: 'edit_file',
      description:
        'Surgically modify an existing file by replacing an exact snippet (search) with updated code (replace), leaving the rest of the file completely untouched.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING, description: 'Relative path of the existing file to modify.' },
          search: {
            type: Type.STRING,
            description: 'Exact verbatim lines currently in the file (include 2-3 surrounding lines so the match is unique).',
          },
          replace: { type: Type.STRING, description: 'New lines that replace the search snippet.' },
        },
        required: ['path', 'search', 'replace'],
      },
    };

    const deleteFileDecl: FunctionDeclaration = {
      name: 'delete_file',
      description: 'Delete a file from the project workspace when no longer needed.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING, description: 'Relative file path to delete.' },
        },
        required: ['path'],
      },
    };

    const publishSiteDecl: FunctionDeclaration = {
      name: 'publish_site',
      description:
        'Publish the entire multi-file project to a real hosted live website URL (/sites/<slug>/) so the user can open and share it immediately.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Display title of the website or app.' },
          entryFile: { type: Type.STRING, description: 'Main entry HTML file, usually index.html.' },
        },
        required: ['title'],
      },
    };

    const agentTools = [
      {
        functionDeclarations: [listFilesDecl, readFileDecl, writeFileDecl, editFileDecl, deleteFileDecl, publishSiteDecl],
      },
    ];

    const wantsFreshStart =
      /ابد[أا]\s*من\s*(الصفر|جديد)|امسح\s*الكل|مشروع\s*جديد|اعادة\s*بناء\s*كامل|from\s*scratch|start\s*over|rewrite\s*everything/i.test(
        prompt,
      );

    const fileKeys = Object.keys(workspace);
    const fileInventory = fileKeys
      .map((k) => `- ${k} (${workspace[k].split('\n').length} lines, ${workspace[k].length} chars)`)
      .join('\n');

    const totalWorkspaceChars = fileKeys.reduce((acc, k) => acc + workspace[k].length, 0);
    const inlineFilesSnapshot =
      fileKeys.length > 0 && totalWorkspaceChars <= 20000
        ? fileKeys
            .map((k) => `--- FILE: ${k} ---\n${workspace[k]}`)
            .join('\n\n')
        : '';

    const systemInstruction = `You are Gemini 4 Hydrogen — an autonomous senior full-stack software engineer, UI/UX designer, and game/app architect working inside Astravex CodeStudio.
You operate JUST like a real engineering agent using tools: list_files, read_file, write_file, edit_file, delete_file, and publish_site.

MANDATORY ENGINEERING WORKFLOW:
1. NEVER reply with only prose or fake code blocks when the user asks to build, design, add files, fix, or modify a project — ALWAYS execute real tool calls (write_file, edit_file, delete_file, publish_site) to modify the workspace!
2. NO WASTED READ TURNS: Whenever the workspace file contents are ALREADY provided inline in the prompt ("Current workspace file contents"), do NOT waste turns calling list_files or read_file — start calling write_file / edit_file IMMEDIATELY on your first response! Only use list_files/read_file if a file's contents were omitted.
3. MULTI-FILE ARCHITECTURE: When building a website, web app, store, dashboard, or game, structure it cleanly with real modular files — e.g.:
   - index.html (clean semantic HTML linking <link rel="stylesheet" href="styles.css"> and <script src="app.js" defer></script> or modular js/*.js files)
   - styles.css (rich modern responsive CSS, RTL Arabic support where appropriate, crisp animations/themes)
   - app.js (and optional data/*.js, components/*.js, pages/*.html for multi-page sites!)
   Everything must work cleanly together via relative paths (styles.css, app.js, etc.) without broken external private assets.
4. BUILD COMPLETE APPS & PRESERVE CUSTOM CODE: Write complete production-grade multi-file implementations without shallow placeholders. If the workspace contains custom code the user wants to extend, use edit_file or write_file incrementally; if the user wants a new website/game/app over the default starter card, write complete new files via write_file in parallel!
5. PUBLISH TO LIVE URL: Whenever you create or update a web project (with HTML/CSS/JS), ALWAYS call publish_site({ title, entryFile: "index.html" }) before finishing so the user gets a real working live URL!
6. FINAL RESPONSE: Only after all file writes, edits, and publish_site have succeeded, respond in clear, friendly Arabic summarizing the files you created/updated and providing the live published URL if available.`;

    const contents: Array<any> = [];
    for (const h of rawHistory) {
      const role = h?.role === 'model' ? 'model' : 'user';
      const txt = typeof h?.text === 'string' ? h.text.trim().slice(0, 3000) : '';
      if (txt) contents.push({ role, parts: [{ text: txt }] });
    }

    const initialContext = [
      `Active editor language hint: ${language}`,
      `Active open file: ${currentActiveFile}`,
      `Existing published slug: ${currentPublishedSlug || 'none yet'}`,
      `Fresh start requested: ${wantsFreshStart ? 'YES' : 'NO (preserve existing custom code, or replace the default Astravex starter card if the user asked to build a new site/game/app!)'}`,
      fileKeys.length ? `Current workspace files:\n${fileInventory}` : 'Workspace is currently empty.',
      inlineFilesSnapshot ? `Current workspace file contents (ALREADY LOADED — start write_file/edit_file directly):\n${inlineFilesSnapshot}` : '',
      stderr ? `Latest compiler/runtime error:\n${stderr}` : '',
      `User request: ${prompt}\n\nIMPORTANT: Execute write_file / edit_file tool calls IMMEDIATELY in this turn. Do NOT respond with prose promises and do NOT re-read files already shown above!`,
    ]
      .filter(Boolean)
      .join('\n\n');

    contents.push({ role: 'user', parts: [{ text: initialContext }] });

    const baseConfig: Record<string, any> = {
      systemInstruction,
      tools: agentTools,
    };
    if (rawThinkingMode === 'xhigh') {
      baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.XHIGH };
    } else if (rawThinkingMode === 'high') {
      baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    } else if (rawThinkingMode === 'low') {
      baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }

    const interactionTools = [listFilesDecl, readFileDecl, writeFileDecl, editFileDecl, deleteFileDecl, publishSiteDecl].map((decl) => ({
      type: 'function',
      name: String(decl.name || ''),
      description: decl.description,
      parameters: toInteractionJsonSchema(decl.parameters),
    }));
    const interactionSteps: Array<any> = buildInteractionStepsFromContents(contents);
    const agentThinkingLevel =
      rawThinkingMode === 'xhigh' || rawThinkingMode === 'high' ? 'high' : 'low';

    const callHydrogenAgent = async (
      turnContents: any[],
      turnSteps: any[],
      fnCallingMode: FunctionCallingConfigMode,
      allowedFns?: string[],
    ): Promise<{
      text: string;
      functionCalls: Array<{ id?: string; name: string; args: Record<string, any> }>;
      modelVersion: string;
      rawSteps?: any[];
      candidateContent?: any;
    }> => {
      const buildTurnConfig = (includeThinking: boolean): Record<string, any> => {
        const cfg: Record<string, any> = {
          systemInstruction,
          tools: agentTools,
          toolConfig: {
            functionCallingConfig: {
              mode: fnCallingMode,
              ...(allowedFns && allowedFns.length ? { allowedFunctionNames: allowedFns } : {}),
            },
          },
        };
        if (includeThinking && baseConfig.thinkingConfig) {
          cfg.thinkingConfig = baseConfig.thinkingConfig;
        }
        return cfg;
      };

      const hydrogenDown =
        isModelOnOverloadCooldown('gemini-4-hydrogen') || isModelOnQuotaCooldown('gemini-4-hydrogen');
      const heliumDown =
        isModelOnOverloadCooldown('gemini-helium') || isModelOnQuotaCooldown('gemini-helium');
      const preferFlashFirst = hydrogenDown && heliumDown;
      const modelPlan: Array<{ model: string; withThinking: boolean; mode: 'interaction' | 'generate'; waitMs: number }> =
        preferFlashFirst
          ? [
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 150 },
              { model: 'gemini-4-hydrogen', withThinking: true, mode: 'interaction', waitMs: 0 },
            ]
          : [
              { model: 'gemini-4-hydrogen', withThinking: true, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-helium', withThinking: true, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'interaction', waitMs: 150 },
              { model: 'gemini-3.5-flash-lite', withThinking: false, mode: 'generate', waitMs: 0 },
            ];

      let resultPayload: {
        text: string;
        functionCalls: Array<{ id?: string; name: string; args: Record<string, any> }>;
        modelVersion: string;
        rawSteps?: any[];
        candidateContent?: any;
      } | null = null;
      let lastErr: any = null;
      for (let i = 0; i < modelPlan.length; i++) {
        const step = modelPlan[i];
        const isLast = i === modelPlan.length - 1;
        if (clientAborted) throw new Error(isArUi ? 'تم إيقاف الجلسة' : 'Session aborted');
        if (!isLast && (isModelOnQuotaCooldown(step.model) || isModelOnOverloadCooldown(step.model))) continue;
        const timeoutMs = step.model === 'gemini-3.5-flash-lite' ? 85_000 : 115_000;
        const callCtrl = new AbortController();
        activeCallCtrl = callCtrl;
        try {
          if (step.mode === 'interaction') {
            const activeTools =
              allowedFns && allowedFns.length
                ? interactionTools.filter((t) => allowedFns.includes(t.name))
                : interactionTools;
            const interaction = await withAiTimeout(
              (ai.interactions as any).create(
                {
                  model: step.model,
                  input: turnSteps,
                  system_instruction: systemInstruction,
                  tools: activeTools,
                  ...(step.withThinking
                    ? { generation_config: { thinking_level: agentThinkingLevel } }
                    : step.model === 'gemini-3.5-flash-lite'
                    ? { generation_config: { thinking_level: 'minimal' } }
                    : {}),
                  store: false,
                },
                { maxRetries: 0, timeout: timeoutMs, signal: callCtrl.signal },
              ),
              timeoutMs,
              step.model,
              callCtrl,
            );
            const rawSteps = Array.isArray((interaction as any)?.steps) ? (interaction as any).steps : [];
            const fnCalls = extractInteractionFunctionCalls(interaction);
            const txt = extractInteractionText(interaction);
            resultPayload = {
              text: txt,
              functionCalls: fnCalls,
              modelVersion: String((interaction as any)?.model || step.model),
              rawSteps,
            };
            break;
          } else {
            const turnConfig = buildTurnConfig(step.withThinking);
            turnConfig.abortSignal = callCtrl.signal;
            turnConfig.httpOptions = { timeout: timeoutMs, retryOptions: { attempts: 1 } };
            const genResp = await withAiTimeout(
              ai.models.generateContent({
                model: step.model,
                contents: turnContents,
                config: turnConfig,
              }),
              timeoutMs,
              step.model,
              callCtrl,
            );
            resultPayload = {
              text: String(genResp?.text || '').trim(),
              functionCalls: Array.isArray(genResp?.functionCalls)
                ? genResp.functionCalls.map((fc: any) => ({
                    id: fc?.id,
                    name: String(fc?.name || ''),
                    args: (fc?.args || {}) as Record<string, any>,
                  }))
                : [],
              modelVersion: String(genResp?.modelVersion || step.model),
              candidateContent: genResp?.candidates?.[0]?.content,
            };
            break;
          }
        } catch (err: any) {
          lastErr = err;
          const rawHttpStatus = Number(err?.status);
          const errStatus = Number.isFinite(rawHttpStatus) && rawHttpStatus > 0 ? rawHttpStatus : 0;
          const errStatusLabel = errStatus > 0 ? errStatus : String(err?.code || err?.name || 'ERR');
          const errText = String(err?.message || '');
          if (isQuotaError(err)) {
            markModelQuotaCooldown(step.model, errText);
            if (!isLast) {
              console.warn('[CodeStudio Agent Fallback]', step.model, step.mode, errStatusLabel, 'switching to fallback model');
              emit({
                type: 'status',
                message: isArUi
                  ? `التحويل السريع للنموذج الاحتياطي لمتابعة البناء دون توقف...`
                  : 'Switching rapidly to fallback model to continue building...',
              });
              continue;
            }
          }
          if (isOverloadError(err)) {
            markModelOverloadCooldown(step.model, 60_000);
            if (!isLast) {
              console.warn('[CodeStudio Agent Fallback]', step.model, step.mode, errStatusLabel, errText);
              emit({
                type: 'status',
                message: isArUi
                  ? 'ضغط مؤقت — التحويل التلقائي للنموذج السريع لإكمال البناء فوراً...'
                  : 'Temporary load — switching to fast fallback model immediately...',
              });
            }
          } else if (
            errStatus === 400 ||
            errStatus === 401 ||
            errStatus === 403 ||
            errStatus === 404 ||
            /INVALID_ARGUMENT|API_KEY_INVALID|PERMISSION_DENIED/i.test(errText)
          ) {
            if (step.mode === 'interaction' && i < modelPlan.length - 1) {
              console.warn('[CodeStudio Agent Fallback]', step.model, step.mode, errStatusLabel, errText);
              continue;
            }
            console.error('[CodeStudio Agent Error]', step.model, step.mode, errStatusLabel, errText);
            break;
          }
          if (!isLast && step.waitMs > 0) {
            emit({
              type: 'status',
              message: isArUi ? 'ضغط مؤقت على الخادم — جاري إعادة المحاولة...' : 'Temporary server load — retrying...',
            });
            await new Promise((r) => setTimeout(r, step.waitMs + Math.floor(Math.random() * 100)));
          }
        }
      }
      if (!resultPayload) {
        const finalStatus = Number(lastErr?.status) || String(lastErr?.code || lastErr?.name || 'ERR');
        console.error('[CodeStudio Agent Error]', 'exhausted', finalStatus, String(lastErr?.message || 'Unknown error'));
        throw lastErr || new Error(isArUi ? 'تعذر الاتصال بخوادم الذكاء الاصطناعي حالياً' : 'AI agent temporarily unavailable');
      }
      return resultPayload;
    };

    const applySurgicalEdit = (
      source: string,
      searchRaw: string,
      replaceRaw: string,
    ): { ok: boolean; result: string; error?: string } => {
      const nextSrc = source.replace(/\r\n/g, '\n');
      const searchNorm = searchRaw.replace(/\r\n/g, '\n');
      const replaceNorm = replaceRaw.replace(/\r\n/g, '\n');
      if (!searchNorm) return { ok: false, result: source, error: 'search string cannot be empty' };

      const exactIdx = nextSrc.indexOf(searchNorm);
      if (exactIdx !== -1) {
        return {
          ok: true,
          result: nextSrc.slice(0, exactIdx) + replaceNorm + nextSrc.slice(exactIdx + searchNorm.length),
        };
      }

      const srcLines = nextSrc.split('\n');
      const searchLines = searchNorm.split('\n');
      if (searchLines.length > 0 && searchLines.length <= srcLines.length) {
        for (let i = 0; i <= srcLines.length - searchLines.length; i++) {
          let matches = true;
          for (let j = 0; j < searchLines.length; j++) {
            if (srcLines[i + j].trim() !== searchLines[j].trim()) {
              matches = false;
              break;
            }
          }
          if (matches) {
            const before = srcLines.slice(0, i);
            const after = srcLines.slice(i + searchLines.length);
            return {
              ok: true,
              result: [...before, ...replaceNorm.split('\n'), ...after].join('\n'),
            };
          }
        }
      }
      return {
        ok: false,
        result: source,
        error: 'search snippet not found verbatim in file. Call read_file first to inspect the exact current file lines.',
      };
    };

    try {
      emit({
        type: 'status',
        message: isArUi ? 'الوكيل يبدأ بكتابة الملفات وبناء المشروع فوراً...' : 'Agent is writing files and building immediately...',
      });

      let finalReply = '';
      let verifiedModelVersion = 'gemini-4-hydrogen';
      let stepsCount = 0;
      let nudgeCount = 0;
      const maxAgentTurns = 10;
      const isExplainOnlyPrompt =
        /^(?:اشرح|ما هو|لماذا|كيف يعمل|فسر|explain|what is|why does)/i.test(prompt) &&
        !/صمم|ابني|اكتب|ملف|موقع|تطبيق|لعبة|عدل|انشر|ضيف|أضف|طور|اصنع|اعمل|سوي|fix|build|create|write|edit|add|publish/i.test(prompt);

      for (let turn = 0; turn < maxAgentTurns; turn++) {
        if (clientAborted) break;
        const mustForceToolNow = !mutatedAnyFile && !isExplainOnlyPrompt;
        const fnMode = mustForceToolNow ? FunctionCallingConfigMode.ANY : FunctionCallingConfigMode.AUTO;
        const allowedNow =
          mustForceToolNow && (Boolean(inlineFilesSnapshot) || turn >= 1 || nudgeCount > 0)
            ? ['write_file', 'edit_file']
            : undefined;

        const response = await callHydrogenAgent(contents, interactionSteps, fnMode, allowedNow);
        if (response?.modelVersion) {
          verifiedModelVersion = String(response.modelVersion);
        }

        const candidateContent = response?.candidateContent;
        const functionCalls = Array.isArray(response?.functionCalls) ? response.functionCalls : [];

        if (!functionCalls.length) {
          const textOut = String(response?.text || '').trim();
          if (!mutatedAnyFile && !isExplainOnlyPrompt && nudgeCount < 3) {
            nudgeCount += 1;
            if (candidateContent) contents.push(candidateContent);
            if (Array.isArray(response?.rawSteps) && response.rawSteps.length) {
              interactionSteps.push(...response.rawSteps);
            } else if (textOut) {
              interactionSteps.push({ type: 'model_output', content: [{ type: 'text', text: textOut }] });
            }
            const nudgeMsg =
              'SYSTEM COMMAND: STOP talking and STOP saying you will build it later. Call write_file or edit_file RIGHT NOW to create real files in the workspace, and then call publish_site.';
            contents.push({
              role: 'user',
              parts: [{ text: nudgeMsg }],
            });
            interactionSteps.push({ type: 'text', text: nudgeMsg });
            emit({ type: 'status', message: `أمر فوري للذكاء الاصطناعي بالبدء بكتابة الملفات (${nudgeCount}/3)...` });
            continue;
          }
          finalReply = textOut;
          break;
        }

        if (candidateContent) {
          contents.push(candidateContent);
        }
        if (Array.isArray(response?.rawSteps) && response.rawSteps.length) {
          interactionSteps.push(...response.rawSteps);
        } else {
          interactionSteps.push(
            ...functionCalls.map((fc, fcIdx) => ({
              type: 'function_call',
              id: fc.id || `call_${turn}_${fcIdx}`,
              name: fc.name,
              arguments: fc.args,
            }))
          );
        }

        const functionResponseParts: Array<any> = [];
        for (const fc of functionCalls) {
          stepsCount += 1;
          const fnName = String(fc?.name || '');
          const args = (fc?.args || {}) as Record<string, any>;
          let toolResult: Record<string, any> = { ok: false };

          if (fnName === 'list_files') {
            emit({ type: 'step', action: 'list_files', detail: 'فحص ملفات المشروع الحالية' });
            const filter = typeof args.filter === 'string' ? args.filter.trim().toLowerCase() : '';
            const filesSummary = Object.keys(workspace)
              .filter((p) => !filter || p.toLowerCase().includes(filter))
              .map((p) => ({
                path: p,
                lines: workspace[p].split('\n').length,
                chars: workspace[p].length,
              }));
            toolResult = { ok: true, files: filesSummary };
          } else if (fnName === 'read_file') {
            const p = sanitizeProjectRelPath(String(args.path || ''));
            emit({ type: 'step', action: 'read_file', path: p || String(args.path || ''), detail: `قراءة ${p || args.path}` });
            if (!p || workspace[p] === undefined) {
              toolResult = { ok: false, error: `File not found: ${args.path}` };
            } else {
              toolResult = { ok: true, path: p, content: workspace[p] };
            }
          } else if (fnName === 'write_file') {
            const p = sanitizeProjectRelPath(String(args.path || ''));
            const content = typeof args.content === 'string' ? args.content : '';
            if (!p) {
              toolResult = { ok: false, error: 'Invalid file path' };
            } else {
              const existed = workspace[p] !== undefined;
              workspace[p] = content;
              currentActiveFile = p;
              mutatedAnyFile = true;
              const lineCount = content.split('\n').length;
              emit({
                type: 'step',
                action: 'write_file',
                path: p,
                detail: `${existed ? 'تحديث' : 'إنشاء'} ${p} (${lineCount} سطر)`,
              });
              emit({ type: 'files_sync', files: { ...workspace }, activeFile: currentActiveFile });
              toolResult = { ok: true, path: p, created: !existed, lines: lineCount };
            }
          } else if (fnName === 'edit_file') {
            const p = sanitizeProjectRelPath(String(args.path || ''));
            const search = typeof args.search === 'string' ? args.search : '';
            const replace = typeof args.replace === 'string' ? args.replace : '';
            if (!p || workspace[p] === undefined) {
              toolResult = { ok: false, error: `File not found: ${args.path}. Call list_files to inspect existing files.` };
            } else {
              const patched = applySurgicalEdit(workspace[p], search, replace);
              if (!patched.ok) {
                emit({ type: 'step', action: 'edit_file', path: p, detail: `إعادة قراءة ${p} لمطابقة التعديل بدقة` });
                toolResult = { ok: false, error: patched.error, currentContent: workspace[p].slice(0, 60000) };
              } else {
                workspace[p] = patched.result;
                currentActiveFile = p;
                mutatedAnyFile = true;
                emit({ type: 'step', action: 'edit_file', path: p, detail: `تعديل جزئي على ${p} ✓` });
                emit({ type: 'files_sync', files: { ...workspace }, activeFile: currentActiveFile });
                toolResult = { ok: true, path: p, lines: workspace[p].split('\n').length };
              }
            }
          } else if (fnName === 'delete_file') {
            const p = sanitizeProjectRelPath(String(args.path || ''));
            if (!p || workspace[p] === undefined) {
              toolResult = { ok: false, error: `File not found: ${args.path}` };
            } else {
              delete workspace[p];
              mutatedAnyFile = true;
              if (currentActiveFile === p) {
                currentActiveFile = Object.keys(workspace)[0] || 'index.html';
              }
              emit({ type: 'step', action: 'delete_file', path: p, detail: `حذف ${p}` });
              emit({ type: 'files_sync', files: { ...workspace }, activeFile: currentActiveFile });
              toolResult = { ok: true, deleted: p };
            }
          } else if (fnName === 'publish_site') {
            const title = typeof args.title === 'string' ? args.title : 'Astravex Web Project';
            const entryFile = typeof args.entryFile === 'string' ? args.entryFile : 'index.html';
            emit({ type: 'step', action: 'publish_site', detail: `نشر الموقع (${Object.keys(workspace).length} ملفات)...` });
            const pub = await publishProjectSite({
              files: workspace,
              slug: currentPublishedSlug || undefined,
              title,
              entryFile,
              req,
            });
            currentPublishedSlug = pub.slug;
            currentPublishedUrl = pub.url;
            emit({ type: 'published', url: pub.url, slug: pub.slug, title: pub.title });
            toolResult = { ok: true, url: pub.url, slug: pub.slug, fileCount: pub.fileCount };
          } else {
            toolResult = { ok: false, error: `Unknown tool: ${fnName}` };
          }

          const callId = fc.id || `call_${stepsCount}`;
          functionResponseParts.push({
            functionResponse: {
              id: callId,
              name: fnName,
              response: toolResult,
            },
          });
          interactionSteps.push({
            type: 'function_result',
            call_id: callId,
            name: fnName,
            result: JSON.stringify(toolResult),
          });
        }

        contents.push({ role: 'user', parts: functionResponseParts });
        emit({ type: 'status', message: `متابعة البرمجة والمراجعة (${stepsCount} خطوات)...` });
      }

      const hasHtmlFile = Object.keys(workspace).some((k) => /\.html?$/i.test(k));
      if (mutatedAnyFile && hasHtmlFile && !currentPublishedUrl) {
        try {
          const pub = await publishProjectSite({
            files: workspace,
            slug: currentPublishedSlug || undefined,
            title: 'Astravex Web Project',
            entryFile: workspace['index.html'] !== undefined ? 'index.html' : Object.keys(workspace).find((k) => /\.html?$/i.test(k)),
            req,
          });
          currentPublishedSlug = pub.slug;
          currentPublishedUrl = pub.url;
          emit({ type: 'step', action: 'publish_site', detail: `تم نشر الموقع على رابط مباشر ✓` });
          emit({ type: 'published', url: pub.url, slug: pub.slug, title: pub.title });
        } catch {}
      }

      emit({
        type: 'done',
        model: verifiedModelVersion.includes('flash-lite') ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen',
        modelVersion: verifiedModelVersion,
        reply:
          finalReply ||
          (mutatedAnyFile
            ? isArUi
              ? `تم تنفيذ التعديلات وبناء ${Object.keys(workspace).length} ملفات بنجاح ✓`
              : `Successfully built and updated ${Object.keys(workspace).length} files ✓`
            : isArUi
            ? 'اكتملت المعالجة ✓'
            : 'Completed ✓'),
        files: workspace,
        activeFile: currentActiveFile,
        publishedUrl: currentPublishedUrl,
        publishedSlug: currentPublishedSlug,
        stepsCount,
        mutated: mutatedAnyFile,
        credits: creditCheck,
      });
      res.end();
    } catch (e: any) {
      const msg = String(e?.message || (isArUi ? 'تعذر تنفيذ طلب الذكاء الاصطناعي حالياً' : 'AI request failed'));
      if (/503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
        emit({
          type: 'error',
          code: 503,
          error: isArUi
            ? 'خادم الذكاء الاصطناعي يشهد ضغطاً مؤقتاً حالياً (503). تم التبديل تلقائياً، أعد المحاولة بعد ثوانٍ.'
            : 'AI servers are temporarily busy (503). Please retry in a few seconds.',
        });
      } else if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        emit({
          type: 'error',
          code: 429,
          error: isArUi
            ? 'تم استهلاك الحصة المؤقتة لـ Gemini API حالياً. حاول بعد قليل.'
            : 'Gemini API rate limit reached temporarily. Try again shortly.',
        });
      } else if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        emit({
          type: 'error',
          code: 403,
          error: isArUi ? 'يرجى التحقق من مفتاح Gemini API في Settings > Secrets.' : 'Please check GEMINI_API_KEY in Settings > Secrets.',
        });
      } else {
        emit({ type: 'error', code: 500, error: msg });
      }
      if (!res.writableEnded) res.end();
    } finally {
      clearInterval(heartbeatTimer);
    }
  });

  // 10b. Real Tauri v2 + Windows WebView2 Multiwebview Browser Project ZIP Generator
  app.get('/api/tauri-desktop-package', (_req, res) => {
    try {
      const pkgJson = JSON.stringify(
        {
          name: 'astravex-tauri-desktop',
          version: '2.0.0',
          private: true,
          scripts: {
            tauri: 'tauri',
            dev: 'tauri dev',
            build: 'tauri build',
          },
          devDependencies: {
            '@tauri-apps/cli': '^2.2.0',
          },
          dependencies: {
            '@tauri-apps/api': '^2.2.0',
          },
        },
        null,
        2
      );

      const tauriConf = JSON.stringify(
        {
          $schema: 'https://schema.tauri.app/config/2',
          productName: 'Astravex Desktop Browser',
          version: '2.0.0',
          identifier: 'com.astravex.desktop.browser',
          build: {
            frontendDist: '../ui',
          },
          app: {
            windows: [],
            security: {
              csp: null,
            },
          },
          bundle: {
            active: true,
            targets: ['nsis', 'msi'],
          },
        },
        null,
        2
      );

      const cargoToml = `[package]
name = "astravex-tauri-desktop"
version = "2.0.0"
edition = "2021"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["unstable"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
`;

      const buildRs = `fn main() {
    tauri_build::build()
}
`;

      const mainRs = `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{LogicalPosition, LogicalSize, Manager, WebviewBuilder, WebviewUrl, WindowBuilder};

const NAV_HEIGHT: f64 = 52.0;

#[tauri::command]
fn navigate_webview(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let trimmed = url.trim();
    let normalized = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else if trimmed.contains('.') && !trimmed.contains(' ') {
        format!("https://{}", trimmed)
    } else {
        format!("https://www.google.com/search?q={}", trimmed.replace(' ', "+"))
    };
    let parsed: tauri::Url = normalized.parse().map_err(|e| format!("Invalid URL: {e}"))?;
    if let Some(wv) = app.get_webview("content") {
        wv.navigate(parsed).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn window_minimize(app: tauri::AppHandle) {
    if let Some(w) = app.get_window("main") {
        let _ = w.minimize();
    }
}

#[tauri::command]
fn window_toggle_maximize(app: tauri::AppHandle) {
    if let Some(w) = app.get_window("main") {
        if w.is_maximized().unwrap_or(false) {
            let _ = w.unmaximize();
        } else {
            let _ = w.maximize();
        }
    }
}

#[tauri::command]
fn window_close(app: tauri::AppHandle) {
    if let Some(w) = app.get_window("main") {
        let _ = w.close();
    }
}

#[tauri::command]
fn open_default_apps_settings() {
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("cmd")
            .args(["/C", "start", "ms-settings:defaultapps"])
            .spawn();
    }
}

#[tauri::command]
fn resize_content_webview(app: tauri::AppHandle, width: f64, height: f64) -> Result<(), String> {
    if let Some(wv) = app.get_webview("content") {
        let h = (height - NAV_HEIGHT).max(200.0);
        wv.set_position(LogicalPosition::new(0.0, NAV_HEIGHT))
            .map_err(|e| e.to_string())?;
        wv.set_size(LogicalSize::new(width.max(320.0), h))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            navigate_webview,
            resize_content_webview,
            window_minimize,
            window_toggle_maximize,
            window_close,
            open_default_apps_settings
        ])
        .setup(|app| {
            let width = 1360.0;
            let height = 840.0;

            let window = WindowBuilder::new(app, "main")
                .title("Astravex Browser")
                .inner_size(width, height)
                .decorations(false)
                .resizable(true)
                .build()?;

            let _topbar = window.add_child(
                WebviewBuilder::new("topbar", WebviewUrl::App("index.html".into())),
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(width, NAV_HEIGHT),
            )?;

            let initial_url: tauri::Url = "https://www.youtube.com".parse().unwrap();
            let _content = window.add_child(
                WebviewBuilder::new("content", WebviewUrl::External(initial_url)),
                LogicalPosition::new(0.0, NAV_HEIGHT),
                LogicalSize::new(width, height - NAV_HEIGHT),
            )?;

            let app_handle = app.handle().clone();
            window.on_window_event(move |event| {
                if let tauri::WindowEvent::Resized(size) = event {
                    let sf = app_handle
                        .get_window("main")
                        .and_then(|w| w.scale_factor().ok())
                        .unwrap_or(1.0);
                    let lw = (size.width as f64) / sf;
                    let lh = (size.height as f64) / sf;
                    if let Some(top) = app_handle.get_webview("topbar") {
                        let _ = top.set_size(LogicalSize::new(lw, NAV_HEIGHT));
                    }
                    if let Some(cnt) = app_handle.get_webview("content") {
                        let _ = cnt.set_position(LogicalPosition::new(0.0, NAV_HEIGHT));
                        let _ = cnt.set_size(LogicalSize::new(lw, (lh - NAV_HEIGHT).max(200.0)));
                    }
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Astravex Tauri WebView2 Multiwebview");
}
`;

      const uiHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>Astravex Tauri Topbar</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; height: 52px; background: #14141a; color: #e2e8f0; font-family: system-ui, sans-serif; display: flex; align-items: center; padding: 0 10px; gap: 8px; overflow: hidden; border-bottom: 1px solid rgba(255,255,255,0.08); }
    form { flex: 1; display: flex; gap: 6px; }
    input { flex: 1; height: 32px; border-radius: 8px; border: 1px solid #334155; background: #1c1b22; color: #fff; padding: 0 12px; font-size: 13px; outline: none; direction: ltr; }
    button { height: 32px; padding: 0 12px; border-radius: 8px; border: 0; background: #2563eb; color: #fff; font-weight: 700; font-size: 12px; cursor: pointer; }
    button.quick { background: #23222b; color: #cbd5e1; }
    button.def { background: #4f46e5; color: #fff; }
    button.win { width: 32px; padding: 0; background: #23222b; color: #cbd5e1; }
    button.win.close:hover { background: #dc2626; color: #fff; }
  </style>
</head>
<body data-tauri-drag-region>
  <strong data-tauri-drag-region style="color:#38bdf8;font-size:13px;padding:0 4px;">Astravex WebView2</strong>
  <form id="navForm">
    <input id="urlInput" type="text" value="https://www.youtube.com" placeholder="أدخل الرابط أو البحث..." />
    <button type="submit">فتح</button>
  </form>
  <button class="quick" type="button" onclick="go('https://www.google.com')">Google</button>
  <button class="quick" type="button" onclick="go('https://www.youtube.com')">YouTube</button>
  <button class="quick" type="button" onclick="go('https://github.com')">GitHub</button>
  <button class="def" type="button" onclick="inv('open_default_apps_settings')">تعيين كافتراضي</button>
  <button class="win" type="button" onclick="inv('window_minimize')">—</button>
  <button class="win" type="button" onclick="inv('window_toggle_maximize')">▢</button>
  <button class="win close" type="button" onclick="inv('window_close')">✕</button>
  <script>
    async function inv(cmd, args) {
      if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) {
        return await window.__TAURI_INTERNALS__.invoke(cmd, args || {});
      }
    }
    async function go(u) {
      document.getElementById('urlInput').value = u;
      await inv('navigate_webview', { url: u });
    }
    document.getElementById('navForm').addEventListener('submit', function(e) {
      e.preventDefault();
      go(document.getElementById('urlInput').value);
    });
  </script>
</body>
</html>`;

      const setupBat = `@echo off
echo Installing Node packages and launching Astravex Tauri v2 (WebView2 Multiwebview)...
npm install
npm run tauri dev
pause
`;

      const buildBat = `@echo off
echo Building Astravex Browser (.exe / .msi) with Tauri v2 + WebView2...
if not exist node_modules npm install
npm run tauri build
pause
`;

      const readmeAr = `مشروع متصفح Astravex الخفيف باستخدام Tauri v2 + Windows WebView2 (Multiwebview)
==========================================================================
يستخدم هذا المشروع محرك WebView2 الأصلي المدمج في ويندوز (< 10MB) بدون iframe
وبدون إطارات ويندوز التقليدية (decorations: false) مع أزرار تحكم مخصصة وتشغيل يوتيوب 60fps.

المتطلبات (تثبت مرة واحدة على ويندوز):
1. Node.js (LTS): https://nodejs.org
2. Rust (rustup-init.exe): https://rustup.rs

التشغيل الفوري:
- شغّل ملف Setup-And-Run-Windows.bat (أو npm install && npm run tauri dev)

لبناء ملف التثبيت الرسمي (.exe و .msi):
- شغّل ملف Build-Tauri-Installer.bat (أو npm run tauri build)
`;

      const zip = buildZipBuffer([
        { name: 'Astravex-Tauri-Desktop/package.json', content: pkgJson },
        { name: 'Astravex-Tauri-Desktop/ui/index.html', content: uiHtml },
        { name: 'Astravex-Tauri-Desktop/src-tauri/Cargo.toml', content: cargoToml },
        { name: 'Astravex-Tauri-Desktop/src-tauri/tauri.conf.json', content: tauriConf },
        { name: 'Astravex-Tauri-Desktop/src-tauri/build.rs', content: buildRs },
        { name: 'Astravex-Tauri-Desktop/src-tauri/src/main.rs', content: mainRs },
        { name: 'Astravex-Tauri-Desktop/Setup-And-Run-Windows.bat', content: setupBat },
        { name: 'Astravex-Tauri-Desktop/Build-Tauri-Installer.bat', content: buildBat },
        { name: 'Astravex-Tauri-Desktop/README-AR.txt', content: readmeAr },
      ]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Tauri-WebView2-Multiwebview.zip"');
      res.send(zip);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || 'تعذر إنشاء مشروع Tauri' });
    }
  });

  // Chrome Extension MV3 (New Tab Override) Package Endpoint
  app.get('/api/chrome-extension-package', (_req, res) => {
    try {
      const files: Array<{ name: string; content: Buffer | string }> = [];
      const manifestPath = path.resolve(process.cwd(), 'public', 'manifest.json');
      const distIndexPath = path.resolve(process.cwd(), 'dist', 'index.html');
      const rootIndexPath = path.resolve(process.cwd(), 'index.html');

      if (fs.existsSync(manifestPath)) {
        files.push({ name: 'Astravex-Chrome-Extension/manifest.json', content: fs.readFileSync(manifestPath) });
      }
      if (fs.existsSync(distIndexPath)) {
        files.push({ name: 'Astravex-Chrome-Extension/index.html', content: fs.readFileSync(distIndexPath) });
        const distAssetsDir = path.resolve(process.cwd(), 'dist', 'assets');
        if (fs.existsSync(distAssetsDir)) {
          const walkAssets = (dir: string, relBase: string) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, entry.name);
              const rel = `${relBase}/${entry.name}`;
              if (entry.isDirectory()) walkAssets(full, rel);
              else if (entry.isFile()) files.push({ name: `Astravex-Chrome-Extension/assets/${rel}`, content: fs.readFileSync(full) });
            }
          };
          walkAssets(distAssetsDir, '.');
        }
      } else if (fs.existsSync(rootIndexPath)) {
        files.push({ name: 'Astravex-Chrome-Extension/index.html', content: fs.readFileSync(rootIndexPath) });
      }

      const publicExtensionFiles = [
        { disk: path.resolve(process.cwd(), 'public', 'background.js'), zip: 'Astravex-Chrome-Extension/background.js' },
        { disk: path.resolve(process.cwd(), 'public', 'downloads-popup.html'), zip: 'Astravex-Chrome-Extension/downloads-popup.html' },
        { disk: path.resolve(process.cwd(), 'public', 'downloads-popup.js'), zip: 'Astravex-Chrome-Extension/downloads-popup.js' },
      ];
      for (const item of publicExtensionFiles) {
        if (fs.existsSync(item.disk)) {
          files.push({ name: item.zip, content: fs.readFileSync(item.disk) });
        }
      }

      const publicAssets = [
        { disk: path.resolve(process.cwd(), 'public', 'assets', 'aistudio', '20261204_150710_ba76f0ce.jpg'), zip: 'Astravex-Chrome-Extension/assets/aistudio/20261204_150710_ba76f0ce.jpg' },
        { disk: path.resolve(process.cwd(), 'public', 'pwa-192x192.png'), zip: 'Astravex-Chrome-Extension/pwa-192x192.png' },
        { disk: path.resolve(process.cwd(), 'public', 'pwa-512x512.png'), zip: 'Astravex-Chrome-Extension/pwa-512x512.png' },
      ];
      for (const item of publicAssets) {
        if (fs.existsSync(item.disk)) {
          files.push({ name: item.zip, content: fs.readFileSync(item.disk) });
        }
      }

      files.push({
        name: 'Astravex-Chrome-Extension/README.txt',
        content:
          'Astravex Browser — Chrome Extension (MV3 New Tab + Downloads & Extensions Manager)\n' +
          '==================================================================================\n' +
          '1. Extract this folder.\n' +
          '2. Run `npm run build` in the Astravex workspace if dist/ assets are not yet built.\n' +
          '3. Open chrome://extensions in Google Chrome and enable Developer Mode.\n' +
          '4. Click "Load unpacked" and select the Astravex-Chrome-Extension folder.\n' +
          '5. Open a New Tab (Ctrl+T) for Astravex, or click the extension icon for Live Downloads & Extensions.\n',
      });

      const zip = buildZipBuffer(files);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Astravex-Chrome-Extension-NewTab.zip"');
      return res.send(zip);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || 'Failed to package Chrome extension' });
    }
  });

  // Astravex WebCore Engine & URL/Code Live Inspector for astravex://flags
  app.get('/api/flags/inspect', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) return res.status(400).json({ error: 'Missing url parameter' });
    const customUa = sanitizeWebCoreUa(req.query.ua);
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : undefined;
    const incomingUa = sanitizeWebCoreUa(req.headers['user-agent']);
    const activeUa = customUa || '';
    const started = Date.now();
    try {
      const target = await validateSafeExternalUrl(rawUrl);
      const unwrapped = AstravexUrlResolver.unwrap(target.toString());
      const safeTarget = await validateSafeExternalUrl(unwrapped || target.toString());
      const resp = await safeExternalFetch(safeTarget.toString(), {
        headers: {
          ...getWebCoreRequestHeaders(true, customUa, undefined, incomingUa),
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(6500),
      });
      const resolvedUrl = resp.url || safeTarget.toString();
      await validateSafeExternalUrl(resolvedUrl);
      const html = await resp.text();
      const parsedCode = AstravexHtmlCodeParser.parse(html, resolvedUrl);
      const webCoreProfile = resolveWebCoreProfile({ mode: modeParam, userAgent: activeUa });
      const compiledInspect = compileAstravexWebCoreRuntime(webCoreProfile);
      return res.json({
        ok: true,
        inputUrl: rawUrl,
        finalUrl: resolvedUrl,
        status: resp.status,
        contentType: resp.headers.get('content-type') || 'text/html',
        elapsedMs: Date.now() - started,
        title: parsedCode.title || safeTarget.hostname,
        logoUrl: parsedCode.faviconUrl,
        domBytes: parsedCode.domBytes,
        metrics: parsedCode.metrics,
        parsed: parsedCode,
        engine: {
          name: ASTRAVEX_WEBCORE_NAME,
          architecture: ASTRAVEX_WEBCORE_ARCH,
          version: ASTRAVEX_WEBCORE_VERSION,
          userAgent: webCoreProfile.userAgent,
          platform: webCoreProfile.platform,
          vendor: webCoreProfile.vendor,
          desktopSpoof: `${webCoreProfile.platform || 'Native'} · ${compiledInspect.engineLabel}`,
        },
      });
    } catch (e: any) {
      return res.status(400).json({ error: e?.message || 'Unable to inspect URL' });
    }
  });

  // 10c. Offline & Local LAN Group Messaging Endpoints (vortex://message)
  app.get('/api/messages/groups', (_req, res) => {
    const store = loadMessagesStore();
    res.json({ groups: store.groups, messages: store.messages });
  });

  const sanitizeAvatarDataUrl = (raw: unknown): string | undefined => {
    if (
      typeof raw === 'string' &&
      raw.length <= 160_000 &&
      /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(raw)
    ) {
      return raw;
    }
    return undefined;
  };

  app.post('/api/messages/groups', (req, res) => {
    const { id, name, code, description, createdBy, createdByAvatar } = req.body || {};
    const cleanCode = String(code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24);
    const cleanName = String(name || '').trim().slice(0, 80);
    const store = loadMessagesStore();

    if (cleanCode) {
      const existingByCode = store.groups.find((g) => g.code.toUpperCase() === cleanCode);
      if (existingByCode) {
        return res.json({ ok: true, group: existingByCode, joined: true });
      }
    }
    if (!cleanName) {
      return res.status(400).json({ error: 'اسم الجروب أو كود الجروب الصحيح مطلوب' });
    }
    const groupId = String(id || `grp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`);
    const existingById = store.groups.find((g) => g.id === groupId);
    if (existingById) {
      return res.json({ ok: true, group: existingById, joined: true });
    }

    const finalCode =
      cleanCode || `VTX-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const group: OfflineGroupRecord = {
      id: groupId,
      name: cleanName,
      code: finalCode,
      description: String(description || '').trim().slice(0, 180),
      createdBy: String(createdBy || 'مستخدم Astravex').trim().slice(0, 50),
      createdByAvatar: sanitizeAvatarDataUrl(createdByAvatar),
      createdAt: new Date().toISOString(),
    };
    store.groups.push(group);
    saveMessagesStore(store);
    broadcastMessageEvent('group:created', group);
    res.json({ ok: true, group, joined: false });
  });

  app.post('/api/messages/send', (req, res) => {
    const { id, groupId, senderName, senderAvatar, text, attachmentName, attachmentDataUrl, createdAt } =
      req.body || {};
    const cleanGroupId = String(groupId || '').trim();
    const cleanText = String(text || '').trim().slice(0, 4000);
    const cleanAttachmentUrl =
      typeof attachmentDataUrl === 'string' && attachmentDataUrl.length < 2_200_000
        ? attachmentDataUrl
        : undefined;
    if (!cleanGroupId || (!cleanText && !cleanAttachmentUrl)) {
      return res.status(400).json({ error: 'الرسالة أو المرفق مطلوب' });
    }

    const store = loadMessagesStore();
    if (!store.groups.some((g) => g.id === cleanGroupId)) {
      return res.status(404).json({ error: 'الجروب غير موجود' });
    }
    const msgId = String(id || `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`);
    const existing = store.messages.find((m) => m.id === msgId);
    if (existing) {
      return res.json({ ok: true, message: existing, deduplicated: true });
    }

    const message: OfflineMessageRecord = {
      id: msgId,
      groupId: cleanGroupId,
      senderName: String(senderName || 'مستخدم Astravex').trim().slice(0, 50),
      senderAvatar: sanitizeAvatarDataUrl(senderAvatar),
      text: cleanText,
      attachmentName: attachmentName ? String(attachmentName).slice(0, 120) : undefined,
      attachmentDataUrl: cleanAttachmentUrl,
      createdAt: String(createdAt || new Date().toISOString()),
    };
    store.messages.push(message);
    saveMessagesStore(store);
    broadcastMessageEvent('message:created', message);
    res.json({ ok: true, message });
  });

  app.post('/api/messages/sync', (req, res) => {
    const incomingGroups = Array.isArray(req.body?.groups) ? req.body.groups : [];
    const incomingMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const store = loadMessagesStore();
    const seenGroupIds = new Set(store.groups.map((g) => g.id));
    const seenGroupCodes = new Set(store.groups.map((g) => g.code.toUpperCase()));
    const seenMsgIds = new Set(store.messages.map((m) => m.id));

    for (const g of incomingGroups) {
      if (!g?.id || !g?.name || !g?.code) continue;
      const codeUp = String(g.code).toUpperCase();
      if (seenGroupIds.has(g.id) || seenGroupCodes.has(codeUp)) continue;
      seenGroupIds.add(g.id);
      seenGroupCodes.add(codeUp);
      store.groups.push({
        id: String(g.id),
        name: String(g.name).slice(0, 80),
        code: codeUp.slice(0, 24),
        description: String(g.description || '').slice(0, 180),
        createdBy: String(g.createdBy || 'مستخدم Astravex').slice(0, 50),
        createdByAvatar: sanitizeAvatarDataUrl(g.createdByAvatar),
        createdAt: String(g.createdAt || new Date().toISOString()),
      });
    }

    for (const m of incomingMessages) {
      if (!m?.id || !m?.groupId) continue;
      if (seenMsgIds.has(m.id)) continue;
      if (!seenGroupIds.has(m.groupId)) continue;
      seenMsgIds.add(m.id);
      store.messages.push({
        id: String(m.id),
        groupId: String(m.groupId),
        senderName: String(m.senderName || 'مستخدم Astravex').slice(0, 50),
        senderAvatar: sanitizeAvatarDataUrl(m.senderAvatar),
        text: String(m.text || '').slice(0, 4000),
        attachmentName: m.attachmentName ? String(m.attachmentName).slice(0, 120) : undefined,
        attachmentDataUrl:
          typeof m.attachmentDataUrl === 'string' && m.attachmentDataUrl.length < 2_200_000
            ? m.attachmentDataUrl
            : undefined,
        createdAt: String(m.createdAt || new Date().toISOString()),
      });
    }

    store.messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    saveMessagesStore(store);
    broadcastMessageEvent('sync:updated', store);
    res.json({ ok: true, groups: store.groups, messages: store.messages });
  });

  app.get('/api/messages/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const store = loadMessagesStore();
    res.write(`event: init\ndata: ${JSON.stringify(store)}\n\n`);
    sseMessageClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {}
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseMessageClients.delete(res);
    });
  });

  // 11. Multi-Factor Trust Account Vault APIs
  app.get('/api/account/ip', (req, res) => {
    res.json(getClientIpAndSubnet(req));
  });

  app.post('/api/account/auto-detect', (req, res) => {
    const { hardware } = req.body || {};
    const hwHash = String(hardware?.hardwareHash || '');
    const { ip, subnet } = getClientIpAndSubnet(req);
    const vault = loadVault();
    if (!vault.accounts.length) {
      return res.json({ found: false, ip, subnet });
    }
    const acc =
      vault.accounts.find((a) => hwHash && a.deviceHashes.includes(hwHash)) ||
      vault.accounts.find((a) => subnet && a.networkSubnets.includes(subnet));
    if (!acc) {
      return res.json({ found: false, ip, subnet });
    }

    const deviceMatched = Boolean(hwHash && acc.deviceHashes.includes(hwHash));
    const networkMatched = acc.networkSubnets.includes(subnet);
    const hint = {
      accountId: acc.accountId,
      displayName: acc.displayName,
      maskedEmail: maskEmail(acc.email),
      hasBackupEmail: Boolean(acc.backupEmailHash),
      lastAutosaveAt: acc.lastAutosaveAt,
    };

    if (deviceMatched) {
      const challenge = crypto.randomBytes(24).toString('hex');
      vault.challenges[challenge] = {
        accountId: acc.accountId,
        createdAt: Date.now(),
        hwHash,
        subnet,
      };
      saveVault(vault);
      return res.json({
        found: true,
        status: 'OWNER_RESTORE_PROMPT',
        message: 'يبدو أنك المالك السابق، اضغط استعادة لاسترجاع حسابك وإعداداتك.',
        deviceMatched,
        networkMatched,
        ip,
        subnet,
        restoreChallenge: challenge,
        hint,
      });
    }

    return res.json({
      found: true,
      status: 'ADDITIONAL_VERIFICATION_REQUIRED',
      message: 'تغيّر الجهاز أو الشبكة — يرجى تأكيد هويتك بكلمة المرور أو كلمة الاسترداد.',
      deviceMatched,
      networkMatched,
      ip,
      subnet,
      hint,
    });
  });

  app.post('/api/account/register', (req, res) => {
    const { email, password, displayName, backupEmail, recoveryPhrase, hardware, autosaveState } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPw = String(password || '');
    if (!cleanEmail || cleanPw.length < 6) {
      return res.status(400).json({ error: 'البريد وكلمة المرور (6 أحرف+) مطلوبان' });
    }
    const vault = loadVault();
    if (vault.accounts.some((a) => a.email === cleanEmail)) {
      return res.status(409).json({ error: 'هذا البريد مسجل بالفعل — استخدم تسجيل الدخول' });
    }
    const { ip, subnet } = getClientIpAndSubnet(req);
    const pwHashed = hashPassword(cleanPw);
    const recCode = String(recoveryPhrase || '').trim() || `VTX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const recHashed = hashPassword(recCode);
    const hwHash = String(hardware?.hardwareHash || '');

    const acc: VaultAccountRecord = {
      accountId: `acc-${Date.now()}`,
      email: cleanEmail,
      displayName: String(displayName || cleanEmail.split('@')[0]),
      passwordHash: pwHashed.hash,
      passwordSalt: pwHashed.salt,
      encryptedPassword: encryptVaultText(cleanPw),
      backupEmailHash: backupEmail ? crypto.createHash('sha256').update(String(backupEmail).trim().toLowerCase()).digest('hex') : undefined,
      backupEmailMasked: backupEmail ? maskEmail(String(backupEmail)) : null,
      recoveryHash: recHashed.hash,
      recoverySalt: recHashed.salt,
      deviceHashes: hwHash ? [hwHash] : [],
      networkSubnets: [subnet],
      registeredIp: ip,
      autosave: autosaveState || {},
      lastAutosaveAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const token = crypto.randomBytes(32).toString('hex');
    vault.accounts.push(acc);
    vault.sessions[token] = { accountId: acc.accountId, createdAt: Date.now() };
    saveVault(vault);
    res.json({
      ok: true,
      token,
      profile: toPublicProfile(acc),
      recoveryPhraseOnce: recCode,
    });
  });

  app.post('/api/account/login', (req, res) => {
    const { email, password, hardware, recoveryPhrase, backupEmail } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const vault = loadVault();
    const acc = vault.accounts.find((a) => a.email === cleanEmail);
    if (!acc || !verifyPassword(String(password || ''), acc.passwordSalt, acc.passwordHash)) {
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    }
    const { subnet } = getClientIpAndSubnet(req);
    const hwHash = String(hardware?.hardwareHash || '');
    const knownDevice = Boolean(hwHash && acc.deviceHashes.includes(hwHash));
    const knownNet = acc.networkSubnets.includes(subnet);
    if (!knownDevice && !knownNet) {
      const recOk = recoveryPhrase && verifyPassword(String(recoveryPhrase).trim(), acc.recoverySalt, acc.recoveryHash);
      const bkpOk =
        backupEmail &&
        acc.backupEmailHash &&
        crypto.createHash('sha256').update(String(backupEmail).trim().toLowerCase()).digest('hex') === acc.backupEmailHash;
      if (!recOk && !bkpOk) {
        return res.status(403).json({
          requiresStepUp: true,
          error: 'تغيّر الجهاز والشبكة معاً — أدخل كلمة الاسترداد أو البريد الاحتياطي.',
        });
      }
    }
    if (hwHash && !acc.deviceHashes.includes(hwHash)) acc.deviceHashes.push(hwHash);
    if (!acc.networkSubnets.includes(subnet)) acc.networkSubnets.push(subnet);
    const token = crypto.randomBytes(32).toString('hex');
    vault.sessions[token] = { accountId: acc.accountId, createdAt: Date.now() };
    saveVault(vault);
    res.json({ ok: true, token, profile: toPublicProfile(acc), autosave: acc.autosave });
  });

  app.post('/api/account/restore-trusted', (req, res) => {
    const { restoreChallenge, hardware } = req.body || {};
    const vault = loadVault();
    const ch = vault.challenges[String(restoreChallenge || '')];
    if (!ch || Date.now() - ch.createdAt > 15 * 60 * 1000) {
      return res.status(400).json({ error: 'انتهت صلاحية جلسة الاستعادة' });
    }
    const acc = vault.accounts.find((a) => a.accountId === ch.accountId);
    const hwHash = String(hardware?.hardwareHash || '');
    if (!acc || (ch.hwHash && hwHash !== ch.hwHash)) {
      return res.status(403).json({
        requiresStepUp: true,
        error: 'يلزم تأكيد كلمة المرور أو كلمة الاسترداد.',
      });
    }
    delete vault.challenges[String(restoreChallenge)];
    const { subnet } = getClientIpAndSubnet(req);
    if (!acc.networkSubnets.includes(subnet)) acc.networkSubnets.push(subnet);
    const token = crypto.randomBytes(32).toString('hex');
    vault.sessions[token] = { accountId: acc.accountId, createdAt: Date.now() };
    saveVault(vault);
    res.json({ ok: true, token, profile: toPublicProfile(acc), autosave: acc.autosave });
  });

  app.post('/api/account/recover', (req, res) => {
    const { email, recoveryPhrase, backupEmail, hardware } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const vault = loadVault();
    const acc = vault.accounts.find((a) => a.email === cleanEmail);
    if (!acc) return res.status(404).json({ error: 'الحساب غير موجود' });
    const recOk = recoveryPhrase && verifyPassword(String(recoveryPhrase).trim(), acc.recoverySalt, acc.recoveryHash);
    const bkpOk =
      backupEmail &&
      acc.backupEmailHash &&
      crypto.createHash('sha256').update(String(backupEmail).trim().toLowerCase()).digest('hex') === acc.backupEmailHash;
    if (!recOk && !bkpOk) {
      return res.status(403).json({ error: 'كلمة الاسترداد أو البريد الاحتياطي غير متطابق' });
    }
    const hwHash = String(hardware?.hardwareHash || '');
    const { subnet } = getClientIpAndSubnet(req);
    if (hwHash && !acc.deviceHashes.includes(hwHash)) acc.deviceHashes.push(hwHash);
    if (!acc.networkSubnets.includes(subnet)) acc.networkSubnets.push(subnet);
    const token = crypto.randomBytes(32).toString('hex');
    vault.sessions[token] = { accountId: acc.accountId, createdAt: Date.now() };
    saveVault(vault);
    res.json({ ok: true, token, profile: toPublicProfile(acc), autosave: acc.autosave });
  });

  function authenticateVault(req: Request): { vault: VaultStore; acc: VaultAccountRecord; token: string } | null {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) return null;
    const vault = loadVault();
    const sess = vault.sessions[token];
    if (!sess) return null;
    const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
    if (!sess.createdAt || Date.now() - sess.createdAt > SESSION_TTL_MS) {
      delete vault.sessions[token];
      saveVault(vault);
      return null;
    }
    const acc = vault.accounts.find((a) => a.accountId === sess.accountId);
    if (!acc) return null;
    return { vault, acc, token };
  }

  app.post('/api/account/update-trust', (req, res) => {
    const auth = authenticateVault(req);
    if (!auth) return res.status(401).json({ error: 'Unauthorized' });
    const { backupEmail, regenerateRecovery } = req.body || {};
    if (backupEmail) {
      const clean = String(backupEmail).trim().toLowerCase();
      auth.acc.backupEmailHash = crypto.createHash('sha256').update(clean).digest('hex');
      auth.acc.backupEmailMasked = maskEmail(clean);
    }
    let recoveryPhraseOnce: string | undefined;
    if (regenerateRecovery) {
      recoveryPhraseOnce = `VTX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const r = hashPassword(recoveryPhraseOnce);
      auth.acc.recoveryHash = r.hash;
      auth.acc.recoverySalt = r.salt;
    }
    saveVault(auth.vault);
    res.json({ ok: true, profile: toPublicProfile(auth.acc), recoveryPhraseOnce });
  });

  app.post('/api/account/update-profile', (req, res) => {
    const auth = authenticateVault(req);
    if (!auth) return res.status(401).json({ error: 'يرجى تسجيل الدخول إلى الحساب أولاً' });
    const { displayName, backupEmail, regenerateRecovery } = req.body || {};
    if (typeof displayName === 'string' && displayName.trim()) {
      auth.acc.displayName = displayName.trim().slice(0, 60);
    }
    if (typeof backupEmail === 'string' && backupEmail.includes('@')) {
      const clean = backupEmail.trim().toLowerCase();
      auth.acc.backupEmailHash = crypto.createHash('sha256').update(clean).digest('hex');
      auth.acc.backupEmailMasked = maskEmail(clean);
    }
    let recoveryPhraseOnce: string | undefined;
    if (regenerateRecovery) {
      recoveryPhraseOnce = `VTX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const r = hashPassword(recoveryPhraseOnce);
      auth.acc.recoveryHash = r.hash;
      auth.acc.recoverySalt = r.salt;
    }
    saveVault(auth.vault);
    res.json({ ok: true, profile: toPublicProfile(auth.acc), recoveryPhraseOnce });
  });

  app.post('/api/account/autosave', (req, res) => {
    const auth = authenticateVault(req);
    if (!auth) return res.status(401).json({ error: 'Unauthorized' });
    auth.acc.autosave = req.body?.autosaveState || {};
    auth.acc.lastAutosaveAt = new Date().toISOString();
    saveVault(auth.vault);
    res.json({ ok: true, profile: toPublicProfile(auth.acc) });
  });

  app.post('/api/account/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      const vault = loadVault();
      delete vault.sessions[token];
      saveVault(vault);
    }
    res.json({ ok: true });
  });

  app.post('/api/account/reveal-credentials', (req, res) => {
    const auth = authenticateVault(req);
    if (!auth) return res.status(401).json({ error: 'Unauthorized' });
    res.json({
      email: auth.acc.email,
      password: decryptVaultText(auth.acc.encryptedPassword),
    });
  });

  // 12. Modified Firebase-Linked Astravex Portal Auth (astravex.login.com <-> astravex.cods)
  app.get('/api/astravex-auth/accounts', (_req, res) => {
    const vault = loadVault();
    const accounts = vault.accounts.map((a) => ({
      accountId: a.accountId,
      email: a.email,
      displayName: a.displayName,
      lastAutosaveAt: a.lastAutosaveAt,
    }));
    res.json({ accounts });
  });

  app.post('/api/astravex-auth/start-challenge', (req, res) => {
    const { email, mode = 'login', displayName, firebaseUid } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
    }
    const vault = loadVault();
    vault.portalChallenges = vault.portalChallenges || {};

    // Prune expired challenges (> 15 minutes)
    const now = Date.now();
    for (const key of Object.keys(vault.portalChallenges)) {
      if (now - (vault.portalChallenges[key]?.createdAt || 0) > 15 * 60 * 1000) {
        delete vault.portalChallenges[key];
      }
    }

    const existingAcc = vault.accounts.find((a) => a.email === cleanEmail);
    const reqMode: 'register' | 'login' | 'switch' =
      mode === 'register' ? 'register' : mode === 'switch' ? 'switch' : 'login';

    if (reqMode === 'register' && existingAcc) {
      return res.status(409).json({
        error: 'هذا البريد مسجل مسبقاً في Astravex! اختر "حساب حالي / التبديل لحساب آخر" للدخول إليه.',
        shouldSwitchToLogin: true,
      });
    }
    if ((reqMode === 'login' || reqMode === 'switch') && !existingAcc) {
      return res.status(404).json({
        error: 'هذا البريد غير مسجل بعد في Astravex. اختر "مستخدم جديد" لإنشاء حساب جديد.',
        shouldSwitchToRegister: true,
      });
    }

    const code = `AX-${crypto.randomInt(100000, 999999)}`;
    const challengeId = `axc-${crypto.randomBytes(10).toString('hex')}`;
    vault.portalChallenges[challengeId] = {
      challengeId,
      email: cleanEmail,
      mode: reqMode,
      displayName:
        typeof displayName === 'string' && displayName.trim()
          ? displayName.trim().slice(0, 60)
          : existingAcc?.displayName || cleanEmail.split('@')[0],
      code,
      firebaseUid: typeof firebaseUid === 'string' && firebaseUid.trim() ? firebaseUid.trim() : undefined,
      createdAt: now,
      attempts: 0,
    };
    saveVault(vault);

    res.json({
      ok: true,
      challengeId,
      email: cleanEmail,
      mode: reqMode,
      expiresInSec: 900,
    });
  });

  app.get('/api/astravex-auth/cods-active', (req, res) => {
    const requestedId = String(req.query.challengeId || '').trim();
    const vault = loadVault();
    const map = vault.portalChallenges || {};
    const now = Date.now();
    const list = Object.values(map)
      .filter((c) => now - c.createdAt <= 15 * 60 * 1000)
      .sort((a, b) => b.createdAt - a.createdAt);

    const active = requestedId ? map[requestedId] || list[0] || null : list[0] || null;
    res.json({
      activeChallenge: active
        ? {
            challengeId: active.challengeId,
            email: active.email,
            mode: active.mode,
            displayName: active.displayName,
            code: active.code,
            attempts: active.attempts,
            createdAt: active.createdAt,
            expiresAt: active.createdAt + 15 * 60 * 1000,
          }
        : null,
      allChallenges: list.slice(0, 5).map((c) => ({
        challengeId: c.challengeId,
        email: c.email,
        mode: c.mode,
        code: c.code,
        createdAt: c.createdAt,
      })),
    });
  });

  app.post('/api/astravex-auth/cods-regenerate', (req, res) => {
    const { challengeId } = req.body || {};
    const vault = loadVault();
    const map = vault.portalChallenges || {};
    const list = Object.values(map).sort((a, b) => b.createdAt - a.createdAt);
    const target = (challengeId && map[String(challengeId)]) || list[0];
    if (!target) {
      // Standalone random AI code generator on astravex.cods when no login challenge is active
      return res.json({
        ok: true,
        standaloneCode: `AX-${crypto.randomInt(100000, 999999)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      });
    }
    target.code = `AX-${crypto.randomInt(100000, 999999)}`;
    target.createdAt = Date.now();
    saveVault(vault);
    res.json({
      ok: true,
      challengeId: target.challengeId,
      code: target.code,
      email: target.email,
    });
  });

  app.post('/api/astravex-auth/verify-code', (req, res) => {
    const { challengeId, email, code, hardware, autosaveState, firebaseUid } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const vault = loadVault();
    const map = vault.portalChallenges || {};

    const target =
      (challengeId && map[String(challengeId)]) ||
      Object.values(map)
        .filter((c) => c.email === cleanEmail)
        .sort((a, b) => b.createdAt - a.createdAt)[0];

    if (!target) {
      return res.status(400).json({
        retryRequired: true,
        error: 'انتهت صلاحية كود التحقق أو لم يتم طلبه بعد — اطلب كوداً جديداً من astravex.cods.',
      });
    }

    if (!cleanCode || cleanCode !== target.code.toUpperCase()) {
      target.attempts = (target.attempts || 0) + 1;
      saveVault(vault);
      return res.status(400).json({
        retryRequired: true,
        attempts: target.attempts,
        error:
          '❌ الكود غير صحيح! تسجيل الدخول يتطلب الكود الضروري الصحيح من موقع astravex.cods — يرجى التكرار وإدخال الكود الصحيح.',
      });
    }

    // Valid code matched! Create or switch/login account cleanly
    delete map[target.challengeId];
    const { ip, subnet } = getClientIpAndSubnet(req);
    const hwHash = String(hardware?.hardwareHash || '');

    let acc = vault.accounts.find((a) => a.email === target.email);
    if (!acc) {
      const autoPw = `AX-${crypto.randomBytes(8).toString('hex')}`;
      const pwHashed = hashPassword(autoPw);
      const recCode = `VTX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const recHashed = hashPassword(recCode);
      acc = {
        accountId: `acc-${Date.now()}`,
        email: target.email,
        displayName: target.displayName || target.email.split('@')[0],
        passwordHash: pwHashed.hash,
        passwordSalt: pwHashed.salt,
        encryptedPassword: encryptVaultText(autoPw),
        recoveryHash: recHashed.hash,
        recoverySalt: recHashed.salt,
        deviceHashes: hwHash ? [hwHash] : [],
        networkSubnets: [subnet],
        registeredIp: ip,
        autosave: autosaveState || {},
        lastAutosaveAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      vault.accounts.push(acc);
    } else {
      if (hwHash && !acc.deviceHashes.includes(hwHash)) acc.deviceHashes.push(hwHash);
      if (!acc.networkSubnets.includes(subnet)) acc.networkSubnets.push(subnet);
      acc.lastAutosaveAt = new Date().toISOString();
    }

    const token = crypto.randomBytes(32).toString('hex');
    vault.sessions[token] = { accountId: acc.accountId, createdAt: Date.now() };
    saveVault(vault);

    res.json({
      ok: true,
      token,
      profile: toPublicProfile(acc),
      autosave: acc.autosave || {},
      firebaseLinked: Boolean(firebaseUid || target.firebaseUid),
      mode: target.mode,
    });
  });

  app.post('/api/astravex-portal/design', async (req, res) => {
    const { site = 'login', prompt = '' } = req.body || {};
    const ai = getGeminiClient();
    const defaultDesign =
      site === 'cods'
        ? {
            headline: 'Astravex.Cods · مولّد أكواد التحقق بالذكاء الاصطناعي',
            subtitle: 'كود أمان عشوائي مشفّر وفوري مرتبط ببوابة Firebase & Astravex Login',
            badge: 'AI Code Engine · 256-Bit Random',
            accentHex: '#0ea5e9',
          }
        : {
            headline: 'Astravex.Login.com · بوابة الهوية السحابية عبر Firebase',
            subtitle: 'أنشئ حساباً جديداً أو بدّل لحسابك الثاني بسهولة مع تحقق إلزامي عبر astravex.cods',
            badge: 'Firebase + AI Designed Portal',
            accentHex: '#6366f1',
          };

    if (!ai) {
      return res.json({ design: defaultDesign, aiEnhanced: false });
    }

    try {
      const interaction = await (ai.interactions as any).create(
        {
          model: 'gemini-3.5-flash-lite',
          input: `صمّم هوية نصية ولونية قصيرة بالعربية لموقع ${site === 'cods' ? 'astravex.cods (توليد أكواد عشوائية)' : 'astravex.login.com (بوابة تسجيل دخول Firebase)'}${prompt ? ` بأسلوب: ${String(prompt).slice(0, 120)}` : ''}.`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                headline: { type: 'string' },
                subtitle: { type: 'string' },
                badge: { type: 'string' },
                accentHex: { type: 'string' },
              },
              required: ['headline', 'subtitle', 'badge', 'accentHex'],
            },
          },
          generation_config: { thinking_level: 'low' },
          store: false,
        },
        { maxRetries: 0, timeout: 15_000 },
      );
      const parsed = JSON.parse(extractInteractionText(interaction) || '{}');
      return res.json({
        design: {
          headline: String(parsed.headline || defaultDesign.headline),
          subtitle: String(parsed.subtitle || defaultDesign.subtitle),
          badge: String(parsed.badge || defaultDesign.badge),
          accentHex: /^#[0-9a-f]{6}$/i.test(String(parsed.accentHex || ''))
            ? parsed.accentHex
            : defaultDesign.accentHex,
        },
        aiEnhanced: true,
      });
    } catch (err: any) {
      if (isQuotaError(err)) {
        markModelQuotaCooldown('gemini-3.5-flash-lite', String(err?.message || ''));
      }
      return res.json({ design: defaultDesign, aiEnhanced: false });
    }
  });

  app.post(
    '/api/export-ad-mp3',
    express.raw({ type: ['audio/wav', 'audio/wave', 'application/octet-stream'], limit: '10mb' }),
    (req, res) => {
      const wavBuf = req.body;
      if (!Buffer.isBuffer(wavBuf) || wavBuf.length < 44 || wavBuf.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: 'Invalid audio payload' });
      }
      // Verify standard RIFF / WAVE header bytes
      if (wavBuf.toString('ascii', 0, 4) !== 'RIFF' || wavBuf.toString('ascii', 8, 12) !== 'WAVE') {
        return res.status(400).json({ error: 'Expected valid WAV audio stream' });
      }

      const ff = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-f',
          'wav',
          '-i',
          'pipe:0',
          '-codec:a',
          'libmp3lame',
          '-b:a',
          '192k',
          '-f',
          'mp3',
          'pipe:1',
        ],
        { shell: false }
      );

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let finished = false;
      const killTimer = setTimeout(() => {
        if (!finished) {
          finished = true;
          try {
            ff.kill('SIGKILL');
          } catch {}
          if (!res.headersSent) {
            res.status(504).json({ error: 'Audio conversion timed out' });
          }
        }
      }, 15000);

      ff.stdout.on('data', (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes > 12 * 1024 * 1024) {
          finished = true;
          clearTimeout(killTimer);
          try {
            ff.kill('SIGKILL');
          } catch {}
          if (!res.headersSent) {
            res.status(413).json({ error: 'Output exceeds size limit' });
          }
          return;
        }
        chunks.push(chunk);
      });

      ff.on('error', () => {
        if (finished) return;
        finished = true;
        clearTimeout(killTimer);
        if (!res.headersSent) {
          res.status(500).json({ error: 'MP3 encoder unavailable' });
        }
      });

      ff.on('close', (code) => {
        if (finished) return;
        finished = true;
        clearTimeout(killTimer);
        if (code !== 0 || chunks.length === 0) {
          if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to encode MP3' });
          }
          return;
        }
        const mp3Buf = Buffer.concat(chunks);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Disposition', 'attachment; filename="astravex-ad-soundtrack.mp3"');
        res.setHeader('Content-Length', String(mp3Buf.length));
        res.send(mp3Buf);
      });

      ff.stdin.on('error', () => {});
      ff.stdin.end(wavBuf);
    }
  );

  app.post(
    '/api/export-ad-mp4',
    express.raw({ type: 'application/octet-stream', limit: '85mb' }),
    async (req, res) => {
      const payload = req.body;
      if (!Buffer.isBuffer(payload) || payload.length < 64) {
        return res.status(400).json({ error: 'Invalid video export payload' });
      }
      if (payload.toString('ascii', 0, 4) !== 'AXM1') {
        return res.status(400).json({ error: 'Invalid container signature' });
      }
      const wavLen = payload.readUInt32LE(4);
      if (wavLen < 44 || wavLen > 15 * 1024 * 1024 || 8 + wavLen + 64 > payload.length) {
        return res.status(400).json({ error: 'Invalid audio stream length' });
      }
      const wavBuf = payload.subarray(8, 8 + wavLen);
      const mjpegBuf = payload.subarray(8 + wavLen);
      if (wavBuf.toString('ascii', 0, 4) !== 'RIFF' || wavBuf.toString('ascii', 8, 12) !== 'WAVE') {
        return res.status(400).json({ error: 'Invalid WAV audio header' });
      }
      if (mjpegBuf[0] !== 0xff || mjpegBuf[1] !== 0xd8) {
        return res.status(400).json({ error: 'Invalid MJPEG frame stream' });
      }

      let tmpDir = '';
      try {
        tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ax-mp4-'));
        const wavPath = path.join(tmpDir, 'audio.wav');
        const mjpegPath = path.join(tmpDir, 'frames.mjpeg');
        const mp4Path = path.join(tmpDir, 'out.mp4');

        await Promise.all([
          fs.promises.writeFile(wavPath, wavBuf),
          fs.promises.writeFile(mjpegPath, mjpegBuf),
        ]);

        await new Promise<void>((resolve, reject) => {
          execFile(
            'ffmpeg',
            [
              '-hide_banner',
              '-loglevel',
              'error',
              '-y',
              '-framerate',
              '24',
              '-f',
              'mjpeg',
              '-i',
              mjpegPath,
              '-i',
              wavPath,
              '-c:v',
              'libx264',
              '-preset',
              'veryfast',
              '-crf',
              '22',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-shortest',
              '-movflags',
              '+faststart',
              mp4Path,
            ],
            { timeout: 60000, maxBuffer: 2 * 1024 * 1024 },
            (err) => {
              if (err) return reject(err);
              resolve();
            }
          );
        });

        const mp4Buf = await fs.promises.readFile(mp4Path);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Disposition', 'attachment; filename="astravex-ad-video.mp4"');
        res.setHeader('Content-Length', String(mp4Buf.length));
        res.send(mp4Buf);
      } catch {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to encode MP4 video' });
        }
      } finally {
        if (tmpDir) {
          await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
        }
      }
    }
  );

  const httpServer = http.createServer(app);

  // Rescue leaked root-relative ES module imports, chunks, WASM, CSS/fonts, or API calls originating from proxied pages
  app.use(async (req: Request, res: Response, next) => {
    const reqPath = req.path || '/';
    const referer = String(req.headers.referer || '');
    const hasUpstreamProxyReferer = /\/api\/(?:web-render|px\/)/i.test(referer);
    const localPublicPath = path.resolve(process.cwd(), 'public', reqPath.replace(/^\/+/, ''));
    if (localPublicPath.startsWith(path.resolve(process.cwd(), 'public')) && fs.existsSync(localPublicPath)) {
      return next();
    }
    if (process.env.NODE_ENV === 'production') {
      const localDistPath = path.resolve(process.cwd(), 'dist', reqPath.replace(/^\/+/, ''));
      if (localDistPath.startsWith(path.resolve(process.cwd(), 'dist')) && fs.existsSync(localDistPath)) {
        return next();
      }
    }
    if (
      reqPath === '/' ||
      reqPath === '/index.html' ||
      /^\/(?:assets\/aistudio\/|src\/|@|node_modules\/|api\/|sites\/|boot-guard\.js|pwa-|apple-touch-icon|manifest\.webmanifest|sw\.js|workbox-|favicon\.ico|robots\.txt)/i.test(reqPath) ||
      (!hasUpstreamProxyReferer && /^\/assets\//i.test(reqPath))
    ) {
      return next();
    }
    const secDest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
    let targetOrigin = '';
    let hasProxyReferer = false;
    const pxRefMatch = referer.match(/\/api\/px\/(https?)\/([^/?#]+)/i);
    if (pxRefMatch) {
      targetOrigin = `${pxRefMatch[1].toLowerCase()}://${pxRefMatch[2]}`;
      hasProxyReferer = true;
    } else if (/\/api\/web-render/i.test(referer)) {
      try {
        const refUrl = new URL(referer);
        const inner = refUrl.searchParams.get('url');
        if (inner && /^https?:\/\//i.test(inner)) {
          targetOrigin = new URL(inner).origin;
          hasProxyReferer = true;
        }
      } catch {}
    } else if (secDest && secDest !== 'document') {
      const cookieStr = String(req.headers.cookie || '');
      const axCookieMatch = cookieStr.match(/(?:^|;\s*)ax_px_ref=([^;]+)/);
      if (axCookieMatch) {
        try {
          const decoded = decodeURIComponent(axCookieMatch[1]);
          if (/^https?:\/\//i.test(decoded)) targetOrigin = new URL(decoded).origin;
        } catch {}
      }
    }
    if (!targetOrigin) return next();
    const reconstructedUrl = `${targetOrigin}${req.originalUrl}`;
    const acceptHdr = String(req.headers.accept || '');
    if (
      req.method === 'GET' &&
      (secDest === 'iframe' || (hasProxyReferer && (secDest === 'document' || /text\/html/i.test(acceptHdr))))
    ) {
      const refEngine = referer.match(/[?&](?:engine|engineMode)=([a-z0-9_]+)/i)?.[1] || '';
      const engQs = refEngine ? `&engine=${encodeURIComponent(refEngine)}` : '';
      return res.redirect(307, `/api/web-render?url=${encodeURIComponent(reconstructedUrl)}${engQs}`);
    }
    return handleAssetProxyRequest(req, res, reconstructedUrl, { forceDownload: false, vpnEnabled: true });
  });

  // Frontend Vite Dev Middleware or Static Production Dist
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '7d', index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      if (
        /^\/(?:assets|sites)\//i.test(req.path) ||
        /\.(?:js|mjs|cjs|css|map|json|wasm|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|ogg|pdf|zip)$/i.test(req.path)
      ) {
        return res.status(404).type('text/plain').send('Not found');
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((err: any, _req: Request, res: Response, _next: any) => {
    if (res.headersSent) return;
    const statusCode = Number(err?.status || err?.statusCode || (err instanceof SyntaxError ? 400 : 500));
    res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
      error: statusCode === 400 ? 'Invalid request payload' : 'Internal server error',
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Astravex server listening on http://localhost:${PORT}`);
  });

  const cleanupAll = () => {
    httpServer.close();
  };
  process.on('SIGINT', cleanupAll);
  process.on('SIGTERM', cleanupAll);
}

startServer().catch((err) => {
  console.error('Failed to start Astravex server:', err);
  process.exit(1);
});