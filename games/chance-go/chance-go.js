import { mountAnyKeyController, setupAnyKeySurface } from './anykey-controller-v1.1.0.js';
import { mountMinimap } from './chance-map.js';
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
const effortRegions = {
  effort_first: [[0, .210], [.210, .220], [.430, .215]],
  effort_second: [[.645, .265], [.910, .285], [1.195, .260]],
};
const audio = createEpisodeAudio(foley);
const wind = createWindAmbience(foley);
const tools = document.querySelector('#walk-tools');
const packButton = document.querySelector('#pack-button');
const mapButton = document.querySelector('#map-button');
const mapScreen = document.querySelector('#map-screen');
const visitButton = document.querySelector('#visit-button');
let visitEnabled = true;
const entryScreen = document.querySelector('#entry-screen');
const stamina = document.querySelector('#stamina');
const packFill = document.querySelector('#pack-fill');
const fpsLimit = document.querySelector('#fps-limit');
const touchControls = document.querySelector('#touch-controls');
const touchControlsPreference = 'chance-go:touch-controls-v2';
const selection = document.querySelector('#selected-item');
const cameraTool = document.querySelector('#enduro-camera-tool');
const cameraButton = document.querySelector('#enduro-camera');
let riding = false;
const rideKeys = new Set();
const settingIds = ['mix-master', 'mix-steps', 'mix-music', 'mix-weather', 'mix-enduro', 'prints-visible', 'print-opacity'];
const settings = Object.fromEntries(settingIds.map(id => [id, document.getElementById(id)]));
const setting = id => Number(settings[id].value);
let entry = '';
let mapOpen = false;
let selectionTimer;
let pad = {};
const coarsePointer = matchMedia('(pointer:coarse)');
const mobile = navigator.maxTouchPoints > 0 && coarsePointer.matches;
fpsLimit.value = mobile ? '30' : '60';
const held = new Set();
const walkKeys = new Set();
const walkBindings = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyC', 'Space']);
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
let soundPreparation;
let metalPreparation;
let metalReady = false;
let effortPreparation;
let muted = false;

try {
  muted = localStorage.getItem('chance-go:muted') === 'true';
  cameraMotion.checked = localStorage.getItem('chance-go:camera-motion') !== 'false';
  const savedLimit = localStorage.getItem('chance-go:fps-limit');
  if (['30','45','60'].includes(savedLimit)) fpsLimit.value = savedLimit;
  // The earlier setting could hide the controller as soon as the game opened on desktop.
  const savedTouch = localStorage.getItem(touchControlsPreference);
  if (['auto','on','off'].includes(savedTouch)) touchControls.value = savedTouch;
} catch { /* Optional storage. */ }

for (const [id, control] of Object.entries(settings)) {
  try {
    const saved = localStorage.getItem('chance-go:' + id);
    if (saved !== null) {
      if (control.type === 'checkbox') control.checked = saved === 'true';
      else control.value = saved;
    }
  } catch { /* Optional storage. */ }
  control.addEventListener('input', () => {
    try { localStorage.setItem('chance-go:' + id, control.type === 'checkbox' ? String(control.checked) : control.value); } catch { /* Optional storage. */ }
    audioState();
  });
}

for (const slider of pauseScreen.querySelectorAll('input[type="range"]')) {
  const output = document.createElement('output');
  output.htmlFor.add(slider.id);
  slider.after(output);
  const showPercentage = () => {
    const min = Number(slider.min || 0);
    const max = Number(slider.max || 100);
    const value = max > min ? Math.round((slider.valueAsNumber - min) * 100 / (max - min)) : 0;
    output.value = `${Math.max(0, Math.min(100, value))}%`;
  };
  slider.addEventListener('input', showPercentage);
  showPercentage();
}

function audioState() {
  const volume = muted ? 0 : setting('mix-master');
  foley.setVolumes({master: volume, steps: setting('mix-steps'), music: setting('mix-music'), weather: setting('mix-weather'), interface: .8});
  audio.update({
    mode: game.dataset.outside === 'true' ? 'walk' : 'module',
    profile: phase === 'profile', chooser: false,
    paused: phase === 'pause' || phase === 'inventory' || mapOpen || blocked || document.hidden,
    settings: {volumeMaster: volume, volumeMusic: setting('mix-music'), volumeWeather: setting('mix-weather'), volumeInterface: .8, volumeBreath: .65, music:true, wind:true},
  });
  if (phase !== 'outside' || mapOpen || blocked || document.hidden || muted) {
    foley.stopAll('effort');
    foley.stopAll('metal-contact');
  }
  updateWind();
}

function updateWind() {
  const active = phase === 'outside' && !mapOpen && !document.hidden && !blocked && !muted && setting('mix-master') > 0 && setting('mix-weather') > 0;
  wind.update(active ? 'open' : undefined, .72);
}

const controller = mountAnyKeyController(controls, {
  onPause() { taps.add('pause'); },
  labels: {A: 'Присесть', B: 'Действие', C: 'Сменить предмет', D: 'Прыжок'},
  onInput(key, down) {
    if (down) {
      held.add(key);
      if (key === 'A' || key === 'B' || key === 'C') taps.add(key);
    } else held.delete(key);
  },
});

const upControl = controls.querySelector('[data-anykey="up"]');
const runAnchor = new ResizeObserver(() => {
  const pad = upControl.getBoundingClientRect();
  if (!pad.height || tools.hidden) return;
  const top = pad.top - tools.getBoundingClientRect().top - runButton.offsetHeight - 8;
  runControl.style.setProperty('--run-top', `${Math.floor(top)}px`);
});
runAnchor.observe(upControl);
runAnchor.observe(tools);

function releaseLook() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (look && canvas.hasPointerCapture(look.id)) canvas.releasePointerCapture(look.id);
  look = null;
  dx = dy = 0;
}

function clearInput() {
  rideKeys.clear();
  walkKeys.clear();
  controller.clear();
  held.clear();
  taps.clear();
  releaseLook();
  running = false;
  runButton.setAttribute('aria-pressed', 'false');
}

function refresh() {
  const active = booted && !blocked && (phase === 'capsule' || phase === 'outside');
  const touchPad = touchControls.value !== 'off';
  game.dataset.touchControls = String(touchPad);
  if (!active || mapOpen) releaseLook();
  controls.hidden = blocked || mapOpen || (!active && phase !== 'inventory');
  controls.classList.toggle('inventory-mode', phase === 'inventory');
  tools.hidden = blocked || mapOpen || !active;
  mapButton.hidden = riding || !active || mapOpen || game.dataset.outside !== 'true';
  cameraTool.hidden = !riding || !active || mapOpen;
  runControl.hidden = riding;
  map.hidden = mapButton.hidden;
  entryScreen.hidden = blocked || phase !== 'entry';
  mapScreen.hidden = blocked || !mapOpen;
  loading.hidden = phase !== 'loading' && phase !== 'loading-walk';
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
    telegram?.expand?.();
    if (!telegram?.isVersionAtLeast?.('8.0') || typeof telegram.requestFullscreen !== 'function') return false;
    telegram.requestFullscreen();
    return true;
  },
});

function bindTelegram() {
  const app = window.Telegram?.WebApp;
  if (!app || app.platform === 'unknown') return;
  const safeArea = () => {
    for (const edge of ['top', 'right', 'bottom', 'left']) {
      const pixels = (Number(app.safeAreaInset?.[edge]) || 0) + (Number(app.contentSafeAreaInset?.[edge]) || 0);
      game.style.setProperty('--host-' + edge, Math.max(0, pixels) + 'px');
      game.style.setProperty('--anykey-inset-' + edge, Math.max(0, pixels) + 'px');
    }
  };
  app.ready?.();
  app.expand?.();
  safeArea();
  for (const name of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged']) app.onEvent?.(name, safeArea);
  if (app.isVersionAtLeast?.('8.0') && typeof app.requestFullscreen === 'function') {
    try { if (!app.isFullscreen) app.requestFullscreen(); } catch { /* Retry on the first gesture. */ }
  }
}
const telegramLaunch = new URLSearchParams(location.hash.slice(1)).has('tgWebAppVersion');
if (window.Telegram?.WebApp) bindTelegram();
else if (telegramLaunch) {
  const sdk = document.createElement('script');
  sdk.src = 'https://telegram.org/js/telegram-web-app.js?60';
  sdk.addEventListener('load', bindTelegram, {once:true});
  document.head.append(sdk);
}

window.chanceGo = {
  mobile,
  inspect: new URLSearchParams(location.search).has('local-check') && location.hostname === '127.0.0.1',
  blockBase: new URL('blocks/', location.href).href,
  townBlockBase(town) {
    const paths = {ivanteevka:'regions/ivanteevka/blocks/', moscow:'regions/moscow/factory-v1/blocks/'};
    return new URL(Object.hasOwn(paths, town) ? paths[town] : 'blocks/', location.href).href;
  },
  showTown(town) { minimap.setTown(town); game.dataset.town = town; },
  testLayout(value) { if (this.inspect) window.chanceGoLayout = JSON.parse(value); },
  showMap(x, z, vx, vz, yaw) { minimap.update(x, z, vx, vz, yaw); updateWind(); },
  sound(kind) {
    if (!Object.hasOwn(effortRegions, kind)) {
      audio.cue(kind);
      return;
    }
    if (phase === 'outside' && !mapOpen && !blocked && !document.hidden) {
      return foley.play(kind, {channel: 'breath', group: 'effort', gain: .85});
    }
    return false;
  },
  stamina(value, maximum, sprinting) {
    stamina.value = maximum > 0 ? value / maximum : 1;
    stamina.hidden = !sprinting;
  },
  packLoad(used, capacity) {
    packFill.value = capacity > 0 ? used / capacity : 0;
    packFill.title = `Заполненность рюкзака · ${used} / ${capacity}`;
  },
  selected(title) {
    selection.textContent = title;
    selection.hidden = false;
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => { selection.hidden = true; }, 1200);
  },
  canVisit(available) {
    visitEnabled = Boolean(available);
    updateVisitButton();
  },
  visitResult(message) {
    if (mapOpen) {
      document.querySelector('#map-status').textContent = message;
      if (!message) closeMap();
    } else document.querySelector('#entry-status').textContent = message;
  },
  snowStep(softness, speed) {
    if (soundReady && !blocked && !document.hidden && phase === 'outside') foley.play(stepEvent(softness, speed, true), {channel:'steps'});
  },
  metalContact(kind) {
    if (!metalReady || blocked || mapOpen || document.hidden || phase !== 'outside') return;
    if (kind === 'metal_step' || kind === 'metal_land') foley.play(kind, {channel:'steps', group:'metal-contact'});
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
  enduro(mounted, camera, action) {
    if (riding !== mounted) {
      riding = mounted;
      clearInput();
      refresh();
    }
    if (mounted) {
      const label = 'Камера · ' + camera;
      cameraButton.title = label;
      cameraButton.setAttribute('aria-label', label);
    }
    game.dataset.rideAction = action;
  },
  takeInput() {
    if (blocked || document.hidden) { clearInput(); return '{"background":true}'; }
    const any = (...keys) => keys.some(key => held.has(key));
    const gamepad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
    const pressed = index => !!gamepad?.buttons[index]?.pressed;
    const edge = index => pressed(index) && !pad[index];
    const inventory = phase === 'inventory';
    const walking = !riding && !mapOpen && (phase === 'outside' || phase === 'capsule');
    const movePad = walking || inventory || mapOpen;
    const key = (...codes) => walking && codes.some(code => walkKeys.has(code));
    const mapDirection = Number(pressed(13) || gamepad?.axes[1] > .45) - Number(pressed(12) || gamepad?.axes[1] < -.45);
    if (mapOpen && mapDirection && mapDirection !== pad.mapDirection) {
      const options = Array.from(mapScreen.querySelectorAll('input[type="radio"]:enabled'));
      const current = options.findIndex(option => option.checked);
      const next = options[current < 0 ? (mapDirection > 0 ? 0 : options.length - 1) : (current + mapDirection + options.length) % options.length];
      if (next) {
        next.checked = true;
        next.focus({preventScroll:true});
        updateVisitButton();
      }
    }
    const visit = !visitButton.disabled && (taps.has('visit') || mapOpen && edge(0));
    const input = {
      dx, dy,
      forward: key('KeyW') || any('up', 'up-left', 'up-right') || movePad && (pressed(12) || gamepad?.axes[1] < -.45),
      back: key('KeyS') || any('down', 'down-left', 'down-right') || movePad && (pressed(13) || gamepad?.axes[1] > .45),
      left: key('KeyA') || any('left', 'up-left', 'down-left') || movePad && (pressed(14) || gamepad?.axes[0] < -.45),
      right: key('KeyD') || any('right', 'up-right', 'down-right') || movePad && (pressed(15) || gamepad?.axes[0] > .45),
      sprint: running || key('ShiftLeft', 'ShiftRight'), crouch: any('A') || key('KeyC'), jump: any('D') || key('Space'),
      use: taps.has('B') || taps.has('ride-use') || inventory && edge(0) || !mapOpen && !inventory && (riding ? edge(2) : edge(1)),
      next: !inventory && !riding && (taps.has('C') || edge(2)),
      cancel: taps.has('A') || inventory && edge(1),
      inventory: taps.has('inventory'), pause: taps.has('pause'),
      entry, mapOpen, visit: visit ? mapScreen.querySelector('input:checked')?.value : undefined,
      prints: settings['prints-visible'].checked, printOpacity: setting('print-opacity'),
      resume: taps.has('resume'), cameraMotion: cameraMotion.checked, fps: Number(fpsLimit.value),
      enduroVolume: setting('mix-enduro'), enduroMaster: muted ? 0 : setting('mix-master'),
    };
    if (riding) {
      const axis = index => Math.abs(gamepad?.axes[index] ?? 0) > .17 ? gamepad.axes[index] : 0;
      const trigger = index => gamepad?.buttons[index]?.value ?? 0;
      input.rideGas = Math.max(Number(input.forward || rideKeys.has('KeyW')), -axis(1), trigger(7));
      input.rideBrake = Math.max(Number(input.back || rideKeys.has('KeyS')), axis(1), trigger(6));
      input.rideSteer = Math.max(Number(input.left || rideKeys.has('KeyA')), -axis(0)) -
        Math.max(Number(input.right || rideKeys.has('KeyD')), axis(0));
      input.rideWeight = Number(input.jump || rideKeys.has('Space') || pressed(0)) -
        Number(input.crouch || rideKeys.has('KeyC') || pressed(1));
      input.rideLateral = Number(rideKeys.has('KeyQ') || pressed(4)) - Number(rideKeys.has('KeyE') || pressed(5));
      input.rideCamera = taps.has('ride-camera') || edge(3);
      input.dx += axis(2) * 7;
      input.dy += axis(3) * 7;
    }
    if (mapOpen && edge(1)) closeMap();
    pad = {0: pressed(0), 1: pressed(1), 2: pressed(2), 3: pressed(3), mapDirection};
    entry = '';
    dx = dy = 0;
    taps.clear();
    return JSON.stringify(input);
  },
};

cameraButton.addEventListener('click', () => taps.add('ride-camera'));
const enduroKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyQ', 'KeyE']);
game.addEventListener('keydown', event => {
  if ((!riding && !game.dataset.rideAction) || phase !== 'outside' || mapOpen || event.target !== canvas) return;
  if (event.code === 'KeyF' && !event.repeat) taps.add('ride-use');
  if (!riding) return;
  if (event.code === 'KeyV' && !event.repeat) taps.add('ride-camera');
  if (enduroKeys.has(event.code)) {
    rideKeys.add(event.code);
    event.preventDefault();
  }
});
window.addEventListener('keyup', event => rideKeys.delete(event.code));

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
inventoryExit.addEventListener('click', () => taps.add('inventory'));
packButton.addEventListener('click', () => taps.add('inventory'));
document.querySelector('#entry-prep').addEventListener('click', () => { entry = 'prep'; });
document.querySelector('#entry-walk').addEventListener('click', () => { entry = 'walk'; });
mapButton.addEventListener('click', () => {
  clearInput();
  mapOpen = true;
  const previous = mapScreen.querySelector('input:checked');
  if (previous) previous.checked = false;
  updateVisitButton();
  refresh();
});
function updateVisitButton() {
  visitButton.disabled = !visitEnabled || !mapScreen.querySelector('input:checked:not(:disabled)');
}
function closeMap() {
  mapOpen = false;
  clearInput();
  refresh();
  canvas.focus({preventScroll:true});
}
document.querySelector('#map-cancel').addEventListener('click', closeMap);
mapScreen.addEventListener('change', updateVisitButton);
visitButton.addEventListener('click', () => taps.add('visit'));
for (const event of ['gesturestart', 'gesturechange']) {
  game.addEventListener(event, gesture => gesture.preventDefault(), {passive:false});
}
document.querySelector('#resume').addEventListener('click', () => taps.add('resume'));
cameraMotion.addEventListener('change', () => {
  try { localStorage.setItem('chance-go:camera-motion', String(cameraMotion.checked)); } catch { /* Optional storage. */ }
});
fpsLimit.addEventListener('change', () => {
  try { localStorage.setItem('chance-go:fps-limit', fpsLimit.value); } catch { /* Optional storage. */ }
});
touchControls.addEventListener('change', () => {
  try { localStorage.setItem(touchControlsPreference, touchControls.value); } catch { /* Optional storage. */ }
  clearInput();
  refresh();
});

function primeGameAudio() {
  void foley.unlock().then(unlocked => {
    if (!unlocked) return;
    effortPreparation ??= fetch(new URL('./chance-effort-v1.wav', import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Effort sounds unavailable');
      return foley.prepareSprite(response, effortRegions);
    }).catch(() => { effortPreparation = undefined; });
    soundPreparation ??= registerAstraSteps(foley).then(() => { soundReady = true; })
      .catch(() => { soundPreparation = undefined; });
    const metal = window.chanceGoConfig.carMetal;
    if (metal?.file && metal?.regions) {
      metalPreparation ??= fetch(new URL(metal.file, import.meta.url)).then(response => {
        if (!response.ok) throw new Error('Astra car contact audio unavailable');
        return foley.prepareSprite(response, metal.regions);
      }).then(() => { metalReady = true; }).catch(() => { metalPreparation = undefined; });
    }
    audio.unlock();
    wind.unlock();
  }).catch(() => {});
}
game.addEventListener('pointerup', primeGameAudio, {capture: true});
game.addEventListener('click', primeGameAudio);
game.addEventListener('keydown', primeGameAudio);

game.addEventListener('pointerup', () => {
  if (!displayRequested) {
    displayRequested = true;
    void surface.requestDisplay();
  }
});

canvas.addEventListener('pointerdown', event => {
  if (mapOpen || look || event.button !== 0 || blocked || (phase !== 'capsule' && phase !== 'outside')) return;
  if (event.pointerType === 'mouse') canvas.focus({preventScroll:true});
  if (document.pointerLockElement === canvas) return;
  look = {id: event.pointerId, x: event.clientX, y: event.clientY};
  try { canvas.setPointerCapture(event.pointerId); } catch { look = null; }
});
canvas.addEventListener('pointermove', event => {
  if (look?.id !== event.pointerId) return;
  dx += event.clientX - look.x;
  dy += event.clientY - look.y;
  look.x = event.clientX;
  look.y = event.clientY;
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) releaseLook();
});
window.addEventListener('keydown', event => {
  if (event.code !== 'Escape' || event.repeat || (!look && document.pointerLockElement !== canvas)) return;
  clearInput();
  if (!mapOpen && (phase === 'outside' || phase === 'capsule')) taps.add('pause');
  event.preventDefault();
  event.stopPropagation();
}, {capture:true});
window.addEventListener('keydown', event => {
  if (blocked || !booted || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const live = (phase === 'outside' || phase === 'capsule') && !mapOpen;
  const target = event.target;
  const editing = target instanceof Element && target.closest('input, select, textarea, [contenteditable]');
  if (live && !riding && !editing && walkBindings.has(event.code) &&
      !(event.code === 'Space' && target instanceof Element && target.closest('button, a, summary'))) {
    if (!event.repeat) walkKeys.add(event.code);
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (event.repeat) return;
  if (event.code === 'Escape' && mapOpen) closeMap();
  else if (event.code === 'Escape' && phase === 'pause') taps.add('resume');
  else if (event.code === 'Escape' && phase === 'inventory') taps.add('inventory');
  else if (live && !editing && (!riding || target === canvas)) {
    if (riding && event.code === 'KeyE') return;
    const action = {Tab:'inventory', KeyF:'B', KeyE:'C', Escape:'pause'}[event.code];
    if (!action) return;
    taps.add(action);
  } else return;
  event.preventDefault();
  event.stopPropagation();
}, {capture:true});
window.addEventListener('keyup', event => {
  if (!walkKeys.delete(event.code)) return;
  event.preventDefault();
  event.stopPropagation();
}, {capture:true});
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
