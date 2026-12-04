import { IRAQ } from './geo.js';

/**
 * Cinematic camera path, expressed as independent channels over the master clock `t` (seconds).
 *
 * Each channel is the integral of a velocity profile:
 *   v(t) = v0 · fade(t)  +  A · hump(t)
 * - `fade` is a cosine ramp 1 → 0 (an initial drift that dies out gently),
 * - `hump` is a sin² window (accelerate, cruise, decelerate),
 * - A is solved so the channel lands exactly on its end value.
 * Both shapes have zero slope at their edges, so position, velocity AND acceleration are
 * continuous: no jumps, no jerks, no "zoom pops". Altitude is animated in log space so
 * perceived zoom speed stays even from orbit down to the regional view.
 */
class Channel {
  constructor({ from, to, v0 = 0, fade = [0, 1], hump }) {
    this.from = from;
    this.v0 = v0;
    this.fade = fade;
    this.hump = hump;
    const drift = v0 * this.#fadeIntegral(Infinity);
    this.A = (to - from - drift) / ((hump[1] - hump[0]) / 2);
  }

  #fadeIntegral(t) {
    const [a, b] = this.fade;
    if (t <= a) return t;
    const w = b - a;
    const s = Math.min(t, b) - a;
    return a + s / 2 + (w / (2 * Math.PI)) * Math.sin((Math.PI * s) / w);
  }

  #humpIntegral(t) {
    const [c, d] = this.hump;
    if (t <= c) return 0;
    const w = d - c;
    const s = Math.min(t, d) - c;
    return s / 2 - (w / (4 * Math.PI)) * Math.sin((2 * Math.PI * s) / w);
  }

  at(t) {
    return this.from + this.v0 * this.#fadeIntegral(t) + this.A * this.#humpIntegral(t);
  }
}

/** Total length of the journey (seconds); the title sequence overlaps the last beats. */
export const JOURNEY = 15;

/** Final framing: camera hangs south of Iraq and looks slightly north for a gentle oblique view. */
export const FINAL = { camLat: IRAQ.lat - 5.2, alt: 0.62, lookLat: IRAQ.lat - 3.4 };
const START = { lon: -34, lat: 8, alt: 3.25 };

const lon = new Channel({ from: START.lon, to: IRAQ.lon, v0: 2.4, fade: [4.5, 11], hump: [1.6, 13.6] });
const lat = new Channel({ from: START.lat, to: FINAL.camLat, v0: 0.35, fade: [3, 9], hump: [3, 14.2] });
const logAlt = new Channel({ from: Math.log(START.alt), to: Math.log(FINAL.alt), v0: -0.018, fade: [3, 8], hump: [1.2, JOURNEY] });
const focus = new Channel({ from: 0, to: 1, hump: [5.5, 14.4] });

const hump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2);

/**
 * @param {number} t      master clock (seconds)
 * @param {number} fit    >1 on narrow/portrait screens: pushes the camera out so the same framing fits
 */
export function evaluatePath(t, fit = 1) {
  const tc = Math.max(0, Math.min(JOURNEY, t));
  // Fit scaling applies to the distance from the planet surface, i.e. framing is preserved.
  const alt = Math.exp(logAlt.at(tc)) * fit;
  return {
    lon: lon.at(tc),
    lat: lat.at(tc),
    alt,
    focus: focus.at(tc),
    // A barely perceptible bank into the orbital turn, settling level for the reveal.
    roll: -0.035 * hump(tc, 2, 13.5),
  };
}
