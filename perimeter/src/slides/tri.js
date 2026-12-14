/* Задачи 1–10 (слайды 8–17): треугольник. Реалистичные сцены поверх kit. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const to3 = (pts, y = 0.06) => pts.map((p) => P3(p[0], y, p[1]));
const VERT = { normal: P3(0, 0, 1), up: P3(0, 1, 0) };

/** капуста / кочаны на грядке (InstancedMesh) */
function cabbages(x0, x1, z, n, seed) {
  const r = kit.rng(seed);
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), n);
  im.castShadow = true; im.userData.bp = 'hide';
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = 0.8 + r() * 0.4;
    m.compose(new THREE.Vector3(lerp(x0, x1, (i + 0.5) / n), 0.42, z + (r() - 0.5) * 0.12), new THREE.Quaternion(), new THREE.Vector3(s, 0.75 * s, s));
    im.setMatrixAt(i, m); c.set('#6fae4a').offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.1); im.setColorAt(i, c);
  }
  return im;
}

function wheelbarrow() {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const red = new THREE.MeshStandardMaterial({ color: '#c8432b', roughness: 0.45, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6 });
  const tray = kit.box(1.1, 0.35, 0.7, red); tray.position.set(0, 0.45, 0); tray.scale.set(1, 1, 1); g.add(tray);
  const inner = kit.box(0.95, 0.05, 0.55, M('soil', { repeat: 1 })); inner.position.set(0, 0.78, 0); g.add(inner);
  const wh = kit.cyl(0.24, 0.24, 0.1, dark, { center: true }); wh.rotation.x = Math.PI / 2; wh.position.set(0.7, 0.24, 0); g.add(wh);
  for (const s of [-1, 1]) {
    const h = kit.box(1.0, 0.05, 0.05, dark); h.position.set(-0.95, 0.45, s * 0.3); h.rotation.z = 0.18; g.add(h);
    const l = kit.box(0.05, 0.4, 0.05, dark); l.position.set(-0.4, 0, s * 0.3); g.add(l);
  }
  return g;
}
function wateringCan(col = '#3b82c4') {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.6 });
  g.add(kit.cyl(0.18, 0.2, 0.34, m));
  const sp = kit.cyl(0.03, 0.045, 0.42, m); sp.position.set(0.22, 0.12, 0); sp.rotation.z = -0.9; g.add(sp);
  const hd = kit.torus(0.13, 0.02, m, { rot: [0, 0, 0] }); hd.position.set(-0.16, 0.2, 0); g.add(hd);
  return g;
}
function gnome() {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const body = kit.cyl(0.1, 0.17, 0.32, new THREE.MeshStandardMaterial({ color: '#2f6fb5', roughness: 0.6 })); g.add(body);
  const head = kit.sphere(0.1, new THREE.MeshStandardMaterial({ color: '#f0c9a8', roughness: 0.6 })); head.position.y = 0.4; g.add(head);
  const beard = kit.sphere(0.09, new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.9 })); beard.position.set(0, 0.32, 0.05); beard.scale.set(1, 1.2, 0.8); g.add(beard);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 12), new THREE.MeshStandardMaterial({ color: '#d02b2b', roughness: 0.5 })); hat.position.y = 0.6; hat.castShadow = true; g.add(hat);
  return g;
}

// ───────────────────────── 1. Сетка для садового участка ─────────────────────────
function s1(ctx) {
  const A = [-4, 3], B = [8, 3], C = [-4, -6], tri = [A, B, C];
  ctx.focus([2, 0, -1.5], 8, { halfW: 6.1, halfH: 4.6 }).plane('H');
  ctx.env({ sky: ['#4a8ddb', '#d8e7f4', '#6d8a58'] });
  const R = ctx.root, G = ctx.f.size * 70;
  R.add(kit.ground('grass', G, 0.3));
  const soil = kit.slab(tri, 0.1, M('soil', { repeat: 0.5, antiTile: true }), { cast: false }); soil.userData.bp = 'fill'; R.add(soil);
  for (const [z, seed] of [[2.1, 1], [0.8, 2], [-0.5, 3]]) {
    const bx = -1.2, len = 5.2;
    const fr = kit.box(len + 0.2, 0.3, 0.95, M('wood_dark', { repeat: [3, 1] })); fr.position.set(bx, 0, z); fr.userData.bp = 'hide'; R.add(fr);
    const top = kit.plane(len, 0.8, M('vegbeds', { repeat: [2, 0.4] }), { x: bx, y: 0.305, z, receive: true }); top.userData.bp = 'hide'; R.add(top);
    R.add(cabbages(bx - len / 2 + 0.3, bx + len / 2 - 0.3, z, 9, seed));
  }
  // ограждение-рабица
  const path = [A, B, C, A].map((p) => P3(p[0], 0, p[1]));
  R.add(kit.fenceAlong(path, { type: 'net', height: 1.25, step: 2 }));
  // рулон сетки
  const roll = new THREE.Group(); roll.userData.bp = 'hide';
  const nt = kit.netTexture('#58a862', 5); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(5, 1);
  const rm = new THREE.MeshStandardMaterial({ map: nt, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
  const rc = kit.cyl(0.5, 0.5, 1.25, rm, { center: true, seg: 28, cast: true }); rc.rotation.x = Math.PI / 2;
  const core = kit.cyl(0.46, 0.46, 1.2, new THREE.MeshStandardMaterial({ color: '#33503a', roughness: 0.8 }), { center: true, seg: 20 }); core.rotation.x = Math.PI / 2;
  roll.add(rc, core); roll.position.set(9.4, 0.5, 4.3); R.add(roll);
  const t1 = kit.tree({ h: 5.2, kind: 'apple', seed: 4 }); t1.position.set(-8.3, 0, -3); R.add(t1);
  const t2 = kit.tree({ h: 4.6, kind: 'apple', seed: 8 }); t2.position.set(11.8, 0, -4); R.add(t2);
  const wb = wheelbarrow(); wb.position.set(3.2, 0, 5.4); wb.rotation.y = 0.5; R.add(wb);
  for (const [x, z, s] of [[-6.5, 4.5, 1.0], [10.6, 1.6, 0.8], [-7.5, -7, 1.2]]) { const b = kit.bush({ s, seed: x * 3 }); b.position.set(x, 0, z); R.add(b); }
  const rk = kit.rock({ s: 0.5 }); rk.position.set(6, 0, 6.5); R.add(rk);
  R.add(kit.treesScatter({ minX: -80, maxX: 80, minZ: -80, maxZ: 60, exclude: (x, z) => Math.hypot(x, z) < 26 }, 90, 11, { h: [6, 10] }));
  // стороны
  const y = 0.1;
  ctx.side('a', [to3([A, B], y)]); ctx.side('b', [to3([B, C], y)]); ctx.side('c', [to3([C, A], y)]);
  ctx.side('q', [to3(tri, y)], { closed: true });
  R.add(kit.rightAngleMark(P3(-4, 0.12, 3), P3(1, 0, 0), P3(0, 0, -1), 0.9));
}

// ───────────────────────── 2. Тесьма для флажков ─────────────────────────
function s2(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, W = 2.5, Hh = W * Math.sqrt(3) / 2, PITCH = 3.3;
  const ropeY = (x) => 14.6 + 1.6 * Math.pow(x / 17, 2);
  ctx.focus([0, ropeY(0) - Hh / 2 - 0.2, 0], 14, { halfW: 2.0, halfH: 1.7 });
  ctx.f.bp = { center: P3(0, ropeY(0) - Hh / 2 - 0.4, 0), halfW: 2.6, halfH: 2.1 };
  ctx.env({ sky: ['#4f93e0', '#dbeaf6', '#7aa05a'], sun: P3(-0.4, 0.7, 0.8) });
  R.add(kit.ground('grass', 14 * 70, 0.07));
  // столбики
  const wood = M('wood_light', { repeat: [1, 3] });
  for (const s of [-1, 1]) {
    const p = kit.cyl(0.5, 0.6, 17.5, wood, { seg: 16 }); p.position.set(s * 17.2, 0, 0); p.userData.bp = 'hide'; R.add(p);
    const cap = kit.sphere(0.62, wood); cap.position.set(s * 17.2, 17.6, 0); cap.userData.bp = 'hide'; R.add(cap);
  }
  // верёвка
  const rp = []; for (let i = 0; i <= 40; i++) { const x = -17 + 34 * i / 40; rp.push(P3(x, ropeY(x), -0.05)); }
  const rope = kit.tube(rp, 0.11, M('rope', { repeat: [20, 1] }), false, { smooth: true, seg: 120 }); rope.userData.bp = 'hide'; R.add(rope);
  R.add(kit.annoLine(rp, { layers: [1], w: 2.2 }));
  // флажки
  const fab = ['fabric_dots', 'fabric_ornament', 'fabric_stripes'];
  const sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, -Hh)]);
  const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }); fg.translate(0, 0, -0.03);
  const gold = new THREE.MeshStandardMaterial({ color: '#e2b13c', roughness: 0.3, metalness: 0.85 });
  const fin = [0, 3.3, -3.3, 6.6, -6.6, 9.9, -9.9, 13.2];
  const flags = fin.map((xf, i) => {
    const g = new THREE.Group();
    const f = new THREE.Mesh(fg, M(fab[i % 3], { repeat: 0.3, rough: 0.8, side: THREE.DoubleSide })); f.castShadow = true; f.receiveShadow = true; f.userData.bp = 'fill';
    g.add(f);
    const trim = kit.tube([P3(-W / 2, -0.03, 0.04), P3(W / 2, -0.03, 0.04), P3(0, -Hh, 0.04), P3(-W / 2, -0.03, 0.04)], 0.045, gold, false, { round: 0.05, seg: 90 }); trim.userData.bp = 'hide'; g.add(trim);
    g.position.set(xf, ropeY(xf) - 0.12, 0); if (i) { g.visible = false; }
    R.add(g); return { g, xf, i };
  });
  // стороны первого флажка
  const y0 = ropeY(0) - 0.12, A = P3(-W / 2, y0, 0.12), B = P3(W / 2, y0, 0.12), C = P3(0, y0 - Hh, 0.12);
  ctx.side('a', [[A, B], [B, C], [C, A]], { dim: 0.045, labelOff: 0.075 });
  const ctr = P3(0, y0 - Hh / 3, 0.12);
  ctx.side('q', [[A, B, C, A]], { closed: true, offset: 0.3, dim: 0.06, labelOff: 0.06 });
  ctx.on('flags', () => { flags.forEach((f) => { if (f.i) f.g.visible = true; }); });
  ctx.update((dt, t) => {
    const e = ctx.since('flags');
    flags.forEach((f) => {
      if (!f.i) return;
      const rank = Math.ceil(f.i / 2), sg = f.xf > 0 ? 1 : -1;
      const x0 = sg * (16.2 - 0.45 * rank);
      const k = e < 0 ? 0 : outCubic(clamp((e - 0.12 * f.i) / 1.5));
      const x = lerp(x0, f.xf, k);
      f.g.position.set(x, ropeY(x) - 0.12, 0);
      f.g.rotation.z = Math.atan(3.2 * x / 289) + (k >= 1 ? Math.sin(t * 1.4 + f.i) * 0.035 : 0);
    });
    const c = e < 0 ? 0 : smooth(clamp((e - 0.4) / 2.0));
    ctx.f.center.set(lerp(0, 1.65, c), lerp(y0 - Hh / 2, 12.6, c), 0);
    ctx.f.halfW = lerp(2.0, 12.8, c); ctx.f.halfH = lerp(1.7, 4.2, c);
  });
  R.add(kit.treesScatter({ minX: -500, maxX: 500, minZ: -600, maxZ: -140, exclude: () => false }, 70, 5, { h: [50, 90] }));
  for (const [x, z] of [[-30, -25], [26, -32], [-8, -45]]) { const b = kit.bush({ s: 9, seed: x }); b.position.set(x, 0, z); R.add(b); }
}

// ───────────────────────── 3. Канат для паруса ─────────────────────────
function s3(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, BASE = 3, SIDE = 5, HT = Math.sqrt(SIDE * SIDE - (BASE / 2) ** 2), BY = 1.45;
  ctx.focus([0, BY + HT / 2, 0], 6, { halfW: 2.3, halfH: 2.6 });
  ctx.env({ sky: ['#3f86d8', '#cfe4f4', '#4d7f95'], sun: P3(-0.6, 0.7, 0.6), fog: [60, 500] });
  const wat = kit.water({ w: 800, d: 800 }, 'water_pond', { repeat: 0.07, y: 0, speed: 0.01 }); R.add(wat);
  // корпус лодки: лофт по сечениям (заострённый нос, развал бортов, подъём носа)
  {
    const ST = 40, SM = 16, x0 = -4, x1 = 5.4, pos = [], uv = [], idx = [];
    for (let i = 0; i <= ST; i++) {
      const t = i / ST, x = x0 + (x1 - x0) * t;
      const beam = t < 0.4 ? 0.78 + 0.22 * Math.sin(t / 0.4 * Math.PI / 2) : Math.pow(Math.cos((t - 0.4) / 0.6 * Math.PI / 2), 0.75);
      const b = 1.05 * beam, top = 1.4 + 0.5 * Math.pow(t, 4), depth = (1.75 - 0.5 * t * t) * (0.55 + 0.45 * Math.min(1, beam * 1.2));
      for (let j = 0; j <= SM; j++) {
        const ph = -Math.PI / 2 + Math.PI * j / SM;
        pos.push(x, top - depth * Math.cos(ph) * (0.35 + 0.65 * Math.cos(ph)) , b * Math.sin(ph) * (1 + 0.08 * Math.cos(ph)));
        uv.push(x * 0.35, (j / SM) * 1.2);
      }
    }
    for (let i = 0; i < ST; i++) for (let j = 0; j < SM; j++) { const a = i * (SM + 1) + j, b2 = a + 1, c = a + SM + 1, d2 = c + 1; idx.push(a, c, b2, b2, c, d2); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(idx); hg.computeVertexNormals();
    const hull = new THREE.Mesh(hg, M('wood_light', { repeat: [1, 1], rough: 0.45, side: THREE.DoubleSide })); hull.castShadow = hull.receiveShadow = true; hull.userData.bp = 'hide'; R.add(hull);
    const stripe = kit.tube([...Array(ST + 1)].map((_, i) => { const t = i / ST; const x = x0 + (x1 - x0) * t; const beam = t < 0.4 ? 0.78 + 0.22 * Math.sin(t / 0.4 * Math.PI / 2) : Math.pow(Math.cos((t - 0.4) / 0.6 * Math.PI / 2), 0.75); return P3(x, 1.4 + 0.5 * Math.pow(t, 4) + 0.02, 1.05 * beam * 1.0); }), 0.05, M('wood_dark'), false, { smooth: true, seg: 80, radial: 6 }); stripe.userData.bp = 'hide'; R.add(stripe);
    const s2 = stripe.clone(); s2.scale.z = -1; R.add(s2);
    const dk = new THREE.Shape(); const pts = []; for (let i = 0; i <= ST; i++) { const t = i / ST; const beam = t < 0.4 ? 0.78 + 0.22 * Math.sin(t / 0.4 * Math.PI / 2) : Math.pow(Math.cos((t - 0.4) / 0.6 * Math.PI / 2), 0.75); pts.push([x0 + (x1 - x0) * t, 1.05 * beam * 0.97]); }
    const outline = pts.map((p) => [p[0], p[1]]).concat(pts.slice().reverse().map((p) => [p[0], -p[1]]));
    const dkm = kit.slab(outline.map((p) => [p[0], p[1]]), 0.06, M('wood_dark', { repeat: [0.4, 0.4], rough: 0.5 }), { y: 1.36 }); dkm.userData.bp = 'hide'; R.add(dkm);
  }
  
  const cabin = kit.box(1.9, 0.5, 1.2, M('wood_light', { repeat: 0.5 })); cabin.position.set(3.4, 1.42, 0); R.add(cabin);
  // мачта и гик
  const mast = kit.cyl(0.09, 0.12, HT + 2.2, M('wood_dark', { repeat: [1, 4] }), { seg: 14 }); mast.position.set(0, 1.4, -0.12); R.add(mast);
  const boom = kit.cyl(0.07, 0.07, BASE + 0.8, M('wood_dark', { repeat: [1, 3] }), { center: true, seg: 12 }); boom.rotation.z = Math.PI / 2; boom.position.set(0, BY, -0.05); R.add(boom);
  // парус
  const z = 0.0, apex = P3(0, BY + HT, z), L = P3(-BASE / 2, BY, z), Rr = P3(BASE / 2, BY, z);
  const ssh = new THREE.Shape([new THREE.Vector2(-BASE / 2, 0), new THREE.Vector2(BASE / 2, 0), new THREE.Vector2(0, HT)]);
  const sg = new THREE.ExtrudeGeometry(ssh, { depth: 0.04, bevelEnabled: false }); sg.translate(0, BY, -0.02);
  const sail = new THREE.Mesh(sg, M('sailcloth', { repeat: 0.25, rough: 0.85, side: THREE.DoubleSide })); sail.castShadow = sail.receiveShadow = true; sail.userData.bp = 'fill'; R.add(sail);
  const rope = kit.tube([L, apex, Rr, L].map((p) => p.clone().setZ(0.05)), 0.055, M('rope', { repeat: [10, 1] }), false, { round: 0.12, seg: 160 }); rope.userData.bp = 'hide'; R.add(rope);
  R.add(kit.annoLine([L, apex, Rr, L], { layers: [1], w: 2.4 }));
  // бухта каната + ценник (событие price)
  const coil = new THREE.Group(); coil.userData.bp = 'hide';
  for (let i = 0; i < 4; i++) { const t = kit.torus(0.38, 0.065, M('rope', { repeat: [4, 1] }), { rot: [Math.PI / 2, 0, 0], tseg: 8, seg: 28 }); t.position.y = 0.07 + i * 0.12; coil.add(t); }
  coil.position.set(-2.2, 1.42, 0.3); R.add(coil);
  const tag = kit.priceTag('1 м — 450 тг', { s: 0.8 }); tag.position.set(-2.25, 1.48, 0.8); tag.rotation.y = 0.15; tag.scale.setScalar(0.001); R.add(tag);
  ctx.on('price', () => {});
  ctx.update(() => { const e = ctx.since('price'); tag.scale.setScalar(e < 0 ? 0.001 : Math.max(0.001, 1 + Math.sin(clamp(e / 0.6) * Math.PI) * 0.25) * outCubic(clamp(e / 0.5))); });
  // берег: полоса песка и травы под дальними деревьями
  const sand = kit.box(900, 0.5, 14, M('sand', { repeat: [60, 1], antiTile: true }), { receive: true }); sand.position.set(0, 0, -74); sand.userData.bp = 'hide'; R.add(sand);
  const gr = kit.box(900, 0.6, 60, M('grass', { repeat: [60, 4], antiTile: true }), { receive: true }); gr.position.set(0, 0, -111); gr.userData.bp = 'hide'; R.add(gr);
  R.add(kit.treesScatter({ minX: -200, maxX: 200, minZ: -120, maxZ: -86 }, 90, 21, { h: [8, 14] }).translateY(0.5));
  // стороны
  const y = 0.0, zz = 0.1;
  ctx.side('a', [[L, Rr].map((p) => p.clone().setZ(zz))]);
  ctx.side('b', [[L, apex], [apex, Rr]].map((s) => s.map((p) => p.clone().setZ(zz))));
  ctx.side('q', [[L, apex, Rr, L].map((p) => p.clone().setZ(zz))], { closed: true });
}

// ───────────────────────── 4. Треугольная клумба ─────────────────────────
function s4(ctx) {
  const xa = (49 - 64 + 81) / 18, ht = Math.sqrt(49 - xa * xa);
  let pts = [[-4.5, 2.6], [4.5, 2.6], [-4.5 + xa, 2.6 - ht]];
  const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cz = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
  pts = pts.map((p) => [p[0] - cx, p[1] - cz]);
  const [BL, BR, AP] = pts;
  { const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]); ctx.focus([(Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2], 7, { halfW: 4.6, halfH: 3.4 }).plane('H'); }
  ctx.env({ sky: ['#5a97e0', '#e2ecf4', '#7a9a5a'], sun: P3(-0.5, 0.8, 0.5) });
  const R = ctx.root; R.add(kit.ground('grass', 7 * 70, 0.35));
  // дорожка из плитки (юг)
  const path = kit.slab([[-14, 5.6], [14, 5.6], [14, 8.4], [-14, 8.4]], 0.06, M('paving', { repeat: 0.4, antiTile: true })); path.userData.bp = 'hide'; R.add(path);
  const bed = kit.slab(pts, 0.14, M('flowers', { repeat: 0.45, antiTile: true }), { uv: 'world' }); bed.userData.bp = 'fill'; R.add(bed);
  // бордюр из камней
  const stoneG = new THREE.DodecahedronGeometry(0.26, 0);
  const edges = [[BL, BR], [BR, AP], [AP, BL]]; const rr = kit.rng(5); let cnt = 0;
  const stones = []; edges.forEach(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.42); for (let i = 0; i < n; i++) stones.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); });
  const im = new THREE.InstancedMesh(stoneG, new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9, flatShading: true }), stones.length); im.castShadow = im.receiveShadow = true; im.userData.bp = 'hide';
  const m = new THREE.Matrix4(), col = new THREE.Color();
  stones.forEach((s, i) => { const k = 0.85 + rr() * 0.35; m.compose(P3(s[0], 0.12, s[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 3, rr() * 3, rr() * 3)), P3(k, k * 0.8, k)); im.setMatrixAt(i, m); col.set('#b9b4aa').offsetHSL(0, 0, (rr() - 0.5) * 0.12); im.setColorAt(i, col); });
  R.add(im);
  const can = wateringCan(); can.position.set(5.4, 0, 3.4); can.rotation.y = -0.6; R.add(can);
  const gn = gnome(); gn.position.set(-4.7, 0, 1.2); gn.rotation.y = 0.8; gn.scale.setScalar(1.6); R.add(gn);
  const t = kit.tree({ h: 6, kind: 'round', seed: 14 }); t.position.set(7.6, 0, -2.4); R.add(t);
  const t2 = kit.tree({ h: 5, kind: 'round', seed: 3 }); t2.position.set(-8, 0, -4.4); R.add(t2);
  for (const [x, z, s] of [[-6.2, -1.6, 0.9], [6.6, 3.3, 0.8], [3.8, -4.8, 1.0]]) { const b = kit.bush({ s, seed: z * 7 }); b.position.set(x, 0, z); R.add(b); }
  R.add(kit.treesScatter({ minX: -70, maxX: 70, minZ: -70, maxZ: 40, exclude: (x, z) => Math.hypot(x, z) < 20 }, 70, 6, { h: [6, 9] }));
  const y = 0.2, L = (a, b) => [P3(a[0], y, a[1]), P3(b[0], y, b[1])];
  ctx.side('p', [to3([BL, BR, AP, BL].map((p) => p), y)], { closed: true, anchors: [P3(0, y, AP[1] - 1.5)] });
  ctx.side('a', [L(BL, AP)]); ctx.side('b', [L(BL, BR)]);
  ctx.side('q', [L(BR, AP)]);
}

// ───────────────────────── 5. Пробежка по краю парка ─────────────────────────
function s5(ctx) {
  const A = [-13.33, 10], B = [26.67, 10], C = [-13.33, -20], tri = [A, B, C];
  ctx.focus([6.67, 0, -5], 26, { halfW: 20, halfH: 15 }).plane('H');
  ctx.env({ sky: ['#4d8fdc', '#d9e8f3', '#6f8d57'], sun: P3(-0.5, 0.75, 0.5) });
  const R = ctx.root; R.add(kit.ground('grass', 26 * 70, 0.08));
  const park = kit.slab(tri, 0.05, M('grass', { repeat: 0.12, antiTile: true }), { cast: false, y: 0.01 }); park.userData.bp = 'fill'; R.add(park);
  const outer = kit.offsetPoly(tri, 0.9), inner = kit.offsetPoly(tri, -0.9);
  const track = kit.slab(outer, 0.08, M('track', { repeat: 0.9 }), { holes: [inner], cast: false, y: 0.02 }); track.userData.bp = 'hide'; R.add(track);
  // парк: аллеи, пруд, рощи (деревья крупнее масштаба — для читаемости сверху), скамейки
  const shrink = kit.offsetPoly(tri, -2.6);
  const segs = [[[-11.2, 8.2], [4, 0]], [[4, 0], [21, 7.6]], [[4, 0], [-9.5, -9]]];
  const strip = (a, b, w) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2; return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; };
  segs.forEach(([a, b]) => { const p = kit.slab(strip(a, b, 1.0), 0.04, M('paving', { repeat: 0.9 }), { cast: false, y: 0.03 }); p.userData.bp = 'hide'; R.add(p); });
  const dSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1]; const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f); };
  const pond = kit.water({ r: 1 }, 'water_pond', { repeat: 0.3, x: 11, z: 0.2, y: 0.06 }); pond.scale.set(3.6, 1, 2.3); pond.userData.bp = 'hide'; R.add(pond);
  const shore = kit.ring(1, 1.12, 0.1, M('#c9bda2', { rough: 1 })); shore.scale.set(3.6, 1, 2.3); shore.position.set(11, 0.02, 0.2); shore.userData.bp = 'hide'; R.add(shore);
  R.add(kit.treesScatter({ minX: -14, maxX: 27, minZ: -21, maxZ: 11, exclude: (x, z) => !kit.pointInPoly([x, z], shrink) || ((x - 11) / 4.6) ** 2 + ((z - 0.2) / 3.2) ** 2 < 1 || segs.some(([a, b]) => dSeg(x, z, a, b) < 2.0) }, 46, 3, { h: [1.7, 3.0] }));
  for (const [x, z, yaw] of [[-4.5, 4.3, 0.55], [12.5, 6.6, 0.2], [-8.8, -2.6, 2.4], [-1.2, -3.9, -0.5]]) { const b = kit.bench(1.1, { s: 0.5 }); b.position.set(x, 0.05, z); b.rotation.y = yaw; b.scale.setScalar(1.8); R.add(b); }
  for (const [x, z] of [[2.0, 1.8], [18, 4.6]]) { const l = kit.lamp(2.2); l.position.set(x, 0.05, z); R.add(l); }
  R.add(kit.treesScatter({ minX: -90, maxX: 100, minZ: -100, maxZ: 60, exclude: (x, z) => Math.hypot(x - 6, z + 4) < 38 }, 160, 9, { h: [1.5, 2.6] }));
  // бегун
  const runner = kit.person('#ff5a4d', { s: 1.9 });
  const loop = [A, B, C].map((p) => P3(p[0] + 0.0, 0.06, p[1]));
  const mv = kit.moveAlong(runner, loop, { closed: true, trail: '#FFB020', stride: 60 });
  R.add(mv.group);
  const beacon = kit.sphere(0.35, new THREE.MeshBasicMaterial({ color: '#ffd24a', toneMapped: false }), { cast: false }); beacon.position.y = 4.6; runner.add(beacon);
  runner.position.set(A[0] + 0.3, 0.06, A[1] - 0.2);
  const DUR = 6;
  ctx.update(() => { const e = ctx.since('laps'); mv.set(e < 0 ? 0 : clamp(e / DUR)); if (e < 0) { runner.position.set(A[0], 0.06, A[1]); } });
  R.add(kit.rightAngleMark(P3(A[0], 0.1, A[1]), P3(1, 0, 0), P3(0, 0, -1), 1.8));
  const y = 0.2;
  ctx.side('a', [[P3(A[0], y, A[1]), P3(C[0], y, C[1])]]);
  ctx.side('b', [[P3(A[0], y, A[1]), P3(B[0], y, B[1])]]);
  ctx.side('q', [[P3(B[0], y, B[1]), P3(C[0], y, C[1])]]);
}

// ───────────────────────── 6. Гирлянда на фронтоне ─────────────────────────
function s6(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, ZF = 3.5, Z = ZF + 0.08;
  ctx.focus([0, 4.5, ZF], 5.5, { halfW: 4.1, halfH: 1.8 });
  ctx.env({ sky: ['#4a8ddb', '#dce9f3', '#718f58'], sun: P3(-0.55, 0.65, 0.75) });
  R.add(kit.ground('grass', 5.5 * 70, 0.3));
  // дом
  const wall = kit.box(8, 3, 7, M('brick', { repeat: [4, 1.5] })); wall.position.z = 0; wall.userData.bp = 'hide'; R.add(wall);
  const fsh = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(0, 3)]);
  const fg = new THREE.ExtrudeGeometry(fsh, { depth: 0.12, bevelEnabled: false }); fg.translate(0, 3, 3.4);
  const pa = fg.attributes.position, pn = fg.attributes.normal, pu = fg.attributes.uv; for (let i = 0; i < pa.count; i++) pu.setXY(i, pa.getX(i), pa.getY(i));
  const front = new THREE.Mesh(fg, M('fence_wood', { repeat: [0.4, 0.4], rough: 0.8 })); front.castShadow = front.receiveShadow = true; front.userData.bp = 'fill'; R.add(front);
  const sl = Math.hypot(4, 3) + 0.5, ang = Math.atan2(3, 4);
  const roofM = M('roof', { repeat: [0.5, 0.5], rough: 0.8 });
  for (const s of [-1, 1]) {
    const r = kit.box(sl, 0.16, 8.2, roofM, { center: true }); r.rotation.z = -s * ang; r.position.set(s * (2 + 0.15), 3 + 1.5 + 0.1, 0.2 + 0); r.userData.bp = 'hide'; R.add(r);
    r.geometry.rotateY(0); r.rotation.order = 'ZYX';
  }
  // окно, дверь
  const frame = kit.box(1.6, 1.4, 0.12, M('#f1ece2', { rough: 0.6 })); frame.position.set(-2, 0.9, ZF); frame.userData.bp = 'hide'; R.add(frame);
  const glass = kit.box(1.35, 1.15, 0.05, new THREE.MeshStandardMaterial({ color: '#7fb4d6', roughness: 0.05, metalness: 0.6 })); glass.position.set(-2, 1.02, ZF + 0.07); glass.userData.bp = 'hide'; R.add(glass);
  const door = kit.box(1.1, 2.1, 0.12, M('wood_dark', { repeat: [1, 1] })); door.position.set(1.8, 0, ZF); door.userData.bp = 'hide'; R.add(door);
  for (const [x, s] of [[-3.8, 1.1], [3.7, 0.9], [-0.2, 0.7]]) { const b = kit.bush({ s, seed: x * 5 }); b.position.set(x, 0, ZF + 1.0); R.add(b); }
  const t = kit.tree({ h: 7, kind: 'round', seed: 7 }); t.position.set(-9, 0, 2); R.add(t);
  const t2 = kit.tree({ h: 6, kind: 'pine', seed: 7 }); t2.position.set(10, 0, -1); R.add(t2);
  R.add(kit.treesScatter({ minX: -80, maxX: 80, minZ: -90, maxZ: -20 }, 70, 4, { h: [6, 11] }));
  // гирлянда: лампочки по контуру
  const A = P3(-4, 3, Z), B = P3(4, 3, Z), Cc = P3(0, 6, Z);
  const loop = [A, B, Cc, A];
  const wire = kit.tube(loop.map((p) => p.clone().setZ(Z - 0.02)), 0.02, new THREE.MeshStandardMaterial({ color: '#1d3a22', roughness: 0.7 }), false, { round: 0.1, seg: 100 }); wire.userData.bp = 'hide'; R.add(wire);
  const per = 8 + 5 + 5, N = 54;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N); bulbs.userData.bp = 'hide';
  const bp = []; const m = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    let d = (i / N) * per, p;
    if (d < 5) p = A.clone().lerp(Cc, d / 5); else if (d < 10) p = Cc.clone().lerp(B, (d - 5) / 5); else p = B.clone().lerp(A, (d - 10) / 8);
    p.y -= 0.1; bp.push(p); m.makeTranslation(p.x, p.y, p.z + 0.02); bulbs.setMatrixAt(i, m);
  }
  R.add(bulbs);
  const cols = ['#ffd45a', '#ff7a7a', '#7fe0ff', '#9dff8a'].map((c) => new THREE.Color(c)), off = new THREE.Color('#2b2f2b'), tmp = new THREE.Color();
  let t0 = -1;
  ctx.update((dt, t) => {
    if (t0 < 0 && ctx.problem && ctx.sides.isRevealed('q')) t0 = t;
    for (let i = 0; i < N; i++) {
      const on = t0 >= 0 && t - t0 > 0.9 + i * 0.03;
      tmp.copy(on ? cols[i % 4] : off); if (on) tmp.multiplyScalar(1.6 + 0.4 * Math.sin(t * 3 + i)); bulbs.setColorAt(i, tmp);
    }
    bulbs.instanceColor.needsUpdate = true;
  });
  const y = 0;
  ctx.side('a', [[A, B]]);
  ctx.side('r', [[Cc, P3(0, 3, Z)]]);
  ctx.side('q', [[A, Cc], [Cc, B]], { });
  R.add(kit.rightAngleMark(P3(0, 3, Z), P3(1, 0, 0), P3(0, 1, 0), 0.45));
}

// ───────────────────────── 7. Стороны 3 : 4 : 5 ─────────────────────────
function s7(ctx) {
  // 1 ед. = 2,5 см: звено = 2 ед. (5 см)
  let pts = [[0, 0], [8, 0], [0, -6]];
  const cx = 8 / 3, cz = -2; pts = pts.map((p) => [p[0] - cx, p[1] - cz]);
  const [A, B, C] = pts;
  ctx.focus([0, 0, 0], 6.4, { halfW: 4.2, halfH: 3.2 }).plane('H'); ctx.f.center.set(0, 0, -0.0);
  ctx.env({ sky: ['#5a97e0', '#ecdcb8', '#b99a62'], sun: P3(-0.6, 0.6, 0.5), fog: [70, 330] });
  const R = ctx.root; R.add(kit.ground('sand', 6.4 * 70, 0.3));
  const path = [A, B, C, A].map((p) => P3(p[0], 0.2, p[1]));
  const rope = kit.tube(path, 0.13, M('rope', { repeat: [12, 1], rough: 0.9 }), false, { round: 0.25, seg: 200 }); rope.userData.bp = 'hide'; R.add(rope);
  R.add(kit.annoLine(path.map((p) => p.clone().setY(0.5)), { layers: [1], w: 2.4 }));
  const per = 24; const knots = [];
  const seg = (d) => { // точка на периметре
    d = ((d % per) + per) % per; const L = [[A, B, 8], [B, C, 10], [C, A, 6]]; let a = d;
    for (const [p, q, l] of L) { if (a <= l + 1e-6) { const f = a / l; return P3(lerp(p[0], q[0], f), 0.22, lerp(p[1], q[1], f)); } a -= l; }
  };
  const kmats = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: '#c8b07a', roughness: 0.9 }));
  const kcols = ['#FFB020', '#29C5F6', '#FF4FA0'].map((c) => new THREE.Color(c));
  const dcol = new THREE.Color('#c8b07a');
  for (let i = 0; i < 12; i++) {
    const k = kit.sphere(0.24, kmats[i < 4 ? 0 : i < 8 ? 1 : 2] && new THREE.MeshStandardMaterial({ color: '#c8b07a', roughness: 0.9 }), { seg: 12 }); k.position.copy(seg(i * 2)); k.position.y = 0.24; k.userData.bp = 'hide'; R.add(k);
    k.userData.part = i < 4 ? 1 : i < 9 ? 2 : 0; // участок: AB (0..8), BC (8..18), CA (18..24)
    knots.push(k);
  }
  // колышки в вершинах
  for (const p of [A, B, C]) {
    const pk = kit.cyl(0.07, 0.3, 2.2, M('wood_light', { repeat: [1, 2] }), { seg: 8 }); pk.position.set(p[0], -0.3, p[1]); pk.userData.bp = 'hide'; R.add(pk);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), M('wood_light')); tip.position.set(p[0], 2.1, p[1]); tip.castShadow = true;
  }
  // пирамидка и кисть
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.2, 4, 1), new THREE.MeshStandardMaterial({ color: '#d8bd86', roughness: 0.95, flatShading: true })); pyr.rotation.y = Math.PI / 4; pyr.position.set(-6.8, 1.1, -3.2); pyr.castShadow = pyr.receiveShadow = true; pyr.userData.bp = 'hide'; R.add(pyr);
  const brush = new THREE.Group(); brush.userData.bp = 'hide';
  const hd = kit.cyl(0.1, 0.12, 2.4, M('wood_light', { repeat: [1, 2] }), { center: true }); hd.rotation.z = Math.PI / 2; brush.add(hd);
  const br = kit.cyl(0.2, 0.12, 0.7, new THREE.MeshStandardMaterial({ color: '#e0b25a', roughness: 0.9 }), { center: true }); br.rotation.z = Math.PI / 2; br.position.x = 1.5; brush.add(br);
  brush.position.set(5.8, 0.15, 3.6); brush.rotation.y = 0.5; R.add(brush);
  const sc = kit.rock({ s: 0.35, seed: 4 }); sc.position.set(6.8, 0, -3.6); R.add(sc);
  // стороны
  const y = 0.45; const q3 = (a, b) => [P3(a[0], y, a[1]), P3(b[0], y, b[1])];
  ctx.side('x3', [q3(C, A)]); ctx.side('x4', [q3(A, B)]); ctx.side('x5', [q3(B, C)]);
  ctx.side('p', [to3([A, B, C, A], y)], { closed: true });
  // звено между узлами 1 и 2 на катете 4x
  ctx.side('q', [[seg(2).setY(y), seg(4).setY(y)]], { labelOff: 0.14 });
  ctx.on('ratio', () => {});
  ctx.update((dt, t) => {
    const e = ctx.since('ratio');
    knots.forEach((k, i) => {
      const part = i < 4 ? 0 : i < 9 ? 1 : 2; // узел 8 — вершина B (часть AB), 18 — C
      const idx = i * 2; const pp = idx <= 8 ? 0 : idx <= 18 ? 1 : 2;
      const w = e < 0 ? 0 : clamp((e - i * 0.07) / 0.5);
      const c = [kcols[1], kcols[2], kcols[0]][pp];
      k.material.color.copy(dcol).lerp(c, w); k.material.emissive.copy(c).multiplyScalar(w * 0.5);
      k.scale.setScalar(1 + Math.sin(w * Math.PI) * 0.6);
    });
  });
}

// ───────────────────────── 8. Знак «Уступите дорогу» ─────────────────────────
function s8(ctx) {
  ctx.plane(VERT);
  const R = ctx.root, S = 9, HT = S * Math.sqrt(3) / 2, TOP = 28.6, BOT = TOP - HT, Z = 0.5;
  ctx.focus([0, TOP - HT / 2, 0], 7, { halfW: 4.6, halfH: 4.1 });
  ctx.env({ sky: ['#4a88d6', '#d9e7f1', '#7c8a78'], sun: P3(-0.6, 0.6, 0.7), fog: [90, 700] });
  const G = 7 * 70;
  R.add(kit.ground('asphalt', G, 0.04, { z: 0 }));
  // тротуар и бордюр
  const walk = kit.slab([[-400, -400], [400, -400], [400, -2], [-400, -2]], 1.4, M('paving', { repeat: 0.07, antiTile: true })); walk.userData.bp = 'hide'; R.add(walk);
  const kerb = kit.box(800, 1.5, 2.2, M('#b9b6ae', { rough: 0.9 })); kerb.position.set(0, 0, -1); kerb.userData.bp = 'hide'; R.add(kerb);
  // разметка: стоп-линия + «зубцы»
  const mark = kit.canvasTex((g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#f1f1ec';
    g.fillRect(0, h * 0.08, w, h * 0.12);
    const n = 14, tw = w / n; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(i * tw + tw * 0.08, h * 0.38); g.lineTo(i * tw + tw * 0.92, h * 0.38); g.lineTo(i * tw + tw / 2, h * 0.86); g.closePath(); g.fill(); }
  }, 2048, 512);
  const mp = kit.plane(110, 27.5, new THREE.MeshStandardMaterial({ map: mark, transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { y: 0.06, z: 24 }); mp.userData.bp = 'hide'; mp.receiveShadow = true; R.add(mp);
  // стойка
  const post = kit.cyl(0.42, 0.42, TOP - HT * 0.4, new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.4, metalness: 0.85 }), { seg: 16 }); post.position.set(0, 1.4, -0.6); post.userData.bp = 'hide'; R.add(post);
  // знак: рамка (толщина) + лицо (canvas) + тыльная сторона
  const tri = [new THREE.Vector2(-S / 2, TOP), new THREE.Vector2(S / 2, TOP), new THREE.Vector2(0, BOT)];
  const face = kit.canvasTex((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const tp = [[0, 0], [w, 0], [w / 2, h]];
    const path = (k) => { const cx = w / 2, cy = h / 3; g.beginPath(); tp.forEach((p, i) => { const x = cx + (p[0] - cx) * k, y = cy + (p[1] - cy) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
    g.lineJoin = 'round'; g.fillStyle = '#ffffff'; path(1); g.fill();
    g.lineWidth = w * 0.11; g.strokeStyle = '#d4202a'; g.lineJoin = 'round'; path(0.93); g.stroke();
  }, 1024, 887);
  const sg = new THREE.ShapeGeometry(new THREE.Shape(tri));
  const uv = sg.attributes.uv, pos = sg.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + S / 2) / S, (pos.getY(i) - BOT) / HT);
  const front = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: face, roughness: 0.35, metalness: 0.2, transparent: true, alphaTest: 0.1 }));
  front.position.z = Z + 0.03; front.castShadow = true; front.userData.bp = 'fill'; R.add(front);
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(tri), { depth: Z * 2, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#9aa1a8', roughness: 0.4, metalness: 0.85 }));
  rim.geometry.translate(0, 0, -Z); rim.castShadow = rim.receiveShadow = true; rim.userData.bp = 'hide'; R.add(rim);
  const outl = [P3(-S / 2, TOP, Z + 0.05), P3(S / 2, TOP, Z + 0.05), P3(0, BOT, Z + 0.05), P3(-S / 2, TOP, Z + 0.05)];
  R.add(kit.annoLine(outl, { layers: [1], w: 2.4 }));
  const cr = kit.car('#c9302c', { s: 10 }); cr.position.set(-62, 0, 46); cr.rotation.y = -Math.PI / 2 + 0.2; R.add(cr);
  for (const [x, z, h, c] of [[-110, -120, 140, 0], [-30, -140, 110, 1], [70, -130, 170, 2]]) { const b = kit.box(70, h, 60, M('facade', { repeat: [3, h / 50], tint: ['#f0e6d0', '#e6d8c0', '#d8e2ea'][c] })); b.position.set(x, 0, z); b.userData.bp = 'hide'; R.add(b); }
  const t = kit.tree({ h: 80, kind: 'round', seed: 5 }); t.position.set(48, 0, -30); R.add(t);
  const lp = kit.lamp(70); lp.position.set(-46, 0, -5); R.add(lp);
  const cx = P3(0, TOP - HT / 3, Z + 0.1);
  const A = P3(-S / 2, TOP, Z + 0.1), B = P3(S / 2, TOP, Z + 0.1), C = P3(0, BOT, Z + 0.1);
  ctx.side('p', [[A, B, C, A]], { closed: true, anchors: [P3(0, TOP + 2.8, Z)] });
  ctx.side('q', [[A, B], [B, C], [C, A]]);
}

// ───────────────────────── 9. Два участка фермера ─────────────────────────
function s9(ctx) {
  const ox = 22, oz = -10;
  const T = [[0, 0], [21, 0], [0, -20]].map((p) => [p[0] - ox, p[1] - oz]);
  const Q = [[27, 0], [44, 0], [44, -17], [27, -17]].map((p) => [p[0] - ox, p[1] - oz]);
  ctx.focus([0, 0, 0], 26, { halfW: 22.5, halfH: 10.4 }).plane('H');
  ctx.env({ sky: ['#5a97e0', '#e3ecf2', '#8a9a5a'], sun: P3(-0.5, 0.75, 0.55) });
  const R = ctx.root; R.add(kit.ground('grass', 26 * 70, 0.12));
  const f1 = kit.slab(T, 0.12, M('vegbeds', { repeat: 0.18, antiTile: true }), { cast: false }); f1.userData.bp = 'fill'; R.add(f1);
  const f2 = kit.slab(Q, 0.12, M('hay', { repeat: 0.2, antiTile: true, tint: '#f1dc8a' }), { cast: false }); f2.userData.bp = 'fill'; R.add(f2);
  const pl = (pts) => pts.concat([pts[0]]).map((p) => P3(p[0], 0, p[1]));
  R.add(kit.fenceAlong(pl(T), { type: 'rail', height: 1.1, step: 2.5 }));
  R.add(kit.fenceAlong(pl(Q), { type: 'rail', height: 1.1, step: 2.5 }));
  // стога сена
  for (const [x, z] of [[-3, -2.5], [-5.5, 5.5]]) {
    const hs = new THREE.Group(); hs.userData.bp = 'hide';
    hs.add(kit.cyl(1.1, 1.1, 1.4, M('hay', { repeat: [3, 1] }), { seg: 20 })); const d = kit.sphere(1.1, M('hay', { repeat: [2, 1] })); d.scale.y = 0.7; d.position.y = 1.4; hs.add(d);
    hs.position.set(x + (x < 0 ? 0 : 0), 0, z); R.add(hs);
  }
  // амбар
  const bn = new THREE.Group(); bn.userData.bp = 'hide';
  bn.add(kit.box(10, 5, 7, new THREE.MeshStandardMaterial({ color: '#a8321f', roughness: 0.8 })));
  const rs = new THREE.Shape([new THREE.Vector2(-3.8, 0), new THREE.Vector2(3.8, 0), new THREE.Vector2(0, 2.8)]);
  const rg = new THREE.ExtrudeGeometry(rs, { depth: 10.4, bevelEnabled: false }); rg.translate(0, 5, -5.2); rg.rotateY(Math.PI / 2);
  const rf = new THREE.Mesh(rg, M('roof', { repeat: 0.3 })); rf.castShadow = true; bn.add(rf);
  bn.position.set(2, 0, -24); R.add(bn);
  for (const [x, z, h] of [[-26, -8, 7], [34, 6, 8], [-24, 10, 6]]) { const t = kit.tree({ h, kind: 'round', seed: x }); t.position.set(x, 0, z); R.add(t); }
  R.add(kit.treesScatter({ minX: -150, maxX: 150, minZ: -150, maxZ: 60, exclude: (x, z) => Math.abs(x) < 45 && z > -30 && z < 14 }, 120, 12, { h: [7, 11] }));
  const y = 0.2, P = (a, b) => [P3(a[0], y, a[1]), P3(b[0], y, b[1])];
  ctx.side('t1', [P(T[2], T[0])]); ctx.side('t2', [P(T[0], T[1])]); ctx.side('t3', [P(T[1], T[2])]);
  ctx.side('s1', Q.map((p, i) => P(p, Q[(i + 1) % 4])));
  ctx.side('q', [to3(T, y), to3(Q, y)], { closed: true });
  R.add(kit.rightAngleMark(P3(T[0][0], 0.1, T[0][1]), P3(1, 0, 0), P3(0, 0, -1), 1.3));
}

// ───────────────────────── 10. Треугольники из проволоки ─────────────────────────
function s10(ctx) {
  // 1 ед. = 5 см; камера у торца линейки: треугольники крупно на переднем плане, линейка 1 м уходит вдаль
  ctx.focus([6.6, 0, -0.6], 12, { halfW: 5.2, halfH: 4.2 }).plane('H');
  ctx.view({ endPolar: 72, turn: 90 });
  ctx.f.bp = { center: P3(8.5, 0, -0.9), halfW: 2.6, halfH: 2.3 };
  ctx.env({ sky: ['#6a7a90', '#b8bfc9', '#4a4036'], sun: P3(-0.5, 0.85, 0.4), fog: [90, 330], sunI: 2.4, envI: 0.7 });
  const R = ctx.root;
  const wood = M('wood_light', { repeat: [0.06, 0.12], rough: 0.7 });
  const top = kit.box(90, 1.6, 36, wood); top.position.y = -1.6; top.userData.bp = 'hide'; R.add(top);
  for (const s of [-1, 1]) { const l = kit.box(2.4, 40, 30, M('wood_dark', { repeat: 0.1 })); l.position.set(s * 40, -41.6, 0); l.userData.bp = 'hide'; R.add(l); }
  const rt = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f2e4b8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2f1c'; g.fillStyle = '#3a2f1c'; g.lineWidth = 3;
    for (let cm = 0; cm <= 100; cm++) { const x = 4 + cm * (w - 8) / 100, L = cm % 10 === 0 ? h * 0.5 : cm % 5 === 0 ? h * 0.36 : h * 0.22; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, L); g.stroke(); if (cm % 10 === 0) { g.font = '700 30px Inter'; g.textAlign = 'center'; g.fillText(String(cm), x, h * 0.85); } }
  }, 4096, 160);
  const ruler = kit.box(20.4, 0.12, 1.5, new THREE.MeshStandardMaterial({ map: rt, roughness: 0.6 }), { receive: true }); ruler.position.set(0, 0, 3.4); ruler.userData.bp = 'hide'; R.add(ruler);
  const cu = new THREE.MeshStandardMaterial({ color: '#c9743f', roughness: 0.28, metalness: 0.95 });
  const wy = 0.32;
  const wire = kit.tube([P3(-10, wy, 1.9), P3(10, wy, 1.9)], 0.13, cu, false, { seg: 40, radial: 12 }); wire.userData.bp = 'hide'; R.add(wire);
  R.add(kit.annoLine([P3(-10, 0.5, 1.9), P3(10, 0.5, 1.9)], { layers: [1], w: 3.4 }));
  const s = 1.2, h = s * Math.sqrt(3) / 2;
  const tri = (cx, cz, rot) => [[-s / 2, h / 3], [s / 2, h / 3], [0, -2 * h / 3], [-s / 2, h / 3]].map((p) => { const c = Math.cos(rot), sn = Math.sin(rot); return P3(cx + p[0] * c - p[1] * sn, wy, cz + p[0] * sn + p[1] * c); });
  const T1 = tri(7.2, -1.7, 0.25);
  const t1m = kit.tube(T1, 0.1, cu, false, { round: 0.08, seg: 90, radial: 10 }); t1m.userData.bp = 'hide'; R.add(t1m);
  R.add(kit.annoLine(T1.map((p) => p.clone().setY(0.5)), { layers: [1], w: 2.6 }));
  const T2a = tri(9.6, -1.5, -0.2), up = P3(0.2, 0.9, 0.35);
  const t2a = kit.tube([T2a[0], T2a[1], T2a[2].clone().add(up)], 0.1, cu, false, { round: 0.06, seg: 60, radial: 10 }); t2a.userData.bp = 'hide'; R.add(t2a);
  const t2b = kit.tube([T2a[1].clone(), T2a[2].clone().add(up), T2a[2].clone().add(P3(0.7, 1.3, 0.8))], 0.1, cu, false, { round: 0.06, seg: 20, radial: 10 }); t2b.userData.bp = 'hide'; R.add(t2b);
  R.add(kit.annoLine([T2a[0], T2a[1], T2a[2]].map((p) => p.clone().setY(0.5)), { layers: [1], w: 2.6 }));
  const pl = new THREE.Group(); pl.userData.bp = 'hide';
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa2ab', roughness: 0.3, metalness: 0.95 }), red = new THREE.MeshStandardMaterial({ color: '#d1352b', roughness: 0.6 });
  for (const sg of [-1, 1]) {
    const jaw = kit.box(0.28, 0.2, 1.9, steel); jaw.position.set(sg * 0.2, 0.2, 0); jaw.rotation.y = -sg * 0.12; pl.add(jaw);
    const hd = kit.box(0.5, 0.35, 3.8, red); hd.position.set(sg * 0.8, 0.2, 2.9); hd.rotation.y = sg * 0.22; pl.add(hd);
  }
  const piv = kit.cyl(0.3, 0.3, 0.5, steel, { seg: 12 }); piv.position.set(0, 0.1, 1.1); pl.add(piv);
  pl.position.set(10.8, 0, -3.4); pl.rotation.y = 2.2; R.add(pl);
  const sp = kit.cyl(1.4, 1.4, 0.8, new THREE.MeshStandardMaterial({ color: '#8a5a38', roughness: 0.6, metalness: 0.5 }), { seg: 24 }); sp.position.set(5.2, 0, -5.6); sp.userData.bp = 'hide'; R.add(sp);
  const y = 0.55;
  ctx.side('w', [[P3(-10, y, 1.9), P3(10, y, 1.9)]], { labelOff: 0.0, dim: 0.1, out: P3(0, 0, -1) });
  ctx.side('a', [[T1[0], T1[1]], [T1[1], T1[2]], [T1[2], T1[3]]].map((s2) => s2.map((p) => p.clone().setY(y))), { center: P3(7.2, 0, -1.7), dim: 0.08, labelOff: 0.085 });
  const rect = [[6.1, -2.8], [11.0, -2.8], [11.0, -0.2], [6.1, -0.2]].map((p) => P3(p[0], y, p[1]));
  ctx.side('q', [{ pts: rect, closed: true }, [P3(7.6, y, 1.9), P3(10, y, 1.9)]], { anchors: [P3(8.5, y, -3.8), P3(8.9, y, 0.9)], offset: 0.2 });
}

export const SCENES = { 1: s1, 2: s2, 3: s3, 4: s4, 5: s5, 6: s6, 7: s7, 8: s8, 9: s9, 10: s10 };
