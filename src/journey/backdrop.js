// Designed backdrops behind two chapters. Pure SVG/CSS, built once, animated by CSS only while the
// chapter is live (.is-live), static under reduced motion.
//   seal  (01, partner emblem): a guilloché rosette, the engraved line-work of official seals and
//          security documents, in rings around the gold seal.
//   arena (02, competition results): a perspective dot floor drifting toward the viewer, with thin
//          lines of light climbing out of it.

const NS = 'http://www.w3.org/2000/svg';

/** One woven guilloché band: `n` phase-shifted curves r(θ) = r0 + a·sin(mθ + φ). */
function band(r0, a, m, n, cls) {
  let out = '';
  for (let j = 0; j < n; j++) {
    const phi = (j / n) * Math.PI * 2;
    let d = '';
    const steps = 720;
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * Math.PI * 2;
      const r = r0 + a * Math.sin(m * t + phi);
      d += `${s ? 'L' : 'M'}${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
    }
    out += `<path class="${cls}" d="${d}Z"/>`;
  }
  return out;
}

function ticks(r, len, count, cls) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const l = i % 5 ? len : len * 2.2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    d += `M${(r * c).toFixed(1)} ${(r * s).toFixed(1)}L${((r + l) * c).toFixed(1)} ${((r + l) * s).toFixed(1)}`;
  }
  return `<path class="${cls}" d="${d}"/>`;
}

function seal() {
  const el = document.createElement('div');
  el.className = 'journey__backdrop journey__backdrop--seal';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="-500 -500 1000 1000" xmlns="${NS}">
    <defs>
      <radialGradient id="bd-seal-fade" r="0.5">
        <stop offset="0.25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
      <mask id="bd-seal-mask"><rect x="-500" y="-500" width="1000" height="1000" fill="url(#bd-seal-fade)"/></mask>
    </defs>
    <g mask="url(#bd-seal-mask)">
      <g class="bd-spin bd-spin--a">${band(180, 9, 28, 12, 'g1')}</g>
      <circle class="g3" r="156"/>
      <g class="bd-spin bd-spin--b">${ticks(206, 6, 120, 'g2')}</g>
      <circle class="g3" r="230"/>
      <g class="bd-spin bd-spin--c">${band(272, 14, 40, 10, 'g2')}</g>
      <circle class="g3 bd-dash" r="318"/>
      <g class="bd-spin bd-spin--a">${band(374, 10, 56, 8, 'g3')}</g>
      <circle class="g4" r="430"/>
      <g class="bd-spin bd-spin--b"><circle class="bd-arc" r="230"/><circle class="bd-arc bd-arc--2" r="318"/></g>
    </g>
  </svg>`;
  return el;
}

function arena() {
  const el = document.createElement('div');
  el.className = 'journey__backdrop journey__backdrop--arena';
  el.setAttribute('aria-hidden', 'true');
  const floor = document.createElement('i');
  floor.className = 'bd-floor';
  const rise = document.createElement('div');
  rise.className = 'bd-rise';
  // Fixed, hand-spread positions (no randomness: the same frame on every load).
  const lines = [3, 8, 13, 18, 23, 28, 33, 38, 43, 48, 53, 57, 61, 65, 69, 73, 77, 81, 85, 89, 93, 97];
  lines.forEach((x, k) => {
    const l = document.createElement('i');
    l.style.left = `${x}%`;
    l.style.setProperty('--h', `${18 + ((k * 37) % 26)}%`);
    l.style.animationDuration = `${6 + ((k * 53) % 50) / 10}s`;
    l.style.animationDelay = `${-((k * 29) % 70) / 10}s`;
    rise.appendChild(l);
  });
  const horizon = document.createElement('i');
  horizon.className = 'bd-horizon';
  el.append(floor, horizon, rise);
  return el;
}

/** Adds the backdrop for a chapter, right after its media layer (under the emblem / board / copy). */
export function buildBackdrop(ch, box) {
  let bd = null;
  if (ch.dataset.emblem) bd = seal();
  else if (ch.classList.contains('has-results') && !ch.classList.contains('has-company')) bd = arena();
  if (bd) box.after(bd);
}
