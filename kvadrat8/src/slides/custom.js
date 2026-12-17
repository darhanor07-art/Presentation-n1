/* Слайдтар 10, 11, 16–20: жұптық жұмыс, ұпай, қорғау, жеке жұмыс, стикер парағы, «Күн жүйесі», қоштасу. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { CATS } from '../cats/cat.js';
import { paintCat, CW, CH } from '../cats/paint.js';
import { PROBLEMS } from '../data/problems.js';
import { P3, clamp, eio, outC, outB, lerp, hash, stepTimes, curStep, room, bgDesks, chip } from './stage.js';
import { canvasTex } from '../kit/core.js';

const cam0 = (c, d = 22, pol = 78) => kit.orbitCam({ center: c, dist: d, polar: pol, azimuth: (t) => Math.sin(t * 0.2) * 5 - 4, fov: 38 });
const pop = (g, k, t, t0, dur = 0.55) => { const on = k && t0 !== null && t >= t0; g.visible = !!on; g.scale.setScalar(on ? Math.max(0.01, outB(clamp((t - t0) / dur))) : 0.01); };


function starShape(R1, R2) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? R2 : R1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }

/* Бағалау тақтасын ашу — үлкен батырма (әрекеті кейін қосылады) */
function bagalauButton(ctx) {
  const b = document.createElement('div'); b.className = 'bgbtn'; b.textContent = 'Бағалау тақтасын ашу';
  ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
  b.addEventListener('click', () => { /* TODO(§11): бағалау тақтасының оверлейін ашу */ document.dispatchEvent(new CustomEvent('kvadrat8:open-bagalau')); });
  ctx.hud.appendChild(b);
}
const chalk = (g, w) => { g.strokeStyle = 'rgba(255,255,255,.92)'; g.fillStyle = 'rgba(255,255,255,.92)'; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; };

/* ───────── 9. Жұптық жұмыс: мысық ережені айтады ───────── */
function rules(ctx) {
  const R = ctx.root;
  ctx.focus([1.8, 3.4, 0.5], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(15.6, 6.0); bd.position.set(0.2, 6.5, -6.8); R.add(bd);
  const dw = canvasTex((g, w, h) => {
    chalk(g, 7);
    g.beginPath(); g.arc(150, 190, 70, 0, 7); g.stroke(); g.strokeRect(128, 258, 44, 40);
    [[-1, -1], [0, -1.35], [1, -1], [-1.4, 0], [1.4, 0]].forEach(([dx, dy]) => { g.beginPath(); g.moveTo(150 + dx * 96, 190 + dy * 96); g.lineTo(150 + dx * 128, 190 + dy * 128); g.stroke(); });
    g.beginPath(); g.arc(520, 150, 56, 0, 7); g.stroke(); g.beginPath(); g.arc(440, 235, 16, 0, 7); g.stroke(); g.beginPath(); g.arc(410, 270, 9, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(960, 140, 130, 70, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(880, 235, 16, 0, 7); g.stroke(); g.beginPath(); g.arc(850, 270, 9, 0, 7); g.stroke();
    g.font = '700 70px Caveat, Inter'; g.textAlign = 'center'; g.fillText('ақылдас!', 960, 160); g.fillText('?', 520, 172);
    for (let i = 0; i < 5; i++) {
      const x = 130 + i * 250; g.beginPath(); g.arc(x, 470, 62, 0, 7); g.stroke(); g.font = '700 90px Caveat, Inter'; g.fillText(String(i + 1), x, 500);
      g.beginPath(); g.moveTo(x + 76, 470); g.lineTo(x + 172, 470); g.moveTo(x + 150, 450); g.lineTo(x + 174, 470); g.lineTo(x + 150, 490); g.stroke();
    }
    const sx = 1380, sy = 470; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 30 : 74; if (i) g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); else g.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } g.closePath(); g.stroke();
  }, 1560, 600);
  const dp = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 5.77), new THREE.MeshBasicMaterial({ map: dw, transparent: true, depthWrite: false, toneMapped: false })); dp.position.set(0.2, 6.5, -6.58); dp.userData.bp = 'hide'; R.add(dp);
  const xs = [-0.8, 1.0, 2.8, 4.6, 6.4], hs = [0.9, 1.65, 2.4, 3.15, 3.9], cols = ['#8E7BC9', '#7f9be0', '#6cc0b0', '#e3a85a', '#e07a9a'];
  const blocks = xs.map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, 0, 0.4);
    const b = kit.box(1.65, hs[i], 1.65, kit.mat(cols[i], { rough: 0.4 })); g.add(b);
    const num = kit.tile(String(i + 1), 'n', { h: 0.95, w: 0.95, fs: 84 }); num.position.set(0, hs[i] * 0.62, 0.84); g.add(num);
    const lab = kit.tile(i === 0 ? 'айнымалы' : '?', 'op', { h: 0.5, w: 1.5, fs: i === 0 ? 62 : 90 }); lab.position.set(0, hs[i] * 0.22, 0.84); g.add(lab);
    g.userData.T = 1.0 + i * 1.8; g.visible = false; R.add(g); return g;
  });
  const geo = new THREE.ExtrudeGeometry(starShape(0.95, 0.42), { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); ctx.track(geo);
  const trophy = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#FFD23F', roughness: 0.4, metalness: 0.1, emissive: '#c88a00', emissiveIntensity: 0.6 })); trophy.castShadow = true; trophy.position.set(6.4, 5.1, 0.4); R.add(trophy);
  const sp = [0, 1, 2, 3, 4, 5, 6].map(() => { const s = kit.sparkle('#FFE14D', 0.9); s.visible = false; R.add(s); return s; });
  const A = kit.cat(ctx, 0, { pos: [0.2, 0, 3.6], h: 3.8, side: 1 }), B = kit.cat(ctx, 3, { pos: [4.6, 0, 3.6], h: 3.8, side: -1 });
  const big = kit.cat(ctx, 1, { pos: [-5.0, 0, 4.2], h: 6.6, side: 1 }); big.setPose('point');
  const faces = ['happy', 'think', 'wink', 'laugh'];
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    blocks.forEach((g, i) => {
      const e = t - g.userData.T, fall = 0.7;
      g.visible = e > -fall;
      let y = 0, sy = 1;
      if (e < 0) { const u = clamp((e + fall) / fall); y = 9 * (1 - u * u); } else { const u = clamp(e / 0.5); sy = 1 - 0.28 * Math.sin(u * Math.PI) * (1 - u * 0.4); }
      g.position.y = Math.max(0, y); g.scale.set(1 + (1 - sy) * 0.3, sy, 1 + (1 - sy) * 0.3);
    });
    const k5 = t - blocks[4].userData.T;
    trophy.rotation.y = Math.sin(t * 1.4) * 0.35; trophy.position.y = 5.05 + Math.sin(t * 2) * 0.1;
    sp.forEach((s, i) => { const e = k5 > 0 ? clamp((k5 - i * 0.1) / 1.3) : 0; s.visible = e > 0 && e < 1; s.position.set(6.4 + Math.cos(i * 0.9) * 1.6 * e, 5.1 + Math.sin(i * 1.7) * 0.8 + e * 1.4, 1.2); s.material.opacity = 1 - e; s.scale.setScalar(0.4 + 0.7 * Math.sin(e * 3.14)); });
    const act = blocks.findIndex((g) => { const e = t - g.userData.T; return e > -1.3 && e < 0.5; });
    A.setPose(act >= 0 && act % 2 === 0 ? 'cheer' : 'idle'); B.setPose(act >= 0 && act % 2 === 1 ? 'cheer' : 'idle');
    A.setFace(act >= 0 && act % 2 === 0 ? 'happy' : 'default'); B.setFace(act >= 0 && act % 2 === 1 ? 'happy' : 'default');
    const k = curStep(S, t); big.setFace(k === 0 ? 'happy' : faces[k - 1]); big.setPose(k === 4 ? 'wave' : 'point');
  });
  ctx.camera(cam0(P3(1.8, 3.4, 0.5), 28, 76));
}

/* ───────── 10. Жұптық дескрипторлар және ұпай ───────── */
function score(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.6, 0], 13);
  room(ctx, { cork: true });
  const geo = new THREE.ExtrudeGeometry(starShape(0.55, 0.24), { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); ctx.track(geo);
  const gm = new THREE.MeshStandardMaterial({ color: '#FFD23F', roughness: 0.4, metalness: 0.1, emissive: '#c88a00', emissiveIntensity: 0.55 });
  const heights = [3.6, 2.6, 1.7], cnt = [3, 2, 1], xs = [-4.6, 0, 4.6];
  const peds = heights.map((h, i) => {
    const g = new THREE.Group(); g.position.x = xs[i];
    const b = kit.box(4.2, h, 3, kit.mat('#8E7BC9', { rough: 0.35, metal: 0.1 }), { center: true }); b.position.set(0, h / 2, 0); g.add(b);
    const lb = kit.tile(String(cnt[i]), 'n', { h: 1.4, w: 1.4, fs: 90 }); lb.position.set(0, h / 2, 1.55); g.add(lb);
    const stars = [];
    for (let k = 0; k < cnt[i]; k++) { const st = new THREE.Mesh(geo, gm); st.castShadow = true; st.position.set((k - (cnt[i] - 1) / 2) * 1.25, h + 0.66, 0.2); st.visible = false; g.add(st); stars.push(st); }
    g.userData.stars = stars; g.userData.h = h; R.add(g); return g;
  });
  const c = kit.cat(ctx, 3, { pos: [8.6, 0, 1.6], h: 4.6, side: 1 });
  const S = stepTimes(ctx, 5);
  ctx.update((dt, t) => {
    peds.forEach((g, i) => { const t0 = S[5] === null ? null : S[5] + i * 0.5, on = t0 !== null && t >= t0; g.userData.stars.forEach((s, k) => { const e = on ? clamp((t - t0 - k * 0.15) / 0.5) : 0; s.visible = e > 0; s.scale.setScalar(Math.max(0.01, outB(e))); s.rotation.y = Math.sin(t * 1.3 + k) * 0.25; s.position.y = g.userData.h + 0.66 + Math.abs(Math.sin(t * 2 + k + i)) * 0.12; }); });
    const k = curStep(S, t);
    c.setPose(k >= 5 ? 'cheer' : k >= 1 ? 'point' : 'idle'); c.setFace(k >= 5 ? 'happy' : k >= 1 ? 'think' : 'default'); c.hop = k >= 5 && t - S[5] < 1.5;
  });
  ctx.camera(cam0(P3(0.5, 3.6, 1.5), 27, 72));
}

/* ───────── 11. Математикалық детективтер ───────── */
const avCache = {};
function avatar(i) {
  if (avCache[i]) return avCache[i];
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  paintCat(c.getContext('2d'), { cat: CATS[i], face: 'happy', shut: 0, side: 1, pose: { ax: [-0.74, 2.0], ay: [1.32, 1.3], tilt: 0.05, lean: 3, lg: 1, tail: 0, bob: 0, prop: 'lens', look: 0 } });
  return (avCache[i] = c.toDataURL('image/png'));
}
function casesOverlay(ctx) {
  const el = document.createElement('div'); el.className = 'cases';
  PROBLEMS.forEach((p) => {
    const cc = document.createElement('div'); cc.className = 'cc';
    const ch = document.createElement('div'); ch.className = 'ch';
    const im = document.createElement('img'); im.src = avatar(p.cat); im.alt = ''; ch.appendChild(im);
    const nm = document.createElement('div');
    const a = document.createElement('div'); a.className = 'cn'; a.textContent = CATS[p.cat].name + ' тобы';
    const b = document.createElement('div'); b.className = 'ck'; b.textContent = 'ІС №' + p.n;
    nm.append(a, b); ch.appendChild(nm); cc.appendChild(ch);
    const e = document.createElement('div'); e.className = 'ce'; e.textContent = p.dano[0]; cc.appendChild(e);
    p.case.forEach((l) => { const d = document.createElement('div'); d.className = 'cl'; d.textContent = l; cc.appendChild(d); });
    el.appendChild(cc);
  });
  ctx.hud.appendChild(el); const h = document.getElementById('hud'); if (h) h.classList.add('over');
}
function detective(ctx) {
  const R = ctx.root;
  ctx.focus([0, 3.8, -1], 13);
  room(ctx, { cork: false, board: false });
  const ck = kit.corkBoard(16.5, 7.6); ck.position.set(-0.5, 6.6, -6.7); R.add(ck);
  const fx = [-6.0, -2.0, 2.0, 6.0], fy = [8.4, 5.6, 8.4, 5.6];
  const pinM = new THREE.MeshStandardMaterial({ color: '#d92f2f', roughness: 0.3 }), strM = new THREE.MeshStandardMaterial({ color: '#c8202a', roughness: 0.6 });
  const fold = fx.map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, fy[i], -6.35);
    const t = kit.tile('ІС №' + (i + 1), 'folder', { h: 2.2, w: 3.3, fs: 66 }); g.add(t);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), pinM); pin.position.set(0, 1.0, 0.2); g.add(pin);
    g.visible = false; R.add(g); return g;
  });
  const strings = [[0, 1], [1, 2], [2, 3], [0, 3]].map(([a, b]) => {
    const A = P3(fx[a], fy[a] + 1.0, -6.1), B = P3(fx[b], fy[b] + 1.0, -6.1), len = A.distanceTo(B);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), strM); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(P3(0, 1, 0), B.clone().sub(A).normalize()); m.userData.a = a; m.userData.b = b; m.visible = false; R.add(m); return m;
  });
  const cs = [0, 1, 2, 3].map((id, i) => { const c = kit.cat(ctx, id, { pos: [-6.6 + i * 4.4, 0, 1.4 + (i % 2) * 0.6], h: 4.2, side: i < 2 ? -1 : 1 }); c.setPose('lens'); return c; });
  const S = stepTimes(ctx, 5);
  let ov = false;
  ctx.onStep((i) => { if (i >= 5 && !ov) { ov = true; casesOverlay(ctx); } });
  ctx.update((dt, t) => {
    fold.forEach((g, i) => pop(g, 1, t, S[i + 1] === null ? null : S[i + 1], 0.5));
    strings.forEach((m) => { m.visible = fold[m.userData.a].visible && fold[m.userData.b].visible; });
    const k = curStep(S, t);
    cs.forEach((c, i) => { c.setPose('lens'); c.setFace(k >= 2 && Math.floor(t * 0.5 + i) % 4 === 0 ? 'think' : k >= 4 ? 'happy' : 'default'); });
  });
  ctx.camera(cam0(P3(0.5, 4.4, -2), 29, 80));
}

/* ───────── 16. Қорғау ───────── */
function defence(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, -1], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(19, 8.2); bd.position.set(-1.5, 6.2, -6.8); R.add(bd);
  const rows = ['Қатені табады', 'Қай қадамда, неге', 'Дұрыс шығарады', 'Плакатта қорғайды'];
  const items = rows.map((tx, i) => { const g = new THREE.Group(); const a = kit.tile(String(i + 1), 'n', { h: 1.3, w: 1.3, fs: 90 }); a.position.x = -5.8; const b = kit.tile(tx, 'n', { h: 1.3, w: 8.2, fs: 62 }); b.position.x = -0.6; const ok = kit.tile('✓', 'ok', { h: 1.3, w: 1.3, fs: 90 }); ok.position.x = 4.6; g.add(a, b, ok); g.position.set(-1.0, 8.3 - i * 1.6, -6.45); R.add(g); g.userData.ok = ok; return g; });
  const cs = [1, 0, 3, 2].map((id, i) => kit.cat(ctx, id, { pos: [-1.5 + i * 3.2, 0, 2.2 - (i % 2) * 0.9], h: 4.0, side: i < 2 ? -1 : 1 }));
  const S = stepTimes(ctx, 5);
  ctx.update((dt, t) => {
    items.forEach((g, i) => { const on = S[i + 2] !== null && t >= S[i + 2]; g.userData.ok.visible = on; g.userData.ok.scale.setScalar(on ? Math.max(0.01, outB(clamp((t - S[i + 2]) / 0.5))) : 0.01); });
    const k = curStep(S, t);
    cs.forEach((c, i) => { c.setPose(k >= 5 ? 'cheer' : (i === 0 && k >= 1) ? 'lens' : 'idle'); c.setFace(k >= 5 ? 'happy' : 'default'); });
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
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    const k = curStep(S, t);
    cbs.forEach((g, i) => { g.userData.mk.visible = k >= i + 2 && t - S[i + 2] > 0.2; });
    c.setPose(k >= 4 ? 'point' : 'think'); c.setFace(k >= 4 ? 'happy' : 'think');
  });
  ctx.camera(cam0(P3(0.5, 3.8, 0.6), 25, 64));
}

/* ───────── 18. Сенің дискриминантың қандай? ───────── */
function discr(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, 0], 13);
  room(ctx, { cork: true, board: false });
  const AX = 3.2;
  const rail = kit.box(19, 0.14, 0.5, kit.mat('#d8cff5', { rough: 0.25, metal: 0.2 }), { center: true }); rail.position.set(0, AX, 0); R.add(rail);
  for (const sx of [-9.2, 9.2]) { const p = kit.box(0.3, AX, 0.3, kit.mat('#6a5a8a', { rough: 0.5, metal: 0.4 })); p.position.set(sx, 0, 0); R.add(p); }
  const specs = [{ cx: -6, c: -2.2, col: '#2fd05a', role: 'ok', txt: 'D > 0' }, { cx: 0, c: 0, col: '#ffcf3f', role: 'warn', txt: 'D = 0' }, { cx: 6, c: 1.6, col: '#ff5a5f', role: 'bad', txt: 'D < 0' }];
  const items = specs.map((s) => {
    const pts = []; for (let i = 0; i <= 24; i++) { const x = -2.6 + i * 5.2 / 24; pts.push(P3(s.cx + x, AX + 0.55 * x * x + s.c, 0.1)); }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, 0.21, 10); ctx.track(geo);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: s.col, roughness: 0.2, metalness: 0.15, emissive: s.col, emissiveIntensity: 0.35 })); m.castShadow = true; m.frustumCulled = false; R.add(m);
    const roots = s.c < 0 ? [-Math.sqrt(-s.c / 0.55), Math.sqrt(-s.c / 0.55)] : s.c === 0 ? [0] : [];
    const glows = roots.map((rx) => { const g = new THREE.Group(); g.position.set(s.cx + rx, AX, 0.12); const sp = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff7c0', toneMapped: false })); g.add(sp); g.add(kit.glow(s.col, 2.4, 0.9)); g.visible = false; R.add(g); return g; });
    const lb = kit.tile(s.txt, s.role, { h: 1.1, w: 2.6, fs: 70 }); lb.position.set(s.cx, 8.3, 0.1); lb.visible = false; R.add(lb);
    return { m, glows, lb, idx: geo.index.count };
  });
  const c = kit.cat(ctx, 3, { pos: [9.0, 0, 2.6], h: 4.4, side: 1 });
  const S = stepTimes(ctx, 4);
  const hop = (u) => { const a = P3(8.4, 0, 2.6), b = P3(-6.0, 1.2, 0.4); return P3(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * 4, lerp(a.z, b.z, u)); };
  ctx.update((dt, t) => {
    items.forEach((it, i) => {
      const t0 = S[i + 1], p = t0 === null ? 0 : clamp((t - t0) / 1.4);
      it.m.visible = p > 0; it.m.geometry.setDrawRange(0, Math.max(3, Math.floor(it.idx * eio(p) / 3) * 3));
      it.glows.forEach((g) => { g.visible = p > 0.95; g.scale.setScalar(1 + 0.15 * Math.sin(t * 4)); });
      pop(it.lb, 1, t, t0 === null ? null : t0 + 0.9, 0.4);
    });
    const k = curStep(S, t);
    if (k >= 4) { const u = clamp((t - S[4]) / 1.5); c.group.position.copy(hop(eio(u))); c.setPose('cheer'); c.setFace('laugh'); c.hop = false; }
    else { c.setPose(k >= 1 ? 'point' : 'idle'); c.setFace(k >= 1 ? 'happy' : 'default'); }
  });
  bagalauButton(ctx);
  ctx.camera(cam0(P3(0.5, 4.2, 0.6), 29, 78));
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
  bagalauButton(ctx);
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
  9: { title: 'Шешімді құрастыр', kicker: 'ЖҰПТЫҚ ЖҰМЫС', bubble: true, build: rules, lines: [
    { t: 'Әр жұпқа {k:қағаз} беріледі — онда есеп берілген.' },
    { t: 'Мақсат: шығару жолын {k:бірге ақылдасып} құрастыру.' },
    { t: 'Қадамдарды {k:ретімен} жазыңдар: 1 — {k:айнымалы енгізу}, 2 — …' },
    { t: 'Әрі қарай — {k:өздерің}! Бір-біріңе көмектесіңдер.' },
  ] },
  10: { title: 'Жұптық жұмыс: дескрипторлар', kicker: 'ЖҰПТЫҚ ЖҰМЫС', build: score, lines: [
    { t: '{k:Дескриптор}: жаңа айнымалы енгізеді;' },
    { t: 'квадрат теңдеу құрып, {k:шешеді};' },
    { t: '{k:жарамсыз түбірді} алып тастайды;' },
    { t: 'кері алмастыру жасап, {k:жауапты} жазады.' },
    { t: 'Қатесіз — {k:3 ★★★}, бір түзетумен — {k:2 ★★}, көмекпен — {k:1 ★}.' },
  ] },
  11: { title: 'Математикалық детективтер', kicker: 'ТОПТЫҚ ЖҰМЫС', build: detective, lines: [
    { t: 'Әр топқа бір {k:«іс»} — шығарылған есеп.' },
    { t: 'Шешімде {k:бір қате} жасырынған!' },
    { t: '1) {k:Қатені тап}. 2) Қай қадамда, {k:неге} кеткенін түсіндір.' },
    { t: '3) Есепті {k:дұрыс шығар}. 4) {k:Плакатта қорға}.' },
    { t: 'Барлық істер — {k:экранда}.' },
  ] },
  16: { title: 'Қорғау', kicker: 'ТОПТЫҚ ЖҰМЫС', build: defence, lines: [
    { t: '{k:Дескриптор}: шешімдегі {k:қатені табады};' },
    { t: 'қатенің {k:қай қадамда, неге} кеткенін түсіндіреді;' },
    { t: 'есепті {k:дұрыс шығарады};' },
    { t: '{k:плакатта} шешімін түсінікті қорғайды.' },
    { t: 'Топтар бірін-бірі бағалайды.' },
  ] },
  17: { title: 'Жеке жұмыс', kicker: 'ЖЕКЕ ЖҰМЫС', build: indiv, lines: [
    { t: '4 теңдеуді {k:өз бетіңше} шеш (4* — қосымша).' },
    { t: '{k:Дескриптор}: жаңа айнымалы енгізу арқылы квадрат теңдеуге келтіреді;' },
    { t: 'квадрат теңдеуді шешіп, {k:түбірлерін} табады;' },
    { t: 'алғашқы айнымалының {k:мәндерін} анықтайды.' },
  ] },
  18: { title: 'Сенің дискриминантың қандай?', kicker: 'БАҒАЛАУ', build: discr, lines: [
    { t: '{k:D > 0} — екі түбір: бәрін түсіндім!' },
    { t: '{k:D = 0} — бір түбір: түсіндім, бірақ сұрағым бар.' },
    { t: '{k:D < 0} — түбір жоқ: көмек керек.' },
    { t: 'Тақтаға шығып, {k:өз деңгейіңді бас}!' },
  ] },
  19: { title: 'Күн жүйесі', kicker: 'РЕФЛЕКСИЯ', build: solar, lines: [
    { t: 'Тақтаға шығып, өз {k:планетаңды} бас.' },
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
