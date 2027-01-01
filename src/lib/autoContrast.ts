type Rgba = { r: number; g: number; b: number; a: number };

function parseColor(raw: string): Rgba | null {
  const m = raw.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return null;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] === undefined ? 1 : Number(m[4]),
  };
}

function relativeLuminance(c: Rgba): number {
  const toLin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
}

function blendOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function resolveEffectiveBackground(el: HTMLElement, defaultBg: Rgba): Rgba {
  const layers: Rgba[] = [];
  let cur: HTMLElement | null = el;
  let depth = 0;
  while (cur && depth < 14) {
    const style = window.getComputedStyle(cur);
    const parsed = parseColor(style.backgroundColor);
    if (parsed && parsed.a > 0.03) {
      layers.push(parsed);
      if (parsed.a >= 0.96) break;
    }
    cur = cur.parentElement;
    depth += 1;
  }
  let acc = { ...defaultBg };
  for (let i = layers.length - 1; i >= 0; i--) {
    acc = blendOver(layers[i], acc);
  }
  return acc;
}

function hasDirectText(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim().length > 0) {
      return true;
    }
  }
  return false;
}

export function enforceReadableContrast(root: HTMLElement | null, isDark: boolean): void {
  if (!root || typeof window === 'undefined') return;
  const fallbackBg: Rgba = isDark
    ? { r: 10, g: 15, b: 30, a: 1 }
    : { r: 255, g: 255, b: 255, a: 1 };

  const candidates = root.querySelectorAll<HTMLElement>(
    'p, span, a, h1, h2, h3, h4, h5, h6, label, button, li, td, th, div, input, textarea, select, strong, small, code'
  );

  const maxScan = Math.min(candidates.length, 900);
  for (let i = 0; i < maxScan; i++) {
    const el = candidates[i];
    if (!hasDirectText(el)) continue;
    if (el.closest('[data-ax-keep-color="1"]')) continue;

    // Reset previous override before measuring natural color
    const prevFix = el.getAttribute('data-ax-contrast-fixed');
    if (prevFix) {
      el.style.removeProperty('color');
      el.removeAttribute('data-ax-contrast-fixed');
    }

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      continue;
    }
    const textCol = parseColor(style.color);
    if (!textCol || textCol.a < 0.15) continue;

    const bgCol = resolveEffectiveBackground(el, fallbackBg);
    const textLum = relativeLuminance(textCol);
    const bgLum = relativeLuminance(bgCol);

    // Light/white text on light/white background -> automatically turn dark black
    if (bgLum > 0.62 && textLum > 0.56) {
      el.style.setProperty('color', '#0f172a', 'important');
      el.setAttribute('data-ax-contrast-fixed', 'dark');
      continue;
    }

    // Dark/black text on dark/black background -> automatically turn crisp light
    if (bgLum < 0.14 && textLum < 0.16) {
      el.style.setProperty('color', '#f8fafc', 'important');
      el.setAttribute('data-ax-contrast-fixed', 'light');
    }
  }
}
