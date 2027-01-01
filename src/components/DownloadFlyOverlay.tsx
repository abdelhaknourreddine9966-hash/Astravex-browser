import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  DownloadFlyDetail,
  initDownloadFlyListeners,
  subscribeDownloadFly,
} from '../lib/downloadFly';

interface ActiveFlight extends DownloadFlyDetail {
  toX: number;
  toY: number;
  useFallbackCorner: boolean;
  isRtl: boolean;
  ctrlX: number;
  ctrlY: number;
}

interface RippleBurst {
  id: string;
  x: number;
  y: number;
  isComplete: boolean;
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

function getIsRtl(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    document.documentElement.dir === 'rtl' ||
    document.body.dir === 'rtl' ||
    Boolean(document.querySelector('[dir="rtl"]'))
  );
}

function findDownloadsTarget(isRtl: boolean): { el: HTMLElement | null; x: number; y: number; fallback: boolean } {
  const candidates = [
    document.querySelector('[data-ax-guide="btn-downloads"]') as HTMLElement | null,
    document.querySelector('[data-downloads-anchor="true"]') as HTMLElement | null,
    document.querySelector('[data-ax-guide="btn-menu"]') as HTMLElement | null,
  ];
  for (const el of candidates) {
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return {
        el,
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        fallback: false,
      };
    }
  }
  const marginX = 32;
  return {
    el: null,
    x: isRtl ? marginX : Math.max(marginX, window.innerWidth - marginX),
    y: 30,
    fallback: true,
  };
}

function pulseCatchElement(el: HTMLElement | null, cls: 'ax-downloads-catch' | 'ax-downloads-complete', durationMs: number) {
  if (!el) return;
  el.classList.remove('ax-downloads-catch', 'ax-downloads-complete');
  void el.offsetWidth;
  el.classList.add(cls);
  window.setTimeout(() => {
    el.classList.remove(cls);
  }, durationMs);
}

const FlyingToken: React.FC<{
  flight: ActiveFlight;
  isDark: boolean;
  onLand: (flight: ActiveFlight) => void;
}> = ({ flight, isDark, onLand }) => {
  const tokenRef = useRef<HTMLDivElement | null>(null);
  const landedRef = useRef(false);
  const startedRef = useRef(false);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const flightRef = useRef(flight);

  useEffect(() => {
    // Strictly run once per flight ID — never cancel & restart on parent re-renders
    if (startedRef.current) return;
    startedRef.current = true;

    const current = flightRef.current;
    const el = tokenRef.current;
    if (!el) return;

    const finish = () => {
      if (!landedRef.current) {
        landedRef.current = true;
        onLandRef.current(current);
      }
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof el.animate !== 'function') {
      const t = window.setTimeout(finish, 60);
      return () => window.clearTimeout(t);
    }

    // Vivaldi-style clean, crisp single arc directly into the Downloads slot (~500ms)
    const duration = 500;
    const half = 12; // 24x24 token
    const steps = 14;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = quadBezier(current.fromX, current.ctrlX, current.toX, t);
      const y = quadBezier(current.fromY, current.ctrlY, current.toY, t);
      // Clean launch at 1.0, steady glide, then drop/shrink cleanly into the Downloads icon
      const scale =
        t < 0.12
          ? 0.72 + (t / 0.12) * 0.36
          : t < 0.7
          ? 1.08 - ((t - 0.12) / 0.58) * 0.22
          : Math.max(0.32, 0.86 - ((t - 0.7) / 0.3) * 0.54);
      const opacity = t < 0.06 ? t / 0.06 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 0.96;
      frames.push({
        transform: `translate3d(${(x - half).toFixed(1)}px, ${(y - half).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
        opacity: Number(opacity.toFixed(3)),
        offset: t,
      });
    }

    const anim = el.animate(frames, {
      duration,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });

    anim.onfinish = finish;
    const safety = window.setTimeout(finish, duration + 100);

    return () => {
      window.clearTimeout(safety);
      if (!landedRef.current) {
        anim.cancel();
      }
    };
  }, []);

  return (
    <div
      ref={tokenRef}
      className={`fixed top-0 left-0 w-6 h-6 rounded-full flex items-center justify-center pointer-events-none opacity-0 border ${
        isDark
          ? 'bg-sky-500 border-sky-200/70 text-white shadow-[0_3px_10px_rgba(14,165,233,0.45)]'
          : 'bg-sky-600 border-white text-white shadow-[0_3px_10px_rgba(2,132,199,0.38)]'
      }`}
      style={{ willChange: 'transform, opacity' }}
    >
      <Download className="w-3.5 h-3.5 stroke-[2.5]" />
    </div>
  );
};

export const DownloadFlyOverlay: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const [flights, setFlights] = useState<ActiveFlight[]>([]);
  const [ripples, setRipples] = useState<RippleBurst[]>([]);
  const [cornerDockVisible, setCornerDockVisible] = useState(false);
  const [cornerDockBounce, setCornerDockBounce] = useState(false);
  const [cornerRtl, setCornerRtl] = useState(false);
  const cornerHideTimerRef = useRef<number | null>(null);
  const rippleTimersRef = useRef<number[]>([]);

  const spawnRipple = useCallback((id: string, x: number, y: number, isComplete: boolean) => {
    const rippleId = `rip-${id}`;
    setRipples((prev) => [...prev.slice(-2), { id: rippleId, x, y, isComplete }]);
    const timer = window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== rippleId));
    }, 420);
    rippleTimersRef.current.push(timer);
  }, []);

  const handleLand = useCallback(
    (flight: ActiveFlight) => {
      setFlights((prev) => prev.filter((f) => f.id !== flight.id));
      spawnRipple(flight.id, flight.toX, flight.toY, false);

      if (flight.useFallbackCorner) {
        setCornerDockBounce(false);
        window.requestAnimationFrame(() => setCornerDockBounce(true));
      } else {
        const target = findDownloadsTarget(flight.isRtl);
        pulseCatchElement(target.el, 'ax-downloads-catch', 420);
      }
    },
    [spawnRipple]
  );

  useEffect(() => {
    initDownloadFlyListeners();

    const unsub = subscribeDownloadFly((detail) => {
      const isRtl = getIsRtl();
      const target = findDownloadsTarget(isRtl);

      // On download completion, Vivaldi just gives the toolbar icon a subtle pulse — no second flying icon
      if (detail.kind === 'complete') {
        if (!target.fallback && target.el) {
          spawnRipple(detail.id, target.x, target.y, true);
          pulseCatchElement(target.el, 'ax-downloads-complete', 520);
        }
        return;
      }

      const midX = (detail.fromX + target.x) / 2;
      const dist = Math.hypot(target.x - detail.fromX, target.y - detail.fromY);
      // Gentle, understated Vivaldi arc (never loops far across the screen)
      const arcLift = Math.min(96, Math.max(28, dist * 0.16));
      const ctrlX = midX;
      const ctrlY = Math.min(detail.fromY, target.y) - arcLift;

      if (target.fallback) {
        setCornerRtl(isRtl);
        setCornerDockVisible(true);
        setCornerDockBounce(false);
        if (cornerHideTimerRef.current) window.clearTimeout(cornerHideTimerRef.current);
        cornerHideTimerRef.current = window.setTimeout(() => {
          setCornerDockVisible(false);
          setCornerDockBounce(false);
        }, 1250);
      }

      const active: ActiveFlight = {
        ...detail,
        toX: target.x,
        toY: target.y,
        useFallbackCorner: target.fallback,
        isRtl,
        ctrlX,
        ctrlY,
      };
      setFlights((prev) => [...prev.slice(-2), active]);
    });

    return () => {
      unsub();
      if (cornerHideTimerRef.current) window.clearTimeout(cornerHideTimerRef.current);
      for (const t of rippleTimersRef.current) window.clearTimeout(t);
      rippleTimersRef.current = [];
    };
  }, [spawnRipple]);

  const hasContent = flights.length > 0 || ripples.length > 0 || cornerDockVisible;
  if (!hasContent) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden" aria-hidden="true">
      {/* Subtle corner badge shown only when top-bar Downloads button is hidden */}
      {cornerDockVisible && (
        <div
          className={`fixed top-3 ${cornerRtl ? 'left-3' : 'right-3'} w-8 h-8 rounded-full flex items-center justify-center border ${
            isDark
              ? 'bg-[#0f172a]/92 border-sky-400/40 text-sky-300 shadow-[0_4px_14px_rgba(0,0,0,0.4)]'
              : 'bg-white/95 border-sky-500/35 text-sky-600 shadow-[0_4px_14px_rgba(15,23,42,0.16)]'
          } ${cornerDockBounce ? 'ax-downloads-catch' : 'ax-dl-dock-enter'}`}
        >
          <Download className="w-4 h-4" />
        </div>
      )}

      {/* Tight Vivaldi-style catch ring */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="fixed top-0 left-0 w-7 h-7 rounded-full pointer-events-none ax-dl-catch-ripple"
          style={{
            left: `${r.x - 14}px`,
            top: `${r.y - 14}px`,
            borderColor: r.isComplete ? 'rgba(16, 185, 129, 0.72)' : 'rgba(56, 189, 248, 0.7)',
          }}
        />
      ))}

      {/* Single crisp flying arrow token */}
      {flights.map((f) => (
        <FlyingToken key={f.id} flight={f} isDark={isDark} onLand={handleLand} />
      ))}
    </div>
  );
};
