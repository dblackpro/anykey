/** Portable Web Audio player. Call unlock from a click/pointer/key gesture. */
export function createFoley({ root = new URL('./', import.meta.url), context, maxVoices = 4 } = {}) {
  const capacity = Math.max(1, Math.min(4, Math.floor(maxVoices) || 4));
  let audio = context;
  let output;
  let manifest;
  let disposed = false;
  const active = [];
  const cached = new Map();
  const last = new Map();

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
      output.gain.value = 0.74;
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

  function release(voice) {
    const index = active.indexOf(voice);
    if (index !== -1) active.splice(index, 1);
    voice.source.disconnect();
    voice.level.disconnect();
  }

  function play(event) {
    if (disposed || audio?.state !== 'running') return false;
    const entry = cached.get(event);
    if (!entry?.buffers?.length) return false;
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
    if (active.length >= capacity) {
      const oldest = active.shift();
      oldest.source.stop();
      release(oldest);
    }
    const source = audio.createBufferSource();
    const level = audio.createGain();
    const footstep = event.startsWith('snow_');
    source.buffer = entry.buffers[index];
    source.playbackRate.value = footstep ? 0.98 + Math.random() * 0.04 : 1;
    level.gain.value = footstep ? 0.90 + Math.random() * 0.13 : 1;
    source.connect(level).connect(output);
    const voice = { source, level };
    source.onended = () => release(voice);
    active.push(voice);
    source.start();
    return true;
  }

  function stopAll() {
    for (const voice of active.splice(0)) {
      voice.source.stop();
      release(voice);
    }
  }

  function dispose() {
    disposed = true;
    stopAll();
    cached.clear();
    output?.disconnect();
    if (!context && audio?.state !== 'closed') audio?.close();
  }

  return { unlock, prepare, registerCue, play, stopAll, dispose, get activeVoices() { return active.length; } };
}
