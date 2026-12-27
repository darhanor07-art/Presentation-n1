// The choreography kit: every scene (src/seg/<id>.ts) builds its FrameSpec out of these. Everything here is a pure function of its arguments.
// F = the global film frame (may be fractional: the engine asks for F - 0.5 to blur what moves). Metres, world time in seconds, cards in units (200 = 1 m).
import { clamp, hash } from '../lib/geo';
import { blend } from '../people/pose';
import { FPS, type Arm, type Cam, type Face, type FrameSpec, type Leg, type Pose, type SegmentMod, type V2, type V3 } from '../types';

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
/** progress 0..1 of F between a and b (0 before a, 1 after b) */
export function seg(F: number, a: number, b: number, e: Ease | string = 'io'): number {
  if (b <= a) return F < b ? 0 : 1;
  return ease((F - a) / (b - a), e);
}

const mixN = (a: number, b: number, u: number) => a + (b - a) * u;
function mixV<T extends number | number[]>(a: T, b: T, u: number): T {
  if (typeof a === 'number') return mixN(a, b as number, u) as T;
  return (a as number[]).map((x, i) => mixN(x, (b as number[])[i], u)) as T;
}

/** keys [frame, value, ease?] in frame order; the ease leads INTO that key; holds before the first and after the last key */
export function track<T extends number | V2 | V3>(F: number, keys: [number, T, (Ease | string)?][]): T {
  let i = -1;
  while (i + 1 < keys.length && keys[i + 1][0] <= F) i++;
  if (i < 0) return keys[0][1];
  if (i === keys.length - 1) return keys[i][1];
  const a = keys[i], b = keys[i + 1];
  return mixV(a[1] as any, b[1] as any, seg(F, a[0], b[0], b[2] ?? 'io')) as T;
}

// ---------------------------------------------------------------- the lens
export type CamKey = Cam & { at: number; ease?: Ease | string; cut?: boolean };
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** keys in frame order. `ease` leads INTO its key. `cut: true` starts a new set-up on that frame: nothing is interpolated into it
 *  (the lens holds the key before it until the cut). To move right up to a cut, give the old shot a last key with the same `at` as the cut. */
export function camera(F: number, keys: CamKey[]): Cam {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= F) i++;
  const a = keys[i], n = keys[i + 1];
  const b = !n || n.cut || F < a.at ? a : n;
  const u = b === a ? 0 : seg(F, a.at, b.at, b.ease ?? 'io');
  const fd = (k: CamKey) => k.fd ?? dist(k.p, k.l);
  const out: Cam = {
    p: mixV(a.p, b.p, u), l: mixV(a.l, b.l, u), f: mixN(a.f, b.f, u), roll: mixN(a.roll ?? 0, b.roll ?? 0, u),
    fd: mixN(fd(a), fd(b), u), ap: mixN(a.ap ?? 9, b.ap ?? 9, u),
  };
  if (a.near !== undefined || b.near !== undefined) out.near = mixN(a.near ?? 0.1, b.near ?? 0.1, u);
  return out;
}

// ---------------------------------------------------------------- people: poses, face, life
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
export function poses(F: number, keys: PoseKey[]): Pose {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= F) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || F < a.at) return a.pose;
  const move = Math.max(a.at, b.at - (b.hit ?? 6));
  const start = Math.max(a.at, move - (b.wind ?? 8));
  if (F <= start) return a.pose;
  const back = start < move ? 0.1 : 0;
  if (F <= move) return windUp(a.pose, b.pose, back * seg(F, start, move, 'io'));
  return blend(back ? windUp(a.pose, b.pose, back) : a.pose, b.pose, seg(F, move, b.at, 'io'));
}

/** keys [frame, Face]: the face changes on one frame (put it 2-3 frames before the body reacts). Returns a copy */
export function faces(F: number, keys: [number, Face][]): Face {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= F) i++;
  return { ...keys[i][1] };
}

/** a breath and nothing else: head up to 1 unit, chest squash up to 0.006, about every 3.4 s */
export function alive(pose: Pose, F: number, seed = 0): Pose {
  const s = Math.sin(2 * Math.PI * (F / 102 + hash(seed, 11)));
  return { ...pose, head: [pose.head[0], pose.head[1] + s * 0.9], sq: pose.sq + (1 - s) * 0.003 };
}
const BLINK = [0.5, 1, 1, 0.75, 0.4, 0.15];
/** 0..1: a 6-frame blink about every 95 frames, each person in his own rhythm; none that would touch a range of `avoid` */
export function blink(F: number, seed: number, avoid: [number, number][] = []): number {
  const P = 95, fr = Math.floor(F + hash(seed, 3) * P), shift = fr - Math.floor(F);
  const n = Math.floor(fr / P), at = n * P + Math.floor(hash(seed * 131 + n, 7) * (P - 8)), x = fr - at;
  if (x < 0 || x > 5) return 0;
  return avoid.some(z => at - shift + 5 >= z[0] && at - shift <= z[1]) ? 0 : BLINK[x];
}

// ---------------------------------------------------------------- world time
/** seconds of world time at film frame F, for speed keys [F, speed] in frame order (1 = real time, 0 = time stands, < 0 = backwards). The speed eases
 *  from key to key (smoothstep) and holds outside them; this is its exact integral, zero at frame `zero` (default 0) */
export function worldTime(F: number, keys: [number, number][], zero = 0): number {
  const upto = (x: number) => {
    let sum = 0, [f0, s0] = keys[0];
    if (x <= f0) return (x - f0) * s0 / FPS;
    for (let i = 1; i < keys.length; i++) {
      const [f1, s1] = keys[i], d = f1 - f0, u = d > 0 ? Math.min(1, (x - f0) / d) : 1;
      sum += d * (s0 * u + (s1 - s0) * (u * u * u - 0.5 * u * u * u * u)) / FPS;
      if (x <= f1) return sum;
      f0 = f1; s0 = s1;
    }
    return sum + (x - f0) * s0 / FPS;
  };
  return upto(F) - upto(zero);
}

// ---------------------------------------------------------------- the gallop and the rider's eyes
/** metres per stride (one unit of a beast's ph) */
export const STRIDE = { gallop: 5.5, walk: 1.7 } as const;
/** a horse going straight for t seconds of world time: where it is, and its phase from the distance, so that the hooves do not slide.
 *  The gait is a walk below 3 m/s */
export function ride(t: number, o: { from: V3; yaw: number; speed: number; ph0?: number }): { pos: V3; ph: number } {
  const d = o.speed * t, stride = Math.abs(o.speed) < 3 ? STRIDE.walk : STRIDE.gallop;
  return { pos: [o.from[0] + Math.sin(o.yaw) * d, o.from[1], o.from[2] + Math.cos(o.yaw) * d], ph: (o.ph0 ?? 0) + d / stride };
}
/** the eyes of the rider of a horse at `pos` (ground under the saddle) going `yaw`: 2.15 m high, 0.05 m behind the seat point, locked to the stride
 *  (±6 cm up and down, ±1.6° pitch, ±1.2° roll; bob scales them). pitch: + looks up; turn: + looks to the horse's left */
export function pov(pos: V3, yaw: number, ph: number, o: { pitch?: number; turn?: number; bob?: number; f?: number } = {}): Cam {
  const k = o.bob ?? 1, a = 2 * Math.PI * ph, deg = Math.PI / 180;
  const p: V3 = [pos[0] - Math.sin(yaw) * 0.05, pos[1] + 2.15 + 0.06 * k * Math.sin(a), pos[2] - Math.cos(yaw) * 0.05];
  const h = yaw + (o.turn ?? 0), v = (o.pitch ?? 0) + 1.6 * deg * k * Math.sin(a + 1.9);
  const l: V3 = [p[0] + Math.sin(h) * Math.cos(v) * 10, p[1] + Math.sin(v) * 10, p[2] + Math.cos(h) * Math.cos(v) * 10];
  return { p, l, f: o.f ?? 72, roll: 1.2 * deg * k * Math.sin(a * 1 - 0.6), fd: 6, ap: 9 };
}

// ---------------------------------------------------------------- hand and jolt
/** smooth noise -1..1 over x */
const noise = (x: number, seed: number) => { const i = Math.floor(x), u = x - i, s = u * u * (3 - 2 * u); return (hash(i, seed) * (1 - s) + hash(i + 1, seed) * s) * 2 - 1; };
/** the hand that holds the lens: add p to cam.p, l to cam.l, roll to cam.roll. amp 1 = about 1.5 cm */
export function handheld(F: number, amp = 1, seed = 1): { p: V3; l: V3; roll: number } {
  const n = (i: number, rate: number) => (noise(F / rate, seed * 17 + i) * 0.7 + noise(F / rate * 2.7, seed * 31 + i) * 0.3) * amp;
  return { p: [n(1, 17) * 0.015, n(2, 13) * 0.012, n(3, 23) * 0.01], l: [n(4, 19) * 0.03, n(5, 15) * 0.025, n(6, 23) * 0.015], roll: n(7, 29) * 0.006 };
}
/** a blow at frame `at`: [dx, dy, turn] for Look.shake (px of 1080, radians), ringing at `hz`, gone after `dur` seconds */
export function shake(F: number, at: number, o: { amp?: number; hz?: number; dur?: number; seed?: number } = {}): V3 {
  const { amp = 24, hz = 10, dur = 0.5, seed = 1 } = o, x = (F - at) / FPS;
  if (x < 0 || x >= dur) return [0, 0, 0];
  const env = amp * (1 - x / dur) ** 2, w = 2 * Math.PI * hz * x, ph = (i: number) => hash(seed, i) * 6.283;
  return [env * 0.7 * Math.sin(w * 0.83 + ph(1)), env * Math.cos(w + (hash(seed, 2) - 0.5)), env * 0.0006 * Math.sin(w * 0.61 + ph(3))];
}
/** 0..1: a heart beat at each of the given frames (up in 3 frames, down in 12), for Look.pulse */
export function pulse(F: number, beats: number[]): number {
  let v = 0;
  for (const b of beats) { const x = F - b; if (x >= 0 && x < 15) v = Math.max(v, x < 3 ? x / 3 : ((15 - x) / 12) ** 2); }
  return v;
}

// ---------------------------------------------------------------- growing out of the scene before
/** what to spread into a FrameSpec so that the scene begins as the one before, still living: it shows alone until `from` and is mixed out by `to`.
 *  Change `under.spec.cam` to fly out of it */
export function join(prev: SegmentMod, F: number, o: { from: number; to: number }): Pick<FrameSpec, 'under'> {
  if (F >= o.to) return {};
  return { under: { spec: { ...prev.frame(F), under: undefined, clouds: undefined }, k: 1 - seg(F, o.from, o.to) } };
}

// ---------------------------------------------------------------- moving about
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
/** constant speed along a polyline with smooth corners, u 0..1; dir = which way (in x) it is going, yaw = its heading */
export function along(points: V3[], u: number): { p: V3; dir: 1 | -1; yaw: number } {
  const { q, len } = sample(points);
  const d = clamp(u) * len[len.length - 1];
  let i = 0;
  while (i < q.length - 2 && len[i + 1] < d) i++;
  const k = clamp((d - len[i]) / (len[i + 1] - len[i] || 1e-9));
  const yaw = Math.atan2(q[i + 1][0] - q[i][0], q[i + 1][2] - q[i][2]);
  let dx = q[i + 1][0] - q[i][0];
  if (Math.abs(dx) < 1e-4) dx = q[q.length - 1][0] - q[0][0];
  return { p: lerp3(q[i], q[i + 1], k), dir: dx < 0 ? -1 : 1, yaw };
}

// ---------------------------------------------------------------- hands and props
/** the yaw the engine gives a card: toward the lens */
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
