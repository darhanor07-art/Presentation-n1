// Shared by clothes.ts, football.ts and bag.ts: soft "relief garments" cut to an outline, painted in metres, plus small stitched details.
import * as THREE from 'three';
import { canvasTex, mat } from '../lib/tex';

export type P = [number, number];                      // x, z on the table (top edge of a garment toward -z)
export type HFn = (x: number, z: number) => number;
export type Rect = [number, number, number, number];   // x0, z0, width, depth: what a painted canvas covers
export type Crease = [number, number, number, number, number, number];  // x0,z0,x1,z1, half width, height (negative = groove)

const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const hsh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
export function vnoise(x: number, z: number, s = 0): number {
  const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number) => hsh(i * 57 + j * 113, s);
  return (h(ix, iz) * (1 - fx) + h(ix + 1, iz) * fx) * (1 - fz) + (h(ix, iz + 1) * (1 - fx) + h(ix + 1, iz + 1) * fx) * fz;
}

/** rounds the corners of a polygon (r = how far from the corner the curve starts) */
export function round(pts: P[], r: number | number[], n = 5): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
    const rr = Array.isArray(r) ? r[i % r.length] : r;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ka = Math.min(rr, la * 0.48) / la, kc = Math.min(rr, lc * 0.48) / lc;
    const s: P = [b[0] + (a[0] - b[0]) * ka, b[1] + (a[1] - b[1]) * ka], e: P = [b[0] + (c[0] - b[0]) * kc, b[1] + (c[1] - b[1]) * kc];
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]);
    }
  }
  return out;
}
export const rectPts = (x: number, z: number, w: number, d: number, r = 0.02): P[] =>
  round([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], r);

/** signed distance to a polygon (positive inside) and the nearest point of its edge */
export function sdf(poly: P[], x: number, z: number): { d: number; q: P } {
  let best = 1e9, q: P = [x, z], inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
    const px = a[0] + dx * t, pz = a[1] + dz * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < best) { best = d2; q = [px, pz]; }
    if ((b[1] > z) !== (a[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * dx) inside = !inside;
  }
  return { d: inside ? Math.sqrt(best) : -Math.sqrt(best), q };
}

export interface SheetO {
  outline: P[];
  t: number;                 // stuffed height in the middle
  r?: number;                // width of the soft edge
  e?: number;                // thickness at the very edge
  cell?: number;             // grid step
  base?: HFn;                // what it lies on
  creases?: Crease[];
  noise?: number;            // broad folds, metres
  seed?: number;
  extra?: (x: number, z: number, d: number) => number;
  uv: Rect;
}
export interface Sheet { geo: THREE.BufferGeometry; top: HFn }

/** a soft layer of cloth: a subdivided sheet cut to the outline, closed at the edge by a rolled rim */
export function sheet(o: SheetO): Sheet {
  const R = o.r ?? 0.03, E = o.e ?? Math.min(o.t * 0.55, 0.009), base = o.base ?? (() => 0), seed = o.seed ?? 1;
  const xs = o.outline.map(p => p[0]), zs = o.outline.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const cell = o.cell ?? Math.max(x1 - x0, z1 - z0) / 60;
  const nx = Math.max(2, Math.ceil((x1 - x0) / cell)), nz = Math.max(2, Math.ceil((z1 - z0) / cell));
  const rise = (x: number, z: number, d: number) => {
    const k = 1 - cl(d / R), f = cl(d / 0.022);
    let h = E + (o.t - E) * Math.sqrt(Math.max(0, 1 - k * k));
    if (o.noise) h += o.noise * f * (vnoise(x * 14, z * 14, seed) - 0.5 + 0.5 * (vnoise(x * 31 + 7, z * 23, seed + 3) - 0.5)) * 2;
    for (const c of o.creases ?? []) {
      const dx = c[2] - c[0], dz = c[3] - c[1], u = cl(((x - c[0]) * dx + (z - c[1]) * dz) / (dx * dx + dz * dz));
      const dist = Math.hypot(x - c[0] - dx * u, z - c[1] - dz * u);
      h += c[5] * Math.exp(-((dist / c[4]) ** 2)) * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.06 + u * 0.88)))) * f;
    }
    if (o.extra) h += o.extra(x, z, d);
    return Math.max(h, E * 0.6);
  };
  const top: HFn = (x, z) => base(x, z) + rise(x, z, Math.max(0, sdf(o.outline, x, z).d));
  const P_: number[] = [], U: number[] = [], D: number[] = [], inside: boolean[] = [];
  const uvOf = (x: number, z: number) => [(x - o.uv[0]) / o.uv[2], 1 - (z - o.uv[1]) / o.uv[3]];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    const s = sdf(o.outline, x, z); inside.push(s.d > 0);
    let d = s.d;
    if (s.d < cell * 0.45) { x = s.q[0]; z = s.q[1]; d = 0; }
    P_.push(x, base(x, z) + rise(x, z, d), z); U.push(...uvOf(x, z)); D.push(d);
  }
  const I: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    if (!inside[a] && !inside[b] && !inside[c]) return;
    const ax = P_[a * 3], az = P_[a * 3 + 2];
    const area = (P_[b * 3 + 2] - az) * (P_[c * 3] - ax) - (P_[b * 3] - ax) * (P_[c * 3 + 2] - az);
    if (area < 1e-8) return;
    if (D[a] === 0 && D[b] === 0 && D[c] === 0 && sdf(o.outline, (ax + P_[b * 3] + P_[c * 3]) / 3, (az + P_[b * 3 + 2] + P_[c * 3 + 2]) / 3).d < -0.0005) return;
    I.push(a, b, c);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + nx + 1, c = a + 1, d = b + 1;
    tri(a, b, c); tri(c, b, d);
  }
  // rolled rim along every open edge
  const edges = new Map<string, [number, number]>();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = I[t + k], b = I[t + (k + 1) % 3];
    if (edges.has(b + '_' + a)) edges.delete(b + '_' + a); else edges.set(a + '_' + b, [a, b]);
  }
  const nrm = new Map<number, P>();
  for (const [a, b] of edges.values()) {
    const dx = P_[b * 3] - P_[a * 3], dz = P_[b * 3 + 2] - P_[a * 3 + 2], l = Math.hypot(dx, dz) || 1;
    for (const v of [a, b]) { const n = nrm.get(v) ?? [0, 0]; nrm.set(v, [n[0] - dz / l, n[1] + dx / l]); }
  }
  const ring = new Map<number, [number, number]>();
  for (const [v, n] of nrm) {
    const l = Math.hypot(n[0], n[1]) || 1, x = P_[v * 3], y = P_[v * 3 + 1], z = P_[v * 3 + 2], b = base(x, z), h = y - b;
    const i1 = P_.length / 3; P_.push(x + n[0] / l * h * 0.38, b + h * 0.5, z + n[1] / l * h * 0.38); U.push(U[v * 2], U[v * 2 + 1]);
    const i2 = P_.length / 3; P_.push(x, b + 0.0004, z); U.push(U[v * 2], U[v * 2 + 1]);
    ring.set(v, [i1, i2]);
  }
  for (const [a, b] of edges.values()) {
    const A = ring.get(a)!, B = ring.get(b)!;
    I.push(a, A[0], B[0], a, B[0], b, A[0], A[1], B[1], A[0], B[1], B[0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  geo.computeVertexNormals();
  return { geo, top };
}

// ------------------------------------------------------------------ painting, all in metres
export type Draw = (g: CanvasRenderingContext2D, rnd: () => number) => void;
/** a painted colour map with a matching bump map over `rect` */
export function paint(key: string, rect: Rect, base: string, color: Draw, bump?: Draw, o: { px?: number; rough?: number; bs?: number; metal?: number } = {}): THREE.MeshStandardMaterial {
  const k = o.px ?? Math.min(1024 / Math.max(rect[2], rect[3]), 2600);
  const w = Math.round(rect[2] * k), h = Math.round(rect[3] * k);
  const wrap = (bg: string, d?: Draw): Draw => (g, rnd) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.save(); g.scale(w / rect[2], h / rect[3]); g.translate(-rect[0], -rect[1]); d?.(g, rnd); g.restore();
  };
  return mat(key, {
    map: canvasTex(key, w, h, wrap(base, color)),
    bump: canvasTex(key + '_b', w, h, wrap('#808080', bump), { srgb: false }),
    bumpScale: o.bs ?? 1.2, rough: o.rough ?? 0.85, metal: o.metal ?? 0,
  });
}
export function line(g: CanvasRenderingContext2D, pts: P[], col: string, w: number, dash?: number[]) {
  g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.restore();
}
/** a row of stitches */
export const stitch = (g: CanvasRenderingContext2D, pts: P[], col: string, w = 0.0016) => line(g, pts, col, w, [0.006, 0.004]);
export function poly(g: CanvasRenderingContext2D, pts: P[], col: string) {
  g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
}
/** soft painted shade along a line (fold shadows) */
export function shade(g: CanvasRenderingContext2D, pts: P[], col: string, w: number, a = 0.5) {
  g.save(); g.globalAlpha = a / 4;
  for (let k = 4; k >= 1; k--) line(g, pts, col, w * k / 4);
  g.restore();
}
/** fine threads over the whole rect */
export function weave(g: CanvasRenderingContext2D, r: Rect, rnd: () => number, col: string, step = 0.004, n = 1) {
  g.save(); g.fillStyle = col;
  for (let z = r[1]; z < r[1] + r[3]; z += step) { g.globalAlpha = 0.08 + 0.12 * rnd(); g.fillRect(r[0], z, r[2], step * 0.4); }
  for (let x = r[0]; x < r[0] + r[2]; x += step) { g.globalAlpha = 0.06 + 0.1 * rnd(); g.fillRect(x, r[1], step * 0.4, r[3]); }
  g.globalAlpha = 0.25;
  for (let i = 0; i < 2200 * n; i++) g.fillRect(r[0] + rnd() * r[2], r[1] + rnd() * r[3], step * 0.5, step * 0.5);
  g.restore();
}
/** ribbing: ridges running along z (dir 'z') or along x */
export function ribs(g: CanvasRenderingContext2D, x: number, z: number, w: number, d: number, step: number, col: string, dir: 'x' | 'z' = 'z') {
  g.fillStyle = col;
  if (dir === 'z') for (let a = x + step / 2; a < x + w; a += step) g.fillRect(a, z, step * 0.45, d);
  else for (let a = z + step / 2; a < z + d; a += step) g.fillRect(x, a, w, step * 0.45);
}
/** the ram's-horn ornament (qoshqar muiiz), centred, `s` = total width */
export function horn(g: CanvasRenderingContext2D, x: number, z: number, s: number, col: string) {
  g.save(); g.translate(x, z); g.scale(s, s); g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = 0.095;
  for (const m of [1, -1]) {
    g.beginPath(); g.moveTo(m * 0.035, 0.22);
    g.bezierCurveTo(m * 0.02, -0.1, m * 0.1, -0.31, m * 0.28, -0.3);
    g.bezierCurveTo(m * 0.53, -0.28, m * 0.55, 0.16, m * 0.32, 0.17);
    g.bezierCurveTo(m * 0.16, 0.18, m * 0.12, -0.06, m * 0.27, -0.08);
    g.bezierCurveTo(m * 0.36, -0.09, m * 0.37, 0.03, m * 0.3, 0.03);
    g.stroke();
  }
  g.fillStyle = col; g.beginPath(); g.moveTo(0, 0.13); g.lineTo(0.09, 0.24); g.lineTo(0, 0.35); g.lineTo(-0.09, 0.24); g.closePath(); g.fill();
  g.restore();
}

// ------------------------------------------------------------------ small solid details
/** a sewn-on button with a rim and four holes, lying at (x, y, z) */
export function button(x: number, y: number, z: number, r: number, col: string, thread = '#3b3346'): THREE.Group {
  const g = new THREE.Group();
  const m = mat('btn' + col, { color: col, rough: 0.35 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, r * 0.45, 12), m); disc.position.y = r * 0.22;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.74, r * 0.2, 4, 12), m); rim.rotation.x = -Math.PI / 2; rim.position.y = r * 0.45;
  g.add(disc, rim);
  const tm = mat('thr' + thread, { color: thread, rough: 0.8 });
  for (const a of [0.78, -0.78]) { const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.7, r * 0.1, r * 0.12), tm); b.position.y = r * 0.47; b.rotation.y = a; g.add(b); }
  g.position.set(x, y - r * 0.08, z);
  g.traverse(c => { c.castShadow = c.receiveShadow = true; });
  return g;
}
/** a thin cord or piping following points */
export function cord(pts: [number, number, number][], r: number, m: THREE.Material, seg = 6, closed = false, n?: number): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(c, n ?? Math.max(12, pts.length * 4), r, seg, closed), m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export function solid(geo: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
  const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; return me;
}
/** a polyline draped on a surface, lifted by `up` */
export function drape(pts: P[], top: HFn, up = 0.001, n = 8): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
    const t = k / n, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
    out.push([x, top(x, z) + up, z]);
  }
  const l = pts[pts.length - 1]; out.push([l[0], top(l[0], l[1]) + up, l[1]]);
  return out;
}
