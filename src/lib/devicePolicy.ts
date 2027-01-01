import { PlatformProfile } from '../types';

export function isMobileDeviceBlocked(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Silk|Kindle/i.test(ua);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const finePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
  const touchPoints = navigator.maxTouchPoints || 0;
  const vw = window.innerWidth || 0;

  if (isMobileUa) return true;
  if (touchPoints > 0 && coarsePointer && vw > 0 && vw < 960) return true;
  if (vw > 0 && vw < 768 && !finePointer) return true;
  return false;
}

export function detectPlatformProfile(): PlatformProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      platform: 'pc',
      osName: 'Windows',
      isTouch: false,
      recommendDesktopMode: true,
      engineSummary: 'Astravex Web Engine · Auto Native PC-First',
      screenLabel: '1920x1080',
    };
  }
  const ua = navigator.userAgent || '';
  const plat = String(navigator.platform || '').toLowerCase();
  const mobile = isMobileDeviceBlocked();
  let osName: PlatformProfile['osName'] = 'Windows';
  if (/Android/i.test(ua)) osName = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) osName = 'iOS';
  else if (plat.includes('mac') || /Mac OS X/i.test(ua)) osName = 'macOS';
  else if (plat.includes('linux')) osName = 'Linux';

  const isTouch = (navigator.maxTouchPoints || 0) > 0;
  const screenLabel = `${window.screen?.width || window.innerWidth}x${window.screen?.height || window.innerHeight}`;

  return {
    platform: mobile ? 'mobile' : 'pc',
    osName,
    isTouch,
    recommendDesktopMode: !mobile,
    engineSummary: mobile
      ? 'Astravex Engine · Mobile Light Web'
      : 'Astravex Engine · Auto Native PC-First',
    screenLabel,
  };
}

export function getPcDesktopProfileLabel(): string {
  if (typeof navigator === 'undefined') return 'Windows PC Desktop (1920x1080) · Native Engine';
  const plat = String(navigator.platform || '').toLowerCase();
  if (plat.includes('mac')) return 'macOS Desktop PC · Native Engine';
  if (plat.includes('linux')) return 'Linux Desktop PC · Native Engine';
  return 'Windows Win64 PC · Native Engine';
}

