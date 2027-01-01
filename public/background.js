// Vortex MV3 Service Worker — Real chrome.downloads / browser.downloads & chrome.management tracker
const extApi = typeof browser !== 'undefined' ? browser : chrome;
const POLL_INTERVAL_MS = 1000;
let pollTimer = null;

async function getStateMap() {
  const res = await extApi.storage.session.get(['trackedDownloads', 'installedExtensions']);
  return {
    tracked: res.trackedDownloads || {},
    extensions: res.installedExtensions || [],
  };
}

async function saveTrackedDownloads(tracked) {
  await extApi.storage.session.set({ trackedDownloads: tracked });
}

function serializeDownloadItem(item) {
  const totalBytes = typeof item.totalBytes === 'number' ? item.totalBytes : -1;
  const bytesReceived = typeof item.bytesReceived === 'number' ? item.bytesReceived : 0;
  const pct =
    totalBytes > 0 ? Math.min(100, Math.floor((bytesReceived / totalBytes) * 100)) : null;

  return {
    id: item.id,
    filename: item.filename || item.url || `download-${item.id}`,
    url: item.url || '',
    state: item.state || 'in_progress', // 'in_progress' | 'complete' | 'interrupted'
    bytesReceived,
    totalBytes,
    pct,
    canResume: Boolean(item.canResume),
    paused: Boolean(item.paused),
    error: item.error || null,
    startTime: item.startTime || new Date().toISOString(),
  };
}

async function pollOnce() {
  const { tracked } = await getStateMap();
  const activeIds = Object.values(tracked)
    .filter((d) => d && d.state === 'in_progress')
    .map((d) => Number(d.id))
    .filter((id) => Number.isFinite(id));

  if (activeIds.length === 0) {
    stopPolling();
    return;
  }

  const results = await Promise.all(
    activeIds.map((id) =>
      extApi.downloads
        .search({ id })
        .catch(() => [])
    )
  );

  let anyStillInProgress = false;
  for (const list of results) {
    const item = Array.isArray(list) ? list[0] : null;
    if (!item) continue;
    const serialized = serializeDownloadItem(item);
    tracked[String(item.id)] = serialized;
    await extApi.storage.session.set({
      [`dl:${item.id}`]: {
        pct: serialized.pct,
        received: serialized.bytesReceived,
        total: serialized.totalBytes,
        state: serialized.state,
      },
    });
    if (serialized.state === 'in_progress') {
      anyStillInProgress = true;
    }
  }

  await saveTrackedDownloads(tracked);
  if (!anyStillInProgress) {
    stopPolling();
  }
}

function startPollingProgress() {
  if (pollTimer !== null) return;
  pollTimer = setInterval(() => {
    void pollOnce();
  }, POLL_INTERVAL_MS);
}

function stopPolling() {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function syncExtensionsInventory() {
  if (!extApi.management?.getAll) return;
  try {
    const list = await extApi.management.getAll();
    const compact = list.map((ext) => ({
      id: ext.id,
      name: ext.name,
      shortName: ext.shortName || ext.name,
      version: ext.version,
      enabled: ext.enabled,
      type: ext.type,
      permissions: ext.permissions || [],
      hostPermissions: ext.hostPermissions || [],
    }));
    await extApi.storage.session.set({ installedExtensions: compact });
  } catch {
    // ignore if management permission restricted
  }
}

extApi.downloads.onCreated.addListener(async (item) => {
  const { tracked } = await getStateMap();
  tracked[String(item.id)] = serializeDownloadItem(item);
  await saveTrackedDownloads(tracked);
  if (item.state === 'in_progress') {
    startPollingProgress();
  }
});

extApi.downloads.onChanged.addListener(async (delta) => {
  const { tracked } = await getStateMap();
  const key = String(delta.id);
  const existing = tracked[key] || { id: delta.id, state: 'in_progress', bytesReceived: 0, totalBytes: -1 };

  if (delta.filename?.current) existing.filename = delta.filename.current;
  if (delta.state?.current) existing.state = delta.state.current;
  if (delta.canResume?.current !== undefined) existing.canResume = delta.canResume.current;
  if (delta.paused?.current !== undefined) existing.paused = delta.paused.current;
  if (delta.error?.current !== undefined) existing.error = delta.error.current;
  if (delta.totalBytes?.current !== undefined) existing.totalBytes = delta.totalBytes.current;

  // Query fresh byte counts on state transition
  try {
    const [fresh] = await extApi.downloads.search({ id: delta.id });
    if (fresh) {
      tracked[key] = serializeDownloadItem(fresh);
    } else {
      tracked[key] = existing;
    }
  } catch {
    tracked[key] = existing;
  }

  await saveTrackedDownloads(tracked);

  const hasActive = Object.values(tracked).some((d) => d && d.state === 'in_progress');
  if (hasActive) {
    startPollingProgress();
  } else {
    stopPolling();
  }
});

extApi.downloads.onErased.addListener(async (id) => {
  const { tracked } = await getStateMap();
  delete tracked[String(id)];
  await saveTrackedDownloads(tracked);
  await extApi.storage.session.remove(`dl:${id}`).catch(() => {});
});

extApi.runtime.onInstalled.addListener(async () => {
  try {
    const recent = await extApi.downloads.search({ limit: 25, orderBy: ['-startTime'] });
    const tracked = {};
    let hasActive = false;
    for (const item of recent) {
      tracked[String(item.id)] = serializeDownloadItem(item);
      if (item.state === 'in_progress') hasActive = true;
    }
    await saveTrackedDownloads(tracked);
    if (hasActive) startPollingProgress();
  } catch {}
  await syncExtensionsInventory();
});

if (extApi.management) {
  extApi.management.onInstalled?.addListener(() => void syncExtensionsInventory());
  extApi.management.onUninstalled?.addListener(() => void syncExtensionsInventory());
  extApi.management.onEnabled?.addListener(() => void syncExtensionsInventory());
  extApi.management.onDisabled?.addListener(() => void syncExtensionsInventory());
}
