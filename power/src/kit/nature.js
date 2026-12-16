import * as THREE from 'three';
import { mat, mesh, CUR } from './core.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const _trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 1, 7).translate(0, 0.5, 0);
const _crownGeo = new THREE.IcosahedronGeometry(1, 1);
const GREENS = ['#4f8a3a', '#5c9a40', '#477d36', '#68a746', '#3f7032'];

/** tree({h, kind:'round'|'pine'|'apple', seed, leaf}) — низкополигональное дерево, основание в (0,0,0) */
export function tree(o = {}) {
  const h = o.h ?? 6, r = rng(o.seed ?? 3), kind = o.kind || 'round';
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const bark = mat('bark', { repeat: [1, 2], rough: 1, color: '#6b5240' });
  const th = kind === 'pine' ? h * 0.3 : h * 0.45;
  const trunk = mesh(_trunkGeo.clone(), bark); trunk.scale.set(h * 0.5, th, h * 0.5);
  g.add(trunk);
  const leaf = o.leaf || GREENS[Math.floor(r() * GREENS.length)];
  const lm = new THREE.MeshStandardMaterial({ color: leaf, roughness: 0.9, flatShading: true });
  if (kind === 'pine') {
    for (let i = 0; i < 4; i++) {
      const cone = mesh(new THREE.ConeGeometry(h * (0.34 - i * 0.06), h * 0.34, 8), new THREE.MeshStandardMaterial({ color: new THREE.Color('#2f6a3a').offsetHSL(0, 0, i * 0.02), roughness: 0.9, flatShading: true }));
      cone.position.y = th + h * 0.1 + i * h * 0.17 + h * 0.15; g.add(cone);
    }
  } else {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const rr = h * (0.3 + r() * 0.1) * (i === 0 ? 1 : 0.75);
      const c = mesh(_crownGeo.clone(), lm);
      c.scale.set(rr, rr * 0.9, rr);
      c.position.set(i === 0 ? 0 : (r() - 0.5) * h * 0.4, th + rr * 0.8 + (i === 0 ? 0 : r() * h * 0.2), i === 0 ? 0 : (r() - 0.5) * h * 0.4);
      g.add(c);
    }
    if (kind === 'apple') {
      const am = new THREE.MeshStandardMaterial({ color: '#d63a2f', roughness: 0.5 });
      for (let i = 0; i < 9; i++) {
        const a = mesh(new THREE.SphereGeometry(h * 0.035, 8, 6), am);
        const ang = r() * 6.28, rad = h * (0.22 + r() * 0.14);
        a.position.set(Math.cos(ang) * rad, th + h * (0.1 + r() * 0.3), Math.sin(ang) * rad); g.add(a);
      }
    }
  }
  return g;
}

/** treesScatter(area{minX,maxX,minZ,maxZ,exclude(x,z)}, n, seed, {h:[min,max]}) — InstancedMesh-лес */
export function treesScatter(area, n, seed = 7, o = {}) {
  const r = rng(seed), hmin = o.h?.[0] ?? 4, hmax = o.h?.[1] ?? 7;
  const trunks = new THREE.InstancedMesh(_trunkGeo, mat('bark', { color: '#6b5240', rough: 1 }), n);
  const crowns = new THREE.InstancedMesh(_crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), n);
  trunks.castShadow = crowns.castShadow = true; crowns.receiveShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color(), E = new THREE.Euler();
  let k = 0, guard = 0;
  while (k < n && guard++ < n * 30) {
    const x = area.minX + r() * (area.maxX - area.minX), z = area.minZ + r() * (area.maxZ - area.minZ);
    if (area.exclude && area.exclude(x, z)) continue;
    const h = hmin + r() * (hmax - hmin);
    S.set(h * 0.5, h * 0.45, h * 0.5); P.set(x, 0, z); Q.identity(); M.compose(P, Q, S); trunks.setMatrixAt(k, M);
    const cr = h * (0.3 + r() * 0.1);
    E.set(0, r() * 6, 0); Q.setFromEuler(E); S.set(cr, cr * 0.95, cr); P.set(x, h * 0.45 + cr * 0.8, z); M.compose(P, Q, S); crowns.setMatrixAt(k, M);
    C.set(GREENS[Math.floor(r() * GREENS.length)]).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06); crowns.setColorAt(k, C);
    k++;
  }
  trunks.count = crowns.count = k;
  const g = new THREE.Group(); g.add(trunks, crowns); g.userData.bp = 'hide';
  trunks.userData.bp = crowns.userData.bp = 'hide';
  return g;
}

/** treesAlong(path, step, count, {h, kind}) -> Group; g.trees[] — отдельные деревья для анимации «вырастания» */
export function treesAlong(path, step, count, o = {}) {
  const g = new THREE.Group(); g.trees = []; g.userData.bp = 'hide';
  let d = o.start ?? 0, seg = 0, acc = 0;
  const segs = []; let tot = 0;
  for (let i = 0; i < path.length - 1; i++) { const l = path[i].distanceTo(path[i + 1]); segs.push([path[i], path[i + 1], tot, l]); tot += l; }
  for (let k = 0; k < count; k++) {
    const dist = d + k * step; let s = segs.find((q) => dist <= q[2] + q[3] + 1e-6) || segs[segs.length - 1];
    const f = (dist - s[2]) / s[3];
    const t = tree(Object.assign({ h: 5, kind: 'apple', seed: 10 + k }, o));
    t.position.copy(s[0]).lerp(s[1], f);
    g.add(t); g.trees.push(t);
  }
  return g;
}

export function bush(o = {}) {
  const r = rng(o.seed ?? 5), s = o.s ?? 1;
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const m = new THREE.MeshStandardMaterial({ color: o.color || '#3f7d3a', roughness: 0.95, flatShading: true });
  for (let i = 0; i < 4; i++) {
    const b = mesh(new THREE.IcosahedronGeometry(1, 1), m);
    const rr = (0.45 + r() * 0.3) * s;
    b.scale.set(rr, rr * 0.8, rr); b.position.set((r() - 0.5) * s * 0.9, rr * 0.6, (r() - 0.5) * s * 0.9); g.add(b);
  }
  return g;
}
export function rock(o = {}) {
  const r = rng(o.seed ?? 9), s = o.s ?? 1;
  const geo = new THREE.DodecahedronGeometry(s, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + r() * 0.3), p.getY(i) * (0.55 + r() * 0.2), p.getZ(i) * (0.85 + r() * 0.3));
  geo.computeVertexNormals();
  const m = mesh(geo, new THREE.MeshStandardMaterial({ color: o.color || '#8d8b86', roughness: 0.95, flatShading: true }));
  m.position.y = s * 0.3; m.userData.bp = 'hide';
  const g = new THREE.Group(); g.add(m); g.userData.bp = 'hide'; return g;
}

/** water({w,d} | {r} | points[[x,z]…], texId, {y, speed}) — вода с бегущей текстурой */
export function water(shape, texId = 'water_pond', o = {}) {
  let geo;
  if (Array.isArray(shape)) { geo = new THREE.ShapeGeometry(new THREE.Shape(shape.map((p) => new THREE.Vector2(p[0], -p[1]))), 48); geo.rotateX(-Math.PI / 2); }
  else if (shape.r) { geo = new THREE.CircleGeometry(shape.r, 96); geo.rotateX(-Math.PI / 2); }
  else { geo = new THREE.PlaneGeometry(shape.w, shape.d); geo.rotateX(-Math.PI / 2); }
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i));
  const m = mat(texId, { repeat: o.repeat ?? 0.12, rough: 0.12, metal: 0.0, phys: { clearcoat: 0.6, clearcoatRoughness: 0.15 }, tint: o.tint });
  m.envMapIntensity = 1.4;
  const w = mesh(geo, m, { cast: false });
  w.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  w.userData.bp = 'hide';
  const tx = m.map; const sp = o.speed ?? 0.012;
  if (CUR && tx) {
    // собственный клон текстуры, чтобы двигать смещение независимо
    const t2 = tx.clone(); t2.needsUpdate = true; m.map = t2; CUR.track(t2);
    CUR.update((dt, t) => { t2.offset.set(t * sp, t * sp * 0.6); });
  }
  return w;
}
