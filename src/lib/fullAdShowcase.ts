export const FULL_AD_DURATION = 36.0;

export interface FullAdParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FullAdChapter {
  id: string;
  start: number;
  end: number;
  labelAr: string;
  labelEn: string;
}

export const FULL_AD_CHAPTERS: FullAdChapter[] = [
  { id: 'intro', start: 0, end: 5.0, labelAr: 'الفرق ببساطة', labelEn: 'Simple Intro' },
  { id: 'tabs', start: 5.0, end: 13.0, labelAr: 'التبويبات: 8 vs مليون', labelEn: 'Tabs: 8 vs 1M' },
  { id: 'danger', start: 13.0, end: 20.0, labelAr: 'خطر الفيروسات في كروم', labelEn: 'Virus Risk on Chrome' },
  { id: 'antivirus', start: 20.0, end: 29.5, labelAr: 'كيف يحميك Astravex؟', labelEn: 'How Astravex Protects You' },
  { id: 'privacy', start: 29.5, end: 36.0, labelAr: 'الخلاصة والمميزات', labelEn: 'Key Features' },
];

export interface FullAdState {
  particles: FullAdParticle[];
  chromeTabsExploded: boolean;
  pcVirusExploded: boolean;
  virusZapped: boolean;
  prevPhase: string;
  lastTabSfx: number;
  lastAxTick: number;
  lastScanBeep: number;
  prevFeatureIdx: number;
  wakeFlashPlayed: boolean;
}

export function createFullAdState(): FullAdState {
  return {
    particles: [],
    chromeTabsExploded: false,
    pcVirusExploded: false,
    virusZapped: false,
    prevPhase: '',
    lastTabSfx: 1,
    lastAxTick: -1,
    lastScanBeep: -1,
    prevFeatureIdx: -1,
    wakeFlashPlayed: false,
  };
}

export interface FullAdSfxCallbacks {
  playTone: (freq: number, dur: number, type?: OscillatorType, gain?: number, slideTo?: number) => void;
  playChromeTabSfx: (tabNum: number) => void;
  playExplosionSound: () => void;
  playCrashErrorSound: (idx: number) => void;
  playAstravexWarpSfx: () => void;
  playAstravexTabChime: (progress: number) => void;
  playMillionDoneChord: () => void;
}

function makeParticles(cx: number, cy: number, palette: string[], count = 80): FullAdParticle[] {
  const out: FullAdParticle[] = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
    const spd = 110 + Math.random() * 500;
    out.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 4 + Math.random() * 11,
      color: palette[i % palette.length],
      life: 0,
      maxLife: 0.8 + Math.random() * 0.8,
    });
  }
  return out;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lw = 2
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawCaptionBar(ctx: CanvasRenderingContext2D, W: number, H: number, text: string, accent = '#10b981') {
  roundRect(ctx, 110, H - 76, W - 220, 50, 16, 'rgba(15, 23, 42, 0.92)', accent, 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Cairo", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H - 51);
}

export function renderFullAdFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  dt: number,
  state: FullAdState,
  axLogoImg: HTMLImageElement | null,
  sfx: FullAdSfxCallbacks | null,
  isAr = true
) {
  ctx.clearRect(0, 0, W, H);

  const phase =
    t < 5.0 ? 'intro' : t < 13.0 ? 'tabs' : t < 20.0 ? 'danger' : t < 29.5 ? 'antivirus' : 'privacy';

  if (sfx && phase !== state.prevPhase) {
    if (phase === 'intro') {
      sfx.playTone(360, 0.22, 'triangle', 0.05, 580);
    } else if (phase === 'tabs') {
      state.lastTabSfx = 1;
      state.lastAxTick = -1;
      sfx.playTone(420, 0.14, 'sine', 0.04, 620);
    } else if (phase === 'danger') {
      sfx.playTone(220, 0.25, 'sawtooth', 0.06, 150);
    } else if (phase === 'antivirus') {
      state.lastScanBeep = -1;
      sfx.playAstravexWarpSfx();
    } else if (phase === 'privacy') {
      state.prevFeatureIdx = -1;
      sfx.playMillionDoneChord();
    }
    state.prevPhase = phase;
  }

  // Clean dark background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#060a14');
  bg.addColorStop(1, '#081b1e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // ------------------------------------------------------------------
  // SCENE 1: SIMPLE INTRO (0s -> 5.0s)
  // ------------------------------------------------------------------
  if (t < 5.0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'الفرق ببساطة بين كروم و Astravex' : 'Chrome vs Astravex — Simply Explained', W / 2, 66);

    // Left Card: Chrome
    roundRect(ctx, 84, 130, 480, 440, 28, 'rgba(127, 29, 29, 0.24)', '#ef4444', 2.5);
    ctx.font = '88px system-ui, sans-serif';
    ctx.fillText('🐢', 324, 240);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 28px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'المتصفحات العادية' : 'Standard Browsers', 324, 336);
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 20px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '❌ يعلق بسرعة' : '❌ Freezes Quickly', 324, 408);
    ctx.fillText(isAr ? '❌ لا يفحص الفيروسات' : '❌ Ignores Hidden Viruses', 324, 458);
    ctx.fillText(isAr ? '❌ يستهلك جهازك' : '❌ Drains Your PC RAM', 324, 508);

    // Center VS
    roundRect(ctx, W / 2 - 44, 306, 88, 88, 44, '#0f172a', '#38bdf8', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText('VS', W / 2, 352);

    // Right Card: Astravex
    roundRect(ctx, W - 564, 130, 480, 440, 28, 'rgba(6, 78, 59, 0.28)', '#10b981', 2.5);
    if (axLogoImg && axLogoImg.complete && axLogoImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(W - 368, 178, 88, 88, 22);
      ctx.clip();
      ctx.drawImage(axLogoImg, W - 368, 178, 88, 88);
      ctx.restore();
    } else {
      ctx.font = '88px system-ui, sans-serif';
      ctx.fillText('⚡', W - 324, 222);
    }
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '900 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('ASTRAVEX', W - 324, 316);
    ctx.fillStyle = '#ecfdf5';
    ctx.font = '700 20px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '✅ خفيف وسريع جداً' : '✅ Ultra Light & Lightning Fast', W - 324, 396);
    ctx.fillText(isAr ? '✅ يحذف الفيروس تلقائياً' : '✅ Auto-Deletes Viruses', W - 324, 448);
    ctx.fillText(isAr ? '✅ يحمي خصوصيتك 100%' : '✅ 100% Privacy Protection', W - 324, 500);

    drawCaptionBar(ctx, W, H, isAr ? 'شاهد التجربة الحقيقية الآن خطوة بخطوة 👇' : 'Watch the live comparison step by step 👇', '#38bdf8');
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 2: TABS BATTLE (5.0s -> 13.0s)
  // ------------------------------------------------------------------
  if (t < 13.0) {
    const sT = t - 5.0; // 0 .. 8.0s
    const tabProg = Math.min(1, sT / 4.6);
    const chromeTabs = Math.max(1, Math.min(8, 1 + Math.floor(tabProg * 7.99)));
    const chromeCrashed = sT >= 4.8;

    if (!state.chromeTabsExploded && chromeCrashed) {
      state.chromeTabsExploded = true;
      state.particles = makeParticles(330, 355, ['#ef4444', '#f97316', '#facc15', '#ffffff'], 80);
      sfx?.playExplosionSound();
    }
    if (sfx && !chromeCrashed && chromeTabs > state.lastTabSfx) {
      state.lastTabSfx = chromeTabs;
      sfx.playChromeTabSfx(chromeTabs);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'أولاً: كم صفحة تقدر تفتح في نفس الوقت؟' : '1. How Many Tabs Can You Open at Once?', W / 2, 54);

    // LEFT: Chrome (8 tabs -> explodes)
    const shake = chromeCrashed && sT < 5.8 ? 14 * (1 - (sT - 4.8)) : 0;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    roundRect(ctx, 64, 108, 540, 500, 24, chromeCrashed ? '#190609' : '#1e293b', '#ef4444', 2.5);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 24px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'في كروم:' : 'In Chrome:', 334, 155);

    if (!chromeCrashed) {
      const pct = Math.min(100, Math.round(14 + ((chromeTabs - 1) / 7) * 86));
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 56px monospace';
      ctx.fillText(`${chromeTabs} / 8`, 334, 245);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 20px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'صفحات مفتوحة' : 'Open Tabs', 334, 298);

      // Big simple bar
      roundRect(ctx, 134, 360, 400, 42, 21, '#0f172a', '#ef4444', 2);
      roundRect(ctx, 138, 364, Math.max(30, (392 * pct) / 100), 34, 17, pct > 70 ? '#ef4444' : '#f59e0b');
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? `ضغط الجهاز: ${pct}% 🔥` : `System Load: ${pct}% 🔥`, 334, 448);
    } else {
      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.life += dt;
        const a = Math.max(0, 1 - p.life / p.maxLife);
        if (a > 0) {
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          ctx.restore();
        }
      }
      ctx.font = '82px system-ui, sans-serif';
      ctx.fillText('💥', 334, 290);
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 32px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'انفجر عند 8 صفحات!' : 'Exploded at 8 Tabs!', 334, 392);
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 18px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'توقّف المتصفح وعلّق الجهاز' : 'Browser froze & crashed the PC', 334, 444);
    }
    ctx.restore();

    // RIGHT: Astravex (1,000,000 tabs -> 0% usage!)
    const axProg = Math.min(1, sT / 5.4);
    const axCount = Math.min(1000000, Math.max(1, Math.round(Math.pow(10, axProg * 6))));
    if (sfx && axProg < 0.98 && Math.floor(sT * 9) !== state.lastAxTick) {
      state.lastAxTick = Math.floor(sT * 9);
      sfx.playAstravexTabChime(axProg);
    }

    roundRect(ctx, W - 604, 108, 540, 500, 24, 'rgba(6, 78, 59, 0.25)', '#10b981', 2.5);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '900 24px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'في Astravex:' : 'In Astravex:', W - 334, 155);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px monospace';
    ctx.fillText(axCount.toLocaleString('en-US'), W - 334, 245);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 20px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'صفحة مفتوحة في نفس الوقت!' : 'Tabs Open Simultaneously!', W - 334, 298);

    // Simple green bar 0%
    roundRect(ctx, W - 534, 360, 400, 42, 21, '#052e22', '#10b981', 2);
    roundRect(ctx, W - 530, 364, 52, 34, 17, '#10b981');
    ctx.fillStyle = '#34d399';
    ctx.font = '900 24px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'ضغط الجهاز: 0% 💚' : 'System Load: 0% 💚', W - 334, 448);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 17px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '❄️ يجمّد الصفحات غير المستخدمة ويكتم صوتها' : '❄️ Freezes idle tabs & mutes audio', W - 334, 514);

    drawCaptionBar(
      ctx,
      W,
      H,
      isAr
        ? 'النتيجة: كروم ينهار عند 8 صفحات — و Astravex يفتح مليون بدون تعليق!'
        : 'Result: Chrome crashes at 8 tabs — Astravex handles 1,000,000 with zero lag!',
      '#10b981'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 3: DANGER OF SUSPICIOUS DOWNLOAD ON NORMAL BROWSERS (13.0s -> 20.0s)
  // ------------------------------------------------------------------
  if (t < 20.0) {
    const dT = t - 13.0; // 0 .. 7.0s
    const exploded = dT >= 4.2;

    if (!state.pcVirusExploded && exploded) {
      state.pcVirusExploded = true;
      state.particles = makeParticles(W / 2, 340, ['#ef4444', '#f97316', '#facc15', '#ffffff'], 95);
      sfx?.playExplosionSound();
    }

    const shake = exploded && dT < 5.5 ? 16 * (1 - (dT - 4.2) / 1.3) : 0;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      isAr
        ? 'ثانياً: ماذا يحدث لو حمّلت ملفاً من موقع مشبوه في كروم؟'
        : '2. What Happens When Downloading a Suspicious File on Chrome?',
      W / 2,
      54
    );

    roundRect(ctx, 160, 112, W - 320, 492, 26, exploded ? '#190508' : '#1e293b', '#ef4444', 2.5);

    if (!exploded) {
      // Clear 2-step sequence: Step 1 (folder arrives) -> Step 2 (virus jumps out)
      const step2 = dT >= 2.0;

      roundRect(ctx, W / 2 - 220, 175, 440, 150, 20, '#0f172a', '#ef4444', 2);
      ctx.font = '68px system-ui, sans-serif';
      ctx.fillText('📦', W / 2 - 120, 250);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'ملف محمّل من الإنترنت' : 'Downloaded File Package', W / 2 + 52, 232);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '700 16px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'كروم لم يفحص ما داخل الملف!' : 'Chrome never inspected inside!', W / 2 + 52, 272);

      if (step2) {
        const pop = Math.min(1, (dT - 2.0) / 0.6);
        ctx.save();
        ctx.translate(W / 2, 465);
        ctx.scale(0.6 + pop * 0.45, 0.6 + pop * 0.45);
        roundRect(ctx, -200, -75, 400, 150, 22, '#450a0a', '#ef4444', 3);
        ctx.font = '60px system-ui, sans-serif';
        ctx.fillText('🦠', -115, 0);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px "Cairo", system-ui, sans-serif';
        ctx.fillText(isAr ? 'فيروس مخفي بالداخل!' : 'Hidden Virus Inside!', 52, -16);
        ctx.fillStyle = '#fecaca';
        ctx.font = '700 16px "Cairo", system-ui, sans-serif';
        ctx.fillText(isAr ? 'ينفتح مباشرة مع الملف...' : 'Launches instantly with file...', 52, 24);
        ctx.restore();
      }
    } else {
      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life += dt;
        const a = Math.max(0, 1 - p.life / p.maxLife);
        if (a > 0) {
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          ctx.restore();
        }
      }
      ctx.font = '96px system-ui, sans-serif';
      ctx.fillText('💻💥🦠', W / 2, 275);
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 36px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'تضرّر الجهاز بسبب الفيروس!' : 'Device Infected by Malware!', W / 2, 400);
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 20px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        isAr ? 'لأن المتصفح العادي لم ينظّف الملف قبل فتحه' : 'Because standard browsers failed to sanitize the file',
        W / 2,
        460
      );
    }
    ctx.restore();

    drawCaptionBar(
      ctx,
      W,
      H,
      isAr
        ? 'المشكلة: المتصفح العادي يحمّل الفيروس مع الملف ولا يحميك!'
        : 'Problem: Standard browsers let malicious downloads run unprotected!',
      '#ef4444'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 4: HOW ASTRAVEX PROTECTS YOU — SUPER CLEAR 3 STEPS (20.0s -> 29.5s)
  // ------------------------------------------------------------------
  if (t < 29.5) {
    const avT = t - 20.0; // 0 .. 9.5s
    const stepNum = avT < 2.8 ? 1 : avT < 5.6 ? 2 : 3;

    if (sfx && avT > 2.8 && avT < 7.2 && Math.floor(avT * 3) !== state.lastScanBeep) {
      state.lastScanBeep = Math.floor(avT * 3);
      sfx.playTone(stepNum === 3 ? 960 : 660, 0.06, 'sine', 0.035, stepNum === 3 ? 1240 : 780);
    }
    if (!state.virusZapped && avT >= 7.0) {
      state.virusZapped = true;
      state.particles = makeParticles(W - 250, 345, ['#10b981', '#38bdf8', '#facc15', '#ffffff'], 70);
      sfx?.playTone(1100, 0.22, 'triangle', 0.08, 320);
    }

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      isAr ? 'كيف يحميك Astravex من نفس الملف؟ (في 3 خطوات)' : 'How Astravex Protects You from the Same File (3 Steps)',
      W / 2,
      54
    );

    // Clear 3-step top indicator
    const stepTitles = isAr
      ? ['1. يمسك الملف', '2. يفحص داخله', '3. يحذف الفيروس ويكمل التحميل']
      : ['1. Quarantines File', '2. Deep Folder Scan', '3. Deletes Virus & Finishes'];
    stepTitles.forEach((lbl, i) => {
      const active = i + 1 <= stepNum;
      const current = i + 1 === stepNum;
      const sx = 120 + i * 355;
      roundRect(
        ctx,
        sx,
        104,
        330,
        46,
        14,
        current ? 'rgba(16, 185, 129, 0.28)' : active ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.05)',
        current ? '#10b981' : 'rgba(255,255,255,0.16)',
        2
      );
      ctx.fillStyle = active ? '#ecfdf5' : '#64748b';
      ctx.font = '800 17px "Cairo", system-ui, sans-serif';
      ctx.fillText(lbl, sx + 165, 127);
    });

    // Main simple visual box on the left/center: Folder
    roundRect(ctx, 110, 178, 660, 410, 24, '#0f172a', stepNum === 3 && avT >= 7.0 ? '#10b981' : '#38bdf8', 2.5);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 22px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '📦 داخل المجلد المحمّل:' : '📦 Inside Downloaded Folder:', 440, 222);

    // Two clean normal files
    roundRect(ctx, 160, 266, 560, 68, 16, 'rgba(16, 185, 129, 0.14)', '#10b981', 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '📄 ملفات البرنامج السليمة   ✅ آمنة' : '📄 Clean App Files   ✅ Safe', 440, 300);

    // The hidden virus -> spotted -> pulled out -> gone!
    if (avT < 7.0) {
      const pullP = avT < 5.6 ? 0 : Math.min(1, (avT - 5.6) / 1.4);
      const vx = 160 + pullP * 690;
      const vy = 368 - Math.sin(pullP * Math.PI) * 50;

      if (avT >= 5.5) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(W - 250, 310);
        ctx.lineTo(vx + 280, vy + 38);
        ctx.stroke();
      }

      roundRect(ctx, vx, vy, 560, 76, 16, '#450a0a', '#ef4444', 2.5);
      ctx.fillStyle = '#fecaca';
      ctx.font = '800 21px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        stepNum === 1
          ? isAr ? '🦠 شيء مخفي داخل المجلد...' : '🦠 Hidden payload inside folder...'
          : stepNum === 2
          ? isAr ? '🔍 تم اكتشاف الفيروس!' : '🔍 Virus threat detected!'
          : isAr ? '⚡ جاري سحب الفيروس للخارج!' : '⚡ Extracting virus payload!',
        vx + 280,
        vy + 38
      );
    } else {
      roundRect(ctx, 160, 368, 560, 86, 16, 'rgba(16, 185, 129, 0.2)', '#10b981', 2);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '900 24px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? '✅ المجلد نظيف 100% واكتمل التحميل!' : '✅ Folder 100% Clean & Download Complete!', 440, 411);
    }

    // Scanning light during Step 2
    if (stepNum === 2) {
      const scanY = 260 + ((Math.sin(avT * 5) + 1) / 2) * 200;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(140, scanY - 6, 600, 12);
    }

    // Right Zone: Astravex Shield & Trash
    roundRect(ctx, 810, 178, 360, 410, 24, 'rgba(6, 78, 59, 0.25)', '#10b981', 2.5);
    ctx.font = '78px system-ui, sans-serif';
    ctx.fillText(avT >= 7.0 ? '🗑️✨' : '🛡️', 990, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 23px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      stepNum === 1
        ? isAr ? 'درع Astravex' : 'Astravex Shield'
        : stepNum === 2
        ? isAr ? 'يفحص كل ملف' : 'Inspecting Files'
        : avT < 7.0
        ? isAr ? 'يسحب الفيروس!' : 'Pulling Threat!'
        : isAr ? 'تم حذف الفيروس ✅' : 'Virus Purged ✅',
      990,
      406
    );
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 16px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      avT >= 7.0
        ? isAr ? 'جهازك محمي بالكامل' : 'Your PC is 100% Protected'
        : isAr ? 'لا يسمح للفيروس بالعمل' : 'Blocks execution completely',
      990,
      456
    );

    if (avT >= 7.0) {
      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;
        const a = Math.max(0, 1 - p.life / p.maxLife);
        if (a > 0) {
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          ctx.restore();
        }
      }
    }

    drawCaptionBar(
      ctx,
      W,
      H,
      stepNum === 1
        ? isAr
          ? '1️⃣ أول ما تحمّل ملف، Astravex يوقفه داخل صندوق حماية'
          : '1️⃣ First, Astravex intercepts downloads in a sandbox'
        : stepNum === 2
        ? isAr
          ? '2️⃣ يفتح المجلد ويكتشف الفيروس المخفي قبل ما يشتغل'
          : '2️⃣ Inspects inside the folder & spots hidden threats'
        : isAr
        ? '3️⃣ يحذف الفيروس لوحده ويكمل تحميل ملفاتك النظيفة بأمان!'
        : '3️⃣ Removes the virus automatically & saves clean files!',
      '#10b981'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 5: SIMPLE 4-CARD SUMMARY FINALE (29.5s -> 36.0s)
  // ------------------------------------------------------------------
  const pT = t - 29.5;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Cairo", system-ui, sans-serif';
  ctx.fillText(isAr ? 'كل ما تحتاجه في متصفح واحد: ASTRAVEX' : 'Everything You Need in One Browser: ASTRAVEX', W / 2, 62);

  const cards = [
    {
      icon: '🛡️',
      title: isAr ? 'حذف الفيروسات قبل فتحها' : 'Virus Removal Before Launch',
      desc: isAr ? 'ينظف المجلدات تلقائياً ويحمي جهازك.' : 'Auto-cleans downloaded folders safely.',
      color: '#10b981',
    },
    {
      icon: '❄️',
      title: isAr ? 'مليون تبويب بدون تعليق' : '1,000,000 Tabs · Zero Lag',
      desc: isAr ? 'يجمّد الصفحات القديمة بشاشة بيضاء ويكتم صوتها.' : 'White freeze + instant mute for background tabs.',
      color: '#38bdf8',
    },
    {
      icon: '🔒',
      title: isAr ? 'خصوصية + VPN مجاني' : 'Privacy Shield + Free VPN',
      desc: isAr ? 'يمنع المواقع من تتبعك ويحجب الإعلانات.' : 'Blocks trackers, ads & collapses ad spaces.',
      color: '#818cf8',
    },
    {
      icon: '🎬',
      title: isAr ? 'فيديوهات 4K بدون إنترنت' : '4K Videos Offline',
      desc: isAr ? 'احفظ فيديوهاتك وشاهدها بأي وقت بسرعة البرق.' : 'Save and play your favorite 4K videos offline.',
      color: '#f59e0b',
    },
  ];

  cards.forEach((c, idx) => {
    const appearAt = idx * 0.55;
    if (pT < appearAt) return;
    if (sfx && idx > state.prevFeatureIdx) {
      state.prevFeatureIdx = idx;
      sfx.playTone(540 + idx * 80, 0.1, 'triangle', 0.04, 720 + idx * 80);
    }
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cw = 530;
    const ch = 200;
    const cx = col === 0 ? 90 : W - 90 - cw;
    const cy = 132 + row * 232;

    roundRect(ctx, cx, cy, cw, ch, 24, 'rgba(15, 23, 42, 0.88)', c.color, 2.5);
    ctx.font = '58px system-ui, sans-serif';
    if (isAr) {
      ctx.fillText(c.icon, cx + cw - 72, cy + 100);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px "Cairo", system-ui, sans-serif';
      ctx.fillText(c.title, cx + cw - 135, cy + 78);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 16px "Cairo", system-ui, sans-serif';
      ctx.fillText(c.desc, cx + cw - 135, cy + 126);
    } else {
      ctx.fillText(c.icon, cx + 72, cy + 100);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(c.title, cx + 135, cy + 78);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(c.desc, cx + 135, cy + 126);
    }
    ctx.textAlign = 'center';
  });

  drawCaptionBar(ctx, W, H, isAr ? '⚡ ASTRAVEX — سهل، سريع، وآمن للجميع!' : '⚡ ASTRAVEX — Simple, Lightning-Fast & Safe!', '#10b981');
}

export function scheduleFullAdAudio(off: OfflineAudioContext) {
  const schedTone = (
    at: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gainVal: number,
    slideTo?: number
  ) => {
    const osc = off.createOscillator();
    const g = off.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + dur);
    }
    g.gain.setValueAtTime(gainVal, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    osc.connect(g);
    g.connect(off.destination);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  };

  // Scene 1: Intro (0 -> 5s)
  schedTone(0.08, 360, 0.22, 'triangle', 0.16, 580);

  // Scene 2: Tabs battle (5s -> 13s; Chrome explosion @ 9.8s)
  schedTone(5.05, 420, 0.14, 'sine', 0.12, 620);
  for (let tabNum = 2; tabNum <= 8; tabNum++) {
    const at = 5.0 + ((tabNum - 1) / 7) * 4.6;
    schedTone(at, 1100, 0.04, 'triangle', 0.18, 250);
    schedTone(at + 0.01, 290 + tabNum * 70, 0.14, 'square', 0.14);
  }
  schedTone(9.8, 170, 0.9, 'sawtooth', 0.44, 26);

  // Scene 3: Danger on Chrome (13s -> 20s; explosion @ 17.2s)
  schedTone(13.05, 220, 0.25, 'sawtooth', 0.15, 150);
  schedTone(15.0, 520, 0.25, 'square', 0.14, 240);
  schedTone(17.2, 165, 0.95, 'sawtooth', 0.48, 22);
  const sampleRate = off.sampleRate;
  const noiseLen = Math.floor(sampleRate * 0.9);
  const nBuf = off.createBuffer(1, noiseLen, sampleRate);
  const nData = nBuf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) {
    nData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.26));
  }
  const nSrc = off.createBufferSource();
  nSrc.buffer = nBuf;
  const lp = off.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2100, 17.2);
  lp.frequency.exponentialRampToValueAtTime(110, 18.1);
  const nGain = off.createGain();
  nGain.gain.setValueAtTime(0.52, 17.2);
  nGain.gain.exponentialRampToValueAtTime(0.001, 18.12);
  nSrc.connect(lp);
  lp.connect(nGain);
  nGain.connect(off.destination);
  nSrc.start(17.2);
  nSrc.stop(18.15);

  // Scene 4: Astravex 3-step protection (20s -> 29.5s; virus zap @ 27s)
  [330, 440, 659.25, 880].forEach((freq, idx) => {
    schedTone(20.0 + idx * 0.045, freq, 0.42, idx % 2 === 0 ? 'sine' : 'triangle', 0.14);
  });
  for (let k = 0; k < 12; k++) {
    const at = 22.8 + k * 0.34;
    schedTone(at, at > 25.6 ? 960 : 660, 0.06, 'sine', 0.1, at > 25.6 ? 1240 : 780);
  }
  schedTone(27.0, 1100, 0.24, 'triangle', 0.24, 320);

  // Scene 5: Summary finale (29.5s -> 36s)
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => schedTone(29.5, f, 0.65, 'triangle', 0.14));
  for (let idx = 0; idx < 4; idx++) {
    schedTone(29.5 + idx * 0.55, 540 + idx * 80, 0.1, 'triangle', 0.12, 720 + idx * 80);
  }
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => schedTone(34.4, f, 1.0, 'sine', 0.15));
}
