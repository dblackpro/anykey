// AnyKey Pulse NES noise channel. Reuse its 15-bit shift register for an original snow step.
export function createSnowNoise() {
  let context;
  let noise;
  let nextStep = 0;
  let played = 0;
  const voices = new Set();

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!context) {
        context = new Audio();
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.21), context.sampleRate);
        const samples = noise.getChannelData(0);
        let lfsr = 0x5ca7;
        for (let i = 0; i < samples.length; i++) {
          lfsr = (lfsr >> 1) | (((lfsr ^ (lfsr >> 1)) & 1) << 14);
          samples[i] = lfsr & 1 ? 1 : -1;
        }
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* The browser may defer audio until a later gesture. */ }
  }

  function step(quiet) {
    if (context?.state !== 'running' || document.hidden || context.currentTime < nextStep) return;
    const time = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = played % 2 ? 0.92 : 1;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.frequency.exponentialRampToValueAtTime(920, time + 0.14);
    filter.Q.value = 0.78;
    const envelope = context.createGain();
    const peak = quiet ? 0.07 : 0.12;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(peak, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(peak * 0.25, time + 0.049);
    envelope.gain.linearRampToValueAtTime(peak * 0.48, time + 0.064);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    source.connect(filter).connect(envelope).connect(context.destination);
    voices.add(source);
    source.addEventListener('ended', () => voices.delete(source), {once: true});
    source.start(time);
    source.stop(time + 0.15);
    nextStep = time + 0.09;
    played++;
  }

  function stop() {
    for (const voice of voices) voice.stop();
    voices.clear();
    nextStep = 0;
  }

  return {unlock, step, stop, get played() { return played; }};
}
