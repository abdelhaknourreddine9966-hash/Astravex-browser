import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  Layers,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  Sliders,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  AstravexEngineConfig,
  HardwareDiagnosticInfo,
  WebCorePerformanceTelemetry,
} from '../types';
import { getLanguageDir } from '../lib/i18n';

interface WebCorePerformanceWidgetProps {
  variant?: 'floating' | 'embedded';
  isOpen?: boolean;
  onClose?: () => void;
  isDark: boolean;
  language?: AppLanguage;
  activeTabTitle?: string;
  activeTabUrl?: string;
  isWebTab?: boolean;
  telemetry: WebCorePerformanceTelemetry | null;
  hardwareInfo: HardwareDiagnosticInfo | null;
  engineConfig: AstravexEngineConfig;
  smartPerformance: boolean;
  onToggleSmartPerformance?: () => void;
  onTrimMemory?: () => void;
  onOpenFlags?: () => void;
}

interface HostSamplerState {
  fps: number;
  frameMs: number;
  jankFrames: number;
  totalFrames: number;
  frameHistory: number[];
  hostHeapUsedMb: number;
  hostHeapTotalMb: number;
  hostHeapLimitMb: number;
  hostDomNodes: number;
  hostScripts: number;
  hostStylesheets: number;
  hostResources: number;
  hostDomParseMs: number;
  hostDclMs: number;
  gpuLayersEstimate: number;
}

const MAX_HISTORY_BARS = 20;

export const WebCorePerformanceWidget: React.FC<WebCorePerformanceWidgetProps> = ({
  variant = 'floating',
  isOpen = true,
  onClose,
  isDark,
  language = 'ar',
  activeTabTitle = 'Astravex',
  activeTabUrl = 'astravex://home',
  isWebTab = false,
  telemetry,
  hardwareInfo,
  engineConfig,
  smartPerformance,
  onToggleSmartPerformance,
  onTrimMemory,
  onOpenFlags,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [minimized, setMinimized] = useState(false);
  const [paused, setPaused] = useState(false);
  const [trimming, setTrimming] = useState(false);

  const [sampler, setSampler] = useState<HostSamplerState>({
    fps: 60,
    frameMs: 16.6,
    jankFrames: 0,
    totalFrames: 0,
    frameHistory: Array.from({ length: MAX_HISTORY_BARS }, () => 8),
    hostHeapUsedMb: 0,
    hostHeapTotalMb: 0,
    hostHeapLimitMb: 0,
    hostDomNodes: 0,
    hostScripts: 0,
    hostStylesheets: 0,
    hostResources: 0,
    hostDomParseMs: 0,
    hostDclMs: 0,
    gpuLayersEstimate: 0,
  });

  const jankRef = useRef(0);
  const totalFramesRef = useRef(0);

  // Measure real frame render time, FPS, jank frames, and fallback host heap/DOM ONLY when visible & active
  useEffect(() => {
    if (!isOpen || paused) return;
    let rafId = 0;
    let framesInWindow = 0;
    let lastFrameAt = performance.now();
    let windowStartAt = lastFrameAt;
    let maxFrameInWindow = 0;

    const readHostSnapshot = (fpsVal: number, frameMsVal: number) => {
      const perf = window.performance as Performance & {
        memory?: {
          usedJSHeapSize?: number;
          totalJSHeapSize?: number;
          jsHeapSizeLimit?: number;
        };
      };
      const mem = perf?.memory;
      const navList = perf?.getEntriesByType ? (perf.getEntriesByType('navigation') as PerformanceNavigationTiming[]) : [];
      const nav = navList?.[0];
      const resList = perf?.getEntriesByType ? perf.getEntriesByType('resource') : [];
      const domParseMs =
        nav && nav.domInteractive > 0 && nav.responseEnd > 0
          ? Math.max(1, Math.round(nav.domInteractive - nav.responseEnd))
          : 0;
      const dclMs =
        nav && nav.domContentLoadedEventEnd > 0
          ? Math.max(1, Math.round(nav.domContentLoadedEventEnd - nav.fetchStart))
          : 0;

      setSampler((prev) => ({
        fps: fpsVal,
        frameMs: Math.round(frameMsVal * 10) / 10,
        jankFrames: jankRef.current,
        totalFrames: totalFramesRef.current,
        frameHistory: [...prev.frameHistory.slice(-(MAX_HISTORY_BARS - 1)), Math.round(frameMsVal * 10) / 10],
        hostHeapUsedMb: mem?.usedJSHeapSize ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : 0,
        hostHeapTotalMb: mem?.totalJSHeapSize ? Math.round((mem.totalJSHeapSize / (1024 * 1024)) * 10) / 10 : 0,
        hostHeapLimitMb: mem?.jsHeapSizeLimit ? Math.round(mem.jsHeapSizeLimit / (1024 * 1024)) : 0,
        hostDomNodes: document.getElementsByTagName('*').length,
        hostScripts: document.scripts?.length || 0,
        hostStylesheets: document.styleSheets?.length || 0,
        hostResources: resList?.length || 0,
        hostDomParseMs: domParseMs,
        hostDclMs: dclMs,
        gpuLayersEstimate: document.querySelectorAll('video, canvas, iframe').length,
      }));
    };

    readHostSnapshot(60, 16.6);

    const tick = (now: number) => {
      if (document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }
      const delta = now - lastFrameAt;
      lastFrameAt = now;
      framesInWindow += 1;
      totalFramesRef.current += 1;
      if (delta > 20 && delta < 1000) {
        jankRef.current += 1;
      }
      if (delta > maxFrameInWindow && delta < 1000) {
        maxFrameInWindow = delta;
      }
      if (now - windowStartAt >= 900) {
        const elapsed = now - windowStartAt;
        const measuredFps = Math.min(240, Math.max(1, Math.round((framesInWindow * 1000) / elapsed)));
        const avgOrPeakMs = maxFrameInWindow > 0 ? maxFrameInWindow : 1000 / measuredFps;
        readHostSnapshot(measuredFps, avgOrPeakMs);
        framesInWindow = 0;
        maxFrameInWindow = 0;
        windowStartAt = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVis = () => {
      if (document.visibilityState === 'visible' && !rafId) {
        lastFrameAt = performance.now();
        windowStartAt = lastFrameAt;
        framesInWindow = 0;
        rafId = requestAnimationFrame(tick);
      } else if (document.visibilityState === 'hidden' && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    rafId = requestAnimationFrame(tick);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isOpen, paused]);

  const effectiveMetrics = useMemo(() => {
    const useIframe = Boolean(isWebTab && telemetry);
    const heapUsedMb = useIframe && telemetry?.memory.jsHeapUsedBytes
      ? Math.round((telemetry.memory.jsHeapUsedBytes / (1024 * 1024)) * 10) / 10
      : sampler.hostHeapUsedMb;
    const heapTotalMb = useIframe && telemetry?.memory.jsHeapTotalBytes
      ? Math.round((telemetry.memory.jsHeapTotalBytes / (1024 * 1024)) * 10) / 10
      : sampler.hostHeapTotalMb;
    const heapLimitMb = useIframe && telemetry?.memory.jsHeapLimitBytes
      ? Math.round(telemetry.memory.jsHeapLimitBytes / (1024 * 1024))
      : sampler.hostHeapLimitMb;

    const heapRatioPct =
      heapTotalMb > 0
        ? Math.min(100, Math.round((heapUsedMb / heapTotalMb) * 100))
        : 0;

    return {
      sourceLabel: useIframe
        ? isAr
          ? 'صفحة الويب النشطة (WebCore)'
          : 'Active Webpage (WebCore)'
        : isAr
        ? 'نواة المتصفح (App Shell)'
        : 'Browser Runtime (App Shell)',
      heapUsedMb,
      heapTotalMb,
      heapLimitMb,
      heapRatioPct,
      resourceEntries: useIframe ? telemetry!.memory.resourceEntries : sampler.hostResources,
      domNodes: useIframe ? telemetry!.dom.nodes : sampler.hostDomNodes,
      scripts: useIframe ? telemetry!.dom.scripts : sampler.hostScripts,
      stylesheets: useIframe ? telemetry!.dom.stylesheets : sampler.hostStylesheets,
      domParseMs: useIframe ? telemetry!.dom.domParseMs : sampler.hostDomParseMs,
      dclMs: useIframe ? telemetry!.dom.domContentLoadedMs : sampler.hostDclMs,
      mutBatchMs: useIframe ? telemetry!.dom.mutBatchMs : 0,
      mutBatches: useIframe ? telemetry!.dom.mutBatches : 0,
      longTaskCount: useIframe ? telemetry!.dom.longTaskCount : 0,
      maxLongTaskMs: useIframe ? telemetry!.dom.maxLongTaskMs : 0,
      gpuLayers: useIframe ? telemetry!.gpu.gpuLayersEstimate : sampler.gpuLayersEstimate,
      compositorEnabled: useIframe ? telemetry!.gpu.compositorEnabled : engineConfig.gpuCompositor,
      kineticScrollEnabled: useIframe ? telemetry!.gpu.kineticScrollEnabled : engineConfig.kineticScroll,
      h264Hardware: useIframe ? telemetry!.gpu.h264Hardware : engineConfig.h264HardwareDecode,
    };
  }, [isWebTab, telemetry, sampler, engineConfig, isAr]);

  if (!isOpen) return null;

  const gpuBackend = hardwareInfo?.hasWebGL2
    ? 'WebGL 2.0'
    : hardwareInfo?.hasWebGL
    ? 'WebGL 1.0'
    : 'Software';

  const fpsColorClass =
    sampler.fps >= 50
      ? 'text-emerald-600 dark:text-emerald-400'
      : sampler.fps >= 30
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

  const handleTrimClick = async () => {
    if (!onTrimMemory || trimming) return;
    setTrimming(true);
    try {
      await Promise.resolve(onTrimMemory());
    } finally {
      window.setTimeout(() => setTrimming(false), 350);
    }
  };

  if (variant === 'floating' && minimized) {
    return (
      <div
        dir={dir}
        className={`fixed bottom-3 end-3 z-40 rounded-lg border px-3 py-1.5 flex items-center gap-3 text-xs shadow-sm ${
          isDark
            ? 'bg-[#0d1424] border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <Activity className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
        <span className="font-semibold whitespace-nowrap">WebCore</span>
        <span aria-hidden="true" className="text-slate-400">·</span>
        <span className={`font-mono tabular-nums font-bold whitespace-nowrap ${fpsColorClass}`}>
          {sampler.fps} FPS
        </span>
        <span aria-hidden="true" className="text-slate-400">·</span>
        <span className="font-mono tabular-nums whitespace-nowrap">
          {effectiveMetrics.heapUsedMb > 0 ? `${effectiveMetrics.heapUsedMb} MB` : `${effectiveMetrics.domNodes} DOM`}
        </span>
        <span aria-hidden="true" className="text-slate-400">·</span>
        <span className="font-mono tabular-nums whitespace-nowrap">{sampler.frameMs}ms</span>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          title={isAr ? 'توسيع اللوحة' : 'Expand Widget'}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  const containerClass =
    variant === 'floating'
      ? `fixed bottom-3 end-3 z-40 w-[min(94vw,430px)] rounded-xl border shadow-lg ${
          isDark
            ? 'bg-[#0d1424] border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`
      : `w-full rounded-2xl border ${
          isDark
            ? 'bg-[#0d1424] border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`;

  return (
    <section dir={dir} aria-label="WebCore Performance Monitor" className={containerClass}>
      {/* Top Bar */}
      <div
        className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold truncate">
              {isAr ? 'مراقب أداء محرك WebCore الحي' : 'WebCore Engine Performance Monitor'}
            </h3>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            <span className="truncate">{effectiveMetrics.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[180px]" title={activeTabUrl}>
              {activeTabTitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className={`px-2 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
            title={paused ? (isAr ? 'استئناف المراقبة' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}
          >
            {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            <span>{paused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'حي' : 'Live'}</span>
          </button>

          {variant === 'floating' && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className={`p-1.5 rounded-md cursor-pointer ${
                isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-600'
              }`}
              title={isAr ? 'تصغير' : 'Minimize'}
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 cursor-pointer"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body Sections */}
      <div
        className={`p-4 space-y-4 ${
          variant === 'embedded' ? 'grid grid-cols-1 lg:grid-cols-3 gap-4 space-y-0' : ''
        }`}
      >
        {/* 1. Memory Allocation */}
        <div
          className={`space-y-2.5 ${
            variant === 'embedded'
              ? `p-3.5 rounded-xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`
              : `pb-3.5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{isAr ? 'تخصيص الذاكرة (Memory Allocation)' : 'Memory Allocation'}</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400" dir="ltr">
              {effectiveMetrics.heapLimitMb > 0 ? `Limit ${effectiveMetrics.heapLimitMb} MB` : 'JS Heap'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs" dir="ltr">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Used Heap</div>
              <div className="font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                {effectiveMetrics.heapUsedMb > 0 ? `${effectiveMetrics.heapUsedMb} MB` : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Allocated</div>
              <div className="font-mono tabular-nums font-bold">
                {effectiveMetrics.heapTotalMb > 0 ? `${effectiveMetrics.heapTotalMb} MB` : `${hardwareInfo?.memoryGb ?? 4} GB Sys`}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Resources</div>
              <div className="font-mono tabular-nums font-bold">{effectiveMetrics.resourceEntries}</div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="w-full h-1.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full transition-[width] duration-300 ${
                  effectiveMetrics.heapRatioPct > 82
                    ? 'bg-rose-600'
                    : effectiveMetrics.heapRatioPct > 65
                    ? 'bg-amber-500'
                    : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(6, effectiveMetrics.heapRatioPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{effectiveMetrics.heapRatioPct}% heap occupancy</span>
              {onTrimMemory && (
                <button
                  type="button"
                  onClick={() => void handleTrimClick()}
                  disabled={trimming}
                  className="text-sky-600 dark:text-sky-400 hover:underline font-sans font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{trimming ? (isAr ? 'جاري التنظيف...' : 'Trimming...') : isAr ? 'تفريغ الذاكرة' : 'Trim Memory'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2. DOM Render Times */}
        <div
          className={`space-y-2.5 ${
            variant === 'embedded'
              ? `p-3.5 rounded-xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`
              : `pb-3.5 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>{isAr ? 'أزمنة رسم الـ DOM (DOM Render Times)' : 'DOM Render Times'}</span>
            </span>
            <span
              dir="ltr"
              className={`text-[11px] font-mono tabular-nums font-bold ${
                sampler.frameMs <= 18
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : sampler.frameMs <= 34
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {sampler.frameMs}ms / frame
            </span>
          </div>

          {/* 20-sample Frame Time Sparkline */}
          <div className="h-7 flex items-end gap-1" aria-hidden="true">
            {sampler.frameHistory.map((ms, idx) => {
              const heightPct = Math.min(100, Math.max(14, Math.round((ms / 50) * 100)));
              const barColor =
                ms <= 18
                  ? 'bg-emerald-500/80'
                  : ms <= 34
                  ? 'bg-amber-500/85'
                  : 'bg-rose-500/90';
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-t-xs ${barColor}`}
                  style={{ height: `${heightPct}%` }}
                  title={`${ms}ms`}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs" dir="ltr">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">DOM Parse</div>
              <div className="font-mono tabular-nums font-bold">{effectiveMetrics.domParseMs}ms</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">DCL Load</div>
              <div className="font-mono tabular-nums font-bold">{effectiveMetrics.dclMs}ms</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Mut Slice</div>
              <div className="font-mono tabular-nums font-bold">{effectiveMetrics.mutBatchMs}ms</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Long Tasks</div>
              <div className="font-mono tabular-nums font-bold">
                {effectiveMetrics.longTaskCount}
                {effectiveMetrics.maxLongTaskMs > 0 ? ` (${effectiveMetrics.maxLongTaskMs}ms)` : ''}
              </div>
            </div>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap" dir="ltr">
            <span>{effectiveMetrics.domNodes} nodes</span>
            <span aria-hidden="true">·</span>
            <span>{effectiveMetrics.scripts} scripts</span>
            <span aria-hidden="true">·</span>
            <span>{effectiveMetrics.stylesheets} styles</span>
          </div>
        </div>

        {/* 3. GPU Acceleration Counters */}
        <div
          className={`space-y-2.5 ${
            variant === 'embedded'
              ? `p-3.5 rounded-xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{isAr ? 'عدادات تسريع الـ GPU' : 'GPU Acceleration Counters'}</span>
            </span>
            <span className={`text-[11px] font-mono tabular-nums font-bold ${fpsColorClass}`} dir="ltr">
              {sampler.fps} FPS
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs" dir="ltr">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">GPU Backend</div>
              <div className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                {gpuBackend}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">GPU Layers</div>
              <div className="font-mono tabular-nums font-bold">{effectiveMetrics.gpuLayers}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Jank Frames</div>
              <div
                className={`font-mono tabular-nums font-bold ${
                  sampler.jankFrames > 8 ? 'text-amber-600 dark:text-amber-400' : ''
                }`}
              >
                {sampler.jankFrames} / {sampler.totalFrames}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
            {hardwareInfo?.gpuRenderer || 'Default Hardware Rasterizer'}
          </div>

          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 flex items-center gap-2 flex-wrap" dir="ltr">
            <span>Tile GPU: {effectiveMetrics.compositorEnabled ? 'ON' : 'OFF'}</span>
            <span aria-hidden="true">·</span>
            <span>APZ Scroll: {effectiveMetrics.kineticScrollEnabled ? 'ON' : 'OFF'}</span>
            <span aria-hidden="true">·</span>
            <span>H.264 HW: {effectiveMetrics.h264Hardware ? 'ON' : 'OFF'}</span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div
        className={`px-4 py-2.5 border-t flex items-center justify-between gap-2 flex-wrap ${
          isDark ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        {onToggleSmartPerformance && (
          <button
            type="button"
            onClick={onToggleSmartPerformance}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors ${
              smartPerformance
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>
              {smartPerformance
                ? isAr
                  ? 'وضع منع اللاق: مفعّل'
                  : 'Anti-Lag Boost: ON'
                : isAr
                ? 'تفعيل وضع منع اللاق'
                : 'Enable Anti-Lag Boost'}
            </span>
          </button>
        )}

        {onOpenFlags && variant === 'floating' && (
          <button
            type="button"
            onClick={onOpenFlags}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isAr ? 'استوديو WebCore' : 'WebCore Studio'}</span>
          </button>
        )}
      </div>
    </section>
  );
};
