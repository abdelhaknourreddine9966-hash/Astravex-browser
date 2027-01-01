import React, { useEffect, useRef, useState } from 'react';

interface RippleDot {
  id: number;
  x: number;
  y: number;
}

export const ClickRippleOverlay: React.FC<{
  isDark: boolean;
  disabled?: boolean;
  clickRipples?: boolean;
  cursorSpotlight?: boolean;
}> = ({ isDark, disabled = false, clickRipples = true, cursorSpotlight = false }) => {
  const [ripples, setRipples] = useState<RippleDot[]>([]);
  const spotlightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (disabled || !clickRipples) {
      setRipples([]);
      return;
    }

    let nextId = 1;
    const timers: number[] = [];

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const root = document.documentElement;
      if (root.getAttribute('data-vortex-gpu-fx') === '0') return;
      if (root.getAttribute('data-ax-fx-paused') === '1') return;
      if (root.getAttribute('data-ax-auto-perf') === 'turbo-lite') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      const id = nextId++;
      setRipples((prev) => [...prev.slice(-2), { id, x: e.clientX, y: e.clientY }]);
      const timer = window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 340);
      timers.push(timer);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [disabled, clickRipples]);

  useEffect(() => {
    if (disabled || !cursorSpotlight) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

    let rafId = 0;
    let lastX = -400;
    let lastY = -400;

    const flush = () => {
      rafId = 0;
      const el = spotlightRef.current;
      if (!el) return;
      const root = document.documentElement;
      const blocked =
        root.getAttribute('data-vortex-gpu-fx') === '0' ||
        root.getAttribute('data-ax-fx-paused') === '1' ||
        root.getAttribute('data-ax-auto-perf') === 'turbo-lite';
      if (blocked) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = '1';
      el.style.transform = `translate3d(${lastX - 180}px, ${lastY - 180}px, 0)`;
    };

    const onPointerMove = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) rafId = window.requestAnimationFrame(flush);
    };

    const onLeave = () => {
      if (spotlightRef.current) spotlightRef.current.style.opacity = '0';
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [disabled, cursorSpotlight]);

  if (disabled) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[250] overflow-hidden" aria-hidden="true">
      {cursorSpotlight && (
        <div
          ref={spotlightRef}
          className="ax-pointer-aura absolute top-0 left-0 w-[360px] h-[360px] rounded-full opacity-0 transition-opacity duration-200 will-change-transform"
          style={{
            background: isDark
              ? 'radial-gradient(circle, color-mix(in srgb, var(--vortex-accent, #38bdf8) 16%, transparent) 0%, color-mix(in srgb, var(--vortex-accent-2, #818cf8) 7%, transparent) 38%, transparent 70%)'
              : 'radial-gradient(circle, color-mix(in srgb, var(--vortex-accent-2, #6366f1) 11%, transparent) 0%, transparent 66%)',
          }}
        />
      )}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{ left: r.x, top: r.y }}
          className={`ax-click-ripple absolute w-7 h-7 rounded-full border-2 ${
            isDark ? 'border-sky-400/75' : 'border-indigo-500/65'
          }`}
        />
      ))}
    </div>
  );
};
