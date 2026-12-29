import {readCachedTile} from './osm-area-v1.js?v=relief-1';
import {paintArea} from './city-map-v3.js?v=relief-1';

const TILE_SIZE = 512;
const MAX_ZOOM = 10;
const MIN_SAMPLE_SPACING = 45;
const GRID = 21;
const OPTIONS = {cacheName: 'chance-relief-mapterhorn-v1', entries: 12, limit: 1024 * 1024, contentType: /image\/webp/i, allowEmpty: false};
const SNOW = {ground: '#9ba6ac', land: '#929f9e', buildings: '#606b72', water: '#506d79', roads: '#77848b'};

export class ReliefUnavailable extends Error {}

function canvas2D(size, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return {canvas, ctx: canvas.getContext('2d', {alpha: true, willReadFrequently: read})};
}

async function bitmapFromBytes(bytes) {
  const blob = new Blob([bytes], {type: 'image/webp'});
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}); }
    catch { /* Older WebViews can decode via an image element. */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function rasterTile(zoom, x, y, tiles, signal) {
  const column = ((x % tiles) + tiles) % tiles;
  const url = `https://tiles.mapterhorn.com/${zoom}/${column}/${y}.webp`;
  const bytes = await readCachedTile(url, signal, OPTIONS);
  const image = await bitmapFromBytes(bytes);
  try {
    if (image.width !== TILE_SIZE || image.height !== TILE_SIZE) throw new Error('unexpected DEM dimensions');
    const {ctx} = canvas2D(TILE_SIZE, true);
    ctx.drawImage(image, 0, 0);
    return ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
  } finally {
    image.close?.();
  }
}

function tileNumber(pixel) { return Math.floor(pixel / TILE_SIZE); }

function samplePixel(rasters, x, y) {
  const tileX = tileNumber(x);
  const tileY = tileNumber(y);
  const pixels = rasters.get(`${tileX},${tileY}`);
  if (!pixels) throw new Error('missing DEM tile');
  const offset = (x - tileX * TILE_SIZE + (y - tileY * TILE_SIZE) * TILE_SIZE) * 4;
  const value = pixels[offset] * 256 + pixels[offset + 1] + pixels[offset + 2] / 256 - 32768;
  if (pixels[offset + 3] !== 255 || Math.abs(value) > 12000) throw new Error('missing DEM sample');
  return value;
}

function interpolate(rasters, x, y) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const fx = x - left;
  const fy = y - top;
  const a = samplePixel(rasters, left, top);
  const b = samplePixel(rasters, left + 1, top);
  const c = samplePixel(rasters, left, top + 1);
  const d = samplePixel(rasters, left + 1, top + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

export async function fetchRelief(projection, signal) {
  try {
    const worldMeters = projection.meters * projection.zoomScale;
    const zoom = Math.max(0, Math.min(MAX_ZOOM, Math.floor(Math.log2(worldMeters / (TILE_SIZE * MIN_SAMPLE_SPACING)))));
    const tiles = 2 ** zoom;
    const worldPixels = tiles * TILE_SIZE;
    const x = projection.x / projection.zoomScale * worldPixels - 0.5;
    const y = projection.y / projection.zoomScale * worldPixels - 0.5;
    const delta = projection.radius / worldMeters * worldPixels;
    if (y - delta < 0 || y + delta >= worldPixels - 1) throw new Error('outside DEM projection');
    const rasters = new Map();
    for (let row = tileNumber(y - delta); row <= tileNumber(Math.floor(y + delta) + 1); row++) {
      for (let col = tileNumber(x - delta); col <= tileNumber(Math.floor(x + delta) + 1); col++) {
        rasters.set(`${col},${row}`, await rasterTile(zoom, col, row, tiles, signal));
      }
    }
    const center = interpolate(rasters, x, y);
    const heights = [];
    for (let row = 0; row < GRID; row++) {
      for (let col = 0; col < GRID; col++) {
        const height = interpolate(rasters, x + (2 * col / (GRID - 1) - 1) * delta, y + (2 * row / (GRID - 1) - 1) * delta);
        heights.push(Math.round((height - center) * 1000) / 1000);
      }
    }
    return {grid: GRID, heights, tileCount: rasters.size, sampleMeters: worldMeters / worldPixels};
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ReliefUnavailable('Рельеф для этих координат сейчас недоступен. Вы остались на прежнем месте.');
  }
}

export function reliefTexture(area) {
  const {canvas, ctx} = canvas2D(512);
  const scale = canvas.width / (area.radius * 2);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  paintArea(ctx, area, SNOW);
  return canvas.toDataURL('image/png').split(',')[1];
}
