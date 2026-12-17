// The two apartment blocks of the street: BLOCK_A (9-storey large-panel, glazed balconies, the porch) on the left and BLOCK_B (5 storeys,
// ground-floor shops with lit signs) on the right. Everything repeated is an InstancedMesh (windows, balconies, frames, lit overlays);
// lit things are additive overlays whose per-instance colour is a pure function of t (streetstate.ts). Metres, y up.
import * as THREE from 'three';
import { BLOCK_A, BLOCK_B, SHOPS, ENTRANCE_A, KERB_H, V3 } from './layout';
import * as X from './citytex';
import { bx, bxb, cy, quad, put, merge, tube, hash, planarUV } from './citygeo';
import { tm } from './tex3';
import { ct, glowTex } from './tex2';
import { PalName, winDeath, deathLevel, SIGN_DEATH, LO } from './streetstate';

// ------------------------------------------------------------------------------------------------ instancing helpers
export type Item = { p: V3; ry?: number; rx?: number; rz?: number; s?: number | V3; c?: string | THREE.Color };
const _o = new THREE.Object3D();
export const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, items: Item[], o: { cast?: boolean; recv?: boolean; order?: number } = {}) => {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  m.count = items.length;
  items.forEach((it, i) => {
    _o.position.set(...it.p); _o.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
    const s = it.s ?? 1; if (typeof s === 'number') _o.scale.setScalar(s); else _o.scale.set(...s);
    _o.updateMatrix(); m.setMatrixAt(i, _o.matrix);
    if (it.c !== undefined) m.setColorAt(i, it.c instanceof THREE.Color ? it.c : new THREE.Color(it.c));
  });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.frustumCulled = false; m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; if (o.order !== undefined) m.renderOrder = o.order;
  return m;
};
// an additive overlay set whose brightness follows the lit-state functions (windows, balcony interiors, shop windows)
export class LitLayer {
  items: Item[] = []; base: THREE.Color[] = []; death: number[] = []; dawn: number[] = []; mesh!: THREE.InstancedMesh; key = '';
  constructor(public geo: THREE.BufferGeometry, public mat: THREE.Material) {}
  add(it: Item, k: number, death: number, dawnOn: number) { this.items.push(it); this.base.push(new THREE.Color().setScalar(k)); this.death.push(death); this.dawn.push(dawnOn); }
  build(order = 3) { this.items.forEach((it, i) => (it.c = this.base[i])); this.mesh = inst(this.geo, this.mat, this.items, { order }); return this.mesh; }
  apply(t: number, pal: PalName, key: string) {
    if (key === this.key || !this.mesh) return; this.key = key;
    const c = new THREE.Color();
    for (let i = 0; i < this.items.length; i++) { c.copy(this.base[i]).multiplyScalar(deathLevel(this.death[i], t, pal, this.dawn[i])); this.mesh.setColorAt(i, c); }
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
// a unit-quad sign with its own material (so its level is its own)
export class SignRig {
  constructor(public mat: { color: THREE.Color }, public base: number, public death: number, public dawn = 0) {}
  apply(t: number, pal: PalName) { this.mat.color.setScalar(this.base * deathLevel(this.death, t, pal, this.dawn)); }
}
export type Practical = { id: string; pos: V3; col: string; i: number; death: number; dawn?: number };
export type BlockRig = { root: THREE.Group; lits: LitLayer[]; signs: SignRig[]; practicals: Practical[]; update: (t: number, pal: PalName) => void; extra?: (t: number) => void };

// the quantised key of the lit state: dead windows only change inside the stutter, otherwise on / off / dawn
export const litKey = (t: number, pal: PalName) => (pal === 'dawn' ? 'dawn' : t < LO[0] || t >= 56 ? 'on' : t >= LO[LO.length - 1] + 0.6 ? 'off' : String(Math.floor(t * 30)));

const col = (c: string) => new THREE.Color(c);
const basic = (map: THREE.Texture | null, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...o });
const additive = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const awningTex = () => ct('c_awning', 512, 128, (g, r) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#EFE6D6' : '#B03030'; g.fillRect(i * 32, 0, 32, 128); }
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#EFE6D6' : '#B03030'; g.beginPath(); g.arc(i * 32 + 16, 112, 16, 0, Math.PI); g.fill(); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(30,20,20,${0.05 + r() * 0.2})`; g.fillRect(r() * 512, r() * 128, 1 + r() * 4, 1 + r() * 6); }
});
const wallMat = (key: string, tex: THREE.Texture, rep: [number, number], off: [number, number], o: { rough?: number; bump?: number; color?: string } = {}) => {
  const m = tm(key, tex, { rough: o.rough ?? 0.9, bump: o.bump ?? 2.8, rep, color: o.color }); (m.map as THREE.Texture).offset.set(off[0], off[1]); return m;
};
const FRAME_COLS = ['#F2F0EA', '#F2F0EA', '#F2F0EA', '#EDEAE2', '#7A4A2A', '#7A4A2A', '#5A3A22', '#9DB8A2', '#B8C8D8'];
const GLASS_TINT = ['#C0C8E0', '#A0B0C8', '#D0C0B0', '#B0C0D0'];

// ------------------------------------------------------------------------------------------------ shared window / balcony parts
// a window opening (local: x right, y up from the sill line of the glass, z out of the wall)
const winFrameGeo = (w: number, h: number) => merge([
  bx(w + 0.16, 0.08, 0.13, 0, h + 0.04, 0.03), bx(w + 0.16, 0.08, 0.13, 0, -0.04, 0.03),
  bx(0.08, h, 0.13, -(w / 2 + 0.04), h / 2, 0.03), bx(0.08, h, 0.13, w / 2 + 0.04, h / 2, 0.03),
  bx(0.06, h, 0.11, 0, h / 2, 0.03), bx(w, 0.05, 0.11, 0, h * 0.78, 0.03),
  bx(w + 0.42, 0.07, 0.3, 0, -0.1, 0.1),                      // the projecting sill
  bx(w + 0.36, 0.22, 0.04, 0, h + 0.3, 0.0),                   // a shallow lintel band
]);
const balconyConcGeo = () => merge([
  bx(3.04, 0.17, 1.0, 0, -0.085, 0.5), bx(0.09, 1.02, 0.96, -1.47, 0.51, 0.5), bx(0.09, 1.02, 0.96, 1.47, 0.51, 0.5),
  bx(3.04, 0.07, 0.12, 0, 1.0, 0.96),
]);
const balconyFrameGeo = () => {
  const p: THREE.BufferGeometry[] = [bx(3.0, 0.07, 0.08, 0, 2.46, 0.95), bx(3.0, 0.05, 0.07, 0, 1.78, 0.95), bx(0.07, 0.05, 0.94, -1.47, 2.46, 0.5), bx(0.07, 0.05, 0.94, 1.47, 2.46, 0.5), bx(0.06, 0.05, 0.94, -1.47, 1.78, 0.5), bx(0.06, 0.05, 0.94, 1.47, 1.78, 0.5)];
  for (const x of [-1.47, -0.49, 0.49, 1.47]) p.push(bx(0.07, 1.42, 0.08, x, 1.74, 0.95));
  for (const z of [0.1, 0.5, 0.9]) for (const s of [-1, 1]) p.push(bx(0.06, 1.42, 0.07, s * 1.47, 1.74, z));
  return merge(p);
};

// ------------------------------------------------------------------------------------------------ BLOCK A
export const buildBlockA = (): BlockRig => {
  const root = new THREE.Group(), lits: LitLayer[] = [], signs: SignRig[] = [], practicals: Practical[] = [];
  const { x: X0, z0, z1, depth, floors: F, floorH: FH, plinth: P } = BLOCK_A;
  const H = P + F * FH, MOD = 3.2, ZE = ENTRANCE_A.z, ENT = new Set([0, 5, -5, -10]), RY = Math.PI / 2;
  const zMid = (z0 + z1) / 2, zLen = z1 - z0;

  // the body of the block: panels above the plinth, concrete plinth, a dark tarred roof
  const wall = new THREE.Mesh(bx(depth, H - P, zLen, X0 - depth / 2, P + (H - P) / 2, zMid), wallMat('panelA', X.panelTex('A', '#C2B49A', '#AEA088'), [1 / 6.4, 1 / 5.6], [-0.109375, -P / 5.6]));
  wall.receiveShadow = true; wall.castShadow = true; root.add(wall);
  const plinth = new THREE.Mesh(bx(depth, P + 0.1, zLen, X0 - depth / 2 + 0.05, (P - 0.1) / 2 + 0.05, zMid), X.M.concrete([1 / 1.5, 1 / 1.5], '#9A98A2'));
  plinth.receiveShadow = true; root.add(plinth);
  const coping = new THREE.Mesh(merge([bx(depth + 0.3, 0.5, 0.3, X0 - depth / 2, H + 0.25, z1 + 0.05), bx(depth + 0.3, 0.5, 0.3, X0 - depth / 2, H + 0.25, z0 - 0.05), bx(0.3, 0.5, zLen, X0 + 0.05, H + 0.25, zMid), bx(0.3, 0.5, zLen, X0 - depth, H + 0.25, zMid)]), X.M.concrete([1 / 1.5, 1 / 1.5], '#8E8C96'));
  coping.castShadow = true; root.add(coping);
  root.add(new THREE.Mesh(bx(depth, 0.06, zLen, X0 - depth / 2, H + 0.03, zMid), tm('tar', X.asphaltTex(), { rough: 0.9, rep: [1 / 6, 1 / 6], color: '#555560' })));
  // a cornice shadow-line under the roof and a band over the plinth (breaks the flat wall)
  const band = new THREE.Mesh(merge([bx(0.16, 0.22, zLen, X0 + 0.06, H - 0.35, zMid), bx(0.14, 0.14, zLen, X0 + 0.05, P + 0.05, zMid)]), X.M.concrete([1 / 1.5, 1 / 1.5], '#B0AEB4'));
  band.castShadow = true; root.add(band);

  // ---- window / balcony instances
  const winG0: Item[] = [], winG1: Item[] = [], winFr: Item[] = [], streaks: Item[] = [], bConc: Item[] = [], bPlain: Item[] = [], bOrn: Item[] = [], bFrame: Item[] = [], bGlass: Item[] = [];
  const stairG: Item[] = [], stairFr: Item[] = [], acBody: Item[] = [], acFace: Item[] = [], dishes: Item[] = [], vents: Item[] = [], clutter: Item[] = [];
  const litGeo = quad(1.5, 1.45, 0, 0.725, 0.03), litBalcGeo = quad(2.9, 1.4, 0, 1.75, 0.9), litStairGeo = quad(0.9, 1.3, 0, 0.65, 0.03);
  const LW = [0, 1, 2, 3].map((v) => new LitLayer(litGeo, additive(X.litTex(v)))), LB = [0, 1, 2].map((v) => new LitLayer(litBalcGeo, additive(X.balcLitTex(v)))), LS = new LitLayer(litStairGeo, additive(X.litTex(3)));
  lits.push(...LW, ...LB, LS);
  const winGeo = quad(1.5, 1.45, 0, 0.725, 0.0), stairGeo = quad(0.9, 1.3, 0, 0.65, 0.0), balcGlassGeo = quad(2.9, 1.38, 0, 1.76, 0.935);
  const palette = ['#C0C8E0', '#A0B0C8', '#D0C0B0', '#B0C0D0'];
  let openWin: V3 | null = null;
  for (let i = -12; i <= 5; i++) {
    const zc = ZE + MOD * i, ent = ENT.has(i), L = !ent && i % 2 !== 0;
    for (let f = 0; f < F; f++) {
      const y0 = P + f * FH, hh = hash(i * 31 + f * 7, 1), key = i * 100 + f;
      const lit = hash(key, 3) < 0.4, v = hash(key, 4), death = winDeath(hash(key, 5)), dawnOn = hash(key, 6) < 0.2 ? 0.45 : 0;
      const fc = FRAME_COLS[Math.floor(hash(key, 7) * FRAME_COLS.length)];
      if (ent) {   // the stairwell: a small landing window mid-floor, cold light on some floors
        const wy = y0 + 0.75, p: V3 = [X0 + 0.02, wy, zc];
        stairG.push({ p, ry: RY, c: palette[f % 4] }); stairFr.push({ p, ry: RY, c: '#E8E6E0' });
        if (hash(key, 8) < 0.5) LS.add({ p: [X0 + 0.04, wy, zc], ry: RY }, 1.2, winDeath(hash(key, 9)), hash(key, 10) < 0.25 ? 0.5 : 0);
        streaks.push({ p: [X0 + 0.01, wy - 0.15, zc], ry: RY, s: [1.0, 1.7, 1] });
      } else if (!L || f === 0) {   // a window bay (the ground floor of a balcony bay too: a small grilled window)
        const wy = y0 + 0.95, p: V3 = [X0 + 0.0, wy, zc];
        if (f === 8 && i === -2) { openWin = p; }   // the 9th-floor window that stands open (the story)
        else (hash(key, 11) < 0.5 ? winG0 : winG1).push({ p, ry: RY, c: palette[Math.floor(hash(key, 12) * 4)] });
        winFr.push({ p, ry: RY, c: fc });
        streaks.push({ p: [X0 + 0.012, wy - 0.1, zc], ry: RY, s: [1.6, 2.2, 1] });
        if (lit && !(f === 8 && i === -2)) { const vv = hh < 0.4 ? 0 : hh < 0.68 ? 1 : hh < 0.82 ? 2 : 3; LW[vv].add({ p: [X0 + 0.03, wy, zc], ry: RY }, vv === 2 ? 0.95 : 1.05, death, dawnOn); }
        if (hash(key, 13) < 0.1 && f > 0) { acBody.push({ p: [X0 + 0.17, y0 + 1.5, zc + 1.2], ry: RY }); acFace.push({ p: [X0 + 0.335, y0 + 1.5, zc + 1.2], ry: RY }); }
        if (f === 0) vents.push({ p: [X0 + 0.04, 0.5, zc], ry: RY });
      } else {   // a glazed balcony: slab, side walls, ribbed (or ornament) parapet, wood / PVC frame, glass, curtains lit on some
        const p: V3 = [X0, y0, zc];
        bConc.push({ p, ry: RY }); (hash(key, 14) < 0.13 ? bOrn : bPlain).push({ p: [X0, y0, zc], ry: RY, c: ['#D8D0C2', '#C98A66', '#D6B26A', '#9FB4C4', '#E8E4DC', '#B9C2A0'][Math.floor(hash(key, 15) * 6)] });
        bFrame.push({ p, ry: RY, c: fc }); bGlass.push({ p, ry: RY, c: palette[Math.floor(hash(key, 16) * 4)] });
        streaks.push({ p: [X0 + 0.01, y0 - 0.2, zc], ry: RY, s: [3.0, 2.0, 1] });
        if (lit) LB[Math.floor(hh * 3)].add({ p, ry: RY }, 0.95, death, dawnOn);
        if (hash(key, 17) < 0.2) dishes.push({ p: [X0 + 0.95, y0 + 2.62, zc + (hash(key, 18) < 0.5 ? -1.1 : 1.1)], ry: RY + (hash(key, 19) - 0.5) * 0.5 });
        if (hash(key, 20) < 0.3) clutter.push({ p: [X0 + 0.55, y0 + 0.01, zc + (hash(key, 21) - 0.5) * 1.6], ry: hash(key, 22) * 6, s: 0.3 + hash(key, 23) * 0.35 });
      }
    }
  }
  const mWin = tm('winFrameA', X.frameTex(), { rough: 0.55, bump: 1.5 }), mGlass = [tm('glassA0', X.glassTex(0), { rough: 0.1, noBump: true }), tm('glassA1', X.glassTex(1), { rough: 0.1, noBump: true })];
  const wf = winFrameGeo(1.5, 1.45);
  root.add(inst(wf, mWin, winFr, { cast: false, recv: true }), inst(winGeo, mGlass[0], winG0), inst(winGeo, mGlass[1], winG1), inst(stairGeo, mGlass[0], stairG), inst(winFrameGeo(0.9, 1.3), mWin, stairFr));
  const mStreak = new THREE.MeshBasicMaterial({ map: X.streakTex(), color: '#0A0806', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false });
  root.add(inst(quad(1, 1, 0, -0.5, 0), mStreak, streaks, { order: 1 }));
  const mBConc = X.M.concrete([1 / 1.5, 1 / 1.5], '#A8A6AC');
  root.add(inst(balconyConcGeo(), mBConc, bConc, { cast: true, recv: true }));
  root.add(inst(quad(3.0, 1.0, 0, 0.5, 0.957), tm('ribA', X.ribTex(), { rough: 0.8, bump: 3.2 }), bPlain, { recv: true }), inst(quad(3.0, 1.0, 0, 0.5, 0.957), tm('ornA', X.ornamentTex(), { rough: 0.8, bump: 4.5 }), bOrn, { recv: true }));
  root.add(inst(balconyFrameGeo(), mWin, bFrame, { recv: true }), inst(balcGlassGeo, mGlass[0], bGlass));
  for (const l of [...LW, ...LB, LS]) if (l.items.length) root.add(l.build());
  // balcony clutter: boxes and bikes stacked behind the glass are suggested by dark blobs (cheap boxes)
  root.add(inst(bx(0.5, 0.45, 0.4, 0, 0.22, 0), tm('clut', X.concreteTex(), { rough: 0.9, color: '#6A5A4A', rep: [1, 1] }), clutter));
  // air conditioners, dishes, plinth vents
  root.add(inst(bx(0.8, 0.55, 0.3), tm('acBody', X.concreteTex(), { rough: 0.6, color: '#C8C8C4', rep: [2, 2] }), acBody, { cast: true }), inst(quad(0.74, 0.5), tm('acFace', X.acTex(), { rough: 0.6, bump: 2 }), acFace));
  const dish = merge([put(new THREE.SphereGeometry(0.34, 16, 6, 0, Math.PI * 2, 0, 1.05), 0, 0, 0, Math.PI / 2 - 0.5, 0, 0, 1, 1, 0.55), cy(0.012, 0.012, 0.5, 0, 0.0, 0.25, 6, Math.PI / 2), bx(0.05, 0.05, 0.3, 0, -0.3, -0.1)]);
  root.add(inst(dish, X.M.metal('dish', '#CFCFCC', { rough: 0.5, metal: 0.4 }), dishes, { cast: true }));
  root.add(inst(bx(0.72, 0.4, 0.08, 0, 0, 0.02), X.M.metal('vent', '#2A2C30', { rough: 0.6, metal: 0.5 }), vents));

  // ---- the open 9th-floor window: sash swung out, a curtain blown out of it (the only thing that moves on the facade)
  let curtain: THREE.Mesh | null = null;
  if (openWin) {
    const g = new THREE.Group(); g.position.set(...(openWin as V3)); g.rotation.y = RY; root.add(g);
    g.add(new THREE.Mesh(quad(1.5, 1.45, 0, 0.725, -0.03), basic(null, { color: '#06070C' })));
    const sash = new THREE.Mesh(merge([bx(0.72, 0.05, 0.05, 0, 1.4, 0), bx(0.72, 0.05, 0.05, 0, 0.05, 0), bx(0.05, 1.4, 0.05, -0.34, 0.72, 0), bx(0.05, 1.4, 0.05, 0.34, 0.72, 0), quad(0.7, 1.34, 0, 0.72, 0)]), mWin);
    sash.position.set(0.74, 0, 0.04); sash.rotation.y = -1.25; sash.geometry.translate(-0.37, 0, 0); sash.position.x = 0.74; g.add(sash);
    g.add(new THREE.Mesh(winFrameGeo(1.5, 1.45), mWin));
    curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5, 6, 8), new THREE.MeshStandardMaterial({ color: '#E8E0D0', roughness: 0.95, side: THREE.DoubleSide, map: X.litTex(0), emissive: '#2A1A12' }));
    curtain.position.set(-0.3, 0.7, 0.1); g.add(curtain);
  }

  // ---- drainpipes, the roof: a machine room, TV aerials
  const pipes: THREE.BufferGeometry[] = [];
  for (const j of [-11, -8, -5, -2, 1, 4]) { const z = ZE - MOD / 2 + MOD * j + 0.0 + MOD; pipes.push(cy(0.055, 0.055, H - 1.6, X0 + 0.1, P + (H - 1.6) / 2 - 0.5, z, 8)); for (let y = 2; y < H - 1; y += 3.4) pipes.push(bx(0.06, 0.07, 0.16, X0 + 0.07, y, z)); pipes.push(cy(0.07, 0.055, 0.35, X0 + 0.1, 0.55, z, 8)); }
  root.add(new THREE.Mesh(merge(pipes), X.M.metal('pipe', '#5A5E58', { rough: 0.55, metal: 0.5 })));
  const roofBits = merge([bx(3.8, 2.5, 3.2, X0 - 6, H + 1.25, -12), bx(1.2, 1.4, 1.2, X0 - 3, H + 0.7, 0), bx(0.2, 0.2, 5, X0 - 2, H + 0.9, -30), cy(0.1, 0.1, 2.5, X0 - 4, H + 1.25, -28, 8)]);
  root.add(new THREE.Mesh(roofBits, X.M.concrete([1 / 1.5, 1 / 1.5], '#8A8890')));
  const aer: Item[] = []; for (let k = 0; k < 16; k++) aer.push({ p: [X0 - 0.3 - hash(k, 31) * 1.5, H + 0.5, z1 - 2 - k * 3.4], s: [1, 1.2 + hash(k, 32) * 2.4, 1], ry: hash(k, 33) });
  root.add(inst(merge([cy(0.02, 0.02, 3, 0, 1.5, 0, 5), bx(0.8, 0.03, 0.03, 0, 2.6, 0), bx(0.7, 0.03, 0.03, 0, 2.2, 0), bx(0.6, 0.03, 0.03, 0, 1.8, 0)]), X.M.metal('aer', '#6A6C70', { rough: 0.5 }), aer, { cast: true }));

  // ---- the porches (entrances): ENTRANCE_A is the hero. The group's local axes are the world's: +x out of the wall, z along it.
  for (const i of [0, 5, -5, -10]) {
    const zc = ZE + MOD * i, hero = i === 0;
    const g = new THREE.Group(); g.position.set(X0, 0, zc); root.add(g);
    const conc = X.M.concrete([1 / 1.5, 1 / 1.5], '#9A98A0');
    // landing and steps (the ground floor sits 1.0 m above the pavement: 5 risers of 0.17 over 0.32 m treads)
    const steps: THREE.BufferGeometry[] = [bx(1.0, P - KERB_H, 2.6, 0.5, KERB_H + (P - KERB_H) / 2, 0)];
    for (let k = 0; k < 5; k++) { const top = P - 0.17 * (k + 1); steps.push(bx(0.32, top - KERB_H + 0.0, 2.6, 1.16 + k * 0.32, KERB_H + (top - KERB_H) / 2, 0)); }
    const stepMesh = new THREE.Mesh(merge(steps), conc); stepMesh.castShadow = true; stepMesh.receiveShadow = true; g.add(stepMesh);
    // handrails (steel pipe) on both sides, with posts down to the treads
    const rails: THREE.BufferGeometry[] = [];
    for (const s of [-1.2, 1.2]) {
      rails.push(tube([[0.12, 1.95, s], [1.0, 1.95, s], [2.6, 1.05, s]], 0.026, 6));
      for (const x of [0.12, 1.0, 1.8, 2.6]) { const yt = x <= 1.0 ? 1.95 : 1.95 - (x - 1.0) * (0.9 / 1.6), yb = x <= 1.0 ? P : Math.max(KERB_H, P - 0.17 * (Math.floor((x - 1.0) / 0.32) + 1)); rails.push(cy(0.022, 0.022, yt - yb, x, (yt + yb) / 2, s, 6)); }
    }
    g.add(new THREE.Mesh(merge(rails), X.M.metal('rail', '#7A8078', { rough: 0.5, metal: 0.6 })));
    // door: a concrete frame, the steel leaf (code lock, notice), the lit keypad on top of its painted twin, a house plate
    g.add(new THREE.Mesh(merge([bx(0.3, 0.16, 1.62, 0.1, P + 2.32, 0), bx(0.3, 2.3, 0.14, 0.1, P + 1.15, -0.74), bx(0.3, 2.3, 0.14, 0.1, P + 1.15, 0.74)]), conc));
    const door = new THREE.Mesh(quad(1.1, 2.15, 0, 0, 0), tm('doorA', X.entranceDoorTex(), { rough: 0.55, bump: 2.4, metal: 0.2 })); door.position.set(0.05, P + 1.08, 0); door.rotation.y = Math.PI / 2; g.add(door);
    const kp = new THREE.Mesh(quad(0.26, 0.4, 0, 0, 0), basic(X.keypadTex(), { color: new THREE.Color().setScalar(1.25), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); kp.position.set(0.058, P + 0.96, -0.29); kp.rotation.y = Math.PI / 2; g.add(kp);
    const plate = new THREE.Mesh(quad(0.7, 0.2, 0, 0, 0), tm('plateNum' + i, X.platesTex('num' + i, ['Абай көш. ' + (hero ? 12 : 12 + i)], '#1E4A9A', '#FFFFFF', 512, 144), { rough: 0.5, bump: 0.8 })); plate.position.set(0.02, P + 2.7 + 0.2, 1.2); plate.rotation.y = Math.PI / 2; g.add(plate);
    // the canopy: a precast slab on two steel posts, a bulkhead lamp under it over the door
    const can = new THREE.Mesh(merge([bx(1.9, 0.14, 3.4, 0.95, P + 2.7, 0), bx(0.06, 0.2, 3.4, 1.9, P + 2.62, 0)]), conc); can.castShadow = true; can.receiveShadow = true; g.add(can);
    g.add(new THREE.Mesh(merge([cy(0.045, 0.045, 2.63, 1.75, P + 1.32, -1.55, 8), cy(0.045, 0.045, 2.63, 1.75, P + 1.32, 1.55, 8)]), X.M.metal('post', '#4A4E4A', { rough: 0.5, metal: 0.6 })));
    const lampMat = basic(null, { color: new THREE.Color('#FFE2B0').multiplyScalar(3.0) });
    const lampM = new THREE.Mesh(merge([cy(0.1, 0.11, 0.08, 0, 0, 0, 12), put(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, -0.04, 0)]), lampMat); lampM.position.set(0.3, P + 2.6, 0); g.add(lampM);
    signs.push(new SignRig(lampMat, 3.0, SIGN_DEATH.porch + i * 0.01, 0));
    const glowMat = new THREE.SpriteMaterial({ map: glowTex(), color: '#FFC070', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    const glow = new THREE.Sprite(glowMat); glow.position.set(0.34, P + 2.5, 0); glow.scale.set(hero ? 2.4 : 1.6, hero ? 2.4 : 1.6, 1); g.add(glow);
    signs.push(new SignRig(glowMat as unknown as THREE.MeshBasicMaterial, hero ? 0.8 : 0.5, SIGN_DEATH.porch + i * 0.01, 0));
    practicals.push({ id: 'porch' + i, pos: [X0 + 0.6, P + 2.4, zc], col: '#FFC880', i: hero ? 7 : 3.5, death: SIGN_DEATH.porch });
    if (hero) g.add(new THREE.Mesh(cy(0.2, 0.17, 0.6, 2.75, KERB_H + 0.3, 1.6, 12), X.M.metal('bin', '#2E4A3A', { rough: 0.6, metal: 0.5 })));   // a bin by the steps
  }

  // ---- ground-floor shadow strips: a crease where the plinth meets the pavement
  const crease = new THREE.Mesh(quad(zLen, 0.5), new THREE.MeshBasicMaterial({ color: '#0A0810', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false })); crease.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); crease.position.set(X0 + 0.25, KERB_H + 0.012, zMid); root.add(crease);

  const update = (t: number, pal: PalName) => {
    const k = litKey(t, pal); lits.forEach((l) => l.apply(t, pal, k)); signs.forEach((s) => s.apply(t, pal));
    if (curtain) { const w = Math.sin(t * 1.7) * 0.5 + Math.sin(t * 3.1 + 1) * 0.3; const p = curtain.geometry.attributes.position as THREE.BufferAttribute; const base = (curtain.userData.b ??= p.array.slice()) as Float32Array; for (let v = 0; v < p.count; v++) { const y = base[v * 3 + 1]; const k2 = (0.75 - y) * 0.5; p.setZ(v, 0.18 * Math.max(0, k2) * (1.2 + w) + 0.05 * Math.sin(y * 5 + t * 3)); } p.needsUpdate = true; curtain.geometry.computeVertexNormals(); }
  };
  return { root, lits, signs, practicals, update };
};

// ------------------------------------------------------------------------------------------------ BLOCK B
export const buildBlockB = (): BlockRig => {
  const root = new THREE.Group(), lits: LitLayer[] = [], signs: SignRig[] = [], practicals: Practical[] = [];
  const { x: X0, z0, z1, depth, floors: F, floorH: FH } = BLOCK_B;
  const G0 = KERB_H, GH = FH, H = G0 + F * FH, RY = -Math.PI / 2, zMid = (z0 + z1) / 2, zLen = z1 - z0;
  const shop = new THREE.Mesh(bx(depth, GH, zLen, X0 + depth / 2, G0 + GH / 2, zMid), wallMat('shopWallB', X.shopWallTex(), [1 / 1.6, 1 / 1.6], [0, 0], { rough: 0.35, bump: 2.5 }));
  shop.receiveShadow = true; root.add(shop);
  const upper = new THREE.Mesh(bx(depth, H - G0 - GH, zLen, X0 + depth / 2, G0 + GH + (H - G0 - GH) / 2, zMid), wallMat('panelB', X.panelTex('B', '#D6CFB4', '#C4BCA0'), [1 / 6, 1 / 6], [-1 / 3, -0.025]));
  upper.receiveShadow = true; upper.castShadow = true; root.add(upper);
  root.add(new THREE.Mesh(merge([bx(depth + 0.3, 0.4, 0.3, X0 + depth / 2, H + 0.2, z1 + 0.05), bx(depth + 0.3, 0.4, 0.3, X0 + depth / 2, H + 0.2, z0 - 0.05), bx(0.3, 0.4, zLen, X0 - 0.05, H + 0.2, zMid), bx(0.3, 0.4, zLen, X0 + depth, H + 0.2, zMid), bx(depth, 0.06, zLen, X0 + depth / 2, H + 0.03, zMid)]), X.M.concrete([1 / 1.5, 1 / 1.5], '#8E8C96')));
  const slabBand = new THREE.Mesh(bx(0.5, 0.18, zLen, X0 - 0.2, G0 + GH + 0.05, zMid), X.M.concrete([1 / 1.5, 1 / 1.5], '#A8A6AC')); slabBand.castShadow = true; root.add(slabBand);   // the slab over the shops: a canopy line

  const winG: Item[] = [], winFr: Item[] = [], streaks: Item[] = [], rails: Item[] = [], balDoor: Item[] = [], bSlab: Item[] = [], stairG: Item[] = [], stairFr: Item[] = [], acBody: Item[] = [], acFace: Item[] = [], dishes: Item[] = [], laundry: Item[] = [];
  const litGeo = quad(1.4, 1.5, 0, 0.75, 0.03), LW = [0, 1, 2, 3].map((v) => new LitLayer(litGeo, additive(X.litTex(v)))); const LS = new LitLayer(quad(0.9, 1.3, 0, 0.65, 0.03), additive(X.litTex(3)));
  lits.push(...LW, LS);
  const STAIR = new Set([2, 7, 11, 15]);
  for (let j = 0; j <= 16; j++) {
    const zc = 11.5 - 3 * j, st = STAIR.has(j), balc = !st && j % 3 === 1;
    for (let f = 1; f <= 4; f++) {
      const y0 = G0 + GH + FH * (f - 1), key = 1000 + j * 10 + f, fc = FRAME_COLS[Math.floor(hash(key, 7) * FRAME_COLS.length)];
      const lit = hash(key, 3) < 0.42, hh = hash(key, 4), death = winDeath(hash(key, 5)), dawnOn = hash(key, 6) < 0.2 ? 0.45 : 0;
      const vv = hh < 0.4 ? 0 : hh < 0.68 ? 1 : hh < 0.82 ? 2 : 3;
      if (st) {
        const p: V3 = [X0 - 0.0, y0 + 0.8, zc]; stairG.push({ p, ry: RY, c: GLASS_TINT[f % 4] }); stairFr.push({ p, ry: RY, c: '#E8E6E0' });
        if (hash(key, 8) < 0.55) LS.add({ p: [X0 - 0.03, y0 + 0.8, zc], ry: RY }, 1.2, winDeath(hash(key, 9)), 0);
      } else {
        const p: V3 = [X0 - 0.0, y0 + 0.9, zc];
        winG.push({ p, ry: RY, c: GLASS_TINT[Math.floor(hash(key, 12) * 4)] }); winFr.push({ p, ry: RY, c: fc });
        streaks.push({ p: [X0 - 0.012, y0 + 0.8, zc], ry: RY, s: [1.5, 2.0, 1] });
        if (lit) LW[vv].add({ p: [X0 - 0.03, y0 + 0.9, zc], ry: RY }, vv === 2 ? 0.95 : 1.05, death, dawnOn);
        if (balc) {   // a small open balcony: slab, a steel railing, laundry on some; a door beside the window
          bSlab.push({ p: [X0, y0, zc + 1.0], ry: RY }); rails.push({ p: [X0, y0, zc + 1.0], ry: RY });
          if (hash(key, 30) < 0.5) laundry.push({ p: [X0 - 0.5, y0 + 1.5, zc + 1.0], ry: RY, c: ['#E8E0D0', '#C85A5A', '#5A7AB8', '#F0D060', '#9AB88A'][Math.floor(hash(key, 31) * 5)] });
          if (hash(key, 32) < 0.25) dishes.push({ p: [X0 - 0.5, y0 + 1.0, zc + 1.8], ry: RY });
        }
        if (hash(key, 13) < 0.12) { acBody.push({ p: [X0 - 0.17, y0 + 1.4, zc - 1.05], ry: RY }); acFace.push({ p: [X0 - 0.335, y0 + 1.4, zc - 1.05], ry: RY }); }
      }
    }
  }
  const mWin = tm('winFrameB', X.frameTex(), { rough: 0.55, bump: 1.5 }), mGlass = tm('glassB0', X.glassTex(1), { rough: 0.1, noBump: true });
  root.add(inst(winFrameGeo(1.4, 1.5), mWin, winFr, { recv: true }), inst(quad(1.4, 1.5, 0, 0.75, 0), mGlass, winG), inst(quad(0.9, 1.3, 0, 0.65, 0), mGlass, stairG), inst(winFrameGeo(0.9, 1.3), mWin, stairFr));
  root.add(inst(quad(1, 1, 0, -0.5, 0), new THREE.MeshBasicMaterial({ map: X.streakTex(), color: '#0A0806', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false }), streaks, { order: 1 }));
  for (const l of [...LW, LS]) if (l.items.length) root.add(l.build());
  root.add(inst(bx(2.2, 0.14, 1.0, 0, -0.07, 0.5), X.M.concrete([1 / 1.5, 1 / 1.5], '#A8A6AC'), bSlab, { cast: true, recv: true }));
  // open balcony railing: top rail, posts, and a lower infill of bars
  const railGeo = (() => { const p: THREE.BufferGeometry[] = [bx(2.2, 0.05, 0.05, 0, 1.0, 0.98), bx(0.05, 0.05, 0.95, -1.08, 1.0, 0.5), bx(0.05, 0.05, 0.95, 1.08, 1.0, 0.5)]; for (let k = -10; k <= 10; k++) p.push(cy(0.012, 0.012, 0.98, k * 0.108, 0.5, 0.98, 5)); for (const s of [-1.08, 1.08]) for (let z = 0.05; z < 0.95; z += 0.2) p.push(cy(0.012, 0.012, 0.98, s, 0.5, z, 5)); return merge(p); })();
  root.add(inst(railGeo, X.M.metal('railB', '#3A3E3A', { rough: 0.5, metal: 0.6 }), rails, { cast: true }));
  root.add(inst(bx(0.8, 0.55, 0.3), tm('acBody', X.concreteTex(), { rough: 0.6, color: '#C8C8C4', rep: [2, 2] }), acBody), inst(quad(0.74, 0.5), tm('acFace', X.acTex(), { rough: 0.6, bump: 2 }), acFace));
  root.add(inst(quad(0.9, 1.2, 0, 0, 0), tm('laundryB', X.concreteTex(), { rough: 0.95, color: '#FFFFFF', side: THREE.DoubleSide, rep: [2, 2] }), laundry));

  // ---- the shops, each a glazed front with a lit interior, a door and a lit sign
  const interiors = { pharmacy: X.shopInteriorTex('pharmacy'), grocery: X.shopInteriorTex('grocery'), cafe: X.shopInteriorTex('cafe') };
  const alu = X.M.metal('alu', '#8A8E92', { rough: 0.35, metal: 0.8 });
  const darkMetal = X.M.metal('darkalu', '#2A2C30', { rough: 0.5, metal: 0.6 });
  const shopDef: Record<string, { w: number; kind: 'pharmacy' | 'grocery' | 'cafe'; bg: string; ink: string; sub?: string; death: number }> = {
    'ДӘРІХАНА': { w: 5.4, kind: 'pharmacy', bg: '#F4FFF6', ink: '#0E8A42', sub: '24 САҒАТ · АПТЕКА', death: SIGN_DEATH.pharmacy },
    'АЗЫҚ-ТҮЛІК': { w: 8.4, kind: 'grocery', bg: '#D8302A', ink: '#FFF4D8', sub: 'ТАМАҚ · СУСЫНДАР', death: SIGN_DEATH.grocery },
    'ДӘМХАНА': { w: 4.8, kind: 'cafe', bg: '#4A2A1A', ink: '#FFD890', sub: 'ЖЫЛЫ ТАҒАМ · ШАЙ', death: SIGN_DEATH.cafe },
  };
  for (const sh of SHOPS) {
    const d = shopDef[sh.name], w = d.w, zc = sh.z;
    const g = new THREE.Group(); g.position.set(X0, G0, zc); g.rotation.y = RY; root.add(g);
    // the glazing: the interior (an unlit lit picture), a glass skin, an aluminium frame with mullions and a door
    const inW = w - 0.5 - 1.2, inCx = -0.6;
    const intMat = basic(interiors[d.kind], { color: new THREE.Color().setScalar(1.15) });
    const inter = new THREE.Mesh(quad(inW, 1.95, 0, 0, 0), intMat); inter.position.set(inCx, 0.6 + 0.975, 0.03); g.add(inter);
    const sI = new SignRig(intMat, 1.15, SIGN_DEATH[d.kind === 'cafe' ? 'cafe' : d.kind === 'grocery' ? 'grocery' : 'pharmacy'] - 0.5, 0.0); signs.push(sI);
    const glassSkin = new THREE.Mesh(quad(inW, 1.95, 0, 0, 0), new THREE.MeshStandardMaterial({ color: '#9AB0D0', roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.16 })); glassSkin.position.set(inCx, 0.6 + 0.975, 0.06); g.add(glassSkin);
    const fr: THREE.BufferGeometry[] = [bx(inW + 0.12, 0.08, 0.14, inCx, 0.58, 0.0), bx(inW + 0.12, 0.08, 0.14, inCx, 2.58, 0.0), bx(0.08, 2.0, 0.14, inCx - inW / 2 - 0.02, 1.58, 0), bx(0.08, 2.0, 0.14, inCx + inW / 2 + 0.02, 1.58, 0), bx(inW + 0.2, 0.18, 0.26, inCx, 0.44, 0.05)];
    for (let m = 1; m < Math.round(inW / 1.5); m++) fr.push(bx(0.06, 1.95, 0.12, inCx - inW / 2 + (m * inW) / Math.round(inW / 1.5), 1.58, 0));
    g.add(new THREE.Mesh(merge(fr), alu));
    const dx = w / 2 - 0.62;
    g.add(new THREE.Mesh(merge([bx(1.0, 0.08, 0.12, dx, 2.55, 0), bx(0.06, 2.0, 0.12, dx - 0.5, 1.55, 0), bx(0.06, 2.0, 0.12, dx + 0.5, 1.55, 0), bx(0.06, 1.0, 0.1, dx, 1.55, 0.0)]), alu));
    const doorGlass = new THREE.Mesh(quad(0.92, 1.95, 0, 0, 0), intMat); doorGlass.position.set(dx, 1.55, 0.03); g.add(doorGlass);
    g.add(new THREE.Mesh(merge([bx(0.04, 0.5, 0.04, dx - 0.34, 1.1, 0.08), bx(0.04, 0.5, 0.04, dx + 0.34, 1.1, 0.08)]), alu));
    // the sign band: a lit box over the front, a dark return round it, a warm strip light under it
    const signTex = X.signBoxTex(d.kind, sh.name, d.bg, d.ink, { w: 1024, h: 256, sub: d.sub });
    const signMat = basic(signTex, { color: new THREE.Color().setScalar(1.35) });
    const band = new THREE.Mesh(quad(w + 0.2, 0.9, 0, 0, 0), signMat); band.position.set(0, 3.12, 0.2); g.add(band);
    g.add(new THREE.Mesh(merge([bx(w + 0.3, 0.06, 0.26, 0, 3.6, 0.1), bx(w + 0.3, 0.06, 0.26, 0, 2.64, 0.1), bx(0.06, 0.96, 0.26, -w / 2 - 0.12, 3.12, 0.1), bx(0.06, 0.96, 0.26, w / 2 + 0.12, 3.12, 0.1), bx(w + 0.2, 0.9, 0.04, 0, 3.12, 0.04)]), darkMetal));
    const sS = new SignRig(signMat, 1.35, d.death, 0); signs.push(sS);
    practicals.push({ id: 'shop-' + d.kind, pos: [X0 - 1.2, G0 + 2.0, zc], col: d.kind === 'pharmacy' ? '#E8FFF0' : d.kind === 'grocery' ? '#FFD8A0' : '#FFB070', i: d.kind === 'grocery' ? 5 : 4, death: SIGN_DEATH[d.kind === 'cafe' ? 'cafe' : d.kind === 'grocery' ? 'grocery' : 'pharmacy'] - 0.5 });
    if (d.kind === 'pharmacy') {   // a green cross on a bracket, seen face-on from along the street, lit on both faces
      const crossMat = new THREE.MeshBasicMaterial({ map: X.crossTex(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: new THREE.Color('#BFFFD8').multiplyScalar(2.1), toneMapped: false });
      const cg = new THREE.Group(); cg.position.set(w / 2 + 0.28, 4.4, 0.62); cg.rotation.y = Math.PI / 2; g.add(cg);
      cg.add(new THREE.Mesh(quad(1.2, 1.2, 0, 0, 0), crossMat));
      g.add(new THREE.Mesh(merge([bx(0.08, 0.08, 0.62, w / 2 + 0.28, 4.4, 0.31), bx(0.05, 0.6, 0.05, w / 2 + 0.28, 3.98, 0.1)]), darkMetal));
      const sC = new SignRig(crossMat, 2.1, SIGN_DEATH.pharmacy, 0); signs.push(sC);
      practicals.push({ id: 'cross', pos: [X0 - 0.62, G0 + 4.4, zc + w / 2 + 0.28], col: '#40FF8C', i: 9, death: SIGN_DEATH.pharmacy });
    }
    if (d.kind === 'cafe') {   // a striped awning over the window, and an A-frame menu board on the pavement
      const aw = new THREE.Mesh(quad(w - 0.4, 1.1, 0, 0, 0), tm('awning', awningTex(), { rough: 0.9, bump: 1.2, side: THREE.DoubleSide })); aw.position.set(0.0, 2.45, 0.55); aw.rotation.x = 0.48; g.add(aw);
      g.add(new THREE.Mesh(merge([bx(w - 0.4, 0.04, 0.04, 0, 2.62, 0.05), bx(w - 0.4, 0.04, 0.04, 0, 1.98, 1.0)]), darkMetal));
      const ab = new THREE.Mesh(merge([quad(0.55, 0.9, -0.0, 0.5, 0.18, 0, -0.18), put(quad(0.55, 0.9, 0, 0.5, -0.18, Math.PI, 0.18), 0, 0, 0)]), new THREE.MeshStandardMaterial({ map: X.platesTex('menu', ['МӘЗІР', 'Шай 300₸', 'Самса 400₸'], '#22262A', '#F4F0E0', 256, 400), roughness: 0.8 })); ab.position.set(-w / 2 + 0.2, 0, 1.3); g.add(ab);
    }
    if (d.kind === 'grocery') {   // crates of fruit and vegetables out on the pavement
      const cr: Item[] = []; for (let k = 0; k < 5; k++) cr.push({ p: [-w / 2 + 0.7 + k * 0.62, 0, 1.15], ry: 0.1 * (k % 2) });
      g.add(inst(merge([bx(0.55, 0.3, 0.4, 0, 0.15, 0), bx(0.5, 0.03, 0.35, 0, 0.31, 0)]), tm('crate', X.plankTex('crateW', '#8A6A44', 256, 128), { rough: 0.85, rep: [1, 1] }), cr, { cast: true }));
      const fruit: Item[] = []; for (let k = 0; k < 40; k++) fruit.push({ p: [-w / 2 + 0.55 + (k % 5) * 0.62 + (hash(k, 1) - 0.5) * 0.4, 0.38 + hash(k, 2) * 0.04, 1.15 + (hash(k, 3) - 0.5) * 0.25], s: 0.07, c: ['#F08A20', '#D83A2A', '#8AB830', '#E8C030'][k % 4] });
      g.add(inst(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.6 }), fruit));
    }
  }
  const update = (t: number, pal: PalName) => { const k = litKey(t, pal); lits.forEach((l) => l.apply(t, pal, k)); signs.forEach((s) => s.apply(t, pal)); };
  return { root, lits, signs, practicals, update };
};
