import React, { useState, useEffect, useMemo } from 'react';
import {
  Gamepad2,
  Search,
  WifiOff,
  Play,
  Box,
} from 'lucide-react';
import {
  OFFLINE_GAMES_580,
  OfflineGameEntry,
  ArchitectureStyle,
  GameEngineType,
  WorldWeatherType,
} from '../data/offlineGames';
import { Unreal3DArena } from '../games3d/Unreal3DArena';
import { OfflineArcadeHub } from './OfflineArcadeHub';
import { AppLanguage, HardwareDiagnosticInfo } from '../types';
import { computeDeviceSpeedProfile } from '../lib/deviceFingerprint';
import { getLanguageDir } from '../lib/i18n';

interface GamesViewProps {
  isDark: boolean;
  isOnline: boolean;
  language?: AppLanguage;
  hardwareInfo?: HardwareDiagnosticInfo | null;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onNavigateHome: () => void;
}

const getCategoryTabs = (isAr: boolean): Array<{ id: string; label: string }> => [
  { id: 'all', label: isAr ? `الكل (${OFFLINE_GAMES_580.length})` : `All (${OFFLINE_GAMES_580.length})` },
  { id: 'realistic', label: isAr ? 'ألعاب 3D واقعية' : 'Realistic 3D' },
  { id: 'arcade', label: isAr ? 'أكشن وخيال 3D' : 'Action & Sci-Fi 3D' },
  { id: '3d_action', label: isAr ? 'سباقات ودبابات' : 'Racing & Tanks' },
  { id: 'sports_sim', label: isAr ? 'رياضة وبولينج' : 'Sports & Bowling' },
  { id: 'strategy_board', label: isAr ? 'شطرنج وداما وإكس أو 3D' : 'Chess, Checkers & XO 3D' },
  { id: 'arcade_scifi', label: isAr ? 'باركور وفضاء' : 'Parkour & Space' },
  { id: 'puzzle_logic', label: isAr ? 'متاهات وألغاز 3D' : 'Mazes & Puzzles 3D' },
];

const PAGE_SIZE = 30;

/**
 * Bespoke procedural 3D-perspective SVG diorama thumbnail unique per game worldSeed,
 * architectureStyle, weather, and engine — zero external assets, instant crisp rendering.
 */
const GameWorldDiorama: React.FC<{ game: OfflineGameEntry }> = ({ game }) => {
  const s = game.worldSeed || game.index * 37;
  const h1 = 22 + (s % 26);
  const h2 = 28 + ((s * 3) % 28);
  const h3 = 20 + ((s * 7) % 24);

  const renderScenery = (arch: ArchitectureStyle) => {
    if (arch === 'skyscrapers') {
      return (
        <g opacity={0.85}>
          <polygon points={`18,90 18,${90 - h1} 38,${86 - h1} 38,90`} fill="#0f172a" stroke={game.primaryColor} strokeWidth="0.6" />
          <polygon points={`42,90 42,${90 - h2} 66,${84 - h2} 66,90`} fill="#1e293b" stroke={game.accentColor} strokeWidth="0.6" />
          <polygon points={`194,90 194,${90 - h3} 214,${86 - h3} 214,90`} fill="#0f172a" stroke={game.primaryColor} strokeWidth="0.6" />
          <polygon points={`220,90 220,${88 - h2} 244,${92 - h2} 244,90`} fill="#1e293b" stroke={game.accentColor} strokeWidth="0.6" />
          <line x1="24" y1={90 - h1 + 6} x2="34" y2={88 - h1 + 6} stroke={game.primaryColor} strokeWidth="1.2" />
          <line x1="48" y1={90 - h2 + 8} x2="60" y2={86 - h2 + 8} stroke={game.accentColor} strokeWidth="1.2" />
          <line x1="226" y1={90 - h2 + 8} x2="238" y2={92 - h2 + 8} stroke={game.primaryColor} strokeWidth="1.2" />
        </g>
      );
    }
    if (arch === 'pines') {
      return (
        <g opacity={0.88}>
          <polygon points="28,44 14,90 42,90" fill="#064e3b" />
          <polygon points="54,32 36,90 72,90" fill="#065f46" />
          <polygon points="208,38 190,90 226,90" fill="#064e3b" />
          <polygon points="234,48 218,90 250,90" fill="#047857" />
        </g>
      );
    }
    if (arch === 'canyons') {
      return (
        <g opacity={0.9}>
          <polygon points="0,90 0,48 34,42 58,90" fill="#7c2d12" />
          <polygon points="22,90 46,54 78,58 92,90" fill="#9a3412" />
          <polygon points="178,90 202,48 232,40 260,55 260,90" fill="#7c2d12" />
        </g>
      );
    }
    if (arch === 'asteroids') {
      return (
        <g opacity={0.9}>
          <polygon points="24,36 40,28 52,44 38,56 20,48" fill="#334155" stroke={game.primaryColor} strokeWidth="0.9" />
          <polygon points="208,26 228,22 238,38 220,48 202,40" fill="#1e293b" stroke={game.accentColor} strokeWidth="0.9" />
          <circle cx={40 + (s % 40)} cy={20} r="1.4" fill="#ffffff" />
          <circle cx={190 + (s % 30)} cy={18} r="1.8" fill={game.primaryColor} />
          <circle cx={90 + (s % 60)} cy={14} r="1.2" fill="#e2e8f0" />
        </g>
      );
    }
    if (arch === 'stadium') {
      return (
        <g opacity={0.88}>
          <path d="M 8,90 L 20,48 L 80,58 L 80,90 Z" fill="#1e293b" stroke={game.primaryColor} strokeWidth="0.8" />
          <path d="M 252,90 L 240,48 L 180,58 L 180,90 Z" fill="#1e293b" stroke={game.accentColor} strokeWidth="0.8" />
          <circle cx="32" cy="40" r="3.5" fill="#fef08a" />
          <circle cx="228" cy="40" r="3.5" fill="#fef08a" />
        </g>
      );
    }
    // pillars
    return (
      <g opacity={0.85}>
        <rect x="20" y="34" width="12" height="56" fill="#1e293b" stroke={game.primaryColor} strokeWidth="0.8" />
        <rect x="48" y="46" width="10" height="44" fill="#0f172a" stroke={game.accentColor} strokeWidth="0.8" />
        <rect x="202" y="42" width="10" height="48" fill="#0f172a" stroke={game.accentColor} strokeWidth="0.8" />
        <rect x="228" y="32" width="12" height="58" fill="#1e293b" stroke={game.primaryColor} strokeWidth="0.8" />
      </g>
    );
  };

  const renderWeatherOverlay = (weather: WorldWeatherType) => {
    if (weather === 'rain_wet') {
      return (
        <g stroke="#bae6fd" strokeWidth="0.8" opacity={0.45}>
          <line x1="40" y1="10" x2="34" y2="28" />
          <line x1="95" y1="18" x2="89" y2="36" />
          <line x1="155" y1="8" x2="149" y2="26" />
          <line x1="210" y1="20" x2="204" y2="38" />
        </g>
      );
    }
    if (weather === 'sunset_dust') {
      return <circle cx="130" cy="76" r="24" fill="#fb923c" opacity={0.28} />;
    }
    if (weather === 'arctic_mist') {
      return <rect x="0" y="64" width="260" height="28" fill="#e0f2fe" opacity={0.18} />;
    }
    if (weather === 'night_neon') {
      return (
        <g opacity={0.5}>
          <circle cx="130" cy="74" r="28" fill={game.primaryColor} opacity={0.18} />
        </g>
      );
    }
    return <circle cx="212" cy="22" r="10" fill="#fde047" opacity={0.45} />;
  };

  const renderHero3DModel = (engine: GameEngineType) => {
    switch (engine) {
      case 'racer3d':
        return (
          <g transform="translate(130, 86)">
            <polygon points="-24,6 -16,-8 16,-8 24,6" fill={game.primaryColor} stroke="#fff" strokeWidth="0.8" />
            <polygon points="-13,-8 -8,-16 8,-16 13,-8" fill="#0f172a" stroke={game.accentColor} strokeWidth="0.8" />
            <rect x="-18" y="0" width="8" height="3.5" rx="1" fill="#ef4444" />
            <rect x="10" y="0" width="8" height="3.5" rx="1" fill="#ef4444" />
            <rect x="-16" y="-19" width="32" height="2.5" fill={game.accentColor} />
          </g>
        );
      case 'shooter3d':
      case 'defense':
        return (
          <g transform="translate(130, 68)">
            <polygon points="0,-16 16,0 0,14 -16,0" fill="#1e293b" stroke={game.primaryColor} strokeWidth="1.2" />
            <rect x="-8" y="-5" width="16" height="5" rx="2" fill={game.accentColor} />
            <line x1="-26" y1="0" x2="-10" y2="0" stroke={game.primaryColor} strokeWidth="1.2" />
            <line x1="10" y1="0" x2="26" y2="0" stroke={game.primaryColor} strokeWidth="1.2" />
            <line x1="0" y1="-26" x2="0" y2="-10" stroke={game.primaryColor} strokeWidth="1.2" />
          </g>
        );
      case 'football':
        return (
          <g transform="translate(130, 74)">
            <polyline points="-38,14 -38,-14 38,-14 38,14" fill="none" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="0" cy="14" r="9" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
            <polygon points="0,8 5,13 3,19 -3,19 -5,13" fill="#0f172a" />
          </g>
        );
      case 'chess':
        return (
          <g transform="translate(130, 82)">
            <polygon points="-46,16 -32,-6 32,-6 46,16" fill="#0f172a" stroke={game.primaryColor} strokeWidth="0.9" />
            <path d="M-12,6 L-8,-14 L8,-14 L12,6 Z" fill={game.primaryColor} stroke="#fff" strokeWidth="0.8" />
            <circle cx="0" cy="-19" r="5.5" fill={game.accentColor} />
          </g>
        );
      case 'flight':
      case 'skyglide':
      case 'space':
        return (
          <g transform="translate(130, 66)">
            <polygon points="0,-20 8,-2 34,10 8,10 5,18 -5,18 -8,10 -34,10 -8,-2" fill={game.primaryColor} stroke="#fff" strokeWidth="0.9" />
            <polygon points="0,-13 4,-2 0,4 -4,-2" fill="#38bdf8" />
            <circle cx="-12" cy="14" r="3" fill={game.accentColor} />
            <circle cx="12" cy="14" r="3" fill={game.accentColor} />
          </g>
        );
      case 'billiards':
        return (
          <g transform="translate(130, 78)">
            <polygon points="-48,16 -36,-10 36,-10 48,16" fill="#065f46" stroke="#78350f" strokeWidth="2" />
            <circle cx="-10" cy="2" r="6" fill="#ffffff" />
            <circle cx="10" cy="-2" r="6" fill={game.accentColor} />
            <circle cx="2" cy="7" r="6" fill={game.primaryColor} />
          </g>
        );
      case 'archery':
        return (
          <g transform="translate(130, 68)">
            <circle cx="0" cy="0" r="20" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
            <circle cx="0" cy="0" r="14" fill="#38bdf8" />
            <circle cx="0" cy="0" r="8" fill="#ef4444" />
            <circle cx="0" cy="0" r="3.5" fill="#facc15" />
          </g>
        );
      case 'checkers':
        return (
          <g transform="translate(130, 80)">
            <polygon points="-46,16 -32,-6 32,-6 46,16" fill="#1e293b" stroke={game.primaryColor} strokeWidth="0.9" />
            <ellipse cx="-14" cy="4" rx="10" ry="5" fill={game.primaryColor} stroke="#fff" strokeWidth="0.8" />
            <ellipse cx="-14" cy="0" rx="10" ry="5" fill={game.primaryColor} stroke="#fff" strokeWidth="0.8" />
            <ellipse cx="14" cy="2" rx="10" ry="5" fill={game.accentColor} stroke="#0f172a" strokeWidth="0.8" />
            <ellipse cx="14" cy="-3" rx="10" ry="5" fill={game.accentColor} stroke="#facc15" strokeWidth="1.2" />
          </g>
        );
      case 'xo_grid':
        return (
          <g transform="translate(130, 70)">
            <rect x="-24" y="-22" width="48" height="44" rx="4" fill="#0f172a" stroke={game.primaryColor} strokeWidth="1.1" />
            <line x1="-8" y1="-22" x2="-8" y2="22" stroke="#475569" strokeWidth="1.2" />
            <line x1="8" y1="-22" x2="8" y2="22" stroke="#475569" strokeWidth="1.2" />
            <line x1="-24" y1="-7" x2="24" y2="-7" stroke="#475569" strokeWidth="1.2" />
            <line x1="-24" y1="8" x2="24" y2="8" stroke="#475569" strokeWidth="1.2" />
            <line x1="-20" y1="-18" x2="-12" y2="-10" stroke={game.primaryColor} strokeWidth="2.2" />
            <line x1="-12" y1="-18" x2="-20" y2="-10" stroke={game.primaryColor} strokeWidth="2.2" />
            <circle cx="0" cy="0.5" r="4.5" fill="none" stroke={game.accentColor} strokeWidth="2.2" />
            <line x1="12" y1="11" x2="20" y2="19" stroke={game.primaryColor} strokeWidth="2.2" />
            <line x1="20" y1="11" x2="12" y2="19" stroke={game.primaryColor} strokeWidth="2.2" />
          </g>
        );
      case 'bowling':
        return (
          <g transform="translate(130, 78)">
            <polygon points="-38,16 -16,-14 16,-14 38,16" fill="#b45309" stroke="#fde68a" strokeWidth="0.9" opacity={0.9} />
            <path d="M-8,-4 L-5,-18 L-2,-4 Z" fill="#ffffff" stroke="#ef4444" strokeWidth="0.7" />
            <path d="M-2,-6 L1,-20 L4,-6 Z" fill="#ffffff" stroke="#ef4444" strokeWidth="0.7" />
            <path d="M4,-4 L7,-18 L10,-4 Z" fill="#ffffff" stroke="#ef4444" strokeWidth="0.7" />
            <circle cx="-2" cy="9" r="8" fill={game.primaryColor} stroke="#fff" strokeWidth="0.9" />
          </g>
        );
      case 'tanks3d':
        return (
          <g transform="translate(130, 78)">
            <rect x="-26" y="-4" width="52" height="16" rx="3" fill={game.primaryColor} stroke="#0f172a" strokeWidth="1" />
            <rect x="-14" y="-14" width="28" height="11" rx="2" fill={game.accentColor} stroke="#fff" strokeWidth="0.8" />
            <rect x="10" y="-11" width="24" height="4" rx="1.5" fill="#cbd5e1" />
            <circle cx="-18" cy="12" r="4" fill="#1e293b" />
            <circle cx="0" cy="12" r="4" fill="#1e293b" />
            <circle cx="18" cy="12" r="4" fill="#1e293b" />
          </g>
        );
      case 'parkour3d':
        return (
          <g transform="translate(130, 74)">
            <rect x="-46" y="4" width="24" height="6" rx="2" fill={game.primaryColor} />
            <rect x="-10" y="-6" width="26" height="6" rx="2" fill={game.accentColor} />
            <rect x="26" y="-15" width="22" height="6" rx="2" fill={game.primaryColor} />
            <circle cx="2" cy="-16" r="5" fill="#facc15" stroke="#fff" strokeWidth="0.9" />
          </g>
        );
      case 'fruit3d':
        return (
          <g transform="translate(130, 68)">
            <circle cx="-16" cy="-4" r="10" fill="#ef4444" stroke="#fff" strokeWidth="0.8" />
            <circle cx="14" cy="-8" r="9" fill="#22c55e" stroke="#fff" strokeWidth="0.8" />
            <circle cx="2" cy="12" r="8" fill="#facc15" stroke="#fff" strokeWidth="0.8" />
            <line x1="-28" y1="14" x2="28" y2="-16" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'maze3d':
        return (
          <g transform="translate(130, 72)">
            <rect x="-26" y="-20" width="52" height="40" rx="3" fill="#0f172a" stroke={game.primaryColor} strokeWidth="1.4" />
            <path d="M-26,-5 L0,-5 M12,-20 L12,6 M-12,6 L-12,20" stroke={game.primaryColor} strokeWidth="3" />
            <circle cx="-16" cy="-12" r="5" fill="#f8fafc" />
            <polygon points="18,12 22,6 26,12 22,18" fill={game.accentColor} />
          </g>
        );
      case 'pong3d':
        return (
          <g transform="translate(130, 76)">
            <rect x="-42" y="-14" width="84" height="28" rx="3" fill="#090f24" stroke={game.primaryColor} strokeWidth="1" />
            <rect x="-36" y="-8" width="5" height="16" rx="2" fill={game.primaryColor} />
            <rect x="31" y="-8" width="5" height="16" rx="2" fill={game.accentColor} />
            <circle cx="0" cy="0" r="4.5" fill="#ffffff" />
          </g>
        );
      default:
        return (
          <g transform="translate(130, 72)">
            <polygon points="0,-18 18,-8 18,12 0,22 -18,12 -18,-8" fill={game.primaryColor} stroke="#fff" strokeWidth="1" />
            <polygon points="0,-18 18,-8 0,2 -18,-8" fill={game.accentColor} opacity={0.9} />
            <polygon points="0,2 18,-8 18,12 0,22" fill="#0f172a" opacity={0.45} />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 260 112"
      className="w-full h-28 block"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky-${game.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={game.skyTop} />
          <stop offset="100%" stopColor={game.skyBottom} />
        </linearGradient>
      </defs>
      <rect width="260" height="112" fill={`url(#sky-${game.id})`} />
      {renderWeatherOverlay(game.weather)}
      {renderScenery(game.architectureStyle)}
      {/* Ground perspective grid */}
      <polygon points="0,90 260,90 260,112 0,112" fill="#090d1a" opacity={0.86} />
      <polygon points="108,90 152,90 210,112 50,112" fill={game.primaryColor} opacity={0.14} />
      <line x1="130" y1="90" x2="130" y2="112" stroke={game.accentColor} strokeWidth="1.2" strokeDasharray="4 3" />
      <line x1="0" y1="90" x2="260" y2="90" stroke={game.primaryColor} strokeWidth="0.9" opacity={0.65} />
      {renderHero3DModel(game.engine)}
    </svg>
  );
};

export const GamesView: React.FC<GamesViewProps> = ({
  isDark,
  isOnline,
  language = 'ar',
  hardwareInfo,
  isFullscreen,
  onToggleFullscreen,
  onNavigateHome,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const categoryTabs = useMemo(() => getCategoryTabs(isAr), [isAr]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [activeGame, setActiveGame] = useState<OfflineGameEntry | null>(null);
  const deviceSpeed = useMemo(() => computeDeviceSpeedProfile(hardwareInfo), [hardwareInfo]);

  const featuredGames = useMemo(() => {
    const picks = [
      OFFLINE_GAMES_580.find((g) => g.engine === 'racer3d' && g.realism === 'realistic') ?? OFFLINE_GAMES_580.find((g) => g.engine === 'racer3d'),
      OFFLINE_GAMES_580.find((g) => g.engine === 'shooter3d' && g.realism === 'realistic') ?? OFFLINE_GAMES_580.find((g) => g.engine === 'shooter3d'),
      OFFLINE_GAMES_580.find((g) => g.engine === 'tanks3d'),
      OFFLINE_GAMES_580.find((g) => g.engine === 'chess'),
      OFFLINE_GAMES_580.find((g) => g.engine === 'checkers'),
    ];
    return picks.filter((g): g is OfflineGameEntry => Boolean(g));
  }, []);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return OFFLINE_GAMES_580.filter((g) => {
      if (filter === 'realistic' && g.realism !== 'realistic') return false;
      if (filter === 'arcade' && g.realism !== 'arcade') return false;
      if (
        (filter === '3d_action' ||
          filter === 'sports_sim' ||
          filter === 'strategy_board' ||
          filter === 'arcade_scifi' ||
          filter === 'puzzle_logic') &&
        g.category !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.titleEn.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.subtitleEn.toLowerCase().includes(q) ||
        g.worldLabel.toLowerCase().includes(q) ||
        g.worldLabelEn.toLowerCase().includes(q) ||
        g.engine.toLowerCase().includes(q) ||
        String(g.index) === q
      );
    });
  }, [search, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedGames = filteredGames.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, filter]);

  if (activeGame) {
    return (
      <Unreal3DArena
        game={activeGame}
        isDark={isDark}
        language={language}
        deviceSpeed={deviceSpeed}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onExit={() => setActiveGame(null)}
      />
    );
  }

  return (
    <div
      dir={dir}
      className={`astravex-app-shell flex-1 flex flex-col overflow-y-auto vortex-smooth-scroll p-4 sm:p-8 ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className={`flex items-center justify-between flex-wrap gap-3 pb-4 border-b ${isDark ? 'border-white/10' : 'border-slate-300/60'}`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <Gamepad2 className="w-4 h-4" />
              <span dir="ltr">astravex://games</span>
              <span className="text-slate-400">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <WifiOff className="w-3.5 h-3.5" />
                <span>{isAr ? 'تعمل أوفلاين بالكامل' : 'Works 100% Offline'}</span>
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-sky-600 dark:text-sky-400 flex items-center gap-1">
                <Box className="w-3.5 h-3.5" />
                <span>{isAr ? 'محرك Unreal-Grade PBR 3D + وضع البطاطا' : 'Unreal-Grade PBR 3D + Lite Mode'}</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isAr
                ? `ألعاب Astravex الثلاثية الأبعاد (${OFFLINE_GAMES_580.length} لعبة 3D أصلية بدون تكرار)`
                : `Astravex 3D Games (${OFFLINE_GAMES_580.length} Unique Native 3D Titles)`}
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {!isOnline
                ? isAr
                  ? `أنت الآن بدون إنترنت — ${OFFLINE_GAMES_580.length} لعبة 3D متنوعة وفريدة بتصميم مختلف ووضع البطاطا السريع!`
                  : `You are offline — ${OFFLINE_GAMES_580.length} unique 3D games ready to play locally with fast Lite mode!`
                : isAr
                ? 'كل لعبة فريدة بمجسمات 3D خاصة وإضاءة PBR بدون نسخ مكررة، مع تشغيل فوري على جهازك.'
                : 'Every title features distinct 3D models and PBR lighting with zero duplicates, running natively on your device.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateHome}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
          >
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
        </div>

        {/* Instant 60fps Offline Arcade Hub (6 Fun Playable Games) */}
        <OfflineArcadeHub isDark={isDark} isAr={isAr} />

        {/* Search & Filter Row */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="astravex-app-input flex items-center gap-2 px-4 py-2.5 rounded-2xl flex-1">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAr
                  ? 'ابحث بين الألعاب الفريدة (دبابات، باركور، فواكه، متاهة، بينغ بونغ، سباق، شطرنج...)'
                  : 'Search unique 3D games (tanks, parkour, fruit, maze, pong, racing, chess...)'
              }
              className="flex-1 bg-transparent text-xs sm:text-sm outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'astravex-app-card text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Featured Quick-Launch Strip */}
        {featuredGames.length > 0 && (
          <div className="space-y-2">
            <div className={`flex items-center justify-between text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
              <span>{isAr ? 'تشغيل فوري للألعاب الأكثر طلباً (واقعية ولوحية سريعة 3D)' : 'Instant Launch Top Picks (Realistic & Classic 3D)'}</span>
              <span dir="ltr" className="text-[11px] text-sky-600 dark:text-sky-400">1-Click Instant Play</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {featuredGames.map((fg) => (
                <button
                  key={`feat-${fg.id}`}
                  type="button"
                  onClick={() => setActiveGame(fg)}
                  className="astravex-app-card p-3 rounded-xl text-start flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{isAr ? fg.title : fg.titleEn}</div>
                    <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {fg.realism === 'realistic' ? (isAr ? 'واقعية 3D' : 'Realistic 3D') : (isAr ? 'كلاسيكية 3D' : 'Classic 3D')} · {fg.engine}
                    </div>
                  </div>
                  <Play className="w-4 h-4 text-sky-500 shrink-0 fill-current" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Games Grid (Zero-Pill Metadata + Bespoke 3D Diorama Previews) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {pagedGames.map((game) => (
            <div
              key={game.id}
              className="astravex-fast-card astravex-app-card rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative overflow-hidden border-b border-white/10">
                  <GameWorldDiorama game={game} />
                  <div className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between text-[11px] font-bold text-white">
                    <span className="truncate">{isAr ? game.worldLabel : game.worldLabelEn}</span>
                    <span className="font-mono text-sky-300 shrink-0" dir="ltr">
                      3D PBR
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-1.5">
                  <h3 className="text-sm font-bold leading-snug line-clamp-1">{isAr ? game.title : game.titleEn}</h3>
                  <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    #{game.index} · {game.realism === 'realistic' ? (isAr ? '3D واقعية' : '3D Realistic') : (isAr ? '3D أركيد' : '3D Arcade')} · {isAr ? game.difficulty : game.difficultyEn}
                  </div>
                  <div className={`flex items-center justify-between text-[11px] pt-0.5 gap-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    <span className="truncate">{isAr ? game.subtitle : game.subtitleEn}</span>
                    <span dir="ltr" className="font-mono shrink-0">
                      {game.engine}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-3.5 pb-3.5">
                <button
                  type="button"
                  onClick={() => setActiveGame(game)}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isAr ? 'تشغيل فوري 3D' : 'Play 3D Now'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between flex-wrap gap-3 pt-2 pb-8">
          <span className={`text-xs tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {isAr
              ? `عرض ${pagedGames.length} من أصل ${filteredGames.length} لعبة 3D (صفحة ${safePage} من ${totalPages})`
              : `Showing ${pagedGames.length} of ${filteredGames.length} 3D games (Page ${safePage} of ${totalPages})`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="astravex-app-card px-3 py-1.5 rounded-xl disabled:opacity-35 text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'السابق' : 'Previous'}
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-white text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'التالي' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
