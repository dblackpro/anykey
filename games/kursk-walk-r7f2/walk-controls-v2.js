import {mountAnyKeyController, setupAnyKeySurface} from './anykey-controller-v1.0.0.js';

const root = document.getElementById('walk');
const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const controls = document.getElementById('controls');
const tools = document.getElementById('tools');
const rotate = document.getElementById('rotate');
const held = new Set();
const directions = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
  'up-left': [-1, -1], 'up-right': [1, -1], 'down-left': [-1, 1], 'down-right': [1, 1],
};

let drag = null;
let dx = 0;
let dy = 0;
let lastRead = 0;
let blocked = true;
let started = false;
let ready = false;
let telegram;

function updateHostInsets() {
  for (const edge of ['top', 'right', 'bottom', 'left']) {
    const inset = Math.max(telegram.safeAreaInset?.[edge] ?? 0, telegram.contentSafeAreaInset?.[edge] ?? 0);
    root.style.setProperty(`--anykey-inset-${edge}`, `${inset}px`);
  }
}

function connectTelegram() {
  const app = window.Telegram?.WebApp;
  if (!app || telegram || !app.platform || app.platform === 'unknown') return;
  telegram = app;
  telegram.ready();
  telegram.expand();
  if (telegram.isVersionAtLeast('7.7')) telegram.disableVerticalSwipes?.();
  if (telegram.isVersionAtLeast('8.0')) {
    for (const event of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged']) {
      telegram.onEvent?.(event, updateHostInsets);
    }
    updateHostInsets();
  }
}

const platform = new URLSearchParams(location.hash.slice(1));
if (window.Telegram?.WebApp) connectTelegram();
else if (platform.has('tgWebAppPlatform') && platform.has('tgWebAppVersion')) {
  const sdk = document.createElement('script');
  sdk.src = 'https://telegram.org/js/telegram-web-app.js';
  sdk.addEventListener('load', connectTelegram, {once: true});
  document.head.append(sdk);
}

const controller = mountAnyKeyController(controls, {
  labels: {
    up: 'Вперёд', down: 'Назад', left: 'Шаг влево', right: 'Шаг вправо',
    'up-left': 'Вперёд и влево', 'up-right': 'Вперёд и вправо',
    'down-left': 'Назад и влево', 'down-right': 'Назад и вправо',
    D: 'D — взгляд вверх', A: 'A — взгляд вниз', C: 'C — взгляд влево', B: 'B — взгляд вправо',
  },
  onInput(key, pressed) {
    if (pressed && !blocked) held.add(key);
    else held.delete(key);
  },
});

function clearInput() {
  controller.clear();
  if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
  drag = null;
  dx = dy = 0;
  lastRead = 0;
  held.clear();
}

canvas.addEventListener('pointerdown', event => {
  if (blocked || !ready || event.button !== 0 || drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  // Godot's look vector is the view movement. Dragging pulls the scene with the pointer.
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
  if (blocked && !(event.target.id === 'rotate-fullscreen' && ['Enter', ' '].includes(event.key))) {
    event.stopImmediatePropagation();
  }
  if (event.target === canvas && event.code === 'Space') {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);

function syncDisplay() {
  rotate.hidden = !blocked;
  canvas.hidden = blocked;
  status.hidden = blocked || ready;
  controls.hidden = tools.hidden = blocked || !ready;
}

window.chanceWalk = {
  diagnostics: new URLSearchParams(location.search).has('walk-diagnostics'),
  ready() {
    ready = true;
    document.body.dataset.ready = 'true';
    syncDisplay();
  },
  readControls() {
    const now = performance.now();
    const elapsed = lastRead ? Math.min((now - lastRead) / 1000, 0.05) : 1 / 60;
    lastRead = now;
    const input = {x: 0, y: 0, turn: 0, dx: 0, dy: 0, reset: false};
    if (blocked) return input;
    for (const key of held) {
      const direction = directions[key];
      if (!direction) continue;
      input.x += direction[0];
      input.y += direction[1];
    }
    input.turn = Number(held.has('B')) - Number(held.has('C'));
    input.dx = dx;
    input.dy = dy + (Number(held.has('A')) - Number(held.has('D'))) * elapsed * 580;
    dx = dy = 0;
    return input;
  },
  reportPose(x, z, yaw, pitch) { this.pose = {x, z, yaw, pitch}; },
};

function start() {
  if (started) return;
  started = true;
  const missing = Engine.getMissingFeatures({threads: false});
  if (missing.length) {
    statusText.textContent = 'Для прогулки нужен браузер с WebGL 2.';
    return;
  }
  const config = {
    canvas, args: [], canvasResizePolicy: 2, emscriptenPoolSize: 8,
    ensureCrossOriginIsolationHeaders: true, executable: 'index', experimentalVK: false,
    fileSizes: {'index.pck': 19638748, 'index.wasm': 37686550},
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
  requestHostFullscreen() {
    if (!telegram) return false;
    if (telegram.isVersionAtLeast('8.0') && telegram.requestFullscreen) {
      if (!telegram.isFullscreen) telegram.requestFullscreen();
    } else telegram.expand();
    return true;
  },
});

for (const id of ['fullscreen', 'rotate-fullscreen']) {
  document.getElementById(id).addEventListener('click', () => surface.requestDisplay());
}
