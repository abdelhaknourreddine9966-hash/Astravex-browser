import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Gamepad2,
  Play,
  Maximize2,
  Cpu,
  WifiOff,
  Globe,
  Zap,
  Monitor,
  Layers,
  Sliders,
  CheckCircle2,
  ArrowRight,
  EyeOff,
} from 'lucide-react';
import {
  AppLanguage,
  AstravexEngineFamily,
  CLOUD_SERVICE_OPTIMIZE_PROFILES,
  CloudServiceId,
  GAME_RESOLUTION_SPECS,
  GameOptimizeRuntimeOptions,
  GameResolutionPreset,
  HardwareDiagnosticInfo,
  VortexSplitMode,
} from '../types';
import { computeDeviceSpeedProfile } from '../lib/deviceFingerprint';
import { getLanguageDir } from '../lib/i18n';

interface CloudGamingViewProps {
  isDark: boolean;
  isOnline: boolean;
  language?: AppLanguage;
  hardwareInfo: HardwareDiagnosticInfo | null;
  splitMode: VortexSplitMode;
  activeGameOptimize?: GameOptimizeRuntimeOptions | null;
  onApplyGameOptimize?: (optimizeOptions: GameOptimizeRuntimeOptions) => void;
  onLaunchCloudGame: (
    url: string,
    title: string,
    streamMode?: VortexSplitMode,
    optimizeOptions?: GameOptimizeRuntimeOptions
  ) => void;
  onOpenOfflineGames: () => void;
  onNavigateHome: () => void;
}

interface CloudGameEntry {
  id: string;
  title: string;
  genreAr: string;
  genreEn: string;
  descriptionAr: string;
  descriptionEn: string;
  url: string;
  accent: string;
  specLabel: string;
}

const SERVICE_CARD_ORDER: CloudServiceId[] = [
  'geofs',
  'roadarium',
  'horizon-flight',
  'xbox-cloud',
  'gfn',
  'luna',
  'boosteroid',
  'nowgg',
  'yandex-games',
  'poki',
  'itch-html5',
];

const RESOLUTION_ORDER: GameResolutionPreset[] = ['720p', '900p', '1080p', '1440p', '4k', 'native'];

const CLOUD_GAMES_CATALOG: CloudGameEntry[] = [
  {
    id: 'geofs',
    title: 'GeoFS Flight Simulator',
    genreAr: 'محاكي طيران عالمي 3D',
    genreEn: 'Global 3D Flight Sim',
    descriptionAr: 'محاكي طيران Cesium 3D مع حماية الكرت وتخفيف ضغط الخرائط الفضائية الثقيلة',
    descriptionEn: 'Cesium 3D flight sim with GPU crash shield & satellite terrain load governor',
    url: 'https://www.geo-fs.com/geofs.php',
    accent: 'from-cyan-600/35 to-slate-950/60',
    specLabel: 'GPU Safe 3D',
  },
  {
    id: 'roadarium',
    title: 'Roadarium 3D World',
    genreAr: 'قيادة مدن حقيقية 3D',
    genreEn: '3D Real-Street Driving',
    descriptionAr: 'قيادة ثلاثية الأبعاد على خرائط حقيقية بضبط WebGL مستقر ومنع ارتفاع حرارة الكرت',
    descriptionEn: '3D real-map driving tuned with WebGL stability & dynamic FPS pixel cap',
    url: 'https://roadarium.com',
    accent: 'from-amber-600/35 to-slate-950/60',
    specLabel: 'WebGL Safe',
  },
  {
    id: 'horizon-flight',
    title: 'Horizon Flight Simulator',
    genreAr: 'طيران وجو ثلاثي الأبعاد',
    genreEn: '3D Atmospheric Flight',
    descriptionAr: 'محاكاة طيران ثلاثية الأبعاد مع حماية الكرت ضد الشاشة السوداء وهبوط الإطارات',
    descriptionEn: 'Atmospheric 3D flight sim protected against WebGL context loss & stutter',
    url: 'https://horizonflysimulator.com',
    accent: 'from-violet-600/35 to-slate-950/60',
    specLabel: 'Flight GPU',
  },
  {
    id: 'slowroads',
    title: 'Slow Roads 3D',
    genreAr: 'قيادة لا نهائية 3D',
    genreEn: 'Endless Procedural 3D Drive',
    descriptionAr: 'قيادة لا نهائية في مسارات ثلاثية الأبعاد بسلاسة عالية وحماية لذاكرة الكرت',
    descriptionEn: 'Endless procedural 3D driving tuned for smooth frame pacing & low VRAM',
    url: 'https://slowroads.io',
    accent: 'from-emerald-600/35 to-slate-950/60',
    specLabel: '60 FPS 3D',
  },
  {
    id: 'krunker',
    title: 'Krunker.io Cloud FPS',
    genreAr: 'تصويب تنافسي 3D',
    genreEn: 'Competitive 3D FPS',
    descriptionAr: 'تصويب سريع متعددة اللاعبين بالماوس ولوحة المفاتيح عبر بث WebGL السحابي',
    descriptionEn: 'Fast-paced multiplayer FPS with mouse & keyboard over WebGL cloud stream',
    url: 'https://krunker.io',
    accent: 'from-rose-600/35 to-orange-950/60',
    specLabel: 'Cloud 60 FPS',
  },
  {
    id: 'smashkarts',
    title: 'Smash Karts 3D Racing',
    genreAr: 'سباقات ومعارك كارت 3D',
    genreEn: '3D Kart Combat Racing',
    descriptionAr: 'سباقات سيارات كارت ثلاثية الأبعاد أونلاين مع أسلحة ومضامير فورية بدون تحميل',
    descriptionEn: 'Online 3D kart arena racing with instant power-ups and zero downloads',
    url: 'https://smashkarts.io',
    accent: 'from-sky-600/35 to-indigo-950/60',
    specLabel: 'WebGL 3D',
  },
  {
    id: 'hexgl',
    title: 'HexGL 3D Speed',
    genreAr: 'سباقات مستقبلية فائقة',
    genreEn: 'Futuristic Hyper Racing',
    descriptionAr: 'سباق مركبات طائرة ثلاثي الأبعاد بمحرك WebGL سريع وتحكم فوري بالكيبورد',
    descriptionEn: 'High-speed futuristic anti-gravity 3D WebGL racer with instant keyboard control',
    url: 'https://hexgl.bkcore.com/play/',
    accent: 'from-emerald-600/35 to-teal-950/60',
    specLabel: '60 FPS Stream',
  },
  {
    id: 'brunosimon',
    title: '3D Physics Driving World',
    genreAr: 'قيادة حرة وفيزياء 3D',
    genreEn: '3D Physics Free-Drive',
    descriptionAr: 'عالم قيادة ثلاثي الأبعاد تفاعلي بفيزياء واقعية بالأسهم أو WASD مباشرة',
    descriptionEn: 'Interactive 3D physics driving sandbox with WASD or arrow key controls',
    url: 'https://bruno-simon.com',
    accent: 'from-fuchsia-600/35 to-indigo-950/60',
    specLabel: 'Instant Play',
  },
  {
    id: 'crazygames',
    title: 'CrazyGames WebGL Hub',
    genreAr: 'ألعاب 3D عالية المواصفات',
    genreEn: 'High-Spec WebGL 3D Hub',
    descriptionAr: 'تشغيل ألعاب WebGL الحديثة مباشرة على جهازك وبشاشة كاملة عبر Astravex',
    descriptionEn: 'Play modern WebGL titles directly on your hardware in fullscreen via Astravex',
    url: 'https://www.crazygames.com',
    accent: 'from-indigo-600/35 to-slate-950/60',
    specLabel: 'PC GPU WebGL',
  },
];

export const CloudGamingView: React.FC<CloudGamingViewProps> = ({
  isDark,
  isOnline,
  language = 'ar',
  hardwareInfo,
  splitMode,
  activeGameOptimize,
  onApplyGameOptimize,
  onLaunchCloudGame,
  onOpenOfflineGames,
  onNavigateHome,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const speedProfile = computeDeviceSpeedProfile(hardwareInfo);

  const initialServiceId: CloudServiceId = activeGameOptimize?.serviceId || 'xbox-cloud';
  const initialPreset = CLOUD_SERVICE_OPTIMIZE_PROFILES[initialServiceId] || CLOUD_SERVICE_OPTIMIZE_PROFILES['xbox-cloud'];

  const [selectedServiceId, setSelectedServiceId] = useState<CloudServiceId>(initialServiceId);
  const [engine1Family, setEngine1Family] = useState<AstravexEngineFamily>(
    activeGameOptimize?.engine1Family || initialPreset.engine1Family
  );
  const [resolution, setResolution] = useState<GameResolutionPreset>(
    activeGameOptimize?.resolution || initialPreset.defaultResolution
  );
  const [targetFps, setTargetFps] = useState<30 | 60 | 120>(
    activeGameOptimize?.targetFps || initialPreset.defaultFps
  );
  const [keepEverythingBehind, setKeepEverythingBehind] = useState<boolean>(
    activeGameOptimize?.keepEverythingBehind ?? initialPreset.keepEverythingBehind
  );
  const [selectedStream, setSelectedStream] = useState<VortexSplitMode>(
    activeGameOptimize?.streamMode || splitMode || initialPreset.streamMode
  );
  const [fetchingOptimize, setFetchingOptimize] = useState<boolean>(false);
  const [fetchedServerSync, setFetchedServerSync] = useState<boolean>(false);
  const [customUrl, setCustomUrl] = useState('');

  const selectedService = CLOUD_SERVICE_OPTIMIZE_PROFILES[selectedServiceId];
  const activeResSpec = GAME_RESOLUTION_SPECS[resolution] || GAME_RESOLUTION_SPECS['1080p'];

  // Fetch & sync service-specific optimize profile from server whenever service changes
  const selectAndFetchServiceOptimize = async (svcId: CloudServiceId, autoApply = false) => {
    setSelectedServiceId(svcId);
    const localPreset = CLOUD_SERVICE_OPTIMIZE_PROFILES[svcId] || CLOUD_SERVICE_OPTIMIZE_PROFILES['xbox-cloud'];
    let nextEng: AstravexEngineFamily = localPreset.engine1Family;
    let nextRes: GameResolutionPreset = localPreset.defaultResolution;
    let nextFps: 30 | 60 | 120 = localPreset.defaultFps;
    let nextBehind: boolean = localPreset.keepEverythingBehind;
    const nextStream: VortexSplitMode = localPreset.streamMode;
    // Apply local optimize defaults immediately so there is zero UI delay
    setEngine1Family(nextEng);
    setResolution(nextRes);
    setTargetFps(nextFps);
    setKeepEverythingBehind(nextBehind);
    setSelectedStream(nextStream);
    setFetchingOptimize(true);
    setFetchedServerSync(false);
    try {
      const resp = await fetch(`/api/cloud-service-optimize?service=${encodeURIComponent(svcId)}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.engine1?.engineFamily) {
          nextEng = data.engine1.engineFamily as AstravexEngineFamily;
          setEngine1Family(nextEng);
        }
        if (data?.engine2?.resolution && GAME_RESOLUTION_SPECS[data.engine2.resolution as GameResolutionPreset]) {
          nextRes = data.engine2.resolution as GameResolutionPreset;
          setResolution(nextRes);
        }
        if (data?.engine2?.targetFps === 30 || data?.engine2?.targetFps === 60 || data?.engine2?.targetFps === 120) {
          nextFps = data.engine2.targetFps;
          setTargetFps(nextFps);
        }
        if (typeof data?.engine2?.keepEverythingBehind === 'boolean') {
          nextBehind = data.engine2.keepEverythingBehind;
          setKeepEverythingBehind(nextBehind);
        }
        setFetchedServerSync(true);
      }
    } catch {
      // Offline / local fallback already applied
    } finally {
      setFetchingOptimize(false);
    }
    if (autoApply && onApplyGameOptimize) {
      onApplyGameOptimize({
        serviceId: localPreset.id,
        serviceName: localPreset.name,
        engine1Family: nextEng,
        engine2Isolated: true,
        resolution: nextRes,
        targetFps: nextFps,
        keepEverythingBehind: nextBehind,
        streamMode: nextStream,
        webglFallback: localPreset.webglFallback,
      });
    }
  };

  useEffect(() => {
    void selectAndFetchServiceOptimize(selectedServiceId, false);
    // Only on initial mount so user tweaks aren't overwritten unexpectedly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildOptimizePayload = (svcId: CloudServiceId, customName?: string): GameOptimizeRuntimeOptions => {
    const preset = CLOUD_SERVICE_OPTIMIZE_PROFILES[svcId] || CLOUD_SERVICE_OPTIMIZE_PROFILES['custom-webgl'];
    return {
      serviceId: svcId,
      serviceName: customName || preset.name,
      engine1Family,
      engine2Isolated: true,
      resolution,
      targetFps,
      keepEverythingBehind,
      streamMode: selectedStream,
      webglFallback: preset.webglFallback,
    };
  };

  const handleApplySelectedOptimize = (svcId?: CloudServiceId) => {
    const targetId = svcId || selectedServiceId;
    const preset = CLOUD_SERVICE_OPTIMIZE_PROFILES[targetId];
    if (!preset) return;
    if (svcId && svcId !== selectedServiceId) {
      setSelectedServiceId(preset.id);
      setEngine1Family(preset.engine1Family);
      setResolution(preset.defaultResolution);
      setTargetFps(preset.defaultFps);
      setKeepEverythingBehind(preset.keepEverythingBehind);
      setSelectedStream(preset.streamMode);
      const quickOpts: GameOptimizeRuntimeOptions = {
        serviceId: preset.id,
        serviceName: preset.name,
        engine1Family: preset.engine1Family,
        engine2Isolated: true,
        resolution: preset.defaultResolution,
        targetFps: preset.defaultFps,
        keepEverythingBehind: preset.keepEverythingBehind,
        streamMode: preset.streamMode,
        webglFallback: preset.webglFallback,
      };
      onApplyGameOptimize?.(quickOpts);
      return;
    }
    onApplyGameOptimize?.(buildOptimizePayload(targetId, preset.name));
  };

  const handleLaunchCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = customUrl.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    onLaunchCloudGame(
      normalized,
      selectedService.name ? `Game (${selectedService.name} Optimize)` : 'Browser Game',
      selectedStream,
      buildOptimizePayload(selectedServiceId, selectedService.name)
    );
  };

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto w-full space-y-6 pb-10">
        {/* Top Header */}
        <div className={`flex items-center justify-between flex-wrap gap-3 pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <Cloud className="w-4 h-4" />
              <span dir="ltr">astravex://cloud-gaming</span>
              <span className="text-slate-400">·</span>
              <span className="text-sky-600 dark:text-sky-400">
                {isAr ? 'محرك مزدوج: المحرك 1 يبني الموقع + المحرك 2 يعزل كل شيء وراك' : 'Dual-Engine: Engine 1 Builds Site + Engine 2 Isolates Everything Behind'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAr ? 'محرك الألعاب السحابية والـ Optimize المزدوج' : 'Astravex Dual-Engine Cloud Gaming Optimizer'}
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? 'اختر أي خدمة لأخذ أفضل إعدادات Optimize الخاصة بها فقط (دون فتح موقعها!) وتطبيقها مباشرة على أي لعبة متصفح بدقة العرض والـ FPS التي تختارها.'
                : 'Pick any service solely to pull its best Optimize settings (without opening its website!) and apply them directly to any browser game with your chosen resolution and FPS.'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenOfflineGames}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'bg-rose-600/20 hover:bg-rose-600/30 border-rose-500/30 text-rose-300'
                  : 'bg-rose-500/12 hover:bg-rose-500/20 border-rose-300 text-rose-700'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'ألعاب 3D بدون نت' : 'Offline 3D Games'}</span>
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>

        {!isOnline && (
          <div className="p-4 rounded-2xl bg-rose-950/75 border border-rose-500/40 flex items-center justify-between flex-wrap gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-200 font-semibold">
              <WifiOff className="w-4 h-4 text-rose-400" />
              <span>
                {isAr
                  ? 'الاتصال مقطوع حالياً — يمكنك تشغيل الألعاب الثلاثية الأبعاد ومكتبة السينما بدون إنترنت فوراً.'
                  : 'Currently offline — you can launch native 3D games and Cinema Library offline right away.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenOfflineGames}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              {isAr ? 'فتح الألعاب الأوفلاين' : 'Open Offline Games'}
            </button>
          </div>
        )}

        {/* Step 1: Select Cloud Gaming Service to Fetch Optimize Profile */}
        <div className="space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-extrabold flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Cloud className="w-4 h-4" />
              <span>{isAr ? '1) اختر الخدمة لأخذ الـ Optimize تبعها وتطبيقه على أي لعبة متصفح' : '1) Pick a Service Profile to Apply Its Optimize to Any Browser Game'}</span>
            </h2>
            <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {isAr ? 'لا يفتح موقع الخدمة — يأخذ إعداداتها ويطبقها فوراً على ألعاب المتصفح' : 'Does not open the service site — pulls & applies its settings to any browser game'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SERVICE_CARD_ORDER.map((svcId) => {
              const svc = CLOUD_SERVICE_OPTIMIZE_PROFILES[svcId];
              const isSelected = selectedServiceId === svcId;
              return (
                <div
                  key={svc.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => void selectAndFetchServiceOptimize(svc.id, true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void selectAndFetchServiceOptimize(svc.id, true);
                    }
                  }}
                  className={`group text-start p-3.5 rounded-2xl border bg-gradient-to-br ${svc.accentBg} transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.28)] scale-[1.01]'
                      : 'opacity-90 hover:opacity-100 hover:brightness-110'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white truncate">{svc.name}</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/45 text-emerald-300 shrink-0">
                      {svc.tag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-1">
                    {isAr ? svc.descAr : svc.descEn}
                  </p>
                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <span className="text-[10px] font-mono text-sky-300 truncate" dir="ltr">
                      {svc.engine1Family.toUpperCase()} · {svc.defaultResolution}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleApplySelectedOptimize(svc.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold shrink-0 cursor-pointer ${
                        activeGameOptimize?.serviceId === svc.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-emerald-500/90 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      <span>
                        {activeGameOptimize?.serviceId === svc.id
                          ? isAr ? 'مفعّل' : 'Active'
                          : isAr ? 'تطبيق' : 'Apply'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Dual-Engine Optimizer & Resolution Studio for Selected Service */}
        <div className="astravex-app-panel p-5 rounded-2xl border border-emerald-500/35 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-white/10">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-500 dark:text-emerald-400">
                <Sliders className="w-4 h-4" />
                <span>
                  {isAr
                    ? `Optimize مخصص لخدمة: ${selectedService.name}`
                    : `Service Optimizer: ${selectedService.name}`}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 font-mono">
                  {fetchingOptimize
                    ? isAr ? 'جاري الجلب...' : 'Fetching...'
                    : fetchedServerSync
                    ? isAr ? 'محدّث من الخادم ✓' : 'Synced ✓'
                    : isAr ? 'جاهز ✓' : 'Ready ✓'}
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {isAr ? selectedService.engine1PrepAr : selectedService.engine1PrepEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleApplySelectedOptimize()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 text-xs font-extrabold flex items-center gap-2 shadow-lg cursor-pointer shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isAr
                  ? `تطبيق Optimize ${selectedService.name} على أي لعبة (${activeResSpec.label} · ${targetFps} FPS)`
                  : `Apply ${selectedService.name} Optimize to Any Game (${activeResSpec.label} · ${targetFps} FPS)`}
              </span>
            </button>
          </div>

          {/* Dual-Engine Pipeline Architecture Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Engine 1: Website Engine Switch & Pre-Build */}
            <div className={`lg:col-span-5 p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-sky-500/30' : 'bg-sky-50/70 border-sky-300/60'} space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  <span>{isAr ? 'المحرك الأول (محرك البناء وتغيير محرك الموقع)' : 'Engine 1 (Site Engine Switch & Builder)'}</span>
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 uppercase">
                  {engine1Family}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'chromium' as const, name: 'Chromium', noteAr: 'بث Xbox/GFN', noteEn: 'Xbox / GFN' },
                    { id: 'webcore' as const, name: 'WebCore', noteAr: 'WebGL خفيف', noteEn: 'Fast WebGL' },
                    { id: 'gecko' as const, name: 'Gecko', noteAr: 'عزل قياسي', noteEn: 'Standard' },
                  ]
                ).map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => setEngine1Family(eng.id)}
                    className={`p-2 rounded-lg border text-start transition-colors cursor-pointer ${
                      engine1Family === eng.id
                        ? 'border-sky-400 bg-sky-500/20 text-sky-900 dark:text-sky-100 font-bold'
                        : 'astravex-app-card opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{eng.name}</div>
                    <div className="text-[10px] opacity-75">{isAr ? eng.noteAr : eng.noteEn}</div>
                  </button>
                ))}
              </div>
              <ul className="space-y-1">
                {(isAr ? selectedService.optimizationsAr : selectedService.optimizationsEn).map((item, idx) => (
                  <li key={idx} className="text-[11px] flex items-center gap-1.5 opacity-90">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Arrow Connector on Desktop */}
            <div className="hidden lg:flex lg:col-span-1 items-center justify-center">
              <div className="p-2.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                <ArrowRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {/* Engine 2: Isolated Game Runtime + Resolution & FPS */}
            <div className={`lg:col-span-6 p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-emerald-500/30' : 'bg-emerald-50/70 border-emerald-300/60'} space-y-3`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <Monitor className="w-4 h-4" />
                  <span>{isAr ? 'المحرك الثاني (يخلي كل شيء وراك + إعدادات اللعبة)' : 'Engine 2 (Keep Everything Behind + Game Settings)'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setKeepEverythingBehind((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    keepEverythingBehind
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-500/20 text-slate-300 border-slate-500/35'
                  }`}
                >
                  <EyeOff className="w-3 h-3" />
                  <span>
                    {keepEverythingBehind
                      ? isAr ? 'عزل كل شيء وراك: مفعّل ✓' : 'Keep Behind: ON ✓'
                      : isAr ? 'عزل كل شيء وراك: معطّل' : 'Keep Behind: OFF'}
                  </span>
                </button>
              </div>

              {/* Resolution Grid */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>{isAr ? 'دقة اللعبة (Resolution)' : 'Game Resolution'}</span>
                  <span className="font-mono text-emerald-500 dark:text-emerald-400" dir="ltr">
                    {activeResSpec.width} × {activeResSpec.height}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {RESOLUTION_ORDER.map((resKey) => {
                    const spec = GAME_RESOLUTION_SPECS[resKey];
                    const active = resolution === resKey;
                    return (
                      <button
                        key={resKey}
                        type="button"
                        onClick={() => setResolution(resKey)}
                        className={`py-2 px-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 font-extrabold'
                            : 'astravex-app-card opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="text-[11px] font-bold" dir="ltr">
                          {resKey.toUpperCase()}
                        </div>
                        <div className="text-[9px] font-mono opacity-75" dir="ltr">
                          {resKey === 'native' ? 'Auto' : `${spec.height}p`}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr ? activeResSpec.descAr : activeResSpec.descEn}
                </p>
              </div>

              {/* Target FPS + Stream Profile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold">{isAr ? 'هدف الإطارات (Target FPS)' : 'Target FPS'}</div>
                  <div className="grid grid-cols-3 gap-1.5" dir="ltr">
                    {([30, 60, 120] as const).map((fpsVal) => (
                      <button
                        key={fpsVal}
                        type="button"
                        onClick={() => setTargetFps(fpsVal)}
                        className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          targetFps === fpsVal
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-900 dark:text-emerald-100'
                            : 'astravex-app-card opacity-80 hover:opacity-100'
                        }`}
                      >
                        {fpsVal} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-bold">{isAr ? 'توزيع الأداء (Stream Mode)' : 'Stream Mode'}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'pc_boost' as const, label: isAr ? 'أقصى قوة' : 'Max Boost' },
                        { id: 'balanced' as const, label: isAr ? 'متوازن' : 'Balanced' },
                      ]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedStream(m.id)}
                        className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          selectedStream === m.id
                            ? 'border-sky-400 bg-sky-500/20 text-sky-900 dark:text-sky-100'
                            : 'astravex-app-card opacity-80 hover:opacity-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Adaptive Device + Custom URL Launcher */}
        <div className="astravex-app-panel p-5 rounded-2xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Cpu className="w-4 h-4" />
              <span>{isAr ? 'مواصفات جهازك الحالية + التكيّف الذكي' : 'Your Hardware Profile'}</span>
            </div>
            <div className="text-base font-extrabold">
              {isAr ? speedProfile.labelAr : speedProfile.labelEn || speedProfile.labelAr}
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr ? speedProfile.summaryAr : speedProfile.summaryEn || speedProfile.summaryAr}
            </p>
            <div className={`flex items-center gap-3 text-[11px] font-mono pt-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`} dir="ltr">
              <span>{hardwareInfo?.cpuCores || 4} Cores</span>
              <span>·</span>
              <span>{hardwareInfo?.memoryGb || 4} GB RAM</span>
              <span>·</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">{targetFps} FPS · {resolution.toUpperCase()}</span>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'auto' as const, title: isAr ? 'تلقائي لجهازك' : 'Device Auto', sub: `${speedProfile.targetFps} FPS` },
                  { id: 'pc_boost' as const, title: 'Cloud Ultra', sub: '1080p/4K · 60+' },
                  { id: 'balanced' as const, title: isAr ? 'Cloud متوازن' : 'Cloud Balanced', sub: '900p/720p' },
                  { id: 'browser_lite' as const, title: isAr ? 'توفير خارق' : 'Ultra Lite', sub: isAr ? '720p خفيف جداً' : '720p Lite' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedStream(opt.id)}
                  className={`p-2.5 rounded-xl border text-start transition-colors cursor-pointer ${
                    selectedStream === opt.id
                      ? isDark
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                        : 'border-emerald-500 bg-emerald-500/15 text-emerald-900'
                      : 'astravex-app-card text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{opt.title}</div>
                  <div className="text-[10px] font-mono opacity-80" dir="ltr">
                    {opt.sub}
                  </div>
                </button>
              ))}
            </div>

            <form onSubmit={handleLaunchCustom} className="flex items-center gap-2">
              <div className="astravex-app-input flex-1 flex items-center gap-2 px-3 py-2 rounded-xl">
                <Globe className="w-4 h-4 text-sky-500 shrink-0" />
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder={
                    isAr
                      ? 'أدخل رابط أي لعبة أو خدمة أونلاين وسيتم تطبيق المحرك المزدوج والدقة المختارة...'
                      : 'Enter any web/cloud game URL to launch with your selected Dual-Engine & Resolution...'
                  }
                  dir="auto"
                  className="flex-1 bg-transparent text-xs outline-none min-w-0"
                />
              </div>
              <button
                type="submit"
                disabled={!isOnline}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تشغيل بالمحرك المزدوج' : 'Launch Dual-Engine'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Cloud Games Catalog */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CLOUD_GAMES_CATALOG.map((game) => (
            <div
              key={game.id}
              className="astravex-fast-card astravex-app-card rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div
                  className={`h-24 p-4 bg-gradient-to-br ${game.accent} border-b border-white/10 flex flex-col justify-between`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-white/90">
                    <span className="flex items-center gap-1 font-bold text-emerald-300">
                      <Zap className="w-3.5 h-3.5" />
                      <span>{game.specLabel}</span>
                    </span>
                    <Monitor className="w-4 h-4 text-white/60" />
                  </div>
                  <div className="text-base font-extrabold text-white truncate" dir="ltr">
                    {game.title}
                  </div>
                </div>

                <div className="p-3.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-sky-600 dark:text-sky-400">{isAr ? game.genreAr : game.genreEn}</div>
                  <p className={`text-xs leading-relaxed line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {isAr ? game.descriptionAr : game.descriptionEn}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5">
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() =>
                    onLaunchCloudGame(
                      game.url,
                      game.title,
                      selectedStream,
                      buildOptimizePayload(selectedServiceId, selectedService.name)
                    )
                  }
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 disabled:opacity-45 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isAr ? `تشغيل بـ ${selectedService.name} (${resolution.toUpperCase()} · ${targetFps} FPS)` : `Play w/ ${selectedService.name} (${resolution.toUpperCase()} · ${targetFps} FPS)`}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
