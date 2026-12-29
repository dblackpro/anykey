const levels = {sheltered: 0.28, open: 0.47, blizzard: 0.64};
const fadeOutMs = 360;

export function createWindAmbience(foley) {
  const media = new Audio();
  media.loop = true;
  media.preload = 'none';
  let level;
  let target;
  let current;
  let switchTimer;
  let desiredGain = 0;
  let lastGain = 0;
  let revision = 0;
  let failed = false;

  function gain(value, time = 0.12) {
    if (!level || Math.abs(value - lastGain) < 0.01) return;
    const now = level.context.currentTime;
    level.gain.setTargetAtTime(value, now, time);
    lastGain = value;
  }

  function unload() {
    clearTimeout(switchTimer);
    switchTimer = undefined;
    revision++;
    media.pause();
    if (media.hasAttribute('src')) {
      media.removeAttribute('src');
      media.load();
    }
    current = undefined;
    if (level) {
      level.gain.cancelScheduledValues(level.context.currentTime);
      level.gain.value = 0;
    }
    lastGain = 0;
  }

  function start() {
    unload();
    if (!level || !target || failed) return;
    const started = revision;
    current = target;
    media.src = new URL('./foley/wind/' + current + '.m4a', import.meta.url).href;
    media.play().then(() => {
      if (started === revision) gain(desiredGain, 0.24);
    }).catch(() => {
      if (started === revision) {
        failed = true;
        unload();
      }
    });
  }

  function update(mode, intensity = 1) {
    target = Object.hasOwn(levels, mode) ? mode : undefined;
    desiredGain = target ? levels[target] * Math.min(1, Math.max(0, intensity)) : 0;
    if (!target) {
      if (current) unload();
      return;
    }
    if (!level || failed) return;
    if (!current) start();
    else if (target === current) {
      clearTimeout(switchTimer);
      switchTimer = undefined;
      if (!media.paused) gain(desiredGain);
    } else if (switchTimer === undefined) {
      gain(0, 0.075);
      switchTimer = setTimeout(start, fadeOutMs);
    }
  }

  function unlock() {
    level ??= foley.attachMedia(media, 'weather');
    failed = false;
    if (target && !current) start();
  }

  return {update, unlock,
    get state() { return {target, current, playing: !!current && !media.paused, failed, time: media.currentTime}; }};
}
