/* Задачи 11–20 (слайды 18–27): прямоугольник. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outC = (t) => 1 - Math.pow(1 - t, 3);
const outBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const hide = (o) => { o.userData.bp = 'hide'; return o; };
const rectPts = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; // юг-запад → юго-восток → северо-восток → северо-запад
const L = (pts, y) => pts.map((p) => P3(p[0], y, p[1]));
const seg = (x0, z0, x1, z1, y) => [P3(x0, y, z0), P3(x1, y, z1)];
const loop = (r, y) => L(r, y).concat([P3(r[0][0], y, r[0][1])]);
const NEUTRAL = ['#cfd9e6', '#e9eef4', '#aeb6c0'];

function bigGround(ctx, tex, size, rpu, o = {}) { const g = kit.ground(tex, size, rpu, o); ctx.root.add(g); return g; }
function forest(ctx, area, n, seed, h) { ctx.root.add(kit.treesScatter(area, n, seed, { h })); }

// ───────────────────────── 11. Плинтус в комнате ─────────────────────────
function s11(ctx) {
  const R = ctx.root, hw = 2.5, hd = 2, T = 0.12, H = 2.7, DX0 = 0.7, DX1 = 1.6;
  ctx.focus([0, 0, 0], 7, { halfW: 2.7, halfH: 2.3 }).plane('H');
  ctx.env({ sky: NEUTRAL, fog: [22, 70], sunI: 2.3, envI: 0.8, extent: 14, sun: P3(-0.4, 0.9, 0.5) });
  const out = kit.plane(120, 120, M('parquet', { repeat: 0.5, rough: 0.4, tint: '#8f8272', antiTile: true }), { y: -0.02, receive: true }); hide(out); R.add(out);
  const floor = kit.slab(rectPts(-hw, -hd, hw, hd), 0.05, M('parquet', { repeat: 0.55, rough: 0.35 }), { cast: false }); floor.userData.bp = 'fill'; R.add(floor);
  const wp = (len, h) => M('wallpaper', { repeat: [len / 1.4, h / 1.4], rough: 0.9 });
  const wall = (x, z, len, h, alongX, y0 = 0) => { const b = kit.box(alongX ? len : T, h, alongX ? T : len, wp(len, h)); b.position.set(x, y0, z); R.add(b); return b; };
  wall((-hw - T + DX0) / 2, -hd - T / 2, hw + T + DX0, H, true);            // север слева от проёма
  wall((DX1 + hw + T) / 2, -hd - T / 2, hw + T - DX1, H, true);              // север справа
  wall((DX0 + DX1) / 2, -hd - T / 2, DX1 - DX0, H - 2.1, true, 2.1);          // перемычка над проёмом
  wall(-hw - T / 2, 0, D(hd), H, false);                                       // запад
  wall(0, hd + T / 2, hw * 2 + 2 * T, 0.45, true);                             // юг (срез)
  wall(hw + T / 2, 0, D(hd), 0.45, false);                                     // восток (срез)
  function D(h) { return h * 2; }
  // плинтус (белый), кроме проёма
  const pm = M('#f4f2ee', { rough: 0.5 });
  const plank = (x, z, len, alongX) => { const b = kit.box(alongX ? len : 0.03, 0.12, alongX ? 0.03 : len, pm); b.position.set(x, 0.05, z); hide(b); R.add(b); };
  plank(0, hd - 0.015, hw * 2, true); plank((-hw + DX0) / 2, -hd + 0.015, DX0 + hw, true); plank((DX1 + hw) / 2, -hd + 0.015, hw - DX1, true);
  plank(-hw + 0.015, 0, hd * 2, false); plank(hw - 0.015, 0, hd * 2, false);
  // дверь (приоткрыта) и окно
  const door = new THREE.Group(); door.position.set(DX1, 0.05, -hd); door.rotation.y = 1.2;
  const leaf = kit.box(0.9, 2.05, 0.05, M('wood_light', { repeat: [1, 2] })); leaf.position.x = -0.45; door.add(leaf); hide(door); R.add(door);
  const wf = kit.box(0.06, 1.3, 1.3, M('#f1ede4')); wf.position.set(-hw + 0.04, 0.85, 0.45); hide(wf); R.add(wf);
  const wg = kit.box(0.02, 1.15, 1.15, new THREE.MeshStandardMaterial({ color: '#9fd2f0', emissive: '#bfe6ff', emissiveIntensity: 0.6, roughness: 0.1 })); wg.position.set(-hw + 0.075, 0.92, 0.45); hide(wg); R.add(wg);
  // мебель
  const sofaM = M('#5d6f8a', { rough: 0.85 });
  const sofa = new THREE.Group(); hide(sofa);
  const sb = kit.box(0.9, 0.4, 2.0, sofaM); sb.position.y = 0.05; sofa.add(sb);
  const sbk = kit.box(0.22, 0.5, 2.0, sofaM); sbk.position.set(-0.34, 0.4, 0); sofa.add(sbk);
  for (const s of [-1, 1]) { const a = kit.box(0.9, 0.22, 0.2, sofaM); a.position.set(0, 0.45, s * 0.9); sofa.add(a); }
  for (const z of [-0.45, 0.45]) { const c = kit.box(0.6, 0.12, 0.8, M('#7a8da8', { rough: 0.9 })); c.position.set(0.05, 0.45, z); sofa.add(c); }
  sofa.position.set(-hw + 0.55, 0, -0.1); R.add(sofa);
  const rug = kit.plane(2.4, 1.6, M('rug', { repeat: 1, rough: 1 }), { y: 0.06, x: 0.2, z: 0.2 }); hide(rug); R.add(rug);
  const tbl = kit.table(0.9, 0.5, 0.42, M('wood_dark', { repeat: [1, 1] })); tbl.position.set(0.2, 0.06, 0.2); R.add(tbl);
  const lamp = new THREE.Group(); hide(lamp);
  lamp.add(kit.cyl(0.015, 0.02, 1.5, new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.8, roughness: 0.4 })), kit.cyl(0.18, 0.18, 0.02, new THREE.MeshStandardMaterial({ color: '#2b2f36' })));
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 0.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffd890', emissiveIntensity: 0.8, side: THREE.DoubleSide })); sh.position.y = 1.55; lamp.add(sh);
  lamp.position.set(hw - 0.35, 0, -hd + 0.4); R.add(lamp);
  const plant = new THREE.Group(); hide(plant); plant.add(kit.cyl(0.16, 0.12, 0.3, M('#b5654a', { rough: 0.8 })));
  for (let i = 0; i < 6; i++) { const lf = kit.sphere(0.16, new THREE.MeshStandardMaterial({ color: '#4f9a4a', roughness: 0.8 })); lf.scale.set(1, 1.6, 0.5); lf.position.set(Math.cos(i * 1.05) * 0.14, 0.5, Math.sin(i * 1.05) * 0.14); lf.rotation.z = Math.cos(i) * 0.4; plant.add(lf); }
  plant.position.set(-hw + 0.3, 0.05, hd - 0.35); R.add(plant);
  // одна планка плинтуса (событие plank)
  const pl = kit.box(0.03, 0.12, 2.5, M('#ffffff', { rough: 0.4 })); pl.position.set(hw - 0.35, 0.06, 0.1); pl.scale.set(1, 1, 0.001); hide(pl); R.add(pl);
  const tag = ctx.label('2,5 м', { kind: 'tag', anchor: P3(hw - 0.35, 0.5, 0.1), hideBp: true });
  ctx.update(() => { const e = ctx.since('plank'); const k = e < 0 ? 0.001 : outC(clamp(e / 0.8)); pl.scale.z = Math.max(0.001, k); pl.position.y = 0.06 + (e < 0 ? 1 : 1 - outC(clamp(e / 0.8))) * 0.8; if (e > 0.6) tag.show(ctx.t); });
  // стороны
  const y = 0.14;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('w', [seg(DX0, -hd, DX1, -hd, y)]);
  const i = 0.18; ctx.side('q', [loop(rectPts(-hw + i, -hd + i, hw - i, hd - i), y)], { closed: true, offset: 0, anchors: [P3(0, y, -hd + 0.5)] });
}

// ───────────────────────── 12. Футболист ─────────────────────────
function pitchTex() {
  return kit.canvasTex((g, w, h) => {
    const sx = w / 105, sz = h / 68;
    const n = 15; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#3d8c3a' : '#4a9b44'; g.fillRect(i * w / n, 0, w / n + 1, h); }
    const r = kit.rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,40,0'},${0.03 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 3 + r() * 4, 1.5); }
    g.strokeStyle = '#f4f7ef'; g.lineWidth = 0.16 * sx * 1.6; g.lineJoin = 'miter';
    const P = (x, z) => [w / 2 + x * sx, h / 2 + z * sz];
    const rect = (x0, z0, x1, z1) => { const a = P(x0, z0), b = P(x1, z1); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); };
    rect(-52.5, -34, 52.5, 34); g.beginPath(); g.moveTo(...P(0, -34)); g.lineTo(...P(0, 34)); g.stroke();
    g.beginPath(); g.arc(...P(0, 0), 9.15 * sx, 0, 7); g.stroke(); g.beginPath(); g.arc(...P(0, 0), 0.4 * sx, 0, 7); g.fillStyle = '#f4f7ef'; g.fill();
    for (const s of [-1, 1]) {
      rect(s * 52.5, -20.16, s * (52.5 - 16.5), 20.16); rect(s * 52.5, -9.16, s * (52.5 - 5.5), 9.16);
      g.beginPath(); g.arc(...P(s * (52.5 - 11), 0), 0.35 * sx, 0, 7); g.fill();
      g.beginPath(); g.arc(...P(s * (52.5 - 11), 0), 9.15 * sx, s > 0 ? 2.2 : -0.94, s > 0 ? 4.08 : 0.94); g.stroke();
    }
  }, 2048, 1328);
}
function goal(x, dir) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const m = new THREE.MeshStandardMaterial({ color: '#f5f5f5', roughness: 0.3, metalness: 0.3 });
  for (const z of [-3.66, 3.66]) g.add(kit.cyl(0.07, 0.07, 2.44, m, { pos: [0, 0, z] }));
  const bar = kit.cyl(0.07, 0.07, 7.32, m, { center: true }); bar.rotation.x = Math.PI / 2; bar.position.y = 2.44; g.add(bar);
  const nt = kit.netTexture('#ffffff', 14); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
  const nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, opacity: 0.8, depthWrite: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44), nm); back.rotation.y = Math.PI / 2; back.position.set(dir * 2, 1.22, 0); g.add(back);
  for (const z of [-3.66, 3.66]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.44), nm); sd.position.set(dir * 1, 1.22, z); g.add(sd); }
  g.position.set(x, 0, 0); return g;
}
function s12(ctx) {
  const R = ctx.root, hw = 52.5, hd = 34;
  ctx.focus([0, 0, 0], 62, { halfW: 54, halfH: 36 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5), extent: 100, sunI: 2.6 });
  bigGround(ctx, 'grass', 62 * 70, 0.1);
  const pitch = kit.plane(105, 68, new THREE.MeshStandardMaterial({ map: pitchTex(), roughness: 0.95 }), { y: 0.03 }); pitch.userData.bp = 'fill'; R.add(pitch);
  const trk = kit.slab(kit.offsetPoly(rectPts(-hw, -hd, hw, hd), 11), 0.06, M('track', { repeat: 0.12 }), { holes: [kit.offsetPoly(rectPts(-hw, -hd, hw, hd), 3.5)], cast: false, y: 0.01 }); hide(trk); R.add(trk);
  R.add(goal(-hw, -1), goal(hw, 1));
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const f = new THREE.Group(); f.add(kit.cyl(0.04, 0.04, 1.6, new THREE.MeshStandardMaterial({ color: '#fff' }))); const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshStandardMaterial({ color: '#e63a2e', side: THREE.DoubleSide })); fl.position.set(0.25, 1.45, 0); f.add(fl); f.position.set(x, 0, z); hide(f); R.add(f); }
  // трибуны
  const stM = new THREE.MeshStandardMaterial({ color: '#d9dde4', roughness: 0.8 });
  const seatC = kit.canvasTex((g, w, h) => { g.fillStyle = '#3454a4'; g.fillRect(0, 0, w, h); const r = kit.rng(5); for (let i = 0; i < 260; i++) { g.fillStyle = ['#e8b923', '#d7392e', '#f2f2f2', '#2b6fb8'][Math.floor(r() * 4)]; g.fillRect(r() * w, r() * h, 6, 6); } }, 512, 128);
  const seatM = new THREE.MeshStandardMaterial({ map: seatC, roughness: 0.8 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const b = kit.box(104, 2.4, 3.2, i % 2 ? seatM : stM); b.position.set(0, i * 2.4, s * (hd + 14 + i * 3.2)); hide(b); R.add(b); }
    const roof = kit.box(108, 0.6, 15, new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.5, metalness: 0.5 })); roof.position.set(0, 14, s * (hd + 22)); hide(roof); R.add(roof);
  }
  for (const s of [-1, 1]) { const b = kit.box(2.4, 6, 50, seatM); b.position.set(s * (hw + 18), 0, 0); hide(b); R.add(b); }
  forest(ctx, { minX: -180, maxX: 180, minZ: -200, maxZ: 100, exclude: (x, z) => Math.abs(x) < 85 && Math.abs(z) < 75 }, 90, 5, [8, 16]);
  // футболист
  const runner = kit.person('#e63a2e', { s: 3.2, pants: '#ffffff' });
  const path = loop(rectPts(-hw - 0.8, -hd - 0.8, hw + 0.8, hd + 0.8), 0.05);
  const mv = kit.moveAlong(runner, path, { closed: true, trail: '#FFB020', stride: 140 }); R.add(mv.group);
  const bc = kit.sphere(0.9, new THREE.MeshBasicMaterial({ color: '#ffd24a', toneMapped: false }), { cast: false }); bc.position.y = 8; runner.add(bc);
  ctx.update(() => { const e = ctx.since('laps'); mv.set(e < 0 ? 0 : clamp(e / 9)); });
  const y = 0.3;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('q', [loop(rectPts(-hw, -hd, hw, hd), y)], { closed: true });
}

// ───────────────────────── 13. Рамка для фотографии ─────────────────────────
function s13(ctx) {
  const R = ctx.root, pw = 15, ph = 20, fw = 2;
  ctx.focus([0, 0, 0], 14, { halfW: 9.6, halfH: 12.2 }).plane('H');
  ctx.env({ sky: ['#6b7d9a', '#d3dae3', '#6a5a48'], fog: null, sunI: 2.4, envI: 0.7, sun: P3(-0.5, 0.85, 0.5), extent: 40 });
  const desk = kit.box(160, 3, 120, M('wood_light', { repeat: [0.05, 0.05], rough: 0.6 })); desk.position.y = -3; hide(desk); R.add(desk);
  const photo = kit.slab(rectPts(-pw / 2, -ph / 2, pw / 2, ph / 2), 0.15, M('photo_lake', { rough: 0.35 }), { uv: 'fit', cast: false }); photo.userData.bp = 'fill'; R.add(photo);
  const ow = pw + 2 * fw, oh = ph + 2 * fw;
  const frame = kit.slab(rectPts(-ow / 2, -oh / 2, ow / 2, oh / 2), 0.9, M('wood_dark', { repeat: 0.18, rough: 0.35 }), { holes: [rectPts(-pw / 2, -ph / 2, pw / 2, ph / 2)], bevel: 0.25 }); R.add(frame);
  const glass = kit.plane(pw, ph, new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, clearcoat: 1, envMapIntensity: 2.2 }), { y: 0.6, receive: false }); hide(glass); R.add(glass);
  const easel = kit.box(ow * 0.6, 0.3, 1.2, M('wood_dark')); easel.position.set(0, 0, oh / 2 + 1.5); hide(easel); R.add(easel);
  // фотоаппарат
  const cam = new THREE.Group(); hide(cam);
  const body = kit.box(11, 6.5, 6, new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.45, metalness: 0.6 })); cam.add(body);
  const top = kit.box(11, 1.4, 6, new THREE.MeshStandardMaterial({ color: '#b9bec5', roughness: 0.3, metalness: 0.9 })); top.position.y = 6.5; cam.add(top);
  const lens = kit.cyl(2.6, 2.8, 3.6, new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3, metalness: 0.8 }), { center: true }); lens.rotation.x = Math.PI / 2; lens.position.set(0.8, 3.4, 4.6); cam.add(lens);
  const gl = kit.cyl(2.0, 2.0, 0.3, new THREE.MeshStandardMaterial({ color: '#2a3f6a', roughness: 0.05, metalness: 0.9 }), { center: true }); gl.rotation.x = Math.PI / 2; gl.position.set(0.8, 3.4, 6.5); cam.add(gl);
  cam.position.set(24, 0, 6); cam.rotation.y = -0.5; R.add(cam);
  const mug = new THREE.Group(); hide(mug); mug.add(kit.cyl(3.6, 3.4, 8.4, M('#e9eef4', { rough: 0.25 }), { seg: 32 }));
  const cof = kit.cyl(3.2, 3.2, 0.1, new THREE.MeshStandardMaterial({ color: '#3b2415', roughness: 0.2 })); cof.position.y = 7.6; mug.add(cof);
  const hdl = kit.torus(2.2, 0.5, M('#e9eef4', { rough: 0.25 }), { rot: [0, 0, 0] }); hdl.position.set(3.9, 4.2, 0); mug.add(hdl);
  mug.position.set(-22, 0, -14); R.add(mug);
  const y = 1.2;
  ctx.side('a', [seg(-pw / 2, ph / 2, pw / 2, ph / 2, y)]);
  ctx.side('b', [seg(pw / 2, ph / 2, pw / 2, -ph / 2, y)]);
  ctx.side('w', [seg(-pw / 2 - fw, -ph / 2 - 0.5, -pw / 2, -ph / 2 - 0.5, y)], { out: P3(0, 0, -1), dim: 0.06, labelOff: 0.07 });
  ctx.side('q', [loop(rectPts(-ow / 2, -oh / 2, ow / 2, oh / 2), y)], { closed: true });
}

// ───────────────────────── 14. Размеры огорода ─────────────────────────
function s14(ctx) {
  const R = ctx.root, hw = 12, hd = 6;
  ctx.focus([0, 0, 0], 14, { halfW: 12.2, halfH: 6.2 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5) });
  bigGround(ctx, 'grass', 14 * 70, 0.3);
  const soil = kit.slab(rectPts(-hw, -hd, hw, hd), 0.1, M('soil', { repeat: 0.5, antiTile: true }), { cast: false }); soil.userData.bp = 'fill'; R.add(soil);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = -9 + i * 6, z = -3.0 + j * 5.2;
    const fr = kit.box(5, 0.35, 3.4, M('wood_dark', { repeat: [3, 1] })); fr.position.set(x, 0, z); hide(fr); R.add(fr);
    const tp = kit.plane(4.7, 3.1, M('vegbeds', { repeat: [1.8, 1.2], rough: 0.9 }), { x, y: 0.36, z }); hide(tp); R.add(tp);
  }
  const path = kit.plane(24, 1.2, M('sand', { repeat: 0.5 }), { y: 0.06, z: 0 }); hide(path); R.add(path);
  R.add(kit.fenceAlong(L(rectPts(-hw, -hd, hw, hd), 0).concat([P3(-hw, 0, hd)]), { type: 'picket', height: 0.9, step: 2 }));
  // пугало
  const sc = new THREE.Group(); hide(sc);
  sc.add(kit.cyl(0.05, 0.05, 2.0, M('wood_dark')), kit.box(1.6, 0.06, 0.06, M('wood_dark'), { pos: [0, 1.3, 0] }));
  const shirt = kit.box(1.1, 0.7, 0.2, new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.9 })); shirt.position.y = 1.0; sc.add(shirt);
  const hd0 = kit.sphere(0.2, new THREE.MeshStandardMaterial({ color: '#e0b97a', roughness: 0.9 })); hd0.position.y = 2.1; sc.add(hd0);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.35, 16), new THREE.MeshStandardMaterial({ color: '#3a2f20' })); hat.position.y = 2.4; hat.castShadow = true; sc.add(hat);
  sc.position.set(-1.4, 0.3, 0.1); R.add(sc);
  const shed = kit.house(3.4, 3, 2.4, { wall: 'wood_light', roof: 'roof' }); shed.position.set(15.6, 0, -4); R.add(shed);
  const can = new THREE.Group(); hide(can); const cm = new THREE.MeshStandardMaterial({ color: '#3b82c4', metalness: 0.6, roughness: 0.35 });
  can.add(kit.cyl(0.25, 0.28, 0.45, cm)); const sp = kit.cyl(0.04, 0.06, 0.6, cm); sp.position.set(0.3, 0.2, 0); sp.rotation.z = -0.9; can.add(sp); can.position.set(13.5, 0, 3.6); R.add(can);
  for (const [x, z, s] of [[-14, 5, 1.2], [14.5, 5.5, 1.0], [-14.5, -6.5, 1.3]]) { const b = kit.bush({ s, seed: x }); b.position.set(x, 0, z); R.add(b); }
  const t = kit.tree({ h: 6, kind: 'apple', seed: 3 }); t.position.set(-16, 0, -2); R.add(t);
  forest(ctx, { minX: -90, maxX: 90, minZ: -90, maxZ: 50, exclude: (x, z) => Math.hypot(x, z) < 28 }, 80, 7, [6, 10]);
  const y = 0.45;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('p', [loop(rectPts(-hw, -hd, hw, hd), y)], { closed: true });
  ctx.side('q', [[P3(8.2, y, -hd), P3(8.2, y, hd)]], { kind: 'contour', anchors: [P3(8.2, y, 0)] });
}

// ───────────────────────── 15. Столбы для забора ─────────────────────────
function s15(ctx) {
  const R = ctx.root, hw = 15, hd = 10, STEP = 2.5;
  ctx.focus([0, 0, 0], 22, { halfW: 15.5, halfH: 10.5 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5) });
  bigGround(ctx, 'grass', 22 * 70, 0.2);
  const plot = kit.slab(rectPts(-hw, -hd, hw, hd), 0.04, M('grass', { repeat: 0.2, antiTile: true, tint: '#e9f3d8' }), { cast: false, y: 0.01 }); plot.userData.bp = 'fill'; R.add(plot);
  // колышки со шнуром
  const lp = loop(rectPts(-hw, -hd, hw, hd), 0);
  const stakes = []; const per = 100; for (let d = 0; d < per; d += 5) { let a = d, p; for (let i = 0; i < 4; i++) { const A = lp[i], B = lp[i + 1], l = A.distanceTo(B); if (a <= l + 1e-6) { p = A.clone().lerp(B, a / l); break; } a -= l; } stakes.push(p); }
  const sg = new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6).translate(0, 0.35, 0);
  const sm = new THREE.InstancedMesh(sg, M('wood_light'), stakes.length); sm.userData.bp = 'hide'; sm.castShadow = true;
  const mm = new THREE.Matrix4(); stakes.forEach((p, i) => { mm.makeTranslation(p.x, 0, p.z); sm.setMatrixAt(i, mm); }); R.add(sm);
  const cord = kit.tube(lp.map((p) => p.clone().setY(0.62)), 0.035, new THREE.MeshStandardMaterial({ color: '#e8532b', roughness: 0.7 }), false, { seg: 200, radial: 5 }); hide(cord); R.add(cord);
  // столбы (событие posts): 5 штук от юго-западного угла вдоль длинной стороны
  const zline = hd;
  const posts = kit.postsAlong([P3(-hw, 0, zline), P3(hw, 0, zline)], STEP, 5, { h: 3.2, w: 0.55, mat: M('wood_light', { repeat: [1, 2], tint: '#f4d9a8' }) });
  posts.posts.forEach((p) => { p.scale.y = 0.001; p.visible = false; }); R.add(posts);
  const tape = new THREE.Group(); hide(tape);
  const yel = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.5 });
  const tb = kit.box(STEP - 0.3, 0.02, 0.09, yel); tb.position.set(-hw + STEP / 2, 0.03, zline + 0.6); tape.add(tb);
  const cs = kit.cyl(0.25, 0.25, 0.14, new THREE.MeshStandardMaterial({ color: '#222' }), { seg: 16 }); cs.position.set(-hw + 0.1, 0.03, zline + 0.6); tape.add(cs); tape.visible = false; R.add(tape);
  const dash = kit.annoLine([P3(-hw + 4 * STEP, 0.7, zline), P3(hw, 0.7, zline), P3(hw, 0.7, -hd), P3(-hw, 0.7, -hd), P3(-hw, 0.7, zline)], { layers: [0], w: 4, dashed: true }); dash.visible = false; R.add(dash);
  const wb = new THREE.Group(); hide(wb); const bx = kit.box(1.2, 0.5, 0.7, new THREE.MeshStandardMaterial({ color: '#c8432b', roughness: 0.5 })); bx.position.y = 0.4; wb.add(bx);
  const wl = kit.cyl(0.25, 0.25, 0.1, new THREE.MeshStandardMaterial({ color: '#222' }), { center: true }); wl.rotation.x = Math.PI / 2; wl.position.set(0.7, 0.25, 0); wb.add(wl); wb.position.set(-20, 0, 12); wb.rotation.y = 0.6; R.add(wb);
  const hut = kit.house(5, 4, 3, { wall: 'wood_light', roof: 'roof' }); hut.position.set(24, 0, -8); hut.rotation.y = -0.3; R.add(hut);
  for (const [x, z, s] of [[-21, -5, 1.4], [20, 8, 1.2], [-19, 14, 1.0]]) { const b = kit.bush({ s, seed: x }); b.position.set(x, 0, z); R.add(b); }
  forest(ctx, { minX: -140, maxX: 140, minZ: -150, maxZ: 60, exclude: (x, z) => Math.abs(x) < 40 && z > -40 }, 90, 9, [7, 13]);
  const ts = (k) => 0.5 + k * 0.45;
  ctx.update(() => {
    const e = ctx.since('posts'); tape.visible = e > 0.1;
    posts.posts.forEach((p, i) => { const k = e < 0 ? 0 : outC(clamp((e - ts(i) + 0.45) / 0.55)); p.visible = k > 0.001; p.scale.y = Math.max(0.001, k); });
    dash.visible = e > ts(4) + 0.6;
  });
  const y = 0.3;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('s', [seg(-hw, zline, -hw + STEP, zline, y)], { dim: 0.2, labelOff: 0.22 });
  ctx.side('q', [loop(rectPts(-hw, -hd, hw, hd), y)], { closed: true });
}

// ───────────────────────── 16. Новая кромка для стола ─────────────────────────
function s16(ctx) {
  const R = ctx.root, hw = 8, hd = 4.5, TY = 8.0;
  ctx.focus([0, TY, 0], 12, { halfW: 9.8, halfH: 4.9 }).plane('H');
  ctx.env({ sky: ['#7b8ba3', '#d3dae3', '#6a5a48'], fog: null, sunI: 2.4, envI: 0.8, sun: P3(-0.5, 0.85, 0.5), extent: 40 });
  const fl = kit.plane(200, 200, M('parquet', { repeat: 0.08, rough: 0.4, antiTile: true }), { y: 0 }); hide(fl); R.add(fl);
  const top = kit.slab(rectPts(-hw, -hd, hw, hd), 0.6, M('wood_light', { repeat: [0.12, 0.12], rough: 0.5 }), { y: TY - 0.6, bevel: 0.05 }); top.userData.bp = 'fill'; R.add(top);
  const dark = new THREE.MeshStandardMaterial({ color: '#2b1d14', roughness: 0.6 });
  for (const [x, z, w, d] of [[0, hd, 2 * hw, 0.08], [0, -hd, 2 * hw, 0.08], [hw, 0, 0.08, 2 * hd], [-hw, 0, 0.08, 2 * hd]]) { const b = kit.box(w + 0.02, 0.56, d, dark); b.position.set(x, TY - 0.6, z); hide(b); R.add(b); }
  // отклеившийся угол
  const peel = kit.box(2.4, 0.56, 0.08, dark); peel.position.set(hw - 1.2, TY - 0.3, hd + 0.5); peel.rotation.set(0, 0, 0); peel.geometry.translate(1.2, 0, 0); peel.position.set(hw - 2.4, TY - 0.6, hd + 0.04); peel.rotation.z = 0; peel.rotation.y = -0.55; hide(peel); R.add(peel);
  const metal = new THREE.MeshStandardMaterial({ color: '#cfd4da', roughness: 0.25, metalness: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = kit.cyl(0.28, 0.25, TY - 0.6, metal, { seg: 14 }); l.position.set(sx * (hw - 0.8), 0, sz * (hd - 0.8)); hide(l); R.add(l); }
  // рулон новой кромки + ценник (событие price)
  const roll = new THREE.Group(); hide(roll);
  const rr = kit.ring(0.8, 2.1, 0.62, M('wood_light', { repeat: [0.4, 0.4], rough: 0.5 })); roll.add(rr);
  const core = kit.ring(0.7, 0.85, 0.7, M('#c9b48a', { rough: 0.9 })); roll.add(core);
  roll.position.set(hw + 2.4, 0, 0.5); R.add(roll);
  const tag = kit.priceTag('1 м — 350 тг', { s: 1.2 }); tag.position.set(hw + 1.6, 0.62, 4.2); tag.rotation.y = -0.35; tag.scale.setScalar(0.001); R.add(tag);
  ctx.update(() => { const e = ctx.since('price'); tag.scale.setScalar(e < 0 ? 0.001 : Math.max(0.001, outBack(clamp(e / 0.7)))); });
  // предметы на столе
  const mug = new THREE.Group(); hide(mug); mug.add(kit.cyl(0.55, 0.5, 1.2, M('#e9eef4', { rough: 0.25 }))); const cof = kit.cyl(0.46, 0.46, 0.02, new THREE.MeshStandardMaterial({ color: '#3b2415' })); cof.position.y = 1.1; mug.add(cof); mug.position.set(-4.5, TY, -2.2); R.add(mug);
  const nb = kit.box(2.1, 0.12, 3.0, M('paper')); nb.position.set(3.5, TY, -0.8); nb.rotation.y = 0.35; hide(nb); R.add(nb);
  const pc = kit.cyl(0.05, 0.05, 1.9, new THREE.MeshStandardMaterial({ color: '#3a7ad9' }), { center: true, seg: 6 }); pc.rotation.z = Math.PI / 2; pc.position.set(1.4, TY + 0.06, 0.8); pc.rotation.y = 0.5; hide(pc); R.add(pc);
  const y = TY + 0.3;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('q', [loop(rectPts(-hw, -hd, hw, hd), y)], { closed: true });
}

// ───────────────────────── 17. Периметр листа A4 ─────────────────────────
function s17(ctx) {
  const R = ctx.root, pw = 21, ph = 29.7;
  ctx.focus([0, 0, 0], 20, { halfW: 11.5, halfH: 15.5 }).plane('H');
  ctx.env({ sky: ['#6b7d9a', '#d3dae3', '#6a5a48'], fog: null, sunI: 2.4, envI: 0.7, sun: P3(-0.5, 0.85, 0.5), extent: 60 });
  const desk = kit.box(240, 4, 170, M('wood_light', { repeat: [0.04, 0.04], rough: 0.55 })); desk.position.y = -4.1; hide(desk); R.add(desk);
  const pt = kit.canvasTex((g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); const r = kit.rng(2); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(120,120,110,${0.02 + r() * 0.03})`; g.fillRect(r() * w, r() * h, 2, 2); } g.fillStyle = 'rgba(70,80,100,0.35)'; for (let i = 0; i < 11; i++) { const y = 150 + i * 62; g.fillRect(90, y, w - 190 - (i % 3) * 120, 10); } g.fillRect(90, 60, 360, 22); }, 512, 724);
  const paper = kit.slab(rectPts(-pw / 2, -ph / 2, pw / 2, ph / 2), 0.1, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 }), { uv: 'fit', y: 0 }); paper.userData.bp = 'fill'; R.add(paper);
  // линейка
  const rt = kit.canvasTex((g, w, h) => { g.fillStyle = 'rgba(190,225,255,0.55)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b3a5a'; g.fillStyle = '#1b3a5a'; g.lineWidth = 3; for (let i = 0; i <= 300; i++) { const x = 4 + i * (w - 8) / 300, Ln = i % 10 === 0 ? h * 0.5 : i % 5 === 0 ? h * 0.36 : h * 0.22; g.beginPath(); g.moveTo(x, h); g.lineTo(x, h - Ln); g.stroke(); if (i % 50 === 0) { g.font = '700 28px Inter'; g.textAlign = 'center'; g.fillText(String(i / 10), x, h * 0.4); } } }, 4096, 200);
  const ruler = kit.box(30, 0.25, 3.2, new THREE.MeshStandardMaterial({ map: rt, transparent: true, roughness: 0.2 }), { center: false }); ruler.position.set(15.5, 0, -2); ruler.rotation.y = Math.PI / 2 + 0.12; hide(ruler); R.add(ruler);
  const pc = new THREE.Group(); hide(pc);
  const pb = kit.cyl(0.35, 0.35, 17, new THREE.MeshStandardMaterial({ color: '#e8b923', roughness: 0.4 }), { center: true, seg: 6 }); pb.rotation.z = Math.PI / 2; pc.add(pb);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 6), new THREE.MeshStandardMaterial({ color: '#e5c08e' })); tip.rotation.z = Math.PI / 2; tip.position.x = 9.1; pc.add(tip);
  pc.position.set(-17.5, 0.4, 8); pc.rotation.y = 1.1; R.add(pc);
  const gt = kit.canvasTex((g, w, h) => { g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7fa9d6'; g.lineWidth = 2; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#d33'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 0); g.lineTo(40, h); g.stroke(); }, 512, 720);
  const nbk = kit.box(14.8, 0.9, 21, [M('#274a6e'), M('#274a6e'), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.8 }), M('#274a6e'), M('#274a6e'), M('#274a6e')]); nbk.position.set(-24, 0, -6); nbk.rotation.y = 0.18; hide(nbk); R.add(nbk);
  const mug = new THREE.Group(); hide(mug); mug.add(kit.cyl(3.6, 3.4, 9, M('#c9392b', { rough: 0.3 }), { seg: 32 })); const cf = kit.cyl(3.2, 3.2, 0.1, new THREE.MeshStandardMaterial({ color: '#3b2415' })); cf.position.y = 8.2; mug.add(cf); mug.position.set(24, 0, -17); R.add(mug);
  const er = kit.box(4, 1.3, 1.8, M('#f0a0b0', { rough: 0.8 })); er.position.set(-14, 0, -17); er.rotation.y = 0.4; hide(er); R.add(er);
  const y = 0.3;
  ctx.side('a', [seg(-pw / 2, ph / 2, pw / 2, ph / 2, y)]);
  ctx.side('b', [seg(pw / 2, ph / 2, pw / 2, -ph / 2, y)]);
  ctx.side('q', [loop(rectPts(-pw / 2, -ph / 2, pw / 2, ph / 2), y)], { closed: true });
}

// ───────────────────────── 18. Два загона одной площади ─────────────────────────
function sheep(seed = 1, s = 1) {
  const g = new THREE.Group(); g.userData.bp = 'hide'; const r = kit.rng(seed);
  const wool = [], dk = [];
  for (let i = 0; i < 6; i++) { const b = new THREE.SphereGeometry(0.3 * s, 8, 6); b.scale(1, 0.95, 1.1); b.translate((i - 2.5) * 0.17 * s, 0.62 * s + (r() - 0.5) * 0.08, (r() - 0.5) * 0.25 * s); wool.push(b); }
  const hd = new THREE.SphereGeometry(0.17 * s, 10, 8); hd.scale(1.3, 1, 0.9); hd.translate(0.62 * s, 0.7 * s, 0); dk.push(hd);
  for (const x of [-0.35, 0.35]) for (const z of [-0.18, 0.18]) dk.push(new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 0.4 * s, 6).translate(x * s, 0.2 * s, z * s));
  const wm = new THREE.Mesh(mergeGeometries(wool), new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 1, flatShading: true }));
  const dm = new THREE.Mesh(mergeGeometries(dk), new THREE.MeshStandardMaterial({ color: '#2a2522', roughness: 0.8 }));
  wm.castShadow = dm.castShadow = true; g.add(wm, dm);
  return g;
}
function s18(ctx) {
  const R = ctx.root;
  const P1 = [-6, -5, 6, -2], P2 = [-4.5, 2, 4.5, 6];       // x0,z0,x1,z1
  ctx.focus([0, 0, 0.0], 10, { halfW: 7.4, halfH: 6.4 }).plane('H');
  ctx.env({ sky: ['#5b97e0', '#e2e9ee', '#9a8a5a'], sun: P3(-0.5, 0.8, 0.55) });
  bigGround(ctx, 'hay', 10 * 70, 0.18, {});
  for (const P of [P1, P2]) {
    const f = kit.slab(rectPts(...P), 0.06, M('grass', { repeat: 0.3, tint: '#b7c99a' }), { cast: false, y: 0.01 }); f.userData.bp = 'fill'; R.add(f);
    R.add(kit.fenceAlong(loop(rectPts(...P), 0), { type: 'rail', height: 1.1, step: 1.5 }));
  }
  const s1 = kit.labelSign('№1', { w: 1.1, h: 0.6, post: 0.8 }); s1.position.set(-6.9, 0, -1.4); s1.rotation.y = 0.4; R.add(s1);
  const s2 = kit.labelSign('№2', { w: 1.1, h: 0.6, post: 0.8 }); s2.position.set(-5.4, 0, 6.8); s2.rotation.y = 0.4; R.add(s2);
  [[-3.5, -3.6, 0.3], [-1, -3.1, 2.4], [2.5, -4, -0.6], [-2.5, 3.8, 1.2], [1.8, 4.6, 3.4]].forEach(([x, z, yaw], i) => { const sh = sheep(i + 2, 1.1); sh.position.set(x, 0.05, z); sh.rotation.y = yaw; R.add(sh); });
  const sh3 = sheep(9, 1.0); sh3.position.set(8.6, 0, 0.5); sh3.rotation.y = 2; R.add(sh3);
  for (const [x, z] of [[8, -6]]) { const hs = new THREE.Group(); hide(hs); hs.add(kit.cyl(0.8, 0.8, 1.0, M('hay', { repeat: [3, 1] }), { seg: 16 })); const d = kit.sphere(0.8, M('hay', { repeat: [2, 1] })); d.scale.y = 0.7; d.position.y = 1.0; hs.add(d); hs.position.set(x, 0, z); R.add(hs); }
    const bn = new THREE.Group(); hide(bn); bn.add(kit.box(10, 5, 7, new THREE.MeshStandardMaterial({ color: '#a8321f', roughness: 0.8 })));
  const rs = new THREE.Shape([new THREE.Vector2(-3.8, 0), new THREE.Vector2(3.8, 0), new THREE.Vector2(0, 2.8)]);
  const rg = new THREE.ExtrudeGeometry(rs, { depth: 10.4, bevelEnabled: false }); rg.translate(0, 5, -5.2); rg.rotateY(Math.PI / 2);
  const rf = new THREE.Mesh(rg, M('roof', { repeat: 0.3 })); rf.castShadow = true; bn.add(rf); bn.position.set(4, 0, -17); R.add(bn);
  for (const [x, z, h] of [[-20, -6, 7], [18, 8, 8], [-16, 14, 6]]) { const t = kit.tree({ h, kind: 'round', seed: x }); t.position.set(x, 0, z); R.add(t); }
  forest(ctx, { minX: -120, maxX: 120, minZ: -120, maxZ: 50, exclude: (x, z) => Math.abs(x) < 26 && z > -26 }, 70, 4, [7, 11]);
  const y = 0.25, S = (P) => [seg(P[0], P[3], P[2], P[3], y), seg(P[2], P[1], P[0], P[1], y)];
  const E = (P) => [seg(P[2], P[3], P[2], P[1], y), seg(P[0], P[1], P[0], P[3], y)];
  ctx.side('a1', E(P1)); ctx.side('b1', S(P1)); ctx.side('a2', E(P2)); ctx.side('b2', S(P2));
  ctx.side('q', [loop(rectPts(...P1), y), loop(rectPts(...P2), y)], { closed: true });
}

// ───────────────────────── 19. Дорожка вокруг бассейна ─────────────────────────
function s19(ctx) {
  const R = ctx.root, hw = 12.5, hd = 5, W = 1.5, OW = hw + W, OD = hd + W;
  ctx.focus([0, 0, 0], 16, { halfW: OW + 0.4, halfH: OD + 0.4 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5) });
  bigGround(ctx, 'grass', 16 * 70, 0.25);
  const deck = kit.slab(rectPts(-OW, -OD, OW, OD), 0.2, M('deckstone', { repeat: 0.4, antiTile: true }), { holes: [rectPts(-hw, -hd, hw, hd)] }); deck.userData.bp = 'fill'; R.add(deck);
  const basin = kit.plane(2 * hw, 2 * hd, M('#5fc4d6', { rough: 0.5 }), { y: -1.2 }); hide(basin); R.add(basin);
  const wat = kit.water({ w: 2 * hw, d: 2 * hd }, 'water_pool', { repeat: 0.25, y: 0.06, speed: 0.02, tint: '#e0ffff' }); R.add(wat);
  // дорожки: канаты с поплавками
  const nb = 4 * 52, fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.4 }), nb); fl.userData.bp = 'hide';
  const mm = new THREE.Matrix4(), cc = new THREE.Color(); let k = 0;
  for (const z of [-3.5, -1.75, 0, 1.75, 3.5]) {
    if (z === -3.5 || z === 3.5) { /* крайние тоже */ }
    for (let i = 0; i < 52 && k < nb; i++) { mm.makeTranslation(-hw + 0.25 + i * (2 * hw - 0.5) / 51, 0.12, z); fl.setMatrixAt(k, mm); cc.set(i % 2 ? '#e63a2e' : '#f4f4f4'); fl.setColorAt(k, cc); k++; }
  }
  fl.count = k; R.add(fl);
  for (const z of [-3.5, -1.75, 0, 1.75, 3.5]) { const t = kit.tube([P3(-hw, 0.1, z), P3(hw, 0.1, z)], 0.03, M('#d9d9d9'), false, { seg: 4, radial: 4 }); hide(t); R.add(t); }
  // лестницы
  const steel = new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 1, roughness: 0.2 });
  for (const x of [-9, 6]) { const l = kit.tube([P3(x, 0.9, hd + 0.25), P3(x, 0.9, hd - 0.1), P3(x, -0.6, hd - 0.3)], 0.05, steel, false, { round: 0.12, seg: 20 }); hide(l); R.add(l); const l2 = l.clone(); l2.position.x = 0.6; R.add(l2); }
  // шезлонги и зонты
  const lm = M('#ffffff', { rough: 0.7 }), fr = new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 0.8, roughness: 0.4 });
  const lounger = (x, z, yaw, c) => { const g = new THREE.Group(); hide(g); const b = kit.box(0.7, 0.08, 1.4, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); b.position.y = 0.3; g.add(b); const bk = kit.box(0.7, 0.08, 0.7, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); bk.position.set(0, 0.55, -0.85); bk.rotation.x = 0.8; g.add(bk); for (const s of [-1, 1]) g.add(kit.box(0.04, 0.3, 0.04, fr, { pos: [s * 0.3, 0, 0.5] })); g.position.set(x, 0.2, z); g.rotation.y = yaw; R.add(g); };
  [[-10, 9.2], [-7.6, 9.2], [-2, 9.5], [8, 9.0], [10.3, 9.1]].forEach(([x, z], i) => lounger(x, z, Math.PI + (i - 2) * 0.05, ['#f2a900', '#29b6c9', '#f2f2f2', '#e0573f', '#f2a900'][i]));
  for (const [x, z, c] of [[-4.8, 9.6, '#e63a2e'], [3.2, 9.6, '#2b6fb8']]) { const u = new THREE.Group(); hide(u); u.add(kit.cyl(0.04, 0.04, 2.2, fr)); const cn = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.5, 12, 1, true), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 })); cn.position.y = 2.25; cn.castShadow = true; u.add(cn); u.position.set(x, 0.2, z); R.add(u); }
  for (const [x, z, h] of [[-18, -9, 7], [19, -8, 8], [-17, 11, 6]]) { const t = kit.tree({ h, kind: 'round', seed: x }); t.position.set(x, 0, z); R.add(t); }
  forest(ctx, { minX: -100, maxX: 100, minZ: -110, maxZ: 40, exclude: (x, z) => Math.abs(x) < 26 && z > -22 }, 70, 4, [7, 11]);
  const y = 0.32, yd = 0.32;
  ctx.side('a', [seg(-hw, hd, hw, hd, y), seg(hw, -hd, -hw, -hd, y)]);
  ctx.side('b', [seg(hw, hd, hw, -hd, y), seg(-hw, -hd, -hw, hd, y)]);
  ctx.side('w', [seg(hw, -hd + 1.2, OW, -hd + 1.2, yd)], { out: P3(0, 0, -1), dim: 0.07, labelOff: 0.09 });
  ctx.side('q', [loop(rectPts(-OW, -OD, OW, OD), y)], { closed: true });
}

// ───────────────────────── 20. Лента для крышек ─────────────────────────
function s20(ctx) {
  const R = ctx.root, LW = 8, LD = 5; // 1 ед. = 5 см: крышка 40 × 25 см
  const x1 = -6, z1 = -3, x2 = 4.5;
  ctx.focus([-4, 0, 1.3], 14, { halfW: 12.4, halfH: 6.4 }).plane('H'); ctx.view({ endDist: 0.88 });
  ctx.env({ sky: ['#7b8ba3', '#d3dae3', '#6a5a48'], fog: null, sunI: 2.4, envI: 0.8, sun: P3(-0.5, 0.85, 0.5), extent: 60 });
  const desk = kit.box(200, 4, 130, M('wood_light', { repeat: [0.04, 0.04], rough: 0.55 })); desk.position.y = -4.1; hide(desk); R.add(desk);
  const lid = (cx, cz) => { const g = new THREE.Group(); const top = kit.box(LW, 0.9, LD, M('giftwrap', { repeat: 0.55, rough: 0.45 })); g.add(top); const rim = kit.box(LW - 0.5, 0.5, LD - 0.5, M('#7a1f2a', { rough: 0.6 })); rim.position.y = -0.3; hide(rim); g.add(rim); top.userData.bp = 'fill'; g.position.set(cx, 0, cz); R.add(g); return g; };
  const l1 = lid(x1, z1), l2 = lid(x2 + 14, z1); l2.visible = false;
  // катушка и размотанная лента (3 м = 60 ед.: 3 нитки по 19 + 2 перемычки по 1,5)
  const spool = new THREE.Group(); hide(spool);
  const red = new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.25, metalness: 0.1, clearcoat: 0.6 });
  spool.add(kit.cyl(1.7, 1.7, 0.15, M('#d9c9a0', { rough: 0.8 }), { seg: 28 }));
  const rb = kit.cyl(1.55, 1.55, 1.1, red, { seg: 28 }); rb.position.y = 0.15; spool.add(rb);
  const tp = kit.cyl(1.7, 1.7, 0.15, M('#d9c9a0', { rough: 0.8 }), { seg: 28 }); tp.position.y = 1.25; spool.add(tp);
  spool.position.set(-15, 0, 6); R.add(spool);
  const ribbonPts = [P3(-14.1, 0.1, 5.1), P3(-13.6, 0.1, 4.2), P3(5.4, 0.1, 4.2), P3(5.4, 0.1, 5.6), P3(-13.6, 0.1, 5.6), P3(-13.6, 0.1, 7.0), P3(5.4, 0.1, 7.0)];
  const rib = kit.tube(ribbonPts, 0.05, red, false, { round: 0.5, seg: 220, radial: 4 }); hide(rib); R.add(rib);
  const rflat = []; // плоская лента (ширина) — тонкий бокс вдоль участков
  for (let i = 0; i < ribbonPts.length - 1; i++) {
    const a = ribbonPts[i], b = ribbonPts[i + 1], d = a.distanceTo(b); const m = kit.box(d, 0.03, 0.55, red); m.position.copy(a).lerp(b, 0.5); m.position.y = 0.04; m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); hide(m); R.add(m);
  }
  // стороны: w — лента 3 м (путь по ленте), a/b — первая крышка
  const y = 0.7;
  ctx.side('w', [ribbonPts.map((p) => p.clone().setY(y))], { kind: 'contour', anchors: [P3(-4, y, 9.0)] });
  ctx.side('a', [seg(x1 - LW / 2, z1 + LD / 2, x1 + LW / 2, z1 + LD / 2, y)]);
  ctx.side('b', [seg(x1 + LW / 2, z1 + LD / 2, x1 + LW / 2, z1 - LD / 2, y)]);
  ctx.on('lids', () => {
    l2.visible = true;
    const r = [[x1 - LW / 2, z1 - LD / 2, x2 + LW / 2, z1 + LD / 2]];
    ctx.side('q', [{ pts: loop(rectPts(...r[0]), y), closed: true }, [P3(-16.9, y, 4.2), P3(-16.9, y, 7.8)]], { anchors: [P3(-0.7, y, z1 - LD / 2 - 1.8), P3(-18.3, y, 6)], offset: 0.25 });
  });
  ctx.update(() => { const e = ctx.since('lids'); const k = e < 0 ? 0 : outC(clamp(e / 1.1)); l2.position.x = lerp(x2 + 14, x2, k); });
}

export const SCENES = { 11: s11, 12: s12, 13: s13, 14: s14, 15: s15, 16: s16, 17: s17, 18: s18, 19: s19, 20: s20 };
