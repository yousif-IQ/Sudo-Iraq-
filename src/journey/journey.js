import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { buildExplainer } from './explain.js';
import { buildBackdrop } from './backdrop.js';

/**
 * Light doorway → our journey. A second scroll film after the Earth-to-Iraq hero, on its own scrubbed
 * timeline (same architecture: one GSAP timeline, scroll drives it, scrolling back reverses it).
 *
 * The track overlaps the hero's last screen (`.journey-track` negative margin in styles.css), so the
 * blackout fades the finished Iraq frame to black. Positions below are timeline units; the track height
 * sets how much scroll one unit takes (22svh desktop, 19svh mobile).
 */
export const JOURNEY = {
  black: 0, // 01 · Iraq fades to pure black
  lines: 2.4, // 02 · two thin lines of light emerge and grow vertically
  open: 4.8, // 03 · the lines part, light fills the gap, bloom + faint rays
  sayA: 6.0, //      "الأفكار وحدها ما تكفي..."
  sayB: 7.4, //      "لازم تتحول إلى واقع."
  sayOut: 9.6,
  flood: 10.2, //    the light floods the frame (white at 12.4)
  reveal: 12.9, // 04 · white resolves into the activity archive
  lead: 13.9, //      "ومن هنا بدت رحلتنا..."
  title: 15.2, //     OUR JOURNEY – SUDO IRAQ
  introOut: 17.6,
  chapters: 18.2, //  activity chapters
  chapterLen: 2.6, // default; a chapter can hold longer with data-len (e.g. the results chapter)
  hold: 3.8, //       the last chapter holds this long, then the page slides up over it
};

/** Chapter start times and the film's end, from JOURNEY + each chapter's optional data-len. */
function chapterTimes(chapters) {
  const lens = chapters.map((ch) => parseFloat(ch.dataset.len) || JOURNEY.chapterLen);
  const starts = [];
  let t = JOURNEY.chapters;
  for (const len of lens) {
    starts.push(t);
    t += len;
  }
  return { lens, starts, end: t + JOURNEY.hold };
}

const VIDEO = /\.(mp4|webm|mov)$/i;
const ASSETS = `${import.meta.env.BASE_URL}assets/`;

function mediaEl(src, { thumb = false } = {}) {
  const url = /^(https?:)?\//.test(src) ? src : ASSETS + src;
  let el;
  if (VIDEO.test(src)) {
    el = document.createElement('video');
    Object.assign(el, { muted: true, loop: true, playsInline: true, preload: thumb ? 'metadata' : 'auto' });
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
  } else {
    el = document.createElement('img');
    el.alt = '';
    el.decoding = 'async';
  }
  el.dataset.src = url;
  return el;
}

/**
 * Designed cover for an index tile, from `data-cover` on the chapter (photos win when the chapter has them):
 *   "logo | path | #accent"  an official logo on a lit midnight card
 *   "stat | number | label"   one real figure from the chapter, set large
 *   "pattern"                 an abstract light motif, for chapters without media yet
 */
function coverArt(spec, pending) {
  if (!spec) return null;
  const [kind, a = '', b = ''] = spec.split('|').map((s) => s.trim());
  const art = document.createElement('div');
  art.className = `journey__art journey__art--${kind}`;
  art.setAttribute('aria-hidden', 'true');
  if (kind === 'logo') {
    const img = mediaEl(a);
    art.appendChild(img);
    if (b) art.style.setProperty('--accent', b);
    pending.push(img);
    img.addEventListener('error', () => img.remove(), { once: true });
  } else if (kind === 'stat') {
    const big = document.createElement('b');
    big.textContent = a;
    const small = document.createElement('small');
    small.lang = 'ar';
    small.dir = 'rtl';
    small.textContent = b;
    art.append(big, small);
  }
  return art;
}

/** Builds each chapter's media from `data-media` (real SUDO IRAQ photos / videos only) and the index tiles. */
function buildMedia(root) {
  const chapters = [...root.querySelectorAll('.journey__chapter')];
  const tiles = root.querySelector('.journey__tiles');
  const pending = [];
  chapters.forEach((ch, i) => {
    const num = ch.querySelector('.journey__chapter-num');
    ch.dataset.num = num.textContent.trim();
    num.textContent = `${ch.dataset.num} / ${String(chapters.length).padStart(2, '0')}`;
    const list = (ch.dataset.media || '').split(',').map((s) => s.trim()).filter(Boolean);

    const tile = document.createElement('li');
    tile.className = 'journey__tile';
    const n = document.createElement('span');
    n.textContent = ch.dataset.num;
    const name = document.createElement('strong');
    name.lang = 'ar';
    name.dir = 'rtl';
    name.textContent = ch.querySelector('h3').textContent;
    const label = document.createElement('em');
    label.textContent = ch.querySelector('p').textContent;
    tile.append(n, name, label);
    tiles.appendChild(tile);
    tiles.style.setProperty('--tiles', chapters.length);
    const art = coverArt(ch.dataset.cover, pending);
    if (art) {
      tile.prepend(art);
      tile.classList.add('has-art');
    }

    if (ch.querySelector('.journey__results')) ch.classList.add('has-results');
    const company = ch.querySelector('.journey__company');
    if (company) {
      ch.classList.add('has-company');
      ch.reel = buildPhones(company);
    }
    const ticker = ch.querySelector('.journey__ticker');
    if (ticker) {
      // Security research board: a second copy of the list makes the endless upward scroll seamless.
      ch.classList.add('has-research');
      const list = ticker.querySelector('.journey__vulns');
      const copy = list.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
      list.after(copy);
      ticker.style.setProperty('--rows', list.children.length);
      ch.reel = buildExplainer(ch, ch.querySelector('.journey__research'));
    }

    const box = document.createElement('div');
    box.className = 'journey__chapter-media';
    ch.prepend(box);
    buildBackdrop(ch, box);
    if (ch.dataset.emblem) {
      // A partner's official logo, centred on the typographic frame, with a slow drift and a light sweep.
      const emblem = document.createElement('figure');
      emblem.className = 'journey__emblem';
      const img = mediaEl(ch.dataset.emblem);
      img.alt = ch.dataset.emblemAlt || '';
      emblem.style.setProperty('--emblem', `url("${img.dataset.src}")`);
      emblem.appendChild(img);
      box.after(emblem);
      ch.classList.add('has-emblem');
      pending.push(img);
      img.addEventListener('error', () => (emblem.remove(), ch.classList.remove('has-emblem')), { once: true });
    }
    if (!list.length) {
      ch.classList.add('is-empty');
      tile.classList.add('is-empty');
      if (import.meta.env.DEV && !ch.classList.contains('has-results') && !ch.classList.contains('has-research') && !ch.classList.contains('has-company') && !ch.dataset.emblem) {
        const todo = document.createElement('small');
        todo.className = 'journey__todo';
        todo.textContent = 'dev: add real photos/videos → data-media in index.html (files in public/assets/)';
        ch.querySelector('.journey__chapter-copy').appendChild(todo);
      }
      return;
    }
    // Each entry: "path | caption | focus" (caption and focus optional). All of them become one reel.
    const items = list.map((entry) => {
      const [src, caption = '', focus = ''] = entry.split('|').map((s) => s.trim());
      return { src, caption, focus };
    });
    tile.querySelector('.journey__art')?.remove();
    const tileMedia = mediaEl(items[0].src, { thumb: true });
    tile.prepend(tileMedia);
    tileMedia.addEventListener('error', () => tileMedia.remove(), { once: true });
    pending.push(tileMedia);

    if (ch.dataset.layout === 'cards') {
      buildCards(ch, items, pending);
      return;
    }

    const meta = document.createElement('div');
    meta.className = 'journey__reel';
    meta.setAttribute('aria-hidden', 'true');
    const count = document.createElement('span');
    count.className = 'journey__reel-count';
    const captions = document.createElement('span');
    captions.className = 'journey__reel-captions';
    captions.lang = 'ar';
    captions.dir = 'rtl';
    const bars = document.createElement('span');
    bars.className = 'journey__reel-bars';
    meta.append(count, captions, bars);

    const shots = items.map(({ src, caption, focus }) => {
      const shot = document.createElement('div');
      shot.className = 'journey__shot';
      if (focus) shot.style.setProperty('--focus', focus);
      const m = mediaEl(src);
      shot.appendChild(m);
      box.appendChild(shot);
      const cap = document.createElement('span');
      cap.textContent = caption;
      captions.appendChild(cap);
      const bar = document.createElement('i');
      bar.appendChild(document.createElement('b'));
      bars.appendChild(bar);
      pending.push(m);
      // Decode ahead so a crossfade never waits on a full-size photo.
      if (m.decode) m.addEventListener('load', () => m.decode().catch(() => {}), { once: true });
      const s = { shot, cap, bar, media: m };
      m.addEventListener(
        'error',
        () => {
          // A listed file that does not load leaves the reel, never a broken image.
          shot.remove();
          cap.remove();
          bar.remove();
          reel.shots.splice(reel.shots.indexOf(s), 1);
          if (!reel.shots.length) {
            ch.classList.add('is-empty');
            tile.classList.add('is-empty');
            meta.remove();
          }
          reel.render();
        },
        { once: true }
      );
      return s;
    });
    ch.appendChild(meta);
    if (shots.length < 2) bars.remove();
    const reel = makeReel(shots, count);
    ch.reel = reel;
  });
  return { chapters, pending };
}

/**
 * Card layout (data-layout="cards"): the chapter's photos as square cards, each with its caption under it
 * ("title · place" splits into a heading and a place line). Scroll brings them in; on screen a spotlight
 * walks the cards in real time (CARDS.hold s each: lit photo, slow push, progress line), and the pointer
 * tilts the card under it.
 */
/**
 * Company showcase: the product phones take turns in front (real time, only while the chapter is live),
 * and the stage leans a few degrees toward a mouse pointer.
 */
const PHONES = { hold: 3 };
function buildPhones(company) {
  const stage = company.querySelector('.journey__phones');
  const phones = [...stage.children];
  phones.forEach((phone, k) => phone.style.setProperty('--k', k));
  stage.style.setProperty('--n', phones.length);
  company.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(stage, { rotateY: x * 8, rotateX: -y * 6, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
  });
  company.addEventListener('pointerleave', () => gsap.to(stage, { rotateY: 0, rotateX: 0, duration: 0.9, ease: 'power3.out', overwrite: 'auto' }));
  // Hovering or focusing a phone brings it forward and holds it there.
  let held = -1;
  phones.forEach((phone, k) => {
    phone.addEventListener('pointerenter', () => ((held = k), light(k)));
    phone.addEventListener('pointerleave', () => (held = -1));
  });
  let lit = -1;
  const light = (k) => {
    if (k === lit) return;
    lit = k;
    phones.forEach((phone, i) => phone.classList.toggle('is-front', i === k));
  };
  let t = 0;
  let running = false;
  const tick = (_, dt) => {
    if (held < 0) t += dt / 1000;
    light(held >= 0 ? held : Math.floor(t / PHONES.hold) % phones.length);
  };
  light(2); // حاضر (the AI employee) opens in front
  t = 2 * PHONES.hold;
  return {
    play() {
      if (running) return;
      running = true;
      gsap.ticker.add(tick);
    },
    stop() {
      running = false;
      gsap.ticker.remove(tick);
    },
  };
}

const CARDS = { hold: 3.4, zoom: 0.1 };
function buildCards(ch, items, pending) {
  ch.classList.add('has-cards');
  const grid = document.createElement('ol');
  grid.className = 'journey__cards';
  grid.lang = 'ar';
  grid.dir = 'rtl';
  const pad = (n) => String(n).padStart(2, '0');
  const cards = items.map(({ src, caption, focus }, k) => {
    const [title, place = ''] = caption.split('·').map((s) => s.trim());
    const card = document.createElement('li');
    card.className = 'journey__card';
    const frame = document.createElement('div');
    frame.className = 'journey__card-frame';
    if (focus) frame.style.setProperty('--focus', focus);
    const media = mediaEl(src);
    media.alt = caption;
    const bar = document.createElement('i');
    bar.className = 'journey__card-bar';
    frame.append(media, bar);
    const text = document.createElement('div');
    text.className = 'journey__card-text';
    const num = document.createElement('span');
    num.className = 'journey__card-num';
    num.dir = 'ltr';
    num.textContent = `${pad(k + 1)} / ${pad(items.length)}`;
    const h = document.createElement('h4');
    h.textContent = title;
    text.append(num, h);
    if (place) {
      const where = document.createElement('span');
      where.className = 'journey__card-place';
      where.textContent = place;
      text.append(where);
    }
    card.append(frame, text);
    grid.appendChild(card);
    pending.push(media);
    if (media.decode) media.addEventListener('load', () => media.decode().catch(() => {}), { once: true });
    const c = { card, media, bar };
    media.addEventListener(
      'error',
      () => {
        // A listed file that does not load leaves the grid, never a broken image.
        card.remove();
        cards.splice(cards.indexOf(c), 1);
        grid.style.setProperty('--cards', cards.length);
      },
      { once: true }
    );
    // Pointer tilt: a few degrees toward the cursor, eased back on leave.
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(frame, { rotateY: x * 10, rotateX: -y * 10, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    });
    card.addEventListener('pointerleave', () => {
      gsap.to(frame, { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
    });
    return c;
  });
  grid.style.setProperty('--cards', cards.length);
  ch.appendChild(grid);

  // The spotlight, on real time like the reels, only while the chapter is on screen.
  let t = 0;
  let running = false;
  let lit = -1;
  const spot = {
    render() {
      const n = cards.length;
      if (!n) return;
      const k = Math.floor(t / CARDS.hold) % n;
      const p = (t % CARDS.hold) / CARDS.hold;
      if (k !== lit) {
        lit = k;
        cards.forEach((c, j) => c.card.classList.toggle('is-lit', j === k));
      }
      cards.forEach((c, j) => {
        c.bar.style.transform = `scaleX(${j === k ? p.toFixed(4) : 0})`;
        if (j === k) c.media.style.transform = `scale(${(1 + CARDS.zoom * p).toFixed(4)})`;
      });
    },
    tick(_, dt) {
      t += Math.min(dt, 100) / 1000;
      spot.render();
    },
    play() {
      if (running) return;
      running = true;
      t = 0;
      lit = -1;
      gsap.ticker.add(spot.tick);
    },
    stop() {
      if (!running) return;
      running = false;
      gsap.ticker.remove(spot.tick);
    },
  };
  spot.render();
  ch.reel = spot;
}

/**
 * The photo reel of one chapter: every photo full-frame, each one held for REEL.hold seconds with a slow
 * Ken Burns push, then a crossfade into the next, looping. It runs on real time (not scroll) and only
 * while its chapter is the one on screen; the caption, counter and progress bars follow the current shot.
 */
const REEL = { hold: 5.6, fade: 1.6, zoom: 0.12 };
function makeReel(shots, count) {
  const ease = gsap.parseEase('sine.inOut');
  let t = 0;
  let running = false;
  const pad = (n) => String(n).padStart(2, '0');
  const reel = {
    shots,
    render() {
      const n = shots.length;
      if (!n) return;
      const D = REEL.hold;
      const cycle = n * D;
      const local = t % cycle;
      const k = Math.floor(local / D);
      const p = local - k * D;
      const fading = n > 1 && t >= D && p < REEL.fade;
      const prev = (k - 1 + n) % n;
      // A dip through the midnight backdrop, not a plain crossfade: the outgoing shot is nearly gone before
      // the incoming one rises, so two portraits framed alike never melt into one face.
      const q = p / REEL.fade;
      const clamp = (v) => Math.min(1, Math.max(0, v));
      shots.forEach((s, j) => {
        let opacity = 0;
        let age = 0;
        if (j === k) {
          opacity = fading ? ease(clamp((q - 0.4) / 0.6)) : 1;
          age = p;
        } else if (j === prev && fading) {
          opacity = 1 - ease(clamp(q / 0.6));
          age = p + D;
        }
        s.shot.style.opacity = opacity;
        s.shot.style.visibility = opacity > 0 ? 'visible' : 'hidden'; // hidden layers are not composited
        s.shot.style.zIndex = j === k ? 2 : 1;
        s.cap.style.opacity = j === k ? (fading ? ease(clamp((q - 0.4) / 0.6)) : 1) : 0;
        s.bar.firstChild.style.transform = `scaleX(${j < k ? 1 : j === k ? Math.min(1, p / D) : 0})`;
        if (opacity > 0) {
          // Slow push in, alternating drift direction per shot.
          const life = Math.min(1, age / (D + REEL.fade));
          const dir = j % 2 ? -1 : 1;
          s.media.style.transform = `scale(${(1 + REEL.zoom * (1 - life)).toFixed(4)}) translate3d(${(dir * 1.6 * life).toFixed(3)}%, ${(-0.8 * life).toFixed(3)}%, 0)`;
        }
      });
      count.textContent = `${pad(k + 1)} / ${pad(n)}`;
    },
    tick(_, dt) {
      t += Math.min(dt, 100) / 1000;
      reel.render();
    },
    play() {
      if (running) return;
      running = true;
      t = 0;
      gsap.ticker.add(reel.tick);
    },
    stop() {
      if (!running) return;
      running = false;
      gsap.ticker.remove(reel.tick);
    },
  };
  reel.render();
  return reel;
}

/** Starts the downloads once the journey is near (they are far down the page). */
function loadWhenNear(track, els) {
  if (!els.length) return;
  const load = () => els.forEach((el) => el.dataset.src && ((el.src = el.dataset.src), delete el.dataset.src));
  new IntersectionObserver(
    (entries, io) => {
      if (entries.some((e) => e.isIntersecting)) {
        load();
        io.disconnect();
      }
    },
    { rootMargin: '150% 0px' }
  ).observe(track);
}

export function initJourney({ scrollFilm, nav }) {
  const track = document.getElementById('journey-track');
  const stage = document.getElementById('journey');
  if (!track) return;
  const q = (s) => stage.querySelector(s);
  const qa = (s) => [...stage.querySelectorAll(s)];
  const { chapters, pending } = buildMedia(stage);
  loadWhenNear(track, pending);
  const { lens, starts, end } = chapterTimes(chapters);
  // Scroll length follows the film: the track is `end` units + one screen (journey.css).
  track.style.setProperty('--units', end.toFixed(2));

  const beamR = q('.journey__beam--r');
  const beamL = q('.journey__beam--l');
  const beams = [beamR, beamL];
  const fill = q('.journey__fill');
  const bloom = q('.journey__bloom');
  const rays = q('.journey__rays');
  // Half the doorway's open width, from the CSS token (--door-half) via the fill's laid-out width.
  const half = () => fill.offsetWidth / 2;

  if (!scrollFilm) {
    // Reduced motion: no film. The doorway rests open and everything reads as a normal section.
    track.classList.add('is-static');
    gsap.set(beamR, { x: half });
    gsap.set(beamL, { x: () => -half() });
    gsap.set(beams, { opacity: 1 });
    gsap.set(fill, { opacity: 0.88 });
    gsap.set(bloom, { opacity: 0.6 });
    gsap.set(rays, { opacity: 0.3 });
    return;
  }

  const J = JOURNEY;
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  const navParts = [...nav.children];

  // 01 · blackout over the finished hero; the interface leaves with it.
  tl.fromTo(q('.journey__black'), { opacity: 0 }, { opacity: 1, duration: 1.6, ease: 'sine.inOut' }, J.black);
  tl.fromTo(navParts, { autoAlpha: 1 }, { autoAlpha: 0, duration: 1, ease: 'sine.in' }, J.black);
  tl.set(nav, { visibility: 'hidden' }, J.black + 1);

  // 02 · light emergence: two hairlines, almost one, growing out of the dark.
  tl.fromTo(beams, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'sine.inOut' }, J.lines);
  tl.fromTo(beams, { scaleY: 0.03 }, { scaleY: 1, duration: 2.4, ease: 'power2.inOut' }, J.lines);
  tl.fromTo(bloom, { opacity: 0, scale: 0.4 }, { opacity: 0.2, scale: 0.6, duration: 2.4, ease: 'sine.inOut' }, J.lines + 0.2);

  // 03 · the lines part; light fills the opening, the bloom swells, faint rays turn.
  tl.fromTo(beamR, { x: 0 }, { x: half, duration: 3.2, ease: 'power2.inOut' }, J.open);
  tl.fromTo(beamL, { x: 0 }, { x: () => -half(), duration: 3.2, ease: 'power2.inOut' }, J.open);
  tl.fromTo(fill, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 3.2, ease: 'power2.inOut' }, J.open);
  tl.to(bloom, { opacity: 0.72, scale: 1, duration: 3.4, ease: 'sine.inOut' }, J.open + 0.2);
  tl.fromTo(rays, { opacity: 0, rotation: -4, scale: 0.9 }, { opacity: 0.5, rotation: 2, scale: 1, duration: 4, ease: 'sine.inOut' }, J.open + 0.6);
  const sayA = q('.journey__say-a');
  const sayB = q('.journey__say-b');
  tl.fromTo(sayA, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out' }, J.sayA);
  tl.fromTo(sayB, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out' }, J.sayB);
  tl.to([sayA, sayB], { autoAlpha: 0, y: -12, duration: 0.8, ease: 'power1.in', stagger: 0.15 }, J.sayOut);

  // The light takes the whole frame.
  tl.to(beamR, { x: () => innerWidth * 0.6, opacity: 0, duration: 2.2, ease: 'power2.in' }, J.flood);
  tl.to(beamL, { x: () => -innerWidth * 0.6, opacity: 0, duration: 2.2, ease: 'power2.in' }, J.flood);
  tl.to(fill, { scaleX: () => (innerWidth / (2 * half())) * 1.2, scaleY: 2.8, opacity: 1, duration: 2.2, ease: 'power2.in' }, J.flood);
  tl.to(rays, { opacity: 0.9, scale: 1.3, rotation: 5, duration: 2.2, ease: 'power2.in' }, J.flood);
  const flood = q('.journey__flood');
  tl.fromTo(flood, { opacity: 0 }, { opacity: 1, duration: 2.2, ease: 'power2.in' }, J.flood);
  tl.set(q('.journey__open'), { autoAlpha: 0 }, J.reveal - 0.3); // hidden under the white: stop painting it

  // 04 · the white resolves into the archive.
  const intro = q('.journey__intro');
  tl.fromTo(intro, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, J.reveal - 0.3);
  tl.fromTo(q('.journey__tiles'), { scale: 1.08 }, { scale: 1, duration: 3.4, ease: 'power2.out' }, J.reveal);
  tl.fromTo(qa('.journey__tile'), { y: (i) => (i % 2 ? 26 : -26) }, { y: 0, duration: 3.4, ease: 'power2.out' }, J.reveal);
  tl.to(flood, { opacity: 0, duration: 2, ease: 'sine.inOut' }, J.reveal);
  tl.fromTo(q('.journey__lead'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out' }, J.lead);
  const [t1, rule, t2] = q('.journey__title').children;
  tl.fromTo(t1, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 1.4, ease: 'power3.out' }, J.title);
  tl.fromTo(t2, { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0, duration: 1.4, ease: 'power3.out' }, J.title + 0.1);
  tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'expo.inOut' }, J.title);
  tl.set(nav, { visibility: 'visible' }, J.title + 0.4);
  tl.to(navParts, { autoAlpha: 1, duration: 1, ease: 'sine.out' }, J.title + 0.4);
  tl.to(intro, { autoAlpha: 0, duration: 1, ease: 'power1.in' }, J.introOut);

  // The chapters: each crossfades in over the last, its photo drifting slowly.
  const chrome = q('.journey__chrome');
  const steps = qa('.journey__steps i');
  tl.fromTo(chrome, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'sine.out' }, J.chapters);
  chapters.forEach((ch, i) => {
    const s = starts[i];
    const len = lens[i];
    tl.fromTo(ch, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'sine.inOut' }, s);
    // A gentle scroll-tied settle; the photos' own motion is the reel (real time, see makeReel).
    tl.fromTo(ch.querySelector('.journey__chapter-media'), { scale: 1.05 }, { scale: 1, duration: len + 1.4 }, s);
    const reelUi = ch.querySelector('.journey__reel');
    if (reelUi) tl.fromTo(reelUi, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' }, s + 0.7);
    tl.fromTo(ch.querySelector('.journey__chapter-copy').children, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out', stagger: 0.12 }, s + 0.35);
    // Cards rise out of depth one by one, then the row drifts slowly with the scroll.
    const cardGrid = ch.querySelector('.journey__cards');
    if (cardGrid) {
      cardGrid.querySelectorAll('.journey__card').forEach((card, k) => {
        tl.fromTo(card, { autoAlpha: 0, y: 70, rotateX: -24, scale: 0.9 }, { autoAlpha: 1, y: 0, rotateX: 0, scale: 1, duration: 1.1, ease: 'power3.out' }, s + 0.45 + k * 0.28);
      });
      tl.fromTo(cardGrid, { xPercent: -2.5 }, { xPercent: 2.5, duration: len + 1.4, ease: 'none' }, s);
    }
    // Results rows arrive one by one (one tween each: a staggered fromTo only pre-hides its first target).
    ch.querySelectorAll('.journey__result').forEach((row, k) => {
      tl.fromTo(row, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' }, s + 0.6 + k * 0.45);
    });
    const company = ch.querySelector('.journey__company');
    if (company) {
      const pitch = company.querySelector('.journey__company-pitch');
      tl.fromTo([...pitch.children].slice(0, 2), { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.2 }, s + 0.4);
      company.querySelectorAll('.journey__services li').forEach((li, k) => {
        tl.fromTo(li, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out' }, s + 0.9 + k * 0.2);
      });
      tl.fromTo(pitch.querySelector('.journey__company-link'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, s + 1.8);
      company.querySelectorAll('.journey__phone').forEach((phone, k) => {
        tl.fromTo(phone, { autoAlpha: 0, yPercent: 30 }, { autoAlpha: 1, yPercent: 0, duration: 1.2, ease: 'power3.out' }, s + 0.5 + k * 0.22);
      });
      tl.fromTo(company.querySelector('.journey__phones'), { y: 30 }, { y: -30, duration: len + 1.4, ease: 'none' }, s);
    }
    const research = ch.querySelector('.journey__research');
    if (research) {
      tl.fromTo(research.querySelectorAll('.journey__research-stats > *'), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out', stagger: 0.18 }, s + 0.5);
      tl.fromTo(research.querySelector('.journey__ticker'), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out' }, s + 1);
      const explain = ch.querySelector('.journey__explain');
      if (explain) {
        tl.fromTo(explain, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out' }, s + 0.8);
        tl.fromTo(explain, { y: 0 }, { y: -18, duration: len, ease: 'none', immediateRender: false }, s + 1.9);
      }
    }
    tl.fromTo(steps[i], { opacity: 0.22 }, { opacity: 1, duration: 0.5 }, s);
    if (i < chapters.length - 1) {
      tl.to(ch, { autoAlpha: 0, duration: 0.6, ease: 'sine.in' }, s + len + 0.6);
      tl.to(steps[i], { opacity: 0.4, duration: 0.5 }, s + len);
    }
  });
  tl.set({}, {}, end);

  // Videos play only while their chapter is on screen; the hero stops rendering once it is under black.
  const videos = chapters.map((ch) => ch.querySelector('.journey__chapter-media video'));
  let covered = false;
  let current = -1;
  tl.eventCallback('onUpdate', () => {
    const t = tl.time();
    const c = t > 1.7;
    if (c !== covered) {
      covered = c;
      document.dispatchEvent(new CustomEvent('journey:cover', { detail: c }));
    }
    let idx = -1;
    starts.forEach((st, i) => t >= st - 0.2 && (idx = i));
    if (idx === current) return;
    current = idx;
    videos.forEach((v, i) => v && (i === idx ? v.play().catch(() => {}) : v.pause()));
    chapters.forEach((ch, i) => ch.reel && (i === idx ? ch.reel.play() : ch.reel.stop()));
    chapters.forEach((ch, i) => ch.classList.toggle('is-live', i === idx)); // CSS loops (the research ticker) run only on screen
  });

  ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    animation: tl,
    scrub: 1,
    invalidateOnRefresh: true, // door width / viewport-based distances are re-measured on resize
  });
  return tl;
}
