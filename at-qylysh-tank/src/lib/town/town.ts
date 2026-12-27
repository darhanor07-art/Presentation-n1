// What stands in Aqmola beyond the gate and in the yard: sledge, telegraph line, school, fire tower, the wooden grain elevator, a lorry under snow.
import * as THREE from 'three';
import { at, box, cyl, hash, rbox, rng, tube } from '../geo';
import { cushion, icicles, snowRoof, type Add, type Mats } from './house';
import { limb, lump } from './kit';
import type { V3 } from '../../types';

/** a peasant sledge, front toward -x, origin under the middle of the body; shafts reach `reach` metres ahead of the middle */
export function sledge(add: Add, m: Mats, o: { hay?: boolean; shafts?: boolean; arch?: boolean; seed?: number } = {}) {
  const r = rng(o.seed ?? 5), dark = '#5d4038', mid = '#80583f', light = '#9c7250';
  for (const s of [-1, 1]) {
    const z = s * 0.52;
    add(m.wood, tube([[1.1, 0.05, z], [0.2, 0.045, z], [-0.75, 0.05, z], [-1.08, 0.2, z], [-1.2, 0.52, z], [-1.06, 0.72, z]], 0.045, 7), dark);
    add(m.plain, tube([[1.1, 0.012, z], [0.2, 0.01, z], [-0.75, 0.012, z], [-1.11, 0.17, z], [-1.24, 0.5, z]], 0.012, 4), '#7c8298');
    for (const x of [-0.8, -0.18, 0.44, 1.02]) add(m.wood, box(0.075, 0.36, 0.075, x, 0.24, z), mid);
    add(m.wood, box(2.2, 0.07, 0.08, 0.05, 0.43, z), light);
    for (const x of [-0.92, -0.3, 0.33, 0.95]) add(m.wood, limb([[x, 0.45, z], [x, 0.62, z * 1.08], [x, 0.8, z * 1.2]], 0.026, 0.02, 6), dark);
    add(m.wood, tube([[-1.1, 0.74, z], [-0.8, 0.8, z * 1.2], [0.2, 0.82, z * 1.22], [1.14, 0.8, z * 1.2]], 0.032, 7), light);
    add(m.wood, tube([[-0.95, 0.62, z * 1.08], [0.2, 0.63, z * 1.1], [1.06, 0.62, z * 1.08]], 0.02, 5), mid);
    add(m.snow, cushion(0.5, 0.045, 0.05, s * 3).translate(0.55, 0.84, z * 1.2), '#eef2ff', false);
  }
  for (const x of [-0.95, -0.18, 0.44, 1.05]) add(m.wood, box(0.09, 0.06, 1.14, x, 0.45, 0), mid);
  for (let i = 0; i < 7; i++) add(m.wood, box(2.05, 0.03, 0.13, 0.05, 0.49, -0.45 + i * 0.15), i % 2 ? light : mid);
  add(m.wood, tube([[-1.06, 0.72, -0.52], [-1.18, 0.78, 0], [-1.06, 0.72, 0.52]], 0.035, 7), dark);
  if (o.hay !== false) {
    for (const [x, rx, h, rz] of [[0.25, 0.75, 0.34, 0.5], [-0.4, 0.45, 0.24, 0.42]] as const) add(m.plain, cushion(rx, h, rz, x * 9, 18).translate(x, 0.5, 0), '#c79c48');
    const straw = new THREE.CylinderGeometry(0.005, 0.0035, 0.3, 3, 1, true);
    for (let i = 0; i < 520; i++) {
      const u = r() * 2 - 1, v = r() * 2 - 1, y = 0.56 + 0.3 * (1 - u * u * 0.7) * (1 - v * v * 0.6) + r() * 0.07;
      add(m.plain, straw.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 1.3, r() * 6.3, Math.PI / 2 + (r() - 0.5) * 1.1)).setPosition(0.12 + u * 0.92, y, v * 0.52)), ['#e8c46a', '#d6a94e', '#f2d888', '#b88a3c'][i % 4], false);
    }
  }
  if (o.shafts !== false) for (const s of [-1, 1]) add(m.wood, limb([[-0.95, 0.46, s * 0.5], [-1.7, 0.82, s * 0.46], [-2.5, 1.05, s * 0.45], [-3.25, 1.1, s * 0.45]], 0.045, 0.033, 8, 20), '#9a6e4a');
  if (o.arch) {                                                                  // the дуга over the collar, painted, with a bell
    const pts: V3[] = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [-3.2, 1.06 + Math.pow(s, 0.7) * 1.08, Math.sign(c) * Math.pow(Math.abs(c), 0.65) * 0.47]; });
    add(m.wood, tube(pts, 0.052, 9), '#a84a34');
    add(m.wood, tube(pts.map(p => [p[0] - 0.035, p[1], p[2]] as V3), 0.024, 6), '#e8a33c');
    for (let i = 2; i < 11; i++) add(m.plain, at(new THREE.SphereGeometry(0.018, 6, 4), pts[i][0] - 0.07, pts[i][1], pts[i][2]), i % 2 ? '#3f7f9c' : '#f2e6d0');
    for (const s of [-1, 1]) { add(m.plain, at(cyl(0.06, 0.06, 0.07, 10), -3.2, 1.06, s * 0.46), '#3a2a26'); add(m.plain, tube([[-3.2, 1.1, s * 0.45], [-2.1, 0.86, s * 0.5], [-1.0, 0.56, s * 0.52]], 0.012, 4), '#2e2024'); }
    add(m.plain, at(cyl(0.05, 0.012, 0.085, 10), -3.2, 1.94, 0), '#e0a840');
    add(m.plain, tube([[-3.2, 2.12, 0], [-3.2, 2.0, 0]], 0.006, 4), '#2e2024');
  }
  add(m.snow, cushion(0.3, 0.07, 0.34, 2).translate(0.9, 0.55, 0.15), '#f0f3ff', false);
}

/** telegraph poles along points, with cross-arms, insulators and sagging frosted wires */
export function telegraph(add: Add, m: Mats, pts: [number, number][], H = 6.5) {
  const tops: V3[][] = pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, ry = Math.atan2(-nz, nx);
    add(m.wood, limb([[x, -0.2, z], [x + (hash(i) - 0.5) * 0.12, H * 0.5, z], [x, H, z]], 0.13, 0.085, 8, 8), '#6e5048');
    const out: V3[] = [];
    for (const [y, w] of [[H - 0.15, 1.1], [H - 0.55, 0.85]]) {
      add(m.wood, box(w, 0.07, 0.07, x, y, z, ry), '#6e5048');
      add(m.snow, box(w, 0.035, 0.08, x, y + 0.05, z, ry), '#f2f5ff', false);
      for (const s of [-1, 1]) { const p: V3 = [x + nx * s * w * 0.42, y + 0.11, z + nz * s * w * 0.42]; add(m.ice, at(cyl(0.035, 0.022, 0.08, 7), p[0], p[1] - 0.05, p[2]), '#bfe0e8', false); out.push(p); }
    }
    add(m.snow, cushion(0.11, 0.09, 0.11, i).translate(x, H, z), '#f0f3ff', false);
    return out;
  });
  for (let i = 0; i + 1 < tops.length; i++) for (let k = 0; k < 4; k++) {
    const a = tops[i][k], b = tops[i + 1][k], mid = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 1.3 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
    add(m.ice, tube([a, mid(0.25), mid(0.5), mid(0.75), b], 0.016, 3), '#dfe8ff', false);
  }
}

/** the long one-storey school: whitewashed, rows of lit windows, hip roof under snow, a porch in the middle. Front toward +z */
export function school(add: Add, m: Mats, L = 30, d = 8) {
  const H = 4.0;
  add(m.plain, box(L + 0.2, 0.6, d + 0.2, 0, 0.3, 0), '#8a7480');
  add(m.plaster, box(L, H - 0.6, d, 0, 0.6 + (H - 0.6) / 2, 0), '#f2e4d0');
  add(m.wood, box(L + 0.35, 0.22, d + 0.35, 0, H, 0), '#efe9e2'); add(m.wood, box(L + 0.1, 0.12, d + 0.1, 0, H - 0.3, 0), '#a8684e');
  const n = Math.floor(L / 1.9);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * L / n;
    if (Math.abs(x) < 1.6) continue;
    add(m.wood, box(1.2, 2.0, 0.08, x, 2.18, d / 2 + 0.03), '#efe9e2');
    add(m.win, new THREE.PlaneGeometry(0.96, 1.72).translate(x, 2.18, d / 2 + 0.075), hash(i, 9) < 0.8 ? '#ffffff' : '#6c6c98', false);
    for (const [w, h, dy] of [[0.055, 1.72, 0], [0.96, 0.055, 0.3], [0.96, 0.055, -0.25]]) add(m.wood, box(w, h, 0.02, x, 2.18 + dy, d / 2 + 0.09), '#efe9e2');
    add(m.wood, box(1.42, 0.16, 0.14, x, 3.28, d / 2 + 0.07), '#4a86a8');
    add(m.snow, cushion(0.66, 0.07, 0.12, i).translate(x, 1.18, d / 2 + 0.1), '#eef2ff', false);
  }
  for (const s of [-1, 1]) add(m.wood, box(0.35, H, 0.35, s * L / 2, H / 2, d / 2), '#efe9e2');
  // entrance porch with its own gable
  add(m.wood, box(2.8, 0.16, 1.5, 0, 0.5, d / 2 + 0.75), '#8a6450'); add(m.wood, box(2.2, 0.2, 0.4, 0, 0.3, d / 2 + 1.65), '#8a6450'); add(m.wood, box(2.2, 0.2, 0.8, 0, 0.1, d / 2 + 1.85), '#8a6450');
  for (const s of [-1, 1]) add(m.wood, box(0.18, 2.7, 0.18, s * 1.25, 1.9, d / 2 + 1.35), '#efe9e2');
  add(m.wood, box(1.5, 2.5, 0.1, 0, 1.8, d / 2 + 0.05), '#46695a');
  add(m.win, new THREE.PlaneGeometry(1.3, 0.42).translate(0, 3.3, d / 2 + 0.06), '#ffffff', false);
  add(m.snow, snowRoof(1.9, 1.6, 3.35, 4.45, 0.22, 17, 10, 6).rotateY(Math.PI / 2).translate(0, 0, d / 2 + 0.75), '#f2f4ff');
  add(m.snow, snowRoof(L + 0.8, d / 2 + 0.5, H + 0.1, H + 2.4, 0.3, 13, 70, 6), '#eef1ff');
  icicles(add, m.ice, -L / 2, L / 2, H + 0.08, d / 2 + 0.55, 110, 41, 0.45);
  for (const x of [-L * 0.3, -L * 0.05, L * 0.28]) { add(m.brick, box(0.6, 1.4, 0.6, x, H + 2.6, 0)); add(m.snow, cushion(0.4, 0.15, 0.4, x).translate(x, H + 3.3, 0), '#f0f3ff'); }
  return [-L * 0.3, -L * 0.05, L * 0.28].map(x => [x, H + 3.5, 0] as V3);
}

/** the fire watch: a braced timber tower with a lit cabin, a railed gallery and a pointed roof */
export function fireTower(add: Add, m: Mats, H = 13) {
  const half = (y: number) => 2.0 - 0.9 * y / H, c = '#7a5848';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(m.wood, limb([[sx * 2, 0, sz * 2], [sx * half(H), H, sz * half(H)]], 0.17, 0.13, 6, 2), c);
  for (let i = 0; i < 4; i++) {
    const y0 = i * H / 4, y1 = (i + 1) * H / 4, a = half(y0), b = half(y1);
    for (let f = 0; f < 4; f++) {
      const R = (p: V3): V3 => { const t = f * Math.PI / 2; return [p[0] * Math.cos(t) + p[2] * Math.sin(t), p[1], -p[0] * Math.sin(t) + p[2] * Math.cos(t)]; };
      add(m.wood, tube([R([-b, y1, b]), R([b, y1, b])], 0.08, 5), c);
      add(m.wood, tube([R([-a, y0, a]), R([b, y1, b])], 0.055, 4), '#8c6854'); add(m.wood, tube([R([a, y0, a]), R([-b, y1, b])], 0.055, 4), '#8c6854');
      add(m.snow, tube([R([-b, y1 + 0.09, b]), R([b, y1 + 0.09, b])], 0.04, 4), '#f0f3ff', false);
    }
  }
  add(m.wood, box(3.5, 0.2, 3.5, 0, H, 0), '#8c6854'); add(m.snow, box(3.55, 0.08, 3.55, 0, H + 0.13, 0), '#f0f3ff');
  for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) { add(m.wood, box(0.06, 0.9, 0.06, i * 0.42, H + 0.55, s * 1.7), c); add(m.wood, box(0.06, 0.9, 0.06, s * 1.7, H + 0.55, i * 0.42), c); }
  for (const s of [-1, 1]) { add(m.wood, box(3.5, 0.08, 0.1, 0, H + 1.0, s * 1.7), c); add(m.wood, box(0.1, 0.08, 3.5, s * 1.7, H + 1.0, 0), c); }
  add(m.logs, box(2.2, 2.0, 2.2, 0, H + 1.1, 0), '#c9a083');
  for (let f = 0; f < 4; f++) { add(m.win, new THREE.PlaneGeometry(1.3, 0.8).translate(0, H + 1.45, 1.112).rotateY(f * Math.PI / 2), '#ffffff', false); add(m.wood, box(0.06, 0.8, 0.05, 0, H + 1.45, 1.13).rotateY(f * Math.PI / 2), '#efe9e2'); }
  add(m.wood, at(new THREE.ConeGeometry(2.2, 1.6, 4), 0, H + 2.9, 0, 0, Math.PI / 4), '#4e3438');
  add(m.snow, at(new THREE.ConeGeometry(2.05, 1.5, 4), 0, H + 3.05, 0, 0, Math.PI / 4), '#f0f3ff');
  add(m.wood, box(0.08, 1.2, 0.08, 0, H + 4.2, 0), c);
}

/** plank-clad box with cover strips, little windows and a snowed gable roof on top */
function shed(add: Add, m: Mats, w: number, H: number, d: number, x: number, z: number, roof: number, colour: string, seed: number, y = 0) {
  add(m.wood, box(w, H, d, x, y + H / 2, z), colour);
  for (let u = -w / 2; u <= w / 2 + 0.01; u += 0.62) add(m.wood, box(0.13, H, 0.08, x + u, y + H / 2, z + d / 2), hash(Math.round(u * 10), seed) < 0.5 ? '#a37458' : '#6f4a3e', false);
  for (let u = -d / 2; u <= d / 2 + 0.01; u += 0.62) for (const s of [-1, 1]) add(m.wood, box(0.08, H, 0.13, x + s * w / 2, y + H / 2, z + u), hash(Math.round(u * 10), seed + 2) < 0.5 ? '#a37458' : '#6f4a3e', false);
  for (let v = 3; v < H; v += 3.4) { add(m.wood, box(w + 0.25, 0.18, d + 0.25, x, y + v, z), '#5a3c38'); add(m.snow, box(w + 0.3, 0.07, d + 0.3, x, y + v + 0.12, z), '#e8edfc', false); }
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, roof); tri.closePath();
  for (const s of [-1, 1]) add(m.wood, new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x + s * (w / 2 - 0.05) - 0.05, y + H, z), '#80584a');
  add(m.snow, snowRoof(w + 0.9, d / 2 + 0.5, y + H, y + H + roof + 0.1, 0.35, seed, 30, 6).translate(x, 0, z), '#f0f3ff');
  icicles(add, m.ice, x - w / 2, x + w / 2, y + H, z + d / 2 + 0.55, Math.round(w * 2), seed + 5, 0.6);
}
/** the wooden grain elevator, the landmark of the town: tall house, head-house, gallery and a lower wing. Front toward +z */
export function elevator(add: Add, m: Mats) {
  shed(add, m, 10, 17, 9, 0, 0, 2.6, '#94684e', 3);
  shed(add, m, 5, 5.5, 4.6, -0.8, 0, 1.6, '#a27658', 7, 18.4);
  shed(add, m, 7, 7.5, 7, 8.4, 0.5, 2.0, '#866050', 11);
  shed(add, m, 8, 4.2, 6, -9, 1, 1.6, '#90644c', 13);
  add(m.wood, at(box(9.5, 0.9, 1.3), 6.2, 12.6, 1.0, 0, 0, -0.68), '#7a5444');
  add(m.snow, at(box(9.6, 0.16, 1.4), 6.5, 13.0, 1.0, 0, 0, -0.68), '#f0f3ff');
  for (const [x, y, z] of [[-3, 5, 4.55], [0, 5, 4.55], [3, 5, 4.55], [-3, 9, 4.55], [3, 9, 4.55], [0, 13, 4.55], [-1.8, 21, 2.36], [0.2, 21, 2.36], [7, 4.5, 4.05], [10, 4.5, 4.05], [-10.5, 2.2, 4.05]]) {
    add(m.wood, box(0.95, 1.15, 0.12, x, y, z), '#efe9e2');
    add(m.win, new THREE.PlaneGeometry(0.72, 0.92).translate(x, y, z + 0.07), '#ffffff', false);
    add(m.wood, box(0.06, 0.92, 0.02, x, y, z + 0.085), '#5a3c38');
    add(m.snow, cushion(0.55, 0.09, 0.12, x + y).translate(x, y - 0.6, z), '#eef2ff', false);
  }
  add(m.wood, box(2.6, 3.0, 0.14, 0, 1.5, 4.57), '#4c3434');
  for (const s of [-1, 1]) add(m.wood, at(box(0.16, 3.6, 0.04), 0, 1.5, 4.66, 0, 0, s * 0.7), '#80584a');
}

/** a one-and-a-half ton lorry asleep under snow, nose toward -x */
export function lorry(add: Add, m: Mats) {
  const g = '#4e6a52', dk = '#2e3a34';
  add(m.plain, box(4.6, 0.22, 1.3, 0.2, 0.85, 0), '#33282c');
  add(m.plain, rbox(1.3, 0.75, 1.15, 0.2, 3).translate(-1.95, 1.3, 0), g);
  add(m.plain, rbox(0.14, 0.7, 0.95, 0.05, 2).translate(-2.62, 1.28, 0), dk);
  for (let i = 0; i < 7; i++) add(m.plain, box(0.03, 0.55, 0.035, -2.7, 1.28, -0.33 + i * 0.11), '#9aa0a8');
  add(m.plain, rbox(1.35, 1.35, 1.9, 0.18, 3).translate(-0.65, 1.7, 0), g);
  for (const s of [-1, 1]) {
    add(m.win, new THREE.PlaneGeometry(0.75, 0.5).rotateY(s > 0 ? 0 : Math.PI).translate(-0.7, 1.95, s * 0.956), '#5a6a9a', false);
    for (const x of [-1.95, 1.55]) {
      add(m.plain, at(new THREE.TorusGeometry(0.34, 0.14, 8, 18), x, 0.48, s * 0.82), '#241c22');
      add(m.plain, at(cyl(0.22, 0.22, 0.2, 12), x, 0.48, s * 0.72, Math.PI / 2), '#5a6a58');
      add(m.plain, tube([[x - 0.62, 0.55, s * 0.86], [x - 0.34, 0.98, s * 0.86], [x + 0.34, 0.98, s * 0.86], [x + 0.62, 0.55, s * 0.86]], 0.09, 6), dk);
      add(m.snow, cushion(0.4, 0.09, 0.17, x + s).translate(x, 1.06, s * 0.84), '#eef2ff', false);
    }
    add(m.plain, at(new THREE.SphereGeometry(0.14, 10, 8), -2.55, 1.42, s * 0.7), '#c8ccd4');
    for (let i = 0; i < 3; i++) add(m.wood, box(2.45, 0.2, 0.07, 1.35, 1.2 + i * 0.23, s * 1.0), i % 2 ? '#5d7458' : '#526a50');
    for (const x of [0.2, 1.35, 2.5]) add(m.plain, box(0.08, 0.75, 0.05, x, 1.42, s * 1.05), dk);
  }
  add(m.wood, box(2.45, 0.1, 1.95, 1.35, 1.05, 0), '#526a50');
  for (const x of [0.15, 2.58]) add(m.wood, box(0.08, 0.66, 1.95, x, 1.43, 0), '#526a50');
  add(m.snow, cushion(1.2, 0.5, 0.9, 6, 22).translate(1.35, 1.1, 0), '#f0f3ff');
  add(m.snow, cushion(0.72, 0.3, 0.98, 7, 18).translate(-0.65, 2.33, 0), '#f2f5ff');
  add(m.snow, cushion(0.65, 0.2, 0.55, 8).translate(-1.95, 1.64, 0), '#f2f5ff');
  add(m.snow, lump(0.3, 3).scale(2.4, 0.5, 1.2).translate(-2.4, 0.08, 0.7), '#e8edfc');
}
