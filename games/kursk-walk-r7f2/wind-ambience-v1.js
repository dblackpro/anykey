const levels = {sheltered: 0.28, open: 0.47, blizzard: 0.64};
const STABLE_MS = 700;
const MIN_LOADED_MS = 7000;
const FADE_SECONDS = 0.90;
const LOAD_TIMEOUT_MS = 4500;

export function createWindAmbience(foley) {
  const lanes = [makeLane(), makeLane()];
  let current;
  let transfer;
  let target;
  let targetSince = 0;
  let intensity = 1;
  let lastSwitch = -Infinity;
  let retryAt = 0;
  let needsGesture = false;
  let resuming;

  function makeLane() {
    const media = new Audio();
    media.loop = true;
    media.preload = 'none';
    return {media, level: null, mode: undefined, gain: 0};
  }

  function targetGain(lane) {
    return levels[lane.mode] * intensity;
  }

  function setGain(lane, value, smooth = false) {
    if (!lane.level || (smooth && Math.abs(value - lane.gain) < 0.008)) return;
    const parameter = lane.level.gain;
    const now = lane.level.context.currentTime;
    if (smooth) parameter.setTargetAtTime(value, now, 0.18);
    else {
      parameter.cancelScheduledValues(0);
      parameter.setValueAtTime(value, now);
    }
    lane.gain = value;
  }

  function empty(lane) {
    lane.media.pause();
    if (lane.mode) {
      lane.media.removeAttribute('src');
      lane.media.load();
    }
    lane.mode = undefined;
    setGain(lane, 0);
  }

  function clearTransfer() {
    if (!transfer) return;
    const pending = transfer;
    transfer = undefined;
    clearTimeout(pending.timer);
    pending.abort.abort();
    empty(pending.lane);
  }

  function pause() {
    clearTransfer();
    resuming = undefined;
    if (current) {
      current.media.pause();
      setGain(current, 0);
    }
  }

  function retry(error) {
    needsGesture = error?.name === 'NotAllowedError';
    retryAt = performance.now() + 1800;
  }

  function resume() {
    if (resuming) return;
    const token = {};
    resuming = token;
    const lane = current;
    void lane.media.play().then(() => {
      if (resuming === token && target) setGain(lane, targetGain(lane), true);
    }).catch(error => {
      if (resuming === token) retry(error);
    }).finally(() => {
      if (resuming === token) resuming = undefined;
    });
  }

  function whenSeeked(media, signal) {
    if (!media.seeking) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, {once: true});
      media.addEventListener('seeked', () => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, {once: true, signal});
    });
  }

  function align(lane) {
    const duration = lane.media.duration;
    if (!current || !Number.isFinite(duration) || duration <= 0) return;
    const phase = current.media.currentTime % duration;
    const distance = Math.abs(lane.media.currentTime % duration - phase);
    if (Math.min(distance, duration - distance) > 0.12) lane.media.currentTime = phase;
  }

  function promote(pending) {
    clearTimeout(pending.timer);
    if (current) empty(current);
    current = pending.lane;
    transfer = undefined;
    lastSwitch = performance.now();
    setGain(current, targetGain(current), true);
  }

  function crossfade(pending) {
    clearTimeout(pending.timer);
    if (!current) {
      promote(pending);
      return;
    }
    const now = current.level.context.currentTime;
    function ramp(lane, end, outgoing) {
      const parameter = lane.level.gain;
      const amplitude = outgoing ? parameter.value : end;
      const curve = Float32Array.from({length: 48}, (_, i) => {
        const angle = (i / 47) * Math.PI * 0.5;
        return amplitude * (outgoing ? Math.cos(angle) : Math.sin(angle));
      });
      parameter.cancelScheduledValues(0);
      parameter.setValueCurveAtTime(curve, now, FADE_SECONDS);
      lane.gain = end;
    }
    ramp(current, 0, true);
    ramp(pending.lane, targetGain(pending.lane), false);
    pending.timer = setTimeout(() => promote(pending), FADE_SECONDS * 1000 + 40);
  }

  function load(mode) {
    const lane = lanes.find(candidate => candidate !== current);
    const pending = {lane, abort: new AbortController()};
    transfer = pending;
    setGain(lane, 0);
    lane.mode = mode;
    lane.media.src = new URL('./foley/wind/' + mode + '.m4a', import.meta.url).href;
    // Leave the outgoing wind audible while the incoming wind loads and seeks.
    if (current) {
      lane.media.addEventListener('loadedmetadata', () => align(lane), {once: true, signal: pending.abort.signal});
    }
    pending.timer = setTimeout(() => {
      retry();
      clearTransfer();
    }, LOAD_TIMEOUT_MS);
    void lane.media.play().then(async () => {
      if (transfer !== pending) return;
      align(lane);
      await whenSeeked(lane.media, pending.abort.signal);
      if (transfer === pending) crossfade(pending);
    }).catch(error => {
      if (transfer !== pending) return;
      retry(error);
      clearTransfer();
    });
  }

  function reconcile() {
    if (!target || !lanes[0].level || transfer || needsGesture || performance.now() < retryAt) return;
    if (!current) load(target);
    else if (current.media.paused) resume();
    else {
      if (!resuming) setGain(current, targetGain(current), true);
      const now = performance.now();
      if (target !== current.mode && now - targetSince >= STABLE_MS && now - lastSwitch >= MIN_LOADED_MS) {
        load(target);
      }
    }
  }

  function update(mode, volume = 1) {
    const next = Object.hasOwn(levels, mode) ? mode : undefined;
    const changed = next !== target;
    if (changed) targetSince = performance.now();
    target = next;
    intensity = Math.min(1, Math.max(0, volume));
    if (!target) {
      if (changed) pause();
    } else {
      reconcile();
    }
  }

  function unlock() {
    for (const lane of lanes) lane.level ??= foley.attachMedia(lane.media, 'weather');
    if (needsGesture) {
      needsGesture = false;
      retryAt = 0;
    }
    reconcile();
  }

  return {update, unlock,
    get state() {
      return {target, current: current?.mode, playing: !!target && !!current && !current.media.paused,
        failed: needsGesture, time: current?.media.currentTime ?? 0};
    }};
}
