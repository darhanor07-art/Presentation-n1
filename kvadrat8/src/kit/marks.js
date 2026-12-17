import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { CUR } from './core.js';

/** Тонкая «аннотационная» линия (видна поверх объектов и в реальности, и на чертеже). Возвращает Group. */
export function annoLine(pts, { color = '#ffffff', w = 3, layers = [0, 1], dashed = false, opacity = 1 } = {}) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const arr = []; pts.forEach((p) => arr.push(p.x, p.y, p.z));
  for (const ly of layers) {
    const geo = new LineGeometry(); geo.setPositions(arr);
    const m = CUR.sides.lineMat({ w, dashed, base: { color: new THREE.Color(color), opacity, toneMapped: false } });
    const l = new Line2(geo, m); l.frustumCulled = false; l.renderOrder = 970; l.layers.set(ly);
    if (dashed) l.computeLineDistances();
    g.add(l);
  }
  return g;
}

/** rightAngleMark(corner, dirA, dirB, size) — значок прямого угла (квадратик) */
export function rightAngleMark(corner, a, b, s = 1, opts = {}) {
  const A = a.clone().normalize().multiplyScalar(s), B = b.clone().normalize().multiplyScalar(s);
  const p1 = corner.clone().add(A), p2 = corner.clone().add(A).add(B), p3 = corner.clone().add(B);
  return annoLine([p1, p2, p3], Object.assign({ w: 3.5 }, opts));
}

/** крестик-метка (центр окружности и т.п.) */
export function crossMark(c, dirA, dirB, s = 1, opts = {}) {
  const a = dirA.clone().normalize().multiplyScalar(s), b = dirB.clone().normalize().multiplyScalar(s);
  const g = new THREE.Group(); g.userData.bp = 'hide';
  g.add(annoLine([c.clone().sub(a), c.clone().add(a)], opts), annoLine([c.clone().sub(b), c.clone().add(b)], opts));
  return g;
}

/**
 * Светящийся след (шлейф) по ломаной: trail = trailLine(points, color); trail.set(p) — доля 0..1 уже «пройденного» пути.
 */
export function trailLine(pts, color = '#FFB020', { closed = false, width = 7, glow = 20, y = 0 } = {}) {
  const P = pts.map((p) => p.clone()); if (closed) P.push(P[0].clone());
  const dist = [0]; for (let i = 1; i < P.length; i++) dist.push(dist[i - 1] + P[i].distanceTo(P[i - 1]));
  const total = dist[dist.length - 1];
  const N = 400, S = [];
  for (let k = 0; k <= N; k++) {
    const d = (k / N) * total; let i = 1; while (i < P.length - 1 && dist[i] < d) i++;
    const f = (d - dist[i - 1]) / Math.max(1e-9, dist[i] - dist[i - 1]);
    S.push(P[i - 1].clone().lerp(P[i], Math.min(1, Math.max(0, f))));
  }
  const arr = []; S.forEach((p) => arr.push(p.x, p.y + y, p.z));
  const geo = new LineGeometry(); geo.setPositions(arr);
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const mats = [
    CUR.sides.lineMat({ w: width, base: { color: new THREE.Color(color), opacity: 1, toneMapped: false } }),
    CUR.sides.lineMat({ w: glow, base: { color: new THREE.Color(color), opacity: 0.32, blending: THREE.AdditiveBlending, toneMapped: false } }),
  ];
  mats.forEach((m, i) => { const l = new Line2(geo, m); l.frustumCulled = false; l.renderOrder = 900 + i; g.add(l); });
  geo.instanceCount = 0; g.visible = false;
  g.userData.total = total;
  g.set = (p) => { const c = Math.round(Math.min(1, Math.max(0, p)) * N); g.visible = c > 0; geo.instanceCount = c; };
  g.pointAt = (p) => {
    const d = Math.min(1, Math.max(0, p)) * total; let i = 1; while (i < P.length - 1 && dist[i] < d) i++;
    const f = (d - dist[i - 1]) / Math.max(1e-9, dist[i] - dist[i - 1]);
    return { pos: P[i - 1].clone().lerp(P[i], Math.min(1, Math.max(0, f))), dir: P[i].clone().sub(P[i - 1]).normalize() };
  };
  return g;
}

/**
 * moveAlong(obj, path, {closed, y, trail:'#hex', face}) -> {set(p), trail}
 * p — доля пути 0..1 (чистая функция времени -> детерминированно). Объект поворачивается по направлению движения.
 */
export function moveAlong(obj, path, o = {}) {
  const tr = trailLine(path, o.trail || '#FFB020', { closed: o.closed, y: o.y ?? 0.0, width: o.width ?? 7, glow: o.glow ?? 20 });
  const res = {
    trail: o.trail ? tr : null, obj,
    set(p) {
      const q = this.trail; if (q) q.set(p);
      const r = tr.pointAt(p);
      obj.position.copy(r.pos); if (o.y) obj.position.y += 0;
      obj.rotation.y = Math.atan2(r.dir.x, r.dir.z);
      if (obj.userData.gait) obj.userData.gait(p * (o.stride ?? 40));
    },
  };
  res.group = new THREE.Group(); res.group.add(obj); if (o.trail) res.group.add(tr);
  res.set(0);
  return res;
}

/** segLine(color, w) — динамический отрезок с неоновым свечением: s = segLine(); s.set(a, b) (на месте, без аллокаций) */
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
export function segLine(color = '#ffffff', w = 7, o = {}) {
  const geo = new LineSegmentsGeometry(); geo.setPositions([0, 0, 0, 1, 0, 0]);
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const c = new THREE.Color(color);
  const specs = [[w, 1, THREE.NormalBlending]]; if (o.glow !== false) specs.push([w * 2.8, 0.32, THREE.AdditiveBlending]);
  specs.forEach(([ww, op, bl], i) => {
    const m = CUR.sides.lineMat({ w: ww, dashed: !!o.dashed, base: { color: c, opacity: op, blending: bl, toneMapped: false } });
    const l = new LineSegments2(geo, m); l.frustumCulled = false; l.renderOrder = 920 + i; g.add(l);
  });
  const arr = geo.attributes.instanceStart.data.array, buf = geo.attributes.instanceStart.data;
  g.set = (a, b) => { arr[0] = a.x; arr[1] = a.y; arr[2] = a.z; arr[3] = b.x; arr[4] = b.y; arr[5] = b.z; buf.needsUpdate = true; };
  return g;
}
