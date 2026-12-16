/* Слайды 1–6 (теория) и 19 (қорытынды). Всё на казахском; сцены — чистые функции времени. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { PALETTE } from '../data/problems.js';
import { T } from '../strings.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outC = (t) => 1 - Math.pow(1 - t, 3);
const frac = (x) => x - Math.floor(x);
const DAY = ['#4f93e0', '#dbeaf6', '#7aa05a'];

function heroEnv(ctx, bg = ['#050a1a', '#10203c', '#050810']) {
  ctx.env({ sky: bg, envSky: ['#7fa8e8', '#cfe0ff', '#1c2540'], envLights: true, fog: null, sunI: 2.2, hemiI: 0.5, envI: 1.0, sun: P3(-0.5, 0.7, 0.6), exposure: 1.05 });
}
function darkFloor(ctx, y = 0) {
  const fl = kit.plane(200, 200, new THREE.MeshStandardMaterial({ color: '#03060c', roughness: 0.4, metalness: 0.0, envMapIntensity: 0.12, transparent: true, opacity: 0.9 }), { y });
  fl.userData.bp = 'hide'; ctx.root.add(fl);
  return fl;
}
/** шаг теории → момент включения (instant → давно) */
function stepTimes(ctx, n) {
  const st = new Array(n + 1).fill(null);
  ctx.onStep((i, instant) => { for (let k = 1; k <= i; k++) if (st[k] === null) st[k] = instant ? -100 : ctx.t; });
  return st;
}
/** чип-метка с символом (кинетически появляется по таймеру) */
const chip = (ctx, text, color, kind = 'chip') => ctx.label(text, { color, kind, anchor: P3() });

/* ───────────────────────── 1. Қайсысы қуаттырақ? ───────────────────────── */
function race(ctx) {
  const R = ctx.root;
  ctx.focus([6.5, 3.2, 0], 14);
  ctx.env({ sky: ['#6f8fb5', '#cfdbe6', '#5f6a63'], sun: P3(-0.5, 0.8, 0.7), fog: null, envI: 0.7 });
  const st = kit.stairHall(R, { width: 5.2 });
  // ученики
  const A = kit.moveAlong(kit.person('#3b82c4', { hair: '#2a1d14' }), st.path(1.3), { stride: 50 });
  const B = kit.moveAlong(kit.person('#e0573f', { hair: '#1b130c', pants: '#3a2b50' }), st.path(-1.0), { stride: 90 });
  R.add(A.group, B.group);
  // h = 6 м
  const hLine = kit.segLine(PALETTE.c, 6); hLine.set(P3(-1.9, 0.05, 3.2), P3(-1.9, 6, 3.2)); R.add(hLine);
  const guide = kit.segLine(PALETTE.c, 3, { dashed: true, glow: false }); guide.set(P3(-1.9, 6.02, 3.2), P3(14.5, 6.02, 3.2)); R.add(guide);
  const lh = chip(ctx, 'h = 6 м', PALETTE.c); lh.anchor.set(-1.9, 3.0, 3.2);
  const la = chip(ctx, 'Асан · 0 с', PALETTE.w), lb = chip(ctx, 'Айгерім · 0 с', PALETTE.w);
  const S = stepTimes(ctx, 4); let ta = '', tb = '';
  ctx.update((dt, t) => {
    const e = S[1] === null ? -1 : t - S[1] - 0.5, pa = clamp(e / 20), pb = clamp(e / 10);
    A.set(pa); B.set(pb);
    const sh = S[1] !== null && t >= S[1];
    hLine.visible = guide.visible = sh; if (sh) lh.show(t); else lh.hide();
    if (sh) { la.show(t); lb.show(t); } else { la.hide(); lb.hide(); }
    la.anchor.copy(A.group.children[0].position).add(P3(0, 2.4, 0)); lb.anchor.copy(B.group.children[0].position).add(P3(0, 2.4, 0));
    const na = 'Асан · ' + Math.min(20, Math.floor(Math.max(0, e))) + ' с', nb = 'Айгерім · ' + Math.min(10, Math.floor(Math.max(0, e))) + ' с';
    if (na !== ta) { ta = na; la.set(na); } if (nb !== tb) { tb = nb; lb.set(nb); }
  });
  ctx.camera(kit.orbitCam({ center: P3(6.5, 3.2, 0), dist: 30, polar: 80, azimuth: (t) => 20 + Math.sin(t * 0.2) * 3, fov: 38 }));
}

/* ───────────────────────── 2. Механикалық жұмыс ───────────────────────── */
function work(ctx) {
  const R = ctx.root;
  ctx.focus([2, 1, 0], 10);
  ctx.env({ sky: ['#6b7d9a', '#c9d3df', '#4a4036'], sun: P3(-0.5, 0.85, 0.6), fog: null, envI: 0.7 });
  R.add(kit.ground('deckstone', 300, 0.3));
  const crate = new THREE.Group(); R.add(crate);
  const cb = kit.box(2.2, 1.8, 2.2, M('wood_dark', { repeat: [1.2, 1.2], rough: 0.6 })); crate.add(cb);
  const lid = kit.box(2.3, 0.14, 2.3, M('wood_light', { repeat: 1 })); lid.position.y = 1.8; crate.add(lid);
  const slat = new THREE.MeshStandardMaterial({ color: '#c9a063', roughness: 0.6 });
  for (const s of [-1, 1]) { const b = kit.box(2.26, 0.16, 0.06, slat); b.position.set(0, 0.5, s * 1.12); crate.add(b); const b2 = b.clone(); b2.position.y = 1.35; crate.add(b2); }
  const pers = kit.person('#2f9e6f', { pants: '#2b3550' }); R.add(pers);
  const X0 = -3, S_LEN = 6;
  const F = kit.arrow3(PALETTE.a, { r: 0.12, head: 0.7, hr: 0.34 }); R.add(F);
  const sL = kit.segLine(PALETTE.c, 6); R.add(sL);
  const s0 = kit.segLine(PALETTE.c, 4, { glow: false }); s0.set(P3(X0, 0.05, 2.6), P3(X0, 0.05, 3.4)); R.add(s0);
  const s1 = kit.segLine(PALETTE.c, 4, { glow: false }); R.add(s1);
  const lF = chip(ctx, 'F', PALETTE.a, 'letter'), lS = chip(ctx, 's', PALETTE.c, 'letter'), lA = chip(ctx, 'A = F·s', PALETTE.s), lJ = chip(ctx, '1 Дж = 1 Н · 1 м', PALETTE.s), lD = chip(ctx, 'α = 0°', PALETTE.a);
  const S = stepTimes(ctx, 3);
  ctx.update((dt, t) => {
    const e = S[1] === null ? 0 : clamp((t - S[1] - 0.3) / 5.5), s = eio(e) * S_LEN, x = X0 + s;
    crate.position.set(x, 0, 0); pers.position.set(x - 2.0, 0, 0); pers.rotation.y = Math.PI / 2; pers.userData.gait(e > 0 && e < 1 ? s * 3.2 : 0);
    const on = S[1] !== null && t >= S[1];
    F.visible = on;   // стрелка F — над ящиком, вдоль движения
    if (on) F.place(P3(x - 1.2, 2.55, 0), P3(x + 2.6, 2.55, 0));
    sL.visible = s1.visible = s0.visible = on; if (on) { sL.set(P3(X0, 0.05, 3.0), P3(x, 0.05, 3.0)); s1.set(P3(x, 0.05, 2.6), P3(x, 0.05, 3.4)); }
    if (on) { lF.show(t); lS.show(t); } else { lF.hide(); lS.hide(); }
    lF.anchor.set(x + 3.1, 3.0, 0); lS.anchor.set((X0 + x) / 2, 0.2, 3.7);
    if (S[1] !== null && e >= 1) lA.show(t); else lA.hide(); lA.anchor.set(X0 + S_LEN / 2, 4.4, 0);
    if (S[2] !== null && t >= S[2]) lJ.show(t); else lJ.hide(); lJ.anchor.set(X0 + S_LEN / 2, 5.6, 0);
    if (S[3] !== null && t >= S[3]) lD.show(t); else lD.hide(); lD.anchor.set(x + 1.6, 3.9, 0);
  });
  ctx.camera(kit.orbitCam({ center: P3(1.6, 1.6, 0), dist: 19, polar: 66, azimuth: (t) => 22 + Math.sin(t * 0.2) * 3, fov: 38 }));
}

/* ───────────────────────── 3. Қуат (башенный кран) ───────────────────────── */
function powerSlide(ctx) {
  const R = ctx.root, H = 18;
  ctx.focus([3, 9, 0], 16);
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.6) });
  R.add(kit.ground('grass', 600, 0.3));
  const pav = kit.slab([[-14, 10], [14, 10], [14, -8], [-14, -8]], 0.08, M('paving', { repeat: 0.3 })); R.add(pav);
  const cr = kit.crane({ mast: H, jib: 15, counter: 5 }); R.add(cr);
  const load = kit.crateLoad({ w: 2.2, h: 1.8, d: 2.2, tex: '#3f7fc4' }); cr.hook.add(load);
  const bld = kit.box(10, 12, 7, M('facade', { repeat: [1.0, 1.2] })); bld.position.set(-14, 0, -12); bld.userData.bp = 'hide'; R.add(bld);
  const bld2 = kit.box(8, 7, 6, M('brick', { repeat: [1.2, 1.0] })); bld2.position.set(16, 0, -13); bld2.userData.bp = 'hide'; R.add(bld2);
  R.add(kit.treesScatter({ minX: -120, maxX: 120, minZ: -140, maxZ: -30, exclude: () => false }, 50, 4, { h: [8, 14] }));
  const LX = 11, hx = (t) => LX;
  const hy = (t) => { const c = frac(t / 18); const k = c < 0.5 ? eio(c / 0.5) : c < 0.6 ? 1 : 1 - eio((c - 0.6) / 0.4); return 4.5 + 8.5 * k; };
  const lN = chip(ctx, 'N', PALETTE.p), lA = chip(ctx, 'A', PALETTE.s, 'letter'), lt = chip(ctx, 't', PALETTE.w, 'letter');
  const texts = ['N', 'N', 'N = A : t', '[N] = Вт = Дж/с', '1 кВт = 1000 Вт', 'Дж. Уатт · 1736–1819'];
  const S = stepTimes(ctx, 5); let shown = '';
  ctx.update((dt, t) => {
    const y = hy(t); cr.setHook(hx(t), y);
    let k = 0; for (let i = 1; i <= 5; i++) if (S[i] !== null && t >= S[i]) k = i;
    const tx = k === 0 ? '' : texts[k];
    if (tx !== shown) { shown = tx; if (tx) lN.set(tx); }
    const cab = cr.userData.cabinPos;
    if (k >= 1) lN.show(t); else lN.hide();
    lN.anchor.set(cab.x + 0.5, cab.y + 3.2, cab.z);
    if (k >= 2) { lA.show(t); lt.show(t); } else { lA.hide(); lt.hide(); }
    lA.anchor.set(LX + 2.3, y - 2.6, 0); lt.anchor.set(LX - 2.6, y - 2.6, 0);
  });
  ctx.camera(kit.orbitCam({ center: P3(2.5, 10, 0), dist: 52, polar: 82, azimuth: (t) => 18 + Math.sin(t * 0.17) * 3, fov: 38 }));
}

/* ───────────────────────── 4. N = F·v (автомобиль) ───────────────────────── */
function nfv(ctx) {
  const R = ctx.root;
  ctx.focus([0, 1, 0], 14);
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.5) });
  R.add(kit.ground('grass', 600, 0.3));
  const road = kit.plane(200, 7.4, M('asphalt', { repeat: [40, 1.5] }), { y: 0.03, receive: true }); R.add(road);
  for (let i = -9; i <= 9; i++) { const d = kit.box(1.8, 0.02, 0.18, new THREE.MeshStandardMaterial({ color: '#f2f2f2', roughness: 0.6 }), { cast: false }); d.position.set(i * 3.6, 0.03, 0); d.userData.bp = 'hide'; R.add(d); }
  R.add(kit.treesScatter({ minX: -90, maxX: 90, minZ: -60, maxZ: -9, exclude: () => false }, 40, 9, { h: [5, 9] }));
  const car = kit.car('#c0392b', { s: 1.25 }); car.rotation.y = Math.PI / 2; R.add(car);
  const F = kit.arrow3(PALETTE.a, { r: 0.12, head: 0.7, hr: 0.34 }), V = kit.arrow3(PALETTE.b, { r: 0.1, head: 0.7, hr: 0.32 }); R.add(F, V);
  const XA = -9, XB = 9;
  const sL = kit.segLine(PALETTE.c, 5); sL.set(P3(XA, 0.08, 4.4), P3(XB, 0.08, 4.4)); R.add(sL);
  for (const x of [XA, XB]) { const p = kit.segLine(PALETTE.c, 4, { glow: false }); p.set(P3(x, 0.08, 3.9), P3(x, 0.08, 4.9)); R.add(p); p.userData.p = 1; }
  const lF = chip(ctx, 'F', PALETTE.a, 'letter'), lV = chip(ctx, 'v', PALETTE.b, 'letter'), lS = chip(ctx, 's', PALETTE.c, 'letter'), lt = chip(ctx, 't', PALETTE.w, 'letter'), lN = chip(ctx, 'N = F·v', PALETTE.p);
  const S = stepTimes(ctx, 4);
  const cx = (t) => -22 + 44 * frac(t / 14);
  ctx.update((dt, t) => {
    const x = cx(t); car.position.set(x, 0, 0);
    const k = (i) => S[i] !== null && t >= S[i];
    sL.visible = k(1);
    R.children.forEach((c) => { if (c.userData && c.userData.p) c.visible = k(1); });
    F.visible = k(1); if (k(1)) F.place(P3(x + 3.0, 1.0, 0), P3(x + 6.6, 1.0, 0));
    V.visible = k(3); if (k(3)) V.place(P3(x - 2.4, 3.1, 0), P3(x + 2.6, 3.1, 0));
    if (k(1)) { lF.show(t); lS.show(t); } else { lF.hide(); lS.hide(); }
    if (k(2)) lt.show(t); else lt.hide();
    if (k(3)) lV.show(t); else lV.hide();
    if (k(4)) lN.show(t); else lN.hide();
    lF.anchor.set(x + 7.4, 1.0, 0); lV.anchor.set(x + 3.6, 3.1, 0); lt.anchor.set(x - 3.6, 1.7, 0); lN.anchor.set(x, 4.7, 0); lS.anchor.set(0, 0.5, 5.2);
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 1.4, 0), dist: 34, polar: 76, azimuth: (t) => 20 + Math.sin(t * 0.2) * 3, fov: 38 }));
}

/* ───────────────────────── 5. Бірліктерді түрлендіру (спидометр + табло) ───────────────────────── */
function units(ctx) {
  const R = ctx.root;
  ctx.focus([3.5, 3, 0], 12);
  heroEnv(ctx, ['#07101f', '#16284a', '#060912']);
  darkFloor(ctx);
  const BW = 1280, BH = 640;
  const board = (step) => kit.canvasTex((g, w, h) => {
    g.fillStyle = '#0b1b3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#29C5F6'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const big = (s, y, c = '#ffffff', px = 150) => { g.fillStyle = c; g.font = `800 ${px}px Inter`; g.fillText(s, w / 2, y); };
    const sm = (s, y, c = '#7fc8ff', px = 58) => { g.fillStyle = c; g.font = `700 ${px}px Inter`; g.fillText(s, w / 2, y); };
    if (step === 0) { sm('км/сағ  →  м/с', 120); big('36 км/сағ', 330, '#FFE14D', 150); sm('жылдамдық бірліктері', 540, '#9db0cf', 54); }
    else if (step === 1) { sm('36 км/сағ', 120, '#FFE14D', 78); sm('1 км/сағ = 1000 м : 3600 с', 220, '#7fc8ff', 56); sm('÷ 3,6', 330, '#FFB020', 100); big('10 м/с', 500, '#7BE15A', 150); }
    else if (step === 2) { sm('6 м/мин', 120, '#FFE14D', 78); sm('1 м/мин = 1 м : 60 с', 220, '#7fc8ff', 56); sm('÷ 60', 330, '#FFB020', 100); big('0,1 м/с', 500, '#7BE15A', 150); }
    else if (step === 3) { big('1 кН = 1000 Н', 220, '#FFB020', 120); big('1 мин = 60 с', 430, '#7BE15A', 120); }
    else { big('1 а.к. ≈ 736 Вт', 250, '#B07CFF', 120); sm('«ат күші»', 450, '#9db0cf', 76); }
  }, BW, BH);
  const texs = [0, 1, 2, 3, 4].map(board);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshBasicMaterial({ map: texs[0], toneMapped: false }));
  scr.position.set(5.2, 4.2, 0.2); scr.userData.bp = 'hide'; R.add(scr);
  const frame = kit.box(10.0, 5.2, 0.24, new THREE.MeshStandardMaterial({ color: '#10161f', roughness: 0.4, metalness: 0.6 })); frame.position.set(5.2, 1.6, 0); frame.userData.bp = 'hide'; R.add(frame);
  const leg = kit.box(0.5, 1.7, 0.4, new THREE.MeshStandardMaterial({ color: '#10161f', metalness: 0.6, roughness: 0.4 })); leg.position.set(5.2, 0, -0.05); leg.userData.bp = 'hide'; R.add(leg);
  // спидометр
  const DR = 2.6, dial = kit.canvasTex((g, w, h) => {
    g.fillStyle = '#0b0f17'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#29C5F6'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    for (let v = 0; v <= 180; v += 10) {
      const a = (-225 + v * 1.5) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r1 = w / 2 - 38, r2 = w / 2 - (v % 20 ? 62 : 80);
      g.lineWidth = v % 20 ? 4 : 7; g.beginPath(); g.moveTo(w / 2 + c * r1, h / 2 + s * r1); g.lineTo(w / 2 + c * r2, h / 2 + s * r2); g.stroke();
      if (v % 20 === 0) { g.font = '700 34px Inter'; g.fillText(String(v), w / 2 + c * (w / 2 - 125), h / 2 + s * (w / 2 - 125)); }
    }
    g.font = '800 38px Inter'; g.fillStyle = '#7fc8ff'; g.fillText('км/сағ', w / 2, h / 2 + 150);
  }, 768, 768);
  const dm = new THREE.Mesh(new THREE.CircleGeometry(DR, 64), new THREE.MeshBasicMaterial({ map: dial, toneMapped: false }));
  dm.position.set(-4.2, 2.8, 0.1); dm.userData.bp = 'hide'; R.add(dm);
  const rim = kit.torus(DR, 0.12, new THREE.MeshStandardMaterial({ color: '#2b3340', metalness: 0.8, roughness: 0.3 }), { seg: 64 }); rim.position.set(-4.2, 2.8, 0.1); rim.userData.bp = 'hide'; R.add(rim);
  const needle = new THREE.Group(); needle.position.set(-4.2, 2.8, 0.2);
  const nd = kit.box(0.14, DR * 0.85, 0.06, new THREE.MeshBasicMaterial({ color: '#ff4d4d', toneMapped: false }), { cast: false }); needle.add(nd);
  const hub = kit.sphere(0.2, new THREE.MeshBasicMaterial({ color: '#ff4d4d', toneMapped: false }), { cast: false }); needle.add(hub); needle.userData.bp = 'hide'; R.add(needle);
  const stand = kit.box(0.4, 1.0, 0.4, new THREE.MeshStandardMaterial({ color: '#10161f', metalness: 0.6, roughness: 0.4 })); stand.position.set(-4.2, 0, 0); stand.userData.bp = 'hide'; R.add(stand);
  const S = stepTimes(ctx, 4); let cur = 0, tc = -100;
  const speedAt = (k) => (k === 0 ? 0 : 36);
  ctx.update((dt, t) => {
    let k = 0; for (let i = 1; i <= 4; i++) if (S[i] !== null && t >= S[i]) { k = i; if (i !== cur) { cur = i; tc = S[i]; } }
    if (k === 0) cur = 0;
    scr.material.map = texs[k];
    const pop = clamp((t - tc) / 0.4); scr.scale.setScalar(k === 0 ? 1 : 0.94 + 0.06 * outC(pop));
    const kk = S[1] === null ? 0 : eio(clamp((t - S[1]) / 2.4));
    const v = speedAt(1) * kk + Math.sin(t * 6) * 0.4 * kk;
    needle.rotation.z = -(((-225 + v * 1.5) + 90) * Math.PI / 180);
  });
  ctx.camera(kit.orbitCam({ center: P3(1.6, 3.0, 0), dist: 29, polar: 84, azimuth: (t) => 8 + Math.sin(t * 0.2) * 3, fov: 38 }));
}

/* ───────────────────────── 6. Есеп шығару алгоритмі (чертёж) ───────────────────────── */
function algo(ctx) {
  const R = ctx.root;
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([0, 5, 0], 9, { halfW: 6, halfH: 6 });
  ctx.env({ sky: ['#0B3A7E', '#0B3A7E', '#0B3A7E'], fog: null });
  const gnd = kit.box(16, 0.4, 3, M('#3b7bd8', { rough: 1 }), { cast: false }); gnd.position.y = -0.4; gnd.userData.bp = 'fill'; R.add(gnd);
  const crate = kit.box(3.2, 2.4, 3.0, M('#3b7bd8', { rough: 1 }), { cast: false }); crate.position.set(0, 6, 0); crate.userData.bp = 'fill'; R.add(crate);
  R.add(kit.annoLine([P3(0, 8.4, 0), P3(-1.3, 9.6, 0), P3(1.3, 9.6, 0), P3(0, 8.4, 0)], { layers: [1], w: 2 }));
  R.add(kit.annoLine([P3(0, 9.6, 0), P3(0, 11.2, 0)], { layers: [1], w: 2 }));
  const y = 0.1;
  ctx.side('m', [[P3(0, 7.2, 1.6)]], { kind: 'tag' });
  ctx.side('h', [[P3(-3.6, 0, 1.6), P3(-3.6, 6, 1.6)]], { out: P3(-1, 0, 0) });
  ctx.side('t', [[P3(3.4, 7.7, 1.6)]], { kind: 'tag' });
  ctx.side('f', [[P3(0, 8.5, 1.6), P3(0, 12.2, 1.6)]], { kind: 'vec', out: P3(1, 0, 0) });
  ctx.side('q', [[P3(3.4, 5.2, 1.6)]], { kind: 'tag' });
  ctx.side('n', [[P3(-3.6, 9.0, 1.6)]], { kind: 'tag' });
  ctx.onStep((i) => { const ids = [[], ['m', 'h', 't'], [], ['f'], ['q'], ['n']][i] || []; ids.forEach((id) => ctx.reveal(id)); });
  ctx.camera(kit.orbitCam({ center: P3(0, 6, 0), dist: 66, polar: 90, azimuth: 0, fov: 16 }));
}

/* ───────────────────────── 19. Қорытынды ───────────────────────── */
function finale(ctx) {
  const R = ctx.root; ctx.focus([0, 4, 0], 12); heroEnv(ctx, ['#050a1a', '#142846', '#050810']);
  darkFloor(ctx);
  const specs = [['N = A : t', PALETTE.p, -4.9, 6.6], ['N = F·v', PALETTE.b, 4.9, 6.6], ['A = F·s', PALETTE.a, -4.9, 2.2], ['A = mgh', PALETTE.s, 4.9, 2.2]];
  const W = 8.6, Hh = 3.4;
  const items = specs.map(([f, c, x, y], i) => {
    const rr = 0.55, hw = W / 2, hh = Hh / 2, s2 = new THREE.Shape();
    s2.moveTo(-hw + rr, -hh); s2.lineTo(hw - rr, -hh); s2.quadraticCurveTo(hw, -hh, hw, -hh + rr); s2.lineTo(hw, hh - rr); s2.quadraticCurveTo(hw, hh, hw - rr, hh);
    s2.lineTo(-hw + rr, hh); s2.quadraticCurveTo(-hw, hh, -hw, hh - rr); s2.lineTo(-hw, -hh + rr); s2.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    const geo = new THREE.ExtrudeGeometry(s2, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 12 }); geo.translate(0, 0, -0.15);
    const mt = new THREE.MeshPhysicalMaterial({ color: '#0e1830', roughness: 0.2, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, emissive: c, emissiveIntensity: 0.12, envMapIntensity: 1.4 });
    const m = new THREE.Mesh(geo, mt); m.castShadow = true;
    const grp = new THREE.Group(); grp.add(m);
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map((p) => P3(p[0], p[1], 0.3));
    const tr = kit.trailLine(pts, c, { closed: true, width: 6, glow: 18 }); grp.add(tr);
    R.add(grp);
    const lb = ctx.label(f, { kind: 'formula', anchor: P3(x, y, 0.5), noBp: true }); lb.el.style.color = c; lb.el.style.fontSize = '46px';
    return { grp, tr, x, y, i, lb };
  });
  ctx.update((dt, t) => {
    items.forEach((s) => {
      const e = clamp((t - 0.2 - s.i * 0.3) / 1.2), k = outC(e);
      s.grp.position.set(s.x, s.y + Math.sin(t * 0.9 + s.i * 1.3) * 0.12 + (1 - k) * 3, 0); s.grp.rotation.y = lerp(1.2, 0.08 * Math.sin(t * 0.4 + s.i), k);
      s.grp.scale.setScalar(0.4 + 0.6 * k);
      s.tr.set(clamp((t - 1.0 - s.i * 0.35) / 1.8));
      s.lb.anchor.set(s.x, s.y + Math.sin(t * 0.9 + s.i * 1.3) * 0.12, 0.7);
      if (t > 1.4 + s.i * 0.3) s.lb.show(t); else s.lb.hide();
    });
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 4.4, 0), dist: 34, polar: 88, azimuth: 0, fov: 38 }));
}

export const THEORY = {
  1: { title: 'Қайсысы қуаттырақ?', kicker: T.theory, build: race, lines: [
    { t: 'Екеуі де бірдей биіктікке көтерілді — {k:жұмыс бірдей}.' },
    { t: 'Бірақ Айгерім {k:екі есе жылдам} көтерілді.' },
    { t: 'Жұмыстың {k:қаншалықты тез} атқарылғанын не сипаттайды?' },
    { t: 'Бүгінгі тақырып: {k:Қуат}' },
  ] },
  2: { title: 'Механикалық жұмыс', kicker: T.theory + ' · ЕСКЕ ТҮСІРУ', build: work, lines: [
    { t: '{f:A = F·s}', big: true },
    { t: 'Бірлігі: {k:1 Дж} = 1 Н · 1 м' },
    { t: 'Жұмыс дене {k:күш бағытымен} орын ауыстырғанда атқарылады.' },
  ] },
  3: { title: 'Қуат', kicker: T.theory, build: powerSlide, lines: [
    { t: '{k:Қуат} — бірлік уақыт ішінде атқарылатын жұмыс, яғни жұмыстың {k:орындалу шапшаңдығын} сипаттайтын физикалық шама.' },
    { t: '{f:N = A : t}', big: true },
    { t: 'Өлшем бірлігі: {f:[N] = Вт = Дж/с}' },
    { t: '1 кВт = 1000 Вт, 1 МВт = 1 000 000 Вт' },
    { t: 'Бірлік {k:Джеймс Уатттың} құрметіне аталған.' },
  ] },
  4: { title: 'N = F·v', kicker: T.theory, build: nfv, lines: [
    { t: 'Жұмыс: {f:A = F·s}' },
    { t: 'Онда {f:N = A : t = F·s : t}' },
    { t: '{f:s : t = v}, сондықтан {f:N = F·v}' },
    { t: 'Жылдамдық тұрақты болса, қуат {k:тарту күші мен жылдамдыққа} тәуелді.' },
  ] },
  5: { title: 'Бірліктерді түрлендіру', kicker: T.theory, build: units, lines: [
    { t: '{f:1 км/сағ = 1000 м : 3600 с}, яғни 3,6-ға бөлеміз: {f:36 км/сағ = 10 м/с}' },
    { t: '{f:1 м/мин = 1 м : 60 с}' },
    { t: '{f:1 кН = 1000 Н}, {f:1 мин = 60 с}' },
    { t: '{f:1 а.к. ≈ 736 Вт} — «ат күші»' },
  ] },
  6: { title: 'Есеп шығару алгоритмі', kicker: T.algorithm, bpStyle: true, build: algo, sides: {
    m: { color: 'r', label: 'm' }, h: { color: 'c', label: 'h' }, t: { color: 'w', label: 't' }, f: { color: 'a', label: 'F' },
    q: { color: 'q', label: 'N = ?' }, n: { color: 'p', label: '[N] = Вт' },
  }, lines: [
    { num: true, t: '{k:Берілгенін} жаз.' },
    { num: true, t: 'Бірліктерді {k:ХБЖ-ға} келтір.' },
    { num: true, t: '{k:Формуланы} таңда: {f:N = A : t}, {f:A = F·s}, {f:A = mgh}, {f:N = F·v}' },
    { num: true, t: '{k:Есепте}.' },
    { num: true, t: 'Жауаптың {k:бірлігін} тексер.' },
  ] },
  19: { title: 'Қорытынды', kicker: 'БҮГІН НЕ ҮЙРЕНДІК?', build: finale, lines: [
    { t: '{k:Қуат} дегеніміз не және оны қандай шамалар сипаттайды?' },
    { t: 'Қуатты қандай {k:формулалармен} табуға болады?' },
    { t: 'Өмірден {k:қуаттың} мысалын ата.' },
  ] },
};
