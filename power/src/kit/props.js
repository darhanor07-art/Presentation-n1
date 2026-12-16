import * as THREE from 'three';
import { mat, mesh, canvasTex } from './core.js';
import { box, cyl, sphere } from './geom.js';

/** textTex(text, {w,h,bg,fg,font,radius}) — табличка-текстура */
export function textTex(text, o = {}) {
  const w = o.w ?? 512, h = o.h ?? 256;
  return canvasTex((g) => {
    if (o.bg) { g.fillStyle = o.bg; if (o.radius) { g.beginPath(); g.roundRect(0, 0, w, h, o.radius); g.fill(); } else g.fillRect(0, 0, w, h); }
    g.fillStyle = o.fg || '#222'; g.font = o.font || `800 ${Math.round(h * 0.42)}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n');
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * h * 0.4));
  }, w, h);
}

/** labelSign(text, {w, h, post}) — стоячая табличка на колышке (3D); низ в y=0 */
export function labelSign(text, o = {}) {
  const w = o.w ?? 3, h = o.h ?? 1.5, g = new THREE.Group(); g.userData.bp = 'hide';
  const post = box(h * 0.08, (o.post ?? h * 1.4), h * 0.08, mat('wood_dark')); g.add(post);
  const tex = textTex(text, { w: 512, h: Math.round(512 * h / w), bg: o.bg || '#fff4d4', fg: o.fg || '#2a2113', radius: 24 });
  const board = mesh(new THREE.BoxGeometry(w, h, h * 0.06), [mat('#d9c9a0'), mat('#d9c9a0'), mat('#d9c9a0'), mat('#d9c9a0'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), mat('#d9c9a0')]);
  board.position.y = (o.post ?? h * 1.4) + h * 0.2; g.add(board);
  return g;
}

/** priceTag(text, {s}) — бирка-ценник, подвешенная на верёвочке (3D, кладётся на предмет) */
export function priceTag(text, o = {}) {
  const s = o.s ?? 1, g = new THREE.Group(); g.userData.bp = 'hide';
  const tex = textTex(text, { w: 512, h: 256, bg: '#fff7e0', fg: '#2a2113', radius: 30, font: '800 78px Inter' });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide });
  const t = mesh(new THREE.PlaneGeometry(2 * s, 1 * s), m); t.position.y = 0.5 * s; t.castShadow = true; g.add(t);
  const stick = cyl(0.04 * s, 0.04 * s, 0.9 * s, mat('#b99a5c')); stick.position.set(0, 0, -0.01 * s); g.add(stick);
  return g;
}

export function table(w, d, h, material, o = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const top = box(w, o.t ?? h * 0.08, d, material); top.position.y = h - (o.t ?? h * 0.08); g.add(top);
  const lm = o.legMat || mat('wood_dark', { repeat: [1, 2] });
  const lw = Math.min(w, d) * 0.05;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const l = box(lw, h - (o.t ?? h * 0.08), lw, lm); l.position.set(sx * (w / 2 - lw), 0, sz * (d / 2 - lw)); g.add(l);
  }
  return g;
}

export function bench(len = 2.2, o = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const wm = mat('wood_light', { repeat: [1, 1] }), mm = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.5, metalness: 0.6 });
  const s = o.s ?? 1;
  const seat = box(len, 0.06 * s, 0.45 * s, wm); seat.position.y = 0.45 * s; g.add(seat);
  const back = box(len, 0.35 * s, 0.05 * s, wm); back.position.set(0, 0.7 * s, -0.2 * s); back.rotation.x = -0.15; g.add(back);
  for (const x of [-len * 0.4, len * 0.4]) { const l = box(0.06 * s, 0.45 * s, 0.45 * s, mm); l.position.x = x; g.add(l); }
  return g;
}

export function lamp(h = 4, o = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const mm = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.45, metalness: 0.7 });
  g.add(cyl(h * 0.022, h * 0.03, h, mm));
  const head = sphere(h * 0.07, new THREE.MeshStandardMaterial({ color: '#fff4d0', emissive: '#ffd98a', emissiveIntensity: o.glow ?? 1.2 }), { cast: false });
  head.position.y = h + h * 0.05; g.add(head);
  return g;
}

/** простая фигура человека (≈1.75 ед. высотой при s=1) */
export function person(color = '#e0573f', o = {}) {
  const s = o.s ?? 1, g = new THREE.Group(); g.userData.bp = 'hide';
  const cm = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const pm = new THREE.MeshStandardMaterial({ color: o.pants || '#2b3550', roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: o.skin || '#e6b894', roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ color: o.hair || '#2a1d14', roughness: 0.9 });
  const body = new THREE.Group(); g.add(body);
  const torso = mesh(new THREE.CapsuleGeometry(0.2 * s, 0.45 * s, 6, 12), cm); torso.position.y = 1.12 * s; body.add(torso);
  const head = mesh(new THREE.SphereGeometry(0.15 * s, 16, 12), skin); head.position.y = 1.62 * s; body.add(head);
  const cap = mesh(new THREE.SphereGeometry(0.155 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hair); cap.position.y = 1.64 * s; body.add(cap);
  const mkLimb = (x, y, len, rad, m) => {
    const p = new THREE.Group(); p.position.set(x * s, y * s, 0);
    const l = mesh(new THREE.CapsuleGeometry(rad * s, (len - 2 * rad) * s, 4, 8), m); l.position.y = -len * s / 2; p.add(l); body.add(p); return p;
  };
  const legL = mkLimb(-0.1, 0.85, 0.85, 0.085, pm), legR = mkLimb(0.1, 0.85, 0.85, 0.085, pm);
  const armL = mkLimb(-0.29, 1.4, 0.62, 0.065, cm), armR = mkLimb(0.29, 1.4, 0.62, 0.065, cm);
  g.userData.gait = (ph) => {
    const a = Math.sin(ph * 2.0) * 0.7;
    legL.rotation.x = a; legR.rotation.x = -a; armL.rotation.x = -a * 0.8; armR.rotation.x = a * 0.8;
    body.position.y = Math.abs(Math.cos(ph * 2.0)) * 0.04 * s;
  };
  g.userData.gait(0);
  return g;
}

/** car(color, {s}) — упрощённая машина (длина ≈4.2·s), капот к +Z */
export function car(color = '#c0392b', o = {}) {
  const s = o.s ?? 1, g = new THREE.Group(); g.userData.bp = 'hide';
  const bm = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5 });
  const gl = new THREE.MeshStandardMaterial({ color: '#1b2a38', roughness: 0.1, metalness: 0.6 });
  const b = box(1.8 * s, 0.6 * s, 4.2 * s, bm); b.position.y = 0.35 * s; g.add(b);
  const c = box(1.55 * s, 0.55 * s, 2.1 * s, gl); c.position.set(0, 0.95 * s, -0.2 * s); g.add(c);
  const roof = box(1.5 * s, 0.06 * s, 1.9 * s, bm); roof.position.set(0, 1.5 * s, -0.2 * s); g.add(roof);
  const wm = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.36 * s, 0.36 * s, 0.28 * s, wm, { center: true }); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.92 * s, 0.36 * s, sz * 1.35 * s); g.add(w);
  }
  return g;
}

/** house(w, d, h, {roofH, wall:'brick', roof:'roof'}) — домик (двускатная крыша, конёк вдоль X) */
export function house(w, d, h, o = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const wm = mat(o.wall || 'facade', { repeat: [w / 4, h / 4] });
  g.add(box(w, h, d, wm));
  const rh = o.roofH ?? h * 0.5;
  const sh = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.2, 0), new THREE.Vector2(d / 2 + 0.2, 0), new THREE.Vector2(0, rh)]);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.4, bevelEnabled: false }); rg.translate(0, 0, -(w + 0.4) / 2); rg.rotateY(Math.PI / 2);
  const roof = mesh(rg, mat(o.roof || 'roof', { repeat: [1, 1] })); roof.position.y = h; g.add(roof);
  return g;
}
