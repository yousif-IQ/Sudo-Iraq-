/**
 * SUDO IRAQ — offline asset pipeline.
 *
 * Downloads public-domain / openly licensed source data and bakes it into
 * web-optimised textures under public/assets/earth. Run once (npm run assets);
 * the outputs are committed so the site never depends on these services at runtime.
 *
 * Sources
 *  - NASA GIBS WMS  · Blue Marble Next Generation (day)        public domain
 *  - NASA GIBS WMS  · VIIRS Black Marble (night lights)        public domain
 *  - AWS Terrain Tiles (Terrarium) · elevation for normals      open data (SRTM/GMTED/ETOPO…)
 *  - Solar System Scope · 8k cloud map                          CC BY 4.0
 *  - Natural Earth 10m · Iraq polygon + land boundaries         public domain
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MID_BOX, HI_BOX } from '../src/hero/regions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/assets/earth');
const CACHE = path.join(ROOT, '.cache');
const GIBS =
  'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&SRS=EPSG:4326&FORMAT=image/jpeg';
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const CLOUDS = 'https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg';

await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(CACHE, { recursive: true });

// ---------------------------------------------------------------- helpers
async function fetchCached(url, name) {
  const file = path.join(CACHE, name);
  try {
    return await fs.readFile(file);
  } catch {}
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(file, buf);
      return buf;
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    })
  );
  return out;
}

const gibs = (layer, [lon0, lat0, lon1, lat1], w, h) =>
  `${GIBS}&LAYERS=${layer}&BBOX=${lon0},${lat0},${lon1},${lat1}&WIDTH=${w}&HEIGHT=${h}`;

function log(...a) {
  console.log('·', ...a);
}

async function writeVariants(input, base, sizes, { gray = false, quality = 84 } = {}) {
  for (const [suffix, w, h] of sizes) {
    let img = sharp(input, { limitInputPixels: false }).resize(w, h, { kernel: 'lanczos3' });
    if (gray) img = img.grayscale();
    const file = path.join(OUT, `${base}${suffix}.webp`);
    await img.webp({ quality, effort: 6 }).toFile(file);
    const { size } = await fs.stat(file);
    log(`${base}${suffix}.webp ${w}x${h} ${(size / 1024).toFixed(0)} KB`);
  }
}

// ------------------------------------------------------------- elevation
const mercY = (lat) => {
  const r = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
};

/** Sample Terrarium elevation (metres) onto an equirectangular grid. */
async function elevationGrid(box, w, h, z) {
  const [lon0, lat0, lon1, lat1] = box;
  const n = 2 ** z;
  const clampLat = (l) => Math.max(-85, Math.min(85, l));
  const tx0 = Math.floor(((lon0 + 180) / 360) * n);
  const tx1 = Math.min(n - 1, Math.floor(((lon1 + 180) / 360) * n - 1e-9));
  const ty0 = Math.floor(mercY(clampLat(lat1)) * n);
  const ty1 = Math.min(n - 1, Math.floor(mercY(clampLat(lat0)) * n - 1e-9));
  const cols = tx1 - tx0 + 1;
  const rows = ty1 - ty0 + 1;
  const MW = cols * 256;
  const MH = rows * 256;
  const mosaic = new Float32Array(MW * MH);
  const jobs = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push([tx, ty]);
  log(`terrain z${z}: ${jobs.length} tiles`);
  await pool(jobs, 12, async ([tx, ty]) => {
    const buf = await fetchCached(`${TERRARIUM}/${z}/${tx}/${ty}.png`, `t_${z}_${tx}_${ty}.png`);
    const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const ox = (tx - tx0) * 256;
    const oy = (ty - ty0) * 256;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const p = (y * info.width + x) * 3;
        mosaic[(oy + y) * MW + ox + x] = data[p] * 256 + data[p + 1] + data[p + 2] / 256 - 32768;
      }
  });
  const grid = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    const lat = lat1 - ((j + 0.5) / h) * (lat1 - lat0);
    const my = mercY(clampLat(lat)) * n * 256 - ty0 * 256 - 0.5;
    for (let i = 0; i < w; i++) {
      const lon = lon0 + ((i + 0.5) / w) * (lon1 - lon0);
      const mx = ((lon + 180) / 360) * n * 256 - tx0 * 256 - 0.5;
      const x0 = Math.max(0, Math.min(MW - 2, Math.floor(mx)));
      const y0 = Math.max(0, Math.min(MH - 2, Math.floor(my)));
      const fx = Math.min(1, Math.max(0, mx - x0));
      const fy = Math.min(1, Math.max(0, my - y0));
      const a = mosaic[y0 * MW + x0];
      const b = mosaic[y0 * MW + x0 + 1];
      const c = mosaic[(y0 + 1) * MW + x0];
      const d = mosaic[(y0 + 1) * MW + x0 + 1];
      grid[j * w + i] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    }
  }
  return grid;
}

/**
 * Bake tangent-space normals (R = east, G = north) + water mask (B).
 * Water = below sea level and dark in the day image, or very dark & bluish (lakes).
 */
async function surfaceMap(box, w, h, z, exaggeration, dayBuf) {
  const elev = await elevationGrid(box, w, h, z);
  const day = await sharp(dayBuf, { limitInputPixels: false }).resize(w, h).removeAlpha().raw().toBuffer();
  const [lon0, lat0, lon1, lat1] = box;
  const R = 6371000;
  const dLat = (((lat1 - lat0) / h) * Math.PI) / 180;
  const dLon = (((lon1 - lon0) / w) * Math.PI) / 180;
  const out = Buffer.alloc(w * h * 3);
  for (let j = 0; j < h; j++) {
    const lat = ((lat1 - ((j + 0.5) / h) * (lat1 - lat0)) * Math.PI) / 180;
    const dx = Math.max(1, R * Math.cos(lat) * dLon);
    const dy = R * dLat;
    const jn = Math.max(0, j - 1);
    const js = Math.min(h - 1, j + 1);
    for (let i = 0; i < w; i++) {
      const iw = (i - 1 + w) % w;
      const ie = (i + 1) % w;
      const e = (v) => Math.max(v, -50); // flatten bathymetry: oceans read as glassy water
      const sx = (e(elev[j * w + ie]) - e(elev[j * w + iw])) / (2 * dx);
      const sy = (e(elev[jn * w + i]) - e(elev[js * w + i])) / ((js - jn) * dy);
      let nx = -sx * exaggeration;
      let ny = -sy * exaggeration;
      const len = Math.hypot(nx, ny, 1);
      nx /= len;
      ny /= len;
      const p = (j * w + i) * 3;
      const r = day[p] / 255;
      const g = day[p + 1] / 255;
      const b = day[p + 2] / 255;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const el = elev[j * w + i];
      let water = 0;
      if (el <= 0.5 && lum < 0.3) water = 1;
      else if (lum < 0.13 && b > r * 1.05) water = 1;
      out[p] = Math.round((nx * 0.5 + 0.5) * 255);
      out[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[p + 2] = water * 255;
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } });
}

async function writeSurface(img, base, sizes) {
  const png = await img.png().toBuffer();
  for (const [suffix, w, h] of sizes) {
    const file = path.join(OUT, `${base}${suffix}.webp`);
    // Near-lossless keeps normals free of block artefacts at a fraction of PNG size.
    await sharp(png).resize(w, h, { kernel: 'cubic' }).webp({ nearLossless: true, quality: 60, effort: 6 }).toFile(file);
    const { size } = await fs.stat(file);
    log(`${base}${suffix}.webp ${w}x${h} ${(size / 1024).toFixed(0)} KB`);
  }
}

// ---------------------------------------------------------------- vectors
function ringsOf(geom) {
  if (geom.type === 'Polygon') return geom.coordinates;
  if (geom.type === 'MultiPolygon') return geom.coordinates.flat();
  if (geom.type === 'LineString') return [geom.coordinates];
  if (geom.type === 'MultiLineString') return geom.coordinates;
  return [];
}

function rasterizeMask(rings, box, w, h) {
  const [lon0, lat0, lon1, lat1] = box;
  const buf = Buffer.alloc(w * h);
  const edges = [];
  for (const ring of rings)
    for (let k = 0; k < ring.length - 1; k++) {
      const [ax, ay] = ring[k];
      const [bx, by] = ring[k + 1];
      edges.push([((ax - lon0) / (lon1 - lon0)) * w, ((lat1 - ay) / (lat1 - lat0)) * h, ((bx - lon0) / (lon1 - lon0)) * w, ((lat1 - by) / (lat1 - lat0)) * h]);
    }
  const SS = 4; // vertical supersampling for anti-aliased edges
  const acc = new Float32Array(w * h);
  for (let j = 0; j < h; j++)
    for (let s = 0; s < SS; s++) {
      const y = j + (s + 0.5) / SS;
      const xs = [];
      for (const [x0, y0, x1, y1] of edges)
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, xs[k]);
        const b = Math.min(w, xs[k + 1]);
        for (let i = Math.floor(a); i < Math.ceil(b); i++) {
          const cover = Math.min(i + 1, b) - Math.max(i, a);
          if (cover > 0) acc[j * w + i] += cover / SS;
        }
      }
    }
  for (let i = 0; i < w * h; i++) buf[i] = Math.round(Math.min(1, acc[i]) * 255);
  return buf;
}

const round = (v) => Math.round(v * 1e4) / 1e4;

// =================================================================== run
log('Global day (Blue Marble NG)');
const dayGlobal = await fetchCached(gibs('BlueMarble_NextGeneration', [-180, -90, 180, 90], 8192, 4096), 'day_8k.jpg');
await writeVariants(dayGlobal, 'day', [['_8k', 8192, 4096], ['_4k', 4096, 2048], ['_2k', 2048, 1024]], { quality: 86 });

log('Night lights (VIIRS Black Marble)');
const night = await fetchCached(gibs('VIIRS_Black_Marble', [-180, -90, 180, 90], 4096, 2048), 'night_4k.jpg');
await writeVariants(night, 'night', [['_4k', 4096, 2048], ['_2k', 2048, 1024]], { quality: 80 });

log('Clouds');
const clouds = await fetchCached(CLOUDS, 'clouds_8k.jpg');
await writeVariants(clouds, 'clouds', [['_4k', 4096, 2048], ['_2k', 2048, 1024]], { gray: true, quality: 82 });

log('Global surface normals');
await writeSurface(await surfaceMap([-180, -90, 180, 90], 4096, 2048, 4, 14, dayGlobal), 'surface', [['_4k', 4096, 2048], ['_2k', 2048, 1024]]);

for (const [name, box, dayW, nW, z, ex] of [
  ['mid', MID_BOX, 4096, 2048, 6, 9],
  ['hi', HI_BOX, 3584, 2048, 8, 5],
]) {
  const aspect = (box[3] - box[1]) / (box[2] - box[0]);
  const dayH = Math.round(dayW * aspect);
  const nH = Math.round(nW * aspect);
  log(`Region ${name} ${box.join(',')}`);
  const day = await fetchCached(gibs('BlueMarble_NextGeneration', box, dayW, dayH), `day_${name}.jpg`);
  await writeVariants(day, `${name}_day`, [['', dayW, dayH], ['_lo', dayW / 2, Math.round(dayH / 2)]], { quality: 88 });
  await writeSurface(await surfaceMap(box, nW, nH, z, ex, day), `${name}_surface`, [['', nW, nH], ['_lo', nW / 2, Math.round(nH / 2)]]);
}

log('Natural Earth vectors');
const countries = JSON.parse(await fetchCached(`${NE}/ne_10m_admin_0_countries.geojson`, 'ne_countries.json'));
const iraq = countries.features.find((f) => f.properties.ADM0_A3 === 'IRQ');
const iraqRings = ringsOf(iraq.geometry);
const lines = JSON.parse(await fetchCached(`${NE}/ne_10m_admin_0_boundary_lines_land.geojson`, 'ne_boundaries.json'));
const [bx0, by0, bx1, by1] = [15, 0, 80, 52];
const borders = [];
for (const f of lines.features)
  for (const line of ringsOf(f.geometry)) {
    if (!line.some(([x, y]) => x >= bx0 && x <= bx1 && y >= by0 && y <= by1)) continue;
    borders.push(line.map(([x, y]) => [round(x), round(y)]));
  }
// Iraq bounds + area-weighted centre of the main ring
let minX = 180, minY = 90, maxX = -180, maxY = -90;
for (const r of iraqRings) for (const [x, y] of r) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
let A = 0, cx = 0, cy = 0;
const main = iraqRings.reduce((a, b) => (b.length > a.length ? b : a));
for (let k = 0; k < main.length - 1; k++) {
  const [x0, y0] = main[k];
  const [x1, y1] = main[k + 1];
  const c = x0 * y1 - x1 * y0;
  A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
}
const centroid = [round(cx / (3 * A)), round(cy / (3 * A))];
await fs.writeFile(
  path.join(OUT, 'borders.json'),
  JSON.stringify({ iraq: iraqRings.map((r) => r.map(([x, y]) => [round(x), round(y)])), borders, bounds: [minX, minY, maxX, maxY].map(round), centroid })
);
log(`borders.json — Iraq ${iraqRings.length} rings / ${iraqRings.reduce((s, r) => s + r.length, 0)} pts, ${borders.length} boundary lines, centroid ${centroid}`);

log('Iraq mask');
const MW = 1024;
const MH = Math.round((MW * (HI_BOX[3] - HI_BOX[1])) / (HI_BOX[2] - HI_BOX[0]));
const mask = rasterizeMask(iraqRings, HI_BOX, MW, MH);
const near = await sharp(mask, { raw: { width: MW, height: MH, channels: 1 } }).blur(0.6).extractChannel(0).raw().toBuffer();
const wide = await sharp(mask, { raw: { width: MW, height: MH, channels: 1 } }).blur(14).extractChannel(0).raw().toBuffer();
const rgb = Buffer.alloc(MW * MH * 3);
for (let i = 0; i < MW * MH; i++) { rgb[i * 3] = near[i]; rgb[i * 3 + 1] = wide[i]; rgb[i * 3 + 2] = 0; }
await sharp(rgb, { raw: { width: MW, height: MH, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'iraq_mask.png'));
log(`iraq_mask.png ${MW}x${MH}`);

log('done');
