import { DeviceSpeedProfile, HardwareDiagnosticInfo } from '../types';

let cachedDiagnostics: HardwareDiagnosticInfo | null = null;

export function detectAdaptiveDeviceType(): 'pc' | 'mobile' {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'pc';
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const narrowViewport = window.innerWidth > 0 && window.innerWidth <= 768;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    (navigator.maxTouchPoints || 0) > 1;
  if (isMobileUa || (coarsePointer && narrowViewport)) {
    return 'mobile';
  }
  return 'pc';
}

async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function computeDeviceSpeedProfile(
  hw?: HardwareDiagnosticInfo | null
): DeviceSpeedProfile {
  const cores = hw?.cpuCores ?? 4;
  const mem = hw?.memoryGb ?? 4;
  const hasWebGL = hw?.hasWebGL ?? false;
  const hasWebGL2 = hw?.hasWebGL2 ?? false;
  const isSlowDisk = hw?.storageType === 'HDD / قياسي' || (hw?.diskLatencyMs ?? 0) >= 35;
  const isSoftwareGpu = /swiftshader|llvmpipe|software|no-webgl|basic render/i.test(
    hw?.gpuRenderer || ''
  );

  // Weak / Potato PC or slow HDD / missing hardware GPU
  if (cores <= 2 || mem <= 2 || !hasWebGL || isSoftwareGpu || (isSlowDisk && cores <= 4)) {
    return {
      tier: 'potato',
      labelAr: isSlowDisk ? 'PC قرص HDD / خفيف' : 'PC خفيف (Turbo Lite)',
      labelEn: isSlowDisk ? 'HDD / Lite PC' : 'Lite PC (Turbo Lite)',
      pcClassLabel: isSlowDisk ? 'فئة الجهاز: قرص HDD (تخفيف الكاش تلقائياً)' : 'فئة الجهاز: PC خفيف (480p H.264)',
      pcClassLabelEn: isSlowDisk ? 'Device Tier: HDD (Auto Cache Trim)' : 'Device Tier: Lite PC (480p H.264)',
      summaryAr: 'تشغيل مباشر مخفف للرام والقرص مع إجبار H.264 ومنع المؤثرات الثقيلة',
      summaryEn: 'Lightweight playback tuned for low RAM/disk with forced H.264 and minimal visual overhead',
      maxVideoQuality: '480p',
      targetFps: 24,
      jpegQuality: 58,
      everyNthFrame: 2,
      minFrameIntervalMs: 42,
      maxWidth: 1280,
      maxHeight: 720,
      dpr: 0.78,
    };
  }

  // Strong PC (8+ cores, 8+ GB RAM, WebGL2, SSD/fast disk)
  if (cores >= 8 && mem >= 8 && hasWebGL2 && !isSlowDisk) {
    return {
      tier: 'turbo',
      labelAr: 'PC قوي + SSD (60 FPS)',
      labelEn: 'High-Perf PC + SSD (60 FPS)',
      pcClassLabel: 'فئة الجهاز: PC قوي للأداء العالي',
      pcClassLabelEn: 'Device Tier: High-Performance PC',
      summaryAr: 'تشغيل كامل على الهاردوير والقرص السريع بأعلى سلاسة واستقرار',
      summaryEn: 'Full hardware acceleration and fast SSD caching for maximum smoothness',
      maxVideoQuality: '1080p',
      targetFps: 60,
      jpegQuality: 80,
      everyNthFrame: 1,
      minFrameIntervalMs: 16,
      maxWidth: 1920,
      maxHeight: 1080,
      dpr: 1.5,
    };
  }

  // Mid-range / Balanced PC
  return {
    tier: 'balanced',
    labelAr: isSlowDisk ? 'PC متوازن (قرص HDD)' : 'PC مكتبي متوازن',
    labelEn: isSlowDisk ? 'Balanced PC (HDD)' : 'Balanced Desktop PC',
    pcClassLabel: isSlowDisk ? 'فئة الجهاز: مكتبي بقرص HDD (720p H.264)' : 'فئة الجهاز: PC مكتبي متوازن (720p H.264)',
    pcClassLabelEn: isSlowDisk ? 'Device Tier: Desktop HDD (720p H.264)' : 'Device Tier: Balanced Desktop (720p H.264)',
    summaryAr: 'تعريف كمبيوتر حديث + H.264 وتوازن تلقائي للذاكرة والقرص',
    summaryEn: 'Modern desktop profile with H.264 and automatic memory/disk balancing',
    maxVideoQuality: '720p',
    targetFps: isSlowDisk ? 30 : 38,
    jpegQuality: isSlowDisk ? 66 : 72,
    everyNthFrame: isSlowDisk ? 2 : 1,
    minFrameIntervalMs: isSlowDisk ? 34 : 26,
    maxWidth: 1440,
    maxHeight: 900,
    dpr: 1.0,
  };
}

async function measureStorageBenchmark(): Promise<{
  storageType: 'SSD / NVMe' | 'HDD / قياسي';
  diskLatencyMs: number;
  storageQuotaMb: number;
}> {
  let storageQuotaMb = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (est?.quota) {
        storageQuotaMb = Math.round(est.quota / (1024 * 1024));
      }
    }
  } catch {}

  let diskLatencyMs = 12;
  try {
    const start = performance.now();
    await new Promise<void>((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, 500);
      try {
        const req = indexedDB.open('vortex_disk_probe_v1', 1);
        req.onupgradeneeded = () => {
          try {
            req.result.createObjectStore('probe');
          } catch {}
        };
        req.onsuccess = () => {
          try {
            const db = req.result;
            const tx = db.transaction('probe', 'readwrite');
            tx.objectStore('probe').put({ ts: Date.now(), payload: 'x'.repeat(2048) }, 'k');
            tx.oncomplete = () => {
              db.close();
              done();
            };
            tx.onerror = () => {
              db.close();
              done();
            };
          } catch {
            done();
          }
        };
        req.onerror = () => done();
        req.onblocked = () => done();
      } catch {
        done();
      }
    });
    diskLatencyMs = Math.max(1, Math.round(performance.now() - start));
  } catch {
    diskLatencyMs = 18;
  }

  return {
    storageType: diskLatencyMs >= 35 ? 'HDD / قياسي' : 'SSD / NVMe',
    diskLatencyMs,
    storageQuotaMb,
  };
}

export async function collectHardwareDiagnostics(): Promise<HardwareDiagnosticInfo> {
  if (cachedDiagnostics) return cachedDiagnostics;
  try {
    const raw = sessionStorage.getItem('astravex_hw_diag_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as HardwareDiagnosticInfo;
      if (parsed && typeof parsed.hardwareHash === 'string' && parsed.cpuCores > 0) {
        cachedDiagnostics = parsed;
        return parsed;
      }
    }
  } catch {}

  let hasWebGL = false;
  let hasWebGL2 = false;
  let gpuVendor = 'Software / No-WebGL';
  let gpuRenderer = 'CPU Fallback Rasterizer';

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl2 = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
    });
    const gl =
      gl2 ||
      canvas.getContext('webgl', {
        failIfMajorPerformanceCaveat: false,
        powerPreference: 'default',
      }) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (gl2) hasWebGL2 = true;
    if (gl) {
      hasWebGL = true;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuVendor = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || gpuVendor);
        gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || gpuRenderer);
      } else {
        gpuVendor = String(gl.getParameter(gl.VENDOR) || gpuVendor);
        gpuRenderer = String(gl.getParameter(gl.RENDERER) || gpuRenderer);
      }
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {}
    }
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    hasWebGL = false;
    hasWebGL2 = false;
  }

  const diskInfo = await measureStorageBenchmark();

  const screenW = typeof screen !== 'undefined' ? screen.width : 1366;
  const screenH = typeof screen !== 'undefined' ? screen.height : 768;
  const colorDepth = typeof screen !== 'undefined' ? screen.colorDepth : 24;
  const pixelRatio = typeof window !== 'undefined' ? Number(window.devicePixelRatio || 1) : 1;
  const cpuCores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 4) : 4;
  const memoryGb = typeof navigator !== 'undefined' ? Number((navigator as any).deviceMemory || 4) : 4;
  const platform = typeof navigator !== 'undefined' ? String(navigator.platform || 'PC') : 'PC';
  const timezone =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC';

  // Deterministic hardware + screen signature that survives OS reformat
  const rawSig = [
    screenW,
    screenH,
    colorDepth,
    pixelRatio,
    cpuCores,
    memoryGb,
    platform,
    gpuVendor,
    gpuRenderer,
  ].join('|');
  const hardwareHash = await sha256Hex(rawSig);

  cachedDiagnostics = {
    hardwareHash,
    screenResolution: `${screenW}x${screenH}`,
    colorDepth,
    pixelRatio,
    cpuCores,
    memoryGb,
    platform,
    timezone,
    gpuVendor,
    gpuRenderer,
    hasWebGL,
    hasWebGL2,
    storageType: diskInfo.storageType,
    diskLatencyMs: diskInfo.diskLatencyMs,
    storageQuotaMb: diskInfo.storageQuotaMb,
  };
  try {
    sessionStorage.setItem('astravex_hw_diag_v1', JSON.stringify(cachedDiagnostics));
  } catch {}
  return cachedDiagnostics;
}
