// The echelon of s04 on its siding: two-axle plank wagons (6.6 m) and a steam locomotive with its tender, all along x, in their own frame:
// y 0 = top of the ground under the rails' base, z 0 = middle of the track. The engine heads toward -x.
import * as THREE from 'three';
import { at, box, cyl, hash, lathe, rbox, rng, tube } from '../geo';
import { Bin, lam, type G } from './kit';
import type { V3 } from '../../types';

export const RAIL = 0.42, FLOOR = 1.22;
type Add = (m: THREE.Material, g: G, c?: string, cast?: boolean) => void;
export function trainMats(wood: THREE.Texture) {
  return {
    wood: lam('tr:wood', { map: wood }), plain: lam('tr:plain'),
    iron: new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: new THREE.Color('#6a7488') }),
  };
}
type M = ReturnType<typeof trainMats>;

/** a spoked wheel on the rail: axis along z, centre (x, RAIL + r, z) */
function wheel(add: Add, m: M, x: number, z: number, r: number, spoke: string, n = 9) {
  const y = RAIL + r, s = Math.sign(z);
  add(m.iron, at(new THREE.TorusGeometry(r - 0.045, 0.045, 5, 22), x, y, z), '#4a4650');
  add(m.iron, at(new THREE.TorusGeometry(r - 0.1, 0.028, 4, 22), x, y, z + s * 0.02), spoke);
  add(m.iron, at(cyl(r, r, 0.04, 22), x, y, z - s * 0.06, Math.PI / 2), '#3a3440');
  for (let i = 0; i < n; i++) add(m.iron, at(box(0.05, r - 0.1, 0.05), 0, (r - 0.1) / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(i / n * 6.283).setPosition(x, y, z + s * 0.015)), spoke);
  add(m.iron, at(cyl(0.09, 0.09, 0.14, 12), x, y, z - s * 0.02, Math.PI / 2), '#8a8894');
}

/** one wagon centred at x. open = its door stands open toward +z (dark inside); brake = which end carries the brake platform (-1, 1, 0) */
export function wagon(add: Add, m: M, x: number, open: boolean, brake: number, seed: number) {
  const L = 6.6, hz = 1.35, y0 = FLOOR, H = 2.15, r = rng(seed), tones = open ? ['#a4543a', '#94472f', '#b06044', '#8a402c'] : seed % 2 ? ['#8c4a38', '#7c4030', '#9a5640', '#743a2c'] : ['#70665a', '#645a50', '#7c7062', '#5a5048'];
  // underframe, axle boxes, springs, buffers, couplings
  add(m.iron, box(L, 0.2, 2.5, x, y0 - 0.13, 0), '#3a3038');
  for (const s of [-1, 1]) {
    add(m.iron, box(L, 0.12, 0.08, x, y0 - 0.2, s * 1.22), '#2c262e');
    for (const ax of [-2.15, 2.15]) {
      wheel(add, m, x + ax, s * 0.79, 0.45, '#8a3a30', 8);
      add(m.iron, rbox(0.3, 0.26, 0.18, 0.04, 2).translate(x + ax, RAIL + 0.45, s * 0.98), '#4a4048');
      for (let k = 0; k < 4; k++) add(m.iron, box(1.1 - k * 0.2, 0.028, 0.09, x + ax, RAIL + 0.66 - k * 0.035, s * 1.0), k % 2 ? '#2c262e' : '#4a4450');
      for (const d of [-0.22, 0.22]) add(m.iron, box(0.07, 0.62, 0.05, x + ax + d, y0 - 0.45, s * 1.1), '#2c262e');
    }
  }
  for (const e of [-1, 1]) {
    for (const z of [-0.85, 0.85]) { add(m.iron, at(cyl(0.07, 0.07, 0.3, 10), x + e * L / 2, y0 - 0.18, z, 0, 0, -e * Math.PI / 2), '#4a4048'); add(m.iron, at(cyl(0.19, 0.19, 0.05, 16), x + e * (L / 2 + 0.3), y0 - 0.18, z, 0, 0, -e * Math.PI / 2), '#8a8490'); }
    add(m.iron, tube([[x + e * L / 2, y0 - 0.2, 0], [x + e * (L / 2 + 0.2), y0 - 0.34, 0], [x + e * (L / 2 + 0.36), y0 - 0.28, 0]], 0.035, 6), '#2c262e');
  }
  add(m.plain, box(L - 0.1, 0.06, 2.5, x, y0 - 0.01, 0), '#4a342e');
  // walls of boards; the open one has a gap 1.8 m wide in the front
  const board = (w: number, h: number, d: number, px: number, py: number, pz: number, ry = 0) => add(m.wood, box(w, h, d, px, py, pz, ry), tones[Math.floor(r() * tones.length)]);
  const nb = 11, bh = H / nb;
  for (let i = 0; i < nb; i++) {
    const y = y0 + bh * (i + 0.5);
    board(L, bh - 0.012, 0.07, x, y, -hz + 0.035);
    if (open) for (const s of [-1, 1]) board(L / 2 - 0.9, bh - 0.012, 0.07, x + s * (L / 4 + 0.45), y, hz - 0.035); else board(L, bh - 0.012, 0.07, x, y, hz - 0.035);
    for (const e of [-1, 1]) board(0.07, bh - 0.012, 2 * hz - 0.14, x + e * (L / 2 - 0.035), y, 0);
  }
  // iron bands, braces, bolts
  const xs = open ? [-L / 2 + 0.05, -2.2, -0.95, 0.95, 2.2, L / 2 - 0.05] : [-L / 2 + 0.05, -2.2, -0.95, 0.95, 2.2, L / 2 - 0.05];
  for (const s of [-1, 1]) {
    for (const u of xs) { add(m.iron, box(0.085, H + 0.05, 0.03, x + u, y0 + H / 2, s * (hz + 0.012)), '#3c3038'); for (let k = 0; k < 8; k++) add(m.iron, at(new THREE.SphereGeometry(0.018, 6, 4), x + u, y0 + 0.12 + k * 0.27, s * (hz + 0.032)), '#8a7c80', false); }
    for (const e of [-1, 1]) { const len = Math.hypot(1.2, H); add(m.iron, at(box(0.07, len, 0.025), x + e * 1.58 + e * 0.0, y0 + H / 2, s * (hz + 0.008), 0, 0, e * Math.atan2(1.2, H)), '#463840'); }
    for (const y of [0.04, H - 0.04]) add(m.iron, box(L + 0.04, 0.1, 0.04, x, y0 + y, s * (hz + 0.02)), '#3c3038');
  }
  for (const e of [-1, 1]) for (const z of [-0.6, 0.6]) add(m.iron, box(0.03, H, 0.09, x + e * (L / 2 + 0.01), y0 + H / 2, z), '#3c3038');
  // the sliding door on its rail
  add(m.iron, box(4.0, 0.07, 0.07, x + (open ? 0.9 : 0), y0 + 2.02, hz + 0.075), '#2c262e');
  const dx = x + (open ? 1.82 : 0);
  for (let i = 0; i < 9; i++) board(0.19, 1.94, 0.055, dx - 0.8 + i * 0.2, y0 + 1.0, hz + 0.08);
  for (const y of [0.18, 1.0, 1.82]) add(m.iron, box(1.84, 0.09, 0.025, dx, y0 + y, hz + 0.118), '#3c3038');
  add(m.iron, at(box(0.07, 1.82, 0.02), dx, y0 + 1.0, hz + 0.122, 0, 0, 0.8), '#3c3038');
  add(m.iron, at(new THREE.TorusGeometry(0.07, 0.016, 6, 12), dx - 0.7, y0 + 0.95, hz + 0.14), '#1c181e');
  for (const u of [-0.7, 0.7]) add(m.iron, at(cyl(0.06, 0.06, 0.05, 10), dx + u, y0 + 2.04, hz + 0.1, Math.PI / 2), '#6a6470');
  if (open) {
    add(m.plain, box(L - 0.16, 0.04, 2.5, x, y0 + 0.03, 0), '#6a4a38');
    for (const s of [-1, 1]) add(m.wood, box(0.12, H, 0.1, x + s * 0.95, y0 + H / 2, hz), '#c08a62');
    for (const [u, z, w, h, c] of [[-1.7, -0.6, 1.3, 0.55, '#6a6a48'], [-1.6, -0.6, 1.0, 0.45, '#76704a'], [1.6, -0.7, 1.1, 0.7, '#5c5c40'], [0.4, -1.0, 0.7, 0.4, '#806848']] as const) add(m.wood, box(w, h, 0.55, x + u, y0 + h / 2 + (h === 0.45 ? 0.55 : 0.05), z), c);
    for (let i = 0; i < 160; i++) add(m.plain, at(new THREE.CylinderGeometry(0.005, 0.004, 0.28, 3, 1, true), x + (r() - 0.5) * 2.6, y0 + 0.07 + r() * 0.03, (r() - 0.5) * 2.4 + 0.05, 0, r() * 6.3, Math.PI / 2 + (r() - 0.5) * 0.3), i % 2 ? '#d8b060' : '#f0d48a', false);
  }
  // gable ends and the arched roof with ribs
  const arc = new THREE.Shape(); arc.moveTo(-hz, 0); arc.quadraticCurveTo(0, 0.78, hz, 0); arc.closePath();
  for (const e of [-1, 1]) add(m.wood, new THREE.ExtrudeGeometry(arc, { depth: 0.07, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x + e * (L / 2 - 0.035) - 0.035, y0 + H, 0), tones[1]);
  const roof = new THREE.Shape(); roof.moveTo(-hz - 0.14, -0.02); roof.quadraticCurveTo(0, 0.88, hz + 0.14, -0.02); roof.lineTo(hz + 0.12, -0.08); roof.quadraticCurveTo(0, 0.78, -hz - 0.12, -0.08); roof.closePath();
  add(m.iron, new THREE.ExtrudeGeometry(roof, { depth: L + 0.24, bevelEnabled: false, curveSegments: 14 }).rotateY(Math.PI / 2).translate(x - L / 2 - 0.12, y0 + H, 0), '#5c5662');
  for (let u = -L / 2; u <= L / 2 + 0.01; u += L / 6) add(m.iron, tube([[x + u, y0 + H, hz + 0.15], [x + u, y0 + H + 0.33, hz * 0.55], [x + u, y0 + H + 0.45, 0], [x + u, y0 + H + 0.33, -hz * 0.55], [x + u, y0 + H, -hz - 0.15]], 0.022, 5), '#8a8490');
  for (const e of [-1, 1]) { add(m.plain, box(0.62, 0.34, 0.05, x + e * 2.75, y0 + 1.7, hz + 0.02), '#241c22'); add(m.iron, box(0.7, 0.06, 0.1, x + e * 2.75, y0 + 1.9, hz + 0.05), '#3c3038'); }
  if (brake) {
    const bx = x + brake * (L / 2 + 0.32);
    add(m.wood, box(0.62, 0.08, 2.2, bx, y0 - 0.02, 0), '#8a6048');
    for (const z of [-1.05, -0.35, 0.35, 1.05]) add(m.iron, box(0.045, 0.95, 0.045, bx + brake * 0.27, y0 + 0.47, z), '#2c262e');
    add(m.iron, box(0.06, 0.06, 2.2, bx + brake * 0.27, y0 + 0.95, 0), '#2c262e');
    add(m.iron, box(0.05, 1.35, 0.05, bx, y0 + 0.67, 0.55), '#2c262e'); add(m.iron, at(new THREE.TorusGeometry(0.2, 0.022, 6, 18), bx, y0 + 1.36, 0.55, Math.PI / 2), '#a83a30');
    for (const y of [0.35, 0.68]) add(m.iron, box(0.34, 0.04, 0.4, bx, y, 1.15), '#3c3038');
  }
}

/** engine and tender, the buffer of the tender at x = end (they run from there toward -x, about 13.4 m). Returns the chimney mouth */
export function loco(add: Add, m: M, end: number): V3 {
  const green = '#35574a', black = '#2e2a34', red = '#a8382c', brass = '#d8a850', steel = '#a8a8b4';
  // tender
  const tx = end - 2.6;
  add(m.iron, box(4.8, 0.24, 2.4, tx, 1.05, 0), black);
  add(m.iron, rbox(4.6, 1.5, 2.6, 0.14, 3).translate(tx, 1.95, 0), green);
  add(m.iron, box(4.7, 0.1, 2.7, tx, 2.75, 0), black);
  for (const s of [-1, 1]) { for (const y of [1.35, 2.5]) add(m.iron, box(4.4, 0.035, 0.02, tx, y, s * 1.31), brass); for (const u of [-2.0, 0, 2.0]) add(m.iron, box(0.035, 1.15, 0.02, tx + u, 1.93, s * 1.31), brass); for (const ax of [-1.6, 0, 1.6]) wheel(add, m, tx + ax, s * 0.79, 0.46, red, 8); add(m.iron, box(4.2, 0.2, 0.08, tx, 0.93, s * 0.98), red); }
  for (let i = 0; i < 160; i++) add(m.plain, new THREE.DodecahedronGeometry(0.12 + hash(i, 2) * 0.12, 0).translate(tx - 1.9 + hash(i, 3) * 3.8, 2.82 + 0.3 * hash(i, 4) * (1 - Math.abs(hash(i, 3) - 0.5)), (hash(i, 5) - 0.5) * 2.0), i % 3 ? '#1e1a24' : '#332e3c', false);
  // cab
  const cx = end - 6.2;
  add(m.iron, box(2.0, 1.15, 2.7, cx, 1.75, 0), green);
  for (const s of [-1, 1]) {
    for (const u of [-0.96, -0.05, 0.96]) add(m.iron, box(0.1, 1.05, 0.1, cx + u, 2.82, s * 1.3), green);
    add(m.plain, box(1.9, 0.95, 0.04, cx, 2.8, s * 1.22), '#20202e');
    add(m.iron, box(2.0, 0.07, 0.04, cx, 2.34, s * 1.36), brass);
    add(m.iron, tube([[cx + 1.02, 0.7, s * 1.36], [cx + 1.04, 2.4, s * 1.37]], 0.022, 6), brass);
  }
  add(m.iron, box(2.0, 0.34, 2.7, cx, 3.47, 0), green);
  add(m.iron, rbox(2.35, 0.22, 2.95, 0.1, 3).translate(cx + 0.06, 3.72, 0), black);
  // frame, boiler, smokebox
  const bx0 = end - 12.3, bx1 = end - 7.2, by = 2.3, br = 0.9;
  add(m.iron, box(6.4, 0.3, 1.9, end - 10.2, 1.12, 0), black);
  add(m.iron, at(cyl(br, br, bx1 - bx0, 28), bx1, by, 0, 0, 0, Math.PI / 2), green);
  for (let x = bx0 + 1.0; x <= bx1; x += 1.2) add(m.iron, at(new THREE.TorusGeometry(br + 0.005, 0.028, 6, 36), x, by, 0, 0, Math.PI / 2), brass);
  add(m.iron, at(cyl(br + 0.05, br + 0.05, 1.0, 28), bx0, by, 0, 0, 0, Math.PI / 2), black);
  add(m.iron, at(lathe([[br + 0.02, 0], [br * 0.92, 0.08], [br * 0.6, 0.2], [0, 0.26]], 28), bx0 - 1.0, by, 0, 0, 0, Math.PI / 2), black);
  add(m.iron, at(new THREE.TorusGeometry(0.55, 0.035, 6, 30), bx0 - 1.21, by, 0, 0, Math.PI / 2), steel);
  for (const a of [0, 1.571]) add(m.iron, at(box(0.03, 0.62, 0.05), bx0 - 1.28, by, 0, a + 0.5, 0, 0), steel);
  add(m.iron, box(0.9, 0.5, 1.4, bx0 - 0.5, 1.45, 0), black);
  // chimney, domes, whistle, lamp
  const chx = bx0 - 0.5;
  add(m.iron, at(lathe([[0.34, 0], [0.24, 0.14], [0.2, 0.75], [0.3, 0.95], [0.33, 1.05], [0.24, 1.05], [0.22, 0.9]], 24), chx, by + br - 0.05, 0), black);
  add(m.iron, at(new THREE.TorusGeometry(0.31, 0.025, 6, 24), chx, by + br + 0.97, 0, Math.PI / 2), brass);
  for (const [x, rr, h, c] of [[bx0 + 1.7, 0.36, 0.5, green], [bx0 + 3.3, 0.42, 0.62, brass]] as const) add(m.iron, at(lathe([[rr * 1.25, 0], [rr, 0.1], [rr, h * 0.6], [rr * 0.7, h * 0.92], [0, h]], 22), x, by + br - 0.08, 0), c);
  add(m.iron, at(cyl(0.035, 0.035, 0.45, 8), bx1 - 0.5, by + br, 0.3), brass);
  add(m.iron, box(0.34, 0.4, 0.34, bx0 - 1.15, by + br - 0.02, 0), black);
  add(m.plain, at(new THREE.CircleGeometry(0.13, 16), bx0 - 1.33, by + br - 0.02, 0, 0, -Math.PI / 2), '#fff0c0');
  // running boards, rails, pipes
  for (const s of [-1, 1]) {
    add(m.iron, box(5.8, 0.07, 0.42, end - 10.2, 1.58, s * 1.14), black); add(m.iron, box(5.8, 0.09, 0.03, end - 10.2, 1.52, s * 1.36), red);
    add(m.iron, tube([[bx0 - 0.4, 2.55, s * 1.02], [bx1, 2.55, s * 1.02]], 0.022, 6), steel);
    for (let x = bx0; x < bx1; x += 1.25) add(m.iron, box(0.035, 0.035, 0.16, x, 2.55, s * 0.95), steel);
    add(m.iron, tube([[bx1 - 0.3, 3.0, s * 0.62], [bx0 + 2.2, 2.5, s * 0.93], [bx0 + 0.6, 1.75, s * 1.0]], 0.05, 7), '#8a6a48');
    // wheels, cylinder and rods
    const drive = [end - 10.3, end - 8.85, end - 7.4];
    for (const x of drive) { wheel(add, m, x, s * 0.82, 0.68, red, 12); add(m.iron, rbox(0.34, 0.2, 0.07, 0.09, 2).translate(x + 0.1, RAIL + 0.55, s * 0.9), black); add(m.iron, at(cyl(0.06, 0.06, 0.14, 10), x, RAIL + 0.48, s * 0.93, Math.PI / 2), steel); }
    for (const x of [end - 12.6, end - 11.75]) wheel(add, m, x, s * 0.8, 0.38, red, 8);
    add(m.iron, at(cyl(0.34, 0.34, 0.95, 18), end - 11.35, RAIL + 0.62, s * 1.04, 0, 0, Math.PI / 2), black);
    for (const e of [0, -0.95]) add(m.iron, at(cyl(0.36, 0.36, 0.06, 18), end - 11.35 + e + 0.03, RAIL + 0.62, s * 1.04, 0, 0, Math.PI / 2), brass);
    add(m.iron, box(3.3, 0.09, 0.05, drive[1] + 0.05, RAIL + 0.48, s * 0.99), steel);
    add(m.iron, at(box(2.2, 0.08, 0.05), end - 10.0, RAIL + 0.58, s * 1.07, 0, 0, -0.07), steel);
    add(m.iron, box(0.9, 0.05, 0.05, end - 11.0, RAIL + 0.66, s * 1.08), steel);
  }
  // buffer beam and the pilot
  const fx = end - 13.25;
  add(m.iron, box(0.24, 0.32, 2.7, fx, 1.1, 0), red);
  for (const z of [-0.85, 0.85]) add(m.iron, at(cyl(0.19, 0.19, 0.05, 16), fx - 0.28, 1.1, z, 0, 0, Math.PI / 2), steel);
  for (let i = -5; i <= 5; i++) add(m.iron, tube([[fx - 0.05, 0.95, i * 0.21], [fx - 0.62, 0.45, i * 0.25]], 0.03, 5), red);
  add(m.iron, tube([[fx - 0.62, 0.45, -1.28], [fx - 0.74, 0.45, 0], [fx - 0.62, 0.45, 1.28]], 0.045, 6), black);
  return [chx, by + br + 1.05, 0];
}
