import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  cacheRemoteThumbnail,
  generatePosterDataUrl,
  getCachedThumbnail,
} from '../lib/offlineStore';
import {
  getInitialPcImagePlan,
  isRemoteHttpUrl,
  PcHostPolicyMode,
  reportPcImageOutcome,
} from '../lib/pcImageAssist';

interface VideoThumbnailProps {
  cacheKey: string;
  src?: string;
  title: string;
  channel?: string;
  duration?: string;
  isOffline?: boolean;
  className?: string;
}

/**
 * Instant Offline-First + PC-First Hybrid Video Thumbnail:
 * 1. Renders L1 RAM / IndexedDB cached thumbnail (0ms) or crisp poster if offline.
 * 2. When online, loads directly on user's PC first (or API proxy if host policy requires),
 *    automatically rescuing via /api/web-proxy if blocked, and quietly caching into IndexedDB.
 */
export const VideoThumbnail: React.FC<VideoThumbnailProps> = React.memo(({
  cacheKey,
  src,
  title,
  channel = 'Astravex Video',
  duration = 'HD',
  isOffline = false,
  className = 'w-full h-full object-cover',
}) => {
  const posterFallback = useMemo(
    () => generatePosterDataUrl(cacheKey || title, title, channel, duration),
    [cacheKey, title, channel, duration]
  );
  const initialPlan = useMemo(() => (src ? getInitialPcImagePlan(src) : null), [src]);
  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (src && src.startsWith('data:image/')) return src;
    if (isOffline) return posterFallback;
    return initialPlan?.initialSrc || posterFallback;
  });
  const modeRef = useRef<PcHostPolicyMode>(initialPlan?.mode || 'direct');
  const triedAltRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    triedAltRef.current = false;
    modeRef.current = initialPlan?.mode || 'direct';

    if (src && src.startsWith('data:image/')) {
      setResolvedSrc(src);
      return;
    }

    (async () => {
      const cached = await getCachedThumbnail(cacheKey);
      if (cancelled) return;
      if (cached) {
        setResolvedSrc(cached);
        return;
      }

      if (isOffline || !src || !initialPlan) {
        setResolvedSrc(posterFallback);
        return;
      }

      setResolvedSrc(initialPlan.initialSrc);
      // Quietly cache into IndexedDB + RAM in background for future instant/offline loads
      const stored = await cacheRemoteThumbnail(cacheKey, src);
      if (!cancelled && stored) {
        setResolvedSrc(stored);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cacheKey, src, isOffline, posterFallback, initialPlan]);

  return (
    <img
      src={resolvedSrc}
      alt={title}
      loading="lazy"
      decoding="async"
      referrerPolicy={modeRef.current === 'direct' ? 'no-referrer' : undefined}
      onLoad={() => {
        if (src && isRemoteHttpUrl(src) && resolvedSrc !== posterFallback && !resolvedSrc.startsWith('data:')) {
          reportPcImageOutcome(src, modeRef.current === 'proxy' ? 'proxy-ok' : 'direct-ok');
        }
      }}
      onError={() => {
        if (!triedAltRef.current && src && initialPlan && isRemoteHttpUrl(src)) {
          triedAltRef.current = true;
          if (modeRef.current === 'direct' && initialPlan.proxyUrl !== resolvedSrc) {
            reportPcImageOutcome(src, 'direct-fail');
            modeRef.current = 'proxy';
            setResolvedSrc(initialPlan.proxyUrl);
            return;
          }
          if (modeRef.current === 'proxy' && initialPlan.origUrl !== resolvedSrc) {
            reportPcImageOutcome(src, 'proxy-fail');
            modeRef.current = 'direct';
            setResolvedSrc(initialPlan.origUrl);
            return;
          }
        }
        if (resolvedSrc !== posterFallback) {
          setResolvedSrc(posterFallback);
        }
      }}
      className={className}
    />
  );
});

VideoThumbnail.displayName = 'VideoThumbnail';

