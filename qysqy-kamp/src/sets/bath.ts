// The bathroom seen from where the mirror hangs: lens p(0,1.42,1.25) l(0,1.38,-0.6) f40, the hero at (0.15,0,-0.25).
// Real sizes: back wall z = -1.7, side walls x = +-2.0, ceiling 2.6; glazed tiles 0.15 m to 1.45, a border row to 1.6, plaster above;
// shower cabin 1.0 x 0.85 x 2.1 in the left corner; towel radiator 0.5 x 1.1 at the right; window 0.6 x 0.6; round lamps r 0.11;
// shelf 0.7 x 0.18; basket r 0.21 x 0.55; stone counter top 0.915, everything on it below 1.06.
// Parts: shell, border, window (frame, sill, frost, night, snow), shower (glass, profiles, head, hose, mixer, drops, bottles),
// radiator with two towels, shelf (rolled towels, bottles, trailing plant), basket, two lamps, mat, counter (tap, basin rim,
// cup with brushes, soap bottle, plant), steam.
import * as THREE from 'three';
import * as geo from '../lib/geo';
import { canvasTex, mat, wood, plaster, tiles, fabric, soft } from '../lib/tex';
import type { SetBuilder, SetLight, State, V3 } from '../types';
import { Bin, M, surf, rb, sph, rod, lightMat, radial, frostMat, snowLayers, leaf } from './room_kit';
import { skyMat, horn } from './room_art';

const { box, cyl, lathe, tube, at, rng } = geo;
const PI = Math.PI;
const Z = -1.7;

const build: SetBuilder = () => {
  const root = new THREE.Group(), bin = new Bin(), rnd = rng(19);
  const matte = M.matte(), satin = M.satin(), gloss = M.gloss(), cloth = M.cloth(), metal = M.metal();
  const sea = tiles('bath:sea', '#3fa596', '#cfe4d8', 0.15);
  const white = mat('bath:white', { color: '#f4ecdf', rough: 0.3 });
  const cream = plaster('bath:plaster', '#f0d9b6');
  const oak = wood('bath:oak', '#c48a50');
  const floor = tiles('bath:floor', '#d9c3a2', '#8c6f66', 0.3);
  bin.add(floor, box(4.0, 0.05, 3.4, 0, -0.025, 0), undefined, { cast: false });

  // ------------------------------------------------------------ walls: tiles, border, plaster; a hole for the window
  const WX0 = -0.66, WX1 = -0.08, WY0 = 1.66, WY1 = 2.24;
  const wallPart = (x0: number, x1: number, y0: number, y1: number) => {
    const lay = (a: number, b: number, m: THREE.Material, t: number) => { const lo = Math.max(y0, a), hi = Math.min(y1, b); if (hi > lo) bin.add(m, box(x1 - x0, hi - lo, t, (x0 + x1) / 2, (lo + hi) / 2, Z - 0.1 + (t - 0.2) / 2)); };
    lay(0, 1.48, sea, 0.2); lay(1.48, 1.6, white, 0.2); lay(1.6, 2.6, cream, 0.19);
  };
  wallPart(-2, WX0, 0, 2.6); wallPart(WX1, 2, 0, 2.6); wallPart(WX0, WX1, 0, WY0); wallPart(WX0, WX1, WY1, 2.6);
  for (const s of [-1, 1]) {
    bin.add(sea, box(0.2, 1.6, 3.4, s * 2.1, 0.8, 0), undefined, { cast: false });
    bin.add(cream, box(0.19, 1.0, 3.4, s * 2.105, 2.1, 0), undefined, { cast: false });
  }
  bin.add(cream, box(4.2, 0.1, 3.6, 0, 2.65, 0), undefined, { cast: false });
  bin.add(white, box(4.0, 0.06, 0.06, 0, 2.57, Z + 0.03));
  // the border row: a painted band of horns between two rails
  const band = canvasTex('bath:band', 1024, 128, g => {
    g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#1d6f6a'; g.fillRect(0, 6, 1024, 8); g.fillRect(0, 114, 1024, 8);
    for (let i = 0; i < 8; i++) {
      const x = i * 128 + 64;
      horn(g, x, 100, 74, 0, '#1d6f6a', 0.17);
      g.fillStyle = '#d98a3a'; g.beginPath(); g.moveTo(x + 64, 40); g.lineTo(x + 82, 64); g.lineTo(x + 64, 88); g.lineTo(x + 46, 64); g.fill();
      g.fillStyle = 'rgba(40,60,90,0.25)'; g.fillRect(i * 128, 0, 2, 128);
    }
  });
  band.repeat.set(4, 1);
  const bandM = mat('bath:bandm', { map: band, rough: 0.22 });
  root.add(geo.mesh(at(geo.plane(4.0, 0.12), 0, 1.54, Z + 0.006), bandM, { cast: false }));
  for (const y of [1.478, 1.604]) bin.add(gloss, rod([-2, y, Z + 0.008], [2, y, Z + 0.008], 0.012, 8), '#1d6f6a');

  // ------------------------------------------------------------ window
  const wc = (WX0 + WX1) / 2;
  root.add(geo.mesh(at(geo.plane(1.5, 1.15), wc, 1.98, Z - 0.6), skyMat(), { cast: false, receive: false }));
  const flake = mat('room:flake', { color: '#000000', emissive: '#e6edff', emi: 0.95 });
  const snow = snowLayers(WX0 - 0.08, WX1 + 0.08, 1.6, 2.35, Z - 0.5, Z - 0.22, 26, flake);
  root.add(snow.group);
  root.add(geo.mesh(at(geo.plane(WX1 - WX0, WY1 - WY0), wc, (WY0 + WY1) / 2, Z - 0.15), frostMat('bath:frost'), { cast: false, receive: false }));
  for (const x of [WX0 + 0.02, wc, WX1 - 0.02]) bin.add(white, box(x === wc ? 0.028 : 0.04, WY1 - WY0, 0.04, x, (WY0 + WY1) / 2, Z - 0.13));
  for (const y of [WY0 + 0.02, WY1 - 0.02]) bin.add(white, box(WX1 - WX0, 0.04, 0.045, wc, y, Z - 0.128));
  bin.add(oak, rb(WX1 - WX0 + 0.1, 0.035, 0.17, wc, WY0 - 0.01, Z - 0.03, 0.01));
  for (const x of [WX0 - 0.015, WX1 + 0.015]) bin.add(oak, box(0.03, WY1 - WY0 + 0.04, 0.02, x, (WY0 + WY1) / 2 + 0.01, Z + 0.004));
  bin.add(oak, box(WX1 - WX0 + 0.06, 0.035, 0.022, wc, WY1 + 0.018, Z + 0.006));
  // two little things on the sill
  bin.add(satin, at(cyl(0.035, 0.035, 0.07, 18), -0.53, 1.668, Z + 0.01), '#e3a23a');
  bin.add(matte, at(lathe([[0, 0], [0.035, 0], [0.045, 0.06], [0.038, 0.06], [0, 0.05]], 16), -0.2, 1.668, Z + 0.015), '#c8603f');
  for (let i = 0; i < 9; i++) bin.add(cloth, sph(0.022, -0.2 + Math.cos(i * 2.4) * 0.022, 1.745 + (i % 3) * 0.013, Z + 0.015 + Math.sin(i * 2.4) * 0.02, 1, 0.8, 1, 8), i % 2 ? '#4aa870' : '#2f8a5a');

  // ------------------------------------------------------------ shower cabin at the left
  const SX1 = -0.83, SZ1 = -0.93;
  bin.add(white, rb(1.18, 0.09, 0.82, (-2 + SX1) / 2, 0.045, (Z + SZ1) / 2, 0.02));
  const glassM = mat('bath:glass', { color: '#bfe6ee', rough: 0.04, metal: 0.25, transparent: true, opacity: 0.13, side: THREE.DoubleSide });
  const pane = (w: number, h: number, x: number, y: number, z: number, ry: number) => { const q = geo.mesh(at(geo.plane(w, h), x, y, z, 0, ry, 0), glassM, { cast: false }); q.renderOrder = 2; root.add(q); };
  pane(SX1 + 2, 2.0, (-2 + SX1) / 2, 1.09, SZ1, 0);
  pane(SZ1 - Z, 2.0, SX1, 1.09, (Z + SZ1) / 2, PI / 2);
  for (const [a, b] of [[[SX1, 0.09, SZ1], [SX1, 2.1, SZ1]], [[-1.42, 0.09, SZ1], [-1.42, 2.1, SZ1]], [[SX1, 0.09, Z + 0.02], [SX1, 2.1, Z + 0.02]], [[-2, 2.1, SZ1], [SX1, 2.1, SZ1]], [[SX1, 2.1, Z], [SX1, 2.1, SZ1]], [[-2, 0.1, SZ1], [SX1, 0.1, SZ1]]] as [V3, V3][]) bin.add(metal, rod(a, b, 0.014, 8), '#e6e2f0');
  bin.add(metal, rod([-0.93, 0.95, SZ1 + 0.035], [-0.93, 1.3, SZ1 + 0.035], 0.011), '#e6e2f0');
  for (const y of [0.97, 1.28]) bin.add(metal, rod([-0.93, y, SZ1], [-0.93, y, SZ1 + 0.035], 0.008), '#e6e2f0');
  // head, arm, hose and mixer on the back wall
  bin.add(metal, tube([[-1.22, 1.99, Z], [-1.22, 2.04, Z + 0.1], [-1.22, 2.0, Z + 0.24]], 0.014, 8), '#e6e2f0');
  bin.add(metal, at(cyl(0.085, 0.03, 0.04, 24), -1.22, 1.955, Z + 0.25, 0.25), '#e6e2f0');
  bin.add(metal, at(cyl(0.045, 0.045, 0.03, 20), -1.12, 1.12, Z, PI / 2), '#e6e2f0');
  bin.add(metal, rod([-1.12, 1.12, Z + 0.035], [-1.05, 1.1, Z + 0.06], 0.012), '#e6e2f0');
  bin.add(metal, tube([[-1.14, 1.1, Z + 0.03], [-1.2, 0.72, Z + 0.08], [-1.38, 0.82, Z + 0.07], [-1.36, 1.45, Z + 0.05], [-1.22, 1.94, Z + 0.02]], 0.01, 7), '#c8c4d8');
  // corner rack with bottles
  for (const y of [1.3, 1.02]) {
    bin.add(metal, box(0.34, 0.012, 0.12, -1.62, y, Z + 0.065), '#dcd8e8');
    for (let i = 0; i < 3; i++) {
      const c = ['#e3a23a', '#c0502f', '#5663b8', '#f1e2c4', '#2f7f82', '#e88aa0'][i + (y > 1.2 ? 0 : 3)], h = 0.13 + rnd() * 0.07;
      bin.add(gloss, at(lathe([[0, 0], [0.033, 0], [0.036, 0.02], [0.034, h * 0.8], [0.016, h * 0.9], [0.016, h], [0, h]], 16), -1.73 + i * 0.11, y + 0.006, Z + 0.065), c);
    }
  }
  // drops on the glass, with a few runs
  const dropM = mat('bath:drop', { color: '#e8fbff', rough: 0.05, metal: 0.2, emissive: '#5a7a90', emi: 0.35, transparent: true, opacity: 0.6 });
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 260; i++) {
      const r = 0.003 + rnd() * rnd() * 0.008, side = i % 4 === 0;
      const x = side ? SX1 + 0.002 : -1.78 + rnd() * 0.92, z = side ? Z + 0.05 + rnd() * 0.7 : SZ1 + 0.002, y = 0.5 + rnd() * 1.35;
      const g = new THREE.OctahedronGeometry(r, 1); g.scale(side ? 0.4 : 1, 1.3, side ? 1 : 0.4); g.translate(x, y, z); parts.push(g);
      if (i % 23 === 1 && !side) parts.push(rod([x, y, z], [x + 0.006, y + 0.09, z], 0.0006, 4, 0.0022));
    }
    root.add(geo.mesh(geo.merge(parts), dropM, { cast: false, receive: false }));
  }

  // ------------------------------------------------------------ towel radiator with two towels
  const RX0 = 0.85, RX1 = 1.37, RZ = Z + 0.09;
  for (const x of [RX0, RX1]) {
    bin.add(metal, rod([x, 0.45, RZ], [x, 1.56, RZ], 0.019, 10), '#e6e2f0');
    for (const y of [0.55, 1.46]) bin.add(metal, rod([x, y, Z], [x, y, RZ], 0.012), '#e6e2f0');
  }
  for (const y of [0.52, 0.6, 0.68, 0.76, 0.93, 1.01, 1.09, 1.26, 1.34, 1.42, 1.5]) bin.add(metal, rod([RX0, y, RZ], [RX1, y, RZ], 0.011, 8), '#e6e2f0');
  const towel = (key: string, col: string, stripe: string, x0: number, w: number, y: number, front: number, back: number) => {
    const m = fabric(key, col, { side: THREE.DoubleSide, scale: 0.7 });
    const R = 0.034;
    const path = (s: number): [number, number] => {   // s: metres from the front hem, over the bar, to the back hem; returns [y, z]
      const arc = R * PI;
      if (s < front) return [y - front + s, RZ + R + (front - s) * 0.03];
      if (s < front + arc) { const a = (s - front) / R; return [y + Math.sin(a) * R, RZ + Math.cos(a) * R]; }
      return [y - (s - front - arc), RZ - R];
    };
    const L = front + R * PI + back;
    const at_ = (u: number, v: number, lift: number): V3 => {
      const [py, pz] = path(v * L), hang = Math.max(0, Math.min(1, (front - v * L) / front));
      return [x0 + u * w + Math.sin(u * 9) * 0.004 * hang, py, pz + Math.sin(u * PI * 3.4 + 0.6) * 0.012 * hang + lift];
    };
    for (const lift of [0, 0.012]) bin.add(m, surf(20, 36, (u, v) => at_(u, v, lift), w, L));
    for (const u of [0.012, 0.988]) bin.add(m, tube(Array.from({ length: 20 }, (_, i) => at_(u, i / 19, 0.006)), 0.008, 5));
    bin.add(m, tube(Array.from({ length: 12 }, (_, i) => at_(i / 11, 0, 0.006)), 0.009, 5));
    for (const d of [0.07, 0.105]) bin.add(cloth, surf(20, 1, (u, v) => at_(u, (d + v * 0.018) / L, 0.0145)), stripe);
  };
  towel('bath:towelA', '#f4e2c6', '#1e8c8a', 0.89, 0.2, 1.5, 0.5, 0.32);
  towel('bath:towelB', '#e08a5c', '#f6e6c0', 1.13, 0.2, 1.09, 0.42, 0.28);

  // ------------------------------------------------------------ shelf with rolled towels, bottles, a trailing plant
  const SY = 1.77;
  bin.add(oak, rb(0.72, 0.032, 0.19, 1.04, SY, Z + 0.095, 0.008));
  for (const x of [0.73, 1.35]) bin.add(metal, tube([[x, SY - 0.13, Z], [x, SY - 0.02, Z + 0.02], [x, SY - 0.02, Z + 0.15]], 0.008, 6), '#c99a58');
  const roll = (x: number, y: number, col: string) => {
    bin.add(cloth, at(cyl(0.058, 0.058, 0.17, 24), x, y, Z + 0.02, PI / 2), col);
    const pts: V3[] = [];
    for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 5, r = 0.008 + i / 40 * 0.047; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, Z + 0.193]); }
    bin.add(cloth, tube(pts, 0.0048, 4), '#fff4e0');
  };
  roll(0.77, SY + 0.075, '#2f9a92'); roll(0.89, SY + 0.075, '#f1e2c4'); roll(0.83, SY + 0.178, '#e3a23a');
  for (const [x, h, c] of [[1.02, 0.19, '#c0502f'], [1.1, 0.14, '#5663b8'], [1.175, 0.11, '#f1e2c4']] as [number, number, string][]) {
    bin.add(gloss, at(lathe([[0, 0], [0.032, 0], [0.036, 0.015], [0.036, h * 0.72], [0.014, h * 0.84], [0.014, h], [0, h]], 18), x, SY + 0.016, Z + 0.09), c);
    bin.add(satin, at(cyl(0.017, 0.017, 0.022, 12), x, SY + 0.016 + h, Z + 0.09), '#fff4e0');
  }
  const PX = 1.29;
  bin.add(satin, at(lathe([[0, 0], [0.045, 0], [0.065, 0.1], [0.058, 0.1], [0, 0.085]], 20), PX, SY + 0.016, Z + 0.1), '#e8d4b4');
  for (let i = 0; i < 14; i++) bin.add(cloth, leaf(PX, SY + 0.1, Z + 0.1, 0.09 + rnd() * 0.06, 0.028, i * 2.4, 0.5 + rnd() * 0.8, 0.4), ['#2f8a5a', '#48a864', '#23714f'][i % 3]);
  for (const [dx, len] of [[-0.03, 0.42], [0.05, 0.6], [0.09, 0.3]]) {
    const vine = (u: number): V3 => [PX + dx + Math.sin(u * 7 + dx * 30) * 0.025, SY + 0.11 - u * len + (u < 0.12 ? Math.sin(u / 0.12 * PI) * 0.03 : 0), Z + 0.1 + Math.min(1, u * 6) * 0.11];
    bin.add(matte, tube([0, 0.12, 0.3, 0.5, 0.75, 1].map(vine), 0.003, 4), '#2f7a4c');
    for (let i = 1; i < len * 28; i++) { const p = vine(i / (len * 28)); bin.add(cloth, leaf(p[0], p[1], p[2], 0.04 + rnd() * 0.02, 0.017, (i % 2 ? 1 : -1) * 1.2, -0.3, 0.2), i % 3 ? '#48a864' : '#2f8a5a'); }
  }

  // ------------------------------------------------------------ laundry basket with a sleeve over the rim, and the mat
  const BX = 0.66, BZ = -1.42;
  bin.add(matte, at(lathe([[0, 0], [0.17, 0], [0.215, 0.55], [0.19, 0.55], [0.15, 0.04]], 28), BX, 0, BZ), '#c49058');
  for (let y = 0.04; y < 0.54; y += 0.042) bin.add(matte, at(new THREE.TorusGeometry(0.17 + y / 0.55 * 0.045 + 0.003, 0.012, 5, 32), BX, y, BZ, PI / 2), (y * 24 | 0) % 2 ? '#a9743e' : '#d6a56a');
  for (let i = 0; i < 6; i++) bin.add(cloth, sph(0.09, BX + Math.cos(i) * 0.08, 0.53 + (i % 2) * 0.025, BZ + Math.sin(i) * 0.08, 1, 0.55, 1, 12), ['#7aa6d8', '#f1e2c4', '#c0502f'][i % 3]);
  bin.add(cloth, tube([[BX - 0.05, 0.55, BZ], [BX - 0.14, 0.6, BZ + 0.14], [BX - 0.16, 0.45, BZ + 0.23], [BX - 0.17, 0.28, BZ + 0.22]], 0.036, 8), '#7aa6d8');
  const matM = fabric('bath:mat', '#e3a23a', { scale: 2.5 });
  bin.add(matM, rb(0.9, 0.02, 0.55, 0.0, 0.012, -0.62, 0.009), undefined, { cast: false });

  // ------------------------------------------------------------ two round milk-glass lamps
  const milk = mat('bath:milk', { color: '#fff1d8', emissive: '#ffcf8e', emi: 1.25, rough: 0.25 });
  const LAMPS: V3[] = [[-0.77, 1.88, Z + 0.12], [0.55, 1.88, Z + 0.12]];
  for (const p of LAMPS) {
    root.add(geo.mesh(sph(0.095, p[0], p[1], p[2], 1, 1, 0.9, 24), milk, { cast: false, receive: false }));
    bin.add(metal, at(cyl(0.065, 0.065, 0.025, 28), p[0], p[1], Z, PI / 2), '#e8b45a', { cast: false });
    bin.add(metal, rod([p[0], p[1], Z], [p[0], p[1], p[2] - 0.05], 0.022), '#e8b45a', { cast: false });
    bin.add(metal, at(new THREE.TorusGeometry(0.096, 0.008, 6, 36), p[0], p[1], p[2] - 0.035), '#e8b45a', { cast: false });
  }

  // ------------------------------------------------------------ the counter in front of him (soft in the picture)
  const stone = canvasTex('bath:stone', 512, 512, (g, r) => {
    g.fillStyle = '#e4d8cc'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(120,90,110,0.35)', 'rgba(255,250,240,0.7)', 'rgba(180,140,110,0.4)'][i % 3]; g.beginPath(); g.arc(r() * 512, r() * 512, 0.8 + r() * r() * 4, 0, 7); g.fill(); }
  });
  stone.repeat.set(1.5, 1.5);
  const stoneM = mat('bath:stonem', { map: stone, rough: 0.2 });
  bin.add(stoneM, rb(2.0, 0.055, 0.3, 0, 0.887, 0.03, 0.014), undefined, { cast: false });
  bin.add(oak, box(1.9, 0.78, 0.24, 0, 0.47, 0.0), undefined, { cast: false });
  const CT = 0.915;
  // tap
  bin.add(metal, at(cyl(0.026, 0.02, 0.045, 18), -0.36, CT, -0.05), '#e6e2f0');
  bin.add(metal, tube([[-0.36, CT + 0.03, -0.05], [-0.36, CT + 0.11, -0.05], [-0.33, CT + 0.135, -0.01], [-0.29, CT + 0.11, 0.03]], 0.015, 10), '#e6e2f0');
  bin.add(metal, rod([-0.36, CT + 0.05, -0.05], [-0.43, CT + 0.085, -0.05], 0.008), '#e6e2f0');
  bin.add(white, at(new THREE.TorusGeometry(0.14, 0.012, 8, 36), -0.22, CT, 0.06, PI / 2, 0, 0, [1, 0.6, 1]), undefined, { cast: false });
  // cup with brushes
  bin.add(gloss, at(lathe([[0, 0], [0.038, 0], [0.043, 0.09], [0.035, 0.09], [0.033, 0.012], [0, 0.012]], 22), 0.52, CT, -0.01), '#1e8c8a');
  for (const [dx, c, h] of [[-0.035, '#e3a23a', 0.175], [0.032, '#e88aa0', 0.16]] as [number, string, number][]) {
    bin.add(satin, rod([0.52, CT + 0.02, -0.01], [0.52 + dx, CT + h, -0.015], 0.0065, 8), c);
    bin.add(satin, rb(0.012, 0.04, 0.012, 0.52 + dx * 1.12, CT + h + 0.014, -0.015, 0.004, 0, -dx * 6), c);
    bin.add(matte, rb(0.014, 0.028, 0.014, 0.52 + dx * 1.12, CT + h + 0.016, -0.003, 0.003, 0, -dx * 6), '#ffffff');
  }
  // soap bottle with a pump
  bin.add(gloss, at(lathe([[0, 0], [0.04, 0], [0.047, 0.02], [0.046, 0.085], [0.018, 0.108], [0.016, 0.122], [0, 0.122]], 22), -0.66, CT, -0.01), '#e8a33c');
  bin.add(metal, rod([-0.66, CT + 0.12, -0.01], [-0.66, CT + 0.148, -0.01], 0.006), '#e6e2f0');
  bin.add(metal, tube([[-0.66, CT + 0.145, -0.01], [-0.63, CT + 0.148, -0.005], [-0.615, CT + 0.138, -0.003]], 0.007, 7), '#e6e2f0');
  // plant
  bin.add(satin, at(lathe([[0, 0], [0.04, 0], [0.055, 0.07], [0.048, 0.07], [0, 0.06]], 20), 0.72, CT, 0.0), '#f1e2c4');
  for (let i = 0; i < 16; i++) bin.add(cloth, leaf(0.72, CT + 0.06, 0.0, 0.07 + rnd() * 0.045, 0.022, i * 2.4, 0.6 + rnd() * 0.8, 0.35), ['#2f8a5a', '#48a864', '#6ac07a'][i % 3]);

  bin.build(root);

  // ------------------------------------------------------------ glows and steam
  for (const [i, p] of LAMPS.entries()) {
    const m = lightMat('bath:pool' + i, '#ffb066', 0.32, g => radial(g, 128, 128, 126));
    root.add(geo.mesh(at(geo.plane(1.15, 1.15), p[0], p[1], Z + 0.012), m, { cast: false, receive: false }));
    const sp = new THREE.Sprite(soft('bath:halo', '#ffc078', 0.34, true)); sp.position.set(p[0], p[1], p[2] + 0.09); sp.scale.set(0.55, 0.55, 1); root.add(sp);
  }
  const wisps: { s: THREE.Sprite; x: number; z: number; ph: number; v: number }[] = [];
  const steam = soft('bath:steam', '#e6dcff', 0.075);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(steam); root.add(s);
    wisps.push({ s, x: [-1.35, -1.05, -0.7, 0.75, -1.5, -0.9, 0.95, -1.2, 0.6][i], z: -1.25 + (i % 3) * 0.12, ph: geo.hash(i, 3), v: 0.07 + geo.hash(i, 4) * 0.05 });
  }

  const key: SetLight = { id: 'key', pos: [-0.55, 2.45, 0.35], col: '#ffe2bd', i: 7.5, target: [0.15, 0.8, -1.2], angle: 1.15, pen: 0.8, shadow: true, rim: 0.8 };
  const lampL: SetLight = { id: 'lampL', pos: [LAMPS[0][0] + 0.03, 1.86, Z + 0.34], col: '#ffb972', i: 1.3, rim: 2 };
  const lampR: SetLight = { id: 'lampR', pos: [LAMPS[1][0] - 0.03, 1.86, Z + 0.34], col: '#ffb972', i: 1.3, rim: 2 };

  return {
    root,
    lights: [key, lampL, lampR],
    pal: { bg: '#2a1c48', hemiTop: '#9a92f0', hemiBot: '#7a4a86', hemi: 0.85, amb: '#9a8cff', ambI: 0.07, level: 1.05, expo: 1.05, bloom: 0.4 },
    marks: { stand: [0.15, 0, -0.25] },
    update(s: State) {
      const t = s.t ?? 0;
      snow.move(t);
      for (const w of wisps) {
        const u = (t * w.v + w.ph) % 1, size = 0.18 + u * 0.42, fade = Math.sin(u * PI);
        w.s.position.set(w.x + Math.sin(t * 0.8 + w.ph * 8) * 0.07 * u, 0.6 + u * 1.3, w.z);
        w.s.scale.set(size * 0.75 * fade, size * 1.3 * fade, 1);
      }
    },
  };
};
export default build;
