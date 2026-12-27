// One-line helpers for the scenes: hoof clods, dust behind riders and tanks, a shell. All pure functions of world time t (seconds).
//   kicks(id, ride, t)          -> Burst[]  the clods of every hoof that landed in the last 0.9 s (gallop). Spread into spec.bursts
//   dustTrail(id, ride, t)      -> Smoke    the dust a horse or a group leaves behind; spec.smoke
//   treadDust(id, pathFn, t)    -> Smoke    the same behind a tank that stands at pathFn(t)
//   blast(id, pos, t)           -> {bursts, smoke, fx, white, shake}   a shell, t = seconds since it struck
//   moreAir(a, b, ...)          -> one object with the lists of all of them joined
// ride = what ride() of kit.ts takes: {from, yaw, speed, ph0}; t must be the same t that is given to ride().
import { hash } from '../lib/geo';
import type { Burst, FrameSpec, Fx, Smoke, V3 } from '../types';
import { ride, shake, STRIDE } from './kit';

export interface Ride { from: V3; yaw: number; speed: number; ph0?: number }
/** when each hoof of the baked gallop touches down (part of a stride) and where, from the saddle point: x = the animal's left, z = forward */
export const HOOFS = [
  { at: 0.583, x: -0.15, z: -0.66 },   // hind right
  { at: 0.750, x: 0.17, z: 0.10 },     // hind left
  { at: 0.917, x: -0.15, z: 0.88 },    // front right
  { at: 0.083, x: 0.15, z: 0.58 },     // front left
];
const nums = (id: string) => { let h = 0; for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0; return h; };

export function kicks(id: string, o: Ride, t: number, q: { n?: number; since?: number; power?: number } = {}): Burst[] {
  const out: Burst[] = [];
  if (Math.abs(o.speed) < 3) return out;
  const stride = STRIDE.gallop, rate = o.speed / stride, ph0 = o.ph0 ?? 0, f: V3 = [Math.sin(o.yaw), 0, Math.cos(o.yaw)], l: V3 = [Math.cos(o.yaw), 0, -Math.sin(o.yaw)];
  HOOFS.forEach((h, i) => {
    for (let k = Math.floor(ph0 + rate * t - h.at); ; k--) {
      const tk = (k + h.at - ph0) / rate;
      if (t - tk > 0.9 || tk < (q.since ?? -1e9)) break;
      if (tk > t) continue;
      const p = ride(tk, o).pos;
      out.push({ id: `${id}:${i}:${k}`, kind: 'kick', t: t - tk, power: q.power ?? 1, n: q.n, dir: [-f[0], 0, -f[2]],
        pos: [p[0] + f[0] * h.z + l[0] * h.x, p[1] + 0.03, p[2] + f[2] * h.z + l[2] * h.x] });
    }
  });
  return out;
}

export interface DustOpts { width?: number; rise?: number; op?: number; col?: string; life?: number; n?: number; puff?: number; since?: number; wind?: V3 }
function trail(id: string, at: (t: number) => V3, t: number, o: DustOpts, def: Required<Pick<DustOpts, 'width' | 'rise' | 'op' | 'life' | 'n' | 'puff'>>): Smoke {
  const life = o.life ?? def.life, path: V3[] = [];
  // `since`: nothing is raised before that moment (the emitter stood still or was not there)
  const eff = o.since !== undefined ? Math.max(0.01, Math.min(life, t - o.since)) : life;
  const n = Math.max(2, Math.round((o.n ?? def.n) * eff / life));
  for (let i = 0; i <= 24; i++) path.push(at(t - eff * i / 24));
  return { id, kind: 'trail', pos: path[0], size: [o.width ?? def.width, o.rise ?? def.rise, 0], n, puff: o.puff ?? def.puff, t, path, life: eff, op: o.op ?? def.op, col: o.col, wind: o.wind ?? [0.35, 0, 0.1] };
}
/** width = how far to the sides (0.35 a horse, 2 and more for a group, then with more puffs) */
export function dustTrail(id: string, o: Ride, t: number, q: DustOpts = {}): Smoke {
  const back = 1.1, f: V3 = [Math.sin(o.yaw), 0, Math.cos(o.yaw)];
  const wide = q.width ?? 0.35;
  return trail(id, s => { const p = ride(s, o).pos; return [p[0] - f[0] * back, p[1] + 0.05, p[2] - f[2] * back]; }, t, q, { width: wide, rise: 0.5, op: 0.62, life: 2.4, n: Math.round(34 + wide * 6), puff: 0.62 });
}
/** pathFn = where the tank stands at a time; the dust is born behind it at the two tracks */
export function treadDust(id: string, pathFn: (t: number) => V3, t: number, q: DustOpts = {}): Smoke {
  return trail(id, s => { const p = pathFn(s), a = pathFn(s - 0.05); const dx = p[0] - a[0], dz = p[2] - a[2], l = Math.hypot(dx, dz) || 1; return [p[0] - dx / l * 2.6, p[1] + 0.1, p[2] - dz / l * 2.6]; },
    t, q, { width: 1.3, rise: 1.1, op: 0.75, life: 3.2, n: 60, puff: 1.0 });
}

export interface Blast { bursts: Burst[]; smoke: Smoke[]; fx: Fx[]; white: number; shake: V3 }
/** a shell at pos (on the ground), t = seconds since it struck (< 0: nothing). white goes to Look.white (2 frames), shake to Look.shake */
export function blast(id: string, pos: V3, t: number, o: { power?: number; seed?: number; col?: string; wind?: V3 } = {}): Blast {
  const p = o.power ?? 1, seed = o.seed ?? nums(id), out: Blast = { bursts: [], smoke: [], fx: [], white: 0, shake: [0, 0, 0] };
  if (t < 0) return out;
  const [x, y, z] = pos, core = Math.max(0, 1 - t / 0.11);
  out.bursts.push({ id, kind: 'earth', pos, t, power: p, seed });
  out.smoke.push({ id: id + ':dust', kind: 'burst', pos, size: [1.25 * p, 3.1 * p, 1.25 * p], n: Math.round(30 * Math.min(1.5, p)), t, seed, wind: o.wind ?? [0.25, 0.05, 0], col: o.col,
    glow: core > 0 ? [{ p: [x, y + 0.45 * p, z], r: 2.1 * p, col: '#FF8A28', i: 14 * core }, { p: [x, y + 0.2 * p, z], r: 0.9 * p, col: '#FFE9B0', i: 14 * core }] : undefined });
  // a darker root of thrown soil inside the pale dust
  out.smoke.push({ id: id + ':root', kind: 'burst', pos, size: [0.55 * p, 2.0 * p, 0.55 * p], n: 10, puff: 0.5 * p, t, seed: seed + 7, col: '#5E3C44', op: 0.9 * Math.max(0, 1 - t / 2.5) });
  if (t < 0.22) for (let i = 0; i < 3; i++) out.fx.push({ kind: 'spark', pos: [x + (hash(i, seed) - 0.5) * 0.4 * p, y + (0.35 + 0.3 * i) * p, z], u: Math.min(0.99, t / 0.22 + 0.08), s: (2.6 - 0.5 * i) * p, seed: seed + i });
  out.white = t < 2 / 30 - 1e-6 ? 0.75 * (t < 1 / 30 - 1e-6 ? 1 : 0.55) : 0;
  out.shake = shake(t * 30, 0, { amp: 30 * Math.min(1.5, p), hz: 10, dur: 0.5, seed: seed & 255 });
  return out;
}

type Air = Pick<FrameSpec, 'smoke' | 'flurry' | 'bursts' | 'beams' | 'signs' | 'fx'>;
/** joins the lists of partial specs (other fields, like white and shake of a blast, are left to the scene) */
export function moreAir(...specs: (Partial<Air> | null | undefined | false)[]): Air {
  const out: any = {};
  for (const s of specs) if (s) for (const k of ['smoke', 'flurry', 'bursts', 'beams', 'signs', 'fx'] as const) if (s[k]?.length) (out[k] ??= []).push(...(s[k] as any[]));
  return out;
}
