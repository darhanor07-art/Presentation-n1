// Small helpers of the ravine scene (s06): the height of the ground, worked out without the set (the set cannot be built outside the browser).
// The shape is copied from src/sets/ravine.ts: if that changes, this must follow.
import { clamp, lerp, smooth } from '../lib/geo';
import { fbm, vnoise } from '../lib/land/noise';
const FIRE: [number, number] = [2.35, 2.45];
/** the bend of the ravine: far along x it turns, so that no lens looks out of its end */
const bend = (x: number) => Math.sign(x) * Math.min(26, 0.028 * Math.max(0, Math.abs(x) - 9) ** 2);
const saddleW = (x: number) => smooth((3.6 - Math.abs(x)) / 1.4);
const quietW = (x: number, z: number) => smooth((x - 1.7) / 0.9) * smooth((7.5 - x) / 0.9) * smooth((z + 1.4) / 0.6) * smooth((3.7 - z) / 0.7);
const streamZ = (x: number) => 0.25 + 0.45 * Math.sin(x * 0.42) + 0.2 * Math.sin(x * 1.13);
/** 14 places: [x, z]. Two uneven rows: the lower leans at the toe, the upper a metre higher */
const MEN: [number, number][] = [
  [-5.6, 3.55], [-4.55, 4.6], [-3.6, 3.45], [-2.7, 4.55], [-1.75, 3.6], [-0.85, 4.65], [0.15, 3.45],
  [1.1, 4.55], [1.65, 3.5], [2.75, 4.5], [3.6, 3.75], [4.45, 4.75], [5.3, 3.8], [5.95, 4.8],
];
function raw(x: number, zz: number) {
  const z = zz - bend(x), w = saddleW(x);
  // erosion: narrow grooves that run down the banks
  const gv = x + 0.7 * fbm(x * 0.5, z * 0.35, 2, 3), groove = Math.pow(1 - Math.abs(vnoise(gv * 1.15, z * 0.12, 7) * 2 - 1), 4);
  const lumps = (fbm(x * 0.9, z * 0.9, 3, 4) - 0.5) * 0.36 + (fbm(x * 3.1, z * 3.1, 2, 5) - 0.5) * 0.08;
  let h = 0.02 + lumps * 0.3;
  if (z > 2.7) {                                     // south bank
    const rim = 7.5 + (vnoise(x * 0.7, 1, 8) - 0.5) * 0.8, u = clamp((z - 2.7) / (rim - 2.7)), bank = smooth((u - 0.86) / 0.1);
    h = 3.8 * (0.8 * u + 0.2 * smooth(u)) * (1 - bank * 0.14) + 3.8 * 0.14 * bank * smooth((u - 0.9) / 0.1);
    if (z < rim) h += lumps - groove * 0.3 * Math.sin(Math.PI * clamp(u));
    else h = 3.8 + (fbm(x * 0.09, z * 0.09, 3, 2) - 0.45) * 1.6 * smooth((z - rim) / 8) + lumps * 0.25;
  } else if (z < -1.5) {                             // terrace, then the north bank
    const ter = 0.35 + lumps * 0.08;
    h = lerp(h, ter, smooth((-1.5 - z) / 0.6));
    if (z < -4.9) {
      const rim = -9 + (vnoise(x * 0.6, 4, 9) - 0.5) * 0.9 * (1 - w), u = clamp((-4.9 - z) / (-4.9 - rim)), bank = smooth((u - 0.84) / 0.11);
      let n = 0.35 + 3.85 * (0.82 * u + 0.18 * smooth(u)) * (1 - bank * 0.15 * (1 - u) * 5);
      if (z >= rim) n += (lumps - groove * 0.42 * Math.sin(Math.PI * u));
      else n = 4.2 + (fbm(x * 0.08, z * 0.08, 3, 6) - 0.45) * 1.3 * smooth((rim - z) / 8) + lumps * 0.2;
      h = n;
    }
    if (w > 0 && z < -4.4) {                         // the saddle: an even trodden way up, lower than the rim round it
      const u = clamp((-4.4 - z) / 4.6), r = z >= -9 ? 0.35 + 3.15 * (0.85 * u + 0.15 * smooth(u)) : 3.5 + 0.7 * smooth((-9 - z) / 9);
      h = lerp(h, r + lumps * 0.12, w);
    }
  }
  const q = quietW(x, z); h = lerp(h, 0.05 + lumps * 0.04, q);
  const d = Math.abs(z - streamZ(x)); h -= (1 - smooth((d - 0.12) / 0.45)) * 0.11 * (1 - q);
  return h;
}
/** the ledges the men have worn: flat at the height of the slope there, a little hollow behind */
const LEDGE = MEN.map(([x, z]) => ({ x, z, y: raw(x, z) - 0.02 }));
export function shaped(x: number, z: number) {
  let h = raw(x, z);
  for (const l of LEDGE) { const d = Math.hypot((x - l.x) / 0.62, (z - l.z - 0.05) / 0.42); if (d < 1.35) h = lerp(h, l.y, 1 - smooth((d - 0.55) / 0.8)); }
  return h;
}
/** ground height; the set samples the same function on a fine grid */
export const ground = shaped;
