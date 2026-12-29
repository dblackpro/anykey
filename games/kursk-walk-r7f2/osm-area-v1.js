const SOURCE = 'https://vector.openstreetmap.org/shortbread_v1/';
const ZOOM = 14;
const TILE_OPTIONS = {
  cacheName: 'chance-osm-shortbread-v1', limit: 1_500_000, entries: 16,
  contentType: /protobuf|vector-tile|octet-stream/i, allowEmpty: true,
};
const WEB_MERCATOR_LIMIT = 85.05112878;
const WORLD_METERS = 40075016.686;
const layers = {streets: 'roads', buildings: 'buildings', water_polygons: 'water', land: 'land'};

function checkCancelled(signal) {
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
}

export function parseCoordinates(text) {
  const parsed = text.trim().replaceAll('−', '-').match(/^([+-]?\d+(?:\.\d+)?)\s*[,;]\s*([+-]?\d+(?:\.\d+)?)$/);
  if (!parsed) return null;
  const lon = Number(parsed[1]);
  const lat = Number(parsed[2]);
  return Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? {lon, lat} : null;
}

export function cityPoint({lon, lat}, origin) {
  if (!origin) return null;
  const scale = 111195;
  const lonOffset = ((lon - origin.lon + 540) % 360) - 180;
  const x = lonOffset * scale * Math.cos(origin.lat * Math.PI / 180);
  const z = (origin.lat - lat) * scale;
  const id = `${Math.floor((x + 250) / 100)},${Math.floor((z + 250) / 100)}`;
  return origin.blocks.has(id) ? {x, z} : null;
}

async function boundedBytes(response, limit) {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) throw new Error('size');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const data = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  return data;
}

export async function readCachedTile(url, signal, options) {
  const cache = await globalThis.caches?.open(options.cacheName).catch(() => null);
  const saved = await cache?.match(url).catch(() => null);
  if (saved && Date.now() < Number(saved.headers.get('x-chance-expires'))) {
    checkCancelled(signal);
    return boundedBytes(saved, options.limit);
  }
  const response = await fetch(url, {signal, credentials: 'omit'});
  if (!response.ok) throw new Error('source');
  if (response.status === 204 ? !options.allowEmpty : !options.contentType.test(response.headers.get('content-type') ?? '')) {
    throw new Error('source');
  }
  const bytes = response.status === 204 ? new Uint8Array() : await boundedBytes(response, options.limit);
  if (!options.allowEmpty && bytes.length === 0) throw new Error('source');
  checkCancelled(signal);
  const control = response.headers.get('cache-control') ?? '';
  const maxAge = Number(control.match(/\bmax-age=(\d+)/)?.[1] ?? 604800);
  if (cache && !/\bno-store\b/.test(control)) {
    // Keep a small recent cache and use server expiry without requesting a bulk area.
    const expires = Date.now() + maxAge * 1000;
    await cache.delete(url).catch(() => {});
    await cache.put(url, new Response(bytes, {headers: {'x-chance-expires': String(expires)}})).catch(() => {});
    const keys = await cache.keys().catch(() => []);
    for (const key of keys.slice(0, Math.max(0, keys.length - options.entries))) await cache.delete(key).catch(() => {});
  }
  return bytes;
}

function tileBytes(x, y, signal) {
  const size = 2 ** ZOOM;
  const url = new URL(`${ZOOM}/${(x + size) % size}/${y}.mvt`, SOURCE).href;
  return readCachedTile(url, signal, TILE_OPTIONS);
}

function reader(bytes) {
  let at = 0;
  function number() {
    let value = 0;
    for (let shift = 0; shift < 35 && at < bytes.length; shift += 7) {
      const octet = bytes[at++];
      value += (octet & 127) * 2 ** shift;
      if (!(octet & 128)) return value;
    }
    throw new Error('malformed tile');
  }
  return {
    number,
    get more() { return at < bytes.length; },
    field() {
      const tag = number();
      const type = tag & 7;
      const id = tag >>> 3;
      if (type === 0) {
        // Feature IDs and unused tag values may exceed a 32-bit integer.
        const start = at;
        while (at < bytes.length && at - start < 10) {
          if (!(bytes[at++] & 128)) {
            let value = 0;
            if (at - start <= 5) for (let i = start; i < at; i++) value += (bytes[i] & 127) * 2 ** (7 * (i - start));
            return {id, value};
          }
        }
        throw new Error('malformed tile');
      }
      const length = type === 2 ? number() : (type === 1 ? 8 : type === 5 ? 4 : -1);
      if (length < 0 || at + length > bytes.length) throw new Error('malformed tile');
      const value = bytes.subarray(at, at + length);
      at += length;
      return {id, value};
    },
  };
}

const delta = n => (n & 1) ? -(n + 1) / 2 : n / 2;

function paths(geometry, project, type) {
  const input = reader(geometry);
  let x = 0;
  let y = 0;
  let path;
  const result = [];
  while (input.more) {
    const token = input.number();
    const command = token & 7;
    const count = token >>> 3;
    if (count < 1 || count > 9000) throw new Error('malformed geometry');
    if (command === 7) {
      if (type !== 3 || !path || count !== 1) throw new Error('malformed geometry');
      path.closed = true;
      continue;
    }
    if (command !== 1 && command !== 2) throw new Error('malformed geometry');
    for (let i = 0; i < count; i++) {
      x += delta(input.number());
      y += delta(input.number());
      if (command === 1) {
        path = [];
        result.push(path);
      }
      if (!path) throw new Error('malformed geometry');
      path.push(project(x, y));
    }
  }
  return result;
}

function overlaps(points, radius) {
  return ![0, 1].some(axis => points.every(p => p[axis] < -radius) || points.every(p => p[axis] > radius));
}

function area(points) {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    sum += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  }
  return sum;
}

function crossings(from, to, radius) {
  let start = 0;
  let end = 1;
  for (const axis of [0, 1]) {
    const change = to[axis] - from[axis];
    if (change === 0) {
      if (Math.abs(from[axis]) > radius) return null;
      continue;
    }
    const a = (-radius - from[axis]) / change;
    const b = (radius - from[axis]) / change;
    start = Math.max(start, Math.min(a, b));
    end = Math.min(end, Math.max(a, b));
    if (start >= end) return null;
  }
  const at = t => from.map((value, i) => value + (to[i] - value) * t);
  return [at(start), at(end)];
}

function cropRing(points, radius) {
  let edge = points;
  for (const axis of [0, 1]) {
    for (const sign of [-1, 1]) {
      const clipped = [];
      for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) {
        const from = edge[j];
        const to = edge[i];
        const keepFrom = sign * from[axis] <= radius;
        const keepTo = sign * to[axis] <= radius;
        if (keepFrom !== keepTo) {
          const ratio = (sign * radius - from[axis]) / (to[axis] - from[axis]);
          clipped.push(from.map((value, k) => value + (to[k] - value) * ratio));
        }
        if (keepTo) clipped.push(to);
      }
      edge = clipped;
    }
  }
  return edge;
}

function streetIsVisible(tags, keys, values, text) {
  if (!tags) return true;
  const attributes = reader(tags);
  while (attributes.more) {
    const key = keys[attributes.number()];
    const raw = values[attributes.number()];
    if (!raw || !['rail', 'tunnel', 'kind'].includes(key)) continue;
    const property = reader(raw).field();
    if ((key === 'rail' || key === 'tunnel') && property.id === 7 && property.value === 1) return false;
    if (key === 'kind' && property.id === 1 && ['runway', 'taxiway', 'rail'].includes(text.decode(property.value))) return false;
  }
  return true;
}

function decode(data, origin, tile, result) {
  const input = reader(data);
  const text = new TextDecoder();
  while (input.more) {
    const layerField = input.field();
    if (layerField.id !== 3) continue;
    const layer = reader(layerField.value);
    let name;
    let extent = 4096;
    const features = [];
    const keys = [];
    const values = [];
    while (layer.more) {
      const {id, value} = layer.field();
      if (id === 1) name = text.decode(value);
      else if (id === 2) features.push(value);
      else if (id === 3) keys.push(text.decode(value));
      else if (id === 4) values.push(value);
      else if (id === 5) extent = value;
    }
    const group = Object.prototype.hasOwnProperty.call(layers, name) ? layers[name] : null;
    if (!group || !Number.isInteger(extent) || extent <= 0) continue;
    const scale = origin.meters;
    const project = (x, y) => [
      Math.round((tile.x + x / extent - origin.x) * scale * 100) / 100,
      Math.round((tile.y + y / extent - origin.y) * scale * 100) / 100,
    ];
    for (const data of features) {
      let geometry;
      let type;
      let tags;
      const feature = reader(data);
      while (feature.more) {
        const {id, value} = feature.field();
        if (id === 2) tags = value;
        else if (id === 3) type = value;
        else if (id === 4) geometry = value;
      }
      if (!geometry || type !== (group === 'roads' ? 2 : 3)) continue;
      if (group === 'roads' && !streetIsVisible(tags, keys, values, text)) continue;
      const pieces = paths(geometry, project, type);
      let polygon;
      for (const path of pieces) {
        if (type === 2 && path.length >= 2 && overlaps(path, origin.radius)) {
          for (let i = 1; i < path.length; i++) {
            const clipped = crossings(path[i - 1], path[i], origin.radius);
            if (clipped) {
              result[group].push(clipped);
              result.vertices += 2;
            }
          }
        } else if (type === 3 && path.closed && path.length >= 3) {
          const clipped = overlaps(path, origin.radius) ? cropRing(path, origin.radius) : [];
          if (area(path) > 0) {
            polygon = clipped.length >= 3 ? [clipped] : null;
            if (polygon) {
              result[group].push(polygon);
              result.vertices += clipped.length;
            }
          } else if (polygon && clipped.length >= 3) {
            polygon.push(clipped);
            result.vertices += clipped.length;
          }
        }
        if (result.vertices > 12000) throw new Error('size');
      }
      if (result.roads.length + result.buildings.length + result.water.length + result.land.length > 1800) throw new Error('size');
    }
  }
}

export function projectArea({lon, lat}) {
  if (Math.abs(lat) > WEB_MERCATOR_LIMIT) return null;
  const zoomScale = 2 ** ZOOM;
  const angle = lat * Math.PI / 180;
  const meters = WORLD_METERS * Math.cos(angle) / zoomScale;
  const radius = Math.floor(Math.min(155, meters * 0.46));
  const x = (lon + 180) / 360 * zoomScale;
  const y = Math.max(0, Math.min(zoomScale - 0.00001, (1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2 * zoomScale));
  return {x, y, meters, radius, zoomScale};
}

export async function fetchOsmArea(coordinates, signal) {
  const projection = projectArea(coordinates);
  if (!projection) return null;
  const {x, y, meters, radius, zoomScale} = projection;
  const result = {radius, roads: [], buildings: [], water: [], land: [], vertices: 0};
  const delta = radius / meters;
  // Only tiles intersecting this explicitly requested view, up to four tiles.
  for (let row = Math.max(0, Math.floor(y - delta)); row <= Math.min(zoomScale - 1, Math.floor(y + delta)); row++) {
    for (let column = Math.floor(x - delta); column <= Math.floor(x + delta); column++) {
      const data = await tileBytes(column, row, signal);
      decode(data, {x, y, meters, radius}, {x: column, y: row}, result);
    }
  }
  checkCancelled(signal);
  return result;
}
