/* 24 мысалдың 3D сахнасы. Әр сахна өзінше: газ баллоны, су құмырасы, таразы, термометрлер, шар, разрядты түтік, поршень… */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const { mat: M, clamp, lerp, smooth, stage, gas, glassBox, glassCyl, glassSphere, beaker, thermometer, gauge, molModel, phaseOf, arrow3, METAL, rng, chip, steps } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const dirOf = (u) => (((u % 2) + 2) % 2 < 1 ? 1 : -1);
const fold = (u) => { const m = ((u % 2) + 2) % 2; return m <= 1 ? m : 2 - m; };

/** тік жазықтық (алдынан көрініс): орталық, шама, жартылай ені/биіктігі */
function setup(ctx, o = {}) {
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  const c = P3(o.cx ?? 0, o.cy ?? 3.2, 0);
  ctx.focus(c, 10, { halfW: 5, halfH: 4 });
  ctx.f.bp = { center: c.clone().add(P3(0, 0, 0.4)), halfW: 5.2, halfH: 4.2 };
  ctx.fit = true; ctx.fitOpts = { padX: o.padX ?? 1.6, padY: o.padY ?? 1.0 };
  ctx.view({ endPolar: o.polar ?? 66, turn: o.turn ?? 12 });
  return o.stage === false ? null : stage(ctx, Object.assign({ d: 14 }, o.stage || {}));
}
const tag = (ctx, id, p, o = {}) => ctx.side(id, [[p]], Object.assign({ kind: 'tag' }, o));
const seg = (ctx, id, a, b, out, o = {}) => ctx.side(id, [Object.assign({ pts: [a, b], out }, o.path || {})], Object.assign({ kind: 'seg', labelOff: 0.12, dim: 0.1 }, o));
const vec = (ctx, id, a, b, o = {}) => ctx.side(id, [[a, b]], Object.assign({ kind: 'vec', out: P3(0, 1, 0), labelOff: 0.09, outBp: P3(0, 0, 1), dim: 0.12 }, o));
const sph = (r, c, o = {}) => kit.sphere(r, M(c, Object.assign({ rough: 0.25, phys: { clearcoat: 1, clearcoatRoughness: 0.1 } }, o)), { seg: 28 });
const label = (ctx, text, color, p, kind = 'chip') => { const l = chip(ctx, text, color, kind); l.anchor.copy(p); return l; };
const showAt = (l, t, t0 = 0) => { if (t >= t0) l.show(t); else l.hide(); };
const bubble = (R, x, y, r, sp, n, seed, opts = {}) => {
  const b = glassSphere(r); b.position.set(x, y, 0); R.add(b);
  const h = r * 0.5, g = gas({ species: sp, n, s: opts.s ?? 0.18, seed, speed: opts.speed ?? 1.6, color: opts.color, box: [x - h, x + h, y - h, y + h, -h, h] }); R.add(g.group);
  return g;
};
// термометр → мәннің орны
const thPos = (th, v, dx = 0) => P3(th.position.x + dx, th.y(v), th.position.z + 0.25);

// ───────────────────────── 1. Баллондағы газ (ν = 20 моль) ─────────────────────────
function ex1(ctx) {
  setup(ctx, { cy: 3.4, hw: 7.2, hh: 4.8, stage: { sky: 'blue' } });
  const R = ctx.root;
  const cy = glassCyl(1.6, 5.4, { opacity: 0.18 }); R.add(cy);
  const d = kit.disk(1.9, 0.2, '#8f99a6'); R.add(d);
  const cap = kit.cyl(1.0, 1.15, 0.5, METAL('#aeb6c2', 0.3), { seg: 28 }); cap.position.y = 5.4; R.add(cap);
  const vb = kit.box(0.9, 0.5, 0.5, METAL('#d6a64a', 0.3)); vb.position.set(0, 5.9, 0); vb.userData.bp = 'hide'; R.add(vb);
  const wh = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.07, 8, 24).rotateX(Math.PI / 2), METAL('#c0392b', 0.4)); wh.position.set(0, 6.4, 0); wh.userData.bp = 'hide'; R.add(wh);
  const g = gas({ species: ['N2', 'O2', 'H2O'], n: 36, s: 0.2, seed: 2, speed: 1.6, box: [-1.05, 1.05, 0.3, 5.2, -1.05, 1.05] }); R.add(g.group);
  const ga = gauge(0.95, { min: 0, max: 10, major: 5, minor: 2, title: 'p', unit: 'атм', value: (t) => 6 + 0.1 * Math.sin(t * 4) }); ga.position.set(3.9, 3.0, 0.2); R.add(ga);
  R.add(kit.pipe(P3(1.5, 1.0, 0), P3(3.9, 1.0, 0), 0.07), kit.pipe(P3(3.9, 1.0, 0), P3(3.9, 2.0, 0.1), 0.07));
  tag(ctx, 'r', P3(-3.4, 3.0, 0)); tag(ctx, 'q', P3(0, 7.5, 0));
  const lN = label(ctx, 'газ молекулалары', '#29C5F6', P3(-3.4, 4.5, 0));
  ctx.update((dt, t) => { g.update(t); ga.tick(t); showAt(lN, t, 3.5); });
}

// ───────────────────────── 2. Су құмырасы (m = 1 кг) ─────────────────────────
function ex2(ctx) {
  setup(ctx, { cy: 2.8, hw: 7.4, hh: 4.2, stage: { sky: 'sun', bench: 'kitchen_tiles', benchTint: '#f4f7f9', wallTint: '#f7ecd0' } });
  const R = ctx.root;
  const sc = kit.box(5.0, 0.55, 3.6, METAL('#dfe5ec', 0.3)); R.add(sc);
  const disp = kit.box(2.0, 0.34, 0.06, new THREE.MeshBasicMaterial({ color: '#1f3b2a' }), { center: true }); disp.position.set(0, 0.28, 1.83); disp.userData.bp = 'hide'; R.add(disp);
  const jug = beaker(1.5, 4.6, 3.5, '#4aa8e8'); jug.position.set(0, 0.55, 0); R.add(jug);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 10, 28, Math.PI), kit.glassMat({ opacity: 0.5 })); hd.position.set(1.5, 2.9, 0); hd.rotation.z = -Math.PI / 2; hd.userData.bp = 'hide'; R.add(hd);
  const g = bubble(R, 4.2, 2.9, 1.6, 'H2O', 10, 8, { s: 0.2, speed: 1.2 });
  const bt = label(ctx, 'H₂O молекулалары', '#4aa8e8', P3(4.2, 5.2, 0));
  tag(ctx, 'r', P3(0, 0.3, 2.9)); tag(ctx, 'a', P3(4.2, 0.6, 0)); tag(ctx, 'q', P3(-2.9, 3.8, 0));
  ctx.update((dt, t) => { g.update(t); showAt(bt, t, 3); jug.setLevel(3.5 + 0.03 * Math.sin(t * 2)); });
}

// ───────────────────────── 3. Азот молекуласының массасы ─────────────────────────
function ex3(ctx) {
  setup(ctx, { cy: 4.0, hw: 8.0, hh: 5.4, size: 17, stage: { sky: 'mint', wallTint: '#e5f3ea' } });
  const R = ctx.root;
  const bal = kit.balanceScale({ arm: 3.6, h: 4.6 }); R.add(bal);
  const mol = molModel('N2', { s: 0.78 }); R.add(mol);
  const qb = kit.box(1.5, 1.5, 1.5, M('#fff7e0', { rough: 0.5, map: kit.canvasTex((c, w, h) => { c.fillStyle = '#fff7e0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e0572b'; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#e0572b'; c.font = '800 330px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2 + 18); }, 256, 256) })); R.add(qb);
  const jar = glassCyl(1.1, 2.3, { opacity: 0.2 }); jar.position.set(-6.4, 0.0, 0.6); R.add(jar);
  const jg = gas({ species: 'N2', n: 9, s: 0.17, seed: 6, speed: 1.2, box: [-7.1, -5.7, 0.3, 2.1, -0.1, 1.3] }); R.add(jg.group);
  const jl = label(ctx, 'N₂ · 1 моль', '#3563e8', P3(-6.4, 3.2, 0.6));
  tag(ctx, 'r', P3(-6.4, 4.2, 0.6)); tag(ctx, 'q', P3(3.6, 6.4, 0));
  const ml = label(ctx, '1 молекула', '#3563e8', P3(-3.6, 8.6, 0));
  ctx.update((dt, t) => {
    const ang = 0.22 + 0.02 * Math.sin(t * 1.6); bal.update(ang * smooth(t / 1.2) * 0.35);
    mol.position.copy(bal.panL.position).add(P3(0, 0.95, 0)); mol.spin(t, 0.8);
    qb.position.copy(bal.panR.position).add(P3(0, 0.07 + 0.0, 0)); jg.update(t); showAt(jl, t, 2.2); showAt(ml, t, 3);
    ml.anchor.copy(bal.panL.position).add(P3(0, 2.6, 0));
  });
}

// ───────────────────────── 4. Текше ыдыс (a = 0,2 м) ─────────────────────────
function ex4(ctx) {
  setup(ctx, { cy: 2.6, hw: 7.0, hh: 4.2, stage: { sky: 'lilac', wallTint: '#ece6f6' } });
  const R = ctx.root, a = 4.2;
  const b = glassBox(a, a, a); R.add(b);
  const g = gas({ species: ['He', 'N2'], n: 56, s: 0.17, seed: 5, speed: 1.7, box: [-a / 2 + 0.05, a / 2 - 0.05, 0.2, a - 0.05, -a / 2 + 0.05, a / 2 - 0.05] }); R.add(g.group);
  ctx.side('c', [{ pts: [P3(-a / 2, 0, a / 2), P3(a / 2, 0, a / 2)], out: P3(0, -0.4, 1) }, { pts: [P3(a / 2, 0, a / 2), P3(a / 2, 0, -a / 2)], out: P3(1, -0.2, 0.4) }, { pts: [P3(-a / 2, 0, a / 2), P3(-a / 2, a, a / 2)], out: P3(-1, 0, 0.5) }], { kind: 'seg', labelOff: 0.1, dim: 0.1 });
  tag(ctx, 'r', P3(-4.0, 3.0, 0)); tag(ctx, 'q', P3(4.0, 3.0, 0));
  ctx.update((dt, t) => g.update(t));
}

// ───────────────────────── 5. Мыстағы еркін электрондар ─────────────────────────
function ex5(ctx) {
  setup(ctx, { cy: 3.2, hw: 7.0, hh: 4.4, stage: { sky: 'peach', wallTint: '#f6e8d9' } });
  const R = ctx.root, n = 5, sp = 0.86;
  const grp = new THREE.Group(); grp.position.set(0, 2.5, 0); R.add(grp);
  const lat = kit.cuLattice(n, sp, 0.3); grp.add(lat);
  const px = new THREE.Mesh(new THREE.BoxGeometry(n * sp, n * sp, n * sp), new THREE.MeshBasicMaterial({ visible: false })); px.userData.bp = 'fill'; grp.add(px);
  const h = n * sp / 2;
  const sh = kit.box(n * sp + 0.5, 0.16, n * sp + 0.5, METAL('#d9d4cb', 0.4)); sh.position.set(0, -2.2 - 0.0, 0); grp.add(sh);
  const e = gas({ species: 'e', n: 70, s: 0.13, seed: 17, speed: 3.0, color: '#ffe14d', box: [-h, h, -h, h, -h, h] }); grp.add(e.group);
  const lc = label(ctx, 'Cu атомдары', '#d9894a', P3(0, 5.6, 0)), le = label(ctx, 'еркін электрондар', '#ffe14d', P3(-3.6, 2.7, 0));
  tag(ctx, 'a', P3(-3.6, 0.9, 0)); tag(ctx, 'r', P3(3.6, 0.9, 0)); tag(ctx, 'q', P3(3.4, 5.0, 0));
  ctx.update((dt, t) => { lat.tick(t); e.update(t); showAt(lc, t, 2); showAt(le, t, 3.2); });
}

// ───────────────────────── 6–8. Температура шкалалары (К және °C) ─────────────────────────
function thermoEx(ctx, o) {
  setup(ctx, { cy: 3.6, hw: 6.6, hh: 5.0, size: 16, stage: o.stage });
  const R = ctx.root, h = 7.6;
  const th = thermometer({ h, w: 3.4, lo: o.lo, hi: o.hi, scales: [
    { lo: o.klo, hi: o.khi, step: o.kstep, side: 'L', unit: 'К', color: '#6a3fd0', map: (k) => k - 273 },
    { lo: o.lo + (o.cstart ?? 0), hi: o.hi, step: o.cstep, side: 'R', unit: '°C', color: '#1b2230' }], marks: o.marks, value: (t) => lerp(o.from, o.val, smooth((t - 1.2) / 3.5)) });
  th.position.set(o.x ?? 0, 0, 0); R.add(th);
  const bs = kit.disk(1.2, 0.2, '#8f99a6'); bs.position.x = th.position.x; R.add(bs);
  ctx.update((dt, t) => th.tick(t));
  return th;
}
function ex6(ctx) {
  const th = thermoEx(ctx, { lo: -273, hi: -263, klo: 0, khi: 10, kstep: 1, cstep: 1, from: -273, val: -269, cstart: 0, marks: [{ v: -273, color: '#2f8bd8' }], stage: { sky: 'sea', wallTint: '#dff0f6' } });
  const R = ctx.root;
  const dw = kit.cyl(1.5, 1.5, 3.4, METAL('#c8d0da', 0.25), { seg: 36 }); dw.position.set(-4.3, 0, 0); R.add(dw);
  const fr = kit.cyl(1.52, 1.52, 1.4, M('#ffffff', { transparent: true, opacity: 0.55, rough: 0.9 }), { seg: 36 }); fr.position.set(-4.3, 0, 0); fr.userData.bp = 'hide'; R.add(fr);
  const lid = kit.cyl(1.0, 1.1, 0.35, METAL('#7e8896', 0.4), { seg: 28 }); lid.position.set(-4.3, 3.4, 0); R.add(lid);
  const lh = label(ctx, 'сұйық гелий (4 К)', '#2f8bd8', P3(-4.3, 4.9, 0));
  const y = th.y(-269);
  tag(ctx, 'b', P3(-2.7, y, 0.4)); tag(ctx, 'q', P3(2.8, y, 0.4));
  ctx.update((dt, t) => showAt(lh, t, 2.5));
}
function ex7(ctx) {
  const th = thermoEx(ctx, { lo: 0, hi: 40, klo: 273, khi: 313, kstep: 5, cstep: 5, from: 0, val: 17, marks: [], x: 1.0, stage: { sky: 'sun', wallTint: '#f7ecd0' } });
  const R = ctx.root;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.6, 28, 20), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); sun.position.set(-5.6, 6.2, -2); sun.userData.bp = 'hide'; sun.userData.noFit = true; R.add(sun);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false })); halo.position.copy(sun.position); halo.userData.bp = 'hide'; halo.userData.noFit = true; R.add(halo);
  const y = th.y(17);
  tag(ctx, 'b', P3(4.0, y, 0.4)); tag(ctx, 'q', P3(-2.0, y, 0.4));
  ctx.update((dt, t) => { halo.scale.setScalar(1 + 0.05 * Math.sin(t * 2)); });
}
function ex8(ctx) {
  const th = thermoEx(ctx, { lo: -40, hi: 10, klo: 233, khi: 283, kstep: 10, cstep: 10, from: 0, val: -27, marks: [{ v: 0, color: '#2f8bd8' }], x: 0.5, stage: { sky: 'sea', wallTint: '#e0f1fa', floorTint: '#e8f4ff', benchTint: '#e8f1f8' } });
  const R = ctx.root;
  const sn = kit.snow([-8, 8, 0, 10, -2, 3], 90, 9); R.add(sn);
  const ic = kit.iceCubes(7, [-6.5, -3.6, 0.3, 0.9, -1, 1.5], 12); R.add(ic);
  const y = th.y(-27);
  tag(ctx, 'b', P3(3.6, y, 0.4)); tag(ctx, 'q', P3(-2.6, y, 0.4));
  ctx.update((dt, t) => sn.tick(t));
}

// ───────────────────────── 9. T = 8t ─────────────────────────
function ex9(ctx) {
  setup(ctx, { cy: 3.9, hw: 6.8, hh: 5.2, size: 16, stage: { sky: 'lilac', wallTint: '#ece6f6' } });
  const R = ctx.root, h = 8.2, hi = 340;
  const mkT = (x, unit, col, val) => { const t = thermometer({ h, w: 3.0, lo: 0, hi, step: 40, scales: [{ lo: 0, hi, step: 40, side: 'R', unit, color: col }], value: (tt) => val * smooth((tt - 1.0) / 4) }); t.position.set(x, 0, 0); R.add(t); const b = kit.disk(1.1, 0.2, '#8f99a6'); b.position.x = x; R.add(b); return t; };
  const tk = mkT(-2.4, 'К', '#6a3fd0', 312), tc = mkT(2.4, '°C', '#1b2230', 39);
  const y0 = tk.y(0), y1 = tk.y(312), y2 = tk.y(39);
  ctx.side('a', [{ pts: [P3(-4.1, y0, 0.2), P3(-4.1, y1, 0.2)], out: P3(-1, 0, 0), dim: 0.1 }, { pts: [P3(0.6, y0, 0.2), P3(0.6, y2, 0.2)], out: P3(-1, 0, 0), dim: 0.1 }], { kind: 'seg', labelOff: 0.12 });
  tag(ctx, 'q', P3(4.9, y2 + 0.4, 0.4));
  const x8 = label(ctx, '× 8', '#FFB020', P3(0, (y1 + y2) / 2, 0.4));
  ctx.update((dt, t) => { tk.tick(t); tc.tick(t); showAt(x8, t, 5); });
}

// ───────────────────────── 10. Белгісіз термометр ─────────────────────────
function ex10(ctx) {
  setup(ctx, { cy: 4.6, hw: 6.8, hh: 5.8, size: 17, stage: { sky: 'mint', wallTint: '#e5f3ea' } });
  const R = ctx.root, h = 9.2;
  const th = thermometer({ h, w: 3.8, lo: -10, hi: 110, scales: [
    { lo: 0, hi: 100, step: 10, side: 'L', unit: '°C', color: '#1b2230' },
    { lo: 10, hi: 70, step: 10, side: 'R', unit: '°X', color: '#b5330f', map: (x) => (x - 10) / 0.6 }], marks: [{ v: 0, color: '#2f8bd8' }, { v: 100, color: '#e0572b' }], value: (t) => 10 * smooth((t - 1) / 3) });
  th.position.set(0.4, 0, 0); R.add(th); const b = kit.disk(1.2, 0.2, '#8f99a6'); b.position.x = 0.4; R.add(b);
  tag(ctx, 'c', P3(3.7, th.y(0) - 0.2, 0.4)); tag(ctx, 'r', P3(3.7, th.y(100), 0.4)); tag(ctx, 'b', P3(-3.4, th.y(10) + 0.3, 0.4)); tag(ctx, 'q', P3(3.7, th.y(10) + 0.5, 0.4));
  ctx.update((dt, t) => th.tick(t));
}

// ───────────────────────── 11. Сутегі шары ─────────────────────────
function ex11(ctx) {
  setup(ctx, { cy: 3.8, hw: 7.2, hh: 5.2, size: 16, stage: false });
  const R = ctx.root;
  ctx.env({ sky: ['#5fa8ec', '#dcecf8', '#8fb26a'], fog: null, sunI: 2.4, hemiI: 1.0, envI: 0.8, envLights: true });
  R.add(kit.ground('grass', 400, 0.12));
  const bl = new THREE.Group(); R.add(bl);
  const sh = glassSphere(2.4, { opacity: 0.28, color: '#ff8a7a' }); sh.position.y = 3.6; bl.add(sh);
  const kn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 14).rotateX(Math.PI), kit.glassMat({ color: '#ff6a5a', opacity: 0.8 })); kn.position.y = 1.1; kn.userData.bp = 'hide'; bl.add(kn);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6).translate(0, -0.55, 0), new THREE.MeshBasicMaterial({ color: '#555' })); str.position.y = 1.0; str.userData.bp = 'hide'; bl.add(str);
  const g = gas({ species: 'H2', n: 34, s: 0.17, seed: 14, speed: 3.2, box: [-1.2, 1.2, 2.4, 4.8, -1.2, 1.2] }); bl.add(g.group);
  const wt = kit.weight(0.5, 0.45); wt.position.set(0, 0, 0); R.add(wt);
  vec(ctx, 'b', P3(0.5, 3.6, 2.7), P3(4.2, 3.6, 2.7)); tag(ctx, 'r', P3(-3.6, 5.6, 0)); tag(ctx, 'q', P3(0, 6.9, 0));
  const lh = label(ctx, 'сутегі H₂', '#6fb6ff', P3(-3.6, 3.4, 0));
  ctx.update((dt, t) => { g.update(t); bl.position.y = 0.12 * Math.sin(t * 1.1); showAt(lh, t, 2.5); });
}

// ───────────────────────── 12. Газ ыдысы және жылдамдық «?» ─────────────────────────
function ex12(ctx) {
  setup(ctx, { cy: 3.2, hw: 7.0, hh: 4.6, stage: { sky: 'blue', bench: 'wood_dark', wallTex: 'chalkboard', wallTint: '#ffffff' } });
  const R = ctx.root;
  const jar = glassCyl(2.0, 4.6, { opacity: 0.18 }); R.add(jar);
  const d = kit.disk(2.3, 0.2, '#8f99a6'); R.add(d);
  const lid = kit.cyl(2.12, 2.12, 0.4, METAL('#aeb6c2', 0.3), { seg: 36 }); lid.position.y = 4.6; R.add(lid);
  const g = gas({ species: 'X', n: 40, s: 0.2, seed: 33, speed: 2.0, color: '#2dd4bf', box: [-1.4, 1.4, 0.3, 4.4, -1.4, 1.4] }); R.add(g.group);
  const ga = gauge(0.9, { min: 0, max: 20, major: 4, minor: 5, title: 'p', unit: '×10⁴ Па', value: (t) => 11 + 0.15 * Math.sin(t * 5) }); ga.position.set(4.4, 3.2, 0.2); R.add(ga);
  R.add(kit.pipe(P3(0, 5.0, 0), P3(0, 5.6, 0), 0.07), kit.pipe(P3(0, 5.6, 0), P3(4.4, 5.6, 0), 0.07), kit.pipe(P3(4.4, 5.6, 0), P3(4.4, 4.1, 0.1), 0.07));
  tag(ctx, 'r', P3(-3.8, 2.4, 0)); tag(ctx, 'a', P3(4.4, 0.9, 0));
  vec(ctx, 'q', P3(-0.6, 2.2, 2.1), P3(1.5, 3.4, 2.1), { out: P3(0, 1, 0) });
  ctx.update((dt, t) => { g.update(t); ga.tick(t); });
}

// ───────────────────────── 13–14. Разрядты түтіктер ─────────────────────────
function tubeEx(ctx, o) {
  setup(ctx, { cy: 3.2, hw: 7.6, hh: 4.4, size: 16, stage: o.stage });
  const R = ctx.root, L = 7.2;
  const scr = kit.box(10.6, 5.2, 0.3, M('#151827', { rough: 0.85 })); scr.position.set(0, 0.5, -1.7); scr.userData.bp = 'hide'; R.add(scr);
  const tb = kit.dischargeTube({ len: L, r: 0.8, color: o.glow }); tb.position.set(0, 3.0, 0); R.add(tb);
  const g = gas({ species: o.sp, n: 34, s: 0.16, seed: o.seed, speed: o.speed, tumble: 0, box: [-L / 2 + 0.2, L / 2 - 0.2, 2.45, 3.55, -0.5, 0.5] }); R.add(g.group);
  for (const sx of [-1, 1]) { const st = kit.stand(2.6); st.position.set(sx * 3.2, 0.0, 0); R.add(st); const cl = kit.box(0.5, 0.18, 0.5, METAL('#7e8896', 0.4), { center: true }); cl.position.set(sx * 3.2, 2.35, 0); cl.userData.bp = 'hide'; R.add(cl); }
  const th = thermometer({ h: 4.2, w: 2.2, lo: o.tlo, hi: o.thi, step: o.tstep, unit: '°C', value: (t) => lerp(o.tlo + 5, o.tval, smooth((t - 1) / 3)) }); th.position.set(-6.2, 0, 0.5); R.add(th);
  const lh = label(ctx, o.name, o.lcol, P3(0, 5.3, 0));
  tag(ctx, 'b', P3(-6.2, 5.2, 1.1)); tag(ctx, 'q', P3(3.4, 5.6, 0));
  return { tb, g, th, lh };
}
function ex13(ctx) {
  const o = tubeEx(ctx, { sp: 'Ar', seed: 3, speed: 2.0, glow: '#b266ff', name: 'аргон Ar', lcol: '#27d3d8', tlo: 0, thi: 60, tstep: 10, tval: 27, stage: { sky: 'lilac', bench: 'concrete', benchTint: '#e8e4f0', wallTint: '#ece6f6' } });
  ctx.update((dt, t) => { o.g.update(t); o.tb.flicker(t); o.th.tick(t); showAt(o.lh, t, 2.2); });
}
function ex14(ctx) {
  const o = tubeEx(ctx, { sp: 'He', seed: 5, speed: 3.6, glow: '#ff7aa8', name: 'гелий He', lcol: '#b88cff', tlo: 0, thi: 700, tstep: 100, tval: 567, stage: { sky: 'peach', wallTint: '#f6e0cf' } });
  const R = ctx.root, bn = kit.bunsen(0, 0, () => 1, { big: 1.15 }); bn.position.set(0, 0, 0); bn.scale.setScalar(1.05); R.add(bn);
  ctx.update((dt, t) => { o.g.update(t); o.tb.flicker(t, 1.2); o.th.tick(t); bn.tick(t); showAt(o.lh, t, 2.2); });
}

// ───────────────────────── 15–16. Поршень: температура ↓3 / ↑5 ─────────────────────────
function pistonEx(ctx, o) {
  setup(ctx, { cy: 3.2, hw: 7.8, hh: 4.6, size: 16, stage: o.stage });
  const R = ctx.root;
  const T = (t) => lerp(o.T0, o.T1, smooth((t - o.ts) / 6));
  const rig = kit.pvt(ctx, { x: -0.6, T, h: () => 2.4, Tref: o.T0, href: 2.4, pRef: o.p0, speed: 1.5, gaugeMax: o.gmax, gMajor: o.gmaj, gMinor: o.gmin, n: 30, s: 0.17, tLo: 0, tHi: o.thi, tStep: 100, flame: o.flame, gaugeUnit: 'p ∝ T' });
  if (o.ice) { const ic = kit.iceCubes(8, [-2.6, 1.8, 0.28, 0.9, -1.4, 1.6], 6); R.add(ic); }
  tag(ctx, 'b', P3(rig.x - rig.W / 2 - 2.0, 6.0, 0.6)); tag(ctx, 'q', P3(rig.gx, rig.gy + 2.6, 0.6));
  return rig;
}
function ex15(ctx) { pistonEx(ctx, { T0: 300, T1: 100, ts: 2.0, p0: 3, gmax: 4, gmaj: 4, gmin: 5, thi: 400, ice: true, stage: { sky: 'sea', wallTint: '#dff0f6' } }); }
function ex16(ctx) { pistonEx(ctx, { T0: 100, T1: 500, ts: 2.0, p0: 1, gmax: 6, gmaj: 6, gmin: 5, thi: 600, flame: (t) => smooth((t - 1.5) / 3), stage: { sky: 'sun', wallTint: '#f7ecd0' } }); }

// ───────────────────────── 17–18. Жылдамдығы белгілі молекула ─────────────────────────
function moleculeEx(ctx, o) {
  setup(ctx, { cy: 3.6, hw: 7.4, hh: 4.6, size: 16, stage: o.stage });
  const R = ctx.root;
  const m = molModel(o.name, { s: o.s }); R.add(m);
  const ghosts = [0.34, 0.2, 0.1].map((op, i) => { const gm = kit.ghostify(molModel(o.name, { s: o.s }), op); gm.position.set(-(i + 1) * o.gap, 0, 0); R.add(gm); return gm; });
  const d = kit.disk(1.7, 0.14); d.position.set(0, 0, 0); R.add(d);
  { // сызба: екі атомның контуры (3D көріністе көрінбейді — layers 5)
    const X = [], r = o.s * 0.85, cx = r * 0.72, seg = 56;
    for (const s of [-1, 1]) for (let i = 0; i < seg; i++) { const p = (k) => 2 * Math.PI * k / seg, q0 = p(i), q1 = p(i + 1); if ((cx + r * Math.cos((q0 + q1) / 2)) < 0) continue; X.push(s * (cx + r * Math.cos(q0)), r * Math.sin(q0), 0, s * (cx + r * Math.cos(q1)), r * Math.sin(q1), 0); }
    X.push(0, -Math.sqrt(r * r - cx * cx), 0, 0, Math.sqrt(r * r - cx * cx), 0);
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial()); bm.layers.set(5); bm.userData.bpExtra = X; bm.position.set(0, 3.2, 0); R.add(bm);
  }
  const L = o.alen;
  vec(ctx, 'b', P3(-L / 2, 6.6, 0.6), P3(L / 2, 6.6, 0.6)); tag(ctx, 'a', P3(-4.6, 1.2, 0.8)); tag(ctx, 'q', P3(5.0, 3.4, 0));
  const nm = label(ctx, o.chipText, o.col, P3(-4.6, 2.2, 0.8));
  if (o.zig) { const R2 = rng(9); const pts = [P3(-7, 1.3, 0.5)]; for (let i = 0; i < 9; i++) { const p = pts[pts.length - 1]; pts.push(P3(p.x + 0.8 + R2() * 0.6, Math.max(0.5, 1.3 + R2() * 4 - 1.0), 0.5)); } const tr = kit.trailLine(pts, '#FF5A5F', { width: 3, glow: 8 }); R.add(tr); ctx.update((dt, t) => tr.set(clamp(t / 5))); }
  ctx.update((dt, t) => {
    m.position.set(0.6 * Math.sin(t * 0.8), 3.2 + 0.2 * Math.sin(t * 1.6), 0); m.spin(t, 1.6);
    ghosts.forEach((g, i) => { g.position.set(m.position.x - (i + 1) * o.gap, m.position.y, 0); g.spin(t - (i + 1) * 0.05, 1.6); });
    showAt(nm, t, 2.4);
  });
}
function ex17(ctx) { moleculeEx(ctx, { name: 'N2', s: 1.25, gap: 1.6, alen: 3.0, chipText: 'N₂ молекуласы', col: '#3563e8', stage: { sky: 'blue', wallTex: 'chalkboard', wallTint: '#ffffff' } }); }
function ex18(ctx) { moleculeEx(ctx, { name: 'O2', s: 1.2, gap: 2.3, alen: 5.8, chipText: 'O₂ молекуласы', col: '#ee2d2b', zig: true, stage: { sky: 'mint', bench: 'concrete', wallTint: '#e5f3ea' } }); }

// ───────────────────────── 19. O₂ және H₂ жарысы ─────────────────────────
function ex19(ctx) {
  setup(ctx, { cy: 3.6, hw: 8.2, hh: 4.6, size: 17, stage: { sky: 'lilac', wallTint: '#ece6f6' } });
  const R = ctx.root, L = 11.0;
  const tube = (y) => { const g = glassCyl(1.3, L, { opacity: 0.2 }); g.rotation.z = Math.PI / 2; g.position.set(L / 2, y, 0); R.add(g); return g; };
  tube(1.3); tube(4.3);
  const mo = molModel('O2', { s: 0.8 }), mh = molModel('H2', { s: 0.8 }); R.add(mo, mh);
  const vO = 1.2, vH = 4.8, span = L - 3.4;
  const th = thermometer({ h: 3.6, w: 2.0, lo: 0, hi: 30, step: 10, unit: 'К', value: () => 14 }); th.position.set(7.4, 0, 0.5); R.add(th);
  tag(ctx, 'b', P3(7.4, 4.6, 0.6)); tag(ctx, 'a', P3(-3.8, 6.1, 0)); tag(ctx, 'r', P3(-3.8, -0.5, 0)); tag(ctx, 'q', P3(5.0, 7.0, 0));
  const aO = arrow3('#FF5A5F', { r: 0.07, head: 0.4, hr: 0.2 }), aH = arrow3('#29C5F6', { r: 0.07, head: 0.4, hr: 0.2 }); R.add(aO, aH);
  const lO = label(ctx, 'O₂', '#ee2d2b', P3(-6.8, 4.3, 0), 'letter'), lH = label(ctx, 'H₂', '#29C5F6', P3(-6.8, 1.3, 0), 'letter');
  ctx.update((dt, t) => {
    const xo = fold(vO * t / span) , xh = fold(vH * t / span), dO = dirOf(vO * t / span), dH = dirOf(vH * t / span);
    const px = (u) => -L / 2 + 1.7 + u * span;
    mo.position.set(px(xo), 4.3, 0); mh.position.set(px(xh), 1.3, 0); mo.spin(t, 0.7); mh.spin(t, 1.6);
    aO.place(P3(px(xo), 5.6, 0), P3(px(xo) + dO * 1.0, 5.6, 0)); aH.place(P3(px(xh), 2.6, 0), P3(px(xh) + dH * 4.0, 2.6, 0));
    lO.show(t); lH.show(t);
  });
}

// ───────────────────────── 20. Оттегі баллоны ─────────────────────────
function ex20(ctx) {
  setup(ctx, { cy: 3.4, hw: 7.8, hh: 4.8, size: 16, stage: { sky: 'blue', bench: 'concrete', benchTint: '#dfe6ee', wallTint: '#dfe9f2' } });
  const R = ctx.root;
  const tk = kit.tank({ r: 1.25, h: 5.4, color: '#2f6fd1' }); tk.position.set(-1.6, 0, 0); R.add(tk);
  const ga = gauge(0.95, { min: 0, max: 6, major: 6, minor: 5, title: 'p', unit: '×10⁵ Па', value: () => 4 }); ga.position.set(1.4, 4.4, 0.4); R.add(ga);
  R.add(kit.pipe(P3(-1.6, 6.6, 0), P3(-1.6, 7.4, 0), 0.08), kit.pipe(P3(-1.6, 7.4, 0), P3(1.4, 7.4, 0), 0.08), kit.pipe(P3(1.4, 7.4, 0), P3(1.4, 5.4, 0.2), 0.08));
  const th = thermometer({ h: 4.2, w: 2.2, lo: 250, hi: 400, step: 50, unit: 'К', value: () => 320 }); th.position.set(-4.5, 0, 0.5); R.add(th);
  const g = bubble(R, 4.6, 2.9, 1.7, 'O2', 9, 31, { s: 0.2, speed: 1.3 });
  const bt = label(ctx, 'O₂ молекулалары', '#ee2d2b', P3(4.6, 5.3, 0));
  tag(ctx, 'a', P3(1.4, 5.9, 0.4)); tag(ctx, 'b', P3(-4.5, 4.9, 0.6)); tag(ctx, 'r', P3(4.6, 0.6, 0)); tag(ctx, 'q', P3(-1.6, 8.3, 0));
  ctx.update((dt, t) => { g.update(t); showAt(bt, t, 2.5); });
}

// ───────────────────────── 21. Колба (3·10²² гелий атомы) ─────────────────────────
function ex21(ctx) {
  setup(ctx, { cy: 3.6, hw: 7.6, hh: 4.8, size: 16, stage: { sky: 'sun', bench: 'wood_dark', benchTint: '#e6d4c0', wallTint: '#f7ecd0' } });
  const R = ctx.root;
  const fk = kit.flask(2.0, 0.55, 1.4); fk.position.set(-1.2, 0.7, 0); R.add(fk);
  const rg = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.1, 8, 28).rotateX(Math.PI / 2), METAL('#4c5560', 0.5)); rg.position.set(-1.2, 0.7, 0); rg.userData.bp = 'hide'; R.add(rg);
  const st = kit.stand(6.2, 0.1, 1.0); st.position.set(-4.6, 0, -0.2); R.add(st);
  const arm = kit.box(3.6, 0.14, 0.14, METAL('#c6ccd4', 0.3)); arm.position.set(-4.6, 4.0, -0.2); arm.userData.bp = 'hide'; arm.translateX(1.8); R.add(arm);
  const g = gas({ species: 'He', n: 30, s: 0.18, seed: 22, speed: 2.4, box: [-2.7, 0.3, 1.0, 3.8, -1.5, 1.5] }); R.add(g.group);
  const ga = gauge(0.95, { min: 0, max: 2, major: 4, minor: 5, title: 'p', unit: '×10⁵ Па', value: () => 1 }); ga.position.set(4.6, 3.6, 0.2); R.add(ga);
  R.add(kit.pipe(P3(-1.2, 4.9, 0), P3(-1.2, 6.2, 0), 0.07), kit.pipe(P3(-1.2, 6.2, 0), P3(4.6, 6.2, 0), 0.07), kit.pipe(P3(4.6, 6.2, 0), P3(4.6, 4.7, 0.1), 0.07));
  const lh = label(ctx, 'гелий He', '#b88cff', P3(-1.2, 8.0, 0));
  tag(ctx, 'r', P3(-4.3, 1.2, 0.6)); tag(ctx, 'c', P3(2.4, 2.2, 0.6)); tag(ctx, 'a', P3(4.6, 1.6, 0.4)); tag(ctx, 'q', P3(-1.2, 9.0, 0));
  ctx.update((dt, t) => { g.update(t); showAt(lh, t, 2.4); });
}

// ───────────────────────── 22. Вентильді ыдыс ─────────────────────────
function ex22(ctx) {
  setup(ctx, { cy: 3.8, hw: 7.6, hh: 5.0, size: 16, stage: { sky: 'mint', wallTint: '#e5f3ea' } });
  const R = ctx.root, N = 36;
  const cy = glassCyl(1.9, 4.6, { opacity: 0.18 }); R.add(cy);
  const d = kit.disk(2.2, 0.2, '#8f99a6'); R.add(d);
  const lid = kit.cyl(1.95, 1.95, 0.4, METAL('#aeb6c2', 0.3), { seg: 36 }); lid.position.y = 4.6; R.add(lid);
  R.add(kit.pipe(P3(0, 5.0, 0), P3(0, 6.2, 0), 0.12), kit.pipe(P3(0, 6.2, 0), P3(1.4, 6.2, 0), 0.12));
  const vb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 12), METAL('#d6a64a', 0.3)); vb.position.set(0, 6.2, 0); vb.userData.bp = 'hide'; R.add(vb);
  const wh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 24).rotateX(Math.PI / 2), METAL('#c0392b', 0.4)); wh.position.set(0, 6.8, 0); wh.userData.bp = 'hide'; R.add(wh);
  const cnt = (t) => Math.round(N * (1 - 0.1 * smooth((t - 2.5) / 6)));
  const g = gas({ species: 'He', n: N, s: 0.19, seed: 41, speed: 2.1, box: [-1.3, 1.3, 0.3, 4.4, -1.3, 1.3] }); R.add(g.group);
  // шығып жатқан гелий ағыны (таза периодтық функция)
  const ns = 8, st = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#b88cff', roughness: 0.28, clearcoat: 1 }), ns); st.frustumCulled = false; st.userData.bp = 'hide'; R.add(st);
  const mm = new THREE.Matrix4();
  const ga = gauge(1.0, { min: 0, max: 1.5, major: 3, minor: 5, title: 'p', unit: '×10⁵ Па', value: (t) => 1.0 - 0.1 * smooth((t - 2.5) / 6) }); ga.position.set(5.0, 3.2, 0.2); R.add(ga);
  R.add(kit.pipe(P3(1.9, 1.0, 0), P3(5.0, 1.0, 0), 0.07), kit.pipe(P3(5.0, 1.0, 0), P3(5.0, 2.1, 0.1), 0.07));
  const th = thermometer({ h: 3.8, w: 2.0, lo: 0, hi: 50, step: 10, unit: '°C', value: () => 27 }); th.position.set(-5.4, 0, 0.5); R.add(th);
  tag(ctx, 'r', P3(-3.7, 4.4, 0)); tag(ctx, 'b', P3(-5.4, 4.6, 0.6)); tag(ctx, 'a', P3(5.0, 5.3, 0.4)); tag(ctx, 'p', P3(5.0, 1.0, 0.8)); tag(ctx, 'q', P3(2.4, 7.6, 0));
  ctx.update((dt, t) => {
    g.update(t); g.setVisibleCount(cnt(t)); ga.tick(t); th.tick(t);
    for (let i = 0; i < ns; i++) { const u = ((t * 0.55 + i / ns) % 1), op = t > 2.5 ? 1 : 0; mm.makeScale(op, op, op); mm.setPosition(1.4 + u * 2.6, 6.2 + 0.55 * Math.sin(u * 9 + i) * u, 0.1 * Math.sin(i)); st.setMatrixAt(i, mm); }
    st.instanceMatrix.needsUpdate = true;
  });
}

// ───────────────────────── 23. Сутегі + азот ─────────────────────────
function ex23(ctx) {
  setup(ctx, { cy: 3.2, hw: 7.4, hh: 4.4, size: 16, stage: { sky: 'peach', wallTint: '#f6e8d9' } });
  const R = ctx.root, W = 5.2, D = 3.4, H = 3.8;
  const b = glassBox(W, H, D); R.add(b);
  const g = gas({ species: [...Array(26).fill('H2'), 'N2', 'N2'], n: 28, s: 0.2, seed: 61, speed: 2.0, box: [-W / 2 + 0.06, W / 2 - 0.06, 0.2, H - 0.06, -D / 2 + 0.06, D / 2 - 0.06] }); R.add(g.group);
  const ga = gauge(1.1, { min: 0, max: 2, major: 4, minor: 5, title: 'p', unit: '×10⁵ Па', value: (t) => 1.4 + 0.02 * Math.sin(t * 5) }); ga.position.set(4.9, 3.6, 0.2); R.add(ga);
  R.add(kit.pipe(P3(W / 2, 1.4, 0), P3(4.9, 1.4, 0), 0.07), kit.pipe(P3(4.9, 1.4, 0), P3(4.9, 2.3, 0.1), 0.07));
  const l1 = label(ctx, 'H₂ — көп', '#aab7c9', P3(-3.9, 4.6, 0)), l2 = label(ctx, 'N₂ — аз', '#3563e8', P3(0.8, 5.5, 0));
  tag(ctx, 'a', P3(-4.8, 2.6, 0)); tag(ctx, 'c', P3(-4.8, 1.0, 0)); tag(ctx, 'q', P3(4.9, 5.7, 0.4));
  ctx.update((dt, t) => { g.update(t); ga.tick(t); showAt(l1, t, 2); showAt(l2, t, 3.2); });
}

// ───────────────────────── 24. Үш газ қоспасы ─────────────────────────
function ex24(ctx) {
  setup(ctx, { cy: 3.4, hw: 7.4, hh: 4.6, size: 16, stage: { sky: 'sea', wallTint: '#dff0f6' } });
  const R = ctx.root;
  const cy = glassCyl(2.2, 4.4, { opacity: 0.18 }); R.add(cy);
  const d = kit.disk(2.5, 0.2, '#8f99a6'); R.add(d);
  const lid = kit.cyl(2.3, 2.3, 0.4, METAL('#aeb6c2', 0.3), { seg: 36 }); lid.position.y = 4.4; R.add(lid);
  const g = gas({ species: [...Array(16).fill('He'), ...Array(4).fill('H2'), ...Array(8).fill('N2')], n: 28, s: 0.19, seed: 71, speed: 2.1, box: [-1.5, 1.5, 0.3, 4.2, -1.5, 1.5] }); R.add(g.group);
  const ga = gauge(1.1, { min: 0, max: 1, major: 5, minor: 2, title: 'p', unit: '×10⁵ Па', value: (t) => 0.7 + 0.01 * Math.sin(t * 5) }); ga.position.set(5.0, 3.5, 0.2); R.add(ga);
  R.add(kit.pipe(P3(0, 4.8, 0), P3(0, 5.5, 0), 0.07), kit.pipe(P3(0, 5.5, 0), P3(5.0, 5.5, 0), 0.07), kit.pipe(P3(5.0, 5.5, 0), P3(5.0, 4.6, 0.1), 0.07));
  const l1 = label(ctx, 'N₂', '#3563e8', P3(-4.4, 4.4, 0), 'letter'), l2 = label(ctx, 'H₂', '#aab7c9', P3(-4.4, 3.0, 0), 'letter'), l3 = label(ctx, 'He', '#b88cff', P3(-4.4, 1.6, 0), 'letter');
  tag(ctx, 'a', P3(-5.6, 5.8, 0)); tag(ctx, 'c', P3(-5.6, 6.9, 0)); tag(ctx, 'r', P3(-5.6, 8.0, 0)); tag(ctx, 'q', P3(5.0, 6.4, 0.4));
  ctx.update((dt, t) => { g.update(t); ga.tick(t); showAt(l1, t, 2); showAt(l2, t, 2.5); showAt(l3, t, 3); });
}

export const SCENES = { 1: ex1, 2: ex2, 3: ex3, 4: ex4, 5: ex5, 6: ex6, 7: ex7, 8: ex8, 9: ex9, 10: ex10, 11: ex11, 12: ex12, 13: ex13, 14: ex14, 15: ex15, 16: ex16, 17: ex17, 18: ex18, 19: ex19, 20: ex20, 21: ex21, 22: ex22, 23: ex23, 24: ex24 };
