import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  Film,
  Gamepad2,
  Gauge,
  Globe,
  HardDrive,
  Layers,
  Minimize2,
  Moon,
  Network,
  Puzzle,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  AstravexEngineConfig,
  BrowserPlugin,
  DownloadItem,
  HardwareDiagnosticInfo,
  Tab,
  VortexMemorySaverMode,
  VortexVpnRegion,
  VortexVpnTier,
  WebCorePerformanceTelemetry,
} from '../types';
import { getLanguageDir } from '../lib/i18n';
import { detectNativeBridgeRuntime } from '../lib/browserBridge';

export interface SystemConsumptionDrawerState {
  isDark: boolean;
  language: AppLanguage;
  openTabs: number;
  sleepingTabs: number;
  activeServicesCount: number;
  ramPct: number;
  heapDisplayMb: number;
  deviceRamGb: number;
  cpuCores: number;
  fps: number;
  frameMs: number;
  gpuLayers: number;
  gpuLabel: string;
  storageType: string;
  storageUsedMb: number;
  storageQuotaGb: number;
  domNodes: number;
  resourceCount: number;
  effectiveIsOnline: boolean;
  activeDownloadsCount: number;
  pausedDownloadsCount: number;
  completedDownloadsCount: number;
  downloadSpeedKbps: number;
  downlinkMbps: number | null;
  effectiveType: string | null;
  downloadSpeedLimitKbps: number;
  engineFamily: string;
  gpuCompositor: boolean;
  dnsOverHttps: boolean;
  shieldEnabled: boolean;
  blockedCount: number;
  vpnEnabled: boolean;
  vpnRegion: VortexVpnRegion;
  vpnTier: VortexVpnTier;
  assistantOpen: boolean;
  enabledPluginsCount: number;
  installedPluginsCount: number;
  memorySaverMode: VortexMemorySaverMode;
  smartPerformance: boolean;
  gameMode: boolean;
  lowPowerMotion: boolean;
}

export const SystemConsumptionDrawerPanel: React.FC<{
  state: SystemConsumptionDrawerState;
  embedded?: boolean;
  trimming?: boolean;
  onAction: (command: string, ...args: unknown[]) => void;
  onClose: () => void;
}> = ({ state, embedded = false, trimming = false, onAction, onClose }) => {
  const { isDark, language } = state;
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);

  const fpsColorClass =
    state.fps >= 50
      ? isDark
        ? 'text-emerald-300'
        : 'text-emerald-700'
      : state.fps >= 30
      ? isDark
        ? 'text-amber-300'
        : 'text-amber-700'
      : isDark
      ? 'text-rose-300'
      : 'text-rose-700';

  const ramBarColor =
    state.ramPct >= 80
      ? 'bg-rose-500'
      : state.ramPct >= 55
      ? 'bg-amber-500'
      : 'bg-sky-500';

  return (
    <div
      dir={dir}
      className={
        embedded
          ? `w-full max-h-[82vh] overflow-y-auto p-3.5 space-y-3 ${
              isDark ? 'bg-[#091124] text-slate-100' : 'bg-white text-slate-900'
            }`
          : `vortex-glass-popover ax-drawer-rise fixed bottom-9 ${
              isAr ? 'left-2.5 sm:left-3' : 'right-2.5 sm:right-3'
            } z-[105] w-[min(95vw,700px)] max-h-[min(78vh,620px)] overflow-y-auto rounded-2xl border shadow-2xl p-3.5 space-y-3 ${
              isDark
                ? 'border-indigo-400/35 bg-[#091124]/95 text-slate-100 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)]'
                : 'border-slate-300/90 bg-white/95 text-slate-900 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]'
            }`
      }
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 pb-2.5 border-b ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
            }`}
          >
            <Activity className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">
              {isAr ? 'استهلاك النظام وجميع خدمات Astravex' : 'System Consumption & All Astravex Services'}
            </div>
            <div className="text-[10px] opacity-70 truncate">
              {isAr
                ? `مباشر • ${state.openTabs} تبويب (${state.sleepingTabs} نائم) • ${state.activeServicesCount}/8 خدمات نشطة`
                : `Live • ${state.openTabs} tabs (${state.sleepingTabs} sleeping) • ${state.activeServicesCount}/8 active services`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onAction('trimRam')}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              isDark
                ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
            }`}
            title={isAr ? 'تفريغ الذاكرة غير المستخدمة' : 'Trim unused memory'}
          >
            <Trash2 className={`w-3 h-3 ${trimming ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تنظيف الرام' : 'Trim RAM'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg cursor-pointer transition-colors ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-200 text-slate-600'
            }`}
            title={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Section 1: Hardware & System Resource Consumption */}
      <div>
        <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-65 mb-1.5 px-0.5">
          {isAr ? 'استهلاك الموارد والعتاد' : 'Hardware & Resource Consumption'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div
            className={`rounded-xl border p-2.5 ${
              isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold opacity-75 mb-1">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-sky-400" />
                {isAr ? 'الذاكرة RAM' : 'Memory'}
              </span>
              <span className="tabular-nums">{state.ramPct}%</span>
            </div>
            <div className="text-sm font-black tabular-nums leading-tight">
              {state.heapDisplayMb} <span className="text-[10px] font-semibold opacity-70">MB</span>
            </div>
            <div className={`w-full h-1.5 rounded-full mt-1.5 overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <div className={`h-full rounded-full transition-all ${ramBarColor}`} style={{ width: `${state.ramPct}%` }} />
            </div>
            <div className="text-[9.5px] opacity-65 mt-1 truncate tabular-nums">
              {isAr
                ? `الجهاز: ${state.deviceRamGb} GB • ${state.openTabs} تبويب`
                : `Device: ${state.deviceRamGb} GB • ${state.openTabs} tabs`}
            </div>
          </div>

          <div
            className={`rounded-xl border p-2.5 ${
              isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold opacity-75 mb-1">
              <span className="flex items-center gap-1">
                <Cpu className="w-3 h-3 text-violet-400" />
                {isAr ? 'المعالج و FPS' : 'CPU & FPS'}
              </span>
              <span className={`tabular-nums font-extrabold ${fpsColorClass}`}>{state.fps} FPS</span>
            </div>
            <div className="text-sm font-black tabular-nums leading-tight">
              {state.cpuCores} <span className="text-[10px] font-semibold opacity-70">{isAr ? 'أنوية' : 'Cores'}</span>
            </div>
            <div className="text-[9.5px] opacity-70 mt-1 tabular-nums">
              {state.frameMs} ms/frame • {state.gpuLayers} {isAr ? 'طبقات GPU' : 'GPU layers'}
            </div>
            <div className="text-[9.5px] opacity-60 mt-0.5 truncate">{state.gpuLabel}</div>
          </div>

          <div
            className={`rounded-xl border p-2.5 ${
              isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold opacity-75 mb-1">
              <span className="flex items-center gap-1">
                <HardDrive className="w-3 h-3 text-amber-400" />
                {isAr ? 'التخزين والكاش' : 'Storage & Cache'}
              </span>
              <span className="text-[9.5px] opacity-75">{state.storageType}</span>
            </div>
            <div className="text-sm font-black tabular-nums leading-tight">
              {state.storageUsedMb} <span className="text-[10px] font-semibold opacity-70">MB</span>
            </div>
            <div className="text-[9.5px] opacity-70 mt-1 tabular-nums">
              {state.storageQuotaGb > 0
                ? `${isAr ? 'المتاح:' : 'Quota:'} ${state.storageQuotaGb} GB`
                : isAr
                ? 'مكتبة الفيديو والكاش'
                : 'Offline videos & cache'}
            </div>
            <div className="text-[9.5px] opacity-60 mt-0.5 truncate tabular-nums">
              DOM: {state.domNodes || '—'} • {state.resourceCount} {isAr ? 'ملف' : 'res'}
            </div>
          </div>

          <div
            className={`rounded-xl border p-2.5 ${
              isDark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold opacity-75 mb-1">
              <span className="flex items-center gap-1">
                <Network className="w-3 h-3 text-emerald-400" />
                {isAr ? 'الشبكة والسرعة' : 'Network'}
              </span>
              <span className={state.effectiveIsOnline ? 'text-emerald-400' : 'text-rose-400'}>
                {state.effectiveIsOnline ? (isAr ? 'متصل' : 'Online') : isAr ? 'منقطع' : 'Offline'}
              </span>
            </div>
            <div className="text-sm font-black tabular-nums leading-tight">
              {state.activeDownloadsCount > 0
                ? `${state.downloadSpeedKbps} KB/s`
                : state.downlinkMbps !== null
                ? `${state.downlinkMbps} Mbps`
                : state.effectiveIsOnline
                ? 'Ready'
                : '0 KB/s'}
            </div>
            <div className="text-[9.5px] opacity-70 mt-1 truncate">
              {state.effectiveType ? `${state.effectiveType.toUpperCase()} • ` : ''}
              {state.downloadSpeedLimitKbps > 0
                ? `${isAr ? 'حد السرعة:' : 'Cap:'} ${state.downloadSpeedLimitKbps} KB/s`
                : isAr
                ? 'سرعة غير محدودة'
                : 'Unlimited speed'}
            </div>
            <div className="text-[9.5px] opacity-60 mt-0.5 truncate tabular-nums">
              {isAr
                ? `نشط: ${state.activeDownloadsCount} • مكتمل: ${state.completedDownloadsCount}`
                : `Active: ${state.activeDownloadsCount} • Done: ${state.completedDownloadsCount}`}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: All Astravex Services */}
      <div>
        <div className="text-[10px] font-extrabold uppercase tracking-wider opacity-65 mb-1.5 px-0.5">
          {isAr ? 'جميع خدمات Astravex وحالتها واستهلاكها' : 'All Astravex Services & Live State'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'محرك WebCore الخاص' : 'WebCore Browser Engine'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate">
                  {state.engineFamily.toUpperCase()} • {state.gpuCompositor ? 'GPU ON' : 'CPU'} • {state.gpuLayers}{' '}
                  {isAr ? 'طبقات' : 'layers'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('openPerfMonitor');
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                isDark ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30' : 'bg-sky-100 text-sky-800 hover:bg-sky-200'
              }`}
            >
              {isAr ? 'التفاصيل' : 'Monitor'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {state.shieldEnabled ? (
                <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'درع الحماية وحظر التتبع' : 'AdShield & Tracker Guard'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate tabular-nums">
                  {isAr ? `تم حظر ${state.blockedCount} عنصر متتبع/إعلان` : `Blocked ${state.blockedCount} trackers & ads`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAction('toggleShield')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                state.shieldEnabled
                  ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-400 hover:bg-rose-500/30'
              }`}
            >
              {state.shieldEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'متوقف' : 'OFF'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Globe className={`w-4 h-4 shrink-0 ${state.vpnEnabled ? 'text-indigo-400' : 'text-slate-400'}`} />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'خدمة Astravex VPN' : 'Astravex VPN & DoH'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate">
                  {state.vpnEnabled
                    ? `${state.vpnRegion.toUpperCase()} (${state.vpnTier}) • ${state.dnsOverHttps ? 'DoH ON' : 'Direct'}`
                    : isAr
                    ? 'اتصال مباشر بدون نفق VPN'
                    : 'Direct connection (VPN idle)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAction('toggleVpn')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                state.vpnEnabled
                  ? 'bg-indigo-500/25 text-indigo-300 hover:bg-indigo-500/35'
                  : isDark
                  ? 'bg-white/10 text-slate-300 hover:bg-white/15'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {state.vpnEnabled ? (isAr ? 'متصل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Bot className={`w-4 h-4 shrink-0 ${state.assistantOpen ? 'text-violet-400' : 'text-sky-400'}`} />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'مساعد Astravex AI الذكي' : 'Astravex AI Assistant'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate">
                  {state.assistantOpen
                    ? isAr
                      ? 'مفتوح ونشط الآن'
                      : 'Active in sidebar'
                    : isAr
                    ? 'جاهز عند الطلب (0 MB خامل)'
                    : 'Standby (0 MB idle)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('toggleAssistant');
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                state.assistantOpen
                  ? 'bg-violet-500/25 text-violet-300 hover:bg-violet-500/35'
                  : isDark
                  ? 'bg-white/10 text-slate-200 hover:bg-white/15'
                  : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              {state.assistantOpen ? (isAr ? 'مفتوح' : 'Open') : isAr ? 'فتح' : 'Launch'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-4 h-4 text-rose-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'مكتبة الفيديو والأوفلاين' : 'Offline & 4K Video Library'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate tabular-nums">
                  {isAr
                    ? `المساحة المستخدمة: ${state.storageUsedMb} MB (أوفلاين جاهز)`
                    : `Local storage used: ${state.storageUsedMb} MB`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('openRoute', 'astravex://videos');
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                isDark ? 'bg-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              {isAr ? 'فتح' : 'Open'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Download className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'خدمة التحميلات ومحدد السرعة' : 'Downloads & Bandwidth'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate tabular-nums">
                  {state.activeDownloadsCount > 0
                    ? `${state.activeDownloadsCount} ${isAr ? 'جاري' : 'active'} • ${state.downloadSpeedKbps} KB/s`
                    : `${state.completedDownloadsCount} ${isAr ? 'مكتمل' : 'completed'} • ${state.pausedDownloadsCount} ${isAr ? 'متوقف' : 'paused'}`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('openRoute', 'astravex://downloads');
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                isDark ? 'bg-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              {isAr ? 'إدارة' : 'Manage'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Puzzle className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'الإضافات والملحقات' : 'Extensions & Add-ons'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate tabular-nums">
                  {isAr
                    ? `${state.enabledPluginsCount} مفعّلة من أصل ${state.installedPluginsCount}`
                    : `${state.enabledPluginsCount} active / ${state.installedPluginsCount} installed`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction('openRoute', 'astravex://plugins');
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                isDark ? 'bg-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              {isAr ? 'عرض' : 'View'}
            </button>
          </div>

          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
              isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">
                  {isAr ? 'أوضاع الأداء والطاقة' : 'Performance & Power Modes'}
                </div>
                <div className="text-[9.5px] opacity-65 truncate">
                  {isAr ? `حفظ الذاكرة: ${state.memorySaverMode}` : `Saver: ${state.memorySaverMode}`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onAction('toggleSmartPerformance')}
                title={isAr ? 'الأداء الذكي' : 'Smart Performance'}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-bold cursor-pointer ${
                  state.smartPerformance
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : isDark
                    ? 'bg-white/10 text-slate-400'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Zap className="w-3 h-3 inline" />
              </button>
              <button
                type="button"
                onClick={() => onAction('toggleGameMode')}
                title={isAr ? 'وضع الألعاب' : 'Game Mode'}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-bold cursor-pointer ${
                  state.gameMode
                    ? 'bg-violet-500/25 text-violet-300'
                    : isDark
                    ? 'bg-white/10 text-slate-400'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Gamepad2 className="w-3 h-3 inline" />
              </button>
              <button
                type="button"
                onClick={() => onAction('toggleLowPowerMotion')}
                title={isAr ? 'توفير الطاقة والحركة' : 'Low Power Motion'}
                className={`px-1.5 py-1 rounded-lg text-[9.5px] font-bold cursor-pointer ${
                  state.lowPowerMotion
                    ? 'bg-amber-500/25 text-amber-300'
                    : isDark
                    ? 'bg-white/10 text-slate-400'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Moon className="w-3 h-3 inline" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Quick Actions */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction('trimAndSleep')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30' : 'bg-sky-100 text-sky-800 hover:bg-sky-200'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>{isAr ? 'تنظيف الرام وتنويم التبويبات الخاملة' : 'Trim RAM & Sleep Idle Tabs'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAction('openPerfMonitor');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark ? 'bg-white/10 text-slate-200 hover:bg-white/15' : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isAr ? 'مراقب WebCore الكامل' : 'Full WebCore Monitor'}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose();
            onAction('collapseBar');
          }}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
            isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
          }`}
        >
          <Minimize2 className="w-3 h-3" />
          <span>{isAr ? 'تصغير الشريط' : 'Collapse Bar'}</span>
        </button>
      </div>
    </div>
  );
};

interface SystemConsumptionBarProps {
  isDark: boolean;
  language: AppLanguage;
  tabs: Tab[];
  activeTab: Tab;
  hardwareInfo: HardwareDiagnosticInfo | null;
  engineConfig: AstravexEngineConfig;
  telemetry: WebCorePerformanceTelemetry | null;
  liveFps: number;
  blockedCount: number;
  shieldEnabled: boolean;
  onToggleShield: () => void;
  vpnEnabled: boolean;
  vpnRegion: VortexVpnRegion;
  vpnTier: VortexVpnTier;
  onToggleVpn: () => void;
  downloads: DownloadItem[];
  downloadSpeedLimitKbps: number;
  plugins: BrowserPlugin[];
  smartPerformance: boolean;
  onToggleSmartPerformance: () => void;
  gameMode: boolean;
  onToggleGameMode: () => void;
  lowPowerMotion: boolean;
  onToggleLowPowerMotion: () => void;
  memorySaverMode: VortexMemorySaverMode;
  effectiveIsOnline: boolean;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
  onSleepIdleTabs: () => void;
  onTrimMemory: () => void;
  onOpenPerfMonitor: () => void;
  onOpenRoute: (url: string) => void;
  onExpandedChange?: (expanded: boolean) => void;
}

interface LiveSystemMetrics {
  heapUsedMb: number;
  heapTotalMb: number;
  heapLimitMb: number;
  storageUsedMb: number;
  storageQuotaGb: number;
  fps: number;
  frameMs: number;
  downlinkMbps: number | null;
  effectiveType: string | null;
  domNodes: number;
  resourceCount: number;
  gpuLayers: number;
}

const COLLAPSED_STORAGE_KEY = 'astravex_consumption_bar_collapsed_v1';

export const SystemConsumptionBar: React.FC<SystemConsumptionBarProps> = ({
  isDark,
  language,
  tabs,
  activeTab,
  hardwareInfo,
  engineConfig,
  telemetry,
  liveFps,
  blockedCount,
  shieldEnabled,
  onToggleShield,
  vpnEnabled,
  vpnRegion,
  vpnTier,
  onToggleVpn,
  downloads,
  downloadSpeedLimitKbps,
  plugins,
  smartPerformance,
  onToggleSmartPerformance,
  gameMode,
  onToggleGameMode,
  lowPowerMotion,
  onToggleLowPowerMotion,
  memorySaverMode,
  effectiveIsOnline,
  assistantOpen,
  onToggleAssistant,
  onSleepIdleTabs,
  onTrimMemory,
  onOpenPerfMonitor,
  onOpenRoute,
  onExpandedChange,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [trimming, setTrimming] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const isNativeWebView = detectNativeBridgeRuntime() === 'webview2' && activeTab.mode === 'web';
  const isNativeWebViewRef = useRef(isNativeWebView);
  isNativeWebViewRef.current = isNativeWebView;
  const nativeConsumptionOpenRef = useRef(false);
  const lastNativeClosedAtRef = useRef(0);

  const [metrics, setMetrics] = useState<LiveSystemMetrics>({
    heapUsedMb: 0,
    heapTotalMb: 0,
    heapLimitMb: 0,
    storageUsedMb: 0,
    storageQuotaGb: 0,
    fps: 60,
    frameMs: 16.6,
    downlinkMbps: null,
    effectiveType: null,
    domNodes: 0,
    resourceCount: 0,
    gpuLayers: 0,
  });

  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {}
  }, [collapsed]);

  // Close inline drawer on Escape or click outside (skipped when hosted inside native PopupOverlayForm)
  useEffect(() => {
    if (!expanded || isNativeWebView) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (toggleBtnRef.current?.contains(target)) return;
      setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [expanded, isNativeWebView]);

  // Lightweight live sampler (RAM, Storage Quota, FPS, Network)
  useEffect(() => {
    if (collapsed && !expanded) return;

    let rafId = 0;
    let frames = 0;
    let lastWindowAt = performance.now();
    let lastStorageAt = 0;
    let cachedStorageMb = 0;
    let cachedQuotaGb = 0;
    let disposed = false;

    const sampleSnapshot = async (measuredFps: number, measuredFrameMs: number) => {
      if (disposed) return;

      const perf = window.performance as Performance & {
        memory?: {
          usedJSHeapSize?: number;
          totalJSHeapSize?: number;
          jsHeapSizeLimit?: number;
        };
      };

      const telHeapUsed = telemetry?.memory.jsHeapUsedBytes
        ? telemetry.memory.jsHeapUsedBytes / (1024 * 1024)
        : 0;
      const telHeapTotal = telemetry?.memory.jsHeapTotalBytes
        ? telemetry.memory.jsHeapTotalBytes / (1024 * 1024)
        : 0;
      const telHeapLimit = telemetry?.memory.jsHeapLimitBytes
        ? telemetry.memory.jsHeapLimitBytes / (1024 * 1024)
        : 0;

      const hostHeapUsed = perf?.memory?.usedJSHeapSize
        ? perf.memory.usedJSHeapSize / (1024 * 1024)
        : 0;
      const hostHeapTotal = perf?.memory?.totalJSHeapSize
        ? perf.memory.totalJSHeapSize / (1024 * 1024)
        : 0;
      const hostHeapLimit = perf?.memory?.jsHeapSizeLimit
        ? perf.memory.jsHeapSizeLimit / (1024 * 1024)
        : 0;

      const heapUsedMb = Math.round((hostHeapUsed + telHeapUsed) * 10) / 10;
      const heapTotalMb = Math.round((hostHeapTotal + telHeapTotal) * 10) / 10;
      const heapLimitMb = Math.round(Math.max(hostHeapLimit, telHeapLimit));

      const now = Date.now();
      if (now - lastStorageAt > 4500 && navigator.storage?.estimate) {
        lastStorageAt = now;
        try {
          const est = await navigator.storage.estimate();
          if (typeof est.usage === 'number') {
            cachedStorageMb = Math.round((est.usage / (1024 * 1024)) * 10) / 10;
          }
          if (typeof est.quota === 'number') {
            cachedQuotaGb = Math.round((est.quota / (1024 * 1024 * 1024)) * 10) / 10;
          }
        } catch {}
      }

      const navConn = (navigator as Navigator & {
        connection?: { downlink?: number; effectiveType?: string };
      }).connection;

      const domNodes = telemetry?.dom.nodes || (expanded ? document.getElementsByTagName('*').length : 0);
      const resourceCount =
        telemetry?.memory.resourceEntries ||
        (expanded ? window.performance.getEntriesByType?.('resource')?.length || 0 : 0);
      const gpuLayers =
        telemetry?.gpu.gpuLayersEstimate ||
        Math.max(2, Math.round(tabs.filter((t) => !t.isSleeping).length * 2.5));

      if (!disposed) {
        setMetrics({
          heapUsedMb,
          heapTotalMb,
          heapLimitMb,
          storageUsedMb: cachedStorageMb,
          storageQuotaGb: cachedQuotaGb,
          fps: liveFps > 0 ? liveFps : measuredFps,
          frameMs: measuredFrameMs,
          downlinkMbps: typeof navConn?.downlink === 'number' ? navConn.downlink : null,
          effectiveType: typeof navConn?.effectiveType === 'string' ? navConn.effectiveType : null,
          domNodes,
          resourceCount,
          gpuLayers,
        });
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      frames += 1;
      const elapsed = now - lastWindowAt;
      if (elapsed >= 1200) {
        if (document.visibilityState === 'visible') {
          const measuredFps = Math.max(1, Math.min(240, Math.round((frames * 1000) / elapsed)));
          const measuredFrameMs = Math.round((elapsed / Math.max(1, frames)) * 10) / 10;
          void sampleSnapshot(measuredFps, measuredFrameMs);
        }
        frames = 0;
        lastWindowAt = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    void sampleSnapshot(liveFps > 0 ? liveFps : 60, 16.6);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [collapsed, expanded, liveFps, telemetry, tabs]);

  const stats = useMemo(() => {
    const openTabs = tabs.length;
    const sleepingTabs = tabs.filter((t) => t.isSleeping).length;
    const webTabs = tabs.filter((t) => t.mode === 'web').length;
    const audioTabs = tabs.filter((t) => t.hasAudio || t.isMuted).length;

    const activeDownloads = downloads.filter((d) => d.status === 'downloading');
    const pausedDownloads = downloads.filter((d) => d.status === 'paused');
    const completedDownloads = downloads.filter((d) => d.status === 'completed');
    const downloadSpeedKbps = activeDownloads.reduce(
      (acc, item) => acc + Math.max(0, Number(item.currentSpeedKbps || 0)),
      0
    );

    const installedPlugins = plugins.filter((p) => p.installed);
    const enabledPlugins = installedPlugins.filter((p) => p.enabled);

    const cpuCores =
      hardwareInfo?.cpuCores ||
      (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 4) ||
      4;
    const deviceRamGb =
      hardwareInfo?.memoryGb ||
      (typeof navigator !== 'undefined' ? Number((navigator as any).deviceMemory || 0) : 0) ||
      8;

    const estimatedTabFootprintMb = Math.max(
      48,
      Math.round(
        metrics.heapUsedMb > 0
          ? metrics.heapUsedMb + Math.max(0, webTabs - 1) * 34
          : openTabs * 38 + (activeTab.mode === 'web' ? 64 : 18)
      )
    );
    const heapBaseMb = metrics.heapUsedMb > 0 ? metrics.heapUsedMb : estimatedTabFootprintMb;
    const ramPct = Math.min(
      100,
      Math.max(
        6,
        Math.round(
          metrics.heapLimitMb > 0
            ? (heapBaseMb / metrics.heapLimitMb) * 100
            : (estimatedTabFootprintMb / (deviceRamGb * 1024)) * 100
        )
      )
    );

    const activeServicesCount = [
      true, // WebCore always active
      shieldEnabled,
      vpnEnabled,
      assistantOpen,
      activeDownloads.length > 0,
      enabledPlugins.length > 0,
      smartPerformance,
      gameMode,
    ].filter(Boolean).length;

    return {
      openTabs,
      sleepingTabs,
      webTabs,
      audioTabs,
      activeDownloadsCount: activeDownloads.length,
      pausedDownloadsCount: pausedDownloads.length,
      completedDownloadsCount: completedDownloads.length,
      downloadSpeedKbps,
      installedPluginsCount: installedPlugins.length,
      enabledPluginsCount: enabledPlugins.length,
      cpuCores,
      deviceRamGb,
      heapDisplayMb: metrics.heapUsedMb > 0 ? Math.round(metrics.heapUsedMb) : estimatedTabFootprintMb,
      heapLimitDisplayMb: metrics.heapLimitMb > 0 ? metrics.heapLimitMb : deviceRamGb * 1024,
      ramPct,
      activeServicesCount,
    };
  }, [
    tabs,
    downloads,
    plugins,
    hardwareInfo,
    metrics.heapUsedMb,
    metrics.heapLimitMb,
    activeTab.mode,
    shieldEnabled,
    vpnEnabled,
    assistantOpen,
    smartPerformance,
    gameMode,
  ]);

  const handleTrimNow = () => {
    setTrimming(true);
    onTrimMemory();
    window.setTimeout(() => setTrimming(false), 650);
  };

  const drawerState: SystemConsumptionDrawerState = useMemo(
    () => ({
      isDark,
      language,
      openTabs: stats.openTabs,
      sleepingTabs: stats.sleepingTabs,
      activeServicesCount: stats.activeServicesCount,
      ramPct: stats.ramPct,
      heapDisplayMb: stats.heapDisplayMb,
      deviceRamGb: stats.deviceRamGb,
      cpuCores: stats.cpuCores,
      fps: metrics.fps,
      frameMs: metrics.frameMs,
      gpuLayers: metrics.gpuLayers,
      gpuLabel: hardwareInfo?.gpuRenderer || (hardwareInfo?.hasWebGL2 ? 'WebGL 2.0' : 'Hardware Accel'),
      storageType: hardwareInfo?.storageType || 'Local',
      storageUsedMb: metrics.storageUsedMb,
      storageQuotaGb: metrics.storageQuotaGb,
      domNodes: metrics.domNodes,
      resourceCount: metrics.resourceCount,
      effectiveIsOnline,
      activeDownloadsCount: stats.activeDownloadsCount,
      pausedDownloadsCount: stats.pausedDownloadsCount,
      completedDownloadsCount: stats.completedDownloadsCount,
      downloadSpeedKbps: stats.downloadSpeedKbps,
      downlinkMbps: metrics.downlinkMbps,
      effectiveType: metrics.effectiveType,
      downloadSpeedLimitKbps,
      engineFamily: engineConfig.engineFamily || 'webcore',
      gpuCompositor: Boolean(engineConfig.gpuCompositor),
      dnsOverHttps: Boolean(engineConfig.dnsOverHttps),
      shieldEnabled,
      blockedCount,
      vpnEnabled,
      vpnRegion,
      vpnTier,
      assistantOpen,
      enabledPluginsCount: stats.enabledPluginsCount,
      installedPluginsCount: stats.installedPluginsCount,
      memorySaverMode,
      smartPerformance,
      gameMode,
      lowPowerMotion,
    }),
    [
      isDark,
      language,
      stats,
      metrics,
      hardwareInfo,
      effectiveIsOnline,
      downloadSpeedLimitKbps,
      engineConfig,
      shieldEnabled,
      blockedCount,
      vpnEnabled,
      vpnRegion,
      vpnTier,
      assistantOpen,
      memorySaverMode,
      smartPerformance,
      gameMode,
      lowPowerMotion,
    ]
  );

  const handleDrawerAction = (command: string, ...args: unknown[]) => {
    switch (command) {
      case 'trimRam':
        handleTrimNow();
        break;
      case 'openPerfMonitor':
        setExpanded(false);
        onOpenPerfMonitor();
        break;
      case 'toggleShield':
        onToggleShield();
        break;
      case 'toggleVpn':
        onToggleVpn();
        break;
      case 'toggleAssistant':
        setExpanded(false);
        onToggleAssistant();
        break;
      case 'openRoute':
        setExpanded(false);
        if (typeof args[0] === 'string') onOpenRoute(args[0]);
        break;
      case 'toggleSmartPerformance':
        onToggleSmartPerformance();
        break;
      case 'toggleGameMode':
        onToggleGameMode();
        break;
      case 'toggleLowPowerMotion':
        onToggleLowPowerMotion();
        break;
      case 'trimAndSleep':
        handleTrimNow();
        onSleepIdleTabs();
        break;
      case 'collapseBar':
        setExpanded(false);
        setCollapsed(true);
        break;
    }
  };

  const handleDrawerActionRef = useRef(handleDrawerAction);
  handleDrawerActionRef.current = handleDrawerAction;

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.BrowserBridge : undefined;
    if (!bridge?.onStateChange) return;
    return bridge.onStateChange((ev) => {
      if (ev.type === 'native-popup-closed' && ev.kind === 'consumption') {
        nativeConsumptionOpenRef.current = false;
        lastNativeClosedAtRef.current = Date.now();
        setExpanded(false);
      } else if (ev.type === 'popup-dispatch' && ev.kind === 'consumption' && ev.command) {
        const argList = Array.isArray(ev.args) ? ev.args : [];
        handleDrawerActionRef.current(ev.command, ...argList);
      }
    });
  }, []);

  useEffect(() => {
    const bridge = typeof window !== 'undefined' ? window.BrowserBridge : undefined;
    if (!bridge || detectNativeBridgeRuntime() !== 'webview2') return;
    if (!isNativeWebView || !expanded || collapsed) {
      if (nativeConsumptionOpenRef.current) {
        nativeConsumptionOpenRef.current = false;
        bridge.hideNativePopover();
      }
      return;
    }
    const width = Math.min(700, Math.max(340, window.innerWidth - 24));
    const height = Math.min(540, Math.max(300, window.innerHeight - 100));
    const btnRect = toggleBtnRef.current?.getBoundingClientRect();
    const anchorTop = btnRect ? btnRect.top : window.innerHeight - 28;
    const y = Math.max(8, anchorTop - height - 6);
    const x = isAr
      ? 12
      : Math.max(12, Math.min(window.innerWidth - width - 12, (btnRect?.right ?? window.innerWidth - 12) - width));
    nativeConsumptionOpenRef.current = true;
    bridge.showNativePopover({
      kind: 'consumption',
      x,
      y,
      width,
      height,
      noActivate: false,
      anchorBottom: true,
      state: drawerState,
    });
  }, [isNativeWebView, expanded, collapsed, drawerState, isAr]);

  const handleToggleExpanded = () => {
    if (!expanded && isNativeWebView && Date.now() - lastNativeClosedAtRef.current < 260) {
      lastNativeClosedAtRef.current = 0;
      return;
    }
    setExpanded((prev) => !prev);
  };

  const fpsColorClass =
    metrics.fps >= 50
      ? isDark
        ? 'text-emerald-300'
        : 'text-emerald-700'
      : metrics.fps >= 30
      ? isDark
        ? 'text-amber-300'
        : 'text-amber-700'
      : isDark
      ? 'text-rose-300'
      : 'text-rose-700';

  const ramBarColor =
    stats.ramPct >= 80
      ? 'bg-rose-500'
      : stats.ramPct >= 55
      ? 'bg-amber-500'
      : 'bg-sky-500';

  if (collapsed) {
    return (
      <footer
        dir={dir}
        aria-label={isAr ? 'شريط الاستهلاك المصغر' : 'Compact System Consumption Bar'}
        className={`ax-bottom-bar-edge relative z-30 h-6 shrink-0 w-full border-t px-3 flex items-center justify-between text-[10.5px] font-bold select-none ${
          isDark
            ? 'border-white/10 bg-[#070d1c]/96 text-slate-300'
            : 'border-slate-300/80 bg-white/95 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="tabular-nums">{stats.heapDisplayMb} MB</span>
          <span className="opacity-45">•</span>
          <span className={`tabular-nums ${fpsColorClass}`}>{metrics.fps} FPS</span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex items-center gap-1 cursor-pointer hover:text-sky-400 transition-colors"
          title={isAr ? 'إظهار شريط الاستهلاك والخدمات' : 'Show Consumption & Services Bar'}
        >
          <span>{isAr ? 'توسيع الشريط' : 'Expand Bar'}</span>
          <ChevronUp className="w-3.5 h-3.5 opacity-80" />
        </button>
      </footer>
    );
  }

  return (
    <>
      {/* Expandable "All Resources & Services" Popover Panel (inline in non-WebView2 preview/internal tabs) */}
      {expanded && !isNativeWebView && (
        <div ref={panelRef}>
          <SystemConsumptionDrawerPanel
            state={drawerState}
            trimming={trimming}
            onAction={handleDrawerAction}
            onClose={() => setExpanded(false)}
          />
        </div>
      )}

      {/* Docked Bottom Live Resource & Services Consumption Bar */}
      <footer
        dir={dir}
        aria-label={isAr ? 'شريط استهلاك النظام والخدمات' : 'System & Services Consumption Bar'}
        className={`ax-bottom-bar-edge relative z-30 h-7 shrink-0 w-full border-t px-2.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold select-none overflow-x-auto no-scrollbar ${
          isDark
            ? 'border-white/10 bg-[#070d1c]/96 text-slate-300'
            : 'border-slate-300/80 bg-white/95 text-slate-700'
        }`}
      >
        {/* Left/Start Cluster: Hardware & Resource Telemetry */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          {/* RAM + Tabs */}
          <button
            type="button"
            onClick={handleToggleExpanded}
            className="flex items-center gap-1.5 hover:text-sky-400 transition-colors cursor-pointer shrink-0"
            title={isAr ? 'استهلاك الذاكرة والتبويبات' : 'Memory & Tabs Consumption'}
          >
            <Gauge className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="tabular-nums font-bold">
              {stats.heapDisplayMb} MB
            </span>
            <span className={`hidden md:inline-block w-10 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/12' : 'bg-slate-200'}`}>
              <span className={`block h-full ${ramBarColor}`} style={{ width: `${stats.ramPct}%` }} />
            </span>
            <span className="opacity-65 tabular-nums">
              ({stats.openTabs}{stats.sleepingTabs > 0 ? `/${stats.sleepingTabs}💤` : ''} {isAr ? 'تبويب' : 'tabs'})
            </span>
          </button>

          <span className="opacity-25 hidden sm:inline">|</span>

          {/* CPU & Live FPS */}
          <div
            className="flex items-center gap-1.5 shrink-0"
            title={isAr ? 'المعالج ومعدل الإطارات' : 'CPU & Frame Rate'}
          >
            <Cpu className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="tabular-nums hidden sm:inline">{stats.cpuCores}C</span>
            <span className={`tabular-nums font-bold ${fpsColorClass}`}>{metrics.fps} FPS</span>
          </div>

          <span className="opacity-25 hidden sm:inline">|</span>

          {/* Storage / Offline Cache */}
          <div
            className="hidden sm:flex items-center gap-1 shrink-0"
            title={isAr ? 'استهلاك التخزين ومكتبة الأوفلاين' : 'Storage & Offline Cache Usage'}
          >
            <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="tabular-nums">{metrics.storageUsedMb} MB</span>
          </div>

          <span className="opacity-25 hidden md:inline">|</span>

          {/* Network & Downloads */}
          <div
            className="hidden md:flex items-center gap-1.5 shrink-0"
            title={isAr ? 'حالة الشبكة والتحميلات' : 'Network & Downloads'}
          >
            {effectiveIsOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            )}
            <span className="tabular-nums">
              {stats.activeDownloadsCount > 0
                ? `${stats.downloadSpeedKbps} KB/s (${stats.activeDownloadsCount})`
                : metrics.downlinkMbps !== null
                ? `${metrics.downlinkMbps} Mbps`
                : effectiveIsOnline
                ? isAr
                  ? 'متصل'
                  : 'Online'
                : isAr
                ? 'أوفلاين'
                : 'Offline'}
            </span>
          </div>
        </div>

        {/* Right/End Cluster: Active Services & Expand Trigger */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact Service Quick Status Dots/Pills */}
          <button
            type="button"
            onClick={onToggleShield}
            title={isAr ? `الحماية (${blockedCount} محظور)` : `AdShield (${blockedCount} blocked)`}
            className={`hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
              shieldEnabled
                ? isDark
                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                : isDark
                ? 'bg-rose-500/15 text-rose-300'
                : 'bg-rose-100 text-rose-700'
            }`}
          >
            <Shield className="w-3 h-3" />
            <span className="tabular-nums">{blockedCount}</span>
          </button>

          <button
            type="button"
            onClick={onToggleVpn}
            title={isAr ? 'تبديل خدمة VPN' : 'Toggle Astravex VPN'}
            className={`hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
              vpnEnabled
                ? isDark
                  ? 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30'
                  : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
                : isDark
                ? 'bg-white/5 text-slate-400 hover:bg-white/10'
                : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>{vpnEnabled ? vpnRegion.toUpperCase() : 'VPN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAssistant}
            title={isAr ? 'مساعد Astravex AI' : 'Astravex AI'}
            className={`hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
              assistantOpen
                ? 'bg-violet-500/25 text-violet-300'
                : isDark
                ? 'bg-white/5 text-slate-400 hover:bg-white/10'
                : 'bg-slate-200/70 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Bot className="w-3 h-3" />
            <span>AI</span>
          </button>

          <button
            type="button"
            onClick={handleTrimNow}
            title={isAr ? 'تنظيف الرام فوراً' : 'Trim RAM Now'}
            className={`p-1 rounded-md cursor-pointer transition-colors ${
              isDark ? 'hover:bg-white/10 text-emerald-300' : 'hover:bg-slate-200 text-emerald-700'
            }`}
          >
            <Trash2 className={`w-3 h-3 ${trimming ? 'animate-spin' : ''}`} />
          </button>

          {/* Expand Full Consumption & Services Drawer */}
          <button
            ref={toggleBtnRef}
            type="button"
            onClick={handleToggleExpanded}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold cursor-pointer transition-colors ${
              expanded
                ? 'bg-sky-500 text-white'
                : isDark
                ? 'bg-sky-500/18 text-sky-300 hover:bg-sky-500/30'
                : 'bg-sky-100 text-sky-800 hover:bg-sky-200'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>{isAr ? `الكل والخدمات (${stats.activeServicesCount}/8)` : `All & Services (${stats.activeServicesCount}/8)`}</span>
            {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              setCollapsed(true);
            }}
            title={isAr ? 'تصغير الشريط' : 'Minimize bar'}
            className={`p-1 rounded-md cursor-pointer transition-colors ${
              isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-200 text-slate-600'
            }`}
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
      </footer>
    </>
  );
};
