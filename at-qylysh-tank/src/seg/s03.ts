// s03 (270-540) «АТ»: Aqmola, winter 1941. A mother ties the white scarf, the horse, the square of 4322, only 321 stay in the light.
// frame  lens                              focus       what                                                          light
// 270    0.9 m, at the knot (cloth of s02)  knot        her fists tie the scarf at his throat                         window + low sun
// 276-285 1.8 m, on him                    his face    eyes down to her, swallow, breath; her head low left
// 290-294 two-shot from the left           faces       mother (weeps, smiles, lips pressed) and son; she pats 296    warm sun from the right
// 296-308 back and aside                   horse       the two small, horse in the shafts, both letters АТ whole
// 308-328 glide in, rising, turning round  faces       304-310 she smooths the scarf; 312 eyes meet; 316 her lip; 320 his small smile, swallow
// 334    past the gate post (wipe)         post        the post fills the lens
// 340-354 q view of the ready horse        rider       he settles into the saddle, resolve, eyes go aside at 347
// 354-408 crane up and back to (7,12,15)   ranks       1300 cards: men and horses to the haze (4322)
// 390-462 gliding on over the heads         ranks       horses toss, breath over the rows, one man looks up
// 444-461 still gliding                    lit ones    out 0 -> 1: one in 13.46 stays in the warm light (321)
// 470-508 down to 6 m before the nearest   their faces shafts over them, the others dark with a warm rim
// 516-540 0.25 m flake turns, becomes petal flake      the orchard of s04 comes up behind
import { alive, armTo, camera, handheld, join, seg, track, type CamKey } from '../film/kit';
import { CH, mixCh, mixCol, sunAt } from '../film/looks';
import { turning } from '../film/home_cast';
import { act } from '../people';
import { POSES } from '../people/pose';
import { ranks } from '../lib/town/ranks';
import { clamp, hash } from '../lib/geo';
import type { Actor, Beam, Beast, Cam, CrowdMan, FrameSpec, Fx, Pose, SegmentMod, V3 } from '../types';
import s02 from './s02';
import s04 from './s04';

const SON: V3 = [-1.2, 0, -1.2], MUM: V3 = [-1.96, 0, -1.2];
const SHAFT: V3 = [2.4, 0, -4.2], READY: V3 = [10.5, 0, -1.5], READY_YAW = -1.2;

// ---------------------------------------------------------------- the ranks
const BASE = ranks(1300, 1);
/** the nearest lit ones in the frame of the late lens: they get a shaft each, and nobody stands in front of their faces */
const NEAR = (() => {
  const eye: V3 = [11.5, 8.5, 9.5], f = [0.64, -0.77];
  return BASE.filter(m => m.lit === 1 && m.cell[0] !== 'h').map(m => {
    const dx = m.pos[0] - eye[0], dz = m.pos[2] - eye[2], along = dx * f[0] + dz * f[1], side = dx * 0.77 + dz * 0.64;
    return { m, along, side };
  }).filter(q => q.along > 11 && q.along < 36 && Math.abs(q.side) < q.along * 0.27).sort((a, b) => a.along - b.along).filter((q, i, l) => l.slice(0, i).every(o => Math.hypot(o.m.pos[0] - q.m.pos[0], o.m.pos[2] - q.m.pos[2]) > 2.6)).slice(0, 9).map(q => q.m);
})();
/** five of the lit ones, painted whole: they lift their faces to the light one after another */
const FIVE = NEAR.slice(0, 5);
const WHO = [
  { who: 'civil', v: 6, face: 'proud', at: 466 }, { who: 'rider', v: 2, face: 'wonder', at: 474 }, { who: 'rider', v: 3, face: 'shut', at: 482 },
  { who: 'rider', v: 5, face: 'hopeful', at: 489 }, { who: 'rider', v: 9, face: 'proud', at: 496 },
] as const;
function lifted(F: number): Actor[] {
  if (F < 350) return [];
  return FIVE.map((m, i) => {
    const w = WHO[i], up = seg(F, w.at - 4, w.at + 4), hp = alive(POSES.stand, F, 30 + i);
    const face = act(F, [[350, { name: 'calm', m: { lu: -0.45 } }], [w.at, w.face, 8]], { seed: 30 + i, look: [[350, [0, -0.7]], [w.at, [0.15, 0.45]]] });
    return { id: 'lit' + i, spec: { who: w.who, v: w.v, view: 'front' as const, pose: { ...hp, head: [hp.head[0], hp.head[1] - 13 + 17 * up] as [number, number] }, face, res: 3.5 }, pos: m.pos, s: m.s ?? 1 };
  });
}
/** in the first rows: a few horses that are alive, and one man who looks up at us */
const ahead1 = (m: CrowdMan) => ({ m, along: (m.pos[0] - 11.5) * 0.64 - (m.pos[2] - 9.5) * 0.77, side: (m.pos[0] - 11.5) * 0.77 + (m.pos[2] - 9.5) * 0.64 });
const HORSES = BASE.map(ahead1).filter(q => q.m.cell[0] === 'h' && q.along > 12 && q.along < 26 && Math.abs(q.side) < q.along * 0.24).filter((_, i) => i % 4 === 1).slice(0, 7).map(q => q.m);
const UP = BASE.map(ahead1).filter(q => q.m.cell[0] !== 'h' && q.m.lit !== 1 && q.along > 15 && q.along < 21 && Math.abs(q.side) < 1.6)[0]?.m;
const OUT = new Set<CrowdMan>([...HORSES, ...(UP ? [UP] : [])]);
function ranksAlive(F: number, t: number): { beasts: Beast[]; actors: Actor[]; fx: Fx[] } {
  const beasts: Beast[] = [], actors: Actor[] = [], fx: Fx[] = [];
  if (F < 350) return { beasts, actors, fx };
  const coats = ['bay', 'black', 'chestnut', 'grey', 'dun'] as const;
  HORSES.forEach((m, i) => {
    const u = (F - 396 - i * 9) / 18, toss = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
    beasts.push({ id: 'rk' + i, clip: 'stand', ph: t / 3 + i * 0.37, pos: m.pos, yaw: Math.atan2(-0.64, 0.77) + (hash(i, 9) - 0.5) * 0.5, coat: coats.find(c => m.cell.endsWith(c)) ?? 'bay', tack: 'saddle', lod: 1, neck: 0.05 + 0.6 * toss, ears: toss,
      dim: 1 - 0.55 * seg(F, 446, 460) });
  });
  if (UP) {
    const k = seg(F, 412, 424), hp = alive(POSES.stand, F, 55);
    actors.push({ id: 'up', spec: { who: 'rider', v: 7, view: 'front', pose: { ...hp, head: [hp.head[0], hp.head[1] + 9 * k] }, face: act(F, [[350, 'calm'], [420, 'hopeful', 8]], { seed: 55, look: [[350, [0, 0]], [416, [-0.1, 0.8]]] }), res: 3 }, pos: UP.pos, s: 1.04, dim: 1 - 0.6 * seg(F, 446, 460) });
  }
  // breath of men and horses over the rows
  for (let i = 0; i < 34; i++) {
    const u = ((F + hash(i, 71) * 44) % 44) / 20;
    if (u < 1) fx.push({ kind: 'breath', pos: [15 + hash(i, 72) * 22, 1.85 + 0.35 * u, 3 - hash(i, 73) * 24], u, s: 1.9, seed: i + 40, dir: [-0.5, 0.6, 0.5], col: '#FFF0E0' });
  }
  return { beasts, actors, fx };
}
/** the drift ends a few metres before the nearest of them */
const DRIFT: V3 = [NEAR[0].pos[0] - 0.64 * 5.4 + 0.35, 3.3, NEAR[0].pos[2] + 0.77 * 5.4 + 0.28];
/** nobody stands right in front of a lit face */
const CLEAR = new Set(BASE.filter(m => m.lit !== 1 && NEAR.some(q => { const dx = q.pos[0] - m.pos[0], dz = q.pos[2] - m.pos[2], along = dx * 0.64 - dz * 0.77, side = dx * 0.77 + dz * 0.64; return along > 0 && along < 2 && Math.abs(side) < 0.45; })));

// ---------------------------------------------------------------- the lens
const KEYS: CamKey[] = [
  { at: 270, p: [-1.3, 0.94, -0.25], l: [-1.27, 0.88, -1.2], f: 36, fd: 0.96, ap: 9 },
  { at: 276, p: [-1.33, 1.14, 0.55], l: [-1.33, 1.05, -1.2], f: 45, fd: 1.76, ap: 10, ease: 'out' },
  { at: 285, p: [-1.36, 1.16, 0.62], l: [-1.36, 1.06, -1.2], f: 45, fd: 1.82, ap: 10, ease: 'lin' },
  { at: 289, p: [-2.35, 1.34, 1.85], l: [-1.58, 1.14, -1.2], f: 41, fd: 3.1, ap: 9, ease: 'io' },
  { at: 290, p: [-2.36, 1.34, 1.87], l: [-1.57, 1.14, -1.2], f: 41, fd: 3.12, ap: 9, ease: 'lin' },
  // back and aside: the two small, the horse and both letters whole behind them
  { at: 294, p: [-2.6, 1.75, 4.2], l: [-0.55, 1.2, -5], f: 50, fd: 5.6, ap: 7, ease: 'io' },
  { at: 308, p: [-2.6, 1.74, 4.05], l: [-0.52, 1.2, -5], f: 49.5, fd: 5.4, ap: 7, ease: 'lin' },
  // glide in, rising and turning round them until the two faces fill the picture and the letters are huge and soft behind
  { at: 324, p: [-3.05, 1.72, 2.5], l: [-1.53, 1.15, -1.2], f: 41, fd: 4.05, ap: 12, ease: 'io' },
  { at: 328, p: [-3.04, 1.73, 2.43], l: [-1.53, 1.15, -1.2], f: 40.5, fd: 3.98, ap: 12, ease: 'lin' },
  // past the gate post
  { at: 334, p: [6.14, 1.62, 3.82], l: [7.6, 1.5, 0.6], f: 50, fd: 3.0, ap: 10, ease: 'in' },
  { at: 340, p: [7.95, 1.75, 2.35], l: [10.12, 1.62, -1.45], f: 43, fd: 4.4, ap: 9, ease: 'out' },
  { at: 354, p: [8.12, 1.82, 2.2], l: [10.14, 1.68, -1.45], f: 41.5, fd: 4.3, ap: 9, ease: 'lin' },
  { at: 374, p: [8.6, 5.2, 7.2], l: [19, 1.0, -6], f: 54, fd: 14, ap: 8, ease: 'io' },
  { at: 408, p: [7.6, 11.6, 15.0], l: [34, 0, -13], f: 60, fd: 30, ap: 6, ease: 'io' },
  { at: 440, p: [7.6, 11.6, 15.0], l: [34, 0, -13], f: 60, fd: 30, ap: 6, ease: 'lin' },
  { at: 470, p: [10.4, 8.6, 10.6], l: [31, 0.3, -13], f: 54, fd: 22, ap: 7, ease: 'io' },
  { at: 508, p: DRIFT, l: [DRIFT[0] + 6.4, 0.9, DRIFT[2] - 7.7], f: 48, fd: 8, ap: 8, ease: 'io' },
  { at: 540, p: [DRIFT[0] + 0.7, DRIFT[1] - 0.15, DRIFT[2] - 0.85], l: [DRIFT[0] + 7.1, 0.9, DRIFT[2] - 8.5], f: 47, fd: 7, ap: 9, ease: 'lin' },
];
/** after the rise it glides on over the heads at 1.5 m/s, sinking, with a little side drift, until the way down takes over */
function glide(F: number): V3 {
  const d = (F < 390 ? 0 : F < 410 ? (F - 390) ** 2 / 40 : F - 400) * 1.5 / 30 * (1 - seg(F, 462, 508)), side = d * 0.25;
  return [0.64 * d + 0.77 * side, -0.75 * d, -0.77 * d + 0.64 * side];
}
function lens(F: number): Cam {
  const c = camera(F, KEYS), g = glide(F), h = handheld(F, F < 286 ? 0.25 : F > 354 ? 0.8 : 0.7, 3);
  c.p = [c.p[0] + g[0] + h.p[0], c.p[1] + g[1] + h.p[1], c.p[2] + g[2] + h.p[2]];
  c.l = [c.l[0] + g[0] + h.l[0] * 0.5, c.l[1] + h.l[1] * 0.5, c.l[2] + g[2]];
  c.roll = h.roll * 0.6;
  // the focus comes back to the flake
  const near = seg(F, 516, 532);
  if (near > 0) { c.fd = (c.fd ?? 8) + (0.26 - (c.fd ?? 8)) * near; c.ap = (c.ap ?? 8) + (12 - (c.ap ?? 8)) * near; }
  return c;
}

// ---------------------------------------------------------------- mother and son
function home(F: number, cam: Cam): { actors: Actor[]; fx: Fx[] } {
  const out: Actor[] = [], fx: Fx[] = [];
  const two = seg(F, 285, 290);
  // the first quiet face: his eyes go down to her, he swallows, draws the cold air, the brows lift a little in the middle
  const sonFace = act(F, [[270, { name: 'calm', m: { bi: 0.2 } }], [274, { name: 'tender', m: { bi: 0.45, lu: -0.2 } }, 5], [280, { name: 'tender', m: { bi: 0.55, cb: 0.6, mp: 0.55, jy: 3.5 } }, 3], [283, { name: 'tender', m: { bi: 0.55, nf: 0.8, mp: 0.1 } }, 4],
    [291, 'tender', 6], [312, { name: 'calm', m: { bi: 0.35, lu: 0.1 } }, 4], [320, { name: 'calm', m: { bi: 0.45, mc: 0.45, ch: 0, ll: 0 } }, 4], [324, { name: 'calm', m: { bi: 0.5, mc: 0.1, cb: 0.65, mp: 0.55, jy: 3.5 } }, 3], [328, { name: 'calm', m: { bi: 0.45, mc: 0.25 } }, 3]],
    { seed: 5, breath: 22, look: [[270, [0, 0]], [273, [-0.65, -0.65]], [289, [-0.55, -0.45]], [312, [-0.75, 0]]] });
  const mumFace = act(F, [[270, 'weep'], [291, { name: 'weep', m: { mp: 0.85, cb: 0.75, wet: 1 } }, 5], [303, 'tender', 6], [316, { name: 'tender', m: { bi: 0.75, bo: -0.15, cb: 0.55, ml: 0.3, mc: -0.15, wet: 0.95 } }, 4]],
    { seed: 8, tremble: 0.35 + 0.35 * seg(F, 315, 318), look: [[270, [0.55, 0.3]], [303, [0.5, -0.2]], [312, [0.65, 0.4]]] });
  // each blinks in his own time
  if (F >= 308 && F < 310) sonFace.m.lu = -1;
  if (F >= 321 && F < 323) mumFace.m.lu = -1;
  // he faces the lens while her hands work, then turns to her
  const hp = alive(POSES.stand, F, 2);
  if (two < 1) out.push({ id: 'sonF', spec: { who: 'civil', v: 0, view: 'front', scarf: 1, pose: hp, face: sonFace, res: 6 }, pos: SON, s: 1, opacity: 1 - two });
  if (two > 0) out.push({ id: 'son', spec: { who: 'civil', v: 0, view: 'side', flip: true, scarf: 1, pose: hp, face: sonFace, res: 5 }, pos: SON, s: 1, opacity: two });
  const P = POSES, mix = (a: Pose, b: Pose, k: number): Pose => ({ ...a, head: [a.head[0] + (b.head[0] - a.head[0]) * k, a.head[1] + (b.head[1] - a.head[1]) * k], tilt: a.tilt + (b.tilt - a.tilt) * k,
    armL: { ...b.armL, elbow: k < 0.5 ? a.armL.elbow : b.armL.elbow, hand: [a.armL.hand[0] + (b.armL.hand[0] - a.armL.hand[0]) * k, a.armL.hand[1] + (b.armL.hand[1] - a.armL.hand[1]) * k] },
    armR: { ...b.armR, elbow: k < 0.5 ? a.armR.elbow : b.armR.elbow, hand: [a.armR.hand[0] + (b.armR.hand[0] - a.armR.hand[0]) * k, a.armR.hand[1] + (b.armR.hand[1] - a.armR.hand[1]) * k] } });
  // her fists sit on the two ends of the knot, wherever the lens is, and draw it tight
  const pull = Math.max(0, Math.sin((F - 270) * 0.55)) * 0.012;
  const end = (dx: number, dy: number) => armTo(MUM, 0.93, [SON[0] - 0.055 + dx, 0.875 + dy, SON[2] + 0.06], cam.p);
  const tie: Pose = { ...P.tieScarf, armL: { hand: end(-0.085 - pull, -0.005), elbow: end(-0.34, -0.2), shape: 'grip', front: true, rot: 0.2 }, armR: { hand: end(0.075 + pull, 0.01), elbow: end(-0.2, -0.24), shape: 'grip', front: true, rot: -0.2 } };
  // tie, a pat on the chest, then she smooths the scarf down once and lets go: the hand stays in the air
  const smooth1 = seg(F, 304, 310), sc = (dy: number) => armTo(MUM, 0.93, [SON[0] - 0.17, 0.9 + dy, SON[2] + 0.06], cam.p);
  const smoothing: Pose = { ...P.pat, armL: { hand: sc(-0.19 * smooth1), shape: 'flat', front: true, rot: 0.3 } };
  let pose = tie;
  if (F >= 292) pose = mix(tie, P.pat, seg(F, 292, 296));
  if (F >= 300) pose = mix(P.pat, smoothing, seg(F, 300, 304));
  if (F >= 304) pose = smoothing;
  if (F >= 311) pose = mix(smoothing, P.letGo, seg(F, 311, 318));
  out.push({ id: 'mother', spec: { who: 'civil', v: 1, view: 'side', pose: alive(pose, F, 4), face: mumFace, res: 5 }, pos: MUM, s: 0.93, front: 0.45 - 0.33 * seg(F, 291, 296) });
  for (const [a, x, y] of [[281, SON[0] - 0.02, 1.02], [303, SON[0] - 0.22, 1.08], [318, SON[0] - 0.22, 1.08], [286, MUM[0] + 0.3, 1.0], [309, MUM[0] + 0.22, 1.02], [323, MUM[0] + 0.22, 1.02]] as const) { const u = (F - a) / 14; if (u > 0 && u < 1) fx.push({ kind: 'breath', pos: [x - u * 0.08, y - u * 0.05, -1.05], u, s: 0.65, seed: a, dir: [-0.6, -0.5, 0.6], col: '#FFEBD8' }); }
  return { actors: out, fx };
}

// ---------------------------------------------------------------- the two horses
function horses(F: number, t: number): { beasts: Beast[]; fx: Fx[] } {
  const beasts: Beast[] = [], fx: Fx[] = [];
  if (F < 335) {
    beasts.push({ id: 'shaft', clip: 'stand', ph: t / 3.1, pos: SHAFT, yaw: -Math.PI / 2, coat: 'hero', tack: 'halter', neck: 0.12 + 0.05 * Math.sin(t * 1.3) + (F >= 316 && F < 330 ? 0.55 * Math.sin((F - 316) / 14 * Math.PI) : 0), look: 0.35 * seg(F, 298, 312) - 0.1,
      ears: track(F, [[270, 0.5], [296, -0.2], [303, 0.9]]), blink: F >= 316 && F < 319 ? 1 : 0 });
    for (let i = 0; i < 4; i++) { const u = ((F - 270 + i * 13) % 52) / 16; if (u < 1) fx.push({ kind: 'breath', pos: [SHAFT[0] - 1.38 - u * 0.25, 1.3 - u * 0.08, SHAFT[2] + 0.04], u, s: 1.3, seed: i, dir: [-1, -0.3, 0.2], col: '#FFEBD8' }); }
  }
  if (F >= 320 && F < 446) {
    const settle = 1 - seg(F, 333, 346), bounce = Math.sin(seg(F, 343, 353) * Math.PI) * -0.07;
    // back to his mother (behind the lens, on the left), a smile he cannot hold, a swallow, then ahead
    const face = act(F, [[270, { name: 'calm', m: { bi: 0.45 } }], [342, { name: 'calm', m: { bi: 0.6, mc: 0.55, ch: 0.4, ll: 0.2, wet: 0.6 } }, 5], [351, { name: 'calm', m: { bi: 0.6, mc: -0.05, mp: 0.4, wet: 0.7 } }, 5],
      [354, { name: 'calm', m: { bi: 0.45, cb: 0.65, mp: 0.6, jy: 3.5, wet: 0.6 } }, 3], [359, { name: 'calm', m: { bi: 0.3 } }, 5]], { seed: 6, alive: 0.5, look: [[320, [-0.8, -0.12]], [356, [0.05, 0]]] });
    beasts.push({ id: 'ready', clip: 'stand', ph: t / 3.4 + 0.4, pos: READY, yaw: READY_YAW, coat: 'hero', tack: 'saddle', neck: 0.18 - 0.14 * settle, ears: 0.9 - 0.4 * settle, look: 0.12,
      rider: { spec: { who: 'rider', v: 0, seat: { sword: 'none', arm: 'reins', rise: settle * 0.75, lean: 0.14 * settle, wind: 0.12, ph: t * 0.4 }, face, res: 4.5 }, view: 'q', s: 1.1, up: bounce } });
    for (let i = 0; i < 2; i++) { const v = ((F - 330 + i * 15) % 30) / 13; if (v >= 0 && v < 1) fx.push({ kind: 'breath', pos: [READY[0] - 0.42 - v * 0.2, 2.1 - v * 0.05, READY[2] + 0.5], u: v, s: 0.9, seed: i + 17, dir: [-1, -0.25, 0.3], col: '#FFEBD8' }); }
    for (let i = 0; i < 2; i++) { const u = ((F - 270 + i * 21) % 46) / 15; if (u < 1) fx.push({ kind: 'breath', pos: [READY[0] - 1.3 - u * 0.2, 1.33, READY[2] + 0.5 + u * 0.08], u, s: 1.2, seed: i + 7, dir: [-1, -0.3, 0.3], col: '#FFEBD8' }); }
  }
  return { beasts, fx };
}

// ---------------------------------------------------------------- the square
function square(F: number): CrowdMan[] {
  const dark = seg(F, 444, 458), clear = F > 484;
  return BASE.filter(m => !FIVE.includes(m) && !OUT.has(m) && !(clear && CLEAR.has(m))).map((m, i) => {
    const stays = m.lit === 1;
    // the light goes from man to man, not all at once
    const k = stays ? 0 : clamp((dark * 1.5 - hash(i, 41) * 0.5));
    const bob = Math.sin(F * 0.07 + hash(i, 3) * 6.3) * 0.006;
    return { ...m, pos: [m.pos[0], bob > 0 ? bob : 0, m.pos[2]] as V3, lit: 1 - 0.91 * k, dim: stays ? 1 + 0.25 * dark : 1 };
  });
}
function shafts(F: number): Beam[] {
  const k = seg(F, 446, 468);
  if (k <= 0) return [];
  return NEAR.map((m, i) => ({ id: 'shaft' + i, p: [m.pos[0] - 0.9, 8.5, m.pos[2] - 0.1] as V3, dir: [0.105, -1, 0.012] as V3, len: 8.5, r0: 0.16, r1: 0.8, col: '#FFD490', i: 0.75 * clamp(k * 1.6 - i * 0.06), t: F / 30 }));
}

function frame(F: number): FrameSpec {
  const t = F / 30, cam = lens(F), out = seg(F, 444, 461);
  const ch = mixCh(CH.winter, CH.winterOut, out * 0.62);
  const sun = sunAt(ch, F < 300 ? [-1.6, 0.8, -1.2] : F < 334 ? [0.5, 0.8, -3.5] : F < 374 ? [10.5, 1, -1.5] : [26, 0, -8], F < 300 ? 5 : F < 334 ? 10 : F < 374 ? 8 : 26);
  // the sky goes out; a low warm sun stays on the men: a warm rim on those in the dark
  if (out > 0) { sun.col = mixCol(sun.col, '#FFAE62', out); sun.i = sun.i * (1 - out) + 2.3 * out; sun.rim = 1.3 + 2.4 * out; }
  const wide = seg(F, 352, 384);
  const pal = { ...ch.pal, fogNear: 16 + (34 - 16) * wide - 4 * out, fogFar: 170 + (270 - 170) * wide - 40 * out };
  const h = horses(F, t), m = F < 334 ? home(F, cam) : { actors: [] as Actor[], fx: [] as Fx[] };
  const snow = 1 - seg(F, 526, 538), live = ranksAlive(F, t);
  // while his face is near, no flake crosses it: the snow round the lens gives way to snow that stays behind him
  const clean = seg(F, 333, 337) * (1 - seg(F, 359, 363));
  const spec: FrameSpec = {
    set: 'aqmola', state: { t, out }, cam, pal,
    lights: { sun },
    actors: [...m.actors, ...lifted(F), ...live.actors],
    beasts: [...h.beasts, ...live.beasts], fx: [...h.fx, ...m.fx, ...live.fx],
    crowd: F >= 350 ? square(F) : undefined,
    beams: shafts(F),
    signs: F < 335 ? [{ id: 'AT', txt: 'АТ', pos: [1.35, 1.1, -9.5], h: 3.5, col: '#FFF0D0', glow: 0.25, op: seg(F, 287, 293) }] : [],
    flurry: [
      // close and slow to the lens, and far
      { id: 'snow', kind: 'snow', n: 420 * snow, box: [1.8, 2, 1.8], t: t * 0.6, wind: [0.12, 0, 0.05], size: 0.8, op: 1 - clean },
      { id: 'snowF', kind: 'snow', n: 1100 * snow, box: [9, 6, 9], t: t * 0.8, wind: [0.3, 0, 0.1], size: 1.5, op: 1 - clean },
      ...(clean > 0 ? [{ id: 'snowB', kind: 'snow' as const, n: 500, at: [11.6, 2.2, -4.2] as V3, box: [3, 2.4, 2.2] as V3, t: t * 0.6, wind: [0.15, 0, 0.05] as V3, size: 1, op: clean }] : []),
      ...turning(F, cam),
    ],
    look: { ...ch.look, grade: ch.grade, vig: (ch.look.vig ?? 0.36) + 0.06 },
  };
  // the cloth that swept over the lens in s02 thins out into the scarf she ties
  Object.assign(spec, join(s02, F, { from: 270, to: 279 }));
  // out of the drifting flake the orchard of s04 comes up
  const k = seg(F, 524, 540);
  if (k > 0) spec.under = { spec: { ...s04.frame(F), under: undefined }, k };
  return spec;
}

const s03: SegmentMod = { id: 's03', from: 270, to: 540, frame };
export default s03;
