const root = document.documentElement;
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')!;
const awakeIcon = icon.href;
let timeout: number | undefined;
let lastActivity = 0;

// The favicon follows tab visibility. The computer can also nap while reading.
function wake() {
  if (document.hidden) return;
  lastActivity = performance.now();
  root.classList.remove('sleeping');
  if (timeout === undefined) timeout = window.setTimeout(checkIdle, 30000);
}

function checkIdle() {
  timeout = undefined;
  const remaining = 30000 - (performance.now() - lastActivity);
  if (remaining > 0) timeout = window.setTimeout(checkIdle, remaining);
  else root.classList.add('sleeping');
}

function syncTab() {
  icon.href = document.hidden ? '/sleep.svg' : awakeIcon;
  if (document.hidden) {
    clearTimeout(timeout);
    timeout = undefined;
    root.classList.add('sleeping');
  } else wake();
}

for (const event of ['pointermove', 'pointerdown', 'keydown', 'scroll']) {
  document.addEventListener(event, wake, {capture:true, passive:true});
}
document.addEventListener('visibilitychange', syncTab);
window.addEventListener('pageshow', syncTab);
syncTab();
