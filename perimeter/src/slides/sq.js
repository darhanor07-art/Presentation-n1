/* Задачи 21–30 (слайды 28–37): квадрат. Реалистичные сцены поверх kit. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from '../kit/index.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const outBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

const hide = (o) => { o.userData.bp = 'hide'; return o; };
const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6 }, o));
const metal = (color, r = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0.95 });
/** прямоугольник [[x,z]…] с центром (cx,cz): ЮЗ, ЮВ, СВ, СЗ (z+ — на юг) */
const sqPoly = (cx, cz, w, d = w) => [[cx - w / 2, cz + d / 2], [cx + w / 2, cz + d / 2], [cx + w / 2, cz - d / 2], [cx - w / 2, cz - d / 2]];
const loop3 = (poly, y) => poly.concat([poly[0]]).map((p) => P3(p[0], y, p[1]));
const edges3 = (poly, y) => poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; return [P3(p[0], y, p[1]), P3(q[0], y, q[1])]; });
/** группа «декор» — исчезает на чертеже */
function envGroup(ctx) { const g = new THREE.Group(); g.userData.bp = 'hide'; ctx.root.add(g); return g; }
const place = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

/** InstancedMesh-«овощи» вдоль линии (грядки) */
function crops(x0, x1, z, n, seed, color, r = 0.22, y = 0.4) {
  const rr = kit.rng(seed);
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), n);
  im.castShadow = true; im.userData.bp = 'hide';
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = 0.8 + rr() * 0.4;
    m.compose(P3(lerp(x0, x1, (i + 0.5) / n), y, z + (rr() - 0.5) * 0.1), new THREE.Quaternion(), P3(s, 0.75 * s, s));
    im.setMatrixAt(i, m); c.set(color).offsetHSL((rr() - 0.5) * 0.05, 0, (rr() - 0.5) * 0.1); im.setColorAt(i, c);
  }
  return im;
}

/** собрать одну геометрию из частей [{geo, x,y,z, rx,ry,rz}] (экономия draw calls) */
function mergeParts(parts) {
  const geos = parts.map((p) => {
    const g = p.geo.index ? p.geo : p.geo.toNonIndexed();
    const m = new THREE.Matrix4().compose(P3(p.x || 0, p.y || 0, p.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0)), P3(1, 1, 1));
    const h = g.clone(); h.applyMatrix4(m);
    for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv'].includes(k)) h.deleteAttribute(k);
    return h;
  });
  return mergeGeometries(geos, false);
}
/** замкнутая проволока по углам прямоугольника (стык — на середине первой стороны) */
const wireLoop = (c, r, mat, o = {}) => {
  const mid = c[0].clone().lerp(c[1], 0.5);
  return kit.tube([mid, c[1], c[2], c[3], c[0], mid.clone()], r, mat, false, Object.assign({ round: 0.5, seg: 160, radial: 12 }, o));
};
/** слить все Mesh группы по материалам (экономия draw calls); возвращает новую Group */
function bake(src) {
  src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(src.matrixWorld).invert(), by = new Map();
  src.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const e = by.get(o.material) || { m: o.material, gs: [] }; e.gs.push(g); by.set(o.material, e);
  });
  const out = new THREE.Group(); out.userData.bp = 'hide';
  by.forEach((e) => { const mm = new THREE.Mesh(mergeGeometries(e.gs, false), e.m); mm.castShadow = mm.receiveShadow = true; out.add(mm); });
  return out;
}
/** слить статичные Mesh группы по (материал, тени): оставляет только InstancedMesh и составные материалы */
function bakeAll(E) {
  E.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(E.matrixWorld).invert(), by = new Map(), list = [];
  E.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) list.push(o); });
  for (const o of list) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const mt = o.material, key = [mt.type, mt.color && mt.color.getHex(), mt.roughness, mt.metalness, mt.map && mt.map.uuid, mt.emissive && mt.emissive.getHex(), mt.emissiveIntensity, mt.opacity, mt.transparent, mt.side, mt.flatShading, mt.alphaTest, o.castShadow, o.receiveShadow].join('|');
    const e = by.get(key) || { m: o.material, c: o.castShadow, r: o.receiveShadow, gs: [] }; e.gs.push(g); by.set(key, e);
    o.parent.remove(o);
  }
  by.forEach((e) => { const mm = new THREE.Mesh(mergeGeometries(e.gs, false), e.m); mm.castShadow = e.c; mm.receiveShadow = e.r; E.add(mm); });
}
const tree = (o) => bake(kit.tree(o));
const bush = (o) => bake(kit.bush(o));
const bench = (l, o) => bake(kit.bench(l, o));
const lamp = (h, o) => bake(kit.lamp(h, o));
const car = (c, o) => bake(kit.car(c, o));
const house = (w, d, h, o) => bake(kit.house(w, d, h, o));
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);

// ───────────────────────── 21. Квадратная плитка ─────────────────────────
function s21(ctx) {
  // 1 ед. = 10 см; плитка 30×30 = 3×3 ед.
  const T = 3, GAP = 0.14, PITCH = T + GAP, N = 15, LIFT = 1.15, TH = 0.22, c0 = (N - 1) / 2;
  ctx.focus([0, 0, 0], 7, { halfW: 1.5, halfH: 1.5 }).plane('H');
  ctx.f.bp = { center: P3(0, 0, 0), halfW: 3.1, halfH: 3.1 };
  ctx.env({ sky: ['#9fb4c6', '#e9eef0', '#cfc9bd'], sun: P3(-0.55, 0.8, 0.45) });
  const R = ctx.root, E = envGroup(ctx), half = N * PITCH / 2;
  // раствор и плитки
  E.add(kit.plane(half * 2 + 6, half * 2 + 6, std('#aaa59b', { roughness: 0.95 }), { y: 0 }));
  const tg = new THREE.BoxGeometry(T, TH, T); tg.translate(0, TH / 2, 0);
  const tmat = M('tile_orn', { rough: 0.22, phys: { clearcoat: 0.7, clearcoatRoughness: 0.12 } });
  const tiles = new THREE.InstancedMesh(tg, tmat, N * N - 1); tiles.castShadow = tiles.receiveShadow = true;
  const rr = kit.rng(21), mx = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (i === c0 && j === c0) continue;
    q.setFromEuler(new THREE.Euler(0, Math.floor(rr() * 4) * Math.PI / 2, 0));
    mx.compose(P3((i - c0) * PITCH, 0, (j - c0) * PITCH), q, P3(1, 1, 1)); tiles.setMatrixAt(k++, mx);
  }
  E.add(tiles);
  // клеевой слой под снятой плиткой (гребёнка шпателя)
  const glue = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#c9c0ab'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(80,70,50,0.28)'; g.fillRect(0, i * h / 22, w, h / 44); }
  }, 256, 256);
  E.add(kit.plane(T + 0.2, T + 0.2, std('#fff', { map: glue, roughness: 0.95 }), { y: 0.02, receive: true }));
  // приподнятая плитка
  const hm = tmat.clone(); hm.emissive = new THREE.Color('#ffffff'); hm.emissiveMap = hm.map; hm.emissiveIntensity = 0.22;
  const tile = new THREE.Mesh(tg, hm); tile.position.y = LIFT; tile.castShadow = tile.receiveShadow = true; tile.userData.bp = 'fill'; R.add(tile);
  // подсветка
  const glow = new THREE.PointLight('#ffd9a0', 22, 9, 2); glow.position.set(0, 0.5, 0); R.add(glow);
  const spot = new THREE.SpotLight('#fff1d4', 260, 40, 0.3, 0.75, 1.6); spot.position.set(3, 14, 6); spot.target.position.set(0, 0, 0); R.add(spot, spot.target);
  // стены (угол комнаты) и плинтус
  const wt = kit.canvasTex((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f7f9fa'); gr.addColorStop(1, '#e3e8eb');
    g.fillStyle = '#b9bec2'; g.fillRect(0, 0, w, h);
    g.fillStyle = gr; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 10); g.fill();
  }, 256, 128, { repeat: [(half * 2 + 6) / 2, 22] });
  const wm = std('#ffffff', { map: wt, roughness: 0.25 });
  E.add(kit.box(half * 2 + 6, 22, 0.6, wm, { pos: [0, 0, -half - 3.3] }));
  E.add(kit.box(0.6, 22, half * 2 + 6, wm, { pos: [-half - 3.3, 0, 0] }));
  E.add(kit.box(half * 2 + 6, 1.1, 0.35, std('#e9e3d6'), { pos: [0, 0, -half - 2.85] }));
  E.add(kit.box(0.35, 1.1, half * 2 + 6, std('#e9e3d6'), { pos: [-half - 2.85, 0, 0] }));
  // стопка плиток, шпатель, крестики, уровень
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(tg, tmat); t.position.set(10.2 + (i % 2) * 0.08, TH + i * TH, 5.4); t.rotation.y = 0.2 + i * 0.05; t.castShadow = t.receiveShadow = true; E.add(t); }
  { // шпатель
    const bs = new THREE.Shape([new THREE.Vector2(-0.6, 0), new THREE.Vector2(0.6, 0), new THREE.Vector2(0, 2.6)]);
    const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.05, bevelEnabled: false }); bg.rotateX(-Math.PI / 2);
    const tr = new THREE.Group(); tr.add(kit.mesh(bg, metal('#cfd4d9', 0.25)));
    const hd = kit.cyl(0.17, 0.17, 1.9, std('#c44a2a'), { center: true, seg: 14 }); hd.rotation.x = Math.PI / 2; hd.position.set(0, 0.34, 1.25); tr.add(hd);
    tr.position.set(-6.3, TH + 0.02, 5.6); tr.rotation.y = 2.5; E.add(tr);
  }
  for (const [x, z, a] of [[-4.2, 7.6, 0.2], [-2.4, 7.0, 0.9], [6.9, -6.2, 0.4], [7.6, -5.1, 1.2], [-8.8, 3.1, 0.7]]) {
    const cr = new THREE.Group(), cm = std('#d9372b');
    cr.add(kit.box(0.5, 0.07, 0.1, cm), kit.box(0.1, 0.07, 0.5, cm)); cr.position.set(x, TH, z); cr.rotation.y = a; E.add(cr);
  }
  { // строительный уровень
    const lv = new THREE.Group(), yel = std('#e8b81c');
    lv.add(kit.box(8, 0.55, 0.4, yel)); const vial = kit.box(1.2, 0.3, 0.05, std('#cde8a0', { roughness: 0.1 })); vial.position.set(0, 0.15, 0.22); lv.add(vial);
    lv.position.set(-9.5, TH, -5.2); lv.rotation.y = 0.45; E.add(lv);
  }
  const bk = kit.cyl(1.5, 1.2, 2.2, std('#2f6fb5', { roughness: 0.4 }), { seg: 20 }); bk.position.set(12.5, TH, -3.6); E.add(bk);
  // стороны
  const Y = LIFT + TH + 0.1, poly = sqPoly(0, 0, T);
  ctx.side('a', edges3(poly, Y));
  ctx.side('q', [loop3(poly, Y)], { closed: true });
  kit.rightAngleMark && R.add(kit.rightAngleMark(P3(-T / 2, Y, T / 2), P3(1, 0, 0), P3(0, 0, -1), 0.4));
}

// ───────────────────────── 22. Забор по площади участка ─────────────────────────
function s22(ctx) {
  const A = 20, h = A / 2, poly = sqPoly(0, 0, A);
  ctx.focus([0, 0, 0], 19, { halfW: h + 0.5, halfH: h + 0.5 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('grass', 19 * 70, 0.3, { tint: '#93ad74' }));
  const plot = kit.slab(poly, 0.1, M('grass', { repeat: 0.4, antiTile: true, tint: '#f3ffd8' }), { cast: false }); plot.userData.bp = 'fill'; R.add(plot);
  E.add(kit.fenceAlong(loop3(poly, 0.1), { type: 'picket', height: 1.45, step: 2.5 }));
  // домик, дорожка, грядки
  const hs = house(6.5, 5, 3.2, { wall: 'brick', roofH: 2 }); place(hs, -5.5, 0.1, -6.5); E.add(hs);
  E.add(kit.box(1.1, 2.1, 0.12, M('wood_dark'), { pos: [-5.5, 0.1, -3.95] }));
  const way = kit.slab(sqPoly(-5.5, 3.2, 1.7, 14.2), 0.05, M('paving', { repeat: 0.5 }), { y: 0.1, cast: false }); E.add(way);
  const bm = M('soil', { repeat: 0.6 });
  [2.6, 5.0, 7.4].forEach((z, i) => {
    E.add(kit.box(7, 0.26, 1.3, bm, { pos: [4.6, 0.1, z] }));
    E.add(crops(1.6, 7.6, z, 8, 30 + i, ['#6fae4a', '#4f9a3c', '#8bbf4e'][i], 0.26, 0.5));
  });
  for (const [x, z, s] of [[6.2, -6.4, 6], [8.6, -3.4, 5]]) { const t = tree({ h: s, kind: 'apple', seed: x }); place(t, x, 0.1, z); E.add(t); }
  for (const [x, z, s] of [[-9, 8.5, 1.0], [9, 9, 0.9], [-9.2, -1.2, 0.8]]) { const b = bush({ s, seed: x * 3 }); place(b, x, 0.1, z); E.add(b); }
  const barrel = kit.cyl(0.6, 0.6, 1.1, std('#2f6fb5', { roughness: 0.4 }), { seg: 18 }); barrel.position.set(-8.6, 0.1, -3.6); E.add(barrel);
  const bn = bench(2.2, { s: 1 }); place(bn, -7.8, 0.1, 1.6, Math.PI / 2); E.add(bn);
  // улица и соседи
  E.add(kit.slab(sqPoly(0, 17.5, 160, 6), 0.05, M('asphalt', { repeat: 0.15 }), { cast: false, y: 0.01 }));
  const nb = house(8, 6, 3.6, { wall: 'brick' }); place(nb, 22, 0, -4); E.add(nb);
  const nf = kit.fenceAlong([P3(12.5, 0, -14), P3(12.5, 0, 12)], { type: 'picket', height: 1.4, step: 2.5 }); E.add(nf);
  const cr = car('#2f6fb5', { s: 1.3 }); place(cr, -14, 0.05, 17.5, Math.PI / 2); E.add(cr);
  E.add(kit.treesScatter({ minX: -80, maxX: 80, minZ: -90, maxZ: -16, exclude: (x, z) => Math.abs(x) < 14 && z > -16 }, 80, 6, { h: [6, 10] }));
  for (const [x, z] of [[-17, -8], [-16, 6], [17, 7]]) { const t = tree({ h: 6.5, kind: 'round', seed: x }); place(t, x, 0, z); E.add(t); }
  bakeAll(E);
  // стороны
  ctx.side('s', [loop3(poly, 0.2)], { closed: true });
  ctx.side('q', [loop3(poly, 0.2)], { closed: true });
}

// ───────────────────────── 23. Кружево для салфетки ─────────────────────────
function s23(ctx) {
  // 1 ед. = 5 см; салфетка 40 см = 8 ед.
  const A = 8, poly = sqPoly(0, 0, A);
  ctx.focus([0, 0, 0], 11, { halfW: 4.5, halfH: 4.5 }).plane('H');
  ctx.env({ sky: ['#8c9099', '#ecdfca', '#7a6450'], sun: P3(-0.5, 0.75, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('wood_dark', 900, 0.1, { tint: '#b99a80', rough: 0.55 }));
  const nap = kit.slab(poly, 0.08, M('napkin', { repeat: [0.97, 0.97], offset: [0.015, 0.015], rough: 0.95 }), { uv: 'fit' }); nap.userData.bp = 'fill'; R.add(nap);
  // кружево: белая фестончатая лента по краю
  const lace = kit.canvasTex((g, w, h) => {
    const u = w / 9, e0 = 0.5 * u, e1 = 8.5 * u, n = 16, pitch = (e1 - e0) / n, ink = '#fffaf0';
    g.clearRect(0, 0, w, h); g.fillStyle = ink;
    g.fillRect(e0 - 0.06 * u, e0 - 0.06 * u, e1 - e0 + 0.12 * u, e1 - e0 + 0.12 * u);
    for (let s = 0; s < 4; s++) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(s * Math.PI / 2); g.translate(-w / 2, -h / 2);
      for (let i = 0; i < n; i++) { g.beginPath(); g.arc(e0 + (i + 0.5) * pitch, e0, pitch * 0.52, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    g.globalCompositeOperation = 'destination-out';
    g.fillRect(e0 + 0.5 * u, e0 + 0.5 * u, e1 - e0 - 1.0 * u, e1 - e0 - 1.0 * u);
    for (let s = 0; s < 4; s++) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(s * Math.PI / 2); g.translate(-w / 2, -h / 2);
      for (let i = 0; i < n; i++) { const cx = e0 + (i + 0.5) * pitch; g.beginPath(); g.arc(cx, e0 + 0.02 * u, 0.065 * u, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(cx, e0 + 0.27 * u, 0.045 * u, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = ink;
    for (let s = 0; s < 4; s++) {
      g.save(); g.translate(w / 2, h / 2); g.rotate(s * Math.PI / 2); g.translate(-w / 2, -h / 2);
      for (let i = 0; i < n * 2; i++) { g.beginPath(); g.arc(e0 + (i + 0.5) * pitch / 2, e0 + 0.5 * u, pitch * 0.2, 0, Math.PI); g.fill(); }
      g.restore();
    }
  }, 1152, 1152);
  const lm = std('#ffffff', { map: lace, transparent: true, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
  const lp = kit.plane(9, 9, lm, { y: 0.095 }); lp.castShadow = true; R.add(lp); lp.userData.bp = 'hide';
  // кесе с чаем
  const kese = new THREE.Group();
  const cer = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a5db0'; g.fillRect(0, h * 0.06, w, h * 0.035); g.fillRect(0, h * 0.13, w, h * 0.012);
    for (let i = 0; i < 16; i++) { const x = (i + 0.5) * w / 16; g.beginPath(); g.moveTo(x, h * 0.2); g.lineTo(x + w / 32, h * 0.32); g.lineTo(x, h * 0.44); g.lineTo(x - w / 32, h * 0.32); g.closePath(); g.fill(); g.fillStyle = '#d63a2f'; g.beginPath(); g.arc(x, h * 0.32, w * 0.006, 0, 7); g.fill(); g.fillStyle = '#2a5db0'; }
    g.fillRect(0, h * 0.5, w, h * 0.012);
  }, 1024, 256);
  const bowl = kit.mesh(lathe([[0, 0.02], [0.55, 0.02], [0.62, 0.15], [0.85, 0.45], [1.12, 0.88], [1.2, 1.12], [1.17, 1.14], [1.08, 0.9], [0.8, 0.52], [0.52, 0.22], [0, 0.2]], 40), std('#fff', { map: cer, roughness: 0.18, side: THREE.DoubleSide }));
  kese.add(bowl);
  const tea = kit.mesh(new THREE.CircleGeometry(1.0, 40), std('#8a4a1c', { roughness: 0.08, metalness: 0.1 }), { cast: false }); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.74; kese.add(tea);
  const sauc = kit.mesh(lathe([[0, 0], [1.6, 0], [1.95, 0.12], [2.0, 0.2], [1.92, 0.2], [1.5, 0.08], [0, 0.08]], 40), std('#fff', { map: cer, roughness: 0.2, side: THREE.DoubleSide })); sauc.position.y = 0;
  bowl.position.y = 0.1; tea.position.y = 0.1 + 0.74; kese.add(sauc); kese.position.set(9, 0, -1); R.add(kese); kese.userData.bp = 'hide';
  // баурсаки на блюде
  const plate = new THREE.Group(); plate.userData.bp = 'hide';
  const pm = kit.mesh(lathe([[0, 0], [1.7, 0], [2.4, 0.3], [2.75, 0.42], [2.75, 0.48], [2.4, 0.42], [1.7, 0.1], [0, 0.1]], 48), std('#fff', { map: cer, roughness: 0.2, side: THREE.DoubleSide })); plate.add(pm);
  const bgeo = new THREE.SphereGeometry(0.52, 20, 14);
  { const p = bgeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.09 * Math.sin(x * 9 + 1) * Math.cos(z * 8) + 0.05 * Math.sin(y * 11); p.setXYZ(i, x * n, y * n * 0.86, z * n); } bgeo.computeVertexNormals(); }
  const bmat = std('#cf9238', { roughness: 0.55 });
  const bpos = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; bpos.push([Math.cos(a) * 1.25, 0.5, Math.sin(a) * 1.25]); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.9; bpos.push([Math.cos(a) * 0.62, 1.05, Math.sin(a) * 0.62]); }
  bpos.push([0, 1.5, 0]);
  bpos.forEach((p, i) => { const b = new THREE.Mesh(bgeo, bmat); b.castShadow = b.receiveShadow = true; b.position.set(p[0], p[1], p[2]); b.rotation.set(i * 0.7, i * 1.9, 0); plate.add(b); });
  plate.position.set(-9.3, 0, -5.3); R.add(plate);
  // стороны
  const Y = 0.3;
  ctx.side('p', [loop3(poly, Y)], { closed: true, anchors: [P3(5.4, Y, 5.4)] });
  ctx.side('q', edges3(poly, Y));
}

// ───────────────────────── 24. Шахматная доска ─────────────────────────
function chessPiece(kind, mat) {
  const P = [];
  const L = (pts, seg) => P.push({ geo: lathe(pts, seg || 24) });
  const S = (r, y, sy = 1) => { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(1, sy, 1); P.push({ geo: g, y }); };
  const B = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => P.push({ geo: new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz });
  if (kind === 'p') { L([[0, 0], [0.3, 0], [0.32, 0.05], [0.28, 0.11], [0.17, 0.22], [0.12, 0.4], [0.14, 0.5], [0.2, 0.54], [0.2, 0.58], [0.12, 0.62], [0, 0.62]]); S(0.17, 0.76); }
  if (kind === 'r') { L([[0, 0], [0.34, 0], [0.36, 0.06], [0.3, 0.14], [0.2, 0.3], [0.19, 0.9], [0.3, 0.98], [0.3, 1.16], [0.22, 1.16], [0.22, 1.05], [0, 1.05]]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; B(0.14, 0.2, 0.14, Math.cos(a) * 0.24, 1.2, Math.sin(a) * 0.24); } }
  if (kind === 'n') { L([[0, 0], [0.34, 0], [0.36, 0.06], [0.28, 0.14], [0.22, 0.3], [0.2, 0.42], [0, 0.42]]); B(0.3, 0.78, 0.44, 0, 0.78, -0.02, 0.22); B(0.24, 0.24, 0.46, 0, 1.12, 0.26, -0.35); B(0.1, 0.5, 0.1, 0, 1.0, -0.26, 0.4); B(0.07, 0.16, 0.07, -0.08, 1.32, 0.0); B(0.07, 0.16, 0.07, 0.08, 1.32, 0.0); }
  if (kind === 'b') { L([[0, 0], [0.32, 0], [0.34, 0.06], [0.26, 0.14], [0.14, 0.35], [0.12, 0.8], [0.22, 0.86], [0.22, 0.92], [0.2, 1.05], [0.14, 1.28], [0.04, 1.46], [0, 1.47]]); S(0.07, 1.55); }
  if (kind === 'q') { L([[0, 0], [0.36, 0], [0.38, 0.06], [0.3, 0.15], [0.16, 0.4], [0.14, 1.0], [0.26, 1.08], [0.3, 1.28], [0.2, 1.34], [0, 1.34]]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const g = new THREE.SphereGeometry(0.06, 10, 8); P.push({ geo: g, x: Math.cos(a) * 0.24, y: 1.36, z: Math.sin(a) * 0.24 }); } S(0.1, 1.46); }
  if (kind === 'k') { L([[0, 0], [0.38, 0], [0.4, 0.06], [0.32, 0.15], [0.17, 0.4], [0.15, 1.1], [0.27, 1.18], [0.3, 1.4], [0.2, 1.46], [0, 1.46]]); B(0.1, 0.42, 0.1, 0, 1.66, 0); B(0.3, 0.1, 0.1, 0, 1.72, 0); }
  return new THREE.Mesh(mergeParts(P), mat);
}

function s24(ctx) {
  // 1 ед. = 5 см; клетка 1×1, поле 8×8
  const F = 8, poly = sqPoly(0, 0, F), Y0 = 0.5;
  ctx.focus([0, 0, 0], 7.5, { halfW: 4.6, halfH: 4.6 }).plane('H');
  ctx.env({ sky: ['#8c9099', '#ecdfca', '#7a6450'], sun: P3(-0.5, 0.75, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('wood_light', 900, 0.13, { tint: '#d9c4a4', rough: 0.55 }));
  // поле: canvas из двух пород дерева
  const imgL = ctx.tex('wood_light') && ctx.tex('wood_light').image, imgD = ctx.tex('wood_dark') && ctx.tex('wood_dark').image;
  const rr = kit.rng(24);
  const ft = kit.canvasTex((g, w, h) => {
    const cs = w / 8;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const dark = (r + c) % 2 === 1, img = dark ? imgD : imgL;
      if (img && img.width) { const sw = img.width * 0.3, sx = rr() * (img.width - sw), sy = rr() * (img.height - sw); g.drawImage(img, sx, sy, sw, sw, c * cs, r * cs, cs, cs); }
      else { g.fillStyle = dark ? '#5a3a22' : '#e3c28d'; g.fillRect(c * cs, r * cs, cs, cs); }
      if (dark) { g.fillStyle = 'rgba(30,14,6,0.28)'; g.fillRect(c * cs, r * cs, cs, cs); }
      else { g.fillStyle = 'rgba(255,238,200,0.18)'; g.fillRect(c * cs, r * cs, cs, cs); }
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2; g.strokeRect(c * cs, r * cs, cs, cs);
    }
  }, 1024, 1024);
  const field = kit.plane(F, F, std('#fff', { map: ft, roughness: 0.35 }), { y: Y0, receive: true }); field.userData.bp = 'fill'; R.add(field);
  const hole = sqPoly(0, 0, F);
  E.add(kit.slab(sqPoly(0, 0, F + 2.4), 0.72, M('wood_dark', { repeat: 0.18, rough: 0.35 }), { holes: [hole], bevel: 0.05 }));
  E.add(kit.slab(sqPoly(0, 0, F + 2.4), Y0, M('wood_dark', { repeat: 0.18 }), { cast: false }));
  // фигуры
  const wm = M('wood_light', { repeat: 3, tint: '#f6e4c0', rough: 0.3, phys: { clearcoat: 0.6, clearcoatRoughness: 0.2 } });
  const bm = M('wood_dark', { repeat: 3, tint: '#9a8478', rough: 0.3, phys: { clearcoat: 0.6, clearcoatRoughness: 0.2 } });
  const setup = [
    ['k', 6, 7, 0], ['q', 3, 5, 0], ['r', 0, 7, 0], ['r', 5, 4, 0], ['b', 2, 4, 0], ['n', 5, 5, 0], ['n', 2, 5, 0], ['p', 0, 6, 0], ['p', 1, 6, 0], ['p', 4, 4, 0], ['p', 6, 6, 0], ['p', 7, 6, 0],
    ['k', 4, 0, 1], ['q', 3, 2, 1], ['r', 0, 0, 1], ['r', 7, 0, 1], ['b', 5, 2, 1], ['n', 2, 2, 1], ['p', 0, 1, 1], ['p', 1, 1, 1], ['p', 3, 3, 1], ['p', 5, 1, 1], ['p', 6, 2, 1], ['p', 7, 1, 1],
  ];
  setup.forEach(([k, c, r, side], i) => {
    const m = chessPiece(k, side ? bm : wm); m.castShadow = m.receiveShadow = true;
    m.position.set(-4 + c + 0.5, Y0, -4 + r + 0.5); m.rotation.y = (k === 'n' ? (side ? Math.PI : 0) : 0) + (i % 5) * 0.2; m.userData.bp = 'hide'; R.add(m);
  });
  // подсветка угловой клетки (a1)
  const hl = kit.plane(1, 1, new THREE.MeshBasicMaterial({ color: '#FFB020', transparent: true, opacity: 0.32, depthWrite: false }), { x: -3.5, y: Y0 + 0.01, z: 3.5, receive: false }); hl.userData.bp = 'hide'; R.add(hl);
  // шахматные часы, снятые фигуры
  const clk = new THREE.Group(); clk.userData.bp = 'hide';
  const dial = kit.canvasTex((g, w, h) => { g.fillStyle = '#f5f1e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.32, h / 2 + Math.sin(a) * h * 0.32); g.lineTo(w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * h * 0.4); g.stroke(); } g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.62, h * 0.35); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.5, h * 0.2); g.stroke(); }, 256, 256);
  const cb = kit.box(7, 2.4, 3.2, std('#262a30', { roughness: 0.45 })); clk.add(cb);
  for (const s of [-1, 1]) { const d = kit.cyl(1.15, 1.15, 0.1, std('#fff', { map: dial, roughness: 0.2 }), { seg: 32 }); d.position.set(s * 1.8, 2.4, 0.2); d.rotation.x = -0.35; clk.add(d); const bt = kit.cyl(0.6, 0.6, 0.35, std('#c0392b'), { seg: 20 }); bt.position.set(s * 1.8, 2.4, -0.9); clk.add(bt); }
  place(clk, 10.6, 0, 1.2, -0.5); R.add(clk);
  for (const [k, x, z, side, ry] of [['p', -7.2, 5.6, 0, 0.5], ['n', -8.0, 6.7, 1, 1.4], ['p', -6.6, 7.1, 1, 2.2]]) { const m = chessPiece(k, side ? bm : wm); m.castShadow = true; m.position.set(x, 0, z); m.rotation.y = ry; m.userData.bp = 'hide'; R.add(m); }
  // стороны
  const Y = Y0 + 0.12;
  ctx.side('a', [[P3(-4, Y, 4), P3(-3, Y, 4)]]);
  ctx.side('q', [loop3(poly, Y)], { closed: true });
}

// ───────────────────────── 25. Одна проволока — две фигуры ─────────────────────────
function s25(ctx) {
  // 1 ед. = 2 см: квадрат 6×6, прямоугольник 5×7 (10 × 14 см), периметр 24 ед. = 48 см
  const WR = 0.11, MT = 0.16, WY = MT + WR + 0.01, SQC = [-6.5, 0], RC = [6.5, 0.5];
  ctx.focus([0.25, 0, 0], 11, { halfW: 10.0, halfH: 3.9 }).plane('H');
  ctx.env({ sky: ['#6a7a90', '#c4c0b6', '#4a4036'], sun: P3(-0.5, 0.85, 0.4), sunI: 2.4 });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('wood_dark', 900, 0.1, { tint: '#c9a98a', rough: 0.6 }));
  // коврик для резки (сетка 2 см)
  const gridT = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#2d6a4d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i <= 5; i++) { g.strokeStyle = i === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.28)'; g.lineWidth = i === 0 ? 4 : 2; const p = i * w / 5; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  }, 256, 256, { repeat: [0.2, 0.2] });
  E.add(kit.slab(sqPoly(0, 0, 36, 20), MT, std('#fff', { map: gridT, roughness: 0.7 }), { sideMat: std('#1f4d38'), cast: false, bevel: 0.0 }));
  const cu = new THREE.MeshStandardMaterial({ color: '#c9774a', roughness: 0.26, metalness: 1 });
  const wp = (w, h, cx = 0, cz = 0, y = WY) => sqPoly(cx, cz, w, h).map((p) => P3(p[0], y, p[1]));
  // квадрат слева
  const sqW = wireLoop(wp(6, 6, SQC[0], SQC[1]), WR, cu); sqW.userData.bp = 'hide'; R.add(sqW);
  R.add(kit.annoLine(wp(6, 6, SQC[0], SQC[1], 0.5), { layers: [1], w: 3 }));
  // вторая проволока: сгибается в прямоугольник
  const mg = new THREE.Group(); mg.userData.bp = 'hide'; R.add(mg);
  const mw = new THREE.Mesh(new THREE.BufferGeometry(), cu); mw.castShadow = mw.receiveShadow = true; mg.add(mw);
  let lastK = -1;
  const setShape = (k) => {
    const qk = Math.round(k * 80) / 80; if (qk === lastK) return; lastK = qk;
    const g = wireLoop(wp(lerp(6, 7, qk), lerp(6, 5, qk), 0, 0), WR, cu).geometry;
    mw.geometry.dispose(); mw.geometry = g;
  };
  setShape(0);
  R.add(kit.annoLine(wp(7, 5, RC[0], RC[1], 0.5), { layers: [1], w: 3 }));
  ctx.on('morph', () => {});
  ctx.update(() => {
    const e = ctx.since('morph');
    mg.visible = e >= 0;
    const sp = e < 0 ? 0 : outCubic(clamp(e / 0.8));
    const k = e < 0 ? 0 : smooth(clamp((e - 1.0) / 2.4));
    setShape(k);
    mg.position.set(lerp(RC[0], RC[0], 1), (1 - sp) * 6 + Math.sin(Math.PI * k) * 0.9, lerp(0, RC[1], k) + RC[1] * 0 + (1 - sp) * 0);
    mg.scale.setScalar(Math.max(0.001, sp));
    mg.rotation.y = (1 - k) * 0 + Math.sin(Math.PI * k) * 0.12;
  });
  // моток проволоки, плоскогубцы, линейка
  const coil = new THREE.Group(); coil.userData.bp = 'hide';
  for (let i = 0; i < 9; i++) { const t = kit.torus(2.4 + (i % 2) * 0.1, 0.14, cu, { tseg: 8, seg: 40 }); t.rotation.x = Math.PI / 2; t.position.y = MT + 0.15 + i * 0.26; coil.add(t); }
  place(coil, -15.5, 0, -6.5); R.add(coil);
  const pl = new THREE.Group(); pl.userData.bp = 'hide';
  const steel = metal('#9aa2ab', 0.3), red = std('#d1352b');
  for (const sg of [-1, 1]) {
    const jaw = kit.box(0.34, 0.24, 2.4, steel); jaw.position.set(sg * 0.22, MT, 0); jaw.rotation.y = -sg * 0.1; pl.add(jaw);
    const hd = kit.box(0.6, 0.4, 4.6, red); hd.position.set(sg * 0.95, MT, 3.6); hd.rotation.y = sg * 0.2; pl.add(hd);
  }
  const piv = kit.cyl(0.36, 0.36, 0.6, steel, { seg: 14 }); piv.position.set(0, MT, 1.35); pl.add(piv);
  place(pl, 14.5, 0, -6.2, 0.55); R.add(pl);
  const rt = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f2e4b8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2f1c'; g.fillStyle = '#3a2f1c'; g.lineWidth = 3;
    for (let cm = 0; cm <= 30; cm++) { const x = 4 + cm * (w - 8) / 30, L = cm % 5 === 0 ? h * 0.5 : h * 0.28; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, L); g.stroke(); if (cm % 5 === 0) { g.font = '700 34px Inter'; g.textAlign = 'center'; g.fillText(String(cm), x, h * 0.88); } }
  }, 2048, 128);
  const ruler = kit.box(15, 0.1, 1.5, std('#fff', { map: rt, roughness: 0.6 })); ruler.position.set(0.5, MT, -7.3); ruler.userData.bp = 'hide'; R.add(ruler);
  // стороны
  const Y = 0.55, s = (a, b) => [P3(a[0], Y, a[1]), P3(b[0], Y, b[1])];
  ctx.side('p', [loop3(sqPoly(SQC[0], SQC[1], 6), Y)], { closed: true, anchors: [P3(SQC[0] - 3.4, Y, SQC[1] - 3.0)] });
  ctx.side('a', [s([9.5, 3], [9.5, -2])]);
  ctx.side('q', [s([-9.5, 3], [-3.5, 3]), s([3, 3], [10, 3])]);
  // 'a' — короткая сторона прямоугольника (5 ед. = 10 см) справа; 'b' — длинная (7 ед. = 14 см) снизу
}

// ───────────────────────── 26. Сторона ×3 — периметр ×? ─────────────────────────
function s26(ctx) {
  // 1 ед. = 10 см: a = 8 ед. (80 см), 3a = 24 ед.
  const a = 8, A3 = 24, XS = -12, ZS = 8, XB = 8;
  ctx.focus([2, 0, 0], 19, { halfW: 18.2, halfH: 12.4 }).plane('H');
  ctx.env({ sky: ['#b9c6d4', '#f0e6d4', '#8a6a48'], sun: P3(-0.45, 0.8, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('parquet', 19 * 70, 0.12, { rough: 0.45 }));
  // стены, плинтус, диван, лампа, растение
  const plaster = std('#ddd2bf', { roughness: 0.95 });
  E.add(kit.box(120, 26, 0.8, plaster, { pos: [0, 0, -28] }));
  E.add(kit.box(0.8, 26, 120, plaster, { pos: [-36, 0, 0] }));
  E.add(kit.box(120, 1.3, 0.4, std('#f1ece2'), { pos: [0, 0, -27.5] }));
  E.add(kit.box(0.4, 1.3, 120, std('#f1ece2'), { pos: [-35.5, 0, 0] }));
  const sofa = new THREE.Group(), fab = std('#4f6a86', { roughness: 0.9 });
  sofa.add(kit.box(24, 2.4, 9, fab, { pos: [0, 0.9, 0] }), kit.box(24, 5.6, 2.2, fab, { pos: [0, 0.9, -3.4] }));
  for (const s of [-1, 1]) sofa.add(kit.box(2.2, 4.2, 9, fab, { pos: [s * 11.9, 0.9, 0] }));
  for (const s of [-1, 1]) sofa.add(kit.box(10.4, 1.3, 6.4, std('#5a7694', { roughness: 0.9 }), { pos: [s * 5.3, 3.3, 0.6] }));
  place(sofa, 2, 0, -22); E.add(sofa);
  const fl = lamp(15); place(fl, -30, 0, -23); E.add(fl);
  const pot = kit.cyl(2, 1.5, 3, std('#b5683a'), { seg: 20 }); place(pot, 29, 0, -22); E.add(pot);
  for (let i = 0; i < 4; i++) { const b = bush({ s: 3.4, seed: i + 3 }); place(b, 29 + (i - 1.5) * 0.7, 2.4 + i * 0.4, -22 + (i % 2) * 0.7); E.add(b); }
  const tbl = kit.table(10, 7, 3.6, M('wood_dark', { repeat: [0.2, 0.2] })); place(tbl, -27, 0, 6); E.add(tbl);
  const rug = (cx, cz, s) => { const m = kit.slab(sqPoly(0, 0, s), 0.16, M('rug', { rough: 0.95 }), { uv: 'fit', sideMat: std('#7a2a2a', { roughness: 0.95 }) }); m.userData.bp = 'fill'; return m; };
  const small = rug(0, 0, a); place(small, XS, 0, ZS); R.add(small);
  const bigG = new THREE.Group(); bigG.position.set(XB, 0, 0); R.add(bigG);
  const big = rug(0, 0, A3); bigG.add(big); bigG.visible = false;
  ctx.on('grow', () => {});
  ctx.update(() => {
    const e = ctx.since('grow'); bigG.visible = e >= 0;
    const s = e < 0 ? 1 / 3 : lerp(1 / 3, 1, outBack(clamp(e / 1.3)));
    bigG.scale.set(s, 1, s); bigG.position.set(XB, 0, 12 - 12 * s);
  });
  // стороны (по южным кромкам, кромки на одной линии z = 12)
  const Y = 0.3;
  ctx.side('a', [[P3(XS - a / 2, Y, 12), P3(XS + a / 2, Y, 12)]]);
  ctx.side('b', [[P3(XB - A3 / 2, Y, 12), P3(XB + A3 / 2, Y, 12)]]);
  ctx.side('q', [loop3(sqPoly(XB, 0, A3), Y), loop3(sqPoly(XS, ZS, a), Y)], { closed: true });
}

// ───────────────────────── 27. Прогулка по площади ─────────────────────────
function s27(ctx) {
  // 1 ед. = 2 м; площадь 75×75 ед. (150 м)
  const A = 75, h = A / 2, poly = sqPoly(0, 0, A);
  ctx.focus([0, 0, 0], 58, { halfW: h + 1, halfH: h + 1 }).plane('H');
  ctx.env({ sky: ['#4f93e0', '#dbeaf6', '#7a9a5a'], sun: P3(-0.5, 0.75, 0.55) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('grass', 58 * 70, 0.05, { tint: '#9bb67c' }));
  const sq = kit.slab(poly, 0.15, M('paving', { repeat: 0.07, antiTile: true }), { cast: false }); sq.userData.bp = 'fill'; R.add(sq);
  // бордюр и дорога
  E.add(kit.slab(sqPoly(0, 0, A + 2.2), 0.28, M('#b9b6ae', { rough: 0.9 }), { holes: [poly], cast: false }));
  E.add(kit.slab(sqPoly(0, 0, A + 28), 0.06, M('asphalt', { repeat: 0.1, antiTile: true }), { holes: sqPoly(0, 0, A + 2.2) && [sqPoly(0, 0, A + 2.2)], cast: false, y: 0.0 }));
  // газоны с клумбами
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = sx * 22, cz = sz * 22;
    E.add(kit.slab(sqPoly(cx, cz, 24), 0.2, M('grass', { repeat: 0.1, antiTile: true }), { cast: false, y: 0.0 }));
    const bed = kit.disc(3.4, 0.14, M('flowers', { repeat: 0.3 })); bed.position.set(cx, 0.2, cz); E.add(bed);
    const t = tree({ h: 8, kind: 'round', seed: sx * 3 + sz * 7 + 20 }); place(t, cx + sx * 6.5, 0.2, cz + sz * 6.5); E.add(t);
  }
  // фонтан
  E.add(kit.ring(9, 12.4, 0.17, M('deckstone', { repeat: 0.2 }), { cast: false }));
  const basin = kit.ring(5.4, 6.6, 1.0, M('#cfcbc2', { rough: 0.7 }), { seg: 64 }); basin.position.y = 0.15; E.add(basin);
  E.add(kit.water({ r: 5.4 }, 'water_pond', { repeat: 0.2, y: 0.85, speed: 0.02 }));
  const ped = kit.cyl(0.8, 1.2, 2.4, M('#cfcbc2', { rough: 0.7 }), { seg: 24 }); ped.position.y = 0.15; E.add(ped);
  const fb = kit.mesh(lathe([[0, 0], [2.2, 0.4], [2.5, 0.8], [2.35, 0.8], [2.1, 0.5], [0, 0.35]], 32), std('#cfcbc2', { side: THREE.DoubleSide })); fb.position.y = 2.5; E.add(fb);
  const wmat = new THREE.MeshStandardMaterial({ color: '#e3f4ff', transparent: true, opacity: 0.55, roughness: 0.1 });
  const jet = kit.cyl(0.08, 0.3, 5.2, wmat, { seg: 12 }); jet.position.y = 3.2; jet.castShadow = false; E.add(jet);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, pts = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(P3(Math.cos(a) * (1.4 + t * 3.0), 3.6 + 2.0 * Math.sin(Math.PI * t * 0.9) - t * 2.4, Math.sin(a) * (1.4 + t * 3.0))); }
    const jt = kit.tube(pts, 0.07, wmat, false, { smooth: true, seg: 20, radial: 5, cast: false }); E.add(jt);
  }
  // скамейки и фонари
  for (const [x, z, ry] of [[-15, 0, 0], [15, 0, Math.PI], [0, -15, Math.PI / 2], [0, 15, -Math.PI / 2], [-15, 5, 0], [15, -5, Math.PI]]) { const b = bench(2.4, { s: 1 }); b.scale.setScalar(1.5); place(b, x, 0.15, z, ry); E.add(b); }
  for (const [x, z] of [[-24, 34.4], [24, 34.4], [-24, -34.4], [24, -34.4], [34.4, -24], [34.4, 24], [-34.4, -24], [-34.4, 24], [0, 34.4], [0, -34.4]]) { const l = lamp(6); place(l, x, 0.15, z); E.add(l); }
  // здания по краям
  const bld = (cx, cz, w, d, hh, i) => {
    const sm = M('facade', { repeat: [w / 18, hh / 18], tint: ['#f0e6d0', '#e6d8c0', '#d8e2ea', '#efe0d8'][i % 4] });
    const b = kit.box(w, hh, d, [sm, sm, std('#8a8a86'), std('#555'), sm, sm]); place(b, cx, 0, cz); E.add(b);
  };
  const off = A / 2 + 14 + 8;
  [[-34, 28, 30], [2, 34, 22], [36, 22, 36]].forEach(([x, w, hh], i) => bld(x, -off, w, 16, hh, i));
  [[-24, 34, 28], [24, 30, 20]].forEach(([z, w, hh], i) => bld(off, z, 16, w, hh, i + 1));
  [[-30, 32, 24], [10, 38, 30]].forEach(([z, w, hh], i) => bld(-off, z, 16, w, hh, i + 2));
  [[-30, 24, 12], [28, 30, 16]].forEach(([x, w, hh], i) => bld(x, off, w, 14, hh, i));
  for (const [x, z] of [[-6, off + 6], [8, off + 8], [off + 8, 0], [-off - 8, 0], [-off - 4, 38], [off + 4, -38]]) { const t = tree({ h: 12, kind: 'round', seed: x + z }); place(t, x, 0, z); E.add(t); }
  const c = car('#c9302c', { s: 3 }); place(c, A / 2 + 7.5, 0.06, -12, Math.PI); E.add(c);
  const c2 = car('#e8e8e2', { s: 3 }); place(c2, -(A / 2 + 7.5), 0.06, 18, 0); E.add(c2);
  bakeAll(E);
  // Нурлан
  const ins = 1.9, SW = [-h + ins, h - ins], NW = [-h + ins, -h + ins], NE = [h - ins, -h + ins], SE = [h - ins, h - ins];
  const loop = []; for (let l = 0; l < 4; l++) loop.push(SW, NW, NE, SE); loop.push(SW);
  const runner = kit.person('#ff5a4d', { s: 4.4 });
  const mv = kit.moveAlong(runner, loop.map((p) => P3(p[0], 0.2, p[1])), { trail: '#FFB020', stride: 330, y: 0.25, width: 10, glow: 28 });
  R.add(mv.group);
  const beacon = kit.sphere(0.9, new THREE.MeshBasicMaterial({ color: '#ffd24a', toneMapped: false }), { cast: false }); beacon.position.y = 12; runner.add(beacon);
  const nm = ctx.label('Нурлан', { kind: 'tag', anchor: P3(SW[0], 12, SW[1]), hideBp: true });
  const DUR = 14;
  ctx.on('laps', () => {});
  ctx.update((dt, t) => {
    const e = ctx.since('laps'), p = e < 0 ? 0 : clamp(e / DUR);
    mv.set(p);
    if (e < 0) runner.position.set(SW[0], 0.2, SW[1]);
    nm.anchor.set(runner.position.x, 12.2, runner.position.z);
    if (t > 0.8) nm.show(t);
  });
  // стороны
  const Y = 0.35;
  ctx.side('a', edges3(poly, Y));
  ctx.side('q', [loop3(poly, Y)], { closed: true });
}

// ───────────────────────── 28. Четыре квадрата и рамка ─────────────────────────
function s28(ctx) {
  // 1 ед. = 1 см; фото 5×5
  const S = 5, tex = ['photo_steppe', 'photo_canyon', 'photo_dunes', 'photo_apples'];
  ctx.focus([0, 0, 0.5], 14, { halfW: 10.6, halfH: 10.0 }).plane('H');
  ctx.env({ sky: ['#8c9099', '#ecdfca', '#7a6450'], sun: P3(-0.5, 0.75, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('wood_dark', 900, 0.06, { tint: '#b99a80', rough: 0.5 }));
  const photo = (i) => {
    const g = new THREE.Group();
    const card = kit.box(S, 0.08, S, std('#f6f3ea', { roughness: 0.6 })); card.userData.bp = 'fill'; g.add(card);
    const im = kit.plane(S - 0.5, S - 0.5, M(tex[i], { rough: 0.28, phys: { clearcoat: 0.5, clearcoatRoughness: 0.2 } }), { y: 0.085, cast: false }); im.userData.bp = 'hide'; g.add(im);
    return g;
  };
  // итоговые положения центров
  const rowC = [0, 1, 2, 3].map((k) => [-7.5 + k * S, -6.5]);
  const gridC = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => [2.5 + i * S, 2.5 + j * S]);
  // нач. положения: фото ряда — A1 на месте, остальные разбросаны; фото квадрата — стопка справа
  const looseA = [null, [-12.5, 8.6, 0.4], [-7, 10.3, -0.25], [-2, 8.2, 0.5]];
  const looseB = [[12.6, 8.6, 0.12], [13.4, 8.2, -0.16], [12.9, 9.0, 0.26], [13.6, 8.7, -0.06]];
  const A = [0, 1, 2, 3].map((k) => { const g = photo(k); R.add(g); return g; });
  const B = [0, 1, 2, 3].map((k) => { const g = photo(k); R.add(g); return g; });
  A[0].position.set(rowC[0][0], 0, rowC[0][1]);
  ctx.on('row', () => {}); ctx.on('grid', () => {});
  const placeA = () => {
    const e = ctx.since('row');
    for (let k = 1; k < 4; k++) {
      const s = e < 0 ? 0 : smooth(clamp((e - 0.25 * (k - 1)) / 1.2)), L = looseA[k], F = rowC[k];
      A[k].position.set(lerp(L[0], F[0], s), 0.0 + Math.sin(Math.PI * s) * 3.0 + (k) * 0, lerp(L[1], F[1], s));
      A[k].rotation.y = lerp(L[2], 0, s);
    }
  };
  const placeB = () => {
    const e = ctx.since('grid');
    for (let k = 0; k < 4; k++) {
      const s = e < 0 ? 0 : smooth(clamp((e - 0.22 * k) / 1.2)), L = looseB[k], F = gridC[k];
      B[k].position.set(lerp(L[0], F[0], s), lerp(0.08 * k, 0, s) + Math.sin(Math.PI * s) * 3.0, lerp(L[1], F[1], s));
      B[k].rotation.y = lerp(L[2], 0, s);
    }
  };
  ctx.update(() => { placeA(); placeB(); });
  placeA(); placeB();
  // линейка 30 см, карандаш
  const rt = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#efe3bd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2f1c'; g.fillStyle = '#3a2f1c'; g.lineWidth = 3;
    for (let cm = 0; cm <= 30; cm++) { const x = 4 + cm * (w - 8) / 30, L = cm % 5 === 0 ? h * 0.5 : h * 0.28; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, L); g.stroke(); if (cm % 5 === 0) { g.font = '700 34px Inter'; g.textAlign = 'center'; g.fillText(String(cm), x, h * 0.88); } }
  }, 2048, 128);
  const ruler = kit.box(30, 0.2, 3, std('#fff', { map: rt, roughness: 0.55 })); place(ruler, -1, 0, -13.8); E.add(ruler);
  const pencil = new THREE.Group();
  const pb = kit.cyl(0.42, 0.42, 15, std('#e8b81c', { roughness: 0.4 }), { seg: 6, center: true }); pb.rotation.z = Math.PI / 2; pb.position.y = 0.42; pencil.add(pb);
  const pc = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.8, 6), std('#e3c08a')); pc.rotation.z = Math.PI / 2; pc.position.set(8.3, 0.42, 0); pc.castShadow = true; pencil.add(pc);
  const pg = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 6), std('#333')); pg.rotation.z = Math.PI / 2; pg.position.set(9.3, 0.42, 0); pencil.add(pg);
  place(pencil, 8, 0, 14.5, 0.25); E.add(pencil);
  // стороны
  const Y = 0.25;
  ctx.side('a', [[P3(rowC[0][0] - S / 2, Y, rowC[0][1] - S / 2), P3(rowC[0][0] + S / 2, Y, rowC[0][1] - S / 2)]]);
  ctx.side('q', [loop3(sqPoly(0, rowC[0][1], 4 * S, S), Y).map((p) => p.clone().setX(p.x - 0)), loop3(sqPoly(5, 5, 2 * S), Y)], { closed: true });
}

// ───────────────────────── 29. Квадрат и треугольник ─────────────────────────
function s29(ctx) {
  // 1 ед. = 2 см: треугольник со стороной 6 (12 см), квадрат 4,5 (9 см)
  const TS = 6, QS = 4.5, TH = 1.9, Y0 = 0.35;
  ctx.focus([-0.4, 0, -0.55], 9, { halfW: 6.4, halfH: 4.6 }).plane('H');
  ctx.env({ sky: ['#8c9099', '#ecdfca', '#7a6450'], sun: P3(-0.5, 0.8, 0.5), sunI: 2.6 });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('dough', 900, 0.07, { rough: 0.7 }));
  // тесто
  const dough = kit.slab(sqPoly(0, 0, 21, 15), Y0, std('#ead6a6', { roughness: 0.92 }), { bevel: 0.12, cast: true }); dough.userData.bp = 'hide'; E.add(dough);
  // формочки
  const ht = TS * Math.sqrt(3) / 2, tc = [-3.7, -1.5];
  const tri = [[tc[0], tc[1] - 2 * ht / 3], [tc[0] + TS / 2, tc[1] + ht / 3], [tc[0] - TS / 2, tc[1] + ht / 3]];
  const triIn = kit.offsetPoly(tri, -0.13), sqP = sqPoly(3.6, 1.6, QS), sqIn = kit.offsetPoly(sqP, -0.13);
  const sm = new THREE.MeshStandardMaterial({ color: '#d5dade', roughness: 0.35, metalness: 0.6, emissive: '#6a7078', emissiveIntensity: 0.35 });
  const ct = kit.slab(tri, TH, sm, { holes: [triIn], y: Y0, uv: 'raw' }); ct.userData.bp = 'fill'; R.add(ct);
  const cs = kit.slab(sqP, TH, sm, { holes: [sqIn], y: Y0, uv: 'raw' }); cs.userData.bp = 'fill'; R.add(cs);
  // печенье на пергаменте
  const sheet = kit.plane(10, 7, M('paper', { repeat: 0.3 }), { x: 9.6, y: 0.01, z: -6, receive: true }); sheet.rotation.y = 0.12; E.add(sheet);
  const cm = M('cookie_top', { repeat: 0.25, rough: 0.7 });
  const rotPoly = (pts, cx, cz, a) => pts.map(([x, z]) => [cx + (x - cx) * Math.cos(a) - (z - cz) * Math.sin(a), cz + (x - cx) * Math.sin(a) + (z - cz) * Math.cos(a)]);
  const regT = (cx, cz, a) => rotPoly([[cx, cz - 2 * ht / 3], [cx + TS / 2, cz + ht / 3], [cx - TS / 2, cz + ht / 3]], cx, cz, a);
  [[7.0, -7.3, 0.4], [11.3, -4.9, 2.2], [11.6, -8.2, 4.0]].forEach(([x, z, a]) => E.add(kit.slab(regT(x, z, a), 0.32, cm, { bevel: 0.07, y: 0.02 })));
  [[8.5, -5.2, 0.3], [9.9, -7.3, 0.8]].forEach(([x, z, a]) => E.add(kit.slab(rotPoly(sqPoly(x, z, QS - 0.4), x, z, a), 0.32, cm, { bevel: 0.07, y: 0.02 })));
  // скалка, мука, яйцо
  const rp = new THREE.Group();
  const rb = kit.cyl(1.3, 1.3, 14, M('wood_light', { repeat: [1, 2], rough: 0.45 }), { center: true, seg: 28 }); rb.rotation.z = Math.PI / 2; rb.position.y = 1.3; rp.add(rb);
  for (const s of [-1, 1]) { const hd = kit.cyl(0.55, 0.55, 5, M('wood_light', { repeat: [1, 1], rough: 0.45 }), { center: true, seg: 16 }); hd.rotation.z = Math.PI / 2; hd.position.set(s * 9.2, 1.3, 0); rp.add(hd); }
  place(rp, -3, 0, -11.2, 0.12); E.add(rp);
  const fb = kit.mesh(lathe([[0, 0], [1.8, 0], [2.6, 1.8], [2.7, 2.2], [2.5, 2.2], [2.4, 1.8], [1.7, 0.2], [0, 0.2]], 36), std('#f1ede4', { roughness: 0.3, side: THREE.DoubleSide })); place(fb, -10.5, 0, 5.2); E.add(fb);
  const flour = kit.sphere(2.35, std('#f8f6ef', { roughness: 1 })); flour.scale.y = 0.2; flour.position.set(-10.5, 2.0, 5.2); E.add(flour);
  const egg = kit.sphere(0.8, std('#f0dcc0', { roughness: 0.4 })); egg.scale.set(0.8, 1.05, 0.8); egg.position.set(-8.2, 0.82, -9.5); E.add(egg);
  const rr = kit.rng(29);
  for (let i = 0; i < 14; i++) { const d = kit.disc(0.5 + rr() * 1.5, 0.02, std('#fbfaf5', { transparent: true, opacity: 0.35, roughness: 1 }), { cast: false, seg: 18 }); d.position.set((rr() - 0.5) * 34, 0.006 + i * 0.0006, (rr() - 0.5) * 22); d.scale.z = 0.6 + rr() * 0.5; E.add(d); }
  // стороны
  const Y = Y0 + TH + 0.12;
  ctx.side('a', edges3(tri, Y));
  ctx.side('q', edges3(sqP, Y));
}

// ───────────────────────── 30. Деревья вдоль границы сада ─────────────────────────
function s30(ctx) {
  // 1 ед. = 1 м; сад 36×36
  const A = 36, h = 18, poly = sqPoly(0, 0, A);
  ctx.focus([0, 0, 0], 27, { halfW: h + 1, halfH: h + 1 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'], sun: P3(-0.5, 0.8, 0.5) });
  const R = ctx.root, E = envGroup(ctx);
  E.add(kit.ground('grass', 27 * 70, 0.3, { tint: '#9bb67c' }));
  const garden = kit.slab(poly, 0.1, M('soil', { repeat: 0.35, antiTile: true, tint: '#c9b09a' }), { cast: false }); garden.userData.bp = 'fill'; R.add(garden);
  // шнур по колышкам
  const ropeM = M('rope', { repeat: [60, 1] });
  E.add(kit.tube(loop3(poly, 0.4), 0.05, ropeM, false, { round: 0.2, seg: 500, radial: 6, cast: false }));
  const stakeM = M('wood_light', { repeat: [1, 1] }), redM = std('#d9372b');
  [[-h, h], [h, h], [h, -h], [-h, -h], [0, h], [h, 0], [0, -h], [-h, 0]].forEach(([x, z]) => {
    const s = kit.box(0.14, 1.0, 0.14, stakeM, { pos: [x, 0.1, z] }); E.add(s);
    const c = kit.box(0.16, 0.16, 0.16, redM, { pos: [x, 1.0, z] }); E.add(c);
  });
  // обстановка вне сада
  const hs = house(14, 8, 5, { wall: 'brick', roofH: 3 }); place(hs, 4, 0, -h - 12); E.add(hs);
  const way = kit.slab(sqPoly(4, -h - 4.5, 2, 9), 0.06, M('paving', { repeat: 0.5 }), { y: 0.0, cast: false }); E.add(way);
  const wb = new THREE.Group(), tr = std('#c8432b', { roughness: 0.45, metalness: 0.3 }), dk = std('#2a2d33');
  wb.add(kit.box(1.1, 0.35, 0.7, tr, { pos: [0, 0.45, 0] }), kit.box(0.95, 0.06, 0.55, M('soil', { repeat: 1 }), { pos: [0, 0.78, 0] }));
  const whl = kit.cyl(0.24, 0.24, 0.1, dk, { center: true }); whl.rotation.x = Math.PI / 2; whl.position.set(0.7, 0.24, 0); wb.add(whl);
  for (const s of [-1, 1]) { const hd = kit.box(1.0, 0.05, 0.05, dk, { pos: [-0.95, 0.45, s * 0.3] }); hd.rotation.z = 0.18; wb.add(hd); }
  wb.scale.setScalar(1.5); place(wb, -h - 3.5, 0, h - 5, 0.7); E.add(wb);
  const shv = new THREE.Group();
  shv.add(kit.cyl(0.05, 0.05, 1.7, M('wood_light', { repeat: [1, 2] }), { seg: 8, pos: [0, 0, 0] }));
  const bl = kit.box(0.35, 0.5, 0.05, metal('#9aa2ab', 0.4), { pos: [0, -0.4, 0] }); shv.add(bl);
  shv.position.set(-h - 2.2, 1.0, h - 9.0); shv.rotation.z = 0.2; E.add(shv);
  for (const [x, z, s] of [[-h - 5, -10, 1.6], [h + 4.6, 8, 1.4], [h + 5, -14, 1.7], [-h - 4, 4, 1.2]]) { const b = bush({ s, seed: x }); place(b, x, 0, z); E.add(b); }
  for (const [x, z, hh] of [[-h - 9, -22, 9], [h + 9, -20, 10], [h + 11, 12, 8]]) { const t = tree({ h: hh, kind: 'round', seed: x }); place(t, x, 0, z); E.add(t); }
  E.add(kit.treesScatter({ minX: -110, maxX: 110, minZ: -120, maxZ: -h - 26 }, 90, 8, { h: [8, 13] }));
  E.add(kit.treesScatter({ minX: -110, maxX: 110, minZ: h + 18, maxZ: 90 }, 40, 9, { h: [8, 13] }));
  // молодые яблони: от юго-западного угла, шаг 4 м
  const T0 = [-h, h], STEP = 4, trees = [];
  const dirE = [1, 0];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.userData.bp = 'hide';
    const t = tree({ h: 5.6, kind: 'apple', seed: 40 + i }); g.add(t);
    const mound = kit.disc(1.5, 0.08, M('soil', { repeat: 1 }), { cast: false }); mound.position.y = 0.1; g.add(mound);
    place(g, T0[0] + dirE[0] * STEP * i, 0.1, T0[1] + dirE[1] * STEP * i); g.scale.setScalar(0.001); R.add(g); trees.push(g);
  }
  // рулетка между первыми двумя
  const tapeT = kit.canvasTex((g, w, h2) => {
    g.fillStyle = '#f2c81c'; g.fillRect(0, 0, w, h2); g.fillStyle = '#222'; g.strokeStyle = '#222'; g.lineWidth = 3;
    for (let i = 0; i <= 40; i++) { const x = i * w / 40; g.beginPath(); g.moveTo(x, h2); g.lineTo(x, h2 * (i % 10 === 0 ? 0.35 : i % 5 === 0 ? 0.55 : 0.75)); g.stroke(); }
  }, 2048, 64);
  const tape = new THREE.Group(); tape.userData.bp = 'hide';
  const strip = kit.box(STEP, 0.05, 0.3, std('#fff', { map: tapeT, roughness: 0.5 })); strip.geometry.translate(STEP / 2, 0, 0); tape.add(strip);
  const case_ = kit.cyl(0.45, 0.45, 0.35, std('#e8a21c', { roughness: 0.4 }), { seg: 20 }); case_.position.set(-0.1, 0, 0); tape.add(case_);
  tape.position.set(T0[0], 0.12, T0[1] + 0.35); tape.scale.set(0.001, 1, 1); tape.visible = false; R.add(tape);
  // пунктир-продолжение по границе (после четвёртого дерева)
  const dash = kit.annoLine([P3(T0[0] + STEP * 3, 0.45, T0[1]), P3(h, 0.45, h), P3(h, 0.45, -h), P3(-h, 0.45, -h), P3(-h, 0.45, h)], { layers: [0], dashed: true, w: 3 }); dash.visible = false; R.add(dash);
  ctx.on('trees', () => {});
  ctx.update(() => {
    const e = ctx.since('trees');
    trees.forEach((g, i) => { const s = e < 0 ? 0.001 : Math.max(0.001, outBack(clamp((e - 0.9 * i) / 0.9))); g.scale.setScalar(s); });
    const k = e < 0 ? 0 : outCubic(clamp((e - 1.3) / 1.0));
    tape.visible = k > 0.001; tape.scale.set(Math.max(0.001, k), 1, 1);
    dash.visible = e > 3.0;
  });
  // стороны
  const Y = 0.55;
  ctx.side('a', edges3(poly, Y));
  ctx.side('s', [[P3(T0[0], Y, T0[1]), P3(T0[0] + STEP, Y, T0[1])]], { labelOff: 0.06, dim: 0.05 });
  ctx.side('q', [loop3(poly, Y)], { closed: true });
}

export const SCENES = { 21: s21, 22: s22, 23: s23, 24: s24, 25: s25, 26: s26, 27: s27, 28: s28, 29: s29, 30: s30 };
