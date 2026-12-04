/** Picks a rendering tier from cheap device signals; refined at runtime by the FPS governor. */
export function detectQuality(force) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const memory = navigator.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  const low = force ? force === 'low' : coarse || mobileUA || memory <= 4 || cores <= 4;

  return {
    tier: low ? 'low' : 'high',
    maxDpr: low ? 1.5 : 2,
    sphereSegments: low ? [256, 128] : [512, 256],
    stars: low ? 3500 : 9000,
    // texture variants (see public/assets/earth). 4k day imagery already out-resolves the globe on
    // screen; day_8k.webp is kept for custom shots but not loaded.
    dayFirst: low ? 'day_2k' : 'day_4k',
    clouds: low ? 'clouds_2k' : 'clouds_4k',
    night: low ? 'night_2k' : 'night_4k',
    surface: 'surface_2k',
    patchSuffix: low ? '_lo' : '',
  };
}

export function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}
