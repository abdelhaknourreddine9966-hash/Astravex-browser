import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Sparkles,
  Globe,
  Moon,
  Sun,
  Lock,
  ShieldCheck,
  Gamepad2,
  Columns2,
  BookOpen,
  Wrench,
  Film,
  Code2,
  Download,
  History as HistoryIcon,
  Bookmark as BookmarkIcon,
  Settings,
  Calculator,
  Copy,
  Check,
  Layers,
  Headphones,
  QrCode,
  Camera,
  MoonStar,
  Plus,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  ASTRAVEX_WORKSPACES,
  Bookmark,
  HistoryItem,
  Tab,
  WorkspaceId,
} from '../types';
import { getLanguageDir } from '../lib/i18n';

export interface CommandPaletteAction {
  id: string;
  title: string;
  subtitle: string;
  category: 'command' | 'tab' | 'workspace' | 'bookmark' | 'history' | 'search';
  keywords: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  language?: AppLanguage;
  tabs: Tab[];
  activeTabId: string;
  bookmarks: Bookmark[];
  history: HistoryItem[];
  activeWorkspace: WorkspaceId;
  vpnEnabled: boolean;
  shieldEnabled: boolean;
  splitViewEnabled: boolean;
  canOpenReader: boolean;
  onSelectTab: (id: string) => void;
  onNewTab: () => void;
  onSwitchWorkspace: (ws: WorkspaceId) => void;
  onNavigate: (url: string, explicitTitle?: string, favicon?: string) => void;
  onSearch: (query: string) => void;
  onToggleTheme: () => void;
  onToggleVpn: () => void;
  onToggleShield: () => void;
  onToggleSplitView: () => void;
  onOpenAssistant: () => void;
  onOpenReaderMode: () => void;
  onOpenPowerTools: (tab?: 'notes' | 'focus' | 'limiter' | 'qr' | 'snippets') => void;
  onSleepIdleTabs: () => void;
  onCaptureScreenshot: () => void;
}

function trySafeMathAndConvert(raw: string): { expr: string; result: string } | null {
  const q = raw.trim();
  if (!q) return null;

  const unitMatch = q.match(
    /^(\d+(?:\.\d+)?)\s*(km|m|cm|mile|miles|mi|kg|g|lb|lbs|c|f|gb|mb|tb|usd|eur|sar|aed|dzd|egp)\s+(?:to|in|=>|لـ|الى|إلى)\s+(km|m|cm|mile|miles|mi|kg|g|lb|lbs|c|f|gb|mb|tb|usd|eur|sar|aed|dzd|egp)$/i
  );
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase();
    const to = unitMatch[3].toLowerCase();
    const norm = (u: string) => (u === 'miles' ? 'mile' : u === 'lbs' ? 'lb' : u);
    const f = norm(from);
    const t = norm(to);
    const len: Record<string, number> = { m: 1, km: 1000, cm: 0.01, mile: 1609.344, mi: 1609.344 };
    const wt: Record<string, number> = { g: 1, kg: 1000, lb: 453.59237 };
    const data: Record<string, number> = { mb: 1, gb: 1024, tb: 1048576 };
    const fxUsd: Record<string, number> = { usd: 1, eur: 0.92, sar: 3.75, aed: 3.67, dzd: 134.5, egp: 49.5 };

    if (len[f] && len[t]) {
      return { expr: `${val} ${from} → ${to}`, result: ((val * len[f]) / len[t]).toLocaleString('en-US', { maximumFractionDigits: 4 }) };
    }
    if (wt[f] && wt[t]) {
      return { expr: `${val} ${from} → ${to}`, result: ((val * wt[f]) / wt[t]).toLocaleString('en-US', { maximumFractionDigits: 4 }) };
    }
    if (data[f] && data[t]) {
      return { expr: `${val} ${from} → ${to}`, result: ((val * data[f]) / data[t]).toLocaleString('en-US', { maximumFractionDigits: 4 }) };
    }
    if (f === 'c' && t === 'f') {
      return { expr: `${val}°C → °F`, result: `${((val * 9) / 5 + 32).toFixed(2)} °F` };
    }
    if (f === 'f' && t === 'c') {
      return { expr: `${val}°F → °C`, result: `${(((val - 32) * 5) / 9).toFixed(2)} °C` };
    }
    if (fxUsd[f] && fxUsd[t]) {
      const converted = (val / fxUsd[f]) * fxUsd[t];
      return { expr: `${val} ${from.toUpperCase()} ≈ ${to.toUpperCase()}`, result: `${converted.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${to.toUpperCase()}` };
    }
  }

  const sanitized = q.replace(/\^/g, '**').replace(/×/g, '*').replace(/÷/g, '/');
  if (!/^[0-9+\-*/().%\s*]+$/.test(sanitized) || !/[+\-*/%]/.test(sanitized)) return null;
  try {
    const fn = new Function(`"use strict"; return (${sanitized});`);
    const out = fn();
    if (typeof out === 'number' && Number.isFinite(out)) {
      return {
        expr: q,
        result: Number.isInteger(out) ? out.toLocaleString('en-US') : out.toLocaleString('en-US', { maximumFractionDigits: 6 }),
      };
    }
  } catch {}
  return null;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  isDark,
  language = 'ar',
  tabs,
  activeTabId,
  bookmarks,
  history,
  activeWorkspace,
  vpnEnabled,
  shieldEnabled,
  splitViewEnabled,
  canOpenReader,
  onSelectTab,
  onNewTab,
  onSwitchWorkspace,
  onNavigate,
  onSearch,
  onToggleTheme,
  onToggleVpn,
  onToggleShield,
  onToggleSplitView,
  onOpenAssistant,
  onOpenReaderMode,
  onOpenPowerTools,
  onSleepIdleTabs,
  onCaptureScreenshot,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedMath, setCopiedMath] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setCopiedMath(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const mathEval = useMemo(() => trySafeMathAndConvert(query), [query]);

  const items = useMemo(() => {
    const baseCommands: Array<CommandPaletteAction & { icon: React.ReactNode }> = [
      {
        id: 'cmd-ai',
        title: isAr ? 'فتح مساعد Astravex الذكي' : 'Open Astravex AI Copilot',
        subtitle: isAr ? 'اسأل أي سؤال أو اطلب تغيير إعدادات المتصفح والحساب' : 'Ask anything or adjust browser and account settings',
        category: 'command',
        keywords: 'ai assistant copilot ذكاء مساعد',
        icon: <Sparkles className="w-4 h-4 text-indigo-400" />,
        run: () => {
          onOpenAssistant();
          onClose();
        },
      },
      {
        id: 'cmd-new-tab',
        title: isAr ? 'فتح علامة تبويب جديدة' : 'Open New Tab',
        subtitle: isAr ? 'إنشاء تبويب سريع في مساحة العمل الحالية' : 'Create a quick tab in current workspace',
        category: 'command',
        keywords: 'new tab تبويب جديد',
        shortcut: 'Ctrl+T',
        icon: <Plus className="w-4 h-4 text-sky-400" />,
        run: () => {
          onNewTab();
          onClose();
        },
      },
      {
        id: 'cmd-theme',
        title: isDark ? (isAr ? 'التبديل إلى الوضع النهاري' : 'Switch to Pure White Mode') : isAr ? 'التبديل إلى الوضع الليلي' : 'Switch to Dark Mode',
        subtitle: isAr ? 'تغيير سطوع ومظهر واجهة المتصفح' : 'Toggle browser brightness and theme',
        category: 'command',
        keywords: 'dark light theme وضع ليلي نهاري',
        icon: isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'cmd-vpn',
        title: vpnEnabled ? (isAr ? 'إيقاف VPN المدمج' : 'Disconnect Built-in VPN') : isAr ? 'تفعيل VPN المجاني المدمج' : 'Connect Built-in VPN',
        subtitle: isAr ? 'حماية التصفح وتغيير المسار الشبكي فوراً' : 'Encrypt traffic and switch tunnel region instantly',
        category: 'command',
        keywords: 'vpn خصوصية بروكسي',
        icon: <Lock className="w-4 h-4 text-emerald-400" />,
        run: () => {
          onToggleVpn();
          onClose();
        },
      },
      {
        id: 'cmd-shield',
        title: shieldEnabled ? (isAr ? 'إيقاف درع حظر الإعلانات' : 'Disable Ad Shield') : isAr ? 'تفعيل درع حظر الإعلانات والمتتبعات' : 'Enable Ad & Tracker Shield',
        subtitle: isAr ? 'تصفح أنظف وأسرع بدون إعلانات مزعجة' : 'Clean browsing with ad & ad-space removal',
        category: 'command',
        keywords: 'shield adblock حظر إعلانات حماية',
        icon: <ShieldCheck className="w-4 h-4 text-orange-400" />,
        run: () => {
          onToggleShield();
          onClose();
        },
      },
      {
        id: 'cmd-split',
        title: splitViewEnabled ? (isAr ? 'إغلاق تقسيم الشاشة' : 'Close Split View') : isAr ? 'تفعيل تقسيم الشاشة (Split View)' : 'Enable Split View',
        subtitle: isAr ? 'عرض موقعين جنباً إلى جنب في نفس النافذة' : 'View two pages side by side',
        category: 'command',
        keywords: 'split view تقسيم الشاشة نافذتين',
        icon: <Columns2 className="w-4 h-4 text-cyan-400" />,
        run: () => {
          onToggleSplitView();
          onClose();
        },
      },
      ...(canOpenReader
        ? [
            {
              id: 'cmd-reader',
              title: isAr ? 'فتح وضع القراءة المريح (Reader Mode)' : 'Open Reader Mode',
              subtitle: isAr ? 'تنظيف الصفحة للقراءة الهادئة مع القراءة الصوتية والملخص' : 'Clean article view with audio reading and summary',
              category: 'command' as const,
              keywords: 'reader mode قراءة مقال تنظيف',
              icon: <BookOpen className="w-4 h-4 text-emerald-400" />,
              run: () => {
                onOpenReaderMode();
                onClose();
              },
            },
          ]
        : []),
      {
        id: 'cmd-tools-notes',
        title: isAr ? 'الملاحظات السريعة وقص الصفحات (Notes)' : 'Quick Notes & Page Clipper',
        subtitle: isAr ? 'اكتب ملاحظاتك واحفظ روابط الصفحة بضغطة واحدة' : 'Save notes and clip links offline',
        category: 'command',
        keywords: 'notes scratchpad ملاحظات تدوين',
        icon: <Wrench className="w-4 h-4 text-amber-400" />,
        run: () => {
          onOpenPowerTools('notes');
          onClose();
        },
      },
      {
        id: 'cmd-tools-focus',
        title: isAr ? 'الأصوات الطبيعية وأصوات التركيز ومؤقت بومودورو' : 'Ambient Focus Sounds & Pomodoro Timer',
        subtitle: isAr ? 'مطر وجدول ماء حقيقي، شلال طبيعي، أمواج، وضوضاء التركيز بدون نت' : 'Rain, waterfall, ocean, and offline Pomodoro timer',
        category: 'command',
        keywords: 'focus sound rain waterfall pomodoro اصوات تركيز مطر شلال مؤقت',
        icon: <Headphones className="w-4 h-4 text-sky-400" />,
        run: () => {
          onOpenPowerTools('focus');
          onClose();
        },
      },
      {
        id: 'cmd-tools-qr',
        title: isAr ? 'توليد رمز QR للرابط الحالي' : 'Generate QR Code for Current URL',
        subtitle: isAr ? 'امسح الكود بهاتفك لفتح نفس الصفحة فوراً' : 'Scan with your phone to open instantly',
        category: 'command',
        keywords: 'qr code share رمز باركود مشاركة',
        icon: <QrCode className="w-4 h-4 text-violet-400" />,
        run: () => {
          onOpenPowerTools('qr');
          onClose();
        },
      },
      {
        id: 'cmd-tools-limiter',
        title: isAr ? 'محدد الأداء والسرعة (GX Limiter)' : 'Performance & Speed Limiter (GX)',
        subtitle: isAr ? 'تحكم في استهلاك الذاكرة والسرعة والحركة الخفيفة' : 'Control RAM, download speed, and motion',
        category: 'command',
        keywords: 'ram cpu speed limiter أداء رام سرعة',
        icon: <Gamepad2 className="w-4 h-4 text-rose-400" />,
        run: () => {
          onOpenPowerTools('limiter');
          onClose();
        },
      },
      {
        id: 'cmd-sleep-tabs',
        title: isAr ? 'تنويم التبويبات الخاملة الآن' : 'Sleep Idle Tabs Now',
        subtitle: isAr ? 'توفير الرام وتسريع المتصفح فوراً' : 'Free RAM and boost responsiveness immediately',
        category: 'command',
        keywords: 'sleep tabs ram memory توفير رام',
        icon: <MoonStar className="w-4 h-4 text-amber-400" />,
        run: () => {
          onSleepIdleTabs();
          onClose();
        },
      },
      {
        id: 'cmd-screenshot',
        title: isAr ? 'التقاط صورة للصفحة الحالية' : 'Capture Page Screenshot',
        subtitle: isAr ? 'حفظ لقطة شاشة فورية على جهازك' : 'Save an instant snapshot to your device',
        category: 'command',
        keywords: 'screenshot capture لقطة شاشة تصوير',
        icon: <Camera className="w-4 h-4 text-sky-400" />,
        run: () => {
          onCaptureScreenshot();
          onClose();
        },
      },
      {
        id: 'cmd-ad',
        title: isAr ? 'فيديو مقارنة Astravex vs Chrome (astravex://ad)' : 'Astravex vs Chrome Promo (astravex://ad)',
        subtitle: isAr ? 'عرض انفجار كروم عند 8 تبويبات فقط مقابل مليون تاب على Astravex' : 'Interactive promo comparison',
        category: 'command',
        keywords: 'ad promo chrome million tabs إعلان مقارنة كروم مليون تاب',
        icon: <Film className="w-4 h-4 text-emerald-400" />,
        run: () => {
          onNavigate('astravex://ad');
          onClose();
        },
      },
      {
        id: 'cmd-downloads',
        title: isAr ? 'التنزيلات' : 'Downloads',
        subtitle: isAr ? 'عرض وإدارة الملفات المحملة' : 'View and manage downloaded files',
        category: 'command',
        keywords: 'downloads تنزيلات تحميلات',
        shortcut: 'Ctrl+J',
        icon: <Download className="w-4 h-4 text-sky-400" />,
        run: () => {
          onNavigate('astravex://downloads');
          onClose();
        },
      },
      {
        id: 'cmd-settings',
        title: isAr ? 'الإعدادات والحساب والثيمات' : 'Settings, Account & Themes',
        subtitle: isAr ? 'ضبط المتصفح، الحساب، والـ 1080+ ثيم' : 'Configure browser, language, account, and themes',
        category: 'command',
        keywords: 'settings account themes إعدادات حساب ثيمات',
        icon: <Settings className="w-4 h-4 text-slate-400" />,
        run: () => {
          onNavigate('astravex://settings');
          onClose();
        },
      },
    ];

    const workspaceCmds: Array<CommandPaletteAction & { icon: React.ReactNode }> = ASTRAVEX_WORKSPACES.map((ws) => ({
      id: `ws-${ws.id}`,
      title: `${isAr ? 'مساحة العمل' : 'Workspace'}: ${isAr ? ws.labelAr : ws.labelEn}${
        activeWorkspace === ws.id ? (isAr ? ' (الحالية)' : ' (Active)') : ''
      }`,
      subtitle: isAr ? 'تبديل مجموعة التبويبات إلى هذه المساحة' : 'Switch tab group to this workspace',
      category: 'workspace',
      keywords: `workspace مساحة ${ws.labelAr} ${ws.labelEn}`,
      icon: <Layers className="w-4 h-4" style={{ color: ws.accentHex }} />,
      run: () => {
        onSwitchWorkspace(ws.id);
        onClose();
      },
    }));

    const tabItems: Array<CommandPaletteAction & { icon: React.ReactNode }> = tabs.map((tab) => ({
      id: `tab-${tab.id}`,
      title: tab.title || (isAr ? 'علامة تبويب' : 'Tab'),
      subtitle: `${tab.id === activeTabId ? (isAr ? 'نشط الآن · ' : 'Active · ') : ''}${tab.url}`,
      category: 'tab',
      keywords: `tab تبويب ${tab.title} ${tab.url}`,
      icon: <Globe className="w-4 h-4 text-sky-400" />,
      run: () => {
        onSelectTab(tab.id);
        onClose();
      },
    }));

    const bmItems: Array<CommandPaletteAction & { icon: React.ReactNode }> = bookmarks.slice(0, 12).map((b) => ({
      id: `bm-${b.id}`,
      title: b.title,
      subtitle: `${isAr ? 'مفضلة' : 'Bookmark'} · ${b.url}`,
      category: 'bookmark',
      keywords: `bookmark مفضلة ${b.title} ${b.url}`,
      icon: <BookmarkIcon className="w-4 h-4 text-amber-400" />,
      run: () => {
        onNavigate(b.url, b.title, b.favicon);
        onClose();
      },
    }));

    const histItems: Array<CommandPaletteAction & { icon: React.ReactNode }> = history.slice(0, 12).map((h) => ({
      id: `hist-${h.id}`,
      title: h.title || h.url,
      subtitle: `${isAr ? 'السجل' : 'History'} · ${h.url}`,
      category: 'history',
      keywords: `history سجل ${h.title} ${h.url}`,
      icon: <HistoryIcon className="w-4 h-4 text-slate-400" />,
      run: () => {
        onNavigate(h.url, h.title);
        onClose();
      },
    }));

    const all = [...baseCommands, ...workspaceCmds, ...tabItems, ...bmItems, ...histItems];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? all.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        )
      : [...baseCommands.slice(0, 8), ...workspaceCmds, ...tabItems.slice(0, 4)];

    if (q) {
      filtered.push({
        id: 'cmd-google-direct',
        title: isAr ? `بحث Google عن: "${query.trim()}"` : `Search Google for: "${query.trim()}"`,
        subtitle: isAr ? 'فتح نتائج Google الحقيقية فوراً' : 'Open real search results instantly',
        category: 'search',
        keywords: q,
        icon: <Search className="w-4 h-4 text-sky-500" />,
        run: () => {
          onSearch(query.trim());
          onClose();
        },
      });
    }

    return filtered.slice(0, 14);
  }, [
    activeTabId,
    activeWorkspace,
    bookmarks,
    canOpenReader,
    history,
    isAr,
    isDark,
    onCaptureScreenshot,
    onClose,
    onNewTab,
    onNavigate,
    onOpenAssistant,
    onOpenPowerTools,
    onOpenReaderMode,
    onSearch,
    onSelectTab,
    onSleepIdleTabs,
    onSwitchWorkspace,
    onToggleShield,
    onToggleSplitView,
    onToggleTheme,
    onToggleVpn,
    query,
    shieldEnabled,
    splitViewEnabled,
    tabs,
    vpnEnabled,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      return;
    }
    if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].run();
    }
  };

  return (
    <div
      dir={dir}
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/55 flex items-start justify-center pt-[10vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className={`vortex-glass-popover vortex-gpu-pop w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden ${
          isDark
            ? 'border-white/15 text-slate-100'
            : 'border-white/85 text-slate-900'
        }`}
      >
        {/* Search & Calculator Bar */}
        <div
          className={`flex items-center gap-3 px-4 py-3.5 border-b ${
            isDark ? 'border-white/10 bg-white/[0.03]' : 'border-slate-200/80 bg-white/55'
          }`}
        >
          <Search className={`w-5 h-5 shrink-0 ${isDark ? 'text-sky-400' : 'text-indigo-600'}`} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'اكتب أمراً، ابحث في التبويبات والمفضلة، أو احسب (مثلاً: 250*1.15 أو 100 usd to sar)...'
                : 'Type a command, search tabs & bookmarks, or calculate (e.g. 250*1.15 or 100 usd to sar)...'
            }
            className={`flex-1 bg-transparent text-sm font-medium outline-none ${
              isDark ? 'placeholder:text-slate-400' : 'placeholder:text-slate-500'
            }`}
          />
          <kbd
            className={`hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-mono ${
              isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-200/70 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant Calculator / Unit Converter Result */}
        {mathEval && (
          <div
            className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
              isDark
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Calculator className="w-5 h-5 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] opacity-80 truncate" dir="ltr">
                  {mathEval.expr}
                </div>
                <div className="text-lg font-extrabold font-mono tabular-nums" dir="ltr">
                  = {mathEval.result}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(mathEval.result).catch(() => {});
                setCopiedMath(true);
                setTimeout(() => setCopiedMath(false), 1600);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              {copiedMath ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedMath ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الناتج' : 'Copy result'}</span>
            </button>
          </div>
        )}

        {/* Commands & Results List */}
        <div className="max-h-[54vh] overflow-y-auto p-2 space-y-1">
          {items.map((item, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={item.run}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-start transition-colors cursor-pointer ${
                  active
                    ? isDark
                      ? 'bg-indigo-600/35 border border-indigo-400/50 text-white'
                      : 'bg-indigo-50/95 border border-indigo-300 text-indigo-950 shadow-2xs'
                    : isDark
                    ? 'hover:bg-white/5 border border-transparent text-slate-200'
                    : 'hover:bg-slate-900/5 border border-transparent text-slate-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isDark ? 'bg-white/8' : 'bg-slate-100/90 border border-slate-200/70'
                    }`}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold truncate">{item.title}</div>
                    <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {item.shortcut && (
                  <kbd
                    className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                      isDark ? 'bg-white/10 text-slate-300' : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {item.shortcut}
                  </kbd>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer Hint */}
        <div
          className={`px-4 py-2 border-t flex items-center justify-between text-[11px] ${
            isDark ? 'border-white/10 bg-white/[0.03] text-slate-400' : 'border-slate-200/80 bg-white/50 text-slate-600'
          }`}
        >
          <span>
            {isAr
              ? 'لوحة الأوامر السريعة Astravex · تنقّل بالأسهم واضغط Enter'
              : 'Astravex Quick Command Palette · Use arrows & press Enter'}
          </span>
          <span className="font-mono font-semibold">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
