import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three';
import { starsFragment, starsVertex } from '../shaders.js';

// Black-body-ish tints from hot blue-white to cool orange.
const PALETTE = [
  [0.72, 0.8, 1.0],
  [0.85, 0.9, 1.0],
  [1.0, 1.0, 1.0],
  [1.0, 0.95, 0.86],
  [1.0, 0.85, 0.68],
];

/** Deterministic PRNG so the sky is identical on every load. */
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStars(count) {
  const rand = mulberry32(1337);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  // A faint galactic band: ~35% of stars cluster around a tilted great circle.
  const bandNormal = new Vector3(0.35, 0.82, -0.45).normalize();
  const v = new Vector3();
  for (let i = 0; i < count; i++) {
    v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
    if (v.lengthSq() < 1e-4) v.set(1, 0, 0);
    v.normalize();
    if (rand() < 0.35) {
      v.addScaledVector(bandNormal, -v.dot(bandNormal) * (0.86 + rand() * 0.14)).normalize();
    }
    v.multiplyScalar(80);
    positions.set([v.x, v.y, v.z], i * 3);
    // Power-law magnitudes: many faint stars, a handful of bright ones.
    const m = Math.pow(rand(), 5.5);
    const c = PALETTE[Math.floor(rand() * PALETTE.length)];
    const b = 0.12 + m * 1.6;
    colors.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
    sizes[i] = 1.4 + m * 3.2;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  const material = new ShaderMaterial({
    uniforms: { uFade: { value: 1 }, uPixelRatio: { value: 1 } },
    vertexShader: starsVertex,
    fragmentShader: starsFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.renderOrder = -1;
  points.frustumCulled = false;
  return points;
}
