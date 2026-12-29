const PIXELS = 256;
const RANGE = 85;
const COMPASS = ['С', 'В', 'Ю', 'З'];

export function mountMinimap(canvas, {diagnostics = false} = {}) {
  const ctx = canvas.getContext('2d', {alpha: true});
  let heading;
  let pose;
  let dirty = false;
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
    ctx.rotate(-heading);
    ctx.scale(radius / RANGE, radius / RANGE);
    ctx.translate(-x, -z);
    paintTrails(ctx, x, z);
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

  return {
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

function paintTrails(ctx, x, z) {
  const span = RANGE + 32;
  ctx.strokeStyle = '#b2ad89';
  ctx.lineWidth = 5.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let lane = Math.floor((x - span) / 126); lane <= Math.ceil((x + span) / 126); lane++) {
    for (let offset = -span; offset <= span; offset += 3) {
      const north = z + offset;
      const east = lane * 126 + 8 * Math.sin(north / 64) + 4 * Math.sin(north / 27);
      if (offset === -span) ctx.moveTo(east, north);
      else ctx.lineTo(east, north);
    }
  }
  for (let lane = Math.floor((z - span) / 154); lane <= Math.ceil((z + span) / 154); lane++) {
    for (let offset = -span; offset <= span; offset += 3) {
      const east = x + offset;
      const north = lane * 154 + 22 + 8 * Math.sin(east / 77) - 5 * Math.sin(east / 31);
      if (offset === -span) ctx.moveTo(east, north);
      else ctx.lineTo(east, north);
    }
  }
  ctx.stroke();
}
