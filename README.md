# SUDO IRAQ — cinematic Earth-to-Iraq hero

A real-time WebGL hero scrubbed by scroll (not a video): Earth in space → orbital move toward the Middle East → zoom
onto satellite terrain → Iraq's border drawn and lit → the **SUDO IRAQ** title → hand-off into the page.
Five Arabic intro scenes ride the camera, and the whole frame travels from warm antique gold to midnight blue and
electric cyan as you scroll.

Stack: **Vite 6 · Three.js r170 (vanilla, no React) · custom GLSL · GSAP 3**.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve dist/ locally
```

Textures are already committed under `public/assets/`; you only need these when changing source data:

```bash
npm run assets     # re-download + rebuild Earth textures, regional patches, Iraq mask and borders (needs network)
npm run fallback   # re-capture the static fallback stills from a running dev server (needs Chrome installed)
                   # HERO_URL=http://localhost:4173/ npm run fallback   to capture from another server
```

### Debug URL parameters

| Param        | Effect                                                        |
| ------------ | ------------------------------------------------------------- |
| `?t=9.5`     | Freeze the film at that timeline second, 0 – 25 (`?t=end` = final frame) |
| `?look=1.2`  | Pin the colour grade to a `LOOKS` key, 0 – 3 (fractions blend)  |
| `?clean`     | Hide all UI (used to capture the fallback stills)             |
| `?fallback`  | Force the non-WebGL fallback                                  |
| `?q=low` / `?q=high` | Force a quality tier                                 |
| `?fps`       | Small FPS counter                                             |

`window.__hero` exposes the running experience in the console (`__hero.timeline`, `__hero.clock`, `__hero.uniforms`…).

## Architecture

```
index.html            hero markup, loader, page sections (all copy lives here)
src/main.js           boot: WebGL2 check → lazy import of the 3D chunk → loader → UI/title choreography,
                      skip/replay, scroll hand-off, visibility pausing, fallback
src/styles.css        design tokens (:root), loader, hero, title, page sections, reduced-motion rules
src/hero/
  film.js             the film's clock: FILM_END (25 s), SCENES (Arabic scene windows), TITLE_RETURN, HERO_REST
  post.js             HDR colour grade + LOOKS keyframes (the gold → midnight/cyan journey) + brand gradient map
  experience.js       HeroExperience: renderer, scene, asset loading + GPU warm-up, master GSAP timeline, render loop
  camera-path.js      the camera journey: C²-smooth channels for lon / lat / log-altitude / focus / roll
  geo.js              lat/lon → 3D, Iraq centroid, sun direction
  regions.js          geographic boxes for the high-res Middle East and Iraq imagery patches
  quality.js          device tier detection (texture sizes, DPR cap, star count)
  shaders.js          GLSL: Earth surface (day/night/normals/ocean glint/patch blending/Iraq glow),
                      clouds, ray-marched atmosphere, stars
  objects/planet.js   Earth, cloud shell, atmosphere shell
  objects/borders.js  Iraq outline (draw-on with spark; colour follows the grade via setColors) + neighbour borders
  objects/stars.js    star field
src/journey/
  journey.js          light doorway + "Our journey": JOURNEY timings, its own scrubbed timeline, lazy media, photo reels (REEL)
  journey.css         blackout, the two light lines / bloom / rays / flood (pure CSS gradients), intro index, chapters
public/assets/journey/ SUDO IRAQ's own activity photos (webp, upscaled locally with Real-ESRGAN), referenced from data-media
scripts/build-assets.mjs     texture pipeline (NASA GIBS, AWS Terrain Tiles, Natural Earth, clouds)
scripts/capture-fallback.mjs renders the fallback JPGs from the live scene
```

Key ideas:

- **One master timeline, scrubbed by scroll.** `experience.js → buildTimeline()` builds a 25 s timeline (`FILM_END`)
  that drives the camera path, the border/glow/scan uniforms and the colour grade; `main.js → addPageFilm()` adds the
  page layer (Arabic scenes, title, accent colours, HUD, hand-off) to the same timeline. A GSAP ScrollTrigger (`scrub`)
  maps the pinned `#hero-track` (690svh desktop, 560svh mobile) onto it, so scrolling up reverses everything.
- **One colour journey, three layers.** The 3D grade (`LOOKS` in `post.js`: exposure, contrast, split tone and a
  midnight → petrol → teal → ice gradient map), Iraq's light/outline colour, and the CSS accent tokens (`ACCENT_STOPS`
  in `main.js`) all move on the same stops: 0 % antique gold · 35 % deep petrol · 70 % dark blue + technical teal ·
  100 % midnight blue + ice cyan. The title cross-fades from muted champagne (layer A) to icy blue (layer B).
- **The Earth is fixed in geographic coordinates; the camera flies.** Iraq is placed by real lat/lon
  (centroid 33.04°N 43.75°E), borders come from Natural Earth 10m, and the Iraq glow mask is rasterised from the same
  polygon, so imagery, outline and glow line up.
- **Imagery resolution scales with the zoom.** Global Blue Marble maps + a Middle East patch (~1.1 km/px) + an Iraq patch
  (~450 m/px) with terrain-derived normals, blended in the shader by geographic box.
- **No hitching.** Every texture the journey needs is loaded and uploaded behind the loader, shaders are pre-compiled
  (`compileAsync`) and a few frames are rendered before the loader fades, so the flight itself never stalls.
- **The light doorway is a second film.** `#journey-track` overlaps the end of the hero (negative margin) and has its
  own sticky stage and scrubbed timeline (`initJourney()`): blackout over the Iraq map → two thin vertical lines grow →
  they part, the light between them blooms with faint rays and the two Arabic lines → the light floods the frame and
  resolves into the chapter index, the title, then one chapter per activity. All light is CSS gradients and masks
  (no blur filters, no 3D, no door). Once the frame is black, a `journey:cover` event pauses hero rendering.
  Photos load lazily. Each chapter's photos play as a looping reel (slow Ken Burns push, dip through midnight, caption,
  counter and progress bars) on real time, only while that chapter is on screen. Chapter 02 is a results board instead
  of photos. A chapter with no photos shows a typographic frame.

## Modify

| What | Where |
| ---- | ----- |
| Copy (title, tagline, buttons, sections) | `index.html` |
| Arabic intro text | `#hero-story` in `index.html` (one `.hero__scene` per scene: `-lead` and `-line`) |
| When each Arabic scene shows / hides | `SCENES` in `src/hero/film.js` (`[start, end]` in timeline seconds) |
| Arabic scene type, position, veil | `.hero__story` / `.hero__scene*` in `src/styles.css` (mobile: the `max-width: 720px` block) |
| Scene fade choreography, Iraq reveal | `addPageFilm()` in `src/main.js` |
| 3D colour grade per stage | `LOOKS` in `src/hero/post.js` (4 keys = 0 / 35 / 70 / 100 % of the scroll) |
| UI accent colour per stage | `ACCENT_STOPS` in `src/main.js`; palette tokens `--midnight` … `--ice` in `src/styles.css` |
| Title colours (champagne → icy) | `.hero__title-layer--a` / `--b` gradients in `src/styles.css` |
| Fonts, title size/tracking | `src/styles.css` `:root` tokens and `.hero__title` / `.hero__char` |
| Border widths / glow (colour comes from `LOOKS`) | `src/hero/objects/borders.js` |
| Scroll length of the film | `#hero-track` height in `src/styles.css` (with `FILM_END` in `film.js`) |
| Journey length | `JOURNEY` in `src/hero/camera-path.js` |
| Start view / final framing | `START` and `FINAL` in `camera-path.js` (`FINAL.lookLat` moves Iraq up/down on screen) |
| Camera pacing | the `Channel({... fade, hump})` windows in `camera-path.js` |
| When the border draws, glow, scan sweep | `buildTimeline()` in `experience.js` (positions are seconds) |
| When the title recedes / returns | `TITLE_RETURN` in `film.js`, `--story` tweens in `addPageFilm()` |
| Sun position (lighting) | `SUN` in `src/hero/geo.js` |
| Texture sizes per tier, DPR cap | `src/hero/quality.js` |
| High-res imagery areas | `src/hero/regions.js`, then `npm run assets` |
| Journey photos / videos | `data-media` on each `.journey__chapter` in `index.html`: comma-separated `path \| caption \| focus` entries (path under `public/assets/`, focus = `x% y%`); all entries form the reel. Use real SUDO IRAQ media only. |
| Partner logo instead of photos | `data-emblem` (+ `data-emblem-alt`) on a chapter; styled by `.journey__emblem` in `journey.css` |
| Research board (CVEs / advisories) | Chapter 05 `.journey__research` in `index.html`: edit the stats and the `li.journey__vuln[data-sev]` rows (JS duplicates the list for the seamless ticker). Severity colours: `--sev-*` in `journey.css` |
| Reel pacing | `REEL` in `src/journey/journey.js` (`hold`, `fade`, `zoom`) |
| Chapter length | `data-len` on a chapter (timeline units; default `JOURNEY.chapterLen`) |
| Competition results | the `.journey__results` list in chapter 02 of `index.html` |
| Identity tokens (lines, labels) | `--line`, `--line-strong`, `--ink-soft`, `--eyebrow`, `--eyebrow-track` in `src/styles.css` `:root` |
| Light doorway / journey timing | `JOURNEY` in `src/journey/journey.js` (timeline units) |
| Journey scroll length | `--unit` and the track height in `src/journey/journey.css` (`--units` is set from the chapter timings; height = units + 100svh) |
| Doorway width / height, light look | `--door-half`, `--door-h`, `.journey__beam` / `__bloom` / `__rays` in `journey.css` |

After changing the final framing or colours, run `npm run fallback` (it captures at `look=1.2`; the CSS grade
layers carry the rest of the journey over the still) (with `npm run dev` running) so the static
fallback matches.

## Behaviour & performance

- **Loading screen** with real progress; three.js ships in a separate chunk that is only imported when WebGL2 exists.
- **Payload:** ≈ 11 MB of textures on the high tier, ≈ 4 MB on the low tier (phones / ≤4 cores / ≤4 GB RAM), WebP.
  `day_8k.webp` and `surface_4k.webp` are produced by the pipeline but not loaded (kept for custom shots).
- **Rendering pauses** when the hero is scrolled off-screen or the tab is hidden (IntersectionObserver + `visibilitychange`),
  After the intro the idle scene (slow drift, clouds, border shimmer) renders at 30 fps instead of 60.
- **Adaptive DPR:** capped at 2 (1.5 on low tier) and lowered once, automatically, if the first ~90 frames average under ~40 fps.
- **Reduced motion** (`prefers-reduced-motion`): no scroll film. The frame rests at `HERO_REST` (Iraq lit, final
  palette), the title and buttons are shown, and the five Arabic scenes appear together as one still list.
- **Non-blocking:** the page is interactive at once; the film only advances as the visitor scrolls.
- **Fallback:** no WebGL2, a GPU error, or a load longer than 20 s → a still of the Iraq frame
  (`public/assets/fallback/hero.jpg`, `hero-portrait.jpg` on portrait screens). The Arabic scenes, title and colour
  journey still run on scroll; two CSS layers (`.hero__grade--cool`, `--tint`) grade the still.

## Data & credits

- NASA Blue Marble Next Generation and VIIRS City Lights via NASA GIBS — public domain.
- Elevation: AWS Terrain Tiles (Mapzen terrarium; SRTM/GMTED and others) — see the AWS Open Data registry for attribution.
- Clouds: Solar System Scope 8k cloud map — CC BY 4.0 (credited in the page footer; keep it there).
- Borders: Natural Earth 1:10m admin-0 — public domain.
