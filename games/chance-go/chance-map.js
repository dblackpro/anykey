const MAP_LEFT = -750;
const MAP_TOP = -1250;
const PIXELS = 256;
const RANGE = 85;
const COMPASS = ['С', 'В', 'Ю', 'З'];
const ATLASES = {
  kursk: ['./city-atlas-v1.png', MAP_LEFT, MAP_TOP, 1000, 2000],
  ivanteevka: ['./regions/ivanteevka/atlas.png', -250, -250, 1500, 1000],
  moscow: ['./regions/moscow/atlas.png', -250, -250, 500, 500],
};

export function mountMinimap(canvas, {diagnostics = false} = {}) {
  const ctx = canvas.getContext('2d', {alpha: true});
  const source = new Image();
  let atlas = ATLASES.kursk;
  source.src = new URL(atlas[0], import.meta.url);
  let heading;
  let pose;
  let dirty = false;
  let area = null;
  const center = PIXELS / 2;
  const radius = center - 25;

  function draw() {
    if (!pose || canvas.hidden) return;
    dirty = false;
    const {x, z} = pose;
    ctx.clearRect(0, 0, PIXELS, PIXELS);
    ctx.save();
    ctx.translate(center, center);
    ctx.beginPath();
    ctx.arc(0, 0, center - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#172328';
    ctx.fill();
    ctx.strokeStyle = '#acc1c6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#4b5651';
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    if (area) {
      ctx.rotate(-heading);
      ctx.scale(radius / RANGE, radius / RANGE);
      ctx.translate(-x, -z);
      paintArea(ctx, area);
    } else if (source.naturalWidth) {
      ctx.rotate(-heading);
      ctx.scale(radius / RANGE, radius / RANGE);
      ctx.drawImage(source, atlas[1] - x, atlas[2] - z, atlas[3], atlas[4]);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#7f979a';
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const bearing = i * Math.PI / 8 - heading;
      const x = Math.sin(bearing);
      const y = -Math.cos(bearing);
      if (i % 4 === 0) {
        ctx.fillStyle = i === 0 ? '#f6c885' : '#f1f5f5';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(COMPASS[i / 4], x * (radius + 12), y * (radius + 12));
      } else {
        ctx.beginPath();
        ctx.moveTo(x * (radius + 7), y * (radius + 7));
        ctx.lineTo(x * (radius + (i % 2 ? 11 : 14)), y * (radius + (i % 2 ? 11 : 14)));
        ctx.strokeStyle = '#9bafb4';
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(12, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fillStyle = '#caf5ff';
    ctx.fill();
    ctx.strokeStyle = '#203b48';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
    if (diagnostics) canvas.dataset.heading = String(heading);
  }

  source.addEventListener('load', () => { dirty = true; draw(); });
  return {
    setTown(town) {
      atlas = ATLASES[town] || ATLASES.kursk;
      source.src = new URL(atlas[0], import.meta.url);
      dirty = true;
    },
    setArea(value) { area = value; dirty = true; },
    orient(x, z, yaw) {
      pose = {x, z};
      heading = -yaw;
      dirty = true;
      draw();
    },
    update(x, z, vx, vz, yaw) {
      const moving = Math.hypot(vx, vz) > 0.30;
      const next = moving ? Math.atan2(vx, -vz) : heading ?? -yaw;
      if (!dirty && pose && Math.hypot(x - pose.x, z - pose.z) < 0.22 && Math.abs(next - heading) < 0.025) return;
      pose = {x, z};
      heading = next;
      dirty = true;
      draw();
    },
    draw,
  };
}

const mapPalette = {ground: '#75828a', land: '#657670', buildings: '#455760', water: '#446477', roads: '#d5c8a9'};

export function paintArea(ctx, area, palette = mapPalette) {
  function path(points) {
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
  }
  ctx.fillStyle = palette.ground;
  ctx.fillRect(-area.radius, -area.radius, area.radius * 2, area.radius * 2);
  for (const layer of ['land', 'buildings', 'water']) {
    ctx.fillStyle = palette[layer];
    for (const polygon of area[layer]) {
      ctx.beginPath();
      for (const ring of polygon) {
        path(ring);
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
  }
  ctx.beginPath();
  for (const points of area.roads) path(points);
  ctx.strokeStyle = palette.roads;
  ctx.lineWidth = 1.65;
  ctx.stroke();
}
