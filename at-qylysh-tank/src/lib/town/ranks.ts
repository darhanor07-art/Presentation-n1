// The ranks on the square of Aqmola (s03): men and saddled horses in rows, for FrameSpec.crowd. Pure and self-contained.
// x 13..72, z -41..19, about `n` cards (max ~1300). keep = one in this many stays lit (13 or 14 for «321 of 4322»), dark 0..1 fades the others to silhouettes.
import type { CrowdMan } from '../../types';

export function ranks(n = 1300, dark = 0, keep = 13.46): CrowdMan[] {
  const h = (i: number, s: number) => { let q = Math.imul(i ^ 0x2c1b3c6d, 0x297a2d39) ^ Math.imul(s + 0x165667b1, 0x27d4eb2f); q = Math.imul(q ^ (q >>> 15), 0x85ebca6b); return ((q ^ (q >>> 13)) >>> 0) / 4294967296; };
  const coats = ['bay', 'black', 'chestnut', 'grey', 'dun'], out: CrowdMan[] = [];
  // rows run across the view from the crane (which looks toward +x, -z); every second row are the horses
  const k = Math.sqrt(1300 / Math.max(50, n)), dr = 1.75 * k, dc = 1.2 * k;
  const fx = 0.64, fz = -0.77, rx = 0.77, rz = 0.64;                 // forward and right of that view
  let i = 0, lit = 0;
  for (let row = -40; row < 60; row++) for (let c = -50; c < 50; c++) {
    const horse = (row & 1) === 1, block = Math.floor((c + 50) / 11), d = row * dr, s = c * dc + block * 0.9;
    const x = 40 + fx * d + rx * s + (h(i, 1) - 0.5) * 0.18, z = -12 + fz * d + rz * s + (h(i, 2) - 0.5) * 0.18;
    i++;
    if (x < 13 || x > 72 || z < -41 || z > 19) continue;
    const civ = h(i, 3) < 0.55, cell = horse ? `hrs.${coats[Math.floor(h(i, 4) * 5)]}` : civ ? `civ${2 + Math.floor(h(i, 5) * 6)}` : `man${1 + Math.floor(h(i, 6) * 9)}`;
    lit += 1 / keep;
    const stays = lit >= 1; if (stays) lit -= 1;
    out.push({ cell, pos: [x, 0, z], s: (horse ? 1.08 : 1) * (0.95 + h(i, 7) * 0.1), flip: h(i, 8) < 0.5, lit: stays ? 1 : 1 - dark });
  }
  return out;
}
