import React, { useState, useEffect, useMemo } from 'react';
import {
  FlaskConical,
  Search,
  RotateCcw,
  Cpu,
  Gamepad2,
  ShieldCheck,
  Gauge,
  KeyRound,
  Layers,
  Sparkles,
  Globe,
  Download,
  Puzzle,
  HardDrive,
  Lock,
  Image as ImageIcon,
  Zap,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Lock as LockIcon,
  Unlock,
  Plus,
  Trash2,
  Sliders,
  Code2,
  FileCode2,
} from 'lucide-react';
import {
  AppLanguage,
  VortexFlags,
  DEFAULT_VORTEX_FLAGS,
  HardwareDiagnosticInfo,
  AstravexEngineConfig,
  WebCoreScreenProfile,
  DEFAULT_ASTRAVEX_ENGINE_CONFIG,
  ASTRAVEX_WEBCORE_UA,
  ASTRAVEX_WEBCORE_PRESET,
  ASTRAVEX_WEBCORE_VERSION,
  ASTRAVEX_CHROMIUM_DEFAULT_VERSION,
  ASTRAVEX_CHROMIUM_PRESET,
  AstravexHostEngineChoice,
  MOZILLA_GECKO_DEFAULT_VERSION,
  MOZILLA_GECKO_DESKTOP_UA,
  MOZILLA_GECKO_PRESET,
  WebCorePerformanceTelemetry,
} from '../types';
import { getLanguageDir } from '../lib/i18n';
import { buildWebCoreRuntimeCode } from '../lib/astravexEngineBuilder';
import { WebCorePerformanceWidget } from './WebCorePerformanceWidget';
import {
  buildChromiumArgs,
  restartNativeApp,
  syncFlagsToNativeEngine,
} from '../lib/browserBridge';

interface FlagsViewProps {
  flags: VortexFlags;
  onChangeFlag: (key: keyof VortexFlags, value: boolean) => void;
  onResetFlags: () => void;
  engineConfig?: AstravexEngineConfig;
  onUpdateEngineConfig?: (patch: Partial<AstravexEngineConfig>) => void;
  onResetEngineConfig?: () => void;
  hostEngineChoice?: AstravexHostEngineChoice | null;
  onSelectHostEngine?: (choice: AstravexHostEngineChoice, options?: { triggerInstaller?: boolean }) => void;
  hardwareInfo: HardwareDiagnosticInfo | null;
  webCoreTelemetry?: WebCorePerformanceTelemetry | null;
  smartPerformance?: boolean;
  onToggleSmartPerformance?: () => void;
  onTrimMemory?: () => void;
  onOpenSettings: () => void;
  onNavigateHome: () => void;
  onOpenUrl?: (url: string) => void;
  activeUrl?: string;
  installedPluginsCount?: number;
  downloadsCount?: number;
  isDark: boolean;
  language?: AppLanguage;
}

interface FlagMeta {
  key: keyof VortexFlags;
  title: string;
  titleEn: string;
  flagId: string;
  description: string;
  descriptionEn: string;
  tag: string;
  tagEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FLAG_DEFINITIONS: FlagMeta[] = [
  {
    key: 'servoParallelLayout',
    title: 'محرك تحليل وقراءة HTML/CSS المتوازي (WebCore Parser)',
    titleEn: 'Parallel HTML/CSS Code Parser (WebCore)',
    flagId: '#astravex-webcore-parallel-parser',
    description:
      'يحلل شجرة DOM وأكواد HTML/CSS/JS بالتوازي خارج الخيط الرئيسي لتسريع قراءة المواقع وتشغيلها بدون تقطيع.',
    descriptionEn:
      'Parses HTML/CSS/JS and computes layout trees across parallel worker tasks for faster website rendering.',
    tag: 'محرك WebCore',
    tagEn: 'WebCore Engine',
    icon: Zap,
  },
  {
    key: 'gpuTileCompositor',
    title: 'راسم ومُركّب البلاط GPU (WebCore Tile Compositor)',
    titleEn: 'GPU Tile Compositor (WebCore)',
    flagId: '#astravex-webcore-gpu-compositor',
    description:
      'يفصل طبقة التركيب الرسومي عن الخيط الرئيسي لتمرير سلس على يوتيوب والمواقع الثقيلة بدون لاج.',
    descriptionEn:
      'Offloads visual compositing onto GPU tiles for fluid scrolling across YouTube and complex pages.',
    tag: 'محرك WebCore',
    tagEn: 'WebCore Engine',
    icon: Layers,
  },
  {
    key: 'asyncImageDecoder',
    title: 'فك تشفير الصور والشعارات بالتوازي (Async Image & Logo Decoder)',
    titleEn: 'Async Image & Logo Decoder',
    flagId: '#astravex-async-image-decoder',
    description:
      'يفك الصور وأيقونات المواقع خارج الخيط الرئيسي بالتوازي قبل الرسم مع حفظ الصور المفكوكة في الذاكرة.',
    descriptionEn:
      'Decodes site images and favicons off the main thread in parallel before painting and caches decoded bitmaps.',
    tag: 'الصور والشعارات',
    tagEn: 'Images & Logos',
    icon: ImageIcon,
  },
  {
    key: 'memoryDiskCache',
    title: 'ذاكرة تخزين ثنائية الطبقة (RAM + Disk Resource Cache)',
    titleEn: 'Two-Tier Resource Cache (RAM + Disk)',
    flagId: '#astravex-resource-memory-disk-cache',
    description:
      'يحتفظ بنسخ HTML و CSS والخطوط والشعارات في الذاكرة والقرص لتقليل طلبات الشبكة المتكررة.',
    descriptionEn:
      'Keeps HTML, CSS, fonts, and logos cached in RAM and disk to minimize repeated network requests.',
    tag: 'مدير الموارد',
    tagEn: 'Resource Manager',
    icon: HardDrive,
  },
  {
    key: 'processSandbox',
    title: 'عزل النطاقات والصفحات (WebCore Origin Sandbox)',
    titleEn: 'Origin & Frame Isolation Sandbox',
    flagId: '#astravex-webcore-origin-sandbox',
    description:
      'يعزل محتوى الويب غير الموثوق وسياسة Same-Origin لكل موقع ببيئة تنفيذ مستقلة.',
    descriptionEn:
      'Isolates untrusted web origins into separate sandboxed execution contexts.',
    tag: 'الأمان والعزل',
    tagEn: 'Security & Isolation',
    icon: Lock,
  },
  {
    key: 'urlDeepParser',
    title: 'محلّل الروابط وفحص الكود المباشر (URL & Code Inspector)',
    titleEn: 'Live URL & Source Code Inspector',
    flagId: '#astravex-url-code-inspector',
    description:
      'يفك الروابط الوسيطة ويقرأ كود HTML والوسوم والتقنيات المستخدمة في أي موقع مباشرة.',
    descriptionEn:
      'Unwraps redirector URLs and parses live HTML source, AST outline, and detected frontend frameworks.',
    tag: 'فحص URL والكود',
    tagEn: 'URL & Code',
    icon: Globe,
  },
  {
    key: 'liveDownloadPolling',
    title: 'مراقب التنزيلات الحي كل 1000ms (downloads API + TotalBytes Check)',
    titleEn: 'Live Download Monitor 1000ms (downloads API)',
    flagId: '#astravex-downloads-live-1000ms-poll',
    description:
      'يستمع لحالة التنزيلات ويستطلع التقدم أثناء التحميل مع مؤشر مرن عند عدم معرفة الحجم الإجمالي.',
    descriptionEn:
      'Tracks download progress every 1000ms with indeterminate fallback when totalBytes is unknown.',
    tag: 'مدير التنزيلات',
    tagEn: 'Downloads Manager',
    icon: Download,
  },
  {
    key: 'extensionReaderBridge',
    title: 'جسر إدارة الإضافات و WebExtensions',
    titleEn: 'WebExtensions Management Bridge',
    flagId: '#astravex-extension-management-bridge',
    description:
      'يفحص الإضافات المثبتة وصلاحياتها ويربط حزم الإضافات بمتصفح Astravex.',
    descriptionEn:
      'Inspects installed extensions and permissions and bridges WebExtensions with Astravex.',
    tag: 'الإضافات',
    tagEn: 'Extensions',
    icon: Puzzle,
  },
  {
    key: 'webglAcceleration',
    title: 'مسرّع WebGL للرسم على المتصفح',
    titleEn: 'WebGL Browser Paint Accelerator',
    flagId: '#astravex-webgl-accelerator',
    description:
      'يفعّل رسم إطارات المواقع عبر نسيج WebGL GPU لتقليل استهلاك المعالج مع التحول السلس عند غياب WebGL.',
    descriptionEn:
      'Enables WebGL GPU texture compositing to lower CPU usage with automatic fallback.',
    tag: 'رسوميات وأداء',
    tagEn: 'Graphics & Perf',
    icon: Sparkles,
  },
  {
    key: 'cloudWebglFallback',
    title: 'مسرّع 3D التكيفي لأجهزة البيسي الضعيفة',
    titleEn: 'Adaptive 3D Scaler for Low-Spec PCs',
    flagId: '#astravex-adaptive-webgl-fallback',
    description:
      'يضبط دقة WebGL 3D ومؤثرات الرسوميات تلقائياً على عتاد جهازك لتعمل الألعاب والمواقع بسلاسة.',
    descriptionEn:
      'Automatically scales 3D WebGL resolution and shaders to keep pages smooth on your hardware.',
    tag: 'رسوميات 3D',
    tagEn: '3D Graphics',
    icon: Cpu,
  },
  {
    key: 'gameMode',
    title: 'وضع الألعاب المباشر على البيسي (Game Mode)',
    titleEn: 'PC Direct Game Mode',
    flagId: '#astravex-pc-game-mode',
    description:
      'يفعّل تشغيل الألعاب بملء الشاشة على كرت ومعالج جهازك مباشرة مع أقصى سلاسة لاستجابة الإدخال.',
    descriptionEn:
      'Prioritizes fullscreen game rendering directly on your GPU and CPU for low-latency input.',
    tag: 'ألعاب البيسي',
    tagEn: 'PC Gaming',
    icon: Gamepad2,
  },
  {
    key: 'split5050',
    title: 'توزيع الموارد الذكي (المتصفح / PC)',
    titleEn: 'Smart Resource Split (Browser / PC)',
    flagId: '#astravex-resource-split',
    description: 'يوازن عبء الرسم والذاكرة لمنع التهنيج والتعليق المفاجئ.',
    descriptionEn: 'Balances rendering and memory load to prevent sudden freezes and UI stutters.',
    tag: 'استقرار',
    tagEn: 'Stability',
    icon: Layers,
  },
  {
    key: 'bingNewsPass',
    title: 'سماح أخبار Bing ضمن Ad-Shield',
    titleEn: 'Allow Bing News inside Ad-Shield',
    flagId: '#astravex-adshield-bing-news-pass',
    description:
      'يحظر جميع الإعلانات والمتتبعات في الإنترنت باستثناء موجز الأخبار المباشر في الرئيسية.',
    descriptionEn: 'Blocks web ads and trackers while permitting the live news feed on the home screen.',
    tag: 'حماية ذكية',
    tagEn: 'Smart Shield',
    icon: ShieldCheck,
  },
  {
    key: 'hardwareAutoLogin',
    title: 'تسجيل الدخول التلقائي بالهاردوير و IP',
    titleEn: 'Hardware & IP Auto-Login Vault',
    flagId: '#astravex-hardware-ip-vault',
    description:
      'يفحص الهاردوير والشاشة وعنوان IP عند فتح المتصفح لإعادة تسجيل دخولك واسترجاع Autosave تلقائياً.',
    descriptionEn:
      'Verifies hardware fingerprint and IP on startup to restore your session and autosave state.',
    tag: 'أمان وبصمة',
    tagEn: 'Security & Vault',
    icon: KeyRound,
  },
  {
    key: 'downloadThrottle',
    title: 'محدد استهلاك الإنترنت للتحميلات (Speed Limiter)',
    titleEn: 'Download Bandwidth Speed Limiter',
    flagId: '#astravex-download-bandwidth-cap',
    description: 'يمكّنك من التحكم في سرعة التحميل بالكيلوبايت/ثانية.',
    descriptionEn: 'Caps download speed in KB/s so active transfers never saturate your network.',
    tag: 'الشبكة',
    tagEn: 'Network',
    icon: Gauge,
  },
  {
    key: 'lowOverheadUi',
    title: 'تقليل مؤثرات الواجهة الثقيلة (No-Lag UI)',
    titleEn: 'Low-Overhead Compositor (No-Lag UI)',
    flagId: '#astravex-low-overhead-compositor',
    description: 'يعطّل التمويه المفرط لتخفيف الضغط على كرت الشاشة والرام.',
    descriptionEn: 'Minimizes heavy visual filters to reduce load on integrated GPUs and RAM.',
    tag: 'خفة الواجهة',
    tagEn: 'Lightweight UI',
    icon: FlaskConical,
  },
  {
    key: 'desktopH264Turbo',
    title: 'هوية سطح المكتب القياسية + تسريع H.264 للفيديو',
    titleEn: 'Desktop Identity + H.264 Hardware Video Turbo',
    flagId: '#astravex-h264-turbo',
    description: 'يفضّل صيغة H.264 الخفيفة على المعالج لتشغيل يوتيوب والفيديو بسلاسة.',
    descriptionEn: 'Prefers CPU-friendly H.264 playback for smooth YouTube streaming.',
    tag: 'يوتيوب والأداء',
    tagEn: 'YouTube & Perf',
    icon: Cpu,
  },
];

interface ParsedCodePayload {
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
  imagesSample?: Array<{ src: string; alt?: string }>;
  astOutline: Array<{ tag: string; id?: string; className?: string }>;
  codePreview: string;
}

export const FlagsView: React.FC<FlagsViewProps> = ({
  flags,
  onChangeFlag,
  onResetFlags,
  engineConfig,
  onUpdateEngineConfig,
  onResetEngineConfig,
  hostEngineChoice,
  onSelectHostEngine,
  hardwareInfo,
  webCoreTelemetry = null,
  smartPerformance = true,
  onToggleSmartPerformance,
  onTrimMemory,
  onOpenSettings,
  onNavigateHome,
  onOpenUrl,
  activeUrl,
  installedPluginsCount = 0,
  downloadsCount = 0,
  isDark,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const activeEngine = engineConfig || DEFAULT_ASTRAVEX_ENGINE_CONFIG;
  const [search, setSearch] = useState('');
  const [newPrefKey, setNewPrefKey] = useState('');
  const [newPrefVal, setNewPrefVal] = useState('');
  const [inspectUrl, setInspectUrl] = useState(
    activeUrl && /^https?:\/\//i.test(activeUrl) ? activeUrl : 'https://example.com'
  );
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspectMeta, setInspectMeta] = useState<{
    status: number;
    contentType: string;
    elapsedMs: number;
    engineName: string;
  } | null>(null);
  const [parsedCode, setParsedCode] = useState<ParsedCodePayload | null>(null);
  const [codeTab, setCodeTab] = useState<'overview' | 'ast' | 'assets' | 'images' | 'source'>('overview');
  const [quickSwitchUrl, setQuickSwitchUrl] = useState(
    activeUrl && /^https?:\/\//i.test(activeUrl) ? activeUrl : 'https://www.youtube.com'
  );
  const [extList, setExtList] = useState<Array<{ id: string; name: string; version?: string; enabled?: boolean }>>([]);
  const [serverBuildInfo, setServerBuildInfo] = useState<{
    buildHash: string;
    lineCount: number;
    generatedCode: string;
    syncedAt: number;
  } | null>(null);
  const [buildingEngine, setBuildingEngine] = useState(false);
  const [needsRestart, setNeedsRestart] = useState(false);
  const [fxStatus, setFxStatus] = useState<{
    version: string;
    esrVersion?: string;
    betaVersion?: string;
    live: boolean;
    services?: Record<string, { url: string; upstream: string; live: boolean }>;
  } | null>(null);
  const [chromiumInfo, setChromiumInfo] = useState<{
    version: string;
    live: boolean;
    services?: Record<string, { url: string; upstream: string; live: boolean }>;
  } | null>(null);
  const [fxMdnQuery, setFxMdnQuery] = useState('');
  const [fxMdnLoading, setFxMdnLoading] = useState(false);
  const [fxMdnResults, setFxMdnResults] = useState<Array<{ title: string; summary: string; url: string }>>([]);
  const [compiledChromiumFlags, setCompiledChromiumFlags] = useState(() =>
    buildChromiumArgs(flags, activeEngine, { ramGb: hardwareInfo?.memoryGb })
  );
  const didMountFlagsRef = React.useRef(false);

  useEffect(() => {
    let active = true;
    fetch('/api/firefox/status', { signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.ok) {
          setFxStatus({
            version: String(data.version || MOZILLA_GECKO_DEFAULT_VERSION),
            esrVersion: String(data.esrVersion || ''),
            betaVersion: String(data.betaVersion || ''),
            live: Boolean(data.live),
            services: data.services,
          });
        }
      })
      .catch(() => {});
    fetch('/api/chromium/status', { signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.ok) {
          setChromiumInfo({
            version: String(data.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION),
            live: Boolean(data.live),
            services: data.services,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleMdnSearch = async () => {
    const q = fxMdnQuery.trim();
    if (!q) return;
    setFxMdnLoading(true);
    try {
      const resp = await fetch(`/api/firefox/mdn-search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(6500),
      });
      if (resp.ok) {
        const data = await resp.json();
        setFxMdnResults(Array.isArray(data?.results) ? data.results : []);
      }
    } catch {
      setFxMdnResults([]);
    } finally {
      setFxMdnLoading(false);
    }
  };

  useEffect(() => {
    const nextArgs = syncFlagsToNativeEngine(flags, activeEngine, {
      ramGb: hardwareInfo?.memoryGb,
    });
    setCompiledChromiumFlags(nextArgs);
    if (didMountFlagsRef.current) {
      setNeedsRestart(true);
    } else {
      didMountFlagsRef.current = true;
    }
  }, [
    flags.gpuTileCompositor,
    flags.processSandbox,
    flags.webglAcceleration,
    activeEngine.gpuCompositor,
    activeEngine.kineticScroll,
    activeEngine.frameIsolation,
    hardwareInfo?.memoryGb,
  ]);

  const localSelfBuild = useMemo(() => buildWebCoreRuntimeCode(activeEngine), [activeEngine]);

  const triggerEngineBuild = async (overrideCfg?: AstravexEngineConfig) => {
    const cfg = overrideCfg || activeEngine;
    setBuildingEngine(true);
    try {
      const mode =
        cfg.engineFamily === 'chromium'
          ? 'chromium'
          : cfg.engineFamily !== 'webcore' &&
            (cfg.engineFamily === 'gecko' || /Gecko\/\d+|Firefox\/\d+/i.test(cfg.pinnedUserAgent) || !cfg.pinnedUserAgent.trim())
          ? 'gecko'
          : !cfg.pinnedUserAgent.trim()
          ? 'auto_native'
          : /AstravexWebCore/i.test(cfg.pinnedUserAgent)
          ? 'webcore'
          : 'custom';
      const res = await fetch('/api/webcore/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          userAgent: cfg.pinnedUserAgent,
          platform: cfg.platform,
          vendor: cfg.vendor,
          acceptLanguage: cfg.acceptLanguage,
          selfBuild: cfg.selfLinkAutoBuild !== false,
          gpuCompositor: cfg.gpuCompositor,
          kineticScroll: cfg.kineticScroll,
          frameIsolation: cfg.frameIsolation,
          jsSandbox: cfg.jsSandbox,
          htmlCodeParser: cfg.htmlCodeParser,
          trackerShield: cfg.trackerShield,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.buildHash && data?.generatedCode) {
          setServerBuildInfo({
            buildHash: String(data.buildHash),
            lineCount: Number(data.lineCount || 0),
            generatedCode: String(data.generatedCode),
            syncedAt: Date.now(),
          });
        }
      }
    } catch {
    } finally {
      setBuildingEngine(false);
    }
  };

  useEffect(() => {
    if (activeEngine.selfLinkAutoBuild !== false) {
      void triggerEngineBuild(activeEngine);
    }
  }, [
    activeEngine.engineFamily,
    activeEngine.pinnedUserAgent,
    activeEngine.platform,
    activeEngine.vendor,
    activeEngine.acceptLanguage,
    activeEngine.selfLinkAutoBuild,
  ]);

  useEffect(() => {
    const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
    if (extApi?.management?.getAll) {
      extApi.management
        .getAll()
        .then((list: any[]) => {
          if (Array.isArray(list)) {
            setExtList(
              list.slice(0, 8).map((x) => ({
                id: String(x.id),
                name: String(x.name || x.shortName || 'Extension'),
                version: x.version,
                enabled: x.enabled,
              }))
            );
          }
        })
        .catch(() => {});
    }
  }, []);

  const parsedClientUrl = useMemo(() => {
    const raw = inspectUrl.trim();
    if (!raw) return null;
    try {
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const u = new URL(normalized);
      return {
        href: u.href,
        protocol: u.protocol,
        hostname: u.hostname,
        pathname: u.pathname,
        paramsCount: Array.from(u.searchParams.entries()).length,
        hash: u.hash || '—',
      };
    } catch {
      return null;
    }
  }, [inspectUrl]);

  const handleRunCodeInspect = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const target = parsedClientUrl?.href || inspectUrl.trim();
    if (!target) return;
    setInspectLoading(true);
    setInspectError(null);
    try {
      const res = await fetch('/api/webcore/inspect-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target, engine: activeEngine.engineFamily }),
        signal: AbortSignal.timeout(9000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.parsed) {
        throw new Error(data?.error || (isAr ? 'تعذر قراءة كود الموقع عبر WebCore' : 'Failed to parse website code'));
      }
      setParsedCode(data.parsed as ParsedCodePayload);
      setInspectMeta({
        status: Number(data.status || 200),
        contentType: String(data.contentType || 'text/html'),
        elapsedMs: Number(data.elapsedMs || 0),
        engineName: String(data.engine?.name || `Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION}`),
      });
    } catch (err: any) {
      setInspectError(err?.message || (isAr ? 'حدث خطأ أثناء قراءة كود الموقع' : 'Error inspecting website code'));
    } finally {
      setInspectLoading(false);
    }
  };

  const applyEnginePreset = (preset: 'turbo' | 'lite' | 'privacy') => {
    if (!onUpdateEngineConfig) return;
    if (preset === 'turbo') {
      onUpdateEngineConfig({
        gpuCompositor: true,
        kineticScroll: true,
        frameIsolation: true,
        jsSandbox: true,
        htmlCodeParser: true,
        h264HardwareDecode: true,
        directUserNetFirst: true,
        screenProfile: '1080p',
        customPrefs: {
          ...activeEngine.customPrefs,
          'webcore.gpu.tileCompositor': 'true',
          'webcore.scroll.kineticPhysics': 'true',
          'webcore.js.turboRuntime': 'true',
          'webcore.memory.unloadIdleTabs': 'true',
          'webcore.worker.pool': '4',
        },
      });
    } else if (preset === 'lite') {
      onUpdateEngineConfig({
        gpuCompositor: false,
        kineticScroll: true,
        frameIsolation: false,
        jsSandbox: true,
        htmlCodeParser: true,
        h264HardwareDecode: true,
        directUserNetFirst: true,
        screenProfile: 'native',
        customPrefs: {
          ...activeEngine.customPrefs,
          'webcore.gpu.tileCompositor': 'false',
          'webcore.memory.unloadIdleTabs': 'true',
          'webcore.privacy.trackerShield': 'false',
          'webcore.worker.pool': '2',
        },
      });
    } else {
      onUpdateEngineConfig({
        trackerShield: true,
        dnsOverHttps: true,
        webrtcRelayOnly: true,
        frameIsolation: true,
        jsSandbox: true,
        customPrefs: {
          ...activeEngine.customPrefs,
          'webcore.privacy.trackerShield': 'true',
          'webcore.network.dnsOverHttps': 'true',
          'webcore.isolation.strictOrigin': 'true',
        },
      });
    }
  };

  const handleAddCustomPref = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateEngineConfig) return;
    const k = newPrefKey.trim();
    const v = newPrefVal.trim();
    if (!k) return;
    onUpdateEngineConfig({
      customPrefs: {
        ...activeEngine.customPrefs,
        [k]: v || 'true',
      },
    });
    setNewPrefKey('');
    setNewPrefVal('');
  };

  const visibleFlags = FLAG_DEFINITIONS.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      f.titleEn.toLowerCase().includes(q) ||
      f.flagId.toLowerCase().includes(q) ||
      f.description.toLowerCase().includes(q) ||
      f.descriptionEn.toLowerCase().includes(q) ||
      f.tag.toLowerCase().includes(q) ||
      f.tagEn.toLowerCase().includes(q)
    );
  });

  const modifiedCount = (Object.keys(DEFAULT_VORTEX_FLAGS) as Array<keyof VortexFlags>).filter(
    (k) => flags[k] !== DEFAULT_VORTEX_FLAGS[k]
  ).length;

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto w-full space-y-6">
        {/* Header */}
        <div
          className={`flex items-center justify-between flex-wrap gap-3 pb-4 border-b ${
            isDark ? 'border-white/10' : 'border-slate-300/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-400">
              <Cpu className="w-4 h-4" />
              <span dir="ltr">astravex://flags · Astravex WebCore Engine v{ASTRAVEX_WEBCORE_VERSION}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAr ? 'محرك Astravex WebCore (مبني من الصفر)' : 'Astravex WebCore Engine Studio (Built From Scratch)'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isAr
                ? 'محرك كامل للمواقع والروابط: يفتح عناوين URL، يقرأ كود HTML/CSS/JS ويستخرج AST والشعارات، ويحفظ موضع التمرير بسلاسة.'
                : 'Complete custom engine for websites & URLs: parses HTML/CSS/JS, inspects DOM AST, enforces origin isolation, and preserves scroll state.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="astravex-app-card px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {isAr ? 'الإعدادات الكاملة' : 'Full Settings'}
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap cursor-pointer"
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {/* Native Chromium / WebView2 Flag Sync & Restart Banner */}
        <div
          className={`astravex-app-panel p-4 rounded-2xl border flex flex-col gap-3 ${
            needsRestart ? 'border-amber-500/45' : isDark ? 'border-white/10' : 'border-slate-300/70'
          }`}
        >
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-bold flex items-center gap-2">
                <RotateCcw className={`w-3.5 h-3.5 shrink-0 ${needsRestart ? 'text-amber-500' : 'text-emerald-500'}`} />
                <span>
                  {needsRestart
                    ? isAr
                      ? 'تم حفظ أعلام Chromium الجديدة — أعد تشغيل المتصفح لتطبيق التغييرات'
                      : 'New Chromium flags saved — restart browser to apply changes'
                    : isAr
                    ? 'أوامر محرك Chromium / WebView2 النشطة (متزامنة تلقائياً مع engine_flags.txt)'
                    : 'Active Chromium / WebView2 launch flags (auto-synced to engine_flags.txt)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {isAr
                  ? 'يقرأ مضيف C# WebView2 هذه الأعلام عند الإقلاع فقط لضمان استقرار نواة Chromium.'
                  : 'The C# WebView2 host reads these flags on startup to keep Chromium stable.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => restartNativeApp()}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                needsRestart
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-sky-600 hover:bg-sky-500 text-white'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة تشغيل المتصفح لتطبيق التغييرات' : 'Restart Browser to Apply'}</span>
            </button>
          </div>
          <div
            dir="ltr"
            className={`px-3 py-2 rounded-xl font-mono text-[11px] break-all border ${
              isDark
                ? 'bg-slate-950/80 border-white/10 text-emerald-300'
                : 'bg-slate-100 border-slate-300/70 text-slate-800'
            }`}
          >
            {compiledChromiumFlags}
          </div>
          {hardwareInfo?.gpuRenderer &&
            /basic\s*render|swiftshader|llvmpipe|software\s*adapter/i.test(hardwareInfo.gpuRenderer) && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong>
                    {isAr
                      ? 'تم اكتشاف معالج رسوميات وهمي (Software Renderer): '
                      : 'Software GPU Renderer Detected: '}
                  </strong>
                  <span className="font-mono" dir="ltr">{hardwareInfo.gpuRenderer}</span>
                  <span>
                    {isAr
                      ? ' — تم تفعيل وضع حماية المعالج (data-gpu-mode="software") وإيقاف الضبابية والظلال تلقائياً، وإضافة --ignore-gpu-blocklist لمحاولة إجبار كرت الشاشة الحقيقي. إذا بقي الاسم كما هو بعد إعادة التشغيل، حدّث تعريف كرت الشاشة على ويندوز.'
                      : ' — CPU protection mode (data-gpu-mode="software") is active, blur/shadows are disabled, and --ignore-gpu-blocklist is enabled. If this persists after restart, update your Windows GPU drivers.'}
                  </span>
                </div>
              </div>
            )}
        </div>

        {/* Real-time WebCore Engine Performance Dashboard */}
        <WebCorePerformanceWidget
          variant="embedded"
          isOpen={true}
          isDark={isDark}
          language={language}
          activeTabTitle="Astravex WebCore"
          activeTabUrl={activeUrl || 'astravex://flags'}
          isWebTab={Boolean(activeUrl && /^https?:\/\//i.test(activeUrl))}
          telemetry={webCoreTelemetry}
          hardwareInfo={hardwareInfo}
          engineConfig={activeEngine}
          smartPerformance={smartPerformance}
          onToggleSmartPerformance={onToggleSmartPerformance}
          onTrimMemory={onTrimMemory}
        />

        {/* Live Website Code, DOM AST & URL Inspector (Astravex WebCore Parser) */}
        <div className="astravex-app-panel p-5 rounded-2xl space-y-4 border border-sky-500/30">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <h2 className="text-sm font-bold">
                  {isAr ? 'قارئ وفاحص كود المواقع والروابط (WebCore Code Reader)' : 'Website Code & URL Inspector (WebCore Parser)'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isAr
                    ? 'يدخل إلى أي URL ويقرأ كود HTML، شجرة العناصر (AST Outline)، السكربتات، والأنماط والتقنيات المكتشفة'
                    : 'Fetches any URL to parse raw HTML source, DOM AST outline, stylesheets, scripts, and detected stack'}
                </p>
              </div>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-emerald-800 dark:text-emerald-300 font-semibold">
              Extensions: {extList.length || installedPluginsCount} · Downloads: {downloadsCount}
            </div>
          </div>

          <form onSubmit={handleRunCodeInspect} className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              value={inspectUrl}
              onChange={(e) => setInspectUrl(e.target.value)}
              dir="ltr"
              placeholder="https://example.com"
              className="astravex-app-input flex-1 min-w-0 px-3 py-2 rounded-xl text-xs font-mono outline-none"
            />
            <button
              type="submit"
              disabled={inspectLoading || !inspectUrl.trim()}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {inspectLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />}
              <span>{isAr ? 'قراءة كود الموقع وتحليله' : 'Parse Site Code'}</span>
            </button>
            {onOpenUrl && parsedClientUrl && (
              <button
                type="button"
                onClick={() => onOpenUrl(parsedClientUrl.href)}
                className="astravex-app-card px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isAr ? 'فتح في التبويب' : 'Open'}</span>
              </button>
            )}
          </form>

          {parsedClientUrl && (
            <div
              dir="ltr"
              className={`grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t text-[11px] font-mono tabular-nums ${
                isDark ? 'border-white/10 text-slate-300' : 'border-slate-300/60 text-slate-700'
              }`}
            >
              <div>
                <div className="text-[10px] text-slate-500">Protocol</div>
                <div className="font-bold truncate">{parsedClientUrl.protocol}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Hostname</div>
                <div className="font-bold truncate text-sky-700 dark:text-sky-400">{parsedClientUrl.hostname}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Pathname</div>
                <div className="font-bold truncate">{parsedClientUrl.pathname}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Query Params</div>
                <div className="font-bold">{parsedClientUrl.paramsCount}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Parser Mode</div>
                <div className="font-bold truncate">WebCore v{ASTRAVEX_WEBCORE_VERSION}</div>
              </div>
            </div>
          )}

          {inspectError && (
            <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{inspectError}</span>
            </div>
          )}

          {parsedCode && inspectMeta && (
            <div className={`pt-3 border-t space-y-3 ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={parsedCode.faviconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-md object-contain shrink-0"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{parsedCode.title || parsedCode.url}</span>
                    </div>
                    <div className="text-[11px] font-mono truncate text-slate-600 dark:text-slate-400" dir="ltr">
                      HTTP {inspectMeta.status} · {inspectMeta.elapsedMs}ms · {(parsedCode.domBytes / 1024).toFixed(1)} KB · {parsedCode.doctype} · {parsedCode.charset}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                  {(
                    [
                      ['overview', isAr ? 'الملخص والتقنيات' : 'Summary'],
                      ['images', isAr ? `الصور (${parsedCode.imagesSample?.length || 0})` : `Images (${parsedCode.imagesSample?.length || 0})`],
                      ['ast', isAr ? 'شجرة DOM' : 'DOM AST'],
                      ['assets', isAr ? 'السكربتات والأنماط' : 'CSS & JS'],
                      ['source', isAr ? 'كود HTML' : 'HTML Source'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCodeTab(id)}
                      className={`px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                        codeTab === id
                          ? 'bg-sky-600 border-sky-500 text-white'
                          : 'astravex-app-card text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {codeTab === 'overview' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-600 dark:text-slate-400">
                      {isAr ? 'التقنيات المكتشفة:' : 'Detected Stack:'}
                    </span>
                    {parsedCode.detectedStack.map((st) => (
                      <span
                        key={st}
                        className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-sky-500/15 text-sky-800 dark:text-sky-300"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums" dir="ltr">
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Tags</div>
                      <div className="font-bold">{parsedCode.metrics.totalTags}</div>
                    </div>
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Stylesheets</div>
                      <div className="font-bold">{parsedCode.metrics.stylesheets}</div>
                    </div>
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Scripts</div>
                      <div className="font-bold">{parsedCode.metrics.scripts}</div>
                    </div>
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Links</div>
                      <div className="font-bold">{parsedCode.metrics.links}</div>
                    </div>
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Images</div>
                      <div className="font-bold">{parsedCode.metrics.images}</div>
                    </div>
                    <div className="astravex-app-card p-2 rounded-lg">
                      <div className="text-[10px] opacity-70">Media/Forms</div>
                      <div className="font-bold">{parsedCode.metrics.media + parsedCode.metrics.forms}</div>
                    </div>
                  </div>
                  {parsedCode.headings.length > 0 && (
                    <div className="astravex-app-card p-3 rounded-xl space-y-1">
                      <div className="font-bold text-[11px] text-slate-600 dark:text-slate-400">
                        {isAr ? 'العناوين المستخرجة من الكود:' : 'Extracted Headings:'}
                      </div>
                      {parsedCode.headings.slice(0, 6).map((h, i) => (
                        <div key={i} className="text-[11px] truncate">
                          <span className="font-mono text-sky-700 dark:text-sky-400 uppercase me-2">{h.tag}</span>
                          <span>{h.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {codeTab === 'ast' && (
                <div className="astravex-app-card p-3 rounded-xl max-h-56 overflow-y-auto space-y-1 text-[11px] font-mono" dir="ltr">
                  {parsedCode.astOutline.map((n, idx) => (
                    <div key={idx} className="truncate">
                      <span className="text-sky-600 dark:text-sky-400 font-bold">&lt;{n.tag}</span>
                      {n.id ? <span className="text-emerald-600 dark:text-emerald-400"> #{n.id}</span> : null}
                      {n.className ? <span className="text-slate-500"> .{n.className.split(' ').join('.')}</span> : null}
                      <span className="text-sky-600 dark:text-sky-400 font-bold">&gt;</span>
                    </div>
                  ))}
                </div>
              )}

              {codeTab === 'images' && (
                <div className="astravex-app-card p-3 rounded-xl max-h-64 overflow-y-auto">
                  {parsedCode.imagesSample && parsedCode.imagesSample.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {parsedCode.imagesSample.map((imgItem, idx) => (
                        <button
                          key={`${imgItem.src}-${idx}`}
                          type="button"
                          onClick={() => onOpenUrl?.(imgItem.src)}
                          title={imgItem.alt || imgItem.src}
                          className="group rounded-lg overflow-hidden border border-white/10 bg-black/25 flex flex-col cursor-pointer hover:border-sky-400/60 transition-colors text-start"
                        >
                          <div className="h-20 w-full bg-black/40 flex items-center justify-center overflow-hidden">
                            <img
                              src={
                                imgItem.src.startsWith('data:')
                                  ? imgItem.src
                                  : `/api/web-proxy?url=${encodeURIComponent(imgItem.src)}`
                              }
                              alt={imgItem.alt || ''}
                              loading="lazy"
                              className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                              onError={(e) => {
                                const el = e.currentTarget;
                                if (!el.dataset.retriedOrig && !imgItem.src.startsWith('data:')) {
                                  el.dataset.retriedOrig = '1';
                                  el.referrerPolicy = 'no-referrer';
                                  el.src = imgItem.src;
                                }
                              }}
                            />
                          </div>
                          <div className="px-1.5 py-1 text-[10px] font-mono truncate opacity-80" dir="ltr">
                            {imgItem.alt || imgItem.src.split('/').pop() || 'image'}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 py-4 text-center">
                      {isAr ? 'لم يتم العثور على صور في الكود الأولي لهذه الصفحة' : 'No images found in initial HTML'}
                    </div>
                  )}
                </div>
              )}

              {codeTab === 'assets' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] font-mono" dir="ltr">
                  <div className="astravex-app-card p-3 rounded-xl max-h-52 overflow-y-auto space-y-1">
                    <div className="font-bold text-indigo-600 dark:text-indigo-400 mb-1">
                      External Stylesheets ({parsedCode.externalStylesheets.length})
                    </div>
                    {parsedCode.externalStylesheets.map((s, idx) => (
                      <div key={idx} className="truncate opacity-85">{s}</div>
                    ))}
                  </div>
                  <div className="astravex-app-card p-3 rounded-xl max-h-52 overflow-y-auto space-y-1">
                    <div className="font-bold text-amber-600 dark:text-amber-400 mb-1">
                      External Scripts ({parsedCode.externalScripts.length})
                    </div>
                    {parsedCode.externalScripts.map((s, idx) => (
                      <div key={idx} className="truncate opacity-85">{s}</div>
                    ))}
                  </div>
                </div>
              )}

              {codeTab === 'source' && (
                <pre
                  dir="ltr"
                  className={`max-h-64 overflow-auto p-3 rounded-xl border text-[11px] font-mono leading-5 ${
                    isDark ? 'bg-black/70 border-white/10 text-emerald-300' : 'bg-slate-900 border-slate-300 text-emerald-300'
                  }`}
                >
                  {parsedCode.codePreview || '<!-- Empty HTML -->'}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Astravex WebCore Engine Architecture & Identity Controls */}
        <div className="astravex-app-panel p-5 rounded-2xl space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2 flex-wrap">
                  <span>
                    {activeEngine.engineFamily === 'chromium'
                      ? isAr
                        ? `محرك المواقع النشط: Chromium Blink/V8 · ${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION}`
                        : `Active Website Engine: Chromium Blink/V8 · ${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION}`
                      : activeEngine.engineFamily !== 'webcore'
                      ? isAr
                        ? `محرك المواقع النشط: Mozilla Gecko · Firefox ${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION}`
                        : `Active Website Engine: Mozilla Gecko · Firefox ${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION}`
                      : activeEngine.pinnedUserAgent === ASTRAVEX_WEBCORE_UA
                      ? isAr
                        ? `هوية Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION} الأصلية`
                        : `Native Astravex WebCore v${ASTRAVEX_WEBCORE_VERSION}`
                      : isAr
                      ? 'وضع المحرك: Astravex WebCore / مخصص'
                      : 'Engine Mode: Astravex WebCore / Custom'}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {activeEngine.engineFamily === 'chromium'
                    ? isAr
                      ? `محرك Chromium متصل بـ Chrome Web Store وخدمات البث وWebGL2/WebGPU (${hostEngineChoice === 'webview2' ? 'وضع WebView2' : 'وضع Chromium المستقل'}).`
                      : `Chromium engine is active and wired to Chrome Web Store, hardware video decode, WebGL2/WebGPU, and services.`
                    : isAr
                    ? 'يمكنك التبديل بحرية بين محرك Chromium (Blink/V8) أو Mozilla Gecko (Firefox) أو Astravex WebCore مع ربط مباشر بالخدمات.'
                    : 'Switch freely between Chromium (Blink/V8), Mozilla Gecko (Firefox), and Astravex WebCore with live service bindings.'}
                </p>
              </div>
            </div>
            {onResetEngineConfig && (
              <button
                type="button"
                onClick={onResetEngineConfig}
                className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer bg-orange-500/15 hover:bg-orange-500/25 border-orange-500/35 text-orange-800 dark:text-orange-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'استعادة الافتراضي' : 'Reset Default'}</span>
              </button>
            )}
          </div>

          {/* User-Agent Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold">
                {isAr ? 'هوية المحرك / User-Agent (اتركها فارغة للمزامنة التلقائية مع أحدث Firefox)' : 'Engine Identity / User-Agent (Blank = Auto-Synced Latest Firefox)'}
              </label>
              <button
                type="button"
                onClick={() => onUpdateEngineConfig?.({ lockUserAgent: !activeEngine.lockUserAgent })}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer border ${
                  activeEngine.lockUserAgent
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300'
                    : 'astravex-app-card'
                }`}
              >
                {activeEngine.lockUserAgent ? <LockIcon className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>
                  {activeEngine.lockUserAgent
                    ? isAr
                      ? 'مقفول على الهوية المحددة'
                      : 'Locked'
                    : isAr
                    ? 'قابل للتعديل الحر'
                    : 'Unlocked'}
                </span>
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                dir="ltr"
                readOnly={activeEngine.lockUserAgent}
                value={activeEngine.pinnedUserAgent}
                placeholder={MOZILLA_GECKO_DESKTOP_UA}
                onChange={(e) => onUpdateEngineConfig?.({ pinnedUserAgent: e.target.value })}
                className={`astravex-app-input flex-1 min-w-0 sm:min-w-[220px] px-3 py-2 rounded-xl text-xs font-mono outline-none ${
                  isDark ? 'text-emerald-300' : 'text-emerald-800'
                } ${activeEngine.lockUserAgent ? 'opacity-85 cursor-not-allowed' : ''}`}
              />
              <button
                type="button"
                onClick={() => {
                  if (onSelectHostEngine) {
                    onSelectHostEngine('chromium');
                  } else {
                    onUpdateEngineConfig?.(ASTRAVEX_CHROMIUM_PRESET);
                  }
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  activeEngine.engineFamily === 'chromium'
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : 'bg-sky-500/15 border-sky-500/35 text-sky-800 dark:text-sky-300 hover:bg-sky-500/25'
                }`}
              >
                {isAr
                  ? `Chromium (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION})`
                  : `Chromium (${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION})`}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateEngineConfig?.({
                    ...MOZILLA_GECKO_PRESET,
                    pinnedUserAgent: '',
                    vendor: '',
                    platform: 'Win32',
                    engineFamily: 'gecko',
                    lockUserAgent: false,
                    selfLinkAutoBuild: true,
                  })
                }
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  activeEngine.engineFamily === 'gecko'
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-orange-500/15 border-orange-500/35 text-orange-800 dark:text-orange-300 hover:bg-orange-500/25'
                }`}
              >
                {isAr ? `Mozilla Gecko (Firefox ${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION})` : `Mozilla Gecko (${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION})`}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateEngineConfig?.({
                    engineFamily: 'webcore',
                    pinnedUserAgent: '',
                    platform: '',
                    vendor: '',
                    lockUserAgent: false,
                    selfLinkAutoBuild: true,
                  })
                }
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  activeEngine.engineFamily === 'webcore' && !activeEngine.pinnedUserAgent.trim()
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25'
                }`}
              >
                {isAr ? 'WebCore (Auto)' : 'WebCore (Auto)'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateEngineConfig?.({
                    ...ASTRAVEX_WEBCORE_PRESET,
                    engineFamily: 'webcore',
                    pinnedUserAgent: ASTRAVEX_WEBCORE_UA,
                    selfLinkAutoBuild: true,
                  })
                }
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  activeEngine.pinnedUserAgent === ASTRAVEX_WEBCORE_UA
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-indigo-500/15 border-indigo-500/35 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-500/25'
                }`}
              >
                AstravexWebCore/{ASTRAVEX_WEBCORE_VERSION}
              </button>
            </div>
          </div>

          {/* Connected Chromium Engine & Services Hub */}
          <div className="astravex-app-card p-4 rounded-xl space-y-3 border border-sky-500/30">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="space-y-0.5">
                <div className="text-xs font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>{isAr ? 'خدمات ومحرك Chromium Blink/V8 المتصل' : 'Connected Chromium Blink/V8 Engine & Services'}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isAr
                    ? `الإصدار المتزامن: Chromium ${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION} · ${chromiumInfo?.live ? 'متصل مباشر' : 'جاهز'} · الوضع: ${hostEngineChoice === 'webview2' ? 'WebView2 الموصى به' : 'Chromium المستقل'}`
                    : `Synced Release: Chromium ${chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION} · ${chromiumInfo?.live ? 'Live' : 'Ready'} · Mode: ${hostEngineChoice === 'webview2' ? 'WebView2' : 'Standalone Chromium'}`}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href="/api/windows-ready-package"
                  download="Astravex-Windows-WebView2-Ready.zip"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'نسخة Windows جاهزة (بدون أدوات)' : 'Ready Windows Pack (.zip)'}</span>
                </a>
                <a
                  href="https://go.microsoft.com/fwlink/p/?LinkId=2124703"
                  download="AstravexWebCoreSetup.exe"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-sky-600 hover:bg-sky-500 text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مثبت WebView2 (سريع 2MB)' : 'WebView2 Setup (2MB)'}</span>
                </a>
                <a
                  href="https://go.microsoft.com/fwlink/p/?LinkId=2124701"
                  download="AstravexWebCoreRuntimeX64.exe"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مثبت WebView2 x64 (كامل)' : 'WebView2 x64 Offline'}</span>
                </a>
                <a
                  href="/api/windows-setup-bat"
                  download="Astravex-Setup.bat"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مثبت Astravex المستقل (.bat)' : 'Astravex Setup (.bat)'}</span>
                </a>
                <a
                  href="/api/electron-desktop-package"
                  download="Astravex-Chromium-Electron-Desktop.zip"
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-teal-600 hover:bg-teal-500 text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حزمة Chromium Desktop' : 'Chromium Desktop Pack'}</span>
                </a>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {[
                { label: isAr ? 'إصدار Chromium' : 'Chromium API', val: chromiumInfo?.version || ASTRAVEX_CHROMIUM_DEFAULT_VERSION },
                { label: isAr ? 'متجر Chrome' : 'Chrome Store', val: '/api/extensions/store' },
                { label: isAr ? 'بناء WebCore' : 'Engine Build', val: '/api/webcore/build' },
                { label: isAr ? 'مشغّل Chromium' : 'Electron Host', val: '/api/electron-desktop-package' },
              ].map((svc) => (
                <div key={svc.label} className="astravex-app-input px-2.5 py-2 rounded-lg">
                  <div className="font-bold text-sky-700 dark:text-sky-300">{svc.label}</div>
                  <div className="font-mono text-[10px] opacity-80 truncate" dir="ltr">{svc.val}</div>
                </div>
              ))}
            </div>

            {onOpenUrl && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                    {isAr ? 'تبديل الموقع والرابط (URL) بضغطة زر عبر Chromium:' : 'One-Click Chromium Site & URL Switcher:'}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { label: 'YouTube', url: 'https://www.youtube.com' },
                      { label: 'Google', url: 'https://www.google.com' },
                      { label: 'GitHub', url: 'https://github.com' },
                      { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
                      { label: 'Roblox', url: 'https://www.roblox.com' },
                    ].map((presetSite) => (
                      <button
                        key={presetSite.url}
                        type="button"
                        onClick={() => {
                          setQuickSwitchUrl(presetSite.url);
                          if (activeEngine.engineFamily !== 'chromium') {
                            onSelectHostEngine?.('chromium');
                          }
                          onOpenUrl(presetSite.url);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/30 text-sky-700 dark:text-sky-200 cursor-pointer transition-colors"
                      >
                        {presetSite.label}
                      </button>
                    ))}
                  </div>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const raw = quickSwitchUrl.trim();
                    if (!raw) return;
                    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                    if (activeEngine.engineFamily !== 'chromium') {
                      onSelectHostEngine?.('chromium');
                    }
                    onOpenUrl(normalized);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={quickSwitchUrl}
                    onChange={(e) => setQuickSwitchUrl(e.target.value)}
                    dir="ltr"
                    placeholder="https://example.com"
                    className="astravex-app-input flex-1 min-w-0 px-3 py-1.5 rounded-lg text-xs font-mono outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {isAr ? 'تبديل وفتح' : 'Switch & Open'}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Connected Mozilla Firefox Services & APIs Hub */}
          <div className="astravex-app-card p-4 rounded-xl space-y-3 border border-orange-500/30">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="space-y-0.5">
                <div className="text-xs font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-orange-500 shrink-0" />
                  <span>{isAr ? 'خدمات وواجهات Mozilla Firefox API المتصلة' : 'Connected Mozilla Firefox APIs'}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isAr
                    ? `الإصدار الرسمي المتزامن: Firefox ${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION}${fxStatus?.esrVersion ? ` · ESR ${fxStatus.esrVersion}` : ''} · ${fxStatus?.live ? 'متصل مباشر' : 'وضع احتياطي'}`
                    : `Synced Release: Firefox ${fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION}${fxStatus?.esrVersion ? ` · ESR ${fxStatus.esrVersion}` : ''} · ${fxStatus?.live ? 'Live' : 'Cached fallback'}`}
                </div>
              </div>
              <a
                href="/api/firefox/desktop-package"
                download="Astravex-Firefox-Gecko-Desktop.zip"
                className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap bg-orange-600 hover:bg-orange-500 text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحميل مشغّل Firefox Gecko (Windows)' : 'Download Firefox Gecko Launcher'}</span>
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              {[
                { label: isAr ? 'إصدارات Firefox' : 'Versions API', val: fxStatus?.version || MOZILLA_GECKO_DEFAULT_VERSION },
                { label: isAr ? 'إضافات AMO' : 'AMO Add-ons', val: '/api/extensions/mozilla' },
                { label: isAr ? 'ثيمات Firefox' : 'AMO Themes', val: '/api/themes/mozilla' },
                { label: 'MDN Docs API', val: '/api/firefox/mdn-search' },
              ].map((svc) => (
                <div key={svc.label} className="astravex-app-input px-2.5 py-2 rounded-lg">
                  <div className="font-bold text-orange-700 dark:text-orange-300">{svc.label}</div>
                  <div className="font-mono text-[10px] opacity-80 truncate" dir="ltr">{svc.val}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={fxMdnQuery}
                onChange={(e) => setFxMdnQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleMdnSearch();
                }}
                placeholder={isAr ? 'ابحث مباشرة في توثيق MDN من Mozilla (مثال: fetch, WebGPU, CSS Grid)...' : 'Search live Mozilla MDN Web Docs (e.g. fetch, WebGPU, CSS Grid)...'}
                className="astravex-app-input flex-1 min-w-0 px-3 py-2 rounded-xl text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => void handleMdnSearch()}
                disabled={fxMdnLoading}
                className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-60"
              >
                {fxMdnLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>{isAr ? 'بحث MDN' : 'Search MDN'}</span>
              </button>
            </div>

            {fxMdnResults.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                {fxMdnResults.map((doc) => (
                  <button
                    key={doc.url}
                    type="button"
                    onClick={() => onOpenUrl?.(doc.url)}
                    className="w-full text-start astravex-app-input px-3 py-2 rounded-lg hover:border-orange-400/50 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold flex items-center justify-between gap-2">
                      <span className="truncate">{doc.title}</span>
                      <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                    </div>
                    <div className="text-[11px] opacity-75 line-clamp-1 mt-0.5">{doc.summary}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Runtime Self-Compiler & Builder */}
          <div className="astravex-app-card p-4 rounded-xl space-y-3 border border-emerald-500/30">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-bold">
                    {isAr
                      ? 'بناء وتوليد بيئة تشغيل Astravex WebCore تلقائياً'
                      : 'Astravex WebCore Runtime Auto-Compiler'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {isAr
                      ? 'يبني نواة المحرك وطبقة فحص DOM وعزل المواقع تلقائياً على الخادم والمتصفح'
                      : 'Compiles the WebCore runtime, DOM inspection hooks, and origin sandbox across client and server'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEngineConfig?.({ selfLinkAutoBuild: activeEngine.selfLinkAutoBuild === false })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                    activeEngine.selfLinkAutoBuild !== false
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                      : 'astravex-app-card text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {activeEngine.selfLinkAutoBuild !== false
                    ? isAr
                      ? 'بناء تلقائي: نشط ✓'
                      : 'Auto-Compile: ON ✓'
                    : isAr
                    ? 'البناء التلقائي متوقف'
                    : 'Auto-Compile: OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => void triggerEngineBuild()}
                  disabled={buildingEngine}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {buildingEngine ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                  <span>{isAr ? 'إعادة بناء WebCore الآن' : 'Compile WebCore Now'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" dir="ltr">
              <div>
                <label className="block text-[10px] font-mono text-slate-600 dark:text-slate-400 mb-1">platform</label>
                <input
                  type="text"
                  value={activeEngine.platform ?? ''}
                  placeholder="Auto (Native)"
                  onChange={(e) => onUpdateEngineConfig?.({ platform: e.target.value })}
                  className="astravex-app-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono outline-none text-sky-800 dark:text-sky-300"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-slate-600 dark:text-slate-400 mb-1">vendor</label>
                <input
                  type="text"
                  value={activeEngine.vendor ?? ''}
                  onChange={(e) => onUpdateEngineConfig?.({ vendor: e.target.value })}
                  placeholder="Astravex WebCore"
                  className="astravex-app-input w-full px-2.5 py-1.5 rounded-lg text-xs font-mono outline-none text-sky-800 dark:text-sky-300"
                />
              </div>
            </div>

            <div className="space-y-1.5" dir="ltr">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 dark:text-slate-400">
                <span>
                  WebCore Build ({serverBuildInfo?.buildHash || localSelfBuild.buildHash}) ·{' '}
                  {serverBuildInfo?.lineCount || localSelfBuild.lineCount} lines
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  {serverBuildInfo ? 'Synced Server + Browser WebCore ✓' : 'Local WebCore Ready ✓'}
                </span>
              </div>
              <pre
                className={`max-h-36 overflow-auto p-2.5 rounded-lg border text-[10px] font-mono leading-4 ${
                  isDark ? 'bg-black/60 border-white/10 text-emerald-300' : 'bg-slate-900/90 border-slate-300 text-emerald-300'
                }`}
              >
                {serverBuildInfo?.generatedCode || localSelfBuild.generatedCode}
              </pre>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{isAr ? 'أوضاع تخصيص سريعة:' : 'Quick Presets:'}</span>
            <button
              type="button"
              onClick={() => applyEnginePreset('turbo')}
              className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-800 dark:text-sky-300 text-xs font-bold cursor-pointer"
            >
              {isAr ? 'تيربو WebCore GPU (144fps)' : 'Turbo WebCore GPU (144fps)'}
            </button>
            <button
              type="button"
              onClick={() => applyEnginePreset('lite')}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-bold cursor-pointer"
            >
              {isAr ? 'وضع خفيف للرام الضعيف' : 'Low-RAM Lite Mode'}
            </button>
            <button
              type="button"
              onClick={() => applyEnginePreset('privacy')}
              className="px-3 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-800 dark:text-violet-300 text-xs font-bold cursor-pointer"
            >
              {isAr ? 'حماية وعزل WebCore المشدد' : 'Strict WebCore Isolation'}
            </button>
          </div>

          {/* WebCore Subsystem Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(
              [
                ['htmlCodeParser', 'محلل HTML/DOM (للتحليل فقط)', 'HTML & DOM Parser (Analysis Only)', 'webcore.parser.ast'],
                ['gpuCompositor', 'مُركّب البلاط الرسومي GPU', 'WebCore GPU Compositor', 'webcore.gpu.compositor'],
                ['kineticScroll', 'تمرير فائق السلاسة وحفظ الموضع', 'Kinetic Scroll & State', 'webcore.scroll.kinetic'],
                ['frameIsolation', 'عزل المواقع والصفحات', 'Origin Frame Isolation', 'webcore.isolation.origin'],
                ['jsSandbox', 'بيئة تشغيل JS المحمية', 'Sandboxed JS Runtime', 'webcore.js.sandbox'],
                ['trackerShield', 'درع حظر التتبع + GPC', 'Tracker Shield + GPC', 'webcore.privacy.shield'],
                ['dnsOverHttps', 'تشفير DNS-over-HTTPS', 'DNS-over-HTTPS Encryption', 'webcore.network.doh'],
                ['webrtcRelayOnly', 'منع تسرب WebRTC IP', 'Prevent WebRTC IP Leak', 'webcore.rtc.relay'],
                ['h264HardwareDecode', 'فك فيديو H.264 بعتاد الجهاز', 'H.264 Hardware Decode', 'webcore.media.h264'],
                ['directUserNetFirst', 'التحميل عبر نت وجهازك أولاً', 'Direct User Network First', 'webcore.net.direct'],
              ] as Array<[keyof AstravexEngineConfig, string, string, string]>
            ).map(([key, labelAr, labelEn, prefKey]) => {
              const active = Boolean(activeEngine[key]);
              return (
                <button
                  key={String(key)}
                  type="button"
                  onClick={() => onUpdateEngineConfig?.({ [key]: !active } as Partial<AstravexEngineConfig>)}
                  className={`p-3 rounded-xl border text-start flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-slate-100'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-slate-900'
                      : 'astravex-app-card text-slate-700 dark:text-slate-400'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{isAr ? labelAr : labelEn}</div>
                    <div className="text-[10px] font-mono opacity-75 truncate" dir="ltr">
                      {prefKey}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      active ? 'bg-emerald-600 text-white' : 'bg-slate-600/80 dark:bg-slate-700 text-white dark:text-slate-300'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Screen Resolution & Accept-Language Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold mb-1">
                {isAr ? 'دقة شاشة المحرك (WebCore Screen Profile)' : 'WebCore Screen Profile'}
              </label>
              <select
                value={activeEngine.screenProfile}
                onChange={(e) =>
                  onUpdateEngineConfig?.({ screenProfile: e.target.value as WebCoreScreenProfile })
                }
                className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs outline-none"
              >
                <option value="720p">{isAr ? 'HD 1280x720 (أعلى FPS للألعاب)' : 'HD 1280x720 (High FPS Gaming)'}</option>
                <option value="900p">{isAr ? 'HD+ 1600x900 (متوازن للألعاب)' : 'HD+ 1600x900 (Balanced Gaming)'}</option>
                <option value="1080p">{isAr ? 'Full HD 1920x1080 (افتراضي Windows PC)' : 'Full HD 1920x1080 (Default Windows PC)'}</option>
                <option value="1440p">{isAr ? 'QHD 2560x1440 (شاشات عريضة)' : 'QHD 2560x1440 (Ultrawide)'}</option>
                <option value="4k">{isAr ? 'Ultra HD 4K 3840x2160 (شاشة عملاقة)' : 'Ultra HD 4K 3840x2160 (4K Display)'}</option>
                <option value="native">{isAr ? 'دقة جهازك الفعلية (Native Hardware)' : 'Native Hardware Resolution'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {isAr ? 'ترويسة اللغات المرسلة (Accept-Language)' : 'Accept-Language Header'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={activeEngine.acceptLanguage}
                onChange={(e) => onUpdateEngineConfig?.({ acceptLanguage: e.target.value })}
                placeholder="ar,en-US;q=0.9,en;q=0.8"
                className="astravex-app-input w-full px-3 py-2 rounded-xl text-xs font-mono outline-none"
              />
            </div>
          </div>

          {/* Custom WebCore Runtime Prefs Editor */}
          <div className="astravex-app-card p-3.5 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold">
                {isAr ? 'محرر متغيرات محرك WebCore المخصصة' : 'Custom WebCore Engine Config Editor'}
              </span>
              <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {Object.keys(activeEngine.customPrefs || {}).length} {isAr ? 'مفاتيح نشطة' : 'active keys'}
              </span>
            </div>
            <form onSubmit={handleAddCustomPref} className="flex items-center gap-2 flex-wrap sm:flex-nowrap" dir="ltr">
              <input
                type="text"
                value={newPrefKey}
                onChange={(e) => setNewPrefKey(e.target.value)}
                placeholder="webcore.setting.key"
                className="astravex-app-input flex-1 min-w-[180px] px-3 py-1.5 rounded-lg text-xs font-mono outline-none"
              />
              <input
                type="text"
                value={newPrefVal}
                onChange={(e) => setNewPrefVal(e.target.value)}
                placeholder="value (e.g. true)"
                className="astravex-app-input w-36 px-3 py-1.5 rounded-lg text-xs font-mono outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة' : 'Add'}</span>
              </button>
            </form>
            <div className="max-h-40 overflow-y-auto space-y-1.5" dir="ltr">
              {Object.entries(activeEngine.customPrefs || {}).map(([k, v]) => (
                <div
                  key={k}
                  className="astravex-app-card flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-mono"
                >
                  <span className="truncate font-semibold text-sky-700 dark:text-sky-400">{k}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={v}
                      onChange={(e) =>
                        onUpdateEngineConfig?.({
                          customPrefs: {
                            ...activeEngine.customPrefs,
                            [k]: e.target.value,
                          },
                        })
                      }
                      className="astravex-app-input w-24 px-2 py-0.5 rounded text-[11px] font-mono outline-none text-emerald-700 dark:text-emerald-300"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...activeEngine.customPrefs };
                        delete next[k];
                        onUpdateEngineConfig?.({ customPrefs: next });
                      }}
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer"
                      title="Delete key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hardware & WebGL Quick Status */}
        <div className="astravex-app-panel p-4 rounded-2xl flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 text-xs">
            <Cpu className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div>
              <div className="font-bold">
                {isAr ? 'حالة WebGL على جهازك:' : 'WebGL Status on Your Device:'}{' '}
                <span className={hardwareInfo?.hasWebGL ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                  {hardwareInfo?.hasWebGL
                    ? hardwareInfo.hasWebGL2
                      ? isAr
                        ? 'WebGL 2.0 مدعوم'
                        : 'WebGL 2.0 Supported'
                      : isAr
                      ? 'WebGL 1.0 مدعوم'
                      : 'WebGL 1.0 Supported'
                    : isAr
                    ? 'يعمل بوضع التوافق التلقائي للبيسي'
                    : 'Running in PC Compatibility Fallback'}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400" dir="ltr">
                {hardwareInfo
                  ? `${hardwareInfo.gpuRenderer} · ${hardwareInfo.screenResolution} · ${hardwareInfo.cpuCores} Cores`
                  : 'Probing hardware...'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetFlags}
            disabled={modifiedCount === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap disabled:opacity-40 cursor-pointer bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {isAr ? `استعادة الافتراضي (${modifiedCount})` : `Reset Defaults (${modifiedCount})`}
            </span>
          </button>
        </div>

        {/* Search Flags */}
        <div className="astravex-app-input flex items-center gap-2 px-4 py-2.5 rounded-2xl">
          <Search className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث داخل Flags (مثل webcore أو compositor أو parser أو url أو webgl)...'
                : 'Search flags (e.g. webcore, compositor, parser, url, webgl)...'
            }
            className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
          />
        </div>

        {/* Flags List */}
        <div className="space-y-3 pb-8">
          {visibleFlags.map((flag) => {
            const Icon = flag.icon;
            const enabled = flags[flag.key];
            return (
              <div
                key={flag.key}
                className="astravex-app-card p-5 rounded-2xl flex items-start justify-between gap-4 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-indigo-500/15 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold">{isAr ? flag.title : flag.titleEn}</h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-semibold whitespace-nowrap bg-sky-500/15 text-sky-800 dark:text-sky-300">
                        {isAr ? flag.tag : flag.tagEn}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400" dir="ltr">
                      {flag.flagId}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-400">
                      {isAr ? flag.description : flag.descriptionEn}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onChangeFlag(flag.key, !enabled)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                    enabled
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'astravex-app-card text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {enabled
                    ? isAr
                      ? 'مفعّل (Enabled)'
                      : 'Enabled'
                    : isAr
                    ? 'معطّل (Disabled)'
                    : 'Disabled'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
