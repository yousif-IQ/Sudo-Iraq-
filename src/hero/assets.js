import { LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from 'three';

export const ASSET_BASE = `${import.meta.env.BASE_URL}assets/earth/`;

/** Streams a file so the loader can report real byte progress. */
async function fetchBlob(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !total) {
    const blob = await res.blob();
    onBytes(blob.size, blob.size);
    return blob;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onBytes(loaded, total);
  }
  return new Blob(chunks);
}

/** Decodes off the main thread where supported; falls back to an <img>. */
async function decode(blob) {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      return { image: bitmap, flipY: false };
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return { image: img, flipY: true };
}

/**
 * Tracks a group of downloads as one progress value (0..1).
 * Unknown sizes use estimates until the response headers arrive.
 */
export class ProgressGroup {
  constructor(onProgress) {
    this.items = new Map();
    this.onProgress = onProgress;
  }
  track(key, estimate) {
    this.items.set(key, { loaded: 0, total: estimate });
    return (loaded, total) => {
      this.items.set(key, { loaded, total: total || estimate });
      this.emit();
    };
  }
  emit() {
    let l = 0;
    let t = 0;
    for (const it of this.items.values()) {
      l += Math.min(it.loaded, it.total);
      t += it.total;
    }
    this.onProgress?.(t ? l / t : 0);
  }
}

/**
 * @param {string} file       file name under public/assets/earth
 * @param {object} opts
 * @param {boolean} opts.color  sRGB colour data (vs. linear data such as normals/masks)
 * @param {boolean} opts.repeat wrap horizontally (global maps that scroll, e.g. clouds)
 */
export async function loadTexture(file, { color = true, repeat = false, anisotropy = 8, onBytes = () => {} } = {}) {
  const blob = await fetchBlob(ASSET_BASE + file, onBytes);
  const { image, flipY } = await decode(blob);
  const tex = new Texture(image);
  tex.flipY = flipY;
  tex.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  if (repeat) tex.wrapS = RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export async function loadJSON(file, onBytes = () => {}) {
  const blob = await fetchBlob(ASSET_BASE + file, onBytes);
  return JSON.parse(await blob.text());
}
