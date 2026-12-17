import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, mesh, canvasTex, CUR } from './core.js';
import { box } from './geom.js';
import { Cat } from '../cats/cat.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const ROLE = {
  x: { bg: '#FFB066', fg: '#2a1606' }, t: { bg: '#C39BFF', fg: '#1d0c3a' }, n: { bg: '#FFF1D0', fg: '#2a2113' },
  op: { bg: null, fg: '#F4EEFF' }, bad: { bg: '#FF6B6B', fg: '#3a0808' }, ok: { bg: '#8BE56A', fg: '#0d2a08' },
  warn: { bg: '#FFD166', fg: '#3a2a00' }, folder: { bg: '#E8C88A', fg: '#3a2410' },
  ink: { bg: '#2f5a49', fg: '#F5F1E6' }, q: { bg: '#FFFFFF', fg: '#1a1426' },
};

/** Ою-өрнекті текст-текстура (Inter қалың) */
export function textCanvas(text, w, h, role, o = {}) {
  const r = ROLE[role] || ROLE.n;
  return canvasTex((g) => {
    if (r.bg) { g.fillStyle = r.bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, h * 0.18); g.fill(); g.strokeStyle = 'rgba(40,20,60,.55)'; g.lineWidth = 5; g.stroke(); }
    g.fillStyle = r.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = o.fs || Math.round(h * 0.56);
    const lines = String(text).split('\n');
    const setF = () => { g.font = `800 ${fs}px Inter, 'JetBrains Mono', sans-serif`; };
    setF();
    const widest = () => Math.max(...lines.map((l) => g.measureText(l).width));
    while (fs > 10 && (widest() > w * 0.88 || fs * 1.15 * lines.length > h * 0.92)) { fs -= 2; setF(); }
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.15 + fs * 0.04));
  }, w, h);
}

/** тақтай-плитка (бет + арт жағы), оң жағы +z. flip(p) p∈[0,1] — Y бойынша бұру */
export function tile(text, role = 'n', o = {}) {
  const hgt = o.h ?? 1.5, len = [...String(text).split('\n').reduce((a, b) => (b.length > a.length ? b : a), '')].length;
  const wd = o.w ?? Math.max(hgt * (role === 'op' ? 0.62 : 0.9), hgt * (0.2 + 0.44 * len));
  const g = new THREE.Group();
  const th = hgt * 0.14;
  const solid = ROLE[role].bg;
  if (solid) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(wd, hgt, th, 2, th * 0.45), new THREE.MeshStandardMaterial({ color: solid, roughness: 0.4 }));
    b.castShadow = true; b.receiveShadow = true; b.userData.bp = 'fill'; g.add(b); g.userData.body = b;
  }
  const px = o.px || 128, tw = Math.round(px * wd / hgt);
  const mk = (txt, rl, z, ry) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(wd, hgt), new THREE.MeshBasicMaterial({ map: textCanvas(txt, tw, px, rl, { fs: txt === o.back ? (o.backFs || o.fs) : o.fs }), transparent: true, toneMapped: false, depthWrite: false }));
    p.position.z = z; p.rotation.y = ry; p.userData.bp = 'hide'; p.layers.enable(1); g.add(p); return p;
  };
  g.userData.front = mk(text, role, th / 2 + 0.01, 0);
  if (o.back) { g.userData.back = mk(o.back, o.backRole || role, -th / 2 - 0.01, Math.PI); if (solid && ROLE[o.backRole || role].bg) g.userData.body.material.color.set(ROLE[o.backRole || role].bg); }
  g.userData.w = wd; g.userData.h = hgt;
  g.userData.flip = (p) => { g.rotation.y = p * Math.PI; if (g.userData.body && o.backRole) { g.userData.body.material.color.set(p > 0.5 ? ROLE[o.backRole].bg : solid); } };
  return g;
}
/** жол: tokens=[[text, role, opts?]…] → {group, tiles, width} */
export function eqRow(tokens, o = {}) {
  const g = new THREE.Group(), gap = o.gap ?? 0.16, tiles = [];
  let x = 0;
  tokens.forEach(([txt, role, opt]) => {
    const t = tile(txt, role, Object.assign({ h: o.h ?? 1.5 }, opt || {})); t.position.x = x + t.userData.w / 2; x += t.userData.w + gap; g.add(t); tiles.push(t);
  });
  const W = x - gap; g.children.forEach((c) => { c.position.x -= W / 2; });
  g.userData.width = W; return { group: g, tiles, width: W };
}

/* ───── жарық: сәуле, жарқыл ───── */
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; return glowTex;
}
export function glow(color, size, opacity = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1); s.userData.bp = 'hide'; s.renderOrder = 50; return s;
}
let starTex = null;
export function sparkle(color = '#FFE14D', size = 0.8) {
  if (!starTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill();
    starTex = new THREE.CanvasTexture(c); starTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1); s.userData.bp = 'hide'; s.renderOrder = 60; return s;
}
/** күн сәулесі (терезеден еденге): ұзын жартылай мөлдір әйнек */
export function sunShaft(from, to, wid = 3.2) {
  const len = from.distanceTo(to);
  const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,236,190,0)'); gr.addColorStop(1, 'rgba(255,236,190,.55)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0.75 });
  const grp = new THREE.Group(); grp.userData.bp = 'hide';
  for (const rz of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), m); p.rotation.y = rz; p.renderOrder = 40; grp.add(p); }
  const mid = from.clone().add(to).multiplyScalar(0.5); grp.position.copy(mid);
  grp.quaternion.setFromUnitVectors(P3(0, 1, 0), to.clone().sub(from).normalize());
  return grp;
}

/* ───── сынып ───── */
export const SUN_DIR = P3(-0.62, 0.62, 0.5).normalize();
/** ctx.env + жарықтар (LOCKED LIGHT: күндізгі интерьер) + бөлме. o: {lamp:[x,y,z], window:true} */
export function classroom(ctx, o = {}) {
  const R = ctx.root, size = ctx.f.size, c = ctx.f.center;
  ctx.env({
    sky: ['#2a2350', '#473a78', '#1a1432'], envSky: ['#8C98FF', '#c8c4ee', '#6A588C'], envLights: true, fog: null,
    hemiSky: '#8C98FF', hemiGround: '#6A588C', hemiI: 1.0, ambient: ['#DCDCFF', 0.5], sunColor: '#FFE4B5', sunI: o.sunI ?? 2.4, envI: 0.45,
    sun: SUN_DIR.clone(), exposure: 1.0, extent: size * 2.4,
  });
  ctx.lights = [];
  const sunPos = c.clone().addScaledVector(SUN_DIR, 18);
  ctx.lights.push({ pos: sunPos, col: new THREE.Color('#FFE4B5'), i: 3.0, key: true });
  // еден
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), mat('parquet', { repeat: [10, 7], rough: 0.3, tint: '#a58fd0' }));
  fl.material.envMapIntensity = 0.9; fl.receiveShadow = true; fl.userData.bp = 'hide'; fl.position.y = 0; R.add(fl);
  // арт қабырға
  const wallZ = o.wallZ ?? -7;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 16), mat('wall_plaster', { repeat: [8, 2], rough: 0.9, tint: '#d9ccf2' }));
  wall.position.set(0, 8, wallZ); wall.receiveShadow = true; wall.userData.bp = 'hide'; R.add(wall);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), mat('wall_plaster', { repeat: [6, 2], rough: 0.9, tint: '#cdbfe8' }));
  wl.rotation.y = Math.PI / 2; wl.position.set(-21, 8, wallZ + 20); wl.receiveShadow = true; wl.userData.bp = 'hide'; R.add(wl);
  const base = box(60, 0.7, 0.25, mat('wood_dark', { repeat: [8, 1] }), { cast: false, center: true }); base.position.set(0, 0.35, wallZ + 0.12); base.userData.bp = 'hide'; R.add(base);
  // терезе (сол қабырғада): жарқын қуыс + рама + жарқыл
  if (o.window !== false) {
    const wx = -20.8, wy = 8.2, wz = wallZ + 11;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF4D8').multiplyScalar(1.6), toneMapped: false }));
    win.rotation.y = Math.PI / 2; win.position.set(wx, wy, wz); win.userData.bp = 'hide'; R.add(win);
    const fm = mat('wood_light', { repeat: 1, tint: '#f0e8ff' });
    const bars = [[9.4, 0.5, 0, 4.1], [9.4, 0.5, 0, -4.1], [0.5, 8.6, 4.6, 0], [0.5, 8.6, -4.6, 0], [0.3, 8, 0, 0], [9, 0.3, 0, 0]];
    bars.forEach(([w, h, dx, dy]) => { const b = box(0.3, h, w, fm, { cast: false, center: true }); b.position.set(wx + 0.1, wy + dy, wz + dx); b.userData.bp = 'hide'; R.add(b); });
    const gl = glow('#FFE2A8', 15, 0.8); gl.position.set(wx + 1, wy, wz); R.add(gl);
    const shaft = sunShaft(P3(wx + 1, wy, wz), P3(-4, 0.05, wz - 7), 4.2); R.add(shaft); ctx.shaft = shaft;
  }
  return { floor: fl, wallZ };
}
/** тақта: рама + chalkboard текстурасы; тақта жазықтығы +z жаққа қарайды */
export function chalkBoard(w, h, o = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const f = box(w + 0.6, h + 0.6, 0.35, mat('wood_dark', { repeat: [3, 1], rough: 0.5 }), { center: true }); g.add(f);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('chalkboard', { repeat: [1.5, 1], rough: 0.95, tint: o.tint || '#bfe0d0' }));
  b.position.z = 0.19; b.receiveShadow = true; g.add(b);
  const tray = box(w * 0.9, 0.18, 0.5, mat('wood_dark'), { cast: false }); tray.position.set(0, -h / 2 - 0.35, 0.18); g.add(tray);
  g.userData.surface = b; return g;
}
export function corkBoard(w, h) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const f = box(w + 0.4, h + 0.4, 0.25, mat('wood_light', { repeat: 1 }), { center: true }); g.add(f);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('corkboard', { repeat: [1, 1], rough: 0.95 })); b.position.z = 0.14; g.add(b);
  [['#FF8FB1', -0.25, 0.2, 0.1], ['#9BE3FF', 0.2, 0.15, -0.08], ['#FFE14D', -0.05, -0.2, 0.05]].forEach(([c, x, y, r]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.3, h * 0.34), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })); p.position.set(x * w, y * h, 0.17); p.rotation.z = r; g.add(p); });
  return g;
}
/** парта: тақта + аяқ */
export function desk(w = 6, d = 3, h = 2.2) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const top = box(w, 0.28, d, mat('wood_light', { repeat: [w / 3, d / 3], rough: 0.3 }), { center: true }); top.position.y = h; g.add(top);
  for (const sx of [-1, 1]) { const l = box(0.22, h, d * 0.8, mat('#6a5a8a', { rough: 0.5, metal: 0.4 }), { center: true }); l.position.set(sx * (w / 2 - 0.4), h / 2, 0); g.add(l); }
  g.userData.top = h + 0.14; return g;
}
export function cat(ctx, idx, o = {}) { const c = new Cat(ctx, idx, o); ctx.root.add(c.group); ctx.update((dt, t) => c.update(dt, t)); return c; }
/** үстел шамы */
export function deskLamp(ctx, x, y, z, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.userData.bp = 'hide';
  const m = new THREE.MeshStandardMaterial({ color: '#3a3358', roughness: 0.4, metalness: 0.4 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.2, 20), m); b.position.y = 0.1; g.add(b);
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), m); a.position.set(0, 1.4, 0); a.rotation.z = 0.25; g.add(a);
  const sh = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.9, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#ffb84d', roughness: 0.5, side: THREE.DoubleSide })); sh.position.set(-0.7, 2.7, 0); sh.rotation.z = 0.25; g.add(sh);
  const gl = glow('#FFC66B', 4.5, 0.9); gl.position.set(-0.7, 2.3, 0.2); g.add(gl);
  const pos = new THREE.Vector3(x - 0.7, y + 2.3, z + 0.6);
  ctx.lights && ctx.lights.push({ pos, col: new THREE.Color('#FFC66B'), i: 1.4 });
  const pl = new THREE.PointLight('#FFB866', 14, 24, 2); pl.position.copy(pos).sub(g.position); g.add(pl);
  ctx.root.add(g); return g;
}
