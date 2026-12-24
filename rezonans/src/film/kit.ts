// The choreography kit: every slide (src/seg/<id>.ts) builds its FrameSpec out of these. Everything here is a pure function of its
// arguments (f may be fractional: the engine asks for f - 0.5 to blur a moving lens). Time in frames at 30 fps, units in metres,
// hero poses in card units (200 = 1 m).
import { clamp, hash } from '../lib/geo';
import { blend } from '../people/pose';
import type { Arm, Cam, Face, FrameSpec, Leg, Pose, SegmentMod, State, V2, V3 } from '../types';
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

// ---- idle life. It runs through the action and the living loop alike and closes with the loop, so every function needs the slide's id
const slide = (id: string) => { const s = timeline.segments.find(q => q.id === id); if (!s) throw new Error(`no slide ${id} in timeline.json`); return s; };
/** what every frame's `state` starts from: ph 0..1 = the place in the living loop, T = its length in seconds, t = seconds since the slide began */
export function amb(id: string, f: number): State { const s = slide(id), x = (f - s.A) / s.L; return { ph: x - Math.floor(x), T: s.L / 30, t: f / 30 }; }
/** a breath and nothing else: head up to 1 unit, chest squash up to 0.006, about every 3.5 s */
export function alive(pose: Pose, id: string, f: number, seed = 0): Pose {
  const { A, L } = slide(id), n = Math.max(1, Math.round(L / 102)), s = Math.sin(2 * Math.PI * (n * (f - A) / L + hash(seed, 11)));
  return { ...pose, head: [pose.head[0], pose.head[1] + s * 0.9], sq: pose.sq + (1 - s) * 0.003 };
}
const BLINK = [0.5, 1, 1, 0.75, 0.4, 0.15];
/** 0..1: a natural 6-frame blink every 70-120 frames in the action, one per loop later on. Never inside `avoid`, nor near the joins (the first 16 frames, the end of the action, the seam of the loop) */
export function blink(id: string, f: number, seed: number, avoid: [number, number][] = []): number {
  const { A, L } = slide(id), fr = Math.floor(f);
  if (fr >= A) {
    const x = (fr - A) % L, n = L > 150 ? 2 : 1;
    for (let i = 0; i < n; i++) { const t = Math.floor(L / n * (i + 0.3 + 0.45 * hash(seed + i * 17, 5))); if (x >= t && x < t + 6) return BLINK[x - t]; }
    return 0;
  }
  let t = 18 + Math.floor(hash(seed, 3) * 60);
  for (let n = 0; t <= fr; n++) {
    if (fr < t + 6) return t + 5 > A - 14 || avoid.some(z => t + 5 >= z[0] && t <= z[1]) ? 0 : BLINK[fr - t];
    t += 70 + Math.floor(hash(seed * 131 + n, 7) * 51);
  }
  return 0;
}

// ---------------------------------------------------------------- growing out of the slide before
/** the slide before as it goes on living after its own end; f = frames of THIS slide. Change its cam to fly out of it */
export function tail(prev: SegmentMod, f: number): FrameSpec { const s = prev.frame(slide(prev.id).A + f); return { ...s, under: undefined, caps: undefined, clouds: undefined }; }
/** what to spread into a FrameSpec so that it begins as the last picture of the slide before: the old picture shows alone until `from`, is mixed out by `to` (k 1..0),
 *  and its captions fade within `caps` frames. Give `spec` when the old picture needs a lens of its own (a fly-out) */
export function join(prev: SegmentMod, f: number, o: { from?: number; to?: number; caps?: number; skip?: string[]; spec?: FrameSpec } = {}): Pick<FrameSpec, 'under' | 'caps'> {
  const from = o.from ?? 0, to = o.to ?? 20, n = o.caps ?? 12;
  const out: Pick<FrameSpec, 'under' | 'caps'> = {};
  if (f < to) out.under = { spec: o.spec ?? tail(prev, f), k: 1 - seg(f, from, to) };
  if (f < n) out.caps = [{ id: prev.id, f: slide(prev.id).A + f, a: 1 - seg(f, 0, n, 'lin'), skip: o.skip }];
  return out;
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
