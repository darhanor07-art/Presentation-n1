// Қаланың жоспары (метр, +x шығыс, +z оңтүстік). Жер де, қала да, сахналар да осыдан оқиды.
import type { V2 } from './util';
export const STREET = { x0: -8, x1: 8, z0: -58, z1: 68 };
export const SQUARE = { x0: -12.5, x1: 12, z0: -24, z1: 25 };
/** мешіт: қабырға ішкі өлшемі, порталы шығысқа (көшеге) қарайды, михраб батыста */
export const MOSQUE = { cx: -27.5, cz: 0, hw: 11, hd: 11, wall: 1.1, portalX: -14.2, portalW: 5.2, h: 9.2, dome: 7.4 };
export const MINARET: V2 = [-14.6, -16.2];
export const PAVILION = { x0: -27, x1: -9.5, z0: 30, z1: 47, pool: [-15.5, 38.5] as V2, pr: 2.7 };
export const WORKSHOP = { x0: 12.5, x1: 23, z0: 2.5, z1: 13.5 };
export const TEA = { x0: 12.5, x1: 23, z0: -13.5, z1: -.5 };
export const HOME = { x0: 9.5, x1: 20, z0: 24, z1: 35, h: 6.6 };
export const LANE_E = { z0: 15, z1: 21.5, x1: 84 };
export const LANE_W = { z0: -33, z1: -26, x0: -64 };
export const FORT = { c: [0, -84] as V2, r: 21, gateN: [0, -105] as V2, gateS: [0, -63] as V2 };
export const AVENUE = { z: -138, xs: [-44, -22, 0, 22, 44] };
export const GARDEN: V2 = [60, -12];
export const HILL: V2 = [-4, 200];
export const PEAK: V2 = [-190, -246];
export const MEADOW: V2 = [-76, -30];
export const riverX = (z: number) => 98 + 9 * Math.sin(z / 62 + .4) + 3 * Math.sin(z / 23);
export const RIVER_W = 11.5, WATER_Y = -1.35, BRIDGE_Z = 18.2;
/** көшедегі үйлер: x0,x1,z0,z1, беті қай жаққа (1 = шығысқа, −1 = батысқа), түрі */
export interface House { x0: number; x1: number; z0: number; z1: number; f: number; kind: number; h: number; seed: number }
export const HOUSES: House[] = [
  // батыс жақ: оңтүстіктен солтүстікке
  { x0: -19, x1: -8.6, z0: 58.5, z1: 68, f: 1, kind: 2, h: 6.4, seed: 3 }, { x0: -18, x1: -8.6, z0: 48.5, z1: 58, f: 1, kind: 0, h: 6.9, seed: 5 },
  { x0: -19, x1: -8.6, z0: -43.5, z1: -33.6, f: 1, kind: 1, h: 6.7, seed: 7 }, { x0: -18, x1: -8.6, z0: -53, z1: -44, f: 1, kind: 0, h: 6.2, seed: 9 },
  // шығыс жақ
  { x0: 8.8, x1: 19, z0: 58, z1: 68, f: -1, kind: 1, h: 6.8, seed: 11 }, { x0: 8.8, x1: 18.5, z0: 47.5, z1: 57.4, f: -1, kind: 2, h: 6.2, seed: 13 }, { x0: 8.8, x1: 19, z0: 36, z1: 46.8, f: -1, kind: 0, h: 7.0, seed: 15 },
  { x0: 12.5, x1: 22.5, z0: -24, z1: -14.4, f: -1, kind: 1, h: 6.9, seed: 17 }, { x0: 8.8, x1: 19, z0: -35.5, z1: -25.4, f: -1, kind: 0, h: 6.5, seed: 19 }, { x0: 8.8, x1: 18.5, z0: -45.6, z1: -36.2, f: -1, kind: 2, h: 6.9, seed: 21 }, { x0: 8.8, x1: 19, z0: -56, z1: -46.4, f: -1, kind: 1, h: 6.3, seed: 23 },
];
/** екінші қатар: жеңіл үйлер [x, z, бұрышы, ені, тереңдігі, биіктігі, тұқым] */
export const BACK: [number, number, number, number, number, number, number][] = (() => {
  const r: [number, number, number, number, number, number, number][] = []; let s = 100; const free = (x: number, z: number) => {
    if (x > -48 && x < -8 && z > -24 && z < 24) return false;                                           // мешіт пен бағы
    if (x > -31 && x < -8 && z > 26 && z < 49) return false; if (z > LANE_E.z0 - 5.5 && z < LANE_E.z1 + 5.5 && x > 0) return false; if (z > LANE_W.z0 - 5.5 && z < LANE_W.z1 + 5.5 && x < 0) return false; return true; };
  for (const [xs, zs] of [[[31, 42, 53], [-52, -40, -28, -16, -4, 6, 30, 41, 52, 63]], [[-30, -41, -52], [56, 67, 30, 42, -44, -55]]] as [number[], number[]][]) for (const x of xs) for (const z of zs) { s += 7; const q = Math.sin(s * 12.9898) * 43758.5453, a = q - Math.floor(q), q2 = Math.sin(s * 78.233) * 12543.123, b = q2 - Math.floor(q2); const X = x + (a - .5) * 3, Z = z + (b - .5) * 2.4; if (!free(X, Z) || (x > 50 && z > -24 && z < 4)) continue; r.push([X, Z, Math.round(a * 3) * Math.PI / 2 + (b - .5) * .12, 7 + a * 2.6, 6 + b * 2, 3.2 + (a > .6 ? 2.6 : 0) + b * .6, s]); }
  return r;
})();
/** көшедегі ағаштар [x, z, биіктік, түрі 0 = қарағаш, 1 = терек] */
export const TREES: [number, number, number, number][] = [
  [-9.2, 20.5, 8.2, 0], [9.6, 23, 7.6, 0], [-9.4, -20.8, 7.8, 0], [-43, 14, 9, 0], [-44, -15, 9.5, 0], [-30, 19, 8, 0], [-25, -18.5, 8.4, 0], [-28.5, 49, 8.6, 0], [26, 24.5, 8, 0], [25.5, 12, 8.8, 0], [-22, -35, 8, 0], [24, -25, 9, 0],
  [-46, 4, 13, 1], [-46.5, -5, 14, 1], [-47, 24, 13, 1], [36, 13, 12.5, 1], [37.5, 24, 13.5, 1], [45, 12.8, 12, 1], [46, 24.5, 13, 1], [62, 13.4, 12.6, 1], [63, 24, 13, 1], [72, 13, 12, 1], [-38, -24, 13, 1], [-52, -24.6, 13.6, 1], [-52, -35, 12.6, 1], [25, -60, 13, 1], [-25, -62, 13.4, 1], [30, 72, 13, 1], [-28, 74, 12.4, 1],
];
