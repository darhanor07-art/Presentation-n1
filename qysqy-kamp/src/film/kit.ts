// The choreography kit: every segment (src/seg/<id>.ts) builds its FrameSpec out of these. Everything here is a pure function of its
// arguments (f may be fractional: the engine asks for f - 0.5 to blur a moving lens). Time in frames at 30 fps, units in metres,
// hero poses in card units (200 = 1 m).
import { clamp, hash } from '../lib/geo';
import { blend } from '../hero/pose';
import type { Arm, Cam, Face, Fx, Leg, Pose, Prop, State, V2, V3 } from '../types';
import timeline from '../timeline.json';

// ---------------------------------------------------------------- easing and tracks
/** eases: 'io' smootherstep, 'in' / 'out' cubic, 'lin', 'swoop' (slow start, very fast middle, soft landing) */
export type Ease = 'io' | 'in' | 'out' | 'lin' | 'swoop';
function ease(u: number, e: string): number {
  u = clamp(u);
  if (e === 'lin') return u;
  if (e === 'in') return u * u * u;
  if (e === 'out') return 1 - (1 - u) ** 3;
  if (e === 'swoop') return u < 0.5 ? 16 * u ** 5 : 1 - 16 * (1 - u) ** 5;
  return u * u * u * (u * (u * 6 - 15) + 10);
}
/** progress 0..1 of f between a and b (0 before a, 1 after b) */
export function seg(f: number, a: number, b: number, e: Ease | string = 'io'): number {
  if (b <= a) return f < b ? 0 : 1;
  return ease((f - a) / (b - a), e);
}

const mixN = (a: number, b: number, u: number) => a + (b - a) * u;
function mixV<T extends number | number[]>(a: T, b: T, u: number): T {
  if (typeof a === 'number') return mixN(a, b as number, u) as T;
  return (a as number[]).map((x, i) => mixN(x, (b as number[])[i], u)) as T;
}

/** keys [frame, value, ease?] in frame order; the ease leads INTO that key; holds before the first and after the last key */
export function track<T extends number | V2 | V3>(f: number, keys: [number, T, (Ease | string)?][]): T {
  let i = -1;
  while (i + 1 < keys.length && keys[i + 1][0] <= f) i++;
  if (i < 0) return keys[0][1];
  if (i === keys.length - 1) return keys[i][1];
  const a = keys[i], b = keys[i + 1];
  return mixV(a[1] as any, b[1] as any, seg(f, a[0], b[0], b[2] ?? 'io')) as T;
}

// ---------------------------------------------------------------- the lens
export type CamKey = Cam & { at: number; ease?: Ease | string; cut?: boolean };
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** keys in frame order. `ease` leads INTO its key. `cut: true` starts a new set-up on that frame: nothing is interpolated into it
 *  (the lens holds the key before it until the cut). To move right up to a cut, give the old shot a last key with the same `at` as the cut. */
export function camera(f: number, keys: CamKey[]): Cam {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= f) i++;
  const a = keys[i], n = keys[i + 1];
  const b = !n || n.cut || f < a.at ? a : n;
  const u = b === a ? 0 : seg(f, a.at, b.at, b.ease ?? 'io');
  const fd = (k: CamKey) => k.fd ?? dist(k.p, k.l);
  const out: Cam = {
    p: mixV(a.p, b.p, u), l: mixV(a.l, b.l, u), f: mixN(a.f, b.f, u), roll: mixN(a.roll ?? 0, b.roll ?? 0, u),
    fd: mixN(fd(a), fd(b), u), ap: mixN(a.ap ?? 9, b.ap ?? 9, u),
  };
  if (a.near !== undefined || b.near !== undefined) out.near = mixN(a.near ?? 0.1, b.near ?? 0.1, u);
  return out;
}

// ---------------------------------------------------------------- the hero: poses, face, life
export interface PoseKey { at: number; pose: Pose; hit?: number; wind?: number }
/** the slow wind-up: a small move AWAY from the next pose. Feet and knees stay where they are (feet on the floor) */
function windUp(a: Pose, b: Pose, u: number): Pose {
  const n = (x: number, y: number) => x - (y - x) * u;
  const v = (x: V2, y: V2): V2 => [n(x[0], y[0]), n(x[1], y[1])];
  const arm = (x: Arm, y: Arm): Arm => ({ ...x, hand: v(x.hand, y.hand), ...(x.elbow && y.elbow ? { elbow: v(x.elbow, y.elbow) } : {}) });
  const keep = (l: Leg): Leg => l;
  return { hip: v(a.hip, b.hip), lean: n(a.lean, b.lean), sq: Math.max(0, n(a.sq, b.sq)), head: v(a.head, b.head), tilt: n(a.tilt, b.tilt), turn: n(a.turn, b.turn),
    armL: arm(a.armL, b.armL), armR: arm(a.armR, b.armR), legL: keep(a.legL), legR: keep(a.legR) };
}
/** every pose is fully reached AT its frame: the move takes `hit` frames (default 6) before it, after a slow wind-up the other way
 *  (`wind` frames, default 8, 10 %); then dead still. No overshoot. Use wind: 0 when a hand or a foot is on something. */
export function poses(f: number, keys: PoseKey[]): Pose {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= f) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || f < a.at) return a.pose;
  const move = Math.max(a.at, b.at - (b.hit ?? 6));
  const start = Math.max(a.at, move - (b.wind ?? 8));
  if (f <= start) return a.pose;
  const back = start < move ? 0.1 : 0;
  if (f <= move) return windUp(a.pose, b.pose, back * seg(f, start, move, 'io'));
  const u = seg(f, move, b.at, 'io');
  return blend(back ? windUp(a.pose, b.pose, back) : a.pose, b.pose, u);
}

/** keys [frame, Face]: the face changes on one frame (put it 2-3 frames before the body reacts). Returns a copy */
export function faces(f: number, keys: [number, Face][]): Face {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= f) i++;
  return { ...keys[i][1] };
}

/** a breath and nothing else: head up to 1 unit, chest squash up to 0.006, period 3.4 s */
export function alive(pose: Pose, f: number, seed = 0): Pose {
  const s = Math.sin(2 * Math.PI * (f / 102 + hash(seed, 11)));
  return { ...pose, head: [pose.head[0], pose.head[1] + s * 0.9], sq: pose.sq + (1 - s) * 0.003 };
}

// the last 14 frames of every segment of the film: no blink starts or runs there
const QUIET: [number, number][] = timeline.segments.map(s => [s.frames - 14, s.frames - 1]);
const BLINK = [0.5, 1, 1, 0.75, 0.4, 0.15];
/** 0..1: a natural 6-frame blink every 70-120 frames. None inside `avoid` intervals nor in the last 14 frames of any segment length */
export function blink(f: number, seed: number, avoid: [number, number][] = []): number {
  const fr = Math.floor(f);
  let t = 18 + Math.floor(hash(seed, 3) * 60);
  for (let n = 0; t <= fr; n++) {
    if (fr < t + 6) {
      const hit = (z: [number, number]) => t + 5 >= z[0] && t <= z[1];
      // the signature has no segment length, so the ends of ALL segment lengths are kept quiet (a longer segment just loses a blink there)
      return avoid.some(hit) || QUIET.some(hit) ? 0 : BLINK[fr - t];
    }
    t += 70 + Math.floor(hash(seed * 131 + n, 7) * 51);
  }
  return 0;
}

/** seconds for state.t: real time until frames - 24, then eases to a dead stop on the last frame (frames - 1) */
export function restT(f: number, frames: number): number {
  const D = 23, s = frames - 1 - D;
  if (f <= s) return f / 30;
  const u = clamp((f - s) / D);
  return (s + D * (u - u * u * u + u * u * u * u / 2)) / 30;   // speed = 1 - smoothstep(u)
}

// ---------------------------------------------------------------- moving about
/** the phase for run()/walk() from the distance covered, both in the same unit, so the feet do not slide.
 *  In metres: steps(metres, WALK_STRIDE * k * s / 200), or RUN_STRIDE */
export function steps(distance: number, stride: number): number { return distance / stride; }

const lerp3 = (a: V3, b: V3, u: number): V3 => [mixN(a[0], b[0], u), mixN(a[1], b[1], u), mixN(a[2], b[2], u)];
/** the polyline with its corners rounded (radius up to `r` metres), densely sampled, with arc lengths */
function sample(points: V3[], r = 0.6): { q: V3[]; len: number[] } {
  const q: V3[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], c = points[i], b = points[i + 1];
    const d0 = dist(a, c) || 1e-6, d1 = dist(c, b) || 1e-6, k = Math.min(r, d0 / 2, d1 / 2);
    const s = lerp3(c, a, k / d0), e = lerp3(c, b, k / d1);
    for (let j = 0; j <= 16; j++) { const u = j / 16; q.push(lerp3(lerp3(s, c, u), lerp3(c, e, u), u)); }
  }
  q.push(points[points.length - 1]);
  const len = [0];
  for (let i = 1; i < q.length; i++) len.push(len[i - 1] + dist(q[i - 1], q[i]));
  return { q, len };
}
/** length in metres of the rounded path used by along() */
export function pathLength(points: V3[]): number { const s = sample(points); return s.len[s.len.length - 1]; }
/** constant speed along a polyline with smooth corners, u 0..1; dir = which way (in x) he is going */
export function along(points: V3[], u: number): { p: V3; dir: 1 | -1 } {
  const { q, len } = sample(points);
  const d = clamp(u) * len[len.length - 1];
  let i = 0;
  while (i < q.length - 2 && len[i + 1] < d) i++;
  const k = clamp((d - len[i]) / (len[i + 1] - len[i] || 1e-9));
  let dx = q[i + 1][0] - q[i][0];
  if (Math.abs(dx) < 1e-4) dx = q[q.length - 1][0] - q[0][0];
  return { p: lerp3(q[i], q[i + 1], k), dir: dx < 0 ? -1 : 1 };
}

// ---------------------------------------------------------------- hands and props
/** the yaw the engine gives the hero's card: toward the lens */
export function yawTo(actorPos: V3, camPos: V3): number { return Math.atan2(camPos[0] - actorPos[0], camPos[2] - actorPos[2]); }
/** a world point in card units of an actor at actorPos with scale s. Pass the lens (camPos) whenever it is off his axis:
 *  then the hand lands exactly over the point as the lens sees it. Without it the card faces +z */
export function armTo(actorPos: V3, s: number, world: V3, camPos?: V3): V2 {
  const yaw = camPos ? yawTo(actorPos, camPos) : 0, rx = Math.cos(yaw), rz = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw);
  let w = world;
  if (camPos) {
    const den = (world[0] - camPos[0]) * nx + (world[2] - camPos[2]) * nz;
    if (Math.abs(den) > 1e-6) w = lerp3(camPos, world, ((actorPos[0] - camPos[0]) * nx + (actorPos[2] - camPos[2]) * nz) / den);
  }
  return [((w[0] - actorPos[0]) * rx + (w[2] - actorPos[2]) * rz) * 200 / s, (w[1] - actorPos[1]) * 200 / s];
}
/** the other way round: the world point of a painted hand, dz metres in front of the card (negative: behind), to hang a 3D prop on it */
export function propAt(actorPos: V3, s: number, hand: V2, dz = 0.02, camPos?: V3): V3 {
  const yaw = camPos ? yawTo(actorPos, camPos) : 0, x = hand[0] * s / 200;
  return [actorPos[0] + Math.cos(yaw) * x + Math.sin(yaw) * dz, actorPos[1] + hand[1] * s / 200, actorPos[2] - Math.sin(yaw) * x + Math.cos(yaw) * dz];
}

// ---------------------------------------------------------------- flat-lays
export interface Place { x: number; z: number; ry?: number; s?: number; state?: State; h?: number }   // x, z from `lay`; h = resting height above it
const FALL = 9, HEIGHT = 0.55;
/** the `drops` of a segment as props and dust. The prop id is the item name (captions circle it). An item is absent until 9 frames
 *  before its landing frame, falls 0.55 m accelerating and tilted, touches down exactly ON its frame, rocks once and is still 4 frames
 *  later. kick 0..1 = a short impulse after each landing, for the lens */
export function drops(segId: string, f: number, lay: V3, places: Record<string, Place>): { props: Prop[]; fx: Fx[]; kick: number } {
  const list = (timeline.segments.find(s => s.id === segId) as { drops?: { f: number; item: string }[] } | undefined)?.drops ?? [];
  const props: Prop[] = [], fx: Fx[] = [];
  let kick = 0;
  list.forEach((d, i) => {
    const q = places[d.item], age = f - d.f;
    if (!q || age <= -FALL) return;
    const s = q.s ?? 1, pos: V3 = [lay[0] + q.x, lay[1] + (q.h ?? 0), lay[2] + q.z];
    const a = hash(i, 5) * 6.283, tx = Math.cos(a), tz = Math.sin(a);
    let y = 0, tilt = 0;
    if (age < 0) {
      const u = (age + FALL) / FALL;
      y = HEIGHT * (1 - u * u);
      tilt = (6 + 6 * hash(i, 9)) * (1 - u * u) * Math.PI / 180;
    } else if (age < 4) {
      tilt = track(age, [[0, 0, 'lin'], [1, 2, 'out'], [2, 1.3, 'lin'], [3, 0.5, 'lin'], [4, 0, 'lin']]) * Math.PI / 180;
      y = tilt * 0.12 * s;                                     // lifted so the low edge does not sink
    }
    props.push({ id: d.item, item: d.item, pos: [pos[0], pos[1] + y, pos[2]], rot: [tilt * tz, q.ry ?? 0, tilt * tx], s, state: q.state, contact: age >= 0 });
    if (age >= 0 && age < 10) fx.push({ kind: 'puff', pos: [pos[0], pos[1] + 0.005, pos[2]], u: age / 10, s: 0.55 * Math.max(0.8, s), seed: i + 1 });
    if (age >= 0 && age < 8) kick = Math.max(kick, (1 - age / 8) ** 2 * Math.min(1, (age + 0.5)));
  });
  return { props, fx, kick };
}

/** the lens of a flat-lay, straight down at a slight angle. w = width of the picture in metres, x, z = centre from `lay`. It starts on frame
 *  `from` 5 % closer and turned 1.5 degrees, and is at rest by frame `to` (default: 70 % of the way from `from` to the end). */
export function flatLay(f: number, frames: number, lay: V3, o: { w: number; x?: number; z?: number; from: number; kick: number; to?: number }): Cam {
  const to = o.to ?? o.from + (Math.min(frames - 1, o.from + 200) - o.from) * 0.7;
  const u = seg(f, o.from, to, 'out');
  const k = o.w / 1.58 * (0.95 + 0.05 * u) * (1 - 0.006 * o.kick);
  const l: V3 = [lay[0] + (o.x ?? 0), lay[1], lay[2] + (o.z ?? 0)];
  const p: V3 = [l[0], l[1] + 1.25 * k, l[2] + 0.32 * k];
  return { p, l, f: 38, roll: 1.5 * Math.PI / 180 * (1 - u), fd: dist(p, l), ap: 4.5 };
}
