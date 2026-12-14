import { currentTheme, setTheme } from './theme';
import { refreshYears } from './experience';

refreshYears();
const desktop = document.querySelector<HTMLElement>('.desktop')!;
const main = desktop.querySelector('main')!;
const toggle = desktop.querySelector<HTMLButtonElement>('#mode')!;
const clock = desktop.querySelector('time')!;
const format = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Bucharest', hour:'2-digit', minute:'2-digit',
});
function tick() {
  const now = new Date();
  clock.title = 'Bucharest, Romania';
  clock.dateTime = now.toISOString();
  clock.textContent = format.format(now);
}
tick();
setInterval(tick, 10000);

function updateToggle() {
  toggle.title = currentTheme() === 'dark' ? 'Switch to day' : 'Switch to night';
  toggle.setAttribute('aria-label', toggle.title);
}
updateToggle();
toggle.onclick = () => {
  setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  updateToggle();
};

const welcome = main.querySelector<HTMLElement>('.welcome')!;
const motion = desktop.querySelector<HTMLButtonElement>('#motion')!;
motion.onclick = () => {
  const paused = document.documentElement.classList.toggle('still');
  motion.title = paused ? 'Play animation' : 'Pause animation';
  motion.setAttribute('aria-label', motion.title);
};

const tasks = desktop.querySelector<HTMLElement>('.tasks')!;
const windows = [...main.querySelectorAll<HTMLElement>('[data-window]')];
const small = matchMedia('(max-width: 800px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flights = new Map<HTMLElement, Animation>();
function stopFlight(panel: HTMLElement) {
  flights.get(panel)?.cancel();
  flights.delete(panel);
  panel.inert = false;
}

function animateTask(panel: HTMLElement, minimizing: boolean) {
  if (reducedMotion.matches || document.documentElement.classList.contains('still')) {
    stopFlight(panel);
    return;
  }
  panel.inert = minimizing;
  const running = flights.get(panel);
  if (running && running.playState !== 'finished' && running.playState !== 'idle') {
    running.reverse();
    return;
  }

  const task = tasks.querySelector<HTMLElement>('[data-task="' + panel.dataset.window + '"]')!;
  const target = task.getBoundingClientRect();
  const rect = panel.getBoundingClientRect();
  const dx = target.left + target.width / 2 - rect.left - rect.width / 2;
  const dy = target.top + target.height / 2 - rect.top - rect.height / 2;
  const folded = `translate(${dx}px, ${dy}px) scale(${target.width / rect.width}, ${target.height / rect.height})`;
  // Keep the panel painted above its successor while its logical state changes immediately.
  const paint = { display: 'flex', zIndex: String(layer + 2) };
  const flight = panel.animate([
    { ...paint, transform: 'none', opacity: 1 },
    { ...paint, opacity: 0.94, offset: 0.65 },
    { ...paint, transform: folded, opacity: 0 },
  ], {
    duration: 230,
    direction: minimizing ? 'normal' : 'reverse',
    easing: 'cubic-bezier(.45,0,.8,.45)',
  });
  flights.set(panel, flight);
  flight.onfinish = flight.oncancel = () => {
    if (flights.get(panel) === flight) stopFlight(panel);
  };
}
let front: HTMLElement | undefined;
let layer = 0;

// Restore only on reload. A fresh visit (even in a duplicated tab) uses the URL.
const sessionKey = 'portfolio-windows-v1';
type SavedPanel = {
  id: string;
  minimized: boolean;
  x: number;
  y: number;
  scroll: number;
  language?: string;
  category?: string;
};
const scrollPositions = new Map<HTMLElement, number>();

function rememberScroll(panel: HTMLElement) {
  const pane = panel.querySelector<HTMLElement>('.pane')!;
  if (pane.clientHeight) scrollPositions.set(panel, pane.scrollTop);
}

function saveDesktop() {
  const panels = windows
    .filter(panel => !panel.hidden || panel.classList.contains('minimized'))
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map((panel): SavedPanel => {
      rememberScroll(panel);
      return {
        id: panel.dataset.window!,
        minimized: panel.hidden,
        x: parseFloat(panel.style.getPropertyValue('--x')) || 0,
        y: parseFloat(panel.style.getPropertyValue('--y')) || 0,
        scroll: scrollPositions.get(panel) ?? 0,
        language: panel.querySelector<HTMLElement>('.document:not([hidden]) article')?.lang,
        category: panel.querySelector<HTMLInputElement>('input:checked')?.value,
      };
    });
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify({ hash: location.hash, panels }));
  } catch { /* The URL still works when browser storage is disabled. */ }
}

function restoreDesktop(): boolean {
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
  if (navigation?.type !== 'reload') return false;
  let panels: SavedPanel[];
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
    if (saved?.hash !== location.hash || !Array.isArray(saved.panels)) return false;
    panels = saved.panels;
    if (panels.length > windows.length || new Set(panels.map(p => p.id)).size !== panels.length ||
        panels.some(p => !windows.some(w => w.dataset.window === p.id) ||
          typeof p.minimized !== 'boolean' || ![p.x, p.y, p.scroll].every(Number.isFinite))) return false;
  } catch { return false; }

  for (const panel of windows) panel.hidden = true;
  for (const saved of panels) {
    const panel = windows.find(w => w.dataset.window === saved.id)!;
    panel.hidden = saved.minimized;
    panel.classList.toggle('minimized', saved.minimized);
    panel.style.zIndex = String(++layer);
    if (!saved.minimized) front = panel;
    if (!small.matches && (saved.x || saved.y)) {
      panel.style.setProperty('--x', saved.x + 'px');
      panel.style.setProperty('--y', saved.y + 'px');
    }
    const category = [...panel.querySelectorAll('input')].find(input => input.value === saved.category);
    if (category) category.checked = true;
    const docs = panel.querySelectorAll<HTMLElement>('.document');
    if (saved.language === 'ro') docs.forEach(doc => doc.hidden = doc.querySelector('article')?.lang !== 'ro');
    scrollPositions.set(panel, saved.scroll);
  }
  syncWindows();
  return true;
}

function syncWindows() {
  welcome.hidden = Boolean(front);
  for (const panel of windows) {
    const active = panel === front;
    panel.classList.toggle('active', active);
    const task = tasks.querySelector<HTMLButtonElement>('[data-task="' + panel.dataset.window + '"]')!;
    task.hidden = panel.hidden && !panel.classList.contains('minimized');
    task.setAttribute('aria-pressed', String(active));
    const offset = scrollPositions.get(panel);
    if (offset !== undefined && !panel.hidden && (active || !small.matches)) {
      panel.querySelector('.pane')!.scrollTop = offset;
      scrollPositions.delete(panel);
    }
  }
}

function openPanel(panel: HTMLElement, focus = true) {
  const restoring = panel.classList.contains('minimized');
  const fresh = panel.hidden && panel !== windows[0] && !restoring;
  if (front && small.matches) {
    rememberScroll(front);
    if (front !== panel) stopFlight(front);
  }
  panel.hidden = false;
  panel.classList.remove('minimized');
  front = panel;
  panel.style.zIndex = String(++layer);
  syncWindows();
  if (fresh && !small.matches) {
    const rect = panel.getBoundingClientRect();
    const offset = Math.max(0, windows.filter(w => !w.hidden).length - 2) % 4;
    moveTo(panel, rect.left + 100 - offset * 54, rect.top - 48 + offset * 36);
  }
  if (restoring) animateTask(panel, false);
  if (focus) {
    panel.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
}

function dismiss(panel: HTMLElement, minimize: boolean) {
  if (minimize) {
    rememberScroll(panel);
    animateTask(panel, true);
  } else {
    stopFlight(panel);
    scrollPositions.delete(panel);
    center(panel);
    panel.querySelector('.pane')!.scrollTop = 0;
  }
  panel.classList.toggle('minimized', minimize);
  panel.hidden = true;
  const task = tasks.querySelector<HTMLButtonElement>('[data-task="' + panel.dataset.window + '"]')!;
  const next = windows.filter(w => !w.hidden).sort((a,b) => Number(b.style.zIndex)-Number(a.style.zIndex))[0];
  front = next;
  if (next) openPanel(next);
  else {
    syncWindows();
    (minimize ? task : welcome.querySelector<HTMLButtonElement>('.buddy')!).focus({preventScroll:true});
  }
  history.replaceState(null, '', next ? '#' + next.dataset.window : location.pathname);
}

function showDirections(panel: HTMLElement, visible: boolean) {
  panel.querySelector<HTMLElement>('.directions')!.hidden = !visible;
  panel.querySelector('.move')!.setAttribute('aria-expanded', String(visible));
}

function center(panel: HTMLElement) {
  showDirections(panel, false);
  panel.style.removeProperty('--x');
  panel.style.removeProperty('--y');
}

function moveTo(panel: HTMLElement, left: number, top: number) {
  const rect = panel.getBoundingClientRect();
  const header = desktop.querySelector('header')!.getBoundingClientRect();
  const side = desktop.querySelector('aside')!.getBoundingClientRect();
  const bottom = tasks.getBoundingClientRect().top;
  const x = Math.max(8, Math.min(left, side.left - rect.width - 12));
  const y = Math.max(header.bottom + 8, Math.min(top, bottom - rect.height - 12));
  const dx = parseFloat(panel.style.getPropertyValue('--x')) || 0;
  const dy = parseFloat(panel.style.getPropertyValue('--y')) || 0;
  panel.style.setProperty('--x', dx + x - rect.left + 'px');
  panel.style.setProperty('--y', dy + y - rect.top + 'px');
}

for (const panel of windows) {
  const task = document.createElement('button');
  task.dataset.task = panel.dataset.window;
  task.textContent = panel.querySelector('strong')!.textContent;
  task.onclick = () => {
    if (front === panel) return dismiss(panel, true);
    openPanel(panel);
    history.replaceState(null, '', '#' + panel.dataset.window);
  };
  tasks.append(task);

  const bar = panel.querySelector<HTMLElement>('.bar')!;
  const move = bar.querySelector<HTMLButtonElement>('.move')!;
  const directions = panel.querySelector<HTMLElement>('.directions')!;
  move.onclick = () => showDirections(panel, directions.hidden);
  bar.querySelector<HTMLButtonElement>('.close')!.onclick = () => dismiss(panel, false);
  bar.querySelector<HTMLButtonElement>('.minimize')!.onclick = () => dismiss(panel, true);
  bar.querySelector<HTMLButtonElement>('.reset')!.onclick = () => center(panel);
  const offsets = [[-40,0],[0,-40],[0,40],[40,0]];
  directions.querySelectorAll('button').forEach((button, index) => {
    button.onclick = () => {
      const rect = panel.getBoundingClientRect();
      const [dx,dy] = offsets[index];
      moveTo(panel, rect.left + dx, rect.top + dy);
    };
  });

  function raise() {
    if (front !== panel) {
      openPanel(panel, false);
      history.replaceState(null, '', '#' + panel.dataset.window);
    }
  }
  // Raise before the control handles the press, keeping the original click target.
  panel.addEventListener('pointerdown', () => {
    stopFlight(panel);
    raise();
  }, true);
  panel.addEventListener('focusin', raise);
  panel.onkeydown = event => {
    if (event.key !== 'Escape') return;
    if (directions.hidden) dismiss(panel, false);
    else {
      showDirections(panel, false);
      move.focus();
    }
  };
  bar.onpointerdown = event => {
    if (event.button !== 0 || (event.target as Element).closest('button') || small.matches) return;
    const rect = panel.getBoundingClientRect();
    bar.setPointerCapture(event.pointerId);
    bar.onpointermove = pointer => {
      moveTo(panel, rect.left + pointer.clientX - event.clientX, rect.top + pointer.clientY - event.clientY);
    };
  };
  bar.onlostpointercapture = () => { bar.onpointermove = null; };

  const documents = panel.querySelectorAll<HTMLElement>('.document');
  documents.forEach(doc => {
    doc.querySelector<HTMLAnchorElement>('.language')!.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      documents.forEach(item => item.hidden = item === doc);
      panel.querySelector('.pane')!.scrollTop = 0;
      panel.querySelector<HTMLElement>('.document:not([hidden]) .language')!.focus({preventScroll:true});
    };
  });
}
window.addEventListener('resize', () => {
  flights.forEach((_, panel) => stopFlight(panel));
  windows.forEach(center);
  syncWindows();
});

function navigate() {
  const panel = windows.find(w => w.dataset.window === location.hash.slice(1));
  openPanel(panel ?? windows[0], Boolean(panel));
}
desktop.querySelectorAll<HTMLAnchorElement>('a[href^="#"], footer .notices a').forEach(link => {
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = link.hash || '#' + link.pathname.split('/')[1];
    if (location.hash !== hash) history.pushState(null, '', hash);
    navigate();
  };
});
window.addEventListener('hashchange', navigate);
window.addEventListener('pagehide', saveDesktop);
if (!restoreDesktop()) navigate();

for (const copy of desktop.querySelectorAll<HTMLButtonElement>('.copy')) {
  const feedback = copy.parentElement!.querySelector<HTMLElement>('[role=status]')!;
  let timer: number;
  copy.onclick = async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(copy.dataset.email!);
      feedback.textContent = 'Email copied!';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(copy.previousElementSibling!);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      feedback.textContent = 'Email selected. Copy manually.';
    }
    timer = window.setTimeout(() => feedback.textContent='',2600);
  };
}
