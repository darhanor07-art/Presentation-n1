// Everything round the tree. Real sizes (m): hedge 1.1-1.5 high at z -6.3 (soft and even behind the swing); picket fence 1.0 at z -5, only outside
// the calm middle; a small house 4.6 x 2.9 + gable at x -11.4, z -10.4, two windows and a door, chimney; round table 1.1 across, 0.74 high, with a
// cloth, a jug, two cups and apples, two stools; a bicycle (wheels 0.66) by the right fence, front wheel turning; a washing line 3 m at 1.75 with a
// sheet, two shirts, a towel and socks; flower beds; five garden trees 4-6 high; two strings of bulbs; a cat on the fence; fireflies, floating seeds, smoke.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { at, box, cyl, lathe, rbox, rng, tube, smooth } from '../lib/geo';
import { canvasTex, mat, planks, wood, fabric, plaster } from '../lib/tex';
import { windy, windyShadow } from '../lib/wind';
import { TAU, turns, frac, type Clock } from '../lib/loop';
import { Bin, V, leafTex, limb, sprites, noise3 } from './yard_kit';
import type { Mood } from './yard_light';
import type { V3 } from '../types';

type G = THREE.BufferGeometry;

export function makeProps(root: THREE.Group) {
  const bin = new Bin(), far = new Bin(), r = rng(808);
  const paint = mat('yardPaint', { vc: true, rough: 0.6 }), cloth = mat('yardCloth', { vc: true, rough: 0.9, side: THREE.DoubleSide });
  const timber = wood('yardTimber', '#d09058', { vc: true, rot: Math.PI / 2, rough: 0.7 }), stone = mat('yardStone', { vc: true, rough: 0.9 });
  const rod = (m: THREE.Material, a: V3, b: V3, rad: number, col: string, b_ = bin) => b_.add(m, tube([a, b], rad, 6), col);

  // ------------------------------------------------ hedge and its leaves
  const hedgeZ = (x: number) => -6.4 - 0.5 * Math.sin(x * 0.33 + 1);
  const hedgeH = (x: number) => 1.02 + 0.22 * Math.sin(x * 1.3) * Math.sin(x * 0.47 + 2) + (Math.abs(x + 1) > 6 ? 0.2 : 0);
  const hm = mat('yardHedge', { vc: true, rough: 0.95, emissive: '#0c1408' });
  const hedgeLeaf: { p: THREE.Vector3; s: number; up: number }[] = [];
  for (let x = -8.6; x < 10.5; x += 0.55) {
    const h = hedgeH(x), z = hedgeZ(x), g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.3 * (noise3(p.getX(i) * 2.4 + x, p.getY(i) * 2.4, p.getZ(i) * 2.4) - 0.5); p.setXYZ(i, p.getX(i) * 0.55 * k, p.getY(i) * h * 0.68 * k, p.getZ(i) * 0.5 * k); }
    g.computeVertexNormals(); g.translate(x, h * 0.45, z);
    bin.add(hm, g, '#3c6638');
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.28, e = Math.asin(r() * 1.3 - 0.3), d = V(Math.cos(a) * Math.cos(e) * 0.6, Math.sin(e) * h * 0.72, Math.abs(Math.sin(a)) * Math.cos(e) * 0.56);
      hedgeLeaf.push({ p: V(x + d.x, Math.max(0.05, h * 0.46 + d.y), z + d.z), s: 0.2 + r() * 0.13, up: (h * 0.46 + d.y) / h });
    }
  }

  // ------------------------------------------------ picket fence
  const fence = (x0: number, x1: number, z0: number, z1: number) => {
    const n = Math.round((x1 - x0) / 0.19);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, H = 0.9 + 0.04 * Math.sin(i * 1.7);
      const s = new THREE.Shape(); s.moveTo(-0.045, 0); s.lineTo(0.045, 0); s.lineTo(0.045, H - 0.07); s.quadraticCurveTo(0.04, H - 0.01, 0, H + 0.02); s.quadraticCurveTo(-0.04, H - 0.01, -0.045, H - 0.07); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 4 }); g.translate(x, 0.04, z);
      bin.add(timber, g, ['#e8d4c0', '#dcc4b4', '#f0e0c8'][i % 3]);
    }
    for (const y of [0.28, 0.72]) rod(timber, [x0, y, z0 - 0.02], [x1, y, z1 - 0.02], 0.028, '#c8a890');
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 3) { const u = (x - x0) / (x1 - x0), z = z0 + (z1 - z0) * u; bin.add(timber, at(rbox(0.11, 1.08, 0.11, 0.02, 1), x, 0.54, z - 0.03), '#c8a48c'); bin.add(timber, at(new THREE.SphereGeometry(0.075, 12, 8), x, 1.11, z - 0.03), '#e0c4a8'); }
  };
  fence(3.9, 9.4, -5.0, -5.3);
  fence(-12.6, -8.2, -5.4, -4.9);

  // ------------------------------------------------ the house
  const HX = -11.4, HZ = -10.4, RY = 0.3, house = new Bin(), winPos: V3[] = [];
  const T = (g: G) => at(g, HX, 0, HZ, 0, RY);
  const wallM = plaster('yardWall', '#e8c9a4', { vc: true }), roofM = planks('yardRoof', '#a8503c', 0.16, { vc: true, rough: 0.7 }), trimM = wood('yardTrim', '#f0e4d4', { vc: true });
  house.add(wallM, T(box(4.6, 2.9, 3.2, 0, 1.45, -1.6)));
  house.add(stone, T(box(4.72, 0.34, 3.3, 0, 0.17, -1.6)), '#8c7884');
  const gable = new THREE.Shape(); gable.moveTo(-2.3, 0); gable.lineTo(2.3, 0); gable.lineTo(0, 1.55); gable.closePath();
  house.add(wallM, T(new THREE.ExtrudeGeometry(gable, { depth: 3.2, bevelEnabled: false }).translate(0, 2.9, -3.2)), '#e0b890');
  const slope = Math.atan2(1.55, 2.3), sl = Math.hypot(2.3, 1.55) + 0.34;
  for (const s of [-1, 1]) {
    house.add(roofM, T(at(box(sl, 0.12, 3.7), s * (1.15 + 0.13), 2.9 + 0.775 - 0.02, -1.6, 0, 0, -s * slope)));
    house.add(trimM, T(at(box(sl, 0.1, 0.08), s * (1.15 + 0.13), 2.9 + 0.775 - 0.1, 0.28, 0, 0, -s * slope)));
  }
  house.add(roofM, T(box(0.18, 0.12, 3.75, 0, 4.52, -1.6)), '#c87060');
  house.add(wallM, T(box(0.42, 1.3, 0.42, 1.25, 4.0, -2.2)), '#b86850');
  house.add(stone, T(box(0.52, 0.12, 0.52, 1.25, 4.7, -2.2)), '#70585c');
  const winTex = canvasTex('yard:win', 256, 256, g => {
    const gr = g.createRadialGradient(150, 110, 10, 128, 128, 210); gr.addColorStop(0, '#fff0c0'); gr.addColorStop(0.45, '#ffc060'); gr.addColorStop(1, '#b0582c'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#c85038';
    for (const s of [0, 1]) { g.save(); if (s) { g.translate(256, 0); g.scale(-1, 1); } g.beginPath(); g.moveTo(0, 0); g.lineTo(100, 0); g.bezierCurveTo(70, 90, 30, 130, 26, 256); g.lineTo(0, 256); g.fill(); g.strokeStyle = '#8a3030'; g.lineWidth = 5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 24, 0); g.quadraticCurveTo(i * 12, 100, i * 6, 256); g.stroke(); } g.restore(); }
    g.fillStyle = '#6a3020'; g.beginPath(); g.ellipse(160, 190, 26, 20, 0, 0, 7); g.fill(); g.fillRect(146, 195, 30, 30); g.fillRect(0, 222, 256, 34);
    g.fillStyle = '#487038'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(140 + i * 6, 175 - (i % 3) * 14, 7, 15, i - 4, 0, 7); g.fill(); }
  });
  const wm = new THREE.MeshStandardMaterial({ map: winTex, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 1, roughness: 0.3 }); wm.name = 'yardWindow';
  const panes: G[] = [];
  const win = (x: number, y: number, w: number, h: number) => {
    panes.push(T(at(new THREE.PlaneGeometry(w, h), x, y, 0.012)));
    for (const s of [-1, 1]) { house.add(trimM, T(box(w + 0.16, 0.08, 0.07, x, y + s * (h / 2 + 0.04), 0.03))); house.add(trimM, T(box(0.08, h, 0.07, x + s * (w / 2 + 0.04), y, 0.03))); }
    house.add(trimM, T(box(0.045, h, 0.04, x, y, 0.03))); house.add(trimM, T(box(w, 0.045, 0.04, x, y + h * 0.16, 0.03)));
    for (const s of [-1, 1]) { house.add(trimM, T(box(0.3, h + 0.08, 0.05, x + s * (w / 2 + 0.25), y, 0.03)), '#5878a8'); for (let k = 0; k < 6; k++) house.add(trimM, T(box(0.22, 0.03, 0.03, x + s * (w / 2 + 0.25), y - h * 0.38 + k * h * 0.15, 0.065)), '#7898c0'); }
    house.add(trimM, T(box(w + 0.2, 0.16, 0.2, x, y - h / 2 - 0.16, 0.11)), '#b87850');
    for (let k = 0; k < 16; k++) house.add(paint, T(at(new THREE.SphereGeometry(0.05 + 0.02 * r(), 7, 5), x - w / 2 + (k + 0.5) * w / 16, y - h / 2 - 0.06 + r() * 0.05, 0.16)), k % 2 ? '#e05860' : '#58903c');
    winPos.push([HX + Math.cos(RY) * x, y, HZ - Math.sin(RY) * x]);
  };
  win(0.95, 1.55, 1.05, 1.0); win(-1.35, 1.55, 0.8, 1.0); win(0, 3.45, 0.5, 0.55);
  house.add(timber, T(box(0.84, 1.9, 0.08, -0.28, 0.95, 0.01)), '#8a4a3c');
  house.add(trimM, T(box(1.0, 0.1, 0.12, -0.28, 1.95, 0.03)));
  house.add(paint, T(at(new THREE.SphereGeometry(0.035, 8, 6), -0.0, 0.95, 0.09)), '#e8b848');
  house.add(stone, T(box(1.2, 0.14, 0.5, -0.28, 0.07, 0.25)), '#a09098');
  house.flush(root);
  root.add(new THREE.Mesh(mergeGeometries(panes, false)!, wm));

  // ------------------------------------------------ table, stools, jug, cups
  {
    const tx = -4.95, tz = -2.5;
    const L = (pts: [number, number][], x: number, y: number, z: number, col: string, m: THREE.Material = paint, seg = 24) => bin.add(m, at(lathe(pts, seg), x, y, z), col);
    bin.add(timber, at(cyl(0.56, 0.56, 0.045, 40), tx, 0.695, tz), '#e0a870');
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6; rod(timber, [tx + Math.cos(a) * 0.45, 0, tz + Math.sin(a) * 0.45], [tx + Math.cos(a) * 0.12, 0.7, tz + Math.sin(a) * 0.12], 0.03, '#b07850'); }
    const top = new THREE.CircleGeometry(0.58, 48).rotateX(-Math.PI / 2).translate(tx, 0.743, tz);
    bin.add(cloth, top, '#f4e4d0');
    const skirt = new THREE.CylinderGeometry(0.58, 0.64, 0.2, 48, 3, true), p = skirt.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = (0.1 - p.getY(i)) / 0.2; p.setXYZ(i, p.getX(i) * (1 + 0.06 * k * Math.sin(a * 11)), p.getY(i) - 0.025 * k * Math.sin(a * 11), p.getZ(i) * (1 + 0.06 * k * Math.sin(a * 11))); }
    skirt.computeVertexNormals(); bin.add(cloth, skirt.translate(tx, 0.645, tz), '#f4e4d0');
    for (const [y, col] of [[0.605, '#d85848'], [0.575, '#d85848']] as [number, string][]) bin.add(paint, at(new THREE.TorusGeometry(0.615 + (0.605 - y) * 0.3, 0.008, 4, 48), tx, y, tz, Math.PI / 2), col);
    L([[0.001, 0], [0.085, 0], [0.12, 0.07], [0.115, 0.15], [0.065, 0.22], [0.075, 0.28], [0.06, 0.28], [0.052, 0.22]], tx - 0.12, 0.745, tz - 0.05, '#5c8cd0');
    bin.add(paint, tube([[tx - 0.21, 0.99, tz - 0.05], [tx - 0.3, 0.93, tz - 0.05], [tx - 0.28, 0.84, tz - 0.05], [tx - 0.22, 0.82, tz - 0.05]], 0.016, 7), '#5c8cd0');
    bin.add(paint, at(cyl(0.122, 0.122, 0.02, 24), tx - 0.12, 0.84, tz - 0.05), '#f4ead8');
    for (const [dx, dz, col] of [[0.2, 0.18, '#f0b040'], [-0.3, 0.24, '#e86860']] as [number, number, string][]) {
      L([[0.001, 0], [0.045, 0], [0.055, 0.09], [0.046, 0.09], [0.04, 0.02]], tx + dx, 0.745, tz + dz, col);
      bin.add(paint, at(new THREE.TorusGeometry(0.028, 0.008, 6, 14), tx + dx + 0.065, 0.795, tz + dz), col);
    }
    L([[0.001, 0], [0.1, 0], [0.17, 0.05], [0.155, 0.05], [0.09, 0.012]], tx + 0.22, 0.745, tz - 0.16, '#f4ead8');
    for (let i = 0; i < 5; i++) bin.add(paint, at(new THREE.SphereGeometry(0.052, 14, 10), tx + 0.22 + Math.cos(i * 1.6) * 0.07 * (i < 4 ? 1 : 0), 0.8 + (i === 4 ? 0.06 : 0), tz - 0.16 + Math.sin(i * 1.6) * 0.07 * (i < 4 ? 1 : 0), 0, 0, 0, [1, 0.92, 1]), ['#d84838', '#e8a030', '#c83848', '#b8c040', '#e05838'][i]);
    for (const [sx, sz] of [[tx - 0.95, tz + 0.1], [tx + 0.8, tz - 0.45]]) {
      bin.add(timber, at(cyl(0.2, 0.2, 0.05, 24), sx, 0.42, sz), '#d89860');
      for (let i = 0; i < 3; i++) { const a = i * 2.09; rod(timber, [sx + Math.cos(a) * 0.19, 0, sz + Math.sin(a) * 0.19], [sx + Math.cos(a) * 0.1, 0.43, sz + Math.sin(a) * 0.1], 0.024, '#a87048'); }
    }
  }

  // ------------------------------------------------ bicycle by the right fence
  const wheels: THREE.Group[] = [];
  {
    const BX = 4.55, BZ = -3.9, R = 0.32, teal = '#2c98a0', steel = '#c8c4d8', black = '#2c2030';
    const P = (x: number, y: number): V3 => [BX + x, y, BZ];
    for (const [i, wx] of [-0.53, 0.53].entries()) {
      const w = new THREE.Group(), wb = new Bin();
      wb.add(paint, new THREE.TorusGeometry(R, 0.024, 10, 48), black);
      wb.add(paint, new THREE.TorusGeometry(R - 0.035, 0.01, 6, 48), steel);
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; wb.add(paint, tube([[0, 0, (k % 2) * 0.02 - 0.01], [Math.cos(a) * (R - 0.035), Math.sin(a) * (R - 0.035), 0]], 0.0028, 4), steel); }
      wb.add(paint, at(cyl(0.028, 0.028, 0.08, 12), 0, 0, -0.04, Math.PI / 2), steel);
      wb.add(paint, box(0.05, 0.018, 0.012, 0, R * 0.62, 0.008), '#ff9830');
      wb.flush(w); w.children.forEach(c => { c.matrixAutoUpdate = true; });
      w.position.set(BX + wx, R + 0.02 + (i ? 0.05 : 0), BZ); root.add(w); wheels.push(w);
      bin.add(paint, at(new THREE.TorusGeometry(R + 0.045, 0.016, 6, 30, Math.PI * (i ? 0.75 : 0.9)), BX + wx, R + 0.02 + (i ? 0.05 : 0), BZ, 0, 0, i ? 0.35 : 0.5), teal);
    }
    const bb = P(-0.07, 0.32), seat = P(-0.2, 0.76), head = P(0.34, 0.78), rear = P(-0.53, 0.34), front = P(0.53, 0.39);
    for (const [a, b] of [[bb, seat], [seat, head], [bb, head], [rear, bb], [rear, seat]] as [V3, V3][]) rod(paint, a, b, 0.018, teal);
    rod(paint, head, front, 0.016, teal); rod(paint, head, P(0.3, 0.9), 0.016, steel); rod(paint, seat, P(-0.23, 0.86), 0.014, steel);
    bin.add(paint, at(new THREE.SphereGeometry(0.06, 14, 8), BX - 0.24, 0.88, BZ, 0, 0, 0, [1.8, 0.5, 0.9]), '#7a3c30');
    bin.add(paint, tube([[BX + 0.2, 0.94, BZ + 0.2], [BX + 0.3, 0.9, BZ + 0.08], [BX + 0.3, 0.9, BZ - 0.08], [BX + 0.2, 0.94, BZ - 0.2]], 0.013, 6), steel);
    bin.add(paint, at(new THREE.TorusGeometry(0.09, 0.012, 6, 24), ...bb), steel); rod(paint, bb, P(0.03, 0.2), 0.012, steel); bin.add(paint, box(0.09, 0.025, 0.07, BX + 0.04, 0.2, BZ + 0.05), black);
    for (let k = 0; k < 9; k++) rod(timber, [BX + 0.52 + k * 0.028, 0.72, BZ + 0.1], [BX + 0.5 + k * 0.036, 0.94, BZ + 0.14], 0.008, '#d8a868');
    for (const y of [0.72, 0.83, 0.94]) rod(timber, [BX + 0.51, y, BZ + 0.1 + (y - 0.72) * 0.18], [BX + 0.79, y, BZ + 0.1 + (y - 0.72) * 0.18], 0.012, '#b88850');
    for (let k = 0; k < 14; k++) bin.add(paint, at(new THREE.SphereGeometry(0.035, 7, 5), BX + 0.54 + r() * 0.23, 0.95 + r() * 0.08, BZ + 0.05 + r() * 0.1), ['#ffd048', '#f4eadc', '#e890a8', '#58903c'][k % 4]);
  }

  // ------------------------------------------------ washing line
  const washM = windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, emissive: '#181018' }), { k: 0.09, attr: true, flutter: 0.012 }); washM.name = 'yardWash';
  {
    const x0 = -8.3, x1 = -5.0, z = -3.7, y = 1.78;
    for (const x of [x0, x1]) { bin.add(timber, at(cyl(0.05, 0.04, y + 0.1, 12), x, 0, z), '#a87858'); rod(timber, [x - 0.18, y + 0.06, z], [x + 0.18, y + 0.06, z], 0.025, '#a87858'); }
    const sag = (x: number) => { const u = (x - x0) / (x1 - x0); return y + 0.06 - 0.16 * 4 * u * (1 - u); };
    bin.add(paint, tube(Array.from({ length: 9 }, (_, i) => { const x = x0 + (x1 - x0) * i / 8; return [x, sag(x), z] as V3; }), 0.006, 4), '#e8dcc8');
    const parts: G[] = [];
    const piece = (cx: number, w: number, h: number, col: string, shape: (u: number, v: number) => number, stripe?: string) => {
      const g = new THREE.PlaneGeometry(w, h, 14, 14), p = g.attributes.position, sway = new Float32Array(p.count), c = new Float32Array(p.count * 3), a = new THREE.Color(col), b = new THREE.Color(stripe ?? col);
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / w + 0.5, v = 0.5 - p.getY(i) / h, x = cx + (u - 0.5) * w * shape(u, v);
        p.setXYZ(i, x, sag(x) - v * h, z + 0.035 * Math.sin(u * 9 + cx * 5) * v); sway[i] = v;
        const k = stripe && (Math.floor(v * 7) % 3 === 1) ? b : a; c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
      }
      g.computeVertexNormals(); g.setAttribute('aSway', new THREE.BufferAttribute(sway, 1)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
      for (const s of [-0.38, 0.38]) bin.add(timber, box(0.022, 0.07, 0.04, cx + s * w, sag(cx + s * w) + 0.005, z), '#e8b870');
    };
    const shirt = (u: number, v: number) => (v < 0.3 ? 1.55 - v * 0.6 : 0.95);
    piece(-7.65, 0.8, 0.95, '#e8e0d8', () => 1, '#b8c4dc');
    piece(-6.78, 0.42, 0.62, '#c87468', shirt);
    piece(-6.02, 0.38, 0.55, '#d8b068', shirt, '#e4cc98');
    piece(-5.48, 0.14, 0.34, '#50a890', (u, v) => (v > 0.75 ? 1.6 : 1));
    piece(-5.23, 0.14, 0.34, '#50a890', (u, v) => (v > 0.75 ? 1.6 : 1));
    { const m = new THREE.Mesh(mergeGeometries(parts, false)!, washM); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = windyShadow({ k: 0.09, attr: true, flutter: 0.012 }); root.add(m); }
  }

  // ------------------------------------------------ flower beds
  const fm = windy(mat('yardFlower', { vc: true, rough: 0.8, emissive: '#1a0c10', side: THREE.DoubleSide }), { k: 0.025, h0: 0.05, h1: 0.5 });
  const bed = (cx: number, cz: number, w: number, d: number, n: number, tall: number, cols: string[]) => {
    for (let i = 0; i < Math.round(w * 9); i++) bin.add(stone, at(new THREE.IcosahedronGeometry(0.07 + r() * 0.035, 0), cx - w / 2 + i / 9 + r() * 0.04, 0.035, cz + d / 2 + r() * 0.05, r(), r() * 3, 0, [1, 0.7, 1]), ['#b8a4a0', '#98889c', '#c8b0a0'][i % 3]);
    for (let i = 0; i < n; i++) {
      const x = cx + (r() - 0.5) * w, z = cz + (r() - 0.5) * d, h = tall * (0.45 + r() * 0.6), col = cols[(noise3(x * 2.2, 1, z * 2) * 2.6 * cols.length | 0) % cols.length];
      for (let k = 0; k < 4; k++) { const a = r() * 6.28; bin.add(fm, at(new THREE.OctahedronGeometry(0.06 + r() * 0.04, 0), x + Math.cos(a) * 0.07, h * (0.15 + 0.14 * k), z + Math.sin(a) * 0.07, r() - 0.5, a, r() - 0.5, [1, 0.25, 0.55]), k % 2 ? '#4a8a38' : '#5c9c40', false); }
      bin.add(fm, at(cyl(0.006, 0.004, h, 3), x, 0, z), '#508038', false);
      for (let k = 0; k < 5; k++) bin.add(fm, at(new THREE.OctahedronGeometry(0.03, 0), x + Math.cos(k * 1.257) * 0.034, h, z + Math.sin(k * 1.257) * 0.034, 0.4, 0, 0, [1, 0.5, 1]), col, false);
      bin.add(fm, at(new THREE.OctahedronGeometry(0.02, 0), x, h + 0.014, z), '#ffd040', false);
    }
  };
  bed(6.0, -4.55, 3.4, 0.55, 46, 0.55, ['#e86878', '#f4eadc', '#ffa038']);
  bed(1.3, -5.45, 3.6, 0.5, 30, 0.34, ['#a890e0', '#f0c8d0', '#f4eadc']);
  bed(-9.9, -4.5, 2.4, 0.5, 26, 0.6, ['#f8c040', '#e86058']);
  bed(-6.9, -5.3, 2.6, 0.5, 22, 0.42, ['#e890b0', '#a890e0']);

  // ------------------------------------------------ garden trees
  const bark = mat('yardBarkFar', { vc: true, rough: 0.95 }), farLeaf: { p: THREE.Vector3; s: number; up: number; col: string }[] = [];
  const gtree = (x: number, z: number, h: number, R: number, col: string) => {
    bin.add(bark, limb([[x, 0, z], [x + 0.08, h * 0.35, z], [x - 0.05, h * 0.65, z]], [[0, h * 0.045], [1, h * 0.02]], { seg: 9, gnarl: 0.1 }), '#6a4650');
    for (const s of [-1, 1]) bin.add(bark, limb([[x, h * 0.4, z], [x + s * R * 0.55, h * 0.62, z]], [[0, h * 0.018], [1, 0.02]], { seg: 6 }), '#6a4650');
    for (let i = 0; i < 9; i++) {
      const c = V(x + (r() - 0.5) * R * 1.5, h - R * 0.6 + (r() - 0.5) * R * 1.0, z + (r() - 0.5) * R * 0.9);
      const core = new THREE.IcosahedronGeometry(R * 0.4, 1), p = core.attributes.position;
      for (let k = 0; k < p.count; k++) { const q = 1 + 0.5 * (noise3(p.getX(k) * 4 + i, p.getY(k) * 4, p.getZ(k) * 4) - 0.5); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q * 0.85, p.getZ(k) * q); }
      core.computeVertexNormals();
      far.add(hm, core.translate(c.x, c.y, c.z), col, false);
      for (let k = 0; k < 60; k++) { const d = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(R * (0.38 + r() * 0.2)); farLeaf.push({ p: c.clone().add(d), s: 0.32 + r() * 0.2, up: 0.5 + d.y / R, col }); }
    }
  };
  gtree(-16.5, -15, 6.6, 2.2, '#3a6440'); gtree(-9.8, -19, 5.4, 1.8, '#46704a'); gtree(5.8, -15.5, 4.4, 1.6, '#416a3c'); gtree(10.5, -11.5, 4.8, 1.8, '#507438'); gtree(14.5, -20, 6.5, 2.3, '#3c6048'); gtree(-21, -9, 5.5, 2.0, '#47683c');
  // low far shrubs to break the line of the ground
  for (let i = 0; i < 34; i++) {
    const x = -24 + i * 1.35 + r(), z = -13 - r() * 9;
    if (x > -8 && x < 1) continue;
    const g = new THREE.IcosahedronGeometry(0.5 + r() * 0.6, 2); g.scale(1.3, 0.8, 1); g.translate(x, 0.25, z);
    far.add(hm, g, ['#3c6040', '#4a6c3c', '#365848'][i % 3], false);
  }
  far.flush(root);

  // ------------------------------------------------ leaf cards of the hedge and far trees
  {
    const map = leafTex();
    const lm = windy(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, emissive: '#060c04', emissiveMap: map }), { k: 0.025, h0: -0.6, h1: 0.6 }); lm.name = 'yardLeafFar';
    const before = lm.onBeforeCompile.bind(lm);
    lm.onBeforeCompile = (sh, rd) => { before(sh, rd); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
    lm.customProgramCacheKey = () => 'yardLeafFar';
    const all = [...hedgeLeaf.map(l => ({ ...l, col: '#ffffff' })), ...farLeaf];
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), lm, all.length), o = new THREE.Object3D(), c = new THREE.Color();
    all.forEach((l, i) => {
      o.position.copy(l.p); o.rotation.set(-0.7 + r() * 0.8, (r() - 0.5) * 1.6, r() * 6.28); o.scale.setScalar(l.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      if (l.col === '#ffffff') c.setRGB(0.62, 0.74, 0.8).lerp(new THREE.Color(1.05, 1.05, 0.7), smooth(l.up - 0.2)); else c.set(l.col).multiplyScalar(2.6).lerp(new THREE.Color(1.1, 1.1, 0.7), smooth(l.up - 0.4) * 0.5);
      im.setColorAt(i, c.multiplyScalar(0.85 + r() * 0.3));
    });
    im.receiveShadow = true; im.frustumCulled = false; root.add(im);
  }

  // ------------------------------------------------ the cat on the fence
  const tail = new THREE.Group(), cat = new THREE.Group();
  {
    const cm = mat('yardCat', { vc: true, rough: 0.95 }), cb = new Bin(), fur = '#e0904c', pale = '#f4dcc0';
    const S = (x: number, y: number, z: number, rx: number, ry: number, rz: number, col: string) => cb.add(cm, at(new THREE.SphereGeometry(1, 18, 14), x, y, z, 0, 0, 0, [rx, ry, rz]), col);
    S(0, 0.12, 0, 0.17, 0.12, 0.11, fur); S(0.05, 0.19, 0, 0.11, 0.14, 0.09, fur); S(0.08, 0.14, 0.06, 0.07, 0.1, 0.06, pale);
    S(0.1, 0.36, 0, 0.09, 0.08, 0.075, fur); S(0.11, 0.335, 0.055, 0.05, 0.035, 0.035, pale);
    for (const s of [-1, 1]) { cb.add(cm, at(new THREE.ConeGeometry(0.033, 0.075, 4), 0.1 + s * 0.05, 0.445, 0, 0, 0, -s * 0.28), fur); S(0.1 + s * 0.033, 0.375, 0.069, 0.012, 0.007, 0.006, '#2c1820'); S(0.1 + s * 0.045, 0.035, 0.08, 0.032, 0.035, 0.04, pale); }
    S(0.11, 0.345, 0.09, 0.01, 0.007, 0.006, '#c05860');
    for (let k = 0; k < 4; k++) cb.add(cm, at(new THREE.TorusGeometry(0.108, 0.008, 5, 20, Math.PI), -0.1 + k * 0.055, 0.125, 0, 0, Math.PI / 2, 0, [1, 1.05, 1]), '#b86838');
    cb.flush(cat);
    const tb = new Bin();
    tb.add(cm, limb([[0, 0, 0], [-0.06, -0.14, 0.04], [-0.04, -0.3, 0.06], [0.04, -0.38, 0.06]], [[0, 0.032], [0.8, 0.026], [1, 0.018]], { seg: 9, gnarl: 0, twist: 0 }), fur);
    tb.flush(tail); tail.position.set(-0.13, 0.08, 0.04); tail.children.forEach(c => { c.matrixAutoUpdate = true; });
    cat.add(tail); cat.position.set(5.75, 1.11, -5.14); cat.scale.setScalar(1.15); cat.children.forEach(c => { c.matrixAutoUpdate = true; c.updateMatrix(); }); root.add(cat);
    bin.add(timber, at(cyl(0.13, 0.13, 0.03, 16), 5.75, 1.09, -5.14), '#d8b898');
  }

  // ------------------------------------------------ strings of bulbs
  const strings: [V3, V3, number, number][] = [ [[-2.95, 2.95, -1.0], [4.9, 2.85, -4.2], 0.42, 16], [[-3.45, 2.95, -1.0], [-9.8, 2.75, -7.2], 0.45, 14] ];
  bin.add(timber, at(cyl(0.055, 0.045, 2.9, 10), 4.9, 0, -4.2), '#9c7058');
  const bulbs: { p: V3; k: number }[] = [];
  for (const [a, b, sag, n] of strings) {
    const P = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
    bin.add(paint, tube(Array.from({ length: 15 }, (_, i) => P(i / 14)), 0.007, 4), '#2c2030');
    for (let i = 1; i < n; i++) bulbs.push({ p: P(i / n), k: bulbs.length });
  }
  const bulbM = new THREE.MeshStandardMaterial({ color: '#f8e0b0', emissive: '#ffb850', emissiveIntensity: 2, roughness: 0.3 }); bulbM.name = 'yardBulb';
  const bulbGeo = lathe([[0.001, -0.115], [0.022, -0.105], [0.033, -0.08], [0.028, -0.055], [0.014, -0.035], [0.014, -0.028]], 10);
  const capGeo = cyl(0.016, 0.014, 0.035, 8).translate(0, -0.032, 0);
  const bulbIm = new THREE.InstancedMesh(bulbGeo, bulbM, bulbs.length), capIm = new THREE.InstancedMesh(capGeo, mat('yardCap', { color: '#2c2030' }), bulbs.length);
  bulbIm.frustumCulled = capIm.frustumCulled = false; root.add(bulbIm, capIm);
  const halo = sprites(bulbs.length + winPos.length, true); root.add(halo.im);

  bin.flush(root);

  // ------------------------------------------------ fireflies, floating seeds, chimney smoke
  const flies = sprites(96, true), cores = sprites(96, true), seeds = sprites(70, false, 0.8);
  const smoke = sprites(16, false, 0.5);
  root.add(flies.im, cores.im, seeds.im, smoke.im);
  const chim: V3 = [HX + Math.cos(RY) * 1.25 - Math.sin(RY) * 2.2, 4.8, HZ - Math.sin(RY) * 1.25 - Math.cos(RY) * 2.2];
  const fly = Array.from({ length: 96 }, (_, i) => {
    const q = rng(900 + i), near = i % 3;
    return { x: near === 0 ? -3 + q() * 8 : near === 1 ? -9.5 + q() * 9 : -11 + q() * 21, y: 0.25 + q() * q() * 2.3, z: near === 2 ? -6 + q() * 3 : -3.2 + q() * 4.4, a: q(), b: q(), c: q(), d: 0.15 + q() * 0.4 };
  });
  const seed = Array.from({ length: 70 }, (_, i) => { const q = rng(1700 + i); return { x: -9 + q() * 14, y: 0.3 + q() * q() * 3, z: -3 + q() * 5.5, a: q(), b: q(), s: 0.008 + q() * 0.014 }; });

  const M = new THREE.Matrix4(), col = new THREE.Color(), e = new THREE.Euler(), qt = new THREE.Quaternion();
  return function update(md: Mood, c: Clock) {
    const ph = c.ph;
    wm.emissiveIntensity = 0.04 + 1.05 * md.win; wm.color.setScalar(1 - 0.55 * Math.min(1, md.win));
    wheels[1].rotation.z = -TAU * ph;
    tail.rotation.z = 0.32 * Math.sin(TAU * (turns(c, 3) * ph)) + 0.1 * Math.sin(TAU * (turns(c, 1.5) * ph + 0.3));
    cat.scale.y = 1.15 * (1 + 0.018 * Math.sin(TAU * turns(c, 3) * ph));
    bulbIm.visible = capIm.visible = true;
    bulbM.emissiveIntensity = 0.06 + 3.2 * md.bulb;
    bulbs.forEach((b, i) => {
      e.set(0.1 * Math.sin(TAU * (turns(c, 3.1) * ph + i * 0.11)), 0, 0.13 * Math.sin(TAU * (turns(c, 2.1) * ph + i * 0.17)));
      M.compose(V(...b.p), qt.setFromEuler(e), V(1, 1, 1)); bulbIm.setMatrixAt(i, M); capIm.setMatrixAt(i, M);
      halo.put(i, b.p[0] + e.z * 0.075, b.p[1] - 0.075, b.p[2] + 0.04, 0.38, col.setRGB(1, 0.55, 0.16).multiplyScalar(0.55 * md.bulb));
    });
    winPos.forEach((p, i) => halo.put(bulbs.length + i, p[0], p[1], p[2] + 0.5, i === 2 ? 1.2 : 2.6, col.setRGB(1, 0.5, 0.15).multiplyScalar(0.24 * md.win)));
    bulbIm.instanceMatrix.needsUpdate = capIm.instanceMatrix.needsUpdate = true; halo.done();
    const nf = Math.round(md.fire * 92);
    fly.forEach((f, i) => {
      const t = turns(c, 6.3), a = TAU * (t * ph + f.a);
      const x = f.x + f.d * Math.sin(a) + 0.12 * Math.sin(TAU * (turns(c, 2.5) * ph + f.b)), y = f.y + f.d * 0.55 * Math.sin(a * 2 + f.c * 6), z = f.z + f.d * 0.7 * Math.cos(a);
      const on = i < nf ? smooth(md.fire * 2) : 0, blink = Math.pow(0.5 + 0.5 * Math.sin(TAU * (turns(c, 2.1) * ph + f.c)), 2.5);
      flies.put(i, x, y, z, on ? 0.15 + 0.07 * f.b : 0, col.setRGB(0.75, 0.85, 0.2).multiplyScalar(on * (0.12 + 0.6 * blink)));
      cores.put(i, x, y, z + 0.005, on ? 0.042 : 0, col.setRGB(1.0, 0.95, 0.45).multiplyScalar(on * (0.3 + 3 * blink)));
    });
    flies.done(); cores.done();
    seed.forEach((s, i) => {
      const u = frac(ph * turns(c, 6) + s.a), fade = Math.min(1, Math.sin(Math.PI * u) * 2.2);
      seeds.put(i, s.x + (u - 0.5) * 1.3 + 0.12 * Math.sin(TAU * (u * 2 + s.b)), s.y + 0.16 * Math.sin(TAU * (u + s.b)) - (u - 0.5) * 0.25, s.z, s.s * fade * (md.seed > 0.01 ? 1 : 0), col.setRGB(1.3, 1.1, 0.75).multiplyScalar(md.seed));
    });
    seeds.done();
    for (let i = 0; i < 16; i++) {
      const u = frac(ph * turns(c, 6) + i / 16);
      smoke.put(i, chim[0] + u * u * 2.0 + 0.18 * Math.sin(u * 9 + i), chim[1] + u * 2.6, chim[2], (0.3 + 1.2 * u) * Math.min(1, u * 7) * (1 - smooth((u - 0.6) / 0.4)), col.copy(md.hor).lerp(md.shade, 0.5).multiplyScalar(1.05));
    }
    smoke.done();
  };
}
