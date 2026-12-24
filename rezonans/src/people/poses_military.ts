// Poses of the soldiers, the officer and the man from the river, in card units (see pose.ts). "L" is the viewer's left.
import type { Arm, Leg, Pose, V2 } from '../types';
import { ANKLE, POSES } from './pose';

const A = (hx: number, hy: number, ex: number, ey: number, shape: Arm['shape'] = 'rest', front = false, rot = 0): Arm =>
  ({ hand: [hx, hy], elbow: [ex, ey], shape, front, rot });
const Lg = (fx: number, fy: number, kx: number, ky: number, rot = 0): Leg => ({ foot: [fx, fy], knee: [kx, ky], rot });
const P = (o: Partial<Pose>): Pose => ({ ...POSES.stand, ...o });

/** the hand that holds the musket's butt; it never moves on the march */
export const CARRY: Arm = A(58, 128, 84, 120, 'grip');
/** one marching step, card units */
export const MARCH_STEP = 70;
const DUTY = 1.1;

/** one foot's cycle of two steps: x forward (planted: it goes back exactly MARCH_STEP per step), up 0..1, v = swing phase */
function step(ph: number, side: -1 | 1) {
  const c = (((ph - (side < 0 ? 0 : 1)) % 2) + 2) % 2;
  if (c < DUTY) return { x: MARCH_STEP * (DUTY / 2 - c), up: 0, v: 0 };
  const v = (c - DUTY) / (2 - DUTY), e = v * v * (3 - 2 * v);
  return { x: MARCH_STEP * DUTY * (e - 0.5), up: Math.sin(Math.PI * v), v };
}
/** ph counts steps; move the actor by x = dir * ph * MARCH_STEP card units. Straight back, level head, musket arm still, the other swings. */
export function march(ph: number, dir: 1 | -1 = 1): Pose {
  const leg = (side: -1 | 1): Leg => {
    const s = step(ph, side);
    return { foot: [dir * s.x + side * 14, ANKLE + 16 * s.up], rot: -dir * s.up * 0.3 * (1 - 2 * s.v) };
  };
  const sw = Math.cos(Math.PI * (ph - (DUTY / 2 - 0.5)));        // +1: the left foot is forward
  const bob = -3 + 3 * Math.sin(Math.PI * (ph - DUTY / 2 + 0.5)) ** 2;
  const f = -sw, hx = -70 + dir * f * 30, hy = 100 + Math.abs(f) * 9 + bob;
  return {
    hip: [0, bob], lean: 0, sq: 0, head: [dir * 2, 0], tilt: 0, turn: dir * 0.45,
    armL: A(hx, hy, (-44 + hx) / 2 - 5, (174 + bob + hy) / 2), armR: CARRY, legL: leg(-1), legR: leg(1),
  };
}
/** the same march seen from behind, going away: the feet work in depth, not sideways */
export function marchAway(ph: number): Pose {
  const leg = (side: -1 | 1): Leg => {
    const s = step(ph, side);
    return { foot: [side * 23, ANKLE + 5 + (s.x / MARCH_STEP) * 7 + 17 * s.up] };
  };
  const bob = -3 + 3 * Math.sin(Math.PI * (ph - DUTY / 2 + 0.5)) ** 2, sw = Math.cos(Math.PI * (ph - (DUTY / 2 - 0.5)));
  const sway = Math.sin(Math.PI * ph) * 2.5;
  return {
    hip: [sway, bob], lean: 0, sq: 0, head: [0, 0], tilt: 0, turn: 0,
    armL: A(-70 - Math.abs(sw) * 4, 97 + bob - sw * 9, -66, 134 + bob), armR: CARRY, legL: leg(-1), legR: leg(1),
  };
}

/** the same pose in a mirror */
export function mirrorPose(p: Pose): Pose {
  const m = (v: V2): V2 => [-v[0], v[1]];
  const arm = (a: Arm): Arm => ({ ...a, hand: m(a.hand), elbow: a.elbow && m(a.elbow), rot: -(a.rot ?? 0) });
  const leg = (l: Leg): Leg => ({ ...l, foot: m(l.foot), knee: l.knee && m(l.knee), rot: -(l.rot ?? 0) });
  return { hip: m(p.hip), lean: -p.lean, sq: p.sq, head: m(p.head), tilt: -p.tilt, turn: -p.turn, armL: arm(p.armR), armR: arm(p.armL), legL: leg(p.legR), legR: leg(p.legL) };
}

// Holding on, from INSIDE the bridge's railing: the outer (right) hand goes OVER the top rail to the hanger, elbow high, so the forearm is above
// h 1.2 m where it crosses the rail; the other grips the railing post below the chin. Feet stay close: the kerb is just beyond them.
const grabR = P({ hip: [10, -9], lean: 0.12, sq: 0.08, head: [-25, -2], tilt: 0.07, turn: 0.4,
  armL: A(82, 142, 4, 112, 'grip', true), armR: A(142, 292, 82, 262, 'grip'), legL: Lg(-36, ANKLE, -30, 47), legR: Lg(36, ANKLE, 38, 45) });
const leanR = P({ hip: [-10, -8], sq: 0.1, lean: 0.23, head: [2, 0], tilt: 0.1, turn: 0.15,
  armL: A(-112, 124, -82, 130, 'open'), armR: A(122, 150, 94, 128, 'open'), legL: Lg(-52, ANKLE, -46, 47), legR: Lg(30, ANKLE, 37, 45) });

export const MIL: Record<string, Pose> = {
  halt: P({ armL: A(-68, 94, -66, 134), armR: CARRY, legL: Lg(-19, ANKLE, -19, 51), legR: Lg(19, ANKLE, 19, 51) }),
  startle: P({ hip: [-3, -5], lean: -0.07, head: [-3, 3], tilt: -0.06, turn: -0.3,
    armL: A(-103, 150, -84, 127, 'open'), armR: A(100, 141, 82, 122, 'open'), legL: Lg(-32, ANKLE, -32, 49), legR: Lg(29, ANKLE, 29, 49) }),
  brace: P({ hip: [0, -16], sq: 0.14, head: [0, -4],
    armL: A(-132, 162, -92, 138, 'open'), armR: A(132, 162, 92, 138, 'open'), legL: Lg(-55, ANKLE, -51, 42), legR: Lg(55, ANKLE, 51, 42) }),
  panicA: P({ hip: [-4, -7], sq: 0.1, lean: -0.11, turn: -0.38, tilt: -0.07,
    armL: A(-122, 186, -94, 143, 'open'), armR: A(108, 134, 82, 126, 'open'), legL: Lg(-40, ANKLE, -37, 49), legR: Lg(36, ANKLE, 40, 47) }),
  panicB: P({ hip: [4, -9], sq: 0.14, lean: 0.13, turn: 0.42, tilt: 0.08,
    armL: A(-104, 118, -78, 128, 'open'), armR: A(122, 214, 100, 162, 'open'), legL: Lg(-42, ANKLE, -43, 47), legR: Lg(40, ANKLE, 37, 49) }),
  grabR,
  grabL: mirrorPose(grabR),
  hugR: P({ hip: [20, -10], lean: 0.17, sq: 0.1, head: [-18, -4], tilt: 0.1, turn: 0.35,
    armL: A(90, 136, 30, 124, 'grip'), armR: A(52, 158, 128, 142, 'flat'), legL: Lg(-32, ANKLE, -25, 47), legR: Lg(50, ANKLE, 50, 45) }),
  leanL: mirrorPose(leanR),
  leanR,
  fallA: P({ hip: [0, 4], sq: 0.04, lean: 0.13, head: [3, 0], tilt: 0.14, turn: -0.2,
    armL: A(-134, 252, -103, 197, 'open', true), armR: A(142, 206, 103, 175, 'open'), legL: Lg(-58, 34, -46, 67, -0.5), legR: Lg(34, 22, 45, 58, 0.3) }),
  fallB: P({ hip: [0, 8], sq: 0.12, lean: -0.2, head: [-2, -2], tilt: -0.16, turn: 0.3,
    armL: A(-144, 170, -103, 152, 'open'), armR: A(116, 262, 98, 204, 'open', true), legL: Lg(-36, 36, -54, 66, -0.3), legR: Lg(62, 46, 54, 72, 0.6) }),
  cmdStand: P({ armL: A(-60, 103, -88, 134, 'grip'), armR: A(68, 94, 67, 134), legL: Lg(-31, ANKLE, -28, 51), legR: Lg(31, ANKLE, 28, 51) }),
  cmdRaise: P({ hip: [0, 1], lean: -0.02, armL: A(-60, 103, -88, 134, 'grip'), armR: A(112, 262, 92, 216, 'grip'), legL: Lg(-35, ANKLE, -32, 52), legR: Lg(35, ANKLE, 32, 52) }),
  cmdPoint: P({ lean: 0.04, turn: 0.35, armL: A(-60, 103, -88, 134, 'grip'), armR: A(134, 198, 94, 178, 'point'), legL: Lg(-33, ANKLE, -30, 51), legR: Lg(36, ANKLE, 33, 50) }),
  wadeStand: P({ hip: [0, -3], sq: 0.1, head: [0, 18], tilt: 0.025,
    armL: A(-64, 76, -67, 118), armR: A(64, 76, 67, 118), legL: Lg(-25, ANKLE, -23, 50), legR: Lg(25, ANKLE, 23, 50) }),
  wadeRise: P({ hip: [0, -10], sq: 0.14, lean: 0.05, head: [2, -6], tilt: 0.04,
    armL: A(-128, 112, -88, 134, 'flat'), armR: A(126, 120, 88, 140, 'flat'), legL: Lg(-40, ANKLE, -40, 45), legR: Lg(36, 22, 42, 52) }),
};
