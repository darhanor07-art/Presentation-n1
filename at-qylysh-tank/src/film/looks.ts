// The light of every chapter in one place: where the sun stands, how strong it is, the violet fill, the haze, the grade (PLAN.md, chapter 6).
// Sets take their first state from here, scenes blend chapters with mixCh() and aim the shadow of the sun with sunAt().
import type { Grade, Look, Pal, SetLight, V3 } from '../types';
export type SkyName = 'battle' | 'ash' | 'sunset' | 'dusk' | 'dawn' | 'winter' | 'spring' | 'today' | 'seasons';
/** the number a scene hands to a set as state.sky / state.sky2 */
export const SKIES: SkyName[] = ['battle', 'ash', 'sunset', 'dusk', 'dawn', 'winter', 'spring', 'today', 'seasons'];
export const skyNo = (n: SkyName) => SKIES.indexOf(n);
/** where the sun stands in each painted plate: u across the full turn, degrees above the horizon (tools/bake/plates.py) */
export const PLATE: Record<SkyName, { u: number; el: number }> = { battle: { u: 0.6052, el: 8 }, ash: { u: 0.4699, el: 28.5 }, sunset: { u: 0.6337, el: 4.1 }, dusk: { u: 0.5993, el: 6 }, dawn: { u: 0.6009, el: 3 }, winter: { u: 0.5839, el: 22 }, spring: { u: 0.6006, el: 43.1 }, today: { u: 0.6372, el: 12.8 }, seasons: { u: 0.6006, el: 51 } };
/** turn of a sky dome (a SphereGeometry seen from inside, untouched uv) that puts the painted sun over the lamp */
export const skyTurn = (n: SkyName, sun: V3) => Math.atan2(sun[0], sun[2]) - Math.atan2(-Math.cos(PLATE[n].u * 2 * Math.PI), Math.sin(PLATE[n].u * 2 * Math.PI));

export interface Chapter { sky: SkyName; sun: V3; col: string; E: number; rim: number; pal: Pal; grade: Grade; look: Look }   // sun = direction TO the sun; E = illuminance
const P = (p: Partial<Pal>): Pal => ({ bg: '#cdb58c', hemiTop: '#8C98FF', hemiBot: '#6A588C', hemi: 1.2, amb: '#DCDCFF', ambI: 0.5, level: 1.2, expo: 1, bloom: 0.28, ...p });
export const CH = {
  // the charge: the sun low ahead and to the left, everything backlit, faces lit, gold haze, blue-violet shade
  battle: { sky: 'battle', sun: [-0.55, 0.32, -0.77], col: '#FFD49A', E: 6.6, rim: 1.7, pal: P({ hemi: 1.45, fog: '#E2B985', fogNear: 28, fogFar: 300 }),
    grade: { sat: 1.08, con: 1.08, split: ['#2A1E5A', '#FFC070', 0.18] }, look: { vig: 0.42, grain: 0.35, rays: 0.55, flare: 0.35, dirt: 0.3, ca: 1.2 } },
  freeze: { sky: 'battle', sun: [-0.55, 0.32, -0.77], col: '#FFE2BC', E: 6.2, rim: 1.9, pal: P({ hemi: 1.6, hemiTop: '#96A6FF', fog: '#D6BFA2', fogNear: 28, fogFar: 300 }),
    grade: { sat: 0.68, con: 1.05, split: ['#2C2A62', '#EAD9C0', 0.2] }, look: { vig: 0.5, grain: 0.3, rays: 0.5, flare: 0.2, dirt: 0.22, ca: 1.6 } },
  // Aqmola, a winter afternoon: honey sun from the side, blue snow shade
  winter: { sky: 'winter', sun: [0.80, 0.36, 0.42], col: '#FFD6A0', E: 5.4, rim: 1.3, pal: P({ bg: '#C9D3EA', hemi: 1.55, hemiTop: '#90A6FF', hemiBot: '#8E90CC', amb: '#D6DEFF', ambI: 0.55, level: 1.15, bloom: 0.32, fog: '#CBD5EC', fogNear: 16, fogFar: 170 }),
    grade: { sat: 1.04, con: 1.05, split: ['#22306E', '#FFE0A8', 0.16] }, look: { vig: 0.36, grain: 0.3, rays: 0.2, dirt: 0.12 } },
  // the light has left the square
  winterOut: { sky: 'winter', sun: [0.80, 0.36, 0.42], col: '#8FA0E8', E: 0.35, rim: 0.7, pal: P({ bg: '#39457E', hemi: 0.72, hemiTop: '#5468D8', hemiBot: '#2E2E6A', amb: '#8E9CF0', ambI: 0.2, level: 0.8, bloom: 0.5, fog: '#3E4A86', fogNear: 12, fogFar: 120 }),
    grade: { sat: 1.0, con: 1.1, split: ['#141C54', '#FFE2B0', 0.2] }, look: { vig: 0.6, grain: 0.35 } },
  spring: { sky: 'spring', sun: [-0.58, 0.62, 0.53], col: '#FFF0CE', E: 7.4, rim: 0.7, pal: P({ bg: '#DCE8F0', hemi: 1.25, hemiBot: '#8A9A78', level: 1.3, bloom: 0.2, fog: '#DCE8F0', fogNear: 26, fogFar: 260 }),
    grade: { sat: 1.1, con: 1.03, split: ['#4A4A8C', '#FFF2DC', 0.1] }, look: { vig: 0.28, grain: 0.25, rays: 0.15 } },
  // the tanks come out of the sunset
  sunset: { sky: 'sunset', sun: [-0.35, 0.16, -0.92], col: '#FFAE6C', E: 5.0, rim: 2.2, pal: P({ bg: '#C98A78', hemi: 1.1, hemiTop: '#9A86E8', hemiBot: '#6A4A86', amb: '#C8B4FF', ambI: 0.42, level: 1.1, bloom: 0.42, fog: '#F0A070', fogNear: 22, fogFar: 260 }),
    grade: { sat: 1.12, con: 1.08, split: ['#2E1A5E', '#FF9A58', 0.2] }, look: { vig: 0.45, grain: 0.32, rays: 0.5, flare: 0.4, ca: 1 } },
  dawn: { sky: 'dawn', sun: [0.20, 0.10, -0.97], col: '#FFB79A', E: 2.6, rim: 2.4, pal: P({ bg: '#5A62A8', hemi: 1.05, hemiTop: '#7A88F0', hemiBot: '#4A3E80', amb: '#B8B4FF', ambI: 0.42, level: 0.95, bloom: 0.42, fog: '#8E86C4', fogNear: 7, fogFar: 95 }),
    grade: { sat: 1.02, con: 1.06, split: ['#1E2268', '#FFB8A8', 0.18] }, look: { vig: 0.45, grain: 0.36, rays: 0.35 } },
  ash: { sky: 'ash', sun: [-0.28, 0.50, -0.82], col: '#FFF1DC', E: 2.8, rim: 1.2, pal: P({ bg: '#BDB2B4', hemi: 1.5, hemiTop: '#B4B0D8', hemiBot: '#8C84A4', amb: '#DCD8F0', ambI: 0.6, level: 1.0, bloom: 0.3, fog: '#BDB2B4', fogNear: 5, fogFar: 125 }),
    grade: { sat: 0.44, con: 1.04, split: ['#3A3450', '#F0E4D4', 0.22] }, look: { vig: 0.4, grain: 0.42, rays: 0.12 } },
  // the last light on the horizon; the visible light of the scene are the headlamps
  dusk: { sky: 'dusk', sun: [0.62, 0.10, -0.78], col: '#FF9A78', E: 0.75, rim: 1.6, pal: P({ bg: '#2A2E6A', hemi: 0.72, hemiTop: '#4652CC', hemiBot: '#2A1E50', amb: '#A89CFF', ambI: 0.3, level: 0.85, bloom: 0.5, fog: '#3E3C7C', fogNear: 10, fogFar: 170 }),
    grade: { sat: 1.05, con: 1.1, split: ['#101650', '#FFB060', 0.16] }, look: { vig: 0.5, grain: 0.4, flare: 0.6 } },
  seasons: { sky: 'seasons', sun: [-0.45, 0.55, 0.70], col: '#FFE6BE', E: 5.6, rim: 0.9, pal: P({ bg: '#CDC8CE', hemi: 1.3, level: 1.2, bloom: 0.24, fog: '#D2CCD0', fogNear: 14, fogFar: 200 }),
    grade: { sat: 0.98, con: 1.05, split: ['#2E3066', '#FFE8C4', 0.14] }, look: { vig: 0.4, grain: 0.32 } },
  today: { sky: 'today', sun: [0.55, 0.60, 0.58], col: '#FFF4DC', E: 7.8, rim: 0.6, pal: P({ bg: '#CFE2F0', hemi: 1.25, hemiTop: '#8CB4FF', hemiBot: '#7A9A70', amb: '#E0E8FF', level: 1.35, bloom: 0.14, fog: '#CFE2F0', fogNear: 60, fogFar: 640 }),
    grade: { sat: 1.12, con: 1.03, split: ['#2A4A7A', '#FFF8E8', 0.06] }, look: { vig: 0.2, grain: 0.18 } },
} satisfies Record<string, Chapter>;
export type ChName = keyof typeof CH;

const lp = (a: number, b: number, k: number) => a + (b - a) * k, l3 = (a: V3, b: V3, k: number): V3 => [lp(a[0], b[0], k), lp(a[1], b[1], k), lp(a[2], b[2], k)];
const rgb = (c: string) => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), hex = (v: number[]) => '#' + v.map(x => Math.round(Math.min(1, Math.max(0, x)) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
export const mixCol = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lp(v, y[i], k))); };
/** two chapters blended: light, haze and grade. The sky plates blend in the set (state.sky, sky2, skyK) */
export const mixCh = (a: Chapter, b: Chapter, k: number): Chapter => {
  if (k <= 0) return a; if (k >= 1) return b;
  const p: any = {}, g: any = {}, o: any = {}; for (const q of Object.keys(a.pal) as (keyof Pal)[]) { const u = a.pal[q] as any, v = (b.pal[q] ?? u) as any; p[q] = typeof u === 'string' ? mixCol(u, v, k) : lp(u, v, k); }
  for (const q of ['sat', 'con'] as const) g[q] = lp(a.grade[q] ?? 1, b.grade[q] ?? 1, k); const s = a.grade.split!, t = b.grade.split!; g.split = [mixCol(s[0], t[0], k), mixCol(s[1], t[1], k), lp(s[2], t[2], k)];
  for (const q of new Set([...Object.keys(a.look), ...Object.keys(b.look)])) o[q] = lp((a.look as any)[q] ?? 0, (b.look as any)[q] ?? 0, k);
  return { sky: k < 0.5 ? a.sky : b.sky, sun: l3(a.sun, b.sun, k), col: mixCol(a.col, b.col, k), E: lp(a.E, b.E, k), rim: lp(a.rim, b.rim, k), pal: p, grade: g, look: o };
};
/** the sun lamp of a chapter; its shadow covers `r` metres round `aim`: tight for close shots, wide for wides */
export const sunAt = (c: Chapter, aim: V3 = [0, 0, 0], r = 14): SetLight => { const n = 120 / Math.hypot(...c.sun); return { id: 'sun', sun: true, pos: [aim[0] + c.sun[0] * n, aim[1] + c.sun[1] * n, aim[2] + c.sun[2] * n], target: aim, col: c.col, i: c.E, shadow: true, rim: c.rim, sh: { r, size: 2048, nb: 0.03 } }; };
/** what a frame of a chapter needs: `{ ...air(CH.battle, aim, 12), ... }` gives pal, lights.sun and look with the grade; own look values are added on top */
export const air = (c: Chapter, aim: V3 = [0, 0, 0], r = 14, look: Look = {}) => ({ pal: c.pal, lights: { sun: sunAt(c, aim, r) }, look: { ...c.look, grade: c.grade, ...look } });
