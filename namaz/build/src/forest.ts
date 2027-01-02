// Ағаштарды орналастыру: түрлері бір рет құрылады, кадрға түскендері ғана сызылады, алыстағысы жеңіл.
import * as THREE from 'three';
import { Bin, hash, L, tube, V } from './util';
import { TreeKind, SPECIES, leafMat } from './trees';
import { ground } from './land';

export interface Spot { x: number; z: number; h?: number; ry?: number; y?: number; lean?: number }
interface Item { m: THREE.Matrix4; c: THREE.Vector3; r: number; d: number }
export class Group1 {
  root = new THREE.Group(); sh = new THREE.Group(); items: Item[] = []; private wood: THREE.InstancedMesh; private leaf: THREE.InstancedMesh; private far: THREE.InstancedMesh; kind: TreeKind; mat: THREE.ShaderMaterial; lod = 52; max = 400;
  constructor(seed: number, sp: string, spots: Spot[], colors: [string, string, string], town: THREE.Material, dep: THREE.Material, o: { shadow?: boolean } = {}) {
    const S = SPECIES[sp]; this.kind = new TreeKind(seed, S); const k = this.kind; this.mat = leafMat(...colors); const n = spots.length, far = k.lod(.34, 1.62); const im = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return q; }; this.wood = im(k.wood, town); this.leaf = im(k.leaf as THREE.BufferGeometry, this.mat); this.far = im(far, this.mat); this.root.add(this.wood, this.leaf, this.far); const sl = im(k.shadowLeaf, dep), sw = im(k.trunkShadow(), dep); if (o.shadow !== false) this.sh.add(sl, sw);
    const bs = (k.leaf as THREE.BufferGeometry).boundingSphere!; spots.forEach((s, i) => { const sc = (s.h ?? S.h) / S.h * (.94 + .12 * hash(i, seed)), m = new THREE.Matrix4().compose(V(s.x, (s.y ?? ground(s.x, s.z)) - .05, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry ?? hash(i, seed + 1) * 6.283, s.lean ?? (hash(i, seed + 3) - .5) * .06)), V(sc, sc, sc)); this.items.push({ m, c: bs.center.clone().applyMatrix4(m), r: bs.radius * sc + .6, d: 0 }); sl.setMatrixAt(i, m); sw.setMatrixAt(i, m); });
  }
  update(cam: THREE.Camera, fr: THREE.Frustum, s: THREE.Sphere) {
    let w = 0, a = 0, b = 0; for (const it of this.items) { it.d = it.c.distanceTo(cam.position) - it.r; if (it.d > this.max) continue; s.center.copy(it.c); s.radius = it.r; if (!fr.intersectsSphere(s)) continue; this.wood.setMatrixAt(w++, it.m); if (it.d < this.lod) this.leaf.setMatrixAt(a++, it.m); else this.far.setMatrixAt(b++, it.m); }
    const f = (m: THREE.InstancedMesh, n: number) => { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }; f(this.wood, w); f(this.leaf, a); f(this.far, b);
  }
}
export class Forest {
  root = new THREE.Group(); sh = new THREE.Group(); groups: Group1[] = []; private fr = new THREE.Frustum(); private m = new THREE.Matrix4(); private s = new THREE.Sphere();
  add(g: Group1) { this.groups.push(g); this.root.add(g.root); this.sh.add(g.sh); return g; }
  update(cam: THREE.PerspectiveCamera) { this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m); for (const g of this.groups) g.update(cam, this.fr, this.s); }
  lod(k: number) { for (const g of this.groups) g.lod = 52 * k; }
}
void Bin; void L; void tube;
