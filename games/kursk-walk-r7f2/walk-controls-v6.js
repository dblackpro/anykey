import {mountAnyKeyController, setupAnyKeySurface} from './anykey-controller-v1.1.0.js';
import {createFoley} from './foley/foley.js';
import {mountMinimap} from './walk-minimap-v5.js';

const root = document.getElementById('walk');
const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const controls = document.getElementById('controls');
const rotate = document.getElementById('rotate');
const menu = document.getElementById('pause-screen');
const resume = document.getElementById('resume');
const quality = document.getElementById('quality');
const map = document.getElementById('minimap');
const held = new Set();
const physical = new Set();
const movementKeys = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const notice = document.getElementById('walk-notice');
const noticeText = {
  edge: 'Граница прогулки. Можно повернуть или вернуться.',
  loading: 'Загрузка соседнего участка',
  low_ceiling: 'Мало места над головой. Вы встанете, когда выйдете из-под препятствия.',
};
const snow = createFoley({maxVoices: 2});
const params = new URLSearchParams(location.search);
const diagnostics = params.has('walk-diagnostics');
const minimap = mountMinimap(map, {diagnostics});
const coarseScreen = matchMedia('(pointer: coarse)');
const directions = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
  'up-left': [-1, -1], 'up-right': [1, -1], 'down-left': [-1, 1], 'down-right': [1, 1],
};
const snowTypes = ['packed', 'powder', 'deep'];
const metalTypes = ['roof_metal', 'takeoff_metal', 'land_soft_metal', 'land_heavy_metal'];
const audioEvents = snowTypes.flatMap(type => [
  `snow_${type}`, `takeoff_${type}`, `land_soft_${type}`, `land_heavy_${type}`,
]).concat(metalTypes);

let drag = null;
let dx = 0;
let dy = 0;
let jump = false;
let crouch = false;
let inspect = false;
let wave = false;
let blocked = true;
let paused = false;
let started = false;
let ready = false;
let displayGesture = false;
let host;
let nativeRequested = false;
let nativeFailed = false;
let sounds = 0;
let audioPreparation;

try {
  const saved = localStorage.getItem('kursk-walk-quality');
  if (['auto', 'economy', 'full'].includes(saved)) quality.value = saved;
} catch { /* The host may not permit storage. */ }
quality.addEventListener('change', () => {
  try { localStorage.setItem('kursk-walk-quality', quality.value); }
  catch { /* Apply the choice for this session. */ }
});

function mobileProfile() {
  return quality.value === 'economy' || (quality.value === 'auto' &&
    (coarseScreen.matches || (navigator.maxTouchPoints > 0 && Math.max(screen.width, screen.height) <= 1440)
      || /iPhone|iPad|Android/i.test(navigator.userAgent)));
}

function unlockSnow() {
  const activation = navigator.userActivation;
  if (activation && !activation.isActive) return;
  const unlocking = snow.unlock();
  if (audioPreparation) {
    unlocking.catch(() => {});
    return;
  }
  audioPreparation = unlocking.then(async unlocked => {
    if (!unlocked) return;
    await snow.prepare(audioEvents);
    if (diagnostics) chanceWalk.audioReady = true;
  }).catch(error => {
    if (diagnostics) chanceWalk.audioError = String(error);
    audioPreparation = undefined;
  });
}

function snowType(softness) {
  return snowTypes[softness < 0.39 ? 0 : softness < 0.79 ? 1 : 2];
}

function playContact(event) {
  if (!paused && !blocked && !document.hidden && snow.play(event)) {
    sounds++;
    return true;
  }
  return false;
}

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
    D: 'Треугольник — прыжок', A: 'Крестик — присесть или встать',
    C: 'Квадрат — перчатка', B: 'Круг — помахать рукой',
  },
  onInput(key, pressed) {
    if (!pressed || blocked || paused || !ready || document.hidden) {
      held.delete(key);
      return;
    }
    if (directions[key]) held.add(key);
    if (key === 'D') jump = true;
    if (key === 'A') crouch = true;
  },
  onTap(key) {
    if (blocked || paused || !ready || document.hidden) return;
    if (key === 'C') inspect = true;
    if (key === 'B') wave = true;
  },
  onPause: () => setPaused(true),
});

function clearInput() {
  const oldDrag = drag;
  drag = null;
  if (oldDrag && canvas.hasPointerCapture(oldDrag.id)) canvas.releasePointerCapture(oldDrag.id);
  controller.clear();
  dx = dy = 0;
  jump = crouch = inspect = wave = false;
  held.clear();
  physical.clear();
  snow.stopAll();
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
  if (blocked || paused || !ready || document.hidden || event.button !== 0) return;
  if (drag && (drag.id === event.pointerId || !canvas.hasPointerCapture(drag.id) || event.isPrimary)) clearInput();
  if (drag) return;
  try { canvas.setPointerCapture(event.pointerId); }
  catch { return; }
  drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  dx += drag.x - event.clientX;
  dy += drag.y - event.clientY;
  drag.x = event.clientX;
  drag.y = event.clientY;
});
canvas.addEventListener('pointerup', event => { if (drag?.id === event.pointerId) drag = null; });
canvas.addEventListener('lostpointercapture', event => { if (drag?.id === event.pointerId) clearInput(); });
for (const name of ['pointercancel', 'touchcancel', 'blur', 'focus', 'pageshow', 'pagehide']) {
  if (name === 'focus') window.addEventListener(name, clearInput);
  else window.addEventListener(name, clearInput, {capture: true});
}
document.addEventListener('visibilitychange', clearInput);
window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && ready && !blocked) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) setPaused(!paused);
  } else if (paused || blocked) {
    if (!menu.contains(event.target) || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
      event.stopImmediatePropagation();
    }
  } else if (ready && !menu.contains(event.target) && movementKeys[event.code]) {
    event.preventDefault();
    if (!event.repeat) physical.add(event.code);
  } else if (event.target === canvas && ['Space', 'KeyC', 'KeyV', 'KeyB'].includes(event.code)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'Space') jump = true;
    if (event.code === 'KeyC') crouch = true;
    if (event.code === 'KeyV') inspect = true;
    if (event.code === 'KeyB') wave = true;
  }
}, true);
window.addEventListener('keyup', event => physical.delete(event.code), true);

function syncDisplay() {
  rotate.hidden = !blocked;
  canvas.hidden = blocked;
  status.hidden = blocked || ready;
  controls.hidden = blocked || !ready || paused;
  map.hidden = blocked || !ready || paused;
  if (!map.hidden) minimap.draw();
  menu.hidden = blocked || !paused;
}

window.chanceWalk = {
  diagnostics,
  weatherProbe: diagnostics && params.has('weather-probe'),
  reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  ready() {
    ready = true;
    document.body.dataset.ready = 'true';
    syncDisplay();
  },
  readControls() {
    const input = {x: 0, y: 0, dx: 0, dy: 0, jump: false, crouch: false, inspect: false, wave: false,
      mobile: mobileProfile(), blocked: blocked || paused || document.hidden};
    if (input.blocked) return input;
    for (const key of new Set([...held, ...Array.from(physical, code => movementKeys[code])])) {
      input.x += directions[key][0];
      input.y += directions[key][1];
    }
    Object.assign(input, {dx, dy, jump, crouch, inspect, wave});
    dx = dy = 0;
    jump = crouch = inspect = wave = false;
    return input;
  },
  walkNotice(kind) {
    notice.textContent = noticeText[kind] ?? '';
    notice.hidden = !notice.textContent;
  },
  recoverInput() {
    clearInput();
  },
  reportMotion(x, z, limit, standPending, steps, recoveries, contacts) {
    this.motion = {x, z, limit, standPending, steps, recoveries, contacts};
  },
  snowStep(_quiet, softness) {
    playContact(`snow_${snowType(softness)}`);
  },
  groundContact(event, surface, amount, softness) {
    const type = surface === 'metal' ? 'metal' : snowType(softness);
    const names = {takeoff: `takeoff_${type}`, jump_land: `land_soft_${type}`, drop_land: `land_heavy_${type}`, step: 'roof_metal'};
    const played = (event !== 'step' || surface === 'metal') && playContact(names[event]);
    if (diagnostics) this.lastContact = {event, surface, amount, played};
  },
  mapPose(x, z, vx, vz, yaw) { minimap.update(x, z, vx, vz, yaw); },
  reportPose(x, z, yaw, pitch, y, eye, low, prints) {
    this.pose = {x, y, z, yaw, pitch, eye, low, prints, sounds};
  },
  reportWeather(clock, coverage, oldest, visible, wind) {
    this.weather = {clock, coverage, oldest, visible, wind};
  },
  reportMetrics(live, peak, transitions, loadUsec, particles, scale, width, height, draws, objects, floor, glove, softness) {
    this.metrics = {live, peak, transitions, loadUsec, particles, scale, width, height, draws, objects, floor, glove, softness};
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
    mainPack: 'walk-v6.pck', fileSizes: {'index.wasm': 37686550, 'walk-v6.pck': 20429336},
    focusCanvas: true, gdextensionLibs: [], godotPoolSize: 4,
  };
  new Engine(config).startGame({onProgress(received, total) {
    if (total > 0) statusText.textContent = `Загрузка ${Math.floor(received / total * 100)} %`;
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
  unlockSnow();
  if (!displayGesture) {
    displayGesture = true;
    surface.requestDisplay();
  }
}

root.addEventListener('pointerup', activate, {capture: true, passive: true});
root.addEventListener('touchend', event => { if (event.isTrusted) unlockSnow(); }, {capture: true, passive: true});
root.addEventListener('keydown', activate, {capture: true});
