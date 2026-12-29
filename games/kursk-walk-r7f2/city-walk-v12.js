import {mountAnyKeyController, setupAnyKeySurface} from './anykey-controller-v1.1.0.js';
import {createFoley} from './foley/foley-v2.js?v=city-12-audio-1';
import {mountMinimap} from './city-map-v3.js?v=relief-1';
import {attachWalkSettings} from './walk-settings-v2.js?v=hands-1';
import {cityPoint, fetchOsmArea, projectArea} from './osm-area-v1.js?v=relief-1';
import {readCoordinates, splitCoordinatePair} from './coordinates-v1.js';
import {fetchRelief, reliefTexture, ReliefUnavailable} from './area-relief-v1.js';
import {items, mountArcadeCues, prepareArcadeCues} from './arcade-cues-v2.js';
import {registerAstraSteps, stepEvent, warmAstraSteps} from './footsteps-v1.js';
import {createWindAmbience} from './wind-ambience-v1.js?v=city-12-audio-1';

const root = document.getElementById('walk');
const canvas = document.getElementById('canvas');
const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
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
const visitDestinations = document.getElementById('visit-destinations');
const visitStatus = document.getElementById('visit-status');
const visitSubmit = document.getElementById('visit-submit');
const visitCancel = document.getElementById('visit-cancel');
const latitudeInput = document.getElementById('geo-latitude');
const longitudeInput = document.getElementById('geo-longitude');
const geoInputs = [latitudeInput, longitudeInput];
const geoSubmit = document.getElementById('geo-submit');
const geoSwap = document.getElementById('geo-swap');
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
const MAX_TAP_MS = 240;
const DOUBLE_TAP_MS = 380;
let crouchPress = null;
let previousCrouchTap = null;
let crouchLocked = false;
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

winter.subscribe(settings => {
  snow.setVolumes({master: settings.volumeMaster / 100, steps: settings.volumeSteps / 100,
    action: settings.volumeAction / 100, breath: settings.volumeBreath / 100,
    weather: settings.volumeWeather / 100, interface: settings.volumeInterface / 100});
  if (astraReady && settings.volumeSteps > 0 && settings.volumeMaster > 0) void warmAstraSteps(snow);
  syncWind();
});

function syncWind() {
  const settings = winter.settings;
  const audible = ready && !paused && !blocked && !visitOpen && !document.hidden &&
    settings.wind && settings.volumeWeather > 0 && settings.volumeMaster > 0;
  windAmbience.update(audible ? windMode : undefined, windIntensity);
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
  return ready && !blocked && !paused && !visitOpen && !document.hidden;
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

function pressCrouch(source, event) {
  if (crouchPress) return;
  crouchPress = {source, time: event.timeStamp, x: event.clientX, y: event.clientY, unlocking: crouchLocked};
  if (crouchLocked) {
    crouchLocked = false;
    previousCrouchTap = null;
  }
}

function releaseCrouch(source, event) {
  if (crouchPress?.source !== source) return;
  const press = crouchPress;
  crouchPress = null;
  const pointerTap = event?.type === 'pointerup' &&
    Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 24;
  const buttonTap = pointerTap || event?.type === 'keyup';
  const time = event?.timeStamp;
  if (!buttonTap || press.unlocking || time - press.time > MAX_TAP_MS) {
    previousCrouchTap = null;
    return;
  }
  if (previousCrouchTap?.source === source && time - previousCrouchTap.time <= DOUBLE_TAP_MS) {
    crouchLocked = true;
    previousCrouchTap = null;
  } else previousCrouchTap = {source, time};
}

const controller = mountAnyKeyController(controls, {
  labels: {
    up: 'Вперёд', down: 'Назад', left: 'Шаг влево', right: 'Шаг вправо',
    'up-left': 'Вперёд и влево', 'up-right': 'Вперёд и вправо',
    'down-left': 'Назад и влево', 'down-right': 'Назад и вправо',
    D: 'Треугольник — прыжок', A: 'Крестик — удерживайте для приседа, дважды нажмите для фиксации',
    C: 'Квадрат — следующий предмет', B: 'Круг — жест пустыми руками или действие предмета',
  },
  onInput(key, pressed, event) {
    if (key === 'B') {
      if (pressed) beginArcade('controller');
      else actionSources.delete('controller');
      return;
    }
    if (key === 'A') {
      if (!pressed) releaseCrouch('controller', event);
      else if (!blocked && !paused && !visitOpen && ready && !document.hidden) pressCrouch('controller', event);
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
    if (key === 'C') cycleArcade();
  },
  onPause: () => setPaused(true),
});

function clearInput() {
  const oldDrag = drag;
  drag = null;
  crouchPress = previousCrouchTap = null;
  if (oldDrag && canvas.hasPointerCapture(oldDrag.id)) canvas.releasePointerCapture(oldDrag.id);
  controller.clear();
  dx = dy = 0;
  jump = actionPress = false;
  actionSources.clear();
  arcade.clear();
  held.clear();
  physical.clear();
  inputAt = -Infinity;
  snow.stopAll();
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
  if (blocked || paused || !ready) return;
  visitOpen = true;
  setVisitBusy(false);
  visitCancel.disabled = false;
  visitStatus.textContent = '';
  clearInput();
  syncDisplay();
  visitDestinations.querySelector(':checked')?.focus({preventScroll: true});
});

function fillCoordinatePair(text) {
  const pair = splitCoordinatePair(text);
  if (!pair) return false;
  [latitudeInput.value, longitudeInput.value] = pair;
  visitStatus.textContent = '';
  return true;
}

for (const input of geoInputs) {
  input.addEventListener('paste', event => {
    if (fillCoordinatePair(event.clipboardData?.getData('text/plain') ?? '')) event.preventDefault();
  });
  input.addEventListener('input', () => {
    fillCoordinatePair(input.value);
    visitStatus.textContent = '';
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      visitForm.requestSubmit(geoSubmit);
    }
  });
}
geoSwap.addEventListener('click', () => {
  [latitudeInput.value, longitudeInput.value] = [longitudeInput.value, latitudeInput.value];
  visitStatus.textContent = '';
});

visitForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!visitOpen || visitSubmit.disabled) return;
  if (event.submitter === geoSubmit || (!event.submitter && geoInputs.includes(document.activeElement))) {
    const coordinates = readCoordinates(latitudeInput.value, longitudeInput.value);
    if (coordinates.invalid) {
      const invalidLatitude = coordinates.invalid === 'latitude';
      visitStatus.textContent = invalidLatitude ? 'Введите широту от −90 до 90. Дробная часть через точку.' : 'Введите долготу от −180 до 180. Дробная часть через точку.';
      (invalidLatitude ? latitudeInput : longitudeInput).focus({preventScroll: true});
      return;
    }
    geographicSelection = coordinates;
    geographicPoint = cityPoint(coordinates, geographicCoverage);
    waitForVisit(geographicPoint ? 'Проверяем готовый участок…' : 'Загружаем данные OpenStreetMap…');
    if (geographicPoint) visitTarget = 'coordinate';
    else void readOsmArea(coordinates);
    return;
  }
  geographicSelection = null;
  geographicPoint = undefined;
  visitTarget = visitForm.elements['visit-target'].value;
  if (visitTarget) waitForVisit('Проверяем опору и свободное место…');
});

function setVisitBusy(busy) {
  for (const control of [visitSubmit, geoSubmit, geoSwap, visitDestinations, ...geoInputs]) control.disabled = busy;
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
  window.addEventListener(type, event => { if (geoInputs.includes(event.target)) event.stopPropagation(); }, true);
}

visitCancel.addEventListener('click', stopVisit);

canvas.addEventListener('pointerdown', event => {
  if (blocked || paused || visitOpen || !ready || document.hidden || event.button !== 0) return;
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
window.addEventListener('pagehide', () => windAmbience.update(undefined));
window.addEventListener('pageshow', syncWind);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && visitOpen && !visitSettling) stopVisit();
  clearInput();
  if (document.hidden && visitOpen) stopVisit();
  syncWind();
});
window.addEventListener('keydown', event => {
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
  } else if (event.target === canvas && ['Space', 'KeyC', 'KeyV', 'KeyB'].includes(event.code)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'Space') jump = true;
    if (event.code === 'KeyC') pressCrouch('keyboard', event);
    if (event.code === 'KeyV') cycleArcade();
    if (event.code === 'KeyB') beginArcade('keyboard');
  }
}, true);
window.addEventListener('keyup', event => {
  physical.delete(event.code);
  if (event.code === 'KeyC') releaseCrouch('keyboard', event);
  if (event.code === 'KeyB') actionSources.delete('keyboard');
}, true);

function syncDisplay() {
  rotate.hidden = !blocked;
  canvas.hidden = blocked;
  status.hidden = blocked || ready;
  controls.hidden = blocked || !ready || paused || visitOpen;
  settingsPanel.hidden = controls.hidden;
  mapSource.hidden = blocked || !ready || !displayingArea;
  mapTrigger.hidden = controls.hidden;
  mapTrigger.setAttribute('aria-expanded', String(visitOpen));
  if (!mapTrigger.hidden) minimap.draw();
  menu.hidden = blocked || !paused;
  visitScreen.hidden = blocked || !visitOpen;
  syncWind();
}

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
  ready() {
    ready = true;
    document.body.dataset.ready = 'true';
    syncDisplay();
  },
  readControls() {
    const visitVisible = visitOpen && !blocked && !document.hidden;
    const input = {x: 0, y: 0, dx: 0, dy: 0, jump: false, crouch: false, arcadeItem, arcadeStyle: items[arcadeItem].style, actionPress: false, actionHeld: false,
      mobile: mobileProfile(), blocked: blocked || paused || visitOpen || document.hidden,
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
    if (input.blocked) return input;
    for (const key of new Set([...held, ...Array.from(physical, code => movementKeys[code])])) {
      input.x += directions[key][0];
      input.y += directions[key][1];
    }
    Object.assign(input, {dx, dy, jump, crouch: crouchLocked || crouchPress !== null, actionPress, actionHeld: actionSources.size > 0,
      interacting: !!drag || !!crouchPress || actionPress || actionSources.size > 0 || performance.now() - inputAt < 120, retryTiles});
    dx = dy = 0;
    jump = actionPress = false;
    retryTiles = false;
    return input;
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
    noticeLine.textContent = noticeText[kind] ?? '';
    retryButton.hidden = kind !== 'stream_error';
    notice.hidden = !noticeLine.textContent;
  },
  recoverInput() {
    clearInput();
  },
  reportMotion(x, z, limit, standPending, steps, recoveries, contacts) {
    this.motion = {x, z, limit, standPending, steps, recoveries, contacts,
      crouchHeld: crouchPress !== null, crouchLocked};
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
  reportHands(visible, stride, lag, gesture, cameraX, headBob) {
    this.hands = {visible, stride, lag, gesture, cameraX, headBob};
  },
  reportArcade(item, pulses, moving) {
    this.arcade = {item, pulses, moving, held: actionSources.size > 0, played: arcade.played, cuesPrepared: arcadeAudioReady};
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
    statusText.textContent = 'Для прогулки нужен браузер с WebGL 2.';
    return;
  }
  const config = {
    canvas, args: [], canvasResizePolicy: 2, emscriptenPoolSize: 8,
    ensureCrossOriginIsolationHeaders: true, executable: 'index', experimentalVK: false,
    mainPack: 'city-walk-v12-hands-1.pck', fileSizes: {'index.wasm': 37686550, 'city-walk-v12-hands-1.pck': 694560},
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
