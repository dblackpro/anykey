const audioRoot = new URL('./audio/', import.meta.url);
const cueVolumes = {
  wake: ['breath', 0.60], release: ['interface', 0.78], console: ['interface', 0.66],
  receiver: ['interface', 0.57], coat: ['interface', 0.82], pack: ['interface', 0.75],
  hatch: ['interface', 0.67], hatch_open: ['interface', 0.79], outside: ['weather', 0.48],
  photo_select: ['interface', 0.70], avatar_working: ['interface', 0.59],
  avatar_confirm: ['interface', 0.73], error: ['interface', 0.67],
  gear_select: ['interface', 0.68], profile_confirm: ['interface', 0.69],
};
const tracks = {
  cabin: {file: 'cabin.m4a', level: 0.32, loop: true},
  menu: {file: 'menu.m4a', level: 0.64, loop: true},
  walk: {file: 'snow-city.m4a', level: 0.64, loop: true},
  reveal: {file: 'mytishchi.m4a', level: 0.80, loop: false},
};

function layer(foley, channel, fade) {
  let arrived;
  let current;
  let outgoing;
  let requested;
  let muted = true;

  function setGain(track, value, time = fade) {
    const now = track.gain.context.currentTime;
    const gain = track.gain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(value, now + time);
  }

  function release(track) {
    if (!track) return;
    clearTimeout(track.timer);
    track.media.pause();
    track.media.removeAttribute('src');
    track.media.load();
    track.gain.disconnect();
  }

  function retire(track) {
    release(outgoing);
    outgoing = track;
    if (!track) return;
    setGain(track, 0);
    track.timer = setTimeout(() => {
      if (outgoing !== track) return;
      release(track);
      outgoing = undefined;
    }, fade * 1000 + 40);
  }

  function playReady(track) {
    if (!track || track.busy || track.media.ended) return;
    track.busy = true;
    void track.media.play().then(() => {
      if (muted || requested !== track.id || (arrived !== track && current !== track)) return;
      if (arrived === track) {
        retire(current);
        current = track;
        arrived = undefined;
      }
      setGain(track, tracks[track.id].level);
    }).catch(() => {
      // Another trusted gesture can resume playback after browser autoplay restrictions.
    }).finally(() => { track.busy = false; });
  }

  function advance() {
    if (muted || !requested) return;
    if (current?.id === requested) {
      if (current.media.paused && !current.media.ended) playReady(current);
      return;
    }
    if (!arrived) {
      const media = new Audio();
      const gain = foley.attachMedia(media, channel);
      if (!gain) return;
      const config = tracks[requested];
      media.preload = 'none';
      media.loop = config.loop;
      media.src = new URL(config.file, audioRoot).href;
      arrived = {id: requested, media, gain};
    }
    playReady(arrived);
  }

  return {
    update(next, paused) {
      if (next === requested && paused === muted) return;
      requested = next;
      muted = paused;
      if (arrived && (paused || arrived.id !== requested)) {
        release(arrived);
        arrived = undefined;
      }
      if (paused) {
        release(outgoing);
        outgoing = undefined;
        if (current) {
          current.media.pause();
          setGain(current, 0, 0);
        }
      } else if (!requested) {
        retire(current);
        current = undefined;
      } else {
        advance();
      }
    },
    unlock: advance,
    get state() {
      return current ? {id: current.id, playing: !current.media.paused,
        position: current.media.currentTime, duration: current.media.duration, loop: current.media.loop} : null;
    },
  };
}

export function createEpisodeAudio(foley) {
  const music = layer(foley, 'music', 0.95);
  const atmosphere = layer(foley, 'weather', 0.80);
  const history = [];
  let ready;
  let prepared;
  let unlocked = false;
  let state = {paused: true};
  let generation = 0;
  let lastCue = -Infinity;

  async function get(name) {
    const response = await fetch(new URL(name, audioRoot));
    if (!response.ok) throw new Error('Episode audio could not be loaded');
    return response;
  }

  function prepare() {
    prepared ??= Promise.all([get('actions.m4a'), get('cues.json').then(response => response.json())])
      .then(([audio, index]) => foley.prepareSprite(audio,
        Object.fromEntries(Object.entries(index).map(([key, regions]) => ['episode:' + key, regions]))))
      .then(() => { ready = true; }).catch(() => { prepared = undefined; });
    return prepared;
  }

  function canPlay(channel) {
    return unlocked && !state.paused && state.settings.volumeMaster > 0 &&
      state.settings[{breath: 'volumeBreath', interface: 'volumeInterface', weather: 'volumeWeather'}[channel]] > 0;
  }

  function update(next) {
    const {mode, profile, chooser, settings, paused} = next;
    const master = settings.volumeMaster > 0;
    if (paused && !state.paused) {
      generation++;
      foley.stopAll('episode');
    }
    state = next;
    const theme = mode === 'done' ? 'reveal' : profile || chooser ? 'menu' : mode === 'module' ? undefined : 'walk';
    music.update(theme, paused || !master || !settings.music || settings.volumeMusic === 0);
    atmosphere.update(mode === 'module' ? 'cabin' : undefined,
      paused || !master || !settings.wind || settings.volumeWeather === 0);
    if (unlocked && !paused && (mode === 'module' || profile) && !ready) void prepare();
  }

  function cue(kind) {
    const mix = cueVolumes[kind];
    if (!mix || !canPlay(mix[0])) return;
    const marker = generation;
    const queued = performance.now();
    function play() {
      if (!ready || marker !== generation || !canPlay(mix[0]) || performance.now() - queued > 1100) return;
      if (kind === 'gear_select' && queued - lastCue < 65) return;
      if (foley.play('episode:' + kind, {channel: mix[0], gain: mix[1], group: 'episode'})) {
        lastCue = queued;
        history.push(kind);
        if (history.length > 32) history.shift();
      }
    }
    if (ready) play();
    else void prepare().then(play);
  }

  return {
    update, cue,
    unlock() {
      unlocked = true;
      music.unlock();
      atmosphere.unlock();
    },
    get state() { return {music: music.state, cabin: atmosphere.state, cues: [...history]}; },
  };
}
