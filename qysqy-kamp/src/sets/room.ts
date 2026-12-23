// The hero's bedroom, 4.6 x 4.2 m, back wall z = -2.1, the lens on the +z side (front wall left out).
// Real sizes: ceiling 2.7; bed 2.0 x 1.1, mattress top 0.52, headboard 1.0 high at the left; bedside table 0.42 x 0.52 x 0.40;
// window 1.6 x 1.3, sill 0.9; desk 1.3 x 0.65, top 0.745; chair seat 0.47; wardrobe 0.85 x 1.95 x 0.48 open, turned to the lens;
// rug 2.6 x 1.7; dombra 1.0 long; poster 0.5 x 0.7; floor lamp 1.6; pendant rim 1.98.
// Parts: shell (planks, stencilled walls with a window hole, side walls, ceiling, cornice, skirting), slat panel, bed, bedside set,
// window (frame, mullions, sill, curtains, frost, plant, mug, sky, snow), desk set, chair, shelf, wardrobe, rug with fringe,
// pendant, floor lamp, string lights, poster, dombra, calendar, moon patches.
import * as THREE from 'three';
import * as geo from '../lib/geo';
import { mat, wood, planks, plaster, knit, fabric, glow, soft } from '../lib/tex';
import type { SetBuilder, SetLight, State, V3 } from '../types';
import { Bin, M, surf, rb, sph, rod, lightMat, radial, frostMat, snowLayers, leaf } from './room_kit';
import { wallMat, rugMat, coverMat, skyMat, posterMat, calendarMat } from './room_art';

const { box, cyl, lathe, tube, at, rng } = geo;
const PI = Math.PI;

const build: SetBuilder = () => {
  const root = new THREE.Group(), bin = new Bin(), rnd = rng(7);
  const matte = M.matte(), satin = M.satin(), gloss = M.gloss(), cloth = M.cloth(), metal = M.metal();
  const oak = wood('room:oak', '#c98f52', { rough: 0.42 }), walnut = wood('room:walnut', '#8a5232', { rough: 0.5 });
  const trim = mat('room:trim', { color: '#f3e3c8', rough: 0.55 });
  const wall = wallMat();

  // ------------------------------------------------------------ shell
  const floor = planks('room:floor', '#a9683c', 0.13, { rough: 0.5 });
  bin.add(floor, box(4.6, 0.04, 5.3, 0, -0.02, 0.55), undefined, { cast: false });
  const WX0 = -0.35, WX1 = 1.25, WY0 = 0.9, WY1 = 2.2;
  bin.add(wall, box(WX0 + 2.3, 2.7, 0.2, (WX0 - 2.3) / 2, 1.35, -2.2));
  bin.add(wall, box(2.3 - WX1, 2.7, 0.2, (WX1 + 2.3) / 2, 1.35, -2.2));
  bin.add(wall, box(WX1 - WX0, WY0, 0.2, (WX0 + WX1) / 2, WY0 / 2, -2.2));
  bin.add(wall, box(WX1 - WX0, 2.7 - WY1, 0.2, (WX0 + WX1) / 2, (2.7 + WY1) / 2, -2.2));
  for (const s of [-1, 1]) bin.add(wall, box(0.2, 2.7, 4.9, s * 2.4, 1.35, 0.35), undefined, { cast: false });
  const ceil = plaster('room:ceil', '#e8cfae');
  bin.add(ceil, box(4.8, 0.1, 5.2, 0, 2.75, 0.45), undefined, { cast: false });
  // cornice and skirting
  for (const [h, y, d] of [[0.045, 2.677, 0.09], [0.035, 2.635, 0.055], [0.015, 2.605, 0.03]]) {
    bin.add(trim, box(4.6, h, d, 0, y, -2.1 + d / 2));
    for (const s of [-1, 1]) bin.add(trim, box(d, h, 4.9, s * (2.3 - d / 2), y, 0.35), undefined, { cast: false });
  }
  bin.add(walnut, box(4.6, 0.09, 0.025, 0, 0.045, -2.087));
  for (const s of [-1, 1]) bin.add(walnut, box(0.025, 0.09, 4.9, s * 2.287, 0.045, 0.35));

  // ------------------------------------------------------------ slat panel behind the bed
  const slat = wood('room:slat', '#9a5a36', { rot: PI / 2, rough: 0.5 });
  for (let x = -2.27; x < -0.37; x += 0.095) bin.add(slat, rb(0.062, 1.12, 0.035, x + 0.031, 0.65, -2.078, 0.012));
  bin.add(walnut, box(1.95, 0.05, 0.09, -1.31, 1.235, -2.06));
  // small things on the ledge
  bin.add(gloss, at(lathe([[0, 0], [0.04, 0], [0.055, 0.05], [0.025, 0.11], [0.02, 0.13], [0.028, 0.14]], 14), -2.1, 1.26, -2.05), '#1e8c8a');
  for (let i = 0; i < 5; i++) bin.add(matte, leaf(-2.1, 1.39, -2.05, 0.13 + rnd() * 0.06, 0.018, i * 1.3, 1.1, 0.35), '#3f9a63');
  bin.add(satin, rb(0.16, 0.2, 0.015, -1.12, 1.36, -2.075, 0.004), '#f3e3c8');
  bin.add(matte, rb(0.12, 0.155, 0.004, -1.12, 1.36, -2.066, 0.001), '#5663b8');
  bin.add(matte, at(cyl(0.045, 0.001, 0.07, 3), -1.13, 1.3, -2.062, 0, 0, 0, [1, 1, 0.05]), '#eef0ff');

  // ------------------------------------------------------------ bed
  const BZ0 = -2.0, BZ1 = -0.9;
  for (const [x, z] of [[-2.21, -1.96], [-2.21, -0.97], [-0.3, -1.96], [-0.3, -0.97]]) bin.add(walnut, at(cyl(0.028, 0.04, 0.17, 10), x, 0, z));
  bin.add(walnut, rb(2.02, 0.15, 1.06, -1.255, 0.23, -1.47, 0.02));
  bin.add(walnut, rb(0.06, 0.86, 1.14, -2.245, 0.57, -1.47, 0.025));
  bin.add(oak, rb(0.075, 0.045, 1.18, -2.245, 1.015, -1.47, 0.02));
  bin.add(walnut, rb(0.05, 0.3, 1.1, -0.245, 0.34, -1.47, 0.02));
  bin.add(cloth, rb(1.96, 0.22, 1.05, -1.25, 0.405, -1.47, 0.07), '#f0e4d0');
  bin.add(cloth, tube([[-2.19, 0.47, -0.94], [-1.2, 0.47, -0.94], [-0.3, 0.47, -0.94]], 0.007, 6), '#c9b79c');
  // the woven cover: nearly flat on top, rounded over the front edge, hanging in folds
  const CX0 = -1.93, CX1 = -0.265, TOP = 0.548, R = 0.045;
  const coverAt = (u: number, v: number): V3 => {
    const x = geo.lerp(CX0, CX1, u);
    const flat = BZ1 - R - (BZ0 + 0.03), arc = R * PI / 2, drop = 0.24, L = flat + arc + drop;
    const s = v * L;
    let y = TOP, z = BZ0 + 0.03 + s;
    if (s > flat + arc) {
      const d = (s - flat - arc) / drop;
      const f = Math.sin(x * 17 + Math.sin(x * 5.3) * 1.6);
      y = TOP - R - d * drop; z = BZ1 + 0.012 + f * 0.022 * d + 0.012 * d;
    } else if (s > flat) {
      const a = (s - flat) / R;
      y = TOP - R + Math.cos(a) * R; z = BZ1 - R + Math.sin(a) * (R + 0.012);
    } else {
      y += Math.sin(x * 9 + z * 4) * 0.0022 + Math.sin(x * 4 - z * 13) * 0.0022 + Math.max(0, z - (BZ1 - 0.25)) * Math.sin(x * 17) * 0.012;
    }
    return [x, y, z];
  };
  bin.add(coverMat(), surf(90, 48, (u, v) => { const p = coverAt(u, 1 - v); return p; }));
  // its side flaps and fringe
  const hemY = TOP - R - 0.24;
  for (let x = CX0 + 0.012; x < CX1; x += 0.022) {
    const p = coverAt((x - CX0) / (CX1 - CX0), 1);
    bin.add(cloth, rod([x, hemY + 0.004, p[2]], [x + (rnd() - 0.5) * 0.02, hemY - 0.055 - rnd() * 0.015, p[2] + 0.006], 0.0042, 4, 0.002), '#f1e2c4');
  }
  bin.add(cloth, tube(Array.from({ length: 24 }, (_, i) => { const p = coverAt(i / 23, 1); return [p[0], p[1] + 0.004, p[2] + 0.004] as V3; }), 0.008, 6), '#e3a23a');
  // pillow with a dent, a small cushion and a folded blanket
  const se = (c: number, p: number) => Math.sign(c) * Math.pow(Math.abs(c), p);
  const cushion = (w: number, h: number, d: number, dent: number) => geo.uvBox(surf(32, 20, (u, v) => {
    const a = u * PI * 2, b = (v - 0.5) * PI;
    const cx = se(Math.cos(b), 0.55) * se(Math.cos(a), 0.55), cz = se(Math.cos(b), 0.55) * se(Math.sin(a), 0.55);
    let y = se(Math.sin(b), 0.9) * h / 2 * (1 - 0.42 * Math.pow(Math.max(Math.abs(cx), Math.abs(cz)), 6));
    if (y > 0) y -= dent * Math.exp(-((cx - 0.05) ** 2 * 5 + cz * cz * 8));
    y += Math.sin(a * 7) * 0.004 * Math.cos(b);
    return [cx * w / 2, y, -cz * d / 2];
  }));
  const linen = fabric('room:linen', '#f6ead6');
  bin.add(linen, at(cushion(0.46, 0.17, 0.74, 0.048), -1.97, 0.6, -1.47, 0, 0.05, -0.12));
  const must = knit('room:mustard', '#dc9a36');
  bin.add(must, at(cushion(0.36, 0.13, 0.36, 0.008), -2.13, 0.76, -1.66, 0.08, 0.1, -1.25));
  bin.add(cloth, at(cushion(0.3, 0.11, 0.3, 0.006), -2.14, 0.73, -1.27, -0.05, -0.15, -1.3), '#c0553a');
  const blanket = knit('room:blanket', '#c8603f');
  for (const [dy, w, d] of [[0, 0.37, 0.99], [0.046, 0.35, 0.95]]) bin.add(blanket, at(cushion(w, 0.062, d, 0.004), -0.46, 0.576 + dy, -1.47, 0, 0.02, 0));
  for (const k of [-0.33, -0.295, 0.295, 0.33]) bin.add(cloth, tube([[-0.615, 0.632, -1.47 + k], [-0.55, 0.65, -1.47 + k], [-0.45, 0.6535, -1.47 + k], [-0.36, 0.649, -1.47 + k], [-0.3, 0.63, -1.47 + k]], 0.0055, 5), '#e8d2ac');
  for (let z = -1.93; z < -1.0; z += 0.028) bin.add(cloth, rod([-0.29, 0.585, z], [-0.245, 0.55 - rnd() * 0.02, z + (rnd() - 0.5) * 0.02], 0.0045, 4, 0.002), '#f1e2c4');

  // ------------------------------------------------------------ bedside table and its lamp
  const NX = -2.03, NZ = -0.64;
  bin.add(oak, rb(0.44, 0.04, 0.42, NX, 0.5, NZ, 0.012));
  bin.add(oak, rb(0.4, 0.16, 0.38, NX, 0.4, NZ, 0.01));
  bin.add(walnut, rb(0.34, 0.1, 0.012, NX, 0.4, NZ + 0.193, 0.004));
  bin.add(metal, sph(0.014, NX, 0.4, NZ + 0.208), '#e8b45a');
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bin.add(walnut, rod([NX + dx * 0.19, 0, NZ + dz * 0.18], [NX + dx * 0.17, 0.33, NZ + dz * 0.16], 0.014, 8, 0.02));
  bin.add(gloss, at(lathe([[0, 0], [0.065, 0], [0.085, 0.05], [0.075, 0.11], [0.025, 0.16], [0.012, 0.22], [0, 0.22]], 20), NX - 0.07, 0.52, NZ - 0.05), '#1e8c8a');
  const bedShade = mat('room:bedshade', { color: '#f6d9a8', emissive: '#ff9a3c', emi: 0.5, rough: 0.9, side: THREE.DoubleSide });
  const bedShadeMesh = geo.mesh(at(new THREE.CylinderGeometry(0.085, 0.13, 0.17, 28, 1, true), NX - 0.07, 0.81, NZ - 0.05), bedShade, { cast: false, receive: false });
  root.add(bedShadeMesh);
  for (const [r, y] of [[0.086, 0.895], [0.131, 0.725]]) bin.add(satin, at(new THREE.TorusGeometry(r, 0.006, 6, 28), NX - 0.07, y, NZ - 0.05, PI / 2), '#c0553a', { cast: false });
  // glass of water, book, glasses case
  const glassM = mat('room:glass', { color: '#cfe8ff', rough: 0.05, metal: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  root.add(geo.mesh(at(new THREE.CylinderGeometry(0.035, 0.03, 0.11, 18, 1, true), NX + 0.12, 0.575, NZ + 0.02), glassM, { cast: false }));
  bin.add(gloss, at(cyl(0.029, 0.032, 0.065, 16), NX + 0.12, 0.523, NZ + 0.02), '#9fc8e8');
  const book = (x: number, y: number, z: number, w: number, h: number, d: number, col: string, ry: number) => {
    bin.add(satin, rb(w, 0.008, d, x, y + 0.004, z, 0.003, ry), col); bin.add(satin, rb(w, 0.008, d, x, y + h - 0.004, z, 0.003, ry), col);
    bin.add(matte, rb(w - 0.012, h - 0.014, d - 0.01, x, y + h / 2, z, 0.002, ry), '#f4ead2');
    const c = Math.cos(ry), s = Math.sin(ry);
    bin.add(satin, rb(0.012, h, d, x - c * (w / 2 - 0.004), y + h / 2, z + s * (w / 2 - 0.004), 0.004, ry), col);
  };
  book(NX + 0.05, 0.52, NZ + 0.11, 0.2, 0.032, 0.14, '#c0502f', 0.18);
  bin.add(satin, rb(0.11, 0.004, 0.012, NX + 0.07, 0.554, NZ + 0.17, 0.001, 0.18), '#e3a23a');

  // ------------------------------------------------------------ window
  const frameZ = -2.19;
  for (const x of [WX0 + 0.035, (WX0 + WX1) / 2, WX1 - 0.035]) bin.add(trim, box(x === (WX0 + WX1) / 2 ? 0.05 : 0.07, WY1 - WY0, 0.06, x, (WY0 + WY1) / 2, frameZ));
  for (const y of [WY0 + 0.05, 1.72, WY1 - 0.035]) bin.add(trim, box(WX1 - WX0, y === 1.72 ? 0.045 : 0.07, 0.055, (WX0 + WX1) / 2, y, frameZ + 0.002));
  bin.add(metal, rb(0.02, 0.11, 0.02, 0.47, 1.4, -2.15, 0.006), '#e8b45a');
  bin.add(trim, rb(WX1 - WX0 + 0.14, 0.05, 0.3, 0.45, WY0 - 0.01, -2.02, 0.014));
  for (const x of [WX0 - 0.02, WX1 + 0.02]) bin.add(trim, box(0.05, WY1 - WY0 + 0.05, 0.03, x, (WY0 + WY1) / 2 + 0.02, -2.087));
  bin.add(trim, rb(WX1 - WX0 + 0.16, 0.07, 0.045, 0.45, WY1 + 0.04, -2.08, 0.012));
  const sky = skyMat();
  root.add(geo.mesh(at(geo.plane(3.4, 2.55), 0.45, 1.55, -3.0), sky, { cast: false, receive: false }));
  const snowFlake = mat('room:flake', { color: '#000000', emissive: '#e6edff', emi: 0.95 });
  const snow = snowLayers(-0.6, 1.5, 0.75, 2.35, -2.8, -2.33, 70, snowFlake);
  root.add(snow.group);
  const frost = frostMat('room:frost');
  for (const [x0, x1] of [[WX0 + 0.07, 0.425], [0.475, WX1 - 0.07]]) {
    root.add(geo.mesh(at(geo.plane(x1 - x0, 1.695 - 0.985), (x0 + x1) / 2, (1.695 + 0.985) / 2, -2.2), frost, { cast: false, receive: false }));
  }
  // snow lying on the outer sill
  bin.add(matte, tube([[WX0 + 0.08, 0.99, -2.24], [0.1, 1.005, -2.245], [0.6, 0.985, -2.24], [WX1 - 0.08, 1.0, -2.245]], 0.026, 8), '#dfe6fb', { cast: false });
  // rod and curtains
  bin.add(metal, rod([-0.62, 2.36, -1.99], [1.45, 2.36, -1.99], 0.012, 8), '#c99a58');
  for (const x of [-0.63, 1.46]) bin.add(metal, sph(0.028, x, 2.36, -1.99), '#e8b45a');
  const curtain = fabric('room:curtain', '#1f7d80', { side: THREE.DoubleSide, scale: 1.6 });
  for (const [x0, w, side] of [[-0.58, 0.34, -1], [1.14, 0.29, 1]]) {
    bin.add(curtain, surf(48, 24, (u, v) => {
      const tie = Math.exp(-((v - 0.34) ** 2) / 0.012), wid = w * (1 - 0.34 * tie);
      const x = (side < 0 ? x0 + u * wid : x0 + w - (1 - u) * wid);
      const z = -1.99 + Math.sin(u * PI * 9) * (0.028 + 0.012 * (1 - v)) * (1 - tie * 0.45) + Math.sin(u * 23 + v * 3) * 0.005;
      return [x, 0.14 + v * 2.2, z];
    }, w * 2.2, 2.2));
    const tx = side < 0 ? x0 + w * 0.33 : x0 + w * 0.67;
    bin.add(cloth, at(new THREE.TorusGeometry(w * 0.34, 0.016, 6, 20), tx, 0.89, -1.99, PI / 2, 0, 0, [1, 0.28, 1]), '#e3a23a');
  }
  // plant and mug on the sill
  const plant = (x: number, y: number, z: number, s: number, pot: string, n: number, seed: number) => {
    const r = rng(seed);
    bin.add(satin, at(lathe([[0, 0], [0.055, 0], [0.078, 0.11], [0.086, 0.112], [0.086, 0.135], [0.07, 0.135], [0.066, 0.12], [0, 0.12]], 18), x, y, z, 0, 0, 0, s), pot);
    for (let i = 0; i < n; i++) {
      const len = (0.11 + r() * 0.12) * s;
      bin.add(cloth, leaf(x, y + 0.12 * s, z, len, len * 0.24, i * 2.4, 0.55 + r() * 0.9, 0.45), ['#2f8a5a', '#48a864', '#23714f'][i % 3]);
    }
  };
  plant(1.02, 0.915, -1.99, 1.05, '#c8603f', 22, 3);
  bin.add(gloss, at(lathe([[0, 0], [0.035, 0], [0.042, 0.09], [0.036, 0.09], [0.033, 0.015], [0, 0.015]], 18), -0.05, 0.915, -1.97), '#f1e2c4');
  bin.add(gloss, at(new THREE.TorusGeometry(0.024, 0.007, 6, 14), -0.005, 0.96, -1.97), '#f1e2c4');
  book(0.2, 0.915, -1.99, 0.17, 0.028, 0.12, '#24305c', 0.1);
  // a tall floor plant in the corner by the desk
  plant(2.1, 0, -1.86, 1.9, '#e8d4b4', 18, 9);

  // ------------------------------------------------------------ desk
  const top = wood('room:desktop', '#d6a165', { rough: 0.58, scale: 0.9 });
  bin.add(top, rb(1.3, 0.04, 0.65, 1.35, 0.725, -1.0, 0.008));
  for (const [x, z] of [[0.76, -1.27], [0.76, -0.73], [1.94, -1.27], [1.94, -0.73]]) bin.add(walnut, rod([x + (x < 1 ? -0.025 : 0.025), 0, z], [x, 0.705, z], 0.018, 10, 0.028));
  bin.add(oak, box(1.18, 0.09, 0.02, 1.35, 0.66, -1.27));
  bin.add(oak, rb(0.4, 0.12, 0.55, 1.72, 0.645, -1.0, 0.006));
  bin.add(walnut, rb(0.36, 0.085, 0.012, 1.72, 0.645, -0.722, 0.003));
  bin.add(metal, rod([1.66, 0.65, -0.705], [1.78, 0.65, -0.705], 0.007), '#e8b45a');
  // lamp: base, two arms, a mustard cone
  bin.add(satin, at(lathe([[0, 0], [0.085, 0], [0.085, 0.012], [0.06, 0.028], [0, 0.03]], 24), 0.83, 0.745, -1.21), '#1e8c8a');
  bin.add(metal, rod([0.83, 0.77, -1.21], [0.78, 1.0, -1.24], 0.009), '#e8b45a');
  bin.add(metal, rod([0.78, 1.0, -1.24], [0.9, 1.16, -1.17], 0.008), '#e8b45a');
  for (const p of [[0.83, 0.775, -1.21], [0.78, 1.0, -1.24], [0.9, 1.16, -1.17]] as V3[]) bin.add(metal, sph(0.017, ...p), '#f0d090');
  const coneShade = at(lathe([[0.085, 0], [0.075, 0.03], [0.045, 0.085], [0.018, 0.105], [0, 0.108]], 24), 0, 0, 0);
  const coneIn = at(lathe([[0.001, 0.09], [0.04, 0.078], [0.078, 0.006]], 24), 0, 0, 0);
  const lampQ = (g: THREE.BufferGeometry) => at(g, 0.945, 1.07, -1.145, 0.2, 0, 0.5);
  bin.add(satin, lampQ(coneShade), '#e8a33c', { cast: false });
  const deskGlow = glow('room:deskglow', '#ffc877', 2.2);
  const dg = geo.mesh(lampQ(coneIn), deskGlow, { cast: false, receive: false }); root.add(dg);
  deskGlow.side = THREE.DoubleSide;
  // pencil cup, books, photo frame
  bin.add(gloss, at(lathe([[0, 0], [0.042, 0], [0.046, 0.1], [0.038, 0.1], [0.036, 0.012], [0, 0.012]], 20), 1.64, 0.745, -1.255), '#c0553a');
  const pencilCols = ['#e3a23a', '#2f7f82', '#c0502f', '#f1e2c4', '#5663b8', '#48a864'];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1, x = 1.64 + Math.cos(a) * 0.018, z = -1.255 + Math.sin(a) * 0.018, tx = x + Math.cos(a) * 0.028, tz = z + Math.sin(a) * 0.028, h = 0.165 + rnd() * 0.035;
    bin.add(satin, rod([x, 0.76, z], [tx, 0.745 + h, tz], 0.0048, 6), pencilCols[i]);
    bin.add(matte, rod([tx, 0.745 + h, tz], [tx + Math.cos(a) * 0.004, 0.77 + h, tz + Math.sin(a) * 0.004], 0.0048, 6, 0.0008), '#e8c48e');
  }
  book(1.855, 0.745, -1.21, 0.2, 0.035, 0.15, '#24305c', 0.06);
  book(1.86, 0.78, -1.215, 0.18, 0.03, 0.135, '#2f7f82', -0.1);
  book(1.85, 0.81, -1.21, 0.16, 0.026, 0.12, '#e3a23a', 0.14);
  // chair
  const CZ = -1.55;
  bin.add(oak, rb(0.46, 0.04, 0.42, 1.35, 0.45, CZ, 0.012));
  bin.add(cloth, rb(0.42, 0.045, 0.38, 1.35, 0.485, CZ + 0.005, 0.022), '#c0553a');
  for (const dx of [-0.19, 0.19]) {
    bin.add(walnut, rod([1.35 + dx * 1.08, 0, CZ + 0.19], [1.35 + dx, 0.44, CZ + 0.17], 0.016, 8, 0.022));
    bin.add(walnut, rod([1.35 + dx * 1.05, 0, CZ - 0.2], [1.35 + dx, 0.45, CZ - 0.18], 0.018, 8, 0.022));
    bin.add(walnut, rod([1.35 + dx, 0.45, CZ - 0.18], [1.35 + dx, 0.99, CZ - 0.24], 0.022, 8, 0.018));
  }
  bin.add(oak, rb(0.44, 0.11, 0.025, 1.35, 0.91, CZ - 0.235, 0.012));
  bin.add(oak, rb(0.4, 0.05, 0.022, 1.35, 0.7, CZ - 0.212, 0.008));

  // ------------------------------------------------------------ wall shelves: books, trophy, globe, boxes
  for (const y of [1.36, 1.83]) {
    bin.add(oak, rb(0.82, 0.035, 0.22, 1.86, y, -1.99, 0.008));
    for (const x of [1.55, 2.17]) bin.add(metal, box(0.02, 0.11, 0.018, x, y - 0.07, -2.09), '#33243c');
  }
  const bookCols = ['#c0502f', '#2f7f82', '#e3a23a', '#24305c', '#f1e2c4', '#7a3f6a', '#48785a'];
  const row = (x0: number, x1: number, y: number, seed: number) => {
    const r = rng(seed); let x = x0;
    while (x < x1) {
      const w = 0.024 + r() * 0.022, h = 0.17 + r() * 0.08, c = bookCols[r() * 7 | 0];
      bin.add(satin, rb(w - 0.003, h, 0.14, x + w / 2, y + h / 2, -2.01, 0.004), c);
      for (const k of [0.16, 0.8]) bin.add(satin, rb(w - 0.002, 0.008, 0.144, x + w / 2, y + h * k, -2.01, 0.001), '#f6e6c0');
      x += w;
    }
  };
  row(1.49, 1.77, 1.378, 11); row(1.95, 2.2, 1.848, 12);
  // trophy
  const gold = '#ffc24a';
  bin.add(walnut, rb(0.09, 0.045, 0.09, 1.57, 1.87, -1.99, 0.006));
  bin.add(metal, at(lathe([[0, 0], [0.035, 0], [0.012, 0.025], [0.012, 0.07], [0.04, 0.095], [0.062, 0.15], [0.066, 0.2], [0.058, 0.2], [0.05, 0.14], [0, 0.11]], 24), 1.57, 1.89, -1.99), gold);
  for (const s of [-1, 1]) bin.add(metal, tube([[1.57 + s * 0.06, 2.07, -1.99], [1.57 + s * 0.105, 2.055, -1.99], [1.57 + s * 0.09, 2.01, -1.99], [1.57 + s * 0.035, 1.99, -1.99]], 0.007, 6), gold);
  bin.add(gloss, sph(0.038, 1.57, 2.13, -1.99, 1, 1, 1, 14), '#fff3da');
  // globe
  bin.add(walnut, at(cyl(0.055, 0.04, 0.025, 18), 1.8, 1.848, -1.99));
  bin.add(metal, at(new THREE.TorusGeometry(0.098, 0.006, 6, 28, PI * 1.25), 1.8, 1.975, -1.99, 0, 0, -1.9), '#e8b45a');
  const globe = sph(0.085, 0, 0, 0, 1, 1, 1, 28);
  {
    const p = globe.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#2f6fb0'), b = new THREE.Color('#6ab06a');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 40, y = p.getY(i) * 40, z = p.getZ(i) * 40;
      const c = Math.sin(x * 1.3 + Math.sin(y * 1.7)) + Math.sin(z * 1.5 + x * 0.6) + Math.sin(y * 1.1 - z) > 0.55 ? b : a;
      col.set([c.r, c.g, c.b], i * 3);
    }
    globe.setAttribute('color', new THREE.BufferAttribute(col, 3));
    bin.add(satin, at(globe, 1.8, 1.975, -1.99));
  }
  // small boxes and a clock
  bin.add(matte, rb(0.19, 0.11, 0.17, 2.02, 1.435, -1.99, 0.008, -0.05), '#d8b27c');
  bin.add(matte, rb(0.2, 0.025, 0.18, 2.02, 1.5, -1.99, 0.005, -0.05), '#c0553a');
  bin.add(matte, rb(0.13, 0.08, 0.14, 2.03, 1.553, -1.99, 0.006, 0.12), '#2f7f82');
  bin.add(satin, at(cyl(0.065, 0.065, 0.045, 24), 1.85, 1.445, -1.99, PI / 2), '#1e8c8a');
  bin.add(matte, at(cyl(0.05, 0.05, 0.004, 24), 1.85, 1.445, -1.944, PI / 2), '#fbf1dc');
  bin.add(satin, rod([1.85, 1.445, -1.938], [1.875, 1.47, -1.938], 0.004), '#1b1222');
  bin.add(satin, rod([1.85, 1.445, -1.938], [1.835, 1.482, -1.938], 0.003), '#1b1222');

  // ------------------------------------------------------------ open wardrobe (built facing +z, then turned)
  {
    const WM = new THREE.Matrix4().makeRotationY(-0.96).setPosition(1.93, 0, 0.22);
    const w = (g: THREE.BufferGeometry) => g.applyMatrix4(WM);
    const wr = wood('room:ward', '#a5663a', { rot: PI / 2 }), inside = wood('room:wardin', '#d09a62', { rot: PI / 2 });
    for (const s of [-1, 1]) { bin.add(wr, w(box(0.035, 1.93, 0.48, s * 0.415, 0.985, 0))); bin.add(walnut, w(rb(0.07, 0.06, 0.07, s * 0.38, 0.03, 0.18, 0.012))); }
    bin.add(inside, w(box(0.8, 1.86, 0.02, 0, 0.99, -0.23)));
    bin.add(wr, w(rb(0.9, 0.05, 0.52, 0, 1.96, 0, 0.012)));
    for (const y of [0.075, 0.42, 0.66, 1.74]) bin.add(wr, w(box(0.8, 0.028, 0.46, 0, y, 0)));
    // the drawer, pulled out a little
    bin.add(wr, w(rb(0.78, 0.29, 0.03, 0, 0.25, 0.31, 0.008)));
    bin.add(inside, w(box(0.74, 0.2, 0.3, 0, 0.2, 0.15)));
    bin.add(metal, w(rod([-0.1, 0.27, 0.345], [0.1, 0.27, 0.345], 0.01)), '#e8b45a');
    bin.add(cloth, w(rb(0.3, 0.05, 0.1, -0.18, 0.33, 0.24, 0.022)), '#f1e2c4');
    bin.add(cloth, w(rb(0.26, 0.05, 0.1, 0.18, 0.33, 0.24, 0.022)), '#5663b8');
    // folded clothes and boxes
    const pile = (x: number, y: number, cols: string[]) => cols.forEach((c, i) => bin.add(cloth, w(rb(0.3 - i * 0.008, 0.045, 0.32, x + (i % 2) * 0.008, y + 0.023 + i * 0.047, 0.02, 0.021)), c));
    pile(-0.2, 0.434, ['#2f7f82', '#f1e2c4', '#c0502f', '#24305c']);
    pile(0.19, 0.434, ['#e3a23a', '#7a3f6a', '#dfe4f4']);
    bin.add(matte, w(rb(0.34, 0.14, 0.34, -0.19, 1.825, 0, 0.012)), '#e3a23a');
    bin.add(matte, w(rb(0.3, 0.12, 0.32, 0.2, 1.815, 0, 0.012)), '#2f7f82');
    for (const [x, c] of [[-0.2, '#f1e2c4'], [0.19, '#c0553a']] as [number, string][]) {
      bin.add(cloth, w(rb(0.13, 0.08, 0.24, x - 0.08, 0.13, 0.08, 0.035)), c);
      bin.add(cloth, w(rb(0.13, 0.08, 0.24, x + 0.08, 0.13, 0.08, 0.035)), c);
    }
    // rail, hangers, shirts and jackets
    bin.add(metal, w(rod([-0.4, 1.66, 0], [0.4, 1.66, 0], 0.014, 10)), '#cfc8d8');
    const garment = (len: number, sw: number, jacket: boolean) => {
      const s = new THREE.Shape();
      s.moveTo(-0.035, 0); s.quadraticCurveTo(0, -0.03, 0.035, 0); s.lineTo(sw / 2, -0.055); s.lineTo(sw / 2 + 0.035, -len * 0.72); s.lineTo(sw / 2 - 0.035, -len * 0.73);
      s.lineTo(sw / 2 - 0.05, -0.2); s.lineTo(sw / 2 - (jacket ? 0.04 : 0.06), -len); s.quadraticCurveTo(0, -len - 0.025, -sw / 2 + (jacket ? 0.04 : 0.06), -len);
      s.lineTo(-sw / 2 + 0.05, -0.2); s.lineTo(-sw / 2 + 0.035, -len * 0.73); s.lineTo(-sw / 2 - 0.035, -len * 0.72); s.lineTo(-sw / 2, -0.055); s.closePath();
      const g = geo.extrude(s, jacket ? 0.028 : 0.012, 0.014); g.translate(0, 0, jacket ? -0.028 : -0.02); return g;
    };
    const clothes: [string, number, boolean][] = [['#c0502f', 0.7, false], ['#f3ecdc', 0.66, false], ['#2a8a88', 0.82, true], ['#e3a23a', 0.68, false], ['#2e3a70', 0.86, true], ['#7aa6d8', 0.64, false], ['#7a3f6a', 0.8, true]];
    clothes.forEach(([col, len, jk], i) => {
      const x = -0.31 + i * 0.104, turn = 1.02 + (hashF(i) - 0.5) * 0.14;
      const put = (g: THREE.BufferGeometry) => w(at(g, x, 1.595, 0, 0, turn, 0));
      bin.add(cloth, put(garment(len, 0.36, jk)), col);
      bin.add(walnut, put(tube([[-0.17, -0.055, 0], [0, 0.008, 0], [0.17, -0.055, 0]], 0.011, 6)));
      bin.add(metal, put(tube([[0, 0.005, 0], [0, 0.05, 0], [0.018, 0.068, 0], [0.012, 0.087, 0], [-0.01, 0.075, 0]], 0.004, 5)), '#cfc8d8');
      // collar, placket and buttons
      for (const s of [-1, 1]) bin.add(cloth, put(rb(0.055, 0.022, 0.006, s * 0.03, -0.03, 0.025, 0.002, 0, -s * 0.6)), jk ? col : '#fbf4e6');
      bin.add(cloth, put(box(0.012, len - 0.12, 0.004, 0, -len / 2 - 0.04, jk ? 0.031 : 0.024)), jk ? '#e8dcc4' : '#fbf4e6');
      for (let k = 0; k < 4; k++) bin.add(gloss, put(sph(0.007, 0, -0.1 - k * 0.12, jk ? 0.036 : 0.028)), jk ? '#e8b45a' : '#3a2a40');
    });
  }
  function hashF(i: number) { return geo.hash(i, 5); }

  // ------------------------------------------------------------ rug and fringe
  const rug = surf(52, 34, (u, v) => {
    const x = 0.1 - 1.3 + u * 2.6, z = 0.6 + 0.85 - v * 1.7;
    const edge = Math.min(1, Math.min(u * 2.6, (1 - u) * 2.6, v * 1.7, (1 - v) * 1.7) / 0.02);
    return [x, 0.004 + 0.008 * edge + Math.sin(x * 23 + z * 17) * 0.0004, z];
  });
  { const m = geo.mesh(rug, rugMat(), { cast: false }); m.matrixAutoUpdate = false; m.updateMatrix(); root.add(m); }
  for (const s of [-1, 1]) for (let z = -0.235; z < 1.44; z += 0.0165) {
    const x = 0.1 + s * 1.298, j = (rnd() - 0.5) * 0.018;
    bin.add(cloth, tube([[x, 0.008, z], [x + s * 0.035, 0.006, z + j * 0.5], [x + s * (0.065 + rnd() * 0.02), 0.004, z + j]], 0.0036, 3), '#f1e2c4', { cast: false });
  }

  // ------------------------------------------------------------ pendant lamp, woven
  const PX = 0.42, PZ = 0.12;
  bin.add(walnut, rod([PX, 2.3, PZ], [PX, 2.7, PZ], 0.005, 6), undefined, { cast: false });
  bin.add(walnut, at(cyl(0.05, 0.035, 0.03, 16), PX, 2.67, PZ), undefined, { cast: false });
  const prof: [number, number][] = [[0.235, 2.0], [0.245, 2.06], [0.22, 2.15], [0.16, 2.23], [0.09, 2.28], [0.045, 2.3]];
  for (let i = 0; i < 30; i++) for (const tw of [-0.75, 0.75]) {
    bin.add(oak, tube(prof.map(([r, y], k) => { const a = i / 30 * PI * 2 + k / 5 * tw; return [PX + Math.cos(a) * r, y, PZ + Math.sin(a) * r] as V3; }), 0.0042, 3), undefined, { cast: false });
  }
  for (const [r, y] of prof) bin.add(walnut, at(new THREE.TorusGeometry(r, 0.008, 5, 40), PX, y, PZ, PI / 2), undefined, { cast: false });
  const shadeGlow = mat('room:pendglow', { color: '#6a3c1c', emissive: '#ffad52', emi: 0.85, rough: 1, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  root.add(geo.mesh(at(lathe(prof.map(([r, y]) => [r * 0.93, y]), 36), PX, 0, PZ), shadeGlow, { cast: false, receive: false }));
  const bulb = glow('room:bulb', '#ffd9a0', 3.2);
  root.add(geo.mesh(sph(0.055, PX, 2.04, PZ, 1, 1.15, 1, 16), bulb, { cast: false, receive: false }));

  // ------------------------------------------------------------ floor lamp
  const FX = -2.04, FZ = 0.12;
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; bin.add(walnut, rod([FX + Math.cos(a) * 0.21, 0, FZ + Math.sin(a) * 0.21], [FX, 1.3, FZ], 0.018, 8, 0.012)); }
  bin.add(metal, rod([FX, 1.28, FZ], [FX, 1.45, FZ], 0.01), '#e8b45a');
  const floorShade = mat('room:floorshade', { color: '#f4dcb0', emissive: '#ffa548', emi: 0.75, rough: 0.9, side: THREE.DoubleSide });
  root.add(geo.mesh(at(new THREE.CylinderGeometry(0.17, 0.22, 0.3, 32, 1, true), FX, 1.53, FZ), floorShade, { cast: false, receive: false }));
  for (const [r, y] of [[0.171, 1.68], [0.221, 1.38]]) bin.add(satin, at(new THREE.TorusGeometry(r, 0.008, 6, 36), FX, y, FZ, PI / 2), '#c0553a', { cast: false });

  // ------------------------------------------------------------ string lights over the bed
  const bulbs = glow('room:string', '#ffbe68', 3);
  const bulbGeo: THREE.BufferGeometry[] = [];
  for (const [a, b] of [[[-2.27, 2.3], [-1.55, 2.27]], [[-1.55, 2.27], [-0.98, 2.33]], [[-0.98, 2.33], [-0.42, 2.3]]] as [[number, number], [number, number]][]) {
    const at3 = (u: number): V3 => [geo.lerp(a[0], b[0], u), geo.lerp(a[1], b[1], u) - Math.sin(u * PI) * 0.17, -2.06];
    bin.add(matte, tube([0, 0.25, 0.5, 0.75, 1].map(at3), 0.003, 4), '#2a1830', { cast: false });
    for (let i = 0; i < 6; i++) { const p = at3((i + 0.5) / 6); bulbGeo.push(sph(0.016, p[0], p[1] - 0.028, p[2] + 0.008, 1, 1.3, 1, 8)); bin.add(metal, at(cyl(0.008, 0.008, 0.018, 6), p[0], p[1] - 0.016, p[2] + 0.008), '#c99a58', { cast: false }); }
  }
  root.add(geo.mesh(geo.merge(bulbGeo), bulbs, { cast: false, receive: false }));

  // ------------------------------------------------------------ poster, calendar, dombra
  bin.add(walnut, rb(0.54, 0.74, 0.022, -1.76, 1.67, -2.088, 0.008));
  root.add(geo.mesh(at(geo.plane(0.49, 0.69), -1.76, 1.67, -2.075), posterMat(), { cast: false }));
  root.add(geo.mesh(at(geo.plane(0.32, 0.48), -2.29, 1.52, -0.95, 0, PI / 2, 0), calendarMat(), { cast: false }));
  bin.add(metal, box(0.014, 0.018, 0.33, -2.29, 1.765, -0.95), '#c99a58');
  // dombra: pear-shaped body with a light soundboard, long neck with frets, two strings, two pegs
  {
    const DM = new THREE.Matrix4().makeRotationY(PI / 2).multiply(new THREE.Matrix4().makeRotationZ(-0.2)).setPosition(-2.255, 1.36, -1.55);
    const d = (g: THREE.BufferGeometry) => g.applyMatrix4(DM);
    const pear = (k: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, -0.17 * k);
      s.bezierCurveTo(0.14 * k, -0.17 * k, 0.17 * k, -0.02 * k, 0.11 * k, 0.07 * k);
      s.bezierCurveTo(0.06 * k, 0.14 * k, 0.03 * k, 0.17 * k, 0.022, 0.23 * k);
      s.lineTo(-0.022, 0.23 * k);
      s.bezierCurveTo(-0.03 * k, 0.17 * k, -0.06 * k, 0.14 * k, -0.11 * k, 0.07 * k);
      s.bezierCurveTo(-0.17 * k, -0.02 * k, -0.14 * k, -0.17 * k, 0, -0.17 * k);
      return s;
    };
    bin.add(walnut, d(at(geo.extrude(pear(1), 0.04, 0.018), 0, 0, -0.04)));
    const board = wood('room:dombra', '#e8b472', { rot: PI / 2, rough: 0.3 });
    bin.add(board, d(at(geo.extrude(pear(0.88), 0.008, 0.003), 0, -0.004, 0.028)));
    bin.add(walnut, d(rb(0.04, 0.54, 0.032, 0, 0.48, 0.012, 0.012)));
    bin.add(walnut, d(rb(0.052, 0.11, 0.028, 0, 0.8, 0.012, 0.012)));
    bin.add(satin, d(at(new THREE.TorusGeometry(0.032, 0.004, 5, 24), 0, 0.055, 0.047)), '#3a1c14');
    bin.add(matte, d(at(cyl(0.028, 0.028, 0.003, 20), 0, 0.055, 0.043, PI / 2)), '#2a120e');
    bin.add(satin, d(rb(0.075, 0.014, 0.012, 0, -0.085, 0.048, 0.003)), '#f3e3c8');
    for (const x of [-0.008, 0.008]) bin.add(metal, d(rod([x, -0.15, 0.055], [x * 0.8, 0.77, 0.033], 0.0014, 4)), '#f6ecd8');
    for (let i = 0; i < 11; i++) bin.add(metal, d(box(0.042, 0.004, 0.003, 0, 0.26 + i * 0.042 - i * i * 0.0008, 0.029)), '#d8c8b0');
    for (const s of [-1, 1]) { bin.add(walnut, d(rod([s * 0.02, 0.8 + s * 0.022, 0.012], [s * 0.066, 0.8 + s * 0.022, 0.012], 0.008))); bin.add(walnut, d(sph(0.016, s * 0.072, 0.8 + s * 0.022, 0.012, 0.7, 1, 1))); }
    for (const s of [-1, 1]) bin.add(satin, d(tube([[0, -0.015, 0.042], [s * 0.03, -0.005, 0.042], [s * 0.062, -0.022, 0.042], [s * 0.05, -0.052, 0.042], [s * 0.032, -0.04, 0.042]], 0.0035, 5)), '#8a3a22');
    bin.add(metal, d(sph(0.012, 0, 0.87, 0.0)), '#c99a58');
  }

  bin.build(root);

  // ------------------------------------------------------------ light that paints itself: lamp halos on walls, the moon's window
  const pool = (key: string, col: string, k: number, x: number, y: number, z: number, w: number, h: number, ry = 0) => {
    const m = lightMat(key, col, k, g => radial(g, 128, 128, 126));
    const q = geo.mesh(at(geo.plane(w, h), x, y, z, 0, ry, 0), m, { cast: false, receive: false }); root.add(q); return m;
  };
  const poolString = pool('room:p-string', '#ff9a40', 0.2, -1.35, 2.14, -2.094, 2.1, 0.8);
  const poolDesk = pool('room:p-desk', '#ffab50', 0.22, 0.98, 1.05, -2.093, 1.1, 1.0);
  const poolBed = pool('room:p-bed', '#ff8a34', 0.1, -2.294, 0.95, -0.69, 1.2, 1.2, PI / 2);
  const poolFloor = pool('room:p-floor', '#ff9a40', 0.12, -2.293, 1.55, 0.12, 1.5, 1.7, PI / 2);
  const cross = (g: CanvasRenderingContext2D) => {
    g.filter = 'blur(5px)'; g.fillStyle = '#fff';
    for (const [x, y, w, h] of [[34, 30, 86, 118], [136, 30, 86, 118], [34, 164, 86, 62], [136, 164, 86, 62]]) g.fillRect(x, y, w, h);
    g.filter = 'none';
  };
  const moonM = lightMat('room:moon', '#5a78ff', 0.015, cross);
  const quad = (p: V3[]) => surf(12, 12, (u, v) => {
    const a = p[0].map((c, i) => geo.lerp(c, p[1][i], u)), b = p[3].map((c, i) => geo.lerp(c, p[2][i], u));
    return a.map((c, i) => geo.lerp(c, b[i], v)) as V3;
  });
  // wound so the faces look up
  root.add(geo.mesh(quad([[-0.75, 0.0175, 0.95], [0.35, 0.0175, 1.15], [0.95, 0.0175, -0.2], [0.0, 0.0175, -0.4]]), moonM, { cast: false, receive: false }));
  root.add(geo.mesh(quad([[-1.45, 0.557, -0.99], [-0.82, 0.557, -0.96], [-0.62, 0.557, -1.82], [-1.2, 0.557, -1.85]]), moonM, { cast: false, receive: false }));

  // halos
  const halo = (key: string, col: string, op: number, p: V3, s: number) => {
    const sm = soft(key, col, op, true), sp = new THREE.Sprite(sm); sp.position.set(...p); sp.scale.set(s, s, 1); root.add(sp); return sm;
  };
  const hPend = halo('room:h-pend', '#ff9c44', 0.35, [PX, 2.07, PZ], 0.85);
  const hFloor = halo('room:h-floor', '#ff9c44', 0.14, [FX, 1.52, FZ], 0.8);
  const hDesk = halo('room:h-desk', '#ffb050', 0.3, [0.95, 1.08, -1.13], 0.38);
  const hBed = halo('room:h-bed', '#ff9438', 0.18, [NX - 0.07, 0.81, NZ - 0.05], 0.6);

  // ------------------------------------------------------------ lights
  const pend: SetLight = { id: 'pendant', pos: [PX + 0.38, 2.04, PZ - 0.1], col: '#ffc98e', i: 9, target: [-0.12, 0, -0.1], angle: 1.38, pen: 0.6, shadow: true, rim: 1.6 };
  const side: SetLight = { id: 'side', pos: [FX + 0.55, 1.55, FZ + 0.25], col: '#ffb470', i: 2.8, rim: 2 };
  // the third lamp is the desk lamp by evening and the moon through the window by night (the engine builds three lamps)
  const DESK = { pos: [0.98, 1.22, -1.12] as V3, target: [1.3, 0.745, -0.95] as V3 }, MOON = { pos: [1.0, 2.5, -2.6] as V3, target: [-0.7, 0.2, 0.1] as V3 };
  const third: SetLight = { id: 'desk', pos: DESK.pos, target: DESK.target, col: '#ffc070', i: 1.0, angle: 1.2, pen: 0.9, rim: 1.4 };

  const pal = { bg: '#241038', hemiTop: '#8478e0', hemiBot: '#6a3466', hemi: 1.75, amb: '#7E74FF', ambI: 0.07, level: 1.05, expo: 1.58, bloom: 0.4 };

  return {
    root,
    lights: [pend, side, third],
    pal,
    marks: {
      stand: [-0.35, 0, -0.1], bag: [0.35, 0, 0.35], bedEdge: [-1.1, 0, -0.82], deskSeat: [1.35, 0, -1.55], deskTop: [1.35, 0.745, -1.0],
      layRug: [0.15, 0.012, 0.7], layBed: [-1.25, 0.55, -1.45],
    },
    update(s: State) {
      const n = geo.clamp(s.night ?? 0), t = s.t ?? 0, day = 1 - n;
      pend.i = 9 * day;
      pal.expo = 1.58 - 0.22 * n;
      if (n < 0.5) { Object.assign(third, DESK); third.col = '#ffc070'; third.angle = 1.2; third.i = 1.0 * (1 - 2 * n); }
      else { Object.assign(third, MOON); third.col = '#6f8cff'; third.angle = 0.75; third.i = 10 * (2 * n - 1); }
      // the side light is the floor lamp by evening and the bedside lamp by night
      if (n < 0.5) { side.pos = [FX + 0.55, 1.55, FZ + 0.25]; side.col = '#ffaa5c'; side.i = 2.8 * (1 - 2 * n); }
      else { side.pos = [NX + 0.08, 0.9, NZ + 0.12]; side.col = '#ff9a48'; side.i = 2.2 * (2 * n - 1); }
      shadeGlow.emissiveIntensity = 0.04 + 0.8 * day; bulb.emissiveIntensity = 0.08 + 3.1 * day;
      floorShade.emissiveIntensity = 0.03 + 0.72 * day; deskGlow.emissiveIntensity = 0.05 + 2.1 * day;
      bedShade.emissiveIntensity = 0.3 + 0.75 * n; bulbs.emissiveIntensity = 2.8 * day + 0.5 * n;
      hPend.opacity = 0.35 * day; hFloor.opacity = 0.14 * day; hDesk.opacity = 0.3 * day; hBed.opacity = 0.14 + 0.28 * n;
      poolString.emissiveIntensity = 0.2 * day + 0.03; poolDesk.emissiveIntensity = 0.22 * day; poolFloor.emissiveIntensity = 0.12 * day;
      poolBed.emissiveIntensity = 0.1 + 0.14 * n; moonM.emissiveIntensity = 0.015 + 0.33 * n;
      sky.emissiveIntensity = 0.95 - 0.1 * n;
      snow.move(t);
    },
  };
};
export default build;
