export type AutoPerfMode = 'smooth' | 'eco' | 'turbo-lite';

const SAMPLE_INTERVAL_MS = 2800;
const SAMPLE_FRAMES = 8;
const BUSY_DEBOUNCE_MS = 180;

let activeCleanup: (() => void) | null = null;
let currentMode: AutoPerfMode = 'eco';

export function getAutoPerfMode(): AutoPerfMode {
  return currentMode;
}

function detectInitialMode(): AutoPerfMode {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'eco';
  }
  const prefersReduced =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (prefersReduced) return 'turbo-lite';

  const cores = navigator.hardwareConcurrency || 4;
  const memoryGb = Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0);

  if (cores <= 4 || (memoryGb > 0 && memoryGb <= 4)) {
    return 'turbo-lite';
  }
  if (cores <= 6 || (memoryGb > 0 && memoryGb <= 6)) {
    return 'eco';
  }
  return 'smooth';
}

function applyModeToDom(mode: AutoPerfMode, paused: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  currentMode = mode;
  root.setAttribute('data-ax-auto-perf', mode);
  if (paused || mode === 'turbo-lite') {
    root.setAttribute('data-ax-fx-paused', '1');
  } else {
    root.removeAttribute('data-ax-fx-paused');
  }
}

export function startAutoPerfGuard(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (activeCleanup) {
    return activeCleanup;
  }

  let disposed = false;
  let mode: AutoPerfMode = detectInitialMode();
  let isPaused = document.hidden || !document.hasFocus();
  let busyTimer = 0;
  let sampleTimer = 0;
  let rafId = 0;
  let slowBursts = 0;
  let fastBursts = 0;

  const root = document.documentElement;
  const syncPauseState = () => {
    const nextPaused = document.hidden || !document.hasFocus();
    isPaused = nextPaused;
    root.classList.toggle('vortex-tab-hidden', nextPaused);
    applyModeToDom(mode, isPaused);
    if (nextPaused) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      scheduleSample();
    }
  };

  const markBusy = () => {
    if (disposed) return;
    root.setAttribute('data-ax-busy', '1');
    if (busyTimer) window.clearTimeout(busyTimer);
    busyTimer = window.setTimeout(() => {
      busyTimer = 0;
      if (!disposed) {
        root.removeAttribute('data-ax-busy');
      }
    }, BUSY_DEBOUNCE_MS);
  };

  const runSampleBurst = () => {
    if (disposed || isPaused || document.hidden) return;
    if (root.getAttribute('data-ax-busy') === '1') {
      scheduleSample();
      return;
    }

    let frames = 0;
    let lastTs = 0;
    let totalDelta = 0;

    const tick = (ts: number) => {
      if (disposed || isPaused || document.hidden) {
        rafId = 0;
        return;
      }
      if (lastTs > 0) {
        const delta = ts - lastTs;
        // Ignore tab-switch spikes (> 250ms) so backgrounding doesn't cause false downgrades
        if (delta > 0 && delta < 250) {
          totalDelta += delta;
          frames += 1;
        }
      }
      lastTs = ts;

      if (frames < SAMPLE_FRAMES) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      rafId = 0;
      const avgDelta = totalDelta / frames;
      const prefersReduced =
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

      if (prefersReduced) {
        mode = 'turbo-lite';
        slowBursts = 0;
        fastBursts = 0;
      } else if (avgDelta > 30) {
        slowBursts += 1;
        fastBursts = 0;
        if (mode === 'smooth') {
          mode = 'eco';
          slowBursts = 0;
        } else if (slowBursts >= 2 && mode === 'eco') {
          mode = 'turbo-lite';
          slowBursts = 0;
        }
      } else if (avgDelta >= 20) {
        slowBursts = 0;
        fastBursts = 0;
        if (mode === 'smooth') {
          mode = 'eco';
        }
      } else if (avgDelta < 17.5) {
        slowBursts = 0;
        fastBursts += 1;
        const cores = navigator.hardwareConcurrency || 4;
        const memoryGb = Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 0);
        const allowSmooth = cores > 4 && (memoryGb === 0 || memoryGb > 4);
        if (fastBursts >= 3) {
          fastBursts = 0;
          if (mode === 'turbo-lite') {
            mode = 'eco';
          } else if (mode === 'eco' && allowSmooth) {
            mode = 'smooth';
          }
        }
      } else {
        slowBursts = 0;
        fastBursts = 0;
      }

      applyModeToDom(mode, isPaused);
      scheduleSample();
    };

    rafId = window.requestAnimationFrame(tick);
  };

  const scheduleSample = () => {
    if (disposed || isPaused) return;
    if (sampleTimer) window.clearTimeout(sampleTimer);
    sampleTimer = window.setTimeout(() => {
      sampleTimer = 0;
      runSampleBurst();
    }, SAMPLE_INTERVAL_MS);
  };

  // Apply immediately on startup
  root.classList.toggle('vortex-tab-hidden', isPaused);
  applyModeToDom(mode, isPaused);

  document.addEventListener('visibilitychange', syncPauseState, { passive: true });
  window.addEventListener('blur', syncPauseState, { passive: true });
  window.addEventListener('focus', syncPauseState, { passive: true });
  window.addEventListener('scroll', markBusy, { passive: true, capture: true });
  window.addEventListener('resize', markBusy, { passive: true });

  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      mode = 'turbo-lite';
      applyModeToDom(mode, isPaused);
    } else {
      mode = detectInitialMode();
      applyModeToDom(mode, isPaused);
    }
  };
  reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);

  if (!isPaused) {
    scheduleSample();
  }

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    activeCleanup = null;
    if (busyTimer) window.clearTimeout(busyTimer);
    if (sampleTimer) window.clearTimeout(sampleTimer);
    if (rafId) window.cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', syncPauseState);
    window.removeEventListener('blur', syncPauseState);
    window.removeEventListener('focus', syncPauseState);
    window.removeEventListener('scroll', markBusy, { capture: true } as EventListenerOptions);
    window.removeEventListener('resize', markBusy);
    reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
    root.removeAttribute('data-ax-busy');
  };

  activeCleanup = cleanup;
  return cleanup;
}
