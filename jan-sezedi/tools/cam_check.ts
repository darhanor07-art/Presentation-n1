// node tools/run-ts.mjs tools/cam_check.ts -> every frame where the camera (or a point 6 cm round it) is inside the set: under the ground, inside a
// building facade / lamp pole / tree / bench / bus shelter / kiosk / car (streetColliders), or outside the hospital corridor's shell (S19).
// The picture audit tests only the cast, so a lens passing through a wall would never be caught there.
import { camAt, FPS, DURATION, CUTS, shotNo, shotOfT, st, carsOn, V3 } from '../src/cues';
import { streetColliders } from '../src/street';
import { groundY, CORRIDOR } from '../src/layout';

const O = CORRIDOR.origin;
const inside = ([x, y, z]: V3, t: number): string | null => {
  const sh = shotOfT(t);
  if (sh.set === 'corridor') {
    if (x < O[0] - CORRIDOR.w / 2 + 0.05 || x > O[0] + CORRIDOR.w / 2 - 0.05) return 'corridor wall';
    if (y < 0.12 || y > CORRIDOR.h - 0.08) return 'corridor floor/ceiling';
    if (z < O[2] - CORRIDOR.len + 0.1) return 'corridor end wall';
    return null;
  }
  if (y < groundY(x, z) + 0.12) return 'ground';
  for (const b of streetColliders(st(t), sh.pal)) {
    if ((b.id === 'police' || b.id === 'ambulance') && !carsOn(t)) continue;
    if (x > b.min[0] && x < b.max[0] && y > b.min[1] && y < b.max[1] && z > b.min[2] && z < b.max[2]) return b.id;
  }
  return null;
};
const R = 0.06, n = Math.round(DURATION * FPS), cuts = CUTS(), bad: { f: number; what: string; shot: number }[] = [];
for (let f = 0; f < n; f++) {
  const t = f / FPS, { p } = camAt(t);
  for (const [dx, dy, dz] of [[0, 0, 0], [R, 0, 0], [-R, 0, 0], [0, R, 0], [0, -R, 0], [0, 0, R], [0, 0, -R]]) {
    const w = inside([p[0] + dx, p[1] + dy, p[2] + dz], t);
    if (w) { bad.push({ f, what: w, shot: shotNo(t) }); break; }
  }
}
void cuts;
for (const b of bad.slice(0, 30)) console.log(`S${b.shot} frame ${b.f}: ${b.what}`);
console.log(`${n} frames, ${bad.length} with the camera inside the set.${bad.length ? '' : ' CLEAN.'}`);
if (bad.length) process.exitCode = 1;
