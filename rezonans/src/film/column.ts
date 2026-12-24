// The battalion as numbers, one source for every shot: four files, ranks 1.4 m apart, marching toward +x, 2 steps a second (15 frames a step, 0.35 m).
// Looks repeat every two ranks, so after 120 frames (2.8 m) the column looks exactly as before: a column without an end is a perfect loop.
import type { State, V3 } from '../types';
import { SPAN, deckAt } from '../lib/bridge_motion';
import { hash } from '../lib/geo';

export const RANK = 1.4, STEP = 0.35, STEP_F = 15, FILES = [-2.1, -0.7, 0.7, 2.1];
/** metres marched after f frames */
export const marched = (f: number) => (f / STEP_F) * STEP;
export interface Man { x: number; z: number; v: number; ph: number; id: number; n: number }   // v = look 0..3, ph = his step phase in steps (2 = one cycle), id 0..7 = his place in the pattern, n = his rank
const LOOK = [0, 2, 1, 3, 3, 1, 0, 2];
/** everybody between x0 and x1 when the column has gone `dist` metres. loose 0..1 = out of step: 0 all together, 1 each man his own phase (default: loose on the bridge only) */
export function column(dist: number, x0: number, x1: number, loose: (x: number) => number = x => (Math.abs(x) < SPAN ? 1 : 0)): Man[] {
  const out: Man[] = [];
  for (let n = Math.ceil((x0 - dist) / RANK); n * RANK + dist <= x1; n++) for (let k = 0; k < 4; k++) {
    const x = n * RANK + dist, id = (((n % 2) + 2) % 2) * 4 + k;
    out.push({ x: x + (hash(id, 21) - 0.5) * 0.16, z: FILES[k] + (hash(id, 22) - 0.5) * 0.14, v: LOOK[id], ph: dist / STEP + 2 * hash(id, 23) * loose(x), id, n });
  }
  return out;
}
/** the crowd's cell for a phase: 15 pictures to a cycle of two steps, so each lasts two frames */
export const cell = (kind: string, v: number, ph: number) => `${kind}${v}.${((Math.floor(ph * 7.5 + 1e-6) % 15) + 15) % 15}`;
/** where he stands on the road or the deck, and its normal */
export const ground = (m: { x: number; z: number }, s: State): { p: V3; up: V3 } => deckAt(m.x, m.z, s);
