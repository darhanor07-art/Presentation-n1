import * as THREE from 'three';
import { mat, mesh, CUR, hide, track } from './core.js';

const asMat = (m) => (m && m.isMaterial ? m : mat(m || '#cccccc'));

/** ground(texId, size, repeatPerUnit, {y, tint}) — большая плоскость земли (тайлинг + анти-тайлинг) */
export function ground(texId, size, rpu = 0.25, o = {}) {
  const g = new THREE.PlaneGeometry(size, size);
  g.rotateX(-Math.PI / 2);
  const m = mesh(g, mat(texId, { repeat: size * rpu, antiTile: true, rough: o.rough ?? 0.95, tint: o.tint }), { cast: false });
  m.position.y = o.y ?? 0; m.position.x = o.x ?? 0; m.position.z = o.z ?? 0;
  m.userData.bp = 'hide';
  return m;
}

/** plane(w, d, material, {y}) — горизонтальный прямоугольник (UV 0..1) с центром в (x,z) */
export function plane(w, d, material, o = {}) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const m = mesh(g, asMat(material), { cast: false, receive: o.receive ?? true });
  m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  return m;
}

/** slab(points2D[[x,z]…], depth, material, {uv:'world'|'fit', y, bevel, sideMat}) — экструзия многоугольника вверх */
export function slab(points, depth, material, o = {}) {
  const sh = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], -p[1])));
  if (o.holes) o.holes.forEach((h) => sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], -p[1])))));
  const bev = o.bevel || 0;
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(depth - 2 * bev, 1e-4), bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: o.curveSegments ?? 48 });
  g.rotateX(-Math.PI / 2);
  if (bev > 0) g.translate(0, bev, 0);
  if (o.uv === 'fit') {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      if (nor.getY(i) > 0.5) uv.setXY(i, (pos.getX(i) - x0) / (x1 - x0), (z1 - pos.getZ(i)) / (z1 - z0));
    }
  } else if (o.uv !== 'raw') {
    // мировые UV: сверху (x, z)
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.5) uv.setXY(i, pos.getX(i), -pos.getZ(i));
      else uv.setXY(i, pos.getX(i) + pos.getZ(i), pos.getY(i));
    }
  }
  const mm = o.sideMat ? [asMat(material), asMat(o.sideMat)] : asMat(material);
  const m = mesh(g, mm, { cast: o.cast ?? true, receive: o.receive ?? true });
  m.position.y = o.y ?? 0; m.position.x = o.x ?? 0; m.position.z = o.z ?? 0;
  return m;
}

/** ring(rIn, rOut, h, material, {seg}) — плоское кольцо (шайба) с низом в y=0 */
export function ring(rIn, rOut, h, material, o = {}) {
  const sh = new THREE.Shape(); sh.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, rIn, 0, Math.PI * 2, true); sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: o.seg ?? 96 });
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) if (Math.abs(nor.getY(i)) > 0.5) uv.setXY(i, pos.getX(i), -pos.getZ(i));
  const m = mesh(g, asMat(material), o);
  return m;
}

/** disc(r, h, material, {seg}) — диск (цилиндр с низом в y=0) c мировыми UV на крышке */
export function disc(r, h, material, o = {}) {
  const g = new THREE.CylinderGeometry(r, r, h, o.seg ?? 96); g.translate(0, h / 2, 0);
  const m = mesh(g, asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}

/** box(w, h, d, material, {pos:[x,y,z] (низ по центру), rot, center}) */
export function box(w, h, d, material, o = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (!o.center) g.translate(0, h / 2, 0);
  const m = mesh(g, asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}
/** cyl(rTop, rBot, h, material, {pos, seg, center}) */
export function cyl(rTop, rBot, h, material, o = {}) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, o.seg ?? 24);
  if (!o.center) g.translate(0, h / 2, 0);
  const m = mesh(g, asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}
export function sphere(r, material, o = {}) {
  const m = mesh(new THREE.SphereGeometry(r, o.seg ?? 24, o.seg ? o.seg / 2 : 14), asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}
/** torus(R, r, material, {pos, rot, seg}) */
export function torus(R, r, material, o = {}) {
  const m = mesh(new THREE.TorusGeometry(R, r, o.tseg ?? 14, o.seg ?? 64), asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}
/** lathe(profile[[r,y]…], material, {seg}) */
export function lathe(profile, material, o = {}) {
  const m = mesh(new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(p[0], p[1])), o.seg ?? 32), asMat(material), o);
  if (o.pos) m.position.set(...o.pos);
  return m;
}

/** roundedPath(points, radius, closed) -> CurvePath со скруглёнными углами (для проволоки) */
export function roundedPath(pts, rad, closed = false) {
  const n = pts.length, path = new THREE.CurvePath();
  const P = (i) => pts[(i + n) % n];
  const cnt = closed ? n : n - 2;
  let prevEnd = pts[0].clone();
  for (let k = 0; k < cnt; k++) {
    const i = closed ? k : k + 1;
    const a = P(i - 1), b = P(i), c = P(i + 1);
    const d1 = new THREE.Vector3().subVectors(a, b), d2 = new THREE.Vector3().subVectors(c, b);
    const r = Math.min(rad, d1.length() * 0.45, d2.length() * 0.45);
    const s = b.clone().addScaledVector(d1.normalize(), r), e = b.clone().addScaledVector(d2.normalize(), r);
    if (prevEnd.distanceTo(s) > 1e-6) path.add(new THREE.LineCurve3(prevEnd.clone(), s));
    path.add(new THREE.QuadraticBezierCurve3(s, b.clone(), e));
    prevEnd = e;
  }
  const last = closed ? P(0) : pts[n - 1];
  if (closed) { const first = path.curves[0].getPoint(0); if (prevEnd.distanceTo(first) > 1e-6) path.add(new THREE.LineCurve3(prevEnd, first.clone())); }
  else path.add(new THREE.LineCurve3(prevEnd, last.clone()));
  return path;
}

/** tube(points, r, material, closed, {round: radius углов, smooth: true -> Catmull-Rom, seg}) */
export function tube(points, r, material, closed = false, o = {}) {
  let curve;
  if (o.smooth) curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  else if (o.round) curve = roundedPath(points, o.round, closed);
  else {
    curve = new THREE.CurvePath();
    const n = points.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) curve.add(new THREE.LineCurve3(points[i].clone(), points[(i + 1) % n].clone()));
  }
  const len = curve.getLength();
  const segs = o.seg ?? Math.max(24, Math.round(len / (r * 1.6)));
  const g = new THREE.TubeGeometry(curve, Math.min(segs, 800), r, o.radial ?? 10, closed);
  return mesh(g, asMat(material), o);
}

/** offsetPoly([[x,z]…], d) — сдвиг сторон выпуклого многоугольника наружу на d (d<0 — внутрь), углы с острым срезом */
export function offsetPoly(pts, d) {
  const n = pts.length; let area = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  const lines = pts.map((a, i) => {
    const b = pts[(i + 1) % n]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const nx = dz * sgn, nz = -dx * sgn; // наружу
    return { px: a[0] + nx * d, pz: a[1] + nz * d, dx, dz };
  });
  return lines.map((L2, i) => {
    const L1 = lines[(i + n - 1) % n];
    const det = L1.dx * (-L2.dz) - L1.dz * (-L2.dx);
    const rx = L2.px - L1.px, rz = L2.pz - L1.pz;
    const t = (rx * (-L2.dz) - rz * (-L2.dx)) / det;
    return [L1.px + L1.dx * t, L1.pz + L1.dz * t];
  });
}

/** pointInPoly([x,z], pts) */
export function pointInPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    if ((pts[i][1] > p[1]) !== (pts[j][1] > p[1]) && p[0] < ((pts[j][0] - pts[i][0]) * (p[1] - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
  }
  return c;
}
