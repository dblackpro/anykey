import { mountAnyKeyController, setupAnyKeySurface } from './anykey-controller-v1.1.0.js';

const root = document.querySelector('#lab');
const canvas = document.querySelector('#canvas');
const overlay = document.querySelector('#pause-screen');
const start = document.querySelector('#start');
const resume = document.querySelector('#resume');
const startup = document.querySelector('#startup');
const status = document.querySelector('#status');
const controls = document.querySelector('#controls');
const rotate = document.querySelector('#rotate');
const selection = document.querySelector('#selection');
const engine = new Engine({ ...window.chanceLabEngineConfig, canvas });
let launched = false;
let paused = false;
let blocked = false;
let inactive = document.hidden;
let hostInactive = false;
let host;
let dragging;
let controller;

function send(...args) {
  window.chanceLabInput?.(...args);
}

function clear() {
  controller?.clear();
  send('clear', true);
  if (dragging && canvas.hasPointerCapture(dragging.id)) canvas.releasePointerCapture(dragging.id);
  dragging = undefined;
}

function updatePause() {
  clear();
  const unavailable = blocked || inactive || hostInactive;
  overlay.hidden = !launched || unavailable || !paused;
  controls.hidden = !launched || unavailable || paused;
  selection.hidden = controls.hidden;
  send('pause', unavailable || paused);
}

function updateSelection() {
  selection.textContent = window.chanceLabMetrics?.selectedEffect === 'glass' ? 'Эффект · стекло' : 'Эффект · металл';
}

function showPause(value) {
  paused = value;
  updatePause();
  if (value) resume.focus();
  else canvas.focus({preventScroll: true});
}

controller = mountAnyKeyController(controls, {
  labels: {A: 'Присесть', B: 'Воспроизвести эффект', C: 'Выбрать эффект', D: 'Прыжок'},
  onInput: (key, pressed) => {
    if (controls.hidden) return;
    send(key, pressed);
    if (key === 'C' && pressed) updateSelection();
  },
  onPause: () => showPause(true),
});

const surface = setupAnyKeySurface(root, {
  requestHostFullscreen() {
    if (!host?.requestFullscreen || host.isVersionAtLeast?.('8.0') === false) return false;
    try {
      if (!host.isFullscreen) host.requestFullscreen()?.catch?.(() => host.expand?.());
      return true;
    } catch {
      return false;
    }
  },
  onBlocked(value) {
    blocked = value;
    rotate.hidden = !blocked;
    updatePause();
  },
});

function connectHost() {
  if (host) return;
  const telegram = window.Telegram?.WebApp;
  const max = window.WebApp;
  host = telegram?.platform && telegram.platform !== 'unknown' ? telegram
    : ['ios', 'android', 'desktop', 'web'].includes(max?.platform) ? max : undefined;
  if (!host) return;
  host.ready?.();
  host.expand?.();
  host.onEvent?.('fullscreenFailed', () => host.expand?.());
  const setHostActive = active => {
    hostInactive = !active;
    updatePause();
  };
  host.onEvent?.('deactivated', () => setHostActive(false));
  host.onEvent?.('activated', () => setHostActive(true));
  if (host.isActive === false) setHostActive(false);
}
for (const sdk of document.querySelectorAll('script[async]')) sdk.addEventListener('load', connectHost);
connectHost();

start.addEventListener('click', async () => {
  if (blocked || inactive || hostInactive || start.disabled) return;
  start.disabled = true;
  document.querySelector('#welcome').hidden = true;
  status.hidden = false;
  status.textContent = 'Загрузка';
  void surface.requestDisplay();
  try {
    await engine.startGame({onProgress: (done, total) => {
      if (total > 0) status.textContent = `Загрузка ${Math.floor(100 * done / total)}%`;
    }});
    const announce = () => {
      if (!window.chanceLabMetrics?.ready) {
        requestAnimationFrame(announce);
        return;
      }
      launched = true;
      startup.hidden = true;
      updateSelection();
      updatePause();
      canvas.focus({preventScroll: true});
    };
    announce();
  } catch (error) {
    status.textContent = `Полигон не запустился: ${error.message}`;
  }
});

resume.addEventListener('click', () => showPause(false));
document.querySelector('#reset').addEventListener('click', () => {
  showPause(false);
  send('reset', true);
});
window.addEventListener('keydown', event => {
  if (launched && event.key === 'Escape' && !event.repeat && !blocked) {
    event.preventDefault();
    showPause(!paused);
  }
});
window.addEventListener('blur', () => { if (launched) showPause(true); });
document.addEventListener('visibilitychange', () => {
  inactive = document.hidden;
  updatePause();
});

canvas.addEventListener('pointerdown', event => {
  if (controls.hidden || dragging || event.button > 0) return;
  dragging = {id: event.pointerId, x: event.clientX, y: event.clientY};
  canvas.setPointerCapture(event.pointerId);
  canvas.focus({preventScroll: true});
});
canvas.addEventListener('pointermove', event => {
  if (dragging?.id !== event.pointerId) return;
  send('look', event.clientX - dragging.x, event.clientY - dragging.y);
  dragging.x = event.clientX;
  dragging.y = event.clientY;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => { if (dragging?.id === event.pointerId) dragging = undefined; });
}
