import { mountAnyKeyController, setupAnyKeySurface } from './anykey-controller-v1.1.0.js';

const byId = id => document.getElementById(id);
const surface = byId('surface');
const canvas = byId('canvas');
const pad = byId('controller');
const pause = byId('pause');
const orientation = byId('orientation');
const loading = byId('loading');
const enter = byId('enter');
const keys = new Set();
const sent = new Set();
const physicsFields = new Map();
const routes = {
  up: 'enduro_throttle', down: 'enduro_brake',
  'up-left': 'enduro_throttle', 'up-right': 'enduro_throttle',
  'down-left': 'enduro_brake', 'down-right': 'enduro_brake',
  C: 'enduro_left', B: 'enduro_right', D: 'enduro_lean_forward', A: 'enduro_lean_back',
};
let dispatch;
let state;
let paused = false;
let blocked = false;
let booting = false;
let finishTimer;
let activeLocations = '';
const engine = new Engine({ ...window.HaskyGodotConfig, canvas, canvasResizePolicy: 0, focusCanvas: false });

function resize() {
  const {clientWidth: width, clientHeight: height} = surface;
  const scale = Math.min(window.devicePixelRatio || 1, 1.35, 1366 / width, 800 / height);
  if (!width || !height || !Number.isFinite(scale)) return;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
}
new ResizeObserver(resize).observe(surface);
resize();

function sync() {
  if (!dispatch) return;
  const next = new Set(!paused && !blocked && !document.hidden && !state?.crashed
    ? [...keys].map(key => routes[key]).filter(Boolean) : []);
  for (const action of sent) if (!next.has(action)) dispatch('input', action, false);
  for (const action of next) if (!sent.has(action)) dispatch('input', action, true);
  sent.clear();
  for (const action of next) sent.add(action);
}

const controller = mountAnyKeyController(pad, {
  labels: {up: 'Газ', down: 'Тормоз', left: 'Без действия', right: 'Без действия',
    'up-left': 'Газ', 'up-right': 'Газ', 'down-left': 'Тормоз', 'down-right': 'Тормоз',
    C: 'Поворот влево', B: 'Поворот вправо', D: 'Наклон вперёд', A: 'Наклон назад'},
  onInput(key, held) {
    if (held) keys.add(key);
    else keys.delete(key);
    sync();
  },
  onPause() { showPause(); },
});
pad.querySelector('.anykey-pause button').textContent = 'Пауза';

function clear() {
  controller.clear();
  keys.clear();
  sent.clear();
  dispatch?.('clear');
}

function showPause() {
  clear();
  paused = true;
  pause.hidden = false;
  pad.hidden = true;
  dispatch?.('pause');
}

function resume(command = 'resume') {
  if (blocked || document.hidden || !dispatch) return;
  clear();
  pause.hidden = true;
  paused = false;
  pad.hidden = false;
  dispatch(command);
  dispatch('mute', !byId('volume').checked);
}

function update(data) {
  const prior = state;
  state = JSON.parse(data);
  if (state.crashed && !prior?.crashed) {
    clear();
    pad.hidden = true;
    clearTimeout(finishTimer);
    finishTimer = setTimeout(() => {
      if (state.crashed) showPause();
    }, 1200);
  }
  byId('pause-title').textContent = state.crashed ? 'Заезд окончен' : 'Пауза';
  byId('starter').hidden = state.crashed || state.running || state.starting;
  byId('resume').hidden = state.crashed;
  byId('retry').hidden = !state.crashed;
  byId('camera').disabled = state.crashed;
  byId('camera').textContent = state.first_person ? 'Камера снаружи' : 'Камера из шлема';
  byId('mode').value = String(state.mode);
  const locations = state.locations.join('\n');
  if (activeLocations !== locations) {
    activeLocations = locations;
    byId('location').replaceChildren(...state.locations.map((name, i) => new Option(name, String(i))));
  }
  byId('location').value = String(state.location);
  if (paused || !prior) {
    for (const [key, {input, output, unit}] of physicsFields) {
      input.value = state.settings[key];
      output.value = `${input.value} ${unit}`;
    }
  }
  const list = byId('record-list');
  if (!byId('records').open && prior && prior.records.length === state.records.length) return;
  const messages = ['Рекорд: ' + state.best + ' оч.'];
  for (const run of state.records) {
    const speed = Number.isFinite(run.top_kmh) ? Math.round(run.top_kmh) + ' км/ч' : '— км/ч';
    messages.push('Заезд ' + run.number + ' · ' + run.distance.toFixed(1) + ' м · ' + speed + ' · ' + run.score + ' оч.');
  }
  list.replaceChildren(...messages.map(text => Object.assign(document.createElement('p'), {textContent: text})));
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
    update(data);
    loading.hidden = true;
    showPause();
  },
  publish: update,
};

const telegram = window.Telegram?.WebApp;
const max = window.WebApp;
const telegramHost = !!(telegram?.platform && telegram.platform !== 'unknown');
const miniApp = telegramHost ? telegram : (max?.initData ? max : null);
function hostInsets() {
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const px = Math.max(Number(miniApp?.safeAreaInset?.[side]) || 0, Number(miniApp?.contentSafeAreaInset?.[side]) || 0);
    surface.style.setProperty('--anykey-inset-' + side, px + 'px');
  }
}
function hostFullscreen() {
  if (miniApp?.isFullscreen) return true;
  if (typeof miniApp?.requestFullscreen !== 'function') return false;
  try { miniApp.requestFullscreen()?.catch?.(() => {}); return true; }
  catch { return false; }
}
const gameSurface = setupAnyKeySurface(surface, {
  onBlocked(value) {
    blocked = value;
    orientation.hidden = !value;
    if (value && dispatch) showPause();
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

enter.hidden = false;
byId('load-text').hidden = true;
byId('progress').hidden = true;
enter.addEventListener('click', () => {
  if (booting || blocked) return;
  booting = true;
  enter.hidden = true;
  byId('load-text').hidden = false;
  byId('progress').hidden = false;
  gameSurface.requestDisplay();
  engine.startGame({onProgress(current, total) {
    if (total > 0) {
      const percent = Math.min(100, Math.floor(current * 100 / total));
      byId('progress').value = percent;
      byId('load-text').textContent = 'Загрузка · ' + percent + '%';
    }
  }}).catch(() => {
    byId('load-text').textContent = 'Не удалось загрузить игру. Обновите страницу для повторного запуска.';
    byId('progress').hidden = true;
  });
});

byId('resume').onclick = () => resume();
byId('starter').onclick = () => resume('starter');
byId('retry').onclick = () => resume('reset_start');
byId('camera').onclick = () => dispatch?.('camera');
byId('location').onchange = e => dispatch?.('location', Number(e.target.value));
byId('mode').onchange = e => dispatch?.('mode', Number(e.target.value));
byId('volume').onchange = e => dispatch?.('mute', !e.target.checked);
byId('records').ontoggle = () => { if (state) update(JSON.stringify(state)); };

window.addEventListener('blur', () => { if (dispatch) showPause(); });
window.addEventListener('focus', clear);
window.addEventListener('pagehide', () => { if (dispatch) showPause(); });
window.addEventListener('pageshow', clear);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && dispatch) showPause();
  else clear();
});
surface.addEventListener('touchcancel', clear, {passive: true});
