import React, { useEffect, useState } from 'react';
import {
  getInitialPcImagePlan,
  isRemoteHttpUrl,
  PcHostPolicyMode,
  reportPcImageOutcome,
} from '../lib/pcImageAssist';

interface PcSmartImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError' | 'onLoad'> {
  src?: string;
  fallback?: React.ReactNode;
  hideOnFail?: boolean;
  onFinalError?: () => void;
}

export const PcSmartImage: React.FC<PcSmartImageProps> = React.memo(
  ({
    src,
    alt = '',
    className,
    fallback = null,
    hideOnFail = false,
    loading = 'lazy',
    decoding = 'async',
    onFinalError,
    ...rest
  }) => {
    const cleanSrc = String(src || '').trim();
    const [state, setState] = useState<{
      activeSrc: string;
      mode: PcHostPolicyMode;
      origUrl: string;
      proxyUrl: string;
      triedAlternate: boolean;
      failed: boolean;
    }>(() => {
      if (!cleanSrc) {
        return {
          activeSrc: '',
          mode: 'direct',
          origUrl: '',
          proxyUrl: '',
          triedAlternate: true,
          failed: true,
        };
      }
      const plan = getInitialPcImagePlan(cleanSrc);
      return {
        activeSrc: plan.initialSrc,
        mode: plan.mode,
        origUrl: plan.origUrl,
        proxyUrl: plan.proxyUrl,
        triedAlternate: !isRemoteHttpUrl(cleanSrc),
        failed: false,
      };
    });

    useEffect(() => {
      if (!cleanSrc) {
        setState({
          activeSrc: '',
          mode: 'direct',
          origUrl: '',
          proxyUrl: '',
          triedAlternate: true,
          failed: true,
        });
        return;
      }
      const plan = getInitialPcImagePlan(cleanSrc);
      setState({
        activeSrc: plan.initialSrc,
        mode: plan.mode,
        origUrl: plan.origUrl,
        proxyUrl: plan.proxyUrl,
        triedAlternate: !isRemoteHttpUrl(cleanSrc),
        failed: false,
      });
    }, [cleanSrc]);

    if (state.failed || !state.activeSrc) {
      if (hideOnFail) return null;
      return <>{fallback}</>;
    }

    return (
      <img
        {...rest}
        src={state.activeSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        referrerPolicy={state.mode === 'direct' ? 'no-referrer' : undefined}
        className={className}
        onLoad={() => {
          if (isRemoteHttpUrl(state.origUrl)) {
            reportPcImageOutcome(state.origUrl, state.mode === 'proxy' ? 'proxy-ok' : 'direct-ok');
          }
        }}
        onError={() => {
          if (!state.triedAlternate && isRemoteHttpUrl(state.origUrl)) {
            if (state.mode === 'direct' && state.proxyUrl && state.proxyUrl !== state.activeSrc) {
              reportPcImageOutcome(state.origUrl, 'direct-fail');
              setState((prev) => ({
                ...prev,
                activeSrc: prev.proxyUrl,
                mode: 'proxy',
                triedAlternate: true,
              }));
              return;
            }
            if (state.mode === 'proxy' && state.origUrl && state.origUrl !== state.activeSrc) {
              reportPcImageOutcome(state.origUrl, 'proxy-fail');
              setState((prev) => ({
                ...prev,
                activeSrc: prev.origUrl,
                mode: 'direct',
                triedAlternate: true,
              }));
              return;
            }
          }
          setState((prev) => ({ ...prev, failed: true }));
          onFinalError?.();
        }}
      />
    );
  }
);

PcSmartImage.displayName = 'PcSmartImage';
