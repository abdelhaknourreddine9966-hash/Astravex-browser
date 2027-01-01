import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, Trophy, Volume2, VolumeX, X, Pause, Gamepad2, Zap } from 'lucide-react';

export type ArcadeGameId =
  | 'flappy'
  | 'runner'
  | 'slasher'
  | 'pong'
  | 'breaker'
  | 'snake'
  | 'meteor'
  | 'blocks'
  | 'merge2048'
  | 'memory';

interface ArcadeMeta {
  id: ArcadeGameId;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  color: string;
  accent: string;
  controlsAr: string;
  controlsEn: string;
}

const ARCADE_GAMES: ArcadeMeta[] = [
  {
    id: 'flappy',
    titleAr: 'طائر النيون السريع',
    titleEn: 'Flappy Cyber Bird',
    descAr: 'حلق بين الأعمدة الليزرية واكسر الأرقام القياسية',
    descEn: 'Soar past glowing laser gates and beat your streak',
    color: '#06b6d4',
    accent: '#a855f7',
    controlsAr: 'النقر بالماوس أو Space / ↑',
    controlsEn: 'Click, Tap, Space or ↑',
  },
  {
    id: 'runner',
    titleAr: 'عدّاء المستقبل (قفز مزدوج)',
    titleEn: 'Cyber Dash Runner',
    descAr: 'اقفز فوق العقبات والدرونز بسرعة متزايدة',
    descEn: 'Double-jump over laser spikes & flying drones at high speed',
    color: '#f43f5e',
    accent: '#fb923c',
    controlsAr: 'Space / ↑ للقفز المزدوج · ↓ للنزول السريع',
    controlsEn: 'Space / ↑ Double Jump · ↓ Fast Drop',
  },
  {
    id: 'slasher',
    titleAr: 'تقطيع الأهداف والكومبو',
    titleEn: 'Cyber Orb Slasher',
    descAr: 'مرّر الماوس بسرعة لتقطيع الأهداف وتفادي القنابل',
    descEn: 'Swipe fast across flying orbs for combos & dodge bombs',
    color: '#10b981',
    accent: '#ec4899',
    controlsAr: 'حرّك أو اسحب الماوس عبر الكرات',
    controlsEn: 'Swipe or drag pointer across glowing orbs',
  },
  {
    id: 'pong',
    titleAr: 'هوكي النيون الذكي',
    titleEn: 'Neon Air Hockey',
    descAr: 'واجه الذكاء الاصطناعي في مباراة هوكي نيون سريعة',
    descEn: 'Fast reflex duel against smart AI — first to 7 wins!',
    color: '#3b82f6',
    accent: '#22d3ee',
    controlsAr: 'حرّك الماوس أو الأسهم ↑ ↓',
    controlsEn: 'Move Mouse or ↑ ↓ Arrows',
  },
  {
    id: 'breaker',
    titleAr: 'محطّم الطوب السريع',
    titleEn: 'Neon Brick Breaker',
    descAr: 'كسّر الصفوف بالكرة السريعة والتقط عناصر القوة',
    descEn: 'Smash glowing brick rows and catch paddle power-ups',
    color: '#0ea5e9',
    accent: '#f43f5e',
    controlsAr: 'الماوس أو الأسهم ← →',
    controlsEn: 'Mouse or Arrow Keys',
  },
  {
    id: 'meteor',
    titleAr: 'حرب النيازك والليزر',
    titleEn: 'Meteor Strike',
    descAr: 'دمّر النيازك والأعداء واحصد مضاعفات النقاط',
    descEn: 'Blast asteroid waves and rack up combo multipliers',
    color: '#6366f1',
    accent: '#fbbf24',
    controlsAr: 'الماوس أو الأسهم + إطلاق تلقائي',
    controlsEn: 'Mouse or Arrows · Auto-Fire',
  },
  {
    id: 'snake',
    titleAr: 'الأفعى المتطورة',
    titleEn: 'Hyper Snake',
    descAr: 'التهم الجواهر الذهبية وتفادَ الجدران وذيلك',
    descEn: 'Devour golden orbs, dodge walls, beat your best',
    color: '#10b981',
    accent: '#f59e0b',
    controlsAr: 'الأسهم أو WASD',
    controlsEn: 'Arrows or WASD',
  },
  {
    id: 'blocks',
    titleAr: 'تتريس النيون',
    titleEn: 'Astro Blocks',
    descAr: 'رتّب القطع المتساقطة وامسح الصفوف المتتالية',
    descEn: 'Rotate falling pieces and clear stacked lines',
    color: '#8b5cf6',
    accent: '#38bdf8',
    controlsAr: 'الأسهم · ↑ تدوير · Space إسقاط',
    controlsEn: 'Arrows · ↑ Rotate · Space Drop',
  },
  {
    id: 'merge2048',
    titleAr: 'تحدي 2048',
    titleEn: '2048 Fusion',
    descAr: 'ادمج المربعات المتماثلة للوصول إلى 2048 وأعلى',
    descEn: 'Slide and merge matching tiles to hit 2048+',
    color: '#f59e0b',
    accent: '#ec4899',
    controlsAr: 'الأسهم أو أزرار الاتجاه',
    controlsEn: 'Arrow Keys or Buttons',
  },
  {
    id: 'memory',
    titleAr: 'ذاكرة الرموز السريعة',
    titleEn: 'Memory Blitz',
    descAr: 'طابق البطاقات المتشابهة بأقل عدد من الحركات',
    descEn: 'Flip and match pairs with the fewest moves',
    color: '#ec4899',
    accent: '#14b8a6',
    controlsAr: 'النقر بالماوس أو اللمس',
    controlsEn: 'Click or Tap',
  },
];

const BEST_SCORE_PREFIX = 'astravex_arcade_best_v1_';

function readBest(id: ArcadeGameId): number {
  try {
    return Math.max(0, Number(localStorage.getItem(BEST_SCORE_PREFIX + id) || 0) || 0);
  } catch {
    return 0;
  }
}

function saveBest(id: ArcadeGameId, score: number): number {
  const prev = readBest(id);
  const next = Math.max(prev, Math.floor(score));
  if (next > prev) {
    try {
      localStorage.setItem(BEST_SCORE_PREFIX + id, String(next));
    } catch {}
  }
  return next;
}

function playTone(enabled: boolean, freq: number, duration = 0.08, type: OscillatorType = 'sine', vol = 0.06) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {}
}

// ---------- 1. Brick Breaker Canvas Game ----------
const BrickBreakerCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    let score = 0;
    let lives = 3;
    let level = 1;
    let paddleW = 112;
    let paddleX = (W - paddleW) / 2;
    let ballX = W / 2;
    let ballY = H - 56;
    let vx = 4.2 * (Math.random() > 0.5 ? 1 : -1);
    let vy = -4.6;
    const ballR = 8;
    const keys: Record<string, boolean> = {};
    let dead = false;

    const colors = ['#f43f5e', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#a78bfa'];
    let bricks: Array<{ x: number; y: number; w: number; h: number; hp: number; color: string }> = [];
    const buildBricks = () => {
      bricks = [];
      const rows = Math.min(6, 4 + Math.floor(level / 2));
      const cols = 10;
      const bw = 62;
      const bh = 20;
      const gap = 6;
      const offsetX = (W - (cols * bw + (cols - 1) * gap)) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bricks.push({
            x: offsetX + c * (bw + gap),
            y: 44 + r * (bh + gap),
            w: bw,
            h: bh,
            hp: r === 0 && level > 1 ? 2 : 1,
            color: colors[r % colors.length],
          });
        }
      }
    };
    buildBricks();

    let particles: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];
    let powerups: Array<{ x: number; y: number; vy: number; kind: 'wide' | 'life' }> = [];

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i++) {
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          life: 1,
          color,
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      keys[e.key] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key] = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * W;
      paddleX = Math.max(0, Math.min(W - paddleW, relX - paddleW / 2));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);

    let raf = 0;
    const loop = () => {
      if (!pausedRef.current && !dead) {
        if (keys['ArrowLeft'] || keys['a']) paddleX = Math.max(0, paddleX - 8.5);
        if (keys['ArrowRight'] || keys['d']) paddleX = Math.min(W - paddleW, paddleX + 8.5);

        ballX += vx;
        ballY += vy;

        if (ballX - ballR < 0) { ballX = ballR; vx = Math.abs(vx); playTone(soundRef.current, 320, 0.04); }
        if (ballX + ballR > W) { ballX = W - ballR; vx = -Math.abs(vx); playTone(soundRef.current, 320, 0.04); }
        if (ballY - ballR < 0) { ballY = ballR; vy = Math.abs(vy); playTone(soundRef.current, 360, 0.04); }

        if (ballY + ballR >= H - 28 && ballY - ballR <= H - 14 && ballX >= paddleX - 4 && ballX <= paddleX + paddleW + 4 && vy > 0) {
          const hit = (ballX - (paddleX + paddleW / 2)) / (paddleW / 2);
          const speed = Math.min(8.5, Math.hypot(vx, vy) * 1.015);
          vx = hit * speed * 0.85;
          vy = -Math.sqrt(Math.max(9, speed * speed - vx * vx));
          ballY = H - 29 - ballR;
          playTone(soundRef.current, 480, 0.06, 'triangle');
        }

        for (let i = bricks.length - 1; i >= 0; i--) {
          const b = bricks[i];
          if (ballX + ballR > b.x && ballX - ballR < b.x + b.w && ballY + ballR > b.y && ballY - ballR < b.y + b.h) {
            vy = -vy;
            b.hp -= 1;
            spawnBurst(ballX, ballY, b.color);
            if (b.hp <= 0) {
              bricks.splice(i, 1);
              score += 20 * level;
              onScore(score);
              playTone(soundRef.current, 580 + Math.random() * 140, 0.06, 'square', 0.04);
              if (Math.random() < 0.14) {
                powerups.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 2.6, kind: Math.random() < 0.72 ? 'wide' : 'life' });
              }
            } else {
              playTone(soundRef.current, 400, 0.05);
            }
            break;
          }
        }

        if (bricks.length === 0) {
          level += 1;
          score += 150;
          onScore(score);
          buildBricks();
          ballX = W / 2;
          ballY = H - 56;
          vx = (4.2 + level * 0.35) * (Math.random() > 0.5 ? 1 : -1);
          vy = -(4.6 + level * 0.35);
          playTone(soundRef.current, 780, 0.16, 'triangle');
        }

        for (let i = powerups.length - 1; i >= 0; i--) {
          const p = powerups[i];
          p.y += p.vy;
          if (p.y >= H - 28 && p.y <= H - 8 && p.x >= paddleX && p.x <= paddleX + paddleW) {
            if (p.kind === 'wide') paddleW = Math.min(180, paddleW + 28);
            else lives = Math.min(5, lives + 1);
            score += 50;
            onScore(score);
            playTone(soundRef.current, 880, 0.12, 'sine');
            powerups.splice(i, 1);
          } else if (p.y > H + 20) {
            powerups.splice(i, 1);
          }
        }

        if (ballY - ballR > H) {
          lives -= 1;
          playTone(soundRef.current, 180, 0.18, 'sawtooth', 0.06);
          if (lives <= 0) {
            dead = true;
            onGameOver(score);
          } else {
            ballX = paddleX + paddleW / 2;
            ballY = H - 52;
            vx = 4 * (Math.random() > 0.5 ? 1 : -1);
            vy = -4.5;
            paddleW = 112;
          }
        }

        particles = particles.filter((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 0.04;
          return p.life > 0;
        });
      }

      ctx.fillStyle = '#090d1a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(56,189,248,0.06)';
      for (let gx = 0; gx < W; gx += 36) ctx.fillRect(gx, 0, 1, H);
      for (let gy = 0; gy < H; gy += 36) ctx.fillRect(0, gy, W, 1);

      for (const b of bricks) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 5);
        ctx.fill();
        if (b.hp > 1) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      for (const p of powerups) {
        ctx.fillStyle = p.kind === 'wide' ? '#38bdf8' : '#22c55e';
        ctx.beginPath();
        ctx.roundRect(p.x - 16, p.y - 8, 32, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.kind === 'wide' ? 'WIDE' : '+1', p.x, p.y + 3.5);
      }

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      const pGrad = ctx.createLinearGradient(paddleX, 0, paddleX + paddleW, 0);
      pGrad.addColorStop(0, '#38bdf8');
      pGrad.addColorStop(1, '#818cf8');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.roundRect(paddleX, H - 26, paddleW, 12, 6);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(226,232,240,0.85)';
      ctx.font = 'bold 13px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`LV ${level}`, 16, 24);
      ctx.textAlign = 'right';
      ctx.fillText('❤'.repeat(lives), W - 16, 24);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/10 shadow-2xl touch-none" />;
};

// ---------- 2. Hyper Snake ----------
const SnakeCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cols = 28;
    const rows = 18;
    const cell = 24;
    const W = cols * cell;
    const H = rows * cell;

    let snake = [{ x: 10, y: 9 }, { x: 9, y: 9 }, { x: 8, y: 9 }];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let score = 0;
    let dead = false;
    const randFood = () => {
      let fx = 0;
      let fy = 0;
      do {
        fx = Math.floor(Math.random() * cols);
        fy = Math.floor(Math.random() * rows);
      } while (snake.some((s) => s.x === fx && s.y === fy));
      return { x: fx, y: fy, gold: Math.random() < 0.22 };
    };
    let food = randFood();

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) e.preventDefault();
      if ((k === 'arrowup' || k === 'w') && dir.y === 0) nextDir = { x: 0, y: -1 };
      else if ((k === 'arrowdown' || k === 's') && dir.y === 0) nextDir = { x: 0, y: 1 };
      else if ((k === 'arrowleft' || k === 'a') && dir.x === 0) nextDir = { x: -1, y: 0 };
      else if ((k === 'arrowright' || k === 'd') && dir.x === 0) nextDir = { x: 1, y: 0 };
    };
    window.addEventListener('keydown', onKey);

    let lastTick = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const speedMs = Math.max(68, 128 - Math.floor(score / 80) * 6);
      if (!pausedRef.current && !dead && now - lastTick >= speedMs) {
        lastTick = now;
        dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows || snake.some((s) => s.x === head.x && s.y === head.y)) {
          dead = true;
          playTone(soundRef.current, 160, 0.2, 'sawtooth');
          onGameOver(score);
        } else {
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score += food.gold ? 30 : 10;
            onScore(score);
            playTone(soundRef.current, food.gold ? 880 : 620, 0.08, 'triangle');
            food = randFood();
          } else {
            snake.pop();
          }
        }
      }

      ctx.fillStyle = '#071214';
      ctx.fillRect(0, 0, W, H);
      for (let x = 0; x < cols; x++) {
        for (let y = 0; y < rows; y++) {
          if ((x + y) % 2 === 0) {
            ctx.fillStyle = 'rgba(16,185,129,0.045)';
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }

      ctx.fillStyle = food.gold ? '#facc15' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, food.gold ? 9 : 7.5, 0, Math.PI * 2);
      ctx.fill();

      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#34d399' : idx % 2 === 0 ? '#10b981' : '#059669';
        ctx.beginPath();
        ctx.roundRect(seg.x * cell + 2, seg.y * cell + 2, cell - 4, cell - 4, idx === 0 ? 7 : 5);
        ctx.fill();
      });

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={672} height={432} className="w-full max-w-[672px] rounded-2xl border border-white/10 shadow-2xl" />;
};

// ---------- 3. Meteor Strike ----------
const MeteorStrikeCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    let px = W / 2;
    let score = 0;
    let lives = 3;
    let frame = 0;
    let dead = false;
    const keys: Record<string, boolean> = {};
    const stars = Array.from({ length: 65 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2 }));
    const bullets: Array<{ x: number; y: number }> = [];
    const meteors: Array<{ x: number; y: number; r: number; vy: number; hp: number; rot: number }> = [];
    let bursts: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      keys[e.key] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key] = false; };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      px = Math.max(24, Math.min(W - 24, ((e.clientX - rect.left) / rect.width) * W));
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onMove);

    let raf = 0;
    const loop = () => {
      if (!pausedRef.current && !dead) {
        frame += 1;
        if (keys['ArrowLeft'] || keys['a']) px = Math.max(24, px - 7);
        if (keys['ArrowRight'] || keys['d']) px = Math.min(W - 24, px + 7);
        if (frame % 9 === 0) {
          bullets.push({ x: px - 8, y: H - 56 }, { x: px + 8, y: H - 56 });
          playTone(soundRef.current, 920, 0.03, 'square', 0.015);
        }
        const spawnRate = Math.max(18, 42 - Math.floor(score / 180));
        if (frame % spawnRate === 0) {
          const r = 14 + Math.random() * 20;
          meteors.push({ x: r + Math.random() * (W - r * 2), y: -r, r, vy: 2.2 + Math.random() * 2.2 + score * 0.002, hp: r > 26 ? 2 : 1, rot: 0 });
        }

        stars.forEach((st) => { st.y += st.s * 0.6; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } });
        for (let i = bullets.length - 1; i >= 0; i--) {
          bullets[i].y -= 10;
          if (bullets[i].y < -10) bullets.splice(i, 1);
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.y += m.vy;
          m.rot += 0.04;
          let hit = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            if (Math.hypot(bullets[j].x - m.x, bullets[j].y - m.y) < m.r + 4) {
              bullets.splice(j, 1);
              m.hp -= 1;
              if (m.hp <= 0) {
                hit = true;
                score += m.r > 26 ? 25 : 15;
                onScore(score);
                playTone(soundRef.current, 260, 0.07, 'sawtooth', 0.035);
                for (let k = 0; k < 10; k++) bursts.push({ x: m.x, y: m.y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, life: 1, color: '#fbbf24' });
              }
              break;
            }
          }
          if (hit) { meteors.splice(i, 1); continue; }
          if (Math.hypot(m.x - px, m.y - (H - 40)) < m.r + 16) {
            meteors.splice(i, 1);
            lives -= 1;
            playTone(soundRef.current, 120, 0.22, 'sawtooth', 0.07);
            if (lives <= 0) { dead = true; onGameOver(score); }
          } else if (m.y - m.r > H) {
            meteors.splice(i, 1);
          }
        }
        bursts = bursts.filter((b) => { b.x += b.vx; b.y += b.vy; b.life -= 0.05; return b.life > 0; });
      }

      ctx.fillStyle = '#050814';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      stars.forEach((st) => ctx.fillRect(st.x, st.y, st.s, st.s));

      ctx.fillStyle = '#38bdf8';
      bullets.forEach((b) => ctx.fillRect(b.x - 2, b.y - 10, 4, 14));

      meteors.forEach((m) => {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.fillStyle = m.hp > 1 ? '#b45309' : '#64748b';
        ctx.strokeStyle = m.hp > 1 ? '#fbbf24' : '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const ang = (Math.PI * 2 * k) / 7;
          const rr = m.r * (k % 2 === 0 ? 1 : 0.78);
          if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      bursts.forEach((b) => { ctx.globalAlpha = Math.max(0, b.life); ctx.fillStyle = b.color; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); });
      ctx.globalAlpha = 1;

      // Player ship
      ctx.fillStyle = '#818cf8';
      ctx.beginPath();
      ctx.moveTo(px, H - 62);
      ctx.lineTo(px + 20, H - 24);
      ctx.lineTo(px + 6, H - 30);
      ctx.lineTo(px - 6, H - 30);
      ctx.lineTo(px - 20, H - 24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(px - 3, H - 48, 6, 12);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText('❤'.repeat(lives), W - 16, 26);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onMove);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/10 shadow-2xl touch-none" />;
};

// ---------- 4. Astro Blocks (Tetris-like) ----------
const SHAPES = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
];
const SHAPE_COLORS = ['#38bdf8', '#facc15', '#a78bfa', '#f97316', '#3b82f6', '#ef4444', '#22c55e'];

const AstroBlocksCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cols = 10;
    const rows = 18;
    const cell = 24;
    const W = cols * cell;
    const H = rows * cell;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    let score = 0;
    let dead = false;

    const spawn = () => {
      const idx = Math.floor(Math.random() * SHAPES.length);
      const shape = SHAPES[idx].map((r) => [...r]);
      return { shape, color: idx + 1, x: Math.floor((cols - shape[0].length) / 2), y: 0 };
    };
    let cur = spawn();

    const collides = (shape: number[][], nx: number, ny: number) => {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const gx = nx + c;
          const gy = ny + r;
          if (gx < 0 || gx >= cols || gy >= rows) return true;
          if (gy >= 0 && grid[gy][gx]) return true;
        }
      }
      return false;
    };

    const lock = () => {
      cur.shape.forEach((row, r) => row.forEach((val, c) => {
        if (val && cur.y + r >= 0 && cur.y + r < rows) grid[cur.y + r][cur.x + c] = cur.color;
      }));
      let cleared = 0;
      for (let r = rows - 1; r >= 0; r--) {
        if (grid[r].every((v) => v > 0)) {
          grid.splice(r, 1);
          grid.unshift(Array(cols).fill(0));
          cleared += 1;
          r += 1;
        }
      }
      if (cleared > 0) {
        score += cleared * cleared * 100;
        onScore(score);
        playTone(soundRef.current, 680 + cleared * 90, 0.14, 'triangle');
      } else {
        score += 10;
        onScore(score);
      }
      cur = spawn();
      if (collides(cur.shape, cur.x, cur.y)) {
        dead = true;
        playTone(soundRef.current, 160, 0.2, 'sawtooth');
        onGameOver(score);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (dead || pausedRef.current) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' && !collides(cur.shape, cur.x - 1, cur.y)) cur.x -= 1;
      else if (e.key === 'ArrowRight' && !collides(cur.shape, cur.x + 1, cur.y)) cur.x += 1;
      else if (e.key === 'ArrowDown') { if (!collides(cur.shape, cur.x, cur.y + 1)) cur.y += 1; else lock(); }
      else if (e.key === 'ArrowUp') {
        const rot = cur.shape[0].map((_, c) => cur.shape.map((row) => row[c]).reverse());
        if (!collides(rot, cur.x, cur.y)) { cur.shape = rot; playTone(soundRef.current, 420, 0.04); }
      } else if (e.key === ' ') {
        while (!collides(cur.shape, cur.x, cur.y + 1)) cur.y += 1;
        lock();
      }
    };
    window.addEventListener('keydown', onKey);

    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const interval = Math.max(180, 520 - Math.floor(score / 400) * 35);
      if (!pausedRef.current && !dead && now - last > interval) {
        last = now;
        if (!collides(cur.shape, cur.x, cur.y + 1)) cur.y += 1;
        else lock();
      }

      ctx.fillStyle = '#0a0f1f';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x <= cols; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, H); ctx.stroke(); }
      for (let y = 0; y <= rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * cell); ctx.lineTo(W, y * cell); ctx.stroke(); }

      grid.forEach((row, r) => row.forEach((v, c) => {
        if (!v) return;
        ctx.fillStyle = SHAPE_COLORS[v - 1];
        ctx.beginPath();
        ctx.roundRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2, 4);
        ctx.fill();
      }));

      // Ghost piece
      let gy = cur.y;
      while (!collides(cur.shape, cur.x, gy + 1)) gy += 1;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      cur.shape.forEach((row, r) => row.forEach((v, c) => {
        if (v) ctx.fillRect((cur.x + c) * cell + 2, (gy + r) * cell + 2, cell - 4, cell - 4);
      }));

      ctx.fillStyle = SHAPE_COLORS[cur.color - 1];
      cur.shape.forEach((row, r) => row.forEach((v, c) => {
        if (!v) return;
        ctx.beginPath();
        ctx.roundRect((cur.x + c) * cell + 1, (cur.y + r) * cell + 1, cell - 2, cell - 2, 4);
        ctx.fill();
      }));

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={240} height={432} className="rounded-2xl border border-white/10 shadow-2xl" />;
};

// ---------- 5. 2048 Fusion ----------
const TILE_COLORS: Record<number, string> = {
  0: 'bg-slate-800/70 text-transparent',
  2: 'bg-slate-100 text-slate-900',
  4: 'bg-amber-100 text-slate-900',
  8: 'bg-orange-400 text-white',
  16: 'bg-orange-500 text-white',
  32: 'bg-rose-500 text-white',
  64: 'bg-rose-600 text-white',
  128: 'bg-amber-400 text-slate-950',
  256: 'bg-amber-500 text-slate-950',
  512: 'bg-sky-500 text-white',
  1024: 'bg-indigo-500 text-white',
  2048: 'bg-emerald-500 text-white',
};

function spawnTile(b: number[]): number[] {
  const empty = b.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return b;
  const next = [...b];
  next[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.85 ? 2 : 4;
  return next;
}

const Game2048: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
}) => {
  const [board, setBoard] = useState<number[]>(() => spawnTile(spawnTile(Array(16).fill(0))));
  const scoreRef = useRef(0);

  useEffect(() => {
    scoreRef.current = 0;
    setBoard(spawnTile(spawnTile(Array(16).fill(0))));
  }, [restartKey]);

  const move = useCallback((dir: 'left' | 'right' | 'up' | 'down') => {
    setBoard((prev) => {
      const next = [...prev];
      let moved = false;
      let gained = 0;
      const slideLine = (vals: number[]) => {
        const nz = vals.filter((x) => x > 0);
        const out: number[] = [];
        for (let i = 0; i < nz.length; i++) {
          if (i + 1 < nz.length && nz[i] === nz[i + 1]) {
            const m = nz[i] * 2;
            out.push(m);
            gained += m;
            i += 1;
          } else out.push(nz[i]);
        }
        while (out.length < 4) out.push(0);
        return out;
      };
      for (let i = 0; i < 4; i++) {
        const idxs = dir === 'left'
          ? [i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3]
          : dir === 'right'
          ? [i * 4 + 3, i * 4 + 2, i * 4 + 1, i * 4]
          : dir === 'up'
          ? [i, i + 4, i + 8, i + 12]
          : [i + 12, i + 8, i + 4, i];
        const orig = idxs.map((idx) => prev[idx]);
        const res = slideLine(orig);
        idxs.forEach((idx, k) => {
          if (next[idx] !== res[k]) moved = true;
          next[idx] = res[k];
        });
      }
      if (!moved) return prev;
      scoreRef.current += gained;
      onScore(scoreRef.current);
      playTone(soundOn, gained > 0 ? 580 : 280, 0.06, 'triangle');
      const spawned = spawnTile(next);
      if (!spawned.includes(0)) {
        let canMove = false;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const v = spawned[r * 4 + c];
            if (c < 3 && spawned[r * 4 + c + 1] === v) canMove = true;
            if (r < 3 && spawned[(r + 1) * 4 + c] === v) canMove = true;
          }
        }
        if (!canMove) onGameOver(scoreRef.current);
      }
      return spawned;
    });
  }, [onScore, onGameOver, soundOn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft') move('left');
      else if (e.key === 'ArrowRight') move('right');
      else if (e.key === 'ArrowUp') move('up');
      else if (e.key === 'ArrowDown') move('down');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  return (
    <div className="space-y-3 flex flex-col items-center">
      <div className="grid grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-900/95 border border-white/10 shadow-2xl w-[310px] sm:w-[340px]">
        {board.map((v, i) => (
          <div key={i} className={`h-16 sm:h-[72px] rounded-xl flex items-center justify-center font-black text-xl transition-transform ${TILE_COLORS[v] || 'bg-emerald-600 text-white'}`}>
            {v || ''}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        {(['left', 'up', 'down', 'right'] as const).map((d) => (
          <button key={d} type="button" onClick={() => move(d)} className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer">
            {d === 'left' ? '←' : d === 'right' ? '→' : d === 'up' ? '↑' : '↓'}
          </button>
        ))}
      </div>
    </div>
  );
};

// ---------- 6. Memory Blitz ----------
const SYMBOLS = ['⚡', '🚀', '💎', '🔥', '🎮', '🌙', '⭐', '🎯'];
const MemoryBlitz: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
}) => {
  const buildDeck = () => [...SYMBOLS, ...SYMBOLS].sort(() => Math.random() - 0.5).map((sym, i) => ({ id: i, sym, matched: false }));
  const [deck, setDeck] = useState(buildDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    setDeck(buildDeck());
    setFlipped([]);
    setMoves(0);
  }, [restartKey]);

  const handleFlip = (idx: number) => {
    if (flipped.length >= 2 || flipped.includes(idx) || deck[idx].matched) return;
    playTone(soundOn, 520, 0.05);
    const nextFlip = [...flipped, idx];
    setFlipped(nextFlip);
    if (nextFlip.length === 2) {
      const m = moves + 1;
      setMoves(m);
      const [a, b] = nextFlip;
      if (deck[a].sym === deck[b].sym) {
        playTone(soundOn, 760, 0.1, 'triangle');
        const nextDeck = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(nextDeck);
        setFlipped([]);
        const matchedPairs = nextDeck.filter((c) => c.matched).length / 2;
        const sc = Math.max(100, matchedPairs * 120 - m * 8);
        onScore(sc);
        if (matchedPairs === SYMBOLS.length) onGameOver(sc + 200);
      } else {
        setTimeout(() => setFlipped([]), 550);
      }
    }
  };

  return (
    <div className="space-y-3 flex flex-col items-center">
      <div className="grid grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-900/95 border border-white/10 shadow-2xl w-[300px] sm:w-[340px]">
        {deck.map((card, i) => {
          const open = flipped.includes(i) || card.matched;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(i)}
              className={`h-16 sm:h-[72px] rounded-xl text-2xl font-bold transition-all cursor-pointer ${
                open ? 'bg-indigo-600 text-white scale-100' : 'bg-slate-800 hover:bg-slate-700 text-slate-500'
              } ${card.matched ? 'opacity-65 ring-2 ring-emerald-400' : ''}`}
            >
              {open ? card.sym : '?'}
            </button>
          );
        })}
      </div>
      <div className="text-xs font-semibold text-slate-300 tabular-nums">Moves: {moves}</div>
    </div>
  );
};

// ---------- 7. Flappy Cyber Bird ----------
const FlappyBirdCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    let birdY = H * 0.45;
    let birdVy = 0;
    const birdX = 155;
    const birdR = 14;
    let score = 0;
    let dead = false;
    let started = false;
    let tickNum = 0;
    const pipes: Array<{ x: number; gapY: number; gapH: number; passed: boolean }> = [];
    const stars = Array.from({ length: 48 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, s: 1 + (i % 2) }));
    const trails: Array<{ x: number; y: number; life: number }> = [];

    const flap = () => {
      if (dead || pausedRef.current) return;
      started = true;
      birdVy = -7.2;
      playTone(soundRef.current, 540, 0.07, 'triangle', 0.07);
      trails.push({ x: birdX - 8, y: birdY, life: 1 });
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        flap();
      }
    };
    const onPointer = () => flap();

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointer);

    let raf = 0;
    const loop = () => {
      tickNum++;
      if (!pausedRef.current && !dead) {
        if (started) {
          birdVy = Math.min(10.5, birdVy + 0.38);
          birdY += birdVy;
          if (tickNum % 3 === 0) trails.push({ x: birdX - 10, y: birdY, life: 1 });
          if (pipes.length === 0 || pipes[pipes.length - 1].x < W - 245) {
            const gapH = Math.max(114, 152 - Math.min(34, score * 1.3));
            const gapY = 85 + Math.random() * (H - 170 - gapH);
            pipes.push({ x: W + 40, gapY, gapH, passed: false });
          }
          const speed = Math.min(6.4, 3.6 + score * 0.07);
          for (let i = pipes.length - 1; i >= 0; i--) {
            const p = pipes[i];
            p.x -= speed;
            if (!p.passed && p.x + 56 < birdX) {
              p.passed = true;
              score += 1;
              onScore(score);
              playTone(soundRef.current, 780, 0.09, 'sine', 0.08);
            }
            if (birdX + birdR - 2 > p.x && birdX - birdR + 2 < p.x + 56) {
              if (birdY - birdR + 2 < p.gapY || birdY + birdR - 2 > p.gapY + p.gapH) {
                dead = true;
                playTone(soundRef.current, 150, 0.25, 'sawtooth', 0.09);
                onGameOver(score);
              }
            }
            if (p.x < -80) pipes.splice(i, 1);
          }
          if (birdY - birdR < 0 || birdY + birdR > H) {
            dead = true;
            playTone(soundRef.current, 150, 0.25, 'sawtooth', 0.09);
            onGameOver(score);
          }
        } else {
          birdY = H * 0.45 + Math.sin(tickNum * 0.08) * 10;
        }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#050817');
      bg.addColorStop(1, '#101b3d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(186,230,253,0.45)';
      for (const st of stars) {
        st.x = (st.x - 0.5 + W) % W;
        ctx.fillRect(st.x, st.y, st.s, st.s);
      }

      for (const p of pipes) {
        const g = ctx.createLinearGradient(p.x, 0, p.x + 56, 0);
        g.addColorStop(0, '#0891b2');
        g.addColorStop(0.5, '#22d3ee');
        g.addColorStop(1, '#0e7490');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, 0, 56, p.gapY);
        ctx.fillRect(p.x, p.gapY + p.gapH, 56, H - (p.gapY + p.gapH));
        ctx.fillStyle = '#a5f3fc';
        ctx.fillRect(p.x - 4, p.gapY - 10, 64, 10);
        ctx.fillRect(p.x - 4, p.gapY + p.gapH, 64, 10);
      }

      for (let i = trails.length - 1; i >= 0; i--) {
        const tr = trails[i];
        tr.x -= 2.5;
        tr.life -= 0.06;
        if (tr.life <= 0) { trails.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(56,189,248,${(tr.life * 0.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 7 * tr.life, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(birdX, birdY);
      ctx.rotate(Math.max(-0.5, Math.min(0.7, birdVy * 0.07)));
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, birdR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(22, 0);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(5, -4, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(6.5, -4, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (!started && !dead) {
        ctx.fillStyle = 'rgba(15,23,42,0.65)';
        ctx.fillRect(W / 2 - 140, H * 0.66, 280, 38);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Click / Space to Fly!', W / 2, H * 0.66 + 24);
        ctx.textAlign = 'left';
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPointer);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/15 bg-slate-950 shadow-2xl cursor-pointer" />;
};

// ---------- 8. Cyber Dash Runner ----------
const CyberRunnerCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    const groundY = H - 72;
    let py = groundY - 38;
    let vy = 0;
    let jumpsLeft = 2;
    let score = 0;
    let dead = false;
    let frame = 0;
    const obstacles: Array<{ x: number; y: number; w: number; h: number; kind: 'spike' | 'drone' }> = [];
    const dust: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];

    const jump = () => {
      if (dead || pausedRef.current || jumpsLeft <= 0) return;
      vy = jumpsLeft === 2 ? -11.8 : -10.5;
      jumpsLeft--;
      playTone(soundRef.current, jumpsLeft === 1 ? 440 : 620, 0.08, 'triangle');
      for (let i = 0; i < 6; i++) {
        dust.push({ x: 118, y: py + 38, vx: -1 - Math.random() * 3, vy: -Math.random() * 2.5, life: 1 });
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        jump();
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        vy = Math.max(vy, 11);
      }
    };
    const onPointer = () => jump();

    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointer);

    let raf = 0;
    const loop = () => {
      frame++;
      if (!pausedRef.current && !dead) {
        const speed = Math.min(11.5, 5.4 + frame * 0.003);
        vy += 0.62;
        py += vy;
        if (py >= groundY - 38) {
          py = groundY - 38;
          vy = 0;
          jumpsLeft = 2;
        }
        if (frame % 6 === 0) {
          score += 1;
          onScore(score);
        }
        if (obstacles.length === 0 || obstacles[obstacles.length - 1].x < W - (230 + Math.random() * 140)) {
          const isDrone = score > 35 && Math.random() > 0.62;
          obstacles.push({
            x: W + 40,
            y: isDrone ? groundY - 76 - Math.random() * 42 : groundY - (34 + Math.random() * 26),
            w: isDrone ? 38 : 26,
            h: isDrone ? 24 : 42,
            kind: isDrone ? 'drone' : 'spike',
          });
        }
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          ob.x -= speed;
          if (96 + 26 > ob.x + 4 && 96 + 4 < ob.x + ob.w - 4 && py + 34 > ob.y + 4 && py + 4 < ob.y + ob.h - 4) {
            dead = true;
            playTone(soundRef.current, 140, 0.25, 'sawtooth');
            onGameOver(score);
          }
          if (ob.x < -80) obstacles.splice(i, 1);
        }
      }

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#09071a');
      sky.addColorStop(1, '#1d1238');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(W, groundY);
      ctx.stroke();

      for (let gx = (-frame * 6) % 48; gx < W; gx += 48) {
        ctx.strokeStyle = 'rgba(244,63,94,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, groundY);
        ctx.lineTo(gx - 28, H);
        ctx.stroke();
      }

      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.x += d.vx; d.y += d.vy; d.life -= 0.05;
        if (d.life <= 0) { dust.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(56,189,248,${d.life.toFixed(2)})`;
        ctx.fillRect(d.x, d.y, 4, 4);
      }

      // Runner character
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(96, py, 30, 38);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(108, py + 8, 14, 7);

      // Obstacles
      for (const ob of obstacles) {
        if (ob.kind === 'drone') {
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(ob.x + 8, ob.y + 7, 10, 8);
        } else {
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.moveTo(ob.x, groundY);
          ctx.lineTo(ob.x + ob.w / 2, ob.y);
          ctx.lineTo(ob.x + ob.w, groundY);
          ctx.closePath();
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onPointer);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/15 bg-slate-950 shadow-2xl cursor-pointer" />;
};

// ---------- 9. Neon Air Hockey (Pong vs AI) ----------
const NeonPongCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    let pY = H / 2 - 44;
    let aiY = H / 2 - 44;
    const padH = 88;
    let bx = W / 2;
    let by = H / 2;
    let vx = 5.6;
    let vy = 3.2;
    let myScore = 0;
    let aiScore = 0;
    let dead = false;
    const keys: Record<string, boolean> = {};

    const resetBall = (dir: number) => {
      bx = W / 2;
      by = H / 2;
      vx = 5.5 * dir;
      vy = (Math.random() - 0.5) * 6;
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const relY = ((e.clientY - rect.top) / rect.height) * H;
      pY = Math.max(8, Math.min(H - padH - 8, relY - padH / 2));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
      keys[e.key] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => { keys[e.key] = false; };

    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    const loop = () => {
      if (!pausedRef.current && !dead) {
        if (keys['ArrowUp'] || keys['w']) pY = Math.max(8, pY - 8);
        if (keys['ArrowDown'] || keys['s']) pY = Math.min(H - padH - 8, pY + 8);
        const aiCenter = aiY + padH / 2;
        if (aiCenter < by - 10) aiY = Math.min(H - padH - 8, aiY + 4.7);
        else if (aiCenter > by + 10) aiY = Math.max(8, aiY - 4.7);

        bx += vx;
        by += vy;
        if (by < 10 || by > H - 10) { vy = -vy; playTone(soundRef.current, 320, 0.04); }

        if (bx <= 36 && bx >= 18 && by >= pY - 6 && by <= pY + padH + 6 && vx < 0) {
          const hit = (by - (pY + padH / 2)) / (padH / 2);
          vx = Math.min(11, Math.abs(vx) * 1.05);
          vy = hit * 6.5;
          playTone(soundRef.current, 520, 0.05, 'triangle');
        }
        if (bx >= W - 36 && bx <= W - 18 && by >= aiY - 6 && by <= aiY + padH + 6 && vx > 0) {
          const hit = (by - (aiY + padH / 2)) / (padH / 2);
          vx = -Math.min(11, Math.abs(vx) * 1.05);
          vy = hit * 6.5;
          playTone(soundRef.current, 420, 0.05, 'triangle');
        }

        if (bx < 0) {
          aiScore++;
          playTone(soundRef.current, 180, 0.16, 'sawtooth');
          if (aiScore >= 7) {
            dead = true;
            onGameOver(myScore * 100);
          } else {
            resetBall(1);
          }
        } else if (bx > W) {
          myScore++;
          onScore(myScore * 100);
          playTone(soundRef.current, 740, 0.12, 'sine');
          if (myScore >= 7) {
            dead = true;
            onGameOver(myScore * 100 + 300);
          } else {
            resetBall(-1);
          }
        }
      }

      ctx.fillStyle = '#040a1a';
      ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = 'rgba(56,189,248,0.28)';
      ctx.beginPath();
      ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 28px monospace';
      ctx.fillText(String(myScore), W / 2 - 54, 48);
      ctx.fillText(String(aiScore), W / 2 + 34, 48);

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(18, pY, 14, padH);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(W - 32, aiY, 14, padH);

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/15 bg-slate-950 shadow-2xl cursor-none" />;
};

// ---------- 10. Cyber Orb Slasher ----------
const OrbSlasherCanvas: React.FC<{ soundOn: boolean; onScore: (s: number) => void; onGameOver: (s: number) => void; restartKey: number; paused: boolean }> = ({
  soundOn,
  onScore,
  onGameOver,
  restartKey,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 440;
    let score = 0;
    let lives = 3;
    let dead = false;
    let frame = 0;
    const orbs: Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; isBomb: boolean }> = [];
    const trail: Array<{ x: number; y: number; life: number }> = [];
    const bursts: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];
    const palette = ['#22d3ee', '#34d399', '#facc15', '#c084fc', '#fb7185'];
    let lastPos: { x: number; y: number } | null = null;

    const sliceAt = (nx: number, ny: number) => {
      if (dead || pausedRef.current) return;
      trail.push({ x: nx, y: ny, life: 1 });
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        const dist = Math.hypot(o.x - nx, o.y - ny);
        if (dist <= o.r + 14) {
          orbs.splice(i, 1);
          if (o.isBomb) {
            lives--;
            playTone(soundRef.current, 120, 0.25, 'sawtooth', 0.1);
            for (let k = 0; k < 14; k++) bursts.push({ x: o.x, y: o.y, vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.5) * 9, life: 1, color: '#ef4444' });
            if (lives <= 0) { dead = true; onGameOver(score); }
          } else {
            score += 15;
            onScore(score);
            playTone(soundRef.current, 680 + (score % 240), 0.06, 'sine', 0.07);
            for (let k = 0; k < 10; k++) bursts.push({ x: o.x, y: o.y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7, life: 1, color: o.color });
          }
        }
      }
      lastPos = { x: nx, y: ny };
    };

    const toCanvasCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
    };
    const onMove = (e: PointerEvent) => {
      const p = toCanvasCoords(e);
      if (lastPos && Math.hypot(p.x - lastPos.x, p.y - lastPos.y) > 4) {
        sliceAt(p.x, p.y);
      } else {
        sliceAt(p.x, p.y);
      }
    };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', (e) => {
      const p = toCanvasCoords(e);
      sliceAt(p.x, p.y);
    });

    let raf = 0;
    const loop = () => {
      frame++;
      if (!pausedRef.current && !dead) {
        if (frame % 32 === 0) {
          const isBomb = Math.random() < 0.18;
          orbs.push({
            x: 80 + Math.random() * (W - 160),
            y: H + 20,
            vx: (Math.random() - 0.5) * 3.8,
            vy: -(9.8 + Math.random() * 2.8),
            r: isBomb ? 20 : 22,
            color: isBomb ? '#ef4444' : palette[Math.floor(Math.random() * palette.length)],
            isBomb,
          });
        }
        for (let i = orbs.length - 1; i >= 0; i--) {
          const o = orbs[i];
          o.x += o.vx;
          o.y += o.vy;
          o.vy += 0.21;
          if (o.y > H + 55 && o.vy > 0) orbs.splice(i, 1);
        }
      }

      ctx.fillStyle = '#060919';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`LIVES: ${'❤'.repeat(Math.max(0, lives))}`, 18, 28);

      for (const o of orbs) {
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
        if (o.isBomb) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(o.x - 7, o.y - 7); ctx.lineTo(o.x + 7, o.y + 7);
          ctx.moveTo(o.x + 7, o.y - 7); ctx.lineTo(o.x - 7, o.y + 7);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(o.x - 6, o.y - 6, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx; b.y += b.vy; b.life -= 0.05;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.globalAlpha = b.life;
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, 5, 5);
      }
      ctx.globalAlpha = 1;

      for (let i = trail.length - 1; i >= 0; i--) {
        const t = trail[i];
        t.life -= 0.12;
        if (t.life <= 0) { trail.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255,255,255,${t.life.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4 * t.life, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
    };
  }, [restartKey, onScore, onGameOver]);

  return <canvas ref={canvasRef} width={720} height={440} className="w-full max-w-[720px] rounded-2xl border border-white/15 bg-slate-950 shadow-2xl cursor-crosshair" />;
};

// ---------- Main Hub ----------
export const OfflineArcadeHub: React.FC<{ isDark: boolean; isAr: boolean }> = ({ isDark, isAr }) => {
  const [selected, setSelected] = useState<ArcadeMeta | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [restartKey, setRestartKey] = useState(0);

  const openGame = (game: ArcadeMeta) => {
    setSelected(game);
    setScore(0);
    setBest(readBest(game.id));
    setGameOver(false);
    setPaused(false);
    setRestartKey((k) => k + 1);
  };

  const handleScore = useCallback((s: number) => {
    setScore(s);
    if (selected) setBest((prev) => (s > prev ? saveBest(selected.id, s) : prev));
  }, [selected]);

  const handleGameOver = useCallback((s: number) => {
    setGameOver(true);
    setScore(s);
    if (selected) setBest(saveBest(selected.id, s));
  }, [selected]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-black">
            {isAr ? 'ألعاب الأركيد السريعة بدون إنترنت (تعمل فوراً بـ 60 إطار)' : 'Instant Offline Arcade Classics (60fps)'}
          </h2>
        </div>
        <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {isAr ? 'أعلى نتائجك محفوظة تلقائياً' : 'High scores saved locally'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {ARCADE_GAMES.map((g) => {
          const gBest = readBest(g.id);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => openGame(g)}
              className={`group rounded-2xl border p-3 text-start flex flex-col justify-between gap-2.5 transition-all cursor-pointer ${
                isDark
                  ? 'bg-slate-900/75 border-white/10 hover:border-sky-400/50 hover:bg-slate-800/80'
                  : 'bg-white border-slate-200 hover:border-indigo-400 shadow-xs hover:shadow-md'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
                    style={{ background: `linear-gradient(135deg, ${g.color}, ${g.accent})` }}
                  >
                    <Gamepad2 className="w-4 h-4" />
                  </span>
                  {gBest > 0 && (
                    <span className="flex items-center gap-0.5 text-[10px] font-bold text-amber-500 tabular-nums">
                      <Trophy className="w-3 h-3" /> {gBest}
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold leading-snug">{isAr ? g.titleAr : g.titleEn}</div>
                <div className={`text-[10px] leading-snug line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isAr ? g.descAr : g.descEn}
                </div>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-sky-500">
                <Play className="w-3 h-3 fill-current" />
                <span>{isAr ? 'العب الآن' : 'Play Now'}</span>
              </div>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="fixed inset-0 z-[120] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-[780px] rounded-3xl border border-white/15 bg-[#0b1020] text-slate-100 p-4 sm:p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-base font-black">{isAr ? selected.titleAr : selected.titleEn}</h3>
                <p className="text-[11px] text-slate-400">{isAr ? selected.controlsAr : selected.controlsEn}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1 rounded-xl bg-white/10 text-xs font-bold tabular-nums">
                  {isAr ? 'النقاط' : 'Score'}: <span className="text-sky-400">{score}</span>
                </div>
                <div className="px-3 py-1 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-bold tabular-nums flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" /> {best}
                </div>
                <button
                  type="button"
                  onClick={() => setSoundOn((s) => !s)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                  title="Sound"
                >
                  {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                </button>
                {selected.id !== 'merge2048' && selected.id !== 'memory' && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                    title="Pause"
                  >
                    {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setScore(0); setGameOver(false); setPaused(false); setRestartKey((k) => k + 1); }}
                  className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 cursor-pointer"
                  title={isAr ? 'إعادة' : 'Restart'}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 cursor-pointer"
                  title={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative flex items-center justify-center min-h-[340px]">
              {selected.id === 'flappy' && (
                <FlappyBirdCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'runner' && (
                <CyberRunnerCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'slasher' && (
                <OrbSlasherCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'pong' && (
                <NeonPongCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'breaker' && (
                <BrickBreakerCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'snake' && (
                <SnakeCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'meteor' && (
                <MeteorStrikeCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'blocks' && (
                <AstroBlocksCanvas soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} paused={paused} />
              )}
              {selected.id === 'merge2048' && (
                <Game2048 soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} />
              )}
              {selected.id === 'memory' && (
                <MemoryBlitz soundOn={soundOn} onScore={handleScore} onGameOver={handleGameOver} restartKey={restartKey} />
              )}

              {gameOver && (
                <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center gap-3">
                  <div className="text-2xl font-black text-white">
                    {isAr ? 'انتهت الجولة!' : 'Game Over!'}
                  </div>
                  <div className="text-sm text-sky-300 font-bold tabular-nums">
                    {isAr ? `النتيجة: ${score} · الأفضل: ${best}` : `Score: ${score} · Best: ${best}`}
                  </div>
                  <button
                    type="button"
                    onClick={() => { setScore(0); setGameOver(false); setPaused(false); setRestartKey((k) => k + 1); }}
                    className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {isAr ? 'العب مجدداً' : 'Play Again'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
