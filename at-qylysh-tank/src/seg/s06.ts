// s06 (1050-1260): dawn in the ravine. Infantry, the man and his horse, riders go up to the front.
// frame  lens                                          what                                                         light
// 1050   low on the terrace (z -4.6, y .76), f 22      the cloud of s05 thins into mist                              dawn from the north on the faces
// 1056.. glides along the bank, four men 14 fr each     tired (1056), bandaged opens eyes (1070), old moves lips (1084), boy looks up hopeful (1100)
//        horses walk between lens and men (1064, 1093)
// 1108   at `quiet`, slow push 29                       forehead to the horse's neck; strokes 1116 1144; breaths 1126 1158; eyes shut 1130-1156
// 1176   behind and below on the ramp, f 44             riders in pairs with ropes climb against the rising sun
// 1196   from over the rim, looking back                faces, sabres out 1200 1206 1211 1217 1222 1228 1234, the friend nods (1211)
// 1244   the same                                       they start; dust; from 1255 only warm gold-grey dust (holds to 1272 for the join)
import { armTo, camera, handheld, seg, track } from '../film/kit';
import { air, CH } from '../film/looks';
import { dustTrail, moreAir } from '../film/air';
import { act, swordHand, swordTip, type FaceKey } from '../people';
import { POSES } from '../people/pose';
import { footing, ground } from '../film/ravine_cast';
import { hash } from '../lib/geo';
import type { Actor, Beam, Beast, Cam, Coat, FrameSpec, Fx, PersonSpec, Prop, SegmentMod, Smoke, V2, V3 } from '../types';

const on = (x: number, z: number): V3 => [x, ground(x, z), z];

// ---------------------------------------------------------------- the men on the bank
const MEN: [number, number, number, 'crouchUp' | 'sitSlope'][] = [   // x, z, v, pose
  [-5.6, 3.55, 0, 'sitSlope'], [-4.55, 4.6, 4, 'sitSlope'], [-3.6, 3.45, 0, 'crouchUp'], [-2.7, 4.55, 1, 'sitSlope'], [-1.75, 3.6, 1, 'crouchUp'], [-0.85, 4.65, 4, 'sitSlope'],
  [0.15, 3.45, 2, 'crouchUp'], [1.1, 4.55, 0, 'sitSlope'], [1.65, 3.5, 3, 'crouchUp'], [2.75, 4.5, 4, 'sitSlope'], [3.6, 3.75, 5, 'crouchUp'], [4.45, 4.75, 1, 'sitSlope'], [5.3, 3.8, 2, 'sitSlope'],
];
function manFace(i: number, F: number) {
  if (i === 4) return act(F, [[1050, 'tired'], [1062, { name: 'tired', m: { lu: -0.35, mp: 0.3, cp: -0.5 } }, 8]], { seed: 4, look: [[1050, [0, -0.3]], [1058, [-0.6, 0.1]]] });
  if (i === 6) return act(F, [[1050, 'shut'], [1073, { name: 'grim', m: { lu: 0.25, bi: 0.4 } }, 8]], { seed: 6, look: [[1050, [0, 0]], [1072, [-0.55, 0.25]]] });
  if (i === 8) {
    const lips = F > 1084 && F < 1100 ? Math.max(0, Math.sin((F - 1084) * 0.85)) : 0;
    const f = act(F, [[1050, 'calm'], [1084, { name: 'calm', m: { bi: 0.45, lu: -0.3 } }, 8]], { seed: 8, look: [[1050, [0, -0.2]], [1090, [-0.45, 0.2]]] });
    f.m = { ...f.m, mo: lips * 0.22, mw: -0.15 * lips };
    return f;
  }
  if (i === 10) return act(F, [[1050, 'tired'], [1097, { name: 'hopeful', m: { bi: 0.55, lu: 0.55, mo: 0.18, wet: 0.5 } }, 8]], { seed: 10, look: [[1050, [0, -0.4]], [1090, [0.3, 0.55]]] });
  return act(F, [[1050, i % 2 ? 'grim' : 'tired']], { seed: 20 + i, look: [[1050, [0.1, -0.1]], [1060 + i * 3, [-0.5, 0.3]]] });
}
function bankMen(F: number, detail: boolean): Actor[] {
  return MEN.map(([x, z, v, pose], i) => {
    const hero = i === 4 || i === 6 || i === 8 || i === 10, p = POSES[pose];
    const b = Math.sin(F * 0.075 + i * 2) * 0.9;
    return {
      id: `man${i}`, pos: on(x, z), s: hero ? 1 : 0.96, contact: true,
      spec: { who: 'infantry', v, view: 'front', outfit: 'coat', pose: { ...p, head: [p.head[0], p.head[1] + b] as V2, turn: hero ? (i === 10 ? 0.2 : -0.1) : 0 }, face: detail && hero ? manFace(i, F) : { name: i % 3 ? 'tired' : 'grim' }, res: detail && hero ? 4 : 2, grime: 0.6 },
    };
  });
}
const mist = (t: number, op = 0.55): Smoke[] => [
  { id: 'mist0', kind: 'mist', pos: on(0, 0.4), size: [20, 0.7, 2.4], n: 34, t, op, col: '#A8A2DC', wind: [0.16, 0, 0] },
  { id: 'mist1', kind: 'mist', pos: on(1, 6.6), size: [20, 1.0, 1.2], n: 20, t, seed: 4, op: op * 0.6, col: '#C4A8D8', wind: [-0.1, 0, 0] },
];

// ---------------------------------------------------------------- 1050-1108: along the bank
const LY = 0.66, LZ = -4.6;
const lensX = (F: number) => track(F, [[1046, -2.3], [1058, -1.76, 'lin'], [1065, -1.5, 'lin'], [1073, 0.12, 'io'], [1079, 0.36, 'lin'], [1086, 1.6, 'io'], [1092, 1.82, 'lin'], [1100, 3.5, 'io'], [1108, 3.75, 'lin']]);
function walkers(F: number): Beast[] {
  const list: [number, number, Coat][] = [[1068, -3.4, 'bay'], [1095, -3.45, 'black']];
  return list.map(([at, z, coat], i) => {
    const d = 1.5 * (F - at) / 30, x = lensX(at) - d;
    return { id: `walk${i}`, clip: 'walk' as const, ph: d / 1.7 + i * 0.37, pos: on(x, z), yaw: -Math.PI / 2, coat, tack: 'saddle' as const, neck: -0.12, ears: 0.3, dim: 0.42 };
  });
}
function bank(F: number): FrameSpec {
  const t = F / 30, x = lensX(F), h = handheld(F, 0.5, 9);
  const cam: Cam = { p: [x + h.p[0], LY + h.p[1], LZ], l: [x + h.l[0], 1.38 + h.l[1], 3.6], f: 22, roll: h.roll * 0.4, fd: 8.2, ap: 14 };
  const a = air(CH.dawn, [x, 1.2, 3.4], 4);
  return {
    set: 'ravine', state: { t, sun: 0.15, ember: 0.6, wind: 0.8 }, cam, ...a,
    pal: { ...a.pal, level: 1.2, hemi: 1.25 },
    actors: bankMen(F, true), beasts: walkers(F),
    ...moreAir({ smoke: mist(t) }, { flurry: [{ id: 'motes', kind: 'mote', n: 260, box: [2.5, 1.5, 4], t, wind: [0.12, 0.02, 0], col: '#FFC8C0', op: 0.6 }] }),
    look: { ...a.look, rays: 0, vig: 0.5 },
  };
}

// ---------------------------------------------------------------- 1108-1176: he and his horse
// the horse stands nearer to the lens than he does, half toward him, its head lowered to his; a halter only, so no saddle and no stirrup
const EYE: V3 = [5.55, 0, 1.0];           // where the horse's eye lies (x, z)
const HYAW = 2.05, HS = 1.2;              // toward screen left (+x) and a little toward the lens
const hq = (x: number, y: number, z: number): V3 => [HPOS[0] + HS * (x * Math.cos(HYAW) + z * Math.sin(HYAW)), HPOS[1] + HS * y, HPOS[2] + HS * (z * Math.cos(HYAW) - x * Math.sin(HYAW))];
const HPOS: V3 = on(EYE[0] - 1.27, EYE[2] + 0.9);
const MAN: V3 = on(EYE[0] + 0.72, EYE[2] + 0.45);
function quiet(F: number): FrameSpec {
  const t = F / 30, h = handheld(F, 0.3, 11);
  const push = seg(F, 1108, 1176, 'lin');
  // at the end the lens looks up a little, so that he sinks under the title
  const lift = 0.2 * seg(F, 1156, 1167);
  const cam: Cam = { p: [EYE[0] + 0.42 + h.p[0], 1.35 + h.p[1], EYE[2] - 5.2 + 0.45 * push], l: [EYE[0] + 0.42 + h.l[0], 1.08 + lift + h.l[1], EYE[2]], f: 32, roll: h.roll * 0.3, fd: 5.35 - 0.45 * push, ap: 9 };
  const a = air(CH.dawn, [EYE[0] + 0.3, 1.1, EYE[2]], 2.6);
  // one breath: nose and hand sink together by a finger and come up again
  const k = Math.sin(Math.PI * seg(F, 1128, 1148, 'lin'));
  const s = 0.94, breathe = Math.sin((F - 1150) * 0.1);
  const sigh = F >= 1156 && F < 1174 ? Math.sin((F - 1156) / 18 * Math.PI) : 0;
  const lean = 1 - 0.55 * seg(F, 1160, 1174);          // he lifts his head when he opens his eyes
  const face = act(F, [[1100, { name: 'tender', m: { lu: -0.35 } }], [1130, 'shut', 9], [1160, { name: 'resolve', m: { wet: 0.35 } }, 10]],
    { seed: 3, breath: 12, look: [[1100, [0.7, -0.15]], [1160, [0.55, 0.05]]] });
  // his hand is at the blaze; the horse is nearer, so its head covers it
  const c0 = hq(0.14, 0.96, 1.5), cheek: V3 = [c0[0] + 0.02, c0[1] - 0.025 * k, c0[2] - 0.08];
  const arm = armTo(MAN, s, cheek, cam.p);
  const p = POSES.horseNeck;
  const pose = {
    ...p, lean: 0.1 * lean, head: [14 * lean, -8 + breathe * 0.8 + sigh * 3] as V2, tilt: 0.2 * lean, turn: 0.6,
    armL: { ...p.armR, shape: 'rest' as const, hand: [-34, 108] as V2, elbow: [-58, 134] as V2 },
    armR: { hand: arm, elbow: [(arm[0] + 40) / 2 + 8, 124] as V2, shape: 'flat' as const, rot: -0.1 },
  };
  const fx: Fx[] = [];
  if (F >= 1140 && F < 1162) {
    const u = (F - 1140) / 22, m = hq(0, 0.66, 1.6);
    fx.push({ kind: 'breath', pos: [m[0] + 0.05, m[1], m[2] - 0.1], u, s: 1.7, seed: 2, dir: [0.6, -0.6, -0.3], col: '#e4dcff' });
    fx.push({ kind: 'breath', pos: [MAN[0] - 0.22, MAN[1] + 1.02, MAN[2] - 0.15], u, s: 1.3, seed: 7, dir: [-0.8, -0.3, -0.3], col: '#f0e4ff' });
  }
  const shut = seg(F, 1130, 1142) * (1 - seg(F, 1158, 1166));
  return {
    set: 'ravine', state: { t, sun: 0.25, ember: 0.7, wind: 0.6 }, cam, ...a,
    pal: { ...a.pal, level: 1.22, hemi: 1.25 },
    beasts: [{ id: 'mount', clip: 'stand', ph: F / 100, pos: HPOS, yaw: HYAW, s: HS, coat: 'hero', tack: 'halter', neck: -0.44 - 0.022 * k, ears: track(F, [[1108, 0.3], [1128, 0.2], [1138, -0.35], [1158, -0.3], [1166, 0.9, 'out']]), blink: 0.6 * shut }],
    actors: [{ id: 'hero', spec: { who: 'rider', v: 0, view: 'q', flip: false, outfit: 'coat', pose, face, res: 5 }, pos: MAN, s, contact: true },
      ...bankMen(F, false).slice(11, 12).map(m => ({ ...m, dim: 0.7 }))],
    fx,
    ...moreAir({ smoke: mist(t, 0.5) }, { flurry: [{ id: 'motes', kind: 'mote', n: 420, box: [2, 1.4, 3], t, wind: [0.1, 0.03, 0], col: '#FFC8B8', op: 0.7 }] }),
    look: { ...a.look, rays: 0, vig: 0.55 },
  };
}

// ---------------------------------------------------------------- 1176-1260: up the ramp
interface Man { v: number; x: number; z: number; coat: Coat; at: number; face: FaceKey[] }
/** where each stands on the rim; `at` = the frame his sabre is out */
const RIM: Man[] = [
  { v: 0, x: 0.66, z: -11.7, coat: 'hero', at: 1200, face: [[1180, 'grim'], [1194, 'resolve', 6]] },
  { v: 1, x: -0.66, z: -11.55, coat: 'bay', at: 1217, face: [[1180, 'grim'], [1206, { name: 'resolve', m: { mc: 0.15, bi: 0.35 } }, 5], [1214, 'resolve', 6]] },
  { v: 3, x: 0.02, z: -9.7, coat: 'grey', at: 1206, face: [[1180, 'calm']] },
  { v: 5, x: -1.18, z: -9.5, coat: 'chestnut', at: 1211, face: [[1180, { name: 'dread', m: { lu: 0.3 } }], [1202, { name: 'calm', m: { mp: 0.9, jy: 4, cb: 0.5 } }, 4], [1207, 'resolve', 6]] },
  { v: 2, x: 1.2, z: -9.3, coat: 'dun', at: 1222, face: [[1180, { name: 'sorrow', m: { cb: 0.8, ml: 0.3 } }], [1214, { name: 'resolve', m: { mp: 1 } }, 6]] },
  { v: 9, x: -0.55, z: -7.6, coat: 'black', at: 1228, face: [[1180, 'grim'], [1220, { name: 'grim', m: { jw: 1 } }, 4], [1225, 'resolve', 5]] },
  { v: 8, x: 0.65, z: -7.4, coat: 'bay', at: 1234, face: [[1180, 'grim'], [1230, 'resolve', 5]] },
];
const GO = 1244;
/** metres ridden after the start */
const gone = (F: number) => { const s = Math.max(0, F - GO) / 30; return 6 * s * s + 1.2 * s; };
function riderSpec(m: Man, F: number, i: number): Partial<PersonSpec> {
  const k = seg(F, m.at - 9, m.at, 'lin'), going = F >= GO;
  const nod = m.v === 1 ? Math.sin(Math.PI * seg(F, 1211, 1222, 'lin')) : 0;
  const look: [number, V2][] = m.v === 0 ? [[1180, [0, 0]], [1209, [0.75, 0]], [1219, [0, 0.05]]] : m.v === 1 ? [[1180, [0, 0]], [1208, [-0.75, 0]], [1221, [0, 0]]] : [[1180, [(hash(i, 3) - 0.5) * 0.3, 0]]];
  return {
    who: 'rider', v: m.v, outfit: 'coat', res: m.z < -10 ? 4 : 3, grime: 0.3,
    seat: { sword: going ? 'forward' : F < m.at - 9 ? 'none' : F < m.at ? 'draw' : 'up', k, ph: going ? gone(F) / 5.5 + i * 0.13 : 0, wind: going ? seg(F, GO, GO + 10) : 0.15, rise: going ? 0.6 * seg(F, GO, GO + 12) : 0, lean: nod * 0.16 },
    face: act(F, m.face, { seed: 30 + i, look, alive: 0.7 }),
  };
}
function rimRider(m: Man, F: number, i: number): Beast {
  // they come up the last steps and halt, then at GO they are away
  const come = 1.1 * (1 - seg(F, 1196, GO, 'lin')), d = gone(F);
  const z = m.z + come - d;
  const walking = F < GO, going = F >= GO;
  const clip = going ? 'gallop' as const : walking ? 'walk' as const : 'stand' as const, ph = going ? d / 5.5 + i * 0.13 : walking ? come / -1.7 + i * 0.3 : F / 90 + i * 0.31;
  return {
    id: `r${i}`, coat: m.coat, tack: 'saddle', yaw: Math.PI, ...footing(m.x, z, Math.PI, clip, ph), clip,
    ph, neck: going ? 0 : -0.22 + 0.06 * Math.sin(F * 0.08 + i * 2), ears: 0.8, lod: i > 4 ? 1 : 0,
    rider: { spec: riderSpec(m, F, i), view: 'auto', s: 1.1 },
  };
}
/** the glint of a fresh sabre: a short streak of light that runs up the blade (card units of the rider to the world) */
function glint(b: Beast, F: number, at: number, cam: Cam): Beam[] {
  const u = (F - at) / 8;
  if (u < 0 || u >= 1) return [];
  const spec = { ...b.rider!.spec, view: 'front' as const }, h = swordHand(spec), tip = swordTip(spec), s = (b.rider!.s ?? 1.1) / 200;
  const yaw = Math.atan2(cam.p[0] - b.pos[0], cam.p[2] - b.pos[2]);
  const world = (c: V2): V3 => [b.pos[0] + Math.cos(yaw) * c[0] * s + Math.sin(yaw) * 0.3, b.pos[1] + 1.43 + (c[1] - 92) * s, b.pos[2] - Math.sin(yaw) * c[0] * s + Math.cos(yaw) * 0.3];
  const a = world(h), z = world(tip), d: V3 = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], len = Math.hypot(...d) || 1, k = 0.15 + 0.75 * u;
  return [{ id: `gl${at}`, p: [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k], dir: [d[0] / len, d[1] / len, d[2] / len], len: 0.22, r0: 0.022, r1: 0.006, col: '#FFF6E0', i: 2.4 * Math.sin(Math.PI * (u * 0.8 + 0.1)) }];
}
/** a hemp rope between the saddles of a pair */
function rope(id: string, a: Beast, b: Beast): Prop {
  const side = Math.sign(b.pos[0] - a.pos[0]) * 0.24;
  const from: V3 = [a.pos[0] + side, a.pos[1] + 1.36, a.pos[2]], to: V3 = [b.pos[0] - side, b.pos[1] + 1.36, b.pos[2]];
  return { id, item: 'rope', pos: from, state: { x: to[0] - from[0], y: to[1] - from[1], z: to[2] - from[2], sag: 0.22 } };
}

// seen from behind and below on the ramp, the sun coming over the edge
function climb(F: number): FrameSpec {
  const t = F / 30, h = handheld(F, 0.7, 13), u = seg(F, 1176, 1196, 'lin');
  const cam: Cam = { p: [0.25 + h.p[0], 3.5 + 0.35 * u + h.p[1], -1.2 - 0.5 * u], l: [h.l[0], 4.1 + 0.2 * u + h.l[1], -11], f: 44, roll: h.roll, fd: 5.5, ap: 7 };
  const list: [number, number, number, Coat][] = [[0, 0.72, -5.6, 'hero'], [1, -0.72, -5.5, 'bay'], [3, 0.8, -7.9, 'grey'], [5, -0.7, -8.05, 'chestnut']];
  const beasts: Beast[] = list.map(([v, x, z0, coat], i) => {
    const d = 1.45 * (F - 1176) / 30, z = z0 - d;
    return { id: `up${i}`, clip: 'walk', ph: d / 1.7 + i * 0.29, ...footing(x, z, Math.PI, 'walk', d / 1.7 + i * 0.29), yaw: Math.PI, coat, tack: 'saddle', neck: -0.2, ears: 0.6,
      rider: { spec: { who: 'rider', v, outfit: 'coat', res: 3, seat: { sword: 'none', ph: d / 1.7, wind: 0.2, lean: 0.14 }, face: { name: 'grim' } }, view: 'auto', s: 1.1 } };
  });
  const a = air(CH.dawn, [0, 2.5, -7], 6);
  return {
    set: 'ravine', state: { t, sun: 0.6 + 0.4 * u, ember: 0, wind: 1.2 }, cam, ...a,
    pal: { ...a.pal, level: 1.05 },
    beasts, props: [rope('rope0', beasts[0], beasts[1]), rope('rope1', beasts[2], beasts[3])],
    ...moreAir({ smoke: [{ id: 'rimdust', kind: 'wall', pos: on(0, -12.5), size: [11, 1.3, 1.5], n: 24, puff: 0.9, t, op: 0.5, col: '#FFB090', wind: [0.4, 0, 0] }] },
      { flurry: [{ id: 'motes', kind: 'mote', n: 500, box: [2.5, 2, 4], t, wind: [0.15, 0.1, 0], col: '#FFC890', op: 0.85 }] }),
    look: { ...a.look, sun: [cam.p[0] + 2.4, cam.p[1] + 1.5, cam.p[2] - 20], rays: 0.8, flare: 0.5, dirt: 0.25, ca: 0.8, vig: 0.5 },
  };
}

// from over the edge, looking back at them: the low sun is on their faces
function rim(F: number): FrameSpec {
  const t = F / 30, h = handheld(F, F >= GO ? 1.6 : 0.4, 17);
  const cam: Cam = camera(F, [
    { at: 1196, p: [0.1, 9.2, -18.1], l: [0, 6.22, -10.6], f: 40, fd: 6.6, ap: 6 },
    { at: 1244, p: [0.0, 9.1, -18.0], l: [0, 6.0, -10.4], f: 40, fd: 6.2, ap: 6, ease: 'lin' },
    { at: 1260, p: [0.0, 8.0, -18.0], l: [0, 5.6, -10.4], f: 42, fd: 4.5, ap: 8, ease: 'in' },
  ]);
  cam.p = [cam.p[0] + h.p[0], cam.p[1] + h.p[1], cam.p[2] + h.p[2]]; cam.l = [cam.l[0] + h.l[0], cam.l[1] + h.l[1], cam.l[2]]; cam.roll = h.roll * 0.5;
  const beasts = RIM.map((m, i) => rimRider(m, F, i));
  const dust = seg(F, GO, 1256, 'lin');
  const smoke: Smoke[] = [
    { id: 'behind', kind: 'mist', pos: [0, 1.2, -1], size: [18, 2.2, 3], n: 26, t, op: 0.6, col: '#9C92D0', wind: [0.14, 0, 0] },
    { id: 'dawnband', kind: 'wall', pos: [0, 3.3, 9.5], size: [26, 1.0, 1], n: 34, puff: 0.9, t, seed: 11, op: 0.85, col: '#C8504A', wind: [0.1, 0, 0] },
    { id: 'dawnhigh', kind: 'wall', pos: [0, 4.4, 10], size: [26, 0.9, 1], n: 24, puff: 0.8, t, seed: 12, op: 0.6, col: '#E88A5A', wind: [0.08, 0, 0] },
    ...(F >= GO ? [
      ...[0, 1, 2, 5].map(i => dustTrail(`d${i}`, { from: on(RIM[i].x, RIM[i].z), yaw: Math.PI, speed: 4, ph0: 0 }, (F - GO) / 30, { width: 0.8, op: 0.55, col: '#EAD6AE', puff: 0.7, n: 40 })),
      { id: 'front', kind: 'burst' as const, pos: [0, 3.6, -13.6] as V3, size: [3.2, 3.6, 1.4] as V3, n: 110, puff: 0.62, t: (F - GO) / 30 * 1.6, op: 0.6, col: '#EBD7B0', seed: 8,
        glow: [{ p: [0.4, 5.2, -13.4] as V3, r: 3, col: '#FFD890', i: 2.2 * seg(F, GO, GO + 10) }] },
    ] : []),
  ];
  const a = air(CH.dawn, [0, 4.4, -10], 5);
  return {
    set: 'ravine', state: { t, sun: 1, ember: 0, wind: 1.6 }, cam, ...a,
    pal: { ...a.pal, level: 1.25, hemi: 1.3 },
    lights: { sun: { ...a.lights.sun, col: '#FFC49A', i: 3.4 } },
    beasts, props: [rope('rope0', beasts[0], beasts[1]), rope('rope1', beasts[2], beasts[3])],
    beams: beasts.flatMap((b, i) => glint(b, F, RIM[i].at, cam)),
    // the first red gold of the day low behind them: it edges their hats and blades
    extra: [{ id: 'dawnback', pos: [0.5, 7.6, -6.5], col: '#FF9446', i: 14, rim: 2.6 }],
    ...moreAir({ smoke }, { flurry: [{ id: 'motes', kind: 'mote', n: 500, box: [2.5, 2, 4], t, wind: [0.2, 0.05, -0.4 - 3 * dust], col: '#FFD0A0', op: 0.8 }] }),
    look: { ...a.look, rays: 0, vig: 0.45, tint: ['#CBB38C', track(F, [[1247, 0], [1255, 0.96, 'in']])], shake: F >= GO ? [3 * Math.sin(F * 2.6), 4 * Math.sin(F * 3.9), 0] : [0, 0, 0] },
  };
}

/** the cloud of s05 thins away (u 0.5 = whole, the same sheet as s05's last frame) */
const s06: SegmentMod = {
  id: 's06', from: 1050, to: 1260,
  frame: F => {
    const spec = F < 1108 ? bank(F) : F < 1176 ? quiet(F) : F < 1196 ? climb(F) : rim(F);
    if (F < 1068) spec.clouds = { u: 0.5 + 0.5 * seg(F, 1050, 1062, 'lin'), dir: 1, a: 'dusk', b: 'dawn' };
    return spec;
  },
};
export default s06;
