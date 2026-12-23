// Small helpers shared by the two sets built here (turf, lecture): a collector that merges static parts into one mesh per material, and
// a few shapes geo.ts does not have.
import * as THREE from 'three';
import { merge, mesh, hash } from '../lib/geo';

type G = THREE.BufferGeometry;
export class Bag {
  private m = new Map<THREE.Material, { list: (G | [G, string])[]; cast: boolean; receive: boolean }>();
  add(mt: THREE.Material, g: G, col?: string | null, cast = true, receive = true) {
    let e = this.m.get(mt);
    if (!e) this.m.set(mt, e = { list: [], cast, receive });
    e.list.push(col ? [g, col] : g);
    return g;
  }
  build(root: THREE.Object3D) {
    for (const [mt, e] of this.m) {
      const o = mesh(merge(e.list), mt, { cast: e.cast, receive: e.receive, name: mt.name });
      o.matrixAutoUpdate = false; o.updateMatrix(); root.add(o);
    }
    this.m.clear();
  }
}
/** a box stretched between two points (square section) */
export function beam(a: [number, number, number], b: [number, number, number], w: number, h = w): G {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
  const g = new THREE.BoxGeometry(w, h, len);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}
/** vary a '#rrggbb' colour in lightness, deterministic */
export function vary(col: string, i: number, amt = 0.12) {
  const c = new THREE.Color(col);
  c.multiplyScalar(1 + (hash(i, 77) - 0.5) * 2 * amt);
  return '#' + c.getHexString();
}

export function countTris(root: THREE.Object3D) {
  let tris = 0, calls = 0;
  root.traverse(o => {
    const m = o as any;
    if (!(m.isMesh || m.isPoints || m.isSprite || m.isLine)) return;
    calls++;
    if (m.isMesh) { const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }
  });
  return `triangles ${Math.round(tris)} draw calls ${calls}`;
}
