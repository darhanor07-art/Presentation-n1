import * as THREE from 'three';
import * as kit from '../kit/index.js';

/** Универсальная заглушка сцены: простая фигура + регистрация всех сторон. */
export function placeholder(ctx, fig) {
  const P = ctx.problem, V = (x, z) => new THREE.Vector3(x, 0.06, z);
  const R = 8;
  ctx.focus([0, 0, 0], R).plane('H');
  ctx.root.add(kit.ground('grass', 400, 0.25));
  let pts;
  if (fig === 'tri') pts = [[-6, 3], [6, 3], [-6, -6]];
  else if (fig === 'rect') pts = [[-8, 4.5], [8, 4.5], [8, -4.5], [-8, -4.5]];
  else if (fig === 'sq') pts = [[-5.5, 5.5], [5.5, 5.5], [5.5, -5.5], [-5.5, -5.5]];
  if (fig === 'circ') {
    ctx.root.add(kit.disc(6, 0.2, kit.mat('soil', { repeat: 0.2 })));
    const circ = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; circ.push(V(Math.cos(a) * 6, Math.sin(a) * 6)); }
    for (const id of Object.keys(P.sides)) {
      if (id === 'q' || id === 'p' || P.sides[id].color === 'q') ctx.side(id, [circ.concat(P.sides[id].labels ? [] : [])].concat(P.sides[id].labels ? [circ.map((p) => p.clone().multiplyScalar(0.7).setY(0.06))] : []), { closed: true });
      else if (id === 'w') ctx.side(id, [[V(-6, 8), V(6, 8)]]);
      else ctx.side(id, [[V(-6, 0), V(6, 0)]], { kind: 'diam' });
    }
    return;
  }
  ctx.root.add(kit.slab(pts, 0.2, kit.mat('soil', { repeat: 0.2 })));
  const edges = pts.map((p, i) => [V(...p), V(...pts[(i + 1) % pts.length])]);
  const contour = pts.concat([pts[0]]).map((p) => V(p[0] * 1.08, p[1] * 1.08));
  let i = 0;
  for (const id of Object.keys(P.sides)) {
    const d = P.sides[id];
    if (d.color === 'q' || d.color === 'p') {
      const n = d.labels ? d.labels.length : 1;
      const paths = [contour]; for (let k = 1; k < n; k++) paths.push(contour.map((q) => q.clone().multiplyScalar(0.8).setY(0.06)));
      ctx.side(id, paths, { closed: true });
    } else if (d.all || d.labels) ctx.side(id, edges, {});
    else { ctx.side(id, [edges[i % edges.length]], {}); i++; }
  }
}
