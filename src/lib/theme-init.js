// Classic head script. Keep the key and expiry rules aligned with theme.ts.
(() => {
  const key = 'portfolio-theme';
  const root = document.documentElement;
  // The desktop module restores window positions before DOMContentLoaded.
  // Reveal the static fallback then too if the module failed to load.
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    root.classList.add('restoring-desktop');
    document.addEventListener('DOMContentLoaded', () => {
      root.classList.remove('restoring-desktop');
    }, { once: true });
  }
  let theme;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (Number.isFinite(saved?.expires) && saved.expires > Date.now() &&
        (saved.theme === 'dark' || saved.theme === 'light')) {
      theme = saved.theme;
    } else if (saved) {
      localStorage.removeItem(key);
    }
  } catch {}
  try { theme ??= sessionStorage.getItem(key); } catch {}
  if (theme !== 'light' && theme !== 'dark') return;
  root.dataset.theme = theme;
  document.querySelector('meta[name=color-scheme]').content = theme;
  document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#09090c' : '#fffcf1';
})();
