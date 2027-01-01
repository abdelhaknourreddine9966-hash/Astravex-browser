import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { AppLanguage, DeviceSpeedProfile } from '../types';
import { getLanguageDir, getTranslations } from '../lib/i18n';
import { VideoThumbnail } from './VideoThumbnail';
import { detectHardwareVideoCapabilities } from '../lib/hardwareVideoEngine';
import {
  cacheRemoteThumbnail,
  deleteOfflineVideoBlob,
  extractVideoFrameThumbnail,
  getCachedThumbnail,
  getOfflineVideoBlobUrl,
  listOfflineVideoBlobs,
  OfflineVideoBlobSummary,
  saveOfflineVideoBlob,
} from '../lib/offlineStore';

type OfflineSceneKind =
  | 'cyber_city'
  | 'deep_nebula'
  | 'calm_ocean'
  | 'sunset_highway'
  | 'arctic_aurora'
  | 'forest_rain';

interface LibraryVideoItem {
  id: string;
  videoKey?: string;
  provider?: 'dailymotion' | 'youtube' | 'direct' | 'local';
  youtubeId?: string;
  dailymotionId?: string;
  directUrl?: string;
  title: string;
  titleEn?: string;
  channel: string;
  duration: string;
  durationSec: number;
  category: string;
  categoryEn?: string;
  scene: OfflineSceneKind;
  accent: string;
  quality: string;
  qualityEn?: string;
  views?: string;
  thumbnailUrl?: string;
  thumbnailDataUrl?: string;
  watchUrl?: string;
  embedUrl?: string;
  serverOfflineFileUrl?: string;
  localBlobId?: string;
  instantObjectUrl?: string;
  instantFile?: File;
  sizeBytes?: number;
  isDeviceFile?: boolean;
  isYouTube?: boolean;
  isSavedOffline?: boolean;
  ambientTrackUrl?: string;
}

interface ServerOfflineVideo {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
  thumbnailDataUrl?: string;
  watchUrl: string;
  fileSize: number;
  mimeType?: string;
  savedAt: string;
}

const OFFLINE_VIDEO_CATALOG: LibraryVideoItem[] = [
  {
    id: 'off-nature-costa',
    title: 'الغابات الاستوائية والشلالات — صوت حقيقي + 4K 60fps',
    titleEn: 'Tropical Rainforest & Waterfalls — Real Audio + 4K 60fps',
    channel: 'Astravex 4K Nature',
    duration: '05:14',
    durationSec: 314,
    category: 'طبيعة وفضاء',
    categoryEn: 'Nature & Space',
    scene: 'forest_rain',
    accent: '#10b981',
    quality: '4K 60fps',
    isSavedOffline: true,
    ambientTrackUrl: '/assets/aistudio/20261212_170832_905b8928.mp4',
  },
  {
    id: 'off-space-orbit',
    title: 'رحلة عبر المجرة والنجوم — محرك GPU مباشر',
    titleEn: 'Deep Galaxy & Stars Journey — Live GPU Engine',
    channel: 'Deep Space Lab',
    duration: '08:40',
    durationSec: 520,
    category: 'طبيعة وفضاء',
    categoryEn: 'Nature & Space',
    scene: 'deep_nebula',
    accent: '#8b5cf6',
    quality: '4K Ultra',
    isSavedOffline: true,
  },
  {
    id: 'off-cyber-night',
    title: 'مدينة المستقبل والأضواء الليلية — Cyberpunk 60fps',
    titleEn: 'Future Neon City Lights — Cyberpunk 60fps',
    channel: 'Astravex Gaming Showcase',
    duration: '04:30',
    durationSec: 270,
    category: 'ألعاب 60fps',
    categoryEn: 'Gaming 60fps',
    scene: 'cyber_city',
    accent: '#06b6d4',
    quality: '1080p 60fps',
    isSavedOffline: true,
  },
  {
    id: 'off-retro-drive',
    title: 'سباق الطريق السريع وقت الغروب — Synthwave 60fps',
    titleEn: 'Sunset Highway Race — Synthwave 60fps',
    channel: 'Arcade GPU Studio',
    duration: '06:15',
    durationSec: 375,
    category: 'ألعاب 60fps',
    categoryEn: 'Gaming 60fps',
    scene: 'sunset_highway',
    accent: '#f97316',
    quality: '4K 60fps',
    isSavedOffline: true,
  },
  {
    id: 'off-arctic-lights',
    title: 'الشفق القطبي فوق جبال الجليد — بدون إنترنت',
    titleEn: 'Arctic Aurora Over Ice Mountains — Offline',
    channel: 'Nordic Cinema',
    duration: '07:20',
    durationSec: 440,
    category: 'طبيعة وفضاء',
    categoryEn: 'Nature & Space',
    scene: 'arctic_aurora',
    accent: '#22c55e',
    quality: '4K HDR',
    isSavedOffline: true,
  },
  {
    id: 'off-ocean-waves',
    title: 'أمواج المحيط ومجرى الماء تحت القمر — صوت استرخاء حقيقي',
    titleEn: 'Ocean Waves & Moonlit Stream — Real Relaxing Audio',
    channel: 'Calm Ocean Audio',
    duration: '10:00',
    durationSec: 600,
    category: 'موسيقى وهدوء',
    categoryEn: 'Music & Relax',
    scene: 'calm_ocean',
    accent: '#0ea5e9',
    quality: '1080p Smooth',
    isSavedOffline: true,
    ambientTrackUrl: '/assets/aistudio/20261212_171059_37882dc1.mp4',
  },
  {
    id: 'off-rain-stream',
    title: 'أصوات المطر وجدول الماء الطبيعي — استرخاء بدون نت',
    titleEn: 'Natural Rain & Forest Stream — Offline Relax',
    channel: 'Astravex Nature Sounds',
    duration: '01:54',
    durationSec: 114,
    category: 'موسيقى وهدوء',
    categoryEn: 'Music & Relax',
    scene: 'forest_rain',
    accent: '#38bdf8',
    quality: 'HD Audio + 4K',
    isSavedOffline: true,
    ambientTrackUrl: '/assets/aistudio/20261212_171059_37882dc1.mp4',
  },
];

const YOUTUBE_FALLBACK_CATALOG: LibraryVideoItem[] = [
  {
    id: 'yt-jfKfPfyJRdk',
    videoKey: 'jfKfPfyJRdk',
    provider: 'youtube',
    youtubeId: 'jfKfPfyJRdk',
    title: 'lofi hip hop radio - beats to relax/study to',
    channel: 'Lofi Girl',
    duration: 'LIVE',
    durationSec: 3600,
    category: 'موسيقى وهدوء',
    categoryEn: 'Lofi & Relax',
    scene: 'cyber_city',
    accent: '#ff0000',
    quality: 'YouTube HD',
    views: '35K watching',
    thumbnailUrl: 'https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    embedUrl: 'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
    ambientTrackUrl: '/assets/aistudio/20261212_171059_37882dc1.mp4',
  },
  {
    id: 'yt-LXb3EKWsInQ',
    videoKey: 'LXb3EKWsInQ',
    provider: 'youtube',
    youtubeId: 'LXb3EKWsInQ',
    title: 'COSTA RICA IN 4K 60fps HDR (Ultra HD)',
    channel: 'Jacob + Katie Schwarz',
    duration: '5:14',
    durationSec: 314,
    category: 'طبيعة ووثائقيات 4K',
    categoryEn: '4K Nature',
    scene: 'forest_rain',
    accent: '#10b981',
    quality: '4K 60fps',
    views: '142M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    embedUrl: 'https://www.youtube-nocookie.com/embed/LXb3EKWsInQ?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
    ambientTrackUrl: '/assets/aistudio/20261212_170832_905b8928.mp4',
  },
  {
    id: 'yt-BHACKCNDMW8',
    videoKey: 'BHACKCNDMW8',
    provider: 'youtube',
    youtubeId: 'BHACKCNDMW8',
    title: '3 Hours of Amazing Nature Scenery & Relaxing Music 4K',
    channel: 'Cat Trumpet',
    duration: '3:02:11',
    durationSec: 1800,
    category: 'طبيعة ووثائقيات 4K',
    categoryEn: '4K Nature',
    scene: 'arctic_aurora',
    accent: '#0ea5e9',
    quality: '4K HDR',
    views: '48M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/BHACKCNDMW8/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=BHACKCNDMW8',
    embedUrl: 'https://www.youtube-nocookie.com/embed/BHACKCNDMW8?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
  {
    id: 'yt-aqz-KE-bpKQ',
    videoKey: 'aqz-KE-bpKQ',
    provider: 'youtube',
    youtubeId: 'aqz-KE-bpKQ',
    title: 'Big Buck Bunny 60fps 4K - Blender Open Movie',
    channel: 'Blender Foundation',
    duration: '10:34',
    durationSec: 634,
    category: 'ألعاب 60fps',
    categoryEn: 'Gaming 60fps',
    scene: 'sunset_highway',
    accent: '#f97316',
    quality: '4K 60fps',
    views: '24M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    embedUrl: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
  {
    id: 'yt-eRsGyueVLvQ',
    videoKey: 'eRsGyueVLvQ',
    provider: 'youtube',
    youtubeId: 'eRsGyueVLvQ',
    title: 'Sintel - Open Movie Project (Blender Foundation)',
    channel: 'Blender Foundation',
    duration: '14:48',
    durationSec: 888,
    category: 'أنمي Anime',
    categoryEn: 'Anime',
    scene: 'deep_nebula',
    accent: '#8b5cf6',
    quality: '1080p HD',
    views: '11M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/eRsGyueVLvQ/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    embedUrl: 'https://www.youtube-nocookie.com/embed/eRsGyueVLvQ?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
  {
    id: 'yt-YE7VzlLtp-4',
    videoKey: 'YE7VzlLtp-4',
    provider: 'youtube',
    youtubeId: 'YE7VzlLtp-4',
    title: 'Big Buck Bunny HD Animation',
    channel: 'Peach Open Movie',
    duration: '9:56',
    durationSec: 596,
    category: 'ألعاب 60fps',
    categoryEn: 'Gaming 60fps',
    scene: 'calm_ocean',
    accent: '#06b6d4',
    quality: 'HD',
    views: '18M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/YE7VzlLtp-4/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
    embedUrl: 'https://www.youtube-nocookie.com/embed/YE7VzlLtp-4?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
  {
    id: 'yt-5qap5aO4i9A',
    videoKey: '5qap5aO4i9A',
    provider: 'youtube',
    youtubeId: '5qap5aO4i9A',
    title: 'Chillhop & Ambient Study Beats Stream',
    channel: 'Lofi Beats',
    duration: '1:00:00',
    durationSec: 3600,
    category: 'موسيقى وهدوء',
    categoryEn: 'Lofi & Relax',
    scene: 'cyber_city',
    accent: '#ff0000',
    quality: 'YouTube HD',
    views: '62M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
    embedUrl: 'https://www.youtube-nocookie.com/embed/5qap5aO4i9A?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
  {
    id: 'yt-JkaxUblCGz0',
    videoKey: 'JkaxUblCGz0',
    provider: 'youtube',
    youtubeId: 'JkaxUblCGz0',
    title: 'Our Planet | Forests | Full Episode (4K Documentary)',
    channel: 'Netflix Documentary',
    duration: '48:18',
    durationSec: 2898,
    category: 'طبيعة ووثائقيات 4K',
    categoryEn: '4K Nature',
    scene: 'forest_rain',
    accent: '#22c55e',
    quality: '4K Documentary',
    views: '39M views',
    thumbnailUrl: 'https://i.ytimg.com/vi/JkaxUblCGz0/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/watch?v=JkaxUblCGz0',
    embedUrl: 'https://www.youtube-nocookie.com/embed/JkaxUblCGz0?autoplay=1&rel=0&modestbranding=1&playsinline=1',
    isYouTube: true,
  },
];

const YOUTUBE_TOPIC_CHIPS: Array<{ id: string; labelAr: string; labelEn: string; query: string }> = [
  { id: 'all', labelAr: 'الكل · YouTube شائع', labelEn: 'All · YouTube Live', query: '' },
  { id: 'saved', labelAr: 'المحفوظ بدون نت', labelEn: 'Saved Offline', query: '__saved__' },
  { id: 'gaming', labelAr: 'ألعاب 60fps', labelEn: 'Gaming 60fps', query: 'pc gaming 4k 60fps gameplay' },
  { id: 'anime', labelAr: 'أنمي Anime', labelEn: 'Anime', query: 'anime amv 4k opening' },
  { id: 'coding', labelAr: 'برمجة وتقنية', labelEn: 'Coding & Tech', query: 'programming software tech review' },
  { id: 'nature', labelAr: 'طبيعة ووثائقيات 4K', labelEn: '4K Nature', query: '4k hdr nature documentary' },
  { id: 'lofi', labelAr: 'موسيقى وهدوء', labelEn: 'Lofi & Relax', query: 'lofi hip hop chill beats' },
  { id: 'sports', labelAr: 'رياضة', labelEn: 'Sports', query: 'football highlights 4k' },
];

interface VideoLibraryViewProps {
  deviceSpeed: DeviceSpeedProfile;
  isOffline: boolean;
  onOpenUrl?: (url: string) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  language?: AppLanguage;
  isDark?: boolean;
  isTabActive?: boolean;
  tabMuted?: boolean;
}

export const VideoLibraryView: React.FC<VideoLibraryViewProps> = ({
  isOffline,
  isFullscreen = false,
  onToggleFullscreen,
  language = 'en',
  isDark = true,
  isTabActive = true,
  tabMuted = false,
}) => {
  const t = getTranslations(language);
  const dir = getLanguageDir(language);
  const isAr = language === 'ar';
  const hwCaps = useMemo(() => detectHardwareVideoCapabilities(), []);

  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [ytVideos, setYtVideos] = useState<LibraryVideoItem[]>(() => {
    try {
      localStorage.removeItem('astravex_yt_feed_cache_v1');
      const raw = localStorage.getItem('astravex_yt_feed_cache_v2');
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed.filter(
          (v: any) => v && v.provider !== 'dailymotion' && !String(v.id || '').startsWith('dm_')
        );
        if (clean.length > 0) return clean;
      }
    } catch {}
    return YOUTUBE_FALLBACK_CATALOG;
  });
  const [ytLoading, setYtLoading] = useState(false);
  const [ytSourceLabel, setYtSourceLabel] = useState<string>('');
  const [bookmarkedVideos, setBookmarkedVideos] = useState<LibraryVideoItem[]>(() => {
    try {
      const raw = localStorage.getItem('astravex_yt_bookmarks_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [upscale4k, setUpscale4k] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vortex_video_4k_upscale');
      return saved === '1';
    } catch {
      return false;
    }
  });

  // Watch Page state
  const [activeVideo, setActiveVideo] = useState<LibraryVideoItem | null>(null);
  const [activeMediaUrl, setActiveMediaUrl] = useState<string | null>(null);
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);
  const [resolvingStream, setResolvingStream] = useState(false);

  const [cinemaPlaying, setCinemaPlaying] = useState(true);
  const [cinemaSpeed, setCinemaSpeed] = useState<number>(1);
  const [cinemaRes, setCinemaRes] = useState<'480p' | '720p' | '1080p' | '4k'>('720p');
  const [cinemaTime, setCinemaTime] = useState(0);
  const [cinemaAudioOn, setCinemaAudioOn] = useState(false);

  const [localSavedVideos, setLocalSavedVideos] = useState<OfflineVideoBlobSummary[]>([]);
  const [serverOfflineVideos, setServerOfflineVideos] = useState<ServerOfflineVideo[]>([]);
  const [instantSessionVideos, setInstantSessionVideos] = useState<LibraryVideoItem[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [batchSaving, setBatchSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const iframeElRef = useRef<HTMLIFrameElement | null>(null);
  const wasVideoPlayingRef = useRef<boolean>(false);
  const wasCinemaPlayingRef = useRef<boolean>(false);
  const isTabActiveRef = useRef<boolean>(isTabActive);
  isTabActiveRef.current = isTabActive;
  const tabMutedRef = useRef<boolean>(tabMuted);
  tabMutedRef.current = tabMuted;
  const timeAccRef = useRef<number>(0);
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const ambientAudioRef = useRef<{
    ctx?: AudioContext;
    oscs?: OscillatorNode[];
    mediaEl?: HTMLVideoElement;
  } | null>(null);

  const ensureYouTubeJsApiUrl = useCallback((rawUrl: string): string => {
    try {
      const u = new URL(rawUrl);
      if (u.hostname.includes('youtube')) {
        u.searchParams.set('enablejsapi', '1');
      }
      return u.toString();
    } catch {
      return rawUrl;
    }
  }, []);

  const postYouTubeCmd = useCallback((func: string) => {
    try {
      iframeElRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args: '' }),
        '*'
      );
    } catch {}
  }, []);

  // Keep video/audio playing in background tabs cleanly so sound continues across tabs unless muted or paused by user
  useEffect(() => {
    if (!activeVideo || !isTabActive) return;
    if (videoElRef.current) {
      videoElRef.current.muted = Boolean(tabMutedRef.current);
    }
    if (activeEmbedUrl) {
      postYouTubeCmd(tabMutedRef.current ? 'mute' : 'unMute');
    }
  }, [isTabActive, activeVideo, activeEmbedUrl, postYouTubeCmd]);

  // Strict icon-only tab mute synchronization
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.muted = Boolean(tabMuted);
    }
    if (activeEmbedUrl) {
      postYouTubeCmd(tabMuted ? 'mute' : 'unMute');
    }
    if (ambientAudioRef.current?.mediaEl) {
      ambientAudioRef.current.mediaEl.muted = Boolean(tabMuted);
    }
  }, [tabMuted, activeMediaUrl, activeEmbedUrl, postYouTubeCmd]);

  useEffect(() => {
    try {
      localStorage.setItem('vortex_video_4k_upscale', upscale4k ? '1' : '0');
    } catch {}
  }, [upscale4k]);

  const loadSavedLibraries = useCallback(async () => {
    try {
      const idbList = await listOfflineVideoBlobs();
      setLocalSavedVideos(idbList);
    } catch {}
    try {
      const cachedSrvRaw = localStorage.getItem('astravex_srv_offline_videos_cache_v1');
      if (cachedSrvRaw) {
        const cachedSrv = JSON.parse(cachedSrvRaw);
        if (Array.isArray(cachedSrv) && cachedSrv.length > 0) {
          setServerOfflineVideos((prev) => (prev.length > 0 ? prev : cachedSrv));
        }
      }
    } catch {}
    try {
      const r = await fetch('/api/videos/offline-list');
      if (!r.ok) return;
      const srvRes = await r.json().catch(() => null);
      if (srvRes && Array.isArray(srvRes.videos)) {
        setServerOfflineVideos(srvRes.videos);
        try {
          localStorage.setItem('astravex_srv_offline_videos_cache_v1', JSON.stringify(srvRes.videos));
        } catch {}
      }
    } catch {}
  }, []);

  useEffect(() => {
    void loadSavedLibraries();
  }, [loadSavedLibraries]);

  const fetchYouTubeCatalog = useCallback(
    async (queryStr: string) => {
      if (isOffline) return;
      setYtLoading(true);
      try {
        const params = new URLSearchParams();
        if (queryStr.trim()) params.set('q', queryStr.trim());
        const res = await fetch(`/api/videos/search?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.videos)) {
          const mapped: LibraryVideoItem[] = data.videos.map((v: any) => {
            const rawKey = String(v.videoId || '');
            const prov: 'dailymotion' | 'youtube' | 'direct' =
              v.provider === 'dailymotion' || rawKey.startsWith('dm_')
                ? 'dailymotion'
                : v.provider === 'direct' || rawKey.startsWith('url_')
                ? 'direct'
                : 'youtube';
            const dmId = v.dailymotionId || (rawKey.startsWith('dm_') ? rawKey.slice(3) : undefined);
            const ytId = prov === 'youtube' ? rawKey : undefined;
            return {
              id: prov === 'youtube' ? `yt-${rawKey}` : rawKey,
              videoKey: rawKey,
              provider: prov,
              youtubeId: ytId,
              dailymotionId: dmId,
              directUrl: v.directUrl ? String(v.directUrl) : undefined,
              title: String(v.title || 'HD Video'),
              channel: String(v.channel || (prov === 'dailymotion' ? 'Dailymotion HD' : 'YouTube')),
              duration: String(v.duration || 'HD'),
              durationSec: Number(v.durationSec || 240),
              category: String(v.category || (isAr ? 'مكتبة الفيديو' : 'Video Library')),
              scene: 'cyber_city',
              accent: prov === 'dailymotion' ? '#0ea5e9' : prov === 'direct' ? '#10b981' : '#ff0000',
              quality: prov === 'dailymotion' ? (isAr ? 'HD · جاهز بدون نت' : 'HD · Offline Ready') : prov === 'direct' ? (isAr ? 'MP4 مباشر' : 'Direct MP4') : 'YouTube HD',
              views: v.views ? String(v.views) : undefined,
              thumbnailUrl:
                v.thumbnail ||
                (prov === 'youtube' && ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : ''),
              watchUrl:
                v.watchUrl ||
                (prov === 'dailymotion' && dmId
                  ? `https://www.dailymotion.com/video/${dmId}`
                  : ytId
                  ? `https://www.youtube.com/watch?v=${ytId}`
                  : undefined),
              embedUrl:
                v.embedUrl ||
                (prov === 'dailymotion' && dmId
                  ? `https://www.dailymotion.com/embed/video/${dmId}?autoplay=1`
                  : ytId
                  ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
                  : undefined),
              isYouTube: prov === 'youtube',
            };
          });
          setYtVideos(mapped);
          setYtSourceLabel(String(data.source || 'youtube'));
          try {
            localStorage.setItem(
              'astravex_yt_feed_cache_v2',
              JSON.stringify(mapped.slice(0, 40))
            );
          } catch {}
          // Quietly pre-cache all YouTube thumbnails into IndexedDB so every video stays rich offline
          void (async () => {
            const thumbQueue = mapped.filter((m) => m.thumbnailUrl).slice(0, 24);
            for (let i = 0; i < thumbQueue.length; i += 4) {
              await Promise.allSettled(
                thumbQueue.slice(i, i + 4).map((m) => cacheRemoteThumbnail(m.id, m.thumbnailUrl!))
              );
            }
          })();
        }
      } catch {
        // silent fallback to cached & offline saved items
      } finally {
        setYtLoading(false);
      }
    },
    [isOffline]
  );

  // Initial live YouTube fetch on mount when online
  useEffect(() => {
    if (!isOffline) {
      void fetchYouTubeCatalog('');
    }
  }, [isOffline, fetchYouTubeCatalog]);

  const stopAmbientAudio = useCallback(() => {
    const cur = ambientAudioRef.current;
    if (!cur) return;
    if (cur.mediaEl) {
      try {
        cur.mediaEl.pause();
        cur.mediaEl.removeAttribute('src');
        cur.mediaEl.load();
      } catch {}
    }
    if (cur.oscs) {
      cur.oscs.forEach((o) => {
        try {
          o.stop();
        } catch {}
      });
    }
    if (cur.ctx) {
      cur.ctx.close().catch(() => {});
    }
    ambientAudioRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      stopAmbientAudio();
    };
  }, [stopAmbientAudio]);

  useEffect(() => {
    const shouldPlay =
      Boolean(activeVideo) &&
      !activeMediaUrl &&
      !activeEmbedUrl &&
      cinemaAudioOn &&
      cinemaPlaying &&
      !tabMuted;
    if (!shouldPlay) {
      stopAmbientAudio();
      return;
    }

    const startSynthesizedChords = () => {
      if (ambientAudioRef.current) return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        const master = ctx.createGain();
        master.gain.value = 0.045;
        filter.connect(master);
        master.connect(ctx.destination);

        const chordFreqs = [130.81, 196.0, 246.94, 329.63];
        const oscs = chordFreqs.map((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq;
          osc.detune.value = (idx - 1.5) * 4;
          osc.connect(filter);
          osc.start();
          return osc;
        });
        ambientAudioRef.current = { ctx, oscs };
      } catch {}
    };

    const trackUrl = activeVideo?.ambientTrackUrl;
    if (trackUrl && typeof document !== 'undefined') {
      if (ambientAudioRef.current?.mediaEl) {
        if (ambientAudioRef.current.mediaEl.getAttribute('data-track') === trackUrl) {
          return;
        }
        stopAmbientAudio();
      }
      try {
        const media = document.createElement('video');
        media.src = trackUrl;
        media.setAttribute('data-track', trackUrl);
        media.loop = true;
        media.playsInline = true;
        media.volume = 0.72;
        media.muted = false;
        ambientAudioRef.current = { mediaEl: media };
        media.play().catch(() => {
          if (ambientAudioRef.current?.mediaEl === media) {
            stopAmbientAudio();
            startSynthesizedChords();
          }
        });
        return;
      } catch {}
    }

    startSynthesizedChords();
  }, [activeVideo, activeMediaUrl, activeEmbedUrl, cinemaAudioOn, cinemaPlaying, tabMuted, stopAmbientAudio]);

  const getRemoteKey = (item: LibraryVideoItem): string | undefined =>
    item.videoKey || item.youtubeId || (item.dailymotionId ? `dm_${item.dailymotionId}` : undefined);

  const savedYouTubeIds = useMemo(() => {
    const s = new Set<string>();
    for (const srv of serverOfflineVideos) {
      s.add(srv.videoId);
      s.add(`yt-${srv.videoId}`);
    }
    for (const loc of localSavedVideos) {
      if (loc.id.startsWith('yt-')) s.add(loc.id.slice(3));
      s.add(loc.id);
    }
    return s;
  }, [serverOfflineVideos, localSavedVideos]);

  const savedUnifiedItems = useMemo<LibraryVideoItem[]>(() => {
    const byId = new Map<string, LibraryVideoItem>();

    // Server-side offline MP4s (Dailymotion, Direct MP4, YouTube mirrors)
    for (const srv of serverOfflineVideos) {
      const isDm = srv.videoId.startsWith('dm_');
      const isUrl = srv.videoId.startsWith('url_');
      const itemId = isDm || isUrl ? srv.videoId : `yt-${srv.videoId}`;
      byId.set(itemId, {
        id: itemId,
        videoKey: srv.videoId,
        provider: isDm ? 'dailymotion' : isUrl ? 'direct' : 'youtube',
        youtubeId: !isDm && !isUrl ? srv.videoId : undefined,
        dailymotionId: isDm ? srv.videoId.slice(3) : undefined,
        title: srv.title,
        channel: srv.channel || (isAr ? 'محفوظ بدون نت' : 'Saved Offline'),
        duration: srv.duration || 'HD',
        durationSec: 240,
        category: isAr ? 'المحفوظ بدون نت' : 'Saved Offline',
        scene: 'cyber_city',
        accent: '#10b981',
        quality: `${((srv.fileSize || 0) / (1024 * 1024)).toFixed(1)} MB · Offline MP4`,
        thumbnailUrl: srv.thumbnailDataUrl || srv.thumbnail,
        thumbnailDataUrl: srv.thumbnailDataUrl,
        watchUrl: srv.watchUrl,
        embedUrl: isDm
          ? `https://www.dailymotion.com/embed/video/${srv.videoId.slice(3)}?autoplay=1`
          : !isUrl
          ? `https://www.youtube-nocookie.com/embed/${srv.videoId}?autoplay=1&rel=0`
          : undefined,
        serverOfflineFileUrl: `/api/videos/offline-file/${encodeURIComponent(srv.videoId)}`,
        sizeBytes: srv.fileSize,
        isYouTube: !isDm && !isUrl,
        isSavedOffline: true,
      });
    }

    // Browser IndexedDB saved videos (local files + mirrored offline MP4 blobs — works 100% with ZERO network!)
    for (const loc of localSavedVideos) {
      const existing = byId.get(loc.id);
      if (existing) {
        existing.localBlobId = loc.id;
        continue;
      }
      const isDm = loc.id.startsWith('dm_');
      const isUrl = loc.id.startsWith('url_');
      const ytId = loc.id.startsWith('yt-') ? loc.id.slice(3) : undefined;
      byId.set(loc.id, {
        id: loc.id,
        videoKey: ytId || (isDm || isUrl ? loc.id : undefined),
        provider: loc.isLocalFile ? 'local' : isDm ? 'dailymotion' : isUrl ? 'direct' : 'youtube',
        youtubeId: ytId,
        dailymotionId: isDm ? loc.id.slice(3) : undefined,
        title: loc.title,
        channel: loc.channel || (isAr ? 'ملف محفوظ على جهازك' : 'Saved on your device'),
        duration: loc.duration || 'HD',
        durationSec: 180,
        category: isAr ? 'المحفوظ بدون نت' : 'Saved Offline',
        scene: 'cyber_city',
        accent: '#10b981',
        quality: `${(loc.sizeBytes / (1024 * 1024)).toFixed(1)} MB · Offline MP4`,
        localBlobId: loc.id,
        thumbnailDataUrl: loc.thumbnailDataUrl,
        watchUrl: loc.watchUrl,
        sizeBytes: loc.sizeBytes,
        isDeviceFile: loc.isLocalFile,
        isYouTube: Boolean(ytId),
        isSavedOffline: true,
      });
    }

    return Array.from(byId.values());
  }, [serverOfflineVideos, localSavedVideos, isAr]);

  const combinedFeedVideos = useMemo<LibraryVideoItem[]>(() => {
    const savedMap = new Map(savedUnifiedItems.map((x) => [x.id, x]));
    const baseFeed = ytVideos.length > 0 ? ytVideos : YOUTUBE_FALLBACK_CATALOG;
    const liveAnnotated = baseFeed.map((v) => {
      const savedVersion = savedMap.get(v.id);
      return savedVersion
        ? {
            ...v,
            isSavedOffline: true,
            serverOfflineFileUrl: savedVersion.serverOfflineFileUrl,
            localBlobId: savedVersion.localBlobId,
          }
        : v;
    });

    if (selectedTopic === 'saved') {
      const mergedSaved = new Map<string, LibraryVideoItem>();
      for (const item of [...instantSessionVideos, ...savedUnifiedItems, ...bookmarkedVideos]) {
        if (!mergedSaved.has(item.id)) mergedSaved.set(item.id, item);
      }
      return [...Array.from(mergedSaved.values()), ...OFFLINE_VIDEO_CATALOG];
    }

    const liveIds = new Set(liveAnnotated.map((x) => x.id));
    const extraSaved = savedUnifiedItems.filter((x) => !liveIds.has(x.id));
    if (isOffline) {
      // Offline: always show all saved videos, bookmarks, and bundled offline MP4 showcase videos first!
      const mergedOffline = new Map<string, LibraryVideoItem>();
      for (const item of [
        ...instantSessionVideos,
        ...savedUnifiedItems,
        ...bookmarkedVideos,
        ...OFFLINE_VIDEO_CATALOG,
        ...liveAnnotated,
      ]) {
        if (!mergedOffline.has(item.id)) mergedOffline.set(item.id, item);
      }
      return Array.from(mergedOffline.values());
    }
    // Online: keep YouTube video order intact with saved extras appended cleanly
    return [...instantSessionVideos, ...liveAnnotated, ...extraSaved];
  }, [selectedTopic, instantSessionVideos, savedUnifiedItems, bookmarkedVideos, ytVideos, isOffline]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isUrl = /^https?:\/\/|youtube\.com|youtu\.be|dailymotion\.com|dai\.ly/i.test(q);
    if (!q || isUrl) return combinedFeedVideos;
    if (!isOffline) return combinedFeedVideos;
    return combinedFeedVideos.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [combinedFeedVideos, searchQuery, isOffline]);

  const persistVideoToOfflineStores = useCallback(
    async (item: LibraryVideoItem): Promise<{ ok: boolean; offlineFileUrl?: string; error?: string }> => {
      const remoteKey = getRemoteKey(item);
      if (!remoteKey) return { ok: false, error: isAr ? 'هذا الفيديو جاهز محلياً بالفعل' : 'This video is already ready locally' };
      const res = await fetch('/api/videos/offline-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: remoteKey,
          provider: item.provider,
          dailymotionId: item.dailymotionId,
          directUrl: item.directUrl,
          title: item.title,
          channel: item.channel,
          duration: item.duration,
          thumbnail: item.thumbnailUrl,
          watchUrl: item.watchUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return { ok: false, error: data?.error || (isAr ? 'تعذر حفظ الفيديو بدون نت' : 'Could not save video offline') };
      }

      const offlineFileUrl = `/api/videos/offline-file/${encodeURIComponent(remoteKey)}`;
      const blobId = item.id || remoteKey;
      try {
        const blobRes = await fetch(offlineFileUrl);
        if (blobRes.ok) {
          const blob = await blobRes.blob();
          if (blob.size > 4096 && blob.size <= 125 * 1024 * 1024) {
            await saveOfflineVideoBlob({
              id: blobId,
              title: item.title,
              channel: `${item.channel} · ${isAr ? 'بدون نت' : 'Offline'}`,
              duration: item.duration,
              thumbnailDataUrl: data.video?.thumbnailDataUrl || item.thumbnailDataUrl || '',
              watchUrl: item.watchUrl || offlineFileUrl,
              mimeType: data.video?.mimeType || blob.type || 'video/mp4',
              sizeBytes: blob.size,
              savedAt: Date.now(),
              isLocalFile: false,
              blob,
            });
          }
        }
      } catch {}

      await loadSavedLibraries();
      return { ok: true, offlineFileUrl };
    },
    [loadSavedLibraries]
  );

  const saveYouTubeBookmark = useCallback((item: LibraryVideoItem) => {
    setBookmarkedVideos((prev) => {
      const next = [{ ...item, isSavedOffline: false }, ...prev.filter((x) => x.id !== item.id)].slice(0, 60);
      try {
        localStorage.setItem('astravex_yt_bookmarks_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const bookmarkedIds = useMemo(() => new Set(bookmarkedVideos.map((v) => v.id)), [bookmarkedVideos]);

  // 1-Click Batch Save: save direct-MP4/Dailymotion videos offline or bookmark exact YouTube videos without replacing them
  const handleBatchSaveOffline = async () => {
    if (isOffline || batchSaving) return;
    const targets = ytVideos
      .filter((v) => !savedYouTubeIds.has(v.id) && !bookmarkedIds.has(v.id))
      .slice(0, 6);
    if (targets.length === 0) {
      setFeedbackMsg(
        language === 'ar' ? 'جميع الفيديوهات الحالية محفوظة بالفعل ✓' : 'Videos already saved ✓'
      );
      return;
    }
    setBatchSaving(true);
    let mp4Saved = 0;
    let bookmarkedCount = 0;
    try {
      for (const item of targets) {
        setSavingId(item.id);
        if (item.directUrl || item.provider === 'dailymotion') {
          const r = await persistVideoToOfflineStores(item);
          if (r.ok) {
            mp4Saved++;
            continue;
          }
        }
        saveYouTubeBookmark(item);
        bookmarkedCount++;
      }
      setFeedbackMsg(
        language === 'ar'
          ? mp4Saved > 0
            ? `تم حفظ ${mp4Saved} فيديو MP4 بدون نت و ${bookmarkedCount} في المحفوظات ✓`
            : `تم حفظ ${bookmarkedCount} فيديوهات في المحفوظات بدون تغيير أي فيديو ✓`
          : `Saved ${mp4Saved} offline MP4 and ${bookmarkedCount} YouTube bookmarks ✓`
      );
    } finally {
      setSavingId(null);
      setBatchSaving(false);
    }
  };

  // Play video: Local files first -> Exact YouTube Embed directly when online -> Offline MP4 only when offline or non-YouTube
  const handleWatchVideo = async (item: LibraryVideoItem) => {
    setFeedbackMsg(null);
    timeAccRef.current = 0;
    setCinemaTime(0);
    setCinemaPlaying(true);
    if (item.ambientTrackUrl) {
      setCinemaAudioOn(true);
    }
    setActiveVideo(item);
    setActiveMediaUrl(null);
    setActiveEmbedUrl(null);

    if (item.instantObjectUrl) {
      setActiveMediaUrl(item.instantObjectUrl);
      return;
    }

    if (item.isDeviceFile) {
      const localEntry = await getOfflineVideoBlobUrl(item.localBlobId || item.id);
      if (localEntry?.url) {
        setActiveMediaUrl(localEntry.url);
        return;
      }
    }

    // Online YouTube videos ALWAYS play directly from official YouTube embed (never substituted!)
    if (!isOffline && item.provider === 'youtube' && item.embedUrl) {
      setActiveEmbedUrl(ensureYouTubeJsApiUrl(item.embedUrl));
      return;
    }

    if (item.directUrl && !isOffline) {
      setActiveMediaUrl(`/api/videos/stream-proxy?url=${encodeURIComponent(item.directUrl)}`);
      return;
    }

    const remoteKey = getRemoteKey(item);
    const blobCandidates = Array.from(
      new Set([item.localBlobId, item.id, remoteKey, item.youtubeId ? `yt-${item.youtubeId}` : undefined].filter(Boolean) as string[])
    );
    for (const cid of blobCandidates) {
      const entry = await getOfflineVideoBlobUrl(cid);
      if (entry?.url) {
        setActiveMediaUrl(entry.url);
        return;
      }
    }

    if (item.serverOfflineFileUrl) {
      setActiveMediaUrl(item.serverOfflineFileUrl);
      return;
    }

    if (remoteKey) {
      const matchedSrv = serverOfflineVideos.find((v) => v.videoId === remoteKey);
      if (matchedSrv) {
        setActiveMediaUrl(`/api/videos/offline-file/${encodeURIComponent(remoteKey)}`);
        return;
      }
    }

    if (item.ambientTrackUrl && (isOffline || item.id.startsWith('off-'))) {
      setActiveMediaUrl(item.ambientTrackUrl);
      return;
    }

    if (!isOffline && item.embedUrl) {
      setActiveEmbedUrl(ensureYouTubeJsApiUrl(item.embedUrl));
      return;
    }

    if (isOffline && remoteKey) {
      setFeedbackMsg(
        language === 'ar'
          ? 'تم فتح وضع السينما المحفوظ لهذا الفيديو — الفيديوهات المحلية وروابط MP4 المباشرة تعمل بصوت وصورة كاملة بدون نت.'
          : 'Playing in Offline Cinema preview — local files and direct MP4s play natively offline.'
      );
    }
  };

  const handleResolveDirectStream = async (item: LibraryVideoItem) => {
    const remoteKey = getRemoteKey(item);
    if (!remoteKey) return;
    setResolvingStream(true);
    try {
      const r = await fetch(`/api/videos/stream-resolve?videoId=${encodeURIComponent(remoteKey)}`);
      const d = await r.json().catch(() => ({}));
      if (r.ok && d?.streamUrl) {
        setActiveEmbedUrl(null);
        setActiveMediaUrl(d.streamUrl);
        setFeedbackMsg(
          language === 'ar'
            ? 'تم تشغيل نفس الفيديو بمشغل HTML5 المباشر ✓'
            : 'Switched to direct HTML5 MP4 player ✓'
        );
      } else {
        setFeedbackMsg(
          language === 'ar'
            ? 'البث المباشر غير متاح من YouTube لهذا المقطع — مستمر التشغيل عبر مشغل YouTube الرسمي.'
            : 'Direct MP4 unavailable — staying on official YouTube player.'
        );
      }
    } catch {
      setFeedbackMsg(language === 'ar' ? 'تعذر جلب البث المباشر حالياً' : 'Stream resolve failed');
    } finally {
      setResolvingStream(false);
    }
  };

  // Save video: NEVER replace or swap the currently playing YouTube video!
  const handleSaveYouTubeOffline = async (item: LibraryVideoItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const remoteKey = getRemoteKey(item);
    if (!remoteKey) return;
    setSavingId(item.id);
    setFeedbackMsg(null);
    try {
      const result = await persistVideoToOfflineStores(item);
      if (!result.ok || !result.offlineFileUrl) {
        // Save exact YouTube video into Bookmarks/Saved tab without changing the video!
        saveYouTubeBookmark(item);
        setFeedbackMsg(
          language === 'ar'
            ? `تم حفظ "${item.title}" في قائمة المحفوظات (بدون تغيير الفيديو) ✓`
            : `Saved "${item.title}" to Saved Library without changing the video ✓`
        );
        return;
      }

      if (activeVideo?.id === item.id) {
        setActiveVideo((prev) =>
          prev
            ? {
                ...prev,
                isSavedOffline: true,
                serverOfflineFileUrl: result.offlineFileUrl,
              }
            : prev
        );
      }
      setFeedbackMsg(
        language === 'ar'
          ? `تم حفظ "${item.title}" كملف MP4 حقيقي للمشاهدة بدون نت ✓`
          : `Saved "${item.title}" as real MP4 for offline playback ✓`
      );
    } catch {
      saveYouTubeBookmark(item);
      setFeedbackMsg(
        language === 'ar' ? `تم حفظ "${item.title}" في المحفوظات ✓` : 'Saved to Saved Library ✓'
      );
    } finally {
      setSavingId(null);
    }
  };

  // Instant Local File Open via ObjectURL
  const handlePickInstantFiles = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('video/') || /\.(mp4|webm|mkv|mov|m4v|avi)$/i.test(f.name)
    );
    if (files.length === 0) return;

    const added: LibraryVideoItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = `local-${file.name}-${file.size}-${file.lastModified}`;
      const objectUrl = URL.createObjectURL(file);
      const { thumbnailDataUrl, durationText } = await extractVideoFrameThumbnail(file, file.name);
      added.push({
        id,
        title: file.name.replace(/\.[^.]+$/, ''),
        channel: isAr ? 'ملف جهازك · تشغيل مباشر بدون نت' : 'Your Device File · Direct Offline Playback',
        duration: durationText,
        durationSec: 180,
        category: isAr ? 'المحفوظ بدون نت' : 'Saved Offline',
        scene: 'cyber_city',
        accent: '#10b981',
        quality: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        instantObjectUrl: objectUrl,
        instantFile: file,
        thumbnailDataUrl,
        sizeBytes: file.size,
        isDeviceFile: true,
        isSavedOffline: true,
      });
    }

    setInstantSessionVideos((prev) => {
      const existingIds = new Set(added.map((a) => a.id));
      return [...added, ...prev.filter((p) => !existingIds.has(p.id))];
    });

    if (added[0]) {
      setActiveEmbedUrl(null);
      setActiveMediaUrl(added[0].instantObjectUrl || null);
      setActiveVideo(added[0]);
      setCinemaPlaying(true);
    }

    // Automatically persist local videos (<= 250 MB) into IndexedDB so they remain available offline & after refresh
    let persistedCount = 0;
    for (const item of added) {
      if (item.instantFile && item.instantFile.size <= 250 * 1024 * 1024) {
        try {
          await saveOfflineVideoBlob({
            id: item.id,
            title: item.title,
            channel: `${isAr ? 'ملف جهازك' : 'Device File'} · ${(item.instantFile.size / (1024 * 1024)).toFixed(1)} MB`,
            duration: item.duration,
            thumbnailDataUrl: item.thumbnailDataUrl || '',
            watchUrl: `local://${item.id}`,
            mimeType: item.instantFile.type || 'video/mp4',
            sizeBytes: item.instantFile.size,
            savedAt: Date.now(),
            isLocalFile: true,
            blob: item.instantFile,
          });
          persistedCount++;
        } catch {}
      }
    }
    if (persistedCount > 0) {
      await loadSavedLibraries();
      setFeedbackMsg(
        language === 'ar'
          ? `تم حفظ ${persistedCount} فيديو تلقائياً في المكتبة للمشاهدة بدون نت ✓`
          : `Auto-saved ${persistedCount} video(s) to Offline Library ✓`
      );
    }
  };

  const handleOptionalSaveLocal = async (item: LibraryVideoItem) => {
    if (!item.instantFile) return;
    setSavingId(item.id);
    try {
      const file = item.instantFile;
      await saveOfflineVideoBlob({
        id: item.id,
        title: item.title,
        channel: `${isAr ? 'ملف جهازك' : 'Device File'} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        duration: item.duration,
        thumbnailDataUrl: item.thumbnailDataUrl || '',
        watchUrl: `local://${item.id}`,
        mimeType: file.type || 'video/mp4',
        sizeBytes: file.size,
        savedAt: Date.now(),
        isLocalFile: true,
        blob: file,
      });
      await loadSavedLibraries();
      setFeedbackMsg(
        language === 'ar'
          ? `تم حفظ "${item.title}" للمشاهدة الدائمة بدون نت ✓`
          : `Saved "${item.title}" offline ✓`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteSaved = async (item: LibraryVideoItem) => {
    if (activeVideo?.id === item.id) {
      setActiveVideo(null);
      setActiveMediaUrl(null);
      setActiveEmbedUrl(null);
    }
    setInstantSessionVideos((prev) => prev.filter((v) => v.id !== item.id));
    setBookmarkedVideos((prev) => {
      const next = prev.filter((v) => v.id !== item.id);
      try {
        localStorage.setItem('astravex_yt_bookmarks_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    const remoteKey = getRemoteKey(item);
    if (remoteKey) {
      await fetch('/api/videos/offline-remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId: remoteKey }),
      }).catch(() => {});
    }
    await deleteOfflineVideoBlob(item.id);
    if (remoteKey && remoteKey !== item.id) {
      await deleteOfflineVideoBlob(remoteKey);
    }
    await loadSavedLibraries();
  };

  // Cap procedural 2D canvas dimensions so it never stalls the browser with software 4K frame draws
  const canvasDimensions = useMemo(() => {
    if (cinemaRes === '4k' || cinemaRes === '1080p') return { w: 960, h: 540 };
    if (cinemaRes === '720p') return { w: 800, h: 450 };
    return { w: 640, h: 360 };
  }, [cinemaRes]);

  useEffect(() => {
    if (!activeVideo || activeMediaUrl || activeEmbedUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAcc = 0;
    let thumbImg: HTMLImageElement | null = null;
    let thumbLoaded = false;

    const loadPreviewImage = async () => {
      try {
        const cachedThumb =
          activeVideo.thumbnailDataUrl ||
          (await getCachedThumbnail(activeVideo.id)) ||
          activeVideo.thumbnailUrl;
        if (!cachedThumb) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          thumbImg = img;
          thumbLoaded = true;
        };
        img.src = cachedThumb.startsWith('data:')
          ? cachedThumb
          : `/api/videos/thumb-proxy?url=${encodeURIComponent(cachedThumb)}`;
      } catch {}
    };
    void loadPreviewImage();

    const stars = Array.from({ length: 120 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 373) % 1000) / 1000,
      z: 0.25 + ((i * 53) % 100) / 100,
      size: 1 + (i % 3),
    }));

    const raindrops = Array.from({ length: 90 }, (_, i) => ({
      x: ((i * 131) % 1000) / 1000,
      y: ((i * 419) % 1000) / 1000,
      speed: 0.45 + ((i * 29) % 60) / 100,
      len: 14 + (i % 24),
    }));

    const drawFrame = (tSec: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (thumbLoaded && thumbImg) {
        const zoom = 1 + Math.sin(tSec * 0.45) * 0.03;
        const dw = w * zoom;
        const dh = h * zoom;
        ctx.drawImage(thumbImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
        ctx.fillRect(0, 0, w, h);
      } else if (activeVideo.scene === 'cyber_city') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#070b1a');
        bg.addColorStop(0.55, '#12183a');
        bg.addColorStop(1, '#09111f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.28, 8, w * 0.72, h * 0.28, h * 0.24);
        sunGrad.addColorStop(0, 'rgba(56,189,248,0.85)');
        sunGrad.addColorStop(0.5, 'rgba(99,102,241,0.35)');
        sunGrad.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.28, h * 0.24, 0, Math.PI * 2);
        ctx.fill();

        const count = 20;
        const bw = w / count;
        for (let i = 0; i < count + 2; i++) {
          const idx = i % count;
          const bh = h * (0.24 + ((idx * 37) % 45) / 100);
          const bx = ((i * bw - ((tSec * 28) % bw)) + w) % (w + bw) - bw;
          const by = h * 0.76 - bh;
          ctx.fillStyle = idx % 2 === 0 ? '#0d1428' : '#111b36';
          ctx.fillRect(bx + 2, by, bw - 4, bh);

          ctx.fillStyle = idx % 3 === 0 ? 'rgba(34,211,238,0.65)' : 'rgba(129,140,248,0.55)';
          for (let wy = by + 12; wy < h * 0.72; wy += 18) {
            for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
              if (((wx + wy + Math.floor(tSec * 0.5)) % 5) !== 0) {
                ctx.fillRect(wx, wy, 5, 8);
              }
            }
          }
        }
        const road = ctx.createLinearGradient(0, h * 0.76, 0, h);
        road.addColorStop(0, '#071122');
        road.addColorStop(1, '#020617');
        ctx.fillStyle = road;
        ctx.fillRect(0, h * 0.76, w, h * 0.24);
      } else if (activeVideo.scene === 'deep_nebula') {
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.7);
        bg.addColorStop(0, '#1e1042');
        bg.addColorStop(0.55, '#0b0d24');
        bg.addColorStop(1, '#02030a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        for (const s of stars) {
          const px = ((s.x + tSec * 0.08 * s.z) % 1) * w;
          const py = s.y * h;
          const alpha = 0.4 + 0.6 * Math.sin(tSec * 2 + s.x * 10);
          ctx.fillStyle = `rgba(226,232,240,${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, s.size * s.z, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeVideo.scene === 'calm_ocean') {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.58);
        sky.addColorStop(0, '#040b1c');
        sky.addColorStop(1, '#0c274d');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.58);

        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(w * 0.76, h * 0.24, h * 0.08, 0, Math.PI * 2);
        ctx.fill();

        for (let layer = 0; layer < 6; layer++) {
          const baseY = h * (0.52 + layer * 0.085);
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 24) {
            const y = baseY + Math.sin(x * 0.012 + tSec * (1.1 + layer * 0.25) + layer) * (10 + layer * 2);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = `rgba(${10 + layer * 8}, ${70 + layer * 22}, ${130 + layer * 18}, 0.85)`;
          ctx.fill();
        }
      } else if (activeVideo.scene === 'sunset_highway') {
        const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
        sky.addColorStop(0, '#120824');
        sky.addColorStop(0.6, '#5b1a59');
        sky.addColorStop(1, '#f97316');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h * 0.56);

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.44, h * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#090714';
        ctx.fillRect(0, h * 0.56, w, h * 0.44);

        ctx.strokeStyle = 'rgba(236,72,153,0.55)';
        ctx.lineWidth = 1.5;
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * 24, h * 0.56);
          ctx.lineTo(w * 0.5 + i * 165, h);
          ctx.stroke();
        }
      } else if (activeVideo.scene === 'arctic_aurora') {
        ctx.fillStyle = '#030816';
        ctx.fillRect(0, 0, w, h);
        for (const s of stars.slice(0, 75)) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(s.x * w, s.y * h * 0.65, 1.8, 1.8);
        }
        for (let band = 0; band < 3; band++) {
          ctx.beginPath();
          for (let x = 0; x <= w; x += 20) {
            const y = h * (0.28 + band * 0.08) + Math.sin(x * 0.008 + tSec * (0.7 + band * 0.2)) * 45;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineWidth = 38;
          ctx.strokeStyle =
            band === 0 ? 'rgba(16,185,129,0.28)' : band === 1 ? 'rgba(6,182,212,0.24)' : 'rgba(139,92,246,0.2)';
          ctx.stroke();
        }
      } else {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#041a14');
        bg.addColorStop(1, '#092e24');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(167,243,208,0.45)';
        ctx.lineWidth = 1.5;
        for (const r of raindrops) {
          const rx = r.x * w;
          const ry = ((r.y + tSec * r.speed) % 1) * h;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 3, ry + r.len);
          ctx.stroke();
        }
      }

      // Draw crisp cinema title/waveform watermark overlay so any uncached offline video looks rich & interactive
      if (activeVideo.isYouTube || isOffline) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
        ctx.fillRect(w * 0.04, h * 0.06, Math.min(w * 0.72, 720), 66);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w * 0.04, h * 0.06, Math.min(w * 0.72, 720), 66);
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('ASTRAVEX OFFLINE CINEMA · GPU ENGINE', w * 0.055, h * 0.06 + 24);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.fillText(String(activeVideo.title || '').slice(0, 62), w * 0.055, h * 0.06 + 49);

        const bars = 28;
        for (let b = 0; b < bars; b++) {
          const barH = 8 + Math.abs(Math.sin(tSec * 3.2 + b * 0.45)) * 34;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.fillRect(w * 0.05 + b * 12, h * 0.72 - barH, 6, barH);
        }
        ctx.restore();
      }
    };

    let lastDraw = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;
      if (cinemaPlaying) {
        timeAccRef.current = (timeAccRef.current + dt * cinemaSpeed) % activeVideo.durationSec;
        uiSyncAcc += dt;
        if (uiSyncAcc >= 0.35) {
          uiSyncAcc = 0;
          setCinemaTime(timeAccRef.current);
        }
      }
      // Cap fallback 2D canvas to 30fps so it stays smooth and never causes browser lag
      if (now - lastDraw >= 33) {
        lastDraw = now;
        drawFrame(timeAccRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeVideo, activeMediaUrl, activeEmbedUrl, cinemaPlaying, cinemaSpeed, canvasDimensions]);

  const formatTime = (secs: number) => {
    const s = Math.max(0, Math.floor(secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // GPU-composited filter (avoids CPU-heavy SVG feConvolveMatrix readback lag on <video>)
  const video4kStyle: React.CSSProperties | undefined = upscale4k
    ? { filter: 'contrast(1.06) saturate(1.08)' }
    : undefined;

  const upNextVideos = useMemo(
    () => combinedFeedVideos.filter((v) => v.id !== activeVideo?.id).slice(0, 24),
    [combinedFeedVideos, activeVideo]
  );

  const isActiveSavedOffline = activeVideo
    ? Boolean(
        activeVideo.isSavedOffline ||
          activeVideo.serverOfflineFileUrl ||
          savedYouTubeIds.has(activeVideo.id) ||
          (getRemoteKey(activeVideo) && savedYouTubeIds.has(getRemoteKey(activeVideo)!))
      )
    : false;

  const handleSubmitYouTubeSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (isOffline) return;
    setSelectedTopic('all');
    void fetchYouTubeCatalog(searchQuery);
  };

  return (
    <div
      className={`astravex-app-shell h-full w-full overflow-y-auto vortex-smooth-scroll ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
      dir={dir}
    >

      <input
        ref={localInputRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handlePickInstantFiles(e.target.files);
          e.currentTarget.value = '';
        }}
      />

      {/* YouTube-Style Sticky Top Bar */}
      <div className="vortex-glass-bar sticky top-0 z-20 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {activeVideo && (
            <button
              type="button"
              onClick={() => {
                setActiveVideo(null);
                setActiveMediaUrl(null);
                setActiveEmbedUrl(null);
              }}
              className="astravex-app-card px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title={language === 'ar' ? 'العودة إلى مكتبة الفيديوهات' : 'Back to Video Library'}
            >
              {dir === 'rtl' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              <span>{language === 'ar' ? 'رجوع للمكتبة' : 'Back'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveVideo(null);
              setActiveMediaUrl(null);
              setActiveEmbedUrl(null);
            }}
            className="flex items-center gap-2 cursor-pointer"
          >
            <span className="w-8 h-6 rounded-md bg-[#ff0000] text-white flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current" />
            </span>
            <span className="text-base font-extrabold tracking-tight">{t.videoLibrary}</span>
          </button>
          <span
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
              isOffline
                ? isDark
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-emerald-50 text-emerald-700'
                : isDark
                ? 'bg-red-500/15 text-red-300'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {isOffline ? <WifiOff className="w-3 h-3" /> : <Youtube className="w-3 h-3" />}
            <span>
              {isOffline
                ? language === 'ar'
                  ? `وضع بدون نت · ${savedUnifiedItems.length + bookmarkedVideos.length + OFFLINE_VIDEO_CATALOG.length} فيديو جاهز`
                  : `Offline Mode · ${savedUnifiedItems.length + bookmarkedVideos.length + OFFLINE_VIDEO_CATALOG.length} Ready`
                : language === 'ar'
                ? `${savedUnifiedItems.length + bookmarkedVideos.length} محفوظ`
                : `${savedUnifiedItems.length + bookmarkedVideos.length} Saved`}
            </span>
          </span>
        </div>

        {/* Centered Video Search + Direct Link Input */}
        <form onSubmit={handleSubmitYouTubeSearch} className="flex-1 max-w-2xl min-w-0 sm:min-w-[220px]">
          <div className="astravex-app-input flex items-center rounded-lg h-9 overflow-hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'ar'
                  ? 'ابحث عن أي فيديو أو الصق رابط MP4 / Dailymotion / YouTube لحفظه بدون نت...'
                  : 'Search any video or paste any MP4 / Dailymotion / YouTube URL to save offline...'
              }
              className="flex-1 bg-transparent px-3 text-xs sm:text-sm outline-none min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  if (!isOffline) void fetchYouTubeCatalog('');
                }}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={ytLoading}
              className="px-3.5 h-full flex items-center gap-1.5 border-r border-l text-xs font-bold cursor-pointer disabled:opacity-50 bg-slate-900/5 hover:bg-slate-900/10 dark:bg-white/8 dark:hover:bg-white/15 border-slate-300/60 dark:border-white/10 text-slate-800 dark:text-slate-200"
            >
              {ytLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{language === 'ar' ? 'بحث' : 'Search'}</span>
            </button>
          </div>
        </form>

        <div className="flex items-center gap-2">
          {!isOffline && (
            <button
              type="button"
              disabled={batchSaving}
              onClick={() => void handleBatchSaveOffline()}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {batchSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{language === 'ar' ? (batchSaving ? 'جاري الحفظ...' : 'حفظ دفعة بدون نت') : 'Save Batch Offline'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => localInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-[#ff0000] hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'شغّل فيديو من جهازك' : 'Local Video'}</span>
          </button>

          <button
            type="button"
            onClick={() => setUpscale4k((p) => !p)}
            className={`hidden md:flex px-2.5 py-1.5 rounded-lg text-xs font-semibold items-center gap-1 border cursor-pointer ${
              upscale4k
                ? isDark
                  ? 'bg-white/10 border-white/20 text-amber-300'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
                : isDark
                ? 'border-white/10 text-slate-400'
                : 'border-slate-200 text-slate-600'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>4K</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`p-2 rounded-lg border cursor-pointer ${
                isDark
                  ? 'border-white/10 hover:bg-white/10 text-slate-300'
                  : 'border-slate-200 hover:bg-slate-100 text-slate-700'
              }`}
              title={isFullscreen ? (isAr ? 'تصغير' : 'Exit Fullscreen') : (isAr ? 'ملء الشاشة' : 'Fullscreen')}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`mx-4 sm:mx-6 mt-3 px-4 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
            isDark
              ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedbackMsg}</span>
          <button type="button" onClick={() => setFeedbackMsg(null)} className="p-1 rounded hover:bg-black/10 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* EMBEDDED YOUTUBE WATCH PAGE VIEW */}
      {activeVideo ? (
        <div className="max-w-[1600px] mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6">
          {/* Primary Player + Details Column */}
          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveVideo(null);
                  setActiveMediaUrl(null);
                  setActiveEmbedUrl(null);
                }}
                className="astravex-app-card px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {dir === 'rtl' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                <span>{language === 'ar' ? 'رجوع إلى مكتبة الفيديوهات' : 'Back to Video Library'}</span>
              </button>
              <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {activeVideo.provider === 'youtube' ? 'YouTube Official Player' : activeVideo.quality}
              </span>
            </div>
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/10 relative">
              {activeMediaUrl ? (
                <video
                  ref={videoElRef}
                  key={activeMediaUrl}
                  src={activeMediaUrl}
                  controls
                  autoPlay
                  muted={tabMuted}
                  playsInline
                  onLoadedMetadata={() => {
                    if (videoElRef.current) {
                      videoElRef.current.muted = Boolean(tabMutedRef.current);
                    }
                  }}
                  style={video4kStyle}
                  className="w-full h-full object-contain bg-black"
                />
              ) : activeEmbedUrl ? (
                <iframe
                  ref={iframeElRef}
                  key={activeEmbedUrl}
                  src={ensureYouTubeJsApiUrl(activeEmbedUrl)}
                  title={activeVideo.title}
                  onLoad={() => {
                    postYouTubeCmd(tabMutedRef.current ? 'mute' : 'unMute');
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0 bg-black"
                />
              ) : (
                <>
                  <canvas
                    ref={canvasRef}
                    width={canvasDimensions.w}
                    height={canvasDimensions.h}
                    style={video4kStyle}
                    onClick={() => setCinemaPlaying((p) => !p)}
                    className="w-full h-full object-contain cursor-pointer block"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 py-3 space-y-2">
                    <input
                      type="range"
                      min={0}
                      max={activeVideo.durationSec}
                      step={0.5}
                      value={cinemaTime}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        timeAccRef.current = next;
                        setCinemaTime(next);
                      }}
                      className="w-full accent-[#ff0000] cursor-pointer h-1.5"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-white">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCinemaPlaying((p) => !p)}
                          className="p-2 rounded-lg bg-[#ff0000] hover:bg-red-700 text-white cursor-pointer"
                        >
                          {cinemaPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            timeAccRef.current = 0;
                            setCinemaTime(0);
                          }}
                          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCinemaAudioOn((p) => !p)}
                          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                        >
                          {cinemaAudioOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
                        </button>
                        <span className="text-xs font-mono tabular-nums text-slate-200 px-1" dir="ltr">
                          {formatTime(cinemaTime)} / {formatTime(activeVideo.durationSec)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={cinemaRes}
                          onChange={(e) => setCinemaRes(e.target.value as '480p' | '720p' | '1080p' | '4k')}
                          className="bg-black/80 border border-white/20 rounded-lg px-2 py-1 text-xs text-white"
                        >
                          <option value="480p">480p</option>
                          <option value="720p">720p</option>
                          <option value="1080p">1080p HD</option>
                          <option value="4k">4K UHD</option>
                        </select>
                        <select
                          value={cinemaSpeed}
                          onChange={(e) => setCinemaSpeed(Number(e.target.value))}
                          className="bg-black/80 border border-white/20 rounded-lg px-2 py-1 text-xs text-white"
                        >
                          <option value={0.5}>0.5x</option>
                          <option value={1}>1x</option>
                          <option value={1.5}>1.5x</option>
                          <option value={2}>2x</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Video Metadata & Offline Save Strip */}
            <div className="space-y-3">
              <h1 className="text-lg sm:text-xl font-extrabold leading-snug">{isAr ? activeVideo.title : (activeVideo.titleEn || activeVideo.title)}</h1>
              <div className="astravex-app-panel flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-extrabold text-white shrink-0"
                    style={{ backgroundColor: activeVideo.accent || '#ef4444' }}
                  >
                    {activeVideo.channel.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{activeVideo.channel}</div>
                    <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {activeVideo.quality} {activeVideo.views ? `· ${activeVideo.views}` : ''} · {hwCaps.cpuCores} Cores · {hwCaps.ramGb}GB RAM
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {getRemoteKey(activeVideo) && !activeMediaUrl && !isOffline && (
                    <button
                      type="button"
                      disabled={resolvingStream}
                      onClick={() => void handleResolveDirectStream(activeVideo)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {resolvingStream ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{isAr ? 'مشغل HTML5 مباشر' : 'Direct HTML5 Player'}</span>
                    </button>
                  )}

                  {getRemoteKey(activeVideo) && !isActiveSavedOffline && !bookmarkedIds.has(activeVideo.id) && !isOffline && (
                    <button
                      type="button"
                      disabled={savingId === activeVideo.id}
                      onClick={() => void handleSaveYouTubeOffline(activeVideo)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {savingId === activeVideo.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {savingId === activeVideo.id
                          ? (isAr ? 'جاري الحفظ...' : 'Saving...')
                          : activeVideo.provider === 'youtube'
                          ? (isAr ? 'حفظ الفيديو' : 'Save Video')
                          : (isAr ? 'تنزيل للمشاهدة بدون نت' : 'Download Offline')}
                      </span>
                    </button>
                  )}

                  {isActiveSavedOffline ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'محفوظ للمشاهدة بدون نت ✓' : 'Saved for Offline ✓'}</span>
                    </span>
                  ) : bookmarkedIds.has(activeVideo.id) ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                        isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>{isAr ? 'محفوظ في المحفوظات ✓' : 'Saved in Bookmarks ✓'}</span>
                    </span>
                  ) : null}

                  {activeVideo.instantFile && !localSavedVideos.some((s) => s.id === activeVideo.id) && (
                    <button
                      type="button"
                      disabled={savingId === activeVideo.id}
                      onClick={() => void handleOptionalSaveLocal(activeVideo)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingId === activeVideo.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>{isAr ? 'حفظ دائم بدون نت' : 'Save Permanently Offline'}</span>
                    </button>
                  )}

                  {(isActiveSavedOffline || bookmarkedIds.has(activeVideo.id) || activeVideo.isDeviceFile) && activeVideo.id.startsWith('off-') === false && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteSaved(activeVideo)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 text-rose-500 hover:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف' : 'Delete'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Up Next Playlist */}
          <aside className="w-full lg:w-[360px] shrink-0 space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 px-1">
              {language === 'ar' ? `الفيديوهات التالية (${upNextVideos.length})` : `Up Next (${upNextVideos.length})`}
            </h2>
            <div className="space-y-2">
              {upNextVideos.map((vid) => (
                <div
                  key={vid.id}
                  onClick={() => void handleWatchVideo(vid)}
                  className="astravex-app-card flex gap-2.5 p-2 rounded-xl cursor-pointer transition-colors"
                >
                  <div className="w-36 aspect-video rounded-lg overflow-hidden bg-black relative shrink-0">
                    <VideoThumbnail
                      cacheKey={vid.id}
                      src={vid.thumbnailDataUrl || vid.thumbnailUrl}
                      title={isAr ? vid.title : (vid.titleEn || vid.title)}
                      channel={vid.channel}
                      duration={vid.duration}
                      isOffline={isOffline}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/85 text-[10px] font-semibold text-white tabular-nums">
                      {vid.duration}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 py-0.5 space-y-1">
                    <h3 className="text-xs font-bold line-clamp-2 leading-snug">{isAr ? vid.title : (vid.titleEn || vid.title)}</h3>
                    <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {vid.channel}
                    </p>
                    <p className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                      {vid.isSavedOffline ? (isAr ? 'محفوظ بدون نت ✓' : 'Saved Offline ✓') : vid.quality}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : (
        /* YOUTUBE HOME FEED GRID */
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4 space-y-5">
          {/* Category Filter Chips + Drop Zone Quick Hint */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {YOUTUBE_TOPIC_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setSelectedTopic(chip.id);
                    if (chip.id !== 'saved') {
                      if (isOffline) {
                        setSearchQuery(chip.id === 'all' ? '' : chip.labelEn.split(' ')[0]);
                      } else {
                        setSearchQuery(chip.query);
                        void fetchYouTubeCatalog(chip.query);
                      }
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    selectedTopic === chip.id
                      ? isDark
                        ? 'bg-white text-black'
                        : 'bg-slate-900 text-white'
                      : 'astravex-app-card'
                  }`}
                >
                  {language === 'ar' ? chip.labelAr : chip.labelEn}
                  {chip.id === 'saved' &&
                    ` (${
                      savedUnifiedItems.length +
                      bookmarkedVideos.filter((b) => !savedYouTubeIds.has(b.id)).length +
                      OFFLINE_VIDEO_CATALOG.length
                    })`}
                </button>
              ))}
              {!isOffline && (
                <button
                  type="button"
                  onClick={() => void fetchYouTubeCatalog(searchQuery)}
                  className="astravex-app-card px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer text-sky-700 dark:text-sky-300"
                  title={isAr ? 'تحديث من YouTube API' : 'Refresh from YouTube API'}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${ytLoading ? 'animate-spin' : ''}`} />
                  <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handlePickInstantFiles(e.dataTransfer.files);
              }}
              onClick={() => localInputRef.current?.click()}
              className={`px-3 py-1.5 rounded-lg border border-dashed text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                isDark
                  ? 'border-white/20 text-slate-300 hover:border-emerald-400'
                  : 'border-slate-300 text-slate-700 hover:border-emerald-500'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-emerald-500" />
              <span>{language === 'ar' ? 'اسحب أي فيديو من جهازك للتشغيل بدون نت' : 'Drop local video here'}</span>
            </div>
          </div>

          {ytLoading && ytVideos.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-red-500" />
              <span>{isAr ? 'جاري جلب الفيديوهات مباشرة عبر YouTube API...' : 'Loading live videos via YouTube API...'}</span>
            </div>
          )}

          {/* 16:9 YouTube Video Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
            {filteredVideos.map((video) => {
              const rKey = getRemoteKey(video);
              const savedFlag =
                video.isSavedOffline ||
                savedYouTubeIds.has(video.id) ||
                (rKey ? savedYouTubeIds.has(rKey) : false);
              const displayTitle = isAr ? video.title : (video.titleEn || video.title);
              const displayCategory = isAr ? video.category : (video.categoryEn || video.category);
              return (
                <div
                  key={video.id}
                  onClick={() => void handleWatchVideo(video)}
                  className="astravex-app-card astravex-fast-card group flex flex-col gap-2.5 p-2 rounded-2xl cursor-pointer"
                >
                  <div className={`relative aspect-video rounded-xl overflow-hidden ${isDark ? 'bg-[#181818]' : 'bg-slate-200'}`}>
                    <VideoThumbnail
                      cacheKey={video.id}
                      src={video.thumbnailDataUrl || video.thumbnailUrl}
                      title={displayTitle}
                      channel={video.channel}
                      duration={video.duration}
                      isOffline={isOffline}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[11px] font-semibold text-white tabular-nums">
                      {video.duration}
                    </span>

                    {savedFlag ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-emerald-300 flex items-center gap-1">
                        <HardDrive className="w-3 h-3" />
                        <span>{isAr ? 'بدون نت ✓' : 'Offline ✓'}</span>
                      </span>
                    ) : bookmarkedIds.has(video.id) ? (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-amber-300 flex items-center gap-1">
                        <Bookmark className="w-3 h-3" />
                        <span>{isAr ? 'محفوظ ✓' : 'Saved ✓'}</span>
                      </span>
                    ) : rKey && !isOffline ? (
                      <button
                        type="button"
                        disabled={savingId === video.id}
                        onClick={(e) => void handleSaveYouTubeOffline(video, e)}
                        className="absolute top-2 left-2 px-2 py-1 rounded bg-black/80 hover:bg-emerald-600 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {savingId === video.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>{savingId === video.id ? (isAr ? 'حفظ...' : 'Saving...') : (isAr ? 'حفظ' : 'Save')}</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-start gap-2.5 px-0.5">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white shrink-0 mt-0.5"
                      style={{ backgroundColor: video.accent }}
                    >
                      {video.channel.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-sm font-bold line-clamp-2 leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {displayTitle}
                      </h3>
                      <p className={`text-xs mt-1 truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {video.channel}
                      </p>
                      <p className={`text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                        {video.views || video.quality} · {displayCategory}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {ytSourceLabel && !isOffline && (
            <div className="pt-2 text-[11px] text-slate-500 text-center">
              {isAr
                ? `مصدر البث: ${ytSourceLabel} · الصق أي رابط YouTube أو Shorts في البحث لمشاهدته أو تنزيله للمشاهدة بدون نت`
                : `YouTube Feed Source: ${ytSourceLabel} · Paste any YouTube or Shorts URL in search to watch or save offline`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
