// The lie of the steppe: heights, marks, lanes, shell holes, ruts, and the slow patch fields that ground and grass share. Pure functions, no three.
import type { V3 } from '../../types';
import { clamp, hash, smooth } from '../geo';

export const vnoise = (x: number, z: number, s = 0) => {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), k = j * 7919 + s * 104729;
  const p = hash(i, k), q = hash(i + 1, k), r = hash(i, k + 7919), t = hash(i + 1, k + 7919);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
};
export const fbm = (x: number, z: number, s = 0) => vnoise(x, z, s) * 0.62 + vnoise(x * 2.13 + 5.2, z * 2.13 + 1.3, s + 1) * 0.26 + vnoise(x * 4.7, z * 4.7, s + 2) * 0.12;

/** patch fields, all 0..1: tone = which grass grows here (rust .. gold .. silver), vigor = how high and dense, drift = where flowers gather */
export const tone = (x: number, z: number) => clamp((fbm(x / 15, z / 15, 11) - 0.5) * 2.3 + 0.5);
export const vigor = (x: number, z: number) => clamp((fbm(x / 6.5, z / 6.5, 23) * 0.65 + vnoise(x / 24, z / 24, 29) * 0.35 - 0.5) * 2.4 + 0.55);
export const drift = (x: number, z: number) => clamp((fbm(x / 5, z / 5, 37) - 0.5) * 3 + 0.45);

// ---------------------------------------------------------------- places
export const TANK: [number, number] = [1.2, -11];
/** static shell holes [x, z, radius]; all clear of the lanes */
export const HOLES: [number, number, number][] = [[-12.5, -15, 2.1], [13, 4, 1.7], [-17, 29, 2.3], [11.5, -34, 2.4], [19, 47, 1.8], [-11, -54, 2.6], [5, -62, 2.2], [-23, -3, 2.0], [15, 92, 1.9]];
/** the hole of the shell of s01 (only with state.hole) */
export const HOLE1: [number, number, number] = [-4.4, -6, 1.25];
/** the gallop lanes [x, half width, strength] */
export const LANES: [number, number, number][] = [[0, 0.55, 1], [-2.6, 0.5, 0.9], [2.9, 0.5, 0.9], [-5.6, 0.45, 0.7], [6.1, 0.45, 0.7]];
export const RISE: [number, number] = [-15, -3], STOP: [number, number] = [-8.5, 23.3], SADDLE: [number, number] = [-6, 34], WELL: [number, number] = [7.5, 22], SABRE: [number, number] = [9, 60], DIG: [number, number] = [-9, 78];
/** the old ruts of state.over: centre line x(z); the two dents lie 1.25 m either side. Mirrored in GLSL (ground.ts) */
export const overX = (z: number) => -9 + 1.8 * Math.sin(Math.max(0, 70 - z) * 0.03) * smooth((70 - z) / 25);
/** how far (0..1) a point lies in one of the two dents */
export const overDent = (x: number, z: number) => { if (z > 81) return 0; const q = (Math.abs(x - overX(z)) - 1.25) / 0.34; return Math.exp(-q * q * q * q) * smooth((80 - z) / 4); };
/** the fresh ruts behind the tank */
export const trackDent = (x: number, z: number) => { if (z > -9.3) return 0; const q = (Math.abs(x - TANK[0]) - 1.25) / 0.22; return Math.exp(-q * q * q * q); };

export function laneAt(x: number, z: number): number {
  if (z > 66 || z < -52) return 0;
  let v = 0;
  for (const [lx, w, s] of LANES) { const c = lx + (vnoise(z / 5, lx * 3.1, 41) - 0.5) * 0.7, q = Math.abs(x - c) / w; if (q < 1.6) v = Math.max(v, s * (1 - smooth((q - 0.6) / 1))); }
  return v * smooth((66 - z) / 8) * smooth((z + 52) / 8) * (0.55 + 0.45 * vnoise(x / 0.9, z / 2.4, 43));
}
/** the dirt road from over the rise to where the car stops */
const ROAD: [number, number][] = [[-22, -60], [-17, -24], [-15, -3], [-11.5, 10], [STOP[0], STOP[1]]];
export function roadAt(x: number, z: number): { d: number; k: number } {
  let best = 1e9;
  for (let i = 0; i + 1 < ROAD.length; i++) {
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1], dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return { d: best, k: best > 2 ? 0 : 1 - smooth((best - 0.95) / 0.7) };
}
export const inSunflowers = (x: number, z: number) => x > 21 + (vnoise(z / 9, 0, 51) - 0.5) * 4 && x < 62 && z > -52 && z < 26 + (vnoise(x / 9, 0, 52) - 0.5) * 6;

// ---------------------------------------------------------------- height
function base(x: number, z: number): number {
  const dx = Math.max(Math.abs(x) - 8, 0), dz = Math.max(-45 - z, z - 60, 0), w = smooth(Math.hypot(dx, dz) / 30);
  const micro = (vnoise(x / 3.1, z / 3.1, 1) - 0.5) * 0.1 + (vnoise(x / 11, z / 11, 2) - 0.5) * 0.12;
  let h = micro + (fbm(x / 58, z / 58, 3) - 0.5) * 3.2 * w;
  // ahead the land climbs evenly to a clean crest at z -150 (the row of tanks stands on it), then falls away
  const a = smooth((-40 - z) / 45) * smooth((75 - Math.abs(x)) / 40);
  if (a > 0) h += (micro + 1.6 * smooth((-45 - z) / 105) - 2.2 * smooth((-153 - z) / 35) - h) * a;
  // the rise over which the car comes
  const rx = (x - RISE[0]) / 4.4, rz = (z - RISE[1]) / 6;
  h += 1.15 * Math.exp(-rx * rx - rz * rz) * smooth((-x - 7.5) / 4);
  return h;
}
const FLATS: [number, number, number, number][] = [[WELL[0], WELL[1], 2, 5], [SABRE[0], SABRE[1], 3.5, 8], [DIG[0], DIG[1], 2, 6], [SADDLE[0], SADDLE[1], 1.5, 5]];
const flatY = FLATS.map(f => base(f[0], f[1]));
export function ground(x: number, z: number): number {
  let h = base(x, z);
  for (let i = 0; i < FLATS.length; i++) {
    const f = FLATS[i], d = Math.hypot(x - f[0], z - f[1]);
    if (d < f[3]) h += (flatY[i] - h) * (1 - smooth((d - f[2]) / (f[3] - f[2])));
  }
  for (const [hx, hz, r] of HOLES) {
    const d = Math.hypot(x - hx, z - hz) / r;
    if (d < 2) h += (d < 1 ? -0.42 * (1 - d * d) : 0) + 0.17 * Math.exp(-(((d - 1.12) / 0.28) ** 2)) * (0.6 + 0.8 * vnoise(x * 2.3, z * 2.3, 61));
  }
  return h;
}
const mk = (x: number, z: number, dy = 0): V3 => [x, ground(x, z) + dy, z];
export const MARKS = (): Record<string, V3> => ({ H: [0, 0, 0], T: [TANK[0], 0, TANK[1]], well: mk(...WELL), horizon: mk(0, -150), saddle: mk(...SADDLE), rise: mk(...RISE), stop: mk(...STOP), sabre: mk(...SABRE), dig: mk(...DIG) });
