import { ACESFilmicToneMapping, MathUtils, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import gsap from 'gsap';
import { createPlanet } from './objects/planet.js';
import { createStars } from './objects/stars.js';
import { createBorders } from './objects/borders.js';
import { LOOKS, createGradePass, sampleLook } from './post.js';
import { ProgressGroup, loadJSON, loadTexture } from './assets.js';
import { FINAL, JOURNEY, evaluatePath } from './camera-path.js';
import { IRAQ, geoToVec3 } from './geo.js';

const smooth = (a, b, x) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

import { FILM_END as TIMELINE_END } from './film.js';

/**
 * Owns the WebGL scene, asset loading, the master GSAP timeline and the render loop.
 *
 * The master timeline never plays by itself: the page scrubs it with ScrollTrigger, so every scroll
 * position is one exact frame of the journey. Timeline seconds:
 *   0 ─ 25    colour journey, linear: antique gold → petrol (35 %) → teal (70 %) → midnight/cyan
 *   0 ─ 3     Earth in space, natural grade, warm sunlight
 *   2 ─ 13.6  orbital transfer toward the Middle East (lon/lat channels)
 *   8 ─ 11    regional borders surface; clouds part over Iraq
 *  11 ─ 13.6  Iraq outline draws on with a travelling spark
 *  12.3 ─ 16 Iraq light, focus dim, light sweep
 *  15 ─ 25    outro: slow push-in on Iraq while the hero hands off to the page
 * Ambient life (cloud drift, a slow orbital sway, pointer parallax, border shimmer) is time-based and
 * additive, so it never fights the scroll position.
 */
export class HeroExperience {
  constructor({ canvas, quality, reducedMotion = false, onProgress, onFatal }) {
    this.canvas = canvas;
    this.q = quality;
    this.reducedMotion = reducedMotion;
    this.onProgress = onProgress;
    this.onFatal = onFatal;
    this.clock = { t: 0, zoom: 0 };
    this.look = { k: 0 };
    this.lookOverride = null;
    this.idle = 0;
    this.elapsed = 0;
    this.active = true;
    this.lazyReady = false;
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    this.frame = 0;
    this.lastTime = -1;
    this.busyFor = 0;
    this.view = { lat: 0, lon: 0, altKm: 0 };
    this._look = {};
    this._target = new Vector3();
    this._tick = this.tick.bind(this);
  }

  // ------------------------------------------------------------------ setup
  async init() {
    const q = this.q;
    const renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x010205, 1);
    this.renderer = renderer;
    this.dpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
    renderer.setPixelRatio(this.dpr);
    // Anti-aliasing: the soft atmosphere hides the limb and the lines antialias themselves, so the HDR
    // target skips MSAA by default (4× MSAA on a half-float target roughly doubled frame time on mid GPUs).
    const msaa = new URLSearchParams(location.search).get('msaa');
    this.grade = createGradePass(renderer, { samples: msaa === null ? 0 : Number(msaa) });

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.onFatal?.(new Error('WebGL context lost'));
    });

    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(34, 1, 0.01, 200);
    this.planet = createPlanet({ segments: q.sphereSegments });
    this.stars = createStars(q.stars);
    this.scene.add(this.stars, this.planet.group);

    // ---- everything the 15 s journey touches is fetched in parallel behind the loading screen and
    // uploaded to the GPU before the first animated frame. Uploading a 4k texture mid-flight costs
    // 100–400 ms on the main thread, which reads as a visible stutter in the camera move.
    const progress = new ProgressGroup(this.onProgress);
    const s = q.patchSuffix;
    const hi = !s;
    const assets = [
      ['uDay', q.dayFirst, { color: true }, hi ? 590e3 : 160e3],
      ['uSurface', q.surface, { color: false }, 650e3],
      ['uClouds', q.clouds, { color: false, repeat: true }, hi ? 1970e3 : 490e3],
      ['uNight', q.night, { color: true }, hi ? 260e3 : 70e3],
      ['uMask', 'iraq_mask.png', { color: false }, 95e3],
      ['uMidDay', `mid_day${s}`, { color: true }, hi ? 1530e3 : 490e3, 'uMidOn'],
      ['uMidSurface', `mid_surface${s}`, { color: false }, hi ? 1810e3 : 570e3],
      ['uHiDay', `hi_day${s}`, { color: true }, hi ? 1030e3 : 350e3, 'uHiOn'],
      ['uHiSurface', `hi_surface${s}`, { color: false }, hi ? 2380e3 : 610e3],
    ];
    const bordersP = loadJSON('borders.json', progress.track('borders', 470e3));
    const textures = await Promise.all(
      assets.map(([uniform, file, opts, est]) =>
        loadTexture(file.includes('.') ? file : `${file}.webp`, { ...opts, anisotropy: aniso, onBytes: progress.track(uniform, est) })
      )
    );
    assets.forEach(([uniform, , , , toggle], i) => {
      this.planet.setTexture(uniform, textures[i]);
      if (toggle) this.planet.uniforms[toggle].value = 1;
    });
    this.lazyReady = true;
    this.borders = createBorders(await bordersP);
    this.planet.group.add(this.borders.group);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas.parentElement);
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    });

    this.buildTimeline();
    // Compile every program (border lines included, they're hidden until t = 8 s), upload all textures
    // and let the GPU drain while the loading screen is still up, so the first animated frames don't hitch.
    this.update(0);
    this.borders.group.visible = true;
    renderer.setRenderTarget(null);
    await renderer.compileAsync(this.scene, this.camera);
    await renderer.compileAsync(this.grade.scene, this.grade.camera);
    this.draw();
    renderer.getContext().finish();
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      this.update(0);
      this.draw();
    }
    renderer.getContext().finish();
  }

  buildTimeline() {
    const u = this.planet.uniforms;
    const b = this.borders.state;
    const tl = gsap.timeline({ paused: true });
    tl.to(this.clock, { t: JOURNEY, duration: JOURNEY, ease: 'none' }, 0);
    // Colour journey, linear in scroll so the keys land on 35 / 70 / 100 % (see post.js LOOKS):
    // antique gold → deep petrol blue → dark blue + technical teal → midnight blue + ice cyan
    tl.fromTo(this.look, { k: 0 }, { k: LOOKS.length - 1, duration: TIMELINE_END, ease: 'none' }, 0);
    // Middle East reveal
    tl.to(b, { neighbours: 0.5, duration: 2.6, ease: 'sine.inOut' }, 8.2);
    tl.to(b, { neighbours: 0.2, duration: 2.4, ease: 'sine.inOut' }, 12.8);
    // Iraq outline
    tl.to(b, { iraq: 1, duration: 0.8, ease: 'power1.out' }, 11);
    tl.to(b, { draw: 1, duration: 2.7, ease: 'power2.inOut' }, 11);
    tl.to(b, { spark: 1, duration: 0.5, ease: 'power1.out' }, 11);
    tl.to(b, { spark: 0, duration: 0.7, ease: 'power1.in' }, 13.2);
    // Iraq light
    tl.to(u.uIraq, { value: 1, duration: 2.4, ease: 'sine.inOut' }, 12.3);
    tl.to(u.uFocusDim, { value: 1, duration: 3.2, ease: 'sine.inOut' }, 12.6);
    tl.fromTo(u.uScan, { value: 37.5 }, { value: 50, duration: 3.4, ease: 'power1.inOut' }, 12.9);
    tl.to(u.uScanOn, { value: 1, duration: 0.7, ease: 'sine.out' }, 12.9);
    tl.to(u.uScanOn, { value: 0, duration: 0.9, ease: 'sine.in' }, 15.4);
    // Outro: the surroundings sink further and the camera keeps closing in on Iraq
    tl.to(u.uFocusDepth, { value: 0.58, duration: 3.5, ease: 'sine.inOut' }, 14.5);
    tl.to(this.clock, { zoom: 1, duration: TIMELINE_END - JOURNEY, ease: 'sine.inOut' }, JOURNEY);
    this.timeline = tl;
  }

  // ------------------------------------------------------------------ control
  /** Starts the render loop. The timeline itself is driven from outside (scroll or seek). */
  start({ at = null } = {}) {
    if (at !== null) {
      this.timeline.seek(at);
      this.debugFrozen = true;
    }
    this.running = true;
    if (this.active) gsap.ticker.add(this._tick);
    else this.requestRender();
  }

  /** Pause rendering while the hero is off-screen or the tab is hidden. */
  setActive(active) {
    if (active === this.active) return;
    this.active = active;
    if (!this.running) return;
    if (active) gsap.ticker.add(this._tick);
    else gsap.ticker.remove(this._tick);
  }

  requestRender() {
    if (this.running && this.active) return; // the loop will pick it up
    requestAnimationFrame(() => {
      this.update(0);
      this.draw();
    });
  }

  resize() {
    const el = this.canvas.parentElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    const pr = this.renderer.getPixelRatio();
    this.grade.setSize(Math.round(w * pr), Math.round(h * pr));
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 44 : 34;
    this.camera.updateProjectionMatrix();
    // Narrow screens: pull back so the composition designed for landscape still fits horizontally.
    const vHalf = MathUtils.degToRad(this.camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    this.fit = Math.max(1, Math.tan(MathUtils.degToRad(17.5)) / Math.tan(Math.min(vHalf, hHalf)));
    this.borders?.setResolution(w, h);
    this.stars.material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.dirty = true;
    this.requestRender();
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    const t = this.clock.t;
    const zoom = this.clock.zoom;
    const p = evaluatePath(t, this.fit || 1);
    this.elapsed += dt;

    // Ambient life, bounded and additive so it never fights the scroll position: a slow orbital sway
    // (wider out in space, almost nothing at Iraq) plus damped pointer parallax.
    let dLon = 0;
    let dLat = 0;
    if (!this.reducedMotion && !this.debugFrozen) {
      this.idle += dt;
      const ramp = smooth(0, 4, this.idle);
      const ps = this.pointer;
      const k = 1 - Math.exp(-dt * 2.2);
      ps.sx += (ps.x - ps.sx) * k;
      ps.sy += (ps.y - ps.sy) * k;
      const sway = 0.45 + 3.2 * (1 - smooth(1, 11, t));
      dLon = ramp * (sway * Math.sin(this.idle * 0.07) + ps.sx * 0.35);
      dLat = ramp * (0.22 * Math.sin(this.idle * 0.045 + 1.3) - ps.sy * 0.2);
    }

    // Outro push-in: drop altitude and swing round so Iraq stays centred as it grows.
    const alt = p.alt * (1 - 0.34 * zoom);
    const camLat = p.lat + 2.6 * zoom;
    const lookLat = FINAL.lookLat + 2.4 * zoom;

    const cam = this.camera;
    geoToVec3(p.lon + dLon, camLat + dLat, 1 + alt, cam.position);
    geoToVec3(IRAQ.lon + dLon * 0.6, lookLat + dLat * 0.6, 1, this._target).multiplyScalar(p.focus);
    cam.up.set(0, 1, 0);
    cam.lookAt(this._target);
    cam.rotateZ(p.roll);
    this.view.lat = camLat + dLat;
    this.view.lon = p.lon + dLon;
    this.view.altKm = (alt / (this.fit || 1)) * 6371;

    const u = this.planet.uniforms;
    const altNorm = alt / (this.fit || 1); // framing-independent altitude
    if (!this.reducedMotion && !this.debugFrozen) u.uCloudShift.value = (u.uCloudShift.value + dt * 0.00022) % 1;
    u.uCloudClear.value = 0.92 * smooth(1.6, 0.75, altNorm);
    u.uCloudOpacity.value = 1 - 0.25 * smooth(1.2, 0.6, altNorm);
    u.uRelief.value = 1.2 + 1.0 * smooth(1.8, 0.7, altNorm);
    this.stars.material.uniforms.uFade.value = 0.35 + 0.65 * smooth(1.0, 2.6, altNorm);
    this.borders.update(this.elapsed + t, alt);

    // Scroll-interpolated colour script: grade, sunlight and atmosphere move together.
    const look = sampleLook(this.lookOverride ?? this.look.k, this._look);
    this.grade.apply(look);
    u.uSunTint.value.fromArray(look.sun);
    this.planet.atmosphere.material.uniforms.uIntensity.value = look.atmosphere;
    u.uAccent.value.fromArray(look.accent);
    this.borders.setColors(look.line, look.lineCore);
  }

  draw() {
    this.grade.render(this.scene, this.camera, this.elapsed);
  }

  tick(time, deltaMs) {
    const dt = Math.min(deltaMs / 1000, 0.1);
    this.frame++;
    // Full frame rate while the scroll scrub is moving the timeline; the ambient-only scene at rest
    // changes slowly, so 30 fps is plenty there and halves GPU work.
    const tlTime = this.timeline.time();
    if (tlTime !== this.lastTime || this.dirty) this.busyFor = 0.4;
    this.lastTime = tlTime;
    this.dirty = false;
    this.busyFor -= dt;
    // Reduced motion has no ambient animation at all: render only when something changed.
    if (this.reducedMotion && this.busyFor <= 0) return;
    if (this.busyFor <= 0 && this.frame % 2 === 1) return;
    this.update(this.busyFor > 0 ? dt : dt * 2);
    this.draw();
    this.governFps(deltaMs);
  }

  /** Drops resolution once if the device can't keep up during the first seconds of rendering. */
  governFps(deltaMs) {
    if (this.governed || this.busyFor <= 0) return;
    this.samples = (this.samples || 0) + 1;
    this.acc = (this.acc || 0) + deltaMs;
    if (this.samples === 90) {
      const avg = this.acc / this.samples;
      if (avg > 24 && this.renderer.getPixelRatio() > 1) {
        this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() * 0.7));
        this.resize();
      }
      this.governed = true;
    }
  }
}
