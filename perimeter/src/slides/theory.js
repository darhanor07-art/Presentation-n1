/* Слайды 1–7 (титул и теория) и 48 (итог). */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { sectionIcon } from '../blueprint.js';
import { PALETTE } from '../data/problems.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outC = (t) => 1 - Math.pow(1 - t, 3);

/* ─────────────── герой-фигуры (титул и итог) ─────────────── */
const SH = 5.2;
function heroOutline(kind) {
  if (kind === 'tri') { const h = SH * 0.866; return [[-SH / 2, -h / 3], [SH / 2, -h / 3], [0, 2 * h / 3]]; }
  if (kind === 'rect') return [[-SH * 0.62, -SH * 0.38], [SH * 0.62, -SH * 0.38], [SH * 0.62, SH * 0.38], [-SH * 0.62, SH * 0.38]];
  if (kind === 'sq') return [[-SH * 0.45, -SH * 0.45], [SH * 0.45, -SH * 0.45], [SH * 0.45, SH * 0.45], [-SH * 0.45, SH * 0.45]];
  const a = []; for (let i = 0; i < 96; i++) { const t = i / 96 * Math.PI * 2; a.push([Math.cos(t) * SH * 0.5, Math.sin(t) * SH * 0.5]); } return a;
}
function heroShape(kind, color, thick = 0.28) {
  const pts = heroOutline(kind);
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -thick / 2);
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.14, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, emissive: color, emissiveIntensity: 0.22, envMapIntensity: 1.8 });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true;
  const grp = new THREE.Group(); grp.add(mesh);
  return { grp, mesh, pts: pts.map((p) => P3(p[0], p[1], thick / 2 + 0.1)), mat: m };
}
function heroEnv(ctx, bg = ['#050a1a', '#10203c', '#050810']) {
  ctx.env({ sky: bg, envSky: ['#7fa8e8', '#cfe0ff', '#1c2540'], envLights: true, fog: null, sunI: 2.2, hemiI: 0.5, envI: 1.0, sun: P3(-0.5, 0.7, 0.6), exposure: 1.05 });
}
function darkFloor(ctx, y = 0) {
  const fl = kit.plane(200, 200, new THREE.MeshStandardMaterial({ color: '#03060c', roughness: 0.4, metalness: 0.0, envMapIntensity: 0.12, transparent: true, opacity: 0.9 }), { y });
  fl.userData.bp = 'hide'; ctx.root.add(fl);
  return fl;
}

/* ───────────────────────── 1. Титул ───────────────────────── */
function title(ctx) {
  const R = ctx.root; ctx.focus([0, 5, 0], 12); heroEnv(ctx);
  darkFloor(ctx);
  const specs = [['tri', '#FFB020', -16.5], ['rect', '#29C5F6', -5.6], ['sq', '#FF4FA0', 5.6], ['circ', '#B07CFF', 16.5]];
  const items = specs.map(([k, c, x], i) => {
    const h = heroShape(k, c); const mir = h.mesh.clone(); mir.material = h.mat.clone(); mir.material.transparent = true; mir.material.opacity = 0.22; mir.material.side = THREE.DoubleSide; mir.castShadow = false;
    const mg = new THREE.Group(); mg.add(mir); mg.scale.y = -1;
    const tr = kit.trailLine(h.pts, c, { closed: true, width: 6, glow: 18 }); h.grp.add(tr);
    const dot = kit.sphere(0.2, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), { cast: false }); h.grp.add(dot);
    R.add(h.grp, mg); return { ...h, tr, dot, x, mg, i };
  });
  ctx.update((dt, t) => {
    items.forEach((s) => {
      const y = 3.6 + Math.sin(t * 0.9 + s.i * 1.3) * 0.25;
      s.grp.position.set(s.x, y, 0); s.grp.rotation.y = Math.sin(t * 0.35 + s.i) * 0.9 + t * 0.05;
      s.mg.position.set(s.x, -y, 0); s.mg.rotation.y = s.grp.rotation.y;
      const T = 20, tt = t % T, st = 1.2 + s.i * 4.2, p = clamp((tt - st) / 3.6);
      s.tr.set(tt > 17.8 ? 0 : p);
      s.dot.visible = p > 0 && p < 1;
      const r = s.tr.pointAt(p); s.dot.position.copy(r.pos);
    });
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 10.4, 0), dist: 34, polar: 80, azimuth: (t) => Math.sin(t * 0.17) * 5, fov: 38, off: 0 }));
  const h = document.createElement('div'); h.className = 'hero';
  const chips = [['tri', 'Треугольник'], ['rect', 'Прямоугольник'], ['sq', 'Квадрат'], ['circ', 'Окружность']];
  h.innerHTML = `<div class="eyebrow">МАТЕМАТИЧЕСКАЯ ГРАМОТНОСТЬ · 10–11 КЛАСС</div><h1>Периметр фигур</h1><div class="sub">40 задач из реальной жизни</div><div class="chips">${chips.map(([f, n]) => `<span class="chip">${sectionIcon(f, '#fff')}${n}</span>`).join('')}</div>`;
  ctx.hud.appendChild(h);
}

/* ───────────────────────── 2. Что такое периметр ───────────────────────── */
function perim(ctx) {
  const R = ctx.root, L = [4, 6, 5, 3, 6];
  // пятиугольник со сторонами 4, 6, 5, 3, 6 (м)
  const P0 = [0, 0], P1 = [4, 0], P2 = [4 + 6 * Math.cos(70 * Math.PI / 180), 6 * Math.sin(70 * Math.PI / 180)];
  const P3_ = [P2[0] + 5 * Math.cos(150 * Math.PI / 180), P2[1] + 5 * Math.sin(150 * Math.PI / 180)];
  const d = Math.hypot(P3_[0], P3_[1]), a = (36 - 9 + d * d) / (2 * d), hh = Math.sqrt(36 - a * a), ux = P3_[0] / d, uy = P3_[1] / d;
  const P4 = [a * ux - uy * hh, a * uy + ux * hh];
  let pts = [P0, P1, P2, P3_, P4];
  const cx = pts.reduce((s, p) => s + p[0], 0) / 5, cz = pts.reduce((s, p) => s + p[1], 0) / 5;
  pts = pts.map((p) => [p[0] - cx, -(p[1] - cz)]); // z = -y: «север» вверх
  ctx.focus([0, 0, 0], 6);
  ctx.env({ sky: ['#4f93e0', '#dbeaf6', '#7aa05a'], sun: P3(-0.5, 0.8, 0.5) });
  R.add(kit.ground('grass', 6 * 70, 0.3));
  const soil = kit.slab(pts, 0.12, M('soil', { repeat: 0.5, antiTile: true }), { cast: false }); R.add(soil);
  const loop = pts.concat([pts[0]]).map((p) => P3(p[0], 0, p[1]));
  R.add(kit.fenceAlong(loop, { type: 'wood', height: 0.8, step: 1.5 }));
  R.add(kit.treesScatter({ minX: -50, maxX: 50, minZ: -50, maxZ: 40, exclude: (x, z) => Math.hypot(x, z) < 16 }, 60, 3, { h: [5, 8] }));
  for (const [x, z, s] of [[-6.4, 2, 1.1], [6, 4.5, 0.9]]) { const b = kit.bush({ s, seed: x }); b.position.set(x, 0, z); R.add(b); }
  const t = kit.tree({ h: 5, kind: 'apple', seed: 3 }); t.position.set(-8, 0, -3.2); R.add(t);
  // бегун и подписи
  const path = loop.map((p) => P3(p.x, 0.5, p.z));
  const total = L.reduce((s, x) => s + x, 0);
  const trail = kit.trailLine(path, '#FFE14D', { closed: false, width: 7, glow: 20 }); R.add(trail);
  const orb = kit.sphere(0.28, new THREE.MeshBasicMaterial({ color: '#fff3b0', toneMapped: false }), { cast: false }); R.add(orb);
  const glow = kit.sphere(0.55, new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }), { cast: false }); orb.add(glow);
  const cols = [PALETTE.a, PALETTE.b, PALETTE.c, PALETTE.w, PALETTE.s];
  const labs = L.map((len, i) => {
    const a = loop[i], b = loop[i + 1], mid = a.clone().add(b).multiplyScalar(0.5), out = mid.clone().setY(0).normalize();
    const l = ctx.label(len + ' м', { color: cols[i], kind: 'chip', anchor: mid.clone().addScaledVector(out, 1.1).setY(0.6), out });
    return l;
  });
  // счётчик внизу
  const sum = document.createElement('div'); sum.className = 'sum';
  sum.innerHTML = '<b><span class="p">P =</span> ' + L.map((x, i) => `<span class="n" style="opacity:0">${i ? ' + ' : ''}${x}</span>`).join('') + '<span class="eq" style="opacity:0"> = <span class="g">24 м</span></span></b>';
  ctx.hud.appendChild(sum);
  const ns = sum.querySelectorAll('.n'), eq = sum.querySelector('.eq');
  let t0 = null; const SEG = 1.5;
  ctx.onStep((i, instant) => { if (i === 1 && t0 === null) t0 = instant ? -100 : ctx.t + 0.3; });
  const cum = [0]; L.forEach((x, i) => cum.push(cum[i] + x));
  ctx.update((dt, t) => {
    const e = t0 === null ? -1 : t - t0;
    const p = e < 0 ? 0 : clamp(e / (SEG * 5 + 0.2));
    trail.set(p === 0 ? 0 : p);
    const side = Math.min(4, Math.floor(e / SEG));
    // позиция шарика равномерно по длине сторон (время на сторону одинаково)
    let k = e < 0 ? 0 : clamp(e / (SEG * 5)); let acc = Math.min(4, Math.floor(k * 5)); const f = k * 5 - acc;
    const a = path[acc], b = path[acc + 1];
    orb.position.set(lerp(a.x, b.x, eio(clamp(f))), 0.55, lerp(a.z, b.z, eio(clamp(f))));
    orb.visible = e >= 0 && e < SEG * 5 + 1.5;
    // trail по равномерному прогрессу вдоль ломаной с равным временем на сторону: пересчёт доли по длине
    const dL = (acc + eio(clamp(f))) ; // «сторонная» координата
    const lenCovered = cum[acc] + L[acc] * eio(clamp(f));
    trail.set(e < 0 ? 0 : (e >= SEG * 5 ? 1 : lenCovered / total));
    labs.forEach((l, i) => { if (e >= SEG * i + SEG * 0.45) l.show(t); else l.hide(); });
    ns.forEach((n, i) => { n.style.opacity = e >= SEG * i + SEG * 0.6 ? '1' : '0'; });
    eq.style.opacity = e >= SEG * 5 ? '1' : '0';
    sum.style.opacity = e >= 0 ? '1' : '0';
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 0, 0), dist: 19, polar: (t) => 50 + Math.sin(t * 0.2) * 2, azimuth: (t) => Math.sin(t * 0.15) * 8, fov: 38 }));
}

/* ───────────────────────── 3. Треугольник (угольник) ───────────────────────── */
const TRI_T = [
  [[-3.8, 1.5], [4.4, 2.3], [0.8, -3.6]],
  [[-3.5, 2.02], [3.5, 2.02], [0, -4.04]],
  [[-3, 3.0], [3, 3.0], [0, -3.3]],
  [[-3.5, 3.0], [3.5, 3.0], [-3.5, -2.0]],
];
function desk(ctx, tex = 'wood_dark', size = 80) {
  const t = kit.box(size, 1, size * 0.7, M(tex, { repeat: [size / 30, size / 40], rough: 0.55 })); t.position.y = -1; t.userData.bp = 'hide'; ctx.root.add(t);
  return t;
}
function setSquareGeo() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3 * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(24 * 3 * 2), 2));
  return g;
}
function fillSetSquare(geo, V, Wd, TH) {
  // V: 3 вершины [x,z]; внутренний контур — параллельный сдвиг на Wd; толщина TH
  const [a, b, c] = V; const la = Math.hypot(b[0] - c[0], b[1] - c[1]), lb = Math.hypot(a[0] - c[0], a[1] - c[1]), lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const per = la + lb + lc, ix = (la * a[0] + lb * b[0] + lc * c[0]) / per, iz = (la * a[1] + lb * b[1] + lc * c[1]) / per;
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, rin = area / (per / 2);
  const k = Math.max(0.05, 1 - Wd / rin);
  const O = V.map((p) => [p[0], p[1]]), I = V.map((p) => [ix + (p[0] - ix) * k, iz + (p[1] - iz) * k]);
  const pos = geo.attributes.position.array, uv = geo.attributes.uv.array; let n = 0;
  const vert = (x, y, z) => { pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; uv[n * 2] = x * 0.18; uv[n * 2 + 1] = z * 0.18; n++; };
  const tri = (p, q, r) => { vert(...p); vert(...q); vert(...r); };
  const T = (p, y) => [p[0], y, p[1]];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    // верх (кольцо)
    tri(T(O[i], TH), T(O[j], TH), T(I[j], TH)); tri(T(O[i], TH), T(I[j], TH), T(I[i], TH));
    // низ
    tri(T(O[j], 0), T(O[i], 0), T(I[j], 0)); tri(T(I[j], 0), T(O[i], 0), T(I[i], 0));
    // внешняя стенка
    tri(T(O[i], 0), T(O[j], 0), T(O[j], TH)); tri(T(O[i], 0), T(O[j], TH), T(O[i], TH));
    // внутренняя стенка
    tri(T(I[j], 0), T(I[i], 0), T(I[i], TH)); tri(T(I[j], 0), T(I[i], TH), T(I[j], TH));
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true;
  geo.computeVertexNormals(); geo.computeBoundingSphere();
}
function triangle(ctx) {
  const R = ctx.root;
  ctx.focus([0, 0, 0], 8);
  ctx.env({ sky: ['#6b7d9a', '#c9d3df', '#4a4036'], sun: P3(-0.5, 0.85, 0.5), fog: null, envI: 0.7 });
  desk(ctx, 'wood_dark'); 
  const geo = setSquareGeo();
  const wood = M('wood_light', { repeat: 1, rough: 0.4, phys: { clearcoat: 0.6, clearcoatRoughness: 0.25 } });
  const sq = new THREE.Mesh(geo, wood); sq.castShadow = sq.receiveShadow = true; R.add(sq);
  // карандаш, ластик, тетрадь
  const pen = new THREE.Group(); pen.userData.bp = 'hide';
  const body = kit.cyl(0.18, 0.18, 7, new THREE.MeshStandardMaterial({ color: '#e8b923', roughness: 0.5 }), { center: true, seg: 6 }); body.rotation.z = Math.PI / 2; pen.add(body);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 6), new THREE.MeshStandardMaterial({ color: '#e5c08e' })); tip.rotation.z = Math.PI / 2; tip.position.x = 3.85; pen.add(tip);
  pen.position.set(7.2, 0.18, 4.6); pen.rotation.y = -0.55; R.add(pen);   // right of the set square, never behind the text panel
  const nb = kit.box(9, 0.22, 12, M('paper', { repeat: 1 })); nb.position.set(10.5, 0.004, -2);   // lies ON the desk (top face no longer coplanar with it) nb.rotation.y = -0.2; nb.userData.bp = 'hide'; R.add(nb);
  const cur = [[...TRI_T[0][0]], [...TRI_T[0][1]], [...TRI_T[0][2]]];
  const A = P3(), B = P3(), C = P3();
  const sls = [PALETTE.a, PALETTE.b, PALETTE.c].map((c) => kit.segLine(c, 6));
  sls.forEach((s) => R.add(s));
  const names = ['a', 'b', 'c']; const labs = [PALETTE.a, PALETTE.b, PALETTE.c].map((c, i) => { const l = ctx.label(names[i], { color: c, kind: 'letter', anchor: P3() }); l.show(0); return l; });
  const ram = kit.rightAngleMark(P3(-3.5, 0.5, 3.0), P3(1, 0, 0), P3(0, 0, -1), 0.9, { layers: [0] }); ram.visible = false; R.add(ram);
  let from = 0, to = 0, tm = -100;
  ctx.onStep((i, instant) => { const tgt = [0, 0, 1, 2, 3][i] ?? 0; if (tgt !== to) { from = to; to = tgt; tm = instant ? -100 : ctx.t; } });
  const Y = 0.62;
  ctx.update((dt, t) => {
    const e = eio(clamp((t - tm) / 1.5));
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) cur[i][k] = lerp(TRI_T[from][i][k], TRI_T[to][i][k], e);
    fillSetSquare(geo, cur, 0.95, 0.5);
    const pts = [A.set(cur[0][0], Y, cur[0][1]), B.set(cur[1][0], Y, cur[1][1]), C.set(cur[2][0], Y, cur[2][1])];
    // сторона a — BC, b — CA, c — AB
    sls[0].set(pts[1], pts[2]); sls[1].set(pts[2], pts[0]); sls[2].set(pts[0], pts[1]);
    const cx = (pts[0].x + pts[1].x + pts[2].x) / 3, cz = (pts[0].z + pts[1].z + pts[2].z) / 3;
    [[pts[1], pts[2]], [pts[2], pts[0]], [pts[0], pts[1]]].forEach(([p, q], i) => {
      const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, dx = mx - cx, dz = mz - cz, l = Math.hypot(dx, dz) || 1;
      labs[i].anchor.set(mx + dx / l * 1.5, 0.8, mz + dz / l * 1.5);
    });
    ram.visible = to === 3 && e > 0.97;
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 0, 0), dist: 25, polar: 46, azimuth: (t) => 10 + Math.sin(t * 0.2) * 5, fov: 38 }));
}

/* ───────────────────────── 4. Прямоугольник (книга) ───────────────────────── */
function rectangle(ctx) {
  const R = ctx.root, W = 9.4, D = 11, H = 2.0;
  ctx.focus([0, 0, 0], 9);
  ctx.env({ sky: ['#6b7d9a', '#c9d3df', '#4a4036'], sun: P3(-0.5, 0.85, 0.5), fog: null, envI: 0.7 });
  desk(ctx, 'wood_light');
  const cover = M('book_cover', { repeat: [0.70, 0.83], offset: [0.15, 0.085], rough: 0.55 }), pages = M('#efe6cf', { rough: 0.9 }), lea = M('#5a3322', { rough: 0.6 });
  const g = new THREE.BoxGeometry(W, H, D); g.translate(0, H / 2, 0);
  const book = new THREE.Mesh(g, [pages, lea, cover, lea, pages, pages]); book.castShadow = book.receiveShadow = true; book.userData.bp = 'fill'; R.add(book);
  const pg = kit.box(W - 0.5, H - 0.5, D - 0.4, M('#f4ecd8', { rough: 1 })); pg.position.set(0.15, 0.25, 0); pg.visible = false; pg.userData.bp = 'hide'; R.add(pg);
  const mug = kit.cyl(1.4, 1.2, 2.6, M('#e9eef4', { rough: 0.25 }), { seg: 28 }); mug.position.set(10.5, 0, -5.5); mug.userData.bp = 'hide'; R.add(mug);
  const pc = kit.cyl(0.16, 0.16, 7, new THREE.MeshStandardMaterial({ color: '#3a7ad9' }), { center: true, seg: 6 }); pc.rotation.z = Math.PI / 2; pc.rotation.y = 0.5; pc.position.set(-9.5, 0.16, 6.5); pc.userData.bp = 'hide'; R.add(pc);
  const y = H + 0.05, x = W / 2, z = D / 2;
  const c = [P3(-x, y, z), P3(x, y, z), P3(x, y, -z), P3(-x, y, -z)];
  const defs = [
    ['a1', PALETTE.a, [c[3], c[2]], 'a'], ['b1', PALETTE.b, [c[2], c[1]], 'b'],
    ['a2', PALETTE.a, [c[0], c[1]], 'a'], ['b2', PALETTE.b, [c[3], c[0]], 'b'],
  ];
  const segs = defs.map(([id, col, ab, tx]) => {
    const s = kit.segLine(col, 7); s.set(ab[0], ab[1]); s.visible = false; R.add(s);
    const mid = ab[0].clone().add(ab[1]).multiplyScalar(0.5), out = mid.clone().setY(0).normalize();
    out.set(Math.abs(mid.x) > Math.abs(mid.z) * 0.9 ? Math.sign(mid.x) : 0, 0, Math.abs(mid.x) > Math.abs(mid.z) * 0.9 ? 0 : Math.sign(mid.z));
    const l = ctx.label(tx, { color: col, kind: 'letter', anchor: mid.clone().addScaledVector(out, 1.4), out });
    return { s, l, t0: -1 };
  });
  const cont = kit.segLine('#B07CFF', 5, { dashed: false }); cont.visible = false; R.add(cont);
  ctx.onStep((i, instant) => {
    const set = (k, on) => { if (on && segs[k].t0 < 0) { segs[k].t0 = instant ? -100 : ctx.t; } };
    if (i >= 1) { set(0, 1); set(1, 1); }
    if (i >= 2) { set(2, 1); set(3, 1); }
  });
  ctx.update((dt, t) => {
    segs.forEach((o) => { const on = o.t0 !== -1 && o.t0 !== undefined && o.t0 > -1000 && (o.t0 === -100 || t >= o.t0); o.s.visible = on; if (on) o.l.show(t); else o.l.hide(); });
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 1, 0), dist: 27, polar: 44, azimuth: (t) => -8 + Math.sin(t * 0.2) * 5 }));
}

/* ───────────────────────── 5. Квадрат (кубик-головоломка) ───────────────────────── */
function square(ctx) {
  const R = ctx.root, C3 = 2.0, N = 3, S = C3 * N;
  ctx.focus([0, 3, 0], 7);
  ctx.env({ sky: ['#6b7d9a', '#c9d3df', '#4a4036'], sun: P3(-0.5, 0.85, 0.5), fog: null, envI: 0.8 });
  desk(ctx, 'wood_dark');
  const cols = ['#101010', '#ffffff', '#d9261c', '#1f5fd8', '#f1c40f', '#1fa34a', '#f07a1a'];
  const atlas = kit.canvasTex((g, w, h) => { const cw = w / 7; cols.forEach((c, i) => { g.fillStyle = '#101010'; g.fillRect(i * cw, 0, cw, h); if (i) { g.fillStyle = c; g.beginPath(); g.roundRect(i * cw + cw * 0.08, h * 0.08, cw * 0.84, h * 0.84, cw * 0.12); g.fill(); } }); }, 896, 128);
  const cm = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.35, metalness: 0.0 });
  const cube = new THREE.Group(); cube.rotation.y = 0.5;
  const parts = [];
  for (let ix = 0; ix < N; ix++) for (let iy = 0; iy < N; iy++) for (let iz = 0; iz < N; iz++) {
    const g = new THREE.BoxGeometry(C3 * 0.98, C3 * 0.98, C3 * 0.98);
    const face = [ix === 2 ? 1 : 0, ix === 0 ? 2 : 0, iy === 2 ? 3 : 0, iy === 0 ? 4 : 0, iz === 2 ? 5 : 0, iz === 0 ? 6 : 0];
    const uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setX(i, (face[f] + uv.getX(i)) / 7); }
    g.translate((ix - 1) * C3, C3 / 2 + iy * C3, (iz - 1) * C3); parts.push(g);
  }
  const cubeMesh = new THREE.Mesh(mergeGeometries(parts), cm); cubeMesh.castShadow = cubeMesh.receiveShadow = true; cubeMesh.userData.bp = 'hide'; cube.add(cubeMesh);
  R.add(cube); cube.updateMatrixWorld(true);
  // контур верхней грани в мировых координатах
  const top = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => P3(sx * S / 2, S + 0.06, sz * S / 2).applyMatrix4(cube.matrixWorld));
  const bx = kit.box(S, 0.01, S, M('#000', {}), { cast: false }); bx.visible = false;
  const names = ['a', 'a', 'a', 'a'];
  const segs = top.map((p, i) => { const q = top[(i + 1) % 4]; const s = kit.segLine(PALETTE.a, 8); s.set(p, q); s.visible = false; R.add(s);
    const mid = p.clone().add(q).multiplyScalar(0.5), out = mid.clone().setY(S).sub(P3(0, S, 0)).normalize();
    const l = ctx.label('a', { color: PALETTE.a, kind: 'letter', anchor: mid.clone().addScaledVector(out, 1.3), out }); return { s, l }; });
  const outer = top.map((p) => p.clone().sub(P3(0, S, 0)).multiplyScalar(1.35).add(P3(0, S + 0.2, 0)));
  const per = []; for (let i = 0; i < 4; i++) { const s = kit.segLine(PALETTE.p, 6); s.set(outer[i], outer[(i + 1) % 4]); s.visible = false; R.add(s); per.push(s); }
  const pl = ctx.label('P = 4a', { color: PALETTE.p, kind: 'chip', anchor: outer[3].clone().addScaledVector(P3(-1, 0, 0), 1.0).add(P3(0, 0.5, 0)) });
  // площадь
  const area = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ color: PALETTE.s, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
  area.rotation.x = -Math.PI / 2; area.position.set(0, S + 0.08, 0); area.rotation.z = 0; area.renderOrder = 500; area.userData.bp = 'hide';
  area.position.applyAxisAngle(P3(0, 1, 0), 0); const wrap = new THREE.Group(); wrap.rotation.y = 0.5; wrap.add(area); R.add(wrap);
  const al = ctx.label('S = a²', { color: PALETTE.s, kind: 'chip', anchor: P3(0, S + 0.3, 0).applyMatrix4(cube.matrixWorld) });
  let t1 = -1, t2 = -1, t3 = -1;
  ctx.onStep((i, instant) => { const T = instant ? -100 : ctx.t; if (i >= 1 && t1 === -1) t1 = T; if (i >= 2 && t2 === -1) t2 = T; if (i >= 3 && t3 === -1) t3 = T; });
  ctx.update((dt, t) => {
    segs.forEach((o) => { const on = t1 !== -1 && t >= t1; o.s.visible = on; if (on) o.l.show(t); });
    per.forEach((s) => { s.visible = t2 !== -1 && t >= t2; }); if (t2 !== -1 && t >= t2) pl.show(t); else pl.hide();
    area.material.opacity = t3 !== -1 && t >= t3 ? 0.4 * clamp((t - t3) / 0.8) : 0; if (t3 !== -1 && t >= t3) al.show(t); else al.hide();
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 2.8, 0), dist: 24, polar: 50, azimuth: (t) => 12 + Math.sin(t * 0.2) * 4 }));
}

/* ───────────────────────── 6. Окружность (катящаяся монета) ───────────────────────── */
function circle(ctx) {
  const R = ctx.root, r = 1.8, C = 2 * Math.PI * r, X0 = -C / 2;
  ctx.focus([0, 1.5, 0], 9);
  ctx.env({ sky: ['#6b7d9a', '#c9d3df', '#4a4036'], sun: P3(-0.5, 0.85, 0.7), fog: null, envI: 0.9 });
  desk(ctx, 'wood_dark', 120);
  // линейка
  const rt = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f2e4b8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a2f1c'; g.fillStyle = '#3a2f1c'; g.lineWidth = 3;
    for (let i = 0; i <= 200; i++) { const x = 4 + i * (w - 8) / 200, L = i % 10 === 0 ? h * 0.5 : i % 5 === 0 ? h * 0.36 : h * 0.22; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, L); g.stroke(); }
  }, 4096, 100);
  const rl = kit.box(16, 0.1, 1.2, new THREE.MeshStandardMaterial({ map: rt, roughness: 0.6 }), { receive: true }); rl.position.set(X0 + 8, 0, 0.7); rl.userData.bp = 'hide'; R.add(rl);
  // монета
  const coin = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: '#f2c75a', roughness: 0.3, metalness: 0.85, clearcoat: 0.3, envMapIntensity: 1.2, emissive: '#6b4a10', emissiveIntensity: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.45, 96), gold); body.rotation.x = Math.PI / 2; body.castShadow = true; coin.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.12, 0.1, 10, 96), new THREE.MeshPhysicalMaterial({ color: '#f1c862', roughness: 0.18, metalness: 1 })); rim.position.z = 0.23; coin.add(rim);
  const rim2 = rim.clone(); rim2.position.z = -0.23; coin.add(rim2);
  const dotM = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff3b3b', toneMapped: false })); dotM.position.set(r - 0.1, 0, 0.36); coin.add(dotM);
  const star = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.02, 6), new THREE.MeshStandardMaterial({ color: '#b98a2a', metalness: 1, roughness: 0.4 })); star.rotation.x = Math.PI / 2; star.position.z = 0.23; coin.add(star);
  coin.position.set(X0, r, 0); R.add(coin);
  coin.userData.bp = 'hide';
  // след и подписи
  const tr = kit.segLine(PALETTE.a, 8); tr.set(P3(X0, 0.16, 0.7), P3(X0, 0.16, 0.7)); R.add(tr);
  const mk = []; // деления d, 2d, 3d
  const d = 2 * r; const marks = [1, 2, 3].map((k) => { const s = kit.segLine(PALETTE.r, 5, { glow: false }); s.set(P3(X0 + k * d, 0.14, 0.2), P3(X0 + k * d, 0.14, 1.3)); s.visible = false; R.add(s); return s; });
  const endMark = kit.segLine('#ffffff', 5, { glow: false }); endMark.set(P3(X0 + C, 0.14, 0.2), P3(X0 + C, 0.14, 1.3)); endMark.visible = false; R.add(endMark);
  const lc = ctx.label('C', { color: PALETTE.a, kind: 'letter', anchor: P3(X0 + C / 2, 0.3, 2.3) });
  const lpi = ctx.label('≈ 3,14 d', { color: PALETTE.r, kind: 'chip', anchor: P3(X0 + C / 2, 0.3, 3.7) });
  const ld = ctx.label('d', { color: PALETTE.r, kind: 'letter', anchor: P3(X0, r + 0.2, 0.9) });
  const dline = kit.segLine(PALETTE.r, 6); dline.set(P3(X0, 0.1, 0.4), P3(X0, 2 * r - 0.1, 0.4)); dline.visible = false; R.add(dline);
  const rline = kit.segLine(PALETTE.r, 6); rline.visible = false; R.add(rline);
  const lr = ctx.label('r', { color: PALETTE.r, kind: 'letter', anchor: P3() });
  let t1 = -1, t2 = -1, t3 = -1; const DUR = 5.2;
  ctx.onStep((i, instant) => { const T = instant ? -100 : ctx.t; if (i >= 1 && t1 === -1) t1 = T; if (i >= 2 && t2 === -1) t2 = T; if (i >= 3 && t3 === -1) t3 = T; });
  ctx.update((dt, t) => {
    const e = t1 === -1 ? 0 : clamp((t - t1) / DUR), k = eio(e) * C;
    coin.position.x = X0 + k; coin.rotation.z = -k / r;
    tr.visible = k > 0.01; tr.set(P3(X0, 0.16, 0.7), P3(X0 + k, 0.16, 0.7));
    if (e >= 1) lc.show(t); else lc.hide();
    const m2 = t2 !== -1 && t >= t2;
    marks.forEach((m, i) => { m.visible = m2 && t >= t2 + i * 0.5; }); endMark.visible = m2 && t >= t2 + 1.7;
    if (m2 && t >= t2 + 1.8) lpi.show(t); else lpi.hide();
    // диаметр и радиус на монете (после шага 3)
    const on3 = t3 !== -1 && t >= t3;
    const cp = coin.position; dline.visible = on3; if (on3) { dline.set(P3(cp.x, cp.y - r, 0.5), P3(cp.x, cp.y + r, 0.5)); ld.anchor.set(cp.x - 0.9, cp.y + r * 0.45, 0.6); ld.show(t); } else ld.hide();
    rline.visible = on3; if (on3) { rline.set(P3(cp.x, cp.y, 0.5), P3(cp.x + r * 0.97, cp.y, 0.5)); lr.anchor.set(cp.x + r * 0.5, cp.y - 0.9, 0.6); lr.show(t); } else lr.hide();
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 1.2, 0), dist: 23.5, polar: 64, azimuth: (t) => Math.sin(t * 0.2) * 4, off: 0.205 }));
}

/* ───────────────────────── 7. Как решать задачу (чертёж) ───────────────────────── */
function algo(ctx) {
  const R = ctx.root;
  ctx.focus([0, 0, 0], 9);
  ctx.env({ sky: ['#0B3A7E', '#0B3A7E', '#0B3A7E'], fog: null });
  // три фигуры на плане
  const tri = [[-8, 3.4], [-2.4, 3.4], [-8, -3.4]], rec = [[2, 3.2], [9, 3.2], [9, -3.2], [2, -3.2]];
  const add = (pts, id) => { const s = kit.slab(pts, 0.1, M('#3b7bd8', { rough: 1 }), { cast: false }); s.userData.bp = 'fill'; R.add(s); };
  add(tri); add(rec);
  const disc = kit.disc(2.6, 0.1, M('#3b7bd8'), { cast: false }); disc.position.set(-2.5, 0, -5.2); disc.userData.bp = 'fill'; R.add(disc);
  const y = 0.2, L = (a, b) => [P3(a[0], y, a[1]), P3(b[0], y, b[1])];
  ctx.side('t1', [L(tri[0], tri[1])]); ctx.side('t2', [L(tri[1], tri[2])]); ctx.side('t3', [L(tri[2], tri[0])]);
  ctx.side('r1', [L(rec[0], rec[1])]); ctx.side('r2', [L(rec[1], rec[2])]);
  ctx.side('c1', [[P3(-5.1, y, -5.2), P3(0.1, y, -5.2)]], { kind: 'diam' });
  ctx.side('q', [[...Array(160)].map((_, i) => { const a = i / 160 * Math.PI * 2; return P3(-2.5 + Math.cos(a) * 2.6, y, -5.2 + Math.sin(a) * 2.6); })], { closed: true, anchors: [P3(-2.5, y, -8.6)] });
  ctx.onStep((i) => { const ids = [[], ['t1', 't2', 't3'], ['r1', 'r2'], ['c1'], ['q'], ['q']][i] || []; ids.forEach((id) => ctx.reveal(id)); });
  ctx.camera(kit.orbitCam({ center: P3(0, 0, 0), dist: 70, polar: 0, azimuth: 0, fov: 16, off: 0.205 }));
}

/* ───────────────────────── 48. Итог ───────────────────────── */
function finale(ctx) {
  const R = ctx.root; ctx.focus([0, 4, 0], 12); heroEnv(ctx, ['#050a1a', '#142846', '#050810']);
  darkFloor(ctx);
  const specs = [['tri', '#FFB020', -16, 'P = a + b + c'], ['rect', '#29C5F6', -5.4, 'P = 2(a + b)'], ['sq', '#FF4FA0', 5.4, 'P = 4a'], ['circ', '#B07CFF', 16, 'C = 2πr = πd']];
  const items = specs.map(([k, c, x, f], i) => {
    const h = heroShape(k, c);
    const mir = h.mesh.clone(); mir.material = h.mat.clone(); mir.material.transparent = true; mir.material.opacity = 0.22; mir.material.side = THREE.DoubleSide; mir.castShadow = false;
    const mg = new THREE.Group(); mg.add(mir); mg.scale.y = -1;
    const tr = kit.trailLine(h.pts, c, { closed: true, width: 6, glow: 18 }); h.grp.add(tr);
    R.add(h.grp, mg);
    const lb = ctx.label(f, { kind: 'formula', anchor: P3(x, 0, 4.5), noBp: true });
    return { ...h, tr, x, mg, i, lb };
  });
  ctx.update((dt, t) => {
    items.forEach((s) => {
      const e = clamp((t - 0.2 - s.i * 0.35) / 1.4), k = outC(e);
      const x = lerp(s.x * 0.5, s.x, k); const y = 3.9 + Math.sin(t * 0.9 + s.i * 1.3) * 0.15 + (1 - k) * 4;
      s.grp.position.set(x, y, 0); s.grp.rotation.y = lerp(Math.PI * 1.5, 0.2 * Math.sin(t * 0.4 + s.i), k);
      s.mg.position.set(x, -y, 0); s.mg.rotation.y = s.grp.rotation.y;
      s.tr.set(clamp((t - 1.5 - s.i * 0.4) / 2.0));
      if (t > 1.8 + s.i * 0.4) s.lb.show(t); else s.lb.hide();
    });
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 6.6, 0), dist: 38, polar: 80, azimuth: 0, fov: 38, off: 0 }));
  const h = document.createElement('div'); h.className = 'fin'; h.innerHTML = '<h1>Отличная работа!</h1>'; ctx.hud.appendChild(h);
}

export const THEORY = {
  1: { title: 'Титул', build: title },
  2: { title: 'Что такое периметр?', kicker: 'ТЕОРИЯ', build: perim, lines: [
    { t: '{k:Периметр} — это длина {k:замкнутой линии}, которая ограничивает фигуру.' },
    { t: 'У многоугольника периметр равен {k:сумме длин всех сторон}.' },
    { t: 'περί — «вокруг», μέτρον — «мера»: периметр — это «мера вокруг».' },
    { t: 'Обозначают буквой {k:P}. Длину окружности обозначают буквой {k:C}.' },
    { t: 'Периметр измеряют в единицах длины: мм, см, дм, м, км.' },
  ] },
  3: { title: 'Треугольник', kicker: 'ТЕОРИЯ', build: triangle, lines: [
    { t: '{f:P = a + b + c}', big: true },
    { t: '{k:Равносторонний}: {f:a = b = c}, {f:P = 3a}' },
    { t: '{k:Равнобедренный}: боковые b, основание a, {f:P = 2b + a}' },
    { t: '{k:Прямоугольный}: гипотенуза {f:c = √(a² + b²)}' },
  ] },
  4: { title: 'Прямоугольник', kicker: 'ТЕОРИЯ', build: rectangle, lines: [
    { t: '{f:P = 2(a + b)} {f:= 2a + 2b}', big: true },
    { t: '{k:Противоположные стороны} равны' },
    { t: 'Зная P и a: {f:b = P : 2 − a}' },
  ] },
  5: { title: 'Квадрат', kicker: 'ТЕОРИЯ', build: square, lines: [
    { t: '{f:P = 4a}', big: true },
    { t: '{f:a = P : 4}', big: true },
    { t: 'Если известна площадь: {f:S = a²}, {f:a = √S}' },
  ] },
  6: { title: 'Окружность', kicker: 'ТЕОРИЯ', build: circle, lines: [
    { t: '{f:C = 2πr} {f:= πd}', big: true },
    { t: '{f:π ≈ 3,14} — во столько раз длина окружности больше диаметра' },
    { t: '{f:r = C : (2π)}, {f:d = C : π}' },
  ] },
  7: { title: 'Как решать задачу', kicker: 'АЛГОРИТМ', bpStyle: true, build: algo, sides: {
    t1: { color: 'a', label: 'a' }, t2: { color: 'b', label: 'b' }, t3: { color: 'c', label: 'c' },
    r1: { color: 'a', label: 'a' }, r2: { color: 'b', label: 'b' }, c1: { color: 'r', label: 'd' }, q: { color: 'q', label: 'C = ?' },
  }, lines: [
    { num: true, t: 'Увидь фигуру в предмете: {k:забор, рамка, колесо}…' },
    { num: true, t: 'Выпиши, что {k:дано} и что нужно {k:найти}.' },
    { num: true, t: 'Выбери {k:формулу} периметра.' },
    { num: true, t: 'Переведи единицы: {f:1 км = 1000 м, 1 м = 100 см, 1 см = 10 мм}.' },
    { num: true, t: 'Ответь именно на {k:вопрос} задачи: метры, штуки, тенге, обороты?' },
  ] },
  48: { title: 'Итог', build: finale },
};
