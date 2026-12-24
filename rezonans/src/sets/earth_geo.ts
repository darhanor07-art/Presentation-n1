// Where things are on the planet (pure numbers, also used by s14 / s15 for the lens and the label points).
// R = 10, centre at the origin; 48 N 67 E faces +z, north is up.
import type { V3 } from '../types';

export const R = 10;
const RAD = Math.PI / 180, TILT = 48 * RAD, LON0 = 67;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** unit vector of a place */
export function ll(lat: number, lon: number): V3 {
  const f = lat * RAD, l = (lon - LON0) * RAD;
  const x = Math.cos(f) * Math.sin(l), y = Math.sin(f), z = Math.cos(f) * Math.cos(l);
  return [x, y * Math.cos(TILT) - z * Math.sin(TILT), y * Math.sin(TILT) + z * Math.cos(TILT)];
}
export const NORTH_POLE: V3 = [0, Math.cos(TILT), Math.sin(TILT)];
export function slerp(a: V3, b: V3, u: number): V3 {
  const th = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (th < 1e-5) return a;
  const s = Math.sin(th);
  return add(mul(a, Math.sin((1 - u) * th) / s), mul(b, Math.sin(u * th) / s));
}

/** the foreign stations: place, colour, pulses per 4 seconds (all different), bearing of the wave train (radians from north, clockwise) */
export const SOURCES: { at: [number, number]; col: string; k: number; dir: number }[] = [
  { at: [51, 13], col: '#4fe0ff', k: 5, dir: 2.2 },      // sig0 (label 88)
  { at: [35, 109], col: '#ff5fc0', k: 9, dir: -0.3 },    // sig1 (label 95)
  { at: [21, 76], col: '#72ef78', k: 13, dir: -1.5 },    // sig2 (label 104)
  { at: [29, 30], col: '#ff5f4a', k: 7, dir: -0.6 },
  { at: [66, 34], col: '#b98cff', k: 11, dir: -1.3 },
  { at: [71, 92], col: '#4fe0ff', k: 15, dir: 1.9 },
  { at: [43, 0], col: '#ff5fc0', k: 3, dir: 0.4 },
  { at: [62, 130], col: '#72ef78', k: 6, dir: -2.0 },
  { at: [37, 137], col: '#ff5f4a', k: 14, dir: -1.2 },
  { at: [14, 101], col: '#b98cff', k: 8, dir: 0.5 },
  { at: [23, 47], col: '#4fe0ff', k: 16, dir: 2.6 },
  { at: [46, 112], col: '#ff5fc0', k: 2, dir: 1.2 },
  { at: [33, 58], col: '#ff5f4a', k: 12, dir: -2.6 },
  { at: [4, 38], col: '#72ef78', k: 10, dir: 0.9 },
];
/** ours: the station and, about 24 degrees east of it, the tower */
export const OURS0 = ll(47, 50), OURS1 = ll(52, 86);
export const OURS_MID = norm(add(OURS0, OURS1));

export const marks: Record<string, V3> = Object.fromEntries([
  ...SOURCES.map((s, i) => [`sig${i}`, mul(ll(...s.at), R * 1.022)] as [string, V3]),
  ['ours0', mul(OURS0, R * 1.022)], ['ours1', mul(OURS1, R * 1.022)],
]);
