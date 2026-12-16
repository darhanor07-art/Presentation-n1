/* Есептер 6–10 (слайдтар 14–18) — ВРЕМЕННЫЕ заглушки. Заменить настоящими сценами (API — slides/README.md).
   Нужно: export const SCENES = { 6: fn, 7: fn, 8: fn, 9: fn, 10: fn }; все id из problems.js[k].sides обязаны быть зарегистрированы. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** универсальная заглушка: земля, ящик и метки-теги всех сторон в ряд */
export function placeholder(ctx) {
  const P = ctx.problem, ids = Object.keys(P.sides);
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([0, 3, 0], 10, { halfW: 8, halfH: 4 });
  ctx.root.add(kit.ground('grass', 700, 0.3));
  const b = kit.box(4, 3, 3, kit.mat('wood_light', { repeat: 1 })); b.userData.bp = 'fill'; ctx.root.add(b);
  ids.forEach((id, i) => {
    const d = P.sides[id], n = d.labels ? d.labels.length : 1, x = -6 + (i + 0.5) * 12 / ids.length;
    const paths = []; for (let k = 0; k < n; k++) paths.push([P3(x, 4.2 + k * 1.3, 1.5)]);
    ctx.side(id, paths, { kind: 'tag' });
  });
}
export const SCENES = { 6: placeholder, 7: placeholder, 8: placeholder, 9: placeholder, 10: placeholder };
