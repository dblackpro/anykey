// Geometry, colors and reference layout from AnyKey DAO game.js at b764a99daa12b64a580adb2c36266e76508bfa86.
export const version = '1.1.0';

const width = 1000;
const height = 563;
const padSize = 170;
const faceSize = 62;
const directions = [
  ['up', 1, 0, 0], ['right', 2, 1, Math.PI / 2],
  ['down', 1, 2, Math.PI], ['left', 0, 1, -Math.PI / 2],
  ['up-left', 0, 0, -Math.PI / 4], ['up-right', 2, 0, Math.PI / 4],
  ['down-left', 0, 2, -3 * Math.PI / 4], ['down-right', 2, 2, 3 * Math.PI / 4],
];
const faces = [
  ['D', 'triangle', 0.5, 0.25 - 0.96],
  ['C', 'square', 0.5 - 0.96, 0.25],
  ['B', 'circle', 0.5 + 0.96, 0.25],
  ['A', 'cross', 0.5, 0.25 + 0.96],
];

function layout(w, h) {
  const scale = Math.min(w / width, h / height);
  const d = padSize / 3;
  const x = 21;
  const y = h / scale - (height - 346);
  const xFace = w / scale - 20 - faceSize * (0.5 + 0.96) - faceSize;
  const yFace = h / scale - 25 - faceSize * (0.5 + 0.96) - 0.75 * faceSize;
  return {
    scale, x, y,
    arrows: directions.map(([key, col, row, angle]) => ({
      key, angle, x: x + col * d, y: y + row * d, size: d,
      cx: x + (col + 0.5) * d, cy: y + (row + 0.5) * d,
    })),
    faces: faces.map(([key, shape, ox, oy]) => ({key, shape, x: xFace + ox * faceSize, y: yFace + oy * faceSize, size: faceSize})),
  };
}

function outline(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.stroke();
}

function paintDpad(ctx, layout, isHeld) {
  const {x, y} = layout;
  const d = padSize / 3;
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  outline(ctx, [
    [x + d, y], [x + d * 2, y], [x + d * 2, y + d], [x + padSize, y + d],
    [x + padSize, y + d * 2], [x + d * 2, y + d * 2], [x + d * 2, y + padSize],
    [x + d, y + padSize], [x + d, y + d * 2], [x, y + d * 2], [x, y + d], [x + d, y + d],
  ]);
  for (const arrow of layout.arrows) {
    ctx.save();
    ctx.translate(arrow.cx, arrow.cy);
    ctx.rotate(arrow.angle);
    ctx.lineWidth = isHeld(arrow.key) ? 3 : 2;
    if (arrow.key.includes('-')) {
      const w = d * 0.29;
      const h = d * 0.38;
      const k = d * 0.09;
      outline(ctx, [[-w + k, -h], [w - k, -h], [w, -h + k], [w, h - k],
        [w - k, h], [-w + k, h], [-w, h - k], [-w, -h + k]]);
    }
    const q = d * 0.22;
    outline(ctx, [[0, -q], [q, q * 0.7], [-q, q * 0.7]]);
    ctx.restore();
  }
  ctx.restore();
}

function paintFaceIcon(ctx, shape, x, y, r, active) {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, r * 0.16) + (active ? 1 : 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (shape === 'triangle') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.92, y + r * 0.66);
    ctx.lineTo(x - r * 0.92, y + r * 0.66);
    ctx.closePath();
  } else if (shape === 'square') {
    ctx.rect(x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
  } else if (shape === 'circle') {
    ctx.arc(x, y, r * 0.84, 0, Math.PI * 2);
  } else {
    const q = r * 0.69;
    ctx.moveTo(x - q, y - q);
    ctx.lineTo(x + q, y + q);
    ctx.moveTo(x + q, y - q);
    ctx.lineTo(x - q, y + q);
  }
  ctx.stroke();
  ctx.restore();
}

function paintFaces(ctx, layout, isHeld) {
  for (const face of layout.faces) {
    const x = face.x + face.size / 2;
    const y = face.y + face.size / 2;
    const active = isHeld(face.key);
    ctx.save();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = active ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(x, y, face.size / 2 - 1.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    paintFaceIcon(ctx, face.shape, x, y, face.size * 0.235, active);
  }
}

export function mountAnyKeyController(root, {labels = {}, onInput = () => {}, onTap = () => {}, onPause} = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'anykey-art';
  canvas.setAttribute('aria-hidden', 'true');
  root.append(canvas);
  const ctx = canvas.getContext('2d');
  const pointers = new Map();
  const buttons = new Map();
  const isHeld = key => [...pointers.values()].some(pointer => pointer.key === key);
  let geometry;
  let ratio = 1;

  function draw() {
    if (!geometry) return;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(ratio * geometry.scale, ratio * geometry.scale);
    paintDpad(ctx, geometry, isHeld);
    paintFaces(ctx, geometry, isHeld);
  }

  function change(pointer, key, event) {
    const old = pointer.key;
    if (old === key) return;
    const active = key && isHeld(key);
    pointer.key = key;
    if (old && !isHeld(old)) onInput(old, false, event);
    if (key && !active) onInput(key, true, event);
    draw();
  }

  function end(id, event, tap = false) {
    const pointer = pointers.get(id);
    if (!pointer) return;
    const key = pointer.key;
    change(pointer, null, event);
    pointers.delete(id);
    if (typeof id === 'number' && pointer.button.hasPointerCapture(id)) pointer.button.releasePointerCapture(id);
    if (tap && key) onTap(key, event);
  }

  function hit(event) {
    const button = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-anykey]');
    return button?.parentNode === root ? button.dataset.anykey : null;
  }

  function addButton(key, round) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = round ? 'anykey-hit anykey-round' : 'anykey-hit';
    button.dataset.anykey = key;
    button.setAttribute('aria-label', labels[key] ?? key);
    root.append(button);
    buttons.set(key, button);
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      const pointer = {button, key: null};
      pointers.set(event.pointerId, pointer);
      change(pointer, key, event);
    });
    button.addEventListener('pointermove', event => {
      const pointer = pointers.get(event.pointerId);
      if (round || !pointer) return;
      const next = hit(event);
      change(pointer, next && buttons.get(next).classList.contains('anykey-round') ? null : next, event);
    });
    button.addEventListener('pointerup', event => end(event.pointerId, event, hit(event) === key));
    button.addEventListener('pointercancel', event => end(event.pointerId, event));
    button.addEventListener('lostpointercapture', event => end(event.pointerId, event));
    for (const name of ['keydown', 'keyup']) {
      button.addEventListener(name, event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        if (name === 'keyup') end(button, event, true);
        else if (!pointers.has(button)) {
          const pointer = {button, key: null};
          pointers.set(button, pointer);
          change(pointer, key, event);
        }
      });
    }
    button.addEventListener('blur', event => end(button, event));
  }

  for (const [key] of directions) addButton(key, false);
  for (const [key] of faces) addButton(key, true);

  let pause;
  if (onPause) {
    pause = document.createElement('div');
    pause.className = 'anykey-pause';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'PAUSE';
    button.setAttribute('aria-label', 'Пауза');
    button.addEventListener('pointerup', event => { if (event.button === 0) onPause(event); });
    button.addEventListener('click', event => { if (event.detail === 0) onPause(event); });
    pause.append(button);
    root.append(pause);
  }

  const observer = new ResizeObserver(() => {
    const {clientWidth: w, clientHeight: h} = root;
    if (!w || !h) return;
    ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    geometry = layout(w, h);
    for (const box of [...geometry.arrows, ...geometry.faces]) {
      const button = buttons.get(box.key);
      button.style.left = `${box.x * geometry.scale}px`;
      button.style.top = `${box.y * geometry.scale}px`;
      button.style.width = button.style.height = `${box.size * geometry.scale}px`;
    }
    draw();
  });
  observer.observe(root);

  function clear() {
    for (const id of pointers.keys()) end(id);
  }

  return {clear, focusPause() { pause?.firstElementChild.focus({preventScroll: true}); }, destroy() {
    clear();
    observer.disconnect();
    canvas.remove();
    pause?.remove();
    for (const button of buttons.values()) button.remove();
  }};
}

export function setupAnyKeySurface(root, {onBlocked = () => {}, requestHostFullscreen = () => false} = {}) {
  const portrait = window.matchMedia('(orientation: portrait)');
  const listeners = new AbortController();
  const options = {signal: listeners.signal};
  let requesting = false;
  let blocked;

  function update() {
    const next = portrait.matches;
    if (next === blocked) return;
    blocked = next;
    root.dataset.orientation = next ? 'portrait' : 'landscape';
    onBlocked(next);
  }

  for (const event of ['selectstart', 'copy', 'cut', 'contextmenu', 'dragstart']) {
    root.addEventListener(event, e => e.preventDefault(), {...options, capture: true});
  }
  portrait.addEventListener('change', update, options);
  window.addEventListener('pageshow', update, options);
  update();

  return {
    get blocked() { return blocked; },
    async requestDisplay() {
      if (requesting) return;
      requesting = true;
      try {
        const request = root.requestFullscreen || root.webkitRequestFullscreen;
        let hostHandled = false;
        try { hostHandled = requestHostFullscreen(); } catch { /* Continue with browser fullscreen. */ }
        if (!hostHandled && !document.fullscreenElement && !document.webkitFullscreenElement && request) {
          try { await request.call(root); } catch { /* Continue with device rotation. */ }
        }
        try { await screen.orientation?.lock?.('landscape'); } catch { /* Continue with device rotation. */ }
      } finally {
        requesting = false;
        update();
      }
    },
    destroy() {
      listeners.abort();
      delete root.dataset.orientation;
    },
  };
}
