// The yard's clock: every colour, the sun, the moon and the lamps as smooth periodic functions of the hour h (any real number, mod 24).
// Keys are blended with a periodic monotone cubic (no overshoot, no corners), colours in linear light, directions as vectors.
import * as THREE from 'three';
import type { Pal, SetLight, V3 } from '../types';

interface Key {
  h: number;
  top: string; mid: string; hor: string; glow: string; glowK: number; cloud: string; shade: string;   // sky
  sun: [number, number]; disc: string; discK: number; discR: number;                                   // az, el (deg); az 0 = straight back (-z), + to the right
  moon: number; stars: number;
  ld: [number, number]; lcol: string; E: number; rim: number;                                          // the one shadow lamp (sun or moon)
  fcol: string; F: number; H: number;                                                                  // warm fill, house/bulb lamp (irradiance)
  hemiT: string; hemiB: string; hemi: number; amb: string; ambI: number; level: number; bloom: number; expo: number;
  fog: string; hill: string; win: number; bulb: number; fire: number; seed: number; leaf: string; leafK: number;
}
const night = { discR: 1.2, discK: 0, disc: '#ff8040', glowK: 0, glow: '#4050a0' };
const KEYS: Key[] = [
  { h: 0, top: '#080d30', mid: '#16255f', hor: '#34488c', cloud: '#44548e', shade: '#1a2352', sun: [20, -35], ...night, moon: 1, stars: 1,
    ld: [38, 36], lcol: '#96aeff', E: 1.7, rim: 2.4, fcol: '#8c72e0', F: 0.35, H: 1.1, hemiT: '#5468d8', hemiB: '#221c48', hemi: 1.35, amb: '#98a4f0', ambI: 0.3, level: 0.72, bloom: 0.6, expo: 1,
    fog: '#1e2a66', hill: '#26346e', win: 1.1, bulb: 1, fire: 1, seed: 0, leaf: '#203870', leafK: 0.05 },
  { h: 3.5, top: '#070a28', mid: '#141f55', hor: '#31407e', cloud: '#3c4a82', shade: '#171e48', sun: [-30, -22], ...night, moon: 1, stars: 1,
    ld: [30, 34], lcol: '#90a8ff', E: 1.6, rim: 2.2, fcol: '#8070d8', F: 0.32, H: 0.9, hemiT: '#4c60cc', hemiB: '#201a44', hemi: 1.3, amb: '#94a0ec', ambI: 0.3, level: 0.7, bloom: 0.6, expo: 1,
    fog: '#1a245c', hill: '#222e66', win: 0.7, bulb: 0.75, fire: 0.85, seed: 0, leaf: '#1c3468', leafK: 0.05 },
  { h: 5, top: '#1e2a6e', mid: '#5258a4', hor: '#e8909a', glow: '#ffa070', glowK: 0.8, cloud: '#f09aa8', shade: '#4a4890', sun: [-52, -3], disc: '#ff9060', discK: 1, discR: 1.6, moon: 0.45, stars: 0.3,
    ld: [-55, 14], lcol: '#d898c0', E: 1.3, rim: 2.0, fcol: '#9080e0', F: 0.4, H: 0.7, hemiT: '#7480d8', hemiB: '#3c3060', hemi: 1.5, amb: '#a8a0e8', ambI: 0.3, level: 0.8, bloom: 0.5, expo: 1,
    fog: '#8a70a8', hill: '#62599a', win: 0.55, bulb: 0.45, fire: 0.25, seed: 0.1, leaf: '#806090', leafK: 0.06 },
  { h: 6.3, top: '#4a6cc4', mid: '#98a8e0', hor: '#ffcb92', glow: '#ffb866', glowK: 1, cloud: '#ffd2a8', shade: '#8c84bc', sun: [-48, 7], disc: '#ffc478', discK: 4, discR: 1.8, moon: 0, stars: 0,
    ld: [-55, 17], lcol: '#ffbe80', E: 3.8, rim: 2.8, fcol: '#a898f0', F: 0.55, H: 0.2, hemiT: '#90a8e8', hemiB: '#5a4868', hemi: 1.6, amb: '#b8aee8', ambI: 0.32, level: 0.93, bloom: 0.45, expo: 1,
    fog: '#e4b8b4', hill: '#9a90b8', win: 0.15, bulb: 0.1, fire: 0, seed: 0.8, leaf: '#d8c040', leafK: 0.2 },
  { h: 9, top: '#3a7ccc', mid: '#80b6ea', hor: '#d4e8f2', glow: '#fff0d0', glowK: 0.35, cloud: '#ffffff', shade: '#b0c4e8', sun: [-85, 36], disc: '#fff4d8', discK: 6, discR: 1.3, moon: 0, stars: 0,
    ld: [-80, 40], lcol: '#fff0d6', E: 3.5, rim: 1.2, fcol: '#c0c8ff', F: 0.5, H: 0, hemiT: '#a8c8ff', hemiB: '#6a6a58', hemi: 1.7, amb: '#c8d0f8', ambI: 0.36, level: 1, bloom: 0.3, expo: 1,
    fog: '#bcd8ec', hill: '#8cb0c8', win: 0, bulb: 0, fire: 0, seed: 0.55, leaf: '#b0d040', leafK: 0.09 },
  { h: 12, top: '#2a6cc6', mid: '#66a6ea', hor: '#c6e2f6', glow: '#ffffff', glowK: 0.2, cloud: '#ffffff', shade: '#a8c0ea', sun: [-140, 60], disc: '#ffffff', discK: 6, discR: 1.1, moon: 0, stars: 0,
    ld: [-125, 56], lcol: '#fff6e8', E: 3.7, rim: 0.8, fcol: '#c4ccff', F: 0.45, H: 0, hemiT: '#acceff', hemiB: '#70705a', hemi: 1.75, amb: '#ccd4f8', ambI: 0.38, level: 1.02, bloom: 0.26, expo: 1,
    fog: '#b8d8f0', hill: '#82acc8', win: 0, bulb: 0, fire: 0, seed: 0.45, leaf: '#b0d440', leafK: 0.06 },
  { h: 15, top: '#3270c4', mid: '#74aae4', hor: '#dce6ea', glow: '#fff0d0', glowK: 0.25, cloud: '#fffaf0', shade: '#aabce4', sun: [130, 46], disc: '#fff6e0', discK: 6, discR: 1.2, moon: 0, stars: 0,
    ld: [140, 46], lcol: '#ffeed0', E: 3.6, rim: 0.9, fcol: '#c0c4ff', F: 0.45, H: 0, hemiT: '#a8c4fc', hemiB: '#726a54', hemi: 1.7, amb: '#c8ccf4', ambI: 0.37, level: 1.01, bloom: 0.28, expo: 1,
    fog: '#c4daec', hill: '#88aac2', win: 0, bulb: 0, fire: 0, seed: 0.5, leaf: '#c0d040', leafK: 0.08 },
  { h: 17, top: '#4670bc', mid: '#92b0da', hor: '#f8d8a4', glow: '#ffd080', glowK: 0.6, cloud: '#ffeccc', shade: '#a49cc4', sun: [72, 30], disc: '#ffe4a8', discK: 5, discR: 1.5, moon: 0, stars: 0,
    ld: [72, 30], lcol: '#ffd596', E: 4.0, rim: 1.8, fcol: '#b0a0f8', F: 0.55, H: 0.1, hemiT: '#98acec', hemiB: '#70583c', hemi: 1.6, amb: '#beb4ec', ambI: 0.34, level: 0.98, bloom: 0.36, expo: 1,
    fog: '#e8ccb0', hill: '#98a0b0', win: 0.12, bulb: 0.1, fire: 0, seed: 0.8, leaf: '#e0c830', leafK: 0.2 },
  { h: 19.6, top: '#4656a8', mid: '#a088c0', hor: '#ffb474', glow: '#ff9640', glowK: 1.15, cloud: '#ffbc84', shade: '#8a70ac', sun: [44, 10], disc: '#ffbe5c', discK: 4.5, discR: 2.6, moon: 0, stars: 0,
    ld: [48, 17], lcol: '#ffaa54', E: 5.2, rim: 3.2, fcol: '#ffb08c', F: 0.55, H: 0.9, hemiT: '#8090e4', hemiB: '#5c3c58', hemi: 1.6, amb: '#b49ce4', ambI: 0.32, level: 0.95, bloom: 0.5, expo: 1,
    fog: '#e09c8c', hill: '#8a6a98', win: 0.8, bulb: 0.85, fire: 0.55, seed: 1, leaf: '#ffb822', leafK: 0.3 },
  { h: 19.9, top: '#46519c', mid: '#a87cae', hor: '#ffa860', glow: '#ff7e30', glowK: 1.0, cloud: '#ffac70', shade: '#84649c', sun: [-13.2, 3.9], disc: '#ffc258', discK: 2.7, discR: 6.0, moon: 0, stars: 0,
    ld: [4, 14], lcol: '#ff9c46', E: 5.0, rim: 3.6, fcol: '#f0a098', F: 0.62, H: 0.9, hemiT: '#8488d8', hemiB: '#60385a', hemi: 1.65, amb: '#b496dc', ambI: 0.33, level: 0.92, bloom: 0.55, expo: 1,
    fog: '#e89878', hill: '#94628a', win: 0.9, bulb: 0.95, fire: 0.65, seed: 1, leaf: '#ffa81c', leafK: 0.33 },
  { h: 21.5, top: '#161e5c', mid: '#3e3884', hor: '#c46280', glow: '#ff7450', glowK: 0.8, cloud: '#b8608c', shade: '#322e70', sun: [30, -7], disc: '#ff7040', discK: 0.5, discR: 1.5, moon: 0.7, stars: 0.5,
    ld: [40, 28], lcol: '#9c8cf0', E: 1.3, rim: 2.4, fcol: '#a070d0', F: 0.4, H: 1.2, hemiT: '#6468d0', hemiB: '#2e2050', hemi: 1.4, amb: '#a098e8', ambI: 0.3, level: 0.78, bloom: 0.6, expo: 1,
    fog: '#4a3a78', hill: '#40356c', win: 1.1, bulb: 1.1, fire: 1, seed: 0.15, leaf: '#703870', leafK: 0.07 },
];
const N = KEYS.length, HS = KEYS.map(k => k.h);

/** periodic monotone cubic through (HS[i], v[i]) at h */
function spline(v: number[], h: number): number {
  let i = N - 1; while (i > 0 && HS[i] > h) i--;
  const H = (j: number) => HS[((j % N) + N) % N] + 24 * Math.floor(j / N), V = (j: number) => v[((j % N) + N) % N];
  const d = (j: number) => (V(j + 1) - V(j)) / (H(j + 1) - H(j));
  const m = (j: number) => { const a = d(j - 1), b = d(j); if (a * b <= 0) return 0; const w1 = 2 * (H(j + 1) - H(j)) + H(j) - H(j - 1), w2 = H(j + 1) - H(j) + 2 * (H(j) - H(j - 1)); return (w1 + w2) / (w1 / a + w2 / b); };
  const x0 = H(i), dx = H(i + 1) - x0, t = (h - x0) / dx, t2 = t * t, t3 = t2 * t;
  return V(i) * (2 * t3 - 3 * t2 + 1) + m(i) * dx * (t3 - 2 * t2 + t) + V(i + 1) * (3 * t2 - 2 * t3) + m(i + 1) * dx * (t3 - t2);
}
const dirOf = ([az, el]: [number, number]): V3 => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };

export interface Mood {
  top: THREE.Color; mid: THREE.Color; hor: THREE.Color; glow: THREE.Color; cloud: THREE.Color; shade: THREE.Color; disc: THREE.Color;
  lcol: THREE.Color; fcol: THREE.Color; hemiT: THREE.Color; hemiB: THREE.Color; amb: THREE.Color; fog: THREE.Color; hill: THREE.Color; leaf: THREE.Color;
  sunDir: THREE.Vector3; lightDir: THREE.Vector3; moonDir: THREE.Vector3;
  glowK: number; discK: number; discR: number; moon: number; stars: number; E: number; rim: number; F: number; H: number;
  hemi: number; ambI: number; level: number; bloom: number; expo: number; win: number; bulb: number; fire: number; seed: number; leafK: number;
}
const COLS = ['top', 'mid', 'hor', 'glow', 'cloud', 'shade', 'disc', 'lcol', 'fcol', 'hemiT', 'hemiB', 'amb', 'fog', 'hill', 'leaf'] as const;
const NUMS = ['glowK', 'discK', 'discR', 'moon', 'stars', 'E', 'rim', 'F', 'H', 'hemi', 'ambI', 'level', 'bloom', 'expo', 'win', 'bulb', 'fire', 'seed', 'leafK'] as const;
const COLV = COLS.map(n => KEYS.map(k => new THREE.Color(k[n])));
const SUNV = KEYS.map(k => dirOf(k.sun)), LDV = KEYS.map(k => dirOf(k.ld));
const MOON = dirOf([21, 14.5]);

export function mood(h: number): Mood {
  h = ((h % 24) + 24) % 24;
  const out: any = {};
  COLS.forEach((n, c) => { out[n] = new THREE.Color(...[0, 1, 2].map(j => Math.max(0, spline(COLV[c].map(x => x.toArray()[j]), h))) as V3); });
  for (const n of NUMS) out[n] = spline(KEYS.map(k => k[n]), h);
  out.sunDir = new THREE.Vector3(...[0, 1, 2].map(j => spline(SUNV.map(v => v[j]), h)) as V3).normalize();
  out.lightDir = new THREE.Vector3(...[0, 1, 2].map(j => spline(LDV.map(v => v[j]), h)) as V3).normalize();
  if (out.lightDir.y < 0.17) { out.lightDir.y = 0.17; out.lightDir.normalize(); }
  out.moonDir = new THREE.Vector3(...MOON);
  return out as Mood;
}

const hex = (c: THREE.Color) => '#' + c.getHexString();
const AIM: V3 = [-2.2, 0.8, -2], DIST = 40;
export const HOUSE_LAMP: V3 = [-6.2, 2.5, -3.4], FILL_LAMP: V3 = [-4.5, 3.0, 7];
const d2 = (p: V3, q: V3) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

/** pal and lights of the yard at hour h: spread them into the FrameSpec (`pal`, `lights`) */
export function yardLight(h: number): { pal: Partial<Pal>; lights: Record<string, Partial<SetLight>> } {
  const m = mood(h), L = m.lightDir;
  return {
    pal: { bg: hex(m.hor), hemiTop: hex(m.hemiT), hemiBot: hex(m.hemiB), hemi: m.hemi, amb: hex(m.amb), ambI: m.ambI, level: m.level, expo: m.expo, bloom: m.bloom, fog: hex(m.fog), fogNear: 17, fogFar: 75 },
    lights: {
      sun: { pos: [AIM[0] + L.x * DIST, AIM[1] + L.y * DIST, AIM[2] + L.z * DIST], target: AIM, col: hex(m.lcol), i: m.E * DIST * DIST, rim: m.rim },
      fill: { col: hex(m.fcol), i: m.F * d2(FILL_LAMP, [-1, 1, 0]), rim: 0.5 },
      house: { col: '#ffb060', i: m.H * 16, rim: 1.4 * Math.min(1, m.H) },
    },
  };
}
