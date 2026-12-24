// Small helpers of the lookout tower (lifted in spirit from qysqy-kamp's exterior kit): a per-material merge bin, rough-hewn logs.
import * as THREE from 'three';
import { hash, mesh } from '../lib/geo';
import type { V3 } from '../types';

export type G = THREE.BufferGeometry;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** non-indexed copy with a colour per vertex (hex, or keeping the colours it has) times k */
export function paint(g: G, hex?: string, k = 1): G {
  const n = g.index ? g.toNonIndexed() : g;
  const count = n.attributes.position.count;
  if (hex || !n.attributes.color) {
    const c = new THREE.Color(hex ?? '#ffffff').multiplyScalar(k), a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return n;
}
export function join(list: G[]): G {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as [string, number][]) {
    const a = new Float32Array(n * size);
    let o = 0;
    for (const g of list) {
      const src = g.attributes[name];
      if (src) a.set((src.array as Float32Array).subarray(0, src.count * size), o);
      o += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
}
/** collects parts per material and turns each material into one static mesh */
export class Bin {
  private parts = new Map<THREE.Material, { list: G[]; cast: boolean; receive: boolean }>();
  add(m: THREE.Material, g: G, hex?: string, k = 1) {
    let e = this.parts.get(m);
    if (!e) this.parts.set(m, (e = { list: [], cast: true, receive: true }));
    e.list.push(paint(g, hex, k));
    return this;
  }
  shadow(m: THREE.Material, cast: boolean, receive = true) { const e = this.parts.get(m); if (e) { e.cast = cast; e.receive = receive; } }
  flush(root: THREE.Object3D) {
    for (const [m, e] of this.parts) {
      const me = mesh(join(e.list), m, { cast: e.cast, receive: e.receive, name: m.name });
      me.matrixAutoUpdate = false;
      root.add(me);
    }
    this.parts.clear();
  }
}

/** a rough-hewn log from a to b: a lumpy, slightly faceted round with flat sawn ends; uv in metres, grain along it */
export function log(a: V3, b: V3, r: number, seed = 1, rough = 0.1, sides = 9): G {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(), t = d.clone().normalize();
  const s = Math.abs(t.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0), u = V(0, 0, 0).crossVectors(s, t).normalize(), v = V(0, 0, 0).crossVectors(t, u);
  const n = Math.max(2, Math.ceil(len / 0.35)), pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let j = 0; j <= n; j++) {
    const q = A.clone().addScaledVector(d, j / n);
    for (let i = 0; i <= sides; i++) {
      const k = i % sides, a2 = k / sides * Math.PI * 2 + seed;
      const rr = r * (1 + (hash(k * 13 + j * 7, seed) - 0.5) * 2 * rough + (hash(k, seed + 5) - 0.5) * rough);
      const p = q.clone().addScaledVector(u, Math.cos(a2) * rr).addScaledVector(v, Math.sin(a2) * rr);
      pos.push(p.x, p.y, p.z); uv.push(j / n * len + seed * 0.37, i / sides * Math.PI * 2 * r);
    }
  }
  const W = sides + 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < sides; i++) { const a0 = j * W + i; ix.push(a0, a0 + 1, a0 + W + 1, a0, a0 + W + 1, a0 + W); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  g.computeVertexNormals();
  const parts = [g.toNonIndexed()];
  for (const end of [0, 1]) {
    const cp: number[] = [], cu: number[] = [], c = end ? B : A, base = end ? n * W : 0;
    for (let i = 0; i < sides; i++) {
      const p = (k: number) => V(pos[(base + k) * 3], pos[(base + k) * 3 + 1], pos[(base + k) * 3 + 2]);
      const tri = end ? [c, p(i), p(i + 1)] : [c, p(i + 1), p(i)];
      for (const q of tri) { cp.push(q.x, q.y, q.z); cu.push(q.x * 3 + q.y, q.z * 3 + q.y); }
    }
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); e.computeVertexNormals();
    parts.push(e);
  }
  const col = (x: G) => paint(x);
  return join(parts.map(col));
}
