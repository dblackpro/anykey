import { mountAnyKeyController, setupAnyKeySurface } from './anykey-controller-v1.1.0.js';
import { mountMinimap } from './city-map-v3.js';
import { createFoley } from './foley/foley-v2.js';
import { createEpisodeAudio } from './episode/audio.js';
import { registerAstraSteps, stepEvent } from './footsteps-v1.js';
import { createWindAmbience } from './wind-ambience-v1.js';

const game = document.querySelector('#game');
const canvas = document.querySelector('#canvas');
const controls = document.querySelector('#controller');
const runControl = document.querySelector('#run-control');
const runButton = runControl.firstElementChild;
const loading = document.querySelector('#loading');
const rotate = document.querySelector('#rotate');
const audioToggle = document.querySelector('#audio-toggle');
const inventoryExit = document.querySelector('#inventory-exit');
const pauseScreen = document.querySelector('#pause-screen');
const cameraMotion = document.querySelector('#camera-motion');
const map = document.querySelector('#minimap');
const minimap = mountMinimap(map);
const foley = createFoley();
const audio = createEpisodeAudio(foley);
const wind = createWindAmbience(foley);
const mobile = navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches;
const held = new Set();
const taps = new Set();
let phase = 'loading';
let look = null;
let dx = 0;
let dy = 0;
let running = false;
let blocked = false;
let booted = false;
let displayRequested = false;
let soundReady = false;
let muted = false;

try {
  muted = localStorage.getItem('chance-go:muted') === 'true';
  cameraMotion.checked = localStorage.getItem('chance-go:camera-motion') !== 'false';
} catch { /* Optional storage. */ }

function audioState() {
  const volume = muted ? 0 : 1;
  foley.setVolumes({master: volume, music: .45, weather: .65, interface: .8});
  audio.update({
    mode: game.dataset.outside === 'true' ? 'walk' : 'module',
    profile: phase === 'profile', chooser: false,
    paused: phase === 'pause' || phase === 'inventory' || blocked || document.hidden,
    settings: {volumeMaster: volume, volumeMusic: .45, volumeWeather: .65, volumeInterface: .8, volumeBreath: .65, music:true, wind:true},
  });
  updateWind();
}

function updateWind() {
  const active = phase === 'outside' && !document.hidden && !blocked && !muted;
  wind.update(active ? 'open' : undefined, .72);
}

const controller = mountAnyKeyController(controls, {
  labels: {A: 'Присесть', B: 'Действие', C: 'Рюкзак', D: 'Прыжок'},
  onInput(key, down) {
    if (down) {
      held.add(key);
      if (key === 'B' || key === 'C') taps.add(key);
    } else held.delete(key);
  },
  onPause() { if (phase === 'capsule' || phase === 'outside') taps.add('pause'); },
});
controls.querySelector('.anykey-pause button').addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  event.preventDefault();
  taps.add('pause');
});

function clearInput() {
  controller.clear();
  held.clear();
  taps.clear();
  if (look && canvas.hasPointerCapture(look.id)) canvas.releasePointerCapture(look.id);
  look = null;
  dx = dy = 0;
  running = false;
  runButton.setAttribute('aria-pressed', 'false');
}

function refresh() {
  const active = booted && !blocked && (phase === 'capsule' || phase === 'outside');
  controls.hidden = !active;
  runControl.hidden = !active || !mobile;
  map.hidden = !active || game.dataset.outside !== 'true';
  pauseScreen.hidden = blocked || phase !== 'pause';
  inventoryExit.hidden = blocked || phase !== 'inventory';
  audioToggle.textContent = muted ? 'Звук выключен' : 'Звук включён';
  audioToggle.setAttribute('aria-pressed', String(muted));
  rotate.hidden = !blocked;
  audioState();
}

const surface = setupAnyKeySurface(game, {
  onBlocked(value) { blocked = value; clearInput(); refresh(); },
  requestHostFullscreen() {
    const telegram = window.Telegram?.WebApp;
    if (!telegram?.isVersionAtLeast?.('8.0') || typeof telegram.requestFullscreen !== 'function') return false;
    telegram.requestFullscreen();
    return true;
  },
});

window.chanceGo = {
  mobile,
  inspect: new URLSearchParams(location.search).has('local-check') && location.hostname === '127.0.0.1',
  blockBase: new URL('blocks/', location.href).href,
  testLayout(value) { if (this.inspect) window.chanceGoLayout = JSON.parse(value); },
  showMap(x, z, vx, vz, yaw) { minimap.update(x, z, vx, vz, yaw); updateWind(); },
  sound(kind) { audio.cue(kind); },
  snowStep(softness, speed) {
    if (soundReady && !blocked && !document.hidden && phase === 'outside') foley.play(stepEvent(softness, speed, true), {channel:'steps'});
  },
  setState(next, canUse, stocked, outside) {
    game.dataset.state = next;
    game.dataset.action = String(canUse);
    game.dataset.stocked = String(stocked);
    game.dataset.outside = String(outside);
    if (phase === next) return;
    clearInput();
    phase = next;
    booted = true;
    loading.hidden = true;
    refresh();
  },
  takeInput() {
    if (blocked || document.hidden) { clearInput(); return '{"background":true}'; }
    const any = (...keys) => keys.some(key => held.has(key));
    const input = {
      dx, dy,
      forward: any('up', 'up-left', 'up-right'), back: any('down', 'down-left', 'down-right'),
      left: any('left', 'up-left', 'down-left'), right: any('right', 'up-right', 'down-right'),
      sprint: running, crouch: any('A'), jump: any('D'),
      use: taps.has('B'), inventory: taps.has('C'), pause: taps.has('pause'),
      resume: taps.has('resume'), cameraMotion: cameraMotion.checked,
    };
    dx = dy = 0;
    taps.clear();
    return JSON.stringify(input);
  },
};

runButton.addEventListener('click', () => {
  running = !running;
  runButton.setAttribute('aria-pressed', String(running));
  canvas.focus({preventScroll: true});
});

audioToggle.addEventListener('click', () => {
  muted = !muted;
  try { localStorage.setItem('chance-go:muted', String(muted)); } catch { /* Optional storage. */ }
  refresh();
});
inventoryExit.addEventListener('click', () => taps.add('C'));
document.querySelector('#resume').addEventListener('click', () => taps.add('resume'));
cameraMotion.addEventListener('change', () => {
  try { localStorage.setItem('chance-go:camera-motion', String(cameraMotion.checked)); } catch { /* Optional storage. */ }
});

game.addEventListener('pointerdown', () => {
  if (!soundReady) {
    void foley.unlock().then(() => registerAstraSteps(foley)).then(() => { soundReady = true; audio.unlock(); wind.unlock(); }).catch(() => {});
  } else {
    void foley.unlock().then(() => { audio.unlock(); wind.unlock(); });
  }
}, {capture: true});

game.addEventListener('pointerup', () => {
  if (mobile && !displayRequested) {
    displayRequested = true;
    void surface.requestDisplay();
  }
});

canvas.addEventListener('pointerdown', event => {
  if (look || event.button !== 0 || blocked || (phase !== 'capsule' && phase !== 'outside')) return;
  look = {id: event.pointerId, x: event.clientX, y: event.clientY};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (look?.id !== event.pointerId) return;
  dx += event.clientX - look.x;
  dy += event.clientY - look.y;
  look.x = event.clientX;
  look.y = event.clientY;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, event => { if (look?.id === event.pointerId) look = null; });
}
for (const name of ['blur', 'focus', 'pageshow', 'pagehide']) window.addEventListener(name, clearInput);
document.addEventListener('visibilitychange', clearInput);
document.addEventListener('visibilitychange', audioState);

function resize() {
  const ratio = mobile ? 1 : Math.min(devicePixelRatio, 1.25);
  canvas.width = Math.round(game.clientWidth * ratio);
  canvas.height = Math.round(game.clientHeight * ratio);
}
resize();
new ResizeObserver(resize).observe(game);
const engine = new Engine({...window.chanceGoConfig, canvas, canvasResizePolicy: 0});
engine.startGame({onProgress(current, total) {
  loading.textContent = total > 0 && current < total ? `Загрузка ${Math.round(100 * current / total)}%` : 'Загрузка';
}}).catch(error => {
  console.error(error);
  loading.textContent = 'Не удалось запустить игру. Обновите страницу для повторной попытки.';
});
