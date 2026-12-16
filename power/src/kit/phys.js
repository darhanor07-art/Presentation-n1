import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, mesh, CUR } from './core.js';
import { box, cyl, ground } from './geom.js';
import { annoLine } from './marks.js';

/* Физические помощники «Қуат»: стрелки-векторы, фермы, рельсы, электровоз, башенный кран, лестница, привязка подписей.
   Всё — чистые функции времени; без Math.random(). */

const Y = new THREE.Vector3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** merged(geos, material, {cast, receive}) — объединить геометрии в один Mesh (экономия draw calls) */
export function merged(geos, material, o = {}) {
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  geos.forEach((x) => x.dispose());
  return mesh(g, material, o);
}

/** bar(a, b, t) — геометрия бруска сечением t×t между точками a и b */
export function bar(a, b, t = 0.12, round = false) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = round ? new THREE.CylinderGeometry(t / 2, t / 2, L, 8) : new THREE.BoxGeometry(t, L, t);
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}

/** lattice(len, h, w, bays, t) — решётчатая ферма вдоль X (низ в y=0, центр по z); возвращает массив геометрий */
export function latticeGeos(len, h, w, bays, t = 0.12, x0 = 0) {
  const G = [], P = (x, y, z) => new THREE.Vector3(x0 + x, y, z);
  const dx = len / bays;
  for (const z of [-w / 2, w / 2]) { G.push(bar(P(0, 0, z), P(len, 0, z), t), bar(P(0, h, z), P(len, h, z), t)); }
  for (let i = 0; i <= bays; i++) {
    const x = i * dx;
    G.push(bar(P(x, 0, -w / 2), P(x, 0, w / 2), t * 0.8), bar(P(x, h, -w / 2), P(x, h, w / 2), t * 0.8));
    for (const z of [-w / 2, w / 2]) G.push(bar(P(x, 0, z), P(x, h, z), t * 0.8));
    if (i < bays) for (const z of [-w / 2, w / 2]) G.push(bar(P(x, i % 2 ? h : 0, z), P(x + dx, i % 2 ? 0 : h, z), t * 0.7));
  }
  return G;
}

/** mastGeos(h, w, bays, t) — вертикальная решётчатая башня (4 стойки) */
export function mastGeos(h, w, bays, t = 0.16) {
  const G = [], dy = h / bays, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * w / 2, b * w / 2]);
  c.forEach(([x, z]) => G.push(bar(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h, z), t)));
  for (let i = 0; i <= bays; i++) {
    const y = i * dy;
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; G.push(bar(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]), t * 0.7));
      if (i < bays) G.push(bar(new THREE.Vector3(a[0], y + (i % 2 ? dy : 0), a[1]), new THREE.Vector3(b[0], y + (i % 2 ? 0 : dy), b[1]), t * 0.6)); }
  }
  return G;
}

/** arrow3(color, {r, head, hr, glow}) — объёмная стрелка-вектор (цилиндр + конус); a.place(from, to) — поставить/растянуть */
export function arrow3(color = '#FFB020', o = {}) {
  const r = o.r ?? 0.1, head = o.head ?? 0.55, hr = o.hr ?? r * 2.6;
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const mt = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.4, toneMapped: false });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14).translate(0, 0.5, 0), mt);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(hr, head, 20).translate(0, head / 2, 0), mt);
  shaft.castShadow = cone.castShadow = false; g.add(shaft, cone);
  g.place = (a, b) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    g.visible = L > 0.02; if (!g.visible) return g;
    g.position.copy(a); g.quaternion.setFromUnitVectors(Y, d.clone().normalize());
    const sl = Math.max(L - head, 0.001); shaft.scale.set(1, sl, 1); cone.position.y = sl; cone.scale.setScalar(L < head ? Math.max(0.2, L / head) : 1);
    return g;
  };
  return g;
}

/** scrollGround(texId, size, rpu, {speed (м/с, вдоль −X движется картинка), tint}) — земля с бегущей текстурой («беговая дорожка»): сцена
 *  остаётся неподвижной, а дорога едет назад со скоростью speed. Чистая функция времени. */
export function scrollGround(texId, size, rpu = 0.25, o = {}) {
  const dep = o.depth ?? size, av = !!o.alongV;  // depth — ширина полосы по Z; alongV — «колея» текстуры (ось V картинки) идёт вдоль X
  const g = av ? new THREE.PlaneGeometry(dep, size) : new THREE.PlaneGeometry(size, dep); g.rotateX(-Math.PI / 2); if (av) g.rotateY(Math.PI / 2);
  const m = mat(texId, { repeat: av ? [dep * rpu, size * rpu] : [size * rpu, dep * rpu], antiTile: true, rough: o.rough ?? 0.95, tint: o.tint });
  const mm = mesh(g, m, { cast: false }); mm.userData.bp = 'hide';
  if (CUR && m.map) {
    const t2 = m.map.clone(); t2.needsUpdate = true; m.map = t2; CUR.track(t2);
    const sp = o.speed ?? 1, dir = o.dir || [-1, 0];   // dir — куда едет картинка (−X = назад, при движении объекта к +X)
    const wrap = (x) => ((x % 1) + 1) % 1;
    CUR.update((dt, t) => { const vx = dir[0] * sp * rpu * t; if (av) t2.offset.set(0, wrap(vx)); else t2.offset.set(wrap(-vx), wrap(-dir[1] * sp * rpu * t)); });
  }
  return mm;
}

/** railTrack({len, x0, gauge}) — насыпь (gravel), шпалы (wood_dark, InstancedMesh), 2 рельса вдоль X. Верх рельса y = RAIL_Y. */
export const RAIL_Y = 0.78;
export function railTrack(o = {}) {
  const len = o.len ?? 80, x0 = o.x0 ?? 0, gauge = o.gauge ?? 1.52, g = new THREE.Group();
  const bed = box(len, 0.46, 4.6, mat('gravel', { repeat: [len / 3, 1.6], rough: 1 }), { receive: true });
  bed.position.set(x0 + len / 2, 0, 0); bed.userData.bp = 'hide'; g.add(bed);
  const n = Math.floor(len / 0.7);
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.2, 2.7), mat('wood_dark', { repeat: [1, 1] }), n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m4.makeTranslation(x0 + 0.35 + i * 0.7, 0.46 + 0.1, 0); sl.setMatrixAt(i, m4); }
  sl.castShadow = sl.receiveShadow = true; sl.userData.bp = 'hide'; g.add(sl);
  const span = n * 0.7;   // g.scroll(off) — «беговая дорожка»: шпалы едут назад на off м (чистая функция времени)
  g.scroll = (off) => { for (let i = 0; i < n; i++) { const x = ((((0.35 + i * 0.7 - off) % span) + span) % span); m4.makeTranslation(x0 + x, 0.46 + 0.1, 0); sl.setMatrixAt(i, m4); } sl.instanceMatrix.needsUpdate = true; };
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.35, metalness: 0.85 });
  for (const z of [-gauge / 2, gauge / 2]) {
    const r = box(len, 0.22, 0.14, steel); r.position.set(x0 + len / 2, 0.56, z); r.userData.bp = 'hide'; g.add(r);
    g.add(annoLine([new THREE.Vector3(x0, 0.7, z), new THREE.Vector3(x0 + len, 0.7, z)], { layers: [1], w: 1.8 }));   // рельсы на чертеже
  }
  return g;
}

/** wheelsGeo — набор колёс для merged: [{x, z, r, w}] вдоль оси Z; колёса вращаются вокруг Z */
function wheelGeos(list) {
  return list.map((w) => { const g = new THREE.CylinderGeometry(w.r, w.r, w.w ?? 0.16, 20); g.rotateX(Math.PI / 2); g.translate(w.x, w.y ?? w.r, w.z); return g; });
}

/** locomotive({len, color}) — электровоз: кузов со скошенными кабинами, жёлтая полоса, окна, 2 тележки по 3 колёсные пары, 2 токоприёмника.
 *  Начало координат — на уровне верха рельса (y=0), центр по X/Z, нос к +X. Высота кузова ≈ 4.2, токоприёмники до 5.6. */
export function locomotive(o = {}) {
  const len = o.len ?? 16, W = 3.0, g = new THREE.Group();
  const hx = len / 2, bot = 1.0, sh = new THREE.Shape([[-hx, bot], [hx, bot], [hx, 3.5], [hx - 1.1, 4.25], [-hx + 1.1, 4.25], [-hx, 3.5]].map((p) => new THREE.Vector2(p[0], p[1])));
  const hg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }); hg.translate(0, 0, -W / 2);
  const body = mesh(hg, new THREE.MeshPhysicalMaterial({ color: o.color || '#2457a6', roughness: 0.35, metalness: 0.35, clearcoat: 0.6 })); g.add(body);
  const stripe = box(len + 0.02, 0.5, W + 0.04, new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 }), { cast: false }); stripe.position.set(0, 1.65, 0); stripe.userData.bp = 'hide'; g.add(stripe);
  const glass = new THREE.MeshStandardMaterial({ color: '#10202e', roughness: 0.08, metalness: 0.7 });
  for (const s of [-1, 1]) {
    const w = box(1.6, 0.8, 0.06, glass, { cast: false }); w.position.set(s * (hx - 1.4), 2.9, W / 2 + 0.01); w.userData.bp = 'hide'; g.add(w);
    const w2 = w.clone(); w2.position.z = -W / 2 - 0.01; g.add(w2);
    const ws = box(0.08, 0.85, 2.1, glass, { cast: false }); ws.position.set(s * (hx - 0.12), 2.75, 0); ws.userData.bp = 'hide'; g.add(ws);
  }
  const roof = box(len - 4, 0.3, 1.6, new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: 0.5 })); roof.position.set(0, 4.25, 0); g.add(roof);
  // токоприёмники
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.4, metalness: 0.7 });
  for (const px of [-3.3, 3.3]) {
    const G = [], B = new THREE.Vector3(px, 4.55, 0), T = new THREE.Vector3(px + 0.5, 5.9, 0);
    const M1 = new THREE.Vector3(px - 0.5, 5.2, 0);
    G.push(bar(B.clone().add(new THREE.Vector3(0.2, 0, 0)), M1, 0.09, true), bar(M1, T, 0.09, true), bar(new THREE.Vector3(px + 0.5, 5.9, -0.8), new THREE.Vector3(px + 0.5, 5.9, 0.8), 0.1, true));
    const pm = merged(G, dark); pm.userData.bp = 'hide'; g.add(pm);
  }
  // тележки
  const wl = [];
  for (const bx of [-4.9, 4.9]) for (const k of [-1.5, 0, 1.5]) for (const z of [-0.72, 0.72]) wl.push({ x: bx + k, z, r: 0.62, w: 0.18 });
  const wheels = merged(wheelGeos(wl), new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.5, metalness: 0.7 })); g.add(wheels);
  for (const bx of [-4.9, 4.9]) { const f = box(4.2, 0.35, 2.3, new THREE.MeshStandardMaterial({ color: '#1d2026', roughness: 0.6 })); f.position.set(bx, 0.45, 0); f.userData.bp = 'hide'; g.add(f); }
  const coupler = box(0.7, 0.3, 0.3, dark); coupler.position.set(hx + 0.35, 0.9, 0); coupler.userData.bp = 'hide'; g.add(coupler);
  g.userData.hx = hx; g.userData.coupler = new THREE.Vector3(hx + 0.7, 1.05, 0);
  return g;
}

/** wagon({len, color}) — грузовой вагон (крытый), 2 тележки по 2 колёсные пары; начало — верх рельса, центр по X/Z */
export function wagon(o = {}) {
  const len = o.len ?? 12, W = 2.9, g = new THREE.Group();
  const body = box(len, 2.8, W, mat(o.tex || '#7b4a2c', { rough: 0.7, repeat: [len / 3, 1] })); body.position.y = 0.95; g.add(body);
  const roof = box(len + 0.2, 0.18, W + 0.2, new THREE.MeshStandardMaterial({ color: '#4d4f55', roughness: 0.6 })); roof.position.y = 3.75; g.add(roof);
  const door = box(2.6, 2.4, 0.06, new THREE.MeshStandardMaterial({ color: '#5a341d', roughness: 0.7 }), { cast: false }); door.position.set(0, 1.1, W / 2 + 0.02); door.userData.bp = 'hide'; g.add(door);
  const door2 = door.clone(); door2.position.z = -W / 2 - 0.02; g.add(door2);
  const wl = []; for (const bx of [-len * 0.32, len * 0.32]) for (const k of [-0.9, 0.9]) for (const z of [-0.72, 0.72]) wl.push({ x: bx + k, z, r: 0.5, w: 0.16 });
  g.add(merged(wheelGeos(wl), new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.5, metalness: 0.7 })));
  const fr = box(len, 0.3, 2.2, new THREE.MeshStandardMaterial({ color: '#1d2026', roughness: 0.6 })); fr.position.y = 0.6; fr.userData.bp = 'hide'; g.add(fr);
  g.userData.hx = len / 2;
  return g;
}

/** crane({mast, jib, counter}) — башенный кран. Ось крана — x=0, основание y=0, стрела вдоль +X на высоте mast, контрстрела к −X.
 *  c.setHook(x, y) — положить тележку на x и крюк на высоту y (трос натягивается); c.hook — Group крюка (сюда вешать груз, груз «висит» под y).
 *  c.cabinPos — центр кабины (для метки мощности). */
export function crane(o = {}) {
  const H = o.mast ?? 18, J = o.jib ?? 15, C = o.counter ?? 5, g = new THREE.Group();
  const yel = new THREE.MeshStandardMaterial({ color: '#f2b51d', roughness: 0.5, metalness: 0.3 });
  const gray = new THREE.MeshStandardMaterial({ color: '#8b9097', roughness: 0.6, metalness: 0.3 });
  const base = box(4.6, 0.9, 4.6, mat('concrete', { repeat: [2, 1], rough: 0.9 })); g.add(base);
  const mast = merged(mastGeos(H, 1.9, Math.round(H / 1.9)), yel); mast.position.y = 0.9; g.add(mast);
  const top = box(2.4, 1.0, 2.4, gray); top.position.y = H + 0.9; g.add(top);
  const jibY = H + 1.9;
  const jb = merged(latticeGeos(J, 1.3, 1.3, Math.round(J / 1.5), 0.13), yel); jb.position.set(1.0, jibY, 0); g.add(jb);
  const cb = merged(latticeGeos(C, 1.1, 1.1, 4, 0.13), yel); cb.position.set(-C - 1.0, jibY, 0); g.add(cb);
  const tower = merged([bar(new THREE.Vector3(-1.1, jibY, 0), new THREE.Vector3(0, jibY + 3.4, 0), 0.1), bar(new THREE.Vector3(1.1 + 0.3, jibY + 0.65, 0), new THREE.Vector3(0, jibY + 3.4, 0), 0.1),
    bar(new THREE.Vector3(0, jibY + 3.4, 0), new THREE.Vector3(J * 0.55, jibY + 1.3, 0), 0.06, true), bar(new THREE.Vector3(0, jibY + 3.4, 0), new THREE.Vector3(-C - 0.8, jibY + 1.1, 0), 0.06, true)], yel); g.add(tower);
  const cw = box(1.6, 1.3, 1.5, mat('concrete', { repeat: [1, 1] })); cw.position.set(-C - 0.4, jibY - 0.1, 0); g.add(cw);
  const cab = new THREE.Group(); cab.position.set(1.6, H + 0.9, 1.5);
  const cb2 = box(1.5, 1.5, 1.7, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })); cab.add(cb2);
  const cg = box(0.05, 0.75, 1.3, new THREE.MeshStandardMaterial({ color: '#10202e', roughness: 0.1, metalness: 0.6 }), { cast: false }); cg.position.set(0.76, 0.5, 0); cab.add(cg);
  g.add(cab);
  g.userData.cabinPos = new THREE.Vector3(1.6, H + 1.6, 1.5);
  // тележка, трос, крюк
  const trolley = box(1.1, 0.4, 1.0, gray); g.add(trolley);
  const cable = cyl(0.05, 0.05, 1, new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.6 })); g.add(cable);
  const hook = new THREE.Group(); g.add(hook);
  const hb = box(0.5, 0.45, 0.4, new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.5 })); hb.position.y = -0.2; hook.add(hb);
  g.hook = hook; g.trolley = trolley;
  g.setHook = (x, y) => {
    trolley.position.set(x, jibY - 0.45, 0);
    cable.position.set(x, y, 0); cable.scale.y = Math.max(0.01, jibY - 0.45 - y);
    hook.position.set(x, y, 0);
  };
  g.jibY = jibY; g.userData.jibY = jibY;
  g.setHook(J * 0.5, H * 0.5);
  return g;
}

/** crateLoad({w,h,d,color}) — груз с рёбрами жёсткости; «подвешен» верхом в y=0 (спускается вниз), для привязки к hook */
export function crateLoad(o = {}) {
  const w = o.w ?? 2.2, h = o.h ?? 1.8, d = o.d ?? 2.2, g = new THREE.Group();
  const bx = box(w, h, d, mat(o.tex || '#c8582b', { rough: 0.55, metal: 0.2 })); bx.position.y = -h - 1.8; g.add(bx);
  const fr = new THREE.MeshStandardMaterial({ color: '#3b2a1f', roughness: 0.7 });
  const G = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.push(bar(new THREE.Vector3(0, -0.45, 0), new THREE.Vector3(sx * w / 2, -1.8, sz * d / 2), 0.04, true));
  g.add(merged(G, fr, { cast: false }));
  return g;
}

/** staircase({rise, run, steps, landing, width, tex}) — прямая лестница в два марша с площадкой (профиль, выдавленный по Z).
 *  Высота этажа rise (по умолч. 3), 2 этажа → 6 м. Возвращает Group; g.path(): массив V3 осевой линии для moveAlong; g.userData.top = 2·rise */
export function staircase(o = {}) {
  const rise = o.rise ?? 3, run = o.run ?? 5, n = o.steps ?? 18, land = o.landing ?? 3, W = o.width ?? 3, ft = o.floor ?? 3;
  const dx = run / n, dy = rise / n, pts = [[-ft, 0]];
  let x = 0, y = 0;
  pts.push([0, 0]);
  for (let i = 0; i < n; i++) { y += dy; pts.push([x, y], [x + dx, y]); x += dx; }
  const xl = x + land; pts.push([xl, y]);
  const x2 = xl; x = x2;
  for (let i = 0; i < n; i++) { y += dy; pts.push([x, y], [x + dx, y]); x += dx; }
  const xe = x + ft; pts.push([xe, y]);
  const t = 0.5;
  pts.push([xe, y - t], [x, y - t], [x2 + dx * 0.6, rise - t], [x2 - land, rise - t], [run * 0.2, 0], [-ft, 0]);
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }); geo.translate(0, 0, -W / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.35, uv.getY(i) * 0.35);
  const g = new THREE.Group();
  const st = mesh(geo, mat(o.tex || 'stair_tiles', { repeat: 1, rough: 0.45 })); st.userData.bp = 'fill'; g.add(st);
  // перила
  const rail = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.4, metalness: 0.7 });
  const G = [], hh = 1.0, zz = W / 2 - 0.08;
  for (const z of [-zz, zz]) {
    G.push(bar(new THREE.Vector3(0, hh, z), new THREE.Vector3(run, rise + hh, z), 0.09, true), bar(new THREE.Vector3(x2, rise + hh, z), new THREE.Vector3(x2 + run, 2 * rise + hh, z), 0.09, true),
      bar(new THREE.Vector3(run, rise + hh, z), new THREE.Vector3(x2, rise + hh, z), 0.09, true));
    for (let i = 0; i <= 10; i++) { const px = run * i / 10, py = rise * i / 10; G.push(bar(new THREE.Vector3(px, py, z), new THREE.Vector3(px, py + hh, z), 0.05, true));
      G.push(bar(new THREE.Vector3(x2 + px, rise + py, z), new THREE.Vector3(x2 + px, rise + py + hh, z), 0.05, true)); }
  }
  const rl = merged(G, rail); rl.userData.bp = 'hide'; g.add(rl);
  g.userData.top = 2 * rise; g.userData.x2 = x2; g.userData.xe = xe; g.userData.run = run; g.userData.rise = rise; g.userData.land = land;
  g.path = (z = 0, y0 = 0) => [new THREE.Vector3(-ft + 0.8, y0, z), new THREE.Vector3(0, y0, z), new THREE.Vector3(run, rise + y0, z), new THREE.Vector3(x2, rise + y0, z),
    new THREE.Vector3(x2 + run, 2 * rise + y0, z), new THREE.Vector3(xe - 0.8, 2 * rise + y0, z)];
  return g;
}

/** followLabel(ctx, id, fn(t) -> V3, idx) — двигать подпись стороны-метки (kind:'tag') вслед за объектом (и в реальности, и на чертеже) */
export function followLabel(ctx, id, fn, idx = 0) {
  ctx.update((dt, t) => {
    const gr = ctx.sides.groups.get(id), p = gr && gr.paths[idx];
    if (!p || !p.label) return;
    const a = fn(t); p.label.anchor.copy(a); if (p.label.bpAnchor) p.label.bpAnchor.copy(a);
  });
}

/** tagSign3 — табличка-«дисплей» с текстом (3D, canvas), стоит на земле; w×h — размер экрана */
export function signBoard(text, o = {}) {
  const w = o.w ?? 3.6, h = o.h ?? 1.4, g = new THREE.Group(); g.userData.bp = 'hide';
  const cvs = (g2, cw, ch) => {
    g2.fillStyle = o.bg || '#fff4d4'; g2.beginPath(); g2.roundRect(0, 0, cw, ch, 28); g2.fill();
    g2.fillStyle = o.fg || '#2a2113'; g2.font = o.font || `800 ${Math.round(ch * 0.46)}px Inter`; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(text, cw / 2, ch / 2 + 4);
  };
  const pw = 1024, ph = Math.round(1024 * h / w);
  const tx = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = pw; c.height = ph; cvs(c.getContext('2d'), pw, ph); return c; })());
  tx.colorSpace = THREE.SRGBColorSpace; if (CUR) CUR.track(tx);
  const post = cyl(0.07, 0.07, o.post ?? 1.2, new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.8 })); g.add(post);
  const bd = mesh(new THREE.BoxGeometry(w, h, 0.12), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 }) : new THREE.MeshStandardMaterial({ color: '#cdbd92', roughness: 0.7 }))));
  bd.position.y = (o.post ?? 1.2) + h / 2; g.add(bd);
  return g;
}

export { clamp as physClamp };

/** stairHall(root, {width}) — школьная лестничная клетка: пол stair_tiles, бетонные стены, окна, лестница на 2 этажа (6 м). Возвращает staircase. */
export function stairHall(R, o = {}) {
  const st = staircase({ width: o.width ?? 5.2 }), W = o.width ?? 5.2, zb = -W / 2 - 0.5;
  R.add(ground('stair_tiles', 400, 0.3)); R.add(st);
  const wall = box(34, 9.5, 0.6, mat('concrete', { repeat: [5, 2], rough: 0.9 })); wall.position.set(6.5, 0, zb - 0.3); wall.userData.bp = 'hide'; R.add(wall);
  const win = new THREE.MeshStandardMaterial({ color: '#dfeeff', emissive: '#bcd8ff', emissiveIntensity: 0.9, roughness: 0.2 });
  for (const [x, y] of [[0.5, 1.4], [6.5, 1.4], [12.5, 1.4], [3.5, 4.8], [9.5, 4.8], [15.5, 4.8]]) { const w = box(2.6, 2.0, 0.1, win, { cast: false }); w.position.set(x, y + 0.2, zb + 0.02); w.userData.bp = 'hide'; R.add(w); }
  return st;
}
