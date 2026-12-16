/* Есептер 1–5 (слайдтар 9–13). Физика: «стороны» — векторы (kind:'vec'), размерные линии (seg) и метки (kind:'tag'). */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const V_PLANE = { normal: P3(0, 0, 1), up: P3(0, 1, 0) };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mod = (a, n) => ((a % n) + n) % n;
const frac = (x) => x - Math.floor(x);
const STD = (c) => new THREE.MeshStandardMaterial(c);

/** колесо с грунтозацепами/шпорами; ось Z; вращать group.rotation.z */
function cleatWheel(R, w, cleats = 14, color = '#1f2227', hub = '#e2b13c') {
  const g = new THREE.Group();
  const geos = []; const cg = new THREE.CylinderGeometry(R, R, w, 28); cg.rotateX(Math.PI / 2); geos.push(cg);
  for (let i = 0; i < cleats; i++) { const a = i / cleats * Math.PI * 2, b = new THREE.BoxGeometry(R * 0.2, R * 0.16, w * 1.02); b.translate(0, 0, 0); b.rotateZ(0); b.translate(R + R * 0.04, 0, 0); b.rotateZ(a); geos.push(b); }
  const m = kit.merged(geos, STD({ color, roughness: 0.85 })); g.add(m);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.5, R * 0.5, w * 1.06, 18).rotateX(Math.PI / 2), STD({ color: hub, roughness: 0.5 })); h.castShadow = true; g.add(h);
  return g;
}

/* ───────────────────────── 1. Баспалдақпен көтерілу ───────────────────────── */
function s1(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([6.5, 3.4, 0], 12, { halfW: 9.4, halfH: 3.9 });
  ctx.env({ sky: ['#6f8fb5', '#cfdbe6', '#5f6a63'], sun: P3(-0.5, 0.8, 0.7), fog: null, envI: 0.7 });
  const R = ctx.root;
  const st = kit.stairHall(R, { width: 3.2 });
  const girl = kit.moveAlong(kit.person('#e0573f', { hair: '#1b130c', pants: '#3a2b50' }), st.path(0), { stride: 70 });
  R.add(girl.group);
  const pos = (t) => { const p = clamp((t - 1.2) / 12); girl.set(p); return girl.group.children[0].position; };
  R.add(kit.annoLine([P3(-1.9, 6, 2.2), P3(15.6, 6, 2.2)], { layers: [0], w: 2.4, color: '#FF4FA0', dashed: true }));
  const xe = st.userData.xe;
  ctx.side('c', [[P3(-1.9, 0, 2.2), P3(-1.9, 6, 2.2)]], { out: P3(-1, 0, 0), labelOff: 0.08, dim: 0.06 });
  ctx.side('r', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('q', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('w', [[P3(xe - 2.6, 7.2, 1.0)]], { kind: 'tag' });
  kit.followLabel(ctx, 'r', (t) => pos(t).clone().add(P3(0, 2.5, 0.6)));
  kit.followLabel(ctx, 'q', (t) => pos(t).clone().add(P3(2.9, 1.2, 0.6)));
  ctx.update((dt, t) => { pos(t); });
}

/* ───────────────────────── 2. Мысал 19: тарту күші (трактор) ───────────────────────── */
function tractor() {
  const g = new THREE.Group();
  const green = STD({ color: '#3f8f3a', roughness: 0.4, metalness: 0.35 }), glass = STD({ color: '#10202e', roughness: 0.1, metalness: 0.6 }), dark = STD({ color: '#2a2d33', roughness: 0.6 });
  const ch = kit.box(3.4, 0.5, 1.1, dark); ch.position.set(0.1, 0.55, 0); g.add(ch);
  const hood = kit.box(1.7, 0.95, 1.0, green); hood.position.set(1.2, 0.95, 0); g.add(hood);
  const cab = kit.box(1.4, 1.5, 1.45, green); cab.position.set(-0.75, 1.0, 0); g.add(cab);
  const gl = kit.box(1.5, 0.85, 1.5, glass, { cast: false }); gl.position.set(-0.75, 1.6, 0); g.add(gl);
  const roof = kit.box(1.6, 0.1, 1.6, green); roof.position.set(-0.75, 2.5, 0); g.add(roof);
  const ex = kit.cyl(0.07, 0.07, 1.1, dark, { seg: 8 }); ex.position.set(1.7, 1.85, 0.3); g.add(ex);
  const wr = [], wf = [];
  for (const z of [-1.05, 1.05]) { const w = cleatWheel(0.95, 0.6, 16); w.position.set(-0.75, 0.95, z); g.add(w); wr.push(w); const f = cleatWheel(0.55, 0.38, 12); f.position.set(1.6, 0.55, z * 0.82); g.add(f); wf.push(f); }
  g.userData.wheels = [[wr, 0.95], [wf, 0.55]];
  return g;
}
function s2(ctx) {
  ctx.plane('H');
  const SC = 2.0, X0 = -8, X1 = 18;            // схематичный масштаб: путь 100 м = 26 ед.; техника крупнее натуры
  ctx.focus([-2, 0, 0.8], 21, { halfW: 21, halfH: 6.2 });
  ctx.view({ endPolar: 52, turn: 22 });
  ctx.env({ sky: ['#4a8ddb', '#dfe9f0', '#9ab26c'] });
  const R = ctx.root;
  R.add(kit.ground('grass', 22 * 70, 0.25, { tint: '#cfd39a' }));
  const road = kit.scrollGround('dirt_road', 90, 0.3, { speed: 0, depth: 6.4, alongV: true }); road.position.y = 0.03; R.add(road);
  const tr = tractor(); tr.scale.setScalar(SC); tr.position.set(X0 - 1.6 * SC, 0, 0); R.add(tr);
  // прицеп
  const trl = new THREE.Group();
  const bed = kit.box(4.2, 0.45, 2.4, M('wood_dark', { repeat: [2, 1] })); bed.position.y = 1.0; trl.add(bed);
  for (const z of [-1.2, 1.2]) { const b = kit.box(4.2, 0.7, 0.1, M('wood_light', { repeat: [2, 1] })); b.position.set(0, 1.45, z); trl.add(b); }
  const hay = kit.box(3.9, 0.9, 2.2, M('hay', { repeat: [2, 1] })); hay.position.y = 1.45; trl.add(hay);
  const draw = kit.box(2.4, 0.18, 0.2, STD({ color: '#2a2d33' })); draw.position.set(2.7, 0.9, 0); trl.add(draw);
  const tw = []; for (const z of [-1.3, 1.3]) { const w = cleatWheel(0.7, 0.4, 14, '#1f2227', '#9aa3ad'); w.position.set(-0.4, 0.7, z); trl.add(w); tw.push(w); }
  trl.scale.setScalar(SC * 0.65); trl.position.set(X0 - 1.6 * SC - 8.3, 0, 0); R.add(trl);
  // дым выхлопа
  const smoke = []; for (let i = 0; i < 6; i++) { const m = new THREE.MeshBasicMaterial({ color: '#3a3d42', transparent: true, opacity: 0, depthWrite: false }); const s = kit.sphere(0.25, m, { cast: false, seg: 10 }); s.userData.bp = 'hide'; R.add(s); smoke.push(s); }
  // столбики пути
  for (const x of [X0, X1]) {
    const pst = kit.cyl(0.18, 0.22, 2.4, M('wood_light', { repeat: [1, 2] }), { seg: 10 }); pst.position.set(x, 0, 4.6); pst.userData.bp = 'hide'; R.add(pst);
    const cap = kit.cyl(0.24, 0.24, 0.5, STD({ color: '#d9261c' }), { seg: 10 }); cap.position.set(x, 2.4, 4.6); cap.userData.bp = 'hide'; R.add(cap);
  }
  R.add(kit.annoLine([P3(X0, 0.12, 0), P3(X1, 0.12, 0)], { layers: [0], w: 2, color: '#ffffff', dashed: true }));
  R.add(kit.treesScatter({ minX: -150, maxX: 150, minZ: -120, maxZ: -24, exclude: () => false }, 50, 6, { h: [6, 11] }));
  const yF = 1.6 * SC;
  ctx.side('a', [[P3(X0 + 1.4, yF, 0), P3(X0 + 9.4, yF, 0)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.12, outBp: P3(0, 0, 1), dim: 0.1 });
  ctx.side('c', [[P3(X0, 0.15, 4.6), P3(X1, 0.15, 4.6)]], { out: P3(0, 0, 1), labelOff: 0.08, dim: 0.07 });
  ctx.side('w', [[P3(X1 - 3, 3.6, 4.6)]], { kind: 'tag' });
  ctx.side('q', [[P3(X0 - 3.2, 6.6, 0)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    const sp = 9;
    tr.userData.wheels.forEach(([ws, r]) => ws.forEach((w) => { w.rotation.z = -sp * t / r * 0.35; }));
    tw.forEach((w) => { w.rotation.z = -sp * t / 0.7 * 0.35; });
    tr.position.y = Math.sin(t * 22) * 0.012; trl.position.y = Math.sin(t * 17 + 1) * 0.01;
    smoke.forEach((s, i) => { const f = frac(t * 0.45 + i / 6); s.position.set(X0 - 1.6 * SC + 1.7 * SC + f * 1.4, 2.4 * SC + f * 2.6, 0.3 * SC + f * 0.3); s.scale.setScalar(0.5 + f * 2.2); s.material.opacity = 0.5 * (1 - f) * Math.min(1, f * 6); });
  });
}

/* ───────────────────────── 3. Электр шәйнегі ───────────────────────── */
function kettle() {
  const g = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: '#dfe5ea', roughness: 0.22, metalness: 0.95, clearcoat: 0.5, envMapIntensity: 1.6 });
  const blk = STD({ color: '#15171b', roughness: 0.4 });
  const body = kit.lathe([[0.0, 0.0], [1.35, 0.0], [1.5, 0.35], [1.38, 2.1], [1.05, 2.9], [0.8, 3.15]], steel, { seg: 48 }); body.scale.set(1, 1, 1); g.add(body);
  const lid = kit.lathe([[0.0, 3.35], [0.55, 3.28], [0.82, 3.12], [0.0, 3.12]], blk, { seg: 24 }); g.add(lid);
  const knob = kit.sphere(0.2, blk, { seg: 12 }); knob.position.y = 3.4; g.add(knob);
  const base = kit.lathe([[0.0, -0.38], [1.75, -0.38], [1.75, -0.04], [0.0, -0.04]], blk, { seg: 48 }); g.add(base);
  const ring = kit.torus(1.62, 0.05, new THREE.MeshBasicMaterial({ color: '#ff8a2b', toneMapped: false }), { seg: 48, tseg: 8, cast: false }); ring.rotation.x = Math.PI / 2; ring.position.y = -0.2; g.add(ring);
  const spout = kit.cyl(0.18, 0.5, 1.15, steel, { seg: 16 }); spout.position.set(-1.45, 2.15, 0); spout.rotation.z = 0.9; g.add(spout);
  const hnd = kit.torus(0.95, 0.12, blk, { seg: 28, tseg: 10 }); hnd.rotation.y = 0; hnd.position.set(1.25, 1.95, 0); hnd.scale.set(0.9, 1.15, 1);
  g.add(hnd);
  const prof = [[0, 0], [1.35, 0], [1.5, 0.35], [1.38, 2.1], [1.05, 2.9], [0.8, 3.15], [0.55, 3.28], [0, 3.35]];
  outline(g, [prof.map(([r, y]) => [r, y]).concat(prof.slice().reverse().map(([r, y]) => [-r, y])), [[-1.2, 2.5], [-1.9, 3.1]], [[-1.7, 1.7], [-2.15, 2.7]]], 0.3);   // силуэт чайника на чертеже
  const sw = kit.box(0.5, 0.18, 0.28, STD({ color: '#ff8a2b', roughness: 0.4 })); sw.position.set(1.7, 3.15, 0); sw.rotation.z = -0.4; g.add(sw);
  return g;
}
function s3(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([1, 3.2, 0], 9, { halfW: 8.6, halfH: 4.6 });
  ctx.env({ sky: ['#7d98b8', '#e6eef4', '#8a7a68'], sun: P3(-0.45, 0.75, 0.8), fog: null, envI: 0.8 });
  const R = ctx.root;
  const top = kit.box(22, 0.7, 7, M('wood_light', { repeat: [4, 1], rough: 0.5 })); top.position.set(1, -0.7, 1.5); R.add(top);
  const cab = kit.box(22, 1.6, 6.6, M('wood_dark', { repeat: [4, 1] })); cab.position.set(1, -2.3, 1.6); cab.userData.bp = 'hide'; R.add(cab);
  const wall = kit.box(22, 10.5, 0.4, M('kitchen_tiles', { repeat: [6, 3], rough: 0.25 })); wall.position.set(1, 0, -1.7); wall.userData.bp = 'hide'; R.add(wall);
  const shelf = kit.box(22, 0.35, 2.2, M('wood_light', { repeat: [4, 1] })); shelf.position.set(1, 8.2, -0.5); shelf.userData.bp = 'hide'; R.add(shelf);
  const k = kettle(); k.position.set(0.2, 0, 0.3); R.add(k);
  // розетка и шнур
  const soc = kit.box(0.9, 0.9, 0.12, STD({ color: '#f2f2f2', roughness: 0.5 })); soc.position.set(-6.4, 1.5, -1.45); soc.userData.bp = 'hide'; R.add(soc);
  const cord = kit.tube([P3(-6.4, 1.9, -1.35), P3(-6.6, 0.3, -0.6), P3(-5, 0.08, 0.5), P3(-2.2, 0.06, 0.6), P3(-1.6, 0.1, 0.3)], 0.07, STD({ color: '#f2f2f2', roughness: 0.6 }), false, { smooth: true }); cord.userData.bp = 'hide'; R.add(cord);
  // кухонный таймер
  const tm = new THREE.Group(); tm.position.set(6.4, 0, 0.6);
  const face = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill();
    g.strokeStyle = '#2a2113'; g.fillStyle = '#2a2113'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2 - Math.PI / 2, r1 = w / 2 - 14, r2 = w / 2 - (i % 5 ? 30 : 48); g.lineWidth = i % 5 ? 3 : 7; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1); g.lineTo(w / 2 + Math.cos(a) * r2, h / 2 + Math.sin(a) * r2); g.stroke(); }
    g.font = '800 46px Inter'; for (let i = 0; i < 12; i += 3) { const a = i / 12 * Math.PI * 2 - Math.PI / 2; g.fillText(String(i === 0 ? 60 : i * 5), w / 2 + Math.cos(a) * (w / 2 - 90), h / 2 + Math.sin(a) * (w / 2 - 90)); }
  }, 512, 512);
  const body = kit.cyl(1.7, 1.7, 0.7, STD({ color: '#d9261c', roughness: 0.35 }), { seg: 40, center: true }); body.rotation.x = Math.PI / 2; body.position.y = 1.9; tm.add(body);
  const fc = new THREE.Mesh(new THREE.CircleGeometry(1.55, 48), new THREE.MeshBasicMaterial({ map: face, toneMapped: false })); fc.position.set(0, 1.9, 0.37); tm.add(fc);
  const hand = kit.box(0.1, 1.15, 0.05, new THREE.MeshBasicMaterial({ color: '#d9261c', toneMapped: false }), { cast: false }); const hg = new THREE.Group(); hg.position.set(0, 1.9, 0.42); hg.add(hand); tm.add(hg);
  const leg = kit.box(2.6, 0.18, 1.0, STD({ color: '#8a1a14' })); leg.position.set(0, 0, 0); tm.add(leg);
  R.add(tm);
  // другая утварь
  const mug = kit.lathe([[0, 0], [0.55, 0], [0.6, 1.1], [0.0, 1.1]], STD({ color: '#3b82c4', roughness: 0.3 }), { seg: 24 }); mug.position.set(-3.6, 0, 1.9); mug.userData.bp = 'hide'; R.add(mug);
  const jar = kit.cyl(0.6, 0.6, 1.5, new THREE.MeshPhysicalMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.55, roughness: 0.1 }), { seg: 24 }); jar.position.set(-7.2, 8.55, -0.5); jar.userData.bp = 'hide'; R.add(jar);
  const jar2 = jar.clone(); jar2.position.x = -5.9; R.add(jar2);
  // пар
  const steam = []; for (let i = 0; i < 7; i++) { const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }); const s = kit.sphere(0.4, m, { cast: false, seg: 12 }); s.userData.bp = 'hide'; R.add(s); steam.push(s); }
  ctx.side('p', [[P3(5.6, 5.2, 0.9)]], { kind: 'tag' });
  ctx.side('w', [[P3(6.4, 4.7, 0.9)]], { kind: 'tag' });
  ctx.side('q', [[P3(0.4, 6.6, 0.9)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    hg.rotation.z = -t * 0.35;
    steam.forEach((s, i) => { const f = frac(t * 0.38 + i / 7); s.position.set(-1.9 - f * 0.9 + Math.sin(t * 1.3 + i) * 0.15, 3.1 + f * 2.8, 0.3 + Math.sin(t + i) * 0.1); s.scale.setScalar(0.6 + f * 1.8); s.material.opacity = 0.34 * (1 - f) * Math.min(1, f * 5); });
  });
}

/* ───────────────────────── 4. Велосипедші ───────────────────────── */
/** контур на чертеже (слой 1): ломаные в плоскости XY локальной системы */
function outline(parent, polys, z = 0, w = 2.4) {
  for (const pl of polys) parent.add(kit.annoLine(pl.map(([x, y]) => P3(x, y, z)), { layers: [1], w }));
}
function bicycle() {
  const g = new THREE.Group();
  const Rw = 0.36, frame = STD({ color: '#d9261c', roughness: 0.3, metalness: 0.5 }), dark = STD({ color: '#1d2026', roughness: 0.5, metalness: 0.5 });
  const BB = P3(0, 0.3, 0), RH = P3(-0.58, Rw, 0), FH = P3(0.58, Rw, 0), ST = P3(-0.12, 0.92, 0), HT = P3(0.46, 0.9, 0), HB = P3(0.4, 1.06, 0);
  const G = [kit.bar(BB, ST, 0.035, true), kit.bar(ST, HT, 0.035, true), kit.bar(BB, HT, 0.04, true), kit.bar(BB, RH, 0.025, true), kit.bar(ST, RH, 0.025, true), kit.bar(HT, FH, 0.03, true), kit.bar(HT, HB, 0.03, true), kit.bar(P3(0.34, 1.08, -0.28), P3(0.34, 1.08, 0.28), 0.03, true)];
  const fr = kit.merged(G, frame); g.add(fr);
  const sad = kit.box(0.34, 0.07, 0.16, dark); sad.position.set(-0.17, 0.93, 0); g.add(sad);
  const wheels = [];
  for (const c of [RH, FH]) {
    const w = new THREE.Group(); w.position.copy(c);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(Rw, 0.032, 8, 36), dark); tire.castShadow = true; w.add(tire);
    const sp = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI; sp.push(kit.bar(P3(Math.cos(a) * Rw, Math.sin(a) * Rw, 0), P3(-Math.cos(a) * Rw, -Math.sin(a) * Rw, 0), 0.008, true)); }
    w.add(kit.merged(sp, STD({ color: '#c9ced4', metalness: 0.9, roughness: 0.3 }), { cast: false }));
    g.add(w); wheels.push(w);
  }
  const crank = new THREE.Group(); crank.position.copy(BB);
  crank.add(kit.merged([kit.bar(P3(0, 0, 0.1), P3(0, -0.18, 0.1), 0.03), kit.bar(P3(0, 0, -0.1), P3(0, 0.18, -0.1), 0.03)], dark)); g.add(crank);
  const head = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; head.push([0.04 + Math.cos(a) * 0.12, 1.72 + Math.sin(a) * 0.12]); }
  outline(g, [[[-0.1, 0.95], [0.02, 1.55]], head, [[0.02, 1.5], [0.38, 1.08]], [[-0.1, 0.95], [0.15, 0.6], [0.02, 0.28]]]);   // силуэт велосипедиста на чертеже
  g.userData.wheels = wheels; g.userData.crank = crank; g.userData.Rw = Rw;
  return g;
}
function s4(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([1.2, 1.3, 0], 6, { halfW: 3.9, halfH: 1.75 });
  ctx.env({ sky: ['#4f93e0', '#dbeaf6', '#7aa05a'], sun: P3(-0.5, 0.8, 0.6) });
  const R = ctx.root, V = 5;
  R.add(kit.ground('grass', 6 * 70, 0.3));
  R.add(kit.scrollGround('asphalt', 140, 0.5, { speed: V, dir: [-1, 0], depth: 5 }).translateY(0.02));   // дорожка парка едет назад («беговая дорожка»)
  const bike = bicycle(); R.add(bike);
  const rider = kit.person('#2f7fd0', { pants: '#22273a', skin: '#e0b18b' });
  rider.scale.setScalar(0.98); rider.position.set(-0.22, 0.13, 0); rider.rotation.y = Math.PI / 2; R.add(rider);
  // «бегущие» предметы парка
  const run = []; const lampM = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.45, metalness: 0.7 });
  for (let i = 0; i < 6; i++) { const l = kit.lamp(3.4); l.position.set(0, 0, -2.4); R.add(l); run.push([l, i * 9]); }
  for (let i = 0; i < 3; i++) { const b = kit.bench(2.4); b.position.set(0, 0, -1.8); b.rotation.y = Math.PI; R.add(b); run.push([b, 4 + i * 18]); }
  for (let i = 0; i < 5; i++) { const t = kit.tree({ h: 5.5, kind: i % 2 ? 'round' : 'apple', seed: 4 + i }); t.position.set(0, 0, -5.5 - (i % 2) * 2); R.add(t); run.push([t, 1 + i * 11]); }
  for (let i = 0; i < 6; i++) { const b = kit.bush({ s: 1.0, seed: 3 + i }); b.position.set(0, 0, -3.3); R.add(b); run.push([b, 2 + i * 9]); }
  ctx.side('b', [[P3(-1.4, 2.7, 0.2), P3(3.0, 2.7, 0.2)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.1 });
  ctx.side('a', [[P3(1.2, 0.55, 0.9), P3(3.4, 0.55, 0.9)]], { kind: 'vec', out: P3(0, 0, 1), labelOff: 0.12 });
  ctx.side('q', [[P3(-2.0, 2.0, 0.9)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    const ph = V * t / bike.userData.Rw;
    bike.userData.wheels.forEach((w) => { w.rotation.z = -ph; });
    bike.userData.crank.rotation.z = -ph * 0.42; rider.userData.gait(ph * 0.42 * 1.0);
    rider.position.y = 0.13 + Math.abs(Math.sin(ph * 0.42)) * 0.012;
    run.forEach(([o, x0]) => { o.position.x = mod(x0 - V * t + 30, 60) - 30; });
  });
}

/* ───────────────────────── 5. Жылқы және «ат күші» ───────────────────────── */
function horse() {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const brown = STD({ color: '#7d4524', roughness: 0.7 }), dk = STD({ color: '#2a1a10', roughness: 0.8 });
  const body = kit.sphere(1, brown, { seg: 20 }); body.scale.set(1.35, 0.62, 0.55); body.position.set(0, 1.42, 0); g.add(body);
  const chest = kit.sphere(1, brown, { seg: 16 }); chest.scale.set(0.62, 0.66, 0.5); chest.position.set(0.9, 1.5, 0); g.add(chest);
  const rump = kit.sphere(1, brown, { seg: 16 }); rump.scale.set(0.62, 0.66, 0.54); rump.position.set(-0.95, 1.5, 0); g.add(rump);
  const neck = kit.cyl(0.26, 0.42, 1.15, brown, { seg: 12 }); neck.position.set(1.45, 1.75, 0); neck.rotation.z = -0.9; g.add(neck);
  const head = kit.sphere(1, brown, { seg: 14 }); head.scale.set(0.58, 0.28, 0.25); head.position.set(2.18, 2.35, 0); head.rotation.z = -0.55; g.add(head);
  for (const z of [-0.1, 0.1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 6), dk); e.position.set(1.98, 2.62, z); e.castShadow = true; g.add(e); }
  const mane = kit.box(0.1, 0.9, 0.12, dk, { center: true }); mane.position.set(1.28, 2.18, 0); mane.rotation.z = -0.9; g.add(mane);
  const tail = kit.cyl(0.02, 0.12, 1.0, dk, { seg: 8 }); tail.position.set(-1.55, 1.7, 0); tail.rotation.z = 0.45; g.add(tail);
  const legs = [];
  for (const [x, z, ph] of [[0.95, 0.24, 0], [0.95, -0.24, Math.PI], [-0.95, 0.24, Math.PI], [-0.95, -0.24, 0]]) {
    const leg = new THREE.Group(); leg.position.set(x, 1.2, z);
    const up = kit.cyl(0.1, 0.14, 0.62, brown, { seg: 8 }); up.position.y = -0.62; leg.add(up);
    const lo = kit.cyl(0.07, 0.09, 0.62, brown, { seg: 8 }); lo.position.y = -1.2; leg.add(lo);
    const hf = kit.cyl(0.1, 0.11, 0.1, dk, { seg: 8 }); hf.position.y = -1.22; leg.add(hf);
    g.add(leg); legs.push({ leg, ph });
  }
  outline(g, [[[-1.55, 1.5], [-0.5, 2.0], [0.9, 2.05], [1.55, 2.6], [2.35, 2.55], [2.7, 2.1], [2.3, 2.0], [1.7, 1.8], [1.6, 1.2], [0.6, 0.9], [-0.6, 0.95], [-1.5, 1.1], [-1.55, 1.5]],
    [[0.95, 1.2], [0.95, 0.1]], [[0.75, 1.1], [0.75, 0.1]], [[-0.95, 1.2], [-0.95, 0.1]], [[-1.15, 1.2], [-1.15, 0.1]], [[-1.55, 1.7], [-1.95, 0.9]]], 0.3);   // силуэт лошади на чертеже
  g.userData.legs = legs;
  return g;
}
function arba() {
  const g = new THREE.Group();
  const wood = M('wood_dark', { repeat: [1, 1] }), lw = M('wood_light', { repeat: [1, 1] });
  const bed = kit.box(2.6, 0.12, 1.6, lw); bed.position.y = 0.95; g.add(bed);
  for (const z of [-0.8, 0.8]) { const s = kit.box(2.6, 0.55, 0.08, wood); s.position.set(0, 1.07, z); g.add(s); }
  const back = kit.box(0.08, 0.55, 1.6, wood); back.position.set(-1.3, 1.07, 0); g.add(back);
  const hay = kit.box(2.2, 0.5, 1.4, M('hay', { repeat: [2, 1] })); hay.position.set(0, 1.07, 0); g.add(hay);
  const wheels = [];
  for (const z of [-0.95, 0.95]) {
    const w = new THREE.Group(); w.position.set(0, 0.9, z);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.07, 8, 40), wood.clone()); rim.castShadow = true; w.add(rim);
    const sp = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; sp.push(kit.bar(P3(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0), P3(-Math.cos(a) * 0.88, -Math.sin(a) * 0.88, 0), 0.07, true)); }
    w.add(kit.merged(sp, wood.clone())); const hub = kit.cyl(0.14, 0.14, 0.2, wood, { seg: 10, center: true }); hub.rotation.x = Math.PI / 2; w.add(hub);
    g.add(w); wheels.push(w);
  }
  const ax = kit.cyl(0.05, 0.05, 2.1, wood, { seg: 8, center: true }); ax.rotation.x = Math.PI / 2; ax.position.y = 0.9; g.add(ax);
  for (const z of [-0.4, 0.4]) { const sh = kit.box(2.8, 0.07, 0.07, wood); sh.position.set(2.1, 1.0, z); g.add(sh); }
  g.userData.wheels = wheels;
  return g;
}
function s5(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([0.3, 1.5, 0], 8, { halfW: 5.4, halfH: 2.3 });
  ctx.env({ sky: ['#4a8ddb', '#e6e6d6', '#a9a064'], sun: P3(-0.5, 0.75, 0.6) });
  const R = ctx.root, V = 1.5;
  R.add(kit.ground('grass', 8 * 70, 0.22, { tint: '#d6c97e' }));
  R.add(kit.scrollGround('dirt_road', 120, 0.28, { speed: V, dir: [-1, 0], depth: 5.4, alongV: true }).translateY(0.01));
  const h = horse(); h.position.set(2.6, 0, 0); R.add(h);
  const a = arba(); a.position.set(-1.5, 0, 0); R.add(a);
  // сбруя
  const strap = kit.box(2.0, 0.05, 0.05, STD({ color: '#1f1812' })); strap.position.set(1.6, 1.42, 0.26); R.add(strap); strap.userData.bp = 'hide';
  const run = [];
  for (let i = 0; i < 9; i++) { const r = kit.rock({ s: 0.18 + (i % 3) * 0.06, seed: i + 2 }); r.position.set(0, 0, 1.6 + (i % 3) * 0.7); R.add(r); run.push([r, i * 4.1]); }
  for (let i = 0; i < 7; i++) { const b = kit.bush({ s: 0.9, seed: 7 + i, color: '#8a9a4a' }); b.position.set(0, 0, -3.4 - (i % 2) * 1.5); R.add(b); run.push([b, i * 5.3]); }
  // юрта вдали
  const yurt = new THREE.Group(); yurt.userData.bp = 'hide';
  const yw = kit.cyl(3.2, 3.2, 2.4, M('#efe8d8', { rough: 0.9 }), { seg: 24 }); yurt.add(yw);
  const yr = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.8, 24), STD({ color: '#f4efe2', roughness: 0.85 })); yr.position.y = 3.3; yr.castShadow = true; yurt.add(yr);
  const door = kit.box(1.0, 1.8, 0.1, STD({ color: '#6b3d2a' })); door.position.set(0, 0, 3.2); yurt.add(door);
  yurt.position.set(-9, 0, -11); R.add(yurt);
  R.add(kit.treesScatter({ minX: -80, maxX: 80, minZ: -90, maxZ: -24, exclude: () => false }, 18, 12, { h: [5, 8] }));
  const sign = kit.signBoard('1 а.к. ≈ 736 Вт', { w: 3.4, h: 1.15, post: 0.9 }); sign.position.set(-4.2, 0, 3.6); sign.rotation.y = 0.2; R.add(sign);
  ctx.side('b', [[P3(1.0, 3.6, 0.2), P3(4.4, 3.6, 0.2)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.1 });
  ctx.side('a', [[P3(-0.1, 1.05, 1.2), P3(2.6, 1.05, 1.2)]], { kind: 'vec', out: P3(0, 0, 1), labelOff: 0.12 });
  ctx.side('q', [[P3(-1.4, 2.7, 0.9)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    const ph = V * t / 0.9 * 1.0, sw = V * t * 2.2;
    a.userData.wheels.forEach((w) => { w.rotation.z = -ph; });
    h.userData.legs.forEach(({ leg, ph: p0 }) => { leg.rotation.z = Math.sin(sw + p0) * 0.42; });
    h.position.y = Math.abs(Math.sin(sw)) * 0.03;
    run.forEach(([o, x0]) => { o.position.x = mod(x0 - V * t + 20, 40) - 20; });
  });
}

export const SCENES = { 1: s1, 2: s2, 3: s3, 4: s4, 5: s5 };
