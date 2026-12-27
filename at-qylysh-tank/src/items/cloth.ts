// The white scarf that sweeps over the lens (s02): a soft wide cloth, three slow folds, fine weave, pale violet in the hollows, one red stripe at the hem.
// whitecloth: 0.5 x 0.56 m in the x-y plane round the origin, faces +z; its left edge curls toward +z (soft when it is near the lens). state t (flutter), k 0..1 = how much it still waves.
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import { canvasTex } from '../lib/tex';
import { hash } from '../lib/geo';

const W = 0.5, H = 0.56, NX = 90, NY = 100;

const whitecloth: ItemBuilder = () => {
  const geo = new THREE.PlaneGeometry(W, H, NX, NY), P = geo.attributes.position as THREE.BufferAttribute, base = Float32Array.from(P.array);
  const col = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3); geo.setAttribute('color', col);
  const weave = canvasTex('cloth:weave', 256, 256, g => {
    g.fillStyle = '#f2f0ee'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(150,130,150,${0.08 + 0.1 * hash(i, 3)})`; g.fillRect(i, 0, 1.6, 256); g.fillStyle = `rgba(150,130,150,${0.07 + 0.1 * hash(i, 9)})`; g.fillRect(0, i, 256, 1.6); }
    for (let i = 0; i < 700; i++) { g.fillStyle = hash(i, 1) < 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(140,120,140,0.3)'; g.fillRect(hash(i, 4) * 256, hash(i, 5) * 256, 1.5 + 5 * hash(i, 6), 1.5); }
  }, { repeat: [5, 5.6] });
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: weave, vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  m.frustumCulled = false;
  const root = new THREE.Group(); root.add(m);
  const lit = new THREE.Color('#F2E9DD'), shade = new THREE.Color('#BDB2D2'), red = new THREE.Color('#A8443C'), c = new THREE.Color();
  return { root, set: s => {
    const t = s.t ?? 0, k = s.k ?? 1;
    // depth of the cloth at (u, v): slanting folds that travel, small ripples, the free edge curling to the lens
    const z = (x: number, y: number) => 0.022 * Math.sin((x * 0.9 + y * 0.45) / W * 13 - t * 7) + 0.010 * Math.sin((x * 0.4 - y) / H * 17 - t * 9 + 1.3) * k + 0.003 * Math.sin((x + y * 1.7) * 90 - t * 14) * k + 0.09 * Math.max(0, -x / W * 2 - 0.55) ** 2;
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], wav = 0.012 * Math.sin(y * 19 - t * 8) * k * Math.max(0, -x / W * 2);
      P.setXYZ(i, x + wav, y, z(x, y));
      const e = 0.004, dx = (z(x + e, y) - z(x - e, y)) / (2 * e), dy = (z(x, y + e) - z(x, y - e)) / (2 * e), n = Math.hypot(dx, dy, 1);
      const d = Math.max(0, Math.min(1, 0.6 + (-dx * 0.55 + -dy * 0.35) / n * 1.7));
      c.copy(shade).lerp(lit, d * d * (3 - 2 * d));
      const v = y / H + 0.5;
      if (x / W < -0.43 && x / W > -0.47 || v > 0.33 && v < 0.355) c.multiply(red).multiplyScalar(1.25);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    P.needsUpdate = col.needsUpdate = true;
  } };
};
export const items: Record<string, ItemBuilder> = { whitecloth };
