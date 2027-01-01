import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AppLanguage, DownloadItem, PermissionKind } from '../types';
import { triggerDownloadFly } from '../lib/downloadFly';

interface UseDownloadsManagerOptions {
  languageRef: React.MutableRefObject<AppLanguage>;
  effectiveIsOnline: boolean;
  downloadSpeedLimitKbps: number;
  setDownloadSpeedLimitKbps: React.Dispatch<React.SetStateAction<number>>;
  liveDownloadPolling: boolean;
  denyLabel: string;
  showToast: (msg: string) => void;
  requestPermissionDecision: (
    opts: {
      kind: PermissionKind;
      sourceUrl?: string;
      targetUrl?: string;
      filename?: string;
      detail?: string;
    },
    forcePrompt?: boolean
  ) => Promise<'allow' | 'alwaysAllow' | 'deny'>;
  onNavigateInternal: (url: string) => Promise<void> | void;
}

export function useDownloadsManager({
  languageRef,
  effectiveIsOnline,
  downloadSpeedLimitKbps,
  setDownloadSpeedLimitKbps,
  liveDownloadPolling,
  denyLabel,
  showToast,
  requestPermissionDecision,
  onNavigateInternal,
}: UseDownloadsManagerOptions) {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [downloadShelfDismissed, setDownloadShelfDismissed] = useState(true);
  const [sessionDownloadIds, setSessionDownloadIds] = useState<string[]>([]);

  const autoSavePendingDownloadIdsRef = useRef<Set<string>>(new Set());
  const autoSavedDownloadIdsRef = useRef<Set<string>>(new Set());
  const clientDownloadAbortsRef = useRef<Map<string, AbortController>>(new Map());

  const triggerLocalPcDownload = useCallback((dlUrl: string, filename?: string, skipFly = false) => {
    if (!skipFly) {
      triggerDownloadFly({ filename, url: dlUrl, kind: 'start' });
    }
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = filename || '';
    a.dataset.axInternalDownload = '1';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
    }, 300);
  }, []);

  const mapWebExtDownload = useCallback(
    (item: any): DownloadItem => {
      const total = typeof item.totalBytes === 'number' ? item.totalBytes : -1;
      const received = typeof item.bytesReceived === 'number' ? item.bytesReceived : 0;
      const state: 'in_progress' | 'complete' | 'interrupted' =
        item.state === 'complete' || item.state === 'interrupted' ? item.state : 'in_progress';
      const status: DownloadItem['status'] =
        state === 'complete'
          ? 'completed'
          : state === 'interrupted'
          ? 'failed'
          : item.paused
          ? 'paused'
          : 'downloading';
      const progress =
        state === 'complete'
          ? 100
          : total > 0
          ? Math.min(99, Math.floor((received / total) * 100))
          : -1;
      const rawName = String(item.filename || item.url || `download-${item.id}`);
      const shortName = rawName.split(/[/\\]/).pop() || rawName;
      const fmt = (b: number) =>
        b <= 0 ? '0 B' : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

      const unknownSize = languageRef.current === 'ar' ? 'حجم غير محدد' : 'Unknown size';
      return {
        id: `ext-dl-${item.id}`,
        filename: shortName,
        url: String(item.url || ''),
        size: total > 0 ? fmt(total) : received > 0 ? `${fmt(received)} (${unknownSize})` : unknownSize,
        progress,
        status,
        state,
        canResume: Boolean(item.canResume),
        bytesReceived: received,
        downloadedBytes: received,
        totalBytes: total,
        error: item.error ? String(item.error) : undefined,
      };
    },
    [languageRef]
  );

  const refreshDownloads = useCallback(async () => {
    const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
    let extItems: DownloadItem[] = [];
    if (extApi?.downloads?.search) {
      try {
        const found = await extApi.downloads.search({ limit: 30, orderBy: ['-startTime'] });
        if (Array.isArray(found)) {
          extItems = found.map(mapWebExtDownload);
        }
      } catch {}
    }

    if (!effectiveIsOnline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      if (extItems.length > 0) setDownloads(extItems);
      return;
    }

    try {
      const res = await fetch('/api/downloads/list', {
        cache: 'no-store',
        signal: AbortSignal.timeout(2000),
      });
      const data = await res.json().catch(() => ({}));
      const serverList = Array.isArray(data?.downloads) ? (data.downloads as DownloadItem[]) : [];
      const mergedMap = new Map<string, DownloadItem>();
      for (const item of [...extItems, ...serverList]) {
        mergedMap.set(item.id, item);
      }
      const combined = Array.from(mergedMap.values());
      setDownloads((prev) => {
        const localOnly = prev.filter((x) => x.id.startsWith('pc-dl-') && !mergedMap.has(x.id));
        return [...combined, ...localOnly];
      });
      for (const d of serverList) {
        if (
          (d.status === 'completed' || d.state === 'complete') &&
          autoSavePendingDownloadIdsRef.current.has(d.id) &&
          !autoSavedDownloadIdsRef.current.has(d.id)
        ) {
          autoSavedDownloadIdsRef.current.add(d.id);
          triggerLocalPcDownload(`/api/downloads/file/${encodeURIComponent(d.id)}`, d.filename, true);
          showToast(
            languageRef.current === 'ar'
              ? `اكتمل التحميل وتم حفظه على جهازك: ${d.filename}`
              : `Download complete & saved to your device: ${d.filename}`
          );
        }
      }
    } catch {
      if (extItems.length > 0) setDownloads(extItems);
    }
  }, [effectiveIsOnline, languageRef, mapWebExtDownload, showToast, triggerLocalPcDownload]);

  useEffect(() => {
    const isNativeWv2 = typeof window !== 'undefined' && Boolean((window as any).chrome?.webview);
    if (!isNativeWv2) {
      void refreshDownloads();
    }
    const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
    if (!extApi?.downloads?.onCreated) return;
    const onCreated = (item: any) => {
      const mapped = mapWebExtDownload(item);
      setDownloads((prev) => [mapped, ...prev.filter((d) => d.id !== mapped.id)]);
    };
    const onChanged = () => {
      void refreshDownloads();
    };
    const onErased = (id: number) => {
      setDownloads((prev) => prev.filter((d) => d.id !== `ext-dl-${id}`));
    };
    extApi.downloads.onCreated.addListener(onCreated);
    extApi.downloads.onChanged?.addListener(onChanged);
    extApi.downloads.onErased?.addListener(onErased);
    return () => {
      extApi.downloads.onCreated?.removeListener?.(onCreated);
      extApi.downloads.onChanged?.removeListener?.(onChanged);
      extApi.downloads.onErased?.removeListener?.(onErased);
    };
  }, [mapWebExtDownload, refreshDownloads]);

  const hasActiveServerDownload = downloads.some(
    (d) =>
      (d.status === 'downloading' || d.state === 'in_progress') &&
      !d.id.startsWith('wv2-') &&
      !d.id.startsWith('pc-') &&
      !d.id.startsWith('ext-dl-')
  );
  useEffect(() => {
    if (!hasActiveServerDownload || !liveDownloadPolling) return;
    const iv = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void refreshDownloads();
    }, 2000);
    return () => clearInterval(iv);
  }, [liveDownloadPolling, hasActiveServerDownload, refreshDownloads]);

  const handleStartDownload = useCallback(
    async (url: string, openView = false, explicitFilename?: string, autoAccept = false) => {
      const cleanUrl = String(url || '').trim();
      if (!/^(?:https?:\/\/|data:)/i.test(cleanUrl)) {
        showToast(languageRef.current === 'ar' ? 'رابط تحميل غير صالح' : 'Invalid download URL');
        return;
      }

      let derivedName = explicitFilename || '';
      if (!derivedName) {
        if (cleanUrl.startsWith('data:')) {
          derivedName = `astravex-file-${Date.now()}.bin`;
        } else {
          try {
            const u = new URL(cleanUrl);
            derivedName = decodeURIComponent(u.pathname.split('/').pop() || '') || `${u.hostname}.bin`;
          } catch {
            derivedName = 'download.bin';
          }
        }
      }

      if (!autoAccept) {
        const decision = await requestPermissionDecision({
          kind: 'download_confirm',
          targetUrl: cleanUrl,
          filename: derivedName,
        });
        if (decision === 'deny') {
          showToast(denyLabel);
          return;
        }
      }

      if (cleanUrl.startsWith('data:')) {
        triggerLocalPcDownload(cleanUrl, derivedName);
        const dataRecord: DownloadItem = {
          id: `pc-data-${Date.now()}`,
          filename: derivedName,
          url: cleanUrl.slice(0, 180),
          size: languageRef.current === 'ar' ? 'مباشر على جهازك' : 'Direct to device',
          progress: 100,
          status: 'completed',
          state: 'complete',
          speedLimitKbps: downloadSpeedLimitKbps,
          currentSpeedKbps: 0,
        };
        setDownloads((prev) => [dataRecord, ...prev]);
        setSessionDownloadIds((prev) => [dataRecord.id, ...prev.filter((x) => x !== dataRecord.id)].slice(0, 6));
        setDownloadShelfDismissed(false);
        showToast(
          languageRef.current === 'ar' ? `تم الحفظ على جهازك: ${derivedName}` : `Saved to device: ${derivedName}`
        );
        if (openView) void onNavigateInternal('astravex://downloads');
        return;
      }

      const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
      if (extApi?.downloads?.download) {
        try {
          triggerDownloadFly({ filename: derivedName, url: cleanUrl, kind: 'start' });
          await extApi.downloads.download({
            url: cleanUrl,
            filename: explicitFilename || undefined,
          });
          void refreshDownloads();
          showToast(
            languageRef.current === 'ar' ? 'بدأ التنزيل داخل المتصفح ✓' : 'Browser download started ✓'
          );
          if (openView) void onNavigateInternal('astravex://downloads');
          return;
        } catch {}
      }

      const formatSize = (b: number) =>
        b <= 0 ? '0 B' : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

      if (/\/api\/(?:windows-setup-bat(?:-v1[67])?|windows-ready-package|linux-setup-sh|linux-package|android-setup-sh|android-package|legacy-2025-|copilot-ai-|site-install-|site-desktop-package)/i.test(cleanUrl)) {
        triggerLocalPcDownload(cleanUrl, derivedName);
        const directApiRecord: DownloadItem = {
          id: `pc-api-${Date.now()}`,
          filename: derivedName,
          url: cleanUrl,
          size: languageRef.current === 'ar' ? 'مباشر عبر المتصفح ✓' : 'Direct browser download ✓',
          progress: 100,
          status: 'completed',
          state: 'complete',
          speedLimitKbps: downloadSpeedLimitKbps,
          currentSpeedKbps: 0,
        };
        setDownloads((prev) => [directApiRecord, ...prev]);
        setSessionDownloadIds((prev) => [directApiRecord.id, ...prev.filter((x) => x !== directApiRecord.id)].slice(0, 6));
        setDownloadShelfDismissed(false);
        showToast(
          languageRef.current === 'ar' ? `بدأ التنزيل مباشرة: ${derivedName}` : `Direct download started: ${derivedName}`
        );
        if (openView) void onNavigateInternal('astravex://downloads');
        return;
      }

      const dlId = `pc-stream-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const controller = new AbortController();
      clientDownloadAbortsRef.current.set(dlId, controller);
      let stallReason: 'timeout' | null = null;
      let stallTimer: number | null = window.setTimeout(() => {
        stallReason = 'timeout';
        controller.abort();
      }, 22000);
      const resetStallTimer = () => {
        if (stallTimer !== null) window.clearTimeout(stallTimer);
        stallTimer = window.setTimeout(() => {
          stallReason = 'timeout';
          controller.abort();
        }, 22000);
      };

      const initialRecord: DownloadItem = {
        id: dlId,
        filename: derivedName,
        url: cleanUrl,
        size: languageRef.current === 'ar' ? 'على نت جهازك...' : 'Downloading...',
        progress: 0,
        status: 'downloading',
        state: 'in_progress',
        speedLimitKbps: downloadSpeedLimitKbps,
        currentSpeedKbps: 0,
        downloadedBytes: 0,
        totalBytes: -1,
      };
      setDownloads((prev) => [initialRecord, ...prev]);
      setSessionDownloadIds((prev) => [dlId, ...prev.filter((x) => x !== dlId)].slice(0, 6));
      setDownloadShelfDismissed(false);
      triggerDownloadFly({ filename: derivedName, url: cleanUrl, kind: 'start' });
      if (openView) void onNavigateInternal('astravex://downloads');

      try {
        const resp = await fetch(cleanUrl, { mode: 'cors', signal: controller.signal });
        resetStallTimer();
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const totalBytes = Number(resp.headers.get('content-length') || 0);
        const reader = resp.body?.getReader();

        let blob: Blob;
        if (reader) {
          const chunks: Uint8Array[] = [];
          let received = 0;
          let winStart = Date.now();
          let winBytes = 0;
          let lastUiTick = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            resetStallTimer();
            if (!value || !value.length) continue;
            chunks.push(value);
            received += value.length;
            winBytes += value.length;

            const elapsedMs = Math.max(1, Date.now() - winStart);
            const speedKbps = Math.round(winBytes / 1024 / (elapsedMs / 1000));
            if (downloadSpeedLimitKbps > 0) {
              const expectedMs = (winBytes / 1024 / downloadSpeedLimitKbps) * 1000;
              if (expectedMs > elapsedMs) {
                await new Promise((r) => setTimeout(r, Math.min(800, expectedMs - elapsedMs)));
              }
            }
            if (elapsedMs > 1000) {
              winStart = Date.now();
              winBytes = 0;
            }

            const now = Date.now();
            if (now - lastUiTick > 180) {
              lastUiTick = now;
              const pct = totalBytes > 0 ? Math.min(99, Math.floor((received / totalBytes) * 100)) : -1;
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === dlId
                    ? {
                        ...d,
                        progress: pct,
                        downloadedBytes: received,
                        totalBytes: totalBytes || -1,
                        size: totalBytes > 0 ? formatSize(totalBytes) : formatSize(received),
                        currentSpeedKbps: speedKbps,
                      }
                    : d
                )
              );
            }
          }
          const mime = resp.headers.get('content-type') || 'application/octet-stream';
          blob = new Blob(chunks as BlobPart[], { type: mime });
        } else {
          blob = await resp.blob();
        }

        if (stallTimer !== null) window.clearTimeout(stallTimer);
        const objectUrl = URL.createObjectURL(blob);
        triggerLocalPcDownload(objectUrl, derivedName, true);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
        clientDownloadAbortsRef.current.delete(dlId);
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === dlId
              ? {
                  ...d,
                  progress: 100,
                  status: 'completed',
                  state: 'complete',
                  size: formatSize(blob.size),
                  downloadedBytes: blob.size,
                  totalBytes: blob.size,
                  currentSpeedKbps: 0,
                }
              : d
          )
        );
        showToast(
          languageRef.current === 'ar'
            ? `تم التحميل على نت وجهازك: ${derivedName}`
            : `Downloaded directly: ${derivedName}`
        );
        return;
      } catch (err: any) {
        if (stallTimer !== null) window.clearTimeout(stallTimer);
        clientDownloadAbortsRef.current.delete(dlId);
        if (err?.name === 'AbortError' && stallReason !== 'timeout') {
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === dlId ? { ...d, status: 'failed', state: 'interrupted', currentSpeedKbps: 0 } : d
            )
          );
          return;
        }
        triggerLocalPcDownload(cleanUrl, derivedName, true);
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === dlId
              ? {
                  ...d,
                  progress: 100,
                  status: 'completed',
                  state: 'complete',
                  size: languageRef.current === 'ar' ? 'مباشر على نت جهازك' : 'Direct download',
                  currentSpeedKbps: 0,
                }
              : d
          )
        );
        showToast(
          languageRef.current === 'ar'
            ? `بدأ التحميل مباشرة عبر متصفحك ونت جهازك: ${derivedName}`
            : `Started direct download: ${derivedName}`
        );
      }
    },
    [
      denyLabel,
      downloadSpeedLimitKbps,
      languageRef,
      onNavigateInternal,
      refreshDownloads,
      requestPermissionDecision,
      showToast,
      triggerLocalPcDownload,
    ]
  );

  const handleControlDownload = useCallback(
    async (
      id: string,
      action: 'pause' | 'resume' | 'cancel' | 'remove' | 'setLimit',
      speedLimitKbps?: number
    ) => {
      if (action === 'remove') {
        const targetDl = downloads.find((d) => d.id === id);
        const decision = await requestPermissionDecision({
          kind: 'delete_confirm',
          detail: targetDl?.filename || id,
        });
        if (decision === 'deny') return;
      }

      if (id.startsWith('ext-dl-')) {
        const numericId = Number(id.replace('ext-dl-', ''));
        const extApi = (typeof window !== 'undefined' && ((window as any).browser || (window as any).chrome)) || null;
        if (extApi?.downloads && Number.isFinite(numericId)) {
          try {
            if (action === 'pause') await extApi.downloads.pause(numericId);
            else if (action === 'resume') await extApi.downloads.resume(numericId);
            else if (action === 'cancel') await extApi.downloads.cancel(numericId);
            else if (action === 'remove') await extApi.downloads.erase({ id: numericId });
          } catch {}
        }
        if (action === 'remove') {
          setDownloads((prev) => prev.filter((d) => d.id !== id));
        } else {
          void refreshDownloads();
        }
        return;
      }

      if (id.startsWith('wv2-')) {
        if (action === 'pause') {
          if (typeof window !== 'undefined') {
            window.BrowserBridge?.pauseNativeDownload(id);
          }
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === id ? { ...d, status: 'paused', state: 'in_progress', canResume: true, currentSpeedKbps: 0 } : d
            )
          );
        } else if (action === 'resume') {
          if (typeof window !== 'undefined') {
            window.BrowserBridge?.resumeNativeDownload(id);
          }
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === id ? { ...d, status: 'downloading', state: 'in_progress' } : d
            )
          );
        } else if (action === 'cancel') {
          if (typeof window !== 'undefined') {
            window.BrowserBridge?.cancelNativeDownload(id);
          }
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === id ? { ...d, status: 'failed', state: 'interrupted', canResume: false, currentSpeedKbps: 0 } : d
            )
          );
        } else if (action === 'remove') {
          setDownloads((prev) => prev.filter((d) => d.id !== id));
          setSessionDownloadIds((prev) => prev.filter((sid) => sid !== id));
        }
        return;
      }

      if (id.startsWith('pc-stream-') || id.startsWith('pc-dl-') || id.startsWith('pc-data-')) {
        if (action === 'cancel' || action === 'pause') {
          const ctrl = clientDownloadAbortsRef.current.get(id);
          if (ctrl) {
            ctrl.abort();
            clientDownloadAbortsRef.current.delete(id);
          }
          setDownloads((prev) =>
            prev.map((d) =>
              d.id === id ? { ...d, status: 'failed', state: 'interrupted', currentSpeedKbps: 0 } : d
            )
          );
        } else if (action === 'remove') {
          const ctrl = clientDownloadAbortsRef.current.get(id);
          if (ctrl) {
            ctrl.abort();
            clientDownloadAbortsRef.current.delete(id);
          }
          setDownloads((prev) => prev.filter((d) => d.id !== id));
        }
        return;
      }

      try {
        const res = await fetch('/api/downloads/control', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, action, speedLimitKbps }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          if (action === 'remove') {
            setDownloads((prev) => prev.filter((d) => d.id !== id));
          } else if (data?.download) {
            setDownloads((prev) => prev.map((d) => (d.id === id ? data.download : d)));
          }
        } else if (action === 'remove') {
          setDownloads((prev) => prev.filter((d) => d.id !== id));
        }
      } catch {}
    },
    [downloads, refreshDownloads, requestPermissionDecision, setDownloads, setSessionDownloadIds]
  );

  const handleChangeSpeedLimit = useCallback(
    (kbps: number) => {
      const clean = Math.max(0, Math.round(kbps));
      setDownloadSpeedLimitKbps(clean);
      fetch('/api/downloads/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setGlobalLimit', speedLimitKbps: clean }),
      })
        .then(() => refreshDownloads())
        .catch(() => {});
      showToast(
        clean === 0
          ? languageRef.current === 'ar'
            ? 'تم فتح سرعة التحميل القصوى'
            : 'Download speed limit removed (Unlimited)'
          : languageRef.current === 'ar'
          ? `تم تحديد سرعة التحميل بـ ${clean} KB/s`
          : `Download speed capped at ${clean} KB/s`
      );
    },
    [languageRef, refreshDownloads, setDownloadSpeedLimitKbps, showToast]
  );

  return {
    downloads,
    setDownloads,
    downloadShelfDismissed,
    setDownloadShelfDismissed,
    sessionDownloadIds,
    setSessionDownloadIds,
    autoSavePendingDownloadIdsRef,
    autoSavedDownloadIdsRef,
    triggerLocalPcDownload,
    refreshDownloads,
    handleStartDownload,
    handleControlDownload,
    handleChangeSpeedLimit,
  };
}
