// The bridge slides' shared choreography: where every man of the battalion is, as numbers, from s01 to s12.
import type { CrowdMan, State, V3 } from '../types';
import { clamp, hash, smooth } from '../lib/geo';
import { deckAt, rollAt } from '../lib/bridge_motion';
import { RANK, STEP_F, STEP, cell, column, ground, marched, type Man } from './column';

export const wrap = (f: number, A: number, L: number) => (f < A ? f : A + ((f - A) % L));
/** 0 at the loop's start and at its end, 1 half way round */
export const br = (ph: number) => (1 - Math.cos(2 * Math.PI * ph)) / 2;
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const mix3 = (a: V3, b: V3, u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];

// ---------------------------------------------------------------- s01: the march
export function s01State(g: number, base: State): State {
  const flash = g >= 230 && g < 244 ? [1, 0.55, 0.2, 0.15, 0.7, 0.85, 0.5, 0.35, 0.25, 0.16, 0.1, 0.06, 0.03, 0.01][Math.floor(g - 230)] : 0;
  return { ...base, hv: 0.05, hp: 2 * Math.PI * base.ph * 2, rl: 0.012, rp: 2 * Math.PI * base.ph, brk: -1, rain: 1, wind: 1.3, flash, hats: 0, calm: 0 };
}
export function marching(g: number, state: State): CrowdMan[] {
  return column(marched(g), -75, 75).map(m => {
    const at = ground(m, state);
    return { cell: cell('w', m.v, m.ph), pos: at.p, up: at.up };
  });
}

// ---------------------------------------------------------------- s02: the march dies, the ranks ahead of the lens hurry on
export const V = STEP / STEP_F;                                  // metres a frame
export const FRONT = -4, SECOND = -5;                            // ranks (column n) of the two rows before the lens
/** everybody who is in the column as s02 begins (a few more than s01 shows, so that nobody appears from nowhere) */
const base360 = column(marched(360), -75, 75);
export const MEN: Man[] = base360;
const stopA = (m: Man) => 66 + 9 * (hash(m.n * 7 + m.id, 31) - 0.5);
const stopT = (m: Man) => 30 + 14 * (hash(m.n * 7 + m.id, 32) - 0.5);
/** frames' worth of marching done after f frames of s02 */
export function halted(m: Man, f: number): number {
  const a = stopA(m), T = stopT(m);
  if (f <= a) return f;
  const u = Math.min(1, (f - a) / T);
  return a + T * (u - u * u / 2);
}
export const stopFrame = (m: Man) => stopA(m) + stopT(m);
const ahead = (m: Man) => m.n > FRONT;
export const isFront = (m: Man) => m.n === FRONT;
export const isSecond = (m: Man) => m.n === SECOND && (m.id % 4) < 3;
/** where man m stands f frames into s02 (before the snap), and his step phase */
export function stoodAt(m: Man, f: number): { x: number; z: number; ph: number } {
  const d = halted(m, f) * V;
  let x = m.x + d, z = m.z;
  let extra = 0;
  if (ahead(m)) {                              // those ahead hurry on past the lens, stepping out to the sides
    const u = smooth((f - 16) / 92);
    extra = 9.5 * u;
    x += extra;
    if (m.x < 24) z += (Math.sign(z) || 1) * (Math.abs(z) < 1 ? 1.25 : 0.55) * smooth((f - 24) / 34);
  }
  const k = m.id % 4;
  if (m.n === SECOND) z += ([0.7, 0.7, 0.7, 0.5][k]) * smooth((f - 40) / 36);
  if (m.n === FRONT) x = mix(x, 4.5 + (k === 1 || k === 2 ? 0.1 : 0), smooth((f - 70) / 30));
  return { x, z, ph: m.ph + (d + extra) / STEP };
}
export const RANK_M = RANK;
export const rollDeck = (x: number, s: State) => rollAt(x, s);
export const onDeck = (x: number, z: number, s: State) => deckAt(x, z, s);
export const clampN = clamp;
