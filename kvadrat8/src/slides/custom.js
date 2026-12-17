/* Слайдтар 10, 11, 16–20: жұптық жұмыс, ұпай, қорғау, жеке жұмыс, стикер парағы, «Күн жүйесі», қоштасу. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { CATS } from '../cats/cat.js';
import { P3, clamp, eio, outC, outB, lerp, hash, stepTimes, curStep, room, bgDesks, chip } from './stage.js';
import { canvasTex } from '../kit/core.js';

const cam0 = (c, d = 22, pol = 78) => kit.orbitCam({ center: c, dist: d, polar: pol, azimuth: (t) => Math.sin(t * 0.2) * 5 - 4, fov: 38 });
const pop = (g, k, t, t0, dur = 0.55) => { const on = k && t0 !== null && t >= t0; g.visible = !!on; g.scale.setScalar(on ? Math.max(0.01, outB(clamp((t - t0) / dur))) : 0.01); };

/* ───────── 10. Жұптық жұмыс ───────── */
function pair(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.6, 0], 13);
  room(ctx, { cork: true });
  const d = kit.desk(14, 7.0, 2.2); d.position.set(-1.0, 0, 1.8); R.add(d);
  const top = 2.2 + 0.14 + 0.02;
  const vars = [['А', 'x⁴ − 13x² + 36 = 0'], ['Ә', '(x + 2)² − 7(x + 2) + 10 = 0'], ['Б', 'x⁴ − 2x² − 8 = 0']];
  const sheets = vars.map(([n, e], i) => { const t = kit.tile(n + '    ' + e, 'n', { h: 1.5, w: 11.8, fs: 56, px: 128 }); t.position.set(-1.5, 8.6 - i * 1.9, -6.4); R.add(t); return t; });
  const cards = [0, 1, 2, 3, 4].map((i) => {
    const c = kit.tile('?', 'n', { h: 3.0, w: 2.2, fs: 120, px: 192 });
    const g = new THREE.Group(); g.add(c); g.rotation.x = -Math.PI / 2; R.add(g);
    const tx = -6.2 + i * 2.7 + (hash(i + 3) - 0.5) * 1.0, tz = 0.6 + hash(i + 11) * 2.6, ry = (hash(i + 7) - 0.5) * 1.4;
    return { g, tx, tz, ry, d: 0.9 + i * 0.35, sx: (hash(i + 21) - 0.5) * 14, sz: 12 + hash(i + 5) * 4 };
  });
  const a = kit.cat(ctx, 0, { pos: [7.0, 0, 3.8], h: 4.5, side: 1 });
  const b = kit.cat(ctx, 2, { pos: [10.2, 0, 3.4], h: 4.5, side: 1 });
  const S = stepTimes(ctx, 7);
  ctx.update((dt, t) => {
    cards.forEach((c, i) => {
      const e = clamp((t - c.d) / 1.2), k = outC(e);
      c.g.position.set(lerp(c.sx, c.tx, k), top + 0.05 + (1 - k) * 9 * Math.abs(Math.cos(e * 2.4)) + 0.02 * i, lerp(c.sz, c.tz, k));
      c.g.rotation.y = c.ry + (1 - k) * (4 + i);
      c.g.visible = e > 0;
    });
    sheets.forEach((s, i) => pop(s, 1, t, S[4 + i] === null ? null : S[4 + i], 0.6));
    const sw = Math.floor(t / 5) % 2;
    a.setPose(sw ? 'think' : 'point'); b.setPose(sw ? 'point' : 'think');
    a.setFace(sw ? 'think' : 'happy'); b.setFace(sw ? 'happy' : 'think');
  });
  ctx.camera(cam0(P3(1.0, 3.8, 0.4), 29, 70));
}

/* ───────── 11. Жұптық ұпай ───────── */
function starShape(R1, R2) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? R2 : R1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }
function score(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.6, 0], 13);
  room(ctx, { cork: true });
  const geo = new THREE.ExtrudeGeometry(starShape(0.55, 0.24), { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); ctx.track(geo);
  const gm = new THREE.MeshStandardMaterial({ color: '#FFD23F', roughness: 0.4, metalness: 0.1, emissive: '#c88a00', emissiveIntensity: 0.55 });
  const heights = [3.6, 2.6, 1.7], cnt = [3, 2, 1], xs = [-4.6, 0, 4.6], cols = ['#8BE56A', '#FFD166', '#FF9F43'];
  const peds = heights.map((h, i) => {
    const g = new THREE.Group(); g.position.x = xs[i];
    const b = kit.box(4.2, h, 3, kit.mat('#8E7BC9', { rough: 0.35, metal: 0.1 }), { center: true }); b.position.set(0, h / 2, 0); g.add(b);
    const lb = kit.tile(String(cnt[i]), 'n', { h: 1.4, w: 1.4, fs: 90 }); lb.position.set(0, h / 2, 1.55); g.add(lb);
    const stars = [];
    for (let k = 0; k < cnt[i]; k++) { const st = new THREE.Mesh(geo, gm); st.castShadow = true; st.position.set((k - (cnt[i] - 1) / 2) * 1.25, h + 0.66, 0.2); g.add(st); stars.push(st); }
    g.userData.stars = stars; g.userData.h = h; R.add(g); return g;
  });
  const bad = kit.tile('t₂ = −2', 'bad', { h: 1.5 }); bad.position.set(-1.6, 1.0, 4.6); bad.visible = false; R.add(bad);
  const q = kit.tile('?', 'q', { h: 1.5, w: 1.5, fs: 100 }); q.position.set(1.6, 1.0, 4.6); q.visible = false; R.add(q);
  const c = kit.cat(ctx, 3, { pos: [8.6, 0, 1.6], h: 4.6, side: 1 });
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    peds.forEach((g, i) => { const on = S[i + 1] !== null && t >= S[i + 1], e = on ? clamp((t - S[i + 1]) / 0.7) : 0; g.visible = on; g.scale.set(1, Math.max(0.01, outB(e)), 1); g.userData.stars.forEach((s, k) => { s.rotation.y = Math.sin(t * 1.3 + k) * 0.25; s.position.y = g.userData.h + 0.66 + Math.abs(Math.sin(t * 2 + k + i)) * 0.12; }); });
    pop(bad, 1, t, S[4], 0.5); pop(q, 1, t, S[4] === null ? null : S[4] + 0.4, 0.5);
    const k = curStep(S, t);
    c.setPose(k >= 4 ? 'think' : k >= 1 ? 'cheer' : 'idle'); c.setFace(k >= 4 ? 'think' : k >= 1 ? 'happy' : 'default'); c.hop = k >= 1 && k < 4 && t - S[k] < 1.5;
  });
  ctx.camera(cam0(P3(0.5, 3.6, 1.5), 27, 72));
}

/* ───────── 16. Қорғау ───────── */
function defence(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, -1], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(19, 8.2); bd.position.set(-1.5, 6.2, -6.8); R.add(bd);
  const rows = ['Алмастыру дұрыс', 'Квадрат теңдеу шешілді', 'Барлық түбір табылды', 'Түсіндіре алады'];
  const items = rows.map((tx, i) => { const g = new THREE.Group(); const a = kit.tile(String(i + 1), 'n', { h: 1.3, w: 1.3, fs: 90 }); a.position.x = -5.8; const b = kit.tile(tx, 'n', { h: 1.3, w: 8.2, fs: 62 }); b.position.x = -0.6; const ok = kit.tile('✓', 'ok', { h: 1.3, w: 1.3, fs: 90 }); ok.position.x = 4.6; g.add(a, b, ok); g.position.set(-1.0, 8.3 - i * 1.6, -6.45); R.add(g); g.userData.ok = ok; return g; });
  const cs = [1, 0, 3, 2].map((id, i) => kit.cat(ctx, id, { pos: [-1.5 + i * 3.2, 0, 2.2 - (i % 2) * 0.9], h: 4.0, side: i < 2 ? -1 : 1 }));
  const S = stepTimes(ctx, 5);
  ctx.update((dt, t) => {
    items.forEach((g, i) => { const on = S[i + 1] !== null && t >= S[i + 1]; g.userData.ok.visible = on; g.userData.ok.scale.setScalar(on ? Math.max(0.01, outB(clamp((t - S[i + 1]) / 0.5))) : 0.01); });
    const k = curStep(S, t);
    cs.forEach((c, i) => { c.setPose(k >= 5 ? 'cheer' : (i === 0 && k >= 1) ? 'point' : 'idle'); c.setFace(k >= 5 ? 'happy' : 'default'); });
  });
  ctx.camera(cam0(P3(0.5, 4.6, -2), 29, 80));
}

/* ───────── 17. Жеке жұмыс ───────── */
function indiv(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.6, 0], 13);
  room(ctx, { cork: true });
  const d = kit.desk(13.5, 6.4, 2.2); d.position.set(-0.5, 0, 1.2); R.add(d);
  const top = 2.36;
  const sheet = kit.tile('1) x⁴ − 17x² + 16 = 0\n2) x⁴ + 5x² + 6 = 0\n3) (x − 3)² − 3(x − 3) − 4 = 0\n4*) (x² + 1)² − 6(x² + 1) + 5 = 0', 'n', { h: 4.6, w: 11.4, fs: 34, px: 300 });
  sheet.position.set(-0.5, top + 2.5, 0.2); sheet.rotation.x = -0.28; R.add(sheet);
  const labs = ['Алмастыру', 't табу', 'x табу'];
  const cbs = labs.map((tx, i) => {
    const g = new THREE.Group(); const b = kit.box(0.95, 0.12, 0.95, kit.mat('#FFF8EE', { rough: 0.5 })); const l = kit.tile(tx, 'n', { h: 1.0, w: 2.6, fs: 62 }); l.rotation.x = -Math.PI / 2; l.position.set(1.9, 0.1, 0);
    g.add(b, l); g.position.set(-6.4 + i * 3.6, top + 0.12, 3.5); R.add(g); const mk = kit.tile('✓', 'ok', { h: 0.95, w: 0.95, fs: 90 }); mk.rotation.x = -Math.PI / 2; mk.position.y = 0.16; g.add(mk); g.userData.mk = mk; return g;
  });
  const c = kit.cat(ctx, 0, { pos: [8.0, 0, 1.8], h: 4.6, side: 1 });
  const S = stepTimes(ctx, 5);
  ctx.update((dt, t) => {
    const k = curStep(S, t);
    sheet.visible = true;
    cbs.forEach((g, i) => { const on = k >= 5 && t - S[5] > 0.3 + i * 0.5; g.userData.mk.visible = on; });
    c.setPose(k >= 5 ? 'point' : 'think'); c.setFace(k >= 5 ? 'happy' : 'think');
  });
  ctx.camera(cam0(P3(0.5, 3.8, 0.6), 25, 64));
}

/* ───────── 18. Стикер парағы ───────── */
const ROWS = ['Жұптық жұмыс', 'Топтық жұмыс', 'Жеке жұмыс', 'Белсенділік'];
function stickers(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.6, 0], 13);
  room(ctx, { cork: true });
  const W = 12.5, H = 6.6, PX = 120;
  const tx = canvasTex((g, w, h) => {
    g.fillStyle = '#FFF8E7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6B4FC9'; g.fillRect(0, 0, w, PX * 1.0);
    g.fillStyle = '#fff'; g.font = '800 54px Inter'; g.textBaseline = 'middle'; g.fillText('Бағалау парағы', 28, PX * 0.5);
    g.font = '700 34px Inter'; g.fillText('Топ: ___________', w - 420, PX * 0.5);
    for (let r = 0; r < 4; r++) {
      const y = PX * 1.0 + r * PX * 1.4;
      g.fillStyle = '#2a2113'; g.font = '800 36px Inter'; g.fillText(ROWS[r], 22, y + PX * 0.7);
      for (let c = 0; c < 6; c++) { const x = PX * 3.2 + c * PX * 1.55; g.strokeStyle = '#B9A8E8'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.roundRect(x + 10, y + 10, PX * 1.55 - 20, PX * 1.4 - 20, 18); g.stroke(); g.setLineDash([]); }
    }
  }, Math.round(W * PX), Math.round(H * PX));
  const dk = kit.desk(15, 7.4, 2.2); dk.position.set(-0.5, 0, 0.4); R.add(dk);
  const top = 2.36;
  const sheet = new THREE.Group(); sheet.position.set(-1.0, top + 1.95, 0.3); sheet.rotation.x = -1.0; R.add(sheet);
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 })); pm.receiveShadow = true; pm.userData.bp = 'hide'; sheet.add(pm);
  const bk = kit.box(W + 0.6, H + 0.6, 0.2, kit.mat('wood_dark', { repeat: [3, 1] }), { center: true }); bk.position.z = -0.14; sheet.add(bk);
  for (const sx of [-1, 1]) { const l = kit.box(0.3, 4.2, 0.3, kit.mat('wood_dark'), { center: true }); l.position.set(-1.0 + sx * 5.6, top + 2.1, -2.7); l.rotation.x = 0.12; R.add(l); }
  const sticky = new THREE.Group(); sticky.position.set(6.1, top + 0.06, 2.6); sticky.rotation.set(-Math.PI / 2 + 0.05, 0, 0.2); R.add(sticky);
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })); sticky.add(sp);
  const cols = ['#8BE56A', '#FFD166', '#FF6B6B'];
  const perm = Array.from({ length: 24 }, (_, i) => i).sort((a, b) => hash(a * 3 + 1) - hash(b * 3 + 1));
  const discs = perm.map((cell, n) => {
    const colIdx = Math.floor(n / 8);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: cols[colIdx], roughness: 0.4 }));
    d.visible = false; d.castShadow = true; sheet.add(d);
    const r = Math.floor(cell / 6), c = cell % 6;
    return { d, colIdx, k: n % 8, from: P3(0, 0, 0), to: P3(-W / 2 + 3.2 + 1.55 * (c + 0.5), H / 2 - 1.0 - 1.4 * (r + 0.5), 0.1) };
  });
  const c = kit.cat(ctx, 3, { pos: [8.2, 0, 3.8], h: 4.4, side: 1 });
  const S = stepTimes(ctx, 4);
  const world = new THREE.Vector3();
  ctx.update((dt, t) => {
    sheet.updateMatrixWorld(true); sticky.updateMatrixWorld(true);
    discs.forEach((e) => {
      const t0 = S[e.colIdx + 1] === null ? null : S[e.colIdx + 1] + 0.2 + e.k * 0.16;
      const p = t0 === null ? 0 : clamp((t - t0) / 0.9);
      e.d.visible = p > 0;
      world.set(0.0, 0.0, 0); sticky.localToWorld(world.set(-0.9 + (e.k % 3) * 0.9, 1.2 - Math.floor(e.k / 3) * 0.9, 0.1)); const lf = sheet.worldToLocal(world.clone());
      const k = eio(p); e.d.position.set(lerp(lf.x, e.to.x, k), lerp(lf.y, e.to.y, k), lerp(lf.z, e.to.z, k) + Math.sin(k * Math.PI) * 2.2);
      e.d.rotation.z = (1 - k) * 6; e.d.scale.setScalar(0.8 + 0.2 * k);
    });
    const k = curStep(S, t);
    c.setPose(k >= 4 ? 'cheer' : 'point'); c.setFace(k >= 4 ? 'laugh' : 'happy'); c.hop = k >= 4 && t - S[4] < 2;
  });
  ctx.camera(cam0(P3(0.4, 3.8, 0.8), 24, 66));
}

/* ───────── 19. Күн жүйесі ───────── */
const PLANETS = [
  { id: 'mercury', name: 'Меркурий', m: 'Өте ұнады, бәрін түсіндім!', r: 5.2, s: 1.0, sp: 0.02, ang: -140, col: '#8BE56A' },
  { id: 'venus', name: 'Венера', m: 'Ұнады, түсінікті', r: 7.2, s: 1.4, sp: 0.016, ang: -250, col: '#8BE56A' },
  { id: 'earth', name: 'Жер', m: 'Жақсы, бірақ сұрағым бар', r: 9.2, s: 1.5, sp: 0.013, ang: -60, col: '#FFD166' },
  { id: 'mars', name: 'Марс', m: 'Қиындау болды', r: 11.2, s: 1.1, sp: 0.011, ang: -25, col: '#FFD166' },
  { id: 'jupiter', name: 'Юпитер', m: 'Көмек керек', r: 13.4, s: 2.2, sp: 0.009, ang: 8, col: '#FF8A8A' },
  { id: 'saturn', name: 'Сатурн', m: 'Ұнамады, түсінбедім', r: 15.6, s: 1.8, sp: 0.007, ang: 38, col: '#FF8A8A' },
];
function solar(ctx) {
  const R = ctx.root;
  ctx.focus([0, 0, 0], 24);
  ctx.env({ sky: ['#05030f', '#0b0820', '#05030f'], envSky: ['#3a3a8c', '#5a4a9a', '#1a1030'], hemiSky: '#6a6aff', hemiGround: '#2a1a50', hemiI: 0.9, ambient: ['#8a80e0', 0.9], sunI: 0.0, envI: 0.25, fog: null, extent: 30 });
  ctx.lights = [{ pos: P3(0, 0, 0), col: new THREE.Color('#FFD9A0'), i: 40, key: true }];
  const sp0 = new THREE.Mesh(new THREE.SphereGeometry(405, 24, 12), new THREE.MeshBasicMaterial({ color: '#2a2070', side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })); sp0.userData.bp = 'hide'; sp0.renderOrder = -901; R.add(sp0);
  const sp = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), kit.mat('space', { basic: true, side: THREE.BackSide, transparent: true, opacity: 0.4 })); sp.userData.bp = 'hide'; R.add(sp);
  sp.material.depthWrite = false; sp.material.fog = false; sp.renderOrder = -900;
  const pts = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const u = hash(i) * 2 - 1, a = hash(i + 500) * 6.283, r = Math.sqrt(1 - u * u); pts.set([Math.cos(a) * r * 300, u * 300, Math.sin(a) * r * 300], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false })); stars.userData.bp = 'hide'; stars.renderOrder = -850; R.add(stars);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.0, 40, 24), kit.mat('sun', { basic: true, color: '#ffb12a' })); sun.userData.bp = 'hide'; R.add(sun);
  const gl = kit.glow('#FFB45A', 17, 0.9); R.add(gl); const gl2 = kit.glow('#FFE2A8', 8.5, 0.85); R.add(gl2);
  const pl = new THREE.PointLight('#FFE0B0', 2600, 0, 1.6); R.add(pl);
  const bodies = PLANETS.map((p, i) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(p.r, 0.035, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9b8cff', transparent: true, opacity: 0.35 })); o.userData.bp = 'hide'; R.add(o);
    const m = new THREE.Mesh(new THREE.SphereGeometry(p.s, 32, 20), kit.mat(p.id, { rough: 0.7, emissive: '#1a1030', emissiveIntensity: 0.25 })); m.castShadow = false; R.add(m);
    if (p.id === 'saturn') { const rg = new THREE.Mesh(new THREE.RingGeometry(p.s * 1.3, p.s * 1.95, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9c38a', transparent: true, opacity: 0.8, side: THREE.DoubleSide })); rg.rotation.z = 0.45; m.add(rg); }
    const l = ctx.label(p.name, { color: p.col, kind: 'chip', anchor: P3() }); l.el.style.whiteSpace = 'pre'; l.el.style.font = '800 26px/1.2 Inter'; l.el.style.textAlign = 'center'; l.el.style.padding = '7px 14px 8px'; l.el.style.borderRadius = '18px';
    return { p, m, l, a0: p.ang * Math.PI / 180 };
  });
  const rock = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), new THREE.MeshStandardMaterial({ color: '#6b6486', roughness: 0.9 })); rock.position.set(-2.5, -1.0, 14); rock.scale.set(1.6, 0.6, 1.1); R.add(rock);
  const c = kit.cat(ctx, 3, { pos: [-2.5, -0.3, 14], h: 5.0, side: 1 });
  const S = stepTimes(ctx, 7);
  ctx.update((dt, t) => {
    sun.rotation.y = t * 0.05;
    bodies.forEach((b, i) => {
      const a = b.a0 + t * b.p.sp;
      b.m.position.set(Math.cos(a) * b.p.r, 0, Math.sin(a) * b.p.r); b.m.rotation.y = t * 0.4;
      { const ox = Math.cos(a), oz = Math.sin(a), off = b.p.s + 1.3 + 2.4 * Math.abs(ox); b.l.anchor.set(b.m.position.x + ox * off, 0, b.m.position.z + oz * (b.p.s + 1.6)); }
      if (S[i + 2] !== null && t >= S[i + 2]) b.l.show(t); else b.l.hide();
    });
    const k = curStep(S, t); c.setPose(k >= 7 ? 'cheer' : 'wave'); c.setFace(k >= 3 ? 'happy' : 'default');
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 0, 0), dist: 52, polar: 46, azimuth: (t) => Math.sin(t * 0.15) * 3, fov: 38 }));
}

/* ───────── 20. Қоштасу ───────── */
function bye(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.2, 0], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(19, 8.2); bd.position.set(-1.5, 6.2, -6.8); R.add(bd);
  const sau = kit.tile('Сау болыңдар!', 'ok', { h: 2.4, w: 12.5, fs: 94, px: 200 }); sau.position.set(-1.5, 7.2, -6.4); R.add(sau);
  const hw = kit.tile('Үй тапсырмасы', 't', { h: 1.4, w: 7, fs: 70 }); hw.position.set(-1.5, 4.6, -6.4); R.add(hw);
  const st = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 6), kit.mat('rug', { repeat: [4, 1], rough: 0.8, tint: '#e9defa' })); st.position.set(0, 0.25, 0); st.receiveShadow = st.castShadow = true; R.add(st);
  const cs = [0, 1, 2, 3].map((i) => kit.cat(ctx, i, { pos: [-6.6 + i * 4.4, 0.5, 0.6], h: 4.8, side: i < 2 ? -1 : 1, seed: i + 2 }));
  const conf = Array.from({ length: 14 }, (_, i) => { const s = kit.sparkle(['#FFE14D', '#FF9FCF', '#8BE56A', '#9BD8FF'][i % 4], 0.7); R.add(s); return { s, x: (hash(i) - 0.5) * 22, z: hash(i + 9) * 4 - 1, ph: hash(i + 4) * 6 }; });
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    cs.forEach((c, i) => { c.setPose('wave'); c.setFace(Math.floor(t * 0.6 + i) % 3 === 0 ? 'laugh' : 'happy'); });
    const k = curStep(S, t); sau.visible = k >= 4; sau.scale.setScalar(k >= 4 ? Math.max(0.01, outB(clamp((t - S[4]) / 0.6))) : 0.01);
    hw.visible = true;
    conf.forEach((e, i) => { const on = k >= 4; e.s.visible = on; const u = ((t - (S[4] ?? 0) + e.ph) * 0.35) % 1; e.s.position.set(e.x, 12 - u * 12, e.z); e.s.material.rotation = t + i; });
  });
  ctx.camera(cam0(P3(0.5, 4.2, -1.5), 28, 80));
}

export const CUSTOM = {
  10: { title: 'Шешімді құрастыр', kicker: 'ЖҰПТЫҚ ЖҰМЫС', build: pair, lines: [
    { t: '{k:А} қояды, {k:Ә} тексереді, сосын {k:ауысады}.' },
    { t: '5 карточканы {k:дұрыс ретпен} қой.' },
    { t: 'Әр нұсқа — өз {k:теңдеуі}.' },
    { t: '{f:А   x⁴ − 13x² + 36 = 0}' },
    { t: '{f:Ә   (x + 2)² − 7(x + 2) + 10 = 0}' },
    { t: '{f:Б   x⁴ − 2x² − 8 = 0}' },
    { t: 'Уақыт: {k:7 минут}.' },
  ] },
  11: { title: 'Жұптық жұмыстың ұпайы', kicker: 'БАҒАЛАУ', build: score, lines: [
    { t: 'Қатесіз — {k:3 ★★★}' },
    { t: 'Бір түзетумен — {k:2 ★★}' },
    { t: 'Көмекпен — {k:1 ★}' },
    { t: 'Б нұсқасы: {f:t₂ = −2} неге жарамайды? — {k:түсіндір}.' },
  ] },
  16: { title: 'Қорғау критерийлері', kicker: 'ТОПТЫҚ ЖҰМЫС', build: defence, lines: [
    { num: true, t: '{k:Алмастыру} дұрыс.' },
    { num: true, t: '{k:Квадрат теңдеу} дұрыс шешілді.' },
    { num: true, t: 'Барлық {k:түбір} табылды, жарамсызы алынды.' },
    { num: true, t: 'Шешімді {k:түсіндіре} алады.' },
    { t: 'Құрдас бағалау: {k:стикер} жапсырамыз.' },
  ] },
  17: { title: 'Жеке жұмыс', kicker: 'ЖЕКЕ ЖҰМЫС', build: indiv, lines: [
    { t: '{f:1) x⁴ − 17x² + 16 = 0}' },
    { t: '{f:2) x⁴ + 5x² + 6 = 0}' },
    { t: '{f:3) (x − 3)² − 3(x − 3) − 4 = 0}' },
    { t: '{f:4*) (x² + 1)² − 6(x² + 1) + 5 = 0}' },
    { t: 'Дескрипторлар: {k:алмастыру}, {k:t табу}, {k:x табу}.' },
  ] },
  18: { title: 'Бағалау парағы', kicker: 'РЕФЛЕКСИЯ', build: stickers, lines: [
    { t: '{k:Жасыл} — «Өзім шештім».' },
    { t: '{k:Сары} — «Аздап көмек керек болды».' },
    { t: '{k:Қызыл} — «Әлі түсінбедім».' },
    { t: 'Әр кезеңнен кейін {k:стикер} жапсырамыз.' },
  ] },
  19: { title: 'Күн жүйесі', kicker: 'РЕФЛЕКСИЯ', build: solar, lines: [
    { t: 'Стикеріңе {k:атыңды жазып}, {k:планетаға} жапсыр.' },
    { t: '{k:Меркурий} — «Өте ұнады, бәрін түсіндім!»' },
    { t: '{k:Венера} — «Ұнады, түсінікті»' },
    { t: '{k:Жер} — «Жақсы, бірақ сұрағым бар»' },
    { t: '{k:Марс} — «Қиындау болды»' },
    { t: '{k:Юпитер} — «Көмек керек»' },
    { t: '{k:Сатурн} — «Ұнамады, түсінбедім»' },
  ] },
  20: { title: 'Үй тапсырмасы', kicker: 'ҮЙГЕ', build: bye, lines: [
    { t: '{f:1) x⁴ − 20x² + 64 = 0}' },
    { t: '{f:2) (x + 1)² − (x + 1) − 6 = 0}' },
    { t: '{f:3) x⁴ − x² − 12 = 0}' },
    { t: '{k:Сау болыңдар!}' },
  ] },
};
