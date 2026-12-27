// s04 (540-810) «ҚЫЛЫШ»: a small station in an orchard in bloom. The last rifle goes to the man before him, he gets a sabre; the weapons of the echelon.
// frame  lens                                focus        what                                                  light
// 540    high at the crate, up in blossom     petal        the petal falls, the lens with it; it lands at 560    spring sun, high left
// 545-582 behind the crate, f 55              hands        the man before him takes the last rifle; the clerk shakes his head; ҚЫЛЫШ whole
// 588-599 along the crate, looking down       crate        empty: straw, the rests, one petal
// 603    across                               clerk        turns to the sabres
// 606-625 his own two open palms              blade        612 the sabre is laid on them, petals settle
// 626-660 medium close from the train side    his face     eyes on the blade, up with worried brows (645), lips close, a breath: calm; the friend leans in and nods
// 660-682 past his shoulder to the tarpaulin               swift pass through the orchard
// 682-700 at the edge of the sheet            faces        the comrades (324)
// 700-790 1.1 m over the sheet, forward       2 m ahead    rifles (708), mortars (732), sabres (756-)
// 790-810 down onto the last blade            blade        the sky comes into the steel; 798 it trembles; water (s05)
import { alive, armTo, camera, handheld, seg, track, type CamKey } from '../film/kit';
import { air, CH } from '../film/looks';
import { ahead, one, turning } from '../film/home_cast';
import { act } from '../people';
import { POSES } from '../people/pose';
import { clamp, hash } from '../lib/geo';
import type { Actor, Cam, CrowdMan, Flurry, FrameSpec, Pose, Prop, SegmentMod, V3 } from '../types';
import s05 from './s05';

const HERO: V3 = [-1.15, 0, -1.75], FRIEND: V3 = [-0.3, 0, -0.95], FS = 1.14, CLERK: V3 = [-0.12, 0, -1.55], TAKER: V3 = [1.02, 0, -1.6];
const RIFLE: V3 = [0.32, 0.86, -2.36], LAND: V3 = [-0.35, 0.975, -2.4];
const LAST: V3 = [-33.46, 0.031, 9.9075];

// ---------------------------------------------------------------- the lens
const KEYS: CamKey[] = [
  { at: 540, p: [-0.1, 2.5, -3.75], l: [0.3, 3.3, 1.5], f: 56, fd: 0.26, ap: 12 },
  { at: 551, p: [-0.05, 2.15, -3.7], l: [0.3, 1.7, -1.0], f: 56, fd: 0.9, ap: 12, ease: 'io' },
  { at: 561, p: [0.05, 2.0, -3.9], l: [0.15, 1.3, -1.9], f: 55, fd: 1.6, ap: 9, ease: 'io' },
  { at: 570, p: [0.25, 1.95, -4.0], l: [0.4, 1.27, -1.8], f: 56, fd: 2.1, ap: 8, ease: 'io' },
  { at: 584, p: [0.35, 1.95, -3.9], l: [0.48, 1.26, -1.8], f: 55, fd: 2.1, ap: 8, ease: 'lin' },
  { at: 589, p: [-0.45, 2.32, -2.4], l: [0.52, 0.66, -2.38], f: 50, fd: 1.9, ap: 8, ease: 'io' },
  { at: 599, p: [-0.34, 2.22, -2.4], l: [0.55, 0.66, -2.38], f: 49, fd: 1.82, ap: 8, ease: 'lin' },
  { at: 603, p: [0.2, 1.7, -3.75], l: [0.0, 1.1, -1.7], f: 46, fd: 2.3, ap: 10, ease: 'io' },
  { at: 605, p: [0.22, 1.69, -3.72], l: [-0.05, 1.08, -1.7], f: 46, fd: 2.3, ap: 10, ease: 'lin' },
  // the sabre on his palms: we look down with his eyes
  { at: 606, p: [-1.15, 1.55, -1.95], l: [-1.0, 0.55, -2.9], f: 46, fd: 1.25, ap: 13, cut: true },
  { at: 625, p: [-1.15, 1.5, -2.02], l: [-1.0, 0.52, -2.95], f: 43, fd: 1.25, ap: 13, ease: 'lin' },
  { at: 626, p: [-1.34, 1.3, -4.02], l: [-1.04, 1.18, -1.75], f: 49, fd: 2.3, ap: 12, cut: true },
  { at: 658, p: [-1.3, 1.34, -3.7], l: [-1.05, 1.22, -1.75], f: 47, fd: 2.0, ap: 13, ease: 'lin' },
  // past his shoulder and away to the tarpaulin
  { at: 665, p: [-2.45, 1.7, -1.9], l: [-7, 0.8, 4.0], f: 56, fd: 7, ap: 7, ease: 'in' },
  { at: 672, p: [-8.2, 1.75, 6.4], l: [-15.8, 0.8, 11.3], f: 56, fd: 8, ap: 7, ease: 'lin' },
  { at: 682, p: [-11.9, 1.45, 7.9], l: [-15.6, 0.85, 11.6], f: 56, fd: 5, ap: 8, ease: 'out' },
];
/** the flight along the sheet: where the lens stands over x, one smooth run */
const FLY: [number, number][] = [[682, -11.9], [696, -12.6], [708, -13.35], [720, -15.0], [732, -16.95], [744, -18.5], [756, -20.0], [766, -22.6], [776, -26.0], [784, -29.2], [791, -31.6]];
function fly(F: number): number {
  let i = 0; while (i < FLY.length - 2 && F >= FLY[i + 1][0]) i++;
  const m = (k: number) => { const a = FLY[Math.max(0, k - 1)], b = FLY[Math.min(FLY.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [f0, x0] = FLY[i], [f1, x1] = FLY[i + 1], d = f1 - f0, u = clamp((F - f0) / d), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * d * m(i) + (-2 * u3 + 3 * u2) * x1 + (u3 - u2) * d * m(i + 1);
}
function lens(F: number): Cam {
  let c: Cam;
  if (F < 682) c = camera(F, KEYS);
  else {
    const x = fly(F), y = track(F, [[682, 1.25], [708, 1.1], [776, 1.1, 'lin'], [791, 0.85]]);
    c = { p: [x, y, 9.0], l: [x - 3.2, 0.05, 9.0], f: 60, fd: 2.6, ap: 8 };
    // from the men's faces round to the sheet
    const turn = 1 - seg(F, 692, 710);
    if (turn > 0) { const a = KEYS[KEYS.length - 1], w = seg(F, 682, 692, 'lin') * 0.5;
      const q: V3 = [a.p[0] - w, a.p[1], a.p[2]], l: V3 = [a.l[0] - w, a.l[1], a.l[2]];
      c = { p: c.p.map((v, i) => v + (q[i] - v) * turn) as V3, l: c.l.map((v, i) => v + (l[i] - v) * turn) as V3, f: 60 - 4 * turn, fd: 2.6 + 2.4 * turn, ap: 8 }; }
  }
  // sinking to the last blade until the steel fills the picture
  const d = seg(F, 784, 802, 'io');
  if (d > 0) {
    const up = seg(F, 788, 800), p: V3 = [LAST[0] + 0.02, LAST[1] + 0.25, LAST[2] + 0.018], l: V3 = [LAST[0], LAST[1], LAST[2]];
    c = { p: c.p.map((v, i) => v + (p[i] - v) * (i === 1 ? d * d * (3 - 2 * d) : 1 - (1 - d) ** 2)) as V3, l: c.l.map((v, i) => v + (l[i] - v) * (1 - (1 - d) ** 2)) as V3,
      f: 60 + (38 - 60) * d, fd: 2.6 + (0.25 - 2.6) * up, ap: 10, near: 0.01 };
  }
  const h = handheld(F, F >= 606 && F < 626 ? 0.3 : F > 786 ? 0.08 : F > 660 ? 0.6 : 0.7, 4), k = d > 0.5 ? 0.05 : 1;
  c.p = [c.p[0] + h.p[0] * k, c.p[1] + h.p[1] * k, c.p[2] + h.p[2] * k];
  c.l = [c.l[0] + h.l[0] * 0.5 * k, c.l[1] + h.l[1] * 0.5 * k, c.l[2]];
  c.roll = h.roll * 0.6 + 0.42 * seg(F, 786, 802) + (F >= 660 && F < 682 ? 0.05 * Math.sin((F - 660) / 22 * Math.PI) : 0);
  return c;
}

// ---------------------------------------------------------------- the petal
function petal(F: number, cam: Cam): Flurry[] {
  const fall = seg(F, 546, 560, 'io'), rest = F >= 560;
  if (F >= 600) return [];
  if (F < 546) return turning(F, cam);
  const near = ahead(cam, 0.25);
  const sway = Math.sin(fall * Math.PI * 2.5) * 0.09 * (1 - fall);
  const P: V3 = [near[0] + (LAND[0] - near[0]) * fall + sway, near[1] + (LAND[1] - near[1]) * fall, near[2] + (LAND[2] - near[2]) * fall];
  return [one('pet:a', 'petal', P, rest ? 20 / 30 : (F - 540) / 30, 1.5, '#FFE6EC')];
}

// ---------------------------------------------------------------- at the crate
function crateScene(F: number, cam: Cam): { actors: Actor[]; props: Prop[] } {
  const actors: Actor[] = [], props: Prop[] = [];
  // the rifle: lifted out, to his chest, away with him
  const lift = seg(F, 564, 575), go = seg(F, 576, 587, 'in');
  const rp: V3 = [RIFLE[0] + (TAKER[0] - 0.12 - RIFLE[0]) * lift + go * 1.6, RIFLE[1] + 0.22 * lift, RIFLE[2] + (TAKER[2] - 0.2 - RIFLE[2]) * lift];
  if (F < 587) props.push({ id: 'rifle', item: 'rifle', pos: rp, rot: [0, Math.PI / 2, 0.35 * lift] });
  if (F < 587) {
    const reach = seg(F, 558, 564), tp: V3 = [TAKER[0] + go * 1.6, 0, TAKER[2]], s = 1.02;
    const hand = (dx: number, dy: number) => armTo(tp, s, [rp[0] + dx, rp[1] + dy, rp[2] + 0.02], cam.p);
    const rest = POSES.stand, a = hand(0.28, 0.02), b = hand(-0.14, -0.02);
    const mix = (x: [number, number], y: [number, number]): [number, number] => [x[0] + (y[0] - x[0]) * reach, x[1] + (y[1] - x[1]) * reach];
    // seen by a lens behind the crate, so his left hand is the one toward +x
    const pose: Pose = { ...rest, lean: 0.05 * reach * (1 - lift), head: [0, -8 * reach * (1 - lift * 0.6)],
      armL: { hand: mix(rest.armL.hand, a), shape: 'grip', front: true }, armR: { hand: mix(rest.armR.hand, b), shape: 'grip', front: true } };
    actors.push({ id: 'taker', spec: { who: 'rider', v: 4, view: 'front', outfit: 'coat', pose, face: act(F, [[540, 'grim'], [578, 'resolve']], { seed: 4, look: [[540, [0.2, -0.6]], [580, [0.6, 0]]] }), res: 3.5 }, pos: tp, s });
  }
  // the clerk, behind the crate: he has nothing more to give
  const turn = seg(F, 599, 605);
  const face = act(F, [[540, { name: 'tired', m: { lu: -0.25 } }], [576, { name: 'sorrow', m: { bi: 0.7, lu: -0.3 } }, 5]], { seed: 9, look: [[540, [0.5, -0.3]], [564, [0.1, -0.5]], [576, [0, -0.8]], [600, [0.7, -0.4]]] });
  const no = F >= 576 && F < 586 ? Math.sin((F - 576) / 10 * Math.PI * 3) : 0;
  const base = alive(POSES.stand, F, 9);
  actors.push({ id: 'clerk', spec: { who: 'clerk', view: turn > 0.5 ? 'q' : 'front', pose: { ...base, head: [base.head[0] + no * 7 + turn * 6, base.head[1] - 4 * seg(F, 574, 579)], tilt: no * 0.04, turn: no * 0.3 }, face, res: 4.5 }, pos: CLERK, s: 1.02, shadow: F < 586 || F > 600 });
  // the other pile, beside him: sabres standing in a case
  if (F > 540 && (F < 586 || F > 599)) { props.push({ id: 'case', item: 'crate', pos: [-0.95, 0, -1.6], rot: [0, 1.3, 0] });
    for (let i = 0; i < 9; i++) props.push({ id: 'pile' + i, item: 'sabre', pos: [-0.95 + (hash(i, 3) - 0.5) * 0.16, 0.52, -1.9 + i * 0.07], rot: [(hash(i, 4) - 0.5) * 0.2, Math.PI / 2, (i - 4) * 0.07] }); }
  return { actors, props };
}

// ---------------------------------------------------------------- the sabre on his palms
const euler = (angle: number): V3 => [Math.PI / 2, angle, -Math.PI / 2];     // flat to the lens, blade at `angle` above its x axis
function palms(F: number): { actors: Actor[]; props: Prop[] } {
  const a = 0.78, lay = seg(F, 607, 612, 'out'), dip = F >= 612 ? Math.sin(clamp((F - 612) / 9) * Math.PI) * 0.018 : 0, up = seg(F, 605.5, 609, 'out');
  const y0 = -0.13 - 0.1 * (1 - up) - dip, z = -1.36;
  const actors: Actor[] = [{ id: 'palms', on: 'lens', spec: { who: 'hand', hand: 'palms', sleeve: 'padded', res: 5 }, s: 0.36, pos: [0, y0, z], roll: a - 0.06, contact: false }];
  const off = (1 - lay) * 0.42, sy = y0 + 0.01 + (F >= 612 ? 0 : off), cs = Math.cos(a), sn = Math.sin(a);
  const props: Prop[] = [{ id: 'sabreL', on: 'lens', item: 'sabre', pos: [-cs * 0.37, sy - sn * 0.37, z + 0.035], rot: euler(a), state: { shine: F >= 613 && F < 624 ? Math.sin((F - 613) / 11 * Math.PI) * 0.8 : 0, glint: clamp((F - 613) / 11) } }];
  return { actors, props };
}

// ---------------------------------------------------------------- the man and his friend
function face(F: number, cam: Cam): { actors: Actor[]; props: Prop[]; flurry: Flurry[] } {
  const actors: Actor[] = [], props: Prop[] = [];
  // the blade; up into the lens with worried brows ("with this?"); after his friend's nod the lips close and he takes a breath: calm, firm
  const f = act(F, [[604, 'listen'], [626, { name: 'calm', m: { lu: -0.4, mo: 0.07, bi: 0.2 } }, 4], [645, { name: 'calm', m: { bi: 0.75, bo: -0.1, lu: 0.25, mo: 0.035, wet: 0.5 } }, 5], [655, { name: 'calm', m: { bi: 0.2, mp: 0.65, nf: 0.85, jw: 0.2 } }, 4]],
    { seed: 1, alive: 0.6, look: [[604, [0.1, -0.5]], [626, [0.0, -0.85]], [643, [0, 0.05]], [652, [-0.55, 0.2]], [657, [0, 0.05]]] });
  const lift = seg(F, 640, 646), hp = POSES.holdSabre, breath = Math.sin(F * 0.1) * 0.8;
  // both palms up under the blade; the arms and the steel are still
  const pose: Pose = { ...hp, head: [hp.head[0], hp.head[1] + 8 * lift + breath], tilt: hp.tilt * (1 - lift), armL: { hand: [-52, 133], elbow: [-70, 126], shape: 'flat', rot: 0.15, front: true }, armR: { hand: [52, 133], elbow: [70, 126], shape: 'flat', rot: -0.15, front: true } };
  actors.push({ id: 'hero', spec: { who: 'rider', v: 0, view: 'front', outfit: 'coat', scarf: 1, pose, face: f, res: 6 }, pos: HERO, s: 1 });
  props.push({ id: 'sabreH', item: 'sabre', pos: [HERO[0] - 0.36, 0.69, HERO[2] - 0.07], rot: [-1.0, 0, -Math.PI / 2], state: { shine: 0.25, glint: 0.4 } });
  // the friend behind him, half a head higher: he leans in beside him, looks at the sabre, then at him, and nods once
  const lean = seg(F, 636, 646), nod = Math.sin(seg(F, 647, 656, 'lin') * Math.PI);
  const ff = act(F, [[540, 'calm'], [646, 'tender', 6]], { seed: 2, look: [[540, [0.3, -0.2]], [636, [0.45, -0.7]], [646, [0.75, -0.05]]] });
  const base = alive(POSES.stand, F, 2);
  actors.push({ id: 'friend', spec: { who: 'rider', v: 1, view: 'front', outfit: 'coat', pose: { ...base, lean: 0.05 * lean, head: [base.head[0] + 9 * lean - 2 * nod, base.head[1] - 11 * nod], tilt: 0.07 * lean + 0.05 * nod }, face: ff, res: 4.5 }, pos: [FRIEND[0] - 0.07 * lean, 0, FRIEND[2]], s: FS });
  // one petal comes to rest on the steel
  const fall = seg(F, 634, 648, 'out');
  return { actors, props, flurry: F >= 634 ? [one('pet:b', 'petal', [HERO[0] - 0.12 + 0.12 * Math.sin(fall * 5) * (1 - fall), 0.715 + 0.6 * (1 - fall), HERO[2] - 0.1], Math.min(F - 634, 14) / 30, 1.0, '#FFDCE6')] : [] };
}

/** the queue behind them, and further back */
function queue(F: number): Actor[] {
  return [2, 3, 5, 7, 9].map((q, i) => {
    const d = 0.75 * (11 - q), pos: V3 = [+(9 - 0.91 * d).toFixed(2), 0, +(2.5 - 0.4146 * d).toFixed(2)];
    return { id: 'q' + i, spec: { who: 'rider' as const, v: [3, 5, 6, 8, 9][i], view: 'front' as const, pose: alive(POSES.stand, F, 20 + i), face: { name: 'calm' as const }, res: 3 }, pos, s: 0.98 + hash(i, 5) * 0.06 };
  });
}

/** the nearest of the comrades, painted whole, along the edge of the sheet */
function comrades(F: number): Actor[] {
  return Array.from({ length: 9 }, (_, i) => ({ id: 'c' + i, spec: { who: 'rider' as const, v: 1 + (i * 4) % 9, view: 'front' as const, outfit: 'coat' as const, pose: alive(POSES.stand, F, 40 + i), face: { name: (['calm', 'grim', 'calm', 'resolve'] as const)[i % 4] }, res: 4 },
    pos: [-14.0 - i * 0.55 - (i % 2) * 0.1, 0, 11.75 + (i % 2) * 0.55] as V3, s: 0.96 + hash(i, 8) * 0.08 }));
}

/** the men of the echelon along the sheet (324) */
const MEN: CrowdMan[] = [];
for (let i = 0; i < 64; i++) {
  const side = i % 2 ? 1 : -1, x = -15.6 - Math.floor(i / 2) * 0.66 - hash(i, 1) * 0.3, row = i % 4 < 2 ? 0 : 1;
  MEN.push({ cell: `man${1 + Math.floor(hash(i, 2) * 9)}`, pos: [x, 0, 9 + side * (2.85 + row * 0.75 + hash(i, 3) * 0.3)], s: 0.95 + hash(i, 4) * 0.1, flip: side > 0 });
}

function frame(F: number): FrameSpec {
  const t = F / 30, cam = lens(F);
  const actors: Actor[] = [], props: Prop[] = [], flurry: Flurry[] = [];
  if (F < 606) { const c = crateScene(F, cam); actors.push(...c.actors, ...queue(F)); props.push(...c.props); flurry.push(...petal(F, cam)); }
  else if (F < 626) {
    const p = palms(F); actors.push(...p.actors); props.push(...p.props);
    flurry.push({ id: 'fallP', kind: 'petal', n: 16, at: ahead(cam, 0.95), box: [0.34, 0.5, 0.25], t: (F - 600) / 30 * 0.9, fall: 0.22, size: 0.75, col: '#FFDCE6' });
  } else if (F < 668) { const h = face(F, cam); actors.push(...h.actors, ...queue(F)); props.push(...h.props); flurry.push(...h.flurry); }
  if (F >= 668 && F < 712) actors.push(...comrades(F));
  props.push({ id: 'lastSabre', item: 'sabre', pos: [-33.08, 0.031, 9.9075], rot: [0, 0, Math.PI / 2], state: { shine: F > 776 && F < 798 ? 0.5 : 0.1, glint: clamp((F - 778) / 20) } });
  if (F >= 582 && F < 606) flurry.push(one('pet:c', 'petal', [0.5, 0.672, -2.34], 0.3, 1.3, '#FFDCE6'));
  // petals everywhere: close and slow to the lens, and far
  const late = 1 - seg(F, 786, 794);
  // while his face is near, no petal crosses it
  const clean = seg(F, 627, 631) * (1 - seg(F, 661, 665));
  flurry.push({ id: 'petals', kind: 'petal', n: 260 * late, box: [3.2, 2.2, 3.2], t: t * 0.8, wind: [0.28, 0, 0.12], fall: 0.3, size: 0.9, col: '#FFE0EA', op: 1 - clean });
  if (clean > 0) flurry.push({ id: 'petalsB', kind: 'petal', n: 120, at: [HERO[0], 1.6, 0.6], box: [2.2, 1.6, 1.4], t: t * 0.8, wind: [0.28, 0, 0.12], fall: 0.3, size: 0.9, col: '#FFE0EA', op: clean });
  flurry.push({ id: 'petalsF', kind: 'petal', n: 700 * late, box: [11, 4, 11], t: t * 0.7, wind: [0.35, 0, 0.1], fall: 0.25, size: 1.2, col: '#FFEAF0', op: 1 - clean });
  const a = air(CH.spring, F < 660 ? [-0.3, 0.5, -1.8] : F < 682 ? [-7, 0, 5] : [clamp((cam.p[0] - 4), -36, -12), 0, 9], F < 660 ? 5 : F < 682 ? 14 : F < 786 ? 9 : 1.2);
  const tr = F >= 798 ? clamp((F - 798) / 6) : 0;
  const spec: FrameSpec = {
    set: 'station', state: { t }, cam, ...a,
    actors, props, flurry, crowd: F >= 660 && F < 800 ? MEN : undefined,
    signs: F >= 541 && F < 590 ? [{ id: 'QYLYSH', txt: 'ҚЫЛЫШ', pos: [1.6, 1.35, 16.5], h: 1.6, yaw: Math.PI, col: '#FFF4DC', glow: 0.2, op: seg(F, 541, 544) * (1 - seg(F, 585, 589)) }] : [],
    look: { ...a.look, ...(tr ? { shake: [tr * 9 * Math.sin(F * 2.3), tr * 7 * Math.sin(F * 3.1 + 1), tr * 0.006 * Math.sin(F * 1.7)] as V3 } : {}) },
  };
  // the sky in the blade: it comes into the steel, trembles, and is water (the first picture of s05)
  const k = seg(F, 796, 809);
  if (k > 0) {
    const w = s05.frame(F);
    spec.under = { spec: { ...w, under: undefined, look: { ...w.look, shake: spec.look!.shake } }, k };
  }
  return spec;
}

const s04: SegmentMod = { id: 's04', from: 540, to: 810, frame };
export default s04;
