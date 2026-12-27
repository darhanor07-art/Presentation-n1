// The seated soldier: one small rig in three dimensions (his right, up, forward; the saddle point at (0, 92, 0)), projected at the yaw of the view,
// so that all five views and the mirrored pictures come from the same numbers. The sabre stays in his real right hand, the scabbard on his real left hip.
import type { PersonSpec, Seat, V2 } from '../types';
import type { G } from './body';
import { hasScarf, personOf } from './cast';
import { paintFigure, type ArmF, type Fig, type LegF, type V3 } from './figure';
import { room, sabre, scabbard, scarfNeck, scarfTails, tails } from './gear';

export const YAW = { front: 0, q: Math.PI / 4, side: Math.PI / 2, qb: Math.PI * 0.75, back: Math.PI } as const;
const BLADE = 150;
type P3 = [number, number, number];
interface SwordPose { hand: P3; elbow: P3; dir: P3; show: number }
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const l3 = (a: P3, b: P3, u: number): P3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

/** sword arm in the trunk's frame (r = toward the sword side) */
function swordPose(kind: NonNullable<Seat['sword']>, k: number, side: number): SwordPose {
  const up: SwordPose = { hand: [88, 176, -8 - 58 * side], elbow: [84, 108, -6 - 38 * side], dir: [0.3, 0.9, -0.32], show: 1 };
  switch (kind) {
    case 'up': return up;
    case 'shoulder': return { hand: [60, 44, 36], elbow: [66, 28, -4], dir: [0.34, 0.66, -0.67], show: 1 };
    case 'forward': return { hand: [68, 80, 72], elbow: [66, 52, 26], dir: [0.28, 0.24, 0.93], show: 1 };
    case 'down': return { hand: [70, 4, 8], elbow: [66, 40, -8], dir: [0.2, -0.9, -0.38], show: 1 };
    case 'draw': {
      const keys: [number, SwordPose][] = [
        [0, { hand: [-30, 22, 32], elbow: [30, 28, 40], dir: [-0.12, -0.6, -0.79], show: 0 }],
        [0.38, { hand: [-6, 74, 58], elbow: [44, 40, 40], dir: [-0.3, -0.56, -0.77], show: 0.85 }],
        [0.7, { hand: [66, 118, 86], elbow: [72, 66, 36], dir: [0.1, 0.72, 0.69], show: 1 }],
        [1, up],
      ];
      const t = clamp(k); let i = 1; while (i < 3 && keys[i][0] < t) i++;
      const [ta, a] = keys[i - 1], [tb, b] = keys[i], u = (t - ta) / (tb - ta);
      return { hand: l3(a.hand, b.hand, u), elbow: l3(a.elbow, b.elbow, u), dir: l3(a.dir, b.dir, u), show: a.show + (b.show - a.show) * u };
    }
    default: return { hand: [40, -2, 36], elbow: [62, 34, 4], dir: [0, -1, 0], show: 0 };
  }
}

export function rig(s: PersonSpec) {
  const seat = s.seat!, view = s.view ?? 'front', yaw = YAW[view], cy = Math.cos(yaw), sy = Math.sin(yaw), m = s.flip ? -1 : 1;
  const wind = seat.wind ?? Math.abs(s.hair?.wind ?? 0), ph = seat.ph ?? 0, rise = clamp(seat.rise ?? 0), w2 = ph * Math.PI * 2;
  const beta = (seat.lean ?? 0) + rise * 0.62 + wind * 0.04;
  const bob = wind * Math.sin(w2) * 2.6 + rise * 34, sq = wind * 0.028 * Math.sin(w2 + 0.9), fwd = rise * 12;
  const cb = Math.cos(beta), sb = Math.sin(beta);
  /** the rider's own frame: up and forward from the ground under the card */
  const P = (r: number, U: number, f: number): V3 => [-r * cy + f * sy, U, r * sy + f * cy];
  const T = (r: number, u: number, f: number): V3 => { const uu = u * (1 - sq), ff = f * (1 + sq * 0.6); return P(r * (1 + sq * 0.5), 92 + bob + uu * cb - ff * sb, fwd + uu * sb + ff * cb); };
  const xy = (v: V3): V2 => [v[0], v[1]];
  const p = personOf(s), back = yaw > Math.PI / 2 + 0.01;

  const sw = seat.sword ?? 'none', S = swordPose(sw, seat.k ?? 0, sy);
  // raised on the far side of a three-quarter view it would hide behind his own head: out and a little forward instead
  if ((sw === 'up' || (sw === 'draw' && (seat.k ?? 0) > 0.85)) && m * sy * cy < -0.2) { S.hand = [102, 178, 32]; S.elbow = [86, 108, 10]; S.dir = [0.4, 0.9, 0.12]; }
  const handP = T(S.hand[0] * m, S.hand[1], S.hand[2]), elP = T(S.elbow[0] * m, S.elbow[1], S.elbow[2]);
  const dirP = [-S.dir[0] * m * cy + S.dir[2] * sy, S.dir[1] * cb - S.dir[2] * sb * 0.5], dn = Math.hypot(dirP[0], dirP[1]);
  const dir: V2 = dn > 0.02 ? [dirP[0] / dn, dirP[1] / dn] : [0, 1];
  let len = BLADE * clamp(dn, 0.5, 1) * S.show;
  len = Math.min(len, room(handP[0], handP[1], dir[0], dir[1], BLADE));
  const tip: V2 = [handP[0] + dir[0] * len, handP[1] + dir[1] * len];

  const raised = sw === 'up' || (sw === 'draw' && (seat.k ?? 0) > 0.85);
  const order = (h: V3, e: V3, up: boolean): ArmF['order'] => (h[2] + e[2]) / 2 < -14 ? 'back' : up ? (back ? 'over' : 'under') : sw === 'forward' || (sw === 'draw' && (seat.k ?? 0) > 0.55) ? 'over' : 'under';
  const hs = (v: V3, side: number): -1 | 1 => (v[0] > side ? 1 : -1);

  const swordArm: ArmF = { sh: xy(T(43 * m, 80, 0)), el: xy(elP), hand: xy(handP), d: (handP[2] + elP[2]) / 2, shape: sw === 'none' ? 'rest' : 'grip', side: hs(handP, 0), order: order(handP, elP, raised) };
  // the other hand: the reins (side view (51, 147)), the neck of the horse, or the rope to his neighbour
  const kind = seat.arm ?? 'reins';
  const oh: P3 = kind === 'pat' ? [16, 120 + Math.sin(w2) * 1.5, 70] : kind === 'rope' ? [88, 134, 10] : [5, 147 + Math.sin(w2) * wind * 2.5, 51];
  const oe: P3 = kind === 'pat' ? [52, 134, 28] : kind === 'rope' ? [70, 128, -6] : [56, 126, 6];
  const oH = P(-oh[0] * m, oh[1] + bob * 0.35, oh[2]), oE = P(-oe[0] * m, oe[1] + bob * 0.6, oe[2] + fwd * 0.6);
  const other: ArmF = { sh: xy(T(-43 * m, 80, 0)), el: xy(oE), hand: xy(oH), d: (oH[2] + oE[2]) / 2, shape: kind === 'pat' ? 'flat' : 'fist', side: hs(oH, 0), order: order(oH, oE, false) };

  const long = p.dress.hem <= -28, great = p.dress.hem <= -44;
  const legs: LegF[] = [1, -1].map(e => {
    const near = sy < 0.01 || Math.abs(cy) > 0.99 ? true : e * sy > 0;
    const knee = P(66 * e, 56 + 20 * rise + bob * 0.4, 44 - 14 * rise), ankle = P(76 * e, 8 + rise * 2, 18 - rise * 3);
    const face = clamp(sy - e * cy * 0.22, -1, 1);
    const l: LegF = { hip: xy(T(18 * e, -1, 0)), knee: xy(knee), ankle: xy(ankle), face: back && sy < 0.01 ? e * 0.2 : face, rot: (face < 0 ? -1 : 1) * 0.2 * Math.abs(face) * sy, d: e * sy, near };
    if (long) {
      const fl = (r: number, U: number, f: number) => xy(P(r * e, U + bob * 0.5, f)), wave = Math.sin(w2 + e) * 6 * wind, ku = 56 + 20 * rise, kf = 44 - 14 * rise;
      l.flap = [fl(8, 108, 24), fl(56, ku + 15, kf + 8), fl(74, ku - (great ? 28 : 12), kf - 2),
        fl(64, great ? 34 + wind * 10 : 52, -10 - 24 * wind), fl(44, (great ? 42 : 68) + 34 * wind + wave, -36 - 52 * wind), fl(24, 112, -22)];
    }
    return l;
  });

  const hp = T(0, 176, 4);
  const F: Fig = {
    s, p, yaw, sh: s.shade!, seated: true, T, legs, arms: [swordArm, other].sort((a, b) => a.d - b.d), hem: -10,
    head: { x: hp[0], y: hp[1], tilt: (s.pose?.tilt ?? 0) + wind * 0.015 * Math.sin(w2 - 0.6), back, turn: clamp((view === 'q' ? 0.55 : view === 'side' ? 0.92 : view === 'qb' ? 0.62 : 0) + (s.pose?.turn ?? 0), -1, 1) },
    extra: {},
  };
  const sc: [V3, V3] = [T(-41 * m, 16, 12), T(-52 * m, -46 - 6 * rise, -66 - wind * 6)];
  const scarf = hasScarf(s) ? tails(yaw, m, wind, ph) : null;
  const end: V2 = scarf ? xy(T(...scarf[0][scarf[0].length - 1])) : xy(T(0, 80, 20));
  return { F, tip, hand: xy(handP), dir, len, end, sc, scarf, sw, swordArm, raised };
}

export function paintRider(g: G, s: PersonSpec) {
  s = { ...s, hair: { ...s.hair, wind: s.seat!.wind ?? s.hair?.wind ?? 0, ph: (s.seat!.ph ?? 0) * Math.PI * 2 } };
  const R = rig(s), F = R.F, { sc, scarf, sw, swordArm } = R;
  const drawn = sw !== 'none' && !(sw === 'draw' && R.F.s.seat!.k! < 0.04);
  const scNear = (sc[0][2] + sc[1][2]) / 2 > 4;
  const hang = () => scabbard(g, [sc[0][0], sc[0][1]], [sc[1][0], sc[1][1]]);
  const hilt = () => { if (!drawn || R.len < 2) sabre(g, sc[0][0] + 2, sc[0][1] + 10, [-(sc[1][0] - sc[0][0]) / 120, Math.min(-0.5, (sc[1][1] - sc[0][1]) / 80)], 0, 1); };
  if (sw !== 'none') F.extra!.held = new Map([[swordArm, gg => sabre(gg, swordArm.hand[0], swordArm.hand[1], R.dir, R.len, R.dir[0] >= 0 ? 1 : -1)]]);
  F.extra!.behind = () => { if (scarf) scarfTails(g, F, scarf, false); if (!scNear) hang(); };
  F.extra!.mid = () => { if (scNear) hang(); if (scNear || Math.cos(F.yaw) > 0.3) hilt(); if (scarf) scarfNeck(g, F); };
  F.extra!.under = () => { if (scarf) scarfTails(g, F, scarf, true); };
  paintFigure(g, F);
}
