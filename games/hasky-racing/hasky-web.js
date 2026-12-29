import { mountAnyKeyController, setupAnyKeySurface } from './anykey-controller-v1.1.0.js';

const byId = id => document.getElementById(id);
const surface = byId('surface');
const canvas = byId('canvas');
const pad = byId('controller');
const hud = byId('ride-hud');
const loading = byId('loading');
const orientation = byId('orientation');
const panels = ['pause', 'tracks', 'results'];
const views = [...byId('views').querySelectorAll('[data-view]')];
const physicsFields = new Map();
const keys = new Set();
const sent = new Set();
const pointers = new Map();
let protectedZones = [];
const routes = {
  up: ['enduro_throttle'], 'up-left': ['enduro_throttle', 'enduro_left'], 'up-right': ['enduro_throttle', 'enduro_right'],
  down: ['enduro_brake'], 'down-left': ['enduro_brake', 'enduro_left'], 'down-right': ['enduro_brake', 'enduro_right'],
  left: ['enduro_left'], right: ['enduro_right'],
  C: ['enduro_lean_left'], B: ['enduro_lean_right'], D: ['enduro_lean_forward'], A: ['enduro_lean_back'],
};
let dispatch;
let state;
let panel = null;
let blocked = false;
let resumeAfterFirstRotation = false;
let finishTimer;
let displayRequested = false;
const engine = new Engine({ ...window.HaskyGodotConfig, canvas, canvasResizePolicy: 0, focusCanvas: false });

new ResizeObserver(() => {
  const {clientWidth: width, clientHeight: height} = surface;
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 1.2, 1366 / width, 800 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  hostInsets();
}).observe(surface);

function playable() {
  return dispatch && !panel && !blocked && !document.hidden && !state?.crashed;
}

function sync() {
  if (!dispatch) return;
  const next = new Set(playable() ? [...keys].flatMap(key => routes[key] ?? []) : []);
  for (const action of sent) if (!next.has(action)) dispatch('input', action, false);
  for (const action of next) if (!sent.has(action)) dispatch('input', action, true);
  sent.clear();
  for (const action of next) sent.add(action);
}

const controller = mountAnyKeyController(pad, {
  labels: {up: 'Газ', down: 'Тормоз, затем задний ход', left: 'Руль влево', right: 'Руль вправо',
    'up-left': 'Газ и руль влево', 'up-right': 'Газ и руль вправо',
    'down-left': 'Тормоз и руль влево', 'down-right': 'Тормоз и руль вправо',
    C: 'Перенос веса влево', B: 'Перенос веса вправо', D: 'Перенос веса вперёд', A: 'Перенос веса назад'},
  onInput(key, held) {
    if (held) keys.add(key);
    else keys.delete(key);
    sync();
  },
  onPause() { showPanel('pause'); },
});
pad.querySelector('.anykey-pause button').textContent = 'Пауза';

function clear() {
  controller.clear();
  keys.clear();
  sent.clear();
  for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  pointers.clear();
  dispatch?.('clear');
}

function refreshVisibility() {
  const hidden = blocked || Boolean(panel) || Boolean(state?.crashed) || !dispatch;
  pad.hidden = hidden;
  hud.hidden = hidden;
  for (const name of panels) byId(name).hidden = name !== panel;
}

function showPanel(name) {
  if (state?.crashed) name = 'results';
  clear();
  panel = name;
  refreshVisibility();
  dispatch?.('pause');
}

function resume(command = 'resume') {
  if (blocked || document.hidden || !dispatch) return;
  clear();
  panel = null;
  dispatch(command);
  refreshVisibility();
  dispatch('mute', !byId('volume').checked);
}

function update(data) {
  const prior = state;
  state = JSON.parse(data);
  if (state.gauge[0] > 0) {
    hud.style.setProperty('--gauge-left', state.gauge[0] * 100 + '%');
    hud.style.setProperty('--gauge-bottom', state.gauge[1] * 100 + '%');
    hud.style.setProperty('--gauge-width', state.gauge[2] * 100 + '%');
  }
  if (state.crashed && !prior?.crashed) {
    clear();
    refreshVisibility();
    clearTimeout(finishTimer);
    finishTimer = setTimeout(() => {
      if (state.crashed) showPanel('results');
    }, 1200);
  }
  for (const button of views) button.setAttribute('aria-pressed', String(Number(button.dataset.view) === state.camera));
  byId('retry').hidden = !state.crashed;
  byId('close-results').hidden = state.crashed;
  byId('results-title').textContent = state.crashed ? 'Заезд окончен' : 'Заезды';
  byId('mode').value = String(state.mode);
  if (!prior || prior.location !== state.location) {
    for (const button of byId('track-list').children) {
      button.setAttribute('aria-pressed', String(Number(button.value) === state.location));
    }
  }
  if (panel === 'pause' || !prior) {
    for (const [key, {input, output, unit}] of physicsFields) {
      input.value = state.settings[key];
      output.value = `${input.value} ${unit}`;
    }
  }
  if (prior && prior.records[0]?.number === state.records[0]?.number) return;
  const messages = ['Рекорд · ' + state.best + ' оч.'];
  for (const run of state.records) {
    const speed = Number.isFinite(run.top_kmh) ? Math.round(run.top_kmh) + ' км/ч' : '— км/ч';
    messages.push('Заезд ' + run.number + ' · ' + run.distance.toFixed(1) + ' м · ' + speed + ' · ' + run.score + ' оч.');
  }
  byId('record-list').replaceChildren(...messages.map(text => Object.assign(document.createElement('p'), {textContent: text})));
}

window.HaskyWeb = {
  attach(call, data, options) {
    dispatch = call;
    for (const [key, [title, min, max, step, , unit]] of Object.entries(JSON.parse(options))) {
      const label = document.createElement('label');
      const input = Object.assign(document.createElement('input'), {type: 'range', min, max, step});
      const output = document.createElement('output');
      input.oninput = () => { output.value = `${input.value} ${unit}`; };
      input.onchange = () => dispatch('tune', key, Number(input.value));
      label.append(title, input, output);
      byId('physics-settings').append(label);
      physicsFields.set(key, {input, output, unit});
    }
    const locations = JSON.parse(data).locations;
    byId('track-list').replaceChildren(...locations.map((name, i) => {
      const button = Object.assign(document.createElement('button'), {type: 'button', textContent: name, value: i});
      button.onclick = () => {
        if (state.location !== i) dispatch('location', i);
        resume();
      };
      return button;
    }));
    update(data);
    loading.hidden = true;
    hostInsets();
    resumeAfterFirstRotation = blocked || document.hidden;
    refreshVisibility();
    if (resumeAfterFirstRotation) dispatch('pause');
  },
  publish: update,
};

const telegram = window.Telegram?.WebApp;
const max = window.WebApp;
const miniApp = telegram?.platform && telegram.platform !== 'unknown' ? telegram : (max?.initData ? max : null);
function hostInsets() {
  const values = {};
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const px = Math.max(Number(miniApp?.safeAreaInset?.[side]) || 0, Number(miniApp?.contentSafeAreaInset?.[side]) || 0);
    values[side] = px;
    surface.style.setProperty('--anykey-inset-' + side, px + 'px');
  }
  if (surface.clientHeight && surface.clientWidth) {
    dispatch?.('hud_insets', values.top / surface.clientHeight, values.right / surface.clientWidth);
  }
}
function hostFullscreen() {
  if (miniApp?.isFullscreen) return true;
  if (typeof miniApp?.requestFullscreen !== 'function') return false;
  try { miniApp.requestFullscreen()?.catch?.(() => {}); return true; }
  catch { return false; }
}
function resumeInitialDisplay() {
  if (!resumeAfterFirstRotation || blocked || document.hidden) return;
  resumeAfterFirstRotation = false;
  resume();
}
const gameSurface = setupAnyKeySurface(surface, {
  onBlocked(value) {
    blocked = value;
    orientation.hidden = !value;
    if (value && dispatch && !resumeAfterFirstRotation) showPanel(panel || 'pause');
    else {
      refreshVisibility();
      resumeInitialDisplay();
    }
  },
  requestHostFullscreen: hostFullscreen,
});
if (miniApp) {
  try {
    miniApp.ready?.();
    miniApp.expand?.();
    miniApp.disableVerticalSwipes?.();
    miniApp.onEvent?.('safeAreaChanged', hostInsets);
    miniApp.onEvent?.('contentSafeAreaChanged', hostInsets);
    hostInsets();
    if (!blocked) hostFullscreen();
  } catch { /* Browser and landscape fallbacks remain available. */ }
}

engine.startGame({onProgress(current, total) {
  if (total <= 0) return;
  const percent = Math.min(100, Math.floor(current * 100 / total));
  byId('progress').value = percent;
  byId('load-text').textContent = 'Загрузка · осталось ' + (100 - percent) + '%';
}}).catch(() => {
  byId('load-text').textContent = 'Не удалось загрузить игру.';
  byId('progress').hidden = true;
  byId('reload').hidden = false;
});

function updateProtectedZones() {
  const buttons = [...pad.querySelectorAll('[data-anykey]')];
  const groups = [buttons.filter(button => !button.classList.contains('anykey-round')),
    buttons.filter(button => button.classList.contains('anykey-round')),
    [pad.querySelector('.anykey-pause button')]];
  protectedZones = groups.map(group => {
    const zones = group.map(button => button.getBoundingClientRect());
    const margin = 19;
    return {left: Math.min(...zones.map(rect => rect.left)) - margin,
      right: Math.max(...zones.map(rect => rect.right)) + margin,
      top: Math.min(...zones.map(rect => rect.top)) - margin,
      bottom: Math.max(...zones.map(rect => rect.bottom)) + margin};
  });
}

function insideController(x, y) {
  return protectedZones.some(zone => x >= zone.left && x <= zone.right && y >= zone.top && y <= zone.bottom);
}

canvas.addEventListener('pointerdown', event => {
  if (!playable() || event.button !== 0 || pointers.size >= 2) return;
  updateProtectedZones();
  if (insideController(event.clientX, event.clientY)) return;
  pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId);
  if (!previous || !playable()) return;
  const next = {x: event.clientX, y: event.clientY};
  pointers.set(event.pointerId, next);
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  if ([previous, next, other].some(point => point && insideController(point.x, point.y))) return;
  const dx = next.x - previous.x;
  const dy = next.y - previous.y;
  if (!other) {
    dispatch('camera_motion', dx, dy, 1);
    return;
  }
  const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
  const newDistance = Math.hypot(next.x - other.x, next.y - other.y);
  if (oldDistance > 16 && newDistance > 16) dispatch('camera_motion', dx * 0.26, dy * 0.26, newDistance / oldDistance);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, e => pointers.delete(e.pointerId));
}
canvas.addEventListener('wheel', event => {
  updateProtectedZones();
  if (!playable() || insideController(event.clientX, event.clientY)) return;
  event.preventDefault();
  dispatch('camera_motion', 0, 0, Math.exp(-event.deltaY * 0.0017));
}, {passive: false});

function activateBrowser(event) {
  if (!dispatch || !event.isTrusted) return;
  // Godot listens for activation on its canvas. The controls are HTML siblings.
  canvas.dispatchEvent(new MouseEvent('mousedown', {button: 0}));
  canvas.dispatchEvent(new MouseEvent('mouseup', {button: 0}));
  if (!displayRequested && event.type === 'pointerup' && event.pointerType === 'touch' && !blocked) {
    displayRequested = true;
    gameSurface.requestDisplay();
  }
}
surface.addEventListener('pointerup', activateBrowser, true);
surface.addEventListener('touchend', activateBrowser, {capture: true, passive: true});
surface.addEventListener('keyup', activateBrowser, true);

byId('reload').onclick = () => location.reload();
byId('resume').onclick = () => resume();
byId('open-tracks').onclick = () => showPanel('tracks');
byId('open-results').onclick = () => showPanel('results');
byId('close-tracks').onclick = byId('close-results').onclick = () => resume();
byId('retry').onclick = () => resume('reset');
byId('mode').onchange = e => dispatch?.('mode', Number(e.target.value));
byId('volume').onchange = e => dispatch?.('mute', !e.target.checked);
for (const button of views) button.onclick = () => dispatch?.('camera', Number(button.dataset.view));

window.addEventListener('blur', () => { if (dispatch && !panel) showPanel('pause'); });
window.addEventListener('focus', clear);
window.addEventListener('pagehide', () => { if (dispatch && !panel) showPanel('pause'); });
window.addEventListener('pageshow', clear);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dispatch && !panel) showPanel('pause');
  else clear();
  resumeInitialDisplay();
});
surface.addEventListener('touchcancel', clear, {passive: true});
