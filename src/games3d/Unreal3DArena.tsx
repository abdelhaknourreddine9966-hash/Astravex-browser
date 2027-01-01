import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  ArrowRight,
  RotateCw,
  Pause,
  Play,
  Trophy,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Cpu,
  Maximize2,
  Minimize2,
  Gamepad2,
} from 'lucide-react';
import { AppLanguage, DeviceSpeedProfile } from '../types';
import { OfflineGameEntry, GameEngineType } from '../data/offlineGames';
import { getLanguageDir } from '../lib/i18n';
import {
  QualityTier,
  detectSoftwareWebGL,
  getRecommendedQualityTier,
  setupStudioEnvironment,
  createSkyGradientTexture,
  createProceduralAlbedoTexture,
  createMicroBumpTexture,
  createContactShadowTexture,
} from './pbrMaterials';
import {
  buildSupercar3D,
  buildTrafficSedan3D,
  buildArmoredDrone3D,
  buildWeaponViewmodel3D,
  buildFootballStadium3D,
  buildChessPiece3D,
  buildFighterJet3D,
  buildCyberRunner3D,
  populateWorldSceneryInstanced,
  buildCheckerDisc3D,
  buildXOPiece3D,
  buildBowlingPin3D,
  buildBowlingBall3D,
} from './models3d';

interface Unreal3DArenaProps {
  game: OfflineGameEntry;
  isDark: boolean;
  language?: AppLanguage;
  onExit: () => void;
  deviceSpeed?: DeviceSpeedProfile;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const CONTROL_HINTS_AR: Record<GameEngineType, string> = {
  racer3d: 'A / D أو الأسهم أو الماوس لتوجيه السيارة السريعة',
  shooter3d: 'حرّك الماوس أو WASD/الأسهم للدوران السريع والنقر للإطلاق',
  football: 'انقر داخل المرمى لتسديد الكرة وتجاوز الحارس 3D',
  billiards: 'حرّك الماوس للتصويب وانقر للضرب · Q/E لتدوير الطاولة',
  chess: 'شطرنج 8×8 حقيقي: اختر قطعة ثم وجّهها · Q / E لتدوير الرقعة بسرعة',
  checkers: 'الداما الكلاسيكية: حرّك للأمام واقفز لأكل القطع · Q / E لتدوير الرقعة',
  xo_grid: 'إكس أو 3D: انقر على أي خانة لوضع X ومنافسة الذكاء المحلي · Q/E للتدوير',
  bowling: 'البولينج الواقعي 3D: صوّب بالماوس أو A/D ثم انقر أو اضغط Space للرمي',
  archery: 'انقر بالماوس لإطلاق السهم نحو الهدف المتأرجح',
  flight: 'W / S / A / D أو الماوس للدوران والتحليق عبر الحلقات',
  space: 'A / D أو الماوس للدوران السريع و Space/النقر لإطلاق الليزر',
  runner: 'Space أو W أو النقر للقفز و A/D لتبديل المسار بسرعة',
  breaker: 'حرّك الماوس أو الأسهم لتوجيه المضرب وتحطيم المكعبات',
  snake: 'WASD أو الأسهم لتوجيه الأفعى 3D وجمع البلورات',
  merge2048: 'الأسهم الأربعة لدمج المكعبات والوصول إلى 2048 · Q/E للتدوير',
  tetris: 'يمين/يسار للتحريك · أعلى للتدوير السريع · أسفل للنزول',
  memory: 'انقر على الصناديق لقلبها وكشف الأزواج · Q/E لتدوير الطاولة',
  defense: 'حرّك الماوس أو A/D للدوران وانقر على الروبوتات لتدميرها',
  skyglide: 'حرّك الماوس أو WASD للدوران والتحليق داخل الحلقات',
  tanks3d: 'WASD/الأسهم للقيادة · الماوس لتوجيه البرج · انقر أو Space لإطلاق القذيفة',
  parkour3d: 'WASD/الأسهم للحركة · Space أو النقر للقفز (يدعم القفز المزدوج)',
  fruit3d: 'انقر أو مرر الماوس لتقطيع الفواكه الطائرة وتجنّب القنابل السوداء',
  maze3d: 'WASD أو الأسهم لتدحرج الكرة داخل المتاهة وجمع الجواهر المتوهجة',
  pong3d: 'حرّك الماوس أو A / D لصد كرة النيون ومنافسة الخصم 3D',
};

const CONTROL_HINTS_EN: Record<GameEngineType, string> = {
  racer3d: 'A / D, Arrows, or mouse to steer the high-speed car',
  shooter3d: 'Move mouse or WASD/Arrows to turn quickly, Click to fire',
  football: 'Click inside the goal net to curve your shot past the 3D keeper',
  billiards: 'Aim with mouse and Click to strike · Q/E to orbit the table',
  chess: 'Full 8x8 Chess: Select a piece then click target · Q/E to rotate board',
  checkers: 'Classic Checkers: Move diagonally and jump to capture · Q/E to rotate',
  xo_grid: '3D Tic-Tac-Toe: Click any tile to place X against AI · Q/E to orbit',
  bowling: '3D Pro Bowling: Aim with mouse or A/D, Click or press Space to bowl',
  archery: 'Click with mouse to loose arrows toward the swaying bullseye',
  flight: 'W / S / A / D or mouse to bank and fly through sky rings',
  space: 'A / D or mouse to steer · Space / Click to fire lasers',
  runner: 'Space, W, or Click to jump · A / D to switch lanes',
  breaker: 'Move mouse or Arrows to steer paddle and break crystal bricks',
  snake: 'WASD or Arrows to steer the 3D snake and collect crystals',
  merge2048: 'Arrow keys to merge cubes toward 2048 · Q/E to orbit board',
  tetris: 'Left/Right to move · Up to rotate · Down to drop faster',
  memory: 'Click metallic boxes to flip and match pairs · Q/E to orbit',
  defense: 'Mouse or A/D to rotate · Click drones to destroy waves',
  skyglide: 'Mouse or WASD to glide cleanly through canyon energy rings',
  tanks3d: 'WASD/Arrows to drive · Mouse aims turret · Click/Space to fire',
  parkour3d: 'WASD/Arrows to move · Space or Click to jump (Double Jump ready)',
  fruit3d: 'Click or swipe mouse to slice flying fruit and avoid bombs',
  maze3d: 'WASD or Arrows to roll through the maze and gather glowing gems',
  pong3d: 'Mouse or A / D to deflect the neon ball against local AI',
};

// Pre-allocated math helpers outside render loops (Zero GC)
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _v1 = new THREE.Vector3();

function playSynthTone(type: 'hit' | 'score' | 'shoot' | 'jump' | 'over', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (type === 'shoot') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'score' || type === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.1);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.25);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.26);
    }
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // AudioContext blocked prior to gesture
  }
}

export const Unreal3DArena: React.FC<Unreal3DArenaProps> = ({
  game,
  language = 'ar',
  onExit,
  deviceSpeed,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const mountRef = useRef<HTMLDivElement>(null);

  const [isSoftwareGl] = useState<boolean>(() => detectSoftwareWebGL());
  const [quality, setQuality] = useState<QualityTier>(() => {
    const sw = detectSoftwareWebGL();
    if (sw || deviceSpeed?.tier === 'potato') return 'potato';
    if (deviceSpeed?.tier === 'turbo') return 'unreal';
    return getRecommendedQualityTier(sw);
  });
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [fpsDisplay, setFpsDisplay] = useState(60);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [runSeed, setRunSeed] = useState(1);
  const [webglLost, setWebglLost] = useState(false);
  const [sensitivity, setSensitivity] = useState<1 | 1.6 | 2.3>(1.6);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(pointer: coarse)').matches;
  });

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;
  const virtualKeysRef = useRef<Set<string>>(new Set());
  const virtualTriggersRef = useRef<string[]>([]);

  const pressVirtualKey = useCallback((k: string, fireClick = false) => {
    virtualKeysRef.current.add(k);
    virtualTriggersRef.current.push(k);
    if (fireClick) virtualTriggersRef.current.push('__click__');
  }, []);

  const releaseVirtualKey = useCallback((k: string) => {
    virtualKeysRef.current.delete(k);
  }, []);

  const restartGame = useCallback(() => {
    setScore(0);
    setGameOver(false);
    setPaused(false);
    setRunSeed((s) => s + 1);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality === 'unreal' && !isSoftwareGl,
        powerPreference: quality === 'potato' ? 'low-power' : 'default',
        preserveDrawingBuffer: false,
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
          preserveDrawingBuffer: false,
        });
      } catch {
        setWebglLost(true);
        return;
      }
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width || 960));
    const height = Math.max(240, Math.floor(rect.height || 540));

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const dpr =
      quality === 'potato' || isSoftwareGl
        ? 0.72
        : quality === 'balanced'
        ? Math.min(window.devicePixelRatio || 1, 1.2)
        : Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const enableShadows = !isSoftwareGl && quality !== 'potato';
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene, Camera & Atmospheric Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(game.skyBottom);
    scene.fog = new THREE.FogExp2(game.skyBottom, game.weather === 'arctic_mist' ? 0.015 : 0.01);

    const envTex = setupStudioEnvironment(renderer, scene);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Sky Gradient Dome
    const skyTex = createSkyGradientTexture(game.skyTop, game.skyBottom, game.accentColor);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(240, 20, 14),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    scene.add(skyDome);

    // 3-Point Unreal Studio Lighting (Warm Key + Cool Sky/Ground Hemisphere + Rim Light)
    const hemi = new THREE.HemisphereLight(
      new THREE.Color(game.skyBottom).lerp(new THREE.Color(0xffffff), 0.45),
      0x111827,
      0.85
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      game.weather === 'sunset_dust' ? 0xffcb8c : 0xfff5e4,
      1.85
    );
    keyLight.position.set(18, 32, 16);
    if (enableShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(quality === 'unreal' ? 1024 : 512, quality === 'unreal' ? 1024 : 512);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 90;
      const d = 24;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(new THREE.Color(game.primaryColor), 0.75);
    rimLight.position.set(-16, 14, -22);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 320);
    const shadowTex = createContactShadowTexture();
    const microBump = createMicroBumpTexture(game.worldSeed);

    const disposables: Array<{ dispose: () => void }> = [envTex, skyTex, shadowTex, microBump];
    const addDisp = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    // Game State Trackers
    let localScore = 0;
    let isDead = false;
    const addScore = (pts: number) => {
      localScore += pts;
      setScore(localScore);
      setBestScore((b) => (localScore > b ? localScore : b));
    };
    const triggerOver = () => {
      if (!isDead) {
        isDead = true;
        playSynthTone('over', mutedRef.current);
        setGameOver(true);
      }
    };

    const keys = new Set<string>();
    let pointerNdcX = 0;
    let pointerNdcY = 0;
    const clickQueue: Array<{ nx: number; ny: number }> = [];

    // Engine-Specific 3D World Builders & Update Callbacks
    const spd = game.speedMultiplier;
    let onUpdate = (_dt: number, _elapsed: number) => {};
    let onKeyTrigger = (_key: string) => {};

    // =========================================================================
    // ENGINE 1: RACER 3D — Supercar + Scrolling Highway + Traffic + Scenery
    // =========================================================================
    if (game.engine === 'racer3d') {
      camera.position.set(0, 3.6, 8.8);
      camera.lookAt(0, 1.0, -14);

      const asphaltTex = addDisp(
        createProceduralAlbedoTexture('asphalt', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      asphaltTex.repeat.set(1, 14);
      const terrainTex = addDisp(
        createProceduralAlbedoTexture('sand', game.skyBottom, game.primaryColor, maxAniso, game.worldSeed)
      );
      terrainTex.repeat.set(12, 18);

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 260),
        new THREE.MeshStandardMaterial({
          map: terrainTex,
          roughness: 0.9,
          metalness: 0.05,
        })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.04, -70);
      ground.receiveShadow = enableShadows;
      scene.add(ground);

      const roadMat = new THREE.MeshStandardMaterial({
        map: asphaltTex,
        bumpMap: microBump,
        bumpScale: 0.04,
        roughness: game.weather === 'rain_wet' ? 0.18 : 0.65,
        metalness: game.weather === 'rain_wet' ? 0.35 : 0.08,
      });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 240), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -70);
      road.receiveShadow = enableShadows;
      scene.add(road);

      // Guardrails
      const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });
      for (const sx of [-7.4, 7.4]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 240), railMat);
        rail.position.set(sx, 0.38, -70);
        scene.add(rail);
      }

      populateWorldSceneryInstanced(scene, game, 10);

      const hero = buildSupercar3D(game.primaryColor, game.accentColor, game.heroVariant, shadowTex);
      hero.group.position.set(0, 0, 1.5);
      scene.add(hero.group);

      const traffic: Array<{ mesh: THREE.Group; laneX: number; z: number; speed: number }> = [];
      const trafficColors = ['#ef4444', '#f59e0b', '#e2e8f0', '#3b82f6'];
      for (let i = 0; i < 6; i++) {
        const car = buildTrafficSedan3D(trafficColors[i % trafficColors.length], shadowTex);
        const lanes = [-4.2, 0, 4.2];
        const lx = lanes[(i + game.index) % 3];
        const z = -25 - i * 26;
        car.position.set(lx, 0, z);
        scene.add(car);
        traffic.push({ mesh: car, laneX: lx, z, speed: (14 + (i % 3) * 4) * spd });
      }

      let playerX = 0;
      let tilt = 0;
      let frameTicks = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        const speed = 34 * spd;
        asphaltTex.offset.y -= dt * 2.4 * spd;

        const moveLeft = keys.has('arrowleft') || keys.has('a');
        const moveRight = keys.has('arrowright') || keys.has('d');
        const targetDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        const sens = sensitivityRef.current;
        const pointerTarget = Math.abs(pointerNdcX) > 0.04 ? pointerNdcX * (5.2 + (sens - 1) * 1.1) : playerX;
        const desiredX =
          targetDir !== 0
            ? THREE.MathUtils.clamp(playerX + targetDir * 20 * sens * dt, -4.8, 4.8)
            : THREE.MathUtils.clamp(pointerTarget, -4.8, 4.8);

        const prevX = playerX;
        playerX = THREE.MathUtils.damp(playerX, desiredX, 20, dt);
        tilt = THREE.MathUtils.damp(tilt, (prevX - playerX) * 3.8, 18, dt);

        hero.group.position.x = playerX;
        hero.group.rotation.z = THREE.MathUtils.clamp(tilt * 0.32, -0.34, 0.34);
        hero.group.rotation.y = THREE.MathUtils.clamp(tilt * 0.22, -0.28, 0.28);
        for (const w of hero.wheels) w.rotation.x -= dt * 20 * spd;

        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.65, 14, dt);
        camera.lookAt(playerX * 0.35, 1.0, -16);

        for (const t of traffic) {
          t.z += (speed - t.speed * 0.45) * dt;
          if (t.z > 10) {
            t.z = -125 - Math.random() * 30;
            const lanes = [-4.2, 0, 4.2];
            t.laneX = lanes[Math.floor(Math.random() * 3)];
            t.mesh.position.x = t.laneX;
            addScore(10);
          }
          t.mesh.position.z = t.z;
          if (Math.abs(t.z - hero.group.position.z) < 3.4 && Math.abs(t.laneX - playerX) < 1.55) {
            triggerOver();
          }
        }
        frameTicks++;
        if (frameTicks % 15 === 0) addScore(1);
      };
    }

    // =========================================================================
    // ENGINE 2 & 15: SHOOTER 3D / DEFENSE 3D (First-Person / Turret 3D Targets)
    // =========================================================================
    else if (game.engine === 'shooter3d' || game.engine === 'defense') {
      const isDef = game.engine === 'defense';
      camera.position.set(0, isDef ? 7.5 : 2.1, isDef ? 15 : 8);
      camera.lookAt(0, 1.5, -14);

      const floorTex = addDisp(
        createProceduralAlbedoTexture('metal', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      floorTex.repeat.set(16, 16);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 180),
        new THREE.MeshStandardMaterial({
          map: floorTex,
          bumpMap: microBump,
          bumpScale: 0.03,
          roughness: 0.52,
          metalness: 0.45,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = enableShadows;
      scene.add(floor);

      populateWorldSceneryInstanced(scene, game, 16);

      // Viewmodel Weapon attached to camera
      const gun = buildWeaponViewmodel3D(game.accentColor);
      gun.position.set(0.32, -0.26, -0.58);
      camera.add(gun);
      scene.add(camera);

      // Tactical Crates / Cover
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 });
      for (const cx of [-6, 6, 0]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.0), crateMat);
        crate.position.set(cx, 0.75, cx === 0 ? -8 : -13);
        crate.castShadow = enableShadows;
        crate.receiveShadow = enableShadows;
        scene.add(crate);
      }

      const targets: Array<{
        mesh: THREE.Group;
        vx: number;
        vz: number;
        bobPhase: number;
      }> = [];
      const count = isDef ? 7 : 6;
      for (let i = 0; i < count; i++) {
        const drone = buildArmoredDrone3D(game.primaryColor, game.accentColor, shadowTex);
        drone.position.set(
          -10 + Math.random() * 20,
          0,
          isDef ? -28 - i * 4 : -10 - Math.random() * 18
        );
        scene.add(drone);
        targets.push({
          mesh: drone,
          vx: (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 2.5) * spd,
          vz: isDef ? (2.2 + Math.random() * 1.4) * spd : 0,
          bobPhase: i * 1.1,
        });
      }

      let gunRecoil = 0;
      const tracerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(game.accentColor) });
      const tracers: Array<{ mesh: THREE.Mesh; life: number }> = [];

      let keyYawOffset = 0;
      let keyPitchOffset = 0;

      onUpdate = (dt, elapsed) => {
        if (isDead) return;

        // Fast snappy rotation via WASD / Arrow Keys AND wide Mouse Aim
        const sens = sensitivityRef.current;
        const yawInput = (keys.has('arrowleft') || keys.has('a') ? 1 : 0) - (keys.has('arrowright') || keys.has('d') ? 1 : 0);
        const pitchInput = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
        keyYawOffset = THREE.MathUtils.clamp(keyYawOffset + yawInput * 2.8 * sens * dt, -1.25, 1.25);
        keyPitchOffset = THREE.MathUtils.clamp(keyPitchOffset + pitchInput * 1.9 * sens * dt, -0.52, 0.58);

        camera.rotation.y = THREE.MathUtils.damp(camera.rotation.y, keyYawOffset - pointerNdcX * (0.95 + (sens - 1) * 0.25), 22, dt);
        camera.rotation.x = THREE.MathUtils.damp(
          camera.rotation.x,
          (isDef ? -0.34 : 0) + keyPitchOffset + pointerNdcY * (0.42 + (sens - 1) * 0.12),
          22,
          dt
        );

        gunRecoil = THREE.MathUtils.damp(gunRecoil, 0, 22, dt);
        gun.position.z = -0.58 + gunRecoil * 0.14;
        gun.rotation.x = gunRecoil * 0.18;

        // Process clicks via 3D Raycaster against drone meshes
        while (clickQueue.length > 0) {
          const clk = clickQueue.shift()!;
          gunRecoil = 1.0;
          playSynthTone('shoot', mutedRef.current);

          _pointerNdc.set(clk.nx, clk.ny);
          _raycaster.setFromCamera(_pointerNdc, camera);
          const hits = _raycaster.intersectObjects(
            targets.map((t) => t.mesh),
            true
          );

          // Spawn visible 3D laser tracer
          const tracer = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 18, 6), tracerMat);
          tracer.position.copy(camera.position).addScaledVector(_raycaster.ray.direction, 9);
          tracer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _raycaster.ray.direction);
          scene.add(tracer);
          tracers.push({ mesh: tracer, life: 0.12 });

          if (hits.length > 0) {
            let hitObj: THREE.Object3D | null = hits[0].object;
            while (hitObj && !targets.some((t) => t.mesh === hitObj)) {
              hitObj = hitObj.parent;
            }
            const tHit = targets.find((t) => t.mesh === hitObj);
            if (tHit) {
              addScore(25);
              playSynthTone('hit', mutedRef.current);
              tHit.mesh.position.set(
                -11 + Math.random() * 22,
                0,
                isDef ? -32 : -12 - Math.random() * 18
              );
            }
          }
        }

        for (let i = tracers.length - 1; i >= 0; i--) {
          tracers[i].life -= dt;
          if (tracers[i].life <= 0) {
            scene.remove(tracers[i].mesh);
            tracers.splice(i, 1);
          }
        }

        for (const t of targets) {
          t.mesh.position.x += t.vx * dt;
          t.mesh.position.z += t.vz * dt;
          t.mesh.position.y = Math.sin(elapsed * 3.2 + t.bobPhase) * 0.25;
          if (t.mesh.position.x > 13 || t.mesh.position.x < -13) t.vx *= -1;
          t.mesh.lookAt(camera.position.x, t.mesh.position.y + 1.2, camera.position.z);
          if (isDef && t.mesh.position.z > 8.5) {
            triggerOver();
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 3: FOOTBALL 3D (Stadium Pitch + Goal + Diving Keeper + Ball)
    // =========================================================================
    else if (game.engine === 'football') {
      camera.position.set(0, 3.1, 10.2);
      camera.lookAt(0, 1.4, -14);

      const turfTex = addDisp(
        createProceduralAlbedoTexture('turf', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      turfTex.repeat.set(8, 12);
      const pitch = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 110),
        new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.85, metalness: 0.02 })
      );
      pitch.rotation.x = -Math.PI / 2;
      pitch.receiveShadow = enableShadows;
      scene.add(pitch);

      // Penalty Box Chalk Lines
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, polygonOffset: true, polygonOffsetFactor: -1 });
      const boxLine = new THREE.Mesh(new THREE.PlaneGeometry(20, 0.2), lineMat);
      boxLine.rotation.x = -Math.PI / 2;
      boxLine.position.set(0, 0.02, -4);
      scene.add(boxLine);

      populateWorldSceneryInstanced(scene, game, 18);

      const stadium = buildFootballStadium3D(game.primaryColor, game.accentColor, shadowTex);
      scene.add(stadium.root);

      const goalPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 5.5),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      goalPlane.position.set(0, 2.5, -16);
      scene.add(goalPlane);

      let gkX = 0;
      let gkDir = 1;
      let ballActive = false;
      const ballStart = new THREE.Vector3(0, 0.42, 4);
      const ballTarget = new THREE.Vector3(0, 1.5, -16);
      let ballT = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        gkX += gkDir * 5.2 * spd * dt;
        if (gkX > 4.4 || gkX < -4.4) gkDir *= -1;
        stadium.gk.position.x = gkX;
        stadium.gk.rotation.z = -gkDir * 0.14;

        if (!ballActive && clickQueue.length > 0) {
          const clk = clickQueue.shift()!;
          _pointerNdc.set(clk.nx, clk.ny);
          _raycaster.setFromCamera(_pointerNdc, camera);
          const hits = _raycaster.intersectObject(goalPlane);
          if (hits.length > 0) {
            ballTarget.copy(hits[0].point);
            ballTarget.x = THREE.MathUtils.clamp(ballTarget.x, -6.2, 6.2);
            ballTarget.y = THREE.MathUtils.clamp(ballTarget.y, 0.45, 4.6);
          } else {
            ballTarget.set(clk.nx * 5.4, THREE.MathUtils.clamp(1.8 + clk.ny * 2.2, 0.5, 4.2), -16);
          }
          ballActive = true;
          ballT = 0;
          playSynthTone('shoot', mutedRef.current);
        }

        if (ballActive) {
          ballT += dt * 1.9;
          stadium.ballGrp.position.lerpVectors(ballStart, ballTarget, Math.min(1, ballT));
          stadium.ballGrp.position.y += Math.sin(Math.min(1, ballT) * Math.PI) * 1.65;
          stadium.ballGrp.rotation.x -= dt * 14;
          if (ballT >= 1) {
            ballActive = false;
            const inGoal = Math.abs(ballTarget.x) < 5.3 && ballTarget.y < 4.05;
            const saved = Math.abs(ballTarget.x - gkX) < 1.25 && ballTarget.y < 2.9;
            if (inGoal && !saved) {
              addScore(35);
              playSynthTone('score', mutedRef.current);
            } else {
              playSynthTone('over', mutedRef.current);
            }
            stadium.ballGrp.position.copy(ballStart);
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 4: BILLIARDS 3D (Oak Rails + Snooker Felt + Physical Balls + Cue)
    // =========================================================================
    else if (game.engine === 'billiards') {
      camera.position.set(0, 12.5, 9.5);
      camera.lookAt(0, 0, 0);

      const feltTex = addDisp(
        createProceduralAlbedoTexture('felt', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      feltTex.repeat.set(3, 2);
      const woodTex = addDisp(
        createProceduralAlbedoTexture('wood', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );

      const tableW = 14;
      const tableD = 8;
      const feltMesh = new THREE.Mesh(
        new THREE.BoxGeometry(tableW, 0.4, tableD),
        new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.85 })
      );
      feltMesh.position.y = -0.2;
      feltMesh.receiveShadow = enableShadows;
      scene.add(feltMesh);

      const railMat = new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.35, clearcoat: 0.7 });
      const rails: Array<[number, number, number, number, number, number]> = [
        [0, 0.25, -tableD / 2 - 0.35, tableW + 1.4, 0.65, 0.7],
        [0, 0.25, tableD / 2 + 0.35, tableW + 1.4, 0.65, 0.7],
        [-tableW / 2 - 0.35, 0.25, 0, 0.7, 0.65, tableD],
        [tableW / 2 + 0.35, 0.25, 0, 0.7, 0.65, tableD],
      ];
      for (const [x, y, z, w, h, d] of rails) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), railMat);
        r.position.set(x, y, z);
        r.castShadow = enableShadows;
        scene.add(r);
      }

      // 6 Pockets
      const pockets = [
        [-6.6, -3.6], [0, -3.7], [6.6, -3.6],
        [-6.6, 3.6], [0, 3.7], [6.6, 3.6],
      ];
      const pocketMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
      for (const [px, pz] of pockets) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 16), pocketMat);
        p.position.set(px, 0.02, pz);
        scene.add(p);
      }

      // Balls
      const ballRadius = 0.32;
      const ballGeo = new THREE.SphereGeometry(ballRadius, 18, 16);
      const balls: Array<{
        mesh: THREE.Mesh;
        x: number;
        z: number;
        vx: number;
        vz: number;
        isCue: boolean;
        pocketed: boolean;
      }> = [];

      const cueMesh = new THREE.Mesh(
        ballGeo,
        new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, clearcoat: 1.0 })
      );
      cueMesh.position.set(-3.8, ballRadius, 0);
      cueMesh.castShadow = enableShadows;
      scene.add(cueMesh);
      balls.push({ mesh: cueMesh, x: -3.8, z: 0, vx: 0, vz: 0, isCue: true, pocketed: false });

      const palette = ['#fbbf24', '#ef4444', '#3b82f6', '#a855f7', '#f97316', '#10b981', '#0f172a'];
      for (let i = 0; i < 7; i++) {
        const bm = new THREE.Mesh(
          ballGeo,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(palette[i]),
            roughness: 0.14,
            clearcoat: 1.0,
          })
        );
        const bx = 2.6 + Math.floor(i / 3) * 0.72;
        const bz = ((i % 3) - 1) * 0.72;
        bm.position.set(bx, ballRadius, bz);
        bm.castShadow = enableShadows;
        scene.add(bm);
        balls.push({ mesh: bm, x: bx, z: bz, vx: 0, vz: 0, isCue: false, pocketed: false });
      }

      // 3D Pool Cue
      const cueStick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.09, 5.2, 10),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.35 })
      );
      cueStick.rotation.z = Math.PI / 2;
      scene.add(cueStick);

      const hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ballRadius);

      onUpdate = (dt) => {
        if (isDead) return;
        const cue = balls[0];
        const moving = balls.some((b) => !b.pocketed && (Math.abs(b.vx) > 0.08 || Math.abs(b.vz) > 0.08));

        _pointerNdc.set(pointerNdcX, pointerNdcY);
        _raycaster.setFromCamera(_pointerNdc, camera);
        _raycaster.ray.intersectPlane(hitPlane, _v1);
        const aimAngle = Math.atan2(_v1.z - cue.z, _v1.x - cue.x);

        cueStick.visible = !moving && !cue.pocketed;
        if (cueStick.visible) {
          cueStick.position.set(
            cue.x - Math.cos(aimAngle) * 3.1,
            ballRadius + 0.14,
            cue.z - Math.sin(aimAngle) * 3.1
          );
          cueStick.rotation.set(0, -aimAngle, Math.PI / 2);
        }

        if (!moving && clickQueue.length > 0) {
          clickQueue.shift();
          cue.vx = Math.cos(aimAngle) * 18 * spd;
          cue.vz = Math.sin(aimAngle) * 18 * spd;
          playSynthTone('shoot', mutedRef.current);
        }

        for (const b of balls) {
          if (b.pocketed) continue;
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          const damp = Math.exp(-1.55 * dt);
          b.vx *= damp;
          b.vz *= damp;
          if (b.x < -6.6 || b.x > 6.6) {
            b.vx *= -0.88;
            b.x = THREE.MathUtils.clamp(b.x, -6.6, 6.6);
          }
          if (b.z < -3.6 || b.z > 3.6) {
            b.vz *= -0.88;
            b.z = THREE.MathUtils.clamp(b.z, -3.6, 3.6);
          }
          b.mesh.position.set(b.x, ballRadius, b.z);

          for (const [px, pz] of pockets) {
            if (Math.hypot(b.x - px, b.z - pz) < 0.62) {
              if (b.isCue) {
                b.x = -3.8;
                b.z = 0;
                b.vx = 0;
                b.vz = 0;
              } else {
                b.pocketed = true;
                b.mesh.visible = false;
                addScore(50);
                playSynthTone('score', mutedRef.current);
              }
            }
          }
        }

        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i];
            const b = balls[j];
            if (a.pocketed || b.pocketed) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const dist = Math.hypot(dx, dz);
            const minD = ballRadius * 2;
            if (dist > 0.001 && dist < minD) {
              const nx = dx / dist;
              const nz = dz / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap;
              a.z -= nz * overlap;
              b.x += nx * overlap;
              b.z += nz * overlap;
              const dvx = a.vx - b.vx;
              const dvz = a.vz - b.vz;
              const p = dvx * nx + dvz * nz;
              if (p > 0) {
                a.vx -= p * nx;
                a.vz -= p * nz;
                b.vx += p * nx;
                b.vz += p * nz;
                playSynthTone('hit', mutedRef.current);
              }
            }
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 5: CHESS 3D (Full Authentic 8x8 Board + Legal Moves + Fast Orbit)
    // =========================================================================
    else if (game.engine === 'chess') {
      let camAngle = 0;
      const orbitDist = 11.2;
      const orbitH = 9.4;
      camera.position.set(0, orbitH, orbitDist);
      camera.lookAt(0, 0, 0);

      const woodTex = addDisp(
        createProceduralAlbedoTexture('wood', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      const marbleTex = addDisp(
        createProceduralAlbedoTexture('marble', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );

      const boardBase = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 0.48, 10.6),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.4, metalness: 0.12 })
      );
      boardBase.position.y = -0.26;
      boardBase.receiveShadow = enableShadows;
      scene.add(boardBase);

      const boardState: string[][] = [
        ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
        ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
        ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'],
      ];

      const squareMeshes: THREE.Mesh[] = [];
      const sqGeo = new THREE.BoxGeometry(1.18, 0.08, 1.18);
      const lightSqMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.25 });
      const darkSqMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.2 });

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? lightSqMat : darkSqMat);
          sq.position.set((c - 3.5) * 1.2, 0.01, (r - 3.5) * 1.2);
          sq.userData = { r, c };
          sq.receiveShadow = enableShadows;
          scene.add(sq);
          squareMeshes.push(sq);
        }
      }

      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(game.accentColor), side: THREE.DoubleSide })
      );
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.07;
      selRing.visible = false;
      scene.add(selRing);

      const legalHintsGroup = new THREE.Group();
      scene.add(legalHintsGroup);
      const hintGeo = new THREE.RingGeometry(0.22, 0.34, 18);
      const hintMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });

      const piecesGroup = new THREE.Group();
      scene.add(piecesGroup);

      const rebuildPieces = () => {
        while (piecesGroup.children.length > 0) piecesGroup.remove(piecesGroup.children[0]);
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const code = boardState[r][c];
            if (!code) continue;
            const isWhite = code === code.toUpperCase();
            const piece = buildChessPiece3D(code, isWhite, game.primaryColor, game.accentColor);
            piece.position.set((c - 3.5) * 1.2, 0.05, (r - 3.5) * 1.2);
            piece.userData = { r, c };
            piecesGroup.add(piece);
          }
        }
      };
      rebuildPieces();

      const isUpper = (s: string) => Boolean(s) && s === s.toUpperCase();
      const getLegalMoves = (fr: number, fc: number): Array<[number, number]> => {
        const p = boardState[fr][fc];
        if (!p) return [];
        const white = isUpper(p);
        const t = p.toLowerCase();
        const out: Array<[number, number]> = [];
        const inB = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
        const canLand = (r: number, c: number) => {
          if (!inB(r, c)) return false;
          const dest = boardState[r][c];
          return !dest || isUpper(dest) !== white;
        };

        if (t === 'p') {
          const dir = white ? -1 : 1;
          const startRow = white ? 6 : 1;
          if (inB(fr + dir, fc) && !boardState[fr + dir][fc]) {
            out.push([fr + dir, fc]);
            if (fr === startRow && !boardState[fr + 2 * dir][fc]) {
              out.push([fr + 2 * dir, fc]);
            }
          }
          for (const dc of [-1, 1]) {
            if (inB(fr + dir, fc + dc) && boardState[fr + dir][fc + dc] && isUpper(boardState[fr + dir][fc + dc]) !== white) {
              out.push([fr + dir, fc + dc]);
            }
          }
        } else if (t === 'n') {
          for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            if (canLand(fr + dr, fc + dc)) out.push([fr + dr, fc + dc]);
          }
        } else if (t === 'k') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if ((dr || dc) && canLand(fr + dr, fc + dc)) out.push([fr + dr, fc + dc]);
            }
          }
        } else {
          const dirs =
            t === 'r'
              ? [[-1,0],[1,0],[0,-1],[0,1]]
              : t === 'b'
              ? [[-1,-1],[-1,1],[1,-1],[1,1]]
              : [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
          for (const [dr, dc] of dirs) {
            let nr = fr + dr;
            let nc = fc + dc;
            while (inB(nr, nc)) {
              const dest = boardState[nr][nc];
              if (!dest) {
                out.push([nr, nc]);
              } else {
                if (isUpper(dest) !== white) out.push([nr, nc]);
                break;
              }
              nr += dr;
              nc += dc;
            }
          }
        }
        return out;
      };

      const pieceVal: Record<string, number> = { p: 10, n: 32, b: 33, r: 50, q: 90, k: 900 };
      let selected: { r: number; c: number; moves: Array<[number, number]> } | null = null;

      const showLegalHints = (moves: Array<[number, number]>) => {
        while (legalHintsGroup.children.length > 0) legalHintsGroup.remove(legalHintsGroup.children[0]);
        for (const [mr, mc] of moves) {
          const h = new THREE.Mesh(hintGeo, hintMat);
          h.rotation.x = -Math.PI / 2;
          h.position.set((mc - 3.5) * 1.2, 0.068, (mr - 3.5) * 1.2);
          legalHintsGroup.add(h);
        }
      };

      onUpdate = (dt) => {
        // Fast snappy camera orbit around board with Q/E or Left/Right arrows
        const orbDir =
          (keys.has('e') || keys.has('arrowright') ? 1 : 0) -
          (keys.has('q') || keys.has('arrowleft') ? 1 : 0);
        if (orbDir !== 0) {
          camAngle += orbDir * 2.8 * sensitivityRef.current * dt;
          camera.position.set(Math.sin(camAngle) * orbitDist, orbitH, Math.cos(camAngle) * orbitDist);
          camera.lookAt(0, 0, 0);
        }

        if (isDead || clickQueue.length === 0) return;
        const clk = clickQueue.shift()!;
        _pointerNdc.set(clk.nx, clk.ny);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects([...squareMeshes, ...piecesGroup.children], true);
        if (hits.length === 0) return;

        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.r === undefined) obj = obj.parent;
        if (!obj) return;
        const { r, c } = obj.userData as { r: number; c: number };
        const cur = boardState[r][c];

        if (!selected) {
          if (isUpper(cur)) {
            const moves = getLegalMoves(r, c);
            selected = { r, c, moves };
            selRing.position.set((c - 3.5) * 1.2, 0.07, (r - 3.5) * 1.2);
            selRing.visible = true;
            showLegalHints(moves);
          }
          return;
        }

        if (isUpper(cur)) {
          const moves = getLegalMoves(r, c);
          selected = { r, c, moves };
          selRing.position.set((c - 3.5) * 1.2, 0.07, (r - 3.5) * 1.2);
          showLegalHints(moves);
          return;
        }

        const isLegal = selected.moves.some(([mr, mc]) => mr === r && mc === c);
        if (!isLegal) {
          selected = null;
          selRing.visible = false;
          showLegalHints([]);
          return;
        }

        const captured = boardState[r][c];
        let movedPiece = boardState[selected.r][selected.c];
        if (movedPiece === 'P' && r === 0) movedPiece = 'Q';
        boardState[r][c] = movedPiece;
        boardState[selected.r][selected.c] = '';
        selected = null;
        selRing.visible = false;
        showLegalHints([]);
        addScore(captured ? (pieceVal[captured.toLowerCase()] || 15) * 2 : 12);
        playSynthTone(captured ? 'score' : 'hit', mutedRef.current);

        if (captured === 'k') {
          addScore(250);
          triggerOver();
          rebuildPieces();
          return;
        }

        // Smart Black AI prioritizes captures & center advancement
        const blackMoves: Array<{ fr: number; fc: number; tr: number; tc: number; weight: number }> = [];
        for (let br = 0; br < 8; br++) {
          for (let bc = 0; bc < 8; bc++) {
            const bp = boardState[br][bc];
            if (bp && !isUpper(bp)) {
              for (const [tr, tc] of getLegalMoves(br, bc)) {
                const targetP = boardState[tr][tc];
                const capScore = targetP ? (pieceVal[targetP.toLowerCase()] || 10) * 10 : 0;
                const centerBias = 4 - (Math.abs(3.5 - tr) + Math.abs(3.5 - tc)) * 0.4;
                blackMoves.push({ fr: br, fc: bc, tr, tc, weight: capScore + centerBias + Math.random() * 2 });
              }
            }
          }
        }
        if (blackMoves.length > 0) {
          blackMoves.sort((a, b) => b.weight - a.weight);
          const mv = blackMoves[0];
          const lostWhite = boardState[mv.tr][mv.tc];
          let bpMoved = boardState[mv.fr][mv.fc];
          if (bpMoved === 'p' && mv.tr === 7) bpMoved = 'q';
          boardState[mv.tr][mv.tc] = bpMoved;
          boardState[mv.fr][mv.fc] = '';
          if (lostWhite === 'K') triggerOver();
        }
        rebuildPieces();
      };
    }

    // =========================================================================
    // ENGINE 17: CHECKERS 3D (Simple Classic 8x8 Checkers + Jump Captures + Kings)
    // =========================================================================
    else if (game.engine === 'checkers') {
      let camAngle = 0;
      camera.position.set(0, 9.2, 8.8);
      camera.lookAt(0, 0, 0);

      const woodTex = addDisp(
        createProceduralAlbedoTexture('wood', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      const boardBase = new THREE.Mesh(
        new THREE.BoxGeometry(10.4, 0.44, 10.4),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42 })
      );
      boardBase.position.y = -0.24;
      scene.add(boardBase);

      // 0 empty, 1 white, 2 white king, -1 red/black, -2 red/black king
      const grid: number[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) {
            if (r < 3) grid[r][c] = -1;
            else if (r > 4) grid[r][c] = 1;
          }
        }
      }

      const sqMeshes: THREE.Mesh[] = [];
      const sqGeo = new THREE.BoxGeometry(1.18, 0.08, 1.18);
      const lightMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = new THREE.Mesh(sqGeo, (r + c) % 2 === 0 ? lightMat : darkMat);
          sq.position.set((c - 3.5) * 1.2, 0.01, (r - 3.5) * 1.2);
          sq.userData = { r, c };
          scene.add(sq);
          sqMeshes.push(sq);
        }
      }

      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.08;
      selRing.visible = false;
      scene.add(selRing);

      const discsGroup = new THREE.Group();
      scene.add(discsGroup);
      const rebuildDiscs = () => {
        while (discsGroup.children.length > 0) discsGroup.remove(discsGroup.children[0]);
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const v = grid[r][c];
            if (!v) continue;
            const disc = buildCheckerDisc3D(v > 0, Math.abs(v) === 2, game.primaryColor, game.accentColor);
            disc.position.set((c - 3.5) * 1.2, 0.05, (r - 3.5) * 1.2);
            disc.userData = { r, c };
            discsGroup.add(disc);
          }
        }
      };
      rebuildDiscs();

      const getCheckerMoves = (fr: number, fc: number) => {
        const v = grid[fr][fc];
        if (!v) return [];
        const isWhite = v > 0;
        const dirs = Math.abs(v) === 2 ? [-1, 1] : isWhite ? [-1] : [1];
        const moves: Array<{ tr: number; tc: number; capR?: number; capC?: number }> = [];
        for (const dr of dirs) {
          for (const dc of [-1, 1]) {
            const nr = fr + dr;
            const nc = fc + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              if (grid[nr][nc] === 0) {
                moves.push({ tr: nr, tc: nc });
              } else if (grid[nr][nc] * v < 0) {
                const jr = nr + dr;
                const jc = nc + dc;
                if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && grid[jr][jc] === 0) {
                  moves.push({ tr: jr, tc: jc, capR: nr, capC: nc });
                }
              }
            }
          }
        }
        return moves;
      };

      let sel: { r: number; c: number } | null = null;
      onUpdate = (dt) => {
        const orbDir =
          (keys.has('e') || keys.has('arrowright') ? 1 : 0) -
          (keys.has('q') || keys.has('arrowleft') ? 1 : 0);
        if (orbDir !== 0) {
          camAngle += orbDir * 2.8 * sensitivityRef.current * dt;
          camera.position.set(Math.sin(camAngle) * 8.8, 9.2, Math.cos(camAngle) * 8.8);
          camera.lookAt(0, 0, 0);
        }

        if (isDead || clickQueue.length === 0) return;
        const clk = clickQueue.shift()!;
        _pointerNdc.set(clk.nx, clk.ny);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects([...sqMeshes, ...discsGroup.children], true);
        if (hits.length === 0) return;
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.r === undefined) obj = obj.parent;
        if (!obj) return;
        const { r, c } = obj.userData as { r: number; c: number };

        if (grid[r][c] > 0) {
          sel = { r, c };
          selRing.position.set((c - 3.5) * 1.2, 0.08, (r - 3.5) * 1.2);
          selRing.visible = true;
          return;
        }

        if (sel && grid[r][c] === 0) {
          const valid = getCheckerMoves(sel.r, sel.c).find((m) => m.tr === r && m.tc === c);
          if (!valid) {
            sel = null;
            selRing.visible = false;
            return;
          }
          grid[r][c] = r === 0 ? 2 : grid[sel.r][sel.c];
          grid[sel.r][sel.c] = 0;
          if (valid.capR !== undefined && valid.capC !== undefined) {
            grid[valid.capR][valid.capC] = 0;
            addScore(45);
            playSynthTone('score', mutedRef.current);
          } else {
            addScore(10);
            playSynthTone('hit', mutedRef.current);
          }
          sel = null;
          selRing.visible = false;

          // AI reply move (prefers jump captures)
          const aiMoves: Array<{ fr: number; fc: number; tr: number; tc: number; capR?: number; capC?: number }> = [];
          for (let br = 0; br < 8; br++) {
            for (let bc = 0; bc < 8; bc++) {
              if (grid[br][bc] < 0) {
                for (const m of getCheckerMoves(br, bc)) {
                  aiMoves.push({ fr: br, fc: bc, ...m });
                }
              }
            }
          }
          if (aiMoves.length > 0) {
            aiMoves.sort((a, b) => (b.capR !== undefined ? 10 : 0) - (a.capR !== undefined ? 10 : 0) + (Math.random() - 0.5));
            const mv = aiMoves[0];
            grid[mv.tr][mv.tc] = mv.tr === 7 ? -2 : grid[mv.fr][mv.fc];
            grid[mv.fr][mv.fc] = 0;
            if (mv.capR !== undefined && mv.capC !== undefined) grid[mv.capR][mv.capC] = 0;
          } else {
            addScore(200);
            triggerOver();
          }
          rebuildDiscs();
        }
      };
    }

    // =========================================================================
    // ENGINE 18: XO_GRID 3D (Simple Classic 3D Tic-Tac-Toe with Smart AI)
    // =========================================================================
    else if (game.engine === 'xo_grid') {
      let camAngle = 0;
      camera.position.set(0, 7.2, 6.2);
      camera.lookAt(0, 0, 0);

      const boardBase = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.35, 7.2),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 })
      );
      boardBase.position.y = -0.2;
      scene.add(boardBase);

      const cellsState: Array<'X' | 'O' | ''> = Array(9).fill('');
      const padMeshes: THREE.Mesh[] = [];
      const padGeo = new THREE.BoxGeometry(1.95, 0.1, 1.95);
      const padMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.3, clearcoat: 0.7 });
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set((c - 1) * 2.2, 0.04, (r - 1) * 2.2);
        pad.userData = { cellIdx: i };
        scene.add(pad);
        padMeshes.push(pad);
      }

      const piecesGrp = new THREE.Group();
      scene.add(piecesGrp);
      const lines = [
        [0,1,2],[3,4,5],[6,7,8],
        [0,3,6],[1,4,7],[2,5,8],
        [0,4,8],[2,4,6],
      ];
      const checkWinner = (arr: Array<'X' | 'O' | ''>) => {
        for (const [a, b, c] of lines) {
          if (arr[a] && arr[a] === arr[b] && arr[a] === arr[c]) return arr[a];
        }
        return arr.every((v) => v !== '') ? 'DRAW' : null;
      };

      const resetBoard = () => {
        for (let i = 0; i < 9; i++) cellsState[i] = '';
        while (piecesGrp.children.length > 0) piecesGrp.remove(piecesGrp.children[0]);
      };

      const spawnXO = (idx: number, who: 'X' | 'O') => {
        const r = Math.floor(idx / 3);
        const c = idx % 3;
        const p = buildXOPiece3D(who, who === 'X' ? game.primaryColor : game.accentColor);
        p.position.set((c - 1) * 2.2, 0.1, (r - 1) * 2.2);
        piecesGrp.add(p);
      };

      onUpdate = (dt) => {
        const orbDir =
          (keys.has('e') || keys.has('arrowright') ? 1 : 0) -
          (keys.has('q') || keys.has('arrowleft') ? 1 : 0);
        if (orbDir !== 0) {
          camAngle += orbDir * 2.8 * sensitivityRef.current * dt;
          camera.position.set(Math.sin(camAngle) * 6.2, 7.2, Math.cos(camAngle) * 6.2);
          camera.lookAt(0, 0, 0);
        }

        if (isDead || clickQueue.length === 0) return;
        const clk = clickQueue.shift()!;
        _pointerNdc.set(clk.nx, clk.ny);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(padMeshes, false);
        if (hits.length === 0) return;
        const idx = hits[0].object.userData.cellIdx as number;
        if (cellsState[idx] !== '') return;

        cellsState[idx] = 'X';
        spawnXO(idx, 'X');
        playSynthTone('hit', mutedRef.current);

        let w = checkWinner(cellsState);
        if (w === 'X') {
          addScore(100);
          playSynthTone('score', mutedRef.current);
          setTimeout(resetBoard, 600);
          return;
        } else if (w === 'DRAW') {
          addScore(25);
          setTimeout(resetBoard, 600);
          return;
        }

        // AI picks winning move, blocks X, or takes center/corner
        const empties = cellsState.map((v, i) => (v === '' ? i : -1)).filter((i) => i >= 0);
        let pick = empties[0];
        for (const who of ['O', 'X'] as const) {
          let found = -1;
          for (const eIdx of empties) {
            const copy = [...cellsState];
            copy[eIdx] = who;
            if (checkWinner(copy) === who) { found = eIdx; break; }
          }
          if (found !== -1) { pick = found; break; }
        }
        if (cellsState[4] === '' && empties.length > 1 && pick === empties[0]) pick = 4;

        cellsState[pick] = 'O';
        spawnXO(pick, 'O');
        w = checkWinner(cellsState);
        if (w === 'O') {
          playSynthTone('over', mutedRef.current);
          setTimeout(resetBoard, 650);
        } else if (w === 'DRAW') {
          addScore(25);
          setTimeout(resetBoard, 600);
        }
      };
    }

    // =========================================================================
    // ENGINE 19: BOWLING 3D (Realistic Wood Alley + 10 Lathe Pins + Physics)
    // =========================================================================
    else if (game.engine === 'bowling') {
      camera.position.set(0, 2.8, 12.2);
      camera.lookAt(0, 0.8, -14);

      const woodTex = addDisp(
        createProceduralAlbedoTexture('wood', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      woodTex.repeat.set(1, 10);
      const lane = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.25, 36),
        new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.08 })
      );
      lane.position.set(0, -0.13, -6);
      lane.receiveShadow = enableShadows;
      scene.add(lane);

      const gutterMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
      for (const gx of [-3.1, 3.1]) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 36), gutterMat);
        g.position.set(gx, -0.18, -6);
        scene.add(g);
      }
      populateWorldSceneryInstanced(scene, game, 11);

      const ball = buildBowlingBall3D(game.primaryColor, shadowTex);
      ball.position.set(0, 0, 8.2);
      scene.add(ball);

      const pins: Array<{ mesh: THREE.Group; x: number; z: number; vx: number; vz: number; down: boolean }> = [];
      const setupPins = () => {
        pins.forEach((p) => scene.remove(p.mesh));
        pins.length = 0;
        let row = 0;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c <= r; c++) {
            const px = (c - r * 0.5) * 0.92;
            const pz = -16 - r * 0.88;
            const pm = buildBowlingPin3D(game.accentColor, shadowTex);
            pm.position.set(px, 0, pz);
            scene.add(pm);
            pins.push({ mesh: pm, x: px, z: pz, vx: 0, vz: 0, down: false });
          }
          row++;
        }
        void row;
      };
      setupPins();

      let aimX = 0;
      let rolling = false;
      let ballVx = 0;
      let ballVz = 0;
      let resetTimer = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        if (!rolling && resetTimer <= 0) {
          const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
          const tx = lr !== 0 ? THREE.MathUtils.clamp(aimX + lr * 7.5 * dt, -2.1, 2.1) : THREE.MathUtils.clamp(pointerNdcX * 2.1, -2.1, 2.1);
          aimX = THREE.MathUtils.damp(aimX, tx, 18, dt);
          ball.position.set(aimX, 0, 8.2);

          if (keys.has(' ') || clickQueue.length > 0) {
            if (clickQueue.length > 0) clickQueue.shift();
            rolling = true;
            ballVx = pointerNdcX * 1.8;
            ballVz = -24 * spd;
            playSynthTone('shoot', mutedRef.current);
          }
        } else if (rolling) {
          ball.position.x += ballVx * dt;
          ball.position.z += ballVz * dt;
          ball.rotation.x -= dt * 16 * spd;
          if (Math.abs(ball.position.x) > 2.4) ballVx *= -0.5;

          for (const p of pins) {
            if (!p.down && Math.hypot(ball.position.x - p.x, ball.position.z - p.z) < 0.72) {
              p.down = true;
              p.vx = (p.x - ball.position.x) * 9 + (Math.random() - 0.5) * 4;
              p.vz = -10;
              addScore(15);
              playSynthTone('hit', mutedRef.current);
            }
          }
          // Pin-to-pin domino chain
          for (let i = 0; i < pins.length; i++) {
            const a = pins[i];
            if (!a.down) continue;
            for (let j = 0; j < pins.length; j++) {
              const b = pins[j];
              if (!b.down && Math.hypot(a.x - b.x, a.z - b.z) < 0.78) {
                b.down = true;
                b.vx = (b.x - a.x) * 8;
                b.vz = -8;
                addScore(15);
              }
            }
          }
          if (ball.position.z < -22) {
            rolling = false;
            resetTimer = 1.05;
            if (pins.every((p) => p.down)) {
              addScore(100);
              playSynthTone('score', mutedRef.current);
            }
          }
        } else {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            setupPins();
            ball.position.set(aimX, 0, 8.2);
          }
        }

        for (const p of pins) {
          if (p.down) {
            p.x += p.vx * dt;
            p.z += p.vz * dt;
            p.mesh.position.set(p.x, 0.16, p.z);
            p.mesh.rotation.x = THREE.MathUtils.damp(p.mesh.rotation.x, -Math.PI / 2, 12, dt);
            p.mesh.rotation.z = THREE.MathUtils.damp(p.mesh.rotation.z, Math.sign(p.vx || 1) * 0.9, 10, dt);
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 6: ARCHERY 3D (Forest Range + Moving Concentric Target + Bow)
    // =========================================================================
    else if (game.engine === 'archery') {
      camera.position.set(0, 2.2, 10.5);
      camera.lookAt(0, 2.0, -14);

      const grassTex = addDisp(
        createProceduralAlbedoTexture('turf', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      grassTex.repeat.set(10, 14);
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 180),
        new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = enableShadows;
      scene.add(ground);

      populateWorldSceneryInstanced(scene, game, 12);

      // Concentric 3D Target on Wooden Stand
      const targetGrp = new THREE.Group();
      targetGrp.position.set(0, 2.2, -14);
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      stand.position.y = -1.1;
      targetGrp.add(stand);

      const ringColors = [0xf8fafc, 0x0f172a, 0x0284c7, 0xdc2626, 0xfacc15];
      ringColors.forEach((col, idx) => {
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45 - idx * 0.27, 1.45 - idx * 0.27, 0.18 + idx * 0.02, 24),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 })
        );
        cyl.rotation.x = Math.PI / 2;
        cyl.castShadow = enableShadows;
        targetGrp.add(cyl);
      });
      scene.add(targetGrp);

      // 3D Arrow
      const arrowGrp = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
      );
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
      );
      tip.rotation.x = -Math.PI / 2;
      tip.position.z = -1.15;
      arrowGrp.add(shaft, tip);
      arrowGrp.position.set(0, 1.75, 7.2);
      scene.add(arrowGrp);

      let flying = false;
      let arrowVz = 0;
      let arrowAimX = 0;

      onUpdate = (dt, elapsed) => {
        targetGrp.position.x = Math.sin(elapsed * 1.4 * spd) * 5.4;

        if (!flying) {
          arrowAimX = pointerNdcX * 4.5;
          arrowGrp.position.set(arrowAimX * 0.25, 1.75 + pointerNdcY * 0.5, 7.2);
          arrowGrp.lookAt(arrowAimX, 2.15 + pointerNdcY * 1.5, -14);
          if (clickQueue.length > 0) {
            clickQueue.shift();
            flying = true;
            arrowVz = -42 * spd;
            playSynthTone('shoot', mutedRef.current);
          }
        } else {
          arrowGrp.position.z += arrowVz * dt;
          arrowGrp.position.x = THREE.MathUtils.lerp(arrowGrp.position.x, arrowAimX * 1.3, dt * 3.5);
          if (arrowGrp.position.z <= -13.6) {
            flying = false;
            const dx = Math.abs(arrowGrp.position.x - targetGrp.position.x);
            if (dx < 1.55) {
              const pts = Math.max(10, Math.round((1.6 - dx) * 70));
              addScore(pts);
              playSynthTone('score', mutedRef.current);
            } else {
              playSynthTone('over', mutedRef.current);
            }
            arrowGrp.position.set(0, 1.75, 7.2);
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 7 & 16: FLIGHT 3D / SKYGLIDE 3D (Swept Fighter Jet + Golden Sky Rings)
    // =========================================================================
    else if (game.engine === 'flight' || game.engine === 'skyglide') {
      camera.position.set(0, 4.2, 10.5);
      camera.lookAt(0, 2.2, -16);

      const terrainTex = addDisp(
        createProceduralAlbedoTexture(
          game.weather === 'sunset_dust' ? 'sand' : 'turf',
          game.primaryColor,
          game.accentColor,
          maxAniso,
          game.worldSeed
        )
      );
      terrainTex.repeat.set(14, 18);
      const seaFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 260),
        new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.85 })
      );
      seaFloor.rotation.x = -Math.PI / 2;
      seaFloor.position.set(0, -6, -70);
      scene.add(seaFloor);

      populateWorldSceneryInstanced(scene, game, 14);

      const jet = buildFighterJet3D(game.primaryColor, game.accentColor, shadowTex);
      jet.position.set(0, 2.2, 1.5);
      scene.add(jet);

      const ringGeo = new THREE.TorusGeometry(2.6, 0.22, 10, 24);
      const ringMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(game.accentColor),
        emissive: new THREE.Color(game.accentColor),
        emissiveIntensity: 1.5,
        metalness: 0.7,
        roughness: 0.2,
      });
      const rings: Array<{ mesh: THREE.Mesh; x: number; y: number; z: number }> = [];
      for (let i = 0; i < 6; i++) {
        const rx = Math.sin(i * 1.4 + game.index) * 5.2;
        const ry = 2.0 + Math.cos(i * 1.1) * 2.2;
        const rz = -22 - i * 24;
        const m = new THREE.Mesh(ringGeo, ringMat);
        m.position.set(rx, ry, rz);
        scene.add(m);
        rings.push({ mesh: m, x: rx, y: ry, z: rz });
      }

      let px = 0;
      let py = 2.2;

      onUpdate = (dt) => {
        if (isDead) return;
        terrainTex.offset.y -= dt * 2.2 * spd;

        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        const ud = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
        const sens = sensitivityRef.current;
        const tx = lr !== 0 ? THREE.MathUtils.clamp(px + lr * 20 * sens * dt, -7.5, 7.5) : pointerNdcX * 6.8;
        const ty = ud !== 0 ? THREE.MathUtils.clamp(py + ud * 15 * sens * dt, -1.5, 6.2) : 2.2 + pointerNdcY * 4.0;

        const prevX = px;
        px = THREE.MathUtils.damp(px, tx, 16, dt);
        py = THREE.MathUtils.damp(py, ty, 16, dt);

        jet.position.set(px, py, 1.5);
        jet.rotation.z = THREE.MathUtils.clamp((prevX - px) * 3.0, -0.75, 0.75);
        jet.rotation.x = THREE.MathUtils.clamp((ty - py) * 0.4, -0.48, 0.48);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.55, 14, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, py + 2.1, 14, dt);
        camera.lookAt(px * 0.4, py, -18);

        for (const r of rings) {
          r.z += 28 * spd * dt;
          r.mesh.rotation.z += dt * 1.5;
          if (Math.abs(r.z - 1.5) < 1.5 && Math.hypot(r.x - px, r.y - py) < 3.1) {
            addScore(40);
            playSynthTone('score', mutedRef.current);
            r.z = -126 - Math.random() * 20;
            r.x = (Math.random() - 0.5) * 11;
            r.y = 0.5 + Math.random() * 4.5;
            r.mesh.position.set(r.x, r.y, r.z);
          } else if (r.z > 10) {
            r.z = -126 - Math.random() * 20;
            r.x = (Math.random() - 0.5) * 11;
            r.y = 0.5 + Math.random() * 4.5;
            r.mesh.position.set(r.x, r.y, r.z);
          } else {
            r.mesh.position.z = r.z;
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 8: SPACE 3D (Starfield Interceptor + Asteroids + Plasma Bolts)
    // =========================================================================
    else if (game.engine === 'space') {
      camera.position.set(0, 4.4, 11);
      camera.lookAt(0, 0.8, -16);

      // Instanced Starfield
      const starGeo = new THREE.OctahedronGeometry(0.18, 0);
      const starMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      const stars = new THREE.InstancedMesh(starGeo, starMat, 120);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 120; i++) {
        dummy.position.set((Math.random() - 0.5) * 90, (Math.random() - 0.5) * 50, -Math.random() * 140);
        dummy.updateMatrix();
        stars.setMatrixAt(i, dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
      stars.computeBoundingSphere();
      scene.add(stars);

      populateWorldSceneryInstanced(scene, { ...game, architectureStyle: 'asteroids' }, 15);

      const ship = buildFighterJet3D(game.primaryColor, game.accentColor);
      ship.position.set(0, 0.8, 2);
      scene.add(ship);

      const astGeo = new THREE.DodecahedronGeometry(1.4, 0);
      const astMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.2 });
      const asteroids: Array<{ mesh: THREE.Mesh; x: number; z: number; rx: number }> = [];
      for (let i = 0; i < 8; i++) {
        const a = new THREE.Mesh(astGeo, astMat);
        const ax = (Math.random() - 0.5) * 14;
        const az = -24 - i * 16;
        a.position.set(ax, 0.8, az);
        scene.add(a);
        asteroids.push({ mesh: a, x: ax, z: az, rx: 1 + Math.random() * 2 });
      }

      const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6);
      boltGeo.rotateX(Math.PI / 2);
      const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(game.accentColor) });
      const bolts: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];

      let px = 0;
      let fireCd = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        const tx = lr !== 0 ? THREE.MathUtils.clamp(px + lr * 22 * sensitivityRef.current * dt, -7.2, 7.2) : pointerNdcX * 6.8;
        const prev = px;
        px = THREE.MathUtils.damp(px, tx, 18, dt);
        ship.position.x = px;
        ship.rotation.z = THREE.MathUtils.clamp((prev - px) * 3.4, -0.7, 0.7);

        fireCd -= dt;
        if ((keys.has(' ') || clickQueue.length > 0) && fireCd <= 0) {
          if (clickQueue.length > 0) clickQueue.shift();
          fireCd = 0.16;
          const b = new THREE.Mesh(boltGeo, boltMat);
          b.position.set(px, 0.8, 0);
          scene.add(b);
          bolts.push({ mesh: b, x: px, z: 0 });
          playSynthTone('shoot', mutedRef.current);
        }

        for (let i = bolts.length - 1; i >= 0; i--) {
          bolts[i].z -= 55 * dt;
          bolts[i].mesh.position.z = bolts[i].z;
          if (bolts[i].z < -110) {
            scene.remove(bolts[i].mesh);
            bolts.splice(i, 1);
          }
        }

        for (const a of asteroids) {
          a.z += 22 * spd * dt;
          a.mesh.rotation.x += dt * a.rx;
          a.mesh.rotation.y += dt * 0.9;
          a.mesh.position.z = a.z;

          for (let bi = bolts.length - 1; bi >= 0; bi--) {
            const b = bolts[bi];
            if (Math.abs(b.z - a.z) < 2.2 && Math.abs(b.x - a.x) < 1.6) {
              addScore(30);
              playSynthTone('hit', mutedRef.current);
              scene.remove(b.mesh);
              bolts.splice(bi, 1);
              a.z = -115 - Math.random() * 25;
              a.x = (Math.random() - 0.5) * 14;
              a.mesh.position.set(a.x, 0.8, a.z);
              break;
            }
          }

          if (Math.abs(a.z - 2) < 1.8 && Math.abs(a.x - px) < 1.65) {
            triggerOver();
          } else if (a.z > 10) {
            a.z = -115 - Math.random() * 25;
            a.x = (Math.random() - 0.5) * 14;
            a.mesh.position.set(a.x, 0.8, a.z);
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 9: RUNNER 3D (Articulated Cyber Runner on Elevated 3D Bridge)
    // =========================================================================
    else if (game.engine === 'runner') {
      camera.position.set(0, 3.8, 9.5);
      camera.lookAt(0, 1.4, -14);

      const bridgeTex = addDisp(
        createProceduralAlbedoTexture('metal', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)
      );
      bridgeTex.repeat.set(2, 22);
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 1.0, 220),
        new THREE.MeshStandardMaterial({ map: bridgeTex, roughness: 0.4, metalness: 0.55 })
      );
      bridge.position.set(0, -0.5, -70);
      bridge.receiveShadow = enableShadows;
      scene.add(bridge);

      populateWorldSceneryInstanced(scene, game, 9);

      const runner = buildCyberRunner3D(game.primaryColor, game.accentColor, shadowTex);
      runner.group.position.set(0, 0, 2);
      scene.add(runner.group);

      const obsMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(game.accentColor),
        emissive: new THREE.Color(game.accentColor),
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      const barriers: Array<{ mesh: THREE.Mesh; laneX: number; z: number }> = [];
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 0.9), obsMat);
        const lanes = [-3.0, 0, 3.0];
        const lx = lanes[(i + game.index) % 3];
        const bz = -24 - i * 26;
        b.position.set(lx, 0.72, bz);
        b.castShadow = enableShadows;
        scene.add(b);
        barriers.push({ mesh: b, laneX: lx, z: bz });
      }

      let py = 0;
      let vy = 0;
      let laneIdx = 1; // 0, 1, 2 -> -3, 0, 3
      let runnerX = 0;

      onKeyTrigger = (k) => {
        if (k === 'arrowleft' || k === 'a') laneIdx = Math.max(0, laneIdx - 1);
        if (k === 'arrowright' || k === 'd') laneIdx = Math.min(2, laneIdx + 1);
        if ((k === ' ' || k === 'arrowup' || k === 'w') && py <= 0.05) {
          vy = 13.5;
          playSynthTone('jump', mutedRef.current);
        }
      };

      onUpdate = (dt, elapsed) => {
        if (isDead) return;
        bridgeTex.offset.y -= dt * 3.0 * spd;

        if (clickQueue.length > 0 && py <= 0.05) {
          clickQueue.shift();
          vy = 13.5;
          playSynthTone('jump', mutedRef.current);
        } else {
          clickQueue.length = 0;
        }

        const targetX = (laneIdx - 1) * 3.0;
        runnerX = THREE.MathUtils.damp(runnerX, targetX, 22, dt);
        vy -= 32 * dt;
        py = Math.max(0, py + vy * dt);
        if (py === 0) vy = 0;

        runner.group.position.set(runnerX, py, 2);
        const swing = py > 0.05 ? 0.5 : Math.sin(elapsed * 14 * spd) * 0.75;
        runner.legL.rotation.x = swing;
        runner.legR.rotation.x = -swing;
        runner.armL.rotation.x = -swing * 0.8;
        runner.armR.rotation.x = swing * 0.8;

        for (const b of barriers) {
          b.z += 28 * spd * dt;
          if (b.z > 10) {
            b.z = -120 - Math.random() * 25;
            const lanes = [-3.0, 0, 3.0];
            b.laneX = lanes[Math.floor(Math.random() * 3)];
            b.mesh.position.x = b.laneX;
            addScore(15);
          }
          b.mesh.position.z = b.z;
          if (Math.abs(b.z - 2) < 1.1 && Math.abs(b.laneX - runnerX) < 1.35 && py < 1.35) {
            triggerOver();
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 10: BREAKER 3D (Metallic Paddle + 3D Crystal Bricks)
    // =========================================================================
    else if (game.engine === 'breaker') {
      camera.position.set(0, 12.5, 11);
      camera.lookAt(0, 0, -1);

      const boardMat = new THREE.MeshStandardMaterial({
        map: addDisp(createProceduralAlbedoTexture('carbon', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)),
        roughness: 0.45,
        metalness: 0.5,
      });
      const arena = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, 18), boardMat);
      arena.position.set(0, -0.25, -1);
      arena.receiveShadow = enableShadows;
      scene.add(arena);

      const paddle = new THREE.Mesh(
        new THREE.BoxGeometry(3.0, 0.45, 0.7),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(game.primaryColor), metalness: 0.8, roughness: 0.2, clearcoat: 1 })
      );
      paddle.position.set(0, 0.25, 6.5);
      paddle.castShadow = enableShadows;
      scene.add(paddle);

      const ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(game.accentColor), emissiveIntensity: 1.5 })
      );
      ballMesh.position.set(0, 0.35, 3);
      scene.add(ballMesh);

      const bricks: Array<{ mesh: THREE.Mesh; x: number; z: number; alive: boolean }> = [];
      const bGeo = new THREE.BoxGeometry(1.25, 0.55, 0.75);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 9; c++) {
          const m = new THREE.Mesh(
            bGeo,
            new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(r % 2 === 0 ? game.primaryColor : game.accentColor),
              roughness: 0.22,
              metalness: 0.45,
              clearcoat: 0.8,
            })
          );
          const bx = -5.6 + c * 1.4;
          const bz = -7.5 + r * 1.05;
          m.position.set(bx, 0.3, bz);
          m.castShadow = enableShadows;
          scene.add(m);
          bricks.push({ mesh: m, x: bx, z: bz, alive: true });
        }
      }

      let padX = 0;
      let bx = 0;
      let bz = 3;
      let bvx = 6.2 * spd;
      let bvz = -7.4 * spd;

      onUpdate = (dt) => {
        if (isDead) return;
        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        const tx = lr !== 0 ? THREE.MathUtils.clamp(padX + lr * 24 * dt, -5.6, 5.6) : THREE.MathUtils.clamp(pointerNdcX * 6.5, -5.6, 5.6);
        padX = THREE.MathUtils.damp(padX, tx, 24, dt);
        paddle.position.x = padX;

        bx += bvx * dt;
        bz += bvz * dt;
        if (bx < -7.0 || bx > 7.0) {
          bvx *= -1;
          bx = THREE.MathUtils.clamp(bx, -7.0, 7.0);
        }
        if (bz < -9.2) {
          bvz *= -1;
          bz = -9.2;
        }
        if (bz > 6.1 && bz < 6.9 && Math.abs(bx - padX) < 1.75 && bvz > 0) {
          bvz = -Math.abs(bvz);
          bvx = (bx - padX) * 4.5 * spd;
          playSynthTone('hit', mutedRef.current);
        }
        if (bz > 8.6) triggerOver();

        for (const br of bricks) {
          if (br.alive && Math.abs(bx - br.x) < 0.85 && Math.abs(bz - br.z) < 0.65) {
            br.alive = false;
            br.mesh.visible = false;
            bvz *= -1;
            addScore(20);
            playSynthTone('score', mutedRef.current);
            break;
          }
        }
        ballMesh.position.set(bx, 0.35, bz);
      };
    }

    // =========================================================================
    // ENGINE 11: SNAKE 3D (Articulated Cyber Snake + Glowing Energy Apple)
    // =========================================================================
    else if (game.engine === 'snake') {
      camera.position.set(0, 14.5, 11.5);
      camera.lookAt(0, 0, 0);

      const boardMat = new THREE.MeshStandardMaterial({
        map: addDisp(createProceduralAlbedoTexture('carbon', game.primaryColor, game.accentColor, maxAniso, game.worldSeed)),
        roughness: 0.4,
      });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 17), boardMat);
      floor.position.y = -0.25;
      floor.receiveShadow = enableShadows;
      scene.add(floor);

      const gridHelper = new THREE.GridHelper(16, 16, new THREE.Color(game.primaryColor), 0x334155);
      gridHelper.position.y = 0.01;
      scene.add(gridHelper);

      const segGeo = new THREE.BoxGeometry(0.84, 0.65, 0.84);
      const segMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(game.primaryColor), roughness: 0.25, clearcoat: 0.8 });
      const headMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(game.accentColor), roughness: 0.2, clearcoat: 1 });
      const snakeGrp = new THREE.Group();
      scene.add(snakeGrp);

      const apple = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(game.accentColor), emissive: new THREE.Color(game.accentColor), emissiveIntensity: 1.8 })
      );
      scene.add(apple);

      const cells: Array<{ x: number; z: number }> = [
        { x: 0, z: 0 },
        { x: -1, z: 0 },
        { x: -2, z: 0 },
      ];
      let dir = { dx: 1, dz: 0 };
      let food = { x: 4, z: 2 };
      let stepAcc = 0;

      const syncSnakeMeshes = () => {
        while (snakeGrp.children.length > 0) snakeGrp.remove(snakeGrp.children[0]);
        cells.forEach((c, idx) => {
          const m = new THREE.Mesh(segGeo, idx === 0 ? headMat : segMat);
          m.position.set(c.x, 0.34, c.z);
          m.castShadow = enableShadows;
          snakeGrp.add(m);
        });
        apple.position.set(food.x, 0.5, food.z);
      };
      syncSnakeMeshes();

      onKeyTrigger = (k) => {
        if ((k === 'arrowup' || k === 'w') && dir.dz !== 1) dir = { dx: 0, dz: -1 };
        if ((k === 'arrowdown' || k === 's') && dir.dz !== -1) dir = { dx: 0, dz: 1 };
        if ((k === 'arrowleft' || k === 'a') && dir.dx !== 1) dir = { dx: -1, dz: 0 };
        if ((k === 'arrowright' || k === 'd') && dir.dx !== -1) dir = { dx: 1, dz: 0 };
      };

      onUpdate = (dt, elapsed) => {
        if (isDead) return;
        apple.rotation.y = elapsed * 2.5;
        stepAcc += dt * (7.5 * spd);
        if (stepAcc >= 1) {
          stepAcc = 0;
          const nh = { x: cells[0].x + dir.dx, z: cells[0].z + dir.dz };
          if (nh.x < -8 || nh.x > 7 || nh.z < -8 || nh.z > 7 || cells.some((s) => s.x === nh.x && s.z === nh.z)) {
            triggerOver();
            return;
          }
          cells.unshift(nh);
          if (nh.x === food.x && nh.z === food.z) {
            addScore(25);
            playSynthTone('score', mutedRef.current);
            food = { x: Math.floor(Math.random() * 14) - 7, z: Math.floor(Math.random() * 14) - 7 };
          } else {
            cells.pop();
          }
          syncSnakeMeshes();
        }
      };
    }

    // =========================================================================
    // ENGINE 12: MERGE 2048 3D (Elevated PBR Power Cubes)
    // =========================================================================
    else if (game.engine === 'merge2048') {
      camera.position.set(0, 9.2, 6.2);
      camera.lookAt(0, 0, 0);

      const board = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.4, 7.2),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
      );
      board.position.y = -0.22;
      scene.add(board);

      let grid = [
        [2, 0, 2, 0],
        [0, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 2, 0],
      ];
      const cubesGroup = new THREE.Group();
      scene.add(cubesGroup);

      const render2048 = () => {
        while (cubesGroup.children.length > 0) cubesGroup.remove(cubesGroup.children[0]);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const val = grid[r][c];
            const slot = new THREE.Mesh(
              new THREE.BoxGeometry(1.4, 0.06, 1.4),
              new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
            );
            slot.position.set((c - 1.5) * 1.65, 0.02, (r - 1.5) * 1.65);
            cubesGroup.add(slot);
            if (!val) continue;

            const h = 0.35 + Math.log2(val) * 0.14;
            const hue = (Math.log2(val) * 32 + game.index * 19) % 360;
            const col = new THREE.Color(`hsl(${hue}, 78%, 54%)`);
            const block = new THREE.Mesh(
              new THREE.BoxGeometry(1.36, h, 1.36),
              new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.22, metalness: 0.35, clearcoat: 0.85 })
            );
            block.position.set((c - 1.5) * 1.65, h / 2 + 0.05, (r - 1.5) * 1.65);
            cubesGroup.add(block);
          }
        }
      };
      render2048();

      const slideRow = (row: number[]) => {
        const arr = row.filter((v) => v !== 0);
        for (let i = 0; i < arr.length - 1; i++) {
          if (arr[i] === arr[i + 1]) {
            arr[i] *= 2;
            addScore(arr[i]);
            arr[i + 1] = 0;
          }
        }
        const res = arr.filter((v) => v !== 0);
        while (res.length < 4) res.push(0);
        return res;
      };

      onKeyTrigger = (k) => {
        let moved = false;
        const next = grid.map((r) => [...r]);
        if (k === 'arrowleft' || k === 'a') {
          for (let r = 0; r < 4; r++) next[r] = slideRow(next[r]);
        } else if (k === 'arrowright' || k === 'd') {
          for (let r = 0; r < 4; r++) next[r] = slideRow([...next[r]].reverse()).reverse();
        } else if (k === 'arrowup' || k === 'w') {
          for (let c = 0; c < 4; c++) {
            const col = slideRow([next[0][c], next[1][c], next[2][c], next[3][c]]);
            for (let r = 0; r < 4; r++) next[r][c] = col[r];
          }
        } else if (k === 'arrowdown' || k === 's') {
          for (let c = 0; c < 4; c++) {
            const col = slideRow([next[3][c], next[2][c], next[1][c], next[0][c]]).reverse();
            for (let r = 0; r < 4; r++) next[r][c] = col[r];
          }
        } else {
          return;
        }
        moved = JSON.stringify(next) !== JSON.stringify(grid);
        if (moved) {
          grid = next;
          const empty: Array<[number, number]> = [];
          grid.forEach((row, r) => row.forEach((v, c) => v === 0 && empty.push([r, c])));
          if (empty.length > 0) {
            const [er, ec] = empty[Math.floor(Math.random() * empty.length)];
            grid[er][ec] = Math.random() < 0.85 ? 2 : 4;
          }
          playSynthTone('hit', mutedRef.current);
          render2048();
        }
      };
    }

    // =========================================================================
    // ENGINE 13: TETRIS 3D (Beveled 3D Blocks in Industrial Shaft)
    // =========================================================================
    else if (game.engine === 'tetris') {
      camera.position.set(0, 7.5, 16.5);
      camera.lookAt(0, 6.5, 0);

      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(9.4, 15.2, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 })
      );
      shaft.position.set(0, 6.8, -0.75);
      scene.add(shaft);

      const cols = 10;
      const rows = 16;
      const tGrid = Array.from({ length: rows }, () => Array<string>(cols).fill(''));
      const shapes = [
        [[1, 1, 1, 1]],
        [[1, 1], [1, 1]],
        [[0, 1, 0], [1, 1, 1]],
        [[1, 0, 0], [1, 1, 1]],
      ];
      let piece = { m: shapes[0], x: 3, y: 0, c: game.primaryColor };

      const blocksGroup = new THREE.Group();
      scene.add(blocksGroup);
      const cellGeo = new THREE.BoxGeometry(0.76, 0.76, 0.76);

      const renderTetris = () => {
        while (blocksGroup.children.length > 0) blocksGroup.remove(blocksGroup.children[0]);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const colHex = tGrid[r][c];
            if (!colHex) continue;
            const m = new THREE.Mesh(
              cellGeo,
              new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colHex), roughness: 0.25, clearcoat: 0.8 })
            );
            m.position.set((c - 4.5) * 0.84, (rows - 1 - r) * 0.84 + 0.5, 0);
            blocksGroup.add(m);
          }
        }
        piece.m.forEach((row, pr) =>
          row.forEach((v, pc) => {
            if (!v) return;
            const m = new THREE.Mesh(
              cellGeo,
              new THREE.MeshPhysicalMaterial({ color: new THREE.Color(piece.c), roughness: 0.2, clearcoat: 1 })
            );
            m.position.set((piece.x + pc - 4.5) * 0.84, (rows - 1 - (piece.y + pr)) * 0.84 + 0.5, 0);
            blocksGroup.add(m);
          })
        );
      };

      const collides = (m: number[][], ox: number, oy: number) =>
        m.some((row, r) =>
          row.some((v, c) => {
            if (!v) return false;
            const nx = ox + c;
            const ny = oy + r;
            return nx < 0 || nx >= cols || ny >= rows || (ny >= 0 && tGrid[ny][nx] !== '');
          })
        );

      onKeyTrigger = (k) => {
        if (k === 'arrowleft' || k === 'a') {
          if (!collides(piece.m, piece.x - 1, piece.y)) piece.x--;
        } else if (k === 'arrowright' || k === 'd') {
          if (!collides(piece.m, piece.x + 1, piece.y)) piece.x++;
        } else if (k === 'arrowup' || k === 'w') {
          const rot = piece.m[0].map((_, i) => piece.m.map((r) => r[i]).reverse());
          if (!collides(rot, piece.x, piece.y)) piece.m = rot;
        } else if (k === 'arrowdown' || k === 's') {
          if (!collides(piece.m, piece.x, piece.y + 1)) piece.y++;
        }
        renderTetris();
      };

      renderTetris();
      let fallAcc = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        fallAcc += dt * (2.2 * spd);
        if (fallAcc >= 1) {
          fallAcc = 0;
          if (!collides(piece.m, piece.x, piece.y + 1)) {
            piece.y++;
          } else {
            piece.m.forEach((row, r) =>
              row.forEach((v, c) => {
                if (v && piece.y + r >= 0) tGrid[piece.y + r][piece.x + c] = piece.c;
              })
            );
            for (let r = rows - 1; r >= 0; r--) {
              if (tGrid[r].every((cell) => cell !== '')) {
                tGrid.splice(r, 1);
                tGrid.unshift(Array(cols).fill(''));
                addScore(100);
                playSynthTone('score', mutedRef.current);
                r++;
              }
            }
            piece = {
              m: shapes[Math.floor(Math.random() * shapes.length)],
              x: 3,
              y: 0,
              c: Math.random() > 0.5 ? game.primaryColor : game.accentColor,
            };
            if (collides(piece.m, piece.x, piece.y)) triggerOver();
          }
          renderTetris();
        }
      };
    }

    // =========================================================================
    // ENGINE 20: TANKS 3D (Armored Tank Arena + Rotating Turret + Enemy Tanks)
    // =========================================================================
    else if (game.engine === 'tanks3d') {
      camera.position.set(0, 14.5, 13.5);
      camera.lookAt(0, 0, 0);

      const groundMat = new THREE.MeshStandardMaterial({
        map: addDisp(
          createProceduralAlbedoTexture(
            game.weather === 'arctic_mist' ? 'marble' : 'sand',
            game.primaryColor,
            game.accentColor,
            maxAniso,
            game.worldSeed
          )
        ),
        roughness: 0.85,
      });
      const ground = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 24), groundMat);
      ground.position.y = -0.25;
      ground.receiveShadow = enableShadows;
      scene.add(ground);
      populateWorldSceneryInstanced(scene, game, 10);

      const buildTank = (hullColor: string, turretColor: string) => {
        const g = new THREE.Group();
        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.55, 2.0),
          new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hullColor), roughness: 0.35, metalness: 0.65 })
        );
        hull.position.y = 0.4;
        hull.castShadow = enableShadows;
        const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
        const treadL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 2.15), treadMat);
        treadL.position.set(-0.82, 0.25, 0);
        const treadR = treadL.clone();
        treadR.position.x = 0.82;

        const turret = new THREE.Group();
        turret.position.set(0, 0.78, 0);
        const dome = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.42, 1.05),
          new THREE.MeshPhysicalMaterial({ color: new THREE.Color(turretColor), roughness: 0.3, metalness: 0.75 })
        );
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.11, 1.45, 10),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 })
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.02, -0.95);
        turret.add(dome, barrel);
        g.add(hull, treadL, treadR, turret);
        return { g, turret };
      };

      const player = buildTank(game.primaryColor, game.accentColor);
      player.g.position.set(0, 0, 7);
      scene.add(player.g);

      const obstacles: Array<{ x: number; z: number }> = [
        { x: -4.5, z: 0 },
        { x: 4.5, z: 0 },
        { x: 0, z: -3.5 },
        { x: -5, z: -5.5 },
        { x: 5, z: 4.5 },
      ];
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.3 });
      for (const o of obstacles) {
        const cr = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 2.0), crateMat);
        cr.position.set(o.x, 0.75, o.z);
        cr.castShadow = enableShadows;
        scene.add(cr);
      }

      const enemies: Array<{ tank: ReturnType<typeof buildTank>; x: number; z: number; angle: number; cd: number }> = [];
      for (let i = 0; i < 4; i++) {
        const et = buildTank('#ef4444', '#7f1d1d');
        const ex = (i - 1.5) * 4.5;
        const ez = -8.5;
        et.g.position.set(ex, 0, ez);
        scene.add(et.g);
        enemies.push({ tank: et, x: ex, z: ez, angle: Math.PI, cd: 1.5 + i * 0.6 });
      }

      const shellGeo = new THREE.SphereGeometry(0.2, 8, 8);
      const pShellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(game.accentColor) });
      const eShellMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      const shells: Array<{ mesh: THREE.Mesh; vx: number; vz: number; fromPlayer: boolean }> = [];

      let px = 0;
      let pz = 7;
      let pBodyYaw = 0;
      let fireCd = 0;

      onUpdate = (dt) => {
        if (isDead) return;
        const turn = (keys.has('arrowleft') || keys.has('a') ? 1 : 0) - (keys.has('arrowright') || keys.has('d') ? 1 : 0);
        const fwd = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
        pBodyYaw += turn * 2.8 * sensitivityRef.current * dt;
        const nx = THREE.MathUtils.clamp(px - Math.sin(pBodyYaw) * fwd * 7.5 * spd * dt, -10.5, 10.5);
        const nz = THREE.MathUtils.clamp(pz - Math.cos(pBodyYaw) * fwd * 7.5 * spd * dt, -10.5, 10.5);
        if (!obstacles.some((o) => Math.abs(o.x - nx) < 1.8 && Math.abs(o.z - nz) < 1.8)) {
          px = nx;
          pz = nz;
        }
        player.g.position.set(px, 0, pz);
        player.g.rotation.y = pBodyYaw;

        const aimWorldX = pointerNdcX * 11;
        const aimWorldZ = -pointerNdcY * 11;
        const desiredTurretWorldAngle = Math.atan2(px - aimWorldX, pz - aimWorldZ);
        player.turret.rotation.y = desiredTurretWorldAngle - pBodyYaw;

        fireCd -= dt;
        if ((keys.has(' ') || clickQueue.length > 0) && fireCd <= 0) {
          if (clickQueue.length > 0) clickQueue.shift();
          fireCd = 0.34;
          const m = new THREE.Mesh(shellGeo, pShellMat);
          const worldAngle = pBodyYaw + player.turret.rotation.y;
          m.position.set(px - Math.sin(worldAngle) * 1.4, 0.85, pz - Math.cos(worldAngle) * 1.4);
          scene.add(m);
          shells.push({ mesh: m, vx: -Math.sin(worldAngle) * 20, vz: -Math.cos(worldAngle) * 20, fromPlayer: true });
          playSynthTone('shoot', mutedRef.current);
        }

        for (const e of enemies) {
          const ang = Math.atan2(px - e.x, pz - e.z);
          e.angle = ang;
          e.x = THREE.MathUtils.clamp(e.x + Math.sin(ang) * 2.4 * spd * dt, -10.5, 10.5);
          e.z = THREE.MathUtils.clamp(e.z + Math.cos(ang) * 2.4 * spd * dt, -10.5, 10.5);
          e.tank.g.position.set(e.x, 0, e.z);
          e.tank.g.rotation.y = ang + Math.PI;
          e.cd -= dt;
          if (e.cd <= 0) {
            e.cd = 2.1 / spd + Math.random() * 0.9;
            const m = new THREE.Mesh(shellGeo, eShellMat);
            m.position.set(e.x + Math.sin(ang) * 1.5, 0.85, e.z + Math.cos(ang) * 1.5);
            scene.add(m);
            shells.push({ mesh: m, vx: Math.sin(ang) * 13 * spd, vz: Math.cos(ang) * 13 * spd, fromPlayer: false });
          }
        }

        for (let i = shells.length - 1; i >= 0; i--) {
          const s = shells[i];
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.z += s.vz * dt;
          const sx = s.mesh.position.x;
          const sz = s.mesh.position.z;

          const hitWall = Math.abs(sx) > 12 || Math.abs(sz) > 12 || obstacles.some((o) => Math.abs(o.x - sx) < 1.15 && Math.abs(o.z - sz) < 1.15);
          if (hitWall) {
            scene.remove(s.mesh);
            shells.splice(i, 1);
            continue;
          }

          if (s.fromPlayer) {
            let hit = false;
            for (const e of enemies) {
              if (Math.hypot(e.x - sx, e.z - sz) < 1.35) {
                addScore(60);
                playSynthTone('hit', mutedRef.current);
                e.x = (Math.random() - 0.5) * 18;
                e.z = -10;
                e.tank.g.position.set(e.x, 0, e.z);
                hit = true;
                break;
              }
            }
            if (hit) {
              scene.remove(s.mesh);
              shells.splice(i, 1);
            }
          } else if (Math.hypot(px - sx, pz - sz) < 1.2) {
            triggerOver();
            break;
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 21: PARKOUR 3D (Sky Platforms + Double Jump + Floating Gold Coins)
    // =========================================================================
    else if (game.engine === 'parkour3d') {
      camera.position.set(0, 5.2, 11.5);
      camera.lookAt(0, 2.0, -8);

      populateWorldSceneryInstanced(scene, game, 12);

      const runner = buildCyberRunner3D(game.primaryColor, game.accentColor, shadowTex);
      runner.group.position.set(0, 1.0, 2);
      scene.add(runner.group);

      const platMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(game.primaryColor),
        roughness: 0.25,
        metalness: 0.5,
        clearcoat: 0.8,
      });
      const coinMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        metalness: 0.9,
        roughness: 0.15,
      });

      const platforms: Array<{ mesh: THREE.Mesh; coin: THREE.Mesh; x: number; y: number; z: number; w: number; len: number; coinTaken: boolean }> = [];
      for (let i = 0; i < 9; i++) {
        const pw = i === 0 ? 7.5 : 3.2 + (i % 3) * 0.7;
        const plen = i === 0 ? 9 : 6.2;
        const px0 = i === 0 ? 0 : Math.sin(i * 1.35 + game.index) * 3.8;
        const py0 = i === 0 ? 0 : 0.4 + ((i * 2) % 4) * 0.7;
        const pz0 = i === 0 ? 1.5 : -7 - i * 8.5;

        const m = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.7, plen), platMat);
        m.position.set(px0, py0, pz0);
        m.receiveShadow = enableShadows;
        scene.add(m);

        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coinMat);
        c.position.set(px0, py0 + 1.35, pz0);
        c.visible = i > 0;
        scene.add(c);

        platforms.push({ mesh: m, coin: c, x: px0, y: py0, z: pz0, w: pw, len: plen, coinTaken: i === 0 });
      }

      let px = 0;
      let py = 1.0;
      let vy = 0;
      let jumpsLeft = 2;

      const doJump = () => {
        if (jumpsLeft > 0) {
          vy = jumpsLeft === 2 ? 13.8 : 11.8;
          jumpsLeft--;
          playSynthTone('jump', mutedRef.current);
        }
      };

      onKeyTrigger = (k) => {
        if (k === ' ' || k === 'w' || k === 'arrowup') doJump();
      };

      onUpdate = (dt, elapsed) => {
        if (isDead) return;
        if (clickQueue.length > 0) {
          clickQueue.shift();
          doJump();
        }

        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        px = THREE.MathUtils.clamp(px + lr * 10.5 * dt, -7.5, 7.5);
        vy -= 28 * dt;
        const nextY = py + vy * dt;

        let grounded = false;
        for (const p of platforms) {
          p.z += 12.5 * spd * dt;
          p.mesh.position.z = p.z;
          p.coin.position.z = p.z;
          p.coin.rotation.y = elapsed * 3.2;

          if (!p.coinTaken && Math.hypot(p.x - px, p.z - 2) < 1.7 && Math.abs(p.y + 1.35 - py) < 2.2) {
            p.coinTaken = true;
            p.coin.visible = false;
            addScore(35);
            playSynthTone('score', mutedRef.current);
          }

          const topY = p.y + 0.35;
          if (
            vy <= 0 &&
            py >= topY - 0.35 &&
            nextY <= topY + 0.12 &&
            Math.abs(px - p.x) <= p.w * 0.55 &&
            Math.abs(2 - p.z) <= p.len * 0.55
          ) {
            py = topY;
            vy = 0;
            jumpsLeft = 2;
            grounded = true;
          }

          if (p.z > 13) {
            const minZ = Math.min(...platforms.map((pl) => pl.z));
            p.z = minZ - 9.0;
            p.x = (Math.random() - 0.5) * 8.4;
            p.y = Math.random() * 2.4;
            p.coinTaken = false;
            p.coin.visible = true;
            p.mesh.position.set(p.x, p.y, p.z);
            p.coin.position.set(p.x, p.y + 1.35, p.z);
            addScore(10);
          }
        }

        if (!grounded) py = nextY;
        if (py < -8.5) triggerOver();

        runner.group.position.set(px, py, 2);
        const swing = grounded ? Math.sin(elapsed * 13 * spd) * 0.7 : 0.45;
        runner.legL.rotation.x = swing;
        runner.legR.rotation.x = -swing;
        runner.armL.rotation.x = -swing * 0.8;
        runner.armR.rotation.x = swing * 0.8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.45, 10, dt);
        camera.lookAt(px * 0.35, Math.max(0.8, py + 0.8), -10);
      };
    }

    // =========================================================================
    // ENGINE 22: FRUIT SLICER 3D (Flying Neon Fruits & Bombs)
    // =========================================================================
    else if (game.engine === 'fruit3d') {
      camera.position.set(0, 4.5, 13.5);
      camera.lookAt(0, 4.2, 0);
      populateWorldSceneryInstanced(scene, game, 8);

      const fruitColors = ['#ef4444', '#facc15', '#22c55e', '#f97316', '#ec4899'];
      const items: Array<{
        mesh: THREE.Mesh;
        vx: number;
        vy: number;
        isBomb: boolean;
        rx: number;
        ry: number;
      }> = [];

      const spawnFruit = () => {
        const isBomb = Math.random() < 0.18;
        const geo = isBomb ? new THREE.IcosahedronGeometry(0.72, 0) : new THREE.SphereGeometry(0.75, 14, 14);
        const mat = isBomb
          ? new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xdc2626, emissiveIntensity: 0.7, metalness: 0.8 })
          : new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(fruitColors[Math.floor(Math.random() * fruitColors.length)]),
              roughness: 0.25,
              clearcoat: 0.9,
            });
        const m = new THREE.Mesh(geo, mat);
        const sx = (Math.random() - 0.5) * 9.5;
        m.position.set(sx, -1.5, (Math.random() - 0.5) * 1.5);
        m.userData = { itemIdx: items.length };
        scene.add(m);
        items.push({
          mesh: m,
          vx: -sx * 0.32 + (Math.random() - 0.5) * 2.2,
          vy: (12.5 + Math.random() * 3.8) * Math.min(1.2, spd),
          isBomb,
          rx: 1.5 + Math.random() * 3,
          ry: 1.5 + Math.random() * 3,
        });
      };

      for (let i = 0; i < 3; i++) spawnFruit();
      let spawnTimer = 0.9;

      onUpdate = (dt) => {
        if (isDead) return;
        spawnTimer -= dt * spd;
        if (spawnTimer <= 0 && items.length < 9) {
          spawnFruit();
          spawnTimer = 0.65 + Math.random() * 0.55;
        }

        if (clickQueue.length > 0) {
          const clk = clickQueue.shift()!;
          _pointerNdc.set(clk.nx, clk.ny);
          _raycaster.setFromCamera(_pointerNdc, camera);
          const hits = _raycaster.intersectObjects(items.map((it) => it.mesh), false);
          if (hits.length > 0) {
            const hitMesh = hits[0].object as THREE.Mesh;
            const foundIdx = items.findIndex((it) => it.mesh === hitMesh);
            if (foundIdx >= 0) {
              const target = items[foundIdx];
              scene.remove(target.mesh);
              items.splice(foundIdx, 1);
              if (target.isBomb) {
                triggerOver();
                return;
              }
              addScore(30);
              playSynthTone('score', mutedRef.current);
            }
          }
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.vy -= 14.5 * dt;
          it.mesh.position.x += it.vx * dt;
          it.mesh.position.y += it.vy * dt;
          it.mesh.rotation.x += it.rx * dt;
          it.mesh.rotation.y += it.ry * dt;
          if (it.mesh.position.y < -4) {
            scene.remove(it.mesh);
            items.splice(i, 1);
          }
        }
      };
    }

    // =========================================================================
    // ENGINE 23: MAZE 3D (Rolling Metal Orb + Labyrinth Walls + Glowing Gems)
    // =========================================================================
    else if (game.engine === 'maze3d') {
      camera.position.set(0, 15.5, 9.5);
      camera.lookAt(0, 0, 0);

      const layout = [
        [1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 1, 0, 0, 0, 1],
        [1, 0, 1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 0, 0, 1, 0, 1],
        [1, 0, 0, 0, 1, 0, 0, 0, 1],
        [1, 1, 1, 0, 1, 1, 1, 0, 1],
        [1, 0, 0, 0, 0, 0, 1, 0, 1],
        [1, 0, 1, 1, 1, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1],
      ];

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.4, 16),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
      );
      floor.position.y = -0.22;
      scene.add(floor);

      const wallMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(game.primaryColor),
        roughness: 0.35,
        metalness: 0.45,
      });
      const wallBoxes: Array<{ x: number; z: number }> = [];
      const gems: Array<{ mesh: THREE.Mesh; x: number; z: number; collected: boolean }> = [];
      const gemMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(game.accentColor),
        emissive: new THREE.Color(game.accentColor),
        emissiveIntensity: 1.4,
      });

      const cell = 1.6;
      layout.forEach((row, r) =>
        row.forEach((val, c) => {
          const wx = (c - 4) * cell;
          const wz = (r - 4) * cell;
          if (val === 1) {
            const w = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.94, 1.15, cell * 0.94), wallMat);
            w.position.set(wx, 0.55, wz);
            w.castShadow = enableShadows;
            scene.add(w);
            wallBoxes.push({ x: wx, z: wz });
          } else if (!(r === 1 && c === 1) && (r + c) % 2 === 0) {
            const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gemMat);
            gm.position.set(wx, 0.45, wz);
            scene.add(gm);
            gems.push({ mesh: gm, x: wx, z: wz, collected: false });
          }
        })
      );

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 18, 18),
        new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, metalness: 0.9, roughness: 0.12, clearcoat: 1 })
      );
      let ox = -3 * cell;
      let oz = -3 * cell;
      orb.position.set(ox, 0.44, oz);
      scene.add(orb);

      onUpdate = (dt, elapsed) => {
        if (isDead) return;
        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        const ud = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);

        const tryX = ox + lr * 6.5 * spd * dt;
        if (!wallBoxes.some((w) => Math.abs(w.x - tryX) < cell * 0.68 && Math.abs(w.z - oz) < cell * 0.68)) {
          ox = tryX;
        }
        const tryZ = oz + ud * 6.5 * spd * dt;
        if (!wallBoxes.some((w) => Math.abs(w.x - ox) < cell * 0.68 && Math.abs(w.z - tryZ) < cell * 0.68)) {
          oz = tryZ;
        }
        orb.position.set(ox, 0.44, oz);
        orb.rotation.z -= lr * dt * 6;
        orb.rotation.x += ud * dt * 6;

        let remaining = 0;
        for (const gm of gems) {
          if (gm.collected) continue;
          gm.mesh.rotation.y = elapsed * 2.8;
          if (Math.hypot(gm.x - ox, gm.z - oz) < 0.72) {
            gm.collected = true;
            gm.mesh.visible = false;
            addScore(40);
            playSynthTone('score', mutedRef.current);
          } else {
            remaining++;
          }
        }
        if (remaining === 0) {
          for (const gm of gems) {
            gm.collected = false;
            gm.mesh.visible = true;
          }
          addScore(150);
        }
      };
    }

    // =========================================================================
    // ENGINE 24: PONG 3D (Neon Cyber Air-Hockey / Pong Duel)
    // =========================================================================
    else if (game.engine === 'pong3d') {
      camera.position.set(0, 12.2, 13.5);
      camera.lookAt(0, 0, -0.5);

      const table = new THREE.Mesh(
        new THREE.BoxGeometry(12, 0.4, 18),
        new THREE.MeshStandardMaterial({ color: 0x090f24, roughness: 0.35, metalness: 0.5 })
      );
      table.position.y = -0.25;
      scene.add(table);

      const railMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(game.primaryColor), emissive: new THREE.Color(game.primaryColor), emissiveIntensity: 0.4 });
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 18), railMat);
      railL.position.set(-6.05, 0.25, 0);
      const railR = railL.clone();
      railR.position.x = 6.05;
      scene.add(railL, railR);

      const pPaddle = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.48, 0.55),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(game.primaryColor), clearcoat: 1, roughness: 0.2 })
      );
      pPaddle.position.set(0, 0.26, 7.8);
      const aiPaddle = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.48, 0.55),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(game.accentColor), clearcoat: 1, roughness: 0.2 })
      );
      aiPaddle.position.set(0, 0.26, -7.8);
      scene.add(pPaddle, aiPaddle);

      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(game.accentColor), emissiveIntensity: 1.5 })
      );
      scene.add(ball);

      let px = 0;
      let aix = 0;
      let bx = 0;
      let bz = 0;
      let bvx = 5.6 * spd;
      let bvz = 8.4 * spd;

      onUpdate = (dt) => {
        if (isDead) return;
        const lr = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
        const tx = lr !== 0 ? THREE.MathUtils.clamp(px + lr * 18 * dt, -4.5, 4.5) : THREE.MathUtils.clamp(pointerNdcX * 5.2, -4.5, 4.5);
        px = THREE.MathUtils.damp(px, tx, 24, dt);
        pPaddle.position.x = px;

        aix = THREE.MathUtils.damp(aix, THREE.MathUtils.clamp(bx, -4.5, 4.5), 7.5 * spd, dt);
        aiPaddle.position.x = aix;

        bx += bvx * dt;
        bz += bvz * dt;
        if (bx < -5.5 || bx > 5.5) {
          bvx *= -1;
          bx = THREE.MathUtils.clamp(bx, -5.5, 5.5);
          playSynthTone('hit', mutedRef.current);
        }
        if (bz > 7.3 && bz < 8.1 && Math.abs(bx - px) < 1.65 && bvz > 0) {
          bvz = -Math.abs(bvz) * 1.03;
          bvx = (bx - px) * 4.8 * spd;
          addScore(15);
          playSynthTone('score', mutedRef.current);
        }
        if (bz < -7.3 && bz > -8.1 && Math.abs(bx - aix) < 1.65 && bvz < 0) {
          bvz = Math.abs(bvz) * 1.02;
          bvx = (bx - aix) * 4.2 * spd;
          playSynthTone('hit', mutedRef.current);
        }
        if (bz < -9.2) {
          addScore(80);
          playSynthTone('score', mutedRef.current);
          bx = 0;
          bz = 0;
          bvz = 8.4 * spd;
        } else if (bz > 9.2) {
          triggerOver();
        }
        ball.position.set(bx, 0.36, bz);
      };
    }

    // =========================================================================
    // ENGINE 14: MEMORY 3D (Flipping 3D Metallic Chests + Inner Colored Gems)
    // =========================================================================
    else {
      camera.position.set(0, 9.8, 7.2);
      camera.lookAt(0, 0, 0);

      const board = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.35, 9.6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 })
      );
      board.position.y = -0.2;
      scene.add(board);

      const gemColors = [
        '#ef4444', '#38bdf8', '#10b981', '#facc15',
        '#a855f7', '#fb7185', '#22d3ee', '#f97316',
      ];
      const deckColors = [...gemColors, ...gemColors].sort(() => Math.random() - 0.5);
      const cards: Array<{
        grp: THREE.Group;
        col: string;
        flipped: boolean;
        matched: boolean;
        targetRotX: number;
      }> = [];

      const tileGeo = new THREE.BoxGeometry(1.75, 0.22, 1.75);
      const backMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(game.primaryColor), metalness: 0.65, roughness: 0.3 });

      for (let i = 0; i < 16; i++) {
        const grp = new THREE.Group();
        const r = Math.floor(i / 4);
        const c = i % 4;
        grp.position.set((c - 1.5) * 2.1, 0.2, (r - 1.5) * 2.1);

        const slab = new THREE.Mesh(tileGeo, backMat);
        slab.castShadow = enableShadows;
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42, 0),
          new THREE.MeshPhysicalMaterial({ color: new THREE.Color(deckColors[i]), roughness: 0.1, clearcoat: 1 })
        );
        gem.position.y = -0.32; // revealed when flipped upside-down!
        grp.add(slab, gem);
        grp.userData = { cardIdx: i };
        scene.add(grp);
        cards.push({ grp, col: deckColors[i], flipped: false, matched: false, targetRotX: 0 });
      }

      let picked: number[] = [];
      let lock = false;

      onUpdate = (dt) => {
        cards.forEach((card) => {
          card.grp.rotation.x = THREE.MathUtils.damp(card.grp.rotation.x, card.targetRotX, 22, dt);
        });

        if (lock || clickQueue.length === 0) return;
        const clk = clickQueue.shift()!;
        _pointerNdc.set(clk.nx, clk.ny);
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(cards.map((c) => c.grp), true);
        if (hits.length === 0) return;
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.cardIdx === undefined) obj = obj.parent;
        if (!obj) return;
        const idx = obj.userData.cardIdx as number;
        const card = cards[idx];
        if (card.flipped || card.matched) return;

        card.flipped = true;
        card.targetRotX = Math.PI;
        picked.push(idx);
        playSynthTone('hit', mutedRef.current);

        if (picked.length === 2) {
          const [a, b] = picked;
          if (cards[a].col === cards[b].col) {
            cards[a].matched = true;
            cards[b].matched = true;
            addScore(50);
            playSynthTone('score', mutedRef.current);
            picked = [];
          } else {
            lock = true;
            setTimeout(() => {
              cards[a].flipped = false;
              cards[a].targetRotX = 0;
              cards[b].flipped = false;
              cards[b].targetRotX = 0;
              picked = [];
              lock = false;
            }, 650);
          }
        }
      };
    }

    // Event Listeners
    const onPointerMove = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      if (!r.width || !r.height) return;
      pointerNdcX = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointerNdcY = -((e.clientY - r.top) / r.height) * 2 + 1;
    };
    const onPointerDown = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
      pointerNdcX = nx;
      pointerNdcY = ny;
      clickQueue.push({ nx, ny });
    };
    const PHYSICAL_KEY_MAP: Record<string, string> = {
      KeyW: 'w',
      KeyA: 'a',
      KeyS: 's',
      KeyD: 'd',
      KeyQ: 'q',
      KeyE: 'e',
      Space: ' ',
      ArrowUp: 'arrowup',
      ArrowDown: 'arrowdown',
      ArrowLeft: 'arrowleft',
      ArrowRight: 'arrowright',
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mapped = PHYSICAL_KEY_MAP[e.code];
      keys.add(k);
      if (mapped) keys.add(mapped);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(mapped || k)) {
        e.preventDefault();
      }
      onKeyTrigger(mapped || k);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
      const mapped = PHYSICAL_KEY_MAP[e.code];
      if (mapped) keys.delete(mapped);
    };
    const onWindowBlur = () => {
      keys.clear();
      virtualKeysRef.current.clear();
    };
    const onResize = () => {
      const r = container.getBoundingClientRect();
      const nw = Math.max(320, Math.floor(r.width));
      const nh = Math.max(240, Math.floor(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('resize', onResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObs?.observe(container);

    // Main Three.js Render Loop (instant frame 1 with clean rAF pacing using THREE.Timer)
    const timer = new THREE.Timer();
    timer.connect(document);
    let frameId = 0;
    let disposed = false;
    let fpsFrames = 0;
    let fpsTimer = performance.now();
    let lastSoftTick = 0;
    const prevVirtualHeld = new Set<string>();
    const prevGamepadHeld = new Set<string>();
    let prevGpAction = false;

    function tick(nowTs?: number) {
      if (disposed) return;
      if (isSoftwareGl && typeof nowTs === 'number' && nowTs - lastSoftTick < 32) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      if (typeof nowTs === 'number') lastSoftTick = nowTs;

      // Sync On-Screen Virtual Pad keys
      prevVirtualHeld.forEach((vk) => {
        if (!virtualKeysRef.current.has(vk)) {
          keys.delete(vk);
          prevVirtualHeld.delete(vk);
        }
      });
      virtualKeysRef.current.forEach((vk) => {
        keys.add(vk);
        prevVirtualHeld.add(vk);
      });
      while (virtualTriggersRef.current.length > 0) {
        const trig = virtualTriggersRef.current.shift()!;
        if (trig === '__click__') clickQueue.push({ nx: pointerNdcX, ny: pointerNdcY });
        else onKeyTrigger(trig);
      }

      // Poll Physical Gamepad (Xbox / PlayStation / USB Controller)
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = pads && Array.from(pads).find((p) => p && p.connected);
        const nextGpKeys = new Set<string>();
        let gpAction = false;
        if (gp) {
          const ax0 = gp.axes[0] || 0;
          const ax1 = gp.axes[1] || 0;
          if (ax0 < -0.28 || gp.buttons[14]?.pressed) { nextGpKeys.add('a'); nextGpKeys.add('arrowleft'); }
          if (ax0 > 0.28 || gp.buttons[15]?.pressed) { nextGpKeys.add('d'); nextGpKeys.add('arrowright'); }
          if (ax1 < -0.28 || gp.buttons[12]?.pressed) { nextGpKeys.add('w'); nextGpKeys.add('arrowup'); }
          if (ax1 > 0.28 || gp.buttons[13]?.pressed) { nextGpKeys.add('s'); nextGpKeys.add('arrowdown'); }
          const rx = gp.axes[2] || 0;
          const ry = gp.axes[3] || 0;
          if (Math.abs(rx) > 0.16) pointerNdcX = THREE.MathUtils.clamp(rx, -1, 1);
          if (Math.abs(ry) > 0.16) pointerNdcY = THREE.MathUtils.clamp(-ry, -1, 1);
          gpAction = Boolean(gp.buttons[0]?.pressed || gp.buttons[7]?.pressed);
          if (gpAction) nextGpKeys.add(' ');
          if (gpAction && !prevGpAction) {
            onKeyTrigger(' ');
            clickQueue.push({ nx: pointerNdcX, ny: pointerNdcY });
          }
        }
        prevGamepadHeld.forEach((gk) => {
          if (!nextGpKeys.has(gk)) {
            keys.delete(gk);
            prevGamepadHeld.delete(gk);
          }
        });
        nextGpKeys.forEach((gk) => {
          if (!prevGamepadHeld.has(gk)) {
            if (gk === 'arrowup' || gk === 'arrowdown' || gk === 'arrowleft' || gk === 'arrowright') {
              onKeyTrigger(gk);
            }
          }
          keys.add(gk);
          prevGamepadHeld.add(gk);
        });
        prevGpAction = gpAction;
      } catch {}

      timer.update();
      const dt = Math.min(0.14, timer.getDelta());
      const elapsed = timer.getElapsed();
      if (!pausedRef.current) {
        onUpdate(dt, elapsed);
      }
      const glCtx = renderer.getContext();
      if (glCtx && !glCtx.isContextLost()) {
        renderer.render(scene, camera);
      }

      fpsFrames++;
      const now = performance.now();
      if (now - fpsTimer >= 600) {
        setFpsDisplay(Math.round((fpsFrames * 1000) / (now - fpsTimer)));
        fpsFrames = 0;
        fpsTimer = now;
      }

      frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      timer.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      resizeObs?.disconnect();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      scene.environment = null;
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      try {
        if (!renderer.getContext()?.isContextLost()) {
          renderer.forceContextLoss();
        }
      } catch {}
      renderer.domElement.width = 0;
      renderer.domElement.height = 0;
      container.innerHTML = '';
    };
  }, [game, quality, isSoftwareGl, runSeed]);

  return (
    <div dir={dir} className="flex-1 flex flex-col relative overflow-hidden bg-[#060914] text-slate-100 select-none">
      {/* Top Minimal HUD */}
      <div className="px-4 py-2.5 bg-[#0c1122] border-b border-white/10 flex items-center justify-between flex-wrap gap-3 shrink-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <ArrowRight className={`w-3.5 h-3.5 ${!isAr ? 'rotate-180' : ''}`} />
            <span>{isAr ? 'مكتبة الألعاب 3D' : '3D Games Library'}</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold truncate">{isAr ? game.title : game.titleEn}</h2>
            <p className="text-[11px] text-slate-400 truncate">
              #{game.index} · {isAr ? game.worldLabel : game.worldLabelEn} · {game.realism === 'realistic' ? (isAr ? '3D واقعي' : '3D Realistic') : (isAr ? '3D أركيد' : '3D Arcade')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
          <div>
            <span className="text-slate-400">{isAr ? 'النقاط: ' : 'Score: '}</span>
            <span className="text-sky-400 font-bold">{score}</span>
          </div>
          <div className="flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-amber-300 font-bold">{bestScore}</span>
          </div>
          <div className="text-emerald-400 font-bold" dir="ltr">
            {fpsDisplay} FPS
          </div>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-sans font-bold whitespace-nowrap"
              title={isFullscreen ? (isAr ? 'تصغير الشاشة' : 'Exit Fullscreen') : (isAr ? 'تكبير الشاشة بالكامل' : 'Enter Fullscreen')}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تصغير' : 'Exit'}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تكبير الشاشة' : 'Fullscreen'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Unobstructed 3D WebGL Viewport Container */}
      <div className="flex-1 relative w-full h-full min-h-[380px] overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {(game.engine === 'shooter3d' ||
          game.engine === 'defense' ||
          game.engine === 'tanks3d' ||
          game.engine === 'archery') &&
          !paused &&
          !gameOver && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              <div className="relative w-7 h-7 flex items-center justify-center opacity-75">
                <span className="absolute w-5 h-[1.5px] bg-sky-300/90" />
                <span className="absolute h-5 w-[1.5px] bg-sky-300/90" />
                <span className="w-2 h-2 rounded-full border border-amber-300/95" />
              </div>
            </div>
          )}

        {webglLost && (
          <div className="absolute inset-0 bg-[#0b1022] flex flex-col items-center justify-center p-6 text-center space-y-3 z-20">
            <Cpu className="w-8 h-8 text-amber-400" />
            <div className="text-sm font-bold">
              {isAr ? 'تعذر تشغيل WebGL في هذه الجلسة' : 'WebGL failed to initialize in this session'}
            </div>
            <button
              type="button"
              onClick={restartGame}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
            >
              {isAr ? 'إعادة التهيئة' : 'Reinitialize'}
            </button>
          </div>
        )}

        {(paused || gameOver) && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-3 z-20 p-4 text-center">
            <h3 className="text-xl font-extrabold text-white">
              {gameOver
                ? isAr
                  ? 'انتهت الجولة 3D'
                  : '3D Round Complete'
                : isAr
                ? 'اللعبة متوقفة مؤقتاً'
                : 'Game Paused'}
            </h3>
            <p className="text-sm text-sky-300 font-mono">
              {isAr ? `النتيجة: ${score}` : `Score: ${score}`}
            </p>
            <div className="flex items-center gap-2">
              {!gameOver && (
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  {isAr ? 'استئناف اللعب' : 'Resume Game'}
                </button>
              )}
              <button
                type="button"
                onClick={restartGame}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
              >
                {isAr ? 'لعب مرة أخرى' : 'Play Again'}
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Unified Bottom Control Dock */}
        <div
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(860px,95%)] transition-transform duration-150 ${
            dockCollapsed ? 'translate-y-[calc(100%-28px)]' : 'translate-y-0'
          }`}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="px-3 py-1 rounded-t-lg bg-[#0d1328]/95 border border-b-0 border-white/15 text-[11px] font-semibold text-slate-300 flex items-center gap-1"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? (isAr ? 'إظهار شريط التحكم' : 'Show Controls') : (isAr ? 'إخفاء الشريط' : 'Hide Bar')}</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#0d1328]/95 border border-white/15 px-3 py-2 flex items-center justify-between flex-wrap gap-2 text-xs shadow-2xl">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">{isAr ? 'الأداء:' : 'Quality:'}</span>
              {(
                [
                  { id: 'potato', label: isAr ? 'بطاطا فائق السرعة' : 'Ultra Lite' },
                  { id: 'balanced', label: isAr ? 'متوازن' : 'Balanced' },
                  { id: 'unreal', label: 'Unreal 3D' },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQuality(q.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    quality === q.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-slate-300 truncate max-w-xs hidden lg:block">
              {isAr ? CONTROL_HINTS_AR[game.engine] : CONTROL_HINTS_EN[game.engine]}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-400 hidden sm:inline">{isAr ? 'الدوران:' : 'Turn:'}</span>
              {(
                [
                  { v: 1, label: isAr ? 'عادي' : 'Normal' },
                  { v: 1.6, label: isAr ? 'سريع' : 'Fast' },
                  { v: 2.3, label: isAr ? 'فائق' : 'Turbo' },
                ] as const
              ).map((s) => (
                <button
                  key={s.v}
                  type="button"
                  onClick={() => setSensitivity(s.v)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    sensitivity === s.v
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTouchControls((v) => !v)}
                className={`p-1.5 rounded-lg transition-colors ${
                  showTouchControls ? 'bg-sky-600 text-white' : 'bg-white/10 hover:bg-white/20 text-slate-300'
                }`}
                title={isAr ? 'إظهار/إخفاء أزرار التحكم على الشاشة' : 'Toggle On-Screen Touch Controls'}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                title={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute Audio') : (isAr ? 'كتم الصوت' : 'Mute Audio')}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 flex items-center gap-1 text-[11px] font-bold"
              >
                {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                <span>{paused ? (isAr ? 'استئناف' : 'Resume') : (isAr ? 'إيقاف' : 'Pause')}</span>
              </button>
              <button
                type="button"
                onClick={restartGame}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 text-[11px] font-bold"
              >
                <RotateCw className="w-3 h-3" />
                <span>{isAr ? 'إعادة' : 'Restart'}</span>
              </button>
            </div>
          </div>
        </div>

        {showTouchControls && !paused && !gameOver && (
          <div className="pointer-events-none absolute inset-x-4 bottom-20 z-20 flex items-end justify-between">
            <div className="pointer-events-auto grid grid-cols-3 gap-1.5 w-32 h-32 p-1.5 rounded-2xl bg-[#0d1328]/80 border border-white/15">
              <div />
              <button
                type="button"
                onPointerDown={() => { pressVirtualKey('w'); pressVirtualKey('arrowup'); }}
                onPointerUp={() => { releaseVirtualKey('w'); releaseVirtualKey('arrowup'); }}
                onPointerLeave={() => { releaseVirtualKey('w'); releaseVirtualKey('arrowup'); }}
                className="rounded-lg bg-white/15 active:bg-sky-500 text-white font-bold text-sm flex items-center justify-center"
              >
                ↑
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => { pressVirtualKey('a'); pressVirtualKey('arrowleft'); }}
                onPointerUp={() => { releaseVirtualKey('a'); releaseVirtualKey('arrowleft'); }}
                onPointerLeave={() => { releaseVirtualKey('a'); releaseVirtualKey('arrowleft'); }}
                className="rounded-lg bg-white/15 active:bg-sky-500 text-white font-bold text-sm flex items-center justify-center"
              >
                ←
              </button>
              <button
                type="button"
                onPointerDown={() => { pressVirtualKey('s'); pressVirtualKey('arrowdown'); }}
                onPointerUp={() => { releaseVirtualKey('s'); releaseVirtualKey('arrowdown'); }}
                onPointerLeave={() => { releaseVirtualKey('s'); releaseVirtualKey('arrowdown'); }}
                className="rounded-lg bg-white/15 active:bg-sky-500 text-white font-bold text-sm flex items-center justify-center"
              >
                ↓
              </button>
              <button
                type="button"
                onPointerDown={() => { pressVirtualKey('d'); pressVirtualKey('arrowright'); }}
                onPointerUp={() => { releaseVirtualKey('d'); releaseVirtualKey('arrowright'); }}
                onPointerLeave={() => { releaseVirtualKey('d'); releaseVirtualKey('arrowright'); }}
                className="rounded-lg bg-white/15 active:bg-sky-500 text-white font-bold text-sm flex items-center justify-center"
              >
                →
              </button>
            </div>
            <button
              type="button"
              onPointerDown={() => pressVirtualKey(' ', true)}
              onPointerUp={() => releaseVirtualKey(' ')}
              onPointerLeave={() => releaseVirtualKey(' ')}
              className="pointer-events-auto w-20 h-20 rounded-full bg-sky-600/85 active:bg-sky-500 border-2 border-white/25 text-white font-extrabold text-xs shadow-xl flex items-center justify-center"
            >
              {isAr ? 'تنفيذ / قفز' : 'Action / Jump'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
