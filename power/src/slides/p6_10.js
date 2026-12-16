/* Есептер 6–10 (слайдтар 14–18). API — slides/README.md; образцы — p1_5.js. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const { mat: M } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const V_PLANE = { normal: P3(0, 0, 1), up: P3(0, 1, 0) };
const mod = (a, n) => ((a % n) + n) % n;
const frac = (x) => x - Math.floor(x);
const STD = (c) => new THREE.MeshStandardMaterial(c);
const DAY = ['#4f93e0', '#dbeaf6', '#7aa05a'];

// ───────────────────────── 6. Лифт (разрез шахты) ─────────────────────────
function s6(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([0, 10.8, 0], 22, { halfW: 6.5, halfH: 12.3 });
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.8) });
  const R = ctx.root, H = 23;
  R.add(kit.ground('paving', 22 * 70, 0.3));
  const conc = (w, h, d, x, y, z, rep = [1, 3]) => { const b = kit.box(w, h, d, M('concrete', { repeat: rep, rough: 0.9 })); b.position.set(x, y, z); b.userData.bp = 'fill'; R.add(b); return b; };
  conc(4.2, H, 0.6, 0, 0, -1.9);                 // задняя стена шахты
  conc(0.7, H, 4.2, -2.1, 0, 0);                 // боковые стены (фронт открыт — разрез)
  conc(0.7, H, 4.2, 2.1, 0, 0);
  for (const y of [0, 3.3, 6.6, 9.9, 13.2, 16.5, 19.8, 23]) { const f = kit.box(4.2, 0.3, 4.6, M('concrete', { repeat: [2, 2] })); f.position.set(0, y, 0.1); f.userData.bp = 'hide'; R.add(f); }
  const mach = kit.box(3.2, 1.6, 2.6, STD({ color: '#3b4452', roughness: 0.5, metalness: 0.5 })); mach.position.set(0, H, -0.2); R.add(mach);
  const cabin = new THREE.Group(); R.add(cabin);
  const cb = kit.box(2.4, 2.6, 2.2, STD({ color: '#c9ced4', roughness: 0.3, metalness: 0.7 })); cb.position.y = 0.1; cabin.add(cb);
  const door = kit.box(1.5, 2.2, 0.06, STD({ color: '#8a929c', roughness: 0.3, metalness: 0.8 }), { cast: false }); door.position.set(0, 0.3, 1.12); cabin.add(door);
  const rope = kit.cyl(0.05, 0.05, 1, STD({ color: '#222' }), { center: true }); rope.userData.bp = 'hide'; R.add(rope);
  const cw = kit.box(0.8, 2.4, 0.8, M('concrete', { repeat: 1 })); cw.position.set(1.4, 0, -1.2); cw.userData.bp = 'hide'; R.add(cw);
  R.add(kit.annoLine([P3(-4.4, 0, 2.4), P3(4.4, 0, 2.4)], { layers: [0], w: 1.5, color: '#ffffff', dashed: true }));
  R.add(kit.treesScatter({ minX: -60, maxX: 60, minZ: -80, maxZ: -20, exclude: () => false }, 20, 3, { h: [8, 14] }));
  ctx.side('c', [[P3(-3.6, 0, 2.6), P3(-3.6, 20, 2.6)]], { out: P3(-1, 0, 0), labelOff: 0.1, dim: 0.07 });
  ctx.side('r', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('w', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('q', [[P3(0, 0, 0)]], { kind: 'tag' });
  const cy = (t) => 1.9 + 0.55 * t;
  kit.followLabel(ctx, 'r', (t) => P3(0, cy(t) + 2.3, 2.6));
  kit.followLabel(ctx, 'w', (t) => P3(3.3, cy(t) + 0.2, 2.6));
  kit.followLabel(ctx, 'q', (t) => P3(-3.3, cy(t) + 0.2, 2.6));
  ctx.update((dt, t) => {
    const y = cy(t); cabin.position.set(0, y, 0.1);
    const len = Math.max(0.01, H - y - 1.4); rope.scale.y = len; rope.position.set(0, y + 1.4 + len / 2, -0.2);
  });
}

// ───────────────────────── 7. Су сорғысы ─────────────────────────
function s7(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([2, 6.4, 0], 14, { halfW: 10, halfH: 7.6 });
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.7) });
  const R = ctx.root, TX = 5, TH = 10;
  R.add(kit.ground('grass', 14 * 70, 0.3));
  R.add(kit.water({ w: 18, d: 14 }, 'water_pond', { repeat: 0.12, y: 0.03, x: -9.5, z: 2, speed: 0.012 }));
  const bank = kit.box(2.4, 0.5, 6, M('brick', { repeat: [1, 1] })); bank.position.set(-0.2, 0, 1); bank.userData.bp = 'hide'; R.add(bank);
  const pump = new THREE.Group(); pump.position.set(1.4, 0, 0.5); R.add(pump);
  pump.add(kit.box(2.2, 1.4, 1.6, STD({ color: '#2f6fb5', roughness: 0.4, metalness: 0.5 })));
  const mot = kit.cyl(0.55, 0.55, 1.6, STD({ color: '#d9261c', roughness: 0.4 }), { seg: 18, center: true }); mot.rotation.z = Math.PI / 2; mot.position.set(-0.2, 1.9, 0); pump.add(mot);
  const steel = STD({ color: '#8f98a3', roughness: 0.3, metalness: 0.9 });
  const pipe = kit.tube([P3(-4, 0.3, 1.0), P3(0.4, 0.3, 1.0), P3(2.6, 0.7, 1.9), P3(TX - 1.9, 0.7, 2.0), P3(TX - 1.9, TH, 2.0)], 0.3, steel, false, { smooth: false, round: 0.5 });
  pipe.userData.bp = 'hide'; R.add(pipe);
  R.add(kit.annoLine([P3(-4, 0.3, 1.0), P3(0.4, 0.3, 1.0), P3(2.6, 0.7, 1.9), P3(TX - 1.9, 0.7, 2.0), P3(TX - 1.9, TH, 2.0)], { layers: [1], w: 3 }));
  const tower = kit.merged(kit.mastGeos(TH, 3.0, 5, 0.2), STD({ color: '#6b7380', roughness: 0.5, metalness: 0.6 })); tower.position.set(TX, 0, 0); R.add(tower);
  const tank = kit.cyl(2.3, 2.3, 2.6, STD({ color: '#cfd6de', roughness: 0.35, metalness: 0.6 }), { seg: 32 }); tank.position.set(TX, TH, 0); tank.userData.bp = 'fill'; R.add(tank);
  const lid = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.8, 32), STD({ color: '#8a929c', roughness: 0.4, metalness: 0.6 })); lid.position.set(TX, TH + 3.0, 0); lid.castShadow = true; R.add(lid);
  const drops = []; for (let i = 0; i < 10; i++) { const d = kit.sphere(0.34, new THREE.MeshBasicMaterial({ color: '#7fd0ff', toneMapped: false }), { cast: false, seg: 8 }); d.userData.bp = 'hide'; R.add(d); drops.push(d); }
  const path = [P3(-3.6, 0.3, 1.0), P3(0.4, 0.3, 1.0), P3(2.6, 0.7, 1.9), P3(TX - 1.9, 0.7, 2.0), P3(TX - 1.9, TH, 2.0)];
  const tp = kit.trailLine(path, '#7fd0ff', {}); const L = tp.userData.total;
  R.add(kit.treesScatter({ minX: -70, maxX: 70, minZ: -80, maxZ: -16, exclude: () => false }, 20, 8, { h: [5, 9] }));
  ctx.side('c', [[P3(8.8, 0, 1.2), P3(8.8, TH, 1.2)]], { out: P3(1, 0, 0), labelOff: 0.09, dim: 0.07 });
  ctx.side('r', [[P3(TX, TH + 1.3, 2.4)]], { kind: 'tag' });
  ctx.side('w', [[P3(1.4, 3.0, 1.4)]], { kind: 'tag' });
  ctx.side('q', [[P3(-3.2, 3.6, 1.4)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    drops.forEach((d, i) => { const p = tp.pointAt(frac(t * 0.12 + i / 10)); d.position.copy(p.pos); });
  });
}

// ───────────────────────── 8. Автомобильдің тарту күші ─────────────────────────
function s8(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([1.2, 1.8, 0], 8, { halfW: 6.4, halfH: 2.5 });
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.6) });
  const R = ctx.root, V = 9;
  R.add(kit.ground('grass', 8 * 70, 0.3));
  R.add(kit.scrollGround('asphalt', 140, 0.35, { speed: V, depth: 12 }).translateY(0.02));
  const dashes = []; for (let i = 0; i < 12; i++) { const d = kit.box(2.4, 0.02, 0.22, STD({ color: '#f2f2f2', roughness: 0.6 }), { cast: false }); d.position.set(0, 0.04, -2.4); d.userData.bp = 'hide'; R.add(d); dashes.push([d, i * 6]); }
  const edge = kit.box(120, 0.02, 0.2, STD({ color: '#f2f2f2' }), { cast: false }); edge.position.set(0, 0.04, 3.2); edge.userData.bp = 'hide'; R.add(edge);
  const posts = []; for (let i = 0; i < 8; i++) { const p = kit.box(0.12, 0.9, 0.12, STD({ color: '#e8e8e8' })); p.position.set(0, 0, 3.8); p.userData.bp = 'hide'; R.add(p); posts.push([p, i * 8]); }
  const car = kit.car('#c0392b', { s: 1.45 }); car.rotation.y = Math.PI / 2; car.position.y = 0.0; car.userData.bp = undefined; R.add(car);
  R.add(kit.treesScatter({ minX: -60, maxX: 60, minZ: -50, maxZ: -8, exclude: () => false }, 24, 5, { h: [5, 9] }));
  const hill = kit.box(160, 3, 6, M('grass', { repeat: [30, 1] })); hill.position.set(0, 0, -9); hill.userData.bp = 'hide'; R.add(hill);
  ctx.side('b', [[P3(-2.6, 3.2, 0.3), P3(3.4, 3.2, 0.3)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.08 });
  ctx.side('q', [[P3(3.9, 0.95, 1.0), P3(7.0, 0.95, 1.0)]], { kind: 'vec', out: P3(0, 0, 1), labelOff: 0.1, dim: 0.1 });
  ctx.side('p', [[P3(2.4, 1.9, 1.3)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    dashes.forEach(([d, x0]) => { d.position.x = mod(x0 - V * t + 36, 72) - 36; });
    posts.forEach(([p, x0]) => { p.position.x = mod(x0 - V * t + 32, 64) - 32; });
  });
}

// ───────────────────────── 9. Екі кран ─────────────────────────
function s9(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([1, 12.5, 0], 26, { halfW: 17.5, halfH: 14 });
  ctx.env({ sky: DAY, sun: P3(-0.5, 0.8, 0.8) });
  const R = ctx.root, X1 = -9, X2 = 9, JIB = 8;
  R.add(kit.ground('grass', 26 * 70, 0.3));
  const pav = kit.slab([[-18, 7], [20, 7], [20, -6], [-18, -6]], 0.08, M('paving', { repeat: 0.3 })); pav.userData.bp = 'hide'; R.add(pav);
  const c1 = kit.crane({ mast: 14, jib: JIB, counter: 4 }); c1.position.x = X1; R.add(c1);
  const c2 = kit.crane({ mast: 24, jib: JIB, counter: 4 }); c2.position.x = X2; R.add(c2);
  const l1 = kit.crateLoad({ w: 2.2, h: 1.8, d: 2.2, tex: '#c8582b' }), l2 = kit.crateLoad({ w: 1.8, h: 1.5, d: 1.8, tex: '#3f7fc4' });
  c1.hook.add(l1); c2.hook.add(l2);
  const bld = kit.box(10, 11, 6, M('facade', { repeat: [1, 1.2] })); bld.position.set(-1, 0, -11); bld.userData.bp = 'hide'; R.add(bld);
  R.add(kit.treesScatter({ minX: -120, maxX: 120, minZ: -150, maxZ: -30, exclude: () => false }, 30, 6, { h: [8, 14] }));
  const HX = 5;   // крюк на jib-оси
  const h1 = (t) => 6.6 + 0.30 * t, h2 = (t) => 6.6 + 0.40 * t;
  ctx.side('c', [[P3(X1 - 3.4, 0, 2.6), P3(X1 - 3.4, 10, 2.6)]], { out: P3(-1, 0, 0), labelOff: 0.09, dim: 0.07 });
  ctx.side('c2', [[P3(X2 - 3.6, 0, 2.6), P3(X2 - 3.6, 20, 2.6)]], { out: P3(-1, 0, 0), labelOff: 0.09, dim: 0.07 });
  ctx.side('r', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('r2', [[P3(0, 0, 0)]], { kind: 'tag' });
  ctx.side('w', [[P3(X1 + 3.4, 3.0, 2.6)]], { kind: 'tag' });
  ctx.side('w2', [[P3(X2 + 4.4, 3.0, 2.6)]], { kind: 'tag' });
  ctx.side('q', [[P3(X1 + 1.6, 16.8, 2.4)], [P3(X2 + 1.6, 26.8, 2.4)]], { kind: 'tag' });
  kit.followLabel(ctx, 'r', (t) => P3(X1 + HX, h1(t) - 4.2, 2.2));
  kit.followLabel(ctx, 'r2', (t) => P3(X2 + HX, h2(t) - 3.9, 2.2));
  ctx.update((dt, t) => { c1.setHook(HX, h1(t)); c2.setHook(HX, h2(t)); });
}

// ───────────────────────── 10. Жүк пойызы ─────────────────────────
function s10(ctx) {
  ctx.plane(V_PLANE);
  ctx.focus([-5, 3.2, 0], 22, { halfW: 21.5, halfH: 6.2 });
  ctx.env({ sky: ['#4a8ddb', '#e9e2cf', '#a89a63'], sun: P3(-0.55, 0.7, 0.7) });
  const R = ctx.root, V = 8;
  R.add(kit.scrollGround('grass', 22 * 70, 0.22, { speed: V, tint: '#d2c47c' }));
  const track = kit.railTrack({ len: 200, x0: -100 }); R.add(track);
  const loco = kit.locomotive(); loco.position.y = kit.RAIL_Y; R.add(loco);
  const cols = ['#7b4a2c', '#5a6b4a'];
  [-12.9, -21.9].forEach((x, i) => { const w = kit.wagon({ len: 8, tex: cols[i] }); w.position.set(x, kit.RAIL_Y, 0); R.add(w); });
  R.add(kit.annoLine([P3(-100, 7.0, 0), P3(100, 7.0, 0)], { layers: [0], w: 2, color: '#222831' }));
  const poles = []; const pm = STD({ color: '#7d838c', roughness: 0.5, metalness: 0.7 });
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.userData.bp = 'hide'; const p = kit.cyl(0.14, 0.2, 8.0, pm, { seg: 8 }); p.position.z = -3.3; g.add(p); const a = kit.box(0.16, 0.16, 3.4, pm); a.position.set(0, 7.0, -1.65); g.add(a); R.add(g); poles.push(g); }
  R.add(kit.treesScatter({ minX: -120, maxX: 120, minZ: -100, maxZ: -14, exclude: () => false }, 30, 11, { h: [4, 7] }));
  const yV = kit.RAIL_Y + 6.4;
  ctx.side('b', [[P3(-5.2, yV, 0.4), P3(5.2, yV, 0.4)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.09 });
  ctx.side('q', [[P3(8.9, kit.RAIL_Y + 1.05, 0.4), P3(16.2, kit.RAIL_Y + 1.05, 0.4)]], { kind: 'vec', out: P3(0, 1, 0), labelOff: 0.09 });
  ctx.side('p', [[P3(0, kit.RAIL_Y + 2.6, 1.7)]], { kind: 'tag' });
  ctx.update((dt, t) => {
    const off = V * t; track.scroll(off);
    poles.forEach((g, i) => { g.position.x = mod(i * 20 - off + 90, 180) - 90; });
  });
}

export const SCENES = { 6: s6, 7: s7, 8: s8, 9: s9, 10: s10 };
