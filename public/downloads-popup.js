const extApi = typeof browser !== 'undefined' ? browser : chrome;

let activeTab = 'downloads';
const listEl = document.getElementById('listContainer');
const tabDownloads = document.getElementById('tabDownloads');
const tabExtensions = document.getElementById('tabExtensions');
const openNewTabBtn = document.getElementById('openNewTabBtn');

function fmtBytes(bytes) {
  if (!bytes || bytes < 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function baseName(filePath) {
  if (!filePath) return 'Download';
  const parts = String(filePath).split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

async function render() {
  if (!listEl) return;
  if (activeTab === 'downloads') {
    let items = [];
    try {
      items = await extApi.downloads.search({ limit: 30, orderBy: ['-startTime'] });
    } catch {
      const { trackedDownloads = {} } = await extApi.storage.session.get('trackedDownloads');
      items = Object.values(trackedDownloads);
    }

    if (!items.length) {
      listEl.innerHTML = '<div class="empty">No downloads yet. Active downloads appear here automatically.</div>';
      return;
    }

    listEl.innerHTML = '';
    for (const d of items) {
      const card = document.createElement('div');
      card.className = 'card';

      const total = typeof d.totalBytes === 'number' ? d.totalBytes : -1;
      const received = typeof d.bytesReceived === 'number' ? d.bytesReceived : 0;
      const pct = total > 0 ? Math.min(100, Math.floor((received / total) * 100)) : null;

      const statusText =
        d.state === 'complete'
          ? 'Complete'
          : d.state === 'interrupted'
          ? `Interrupted${d.error ? ` (${d.error})` : ''}`
          : pct !== null
          ? `${pct}%`
          : 'Downloading...';

      card.innerHTML = `
        <div class="name">${baseName(d.filename || d.url)}</div>
        <div class="meta">
          <span>${fmtBytes(received)}${total > 0 ? ` / ${fmtBytes(total)}` : ''}</span>
          <span>${statusText}</span>
        </div>
        <div class="bar">
          <div class="fill ${d.state === 'complete' ? 'complete' : d.state === 'interrupted' ? 'interrupted' : pct === null ? 'indeterminate' : ''}" style="${pct !== null ? `width:${pct}%` : d.state === 'complete' ? 'width:100%' : ''}"></div>
        </div>
      `;

      const actions = document.createElement('div');
      actions.className = 'actions';
      if (d.state === 'in_progress' && !d.paused) {
        const pauseBtn = document.createElement('button');
        pauseBtn.className = 'mini-btn';
        pauseBtn.textContent = 'Pause';
        pauseBtn.onclick = () => extApi.downloads.pause(d.id).then(render);
        actions.appendChild(pauseBtn);
      } else if ((d.paused || d.state === 'interrupted') && d.canResume) {
        const resumeBtn = document.createElement('button');
        resumeBtn.className = 'mini-btn';
        resumeBtn.textContent = 'Resume';
        resumeBtn.onclick = () => extApi.downloads.resume(d.id).then(render);
        actions.appendChild(resumeBtn);
      }
      if (d.state === 'in_progress') {
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'mini-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = () => extApi.downloads.cancel(d.id).then(render);
        actions.appendChild(cancelBtn);
      } else {
        const eraseBtn = document.createElement('button');
        eraseBtn.className = 'mini-btn';
        eraseBtn.textContent = 'Erase';
        eraseBtn.onclick = () => extApi.downloads.erase({ id: d.id }).then(render);
        actions.appendChild(eraseBtn);
      }
      card.appendChild(actions);
      listEl.appendChild(card);
    }
  } else {
    let extensions = [];
    try {
      if (extApi.management?.getAll) {
        extensions = await extApi.management.getAll();
      } else {
        const res = await extApi.storage.session.get('installedExtensions');
        extensions = res.installedExtensions || [];
      }
    } catch {}

    if (!extensions.length) {
      listEl.innerHTML = '<div class="empty">No extensions detected.</div>';
      return;
    }

    listEl.innerHTML = '';
    for (const ext of extensions) {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="name">${ext.name} (v${ext.version || '1.0'})</div>
        <div class="meta">
          <span>${ext.enabled ? 'Enabled' : 'Disabled'}</span>
          <span>${(ext.permissions || []).slice(0, 3).join(', ') || 'standard'}</span>
        </div>
      `;
      listEl.appendChild(card);
    }
  }
}

tabDownloads?.addEventListener('click', () => {
  activeTab = 'downloads';
  tabDownloads.classList.add('active');
  tabExtensions?.classList.remove('active');
  void render();
});

tabExtensions?.addEventListener('click', () => {
  activeTab = 'extensions';
  tabExtensions.classList.add('active');
  tabDownloads?.classList.remove('active');
  void render();
});

openNewTabBtn?.addEventListener('click', () => {
  extApi.tabs?.create({ url: 'chrome://newtab' });
});

extApi.storage.onChanged.addListener((changes, area) => {
  if (area === 'session') void render();
});

setInterval(() => {
  if (activeTab === 'downloads') void render();
}, 1000);

void render();
