// SET B, the hospital corridor (S19): tiled walls (white tile above, grey-green oil paint below), a linoleum floor that mirrors the tubes, cold
// fluorescent fittings (one flickers), doors with plates «РЕАНИМАЦИЯ» and «ҚАБЫЛДАУ БӨЛІМІ», a gurney with a sheet, a row of chairs, a wall clock
// at 02:40, a fire extinguisher, a noticeboard. Built at layout CORRIDOR.origin; the corridor runs along -z (len 30), the camera looks down it.
import * as THREE from 'three';
import { CORRIDOR, V3 } from './layout';
import * as X from './citytex';
import { bx, cy, quad, put, merge, tube, hash, planarUV, assignObj } from './citygeo';
import { tm } from './tex3';
import { glowTex } from './tex2';

const O = CORRIDOR.origin, HW = CORRIDOR.w / 2, CH = CORRIDOR.h, LEN = CORRIDOR.len;
export type CorrLight = { pos: V3; col: string; i: number };
// the tube fittings: one every 4 m down the middle of the ceiling; the fourth one flickers a little (a failing starter)
export const TUBES: V3[] = Array.from({ length: 8 }, (_, k) => [O[0], CH - 0.1, O[2] - 2 - k * 4]);
export const FLICKER_TUBE = 3;
export const tubeLevel = (k: number, t: number) => {
  if (k !== FLICKER_TUBE) return 1;
  const a = Math.sin(t * 31) * Math.sin(t * 13.7), burst = Math.max(0, Math.sin(t * 1.3 + 0.4)) ** 14;
  return 1 - 0.55 * burst * (0.5 + 0.5 * a) - 0.08 * Math.max(0, Math.sin(t * 7.1));
};
// the practical lights of the corridor (the scene takes the nearest few as real point lights)
export const corridorLights = (t = 0): CorrLight[] => TUBES.map((p, k) => ({ pos: [p[0], p[1] - 0.12, p[2]] as V3, col: '#DFF4FF', i: 9 * tubeLevel(k, t) }));

export type CorridorRig = { root: THREE.Group; update: (t: number) => void };
let RIG: CorridorRig | null = null;
export const buildCorridor = (): CorridorRig => {
  if (RIG) return RIG;
  const root = new THREE.Group(); root.position.set(O[0], O[1], O[2]);
  const Z0 = 6, Z1 = -LEN, ZL = Z0 - Z1, ZM = (Z0 + Z1) / 2;   // from just behind the camera to the end doors
  // ---- shell: floor (linoleum, the mirror), ceiling tiles, walls (tile above, paint below, a dark line, a skirting)
  const floor = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(CORRIDOR.w, ZL), 0, 0, ZM, -Math.PI / 2, 0, 0)), M_floor()); floor.receiveShadow = true; root.add(floor);
  const ceil = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(CORRIDOR.w, ZL), 0, CH, ZM, Math.PI / 2, 0, 0)), tm('ceilTiles', X.ceilTileTex(), { rough: 0.85, bump: 1.6, rep: [1 / 1.2, 1 / 1.2], color: '#C8CCC8' })); root.add(ceil);
  const tileMat = tm('hospTile', X.hospTileTex(), { rough: 0.25, bump: 1.2, rep: [1 / 1.2, 1 / 1.2] }), paintMat = tm('hospPaint', X.hospPaintTex(), { rough: 0.45, bump: 1.4, rep: [1 / 1.4, 1 / 1.4] });
  const PH = 1.5;   // the painted dado
  for (const s of [-1, 1]) {
    const x = s * HW, rot = s === -1 ? Math.PI / 2 : -Math.PI / 2;
    const up = new THREE.Mesh(put(new THREE.PlaneGeometry(ZL, CH - PH), x, PH + (CH - PH) / 2, ZM, 0, rot, 0), tileMat), lo = new THREE.Mesh(put(new THREE.PlaneGeometry(ZL, PH), x, PH / 2, ZM, 0, rot, 0), paintMat);
    // uv in metres along the wall so the tile joints stay square
    for (const m of [up, lo]) { const p = m.geometry.attributes.position as THREE.BufferAttribute, uv = m.geometry.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) uv.setXY(i, -s * p.getZ(i), p.getY(i)); }
    up.receiveShadow = lo.receiveShadow = true; root.add(up, lo);
    root.add(new THREE.Mesh(merge([bx(0.03, 0.04, ZL, x - s * 0.02, PH, ZM), bx(0.03, 0.12, ZL, x - s * 0.02, 0.06, ZM), bx(0.06, 0.07, ZL, x - s * 0.04, 0.92, ZM)]), tm('rail', X.plankTex('railw', '#9A7A52', 256, 64), { rough: 0.45, bump: 2, rep: [1, 1] })));
  }
  // the end wall with the double doors, the wall behind the camera
  const endMat = tm('hospTileEnd', X.hospTileTex(), { rough: 0.25, bump: 1.2, rep: [1 / 1.2, 1 / 1.2] });
  const end = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(CORRIDOR.w, CH - PH), 0, PH + (CH - PH) / 2, Z1, 0, 0, 0)), endMat); root.add(end);
  const endLo = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(CORRIDOR.w, PH), 0, PH / 2, Z1, 0, 0, 0)), paintMat); root.add(endLo);
  { const e2 = new THREE.Mesh(planarUV(put(new THREE.PlaneGeometry(CORRIDOR.w, CH), 0, CH / 2, Z0, 0, Math.PI, 0)), tileMat); root.add(e2); }

  // ---- doors with plates (left wall; the right wall has a door too, farther down)
  const doorLeaf = (key: string, tone: string, glass: boolean) => tm('hdoor' + key, X.hospDoorTex(key, tone, glass), { rough: 0.5, bump: 2, metal: 0.05 });
  const frameMat = X.M.metal('dframe', '#5C6A64', { rough: 0.5, metal: 0.3 });
  const door = (z: number, s: -1 | 1, plate: string[] | null, key: string, tone: string, glass: boolean, w = 1.0) => {
    const x = s * HW, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = s === -1 ? Math.PI / 2 : -Math.PI / 2; root.add(g);
    g.add(new THREE.Mesh(merge([bx(w + 0.2, 0.1, 0.12, 0, 2.15, 0.04), bx(0.1, 2.1, 0.12, -w / 2 - 0.05, 1.05, 0.04), bx(0.1, 2.1, 0.12, w / 2 + 0.05, 1.05, 0.04)]), frameMat));
    const leaf = new THREE.Mesh(quad(w, 2.08, 0, 1.04, 0.05), doorLeaf(key, tone, glass)); g.add(leaf);
    g.add(new THREE.Mesh(merge([bx(0.04, 0.16, 0.05, w / 2 - 0.12, 1.0, 0.09), bx(0.05, 0.05, 0.09, w / 2 - 0.12, 1.0, 0.1)]), X.M.metal('handle', '#B8BEC2', { rough: 0.3, metal: 0.9 })));
    if (plate) { const pm = new THREE.Mesh(quad(0.8, plate.length > 1 ? 0.26 : 0.2, 0, 0, 0), tm('plate_' + plate.join(), X.platesTex(plate.join('').slice(0, 12), plate, '#1E5AA8', '#FFFFFF', 768, plate.length > 1 ? 256 : 192), { rough: 0.45, bump: 0.8 })); pm.position.set(0, 2.38, 0.03); g.add(pm); }
    return g;
  };
  door(-6, -1, ['ҚАБЫЛДАУ', 'БӨЛІМІ'], 'a', '#C9D2CC', true); door(-12.5, -1, ['ПАЛАТА № 4'], 'b', '#C9D2CC', false); door(-19, -1, ['ПРОЦЕДУРАЛЫҚ'], 'c', '#C9D2CC', false); door(-25, -1, null, 'd', '#C9D2CC', false);
  door(-22, 1, ['ДӘРІГЕР'], 'e', '#B9C4BE', false);
  // the double doors at the end: two leaves with wire glass, a kick bar, the lit «РЕАНИМАЦИЯ» sign above, and a hanging sign across the corridor
  for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 0.46, 0, Z1 + 0.02); root.add(g); g.add(new THREE.Mesh(quad(0.88, 2.1, 0, 1.05, 0), doorLeaf('f', '#C9D2CC', true))); }
  root.add(new THREE.Mesh(merge([bx(1.95, 0.1, 0.12, 0, 2.17, Z1 + 0.04), bx(0.1, 2.12, 0.12, -0.98, 1.06, Z1 + 0.04), bx(0.1, 2.12, 0.12, 0.98, 1.06, Z1 + 0.04), bx(0.06, 2.1, 0.12, 0, 1.05, Z1 + 0.04)]), frameMat));
  const signMat = new THREE.MeshBasicMaterial({ map: X.signBoxTex('rean', 'РЕАНИМАЦИЯ', '#F4FFF6', '#C41E1E', { w: 1024, h: 224, sub: 'ЖЕДЕЛ ЖӘРДЕМ', border: '#C41E1E' }), color: new THREE.Color().setScalar(1.35), toneMapped: false });
  const sg = new THREE.Mesh(quad(1.7, 0.37, 0, 0, 0), signMat); sg.position.set(0, 2.62, Z1 + 0.05); root.add(sg);
  root.add(new THREE.Mesh(bx(1.78, 0.45, 0.06, 0, 2.62, Z1 + 0.025), X.M.metal('signback', '#2A2C30', { rough: 0.5, metal: 0.6 })));
  const hang = new THREE.Group(); hang.position.set(0, 2.55, -17); root.add(hang);
  const hm = new THREE.MeshBasicMaterial({ map: X.signBoxTex('rean2', 'РЕАНИМАЦИЯ →', '#C41E1E', '#FFFFFF', { w: 768, h: 192 }), color: new THREE.Color().setScalar(1.2), toneMapped: false, side: THREE.DoubleSide });
  hang.add(new THREE.Mesh(merge([quad(0.8, 0.2, 0, 0, 0.011), quad(0.8, 0.2, 0, 0, -0.011, Math.PI)]), hm)); hang.add(new THREE.Mesh(merge([bx(0.02, 0.4, 0.02, -0.3, 0.2, 0), bx(0.02, 0.4, 0.02, 0.3, 0.2, 0)]), X.M.metal('chain', '#9AA0A4', { rough: 0.4, metal: 0.8 })));
  const hang2 = hang.clone(); hang2.position.z = -8; hang2.rotation.y = 0; root.add(hang2);

  // ---- ceiling fittings: a tube housing with a diffuser, emissive, with a glow sprite and a soft pool on the floor (all but the real lights)
  const housings: THREE.BufferGeometry[] = [], tubeMats: THREE.MeshBasicMaterial[] = [], glows: THREE.SpriteMaterial[] = [], pools: THREE.MeshBasicMaterial[] = [];
  TUBES.forEach((p, k) => {
    const x = 0, y = CH - 0.04, z = p[2] - O[2];
    housings.push(bx(0.34, 0.07, 1.3, x, y, z), bx(0.38, 0.02, 1.34, x, y - 0.045, z));
    const tm1 = new THREE.MeshBasicMaterial({ color: new THREE.Color('#E8F6FF').multiplyScalar(3.6), toneMapped: false }); tubeMats.push(tm1);
    const tb = new THREE.Mesh(merge([cy(0.018, 0.018, 1.2, -0.08, y - 0.07, z, 8, Math.PI / 2), cy(0.018, 0.018, 1.2, 0.08, y - 0.07, z, 8, Math.PI / 2)]), tm1); root.add(tb);
    const gm1 = new THREE.SpriteMaterial({ map: glowTex(), color: '#CFE8FF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); glows.push(gm1);
    const gs = new THREE.Sprite(gm1); gs.position.set(x, y - 0.2, z); gs.scale.set(2.6, 1.4, 1); root.add(gs);
    const pm = new THREE.MeshBasicMaterial({ map: glowTex(), color: '#BFE0FF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); pools.push(pm);
    const pq = new THREE.Mesh(put(new THREE.PlaneGeometry(HW * 2, 4.4), x, 0.01, z, -Math.PI / 2, 0, 0), pm); pq.renderOrder = 3; root.add(pq);
  });
  root.add(new THREE.Mesh(merge(housings), X.M.metal('fitting', '#C8CCD0', { rough: 0.4, metal: 0.5 })));
  // ceiling details: a cable tray, a vent grille, a smoke detector, an exit light over the right wall's door
  root.add(new THREE.Mesh(merge([bx(0.22, 0.05, ZL, -0.9, CH - 0.03, ZM), bx(0.4, 0.04, 0.4, 0.0, CH - 0.02, -5), cy(0.05, 0.05, 0.03, 0.4, CH - 0.02, -10, 12)]), X.M.metal('tray', '#7A7E82', { rough: 0.5, metal: 0.6 })));
  const exitM = new THREE.MeshBasicMaterial({ map: X.signBoxTex('exit', 'ШЫҒУ', '#1AA84A', '#FFFFFF', { w: 384, h: 128 }), color: new THREE.Color().setScalar(1.3), toneMapped: false });
  const ex = new THREE.Mesh(quad(0.4, 0.14, 0, 0, 0), exitM); ex.position.set(HW - 0.02, 2.5, -22); ex.rotation.y = -Math.PI / 2; root.add(ex);

  // ---- the right wall: a row of chairs, the clock, the extinguisher, the noticeboard, a sanitiser dispenser
  const chairG = (z: number) => { const g = new THREE.Group(); g.position.set(HW - 0.34, 0, z); g.scale.x = -1; root.add(g);
    const frame: THREE.BufferGeometry[] = []; for (const zz of [-0.28, 0.28]) { frame.push(tube([[0.06, 0, zz], [0.06, 0.44, zz], [-0.18, 0.46, zz], [-0.22, 0.85, zz]], 0.012, 5), tube([[-0.18, 0, zz], [-0.18, 0.44, zz]], 0.012, 5)); } frame.push(bx(0.04, 0.04, 0.66, 0.06, 0.44, 0), bx(0.04, 0.04, 0.66, -0.2, 0.7, 0));
    g.add(new THREE.Mesh(merge(frame), X.M.metal('chairframe', '#9AA0A6', { rough: 0.35, metal: 0.9 })));
    const shell = new THREE.MeshStandardMaterial({ color: '#5A7C96', roughness: 0.35, metalness: 0.0 });
    g.add(new THREE.Mesh(merge([bx(0.42, 0.04, 0.54, -0.06, 0.47, 0), bx(0.03, 0.34, 0.54, -0.2, 0.68, 0, 0, 0, 0.12)]), shell)); return g; };
  for (let k = 0; k < 5; k++) chairG(-2.6 - k * 0.62);
  for (let k = 0; k < 3; k++) chairG(-8.4 - k * 0.62);
  const clk = new THREE.Mesh(merge([put(new THREE.CircleGeometry(0.2, 32), 0, 0, 0.012, 0, 0, 0)]), tm('clock', X.clockTex(), { rough: 0.3, noBump: true })); clk.position.set(HW - 0.02, 2.35, -6.8); clk.rotation.y = -Math.PI / 2; root.add(clk);
  root.add(assignObj(new THREE.Mesh(cy(0.215, 0.215, 0.05, 0, 0, 0, 24, 0, Math.PI / 2), X.M.metal('clockrim', '#2A2C30', { rough: 0.4, metal: 0.6 })), { position: new THREE.Vector3(HW - 0.03, 2.35, -6.8) }));
  // fire extinguisher (OP-5) on a bracket with its plate
  const fe = new THREE.Group(); fe.position.set(HW - 0.1, 0.75, -10.8); root.add(fe);
  fe.add(new THREE.Mesh(merge([cy(0.085, 0.085, 0.42, 0, 0.21, 0, 16), cy(0.04, 0.085, 0.08, 0, 0.46, 0, 12), cy(0.03, 0.03, 0.06, 0, 0.52, 0, 10), bx(0.14, 0.03, 0.04, 0.02, 0.56, 0)]), tm('extRed', X.metalTex('ext', '#B8201C', 0.05), { rough: 0.3, metal: 0.4, bump: 1 })));
  fe.add(new THREE.Mesh(merge([tube([[0.03, 0.5, 0.0], [0.09, 0.4, 0.05], [0.1, 0.25, 0.04], [0.07, 0.15, 0.07]], 0.012, 6), bx(0.02, 0.03, 0.2, 0.0, 0.3, 0), bx(0.02, 0.03, 0.2, 0.0, 0.1, 0)]), X.M.metal('hose', '#15161A', { rough: 0.6, metal: 0.2 })));
  const fp = new THREE.Mesh(quad(0.2, 0.2, 0, 0, 0), tm('extPlate', X.platesTex('ext', ['ӨРТ', 'СӨНДІРГІШ'], '#C41E1E', '#FFFFFF', 256, 256), { rough: 0.45, bump: 0.8 })); fp.position.set(HW - 0.015, 1.75, -10.8); fp.rotation.y = -Math.PI / 2; root.add(fp);
  const nb = new THREE.Mesh(quad(1.0, 0.75, 0, 0, 0), tm('notice', X.noticeTex(), { rough: 0.85, bump: 2 })); nb.position.set(HW - 0.02, 1.7, -17.2); nb.rotation.y = -Math.PI / 2; root.add(nb);
  root.add(new THREE.Mesh(merge([bx(0.04, 0.8, 1.06, HW - 0.03, 1.7, -17.2), bx(0.12, 0.26, 0.1, HW - 0.06, 1.35, -14.2), bx(0.06, 0.2, 0.08, HW - 0.1, 1.38, -14.2)]), X.M.metal('nbframe', '#7A5A38', { rough: 0.5, metal: 0.1 })));
  // ---- the gurney against the right wall (frame, mattress, a sheet, a pillow, wheels) at z -14.8 .. -16.8
  const gu = new THREE.Group(); gu.position.set(HW - 0.55, 0, -15.8); root.add(gu);
  const gf: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { gf.push(cy(0.02, 0.02, 0.62, sx * 0.3, 0.45, sz * 0.9, 8)); gf.push(cy(0.05, 0.05, 0.04, sx * 0.3, 0.06, sz * 0.9, 12), bx(0.06, 0.06, 0.1, sx * 0.3, 0.09, sz * 0.9)); }
  gf.push(bx(0.62, 0.04, 2.0, 0, 0.76, 0), bx(0.04, 0.04, 1.8, -0.3, 0.55, 0), bx(0.04, 0.04, 1.8, 0.3, 0.55, 0), bx(0.6, 0.03, 0.03, 0, 0.5, -0.9), bx(0.6, 0.03, 0.03, 0, 0.5, 0.9), bx(0.04, 0.3, 1.8, -0.31, 0.88, 0));
  gu.add(new THREE.Mesh(merge(gf), X.M.metal('gurney', '#C8CCD0', { rough: 0.3, metal: 0.8 })));
  gu.add(new THREE.Mesh(merge([bx(0.56, 0.1, 1.9, 0, 0.83, 0)]), new THREE.MeshStandardMaterial({ color: '#46698A', roughness: 0.3 })));
  const sheetG = new THREE.PlaneGeometry(0.62, 1.6, 8, 24); sheetG.rotateX(-Math.PI / 2); { const p = sheetG.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.89 + 0.03 * Math.sin(z * 9 + x * 5) + 0.02 * Math.sin(z * 17) + (Math.abs(x) > 0.25 ? -0.1 * (Math.abs(x) - 0.25) * 4 : 0)); } sheetG.computeVertexNormals(); }
  gu.add(new THREE.Mesh(sheetG, tm('sheet', X.sheetTex(), { rough: 0.95, bump: 2, side: THREE.DoubleSide, rep: [2, 2] })));
  gu.add(new THREE.Mesh(put(new THREE.SphereGeometry(0.2, 14, 8), 0, 0.92, -0.78, 0, 0, 0, 1.2, 0.35, 0.8), new THREE.MeshStandardMaterial({ color: '#EEF0EE', roughness: 0.9 })));
  // a drip stand beside it, a dispenser, a small bin; scuffed skirting and a floor guide line
  const ds = new THREE.Group(); ds.position.set(HW - 0.5, 0, -13.4); root.add(ds);
  ds.add(new THREE.Mesh(merge([cy(0.012, 0.012, 1.9, 0, 0.95, 0, 6), bx(0.4, 0.02, 0.02, 0, 1.9, 0), cy(0.2, 0.2, 0.02, 0, 0.02, 0, 12), cy(0.06, 0.06, 0.02, 0.2, 0.06, 0.0, 8)]), X.M.metal('drip', '#C0C4C8', { rough: 0.35, metal: 0.9 })));
  ds.add(new THREE.Mesh(merge([cy(0.05, 0.05, 0.16, 0.18, 1.74, 0, 10), cy(0.05, 0.05, 0.16, -0.18, 1.74, 0, 10)]), new THREE.MeshStandardMaterial({ color: '#CFE8F4', roughness: 0.2, transparent: true, opacity: 0.65 })));
  const disp = new THREE.Mesh(merge([bx(0.1, 0.24, 0.1, 0, 0, 0), bx(0.04, 0.05, 0.12, 0.0, -0.1, 0.05)]), new THREE.MeshStandardMaterial({ color: '#EEF0EE', roughness: 0.4 })); disp.position.set(HW - 0.07, 1.2, -9.5); root.add(disp);
  const stripe = new THREE.Mesh(put(new THREE.PlaneGeometry(0.1, ZL), -HW + 0.5, 0.008, ZM, -Math.PI / 2, 0, 0), new THREE.MeshBasicMaterial({ color: '#1E8A5A', transparent: true, opacity: 0.8, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); root.add(stripe);
  // floor wear: puddle-like wet sheen patches and scuff dirt come from the linoleum texture; a dropped paper and a mop bucket
  root.add(assignObj(new THREE.Mesh(merge([cy(0.18, 0.15, 0.3, 0, 0.15, 0, 14), bx(0.04, 0.8, 0.04, 0.1, 0.6, 0)]), new THREE.MeshStandardMaterial({ color: '#D8B820', roughness: 0.5 })), { position: new THREE.Vector3(-HW + 0.3, 0, -20.5) }));
  const update = (t: number) => {
    TUBES.forEach((_, k) => { const lv = tubeLevel(k, t); tubeMats[k].color.set('#E8F6FF').multiplyScalar(0.1 + 3.5 * lv); glows[k].opacity = 0.85 * lv; pools[k].opacity = 0.4 * lv; });
  };
  void hash; void exitM; void signMat; void hm;
  RIG = { root, update };
  return RIG;
};
const M_floor = () => { const m = X.M.lino([1 / 2, 1 / 2]); m.name = 'lino'; return m; };
