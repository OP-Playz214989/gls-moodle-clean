/**
 * Early boot script (document_start) to avoid flash of unstyled Moodle
 * and apply stored layout + theme preferences before first paint.
 */
(() => {
  const DEFAULT_KEY = 'glsMoodleSettings';
  const html = document.documentElement;

  const applyRootFlags = (settings) => {
    const enabled = settings?.enabled !== false;
    if (enabled) {
      delete html.dataset.glsDisabled;
      html.dataset.glsEnabled = 'true';
    } else {
      html.dataset.glsDisabled = 'true';
      delete html.dataset.glsEnabled;
    }

    if (enabled && settings?.theme === 'dark') {
      html.dataset.glsTheme = 'dark';
    } else {
      html.dataset.glsTheme = 'light';
    }

    if (enabled && settings?.compactSidebar) {
      html.dataset.glsSidebarCompact = 'true';
    } else {
      delete html.dataset.glsSidebarCompact;
    }

    if (enabled && settings?.compactDensity) {
      html.dataset.glsDensity = 'compact';
    } else {
      delete html.dataset.glsDensity;
    }

    if (enabled && settings?.hideOnlineUsers) {
      html.dataset.glsHideOnline = 'true';
    } else {
      delete html.dataset.glsHideOnline;
    }
  };

  // Optimistically enable before storage read resolves to prevent FOUC
  html.dataset.glsEnabled = 'true';
  html.dataset.glsTheme = 'light';

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    (async () => {
      try {
        const result = await chrome.storage.local.get(DEFAULT_KEY);
        applyRootFlags(result[DEFAULT_KEY] || {});
      } catch (err) {
        console.warn('[GLS Moodle Clean] Could not read initial settings:', err);
      }
    })();
  }
})();
