import {mountAnyKeyController, setupAnyKeySurface} from './anykey-controller-v1.1.0.js';
import {createFoley} from './foley/foley-v2.js?v=episode-5';
import {mountMinimap} from './city-map-v3.js?v=relief-1';
import {attachWalkSettings} from './walk-settings-v2.js?v=episode-5';
import {cityPoint, fetchOsmArea, projectArea} from './osm-area-v1.js?v=relief-1';
import {readCoordinatePair} from './coordinates-v1.js?v=episode-4';
import {fetchRelief, reliefTexture, ReliefUnavailable} from './area-relief-v1.js';
import {items, mountArcadeCues, prepareArcadeCues} from './arcade-cues-v2.js?v=episode-4';
import {registerAstraSteps, stepEvent, warmAstraSteps} from './footsteps-v1.js';
import {createWindAmbience} from './wind-ambience-v1.js?v=city-12-audio-1';
import {mountEpisode} from './episode/episode.js?v=episode-5';
import {createEpisodeAudio} from './episode/audio.js?v=episode-5';

const root = document.getElementById('walk');
const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const startupRetry = document.getElementById('startup-retry');
const controls = document.getElementById('controls');
const rotate = document.getElementById('rotate');
const menu = document.getElementById('pause-screen');
const resume = document.getElementById('resume');
const quality = document.getElementById('quality');
const settingsPanel = document.getElementById('walk-settings');
const winter = attachWalkSettings(settingsPanel);
const mapSource = document.getElementById('map-source');
const reliefLabel = document.getElementById('relief-label');
const map = document.getElementById('minimap');
const mapTrigger = document.getElementById('map-trigger');
const visitScreen = document.getElementById('visit-screen');
const visitForm = document.getElementById('visit-form');
const visitStatus = document.getElementById('visit-status');
const visitSubmit = document.getElementById('visit-submit');
const visitCancel = document.getElementById('visit-cancel');
const coordinateInput = document.getElementById('geo-coordinates');
const held = new Set();
const physical = new Set();
const movementKeys = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const notice = document.getElementById('walk-notice');
const noticeLine = document.getElementById('notice-line');
const retryButton = document.getElementById('retry-tiles');
const noticeText = {
  loading: 'Загрузка соседнего квартала…',
  stream_error: 'Квартал не удалось загрузить',
  outside_coverage: 'За этой границей пока нет сохранённой карты',
  osm_surface: 'Нет прохода по этому контуру карты',
  low_ceiling: 'Мало места над головой. Вы встанете, когда выйдете из-под препятствия.',
};
const snow = createFoley({maxVoices: 4});
const windAmbience = createWindAmbience(snow);
const arcade = mountArcadeCues(root, snow, arcadeEnabled);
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
  `takeoff_${type}`, `land_soft_${type}`, `land_heavy_${type}`,
]).concat(metalTypes);

let drag = null;
let dx = 0;
let dy = 0;
let jump = false;
const crouchSources = new Set();
let arcadeItem = 0;
let actionPress = false;
const actionSources = new Set();
let arcadeAudioReady = false;
let blocked = true;
let paused = false;
let visitOpen = false;
let visitTarget = '';
let visitSettling = false;
let geographicCoverage;
let geographicSelection = null;
let geographicPoint;
let geographicRequest;
let pendingArea;
let incomingArea = null;
let displayingArea = false;
let started = false;
let ready = false;
let startupPercent = 0;
let startupCanRetryTiles = false;
let displayGesture = false;
let host;
let nativeRequested = false;
let nativeFailed = false;
let inputAt = -Infinity;
let retryTiles = false;
let sounds = 0;
let audioPreparation;
let astraPreparation;
let astraReady = false;
let stepsPlayed = 0;
let stepContacts = 0;
const recentSteps = [];
let windMode = 'open';
let windIntensity = 0.8;
let episodeCommand = '';
let episodeInteract = false;
let profileRequested = false;
let profileVisible = false;
let cameraRequested = false;
const cameraButton = document.getElementById('switch-camera');

document.getElementById('open-profile').addEventListener('click', () => {
  clearInput();
  profileRequested = true;
  canvas.focus({preventScroll:true});
});
cameraButton.addEventListener('click', () => {
  clearInput();
  cameraRequested = true;
  canvas.focus({preventScroll:true});
});

const episode = mountEpisode({changeMode(mode) {
  clearInput();
  episodeCommand = mode;
  canvas.focus({preventScroll:true});
}, releaseInput:clearInput, restorePlayFocus:() => canvas.focus({preventScroll:true}), refresh:syncDisplay});
const episodeAudio = createEpisodeAudio(snow);

winter.subscribe(settings => {
  snow.setVolumes({master: settings.volumeMaster / 100, steps: settings.volumeSteps / 100,
    action: settings.volumeAction / 100, breath: settings.volumeBreath / 100,
    weather: settings.volumeWeather / 100, interface: settings.volumeInterface / 100,
    music: settings.volumeMusic / 100});
  if (astraReady && settings.volumeSteps > 0 && settings.volumeMaster > 0) void warmAstraSteps(snow);
  syncWind();
});

function syncWind() {
  const settings = winter.settings;
  const audible = ready && !paused && !blocked && !visitOpen && !profileVisible && !episode.locked && !episode.indoors && !document.hidden &&
    settings.wind && settings.volumeWeather > 0 && settings.volumeMaster > 0;
  windAmbience.update(audible ? windMode : undefined, windIntensity);
  syncEpisodeAudio();
}

function syncEpisodeAudio(forcePause = false) {
  episodeAudio.update({mode: episode.mode, chooser: episode.locked, profile: profileVisible,
    settings: winter.settings, paused: forcePause || !ready || blocked || paused || visitOpen || document.hidden});
}

function mobileProfile() {
  return quality.value === 'economy' || (quality.value === 'auto' &&
    (coarseScreen.matches || (navigator.maxTouchPoints > 0 && Math.max(screen.width, screen.height) <= 1440)
      || /iPhone|iPad|Android/i.test(navigator.userAgent)));
}

function unlockSnow() {
  const activation = navigator.userActivation;
  if (activation && !activation.isActive) return;
  const unlocking = snow.unlock();
  windAmbience.unlock();
  episodeAudio.unlock();
  unlocking.then(unlocked => {
    if (!unlocked) return;
    if (!arcadeAudioReady) {
      prepareArcadeCues(snow);
      arcadeAudioReady = true;
    }
    arcade.flush();
    if (winter.settings.volumeSteps > 0 && winter.settings.volumeMaster > 0 && !astraReady && !astraPreparation) {
      astraPreparation = registerAstraSteps(snow).then(() => warmAstraSteps(snow)).then(() => {
        astraReady = true;
        if (diagnostics) chanceWalk.astraReady = true;
      }).catch(error => {
        if (diagnostics) chanceWalk.astraError = String(error);
      }).finally(() => { astraPreparation = undefined; });
    }
  }).catch(() => {});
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

function arcadeEnabled() {
  return ready && !blocked && !paused && !visitOpen && !episode.locked && !document.hidden;
}

function cycleArcade() {
  if (!arcadeEnabled()) return;
  arcadeItem = (arcadeItem + 1) % items.length;
  actionSources.clear();
  actionPress = false;
  arcade.select(arcadeItem, true);
}

function beginArcade(source) {
  if (!arcadeEnabled() || actionSources.has(source)) return;
  if (!actionSources.size) actionPress = true;
  actionSources.add(source);
  inputAt = performance.now();
  unlockSnow();
}

function snowType(softness) {
  return snowTypes[softness < 0.39 ? 0 : softness < 0.79 ? 1 : 2];
}

function playContact(event) {
  if (!paused && !blocked && !visitOpen && !document.hidden && snow.play(event, {channel: 'steps', exclusive: true})) {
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
    D: 'Треугольник — прыжок', A: 'Крестик — удерживайте для приседа',
    C: 'Квадрат — следующий предмет', B: 'Круг — аркадное действие, удерживайте для повтора у автомата',
  },
  onInput(key, pressed) {
    if (key === 'B') {
      if (pressed) beginArcade('controller');
      else actionSources.delete('controller');
      return;
    }
    if (key === 'A') {
      if (!pressed) crouchSources.delete('controller');
      else if (!blocked && !paused && !visitOpen && ready && !document.hidden) crouchSources.add('controller');
      return;
    }
    if (!pressed || blocked || paused || visitOpen || !ready || document.hidden) {
      held.delete(key);
      return;
    }
    if (directions[key]) held.add(key);
    if (key === 'D') jump = true;
  },
  onTap(key) {
    if (blocked || paused || visitOpen || !ready || document.hidden) return;
    if (key === 'C') {
      if (episode.active) episodeInteract = true;
      else cycleArcade();
    }
  },
  onPause: () => setPaused(true),
});

function clearInput() {
  const oldDrag = drag;
  drag = null;
  crouchSources.clear();
  if (oldDrag && canvas.hasPointerCapture(oldDrag.id)) canvas.releasePointerCapture(oldDrag.id);
  controller.clear();
  dx = dy = 0;
  jump = actionPress = false;
  episodeInteract = false;
  actionSources.clear();
  arcade.clear();
  held.clear();
  physical.clear();
  inputAt = -Infinity;
  snow.stopAll('game');
}

function setPaused(value) {
  if (blocked || visitOpen || !ready || paused === value) return;
  paused = value;
  clearInput();
  syncDisplay();
  if (paused) {
    document.getElementById('licenses').open = false;
    resume.focus({preventScroll: true});
  } else canvas.focus({preventScroll: true});
}

resume.addEventListener('click', () => setPaused(false));

function stopVisit() {
  if (visitSettling) return;
  geographicRequest?.abort();
  geographicRequest = undefined;
  geographicSelection = null;
  geographicPoint = undefined;
  pendingArea = undefined;
  incomingArea = null;
  visitOpen = false;
  visitTarget = '';
  visitStatus.textContent = '';
  clearInput();
  syncDisplay();
  if (!blocked && !document.hidden) canvas.focus({preventScroll: true});
}

mapTrigger.addEventListener('click', () => {
  if (blocked || paused || !ready || episode.active) return;
  visitOpen = true;
  setVisitBusy(false);
  visitCancel.disabled = false;
  visitStatus.textContent = '';
  coordinateInput.removeAttribute('aria-invalid');
  clearInput();
  syncDisplay();
  coordinateInput.focus({preventScroll: true});
});

coordinateInput.addEventListener('input', () => {
  coordinateInput.removeAttribute('aria-invalid');
  visitStatus.textContent = '';
});

visitForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!visitOpen || visitSubmit.disabled) return;
  const coordinates = readCoordinatePair(coordinateInput.value);
  if (coordinates.invalid) {
    const messages = {
      pair: 'Введите широту и долготу через запятую.',
      latitude: 'Широта — от −90 до 90. Дробная часть через точку.',
      longitude: 'Долгота — от −180 до 180. Дробная часть через точку.',
    };
    visitStatus.textContent = messages[coordinates.invalid];
    coordinateInput.setAttribute('aria-invalid', 'true');
    coordinateInput.focus({preventScroll: true});
    return;
  }
  geographicSelection = coordinates;
  geographicPoint = cityPoint(coordinates, geographicCoverage);
  waitForVisit(geographicPoint ? 'Проверяем готовый участок…' : 'Загружаем данные OpenStreetMap…');
  if (geographicPoint) visitTarget = 'coordinate';
  else void readOsmArea(coordinates);
});

function setVisitBusy(busy) {
  visitSubmit.disabled = busy;
  coordinateInput.disabled = busy;
}

function waitForVisit(text) {
  setVisitBusy(true);
  visitStatus.textContent = text;
}

function visitError(text) {
  visitStatus.textContent = text;
  setVisitBusy(false);
}

async function readOsmArea(coordinates) {
  const projection = projectArea(coordinates);
  if (!projection) {
    visitError('Векторная карта OpenStreetMap не покрывает этот диапазон широт.');
    return;
  }
  const request = new AbortController();
  geographicRequest = request;
  const started = performance.now();
  visitStatus.textContent = 'Загружаем контуры карты и данные рельефа…';
  const timeout = setTimeout(() => request.abort('timeout'), 18000);
  try {
    const [data, relief] = await Promise.all([
      fetchOsmArea(coordinates, request.signal), fetchRelief(projection, request.signal),
    ]);
    if (!visitOpen || geographicRequest !== request) return;
    incomingArea = data;
    pendingArea = JSON.stringify({...data, relief, texture: reliefTexture(data)});
    if (diagnostics) chanceWalk.reliefDownload = {ms: performance.now() - started, tiles: relief.tileCount, sampleMeters: relief.sampleMeters};
    visitTarget = 'osm';
    visitStatus.textContent = 'Строим рельеф и здания по контурам…';
  } catch (error) {
    if (!visitOpen || geographicRequest !== request) return;
    if (error instanceof ReliefUnavailable) visitError(error.message);
    else if (request.signal.reason === 'timeout') visitError('Загрузка карты и рельефа заняла слишком много времени. Вы остались на прежнем месте.');
    else if (error.message === 'size') visitError('Участок слишком большой для текущего профиля карты.');
    else visitError('Не удалось загрузить карту. Вы остались на прежнем месте.');
  } finally {
    clearTimeout(timeout);
    if (geographicRequest === request) geographicRequest = undefined;
    request.abort();
  }
}

for (const type of ['selectstart', 'copy', 'cut', 'contextmenu']) {
  window.addEventListener(type, event => { if (event.target === coordinateInput) event.stopPropagation(); }, true);
}

visitCancel.addEventListener('click', stopVisit);

canvas.addEventListener('pointerdown', event => {
  if (blocked || paused || visitOpen || profileVisible || !ready || document.hidden || event.button !== 0) return;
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
window.addEventListener('pagehide', () => {
  windAmbience.update(undefined);
  syncEpisodeAudio(true);
});
window.addEventListener('pageshow', syncWind);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && visitOpen && !visitSettling) stopVisit();
  clearInput();
  if (document.hidden && visitOpen) stopVisit();
  syncWind();
});
window.addEventListener('keydown', event => {
  if (episode.locked || profileVisible) return;
  if (event.code === 'Escape' && ready && !blocked) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) {
      if (visitOpen) stopVisit();
      else setPaused(!paused);
    }
  } else if (paused || blocked || visitOpen) {
    if (!(visitOpen ? visitScreen : menu).contains(event.target)) {
      event.stopImmediatePropagation();
    }
  } else if (ready && !menu.contains(event.target) && movementKeys[event.code]) {
    event.preventDefault();
    if (!event.repeat) physical.add(event.code);
  } else if (event.target === canvas && ['Space', 'KeyC', 'KeyV', 'KeyB', 'KeyF'].includes(event.code)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'Space') jump = true;
    if (event.code === 'KeyC') crouchSources.add('keyboard');
    if (event.code === 'KeyV' && !episode.active) cycleArcade();
    if (event.code === 'KeyB') beginArcade('keyboard');
    if (event.code === 'KeyF' && ready && episode.active) episodeInteract = true;
  }
}, true);
window.addEventListener('keyup', event => {
  physical.delete(event.code);
  if (event.code === 'KeyC') crouchSources.delete('keyboard');
  if (event.code === 'KeyB') actionSources.delete('keyboard');
}, true);

function syncDisplay() {
  rotate.hidden = !blocked;
  canvas.hidden = blocked;
  status.hidden = blocked || ready;
  controls.hidden = blocked || !ready || paused || visitOpen || profileVisible || episode.locked;
  settingsPanel.hidden = controls.hidden;
  mapSource.hidden = blocked || !ready || !displayingArea;
  mapTrigger.hidden = controls.hidden || episode.indoors;
  mapTrigger.setAttribute('aria-expanded', String(visitOpen));
  if (!mapTrigger.hidden) minimap.draw();
  menu.hidden = blocked || !paused;
  visitScreen.hidden = blocked || !visitOpen;
  episode.display(blocked || !ready, !(paused || visitOpen || profileVisible));
  cameraButton.hidden = episode.active;
  syncWind();
}

function showStartupProgress(percent) {
  startupPercent = Math.max(startupPercent, Math.floor(percent));
  const text = `Загрузка ${startupPercent} %`;
  if (statusText.textContent !== text) statusText.textContent = text;
  startupRetry.hidden = true;
}

function showStartupError(text, retry = false, retryFromEngine = false) {
  statusText.textContent = text;
  startupCanRetryTiles = retryFromEngine;
  startupRetry.hidden = !retry;
}

startupRetry.addEventListener('click', () => {
  if (!startupCanRetryTiles) {
    location.reload();
    return;
  }
  retryTiles = true;
  showStartupProgress(startupPercent);
});

window.chanceWalk = {
  blockBase: new URL('./blocks/', import.meta.url).href,
  diagnostics,
  get audioVoices() { return diagnostics ? snow.activeVoices : undefined; },
  registerCoverage(lat, lon, json) {
    geographicCoverage = {lat, lon, blocks: new Set(JSON.parse(json).map(([x, z]) => `${x},${z}`))};
  },
  readSettings() { return winter.settings; },
  weatherProbe: diagnostics && params.has('weather-probe'),
  reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  startupStatus(phase, blocks, total, patches, patchTotal) {
    if (diagnostics) this.startup = {phase, blocks, total, patches, patchTotal};
    switch (phase) {
      case 'geometry': showStartupProgress(55 + 30 * blocks / Math.max(1, total)); break;
      case 'physics': showStartupProgress(85); break;
      case 'decor': showStartupProgress(90 + 8 * patches / Math.max(1, patchTotal)); break;
      case 'frame': showStartupProgress(99); break;
      case 'outside_coverage': showStartupError('Для стартовой сцены нет данных.'); break;
      case 'terrain_unavailable': showStartupError('Не удалось подготовить поверхность стартового участка.', true); break;
      case 'stream_error': showStartupError('Не удалось загрузить стартовые участки.', true, true); break;
    }
  },
  ready() {
    // Godot invokes this after drawing the complete scene. Present it on the next browser frame.
    requestAnimationFrame(() => {
      showStartupProgress(100);
      ready = true;
      if (diagnostics) this.startup.presented = true;
      document.body.dataset.ready = 'true';
      syncDisplay();
    });
  },
  readControls() {
    const visitVisible = visitOpen && !blocked && !document.hidden;
    const input = {x: 0, y: 0, dx: 0, dy: 0, jump: false, crouch: false, arcadeItem, arcadeStyle: items[arcadeItem].style, actionPress: false, actionHeld: false,
      mobile: mobileProfile(), blocked: blocked || paused || visitOpen || (ready && episode.locked) || document.hidden,
      episodeCommand: ready && !blocked ? episodeCommand : '', episodeInteract: false,
      openProfile: ready && !blocked && profileRequested,
      switchCamera: ready && !blocked && !profileVisible && cameraRequested,
      settingsRevision: winter.revision, interacting: false, retryTiles: false, visitOpen: visitVisible,
      visitTarget: visitVisible ? visitTarget : ''};
    if (input.visitTarget === 'coordinate') {
      input.visitX = geographicPoint.x;
      input.visitZ = geographicPoint.z;
    } else if (input.visitTarget === 'osm') {
      input.areaSource = pendingArea;
      pendingArea = undefined;
    }
    visitTarget = '';
    if (input.openProfile) profileRequested = false;
    if (input.switchCamera) cameraRequested = false;
    if (input.episodeCommand) episodeCommand = '';
    if (input.blocked) return input;
    if (!ready) {
      input.retryTiles = retryTiles;
      retryTiles = false;
      return input;
    }
    for (const key of new Set([...held, ...Array.from(physical, code => movementKeys[code])])) {
      input.x += directions[key][0];
      input.y += directions[key][1];
    }
    const crouch = crouchSources.size > 0;
    Object.assign(input, {dx, dy, jump, crouch, actionPress, actionHeld: actionSources.size > 0, episodeInteract,
      interacting: !!drag || crouch || episodeInteract || actionPress || actionSources.size > 0 || performance.now() - inputAt < 120, retryTiles});
    dx = dy = 0;
    jump = actionPress = false;
    episodeInteract = false;
    retryTiles = false;
    return input;
  },
  episodeState(json) {
    const state = JSON.parse(json);
    if (diagnostics) this.episode = state;
    const active = state.mode !== 'off';
    controls.querySelector('[data-anykey="C"]').setAttribute('aria-label',
      active ? 'Квадрат — осмотреть или взять' : 'Квадрат — следующий предмет');
    controls.querySelector('[data-anykey="B"]').setAttribute('aria-label',
      active ? 'Круг — жест рукой' : 'Круг — аркадное действие');
    episode.update(state);
  },
  episodeError(message) { episode.error(message); },
  episodeEvent(kind) {
    episodeAudio.cue(kind);
    root.dispatchEvent(new CustomEvent('chance:episode', {detail:{kind}}));
  },
  profileState(open) {
    profileVisible = open;
    if (diagnostics) this.profileOpen = open;
    clearInput();
    syncDisplay();
  },
  profileEvent(kind) {
    episodeAudio.cue(kind === 'profile_open' || kind === 'profile_select' ? 'console' : kind);
    root.dispatchEvent(new CustomEvent('chance:profile', {detail:{kind}}));
  },
  get episodeAudio() { return diagnostics ? episodeAudio.state : undefined; },
  cameraMode(thirdPerson) {
    cameraButton.setAttribute('aria-pressed', String(thirdPerson));
    cameraButton.textContent = thirdPerson ? 'Вид от первого лица' : 'Вид со спины';
  },
  visitResult(state, x, z, yaw, basemap) {
    if (state === 'arriving') {
      visitSettling = true;
      visitCancel.disabled = true;
      visitStatus.textContent = 'Подготавливаем участок…';
    } else if (state === 'ready') {
      visitSettling = false;
      displayingArea = !!basemap;
      if (displayingArea) {
        reliefLabel.textContent = incomingArea?.buildings?.length ? ' · здания по контурам' : (incomingArea?.vertices ? '' : ' · пустой участок');
      }
      minimap.setArea(displayingArea ? incomingArea : null);
      minimap.orient(x, z, yaw);
      stopVisit();
    } else if (visitOpen) {
      if (state === 'unavailable' && geographicPoint) {
        geographicPoint = undefined;
        waitForVisit('Готовый участок недоступен. Загружаем данные OpenStreetMap…');
        void readOsmArea(geographicSelection);
        return;
      }
      if (state === 'terrain_unavailable') visitError('Не удалось построить рельеф. Вы остались на прежнем месте.');
      else if (state === 'buildings_unavailable') visitError('Не удалось построить здания. Повторите переход.');
      else visitError(state === 'unsafe' ? 'Рядом нет свободного места для появления. Вы остались на прежнем месте.' : 'Этот сектор сейчас недоступен.');
    }
  },
  walkNotice(kind) {
    if (!ready) return;
    noticeLine.textContent = noticeText[kind] ?? '';
    retryButton.hidden = kind !== 'stream_error';
    notice.hidden = !noticeLine.textContent;
  },
  recoverInput() {
    clearInput();
  },
  reportMotion(x, z, limit, standPending, steps, recoveries, contacts) {
    this.motion = {x, z, limit, standPending, steps, recoveries, contacts,
      crouchHeld: crouchSources.size > 0};
  },
  reportStream(x, z, visual, peakVisual, pending, failures, signature, targetFps, frames) {
    this.stream = {x, z, visual, peakVisual, pending, failures, signature, targetFps, frames};
  },
  snowStep(softness, speed, rightFoot, hasSnowDepth) {
    const event = stepEvent(softness, speed, hasSnowDepth);
    const played = playContact(event);
    if (diagnostics) {
      if (played) stepsPlayed++;
      recentSteps.push({contact: ++stepContacts, event, file: played ? snow.lastFile(event) : null, rightFoot, speed, softness, hasSnowDepth});
      if (recentSteps.length > 32) recentSteps.shift();
      this.footsteps = {contacts: stepContacts, played: stepsPlayed, recent: recentSteps};
    }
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
  reportWind(mode, intensity) {
    if (windMode !== mode) this.profileEvent('ambience_transition');
    windMode = mode;
    windIntensity = intensity;
    syncWind();
  },
  get windAudio() { return diagnostics ? windAmbience.state : undefined; },
  reportPrint(x, z, motion, berm, rightFoot) { this.lastPrint = {x, z, motion, berm, rightFoot}; },
  reportAreaGeometry(buildings, walls, roofs) {
    this.areaGeometry = {buildings, walls, roofs};
  },
  reportDecor(trees, shrubs, benches, fences, debris, patches, triangles) {
    this.decor = {trees, shrubs, benches, fences, debris, patches, triangles};
  },
  reportSettings(snow, wind, drift, prints, light, fog, distance, basemap) {
    this.appliedSettings = {snow, wind, drift, prints, light, fog, distance, basemap};
  },
  arcadeCue(item, x, y) { arcade.play(item, x, y); },
  reportArcade(item, pulses, moving) {
    this.arcade = {item, pulses, moving, held: actionSources.size > 0, played: arcade.played, cuesPrepared: arcadeAudioReady};
  },
  reportHands(visible, stride, lag, gesture, cameraX, headBob) {
    this.hands = {visible, stride, lag, gesture, cameraX, headBob};
  },
  reportRelief(grid, heightRange, buildUsec, collisionHits, collisionError) {
    this.relief = {grid, heightRange, buildUsec, collisionHits, collisionError};
  },
  reportMetrics(live, peak, transitions, loadUsec, particles, scale, width, height, draws, objects, floor, glove, softness) {
    this.metrics = {live, peak, transitions, loadUsec, particles, scale, width, height, draws, objects, floor, glove, softness};
  },
};

function start() {
  if (started) return;
  started = true;
  if (Engine.getMissingFeatures({threads: false}).length) {
    showStartupError('Для прогулки нужен браузер с WebGL 2.');
    return;
  }
  const config = {
    canvas, args: [], canvasResizePolicy: 2, emscriptenPoolSize: 8,
    ensureCrossOriginIsolationHeaders: true, executable: 'index', experimentalVK: false,
    mainPack: 'city-walk-v12-episode-5.pck', fileSizes: {'index.wasm': 37686550, 'city-walk-v12-episode-5.pck': 3348104},
    focusCanvas: true, gdextensionLibs: [], godotPoolSize: 4,
  };
  new Engine(config).startGame({onProgress(received, total) {
    if (total > 0 && !ready) showStartupProgress(55 * Math.min(1, received / total));
  }}).catch(error => {
    console.error(error);
    showStartupError('Не удалось запустить сцену.', true);
  });
}

const surface = setupAnyKeySurface(root, {
  onBlocked(value) {
    blocked = value;
    if (blocked && visitOpen) stopVisit();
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
root.addEventListener('pointerdown', event => { if (event.isTrusted) unlockSnow(); }, {capture: true, passive: true});
root.addEventListener('touchend', event => { if (event.isTrusted) unlockSnow(); }, {capture: true, passive: true});
root.addEventListener('keydown', activate, {capture: true});
for (const type of ['pointerdown', 'pointerup', 'pointermove', 'keydown']) {
  root.addEventListener(type, event => {
    if (event.isTrusted && (type !== 'pointermove' || drag || event.pointerType === 'touch')) inputAt = performance.now();
  }, {capture: true, passive: true});
}
retryButton.addEventListener('click', () => { retryTiles = true; });
