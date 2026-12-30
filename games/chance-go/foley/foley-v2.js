/** Portable Web Audio player. Call unlock from a click/pointer/key gesture. */
export function createFoley({ root = new URL('./', import.meta.url), context, maxVoices = 4 } = {}) {
  const capacity = Math.max(1, Math.min(4, Math.floor(maxVoices) || 4));
  let audio = context;
  let output;
  let weatherOutput;
  let manifest;
  let disposed = false;
  const active = [];
  const cached = new Map();
  const buses = new Map();
  const last = new Map();
  const playedFiles = new Map();
  const volume = {master: 1, steps: 1, action: 1, breath: 1, weather: 1, interface: 1, music: 1};

  function setVolumes(values) {
    for (const key of Object.keys(volume)) {
      if (Number.isFinite(values[key])) volume[key] = Math.max(0, Math.min(1, values[key]));
    }
    if (output) output.gain.value = 0.74 * volume.master;
    if (weatherOutput) weatherOutput.gain.value = 0.74 * volume.master;
    for (const [channel, bus] of buses) bus.gain.value = volume[channel];
  }

  function channelBus(channel) {
    if (!buses.has(channel)) {
      const bus = audio.createGain();
      bus.gain.value = volume[channel];
      if (channel === 'weather' || channel === 'music') {
        // Continuous tracks stay outside the transient limiter.
        if (!weatherOutput) {
          weatherOutput = audio.createGain();
          weatherOutput.gain.value = 0.74 * volume.master;
          weatherOutput.connect(audio.destination);
        }
        bus.connect(weatherOutput);
      } else {
        bus.connect(output);
      }
      buses.set(channel, bus);
    }
    return buses.get(channel);
  }

  function attachMedia(media, channel) {
    if (!output || disposed) return null;
    const level = audio.createGain();
    level.gain.value = 0;
    audio.createMediaElementSource(media).connect(level).connect(channelBus(channel));
    return level;
  }

  async function fetchChecked(relative) {
    const response = await fetch(new URL(relative, root));
    if (!response.ok) throw new Error(`Foley ${response.status}: ${relative}`);
    return response;
  }

  async function unlock() {
    if (disposed) return false;
    if (!audio) {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return false;
      audio = new Audio();
    }
    if (!output) {
      output = audio.createGain();
      output.gain.value = 0.74 * volume.master;
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 14;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      output.connect(limiter).connect(audio.destination);
    }
    if (audio.state !== 'running') await audio.resume();
    return true;
  }

  async function prepare(events = ['snow_packed', 'snow_powder']) {
    if (!audio || disposed) throw new Error('Unlock Foley from a user gesture first');
    manifest ??= fetchChecked('manifest.json').then(response => response.json()).catch(error => {
      manifest = undefined;
      throw error;
    });
    const index = await manifest;
    if (index.version !== 1) throw new Error('Unsupported Foley manifest');
    await Promise.all(events.map(event => {
      if (cached.has(event)) return cached.get(event).promise;
      if (!index.events[event]?.length) throw new Error(`Unknown Foley event: ${event}`);
      const entry = { bag: [] };
      entry.promise = Promise.all(index.events[event].map(async row => {
        const response = await fetchChecked(row.file);
        return audio.decodeAudioData(await response.arrayBuffer());
      })).then(buffers => { entry.buffers = buffers; }).catch(error => {
        cached.delete(event);
        throw error;
      });
      cached.set(event, entry);
      return entry.promise;
    }));
  }

  function registerCue(event, samples, rate) {
    if (!audio || disposed) return false;
    if (cached.has(event)) return true;
    const buffer = audio.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    cached.set(event, {buffers: [buffer], bag: []});
    return true;
  }

  async function prepareSprite(response, mapping) {
    if (!audio || disposed) throw new Error('Unlock Foley before preparing its sprite');
    const buffer = await audio.decodeAudioData(await response.arrayBuffer());
    if (disposed) return;
    for (const [event, regions] of Object.entries(mapping)) {
      if (regions.some(([offset, duration]) => offset < 0 || duration <= 0 || offset + duration > buffer.duration + 0.001)) {
        throw new Error('Audio sprite region is out of bounds');
      }
      cached.set(event, {buffers: regions.map(() => buffer), regions, bag: []});
    }
  }

  function registerStream(event, files) {
    if (!cached.has(event) && files.length) {
      cached.set(event, {files: [...files], bag: [], recent: [], ready: [], retryAt: 0});
    }
  }

  function warmStream(event) {
    const entry = cached.get(event);
    if (!audio || disposed || !entry?.files || volume.steps === 0 || volume.master === 0) return;
    if (entry.pending || entry.ready.length >= 2 || performance.now() < entry.retryAt) return entry.pending;
    if (!entry.bag.length) entry.bag = entry.files.map((_, index) => index);
    const excluded = [...entry.recent, ...entry.ready.map(item => item.index)];
    const candidates = entry.bag.filter(index => !excluded.includes(index));
    if (!candidates.length) {
      // Start a new bag while still excluding the previous two contacts.
      entry.bag = entry.files.map((_, index) => index).filter(index => !excluded.includes(index));
      candidates.push(...entry.bag);
    }
    if (!candidates.length) return;
    const index = candidates[Math.floor(Math.random() * candidates.length)];
    entry.bag = entry.bag.filter(value => value !== index);
    entry.pending = fetchChecked(entry.files[index]).then(async response => {
      const buffer = await audio.decodeAudioData(await response.arrayBuffer());
      if (!disposed) entry.ready.push({index, buffer});
    }).catch(() => {
      entry.bag.push(index);
      entry.retryAt = performance.now() + 900;
    }).finally(() => { entry.pending = undefined; });
    return entry.pending;
  }

  function release(voice) {
    const index = active.indexOf(voice);
    if (index !== -1) active.splice(index, 1);
    voice.source.disconnect();
    voice.level.disconnect();
  }

  function chooseClip(event, entry) {
    if (entry?.files) {
      const clip = entry.ready.shift();
      if (clip) entry.recent = [...entry.recent, clip.index].slice(-2);
      void warmStream(event);
      return clip ? {buffer: clip.buffer, file: entry.files[clip.index]} : null;
    }
    if (!entry?.buffers?.length) return null;
    if (!entry.bag.length) {
      entry.bag = entry.buffers.map((_, index) => index);
      for (let i = entry.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [entry.bag[i], entry.bag[j]] = [entry.bag[j], entry.bag[i]];
      }
      const end = entry.bag.length - 1;
      if (end > 0 && entry.bag[end] === last.get(event)) {
        [entry.bag[end], entry.bag[0]] = [entry.bag[0], entry.bag[end]];
      }
    }
    const index = entry.bag.pop();
    last.set(event, index);
    return {buffer: entry.buffers[index], file: null, region: entry.regions?.[index]};
  }

  function retire(voice, fade = 0) {
    const at = audio.currentTime;
    const index = active.indexOf(voice);
    if (index >= 0) active.splice(index, 1);
    if (fade > 0) {
      voice.level.gain.setValueAtTime(voice.level.gain.value, at);
      voice.level.gain.linearRampToValueAtTime(0, at + fade);
    }
    voice.source.stop(at + fade);
  }

  function play(event, {channel = 'steps', exclusive = false, gain = 1, group = 'game'} = {}) {
    if (disposed || audio?.state !== 'running' || volume.master === 0 || !volume[channel]) return false;
    const clip = chooseClip(event, cached.get(event));
    if (!clip) return false;
    if (exclusive) for (const voice of [...active]) if (voice.channel === channel) retire(voice, 0.008);
    if (active.length >= capacity) {
      retire(active[0]);
    }
    const source = audio.createBufferSource();
    const level = audio.createGain();
    const footstep = event.startsWith('snow_');
    source.buffer = clip.buffer;
    source.playbackRate.value = footstep ? 0.98 + Math.random() * 0.04 : 1;
    level.gain.value = gain * (footstep ? 0.90 + Math.random() * 0.13 : 1);
    source.connect(level).connect(channelBus(channel));
    const voice = {source, level, channel, group};
    source.onended = () => release(voice);
    active.push(voice);
    if (clip.region) source.start(0, ...clip.region);
    else source.start();
    playedFiles.set(event, clip.file);
    return true;
  }

  function stopAll(group) {
    for (const voice of [...active]) {
      if (!group || voice.group === group) retire(voice);
    }
  }

  function dispose() {
    disposed = true;
    stopAll();
    cached.clear();
    output?.disconnect();
    weatherOutput?.disconnect();
    if (!context && audio?.state !== 'closed') audio?.close();
  }

  return {unlock, prepare, prepareSprite, registerCue, registerStream, warmStream, setVolumes, play, stopAll, dispose, attachMedia,
    get activeVoices() { return active.length; }, lastFile: event => playedFiles.get(event)};
}
