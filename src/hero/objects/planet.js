import {
  AdditiveBlending,
  BackSide,
  DataTexture,
  Group,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
} from 'three';
import { atmosphereFragment, cloudFragment, earthFragment, sphereVertex } from '../shaders.js';
import { HI_BOX, MID_BOX } from '../regions.js';
import { IRAQ, SUN, geoToVec3 } from '../geo.js';

const ATMOSPHERE_RADIUS = 1.042;
const CLOUD_RADIUS = 1.0075;

/** 1×1 stand-in so every sampler is bound before the lazy textures arrive. */
function blank(rgba = [0, 0, 0, 255]) {
  const t = new DataTexture(new Uint8Array(rgba), 1, 1);
  t.needsUpdate = true;
  return t;
}

export function createPlanet({ segments }) {
  const group = new Group();
  const sunDir = geoToVec3(SUN.lon, SUN.lat, 1, new Vector3());
  const focusDir = geoToVec3(IRAQ.lon, IRAQ.lat, 1, new Vector3());
  const flatSurface = blank([128, 128, 0, 255]);

  const earthUniforms = {
    uDay: { value: blank() },
    uNight: { value: blank() },
    uSurface: { value: flatSurface },
    uClouds: { value: blank() },
    uMidDay: { value: blank() },
    uMidSurface: { value: flatSurface },
    uHiDay: { value: blank() },
    uHiSurface: { value: flatSurface },
    uMask: { value: blank() },
    uMidBox: { value: new Vector4(...MID_BOX) },
    uHiBox: { value: new Vector4(...HI_BOX) },
    uMidOn: { value: 0 },
    uHiOn: { value: 0 },
    uSunDir: { value: sunDir },
    uFocusDir: { value: focusDir },
    uCloudShift: { value: 0 },
    uCloudClear: { value: 0 },
    uCloudOpacity: { value: 1 },
    uRelief: { value: 1.6 },
    uIraq: { value: 0 },
    uFocusDim: { value: 0 },
    uScan: { value: 0 },
    uScanOn: { value: 0 },
    uSunTint: { value: new Vector3(1, 0.97, 0.92) },
    uFocusDepth: { value: 0.34 },
    uAccent: { value: new Vector3(1.0, 0.72, 0.34) },
  };

  const geometry = new SphereGeometry(1, segments[0], segments[1]);
  const earth = new Mesh(
    geometry,
    new ShaderMaterial({ uniforms: earthUniforms, vertexShader: sphereVertex, fragmentShader: earthFragment })
  );
  earth.renderOrder = 0;

  const cloudUniforms = {
    uClouds: earthUniforms.uClouds,
    uSunDir: earthUniforms.uSunDir,
    uFocusDir: earthUniforms.uFocusDir,
    uShift: earthUniforms.uCloudShift,
    uClear: earthUniforms.uCloudClear,
    uOpacity: earthUniforms.uCloudOpacity,
    uSunTint: earthUniforms.uSunTint,
  };
  const clouds = new Mesh(
    new SphereGeometry(CLOUD_RADIUS, segments[0] / 2, segments[1] / 2),
    new ShaderMaterial({
      uniforms: cloudUniforms,
      vertexShader: sphereVertex,
      fragmentShader: cloudFragment,
      transparent: true,
      depthWrite: false,
    })
  );
  clouds.renderOrder = 2;

  const atmosphere = new Mesh(
    new SphereGeometry(ATMOSPHERE_RADIUS, 128, 64),
    new ShaderMaterial({
      uniforms: { uSunDir: earthUniforms.uSunDir, uRadius: { value: ATMOSPHERE_RADIUS }, uIntensity: { value: 1 } },
      vertexShader: sphereVertex,
      fragmentShader: atmosphereFragment,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
  atmosphere.renderOrder = 3;

  group.add(earth, clouds, atmosphere);

  return {
    group,
    uniforms: earthUniforms,
    atmosphere,
    clouds,
    setTexture(name, texture) {
      earthUniforms[name].value = texture;
    },
  };
}
