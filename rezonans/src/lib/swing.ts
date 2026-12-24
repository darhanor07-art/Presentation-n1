// The two swings of the yard as numbers. The swing plane is the picture plane: x to the right, y up; the lens looks toward -z.
// theta = angle of the ropes from the vertical in radians, + = the seat is to the RIGHT (forward: the father faces right, the girl pushes him from the left).
import type { V2, V3 } from '../types';

export const ROPE = 2.5, PIVOT_Y = 3.05, SEAT_Y = PIVOT_Y - ROPE;     // rope 2.5 m, so one full swing takes 2 pi sqrt(2.5 / 10) = 3.14 s
export const PERIOD = 94;                                             // frames of one full swing at 30 fps (3.13 s)
export const SWING_R: V3 = [0, PIVOT_Y, 0], SWING_L: V3 = [-6.4, PIVOT_Y, 0];   // pivots: the right swing (sections 3, 4, 8) and its twin on the left (section 4)
export const FATHER_S = 1.06, GIRL_S = 0.62;
const FEET = 0.14;                                                    // the father's card origin hangs this far above the ground when the swing is at rest
export const R_CARD = PIVOT_Y - FEET;
/** the seat's centre */
export const seatAt = (pivot: V3, th: number, r = ROPE): V3 => [pivot[0] + Math.sin(th) * r, pivot[1] - Math.cos(th) * r, pivot[2]];
/** where the father's card goes (Actor.pos) and how it is rolled (Actor.roll): the card swings about the pivot like a rigid board; give it yaw 0 */
export const fatherAt = (pivot: V3, th: number): { pos: V3; roll: number; yaw: number } => ({ pos: seatAt(pivot, th, R_CARD), roll: th, yaw: 0 });
/** a point of his card (units, as in his pose) in the world */
export function onFather(pivot: V3, th: number, at: V2): V3 {
  const o = fatherAt(pivot, th).pos, x = (at[0] * FATHER_S) / 200, y = (at[1] * FATHER_S) / 200, c = Math.cos(th), s = Math.sin(th);
  return [o[0] + x * c - y * s, o[1] + x * s + y * c, o[2]];
}
/** a free swing: amplitude a, one period every PERIOD frames, at the REAR turning point (-a) on frame f0 */
export const free = (f: number, f0: number, a: number) => -a * Math.cos((2 * Math.PI * (f - f0)) / PERIOD);
