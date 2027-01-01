import React, { useState } from 'react';
import { AppWindow, Smartphone, WifiOff } from 'lucide-react';
import { AppLanguage, SiteInstallSupport } from '../types';

interface PWAInstallButtonProps {
  language: AppLanguage;
  isDark: boolean;
  isInstalled: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  isNativeHost?: boolean;
  siteInstallSupport?: SiteInstallSupport | null;
  onInstall: () => void | Promise<unknown>;
  onDownloadInstaller?: () => void;
  onOpenPortal?: () => void;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  isDark,
  isInstalled,
  isInstallable,
  isIOS,
  siteInstallSupport,
  onInstall,
  onDownloadInstaller,
  compact = false,
}) => {
  const isAr = language === 'ar';
  const [installing, setInstalling] = useState(false);

  const siteSupported = Boolean(siteInstallSupport?.installSupported);
  if (isInstalled || (!siteSupported && !isInstallable && !onDownloadInstaller)) {
    return null;
  }

  const handleClick = async () => {
    setInstalling(true);
    try {
      if (onDownloadInstaller && !isIOS) {
        if (isInstallable && !siteSupported) {
          await onInstall();
        }
        onDownloadInstaller();
        return;
      }
      if (isInstallable) {
        await onInstall();
      }
    } finally {
      setInstalling(false);
    }
  };

  const label = installing
    ? isAr
      ? 'جاري التثبيت...'
      : 'Installing...'
    : siteSupported
    ? isAr
      ? `تثبيت ${siteInstallSupport?.appName || 'التطبيق'}`
      : `Install ${siteInstallSupport?.appName || 'App'}`
    : isAr
    ? 'تثبيت'
    : 'Install';

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      className={`vortex-chrome-btn ax-btn-sheen inline-flex items-center gap-1.5 rounded-lg font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'
      } ${
        siteSupported || isInstallable
          ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm hover:brightness-110'
          : isDark
          ? 'bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/35 text-sky-200'
          : 'bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-800'
      }`}
      title={
        siteSupported
          ? isAr
            ? `تثبيت ${siteInstallSupport?.appName || 'الموقع'} كتطبيق`
            : `Install ${siteInstallSupport?.appName || 'site'}`
          : isAr
          ? 'تثبيت على الجهاز'
          : 'Install on device'
      }
    >
      {isIOS ? (
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <AppWindow className="w-3.5 h-3.5 shrink-0" />
      )}
      <span className={compact ? 'hidden md:inline max-w-[130px] truncate' : ''}>{label}</span>
    </button>
  );
};

export const OfflineIndicator: React.FC<{ isOnline: boolean; language: AppLanguage }> = ({
  isOnline,
  language,
}) => {
  if (isOnline) return null;
  const isAr = language === 'ar';
  return (
    <div className="fixed bottom-4 left-4 z-[245] flex items-center gap-2 rounded-xl bg-amber-500/95 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xl">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{isAr ? 'وضع أوفلاين — البيانات المحفوظة والألعاب متاحة' : 'Offline Mode — Cached app & games ready'}</span>
    </div>
  );
};
