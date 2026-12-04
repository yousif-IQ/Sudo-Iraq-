// GLSL for the hero scene. The Earth is static in world space (Earth-fixed frame);
// the camera orbits it, so `vPos` is both object and world position.

const common = /* glsl */ `
  #define PI 3.141592653589793
  float boxWeight(vec2 uv, float feather) {
    vec2 w = smoothstep(vec2(0.0), vec2(feather), uv) * smoothstep(vec2(0.0), vec2(feather), 1.0 - uv);
    return w.x * w.y;
  }
  float inBox(vec2 uv) {
    return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  }
`;

export const sphereVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const earthFragment = /* glsl */ `
  ${common}
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uSurface;
  uniform sampler2D uClouds;
  uniform sampler2D uMidDay;
  uniform sampler2D uMidSurface;
  uniform sampler2D uHiDay;
  uniform sampler2D uHiSurface;
  uniform sampler2D uMask;
  uniform vec4 uMidBox;
  uniform vec4 uHiBox;
  uniform float uMidOn;
  uniform float uHiOn;
  uniform vec3 uSunDir;
  uniform vec3 uFocusDir;
  uniform float uCloudShift;
  uniform float uCloudClear;
  uniform float uCloudOpacity;
  uniform float uRelief;
  uniform float uIraq;      // Iraq highlight 0..1
  uniform float uFocusDim;  // dims everything outside Iraq 0..1
  uniform float uScan;      // longitude of the light sweep (degrees)
  uniform float uScanOn;
  uniform vec3 uSunTint;    // scroll-graded sunlight colour
  uniform float uFocusDepth; // how far the surroundings drop when Iraq takes focus
  uniform vec3 uAccent;      // Iraq light colour, scroll-graded (gold → teal → ice cyan)

  varying vec2 vUv;
  varying vec3 vPos;

  void main() {
    vec3 N0 = normalize(vPos);
    vec3 V = normalize(cameraPosition - vPos);
    vec3 L = normalize(uSunDir);
    vec2 ll = vec2(vUv.x * 360.0 - 180.0, vUv.y * 180.0 - 90.0);

    // ---- albedo + surface (normals in RG, water in B), progressively refined by regional patches
    vec3 day = texture2D(uDay, vUv).rgb;
    vec3 surf = texture2D(uSurface, vUv).rgb;

    vec2 muv = (ll - uMidBox.xy) / (uMidBox.zw - uMidBox.xy);
    float mw = uMidOn * boxWeight(muv, 0.07);
    day = mix(day, texture2D(uMidDay, muv).rgb, mw);
    surf = mix(surf, texture2D(uMidSurface, muv).rgb, mw);

    vec2 huv = (ll - uHiBox.xy) / (uHiBox.zw - uHiBox.xy);
    float hw = uHiOn * boxWeight(huv, 0.09);
    day = mix(day, texture2D(uHiDay, huv).rgb, hw);
    surf = mix(surf, texture2D(uHiSurface, huv).rgb, hw);

    // ---- shading normal (tangent frame: T = east, B = north)
    float lonR = radians(ll.x);
    vec3 T = vec3(-sin(lonR), 0.0, -cos(lonR));
    vec3 B = cross(N0, T);
    float water = smoothstep(0.3, 0.7, surf.b);
    vec2 nxy = (surf.rg * 2.0 - 1.0) * uRelief * (1.0 - water);
    vec3 N = normalize(N0 + T * nxy.x + B * nxy.y);

    float mu0 = dot(N0, L);
    float mu = dot(N, L);
    float dayMask = smoothstep(-0.06, 0.2, mu0);

    // ---- cloud shadows: sample the cloud layer where the sun ray toward this point crosses it
    vec3 Lt = L - N0 * mu0;
    float cosLat = max(cos(radians(ll.y)), 0.08);
    vec2 shadowOff = vec2(dot(Lt, T) / (2.0 * PI * cosLat), dot(Lt, B) / PI) * (0.008 / max(mu0, 0.2));
    float cloud = texture2D(uClouds, vUv + vec2(uCloudShift, 0.0) + shadowOff).r;
    float clearing = 1.0 - uCloudClear * (1.0 - smoothstep(0.13, 0.42, acos(clamp(dot(N0, uFocusDir), -1.0, 1.0))));
    cloud = smoothstep(0.1, 0.85, cloud) * clearing * uCloudOpacity;
    float shadow = 1.0 - 0.42 * cloud;

    // ---- direct sunlight
    vec3 sunColor = uSunTint * 2.35;
    float diffuse = max(mu, 0.0) * smoothstep(-0.1, 0.12, mu0);
    vec3 col = day * (sunColor * diffuse * shadow + vec3(0.012, 0.016, 0.026));

    // ---- ocean glint + sky reflection
    vec3 H = normalize(L + V);
    float nh = max(dot(N0, H), 0.0);
    float fresnelW = 0.02 + 0.98 * pow(1.0 - max(dot(N0, V), 0.0), 5.0);
    col += water * dayMask * shadow * (sunColor * (pow(nh, 1800.0) * 0.9 + pow(nh, 90.0) * 0.06));
    col += water * dayMask * fresnelW * vec3(0.18, 0.32, 0.6) * 0.6;

    // ---- city lights on the night side
    vec3 night = texture2D(uNight, vUv).rgb;
    float lights = max(0.0, dot(night, vec3(0.35, 0.45, 0.2)) - 0.07);
    col += vec3(1.0, 0.68, 0.36) * pow(lights, 1.35) * 2.2 * (1.0 - dayMask) * (1.0 - 0.7 * cloud);

    // ---- atmosphere seen against the surface: limb haze, thin in-scatter, twilight band
    float vdn = max(dot(N0, V), 0.0);
    float fres = pow(1.0 - vdn, 3.0);
    float sunlit = smoothstep(-0.25, 0.45, mu0);
    vec3 rayleigh = vec3(0.30, 0.55, 1.0);
    col = mix(col, rayleigh * 1.25 * sunlit, fres * 0.8);
    col += rayleigh * 0.035 * sunlit;
    col += vec3(1.0, 0.42, 0.16) * exp(-pow((mu0 - 0.03) / 0.085, 2.0)) * 0.06 * (0.4 + fres);

    // ---- Iraq reveal
    vec2 mask = texture2D(uMask, huv).rg * inBox(huv);
    vec3 gold = uAccent;
    col *= mix(1.0, 1.0 - uFocusDepth, uFocusDim * (1.0 - mask.r));
    col += gold * (mask.g * 0.035 + mask.r * 0.022) * uIraq;
    float sweep = exp(-pow((ll.x - uScan) / 0.55, 2.0));
    col += gold * sweep * mask.r * 0.16 * uScanOn;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const cloudFragment = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSunDir;
  uniform vec3 uFocusDir;
  uniform float uShift;
  uniform float uClear;
  uniform float uOpacity;
  uniform vec3 uSunTint;
  varying vec2 vUv;
  varying vec3 vPos;

  void main() {
    vec3 N = normalize(vPos);
    vec3 V = normalize(cameraPosition - vPos);
    vec3 L = normalize(uSunDir);
    float c = texture2D(uClouds, vUv + vec2(uShift, 0.0)).r;
    c = smoothstep(0.1, 0.85, c);
    float d = acos(clamp(dot(N, uFocusDir), -1.0, 1.0));
    float clearing = 1.0 - uClear * (1.0 - smoothstep(0.13, 0.42, d));

    float mu = dot(N, L);
    float lit = smoothstep(-0.12, 0.3, mu);
    vec3 col = vec3(0.012) + uSunTint * 1.9 * lit * (0.45 + 0.55 * max(mu, 0.0));
    col *= mix(vec3(1.0, 0.55, 0.32), vec3(1.0), smoothstep(-0.02, 0.28, mu));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.0);
    col = mix(col, vec3(0.45, 0.65, 1.0) * 1.6 * lit, fres * 0.45);

    float a = c * clearing * uOpacity * (1.0 - 0.65 * pow(fres, 2.5));
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Atmosphere shell, rendered from the back faces with additive blending. For every pixel the
 * view ray is marched through an exponential-density shell (single scattering: Rayleigh + Mie
 * phase, view-path extinction, sun visibility per sample) and stopped at the planet surface.
 */
export const atmosphereFragment = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uRadius;
  uniform float uIntensity;
  varying vec3 vPos;

  vec2 raySphere(vec3 ro, vec3 rd, float r) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - r * r;
    float h = b * b - c;
    if (h < 0.0) return vec2(1e9, -1e9);
    h = sqrt(h);
    return vec2(-b - h, -b + h);
  }

  void main() {
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vPos - ro);
    vec2 ta = raySphere(ro, rd, uRadius);
    vec2 tp = raySphere(ro, rd, 1.0);
    float t0 = max(ta.x, 0.0);
    float t1 = ta.y;
    if (tp.x < tp.y && tp.x > 0.0) t1 = min(t1, tp.x);
    if (t1 <= t0) discard;

    vec3 L = normalize(uSunDir);
    float H = (uRadius - 1.0) * 0.28;
    const int STEPS = 14;
    float ds = (t1 - t0) / float(STEPS);
    vec3 betaR = vec3(0.20, 0.46, 1.0);
    vec3 sumR = vec3(0.0);
    float sumM = 0.0;
    float od = 0.0;
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * (t0 + ds * (float(i) + 0.5));
      float r = length(p);
      float dens = exp(-max(r - 1.0, 0.0) / H) * ds / H;
      od += dens;
      float sunVis = smoothstep(-0.18, 0.22, dot(p / r, L));
      vec3 ext = exp(-od * betaR * 0.11);
      sumR += dens * sunVis * ext;
      sumM += dens * sunVis * ext.g;
    }
    float mu = dot(rd, L);
    float phaseR = 0.75 * (1.0 + mu * mu);
    float g = 0.8;
    float phaseM = 1.5 * ((1.0 - g * g) / (2.0 + g * g)) * (1.0 + mu * mu) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
    vec3 col = sumR * betaR * phaseR * 0.085 + vec3(1.0, 0.86, 0.7) * sumM * phaseM * 0.006;
    gl_FragColor = vec4(col * uIntensity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const starsVertex = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio;
  }
`;

export const starsFragment = /* glsl */ `
  uniform float uFade;
  varying vec3 vColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    float a = exp(-d * 4.0);
    if (a < 0.01) discard;
    // star colours are authored in display space; the scene renders linear HDR
    gl_FragColor = vec4(pow(vColor * a * uFade, vec3(2.2)) * 1.8, 1.0);
  }
`;
