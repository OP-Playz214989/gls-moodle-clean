/**
 * GLS Moodle Clean — Content Script
 * Transforms btech.glsmoodle.in into a calm, minimal Notion/Apple-inspired
 * workspace with deadline countdowns, Div A/B filtering, editorial course
 * covers, collapsible slim sidebar, inline filename helper, and cleaner docs.
 */
(() => {
  if (window.__glsMoodleCleanLoaded) return;
  window.__glsMoodleCleanLoaded = true;

  const STORAGE_KEY = 'glsMoodleSettings';

  const DEFAULT_SETTINGS = {
    enabled: true,
    theme: 'light', // 'light' | 'dark'
    divisionFilter: 'all', // 'all' | 'A' | 'B'
    compactSidebar: false,
    compactDensity: false,
    hideOnlineUsers: false,
    cleanCourseBanners: true,
    showCountdowns: true,
    showFilenameHelper: true,
    courseView3D: true,
    ignoredAssignments: [],
    fileInfo: {
      division: '',
      srNo: '',
      fullName: '',
      separator: '_',
      extension: '',
    },
  };

  let settings = structuredClone(DEFAULT_SETTINGS);
  let showIgnoredItems = false;
  const movedNodes = new WeakMap();
  let profileCache = { rawName: '', fullName: '', firstName: '' };
  let observer = null;
  let glassAttrObserver = null;
  let observeTimer = null;
  let countdownInterval = null;
  let toastTimer = null;
  let isApplying = false;
  const glassFilterCache = new Map();

  // ---------------------------------------------------------------------------
  // Static Minimal SVG Icons (Lucide-inspired, 1.8px stroke)
  // ---------------------------------------------------------------------------
  const ICONS = {
    sigma: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7V4H6l6 8-6 8h12v-3"/></svg>`,
    terminal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
    cpu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>`,
    leaf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
    compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    message: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="9" y1="3" x2="9" y2="21"/><path d="m15 9-3 3 3 3"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    fileText: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
    fileCheck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" fill-opacity="0.12"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>`,
    quizCheck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fill-opacity="0.12"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/></svg>`,
    forumMsg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="currentColor" fill-opacity="0.12"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="13" y2="13"/></svg>`,
    folderMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" fill="currentColor" fill-opacity="0.13"/></svg>`,
    linkMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    slidesMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2.5" fill="currentColor" fill-opacity="0.12"/><line x1="12" y1="16" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/></svg>`,
    tableMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" fill-opacity="0.12"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="10" y1="9" x2="10" y2="21"/></svg>`,
    archiveMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="5" rx="1.5" fill="currentColor" fill-opacity="0.14"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><line x1="10" y1="13" x2="14" y2="13"/></svg>`,
    calMod: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3" fill="currentColor" fill-opacity="0.12"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity="0.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2.5 12h2.2M19.3 12h2.2M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.3 14.5A8.2 8.2 0 1 1 9.5 3.7a6.6 6.6 0 0 0 10.8 10.8z" fill="currentColor" fill-opacity="0.22"/></svg>`,
    eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
    restore: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
  };

  // ---------------------------------------------------------------------------
  // Subject Theme Palette (Tailored to GLS B.Tech CSE courses + hash fallback)
  // ---------------------------------------------------------------------------
  const PALETTES = [
    { match: /ieme|math|calcul|algebra/i, bg: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)', ink: '#3730a3', darkBg: 'linear-gradient(135deg, rgba(99, 102, 241, 0.24) 0%, rgba(67, 56, 202, 0.14) 100%)', darkInk: '#c7d2fe', dot: '#6366f1', code: 'MATH', icon: 'sigma', tag: 'Core Theory' },
    { match: /icpl|icpp|program|coding|python|java|\bc\b.*lab/i, bg: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', ink: '#065f46', darkBg: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.12) 100%)', darkInk: '#a7f3d0', dot: '#10b981', code: 'CODE', icon: 'terminal', tag: 'Lab & Coding' },
    { match: /iprcoa|icoa|organization|architecture|coa/i, bg: 'linear-gradient(135deg, #f0f9ff 0%, #dbeafe 100%)', ink: '#075985', darkBg: 'linear-gradient(135deg, rgba(14, 165, 233, 0.22) 0%, rgba(2, 132, 199, 0.12) 100%)', darkInk: '#bae6fd', dot: '#0ea5e9', code: 'COA', icon: 'cpu', tag: 'Systems' },
    { match: /\bies\b|es-|environment|sustain/i, bg: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', ink: '#166534', darkBg: 'linear-gradient(135deg, rgba(34, 197, 94, 0.2) 0%, rgba(22, 163, 74, 0.1) 100%)', darkInk: '#bbf7d0', dot: '#22c55e', code: 'ES', icon: 'leaf', tag: 'Applied' },
    { match: /iuhv|human\s*value|ethics|uhv/i, bg: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', ink: '#92400e', darkBg: 'linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(217, 119, 6, 0.1) 100%)', darkInk: '#fde68a', dot: '#f59e0b', code: 'UHV', icon: 'compass', tag: 'Foundation' },
    { match: /ibcps|bcps|communicat|english|business/i, bg: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)', ink: '#9f1239', darkBg: 'linear-gradient(135deg, rgba(244, 63, 94, 0.22) 0%, rgba(225, 29, 72, 0.1) 100%)', darkInk: '#fecdd3', dot: '#f43f5e', code: 'BCPS', icon: 'message', tag: 'Communication' },
    { match: /ibtech|induction|orient/i, bg: 'linear-gradient(135deg, #eff6ff 0%, #e0f2fe 100%)', ink: '#1e40af', darkBg: 'linear-gradient(135deg, rgba(59, 130, 246, 0.24) 0%, rgba(37, 99, 235, 0.12) 100%)', darkInk: '#bfdbfe', dot: '#3b82f6', code: 'B.TECH', icon: 'book', tag: 'Programme' },
  ];

  const FALLBACK_PALETTES = [
    { bg: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)', ink: '#5b21b6', darkBg: 'linear-gradient(135deg, rgba(139, 92, 246, 0.22) 0%, rgba(109, 40, 217, 0.12) 100%)', darkInk: '#ddd6fe', dot: '#8b5cf6', icon: 'book', tag: 'Course' },
    { bg: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)', ink: '#115e59', darkBg: 'linear-gradient(135deg, rgba(20, 184, 166, 0.22) 0%, rgba(13, 148, 136, 0.12) 100%)', darkInk: '#99f6e4', dot: '#14b8a6', icon: 'book', tag: 'Course' },
    { bg: 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)', ink: '#9a3412', darkBg: 'linear-gradient(135deg, rgba(249, 115, 22, 0.22) 0%, rgba(234, 88, 12, 0.12) 100%)', darkInk: '#fed7aa', dot: '#f97316', icon: 'book', tag: 'Course' },
    { bg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)', ink: '#334155', darkBg: 'linear-gradient(135deg, rgba(148, 163, 184, 0.18) 0%, rgba(100, 116, 139, 0.1) 100%)', darkInk: '#cbd5e1', dot: '#64748b', icon: 'book', tag: 'Course' },
  ];

  function getCourseTheme(text = '') {
    for (const p of PALETTES) {
      if (p.match.test(text)) {
        const isLab = /lab|practical|iprcoa|icpl/i.test(text);
        return { ...p, tag: isLab ? 'Practical Lab' : p.tag };
      }
    }
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }
    const base = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
    const cleanCode = (text.trim().split(/\s+/)[0] || 'CRS').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'CRS';
    return { ...base, code: cleanCode };
  }

  function shortenCategory(raw = '') {
    const t = raw.trim();
    if (!t) return '';
    const semMatch = t.match(/semester\s*(\d+)/i);
    if (/integrated\s+b\.?tech/i.test(t) && semMatch) {
      return `Sem ${semMatch[1]} · Integrated B.Tech`;
    }
    return t.replace(/\s*\.{3}$/, '');
  }

  // ---------------------------------------------------------------------------
  // Settings Helpers
  // ---------------------------------------------------------------------------
  function mergeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      ...DEFAULT_SETTINGS,
      ...src,
      ignoredAssignments: Array.isArray(src.ignoredAssignments) ? src.ignoredAssignments : [],
      fileInfo: {
        ...DEFAULT_SETTINGS.fileInfo,
        ...(src.fileInfo && typeof src.fileInfo === 'object' ? src.fileInfo : {}),
      },
    };
  }

  async function loadSettings() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return settings;
    try {
      const res = await chrome.storage.local.get(STORAGE_KEY);
      settings = mergeSettings(res[STORAGE_KEY]);
    } catch (err) {
      console.warn('[GLS Moodle Clean] Failed to load settings:', err);
    }
    return settings;
  }

  async function saveSettings(patch) {
    settings = mergeSettings({
      ...settings,
      ...patch,
      fileInfo: patch.fileInfo ? { ...settings.fileInfo, ...patch.fileInfo } : settings.fileInfo,
    });
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      try {
        await chrome.storage.local.set({ [STORAGE_KEY]: settings });
      } catch (err) {
        console.warn('[GLS Moodle Clean] Failed to save settings:', err);
      }
    }
    applyRootFlags();
  }

  function applyRootFlags() {
    const html = document.documentElement;
    if (settings.enabled) {
      delete html.dataset.glsDisabled;
      html.dataset.glsEnabled = 'true';
    } else {
      html.dataset.glsDisabled = 'true';
      delete html.dataset.glsEnabled;
    }

    if (settings.enabled && settings.theme === 'dark') {
      html.dataset.glsTheme = 'dark';
    } else {
      html.dataset.glsTheme = 'light';
    }

    if (settings.enabled && settings.compactSidebar) {
      html.dataset.glsSidebarCompact = 'true';
    } else {
      delete html.dataset.glsSidebarCompact;
    }

    if (settings.enabled && settings.compactDensity) {
      html.dataset.glsDensity = 'compact';
    } else {
      delete html.dataset.glsDensity;
    }

    if (settings.enabled && settings.hideOnlineUsers) {
      html.dataset.glsHideOnline = 'true';
    } else {
      delete html.dataset.glsHideOnline;
    }

    const themeBtn = document.querySelector('.gls-theme-switch');
    if (themeBtn) {
      const isDark = settings.theme === 'dark';
      themeBtn.setAttribute('aria-checked', String(isDark));
      themeBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    }
  }

  let themeAnimTimer = null;
  let activeThemeVT = null;
  let pendingLocalTheme = null;
  function pulseThemeTransition() {
    const html = document.documentElement;
    html.dataset.glsThemeAnimating = 'true';
    clearTimeout(themeAnimTimer);
    themeAnimTimer = setTimeout(() => {
      delete html.dataset.glsThemeAnimating;
    }, 200);
  }

  function applyThemeWithReveal(nextTheme, sourceEl = null, persist = true) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const anchor = sourceEl || document.querySelector('.gls-theme-switch');

    const commitTheme = () => {
      settings.theme = nextTheme;
      applyRootFlags();
    };

    if (!document.startViewTransition || reduced || !anchor) {
      pulseThemeTransition();
      commitTheme();
      if (persist) saveSettings({ theme: nextTheme });
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const maxR = Math.ceil(Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    ));

    // Skip per-element color fade so the new snapshot captures final colors cleanly
    clearTimeout(themeAnimTimer);
    delete document.documentElement.dataset.glsThemeAnimating;

    try {
      activeThemeVT?.skipTransition?.();
    } catch {
      // Ignore if previous transition already ended
    }

    const vt = document.startViewTransition(commitTheme);
    activeThemeVT = vt;

    vt.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxR}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 500,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => { });

    vt.finished
      .finally(() => {
        if (activeThemeVT === vt) activeThemeVT = null;
      });

    if (persist) {
      pendingLocalTheme = nextTheme;
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: { ...settings, theme: nextTheme } }).catch(() => {
          pendingLocalTheme = null;
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Real Optical Glass SVG Refraction Filters (edge bevel feDisplacementMap)
  // ---------------------------------------------------------------------------
  function buildBevelDisplacementDataUrl(w, h, radius, bevelPx) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    const halfW = w / 2;
    const halfH = h / 2;
    const r = Math.min(radius, halfW, halfH);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Signed distance to rounded rect edge
        const px = Math.abs(x - halfW) - (halfW - r);
        const py = Math.abs(y - halfH) - (halfH - r);
        const ox = Math.max(px, 0);
        const oy = Math.max(py, 0);
        const outside = Math.hypot(ox, oy);
        const inside = Math.min(Math.max(px, py), 0);
        const distFromEdge = -(outside + inside - r); // >0 inside, 0 on border

        let dx = 0;
        let dy = 0;
        if (distFromEdge >= 0 && distFromEdge < bevelPx) {
          // Smooth 3D convex dome lens curve near the rim (clear flat center, zero color split)
          const t = 1 - distFromEdge / bevelPx; // 0 inside flat -> 1 at outer rim
          const mag = Math.pow(t, 1.85);
          let nx = 0;
          let ny = 0;
          if (px > 0 || py > 0) {
            const len = Math.max(0.001, Math.hypot(ox, oy));
            nx = (ox / len) * (x < halfW ? -1 : 1);
            ny = (oy / len) * (y < halfH ? -1 : 1);
          } else if (px > py) {
            nx = x < halfW ? -1 : 1;
          } else {
            ny = y < halfH ? -1 : 1;
          }
          dx = -nx * mag;
          dy = -ny * mag;
        }

        const idx = (y * w + x) * 4;
        data[idx] = Math.round(128 + dx * 127);
        data[idx + 1] = Math.round(128 + dy * 127);
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function ensureRealGlassFilters() {
    let svg = document.getElementById('gls-glass-filters');
    if (svg) return svg;
    if (!document.body) return null;
    const svgNS = 'http://www.w3.org/2000/svg';
    svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('id', 'gls-glass-filters');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;';
    const defs = document.createElementNS(svgNS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    glassFilterCache.clear();
    return svg;
  }

  function getOrCreateGlassFilter(w, h, radius, bevelPx, scale, blur = 0) {
    const rw = Math.max(16, Math.round(w));
    const rh = Math.max(16, Math.round(h));
    const rr = Math.max(2, Math.min(Math.round(radius), Math.floor(Math.min(rw, rh) / 2)));
    const rb = Math.max(3, Math.round(bevelPx));
    const key = `${rw}x${rh}r${rr}b${rb}s${scale}f${blur}`;
    const existing = glassFilterCache.get(key);
    if (existing && document.getElementById(existing)) return existing;

    const svg = ensureRealGlassFilters();
    const defs = svg?.querySelector('defs');
    if (!defs) return null;

    const id = `gls-rg-${key.replace(/[^a-zA-Z0-9-]/g, '_')}`;
    const mapUrl = buildBevelDisplacementDataUrl(rw, rh, rr, rb);
    const svgNS = 'http://www.w3.org/2000/svg';
    const wrapper = document.createElementNS(svgNS, 'svg');
    const blurNode = blur > 0
      ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" edgeMode="duplicate" result="softSrc"/>`
      : '';
    wrapper.innerHTML = `
      <filter id="${id}" x="0" y="0" width="${rw}" height="${rh}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${mapUrl}" x="0" y="0" width="${rw}" height="${rh}" preserveAspectRatio="none" result="disp"/>
        ${blurNode}
        <feDisplacementMap in="${blur > 0 ? 'softSrc' : 'SourceGraphic'}" in2="disp" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    `;
    const filterEl = wrapper.querySelector('filter');
    if (!filterEl) return null;
    defs.appendChild(filterEl);
    glassFilterCache.set(key, id);
    return id;
  }

  function applyGlassLens(el, kind = 'pill') {
    if (!el || !settings.enabled) return;
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (w < 16 || h < 16) return;

    let id = null;
    if (kind === 'menu') {
      const bevel = Math.max(14, Math.min(28, Math.round(Math.min(w, h) * 0.22)));
      id = getOrCreateGlassFilter(w, h, 18, bevel, 28, 3.2);
    } else if (kind === 'popover') {
      const bevel = Math.max(18, Math.min(28, Math.round(Math.min(w, h) * 0.08)));
      id = getOrCreateGlassFilter(w, h, 20, bevel, 26, 4.8);
    } else if (kind === 'thumb') {
      const bevel = Math.max(6, Math.min(10, Math.round(Math.min(w, h) * 0.4)));
      id = getOrCreateGlassFilter(w, h, Math.round(h / 2), bevel, 14, 0);
    } else {
      const bevel = Math.max(7, Math.min(13, Math.round(Math.min(w, h) * 0.38)));
      id = getOrCreateGlassFilter(w, h, Math.round(h / 2), bevel, 18, 0);
    }
    if (!id || el.dataset.glsGlassId === id) return;
    el.dataset.glsGlassId = id;
    el.style.backdropFilter = `url(#${id})`;
    el.style.webkitBackdropFilter = `url(#${id})`;
  }

  function refreshVisibleGlassLenses() {
    if (!settings.enabled) return;
    document.querySelectorAll('.gls-segmented, .gls-theme-switch').forEach((el) => applyGlassLens(el, 'pill'));
    document.querySelectorAll('.gls-seg-thumb, .gls-glass-thumb').forEach((el) => applyGlassLens(el, 'thumb'));
    document.querySelectorAll('.dropdown-menu').forEach((el) => {
      if (el.offsetWidth >= 16 && el.offsetHeight >= 16) {
        applyGlassLens(el, 'menu');
      }
    });
    document.querySelectorAll('.popover-region:not(.collapsed) .popover-region-container').forEach((el) => {
      if (el.offsetWidth >= 16 && el.offsetHeight >= 16) {
        applyGlassLens(el, 'popover');
      }
    });
  }

  const glassCloseTimers = new WeakMap();

  function triggerMenuCloseAnim(el, isPopover = false) {
    if (!el || el.classList.contains('gls-closing')) return;
    const prevTimer = glassCloseTimers.get(el);
    if (prevTimer) clearTimeout(prevTimer);
    el.classList.add('gls-closing');
    const ms = isPopover ? 210 : 195;
    const timer = setTimeout(() => {
      el.classList.remove('gls-closing');
      glassCloseTimers.delete(el);
    }, ms);
    glassCloseTimers.set(el, timer);
  }

  function cancelMenuCloseAnim(el) {
    if (!el) return;
    const prevTimer = glassCloseTimers.get(el);
    if (prevTimer) {
      clearTimeout(prevTimer);
      glassCloseTimers.delete(el);
    }
    if (el.classList.contains('gls-closing')) {
      el.classList.remove('gls-closing');
    }
  }

  function startGlassAttrObserver() {
    if (glassAttrObserver || !document.body) return;
    glassAttrObserver = new MutationObserver((mutations) => {
      if (!settings.enabled) return;
      for (const m of mutations) {
        const t = m.target;
        if (t?.nodeType !== Node.ELEMENT_NODE) continue;
        const prevCls = m.attributeName === 'class' ? (m.oldValue || '') : '';

        if (t.matches?.('.dropdown-menu')) {
          const hasShow = t.classList.contains('show');
          const hadShow = /\bshow\b/.test(prevCls);
          if (hasShow) {
            cancelMenuCloseAnim(t);
            if (t.offsetWidth >= 16 && t.offsetHeight >= 16) {
              applyGlassLens(t, 'menu');
            }
          } else if (m.attributeName === 'class' && hadShow && !t.classList.contains('gls-closing')) {
            triggerMenuCloseAnim(t, false);
          }
        } else if (t.matches?.('.popover-region')) {
          const isCollapsed = t.classList.contains('collapsed');
          const wasCollapsed = /\bcollapsed\b/.test(prevCls);
          const panel = t.querySelector('.popover-region-container');
          if (!panel) continue;
          if (!isCollapsed) {
            cancelMenuCloseAnim(panel);
            requestAnimationFrame(() => {
              if (panel.offsetWidth >= 16 && panel.offsetHeight >= 16) {
                applyGlassLens(panel, 'popover');
              }
              enhanceLegacyIcons(panel);
            });
          } else if (m.attributeName === 'class' && !wasCollapsed && prevCls !== '' && !panel.classList.contains('gls-closing')) {
            triggerMenuCloseAnim(panel, true);
          }
        } else if (t.matches?.('.popover-region-container') && !t.closest('.popover-region.collapsed') && t.offsetWidth >= 16 && t.offsetHeight >= 16) {
          applyGlassLens(t, 'popover');
          enhanceLegacyIcons(t);
        }
      }
    });
    glassAttrObserver.observe(document.body, {
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['class', 'style'],
      subtree: true,
    });
  }

  // ---------------------------------------------------------------------------
  // 0. Liquid Glass Light / Dark Sliding Switch in Top Navbar
  // ---------------------------------------------------------------------------
  function enhanceNavbarThemeSwitch() {
    if (document.querySelector('.gls-theme-switch')) return;
    const navbar = document.querySelector('nav.navbar.fixed-top, .navbar.fixed-top');
    if (!navbar) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gls-theme-switch';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-label', 'Toggle dark mode');
    const isDark = settings.theme === 'dark';
    btn.setAttribute('aria-checked', String(isDark));
    btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';

    const thumb = document.createElement('span');
    thumb.className = 'gls-glass-thumb';
    thumb.setAttribute('aria-hidden', 'true');

    const sunSpan = document.createElement('span');
    sunSpan.className = 'gls-glass-icon gls-glass-sun';
    sunSpan.setAttribute('aria-hidden', 'true');
    sunSpan.innerHTML = ICONS.sun;

    const moonSpan = document.createElement('span');
    moonSpan.className = 'gls-glass-icon gls-glass-moon';
    moonSpan.setAttribute('aria-hidden', 'true');
    moonSpan.innerHTML = ICONS.moon;

    btn.append(thumb, sunSpan, moonSpan);

    // Hold & drag physics (1:1 tracking, rubber-band edges, live icon interpolation, spring snap!)
    let dragging = false;
    let moved = false;
    let suppressClick = false;
    let startX = 0;
    let startProgress = 0;
    let currentProgress = isDark ? 1 : 0;
    const MAX_X = 32; // 64 - 2*2 border/pad - 26 thumb = 32px travel

    const setInlineDragState = (progress) => {
      const clamped = Math.max(0, Math.min(1, progress));
      const travel = MAX_X - 6; // 32px elongated thumb inside 62px inner track (2px pad each side)
      let x = clamped * travel;
      if (progress < 0) x = Math.tanh(progress * 1.4) * 2;
      if (progress > 1) x = travel + Math.tanh((progress - 1) * 1.4) * 2;
      thumb.style.transform = `translateX(${x}px)`;
      sunSpan.style.opacity = String(1 - clamped * 0.58);
      sunSpan.style.transform = `rotate(${clamped * 35}deg) scale(${1 - clamped * 0.16})`;
      moonSpan.style.opacity = String(0.42 + clamped * 0.58);
      moonSpan.style.transform = `rotate(${-22 + clamped * 22}deg) scale(${0.86 + clamped * 0.14})`;
    };

    const clearInlineDragState = () => {
      thumb.style.transform = '';
      sunSpan.style.opacity = '';
      sunSpan.style.transform = '';
      moonSpan.style.opacity = '';
      moonSpan.style.transform = '';
    };

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const tRect = thumb.getBoundingClientRect();
      if (e.clientX < tRect.left || e.clientX > tRect.right || e.clientY < tRect.top || e.clientY > tRect.bottom) {
        return;
      }
      dragging = true;
      moved = false;
      startX = e.clientX;
      startProgress = settings.theme === 'dark' ? 1 : 0;
      currentProgress = startProgress;
      btn.classList.add('is-dragging');
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors on synthetic events
      }
      setInlineDragState(currentProgress);
    });

    btn.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      currentProgress = startProgress + dx / MAX_X;
      setInlineDragState(currentProgress);
    });

    const finishDrag = async (e, cancelled = false) => {
      if (!dragging) return;
      dragging = false;
      try {
        if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      btn.classList.remove('is-dragging');
      clearInlineDragState();

      if (cancelled || !moved) return;
      suppressClick = true;
      const targetTheme = currentProgress >= 0.5 ? 'dark' : 'light';
      if (targetTheme !== settings.theme) {
        btn.setAttribute('aria-checked', String(targetTheme === 'dark'));
        applyThemeWithReveal(targetTheme, btn, true);
      }
    };

    btn.addEventListener('pointerup', (e) => finishDrag(e, false));
    btn.addEventListener('pointercancel', (e) => finishDrag(e, true));

    btn.addEventListener('click', (e) => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      let nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
      if (e.detail !== 0) {
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0) {
          const clickedTheme = e.clientX - rect.left >= rect.width / 2 ? 'dark' : 'light';
          if (clickedTheme === settings.theme) return;
          nextTheme = clickedTheme;
        }
      }
      btn.setAttribute('aria-checked', String(nextTheme === 'dark'));
      applyThemeWithReveal(nextTheme, btn, true);
    });

    // Place right next to notifications / user menu in Moodle Boost navbar
    const anchor =
      navbar.querySelector('.popover-region-notifications') ||
      navbar.querySelector('.popover-region') ||
      navbar.querySelector('.usermenu');
    if (anchor?.parentElement) {
      anchor.parentElement.insertBefore(btn, anchor);
    } else {
      navbar.appendChild(btn);
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities: Toast, Clipboard, Profile Name, Division Detection, Dates
  // ---------------------------------------------------------------------------
  function showToast(message, undoAction = null) {
    let toast = document.querySelector('.gls-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'gls-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = '';
    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    if (typeof undoAction === 'function') {
      toast.classList.add('has-action');
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'gls-toast-undo';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        undoAction();
        toast.classList.remove('is-visible');
      });
      toast.appendChild(undoBtn);
    } else {
      toast.classList.remove('has-action');
    }

    // Force reflow so rapid consecutive toasts animate cleanly
    void toast.offsetWidth;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
    }, undoAction ? 4200 : 2200);
  }

  function makeAssignmentKey(rawTitle, div, linkEl) {
    const clean = cleanEventTitle(rawTitle).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const href = linkEl?.getAttribute('href') || '';
    const modMatch = href.match(/\/mod\/(assign|quiz|forum)\/view\.php\?id=(\d+)/i);
    return {
      titleKey: `${div}|${clean}`,
      modKey: modMatch ? `${modMatch[1].toLowerCase()}:${modMatch[2]}` : '',
      label: cleanEventTitle(rawTitle),
    };
  }

  function isElementIgnored(el) {
    const list = settings.ignoredAssignments || [];
    if (!list.length) return false;
    const tk = el.dataset.glsTitleKey || '';
    const mk = el.dataset.glsModKey || '';
    return (tk && list.includes(tk)) || (mk && list.includes(mk));
  }

  async function toggleIgnoreAssignment(titleKey, modKey, label) {
    const current = new Set(settings.ignoredAssignments || []);
    const keys = [titleKey, modKey].filter(Boolean);
    const wasIgnored = keys.some((k) => current.has(k));

    if (wasIgnored) {
      keys.forEach((k) => current.delete(k));
      await saveSettings({ ignoredAssignments: Array.from(current) });
      syncDivisionUI();
      enhanceDashboardGreeting();
      showToast(`Restored "${label}"`);
    } else {
      keys.forEach((k) => current.add(k));
      await saveSettings({ ignoredAssignments: Array.from(current) });
      syncDivisionUI();
      enhanceDashboardGreeting();
      showToast(`Ignored "${label}"`, async () => {
        const next = new Set(settings.ignoredAssignments || []);
        keys.forEach((k) => next.delete(k));
        await saveSettings({ ignoredAssignments: Array.from(next) });
        syncDivisionUI();
        enhanceDashboardGreeting();
      });
    }
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
      return ok;
    }
  }

  function toTitleCase(str = '') {
    return str
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }

  function readProfileName() {
    const el = document.querySelector('.usermenu .usertext, .user-menu .usertext');
    const raw = (el?.dataset.glsOrigText || el?.textContent || '').trim();
    if (!raw) return profileCache;
    const isAllCaps = raw === raw.toUpperCase();
    const fullName = isAllCaps ? toTitleCase(raw) : raw;
    const firstName = fullName.split(/\s+/)[0] || '';
    if (el && isAllCaps && !el.dataset.glsOrigText) {
      el.dataset.glsOrigText = raw;
      el.textContent = fullName;
    }
    profileCache = { rawName: raw, fullName, firstName };
    return profileCache;
  }

  function buildFilename(info = settings.fileInfo) {
    const sep = info.separator || '_';
    const name = (info.fullName || '').trim();
    const div = (info.division || '').trim().toUpperCase();
    const sr = (info.srNo || '').trim();
    const parts = [div, sr, name].filter(Boolean);
    if (!parts.length) return '';
    const ext = (info.extension || '').trim();
    const base = parts.join(sep);
    return ext ? `${base}${ext.startsWith('.') ? ext : `.${ext}`}` : base;
  }

  function detectDivision(text = '') {
    if (!text) return 'ALL';
    // Strip the filename requirement phrase so "Division_Sr. No._Full name" never false-matches
    const cleaned = text.replace(/\(?\s*file\s*name\s+should\s+be[^)]*\)?/gi, '');
    const hasA = /\bfor\s+div(?:ision)?[\s._-]*a\b|\bdiv(?:ision)?[\s._-]*a\s+(?:students?|only)\b|\[div\s*a\]|\(div\s*a\)|\bdiv\s*-\s*a\b/i.test(cleaned);
    const hasB = /\bfor\s+div(?:ision)?[\s._-]*b\b|\bdiv(?:ision)?[\s._-]*b\s+(?:students?|only)\b|\[div\s*b\]|\(div\s*b\)|\bdiv\s*-\s*b\b/i.test(cleaned);
    if (hasA && hasB) return 'ALL';
    if (hasA) return 'A';
    if (hasB) return 'B';
    return 'ALL';
  }

  function hasFilenamePrompt(text = '') {
    return /file\s*name\s*(?:should|must|format|convention)|division[\s._-]+sr\.?\s*no/i.test(text);
  }

  function cleanEventTitle(raw = '') {
    let t = raw.trim().replace(/\s+/g, ' ');
    t = t.replace(/^for\s+div(?:ision)?[\s._-]*[ab]\s*(?:students?|only)?[\s_:-]*/i, '');
    t = t.replace(/\s*\(\s*file\s*name\s+should\s+be[^)]*\)\s*/gi, ' ');
    t = t.replace(/\s+is\s+due\s*$/i, '');
    t = t.replace(/\s+/g, ' ').trim();
    return t || raw.trim();
  }

  const MONTHS = {
    january: 0, jan: 0,
    february: 1, feb: 1,
    march: 2, mar: 2,
    april: 3, apr: 3,
    may: 4,
    june: 5, jun: 5,
    july: 6, jul: 6,
    august: 7, aug: 7,
    september: 8, sep: 8, sept: 8,
    october: 9, oct: 9,
    november: 10, nov: 10,
    december: 11, dec: 11,
  };

  function parseTimeParts(timeStr = '') {
    const m = timeStr.trim().match(/(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i);
    if (!m) return { hours: 23, minutes: 59 };
    let hours = Number(m[1]);
    const minutes = Number(m[2]);
    const meridiem = (m[3] || '').toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    return { hours, minutes };
  }

  function parseMoodleDate(dateText = '', timeText = '', now = new Date()) {
    const combined = `${dateText} ${timeText}`.trim();
    if (!combined) return null;

    // Relative phrasing: "Tomorrow, 12:00 AM", "Today, 11:59 PM", "Yesterday, 5:00 PM"
    const rel = dateText.trim().match(/^(today|tomorrow|yesterday)(?:,\s*(.+))?$/i);
    if (rel) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const word = rel[1].toLowerCase();
      if (word === 'tomorrow') d.setDate(d.getDate() + 1);
      if (word === 'yesterday') d.setDate(d.getDate() - 1);
      const { hours, minutes } = parseTimeParts(rel[2] || timeText || '23:59');
      d.setHours(hours, minutes, 0, 0);
      return d;
    }

    // Full date: "Sunday, 20 December 2026" or "20 December 2026, 12:00 AM"
    const abs = combined.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,]+(\d{1,2}:\d{2}(?:\s*(?:am|pm))?))?/i);
    if (abs) {
      const day = Number(abs[1]);
      const monthIdx = MONTHS[abs[2].toLowerCase()];
      const year = Number(abs[3]);
      if (monthIdx !== undefined) {
        const tStr = abs[4] || timeText || '23:59';
        const { hours, minutes } = parseTimeParts(tStr);
        const d = new Date(year, monthIdx, day, hours, minutes, 0, 0);
        if (!Number.isNaN(d.getTime())) return d;
      }
    }

    return null;
  }

  function formatCountdown(dueDate, now = new Date()) {
    const diffMs = dueDate.getTime() - now.getTime();
    const absMin = Math.round(Math.abs(diffMs) / 60000);

    if (diffMs < 0) {
      if (absMin < 60) return { label: `Overdue · ${Math.max(1, absMin)}m`, level: 'overdue' };
      const hrs = Math.floor(absMin / 60);
      if (hrs < 24) return { label: `Overdue · ${hrs}h`, level: 'overdue' };
      const days = Math.floor(hrs / 24);
      return { label: `Overdue · ${days}d`, level: 'overdue' };
    }

    if (absMin < 60) {
      return { label: `Due in ${Math.max(1, absMin)}m`, level: 'urgent' };
    }

    const totalHours = Math.floor(absMin / 60);
    const remMin = absMin % 60;
    if (totalHours < 24) {
      return {
        label: remMin > 0 && totalHours < 6 ? `Due in ${totalHours}h ${remMin}m` : `Due in ${totalHours}h`,
        level: 'urgent',
      };
    }

    const days = Math.floor(totalHours / 24);
    const remHours = totalHours % 24;
    if (days < 3) {
      return {
        label: remHours > 0 ? `Due in ${days}d ${remHours}h` : `Due in ${days}d`,
        level: 'soon',
      };
    }

    if (days < 7) {
      return { label: `Due in ${days}d`, level: 'upcoming' };
    }

    const weeks = Math.floor(days / 7);
    if (days >= 14 && days % 7 === 0) {
      return { label: `Due in ${weeks}w`, level: 'later' };
    }
    return { label: `Due in ${days}d`, level: 'later' };
  }

  function createCountdownPill(dueDate) {
    const pill = document.createElement('span');
    const info = formatCountdown(dueDate);
    pill.className = `gls-countdown is-${info.level}`;
    pill.dataset.glsDueMs = String(dueDate.getTime());
    pill.title = dueDate.toLocaleString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const dot = document.createElement('span');
    dot.className = 'gls-countdown-dot';
    const text = document.createElement('span');
    text.className = 'gls-countdown-text';
    text.textContent = info.label;
    pill.append(dot, text);
    return pill;
  }

  function refreshAllCountdowns() {
    if (!settings.enabled || !settings.showCountdowns) return;
    const now = new Date();
    document.querySelectorAll('.gls-countdown[data-gls-due-ms]').forEach((pill) => {
      const ms = Number(pill.dataset.glsDueMs);
      if (!Number.isFinite(ms)) return;
      const info = formatCountdown(new Date(ms), now);
      pill.className = `gls-countdown is-${info.level}`;
      const labelEl = pill.querySelector('.gls-countdown-text');
      if (labelEl) labelEl.textContent = info.label;
    });
  }

  function createFilenameChip() {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'gls-filename-chip';
    chip.dataset.glsRole = 'fn-chip';
    updateFilenameChip(chip);

    chip.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const built = buildFilename();
      if (!built) {
        // Fallback: prefill fullName from Moodle profile if available
        if (profileCache.fullName) {
          showToast('Set Division & Sr. No. in the extension popup first');
        } else {
          showToast('Open the GLS Moodle Clean popup to set your filename');
        }
        return;
      }
      const ok = await copyText(built);
      if (ok) {
        chip.classList.add('is-copied');
        const label = chip.querySelector('[data-gls-chip-label]');
        const prev = label?.textContent || '';
        if (label) label.textContent = `Copied ${built}`;
        showToast(`Copied: ${built}`);
        setTimeout(() => {
          chip.classList.remove('is-copied');
          if (label) label.textContent = prev;
        }, 1600);
      }
    });
    return chip;
  }

  function updateFilenameChip(chip) {
    const built = buildFilename();
    chip.textContent = '';
    const iconSpan = document.createElement('span');
    iconSpan.style.display = 'inline-flex';
    iconSpan.style.width = '11px';
    iconSpan.style.height = '11px';
    iconSpan.innerHTML = ICONS.copy;

    const label = document.createElement('span');
    label.dataset.glsChipLabel = 'true';
    if (built) {
      label.textContent = 'Copy: ';
      const code = document.createElement('code');
      code.textContent = built;
      label.appendChild(code);
    } else {
      label.textContent = 'Set filename in popup';
    }
    chip.append(iconSpan, label);
  }

  function refreshAllFilenameChips() {
    document.querySelectorAll('.gls-filename-chip[data-gls-role="fn-chip"]').forEach(updateFilenameChip);
    // Sync inline filename card on assignment page too
    const card = document.querySelector('.gls-filename-card');
    if (card) {
      const divInput = card.querySelector('[data-gls-fn="division"]');
      const srInput = card.querySelector('[data-gls-fn="srNo"]');
      const nameInput = card.querySelector('[data-gls-fn="fullName"]');
      if (divInput && document.activeElement !== divInput) divInput.value = settings.fileInfo.division || '';
      if (srInput && document.activeElement !== srInput) srInput.value = settings.fileInfo.srNo || '';
      if (nameInput && document.activeElement !== nameInput) nameInput.value = settings.fileInfo.fullName || '';
      updateFilenameCardPreview(card);
    }
  }

  // ---------------------------------------------------------------------------
  // 1. Sidebar Drawer: Colored Course Dots & Slim Rail Toggle
  // ---------------------------------------------------------------------------
  let navPillState = null;

  function syncNavPill(item, instant = false) {
    if (!navPillState?.pill || !navPillState?.drawer) return;
    const { drawer, pill } = navPillState;
    if (!item || !drawer.contains(item)) {
      pill.style.opacity = '0';
      return;
    }
    const dr = drawer.getBoundingClientRect();
    const ir = item.getBoundingClientRect();
    if (!ir.height || !ir.width) {
      pill.style.opacity = '0';
      return;
    }
    const top = ir.top - dr.top + drawer.scrollTop;
    const left = ir.left - dr.left + drawer.scrollLeft;
    if (instant) pill.style.transition = 'none';
    pill.style.width = `${ir.width}px`;
    pill.style.height = `${ir.height}px`;
    pill.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    pill.style.opacity = '1';
    if (instant) {
      void pill.offsetWidth;
      pill.style.transition = '';
    }
  }

  function setSidebarActiveItem(targetItem, instant = false) {
    const drawer = document.getElementById('nav-drawer');
    if (!drawer || !targetItem) return;
    drawer.querySelectorAll('.list-group-item.gls-nav-active').forEach((el) => {
      if (el !== targetItem) el.classList.remove('gls-nav-active');
    });
    targetItem.classList.add('gls-nav-active');
    if (navPillState) navPillState.activeItem = targetItem;
    syncNavPill(targetItem, instant);
  }

  function enhanceSidebar() {
    const drawer = document.querySelector('#nav-drawer');
    if (!drawer) return;

    const items = drawer.querySelectorAll('.list-group-item');
    let insideCourses = false;

    items.forEach((item) => {
      const key = item.dataset.key || '';
      const text = (item.textContent || '').trim();

      if (key === 'mycourses' || /^my courses$/i.test(text)) {
        insideCourses = true;
        return;
      }

      // Add tooltip for slim rail mode
      if (text && !item.getAttribute('title')) {
        item.setAttribute('title', text);
      }

      const isCourseItem = insideCourses && !/^more\.\.\.$/i.test(text) && !item.dataset.glsDotAdded;
      if (isCourseItem) {
        const mediaLeft = item.querySelector('.media-left');
        if (mediaLeft) {
          const theme = getCourseTheme(text);
          // Hide native icon elements and raw glyph text nodes cleanly so disabling restores them
          mediaLeft.childNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE && !node.classList.contains('gls-course-dot')) {
              node.dataset.glsOrigDisplay = node.style.display || '';
              node.style.display = 'none';
            } else if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) {
              const hiddenSpan = document.createElement('span');
              hiddenSpan.className = 'gls-hidden-glyph';
              hiddenSpan.style.display = 'none';
              hiddenSpan.textContent = node.nodeValue;
              node.nodeValue = '';
              mediaLeft.insertBefore(hiddenSpan, node);
            }
          });
          const dot = document.createElement('span');
          dot.className = 'gls-course-dot';
          dot.style.backgroundColor = theme.dot;
          mediaLeft.appendChild(dot);
          item.dataset.glsDotAdded = 'true';
        }
      }
    });

    // Detect current active page robustly by URL (Boost 3.x omits .active on several pages)
    const curUrl = new URL(window.location.href);
    const normPath = (p) => (p || '').replace(/\/index\.php$/i, '/').replace(/\/+$/, '') || '/';
    const curPath = normPath(curUrl.pathname);
    const curCourseId = curPath === '/course/view.php'
      ? curUrl.searchParams.get('id')
      : (() => {
        const bc = document.querySelector('.breadcrumb-item a[href*="/course/view.php?id="]');
        try { return bc ? new URL(bc.href, curUrl.origin).searchParams.get('id') : null; } catch { return null; }
      })();

    let matchedItem = null;
    let bestScore = 0;

    items.forEach((item) => {
      item.classList.remove('gls-nav-active');
      if (item.tagName !== 'A' || !item.href) return;
      const text = (item.textContent || '').trim();
      if (/^more\.\.\.$/i.test(text)) return;

      let linkUrl;
      try {
        linkUrl = new URL(item.href, curUrl.origin);
      } catch {
        return;
      }
      if (linkUrl.origin !== curUrl.origin) return;

      const linkPath = normPath(linkUrl.pathname);
      const linkCourseId = linkPath === '/course/view.php' ? linkUrl.searchParams.get('id') : null;
      const isSamePageHash =
        linkPath === curPath &&
        linkUrl.search === curUrl.search &&
        Boolean(linkUrl.hash);

      let score = 0;
      if (isSamePageHash && curUrl.hash && linkUrl.hash === curUrl.hash) {
        score = 120;
      } else if (curPath === linkPath && linkPath !== '/' && linkPath !== '/course/view.php' && linkPath !== '/my') {
        if (linkPath === '/calendar/view.php' || linkPath === '/user/files.php') score = 110;
        else if (curPath.startsWith('/grade/') || curPath.startsWith('/user/') || curPath.startsWith('/badges/') || curPath.includes('competenc') || curPath.includes('/lp/')) score = 115;
        else score = 95;
      } else if (curCourseId && linkCourseId && linkCourseId === curCourseId && !linkUrl.hash) {
        score = 100;
      } else if (curPath === linkPath) {
        if (linkPath === '/' && curUrl.searchParams.get('redirect') === '0') score = 95;
        else if (linkPath === '/my' && (curPath === '/my' || curPath === '/')) score = 90;
        else if (linkPath === '/' && curUrl.search === linkUrl.search) score = 90;
      } else if (curPath.startsWith('/calendar/') && linkPath.startsWith('/calendar/')) {
        score = 70;
      } else if (curPath.startsWith('/grade/') && linkPath.startsWith('/grade/') && (!linkCourseId || linkCourseId === curCourseId)) {
        score = 112;
      }

      if (score > bestScore) {
        bestScore = score;
        matchedItem = item;
      }

      if (linkPath.startsWith('/calendar/') && item.dataset.glsCalBound !== 'true') {
        item.dataset.glsCalBound = 'true';
        item.addEventListener('click', (e) => {
          if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          const calBlock = document.querySelector('.block_calendar_month');
          e.preventDefault();
          if (document.body.classList.contains('path-my') && calBlock) {
            if (navPillState) navPillState.lockUntil = performance.now() + 850;
            setSidebarActiveItem(item, false);
            calBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            setSidebarActiveItem(item, false);
            if (reduced) location.href = '/my/#gls-calendar';
            else setTimeout(() => { location.href = '/my/#gls-calendar'; }, 280);
          }
        });
      } else if (linkPath === '/my' && document.body.classList.contains('path-my') && item.dataset.glsDashBound !== 'true') {
        item.dataset.glsDashBound = 'true';
        item.addEventListener('click', (e) => {
          if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          if (navPillState) navPillState.lockUntil = performance.now() + 850;
          setSidebarActiveItem(item, false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      } else if (item.dataset.glsSlideBound !== 'true') {
        item.dataset.glsSlideBound = 'true';
        item.addEventListener('click', (e) => {
          if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          if (item.getAttribute('target') === '_blank') return;
          if (navPillState?.activeItem === item) return;
          const sameDoc =
            linkUrl.origin === curUrl.origin &&
            normPath(linkUrl.pathname) === curPath &&
            linkUrl.search === curUrl.search &&
            Boolean(linkUrl.hash);
          setSidebarActiveItem(item, false);
          if (sameDoc) return;
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          if (reduced) return;
          e.preventDefault();
          const dest = item.href;
          setTimeout(() => { location.href = dest; }, 280);
        });
      }
    });

    const dashItem = Array.from(items).find((el) => {
      if (el.tagName !== 'A' || !el.href) return false;
      try { return normPath(new URL(el.href, curUrl.origin).pathname) === '/my'; } catch { return false; }
    });
    const calItem = Array.from(items).find((el) => {
      if (el.tagName !== 'A' || !el.href) return false;
      try { return normPath(new URL(el.href, curUrl.origin).pathname).startsWith('/calendar/'); } catch { return false; }
    });

    if (!navPillState || navPillState.drawer !== drawer || !drawer.contains(navPillState.pill)) {
      drawer.querySelectorAll('.gls-nav-pill').forEach((p) => p.remove());
      const pill = document.createElement('div');
      pill.className = 'gls-nav-pill';
      pill.setAttribute('aria-hidden', 'true');
      drawer.appendChild(pill);
      drawer.classList.add('gls-has-nav-pill');

      let spyRaf = 0;
      const onScroll = () => {
        if (!document.body.classList.contains('path-my') || !navPillState) return;
        if (performance.now() < navPillState.lockUntil) return;
        if (spyRaf) return;
        spyRaf = requestAnimationFrame(() => {
          spyRaf = 0;
          const calBlock = document.querySelector('.block_calendar_month');
          if (!calBlock || !calItem || !dashItem) return;
          const rect = calBlock.getBoundingClientRect();
          const inCal = rect.top <= window.innerHeight * 0.48 && rect.bottom >= 140;
          const desired = inCal ? calItem : dashItem;
          if (navPillState && navPillState.activeItem !== desired) {
            setSidebarActiveItem(desired, false);
          }
        });
      };

      const onResize = () => {
        if (navPillState?.activeItem) syncNavPill(navPillState.activeItem, true);
      };

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });
      drawer.addEventListener('transitionend', onResize);

      navPillState = { drawer, pill, activeItem: null, lockUntil: 0, onScroll, onResize };
    }

    const initialActive =
      document.body.classList.contains('path-my') && location.hash === '#gls-calendar' && calItem
        ? calItem
        : navPillState.activeItem && drawer.contains(navPillState.activeItem)
          ? navPillState.activeItem
          : matchedItem;

    if (initialActive) {
      setSidebarActiveItem(initialActive, !navPillState.activeItem);
    }

    // Inject slim rail toggle button right after #nav-drawer
    if (!document.querySelector('.gls-sidebar-toggle')) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'gls-sidebar-toggle';
      toggleBtn.title = 'Toggle compact sidebar rail';
      toggleBtn.innerHTML = `${ICONS.collapse}<span>Collapse sidebar</span>`;
      toggleBtn.addEventListener('click', async () => {
        await saveSettings({ compactSidebar: !settings.compactSidebar });
        const label = toggleBtn.querySelector('span');
        if (label) {
          label.textContent = settings.compactSidebar ? 'Expand sidebar' : 'Collapse sidebar';
        }
        setTimeout(() => {
          if (navPillState?.activeItem) syncNavPill(navPillState.activeItem, true);
        }, 220);
      });
      drawer.insertAdjacentElement('afterend', toggleBtn);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Dashboard Greeting Header
  // ---------------------------------------------------------------------------
  function enhanceDashboardGreeting() {
    if (!document.body.classList.contains('path-my')) return;
    const header = document.querySelector('#page-header');
    if (!header) return;

    const now = new Date();
    const hour = now.getHours();
    const greetWord =
      hour < 5 ? 'Working late' :
        hour < 12 ? 'Good morning' :
          hour < 17 ? 'Good afternoon' :
            'Good evening';

    const { firstName } = readProfileName();
    const greetingText = firstName ? `${greetWord}, ${firstName}` : greetWord;
    const formattedDate = now.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const visibleTaskCount = document.querySelectorAll(
      '.block_timeline [data-region="event-list-item"]:not(.gls-div-filtered-out):not(.gls-tl-ignored)'
    ).length;
    const upcomingFallback = document.querySelectorAll(
      '.block_calendar_upcoming .event:not(.gls-div-filtered-out):not(.gls-tl-ignored)'
    ).length;
    const count = visibleTaskCount || upcomingFallback;

    const hasUrgent = !!document.querySelector(
      '.block_timeline [data-region="event-list-item"]:not(.gls-div-filtered-out):not(.gls-tl-ignored) .gls-countdown.is-urgent, ' +
      '.block_timeline [data-region="event-list-item"]:not(.gls-div-filtered-out):not(.gls-tl-ignored) .gls-countdown.is-overdue, ' +
      '.block_calendar_upcoming .event:not(.gls-div-filtered-out):not(.gls-tl-ignored) .gls-countdown.is-urgent'
    );

    let bar = header.querySelector('.gls-greeting-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'gls-greeting-bar';

      const left = document.createElement('div');
      const h1 = document.createElement('h1');
      h1.className = 'gls-greeting-title';
      const sub = document.createElement('p');
      sub.className = 'gls-greeting-subtitle';
      left.append(h1, sub);
      bar.appendChild(left);

      // Move Moodle's real "Customise this page" button (never an empty wrapper) to the right of our greeting bar
      const realBtn = header.querySelector('.singlebutton button, .singlebutton .btn, button[type="submit"]');
      const nativeBtnWrap =
        realBtn?.closest('.header-actions-container, .singlebutton, .page-header-buttons') ||
        header.querySelector('.singlebutton');
      if (nativeBtnWrap) {
        bar.appendChild(nativeBtnWrap);
      }

      const cardBody = header.querySelector('.card-body');
      if (cardBody) {
        cardBody.prepend(bar);
      } else {
        header.prepend(bar);
      }
      header.classList.add('gls-has-greeting');
    }

    bar.querySelector('.gls-greeting-title').textContent = greetingText;
    const sub = bar.querySelector('.gls-greeting-subtitle');
    sub.textContent = '';

    const dateSpan = document.createElement('span');
    dateSpan.textContent = formattedDate;
    sub.appendChild(dateSpan);

    const dotSpan = document.createElement('span');
    dotSpan.className = 'gls-greeting-dot';
    dotSpan.textContent = '·';
    sub.appendChild(dotSpan);

    const pill = document.createElement('span');
    if (count > 0) {
      pill.className = `gls-greeting-meta-pill${hasUrgent ? ' is-urgent' : ''}`;
      pill.textContent = `${count} upcoming ${count === 1 ? 'task' : 'tasks'}`;
    } else {
      pill.className = 'gls-greeting-meta-pill is-calm';
      pill.textContent = 'All clear for now';
    }
    sub.appendChild(pill);
  }

  // ---------------------------------------------------------------------------
  // 3. Editorial Course Cards (Recently Accessed + Course Overview)
  // ---------------------------------------------------------------------------
  async function enhanceCourseCards() {
    if (!settings.cleanCourseBanners) return;
    const cards = Array.from(document.querySelectorAll('.dashboard-card:not([data-gls-covered])'));

    const BATCH = 12;
    for (let i = 0; i < cards.length; i += BATCH) {
      const slice = cards.slice(i, i + BATCH);
      await new Promise((resolve) => requestAnimationFrame(() => {
        slice.forEach((card) => {
          const imgWrap = card.querySelector('.card-img-top, .dashboard-card-img');
          if (!imgWrap) return;

          const nameEl = card.querySelector('.coursename, a.coursename');
          const catEl = card.querySelector('.categoryname, .text-muted');
          const courseTitle = (nameEl?.textContent || '').trim();
          const catRaw = (catEl?.textContent || '').trim();
          const theme = getCourseTheme(`${courseTitle} ${card.dataset.courseId || ''}`);

          // Clean truncated category subtitle
          if (catEl && catRaw) {
            catEl.dataset.glsOrigText = catRaw;
            catEl.title = catRaw;
            catEl.textContent = shortenCategory(catRaw);
          }
          if (nameEl && courseTitle) {
            nameEl.title = courseTitle;
          }

          imgWrap.dataset.glsOrigBg = imgWrap.style.backgroundImage || '';
          imgWrap.classList.add('gls-has-cover');

          const cover = document.createElement('div');
          cover.className = 'gls-course-cover';
          cover.style.setProperty('--gls-cover-bg-light', theme.bg);
          cover.style.setProperty('--gls-cover-ink-light', theme.ink);
          cover.style.setProperty('--gls-cover-bg-dark', theme.darkBg || theme.bg);
          cover.style.setProperty('--gls-cover-ink-dark', theme.darkInk || theme.ink);

          const top = document.createElement('div');
          top.className = 'gls-cover-top';

          const iconBox = document.createElement('span');
          iconBox.className = 'gls-cover-icon';
          iconBox.innerHTML = ICONS[theme.icon] || ICONS.book;

          const codePill = document.createElement('span');
          codePill.className = 'gls-cover-code';
          codePill.textContent = theme.code;

          top.append(iconBox, codePill);

          const bottom = document.createElement('div');
          bottom.className = 'gls-cover-bottom';
          bottom.textContent = theme.tag;

          cover.append(top, bottom);
          imgWrap.prepend(cover);
          card.dataset.glsCovered = 'true';
        });
        resolve();
      }));
    }

    // Enhance Summary view rows (.course-summaryitem)
    document.querySelectorAll('.course-summaryitem:not([data-gls-covered])').forEach((item) => {
      const nameEl = item.querySelector('.coursename, a.coursename');
      const catEl = item.querySelector('.text-muted, .categoryname');
      const courseTitle = (nameEl?.textContent || '').trim();
      const catRaw = (catEl?.textContent || '').trim();
      const theme = getCourseTheme(`${courseTitle} ${item.dataset.courseId || ''}`);

      if (catEl && catRaw && !catEl.dataset.glsOrigText) {
        catEl.dataset.glsOrigText = catRaw;
        catEl.title = catRaw;
        catEl.textContent = shortenCategory(catRaw);
      }

      const imgWrap = item.querySelector('.summaryimage');
      if (imgWrap && !imgWrap.querySelector('.gls-summary-cover')) {
        imgWrap.classList.add('gls-has-cover');
        const sq = document.createElement('div');
        sq.className = 'gls-summary-cover';
        sq.style.setProperty('--gls-cover-bg-light', theme.bg);
        sq.style.setProperty('--gls-cover-ink-light', theme.ink);
        sq.style.setProperty('--gls-cover-bg-dark', theme.darkBg || theme.bg);
        sq.style.setProperty('--gls-cover-ink-dark', theme.darkInk || theme.ink);
        sq.innerHTML = ICONS[theme.icon] || ICONS.book;
        imgWrap.prepend(sq);
      }
      item.dataset.glsCovered = 'true';
    });

    // Enhance List view rows (.course-listitem)
    document.querySelectorAll('.course-listitem:not([data-gls-dot-added])').forEach((item) => {
      const nameEl = item.querySelector('.coursename, a.coursename');
      const catEl = item.querySelector('.text-muted, .categoryname');
      const courseTitle = (nameEl?.textContent || '').trim();
      const catRaw = (catEl?.textContent || '').trim();
      const theme = getCourseTheme(`${courseTitle} ${item.dataset.courseId || ''}`);

      if (catEl && catRaw && !catEl.dataset.glsOrigText) {
        catEl.dataset.glsOrigText = catRaw;
        catEl.title = catRaw;
        catEl.textContent = shortenCategory(catRaw);
      }

      if (nameEl && !nameEl.querySelector('.gls-course-dot')) {
        const dot = document.createElement('span');
        dot.className = 'gls-course-dot gls-list-dot';
        dot.style.background = theme.dot;
        dot.setAttribute('aria-hidden', 'true');
        nameEl.prepend(dot);
      }
      item.dataset.glsDotAdded = 'true';
    });
  }

  // ---------------------------------------------------------------------------
  // 3b. Smooth Sliding & Draggable Carousel for Recently Accessed Courses
  // ---------------------------------------------------------------------------
  let carouselState = null;

  function getCarouselPerView() {
    const w = window.innerWidth;
    if (w <= 600) return 1;
    if (w <= 991) return 2;
    return 3;
  }

  function enhanceRecentCoursesCarousel() {
    const block = document.querySelector('.block_recentlyaccessedcourses');
    if (!block) return;
    const deck = block.querySelector('.dashboard-card-deck');
    if (!deck) return;

    const cards = Array.from(deck.querySelectorAll(':scope > .dashboard-card'));
    if (!cards.length) return;

    // Wrap deck once inside overflow-hidden viewport
    let viewport = deck.parentElement?.classList.contains('gls-carousel-viewport')
      ? deck.parentElement
      : null;
    if (!viewport) {
      viewport = document.createElement('div');
      viewport.className = 'gls-carousel-viewport';
      deck.parentElement.insertBefore(viewport, deck);
      viewport.appendChild(deck);
    }

    // Unhide any Moodle-hidden cards so dragging reveals real neighboring courses
    cards.forEach((c) => {
      if (c.classList.contains('d-none')) {
        c.dataset.glsHadDnone = 'true';
        c.classList.remove('d-none');
      }
      if (c.hasAttribute('hidden')) {
        c.dataset.glsHadHidden = 'true';
        c.removeAttribute('hidden');
      }
    });

    const perView = getCarouselPerView();
    const hasExtraCards = cards.length > perView;
    deck.classList.toggle('gls-carousel-track', true);

    if (!carouselState || carouselState.deck !== deck) {
      carouselState = {
        block,
        viewport,
        deck,
        index: 0,
        perView,
        total: cards.length,
      };
    } else {
      carouselState.perView = perView;
      carouselState.total = cards.length;
    }

    const getStep = () => {
      const first = deck.querySelector(':scope > .dashboard-card');
      if (!first) return 0;
      return first.getBoundingClientRect().width + 16; // card width + flex gap
    };

    const getMaxIndex = () => Math.max(0, deck.querySelectorAll(':scope > .dashboard-card').length - getCarouselPerView());

    const updateArrows = () => {
      const curCards = deck.querySelectorAll(':scope > .dashboard-card').length;
      if (curCards <= getCarouselPerView()) return;
      const maxIdx = getMaxIndex();
      const prevBtn = block.querySelector('[data-control="previous"], [data-action="previous"]');
      const nextBtn = block.querySelector('[data-control="next"], [data-action="next"]');
      if (prevBtn) {
        const li = prevBtn.closest('.page-item');
        const atStart = carouselState.index <= 0;
        if (li) li.classList.toggle('disabled', atStart);
        prevBtn.setAttribute('aria-disabled', String(atStart));
        if (prevBtn.tagName === 'BUTTON') prevBtn.disabled = atStart;
      }
      if (nextBtn) {
        const li = nextBtn.closest('.page-item');
        const atEnd = carouselState.index >= maxIdx;
        if (li) li.classList.toggle('disabled', atEnd);
        nextBtn.setAttribute('aria-disabled', String(atEnd));
        if (nextBtn.tagName === 'BUTTON') nextBtn.disabled = atEnd;
      }
    };

    const applyPosition = (immediate = false) => {
      const maxIdx = getMaxIndex();
      carouselState.index = Math.max(0, Math.min(maxIdx, carouselState.index));
      const step = getStep();
      if (immediate) deck.style.transition = 'none';
      deck.style.transform = `translateX(${-carouselState.index * step}px)`;
      if (immediate) {
        void deck.offsetWidth;
        deck.style.transition = '';
      }
      updateArrows();
    };

    carouselState.applyPosition = applyPosition;

    if (deck.dataset.glsCarouselBound) {
      applyPosition(true);
      return;
    }
    deck.dataset.glsCarouselBound = 'true';

    // Intercept < / > clicks on the block in capture phase for smooth gliding
    block.addEventListener('click', (e) => {
      const ctrl = e.target.closest(
        '[data-control="previous"], [data-control="next"], [data-action="previous"], [data-action="next"]'
      );
      if (!ctrl) return;
      const isNext = /next/i.test(ctrl.dataset.control || ctrl.dataset.action || ctrl.getAttribute('aria-label') || '');
      const curCards = deck.querySelectorAll(':scope > .dashboard-card').length;
      const pv = getCarouselPerView();

      if (curCards > pv) {
        // All cards are in DOM — smoothly slide our track directly!
        e.preventDefault();
        e.stopPropagation();
        const maxIdx = curCards - pv;
        const nextIdx = isNext
          ? Math.min(maxIdx, carouselState.index + 1)
          : Math.max(0, carouselState.index - 1);
        if (nextIdx !== carouselState.index) {
          carouselState.index = nextIdx;
          applyPosition(false);
        }
      } else {
        // AJAX paging fallback — play crisp directional slide animation when new cards swap in
        deck.classList.remove('gls-slide-next', 'gls-slide-prev');
        void deck.offsetWidth;
        deck.classList.add(isNext ? 'gls-slide-next' : 'gls-slide-prev');
      }
    }, true);

    // Hold-and-drag left & right with rubber-band edges, momentum snap & click suppression!
    let dragging = false;
    let moved = false;
    let suppressClick = false;
    let startX = 0;
    let startY = 0;
    let baseOffset = 0;
    let curOffset = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;
    let lockedHorizontal = false;

    viewport.addEventListener('dragstart', (e) => {
      e.preventDefault();
    });

    viewport.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('.dropdown, .action-menu, button')) return;
      const step = getStep();
      if (!step) return;

      dragging = true;
      moved = false;
      lockedHorizontal = false;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastTime = performance.now();
      velocity = 0;
      baseOffset = -carouselState.index * step;
      curOffset = baseOffset;
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!lockedHorizontal) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          dragging = false;
          return;
        }
        if (Math.abs(dx) > 6) {
          lockedHorizontal = true;
          moved = true;
          viewport.classList.add('is-dragging');
          deck.classList.add('is-dragging');
          try {
            viewport.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors
          }
        } else {
          return;
        }
      }

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (e.clientX - lastX) / dt; // px/ms
      lastX = e.clientX;
      lastTime = now;

      const step = getStep();
      const maxIdx = getMaxIndex();
      const minOffset = -maxIdx * step;
      const maxOffset = 0;
      let nextOffset = baseOffset + dx;

      // Rubber-band resistance when dragging past first or last course card
      if (nextOffset > maxOffset) nextOffset = maxOffset + (nextOffset - maxOffset) * 0.24;
      if (nextOffset < minOffset) nextOffset = minOffset + (nextOffset - minOffset) * 0.24;

      curOffset = nextOffset;
      deck.style.transform = `translateX(${nextOffset}px)`;
    });

    const finishDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;

      try {
        if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      viewport.classList.remove('is-dragging');
      deck.classList.remove('is-dragging');
      suppressClick = true;

      const step = getStep();
      const maxIdx = getMaxIndex();
      if (step > 0 && maxIdx > 0) {
        // Momentum projection so even a quick swipe smoothly advances!
        const projected = curOffset + velocity * 140;
        carouselState.index = Math.max(0, Math.min(maxIdx, Math.round(-projected / step)));
      } else {
        carouselState.index = 0;
      }
      applyPosition(false);
    };

    viewport.addEventListener('pointerup', finishDrag);
    viewport.addEventListener('pointercancel', finishDrag);

    // Prevent accidental navigation into a course right after dragging
    viewport.addEventListener('click', (e) => {
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    if (hasExtraCards) {
      applyPosition(true);
    } else {
      deck.style.transform = 'translateX(0px)';
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (carouselState?.deck === deck && !dragging) {
          applyPosition(true);
        }
      });
      ro.observe(viewport);
      carouselState.ro = ro;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Division Filter Toolbar + Timeline & Upcoming Events Enhancements
  // ---------------------------------------------------------------------------
  function syncSegmentedThumb(seg) {
    if (!seg) return;
    const activeBtn = seg.querySelector('.gls-seg-btn.is-active');
    if (!activeBtn) return;
    const w = activeBtn.offsetWidth;
    if (!w) return;

    let thumb = seg.querySelector('.gls-seg-thumb');
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'gls-seg-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      thumb.style.transition = 'none';
      seg.prepend(thumb);
      seg.classList.add('has-thumb');
      thumb.style.width = `${w}px`;
      thumb.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
      void thumb.offsetWidth;
      thumb.style.transition = '';
      return;
    }

    seg.classList.add('has-thumb');
    thumb.style.width = `${w}px`;
    thumb.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    applyGlassLens(seg, 'pill');
    applyGlassLens(thumb, 'thumb');
  }

  function syncAllSegmentedThumbs() {
    document.querySelectorAll('.gls-segmented').forEach((seg) => syncSegmentedThumb(seg));
  }

  function attachDraggableSegmented(seg, onCommit) {
    if (!seg || seg.dataset.glsDraggable) return;
    seg.dataset.glsDraggable = 'true';

    let dragging = false;
    let moved = false;
    let suppressClick = false;
    let startX = 0;
    let startLeft = 0;
    let metrics = [];
    let activeHoverIdx = -1;
    let currentLeft = 0;
    let currentWidth = 0;

    const measure = () => {
      const btns = Array.from(seg.querySelectorAll('.gls-seg-btn'));
      return btns.map((el) => ({
        el,
        left: el.offsetLeft,
        width: el.offsetWidth,
        center: el.offsetLeft + el.offsetWidth / 2,
      }));
    };

    const interpolateWidth = (centerPos) => {
      if (!metrics.length) return 40;
      if (centerPos <= metrics[0].center) return metrics[0].width;
      const last = metrics[metrics.length - 1];
      if (centerPos >= last.center) return last.width;
      for (let i = 0; i < metrics.length - 1; i++) {
        const a = metrics[i];
        const b = metrics[i + 1];
        if (centerPos >= a.center && centerPos <= b.center) {
          const t = (centerPos - a.center) / Math.max(1, b.center - a.center);
          return a.width + (b.width - a.width) * t;
        }
      }
      return metrics[0].width;
    };

    const updateHoverHighlight = (centerPos) => {
      let bestIdx = 0;
      let bestDist = Infinity;
      metrics.forEach((m, idx) => {
        const d = Math.abs(m.center - centerPos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      if (bestIdx !== activeHoverIdx) {
        activeHoverIdx = bestIdx;
        metrics.forEach((m, idx) => m.el.classList.toggle('is-hover-drag', idx === bestIdx));
      }
      return bestIdx;
    };

    seg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      metrics = measure();
      if (metrics.length < 2) return;

      let thumb = seg.querySelector('.gls-seg-thumb');
      if (!thumb) {
        syncSegmentedThumb(seg);
        thumb = seg.querySelector('.gls-seg-thumb');
      }
      if (!thumb) return;
      const tRect = thumb.getBoundingClientRect();
      if (e.clientX < tRect.left || e.clientX > tRect.right || e.clientY < tRect.top || e.clientY > tRect.bottom) {
        return;
      }

      const curActive = seg.querySelector('.gls-seg-btn.is-active') || metrics[0].el;
      dragging = true;
      moved = false;
      suppressClick = false;
      startX = e.clientX;
      startLeft = curActive.offsetLeft;
      currentLeft = startLeft;
      currentWidth = curActive.offsetWidth;
      activeHoverIdx = -1;
    });

    seg.addEventListener('pointermove', (e) => {
      if (!dragging || !metrics.length) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        seg.classList.add('is-dragging');
        try {
          seg.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors
        }
      }
      if (!moved) return;

      const thumb = seg.querySelector('.gls-seg-thumb');
      if (!thumb) return;

      const minLeft = metrics[0].left;
      const last = metrics[metrics.length - 1];
      const maxLeft = last.left;
      let rawLeft = startLeft + dx;

      // Rubber-band resistance past ends
      if (rawLeft < minLeft) rawLeft = minLeft + (rawLeft - minLeft) * 0.2;
      if (rawLeft > maxLeft) rawLeft = maxLeft + (rawLeft - maxLeft) * 0.2;

      const estCenter = rawLeft + currentWidth / 2;
      const w = interpolateWidth(estCenter);
      const adjustedLeft = Math.max(minLeft - 6, Math.min(maxLeft + (last.width - w) + 6, estCenter - w / 2));

      currentLeft = adjustedLeft;
      currentWidth = w;
      thumb.style.width = `${w}px`;
      thumb.style.transform = `translateX(${adjustedLeft}px)`;
      updateHoverHighlight(adjustedLeft + w / 2);
    });

    const finish = (e, cancelled = false) => {
      if (!dragging) return;
      dragging = false;
      try {
        if (seg.hasPointerCapture(e.pointerId)) seg.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      seg.classList.remove('is-dragging');
      metrics.forEach((m) => m.el.classList.remove('is-hover-drag'));

      if (cancelled) {
        syncSegmentedThumb(seg);
        return;
      }

      if (moved) {
        suppressClick = true;
        const targetIdx = updateHoverHighlight(currentLeft + currentWidth / 2);
        const picked = metrics[targetIdx]?.el;
        metrics.forEach((m) => m.el.classList.remove('is-hover-drag'));
        if (picked) {
          onCommit(picked);
        } else {
          syncSegmentedThumb(seg);
        }
      }
    };

    seg.addEventListener('pointerup', (e) => finish(e, false));
    seg.addEventListener('pointercancel', (e) => finish(e, true));

    // Prevent follow-up click right after a drag gesture
    seg.addEventListener('click', (e) => {
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function buildSegmentedFilter() {
    const seg = document.createElement('div');
    seg.className = 'gls-segmented';
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', 'Filter assignments by division');

    const pickDivision = async (btn) => {
      const divId = btn.dataset.glsDiv;
      if (!divId) return;
      // Slide thumb immediately (0ms perceived latency!) before async storage write
      seg.querySelectorAll('.gls-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      syncSegmentedThumb(seg);
      await saveSettings({ divisionFilter: divId });
      syncDivisionUI();
      enhanceDashboardGreeting();
    };

    [
      { id: 'all', label: 'All' },
      { id: 'A', label: 'Div A' },
      { id: 'B', label: 'Div B' },
    ].forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gls-seg-btn${settings.divisionFilter === opt.id ? ' is-active' : ''}`;
      btn.dataset.glsDiv = opt.id;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => pickDivision(btn));
      seg.appendChild(btn);
    });

    attachDraggableSegmented(seg, pickDivision);
    return seg;
  }

  function findTimelineDateHeading(item, block) {
    // 1. Inside closest group container
    const group = item.closest('[data-region="event-list-group-container"]');
    const inGroup = group?.querySelector('h5, .h6, [data-region="event-list-content-date"]');
    if (inGroup) return (inGroup.textContent || '').trim();

    // 2. Walk backward across all headings in the timeline block to find the nearest preceding date heading
    const headings = Array.from(
      block.querySelectorAll('h5, [data-region="event-list-content-date"], .list-group-item-heading')
    );
    let lastMatch = '';
    for (const h of headings) {
      if (h.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING) {
        const txt = (h.textContent || '').trim();
        if (parseMoodleDate(txt, '')) lastMatch = txt;
      }
    }
    return lastMatch;
  }

  // ---------------------------------------------------------------------------
  // 3c. Course Overview 3D Circular Ring View (Cover Flow Carousel)
  // ---------------------------------------------------------------------------
  let overview3DState = null;

  function destroyOverview3D() {
    if (overview3DState) {
      if (overview3DState.raf) cancelAnimationFrame(overview3DState.raf);
      overview3DState.ro?.disconnect?.();
      overview3DState.unbind?.();
      const { stage, deck, cards } = overview3DState;
      cards.forEach((c) => {
        c.classList.remove('gls-3d-card', 'is-front');
        c.style.transform = '';
        c.style.opacity = '';
        c.style.pointerEvents = '';
        c.style.zIndex = '';
        c.style.filter = '';
        c.style.width = '';
      });
      if (deck) {
        deck.classList.remove('gls-3d-ring');
        deck.style.removeProperty('--gls-3d-card-w');
        if (stage?.parentElement) {
          stage.parentElement.insertBefore(deck, stage);
        }
      }
      stage?.remove();
      overview3DState = null;
    }
    document.querySelectorAll('.gls-3d-stage').forEach((s) => s.remove());
  }

  function syncOverview3DDropdownUI(block) {
    if (!block) return;
    const menu = findOverviewDisplayMenu(block);
    if (!menu) return;
    const opt3d = menu.querySelector('.gls-3d-option');
    const is3d = Boolean(settings.courseView3D);
    if (opt3d) {
      if (is3d) opt3d.setAttribute('aria-current', 'true');
      else opt3d.removeAttribute('aria-current');
      opt3d.classList.toggle('active', is3d);
    }
    if (is3d) {
      menu.querySelectorAll('.dropdown-item:not(.gls-3d-option)').forEach((a) => {
        a.dataset.glsHadCurrent = a.getAttribute('aria-current') || '';
        a.removeAttribute('aria-current');
        a.classList.remove('active');
      });
    } else {
      menu.querySelectorAll('.dropdown-item[data-gls-had-current]').forEach((a) => {
        if (a.dataset.glsHadCurrent) a.setAttribute('aria-current', a.dataset.glsHadCurrent);
        delete a.dataset.glsHadCurrent;
      });
    }

    const dropdown = menu.closest('.dropdown');
    const toggle = dropdown?.querySelector('.dropdown-toggle');
    if (toggle) {
      const labelSpan = toggle.querySelector('[data-active-item-text]') || toggle;
      if (is3d) {
        if (!toggle.dataset.glsOrigLabel) {
          toggle.dataset.glsOrigLabel = (labelSpan.textContent || '').trim();
        }
        if (labelSpan === toggle) {
          // Keep icon if present
          const icon = toggle.querySelector('i, .icon');
          toggle.textContent = ' 3D';
          if (icon) toggle.prepend(icon);
        } else {
          labelSpan.textContent = '3D';
        }
      } else if (toggle.dataset.glsOrigLabel) {
        if (labelSpan === toggle) {
          const icon = toggle.querySelector('i, .icon');
          toggle.textContent = ` ${toggle.dataset.glsOrigLabel}`;
          if (icon) toggle.prepend(icon);
        } else {
          labelSpan.textContent = toggle.dataset.glsOrigLabel;
        }
        delete toggle.dataset.glsOrigLabel;
      }
    }
  }

  function findOverviewDisplayMenu(block) {
    if (!block) return null;
    const direct = block.querySelector('[data-region="display-dropdown"] .dropdown-menu, #displaydropdown + .dropdown-menu');
    if (direct) return direct;
    const menus = block.querySelectorAll('.dropdown-menu');
    for (const m of menus) {
      const texts = Array.from(m.querySelectorAll('.dropdown-item')).map((a) => (a.textContent || '').trim().toLowerCase());
      if (texts.some((t) => t === 'card') && texts.some((t) => t === 'list' || t === 'summary')) {
        return m;
      }
    }
    return null;
  }

  function mountOverview3D(block) {
    const coursesView = block.querySelector('[data-region="courses-view"]');
    if (!coursesView) return;
    const deck = coursesView.querySelector('.card-deck, .dashboard-card-deck');
    if (!deck) {
      // User was on List/Summary; switch Moodle's native view to Card first
      const menu = findOverviewDisplayMenu(block);
      const cardOpt = menu && Array.from(menu.querySelectorAll('.dropdown-item:not(.gls-3d-option)')).find(
        (a) => a.dataset.value === 'card' || /^card$/i.test((a.textContent || '').trim())
      );
      if (cardOpt && !block.dataset.glsSwitchingCard) {
        block.dataset.glsSwitchingCard = 'true';
        cardOpt.click();
        setTimeout(() => { delete block.dataset.glsSwitchingCard; }, 600);
      }
      return;
    }

    const cards = Array.from(deck.querySelectorAll(':scope > .dashboard-card, :scope > .card'));
    if (cards.length < 2) return;

    // Keep existing stage if attached to same deck & card count
    if (overview3DState && overview3DState.deck === deck && overview3DState.cards.length === cards.length && document.body.contains(overview3DState.stage)) {
      overview3DState.layout();
      return;
    }

    destroyOverview3D();

    const stage = document.createElement('div');
    stage.className = 'gls-3d-stage';
    stage.tabIndex = 0;
    stage.setAttribute('aria-label', '3D course carousel');

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'gls-3d-arrow is-prev';
    prevBtn.setAttribute('aria-label', 'Previous course');
    prevBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'gls-3d-arrow is-next';
    nextBtn.setAttribute('aria-label', 'Next course');
    nextBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;

    const viewport = document.createElement('div');
    viewport.className = 'gls-3d-viewport';

    const meta = document.createElement('div');
    meta.className = 'gls-3d-meta';
    const dotsWrap = document.createElement('div');
    dotsWrap.className = 'gls-3d-dots';
    const dots = cards.map((card, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'gls-3d-dot';
      const title = (card.querySelector('.coursename')?.textContent || `Course ${i + 1}`).trim();
      dot.title = title;
      dot.setAttribute('aria-label', `Focus ${title}`);
      dot.addEventListener('click', () => goTo(i));
      dotsWrap.appendChild(dot);
      return dot;
    });
    meta.append(dotsWrap);

    deck.parentElement.insertBefore(stage, deck);
    viewport.appendChild(deck);
    stage.append(prevBtn, viewport, nextBtn, meta);

    deck.classList.add('gls-3d-ring');
    cards.forEach((c) => c.classList.add('gls-3d-card'));

    const N = cards.length;
    let pos = 0;
    let targetPos = 0;
    let dragging = false;
    let moved = false;
    let suppressClick = false;
    let startX = 0;
    let startPos = 0;
    let lastX = 0;
    let lastT = 0;
    let velocity = 0;
    let raf = 0;

    const wrapIdx = (v) => ((Math.round(v) % N) + N) % N;

    const render = () => {
      const stageW = viewport.offsetWidth || 820;
      const cardW = Math.max(230, Math.min(310, Math.round(stageW * 0.27)));
      const rx = Math.max(190, Math.min(stageW * 0.42, 500));
      const rz = Math.max(150, Math.min(stageW * 0.34, 380));
      const activeIdx = wrapIdx(pos);
      deck.style.setProperty('--gls-3d-card-w', `${cardW}px`);

      cards.forEach((card, i) => {
        let rel = i - pos;
        const half = N / 2;
        rel = (((rel + half) % N) + N) % N - half;
        const theta = (rel / N) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const depth = (cosT + 1) / 2; // 1 front -> 0 back

        const x = sinT * rx;
        const z = cosT * rz - rz;
        // Angle side cards along the circle going behind the front card
        const rotY = Math.max(-72, Math.min(72, sinT * 62));
        const scale = 0.72 + 0.28 * depth;
        const opacity = depth < 0.1 ? 0 : 0.24 + 0.76 * Math.pow(depth, 0.85);
        const bright = 0.5 + 0.5 * depth;

        card.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, 0px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.pointerEvents = depth < 0.12 ? 'none' : '';
        card.style.filter = `brightness(${bright.toFixed(3)})`;
        card.style.zIndex = String(Math.round(depth * 100));
        card.classList.toggle('is-front', i === activeIdx && Math.abs(rel) < 0.45);
      });

      dots.forEach((d, idx) => d.classList.toggle('is-active', idx === activeIdx));
    };

    const tick = () => {
      if (dragging) {
        raf = 0;
        return;
      }
      const diff = targetPos - pos;
      if (Math.abs(diff) < 0.0015) {
        pos = targetPos;
        render();
        raf = 0;
        return;
      }
      pos += diff * 0.14;
      render();
      raf = requestAnimationFrame(tick);
      if (overview3DState) overview3DState.raf = raf;
    };

    const scheduleTick = () => {
      if (!raf) {
        raf = requestAnimationFrame(tick);
        if (overview3DState) overview3DState.raf = raf;
      }
    };

    const goTo = (index) => {
      let rel = index - pos;
      const half = N / 2;
      rel = (((rel + half) % N) + N) % N - half;
      targetPos = pos + rel;
      scheduleTick();
    };

    const step = (dir) => {
      targetPos = Math.round(targetPos) + dir;
      scheduleTick();
    };

    const onPrev = () => step(-1);
    const onNext = () => step(1);
    prevBtn.addEventListener('click', onPrev);
    nextBtn.addEventListener('click', onNext);

    const pxPerCard = () => Math.max(120, (viewport.offsetWidth || 720) / 4.2);

    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('.coursemenubtn, .dropdown-menu, .gls-3d-arrow, .gls-3d-dot')) return;
      dragging = true;
      moved = false;
      suppressClick = false;
      startX = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      velocity = 0;
      startPos = pos;
      if (e.pointerType === 'mouse') e.preventDefault();
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        stage.classList.add('is-dragging');
        try { viewport.setPointerCapture(e.pointerId); } catch { }
      }
      if (!moved) return;

      const now = performance.now();
      const dt = Math.max(8, now - lastT);
      velocity = (e.clientX - lastX) / dt; // px/ms
      lastX = e.clientX;
      lastT = now;

      pos = startPos - dx / pxPerCard();
      targetPos = pos;
      render();
    };

    const onPointerUp = (e) => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('is-dragging');
      try {
        if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
      } catch { }
      if (moved) {
        suppressClick = true;
        const momentumCards = (-velocity * 180) / pxPerCard();
        targetPos = Math.round(pos + Math.max(-2.2, Math.min(2.2, momentumCards)));
        scheduleTick();
      }
    };

    const onClickCapture = (e) => {
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const clickedCard = e.target.closest('.gls-3d-card');
      if (clickedCard && !clickedCard.classList.contains('is-front') && !e.target.closest('.coursemenubtn, .dropdown-menu')) {
        const idx = cards.indexOf(clickedCard);
        if (idx >= 0) {
          e.preventDefault();
          e.stopPropagation();
          goTo(idx);
        }
      }
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 4) {
        e.preventDefault();
        pos += e.deltaX / (pxPerCard() * 1.4);
        targetPos = Math.round(pos);
        render();
        scheduleTick();
      }
    };

    const onDragStart = (e) => {
      e.preventDefault();
    };

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    };

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', onPointerUp);
    viewport.addEventListener('pointercancel', onPointerUp);
    viewport.addEventListener('dragstart', onDragStart);
    viewport.addEventListener('click', onClickCapture, true);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('keydown', onKeyDown);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => render()) : null;
    ro?.observe(viewport);

    const unbind = () => {
      prevBtn.removeEventListener('click', onPrev);
      nextBtn.removeEventListener('click', onNext);
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointermove', onPointerMove);
      viewport.removeEventListener('pointerup', onPointerUp);
      viewport.removeEventListener('pointercancel', onPointerUp);
      viewport.removeEventListener('dragstart', onDragStart);
      viewport.removeEventListener('click', onClickCapture, true);
      viewport.removeEventListener('wheel', onWheel);
      stage.removeEventListener('keydown', onKeyDown);
    };

    overview3DState = { stage, deck, cards, ro, raf, unbind, layout: render };
    render();
  }

  function promoteCourseOverview() {
    if (!document.body.classList.contains('path-my')) return;
    const recent = document.querySelector('.block_recentlyaccessedcourses');
    const overview = document.querySelector('.block_myoverview');
    if (!recent || !overview || recent === overview || !recent.parentElement) return;
    if (overview.compareDocumentPosition(recent) & Node.DOCUMENT_POSITION_PRECEDING) {
      if (!movedNodes.has(overview)) {
        movedNodes.set(overview, { parent: overview.parentElement, next: overview.nextSibling });
      }
      recent.parentElement.insertBefore(overview, recent);
    }
  }

  function enhanceMyOverview3D() {
    const block = document.querySelector('.block_myoverview');
    if (!block) return;

    const menu = findOverviewDisplayMenu(block);
    if (menu && !menu.querySelector('.gls-3d-option')) {
      const opt = document.createElement('a');
      opt.className = 'dropdown-item gls-3d-option';
      opt.href = '#';
      opt.setAttribute('role', 'menuitem');
      opt.dataset.glsView = '3d';
      opt.textContent = '3D';
      opt.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        menu.classList.remove('show');
        const toggle = menu.closest('.dropdown')?.querySelector('.dropdown-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
        await saveSettings({ courseView3D: true });
        syncOverview3DDropdownUI(block);
        mountOverview3D(block);
      });
      menu.appendChild(opt);

      menu.querySelectorAll('.dropdown-item:not(.gls-3d-option)').forEach((item) => {
        item.addEventListener('click', async () => {
          if (block.dataset.glsSwitchingCard === 'true') return;
          if (settings.courseView3D) {
            await saveSettings({ courseView3D: false });
          }
          destroyOverview3D();
          syncOverview3DDropdownUI(block);
        });
      });
    }

    syncOverview3DDropdownUI(block);
    if (settings.courseView3D) {
      mountOverview3D(block);
    } else {
      destroyOverview3D();
    }
  }

  function enhanceTimelineItems() {
    const block = document.querySelector('.block_timeline');
    if (!block) return;

    // Ensure toolbar sits cleanly near the top of the Timeline block
    if (!block.querySelector('.gls-div-toolbar')) {
      const cardBody = block.querySelector('.card-body') || block;
      const toolbar = document.createElement('div');
      toolbar.className = 'gls-div-toolbar';
      toolbar.appendChild(buildSegmentedFilter());

      const hiddenNote = document.createElement('span');
      hiddenNote.className = 'gls-hidden-note';
      hiddenNote.dataset.glsHiddenNote = 'timeline';
      toolbar.appendChild(hiddenNote);

      const title = cardBody.querySelector('.card-title');
      if (title) {
        title.insertAdjacentElement('afterend', toolbar);
      } else {
        cardBody.prepend(toolbar);
      }
    }

    const processItem = (item) => {
      if (item.dataset.glsEnhanced) return;
      const link = item.querySelector('.event-name a, h6 a, a[href*="mod/assign"]:not([href*="editsubmission"]), a[href*="mod/quiz"]');
      if (!link) return;

      const rawTitle = (link.textContent || '').trim();
      const div = detectDivision(rawTitle);
      item.dataset.glsDiv = div;
      const keyInfo = makeAssignmentKey(rawTitle, div, link);
      item.dataset.glsTitleKey = keyInfo.titleKey;
      item.dataset.glsModKey = keyInfo.modKey;
      item.dataset.glsLabel = keyInfo.label;

      const needsFilename = hasFilenamePrompt(rawTitle);
      const timeEl = item.querySelector('.timeline-event-list-item .text-right, .event-time, small.text-right, .text-nowrap');
      let timeText = (timeEl?.textContent || '').trim();
      if (!/\d{1,2}:\d{2}/.test(timeText)) {
        const tm = (item.textContent || '').match(/\b(\d{1,2}:\d{2}(?:\s*(?:am|pm))?)\b/i);
        timeText = tm ? tm[1] : '';
      }
      const dateHeadingText = findTimelineDateHeading(item, block);
      const dueDate = parseMoodleDate(dateHeadingText, timeText);

      // Non-destructively clean title text
      const cleaned = cleanEventTitle(rawTitle);
      if (cleaned !== rawTitle) {
        link.dataset.glsOrigText = rawTitle;
        link.title = rawTitle;
        const icons = Array.from(link.querySelectorAll('img, .gls-mod-icon'));
        link.textContent = cleaned;
        if (icons.length) link.prepend(...icons);
      }

      // Add crisp meta pills row (Div badge, countdown, filename chip)
      const metaRow = document.createElement('div');
      metaRow.className = 'gls-meta-row';

      if (div === 'A' || div === 'B') {
        const badge = document.createElement('span');
        badge.className = `gls-badge gls-badge-div-${div.toLowerCase()}`;
        badge.textContent = `Div ${div}`;
        metaRow.appendChild(badge);
      }

      if (settings.showCountdowns && dueDate) {
        metaRow.appendChild(createCountdownPill(dueDate));
      }

      if (settings.showFilenameHelper && needsFilename) {
        metaRow.appendChild(createFilenameChip());
      }

      const targetContainer = link.closest('.event-name-container') || link.parentElement;
      if (metaRow.childElementCount > 0) {
        targetContainer.appendChild(metaRow);
      }

      // Build right-side action column (timestamp + Ignore + moved Add submission button)
      const rowFlex = item.querySelector('.d-flex.justify-content-between') || item.firstElementChild || item;
      const side = document.createElement('div');
      side.className = 'gls-tl-side';

      if (timeEl && rowFlex.contains(timeEl)) {
        movedNodes.set(timeEl, { parent: timeEl.parentElement, next: timeEl.nextSibling });
        side.appendChild(timeEl);
      }

      const actions = document.createElement('div');
      actions.className = 'gls-tl-actions';

      const ignoreBtn = document.createElement('button');
      ignoreBtn.type = 'button';
      ignoreBtn.className = 'gls-ignore-btn';
      ignoreBtn.dataset.glsRole = 'ignore-btn';
      ignoreBtn.innerHTML = `${ICONS.eyeOff}<span>Ignore</span>`;
      ignoreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleIgnoreAssignment(item.dataset.glsTitleKey, item.dataset.glsModKey, item.dataset.glsLabel);
      });
      actions.appendChild(ignoreBtn);

      // Move native "Add submission" button cleanly to the right side (preserving exact href!)
      const submitLink = item.querySelector(
        '.action-area a, .timeline-action-button a, .timeline-action-button .btn, a[href*="editsubmission"]'
      );
      if (submitLink) {
        const oldWrapper = submitLink.parentElement;
        movedNodes.set(submitLink, { parent: oldWrapper, next: submitLink.nextSibling });
        submitLink.classList.add('gls-tl-submit');
        actions.appendChild(submitLink);
        if (oldWrapper && oldWrapper !== targetContainer && oldWrapper !== rowFlex && oldWrapper.children.length === 0 && !oldWrapper.textContent.trim()) {
          oldWrapper.dataset.glsOrigDisplay = oldWrapper.style.display || '';
          oldWrapper.style.display = 'none';
        }
      }

      side.appendChild(actions);
      rowFlex.classList.add('gls-tl-row');
      rowFlex.appendChild(side);

      item.dataset.glsEnhanced = 'true';
    };

    // Deduplicate: prefer [data-region="event-list-item"] if present; skip nested duplicates
    const safeProcess = (item) => {
      try {
        processItem(item);
      } catch (err) {
        console.warn('[GLS Moodle Clean] Timeline item enhance error:', err);
      }
    };
    const regionItems = Array.from(block.querySelectorAll('[data-region="event-list-item"]'));
    if (regionItems.length > 0) {
      regionItems.forEach((item) => {
        if (item.parentElement?.closest('[data-region="event-list-item"]')) return;
        safeProcess(item);
      });
    } else {
      block.querySelectorAll('.list-group-item').forEach(safeProcess);
    }
  }

  function sanitizeCalendarNode(root) {
    root.querySelectorAll('script, style, iframe, object, embed, noscript').forEach((el) => el.remove());
    root.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
        } else if ((name === 'href' || name === 'src' || name === 'action') && /^\s*javascript:/i.test(attr.value)) {
          el.removeAttribute(attr.name);
        }
      });
    });
  }

  function enhanceDashboardFullCalendar() {
    if (!document.body.classList.contains('path-my')) return;
    const block = document.querySelector('.block_calendar_month');
    if (!block || block.dataset.glsFullcalInit === 'true') return;
    block.dataset.glsFullcalInit = 'true';

    const cardBody = block.querySelector('.card-body') || block;
    const cardText = cardBody.querySelector('.card-text') || cardBody;
    const titleEl = cardBody.querySelector('.card-title, h5, h3');
    const monthCache = new Map();
    let swapSeq = 0;

    const buildCleanMonth = (doc) => {
      const mainCal =
        doc.querySelector('.maincalendar .calendarwrapper') ||
        doc.querySelector('.maincalendar') ||
        doc.querySelector('table.calendarmonth')?.parentElement;
      if (!mainCal || !mainCal.querySelector('table.calendarmonth')) return null;

      const outerControls =
        !mainCal.querySelector('.calendar-controls')
          ? doc.querySelector('.maincalendar .calendar-controls')
          : null;

      sanitizeCalendarNode(mainCal);
      mainCal.querySelectorAll('div.header, .footer, .bottom, .event-list-wrapper').forEach((n) => n.remove());

      const wrap = document.createElement('div');
      wrap.className = 'maincalendar';
      if (outerControls) {
        sanitizeCalendarNode(outerControls);
        wrap.appendChild(document.importNode(outerControls, true));
      }
      wrap.appendChild(document.importNode(mainCal, true));
      return wrap;
    };

    const loadMonth = async (rawUrl, dir = 0) => {
      let parsed;
      try {
        parsed = new URL(rawUrl, location.origin);
      } catch {
        return;
      }
      if (parsed.origin !== location.origin || !parsed.pathname.startsWith('/calendar/')) return;

      const mySeq = ++swapSeq;
      let mount = cardText.querySelector('.gls-dash-fullcal');
      if (mount && !monthCache.has(parsed.href)) mount.classList.add('is-loading');

      try {
        let nextTemplate = monthCache.get(parsed.href);
        if (!nextTemplate) {
          const resp = await fetch(parsed.href, { credentials: 'same-origin' });
          if (!resp.ok || mySeq !== swapSeq) return;
          const html = await resp.text();
          if (mySeq !== swapSeq) return;
          const doc = new DOMParser().parseFromString(html, 'text/html');
          nextTemplate = buildCleanMonth(doc);
          if (!nextTemplate) return;
          monthCache.set(parsed.href, nextTemplate);
        }

        const wrap = nextTemplate.cloneNode(true);

        if (!mount) {
          Array.from(cardText.children).forEach((child) => {
            if (!child.classList.contains('gls-dash-fullcal')) {
              child.classList.add('gls-mini-cal-orig');
            }
          });
          mount = document.createElement('div');
          mount.className = 'gls-dash-fullcal';
          cardText.appendChild(mount);
          block.classList.add('gls-has-fullcal');

          if (titleEl && !block.querySelector('.gls-fullcal-open')) {
            const headRow = titleEl.parentElement;
            if (headRow) {
              const openLink = document.createElement('a');
              openLink.className = 'gls-fullcal-open';
              openLink.href = '/calendar/view.php?view=month';
              openLink.textContent = 'Full view';
              openLink.addEventListener('click', (e) => {
                if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                if (reduced) return;
                const tbl = block.querySelector('.gls-dash-fullcal table.calendarmonth') || block;
                const r = tbl.getBoundingClientRect();
                try {
                  sessionStorage.setItem('glsCalHeroRect', JSON.stringify({
                    left: r.left, top: r.top, width: r.width, height: r.height, t: Date.now(),
                  }));
                } catch { }
                e.preventDefault();
                const dest = openLink.href;
                block.classList.add('gls-cal-leaving');
                document.getElementById('page-content')?.classList.add('gls-cal-page-exit');
                setTimeout(() => { location.href = dest; }, 210);
              });
              titleEl.insertAdjacentElement('afterend', openLink);
            }
          }
        }

        const openLink = block.querySelector('.gls-fullcal-open');
        if (openLink) openLink.href = parsed.href;

        const arrowLinks = Array.from(wrap.querySelectorAll('.calendar-controls a.arrow_link, .calendar-controls a[href*="/calendar/"]'));
        arrowLinks.forEach((a, idx) => {
          const href = a.getAttribute('href');
          if (!href || href === '#') return;
          const linkDir = a.classList.contains('previous') || a.rel === 'prev'
            ? -1
            : a.classList.contains('next') || a.rel === 'next'
              ? 1
              : idx === 0
                ? -1
                : 1;
          a.addEventListener('click', (e) => {
            e.preventDefault();
            loadMonth(href, linkDir);
          });
        });

        enhanceLegacyIcons(wrap);

        const prevWrap = mount.querySelector(':scope > .maincalendar:not(.gls-cal-outgoing)');
        mount.querySelectorAll(':scope > .gls-cal-outgoing').forEach((n) => n.remove());

        if (!prevWrap || dir === 0) {
          mount.textContent = '';
          mount.appendChild(wrap);
          mount.classList.remove('is-loading');
        } else {
          const prevH = prevWrap.offsetHeight;
          mount.style.height = `${prevH}px`;
          prevWrap.classList.add('gls-cal-outgoing');
          wrap.style.transition = 'none';
          wrap.style.transform = `translateX(${dir > 0 ? 100 : -100}%)`;
          wrap.style.opacity = '0.18';
          mount.appendChild(wrap);
          mount.classList.remove('is-loading');

          void wrap.offsetWidth;
          const nextH = wrap.offsetHeight;

          requestAnimationFrame(() => {
            if (mySeq !== swapSeq) return;
            wrap.style.transition = '';
            prevWrap.style.transform = `translateX(${dir > 0 ? -100 : 100}%)`;
            prevWrap.style.opacity = '0';
            wrap.style.transform = 'translateX(0)';
            wrap.style.opacity = '1';
            mount.style.height = `${nextH}px`;
          });

          setTimeout(() => {
            if (mySeq !== swapSeq) return;
            prevWrap.remove();
            wrap.style.transform = '';
            wrap.style.opacity = '';
            mount.style.height = '';
          }, 370);
        }

        if (location.hash === '#gls-calendar' && !block.dataset.glsCalScrolled) {
          block.dataset.glsCalScrolled = 'true';
          setTimeout(() => block.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
        }
      } catch (err) {
        console.warn('[GLS Moodle Clean] Full calendar load skipped:', err?.message || err);
        mount?.classList.remove('is-loading');
      }
    };

    loadMonth('/calendar/view.php?view=month', 0);
  }

  function enhanceCalendarSidebarBlocks() {
    if (!document.body.classList.contains('path-calendar')) return;
    const region =
      document.querySelector('body.path-calendar #block-region-side-pre') ||
      document.querySelector('body.path-calendar [data-region="blocks-column"]');
    if (!region || region.dataset.glsCalSideInit === 'true') return;
    region.dataset.glsCalSideInit = 'true';

    // Hide Moodle's "Monthly view" mini-calendar block (keeps "Events key")
    let eventsKeyBlock = null;
    region.querySelectorAll('.block').forEach((blk) => {
      const heading = (blk.querySelector('.card-title, h5, h3, h2')?.textContent || '').trim();
      if (/^monthly view$/i.test(heading) || blk.classList.contains('block_calendar_month')) {
        blk.classList.add('gls-hide-monthly-view');
      } else if (/^events key$/i.test(heading)) {
        eventsKeyBlock = blk;
      }
    });

    // Fetch Dashboard HTML same-origin to pull Upcoming events & Online users into the right sidebar
    (async () => {
      try {
        const resp = await fetch('/my/', { credentials: 'same-origin' });
        if (!resp.ok) return;
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');

        const upcoming = doc.querySelector('.block_calendar_upcoming');
        const online = doc.querySelector('.block_online_users');
        if (!upcoming && !online) return;

        // Clear any prior injected copies
        region.querySelectorAll('.gls-cal-injected-block').forEach((el) => el.remove());

        const anchor = eventsKeyBlock || region.querySelector('.block:not(.gls-hide-monthly-view)');
        let insertAfter = anchor;

        [upcoming, online].forEach((src) => {
          if (!src) return;
          sanitizeCalendarNode(src);
          const imported = document.importNode(src, true);
          imported.classList.add('gls-cal-injected-block');
          if (insertAfter?.parentElement === region) {
            insertAfter.insertAdjacentElement('afterend', imported);
          } else if (insertAfter?.parentElement) {
            insertAfter.parentElement.appendChild(imported);
          } else {
            region.appendChild(imported);
          }
          insertAfter = imported;
        });

        enhanceUpcomingEvents();
        enhanceLegacyIcons(region);
      } catch (err) {
        console.warn('[GLS Moodle Clean] Calendar sidebar fetch skipped:', err?.message || err);
      }
    })();
  }

  function enhanceCalendarHeroEnter() {
    if (!document.body.classList.contains('path-calendar') || document.body.dataset.glsHeroDone === 'true') return;
    let raw = null;
    try {
      raw = sessionStorage.getItem('glsCalHeroRect');
      sessionStorage.removeItem('glsCalHeroRect');
    } catch {
      return;
    }
    if (!raw) return;
    let saved;
    try { saved = JSON.parse(raw); } catch { return; }
    if (!saved || Date.now() - saved.t > 4000 || !saved.width || !saved.height) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const tbl =
      document.querySelector('body.path-calendar .maincalendar table.calendarmonth') ||
      document.querySelector('body.path-calendar .maincalendar');
    if (!tbl) return;

    document.body.dataset.glsHeroDone = 'true';
    const sideCol = document.querySelector('body.path-calendar [data-region="blocks-column"], body.path-calendar #block-region-side-pre');
    const sideBlocks = Array.from(
      document.querySelectorAll('body.path-calendar [data-region="blocks-column"] .block, body.path-calendar #block-region-side-pre .block')
    ).filter((el) => !el.classList.contains('gls-hide-monthly-view'));
    const topControls = Array.from(document.querySelectorAll('body.path-calendar .maincalendar div.header, body.path-calendar .maincalendar .calendar-controls'));

    const finalRect = tbl.getBoundingClientRect();
    if (!finalRect.width || !finalRect.height) return;

    // Start calendar expanded across the full width (covering the right column), then shrink left into place
    const sideRight = sideCol ? sideCol.getBoundingClientRect().right : finalRect.right;
    const fullSpanW = Math.max(saved.width, sideRight - finalRect.left, finalRect.width * 1.24);
    const sx = Math.max(1.12, Math.min(1.55, fullSpanW / finalRect.width));
    const sy = Math.max(0.92, Math.min(1.22, saved.height / finalRect.height));
    const dy = Math.max(-60, Math.min(90, saved.top - finalRect.top));

    tbl.style.transformOrigin = 'left top';
    tbl.style.transition = 'none';
    tbl.style.transform = `translate3d(0px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

    topControls.forEach((el) => {
      el.classList.add('gls-cal-emerge-top');
    });

    // Tuck Events key & Monthly view deep inside the right half of the calendar so they emerge outward from inside it
    sideBlocks.forEach((el, idx) => {
      const sr = el.getBoundingClientRect();
      const pullX = Math.max(140, Math.min(440, sr.left - (finalRect.left + finalRect.width * 0.42)));
      el.classList.add('gls-cal-emerge-side');
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = `translate3d(${(-pullX).toFixed(1)}px, 0px, 0) scale(0.84)`;
      el.dataset.glsDelay = String(110 + idx * 80);
    });

    document.body.classList.add('gls-cal-entering');
    void tbl.offsetWidth;

    requestAnimationFrame(() => {
      tbl.style.transition = 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)';
      tbl.style.transform = 'translate3d(0px, 0px, 0) scale(1, 1)';
      sideBlocks.forEach((el) => {
        const delay = Number(el.dataset.glsDelay || 110);
        el.style.transition = `transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, opacity 420ms ease ${delay}ms`;
        el.style.opacity = '1';
        el.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      });
      document.body.classList.add('gls-cal-entered');
    });

    setTimeout(() => {
      tbl.style.transform = '';
      tbl.style.transition = '';
      tbl.style.transformOrigin = '';
      topControls.forEach((el) => el.classList.remove('gls-cal-emerge-top'));
      sideBlocks.forEach((el) => {
        el.classList.remove('gls-cal-emerge-side');
        el.style.transition = '';
        el.style.opacity = '';
        el.style.transform = '';
        delete el.dataset.glsDelay;
      });
      document.body.classList.remove('gls-cal-entering', 'gls-cal-entered');
    }, 980);
  }

  function enhanceUpcomingEvents() {
    const block = document.querySelector('.block_calendar_upcoming');
    if (!block) return;

    block.querySelectorAll('.event').forEach((eventEl) => {
      if (eventEl.dataset.glsEnhanced) return;
      const link = eventEl.querySelector('a[data-type="event"], .name a, a');
      if (!link) return;

      const rawTitle = (link.textContent || '').trim();
      const div = detectDivision(rawTitle);
      eventEl.dataset.glsDiv = div;
      const keyInfo = makeAssignmentKey(rawTitle, div, link);
      eventEl.dataset.glsTitleKey = keyInfo.titleKey;
      eventEl.dataset.glsModKey = keyInfo.modKey;
      eventEl.dataset.glsLabel = keyInfo.label;

      const dateEl = eventEl.querySelector('.date');
      const dateText = (dateEl?.textContent || '').trim();
      const dueDate = parseMoodleDate(dateText, '');
      const needsFilename = hasFilenamePrompt(rawTitle);

      const cleaned = cleanEventTitle(rawTitle);
      if (cleaned !== rawTitle) {
        link.dataset.glsOrigText = rawTitle;
        link.title = rawTitle;
        const icons = Array.from(link.querySelectorAll('img, .gls-mod-icon'));
        link.textContent = cleaned;
        if (icons.length) link.prepend(...icons);
      }

      const metaRow = document.createElement('div');
      metaRow.className = 'gls-meta-row';

      if (div === 'A' || div === 'B') {
        const badge = document.createElement('span');
        badge.className = `gls-badge gls-badge-div-${div.toLowerCase()}`;
        badge.textContent = `Div ${div}`;
        metaRow.appendChild(badge);
      }

      if (settings.showCountdowns && dueDate) {
        metaRow.appendChild(createCountdownPill(dueDate));
      }

      if (settings.showFilenameHelper && needsFilename) {
        metaRow.appendChild(createFilenameChip());
      }

      if (metaRow.childElementCount > 0) {
        eventEl.appendChild(metaRow);
      }

      // Subtle corner ignore button on Upcoming events cards
      const quickIgnore = document.createElement('button');
      quickIgnore.type = 'button';
      quickIgnore.className = 'gls-ignore-icon-btn';
      quickIgnore.dataset.glsRole = 'ignore-icon-btn';
      quickIgnore.title = 'Ignore assignment';
      quickIgnore.setAttribute('aria-label', `Ignore ${keyInfo.label}`);
      quickIgnore.innerHTML = ICONS.eyeOff;
      quickIgnore.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleIgnoreAssignment(eventEl.dataset.glsTitleKey, eventEl.dataset.glsModKey, eventEl.dataset.glsLabel);
      });
      eventEl.appendChild(quickIgnore);

      eventEl.dataset.glsEnhanced = 'true';
    });
  }

  function syncDivisionUI() {
    const filter = settings.divisionFilter || 'all';

    // Update segmented button states (division filters only — don't disturb course tabs)
    document.querySelectorAll('.gls-segmented .gls-seg-btn[data-gls-div]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.glsDiv === filter);
    });
    requestAnimationFrame(syncAllSegmentedThumbs);

    // Apply division filter + ignored assignments filter to Timeline items
    let timelineHiddenDiv = 0;
    let timelineIgnored = 0;
    document.querySelectorAll('.block_timeline [data-region="event-list-item"]').forEach((item) => {
      const div = item.dataset.glsDiv || 'ALL';
      const ignored = isElementIgnored(item);
      const hideByDiv = filter !== 'all' && div !== 'ALL' && div !== filter;
      const hideByIgnore = ignored && !showIgnoredItems;
      item.classList.toggle('gls-div-filtered-out', hideByDiv || hideByIgnore);
      item.classList.toggle('gls-tl-ignored', ignored);
      if (ignored) timelineIgnored++;
      else if (hideByDiv) timelineHiddenDiv++;

      const igBtn = item.querySelector('[data-gls-role="ignore-btn"]');
      if (igBtn) {
        igBtn.classList.toggle('is-restore', ignored);
        igBtn.innerHTML = ignored ? `${ICONS.restore}<span>Restore</span>` : `${ICONS.eyeOff}<span>Ignore</span>`;
        igBtn.title = ignored ? 'Restore assignment' : 'Ignore assignment';
      }
    });

    // Hide empty date groups in Timeline cleanly
    document.querySelectorAll('.block_timeline [data-region="event-list-group-container"]').forEach((group) => {
      const items = group.querySelectorAll('[data-region="event-list-item"]');
      if (!items.length) return;
      const anyVisible = Array.from(items).some((it) => !it.classList.contains('gls-div-filtered-out'));
      group.classList.toggle('gls-div-filtered-out', !anyVisible);
    });

    // Apply division + ignore filter to Upcoming Events sidebar block
    document.querySelectorAll('.block_calendar_upcoming .event').forEach((ev) => {
      const div = ev.dataset.glsDiv || 'ALL';
      const ignored = isElementIgnored(ev);
      const hideByDiv = filter !== 'all' && div !== 'ALL' && div !== filter;
      const hideByIgnore = ignored && !showIgnoredItems;
      ev.classList.toggle('gls-div-filtered-out', hideByDiv || hideByIgnore);
      ev.classList.toggle('gls-tl-ignored', ignored);

      const qBtn = ev.querySelector('[data-gls-role="ignore-icon-btn"]');
      if (qBtn) {
        qBtn.innerHTML = ignored ? ICONS.restore : ICONS.eyeOff;
        qBtn.title = ignored ? 'Restore assignment' : 'Ignore assignment';
        qBtn.classList.toggle('is-restore', ignored);
      }
    });

    // Update hidden/ignored note in Timeline toolbar (keep switch persistent for smooth slide animation)
    const note = document.querySelector('[data-gls-hidden-note="timeline"]');
    if (note) {
      let divWrap = note.querySelector('.gls-div-hidden-wrap');
      if (timelineHiddenDiv > 0) {
        if (!divWrap) {
          divWrap = document.createElement('span');
          divWrap.className = 'gls-div-hidden-wrap';
          const msg = document.createElement('span');
          msg.className = 'gls-div-hidden-msg';
          const showBtn = document.createElement('button');
          showBtn.type = 'button';
          showBtn.textContent = 'Show all';
          showBtn.addEventListener('click', async () => {
            await saveSettings({ divisionFilter: 'all' });
            syncDivisionUI();
            enhanceDashboardGreeting();
          });
          divWrap.append(msg, showBtn);
          note.prepend(divWrap);
        }
        divWrap.querySelector('.gls-div-hidden-msg').textContent =
          `${timelineHiddenDiv} other-div ${timelineHiddenDiv === 1 ? 'task' : 'tasks'} hidden`;
      } else if (divWrap) {
        divWrap.remove();
      }

      let igWrap = note.querySelector('.gls-ignored-wrap');
      if (timelineIgnored > 0) {
        if (!igWrap) {
          igWrap = document.createElement('span');
          igWrap.className = 'gls-ignored-wrap';

          const sep = document.createElement('span');
          sep.className = 'gls-ignored-sep';
          sep.textContent = '·';

          const igMsg = document.createElement('span');
          igMsg.className = 'gls-ignored-count';

          const sw = document.createElement('button');
          sw.type = 'button';
          sw.className = 'gls-ignored-switch';
          sw.setAttribute('role', 'switch');
          sw.setAttribute('aria-label', 'Show ignored assignments');
          const thumb = document.createElement('span');
          thumb.className = 'gls-ignored-thumb';
          sw.appendChild(thumb);

          let dragging = false;
          let moved = false;
          let suppressClick = false;
          let startX = 0;
          let startP = 0;
          let curP = 0;
          const MAX_X = 18;

          sw.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            const tr = thumb.getBoundingClientRect();
            if (e.clientX < tr.left || e.clientX > tr.right || e.clientY < tr.top || e.clientY > tr.bottom) return;
            dragging = true;
            moved = false;
            startX = e.clientX;
            startP = showIgnoredItems ? 1 : 0;
            curP = startP;
            sw.classList.add('is-dragging');
            try { sw.setPointerCapture(e.pointerId); } catch { }
          });

          sw.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const dx = e.clientX - startX;
            if (Math.abs(dx) > 3) moved = true;
            curP = startP + dx / MAX_X;
            let x = curP * MAX_X;
            if (curP < 0) x = Math.tanh(curP * 1.4) * 2;
            if (curP > 1) x = MAX_X + Math.tanh((curP - 1) * 1.4) * 2;
            thumb.style.transform = `translateX(${x}px)`;
          });

          const endDrag = (e, cancelled) => {
            if (!dragging) return;
            dragging = false;
            try { if (sw.hasPointerCapture(e.pointerId)) sw.releasePointerCapture(e.pointerId); } catch { }
            sw.classList.remove('is-dragging');
            thumb.style.transform = '';
            if (!cancelled && moved) {
              suppressClick = true;
              const next = curP >= 0.5;
              if (next !== showIgnoredItems) {
                showIgnoredItems = next;
                sw.setAttribute('aria-checked', String(showIgnoredItems));
                sw.classList.toggle('is-on', showIgnoredItems);
                syncDivisionUI();
              }
            }
          };

          sw.addEventListener('pointerup', (e) => endDrag(e, false));
          sw.addEventListener('pointercancel', (e) => endDrag(e, true));
          sw.addEventListener('click', () => {
            if (suppressClick) {
              suppressClick = false;
              return;
            }
            showIgnoredItems = !showIgnoredItems;
            sw.setAttribute('aria-checked', String(showIgnoredItems));
            sw.classList.toggle('is-on', showIgnoredItems);
            syncDivisionUI();
          });

          igWrap.append(sep, igMsg, sw);
          note.appendChild(igWrap);
        }

        const sepEl = igWrap.querySelector('.gls-ignored-sep');
        if (sepEl) sepEl.style.display = timelineHiddenDiv > 0 ? '' : 'none';
        igWrap.querySelector('.gls-ignored-count').textContent = `${timelineIgnored} ignored`;
        const sw = igWrap.querySelector('.gls-ignored-switch');
        sw.setAttribute('aria-checked', String(showIgnoredItems));
        sw.classList.toggle('is-on', showIgnoredItems);
      } else if (igWrap) {
        igWrap.remove();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Course Page: Cleaner Reading, File-Type Badges, Filter & Search
  // ---------------------------------------------------------------------------
  function classifyActivity(activityEl) {
    const cls = activityEl.className || '';
    const icon = activityEl.querySelector('img.activityicon');
    const src = (icon?.getAttribute('src') || '').toLowerCase();
    const title = (activityEl.querySelector('.instancename')?.textContent || '').toLowerCase();

    if (/modtype_assign/.test(cls)) return { label: 'ASSIGN', cls: 'gls-res-assign', group: 'assign', action: 'Open' };
    if (/modtype_quiz/.test(cls)) return { label: 'QUIZ', cls: 'gls-res-quiz', group: 'links', action: 'Open' };
    if (/modtype_forum/.test(cls)) return { label: 'FORUM', cls: 'gls-res-forum', group: 'links', action: 'Discuss' };
    if (/modtype_folder/.test(cls)) return { label: 'FOLDER', cls: 'gls-res-folder', group: 'files', action: 'Browse' };
    if (/modtype_url/.test(cls)) return { label: 'LINK', cls: 'gls-res-link', group: 'links', action: 'Visit' };
    if (/modtype_page|modtype_book/.test(cls)) return { label: 'PAGE', cls: 'gls-res-page', group: 'files', action: 'Read' };
    if (/modtype_resource/.test(cls) || /f\//.test(src)) {
      if (/pdf|\.pdf\b/.test(`${src} ${title}`)) return { label: 'PDF', cls: 'gls-res-pdf', group: 'files', action: 'Download' };
      if (/powerpoint|presentation|\.pptx?\b|slides/.test(`${src} ${title}`)) return { label: 'PPT', cls: 'gls-res-ppt', group: 'files', action: 'Download' };
      if (/document|word|\.docx?\b/.test(`${src} ${title}`)) return { label: 'DOC', cls: 'gls-res-doc', group: 'files', action: 'Download' };
      if (/spreadsheet|excel|\.xlsx?\b|\.csv\b/.test(`${src} ${title}`)) return { label: 'XLS', cls: 'gls-res-xls', group: 'files', action: 'Download' };
      if (/archive|zip|\.zip\b|\.rar\b/.test(`${src} ${title}`)) return { label: 'ZIP', cls: 'gls-res-zip', group: 'files', action: 'Download' };
      return { label: 'FILE', cls: 'gls-res-doc', group: 'files', action: 'Open' };
    }
    if (/modtype_label/.test(cls)) return null;
    return { label: 'ITEM', cls: 'gls-res-link', group: 'links', action: 'Open' };
  }

  async function enhanceCoursePage() {
    if (!document.body.classList.contains('path-course-view')) return;
    const courseContent = document.querySelector('.course-content');
    if (!courseContent) return;

    // Inject Quick Resource Filter Bar once
    if (!document.querySelector('.gls-course-toolbar')) {
      const toolbar = document.createElement('div');
      toolbar.className = 'gls-course-toolbar';

      const seg = document.createElement('div');
      seg.className = 'gls-segmented';
      let activeGroup = 'all';

      const searchWrap = document.createElement('div');
      searchWrap.className = 'gls-course-search';
      searchWrap.innerHTML = ICONS.search;
      const input = document.createElement('input');
      input.type = 'search';
      input.placeholder = 'Filter files, notes, assignments...';
      input.setAttribute('aria-label', 'Filter course resources');
      searchWrap.appendChild(input);

      const applyCourseFilter = () => {
        const q = input.value.trim().toLowerCase();
        courseContent.querySelectorAll('li.section.main').forEach((section) => {
          let visibleCount = 0;
          const items = section.querySelectorAll('li.activity');
          items.forEach((act) => {
            if (act.classList.contains('modtype_label')) {
              act.classList.toggle('gls-filter-hidden', Boolean(q) || activeGroup !== 'all');
              return;
            }
            const group = act.dataset.glsGroup || 'links';
            const matchesGroup = activeGroup === 'all' || group === activeGroup;
            const matchesText = !q || (act.textContent || '').toLowerCase().includes(q);
            const show = matchesGroup && matchesText;
            act.classList.toggle('gls-filter-hidden', !show);
            if (show) visibleCount++;
          });
          // Keep empty sections hidden only when user actively filters
          if (q || activeGroup !== 'all') {
            section.classList.toggle('gls-filter-hidden', visibleCount === 0);
          } else {
            section.classList.remove('gls-filter-hidden');
          }
        });
      };

      const pickCourseTab = (btn) => {
        const nextGroup = btn.dataset.glsGroup;
        if (!nextGroup) return;
        activeGroup = nextGroup;
        seg.querySelectorAll('.gls-seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        syncSegmentedThumb(seg);
        applyCourseFilter();
      };

      [
        { id: 'all', label: 'All' },
        { id: 'files', label: 'Files & Docs' },
        { id: 'assign', label: 'Assignments' },
        { id: 'links', label: 'Quizzes & Links' },
      ].forEach((tab) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `gls-seg-btn${tab.id === 'all' ? ' is-active' : ''}`;
        btn.dataset.glsGroup = tab.id;
        btn.textContent = tab.label;
        btn.addEventListener('click', () => pickCourseTab(btn));
        seg.appendChild(btn);
      });
      attachDraggableSegmented(seg, pickCourseTab);

      input.addEventListener('input', applyCourseFilter);
      toolbar.append(seg, searchWrap);
      courseContent.prepend(toolbar);
    }

    // Batch-enhance activity rows with crisp file-type badges & action cues
    const rows = Array.from(courseContent.querySelectorAll('li.activity:not([data-gls-enhanced])'));
    const BATCH = 20;
    for (let i = 0; i < rows.length; i += BATCH) {
      const slice = rows.slice(i, i + BATCH);
      await new Promise((resolve) => requestAnimationFrame(() => {
        slice.forEach((act) => {
          const info = classifyActivity(act);
          if (!info) {
            act.dataset.glsEnhanced = 'true';
            return;
          }
          act.dataset.glsGroup = info.group;
          const instance = act.querySelector('.activityinstance');
          const link = instance?.querySelector('a');
          if (link) {
            const badge = document.createElement('span');
            badge.className = `gls-res-badge ${info.cls}`;
            badge.textContent = info.label;
            link.prepend(badge);
            act.classList.add('gls-has-res-badge');

            const action = document.createElement('a');
            action.className = 'gls-res-action';
            action.textContent = info.action;
            if (link.href) action.href = link.href;
            if (link.target) action.target = link.target;
            if (link.rel) action.rel = link.rel;
            action.addEventListener('click', (e) => {
              if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                link.click();
              }
            });
            instance.appendChild(action);
          }
          act.dataset.glsEnhanced = 'true';
        });
        resolve();
      }));
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Assignment Page: Due Status Pill & Inline Filename Helper Card
  // ---------------------------------------------------------------------------
  function updateFilenameCardPreview(card) {
    const preview = card.querySelector('.gls-fn-preview');
    const copyBtn = card.querySelector('.gls-fn-copy-btn');
    if (!preview || !copyBtn) return;
    const built = buildFilename();
    if (built) {
      preview.textContent = built;
      preview.classList.remove('is-empty');
      copyBtn.disabled = false;
    } else {
      preview.textContent = 'Enter Division, Sr. No., and Full Name above';
      preview.classList.add('is-empty');
      copyBtn.disabled = true;
    }
  }

  function enhanceAssignmentPage() {
    if (!document.body.classList.contains('path-mod-assign')) return;

    // 1. Add prominent countdown pill from the submission status table
    const rows = document.querySelectorAll('.submissionstatustable tr, table.generaltable tr');
    let isSubmitted = false;
    let dueDate = null;

    rows.forEach((row) => {
      const th = (row.querySelector('th')?.textContent || '').trim().toLowerCase();
      const tdText = (row.querySelector('td')?.textContent || '').trim();
      if (th.includes('submission status') && /submitted for grading/i.test(tdText)) {
        isSubmitted = true;
      }
      if (th.includes('due date')) {
        dueDate = parseMoodleDate(tdText, '');
      }
    });

    const heading =
      document.querySelector('#region-main h2') ||
      document.querySelector('#page-header h1');
    if (heading && !document.querySelector('.gls-assign-status-pill')) {
      if (isSubmitted) {
        const pill = document.createElement('span');
        pill.className = 'gls-countdown is-done gls-assign-status-pill';
        pill.style.marginLeft = '10px';
        pill.style.verticalAlign = 'middle';
        pill.textContent = 'Submitted';
        heading.appendChild(pill);
      } else if (settings.showCountdowns && dueDate) {
        const pill = createCountdownPill(dueDate);
        pill.classList.add('gls-assign-status-pill');
        pill.style.marginLeft = '10px';
        pill.style.verticalAlign = 'middle';
        heading.appendChild(pill);
      }
    }

    // 2. Inject inline Filename Helper Card
    if (!settings.showFilenameHelper || document.querySelector('.gls-filename-card')) return;
    const anchor =
      document.querySelector('.submissionstatustable') ||
      document.querySelector('.submissionaction') ||
      document.querySelector('#intro');
    if (!anchor) return;

    const card = document.createElement('section');
    card.className = 'gls-filename-card';
    card.setAttribute('aria-label', 'Assignment filename helper');

    const header = document.createElement('div');
    header.className = 'gls-fn-header';

    const title = document.createElement('div');
    title.className = 'gls-fn-title';
    title.innerHTML = `<span style="display:inline-flex;width:15px;height:15px">${ICONS.fileText}</span><span>Submission Filename Helper</span>`;

    const hint = document.createElement('span');
    hint.className = 'gls-fn-hint';
    const pageText = document.querySelector('#region-main')?.textContent || '';
    hint.textContent = hasFilenamePrompt(pageText)
      ? 'Format detected on this assignment'
      : 'Format: Division_Sr. No._Full name';

    header.append(title, hint);

    const grid = document.createElement('div');
    grid.className = 'gls-fn-grid';

    const fields = [
      { key: 'division', label: 'Division', placeholder: 'B', cls: '' },
      { key: 'srNo', label: 'Sr. No.', placeholder: '12', cls: '' },
      { key: 'fullName', label: 'Full Name', placeholder: profileCache.fullName || 'Full Name', cls: 'gls-fn-name-field' },
    ];

    fields.forEach((f) => {
      const wrap = document.createElement('div');
      wrap.className = `gls-fn-field ${f.cls}`.trim();
      const label = document.createElement('label');
      label.textContent = f.label;
      const input = document.createElement('input');
      input.type = 'text';
      input.dataset.glsFn = f.key;
      input.placeholder = f.placeholder;
      input.value = settings.fileInfo[f.key] || '';
      input.addEventListener('input', async () => {
        const nextVal = f.key === 'division' ? input.value.toUpperCase() : input.value;
        await saveSettings({ fileInfo: { [f.key]: nextVal } });
        updateFilenameCardPreview(card);
        refreshAllFilenameChips();
      });
      wrap.append(label, input);
      grid.appendChild(wrap);
    });

    const outBar = document.createElement('div');
    outBar.className = 'gls-fn-output-bar';

    const preview = document.createElement('div');
    preview.className = 'gls-fn-preview';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'gls-fn-copy-btn';
    copyBtn.innerHTML = `<span style="display:inline-flex;width:13px;height:13px">${ICONS.copy}</span><span>Copy filename</span>`;

    copyBtn.addEventListener('click', async () => {
      const built = buildFilename();
      if (!built) return;
      const ok = await copyText(built);
      if (ok) {
        copyBtn.classList.add('is-copied');
        copyBtn.innerHTML = `<span style="display:inline-flex;width:13px;height:13px">${ICONS.check}</span><span>Copied</span>`;
        showToast(`Copied: ${built}`);
        setTimeout(() => {
          copyBtn.classList.remove('is-copied');
          copyBtn.innerHTML = `<span style="display:inline-flex;width:13px;height:13px">${ICONS.copy}</span><span>Copy filename</span>`;
        }, 1600);
      }
    });

    outBar.append(preview, copyBtn);
    card.append(header, grid, outBar);
    updateFilenameCardPreview(card);

    anchor.parentElement.insertBefore(card, anchor);
  }

  // ---------------------------------------------------------------------------
  // 6b. Grades Overview Page: Subject Dots, Score Pills & Summary Bar
  // ---------------------------------------------------------------------------
  function enhanceGradesPage() {
    if (!document.body.classList.contains('path-grade')) return;
    const table = document.querySelector('#overview-grade, table.overview-grade');
    if (!table || table.dataset.glsEnhanced) return;

    const rows = Array.from(table.querySelectorAll('tbody tr')).filter(
      (tr) => !tr.classList.contains('emptyrow') && tr.querySelectorAll('td').length >= 2
    );
    if (!rows.length) return;

    let gradedCount = 0;
    let totalCount = 0;
    let scoreSum = 0;

    rows.forEach((tr) => {
      const cells = tr.querySelectorAll('td');
      const courseCell = cells[0];
      const gradeCell = cells[1];
      if (!courseCell || !gradeCell) return;

      totalCount += 1;
      const link = courseCell.querySelector('a');
      const titleText = (link?.textContent || courseCell.textContent || '').trim();
      const theme = getCourseTheme(titleText);

      if (link && !link.querySelector('.gls-course-dot')) {
        const dot = document.createElement('span');
        dot.className = 'gls-course-dot gls-grade-dot';
        dot.style.background = theme.dot;
        dot.setAttribute('aria-hidden', 'true');
        link.prepend(dot);
      }

      if (!gradeCell.dataset.glsOrigText) {
        const rawGrade = (gradeCell.textContent || '').trim();
        gradeCell.dataset.glsOrigText = rawGrade;
        const num = parseFloat(rawGrade);
        const isEmpty = !rawGrade || rawGrade === '-' || rawGrade === '—' || Number.isNaN(num);

        gradeCell.textContent = '';
        const pill = document.createElement('span');
        pill.className = isEmpty ? 'gls-grade-pill is-empty' : 'gls-grade-pill is-scored';
        pill.textContent = isEmpty ? '—' : rawGrade;
        gradeCell.appendChild(pill);

        if (!isEmpty) {
          gradedCount += 1;
          scoreSum += num;
        }
      }
    });

    table.classList.add('gls-grades-table');
    table.dataset.glsEnhanced = 'true';

    const main = document.querySelector('#region-main');
    const heading = main?.querySelector('h2, h3');
    if (heading && !document.querySelector('.gls-grades-summary')) {
      const wrap = document.createElement('div');
      wrap.className = 'gls-grades-head';
      heading.parentNode.insertBefore(wrap, heading);
      wrap.appendChild(heading);

      const summary = document.createElement('div');
      summary.className = 'gls-grades-summary';
      const pending = Math.max(0, totalCount - gradedCount);
      const parts = [`<span class="gls-grade-stat"><strong>${gradedCount}</strong> graded</span>`];
      if (pending > 0) {
        parts.push(`<span class="gls-grade-stat is-muted"><strong>${pending}</strong> pending</span>`);
      }
      if (gradedCount > 0) {
        parts.push(`<span class="gls-grade-stat is-avg">Avg <strong>${(scoreSum / gradedCount).toFixed(2)}</strong></span>`);
      }
      summary.innerHTML = parts.join('');
      wrap.appendChild(summary);
    }
  }

  // ---------------------------------------------------------------------------
  // Modern Duotone Squircle Replacements for Legacy Moodle Activity/File Icons
  // ---------------------------------------------------------------------------
  function classifyLegacyIcon(img) {
    const src = (img.getAttribute('src') || '').toLowerCase();
    const alt = (img.getAttribute('alt') || img.getAttribute('title') || '').toLowerCase();
    const ctx = (
      img.closest('.event, [data-region="event-list-item"], li, .activity')?.textContent || ''
    ).toLowerCase();
    const probe = `${src} ${alt}`;

    if (/\/assign\/|assignment|hand-holding|editsubmission/.test(probe) || (src.includes('/i/') && /assign/.test(ctx))) {
      return { icon: 'fileCheck', cls: 'gls-ico-assign' };
    }
    if (/\/quiz\/|quiz/.test(probe) || (/quiz|should be completed/.test(ctx) && /\/quiz|event|calendar/.test(src))) {
      return { icon: 'quizCheck', cls: 'gls-ico-quiz' };
    }
    if (/\/forum\/|forum|discussion/.test(probe)) {
      return { icon: 'forumMsg', cls: 'gls-ico-forum' };
    }
    if (/\/folder\/|folder/.test(probe)) {
      return { icon: 'folderMod', cls: 'gls-ico-folder' };
    }
    if (/\/url\/|\blink\b/.test(probe)) {
      return { icon: 'linkMod', cls: 'gls-ico-link' };
    }
    if (/\/f\/pdf|\.pdf\b/.test(probe)) {
      return { icon: 'fileText', cls: 'gls-ico-pdf' };
    }
    if (/\/f\/powerpoint|presentation|\.pptx?\b/.test(probe)) {
      return { icon: 'slidesMod', cls: 'gls-ico-ppt' };
    }
    if (/\/f\/spreadsheet|excel|\.xlsx?\b|\.csv\b/.test(probe)) {
      return { icon: 'tableMod', cls: 'gls-ico-xls' };
    }
    if (/\/f\/archive|zip|\.rar\b/.test(probe)) {
      return { icon: 'archiveMod', cls: 'gls-ico-zip' };
    }
    if (/\/f\/document|word|\/page\/|\/book\//.test(probe)) {
      return { icon: 'fileText', cls: 'gls-ico-doc' };
    }
    if (/assign|due|submission/.test(ctx) && /\/mod\/|\/event|calendar|core\/.*event/.test(src)) {
      return { icon: 'fileCheck', cls: 'gls-ico-assign' };
    }
    if (/quiz/.test(ctx)) {
      return { icon: 'quizCheck', cls: 'gls-ico-quiz' };
    }
    return { icon: 'calMod', cls: 'gls-ico-default' };
  }

  function enhanceLegacyIcons(root = document) {
    if (!settings.enabled) return;
    const selector = [
      '.block_calendar_upcoming .event img.icon',
      '.block_calendar_upcoming .event img.activityicon',
      '.block_timeline [data-region="event-list-item"] img.icon',
      '.block_timeline [data-region="event-list-item"] img.activityicon',
      '.popover .popover-body img.icon',
      '.popover-region-container .notification-image img',
      '.content-item-container .notification-image img',
      '.calendarmonth [data-region="event-item"] img.icon',
      '.eventlist .event img.icon',
      '.calendar_event_list img.icon',
    ].join(', ');

    root.querySelectorAll(selector).forEach((img) => {
      if (img.dataset.glsIconReplaced) return;
      const spec = classifyLegacyIcon(img);
      const isCompact = Boolean(img.closest('.popover'));

      const badge = document.createElement('span');
      badge.className = `gls-mod-icon ${spec.cls}${isCompact ? ' is-sm' : ''}`;
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = ICONS[spec.icon] || ICONS.calMod;

      img.dataset.glsIconReplaced = 'true';
      img.dataset.glsOrigDisplay = img.style.display || '';
      img.style.display = 'none';
      img.insertAdjacentElement('beforebegin', badge);
    });
  }

  // ---------------------------------------------------------------------------
  // Clean Teardown When Extension Is Toggled Off
  // ---------------------------------------------------------------------------
  function teardownEnhancements() {
    // Restore any moved Course overview block & Timeline action links back to native slots
    document.querySelectorAll('.block_myoverview, .gls-tl-submit, .block_timeline [data-region="event-list-item"] .text-right, .block_timeline [data-region="event-list-item"] small.text-nowrap').forEach((node) => {
      const origin = movedNodes.get(node);
      if (origin?.parent) {
        if (origin.next && origin.next.parentElement === origin.parent) {
          origin.parent.insertBefore(node, origin.next);
        } else {
          origin.parent.appendChild(node);
        }
        movedNodes.delete(node);
      }
      node.classList.remove('gls-tl-submit');
    });

    // Restore hidden carousel cards & unwrap viewport cleanly
    document.querySelectorAll('.gls-carousel-track').forEach((deck) => {
      deck.classList.remove('gls-carousel-track', 'is-dragging', 'gls-slide-next', 'gls-slide-prev');
      deck.style.transform = '';
      deck.style.transition = '';
      delete deck.dataset.glsCarouselBound;
      deck.querySelectorAll('[data-gls-had-dnone]').forEach((c) => {
        c.classList.add('d-none');
        delete c.dataset.glsHadDnone;
      });
      deck.querySelectorAll('[data-gls-had-hidden]').forEach((c) => {
        c.setAttribute('hidden', '');
        delete c.dataset.glsHadHidden;
      });
      const vp = deck.parentElement;
      if (vp?.classList.contains('gls-carousel-viewport') && vp.parentElement) {
        vp.parentElement.insertBefore(deck, vp);
        vp.remove();
      }
    });
    carouselState?.ro?.disconnect();
    carouselState = null;

    // Unwrap grades header wrapper if present
    document.querySelectorAll('.gls-grades-head').forEach((wrap) => {
      const heading = wrap.querySelector('h2, h3');
      if (heading && wrap.parentElement) {
        wrap.parentElement.insertBefore(heading, wrap);
      }
      wrap.remove();
    });

    document.querySelectorAll(
      '.gls-greeting-bar, .gls-sidebar-toggle, .gls-course-cover, .gls-summary-cover, .gls-div-toolbar, ' +
      '.gls-meta-row, .gls-course-toolbar, .gls-res-badge, .gls-res-action, ' +
      '.gls-filename-card, .gls-assign-status-pill, .gls-course-dot, .gls-mod-icon, ' +
      '.gls-theme-switch, .gls-tl-side, .gls-ignore-icon-btn, #gls-glass-filters, ' +
      '.gls-grades-summary, .gls-grade-pill, .gls-dash-fullcal, .gls-fullcal-open, .gls-cal-injected-block, .gls-link-card'
    ).forEach((el) => el.remove());

    document.querySelectorAll('.gls-raw-link-hidden').forEach((el) => {
      el.classList.remove('gls-raw-link-hidden');
      delete el.dataset.glsEnhanced;
    });

    document.querySelectorAll('.gls-hide-monthly-view').forEach((el) => el.classList.remove('gls-hide-monthly-view'));
    document.querySelectorAll('[data-gls-cal-side-init]').forEach((el) => delete el.dataset.glsCalSideInit);

    document.querySelectorAll('.gls-has-fullcal').forEach((el) => {
      el.classList.remove('gls-has-fullcal');
      delete el.dataset.glsFullcalInit;
    });
    document.querySelectorAll('.gls-mini-cal-orig').forEach((el) => el.classList.remove('gls-mini-cal-orig'));

    document.querySelectorAll('.gls-grades-table').forEach((el) => el.classList.remove('gls-grades-table'));

    glassFilterCache.clear();
    if (glassAttrObserver) {
      glassAttrObserver.disconnect();
      glassAttrObserver = null;
    }
    document.querySelectorAll('[data-gls-glass-id]').forEach((el) => {
      delete el.dataset.glsGlassId;
      el.style.backdropFilter = '';
      el.style.webkitBackdropFilter = '';
    });

    destroyOverview3D();
    document.querySelectorAll('.gls-3d-option').forEach((el) => el.remove());
    if (navPillState) {
      window.removeEventListener('scroll', navPillState.onScroll);
      window.removeEventListener('resize', navPillState.onResize);
      navPillState.drawer?.removeEventListener('transitionend', navPillState.onResize);
      navPillState.drawer?.classList.remove('gls-has-nav-pill');
      navPillState.pill?.remove();
      navPillState = null;
    }
    document.querySelectorAll('.gls-nav-active').forEach((el) => el.classList.remove('gls-nav-active'));
    document.querySelectorAll('.gls-closing').forEach((el) => cancelMenuCloseAnim(el));
    document.querySelectorAll('.gls-tl-row, .gls-tl-ignored').forEach((el) => {
      el.classList.remove('gls-tl-row', 'gls-tl-ignored');
    });

    document.querySelectorAll('[data-gls-icon-replaced]').forEach((el) => {
      delete el.dataset.glsIconReplaced;
    });

    document.querySelectorAll('.gls-hidden-glyph').forEach((span) => {
      const textNode = document.createTextNode(span.textContent || '');
      span.replaceWith(textNode);
    });

    document.querySelectorAll('[data-gls-orig-text]').forEach((el) => {
      const icons = Array.from(el.querySelectorAll('img'));
      el.textContent = el.dataset.glsOrigText;
      if (icons.length) el.prepend(...icons);
      delete el.dataset.glsOrigText;
    });

    document.querySelectorAll('[data-gls-orig-display]').forEach((el) => {
      el.style.display = el.dataset.glsOrigDisplay;
      delete el.dataset.glsOrigDisplay;
    });

    document.querySelectorAll(
      '[data-gls-covered], [data-gls-enhanced], [data-gls-dot-added], .gls-has-cover, ' +
      '.gls-has-res-badge, .gls-has-greeting, .gls-div-filtered-out, .gls-filter-hidden'
    ).forEach((el) => {
      delete el.dataset.glsCovered;
      delete el.dataset.glsEnhanced;
      delete el.dataset.glsDotAdded;
      el.classList.remove('gls-has-cover', 'gls-has-res-badge', 'gls-has-greeting', 'gls-div-filtered-out', 'gls-filter-hidden');
    });

    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function enhanceResourceLinkPage() {
    if (!document.body.classList.contains('path-mod-url') && !document.body.classList.contains('path-mod-resource')) return;
    const rawBox = document.querySelector('#region-main .urlworkaround, #region-main .resourceworkaround');
    if (!rawBox || rawBox.dataset.glsEnhanced === 'true') return;
    const link = rawBox.querySelector('a[href]');
    if (!link) return;

    let parsed;
    try {
      parsed = new URL(link.href, location.origin);
    } catch {
      return;
    }

    rawBox.dataset.glsEnhanced = 'true';
    rawBox.classList.add('gls-raw-link-hidden');

    const host = parsed.hostname.replace(/^www\./i, '');
    const full = parsed.href;
    let kind = 'External link';
    let tone = 'is-blue';
    let iconSvg = ICONS.linkMod;

    if (/forms\.gle|docs\.google\.com\/forms/i.test(full)) {
      kind = 'Google Form';
      tone = 'is-violet';
      iconSvg = ICONS.fileCheck;
    } else if (/drive\.google\.com/i.test(host)) {
      kind = 'Google Drive';
      tone = 'is-emerald';
      iconSvg = ICONS.folderMod;
    } else if (/docs\.google\.com/i.test(host)) {
      kind = 'Google Docs';
      tone = 'is-blue';
      iconSvg = ICONS.fileText;
    } else if (/youtube\.com|youtu\.be/i.test(host)) {
      kind = 'YouTube';
      tone = 'is-rose';
      iconSvg = ICONS.slidesMod;
    } else if (/\.pdf($|\?)/i.test(full) || document.body.classList.contains('path-mod-resource')) {
      kind = 'Document';
      tone = 'is-rose';
      iconSvg = ICONS.fileText;
    } else if (/chat\.whatsapp\.com/i.test(host)) {
      kind = 'WhatsApp Group';
      tone = 'is-emerald';
      iconSvg = ICONS.message;
    }

    const card = document.createElement('div');
    card.className = 'gls-link-card';

    const top = document.createElement('div');
    top.className = 'gls-link-card-main';

    const badge = document.createElement('div');
    badge.className = `gls-link-icon ${tone}`;
    badge.innerHTML = iconSvg;

    const info = document.createElement('div');
    info.className = 'gls-link-info';

    const metaRow = document.createElement('div');
    metaRow.className = 'gls-link-meta';
    const kindPill = document.createElement('span');
    kindPill.className = `gls-link-kind ${tone}`;
    kindPill.textContent = kind;
    const hostSpan = document.createElement('span');
    hostSpan.className = 'gls-link-host';
    hostSpan.textContent = host;
    metaRow.append(kindPill, hostSpan);

    const urlLine = document.createElement('div');
    urlLine.className = 'gls-link-url';
    urlLine.textContent = full;

    info.append(metaRow, urlLine);
    top.append(badge, info);

    const actions = document.createElement('div');
    actions.className = 'gls-link-actions';

    const openBtn = document.createElement('a');
    openBtn.className = 'gls-link-open';
    openBtn.href = full;
    openBtn.target = '_blank';
    openBtn.rel = 'noopener noreferrer';
    openBtn.innerHTML = `<span>Open ${kind === 'Document' ? 'file' : 'link'}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>`;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'gls-link-copy';
    copyBtn.innerHTML = `${ICONS.copy}<span>Copy link</span>`;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(full);
        copyBtn.innerHTML = `${ICONS.check}<span>Copied</span>`;
        copyBtn.classList.add('is-copied');
        setTimeout(() => {
          copyBtn.innerHTML = `${ICONS.copy}<span>Copy link</span>`;
          copyBtn.classList.remove('is-copied');
        }, 1600);
      } catch {}
    });

    actions.append(openBtn, copyBtn);
    card.append(top, actions);
    rawBox.insertAdjacentElement('afterend', card);
  }

  function enhanceBackToTop() {
    document.querySelectorAll('#goto-top-link a, #back-to-top a, a.btn[href="#top-of-scroll"]').forEach((btn) => {
      if (btn.dataset.glsTopBound === 'true') return;
      btn.dataset.glsTopBound = 'true';
      btn.addEventListener('click', (e) => {
        if (!settings.enabled || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Orchestrator & Dynamic AJAX Observer
  // ---------------------------------------------------------------------------
  async function applyAllEnhancements() {
    if (isApplying) return;
    isApplying = true;
    try {
      applyRootFlags();
      if (!settings.enabled) {
        teardownEnhancements();
        return;
      }

      readProfileName();
      ensureRealGlassFilters();
      enhanceNavbarThemeSwitch();
      enhanceSidebar();
      await enhanceCourseCards();
      promoteCourseOverview();
      enhanceMyOverview3D();
      enhanceRecentCoursesCarousel();
      enhanceTimelineItems();
      enhanceDashboardFullCalendar();
      enhanceCalendarSidebarBlocks();
      enhanceCalendarHeroEnter();
      enhanceUpcomingEvents();
      enhanceLegacyIcons();
      enhanceResourceLinkPage();
      enhanceBackToTop();
      syncDivisionUI();
      enhanceDashboardGreeting();
      await enhanceCoursePage();
      enhanceAssignmentPage();
      enhanceGradesPage();
      requestAnimationFrame(() => {
        syncAllSegmentedThumbs();
        refreshVisibleGlassLenses();
      });
      startGlassAttrObserver();

      if (!countdownInterval && settings.showCountdowns) {
        countdownInterval = setInterval(refreshAllCountdowns, 60000);
      }
    } catch (err) {
      console.warn('[GLS Moodle Clean] Error applying enhancements:', err?.name || '', err?.message || err);
    } finally {
      isApplying = false;
    }
  }

  function startObserver() {
    if (observer) return;
    const target = document.body;
    if (!target) return;

    observer = new MutationObserver((mutations) => {
      if (!settings.enabled || isApplying) return;

      // Immediately swap legacy icons inside dynamically spawned Bootstrap popovers (no flicker!)
      let sawPopover = false;
      const hasExternal = mutations.some((m) =>
        Array.from(m.addedNodes).some((node) => {
          if (node.nodeType !== Node.ELEMENT_NODE) return false;
          if (typeof node.className === 'string' && node.className.includes('gls-')) return false;
          if (node.classList?.contains('popover') || node.querySelector?.('.popover')) {
            sawPopover = true;
          }
          return true;
        })
      );

      if (sawPopover) {
        enhanceLegacyIcons(document);
      }
      if (!hasExternal) return;

      clearTimeout(observeTimer);
      observeTimer = setTimeout(() => {
        applyAllEnhancements();
      }, 180);
    });

    observer.observe(target, { childList: true, subtree: true });
  }

  // ---------------------------------------------------------------------------
  // Live Sync via Storage & Messages from Popup
  // ---------------------------------------------------------------------------
  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
      const prev = settings;
      const nextSettings = mergeSettings(changes[STORAGE_KEY].newValue);
      const isEcho = pendingLocalTheme && pendingLocalTheme === nextSettings.theme;
      if (isEcho) pendingLocalTheme = null;
      const themeChanged = prev.theme !== nextSettings.theme;
      settings = nextSettings;
      if (themeChanged && !isEcho) {
        const targetTheme = settings.theme;
        settings.theme = prev.theme;
        applyThemeWithReveal(targetTheme, null, false);
      } else if (!isEcho) {
        applyRootFlags();
      }

      if (!settings.enabled) {
        teardownEnhancements();
        return;
      }

      const layoutChanged =
        prev.enabled !== settings.enabled ||
        prev.cleanCourseBanners !== settings.cleanCourseBanners ||
        prev.showCountdowns !== settings.showCountdowns ||
        prev.showFilenameHelper !== settings.showFilenameHelper;

      if (layoutChanged) {
        teardownEnhancements();
        applyAllEnhancements();
        return;
      }

      // Skip DOM updates on pure light/dark color switches
      const onlyThemeChanged =
        themeChanged &&
        prev.divisionFilter === settings.divisionFilter &&
        prev.compactSidebar === settings.compactSidebar &&
        prev.compactDensity === settings.compactDensity &&
        prev.hideOnlineUsers === settings.hideOnlineUsers &&
        prev.courseView3D === settings.courseView3D &&
        JSON.stringify(prev.ignoredAssignments) === JSON.stringify(settings.ignoredAssignments) &&
        JSON.stringify(prev.fileInfo) === JSON.stringify(settings.fileInfo);
      if (onlyThemeChanged) return;

      syncDivisionUI();
      refreshAllFilenameChips();
      enhanceDashboardGreeting();
    });
  }

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      (async () => {
        if (message?.type === 'GLS_PING') {
          sendResponse({
            ok: true,
            profileName: readProfileName().fullName,
            enabled: settings.enabled,
          });
          return;
        }
        if (message?.type === 'GLS_REFRESH') {
          await loadSettings();
          teardownEnhancements();
          await applyAllEnhancements();
          sendResponse({ ok: true });
          return;
        }
        sendResponse({ ok: false });
      })();
      return true;
    });
  }

  // Boot
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncAllSegmentedThumbs();
      refreshVisibleGlassLenses();
      carouselState?.applyPosition?.(true);
    }, 100);
  }, { passive: true });

  (async () => {
    await loadSettings();
    await applyAllEnhancements();
    startObserver();
  })();
})();
