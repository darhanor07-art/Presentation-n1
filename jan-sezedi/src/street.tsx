// SET A, the street: a Soviet microdistrict street at night after rain, Almaty-style. Built once (buildStreet) as a scene graph of merged and
// instanced meshes; update(t, pal) moves only what moves: lamp levels (dying lamps stutter out), lit windows and signs, the police bar, the
// vehicles, the steam. Geometry follows layout.ts exactly (road |x| < 4, kerb 0.15, BLOCK_A / BLOCK_B, lamps, bench, bus stop, trees, Lada, vehicles).
import * as THREE from 'three';
import { BLOCK_A, BLOCK_B, ROAD_HALF, KERB_H, PAVE_L, PAVE_R, BENCH, BUS_STOP, LAMPS_L, LAMPS_R, LAMP_H, LAMP_REACH, LAMP_COL, LAMP_LAST, TREES, LADA, WIRE_Y, BODY, SPOTS, V3 } from './layout';
import * as X from './citytex';
import { bx, bxb, cy, quad, put, merge, tube, hash, planarUV, assignObj } from './citygeo';
import { tm } from './tex3';
import { glowTex } from './tex2';
import { buildBlockA, buildBlockB, inst, Item, SignRig, Practical, litKey, LitLayer } from './streetblocks';
import { makeTree, treeRow } from './streettrees';
import { buildLada, buildPolice, buildAmbulance, vehiclePose, vehiclePt, policeLightsAt, ambulanceLightsAt, VehicleRig } from './vehicles';
import { buildFar } from './streetfar';
import { lampLevel, lastLampCold, PalName, deathLevel, SIGN_DEATH, LO, lampDeath } from './streetstate';
export { lampLevel } from './streetstate';

export type PL = { pos: V3; col: string; i: number };
export type StreetRig = { root: THREE.Group; update: (t: number, pal: PalName, cam: V3, cars?: boolean) => void; lights: (t: number, pal: PalName) => PL[] };

// ------------------------------------------------------------------------------------------------ the lamps
export type LampDef = { id: string; foot: V3; head: V3; dir: 1 | -1 };
export const LAMP_DEFS: LampDef[] = (() => {
  const out: LampDef[] = [];
  const add = (id: string, foot: V3, dir: 1 | -1) => out.push({ id, foot, dir, head: [foot[0] + dir * LAMP_REACH, foot[1] + LAMP_H, foot[2]] });
  LAMPS_L.forEach((p, i) => add('L' + i, p, 1)); LAMPS_R.forEach((p, i) => add('R' + i, p, -1));
  [28, 48, 68, 88, 108, 128, 148, 168, 188].forEach((z, i) => add('Lb' + i, [-4.6, KERB_H, z], 1)); [18, 38, 58, 78, 98, 118, 138, 158, 178].forEach((z, i) => add('Rb' + i, [4.6, KERB_H, z], -1));   // behind the camera
  [-92, -112, -132, -152].forEach((z, i) => add('Lf' + i, [-4.6, KERB_H, z], 1)); [-82, -102, -122, -142, -162].forEach((z, i) => add('Rf' + i, [4.6, KERB_H, z], -1));   // the far street
  return out;
})();
const LAMP_I = 55;   // candela of a sodium lamp as a scene point light

const lampStatic = () => {
  // pole foot, tapered shaft, base hatch, collar, bracket, arm, cobra-head housing: local frame, the arm points to +x
  const parts: [THREE.BufferGeometry, string][] = [
    [bxb(0.42, 0.55, 0.42, 0, 0, 0), '#8A8A92'], [cy(0.15, 0.15, 0.1, 0, 0.6, 0, 12), '#4A5650'], [cy(0.115, 0.06, 7.2, 0, 4.2, 0, 14), '#FFFFFF'], [cy(0.125, 0.125, 1.1, 0, 1.15, 0, 14), '#D8D8D0'],
    [bx(0.16, 0.5, 0.04, 0, 1.0, 0.115), '#3A423E'], [cy(0.075, 0.075, 0.14, 0, 7.82, 0, 10), '#4A5650'],
    [tube([[0, 7.7, 0], [0.12, 8.0, 0], [0.7, 8.18, 0], [1.2, 8.12, 0], [1.5, 8.0, 0]], 0.04, 6), '#5C6862'],
    [put(new THREE.SphereGeometry(1, 16, 8), 1.6, 7.98, 0, 0, 0, 0, 0.62, 0.15, 0.22), '#8A929A'], [bx(0.5, 0.1, 0.3, 1.25, 8.0, 0), '#7A828A'], [bx(1.2, 0.04, 0.4, 1.6, 7.86, 0), '#6A727A'],
  ];
  return merge(parts);
};

type LampRig = { def: LampDef; lens: THREE.MeshBasicMaterial; glow: THREE.SpriteMaterial; halo: THREE.SpriteMaterial; cone: THREE.MeshBasicMaterial; poolA: THREE.MeshBasicMaterial; poolB: THREE.MeshBasicMaterial };
const poolGeo = (cx: number, cz: number, R: number, x0: number, x1: number, y: number) => {
  const g = new THREE.PlaneGeometry(2 * R, 2 * R, 14, 14); g.rotateX(-Math.PI / 2); g.translate(cx, y, cz);
  const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setX(i, Math.min(x1, Math.max(x0, p.getX(i))));
  return g;
};
const buildLamps = (root: THREE.Group) => {
  const rigs: LampRig[] = [], statics: Item[] = [];
  const addMat = (c: string, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...o });
  const lensGeo = put(new THREE.PlaneGeometry(0.78, 0.3), 0, 0, 0, -Math.PI / 2, 0, 0);
  const coneGeo = new THREE.CylinderGeometry(0.32, 3.3, 7.7, 20, 1, true);
  for (const d of LAMP_DEFS) {
    statics.push({ p: d.foot, ry: d.dir === 1 ? 0 : Math.PI });
    const lens = new THREE.MeshBasicMaterial({ color: LAMP_COL, toneMapped: false });
    const lm = new THREE.Mesh(lensGeo, lens); lm.position.set(d.head[0], d.head[1] - 0.12, d.head[2]); root.add(lm);
    const glow = new THREE.SpriteMaterial({ map: glowTex(), color: LAMP_COL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const gs = new THREE.Sprite(glow); gs.position.set(d.head[0], d.head[1] - 0.2, d.head[2]); gs.scale.setScalar(3.6); root.add(gs);
    const halo = new THREE.SpriteMaterial({ map: X.haloTex(), color: LAMP_COL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const hs = new THREE.Sprite(halo); hs.position.copy(gs.position); hs.scale.setScalar(9); root.add(hs);
    const cone = addMat(LAMP_COL, { map: X.coneTex(), opacity: 0.07 });
    const cm = new THREE.Mesh(coneGeo, cone); cm.position.set(d.head[0], d.head[1] - 0.15 - 3.85, d.head[2]); cm.renderOrder = 4; root.add(cm);
    const poolA = addMat(LAMP_COL, { map: glowTex(), opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const poolB = addMat(LAMP_COL, { map: glowTex(), opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const pm = d.dir === 1 ? PAVE_L : PAVE_R, hx = d.head[0], hz = d.head[2];
    const a = new THREE.Mesh(poolGeo(hx, hz, 5.2, -ROAD_HALF, ROAD_HALF, 0.02), poolA); a.renderOrder = 4; root.add(a);
    const b = new THREE.Mesh(poolGeo(hx, hz, 5.2, pm[0], pm[1], KERB_H + 0.012), poolB); b.renderOrder = 4; root.add(b);
    rigs.push({ def: d, lens, glow, halo, cone, poolA, poolB });
  }
  const m = tm('lampMetal', X.metalTex('lamp', '#6A766E', 0.35), { rough: 0.5, metal: 0.55, bump: 1.4, vc: true });
  const pole = inst(lampStatic(), m, statics, { cast: true, recv: true }); root.add(pole);
  const cWarm = new THREE.Color(LAMP_COL), cCold = new THREE.Color('#BFD4FF'), tmp = new THREE.Color();
  const apply = (t: number, pal: PalName) => {
    for (const r of rigs) {
      const id = r.def.id;
      let lv = pal === 'dawn' ? 0.55 : lampLevel(id, t);
      const cold = id === LAMP_LAST && pal !== 'dawn' ? lastLampCold(t) : 0;
      tmp.copy(cWarm).lerp(cCold, cold);
      const k = pal === 'dawn' ? 0.35 : 1;
      r.lens.color.copy(tmp).multiplyScalar(0.12 + 4.2 * lv); r.glow.color.copy(tmp); r.glow.opacity = 0.9 * lv; r.halo.color.copy(tmp); r.halo.opacity = 0.16 * lv * (pal === 'soul' ? 1.5 : 1);
      r.cone.color.copy(tmp); r.cone.opacity = 0.03 * lv * k; r.poolA.color.copy(tmp).multiplyScalar(0.6 * k); r.poolA.opacity = 0.3 * lv; r.poolB.color.copy(tmp).multiplyScalar(0.6 * k); r.poolB.opacity = 0.28 * lv;
    }
  };
  return { apply };
};

// ------------------------------------------------------------------------------------------------ ground
const buildGround = (root: THREE.Group) => {
  const Z0 = -330, Z1 = 215, ZL = Z1 - Z0, ZM = (Z0 + Z1) / 2;
  // road
  const road = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(2 * ROAD_HALF, ZL), 0, 0, ZM, -Math.PI / 2, 0, 0)), X.M.asphalt([1 / 6, 1 / 6]));
  road.receiveShadow = true; root.add(road);
  // the yards behind the pavements and between the far blocks: dark ground
  const yardMat = tm('yard', X.paveTex(), { rough: 0.7, bump: 1.4, rep: [1 / 3, 1 / 3], color: '#8A8C98' });
  for (const s of [-1, 1]) { const yard = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(400, ZL + 400), s * (ROAD_HALF + 200 + 5), -0.03, ZM, -Math.PI / 2, 0, 0)), yardMat); yard.receiveShadow = true; root.add(yard); }
  // pavements (0.15 above the road) and kerbs
  const paveMat = X.M.pave([1 / 2, 1 / 2]), kerbMat = X.M.kerb([1 / 2, 1 / 0.5]);
  const pl = new THREE.Mesh(merge([bx(PAVE_L[1] - PAVE_L[0] + 0.2, KERB_H, ZL, (PAVE_L[0] + PAVE_L[1]) / 2 - 0.1, KERB_H / 2, ZM)]), paveMat); pl.receiveShadow = true; root.add(pl);
  const pr = new THREE.Mesh(merge([bx(PAVE_R[1] - PAVE_R[0] + 0.2, KERB_H, ZL, (PAVE_R[0] + PAVE_R[1]) / 2 + 0.1, KERB_H / 2, ZM)]), paveMat); pr.receiveShadow = true; root.add(pr);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(bx(0.18, KERB_H + 0.005, ZL, s * (ROAD_HALF + 0.0), KERB_H / 2, ZM), kerbMat); k.receiveShadow = true; k.castShadow = true; root.add(k); }
  // a gutter line: the wet dark strip along the kerb foot
  for (const s of [-1, 1]) { const gt = new THREE.Mesh(quad(0.5, ZL), new THREE.MeshBasicMaterial({ color: '#06070C', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); gt.rotation.set(-Math.PI / 2, 0, 0); gt.position.set(s * (ROAD_HALF - 0.28), 0.008, ZM); root.add(gt); }

  // road paint (worn): dashed centre line, the zebra at z 4..7, stop lines
  const paint: THREE.BufferGeometry[] = [], flat = (w: number, l: number, x: number, z: number) => planarUV(put(new THREE.PlaneGeometry(w, l), x, 0.004, z, -Math.PI / 2, 0, 0));
  for (let z = 210; z > -320; z -= 9) if (!(z < 9 && z > 1)) paint.push(flat(0.14, 3.5, 0, z));
  for (let x = -3.5; x <= 3.5; x += 1.0) paint.push(flat(0.5, 3.0, x, 5.5));
  paint.push(flat(3.9, 0.35, -1.95, 8.0), flat(3.9, 0.35, 1.95, 3.0));
  root.add(assignObj(new THREE.Mesh(merge(paint), X.M.paint([1 / 2, 1 / 2])), { renderOrder: 1 }));

  // puddles: dark glossy water on the road and the pavements, mirroring the lamps (material name 'puddle')
  const pud: THREE.BufferGeometry[] = [];
  const addP = (x: number, z: number, w: number, d: number, rot: number, q: number, y = 0.006) => {
    const g = put(new THREE.PlaneGeometry(w, d), 0, 0, 0, -Math.PI / 2, rot, 0); const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (q % 2) * 0.5 + uv.getX(i) * 0.5, Math.floor(q / 2) * 0.5 + uv.getY(i) * 0.5); g.translate(x, y, z); pud.push(g);
  };
  // the scene's named puddles: by W's feet, in the gutter under the first dying lamp, a long one down the left lane
  addP(-4.95, -7.9, 1.5, 1.1, 0.3, 0, KERB_H + 0.006); addP(-5.7, -18.0, 1.3, 0.9, 1.0, 3, KERB_H + 0.006); addP(-3.5, -11.0, 2.2, 1.6, 0.2, 1);
  const road2: [number, number, number, number][] = [[-1.2, -9, 2.6, 1.6], [2.3, -14, 3.0, 1.8], [-2.9, -16, 1.8, 1.2], [0.9, -3.5, 2.2, 1.4], [1.6, 2, 2.8, 1.7], [-3.0, 1, 2.0, 1.3], [3.3, -28, 2.6, 1.5], [-1.2, -38, 3.2, 1.8], [2.0, -52, 3.4, 2.0], [-2.4, -63, 3.0, 1.8], [0.4, -23, 2.4, 1.5], [3.2, -8, 1.6, 1.0], [-0.5, -30, 2.8, 1.6], [1.0, -75, 3.6, 2.2], [-2.0, -90, 3.6, 2.2], [2.6, -110, 4.0, 2.4], [0.0, 14, 3.0, 1.8], [-2.6, 24, 3.0, 1.8], [2.2, 36, 3.4, 2.0], [-1.0, 52, 3.4, 2.0], [-3.6, -4.5, 0.9, 2.4], [3.6, -19, 0.9, 2.8], [-3.7, -34, 1.0, 3.2], [3.6, -45, 1.0, 3.4]];
  road2.forEach(([x, z, w, d], i) => addP(x, z, w, d, hash(i, 3) * 3, i % 4));
  [[5.4, -9, 1.4, 1.0], [6.6, -20, 1.6, 1.0], [5.0, -30, 1.3, 0.9], [-5.1, -26, 1.2, 0.9], [-6.0, -3.0, 1.3, 1.0], [5.5, 3.0, 1.5, 1.0]].forEach(([x, z, w, d], i) => addP(x, z, w, d, hash(i, 9) * 3, (i + 1) % 4, KERB_H + 0.006));
  const pm = X.M.puddle(); pm.name = 'puddle';
  const pud0 = new THREE.Mesh(merge(pud), pm); pud0.renderOrder = 2; pud0.receiveShadow = false; root.add(pud0);

  // manhole covers and storm drains along the kerbs
  const mh: Item[] = [[-1.4, -6], [1.2, -19], [-2.6, -27], [0.2, -44], [2.5, 5], [-1.0, 12], [3.0, -61], [-2.2, -80]].map(([x, z]) => ({ p: [x, 0.012, z] as V3 }));
  root.add(inst(put(new THREE.CircleGeometry(0.36, 24), 0, 0, 0, -Math.PI / 2, 0, 0), tm('manhole', X.manholeTex(), { rough: 0.35, metal: 0.4, bump: 2, transparent: false, noBump: false }), mh, { recv: true }));
  const dr: Item[] = []; for (let z = 20; z > -180; z -= 22) for (const s of [-1, 1]) dr.push({ p: [s * (ROAD_HALF - 0.25), 0.012, z + (s > 0 ? 6 : 0)] });
  root.add(inst(bx(0.5, 0.02, 0.9, 0, 0, 0), X.M.metal('drain', '#2A2C34', { rough: 0.4, metal: 0.6 }), dr));
};

// ------------------------------------------------------------------------------------------------ props
const metalDark = () => X.M.metal('propdark', '#3A3E42', { rough: 0.5, metal: 0.6 });
const buildBench = (root: THREE.Group) => {
  // a cast-iron-ended park bench along the facade, back to the wall, seat facing the road (+x); wet slats, leaves under it
  const g = new THREE.Group(); g.position.set(BENCH.x, KERB_H, BENCH.z); root.add(g);
  const slats: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) slats.push(bx(0.09, 0.04, BENCH.len, -0.16 + k * 0.11, 0.46, 0));
  for (let k = 0; k < 3; k++) slats.push(bx(0.04, 0.1, BENCH.len, -0.26 - k * 0.035, 0.66 + k * 0.14, 0, 0, 0, 0.18));
  const wood = tm('benchWood', X.plankTex('benchP', '#6A4A30', 256, 128), { rough: 0.45, bump: 2.6, rep: [1 / 1.0, 1 / 0.2] });
  const sm = new THREE.Mesh(merge(slats), wood); sm.castShadow = true; sm.receiveShadow = true; g.add(sm);
  const fr: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) { const z = s * (BENCH.len / 2 - 0.1);
    fr.push(tube([[0.22, 0, z], [0.22, 0.42, z]], 0.03, 6), tube([[-0.28, 0, z], [-0.28, 0.44, z], [-0.34, 0.9, z], [-0.4, 1.02, z]], 0.03, 6), tube([[0.2, 0.62, z], [0.0, 0.66, z], [-0.3, 0.68, z]], 0.025, 6), bx(0.55, 0.03, 0.06, -0.03, 0.01, z), bx(0.55, 0.04, 0.05, -0.04, 0.435, z)); }
  const fm = new THREE.Mesh(merge(fr), X.M.metal('benchIron', '#1E2224', { rough: 0.45, metal: 0.7 })); fm.castShadow = true; g.add(fm);
};
const buildBusStop = (root: THREE.Group, practicals: Practical[], signs: SignRig[]) => {
  // a steel and glass shelter open to the road: roof, back wall with a lit advertising poster, a perforated bench, a route plate on a pole
  const g = new THREE.Group(); g.position.set(BUS_STOP.x, KERB_H, BUS_STOP.z); root.add(g);
  const steel = X.M.metal('shelter', '#2E3A44', { rough: 0.45, metal: 0.7 });
  const fr: THREE.BufferGeometry[] = [bx(0.9 + 0.5, 0.1, 3.6, 0.1, 2.6, 0), bx(0.08, 0.3, 3.6, 0.55, 2.55, 0), bx(0.08, 0.3, 3.6, -0.6, 2.7, 0)];
  for (const z of [-1.75, -0.6, 0.6, 1.75]) { fr.push(bx(0.07, 2.55, 0.07, -0.62, 1.27, z)); if (Math.abs(z) > 1) fr.push(bx(0.07, 2.55, 0.07, 0.6, 1.27, z)); }
  fr.push(bx(0.07, 0.07, 3.6, -0.62, 0.08, 0), bx(0.07, 0.07, 3.6, -0.62, 2.0, 0), bx(1.2, 0.07, 0.07, 0, 2.58, -1.75), bx(1.2, 0.07, 0.07, 0, 2.58, 1.75));
  g.add(assignObj(new THREE.Mesh(merge(fr), steel), { castShadow: true }));
  const roofMat = new THREE.MeshStandardMaterial({ color: '#7A8A98', roughness: 0.3, transparent: true, opacity: 0.55 });
  g.add(new THREE.Mesh(bx(1.5, 0.04, 3.7, 0.05, 2.66, 0), roofMat));
  const glass = new THREE.MeshStandardMaterial({ color: '#8AA0B8', roughness: 0.05, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
  // glass: two back panes either side of the poster (facing the road) and the two end panes
  for (const z of [-1.2, 1.2]) { const m = new THREE.Mesh(quad(1.0, 1.9, 0, 0, 0), glass); m.rotation.y = Math.PI / 2; m.position.set(-0.6, 1.25, z); g.add(m); }
  for (const z of [-1.75, 1.75]) { const m = new THREE.Mesh(quad(1.2, 1.9, 0, 0, 0), glass); m.position.set(0, 1.25, z); g.add(m); }
  // the poster lightbox on the back panel, facing the road
  const adMat = new THREE.MeshBasicMaterial({ map: X.adTex(), color: new THREE.Color().setScalar(1.15), toneMapped: false });
  const ad = new THREE.Mesh(quad(1.15, 1.7, 0, 0, 0), adMat); ad.rotation.y = Math.PI / 2; ad.position.set(-0.55, 1.25, 0.0); g.add(ad);
  g.add(new THREE.Mesh(merge([bx(0.12, 1.8, 0.06, -0.58, 1.25, -0.62), bx(0.12, 1.8, 0.06, -0.58, 1.25, 0.62), bx(0.12, 0.06, 1.3, -0.58, 2.17, 0), bx(0.12, 0.06, 1.3, -0.58, 0.34, 0)]), steel));
  signs.push(new SignRig(adMat, 1.15, SIGN_DEATH.bus, 0));
  practicals.push({ id: 'bus', pos: [BUS_STOP.x + 0.2, KERB_H + 1.5, BUS_STOP.z], col: '#CFE8FF', i: 6, death: SIGN_DEATH.bus });
  g.add(new THREE.Mesh(merge([bx(0.4, 0.04, 2.6, -0.2, 0.48, 0), bx(0.04, 0.5, 2.6, -0.4, 0.74, 0), ...[-1.1, 0, 1.1].map((z) => bx(0.05, 0.46, 0.05, -0.2, 0.24, z))]), steel));
  // the stop pole: a blue plate on the kerb side
  g.add(new THREE.Mesh(cy(0.035, 0.035, 2.8, 0.85, 1.4, 2.4, 8), steel)); const plate = new THREE.Mesh(quad(0.5, 0.35, 0, 0, 0), tm('busplate', X.platesTex('bus', ['АВТОБУС', 'ТРОЛЛЕЙБУС'], '#1E5AA8', '#FFFFFF', 512, 256), { rough: 0.45, bump: 0.8, side: THREE.DoubleSide })); plate.position.set(0.85, 2.6, 2.4); plate.rotation.y = Math.PI / 2; g.add(plate);
  // a rubbish bin and a flyer on the glass
  g.add(new THREE.Mesh(cy(0.2, 0.17, 0.55, 0.45, 0.28, -2.1, 12), X.M.metal('bin2', '#2E4A3A', { rough: 0.6, metal: 0.5 })));
};
const buildKiosk = (root: THREE.Group, practicals: Practical[], signs: SignRig[]) => {
  // a small newspaper and flowers kiosk on the right pavement: steel body, a sliding window lit warm, a sign band, a striped roll shutter half down
  const g = new THREE.Group(); g.position.set(6.6, KERB_H, -35.5); g.rotation.y = -Math.PI / 2; root.add(g);
  const body = tm('kioskBody', X.metalTex('kiosk', '#4A6A8A', 0.2), { rough: 0.55, metal: 0.5, bump: 1.8, rep: [1 / 1.0, 1 / 1.0] });
  const b = new THREE.Mesh(merge([bx(2.4, 2.4, 2.0, 0, 1.2, 0), bx(2.7, 0.14, 2.3, 0, 2.5, 0), bx(2.4, 0.15, 2.0, 0, 0.075, 0)]), body); b.castShadow = true; b.receiveShadow = true; g.add(b);
  const inMat = new THREE.MeshBasicMaterial({ map: X.shopInteriorTex('grocery'), color: new THREE.Color().setScalar(1.1), toneMapped: false });
  const win = new THREE.Mesh(quad(1.8, 0.95, 0, 0, 0), inMat); win.position.set(0, 1.45, 1.005); g.add(win);
  g.add(new THREE.Mesh(merge([bx(1.9, 0.06, 0.08, 0, 0.96, 1.03), bx(1.9, 0.06, 0.08, 0, 1.94, 1.03), bx(0.06, 1.0, 0.08, -0.95, 1.45, 1.03), bx(0.06, 1.0, 0.08, 0.95, 1.45, 1.03), bx(1.9, 0.1, 0.4, 0, 0.95, 1.2)]), X.M.metal('kioskTrim', '#9AA0A6', { rough: 0.4, metal: 0.7 })));
  const signMat = new THREE.MeshBasicMaterial({ map: X.signBoxTex('kiosk', 'ГАЗЕТ · ЖУРНАЛ', '#F2C230', '#1A2A5A', { w: 768, h: 192 }), color: new THREE.Color().setScalar(1.3), toneMapped: false });
  const sg = new THREE.Mesh(quad(1.9, 0.48, 0, 0, 0), signMat); sg.position.set(0, 2.2, 1.02); g.add(sg);
  signs.push(new SignRig(inMat, 1.1, SIGN_DEATH.kiosk, 0), new SignRig(signMat, 1.3, SIGN_DEATH.kiosk, 0));
  practicals.push({ id: 'kiosk', pos: [6.6 - 1.4, KERB_H + 1.6, -35.5], col: '#FFD8A0', i: 4, death: SIGN_DEATH.kiosk });
  g.add(new THREE.Mesh(cy(0.2, 0.17, 0.6, 1.8, 0.3, 0.5, 12), X.M.metal('bin3', '#2E4A3A', { rough: 0.6, metal: 0.5 })));
};
const buildStreetFurniture = (root: THREE.Group) => {
  // bins, street plates, a crossing sign, a transformer cabinet, tree pits
  const dark = metalDark();
  const bins: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-4.45, -5.2], [4.55, -17.0], [4.45, 9.0], [-4.5, -38], [4.5, -52]] as [number, number][]) bins.push(cy(0.22, 0.19, 0.62, x, KERB_H + 0.31, z, 12), cy(0.24, 0.24, 0.05, x, KERB_H + 0.64, z, 12));
  const bm = new THREE.Mesh(merge(bins), X.M.metal('bin', '#3A4A40', { rough: 0.55, metal: 0.5 })); bm.castShadow = true; root.add(bm);
  // the crossing sign (blue square with a figure) and a street-name plate on poles at the zebra
  const poles: THREE.BufferGeometry[] = [cy(0.035, 0.035, 2.8, 4.3, KERB_H + 1.4, 7.6, 8), cy(0.035, 0.035, 2.8, -4.3, KERB_H + 1.4, 3.4, 8)];
  root.add(new THREE.Mesh(merge(poles), dark));
  const sg = new THREE.Mesh(quad(0.7, 0.7, 0, 0, 0), tm('crossing', X.platesTex('xing', ['ЖАЯУ ӨТКЕЛІ'], '#1E5AA8', '#FFFFFF', 512, 512), { rough: 0.45, bump: 0.8, side: THREE.DoubleSide })); sg.position.set(4.3, KERB_H + 2.5, 7.6); sg.rotation.y = Math.PI / 2; root.add(sg);
  const sg2 = sg.clone(); sg2.position.set(-4.3, KERB_H + 2.5, 3.4); sg2.rotation.y = -Math.PI / 2; root.add(sg2);
  const nm = new THREE.Mesh(quad(0.9, 0.3, 0, 0, 0), tm('streetname', X.platesTex('abay', ['АБАЙ КӨШЕСІ'], '#1E4A9A', '#FFFFFF', 768, 256), { rough: 0.45, bump: 0.8, side: THREE.DoubleSide })); nm.position.set(-9.45 + 0.04, 4.0, 11.2); nm.rotation.y = Math.PI / 2; root.add(nm);
  // a utility cabinet and a hydrant beside the facade near the camera end
  root.add(new THREE.Mesh(merge([bx(0.8, 1.5, 0.4, -9.2, KERB_H + 0.75, 9.8), bx(0.82, 0.1, 0.42, -9.2, KERB_H + 1.52, 9.8)]), X.M.metal('cabinet', '#6A7A6E', { rough: 0.55, metal: 0.4 })));
  root.add(new THREE.Mesh(merge([cy(0.1, 0.1, 0.6, 5.7, KERB_H + 0.3, 2.0, 10), cy(0.13, 0.1, 0.08, 5.7, KERB_H + 0.62, 2.0, 10), bx(0.3, 0.08, 0.08, 5.7, KERB_H + 0.45, 2.0)]), X.M.metal('hydrant', '#A83A2A', { rough: 0.5, metal: 0.4 })));
  // tree pits: dark iron grates round each trunk
  const pits: Item[] = TREES.map((p) => ({ p: [p[0], KERB_H + 0.01, p[2]] as V3 }));
  root.add(inst(cy(0.65, 0.65, 0.03, 0, 0, 0, 16), X.M.metal('pit', '#2A2C30', { rough: 0.5, metal: 0.6 }), pits));
};

// ------------------------------------------------------------------------------------------------ wires (trolleybus)
const buildWires = (root: THREE.Group) => {
  const spans = [30, 10, -14, -38, -70, -95, -140, -165, 55].sort((a, b) => b - a);
  const parts: THREE.BufferGeometry[] = [];
  const contact = [-2.3, -1.7, 1.7, 2.3], spanY = (x: number) => 8.55 - 0.95 * (1 - Math.pow((x + 0.5) / 9.0, 2));
  for (const x of contact) {
    const pts: V3[] = [];
    for (let i = 0; i < spans.length - 1; i++) { const a = spans[i], b = spans[i + 1], n = 6; for (let k = 0; k < n; k++) { const u = k / n; pts.push([x, WIRE_Y - 0.16 * (1 - Math.pow(2 * u - 1, 2)), a + (b - a) * u]); } }
    pts.push([x, WIRE_Y, spans[spans.length - 1]]);
    parts.push(tube(pts, 0.011, 4));
  }
  for (const z of spans) {
    const pts: V3[] = []; for (let k = 0; k <= 12; k++) { const x = -9.45 + (17.9 * k) / 12; pts.push([x, spanY(x), z]); } parts.push(tube(pts, 0.014, 4));
    for (const x of contact) { parts.push(cy(0.006, 0.006, spanY(x) - WIRE_Y, x, (spanY(x) + WIRE_Y) / 2, z, 4), bx(0.06, 0.07, 0.06, x, spanY(x) - 0.04, z)); }
    parts.push(bx(0.12, 0.14, 0.14, -9.46, spanY(-9.45), z), bx(0.12, 0.14, 0.14, 8.46, spanY(8.45), z));
  }
  const w = new THREE.Mesh(merge(parts), X.M.metal('wire', '#1C1E22', { rough: 0.5, metal: 0.4 })); root.add(w);
};

// ------------------------------------------------------------------------------------------------ scatter: leaves and litter
const buildScatter = (root: THREE.Group) => {
  const clearBody = (x: number, z: number) => Math.abs(x - BODY.x) < 0.8 && z < BODY.z0 + 0.5 && z > BODY.z1 - 0.5;
  const clearSpots = (x: number, z: number) => Object.values(SPOTS).some((p) => Math.hypot(x - p[0], z - p[2]) < 0.35) || (Math.abs(x - BENCH.x) < 0.4 && Math.abs(z - BENCH.z) < 1.0);
  const trees = TREES;
  const pick = (i: number, pave: boolean): [number, number, number] | null => {
    const r1 = hash(i, 1), r2 = hash(i, 2), r3 = hash(i, 3);
    let x: number, z: number, y: number;
    if (pave && r3 < 0.55) { const tr = trees[Math.floor(hash(i, 4) * trees.length)]; const a = hash(i, 5) * 6.28, d = Math.sqrt(hash(i, 6)) * 3.6; x = tr[0] + Math.cos(a) * d; z = tr[2] + Math.sin(a) * d * 1.3; y = KERB_H; if (x > ROAD_HALF - 0.1 && x < ROAD_HALF + 0.15) return null; if (Math.abs(x) < ROAD_HALF) y = 0; }
    else if (r3 < 0.7) { x = r1 < 0.5 ? -9.3 + r2 * 5.2 : 4.1 + r2 * 4.2; z = 18 - hash(i, 7) * 80; y = KERB_H; }
    else { const s = hash(i, 8) < 0.5 ? -1 : 1; x = s * (ROAD_HALF - 0.05 - Math.pow(hash(i, 9), 2.2) * 2.4); z = 18 - hash(i, 7) * 90; y = 0; }
    if (Math.abs(x) < ROAD_HALF + 0.05 && Math.abs(x) > ROAD_HALF - 0.05) return null;
    if (clearBody(x, z) || clearSpots(x, z)) return null;
    return [x, y, z];
  };
  const leafMat = (v: number) => new THREE.MeshStandardMaterial({ map: X.leafTex(v), alphaTest: 0.4, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, color: '#8A7C68' });
  for (let v = 0; v < 4; v++) {
    const items: Item[] = [];
    for (let i = 0; i < 1100; i++) { const p = pick(v * 5000 + i, true); if (!p) continue; items.push({ p: [p[0], p[1] + 0.006 + hash(i, 11) * 0.01, p[2]], rx: -Math.PI / 2 + (hash(i, 12) - 0.5) * 0.25, rz: hash(i, 13) * 6.28, s: 0.06 + hash(i, 14) ** 2 * 0.12 }); }
    const m = inst(new THREE.PlaneGeometry(1, 1), leafMat(v), items, { recv: true }); m.rotation.order = 'YXZ'; root.add(m);
  }
  // litter: paper scraps, cigarette butts, bottle caps, sunflower-seed husks
  const paper: Item[] = [], butts: Item[] = [], caps: Item[] = [], husks: Item[] = [];
  for (let i = 0; i < 420; i++) { const p = pick(90000 + i, false); if (!p) continue; paper.push({ p: [p[0], p[1] + 0.008, p[2]], rx: -Math.PI / 2, rz: hash(i, 21) * 6.28, s: 0.1 + hash(i, 22) * 0.14 }); }
  for (let i = 0; i < 220; i++) { const p = pick(120000 + i, false); if (!p) continue; butts.push({ p: [p[0], p[1] + 0.012, p[2]], ry: hash(i, 23) * 6.28, rz: Math.PI / 2 }); }
  for (let i = 0; i < 90; i++) { const p = pick(140000 + i, false); if (!p) continue; caps.push({ p: [p[0], p[1] + 0.008, p[2]], ry: hash(i, 24) * 6 }); }
  for (let i = 0; i < 900; i++) { const p = pick(160000 + i, false); if (!p) continue; husks.push({ p: [p[0], p[1] + 0.006, p[2]], rx: -Math.PI / 2, rz: hash(i, 25) * 6.28, s: 0.028 + hash(i, 26) * 0.02 }); }
  const pm = new THREE.MeshStandardMaterial({ map: X.paperTex(), alphaTest: 0.4, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, color: '#C8C4B8' });
  root.add(inst(new THREE.PlaneGeometry(1, 1), pm, paper, { recv: true }));
  root.add(inst(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 5), new THREE.MeshStandardMaterial({ color: '#D8D0C4', roughness: 0.8 }), butts));
  root.add(inst(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 8), X.M.metal('cap', '#B0B4B8', { rough: 0.3, metal: 0.9 }), caps));
  root.add(inst(new THREE.CircleGeometry(1, 5), new THREE.MeshStandardMaterial({ color: '#3A3A3E', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, side: THREE.DoubleSide }), husks));
};

// ------------------------------------------------------------------------------------------------ the whole street
let RIG: StreetRig | null = null;
export const buildStreet = (): StreetRig => {
  if (RIG) return RIG;
  const root = new THREE.Group(), practicals: Practical[] = [], signs: SignRig[] = [];
  buildGround(root);
  const A = buildBlockA(), B = buildBlockB(); root.add(A.root, B.root); practicals.push(...A.practicals, ...B.practicals);
  const lamps = buildLamps(root);
  buildBench(root); buildBusStop(root, practicals, signs); buildKiosk(root, practicals, signs); buildStreetFurniture(root); buildWires(root); buildScatter(root);
  // trees: the six on the contract, then rows along the far street and behind the camera
  const kinds: ['poplar' | 'elm', number][] = [['poplar', 11], ['elm', 23], ['poplar', 12], ['elm', 24], ['poplar', 11], ['elm', 23]];
  TREES.forEach((p, i) => root.add(makeTree(kinds[i][0], kinds[i][1], [p[0], p[1], p[2]], 0.95 + hash(i, 41) * 0.2, hash(i, 42) * 6.28)));
  const row = (kind: 'poplar' | 'elm', seed: number, list: { p: V3; s: number; yaw: number }[]) => root.add(treeRow(kind, seed, list));
  const far: { p: V3; s: number; yaw: number }[][] = [[], [], [], []];
  for (let k = 0; k < 14; k++) { const z = -62 - k * 9.5 + hash(k, 51) * 3; far[k % 2].push({ p: [-5.6 + (hash(k, 52) - 0.5) * 0.6, KERB_H, z], s: 0.9 + hash(k, 53) * 0.3, yaw: hash(k, 54) * 6 }); far[2 + (k % 2)].push({ p: [5.8 + (hash(k, 55) - 0.5) * 0.6, KERB_H, z - 4], s: 0.9 + hash(k, 56) * 0.3, yaw: hash(k, 57) * 6 }); }
  for (let k = 0; k < 6; k++) { const z = 18 + k * 9.5; far[k % 2].push({ p: [-5.6, KERB_H, z], s: 1 + hash(k, 58) * 0.2, yaw: hash(k, 59) * 6 }); far[2 + (k % 2)].push({ p: [5.8, KERB_H, z + 4], s: 1 + hash(k, 60) * 0.2, yaw: hash(k, 61) * 6 }); }
  row('poplar', 11, far[0]); row('elm', 23, far[1]); row('poplar', 12, far[2]); row('elm', 24, far[3]);
  // the parked Lada and the emergency vehicles
  const lada = buildLada(); lada.position.set(...LADA.p); lada.rotation.y = LADA.yaw; root.add(lada);
  const police = buildPolice(), amb = buildAmbulance(); root.add(police.root, amb.root);
  // far layers: blocks both sides, the hill with the TV tower, mountains, the sky, ground fog
  const farRig = buildFar(); root.add(farRig.root);
  // manhole steam: a few soft puffs rising from the cover at (-1.4, -6)
  const steam = [0, 1, 2, 3, 4, 5].map((i) => { const m = new THREE.SpriteMaterial({ map: X.hazeTex(), color: '#B8C0D8', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: true }); const s = new THREE.Sprite(m); root.add(s); return s; });
  const allLits: LitLayer[] = [];
  // a vehicle is hidden when the camera is inside its footprint (the choreography should keep the lens out of it; this only avoids the lens inside a van)
  const inside = (pose: ReturnType<typeof vehiclePose>, hx: number, hz: number, cam: V3) => { if (!pose.visible) return false; const dx = cam[0] - pose.p[0], dz = cam[2] - pose.p[2], c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); const lx = c * dx - s * dz, lz = s * dx + c * dz; return Math.abs(lx) < hx && Math.abs(lz) < hz && cam[1] < 3.2; };
  const update = (t: number, pal: PalName, cam: V3, cars = true) => {
    lamps.apply(t, pal); A.update(t, pal); B.update(t, pal); signs.forEach((s) => s.apply(t, pal)); farRig.update(t, pal, cam);
    const pp = vehiclePose('police', t, pal), ap = vehiclePose('ambulance', t, pal); police.set(pp, t, pal); amb.set(ap, t, pal);
    if (!cars || inside(pp, 1.3, 2.9, cam)) police.root.visible = false; if (!cars || inside(ap, 1.4, 3.3, cam)) amb.root.visible = false;
    steam.forEach((s, i) => { const life = ((t * 0.28 + i / 6) % 1), m = s.material as THREE.SpriteMaterial; s.position.set(-1.4 + life * 0.9 + 0.12 * Math.sin(t * 0.8 + i), 0.15 + life * 2.4, -6 + 0.1 * Math.cos(t * 0.6 + i)); s.scale.setScalar(0.5 + life * 1.5); m.opacity = 0.16 * Math.sin(life * Math.PI) * (pal === 'soul' ? 1.4 : 1); });
    void allLits;
  };
  const lights = (t: number, pal: PalName): PL[] => {
    const out: PL[] = [];
    for (const d of LAMP_DEFS) { if (d.id.startsWith('Lf') || d.id.startsWith('Rf') || d.id.startsWith('Lb') || d.id.startsWith('Rb')) continue; const lv = pal === 'dawn' ? 0.45 : lampLevel(d.id, t); if (lv > 0.04) out.push({ pos: [d.head[0], d.head[1] - 0.35, d.head[2]], col: d.id === LAMP_LAST && pal !== 'dawn' ? '#' + new THREE.Color(LAMP_COL).lerp(new THREE.Color('#BFD4FF'), lastLampCold(t)).getHexString() : LAMP_COL, i: LAMP_I * lv }); }
    for (const p of practicals) { const lv = deathLevel(p.death, t, pal, 0); if (lv > 0.04) out.push({ pos: p.pos, col: p.col, i: p.i * lv }); }
    const pl = policeLightsAt(t, pal), pp = vehiclePose('police', t, pal);
    if (pl.on) { const L = vehiclePt(pp, [0.33, 1.75, 0]), Bq = vehiclePt(pp, [-0.33, 1.75, 0]); if (pl.red > 0.05) out.push({ pos: L, col: '#FF3030', i: 12 * pl.red }); if (pl.blue > 0.05) out.push({ pos: Bq, col: '#3060FF', i: 14 * pl.blue }); }
    const al = ambulanceLightsAt(t, pal), ap = vehiclePose('ambulance', t, pal);
    if (al.on && al.a + al.b > 0.1) out.push({ pos: vehiclePt(ap, [0, 2.4, 0.95]), col: '#3060FF', i: 9 * (al.a + al.b) / 2 });
    return out;
  };
  RIG = { root, update, lights };
  void LO; void lampDeath; void litKey; void bxb;
  return RIG;
};

// axis-aligned boxes the camera must stay out of (cam_check style): the two blocks, lamp poles, tree trunks, the bench, the bus shelter, the kiosk, the vehicles
export type Box = { min: V3; max: V3; id: string };
export const streetColliders = (t: number, pal: PalName = 'night'): Box[] => {
  const b = (id: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({ id, min: [x0, y0, z0], max: [x1, y1, z1] });
  const out: Box[] = [
    b('blockA', BLOCK_A.x - BLOCK_A.depth, BLOCK_A.x + 0.1, 0, BLOCK_A.plinth + BLOCK_A.floors * BLOCK_A.floorH, BLOCK_A.z0, BLOCK_A.z1),
    b('blockB', BLOCK_B.x - 0.1, BLOCK_B.x + BLOCK_B.depth, 0, KERB_H + BLOCK_B.floors * BLOCK_B.floorH, BLOCK_B.z0, BLOCK_B.z1),
    b('bench', BENCH.x - 0.5, BENCH.x + 0.4, 0, 1.1, BENCH.z - BENCH.len / 2, BENCH.z + BENCH.len / 2), b('busstop', BUS_STOP.x - 0.8, BUS_STOP.x + 0.8, 0, 2.8, BUS_STOP.z - 1.9, BUS_STOP.z + 1.9), b('kiosk', 5.4, 7.8, 0, 2.6, -36.7, -34.3),
  ];
  for (const d of LAMP_DEFS) out.push(b('lamp' + d.id, d.foot[0] - 0.2, d.foot[0] + 0.2, 0, 8.3, d.foot[2] - 0.2, d.foot[2] + 0.2));
  TREES.forEach((p, i) => out.push(b('tree' + i, p[0] - 0.35, p[0] + 0.35, 0, 5, p[2] - 0.35, p[2] + 0.35)));
  out.push(b('lada', LADA.p[0] - 0.85, LADA.p[0] + 0.85, 0, 1.45, LADA.p[2] - 2.1, LADA.p[2] + 2.1));
  for (const k of ['police', 'ambulance'] as const) { const p = vehiclePose(k, t, pal); if (p.visible) { const hx = k === 'police' ? 0.95 : 1.07, hz = k === 'police' ? 2.45 : 2.8; out.push(b(k, p.p[0] - hx, p.p[0] + hx, 0, k === 'police' ? 1.5 : 2.65, p.p[2] - hz, p.p[2] + hz)); } }
  return out;
};
