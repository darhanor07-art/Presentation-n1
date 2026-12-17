// THE CONTRACT for «Жан сезеді»: timing (timeline.json), layout of the people per shot, palettes and the camera.
// Every other file reads its numbers from here. Choreography spec: CHOREO.md. Times: src/timeline.json. Places: src/layout.ts.
import timeline from './timeline.json';
import { SPOTS, KERB_H, BODY, POOL, V3 } from './layout';
import { RIG, Rig } from './rig';
import type { PalName, SetName } from './streetstate';

export type { V3 };
export type { PalName, SetName };
export const FPS = 30;
export const DURATION: number = timeline.duration;

// ---------- maths ----------
export const SCALE_ = 1.18;   // chars.ts SCALE (kept here so souls/Scene need no import cycle)
export const ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const sprog = (t: number, a: number, b: number) => smooth(prog(t, a, b));
export const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a cut lands between frames: frame n shows t = n / FPS, so the first frame of a shot is the one whose t is >= t0
export const cutAt = (t: number) => (Math.round(t * FPS) - 0.5) / FPS;

// ---------- the timeline ----------
type Shot = { id: string; t0: number; t1: number; set: SetName; pal: PalName; what: string };
export const SHOTS = timeline.shots as Shot[];
export const EV = timeline.events as unknown as {
  streak: number[]; impact: number; flash: number[]; taps: number[]; callPress: number; ringback: number[]; siren: number[]; carsStop: number; doors: number[]; radio: number;
  fist: { wind: number; hit: number }[]; lampsOut: number[]; zAppears: number; zPass: Record<string, number>; soulReact: Record<string, number>; soulPeriod: number; soulSigma: number;
  medicsEnter: number; sheetLift: number; sheetRelease: number; sheetSettled: number; steps: number[][]; zLeave: number[];
};
export const NARRATION = timeline.narration as { t0: number; t1: number; text: string }[];
export const BUBBLES = timeline.bubbles as { t0: number; t1: number; who: string; text: string; tone: string }[];

// named anchors (seconds), for the picture, the sound and the tools
export const T = {
  streak0: EV.streak[0], streak1: EV.streak[1], impact: EV.impact, flash0: EV.flash[0], flash1: EV.flash[1],
  tap1: EV.taps[0], tap2: EV.taps[1], tap3: EV.taps[2], callPress: EV.callPress, ringback0: EV.ringback[0], ringback1: EV.ringback[1],
  siren0: EV.siren[0], siren1: EV.siren[1], carsStop: EV.carsStop, door1: EV.doors[0], door2: EV.doors[1], radio: EV.radio,
  fistWind1: EV.fist[0].wind, fist1: EV.fist[0].hit, fistWind2: EV.fist[1].wind, fist2: EV.fist[1].hit,
  lampOut1: EV.lampsOut[0], lampOut2: EV.lampsOut[1], lampOut3: EV.lampsOut[2], lampOut4: EV.lampsOut[3], zAppears: EV.zAppears,
  zWo: EV.zPass.Wo, zO: EV.zPass.O, zC: EV.zPass.C, zW: EV.zPass.W, zP2: EV.zPass.P2, zP1: EV.zPass.P1, zR: EV.zPass.R, zM1: EV.zPass.M1, zP1b: EV.zPass.P1b,
  medicsEnter: EV.medicsEnter, sheetLift: EV.sheetLift, sheetRelease: EV.sheetRelease, sheetSettled: EV.sheetSettled, zLeave0: EV.zLeave[0], zLeave1: EV.zLeave[1],
  narr0: NARRATION[0].t0, turn: NARRATION[3].t0,
};

// ---------- cuts ----------
let CUTS_: number[] | null = null;
export const CUTS = () => (CUTS_ ??= SHOTS.map((s, i) => (i === 0 ? 0 : cutAt(s.t0))));
export const shotNo = (t: number) => { const c = CUTS(); let n = 1; for (let i = 0; i < c.length; i++) if (t >= c[i]) n = i + 1; return n; };
export const cutOf = (n: number) => (n > CUTS().length ? DURATION : CUTS()[n - 1]);
export const shotOfT = (t: number): Shot => SHOTS[shotNo(t) - 1];
export const setOf = (n: number): SetName => SHOTS[n - 1].set;
// the story time the world reads: S1-S2 are the flash-forward (cars parked with the bars on, the sheet settled, all lamps on)
export const ST_END = 60.5;
export const st = (t: number) => (shotNo(t) <= 2 ? ST_END + t : t);   // + t so the strobes keep alternating; the sheet clamps to ST_END
// the soul world has no cars; the police car and ambulance belong to the street of the living
export const carsOn = (t: number) => shotOfT(t).pal !== 'soul';

// ---------- palettes ----------
export const todOf = (n: number): PalName => SHOTS[Math.max(0, Math.min(SHOTS.length - 1, n - 1))].pal;
export type Pal = Rig & { name: PalName; moon: string; moonI: number; moonRim: number; moonDir: V3; sky: string };
const MOON_DIR: V3 = (() => { const v: V3 = [-0.5, 0.72, 0.5]; const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; })();
const mk = (name: PalName, r: Partial<Rig>, moon: Partial<Pick<Pal, 'moon' | 'moonI' | 'moonRim' | 'moonDir'>> = {}): Pal =>
  ({ ...RIG[name], ...r, name, moon: '#9FB4FF', moonI: 0.5, moonRim: 0.8, moonDir: MOON_DIR, sky: RIG[name].fog, ...moon });
export const PALS: Record<PalName, Pal> = {
  night: mk('night', {}),
  strobe: mk('strobe', {}),
  // cold cyan-violet, very low fill, thick ground fog; the souls and the last lamp are the light
  soul: mk('soul', { hemi: 0.8, ambI: 0.1, fog: '#1A2A48', fogNear: 8, fogFar: 130, level: 0.8 }, { moon: '#8FB4FF', moonI: 0.2, moonRim: 0.4 }),
  corridor: mk('corridor', {}, { moon: '#DFF4FF', moonI: 0, moonRim: 0 }),
  dawn: mk('dawn', {}, { moon: '#F2A08A', moonI: 0.9, moonRim: 1.4, moonDir: [0.15, 0.2, 0.97] }),
  predawn: mk('predawn', {}, { moonI: 0.45 }),
};
export const palette = (t: number): Pal => PALS[todOf(shotNo(t))];
// the light that stands for the sun: the moon (a card light + a faint directional); at dawn a low sun from the far end of the street
export const sunDir = (t: number): V3 => palette(t).moonDir;

// ---------- the people: where they stand per shot ----------
const Y = KERB_H;
export const ZX = -3.6;   // Z walks on the road side of the row
// the soul row (S14-S18, S21), ordered by z so Z can pass them in the order of events.zPass without turning round
export const ROW: Record<string, V3> = {
  Wo: [-6.9, Y, -19.0], O: [-6.2, Y, -17.0], C: [-6.9, Y, -15.0], W: [-5.2, Y, -10.8], P2: [-8.2, Y, -8.4], P1: [-5.3, Y, -4.8],
};
export const CORR_O: V3 = [400, 0, 0];
export const CORR_R: V3 = [399.2, 0, -11.8];                 // the rookie by the «РЕАНИМАЦИЯ» sign
export const AMB_M1: V3 = [-0.45, 0, -0.9];                  // S20: M1 beside the ambulance's open rear doors (road level)
export const BODY_MID: V3 = [BODY.x, BODY.y, (BODY.z0 + BODY.z1) / 2];
export const SPOT = { ...SPOTS };
export { BODY, POOL, KERB_H };
// Z: appears under the last lamp at zAppears, glides toward +z and is level with each person at their zPass
export const zPath = (t: number): number => {
  const ks: [number, number][] = [[EV.zAppears, -52], [T.zWo, ROW.Wo[2]], [T.zO, ROW.O[2]], [T.zC, ROW.C[2]], [T.zW, ROW.W[2]], [T.zP2, ROW.P2[2]], [T.zP1, ROW.P1[2]], [T.zP1 + 0.8, ROW.P1[2] + 1.6]];
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) if (t <= ks[i + 1][0]) return lerp(ks[i][1], ks[i + 1][1], (t - ks[i][0]) / (ks[i + 1][0] - ks[i][0]));
  return ks[ks.length - 1][1] + 1.6 * (t - ks[ks.length - 1][0]);
};
// the souls' beats: how close Z is to a person (0..1) and what that person's soul does (used by souls.tsx and the cast)
export const zNear = (who: string, t: number) => { const tp = EV.zPass[who]; return tp === undefined ? 0 : Math.exp(-(((t - tp) / 1.05) ** 2) / 2); };

// ---------- camera ----------
// Keys per shot (cut: true opens a shot). Monotone Hermite through a shot's keys. f = vertical fov (deg), ap = depth-of-field aperture,
// fd = focus distance (default: the look point), r = roll (rad).
type Key = { t: number; p: V3; l: V3; f: number; r?: number; cut?: boolean; fd?: number; ap?: number; near?: number };
const hd = (w: V3): V3 => [w[0], w[1] + 1.72, w[2]];   // a head centre above feet w (the card at SCALE 1.18 is about 2.2 m tall)
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
// the middle frame (S4, S5, S22)
export const MID_P: V3 = [-2.0, 1.3, -3.0];
export const MID_L: V3 = [-6.8, 1.0, -13.5];
// S6 macro: the phone and the big mitten sit 0.32 m in front of the lens
export const S6_P: V3 = [-5.0, 1.3, -10.5];
export const S6_L: V3 = [-5.0, 1.22, -14.6];
export const S6_DIR: V3 = (() => { const d = [S6_L[0] - S6_P[0], S6_L[1] - S6_P[1], S6_L[2] - S6_P[2]]; const l = Math.hypot(d[0], d[1], d[2]); return [d[0] / l, d[1] / l, d[2] / l]; })();
export const SPOT_C: V3 = [-4.9, Y, -14.6];
const K = (): Key[] => {
  const c = (n: number) => cutOf(n), e = (n: number) => cutOf(n + 1) - 1e-4, mid = (n: number, u: number) => lerp(c(n), cutOf(n + 1), u);
  const k: Key[] = [];
  const Wp = SPOTS.W;
  const w1: V3 = [-5.2, Y, -9.4], w1s: V3 = [-4.9, Y, -9.0];
  // S1: face CU of W, a slow push 0.5 m in, Dutch, the settled sheet and the strobes soft behind him
  const s1p: V3 = add(w1s, [2.5, 1.55, 2.2]); const s1d: V3 = (() => { const d = [w1s[0] - s1p[0], 0, w1s[2] - s1p[2]]; const n = Math.hypot(d[0], d[2]); return [d[0] / n, 0, d[2] / n]; })();
  k.push({ t: c(1), p: s1p, l: hd(w1s), f: 42, r: 0.06, cut: true, ap: 16 });
  k.push({ t: e(1), p: add(s1p, [s1d[0] * 0.5, -0.02, s1d[2] * 0.5]), l: hd(w1s), f: 40, r: 0.06, ap: 16 });
  // S2: low at the asphalt edge, W's shins and knees, a puddle in front, slide 0.4 m sideways
  k.push({ t: c(2), p: [-3.95, 0.3, -8.4], l: [-5.2, 0.5, -9.4], f: 50, cut: true, ap: 14 });
  k.push({ t: e(2), p: [-3.95, 0.3, -8.85], l: [-5.2, 0.5, -9.4], f: 50, ap: 14 });
  // S3: low look up the 9-storey facade, tilt up to the roof, then the whip down after the streak
  k.push({ t: c(3), p: [-2, 1.2, 4], l: [-9.5, 17, -11.5], f: 70, cut: true, ap: 8, fd: 22 });
  k.push({ t: 6.5, p: [-2.1, 1.2, 3.8], l: [-9.5, 25.5, -11.5], f: 72, ap: 8, fd: 22 });
  k.push({ t: 6.6, p: [-2.15, 1.2, 3.7], l: [-9.5, 25.8, -11.5], f: 72, ap: 8, fd: 22 });
  k.push({ t: 7.05, p: [-2.3, 1.2, 3.3], l: [-8.8, 13, -11.8], f: 74, ap: 8, fd: 14 });
  k.push({ t: e(3), p: [-2.4, 1.2, 3.0], l: [-7.9, 1.0, -12.0], f: 70, ap: 8, fd: 16 });
  // S4: the middle frame with the impact jolt; S5: the same frame, drifting in; S22 the same frame, drifting back
  k.push({ t: c(4), p: MID_P, l: MID_L, f: 62, cut: true, ap: 9, fd: 9.5 });
  k.push({ t: e(4), p: [-2.0, 1.3, -3.05], l: MID_L, f: 62, ap: 9, fd: 9.5 });
  k.push({ t: c(5), p: [-2.0, 1.3, -3.05], l: MID_L, f: 62, cut: true, ap: 9, fd: 9.5 });
  k.push({ t: e(5), p: [-2.2, 1.25, -4.4], l: MID_L, f: 62, ap: 9, fd: 9.5 });
  // S6: macro on the phone (the lens 0.32 m from it), push 0.08 m
  k.push({ t: c(6), p: S6_P, l: S6_L, f: 46, cut: true, ap: 18, fd: 0.40 });
  k.push({ t: e(6), p: [S6_P[0] + S6_DIR[0] * 0.08, S6_P[1] + S6_DIR[1] * 0.08, S6_P[2] + S6_DIR[2] * 0.08], l: S6_L, f: 46, ap: 18, fd: 0.32 });
  // S7: medium on C from the facade side, a slow orbit of about 10 degrees, the pharmacy cross behind him
  const c7 = add(SPOT_C, [0, 1.3, 0]);
  k.push({ t: c(7), p: [-9.0, 1.45, -15.5], l: c7, f: 46, cut: true, ap: 12 });
  k.push({ t: e(7), p: [-8.9, 1.45, -13.7], l: c7, f: 46, ap: 12 });
  // S8: high crane while the cars roll in
  k.push({ t: c(8), p: [3, 9, 6], l: [-3, 0.5, -14], f: 60, cut: true, ap: 8, fd: 24 });
  k.push({ t: e(8), p: [1.5, 6.5, 2], l: [-3.4, 0.5, -15.5], f: 60, ap: 8, fd: 20 });
  // S9: two-shot P1 (left) / P2 (right), W soft behind, push 0.6 m
  k.push({ t: c(9), p: [-6.0, 1.55, -6.3], l: [-6.0, 1.2, -13.4], f: 44, cut: true, ap: 13, fd: 7.2 });
  k.push({ t: e(9), p: [-6.0, 1.5, -7.0], l: [-6.0, 1.2, -13.4], f: 44, ap: 13, fd: 6.5 });
  // S10: W's legs from the other side (the road side, low), slide
  k.push({ t: c(10), p: [-3.95, 0.3, -10.4], l: [-5.2, 0.5, -9.4], f: 48, cut: true, ap: 14 });
  k.push({ t: e(10), p: [-3.95, 0.3, -9.95], l: [-5.2, 0.5, -9.4], f: 48, ap: 14 });
  // S11: hip-level medium on W's right side
  k.push({ t: c(11), p: [-3.1, 1.0, -7.2], l: [-5.2, 1.15, -9.4], f: 48, cut: true, ap: 12 });
  k.push({ t: e(11), p: [-3.25, 1.0, -7.5], l: [-5.2, 1.15, -9.4], f: 48, ap: 12 });
  // S12: face CU push-in
  k.push({ t: c(12), p: add(w1, [1.9, 1.6, 2.5]), l: hd(w1), f: 40, cut: true, ap: 16 });
  k.push({ t: e(12), p: add(w1, [1.5, 1.6, 2.1]), l: hd(w1), f: 40, ap: 16 });
  // S13: over the shoulder: the camera beside and a little behind W, he sits big and soft at the left edge, P1/P2 and the bench sharp
  k.push({ t: c(13), p: [-5.2, 1.45, -6.0], l: [-5.4, 1.2, -13.5], f: 52, cut: true, ap: 8, fd: 7.5 });
  k.push({ t: e(13), p: [-5.3, 1.45, -6.4], l: [-5.4, 1.2, -13.5], f: 52, ap: 8, fd: 7.2 });
  // S14: slow push down the street from behind the row (the last lamp and Z far away)
  k.push({ t: c(14), p: [-3.0, 1.55, 4.5], l: [-5.6, 2.3, -45], f: 58, cut: true, ap: 8, fd: 20 });
  k.push({ t: e(14), p: [-3.1, 1.5, 3.5], l: [-5.6, 2.3, -45], f: 58, ap: 8, fd: 20 });
  // S15: low push down the street along the road, Z gliding toward the lens from the far lamp, the row frozen on the left with their orbs
  k.push({ t: c(15), p: [-2.6, 0.95, -1.5], l: [-7.2, 1.7, -40], f: 56, cut: true, ap: 10, fd: 30 });
  k.push({ t: cutOf(15) + 1.8, p: [-2.7, 0.95, -2.8], l: [-7.0, 1.6, -33], f: 56, ap: 10, fd: 22 });
  k.push({ t: e(15), p: [-2.8, 0.95, -4.0], l: [-6.8, 1.5, -26], f: 56, ap: 10, fd: 22 });
  // S16: continue the push, the camera aims between Z and the person he is passing (Wo, O, C), a slight push
  const aim = (t: number, tgt: V3): V3 => { const z = zPath(t); return [(ZX + tgt[0]) / 2 - 0.9, 1.3, (z + tgt[2]) / 2]; };
  const s16: [number, V3, V3][] = [[c(16), [-2.8, 0.95, -4.0], aim(c(16), ROW.Wo)], [T.zWo, [-2.9, 0.95, -4.8], aim(T.zWo, ROW.Wo)], [T.zO, [-3.0, 0.98, -5.6], aim(T.zO, ROW.O)], [T.zC, [-3.1, 1.0, -6.4], aim(T.zC, ROW.C)], [e(16), [-3.2, 1.02, -7.0], aim(e(16), ROW.W)]];
  s16.forEach(([t, p, l], i) => k.push({ t, p, l, f: 56, cut: i === 0, ap: 10, fd: Math.hypot(l[0] - p[0], l[2] - p[2]) }));
  // S17: push-in on W's chest orb, then up to his face
  const Wr = ROW.W;
  k.push({ t: c(17), p: add(Wr, [1.5, 0.9, 2.8]), l: add(Wr, [0, 1.15, 0]), f: 44, cut: true, ap: 16 });
  k.push({ t: mid(17, 0.5), p: add(Wr, [1.3, 1.2, 2.4]), l: add(Wr, [0, 1.25, 0]), f: 42, ap: 16 });
  k.push({ t: e(17), p: add(Wr, [1.2, 1.6, 2.6]), l: add(Wr, [0, 1.72, 0]), f: 40, ap: 16 });
  // S18: from ahead of Z, low, P2 then P1 with Z gliding past on the road side
  k.push({ t: c(18), p: [-2.0, 0.95, 3.0], l: [-5.2, 1.4, -7.5], f: 54, cut: true, ap: 10, fd: 10 });
  k.push({ t: e(18), p: [-2.2, 0.95, 2.4], l: [-5.4, 1.4, -6.2], f: 54, ap: 10, fd: 8.5 });
  // S19: the corridor: push down toward the rookie by the «РЕАНИМАЦИЯ» sign
  k.push({ t: c(19), p: [400.35, 1.45, -1.0], l: [399.3, 1.3, -11.8], f: 58, cut: true, ap: 10, fd: 11 });
  k.push({ t: e(19), p: [400.25, 1.45, -3.6], l: [399.3, 1.3, -11.8], f: 58, ap: 10, fd: 8.3 });
  // S20: dawn, the ambulance with its rear doors open, M1 beside them, slow pan
  k.push({ t: c(20), p: [2.0, 1.45, -6.8], l: [-0.1, 1.3, 0.4], f: 54, cut: true, ap: 10, fd: 7.8 });
  k.push({ t: e(20), p: [1.7, 1.45, -6.5], l: [-0.4, 1.3, 0.4], f: 54, ap: 10, fd: 7.4 });
  // S21: back on the street (soul): P1 medium, Z glides past him
  const P1r = ROW.P1;
  k.push({ t: c(21), p: [-4.3, 1.1, 2.4], l: [-4.35, 1.4, -6.0], f: 52, cut: true, ap: 12, fd: 7.5 });
  k.push({ t: e(21), p: [-4.4, 1.1, 1.7], l: [-4.4, 1.4, -5.8], f: 52, ap: 12, fd: 6.8 });
  void P1r;
  // S22: the middle frame again, drifting 0.6 m
  k.push({ t: c(22), p: MID_P, l: MID_L, f: 62, cut: true, ap: 9, fd: 9.5 });
  k.push({ t: e(22), p: [-2.2, 1.3, -3.6], l: MID_L, f: 62, ap: 9, fd: 9.8 });
  // S23: W face CU push-in, Z far behind him down the street
  const w23: V3 = [-5.2, Y, -9.4];
  k.push({ t: c(23), p: [-4.1, 1.75, -4.6], l: [-4.15, 1.8, -9.4], f: 40, cut: true, ap: 16, fd: 4.8 });
  k.push({ t: e(23), p: [-4.2, 1.72, -5.5], l: [-4.2, 1.8, -9.4], f: 38, ap: 16, fd: 3.9 });
  void w23; void Wp;
  return k;
};
let KEYS: Key[] | null = null;
const keys = () => (KEYS ??= K());
// monotone cubic Hermite through the keys of one shot (eases in and out at the shot ends)
const herm = (ks: Key[], t: number, get: (k: Key) => number) => {
  if (t <= ks[0].t) return get(ks[0]);
  if (t >= ks[ks.length - 1].t) return get(ks[ks.length - 1]);
  let i = 0; while (i < ks.length - 2 && t > ks[i + 1].t) i++;
  const k0 = ks[i], k1 = ks[i + 1], h = k1.t - k0.t, u = (t - k0.t) / h;
  const d = (j: number) => {
    if (j <= 0 || j >= ks.length - 1) return 0;
    const a = (get(ks[j]) - get(ks[j - 1])) / (ks[j].t - ks[j - 1].t), b = (get(ks[j + 1]) - get(ks[j])) / (ks[j + 1].t - ks[j].t);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const m0 = d(i) * h, m1 = d(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * get(k0) + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * get(k1) + (u3 - u2) * m1;
};
const shotKeys = (t: number) => { const ks = keys(); let a = 0; for (let i = 0; i < ks.length; i++) if (ks[i].cut && ks[i].t <= t) a = i; let b = ks.length; for (let i = a + 1; i < ks.length; i++) { if (ks[i].cut) { b = i; break; } } return ks.slice(a, b); };
export const shotStart = (t: number) => shotKeys(t)[0].t;
// a 4-frame camera jolt: a decaying, deterministic shake (dx, dy in metres of the lens, plus a little roll)
const jolt = (t: number, t0: number, amp: number): [number, number, number] => {
  const u = (t - t0) * FPS; if (u < 0 || u >= 4) return [0, 0, 0];
  const a = amp * (1 - u / 4), s = u % 2 < 1 ? 1 : -1;
  return [a * s * 0.8, -a * (u < 1 ? 1 : -0.6), a * s * 0.03];
};
export const JOLTS: [number, number][] = [[EV.impact, 0.14], [EV.fist[0].hit, 0.05], [EV.fist[1].hit, 0.05]];
export const camAt = (t: number) => {
  const ks = shotKeys(t);
  const gg = (f: (k: Key) => number) => herm(ks, t, f);
  const p: V3 = [gg((k) => k.p[0]), gg((k) => k.p[1]), gg((k) => k.p[2])];
  const l: V3 = [gg((k) => k.l[0]), gg((k) => k.l[1]), gg((k) => k.l[2])];
  let r = gg((k) => k.r ?? 0);
  const n = shotNo(t);
  for (const [t0, amp] of JOLTS) if (shotNo(t0) === n) { const [dx, dy, dr] = jolt(t, t0, amp); p[0] += dx * 0.5; p[1] += dy; l[0] += dx; l[1] += dy * 0.5; r += dr; }
  const dist = Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]);
  return { p, l, f: gg((k) => k.f), r, ap: gg((k) => k.ap ?? 10), fd: gg((k) => k.fd ?? dist), near: ks[0].near ?? 0.05 };
};
