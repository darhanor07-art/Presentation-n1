// THE LOOKOUT CABIN. REAL SIZES (m): floor 3.6 x 3.0 at y 0 (x -1.8..1.8, z -1.6..1.4), 9 m above the ground on four splayed logs;
// posts 0.14, beams 0.12, boards 0.18; gable roof, eaves y 2.42, ridge y 3.25 along x; table top 0.78; stool 0.45; mug 0.1; lantern 0.24.
// PARTS: plank floor, joists, legs with cross braces, ladder, posts, beams, knee braces, railings (open front), back wall of boards with a
// window, roof of shingles with rafters and moss, table, stool, blanket, hanging lantern with a living flame, mug and steam, map, notebook,
// pencil, pine cones, binoculars on a hook, wall map, boots, firewood, rope coils, a swinging rope, pennant, a spruce bough at the lens.
import * as THREE from 'three';
import { at, box, cyl, group, hash, lathe, mesh, merge, rbox, rng, tube } from '../lib/geo';
import { canvasTex, chrome, fabric, glow, leather, mat, soft, wood } from '../lib/tex';
import { clock, cyc, gust, saw, TAU } from '../lib/loop';
import type { State, V3 } from '../types';
import { Bin, V, log, type G } from './tower_kit';

export const LANTERN: V3 = [1.36, 1.74, -0.12];

export function cabin(): { root: THREE.Group; update: (s: State) => number } {
  const root = new THREE.Group(), bin = new Bin(), R = rng(17);
  const timber = wood('tw_timber', '#8a5a38', { rough: 0.7, bumpScale: 2.2 }); timber.vertexColors = true;
  const boards = wood('tw_boards', '#9a663c', { rough: 0.68, bumpScale: 1.8 }); boards.vertexColors = true;
  const boardsUp = wood('tw_boardsUp', '#8d5c3a', { rough: 0.72, bumpScale: 1.8, rot: Math.PI / 2 }); boardsUp.vertexColors = true;
  const paintM = mat('tw_paint', { vc: true, rough: 0.75 });
  const shingleM = wood('tw_shingle', '#6a4a44', { rough: 0.85, bumpScale: 2, rot: Math.PI / 2, scale: 0.6, side: THREE.DoubleSide }); shingleM.vertexColors = true;
  const ropeM = mat('tw_rope', { map: canvasTex('tw_ropeT', 128, 64, g => { g.fillStyle = '#b89464'; g.fillRect(0, 0, 128, 64); g.lineWidth = 7; g.strokeStyle = '#7c5a38'; for (let x = -64; x < 192; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 64); g.stroke(); } }, { repeat: [14, 6] }), rough: 0.95 });
  const iron = mat('tw_iron', { color: '#2c2830', rough: 0.45, metal: 0.6 });
  const brass = chrome('tw_brass', { color: '#e2b060', rough: 0.3 });
  const tint = (i: number) => { const k = 0.84 + 0.3 * hash(i, 3); return `#${new THREE.Color(k, k * 0.99, k * 0.97).getHexString()}`; };
  const L = (a: V3, b: V3, r: number, seed: number, m: THREE.Material = timber, rough = 0.09) => bin.add(m, log(a, b, r, seed, rough), tint(seed));
  const moss = (x: number, y: number, z: number, s: number, seed: number) => {
    for (let i = 0; i < 6; i++) {
      const g = new THREE.IcosahedronGeometry(s * (0.4 + 0.6 * hash(i, seed)), 1); g.scale(1.3, 0.42, 1);
      bin.add(paintM, g.translate(x + (hash(i, seed + 1) - 0.5) * s * 3, y, z + (hash(i, seed + 2) - 0.5) * s * 1.4), ['#4a7a3a', '#628a3c', '#3a6436'][i % 3]);
    }
  };

  // ------------------------------------------------------------ floor and the frame under it
  for (let i = 0; i < 20; i++) {
    const x = -1.8 + 0.09 + i * 0.18, a = -1.6, b = 1.4, cut = -1.6 + 3 * (0.25 + 0.5 * hash(i, 9));
    for (const [z0, z1, k] of [[a, cut, 0], [cut, b, 1]]) bin.add(boards, rbox(0.172, 0.05, z1 - z0 - 0.006, 0.008, 1).translate(x, -0.025, (z0 + z1) / 2), tint(i * 2 + k));
    for (const z of [z0n(cut), 1.33, -1.53]) bin.add(paintM, cyl(0.008, 0.008, 0.002, 6).translate(x, 0.0005, z), '#2a1c20');
  }
  function z0n(c: number) { return c + 0.05; }
  for (const z of [-1.6, -0.1, 1.4]) L([-1.95, -0.14, z], [1.95, -0.14, z], 0.09, 11 + z * 3);
  for (const x of [-1.8, 0, 1.8]) L([x, -0.24, -1.75], [x, -0.24, 1.55], 0.085, 21 + x * 3);
  const foot = (sx: number, sz: number, y: number): V3 => { const u = -y / 9; return [sx * (1.68 + 1.0 * u), y, (sz > 0 ? 1.28 : -1.48) + sz * 0.95 * u]; };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { L(foot(sx, sz, -9.1), foot(sx, sz, -0.2), 0.13, 30 + sx + sz * 3); bin.add(paintM, cyl(0.2, 0.17, 0.3, 9).translate(...foot(sx, sz, -9.05)), '#54505c'); }
  for (const [y0, y1] of [[-8.6, -5.8], [-5.8, -3.1], [-3.1, -0.4]]) {
    for (const sz of [-1, 1]) { L(foot(-1, sz, y0), foot(1, sz, y1), 0.055, 40 + y0); L(foot(1, sz, y0), foot(-1, sz, y1), 0.055, 41 + y0); L(foot(-1, sz, y1), foot(1, sz, y1), 0.065, 42 + y0); }
    for (const sx of [-1, 1]) { L(foot(sx, -1, y0), foot(sx, 1, y1), 0.055, 43 + y0); L(foot(sx, -1, y1), foot(sx, 1, y1), 0.065, 44 + y0); }
  }
  // the ladder up the right side
  { const a: V3 = [3.1, -9, 0.9], b: V3 = [1.98, 0.5, 0.9];
    for (const dz of [-0.24, 0.24]) L([a[0], a[1], a[2] + dz], [b[0], b[1], b[2] + dz], 0.04, 50 + dz);
    for (let i = 1; i < 31; i++) { const u = i / 32, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; L([x, y, 0.64], [x, y, 1.16], 0.022, 52 + i); } }

  // ------------------------------------------------------------ posts, beams, braces
  for (const [x, z] of [[-1.8, -1.6], [1.8, -1.6], [-1.8, 1.4], [1.8, 1.4], [0.06, -1.6]]) { L([x, -0.1, z], [x, 2.4, z], x === 0.06 ? 0.06 : 0.08, 60 + x * 5 + z); }
  L([-2.0, 2.33, -1.6], [2.0, 2.33, -1.6], 0.072, 70); L([-2.0, 2.36, 1.4], [2.0, 2.36, 1.4], 0.075, 71);
  for (const x of [-1.8, 1.8]) L([x, 2.3, -1.75], [x, 2.3, 1.55], 0.065, 72 + x);
  for (const [x, z, s] of [[-1.8, -1.6, 1], [0.06, -1.6, -1], [0.06, -1.6, 1], [1.8, -1.6, -1], [-1.8, 1.4, 1], [1.8, 1.4, -1]]) L([x, 1.9, z], [x + s * 0.42, 2.3, z], 0.035, 75 + x + s);
  for (const [x, z] of [[-1.8, -1.6], [0.06, -1.6], [-1.8, 1.4], [1.8, -1.6]]) for (const y of [0.97, 2.22]) for (let i = 0; i < 4; i++) bin.add(ropeM, new THREE.TorusGeometry(x === 0.06 ? 0.064 : 0.085, 0.011, 6, 14).rotateX(Math.PI / 2).translate(x, y - i * 0.022, z));

  // ------------------------------------------------------------ railings
  const rail = (a: V3, b: V3, seed: number, cross = true) => {
    const at3 = (u: number, y: number): V3 => [a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.85));
    L(at3(-0.03, 0.93), at3(1.03, 0.93), 0.05, seed); L(at3(0, 0.16), at3(1, 0.16), 0.032, seed + 1);
    for (let i = 0; i <= n; i++) L(at3(i / n, 0), at3(i / n, 0.92), 0.036, seed + 2 + i);
    if (cross) for (let i = 0; i < n; i++) { L(at3(i / n, 0.18), at3((i + 1) / n, 0.88), 0.019, seed + 20 + i); L(at3(i / n, 0.88), at3((i + 1) / n, 0.18), 0.019, seed + 30 + i); }
  };
  rail([-1.8, 0, -1.6], [0.06, 0, -1.6], 100);
  rail([-1.8, 0, -1.6], [-1.8, 0, 1.4], 140);
  rail([1.8, 0, -1.6], [1.8, 0, 1.4], 180);
  rail([-1.8, 0, 1.4], [-1.02, 0, 1.4], 220); rail([1.48, 0, 1.4], [1.8, 0, 1.4], 260, false);

  // ------------------------------------------------------------ the back wall on the right, with a window
  const W = { x0: 0.3, x1: 0.82, y0: 1.36, y1: 1.94 };
  for (let i = 0; i < 10; i++) {
    const x0 = 0.1 + i * 0.165, x1 = x0 + 0.158, top = 2.27;
    const piece = (a: number, b: number, y0: number, y1: number) => { if (b - a > 0.01) bin.add(boardsUp, rbox(b - a, y1 - y0, 0.045, 0.008, 1).translate((a + b) / 2, (y0 + y1) / 2, -1.6 + (hash(i, 13) - 0.5) * 0.008), tint(i + 40)); };
    const lo = Math.max(x0, W.x0), hi = Math.min(x1, W.x1);
    if (hi > lo) { piece(x0, x1, 0, W.y0); piece(x0, x1, W.y1, top); piece(x0, lo, W.y0, W.y1); piece(hi, x1, W.y0, W.y1); }
    else piece(x0, x1, 0, top);
  }
  for (const y of [W.y0 - 0.025, W.y1 + 0.025]) bin.add(timber, rbox(W.x1 - W.x0 + 0.14, 0.05, 0.09, 0.012).translate((W.x0 + W.x1) / 2, y, -1.585), '#d8c0a8');
  for (const x of [W.x0 - 0.022, W.x1 + 0.022]) bin.add(timber, rbox(0.045, W.y1 - W.y0, 0.075, 0.01).translate(x, (W.y0 + W.y1) / 2, -1.585), '#d0b498');
  bin.add(timber, box(0.022, W.y1 - W.y0, 0.028, (W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, -1.6), '#c8a890');
  bin.add(timber, box(W.x1 - W.x0, 0.022, 0.028, (W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, -1.6), '#c8a890');
  for (const y of [0.42, 2.1]) L([0.08, y, -1.55], [1.78, y, -1.55], 0.032, 300 + y);
  // a shelf with jars
  bin.add(boards, rbox(0.55, 0.035, 0.17, 0.008).translate(1.45, 1.92, -1.49), '#e0c8b0');
  for (const [x, r, h, col] of [[1.27, 0.05, 0.13, '#5a8a90'], [1.42, 0.038, 0.17, '#a8683a'], [1.56, 0.055, 0.1, '#8a3a3a']] as [number, number, number, string][]) {
    bin.add(paintM, lathe([[0, 0], [r, 0], [r * 1.05, h * 0.75], [r * 0.6, h * 0.9], [r * 0.6, h], [0, h]], 14).translate(x, 1.938, -1.49), col);
  }

  // ------------------------------------------------------------ roof: shingles on boards and rafters
  const RY = 3.27, EY = 2.43, RZ = -0.1;
  for (const [ez, sgn] of [[1.75, 1], [-1.95, -1]] as [number, number][]) {
    const dz = ez - RZ, len = Math.hypot(dz, RY - EY), ang = Math.atan2(RY - EY, Math.abs(dz));
    const P = (u: number, lift: number): [number, number] => [RY - (RY - EY) * u + lift * Math.cos(ang), RZ + dz * u + lift * Math.sin(ang) * sgn];
    // under-boards, seen from inside
    for (let i = 0; i < 12; i++) { const [y, z] = P((i + 0.5) / 12, 0); bin.add(boards, at(box(4.15, 0.022, len / 12 - 0.008), 0, 0, 0, sgn * ang, 0, 0).translate(0, y, z), tint(i + 70)); }
    for (const x of [-1.95, -0.95, 0.06, 1.0, 1.95]) { const [y0, z0] = P(0.02, -0.06), [y1, z1] = P(1.02, -0.06); L([x, y0, z0], [x, y1, z1], 0.045, 310 + x * 3 + sgn); }
    const rows = 11;
    for (let j = 0; j < rows; j++) for (let x = -2.12, i = 0; x < 2.1; i++) {
      const w = 0.13 + 0.09 * hash(i * 3 + j, 21 + sgn), u = 1.02 - (j + 0.5) / rows, [y, z] = P(u, 0.035 + 0.008 * hash(i, j));
      bin.add(shingleM, at(box(Math.min(w, 2.12 - x) - 0.008, 0.016, len / rows * 1.5), 0, 0, 0, sgn * (ang - 0.075), 0, 0).translate(x + w / 2, y, z), ['#c8b8c0', '#a898a8', '#e0c8b8', '#8a7e94'][(i * 7 + j * 3) % 4]);
      x += w;
    }
    for (let i = 0; i < 9; i++) { const [y, z] = P(0.45 + 0.55 * hash(i, 31 + sgn), 0.07); moss(-1.9 + 3.8 * hash(i, 33 + sgn), y, z, 0.05, 90 + i * sgn); }
  }
  L([-2.2, RY + 0.06, RZ], [2.2, RY + 0.06, RZ], 0.07, 330);
  for (const x of [-1.8, 1.8]) { L([x, 2.3, RZ], [x, RY, RZ], 0.05, 331 + x);
    // gable boards
    for (let i = -5; i <= 5; i++) { const z = RZ + i * 0.19, h = Math.max(0.05, (RY - EY) * (1 - Math.abs(z - RZ) / 1.85) + 0.08); bin.add(boardsUp, box(0.03, h, 0.182, x, 2.36 + h / 2, z), tint(i + 90)); } }
  moss(-1.8, 2.42, 1.4, 0.04, 7); moss(0.3, 2.4, -1.6, 0.035, 8); moss(-1.2, 0.985, -1.6, 0.022, 9);

  // ------------------------------------------------------------ the table and what lies on it
  const T = 0.78;
  for (let i = 0; i < 4; i++) bin.add(boards, rbox(1.08, 0.045, 0.165, 0.008).translate(0.97, T - 0.0225, -0.69 + i * 0.172), ['#fff2e4', '#e8d8cc', '#fff8ee', '#ead6c4'][i]);
  for (const x of [0.5, 1.44]) for (const z of [-0.68, -0.18]) L([x, 0, z], [x, T - 0.04, z], 0.036, 340 + x * 9 + z);
  for (const z of [-0.68, -0.18]) bin.add(timber, box(0.94, 0.07, 0.025, 0.97, T - 0.08, z), '#e8d0b8');
  for (const x of [0.5, 1.44]) bin.add(timber, box(0.025, 0.07, 0.5, x, T - 0.08, -0.43), '#e8d0b8');
  L([0.52, 0.2, -0.43], [1.42, 0.2, -0.43], 0.022, 345);
  // the map, unrolled, hanging a little over the front edge
  const mapT = (key: string) => canvasTex(key, 512, 384, (g, rnd) => {
    g.fillStyle = '#e8d6a8'; g.fillRect(0, 0, 512, 384);
    for (let k = 0; k < 7; k++) { const cx = 60 + rnd() * 400, cy = 50 + rnd() * 290; for (let j = 1; j < 6; j++) { g.strokeStyle = 'rgba(150,104,60,0.65)'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a <= 6.4; a += 0.3) { const r = j * 14 * (1 + 0.22 * Math.sin(a * 3 + k)); g.lineTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r); } g.stroke(); } }
    g.strokeStyle = '#4a86a0'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 90); g.bezierCurveTo(180, 40, 240, 300, 512, 260); g.stroke();
    for (let i = 0; i < 80; i++) { const x = rnd() * 512, y = rnd() * 384; g.fillStyle = 'rgba(60,110,70,0.6)'; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 5, y + 4); g.lineTo(x - 5, y + 4); g.fill(); }
    g.strokeStyle = '#b8402c'; g.setLineDash([10, 8]); g.lineWidth = 4; g.beginPath(); g.moveTo(90, 320); g.lineTo(200, 210); g.lineTo(330, 180); g.lineTo(420, 90); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(90,60,40,0.4)'; g.lineWidth = 2; for (const x of [170, 340]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); } g.beginPath(); g.moveTo(0, 192); g.lineTo(512, 192); g.stroke();
  });
  const paper = mat('tw_map', { map: mapT('tw_mapT'), rough: 0.85, side: THREE.DoubleSide });
  { const g = new THREE.PlaneGeometry(0.34, 0.3, 12, 12); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) - 0.19; p.setY(i, z > -0.1 ? -((z + 0.1) ** 2) * 14 : 0.003 * Math.sin(p.getX(i) * 30)); p.setZ(i, z > -0.1 ? -0.1 + (z + 0.1) * 0.6 : z); }
    g.computeVertexNormals(); g.rotateY(0.16); bin.add(paper, g.translate(0.66, T + 0.004, -0.02)); }
  // notebook and pencil
  bin.add(paintM, rbox(0.17, 0.022, 0.22, 0.006).rotateY(-0.35).translate(1.14, T + 0.011, -0.2), '#35607a');
  bin.add(paintM, rbox(0.158, 0.012, 0.208, 0.003).rotateY(-0.35).translate(1.14, T + 0.026, -0.2), '#f4ead0');
  for (let i = 0; i < 6; i++) bin.add(paintM, box(0.11, 0.0008, 0.002, 0, 0, -0.07 + i * 0.028).rotateY(-0.35).translate(1.14, T + 0.0325, -0.2), '#8a94b8');
  bin.add(paintM, at(cyl(0.006, 0.006, 0.17, 6), 0, 0, 0, 0, 0, Math.PI / 2).rotateY(0.6).translate(1.25, T + 0.038, -0.17), '#e8a030');
  // the mug
  const MUG: V3 = [1.36, T, -0.31];
  bin.add(paintM, lathe([[0, 0], [0.042, 0], [0.047, 0.01], [0.047, 0.1], [0.043, 0.104], [0.04, 0.1], [0.04, 0.02], [0, 0.02]], 24).translate(...MUG), '#3a86a0');
  bin.add(paintM, new THREE.TorusGeometry(0.028, 0.008, 8, 16, Math.PI).rotateZ(-Math.PI / 2).translate(MUG[0] + 0.046, T + 0.055, MUG[2]), '#3a86a0');
  bin.add(paintM, cyl(0.04, 0.04, 0.002, 20).translate(MUG[0], T + 0.088, MUG[2]), '#4a2410');
  bin.add(paintM, new THREE.TorusGeometry(0.047, 0.003, 5, 24).rotateX(Math.PI / 2).translate(MUG[0], T + 0.07, MUG[2]), '#f0e4cc');
  // pine cones
  const cone = (x: number, y: number, z: number, s: number, lie: number) => {
    const parts: G[] = [];
    for (let j = 0; j < 7; j++) for (let k = 0; k < 7; k++) {
      const a = (k + (j % 2) * 0.5) / 7 * TAU, r = s * 0.42 * Math.sin((j + 1.2) / 8.6 * Math.PI);
      const g = new THREE.ConeGeometry(s * 0.15, s * 0.3, 4); g.rotateZ(-1.25); g.translate(r, j * s * 0.15, 0); g.rotateY(a); parts.push(g.toNonIndexed());
    }
    for (const g of parts) bin.add(paintM, at(g, x, y + s * 0.4 * lie, z, 0, x * 9, lie * 1.4), '#8a5634', 0.8 + 0.4 * R());
  };
  cone(0.55, T, -0.62, 0.075, 1); cone(0.63, T, -0.55, 0.06, 0); cone(1.45, T, -0.62, 0.065, 1); cone(-1.52, 0, 0.62, 0.08, 1); cone(-1.38, 0, 0.7, 0.07, 0); cone(1.68, 0.978, 0.72, 0.07, 1);
  // stool with a folded blanket
  const plaidT = canvasTex('tw_plaid', 256, 256, g => {
    g.fillStyle = '#a8443a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 64) { g.fillStyle = 'rgba(40,60,90,0.6)'; g.fillRect(i, 0, 24, 256); g.fillRect(0, i, 256, 24); g.fillStyle = 'rgba(240,200,130,0.85)'; g.fillRect(i + 40, 0, 4, 256); g.fillRect(0, i + 40, 256, 4); }
  }, { repeat: [2, 2] });
  const plaid = mat('tw_plaidm', { map: plaidT, rough: 0.95, side: THREE.DoubleSide });
  for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) L([1.5 + dx * 1.2, 0, 0.34 + dz * 1.2], [1.5 + dx, 0.43, 0.34 + dz], 0.025, 360 + dx * 20 + dz);
  bin.add(boards, cyl(0.2, 0.2, 0.045, 20).translate(1.5, 0.42, 0.34), '#e8d4c0');
  bin.add(plaid, rbox(0.33, 0.055, 0.3, 0.025).rotateY(0.3).translate(1.5, 0.492, 0.34)); bin.add(plaid, rbox(0.31, 0.05, 0.26, 0.022).rotateY(0.22).translate(1.49, 0.54, 0.33));
  for (let i = 0; i < 14; i++) bin.add(paintM, at(cyl(0.004, 0.002, 0.07, 4), 1.36 + i * 0.019, 0.42, 0.51 - i * 0.004, 0.25, 0, 0), i % 3 ? '#c86a4a' : '#e8c890');
  // binoculars on a hook
  { const bx = 1.6, by = 1.28, bz = -1.5;
    bin.add(iron, at(cyl(0.008, 0.008, 0.08, 8), bx, by + 0.27, bz - 0.06, Math.PI / 2, 0, 0));
    bin.add(paintM, tube([[bx - 0.075, by + 0.07, bz], [bx - 0.04, by + 0.2, bz], [bx, by + 0.27, bz], [bx + 0.04, by + 0.2, bz], [bx + 0.075, by + 0.07, bz]], 0.006, 6), '#4a2a20');
    for (const s of [-1, 1]) {
      bin.add(paintM, cyl(0.048, 0.034, 0.12, 16).translate(bx + s * 0.055, by - 0.07, bz), '#24222c');
      bin.add(brass, new THREE.TorusGeometry(0.046, 0.006, 6, 20).rotateX(Math.PI / 2).translate(bx + s * 0.055, by - 0.066, bz));
      bin.add(paintM, cyl(0.022, 0.026, 0.045, 12).translate(bx + s * 0.055, by + 0.05, bz), '#3a3844');
    }
    bin.add(brass, box(0.05, 0.016, 0.016, bx, by + 0.03, bz)); }
  // a map and two postcards pinned to the wall
  { const m = mat('tw_wallmap', { map: mapT('tw_mapW'), rough: 0.9 });
    bin.add(m, at(new THREE.PlaneGeometry(0.46, 0.34), 1.17, 1.46, -1.57, 0, 0, -0.035));
    for (const [x, y] of [[0.96, 1.61], [1.37, 1.6]]) bin.add(brass, new THREE.SphereGeometry(0.012, 8, 6).translate(x, y, -1.565)); }
  // spare boots
  for (const [x, z, a] of [[-1.52, -1.28, 0.3], [-1.3, -1.3, -0.15]]) {
    bin.add(paintM, rbox(0.12, 0.09, 0.27, 0.042).rotateY(a).translate(x + Math.sin(a) * 0.05, 0.055, z + 0.05), '#7a4a2c');
    bin.add(paintM, cyl(0.06, 0.065, 0.2, 14).translate(x, 0.06, z - 0.03), '#8a5430');
    bin.add(paintM, rbox(0.13, 0.028, 0.29, 0.012).rotateY(a).translate(x + Math.sin(a) * 0.05, 0.014, z + 0.05), '#2a1c1c');
    bin.add(paintM, new THREE.TorusGeometry(0.058, 0.013, 6, 16).rotateX(Math.PI / 2).translate(x, 0.26, z - 0.03), '#d8b080');
  }
  // firewood
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j % 2); i++) {
    const x = 1.16 + i * 0.14 + (j % 2) * 0.07, y = 0.07 + j * 0.115, r = 0.06 + 0.012 * hash(i, j);
    bin.add(timber, log([x, y, -1.47], [x, y, -1.14 + 0.05 * hash(j, i)], r, i * 7 + j, 0.12, 8), '#b89880');
    for (const [k, col] of [[0.82, '#e8b87a'], [0.45, '#c8905a'], [0.16, '#8a5a38']] as [number, string][]) bin.add(paintM, new THREE.CircleGeometry(r * k, 10).translate(x, y, -1.138 + 0.05 * hash(j, i) + (1 - k) * 0.004), col);
  }
  // rope coils on the left post and rail
  for (let i = 0; i < 6; i++) bin.add(ropeM, at(new THREE.TorusGeometry(0.15 + 0.012 * hash(i, 5), 0.013, 6, 28), -1.72 + i * 0.006, 0.78 - i * 0.004, -1.5 + i * 0.012, 0, 0.5, i * 0.05));
  // the arm the lantern hangs from
  L([1.36, 2.07, -1.58], [1.36, 2.07, -0.02], 0.032, 370); L([1.36, 1.68, -1.57], [1.36, 2.04, -1.1], 0.022, 371);

  bin.flush(root);

  // ------------------------------------------------------------ the lantern, swinging very little
  const lantern = new THREE.Group(); lantern.position.set(LANTERN[0], 2.04, LANTERN[2]);
  const ly = LANTERN[1] - 2.04;
  const lbin = new Bin(), lm = (g: G, m: THREE.Material) => { lbin.add(m, g); lbin.shadow(m, false); };
  const tin = mat('tw_tin', { color: '#8a3a30', rough: 0.4, metal: 0.5 });
  for (let i = 0; i < 4; i++) lm(new THREE.TorusGeometry(0.016, 0.0035, 5, 12).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, -0.02 - i * 0.027, 0), iron);
  lm(merge([new THREE.TorusGeometry(0.04, 0.005, 6, 20, Math.PI).translate(0, ly + 0.11, 0)]), iron);
  lm(lathe([[0.075, 0.075], [0.04, 0.11], [0.02, 0.115], [0.022, 0.13], [0, 0.132]], 20).translate(0, ly, 0), tin);
  lm(lathe([[0, -0.115], [0.07, -0.112], [0.074, -0.085], [0.052, -0.072], [0.052, -0.062]], 20).translate(0, ly, 0), tin);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; lm(tube([[Math.cos(a) * 0.052, ly - 0.065, Math.sin(a) * 0.052], [Math.cos(a) * 0.066, ly + 0.005, Math.sin(a) * 0.066], [Math.cos(a) * 0.052, ly + 0.078, Math.sin(a) * 0.052]], 0.0033, 5), iron); }
  lbin.flush(lantern);
  const globe = new THREE.Mesh(lathe([[0.042, -0.064], [0.062, -0.02], [0.062, 0.02], [0.044, 0.075]], 20).translate(0, ly, 0), new THREE.MeshBasicMaterial({ color: '#ffb860', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  lantern.add(globe);
  const flame = new THREE.Group(); flame.position.set(0, ly - 0.035, 0);
  const fl1 = mesh(lathe([[0, -0.012], [0.015, 0.004], [0.012, 0.028], [0, 0.072]], 12), glow('tw_flame', '#ffa838', 2.6), { cast: false, receive: false });
  const fl2 = mesh(lathe([[0, -0.006], [0.008, 0.008], [0, 0.04]], 10), glow('tw_flameIn', '#fff0c0', 3), { cast: false, receive: false });
  fl2.position.z = 0.008; flame.add(fl1, fl2); lantern.add(flame);
  const halo = new THREE.Sprite(soft('tw_halo', '#ff9c3c', 0.42, true)); halo.position.set(0, ly, 0.03); halo.scale.set(0.75, 0.75, 1); lantern.add(halo);
  // seen from very far the cabin is one warm spark
  const spark = new THREE.Sprite(soft('tw_spark', '#ffb050', 0, true)); spark.material.fog = false; spark.material.depthTest = false; spark.renderOrder = 5; spark.position.set(0.5, 1.3, 0.6); spark.scale.set(2.6, 2.6, 1); root.add(spark);
  const aura = new THREE.Sprite(soft('tw_aura', '#ff9030', 0, true)); aura.material.fog = false; aura.material.depthTest = false; aura.renderOrder = 5; aura.position.set(0.5, 1.3, 0.6); aura.scale.set(11, 9, 1); root.add(aura);
  root.add(lantern);

  // ------------------------------------------------------------ what moves: steam, a hanging rope, a pennant, the bough at the lens
  const steam = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(soft('tw_steam' + i, '#f4e8e8', 0, false)); root.add(s); return s; });
  const hang = new THREE.Group(); hang.position.set(-1.38, 2.27, -1.55);
  hang.add(mesh(merge([tube([[0, 0, 0], [0.006, -0.25, 0], [0, -0.52, 0]], 0.011, 6), new THREE.SphereGeometry(0.026, 10, 8).translate(0, -0.53, 0), ...Array.from({ length: 9 }, (_, i) => at(cyl(0.008, 0.002, 0.12, 4), (i - 4) * 0.004, -0.66, 0, 0, 0, (i - 4) * 0.07))]), ropeM));
  root.add(hang);
  // a little wooden bird mobile on a second cord
  const chime = new THREE.Group(); chime.position.set(-0.3, 2.27, -1.52);
  chime.add(mesh(merge([tube([[0, 0, 0], [0, -0.16, 0]], 0.003, 4), new THREE.TorusGeometry(0.06, 0.006, 6, 20).rotateX(Math.PI / 2).translate(0, -0.16, 0),
    ...[0, 1, 2, 3].map(i => cyl(0.008, 0.008, 0.11 + i * 0.015, 8).translate(Math.cos(i / 4 * TAU) * 0.05, -0.31 - i * 0.012, Math.sin(i / 4 * TAU) * 0.05))]), brass));
  root.add(chime);
  L2(root, timber, log([-2.15, 3.3, RZ], [-2.15, 4.15, RZ], 0.028, 5, 0.05, 7));
  const penG = new THREE.PlaneGeometry(0.75, 0.3, 14, 3); penG.translate(0.375, 0, 0);
  { const p = penG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - p.getX(i) / 0.8)); }
  const pen = mesh(penG, mat('tw_pennant', { color: '#e0503a', rough: 0.9, side: THREE.DoubleSide, emissive: '#401008' }), { cast: false }); pen.position.set(-2.13, 3.98, RZ); root.add(pen);
  const penBase = (penG.attributes.position.array as Float32Array).slice();
  // the spruce bough at the lens
  const needleM = mat('tw_bough', { vc: true, rough: 0.85, side: THREE.DoubleSide, emissive: '#123a42' });
  const bough = new THREE.Group(); bough.position.set(-1.22, 1.9, 2.3);
  { const bb = new Bin(), limbs: V3[][] = [[[0, 0, 0], [0.45, -0.1, 0.02], [0.85, -0.21, 0.05], [1.2, -0.38, 0.06]], [[0.45, -0.1, 0.02], [0.68, -0.3, -0.04], [0.83, -0.46, -0.05]], [[0.15, -0.03, 0], [0.34, -0.26, 0.08], [0.45, -0.46, 0.09]]];
    limbs.forEach((l, n) => {
      bb.add(timber, tube(l, 0.01 - n * 0.002, 6), '#9a6a54');
      const c = new THREE.CatmullRomCurve3(l.map(p => V(...p)));
      for (let i = 0; i < 46; i++) {
        const u = i / 46, p = c.getPointAt(u), t = c.getTangentAt(u), side = i % 2 ? 1 : -1, ln = 0.13 * (1 - u * 0.55) + 0.025 * hash(i, n + 3);
        const d = V(t.x * 0.6 - t.y * side * 0.75, t.y * 0.6 + t.x * side * 0.75 - 0.25, (hash(i, n + 5) - 0.5) * 0.9).normalize();
        const tw = new THREE.ConeGeometry(0.008, ln, 4); tw.translate(0, ln / 2, 0); tw.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); tw.translate(p.x, p.y, p.z);
        bb.add(needleM, tw, ['#1f5a54', '#2c7062', '#174a50', '#2a6450'][(i + n) % 4]);
        for (let k = 1; k < 5; k++) for (const s of [-1, 1]) {
          const q = p.clone().addScaledVector(d, ln * k / 5), e = V(d.x * 0.6 - d.y * s * 0.8, d.y * 0.6 + d.x * s * 0.8, d.z * 0.5).normalize(), nd = new THREE.ConeGeometry(0.0042, 0.05, 3);
          nd.translate(0, 0.025, 0); nd.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), e)); nd.translate(q.x, q.y, q.z);
          bb.add(needleM, nd, ['#2c6e60', '#3a8470', '#1f5650'][(i + k) % 3]);
        }
      }
    });
    bb.flush(bough); bough.children.forEach(o => { (o as THREE.Mesh).castShadow = false; }); }
  root.add(bough);

  return {
    root,
    update(s: State) {
      const c = clock(s), lamp = s.lamp ?? 1;
      const live = 1 + 0.07 * cyc(c, 0.67, 0.1) + 0.05 * cyc(c, 0.31, 0.6) + 0.03 * cyc(c, 0.21, 0.35);
      flame.scale.set(1 + 0.08 * cyc(c, 0.4, 0.2), live * (1 + 0.09 * cyc(c, 0.57)), 1); flame.rotation.z = 0.1 * cyc(c, 1.3, 0.2) + 0.05 * cyc(c, 0.36);
      flame.visible = lamp > 0.05;
      halo.material.opacity = 0.42 * lamp * live;
      lantern.rotation.z = 0.02 * cyc(c, 2, 0.1); lantern.rotation.x = 0.012 * cyc(c, 4, 0.4);
      // the spark only counts when the lens is far off: the slide asks for it
      spark.material.opacity = (s.spark ?? 0) * lamp * (0.8 + 0.2 * cyc(c, 1.3, 0.5)); spark.visible = spark.material.opacity > 0.01;
      aura.material.opacity = 0.34 * spark.material.opacity; aura.visible = spark.visible;
      steam.forEach((sp, i) => {
        const u = saw(c, 2, i / steam.length);
        sp.position.set(MUG[0] + 0.035 * Math.sin(TAU * (u * 1.2 + i * 0.13)) + 0.04 * u * u, T + 0.11 + u * 0.3, MUG[2]);
        sp.scale.setScalar(0.035 + 0.11 * u); sp.material.opacity = 0.34 * Math.sin(Math.PI * u) * (1 - u * 0.4);
      });
      hang.rotation.z = 0.09 * cyc(c, 2, 0.3) + 0.03 * gust(c, 0.2); hang.rotation.x = 0.04 * cyc(c, 4, 0.1);
      chime.rotation.y = 0.5 * cyc(c, 4, 0.2); chime.rotation.z = 0.05 * cyc(c, 2, 0.6);
      bough.position.x = -1.46 - 1.8 * (1 - (s.bough ?? 1));
      bough.visible = (s.bough ?? 1) > 0.02;
      bough.rotation.z = 0.022 * gust(c, 0.5); bough.rotation.y = 0.018 * cyc(c, 2, 0.15);
      const p = penG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = penBase[i * 3]; p.setZ(i, Math.sin(x * 9 - TAU * 6 * c.ph) * 0.09 * x); p.setY(i, penBase[i * 3 + 1] - x * x * 0.16 + Math.sin(x * 7 - TAU * 4 * c.ph + 1) * 0.02 * x); }
      p.needsUpdate = true; penG.computeVertexNormals();
      return live * lamp;
    },
  };
}
function L2(root: THREE.Object3D, m: THREE.MeshStandardMaterial, g: G) {
  const col = new Float32Array(g.attributes.position.count * 3).fill(0.9); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  root.add(mesh(g, m));
}
