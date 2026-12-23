// Hygiene things of the packing list. Every item is built at real size, lies on y = 0, centred on x/z, seen from +y, top edge toward -z.
// The small modelling kit at the top is shared with ./tech.ts.
import * as THREE from 'three';
import type { ItemBuilder, ItemHandle } from '../types';
import { canvasTex, mat } from '../lib/tex';

// ---------------------------------------------------------------- kit
export type G = THREE.BufferGeometry;
export type P3 = [number, number, number];
type Finish = 'matte' | 'gloss' | 'metal';
const PI = Math.PI;
export const hsh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** piecewise linear (smoothed) table lookup: rows [t, v0, v1, ...] */
export function table(rows: number[][], t: number): number[] {
  let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1)));
  return a.slice(1).map((v, k) => mix(v, b[k + 1], u));
}

/** a parts bin: coloured geometries, merged into one mesh per finish */
export class Bin {
  parts: Record<Finish, { g: G; c: THREE.Color }[]> = { matte: [], gloss: [], metal: [] };
  add(g: G, color: string, f: Finish = 'matte') { this.parts[f].push({ g, c: new THREE.Color(color) }); return g; }
  into(root: THREE.Object3D) {
    const spec = { matte: { rough: 0.72, metal: 0 }, gloss: { rough: 0.3, metal: 0.04 }, metal: { rough: 0.3, metal: 0.45 } };
    (Object.keys(this.parts) as Finish[]).forEach(f => {
      const list = this.parts[f]; if (!list.length) return;
      root.add(solid(mergeAll(list), mat('itm-' + f, { color: '#ffffff', vc: true, ...spec[f] })));
    });
  }
}
function mergeAll(list: { g: G; c: THREE.Color }[]): G {
  const gs = list.map(p => (p.g.index ? p.g.toNonIndexed() : p.g));
  const n = gs.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  gs.forEach((g, k) => {
    const m = g.attributes.position.count, c = list[k].c;
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
    for (let i = 0; i < m; i++) col.set([c.r, c.g, c.b], (o + i) * 3);
    o += m;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
export function solid(g: G, m: THREE.Material, cast = true): THREE.Mesh {
  const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = true; return x;
}
export function at(g: G, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): G {
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g;
}

/** closed rings (all the same length) joined into a smooth skin; uv: u around, v along */
export function loft(rings: P3[][], cap0 = true, cap1 = true): G {
  const n = rings[0].length, m = rings.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) { pos.push(...rings[j][i % n]); uv.push(i / n, j / (m - 1)); }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nor = g.attributes.normal as THREE.BufferAttribute;
  for (let j = 0; j < m; j++) {
    const a = j * (n + 1), b = a + n;
    const v = new THREE.Vector3(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, v.x, v.y, v.z); nor.setXYZ(b, v.x, v.y, v.z);
  }
  const flat = g.toNonIndexed();
  const caps: G[] = [flat];
  const cap = (ring: P3[], flip: boolean) => {
    const c: P3 = [0, 0, 0]; ring.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; });
    const q: number[] = [];
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; q.push(...c, ...(flip ? a : b), ...(flip ? b : a)); }
    const h = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    h.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((q.length / 3) * 2), 2));
    h.computeVertexNormals(); caps.push(h);
  };
  if (cap0) cap(rings[0], false);
  if (cap1) cap(rings[m - 1], true);
  if (caps.length === 1) return outward(flat);
  const cat = (name: string, size: number) => {
    const arr: number[] = []; caps.forEach(h => { const a = h.attributes[name].array as Float32Array; for (let i = 0; i < a.length; i++) arr.push(a[i]); });
    return new THREE.Float32BufferAttribute(arr, size);
  };
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', cat('position', 3)); out.setAttribute('normal', cat('normal', 3)); out.setAttribute('uv', cat('uv', 2));
  return outward(out);
}
/** turns a non-indexed skin right side out (positive volume about its centre), whichever way its rings ran */
function outward(g: G): G {
  const p = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array, uv = g.attributes.uv.array as Float32Array;
  let cx = 0, cy = 0, cz = 0; const n = p.length / 3;
  for (let i = 0; i < n; i++) { cx += p[i * 3] / n; cy += p[i * 3 + 1] / n; cz += p[i * 3 + 2] / n; }
  let vol = 0;
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i] - cx, ay = p[i + 1] - cy, az = p[i + 2] - cz, bx = p[i + 3] - cx, by = p[i + 4] - cy, bz = p[i + 5] - cz, dx = p[i + 6] - cx, dy = p[i + 7] - cy, dz = p[i + 8] - cz;
    vol += ax * (by * dz - bz * dy) + ay * (bz * dx - bx * dz) + az * (bx * dy - by * dx);
  }
  if (vol >= 0) return g;
  const swap = (a: Float32Array, i: number, j: number, size: number) => { for (let k = 0; k < size; k++) { const t = a[i * size + k]; a[i * size + k] = a[j * size + k]; a[j * size + k] = t; } };
  for (let i = 0; i < n; i += 3) { swap(p, i + 1, i + 2, 3); swap(nor, i + 1, i + 2, 3); swap(uv, i + 1, i + 2, 2); }
  for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
  return g;
}
/** superellipse outline point: e = 2 ellipse, higher = squarer */
export function se(i: number, n: number, a: number, b: number, e: number): [number, number] {
  const t = (i / n) * PI * 2, c = Math.cos(t), s = Math.sin(t);
  return [a * Math.sign(c) * Math.abs(c) ** (2 / e), b * Math.sign(s) * Math.abs(s) ** (2 / e)];
}
/** a body swept along a path. shape(t) = [half width, half height, exponent]; the section stays upright */
export function sweep(path: P3[], shape: (t: number) => number[], steps = 24, n = 12, caps = true): G {
  const c = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const rings: P3[][] = [], Y = new THREE.Vector3(0, 1, 0);
  for (let j = 0; j <= steps; j++) {
    const t = j / steps, p = c.getPoint(t), d = c.getTangent(t);
    const side = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : Y).normalize();
    const up = new THREE.Vector3().crossVectors(side, d).normalize();
    const [a, b, e = 2] = shape(t);
    rings.push(Array.from({ length: n }, (_, i) => {
      const [u, v] = se(i, n, a, b, e);
      return [p.x + side.x * u + up.x * v, p.y + side.y * u + up.y * v, p.z + side.z * u + up.z * v] as P3;
    }));
  }
  return loft(rings, caps, caps);
}
/** body of revolution-like along +z: rows [z, a, b, exponent, yCentre] */
export function alongZ(rows: number[][], n = 24, caps = true): G {
  return loft(rows.map(([z, a, b, e = 2, y = 0]) => Array.from({ length: n }, (_, i) => {
    const [u, v] = se(i, n, a, b, e); return [u, y + v, z] as P3;
  })), caps, caps);
}
/** straight rod or cylinder between two points */
export function rod(p: P3, q: P3, r: number, n = 8, r1 = r): G {
  const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r, len, n, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
  return g;
}
export function cord(pts: P3[], r: number, seg = 90, n = 7): G {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(c, seg, r, n, false);
}
export function ball(r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, n = 10): G {
  const g = new THREE.SphereGeometry(r, n, Math.max(5, n - 3)); g.scale(sx, sy, sz); g.translate(x, y, z); return g;
}
/** rounded-rectangle slab, w along x, d along z, from y = 0 to h, soft edge of size bev */
export function slab(w: number, d: number, h: number, r: number, bev = 0.0015, seg = 5): G {
  const b = Math.min(bev, h / 2.05, w / 4, d / 4), rr = Math.max(0.0001, Math.min(r, w / 2 - 1e-5, d / 2 - 1e-5));
  const outline = (inset: number, y: number): P3[] => {
    const hw = w / 2 - inset, hd = d / 2 - inset, q = Math.max(0.0001, rr - inset), out: P3[] = [];
    [[hw - q, hd - q, 0], [-(hw - q), hd - q, 1], [-(hw - q), -(hd - q), 2], [hw - q, -(hd - q), 3]].forEach(([cx, cz, k]) => {
      for (let i = 0; i <= seg; i++) { const a = (k + i / seg) * PI / 2; out.push([cx + Math.cos(a) * q, y, cz + Math.sin(a) * q]); }
    });
    return out;
  };
  const rings = [outline(b, 0), outline(b * 0.3, b * 0.3), outline(0, b), outline(0, h - b), outline(b * 0.3, h - b * 0.3), outline(b, h)];
  return loft(rings, true, true);
}
/** a horizontal sheet facing +y (canvas top toward -z), optionally draped over a surface yf(x, z) */
export function sheet(w: number, d: number, cx: number, cz: number, yf: (x: number, z: number) => number, nx = 1, nz = 1): G {
  const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, yf(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); return g;
}
export function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export const FONT = 'Inter, "Noto Sans", "DejaVu Sans", Arial, sans-serif';
export function fitText(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, max: number, weight = 800) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(s).width > max && size > 10);
  g.fillText(s, x, y);
}
const handle = (...kids: THREE.Object3D[]): ItemHandle => { const root = new THREE.Group(); if (kids.length) root.add(...kids); return { root }; };

// ---------------------------------------------------------------- toothbrush
// 190 mm. Handle 130 x 17 x 12 mm (curved, two-colour: blue body, cream rubber grip with amber ridges, thumb pad), slim neck, head 36 x 16 x 7,
// 3 x 9 bristle tufts 11 mm high in white / mint / deep teal rows.
const toothbrush: ItemBuilder = () => {
  const b = new Bin();
  const path: P3[] = [[0, 0.0085, 0.095], [0, 0.0075, 0.06], [0, 0.0085, 0.025], [0, 0.0065, -0.012], [0, 0.0062, -0.04], [0, 0.0062, -0.058]];
  const prof = [[0, 0.005, 0.004, 2.4], [0.04, 0.0095, 0.0072, 2.6], [0.2, 0.0105, 0.0078, 2.6], [0.42, 0.0072, 0.0062, 2.4], [0.55, 0.0098, 0.0066, 2.4],
    [0.72, 0.0052, 0.0048, 2], [0.88, 0.0052, 0.0044, 2], [1, 0.0075, 0.004, 2.6]];
  b.add(sweep(path, t => table(prof, t), 44, 16), '#1593d6', 'gloss');
  b.add(at(slab(0.018, 0.038, 0.0075, 0.0085, 0.003), 0, 0.0025, -0.075), '#1593d6', 'gloss');
  b.add(at(slab(0.0125, 0.052, 0.004, 0.006, 0.0018), 0, 0.0125, 0.06), '#fff4e0');
  for (let i = 0; i < 6; i++) b.add(at(slab(0.0105, 0.003, 0.002, 0.0012, 0.0008), 0, 0.0158, 0.044 + i * 0.0068), '#ffb52e');
  b.add(at(slab(0.0105, 0.018, 0.0035, 0.005, 0.0016), 0, 0.0105, 0.005), '#fff4e0');
  b.add(at(slab(0.0055, 0.008, 0.002, 0.0026, 0.0009), 0, 0.0133, 0.005), '#ffb52e');
  b.add(rod([0, 0.006, 0.0935], [0, 0.0105, 0.0935], 0.0022, 10), '#fff4e0');
  const cols = ['#f8fbff', '#35d6b4', '#f8fbff'], tips = ['#ffffff', '#a9f2de', '#ffffff'];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) {
    const x = (c - 1) * 0.0047, z = -0.0895 + r * 0.0036 , h = 0.0112 + (r === 0 ? 0.0024 : 0) + (r % 2) * 0.0007;
    const col = r > 6 ? '#1b7fb8' : cols[c];
    b.add(rod([x, 0.0098, z], [x * 1.08, 0.0098 + h * 0.8, z], 0.00165, 6, 0.0021), col);
    b.add(rod([x * 1.08, 0.0098 + h * 0.8, z], [x * 1.1, 0.0098 + h, z], 0.0021, 6, 0.001), r > 6 ? '#4fb4e0' : tips[c]);
  }
  const h = handle(); b.into(h.root);
  h.root.children.forEach(c => c.scale.set(1.22, 1.1, 1));   // a touch chunkier than life: it has to read from the last row
  return h;
};

// ---------------------------------------------------------------- toothpaste
// 170 mm laminate tube: flat crimp 58 mm wide at the bottom, round (38 mm) at the shoulder, mint stripe print, threaded nozzle without its cap
// (the ribbed teal cap stands beside it), a two-tone curl of paste coming out.
const pasteTex = () => canvasTex('paste-skin', 512, 512, g => {
  g.fillStyle = '#f7fbff'; g.fillRect(0, 0, 512, 512);
  // u 0.25 = the top of the tube (canvas x 128); the crimp is at the canvas top (v = 0 is the bottom row)
  g.fillStyle = '#1aa6c9'; g.fillRect(0, 0, 512, 62);
  g.fillStyle = '#2fd3a8';
  g.beginPath(); g.moveTo(96, 512); g.bezierCurveTo(70, 370, 170, 250, 112, 62); g.lineTo(160, 62); g.bezierCurveTo(215, 250, 118, 370, 150, 512); g.fill();
  g.fillStyle = '#1aa6c9';
  g.beginPath(); g.moveTo(166, 512); g.bezierCurveTo(140, 370, 232, 250, 176, 62); g.lineTo(188, 62); g.bezierCurveTo(248, 250, 156, 370, 180, 512); g.fill();
  // a tooth with a sparkle
  g.save(); g.translate(112, 190); g.fillStyle = '#ffffff'; g.strokeStyle = '#1aa6c9'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(46, -52, 56, 6, 30, 26); g.bezierCurveTo(24, 66, 12, 66, 6, 32);
  g.quadraticCurveTo(0, 22, -6, 32); g.bezierCurveTo(-12, 66, -24, 66, -30, 26); g.bezierCurveTo(-56, 6, -46, -52, 0, -26); g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#ffb52e'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 24, a = i * PI / 4; g.lineTo(166 + Math.cos(a) * r, 132 + Math.sin(a) * r); } g.fill();
});
const toothpaste: ItemBuilder = () => {
  const b = new Bin();
  const rows: number[][] = [];
  const prof = [[0, 0.0285, 0.0012, 6], [0.1, 0.0285, 0.0022, 5], [0.3, 0.0265, 0.0095, 2.6], [0.6, 0.0225, 0.0155, 2.2], [0.88, 0.0195, 0.0185, 2], [0.93, 0.0175, 0.0168, 2], [1, 0.008, 0.008, 2]];
  for (let j = 0; j <= 30; j++) {
    const t = j / 30, [a, h, e] = table(prof, t);
    rows.push([0.078 - 0.13 * t, a, h, e, Math.max(h, 0.0012) + 0.0012 * (1 - t)]);
  }
  const skin = solid(alongZ(rows, 32, false), mat('paste-skin', { map: pasteTex(), rough: 0.34, side: THREE.DoubleSide }));
  for (let i = 0; i < 17; i++) b.add(at(slab(0.0017, 0.012, 0.0034, 0.0006, 0.0006), -0.0264 + i * 0.0033, 0.0004, 0.0825), '#1aa6c9', 'metal');
  b.add(at(slab(0.058, 0.0022, 0.0038, 0.001, 0.0008), 0, 0.0004, 0.0887), '#1788a8', 'metal');
  b.add(rod([0, 0.0112, -0.051], [0, 0.0112, -0.062], 0.0085, 18, 0.0072), '#f7fbff', 'gloss');
  for (let i = 0; i < 3; i++) b.add(at(new THREE.TorusGeometry(0.0077, 0.0009, 6, 18), 0, 0.0112, -0.054 - i * 0.0028), '#dfe9f2', 'gloss');
  // paste: a soft ribbed swirl that leaves the nozzle and rolls into a curl
  const curl: P3[] = [[0, 0.0112, -0.06], [0, 0.0122, -0.068], [0.004, 0.01, -0.077], [0.014, 0.006, -0.079], [0.02, 0.006, -0.072], [0.015, 0.008, -0.067], [0.01, 0.012, -0.071], [0.012, 0.016, -0.0735]];
  b.add(sweep(curl, t => { const r = t > 0.9 ? 0.0062 * (1 - (t - 0.9) * 8) : 0.0062; return [r, r, 2]; }, 46, 12), '#ffffff', 'gloss');
  const c = new THREE.CatmullRomCurve3(curl.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const stripe: P3[] = [];
  for (let j = 0; j <= 40; j++) { const t = 0.04 + 0.86 * j / 40, p = c.getPoint(t), a = t * 9; stripe.push([p.x + Math.cos(a) * 0.0024, p.y + 0.0042, p.z + Math.sin(a) * 0.0024]); }
  b.add(cord(stripe, 0.0019, 60, 6), '#2fd3a8', 'gloss');
  // the cap, standing beside the nozzle
  b.add(rod([-0.031, 0, -0.064], [-0.031, 0.017, -0.064], 0.0128, 20, 0.0112), '#1aa6c9', 'gloss');
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2; b.add(rod([-0.031 + Math.cos(a) * 0.0126, 0.001, -0.064 + Math.sin(a) * 0.0126], [-0.031 + Math.cos(a) * 0.0113, 0.016, -0.064 + Math.sin(a) * 0.0113], 0.0011, 5), '#1788a8', 'gloss'); }
  b.add(rod([-0.031, 0.0168, -0.064], [-0.031, 0.0182, -0.064], 0.0075, 18), '#2fd3a8', 'gloss');
  const h = handle(skin); b.into(h.root); return h;
};

// ---------------------------------------------------------------- towel
// 360 x 260 x 70 mm, folded terry: two soft layers joined by a fat round fold at the front, cream with two teal stripes near the left end,
// a thin amber line between them, stitched hems, visible pile (bump + lumpy surface), a hanging loop at the back left.
const terry = (key: string, color: boolean) => canvasTex(key, 1024, 768, (g, rnd) => {
  if (color) {
    g.fillStyle = '#fbecc9'; g.fillRect(0, 0, 1024, 768);
    const band = (x: number, w: number, c: string) => { g.fillStyle = c; g.fillRect(x, 0, w, 768); };
    band(110, 92, '#12908c'); band(238, 16, '#ffb52e'); band(290, 46, '#12908c');
    g.fillStyle = 'rgba(255,255,255,.28)'; for (const x of [132, 152, 172, 306]) g.fillRect(x, 0, 7, 768);
    g.fillStyle = 'rgba(160,120,60,.35)'; for (const x of [96, 214, 278, 346, 990]) for (let y = 0; y < 768; y += 22) g.fillRect(x, y, 5, 13);
    for (const y of [448, 610]) { g.fillStyle = 'rgba(150,100,60,.3)'; g.fillRect(0, y - 14, 1024, 16); g.fillStyle = 'rgba(150,100,60,.55)'; for (let x = 0; x < 1024; x += 20) g.fillRect(x, y - 22, 11, 4); }
  } else { g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 768); g.fillStyle = '#303030'; g.fillRect(0, 434, 1024, 16); g.fillRect(0, 596, 1024, 16); }
  for (let i = 0; i < 24000; i++) {
    const x = rnd() * 1024, y = rnd() * 768, l = rnd();
    g.fillStyle = color ? (l > 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(120,80,40,.13)') : (l > 0.5 ? '#d8d8d8' : '#3a3a3a');
    g.beginPath(); g.arc(x, y, 1.6 + rnd() * 2.2, 0, 7); g.fill();
  }
}, { srgb: color });
const towel: ItemBuilder = () => {
  const n = 30;
  const layer = (zc: number, yc: number, hd: number, ht: number, hw: number, seed: number, e: number) => {
    const rings: P3[][] = [];
    for (let j = 0; j <= 44; j++) {
      const t = j / 44 * 2 - 1, end = Math.pow(Math.max(0, 1 - Math.abs(t) ** 14), 0.42);
      const x = t * hw;
      rings.push(Array.from({ length: n }, (_, i) => {
        const [u, v] = se(i, n, hd * (0.93 + 0.07 * end), ht * (0.25 + 0.75 * end), e);
        const wob = 0.0022 * Math.sin(x * 38 + seed) + 0.0016 * Math.sin((zc + u) * 55 + seed * 2);
        const fz = (hsh((i % n) * 97 + j, seed) - 0.5) * 0.0022, fy = (hsh(i * 53 + j, seed + 4) - 0.5) * 0.0024;
        return [x + 0.0025 * Math.sin(u * 40 + seed), yc + v + wob * (v > 0 ? 1 : 0.2) + fy, zc - u + fz] as P3;
      }));
    }
    const g = loft(rings, true, true);
    const p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.182) / 0.364, 1 - (p.getZ(i) - p.getY(i) * 0.4 + 0.14) / 0.28);
    return g;
  };
  const m = mat('towel-terry', { map: terry('towel-col', true), bump: terry('towel-bump', false), bumpScale: 1.6, rough: 0.95 });
  const h = handle(
    solid(layer(-0.004, 0.0125, 0.124, 0.0125, 0.18, 1, 3.6), m),
    solid(layer(-0.001, 0.033, 0.12, 0.011, 0.178, 2.7, 3.2), m),
    solid(layer(0.106, 0.022, 0.024, 0.022, 0.1795, 5.1, 2.2), m),
    solid(layer(-0.039, 0.056, 0.088, 0.0145, 0.175, 3.9, 3.0), m),   // the top flap: its edge throws the fold line
  );
  const b = new Bin();
  b.add(cord([[-0.16, 0.03, -0.08], [-0.18, 0.012, -0.095], [-0.196, 0.0045, -0.09], [-0.197, 0.0045, -0.068], [-0.18, 0.012, -0.06], [-0.16, 0.03, -0.066]], 0.0042, 36, 8), '#12908c');
  b.into(h.root); return h;
};

// ---------------------------------------------------------------- bottles
// lying on their backs, cap toward -z. A label sheet is draped on the upper side of the oval body.
type Prof = number[][];   // [z, half width, half depth, exponent]
function bottleBody(prof: Prof, lie: number, color: string, b: Bin) {
  const z0 = prof[0][0], z1 = prof[prof.length - 1][0], rows: number[][] = [];
  for (let j = 0; j <= 44; j++) { const z = mix(z0, z1, j / 44), [a, d, e] = table(prof, z); rows.push([z, a, d, e, lie]); }
  b.add(alongZ(rows, 32), color, 'gloss');
}
function drape(prof: Prof, lie: number, w: number, z0: number, z1: number, lift = 0.0007): G {
  const p = prof.slice().sort((a, c) => a[0] - c[0]);
  return sheet(w, z1 - z0, 0, (z0 + z1) / 2, (x, z) => {
    const [a, d, e] = table(p, z);
    return lie + d * Math.pow(Math.max(0, 1 - Math.abs(x / a) ** e), 1 / e) + lift;
  }, 20, 20);
}
function leaf(g: CanvasRenderingContext2D, x: number, y: number, s: number, ang: number, fill: string, vein: string) {
  g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = fill;
  g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.85, -s * 0.45, s * 0.6, s * 0.6, 0, s); g.bezierCurveTo(-s * 0.6, s * 0.6, -s * 0.85, -s * 0.45, 0, -s); g.fill();
  g.strokeStyle = vein; g.lineWidth = s * 0.08; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -s * 0.6); g.lineTo(0, s * 1.2); g.stroke(); g.restore();
}
function drop(g: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
  g.fillStyle = fill; g.beginPath(); g.moveTo(x, y - s * 1.4); g.bezierCurveTo(x + s * 0.3, y - s * 0.8, x + s, y - s * 0.3, x + s, y + s * 0.15);
  g.arc(x, y + s * 0.15, s, 0, PI); g.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.3, y - s * 0.8, x, y - s * 1.4); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = s * 0.16; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + s * 0.15, s * 0.6, PI * 0.55, PI * 0.95); g.stroke();
}
// shampoo 220 x 75 x 46 mm: white oval bottle with a teal foot, rounded shoulders, collar, amber flip cap with ribs and a thumb notch.
const shampoo: ItemBuilder = () => {
  const b = new Bin(), lie = 0.023;
  const prof: Prof = [[-0.074, 0.013, 0.012, 2], [-0.066, 0.016, 0.0135, 2], [-0.056, 0.030, 0.019, 2.2], [-0.04, 0.037, 0.022, 2.5], [-0.01, 0.0355, 0.0225, 2.6],
    [0.04, 0.0338, 0.022, 2.7], [0.085, 0.037, 0.023, 2.9], [0.104, 0.0368, 0.0228, 3], [0.11, 0.032, 0.019, 3]];
  bottleBody(prof, lie, '#f4fbfa', b);
  const foot: number[][] = [];
  for (let j = 0; j <= 10; j++) { const z = mix(0.082, 0.1103, j / 10), [a, d, e] = table(prof, z); foot.push([z, a + 0.0006, d + 0.0005, e, lie]); }
  b.add(alongZ(foot, 32), '#12a39a', 'gloss');
  b.add(rod([0, lie, -0.072], [0, lie, -0.082], 0.0165, 24), '#12a39a', 'gloss');
  b.add(alongZ([[-0.11, 0.0175, 0.0165, 2.6, lie], [-0.108, 0.0195, 0.0185, 2.6, lie], [-0.083, 0.0208, 0.0198, 2.4, lie], [-0.081, 0.019, 0.018, 2.4, lie]], 28), '#ffad1f', 'gloss');
  for (let i = 0; i <= 8; i++) { const a = PI * (0.06 + 0.88 * i / 8), c = Math.cos(a), s = Math.sin(a); b.add(rod([c * 0.0196, lie + s * 0.0186, -0.106], [c * 0.0208, lie + s * 0.0198, -0.086], 0.0012, 6), '#ffc24d', 'gloss'); }
  b.add(at(slab(0.015, 0.006, 0.0014, 0.0028, 0.0006), 0, lie + 0.0188, -0.104), '#c87d10', 'gloss');
  const tex = canvasTex('lbl-shampoo', 512, 800, g => {
    g.clearRect(0, 0, 512, 800);
    g.fillStyle = '#0f9a93'; rrect(g, 6, 6, 500, 788, 120); g.fill();
    g.strokeStyle = '#ffc24d'; g.lineWidth = 9; rrect(g, 28, 28, 456, 744, 100); g.stroke();
    g.fillStyle = '#e9fffb'; g.beginPath(); g.arc(256, 235, 135, 0, 7); g.fill();
    leaf(g, 215, 240, 90, -0.55, '#1fb57a', '#e9fffb'); leaf(g, 312, 262, 66, 0.75, '#0f9a93', '#e9fffb'); drop(g, 300, 170, 25, '#27c3e6');
    g.fillStyle = '#ffffff'; g.save(); g.translate(256, 488); g.scale(1, 1.45); fitText(g, 'ШАМПУНЬ', 0, 0, 108, 424, 900); g.restore();
    g.fillStyle = '#ffc24d'; rrect(g, 150, 566, 212, 14, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; rrect(g, 120, 620, 272, 18, 9); g.fill(); rrect(g, 170, 662, 172, 18, 9); g.fill();
  });
  const lbl = solid(drape(prof, lie, 0.068, -0.031, 0.072), mat('lbl-shampoo', { map: tex, rough: 0.34, alphaTest: 0.5 }), false);
  const h = handle(lbl); b.into(h.root); return h;
};
// shower gel 200 x 65 mm: deep blue, broad square shoulders, pinched waist, pump with chrome collar and a white head whose spout points right.
const gel: ItemBuilder = () => {
  const b = new Bin(), lie = 0.022;
  const prof: Prof = [[-0.052, 0.012, 0.012, 2], [-0.045, 0.02, 0.015, 2.2], [-0.036, 0.032, 0.021, 3], [-0.018, 0.0335, 0.022, 3.2], [0.03, 0.0262, 0.0205, 2.8],
    [0.072, 0.0325, 0.022, 3.2], [0.094, 0.0318, 0.0215, 3.4], [0.1, 0.027, 0.018, 3.4]];
  bottleBody(prof, lie, '#1650c8', b);
  b.add(rod([0, lie, -0.05], [0, lie, -0.063], 0.0148, 24), '#e8f1ff', 'gloss');
  for (let i = 0; i <= 10; i++) { const a = PI * i / 10; b.add(rod([Math.cos(a) * 0.015, lie + Math.sin(a) * 0.015, -0.052], [Math.cos(a) * 0.015, lie + Math.sin(a) * 0.015, -0.061], 0.0011, 5), '#c9d8f2', 'gloss'); }
  b.add(rod([0, lie, -0.063], [0, lie, -0.068], 0.012, 24), '#dfe6ee', 'metal');
  b.add(rod([0, lie, -0.068], [0, lie, -0.085], 0.0055, 14), '#e6edf4', 'metal');
  b.add(rod([0, lie, -0.083], [0, lie, -0.099], 0.0095, 20, 0.0105), '#f6f8fc', 'gloss');
  b.add(sweep([[-0.006, lie, -0.092], [0.015, lie, -0.092], [0.028, lie, -0.09], [0.033, lie, -0.083]], t => [table([[0, 0.0075, 0.0065], [0.6, 0.0055, 0.0045], [1, 0.0036, 0.0032]], t)[0], table([[0, 0.0075, 0.0065], [0.6, 0.0055, 0.0045], [1, 0.0036, 0.0032]], t)[1], 2.6], 24, 12), '#f6f8fc', 'gloss');
  const tex = canvasTex('lbl-gel', 512, 820, g => {
    g.clearRect(0, 0, 512, 820);
    g.fillStyle = '#eef6ff'; rrect(g, 6, 6, 500, 808, 90); g.fill();
    g.save(); rrect(g, 6, 6, 500, 808, 90); g.clip();
    g.fillStyle = '#35c4f0'; g.beginPath(); g.moveTo(0, 590); g.bezierCurveTo(150, 520, 300, 660, 512, 560); g.lineTo(512, 820); g.lineTo(0, 820); g.fill();
    g.fillStyle = '#1650c8'; g.beginPath(); g.moveTo(0, 660); g.bezierCurveTo(170, 610, 320, 740, 512, 640); g.lineTo(512, 820); g.lineTo(0, 820); g.fill(); g.restore();
    drop(g, 256, 210, 92, '#1f8fe6'); drop(g, 390, 130, 30, '#35c4f0'); drop(g, 130, 265, 22, '#35c4f0');
    g.fillStyle = '#123a9a'; fitText(g, 'ДУШ', 256, 388, 130, 430, 800); fitText(g, 'ГЕЛІ', 256, 510, 130, 430, 800);
    g.fillStyle = '#fff'; for (const [x, y, r] of [[110, 720, 18], [160, 760, 10], [380, 705, 24], [425, 755, 12]]) { g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
  });
  const lbl = solid(drape(prof, lie, 0.05, -0.022, 0.082), mat('lbl-gel', { map: tex, rough: 0.34, alphaTest: 0.5 }), false);
  const h = handle(lbl); b.into(h.root); return h;
};

// ---------------------------------------------------------------- razor
// 150 mm, three blades. Cartridge 45 x 24 mm (graphite frame, three light-metal blades, mint lubricating strip, rubber fins, end clips), two pivot
// arms and a button, curved chrome neck, fat teal handle with graphite rubber pads and ribs, chrome end cap.
const razor: ItemBuilder = () => {
  const b = new Bin();
  b.add(at(slab(0.048, 0.025, 0.008, 0.006, 0.002), 0, 0.006, -0.062), '#2b3448', 'gloss');
  b.add(at(slab(0.04, 0.005, 0.0022, 0.0022, 0.0009), 0, 0.0136, -0.0705), '#3fe0b0', 'gloss');
  for (let i = 0; i < 3; i++) {
    b.add(at(slab(0.039, 0.0023, 0.0016, 0.0003, 0.0003), 0, 0.0136, -0.0646 + i * 0.0044), '#eef3f8', 'metal');
    b.add(at(slab(0.039, 0.0008, 0.0006, 0.0002, 0.0002), 0, 0.014, -0.0629 + i * 0.0044), '#101522');
  }
  for (let i = 0; i < 3; i++) b.add(at(slab(0.04, 0.0012, 0.0018, 0.0005, 0.0005), 0, 0.0134, -0.0553 + i * 0.0021), '#1aa6c9');
  for (const s of [-1, 1]) {
    b.add(at(slab(0.0038, 0.022, 0.0026, 0.0012, 0.0008), s * 0.0218, 0.0137, -0.062), '#dfe6ee', 'metal');
    b.add(cord([[s * 0.0185, 0.008, -0.052], [s * 0.014, 0.009, -0.043], [s * 0.004, 0.009, -0.037]], 0.0024, 16, 8), '#dfe6ee', 'metal');
  }
  b.add(sweep([[0, 0.009, -0.042], [0, 0.0135, -0.028], [0, 0.011, -0.012], [0, 0.0095, 0.002]], t => [table([[0, 0.0055, 0.004], [1, 0.0075, 0.0065]], t)[0], table([[0, 0.0055, 0.004], [1, 0.0075, 0.0065]], t)[1], 2.6], 20, 14), '#e8eef5', 'metal');
  b.add(ball(0.0042, 0, 0.0165, -0.028, 1, 0.55, 1.3), '#ff8a3d', 'gloss');
  const prof = [[0, 0.0075, 0.0067], [0.15, 0.0088, 0.0078], [0.45, 0.0078, 0.0075], [0.8, 0.0105, 0.0095], [0.96, 0.0095, 0.0088], [1, 0.006, 0.006]];
  const path: P3[] = [[0, 0.0095, 0.0], [0, 0.0095, 0.03], [0, 0.01, 0.055], [0, 0.0095, 0.072]];
  b.add(sweep(path, t => [...table(prof, t), 2.4], 30, 18), '#12a39a', 'gloss');
  b.add(at(slab(0.0095, 0.052, 0.003, 0.0045, 0.0012), 0, 0.0167, 0.043), '#2b3448');
  for (let i = 0; i < 8; i++) b.add(at(slab(0.012, 0.0026, 0.0022, 0.001, 0.0008), 0, 0.0185, 0.022 + i * 0.006), '#48546e');
  b.add(sweep([[0, 0.0095, 0.071], [0, 0.0095, 0.077]], () => [0.0082, 0.0078, 2.2], 2, 18), '#e8eef5', 'metal');
  b.add(ball(0.0068, 0, 0.0095, 0.077, 1.05, 1, 0.6), '#e8eef5', 'metal');
  const h = handle(); b.into(h.root); return h;
};

// ---------------------------------------------------------------- nail clipper
// 80 mm chrome: two flat jaws riveted at the right end, curved cutting edges at the left, the lever on top (raised a little, waisted, with a
// ribbed thumb pad and a hole), the post through both jaws, a nail file swung out below.
const clipper: ItemBuilder = () => {
  const b = new Bin(), dark = '#7586a2';
  const bar = (pts: P3[], w: number[][], h: number, col = '#b4c2d8') => b.add(sweep(pts, t => [table(w, t)[0], h, 4], 28, 12), col, 'metal');
  const jawW = [[0, 0.0088], [0.08, 0.0082], [0.45, 0.0062], [0.85, 0.0075], [1, 0.0045]];
  bar([[-0.038, 0.0022, 0], [0, 0.0022, 0], [0.04, 0.0036, 0]], jawW, 0.0019);
  bar([[-0.038, 0.0082, 0], [-0.015, 0.0086, 0], [0.012, 0.0072, 0], [0.04, 0.0058, 0]], jawW, 0.0019);
  for (const y of [0.0028, 0.0074]) b.add(cord([[-0.0362, y, -0.009], [-0.0405, y, -0.005], [-0.0388, y, 0], [-0.0405, y, 0.005], [-0.0362, y, 0.009]], 0.0016, 24, 6), '#f7fafd', 'metal');
  bar([[-0.027, 0.0142, 0], [-0.005, 0.0162, 0], [0.018, 0.0172, 0], [0.042, 0.0165, 0]], [[0, 0.0058], [0.25, 0.0046], [0.55, 0.0056], [0.85, 0.0092], [1, 0.0068]], 0.0018, '#f2f6fb');
  for (let i = 0; i < 5; i++) b.add(at(slab(0.0016, 0.012, 0.0012, 0.0005, 0.0004), 0.0215 + i * 0.0036, 0.0187, 0), dark, 'metal');
  b.add(rod([-0.024, 0.002, 0], [-0.024, 0.0185, 0], 0.0028, 12), '#cdd6e2', 'metal');
  b.add(ball(0.0042, -0.024, 0.0185, 0, 1, 0.5, 1.2), '#f2f6fb', 'metal');
  b.add(rod([0.031, 0.001, 0], [0.031, 0.0092, 0], 0.0026, 12), dark, 'metal');
  b.add(rod([0.031, 0.009, 0], [0.031, 0.0094, 0], 0.0036, 14), '#f7fafd', 'metal');
  const file = (x: number) => [0.031 - x * 0.93, 0.0016, x * 0.37] as P3;
  b.add(sweep([file(0), file(0.03), file(0.056)], t => [table([[0, 0.0034], [0.85, 0.003], [1, 0.0012]], t)[0], 0.0011, 4], 20, 10), '#c3cdda', 'metal');
  for (let i = 0; i < 11; i++) { const [x, , z] = file(0.022 + i * 0.003); b.add(rod([x - 0.0012, 0.0029, z - 0.0026], [x + 0.0006, 0.0029, z + 0.0022], 0.00045, 5), dark, 'metal'); }
  const h = handle(); b.into(h.root);
  h.root.children.forEach(c => { c.position.set(-0.001, 0, -0.005); c.scale.set(1, 1.1, 1.25); });
  return h;
};

// ---------------------------------------------------------------- comb
// 180 x 46 x 6.5 mm, tortoise-shell amber: arched spine, two thick end guards, 16 wide teeth on the left half, 27 fine teeth on the right, rounded tips.
const tortoise = () => canvasTex('tortoise', 512, 128, (g, rnd) => {
  g.fillStyle = '#e8921c'; g.fillRect(0, 0, 512, 128);
  const blot = (c: string, n: number, r0: number, r1: number) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * 512, y = rnd() * 128, r = r0 + rnd() * r1, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr;
      g.save(); g.translate(x, y); g.scale(1.6, 1); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
    }
  };
  blot('rgba(255,200,70,0.9)', 40, 8, 26); blot('rgba(120,45,8,0.95)', 55, 6, 20); blot('rgba(62,22,6,0.95)', 30, 4, 13);
});
const comb: ItemBuilder = () => {
  const geos: G[] = [];
  geos.push(sweep([[-0.0895, 0.0034, -0.012], [-0.05, 0.0034, -0.0155], [0, 0.0034, -0.0167], [0.05, 0.0034, -0.0155], [0.0895, 0.0034, -0.012]],
    t => [table([[0, 0.0045], [0.08, 0.0085], [0.5, 0.0092], [0.92, 0.0085], [1, 0.0045]], t)[0], 0.0033, 3.2], 36, 14));
  const tooth = (x: number, w: number, z1: number, th: number) => geos.push(sweep([[x, 0.0032, -0.012], [x, 0.0032, 0.004], [x, 0.0032, z1]],
    t => [w * (t < 0.6 ? 1 : 1 - (t - 0.6) * 1.0), th * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0.9), 2.6], 5, 7));
  for (let i = 0; i < 16; i++) tooth(-0.0806 + i * 0.0052, 0.0016, 0.0225, 0.0028);
  for (let i = 0; i < 27; i++) tooth(0.0036 + i * 0.00286, 0.00092, 0.0222, 0.0024);
  for (const s of [-1, 1]) tooth(s * 0.0868, 0.0031, 0.0235, 0.0032);
  const all = mergeAll(geos.map(g => ({ g, c: new THREE.Color('#fff') })));
  const p = all.attributes.position, uv = all.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.092) / 0.184, 0.5 - p.getZ(i) / 0.05);
  return handle(solid(all, mat('tortoise', { map: tortoise(), rough: 0.2, metal: 0.05, emissive: '#3a1600', emi: 0.25 })));
};

// ---------------------------------------------------------------- hair dryer
// 240 x 220 mm lying on its side, nozzle to the left, handle down (+z). Coral barrel with a cream ring and seam, graphite concentrator nozzle with a
// slot mouth, rear intake: dark ring with radial slots on the back and a slotted band, round badge, handle with rubber grip, slide switch and cool
// button, strain relief, a coiled cord (two and a half loops with a tie) and a two-pin mains plug.
const dryer: ItemBuilder = () => {
  const b = new Bin(), Y = 0.045, Z = -0.052;
  const coral = '#ff5d4d', graph = '#2a3146', cream = '#fff4e0';
  const barrel = (rows: number[][], col: string, f: Finish = 'gloss', caps = true) =>
    b.add(loft(rows.map(([x, r]) => Array.from({ length: 36 }, (_, i) => { const a = i / 36 * PI * 2; return [x, Y + Math.sin(a) * r, Z - Math.cos(a) * r] as P3; })), caps, caps), col, f);
  barrel([[-0.052, 0.029], [-0.045, 0.036], [-0.02, 0.0425], [0.02, 0.045], [0.06, 0.0445], [0.074, 0.042]], coral);
  barrel([[-0.035, 0.0405], [-0.0345, 0.0412], [-0.029, 0.0424], [-0.0285, 0.0418]], cream);
  barrel([[0.051, 0.0455], [0.052, 0.0462], [0.057, 0.0461], [0.058, 0.0453]], cream);
  barrel([[0.074, 0.0425], [0.078, 0.044], [0.092, 0.041], [0.098, 0.034]], graph);
  barrel([[0.098, 0.033], [0.104, 0.027], [0.108, 0.015], [0.109, 0.004]], '#171c2c', 'matte');
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * PI * 2, p = (x: number, r: number): P3 => [x, Y + Math.sin(a) * r, Z - Math.cos(a) * r];
    b.add(rod(p(0.0995, 0.033), p(0.1095, 0.012), 0.0017, 6), '#c9d3e4', 'metal');
    b.add(rod(p(0.079, 0.0442), p(0.093, 0.0412), 0.0019, 6), '#0d111d');
  }
  b.add(rod([0.106, Y, Z], [0.112, Y, Z], 0.009, 16), coral, 'gloss');
  // concentrator: round to a wide flat slot
  const noz: P3[][] = [[-0.05, 0.03, 0.03, 2], [-0.066, 0.027, 0.027, 2], [-0.07, 0.0285, 0.0285, 2], [-0.085, 0.026, 0.024, 2.2], [-0.112, 0.033, 0.0125, 3], [-0.128, 0.0355, 0.01, 3.6]]
    .map(([x, a, h, e]) => Array.from({ length: 32 }, (_, i) => { const [u, v] = se(i, 32, a, h, e); return [x, Y + v, Z - u] as P3; }));
  b.add(loft(noz, false, false), graph, 'gloss');
  const lip: P3[] = Array.from({ length: 33 }, (_, i) => { const [u, v] = se(i, 32, 0.0352, 0.0098, 3.6); return [-0.128, Y + v, Z - u] as P3; });
  b.add(cord(lip, 0.0022, 64, 6), '#4a5470', 'gloss');
  b.add(at(slab(0.001, 0.064, 0.015, 0.0003, 0.0002), -0.1272, Y - 0.0075, Z), '#05070d');
  // badge on the upper side
  b.add(rod([0.022, Y + 0.043, Z], [0.022, Y + 0.0475, Z], 0.019, 28), '#e8eef5', 'metal');
  b.add(rod([0.022, Y + 0.0475, Z], [0.022, Y + 0.049, Z], 0.0145, 28), cream, 'gloss');
  b.add(at(new THREE.TorusGeometry(0.008, 0.0016, 6, 20), 0.022, Y + 0.0492, Z, PI / 2), '#12a39a', 'gloss');
  // handle
  const hp: P3[] = [[0.026, Y - 0.004, Z + 0.025], [0.033, 0.026, Z + 0.058], [0.045, 0.022, Z + 0.095], [0.056, 0.021, Z + 0.135]];
  b.add(sweep(hp, t => [...table([[0, 0.025, 0.023], [0.25, 0.0185, 0.0185], [0.75, 0.0175, 0.0165], [1, 0.0185, 0.0175]], t), 2.8], 30, 20), coral, 'gloss');
  const curve = new THREE.CatmullRomCurve3(hp.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const onTop = (t: number, dy: number): P3 => { const p = curve.getPoint(t); return [p.x, p.y + dy, p.z]; };
  b.add(sweep([onTop(0.34, 0.0165), onTop(0.55, 0.0158), onTop(0.76, 0.0152)], t => [0.0085, table([[0, 0.001], [0.15, 0.004], [0.85, 0.004], [1, 0.001]], t)[0], 3], 16, 14), graph);
  const sw = onTop(0.47, 0.022);
  b.add(at(slab(0.0125, 0.017, 0.0055, 0.0035, 0.002), sw[0], sw[1] - 0.002, sw[2], 0, 0.3), cream, 'gloss');
  for (let i = -1; i <= 1; i++) b.add(at(slab(0.009, 0.0018, 0.0016, 0.0008, 0.0006), sw[0] + i * 0.0012, sw[1] + 0.003, sw[2] + i * 0.0042, 0, 0.3), '#8d9bb0');
  const cb = onTop(0.68, 0.02);
  b.add(rod([cb[0], cb[1] - 0.004, cb[2]], [cb[0], cb[1] + 0.003, cb[2]], 0.0058, 18), '#27c3e6', 'gloss');
  // strain relief and cord
  const end = onTop(1, 0);
  b.add(rod(end, [end[0] + 0.003, 0.018, end[2] + 0.012], 0.0105, 14, 0.0065), graph);
  for (let i = 0; i < 3; i++) b.add(at(new THREE.TorusGeometry(0.0085 - i * 0.0011, 0.0012, 5, 14), end[0] + 0.001 + i * 0.001, 0.02 - i * 0.001, end[2] + 0.003 + i * 0.0035), '#4a5470');
  const pts: P3[] = [[end[0] + 0.003, 0.018, end[2] + 0.012], [0.052, 0.008, 0.106], [0.022, 0.0036, 0.112]];
  const cx = -0.052, cz = 0.056;
  for (let i = 0; i <= 30; i++) {
    const a = PI / 2 + i / 12 * PI * 2, k = 1 - i * 0.0042;
    pts.push([cx + Math.cos(a) * 0.052 * k, 0.0036 + i * 0.00033, cz + Math.sin(a) * 0.043 * k]);
  }
  pts.push([-0.082, 0.009, 0.074], [-0.097, 0.009, 0.07]);
  b.add(cord(pts, 0.0033, 210, 7), '#353d55', 'gloss');
  b.add(at(slab(0.012, 0.02, 0.02, 0.004, 0.0015), cx + 0.049, 0, cz), '#ffb52e');
  // plug
  b.add(sweep([[-0.095, 0.011, 0.07], [-0.104, 0.011, 0.066], [-0.118, 0.011, 0.062]], t => [...table([[0, 0.005, 0.005], [0.35, 0.011, 0.0095], [0.85, 0.016, 0.0105], [1, 0.0155, 0.01]], t), 3], 16, 16), graph, 'gloss');
  for (const s of [-1, 1]) b.add(rod([-0.117, 0.011, 0.062 + s * 0.0085], [-0.134, 0.011, 0.0575 + s * 0.0085], 0.0026, 10), '#e8eef5', 'metal');
  const h = handle(); b.into(h.root);
  h.root.children.forEach(c => c.position.set(0.011, 0, -0.012));
  return h;
};

export const items: Record<string, ItemBuilder> = { toothbrush, toothpaste, towel, shampoo, gel, razor, clipper, comb, dryer };
