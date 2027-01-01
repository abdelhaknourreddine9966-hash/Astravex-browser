import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Globe,
  HardDrive,
  ListVideo,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { getLanguageDir } from '../lib/i18n';
import { recordWatchInterest } from '../lib/watchHistory';
import {
  attachWebGL2VideoRenderer,
  bufferVideoIntoRam,
  detectHardwareVideoCapabilities,
  getCachedRamStream,
  WebGLVideoPipelineHandle,
} from '../lib/hardwareVideoEngine';
import {
  generatePosterDataUrl,
  getOfflineVideoBlobUrl,
  saveOfflineVideoBlob,
} from '../lib/offlineStore';
import { VideoThumbnail } from './VideoThumbnail';

export interface RelatedVideoItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  watchUrl: string;
}

export interface VortexCinemaPlayerProps {
  sourceUrl: string;
  initialTitle?: string;
  initialChannel?: string;
  initialThumbnail?: string;
  directMp4Override?: string | null;
  isOffline?: boolean;
  upscale4k?: boolean;
  onToggleUpscale4k?: () => void;
  onOpenAsWebpage?: () => void;
  onSelectVideoUrl?: (url: string, title?: string) => void;
  onSaveOffline?: (video: {
    videoId: string;
    title: string;
    channel: string;
    thumbnail: string;
    watchUrl: string;
  }) => void;
  onPickLocalFile?: () => void;
  onClose?: () => void;
  isSavedOffline?: boolean;
  isSavingOffline?: boolean;
  isMuted?: boolean;
  language?: AppLanguage;
}

interface ParsedVideoSource {
  kind: 'youtube' | 'embed' | 'direct' | 'hls' | 'unknown';
  provider: string;
  videoId?: string;
  embedUrl?: string;
  privacyEmbedUrl?: string;
  streamUrl?: string;
  watchUrl: string;
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (u.pathname === '/watch') {
        const v = u.searchParams.get('v');
        return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      if (
        u.pathname.startsWith('/shorts/') ||
        u.pathname.startsWith('/embed/') ||
        u.pathname.startsWith('/live/')
      ) {
        const seg = u.pathname.split('/').filter(Boolean)[1];
        return seg && /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : null;
      }
    }
  } catch {}
  return null;
}

export function parseVideoSourceSync(rawUrl: string): ParsedVideoSource {
  const clean = String(rawUrl || '').trim();
  if (!clean) {
    return { kind: 'unknown', provider: 'unknown', watchUrl: clean };
  }

  if (
    clean.startsWith('blob:') ||
    clean.startsWith('data:video/') ||
    clean.startsWith('/api/videos/offline-file/') ||
    clean.startsWith('/api/videos/stream-proxy')
  ) {
    return { kind: 'direct', provider: 'local', streamUrl: clean, watchUrl: clean };
  }

  const ytId = extractYouTubeId(clean);
  if (ytId) {
    return {
      kind: 'youtube',
      provider: 'youtube',
      videoId: ytId,
      watchUrl: `https://www.youtube.com/watch?v=${ytId}`,
      embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`,
      privacyEmbedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
    };
  }

  try {
    const u = new URL(clean);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (/\.(m3u8)(\?|#|$)/i.test(u.pathname)) {
      return { kind: 'hls', provider: 'hls', streamUrl: clean, watchUrl: clean };
    }
    if (/\.(mp4|webm|ogg|ogv|mov|m4v|mkv|mp3|wav|flac|aac|m4a)(\?|#|$)/i.test(u.pathname)) {
      return { kind: 'direct', provider: 'direct', streamUrl: clean, watchUrl: clean };
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = u.pathname.match(/\/(\d{5,15})/);
      if (m?.[1]) {
        return {
          kind: 'embed',
          provider: 'vimeo',
          videoId: m[1],
          watchUrl: clean,
          embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1`,
        };
      }
    }
    if (host === 'dailymotion.com' || host === 'dai.ly') {
      const m =
        host === 'dai.ly'
          ? u.pathname.match(/\/([a-zA-Z0-9]+)/)
          : u.pathname.match(/\/video\/([a-zA-Z0-9]+)/);
      if (m?.[1]) {
        return {
          kind: 'embed',
          provider: 'dailymotion',
          videoId: m[1],
          watchUrl: clean,
          embedUrl: `https://www.dailymotion.com/embed/video/${m[1]}?autoplay=1`,
        };
      }
    }
    if (host === 'streamable.com') {
      const seg = u.pathname.split('/').filter(Boolean)[0];
      if (seg) {
        return {
          kind: 'embed',
          provider: 'streamable',
          videoId: seg,
          watchUrl: clean,
          embedUrl: `https://streamable.com/e/${seg}?autoplay=1`,
        };
      }
    }
    if (host === 'twitch.tv' || host === 'player.twitch.tv') {
      const parentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      const vidMatch = u.pathname.match(/\/videos\/(\d+)/);
      if (vidMatch?.[1]) {
        return {
          kind: 'embed',
          provider: 'twitch',
          videoId: vidMatch[1],
          watchUrl: clean,
          embedUrl: `https://player.twitch.tv/?video=${vidMatch[1]}&parent=${encodeURIComponent(parentHost)}&autoplay=true`,
        };
      }
      const chSeg = u.pathname.split('/').filter(Boolean)[0];
      if (chSeg && !['directory', 'downloads', 'jobs', 'turbo', 'settings'].includes(chSeg.toLowerCase())) {
        return {
          kind: 'embed',
          provider: 'twitch',
          videoId: chSeg,
          watchUrl: clean,
          embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(chSeg)}&parent=${encodeURIComponent(parentHost)}&autoplay=true`,
        };
      }
    }
    if (host === 'kick.com') {
      const chSeg = u.pathname.split('/').filter(Boolean)[0];
      if (chSeg && !['browse', 'categories', 'following'].includes(chSeg.toLowerCase())) {
        return {
          kind: 'embed',
          provider: 'kick',
          videoId: chSeg,
          watchUrl: clean,
          embedUrl: `https://player.kick.com/${encodeURIComponent(chSeg)}?autoplay=true`,
        };
      }
    }
    if (host === 'loom.com') {
      const m = u.pathname.match(/\/(?:share|embed)\/([a-f0-9-]{8,64})/i);
      if (m?.[1]) {
        return {
          kind: 'embed',
          provider: 'loom',
          videoId: m[1],
          watchUrl: clean,
          embedUrl: `https://www.loom.com/embed/${m[1]}?autoplay=1`,
        };
      }
    }
  } catch {}

  return { kind: 'unknown', provider: 'web', watchUrl: clean };
}

function formatDurationClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VortexCinemaPlayer: React.FC<VortexCinemaPlayerProps> = ({
  sourceUrl,
  initialTitle,
  initialChannel,
  initialThumbnail,
  directMp4Override = null,
  isOffline = false,
  upscale4k: externalUpscale4k,
  onToggleUpscale4k,
  onOpenAsWebpage,
  onSelectVideoUrl,
  onSaveOffline,
  onPickLocalFile,
  onClose,
  isSavedOffline = false,
  isSavingOffline = false,
  isMuted = false,
  language = 'ar',
}) => {
  const isAr = language === 'ar';
  const dir = getLanguageDir(language);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const embedIframeRef = useRef<HTMLIFrameElement>(null);
  const gpuCanvasRef = useRef<HTMLCanvasElement>(null);
  const webglPipelineRef = useRef<WebGLVideoPipelineHandle | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const hwCaps = useMemo(() => detectHardwareVideoCapabilities(), []);
  const parsedSync = useMemo(() => parseVideoSourceSync(sourceUrl), [sourceUrl]);

  const [metaTitle, setMetaTitle] = useState(initialTitle || 'Astravex Cinema Player');
  const [metaChannel, setMetaChannel] = useState(initialChannel || parsedSync.provider.toUpperCase());
  const [metaThumb, setMetaThumb] = useState(
    initialThumbnail ||
      (parsedSync.videoId && parsedSync.provider === 'youtube'
        ? `https://i.ytimg.com/vi/${parsedSync.videoId}/hqdefault.jpg`
        : '')
  );

  // Playback mode for YouTube / Web videos
  const [ytMode, setYtMode] = useState<'official' | 'privacy' | 'direct'>(
    directMp4Override ? 'direct' : 'official'
  );
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string | null>(directMp4Override);
  const [resolvedKind, setResolvedKind] = useState<'direct' | 'hls' | 'embed' | null>(
    directMp4Override ? 'direct' : null
  );
  const [resolvingStream, setResolvingStream] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [proxyFallbackTried, setProxyFallbackTried] = useState(false);

  // PC Hardware Engine states (RAM Blob Buffer + GPU WebGL2 Shader Pipeline)
  const [ramBufferActive, setRamBufferActive] = useState(false);
  const [ramBufferedMb, setRamBufferedMb] = useState(0);
  const [ramBufferingPct, setRamBufferingPct] = useState(0);
  // Default to native browser hardware <video> compositor (opt-in WebGL2 shader avoids extra D3D11 contexts)
  const [gpuShaderEnabled, setGpuShaderEnabled] = useState(false);
  const [gpuShaderHealthy, setGpuShaderHealthy] = useState(hwCaps.hasWebGL2);

  // HTML5 Video custom control states
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [localUpscale, setLocalUpscale] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const [relatedVideos, setRelatedVideos] = useState<RelatedVideoItem[]>([]);
  const [hoverSeek, setHoverSeek] = useState<{ pct: number; sec: number } | null>(null);

  const upscale4k = externalUpscale4k !== undefined ? externalUpscale4k : localUpscale;
  const toggleUpscale = onToggleUpscale4k || (() => setLocalUpscale((v) => !v));

  useEffect(() => {
    setMetaTitle(initialTitle || 'Astravex Cinema Player');
    setMetaChannel(initialChannel || parsedSync.provider.toUpperCase());
    setMetaThumb(
      initialThumbnail ||
        (parsedSync.videoId && parsedSync.provider === 'youtube'
          ? `https://i.ytimg.com/vi/${parsedSync.videoId}/hqdefault.jpg`
          : '')
    );
    setResolvedStreamUrl(directMp4Override);
    setResolvedKind(directMp4Override ? 'direct' : null);
    setYtMode(directMp4Override ? 'direct' : 'official');
    setStreamError(null);
    setProxyFallbackTried(false);
    setCurrentTime(0);
    setDuration(0);
  }, [sourceUrl, initialTitle, initialChannel, initialThumbnail, directMp4Override, parsedSync]);

  // Auto-resolve locally stored IndexedDB / Server offline video copy whenever available (no explicit user download click needed)
  useEffect(() => {
    if (resolvedStreamUrl || !parsedSync.videoId) return;
    let cancelled = false;
    const candidateId = `yt-${parsedSync.videoId}`;
    void getOfflineVideoBlobUrl(candidateId).then((entry) => {
      if (cancelled) return;
      if (entry?.url) {
        setResolvedStreamUrl(entry.url);
        setResolvedKind('direct');
        setYtMode('direct');
      } else if (isOffline) {
        fetch(`/api/videos/offline-file/${encodeURIComponent(parsedSync.videoId!)}`, { method: 'HEAD' })
          .then((r) => {
            if (!cancelled && r.ok) {
              setResolvedStreamUrl(`/api/videos/offline-file/${encodeURIComponent(parsedSync.videoId!)}`);
              setResolvedKind('direct');
              setYtMode('direct');
            }
          })
          .catch(() => {});
      }
    });
    return () => {
      cancelled = true;
    };
  }, [parsedSync.videoId, resolvedStreamUrl, isOffline]);

  // Fetch rich video metadata & related queue when online
  useEffect(() => {
    if (isOffline || !/^https?:\/\//i.test(sourceUrl)) return;
    let cancelled = false;

    fetch(`/api/videos/inspect?url=${encodeURIComponent(sourceUrl)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data?.hasVideo) return;
        if (data.title) setMetaTitle(data.title);
        if (data.channel) setMetaChannel(data.channel);
        if (data.thumbnail) setMetaThumb(data.thumbnail);
        if ((data.kind === 'direct' || data.kind === 'hls') && data.streamUrl && !resolvedStreamUrl) {
          setResolvedStreamUrl(data.streamUrl);
          setResolvedKind(data.kind);
        }
        if (parsedSync.videoId && data.title) {
          recordWatchInterest({
            videoId: parsedSync.videoId,
            title: data.title,
            channel: data.channel,
          });
        }
      })
      .catch(() => {});

    const relQuery = initialTitle || (parsedSync.provider === 'youtube' ? '4k gaming documentary' : '');
    fetch(`/api/videos/search?q=${encodeURIComponent(relQuery)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d?.videos)) {
          setRelatedVideos(
            d.videos
              .filter((v: any) => v.videoId !== parsedSync.videoId)
              .slice(0, 12)
          );
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, isOffline, parsedSync.videoId, parsedSync.provider, initialTitle]);

  const activeHtml5Src = useMemo(() => {
    if (resolvedStreamUrl) return resolvedStreamUrl;
    if (parsedSync.kind === 'direct' || parsedSync.kind === 'hls') return parsedSync.streamUrl || null;
    return null;
  }, [resolvedStreamUrl, parsedSync]);

  const activeIsHls = useMemo(() => {
    if (resolvedKind === 'hls') return true;
    if (parsedSync.kind === 'hls') return true;
    return Boolean(activeHtml5Src && /\.m3u8(\?|#|$)/i.test(activeHtml5Src));
  }, [resolvedKind, parsedSync.kind, activeHtml5Src]);

  const showingHtml5Player = Boolean(
    activeHtml5Src &&
      (parsedSync.kind === 'direct' ||
        parsedSync.kind === 'hls' ||
        ytMode === 'direct' ||
        resolvedKind === 'direct' ||
        resolvedKind === 'hls')
  );

  // Attach HLS.js (CPU multi-core Worker + RAM buffer) or Direct / RAM-buffered stream cleanly
  useEffect(() => {
    if (!showingHtml5Player || !activeHtml5Src) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    setStreamError(null);
    let ramAbort: AbortController | null = null;
    const cachedRam = getCachedRamStream(activeHtml5Src);
    const playUrl = cachedRam ? cachedRam.blobUrl : activeHtml5Src;
    if (cachedRam) {
      setRamBufferActive(true);
      setRamBufferedMb(Math.round((cachedRam.sizeBytes / (1024 * 1024)) * 10) / 10);
      setRamBufferingPct(100);
    } else if (activeHtml5Src.startsWith('blob:')) {
      setRamBufferActive(true);
      setRamBufferingPct(100);
    } else {
      setRamBufferActive(false);
      setRamBufferingPct(0);
    }

    if (activeIsHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        maxBufferLength: hwCaps.ramGb >= 8 ? 90 : 45,
        maxMaxBufferLength: hwCaps.ramGb >= 8 ? 180 : 90,
        backBufferLength: 30,
      });
      hlsRef.current = hls;
      hls.loadSource(playUrl);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoEl.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal && !proxyFallbackTried && /^https?:\/\//i.test(activeHtml5Src)) {
          setProxyFallbackTried(true);
          setResolvedStreamUrl(`/api/videos/stream-proxy?url=${encodeURIComponent(activeHtml5Src)}`);
        } else if (data.fatal) {
          setStreamError(
            isAr
              ? 'تعذر تشغيل بث الفيديو المباشر — جرّب التبديل لمشغل التضمين.'
              : 'Could not play direct video stream — try switching to the embedded player.'
          );
        }
      });
    } else {
      videoEl.src = playUrl;
      videoEl.play().catch(() => {});

      // Pre-buffer direct MP4/WebM streams into PC RAM when online so playback & seeking need zero internet
      if (!cachedRam && !playUrl.startsWith('blob:') && !isOffline) {
        ramAbort = new AbortController();
        void bufferVideoIntoRam(activeHtml5Src, {
          signal: ramAbort.signal,
          onProgress: (loaded, total) => {
            setRamBufferedMb(Math.round((loaded / (1024 * 1024)) * 10) / 10);
            if (total > 0) setRamBufferingPct(Math.min(99, Math.round((loaded / total) * 100)));
          },
        }).then((entry) => {
          if (!entry || ramAbort?.signal.aborted) return;
          setRamBufferedMb(Math.round((entry.sizeBytes / (1024 * 1024)) * 10) / 10);
          setRamBufferingPct(100);
          // Silently mirror buffered stream into IndexedDB so next offline play works with zero download click
          if (parsedSync.videoId && entry.blobUrl.startsWith('blob:')) {
            fetch(entry.blobUrl)
              .then((r) => r.blob())
              .then((blob) => {
                if (blob.size > 4096 && blob.size <= 125 * 1024 * 1024) {
                  return saveOfflineVideoBlob({
                    id: `yt-${parsedSync.videoId}`,
                    title: metaTitle,
                    channel: `${metaChannel} · ${isAr ? 'بدون نت' : 'Offline'}`,
                    duration: 'HD',
                    thumbnailDataUrl: '',
                    watchUrl: parsedSync.watchUrl,
                    mimeType: blob.type || 'video/mp4',
                    sizeBytes: blob.size,
                    savedAt: Date.now(),
                    isLocalFile: false,
                    blob,
                  });
                }
              })
              .catch(() => {});
          }
          const v = videoRef.current;
          if (v && v.src !== entry.blobUrl) {
            const resumeAt = v.currentTime || 0;
            const wasPaused = v.paused;
            v.src = entry.blobUrl;
            v.addEventListener(
              'loadeddata',
              () => {
                if (ramAbort?.signal.aborted) return;
                if (resumeAt > 0.3 && Number.isFinite(v.duration) && resumeAt < v.duration) {
                  v.currentTime = resumeAt;
                }
                setRamBufferActive(true);
                if (!wasPaused) v.play().catch(() => {});
              },
              { once: true }
            );
          } else {
            setRamBufferActive(true);
          }
        });
      }
    }

    return () => {
      try { ramAbort?.abort(); } catch {}
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [showingHtml5Player, activeHtml5Src, activeIsHls, proxyFallbackTried, hwCaps.ramGb, isOffline]);

  // Attach real GPU WebGL2 Video Shader Pipeline for same-origin / RAM-blob / local HTML5 video
  const canUseGpuShader = useMemo(() => {
    if (!showingHtml5Player || !gpuShaderEnabled || !gpuShaderHealthy || !hwCaps.hasWebGL2) {
      return false;
    }
    const src = activeHtml5Src || '';
    return (
      ramBufferActive ||
      src.startsWith('blob:') ||
      src.startsWith('/') ||
      src.startsWith('data:video/')
    );
  }, [showingHtml5Player, gpuShaderEnabled, gpuShaderHealthy, hwCaps.hasWebGL2, activeHtml5Src, ramBufferActive]);

  useEffect(() => {
    if (webglPipelineRef.current) {
      webglPipelineRef.current.destroy();
      webglPipelineRef.current = null;
    }
    if (!canUseGpuShader) return;
    const v = videoRef.current;
    const c = gpuCanvasRef.current;
    if (!v || !c) return;

    const handle = attachWebGL2VideoRenderer(v, c, upscale4k, () => {
      setGpuShaderHealthy(false);
    });
    webglPipelineRef.current = handle;
    return () => {
      handle?.destroy();
      if (webglPipelineRef.current === handle) webglPipelineRef.current = null;
    };
  }, [canUseGpuShader, activeHtml5Src]);

  useEffect(() => {
    webglPipelineRef.current?.setUpscale4k(upscale4k);
  }, [upscale4k]);

  // Sync speed, volume, muted, loop on HTML5 video + YouTube embed iframe
  const effectiveMuted = muted || Boolean(isMuted);
  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.playbackRate = speed;
      v.volume = volume;
      v.muted = effectiveMuted;
      v.loop = loop;
    }
    try {
      embedIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: effectiveMuted ? 'mute' : 'unMute', args: '' }),
        '*'
      );
    } catch {}
  }, [speed, volume, effectiveMuted, loop, showingHtml5Player]);

  // Listen to fullscreen state changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleTryDirectStream = async () => {
    if (!parsedSync.videoId || parsedSync.provider !== 'youtube') return;
    if (resolvedStreamUrl) {
      setYtMode('direct');
      return;
    }
    setResolvingStream(true);
    setStreamError(null);
    try {
      const r = await fetch(
        `/api/videos/stream-resolve?videoId=${encodeURIComponent(parsedSync.videoId)}`
      );
      const d = await r.json().catch(() => ({}));
      if (r.ok && d?.streamUrl) {
        setResolvedStreamUrl(d.streamUrl);
        setResolvedKind('direct');
        setYtMode('direct');
      } else {
        setStreamError(
          isAr
            ? 'هذا الفيديو يستخدم مشغل YouTube HD الرسمي — شغّله مباشرة من تبويب YouTube.'
            : 'This video uses the official YouTube HD player — play it directly from the YouTube tab.'
        );
      }
    } catch {
      setStreamError(
        isAr
          ? 'تعذر استخراج البث المباشر — المشغل الرسمي جاهز.'
          : 'Could not extract direct stream — official player is ready.'
      );
    } finally {
      setResolvingStream(false);
    }
  };

  const togglePlayPause = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }, []);

  const seekBy = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (containerRef.current) {
        await containerRef.current.requestFullscreen();
      }
    } catch {}
  }, []);

  const togglePiP = useCallback(async () => {
    try {
      const v = videoRef.current as any;
      if (!v) return;
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof v.requestPictureInPicture === 'function') {
        await v.requestPictureInPicture();
      }
    } catch {}
  }, []);

  // Keyboard shortcuts for HTML5 theater
  useEffect(() => {
    if (!showingHtml5Player) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        seekBy(10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showingHtml5Player, togglePlayPause, seekBy, toggleFullscreen]);

  const media4kStyle: React.CSSProperties | undefined = upscale4k
    ? { filter: 'url(#vortex-cinema-4k) saturate(1.06)' }
    : undefined;

  const activeIframeUrl = useMemo(() => {
    if (parsedSync.kind === 'youtube') {
      const base = ytMode === 'privacy' ? parsedSync.privacyEmbedUrl : parsedSync.embedUrl;
      return upscale4k && base ? `${base}&vq=hd2160` : base;
    }
    return parsedSync.embedUrl || null;
  }, [parsedSync, ytMode, upscale4k]);

  return (
    <div
      ref={containerRef}
      dir={dir}
      className="w-full h-full flex flex-col bg-[#07090F] text-slate-100 select-none overflow-hidden"
    >
      {/* Hardware 4K Sharpen + HDR Micro-Contrast SVG Filter */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="vortex-cinema-4k" colorInterpolationFilters="sRGB">
            <feConvolveMatrix
              order="3"
              kernelMatrix="0 -0.3 0 -0.3 2.2 -0.3 0 -0.3 0"
              preserveAlpha="true"
            />
            <feComponentTransfer>
              <feFuncR type="linear" slope="1.05" intercept="-0.02" />
              <feFuncG type="linear" slope="1.05" intercept="-0.02" />
              <feFuncB type="linear" slope="1.05" intercept="-0.02" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Top Cinema Theater Header */}
      <div className="px-4 py-2.5 bg-[#0D111D] border-b border-white/10 flex items-center justify-between gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-rose-600/20 border border-rose-500/35 flex items-center justify-center shrink-0">
            <Film className="w-4 h-4 text-rose-400" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">{metaTitle}</h2>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 flex-wrap">
              <span className="truncate">{metaChannel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300 font-medium">
                {upscale4k ? '4K Ultra-HD' : 'HD Cinema'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                <Cpu className="w-3 h-3" />
                {hwCaps.cpuCores} Cores · {hwCaps.gpuName}
                {hwCaps.hasWebCodecs ? ` · ${hwCaps.codecLabel}` : ''}
              </span>
              {showingHtml5Player && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                    <HardDrive className="w-3 h-3" />
                    {ramBufferActive
                      ? `RAM ${ramBufferedMb > 0 ? `${ramBufferedMb}MB ` : ''}100%`
                      : ramBufferingPct > 0
                        ? `RAM ${ramBufferingPct}%`
                        : `RAM ${hwCaps.ramGb}GB`}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {parsedSync.kind === 'youtube' && (
            <div className="flex items-center bg-[#07090F] border border-white/10 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setYtMode('official')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  ytMode === 'official'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                YouTube HD
              </button>
              <button
                type="button"
                onClick={() => setYtMode('privacy')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  ytMode === 'privacy'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isAr ? 'وضع الخصوصية' : 'Privacy Mode'}
              </button>
              <button
                type="button"
                disabled={resolvingStream}
                onClick={() => void handleTryDirectStream()}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1 cursor-pointer transition-colors ${
                  ytMode === 'direct'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {resolvingStream && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{isAr ? 'تشغيل بالعتاد PC' : 'PC Hardware Mode'}</span>
              </button>
            </div>
          )}

          {showingHtml5Player && hwCaps.hasWebGL2 && (
            <button
              type="button"
              onClick={() => setGpuShaderEnabled((v) => !v)}
              title={
                isAr
                  ? 'تشغيل معالج الرسوميات WebGL2 GPU لتسريع الإطارات والترقية الفورية'
                  : 'Enable WebGL2 GPU shader pipeline for instant frame upscaling'
              }
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border whitespace-nowrap cursor-pointer transition-colors ${
                canUseGpuShader
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-[#141928] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>{canUseGpuShader ? (isAr ? 'GPU WebGL2 نشط' : 'GPU WebGL2 Active') : 'GPU WebGL2'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleUpscale}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border whitespace-nowrap cursor-pointer transition-colors ${
              upscale4k
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-[#141928] border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{upscale4k ? (isAr ? '4K AI مفعّل' : '4K AI Active') : (isAr ? 'تحسين 4K' : '4K Upscale')}</span>
          </button>

          {onSaveOffline && parsedSync.videoId && parsedSync.provider === 'youtube' && (
            <button
              type="button"
              disabled={isSavingOffline}
              onClick={() =>
                onSaveOffline({
                  videoId: parsedSync.videoId!,
                  title: metaTitle,
                  channel: metaChannel,
                  thumbnail: metaThumb,
                  watchUrl: parsedSync.watchUrl,
                })
              }
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                isSavedOffline
                  ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isSavingOffline ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isSavedOffline ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isSavedOffline ? (isAr ? 'محفوظ بدون نت' : 'Saved Offline') : (isAr ? 'حفظ أوفلاين' : 'Save Offline')}</span>
            </button>
          )}

          {onOpenAsWebpage && (
            <button
              type="button"
              onClick={onOpenAsWebpage}
              className="px-3 py-1.5 rounded-xl bg-[#141928] hover:bg-white/10 border border-white/10 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title={isAr ? 'عرض صفحة الموقع الكاملة' : 'View full webpage'}
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span>{isAr ? 'عرض الصفحة' : 'Open Webpage'}</span>
            </button>
          )}

          {relatedVideos.length > 0 && (
            <button
              type="button"
              onClick={() => setShowQueue((q) => !q)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border whitespace-nowrap cursor-pointer ${
                showQueue
                  ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-200'
                  : 'bg-[#141928] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <ListVideo className="w-3.5 h-3.5" />
              <span>{isAr ? 'قائمة التشغيل' : 'Playlist'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="p-1.5 rounded-xl bg-[#141928] hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            title={isAr ? 'ملء الشاشة' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#141928] hover:bg-rose-600/30 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              title={isAr ? 'إغلاق المشغل' : 'Close Player'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Theater Viewport + Optional Related Queue */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Video Stage */}
        <div className="flex-1 min-w-0 min-h-0 relative bg-black flex flex-col">
          {streamError && (
            <div className="px-4 py-2 bg-amber-950/80 border-b border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-2 z-20">
              <span>{streamError}</span>
              <button
                type="button"
                onClick={() => {
                  setStreamError(null);
                  setYtMode('official');
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold cursor-pointer"
              >
                {isAr ? 'تشغيل بـ YouTube HD' : 'Play via YouTube HD'}
              </button>
            </div>
          )}

          {isOffline && !showingHtml5Player ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-[#0a0f1d] to-[#05070d]">
              <div className="w-72 aspect-video rounded-2xl border border-emerald-400/35 mb-5 overflow-hidden bg-slate-900 relative shadow-lg">
                <VideoThumbnail
                  cacheKey={parsedSync.videoId || metaTitle}
                  src={metaThumb || generatePosterDataUrl(metaTitle, metaTitle, metaChannel)}
                  title={metaTitle}
                  channel={metaChannel}
                  isOffline={true}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end justify-between p-2.5 text-[10px] text-emerald-300 font-bold">
                  <span>ASTRAVEX OFFLINE READY</span>
                  <span>GPU ENGINE</span>
                </div>
              </div>
              <WifiOff className="w-7 h-7 text-emerald-400 mb-2.5" />
              <h3 className="text-base font-bold text-white mb-1">{metaTitle}</h3>
              <p className="text-xs text-slate-300 max-w-md mb-5 leading-relaxed">
                {isAr
                  ? 'الوضع بدون إنترنت يعمل تلقائياً — افتح الفيديو من مكتبة Astravex أو اختر ملفاً من جهازك لتشغيله مباشرة بالعتاد.'
                  : 'Offline mode is automatic — open a video from the Astravex library or pick a file from your device for hardware playback.'}
              </p>
              {onPickLocalFile && (
                <button
                  type="button"
                  onClick={onPickLocalFile}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>{isAr ? 'فتح ملف فيديو من جهازك' : 'Open Local Video File'}</span>
                </button>
              )}
            </div>
          ) : showingHtml5Player ? (
            <div className="flex-1 min-h-0 relative flex flex-col bg-black group">
              <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden">
                {canUseGpuShader && (
                  <canvas
                    ref={gpuCanvasRef}
                    onClick={togglePlayPause}
                    className={`w-full h-full cursor-pointer ${
                      fitMode === 'cover' ? 'object-cover' : 'object-contain'
                    }`}
                  />
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  poster={metaThumb || undefined}
                  style={canUseGpuShader ? undefined : media4kStyle}
                  onClick={togglePlayPause}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onTimeUpdate={() => {
                    const v = videoRef.current;
                    if (!v) return;
                    setCurrentTime(v.currentTime || 0);
                    if (v.buffered.length > 0 && v.duration > 0) {
                      const end = v.buffered.end(v.buffered.length - 1);
                      setBufferedPct(Math.min(100, (end / v.duration) * 100));
                    }
                  }}
                  onLoadedMetadata={() => {
                    const v = videoRef.current;
                    if (v && Number.isFinite(v.duration)) setDuration(v.duration);
                  }}
                  onError={() => {
                    if (!proxyFallbackTried && activeHtml5Src && /^https?:\/\//i.test(activeHtml5Src)) {
                      setProxyFallbackTried(true);
                      setResolvedStreamUrl(
                        `/api/videos/stream-proxy?url=${encodeURIComponent(activeHtml5Src)}`
                      );
                    } else {
                      setStreamError(
                        isAr
                          ? 'تعذر تشغيل هذا الملف مباشرة في المتصفح.'
                          : 'Could not play this file directly in the browser.'
                      );
                    }
                  }}
                  className={
                    canUseGpuShader
                      ? 'absolute inset-0 w-full h-full opacity-0 pointer-events-none'
                      : `w-full h-full cursor-pointer ${
                          fitMode === 'cover' ? 'object-cover' : 'object-contain'
                        }`
                  }
                />
              </div>

              {/* Sleek Custom Cinema Scrubber & Control Bar */}
              <div className="bg-gradient-to-t from-black via-[#0a0e1a]/95 to-[#0a0e1a]/80 border-t border-white/10 px-4 py-3 space-y-2.5 shrink-0">
                {/* Timeline Scrubber */}
                <div
                  className="relative h-2.5 rounded-full bg-white/15 cursor-pointer group/bar flex items-center"
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    setHoverSeek({ pct: pct * 100, sec: pct * (duration || 0) });
                  }}
                  onMouseLeave={() => setHoverSeek(null)}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const v = videoRef.current;
                    if (v && duration > 0) {
                      v.currentTime = pct * duration;
                      setCurrentTime(v.currentTime);
                    }
                  }}
                  dir="ltr"
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-full bg-white/25 pointer-events-none"
                    style={{ width: `${bufferedPct}%` }}
                  />
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r from-rose-500 to-cyan-400 pointer-events-none"
                    style={{ width: `${duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                  />
                  {hoverSeek && duration > 0 && (
                    <div
                      className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-black/90 border border-white/20 text-[10px] font-mono tabular-nums text-white pointer-events-none"
                      style={{ left: `${hoverSeek.pct}%` }}
                    >
                      {formatDurationClock(hoverSeek.sec)}
                    </div>
                  )}
                </div>

                {/* Controls Row */}
                <div className="flex items-center justify-between gap-3 flex-wrap" dir="ltr">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="w-9 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition-colors"
                      title={playing ? 'Pause (K)' : 'Play (K)'}
                    >
                      {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(-10)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                      title="-10s (J)"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(10)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                      title="+10s (L)"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5 bg-white/5 rounded-xl px-2.5 py-1.5">
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="text-slate-200 hover:text-white cursor-pointer"
                        title="Mute (M)"
                      >
                        {effectiveMuted || volume === 0 ? (
                          <VolumeX className="w-4 h-4 text-rose-400" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-cyan-300" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={effectiveMuted ? 0 : volume}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setVolume(next);
                          if (next > 0 && muted) setMuted(false);
                        }}
                        className="w-16 accent-cyan-400 cursor-pointer"
                      />
                    </div>

                    <span className="text-xs font-mono tabular-nums text-slate-300 px-1.5">
                      {formatDurationClock(currentTime)} / {formatDurationClock(duration)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLoop((l) => !l)}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        loop
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                          : 'bg-white/5 border-transparent text-slate-300 hover:bg-white/10'
                      }`}
                      title={isAr ? 'تكرار' : 'Loop'}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setFitMode((f) => (f === 'contain' ? 'cover' : 'contain'))}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      {fitMode === 'contain' ? (isAr ? 'ملء الإطار' : 'Fill Frame') : (isAr ? 'تناسب كامل' : 'Fit Frame')}
                    </button>

                    <select
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="bg-[#141928] border border-white/10 rounded-xl px-2 py-1.5 text-xs font-mono tabular-nums text-slate-200 cursor-pointer"
                    >
                      <option value={0.5}>0.5x</option>
                      <option value={0.75}>0.75x</option>
                      <option value={1}>1.0x</option>
                      <option value={1.25}>1.25x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={2}>2.0x</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => void togglePiP()}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                      title={isAr ? 'صورة داخل صورة (PiP)' : 'Picture-in-Picture (PiP)'}
                    >
                      <PictureInPicture2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : activeIframeUrl ? (
            <iframe
              ref={embedIframeRef}
              key={`${activeIframeUrl}-${upscale4k}`}
              src={activeIframeUrl}
              title={metaTitle}
              onLoad={() => {
                try {
                  embedIframeRef.current?.contentWindow?.postMessage(
                    JSON.stringify({ event: 'command', func: effectiveMuted ? 'mute' : 'unMute', args: '' }),
                    '*'
                  );
                } catch {}
              }}
              referrerPolicy="strict-origin-when-cross-origin"
              style={media4kStyle}
              className="w-full h-full flex-1 border-0 block bg-black"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <Film className="w-10 h-10 text-slate-500 mb-3" />
              <p className="text-sm font-bold text-slate-200 mb-2">
                {isAr ? 'تعذر التعرف المباشر على رابط الفيديو' : 'Could not recognize the direct video URL'}
              </p>
              {onOpenAsWebpage && (
                <button
                  type="button"
                  onClick={onOpenAsWebpage}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فتح الرابط في محرك الويب الكامل' : 'Open Link in Full Web Engine'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Up Next / Related Videos Drawer */}
        {showQueue && relatedVideos.length > 0 && onSelectVideoUrl && (
          <aside className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-s border-white/10 bg-[#0A0E19] overflow-y-auto shrink-0 max-h-60 lg:max-h-none">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200">{isAr ? 'فيديوهات مقترحة تالية' : 'Up Next Recommended'}</span>
              <span className="text-[11px] text-slate-400 tabular-nums">{relatedVideos.length}</span>
            </div>
            <div className="p-2.5 space-y-2">
              {relatedVideos.map((vid) => (
                <button
                  key={vid.videoId}
                  type="button"
                  onClick={() => onSelectVideoUrl(vid.watchUrl, vid.title)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/5 text-start transition-colors cursor-pointer group"
                >
                  <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-slate-900 shrink-0">
                    <VideoThumbnail
                      cacheKey={vid.videoId}
                      src={vid.thumbnail}
                      title={vid.title}
                      channel={vid.channel}
                      duration={vid.duration}
                      isOffline={isOffline}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono tabular-nums text-white">
                      {vid.duration}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-100 line-clamp-2 group-hover:text-cyan-300 transition-colors">
                      {vid.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 truncate">
                      {vid.channel} · {vid.views}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
