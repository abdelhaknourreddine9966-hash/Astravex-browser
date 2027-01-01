import * as THREE from 'three';

export type QualityTier = 'potato' | 'balanced' | 'unreal';

let _cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (_cachedSoftwareGl !== null) return _cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl =
      (canvas.getContext('webgl2', { powerPreference: 'default' }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { powerPreference: 'default' }) as WebGLRenderingContext | null);
    if (!gl) {
      canvas.width = 0;
      canvas.height = 0;
      _cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {}
    canvas.width = 0;
    canvas.height = 0;
    _cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return _cachedSoftwareGl;
  } catch {
    _cachedSoftwareGl = true;
    return true;
  }
}

export function getRecommendedQualityTier(isSoftwareGl: boolean): QualityTier {
  if (isSoftwareGl) return 'potato';
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const mem = typeof navigator !== 'undefined' ? (navigator as any).deviceMemory || 4 : 4;
  if (cores <= 2 || mem <= 2) return 'potato';
  if (cores >= 8 && mem >= 8) return 'unreal';
  return 'balanced';
}

export function setupStudioEnvironment(
  _renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture {
  // Ultra-fast <1ms equirectangular reflection texture (zero synchronous PMREM GPU stall)
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 32);
  grad.addColorStop(0, '#dbeafe');
  grad.addColorStop(0.45, '#64748b');
  grad.addColorStop(0.55, '#1e293b');
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 32);
  ctx.fillStyle = 'rgba(255,250,235,0.85)';
  ctx.fillRect(10, 4, 14, 6);
  ctx.fillStyle = 'rgba(56,189,248,0.55)';
  ctx.fillRect(42, 6, 12, 5);

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  envTex.needsUpdate = true;
  scene.environment = envTex;
  return envTex;
}

export function createSkyGradientTexture(
  skyTop: string,
  skyBottom: string,
  accentColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, skyTop);
  grad.addColorStop(0.65, skyBottom);
  grad.addColorStop(1, accentColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 128);

  const glow = ctx.createRadialGradient(16, 92, 2, 16, 92, 28);
  glow.addColorStop(0, 'rgba(255,245,220,0.32)');
  glow.addColorStop(1, 'rgba(255,245,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 60, 32, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export type ProceduralTexKind =
  | 'asphalt'
  | 'turf'
  | 'wood'
  | 'marble'
  | 'metal'
  | 'sand'
  | 'felt'
  | 'carbon';

export function createProceduralAlbedoTexture(
  kind: ProceduralTexKind,
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number,
  seed: number
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'asphalt') {
    ctx.fillStyle = '#191d26';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 360; i++) {
      const x = (i * 73 + seed) % size;
      const y = (i * 137 + seed * 3) % size;
      const v = 26 + ((i + seed) % 28);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(5, 0, 3, size);
    ctx.fillRect(size - 8, 0, 3, size);
    ctx.fillStyle = accentHex;
    for (let y = 6; y < size; y += 32) {
      ctx.fillRect(size * 0.33 - 1, y, 2, 17);
      ctx.fillRect(size * 0.67 - 1, y, 2, 17);
    }
  } else if (kind === 'turf') {
    ctx.fillStyle = '#0d4a26';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle = (y / 16) % 2 === 0 ? '#116032' : '#0b4d27';
      ctx.fillRect(0, y, size, 16);
    }
    for (let i = 0; i < 240; i++) {
      const x = (i * 97 + seed) % size;
      const y = (i * 53 + seed) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#5a361b';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      const shade = 65 + Math.floor(Math.sin((y + (seed % 20)) * 0.25) * 18);
      ctx.fillStyle = `rgb(${shade + 25}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.42)})`;
      ctx.fillRect(0, y, size, 4);
    }
  } else if (kind === 'marble') {
    ctx.fillStyle = '#d8dee9';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(71,85,105,0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (i * 19 + seed) % size);
      ctx.bezierCurveTo(42, (i * 31) % size, 85, (i * 23) % size, size, (i * 49) % size);
      ctx.stroke();
    }
  } else if (kind === 'felt') {
    ctx.fillStyle = '#0b522c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = (i * 67 + seed) % size;
      const y = (i * 113 + seed) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'carbon') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? '#1f2937' : '#0b0f19';
        ctx.fillRect(x, y, 7, 7);
      }
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      const v = Math.floor(Math.sin(y * 0.35) * 14);
      ctx.fillStyle = `rgb(${145 + v}, ${96 + Math.floor(v * 0.7)}, ${52 + Math.floor(v * 0.4)})`;
      ctx.fillRect(0, y, size, 4);
    }
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = primaryHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.strokeRect(size / 2, 0, 1, size);
    ctx.strokeRect(0, size / 2, size, 1);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createMicroBumpTexture(seed: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 240; i++) {
    const x = (i * 59 + seed) % size;
    const y = (i * 101 + seed) % size;
    const g = 90 + ((i * 17 + seed) % 85);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
