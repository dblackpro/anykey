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
const hud = document.querySelector('#hud');
const marker = document.querySelector('#view-marker');
const surfaceName = document.querySelector('#surface-name');
const engine = new Engine({ ...window.chanceLabEngineConfig, canvas, canvasResizePolicy: 0, mainPack: 'index-mobile-2.pck' });
let launched = false;
let paused = false;
let blocked = false;
let inactive = document.hidden;
let hostInactive = false;
let host;
let nativeRequested = false;
let dragging;
let controller;

const touchProfile = matchMedia('(pointer: coarse)');
const phoneProfile = /iPhone|iPad|Android/i.test(navigator.userAgent);
window.chanceLabSurface = kind => {
  const surfaces = {packed: 'Плотный снег', powder: 'Рыхлый снег', deep: 'Глубокий снег', metal: 'Металл'};
  surfaceName.textContent = surfaces[kind] ?? '';
};

function send(...args) {
  window.chanceLabInput?.(...args);
}

function fitCanvas() {
  const mobile = phoneProfile || touchProfile.matches;
  const ratio = mobile ? Math.min(window.devicePixelRatio || 1, 1.25) : (window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  window.chanceLabMobile = mobile;
  send('mobile', mobile);
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  if (launched && !controls.hidden) send('wake', true);
}

function clear() {
  controller?.clear();
  send('clear', true);
  const pointer = dragging?.id;
  dragging = undefined;
  if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
}

function updatePause() {
  clear();
  const unavailable = blocked || inactive || hostInactive;
  overlay.hidden = !launched || unavailable || !paused;
  controls.hidden = !launched || unavailable || paused;
  hud.hidden = controls.hidden;
  marker.hidden = controls.hidden;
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
  onInput: (key, pressed, event) => {
    if (controls.hidden) return;
    send(key, pressed);
    if (key === 'A' && !pressed && event?.type !== 'keyup' &&
        (event?.type !== 'pointerup' || !document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-anykey="A"]'))) {
      send('crouch_cancel', true);
    }
    if (key === 'C' && pressed) updateSelection();
  },
  onTap: key => { if (!controls.hidden && key === 'A') send('crouch_tap', true); },
  onPause: () => showPause(true),
});

function requestHostFullscreen() {
  if (!host?.requestFullscreen || host.isVersionAtLeast?.('8.0') === false) return false;
  if (host.isFullscreen || nativeRequested) return true;
  try {
    host.requestFullscreen()?.catch?.(() => {
      nativeRequested = false;
      host.expand?.();
    });
    nativeRequested = true;
    return true;
  } catch {
    return false;
  }
}

const surface = setupAnyKeySurface(root, {
  requestHostFullscreen,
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
  if (host.isVersionAtLeast?.('7.7') !== false) host.disableVerticalSwipes?.();
  const syncInsets = () => {
    for (const edge of ['top', 'right', 'bottom', 'left']) {
      const inset = Math.max(0, host.safeAreaInset?.[edge] ?? 0, host.contentSafeAreaInset?.[edge] ?? 0);
      if (Number.isFinite(inset)) root.style.setProperty(`--anykey-inset-${edge}`, `${inset}px`);
    }
  };
  for (const name of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged']) host.onEvent?.(name, syncInsets);
  host.onEvent?.('fullscreenFailed', () => {
    nativeRequested = false;
    host.expand?.();
  });
  syncInsets();
  if (!blocked) requestHostFullscreen();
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
new ResizeObserver(fitCanvas).observe(canvas);
touchProfile.addEventListener('change', fitCanvas);
fitCanvas();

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
  } else if (launched && !controls.hidden) {
    send('wake', true);
  }
});
window.addEventListener('blur', () => { if (launched) showPause(true); });
window.addEventListener('focus', clear);
window.addEventListener('pagehide', () => {
  inactive = true;
  updatePause();
});
window.addEventListener('pageshow', () => {
  inactive = document.hidden;
  updatePause();
});
document.addEventListener('visibilitychange', () => {
  inactive = document.hidden;
  updatePause();
});

canvas.addEventListener('pointerdown', event => {
  if (controls.hidden || dragging || event.button > 0) return;
  dragging = {id: event.pointerId, x: event.clientX, y: event.clientY};
  canvas.setPointerCapture(event.pointerId);
  canvas.focus({preventScroll: true});
  send('wake', true);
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
