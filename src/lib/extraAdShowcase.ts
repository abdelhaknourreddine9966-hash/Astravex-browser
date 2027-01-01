import { FullAdChapter, FullAdSfxCallbacks } from './fullAdShowcase';

export const EXTRA_AD_DURATION = 24.0;

export const EXTRA_AD_CHAPTERS: FullAdChapter[] = [
  { id: 'freeze', start: 0, end: 6.5, labelAr: 'تجميد أبيض + كتم الصوت', labelEn: 'White Freeze + Mute' },
  { id: 'offline4k', start: 6.5, end: 12.5, labelAr: 'فيديوهات بدون نت', labelEn: 'Videos Without Internet' },
  { id: 'studio3d', start: 12.5, end: 18.5, labelAr: 'ألعاب 3D وبرمجة سهلة', labelEn: '3D Games & Easy Coding' },
  { id: 'vpn', start: 18.5, end: 24.0, labelAr: 'خصوصية + حماية VPN', labelEn: 'Privacy + VPN Protection' },
];

export interface ExtraAdState {
  prevPhase: string;
  freezeTriggered: boolean;
  wakeTriggered: boolean;
  offlineSaved: boolean;
  prevCodeLine: number;
  blockedTrackers: number;
}

export function createExtraAdState(): ExtraAdState {
  return {
    prevPhase: '',
    freezeTriggered: false,
    wakeTriggered: false,
    offlineSaved: false,
    prevCodeLine: -1,
    blockedTrackers: 0,
  };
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

function drawCaption(ctx: CanvasRenderingContext2D, W: number, H: number, text: string, accent = '#10b981') {
  roundRect(ctx, 110, H - 76, W - 220, 50, 16, 'rgba(15, 23, 42, 0.92)', accent, 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Cairo", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H - 51);
}

function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, clicking: boolean, accent = '#38bdf8') {
  ctx.save();
  ctx.translate(x, y);
  if (clicking) {
    ctx.beginPath();
    ctx.arc(4, 4, 20, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(7, 19);
  ctx.lineTo(12, 30);
  ctx.lineTo(16, 28);
  ctx.lineTo(11, 17);
  ctx.lineTo(19, 17);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function renderExtraAdFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  state: ExtraAdState,
  axLogoImg: HTMLImageElement | null,
  sfx: FullAdSfxCallbacks | null,
  isAr = true
) {
  ctx.clearRect(0, 0, W, H);

  const phase = t < 6.5 ? 'freeze' : t < 12.5 ? 'offline4k' : t < 18.5 ? 'studio3d' : 'vpn';

  if (sfx && phase !== state.prevPhase) {
    if (phase === 'freeze') {
      sfx.playTone(460, 0.16, 'sine', 0.05, 680);
    } else if (phase === 'offline4k') {
      sfx.playTone(540, 0.18, 'triangle', 0.05, 820);
    } else if (phase === 'studio3d') {
      sfx.playAstravexWarpSfx();
    } else if (phase === 'vpn') {
      sfx.playMillionDoneChord();
    }
    state.prevPhase = phase;
  }

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#070a14');
  bg.addColorStop(1, '#081b20');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // ------------------------------------------------------------------
  // SCENE 1: SIMPLE WHITE FREEZE + MUTE + FAST WAKE (0s -> 6.5s)
  // ------------------------------------------------------------------
  if (t < 6.5) {
    const switchedAway = t >= 2.0 && t < 4.7;
    const wokeBack = t >= 4.7;

    if (sfx && switchedAway && !state.freezeTriggered) {
      state.freezeTriggered = true;
      sfx.playTone(620, 0.14, 'triangle', 0.05, 310);
    }
    if (sfx && wokeBack && !state.wakeTriggered) {
      state.wakeTriggered = true;
      sfx.playTone(980, 0.16, 'sine', 0.06, 1560);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      isAr ? '1. التبويب القديم يتجمد ويختفي صوته تلقائياً' : '1. Idle Tabs Freeze White & Mute Automatically',
      W / 2,
      54
    );

    // Simple 2 big tabs at top
    roundRect(ctx, 140, 108, W - 280, 490, 24, '#14141a', '#38bdf8', 2.5);
    roundRect(ctx, 140, 108, W - 280, 64, 24, '#1c1b22');

    // Tab 1: Video
    roundRect(
      ctx,
      166,
      120,
      280,
      42,
      12,
      switchedAway ? '#ffffff' : '#2b2a33',
      switchedAway ? '#cbd5e1' : '#38bdf8',
      2
    );
    ctx.fillStyle = switchedAway ? '#0f172a' : '#ffffff';
    ctx.font = '800 16px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      switchedAway
        ? isAr ? '❄️ 🔇 صفحة الفيديو (مجمّدة)' : '❄️ 🔇 Video Tab (Frozen)'
        : isAr ? '🎬 صفحة الفيديو' : '🎬 Video Tab',
      306,
      141
    );

    // Tab 2: Other page
    roundRect(
      ctx,
      466,
      120,
      260,
      42,
      12,
      switchedAway ? '#2b2a33' : '#ffffff',
      switchedAway ? '#10b981' : '#cbd5e1',
      2
    );
    ctx.fillStyle = switchedAway ? '#ffffff' : '#334155';
    ctx.fillText(
      switchedAway
        ? isAr ? '📄 صفحة ثانية (أنت هنا)' : '📄 Second Tab (Active)'
        : isAr ? '❄️ 🔇 صفحة ثانية' : '❄️ 🔇 Second Tab',
      596,
      141
    );

    // Big crystal clear content
    if (!switchedAway) {
      roundRect(ctx, 180, 198, W - 360, 366, 20, '#0f172a', wokeBack ? '#38bdf8' : '#10b981', 2.5);
      ctx.font = '88px system-ui, sans-serif';
      ctx.fillText(wokeBack ? '⚡🎬' : '🎬🔊', W / 2, 315);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 30px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        wokeBack
          ? isAr ? 'رجع الفيديو بسرعة البرق!' : 'Video Woke Up at Lightning Speed!'
          : isAr ? 'الفيديو شغّال بالصوت الآن' : 'Video Playing with Audio',
        W / 2,
        422
      );
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 20px "Cairo", system-ui, sans-serif';
      ctx.fillText(
        wokeBack
          ? isAr ? 'بدون انتظار أو تقطيع ⚡' : 'Zero waiting or stutter ⚡'
          : isAr ? 'الآن لاحظ عندما نفتح صفحة ثانية...' : 'Now watch when switching tabs...',
        W / 2,
        476
      );
    } else {
      roundRect(ctx, 180, 198, W - 360, 366, 20, '#ffffff', '#cbd5e1', 2.5);
      ctx.font = '96px system-ui, sans-serif';
      ctx.fillText('🔇', W / 2, 310);
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 32px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'شاشة بيضاء + كتم الصوت!' : 'White Freeze + Muted!', W / 2, 420);
      ctx.fillStyle = '#0284c7';
      ctx.font = '800 22px "Cairo", system-ui, sans-serif';
      ctx.fillText(isAr ? 'استهلاك الصفحة القديمة صار 0% 💚' : 'Idle Tab Usage Dropped to 0% 💚', W / 2, 476);
    }

    if (t < 2.3) {
      const p = Math.min(1, Math.max(0, (t - 1.1) / 0.8));
      drawPointer(ctx, 306 + (596 - 306) * p, 141, t >= 1.85 && t < 2.2, '#10b981');
    } else if (t >= 4.0 && t < 5.2) {
      const p = Math.min(1, (t - 4.0) / 0.65);
      drawPointer(ctx, 596 + (306 - 596) * p, 141, t >= 4.6 && t < 4.95, '#38bdf8');
    }

    drawCaption(
      ctx,
      W,
      H,
      switchedAway
        ? isAr
          ? 'عندما تترك الصفحة: تصبح بيضاء ويختفي صوتها لتوفير البطارية والسرعة'
          : 'When you switch tabs: background tab freezes white & mutes to save speed & battery'
        : wokeBack
        ? isAr
          ? 'وعندما ترجع إليها: تشتغل فوراً بسرعة البرق!'
          : 'When you return: it wakes up instantaneously!'
        : isAr
        ? 'ميزة التجميد الذكي في Astravex'
        : 'Smart Freeze Engine in Astravex',
      '#38bdf8'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 2: OFFLINE VIDEO LIBRARY (6.5s -> 12.5s)
  // ------------------------------------------------------------------
  if (t < 12.5) {
    const vT = t - 6.5;
    const offline = vT >= 2.6;

    if (sfx && offline && !state.offlineSaved) {
      state.offlineSaved = true;
      sfx.playTone(740, 0.16, 'triangle', 0.06, 1120);
    }

    ctx.fillStyle = '#fde68a';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '2. احفظ فيديوهاتك وشاهدها حتى بدون إنترنت!' : '2. Save Videos & Watch Without Internet!', W / 2, 54);

    // Left: Offline Toggle visual
    roundRect(ctx, 110, 130, 440, 440, 26, '#0f172a', offline ? '#10b981' : '#f59e0b', 2.5);
    ctx.font = '96px system-ui, sans-serif';
    ctx.fillText(offline ? '📵' : '🌐', 330, 270);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      offline ? (isAr ? 'الإنترنت مقطوع الآن!' : 'Internet Disconnected!') : (isAr ? 'جاري حفظ الفيديو...' : 'Saving Video Offline...'),
      330,
      390
    );
    ctx.fillStyle = offline ? '#6ee7b7' : '#fde68a';
    ctx.font = '700 19px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      offline ? (isAr ? 'لكن الفيديو محفوظ عندك ✅' : 'But your video is saved locally ✅') : (isAr ? 'بضغطة زر واحدة فقط' : 'With a single click'),
      330,
      446
    );

    // Right: Playing 4K Video smoothly
    roundRect(ctx, W - 670, 130, 560, 440, 26, 'rgba(6, 78, 59, 0.28)', '#10b981', 2.5);
    ctx.font = '96px system-ui, sans-serif';
    ctx.fillText('🎬▶️', W - 390, 270);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'الفيديو يعمل بجودة 4K' : 'Playing in 4K Quality', W - 390, 390);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 19px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'نفس الفيديو الأصلي · بدون تقطيع · بدون نت' : 'Original video · Zero stutter · Offline ready', W - 390, 446);

    drawCaption(
      ctx,
      W,
      H,
      isAr
        ? 'مكتبة فيديو Astravex تحفظ نفس فيديوهاتك للعمل بدون إنترنت تماماً!'
        : 'Astravex Video Library saves your videos for seamless offline playback!',
      '#f59e0b'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 3: 3D GAMES & EASY STUDIO (12.5s -> 18.5s)
  // ------------------------------------------------------------------
  if (t < 18.5) {
    const sT = t - 12.5;
    ctx.fillStyle = '#f9a8d4';
    ctx.font = '900 32px "Cairo", system-ui, sans-serif';
    ctx.fillText(
      isAr ? '3. ألعاب 3D وبرمجة ومواقع داخل المتصفح مباشرة' : '3. Built-in 3D Games & Coding Studio Inside Browser',
      W / 2,
      54
    );

    // Left: 3D Game Cube
    roundRect(ctx, 110, 126, 510, 450, 24, '#091224', '#22d3ee', 2.5);
    const gCx = 365;
    const gCy = 290;
    const rotY = sT * 1.6;
    const rotX = sT * 1.0;
    const pts = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ].map(([x, y, z]) => {
      const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
      const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
      const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
      const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
      const scale = 175 / (3.4 + z2);
      return [gCx + x1 * scale, gCy + y2 * scale];
    });
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ].forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(pts[a][0], pts[a][1]);
      ctx.lineTo(pts[b][0], pts[b][1]);
      ctx.stroke();
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? '🎮 ألعاب ثلاثية الأبعاد 3D' : '🎮 3D Browser Games', 365, 472);
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 17px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'سلسة وسريعة بدون تثبيت' : 'Smooth 60fps without installs', 365, 518);

    // Right: Coding & AI
    roundRect(ctx, W - 620, 126, 510, 450, 24, '#0f172a', '#ec4899', 2.5);
    ctx.font = '92px system-ui, sans-serif';
    ctx.fillText('💻✨', W - 365, 286);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'استوديو الأكواد والذكاء الاصطناعي' : 'AI & Multi-Language Code Studio', W - 365, 422);
    ctx.fillStyle = '#f9a8d4';
    ctx.font = '700 17px "Cairo", system-ui, sans-serif';
    ctx.fillText(isAr ? 'اصنع مواقع وألعاب بلحظة واحدة' : 'Build apps & games in seconds', W - 365, 476);

    drawCaption(
      ctx,
      W,
      H,
      isAr ? 'كل أدوات الترفيه والعمل والبرمجة جاهزة داخل Astravex!' : 'Entertainment, productivity, and coding built right into Astravex!',
      '#ec4899'
    );
    return;
  }

  // ------------------------------------------------------------------
  // SCENE 4: PRIVACY + VPN FINALE (18.5s -> 24.0s)
  // ------------------------------------------------------------------
  const vT = t - 18.5;
  const blocked = Math.min(99, Math.round((vT / 3.2) * 99));
  if (sfx && blocked > state.blockedTrackers + 15) {
    state.blockedTrackers = blocked;
    sfx.playTone(880 + blocked * 3, 0.04, 'sine', 0.03);
  }

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '900 32px "Cairo", system-ui, sans-serif';
  ctx.fillText(isAr ? '4. خصوصية كاملة + VPN مجاني يمنع التجسس!' : '4. Complete Privacy + Free Built-in VPN!', W / 2, 54);

  roundRect(ctx, 160, 120, W - 320, 460, 28, 'rgba(6, 78, 59, 0.25)', '#10b981', 3);
  if (axLogoImg && axLogoImg.complete && axLogoImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(W / 2 - 44, 152, 88, 88, 22);
    ctx.clip();
    ctx.drawImage(axLogoImg, W / 2 - 44, 152, 88, 88);
    ctx.restore();
  } else {
    ctx.font = '78px system-ui, sans-serif';
    ctx.fillText('🛡️', W / 2, 196);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Cairo", system-ui, sans-serif';
  ctx.fillText(
    isAr ? `تم منع ${blocked}+ أداة تتبع وإعلان مزعج!` : `Blocked ${blocked}+ Trackers & Intrusive Ads!`,
    W / 2,
    305
  );

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 22px "Cairo", system-ui, sans-serif';
  ctx.fillText(isAr ? '🔒 تصفّح مخفي ومشفّر بـ VPN مدمج' : '🔒 Encrypted Private Browsing with Built-in VPN', W / 2, 378);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = '700 20px "Cairo", system-ui, sans-serif';
  ctx.fillText(isAr ? 'لا أحد يستطيع مراقبتك أو سرقة بياناتك' : 'Nobody can track or steal your activity', W / 2, 438);

  drawCaption(ctx, W, H, isAr ? '⚡ ASTRAVEX — سرعة البرق وخصوصية 100%!' : '⚡ ASTRAVEX — Lightning Speed & 100% Privacy!', '#10b981');
}

export function scheduleExtraAdAudio(off: OfflineAudioContext) {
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

  // Scene 1: Freeze & Wake (0 -> 6.5s)
  schedTone(0.05, 460, 0.16, 'sine', 0.14, 680);
  schedTone(2.0, 620, 0.14, 'triangle', 0.14, 310);
  schedTone(4.7, 980, 0.18, 'sine', 0.18, 1560);

  // Scene 2: 4K Offline Save (6.5 -> 12.5s)
  schedTone(6.55, 540, 0.18, 'triangle', 0.15, 820);
  schedTone(9.1, 740, 0.18, 'triangle', 0.16, 1120);

  // Scene 3: 3D & Studio (12.5 -> 18.5s)
  [330, 440, 659.25, 880].forEach((freq, idx) => {
    schedTone(12.5 + idx * 0.045, freq, 0.42, idx % 2 === 0 ? 'sine' : 'triangle', 0.13);
  });

  // Scene 4: Privacy & VPN Finale (18.5 -> 24s)
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => schedTone(18.5, f, 0.65, 'triangle', 0.14));
  for (let i = 0; i < 5; i++) {
    schedTone(19.0 + i * 0.6, 880 + i * 35, 0.045, 'sine', 0.08);
  }
  [523.25, 659.25, 783.99, 1046.5].forEach((f) => schedTone(22.6, f, 1.0, 'sine', 0.15));
}
