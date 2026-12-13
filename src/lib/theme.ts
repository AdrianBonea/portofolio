export type Theme = 'dark' | 'light';
const key = 'portfolio-theme';
const lifetime = 30 * 24 * 60 * 60 * 1000;

type Preference = { theme: Theme; expires: number };

export function remembered(): Preference | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (Number.isFinite(value?.expires) && value.expires > Date.now() &&
        (value.theme === 'dark' || value.theme === 'light')) return value;
    localStorage.removeItem(key);
  } catch { /* Storage may be disabled. */ }
  return null;
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=color-scheme]')?.setAttribute('content', theme);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#09090c' : '#fffcf1');
  try { sessionStorage.setItem(key, theme); } catch {}
  const saved = remembered();
  if (saved) {
    try { localStorage.setItem(key, JSON.stringify({ ...saved, theme })); } catch {}
  }
}

export function rememberTheme(enable: boolean) {
  if (enable) {
    localStorage.setItem(key, JSON.stringify({ theme: currentTheme(), expires: Date.now() + lifetime }));
  } else {
    localStorage.removeItem(key);
    // Also let returning visitors remove settings from either previous version.
    localStorage.removeItem('desktop-night');
    localStorage.removeItem('theme');
    sessionStorage.removeItem(key);
  }
}
