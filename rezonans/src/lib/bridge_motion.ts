// The storm bridge as numbers: where its deck, cables and people are at any moment. The set (sets/bridge.ts) draws from these functions and the
// choreography places the soldiers with them, so nobody ever floats. Pure functions of the state.
//
// Geometry (metres; the real bridge was longer, see PLAN.md): along x, river flows toward +z. Water y = 0.
//   pylons x = +-36, deck x -36..36, z -3.6..3.6, road y 5.2 (camber +0.35 in the middle); main cables z = +-3.9 from the pylon tops y 12.4 down to y 8.2.
// State: hv  height of the standing wave (m)      hp  its phase (rad)
//        rl  roll about the bridge's axis (rad, + = the side toward the lens, +z, goes DOWN)     rp  its phase (rad)
//        brk seconds since the near cable snapped (absent or < 0 = the bridge stands)
import type { State, V3 } from '../types';
import { clamp, hash } from './geo';

export const SPAN = 36, HALF_W = 3.6, ROAD_Y = 5.2, CAMBER = 0.35, CABLE_Z = 3.9, PYLON_Y = 12.4, SAG_Y = 8.2;
export const PIECES = 24, PIECE = (SPAN * 2) / PIECES;      // the deck breaks into 24 pieces of 3 m
export const BREAK_X = -9;                                   // where the near cable snaps
export const G = 9.81;

export const broken = (s: State) => (s.brk ?? -1) >= 0;
const bell = (x: number) => Math.sin(Math.PI * clamp((x + SPAN) / (2 * SPAN)));      // 0 at the pylons, 1 in the middle
/** height of the road's centre line of the standing bridge, with the wave */
export function roadY(x: number, s: State): number {
  if (Math.abs(x) >= SPAN) return ROAD_Y;
  const u = (x + SPAN) / (2 * SPAN);
  return ROAD_Y + CAMBER * (1 - (x / SPAN) ** 2) + (s.hv ?? 0) * Math.sin(Math.PI * 3 * u) * Math.sin(s.hp ?? 0) * (0.35 + 0.65 * bell(x));
}
export const rollAt = (x: number, s: State): number => (Math.abs(x) >= SPAN ? 0 : (s.rl ?? 0) * bell(x) * Math.sin(s.rp ?? Math.PI / 2));
/** a point of the standing deck: z across it, h above the road; up = the deck's normal */
export function deckAt(x: number, z: number, s: State, h = 0): { p: V3; up: V3; roll: number } {
  const r = rollAt(x, s), e = 0.4, sl = Math.abs(x) >= SPAN ? 0 : (roadY(x + e, s) - roadY(x - e, s)) / (2 * e);
  const c = Math.cos(r), n = Math.sin(r), y = roadY(x, s), L = Math.hypot(1, sl);
  return { p: [x, y - z * n + h * c, z * c + h * n], up: [-sl / L, c / L, n], roll: r };
}
/** the main cable (side = 1 near the lens, -1 far) over x, following the deck a little */
export function cableAt(x: number, side: 1 | -1, s: State): V3 {
  if (Math.abs(x) >= SPAN) return [x, PYLON_Y, side * CABLE_Z];
  const y = SAG_Y + (PYLON_Y - SAG_Y) * (x / SPAN) ** 2, r = rollAt(x, s);
  const d = roadY(x, s) - (ROAD_Y + CAMBER * (1 - (x / SPAN) ** 2));
  return [x, y + d * 0.7 - side * CABLE_Z * Math.sin(r) * 0.75, side * CABLE_Z + Math.sin(r) * 1.1];
}

// ---------------------------------------------------------------- the collapse
export const pieceX = (i: number) => -SPAN + (i + 0.5) * PIECE;
export const pieceOf = (x: number) => Math.min(PIECES - 1, Math.max(0, Math.floor((x + SPAN) / PIECE)));
/** seconds after the snap at which piece i lets go: a wave runs out from the break */
export const releaseAt = (i: number) => 0.55 + Math.abs(pieceX(i) - BREAK_X) / 30 + 0.12 * hash(i, 3);
/** piece i of the deck after the snap: centre p, rot = [about x (roll), about y, about z (pitch)], sunk 0..1, hit = seconds since it struck the water (< 0 before) */
export function pieceAt(i: number, s: State): { p: V3; rot: V3; sunk: number; hit: number } {
  const x = pieceX(i), t = s.brk ?? -1, d = deckAt(x, 0, s);
  const t0 = releaseAt(i), lead = clamp(t / t0), swing = 0.62 * lead * lead;         // the near edge drops first: everybody slides toward the lens
  const drop = Math.max(0, t - t0), y0 = d.p[1] - HALF_W * Math.sin(swing) * 0.55;
  const fall = 0.5 * G * drop * drop, tHit = Math.sqrt((2 * (y0 - 0.2)) / G), hit = drop - tHit;
  const w = (hash(i, 5) - 0.5) * 2, k = Math.min(drop, tHit) / tHit;
  let y = y0 - fall;
  if (hit > 0) y = 0.2 - 2.6 * (1 - Math.exp(-hit * (0.5 + 0.5 * hash(i, 7)))) + 0.12 * Math.sin(hit * 5) * Math.exp(-hit * 1.6);
  return { p: [x + w * 0.5 * k, y, 0.9 * lead * lead + 1.6 * k], rot: [d.roll + swing + 0.5 * k * (0.4 + hash(i, 9)), w * 0.25 * k, w * 0.55 * k], sunk: clamp((0.2 - y) / 2.2), hit: t < 0 ? -1 : hit };
}
/** how far across the deck a sliding man gets: there the railing holds him */
export const PILE_Z = 3.05;
/** a man who stood at (x, z) of the deck when the cable snapped. where: on the deck still, in the air, or under water; v = how he turns in the air (rad) */
export function manAt(x: number, z: number, seed: number, s: State): { p: V3; up: V3; where: 'deck' | 'air' | 'gone'; turn: number; hit: number; across: number; air: number } {
  const t = s.brk ?? -1;
  if (t < 0 || Math.abs(x) > SPAN) { const d = deckAt(x, z, s); return { p: d.p, up: d.up, where: 'deck', turn: 0, hit: -1, across: z, air: 0 }; }
  const i = pieceOf(x), t0 = releaseAt(i) + 0.1 * hash(seed, 2), q = pieceAt(i, { ...s, brk: Math.min(t, t0) });
  const r = q.rot[0], slide = clamp((t - 0.25) / Math.max(0.2, t0 - 0.25)) ** 2 * (0.6 + 0.8 * hash(seed, 4));
  const zz = Math.min(PILE_Z, z + slide * 1.6), start: V3 = [x + (q.p[0] - pieceX(i)), q.p[1] - zz * Math.sin(r), q.p[2] + zz * Math.cos(r)];
  if (t <= t0) return { p: start, up: [0, Math.cos(r), Math.sin(r)], where: 'deck', turn: 0, hit: -1, across: zz, air: 0 };
  const a = t - t0, vx = (hash(seed, 6) - 0.5) * 2.4, vz = 1.2 + 2 * hash(seed, 8), vy = 2.2 + 1.6 * hash(seed, 10);     // up and over the railing
  const y = start[1] + vy * a - 0.5 * G * a * a, th = (vy + Math.sqrt(vy * vy + 2 * G * start[1])) / G;
  return { p: [start[0] + vx * Math.min(a, th), y, start[2] + vz * Math.min(a, th)], up: [0, 1, 0], where: a >= th + 0.12 ? 'gone' : 'air', turn: (hash(seed, 12) - 0.5) * 3.4 * Math.min(a, th), hit: a - th, across: zz, air: a };
}
