// The hero of s14 / s15 and the lens's way between the close cabin and the sky above the forest.
import type { Actor, Face, Hair, Pose, State, V2, V3 } from '../types';
import { clock, gust, saw, TAU } from '../lib/loop';
import { armTo } from './kit';
import { POSES } from '../people/pose';

export const bez = (a: V3, b: V3, c: V3, d: V3, u: number): V3 => [0, 1, 2].map(i => (1 - u) ** 3 * a[i] + 3 * (1 - u) ** 2 * u * b[i] + 3 * (1 - u) * u * u * c[i] + u ** 3 * d[i]) as V3;
/** where he stands once he has come up to the set: in FRONT of the table (its edge is at z -0.045, the map hangs out to 0.03), so that
 *  neither his sleeve nor his hand passes through it */
export const AT_RADIO: V3 = [-0.045, 0, 0.07];
/** his hair in the evening breeze, the same steps as in s13 */
export function breeze(state: State): Hair {
  const c = clock(state);
  return { wind: Math.round((0.18 + 0.16 * gust(c, 0.3)) * 20) / 20, ph: Math.floor(saw(c, 1.33) * 20) / 20 * TAU };
}
/** like armTo, for a card turned by `yaw`: the card point that the lens sees over `world` */
export function armOn(pos: V3, yaw: number, world: V3, cam: V3): V2 {
  const nx = Math.sin(yaw), nz = Math.cos(yaw), den = (world[0] - cam[0]) * nx + (world[2] - cam[2]) * nz;
  const k = ((pos[0] - cam[0]) * nx + (pos[2] - cam[2]) * nz) / den;
  const w = [0, 1, 2].map(i => cam[i] + (world[i] - cam[i]) * k);
  return [((w[0] - pos[0]) * nz - (w[2] - pos[2]) * nx) * 200, (w[1] - pos[1]) * 200];
}
/** at the radio: the viewer's-right hand toward a point of it, the other at rest */
export function atRadio(target: V3, pos: V3, cam: V3, o: { yaw?: number; rot: number; lean?: number; head?: [number, number]; tilt?: number; turn?: number; dip?: number }): Pose {
  const hand = o.yaw === undefined ? armTo(pos, 1, target, cam) : armOn(pos, o.yaw, target, cam);
  return {
    ...POSES.stand, hip: [2, -(o.dip ?? 4)], lean: o.lean ?? 0.07, sq: 0.03, head: o.head ?? [5, -4], tilt: o.tilt ?? 0.08, turn: o.turn ?? 0.55,
    armL: { hand: [-60, 100], elbow: [-68, 136], shape: 'rest' },
    armR: { hand, elbow: [(46 + hand[0]) / 2 + 4, Math.min(hand[1], 172) - 14], shape: 'grip', rot: o.rot, front: true },
  };
}
export const hero = (pos: V3, pose: Pose, face: Face, hair: Hair): Actor => ({ id: 'hero', pos, spec: { who: 'hero', outfit: 'hoodie', feetL: 'boots', feetR: 'boots', pose, face, hair } });
