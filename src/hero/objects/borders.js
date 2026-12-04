import { AdditiveBlending, CanvasTexture, Color, Group, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { IRAQ, geoToVec3 } from '../geo.js';

const LIFT = 1.0012; // just above the surface, under the cloud deck
// Starting colours (antique gold). The scroll grade re-tints them through petrol and teal to ice
// cyan via `setColors`, so the outline always matches the rest of the frame.
const GOLD = new Color('#c99a55');
const GOLD_CORE = new Color('#e2c08a');

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  // neutral: the sprite is tinted by its material colour
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/**
 * Iraq outline (scroll-graded colour, drawn on progressively with a travelling spark) and faint regional
 * borders for the Middle East reveal. Data: Natural Earth 10m.
 */
export function createBorders(data) {
  const group = new Group();
  const v = new Vector3();
  const focus = geoToVec3(IRAQ.lon, IRAQ.lat);

  // ---------- neighbouring land borders, fading out with distance from Iraq
  const segPos = [];
  const segCol = [];
  const fadeFor = (p) => {
    const ang = Math.acos(Math.min(1, p.dot(focus) / p.length())) / (Math.PI / 180);
    return Math.max(0, Math.min(1, (26 - ang) / 12));
  };
  for (const line of data.borders) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = geoToVec3(line[i][0], line[i][1], LIFT);
      const b = geoToVec3(line[i + 1][0], line[i + 1][1], LIFT);
      const fa = fadeFor(a);
      const fb = fadeFor(b);
      if (fa === 0 && fb === 0) continue;
      segPos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      segCol.push(fa, fa, fa, fb, fb, fb);
    }
  }
  const neighbourGeo = new LineSegmentsGeometry();
  neighbourGeo.setPositions(segPos);
  neighbourGeo.setColors(segCol);
  const neighbourMat = new LineMaterial({
    color: 0xcfe0ff,
    linewidth: 1,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const neighbours = new LineSegments2(neighbourGeo, neighbourMat);
  neighbours.renderOrder = 1;

  // ---------- Iraq: soft glow pass + crisp core pass sharing one geometry
  const ring = data.iraq.reduce((a, b) => (b.length > a.length ? b : a));
  const pts = [];
  const ringVecs = [];
  for (const [lon, lat] of ring) {
    geoToVec3(lon, lat, LIFT, v);
    pts.push(v.x, v.y, v.z);
    ringVecs.push(v.clone());
  }
  const iraqGeo = new LineGeometry();
  iraqGeo.setPositions(pts);
  const total = iraqGeo.instanceCount;

  const glowMat = new LineMaterial({
    color: GOLD,
    linewidth: 7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const coreMat = new LineMaterial({
    color: GOLD_CORE,
    linewidth: 1.3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const glow = new Line2(iraqGeo, glowMat);
  const core = new Line2(iraqGeo, coreMat);
  glow.renderOrder = 1;
  core.renderOrder = 1;

  const spark = new Sprite(
    new SpriteMaterial({ map: glowTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })
  );
  spark.scale.setScalar(0.05);
  spark.renderOrder = 4;

  group.add(neighbours, glow, core, spark);

  const state = { draw: 0, iraq: 0, neighbours: 0, spark: 0 };

  return {
    group,
    state,
    setResolution(w, h) {
      for (const m of [neighbourMat, glowMat, coreMat]) m.resolution.set(w, h);
    },
    /** Outline glow / core colours (display sRGB arrays); the spark follows the core. */
    setColors(line, lineCore) {
      glowMat.color.setRGB(line[0], line[1], line[2], SRGBColorSpace);
      coreMat.color.setRGB(lineCore[0], lineCore[1], lineCore[2], SRGBColorSpace);
      spark.material.color.setRGB(lineCore[0], lineCore[1], lineCore[2], SRGBColorSpace);
    },
    /** Apply `state` (driven by the GSAP timeline) to the GPU objects. */
    update(time, cameraAltitude) {
      const n = Math.max(0, Math.min(total, Math.round(state.draw * total)));
      iraqGeo.instanceCount = n;
      neighbourMat.opacity = state.neighbours;
      const breathe = 0.85 + 0.15 * Math.sin(time * 1.3);
      glowMat.opacity = state.iraq * 0.22 * breathe;
      coreMat.opacity = state.iraq * 0.85;
      const head = ringVecs[Math.min(ringVecs.length - 1, n)];
      spark.position.copy(head).multiplyScalar(1.0008);
      spark.material.opacity = state.spark;
      spark.scale.setScalar(0.06 * Math.max(0.35, cameraAltitude));
      group.visible = state.iraq > 0.001 || state.neighbours > 0.001;
    },
  };
}
