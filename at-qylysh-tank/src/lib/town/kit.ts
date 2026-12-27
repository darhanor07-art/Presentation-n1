// Shared tools of the two inhabited sets (aqmola, station): merged bins, an exact height grid, limbs and branching trees, the painted sky dome,
// small canvas textures and soft smoke puffs. Everything is deterministic.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { at, hash, rng } from '../geo';
import { canvasTex } from '../tex';
import type { V3 } from '../../types';

export type G = THREE.BufferGeometry;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const col = (c: string) => new THREE.Color(c);

/** matte surface (Lambert): all we need under one sun, and cheap in a software GPU. Cached by key */
const mats = new Map<string, THREE.MeshLambertMaterial>();
export function lam(key: string, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  let m = mats.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); m.name = key; mats.set(key, m); }
  return m;
}

/** collects parts per material and merges them into one mesh each; colour = vertex colour (null keeps the geometry's own) */
export class Bin {
  private map = new Map<THREE.Material, { parts: G[]; cast: boolean; recv: boolean }>();
  add(m: THREE.Material, src: G, c: string | THREE.Color | null = '#ffffff', cast = true, recv = true) {
    const key = m;
    let e = this.map.get(key);
    if (!e) this.map.set(key, e = { parts: [], cast, recv });
    const n = src.attributes.position.count, g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, src.attributes[name] ?? new THREE.BufferAttribute(new Float32Array(n * (name === 'uv' ? 2 : 3)), name === 'uv' ? 2 : 3));
    if (c === null && src.attributes.color) g.setAttribute('color', src.attributes.color);
    else {
      const k = c instanceof THREE.Color ? c : new THREE.Color(c ?? '#ffffff'), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    g.setIndex(src.index ?? Array.from({ length: n }, (_, i) => i));
    e.parts.push(g);
  }
  flush(root: THREE.Object3D) {
    for (const [m, e] of this.map) {
      const mesh = new THREE.Mesh(mergeGeometries(e.parts, false)!, m);
      mesh.castShadow = e.cast; mesh.receiveShadow = e.recv; mesh.matrixAutoUpdate = false; root.add(mesh);
    }
    this.map.clear();
  }
}

/** instances from a list of matrices (and colours) */
export function inst(root: THREE.Object3D, geo: G, m: THREE.Material, list: THREE.Matrix4[], cols?: THREE.Color[], cast = true, recv = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, m, list.length);
  list.forEach((M, i) => { im.setMatrixAt(i, M); if (cols) im.setColorAt(i, cols[i % cols.length]); });
  im.castShadow = cast; im.receiveShadow = recv; im.computeBoundingSphere(); root.add(im); return im;
}
export const M4 = (p: V3, rot: V3 = [0, 0, 0], s: number | V3 = 1) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof s === 'number' ? V(s, s, s) : V(...s));

/** value noise 2D / 3D, 0..1 */
export function noise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, h = (i: number, j: number) => hash(i * 7349 + j, seed + 11);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** a ground mesh on a rectangle grid with free spacing, and its height function: exactly the triangles that are drawn */
export function heightGrid(xs: number[], zs: number[], f: (x: number, z: number) => number, paint: (x: number, z: number, c: THREE.Color) => number, groups: number) {
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), clr = new Float32Array(nx * nz * 3), H = new Float32Array(nx * nz), c = new THREE.Color(), kind = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = f(x, z); H[k] = y; pos.set([x, y, z], k * 3); uv.set([x, -z], k * 2); c.setRGB(1, 1, 1); kind[k] = paint(x, z, c); clr.set([c.r, c.g, c.b], k * 3);
  }
  const ix: number[][] = Array.from({ length: groups }, () => []);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1; ix[kind[a]].push(a, d, b, b, d, e); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(clr, 3));
  geo.setIndex(ix.flat()); let o = 0; ix.forEach((l, g) => { geo.addGroup(o, l.length, g); o += l.length; }); geo.computeVertexNormals();
  const find = (a: number[], v: number) => { let lo = 0, hi = a.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
  const ground = (x: number, z: number) => {
    const i = find(xs, x), j = find(zs, z), u = Math.min(1, Math.max(0, (x - xs[i]) / (xs[i + 1] - xs[i]))), v = Math.min(1, Math.max(0, (z - zs[j]) / (zs[j + 1] - zs[j]))), k = j * nx + i;
    return u + v <= 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + nx] - H[k]) * v : H[k + nx + 1] + (H[k + nx] - H[k + nx + 1]) * (1 - u) + (H[k + 1] - H[k + nx + 1]) * (1 - v);
  };
  return { geo, ground };
}
/** grid lines: from a to b with the spacing of the segment they fall in: [[from, step], ...] then the end */
export function lines(spans: [number, number][], end: number): number[] {
  const out: number[] = [];
  spans.forEach(([a, step], i) => { const b = i + 1 < spans.length ? spans[i + 1][0] : end, n = Math.max(1, Math.round((b - a) / step)); for (let k = 0; k < n; k++) out.push(a + (b - a) * k / n); });
  out.push(end); return out;
}

/** a tapering tube along points; r0 at the start, r1 at the end; uv in metres */
export function limb(pts: V3[], r0: number, r1: number, seg = 7, steps = 0, wob = 0, seed = 1): G {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), len = curve.getLength();
  const n = steps || Math.max(2, Math.round(len * 5)), fr = curve.computeFrenetFrames(n, false), pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], p = V(0, 0, 0);
  for (let i = 0; i <= n; i++) {
    const u = i / n; curve.getPointAt(u, p);
    const r = r0 + (r1 - r0) * u, N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= seg; j++) {
      const a = (j % seg) / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa;
      const k = r * (1 + wob * (noise((j % seg) * 1.7 + seed, u * len * 3, seed) - 0.5));
      pos.push(p.x + nx * k, p.y + ny * k, p.z + nz * k); nor.push(nx, ny, nz); uv.push(j / seg * 2 * Math.PI * Math.max(r0, 0.05), u * len);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}

/** a branching tree: wood geometries and the tips of its twigs (place, direction) for frost or blossom */
export interface Tree { wood: G[]; tips: { p: THREE.Vector3; d: THREE.Vector3; level: number }[] }
export function tree(seed: number, o: { base: V3; trunk: number; r: number; spread: number; levels: number; kids: number; len: number; up: number; lean?: number; seg?: number; twig?: number }): Tree {
  const r = rng(seed), out: Tree = { wood: [], tips: [] };
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, level: number) => {
    const side = V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(len * 0.35);
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(side), end = from.clone().addScaledVector(dir, len).add(side.multiplyScalar(0.4)); end.y += len * o.up * 0.25;
    const thin = level >= o.levels;
    out.wood.push(limb([from.toArray() as V3, mid.toArray() as V3, end.toArray() as V3], rad, thin ? (o.twig ?? 0.006) : rad * 0.62, thin ? 3 : level === 1 ? (o.seg ?? 7) : 5, thin ? 2 : level === 1 ? 5 : 3, level < 2 ? 0.3 : 0, seed + out.wood.length));
    for (let s = level >= 1 ? 0 : 1; s <= 1; s++) if (level >= o.levels - 1) out.tips.push({ p: s ? end : mid, d: dir, level });
    if (thin) return;
    const kids = o.kids + (r() < 0.4 ? 1 : 0), turn = r() * 6.3;
    for (let k = 0; k < kids; k++) {
      const a = turn + k / kids * 6.283 + (r() - 0.5), t = k === 0 ? 1 : 0.35 + r() * 0.65;
      const start = from.clone().lerp(mid, Math.min(1, t * 2)); if (t > 0.5) start.copy(mid).lerp(end, t * 2 - 1);
      const d = V(Math.cos(a) * o.spread, o.up + (r() - 0.5) * 0.5, Math.sin(a) * o.spread).addScaledVector(dir, 0.55).normalize();
      grow(start, d, len * (0.62 + r() * 0.22), rad * (t > 0.9 ? 0.6 : 0.45), level + 1);
    }
  };
  const base = V(...o.base), top = base.clone().add(V((o.lean ?? 0) * o.trunk, o.trunk, 0));
  out.wood.push(limb([base.toArray() as V3, base.clone().lerp(top, 0.5).add(V(0.05, 0, -0.04)).toArray() as V3, top.toArray() as V3], o.r * 1.15, o.r * 0.8, 10, 8, 0.35, seed));
  for (let k = 0; k < o.kids + 1; k++) {
    const a = k / (o.kids + 1) * 6.283 + r() * 1.2, up = k === 0 ? 1.6 : o.up;
    grow(top.clone().add(V(0, -r() * o.trunk * 0.2, 0)), V(Math.cos(a) * o.spread, up, Math.sin(a) * o.spread).normalize(), o.len * (0.8 + r() * 0.35), o.r * 0.55, 1);
  }
  return out;
}

/** the painted sky: a dome as in sets/lab.ts, and a second one over it that fades in (skyK) */
export function dome(maps: THREE.Texture[], turns: number[]) {
  const geo = new THREE.SphereGeometry(240, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5625), group = new THREE.Group();
  const meshes = maps.map((map, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, transparent: i > 0, depthWrite: false }));
    m.rotation.y = turns[i]; m.renderOrder = -10 + i; m.visible = i === 0; m.frustumCulled = false; group.add(m); return m;
  });
  return {
    group,
    set(a: number, b: number, k: number, tint: THREE.Color) {
      meshes.forEach((m, i) => { const on = i === a || (i === b && k > 0); m.visible = on; const mm = m.material as THREE.MeshBasicMaterial; mm.color.copy(tint); mm.opacity = i === a ? 1 : k; mm.transparent = i !== a; m.renderOrder = i === a ? -10 : -9; });
    },
  };
}

/** a soft, lumpy painted puff for chimney smoke */
const puffTex = () => canvasTex('town:puff', 128, 128, (g, r) => {
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.3, d = r() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, R = 14 + r() * 20, gr = g.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
});
/** smoke columns: n puffs rise from each source and drift with the wind; a pure function of t */
export function chimneySmoke(root: THREE.Object3D, sources: { p: V3; s?: number }[], n = 12, colour = '#d8cfd4', wind: V3 = [0.7, 0, 0.1]) {
  const cols: { sprites: THREE.Sprite[]; p: V3; s: number; seed: number }[] = sources.map((src, k) => ({
    p: src.p, s: src.s ?? 1, seed: k + 1,
    sprites: Array.from({ length: n }, () => { const m = new THREE.SpriteMaterial({ map: puffTex(), color: colour, transparent: true, depthWrite: false }); const sp = new THREE.Sprite(m); root.add(sp); return sp; }),
  }));
  const base = col(colour);
  return (t: number, tint: THREE.Color) => {
    for (const c of cols) c.sprites.forEach((sp, i) => {
      const life = 7, u = (((t + i * life / n + hash(c.seed) * life) % life) + life) % life / life, m = sp.material, h = 3.6 * c.s;
      const j = hash(i, c.seed), drift = u * u * h;
      sp.position.set(c.p[0] + wind[0] * drift + Math.sin(u * 7 + j * 6) * 0.14 * u * c.s, c.p[1] + h * (u * 1.25 - u * u * 0.35), c.p[2] + wind[2] * drift + Math.cos(u * 6 + j * 9) * 0.14 * u * c.s);
      const s = (0.34 + 2.0 * u) * c.s; sp.scale.set(s, s * 0.85, 1); m.rotation = j * 6 + u * (j - 0.5) * 2;
      m.opacity = 0.75 * Math.min(1, u * 9) * (1 - u) * (1 - u * 0.3); m.color.copy(base).multiply(tint);
    });
  };
}
/** an additive soft halo (window, lamp) */
export function halo(root: THREE.Object3D, p: V3, size: number, colour: string, opacity: number) {
  const map = canvasTex('town:halo', 128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) { const u = i / 8; gr.addColorStop(u, `rgba(255,255,255,${Math.pow(1 - u, 2.2)})`); } g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const m = new THREE.SpriteMaterial({ map, color: colour, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(m); s.position.set(...p); s.scale.set(size, size, 1); root.add(s); return m;
}
/** a lumpy stone / clod */
export function lump(r: number, seed: number, detail = 1): G {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * noise(p.getX(i) / r * 2 + seed, (p.getY(i) + p.getZ(i)) / r * 2, seed); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
export { at };
