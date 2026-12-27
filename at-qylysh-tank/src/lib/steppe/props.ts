// What lies and stands on the steppe: stones, clods round the holes, molehills, wormwood bushes, a dead sunflower field, a broken cart, a snapped pole.
import * as THREE from 'three';
import { at, merge, rng, smooth, tube } from '../geo';
import type { Solid, V3 } from '../../types';
import { DIG, HOLE1, HOLES, SABRE, SADDLE, TANK, WELL, ground, inSunflowers, roadAt, vnoise } from './land';
import { solid } from './shared';

type G = THREE.BufferGeometry;
/** a lump: a jittered icosahedron */
function lump(detail: number, seed: number, col: string): G {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.6 + 0.8 * vnoise(x * 2.1 + y * 1.3 + seed, z * 2.1 - y * 1.7, 91); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
  return merge([[g, col]]);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
type Place = [number, number, number, number, number, number, number, string?];     // x y z, yaw, sx sy sz, tint
function inst(geo: G, mat: THREE.Material, list: Place[], shadow = false): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach(([x, y, z, yaw, sx, sy, sz, c], i) => {
    m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(sx, sy, sz)));
    m.setColorAt(i, C.set(c ?? '#ffffff'));
  });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere();
  return m;
}

export function makeProps() {
  const root = new THREE.Group(), r = rng(1234), mat = solid('a');
  const blocked = (x: number, z: number) => Math.abs(x) < 1.4 && z < 40 && z > -30;
  // stones: small everywhere, gathered round the marks where the lens comes close
  const stones: Place[] = [];
  const stone = (x: number, z: number, s: number) => stones.push([x, ground(x, z) + s * 0.15, z, r() * 6.3, s, s * (0.45 + r() * 0.35), s * (0.7 + r() * 0.6), ['#ffffff', '#c8b0a0', '#a89cb0', '#f0d8b8'][Math.floor(r() * 4)]]);
  for (let i = 0; i < 1500; i++) { const x = (r() - 0.5) * 70, z = -70 + r() * 185, s = 0.012 + 0.05 * r() ** 3; if (!blocked(x, z) || s < 0.03) stone(x, z, s); }
  for (const [px, pz] of [SABRE, SADDLE, WELL, DIG]) for (let i = 0; i < 100; i++) { const a = r() * 6.3, d = 0.25 + r() * r() * 3; stone(px + Math.cos(a) * d, pz + Math.sin(a) * d, 0.006 + 0.028 * r() ** 3); }
  for (let i = 0; i < 260; i++) { const x = TANK[0] + (r() - 0.5) * 5, z = -12 - r() * 34; stone(x, z, 0.015 + 0.06 * r() ** 2); }
  root.add(inst(lump(0, 3, '#7c6a68'), mat, stones));
  // clods thrown out of the holes
  const clods: Place[] = [], one: Place[] = [];
  const ring = (list: Place[], [hx, hz, hr]: [number, number, number], n: number, lift: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = hr * (0.95 + r() ** 2 * 1.7), x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d, s = 0.025 + 0.13 * r() ** 3 * (1.6 - smooth((d / hr - 1) / 1.5));
      list.push([x, ground(x, z) + s * 0.4 + (d < hr * 1.3 ? lift : 0), z, r() * 6.3, s * (0.8 + r() * 0.5), s * 0.75, s, r() < 0.3 ? '#ffd8c0' : '#ffffff']);
    }
  };
  for (const h of HOLES) ring(clods, h, 90, 0);
  ring(one, HOLE1, 130, 0.04);
  const soilLump = lump(0, 17, '#4a2e2e');
  root.add(inst(soilLump, mat, clods, true));
  const holeClods = inst(soilLump, mat, one, true); root.add(holeClods);
  // crumbs round the patch of soil at the dig
  const crumbs: Place[] = [];
  for (let i = 0; i < 260; i++) { const a = r() * 6.3, d = 0.07 + 0.24 * r() ** 0.8, x = DIG[0] + Math.cos(a) * d, z = DIG[1] + Math.sin(a) * d, s = 0.004 + 0.02 * r() ** 3 * smooth(d / 0.2); crumbs.push([x, ground(x, z) - (d < 0.15 ? 0.03 : -0.004) + s * 0.3, z, r() * 6.3, s, s * 0.7, s * 0.9, r() < 0.4 ? '#e8c0a8' : '#ffffff']); }
  const dig = inst(lump(1, 23, '#5c3c30'), mat, crumbs, true); root.add(dig);
  // molehills
  const moles: Place[] = [];
  while (moles.length < 110) { const x = (r() - 0.5) * 80, z = -70 + r() * 180; if (Math.abs(x) < 4.5 || roadAt(x, z).k > 0) continue; const s = 0.14 + r() * 0.24; for (let k = 0; k < 3; k++) { const px = x + (r() - 0.5) * s * 2.6, pz = z + (r() - 0.5) * s * 2.6, q = s * (k ? 0.5 : 1); moles.push([px, ground(px, pz), pz, r() * 6.3, q, q * 0.5, q, '#ffffff']); } }
  root.add(inst(lump(1, 31, '#72503c'), mat, moles));

  // wormwood and low bushes
  const bush = (seed: number, leaf: string, stem: string, leaves: number): G => {
    const q = rng(seed), parts: [G, string][] = [];
    for (let i = 0; i < 16; i++) { const a = q() * 6.3, d = 0.15 + q() * 0.55, h = 0.3 + q() * 0.55; const m: V3 = [Math.cos(a) * d * 0.45, h * 0.65, Math.sin(a) * d * 0.45]; parts.push([tube([[0, 0, 0], m], 0.008, 3), stem], [tube([m, [Math.cos(a) * d, h, Math.sin(a) * d]], 0.006, 3), stem]); }
    for (let i = 0; i < leaves; i++) {
      const a = q() * 6.3, e = q(), d = Math.sqrt(q()) * 0.6, y = 0.12 + (0.75 - d * d * 0.8) * e + 0.05, s = 0.022 + q() * 0.028;
      const g = new THREE.ConeGeometry(s * 0.75, s * 3, 3, 1, true); g.rotateZ((q() - 0.5) * 2.2); g.rotateX((q() - 0.5) * 2.2);
      parts.push([at(g, Math.cos(a) * d, y, Math.sin(a) * d), e > 0.6 ? leaf : '#5c5a58']);
    }
    return merge(parts);
  };
  const two = solid('b', { snow: 0.85 });
  const bushes: [Place[], Place[]] = [[], []];
  for (let n = 0; n < 220; n++) {
    const x = (r() - 0.5) * 90, z = -80 + r() * 200;
    if (Math.abs(x) < 7 || roadAt(x, z).k > 0 || inSunflowers(x, z) || vnoise(x / 9, z / 9, 95) < 0.45 || [SABRE, SADDLE, WELL, DIG].some(m => Math.hypot(x - m[0], z - m[1]) < 4)) continue;
    const s = 0.4 + r() * 0.75;
    bushes[r() < 0.65 ? 0 : 1].push([x, ground(x, z) - 0.03, z, r() * 6.3, s, s * (0.6 + r() * 0.4), s]);
  }
  root.add(inst(bush(41, '#b4bc98', '#8a6a58', 210), two, bushes[0], true), inst(bush(47, '#c49a4c', '#5a3438', 160), two, bushes[1], true));

  // the dead sunflower field at the side
  const flower = (seed: number): G => {
    const q = rng(seed), parts: [G, string][] = [], h = 1.05;
    const stalk: V3[] = [[0, 0, 0], [0.02, h * 0.55, 0], [0.05, h * 0.95, 0], [0.17, h - 0.05, 0]];
    for (let i = 0; i < 3; i++) parts.push([tube([stalk[i], stalk[i + 1]], 0.014, 3), '#7a5640']);
    parts.push([at(new THREE.CylinderGeometry(0.085, 0.055, 0.04, 8), 0.19, h - 0.11, 0, 0, 0, 0.75), '#3c2430']);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.3; parts.push([at(new THREE.ConeGeometry(0.026, 0.09, 3, 1, true), 0.19 + Math.cos(a) * 0.09, h - 0.14, Math.sin(a) * 0.09, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6 + 3.14), '#a8743c']); }
    for (let i = 0; i < 3; i++) { const a = q() * 6.3, y = 0.25 + i * 0.25, g = new THREE.ConeGeometry(0.06, 0.26, 4, 1, true); g.scale(1, 1, 0.2); parts.push([at(g, Math.cos(a) * 0.07, y, Math.sin(a) * 0.07, Math.sin(a) * 2.4, 0, -Math.cos(a) * 2.4), i % 2 ? '#8c5c34' : '#64403c']); }
    return merge(parts);
  };
  const suns: [Place[], Place[]] = [[], []];
  for (let x = 21; x < 60; x += 0.8) for (let z = -52; z < 30; z += 0.75) {
    const px = x + (r() - 0.5) * 0.15, pz = z + (r() - 0.5) * 0.3;
    if (!inSunflowers(px, pz) || r() < 0.16 + (x > 40 ? 0.45 : 0)) continue;
    const s = 0.7 + r() * 0.5;
    suns[r() < 0.5 ? 0 : 1].push([px, ground(px, pz) - 0.02, pz, -1.9 + (r() - 0.5) * 1.4, s, s * (r() < 0.1 ? 0.4 : 1), s]);
  }
  root.add(inst(flower(51), two, suns[0]), inst(flower(52), two, suns[1]));

  // a broken cart: the bed tipped, one wheel off, the shafts in the grass
  const solids: Solid[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  const wheel = (): G => {
    const parts: [G, string][] = [[new THREE.TorusGeometry(0.55, 0.045, 5, 20), '#5a3a34'], [new THREE.TorusGeometry(0.6, 0.014, 4, 20), '#3a2830'], [new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8).rotateX(Math.PI / 2), '#4a3030']];
    for (let i = 0; i < 10; i++) if (i !== 3) parts.push([at(new THREE.BoxGeometry(0.045, 0.52, 0.045), -Math.sin(i * 0.628) * 0.28, Math.cos(i * 0.628) * 0.28, 0, 0, 0, i * 0.628), '#8a6248']);
    return merge(parts);
  };
  {
    const q = rng(61), tones = ['#9a7254', '#7c5844', '#ae8660', '#6c4a40'], bed: [G, string][] = [];
    for (let i = 0; i < 6; i++) bed.push([box(0.19, 0.05, 2.4 - (i === 4 ? 1.1 : q() * 0.2), (i - 2.5) * 0.205, 0, i === 4 ? -0.55 : 0, 0, (q() - 0.5) * 0.04), tones[i % 4]]);
    for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) if (s < 0 || k < 2) bed.push([box(0.05, 0.42, 0.06, s * 0.64, 0.21, -1.05 + k * 0.52, 0, 0, s * 0.12), '#5c3e38']); bed.push([box(0.06, 0.07, s < 0 ? 2.45 : 1.1, s * 0.68, 0.43, s < 0 ? 0 : -0.7, s < 0 ? 0 : 0.08), '#8a6248']); }
    bed.push([box(1.5, 0.09, 0.11, 0, -0.08, -0.7), '#4a3030'], [box(1.5, 0.09, 0.11, 0, -0.08, 0.7), '#4a3030']);
    const x = -17, z = 8, y = ground(x, z), cart = merge([
      [at(merge(bed), 0, 0.48, 0, 0.06, 0, -0.2), '#ffffff'], [at(wheel(), -0.82, 0.55, -0.7, 0, Math.PI / 2, 0), '#ffffff'], [at(wheel(), 1.55, 0.09, 0.9, -1.5, 0, 0.3), '#ffffff'],
      [tube([[-0.4, 0.5, 1.1], [-0.45, 0.3, 2.2], [-0.5, 0.04, 3.2]], 0.04, 5), '#7c5844'], [tube([[0.4, 0.4, 1.1], [0.7, 0.12, 1.7], [1.3, 0.03, 2.2]], 0.04, 5), '#7c5844'],
    ].map(([g]) => g as G));
    const m = new THREE.Mesh(at(cart, x, y, z, 0, 0.7), mat); m.castShadow = m.receiveShadow = true; root.add(m);
    solids.push({ name: 'cart', min: [x - 1.6, y, z - 1.6], max: [x + 1.8, y + 1.15, z + 1.8] });
  }
  { // the snapped telegraph pole and its wire
    const x = 16, z = -20, y = ground(x, z), g: G[] = [], wood = '#6a4c48';
    g.push(merge([[at(new THREE.CylinderGeometry(0.11, 0.14, 2.7, 9), 0, 1.3, 0, 0.03, 0, -0.07), wood]]));
    for (let i = 0; i < 7; i++) g.push(merge([[at(new THREE.ConeGeometry(0.035, 0.2 + 0.3 * r(), 4), 0.19 + Math.cos(i) * 0.07, 2.72, Math.sin(i * 2.3) * 0.07, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4), '#c09468']]));
    g.push(merge([[at(new THREE.CylinderGeometry(0.08, 0.11, 4, 9), -1.9, 0.62, 0.5, 0.25, 0, 1.3), wood]]));
    g.push(merge([[box(0.1, 0.1, 1.3, -3.4, 0.5, 0.95, 0.2), '#54393c']]));
    for (let k = 0; k < 4; k++) g.push(merge([[at(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 6), -3.4, 0.58 - k * 0.04, 0.5 + k * 0.3), '#a8c0c8']]));
    for (const w of [
      [[-3.4, 0.62, 0.5], [-4.6, 0.04, 0.2], [-7, 0.02, 1.5], [-9.5, 0.03, 0.4]], [[-3.4, 0.55, 1.4], [-3, 0.03, 3], [-1.4, 0.02, 4.4]], [[0.02, 2.4, 0], [1.4, 0.9, -1.2], [2.6, 0.03, -3], [2.4, 0.02, -6]],
    ] as V3[][]) g.push(merge([[tube(w, 0.008, 3), '#241c28']]));
    const m = new THREE.Mesh(at(merge(g), x, y, z), mat); m.castShadow = m.receiveShadow = true; root.add(m);
    solids.push({ name: 'pole', min: [x - 0.35, y, z - 0.35], max: [x + 0.55, y + 2.8, z + 0.35] });
  }
  return { root, solids, update(hole: number, open: number) { holeClods.visible = hole > 0.01; holeClods.count = Math.round(one.length * Math.min(1, hole)); dig.visible = open > 0.01; dig.count = Math.round(crumbs.length * Math.min(1, open)); } };
}
