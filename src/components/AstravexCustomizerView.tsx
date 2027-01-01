import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Home,
  Image as ImageIcon,
  Layers,
  Layout,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Type,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  AppLanguage,
  AstravexStudioConfig,
  DEFAULT_ASTRAVEX_STUDIO_CONFIG,
  OmniboxSize,
  ScaleMode,
  StudioAmbientShapes,
  StudioCornerRadius,
  StudioFontFamily,
  StudioFxIntensity,
  StudioSidebarPosition,
  StudioSurfaceFinish,
  StudioTabTransition,
  VortexThemePreset,
} from '../types';
import { getLanguageDir } from '../lib/i18n';
import { VORTEX_THEME_PRESETS, VORTEX_WALLPAPERS } from '../data/themes';
import { ASTRAVEX_STUDIO_PRESETS, StudioFullPreset } from '../lib/studioEngine';

interface AstravexCustomizerViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  language: AppLanguage;
  themePreset: VortexThemePreset;
  onChangeThemePreset: (preset: VortexThemePreset) => void;
  wallpaper: string;
  onChangeWallpaper: (url: string) => void;
  animatedWallpaper: boolean;
  onToggleAnimatedWallpaper: () => void;
  transparencyLevel: number;
  onChangeTransparencyLevel: (val: number) => void;
  glassBlurEnabled: boolean;
  onToggleGlassBlur: () => void;
  customThemeColors: {
    bgHex?: string;
    surfaceHex?: string;
    primaryColor?: string;
    accentSecondary?: string;
  } | null;
  onChangeCustomThemeColors: (
    colors: {
      bgHex?: string;
      surfaceHex?: string;
      primaryColor?: string;
      accentSecondary?: string;
    } | null
  ) => void;
  omniboxSize: OmniboxSize;
  onChangeOmniboxSize: (size: OmniboxSize) => void;
  showBookmarksBar: boolean;
  onToggleBookmarksBar: () => void;
  fontScaleMode: ScaleMode;
  onChangeFontScaleMode: (mode: ScaleMode) => void;
  customFontScale: number;
  onChangeCustomFontScale: (val: number) => void;
  displayScaleMode: ScaleMode;
  onChangeDisplayScaleMode: (mode: ScaleMode) => void;
  customDisplayScale: number;
  onChangeCustomDisplayScale: (val: number) => void;
  lowPowerMotion: boolean;
  onToggleLowPowerMotion: () => void;
  studioConfig: AstravexStudioConfig;
  onChangeStudioConfig: (patch: Partial<AstravexStudioConfig>) => void;
  onResetAllCustomization: () => void;
  onApplyPreset: (preset: StudioFullPreset) => void;
  onOpenHome: () => void;
  onNotify: (msg: string) => void;
}

type StudioSectionTab = 'colors' | 'layout' | 'home' | 'fx' | 'backup';

export const AstravexCustomizerView: React.FC<AstravexCustomizerViewProps> = ({
  isDark,
  onToggleTheme,
  language,
  themePreset,
  onChangeThemePreset,
  wallpaper,
  onChangeWallpaper,
  animatedWallpaper,
  onToggleAnimatedWallpaper,
  transparencyLevel,
  onChangeTransparencyLevel,
  glassBlurEnabled,
  onToggleGlassBlur,
  customThemeColors,
  onChangeCustomThemeColors,
  omniboxSize,
  onChangeOmniboxSize,
  showBookmarksBar,
  onToggleBookmarksBar,
  fontScaleMode,
  onChangeFontScaleMode,
  customFontScale,
  onChangeCustomFontScale,
  displayScaleMode,
  onChangeDisplayScaleMode,
  customDisplayScale,
  onChangeCustomDisplayScale,
  lowPowerMotion,
  onToggleLowPowerMotion,
  studioConfig,
  onChangeStudioConfig,
  onResetAllCustomization,
  onApplyPreset,
  onOpenHome,
  onNotify,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [activeTab, setActiveTab] = useState<StudioSectionTab>('colors');
  const [customWallpaperInput, setCustomWallpaperInput] = useState(
    wallpaper && /^https?:|^data:image\//i.test(wallpaper) ? wallpaper : ''
  );
  const [importText, setImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const exportPayload = useMemo(
    () =>
      JSON.stringify(
        {
          version: 1,
          isDark,
          themePreset,
          wallpaper,
          animatedWallpaper,
          transparencyLevel,
          glassBlurEnabled,
          customThemeColors,
          omniboxSize,
          showBookmarksBar,
          studioConfig,
        },
        null,
        2
      ),
    [
      isDark,
      themePreset,
      wallpaper,
      animatedWallpaper,
      transparencyLevel,
      glassBlurEnabled,
      customThemeColors,
      omniboxSize,
      showBookmarksBar,
      studioConfig,
    ]
  );

  const handleUploadWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/')) {
        onChangeWallpaper(result);
        setCustomWallpaperInput('');
        onNotify(isAr ? 'تم تعيين الخلفية المخصصة بنجاح ✓' : 'Custom wallpaper applied ✓');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImportProfile = () => {
    const raw = importText.trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, any>;
      if (typeof parsed.isDark === 'boolean' && parsed.isDark !== isDark) {
        onToggleTheme();
      }
      if (typeof parsed.themePreset === 'string') onChangeThemePreset(parsed.themePreset as VortexThemePreset);
      if (typeof parsed.wallpaper === 'string') onChangeWallpaper(parsed.wallpaper);
      if (typeof parsed.animatedWallpaper === 'boolean' && parsed.animatedWallpaper !== animatedWallpaper) {
        onToggleAnimatedWallpaper();
      }
      if (typeof parsed.glassBlurEnabled === 'boolean' && parsed.glassBlurEnabled !== glassBlurEnabled) {
        onToggleGlassBlur();
      }
      if (typeof parsed.showBookmarksBar === 'boolean' && parsed.showBookmarksBar !== showBookmarksBar) {
        onToggleBookmarksBar();
      }
      if (typeof parsed.transparencyLevel === 'number' && Number.isFinite(parsed.transparencyLevel)) {
        onChangeTransparencyLevel(Math.max(0, Math.min(100, parsed.transparencyLevel)));
      }
      if (parsed.customThemeColors && typeof parsed.customThemeColors === 'object') {
        onChangeCustomThemeColors(parsed.customThemeColors);
      }
      if (parsed.omniboxSize === 'compact' || parsed.omniboxSize === 'comfortable' || parsed.omniboxSize === 'wide') {
        onChangeOmniboxSize(parsed.omniboxSize);
      }
      if (parsed.studioConfig && typeof parsed.studioConfig === 'object') {
        onChangeStudioConfig(parsed.studioConfig as Partial<AstravexStudioConfig>);
      }
      setImportText('');
      onNotify(isAr ? 'تم استيراد وتطبيق ملف التخصيص بالكامل ✓' : 'Customization profile imported & applied ✓');
    } catch {
      onNotify(isAr ? 'كود JSON غير صالح — تأكد من نسخه كاملاً' : 'Invalid JSON profile');
    }
  };

  const panelClass = `astravex-app-panel rounded-2xl p-5`;
  const cardClass = `astravex-app-card rounded-2xl p-4`;

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 overflow-y-auto vortex-smooth-scroll p-4 sm:p-6 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Hero Header */}
        <div className={`${panelClass} flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-lg shrink-0">
              <Wand2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate">
                {isAr ? 'استوديو التخصيص الكامل — Astravex Studio' : 'Astravex Full Customization Studio'}
              </h1>
              <p className="text-xs sm:text-sm opacity-75">
                {isAr
                  ? 'خصّص كل شيء في متصفحك مباشرة: الألوان، الزوايا، الخطوط، الأشرطة، الصفحة الرئيسية، الخلفيات، والمؤثرات'
                  : 'Customize everything live: colors, corners, typography, bars, home widgets, wallpapers, audio & FX'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenHome}
              className={`vortex-chrome-btn ax-btn-sheen px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-white/10 hover:bg-white/15 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isAr ? 'معاينة الرئيسية' : 'Preview Home'}</span>
            </button>
            <button
              type="button"
              onClick={onResetAllCustomization}
              className="vortex-chrome-btn px-3.5 py-2 rounded-xl bg-rose-500/18 hover:bg-rose-500/28 text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'إعادة الافتراضي' : 'Reset All'}</span>
            </button>
          </div>
        </div>

        {/* One-Click Full Browser Presets */}
        <div className={panelClass}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-extrabold">
                {isAr ? 'قوالب شاملة بضغطة واحدة (تغيّر الشكل والتخطيط بالكامل)' : '1-Click Full Browser Presets'}
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ASTRAVEX_STUDIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`${cardClass} ax-tile-item text-start flex flex-col gap-2.5 cursor-pointer`}
              >
                <div
                  className="w-full h-14 rounded-xl border border-white/15 relative overflow-hidden flex items-end p-2"
                  style={{ background: preset.previewGradient }}
                >
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/45 text-white backdrop-blur-sm">
                    {preset.isDark ? (isAr ? 'داكن' : 'Dark') : isAr ? 'فاتح' : 'Light'} ·{' '}
                    {preset.studio.cornerRadius || 'rounded'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-extrabold">{isAr ? preset.nameAr : preset.nameEn}</div>
                  <div className="text-[11px] opacity-70 mt-0.5 line-clamp-2">
                    {isAr ? preset.descAr : preset.descEn}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Category Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'colors' as const, labelAr: 'الألوان والخلفيات والزجاج', labelEn: 'Colors, Wallpapers & Glass', icon: Palette },
            { id: 'layout' as const, labelAr: 'الشكل والخطوط والأشرطة', labelEn: 'Geometry, Fonts & Layout', icon: Layout },
            { id: 'home' as const, labelAr: 'الصفحة الرئيسية والاسم', labelEn: 'Home Screen & Brand', icon: Home },
            { id: 'fx' as const, labelAr: 'المؤثرات والأصوات', labelEn: 'Effects & Audio', icon: Zap },
            { id: 'backup' as const, labelAr: 'تصدير واستيراد', labelEn: 'Export & Import', icon: Download },
          ].map((tabItem) => {
            const Icon = tabItem.icon;
            const active = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id)}
                className={`vortex-chrome-btn px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark
                    ? 'bg-white/8 hover:bg-white/14 text-slate-200'
                    : 'bg-white/80 hover:bg-white text-slate-800 border border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{isAr ? tabItem.labelAr : tabItem.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Colors, Wallpapers & Glass */}
        {activeTab === 'colors' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Theme & 4-Color Studio */}
            <div className={`${panelClass} space-y-4`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Palette className="w-4 h-4 text-indigo-400" />
                  {isAr ? 'مختبر الألوان والثيمات' : 'Color & Theme Studio'}
                </h3>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-amber-400/18 text-amber-300' : 'bg-slate-900 text-white'
                  }`}
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{isDark ? (isAr ? 'تحويل للوضع الفاتح' : 'Switch to Light') : isAr ? 'تحويل للوضع الداكن' : 'Switch to Dark'}</span>
                </button>
              </div>

              <div>
                <div className="text-xs font-bold opacity-75 mb-2">{isAr ? 'الثيم الأساسي' : 'Base Theme Preset'}</div>
                <div className="grid grid-cols-3 gap-2">
                  {Object.values(VORTEX_THEME_PRESETS).map((p) => {
                    const selected = themePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onChangeThemePreset(p.id)}
                        className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                          selected
                            ? 'border-sky-400 bg-sky-500/18 text-sky-300'
                            : isDark
                            ? 'border-white/10 bg-white/5 hover:bg-white/10'
                            : 'border-slate-200 bg-white/70 hover:bg-white'
                        }`}
                      >
                        <span className={`w-3.5 h-3.5 rounded-full bg-gradient-to-r ${p.accentGradient} shrink-0`} />
                        <span className="truncate">{isAr ? p.name : p.nameEn || p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold opacity-80">
                    {isAr ? 'تخصيص الألوان يدوياً (أي لون تريده)' : 'Custom Hex Color Overrides'}
                  </span>
                  {customThemeColors && (
                    <button
                      type="button"
                      onClick={() => onChangeCustomThemeColors(null)}
                      className="text-[11px] font-bold text-rose-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'مسح الألوان المخصصة' : 'Clear custom colors'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { key: 'primaryColor' as const, labelAr: 'اللون الرئيسي', labelEn: 'Primary', def: '#38bdf8' },
                    { key: 'accentSecondary' as const, labelAr: 'اللون الثانوي', labelEn: 'Secondary', def: '#818cf8' },
                    { key: 'bgHex' as const, labelAr: 'شريط التبويبات', labelEn: 'Tab Strip', def: isDark ? '#141724' : '#eef2ff' },
                    { key: 'surfaceHex' as const, labelAr: 'شريط العنوان', labelEn: 'Toolbar', def: isDark ? '#1c2033' : '#ffffff' },
                  ].map((cItem) => {
                    const val = customThemeColors?.[cItem.key] || cItem.def;
                    return (
                      <label
                        key={cItem.key}
                        className={`flex flex-col gap-1.5 p-2 rounded-xl border cursor-pointer ${
                          isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white/75'
                        }`}
                      >
                        <span className="text-[10.5px] font-bold opacity-75">{isAr ? cItem.labelAr : cItem.labelEn}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={val}
                            onChange={(e) =>
                              onChangeCustomThemeColors({
                                ...(customThemeColors || {}),
                                [cItem.key]: e.target.value,
                              })
                            }
                            className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                          />
                          <span className="text-[10px] font-mono opacity-80">{val}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Wallpaper & Glass Studio */}
            <div className={`${panelClass} space-y-4`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-sky-400" />
                  {isAr ? 'الخلفيات والزجاج الشفاف' : 'Wallpapers & Glass'}
                </h3>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadWallpaperFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isAr ? 'رفع صورة من جهازك' : 'Upload Image'}</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  value={customWallpaperInput}
                  onChange={(e) => setCustomWallpaperInput(e.target.value)}
                  placeholder={isAr ? 'ألصق رابط أي صورة خلفية (https://...)' : 'Paste any wallpaper URL (https://...)'}
                  dir="ltr"
                  className="astravex-app-input flex-1 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customWallpaperInput.trim()) {
                      onChangeWallpaper(customWallpaperInput.trim());
                      onNotify(isAr ? 'تم تطبيق الخلفية ✓' : 'Wallpaper applied ✓');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'تطبيق' : 'Apply'}
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => onChangeWallpaper('none')}
                  className={`h-14 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                    wallpaper === 'none'
                      ? 'border-sky-400 bg-sky-500/18 text-sky-300'
                      : isDark
                      ? 'border-white/10 bg-white/5'
                      : 'border-slate-200 bg-slate-100'
                  }`}
                >
                  <EyeOff className="w-4 h-4" />
                  <span>{isAr ? 'بدون خلفية' : 'None'}</span>
                </button>
                {VORTEX_WALLPAPERS.slice(0, 11).map((wp) => {
                  const active = wallpaper === wp.url;
                  const isUrl = wp.url.startsWith('/') || wp.url.startsWith('http');
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => onChangeWallpaper(wp.url)}
                      className={`relative h-14 rounded-xl border overflow-hidden cursor-pointer ${
                        active ? 'border-sky-400 ring-2 ring-sky-400/40' : 'border-white/15'
                      }`}
                      style={
                        isUrl
                          ? { backgroundImage: `url("${wp.url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
                          : { background: 'linear-gradient(135deg, #0ea5e9, #6366f1)' }
                      }
                      title={isAr ? wp.name : wp.nameEn}
                    >
                      <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 text-[9.5px] font-bold bg-black/55 text-white truncate">
                        {isAr ? wp.name : wp.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3 pt-2 border-t border-white/10">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span>{isAr ? 'درجة شفافية الزجاج' : 'Glass Transparency'}</span>
                    <span className="tabular-nums text-sky-400">{transparencyLevel}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={transparencyLevel}
                    onChange={(e) => onChangeTransparencyLevel(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onToggleGlassBlur}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      glassBlurEnabled
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                        : isDark
                        ? 'bg-white/5 text-slate-400 border border-white/10'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isAr ? 'ضبابية الزجاج Blur' : 'Glass Blur'}: {glassBlurEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAnimatedWallpaper}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      animatedWallpaper
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/35'
                        : isDark
                        ? 'bg-white/5 text-slate-400 border border-white/10'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isAr ? 'خلفية متحركة' : 'Animated Wallpaper'}: {animatedWallpaper ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Geometry, Fonts & Bars Layout */}
        {activeTab === 'layout' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${panelClass} space-y-4`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Sliders className="w-4 h-4 text-violet-400" />
                {isAr ? 'هندسة الحواف والخطوط والأحجام' : 'Corners, Typography & Scaling'}
              </h3>

              {/* Corner Radius */}
              <div>
                <div className="text-xs font-bold opacity-75 mb-2">{isAr ? 'استدارة زوايا الواجهة والبطاقات' : 'UI Corner Style'}</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'sharp' as StudioCornerRadius, ar: 'حادة', en: 'Sharp' },
                    { id: 'classic' as StudioCornerRadius, ar: 'كلاسيكي', en: 'Classic' },
                    { id: 'rounded' as StudioCornerRadius, ar: 'ناعم', en: 'Smooth' },
                    { id: 'ultra' as StudioCornerRadius, ar: 'دائري فائق', en: 'Ultra Pill' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ cornerRadius: opt.id })}
                      className={`p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        studioConfig.cornerRadius === opt.id
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : isDark
                          ? 'border-white/10 bg-white/5'
                          : 'border-slate-200 bg-white/75'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Family */}
              <div>
                <div className="text-xs font-bold opacity-75 mb-2 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-sky-400" />
                  <span>{isAr ? 'نوع الخط في المتصفح بالكامل' : 'Browser Font Family'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'jakarta_cairo' as StudioFontFamily, ar: 'Astravex العصري (Cairo)', en: 'Modern (Jakarta + Cairo)' },
                    { id: 'tajawal' as StudioFontFamily, ar: 'تجوّل العربي الأنيق', en: 'Tajawal Clean' },
                    { id: 'mono' as StudioFontFamily, ar: 'خط المبرمجين Mono', en: 'Developer Mono' },
                    { id: 'editorial' as StudioFontFamily, ar: 'كلاسيكي فاخر', en: 'Editorial Serif' },
                    { id: 'system' as StudioFontFamily, ar: 'خط النظام الافتراضي', en: 'System Native' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ fontFamily: f.id })}
                      className={`p-2 rounded-xl border text-xs font-bold cursor-pointer truncate ${
                        studioConfig.fontFamily === f.id
                          ? 'border-indigo-400 bg-indigo-500/20 text-indigo-300'
                          : isDark
                          ? 'border-white/10 bg-white/5'
                          : 'border-slate-200 bg-white/75'
                      }`}
                    >
                      {isAr ? f.ar : f.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font & Display Scale */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span>{isAr ? 'حجم الخط' : 'Font Scale'}</span>
                    <span className="tabular-nums text-sky-400">
                      {fontScaleMode === 'auto' ? (isAr ? 'تلقائي' : 'Auto') : `${customFontScale}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={140}
                    step={5}
                    value={customFontScale}
                    onChange={(e) => {
                      onChangeFontScaleMode('custom');
                      onChangeCustomFontScale(Number(e.target.value));
                    }}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span>{isAr ? 'مقياس العرض والزوم' : 'Display Scale'}</span>
                    <span className="tabular-nums text-indigo-400">
                      {displayScaleMode === 'auto' ? (isAr ? 'تلقائي' : 'Auto') : `${customDisplayScale}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={75}
                    max={130}
                    step={5}
                    value={customDisplayScale}
                    onChange={(e) => {
                      onChangeDisplayScaleMode('custom');
                      onChangeCustomDisplayScale(Number(e.target.value));
                    }}
                    className="w-full accent-indigo-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Sidebar Position, Toolbar & Bottom Bar */}
            <div className={`${panelClass} space-y-4`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                {isAr ? 'تخطيط الأشرطة والمساحة' : 'Bars & Workspace Layout'}
              </h3>

              {/* Sidebar Position */}
              <div>
                <div className="text-xs font-bold opacity-75 mb-2">
                  {isAr ? 'موقع الشريط الجانبي السريع' : 'Quick Access Sidebar Position'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'start' as StudioSidebarPosition, ar: 'البداية (افتراضي)', en: 'Start Side' },
                    { id: 'end' as StudioSidebarPosition, ar: 'الجهة المقابلة', en: 'Opposite Side' },
                    { id: 'hidden' as StudioSidebarPosition, ar: 'مخفي بالكامل', en: 'Hidden' },
                  ].map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ sidebarPosition: pos.id })}
                      className={`p-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        studioConfig.sidebarPosition === pos.id
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : isDark
                          ? 'border-white/10 bg-white/5'
                          : 'border-slate-200 bg-white/75'
                      }`}
                    >
                      {isAr ? pos.ar : pos.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Omnibox Size */}
              <div>
                <div className="text-xs font-bold opacity-75 mb-2">
                  {isAr ? 'حجم شريط العنوان والبحث' : 'Address Bar (Omnibox) Size'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['compact', 'comfortable', 'wide'] as OmniboxSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangeOmniboxSize(sz)}
                      className={`p-2 rounded-xl border text-xs font-bold cursor-pointer capitalize ${
                        omniboxSize === sz
                          ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                          : isDark
                          ? 'border-white/10 bg-white/5'
                          : 'border-slate-200 bg-white/75'
                      }`}
                    >
                      {sz === 'compact' ? (isAr ? 'مضغوط' : 'Compact') : sz === 'comfortable' ? (isAr ? 'مريح' : 'Comfortable') : isAr ? 'عريض' : 'Wide'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles for Bars */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                {[
                  {
                    labelAr: 'شريط جانبي مضغوط (أيقونات فقط)',
                    labelEn: 'Compact Icon-Only Sidebar Rail',
                    checked: studioConfig.sidebarCompact,
                    onToggle: () => onChangeStudioConfig({ sidebarCompact: !studioConfig.sidebarCompact }),
                  },
                  {
                    labelAr: 'إظهار شريط المفضلة العلوي',
                    labelEn: 'Show Top Bookmarks Bar',
                    checked: showBookmarksBar,
                    onToggle: onToggleBookmarksBar,
                  },
                ].map((row, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={row.onToggle}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      isDark ? 'border-white/10 bg-white/5 hover:bg-white/8' : 'border-slate-200 bg-white/80 hover:bg-white'
                    }`}
                  >
                    <span>{isAr ? row.labelAr : row.labelEn}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                        row.checked ? 'bg-emerald-500/25 text-emerald-400' : 'bg-slate-500/20 text-slate-400'
                      }`}
                    >
                      {row.checked ? 'ON' : 'OFF'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Home Screen & Brand Identity */}
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${panelClass} space-y-4`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-400" />
                {isAr ? 'الهوية الخاصة والاسم في الرئيسية' : 'Custom Browser Brand & Greeting'}
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold opacity-75 mb-1">
                    {isAr ? 'اسم المتصفح المعروض في الواجهة' : 'Home Hero Brand Name'}
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={studioConfig.brandTitle}
                    onChange={(e) => onChangeStudioConfig({ brandTitle: e.target.value })}
                    placeholder="ASTRAVEX"
                    className="astravex-app-input w-full rounded-xl px-3 py-2 text-sm font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold opacity-75 mb-1">
                    {isAr ? 'العنوان الفرعي تحت الشعار' : 'Subtitle Below Brand'}
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={studioConfig.brandSubtitle}
                    onChange={(e) => onChangeStudioConfig({ brandSubtitle: e.target.value })}
                    placeholder={isAr ? 'متصفح الجيل القادم (اتركه فارغاً للافتراضي)' : 'Next-Gen Browser (leave blank for default)'}
                    className="astravex-app-input w-full rounded-xl px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold opacity-75 mb-1">
                    {isAr ? 'رسالة ترحيب شخصية أعلى الصفحة الرئيسية' : 'Personal Welcome Banner'}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={studioConfig.customGreeting}
                    onChange={(e) => onChangeStudioConfig({ customGreeting: e.target.value })}
                    placeholder={isAr ? 'مثال: أهلاً بك في مساحتك الخاصة ⚡' : 'e.g. Welcome to your custom cockpit ⚡'}
                    className="astravex-app-input w-full rounded-xl px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={`${panelClass} space-y-3`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Eye className="w-4 h-4 text-violet-400" />
                {isAr ? 'إظهار أو إخفاء أي عنصر في الصفحة الرئيسية' : 'Toggle Every Home Screen Module'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: 'homeShowBrandLogo' as const, ar: 'الشعار واسم المتصفح', en: 'Hero Brand Logo' },
                  { key: 'homeShowSearchBar' as const, ar: 'صندوق البحث الكبير', en: 'Hero Search Box' },
                  { key: 'homeShowVisitedTiles' as const, ar: 'مربعات المواقع السريعة', en: 'Quick Site Tiles' },
                  { key: 'homeShowPerfCard' as const, ar: 'بطاقة الأداء و FPS', en: 'FPS & Performance Card' },
                  { key: 'homeShowAiCard' as const, ar: 'بطاقة Astravex AI', en: 'Astravex AI Card' },
                  { key: 'homeShowUpdatesCard' as const, ar: 'بطاقة التحديثات والروابط', en: 'Updates & Links Card' },
                  { key: 'homeShowUtilityStrip' as const, ar: 'شريط الطقس والتركيز والأدوات', en: 'Weather, Focus & News Strip' },
                ].map((mod) => {
                  const enabled = studioConfig[mod.key];
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() => onChangeStudioConfig({ [mod.key]: !enabled })}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        isDark ? 'border-white/10 bg-white/5 hover:bg-white/10' : 'border-slate-200 bg-white/80 hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{isAr ? mod.ar : mod.en}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                          enabled ? 'bg-sky-500/25 text-sky-400' : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        {enabled ? <Check className="w-3 h-3 inline" /> : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: FX Intensity, Ambient Shapes & Interactive Audio */}
        {activeTab === 'fx' && (
          <div className="space-y-4">
            <div className={`${panelClass} space-y-4`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  {isAr ? 'الأشكال الهندسية والخلفيات الحية' : 'Ambient Geometric Shapes & Backdrop'}
                </h3>
                <span className="text-[11px] opacity-65">
                  {isAr ? 'تعمل بتسريع خفيف ولا تؤثر على وضع الألعاب' : 'Lightweight compositor layers · Pauses in Game Mode'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {(
                  [
                    { id: 'geometric', ar: 'أشكال هندسية', en: 'Geometric' },
                    { id: 'hexgrid', ar: 'شبكة سداسية', en: 'Hex Grid' },
                    { id: 'waves', ar: 'موجات ضوئية', en: 'Aurora Waves' },
                    { id: 'orbs', ar: 'هالات ناعمة', en: 'Soft Orbs' },
                    { id: 'off', ar: 'بدون أشكال', en: 'None' },
                  ] as Array<{ id: StudioAmbientShapes; ar: string; en: string }>
                ).map((shapeOpt) => {
                  const selected = (studioConfig.ambientShapes || 'geometric') === shapeOpt.id;
                  return (
                    <button
                      key={shapeOpt.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ ambientShapes: shapeOpt.id })}
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-2 cursor-pointer transition-colors ${
                        selected
                          ? isDark
                            ? 'border-sky-400 bg-sky-500/18 text-sky-200'
                            : 'border-indigo-500 bg-indigo-500/12 text-indigo-900'
                          : isDark
                          ? 'border-white/10 bg-white/5 hover:bg-white/10 text-slate-300'
                          : 'border-slate-200 bg-white/75 hover:bg-white text-slate-800'
                      }`}
                    >
                      <svg viewBox="0 0 64 36" className="w-14 h-8" aria-hidden="true">
                        {shapeOpt.id === 'geometric' && (
                          <>
                            <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.85" />
                            <rect x="38" y="9" width="16" height="16" rx="3" transform="rotate(28 46 17)" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.65" />
                          </>
                        )}
                        {shapeOpt.id === 'hexgrid' && (
                          <>
                            <path d="M16 4 L26 10 L26 20 L16 26 L6 20 L6 10 Z" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
                            <path d="M36 4 L46 10 L46 20 L36 26 L26 20 L26 10 Z" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.85" />
                            <path d="M26 20 L36 26 L36 34 L26 34 L16 26 Z" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.55" />
                          </>
                        )}
                        {shapeOpt.id === 'waves' && (
                          <>
                            <path d="M2 24 Q18 12 32 22 T62 18" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.85" />
                            <path d="M2 30 Q20 20 34 28 T62 24" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.5" />
                          </>
                        )}
                        {shapeOpt.id === 'orbs' && (
                          <>
                            <circle cx="22" cy="18" r="10" fill="currentColor" opacity="0.22" />
                            <circle cx="42" cy="16" r="12" fill="currentColor" opacity="0.16" />
                          </>
                        )}
                        {shapeOpt.id === 'off' && (
                          <line x1="18" y1="18" x2="46" y2="18" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 4" opacity="0.45" />
                        )}
                      </svg>
                      <span className="whitespace-nowrap">{isAr ? shapeOpt.ar : shapeOpt.en}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/10">
                <div>
                  <div className="text-xs font-bold opacity-75 mb-2">
                    {isAr ? 'ملمس وخامة الأسطح والبطاقات' : 'Surface Finish Style'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'crystal', ar: 'كريستال', en: 'Crystal' },
                        { id: 'frost', ar: 'زجاج ضبابي', en: 'Frost' },
                        { id: 'obsidian', ar: 'أوبسيديان', en: 'Obsidian' },
                        { id: 'mesh', ar: 'نقاط شبكية', en: 'Dot Mesh' },
                      ] as Array<{ id: StudioSurfaceFinish; ar: string; en: string }>
                    ).map((fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => onChangeStudioConfig({ surfaceFinish: fin.id })}
                        className={`p-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                          (studioConfig.surfaceFinish || 'crystal') === fin.id
                            ? isDark
                              ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                              : 'border-indigo-500 bg-indigo-500/12 text-indigo-900'
                            : isDark
                            ? 'border-white/10 bg-white/5 text-slate-300'
                            : 'border-slate-200 bg-white/75 text-slate-800'
                        }`}
                      >
                        {isAr ? fin.ar : fin.en}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold opacity-75 mb-2">
                    {isAr ? 'أسلوب حركة التبويبات' : 'Tab Transition Curve'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'smooth', ar: 'انسيابي', en: 'Smooth' },
                        { id: 'snappy', ar: 'سريع خاطف', en: 'Snappy' },
                        { id: 'morph', ar: 'مرن ناعم', en: 'Elastic' },
                      ] as Array<{ id: StudioTabTransition; ar: string; en: string }>
                    ).map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => onChangeStudioConfig({ tabTransition: tr.id })}
                        className={`p-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                          (studioConfig.tabTransition || 'smooth') === tr.id
                            ? isDark
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                              : 'border-emerald-600 bg-emerald-500/12 text-emerald-900'
                            : isDark
                            ? 'border-white/10 bg-white/5 text-slate-300'
                            : 'border-slate-200 bg-white/75 text-slate-800'
                        }`}
                      >
                        {isAr ? tr.ar : tr.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className={`${panelClass} space-y-3`}>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  {isAr ? 'كثافة المؤثرات البصرية والتموجات' : 'Visual FX Intensity & Ripples'}
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'off' as StudioFxIntensity, ar: 'إيقاف تام', en: 'Off' },
                    { id: 'balanced' as StudioFxIntensity, ar: 'متوازن', en: 'Balanced' },
                    { id: 'ultra' as StudioFxIntensity, ar: 'أقصى توهج', en: 'Ultra Cosmic' },
                  ].map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => onChangeStudioConfig({ fxIntensity: fx.id })}
                      className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        studioConfig.fxIntensity === fx.id
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : isDark
                          ? 'border-white/10 bg-white/5 text-slate-300'
                          : 'border-slate-200 bg-white/75 text-slate-800'
                      }`}
                    >
                      {isAr ? fx.ar : fx.en}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onChangeStudioConfig({ clickRipples: !studioConfig.clickRipples })}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white/80'
                  }`}
                >
                  <span>{isAr ? 'تموجات كريستالية عند النقر بالماوس' : 'Crystal Click Ripples'}</span>
                  <span className={studioConfig.clickRipples ? 'text-emerald-500' : 'text-slate-400'}>
                    {studioConfig.clickRipples ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStudioConfig({ cursorSpotlight: !studioConfig.cursorSpotlight })}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white/80'
                  }`}
                >
                  <span>{isAr ? 'هالة ضوئية ناعمة تتبع المؤشر' : 'Cursor Spotlight Halo'}</span>
                  <span className={studioConfig.cursorSpotlight ? 'text-sky-500' : 'text-slate-400'}>
                    {studioConfig.cursorSpotlight ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleLowPowerMotion}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    isDark ? 'border-white/10 bg-white/5' : 'border-slate-200 bg-white/80'
                  }`}
                >
                  <span>{isAr ? 'وضع تقليل الحركة لتوفير البطارية' : 'Low Power Reduced Motion'}</span>
                  <span className={lowPowerMotion ? 'text-amber-500' : 'text-slate-400'}>
                    {lowPowerMotion ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <div className={`${panelClass} space-y-4`}>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  {studioConfig.uiClickSounds ? (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  {isAr ? 'المؤثرات الصوتية للواجهة' : 'Interactive UI Sound Effects'}
                </h3>
                <p className="text-xs opacity-75">
                  {isAr
                    ? 'تشغيل نغمة كريستالية ناعمة عند الضغط على الأزرار والتنقل بين التبويبات بدون أي ملفات خارجية.'
                    : 'Synthesizes a soft WebAudio crystal tone on clicks and tab switches.'}
                </p>
                <button
                  type="button"
                  onClick={() => onChangeStudioConfig({ uiClickSounds: !studioConfig.uiClickSounds })}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    studioConfig.uiClickSounds
                      ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-400'
                      : isDark
                      ? 'border-white/10 bg-white/5'
                      : 'border-slate-200 bg-white/80'
                  }`}
                >
                  <span>{isAr ? 'أصوات النقر التفاعلية' : 'Crystal UI Click Tones'}</span>
                  <span>{studioConfig.uiClickSounds ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Export / Import & Share */}
        {activeTab === 'backup' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`${panelClass} space-y-3`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Download className="w-4 h-4 text-sky-400" />
                {isAr ? 'نسخ أو تصدير تخصيصك الكامل' : 'Export & Share Your Browser Design'}
              </h3>
              <textarea
                readOnly
                value={exportPayload}
                rows={8}
                dir="ltr"
                className="astravex-app-input w-full rounded-xl p-3 font-mono text-[11px] outline-none resize-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(exportPayload).catch(() => {});
                    onNotify(isAr ? 'تم نسخ كود التخصيص الكامل ✓' : 'Customization JSON copied ✓');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'نسخ الكود' : 'Copy JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([exportPayload], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'astravex-custom-profile.json';
                    a.click();
                    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تنزيل ملف JSON' : 'Download .json'}</span>
                </button>
              </div>
            </div>

            <div className={`${panelClass} space-y-3`}>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-400" />
                {isAr ? 'استيراد تصميم جاهز (JSON)' : 'Import Custom Profile (JSON)'}
              </h3>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                dir="ltr"
                placeholder='{"version": 1, "studioConfig": { ... }}'
                className="astravex-app-input w-full rounded-xl p-3 font-mono text-[11px] outline-none resize-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleImportProfile}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'تطبيق التصميم المستورد' : 'Apply Imported Profile'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStudioConfig({ ...DEFAULT_ASTRAVEX_STUDIO_CONFIG })}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'استعادة التخطيط الافتراضي فقط' : 'Reset Layout Defaults'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
