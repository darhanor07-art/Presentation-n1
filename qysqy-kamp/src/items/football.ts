// The football things: studded turf shoes, long thermal tights, kit, socks, ball and one rubber slide.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ItemBuilder, ItemHandle } from '../types';
import { mat, canvasTex } from '../lib/tex';
import { sheet, paint, round, line, stitch, poly, shade, weave, ribs, cord, solid, drape } from './cloth_lib';
import type { P, Rect, Draw, Crease } from './cloth_lib';

const handle = (...parts: THREE.Object3D[]): ItemHandle => { const root = new THREE.Group(); root.add(...parts); return { root }; };
const quad = (a: P, b: P, c: P, t: number): P => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; };
const curve = (a: P, b: P, c: P, n = 14): P[] => Array.from({ length: n + 1 }, (_, i) => quad(a, b, c, i / n));
const tab = (pts: [number, number][], t: number) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const u = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u; }
  return pts[pts.length - 1][1];
};
function gridGeo(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], flip = false): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ turf shoes ("centipedes"), 0.29 each. Built along x, toe toward +x
const HW: [number, number][] = [[0, 0.026], [0.06, 0.042], [0.15, 0.049], [0.32, 0.049], [0.5, 0.047], [0.68, 0.056], [0.82, 0.053], [0.92, 0.042], [1, 0.016]];
const HH: [number, number][] = [[0, 0.064], [0.06, 0.08], [0.16, 0.074], [0.3, 0.072], [0.42, 0.084], [0.56, 0.066], [0.7, 0.047], [0.84, 0.036], [0.93, 0.029], [1, 0.012]];
const LEN = 0.29, Y0 = 0.04;
const sx = (t: number) => -LEN / 2 + t * LEN;
const spring = (t: number) => 0.02 * Math.max(0, (t - 0.72) / 0.28) ** 2;
const gap = (t: number) => (t > 0.05 && t < 0.45 ? 0.82 * Math.pow(Math.max(0, Math.sin(Math.PI * (t - 0.05) / 0.4)), 0.55) : 0);
// a point of the upper: a = 0 .. PI across the foot, over the top
function up(t: number, a: number, off = 0): [number, number, number] {
  const w = tab(HW, t) + off, h = tab(HH, t) + off, c = Math.cos(a), s = Math.sin(a);
  return [sx(t) + (t < 0.01 ? -off : t > 0.99 ? off : 0), Y0 + spring(t) + h * Math.pow(Math.abs(s), 0.82), w * Math.sign(c) * Math.pow(Math.abs(c), 0.68)];
}
// rounded slab following the footprint
function slab(levels: [number, number][], grow = 1): THREE.BufferGeometry {
  const N = 32, ring = (y: number, k: number) => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < N; i++) {
      const s = i / N, t0 = s < 0.5 ? s * 2 : 2 - s * 2, t = (1 - Math.cos(t0 * Math.PI)) / 2, side = s < 0.5 ? 1 : -1;
      const w = (i === 0 || i === N / 2) ? 0 : tab(HW, t) * grow * k;
      out.push([sx(t) * (1 + (grow - 1) * 0.4) * (0.985 + 0.015 * k), y + spring(t), side * w]);
    }
    return out;
  };
  const rings = levels.map(([y, k]) => ring(y, k)), pos: number[] = [], idx: number[] = [];
  for (const r of rings) for (const p of r) pos.push(...p);
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N;
    idx.push(a, b, c, b, d, c);
  }
  for (const [j, topFace] of [[0, false], [rings.length - 1, true]] as const) {
    const base = pos.length / 3; for (const p of rings[j]) pos.push(...p);
    for (let i = 0; i < N / 2; i++) { // zip the two sides of the footprint together
      const a = base + i, b = base + i + 1, c = base + (N - i) % N, d = base + N - i - 1;
      topFace ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function shoe(): THREE.Group {
  const g = new THREE.Group();
  // texture: x = heel to toe, y = across the foot (a)
  const tex: Draw = (c) => {
    const W = 1024, H = 512, X = (t: number) => t * W, Y = (a: number) => (1 - a / Math.PI) * H;
    c.fillStyle = '#E8553A'; c.fillRect(0, 0, W, H);
    const pl = (pts: [number, number][], col: string, w: number, dash?: number[]) => line(c, pts.map(([t, a]) => [X(t), Y(a)] as P), col, w, dash);
    for (let y = 6; y < H; y += 13) for (let x = 6 + (y % 2) * 6; x < W; x += 13) { c.fillStyle = 'rgba(140,30,20,0.28)'; c.fillRect(x, y, 4, 4); }
    for (const m of [0, 1]) {
      const A = (a: number) => (m ? Math.PI - a : a);
      // a rounded midfoot patch with punched holes
      c.beginPath(); ([[0.3, 0.12], [0.34, 0.72], [0.44, 0.84], [0.56, 0.7], [0.62, 0.12]] as [number, number][]).forEach(([t, a], i) => i ? c.lineTo(X(t), Y(A(a))) : c.moveTo(X(t), Y(A(a)))); c.closePath(); c.fillStyle = '#FFC15E'; c.fill();
      pl([[0.325, 0.12], [0.362, 0.69], [0.44, 0.78], [0.54, 0.66], [0.595, 0.12]].map(([t, a]) => [t, A(a)] as [number, number]), '#B5521F', 3.5, [11, 8]);
      for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) { c.fillStyle = '#B5421F'; c.beginPath(); c.arc(X(0.4 + k * 0.055), Y(A(0.26 + j * 0.2 + k * 0.02)), 8, 0, 7); c.fill(); }
      pl([[0.1, A(0.36)], [0.3, A(0.3)]], '#ffe2c2', 3.5, [11, 8]); pl([[0.62, A(0.34)], [0.78, A(0.44)]], '#ffe2c2', 3.5, [11, 8]);
      pl([[0.36, A(1.1)], [0.44, A(1.0)], [0.7, A(1.14)]], '#B5321F', 40); pl([[0.36, A(0.94)], [0.44, A(0.84)], [0.7, A(0.98)], [0.72, A(1.4)]], '#ffe2c2', 3.5, [11, 8]);
    }
    const toe: [number, number][] = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; toe.push([0.84 - 0.07 * Math.sin(a), a]); }
    c.beginPath(); toe.forEach(([t, a], i) => i ? c.lineTo(X(t), Y(a)) : c.moveTo(X(t), Y(a))); c.lineTo(W, 0); c.lineTo(W, H); c.closePath(); c.fillStyle = '#C23A28'; c.fill();
    pl(toe.map(([t, a]) => [t - 0.016, a]), '#ffd9b8', 3.5, [10, 8]); pl(toe.map(([t, a]) => [t + 0.02, a]), '#ffd9b8', 3.5, [10, 8]);
    for (const a of [0.08, Math.PI - 0.08]) pl([[0, a], [1, a]], '#ffd9b8', 3.5, [12, 9]);
  };
  const um = mat('shoe_up', { map: canvasTex('shoe_up', 1024, 512, tex), rough: 0.55, side: THREE.DoubleSide });
  const dark = mat('shoe_dark', { color: '#2E2A3C', rough: 0.55, side: THREE.DoubleSide });
  const lining = mat('shoe_lining', { color: '#6a3a58', rough: 0.95, side: THREE.DoubleSide });
  const cream = mat('shoe_mid', { color: '#F7E9C9', rough: 0.6, side: THREE.DoubleSide });
  const rubber = mat('shoe_out', { color: '#2B2836', rough: 0.75, side: THREE.DoubleSide }), stud = mat('shoe_stud', { color: '#827CA2', rough: 0.55 });
  const white = mat('shoe_lace', { color: '#FFF8EC', rough: 0.8 }), steel = mat('shoe_eye', { color: '#cfd4e0', rough: 0.3, metal: 0.7 });
  // upper in two halves that open around the ankle
  for (const s of [0, 1]) {
    const A = (u: number, v: number) => { const a = (Math.PI / 2 - gap(u)) * v; return s ? Math.PI - a : a; };
    const geo = gridGeo(36, 8, (u, v) => up(u, A(u, v)), s === 1);
    const uvA = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvA.count; i++) uvA.setY(i, A(uvA.getX(i), uvA.getY(i)) / Math.PI);
    g.add(solid(geo, um));
  }
  // heel and toe closures
  for (const t of [0, 1]) g.add(solid(gridGeo(16, 3, (u, v) => { const p = up(t, u * Math.PI); return [p[0] + (t ? 0.004 : -0.006) * (1 - (1 - v) ** 2), Y0 + spring(t) + (p[1] - Y0 - spring(t)) * (1 - v * 0.55), p[2] * (1 - v)]; }, t === 0), t ? um : dark));
  // heel counter and toe bumper
  for (const s of [0, 1]) g.add(solid(gridGeo(12, 5, (u, v) => { const t = u * 0.23, a = Math.min((0.75 - u * 0.45) * v * 1.25, Math.PI / 2 - gap(t)); return up(t, s ? Math.PI - a : a, 0.0022); }, s === 1), dark));
  g.add(solid(gridGeo(20, 3, (u, v) => up(0.91 + 0.09 * v, u * Math.PI, 0.0018)), dark));
  // collar padding, lining and tongue
  const rim: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) { const t = 0.055 + i / 12 * 0.385; rim.push(up(t, Math.PI / 2 - gap(t), 0.001)); }
  for (let i = 12; i >= 0; i--) { const t = 0.055 + i / 12 * 0.385; rim.push(up(t, Math.PI / 2 + gap(t), 0.001)); }
  g.add(cord(rim, 0.0062, dark, 5, true, 36));
  g.add(solid(gridGeo(14, 2, (u, v) => { const t = 0.04 + u * 0.42; return [sx(t), Y0 + 0.02, (v - 0.5) * 2 * tab(HW, t) * 0.9]; }), lining));
  for (const s of [-1, 1]) g.add(solid(gridGeo(14, 2, (u, v) => { const t = 0.055 + u * 0.385, p = up(t, Math.PI / 2 - s * gap(t)); return [p[0], p[1] + (Y0 + 0.02 - p[1]) * v, p[2] * (1 - 0.14 * v)]; }, s < 0), lining));
  g.add(solid(gridGeo(8, 6, (u, v) => { const t = 0.47 - u * 0.2, w = tab(HW, t) * (0.52 - 0.06 * u), z = (v - 0.5) * 2; return [sx(t), Y0 + tab(HH, 0.44) * (0.92 + 0.3 * u) - (z * z) * 0.012 - (u < 0.15 ? 0.006 : 0), z * w]; }), mat('shoe_tongue', { color: '#FFC15E', rough: 0.7, side: THREE.DoubleSide })));
  // eyelets and criss-cross laces with a bow
  const ey = (t: number, s: number) => up(t, Math.PI / 2 - s * 0.46, 0.0015);
  const ts = [0.45, 0.515, 0.58, 0.645, 0.71];
  for (const t of ts) for (const s of [-1, 1]) {
    const p = ey(t, s), e = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.0018, 4, 8), steel);
    const n = new THREE.Vector3(0, p[1] - Y0 - tab(HH, t) * 0.35, p[2]).normalize();
    e.position.set(p[0], p[1], p[2]); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); e.castShadow = true; g.add(e);
  }
  for (let i = 0; i + 1 < ts.length; i++) for (const s of [-1, 1]) {
    const mid = up((ts[i] + ts[i + 1]) / 2, Math.PI / 2, 0.006 + (s > 0 ? 0.003 : 0));
    g.add(cord([ey(ts[i], s), mid, ey(ts[i + 1], -s)], 0.0032, white, 4, false, 8));
  }
  g.add(cord([ey(ts[4], -1), up(0.725, Math.PI / 2, 0.005), ey(ts[4], 1)], 0.0032, white, 4, false, 8));
  const knot = up(0.45, Math.PI / 2, 0.016);
  for (const s of [-1, 1]) {
    g.add(cord([knot, [knot[0] + 0.022, knot[1] + 0.006, s * 0.028], [knot[0] + 0.002, knot[1] - 0.002, s * 0.047], [knot[0] - 0.016, knot[1], s * 0.026], knot], 0.0032, white, 4, false, 16));
    g.add(cord([knot, [knot[0] + 0.028, knot[1] + 0.002, s * 0.018], [knot[0] + 0.05, knot[1] - 0.022, s * 0.045]], 0.0032, white, 4, false, 8));
  }
  // sole: cream midsole, dark outsole, round studs
  g.add(solid(slab([[0.0185, 0.99], [0.023, 1.055], [0.037, 1.05], [0.042, 0.99]], 1.045), cream));
  g.add(solid(slab([[0.008, 0.96], [0.0105, 1.04], [0.019, 1.04], [0.02, 0.96]], 1.05), rubber));
  const studs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 15; i++) {
    const t = 0.045 + i * 0.065, w = tab(HW, t) - 0.003, n = w > 0.044 ? 5 : w > 0.03 ? 4 : w > 0.018 ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const z = n === 1 ? 0 : (k / (n - 1) - 0.5) * 2 * w * 0.9;
      const c = new THREE.CylinderGeometry(0.0062, 0.0042, 0.0095, 5); c.translate(sx(t) + (k % 2) * 0.006, 0.0048 + spring(t), z); studs.push(c);
    }
  }
  g.add(solid(mergeGeometries(studs), stud));
  return g;
}
function turfShoes(): ItemHandle {
  const a = shoe(), b = shoe();
  a.position.set(-0.012, 0, -0.078); a.rotation.y = 0.14;
  // the second lies on its side, its studs toward the lens
  const lie = new THREE.Group(); b.rotation.x = -2.12; lie.add(b);
  const box = new THREE.Box3().setFromObject(lie, true);
  b.position.y = -box.min.y; b.position.z = -(box.min.z + box.max.z) / 2;
  lie.position.set(0.018, 0, 0.078); lie.rotation.y = -0.12;
  return handle(a, lie);
}

// ------------------------------------------------------------------ thermal tights, 0.40 x 0.95, waist toward -z
function thermal(): ItemHandle {
  const uv: Rect = [-0.22, -0.49, 0.44, 0.98];
  const R = (x: number, z: number): P => [x, z];
  const out = round([R(-0.17, -0.475), R(0.17, -0.475), R(0.198, -0.3), R(0.18, -0.02), R(0.17, 0.18), R(0.148, 0.475), R(0.062, 0.475), R(0.048, 0.18), R(0.03, -0.02), R(0.0, -0.22), R(-0.03, -0.02), R(-0.048, 0.18), R(-0.062, 0.475), R(-0.148, 0.475), R(-0.17, 0.18), R(-0.18, -0.02), R(-0.198, -0.3)],
    [0.012, 0.012, 0.07, 0.04, 0.06, 0.008, 0.008, 0.05, 0.04, 0.02, 0.04, 0.05, 0.008, 0.008, 0.06, 0.04, 0.07], 5);
  const creases: Crease[] = [[-0.02, -0.23, -0.15, -0.3, 0.009, 0.008], [0.02, -0.23, 0.15, -0.3, 0.009, 0.008], [-0.16, 0.05, -0.05, 0.08, 0.012, 0.007], [0.05, 0.03, 0.16, 0.075, 0.011, -0.005], [-0.14, 0.32, -0.07, 0.3, 0.012, 0.006], [0.06, 0.36, 0.14, 0.33, 0.01, 0.006]];
  const seam = '#FF8A4C';
  const both = (f: (s: number) => void) => { f(-1); f(1); };
  const m = paint('thermal', uv, '#A2958B', (g, rnd) => {
    for (let x = -0.22; x < 0.22; x += 0.0062) line(g, [[x, -0.49], [x, 0.49]], 'rgba(90,78,70,0.22)', 0.0018);
    weave(g, uv, rnd, '#e8ded2', 0.004, 1.5);
    both(s => {
      poly(g, [[s * 0.2, -0.36], [s * 0.15, -0.34], [s * 0.135, 0.0], [s * 0.118, 0.475], [s * 0.19, 0.48]], 'rgba(78,66,74,0.5)');
      g.fillStyle = 'rgba(78,66,74,0.34)'; g.beginPath(); g.ellipse(s * 0.103, 0.07, 0.04, 0.075, -s * 0.06, 0, 7); g.fill();
      const flat = (pts: P[]) => { line(g, pts, seam, 0.0065); stitch(g, pts, '#fff0dc', 0.0014); };
      flat([[s * 0.15, -0.415], [s * 0.15, -0.34], [s * 0.135, 0.0], [s * 0.118, 0.41]]);
      flat(curve([s * 0.155, -0.335], [s * 0.07, -0.27], [0, -0.222]));
      flat(curve([s * 0.063, -0.01], [s * 0.103, -0.035], [s * 0.138, -0.008])); flat(curve([s * 0.062, 0.145], [s * 0.096, 0.17], [s * 0.131, 0.148]));
    });
    line(g, [[0, -0.41], [0, -0.222]], seam, 0.0065); stitch(g, [[0, -0.41], [0, -0.222]], '#fff0dc', 0.0014);
    g.fillStyle = '#4E465C'; g.fillRect(-0.22, -0.49, 0.44, 0.075); ribs(g, -0.22, -0.49, 0.44, 0.075, 0.006, '#3a3348');
    g.fillStyle = seam; g.fillRect(-0.22, -0.452, 0.44, 0.011); g.fillStyle = '#FFF4E0'; g.fillRect(-0.22, -0.434, 0.44, 0.0045);
    g.fillStyle = '#4E465C'; g.fillRect(-0.22, 0.415, 0.44, 0.08); ribs(g, -0.22, 0.415, 0.44, 0.08, 0.008, '#2f2a3c');
    line(g, [[-0.22, 0.415], [0.22, 0.415]], seam, 0.005);
    for (const c of creases) shade(g, [[c[0], c[1] + 0.008], [c[2], c[3] + 0.008]], '#54464a', 0.022, 0.5);
  }, g => { ribs(g, -0.22, -0.49, 0.44, 0.98, 0.0062, '#909090'); ribs(g, -0.22, 0.415, 0.44, 0.08, 0.008, '#d0d0d0'); ribs(g, -0.22, -0.49, 0.44, 0.075, 0.006, '#c8c8c8'); line(g, [[-0.22, -0.415], [0.22, -0.415]], '#303030', 0.005); }, { rough: 0.92, bs: 1.6 });
  const s = sheet({ outline: out, t: 0.022, r: 0.028, e: 0.008, cell: 0.0095, noise: 0.002, creases, uv, extra: (x, z) => (z < -0.415 || z > 0.415 ? 0.004 : 0) });
  return handle(solid(s.geo, m));
}

// ------------------------------------------------------------------ jersey with a gold 10, and dark shorts: 0.68 x 0.94
function jerseyShorts(): ItemHandle {
  const ju: Rect = [-0.35, -0.48, 0.7, 0.6], su: Rect = [-0.24, 0.04, 0.48, 0.44];
  const gold = '#FFC229', navy = '#1F2A5E';
  const nk: P[] = [[-0.078, -0.455], [0, -0.362], [0.078, -0.455]];
  const jOut = round([[-0.078, -0.455], [-0.205, -0.43], [-0.34, -0.295], [-0.262, -0.205], [-0.19, -0.265], [-0.205, 0.095], [0.205, 0.095], [0.19, -0.265], [0.262, -0.205], [0.34, -0.295], [0.205, -0.43], [0.078, -0.455], [0, -0.362]],
    [0.004, 0.035, 0.012, 0.012, 0.02, 0.02, 0.02, 0.02, 0.012, 0.012, 0.035, 0.004, 0.004], 4);
  const creases: Crease[] = [[-0.19, -0.26, -0.07, -0.13, 0.012, 0.008], [0.19, -0.26, 0.09, -0.17, 0.012, 0.008], [-0.2, 0.01, -0.02, -0.02, 0.014, 0.007], [0.2, -0.05, 0.11, 0.04, 0.012, -0.006], [-0.19, -0.43, -0.19, -0.27, 0.006, -0.007], [0.19, -0.43, 0.19, -0.27, 0.006, -0.007]];
  const number = (g: CanvasRenderingContext2D, col: string, w: number) => {
    line(g, [[-0.085, -0.212], [-0.052, -0.238], [-0.052, -0.072]], col, w);
    g.save(); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.roundRect(0.0, -0.238, 0.094, 0.166, 0.045); g.stroke(); g.restore();
  };
  const jm = paint('jersey', ju, '#45AEE6', g => {
    for (let x = -0.35; x < 0.35; x += 0.034) { g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(x, -0.48, 0.017, 0.6); }
    for (let z = -0.48; z < 0.12; z += 0.0075) for (let x = -0.35 + (Math.round(z / 0.0075) % 2) * 0.004; x < 0.35; x += 0.0085) { g.fillStyle = 'rgba(10,70,130,0.22)'; g.fillRect(x, z, 0.0028, 0.0028); }
    for (const s of [-1, 1]) {
      poly(g, [[s * 0.078, -0.455], [s * 0.205, -0.43], [s * 0.34, -0.295], [s * 0.315, -0.268], [s * 0.19, -0.39]], '#2F8FD0');
      line(g, [[s * 0.078, -0.45], [s * 0.195, -0.428], [s * 0.325, -0.298]], gold, 0.009);
      line(g, [[s * 0.325, -0.282], [s * 0.249, -0.195]], gold, 0.027); line(g, [[s * 0.303, -0.305], [s * 0.229, -0.22]], navy, 0.007);
      line(g, [[s * 0.19, -0.265], [s * 0.19, -0.38]], '#1f6fae', 0.004);
      line(g, [[s * 0.178, -0.24], [s * 0.19, 0.09]], gold, 0.008);
    }
    line(g, curve(nk[0], nk[1], nk[2]), '#ffffff', 0.03);
    g.fillStyle = gold; g.fillRect(-0.21, 0.06, 0.42, 0.012); stitch(g, [[-0.2, 0.048], [0.2, 0.048]], '#14639c');
    number(g, navy, 0.048); number(g, gold, 0.031);
    for (const c of creases) shade(g, [[c[0], c[1] + 0.009], [c[2], c[3] + 0.009]], '#135b96', 0.022, 0.45);
  }, g => { number(g, '#c0c0c0', 0.04); line(g, [[-0.21, 0.066], [0.21, 0.066]], '#c0c0c0', 0.012); }, { rough: 0.65 });
  const jersey = sheet({ outline: jOut, t: 0.022, r: 0.03, e: 0.008, cell: 0.011, noise: 0.0022, creases, uv: ju });
  const inner = sheet({ outline: [...curve([-0.08, -0.456], [0, -0.49], [0.08, -0.456]), ...curve([0.08, -0.45], [0, -0.335], [-0.08, -0.45])], t: 0.006, r: 0.01, e: 0.004, cell: 0.009, uv: ju });
  const inM = mat('jersey_in', { color: '#2270ae', rough: 0.9 });
  const gm = mat('jersey_gold', { color: gold, rough: 0.6 });
  const neck = cord(curve(nk[0], nk[1], nk[2]).map(([x, z]) => [x * 0.98, jersey.top(x, z + 0.006) + 0.004, z + 0.001]), 0.0085, gm, 8);
  const back = cord(curve([-0.078, -0.456], [0, -0.488], [0.078, -0.456]).map(([x, z]) => [x, 0.011, z]), 0.008, gm, 8);
  const shOut = round([[-0.17, 0.065], [0.17, 0.065], [0.228, 0.445], [0.04, 0.462], [0, 0.25], [-0.04, 0.462], [-0.228, 0.445]], [0.02, 0.02, 0.025, 0.025, 0.012, 0.025, 0.025], 5);
  const sm = paint('shorts', su, '#232D5F', (g, rnd) => {
    weave(g, su, rnd, '#5466a8', 0.0045, 0.8);
    g.fillStyle = '#1a2149'; g.fillRect(-0.24, 0.04, 0.48, 0.075); ribs(g, -0.24, 0.064, 0.48, 0.05, 0.007, '#0f1434');
    for (const s of [-1, 1]) { line(g, [[s * 0.163, 0.115], [s * 0.212, 0.46]], gold, 0.016); line(g, [[s * 0.139, 0.115], [s * 0.183, 0.46]], '#45AEE6', 0.007); stitch(g, [[s * 0.04, 0.437], [s * 0.21, 0.424]], '#aab8ee'); }
    line(g, [[0, 0.115], [0, 0.25]], '#111638', 0.004); line(g, [[-0.19, 0.115], [0.19, 0.115]], '#0f1434', 0.004);
  }, g => { ribs(g, -0.24, 0.064, 0.48, 0.05, 0.007, '#d8d8d8'); line(g, [[0, 0.115], [0, 0.25]], '#404040', 0.005); }, { rough: 0.75 });
  const shorts = sheet({ outline: shOut, t: 0.024, r: 0.03, e: 0.009, cell: 0.0115, noise: 0.002, uv: su, base: (x, z) => (z < 0.11 && Math.abs(x) < 0.21 ? jersey.top(x, Math.min(z, 0.085)) * Math.min(1, (0.11 - z) / 0.02) : 0),
    creases: [[0, 0.24, -0.09, 0.19, 0.008, 0.008], [0, 0.24, 0.09, 0.19, 0.008, 0.008], [-0.14, 0.33, -0.07, 0.4, 0.012, 0.005]] });
  const lace = mat('shorts_lace', { color: '#FFF4E0', rough: 0.8 });
  const parts: THREE.Object3D[] = [solid(jersey.geo, jm), solid(inner.geo, inM), neck, back, solid(shorts.geo, sm)];
  for (const s of [-1, 1]) parts.push(cord(drape([[s * 0.008, 0.095], [s * 0.03, 0.14], [s * 0.022, 0.19]], shorts.top, 0.004), 0.004, lace, 5));
  return handle(...parts);
}

// ------------------------------------------------------------------ long football socks, side by side: each 0.56
function footballSocks(): ItemHandle {
  const uv: Rect = [-0.2, -0.3, 0.4, 0.6];
  const bend = (z: number) => 0.026 * Math.sin((z + 0.28) / 0.46 * Math.PI);
  const sockO = (dx: number): P[] => {
    const L: [number, number][] = [[-0.052, -0.285], [0.052, -0.285], [0.05, -0.17], [0.043, -0.02], [0.031, 0.12], [0.036, 0.17], [0.07, 0.202], [0.103, 0.218], [0.112, 0.25], [0.085, 0.278], [0.04, 0.27], [-0.012, 0.242], [-0.04, 0.205], [-0.036, 0.12], [-0.048, -0.02], [-0.054, -0.17]];
    return round(L.map(([x, z]) => [x + dx + bend(z), z] as P), [0.01, 0.01, 0.05, 0.05, 0.05, 0.03, 0.04, 0.02, 0.03, 0.03, 0.03, 0.04, 0.03, 0.05, 0.05, 0.05], 5);
  };
  const parts: THREE.Object3D[] = [];
  [-0.092, 0.05].forEach((dx, i) => {
    const m = paint('fsock' + i, uv, '#45AEE6', (g, rnd) => {
      for (let x = -0.2; x < 0.2; x += 0.0068) line(g, [[x, -0.3], [x, 0.3]], 'rgba(15,85,150,0.3)', 0.0022);
      weave(g, uv, rnd, '#cdeeff', 0.004, 0.6);
      const band = (z: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(-0.2, z, 0.4, h); };
      band(-0.3, 0.075, '#3a9ad2'); ribs(g, -0.2, -0.3, 0.4, 0.075, 0.008, '#2a7fb8');
      band(-0.263, 0.018, '#FFC229'); band(-0.232, 0.018, '#FFC229'); band(-0.205, 0.004, '#1F2A5E');
      band(0.03, 0.05, '#2f86c2'); ribs(g, -0.2, 0.03, 0.4, 0.05, 0.006, '#1f6a9e', 'x');
      g.fillStyle = '#1F2A5E'; g.beginPath(); g.arc(dx - 0.042, 0.212, 0.048, 0, 7); g.fill(); g.beginPath(); g.arc(dx + 0.115, 0.255, 0.052, 0, 7); g.fill();
    }, g => { ribs(g, -0.2, -0.3, 0.4, 0.075, 0.008, '#e0e0e0'); for (let x = -0.2; x < 0.2; x += 0.0068) line(g, [[x, -0.22], [x, 0.3]], '#a8a8a8', 0.003); }, { rough: 0.9, bs: 1.8 });
    const s = sheet({ outline: sockO(dx), t: 0.026, r: 0.03, e: 0.01, cell: 0.0072, uv, noise: 0.0018, extra: (_x, z) => (z < -0.225 ? 0.004 : 0),
      creases: [[dx - 0.04, 0.16, dx + 0.04, 0.18, 0.007, -0.005], [dx - 0.03, 0.12, dx + 0.05, 0.135, 0.007, 0.004], [dx - 0.05, -0.08, dx + 0.02, -0.06, 0.012, 0.004]] });
    parts.push(solid(s.geo, m));
  });
  return handle(...parts);
}

// ------------------------------------------------------------------ ball, 0.22: 12 navy pentagons, white and gold hexagons, grooved seams
type Panel = { c: THREE.Vector3; kind: number };
function panels(): Panel[] {
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, pent: Panel[] = [], hex: Panel[] = [];
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(); if (!pent.some(p => p.c.distanceTo(v) < 0.1)) pent.push({ c: v, kind: 1 }); }
  for (let i = 0; i < ico.count; i += 3) {
    const v = new THREE.Vector3(); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(ico, i + k));
    hex.push({ c: v.normalize(), kind: 0 });
  }
  const gold: THREE.Vector3[] = [];
  for (const p of hex) if (gold.every(g => g.angleTo(p.c) > 1.2) && gold.length < 8) { p.kind = 2; gold.push(p.c); }
  return [...pent, ...hex];
}
function ball(): ItemHandle {
  const P_ = panels();
  const gapAt = (x: number, y: number, z: number) => {
    let a = 9, b = 9, k = 0;
    for (const p of P_) {
      const d = Math.acos(Math.max(-1, Math.min(1, x * p.c.x + y * p.c.y + z * p.c.z))) + (p.kind === 1 ? 0.055 : 0);
      if (d < a) { b = a; a = d; k = p.kind; } else if (d < b) b = d;
    }
    return { g: b - a, k };
  };
  const W = 1024, H = 512;
  const map = canvasTex('ball', W, H, g => {
    const img = g.createImageData(W, H), cols = [[246, 242, 234], [34, 52, 108], [255, 190, 46]];
    for (let j = 0; j < H; j++) {
      const th = (j + 0.5) / H * Math.PI;
      for (let i = 0; i < W; i++) {
        const ph = (i + 0.5) / W * Math.PI * 2, q = gapAt(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
        let c = cols[q.k];
        if (q.g < 0.022) c = [70, 62, 92];
        else if (q.g > 0.075 && q.g < 0.092 && ((i + j) % 9) < 5) c = q.k === 1 ? [160, 180, 240] : [120, 112, 145];
        const o = (j * W + i) * 4; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  const geo = new THREE.SphereGeometry(0.11, 80, 56);
  const pos = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const q = gapAt(v.x, v.y, v.z);
    v.multiplyScalar(0.11 - 0.0036 * Math.exp(-((q.g / 0.06) ** 2)));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const me = solid(geo, mat('ball', { map, rough: 0.42 }));
  me.position.y = 0.11; me.rotation.set(0.62, 0.3, 0.18);
  return handle(me);
}

// ------------------------------------------------------------------ one rubber slide, 0.29 x 0.115, toe toward -z
function slipper(): ItemHandle {
  const uv: Rect = [-0.07, -0.15, 0.14, 0.3];
  const out = round([[-0.03, -0.145], [0.035, -0.145], [0.06, -0.075], [0.048, 0.02], [0.046, 0.12], [0.022, 0.145], [-0.022, 0.145], [-0.046, 0.12], [-0.046, 0.02], [-0.058, -0.075]], 0.035, 7);
  const blue = paint('slide', uv, '#2C4FA6', g => {
    for (let z = 0.028; z < 0.125; z += 0.0125) line(g, [[-0.033, z], [0.033, z]], '#1c3578', 0.0045);
    for (let z = -0.125; z < -0.082; z += 0.0125) for (let x = -0.03; x <= 0.03; x += 0.0125) { g.fillStyle = '#4a70c8'; g.beginPath(); g.arc(x, z, 0.003, 0, 7); g.fill(); }
    g.save(); g.strokeStyle = '#6b8fe0'; g.lineWidth = 0.003; g.beginPath(); g.ellipse(0, 0.078, 0.038, 0.062, 0, 0, 7); g.stroke(); g.restore();
  }, undefined, { rough: 0.38 });
  const rimH = (d: number) => 0.0065 * Math.exp(-(((d - 0.007) / 0.005) ** 2));
  const bed = sheet({ outline: out, t: 0.02, r: 0.012, e: 0.012, cell: 0.0048, uv, base: () => 0.012,
    extra: (_x, z, d) => rimH(d) + (d > 0.012 && z > 0.022 && z < 0.13 ? 0.0022 * Math.max(0, Math.cos((z - 0.028) / 0.0125 * Math.PI * 2)) : 0) });
  const under = sheet({ outline: out, t: 0.0125, r: 0.008, e: 0.009, cell: 0.008, uv });
  const um = mat('slide_under', { color: '#1d2f6e', rough: 0.6 });
  const strapT = (x: number) => Math.sqrt(Math.max(0, 1 - (x / 0.062) ** 4));
  const sm = mat('slide_strap', { color: '#3F6FD8', rough: 0.36, side: THREE.DoubleSide });
  const arch = (u: number, v: number, lift: number): [number, number, number] => {
    const x = (u * 2 - 1) * 0.0585, z = -0.05 + (v - 0.5) * (0.108 - 0.022 * (1 - Math.abs(u * 2 - 1)) * 0.3);
    return [x, 0.022 + 0.052 * strapT(x * 0.99) + lift, z];
  };
  const parts: THREE.Object3D[] = [solid(under.geo, um), solid(bed.geo, blue)];
  parts.push(solid(gridGeo(28, 8, (u, v) => arch(u, v, 0.004 * Math.sin(v * Math.PI)), true), sm));
  parts.push(solid(gridGeo(28, 1, (u, v) => arch(u, v, -0.006)), sm));
  for (const v of [0, 1]) parts.push(cord(Array.from({ length: 17 }, (_, i) => arch(i / 16, v, -0.003)), 0.0042, sm, 6));
  const rib = mat('slide_rib', { color: '#D6E4FF', rough: 0.4 });
  for (const v of [0.2, 0.8]) parts.push(cord(Array.from({ length: 17 }, (_, i) => arch(0.06 + i / 16 * 0.88, v, 0.004 * Math.sin(v * Math.PI) + 0.0005)), 0.003, rib, 5));
  const turned = new THREE.Group(); turned.add(...parts); turned.rotation.y = 0.55;
  return handle(turned);
}

export const items: Record<string, ItemBuilder> = { turfShoes, thermal, jerseyShorts, footballSocks, ball, slipper };
