import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * The last door. Pinned (sticky); the light is scrubbed by scroll, in timeline units:
 *   0   ─ 2.6  "خمس فصول كتبناها." / "والسادس ينتظر اسمك." in the dark
 *   2.6 ─ 4    two lines of light rise in the centre (the opening's vocabulary, never a physical door)
 *   4   ─ 6    they part, a soft bloom fills the gap, then settles to a glow
 *   5.6        the question writes itself, right to left, with a pen of light. This part plays in real
 *              time once reached (the speed of a hand, not of a scroll wheel) and rewinds if the
 *              visitor scrolls back above it.
 *   6.8 ─ 9.1  one line and the button rise; hold
 * Without the scroll film (reduced motion) the section is a plain still: the markup's defaults are the
 * finished state.
 */
const FEATHER = 0.14; // soft edge of the ink, as a share of the line's width
const WRITE_AT = 5.6;

export function initFinale({ scrollFilm }) {
  const track = document.querySelector('.finale-track');
  if (!track) return;
  const root = track.querySelector('.finale');
  const svg = root.querySelector('.finale__svg');
  const text = svg.querySelector('.finale__write');
  const wipe = svg.querySelector('.finale__wipe');
  const feather = svg.querySelector('.finale__feather');
  const pen = svg.querySelector('.finale__pen');

  const cta = root.querySelector('[data-join]');
  if (cta.dataset.join) cta.href = cta.dataset.join;
  else if (import.meta.env.DEV) console.warn('[finale] add the real join link: data-join on .finale__cta in index.html');

  // Ink reveal from the right edge (Arabic is written right to left): everything right of the pen is
  // written, a feathered band trails just left of it.
  const state = { p: 1 };
  let box = null;
  const ink = (p) => {
    if (!box) return;
    const f = box.width * FEATHER;
    const edge = box.x + box.width - p * (box.width + f); // where the pen is
    const y = box.y - 50;
    const h = box.height + 100;
    const right = box.x + box.width + 5000; // far past the line: a stale box can never clip it
    for (const [el, x, w] of [
      [wipe, edge + f, right - (edge + f)],
      [feather, edge, f],
    ]) {
      el.setAttribute('x', x);
      el.setAttribute('width', Math.max(0, w));
      el.setAttribute('y', y);
      el.setAttribute('height', h);
    }
    pen.setAttribute('x1', edge + f * 0.5);
    pen.setAttribute('x2', edge + f * 0.5);
  };

  // The line's box in SVG units, once the Arabic font is in; the viewBox is fitted to it.
  const fit = () => {
    try {
      const b = text.getBBox();
      if (!b.width) return;
      box = b;
      svg.setAttribute('viewBox', `${b.x - 8} ${b.y - 8} ${b.width + 16} ${b.height + 16}`);
      pen.setAttribute('y1', b.y + b.height * 0.06);
      pen.setAttribute('y2', b.y + b.height * 0.94);
      ink(state.p);
    } catch {
      /* not rendered yet */
    }
  };

  const write = gsap.to(state, {
    p: 1,
    duration: 2.8,
    ease: 'power1.inOut',
    paused: true,
    onUpdate: () => ink(state.p),
    // the pen glows only while it moves
    onStart: () => gsap.to(pen, { opacity: 1, duration: 0.3, overwrite: true }),
    onComplete: () => gsap.to(pen, { opacity: 0, duration: 0.7, overwrite: true }),
  });

  // The Arabic face (weight 500) is only fetched once this line needs it, which can be after
  // fonts.ready has resolved: measure again whenever any face lands, and once more before writing.
  fit();
  const refit = () => {
    fit();
    ScrollTrigger.refresh();
  };
  if (document.fonts) {
    document.fonts.ready.then(refit);
    document.fonts.addEventListener('loadingdone', refit);
    const family = getComputedStyle(text).fontFamily;
    document.fonts.load(`500 120px ${family}`, text.textContent).then(refit, () => {});
  }

  if (!scrollFilm) {
    track.classList.add('is-static');
    return; // state.p is 1: the question is fully written
  }
  state.p = 0;
  ink(0);

  const q = (s) => root.querySelector(s);
  const tl = gsap.timeline({ defaults: { ease: 'none' } });

  // Every start state is a set at 0, inside the timeline, so a ScrollTrigger refresh (which reverts and
  // re-renders) restores it: fromTo start states on tweens the playhead has not reached would be lost.
  const up = (el, y) => tl.set(el, { autoAlpha: 0, y }, 0);
  up(q('.finale__say-a'), 16);
  up(q('.finale__say-b'), 16);
  tl.set(q('.finale__say'), { autoAlpha: 1 }, 0);
  tl.set(root, { '--rise': 0, '--open': 0, '--flash': 0, '--glow': 0 }, 0);
  up(q('.finale__lede'), 14);
  up(q('.finale__actions'), 14);

  const show = { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' };
  // the two sentences in the dark
  tl.to(q('.finale__say-a'), show, 0.2);
  tl.to(q('.finale__say-b'), show, 1.1);
  tl.to(q('.finale__say'), { autoAlpha: 0, y: -14, duration: 0.8, ease: 'power1.in' }, 2.6);

  // the light: rise, part, bloom, settle
  tl.to(root, { '--rise': 1, duration: 1.4, ease: 'power2.out' }, 2.6);
  tl.to(root, { '--open': 1, duration: 1.2, ease: 'power3.inOut' }, 4);
  tl.to(root, { '--flash': 1, '--glow': 1, duration: 0.8, ease: 'power2.in' }, 4.2);
  tl.to(root, { '--flash': 0, duration: 1, ease: 'power2.out' }, 5);
  tl.to(root, { '--glow': 0.45, '--rise': 0.55, duration: 1, ease: 'sine.inOut' }, 5);

  // the line and the button, once the question has had time to be written
  tl.to(q('.finale__lede'), show, 6.8);
  tl.to(q('.finale__actions'), show, 7.2);
  tl.to({}, { duration: 1 }, 8.1); // hold

  const at = WRITE_AT / tl.duration();
  const st = ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.6,
    animation: tl,
    onUpdate: (self) => {
      if (self.progress >= at) {
        if (write.progress() < 1 && !write.isActive()) {
          if (write.progress() === 0) fit();
          write.play();
        }
      } else if (self.progress < at - 0.04 && write.progress() > 0) {
        write.pause(0);
        state.p = 0;
        ink(0);
        gsap.set(pen, { opacity: 0, overwrite: true });
      }
    },
  });
  if (import.meta.env.DEV) window.__finale = st;
}
