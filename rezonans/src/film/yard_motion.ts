// The yard's choreography, shared by s05-s09, s17 and s18: the motion of the swing, the father on it, the girl's place and her push.
// One law for the swing: th = -a(f) cos(2 pi c(f)), a = amplitude (changes smoothly through a push), c = phase in cycles
// (runs evenly, 94 frames a cycle; only eased to a stand at the top, and out of it). c = whole number: the rear turning point.
import { clamp } from '../lib/geo';
import { clock } from '../lib/loop';
import { FATHER_S, GIRL_S, PERIOD, SWING_R, fatherAt, onFather, seatAt, ROPE } from '../lib/swing';
import { FAM, swing } from '../people/poses_family';
import { blend, torsoPoint, walk } from '../people/pose';
import { yardLight } from '../sets/yard_light';
import { amb, camera, poses, seg, track, type CamKey, type PoseKey } from './kit';
import type { Actor, Cam, Face, FrameSpec, Fx, Pose, State, V2, V3 } from '../types';

export const DEG = Math.PI / 180;
export const GK = GIRL_S / 200;                       // metres per card unit of the girl

// ---------------------------------------------------------------- the swing
/** integral of smootherstep from 0 to u, continued with slope 1 */
const intS = (u: number) => u <= 0 ? 0 : u >= 1 ? u - 0.5 : u ** 4 * (u * u - 3 * u + 2.5);
const S = (f: number, a: number, b: number) => seg(f, a, b, 'io');

/** the hang near the top: 3 frames of phase short of the forward apex */
const SHORT = 3;
export const PUSH07 = [94, 188, 282, 376, 470], PUSH08 = [110, 204, 298], PUSH17 = [141, 235, 329, 423, 517, 611];
const GAIN07 = [6, 8, 9, 8, 8], GAIN17 = [0.9, 2, 5.5, 10, 12, 12];
const grow = (f: number, base: number, at: number[], gain: number[]) => at.reduce((a, t, i) => a + gain[i] * S(f, t, t + 47), base);
/** slow drift at the top, exactly closed over 188 frames from `A`, eased in between p and q */
const drift = (f: number, A: number, p: number, q: number) => 1.2 * S(f, p, q) * (1 - Math.cos((2 * Math.PI * (f - A)) / 188));

export interface Sw { a: number; c: number; dd: number }   // amplitude (deg), phase (cycles), downward drift (deg)
function law(id: string, f: number): Sw {
  if (id === 's05') return { a: 3, c: (f - 18 * (1 - S(f, 236, 370))) / PERIOD, dd: 0 };       // rear turns at 18, 112, 206, then back in step
  if (id === 's06') return { a: 3, c: f / PERIOD, dd: 0 };
  if (id === 's07') {
    const f1 = 517 - SHORT - 17, D = 34;                                                         // the last apex: time slows down
    const c = f <= f1 ? f / PERIOD : (f1 + D * ((f - f1) / D - intS((f - f1) / D))) / PERIOD;
    const cEnd = (517 - SHORT) / PERIOD;
    return { a: grow(f, 3, PUSH07, GAIN07), c: f >= f1 + D ? cEnd : c, dd: drift(f, 564, 517, 548) };
  }
  if (id === 's08' || id === 's09') {
    // from the hang: time runs again (f 20..100), three pushes, and again up to a stand
    const c0 = 0.5 - SHORT / PERIOD, f1 = 325, D = 34;
    const run = (x: number) => 80 * intS((x - 20) / 80);
    let c = c0 + run(Math.min(f, f1)) / PERIOD;
    if (f > f1) c += (D * ((Math.min(f, f1 + D) - f1) / D - intS((Math.min(f, f1 + D) - f1) / D))) / PERIOD;
    return { a: 42, c, dd: drift(f, 376, 345, 372) };
  }
  if (id === 's17') return { a: grow(f, 0.6, PUSH17, GAIN17), c: (Math.min(f, 658) - 141) / PERIOD, dd: drift(f, 658, 618, 654) };
  return { a: 43, c: 5.5, dd: drift(f, 188, -20, -10) };                                          // s18: the hang of s17
}
export function thDeg(id: string, f: number): number { const s = law(id, f); return -s.a * Math.cos(2 * Math.PI * s.c) - s.dd; }
export const th = (id: string, f: number) => thDeg(id, f) * DEG;
export const amp = (id: string, f: number) => law(id, f).a;

// ---------------------------------------------------------------- the father
/** where he is for the pose: a few frames late, so the legs lag and fly at the top */
export function fatherPose(id: string, f: number): Pose {
  // (the lag is taken up as the last day comes to its stand, so that the loop closes)
  const q = law(id, f - (id === 's17' ? 4 * (1 - S(f, 644, 658)) : 4)), u = -Math.cos(2 * Math.PI * q.c), k = clamp((law(id, f).a - 2) / 36);
  return swing(u, k * k * (3 - 2 * k) * 0.35 + k * 0.65);
}
/** turn his head and chest toward a look: k 0..1 */
export function lookBack(p: Pose, k: number): Pose {
  const t = FAM.swingLookBack;
  return k <= 0 ? p : { ...p, turn: p.turn + (t.turn - p.turn) * k, tilt: p.tilt + (t.tilt - p.tilt) * k, head: [p.head[0] + (t.head[0] - p.head[0]) * k, p.head[1] + (t.head[1] - p.head[1]) * k] };
}
export function father(id: string, f: number, face: Face, o: { pose?: Pose; pivot?: V3; thRad?: number; z?: number } = {}): Actor {
  const pivot = o.pivot ?? SWING_R, a = o.thRad ?? th(id, f), pose = o.pose ?? fatherPose(id, f);
  const s = amb(id, f), c = clock(s);
  const g = id === 's17' && f >= 658 ? f + 188 : f;        // (in the loop of s17: past the joint of action and hang)
  const speed = o.thRad === undefined ? thDeg(id, g) - thDeg(id, g - 1) : 0;
  const br = Math.sin(2 * Math.PI * c.ph * 2);
  const at = fatherAt(pivot, a);
  return {
    id: 'father', s: FATHER_S, pos: [at.pos[0], at.pos[1], o.z ?? 0], roll: at.roll, yaw: 0, contact: false,
    spec: {
      who: 'father', rope: [22, 150], res: 3, face,
      pose: { ...pose, head: [pose.head[0], pose.head[1] + br * 0.8], sq: pose.sq + (1 - br) * 0.003 },
      hair: { wind: clamp(-speed * 0.33 + 0.12 * Math.sin(2 * Math.PI * c.ph * 3), -1, 1), ph: c.ph * 2 * Math.PI * 9 },
    },
  };
}

// ---------------------------------------------------------------- where his back is
const BACK: V2[] = [[-50, -13], [-66, -6], [-71, 8], [-69, 22], [-71, 36], [-78, 72], [-80, 92], [-70, 106]];
/** the leftmost point of the father's back or of the plank at height y (world) */
export function rearX(a: number, pose: Pose, y: number, pivot: V3 = SWING_R): number {
  const line = BACK.map(([x, yy]) => onFather(pivot, a, torsoPoint(pose, x, yy)));
  const c = seatAt(pivot, a, ROPE), e: V3 = [c[0] - 0.25 * Math.cos(a), c[1] - 0.25 * Math.sin(a), 0];
  const pts: V3[] = [e, ...line];
  let best = Infinity, near = pts[0], nd = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], d = Math.abs(p[1] - y);
    if (d < nd) { nd = d; near = p; }
    if (q && (p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) best = Math.min(best, p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]));
  }
  return best < Infinity ? best : near[0];
}
/** the height at which she has to meet him: a little above the back end of the plank */
export const meetY = (a: number) => Math.max(0.6, ROPE * 0 + seatAt(SWING_R, a)[1] - 0.25 * Math.sin(a) + 0.07);

// ---------------------------------------------------------------- the girl
const P = (o: Partial<Pose>, base = FAM.push): Pose => ({ ...base, ...o });
/** hands at chest, shoulder or far above her head: u 0..1 */
export function reach(u: number, hard = 0): Pose {
  const low = P({ armL: { hand: [108, 168], elbow: [44, 132], shape: 'open', rot: 1.1 }, armR: { hand: [118, 200], elbow: [90, 164], shape: 'open', rot: 1.0 } });
  const up = P({ hip: [0, 6], lean: 0.12, head: [-30, 0], tilt: -0.12,
    armL: { hand: [92, 272], elbow: [22, 212], shape: 'open', rot: 0.5, front: true }, armR: { hand: [110, 308], elbow: [94, 232], shape: 'open', rot: 0.4, front: true },
    legL: { foot: [-40, 22], knee: [-22, 52], rot: -0.6 }, legR: { foot: [26, 16], knee: [30, 50], rot: -0.3 } });
  const p = blend(low, up, u);
  return hard <= 0 ? p : { ...p, lean: p.lean + 0.1 * hard * (1 - u), sq: p.sq + 0.07 * hard, head: [p.head[0] - 8 * hard, p.head[1] - 2 * hard] };
}
export const reachU = (y: number) => clamp((y - 0.6) / 0.36);
const palms = (p: Pose): V2[] => [p.armL.hand, p.armR.hand];
/** her x so that her palms just press on his back or the plank */
export function contactX(pose: Pose, hop: number, a: number, dad: Pose, pivot: V3 = SWING_R): number {
  return Math.min(...palms(pose).map(([hx, hy]) => rearX(a, dad, hop + hy * GK, pivot) - hx * GK)) + 0.025;
}
export const sat: Pose = P({ hip: [-6, -50], lean: -0.2, sq: 0.1, head: [0, -4], tilt: -0.12, turn: 0.55,
  armL: { hand: [-74, 16], elbow: [-70, 62], shape: 'flat' }, armR: { hand: [58, 52], elbow: [74, 82], shape: 'open' },
  legL: { foot: [52, 16], knee: [10, 44], rot: -0.3 }, legR: { foot: [78, 30], knee: [44, 58], rot: -0.6 } });
export const shrug: Pose = { ...FAM.girlStand, hip: [0, 2], head: [0, -6], tilt: 0.14, turn: 0.3,
  armL: { hand: [-98, 160], elbow: [-62, 126], shape: 'open' }, armR: { hand: [98, 160], elbow: [62, 126], shape: 'open' } };

export interface GirlState { x: number; y?: number; pose: Pose; face: Face; opacity?: number; wind?: number; z?: number }
/** walking legs laid under a pose, by how fast she moves (metres a frame); the upper body stays as it is */
export function stepping(p: Pose, x: number, v: number): Pose {
  const w = clamp((Math.abs(v) - 0.002) / 0.012);
  if (w <= 0) return p;
  const g = walk(x / (48 * GK), 1, 1);
  const legs = blend(p, { ...p, legL: g.legL, legR: g.legR, hip: [p.hip[0], p.hip[1] + g.hip[1]] }, w);
  return legs;
}
export function girl(id: string, f: number, g: GirlState, o: { id?: string; gray?: number; tint?: string } = {}): Actor {
  const s = amb(id, f), c = clock(s);
  return {
    id: o.id ?? 'girl', s: GIRL_S, pos: [g.x, g.y ?? 0, g.z ?? 0.03], yaw: 0, contact: (g.y ?? 0) < 0.06, opacity: g.opacity, gray: o.gray, tint: o.tint,
    spec: { who: 'girl', res: 3, pose: g.pose, face: g.face,
      hair: { wind: g.wind ?? 0.15 * Math.sin(2 * Math.PI * c.ph * 2), ph: c.ph * 2 * Math.PI * 6 } },
  };
}

// ---------------------------------------------------------------- the push in time (s07, s08, s09, s17)
/** how long before the push she leaves the ground or reaches, and follows him after it */
export const PRE = 9, FOLLOW = 6;
/** her hop: up to h at the push */
const arc = (d: number, h: number) => h * Math.max(0, d < 0 ? 1 - (d / 8) ** 2 : 1 - (d / 10) ** 2);
export interface Push { t: number; wait: number; next: number }
/** where she waits for an arc of amplitude a (deg) */
export const waitX = (id: string, t: number) => {
  const a = amp(id, t) * DEG, spec = -(2.9 * Math.sin(a) + 0.55);
  const y = meetY(-a), touch = contactX(reach(reachU(y), 0), Math.max(0, y - 0.93), -a, swing(-1, clamp(a / 0.73)));
  return Math.min(spec, touch - 0.16);
};
/** the girl of frame f around the push at t: null when this push does not concern the frame.
 *  `ready` = how she stands while she waits; `after` = what she turns into once her hands are off */
export function pushAt(id: string, f: number, t: number, wait: number, ready: Pose): { x: number; y: number; pose: Pose; k: number } | null {
  const d = f - t;
  if (d < -PRE - 3 || d >= 14) return null;
  const a = th(id, f), dad = fatherPose(id, f), y = meetY(th(id, t)), hop = Math.max(0, y - 0.93);
  const h = d < -8 ? 0 : arc(d, hop);
  const full = reach(reachU(y), S(f, t, t + 5));
  const k = S(f, t - PRE, t - 2) * (1 - S(f, t + FOLLOW, t + 13));
  // a small draw back before the push
  const wind = S(f, t - PRE - 3, t - PRE + 1) * (1 - S(f, t - 6, t - 3));
  let pose = blend(ready, full, k);
  pose = { ...pose, lean: pose.lean - 0.1 * wind };
  const touch = contactX(full, arc(clamp(d, 0, FOLLOW), hop), a, dad);
  const go = S(f, t - 7, t - 1), away = S(f, t + FOLLOW, t + 13);
  let x = wait + (touch - wait) * go * (1 - away) - 0.05 * wind;
  if (d > -5 && d <= FOLLOW) x = Math.min(x, contactX(pose, h, a, dad));
  return { x, y: h, pose, k };
}

// ---------------------------------------------------------------- the common picture
export function breathe(cam: Cam, ph: number): Cam {
  const s = Math.sin(2 * Math.PI * ph), c = 1 - Math.cos(2 * Math.PI * ph);
  return { ...cam, p: [cam.p[0] + 0.022 * s, cam.p[1] + 0.01 * c, cam.p[2]] };
}
export function yardSpec(id: string, f: number, o: { keys: CamKey[]; h?: number; thL?: number; left?: number; wind?: number }): FrameSpec & { state: State } {
  const s = amb(id, f), h = o.h ?? 19.6, L = yardLight(h);
  return {
    set: 'yard',
    state: { ...s, h, th: th(id, f), thL: o.thL ?? 0, left: o.left ?? 1, wind: o.wind ?? 1 },
    cam: breathe(camera(f, o.keys), s.ph),
    pal: L.pal, lights: L.lights,
  };
}
/** the ends of the near rope for the «2,5 м» mark, carried 0.3 m to the right so that the line passes beside his head */
export function ropePts(id: string, f: number): Record<string, V3> {
  const a = th(id, f), dx = 0.117 * Math.cos(a) + 0.3, dy = 0.117 * Math.sin(a), low = seatAt(SWING_R, a, ROPE);
  return { rope0: [SWING_R[0] + dx, SWING_R[1] + dy, -0.02], rope1: [low[0] + dx, low[1] + dy, -0.02] };
}
export function ring(f: number, t: number, pos: V3, seed: number, s = 1): Fx[] {
  const u = (f - t) / 18;
  return u <= 0 || u >= 1 ? [] : [{ kind: 'ring', pos, u, s, seed }, { kind: 'spark', pos, u: Math.min(0.999, (f - t) / 14), s: s * 1.3, seed: seed + 1 }];
}
/** where her palms are */
export const palmAt = (x: number, y: number, p: Pose): V3 => [x + (p.armR.hand[0] + p.armL.hand[0]) / 2 * GK, y + (p.armR.hand[1] + p.armL.hand[1]) / 2 * GK, 0.08];
export { seg, track, poses, type PoseKey };
