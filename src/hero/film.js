/**
 * Shared timing for the scroll film (timeline seconds). Kept free of three.js so the page script can
 * import it without pulling in the 3D chunk.
 *
 * The camera journey (orbit → Middle East → Iraq) runs 0 → 15; the five Arabic intro scenes ride on
 * it, then the title returns over a slow push-in and the hero hands off to the page.
 */
export const FILM_END = 25;
/** When the camera has settled on Iraq (end of the orbital journey). */
export const IRAQ_SETTLED = 15;
/** The SUDO IRAQ title returns after the last scene. */
export const TITLE_RETURN = 19;
/** Resting frame when there is no scroll film (reduced motion): Iraq lit, title back, final palette near. */
export const HERO_REST = 21.5;
/** Arabic intro scenes: [fade-in start, fade-out start] in timeline seconds. */
export const SCENES = [
  [1.9, 4.9],   // 01 · the world is changing — Earth in orbit
  [5.5, 8.4],   // 02 · new ideas every day — the orbital transfer
  [9.0, 10.6],  // 03 · minds that aspire — the region surfaces
  [11.2, 15.2], // 04 · Iraq reveal — synced to the outline draw (11) and Iraq light (12.3)
  [15.8, 18.2], // 05 · the final question — slow push-in on Iraq
];
