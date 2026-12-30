// The list follows the Godot foreground slots. Styles reuse the existing cosmetic cues.
export const items = [
  {label: 'Пустые руки', style: 0},
  {label: 'Нож', style: 1},
  {label: 'Револьвер № 3', style: 2},
  {label: 'Пистолет № 9', style: 2},
  {label: 'Пистолет № 10', style: 2},
  {label: 'Ружьё № 12', style: 2},
  {label: 'Ружьё № 17', style: 2},
  {label: 'Автомат № 22', style: 3},
  {label: 'Карабин № 34', style: 4},
];
const rate = 22050;
const timbres = [
  {time: .10, tone: 104, end: 78, air: .19, level: .19},
  {time: .115, tone: 381, end: 254, air: .16, level: .16},
  {time: .095, tone: 240, end: 126, air: .10, level: .21},
  {time: .080, tone: 178, end: 102, air: .12, level: .18},
  {time: .11, tone: 262, end: 347, air: .035, level: .16},
  {time: .055, tone: 325, end: 180, air: .07, level: .09},
];

function renderCue({time, tone, end, air, level}, seed) {
  const samples = new Float32Array(Math.round(time * rate));
  let phase = 0;
  let noise = 0;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise = noise * 0.76 + (seed / 2147483648 - 1) * 0.24;
    const progress = i / samples.length;
    const envelope = Math.min(1, i / 55) * (1 - progress) ** 2.4;
    const frequency = tone + (end - tone) * progress;
    phase += frequency * Math.PI * 2 / rate;
    samples[i] = envelope * (level * (Math.sin(phase) * .75 + Math.sin(phase * 2) * .17) + air * noise);
  }
  return samples;
}

export function prepareArcadeCues(foley) {
  timbres.forEach((timbre, index) => foley.registerCue(`arcade_${index}`, renderCue(timbre, index + 319), rate));
}

export function mountArcadeCues(root, foley, canPlay) {
  const hud = document.getElementById('arcade-item');
  const value = hud.querySelector('span');
  const infinity = hud.querySelector('b');
  const effects = document.getElementById('arcade-cues');
  const spark = effects.querySelector('.arcade-spark');
  const pieces = [...effects.querySelectorAll('i')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let animations = [];
  let delayed;
  let played = 0;
  let announcement;

  function playCue(index) {
    if (!foley.play(`arcade_${index}`, {channel: index === 5 ? 'interface' : 'action'})) delayed = {index, time: performance.now()};
    else {
      delayed = undefined;
      played++;
    }
  }

  function clearEffects() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function select(index, audible = false) {
    const item = items[index];
    value.textContent = item.label;
    infinity.hidden = item.style < 2;
    hud.dataset.item = String(index);
    root.removeAttribute('data-arcade-frame');
    if (audible) {
      playCue(5);
      clearTimeout(announcement);
      hud.hidden = false;
      announcement = setTimeout(hideAnnouncement, 1250);
    }
  }

  function play(index, x, y) {
    if (!canPlay()) return;
    const style = items[index].style;
    playCue(style);
    clearEffects();
    if (style === 4) {
      root.toggleAttribute('data-arcade-frame');
      return;
    }
    if (reduced.matches || typeof spark.animate !== 'function') return;
    effects.style.setProperty('--cue-x', `${Math.min(96, Math.max(4, x * 100))}%`);
    effects.style.setProperty('--cue-y', `${Math.min(93, Math.max(8, y * 100))}%`);
    effects.dataset.cue = String(style);
    if (style >= 2) {
      animations.push(spark.animate([{opacity: .37, transform: 'scale(.68)'}, {opacity: 0, transform: 'scale(1.16)'}], {duration: 105, easing: 'ease-out'}));
      animations.push(pieces[0].animate([
        {opacity: .76, transform: 'translate(6px, 1px) rotate(18deg) scale(1.65,.85)'},
        {opacity: 0, transform: 'translate(26px, 8px) rotate(74deg) scale(.8,.65)'},
      ], {duration: 165, easing: 'ease-out'}));
    }
    for (let i = style >= 2 ? 1 : 0; i < pieces.length; i++) {
      const direction = 3.2 + i * .42;
      const radius = 9 + (i % 3) * 6;
      const dx = Math.cos(direction) * radius;
      const dy = Math.sin(direction) * radius;
      animations.push(pieces[i].animate([
        {opacity: .56, transform: 'translate(0,0) scale(.8)'},
        {opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${i * 13 + 36}deg) scale(.4)`},
      ], {duration: 155 + i * 18, easing: 'ease-out'}));
    }
  }

  function flush() {
    const cue = delayed;
    delayed = undefined;
    if (cue && canPlay() && performance.now() - cue.time < 235 &&
        foley.play(`arcade_${cue.index}`, {channel: cue.index === 5 ? 'interface' : 'action'})) played++;
  }

  function hideAnnouncement() {
    clearTimeout(announcement);
    hud.hidden = true;
  }

  function clear() {
    clearEffects();
    hideAnnouncement();
    delayed = undefined;
    root.removeAttribute('data-arcade-frame');
  }

  return {hud, select, play, flush, clear, get played() { return played; }};
}
