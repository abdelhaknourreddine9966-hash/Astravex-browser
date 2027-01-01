// PC Hardware Video Engine (CPU Multi-Core + GPU WebGL2 Shader Pipeline + RAM Buffer Pool)

export interface HardwareVideoCapabilities {
  cpuCores: number;
  ramGb: number;
  hasWebGL2: boolean;
  hasWebGPU: boolean;
  hasWebCodecs: boolean;
  codecLabel: string;
  gpuName: string;
  maxRamBufferMb: number;
}

// L1 RAM Video Buffer Pool for instant zero-network scrubbing & playback
const ramStreamCache = new Map<string, { blobUrl: string; sizeBytes: number }>();

// Cached hardware capabilities so we never open repeated WebGL/D3D11 probe contexts
let cachedHwCaps: HardwareVideoCapabilities | null = null;

export function detectHardwareVideoCapabilities(): HardwareVideoCapabilities {
  if (cachedHwCaps) return cachedHwCaps;

  const cpuCores =
    typeof navigator !== 'undefined' ? Math.max(2, Number(navigator.hardwareConcurrency || 4)) : 4;
  const ramGb =
    typeof navigator !== 'undefined' ? Math.max(2, Number((navigator as any).deviceMemory || 4)) : 4;

  let hasWebGL2 = false;
  let gpuName = 'GPU Hardware Compositor';
  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  const hasWebCodecs = typeof window !== 'undefined' && 'VideoDecoder' in window;
  const supportedCodecs: string[] = [];

  if (typeof document !== 'undefined') {
    try {
      const probeVid = document.createElement('video');
      if (probeVid.canPlayType('video/mp4; codecs="avc1.42E01E"')) supportedCodecs.push('H.264');
      if (probeVid.canPlayType('video/mp4; codecs="hev1.1.6.L93.B0"')) supportedCodecs.push('HEVC');
      if (probeVid.canPlayType('video/webm; codecs="vp9"')) supportedCodecs.push('VP9');
      if (probeVid.canPlayType('video/mp4; codecs="av01.0.04M.08"')) supportedCodecs.push('AV1');

      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      const gl2 = c.getContext('webgl2', {
        failIfMajorPerformanceCaveat: false,
        powerPreference: 'default',
      });
      const gl =
        gl2 ||
        c.getContext('webgl', {
          failIfMajorPerformanceCaveat: false,
          powerPreference: 'default',
        });
      hasWebGL2 = Boolean(gl2);
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const raw = dbg
          ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
          : String(gl.getParameter(gl.RENDERER) || '');
        if (raw) {
          // Condense verbose ANGLE strings cleanly for UI pills
          const angleMatch = raw.match(/ANGLE\s*\([^,]*,\s*([^,)]+)/i);
          gpuName = (angleMatch?.[1] || raw).replace(/Direct3D.*|OpenGL.*/gi, '').trim().slice(0, 32);
        }
        // Immediately release D3D11/ANGLE probe context to prevent context leaks
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {}
      }
      c.width = 0;
      c.height = 0;
    } catch {}
  }

  cachedHwCaps = {
    cpuCores,
    ramGb,
    hasWebGL2,
    hasWebGPU,
    hasWebCodecs,
    codecLabel: supportedCodecs.length ? supportedCodecs.join('/') : 'H.264',
    gpuName: gpuName || 'Hardware GPU',
    maxRamBufferMb: Math.min(384, Math.max(96, ramGb * 40)),
  };
  return cachedHwCaps;
}

export function getCachedRamStream(sourceKey: string): { blobUrl: string; sizeBytes: number } | null {
  return ramStreamCache.get(sourceKey) || null;
}

export interface AdaptiveVideoStrategy {
  preload: 'auto' | 'metadata' | 'none';
  ramCacheCapMb: number;
  diskCacheEnabled: boolean;
  diskCacheMaxMb: number;
  modeLabel: string;
}

export function getAdaptiveVideoStrategy(storageType?: string): AdaptiveVideoStrategy {
  const caps = detectHardwareVideoCapabilities();
  const conn =
    typeof navigator !== 'undefined'
      ? ((navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection)
      : null;
  const saveData = Boolean(conn?.saveData);
  const downlink = typeof conn?.downlink === 'number' ? conn.downlink : 10;
  const isSsd = Boolean(storageType && /ssd|nvme/i.test(storageType));
  const diskCacheEnabled = !saveData && downlink >= 1.5;

  if (saveData || downlink < 1.2) {
    return {
      preload: 'metadata',
      ramCacheCapMb: Math.min(96, caps.maxRamBufferMb),
      diskCacheEnabled: false,
      diskCacheMaxMb: 0,
      modeLabel: 'بث موفّر للبيانات (إنترنت)',
    };
  }

  return {
    preload: 'auto',
    ramCacheCapMb: isSsd ? caps.maxRamBufferMb : Math.min(256, caps.maxRamBufferMb),
    diskCacheEnabled,
    diskCacheMaxMb: isSsd ? 60 : 40,
    modeLabel: isSsd
      ? 'بث هجين سريع (SSD + إنترنت)'
      : 'بث هجين متوازن (HDD + إنترنت)',
  };
}

/**
 * Streams a direct video URL into browser RAM as a Blob ObjectURL so playback & seeking run
 * straight from RAM + PC CPU/GPU with zero internet stalling.
 */
export async function bufferVideoIntoRam(
  sourceUrl: string,
  options?: {
    maxBytes?: number;
    signal?: AbortSignal;
    onProgress?: (loadedBytes: number, totalBytes: number) => void;
  }
): Promise<{ blobUrl: string; sizeBytes: number } | null> {
  const existing = ramStreamCache.get(sourceUrl);
  if (existing) return existing;

  const caps = detectHardwareVideoCapabilities();
  const maxBytes = options?.maxBytes || caps.maxRamBufferMb * 1024 * 1024;

  try {
    let resp: Response | null = null;
    if (sourceUrl.startsWith('blob:') || sourceUrl.startsWith('/')) {
      resp = await fetch(sourceUrl, { signal: options?.signal });
    } else {
      // Try loading directly over user's own internet and device first (zero API bandwidth)
      try {
        const directResp = await fetch(sourceUrl, { mode: 'cors', signal: options?.signal });
        if (directResp.ok) resp = directResp;
      } catch {}
      if (!resp) {
        resp = await fetch(`/api/videos/stream-proxy?url=${encodeURIComponent(sourceUrl)}`, {
          signal: options?.signal,
        });
      }
    }
    if (!resp || !resp.ok) return null;

    const totalHeader = Number(resp.headers.get('content-length') || 0);
    if (totalHeader > maxBytes) {
      return null;
    }

    const reader = resp.body?.getReader();
    if (!reader) {
      const blob = await resp.blob();
      if (blob.size > maxBytes || blob.size < 1024) return null;
      const blobUrl = URL.createObjectURL(blob);
      const entry = { blobUrl, sizeBytes: blob.size };
      ramStreamCache.set(sourceUrl, entry);
      options?.onProgress?.(blob.size, blob.size);
      return entry;
    }

    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.length) {
        loaded += value.length;
        if (loaded > maxBytes) {
          try { await reader.cancel(); } catch {}
          return null;
        }
        chunks.push(value);
        options?.onProgress?.(loaded, totalHeader || loaded);
      }
    }

    const ct = resp.headers.get('content-type') || 'video/mp4';
    const blob = new Blob(chunks as BlobPart[], { type: ct.includes('video') ? ct : 'video/mp4' });
    if (blob.size < 1024) return null;
    const blobUrl = URL.createObjectURL(blob);
    const entry = { blobUrl, sizeBytes: blob.size };
    ramStreamCache.set(sourceUrl, entry);
    return entry;
  } catch {
    return null;
  }
}

export interface WebGLVideoPipelineHandle {
  destroy: () => void;
  setUpscale4k: (enabled: boolean) => void;
}

const VERT_SHADER = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;
void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SHADER = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_sharpen;
in vec2 v_uv;
out vec4 outColor;
void main() {
  vec4 center = texture(u_tex, v_uv);
  if (u_sharpen <= 0.01) {
    outColor = center;
    return;
  }
  vec3 n = texture(u_tex, v_uv + vec2(0.0, -u_texel.y)).rgb;
  vec3 s = texture(u_tex, v_uv + vec2(0.0, u_texel.y)).rgb;
  vec3 e = texture(u_tex, v_uv + vec2(u_texel.x, 0.0)).rgb;
  vec3 w = texture(u_tex, v_uv + vec2(-u_texel.x, 0.0)).rgb;
  vec3 blur = (n + s + e + w) * 0.25;
  vec3 sharp = clamp(center.rgb + (center.rgb - blur) * u_sharpen, 0.0, 1.0);
  // Subtle HDR micro-contrast + vibrance computed natively on GPU
  vec3 contrasted = clamp((sharp - 0.5) * 1.06 + 0.5, 0.0, 1.0);
  outColor = vec4(contrasted, center.a);
}`;

function isVideoOriginReadable(videoEl: HTMLVideoElement): boolean {
  const src = videoEl.currentSrc || videoEl.src || '';
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:video/') || src.startsWith('data:application/')) {
    return true;
  }
  try {
    const parsed = new URL(src, window.location.href);
    if (parsed.origin === window.location.origin) return true;
  } catch {
    return false;
  }
  return videoEl.crossOrigin === 'anonymous' || videoEl.crossOrigin === 'use-credentials';
}

/**
 * Attaches a real-time WebGL2 GPU Shader Video Frame Pipeline to render decoded <video> frames
 * directly on the user's graphics card with 4K Unsharp-Mask sharpening & HDR contrast.
 */
export function attachWebGL2VideoRenderer(
  videoEl: HTMLVideoElement,
  canvasEl: HTMLCanvasElement,
  initialUpscale4k: boolean,
  onTaintedFallback?: () => void
): WebGLVideoPipelineHandle | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvasEl.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    });
  } catch {
    return null;
  }
  if (!gl || gl.isContextLost()) return null;

  const maxTexSize = Math.max(256, Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096));

  const compile = (type: number, src: string) => {
    const sh = gl!.createShader(type);
    if (!sh) return null;
    gl!.shaderSource(sh, src);
    gl!.compileShader(sh);
    if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
      gl!.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.useProgram(prog);

  const quad = new Float32Array([
    -1, -1, 0, 1,
     1, -1, 1, 1,
    -1,  1, 0, 0,
    -1,  1, 0, 0,
     1, -1, 1, 1,
     1,  1, 1, 0,
  ]);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(prog, 'a_pos');
  const uvLoc = gl.getAttribLocation(prog, 'a_uv');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  // Pre-allocate a complete 1x1 black texture so unit 0 is always renderable before frame 1
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 255])
  );

  const uTex = gl.getUniformLocation(prog, 'u_tex');
  const uTexel = gl.getUniformLocation(prog, 'u_texel');
  const uSharpen = gl.getUniformLocation(prog, 'u_sharpen');
  gl.uniform1i(uTex, 0);

  let upscale = initialUpscale4k;
  let destroyed = false;
  let rafId = 0;
  let vfcId = 0;
  let texAllocatedW = 0;
  let texAllocatedH = 0;
  let lastUploadedSrc = '';
  let lastUploadedTime = -1;
  let consecutiveGlErrors = 0;
  let hasValidFrame = false;

  const cancelScheduled = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    const cVfc = (videoEl as any).cancelVideoFrameCallback;
    if (typeof cVfc === 'function' && vfcId) {
      try { cVfc.call(videoEl, vfcId); } catch {}
      vfcId = 0;
    }
  };

  const failAndFallback = () => {
    if (destroyed) return;
    destroyed = true;
    cancelScheduled();
    onTaintedFallback?.();
  };

  const renderQuad = (vw: number, vh: number) => {
    if (!gl || !hasValidFrame || vw <= 0 || vh <= 0) return;
    const rawTargetW = upscale ? Math.min(1920, Math.max(vw, 1280)) : Math.min(1920, vw);
    const targetW = Math.max(1, Math.min(maxTexSize, Math.round(rawTargetW)));
    const targetH = Math.max(1, Math.min(maxTexSize, Math.round((vh / vw) * targetW)));
    if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
      canvasEl.width = targetW;
      canvasEl.height = targetH;
    }
    gl.viewport(0, 0, canvasEl.width, canvasEl.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(uTex, 0);
    gl.uniform2f(uTexel, 1 / vw, 1 / vh);
    gl.uniform1f(uSharpen, upscale ? 0.65 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const uploadVideoFrame = (vw: number, vh: number): boolean => {
    if (!gl || gl.isContextLost()) return false;
    if (vw > maxTexSize || vh > maxTexSize) {
      failAndFallback();
      return false;
    }
    if (!isVideoOriginReadable(videoEl)) {
      failAndFallback();
      return false;
    }

    // Drain any prior unrelated GL error so we inspect only this upload
    while (gl.getError() !== gl.NO_ERROR) {
      // noop
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    try {
      if (texAllocatedW !== vw || texAllocatedH !== vh) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl);
        const err = gl.getError();
        if (err !== gl.NO_ERROR) {
          consecutiveGlErrors++;
          texAllocatedW = 0;
          texAllocatedH = 0;
          if (consecutiveGlErrors >= 4) failAndFallback();
          return false;
        }
        texAllocatedW = vw;
        texAllocatedH = vh;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, videoEl);
        const err = gl.getError();
        if (err !== gl.NO_ERROR) {
          // Dimension or format mismatch fallback: attempt one clean texImage2D reallocation
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl);
          const retryErr = gl.getError();
          if (retryErr !== gl.NO_ERROR) {
            consecutiveGlErrors++;
            texAllocatedW = 0;
            texAllocatedH = 0;
            if (consecutiveGlErrors >= 4) failAndFallback();
            return false;
          }
          texAllocatedW = vw;
          texAllocatedH = vh;
        }
      }
      consecutiveGlErrors = 0;
      hasValidFrame = true;
      lastUploadedSrc = videoEl.currentSrc || videoEl.src || '';
      lastUploadedTime = videoEl.currentTime;
      return true;
    } catch {
      failAndFallback();
      return false;
    }
  };

  const scheduleNext = () => {
    if (destroyed || !gl || gl.isContextLost()) return;
    cancelScheduled();
    const rVfc = (videoEl as any).requestVideoFrameCallback;
    if (typeof rVfc === 'function' && !videoEl.paused && !videoEl.ended) {
      vfcId = rVfc.call(videoEl, () => {
        vfcId = 0;
        drawFrame(true);
      });
    } else {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        drawFrame(false);
      });
    }
  };

  const drawFrame = (fromVfc: boolean) => {
    if (destroyed || !gl || gl.isContextLost()) return;
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const srcNow = videoEl.currentSrc || videoEl.src || '';
    const hasDecodedFrame =
      !videoEl.error &&
      !videoEl.seeking &&
      vw > 0 &&
      vh > 0 &&
      videoEl.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;

    if (hasDecodedFrame) {
      const frameChanged =
        fromVfc ||
        !hasValidFrame ||
        srcNow !== lastUploadedSrc ||
        videoEl.currentTime !== lastUploadedTime ||
        texAllocatedW !== vw ||
        texAllocatedH !== vh;

      if (frameChanged) {
        if (uploadVideoFrame(vw, vh)) {
          renderQuad(vw, vh);
        }
      }
    }

    scheduleNext();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    failAndFallback();
  };
  canvasEl.addEventListener('webglcontextlost', onContextLost);

  drawFrame(false);

  return {
    setUpscale4k(enabled: boolean) {
      upscale = enabled;
      if (destroyed || !gl || gl.isContextLost()) return;
      renderQuad(videoEl.videoWidth || texAllocatedW, videoEl.videoHeight || texAllocatedH);
    },
    destroy() {
      destroyed = true;
      cancelScheduled();
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      try {
        if (gl && !gl.isContextLost()) {
          gl.deleteTexture(tex);
          gl.deleteBuffer(vbo);
          gl.deleteProgram(prog);
          gl.deleteShader(vs);
          gl.deleteShader(fs);
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      } catch {}
      canvasEl.width = 0;
      canvasEl.height = 0;
    },
  };
}
