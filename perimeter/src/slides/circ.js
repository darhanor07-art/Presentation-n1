/* Задачи 31–40 (слайды 38–47): окружность. Реалистичные сцены поверх kit. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
const VERT = { normal: P3(0, 0, 1), up: P3(0, 1, 0) };
const Y_AXIS = P3(0, 1, 0);

/** окружность в горизонтальной плоскости (замкнутый контур) */
const ringH = (cx, y, cz, r, n = 160) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return P3(cx + r * Math.cos(a), y, cz + r * Math.sin(a)); });
/** окружность в вертикальной плоскости XY; a0 — начальный угол, dir — направление, closed — без повтора первой точки */
const ringV = (cx, cy, z, r, n = 160, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return P3(cx + r * Math.cos(a), cy + r * Math.sin(a), z); });

const shade = (o, cast = true, recv = true) => { o.castShadow = cast; o.receiveShadow = recv; return o; };
const hide = (o) => { o.userData.bp = 'hide'; return o; };

/** стержень между двумя точками */
function rod(a, b, r, material, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), material);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(Y_AXIS, d.normalize());
  return shade(m);
}
/** InstancedMesh из множества стержней [[a,b],…] */
function rods(list, r, material, seg = 6) {
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, seg), material, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3();
  list.forEach(([a, b], i) => {
    d.subVectors(b, a); const L = d.length(); q.setFromUnitVectors(Y_AXIS, d.normalize());
    p.addVectors(a, b).multiplyScalar(0.5); s.set(1, L, 1); m4.compose(p, q, s); im.setMatrixAt(i, m4);
  });
  im.frustumCulled = false; im.userData.bp = 'hide';
  return shade(im);
}
/** InstancedMesh из одинаковой геометрии по списку [x,y,z,rotY,scale] */
function scatterInst(geo, material, list, color) {
  const im = new THREE.InstancedMesh(geo, material, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, it.rz || 0); q.setFromEuler(e); p.set(it.x, it.y, it.z);
    const sc = it.s ?? 1; s.set(it.sx ?? sc, it.sy ?? sc, it.sz ?? sc);
    m4.compose(p, q, s); im.setMatrixAt(i, m4);
    if (color) { c.set(it.c || '#ffffff'); im.setColorAt(i, c); }
  });
  im.frustumCulled = false; im.userData.bp = 'hide';
  return shade(im);
}
/** планарные UV по XZ (для куполов и т.п.) */
function planarUV(geo, k = 1, cx = 0, cz = 0) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - cx) * k, -(pos.getZ(i) - cz) * k);
}
/** ленточная кромка: открытый цилиндр (по высоте — вдоль Y) */
function band(r, h, material, seg = 96) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg, 1, true), material);
  return shade(m);
}

/** склеивает меши группы/списка объектов по одинаковым материалам (экономия draw calls); результат — Group, bp = hide */
function bake(objs) {
  const by = new Map(), out = new THREE.Group(); out.userData.bp = 'hide';
  for (const o of objs) {
    o.updateMatrixWorld(true);
    o.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material)) return;
      const mt = m.material, key = [mt.type, mt.color && mt.color.getHex(), mt.map && mt.map.uuid, mt.roughness, mt.metalness, mt.flatShading, mt.side, mt.transparent && mt.opacity, mt.emissiveIntensity].join('|');
      let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(m.matrixWorld);
      if (!by.has(key)) by.set(key, { mt, gs: [] }); by.get(key).gs.push(g);
    });
  }
  for (const { mt, gs } of by.values()) { const mm = new THREE.Mesh(mergeGeometries(gs, false), mt); mm.castShadow = mm.receiveShadow = true; out.add(mm); }
  return out;
}

/** невидимая в реальности плоская форма, которая на чертеже даёт рёбра и заливку */
function bpShape(geo, o = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.userData.bp = o.bp || 'fill'; m.castShadow = false; m.receiveShadow = false;
  return m;
}

/** лёгкая «подушка» уходящего вдаль леса (большие деревья/кусты) */
function backdrop(R, cfg) {
  R.add(kit.treesScatter({ minX: cfg.x0, maxX: cfg.x1, minZ: cfg.z0, maxZ: cfg.z1, exclude: cfg.ex || (() => false) }, cfg.n, cfg.seed, { h: cfg.h }));
}

// ───────────────────────── велосипед (задачи 31, 32) ─────────────────────────
// 1 ед. = 10 см. Колёса: наружный радиус 3,5 (d = 70 см), базa 10, велосипед смотрит в +X.
function makeBike(withMark) {
  const bike = new THREE.Group();
  const body = new THREE.Group(); body.userData.bp = 'hide'; bike.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: '#d4342c', metalness: 0.55, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.92, roughness: 0.26 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.88 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#24262b', metalness: 0.5, roughness: 0.5 });
  const rimM = new THREE.MeshStandardMaterial({ color: '#d9dde4', metalness: 0.95, roughness: 0.22, side: THREE.DoubleSide });
  const RW = P3(-5, 3.5, 0), FW = P3(5, 3.5, 0), BB = P3(-0.3, 2.7, 0);
  const ST = P3(-1.95, 8.2, 0), HT = P3(3.55, 7.9, 0), HB = P3(4.0, 6.5, 0), TTr = P3(-1.8, 7.6, 0);
  const add = (a, b, r, m = paint) => body.add(rod(a, b, r, m));
  const joint = (p, r, m = paint) => { const s = kit.sphere(r, m, { seg: 14 }); s.position.copy(p); body.add(s); };
  // основной треугольник
  add(BB, ST, 0.16); add(TTr, P3(3.62, 7.6, 0), 0.15); add(HB.clone().setX(3.95), BB, 0.19); add(HB, HT, 0.2);
  [ST, BB].forEach((p) => joint(p, 0.17)); joint(P3(3.6, 7.6, 0), 0.17); joint(HB, 0.2);
  // задняя вилка и перья (по две стороны)
  for (const s of [-1, 1]) {
    add(BB.clone().setZ(s * 0.28), RW.clone().setZ(s * 0.3), 0.09);
    add(TTr.clone().setZ(s * 0.1), RW.clone().setZ(s * 0.3), 0.08);
    add(HB.clone().add(P3(0.05, -0.1, s * 0.0)).setZ(s * 0.32), FW.clone().setZ(s * 0.3), 0.1, steel);
  }
  add(HB.clone().add(P3(0.0, -0.1, -0.32)), HB.clone().add(P3(0.0, -0.1, 0.32)), 0.1, steel);
  add(BB.clone().setZ(-0.28), BB.clone().setZ(0.28), 0.12);
  // руль
  add(HT, P3(3.35, 8.95, 0), 0.12, steel);
  const bar = kit.tube([P3(3.0, 9.0, -2.35), P3(3.35, 8.95, -1.9), P3(3.35, 8.95, 1.9), P3(3.0, 9.0, 2.35)], 0.1, steel, false, { smooth: true, seg: 40 }); body.add(shade(bar));
  for (const s of [-1, 1]) { const gr = kit.cyl(0.16, 0.16, 1.0, rubber, { center: true, seg: 12 }); gr.rotation.x = Math.PI / 2; gr.position.set(3.0, 9.0, s * 2.1); gr.rotation.z = 0; body.add(gr); }
  // фара
  const lamp = kit.cyl(0.26, 0.3, 0.45, darkM, { center: true, seg: 16 }); lamp.rotation.z = Math.PI / 2; lamp.position.set(3.95, 8.55, 0); body.add(lamp);
  const lens = kit.sphere(0.2, new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffe7a0', emissiveIntensity: 0.8 }), { cast: false }); lens.position.set(4.18, 8.55, 0); body.add(lens);
  // седло и подседельный штырь
  add(ST, P3(-2.2, 9.35, 0), 0.12, steel);
  const sad = kit.sphere(1, darkM, { seg: 24 }); sad.scale.set(1.45, 0.3, 0.6); sad.position.set(-2.35, 9.6, 0); body.add(sad);
  const nose = kit.sphere(1, darkM, { seg: 16 }); nose.scale.set(0.8, 0.22, 0.3); nose.position.set(-1.0, 9.58, 0); body.add(nose);
  // каретка, шатуны, педали, звезда
  const shaft = kit.cyl(0.14, 0.14, 1.6, steel, { center: true, seg: 12 }); shaft.rotation.x = Math.PI / 2; shaft.position.copy(BB); body.add(shaft);
  const ang = -0.55, cr = 1.7;
  for (const s of [-1, 1]) {
    const a = ang + (s > 0 ? 0 : Math.PI);
    const tip = P3(BB.x + cr * Math.cos(a), BB.y + cr * Math.sin(a), s * 0.82);
    add(P3(BB.x, BB.y, s * 0.82), tip, 0.1, steel);
    const ped = kit.box(1.0, 0.14, 0.5, darkM, { center: true }); ped.position.set(tip.x, tip.y, s * 1.12); body.add(ped);
  }
  const ringT = kit.torus(0.95, 0.06, steel, { seg: 48, tseg: 10 }); ringT.position.set(BB.x, BB.y, 0.5); body.add(ringT);
  const cog = kit.torus(0.4, 0.05, steel, { seg: 32, tseg: 10 }); cog.position.set(RW.x, RW.y, 0.46); body.add(cog);
  // цепь: контур вокруг звезды и кассеты
  const ch = [], arc = (c, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); ch.push(P3(c.x + r * Math.cos(a), c.y + r * Math.sin(a), 0.5)); } };
  arc(RW, 0.4, Math.PI / 2, Math.PI * 1.5, 10); arc(BB, 0.95, -Math.PI / 2, Math.PI / 2, 14);
  body.add(shade(kit.tube(ch, 0.035, darkM, true, { seg: 160 })));
  // отражатель сзади, подножка
  const refl = kit.box(0.2, 0.34, 0.5, new THREE.MeshStandardMaterial({ color: '#e0261e', emissive: '#a01510', emissiveIntensity: 0.6 }), { center: true }); refl.position.set(-5.2, 6.7, 0); body.add(refl);
  add(P3(-1.6, 2.55, -0.3), P3(-2.9, 0.1, -0.3), 0.07, darkM);
  // колёса
  const wheel = (mark) => {
    const w = new THREE.Group(), spin = new THREE.Group(); w.add(spin);
    const tire = kit.torus(3.26, 0.24, rubber, { seg: 120, tseg: 20 }); tire.userData.bp = 'hide'; spin.add(tire);
    if (!mark) { /* контур колеса для чертежа */ }
    const rimG = new THREE.CylinderGeometry(3.05, 3.05, 0.36, 96, 1, true); rimG.rotateX(Math.PI / 2);
    const rim = shade(new THREE.Mesh(rimG, rimM)); rim.userData.bp = 'hide'; spin.add(rim);
    for (const s of [-1, 1]) { const lip = kit.torus(3.05, 0.045, rimM, { seg: 96, tseg: 8 }); lip.position.z = s * 0.18; lip.userData.bp = 'hide'; spin.add(lip); }
    const hub = kit.cyl(0.26, 0.26, 0.95, steel, { center: true, seg: 16 }); hub.rotation.x = Math.PI / 2; hub.userData.bp = 'hide'; spin.add(hub);
    for (const s of [-1, 1]) { const fl = kit.cyl(0.42, 0.42, 0.06, steel, { center: true, seg: 20 }); fl.rotation.x = Math.PI / 2; fl.position.z = s * 0.3; fl.userData.bp = 'hide'; spin.add(fl); }
    const list = [];
    for (const s of [-1, 1]) for (let k = 0; k < 16; k++) {
      const ha = (k * TAU) / 16 + (s > 0 ? 0 : Math.PI / 16), ra = ha + s * 0.5;
      list.push([P3(0.42 * Math.cos(ha), 0.42 * Math.sin(ha), s * 0.3), P3(3.0 * Math.cos(ra), 3.0 * Math.sin(ra), s * 0.04)]);
    }
    spin.add(rods(list, 0.02, steel, 5));
    if (mark) {
      const dot = kit.sphere(0.3, new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff1010', emissiveIntensity: 0.9 }), { cast: false }); dot.position.set(0, 3.12, 0.3); dot.userData.bp = 'hide'; spin.add(dot);
      const ring = kit.torus(0.3, 0.05, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.4 }), { seg: 20, tseg: 6 }); ring.position.set(0, 3.12, 0.33); ring.userData.bp = 'hide'; spin.add(ring);
    }
    w.userData.spin = spin;
    return w;
  };
  const rear = wheel(false); rear.position.copy(RW); rear.userData.bp = 'hide';
  const front = wheel(withMark); front.position.copy(FW);
  const bpRing = bpShape(new THREE.RingGeometry(3.0, 3.5, 96)); front.add(bpRing);
  bike.add(rear, front);
  bike.userData.spins = [front.userData.spin, rear.userData.spin];
  return bike;
}

/** листья на дорожке */
function leaves(n, seed, area, y = 0.02) {
  const r = kit.rng(seed), g = new THREE.CircleGeometry(0.35, 7); g.rotateX(-Math.PI / 2);
  const cols = ['#c9812a', '#b5532a', '#d6a63a', '#8a6a2a'];
  const list = [];
  for (let i = 0; i < n; i++) list.push({ x: lerp(area.x0, area.x1, r()), y, z: lerp(area.z0, area.z1, r()), ry: r() * 6, sx: 0.7 + r() * 0.8, sz: 0.5 + r() * 0.5, sy: 1, c: cols[Math.floor(r() * cols.length)] });
  return scatterInst(g, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), list, true);
}

const SKY_DAY = ['#4a8ddb', '#d8e7f4', '#6d8a58'];

// ───────────────────────── 31. Колесо велосипеда ─────────────────────────
function s31(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, SIZE = 9;
  ctx.focus([5, 3.5, 0], SIZE, { halfW: 3.55, halfH: 3.55 });
  ctx.env({ sky: SKY_DAY, sun: P3(-0.45, 0.75, 0.55), fog: [90, 520] });
  R.add(kit.ground('grass', SIZE * 70, 0.03, { y: -0.3 }));
  const path = kit.slab([[-420, -18], [420, -18], [420, 20], [-420, 20]], 0.3, M('asphalt', { repeat: 0.1, antiTile: true }), { cast: false, y: -0.3 }); path.userData.bp = 'hide'; R.add(path);
  for (const z of [-18.5, 20.5]) { const k = kit.box(840, 0.5, 1.0, M('#c6c3bb', { rough: 0.9 })); k.position.set(0, -0.3, z); k.userData.bp = 'hide'; R.add(k); }
  const lines = kit.box(840, 0.02, 0.5, M('#e8e6dc', { rough: 0.8 })); lines.position.set(0, 0.0, -14); lines.userData.bp = 'hide'; R.add(lines);
  R.add(leaves(40, 3, { x0: -30, x1: 40, z0: -16, z1: 18 }));
  const bike = makeBike(false); R.add(bike);
  // парк: скамейка, фонарь, урна, кусты, деревья
  const bench = kit.bench(2.2); bench.scale.setScalar(10); bench.position.set(-36, 0, -27); R.add(bench);
  const bench2 = kit.bench(2.2); bench2.scale.setScalar(10); bench2.position.set(50, 0, -27); R.add(bench2);
  for (const x of [-60, 80]) { const l = kit.lamp(42); l.position.set(x, 0, -23); R.add(l); }
  for (const [x, z, s, sd] of [[-44, -34, 14, 1], [-70, -38, 16, 2], [92, -36, 14, 3], [120, -34, 16, 4]]) { const b = kit.bush({ s, seed: sd }); b.position.set(x, 0, z); R.add(b); }
  for (const [x, z, h, sd] of [[-30, -70, 80, 6], [30, -80, 100, 7], [90, -70, 85, 8], [-90, -65, 95, 9]]) { const t = kit.tree({ h, kind: 'round', seed: sd }); t.position.set(x, 0, z); R.add(t); }
  backdrop(R, { x0: -500, x1: 500, z0: -560, z1: -120, n: 80, seed: 11, h: [60, 120] });
  // стороны: диаметр переднего колеса и окружность
  const zz = 0.55, a = 0.55;
  ctx.side('r', [[P3(5 - 3.5 * Math.cos(a), 3.5 - 3.5 * Math.sin(a), zz), P3(5 + 3.5 * Math.cos(a), 3.5 + 3.5 * Math.sin(a), zz)]], { kind: 'diam' });
  ctx.side('q', [ringV(5, 3.5, zz, 3.5, 160, Math.PI / 2)], { closed: true });
}

// ───────────────────────── 32. Сколько оборотов на 1 км ─────────────────────────
function s32(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, SIZE = 9, RAD = 3.5, DMAX = 3 * TAU * RAD, XP = 17;
  ctx.focus([9.2, 3.5, 0], SIZE, { halfW: 7.6, halfH: 3.6 });
  ctx.f.bp = { center: P3(9.2, 3.0, 0), halfW: 8.6, halfH: 4.4 };
  ctx.env({ sky: SKY_DAY, sun: P3(-0.45, 0.75, 0.55), fog: [90, 560] });
  const W = new THREE.Group(); R.add(W);        // «беговая дорожка»: весь мир едет мимо колеса
  W.add(kit.ground('grass', SIZE * 70, 0.03, { y: -0.3 }));
  const road = kit.slab([[-900, -15], [900, -15], [900, 14], [-900, 14]], 0.3, M('asphalt', { repeat: 0.1, antiTile: true }), { cast: false, y: -0.3 }); road.userData.bp = 'hide'; W.add(road);
  const paint = (w, d, x, z) => { const b = kit.box(w, 0.02, d, M('#ecebe3', { rough: 0.7 })); b.position.set(x, 0, z); b.userData.bp = 'hide'; return b; };
  W.add(paint(1800, 0.6, 0, 11));
  for (let i = -22; i <= 22; i++) W.add(paint(22, 0.6, i * 44 + 9, -7));
  for (const z of [-15.5, 14.5]) { const k = kit.box(1800, 0.45, 1.0, M('#c6c3bb', { rough: 0.9 })); k.position.set(0, -0.3, z); k.userData.bp = 'hide'; W.add(k); }
  // столбики вдоль обочины (для ощущения скорости)
  const pg = new THREE.CylinderGeometry(0.22, 0.26, 5, 8); pg.translate(0, 2.5, 0);
  const posts = []; for (let i = -22; i <= 22; i++) posts.push({ x: i * 44 + 10 + DMAX * 0, y: 0, z: 17.5, s: 1 });
  W.add(scatterInst(pg, new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.6 }), posts));
  // километровый столб «1 км» (в конечном положении стоит в x = XP)
  const post = new THREE.Group(); post.userData.bp = 'hide';
  const stone = kit.box(1.5, 5, 1.0, M('#e9e6dc', { rough: 0.85 })); post.add(stone);
  const cap = kit.box(1.5, 1.1, 1.0, M('#cc3a2f', { rough: 0.6 })); cap.position.y = 5; post.add(cap);
  const signTex = kit.textTex('1 км', { w: 512, h: 256, bg: '#fbf7ea', fg: '#1b1b1b', radius: 0, font: '800 150px Inter' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.7), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 })); sign.position.set(0, 3.2, 0.51); post.add(sign);
  post.position.set(XP + DMAX, 0, 3.4); W.add(post);
  for (const [x, z, s, sd] of [[-70, -30, 14, 1], [60, -34, 18, 2], [150, -32, 15, 3], [-120, -34, 16, 4], [190, -32, 14, 5]]) { const b = kit.bush({ s, seed: sd }); b.position.set(x + 0, 0, z); W.add(b); }
  for (const x of [-90, 120, 250]) { const l = kit.lamp(42); l.position.set(x, 0, -19); W.add(l); }
  W.add(kit.treesScatter({ minX: -300, maxX: 500, minZ: -420, maxZ: -50, exclude: (x, z) => z > -44 }, 80, 12, { h: [60, 120] }));
  W.add(leaves(60, 5, { x0: -40, x1: 300, z0: -14, z1: 13 }));
  const bike = makeBike(true); R.add(bike);
  const [sp0, sp1] = bike.userData.spins;
  ctx.update(() => {
    const e = ctx.since('roll'), p = e < 0 ? 0 : smooth(clamp(e / 8)), D = DMAX * p;
    W.position.x = -D; sp0.rotation.z = sp1.rotation.z = -D / RAD;
  });
  const zz = 0.55, a = 0.55;
  ctx.side('r', [[P3(5 - 3.5 * Math.cos(a), 3.5 - 3.5 * Math.sin(a), zz), P3(5 + 3.5 * Math.cos(a), 3.5 + 3.5 * Math.sin(a), zz)]], { kind: 'diam' });
  ctx.side('w', [[P3(5, 0.1, 1.2), P3(XP, 0.1, 1.2)]], { out: P3(0, -1, 0) });
  const arcPts = Array.from({ length: 60 }, (_, i) => { const t = lerp(1.75, -2.75, i / 59); return P3(5 + 4.2 * Math.cos(t), 3.5 + 4.2 * Math.sin(t), zz); });
  ctx.side('q', [{ pts: arcPts, kind: 'contour' }]);
}


// ───────────────────────── 33. Бордюр для клумбы ─────────────────────────
function s33(ctx) {
  const R = ctx.root, SIZE = 8, RB = 3, BL = 0.5, STEP = BL / 3.1, N = 12, A0 = 0.3;
  ctx.focus([0, 0, 0], SIZE, { halfW: 3.7, halfH: 3.7 }).plane('H');
  ctx.f.bp = { center: P3(1.3, 0, -0.5), halfW: 6.2, halfH: 4.9 };
  ctx.env({ sky: SKY_DAY });
  R.add(kit.ground('grass', SIZE * 70, 0.3));
  // клумба: куполок с текстурой цветов + земляной бортик
  const rimSoil = kit.disc(RB, 0.1, M('soil', { repeat: 0.5 })); rimSoil.userData.bp = 'hide'; R.add(rimSoil);
  const dg = new THREE.RingGeometry(0.001, RB, 112, 22); dg.rotateX(-Math.PI / 2);
  const dp = dg.attributes.position;
  for (let i = 0; i < dp.count; i++) { const r = Math.hypot(dp.getX(i), dp.getZ(i)) / RB; dp.setY(i, 0.1 + 0.34 * (1 - r * r)); }
  dg.computeVertexNormals(); planarUV(dg, 0.5);
  const bed = shade(new THREE.Mesh(dg, M('flowers', { repeat: 1, rough: 0.85 })), false, true); bed.userData.bp = 'fill'; R.add(bed);
  // уложенные блоки (≈ ⅓ окружности)
  const bg = new THREE.BoxGeometry(BL, 0.22, 0.2); bg.translate(0, 0.11, 0);
  const cm = M('deckstone', { repeat: 0.8, rough: 0.95, tint: '#d8d4cc' });
  const list = []; for (let i = 0; i < N; i++) { const a = A0 + i * STEP; list.push({ x: 3.12 * Math.cos(a), y: 0, z: 3.12 * Math.sin(a), ry: -a - Math.PI / 2 + Math.PI / 2 }); }
  R.add(scatterInst(bg, cm, list));
  // блок, который поднимается (событие block) — следующее место
  const aN = A0 + N * STEP, lift = shade(new THREE.Mesh(bg, cm)); lift.userData.bp = 'hide'; R.add(lift);
  const lab = ctx.label('0,5 м', { kind: 'chip', color: '#FFB020', anchor: P3(3.12 * Math.cos(aN), 1.6, 3.12 * Math.sin(aN)), hideBp: true });
  const ruler = kit.segLine('#FFB020', 5), tk1 = kit.segLine('#FFB020', 4), tk2 = kit.segLine('#FFB020', 4);
  [ruler, tk1, tk2].forEach((l) => { l.visible = false; R.add(l); });
  ctx.on('block', (t) => lab.show(t));
  // поддон с блоками
  const PX = 3.7, PZ = -3.9;
  const pal = new THREE.Group(); pal.userData.bp = 'hide'; pal.position.set(PX, 0, PZ);
  const wood = M('wood_light', { repeat: 1.2 });
  for (const x of [-0.6, 0, 0.6]) pal.add(kit.box(0.14, 0.1, 1.1, wood, { pos: [x, 0, 0] }));
  pal.add(kit.box(1.5, 0.05, 1.1, wood, { pos: [0, 0.1, 0] }));
  const stack = []; for (let L = 0; L < 3; L++) for (let c = 0; c < 3; c++) for (let rr = 0; rr < 4; rr++) if (c < 3) stack.push({ x: (c - 1) * 0.5, y: 0.15 + L * 0.22, z: (rr - 1.5) * 0.24 });
  const stk = scatterInst(bg, cm, stack); pal.add(stk); R.add(pal);
  // инструменты и окружение
  const sp = new THREE.Group(); sp.userData.bp = 'hide';
  sp.add(rod(P3(0, 0.1, 0), P3(0.0, 1.1, 0.0), 0.03, M('wood_light')), kit.box(0.28, 0.02, 0.34, new THREE.MeshStandardMaterial({ color: '#8d949c', metalness: 0.8, roughness: 0.4 }), { pos: [0, 0, 0] }));
  sp.position.set(-4.4, 0, 3.8); sp.rotation.z = 0.3; R.add(sp);
  const bnch = kit.bench(2.0, { s: 1 }); bnch.position.set(-6.5, 0, -3.5); bnch.rotation.y = 0.6; R.add(bnch);
  for (const [x, z, s, sd] of [[-9, 0, 1.8, 1], [-7.5, 5.5, 1.2, 2], [9.5, -4.5, 1.6, 3], [8, 7, 1.3, 4], [-4, -8, 1.8, 5]]) { const b = kit.bush({ s, seed: sd }); b.position.set(x, 0, z); R.add(b); }
  const t1 = kit.tree({ h: 7, kind: 'round', seed: 3 }); t1.position.set(11, 0, -7); R.add(t1);
  const t2 = kit.tree({ h: 8, kind: 'apple', seed: 8 }); t2.position.set(-12, 0, -6); R.add(t2);
  R.add(kit.treesScatter({ minX: -100, maxX: 100, minZ: -110, maxZ: -20, exclude: (x, z) => Math.hypot(x, z) < 30 }, 90, 5, { h: [7, 12] }));
  ctx.update(() => {
    const e = ctx.since('block'), k = e < 0 ? 0 : outCubic(clamp(e / 1.1));
    const x = 3.12 * Math.cos(aN), z = 3.12 * Math.sin(aN), y = 0.1 + 1.25 * k;
    lift.position.set(x, y, z); lift.rotation.set(0, -aN + Math.PI / 2 - Math.PI / 2 + 0.0, 0); lift.rotation.z = 0.12 * k; lift.rotation.y = -(aN) ;
    const tx = Math.cos(aN + Math.PI / 2), tz = Math.sin(aN + Math.PI / 2), hl = BL / 2, yy = y + 0.45;
    const a = P3(x - tx * hl, yy, z - tz * hl), b = P3(x + tx * hl, yy, z + tz * hl);
    ruler.visible = tk1.visible = tk2.visible = e > 0.7;
    ruler.set(a, b); tk1.set(a.clone().add(P3(0, -0.1, 0)), a.clone().add(P3(0, 0.1, 0))); tk2.set(b.clone().add(P3(0, -0.1, 0)), b.clone().add(P3(0, 0.1, 0)));
    lab.anchor.set(x, yy + 0.35, z);
  });
  const y = 0.16;
  ctx.side('r', [[P3(0, y + 0.3, 0), P3(RB * Math.cos(-0.7), y + 0.3, RB * Math.sin(-0.7))]], { kind: 'radius' });
  const rc = [[PX - 1.0, PZ - 0.85], [PX + 1.0, PZ - 0.85], [PX + 1.0, PZ + 0.85], [PX - 1.0, PZ + 0.85]].map((p) => P3(p[0], y, p[1]));
  ctx.side('q', [ringH(0, y, 0, RB), { pts: rc, closed: true, kind: 'contour' }], { closed: true, anchors: [null, P3(PX, y, PZ - 1.5)] });
}

// ───────────────────────── 34. Лента для торта ─────────────────────────
function s34(ctx) {
  const R = ctx.root, SIZE = 10, RC = 6, HC = 3.3, YB = 0.5;
  ctx.focus([0, 1.8, 0], SIZE, { halfW: 6.7, halfH: 6.7 }).plane('H');
  ctx.env({ sky: ['#d9e4ee', '#f1ece2', '#8a7b6a'], fog: [200, 900], sunI: 2.2 });
  // стол и комната
  R.add(kit.ground('parquet', SIZE * 70, 0.02, { y: -40, tint: '#8f7a64' }));
  const tbl = kit.box(150, 3, 100, M('wood_light', { repeat: 0.04, rough: 0.55 })); tbl.position.set(0, -3, -5); tbl.userData.bp = 'hide'; R.add(tbl);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(500, 220), M('wallpaper', { repeat: [14, 6], rough: 0.9 })); wall.position.set(0, 60, -75); wall.userData.bp = 'hide'; R.add(wall);
  // тарелка
  const plate = kit.cyl(8.2, 7.4, 0.5, new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.25, clearcoat: 0.8 }), { seg: 64 }); plate.userData.bp = 'hide'; R.add(plate);
  // торт
  const cream = new THREE.MeshStandardMaterial({ color: '#f8ead8', roughness: 0.55 });
  const topMat = M('cake_top', { rough: 0.5, repeat: 0.92, offset: [0.04, 0.04] });
  const cg = new THREE.CylinderGeometry(RC, RC, HC, 96); cg.translate(0, YB + HC / 2, 0);
  const cake = shade(new THREE.Mesh(cg, [cream, topMat, cream])); cake.userData.bp = 'fill'; R.add(cake);
  for (const y of [YB + 0.12, YB + HC - 0.1]) { const t = kit.torus(RC, 0.2, cream, { seg: 96, tseg: 10 }); t.rotation.x = Math.PI / 2; t.position.y = y; t.userData.bp = 'hide'; R.add(t); }
  // лента (атлас) и бант
  const satin = new THREE.MeshPhysicalMaterial({ color: '#d8283c', roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#ff8a98'), sheenRoughness: 0.4, side: THREE.DoubleSide });
  const YR = YB + 1.65;
  const rib = band(RC + 0.07, 1.1, satin); rib.position.y = YR; rib.userData.bp = 'hide'; R.add(rib);
  const bow = new THREE.Group(); bow.userData.bp = 'hide'; bow.position.set(0, YR, RC + 0.15);
  for (const s of [-1, 1]) {
    const loop = shade(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.2, 10, 28), satin)); loop.scale.set(1.35, 1, 0.5); loop.position.set(s * 1.25, 0.25, 0); loop.rotation.z = s * -0.45; bow.add(loop);
    const tail = shade(new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.3, 0.06), satin)); tail.position.set(s * 0.65, -1.3, 0.1); tail.rotation.z = s * 0.28; bow.add(tail);
  }
  bow.add(shade(new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), satin)));
  bow.scale.setScalar(0.001); R.add(bow);
  ctx.on('bow', () => {});
  // стол: чашка, катушка ленты, клубника, нож
  const china = new THREE.MeshPhysicalMaterial({ color: '#f6f3ee', roughness: 0.2, clearcoat: 0.9 });
  const cup = kit.lathe([[0, 0], [2.0, 0], [2.4, 0.2], [3.2, 3.6], [2.9, 3.6], [2.2, 0.5], [0, 0.45]], china, { seg: 36 }); cup.material.side = THREE.DoubleSide; cup.position.set(-15.5, 0.55, 6); cup.userData.bp = 'hide'; R.add(cup);
  const sauc = kit.cyl(5.0, 3.6, 0.5, china, { seg: 40 }); sauc.position.set(-15.5, 0, 6); sauc.userData.bp = 'hide'; R.add(sauc);
  const tea = kit.disc(2.8, 0.05, new THREE.MeshStandardMaterial({ color: '#8a4a1f', roughness: 0.15 }), { seg: 32 }); tea.position.set(-15.5, 3.6, 6); tea.userData.bp = 'hide'; R.add(tea);
  const spool = new THREE.Group(); spool.userData.bp = 'hide'; spool.position.set(16.5, 0, 7);
  const wm = M('wood_dark', { repeat: 0.2 });
  spool.add(kit.cyl(2.0, 2.0, 0.3, wm, { seg: 32 }), kit.cyl(2.0, 2.0, 0.3, wm, { seg: 32, pos: [0, 3.1, 0] }), kit.cyl(2.45, 2.45, 2.8, satin, { seg: 40, pos: [0, 0.3, 0] }));
  R.add(spool);
  const tail = kit.tube([P3(16.5, 1.5, 9.4), P3(13.5, 0.15, 11.5), P3(10, 0.12, 9.5), P3(8.5, 0.12, 8.2)], 0.45, satin, false, { smooth: true, seg: 40 }); tail.scale.set(1, 0.18, 1); tail.userData.bp = 'hide'; R.add(tail);
  const sg = new THREE.IcosahedronGeometry(0.9, 1); sg.scale(1, 1.15, 1);
  const berries = []; for (const [x, z] of [[-12, -12], [-10, -14.5], [12.5, -12], [14.8, -9.5], [-17, -5]]) berries.push({ x, y: 0.9, z, ry: x, s: 1 });
  R.add(scatterInst(sg, new THREE.MeshStandardMaterial({ color: '#d12a2f', roughness: 0.35, flatShading: false }), berries));
  const kn = new THREE.Group(); kn.userData.bp = 'hide'; kn.position.set(13, 0, -2); kn.rotation.y = 1.1;
  kn.add(kit.box(0.9, 0.15, 7, new THREE.MeshStandardMaterial({ color: '#d0d5db', metalness: 0.9, roughness: 0.2 }), { pos: [0, 0, -1] }), kit.box(1.0, 0.5, 3.6, M('wood_dark', { repeat: 0.3 }), { pos: [0, 0, 3.5] }));
  R.add(kn);
  ctx.update((dt, t) => {
    const e = ctx.since('bow'), k = e < 0 ? 0.001 : Math.max(0.001, 1 + Math.sin(clamp(e / 0.9) * Math.PI) * 0.18) * outCubic(clamp(e / 0.7));
    bow.scale.setScalar(k); bow.rotation.z = e < 0 ? 0 : Math.sin(clamp(e / 1.2) * Math.PI * 2) * 0.08 * (1 - clamp(e / 1.2));
  });
  ctx.side('r', [[P3(-RC, YB + HC + 0.08, 0), P3(RC, YB + HC + 0.08, 0)]], { kind: 'diam' });
  ctx.side('q', [ringH(0, YR, 0, RC)], { closed: true });
}

// ───────────────────────── 35. Обхват ствола ─────────────────────────
function s35(ctx) {
  const R = ctx.root, SIZE = 15, RT = 2.5, YC = 13;
  ctx.focus([0, YC, 0], SIZE, { halfW: 4.6, halfH: 4.6 }).plane('H');
  ctx.env({ sky: ['#4e8fd0', '#cfe0e8', '#4d6b3c'], fog: [140, 700] });
  R.add(kit.ground('grass', SIZE * 70, 0.12));
  // ствол (токарный профиль: радиус на высоте 1,3 м строго 2,5)
  const barkM = M('bark', { repeat: [3, 5], rough: 1, tint: '#b5a590' });
  const trunk = kit.lathe([[3.9, 0], [3.2, 3], [2.7, 8], [RT, YC], [2.45, 25], [2.3, 46]], barkM, { seg: 48 }); trunk.userData.bp = 'hide'; R.add(trunk);
  const sec = bpShape(new THREE.CircleGeometry(RT, 64)); sec.rotation.x = -Math.PI / 2; sec.position.y = YC + 0.02; R.add(sec);
  // крона
  const lm = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const crown = new THREE.Group(); crown.userData.bp = 'hide';
  [[0, 72, 0, 22, '#4f8a3a'], [15, 64, 7, 16, '#5c9a40'], [-16, 66, -8, 17, '#477d36'], [4, 90, -6, 15, '#68a746'], [-8, 84, 10, 14, '#5c9a40'], [18, 80, -12, 13, '#4f8a3a'], [-4, 62, -16, 13, '#477d36']].forEach(([x, y, z, r, c]) => {
    const b = shade(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), lm.clone())); b.material.color.set(c); b.scale.set(r, r * 0.85, r); b.position.set(x, y, z); crown.add(b);
  });
  for (const [x, z, a] of [[4, 2, 0.9], [-3, 1, 2.8], [2, -3, 5.1]]) crown.add(rod(P3(0, 42, 0), P3(x * 5, 58, z * 5), 0.7 + a * 0.0, barkM));
  R.add(crown);
  // рулетка: жёлтая лента вокруг ствола + «хвост» и корпус
  const tapeTex = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f2c81c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b';
    for (let i = 0; i < 80; i++) { const x = (i / 80) * w; g.fillRect(x, 0, w / 400, i % 5 === 0 ? h * 0.55 : h * 0.3); }
    g.fillRect(0, h * 0.9, w, h * 0.04);
  }, 2048, 64);
  const tapeM = new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
  const tape = band(RT + 0.06, 0.45, tapeM, 96); tape.position.y = YC; tape.userData.bp = 'hide'; R.add(tape);
  const tail = shade(new THREE.Mesh(new THREE.PlaneGeometry(0.45, 3.2), tapeM)); tail.position.set(0.0, YC - 1.7, RT + 0.12); tail.userData.bp = 'hide'; tail.rotation.x = -0.06; R.add(tail);
  const cs = new THREE.Group(); cs.userData.bp = 'hide'; cs.position.set(0, YC - 3.6, RT + 0.45);
  cs.add(kit.box(1.5, 1.1, 0.8, new THREE.MeshStandardMaterial({ color: '#e9b816', roughness: 0.4 }), { center: true }), kit.box(1.6, 0.25, 0.9, new THREE.MeshStandardMaterial({ color: '#1d1d1d', roughness: 0.6 }), { center: true, pos: [0, -0.4, 0] }));
  R.add(cs);
  // пень со срезом
  const stump = shade(new THREE.Mesh(new THREE.CylinderGeometry(3.7, 4.2, 4.6, 40), [barkM, M('stump_rings', { rough: 0.8 }), barkM])); stump.position.set(11, 2.3, 5); stump.userData.bp = 'hide'; R.add(stump);
  // подлесок
  const r = kit.rng(4), lg = new THREE.CircleGeometry(0.5, 6); lg.rotateX(-Math.PI / 2);
  const lv = []; for (let i = 0; i < 120; i++) { const a = r() * TAU, d = 6 + r() * 40; lv.push({ x: Math.cos(a) * d, y: 0.03, z: Math.sin(a) * d, ry: r() * 6, s: 0.7 + r() * 0.9, c: ['#b5762a', '#9c4a24', '#c89b36', '#7a6a2a'][i & 3] }); }
  R.add(scatterInst(lg, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), lv, true));
  for (const [x, z, s, sd] of [[-14, 8, 6, 1], [16, -8, 7, 2], [-10, -14, 8, 3], [26, 12, 6, 4]]) { const b = kit.bush({ s, seed: sd, color: '#34702f' }); b.position.set(x, 0, z); R.add(b); }
  for (const [x, z, s] of [[-7, 12, 1.2], [14, 11, 1.6], [-18, -2, 1.4]]) { const k = kit.rock({ s }); k.position.set(x, 0, z); R.add(k); }
  R.add(kit.treesScatter({ minX: -300, maxX: 300, minZ: -380, maxZ: -40, exclude: (x, z) => Math.hypot(x, z) < 70 }, 120, 9, { h: [90, 160] }));
  const y = YC + 0.12;
  ctx.side('p', [ringH(0, y, 0, RT)], { closed: true });
  ctx.side('q', [[P3(-RT, y, 0), P3(RT, y, 0)]], { kind: 'diam' });
}

// ───────────────────────── 36. Путь конца минутной стрелки ─────────────────────────
function s36(ctx) {
  const R = ctx.root, CX = 0, CY = 46, RD = 8.2, LM = 5;
  ctx.plane(VERT);
  ctx.focus([CX, CY - 1.2, 0], 14, { halfW: 10.8, halfH: 12.2 });
  ctx.f.bp = { center: P3(0, CY - 2.5, 0), halfW: 11.5, halfH: 12.5 };
  ctx.env({ sky: ['#d8d2c6', '#efe8dc', '#8f7a64'], fog: [200, 900], sun: P3(-0.5, 0.6, 0.8) });
  // комната: стена, пол, плинтус
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), M('wallpaper', { repeat: [24, 12], rough: 0.9 })); wall.position.set(0, 100, 0); wall.receiveShadow = true; wall.userData.bp = 'hide'; R.add(wall);
  const fl = kit.plane(400, 200, M('parquet', { repeat: 0.03, rough: 0.5 }), { y: 0, z: 100 }); fl.userData.bp = 'hide'; R.add(fl);
  const bb = kit.box(400, 7, 1.2, M('wood_light', { repeat: [20, 1] }), { pos: [0, 0, 0.6] }); bb.userData.bp = 'hide'; R.add(bb);
  // часы
  const clock = new THREE.Group(); clock.position.set(CX, CY, 0); R.add(clock);
  const wood = M('wood_dark', { repeat: 0.12, rough: 0.4 });
  const ringM = kit.ring(RD, RD + 1.5, 1.7, wood, { seg: 96 }); ringM.rotation.x = Math.PI / 2; ringM.userData.bp = 'hide'; clock.add(ringM);
  const bevel = kit.torus(RD + 0.75, 0.75, wood, { seg: 96, tseg: 12 }); bevel.position.z = 1.7; bevel.scale.set(1, 1, 0.45); bevel.userData.bp = 'hide'; clock.add(bevel);
  const faceTex = kit.canvasTex((g, w, h) => {
    const cx = w / 2, cy = h / 2, Rr = w / 2;
    const gr = g.createRadialGradient(cx, cy, Rr * 0.1, cx, cy, Rr); gr.addColorStop(0, '#fffdf6'); gr.addColorStop(1, '#ece2cb'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b2118'; g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU, big = i % 5 === 0; g.lineWidth = big ? Rr * 0.03 : Rr * 0.012;
      const r1 = Rr * 0.965, r0 = Rr * (big ? 0.87 : 0.915);
      g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); g.stroke();
    }
    g.fillStyle = '#231a12'; g.font = `800 ${Math.round(Rr * 0.16)}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 1; n <= 12; n++) { const a = (n / 12) * TAU; g.fillText(String(n), cx + Math.sin(a) * Rr * 0.74, cy - Math.cos(a) * Rr * 0.74 + Rr * 0.008); }
  }, 1024, 1024);
  const face = shade(new THREE.Mesh(new THREE.CircleGeometry(RD, 96), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6 })), false, true); face.position.z = 0.3; face.userData.bp = 'fill'; clock.add(face);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(RD, 64), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.02, clearcoat: 1, depthWrite: false })); glass.position.z = 1.6; glass.userData.bp = 'hide'; clock.add(glass);
  const handM = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.35, metalness: 0.4 });
  const hand = (len, wb, tail, z) => {
    const sh = new THREE.Shape([new THREE.Vector2(-wb / 2, -tail), new THREE.Vector2(wb / 2, -tail), new THREE.Vector2(wb * 0.3, len * 0.85), new THREE.Vector2(0, len), new THREE.Vector2(-wb * 0.3, len * 0.85)]);
    const g = new THREE.Group(); const m = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }), handM)); m.position.z = z; m.userData.bp = 'hide'; g.add(m); return g;
  };
  const hourH = hand(3.5, 0.55, 0.9, 0.55), minH = hand(LM, 0.36, 1.1, 0.8); clock.add(hourH, minH);
  const capM = kit.cyl(0.38, 0.38, 0.3, new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 }), { seg: 20 }); capM.rotation.x = Math.PI / 2; capM.position.z = 0.7; capM.userData.bp = 'hide'; clock.add(capM);
  // полка и мелочи
  const shelf = kit.box(46, 1.6, 12, M('wood_light', { repeat: 0.06 }), { pos: [0, 16, 6.5] }); shelf.userData.bp = 'hide'; R.add(shelf);
  for (const x of [-18, 18]) { const br = kit.box(1.2, 5, 9, M('wood_dark', { repeat: 0.2 }), { pos: [x, 11, 4.5] }); br.userData.bp = 'hide'; R.add(br); }
  const books = new THREE.Group(); books.userData.bp = 'hide'; books.position.set(-14, 17.6, 7);
  [['#2f6fb5', 6.5], ['#b5452f', 5.5], ['#3c8a52', 6.0]].forEach(([c, h], i) => { const b = kit.box(1.6, h, 7, M(c, { rough: 0.7 })); b.position.x = i * 1.7; books.add(b); }); R.add(books);
  const pot = kit.cyl(2.4, 1.9, 3.6, M('#b5603a', { rough: 0.8 }), { seg: 24 }); pot.position.set(14, 17.6, 7.5); pot.userData.bp = 'hide'; R.add(pot);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, lf = kit.sphere(1, M('#3f8a42', { rough: 0.7 })); lf.scale.set(0.8, 2.4, 0.4); lf.position.set(14 + Math.cos(a) * 1.3, 22, 7.5 + Math.sin(a) * 1.3); lf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); lf.userData.bp = 'hide'; R.add(lf); }
  const fr = kit.box(9, 12, 0.8, M('wood_dark', { repeat: 0.2 }), { pos: [30, 60, 0.4] }); fr.userData.bp = 'hide'; R.add(fr);
  const ph = kit.plane(7, 10, M('photo_lake', { rough: 0.5 }), { y: 0, receive: false }); ph.rotation.x = Math.PI / 2; ph.position.set(30, 66, 0.85); ph.userData.bp = 'hide'; R.add(ph);
  // след конца минутной стрелки
  const N = 360, tp = Array.from({ length: N + 1 }, (_, i) => { const a = Math.PI / 2 - (i / N) * TAU; return P3(CX + LM * Math.cos(a), CY + LM * Math.sin(a), 1.95); });
  const trail = kit.trailLine(tp, '#FFB020', { width: 6, glow: 18 }); R.add(trail);
  const tip = kit.sphere(0.28, new THREE.MeshBasicMaterial({ color: '#ffd24a', toneMapped: false }), { cast: false }); tip.userData.bp = 'hide'; R.add(tip);
  ctx.update((dt, t) => {
    const q = ctx.sides.groups.get('q'), rv = q ? q.revealT : -1, e = rv < 0 ? -1 : t - rv - 0.8, p = e < 0 ? 0 : smooth(clamp(e / 8));
    minH.rotation.z = -TAU * p; hourH.rotation.z = -TAU * (10 / 12) - (TAU / 12) * p;
    trail.set(p);
    tip.position.set(CX + LM * Math.sin(TAU * p), CY + LM * Math.cos(TAU * p), 1.0); tip.visible = e >= 0;
  });
  const z = 1.95;
  ctx.side('r', [[P3(CX, CY, z), P3(CX, CY + LM, z)]], { kind: 'radius' });
  const sx = [P3(-6.5, CY - 11.8, z), P3(6.5, CY - 11.8, z)];
  ctx.side('q', [ringV(CX, CY, z, LM, 160, Math.PI / 2), sx], { closed: false, anchors: [null, null] });
}

// ───────────────────────── 37. Дорожка вокруг пруда ─────────────────────────
function duck(s = 1) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const body = kit.sphere(1, new THREE.MeshStandardMaterial({ color: '#8a6a4a', roughness: 0.8 })); body.scale.set(0.28 * s, 0.2 * s, 0.42 * s); body.position.y = 0.12 * s;
  const head = kit.sphere(0.13 * s, new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.6 })); head.position.set(0, 0.32 * s, 0.36 * s);
  const beak = kit.box(0.09 * s, 0.03 * s, 0.14 * s, new THREE.MeshStandardMaterial({ color: '#f0a020' }), { center: true }); beak.position.set(0, 0.3 * s, 0.5 * s);
  const tail = kit.sphere(1, new THREE.MeshStandardMaterial({ color: '#5a4630' })); tail.scale.set(0.1 * s, 0.07 * s, 0.14 * s); tail.position.set(0, 0.2 * s, -0.4 * s);
  g.add(body, head, beak, tail); return g;
}
function s37(ctx) {
  const R = ctx.root, SIZE = 16, RP = 10, RO = 12;
  ctx.focus([0, 0, 0], SIZE, { halfW: 12.6, halfH: 12.6 }).plane('H');
  ctx.env({ sky: SKY_DAY });
  R.add(kit.ground('grass', SIZE * 70, 0.3));
  const wat = kit.water({ r: RP }, 'water_pond', { repeat: 0.1, y: 0.06 }); wat.userData.bp = 'fill'; R.add(wat);
  const cop = kit.ring(RP - 0.25, RP, 0.2, M('deckstone', { repeat: 0.8 })); cop.userData.bp = 'hide'; R.add(cop);
  const path = kit.ring(RP, RO, 0.12, M('paving', { repeat: 0.8, antiTile: true })); path.userData.bp = 'fill'; R.add(path);
  const cur = kit.ring(RO, RO + 0.2, 0.16, M('deckstone', { repeat: 0.8 })); cur.userData.bp = 'hide'; R.add(cur);
  // кувшинки
  const rr = kit.rng(7), lg = new THREE.CircleGeometry(0.5, 14, 0.4, TAU - 0.8); lg.rotateX(-Math.PI / 2);
  const pads = []; for (let i = 0; i < 36; i++) { const a = rr() * TAU, d = Math.sqrt(rr()) * 8.6; pads.push({ x: Math.cos(a) * d, y: 0.09, z: Math.sin(a) * d, ry: rr() * 6, s: 0.7 + rr() * 0.8, c: ['#3f7d3a', '#4f8f3e', '#356a34'][i % 3] }); }
  R.add(scatterInst(lg, new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), pads, true));
  const fg = new THREE.SphereGeometry(0.16, 10, 6); fg.scale(1, 0.55, 1);
  R.add(scatterInst(fg, new THREE.MeshStandardMaterial({ color: '#f5b8d0', roughness: 0.5 }), pads.filter((_, i) => i % 4 === 0).map((p) => ({ x: p.x, y: 0.15, z: p.z, s: 1 }))));
  const ducks = [[-5, 3, 0.9], [4, -5, 1.0], [6, 4, 0.8], [-2, -6.5, 0.9]].map(([x, z, s], i) => { const d = duck(s * 1.2); R.add(d); return { d, x, z, i }; });
  // скамейки, фонари, деревья
  const deco = [];
  for (let i = 0; i < 6; i++) { const a = 0.4 + i * (TAU / 6); const b = kit.bench(2.2); b.position.set(Math.cos(a) * 13.3, 0, Math.sin(a) * 13.3); b.rotation.y = -a - Math.PI / 2 + Math.PI; deco.push(b); }
  for (let i = 0; i < 6; i++) { const a = 0.4 + TAU / 12 + i * (TAU / 6); const l = kit.lamp(3.6); l.position.set(Math.cos(a) * 12.9, 0, Math.sin(a) * 12.9); deco.push(l); }
  for (const [x, z, h, k] of [[-20, -8, 9, 1], [19, -12, 10, 2], [-16, 17, 8, 3], [21, 14, 9, 4], [0, -22, 11, 5], [-24, 4, 10, 6]]) { const t = kit.tree({ h, kind: k % 2 ? 'round' : 'apple', seed: k }); t.position.set(x, 0, z); deco.push(t); }
  for (const [x, z, s, sd] of [[-15, -15, 2.2, 1], [16, 6, 1.8, 2], [-14, 13, 2, 3], [10, 18, 2.2, 4]]) { const b = kit.bush({ s, seed: sd }); b.position.set(x, 0, z); deco.push(b); }
  R.add(bake(deco));
  R.add(kit.treesScatter({ minX: -160, maxX: 160, minZ: -200, maxZ: -40, exclude: (x, z) => Math.hypot(x, z) < 40 }, 100, 5, { h: [9, 15] }));
  ctx.update((dt, t) => { ducks.forEach(({ d, x, z, i }) => { const a = t * 0.05 * (i % 2 ? 1 : -1) + i; const c = Math.cos(a), s = Math.sin(a); d.position.set(x * c - z * s, 0.06 + Math.sin(t * 1.3 + i) * 0.01, x * s + z * c); d.rotation.y = -a + Math.atan2(x, z) * 0 + (i % 2 ? 0 : Math.PI) + Math.atan2(-z, x) * 0; }); });
  const y = 0.2, a = 0.9;
  ctx.side('r', [[P3(-RP, y, 0), P3(RP, y, 0)]], { kind: 'diam' });
  ctx.side('w', [[P3(RP * Math.cos(a), y, RP * Math.sin(a)), P3(RO * Math.cos(a), y, RO * Math.sin(a))]], { out: P3(Math.cos(a), 0, Math.sin(a)) });
  ctx.side('q', [ringH(0, y, 0, RO)], { closed: true });
}

// ───────────────────────── 38. Колесо обозрения ─────────────────────────
function s38(ctx) {
  const R = ctx.root, RR = 15, CY = 18.5, ZF = 1.05, NC = 16, A0 = -Math.PI / 2;
  ctx.plane(VERT);
  ctx.focus([0, CY - 1, 0], 22, { halfW: 16.4, halfH: 17.8 });
  ctx.f.bp = { center: P3(0, CY - 2, 0), halfW: 17.5, halfH: 20.5 };
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], fog: [200, 1100] });
  R.add(kit.ground('grass', 22 * 70, 0.12, { y: -0.2 }));
  const steel = new THREE.MeshStandardMaterial({ color: '#eef1f5', roughness: 0.35, metalness: 0.5 });
  const blue = new THREE.MeshStandardMaterial({ color: '#2d6fc4', roughness: 0.4, metalness: 0.5 });
  const wheel = new THREE.Group(); wheel.position.set(0, CY, 0); R.add(wheel);
  for (const s of [-1, 1]) {
    const rim = kit.torus(RR, 0.16, s > 0 ? blue : blue, { seg: 160, tseg: 14 }); rim.position.z = s * ZF; rim.userData.bp = 'hide'; wheel.add(rim);
    const inner = kit.torus(13.6, 0.1, steel, { seg: 128, tseg: 10 }); inner.position.z = s * ZF; inner.userData.bp = 'hide'; wheel.add(inner);
    const tr = [], sp = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU, b = ((i + 0.5) / 48) * TAU, c = ((i + 1) / 48) * TAU;
      const o1 = P3(RR * Math.cos(a), RR * Math.sin(a), s * ZF), n1 = P3(13.6 * Math.cos(b), 13.6 * Math.sin(b), s * ZF), o2 = P3(RR * Math.cos(c), RR * Math.sin(c), s * ZF);
      tr.push([o1, n1], [n1, o2]);
    }
    for (let i = 0; i < NC; i++) {
      const a = A0 + (i / NC) * TAU, b = a + 0.5;
      sp.push([P3(1.2 * Math.cos(a), 1.2 * Math.sin(a), s * 0.9), P3(13.6 * Math.cos(a), 13.6 * Math.sin(a), s * ZF)]);
      sp.push([P3(1.2 * Math.cos(b), 1.2 * Math.sin(b), s * 0.9), P3(13.6 * Math.cos(a + 0.2), 13.6 * Math.sin(a + 0.2), s * ZF)]);
    }
    wheel.add(rods(tr, 0.07, steel, 5), rods(sp, 0.11, steel, 6));
  }
  const hub = kit.cyl(1.3, 1.3, 3.0, blue, { center: true, seg: 28 }); hub.rotation.x = Math.PI / 2; hub.userData.bp = 'hide'; wheel.add(hub);
  const ax = []; for (let i = 0; i < NC; i++) { const a = A0 + (i / NC) * TAU; ax.push([P3(RR * Math.cos(a), RR * Math.sin(a), -ZF), P3(RR * Math.cos(a), RR * Math.sin(a), ZF)]); }
  wheel.add(rods(ax, 0.12, steel, 6));
  // лампочки на ободе
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff2c0', toneMapped: false }), 96); bulbs.userData.bp = 'hide';
  { const m4 = new THREE.Matrix4(); for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU; m4.makeTranslation((RR + 0.2) * Math.cos(a), (RR + 0.2) * Math.sin(a), ZF + 0.15); bulbs.setMatrixAt(i, m4); } bulbs.frustumCulled = false; wheel.add(bulbs); }
  wheel.add(bpShape(new THREE.RingGeometry(RR - 0.2, RR + 0.2, 128)).translateZ(ZF));
  // опоры
  const leg = (z) => {
    for (const s of [-1, 1]) { R.add(hide(rod(P3(0, CY, z), P3(s * 10, 0, z * 2.6), 0.4, blue, 10))); const f = kit.box(1.6, 0.5, 1.6, M('#9d9a92'), { pos: [s * 10, 0, z * 2.6] }); f.userData.bp = 'hide'; R.add(f); }
    R.add(hide(rod(P3(-6.2, 7.3, z * 1.9), P3(6.2, 7.3, z * 1.9), 0.18, steel, 8)));
  };
  leg(1.5); leg(-1.5);
  const axle = kit.cyl(0.55, 0.55, 5, steel, { center: true, seg: 16 }); axle.rotation.x = Math.PI / 2; axle.position.set(0, CY, 0); axle.userData.bp = 'hide'; R.add(axle);
  // кабинки
  const cols = ['#e5483c', '#f3b227', '#2d9be0', '#46b96b'];
  const mkCab = (paint) => {
    const g = new THREE.Group();
    g.add(kit.box(1.2, 0.34, 1.0, paint, { pos: [0, -1.55, 0] }), kit.box(1.24, 0.38, 1.02, new THREE.MeshStandardMaterial({ color: '#16222f', roughness: 0.1, metalness: 0.5 }), { pos: [0, -1.2, 0] }), kit.box(1.2, 0.3, 1.0, paint, { pos: [0, -0.85, 0] }));
    const roof = shade(new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 8, 0, TAU, 0, Math.PI / 2), paint)); roof.scale.set(1, 0.55, 0.85); roof.position.y = -0.55; g.add(roof);
    for (const x of [-0.4, 0.4]) g.add(rod(P3(x, -0.05, 0), P3(x * 0.6, -0.6, 0), 0.04, steel, 6));
    return bake([g]);
  };
  const hiPaint = new THREE.MeshStandardMaterial({ color: cols[0], roughness: 0.4, metalness: 0.2, emissive: new THREE.Color('#ffb020'), emissiveIntensity: 0 });
  const hiCab = mkCab(hiPaint); R.add(hiCab);
  const whitePaint = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.2 });
  const protoCab = mkCab(whitePaint), inst = [];
  protoCab.children.forEach((m) => {
    const im = new THREE.InstancedMesh(m.geometry, m.material, NC - 1); im.castShadow = true; im.frustumCulled = false; im.userData.bp = 'hide';
    const c = new THREE.Color(); for (let i = 1; i < NC; i++) { c.set(m.material === whitePaint ? cols[i % 4] : '#ffffff'); im.setColorAt(i - 1, c); }
    R.add(im); inst.push(im);
  });
  // площадка, будка, деревья
  const plat = kit.slab([[-14, 3], [14, 3], [14, 10], [-14, 10]], 0.3, M('paving', { repeat: 0.5 }), { cast: false }); plat.userData.bp = 'hide'; R.add(plat);
  R.add(hide(kit.fenceAlong([P3(-14, 0.3, 10), P3(14, 0.3, 10)], { type: 'rail', height: 0.5, step: 2 })));
  const deco = [], ho = kit.house(8, 5, 3.2); ho.position.set(-24, 0, 4); deco.push(ho);
  const ps = ['#e0573f', '#3f78e0', '#e0b23f', '#5aa860']; ps.forEach((c, i) => { const p = kit.person(c, { s: 0.55 }); p.position.set(-9 + i * 1.1, 0.3, 7.5); p.rotation.y = 0.4; deco.push(p); });
  for (const x of [-30, 30]) { const l = kit.lamp(5); l.position.set(x * 0.6, 0, 8); deco.push(l); }
  for (const [x, z, s, sd] of [[-20, 12, 2.4, 1], [22, 10, 2.2, 2], [14, -9, 2.6, 3], [-16, -8, 2.6, 4]]) { const b = kit.bush({ s, seed: sd }); b.position.set(x, 0, z); deco.push(b); }
  R.add(bake(deco));
  R.add(kit.treesScatter({ minX: -120, maxX: 120, minZ: -140, maxZ: -12, exclude: () => false }, 90, 6, { h: [8, 16] }));
  // событие spin
  const N = 240, tp = Array.from({ length: N + 1 }, (_, i) => { const a = A0 + (i / N) * TAU; return P3(RR * Math.cos(a), CY + RR * Math.sin(a), 1.6); });
  const trail = kit.trailLine(tp, '#FFB020', { width: 6, glow: 18 }); R.add(trail);
  ctx.on('spin', () => {});
  ctx.update((dt, t) => {
    const e = ctx.since('spin'), p = e < 0 ? 0 : smooth(clamp(e / 9)), rot = TAU * p;
    wheel.rotation.z = rot;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NC; i++) {
      const a = A0 + (i / NC) * TAU + rot, x = RR * Math.cos(a), y = CY + RR * Math.sin(a);
      if (i === 0) { hiCab.position.set(x, y, 0); hiPaint.emissiveIntensity = e < 0 ? 0 : 0.5 + 0.3 * Math.sin(t * 5); hiCab.scale.setScalar(e < 0 ? 1 : 1.25); }
      else { m4.makeTranslation(x, y, 0); inst.forEach((im) => im.setMatrixAt(i - 1, m4)); }
    }
    inst.forEach((im) => { im.instanceMatrix.needsUpdate = true; });
    trail.set(p);
  });
  const z = 1.6;
  ctx.side('r', [[P3(0, CY, z), P3(RR * Math.cos(0.5), CY + RR * Math.sin(0.5), z)]], { kind: 'radius' });
  ctx.side('q', [ringV(0, CY, z, RR, 200, A0), [P3(-12, 1.2, 5), P3(12, 1.2, 5)]], { closed: false, anchors: [null, null] });
}

// ───────────────────────── 39. Гимнастический обруч ─────────────────────────
function s39(ctx) {
  const R = ctx.root, SIZE = 14, RH = 8;
  ctx.focus([0, 0, 0], SIZE, { halfW: 7.8, halfH: 7.8 }).plane('H');
  ctx.env({ sky: ['#e3e8ee', '#f1efe8', '#b9a58a'], fog: [220, 900], sunI: 2.0 });
  R.add(kit.ground('gymfloor', SIZE * 70, 0.03, { tint: '#f3e7d2' }));
  const lineM = M('#2f5fb5', { rough: 0.6 });
  for (const [w, d, x, z] of [[600, 2, 0, -52], [2, 400, 60, -100]]) { const l = kit.box(w, 0.03, d, lineM, { pos: [x, 0, z] }); l.userData.bp = 'hide'; R.add(l); }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(700, 160), M('wallpaper', { repeat: [20, 4], tint: '#f0e8d6' })); wall.position.set(0, 80, -140); wall.userData.bp = 'hide'; R.add(wall);
  // шведская стенка
  const wb = new THREE.Group(); wb.userData.bp = 'hide'; wb.position.set(-60, 0, -136);
  const wd = M('wood_light', { repeat: 0.05 });
  for (const x of [-16, 16]) wb.add(kit.box(3, 90, 3, wd, { pos: [x, 0, 0] }));
  wb.add(rods(Array.from({ length: 16 }, (_, i) => [P3(-16, 5 + i * 5.2, 0), P3(16, 5 + i * 5.2, 0)]), 0.7, wd, 8)); R.add(wb);
  // обруч
  const sTex = kit.canvasTex((g, w, h) => { const cols = ['#e5383b', '#ffffff', '#2f6fd0', '#ffffff']; for (let i = 0; i < 48; i++) { g.fillStyle = cols[i % 4]; g.fillRect((i / 48) * w, 0, w / 48 + 1, h); } }, 1024, 32);
  const hoop = shade(new THREE.Mesh(new THREE.TorusGeometry(RH, 0.3, 16, 128), new THREE.MeshPhysicalMaterial({ map: sTex, roughness: 0.25, clearcoat: 0.8 }))); hoop.rotation.x = Math.PI / 2; hoop.position.y = 0.3; hoop.userData.bp = 'hide'; R.add(hoop);
  const flat = new THREE.RingGeometry(RH - 0.3, RH + 0.3, 128); flat.rotateX(-Math.PI / 2); const hb = bpShape(flat); hb.position.y = 0.3; R.add(hb);
  // мат, мяч, лента
  const mt = kit.box(40, 1.6, 20, new THREE.MeshStandardMaterial({ color: '#2f6fc9', roughness: 0.6 }), { pos: [-30, 0, 14] }); mt.rotation.y = 0.12; mt.userData.bp = 'hide'; R.add(mt);
  const ballT = kit.canvasTex((g, w, h) => { g.fillStyle = '#d9731f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.beginPath(); g.arc(w / 4, h / 2, h * 0.3, -1.2, 1.2); g.arc(w * 0.75, h / 2, h * 0.3, Math.PI - 1.2, Math.PI + 1.2); g.stroke(); }, 512, 256);
  const ball = kit.sphere(2.4, new THREE.MeshStandardMaterial({ map: ballT, roughness: 0.6 })); ball.position.set(17, 2.4, 9); ball.userData.bp = 'hide'; R.add(ball);
  const rp = new THREE.MeshStandardMaterial({ color: '#e0457b', roughness: 0.4, side: THREE.DoubleSide });
  const rb = kit.tube([P3(-14, 0.1, -12), P3(-9, 0.12, -9), P3(-4, 0.1, -13), P3(0, 0.12, -17), P3(5, 0.1, -15)], 0.55, rp, false, { smooth: true, seg: 60 }); rb.scale.y = 0.2; rb.userData.bp = 'hide'; R.add(rb);
  const st = kit.cyl(0.25, 0.25, 6, M('wood_light'), { seg: 8 }); st.rotation.z = Math.PI / 2; st.position.set(-20, 0.3, -12); st.userData.bp = 'hide'; R.add(st);
  for (const [x, z] of [[24, -10], [28, -6]]) { const c = shade(new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 14), new THREE.MeshStandardMaterial({ color: '#f08a1c', roughness: 0.5 }))); c.position.set(x, 1.2, z); c.userData.bp = 'hide'; R.add(c); }
  const y = 0.3, a = -0.5;
  ctx.side('p', [ringH(0, y, 0, RH)], { closed: true });
  ctx.side('q', [[P3(0, y, 0), P3(RH * Math.cos(a), y, RH * Math.sin(a))]], { kind: 'radius' });
}

// ───────────────────────── 40. Квадрат или круг? ─────────────────────────
function s40(ctx) {
  const R = ctx.root, SIZE = 9, XS = -7.2, XC = 7.2, H = 5;
  ctx.focus([0, 0, 0], SIZE, { halfW: 12.8, halfH: 6.6 }).plane('H');
  ctx.env({ sky: ['#d9e4ee', '#f1ece2', '#8a7b6a'], fog: [200, 900], sunI: 2.1 });
  R.add(kit.ground('wood_dark', SIZE * 70, 0.05, { rough: 0.5 }));
  const board = kit.slab([[-21, -12], [21, -12], [21, 12], [-21, 12]], 2.2, M('wood_light', { repeat: 0.06, rough: 0.55 }), { bevel: 0.35, sideMat: M('wood_light', { repeat: 0.1 }) }); board.userData.bp = 'hide'; R.add(board);
  const T = 2.2;
  const sq = [[XS - H, -H], [XS + H, -H], [XS + H, H], [XS - H, H]];
  const waffle = kit.slab(sq, 1.3, M('waffle_top', { rough: 0.7 }), { uv: 'fit', y: T, bevel: 0.1, sideMat: M('#d59a3c', { rough: 0.8 }) }); waffle.userData.bp = 'fill'; R.add(waffle);
  const capG = new THREE.CircleGeometry(4.85, 80); capG.rotateX(-Math.PI / 2); const cu = capG.attributes.uv, cp = capG.attributes.position;
  for (let i = 0; i < cp.count; i++) cu.setXY(i, 0.5 + cp.getX(i) / 10.3, 0.5 - cp.getZ(i) / 10.3 + 0.02);
  const cap = shade(new THREE.Mesh(capG, M('cookie_top', { rough: 0.8 })), false, true); cap.position.set(XC, T + 1.0, 0); cap.userData.bp = 'hide'; R.add(cap);
  const body = kit.lathe([[0, 0], [4.7, 0], [5.0, 0.3], [5.0, 0.7], [4.85, 1.0], [0, 1.0]], new THREE.MeshStandardMaterial({ color: '#c58a3a', roughness: 0.85 }), { seg: 64 }); body.position.set(XC, T, 0); body.userData.bp = 'hide'; R.add(body);
  const cf = new THREE.CircleGeometry(5, 80); cf.rotateX(-Math.PI / 2); const cb = bpShape(cf); cb.position.set(XC, T + 1.0, 0); R.add(cb);
  // антураж: стакан молока, салфетка, крошки
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.8, 9, 32), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 })); gl.position.set(24, 4.5, -8); gl.userData.bp = 'hide'; R.add(gl);
  const milk = kit.cyl(3.2, 2.7, 6.5, new THREE.MeshStandardMaterial({ color: '#fbfaf5', roughness: 0.4 }), { seg: 32 }); milk.position.set(24, 0.2, -8); milk.userData.bp = 'hide'; R.add(milk);
  const nap = kit.plane(16, 16, M('napkin', { rough: 0.9 }), { y: 0.02 }); nap.position.set(-26, 0, 8); nap.rotation.y = 0.5; nap.userData.bp = 'hide'; R.add(nap);
  const rr = kit.rng(5), cg = new THREE.BoxGeometry(0.25, 0.15, 0.2), cr = [];
  for (let i = 0; i < 26; i++) cr.push({ x: lerp(-17, 17, rr()), y: T + 0.05, z: lerp(-9, 9, rr()), ry: rr() * 3, s: 0.5 + rr() * 0.9 });
  R.add(scatterInst(cg, new THREE.MeshStandardMaterial({ color: '#d4a04a', roughness: 0.9 }), cr.filter((c) => Math.hypot(c.x - XC, c.z) > 5.2 && (Math.abs(c.x - XS) > 5.4 || Math.abs(c.z) > 5.4))));
  const y = T + 1.35;
  const P = (x, z) => P3(x, y, z);
  const sqp = sq.map(([x, z]) => P(x, z)), sidesP = sqp.map((p, i) => [p, sqp[(i + 1) % 4]]);
  ctx.side('a', sidesP);
  ctx.side('r', [[P(XC - 5, 0), P(XC + 5, 0)]], { kind: 'diam' });
  ctx.side('q', [{ pts: sqp, closed: true }, ringH(XC, y, 0, 5)], { closed: true });
}

export const SCENES = { 31: s31, 32: s32, 33: s33, 34: s34, 35: s35, 36: s36, 37: s37, 38: s38, 39: s39, 40: s40 };
