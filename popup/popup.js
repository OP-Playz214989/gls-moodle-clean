const STORAGE_KEY = 'glsMoodleSettings';

const DEFAULT_SETTINGS = {
  enabled: true,
  theme: 'light',
  divisionFilter: 'all',
  compactSidebar: false,
  compactDensity: false,
  hideOnlineUsers: false,
  cleanCourseBanners: true,
  showCountdowns: true,
  showFilenameHelper: true,
  fileInfo: {
    division: '',
    srNo: '',
    fullName: '',
    separator: '_',
    extension: '',
  },
};

let settings = structuredClone(DEFAULT_SETTINGS);
let detectedProfileName = '';

function mergeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...DEFAULT_SETTINGS,
    ...src,
    fileInfo: {
      ...DEFAULT_SETTINGS.fileInfo,
      ...(src.fileInfo && typeof src.fileInfo === 'object' ? src.fileInfo : {}),
    },
  };
}

function buildFilename(info = settings.fileInfo) {
  const sep = info.separator || '_';
  const parts = [
    (info.division || '').trim().toUpperCase(),
    (info.srNo || '').trim(),
    (info.fullName || '').trim(),
  ].filter(Boolean);
  if (!parts.length) return '';
  const ext = (info.extension || '').trim();
  const base = parts.join(sep);
  return ext ? `${base}${ext.startsWith('.') ? ext : `.${ext}`}` : base;
}

async function saveSettings(patch) {
  settings = mergeSettings({
    ...settings,
    ...patch,
    fileInfo: patch.fileInfo ? { ...settings.fileInfo, ...patch.fileInfo } : settings.fileInfo,
  });
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
  render();
}

function syncPopupSegThumb(seg) {
  if (!seg) return;
  const activeBtn = seg.querySelector('.seg-btn.is-active');
  if (!activeBtn || !activeBtn.offsetWidth) return;
  let thumb = seg.querySelector('.seg-thumb');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.style.transition = 'none';
    seg.prepend(thumb);
    seg.classList.add('has-thumb');
    thumb.style.width = `${activeBtn.offsetWidth}px`;
    thumb.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    void thumb.offsetWidth;
    thumb.style.transition = '';
    return;
  }
  seg.classList.add('has-thumb');
  thumb.style.width = `${activeBtn.offsetWidth}px`;
  thumb.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
}

function render() {
  const isDark = settings.theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  const themeBtn = document.getElementById('toggleTheme');
  if (themeBtn) {
    themeBtn.setAttribute('aria-checked', String(isDark));
    themeBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  }

  document.getElementById('toggleEnabled').checked = settings.enabled;
  document.getElementById('controlsStack').classList.toggle('is-disabled', !settings.enabled);

  document.querySelectorAll('.seg-btn[data-div]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.div === settings.divisionFilter);
  });
  syncPopupSegThumb(document.querySelector('.segmented'));

  document.getElementById('toggleCompactSidebar').checked = Boolean(settings.compactSidebar);
  document.getElementById('toggleBanners').checked = settings.cleanCourseBanners !== false;
  document.getElementById('toggleCountdowns').checked = settings.showCountdowns !== false;
  document.getElementById('toggleDensity').checked = Boolean(settings.compactDensity);
  document.getElementById('toggleHideOnline').checked = Boolean(settings.hideOnlineUsers);

  const fnDiv = document.getElementById('fnDiv');
  const fnSr = document.getElementById('fnSr');
  const fnName = document.getElementById('fnName');
  if (document.activeElement !== fnDiv) fnDiv.value = settings.fileInfo.division || '';
  if (document.activeElement !== fnSr) fnSr.value = settings.fileInfo.srNo || '';
  if (document.activeElement !== fnName) fnName.value = settings.fileInfo.fullName || '';

  const sep = settings.fileInfo.separator || '_';
  document.querySelectorAll('.mini-btn[data-sep]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.sep === sep);
  });
  document.getElementById('fnPdf').checked = settings.fileInfo.extension === '.pdf';

  const built = buildFilename();
  const preview = document.getElementById('fnPreview');
  const copyBtn = document.getElementById('copyFnBtn');
  if (built) {
    preview.textContent = built;
    preview.classList.remove('is-empty');
    copyBtn.disabled = false;
  } else {
    preview.textContent = 'Division_SrNo_FullName';
    preview.classList.add('is-empty');
    copyBtn.disabled = true;
  }

  const profileBtn = document.getElementById('useProfileBtn');
  profileBtn.hidden = !detectedProfileName || settings.fileInfo.fullName === detectedProfileName;
}

async function pingActiveTab() {
  const dot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'GLS_PING' });
    if (response?.ok) {
      dot.classList.add('is-live');
      statusText.textContent = 'Active on this tab';
      if (response.profileName) {
        detectedProfileName = response.profileName;
        render();
      }
      return;
    }
  } catch {
    // Active tab is not btech.glsmoodle.in (expected outside Moodle)
  }
  dot.classList.remove('is-live');
  statusText.textContent = 'Ready for btech.glsmoodle.in';
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await chrome.storage.local.get(STORAGE_KEY);
    settings = mergeSettings(res[STORAGE_KEY]);
  } catch (err) {
    console.warn('[GLS Moodle Clean popup] Load failed:', err);
  }
  render();
  pingActiveTab();

  // Master toggle
  document.getElementById('toggleEnabled').addEventListener('change', (e) => {
    saveSettings({ enabled: e.target.checked });
  });

  // Draggable Liquid Glass light/dark sliding switch
  const themeBtn = document.getElementById('toggleTheme');
  const tThumb = themeBtn.querySelector('.glass-thumb');
  const tSun = themeBtn.querySelector('.glass-sun');
  const tMoon = themeBtn.querySelector('.glass-moon');
  let tDrag = false, tMoved = false, tSuppress = false, tStartX = 0, tStartP = 0, tCurP = 0;
  const MAX_POPUP_X = 27;

  const setPopThemeDrag = (p) => {
    const c = Math.max(0, Math.min(1, p));
    const travel = MAX_POPUP_X - 5;
    let x = c * travel;
    if (p < 0) x = Math.tanh(p * 1.4) * 2;
    if (p > 1) x = travel + Math.tanh((p - 1) * 1.4) * 2;
    tThumb.style.transform = `translateX(${x}px)`;
    tSun.style.opacity = String(1 - c * 0.6);
    tSun.style.transform = `rotate(${c * 35}deg) scale(${1 - c * 0.16})`;
    tMoon.style.opacity = String(0.4 + c * 0.6);
    tMoon.style.transform = `rotate(${-20 + c * 20}deg) scale(${0.88 + c * 0.12})`;
  };
  const clearPopThemeDrag = () => {
    [tThumb, tSun, tMoon].forEach((el) => { el.style.transform = ''; el.style.opacity = ''; });
  };
  themeBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const tRect = tThumb.getBoundingClientRect();
    if (e.clientX < tRect.left || e.clientX > tRect.right || e.clientY < tRect.top || e.clientY > tRect.bottom) return;
    tDrag = true; tMoved = false; tStartX = e.clientX;
    tStartP = settings.theme === 'dark' ? 1 : 0; tCurP = tStartP;
    themeBtn.classList.add('is-dragging');
    try { themeBtn.setPointerCapture(e.pointerId); } catch {}
    setPopThemeDrag(tCurP);
  });
  themeBtn.addEventListener('pointermove', (e) => {
    if (!tDrag) return;
    const dx = e.clientX - tStartX;
    if (Math.abs(dx) > 4) tMoved = true;
    tCurP = tStartP + dx / MAX_POPUP_X;
    setPopThemeDrag(tCurP);
  });
  const endPopTheme = (e, cancelled) => {
    if (!tDrag) return;
    tDrag = false;
    try { if (themeBtn.hasPointerCapture(e.pointerId)) themeBtn.releasePointerCapture(e.pointerId); } catch {}
    themeBtn.classList.remove('is-dragging');
    clearPopThemeDrag();
    if (!cancelled && tMoved) {
      tSuppress = true;
      const next = tCurP >= 0.5 ? 'dark' : 'light';
      if (next !== settings.theme) saveSettings({ theme: next });
    }
  };
  themeBtn.addEventListener('pointerup', (e) => endPopTheme(e, false));
  themeBtn.addEventListener('pointercancel', (e) => endPopTheme(e, true));
  themeBtn.addEventListener('click', (e) => {
    if (tSuppress) { tSuppress = false; return; }
    let next = settings.theme === 'dark' ? 'light' : 'dark';
    if (e.detail !== 0) {
      const rect = themeBtn.getBoundingClientRect();
      if (rect.width > 0) {
        const clicked = e.clientX - rect.left >= rect.width / 2 ? 'dark' : 'light';
        if (clicked === settings.theme) return;
        next = clicked;
      }
    }
    saveSettings({ theme: next });
  });

  // Draggable Liquid Glass Division filter segmented control
  const seg = document.querySelector('.segmented');
  let sDrag = false, sMoved = false, sSuppress = false, sStartX = 0, sStartLeft = 0, sMetrics = [], sCurLeft = 0, sCurW = 0;
  const pickSeg = (btn) => {
    document.querySelectorAll('.seg-btn[data-div]').forEach((b) => b.classList.toggle('is-active', b === btn));
    syncPopupSegThumb(seg);
    saveSettings({ divisionFilter: btn.dataset.div });
  };
  document.querySelectorAll('.seg-btn[data-div]').forEach((btn) => {
    btn.addEventListener('click', () => pickSeg(btn));
  });
  seg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const thumb = seg.querySelector('.seg-thumb');
    if (!thumb) return;
    const tRect = thumb.getBoundingClientRect();
    if (e.clientX < tRect.left || e.clientX > tRect.right || e.clientY < tRect.top || e.clientY > tRect.bottom) return;
    sMetrics = Array.from(seg.querySelectorAll('.seg-btn')).map((el) => ({ el, left: el.offsetLeft, width: el.offsetWidth, center: el.offsetLeft + el.offsetWidth / 2 }));
    const cur = seg.querySelector('.seg-btn.is-active') || sMetrics[0].el;
    sDrag = true; sMoved = false; sSuppress = false; sStartX = e.clientX; sStartLeft = cur.offsetLeft; sCurLeft = sStartLeft; sCurW = cur.offsetWidth;
  });
  seg.addEventListener('pointermove', (e) => {
    if (!sDrag || !sMetrics.length) return;
    const dx = e.clientX - sStartX;
    if (!sMoved && Math.abs(dx) > 4) {
      sMoved = true;
      seg.classList.add('is-dragging');
      try { seg.setPointerCapture(e.pointerId); } catch {}
    }
    if (!sMoved) return;
    const thumb = seg.querySelector('.seg-thumb');
    if (!thumb) return;
    const minL = sMetrics[0].left, maxL = sMetrics[sMetrics.length - 1].left;
    let rawL = sStartLeft + dx;
    if (rawL < minL) rawL = minL + (rawL - minL) * 0.2;
    if (rawL > maxL) rawL = maxL + (rawL - maxL) * 0.2;
    sCurLeft = rawL;
    thumb.style.width = `${sCurW}px`;
    thumb.style.transform = `translateX(${rawL}px)`;
  });
  const endSeg = (e, cancelled) => {
    if (!sDrag) return;
    sDrag = false;
    try { if (seg.hasPointerCapture(e.pointerId)) seg.releasePointerCapture(e.pointerId); } catch {}
    seg.classList.remove('is-dragging');
    if (cancelled) { syncPopupSegThumb(seg); return; }
    if (sMoved) {
      sSuppress = true;
      const center = sCurLeft + sCurW / 2;
      let best = sMetrics[0];
      sMetrics.forEach((m) => { if (Math.abs(m.center - center) < Math.abs(best.center - center)) best = m; });
      if (best?.el) pickSeg(best.el);
    }
  };
  seg.addEventListener('pointerup', (e) => endSeg(e, false));
  seg.addEventListener('pointercancel', (e) => endSeg(e, true));
  seg.addEventListener('click', (e) => { if (sSuppress) { sSuppress = false; e.preventDefault(); e.stopPropagation(); } }, true);

  // Preference switches
  document.getElementById('toggleCompactSidebar').addEventListener('change', (e) => {
    saveSettings({ compactSidebar: e.target.checked });
  });
  document.getElementById('toggleBanners').addEventListener('change', (e) => {
    saveSettings({ cleanCourseBanners: e.target.checked });
  });
  document.getElementById('toggleCountdowns').addEventListener('change', (e) => {
    saveSettings({ showCountdowns: e.target.checked });
  });
  document.getElementById('toggleDensity').addEventListener('change', (e) => {
    saveSettings({ compactDensity: e.target.checked });
  });
  document.getElementById('toggleHideOnline').addEventListener('change', (e) => {
    saveSettings({ hideOnlineUsers: e.target.checked });
  });

  // Filename helper inputs
  document.getElementById('fnDiv').addEventListener('input', (e) => {
    saveSettings({ fileInfo: { division: e.target.value.toUpperCase() } });
  });
  document.getElementById('fnSr').addEventListener('input', (e) => {
    saveSettings({ fileInfo: { srNo: e.target.value } });
  });
  document.getElementById('fnName').addEventListener('input', (e) => {
    saveSettings({ fileInfo: { fullName: e.target.value } });
  });

  document.querySelectorAll('.mini-btn[data-sep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      saveSettings({ fileInfo: { separator: btn.dataset.sep } });
    });
  });

  document.getElementById('fnPdf').addEventListener('change', (e) => {
    saveSettings({ fileInfo: { extension: e.target.checked ? '.pdf' : '' } });
  });

  document.getElementById('useProfileBtn').addEventListener('click', () => {
    if (!detectedProfileName) return;
    saveSettings({ fileInfo: { fullName: detectedProfileName } });
  });

  document.getElementById('copyFnBtn').addEventListener('click', async () => {
    const built = buildFilename();
    if (!built) return;
    const btn = document.getElementById('copyFnBtn');
    try {
      await navigator.clipboard.writeText(built);
      btn.textContent = 'Copied!';
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.textContent = 'Copy';
        btn.classList.remove('is-copied');
      }, 1500);
    } catch {
      btn.textContent = 'Failed';
      setTimeout(() => {
        btn.textContent = 'Copy';
      }, 1500);
    }
  });
});
