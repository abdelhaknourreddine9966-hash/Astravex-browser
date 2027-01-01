import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppLanguage, DownloadItem } from '../types';
import { DownloadsPopover } from './DownloadsPopover';
import {
  BackHistoryPopoverPanel,
  BackHistoryPopoverState,
  MenuPopoverPanel,
  MenuPopoverState,
  OmniboxDropdownPanel,
  OmniboxDropdownState,
  PluginsPopoverPanel,
  PluginsPopoverState,
  ShieldPopoverPanel,
  ShieldPopoverState,
  SiteInfoPopoverPanel,
  SiteInfoPopoverState,
  TabSearchPopoverPanel,
  TabSearchPopoverState,
  VpnPopoverPanel,
  VpnPopoverState,
} from './HeaderPopovers';
import { ContextMenuState, VortexContextMenu } from './VortexContextMenu';

export interface DownloadsPopoverPayload {
  downloads: DownloadItem[];
  isDark: boolean;
  language: AppLanguage;
  isNativeHost: boolean;
  canClearCompleted: boolean;
  canTriggerSave: boolean;
}

export interface ContextMenuPopupPayload {
  menu: ContextMenuState;
  isDark: boolean;
  language: AppLanguage;
  canGoBack: boolean;
  canGoForward: boolean;
  currentUrl: string;
  isBookmarked: boolean;
  hasClosedTab: boolean;
  wallpaperHidden: boolean;
  splitViewEnabled: boolean;
  siteShieldAllowed: boolean;
  siteThemeOverride: 'auto' | 'dark' | 'light';
  zoomLevel: number;
}

interface IncomingPopupMessage {
  kind: string;
  state: unknown;
}

function postToNativeHost(payload: unknown) {
  try {
    window.chrome?.webview?.postMessage(payload);
  } catch {}
}

export const AxNativePopupHost: React.FC = () => {
  const [popup, setPopup] = useState<IncomingPopupMessage | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const webview = window.chrome?.webview;
    if (!webview) return;

    const handleMsg = (ev: MessageEvent) => {
      try {
        const parsed = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (!parsed || typeof parsed !== 'object') return;
        const msg = parsed as Record<string, unknown>;
        if (msg.type === 'popup-state' && typeof msg.kind === 'string') {
          setPopup({ kind: msg.kind, state: msg.state });
        }
      } catch {}
    };

    webview.addEventListener('message', handleMsg);
    return () => {
      webview.removeEventListener('message', handleMsg);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        postToNativeHost({ type: 'popup-close' });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el || !popup) return;
    let rafId = 0;
    const reportSize = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const targetHeight = Math.max(48, Math.ceil(Math.max(rect.height, el.scrollHeight)));
      postToNativeHost({
        type: 'popup-resize',
        height: targetHeight,
        dpr: window.devicePixelRatio || 1,
      });
    };
    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(reportSize);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [popup]);

  const sendAction = (kind: string, command: string, args: unknown[] = [], closeAfter = false) => {
    postToNativeHost({
      type: 'popup-action',
      kind,
      command,
      args,
      closeAfter,
    });
  };

  const closePopup = () => {
    postToNativeHost({ type: 'popup-close' });
  };

  const rawState = (popup?.state && typeof popup.state === 'object' ? popup.state : {}) as Record<string, unknown>;
  const isDark = Boolean(rawState.isDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.body.style.background = isDark ? '#0f1422' : '#ffffff';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';
  }, [isDark]);

  if (!popup) {
    return <div className={`w-full min-h-[60px] ${isDark ? 'bg-[#0f1422]' : 'bg-white'}`} />;
  }

  return (
    <div
      ref={wrapRef}
      className={`w-full overflow-hidden ${isDark ? 'bg-[#0f1422] text-slate-100' : 'bg-white text-slate-900'}`}
    >
      {popup.kind === 'tabSearch' && (
        <TabSearchPopoverPanel
          embedded
          state={popup.state as TabSearchPopoverState}
          onAction={(cmd, ...args) => sendAction('tabSearch', cmd, args, false)}
          onClose={closePopup}
        />
      )}

      {popup.kind === 'backHistory' && (
        <BackHistoryPopoverPanel
          embedded
          state={popup.state as BackHistoryPopoverState}
          onAction={(cmd, ...args) => sendAction('backHistory', cmd, args, false)}
          onClose={closePopup}
        />
      )}

      {popup.kind === 'omnibox' && (
        <OmniboxDropdownPanel
          embedded
          state={popup.state as OmniboxDropdownState}
          onAction={(cmd, ...args) => sendAction('omnibox', cmd, args, cmd === 'navigate')}
        />
      )}

      {popup.kind === 'siteInfo' && (
        <SiteInfoPopoverPanel
          embedded
          state={popup.state as SiteInfoPopoverState}
          onAction={(cmd, ...args) => sendAction('siteInfo', cmd, args, false)}
          onClose={closePopup}
        />
      )}

      {popup.kind === 'vpn' && (
        <VpnPopoverPanel
          embedded
          state={popup.state as VpnPopoverState}
          onAction={(cmd, ...args) => sendAction('vpn', cmd, args, false)}
        />
      )}

      {popup.kind === 'shield' && (
        <ShieldPopoverPanel
          embedded
          state={popup.state as ShieldPopoverState}
          onAction={(cmd, ...args) => sendAction('shield', cmd, args, false)}
        />
      )}

      {popup.kind === 'plugins' && (
        <PluginsPopoverPanel
          embedded
          state={popup.state as PluginsPopoverState}
          onAction={(cmd, ...args) => sendAction('plugins', cmd, args, false)}
          onClose={closePopup}
        />
      )}

      {popup.kind === 'menu' && (
        <MenuPopoverPanel
          embedded
          state={popup.state as MenuPopoverState}
          onAction={(cmd, ...args) => sendAction('menu', cmd, args, false)}
          onClose={closePopup}
        />
      )}

      {popup.kind === 'downloads' && (() => {
        const dl = popup.state as DownloadsPopoverPayload;
        return (
          <DownloadsPopover
            embedded
            downloads={Array.isArray(dl.downloads) ? dl.downloads : []}
            isDark={Boolean(dl.isDark)}
            language={dl.language || 'ar'}
            isNativeHost={Boolean(dl.isNativeHost)}
            onClose={closePopup}
            onOpenAllDownloads={() => sendAction('downloads', 'openAllDownloads', [], true)}
            onControlDownload={(id, action) => sendAction('downloads', 'controlDownload', [id, action], false)}
            onClearCompleted={
              dl.canClearCompleted ? () => sendAction('downloads', 'clearCompleted', [], false) : undefined
            }
            onTriggerSave={
              dl.canTriggerSave
                ? (targetUrl, filename) => sendAction('downloads', 'triggerSave', [targetUrl, filename], false)
                : undefined
            }
          />
        );
      })()}

      {popup.kind === 'contextMenu' && (() => {
        const cm = popup.state as ContextMenuPopupPayload;
        return (
          <VortexContextMenu
            embedded
            menu={cm.menu}
            onClose={closePopup}
            isDark={Boolean(cm.isDark)}
            language={cm.language || 'ar'}
            canGoBack={Boolean(cm.canGoBack)}
            canGoForward={Boolean(cm.canGoForward)}
            currentUrl={cm.currentUrl || ''}
            isBookmarked={Boolean(cm.isBookmarked)}
            hasClosedTab={Boolean(cm.hasClosedTab)}
            wallpaperHidden={Boolean(cm.wallpaperHidden)}
            splitViewEnabled={Boolean(cm.splitViewEnabled)}
            siteShieldAllowed={Boolean(cm.siteShieldAllowed)}
            siteThemeOverride={cm.siteThemeOverride || 'auto'}
            zoomLevel={typeof cm.zoomLevel === 'number' ? cm.zoomLevel : 100}
            onBack={() => sendAction('contextMenu', 'back')}
            onForward={() => sendAction('contextMenu', 'forward')}
            onReload={() => sendAction('contextMenu', 'reload')}
            onNewTab={() => sendAction('contextMenu', 'newTab')}
            onDuplicateTab={() => sendAction('contextMenu', 'duplicateTab')}
            onToggleBookmark={() => sendAction('contextMenu', 'toggleBookmark')}
            onCopyUrl={() => sendAction('contextMenu', 'copyUrl')}
            onCopySelection={() => sendAction('contextMenu', 'copySelection')}
            onDownloadCurrent={() => sendAction('contextMenu', 'downloadCurrent')}
            onOpenDownloads={() => sendAction('contextMenu', 'openDownloads')}
            onOpenFlags={() => sendAction('contextMenu', 'openFlags')}
            onOpenSettings={() => sendAction('contextMenu', 'openSettings')}
            onOpenChromeStore={() => sendAction('contextMenu', 'openChromeStore')}
            onGoHome={() => sendAction('contextMenu', 'goHome')}
            onForwardRightClickToPage={(cx, cy) => sendAction('contextMenu', 'forwardRightClick', [cx, cy])}
            onReopenClosedTab={() => sendAction('contextMenu', 'reopenClosedTab')}
            onInspectDevTools={() => sendAction('contextMenu', 'inspectDevTools')}
            onViewSource={() => sendAction('contextMenu', 'viewSource')}
            onPrintPage={() => sendAction('contextMenu', 'printPage')}
            onOpenLinkSameTab={(url) => sendAction('contextMenu', 'openLinkSameTab', [url])}
            onOpenLinkNewTab={(url) => sendAction('contextMenu', 'openLinkNewTab', [url])}
            onToggleHideWallpaper={() => sendAction('contextMenu', 'toggleHideWallpaper')}
            onCloseTabById={(id) => sendAction('contextMenu', 'closeTabById', [id])}
            onCloseOtherTabs={(id) => sendAction('contextMenu', 'closeOtherTabs', [id])}
            onCloseAllTabs={() => sendAction('contextMenu', 'closeAllTabs')}
            onCloseTabsToRight={(id) => sendAction('contextMenu', 'closeTabsToRight', [id])}
            onDuplicateTabById={(id) => sendAction('contextMenu', 'duplicateTabById', [id])}
            onReloadTabById={(id) => sendAction('contextMenu', 'reloadTabById', [id])}
            onPinTab={(id) => sendAction('contextMenu', 'pinTab', [id])}
            onMuteTab={(id) => sendAction('contextMenu', 'muteTab', [id])}
            onSearchSelection={(txt) => sendAction('contextMenu', 'searchSelection', [txt])}
            onDownloadUrl={(url, filename) => sendAction('contextMenu', 'downloadUrl', [url, filename])}
            onChangeSiteTheme={(mode) => sendAction('contextMenu', 'changeSiteTheme', [mode])}
            onOpenReaderMode={() => sendAction('contextMenu', 'openReaderMode')}
            onToggleSplitView={() => sendAction('contextMenu', 'toggleSplitView')}
            onToggleSiteShield={() => sendAction('contextMenu', 'toggleSiteShield')}
            onTranslatePage={(lang) => sendAction('contextMenu', 'translatePage', [lang])}
            onChangeZoom={(delta) => sendAction('contextMenu', 'changeZoom', [delta])}
            onResetZoom={() => sendAction('contextMenu', 'resetZoom')}
            onCaptureScreenshot={() => sendAction('contextMenu', 'captureScreenshot')}
            onSavePage={() => sendAction('contextMenu', 'savePage')}
            onCopyCleanUrl={() => sendAction('contextMenu', 'copyCleanUrl')}
          />
        );
      })()}
    </div>
  );
};
