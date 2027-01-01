import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  CheckCircle2,
  Zap,
  MousePointerClick,
  ArrowDown,
  ArrowUp,
  Keyboard,
  Hand,
} from 'lucide-react';
import { AppLanguage, GuideStep } from '../types';
import { getLanguageDir } from '../lib/i18n';

interface SpotlightGuideOverlayProps {
  steps: GuideStep[];
  currentIndex: number;
  isDark: boolean;
  language?: AppLanguage;
  hasFallbackActions: boolean;
  onAdvance: () => void;
  onPrev: () => void;
  onClose: () => void;
  onAutoExecute: () => void;
}

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
  isCompactSquare: boolean;
  offscreenDirection: 'above' | 'below' | null;
}

function findPrimaryScrollContainer(): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>('main, [data-ax-scroll-root], .overflow-y-auto'));
  for (const el of candidates) {
    if (el.scrollHeight > el.clientHeight + 40 && el.clientHeight > 180) {
      return el;
    }
  }
  return document.scrollingElement as HTMLElement | null;
}

export const SpotlightGuideOverlay: React.FC<SpotlightGuideOverlayProps> = ({
  steps,
  currentIndex,
  isDark,
  language = 'ar',
  hasFallbackActions,
  onAdvance,
  onPrev,
  onClose,
  onAutoExecute,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [scrollDeltaPx, setScrollDeltaPx] = useState(0);
  const targetElRef = useRef<HTMLElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const scrollAdvanceLockRef = useRef(false);
  const currentStep = steps[currentIndex];
  const actionType =
    currentStep?.actionType || (currentStep?.requireInput ? 'type' : 'click');

  const isScrollGestureStep =
    actionType === 'scroll_down' ||
    actionType === 'scroll_up' ||
    currentStep?.targetId === 'page-scroll';

  const lastRectRef = useRef<TargetRect | null>(null);

  const measureTarget = useCallback(() => {
    const commitRect = (next: TargetRect | null) => {
      const prev = lastRectRef.current;
      if (prev === null && next === null) return;
      if (
        prev &&
        next &&
        Math.abs(prev.left - next.left) < 1 &&
        Math.abs(prev.top - next.top) < 1 &&
        Math.abs(prev.width - next.width) < 1 &&
        Math.abs(prev.height - next.height) < 1 &&
        prev.isCompactSquare === next.isCompactSquare &&
        prev.offscreenDirection === next.offscreenDirection
      ) {
        return;
      }
      lastRectRef.current = next;
      setRect(next);
    };

    if (!currentStep?.targetId || currentStep.targetId === 'page-scroll') {
      targetElRef.current = null;
      commitRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(
      `[data-ax-guide="${CSS.escape(currentStep.targetId)}"]`
    );
    if (!el) {
      targetElRef.current = null;
      commitRect(null);
      return;
    }
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) {
      targetElRef.current = null;
      commitRect(null);
      return;
    }
    targetElRef.current = el;
    const vh = window.innerHeight || 720;
    let offscreenDirection: 'above' | 'below' | null = null;
    if (box.bottom < 12) offscreenDirection = 'above';
    else if (box.top > vh - 12) offscreenDirection = 'below';

    const isCompactSquare = box.width < 92 && box.height < 60;
    commitRect({
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
      isCompactSquare,
      offscreenDirection,
    });
  }, [currentStep?.targetId]);

  useEffect(() => {
    setScrollDeltaPx(0);
    scrollAdvanceLockRef.current = false;
    if (!currentStep) return;

    // For normal click/type steps, scroll target cleanly into view if it's currently off-screen.
    // For explicit scroll_down / scroll_up steps, keep current scroll position so user sees the scroll cue first!
    if (!isScrollGestureStep && currentStep.targetId !== 'page-scroll') {
      const initialEl = document.querySelector<HTMLElement>(
        `[data-ax-guide="${CSS.escape(currentStep.targetId)}"]`
      );
      if (initialEl) {
        try {
          const b = initialEl.getBoundingClientRect();
          if (b.top < 0 || b.bottom > window.innerHeight) {
            initialEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } catch {}
      }
    }

    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    const poll = window.setInterval(measureTarget, 750);
    let mutTimer: number | null = null;
    const onResizeOrScroll = () => {
      if (mutTimer !== null) return;
      mutTimer = window.setTimeout(() => {
        mutTimer = null;
        measureTarget();
      }, 60);
    };
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, true);

    const observer = new MutationObserver(() => {
      if (mutTimer !== null) window.clearTimeout(mutTimer);
      mutTimer = window.setTimeout(() => {
        mutTimer = null;
        measureTarget();
      }, 240);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false,
    });

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(poll);
      if (mutTimer !== null) window.clearTimeout(mutTimer);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      observer.disconnect();
    };
  }, [currentStep, isScrollGestureStep, measureTarget]);

  // Interactive gesture completion: clicks, Enter on inputs, hover, AND real scroll gestures!
  useEffect(() => {
    if (!currentStep) return;

    const triggerAdvance = (delayMs = 220) => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = window.setTimeout(() => {
        onAdvance();
      }, delayMs);
    };

    const handleDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      const guideEl = targetElRef.current;
      if (!target || !guideEl) return;
      if (guideEl.contains(target)) {
        if ((currentStep.requireInput || actionType === 'type') && guideEl.tagName === 'INPUT') {
          return;
        }
        triggerAdvance(220);
      }
    };

    const handleDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Enter' && (currentStep.requireInput || actionType === 'type') && targetElRef.current) {
        if (document.activeElement && targetElRef.current.contains(document.activeElement)) {
          triggerAdvance(260);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!isScrollGestureStep || scrollAdvanceLockRef.current) return;
      const wantDown = actionType === 'scroll_down' || currentStep.targetId === 'page-scroll';
      const matchingDir = wantDown ? e.deltaY > 0 : e.deltaY < 0;
      if (matchingDir) {
        setScrollDeltaPx((prev) => {
          const next = Math.min(200, prev + Math.abs(e.deltaY));
          if (next >= 150 && !scrollAdvanceLockRef.current) {
            scrollAdvanceLockRef.current = true;
            triggerAdvance(260);
          }
          return next;
        });
      }
    };

    const handleScrollActivity = () => {
      if (!isScrollGestureStep || scrollAdvanceLockRef.current) return;
      // If scrolling revealed a target inside the viewport, advance automatically!
      if (targetElRef.current) {
        const b = targetElRef.current.getBoundingClientRect();
        if (b.top >= 40 && b.bottom <= window.innerHeight - 20) {
          scrollAdvanceLockRef.current = true;
          triggerAdvance(280);
          return;
        }
      }
      setScrollDeltaPx((prev) => {
        const next = Math.min(200, prev + 45);
        if (next >= 150 && !scrollAdvanceLockRef.current) {
          scrollAdvanceLockRef.current = true;
          triggerAdvance(260);
        }
        return next;
      });
    };

    document.addEventListener('click', handleDocClick, true);
    document.addEventListener('keydown', handleDocKeyDown, true);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('scroll', handleScrollActivity, true);

    return () => {
      document.removeEventListener('click', handleDocClick, true);
      document.removeEventListener('keydown', handleDocKeyDown, true);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleScrollActivity, true);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, [currentStep, actionType, isScrollGestureStep, onAdvance, onClose]);

  const handleManualScrollNow = () => {
    if (targetElRef.current) {
      targetElRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        measureTarget();
        if (isScrollGestureStep) onAdvance();
      }, 420);
      return;
    }
    const scroller = findPrimaryScrollContainer();
    const delta = actionType === 'scroll_up' ? -380 : 380;
    if (scroller) {
      scroller.scrollBy({ top: delta, behavior: 'smooth' });
    } else {
      window.scrollBy({ top: delta, behavior: 'smooth' });
    }
    if (isScrollGestureStep) {
      window.setTimeout(() => onAdvance(), 420);
    }
  };

  if (!currentStep || steps.length === 0) return null;

  const isLast = currentIndex >= steps.length - 1;
  const visibleRect = rect && !rect.offscreenDirection ? rect : null;
  const pad = visibleRect?.isCompactSquare ? 10 : 7;
  const ringLeft = visibleRect ? Math.max(4, visibleRect.left - pad) : 0;
  const ringTop = visibleRect ? Math.max(4, visibleRect.top - pad) : 0;
  const ringWidth = visibleRect
    ? visibleRect.isCompactSquare
      ? Math.max(visibleRect.width, visibleRect.height) + pad * 2
      : visibleRect.width + pad * 2
    : 0;
  const ringHeight = visibleRect
    ? visibleRect.isCompactSquare
      ? Math.max(visibleRect.width, visibleRect.height) + pad * 2
      : visibleRect.height + pad * 2
    : 0;
  const centeredLeft =
    visibleRect && visibleRect.isCompactSquare
      ? visibleRect.left + visibleRect.width / 2 - ringWidth / 2
      : ringLeft;
  const centeredTop =
    visibleRect && visibleRect.isCompactSquare
      ? visibleRect.top + visibleRect.height / 2 - ringHeight / 2
      : ringTop;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const cardWidth = Math.min(360, vw - 24);
  let cardLeft = visibleRect
    ? centeredLeft + ringWidth / 2 - cardWidth / 2
    : vw / 2 - cardWidth / 2;
  cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, cardLeft));

  const spaceBelow = visibleRect ? vh - (centeredTop + ringHeight) : vh / 2;
  const placeBelow = !visibleRect || spaceBelow >= 225;
  const cardTop = visibleRect
    ? placeBelow
      ? Math.min(vh - 225, centeredTop + ringHeight + 16)
      : Math.max(12, centeredTop - 220)
    : Math.max(80, vh / 2 - 120);

  const badgeConfig =
    actionType === 'scroll_down'
      ? { Icon: ArrowDown, label: isAr ? 'اسحب لتحت ⬇️' : 'Scroll down ⬇️' }
      : actionType === 'scroll_up'
      ? { Icon: ArrowUp, label: isAr ? 'اسحب لفوق ⬆️' : 'Scroll up ⬆️' }
      : actionType === 'type' || currentStep.requireInput
      ? { Icon: Keyboard, label: isAr ? 'اكتب هنا ثم Enter' : 'Type & press Enter' }
      : actionType === 'hover'
      ? { Icon: Hand, label: isAr ? 'حرّك الماوس هنا' : 'Hover here' }
      : { Icon: MousePointerClick, label: isAr ? 'اضغط هنا' : 'Click here' };
  const BadgeIcon = badgeConfig.Icon;

  const showDownScrollBeacon =
    actionType === 'scroll_down' ||
    rect?.offscreenDirection === 'below' ||
    currentStep.targetId === 'page-scroll';
  const showUpScrollBeacon =
    actionType === 'scroll_up' || rect?.offscreenDirection === 'above';

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[150] pointer-events-none select-none"
      aria-live="polite"
    >
      {/* Dimmed Screen with Clear Click-Through Spotlight Circle */}
      {visibleRect ? (
        <div
          className="fixed pointer-events-none transition-all duration-200 ease-out"
          style={{
            left: centeredLeft,
            top: centeredTop,
            width: ringWidth,
            height: ringHeight,
            borderRadius: visibleRect.isCompactSquare ? '9999px' : '18px',
            boxShadow: '0 0 0 9999px rgba(4, 8, 22, 0.56)',
          }}
        >
          <div
            className="absolute inset-0 border-[3px] border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.9)]"
            style={{ borderRadius: visibleRect.isCompactSquare ? '9999px' : '18px' }}
          />
          <div
            className="absolute -inset-2 border-2 border-sky-400/80 animate-ping opacity-75"
            style={{
              borderRadius: visibleRect.isCompactSquare ? '9999px' : '22px',
              animationDuration: '1.6s',
            }}
          />
          <div
            data-ax-keep-color="1"
            className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold whitespace-nowrap shadow-md ${
              placeBelow ? '-top-6' : '-bottom-6'
            }`}
          >
            <BadgeIcon className="w-3 h-3" />
            <span>{badgeConfig.label}</span>
          </div>
        </div>
      ) : (
        <div className="fixed inset-0 bg-slate-950/42 pointer-events-none" />
      )}

      {/* Animated Scroll Gesture Direction Beacon (Down / Up) */}
      {(showDownScrollBeacon || showUpScrollBeacon) && (
        <div
          data-ax-keep-color="1"
          className={`fixed left-1/2 -translate-x-1/2 z-[151] pointer-events-none flex flex-col items-center gap-1 ${
            showUpScrollBeacon ? 'top-20' : 'bottom-8'
          }`}
        >
          <div className="px-4 py-2 rounded-full bg-amber-400 text-slate-950 font-extrabold text-xs shadow-2xl border-2 border-white flex items-center gap-2 animate-bounce">
            {showUpScrollBeacon ? (
              <>
                <ArrowUp className="w-4 h-4" />
                <span>{isAr ? 'اسحب للأعلى بالعجلة أو اللمس ⬆️' : 'Scroll up ⬆️'}</span>
              </>
            ) : (
              <>
                <ArrowDown className="w-4 h-4" />
                <span>{isAr ? 'اسحب للأسفل بالعجلة أو اللمس ⬇️' : 'Scroll down ⬇️'}</span>
              </>
            )}
          </div>
          {isScrollGestureStep && (
            <div className="w-40 h-1.5 rounded-full bg-slate-900/80 overflow-hidden border border-white/25">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${Math.min(100, Math.round((scrollDeltaPx / 150) * 100))}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Floating Smart Learning Card (High Contrast Guaranteed in Both Dark and Light Mode) */}
      <div
        className={`vortex-glass-popover fixed pointer-events-auto rounded-2xl border p-4 shadow-2xl transition-all duration-200 space-y-3 ${
          isDark
            ? 'border-amber-400/55 text-slate-100'
            : 'border-indigo-400/80 text-slate-900'
        }`}
        style={{
          left: cardLeft,
          top: cardTop,
          width: cardWidth,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              data-ax-keep-color="1"
              className="w-7 h-7 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shrink-0"
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-[10px] font-extrabold ${
                  isDark ? 'text-amber-300' : 'text-amber-700'
                }`}
              >
                {isAr
                  ? `الخطوة ${currentIndex + 1} من ${steps.length} · معلّم Astravex`
                  : `Step ${currentIndex + 1} of ${steps.length} · Astravex Guide`}
              </div>
              <h3 className="text-xs sm:text-sm font-extrabold leading-snug">
                {currentStep.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
            }`}
            title={isAr ? 'إغلاق الدليل التفاعلي' : 'Close guide'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
          {currentStep.instruction}
        </p>

        {currentStep.hint && (
          <div
            className={`text-[11px] px-2.5 py-1.5 rounded-xl border ${
              isDark
                ? 'bg-sky-500/10 border-sky-400/25 text-sky-200'
                : 'bg-sky-50 border-sky-300 text-slate-900'
            }`}
          >
            💡 {currentStep.hint}
          </div>
        )}

        {!visibleRect && !isScrollGestureStep && (
          <div
            className={`text-[11px] px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 ${
              isDark
                ? 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                : 'bg-amber-50 border-amber-300 text-slate-900'
            }`}
          >
            <span>
              {rect?.offscreenDirection
                ? rect.offscreenDirection === 'below'
                  ? isAr
                    ? 'هذا العنصر في أسفل الصفحة — اسحب لتحت لعرضه.'
                    : 'This item is lower on the page — scroll down.'
                  : isAr
                  ? 'هذا العنصر في أعلى الصفحة — اسحب لفوق لعرضه.'
                  : 'This item is higher on the page — scroll up.'
                : isAr
                ? 'قد يكون العنصر أسفل الصفحة أو داخل قائمة — اضغط التالي أو اسحب.'
                : 'Element may be out of view — click Next or scroll.'}
            </span>
            <button
              type="button"
              onClick={handleManualScrollNow}
              className="px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[10px] shrink-0 cursor-pointer"
            >
              {isAr ? 'انتقل لهنا' : 'Jump'}
            </button>
          </div>
        )}

        {isScrollGestureStep && (
          <button
            type="button"
            onClick={handleManualScrollNow}
            className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
              isDark
                ? 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                : 'bg-amber-50 border-amber-300 text-slate-900 hover:bg-amber-100'
            }`}
          >
            {actionType === 'scroll_up' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
            <span>
              {actionType === 'scroll_up'
                ? isAr
                  ? 'اسحب لي للأعلى تلقائياً'
                  : 'Auto-scroll up'
                : isAr
                ? 'اسحب لي للأسفل تلقائياً'
                : 'Auto-scroll down'}
            </span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
          <div className="flex items-center gap-1.5">
            {currentIndex > 0 && (
              <button
                type="button"
                onClick={onPrev}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  isDark
                    ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-200'
                    : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900'
                }`}
              >
                <ChevronRight className={`w-3.5 h-3.5 ${dir === 'ltr' ? 'rotate-180' : ''}`} />
                <span>{isAr ? 'السابق' : 'Previous'}</span>
              </button>
            )}
            <button
              type="button"
              data-ax-keep-color="1"
              onClick={onAdvance}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فهمت / إنهاء' : 'Got it / Done'}</span>
                </>
              ) : (
                <>
                  <span>{isAr ? 'الخطوة التالية' : 'Next step'}</span>
                  <ChevronLeft className={`w-3.5 h-3.5 ${dir === 'ltr' ? 'rotate-180' : ''}`} />
                </>
              )}
            </button>
          </div>

          {hasFallbackActions && (
            <button
              type="button"
              onClick={onAutoExecute}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                isDark
                  ? 'bg-indigo-500/20 border-indigo-400/40 hover:bg-indigo-500/30 text-indigo-200'
                  : 'bg-indigo-50 border-indigo-300 hover:bg-indigo-100 text-indigo-800'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>{isAr ? 'نفّذ عني الآن' : 'Execute for me'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
