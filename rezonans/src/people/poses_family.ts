// Poses of the girl, the father and the speaker, card units (see pose.ts): origin on the ground between the feet, x to the viewer's
// right, y UP, "L" = the viewer's left. Pure data and one pure function, swing(u, k).
import type { Arm, Leg, Pose, V2 } from '../types';
import { POSES } from './pose';

const A = (hx: number, hy: number, ex: number, ey: number, shape: Arm['shape'] = 'rest', rot = 0, front = false): Arm =>
  ({ hand: [hx, hy], elbow: [ex, ey], shape, rot, front });
const Lg = (fx: number, fy: number, kx: number, ky: number, rot = 0): Leg => ({ foot: [fx, fy], knee: [kx, ky], rot });
const P = (o: Partial<Pose>): Pose => ({ ...POSES.stand, ...o });
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- the father on the swing
/** height of the hands on the ropes, the same in every swing pose */
export const GRIP_Y = 150;
/** where the near rope is if the spec gives none; the painter moves both hands to spec.rope[0] */
export const ROPE_X = 22;
export const FAR_DX = -7;

interface SwingKey { lean: number; thigh: number; shinL: number; shinR: number; foot: number; head: V2; tilt: number }
const HANG: SwingKey = { lean: -0.015, thigh: 0.04, shinL: -1.53, shinR: -1.45, foot: 0.05, head: [3, 0], tilt: 0 };
const FWD: SwingKey = { lean: -0.2, thigh: 0.2, shinL: 0.14, shinR: 0.26, foot: 0.42, head: [1, -1], tilt: -0.07 };
const REAR: SwingKey = { lean: 0.15, thigh: -0.02, shinL: -2.4, shinR: -2.26, foot: -0.55, head: [2, -4], tilt: 0.06 };
const SHIN = 66;

function fromKey(q: SwingKey): Pose {
  const hip: V2 = [-6, 5];
  const leg = (hx: number, hy: number, len: number, shin: number): Leg => {
    const knee: V2 = [hx + Math.cos(q.thigh) * len, hy + Math.sin(q.thigh) * len];
    return { knee, foot: [knee[0] + Math.cos(shin) * SHIN, knee[1] + Math.sin(shin) * SHIN], rot: q.foot };
  };
  return {
    hip, lean: q.lean, sq: 0, head: q.head, tilt: q.tilt, turn: 0.8,
    armL: A(ROPE_X, GRIP_Y, -42, 124, 'grip'), armR: A(ROPE_X + FAR_DX, GRIP_Y + 19, 44, 138, 'grip'),
    legL: leg(-20, 104, 84, q.shinL), legR: leg(4, 112, 82, q.shinR),
  };
}
const mixKey = (a: SwingKey, b: SwingKey, u: number): SwingKey => ({
  lean: lerp(a.lean, b.lean, u), thigh: lerp(a.thigh, b.thigh, u), shinL: lerp(a.shinL, b.shinL, u), shinR: lerp(a.shinR, b.shinR, u),
  foot: lerp(a.foot, b.foot, u), head: [lerp(a.head[0], b.head[0], u), lerp(a.head[1], b.head[1], u)], tilt: lerp(a.tilt, b.tilt, u),
});
/** u -1..1 = where he is (-1 rear, +1 forward), k 0..1 = how big the swing; continuous in both, hands stay on the rope */
export function swing(u: number, k = 1): Pose {
  const v = (clamp(u, -1, 1) + 1) / 2;
  return fromKey(mixKey(HANG, mixKey(REAR, FWD, v), clamp(k, 0, 1)));
}

// ---------------------------------------------------------------- the girl (her card is scaled 0.62 by the scene)
const gL = Lg(-22, 12, -21, 48), gR = Lg(22, 12, 21, 48);
const G = (o: Partial<Pose>): Pose => P({ turn: 0.7, legL: gL, legR: gR, ...o });
// feet of a push: the back one on its toes
const pushLegs = { legL: Lg(-60, 22, -34, 50, -0.55), legR: Lg(32, 12, 36, 50) };

const girl: Record<string, Pose> = {
  girlStand: G({ turn: 0.35, armL: A(-64, 100, -60, 137), armR: A(64, 100, 60, 137) }),
  ready: G({ hip: [-10, -7], lean: 0.04, head: [-14, 2], armL: A(96, 150, 20, 114, 'open', 0.9), armR: A(120, 176, 78, 128, 'open', 0.9), legL: Lg(-34, 12, -32, 44), legR: Lg(28, 12, 34, 44) }),
  push: G({ hip: [0, -6], lean: 0.23, head: [-36, 3], turn: 0.8, armL: A(108, 152, 40, 122, 'open', 1.1), armR: A(122, 182, 90, 156, 'open', 1.0), ...pushLegs }),
  pushHard: G({ hip: [0, -10], lean: 0.33, sq: 0.08, head: [-50, 0], tilt: 0.05, turn: 0.8, armL: A(110, 150, 44, 116, 'open', 1.1), armR: A(124, 180, 94, 152, 'open', 1.0), legL: Lg(-68, 24, -36, 46, -0.7), legR: Lg(36, 12, 44, 46) }),
  bumped: G({ hip: [-14, -10], lean: -0.22, sq: 0.1, head: [-4, -4], tilt: -0.1, turn: 0.55, armL: A(-6, 164, -62, 128, 'open'), armR: A(78, 178, 72, 130, 'open'), legL: Lg(-50, 12, -44, 44), legR: Lg(26, 26, 22, 56, 0.4) }),
  slide: G({ hip: [-18, -16], lean: -0.14, sq: 0.08, head: [0, -3], turn: 0.7, armL: A(62, 150, -16, 122, 'flat'), armR: A(98, 156, 62, 120, 'flat'), legL: Lg(-48, 12, -52, 42), legR: Lg(50, 16, 30, 40, 0.35) }),
  stampUp: G({ hip: [-6, 0], lean: -0.04, turn: 0.55, armL: A(-78, 116, -74, 148, 'fist'), armR: A(80, 118, 76, 150, 'fist'), legL: gL, legR: Lg(62, 46, 56, 64, -0.45) }),
  stampDown: G({ hip: [2, -12], lean: 0.05, sq: 0.22, head: [0, -6], turn: 0.55, armL: A(-80, 92, -78, 134, 'fist'), armR: A(82, 92, 80, 134, 'fist'), legL: Lg(-28, 12, -34, 42), legR: Lg(34, 12, 40, 42) }),
  angry1: G({ hip: [0, -2], head: [0, -5], tilt: 0.07, turn: 0.65, armL: A(31, 134, -62, 126, 'flat', 0), armR: A(-30, 142, 62, 120, 'flat', 0), legL: Lg(-27, 12, -25, 48), legR: Lg(27, 12, 25, 48) }),
  lookUp: G({ lean: -0.05, head: [4, 2], tilt: -0.28, turn: 0.7, armL: A(-60, 104, -62, 139), armR: A(70, 104, 68, 139) }),
  fists: G({ hip: [0, -5], lean: 0.05, head: [0, -2], turn: 0.6, armL: A(-28, 146, -76, 122, 'fist'), armR: A(80, 148, 82, 116, 'fist'), legL: Lg(-32, 12, -31, 46), legR: Lg(32, 12, 31, 46) }),
  tiptoe: G({ hip: [0, 9], head: [0, 2], tilt: -0.12, armL: A(-102, 254, -86, 188, 'open', 0, true), armR: A(112, 262, 90, 192, 'open', 0, true), legL: Lg(-16, 22, -16, 58, -0.1), legR: Lg(16, 22, 16, 58, 0.1) }),
  jumpUp: G({ hip: [0, 30], head: [0, 3], tilt: -0.08, turn: 0.45, armL: A(-116, 262, -88, 204, 'open', 0, true), armR: A(120, 270, 92, 208, 'open', 0, true), legL: Lg(-48, 52, -30, 78, -0.6), legR: Lg(48, 56, 30, 80, 0.6) }),
  clapHands: G({ hip: [0, -2], tilt: -0.04, turn: 0.55, armL: A(30, 144, -60, 118, 'flat', 0.7), armR: A(56, 146, 82, 116, 'flat', -0.7) }),
  waitWatch: G({ hip: [-4, -4], lean: 0.02, head: [-3, 0], turn: 0.85, armL: A(56, 134, -22, 114, 'open'), armR: A(100, 144, 68, 112, 'open'), legL: Lg(-30, 12, -29, 46), legR: Lg(26, 12, 30, 46) }),
};

// ---------------------------------------------------------------- the father off the swing, and the speaker
const others: Record<string, Pose> = {
  swingSit: swing(0, 0),
  swingFwd: swing(1, 1),
  swingRear: swing(-1, 1),
  swingLookBack: { ...swing(-0.1, 0.15), turn: -0.75, tilt: 0.1, head: [-6, -5] },
  swingLaugh: { ...swing(0.55, 0.8), tilt: -0.16, head: [-3, 2] },
  fatherStand: P({ armL: A(-92, 92, -84, 134), armR: A(92, 92, 84, 134), legL: Lg(-32, 12, -30, 51), legR: Lg(32, 12, 30, 51) }),
  speakStand: P({ tilt: -0.03, turn: 0.15, armL: A(-60, 98, -62, 136), armR: A(6, 136, 64, 116, 'flat', 0.2) }),
  speak1: P({ lean: 0.04, tilt: 0.04, turn: 0.3, armL: A(-56, 104, -72, 138, 'fist'), armR: A(128, 180, 88, 148, 'open'), legL: Lg(-28, 12, -26, 51), legR: Lg(32, 12, 30, 51) }),
  speak2: P({ hip: [0, 2], tilt: -0.07, turn: 0.05, head: [0, 2], armL: A(-130, 232, -92, 172, 'open', 0, true), armR: A(130, 232, 92, 172, 'open', 0, true), legL: Lg(-32, 12, -30, 52), legR: Lg(32, 12, 30, 52) }),
};

export const FAM: Record<string, Pose> = { ...girl, ...others };
