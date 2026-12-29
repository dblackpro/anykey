import {mountAnyKeyController, setupAnyKeySurface} from './anykey-controller-v1.1.0.js';
import {createSnowNoise} from './snow-noise.js';

const root = document.getElementById('walk');
const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const controls = document.getElementById('controls');
const rotate = document.getElementById('rotate');
const menu = document.getElementById('pause-screen');
const resume = document.getElementById('resume');
const held = new Set();
const snow = createSnowNoise();
const directions = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
  'up-left': [-1, -1], 'up-right': [1, -1], 'down-left': [-1, 1], 'down-right': [1, 1],
};

let drag = null;
let dx = 0;
let dy = 0;
let jump = false;
let crouch = false;
let blocked = true;
let paused = false;
let started = false;
let ready = false;
let displayGesture = false;
let host;
let nativeRequested = false;
let nativeFailed = false;

function updateHostInsets() {
  for (const edge of ['top', 'right', 'bottom', 'left']) {
    const inset = Math.max(host.safeAreaInset?.[edge] ?? 0, host.contentSafeAreaInset?.[edge] ?? 0);
    root.style.setProperty(`--anykey-inset-${edge}`, `${inset}px`);
  }
}

function requestNativeFullscreen() {
  if (!host || nativeFailed || !host.requestFullscreen) return false;
  if (host.isVersionAtLeast && !host.isVersionAtLeast('8.0')) return false;
  if (host.isFullscreen || nativeRequested) return true;
  try {
    const request = host.requestFullscreen();
    request?.catch?.(() => { nativeFailed = true; host.expand?.(); });
    nativeRequested = true;
    return true;
  } catch {
    nativeFailed = true;
    return false;
  }
}

function connectHost(app) {
  if (!app || host) return;
  host = app;
  host.ready?.();
  host.expand?.();
  if (!host.isVersionAtLeast || host.isVersionAtLeast('7.7')) host.disableVerticalSwipes?.();
  for (const event of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged']) {
    host.onEvent?.(event, updateHostInsets);
  }
  host.onEvent?.('fullscreenFailed', () => { nativeFailed = true; host.expand?.(); });
  updateHostInsets();
  requestNativeFullscreen();
}

const platform = new URLSearchParams(location.hash.slice(1));
if (platform.get('anykeyHost') === 'max') {
  if (window.WebApp) connectHost(window.WebApp);
  else addSdk('https://st.max.ru/js/max-web-app.js', () => connectHost(window.WebApp));
} else if (window.Telegram?.WebApp?.platform && window.Telegram.WebApp.platform !== 'unknown') {
  connectHost(window.Telegram.WebApp);
} else if (platform.has('tgWebAppPlatform') && platform.has('tgWebAppVersion')) {
  addSdk('https://telegram.org/js/telegram-web-app.js', () => connectHost(window.Telegram?.WebApp));
}

function addSdk(src, connect) {
  const sdk = document.createElement('script');
  sdk.src = src;
  sdk.addEventListener('load', connect, {once: true});
  document.head.append(sdk);
}

const controller = mountAnyKeyController(controls, {
  labels: {
    up: 'Вперёд', down: 'Назад', left: 'Шаг влево', right: 'Шаг вправо',
    'up-left': 'Вперёд и влево', 'up-right': 'Вперёд и вправо',
    'down-left': 'Назад и влево', 'down-right': 'Назад и вправо',
    D: 'Треугольник — прыжок', A: 'Крестик — присесть или встать', C: 'Квадрат', B: 'Круг',
  },
  onInput(key, pressed) {
    if (!pressed || blocked || paused) {
      held.delete(key);
      return;
    }
    if (directions[key]) held.add(key);
    if (key === 'D') jump = true;
    if (key === 'A') crouch = !crouch;
  },
  onPause: () => setPaused(true),
});

function clearInput() {
  controller.clear();
  if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
  drag = null;
  dx = dy = 0;
  jump = crouch = false;
  held.clear();
  snow.stop();
}

function setPaused(value) {
  if (blocked || !ready || paused === value) return;
  paused = value;
  clearInput();
  syncDisplay();
  if (paused) {
    document.getElementById('licenses').open = false;
    resume.focus({preventScroll: true});
  } else canvas.focus({preventScroll: true});
}

resume.addEventListener('click', () => setPaused(false));

canvas.addEventListener('pointerdown', event => {
  if (blocked || paused || !ready || event.button !== 0 || drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  dx += drag.x - event.clientX;
  dy += drag.y - event.clientY;
  drag.x = event.clientX;
  drag.y = event.clientY;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => { if (drag?.id === event.pointerId) drag = null; });
}
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && ready && !blocked) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) setPaused(!paused);
  } else if (paused || blocked) {
    if (!menu.contains(event.target) || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
      event.stopImmediatePropagation();
    }
  } else if (event.target === canvas && ['Space', 'KeyC'].includes(event.code)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'Space') jump = true;
    else crouch = !crouch;
  }
}, true);

function syncDisplay() {
  rotate.hidden = !blocked;
  canvas.hidden = blocked;
  status.hidden = blocked || ready;
  controls.hidden = blocked || !ready || paused;
  menu.hidden = blocked || !paused;
}

window.chanceWalk = {
  diagnostics: new URLSearchParams(location.search).has('walk-diagnostics'),
  weatherProbe: new URLSearchParams(location.search).has('walk-diagnostics') && new URLSearchParams(location.search).has('weather-probe'),
  reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  ready() {
    ready = true;
    document.body.dataset.ready = 'true';
    syncDisplay();
  },
  readControls() {
    const input = {x: 0, y: 0, dx: 0, dy: 0, jump: false, crouch: false, blocked: blocked || paused || document.hidden};
    if (input.blocked) return input;
    for (const key of held) {
      input.x += directions[key][0];
      input.y += directions[key][1];
    }
    Object.assign(input, {dx, dy, jump, crouch});
    dx = dy = 0;
    jump = crouch = false;
    return input;
  },
  snowStep(quiet) { if (!paused && !blocked) snow.step(quiet); },
  reportPose(x, z, yaw, pitch, y, eye, low, prints) {
    this.pose = {x, y, z, yaw, pitch, eye, low, prints, sounds: snow.played};
  },
  reportWeather(clock, coverage, oldest, visible, wind) {
    this.weather = {clock, coverage, oldest, visible, wind};
  },
};

function start() {
  if (started) return;
  started = true;
  if (Engine.getMissingFeatures({threads: false}).length) {
    statusText.textContent = 'Для прогулки нужен браузер с WebGL 2.';
    return;
  }
  const config = {
    canvas, args: [], canvasResizePolicy: 2, emscriptenPoolSize: 8,
    ensureCrossOriginIsolationHeaders: true, executable: 'index', experimentalVK: false,
    mainPack: 'walk-v4.pck', fileSizes: {'index.wasm': 37686550},
    focusCanvas: true, gdextensionLibs: [], godotPoolSize: 4,
  };
  new Engine(config).startGame({onProgress(received, total) {
    if (total > 0) statusText.textContent = `Загружаем прогулку… ${Math.floor(received / total * 100)} %`;
  }}).catch(error => {
    console.error(error);
    statusText.textContent = 'Не удалось загрузить сцену. Обновите страницу для повторной попытки.';
  });
}

const surface = setupAnyKeySurface(root, {
  onBlocked(value) {
    blocked = value;
    clearInput();
    if (blocked) canvas.blur();
    syncDisplay();
    if (!blocked) start();
  },
  requestHostFullscreen: requestNativeFullscreen,
});

function activate(event) {
  if (!event.isTrusted) return;
  snow.unlock();
  if (!displayGesture) {
    displayGesture = true;
    surface.requestDisplay();
  }
}

root.addEventListener('pointerup', activate, {capture: true, passive: true});
root.addEventListener('pointerdown', event => { if (event.isTrusted) snow.unlock(); }, {capture: true, passive: true});
root.addEventListener('keydown', activate, {capture: true});
