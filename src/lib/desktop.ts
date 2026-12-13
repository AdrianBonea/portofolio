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
let front: HTMLElement | undefined;
let layer = 0;

function openPanel(panel: HTMLElement, focus = true) {
  const fresh = panel.hidden && panel !== windows[0] && !panel.classList.contains('minimized');
  welcome.hidden = true;
  panel.hidden = false;
  panel.classList.remove('minimized');
  front = panel;
  panel.style.zIndex = String(++layer);
  for (const other of windows) {
    other.classList.toggle('active', other === panel);
    // A click raises a background window without activating a covered control.
    for (const child of other.children) (child as HTMLElement).inert = other !== panel;
    const task = tasks.querySelector<HTMLButtonElement>('[data-task="' + other.dataset.window + '"]')!;
    task.hidden = other.hidden && !other.classList.contains('minimized');
    task.setAttribute('aria-pressed', String(other === panel));
  }
  tasks.classList.toggle('solo', panel === windows[0] && tasks.querySelectorAll('button:not([hidden])').length === 1);
  if (fresh && !small.matches) {
    const rect = panel.getBoundingClientRect();
    const offset = Math.max(0, windows.filter(w => !w.hidden).length - 2) % 4;
    moveTo(panel, rect.left + 100 - offset * 54, rect.top - 48 + offset * 36);
  }
  if (focus) {
    panel.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
}

function dismiss(panel: HTMLElement, minimize: boolean) {
  if (!minimize) {
    center(panel);
    panel.querySelector('.pane')!.scrollTop = 0;
  }
  panel.classList.toggle('minimized', minimize);
  panel.hidden = true;
  panel.classList.remove('active');
  tasks.classList.remove('solo');
  const task = tasks.querySelector<HTMLButtonElement>('[data-task="' + panel.dataset.window + '"]')!;
  task.hidden = !minimize;
  task.setAttribute('aria-pressed', 'false');
  const next = windows.filter(w => !w.hidden).sort((a,b) => Number(b.style.zIndex)-Number(a.style.zIndex))[0];
  front = next;
  if (next) openPanel(next);
  else {
    welcome.hidden = false;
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
  panel.addEventListener('pointerdown', raise, true);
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
window.addEventListener('resize', () => windows.forEach(center));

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
navigate();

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
