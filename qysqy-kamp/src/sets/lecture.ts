// The cottage's living room set up for talks (s07, s08). PLAN.md "lecture".
// Real sizes: room 9 x 7 m (x -4.5..4.5, z -3.3..3.7), ceiling 3.0. Chimney breast 1.9 x 0.45, firebox 1.0 x 0.75, mantel at 1.2. Window 4.3 x 1.7,
// sill 0.8. Chair: seat 0.46 x 0.41 at 0.47, back to 0.93. Armchair 0.86 wide, seat 0.42, back to 0.93. Lectern 1.15 high. Table top 1.7 x 1.0 at 0.75.
// Boxed timber column 0.70 wide x 0.36 deep, floor to ceiling. Parts: honey plank walls, floor (mirror) and ceiling with beams; stone fireplace with
// logs, layered flames, embers, mantel (candles, clock); window with frame, curtains, dusk view, snowy spruces, slow snow; bookshelves; string lights;
// two hanging lamps; plant; framed mountains; armchair + blanket, side table + tea; rugs; 3 x 5 chairs; lectern + gooseneck mic + glass; flip chart.
import * as THREE from 'three';
import type { SetHandle, SetLight, State, V3 } from '../types';
import { box, rbox, cyl, lathe, tube, extrude, plane, at, mesh, group, hash, rng, uvBox } from '../lib/geo';
import { mat, wood, planks, fabric, knit, soft, glow, canvasTex } from '../lib/tex';
import { Bag, beam, vary, countTris } from './turf_bag';
import { stoneTex, flameTex, viewTex, paintingTex, flipTex, programmeTex, rugTex, unlit } from './lecture_paint';

const FIRE_X = -2.6, FRONT = -2.83;                       // the chimney breast's face
const WIN = { x0: -0.95, x1: 3.3, y0: 0.82, y1: 2.52 };

function mats() {
  return {
    floor: planks('lc_floor', '#B06F36', 0.16, { rough: 0.3 }),
    wall: planks('lc_wall', '#C98440', 0.17, { rough: 0.55 }),
    ceil: planks('lc_ceil', '#A8683A', 0.15, { rough: 0.7 }),
    beam: wood('lc_beam', '#8A4A24', { rough: 0.5 }),
    post: wood('lc_post', '#A05C2C', { rough: 0.45, rot: Math.PI / 2 }),
    dark: wood('lc_dark', '#5C2E1C', { rough: 0.35 }),
    chair: wood('lc_chairwood', '#B86E30', { rough: 0.38 }),
    walnut: planks('lc_walnut', '#8E5430', 0.2, { rough: 0.38 }),
    paint: mat('lc_paint', { vc: true, rough: 0.5 }),
    cloth: fabric('lc_cloth', '#ffffff', { vc: true, side: THREE.DoubleSide }),
    brass: mat('lc_brass', { color: '#d9a04a', rough: 0.3, metal: 0.65, emissive: '#3a2000', emi: 0.4 }),
    iron: mat('lc_iron', { color: '#2a1c2c', rough: 0.45, metal: 0.5 }),
    bulb: glow('lc_bulb', '#ffc86a', 3.2),
    wax: mat('lc_wax', { color: '#fff0d4', rough: 0.6, emissive: '#c07830', emi: 0.45 }),
  };
}
type M = ReturnType<typeof mats>;

// ------------------------------------------------------------------ shell
function shell(bag: Bag, m: M) {
  const floor = uvBox(new THREE.PlaneGeometry(9.2, 7.3).rotateX(-Math.PI / 2).translate(0, 0, 0.3));
  bag.add(m.floor, floor, null, false, true);
  bag.add(m.ceil, uvBox(new THREE.PlaneGeometry(9.2, 7.3).rotateX(Math.PI / 2).translate(0, 3.0, 0.3)), null, false, false);
  const Z = -3.36;
  const wall = (x0: number, x1: number, y0: number, y1: number) => bag.add(m.wall, box(x1 - x0, y1 - y0, 0.12, (x0 + x1) / 2, (y0 + y1) / 2, Z), null, false);
  wall(-4.5, WIN.x0, 0, 3); wall(WIN.x1, 4.5, 0, 3); wall(WIN.x0, WIN.x1, 0, WIN.y0); wall(WIN.x0, WIN.x1, WIN.y1, 3);
  for (const s of [-1, 1]) bag.add(m.wall, box(0.12, 3, 7.3, s * 4.56, 1.5, 0.3), null, false);
  // beams, posts, knee braces
  for (const z of [-3.16, -1.9, -0.35, 1.25, 2.85]) bag.add(m.beam, rbox(9.0, 0.19, 0.17, 0.022, 2).translate(0, 2.9, z));
  for (const x of [-4.4, 4.4]) bag.add(m.beam, box(0.18, 0.2, 7.2, x, 2.78, 0.3));
  for (const [x, z] of [[-4.38, -3.2], [4.38, -3.2], [-1.45, -3.24], [3.46, -3.24], [-4.38, -0.35], [4.38, -0.35]]) {
    bag.add(m.post, rbox(0.17, 3, 0.15, 0.02, 2).translate(x, 1.5, z));
    bag.add(m.post, beam([x, 2.32, z + 0.05], [x + (x < 0 ? 0.55 : -0.55), 2.86, z + 0.05], 0.09, 0.09));
  }
  bag.add(m.dark, box(9, 0.12, 0.04, 0, 0.06, -3.28)); for (const s of [-1, 1]) bag.add(m.dark, box(0.04, 0.12, 7, s * 4.48, 0.06, 0.3));
  // side windows on the right wall and a door on the left wall
  const win2 = unlit('lc_sidewin', viewTex(), 0.8);
  for (const z of [-1.6, 1.1]) {
    bag.add(win2, plane(1.1, 1.1).rotateY(-Math.PI / 2).translate(4.49, 1.65, z), null, false, false);
    for (const dz of [-0.56, 0, 0.56]) bag.add(m.dark, box(0.06, 1.18, dz ? 0.08 : 0.04, 4.47, 1.65, z + dz));
    for (const dy of [-0.57, 0, 0.57]) bag.add(m.dark, box(0.08, dy ? 0.08 : 0.04, 1.2, 4.46, 1.65 + dy, z));
  }
}

// ------------------------------------------------------------------ fireplace
function fireplace(bag: Bag, m: M) {
  const stone = new THREE.MeshStandardMaterial({ map: stoneTex(), bumpMap: stoneTex(true), bumpScale: 3, roughness: 0.82, vertexColors: true }); stone.name = 'lc_stone';
  const cols = ['#b79a8c', '#9e8a92', '#c4a58a', '#8d7a86', '#ab8f7c', '#d0b49c'];
  const r = rng(5);
  const course = (x0: number, x1: number, y: number, h: number, zf: number, depth: number, seed: number) => {
    let x = x0;
    while (x < x1 - 0.04) {
      let w = 0.2 + r() * 0.26;
      if (x1 - x - w < 0.14) w = x1 - x;
      const d = depth + r() * 0.035;
      const g = rbox(w - 0.014, h - 0.014, d, 0.035, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getZ(i) > 0 ? Math.sin(p.getX(i) * 23 + seed) * Math.sin(p.getY(i) * 31 + w * 50) * 0.012 : 0));
      g.computeVertexNormals();
      bag.add(stone, g.translate(x + w / 2, y + h / 2, zf - d / 2), cols[(r() * cols.length) | 0]);
      x += w;
    }
  };
  const hs = [0.17, 0.2, 0.16, 0.19, 0.17, 0.16];
  let y = 0.14;
  for (let i = 0; y < 2.99; i++) {
    let h = hs[i % hs.length];
    if (3 - y - h < 0.1) h = 3 - y;
    const upper = y > 1.24;
    const x0 = FIRE_X - (upper ? 0.74 : 0.95), x1 = FIRE_X + (upper ? 0.74 : 0.95);
    if (y < 0.93) { course(x0, FIRE_X - 0.5, y, h, FRONT, 0.4, i); course(FIRE_X + 0.5, x1, y, h, FRONT, 0.4, i + 9); }
    else course(x0, x1, y, h, FRONT, upper ? 0.38 : 0.42, i);
    y += h;
  }
  // firebox: dark brick back and cheeks, arch lintel, hearth
  const soot = mat('lc_soot', { color: '#1c0f14', rough: 0.95 });
  bag.add(soot, box(1.04, 0.82, 0.04, FIRE_X, 0.53, -3.24), null, false);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) bag.add(stone, box(0.15, 0.075, 0.03, FIRE_X - 0.44 + i * 0.165 + (j % 2) * 0.05, 0.2 + j * 0.09, -3.22), vary('#4a2a26', i + j * 7, 0.3), false);
  for (const s of [-1, 1]) bag.add(soot, box(0.04, 0.8, 0.4, FIRE_X + s * 0.52, 0.53, -3.04), null, false);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) / 4, w = 0.125;
    bag.add(stone, at(rbox(w - 0.01, 0.17, 0.12, 0.02, 2), FIRE_X + a * 0.48, 0.985 - a * a * 0.085, FRONT + 0.02, 0, 0, -a * 0.34), i % 2 ? '#d8bea6' : '#c4a890');
  }
  course(FIRE_X - 1.06, FIRE_X + 1.06, 0.0, 0.14, -2.38, 0.55, 41);
  // mantel
  bag.add(m.beam, rbox(2.14, 0.12, 0.3, 0.025, 2).translate(FIRE_X, 1.22, FRONT + 0.08));
  for (const s of [-1, 1]) bag.add(m.beam, rbox(0.11, 0.17, 0.18, 0.03, 2).translate(FIRE_X + s * 0.85, 1.08, FRONT + 0.05));
  // grate and logs
  for (let i = 0; i < 7; i++) bag.add(m.iron, box(0.02, 0.05, 0.28, FIRE_X - 0.3 + i * 0.1, 0.18, -3.02));
  for (const z of [-2.9, -3.14]) bag.add(m.iron, box(0.66, 0.025, 0.025, FIRE_X, 0.205, z));
  for (const s of [-1, 1]) { bag.add(m.iron, box(0.025, 0.25, 0.025, FIRE_X + s * 0.34, 0.27, -2.88)); bag.add(m.brass, at(new THREE.SphereGeometry(0.035, 12, 8), FIRE_X + s * 0.34, 0.41, -2.88)); }
  const bark = wood('lc_bark', '#4a2618', { rough: 0.9, emissive: '#3a0d00', emi: 0.55 });
  const ring = mat('lc_logend', { color: '#e8a860', rough: 0.7, emissive: '#7a2a00', emi: 0.6 });
  const log = (x: number, y2: number, z: number, len: number, rad: number, ry: number, rz: number, bk: THREE.Material, rg: THREE.Material) => {
    const g = new THREE.CylinderGeometry(rad, rad * 1.06, len, 14, 1, true).rotateZ(Math.PI / 2);
    bag.add(bk, at(uvBox(g), x, y2, z, 0, ry, rz));
    for (const s of [-1, 1]) {
      const c = new THREE.CircleGeometry(rad * (s > 0 ? 1 : 1.06), 14).rotateY(s * Math.PI / 2).translate(s * len / 2, 0, 0);
      bag.add(rg, at(c, x, y2, z, 0, ry, rz));
      const t = new THREE.TorusGeometry(rad * 0.55, rad * 0.07, 4, 14).rotateY(Math.PI / 2).translate(s * (len / 2 + 0.002), 0, 0);
      bag.add(bk, at(t, x, y2, z, 0, ry, rz));
    }
  };
  log(FIRE_X - 0.04, 0.27, -3.08, 0.62, 0.065, 0.12, 0.04, bark, ring);
  log(FIRE_X + 0.05, 0.27, -2.95, 0.55, 0.055, -0.3, -0.03, bark, ring);
  log(FIRE_X, 0.37, -3.02, 0.5, 0.05, 0.42, 0.14, bark, ring);
  // the stack of firewood beside the hearth
  const bark2 = wood('lc_bark2', '#7a4a2c', { rough: 0.9 });
  const ring2 = mat('lc_logend2', { color: '#e0b070', rough: 0.75 });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j % 2); i++) log(-1.42 + i * 0.135 + (j % 2) * 0.065, 0.065 + j * 0.115, -2.98 + hash(i, j) * 0.05, 0.36, 0.064, Math.PI / 2 + (hash(j, i) - 0.5) * 0.1, 0, bark2, ring2);
  for (const x of [-1.52, -0.9]) { bag.add(m.iron, box(0.025, 0.56, 0.025, x, 0.28, -2.82)); bag.add(m.iron, box(0.025, 0.025, 0.36, x, 0.012, -2.98)); }
  // poker stand
  bag.add(m.iron, at(cyl(0.11, 0.09, 0.03, 16), -3.72, 0, -2.72)); bag.add(m.iron, at(cyl(0.012, 0.012, 0.72, 8), -3.72, 0, -2.72));
  for (const [dx, h] of [[-0.06, 0.6], [0.06, 0.66], [0.0, 0.55]]) { bag.add(m.iron, at(cyl(0.008, 0.008, h, 6), -3.72 + dx, 0.08, -2.67)); bag.add(m.brass, at(new THREE.SphereGeometry(0.022, 10, 8), -3.72 + dx, 0.08 + h, -2.67)); }
  // mantel dressing: candles, clock, a little spruce, frames
  const flames: V3[] = [];
  const candle = (x: number, y0: number, z: number, h: number, rad = 0.028) => {
    bag.add(m.brass, at(lathe([[0, 0], [rad * 2, 0], [rad * 1.9, 0.012], [rad * 0.7, 0.018], [rad * 1.3, 0.03]], 16), x, y0, z));
    bag.add(m.wax, at(cyl(rad, rad, h, 14), x, y0 + 0.028, z));
    bag.add(m.bulb, at(lathe([[0, 0], [0.008, 0.008], [0.009, 0.018], [0.004, 0.034], [0, 0.046]], 10), x, y0 + h + 0.032, z), null, false);
    flames.push([x, y0 + h + 0.055, z]);
  };
  candle(FIRE_X - 0.9, 1.28, -2.74, 0.19); candle(FIRE_X - 0.78, 1.28, -2.7, 0.11); candle(FIRE_X + 0.84, 1.28, -2.73, 0.16); candle(FIRE_X + 0.95, 1.28, -2.77, 0.24);
  bag.add(m.dark, at(rbox(0.3, 0.2, 0.1, 0.03, 2), FIRE_X, 1.38, -2.78));
  bag.add(m.dark, cyl(0.14, 0.14, 0.1, 24).rotateX(Math.PI / 2).translate(FIRE_X, 1.48, -2.83));
  const face = unlit('lc_clock', canvasTex('lc:clock', 128, 128, g => { g.fillStyle = '#FFF4E0'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#1B1222'; for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.lineWidth = 4; g.beginPath(); g.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.moveTo(40, 48); g.lineTo(64, 64); g.lineTo(84, 26); g.stroke(); }), 0.55);
  bag.add(face, new THREE.CircleGeometry(0.1, 28).translate(FIRE_X, 1.48, -2.775), null, false);
  bag.add(m.brass, new THREE.TorusGeometry(0.108, 0.012, 8, 32).translate(FIRE_X, 1.48, -2.775));
  for (const [x, c] of [[FIRE_X - 0.45, '#1E8C8A'], [FIRE_X + 0.48, '#c8503a']] as [number, string][]) {
    bag.add(m.paint, at(lathe([[0, 0], [0.035, 0], [0.06, 0.05], [0.05, 0.11], [0.022, 0.14], [0.03, 0.17]], 18), x, 1.28, -2.76), c);
    for (let i = 0; i < 9; i++) bag.add(m.paint, tube([[x, 1.43, -2.76], [x + (hash(i, 2) - 0.5) * 0.14, 1.5 + hash(i, 3) * 0.08, -2.76 + (hash(i, 4) - 0.5) * 0.06]], 0.004, 4), '#3a7a4a');
  }
  // picture over the mantel
  picture(bag, m, 0, FIRE_X, 1.95, FRONT + 0.035, 0.78, 0.56, 0);
  return flames;
}
function picture(bag: Bag, m: M, k: number, x: number, y: number, z: number, w: number, h: number, ry: number) {
  const pm = unlit('lc_pic' + k, paintingTex(k), 0.45);
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, y, z); bag.add(mt, g, col, false); };
  put(pm, plane(w - 0.08, h - 0.08).translate(0, 0, 0.012));
  put(m.paint, box(w - 0.06, h - 0.06, 0.012, 0, 0, 0), '#FFF4E0');
  for (const s of [-1, 1]) { put(m.dark, rbox(w + 0.03, 0.05, 0.04, 0.012, 2).translate(0, s * h / 2, 0.012)); put(m.dark, rbox(0.05, h, 0.04, 0.012, 2).translate(s * w / 2, 0, 0.012)); }
}

// ------------------------------------------------------------------ flames, embers: these move
function fire(root: THREE.Group) {
  const g = group(); root.add(g);
  const mats2 = [0, 1, 2].map(k => {
    const fm = new THREE.MeshBasicMaterial({ map: flameTex(k), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    fm.color.setRGB(1.25, 1.15, 1.0); fm.name = 'lc_flame' + k; return fm;
  });
  const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const defs = [[0, -3.08, 0.34, 0.6], [-0.17, -3.0, 0.24, 0.42], [0.18, -3.02, 0.26, 0.46], [-0.06, -2.96, 0.2, 0.34], [0.09, -2.92, 0.18, 0.27], [-0.27, -3.06, 0.16, 0.26], [0.27, -3.08, 0.17, 0.3]];
  const list = defs.map(([x, z, w, h], i) => { const me = new THREE.Mesh(geo, mats2[i % 3]); me.renderOrder = 2; g.add(me); return { me, x, z, w, h, i }; });
  const N = 46, pos = new Float32Array(N * 3);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const em = new THREE.PointsMaterial({ map: (soft('lc:dot', '#ffffff', 1) as THREE.SpriteMaterial).map, color: new THREE.Color('#ff9a30').multiplyScalar(2.2), size: 0.022, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const embers = new THREE.Points(eg, em); embers.frustumCulled = false; g.add(embers);
  const halo = new THREE.Sprite(soft('lc:firehalo', '#ff7a20', 0.34, true)); halo.position.set(FIRE_X, 0.48, -2.82); halo.scale.set(1.5, 1.2, 1); g.add(halo);
  return (t: number) => {
    for (const f of list) {
      const a = Math.sin(t * (7.1 + f.i) + f.i * 2.1), b = Math.sin(t * (11.7 + f.i * 0.7) + f.i);
      f.me.position.set(FIRE_X + f.x + 0.012 * b, 0.22, f.z);
      f.me.scale.set(f.w * (1 + 0.14 * b), f.h * (1 + 0.2 * a + 0.1 * b), 1);
      f.me.rotation.z = 0.08 * a + 0.04 * b - f.x * 0.25;
    }
    for (let i = 0; i < N; i++) {
      const life = (t * (0.45 + hash(i, 1) * 0.6) + hash(i, 2)) % 1;
      const rest = i < 16;
      pos[i * 3] = FIRE_X + (hash(i, 3) - 0.5) * 0.55 + (rest ? 0 : 0.07 * Math.sin(life * 7 + i));
      pos[i * 3 + 1] = rest ? 0.19 + hash(i, 5) * 0.05 : 0.25 + life * life * 0.3 + life * 0.35;
      pos[i * 3 + 2] = -2.94 - hash(i, 4) * 0.2 + (rest ? 0.07 : 0);
    }
    eg.attributes.position.needsUpdate = true;
  };
}

// ------------------------------------------------------------------ window: frame, curtains, the winter outside
function windowWall(root: THREE.Group, bag: Bag, m: M) {
  const { x0, x1, y0, y1 } = WIN, cx = (x0 + x1) / 2, w = x1 - x0, h = y1 - y0;
  const frame = wood('lc_frame', '#7a3e1e', { rough: 0.4 });
  for (const x of [x0, x0 + w / 4, cx, x0 + w * 0.75, x1]) bag.add(frame, rbox(x === x0 || x === x1 ? 0.11 : 0.055, h + 0.08, 0.1, 0.012, 2).translate(x, (y0 + y1) / 2, -3.3));
  for (const [y, t] of [[y0, 0.1], [y1 - 0.45, 0.045], [y1, 0.11]]) bag.add(frame, rbox(w + 0.11, t, 0.11, 0.012, 2).translate(cx, y, -3.3));
  bag.add(m.beam, rbox(w + 0.34, 0.06, 0.26, 0.018, 2).translate(cx, y0 - 0.07, -3.2));
  bag.add(m.paint, rbox(w - 0.12, 0.07, 0.06, 0.03, 2).translate(cx, y0 + 0.07, -3.35), '#eef2ff', false);
  // things on the sill
  for (const [x, c] of [[-0.6, '#c8503a'], [2.75, '#1E8C8A']] as [number, string][]) {
    bag.add(m.paint, at(cyl(0.05, 0.065, 0.1, 16), x, y0 - 0.04, -3.14), c);
    for (let i = 0; i < 14; i++) bag.add(m.paint, at(new THREE.SphereGeometry(0.03, 7, 5), x + (hash(i, 8) - 0.5) * 0.11, y0 + 0.09 + hash(i, 9) * 0.08, -3.14 + (hash(i, 10) - 0.5) * 0.08, 0, 0, 0, [1, 0.6, 1]), vary('#3f8a50', i, 0.25));
  }
  // curtains: heavy folds, tied back
  bag.add(m.iron, cyl(0.022, 0.022, w + 0.9, 10).rotateZ(Math.PI / 2).translate(x1 + 0.45, 2.67, -3.13));
  for (const x of [x0 - 0.45, x1 + 0.45]) bag.add(m.brass, at(new THREE.SphereGeometry(0.05, 12, 8), x, 2.67, -3.13));
  for (const [x, s] of [[x0 - 0.12, -1], [x1 + 0.12, 1]]) {
    const g = new THREE.PlaneGeometry(0.62, 2.62, 48, 30);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.62, y = p.getY(i) + 1.34;
      const tie = Math.exp(-((y - 1.05) ** 2) / 0.09);
      p.setXYZ(i, x + u * 0.62 * (1 - 0.45 * tie) + s * 0.12 * tie, y, -3.14 + Math.sin(u * 38) * (0.045 - 0.02 * tie) + Math.sin(u * 13 + y) * 0.012);
    }
    g.computeVertexNormals();
    bag.add(m.cloth, g, '#b23a3c');
    bag.add(m.cloth, rbox(0.42, 0.07, 0.15, 0.03, 2).translate(x + s * 0.12, 1.05, -3.13), '#E8A33C');
  }
  // outside
  const view = unlit('lc_view', viewTex(), 0.92);
  bag.add(view, plane(9, 4.6).translate(1.2, 1.7, -5.9), null, false, false);
  const snow = mat('lc_outsnow', { color: '#c4ccf6', rough: 0.85, emissive: '#333a90', emi: 0.35 });
  const gs = new THREE.PlaneGeometry(9, 2.5, 40, 10).rotateX(-Math.PI / 2).translate(1.2, 0.62, -4.65);
  const gp = gs.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, gp.getY(i) + 0.09 * Math.sin(gp.getX(i) * 2.1) * Math.sin(gp.getZ(i) * 3 + 1) + 0.04 * Math.sin(gp.getX(i) * 5.3));
  gs.computeVertexNormals(); bag.add(snow, uvBox(gs), null, false, false);
  const tree = mat('lc_spruce', { vc: true, rough: 0.85, emissive: '#10163a', emi: 0.9 });
  const spruce = (x: number, z: number, H: number, seed: number) => {
    const tiers = 8;
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers, r = H * 0.26 * (1 - u * 0.85), y = 0.62 + H * (0.08 + 0.86 * u), th = H * 0.2 * (1 - u * 0.4);
      for (const [dr, dy, ht, col] of [[1, 0, 1, '#1f5a58'], [0.78, 0.36, 0.66, '#c8d4ff']] as [number, number, number, string][]) {
        const g = new THREE.ConeGeometry(r * dr, th * ht, 16, 1, true);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const k = i % 2 ? 1.12 : 0.86; p.setXYZ(i, p.getX(i) * k, p.getY(i) - (i % 2 ? th * 0.1 : 0), p.getZ(i) * k); }
        g.rotateY(seed + t * 1.3); g.computeVertexNormals();
        bag.add(tree, g.translate(x, y + th * dy, z), vary(col, t + seed * 9, 0.1), false, false);
      }
    }
  };
  [[-0.7, -4.3, 1.55], [0.15, -5.1, 2.1], [0.95, -4.55, 0.95], [1.9, -5.3, 1.8], [2.55, -4.35, 1.75], [3.4, -4.9, 2.2], [-1.6, -5.0, 1.9], [4.3, -4.4, 1.5]].forEach(([x, z, H], i) => spruce(x, z, H, i + 1));
  // slow snow
  const N = 420, pos = new Float32Array(N * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sm = new THREE.PointsMaterial({ map: (soft('lc:dot2', '#ffffff', 1) as THREE.SpriteMaterial).map, color: '#f0f4ff', size: 0.045, transparent: true, depthWrite: false });
  const flakes = new THREE.Points(sg, sm); flakes.frustumCulled = false; root.add(flakes);
  return (t: number) => {
    for (let i = 0; i < N; i++) {
      const fall = (hash(i, 21) * 2.6 - t * (0.14 + hash(i, 22) * 0.12)) % 2.6;
      pos[i * 3] = -1.8 + hash(i, 23) * 6.2 + 0.08 * Math.sin(t * 0.7 + i);
      pos[i * 3 + 1] = 0.6 + (fall + 2.6) % 2.6;
      pos[i * 3 + 2] = -3.55 - hash(i, 24) * 1.9;
    }
    sg.attributes.position.needsUpdate = true;
  };
}

// ------------------------------------------------------------------ bookshelves, pictures, plant, lamps, string lights
function shelves(bag: Bag, m: M) {
  const r = rng(17);
  const colors = ['#1E8C8A', '#c8503a', '#E8A33C', '#2c4fb0', '#6a3a78', '#3f8a50', '#f0e0c4', '#8a2a3a', '#d87a3a', '#3a6a8a'];
  const shelf = (x: number, z: number, ry: number, w: number) => {
    const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(mt, g, col); };
    for (const s of [-1, 1]) put(m.beam, box(0.04, 2.3, 0.3, s * w / 2, 1.15, 0));
    put(m.dark, box(w, 2.3, 0.02, 0, 1.15, -0.14));
    for (let k = 0; k < 6; k++) {
      const y = 0.08 + k * 0.44;
      put(m.beam, box(w, 0.035, 0.31, 0, y, 0));
      if (k === 5) break;
      let bx = -w / 2 + 0.035;
      while (bx < w / 2 - 0.07) {
        const what = r();
        if (what < 0.08) { put(m.paint, at(lathe([[0, 0], [0.04, 0], [0.065, 0.06], [0.03, 0.13], [0.038, 0.16]], 14), bx + 0.07, y + 0.018, 0.0), colors[(r() * colors.length) | 0]); bx += 0.16; continue; }
        const bw = 0.022 + r() * 0.035, bh = 0.23 + r() * 0.13, bd = 0.17 + r() * 0.06, lean = what > 0.93 ? -0.22 : 0, col = colors[(r() * colors.length) | 0];
        put(m.paint, at(rbox(bw - 0.003, bh, bd, 0.006, 1), bx + bw / 2 + (lean ? 0.03 : 0), y + 0.018 + bh / 2, 0.02, 0, 0, lean), col);
        for (const f of [0.28, -0.3]) put(m.paint, at(box(bw * 0.86, 0.012, 0.004, 0, bh * f, 0), bx + bw / 2 + (lean ? 0.03 : 0), y + 0.018 + bh / 2, 0.02 + bd / 2 + 0.001, 0, 0, lean), '#f6d890');
        bx += bw + (lean ? 0.075 : 0);
      }
    }
    put(m.beam, rbox(w + 0.1, 0.07, 0.36, 0.02, 2).translate(0, 2.33, 0));
  };
  shelf(4.0, -3.12, 0, 0.76); shelf(-4.02, -3.12, 0, 0.56); shelf(-4.33, -1.75, Math.PI / 2, 1.3); shelf(4.33, 2.5, -Math.PI / 2, 1.2);
  picture(bag, m, 1, -1.45 + 0.02, 1.72, -3.14, 0.46, 0.36, 0);
  picture(bag, m, 2, -4.48, 1.75, 0.55, 0.85, 0.62, Math.PI / 2);
  picture(bag, m, 1, -4.48, 1.55, 2.1, 0.6, 0.46, Math.PI / 2);
  picture(bag, m, 2, 4.48, 1.75, -0.25, 0.62, 0.48, -Math.PI / 2);
}
function plant(bag: Bag, m: M, x: number, z: number, s: number, seed: number) {
  bag.add(m.paint, at(lathe([[0, 0], [0.17, 0], [0.2, 0.05], [0.25, 0.38], [0.27, 0.4], [0.26, 0.44], [0.22, 0.43], [0.2, 0.38]], 24), x, 0, z, 0, 0, 0, s), '#c8683a');
  const r = rng(seed);
  for (let i = 0; i < 24; i++) {
    const a = r() * 6.28, h = (0.6 + r() * 0.9) * s, out = (0.12 + r() * 0.34) * s;
    const top: V3 = [x + Math.cos(a) * out, h, z + Math.sin(a) * out * 0.8];
    bag.add(m.paint, tube([[x, 0.38 * s, z], [x + Math.cos(a) * out * 0.3, h * 0.75, z + Math.sin(a) * out * 0.3], top], 0.008 * s, 5), '#3a6a3a');
    const L = (0.2 + r() * 0.14) * s, sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.bezierCurveTo(L * 0.5, -L * 0.05, L * 0.55, L * 0.6, 0, L); sh.bezierCurveTo(-L * 0.55, L * 0.6, -L * 0.5, -L * 0.05, 0, 0);
    const g = new THREE.ShapeGeometry(sh, 8);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, -Math.abs(p.getX(k)) * 0.35 - (p.getY(k) / L) ** 2 * L * 0.3);
    g.computeVertexNormals();
    g.rotateX(-0.9 - r() * 0.5); g.rotateY(Math.PI / 2 - a); g.translate(...top);
    bag.add(m.cloth, g, vary(i % 3 ? '#2f8a52' : '#56aa4a', i, 0.2));
  }
}
function lampsAndLights(root: THREE.Group, bag: Bag, m: M) {
  const halos: number[] = [];
  const shadeMat = mat('lc_shade', { color: '#e8a040', rough: 0.55, side: THREE.DoubleSide, emissive: '#b05a10', emi: 0.55 });
  for (const [x, y, z] of [[-1.55, 2.36, -0.45], [1.95, 2.36, -1.0]]) {
    bag.add(m.iron, at(cyl(0.006, 0.006, 2.9 - y - 0.2, 6), x, y + 0.2, z), null, false);
    bag.add(shadeMat, at(lathe([[0.28, 0], [0.27, 0.02], [0.2, 0.12], [0.09, 0.19], [0.035, 0.2]], 32), x, y, z), null, false);
    bag.add(m.brass, at(new THREE.TorusGeometry(0.28, 0.009, 6, 40), x, y + 0.004, z, Math.PI / 2), null, false);
    bag.add(m.brass, at(cyl(0.035, 0.02, 0.06, 14), x, y + 0.19, z), null, false);
    bag.add(m.bulb, at(new THREE.SphereGeometry(0.065, 16, 10), x, y + 0.035, z), null, false);
    halos.push(x, y + 0.03, z);
  }
  // string lights swagging under the beams
  const bulbs: number[] = [];
  const string = (a: V3, b: V3, sag: number, n: number) => {
    const P = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
    bag.add(m.iron, tube(Array.from({ length: 9 }, (_, i) => P(i / 8)), 0.004, 4), null, false);
    for (let i = 1; i < n; i++) {
      const p = P(i / n);
      bag.add(m.iron, at(cyl(0.008, 0.008, 0.025, 6), p[0], p[1] - 0.025, p[2]), null, false);
      bag.add(m.bulb, at(new THREE.SphereGeometry(0.016, 8, 6), p[0], p[1] - 0.038, p[2], 0, 0, 0, [1, 1.35, 1]), null, false);
      bulbs.push(p[0], p[1] - 0.038, p[2]);
    }
  };
  for (const [z, off] of [[-3.04, 0], [-1.79, 0.7]] as [number, number][]) for (let x = -4.4 + off; x < 4.2; x += 1.75) string([x, 2.8, z], [Math.min(4.4, x + 1.75), 2.8, z], 0.14, 10);
  for (const x of [-4.29, 4.29]) for (let z = -3.1; z < 3; z += 1.6) string([x, 2.68, z], [x, 2.68, z + 1.6], 0.13, 9);
  const map = (soft('lc:dot3', '#ffffff', 1) as THREE.SpriteMaterial).map;
  const pts = (arr: number[], size: number, opacity: number) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map, color: '#ffb050', size, transparent: true, depthWrite: false, opacity, blending: THREE.AdditiveBlending }));
    root.add(p);
  };
  pts(bulbs, 0.17, 0.5); pts(halos, 0.95, 0.3);
}

// ------------------------------------------------------------------ furniture
function chair(bag: Bag, m: M, x: number, z: number, i: number) {
  const ry = (hash(i, 31) - 0.5) * 0.08;
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(ry); g.translate(x, 0, z); bag.add(mt, g, col); };
  for (const s of [-1, 1]) {
    put(m.chair, beam([s * 0.205, 0, 0.19], [s * 0.19, 0.44, 0.165], 0.036));
    // back leg and post in one bent piece
    put(m.chair, tube([[s * 0.2, 0.0, -0.21], [s * 0.19, 0.44, -0.165], [s * 0.19, 0.68, -0.19], [s * 0.18, 0.92, -0.245]], 0.02, 8));
    put(m.chair, box(0.022, 0.03, 0.34, s * 0.195, 0.19, 0));
    put(m.chair, at(new THREE.SphereGeometry(0.023, 10, 6), s * 0.18, 0.92, -0.245));
  }
  put(m.chair, box(0.38, 0.025, 0.022, 0, 0.19, 0.0));
  put(m.chair, rbox(0.45, 0.045, 0.41, 0.018, 2).translate(0, 0.435, 0));
  const cush = rbox(0.4, 0.055, 0.36, 0.027, 4);
  const p = cush.attributes.position;
  for (let k = 0; k < p.count; k++) if (p.getY(k) > 0) p.setY(k, p.getY(k) + 0.012 * Math.cos(p.getX(k) * 7.4) * Math.cos(p.getZ(k) * 8));
  cush.computeVertexNormals();
  put(m.cloth, cush.translate(0, 0.478, 0.008), i % 2 ? '#1E8C8A' : '#E8A33C');
  // curved top rail and a curved middle slat, curved spindles
  for (const [y, h, zc] of [[0.855, 0.1, -0.23], [0.65, 0.05, -0.186]]) {
    const s = new THREE.Shape();
    s.moveTo(-0.19, -0.02); s.quadraticCurveTo(0, -0.075, 0.19, -0.02); s.lineTo(0.19, 0.004); s.quadraticCurveTo(0, -0.05, -0.19, 0.004); s.closePath();
    const g = extrude(s, h, 0.006).rotateX(Math.PI / 2);      // the arc bows to -z
    put(m.chair, g.translate(0, y + h / 2, zc + 0.01));
  }
  for (const dx of [-0.085, 0, 0.085]) put(m.chair, tube([[dx, 0.66, -0.22], [dx, 0.76, -0.238], [dx, 0.83, -0.262]], 0.011, 6));
}
function armchair(root: THREE.Group, bag: Bag, m: M) {
  const up = knit('lc_uph', '#D8684A', { scale: 2.2, emissive: '#3a0e12', emi: 0.5 });
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(Math.PI + 0.12); g.translate(-2.4, 0, -1.7); bag.add(mt, g, col); };
  // local +z = the sitter's front
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(m.dark, at(cyl(0.022, 0.035, 0.12, 10), sx * 0.35, 0, sz * 0.3));
  put(up, rbox(0.82, 0.2, 0.72, 0.06, 3).translate(0, 0.22, 0));
  put(up, rbox(0.55, 0.13, 0.6, 0.06, 4).translate(0, 0.37, 0.06));
  put(up, at(rbox(0.62, 0.62, 0.17, 0.085, 4), 0, 0.62, -0.31, -0.12));
  for (const s of [-1, 1]) {
    put(up, rbox(0.16, 0.34, 0.7, 0.07, 3).translate(s * 0.35, 0.43, 0.01));
    put(up, cyl(0.095, 0.095, 0.7, 18).rotateX(Math.PI / 2).translate(s * 0.36, 0.6, -0.34));
    put(up, at(rbox(0.11, 0.42, 0.22, 0.05, 3), s * 0.33, 0.72, -0.22, -0.12));
  }
  put(m.cloth, at(rbox(0.36, 0.3, 0.11, 0.055, 4), 0.02, 0.57, -0.18, -0.2, 0, 0.1), '#1E8C8A');
  // blanket thrown over one arm: a draped strip with folds and a fringe
  const g = new THREE.PlaneGeometry(1, 1, 16, 36), p = g.attributes.position;
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  const path: [number, number][] = [[0.12, 0.47], [0.27, 0.56], [0.3, 0.71], [0.4, 0.715], [0.47, 0.6], [0.475, 0.2]];
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = 1 - (p.getY(i) + 0.5);
    const k = Math.min(path.length - 2, Math.floor(v * (path.length - 1))), f = v * (path.length - 1) - k;
    const x = path[k][0] + (path[k + 1][0] - path[k][0]) * f, y = path[k][1] + (path[k + 1][1] - path[k][1]) * f;
    p.setXYZ(i, x + Math.sin(u * 19 + v * 3) * 0.012 * v, y + Math.sin(u * 14 + v * 9) * 0.008, -0.2 + u * 0.46 + Math.sin(v * 8) * 0.012);
    c.set((Math.floor(u * 8) % 4 === 0 || Math.floor(v * 18) % 4 === 0) ? '#FFF4E0' : '#d88a30'); col.set([c.r, c.g, c.b], i * 3);
  }
  g.computeVertexNormals();
  const blanket = fabric('lc_blanket', '#ffffff', { vc: true, side: THREE.DoubleSide, scale: 1.5 });
  g.rotateY(Math.PI + 0.12); g.translate(-2.4, 0, -1.7); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const bl = mesh(g, blanket); bl.name = 'lc_blanket'; root.add(bl);
  for (let i = 0; i < 22; i++) put(m.cloth, tube([[0.476, 0.205, -0.2 + i * 0.022], [0.482 + hash(i, 6) * 0.012, 0.13, -0.2 + i * 0.022]], 0.004, 4), '#FFF4E0');
}
function sideTable(root: THREE.Group, bag: Bag, m: M) {
  const x = -1.78, z = -1.92;
  bag.add(m.walnut, at(cyl(0.25, 0.26, 0.035, 36), x, 0.52, z));
  bag.add(m.dark, at(lathe([[0.17, 0], [0.15, 0.025], [0.035, 0.06], [0.028, 0.25], [0.045, 0.29], [0.025, 0.34], [0.03, 0.48], [0.09, 0.52]], 20), x, 0, z));
  bag.add(m.paint, at(lathe([[0, 0], [0.072, 0.002], [0.085, 0.014], [0.078, 0.016]], 28), x - 0.06, 0.555, z + 0.04), '#FFF4E0');
  bag.add(m.paint, at(lathe([[0.02, 0], [0.032, 0.004], [0.045, 0.04], [0.048, 0.075], [0.044, 0.075], [0.04, 0.045]], 28), x - 0.06, 0.569, z + 0.04), '#FFF4E0');
  bag.add(m.paint, new THREE.CircleGeometry(0.043, 24).rotateX(-Math.PI / 2).translate(x - 0.06, 0.637, z + 0.04), '#b05a18');
  bag.add(m.paint, at(new THREE.TorusGeometry(0.022, 0.006, 8, 18), x - 0.008, 0.608, z + 0.04), '#FFF4E0');
  for (const [k, c, ry] of [[0, '#2c4fb0', 0.2], [1, '#c8503a', -0.25]] as [number, string, number][]) bag.add(m.paint, at(rbox(0.19, 0.03, 0.13, 0.006, 2), x + 0.09, 0.572 + k * 0.031, z - 0.07, 0, ry), c);
  const steam = soft('lc:steam', '#fff0e8', 0.16);
  const sp = [0, 1, 2].map(() => { const s = new THREE.Sprite(steam); root.add(s); return s; });
  return (t: number) => sp.forEach((s, i) => {
    const u = (t * 0.3 + i / 3) % 1;
    s.position.set(x - 0.06 + 0.02 * Math.sin(u * 7 + i), 0.66 + u * 0.2, z + 0.04);
    s.scale.setScalar(0.05 + 0.08 * u * (1 - u) * 2);
  });
}
function rugs(bag: Bag) {
  const flat = (key: string, tex: THREE.Texture, w: number, d: number, x: number, y: number, z: number) => {
    const r = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }); r.name = key;
    bag.add(r, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), null, false, true);
  };
  flat('lc_runner', rugTex('lc:runner', 1024, 160, '#a8403a', '#1E6C78', '#FFE2B0'), 5.9, 0.82, -1.35, 0.006, -0.1);
  flat('lc_hearthrug', rugTex('lc:hearth', 640, 448, '#2a6a78', '#a83c38', '#FFE2B0'), 2.0, 1.35, -2.55, 0.004, -1.75);
}
function lectern(bag: Bag, m: M) {
  const x = 2.7, z = 1.0;
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.translate(x, 0, z); bag.add(mt, g, col); };
  put(m.dark, rbox(0.56, 0.06, 0.46, 0.02, 2).translate(0, 0.03, 0));
  put(m.dark, rbox(0.4, 0.96, 0.24, 0.025, 2).translate(0, 0.53, -0.02));
  for (const s of [-1, 1]) put(m.dark, rbox(0.035, 0.96, 0.33, 0.012, 2).translate(s * 0.215, 0.53, 0.0));
  put(m.walnut, rbox(0.34, 0.025, 0.25, 0.006, 1).translate(0, 0.72, 0.1));
  put(m.paint, at(rbox(0.16, 0.035, 0.2, 0.006, 1), -0.06, 0.75, 0.11, 0, 0.2), '#1E8C8A');
  put(m.walnut, at(rbox(0.62, 0.04, 0.45, 0.012, 2), 0, 1.085, 0.02, 0.22));
  put(m.walnut, at(box(0.62, 0.045, 0.02), 0, 1.06, 0.245, 0.22));
  put(m.walnut, rbox(0.62, 0.045, 0.12, 0.012, 2).translate(0, 1.135, -0.22));
  put(m.paint, at(box(0.24, 0.004, 0.3), 0.04, 1.11, 0.02, 0.22), '#FFF4E0');
  for (let i = 0; i < 7; i++) put(m.paint, at(box(0.18 - (i % 3) * 0.02, 0.002, 0.008, 0, 0.004, -0.1 + i * 0.033), 0.04, 1.11, 0.02, 0.22), '#6a5a70');
  // gooseneck microphone
  put(m.iron, at(cyl(0.035, 0.03, 0.025, 18), -0.2, 1.155, -0.22));
  const neck: V3[] = [[-0.2, 1.17, -0.22], [-0.2, 1.3, -0.23], [-0.16, 1.41, -0.18], [-0.09, 1.45, -0.08], [-0.05, 1.44, 0.0]];
  put(m.iron, tube(neck, 0.008, 8));
  for (let i = 0; i < 9; i++) put(m.iron, at(new THREE.TorusGeometry(0.009, 0.0035, 5, 10), -0.2, 1.19 + i * 0.012, -0.221, Math.PI / 2));
  put(m.iron, at(rbox(0.045, 0.045, 0.08, 0.022, 3), -0.038, 1.432, 0.028, 0.25, 0.5));
  put(m.brass, at(new THREE.TorusGeometry(0.023, 0.004, 6, 18), -0.047, 1.436, 0.012, 0.25, 0.5));
  // glass of water
  const glass = mat('lc_glass', { color: '#cfe6ff', rough: 0.08, metal: 0.1, transparent: true, opacity: 0.35 });
  put(glass, at(cyl(0.033, 0.038, 0.12, 24), 0.21, 1.158, -0.22));
  put(m.paint, at(cyl(0.029, 0.031, 0.065, 20), 0.21, 1.162, -0.22), '#9ac8f0');
  // ornament on the face turned to the chairs
  put(m.brass, at(new THREE.TorusGeometry(0.1, 0.012, 8, 32), 0, 0.72, -0.145));
  for (let i = 0; i < 4; i++) put(m.brass, at(new THREE.TorusGeometry(0.035, 0.008, 6, 20, 4.4), Math.cos(i * 1.57) * 0.045, 0.72 + Math.sin(i * 1.57) * 0.045, -0.145, 0, 0, i * 1.57 - 2.2));
}
function flipChart(bag: Bag, m: M) {
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.rotateY(-0.38); g.translate(3.12, 0, -1.55); bag.add(mt, g, col); };
  const paper = new THREE.MeshStandardMaterial({ map: flipTex(), roughness: 0.8, emissive: '#3a3020', emissiveIntensity: 0.4 }); paper.name = 'lc_flip';
  put(m.paint, rbox(0.76, 1.02, 0.035, 0.012, 2).translate(0, 1.27, 0), '#d8dcec');
  put(paper, plane(0.68, 0.935).translate(0, 1.26, 0.024));
  put(m.iron, rbox(0.74, 0.07, 0.05, 0.012, 2).translate(0, 1.76, 0.012));
  put(m.paint, box(0.66, 0.025, 0.09, 0, 0.75, 0.04), '#d8dcec');
  for (const [i, c] of ['#e8542a', '#2c4fb0', '#1e8c8a'].entries()) put(m.paint, cyl(0.012, 0.012, 0.11, 10).rotateZ(Math.PI / 2).translate(-0.12 + i * 0.14, 0.775, 0.05), c);
  for (const s of [-1, 1]) put(m.iron, beam([s * 0.42, 0, 0.18], [s * 0.3, 1.75, -0.02], 0.028));
  put(m.iron, beam([0, 0, -0.45], [0, 1.6, -0.03], 0.028));
}
function table(bag: Bag, m: M) {
  const [x, z] = [-3.2, 2.7];
  const grain = [0, 1, 2, 3, 4].map(i => wood('lc_top' + i, ['#9A5A30', '#8A4C2A', '#A5683A', '#90542E', '#9E5E34'][i], { rough: 0.4, scale: 1.0 + i * 0.07 }));
  for (let i = 0; i < 5; i++) {
    const g = rbox(1.7, 0.045, 0.197, 0.008, 2), uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 0.41, uv.getY(k) + i * 0.17);
    bag.add(grain[i], g.translate(x, 0.7275, z - 0.4 + i * 0.2));
  }
  for (const s of [-1, 1]) {
    bag.add(m.dark, box(1.5, 0.09, 0.03, x, 0.66, z + s * 0.4)); bag.add(m.dark, box(0.03, 0.09, 0.8, x + s * 0.75, 0.66, z));
    for (const s2 of [-1, 1]) bag.add(m.dark, at(lathe([[0.03, 0], [0.042, 0.03], [0.03, 0.08], [0.048, 0.45], [0.055, 0.56], [0.045, 0.6], [0.05, 0.62], [0.05, 0.705]], 16), x + s * 0.73, 0, z + s2 * 0.39));
  }
}
function pillar(bag: Bag, m: M) {
  const x = -0.6, z = 0.95, W = 0.35, D = 0.18, c = 0.032;   // wider than the asked 0.52: his hair spans 1.1 m on the card, and nothing of him may show
  const put = (mt: THREE.Material, g: THREE.BufferGeometry, col?: string) => { g.translate(x, 0, z); bag.add(mt, g, col); };
  const s = new THREE.Shape();
  s.moveTo(-W + c, -D); s.lineTo(W - c, -D); s.lineTo(W, -D + c); s.lineTo(W, D - c); s.lineTo(W - c, D); s.lineTo(-W + c, D); s.lineTo(-W, D - c); s.lineTo(-W, -D + c); s.closePath();
  const shaft = extrude(s, 3.0).rotateX(-Math.PI / 2);
  put(m.post, shaft);
  for (const [y, h, grow] of [[0.11, 0.22, 0.05], [0.24, 0.04, 0.03], [2.72, 0.05, 0.03], [2.93, 0.14, 0.055], [0.93, 0.05, 0.022]]) put(m.beam, rbox(2 * (W + grow), h, 2 * (D + grow), 0.014, 2).translate(0, y, 0));
  // raised panel frames on the face toward the lens
  for (const [y0, y1] of [[0.33, 0.83], [1.06, 2.62]]) {
    for (const sx of [-1, 1]) put(m.beam, rbox(0.032, y1 - y0, 0.022, 0.008, 2).translate(sx * 0.27, (y0 + y1) / 2, D + 0.004));
    for (const y of [y0, y1]) put(m.beam, rbox(0.57, 0.032, 0.022, 0.008, 2).translate(0, y, D + 0.004));
  }
  put(m.walnut, rbox(0.48, 0.45, 0.012, 0.004, 1).translate(0, 0.58, D + 0.002));
  // the framed programme
  const prog = unlit('lc_prog', programmeTex(), 0.5);
  put(prog, plane(0.28, 0.373).translate(0, 1.45, D + 0.022));
  put(m.dark, box(0.3, 0.395, 0.014, 0, 1.45, D + 0.012));
  for (const sx of [-1, 1]) put(m.brass, box(0.014, 0.41, 0.02, sx * 0.151, 1.45, D + 0.022));
  for (const y of [1.25, 1.65]) put(m.brass, box(0.316, 0.014, 0.02, 0, y, D + 0.022));
  // small lantern
  put(m.iron, tube([[0, 2.36, D], [0, 2.4, D + 0.07], [0, 2.33, D + 0.1]], 0.008, 6));
  put(m.iron, at(cyl(0.065, 0.02, 0.05, 4), 0, 2.27, D + 0.1, 0, Math.PI / 4));
  put(m.iron, box(0.11, 0.015, 0.11, 0, 2.11, D + 0.1));
  put(m.bulb, box(0.07, 0.13, 0.07, 0, 2.19, D + 0.1));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(m.iron, box(0.012, 0.16, 0.012, sx * 0.043, 2.19, D + 0.1 + sz * 0.043));
}

const build = (): SetHandle => {
  const root = group();
  const m = mats();
  const bag = new Bag();
  shell(bag, m);
  const candles = fireplace(bag, m);
  const moveFire = fire(root);
  const moveSnow = windowWall(root, bag, m);
  shelves(bag, m);
  plant(bag, m, 3.95, -2.45, 1.0, 3); plant(bag, m, -4.05, -0.55, 1.15, 8); plant(bag, m, 4.1, 0.5, 1.25, 12);
  lampsAndLights(root, bag, m);
  for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) chair(bag, m, -0.34 + k * 0.62, -0.93 - row * 0.75, row * 5 + k);
  armchair(root, bag, m);
  const moveSteam = sideTable(root, bag, m);
  rugs(bag); lectern(bag, m); flipChart(bag, m); table(bag, m); pillar(bag, m);
  bag.build(root);
  {   // candle halos
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(candles.flat(), 3));
    root.add(new THREE.Points(g, new THREE.PointsMaterial({ map: (soft('lc:dot4', '#ffffff', 1) as THREE.SpriteMaterial).map, color: '#ffa040', size: 0.2, transparent: true, depthWrite: false, opacity: 0.55, blending: THREE.AdditiveBlending })));
  }
  console.log('lecture', countTris(root));
  const FIRE_I = 7;
  const lights: SetLight[] = [
    { id: 'lamp', pos: [0.6, 2.75, 1.95], col: '#FFD49A', i: 48, target: [-0.8, 0, -0.3], angle: 1.25, pen: 0.7, shadow: true, rim: 1.4 },
    { id: 'fire', pos: [FIRE_X + 0.05, 0.62, -2.45], col: '#FF7A2A', i: FIRE_I, rim: 2.6 },
    { id: 'window', pos: [2.2, 2.0, -2.75], col: '#7F96FF', i: 16, rim: 2.0 },
  ];
  return {
    root, lights,
    pal: { bg: '#1B1440', hemiTop: '#5A5CE0', hemiBot: '#4A2C78', hemi: 0.7, amb: '#7E74FF', ambI: 0.07, level: 1.05, expo: 1.55, bloom: 0.42 },
    marks: { armchair: [-2.4, 0, -1.7], seat: [0.9, 0, -0.71], layTable: [-3.2, 0.75, 2.7], pillar: [-0.6, 0, 0.95], walkStart: [-3.4, 0, -0.1], walkEnd: [0.9, 0, -0.1], fire: [FIRE_X, 0.45, -3.0] },
    mirror: { names: ['lc_floor'], y: 0, k: 0.45 },
    update: (s: State) => {
      const t = s.t ?? 0;
      moveFire(t); moveSnow(t); moveSteam(t);
      lights[1].i = FIRE_I * (1 + 0.13 * Math.sin(t * 9.3) + 0.08 * Math.sin(t * 17.1 + 1) + 0.05 * Math.sin(t * 5.2 + 2));
    },
  };
};
export default build;
