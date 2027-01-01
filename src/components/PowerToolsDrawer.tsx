import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  X,
  StickyNote,
  Headphones,
  Gauge,
  QrCode,
  ClipboardList,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Play,
  Square,
  RotateCcw,
  BookmarkPlus,
  MoonStar,
  Camera,
  FileDown,
  Volume2,
  Zap,
  Rocket,
  RefreshCw,
  Activity,
} from 'lucide-react';
import { focusAudioEngine, FocusSoundKind } from '../lib/focusAudioEngine';
import {
  clearRocketDiskCache,
  getRocketConfig,
  getRocketStatsSnapshot,
  RocketPerformanceConfig,
  RocketStats,
  subscribeRocketStats,
  updateRocketConfig,
} from '../lib/rocketEngine';
import { VortexMemorySaverMode, AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';

export type PowerToolsTab = 'notes' | 'focus' | 'limiter' | 'qr' | 'snippets';

interface PowerToolsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: PowerToolsTab;
  isDark: boolean;
  language?: AppLanguage;
  activeUrl: string;
  activeTitle: string;
  downloadSpeedLimitKbps: number;
  onChangeDownloadSpeedLimit: (kbps: number) => void;
  memorySaverMode: VortexMemorySaverMode;
  onChangeMemorySaverMode: (mode: VortexMemorySaverMode) => void;
  lowPowerMotion: boolean;
  onToggleLowPowerMotion: () => void;
  smartPerformance?: boolean;
  onToggleSmartPerformance?: () => void;
  perfMonitorOpen?: boolean;
  onTogglePerfMonitor?: () => void;
  onSleepIdleTabs: () => void;
  onCaptureScreenshot: () => void;
  onSavePage: () => void;
  onNotify: (msg: string) => void;
  autoRefreshSec?: number;
  onChangeAutoRefreshSec?: (sec: number) => void;
}

interface ClipboardSnippet {
  id: string;
  title: string;
  content: string;
}

const NOTES_STORAGE_KEY = 'astravex_scratchpad_notes_v1';
const SNIPPETS_STORAGE_KEY = 'astravex_clipboard_snippets_v1';

export const PowerToolsDrawer: React.FC<PowerToolsDrawerProps> = ({
  isOpen,
  onClose,
  initialTab,
  isDark,
  language = 'ar',
  activeUrl,
  activeTitle,
  downloadSpeedLimitKbps,
  onChangeDownloadSpeedLimit,
  memorySaverMode,
  onChangeMemorySaverMode,
  lowPowerMotion,
  onToggleLowPowerMotion,
  smartPerformance = true,
  onToggleSmartPerformance,
  perfMonitorOpen = false,
  onTogglePerfMonitor,
  onSleepIdleTabs,
  onCaptureScreenshot,
  onSavePage,
  onNotify,
  autoRefreshSec = 0,
  onChangeAutoRefreshSec,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [tab, setTab] = useState<PowerToolsTab>(initialTab);
  const [notes, setNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(NOTES_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [copiedNotes, setCopiedNotes] = useState(false);

  // Focus Sound & Pomodoro
  const [soundKind, setSoundKind] = useState<FocusSoundKind>(() => focusAudioEngine.getKind());
  const [soundVol, setSoundVol] = useState<number>(() => Math.round(focusAudioEngine.getVolume() * 100));
  const [uiSoundsOn, setUiSoundsOn] = useState<boolean>(() => focusAudioEngine.isUiSoundsEnabled());
  const [pomodoroSec, setPomodoroSec] = useState<number>(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState<boolean>(false);

  // QR Generator
  const [qrInput, setQrInput] = useState<string>(activeUrl || 'https://astravex.browser');
  const [qrSvg, setQrSvg] = useState<string>('');

  // Clipboard Vault
  const [snippets, setSnippets] = useState<ClipboardSnippet[]>(() => {
    try {
      const raw = localStorage.getItem(SNIPPETS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [
      {
        id: 'sn-1',
        title: isAr ? 'اختصار مفيد' : 'Quick Snippet',
        content: isAr
          ? 'أهلاً! يمكنك حفظ روابطك وأكوادك المتكررة هنا لنسخها بضغطة واحدة.'
          : 'Welcome! Save frequently used links and snippets here for 1-click copy.',
      },
    ];
  });
  const [newSnippetTitle, setNewSnippetTitle] = useState('');
  const [newSnippetBody, setNewSnippetBody] = useState('');
  const [copiedSnippetId, setCopiedSnippetId] = useState<string | null>(null);

  // Rocket Speed Engine state
  const [rocketCfg, setRocketCfg] = useState<RocketPerformanceConfig>(() => getRocketConfig());
  const [rocketStats, setRocketStats] = useState<RocketStats>({
    prefetchedUrls: 0,
    diskCacheEntries: 0,
    compressionMode: 'Brotli (br) + Gzip',
    httpProtocol: 'HTTP/3 Ready (Alt-Svc)',
    activeGpuEffects: true,
  });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const syncRocket = () => {
      setRocketCfg(getRocketConfig());
      void getRocketStatsSnapshot().then(setRocketStats);
    };
    syncRocket();
    return subscribeRocketStats(syncRocket);
  }, [isOpen, tab]);

  useEffect(() => {
    return focusAudioEngine.subscribe(() => {
      setSoundKind(focusAudioEngine.getKind());
      setSoundVol(Math.round(focusAudioEngine.getVolume() * 100));
      setUiSoundsOn(focusAudioEngine.isUiSoundsEnabled());
    });
  }, []);

  useEffect(() => {
    if (isOpen && activeUrl && /^https?:\/\//i.test(activeUrl)) {
      setQrInput(activeUrl);
    }
  }, [isOpen, activeUrl]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, notes);
    } catch {}
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(SNIPPETS_STORAGE_KEY, JSON.stringify(snippets));
    } catch {}
  }, [snippets]);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSec((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          onNotify(
            isAr
              ? 'انتهت جلسة التركيز (25 دقيقة)! خذ استراحة قصيرة ✓'
              : 'Focus session complete (25 min)! Take a short break ✓'
          );
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning, onNotify, isAr]);

  useEffect(() => {
    const val = qrInput.trim() || 'https://astravex.browser';
    let cancelled = false;
    QRCode.toString(val, { type: 'svg', margin: 2, width: 220 })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setQrSvg('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrInput]);

  if (!isOpen) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleClipCurrentPage = () => {
    const stamp = new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
    const entry = `\n📌 ${activeTitle || (isAr ? 'صفحة ويب' : 'Web Page')} (${stamp})\n${activeUrl}\n`;
    setNotes((prev) => (prev ? `${prev}${entry}` : entry.trimStart()));
    onNotify(isAr ? 'تم حفظ رابط الصفحة في الملاحظات ✓' : 'Page link clipped to Notes ✓');
  };

  const handleExportNotes = () => {
    const blob = new Blob([notes || 'Astravex Notes'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Astravex-Notes-${Date.now()}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadQrSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Astravex-QR-${Date.now()}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const tabsList: Array<{ id: PowerToolsTab; label: string; icon: React.ReactNode }> = [
    { id: 'notes', label: isAr ? 'ملاحظات' : 'Notes', icon: <StickyNote className="w-3.5 h-3.5" /> },
    { id: 'focus', label: isAr ? 'تركيز' : 'Focus', icon: <Headphones className="w-3.5 h-3.5" /> },
    { id: 'limiter', label: isAr ? 'الأداء' : 'Speed', icon: <Gauge className="w-3.5 h-3.5" /> },
    { id: 'qr', label: 'QR', icon: <QrCode className="w-3.5 h-3.5" /> },
    { id: 'snippets', label: isAr ? 'الحافظة' : 'Snippets', icon: <ClipboardList className="w-3.5 h-3.5" /> },
  ];

  return (
    <aside
      dir={dir}
      className={`vortex-glass-bar fixed inset-y-0 end-0 md:static w-[min(340px,94vw)] md:w-[370px] max-w-[94vw] md:max-w-none shrink-0 flex flex-col border-s z-50 md:z-30 shadow-2xl md:shadow-none overflow-hidden ${
        isDark
          ? 'border-white/12 text-slate-100'
          : 'border-slate-300/80 text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`astravex-app-panel flex items-center justify-between px-3.5 py-3 border-b border-x-0 border-t-0 shrink-0 ${
          isDark ? 'border-white/10' : 'border-slate-200/85'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 to-rose-500 text-white flex items-center justify-center shadow-xs">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold">
              {isAr ? 'أدوات Astravex الخارقة' : 'Astravex Power Tools'}
            </h3>
            <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAr
                ? 'ملاحظات · أصوات تركيز · محدد الرام · QR · حافظة'
                : 'Notes · Focus Audio · RAM Saver · QR · Clipboard'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`p-1.5 rounded-lg cursor-pointer ${
            isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-900/5 text-slate-600 hover:text-slate-900'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tool Tabs */}
      <div
        className={`grid grid-cols-5 gap-1 p-2 border-b shrink-0 ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-slate-200/80 bg-white/35'
        }`}
      >
        {tabsList.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : isDark
                  ? 'hover:bg-white/8 text-slate-300'
                  : 'hover:bg-slate-900/5 text-slate-700 hover:text-slate-950'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto vortex-smooth-scroll p-3.5 space-y-4">
        {tab === 'notes' && (
          <div className="space-y-3 h-full flex flex-col">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleClipCurrentPage}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{isAr ? 'اقتباس الصفحة الحالية' : 'Clip Current Page'}</span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(notes).catch(() => {});
                    setCopiedNotes(true);
                    setTimeout(() => setCopiedNotes(false), 1600);
                  }}
                  className={`astravex-app-card p-1.5 rounded-lg text-xs cursor-pointer ${
                    isDark ? 'text-slate-200' : 'text-slate-700'
                  }`}
                  title={isAr ? 'نسخ الكل' : 'Copy all'}
                >
                  {copiedNotes ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleExportNotes}
                  className={`astravex-app-card p-1.5 rounded-lg text-xs cursor-pointer ${
                    isDark ? 'text-slate-200' : 'text-slate-700'
                  }`}
                  title={isAr ? 'حفظ كملف نصي' : 'Export as .txt'}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isAr
                  ? 'اكتب ملاحظاتك، أفكارك، أو احفظ روابط صفحات مهمة هنا (يُحفظ تلقائياً على جهازك حتى بدون إنترنت)...'
                  : 'Write notes, ideas, or clip important links here (auto-saved locally even offline)...'
              }
              className={`astravex-app-input w-full flex-1 min-h-[280px] rounded-xl p-3 text-xs leading-relaxed outline-none resize-none ${
                isDark
                  ? 'text-slate-100 focus:border-sky-400'
                  : 'text-slate-900 focus:border-indigo-500'
              }`}
            />
          </div>
        )}

        {tab === 'focus' && (
          <div className="space-y-4">
            {/* Ambient Soundscapes (Real Bundled Nature Recordings + WebAudio) */}
            <div className="astravex-app-panel p-3 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <Headphones className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>{isAr ? 'الأصوات والطبيعة (بدون نت · HD)' : 'Focus & Nature Audio (Offline · HD)'}</span>
                </span>
                {soundKind !== 'off' && (
                  <button
                    type="button"
                    onClick={() => {
                      focusAudioEngine.play('off');
                      setSoundKind('off');
                    }}
                    className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                  >
                    {isAr ? 'إيقاف الصوت' : 'Stop Audio'}
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className={`text-[11px] font-bold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                  {isAr ? 'أصوات طبيعية مسجلة حقيقية' : 'Real Recorded Nature Ambience'}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        id: 'rain' as const,
                        label: isAr ? '🌧️ صوت المطر وجدول الماء (حقيقي HD)' : '🌧️ Rain & Stream (Real HD)',
                        sub: isAr ? 'تسجيل طبيعي هادئ · يعمل بدون نت' : 'Calm natural recording · Works offline',
                      },
                      {
                        id: 'waterfall' as const,
                        label: isAr ? '🏞️ صوت الشلال والمطر الغزير (حقيقي HD)' : '🏞️ Waterfall & Heavy Rain (Real HD)',
                        sub: isAr ? 'انسياب ماء قوي للاسترخاء والعزل' : 'Deep water flow for focus & masking',
                      },
                    ]
                  ).map((snd) => {
                    const active = soundKind === snd.id;
                    return (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => {
                          const next = active ? 'off' : snd.id;
                          focusAudioEngine.play(next);
                          setSoundKind(next);
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-start cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : `astravex-app-card ${isDark ? 'text-slate-100' : 'text-slate-900'}`
                        }`}
                      >
                        <div className="text-xs font-extrabold">{snd.label}</div>
                        <div className={`text-[10px] mt-0.5 ${active ? 'text-emerald-100' : isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {snd.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className={`text-[11px] font-bold ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                  {isAr ? 'نغمات التركيز والتأمل' : 'Focus & Ambient Tones'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'brown' as const, label: isAr ? '☕ تركيز عميق' : '☕ Deep Focus' },
                      { id: 'ocean' as const, label: isAr ? '🌊 أمواج البحر' : '🌊 Ocean Waves' },
                      { id: 'focus432' as const, label: '✨ 432Hz' },
                    ]
                  ).map((snd) => {
                    const active = soundKind === snd.id;
                    return (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => {
                          const next = active ? 'off' : snd.id;
                          focusAudioEngine.play(next);
                          setSoundKind(next);
                        }}
                        className={`px-2 py-2 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                        }`}
                      >
                        {snd.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Volume2 className={`w-4 h-4 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={soundVol}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSoundVol(v);
                    focusAudioEngine.setVolume(v / 100);
                  }}
                  className="flex-1 accent-sky-500 cursor-pointer"
                />
                <span className="text-[11px] font-mono w-9 text-left tabular-nums">{soundVol}%</span>
              </div>

              <div
                className={`flex items-center justify-between pt-2 border-t text-xs ${
                  isDark ? 'border-white/10 text-slate-200' : 'border-slate-300/60 text-slate-800'
                }`}
              >
                <span className="font-bold">{isAr ? 'أصوات تفاعلية للنقرات والتبويبات' : 'Interactive UI Click & Tab Sounds'}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !uiSoundsOn;
                    focusAudioEngine.setUiSoundsEnabled(next);
                    setUiSoundsOn(next);
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                    uiSoundsOn
                      ? 'bg-indigo-600 text-white'
                      : isDark
                      ? 'bg-white/10 text-slate-300'
                      : 'bg-slate-900/5 border border-slate-300 text-slate-700'
                  }`}
                >
                  {uiSoundsOn ? (isAr ? 'مفعّل ✓' : 'ON ✓') : isAr ? 'معطّل' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Pomodoro Timer */}
            <div className="astravex-app-panel p-3.5 rounded-xl space-y-3 text-center">
              <div className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {isAr ? 'مؤقت بومودورو للدراسة والعمل' : 'Pomodoro Focus Timer'}
              </div>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-sky-600 dark:text-sky-400">
                {formatTimer(pomodoroSec)}
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPomodoroRunning((r) => !r)}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer ${
                    pomodoroRunning ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {pomodoroRunning ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>
                    {pomodoroRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'ابدأ 25 دقيقة' : 'Start 25 min'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPomodoroRunning(false);
                    setPomodoroSec(25 * 60);
                  }}
                  className="astravex-app-card p-2 rounded-lg cursor-pointer"
                  title={isAr ? 'إعادة ضبط' : 'Reset'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'limiter' && (
          <div className="space-y-3.5">
            {/* Astravex Rocket Speed Engine */}
            <div
              className={`astravex-app-panel p-3 rounded-xl space-y-2.5 ${
                isDark ? 'border-sky-500/30' : 'border-sky-400/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold flex items-center gap-1.5 text-sky-700 dark:text-sky-400">
                  <Rocket className="w-4 h-4 vortex-rocket-pulse" />
                  <span>{isAr ? 'محرك الصاروخ (Rocket Speed)' : 'Rocket Speed Engine'}</span>
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-500/15 text-emerald-800'}`}>
                  HTTP/3 · Brotli
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="astravex-app-card p-2 rounded-lg">
                  <div className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                    {isAr ? 'جلب مسبق بالماوس' : 'Hover Prefetched'}
                  </div>
                  <div className="font-mono font-extrabold text-sky-700 dark:text-sky-400 tabular-nums">
                    {rocketStats.prefetchedUrls} {isAr ? 'صفحات' : 'pages'}
                  </div>
                </div>
                <div className="astravex-app-card p-2 rounded-lg">
                  <div className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                    {isAr ? 'كاش القرص (CSS/JS/Img)' : 'Disk Cache (Assets)'}
                  </div>
                  <div className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {rocketStats.diskCacheEntries} {isAr ? 'ملف' : 'files'}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {(
                  [
                    { key: 'diskCache' as const, label: isAr ? 'التخزين المؤقت على القرص (7 أيام)' : '7-Day Persistent Disk Cache' },
                    { key: 'hoverPrefetch' as const, label: isAr ? 'الجلب المسبق عند تمرير الماوس' : 'Hover Link Prefetching' },
                    { key: 'compression' as const, label: isAr ? 'ضغط Brotli (br) & Gzip' : 'Brotli (br) & Gzip Compression' },
                    { key: 'deferJs' as const, label: isAr ? 'تأجيل JS + التحميل الكسول للصور' : 'Defer Heavy JS & Lazy Images' },
                    { key: 'gpuEffects' as const, label: isAr ? 'مؤثرات GPU السريعة (60fps)' : 'GPU Composited FX (60fps)' },
                  ]
                ).map((item) => {
                  const enabled = rocketCfg[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const patch: Partial<RocketPerformanceConfig> = { [item.key]: !enabled };
                        if (item.key === 'deferJs') patch.lazyMedia = !enabled;
                        const next = updateRocketConfig(patch);
                        setRocketCfg(next);
                        onNotify(`${item.label}: ${next[item.key] ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'معطّل' : 'OFF'}`);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border flex items-center justify-between text-[11px] font-bold cursor-pointer transition-colors ${
                        enabled
                          ? isDark
                            ? 'bg-sky-500/12 border-sky-400/35 text-slate-100'
                            : 'bg-sky-500/12 border-sky-500/35 text-slate-900'
                          : 'astravex-app-card opacity-75'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className={enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>
                        {enabled ? 'ON ✓' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  void clearRocketDiskCache().then(() => {
                    void getRocketStatsSnapshot().then(setRocketStats);
                    onNotify(isAr ? 'تم مسح كاش القرص وإعادة تهيئته ✓' : 'Disk cache cleared & reset ✓');
                  });
                }}
                className={`astravex-app-card w-full py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                {isAr ? 'تفريغ وتحديث كاش القرص' : 'Clear & Refresh Disk Cache'}
              </button>

              {onTogglePerfMonitor && (
                <button
                  type="button"
                  onClick={onTogglePerfMonitor}
                  className={`w-full py-2 px-3 rounded-lg text-[11px] font-bold border flex items-center justify-between cursor-pointer transition-colors ${
                    perfMonitorOpen
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : isDark
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" />
                    <span>{isAr ? 'لوحة أداء محرك WebCore الحية (RAM/DOM/GPU)' : 'WebCore Live Performance Dashboard'}</span>
                  </span>
                  <span className="font-mono text-[10px]">
                    {perfMonitorOpen ? (isAr ? 'مفتوحة' : 'OPEN') : (isAr ? 'تشغيل' : 'LAUNCH')}
                  </span>
                </button>
              )}
            </div>

            {/* Auto Site-Refresh Engine */}
            {onChangeAutoRefreshSec && (
              <div className="astravex-app-panel p-3 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${autoRefreshSec > 0 ? 'animate-spin' : ''}`} />
                    <span>{isAr ? 'تحديث المواقع تلقائياً' : 'Auto Site Refresh'}</span>
                  </span>
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    {autoRefreshSec > 0 ? (isAr ? `كل ${autoRefreshSec}ث` : `Every ${autoRefreshSec}s`) : isAr ? 'إيقاف' : 'Off'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                  {[0, 10, 30, 60].map((secVal) => (
                    <button
                      key={`pt-ar-${secVal}`}
                      type="button"
                      onClick={() => onChangeAutoRefreshSec(secVal)}
                      className={`py-1.5 rounded-lg font-bold border cursor-pointer transition-colors ${
                        autoRefreshSec === secVal
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-800'}`
                      }`}
                    >
                      {secVal === 0 ? (isAr ? 'إيقاف' : 'Off') : `${secVal}s`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="astravex-app-panel p-3 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{isAr ? 'توفير الذاكرة والرام (RAM)' : 'RAM & Memory Saver'}</span>
                <span className="text-sky-700 dark:text-sky-400">{memorySaverMode}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                {(
                  [
                    { id: 'off' as const, label: isAr ? 'مفتوح' : 'Off' },
                    { id: 'balanced' as const, label: isAr ? 'متوازن' : 'Balanced' },
                    { id: 'maximum' as const, label: isAr ? 'أقصى توفير' : 'Maximum' },
                  ]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeMemorySaverMode(m.id)}
                    className={`py-1.5 rounded-lg font-bold border cursor-pointer ${
                      memorySaverMode === m.id
                        ? 'bg-sky-600 border-sky-400 text-white'
                        : `astravex-app-card ${isDark ? 'text-slate-300' : 'text-slate-800'}`
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onSleepIdleTabs}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MoonStar className="w-3.5 h-3.5" />
                <span>{isAr ? 'تنويم التبويبات الخاملة الآن' : 'Sleep Idle Tabs Now'}</span>
              </button>
            </div>

            <div className="astravex-app-panel p-3 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{isAr ? 'محدد سرعة التنزيلات' : 'Download Speed Limiter'}</span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {downloadSpeedLimitKbps === 0 ? (isAr ? 'غير محدود' : 'Unlimited') : `${downloadSpeedLimitKbps} KB/s`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10240}
                step={256}
                value={downloadSpeedLimitKbps}
                onChange={(e) => onChangeDownloadSpeedLimit(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-2">

              {onToggleSmartPerformance && (
                <button
                  type="button"
                  onClick={onToggleSmartPerformance}
                  className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
                    smartPerformance
                      ? isDark
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800'
                      : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{isAr ? 'الأداء الذكي (Smart Performance)' : 'Smart Performance Auto-Tune'}</span>
                  </span>
                  <span>{smartPerformance ? (isAr ? 'مفعّل ✓' : 'ON ✓') : isAr ? 'معطّل' : 'OFF'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleLowPowerMotion}
                className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between text-xs font-bold cursor-pointer ${
                  lowPowerMotion
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800'
                    : `astravex-app-card ${isDark ? 'text-slate-200' : 'text-slate-800'}`
                }`}
              >
                <span>{isAr ? 'وضع السرعة الخفيفة (بدون تأثيرات)' : 'Lightweight Motion Mode (Fast)'}</span>
                <span>{lowPowerMotion ? (isAr ? 'مفعّل ✓' : 'ON ✓') : isAr ? 'معطّل' : 'OFF'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCaptureScreenshot}
                  className="py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isAr ? 'لقطة شاشة' : 'Screenshot'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSavePage}
                  className="py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ الصفحة' : 'Save Page'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'qr' && (
          <div className="space-y-3 text-center">
            <div className="text-xs font-bold">
              {isAr ? 'مشاركة أي رابط فوراً عبر رمز QR (بدون إنترنت)' : 'Instant Offline QR Code Share'}
            </div>
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              dir="ltr"
              placeholder="https://..."
              className={`astravex-app-input w-full rounded-xl px-3 py-2 text-xs outline-none ${
                isDark
                  ? 'text-slate-100'
                  : 'text-slate-900'
              }`}
            />
            {qrSvg && (
              <div
                data-ax-keep-color="1"
                className="inline-block p-3 bg-white rounded-2xl border border-slate-200 shadow-sm"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleDownloadQrSvg}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحميل رمز QR' : 'Download QR SVG'}</span>
              </button>
              {activeUrl && (
                <button
                  type="button"
                  onClick={() => setQrInput(activeUrl)}
                  className="astravex-app-card px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'رابط التبويب' : 'Tab URL'}
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'snippets' && (
          <div className="space-y-3">
            <div className="astravex-app-panel p-3 rounded-xl space-y-2">
              <input
                type="text"
                value={newSnippetTitle}
                onChange={(e) => setNewSnippetTitle(e.target.value)}
                placeholder={isAr ? 'عنوان الاختصار (مثل: إيميلي أو كود مهم)' : 'Snippet title (e.g., Email or code)'}
                className={`astravex-app-input w-full rounded-lg px-2.5 py-1.5 text-xs outline-none ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              />
              <textarea
                value={newSnippetBody}
                onChange={(e) => setNewSnippetBody(e.target.value)}
                placeholder={isAr ? 'النص أو الرابط المحفوظ...' : 'Saved text or link...'}
                rows={2}
                className={`astravex-app-input w-full rounded-lg px-2.5 py-1.5 text-xs outline-none resize-none ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSnippetBody.trim()) return;
                  setSnippets((prev) => [
                    {
                      id: `sn-${Date.now()}`,
                      title: newSnippetTitle.trim() || (isAr ? 'مقتطف محفوظ' : 'Saved Snippet'),
                      content: newSnippetBody.trim(),
                    },
                    ...prev,
                  ]);
                  setNewSnippetTitle('');
                  setNewSnippetBody('');
                }}
                className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ في الحافظة الذكية' : 'Save to Clipboard Vault'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {snippets.map((sn) => (
                <div
                  key={sn.id}
                  className="astravex-app-card p-2.5 rounded-xl space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{sn.title}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(sn.content).catch(() => {});
                          setCopiedSnippetId(sn.id);
                          setTimeout(() => setCopiedSnippetId(null), 1500);
                        }}
                        className="p-1 rounded hover:bg-slate-500/15 text-sky-600 dark:text-sky-400 cursor-pointer"
                        title={isAr ? 'نسخ' : 'Copy'}
                      >
                        {copiedSnippetId === sn.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSnippets((prev) => prev.filter((x) => x.id !== sn.id))}
                        className="p-1 rounded hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 cursor-pointer"
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className={`text-[11px] break-words line-clamp-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {sn.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
