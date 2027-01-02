// Ортақ көмекшілер: сандар, шу, кездейсоқтық, геометрия жинағыш
import * as THREE from 'three';
export type V3 = [number, number, number];
export type V2 = [number, number];
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const smoother = (u: number) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
export const ss = (a: number, b: number, x: number) => smooth((x - a) / ((b - a) || 1e-9));
export const prog = (t: number, a: number, b: number) => clamp((t - a) / ((b - a) || 1e-9));
export const easeOut = (u: number, p = 3) => 1 - Math.pow(1 - clamp(u), p);
export const easeIn = (u: number, p = 3) => Math.pow(clamp(u), p);
export const bump = (t: number, a: number, b: number, c: number, d: number) => ss(a, b, t) * (1 - ss(c, d, t));
export function hash(i: number, s = 0) {
  let h = Math.imul((i | 0) ^ 0x2c1b3c6d, 0x297a2d39) ^ Math.imul((s | 0) + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed: number): () => number {
  let a = (Math.floor(seed) | 0) ^ 0x6d2b79f5;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function vnoise(x: number, y: number, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), k = (p: number, q: number) => hash(p * 7919 + q * 104729, s);
  return lerp(lerp(k(i, j), k(i + 1, j), a), lerp(k(i, j + 1), k(i + 1, j + 1), a), b);
}
export function fbm(x: number, y: number, s = 0, o = 4) { let v = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i * 17); n += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; } return v / n; }
export const col = (h: string) => new THREE.Color(h);
/** sRGB hex → GLSL vec3 (сызықтық) */
export const v3 = (h: string) => { const c = col(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- геометрия жинағыш: бәрі бір буферге, бір материалға ----------
/** қабаттар (суреттер) реттік нөмірі: assets/layers.json + біз салған өрнектер */
export const L = { plaster: 0, rough: 1, damaged: 2, brick: 3, pbrick: 4, planks: 5, wood: 6, door: 7, tiles: 8, reed: 9, bark: 10, linen: 11, marble: 12, dark: 13, rock: 14, girih: 15, horn: 16, carpet: 17, stripe: 18, glaze: 19, carved: 20, flat: 21, kilim: 22, lattice: 23 } as const;
type G = THREE.BufferGeometry;
export interface PutO { c?: string | THREE.Color; l?: number; k?: number; uv?: boolean; em?: number; gloss?: number; ao?: number; uo?: number; vo?: number; sway?: number }
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
/** позиция, нормаль, uv (метр), түс, (қабат, жарқырау, жылтыр, АО) */
export class Bin {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; a: number[] = []; i: number[] = [];
  M = new THREE.Matrix4(); private st: THREE.Matrix4[] = [];
  push(m: THREE.Matrix4) { this.st.push(this.M.clone()); this.M.multiply(m); return this; }
  pop() { this.M.copy(this.st.pop()!); return this; }
  at(x: number, y: number, z: number, ry = 0, s = 1) { return this.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s))); }
  add(g: G, o: PutO = {}) {
    const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, C = g.attributes.color, b = this.p.length / 3, k = o.k ?? 1, c = o.c instanceof THREE.Color ? o.c : col(o.c ?? '#ffffff'), M = this.M;
    _nm.getNormalMatrix(M); const flip = M.determinant() < 0;
    for (let j = 0; j < P.count; j++) {
      _v.fromBufferAttribute(P as any, j); _n.fromBufferAttribute(N as any, j); let uu: number, vv: number;
      if (o.uv && T) { uu = T.getX(j) * k; vv = T.getY(j) * k; }
      else { const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z); if (ay > ax && ay > az) { uu = _v.x; vv = -_v.z; } else if (ax > az) { uu = -_v.z * Math.sign(_n.x || 1); vv = _v.y; } else { uu = _v.x * Math.sign(_n.z || 1); vv = _v.y; } uu *= k; vv *= k; }
      _v.applyMatrix4(M); _n.applyMatrix3(_nm).normalize();
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.u.push(uu + (o.uo ?? 0), vv + (o.vo ?? 0));
      if (C) this.c.push(c.r * C.getX(j), c.g * C.getY(j), c.b * C.getZ(j)); else this.c.push(c.r, c.g, c.b);
      this.a.push(o.l ?? L.flat, o.em ?? 0, o.gloss ?? 0, o.ao ?? 1);
    }
    const I = g.index, q = this.i; const m = I ? I.count : P.count;
    for (let j = 0; j < m; j += 3) { const x = b + (I ? I.getX(j) : j), y = b + (I ? I.getX(j + 1) : j + 1), z = b + (I ? I.getX(j + 2) : j + 2); flip ? q.push(x, z, y) : q.push(x, y, z); }
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, o: PutO & { ry?: number; rx?: number; rz?: number; bev?: number } = {}) {
    const g = o.bev ? bevBox(w, h, d, o.bev) : new THREE.BoxGeometry(w, h, d);
    if (o.ry || o.rx || o.rz) { this.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), V(1, 1, 1))); this.add(g, o); this.pop(); } else { g.translate(x, y, z); this.add(shiftUV(g, x, y, z), o); }
    return this;
  }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, o: PutO & { seg?: number; open?: boolean } = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 10, 1, o.open ?? false), T = g.attributes.uv; for (let i = 0; i < T.count; i++) T.setXY(i, T.getX(i) * 2 * Math.PI * Math.max(r0, r1, .05), T.getY(i) * h); g.translate(x, y, z); return this.add(g, { uv: true, ...o }); }
  ball(r: number, x: number, y: number, z: number, o: PutO & { sy?: number; seg?: number } = {}) { const g = new THREE.SphereGeometry(r, o.seg ?? 12, Math.ceil((o.seg ?? 12) * .7)); g.scale(1, o.sy ?? 1, 1); g.translate(x, y, z); return this.add(g, o); }
  lathe(pts: V2[], x: number, y: number, z: number, o: PutO & { seg?: number; a0?: number; a1?: number } = {}) { const g = latheG(pts, o.seg ?? 16, o.a0, o.a1); g.translate(x, y, z); return this.add(g, { uv: true, ...o }); }
  /** екі нүктенің арасындағы сырық */
  rod(a: V3, b: V3, r: number, o: PutO & { seg?: number; r1?: number } = {}) { return this.add(tube([V(...a), V(...b)], r, o.r1 ?? r, o.seg ?? 6, 0, 1, 1), { uv: true, ...o }); }
  get tris() { return this.i.length / 3; }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(Int8Array.from(this.n, v => Math.round(v * 127)), 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    const c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = clamp(Math.sqrt(Math.max(0, this.c[i])) * 255, 0, 255); g.setAttribute('aCol', new THREE.BufferAttribute(c, 3, true));
    const a = new Uint8Array(this.a.length); for (let i = 0; i < a.length; i += 4) { a[i] = this.a[i]; a[i + 1] = clamp(this.a[i + 1] * 50, 0, 255); a[i + 2] = clamp(this.a[i + 2] * 255, 0, 255); a[i + 3] = clamp(this.a[i + 3] * 255, 0, 255); } g.setAttribute('aL', new THREE.BufferAttribute(a, 4, false));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
/** нормалы бойынша метрлік uv үшін орнын сақтаймыз (жапсарлар түзу шығады) */
function shiftUV(g: G, _x: number, _y: number, _z: number) { return g; }
/** қыры жұмсарған қорап */
export function bevBox(w: number, h: number, d: number, b: number): G {
  const x = w / 2, y = h / 2, z = d / 2; b = Math.min(b, x * .9, y * .9, z * .9); const P: number[] = [], N: number[] = [], I: number[] = [];
  const quad = (a: V3, bb: V3, c: V3, dd: V3, n: V3) => { const k = P.length / 3; for (const q of [a, bb, c, dd]) { P.push(...q); N.push(...n); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const s = Math.SQRT1_2, t = 1 / Math.sqrt(3);
  for (const e of [1, -1]) {
    const q = (a: V3, bb: V3, c: V3, dd: V3, n: V3) => e > 0 ? quad(a, bb, c, dd, n) : quad(dd, c, bb, a, n);
    q([-x + b, -y + b, z * e], [x - b, -y + b, z * e], [x - b, y - b, z * e], [-x + b, y - b, z * e], [0, 0, e]);
    q([x * e, -y + b, z - b], [x * e, -y + b, -z + b], [x * e, y - b, -z + b], [x * e, y - b, z - b], [e, 0, 0]);
    q([-x + b, y * e, z - b], [x - b, y * e, z - b], [x - b, y * e, -z + b], [-x + b, y * e, -z + b], [0, e, 0]);
  }
  for (const a of [1, -1]) for (const c of [1, -1]) {
    const f = a * c > 0, q = (p: V3, r: V3, u: V3, v: V3, n: V3) => f ? quad(p, r, u, v, n) : quad(v, u, r, p, n);
    q([(x - b) * a, -y + b, z * c], [x * a, -y + b, (z - b) * c], [x * a, y - b, (z - b) * c], [(x - b) * a, y - b, z * c], [s * a, 0, s * c]);
    q([-x + b, y * a, (z - b) * c], [-x + b, (y - b) * a, z * c], [x - b, (y - b) * a, z * c], [x - b, y * a, (z - b) * c], [0, s * a, s * c]);
    q([(x - b) * a, y * c, -z + b], [(x - b) * a, y * c, z - b], [x * a, (y - b) * c, z - b], [x * a, (y - b) * c, -z + b], [s * a, s * c, 0]);
  }
  for (const a of [1, -1]) for (const c of [1, -1]) for (const e of [1, -1]) { const k = P.length / 3, v: V3[] = [[x * a, (y - b) * c, (z - b) * e], [(x - b) * a, y * c, (z - b) * e], [(x - b) * a, (y - b) * c, z * e]]; for (const q of v) { P.push(...q); N.push(a * t, c * t, e * t); } a * c * e > 0 ? I.push(k, k + 1, k + 2) : I.push(k, k + 2, k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** айналма дене: нүктелер [радиус, биіктік] төменнен жоғары, uv метрмен */
export function latheG(pts: V2[], seg = 16, a0 = 0, a1 = Math.PI * 2): G {
  const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], n = pts.length; let len = 0;
  for (let i = 0; i < n; i++) {
    if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const A = pts[Math.max(0, i - 1)], B = pts[Math.min(n - 1, i + 1)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nr = dy / l, ny = -dx / l;
    for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.cos(a), s = Math.sin(a); P.push(c * pts[i][0], pts[i][1], s * pts[i][0]); N.push(c * nr, ny, s * nr); U.push((a1 - a0) * j / seg * Math.max(.05, Math.max(...pts.map(q => q[0]))), len); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** майысқан түтік (бұтақ, арқан, сап) */
export function tube(pts: THREE.Vector3[], r0: number, r1: number, seg = 6, wob = 0, seed = 1, steps = 0): G {
  const C = pts.length > 2 ? new THREE.CatmullRomCurve3(pts) : new THREE.LineCurve3(pts[0], pts[1]) as any, n = steps || Math.max(2, (pts.length - 1) * 3), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = []; const t = V(), a = V(), b = V(), p = V(); let ref = V(0, 0, 1), len = C.getLength();
  for (let i = 0; i <= n; i++) {
    const u = i / n; C.getPoint(u, p); C.getTangent(u, t); if (Math.abs(t.dot(ref)) > .95) ref = Math.abs(t.x) < .8 ? V(1, 0, 0) : V(0, 1, 0); a.crossVectors(t, ref).normalize(); b.crossVectors(t, a).normalize(); ref = a.clone().cross(t).normalize();
    const r = lerp(r0, r1, u);
    for (let j = 0; j <= seg; j++) { const q = (j % seg) / seg * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz = a.z * c + b.z * s, k = r * (1 + wob * (vnoise((j % seg) * 1.7 + seed, u * len * 3, seed) - .5)); P.push(p.x + nx * k, p.y + ny * k, p.z + nz * k); N.push(nx, ny, nz); U.push(j / seg * 6.283 * Math.max(r0, .05), u * len); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const q = i * (seg + 1) + j, w = q + seg + 1; I.push(q, q + 1, w, q + 1, w + 1, w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** жазық пішінді қалыңдату (арка, өрнек): XY жазықтығында, алды +z */
export function extrude(s: THREE.Shape, d: number, bev = 0, seg = 8): G { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -d / 2); return g; }
/** сүйір арка жолы: ені w, тік қабырғасы h, төбесі top; нүктелер солдан оңға */
export function archPts(w: number, h: number, top: number, n = 14): V2[] {
  const r: V2[] = [[-w / 2, 0], [-w / 2, h]]; const a = w / 2, b = top - h;
  // төрт орталықты шығыс аркасы: иығы дөңгелек, ұшы сүйір
  for (let i = 1; i <= n; i++) { const u = i / n, x = -a * (1 - u), y = h + b * (Math.pow(1 - Math.pow(1 - u, 2.15), .5) * .86 + .14 * u); r.push([x, y]); }
  for (let i = n - 1; i >= 1; i--) { const q = r[1 + i]; r.push([-q[0], q[1]]); } r.push([a, h], [a, 0]); return r;
}
export function shapeOf(p: V2[]) { const s = new THREE.Shape(); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); return s; }
export function cv(w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h); return c; }
