import gsap from 'gsap';

/**
 * Security research chapter: beside the advisory board, one small line drawing per class of bug the team
 * found, showing how it works in a few seconds, with a plain explanation and one line of philosophy.
 *
 * Each row on the board carries `data-kind`; the drawing on screen lights the rows of its kind. Scenes are
 * one-shot CSS animations (delays inline) that restart when `.is-on` is re-added, so the JS only decides
 * which scene plays and when. With no animation at all (reduced motion), every scene shows its end state.
 */
export const EXPLAIN = { hold: 7 };

const KINDS = [
  {
    id: 'path',
    en: 'Path traversal',
    ar: 'الهروب من المجلد',
    how: 'اسم ملف بيه <bdi dir="ltr">../</bdi> يطلع من المجلد المسموح، ويكتب وين ما يريد.',
    why: 'الحدود اللي ما تنفحص، مجرد اقتراح.',
  },
  {
    id: 'ssrf',
    en: 'SSRF bypass',
    ar: 'تجاوز حماية SSRF',
    how: 'الفحص يمنع العنوان الداخلي بشكله المعروف، بس نفس العنوان بكتابة ثانية يعبر، والسيرفر يطلبه.',
    why: 'الحارس يعرف الوجوه، مو الأقنعة.',
  },
  {
    id: 'overflow',
    en: 'Buffer overflow',
    ar: 'فيضان الذاكرة',
    how: 'بيانات أطول من المكان المحجوز إلها، فتكمل وتكتب فوق الذاكرة اللي جنبها.',
    why: 'كل وعاء إله حد، والكود اللي ما يسأل عن الحد يكتب على جاره.',
  },
  {
    id: 'dos',
    en: 'Resource exhaustion',
    ar: 'استنزاف الموارد',
    how: 'مدخل صغير يخلّي البرنامج يصرف وقت أو ذاكرة بلا حد، لحد ما يوقف.',
    why: 'سؤال صغير ممكن ياكل كل وقت الجواب.',
  },
  {
    id: 'proto',
    en: 'Prototype pollution',
    ar: 'تلويث الأصل',
    how: 'حقل واحد اسمه <bdi dir="ltr">__proto__</bdi> يغيّر الأصل اللي تورث منه كل الكائنات بالبرنامج.',
    why: 'غيّر الأصل، يتغيّر كل اللي ورثه.',
  },
  {
    id: 'redirect',
    en: 'Open redirect',
    ar: 'التحويل المفتوح',
    how: 'رابط من موقع تثق بيه، بس يحوّلك لموقع ثاني ما تعرفه.',
    why: 'الثقة تنتقل ويا الرابط، حتى لو الرابط ما يستاهلها.',
  },
];

// Inline helpers: an animation string, and a translate the keyframes read from --from / --to.
const an = (name, dur, delay, ease = 'cubic-bezier(.4,0,.2,1)') => `${name} ${dur}s ${ease} ${delay}s both`;
const st = (...anims) => `style="animation:${anims.join(',')}"`;
const mv = (from, to) => `--from:translate(${from[0]}px,${from[1]}px);--to:translate(${to[0]}px,${to[1]}px)`;

const SCENES = {
  path: () => `
    <rect class="s" x="16" y="12" width="328" height="176" rx="6" ${st(an('x-in', 0.6, 0.1))}/>
    <text class="t" x="334" y="28" text-anchor="end" ${st(an('x-in', 0.6, 0.1))}>/</text>
    <rect class="s" x="66" y="46" width="228" height="124" rx="5" ${st(an('x-in', 0.6, 0.25))}/>
    <text class="t" x="284" y="62" text-anchor="end" ${st(an('x-in', 0.6, 0.25))}>/var/www</text>
    <rect class="s zone" x="120" y="84" width="120" height="68" rx="4" ${st(an('x-in', 0.6, 0.4))}/>
    <text class="t" x="230" y="144" text-anchor="end" ${st(an('x-in', 0.6, 0.4))}>uploads/</text>
    <rect class="h-line" x="120" y="84" width="120" height="68" rx="4" ${st(an('x-blink', 1.2, 2.45))}/>
    <rect class="h-line" x="66" y="46" width="228" height="124" rx="5" ${st(an('x-blink', 1.2, 3.65))}/>
    <text class="th" x="138" y="80" ${st(an('x-in', 0.3, 2.48))}>../</text>
    <text class="th" x="80" y="40" ${st(an('x-in', 0.3, 3.69))}>../</text>
    <g class="file">
      <rect class="w" x="42" y="20" width="16" height="20" rx="2"/>
      <text class="t" x="64" y="34">etc/passwd</text>
    </g>
    <g ${st(an('x-in', 0.4, 4.2))}>
      <rect class="h-fill" x="42" y="20" width="16" height="20" rx="2"/>
      <text class="th" x="64" y="34">etc/passwd</text>
    </g>
    <path class="h-trail" d="M180 124 L50 30" pathLength="1" ${st(an('x-draw', 3, 1.2, 'linear'))}/>
    <g transform="translate(50 30)" style="${mv([180, 124], [50, 30])};animation:${an('x-in', 0.3, 0.9)},${an('x-move', 3, 1.2, 'linear')}">
      <circle class="dot" r="4"/><circle class="halo" r="9"/>
    </g>
    <text class="code" x="180" y="208" text-anchor="middle" ${st(an('x-in', 0.6, 0.6))}>name = "<tspan class="hit">../../</tspan>etc/passwd"</text>`,

  ssrf: () => `
    <circle class="s" cx="30" cy="110" r="16" ${st(an('x-in', 0.6, 0.1))}/>
    <text class="t" x="30" y="113" text-anchor="middle" ${st(an('x-in', 0.6, 0.1))}>net</text>
    <rect class="s" x="80" y="90" width="66" height="40" rx="4" ${st(an('x-in', 0.6, 0.2))}/>
    <text class="t" x="113" y="113" text-anchor="middle" ${st(an('x-in', 0.6, 0.2))}>server</text>
    <path class="s" d="M46 110 H80" pathLength="1" ${st(an('x-draw', 0.5, 0.5))}/>
    <path class="gate" d="M214 50 V170" ${st(an('x-in', 0.6, 0.3))}/>
    <text class="t" x="214" y="42" text-anchor="middle" ${st(an('x-in', 0.6, 0.3))}>filter</text>
    <rect class="s zone dash" x="240" y="56" width="108" height="108" rx="5" ${st(an('x-in', 0.6, 0.4))}/>
    <text class="t" x="338" y="72" text-anchor="end" ${st(an('x-in', 0.6, 0.4))}>internal</text>
    <rect class="s" x="256" y="92" width="76" height="36" rx="3" ${st(an('x-in', 0.6, 0.45))}/>
    <text class="t" x="294" y="114" text-anchor="middle" ${st(an('x-in', 0.6, 0.45))}>admin</text>
    <path class="w-line" d="M214 50 V170" ${st(an('x-blink', 1, 2))}/>
    <text class="tw" x="214" y="186" text-anchor="middle" ${st(an('x-blink', 1.2, 2))}>blocked</text>
    <g transform="translate(176 110)" style="${mv([113, 110], [176, 110])};animation:${an('x-in', 0.3, 0.9)},${an('x-move', 1, 1, 'cubic-bezier(.3,0,.3,1)')},x-fade .4s ease 2.5s forwards">
      <rect class="pkt" x="-32" y="-9" width="64" height="18" rx="9"/>
      <text class="tw" y="3" text-anchor="middle">127.0.0.1</text>
    </g>
    <rect class="h-fill" x="256" y="92" width="76" height="36" rx="3" ${st(an('x-in', 0.4, 4.7))}/>
    <text class="th" x="294" y="114" text-anchor="middle" ${st(an('x-in', 0.4, 4.7))}>admin</text>
    <g transform="translate(294 110)" style="${mv([113, 110], [294, 110])};animation:${an('x-in', 0.3, 2.9)},${an('x-move', 1.7, 3, 'cubic-bezier(.45,0,.3,1)')},x-fade .4s ease 4.7s forwards">
      <rect class="pkt hit" x="-26" y="-9" width="52" height="18" rx="9"/>
      <text class="th" y="3" text-anchor="middle">0x7f.1</text>
    </g>
    <text class="code" x="180" y="208" text-anchor="middle" ${st(an('x-in', 0.6, 5))}>"0x7f.1" <tspan class="hit">==</tspan> "127.0.0.1"</text>`,

  overflow: () => {
    let cells = '';
    for (let i = 0; i < 8; i++) {
      const x = 24 + i * 40;
      const t = 1 + i * 0.34;
      const out = i >= 4;
      cells += `<rect class="s${out ? ' dim' : ''}" x="${x}" y="92" width="36" height="40" rx="3" ${st(an('x-in', 0.5, 0.1 + i * 0.05))}/>
        <rect class="${out ? 'h-fill' : 'w-fill'}" x="${x}" y="92" width="36" height="40" rx="3" ${st(an('x-in', 0.25, t))}/>
        <text class="${out ? 'th' : 'tw'} big" x="${x + 18}" y="117" text-anchor="middle" ${st(an('x-in', 0.25, t))}>A</text>`;
    }
    return `
    <path class="s" d="M24 80 V72 H180 V80" ${st(an('x-in', 0.6, 0.3))}/>
    <text class="t" x="102" y="64" text-anchor="middle" ${st(an('x-in', 0.6, 0.3))}>char buf[4]</text>
    <path class="s dim" d="M184 144 V152 H340 V144" ${st(an('x-in', 0.6, 0.45))}/>
    <text class="t" x="262" y="168" text-anchor="middle" ${st(an('x-in', 0.6, 0.45))}>neighbour · ret</text>
    <text class="code" x="340" y="40" text-anchor="end" ${st(an('x-in', 0.6, 0.6))}>input = "AAAAAAAA"</text>
    ${cells}
    <path class="h-line" d="M184 92 H340 V132 H184 Z" ${st(an('x-blink', 1.4, 3.8))}/>
    <g transform="translate(344 0)" style="${mv([24, 0], [344, 0])};animation:${an('x-in', 0.2, 0.9)},${an('x-move', 2.72, 1, 'linear')},x-fade .4s ease 3.9s forwards">
      <path class="cursor" d="M0 84 V140"/>
    </g>
    <text class="code" x="180" y="204" text-anchor="middle" ${st(an('x-in', 0.6, 4.3))}>ret = <tspan class="hit">0x41414141</tspan></text>`;
  },

  dos: () => {
    let tree = '';
    const L = 5;
    const yAt = (k, j) => 14 + ((j + 0.5) * 172) / 2 ** k;
    for (let k = 1; k <= L; k++) {
      const x0 = 100 + (k - 1) * 46;
      const x1 = 100 + k * 46;
      const cls = k >= 4 ? 'h-trail thin' : k === 3 ? 'w-line thin' : 's';
      const d = 1 + (k - 1) * 0.42;
      let paths = '';
      for (let j = 0; j < 2 ** k; j++) paths += `M${x0} ${yAt(k - 1, j >> 1).toFixed(1)} L${x1} ${yAt(k, j).toFixed(1)} `;
      tree += `<path class="${cls}" d="${paths}" ${st(an('x-in', 0.4, d))}/>`;
    }
    return `
    <rect class="s" x="14" y="88" width="58" height="26" rx="4" ${st(an('x-in', 0.6, 0.1))}/>
    <text class="tw" x="43" y="105" text-anchor="middle" ${st(an('x-in', 0.6, 0.1))}>"aaaa!"</text>
    <text class="t" x="14" y="80" ${st(an('x-in', 0.6, 0.1))}>input</text>
    <path class="s" d="M72 101 H100" pathLength="1" ${st(an('x-draw', 0.4, 0.6))}/>
    <circle class="dot" cx="100" cy="100" r="3" ${st(an('x-in', 0.3, 0.9))}/>
    ${tree}
    <text class="t" x="14" y="200" ${st(an('x-in', 0.6, 0.3))}>cpu · memory</text>
    <rect class="track" x="14" y="205" width="332" height="5" rx="2.5" ${st(an('x-in', 0.6, 0.3))}/>
    <rect class="bar" x="14" y="205" width="332" height="5" rx="2.5" ${st(an('x-grow', 3.2, 1, 'cubic-bezier(.6,0,.9,.6)'))}/>
    <text class="th" x="346" y="200" text-anchor="end" ${st(an('x-in', 0.3, 4.2))}>100%</text>`;
  },

  proto: () => {
    const xs = [60, 120, 180, 240, 300];
    let kids = '';
    xs.forEach((x, i) => {
      kids += `<path class="s" d="M${x} 152 L180 58" ${st(an('x-in', 0.5, 0.3 + i * 0.06))}/>
        <circle class="s fillbg" cx="${x}" cy="165" r="13" ${st(an('x-in', 0.5, 0.3 + i * 0.06))}/>
        <text class="t" x="${x}" y="168" text-anchor="middle" ${st(an('x-in', 0.5, 0.3 + i * 0.06))}>{ }</text>`;
      if (i === 0) return;
      const d = 3.1 + i * 0.28;
      kids += `<path class="h-trail" d="M180 58 L${x} 152" pathLength="1" ${st(an('x-draw', 0.5, d))}/>
        <circle class="h-fill" cx="${x}" cy="165" r="13" ${st(an('x-in', 0.3, d + 0.45))}/>
        <text class="th small" x="${x}" y="194" text-anchor="middle" ${st(an('x-in', 0.3, d + 0.5))}>admin</text>`;
    });
    return `
    <rect class="s fillbg" x="104" y="24" width="152" height="34" rx="4" ${st(an('x-in', 0.6, 0.1))}/>
    <text class="tw" x="180" y="45" text-anchor="middle" ${st(an('x-in', 0.6, 0.1))}>Object.prototype</text>
    ${kids}
    <circle class="h-fill" cx="60" cy="165" r="13" ${st(an('x-in', 0.3, 1.5))}/>
    <text class="th small" x="60" y="194" text-anchor="middle" ${st(an('x-in', 0.3, 1.5))}>input</text>
    <path class="h-trail" d="M60 152 L180 58" pathLength="1" ${st(an('x-draw', 0.9, 1.8))}/>
    <rect class="h-line" x="104" y="24" width="152" height="34" rx="4" ${st(an('x-in', 0.3, 2.7))}/>
    <text class="th" x="264" y="45" ${st(an('x-in', 0.3, 2.8))}>+ admin</text>
    <text class="code" x="180" y="214" text-anchor="middle" ${st(an('x-in', 0.6, 0.6))}>{"<tspan class="hit">__proto__</tspan>": {"admin": true}}</text>`;
  },

  redirect: () => `
    <circle class="s" cx="30" cy="110" r="14" ${st(an('x-in', 0.6, 0.1))}/>
    <text class="t" x="30" y="113" text-anchor="middle" ${st(an('x-in', 0.6, 0.1))}>you</text>
    <rect class="s" x="96" y="90" width="108" height="40" rx="4" ${st(an('x-in', 0.6, 0.2))}/>
    <text class="tw" x="150" y="114" text-anchor="middle" ${st(an('x-in', 0.6, 0.2))}>trusted.site</text>
    <text class="t" x="150" y="80" text-anchor="middle" ${st(an('x-in', 0.6, 0.2))}>/login?next=</text>
    <path class="s" d="M44 110 H96" ${st(an('x-in', 0.6, 0.3))}/>
    <path class="s dash" d="M204 110 H236 L262 56 H270" ${st(an('x-in', 0.6, 0.4))}/>
    <rect class="s dash" x="270" y="40" width="76" height="32" rx="4" ${st(an('x-in', 0.6, 0.4))}/>
    <text class="t" x="308" y="60" text-anchor="middle" ${st(an('x-in', 0.6, 0.4))}>home</text>
    <rect class="s" x="270" y="152" width="76" height="32" rx="4" ${st(an('x-in', 0.6, 0.5))}/>
    <text class="t" x="308" y="172" text-anchor="middle" ${st(an('x-in', 0.6, 0.5))}>?</text>
    <rect class="w-line" x="96" y="90" width="108" height="40" rx="4" ${st(an('x-blink', 1, 1.85))}/>
    <text class="tw" x="150" y="150" text-anchor="middle" ${st(an('x-blink', 1.2, 1.85))}>✓ trusted</text>
    <path class="h-trail" d="M204 110 H236 L262 168 H270" pathLength="1" ${st(an('x-draw', 0.8, 2.6, 'linear'))}/>
    <rect class="h-fill" x="270" y="152" width="76" height="32" rx="4" ${st(an('x-in', 0.3, 3.65))}/>
    <text class="th" x="308" y="172" text-anchor="middle" ${st(an('x-in', 0.3, 3.65))}>evil.site</text>
    <g transform="translate(270 168)" style="animation:${an('x-in', 0.3, 0.9)},${an('xr-dot', 2.7, 1, 'linear')}">
      <circle class="dot" r="4"/><circle class="halo" r="9"/>
    </g>
    <text class="code" x="180" y="208" text-anchor="middle" ${st(an('x-in', 0.6, 3.9))}>302 Location: <tspan class="hit">evil.site</tspan></text>`,
};

export function buildExplainer(ch, research) {
  const rows = [...ch.querySelectorAll('.journey__vuln')];
  const originals = [...research.querySelector('.journey__vulns').children];
  const counted = originals.filter((li) => li.dataset.sev !== 'credit');
  const total = counted.length;
  const pad = (n) => String(n).padStart(2, '0');

  // Severity strip under the totals: one segment per counted advisory, in board order.
  const bar = document.createElement('div');
  bar.className = 'journey__research-bar';
  bar.setAttribute('aria-hidden', 'true');
  bar.dir = 'ltr';
  ['critical', 'high', 'medium', 'low', 'unrated'].forEach((sev) => {
    const n = counted.filter((li) => li.dataset.sev === sev).length;
    if (!n) return;
    const seg = document.createElement('i');
    seg.dataset.sev = sev;
    seg.style.flexGrow = n;
    bar.appendChild(seg);
  });
  research.querySelector('.journey__research-stats').appendChild(bar);

  const box = document.createElement('aside');
  box.className = 'journey__explain';
  box.lang = 'ar';
  box.dir = 'rtl';
  box.setAttribute('aria-label', 'كيف تشتغل كل نوع من الثغرات');
  box.innerHTML = `
    <header class="journey__explain-head">
      <span class="journey__explain-eyebrow">كيف تشتغل الثغرة</span>
      <span class="journey__explain-count" dir="ltr"><b>01</b> / ${pad(KINDS.length)}</span>
    </header>
    <div class="journey__explain-body">
      <div class="journey__explain-stage">
        ${KINDS.map((k) => `<svg class="journey__explain-scene" data-kind="${k.id}" viewBox="0 0 360 220" dir="ltr" aria-hidden="true">${SCENES[k.id]()}</svg>`).join('')}
        <i class="journey__explain-corners" aria-hidden="true"></i>
      </div>
      <div class="journey__explain-texts">
        ${KINDS.map((k) => {
          const n = counted.filter((li) => li.dataset.kind === k.id).length;
          return `<div class="journey__explain-text" data-kind="${k.id}">
            <p class="journey__explain-en" dir="ltr">${k.en}</p>
            <h4>${k.ar}</h4>
            <p class="journey__explain-n"><b dir="ltr">${n}</b> من ${total} ثغرة بالقائمة</p>
            <p class="journey__explain-how">${k.how}</p>
            <blockquote class="journey__explain-why">${k.why}</blockquote>
          </div>`;
        }).join('')}
      </div>
    </div>
    <ol class="journey__explain-tabs" dir="ltr">
      ${KINDS.map((k, i) => `<li><button type="button" data-k="${i}" aria-label="${k.ar}"><span>${k.en.split(' ')[0]}</span><i></i></button></li>`).join('')}
    </ol>`;
  ch.appendChild(box);

  const scenes = [...box.querySelectorAll('.journey__explain-scene')];
  const texts = [...box.querySelectorAll('.journey__explain-text')];
  const tabs = [...box.querySelectorAll('.journey__explain-tabs button')];
  const count = box.querySelector('.journey__explain-count b');

  let cur = -1;
  const show = (i) => {
    cur = i;
    const id = KINDS[i].id;
    count.textContent = pad(i + 1);
    scenes.forEach((s) => s.classList.remove('is-on'));
    tabs.forEach((b) => b.classList.remove('is-on'));
    void box.offsetWidth; // restart the one-shot scene animations
    scenes.forEach((s, j) => s.classList.toggle('is-on', j === i));
    texts.forEach((t, j) => t.classList.toggle('is-on', j === i));
    tabs.forEach((b, j) => {
      b.classList.toggle('is-on', j === i);
      b.setAttribute('aria-pressed', j === i);
    });
    research.classList.add('is-focusing');
    rows.forEach((li) => li.classList.toggle('is-focus', li.dataset.kind === id));
  };

  // Hovering a row, or picking a tab, holds that kind until the pointer leaves / one more cycle passes.
  let held = false;
  let t = 0;
  rows.forEach((li) => {
    li.addEventListener('pointerenter', () => {
      held = true;
      const i = KINDS.findIndex((k) => k.id === li.dataset.kind);
      if (i !== cur) ((t = 0), show(i));
    });
    li.addEventListener('pointerleave', () => (held = false));
  });
  let again = 0;
  tabs.forEach((b, i) =>
    b.addEventListener('click', () => {
      t = 0;
      again = 1;
      show(i);
    }),
  );

  let running = false;
  const tick = (_, dt) => {
    t += dt / 1000;
    if (t < EXPLAIN.hold) return;
    t = 0;
    const stay = held || again > 0;
    again = Math.max(0, again - 1);
    show(stay ? cur : (cur + 1) % KINDS.length);
  };
  show(0);
  return {
    box,
    play() {
      if (running) return;
      running = true;
      t = 0;
      show(cur);
      gsap.ticker.add(tick);
    },
    stop() {
      running = false;
      gsap.ticker.remove(tick);
    },
  };
}
