// Geographic boxes for the high-resolution imagery patches, as [lonMin, latMin, lonMax, latMax] in degrees.
// Shared by the asset pipeline (scripts/build-assets.mjs) and the Earth shader. Re-run `npm run assets`
// after changing them.

/** Middle East patch (~1.1 km/px): blends in during the regional approach. */
export const MID_BOX = [26, 12, 66, 46];

/** Iraq patch (~450 m/px, close to Blue Marble's native 500 m): used for the final reveal. */
export const HI_BOX = [36.5, 27.5, 51, 39];
