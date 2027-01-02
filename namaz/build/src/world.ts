// Дүние: жер, шөп, ағаш, қала, мешіт, қақпалар, көлеңке. Бәрі жүктеу кезінде бір рет құрылады, кейін ештеңе қосылмайды.
import * as THREE from 'three';
import { Bin, hash, L, lerp, rng, V, V2 } from './util';
import { Env, U } from './env';
import { makeLand, ground } from './land';
import { Grass } from './grass';
import { Forest, Group1, Spot } from './forest';
import { buildTown } from './town';
import { mosqueIn, mosqueOut } from './mosque';
import { depthMat, townMat, uEm } from './mats';
import { Gate, makeGate } from './gold';
import { AVENUE, GARDEN, MEADOW, riverX, RIVER_W, TREES } from './plan';
import { LampSpot } from './kit3';
import { Water } from './water';

export const ARCH = { z: -22, r: 5.3, y: 3.5, d: 1.5, t: 1.0, n: 27 };
export class World {
  scene = new THREE.Scene(); land: ReturnType<typeof makeLand>; grass = new Grass(); forest = new Forest(); town = new Map<string, THREE.Mesh>(); gates: Gate[] = []; stones!: THREE.InstancedMesh; stonesSh!: THREE.InstancedMesh; mat = townMat(); dep = depthMat(); stats: Record<string, number> = {};
  water: Water; fr = new THREE.Frustum(); private pm = new THREE.Matrix4();
  constructor(public env: Env, W = 1920, H = 1080) { this.water = new Water(W >> 1, H >> 1); this.scene.add(env.sky); this.land = makeLand(); this.scene.add(this.land.root, this.grass.root, this.forest.root, this.water.root); env.shScene.add(this.forest.sh); this.scene.matrixWorldAutoUpdate = true; }
  put(name: string, b: Bin | THREE.BufferGeometry, shadow = true) { const g = b instanceof Bin ? b.geo() : b, m = new THREE.Mesh(g, this.mat); m.name = name; m.matrixAutoUpdate = false; this.scene.add(m); this.town.set(name, m); this.stats[name] = g.index!.count / 3; if (shadow) { const s = new THREE.Mesh(g, this.dep); s.matrixAutoUpdate = false; this.env.shScene.add(s); } return m; }
  async build(tick: (k: number) => Promise<void>, font: string) {
    const T = buildTown(); let i = 0; for (const p of T.parts) { this.put(p.name, p.bin, p.shadow); if (++i % 6 === 0) await tick(.1 + .3 * i / T.parts.length); } const LP: LampSpot[] = T.lamps; { const b = new Bin(); mosqueOut(b, LP); this.put('mosque', b); } await tick(.45); { const b = new Bin(); mosqueIn(b, LP); this.put('hall', b); } await tick(.5); this.arch();
    for (const l of LP) this.env.addLamp(l.p.x, l.p.y, l.p.z, l.r, l.c, l.i); this.trees(); await tick(.7);
    const G: [string, number, number, number, number, number, number, boolean][] = [['ТАҢ', 47, 18.2, Math.PI / 2, 5.6, 6.9, 0, true], ['БЕСІН', 0, 27.4, 0, 9.4, 9.2, 0, true], ['ЕКІНТІ', -9.6, 0, Math.PI / 2, 6.4, 8.2, 0, true], ['АҚШАМ', -27.5, -29.5, Math.PI / 2, 5.6, 7.2, 0, true], ['ҚҰПТАН', 0, -107.5, 0, 6.6, 7.8, 0, true]]; for (const [n, x, z, ry, w, h] of G) { const g = makeGate(n, font, w, h); g.mesh.position.set(x, ground(x, z) - .02, z); g.mesh.rotation.y = ry; g.mesh.updateMatrix(); g.mesh.matrixAutoUpdate = false; g.c.set(x, h * .6, z); this.scene.add(g.mesh); const s = new THREE.Mesh(g.mesh.geometry, this.dep); s.matrixAutoUpdate = false; s.matrix.copy(g.mesh.matrix); this.env.shScene.add(s); this.gates.push(g); this.stats['gate ' + n] = g.mesh.geometry.index!.count / 3; } await tick(.8);
  }
  private arch() { // 27 тастан қаланатын арка: тіректері мен ағаш қалыбы басынан тұр
    const b = new Bin(), A = ARCH, ri = A.r, x = ri + A.t / 2; for (const s of [-1, 1]) { b.box(A.t + .9, .5, A.d + .9, s * (x + .05), .25, A.z, { l: L.marble, c: '#a59a88', bev: .06 }); for (let i = 0; i < 6; i++) b.box(A.t + .25 - .01 * (i % 2), .49, A.d + .25 - .01 * (i % 2), s * (x + .02 * (hash(i, 3) - .5)), .5 + .25 + i * .5 - .25 + .25, A.z, { l: L.rough, c: i % 2 ? '#d6c6a4' : '#cdbb96', bev: .03 }); b.box(A.t + .6, .22, A.d + .6, s * x, A.y - .09, A.z, { l: L.marble, c: '#b8ac98', bev: .04 }); }
    const n = 27, da = Math.PI / n, a0 = .0; const g = new Bin(), r0 = ri, r1 = ri + A.t, P = (r: number, a: number): V2 => [Math.sin(a) * r, Math.cos(a) * r]; { const s = new THREE.Shape(), k = da / 2 - .003; const q = [P(r0, -k), P(r0, 0), P(r0, k), P(r1, k), P(r1, 0), P(r1, -k)]; q.forEach((v, i) => i ? s.lineTo(v[0], v[1]) : s.moveTo(v[0], v[1])); const e = new THREE.ExtrudeGeometry(s, { depth: A.d - .06, bevelEnabled: true, bevelSize: -.0, bevelThickness: .03, bevelSegments: 1, bevelOffset: -.0 }); e.translate(0, 0, -(A.d - .06) / 2); g.add(e, { l: L.rough, c: '#e2d2ae' }); } const sg = g.geo(); this.stones = new THREE.InstancedMesh(sg, this.mat, n); this.stonesSh = new THREE.InstancedMesh(sg, this.dep, n); this.stones.frustumCulled = this.stonesSh.frustumCulled = false; this.stones.instanceColor = null; this.scene.add(this.stones); this.env.shScene.add(this.stonesSh); this.setStones(() => 0); void a0;
    // ағаш қалып
    for (const z of [A.z - .5, A.z + .5]) { const m = 12; for (let i = 0; i < m; i++) { const a = (i + .5) / m * Math.PI - Math.PI / 2, p = [Math.sin(a) * (ri - .12), Math.cos(a) * (ri - .12)]; b.box(ri * Math.PI / m + .06, .14, .1, p[0], A.y + p[1], z, { l: L.wood, c: '#a9855a', rz: -a }); } b.box(ri * 2 - .1, .16, .12, 0, A.y + .1, z, { l: L.wood, c: '#8f6a45' }); for (const q of [-.6, -.3, 0, .3, .6]) { const h = Math.sqrt(1 - q * q) * (ri - .2); b.box(.13, h, .1, q * ri, A.y + .1 + h / 2, z, { l: L.wood, c: '#8f6a45' }); } for (const s of [-1, 1]) b.box(.16, A.y, .16, s * (ri - .25), A.y / 2, z, { l: L.wood, c: '#8f6a45' }); } for (let i = 0; i < 22; i++) { const a = (i + .5) / 22 * Math.PI - Math.PI / 2; b.box(.66, .05, 1.35, Math.sin(a) * (ri - .03), A.y + Math.cos(a) * (ri - .03), A.z, { l: L.planks, c: '#b8935f', rz: -a }); }
    this.put('arch', b);
  }
  /** f(i) – i-ші тастың орнына келуі: 0 жоқ … 1 орнында. Тастар екі шеттен ортаға қарай қаланады, соңғысы – төбе тасы */
  setStones(f: (i: number) => number, extra?: (i: number, m: THREE.Matrix4) => void) { const A = ARCH, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = V(0, 0, 1); let c = 0; for (let i = 0; i < A.n; i++) { const k = f(i); if (k <= 0) continue; const j = i === A.n - 1 ? 13 : i % 2 ? A.n - 1 - (i >> 1) : i >> 1, a = (j + .5) / A.n * Math.PI - Math.PI / 2; q.setFromAxisAngle(Z, -a); m.compose(V(Math.sin(a) * 0, A.y, A.z), q, V(1, 1, 1)); if (k < 1) { const up = (1 - k); m.setPosition(Math.sin(a) * up * 5, A.y + up * 6 * Math.max(.35, Math.cos(a)), A.z); } extra?.(i, m); this.stones.setMatrixAt(c, m); this.stonesSh.setMatrixAt(c, m); c++; } this.stones.count = this.stonesSh.count = c; this.stones.visible = this.stonesSh.visible = c > 0; this.stones.instanceMatrix.needsUpdate = this.stonesSh.instanceMatrix.needsUpdate = true; }
  private trees() {
    const E: Spot[] = [], F: Spot[] = [], P: Spot[] = []; TREES.forEach(([x, z, h, k], i) => (k ? P : i % 2 ? E : F).push({ x, z, h })); const r = rng(31); for (let i = 0; i < 26; i++) { const z = lerp(-190, 190, (i + .5) / 26) + (r() - .5) * 6; for (const s of [-1, 1]) { if (r() < .34 || Math.abs(z - 18) < 14) continue; const x = riverX(z) + s * (RIVER_W + 5 + r() * 9); (r() < .5 ? E : F).push({ x, z, h: 6.5 + r() * 3.5 }); } } for (const [x, z] of [[-96, 20], [-108, 34], [-92, 58], [-120, 6], [-100, -70], [-70, 62], [-58, 84], [48, 92], [70, 70], [56, 120], [-34, 118], [-62, 130], [36, 142], [-26, 168], [30, 176], [62, -52], [74, -70], [48, -84], [-60, -96], [-78, -112]] as V2[]) (r() < .5 ? E : F).push({ x, z, h: 7 + r() * 3.5 });
    const t = this.mat, d = this.dep, GR: [string, string, string] = ['#44602c', '#708a3c', '#a9ae52']; this.forest.add(new Group1(11, 'elm', E, GR, t, d)); this.forest.add(new Group1(23, 'elm', F, ['#3d5a30', '#64823c', '#98a650'], t, d)); this.forest.add(new Group1(5, 'poplar', P, ['#3f5e38', '#688a48', '#a2b060'], t, d));
    const Ap: Spot[] = []; const [gx, gz] = GARDEN; for (const [x, z] of [[-9, -5], [-8, 4], [-3, 9], [5, 9.5], [10, 5], [11, -3], [7, -10], [-2, -11]] as V2[]) Ap.push({ x: gx + x, z: gz + z, h: 4.4 + r() * .9 }); this.forest.add(new Group1(8, 'apple', Ap, ['#4c6e30', '#7c9a40', '#b4b858'], t, d)); this.forest.add(new Group1(19, 'big', [{ x: MEADOW[0] - 3, z: MEADOW[1] - 7, h: 10.5 }], ['#42602e', '#6c8a3a', '#a4ac50'], t, d)); void AVENUE;
    for (const g of this.forest.groups) { this.stats['tree ' + g.kind.o.h + 'm wood'] = g.kind.wood.index!.count / 3; this.stats['tree ' + g.kind.o.h + 'm leaf'] = g.kind.n * 2; }
  }
  /** негізгі кадрдың алдында: шағылысу */
  mirror(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, w: number, h: number) { this.water.px.value.set(1 / w, 1 / h); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.water.prepare(r, this.scene, cam, [this.grass.root], this.fr); }
  update(cam: THREE.PerspectiveCamera) { this.forest.update(cam); this.grass.update(cam, ground); uEm.value = Math.min(1, U.uNight.value * 1.1) * 1.0 + .06; }
}
