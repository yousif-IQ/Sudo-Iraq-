import {
  BufferGeometry,
  Float32BufferAttribute,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';

/**
 * Cinematic colour grade, interpolated by scroll.
 *
 * The scene renders into a linear HDR target. A single fullscreen pass then applies exposure,
 * ACES tone mapping and the sRGB transfer, and finally the display-space grade: saturation,
 * split toning (shadows vs highlights), an S-curve for contrast, a gamma drop for the darker
 * acts, the brand gradient map (midnight → petrol → teal → ice cyan), vignette and fine grain. The grain doubles as dither, so the deep gradients don't band.
 */

/**
 * Look keyframes, blended by `look` (0 → 3). The page maps them to scroll progress:
 * 0 at 0 %, 1 at 35 %, 2 at 70 %, 3 at 100 %.
 *
 * `duo` is the strength of the brand gradient map (midnight blue → deep petrol → technical teal →
 * ice cyan, by luminance); `accent` tints Iraq's light and sweep (linear HDR), `line` / `lineCore`
 * colour the Iraq outline (display sRGB).
 */
export const LOOKS = [
  // 0 · natural satellite imagery, subtle antique-gold sunlight
  {
    exposure: 1.06, gamma: 1.0, contrast: 0.08, saturation: 1.04, vignette: 0.26,
    shadow: [0.97, 0.98, 1.02], highlight: [1.05, 0.99, 0.9], duo: 0,
    sun: [1.04, 0.95, 0.8], atmosphere: 1.0,
    accent: [1.0, 0.72, 0.34], line: [0.79, 0.6, 0.33], lineCore: [0.89, 0.75, 0.54],
  },
  // 1 · deep petrol blue enters the shadows; the light is still faintly warm
  {
    exposure: 0.74, gamma: 1.14, contrast: 0.38, saturation: 0.84, vignette: 0.44,
    shadow: [0.72, 0.9, 1.06], highlight: [1.0, 0.98, 0.95], duo: 0.28,
    sun: [1.0, 0.96, 0.9], atmosphere: 0.92,
    accent: [0.7, 0.8, 0.72], line: [0.55, 0.68, 0.64], lineCore: [0.78, 0.84, 0.78],
  },
  // 2 · dark blue atmosphere, technical teal highlights
  {
    exposure: 0.64, gamma: 1.24, contrast: 0.48, saturation: 0.74, vignette: 0.56,
    shadow: [0.56, 0.84, 1.04], highlight: [0.92, 0.99, 1.02], duo: 0.46,
    sun: [0.95, 0.98, 1.0], atmosphere: 0.8,
    accent: [0.16, 0.6, 0.76], line: [0.22, 0.65, 0.71], lineCore: [0.65, 0.87, 0.9],
  },
  // 3 · midnight blue, subtle electric-cyan highlights; Iraq carries the light
  {
    exposure: 0.58, gamma: 1.32, contrast: 0.56, saturation: 0.68, vignette: 0.66,
    shadow: [0.5, 0.76, 1.04], highlight: [0.9, 1.0, 1.04], duo: 0.56,
    sun: [0.93, 0.97, 1.02], atmosphere: 0.7,
    accent: [0.26, 0.7, 0.86], line: [0.36, 0.76, 0.82], lineCore: [0.8, 0.93, 0.95],
  },
];

const lerp = (a, b, t) => a + (b - a) * t;

/** Writes the blend of the look keyframes at `k` (0..LOOKS.length-1) into `out`. */
export function sampleLook(k, out = {}) {
  const i = Math.max(0, Math.min(LOOKS.length - 2, Math.floor(k)));
  const t = Math.max(0, Math.min(1, k - i));
  const a = LOOKS[i];
  const b = LOOKS[i + 1];
  for (const key of Object.keys(a)) {
    out[key] = Array.isArray(a[key]) ? a[key].map((v, j) => lerp(v, b[key][j], t)) : lerp(a[key], b[key], t);
  }
  return out;
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uExposure;
  uniform float uGamma;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uVignette;
  uniform vec3 uShadow;
  uniform vec3 uHighlight;
  uniform float uDuo;
  varying vec2 vUv;

  // Brand gradient map, display sRGB: #071522 → #123B50 → #38A6B5 → #A5DDE5
  vec3 brandMap(float l) {
    vec3 c0 = vec3(0.027, 0.082, 0.133);
    vec3 c1 = vec3(0.071, 0.231, 0.314);
    vec3 c2 = vec3(0.220, 0.651, 0.710);
    vec3 c3 = vec3(0.647, 0.867, 0.898);
    vec3 a = mix(c0, c1, smoothstep(0.0, 0.3, l));
    vec3 b = mix(a, c2, smoothstep(0.3, 0.7, l));
    return mix(b, c3, smoothstep(0.7, 1.0, l));
  }

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 hdr = texture2D(tScene, vUv).rgb * uExposure;
    gl_FragColor = vec4(hdr, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 c = clamp(gl_FragColor.rgb, 0.0, 1.0);

    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, uSaturation);
    c *= mix(uShadow, uHighlight, smoothstep(0.03, 0.72, l));
    c = clamp(c, 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
    c = pow(c, vec3(uGamma));
    // brand map, eased off in the highlights so lit desert keeps its texture instead of going milky
    float lm = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, brandMap(lm), uDuo * (1.0 - 0.5 * smoothstep(0.5, 0.95, lm)));

    vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float r = length(q * vec2(0.82, 1.0));
    c *= 1.0 - uVignette * smoothstep(0.3, 1.05, r);

    c += (hash(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5) * (1.6 / 255.0 + 0.012 * (1.0 - l));
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function createGradePass(renderer, { samples = 4, half = true } = {}) {
  const ext = renderer.extensions;
  const hdr = half && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const target = new WebGLRenderTarget(1, 1, { type: hdr ? HalfFloatType : UnsignedByteType, samples, depthBuffer: true });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uniforms = {
    tScene: { value: target.texture },
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uGamma: { value: 1 },
    uContrast: { value: 0 },
    uSaturation: { value: 1 },
    uVignette: { value: 0 },
    uShadow: { value: new Vector3(1, 1, 1) },
    uHighlight: { value: new Vector3(1, 1, 1) },
    uDuo: { value: 0 },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false });
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera();

  return {
    uniforms,
    hdr,
    setSize(w, h) {
      target.setSize(w, h);
      uniforms.uRes.value.set(w, h);
    },
    apply(look) {
      uniforms.uExposure.value = look.exposure;
      uniforms.uGamma.value = look.gamma;
      uniforms.uContrast.value = look.contrast;
      uniforms.uSaturation.value = look.saturation;
      uniforms.uVignette.value = look.vignette;
      uniforms.uShadow.value.fromArray(look.shadow);
      uniforms.uHighlight.value.fromArray(look.highlight);
      uniforms.uDuo.value = look.duo;
    },
    render(sceneToGrade, cam, time) {
      uniforms.uTime.value = time;
      renderer.setRenderTarget(target);
      renderer.render(sceneToGrade, cam);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    /** For pre-compiling: the grade program is compiled alongside the scene. */
    scene,
    camera,
  };
}
