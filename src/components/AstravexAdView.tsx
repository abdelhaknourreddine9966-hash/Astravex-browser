import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Download,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';
import {
  FULL_AD_CHAPTERS,
  FULL_AD_DURATION,
  FullAdSfxCallbacks,
  FullAdState,
  createFullAdState,
  renderFullAdFrame,
  scheduleFullAdAudio,
} from '../lib/fullAdShowcase';
import {
  EXTRA_AD_CHAPTERS,
  EXTRA_AD_DURATION,
  ExtraAdState,
  createExtraAdState,
  renderExtraAdFrame,
  scheduleExtraAdAudio,
} from '../lib/extraAdShowcase';

interface AstravexAdViewProps {
  isDark: boolean;
  language?: AppLanguage;
  onNavigateHome: () => void;
  onSpawnTestTabs?: () => void;
  tabMuted?: boolean;
  isTabActive?: boolean;
}

type AdVideoId = 'full' | 'features' | 'speed';

const TOTAL_DURATION = 18.0;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const CHAPTERS = [
  { id: 'chrome', start: 0, end: 2.0, labelAr: 'كروم + الماوس إلى +', labelEn: 'Chrome & Cursor to +' },
  { id: 'flood', start: 2.0, end: 7.6, labelAr: '8 تبويبات فقط = 100%', labelEn: '8 Tabs Only = Overload' },
  { id: 'boom', start: 7.6, end: 9.6, labelAr: 'انفجار الاستهلاك', labelEn: 'Overload Explosion' },
  { id: 'crash', start: 9.6, end: 12.2, labelAr: 'شاشة سوداء + أخطاء', labelEn: 'Black Crash Screen' },
  { id: 'astravex', start: 12.2, end: 18.0, labelAr: 'Astravex: مليون تاب · 0% استهلاك', labelEn: 'Astravex: 1M Tabs · Green 0%' },
];

export const AstravexAdView: React.FC<AstravexAdViewProps> = ({
  isDark,
  language = 'ar',
  onNavigateHome,
  onSpawnTestTabs,
  tabMuted = false,
  isTabActive = true,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedVideo, setSelectedVideo] = useState<AdVideoId>('full');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(tabMuted);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isExportingMp4, setIsExportingMp4] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMsg, setExportMsg] = useState('');
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const selectedVideoRef = useRef<AdVideoId>('full');
  const fullAdStateRef = useRef<FullAdState>(createFullAdState());
  const extraAdStateRef = useRef<ExtraAdState>(createExtraAdState());
  const timeRef = useRef(0);
  const playingRef = useRef(true);
  const mutedRef = useRef(tabMuted);
  const rateRef = useRef(1);
  const particlesRef = useRef<Particle[]>([]);
  const explodedRef = useRef(false);
  const lastTabTickRef = useRef(0);
  const lastChromeTabRef = useRef(1);
  const lastAlarmRef = useRef(0);
  const prevCrashLineRef = useRef(-1);
  const axPeakPlayedRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevPhaseRef = useRef<string>('');
  const exportFrameRef = useRef<
    ((targetCtx: CanvasRenderingContext2D, t: number, dt: number, particlesList: Particle[]) => void) | null
  >(null);
  const exportFullFrameRef = useRef<
    ((targetCtx: CanvasRenderingContext2D, t: number, dt: number, fState: FullAdState) => void) | null
  >(null);
  const exportExtraFrameRef = useRef<
    ((targetCtx: CanvasRenderingContext2D, t: number, eState: ExtraAdState) => void) | null
  >(null);

  const isTabActiveRef = useRef(isTabActive);
  isTabActiveRef.current = isTabActive;
  const isArRef = useRef(isAr);
  isArRef.current = isAr;

  useEffect(() => {
    setIsMuted(tabMuted);
  }, [tabMuted]);

  selectedVideoRef.current = selectedVideo;
  playingRef.current = isPlaying;
  mutedRef.current = isMuted || tabMuted;
  rateRef.current = playbackRate;

  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    if (isMuted || tabMuted) {
      if (ctx.state === 'running') void ctx.suspend().catch(() => {});
    } else if (isPlaying && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }, [isMuted, tabMuted, isPlaying]);

  const ensureAudioCtx = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === 'undefined') return null;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current
          .resume()
          .then(() => {
            if (audioCtxRef.current?.state === 'running') {
              setAudioUnlocked(true);
            }
          })
          .catch(() => {});
      } else if (audioCtxRef.current.state === 'running') {
        setAudioUnlocked(true);
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playTone = useCallback(
    (freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.05, slideTo?: number) => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
        }
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch {}
    },
    [ensureAudioCtx]
  );

  // Mechanical mouse click + rising overload synth for Chrome tabs 2..8
  const playChromeTabSfx = useCallback(
    (tabNum: number) => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        // Mouse click transient
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(1150, now);
        clickOsc.frequency.exponentialRampToValueAtTime(240, now + 0.035);
        clickGain.gain.setValueAtTime(0.09, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(now);
        clickOsc.stop(now + 0.042);

        // Escalating warning tone as RAM climbs across 8 tabs
        const warnOsc = ctx.createOscillator();
        const warnGain = ctx.createGain();
        warnOsc.type = tabNum >= 6 ? 'sawtooth' : 'square';
        const baseFreq = 280 + tabNum * 75;
        warnOsc.frequency.setValueAtTime(baseFreq, now + 0.015);
        warnOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.14);
        warnGain.gain.setValueAtTime(0.045 + tabNum * 0.006, now + 0.015);
        warnGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
        warnOsc.connect(warnGain);
        warnGain.connect(ctx.destination);
        warnOsc.start(now + 0.015);
        warnOsc.stop(now + 0.16);

        // Sub-bass strain thud
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(110 - tabNum * 4, now);
        subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        subGain.gain.setValueAtTime(0.08, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        subOsc.connect(subGain);
        subGain.connect(ctx.destination);
        subOsc.start(now);
        subOsc.stop(now + 0.14);
      } catch {}
    },
    [ensureAudioCtx]
  );

  // Urgent warning pulse when Chrome nears 100%
  const playAlarmPulseSfx = useCallback(() => {
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(660, now + 0.06);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch {}
  }, [ensureAudioCtx]);

  // Layered 3-part Explosion SFX (Sub-bass drop + Filtered noise blast + Crackle)
  const playExplosionSound = useCallback(() => {
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;

      // 1. Deep Sub-Bass Drop
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(175, now);
      sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
      subGain.gain.setValueAtTime(0.24, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.92);

      // 2. Filtered White-Noise Shockwave Blast
      const sampleCount = Math.floor(ctx.sampleRate * 0.95);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(110, now + 0.85);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.32, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.94);
    } catch {}
  }, [ensureAudioCtx]);

  // Glitch/system crash chime for black screen error lines
  const playCrashErrorSound = useCallback(
    (idx: number) => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        const f = Math.max(95, 290 - idx * 32);
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.14);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      } catch {}
    },
    [ensureAudioCtx]
  );

  // Bright sci-fi warp shimmer when Astravex appears
  const playAstravexWarpSfx = useCallback(() => {
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const notes = [330, 440, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        const start = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq * 0.88, start);
        osc.frequency.exponentialRampToValueAtTime(freq, start + 0.28);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.5);
      });
    } catch {}
  }, [ensureAudioCtx]);

  // Crisp crystal click as Astravex opens tabs toward 1,000,000
  const playAstravexTabChime = useCallback(
    (progress: number) => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(760 + progress * 680, now);
        osc.frequency.exponentialRampToValueAtTime(1180 + progress * 720, now + 0.035);
        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.045);
      } catch {}
    },
    [ensureAudioCtx]
  );

  // Triumphant emerald chord when hitting 1,000,000 TABS
  const playMillionDoneChord = useCallback(() => {
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    } catch {}
  }, [ensureAudioCtx]);

  const buildExplosionParticles = useCallback((cx: number, cy: number): Particle[] => {
    const palette = ['#ef4444', '#f97316', '#facc15', '#ffffff', '#fb7185', '#fb923c'];
    const list: Particle[] = [];
    for (let i = 0; i < 125; i++) {
      const angle = (Math.PI * 2 * i) / 125 + (Math.random() - 0.5) * 0.28;
      const speed = 130 + Math.random() * 580;
      list.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 13,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.95 + Math.random() * 0.95,
      });
    }
    return list;
  }, []);

  const spawnExplosionParticles = useCallback(
    (cx: number, cy: number) => {
      particlesRef.current = buildExplosionParticles(cx, cy);
    },
    [buildExplosionParticles]
  );

  const seekTo = useCallback(
    (sec: number) => {
      ensureAudioCtx();
      const vid = selectedVideoRef.current;
      const maxDur =
        vid === 'full' ? FULL_AD_DURATION : vid === 'features' ? EXTRA_AD_DURATION : TOTAL_DURATION;
      const clamped = Math.max(0, Math.min(maxDur, sec));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      explodedRef.current = clamped >= 7.6;
      if (clamped < 7.6) {
        particlesRef.current = [];
      }
      fullAdStateRef.current = createFullAdState();
      fullAdStateRef.current.chromeTabsExploded = clamped >= 9.8;
      fullAdStateRef.current.pcVirusExploded = clamped >= 17.2;
      fullAdStateRef.current.virusZapped = clamped >= 27.0;

      extraAdStateRef.current = createExtraAdState();
      extraAdStateRef.current.freezeTriggered = clamped >= 2.0;
      extraAdStateRef.current.wakeTriggered = clamped >= 4.7;
      extraAdStateRef.current.offlineSaved = clamped >= 9.1;

      lastTabTickRef.current = 0;
      lastChromeTabRef.current = 1;
      lastAlarmRef.current = 0;
      prevCrashLineRef.current = -1;
      axPeakPlayedRef.current = clamped >= 16.2;
      prevPhaseRef.current = '';
    },
    [ensureAudioCtx]
  );

  const handleSwitchVideo = (vid: AdVideoId) => {
    setSelectedVideo(vid);
    selectedVideoRef.current = vid;
    timeRef.current = 0;
    setCurrentTime(0);
    explodedRef.current = false;
    particlesRef.current = [];
    fullAdStateRef.current = createFullAdState();
    extraAdStateRef.current = createExtraAdState();
    lastTabTickRef.current = 0;
    lastChromeTabRef.current = 1;
    lastAlarmRef.current = 0;
    prevCrashLineRef.current = -1;
    axPeakPlayedRef.current = false;
    prevPhaseRef.current = '';
    setExportMsg('');
    setIsPlaying(true);
    playTone(580, 0.09, 'triangle', 0.04, 860);
  };

  const handleRestart = () => {
    seekTo(0);
    setIsPlaying(true);
    playTone(540, 0.08, 'triangle', 0.045, 840);
  };

  useEffect(() => {
    const unlock = () => {
      ensureAudioCtx();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [ensureAudioCtx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mainCtx = canvas.getContext('2d');
    if (!mainCtx) return;
    let ctx: CanvasRenderingContext2D = mainCtx;

    let rafId = 0;
    let lastTs = performance.now();
    let uiTimer = 0;

    const axLogoImg = new Image();
    axLogoImg.src = '/assets/aistudio/20261204_150710_ba76f0ce.jpg';

    const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number,
      fill?: string,
      stroke?: string,
      lineWidth = 1.5
    ) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const drawCursor = (
      x: number,
      y: number,
      clicking: boolean,
      ringColor = 'rgba(239, 68, 68, 0.85)'
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (clicking) {
        ctx.scale(0.86, 0.86);
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 28);
      ctx.lineTo(7, 22);
      ctx.lineTo(13, 33);
      ctx.lineTo(18, 30);
      ctx.lineTo(12, 19);
      ctx.lineTo(21, 19);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.restore();
    };

    const drawUsageGaugeIcon = (
      cx: number,
      cy: number,
      usagePct: number,
      tiltDeg: number,
      shakeAmt: number,
      mode: 'chrome' | 'astravex',
      labelTop: string,
      labelBottom: string
    ) => {
      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;

      ctx.save();
      ctx.translate(cx + sx, cy + sy);
      ctx.rotate((tiltDeg * Math.PI) / 180);

      let mainColor = '#38bdf8';
      let glowColor = 'rgba(56, 189, 248, 0.35)';
      if (mode === 'astravex') {
        mainColor = '#10b981';
        glowColor = 'rgba(16, 185, 129, 0.48)';
      } else if (usagePct >= 65) {
        mainColor = '#ef4444';
        glowColor = 'rgba(239, 68, 68, 0.6)';
      } else if (usagePct >= 35) {
        mainColor = '#f59e0b';
        glowColor = 'rgba(245, 158, 11, 0.45)';
      }

      // Outer aura
      const aura = ctx.createRadialGradient(0, 0, 24, 0, 0, 125);
      aura.addColorStop(0, glowColor);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 125, 0, Math.PI * 2);
      ctx.fill();

      // Core rounded icon card
      drawRoundedRect(-76, -76, 152, 152, 32, mode === 'astravex' ? '#052e22' : '#18181b', mainColor, 4);

      // Ring gauge
      ctx.beginPath();
      ctx.arc(0, -10, 44, -Math.PI * 0.85, Math.PI * 0.85);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      const fillSpan = Math.max(0.05, (usagePct / 100) * Math.PI * 1.7);
      ctx.beginPath();
      ctx.arc(0, -10, 44, -Math.PI * 0.85, -Math.PI * 0.85 + fillSpan);
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Center CPU/Gauge Percentage
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mode === 'astravex' ? '0%' : `${Math.round(usagePct)}%`, 0, -10);

      ctx.fillStyle = mainColor;
      ctx.font = '800 13px "Cairo", system-ui, sans-serif';
      ctx.fillText(labelTop, 0, 42);

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '700 11px "Cairo", system-ui, sans-serif';
      ctx.fillText(labelBottom, 0, 60);

      ctx.restore();
    };

    const drawFrame = (
      t: number,
      dt: number,
      W: number,
      H: number,
      particlesList: Particle[],
      emitSfx: boolean
    ) => {
      ctx.clearRect(0, 0, W, H);

      // Determine current scene
      const phase =
        t < 2.0 ? 'chrome' : t < 7.6 ? 'flood' : t < 9.6 ? 'boom' : t < 12.2 ? 'crash' : 'astravex';

      if (emitSfx && phase !== prevPhaseRef.current) {
        if (phase === 'boom' && !explodedRef.current) {
          explodedRef.current = true;
          spawnExplosionParticles(W / 2, H / 2 + 25);
          playExplosionSound();
        } else if (phase === 'crash') {
          prevCrashLineRef.current = -1;
          playTone(115, 0.35, 'sawtooth', 0.09, 65);
        } else if (phase === 'astravex') {
          axPeakPlayedRef.current = false;
          playAstravexWarpSfx();
        } else if (phase === 'chrome') {
          lastChromeTabRef.current = 1;
          playTone(320, 0.12, 'sine', 0.035, 480);
        }
        prevPhaseRef.current = phase;
      }

      // ------------------------------------------------------------------
      // SCENES 1, 2, 3: CHROME WINDOW + 8 TABS OVERLOAD -> RED TILTING ICON -> BOOM
      // ------------------------------------------------------------------
      if (t < 9.6) {
        const tabProgress = t < 2.0 ? 0 : Math.min(1, (t - 2.0) / 5.4);
        const tabCount = Math.max(1, Math.min(8, 1 + Math.floor(tabProgress * 7.99)));

        const shakeGlobal =
          t >= 7.6
            ? Math.max(0, 1 - (t - 7.6) / 1.1) * 22
            : tabCount >= 5
            ? ((tabCount - 4) / 4) * 7.5
            : 0;

        ctx.save();
        if (shakeGlobal > 0) {
          ctx.translate((Math.random() - 0.5) * shakeGlobal, (Math.random() - 0.5) * shakeGlobal);
        }

        // Studio dark backdrop with animated subtle grid
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#070b14');
        bg.addColorStop(1, '#111827');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < W; gx += 48) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }

        // Chrome Browser Window
        const winX = 64;
        const winY = 40;
        const winW = W - 128;
        const winH = H - 80;
        drawRoundedRect(
          winX,
          winY,
          winW,
          winH,
          18,
          '#f1f5f9',
          tabCount >= 6 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(255,255,255,0.22)',
          2
        );

        // Chrome Top Tab Strip
        drawRoundedRect(winX, winY, winW, 58, 18, '#dee1e6');
        ctx.fillRect(winX, winY + 34, winW, 24);

        // Traffic lights
        ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(winX + 26 + idx * 20, winY + 26, 6.5, 0, Math.PI * 2);
          ctx.fill();
        });

        // Play discrete mouse-click + overload SFX for every Chrome tab (2..8)
        if (emitSfx && phase === 'flood' && tabCount > lastChromeTabRef.current) {
          lastChromeTabRef.current = tabCount;
          playChromeTabSfx(tabCount);
        }
        // Urgent alarm pulse at tabs 6, 7, 8
        if (emitSfx && phase === 'flood' && tabCount >= 6 && Math.floor(t * 4.5) !== lastAlarmRef.current) {
          lastAlarmRef.current = Math.floor(t * 4.5);
          playAlarmPulseSfx();
        }

        // Draw the 8 Chrome Tabs with real heavy labels & GB heat pills
        const chromeLabels = [
          'YouTube 4K',
          'Docs Sheet',
          'Maps 3D',
          'Meet HD',
          'Dashboard',
          'Analytics',
          'Live Stream',
          'Tab 8 💥',
        ];
        const stripStartX = winX + 92;
        const stripMaxW = winW - 190;
        const singleTabW = Math.min(138, stripMaxW / 8.2);
        for (let i = 0; i < tabCount; i++) {
          const tx = stripStartX + i * singleTabW;
          const isLast = i === tabCount - 1;
          const heatFill =
            tabCount >= 7 ? '#fca5a5' : tabCount >= 5 ? '#fecaca' : isLast ? '#ffffff' : '#d5dbe4';
          drawRoundedRect(
            tx + 1.5,
            winY + 11,
            Math.max(24, singleTabW - 3),
            46,
            9,
            heatFill,
            tabCount >= 6 ? 'rgba(220, 38, 38, 0.45)' : 'rgba(15, 23, 42, 0.08)',
            1
          );
          ctx.fillStyle = tabCount >= 6 ? '#991b1b' : '#334155';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(chromeLabels[i] || `Tab ${i + 1}`, tx + 8, winY + 26);

          // Per-tab heavy RAM pill (2.0 GB each -> 8 tabs = 16 GB!)
          ctx.fillStyle = tabCount >= 6 ? '#dc2626' : '#64748b';
          ctx.font = '800 9px monospace';
          ctx.fillText('2.0 GB', tx + 8, winY + 44);
        }

        // Chrome '+' New Tab Button
        const plusX = Math.min(winX + winW - 58, stripStartX + tabCount * singleTabW + 18);
        const plusY = winY + 32;
        const clickPulse = t >= 1.95 && t < 7.55 && Math.abs(((t - 2.0) / 5.4) * 7 - Math.round(((t - 2.0) / 5.4) * 7)) < 0.16;
        drawRoundedRect(
          plusX - 15,
          plusY - 15,
          30,
          30,
          15,
          clickPulse ? '#ef4444' : '#ffffff',
          clickPulse ? '#dc2626' : '#94a3b8',
          1.6
        );
        ctx.fillStyle = clickPulse ? '#ffffff' : '#0f172a';
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', plusX, plusY + 1);

        // Chrome Omnibox Bar
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(winX, winY + 58, winW, 48);
        drawRoundedRect(winX + 86, winY + 67, winW - 140, 30, 15, '#f1f5f9', '#cbd5e1', 1);
        ctx.fillStyle = '#475569';
        ctx.font = '600 13px monospace';
        ctx.textAlign = 'left';
        ctx.fillText('chrome://newtab  ·  Google Chrome (High Memory Usage)', winX + 106, winY + 82);

        // Chrome Page White Canvas Area (shifts faintly warm/reddish under overload)
        ctx.fillStyle = tabCount >= 7 ? '#fff5f5' : '#ffffff';
        ctx.fillRect(winX + 2, winY + 106, winW - 4, winH - 108);

        // Tab Counter + Live Thermal RAM Bar inside Chrome page
        const ramUsedGb = Math.min(16.0, tabCount * 2.0);
        const usagePct = t < 2.0 ? 12 : Math.min(100, Math.round(12 + ((tabCount - 1) / 7) * 88));

        if (t >= 2.0) {
          // Left: 8 Tabs Counter
          drawRoundedRect(winX + 28, winY + 124, 215, 56, 12, '#0f172a');
          ctx.fillStyle = tabCount >= 6 ? '#f87171' : '#f8fafc';
          ctx.font = '900 24px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${tabCount} / 8 TABS`, winX + 44, winY + 146);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '700 11px monospace';
          ctx.fillText(`RAM: ${ramUsedGb.toFixed(1)} / 16.0 GB`, winX + 44, winY + 167);

          // Top Center Thermal RAM Progress Bar
          const barW = 340;
          const barX = W / 2 - barW / 2;
          drawRoundedRect(barX, winY + 132, barW, 38, 10, '#f1f5f9', '#cbd5e1', 1.2);
          const fillW = Math.max(20, (usagePct / 100) * (barW - 8));
          drawRoundedRect(
            barX + 4,
            winY + 136,
            fillW,
            30,
            7,
            usagePct >= 75 ? '#ef4444' : usagePct >= 45 ? '#f59e0b' : '#3b82f6'
          );
          ctx.fillStyle = usagePct >= 45 ? '#ffffff' : '#0f172a';
          ctx.font = '800 13px "Cairo", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            isArRef.current ? `ضغط الذاكرة والمعالج: ${usagePct}%` : `RAM & CPU Load: ${usagePct}%`,
            W / 2,
            winY + 151
          );

          // Right: Heavy Overload Badge
          drawRoundedRect(winX + winW - 210, winY + 124, 182, 56, 12, tabCount >= 6 ? '#dc2626' : '#b91c1c');
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 18px "Cairo", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            tabCount >= 7
              ? isArRef.current
                ? '🔥 حرج جداً!'
                : '🔥 CRITICAL!'
              : isArRef.current
              ? '⚡ تحميل ثقيل'
              : '⚡ HEAVY LOAD',
            winX + winW - 119,
            winY + 144
          );
          ctx.font = '700 11px monospace';
          ctx.fillText('2.0 GB / TAB', winX + winW - 119, winY + 166);
        } else {
          ctx.fillStyle = '#64748b';
          ctx.font = '800 28px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Google Chrome', W / 2, winY + 160);
        }

        // Center Usage Icon (grows redder & tilts harder with each tab up to 8; explodes at 7.6s!)
        const tiltDeg =
          t < 2.0
            ? 0
            : ((tabCount - 1) / 7) * 28 + (tabCount >= 5 ? Math.sin(t * 38) * 8.5 : 0);
        const shakeIcon = tabCount >= 5 ? ((tabCount - 4) / 4) * 14 : 0;

        if (t < 7.6) {
          drawUsageGaugeIcon(
            W / 2,
            H / 2 + 44,
            usagePct,
            tiltDeg,
            shakeIcon,
            'chrome',
            usagePct >= 75
              ? isArRef.current
                ? 'استهلاك حرج!'
                : 'Critical Load!'
              : isArRef.current
              ? 'الاستهلاك'
              : 'Usage',
            tabCount >= 6
              ? isArRef.current
                ? '8 تبويبات = 100%!'
                : '8 Tabs = 100%!'
              : isArRef.current
              ? 'RAM & CPU يرتفع'
              : 'RAM & CPU Rising'
          );
        } else {
          // Explosion Shockwaves + White-Orange Flash + 125 Shards
          const expT = t - 7.6;
          if (expT < 0.22) {
            ctx.fillStyle = `rgba(255, 240, 220, ${0.75 * (1 - expT / 0.22)})`;
            ctx.fillRect(0, 0, W, H);
          }

          ctx.save();
          ctx.beginPath();
          ctx.arc(W / 2, H / 2 + 44, 42 + expT * 460, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(239, 68, 68, ${Math.max(0, 1 - expT * 0.95)})`;
          ctx.lineWidth = 16;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(W / 2, H / 2 + 44, 18 + expT * 310, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 146, 60, ${Math.max(0, 0.9 - expT * 1.1)})`;
          ctx.lineWidth = 10;
          ctx.stroke();
          ctx.restore();

          for (const p of particlesList) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 280 * dt;
            p.life += dt;
            const alpha = Math.max(0, 1 - p.life / p.maxLife);
            if (alpha > 0) {
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = p.color;
              ctx.translate(p.x, p.y);
              ctx.rotate(p.life * 7);
              ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
              ctx.restore();
            }
          }

          drawRoundedRect(W / 2 - 340, H / 2 + 126, 680, 62, 16, 'rgba(127, 29, 29, 0.92)', '#ef4444', 2.5);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 30px "Cairo", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            isArRef.current
              ? '💥 انفجر الاستهلاك 100% بـ 8 تبويبات فقط!'
              : '💥 100% Overload Crash with Only 8 Tabs!',
            W / 2,
            H / 2 + 157
          );
        }

        // Animated Mouse Cursor moving to Chrome's '+' button
        const moveP = easeOutCubic(Math.min(1, t / 1.75));
        const startCurX = W * 0.45;
        const startCurY = H * 0.68;
        const curX = startCurX + (plusX - startCurX) * moveP;
        const curY = startCurY + (plusY - startCurY) * moveP;
        if (t < 7.6) {
          drawCursor(curX, curY, clickPulse);
        }

        ctx.restore();
        return;
      }

      // ------------------------------------------------------------------
      // SCENE 4: BLACK SCREEN WITH SYSTEM CRASH ERRORS (9.6s -> 12.2s)
      // ------------------------------------------------------------------
      if (t < 12.2) {
        const crashT = t - 9.6;
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, W, H);

        // Brief crimson glitch flash at start of crash
        if (crashT < 0.22) {
          ctx.fillStyle = `rgba(220, 38, 38, ${0.42 * (1 - crashT / 0.22)})`;
          ctx.fillRect(0, 0, W, H);
        }

        // Scanline glitch strips
        for (let i = 0; i < 16; i++) {
          const gy = (i * 53 + Math.floor(t * 260)) % H;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(0, gy, W, 3 + (i % 5));
        }

        const errLines = [
          'FATAL_ERROR: CHROME_MEMORY_EXHAUSTED (8/8 TABS)',
          'ERR_OUT_OF_MEMORY · RAM 16.0 GB / 16.0 GB FULL',
          'AW, SNAP! SOMETHING WENT WRONG WHILE DISPLAYING THIS WEBPAGE',
          'CRITICAL CPU OVERLOAD: 100% · THERMAL THROTTLE TRIGGERED',
          'PROCESS_TERMINATED: 0xDEADBEEF_8_TABS_CRASH',
        ];
        ctx.textAlign = 'left';
        errLines.forEach((line, idx) => {
          const visible = crashT > idx * 0.2;
          if (!visible) return;
          if (emitSfx && idx > prevCrashLineRef.current) {
            prevCrashLineRef.current = idx;
            playCrashErrorSound(idx);
          }
          const jitter = Math.sin(t * 48 + idx) * 3;
          drawRoundedRect(120 + jitter, 138 + idx * 78, W - 240, 56, 10, '#180507', '#ef4444', 2);
          ctx.fillStyle = idx === 0 ? '#f87171' : '#fca5a5';
          ctx.font = '800 18px monospace';
          ctx.fillText(`✕  ${line}`, 150 + jitter, 171 + idx * 78);
        });

        ctx.fillStyle = '#ef4444';
        ctx.font = '900 30px "Cairo", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          isArRef.current
            ? 'توقف المتصفح بالكامل بسبب 8 تبويبات فقط!'
            : 'Entire Browser Crashed from Just 8 Tabs!',
          W / 2,
          H - 86
        );
        return;
      }

      // ------------------------------------------------------------------
      // SCENE 5: REAL ASTRAVEX UI + CHROME-STYLE TAB ADDING -> 1,000,000 TABS + GREEN 0%
      // ------------------------------------------------------------------
      const axT = Math.max(0, t - 12.2);
      const axAddP = axT < 0.7 ? 0 : Math.min(1, (axT - 0.7) / 3.9);

      // Ambient dark studio frame around Astravex window
      const bgAx = ctx.createLinearGradient(0, 0, W, H);
      bgAx.addColorStop(0, '#050811');
      bgAx.addColorStop(0.55, '#091120');
      bgAx.addColorStop(1, '#041f1c');
      ctx.fillStyle = bgAx;
      ctx.fillRect(0, 0, W, H);

      // Astravex Browser Window
      const winX = 48;
      const winY = 28;
      const winW = W - 96;
      const winH = H - 56;
      drawRoundedRect(winX, winY, winW, winH, 18, '#14141a', 'rgba(16, 185, 129, 0.55)', 2);

      // Clip inside browser window
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(winX, winY, winW, winH, 18);
      ctx.clip();

      // Astravex Top Chrome Shell (#1c1b22)
      ctx.fillStyle = '#1c1b22';
      ctx.fillRect(winX, winY, winW, 92);

      // Row 1: Corner Astravex Logo + Workspaces + Dynamic Tab Strip + '+' + Save + Window Controls
      const row1Y = winY + 8;

      // Top-left Astravex icon button
      drawRoundedRect(winX + 12, row1Y + 2, 30, 30, 9, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.16)', 1);
      if (axLogoImg.complete && axLogoImg.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(winX + 14, row1Y + 4, 26, 26, 7);
        ctx.clip();
        ctx.drawImage(axLogoImg, winX + 14, row1Y + 4, 26, 26);
        ctx.restore();
      } else {
        drawRoundedRect(winX + 14, row1Y + 4, 26, 26, 7, '#6366f1');
      }

      // Workspaces Bar (RTL style pills: عام · عمل · ألعاب · دراسة · برمجة)
      const wsX = winX + 50;
      const wsW = 218;
      drawRoundedRect(wsX, row1Y + 3, wsW, 28, 8, 'rgba(0,0,0,0.32)', 'rgba(255,255,255,0.1)', 1);
      const workspaces = [
        { label: isArRef.current ? 'عام' : 'Home', color: '#38bdf8', active: true },
        { label: isArRef.current ? 'عمل' : 'Work', color: '#10b981', active: false },
        { label: isArRef.current ? 'ألعاب' : 'Play', color: '#a855f7', active: false },
        { label: isArRef.current ? 'برمجة' : 'Code', color: '#ec4899', active: false },
      ];
      workspaces.forEach((ws, idx) => {
        const px = wsX + 6 + idx * 52;
        if (ws.active) {
          drawRoundedRect(px, row1Y + 6, 48, 22, 6, 'rgba(255,255,255,0.15)');
        }
        ctx.fillStyle = ws.color;
        ctx.beginPath();
        ctx.arc(px + 10, row1Y + 17, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ws.active ? '#ffffff' : '#94a3b8';
        ctx.font = '700 10px "Cairo", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(ws.label, px + 16, row1Y + 17);
      });

      // Calculate Astravex Tab Count (starts at 1, accelerates like Chrome -> 8 -> 1,000,000!)
      const axTabCount =
        axT < 0.7
          ? 1
          : Math.min(1000000, Math.max(2, Math.round(Math.pow(10, axAddP * 6))));

      if (emitSfx && axAddP > 0 && axAddP < 0.99 && Math.floor(t * 24) !== lastTabTickRef.current) {
        lastTabTickRef.current = Math.floor(t * 24);
        playAstravexTabChime(axAddP);
      }
      if (emitSfx && axTabCount >= 1000000 && !axPeakPlayedRef.current) {
        axPeakPlayedRef.current = true;
        playMillionDoneChord();
      }

      // Dynamic Tab Strip (Chrome-style growing & squeezing across Astravex strip!)
      const axStripStartX = wsX + wsW + 8;
      const rightControlsW = 166; // space for '+', 'حفظ', and window controls
      const axStripMaxW = winX + winW - axStripStartX - rightControlsW;

      // Show tabs visibly multiplying from 1 up to 28 packed tabs in strip
      const axVisualCount =
        axTabCount <= 28
          ? axTabCount
          : Math.min(28, 12 + Math.floor(axAddP * 16));
      const activeTabW = Math.max(92, Math.min(156, axStripMaxW / Math.max(1, axVisualCount * 0.65)));
      const remainingStripW = Math.max(0, axStripMaxW - activeTabW);
      const frozenCount = Math.max(0, axVisualCount - 1);
      const frozenTabW = frozenCount > 0 ? Math.max(26, Math.min(110, remainingStripW / frozenCount)) : 0;

      // Active Astravex Tab (#2b2a33 with top cyan-indigo accent line)
      drawRoundedRect(axStripStartX, row1Y + 2, activeTabW, 38, 9, '#2b2a33', 'rgba(255,255,255,0.14)', 1);
      const tabAccent = ctx.createLinearGradient(axStripStartX + 6, 0, axStripStartX + activeTabW - 6, 0);
      tabAccent.addColorStop(0, '#38bdf8');
      tabAccent.addColorStop(1, '#818cf8');
      ctx.fillStyle = tabAccent;
      ctx.fillRect(axStripStartX + 8, row1Y + 2, activeTabW - 16, 2.5);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', axStripStartX + 10, row1Y + 20);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Astravex', axStripStartX + 28, row1Y + 20);

      // White Frozen Background Tabs (created dynamically as '+' is clicked!)
      let tabsRightEdge = axStripStartX + activeTabW;
      for (let i = 0; i < frozenCount; i++) {
        const fx = axStripStartX + activeTabW + 3 + i * frozenTabW;
        if (fx + Math.max(22, frozenTabW - 3) > axStripStartX + axStripMaxW) break;
        const w = Math.max(22, frozenTabW - 3);
        // Real Astravex Frozen White Tab look (bg-white text-slate-900)
        drawRoundedRect(fx, row1Y + 4, w, 34, 8, '#ffffff', '#cbd5e1', 1);
        ctx.fillStyle = '#0284c7';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = w > 52 ? 'left' : 'center';
        if (w > 64) {
          ctx.fillText('❄️🔇', fx + 6, row1Y + 21);
          ctx.fillStyle = '#0f172a';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.fillText(`Tab ${i + 2}`, fx + 34, row1Y + 21);
        } else {
          ctx.fillText('❄️', fx + w / 2, row1Y + 21);
        }
        tabsRightEdge = fx + w;
      }

      // Astravex '+' New Tab Button right after tabs (just like Chrome & real BrowserHeader!)
      const axPlusX = Math.min(winX + winW - 144, tabsRightEdge + 18);
      const axPlusY = row1Y + 19;
      const axClicking = axT >= 0.65 && axT < 4.65 && Math.sin(t * 36) > 0.12;

      drawRoundedRect(
        axPlusX - 13,
        axPlusY - 13,
        26,
        26,
        8,
        axClicking ? '#10b981' : 'rgba(255,255,255,0.09)',
        axClicking ? '#34d399' : 'rgba(255,255,255,0.16)',
        1.2
      );
      ctx.fillStyle = axClicking ? '#022c22' : '#e2e8f0';
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', axPlusX, axPlusY + 1);

      // 'حفظ' Save Button next to '+'
      const saveBtnX = axPlusX + 20;
      drawRoundedRect(saveBtnX, row1Y + 7, 48, 24, 7, 'rgba(16, 185, 129, 0.16)', 'rgba(16, 185, 129, 0.45)', 1);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '800 10px "Cairo", system-ui, sans-serif';
      ctx.fillText(isArRef.current ? 'حفظ' : 'Save', saveBtnX + 24, row1Y + 19);

      // Right-corner Window Controls (- □ ×)
      const ctrlX = winX + winW - 64;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('—   □   ×', ctrlX + 28, row1Y + 19);

      // Row 2: Real Astravex Omnibox Toolbar (#14141a / rgba)
      const row2Y = winY + 46;
      ctx.fillStyle = '#1f1e26';
      ctx.fillRect(winX, row2Y, winW, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(winX, row2Y + 45, winW, 1);

      // Nav buttons (← → ↻ 🏠)
      ['←', '→', '↻', '🏠'].forEach((sym, i) => {
        drawRoundedRect(winX + 14 + i * 32, row2Y + 9, 26, 26, 7, 'rgba(255,255,255,0.04)');
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sym, winX + 27 + i * 32, row2Y + 23);
      });

      // Omnibox Address Bar (astravex://home)
      const omniX = winX + 150;
      const omniW = winW - 350;
      drawRoundedRect(omniX, row2Y + 7, omniW, 30, 10, '#14141a', 'rgba(56, 189, 248, 0.35)', 1.2);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🔒', omniX + 12, row2Y + 22);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px monospace';
      ctx.fillText('astravex://home', omniX + 34, row2Y + 22);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 10px "Cairo", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        isArRef.current ? 'تجميد فوري مفعّل ⚡' : 'Instant Freeze ON ⚡',
        omniX + omniW - 14,
        row2Y + 22
      );

      // Right Toolbar Badges (Shield, VPN, AI, Menu)
      const toolRightX = omniX + omniW + 12;
      drawRoundedRect(toolRightX, row2Y + 9, 58, 26, 7, 'rgba(16,185,129,0.15)', 'rgba(16,185,129,0.35)', 1);
      ctx.fillStyle = '#34d399';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛡️ 0% CPU', toolRightX + 29, row2Y + 22);

      drawRoundedRect(toolRightX + 64, row2Y + 9, 52, 26, 7, 'rgba(56,189,248,0.14)', 'rgba(56,189,248,0.35)', 1);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('🌐 VPN', toolRightX + 90, row2Y + 22);

      drawRoundedRect(toolRightX + 122, row2Y + 9, 52, 26, 7, 'rgba(129,140,248,0.16)', 'rgba(129,140,248,0.4)', 1);
      ctx.fillStyle = '#a5b4fc';
      ctx.fillText('✨ AI', toolRightX + 148, row2Y + 22);

      // Real Astravex Home Page Body
      const bodyY = winY + 92;
      const bodyH = winH - 92;
      const bodyGrad = ctx.createRadialGradient(W / 2, bodyY + 120, 40, W / 2, bodyY + 220, 560);
      bodyGrad.addColorStop(0, '#172038');
      bodyGrad.addColorStop(0.55, '#111524');
      bodyGrad.addColorStop(1, '#0b0e17');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(winX, bodyY, winW, bodyH);

      // Subtle animated cosmic starlight inside Astravex Home
      for (let s = 0; s < 26; s++) {
        const sx = winX + ((s * 173 + Math.sin(t * 0.8 + s) * 18) % winW);
        const sy = bodyY + ((s * 97 + Math.cos(t * 0.7 + s) * 12) % bodyH);
        ctx.fillStyle = s % 3 === 0 ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.25)';
        ctx.beginPath();
        ctx.arc(sx, sy, s % 4 === 0 ? 2 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Brief cyan-emerald lightspeed entrance flash when switching from crash screen
      if (axT < 0.35) {
        ctx.fillStyle = `rgba(16, 185, 129, ${0.48 * (1 - axT / 0.35)})`;
        ctx.fillRect(winX, bodyY, winW, bodyH);
      }

      // Real Astravex Centered Brand Logo + Title (matching HomeView.tsx)
      const brandY = bodyY + 34;
      if (axLogoImg.complete && axLogoImg.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(W / 2 - 86, brandY, 40, 40, 11);
        ctx.clip();
        ctx.drawImage(axLogoImg, W / 2 - 86, brandY, 40, 40);
        ctx.restore();
      } else {
        drawRoundedRect(W / 2 - 86, brandY, 40, 40, 11, '#6366f1');
      }
      drawRoundedRect(W / 2 - 86, brandY, 40, 40, 11, undefined, 'rgba(255,255,255,0.25)', 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Astravex', W / 2 - 34, brandY + 21);

      // Real Astravex Home Search Bar
      const searchW = 620;
      const searchX = W / 2 - searchW / 2;
      const searchY = brandY + 56;
      drawRoundedRect(searchX, searchY, searchW, 46, 12, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.16)', 1.2);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('🔍', searchX + 16, searchY + 24);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        isArRef.current ? 'ابحث في الويب أو اكتب أي رابط...' : 'Search the web or enter any URL...',
        searchX + 46,
        searchY + 24
      );
      // Submit button
      drawRoundedRect(searchX + searchW - 86, searchY + 6, 78, 34, 8, '#4f46e5');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px "Cairo", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isArRef.current ? 'بحث  →' : 'Go  →', searchX + searchW - 47, searchY + 24);

      // Essential Quick Shortcuts Row (matching HomeView.tsx)
      const shortcuts = [
        { icon: '🎬', label: isArRef.current ? 'مكتبة الفيديو' : 'Videos 4K' },
        { icon: '💻', label: isArRef.current ? 'C++ / الأكواد' : 'C++ / Code' },
        { icon: '⬇️', label: isArRef.current ? 'التنزيلات' : 'Downloads' },
        { icon: '🧩', label: isArRef.current ? 'الإضافات' : 'Plugins' },
        { icon: '⚙️', label: isArRef.current ? 'الإعدادات' : 'Settings' },
      ];
      const scStartX = W / 2 - ((shortcuts.length - 1) * 96) / 2;
      const scY = searchY + 66;
      shortcuts.forEach((sc, idx) => {
        const cx = scStartX + idx * 96;
        drawRoundedRect(cx - 22, scY, 44, 44, 12, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.14)', 1);
        ctx.font = '20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sc.icon, cx, scY + 23);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 10px "Cairo", system-ui, sans-serif';
        ctx.fillText(sc.label, cx, scY + 58);
      });

      // Live Million-Tab Telemetry Card on left + Direct Chrome vs Astravex Comparison Card on right
      drawRoundedRect(winX + 26, bodyY + 24, 240, 92, 14, 'rgba(6, 78, 59, 0.52)', '#10b981', 1.8);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '800 11px "Cairo", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isArRef.current ? '⚡ التبويبات المفتوحة الآن' : '⚡ Open Tabs Right Now', winX + 42, bodyY + 46);
      ctx.fillStyle = '#ecfdf5';
      ctx.font = '900 28px monospace';
      ctx.fillText(`${axTabCount.toLocaleString('en-US')} TABS`, winX + 42, bodyY + 78);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 10px monospace';
      ctx.fillText('0.00 MB / BACKGROUND TAB', winX + 42, bodyY + 101);

      // Right VS Comparison Card inside Astravex body
      drawRoundedRect(winX + winW - 256, bodyY + 24, 230, 92, 14, 'rgba(15, 23, 42, 0.78)', '#10b981', 1.6);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '800 11px "Cairo", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isArRef.current ? 'Chrome: 8 Tabs = 💥 100% انفجار' : 'Chrome: 8 Tabs = 💥 100% Crash',
        winX + winW - 141,
        bodyY + 48
      );
      ctx.fillStyle = '#34d399';
      ctx.font = '900 13px "Cairo", system-ui, sans-serif';
      ctx.fillText('Astravex: 1,000,000 = 💚 0%', winX + winW - 141, bodyY + 74);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 10px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        isArRef.current ? '❄️ تجميد أبيض + استيقاظ البرق' : '❄️ White Freeze + Instant Wake',
        winX + winW - 141,
        bodyY + 98
      );

      // Center Calm GREEN Zero-Consumption Icon (0° tilt, bright emerald green)
      drawUsageGaugeIcon(
        W / 2,
        H / 2 + 128,
        0,
        0,
        0,
        'astravex',
        isArRef.current ? 'استهلاك أخضر · 0%' : 'Green Usage · 0%',
        isArRef.current ? 'لا يوجد استهلاك!' : 'Zero Consumption!'
      );

      // Bottom Status Strip inside real Astravex window
      drawRoundedRect(W / 2 - 285, winY + winH - 50, 570, 34, 10, 'rgba(16, 185, 129, 0.18)', '#10b981', 1.4);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '800 14px "Cairo", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isArRef.current
          ? '⚡ واجهة Astravex الحقيقية · 1,000,000 تاب بدون استهلاك · 0% CPU / RAM'
          : '⚡ Real Astravex UI · 1,000,000 Tabs · 0% CPU / RAM Usage',
        W / 2,
        winY + winH - 32
      );

      // Animated Mouse Cursor moving onto Astravex '+' button and clicking to add tabs just like Chrome!
      const axMoveP = easeOutCubic(Math.min(1, axT / 0.7));
      const axCurStartX = W * 0.48;
      const axCurStartY = H * 0.56;
      const axCurX = axCurStartX + (axPlusX - axCurStartX) * axMoveP;
      const axCurY = axCurStartY + (axPlusY - axCurStartY) * axMoveP;
      drawCursor(axCurX, axCurY, axClicking, 'rgba(16, 185, 129, 0.92)');

      ctx.restore();
    };

    const liveFullSfx: FullAdSfxCallbacks = {
      playTone,
      playChromeTabSfx,
      playExplosionSound,
      playCrashErrorSound,
      playAstravexWarpSfx,
      playAstravexTabChime,
      playMillionDoneChord,
    };

    exportFrameRef.current = (targetCtx, t, dt, particlesList) => {
      const prevCtx = ctx;
      ctx = targetCtx;
      try {
        drawFrame(t, dt, 1280, 720, particlesList, false);
      } finally {
        ctx = prevCtx;
      }
    };

    exportFullFrameRef.current = (targetCtx, t, dt, fState) => {
      renderFullAdFrame(targetCtx, 1280, 720, t, dt, fState, axLogoImg, null, isArRef.current);
    };

    exportExtraFrameRef.current = (targetCtx, t, eState) => {
      renderExtraAdFrame(targetCtx, 1280, 720, t, eState, axLogoImg, null, isArRef.current);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.06);
      lastTs = now;
      if (!isTabActiveRef.current) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const vid = selectedVideoRef.current;
      const maxDur =
        vid === 'full' ? FULL_AD_DURATION : vid === 'features' ? EXTRA_AD_DURATION : TOTAL_DURATION;

      if (playingRef.current) {
        timeRef.current += dt * rateRef.current;
        if (timeRef.current >= maxDur) {
          timeRef.current = 0;
          explodedRef.current = false;
          particlesRef.current = [];
          fullAdStateRef.current = createFullAdState();
          extraAdStateRef.current = createExtraAdState();
          prevPhaseRef.current = '';
          lastTabTickRef.current = 0;
          lastChromeTabRef.current = 1;
          lastAlarmRef.current = 0;
          prevCrashLineRef.current = -1;
          axPeakPlayedRef.current = false;
        }
        uiTimer += dt;
        if (uiTimer >= 0.08) {
          uiTimer = 0;
          setCurrentTime(timeRef.current);
        }
      }

      if (vid === 'full') {
        renderFullAdFrame(
          mainCtx,
          canvas.width,
          canvas.height,
          timeRef.current,
          dt,
          fullAdStateRef.current,
          axLogoImg,
          liveFullSfx,
          isArRef.current
        );
      } else if (vid === 'features') {
        renderExtraAdFrame(
          mainCtx,
          canvas.width,
          canvas.height,
          timeRef.current,
          extraAdStateRef.current,
          axLogoImg,
          liveFullSfx,
          isArRef.current
        );
      } else {
        drawFrame(timeRef.current, dt, canvas.width, canvas.height, particlesRef.current, true);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      exportFrameRef.current = null;
      exportFullFrameRef.current = null;
      exportExtraFrameRef.current = null;
      cancelAnimationFrame(rafId);
    };
  }, [
    playAlarmPulseSfx,
    playAstravexTabChime,
    playAstravexWarpSfx,
    playChromeTabSfx,
    playCrashErrorSound,
    playExplosionSound,
    playMillionDoneChord,
    playTone,
    spawnExplosionParticles,
  ]);

  const activeDuration =
    selectedVideo === 'full'
      ? FULL_AD_DURATION
      : selectedVideo === 'features'
      ? EXTRA_AD_DURATION
      : TOTAL_DURATION;
  const activeChapters =
    selectedVideo === 'full'
      ? FULL_AD_CHAPTERS
      : selectedVideo === 'features'
      ? EXTRA_AD_CHAPTERS
      : CHAPTERS;
  const activeChapter =
    activeChapters.find((c) => currentTime >= c.start && currentTime < c.end) || activeChapters[0];

  const handleToggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((p) => !p);
    }
  };

  const handleDownloadMp4 = async () => {
    const vid = selectedVideo;
    if (isExportingMp4) return;
    if (vid === 'full' && !exportFullFrameRef.current) return;
    if (vid === 'features' && !exportExtraFrameRef.current) return;
    if (vid === 'speed' && !exportFrameRef.current) return;

    setIsExportingMp4(true);
    setExportProgress(2);
    setExportMsg('');
    try {
      const dur =
        vid === 'full' ? FULL_AD_DURATION : vid === 'features' ? EXTRA_AD_DURATION : TOTAL_DURATION;
      const fps = 24;
      const totalFrames = Math.round(dur * fps);
      const dt = 1 / fps;
      const jpegQuality = dur > 35 ? 0.74 : dur > 22 ? 0.8 : 0.85;

      const offCanvas = document.createElement('canvas');
      offCanvas.width = 1280;
      offCanvas.height = 720;
      const offCtx = offCanvas.getContext('2d');
      if (!offCtx) throw new Error('Canvas unavailable');

      const frameChunks: Uint8Array[] = [];
      let totalJpegBytes = 0;
      let exportParticles: Particle[] = [];
      let exportExploded = false;
      const exportFullState = createFullAdState();
      const exportExtraState = createExtraAdState();

      for (let f = 0; f < totalFrames; f++) {
        const t = f * dt;
        if (vid === 'full' && exportFullFrameRef.current) {
          exportFullFrameRef.current(offCtx, t, dt, exportFullState);
        } else if (vid === 'features' && exportExtraFrameRef.current) {
          exportExtraFrameRef.current(offCtx, t, exportExtraState);
        } else if (exportFrameRef.current) {
          if (!exportExploded && t >= 7.6) {
            exportExploded = true;
            exportParticles = buildExplosionParticles(1280 / 2, 720 / 2 + 25);
          }
          exportFrameRef.current(offCtx, t, dt, exportParticles);
        }

        const jpegBlob = await new Promise<Blob | null>((resolve) =>
          offCanvas.toBlob(resolve, 'image/jpeg', jpegQuality)
        );
        if (!jpegBlob) throw new Error('Frame encode failed');
        const bytes = new Uint8Array(await jpegBlob.arrayBuffer());
        frameChunks.push(bytes);
        totalJpegBytes += bytes.length;

        if (f % 10 === 0 || f === totalFrames - 1) {
          setExportProgress(Math.max(4, Math.round(((f + 1) / totalFrames) * 78)));
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      // Render full stereo WAV audio track
      setExportProgress(82);
      const sampleRate = 44100;
      const totalSamples = Math.floor(sampleRate * dur);
      const OfflineCtx =
        window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
      if (!OfflineCtx) throw new Error('OfflineAudioContext unavailable');
      const off = new OfflineCtx(2, totalSamples, sampleRate);

      if (vid === 'full') {
        scheduleFullAdAudio(off);
      } else if (vid === 'features') {
        scheduleExtraAdAudio(off);
      } else {
        const schedTone = (
          at: number,
          freq: number,
          toneDur: number,
          type: OscillatorType,
          gainVal: number,
          slideTo?: number
        ) => {
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, at);
          if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + toneDur);
          }
          g.gain.setValueAtTime(gainVal, at);
          g.gain.exponentialRampToValueAtTime(0.0008, at + toneDur);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(at);
          osc.stop(at + toneDur + 0.02);
        };

        schedTone(0.05, 320, 0.14, 'sine', 0.12, 480);
        for (let tabNum = 2; tabNum <= 8; tabNum++) {
          const at = 2.0 + ((tabNum - 1) / 7) * 5.4;
          schedTone(at, 1150, 0.04, 'triangle', 0.22, 240);
          const warnFreq = 280 + tabNum * 75;
          schedTone(at + 0.015, warnFreq, 0.15, tabNum >= 6 ? 'sawtooth' : 'square', 0.14 + tabNum * 0.015, warnFreq * 1.18);
          schedTone(at, 110 - tabNum * 4, 0.13, 'sine', 0.2, 42);
        }
        [5.9, 6.22, 6.55, 6.88, 7.18, 7.42].forEach((at) => {
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(880, at);
          osc.frequency.setValueAtTime(660, at + 0.06);
          g.gain.setValueAtTime(0.14, at);
          g.gain.exponentialRampToValueAtTime(0.0008, at + 0.14);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(at);
          osc.stop(at + 0.15);
        });

        schedTone(7.6, 175, 0.9, 'sawtooth', 0.45, 24);
        const noiseLen = Math.floor(sampleRate * 0.95);
        const noiseBuf = off.createBuffer(1, noiseLen, sampleRate);
        const noiseData = noiseBuf.getChannelData(0);
        for (let i = 0; i < noiseLen; i++) {
          noiseData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.28));
        }
        const noiseSrc = off.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        const lp = off.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2200, 7.6);
        lp.frequency.exponentialRampToValueAtTime(110, 7.6 + 0.85);
        const noiseGain = off.createGain();
        noiseGain.gain.setValueAtTime(0.55, 7.6);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, 7.6 + 0.92);
        noiseSrc.connect(lp);
        lp.connect(noiseGain);
        noiseGain.connect(off.destination);
        noiseSrc.start(7.6);
        noiseSrc.stop(7.6 + 0.94);

        schedTone(9.6, 115, 0.35, 'sawtooth', 0.22, 65);
        for (let idx = 0; idx < 5; idx++) {
          const at = 9.8 + idx * 0.2;
          const f = Math.max(95, 290 - idx * 32);
          schedTone(at, f, 0.16, 'square', 0.18, f * 0.62);
        }

        [330, 440, 659.25, 880].forEach((freq, idx) => {
          const start = 12.2 + idx * 0.045;
          const osc = off.createOscillator();
          const g = off.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq * 0.88, start);
          osc.frequency.exponentialRampToValueAtTime(freq, start + 0.28);
          g.gain.setValueAtTime(0.001, start);
          g.gain.linearRampToValueAtTime(0.16, start + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);
          osc.connect(g);
          g.connect(off.destination);
          osc.start(start);
          osc.stop(start + 0.5);
        });

        const steps = 24;
        for (let s = 0; s < steps; s++) {
          const p = s / (steps - 1);
          const at = 12.9 + p * 3.85;
          schedTone(at, 760 + p * 680, 0.042, 'sine', 0.11, 1180 + p * 720);
        }
        [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
          schedTone(16.8, freq, 0.68, 'triangle', 0.13);
        });
      }

      const rendered = await off.startRendering();
      const numChannels = rendered.numberOfChannels;
      const len = rendered.length;
      const dataSize = len * numChannels * 2;
      const wavBuf = new ArrayBuffer(44 + dataSize);
      const view = new DataView(wavBuf);
      const writeStr = (offset: number, str: string) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + dataSize, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, numChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * numChannels * 2, true);
      view.setUint16(32, numChannels * 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, dataSize, true);

      const chLeft = rendered.getChannelData(0);
      const chRight = numChannels > 1 ? rendered.getChannelData(1) : chLeft;
      let offset = 44;
      for (let i = 0; i < len; i++) {
        const l = Math.max(-1, Math.min(1, chLeft[i]));
        const r = Math.max(-1, Math.min(1, chRight[i]));
        view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
        offset += 2;
        view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
        offset += 2;
      }

      // Pack AXM1 binary envelope: 'AXM1' + wavLen(uint32LE) + wavBytes + MJPEG frames
      setExportProgress(90);
      const wavBytes = new Uint8Array(wavBuf);
      const envelope = new Uint8Array(8 + wavBytes.length + totalJpegBytes);
      const envView = new DataView(envelope.buffer);
      envelope[0] = 65; // A
      envelope[1] = 88; // X
      envelope[2] = 77; // M
      envelope[3] = 49; // 1
      envView.setUint32(4, wavBytes.length, true);
      envelope.set(wavBytes, 8);
      let cursor = 8 + wavBytes.length;
      for (const chunk of frameChunks) {
        envelope.set(chunk, cursor);
        cursor += chunk.length;
      }

      const resp = await fetch('/api/export-ad-mp4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: envelope,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      setExportProgress(98);
      const mp4Blob = await resp.blob();
      const url = URL.createObjectURL(mp4Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        vid === 'full'
          ? 'astravex-full-comparison.mp4'
          : vid === 'features'
          ? 'astravex-features-tour.mp4'
          : 'astravex-ad-video.mp4';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setExportProgress(100);
      setExportMsg(
        language === 'ar'
          ? 'تم تحميل الفيديو بصيغة MP4 (1280×720 مع الصوت الكامل) بنجاح!'
          : 'MP4 Video (1280×720 with full audio) downloaded!'
      );
    } catch {
      setExportMsg(
        language === 'ar'
          ? 'تعذر تصدير فيديو MP4 (تأكد من الاتصال بالخادم)'
          : 'Failed to export MP4 video'
      );
    } finally {
      setIsExportingMp4(false);
    }
  };

  return (
    <div
      ref={containerRef}
      dir={dir}
      className={`flex-1 h-full overflow-y-auto vortex-smooth-scroll p-4 sm:p-6 astravex-app-shell ${
        isDark ? 'vortex-ambient-mesh-dark text-slate-100' : 'vortex-ambient-mesh-light text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Top Header */}
        <div
          className={`astravex-app-panel flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl ${
            isDark ? 'text-slate-100' : 'text-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className={`astravex-app-card px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'text-slate-100' : 'text-slate-800'
              }`}
            >
              {dir === 'rtl' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              <span>{language === 'ar' ? 'الرئيسية' : 'Home'}</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border ${
                    isDark
                      ? 'bg-emerald-500/20 border-emerald-400/25 text-emerald-300'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800'
                  }`}
                >
                  astravex://ad
                </span>
                <h1 className="text-sm sm:text-base font-extrabold">
                  {selectedVideo === 'full'
                    ? language === 'ar'
                      ? `الفيديو الرئيسي (${FULL_AD_DURATION}s): ليش Astravex أفضل من كروم؟`
                      : `Main Video (${FULL_AD_DURATION}s): Why Astravex Beats Chrome`
                    : selectedVideo === 'features'
                    ? language === 'ar'
                      ? `مميزات Astravex ببساطة (${EXTRA_AD_DURATION}s): تجميد + بدون نت + VPN`
                      : `Astravex Features (${EXTRA_AD_DURATION}s): Freeze, Offline & VPN`
                    : language === 'ar'
                    ? `مقارنة السرعة (${TOTAL_DURATION}s): 8 تبويبات vs مليون`
                    : `Speed Test (${TOTAL_DURATION}s): 8 Tabs vs 1M`}
                </h1>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {selectedVideo === 'full'
                  ? language === 'ar'
                    ? 'شرح مبسّط وواضح: مقارنة التبويبات، خطر الفيروسات في كروم، وكيف يحذفها Astravex في 3 خطوات'
                    : 'Clear step-by-step explainer: Tabs limit, Chrome virus danger, and how Astravex removes viruses'
                  : selectedVideo === 'features'
                  ? language === 'ar'
                    ? 'شرح بسيط للتجميد الأبيض وكتم الصوت، مشاهدة الفيديوهات بدون نت، ألعاب 3D والخصوصية'
                    : 'Simple tour of white tab freeze, mute, offline videos, 3D games and privacy'
                  : language === 'ar'
                  ? '8 تبويبات فقط تفجّر استهلاك Chrome مقابل 1,000,000 تاب على Astravex بدون استهلاك'
                  : 'Just 8 tabs explode Chrome vs 1,000,000 Astravex frozen tabs with 0% usage'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadMp4()}
              disabled={isExportingMp4}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-70 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              {isExportingMp4 ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isExportingMp4
                  ? language === 'ar'
                    ? `جارٍ تجهيز الفيديو MP4 (${exportProgress}%)...`
                    : `Exporting MP4 (${exportProgress}%)...`
                  : language === 'ar'
                  ? 'تحميل الفيديو MP4'
                  : 'Download Video MP4'}
              </span>
            </button>

            {onSpawnTestTabs && (
              <button
                type="button"
                onClick={onSpawnTestTabs}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Zap className="w-4 h-4" />
                <span>{language === 'ar' ? 'جرّب التجميد التلقائي للتبويبات الآن' : 'Test Auto-Freeze Tabs'}</span>
              </button>
            )}
          </div>
          {exportMsg && (
            <div className={`w-full text-xs font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
              {exportMsg}
            </div>
          )}
        </div>

        {/* 3-Video Selector Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleSwitchVideo('full')}
            className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-3 ${
              selectedVideo === 'full'
                ? isDark
                  ? 'bg-emerald-500/18 border-emerald-400/70 shadow-lg shadow-emerald-500/10'
                  : 'bg-emerald-500/12 border-emerald-500/70 shadow-md shadow-emerald-500/10'
                : 'astravex-app-card'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-500/15 text-emerald-700'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="truncate">
                  {language === 'ar'
                    ? '🎬 الوثائقي الموسّع: كروم vs Astravex'
                    : '🎬 Extended Documentary'}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 font-bold ${
                    isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-500/15 text-emerald-800'
                  }`}
                >
                  {FULL_AD_DURATION}s
                </span>
              </div>
              <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {language === 'ar'
                  ? 'التبويبات + دخول المجلد وإخراج الفيروس وحذفه + الخصوصية'
                  : 'Tabs + Virus Folder Extraction + Privacy & Features'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchVideo('features')}
            className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-3 ${
              selectedVideo === 'features'
                ? isDark
                  ? 'bg-violet-500/18 border-violet-400/70 shadow-lg shadow-violet-500/10'
                  : 'bg-violet-500/12 border-violet-500/70 shadow-md shadow-violet-500/10'
                : 'astravex-app-card'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isDark ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-500/15 text-violet-700'
              }`}
            >
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="truncate">
                  {language === 'ar'
                    ? '✨ جولة المميزات: تجميد + 4K + C++'
                    : '✨ Feature Tour: Freeze & 4K'}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 font-bold ${
                    isDark ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-500/15 text-violet-800'
                  }`}
                >
                  {EXTRA_AD_DURATION}s
                </span>
              </div>
              <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {language === 'ar'
                  ? 'التجميد الأبيض وكتم الصوت + مكتبة بدون نت + 3D و VPN'
                  : 'White Freeze, Mute, Offline 4K, 3D Studio & VPN'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchVideo('speed')}
            className={`p-3 rounded-xl border text-start transition-all cursor-pointer flex items-center gap-3 ${
              selectedVideo === 'speed'
                ? isDark
                  ? 'bg-sky-500/18 border-sky-400/70 shadow-lg shadow-sky-500/10'
                  : 'bg-sky-500/12 border-sky-500/70 shadow-md shadow-sky-500/10'
                : 'astravex-app-card'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-500/15 text-sky-700'
              }`}
            >
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="truncate">
                  {language === 'ar'
                    ? '⚡ إعلان السرعة: 8 تبويبات vs مليون'
                    : '⚡ Speed Ad: 8 Tabs vs 1M'}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 font-bold ${
                    isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-500/15 text-sky-800'
                  }`}
                >
                  {TOTAL_DURATION}s
                </span>
              </div>
              <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {language === 'ar'
                  ? 'تجربة الماوس على Chrome (+8) والانفجار ثم واجهة Astravex'
                  : 'Chrome 8-tab crash cursor demo vs real Astravex UI'}
              </p>
            </div>
          </button>
        </div>

        {/* Video Frame + Player Controls */}
        <div
          data-ax-keep-color="1"
          className="rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl"
        >
          <div className="relative aspect-video w-full bg-black">
            <canvas
              ref={canvasRef}
              width={1280}
              height={720}
              onClick={() => {
                ensureAudioCtx();
                setIsPlaying((p) => !p);
              }}
              className="w-full h-full object-contain cursor-pointer block"
            />
            <div className="pointer-events-none absolute top-3 left-3 px-3 py-1 rounded-lg bg-black/75 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>{language === 'ar' ? activeChapter.labelAr : activeChapter.labelEn}</span>
            </div>
            {!audioUnlocked && !isMuted && !tabMuted && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  ensureAudioCtx();
                }}
                className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-300/40 text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer shadow-lg animate-pulse"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{language === 'ar' ? 'اضغط لتفعيل الصوت والمؤثرات' : 'Tap for Sound & SFX'}</span>
              </button>
            )}
          </div>

          {/* Scrubber & Controls */}
          <div className="p-3.5 bg-[#0b0f1a] border-t border-white/10 space-y-2.5 text-white">
            <input
              type="range"
              min={0}
              max={activeDuration}
              step={0.05}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer h-1.5"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    ensureAudioCtx();
                    setIsPlaying((p) => !p);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  <span>{isPlaying ? (language === 'ar' ? 'إيقاف' : 'Pause') : (language === 'ar' ? 'تشغيل' : 'Play')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title={language === 'ar' ? 'إعادة الفيديو' : 'Replay'}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title={isMuted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : (isAr ? 'كتم الصوت' : 'Mute')}
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-300 px-1" dir="ltr">
                  {currentTime.toFixed(1)}s / {activeDuration.toFixed(0)}s
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {activeChapters.map((chap) => {
                  const active = activeChapter.id === chap.id;
                  return (
                    <button
                      key={chap.id}
                      type="button"
                      onClick={() => seekTo(chap.start)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-white/10 hover:bg-white/20 text-slate-200'
                      }`}
                    >
                      {language === 'ar' ? chap.labelAr : chap.labelEn}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setPlaybackRate((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1))}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-mono font-bold cursor-pointer"
                >
                  {playbackRate}x
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        {selectedVideo === 'full' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-rose-500/35' : 'border-rose-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-rose-400' : 'text-rose-700'}`}>
                <Cpu className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'المتصفحات التقليدية (Chrome / Firefox / Opera)'
                    : 'Traditional Browsers (Chrome / Firefox / Opera)'}
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'تنهار الذاكرة عند 8 تبويبات فقط، وتتبع الإعلانات نشاطك، وعند تحميل ملف من موقع مشبوه ينفجر النظام بالفيروسات فور التشغيل.'
                  : 'Crashes at just 8 tabs, leaks trackers, and lets malicious downloads infect your PC on launch.'}
              </p>
            </div>
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-emerald-500/35' : 'border-emerald-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'Astravex (حماية المجلد + مليون تاب + خصوصية شاملة)'
                    : 'Astravex (Folder Sandbox + 1M Tabs + Full Privacy)'}
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'يمسك المجلد قبل الفتح، يدخل داخله، يستخرج الفيروس بالليزر ويحذفه ويكمل التحميل النظيف 100% مع تجميد بيضاء لـ 1,000,000 تاب وحظر التتبع.'
                  : 'Sandboxes downloads, enters the folder to extract & delete viruses, freezes 1M tabs in white muted state, and blocks trackers.'}
              </p>
            </div>
          </div>
        ) : selectedVideo === 'features' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-violet-500/35' : 'border-violet-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-violet-400' : 'text-violet-700'}`}>
                <Layers className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'التجميد الأبيض + مكتبة الفيديو 4K بدون نت'
                    : 'White Freeze + Offline 4K Video Library'}
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'أي تبويب تتركه يتحول فوراً لشاشة بيضاء مع كتم الصوت ليستيقظ بسرعة البرق عند عودتك، مع حفظ فيديوهاتك الأصلية 4K للعمل بدون إنترنت.'
                  : 'Background tabs turn into a muted white freeze that wakes instantly, alongside an offline-ready 4K video library.'}
              </p>
            </div>
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-emerald-500/35' : 'border-emerald-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'استوديو C++ وألعاب 3D + درع VPN وحظر المتتبعين'
                    : 'C++ Studio, 3D Games + VPN Shield & Tracker Blocker'}
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'محرر أكواد C++ والذكاء الاصطناعي وألعاب ثلاثية الأبعاد 60fps مع VPN مشفر وحظر 99+ أداة تتبع وتنظيم مساحات العمل.'
                  : 'Built-in C++ & AI studio, smooth 3D games, encrypted VPN, 99+ tracker blocking, and instant workspace switching.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-rose-500/35' : 'border-rose-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-rose-400' : 'text-rose-700'}`}>
                <Cpu className="w-4 h-4" />
                <span>Chrome (8 Tabs = Crash!)</span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'يرتفع الاستهلاك سريعاً وتتحول الأيقونة إلى الأحمر وتميل حتى تنفجر عند 8 تبويبات فقط وتظهر شاشة الأخطاء السوداء.'
                  : 'RAM & CPU spike until the meter turns red, tilts, explodes at just 8 tabs, and crashes to a black error screen.'}
              </p>
            </div>
            <div
              className={`astravex-app-card p-4 rounded-xl border space-y-1 ${
                isDark ? 'border-emerald-500/35' : 'border-emerald-300/80'
              }`}
            >
              <div className={`text-xs font-extrabold flex items-center gap-1.5 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                <Zap className="w-4 h-4" />
                <span>Astravex (1,000,000 Tabs · Zero Usage)</span>
              </div>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {language === 'ar'
                  ? 'تُجمَّد التبويبات الخلفية فوراً كشاشة بيضاء مع كتم الصوت، وتستيقظ عند الرجوع إليها بسرعة البرق مع استهلاك أخضر 0%.'
                  : 'Background tabs freeze instantly into a light white muted state and wake at lightning speed with 0% green resource usage.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
