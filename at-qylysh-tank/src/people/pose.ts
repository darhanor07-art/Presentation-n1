// Poses of the hero, in card units (200 = 1 m): origin on the ground between the feet, x to the viewer's right, y UP.
// "L" is the viewer's left. A foot is the ANKLE: with the sole on the ground it sits at y = ANKLE.
//
// Seat heights (hip height above the ground): sitChair / sitProud / sitWrite / sitDesk 46 cm (hip offset 0),
// sitBed / stretch / hugPillow 52 cm (hip offset +12), sitBag / zipPull 34 cm (hip offset -24).
// sitDesk is meant to be cut by the desk top (74.5 cm = 149 units) : only what is above it matters.
//
// Gaits (no foot sliding): while a foot is planted it stays fixed in the world if the actor is moved by
//   walk: x = dir * ph * WALK_STRIDE * k   (48 units = 24 cm per step)
//   run : x = dir * ph * RUN_STRIDE * k    (80 units = 40 cm per step)
import type { Arm, Leg, Pose, V2 } from '../types';

export const ANKLE = 12;
export const HIP_Y = 92;
export const HEAD_Y = 262;
export const SHOULDER = { x: 44, y: 82 };     // in the torso's own frame (origin at the hip point)
export const ARM_BONE = 48;
export const LEG_BONE = 46;
export const WALK_STRIDE = 48;
export const RUN_STRIDE = 80;

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const lv = (a: V2, b: V2, u: number): V2 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];

/** a point of the torso frame (origin at the hips) in card units, following hips, lean and squash */
export function torsoPoint(p: Pose, x: number, y: number): V2 {
  const sx = x * (1 + 0.1 * p.sq), sy = y * (1 - 0.18 * p.sq);
  const c = Math.cos(p.lean), s = Math.sin(p.lean);
  return [p.hip[0] + sx * c + sy * s, HIP_Y + p.hip[1] - sx * s + sy * c];
}
export const shoulderAt = (p: Pose, side: 'L' | 'R'): V2 => torsoPoint(p, side === 'L' ? -SHOULDER.x : SHOULDER.x, SHOULDER.y);
export const hipJoint = (p: Pose, side: 'L' | 'R'): V2 => [p.hip[0] + (side === 'L' ? -19 : 19), HIP_Y + p.hip[1] - 3];
/** centre of the head: standing place carried by the torso, plus pose.head */
export function headAt(p: Pose): V2 {
  const q = torsoPoint(p, 0, HEAD_Y - HIP_Y);
  // a squashed or bent torso lowers the head less than it shortens the body
  return [q[0] + p.head[0], q[1] + p.head[1] + 12 * p.sq];
}
export const handAt = (p: Pose, side: 'L' | 'R'): V2 => {
  const a = side === 'L' ? p.armL : p.armR;
  return [a.hand[0], a.hand[1]];
};

/** the bend of a two-bone limb: `vis` is how much of it shows from the front (the rest points at the lens) */
function bend(a: V2, b: V2, bone: number, side: number, vis: number, down: number): V2 {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-3;
  const h = d >= bone * 2 ? 0 : Math.sqrt(bone * bone - (d * d) / 4) * vis;
  let nx = -dy / d, ny = dx / d;
  if (nx * side - ny * down < 0) { nx = -nx; ny = -ny; }
  return [(a[0] + b[0]) / 2 + nx * h, (a[1] + b[1]) / 2 + ny * h];
}
export function elbowOf(p: Pose, side: 'L' | 'R'): V2 {
  const a = side === 'L' ? p.armL : p.armR;
  return a.elbow ?? bend(shoulderAt(p, side), a.hand, ARM_BONE, side === 'L' ? -1 : 1, 0.55, 0.6);
}
export function kneeOf(p: Pose, side: 'L' | 'R'): V2 {
  const l = side === 'L' ? p.legL : p.legR;
  return l.knee ?? bend(hipJoint(p, side), l.foot, LEG_BONE, side === 'L' ? -1 : 1, 0.35, 0.15);
}

export function blend(a: Pose, b: Pose, u: number): Pose {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const arm = (side: 'L' | 'R'): Arm => {
    const x = side === 'L' ? a.armL : a.armR, y = side === 'L' ? b.armL : b.armR, pick = u < 0.5 ? x : y;
    const out: Arm = { hand: lv(x.hand, y.hand, u), shape: pick.shape, front: pick.front, rot: lerp(x.rot ?? 0, y.rot ?? 0, u) };
    if (x.elbow || y.elbow) out.elbow = lv(elbowOf(a, side), elbowOf(b, side), u);
    return out;
  };
  const leg = (side: 'L' | 'R'): Leg => {
    const x = side === 'L' ? a.legL : a.legR, y = side === 'L' ? b.legL : b.legR;
    const out: Leg = { foot: lv(x.foot, y.foot, u), rot: lerp(x.rot ?? 0, y.rot ?? 0, u) };
    if (x.knee || y.knee) out.knee = lv(kneeOf(a, side), kneeOf(b, side), u);
    return out;
  };
  return {
    hip: lv(a.hip, b.hip, u), lean: lerp(a.lean, b.lean, u), sq: lerp(a.sq, b.sq, u), head: lv(a.head, b.head, u),
    tilt: lerp(a.tilt, b.tilt, u), turn: lerp(a.turn, b.turn, u), armL: arm('L'), armR: arm('R'), legL: leg('L'), legR: leg('R'),
  };
}

// ---------------------------------------------------------------- key poses
const A = (hx: number, hy: number, ex: number, ey: number, shape: Arm['shape'] = 'rest', rot = 0, front = false): Arm =>
  ({ hand: [hx, hy], elbow: [ex, ey], shape, rot, front });
const Lg = (fx: number, fy: number, kx: number, ky: number, rot = 0): Leg => ({ foot: [fx, fy], knee: [kx, ky], rot });

const stand: Pose = {
  hip: [0, 0], lean: 0, sq: 0, head: [0, 0], tilt: 0, turn: 0,
  armL: A(-70, 94, -67, 134), armR: A(70, 94, 67, 134),
  legL: Lg(-25, ANKLE, -23, 51), legR: Lg(25, ANKLE, 23, 51),
};
const P = (o: Partial<Pose>): Pose => ({ ...stand, ...o });

const chairLegs = { legL: Lg(-33, ANKLE, -33, 76), legR: Lg(33, ANKLE, 33, 76) };
const bedLegs = { hip: [0, 12] as V2, legL: Lg(-31, ANKLE, -32, 84), legR: Lg(31, ANKLE, 32, 84) };
const bagLegs = { hip: [0, -24] as V2, legL: Lg(-54, ANKLE, -47, 86), legR: Lg(54, ANKLE, 47, 86) };
const kickLegL = Lg(-28, ANKLE, -26, 51);

export const POSES: Record<string, Pose> = {
  stand,
  relaxed: P({ hip: [4, -1], lean: 0.025, head: [1, -1], tilt: 0.05, armL: A(-72, 96, -71, 135), armR: A(61, 93, 79, 128), legL: Lg(-22, ANKLE, -20, 52), legR: Lg(33, ANKLE, 31, 50) }),
  pant: P({ hip: [0, -16], sq: 0.45, head: [0, -30], tilt: 0.03, armL: A(-37, 58, -78, 98, 'grip'), armR: A(37, 58, 78, 98, 'grip'), legL: Lg(-35, ANKLE, -36, 48), legR: Lg(35, ANKLE, 36, 48) }),
  bagLook: P({ hip: [0, -10], sq: 0.4, head: [0, -30], tilt: -0.04, armL: A(-39, 82, -76, 108, 'grip'), armR: A(39, 82, 76, 108, 'grip'), legL: Lg(-31, ANKLE, -30, 46), legR: Lg(31, ANKLE, 30, 46) }),
  sigh: P({ hip: [0, -4], sq: 0.14, head: [0, -11], tilt: -0.09, armL: A(-61, 80, -66, 119), armR: A(61, 80, 66, 119) }),
  hopeful: P({ tilt: 0.09, head: [2, 1], armL: A(-10, 156, -66, 130, 'fist', -0.3), armR: A(10, 157, 66, 130, 'fist', 0.3) }),
  rubHands: P({ head: [0, -2], tilt: -0.05, armL: A(-10, 139, -67, 128, 'flat', 0.5), armR: A(8, 145, 67, 130, 'flat', -0.5) }),
  clap: P({ tilt: 0.04, armL: A(-13, 150, -70, 132, 'flat', 0.85), armR: A(13, 150, 70, 132, 'flat', -0.85) }),
  thumbUp: P({ lean: -0.03, tilt: -0.07, armL: A(-100, 166, -86, 126, 'thumb', 0, true), armR: A(68, 96, 68, 135) }),
  bootOff: P({ hip: [-9, -3], lean: -0.05, sq: 0.18, head: [0, -12], tilt: 0.1, armL: A(5, 57, -64, 98, 'grip'), armR: A(55, 60, 78, 108, 'grip'), legL: Lg(-17, ANKLE, -22, 49), legR: Lg(31, 57, 50, 76, -0.25) }),
  toeShow: P({ hip: [-7, -1], lean: -0.035, tilt: -0.05, armL: A(-73, 99, -71, 137), armR: A(76, 110, 73, 143, 'open'), legL: Lg(-27, ANKLE, -26, 51), legR: Lg(46, 17, 34, 53, 1.45) }),
  dry: P({ tilt: 0.07, turn: -0.12, armL: A(-128, 268, -112, 188, 'grip', 0, true), armR: A(68, 96, 68, 135) }),
  sweep: P({ tilt: -0.07, turn: 0.12, armL: A(-78, 112, -74, 142, 'grip'), armR: A(46, 334, 112, 250, 'open', 0, true) }),
  kickReady: P({ hip: [-5, -9], lean: -0.04, sq: 0.08, turn: 0.25, armL: A(-92, 122, -76, 148, 'open'), armR: A(88, 116, 74, 145, 'open'), legL: Lg(-36, ANKLE, -37, 47), legR: Lg(28, ANKLE, 34, 46) }),
  kickBack: P({ hip: [-7, -4], lean: 0.1, turn: 0.3, head: [4, -3], armL: A(-106, 160, -82, 140, 'open'), armR: A(80, 108, 76, 142, 'open'), legL: kickLegL, legR: Lg(2, 46, 42, 54, -0.7) }),
  kickHit: P({ hip: [-7, 2], lean: -0.2, turn: 0.25, tilt: -0.04, armL: A(-116, 178, -88, 155, 'open'), armR: A(100, 128, 82, 156, 'open'), legL: kickLegL, legR: Lg(103, 64, 62, 58, 0.75) }),
  lookFoot: P({ head: [9, -12], tilt: 0.2, turn: 0.42, sq: 0.08, armL: A(-80, 104, -74, 140), armR: A(80, 116, 80, 148, 'open'), legL: Lg(-23, ANKLE, -22, 51), legR: Lg(45, 24, 36, 57, 0.35) }),
  armsUp: P({ hip: [0, 3], head: [0, 2], armL: A(-132, 264, -102, 194, 'open', 0, true), armR: A(132, 264, 102, 194, 'open', 0, true), legL: Lg(-31, ANKLE, -28, 53), legR: Lg(31, ANKLE, 28, 53) }),
  fistPump: P({ hip: [0, -8], lean: -0.05, sq: 0.1, tilt: -0.08, turn: 0.2, armL: A(-74, 116, -78, 150, 'fist'), armR: A(96, 196, 104, 135, 'fist', 0, true), legL: Lg(-34, ANKLE, -35, 48), legR: Lg(34, ANKLE, 35, 48) }),
  sitChair: P({ ...chairLegs, armL: A(-30, 96, -70, 124), armR: A(30, 96, 70, 124) }),
  sitProud: P({ ...chairLegs, head: [0, 5], tilt: -0.05, armL: A(-27, 92, -68, 119), armR: A(27, 92, 68, 119) }),
  sitWrite: P({ ...chairLegs, sq: 0.1, head: [0, -10], tilt: 0.1, turn: 0.1, armL: A(-27, 118, -72, 117, 'grip'), armR: A(13, 132, 74, 124, 'grip', 0.2) }),
  sitDesk: P({ ...chairLegs, sq: 0.06, head: [0, -3], armL: A(-42, 154, -76, 136), armR: A(42, 154, 76, 136) }),
  sitBed: P({ ...bedLegs, armL: A(-66, 98, -69, 138, 'flat'), armR: A(66, 98, 69, 138, 'flat') }),
  stretch: P({ ...bedLegs, hip: [0, 14], lean: 0.05, head: [2, 3], tilt: 0.12, armL: A(-134, 262, -106, 200, 'fist', 0, true), armR: A(122, 290, 104, 214, 'open', 0, true) }),
  hugPillow: P({ ...bedLegs, lean: 0.04, head: [6, -3], tilt: 0.17, armL: A(22, 112, -72, 112, 'flat'), armR: A(-22, 128, 74, 116, 'flat') }),
  sitBag: P({ ...bagLegs, armL: A(-46, 86, -77, 108, 'grip'), armR: A(46, 86, 77, 108, 'grip') }),
  zipPull: P({ ...bagLegs, lean: 0.09, sq: 0.15, head: [4, -12], tilt: 0.08, turn: 0.2, armL: A(-46, 72, -76, 100, 'grip'), armR: A(70, 66, 90, 100, 'fist') }),
  bagShoulder: P({ hip: [-3, 0], lean: -0.025, tilt: 0.03, armL: A(-70, 95, -68, 134), armR: A(46, 150, 88, 126, 'grip', 0.2) }),
};

// ---------------------------------------------------------------- gaits
function gait(ph: number, dir: 1 | -1, k: number, o: { stride: number; duty: number; lift: number; sep: number; lean: number; run: boolean }): Pose {
  const S = o.stride * k, D = o.duty;
  const foot = (side: -1 | 1): Leg => {
    // left lands in front at ph = 0, 2, 4...; right at ph = 1, 3, 5...
    const c = ((((ph - (side < 0 ? 0 : 1)) % 2) + 2) % 2);
    let x: number, y = ANKLE, rot = 0;
    if (c < D) x = S * D / 2 - S * c;
    else {
      const v = (c - D) / (2 - D), e = v * v * (3 - 2 * v);
      x = -S * D / 2 + S * D * e;
      const up = Math.sin(Math.PI * v);
      y = ANKLE + o.lift * k * up;
      rot = -dir * up * (o.run ? 0.5 : 0.25) * (1 - 2 * v);
    }
    return { foot: [dir * x + side * o.sep, y], rot };
  };
  const bob = o.run ? -7 + 11 * Math.sin(Math.PI * (ph - D / 2)) ** 2 : -5 + 5 * Math.sin(Math.PI * (ph - D / 2 + 0.5)) ** 2;
  const sw = Math.cos(Math.PI * (ph - (D / 2 - 0.5)));   // +1 : the left foot is forward
  const hip: V2 = [0, bob * k];
  const arm = (side: -1 | 1): Arm => {
    const fwd = side * sw;                                // the arm goes with the other leg
    if (o.run) return { hand: [side * 68 + dir * fwd * 40 * k, 124 + Math.max(0, fwd * dir * side) * 16 + fwd * 12 + bob], shape: 'fist', front: false };
    return { hand: [side * 68 + dir * fwd * 25 * k, 96 + Math.abs(fwd) * 7 + bob], shape: 'rest', front: false };
  };
  const p: Pose = {
    hip, lean: dir * o.lean * k, sq: o.run ? 0.06 : 0, head: [dir * (o.run ? 5 : 2) * k, o.run ? -3 : 0], tilt: dir * (o.run ? 0.03 : 0.015) * k,
    turn: dir * (o.run ? 0.55 : 0.45) * k, armL: arm(-1), armR: arm(1), legL: foot(-1), legR: foot(1),
  };
  return p;
}
/** ph counts steps; move the actor by x = dir * ph * WALK_STRIDE * k card units */
export const walk = (ph: number, dir: 1 | -1, k = 1): Pose => gait(ph, dir, k, { stride: WALK_STRIDE, duty: 1.1, lift: 13, sep: 15, lean: 0.05, run: false });
/** ph counts steps; move the actor by x = dir * ph * RUN_STRIDE * k card units */
export const run = (ph: number, dir: 1 | -1, k = 1): Pose => gait(ph, dir, k, { stride: RUN_STRIDE, duty: 0.7, lift: 30, sep: 12, lean: 0.21, run: true });

// ---------------------------------------------------------------- the division: standing poses (see stand.ts for who is armL)
const S = (o: Partial<Pose>): Pose => ({ ...stand, ...o });
Object.assign(POSES, {
  // the soldier: both hands held out, palms up; then the blade lying on them and his eyes on it
  takeSabre: S({ head: [0, -2], tilt: 0.02, armL: A(-56, 130, -70, 128, 'open', 1.9, true), armR: A(56, 130, 70, 128, 'open', -1.9, true) }),
  holdSabre: S({ head: [0, -9], tilt: -0.04, armL: A(-48, 136, -68, 128, 'flat', 0.2), armR: A(46, 138, 68, 128, 'flat', -0.2) }),
  takeRifle: S({ lean: 0.04, armL: A(8, 116, -54, 122, 'grip', 0, true), armR: A(66, 158, 70, 122, 'grip', 0, true) }),
  // side views, facing right
  horseNeck: S({ lean: 0.12, head: [13, -13], tilt: 0.26, legL: Lg(-14, ANKLE, -6, 51), legR: Lg(14, ANKLE, 18, 51), armL: A(62, 190, 34, 138, 'flat', 0.3), armR: A(36, 112, -2, 134, 'rest') }),
  reinsHold: S({ armL: A(70, 200, 42, 146, 'fist'), armR: A(14, 96, -10, 134, 'rest'), legL: Lg(-12, ANKLE, -8, 51), legR: Lg(14, ANKLE, 14, 51) }),
  // the mother, side view, facing her son: tying the scarf, patting his chest, letting go. Her elbows stay below the kimeshek's hem
  tieScarf: S({ head: [-14, -5], tilt: 0.08, legL: Lg(-8, ANKLE, -6, 51), legR: Lg(12, ANKLE, 12, 51), armL: A(108, 160, 52, 126, 'grip', 0.3, true), armR: A(120, 168, 68, 132, 'grip', -0.3, true) }),
  tieScarfFront: S({ head: [0, -6], tilt: 0.06, armL: A(-18, 163, -56, 124, 'grip', 0.5, true), armR: A(18, 163, 56, 124, 'grip', -0.5, true) }),
  pat: S({ head: [-14, -4], tilt: 0.07, legL: Lg(-8, ANKLE, -6, 51), legR: Lg(12, ANKLE, 12, 51), armL: A(120, 152, 60, 124, 'flat', 0.4, true), armR: A(26, 122, -8, 134, 'rest') }),
  letGo: S({ head: [-10, -8], tilt: 0.1, legL: Lg(-8, ANKLE, -6, 51), legR: Lg(12, ANKLE, 12, 51), armL: A(96, 132, 46, 122, 'open', -0.3, true), armR: A(44, 138, 18, 142, 'rest') }),
  // infantry in the ravine: crouching and looking up, leaning on the slope, sitting against it
  crouchUp: S({ hip: [-6, -42], sq: 0.12, lean: 0.14, head: [8, -4], tilt: -0.2, legL: Lg(-30, ANKLE, -42, 58), legR: Lg(36, ANKLE, 46, 62), armL: A(-44, 56, -68, 90, 'rest'), armR: A(48, 62, 68, 96, 'rest') }),
  leanSlope: S({ hip: [6, -34], lean: -0.42, head: [6, -8], tilt: -0.08, legL: Lg(56, ANKLE, 40, 56, 0.4), legR: Lg(72, 14, 46, 66, 0.4), armL: A(-4, 66, -54, 90, 'rest'), armR: A(-58, 26, -62, 74, 'flat') }),
  sitSlope: S({ hip: [-8, -66], lean: -0.28, head: [2, -8], tilt: 0.04, legL: Lg(62, ANKLE, 26, 66, 0.5), legR: Lg(80, ANKLE, 48, 56, 0.5), armL: A(20, 66, -36, 72, 'rest'), armR: A(34, 76, -6, 98, 'rest') }),
  // the man in the car: upright, one gloved hand on the windscreen frame (side or q view)
  shadeCar: S({ head: [-1, 2], tilt: -0.03, legL: Lg(-10, ANKLE, -6, 51), legR: Lg(12, ANKLE, 12, 51), armL: A(66, 158, 28, 134, 'fist'), armR: A(8, 98, -14, 134, 'rest') }),
});
/** a captive's walk to the right (side view), u = 0..1 one step cycle of 0.6 m: move him by u * 120 units. Head down, arms hanging */
/** one step cycle of a captive; down 0..1 hangs his head, lens 0..1 turns his face to us */
export function capWalk(u: number, down = 0, lens = 0): Pose {
  const g = gait(u * 2, 1, 1.25, { stride: WALK_STRIDE, duty: 1.1, lift: 8, sep: 6, lean: 0.07, run: false }), sw = Math.cos(Math.PI * (u * 2 - 0.05));
  const hang = (e: number): Arm => ({ hand: [e * sw * 16 + 4, 97 + Math.abs(sw) * 4 + g.hip[1]], elbow: [-6 + e * sw * 7, 136 + g.hip[1]], shape: 'rest' });
  return { ...g, head: [7 + down * 7, -9 - down * 15], tilt: 0.17 + down * 0.16, turn: -0.55 * lens, armL: hang(-1), armR: hang(1) };
}
for (let i = 0; i < 8; i++) POSES['cap' + i] = capWalk(i / 8);
