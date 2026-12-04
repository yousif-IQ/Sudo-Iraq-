import '@fontsource-variable/sora';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-300.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import './styles.css';
import './journey/journey.css';
import './finale/finale.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { detectQuality, hasWebGL2 } from './hero/quality.js';
import { FILM_END, HERO_REST, SCENES, TITLE_RETURN } from './hero/film.js';
import { initJourney } from './journey/journey.js';
import { initFinale } from './finale/finale.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clean = params.has('clean');
const seekParam = params.get('t'); // debug / capture: freeze the film at a timeline second
const scrollFilm = !reducedMotion;

const loader = $('#loader');
const loaderFill = $('#loader-fill');
const loaderPct = $('#loader-pct');
const canvas = $('#earth-canvas');
const fallbackImg = $('#hero-fallback');
const track = $('#hero-track');
const hero = $('#hero');
const nav = $('#nav');
const FALLBACK_SRC = `${import.meta.env.BASE_URL}assets/fallback/`;

// ---------------------------------------------------------------- title split
function splitChars(layer) {
  const out = [];
  for (const word of layer.querySelectorAll('.hero__word')) {
    const text = word.textContent.trim();
    word.textContent = '';
    for (const ch of text) {
      const span = document.createElement('span');
      span.className = 'hero__char';
      span.textContent = ch;
      span.dataset.ch = ch;
      word.appendChild(span);
      out.push(span);
    }
  }
  return out;
}
const charsA = splitChars($('.hero__title-layer--a'));
const charsB = splitChars($('.hero__title-layer--b'));

const ui = {
  content: $('#hero-content'),
  title: $('.hero__title'),
  layerB: $('.hero__title-layer--b'),
  coords: $('.hero__coords'),
  rule: $('.hero__rule'),
  lede: $('.hero__lede'),
  actions: $('.hero__actions'),
  cue: $('.hero__scroll'),
  hud: $('.hero__hud'),
  chapters: $$('.hero__chapter'),
  rail: $('.hero__rail'),
  progress: $('#hero-progress'),
  shade: $('.hero__shade'),
  // The opening fades these inner parts; the scroll film owns the wrappers, so they never collide.
  openHud: [$('.hero__chapters'), $('.hero__readout'), $('#hero-progress')],
  openCue: [$('.hero__scroll em'), $('.hero__scroll i')],
  gradeCool: $('.hero__grade--cool'),
  gradeTint: $('.hero__grade--tint'),
  story: $('#hero-story'),
  scenes: $$('.hero__scene'),
};

/**
 * Accent tokens on :root, keyed to scroll progress like the 3D grade (post.js LOOKS): muted antique gold
 * -> a petrol-tinted transition at 35 % -> technical teal at 70 % -> ice cyan at 100 %.
 */
const ACCENT_STOPS = [
  { at: 0, '--accent': '#c9a467', '--accent-hi': '#e2c896', '--accent-lo': '#9c7643' },
  { at: 0.35, '--accent': '#9db4aa', '--accent-hi': '#cddbd3', '--accent-lo': '#4d7d86' },
  { at: 0.7, '--accent': '#5fb3bf', '--accent-hi': '#b6e1e7', '--accent-lo': '#2b7d8d' },
  { at: 1, '--accent': '#a5dde5', '--accent-hi': '#e2f4f7', '--accent-lo': '#38a6b5' },
];
const tokens = (stop) => Object.fromEntries(Object.entries(stop).filter(([k]) => k !== 'at'));

if (!reducedMotion && !clean) document.documentElement.classList.add('js-intro');
if (scrollFilm) document.documentElement.classList.add('js-scroll');
if (clean) {
  // Capture mode for fallback stills: no UI over the globe.
  for (const el of [ui.content, ui.story, nav, ui.cue, ui.hud, ui.rail, $('.hero__vignette'), $('#journey-track')]) el.style.display = 'none';
} else {
  // Light doorway + our journey: its own scrubbed film after the hero (src/journey/journey.js).
  initJourney({ scrollFilm, nav });
  initFinale({ scrollFilm });
}

// ---------------------------------------------------------------- loader
let shown = 0;
function setProgress(p) {
  shown = Math.max(shown, p);
  loaderFill.style.transform = `scaleX(${shown})`;
  loaderPct.textContent = String(Math.round(shown * 100));
}
function hideLoader() {
  setProgress(1);
  loader.classList.add('is-done');
  loader.setAttribute('aria-busy', 'false');
}

// ---------------------------------------------------------------- opening (time-based, once)
/**
 * The only animation that runs on the clock: the title and frame UI arrive once the loader lifts.
 * It touches the glyphs and small UI only; everything the scroll drives lives on wrapper elements,
 * so the two never write the same property.
 */
function playOpening() {
  const tl = gsap.timeline({ delay: 0.15 });
  tl.to(nav, { opacity: 1, duration: 1.6, ease: 'sine.out' }, 0);
  tl.fromTo(ui.coords, { opacity: 0.001, y: 8 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power2.out' }, 0.2);
  for (const chars of [charsA, charsB]) {
    tl.fromTo(
      chars,
      {
        opacity: 0.001,
        y: '0.3em',
        // tracking-in done with transforms only (animating letter-spacing would relayout + re-raster every frame)
        x: (i) => `${((i - (chars.length - 1) / 2) * 0.12).toFixed(3)}em`,
      },
      { opacity: 1, y: 0, x: 0, duration: 1.8, ease: 'expo.out', stagger: { each: 0.075, from: 'center' } },
      0.35
    );
  }
  tl.fromTo(ui.rule, { opacity: 0.001, scaleX: 0 }, { opacity: 1, scaleX: 1, duration: 1.4, ease: 'expo.inOut' }, 1.0);
  tl.fromTo(ui.openHud, { opacity: 0.001 }, { opacity: 1, duration: 1.2, ease: 'sine.out', stagger: 0.12 }, 1.2);
  tl.fromTo(ui.openCue, { opacity: 0.001, y: 8 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out', stagger: 0.1 }, 1.6);
  return tl;
}

/** End state of the opening, without playing it (debug seeking). */
function showOpeningDone() {
  gsap.set([nav, ui.coords, ui.rule, ...ui.openHud, ...ui.openCue, ...charsA, ...charsB], { opacity: 1, clearProps: 'transform' });
}

function showFinalUiStatic() {
  showOpeningDone();
  gsap.set([ui.lede, ui.actions], { autoAlpha: 1 });
  gsap.set(ui.layerB, { opacity: 1 });
  gsap.set(document.documentElement, tokens(ACCENT_STOPS.at(-1)));
  gsap.set(ui.chapters.at(-1), { opacity: 1 });
  // No film to carry the scenes: they stay readable as one quiet still list.
  ui.story.classList.add('is-static');
}

// ---------------------------------------------------------------- scroll film (page layer)
/**
 * Adds the page-side of the film to a scrubbed timeline (positions are timeline seconds, same clock
 * as the 3D scene). The title opens the film, recedes while the five Arabic scenes ride the camera
 * (orbit → region → Iraq), returns in icy blue once Iraq is lit, then the hero dissolves into the page.
 * Every value is a tween on the one timeline, so scrolling back reverses all of it.
 */
function addPageFilm(tl) {
  const [ch1, ch2, ch3] = ui.chapters;
  const root = document.documentElement;

  // Accent colour journey (buttons, rule, rail, dots, cue, nav): linear in scroll, like the grade.
  tl.fromTo(root, tokens(ACCENT_STOPS[0]), { ...tokens(ACCENT_STOPS[1]), duration: FILM_END * 0.35, ease: 'none' }, 0);
  tl.to(root, { ...tokens(ACCENT_STOPS[2]), duration: FILM_END * 0.35, ease: 'none' }, FILM_END * 0.35);
  tl.to(root, { ...tokens(ACCENT_STOPS[3]), duration: FILM_END * 0.3, ease: 'none' }, FILM_END * 0.7);

  // Title colour: muted champagne → icy blue, spread over the film so it never jumps.
  tl.fromTo(ui.layerB, { opacity: 0 }, { opacity: 1, duration: TITLE_RETURN, ease: 'sine.inOut' }, 0.6);

  // The title steps back for the scenes (--story dims the mark and lights the scene field), then returns.
  tl.fromTo(hero, { '--story': 0 }, { '--story': 1, duration: 1.4, ease: 'sine.inOut' }, 1.1);
  tl.fromTo(ui.title, { scale: 1, y: 0 }, { scale: 0.9, y: '1.5vh', duration: 1.6, ease: 'sine.inOut' }, 1.1);
  tl.to(hero, { '--story': 0, duration: 1.6, ease: 'sine.inOut' }, TITLE_RETURN);
  tl.to(ui.title, { scale: 1, y: 0, duration: 1.8, ease: 'sine.inOut' }, TITLE_RETURN);
  // Veil behind the title while the camera crosses the bright desert.
  tl.fromTo(ui.content, { '--veil': 0 }, { '--veil': 1, duration: 4, ease: 'sine.inOut' }, 2.4);
  tl.to(ui.content, { '--veil': 0.35, duration: 3, ease: 'sine.inOut' }, 12);

  // The five scenes. Each fades in (lead, then its second line), holds, and fades out before the next.
  ui.scenes.forEach((scene, i) => {
    const [start, end] = SCENES[i];
    const lead = scene.querySelector('.hero__scene-lead');
    const line = scene.querySelector('.hero__scene-line');
    tl.fromTo(scene, { autoAlpha: 0, y: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'sine.out', immediateRender: true }, start);
    if (scene.classList.contains('hero__scene--reveal')) {
      // 04 · Iraq: the rule extends and the lead resolves out of a soft blur as the outline draws on (11);
      // the second line arrives with Iraq's light (12.3).
      tl.fromTo(scene.querySelector('.hero__scene-mark'), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.inOut' }, start);
      tl.fromTo(
        lead,
        { opacity: 0, scale: 1.05, filter: 'blur(10px)' },
        { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.6, ease: 'power2.out' },
        start + 0.2
      );
      tl.fromTo(line, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.1, ease: 'power2.out' }, start + 1.3);
    } else {
      tl.fromTo(lead, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1.0, ease: 'power2.out' }, start);
      tl.fromTo(line, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.0, ease: 'power2.out' }, start + 0.45);
    }
    tl.to(scene, { autoAlpha: 0, y: -14, duration: 0.8, ease: 'power1.in' }, end);
  });

  // Lede + calls to action arrive with the returning title.
  tl.fromTo(
    [ui.lede, ui.actions],
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: 1.4, ease: 'power2.out', stagger: 0.25, immediateRender: true },
    TITLE_RETURN + 0.9
  );

  // HUD chapters (camera-synced).
  tl.fromTo(ch1, { opacity: 1, y: 0 }, { opacity: 0, y: -8, duration: 0.8, ease: 'sine.in' }, 4.8);
  tl.fromTo(ch2, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, ease: 'sine.out' }, 5.4);
  tl.to(ch2, { opacity: 0, y: -8, duration: 0.8, ease: 'sine.in' }, 10.4);
  tl.fromTo(ch3, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, ease: 'sine.out' }, 11);
  tl.fromTo(ui.progress, { scaleY: 0 }, { scaleY: 1, duration: FILM_END, ease: 'none' }, 0);
  tl.to(ui.cue, { autoAlpha: 0, duration: 1.2, ease: 'sine.in' }, 0.4);

  // Hand-off: content lifts and fades, the frame sinks into the page colour.
  tl.to(ui.content, { y: '-7vh', autoAlpha: 0, duration: 2.4, ease: 'power1.in' }, FILM_END - 2.6);
  tl.to([ui.hud, ui.rail], { opacity: 0, duration: 1.8, ease: 'sine.in' }, FILM_END - 2.4);
  tl.fromTo(ui.shade, { opacity: 0 }, { opacity: 0.7, duration: 3, ease: 'sine.in' }, FILM_END - 3);
  return tl;
}

/** The next section rises in as the hero hands off: one quiet, scroll-scrubbed fade. */
function revealPage() {
  const items = $$('.section > *');
  gsap.fromTo(
    items,
    { opacity: 0, y: 28 },
    {
      opacity: 1,
      y: 0,
      ease: 'none',
      stagger: 0.12,
      scrollTrigger: { trigger: '.section', start: 'top 92%', end: 'top 48%', scrub: 0.8 },
    }
  );
}

function bindScroll(timeline) {
  ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    animation: timeline,
    // A short catch-up smooths wheel steps and touch flicks into continuous camera motion.
    scrub: 1,
    onLeave: () => nav.classList.add('is-scrolled'),
    onEnterBack: () => nav.classList.remove('is-scrolled'),
  });
  revealPage();
}

// ---------------------------------------------------------------- fallback
let fallbackOn = false;
function useFallback(reason) {
  if (fallbackOn) return;
  fallbackOn = true;
  if (reason) console.warn('[hero] using static fallback:', reason);
  const portrait = window.innerHeight > window.innerWidth;
  fallbackImg.src = `${FALLBACK_SRC}${portrait ? 'hero-portrait.jpg' : 'hero.jpg'}`;
  fallbackImg.hidden = false;
  canvas.hidden = true;
  const done = () => {
    hideLoader();
    if (!scrollFilm) {
      gsap.set(ui.gradeCool, { opacity: 0.82 });
      gsap.set(ui.gradeTint, { opacity: 0.6 });
      return showFinalUiStatic();
    }
    // Same film on the page side; the still is pushed toward Iraq and graded darker with scroll.
    const tl = gsap.timeline({ paused: true });
    tl.fromTo(fallbackImg, { scale: 1 }, { scale: 1.22, duration: FILM_END, ease: 'sine.inOut' }, 0);
    // Same colour journey on the still: into petrol / midnight, then teal light over Iraq.
    tl.fromTo(ui.gradeCool, { opacity: 0 }, { opacity: 0.82, duration: FILM_END, ease: 'none' }, 0);
    tl.fromTo(ui.gradeTint, { opacity: 0 }, { opacity: 0.6, duration: 8, ease: 'sine.inOut' }, 11);
    addPageFilm(tl);
    playOpening();
    bindScroll(tl);
  };
  fallbackImg.decode().then(done, done);
}

// ---------------------------------------------------------------- HUD readout
function bindReadout(exp) {
  const lat = $('#hud-lat');
  const lon = $('#hud-lon');
  const alt = $('#hud-alt');
  let last = '';
  let n = 0;
  gsap.ticker.add(() => {
    if (!exp.active || n++ % 3) return; // ~20 updates/s is plenty for a readout
    const v = exp.view;
    const a = `${Math.abs(v.lat).toFixed(2)}°${v.lat >= 0 ? 'N' : 'S'}`;
    const b = `${Math.abs(v.lon).toFixed(2)}°${v.lon >= 0 ? 'E' : 'W'}`;
    const c = `ALT ${Math.round(v.altKm / 10) * 10 >= 1000 ? (Math.round(v.altKm / 10) * 10).toLocaleString('en-US') : Math.round(v.altKm)} KM`;
    const key = a + b + c;
    if (key === last) return;
    last = key;
    lat.textContent = a;
    lon.textContent = b;
    alt.textContent = c;
  });
}

// ---------------------------------------------------------------- boot
async function boot() {
  if (!hasWebGL2() || params.has('fallback')) return useFallback(params.has('fallback') ? 'forced' : 'WebGL2 unavailable');

  const { HeroExperience } = await import('./hero/experience.js');
  const forced = params.get('q');
  const quality = detectQuality(forced === 'low' || forced === 'high' ? forced : undefined);

  const exp = new HeroExperience({
    canvas,
    quality,
    reducedMotion,
    onProgress: (p) => setProgress(p * 0.96),
    onFatal: (e) => {
      exp.setActive(false);
      useFallback(e.message);
    },
  });
  if (params.has('look')) exp.lookOverride = Number(params.get('look'));

  // Very slow networks get the still image rather than an endless loader.
  const timeout = setTimeout(() => useFallback('load timeout'), 20000);
  try {
    await exp.init();
  } catch (e) {
    clearTimeout(timeout);
    return useFallback(e);
  }
  clearTimeout(timeout);
  if (fallbackOn) return;
  window.__hero = exp; // handy for tuning from the console

  // One master timeline for the scene and the page: scroll scrubs it, nothing else plays it.
  const master = exp.timeline;
  if (scrollFilm) addPageFilm(master);

  // Let the GPU absorb the first full-screen canvas frames while the loader still covers them.
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  hideLoader();
  bindReadout(exp);

  if (!scrollFilm) {
    // Reduced motion: no flight. The hero is a normal section showing Iraq in its final light.
    master.seek(HERO_REST);
    exp.start();
    showFinalUiStatic();
  } else if (seekParam !== null) {
    exp.start({ at: seekParam === 'end' ? FILM_END : Number(seekParam) });
    if (!clean) showOpeningDone();
  } else {
    exp.start();
    playOpening();
    bindScroll(master);
  }

  // Never render while nobody can see it.
  let onScreen = true;
  let covered = false; // the journey's blackout fully covers the hero
  const sync = () => exp.setActive(onScreen && !covered && !document.hidden);
  document.addEventListener('journey:cover', (e) => {
    covered = e.detail;
    sync();
  });
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);

  if (params.has('fps')) showFps();
}

function showFps() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;font:11px monospace;color:#9f9;background:#0008;padding:3px 6px';
  document.body.appendChild(el);
  let n = 0;
  let last = performance.now();
  gsap.ticker.add(() => {
    n++;
    const now = performance.now();
    if (now - last > 500) {
      el.textContent = `${Math.round((n * 1000) / (now - last))} fps`;
      n = 0;
      last = now;
    }
  });
}

boot();
