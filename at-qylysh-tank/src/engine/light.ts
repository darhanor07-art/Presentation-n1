// The one visible light as the air effects see it (smoke, flurries, clods, signs): the sun of the set, the violet fill, the small lamps, the haze.
import * as THREE from 'three';
import type { LayerCtx } from './layers';

export interface Sky { dir: THREE.Vector3; sun: THREE.Color; top: THREE.Color; bot: THREE.Color; fog: THREE.Color; fogNear: number; fogFar: number }
/** dir = toward the sun (world); sun = linear colour times what a white face turned to it returns (E / pi); top / bot = the same for the fill */
export function skyOf(ctx: LayerCtx): Sky {
  const l = ctx.lamps.find(q => q.shadow) ?? ctx.lamps[0], eye = ctx.camera.position;
  const dir = new THREE.Vector3(0, 1, 0), sun = new THREE.Color(0, 0, 0);
  if (l) {
    dir.copy(l.pos).sub(eye); const d2 = Math.max(0.25, dir.lengthSq()); dir.normalize();
    sun.copy(l.col).multiplyScalar(Math.min(12, l.i / d2) / Math.PI);
  }
  const p = ctx.pal, h = p.hemi / Math.PI;
  return { dir, sun, top: new THREE.Color(p.hemiTop).multiplyScalar(h), bot: new THREE.Color(p.hemiBot).multiplyScalar(h),
    fog: new THREE.Color(p.fog ?? p.bg), fogNear: p.fog ? p.fogNear ?? 10 : 1e5, fogFar: p.fog ? p.fogFar ?? 60 : 2e5 };
}
/** light of the lamps that are not the sun at a point, added into `out` (spots count only inside their cone) */
export function lampsAt(ctx: LayerCtx, x: number, y: number, z: number, out: THREE.Color): THREE.Color {
  out.setRGB(0, 0, 0);
  const sun = ctx.lamps.find(q => q.shadow) ?? ctx.lamps[0];
  for (const l of ctx.lamps) {
    if (l === sun) continue;
    const dx = x - l.pos.x, dy = y - l.pos.y, dz = z - l.pos.z, d = Math.max(0.6, Math.hypot(dx, dy, dz));
    let k = Math.min(3, l.i / (d * d) / Math.PI);
    if (l.dir) { const c = (dx * l.dir.x + dy * l.dir.y + dz * l.dir.z) / d, u = Math.min(1, Math.max(0, (c - l.cosA) / Math.max(1e-4, l.cosB - l.cosA))); k *= u * u * (3 - 2 * u); }
    out.r += l.col.r * k; out.g += l.col.g * k; out.b += l.col.b * k;
  }
  return out;
}
