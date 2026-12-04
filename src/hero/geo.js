import { Vector3 } from 'three';

export const DEG = Math.PI / 180;

/**
 * Geographic → Earth-fixed Cartesian (unit sphere = Earth radius).
 * Matches THREE.SphereGeometry's UV layout: u = (lon + 180) / 360, v = (lat + 90) / 180,
 * so equirectangular textures and this function agree exactly.
 */
export function geoToVec3(lonDeg, latDeg, radius = 1, target = new Vector3()) {
  const lon = lonDeg * DEG;
  const lat = latDeg * DEG;
  const c = Math.cos(lat);
  return target.set(radius * c * Math.cos(lon), radius * Math.sin(lat), -radius * c * Math.sin(lon));
}

/** Area-weighted centre of Iraq (Natural Earth 10m polygon), degrees. */
export const IRAQ = { lon: 43.745, lat: 33.04 };

/**
 * Sub-solar point. Morning light from the west-south-west rakes across the Zagros and
 * Kurdistan ranges at the end of the journey, while the opening shot still shows a sliver
 * of night (with city lights) on the western limb.
 */
export const SUN = { lon: -4, lat: 16 };
