// The acting: keys of faces become one living face at frame F. A change is not one switch: eyes go first, then brows, nose and cheeks, the mouth last.
// Life on top (gaze jumps, blinks, breath, small accents, the gallop) comes from hashes of (seed, F): the same frame always gives the same face.
import { FPS, type Face, type FaceName, type Mimic, type V2 } from '../types';
import { CHANNELS, gazeOf, mimicOf, type LiveFace } from './mimic';
import { clamp, lerp } from './face';

export type FaceKey = [number, FaceName | { name: FaceName; m?: Partial<Mimic> }, number?];
export interface ActOpts {
  seed?: number; alive?: number;                 // alive scales all the life on top (default 1)
  breath?: number;                               // breaths per minute (16; a charge: 40)
  ph?: number; gallop?: number;                  // phase of the stride and how hard it throws him
  stride?: number;                               // how far ph goes in one frame (0.07)
  look?: [number, V2][];                         // gaze keys
  heart?: number[];                              // frames of heart beats
  tremble?: number; freeze?: boolean;            // lip and chin quiver; time stands: no blinks or saccades of his own
}
const hsh = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** which event of a jittered train we are in: event n starts at n * step + hash * jit. Returns [n, frames since it] */
function train(F: number, seed: number, step: number, jit: number): [number, number] {
  let n = Math.floor(F / step);
  if (F < n * step + hsh(seed, n) * jit) n--;
  return [n, F - (n * step + hsh(seed, n) * jit)];
}
// when each group of muscles moves, as parts of the change: [start, end], plus frames
const WHEN: Record<string, [number, number, number, number]> = { eye: [0, 0.6, -2, 0], brow: [0, 0.6, 0, 0], nose: [0.2, 0.8, 0, 1], mouth: [0.3, 1, 1, 3] };
const GROUP: Record<string, string> = { lu: 'eye', pu: 'eye', wet: 'eye', bi: 'brow', bo: 'brow', bk: 'brow', nw: 'nose', nf: 'nose', nl: 'nose', ch: 'nose', ll: 'nose', cp: 'nose', pale: 'nose', vein: 'nose' };
const settle = (x: number) => { const t = x - 1; return 1 + 1.7 * t * t * t + 0.7 * t * t; };     // fast attack, about 3 % over, slow settle
const out3 = (x: number) => 1 - (1 - x) ** 3;
const bump = (t: number, up: number, down: number) => (t < 0 || t > up + down ? 0 : t < up ? t / up : 1 - (t - up) / down);

/** how far a hoof's landing has thrown the loose skin at this phase of the stride (units, down is negative); the front right hits hardest */
function jolt(ph: number): [number, number] {
  let jy = 0, hit = 0;
  for (const [l, a] of [[0, 5], [1 / 12, 5.5], [7 / 12, 7.5], [9 / 12, 9]]) {
    const t = (((ph - l) % 1) + 1.0001) % 1;
    if (t < 0.3) { jy -= a * Math.exp(-t * 13) * Math.cos(t * 24); hit += Math.exp(-t * 30); }
  }
  return [clamp(jy, -9, 5), clamp(hit)];
}
/** one muscle (or anything else) over time: keys [frame, value], eased from each to the next, held before the first and after the last */
export function muscle(F: number, keys: [number, number][]): number {
  let i = 0; while (i < keys.length - 1 && F >= keys[i + 1][0]) i++;
  const [f0, a] = keys[i], next = keys[i + 1];
  if (!next || F <= f0) return a;
  const x = clamp((F - f0) / (next[0] - f0));
  return lerp(a, next[1], x * x * (3 - 2 * x));
}

export function act(F: number, keys: FaceKey[], o: ActOpts = {}): LiveFace {
  const list = keys.map(([f, k, d]) => ({ f, d: d ?? 6, face: typeof k === 'string' ? { name: k } as Face : k as Face }));
  const m = { ...mimicOf(list[0].face) };
  let name = list[0].face.name, gaze = gazeOf(list[0].face);
  for (let i = 1; i < list.length; i++) {
    const { f, d, face } = list[i], to = mimicOf(face);
    if (F < f - 4) continue;
    let size = 0; for (const c of CHANNELS) if (c !== 'jx' && c !== 'jy') size = Math.max(size, Math.abs(to[c] - m[c]));
    const eyes = clamp((F - f + 2) / Math.max(1, d * 0.6)), g2 = gazeOf(face);
    gaze = [lerp(gaze[0], g2[0], out3(eyes)), lerp(gaze[1], g2[1], out3(eyes))];
    for (const c of CHANNELS) {
      const group = GROUP[c] ?? 'mouth', [a, b, pre, post] = WHEN[group], t0 = f + a * d + pre, t1 = f + b * d + post;
      const x = clamp((F - t0) / Math.max(1, t1 - t0)), diff = to[c] - m[c];
      let v = m[c] + diff * (c === 'tear' ? clamp((F - f) / d) : group === 'eye' ? out3(x) : settle(x));
      // a small opposite move before a strong change
      if (size > 0.6 && group !== 'eye' && c !== 'tear') v -= diff * 0.09 * Math.sin(Math.PI * clamp((F - (t0 - 3)) / 3));
      m[c] = v;
    }
    if (F >= f) name = face.name;
  }
  const alive = o.alive ?? 1, seed = (o.seed ?? 1) * 13.37, still = !!o.freeze;
  // gaze: keys, and jumps of the eyes (2 frames, held 14-40)
  if (o.look?.length) {
    let p = o.look[0][1];
    for (const [f, q] of o.look) { const x = out3(clamp((F - f) / 3)); p = [lerp(p[0], q[0], x), lerp(p[1], q[1], x)]; }
    gaze = [p[0], p[1]];
  }
  if (!still && alive > 0) {
    const [n, t] = train(F, seed + 1, 27, 13), amp = (o.look ? 0.05 : name === 'resolve' || name === 'cry' || name === 'teeth' || name === 'dread' ? 0.06 : 0.17) * alive;
    const at = (k: number): V2 => [(hsh(seed + 2, k) - 0.5) * 2 * amp, (hsh(seed + 3, k) - 0.5) * amp], x = clamp((t + 1) / 2), a = at(n - 1), b = at(n);
    gaze = [clamp(gaze[0] + lerp(a[0], b[0], x), -1, 1), clamp(gaze[1] + lerp(a[1], b[1], x), -1, 1)];
    // blinks, with the brow and cheek moving a little
    const [bn, bt] = train(F, seed + 4, 84, 46), bk = name === 'dread' ? 0 : [0.55, 1, 0.75, 0.35, 0.12][Math.floor(bt)] ?? 0;   // wide with dread, he does not blink
    if (bk && bn >= 0 && m.lu > -0.9) { m.lu = lerp(m.lu, -1, bk * Math.min(1, alive)); m.bi -= 0.07 * bk; m.bo -= 0.05 * bk; m.ch += 0.1 * bk; }
    // one small accent now and then: jaw pulse, swallow, twitch under an eye, lip pressed
    const [an, at2] = train(F, seed + 5, 84, 40), kind = Math.floor(hsh(seed + 6, an) * 4);
    if (an >= 0) {
      if (kind === 0) m.jw = clamp(m.jw + 0.45 * alive * bump(at2, 3, 8));
      else if (kind === 1) { const k = alive * bump(at2, 4, 6); m.cb = clamp(m.cb + 0.4 * k); m.mp = clamp(m.mp + 0.3 * k); m.jy += 2.2 * k; }
      else if (kind === 2) { const k = alive * bump(at2, 1, 3); m.ll = clamp(m.ll + 0.5 * k); m.ch = clamp(m.ch + 0.25 * k); }
      else m.mp = clamp(m.mp + 0.6 * alive * bump(at2, 3, 12));
    }
  }
  // breath through the nose
  if (alive > 0 && !still) {
    const s = Math.sin(2 * Math.PI * (F * (o.breath ?? 16) / (60 * FPS) + hsh(seed, 9))), k = alive * ((o.breath ?? 16) > 30 ? 1.6 : 1);
    m.nf = clamp(m.nf + 0.13 * k * Math.max(0, s)); m.cp = clamp(m.cp + 0.05 * k * s, -1, 1);
  }
  // every landing of a hoof throws the loose skin down; one side follows the other, moustache and flaps swing on after
  let lag: number | undefined, sw: number | undefined;
  if (o.gallop && o.ph !== undefined) {
    const df = o.stride ?? 0.07, [jy, hit] = jolt(o.ph), g = o.gallop;
    lag = (jolt(o.ph - df * 1.5)[0] - jy) * g;
    sw = m.jy + jolt(o.ph - df * 2)[0] * g;
    m.jy += jy * g; m.jx += jy * g / 3; m.lu -= 0.13 * hit * g; m.ll = clamp(m.ll + 0.2 * hit * g);
  }
  for (const h of o.heart ?? []) { const t = F - h; if (t >= 0 && t < 10) { const k = Math.exp(-t / 3); m.vein = clamp(m.vein + 0.7 * k); m.ll = clamp(m.ll + 0.3 * k); } }
  if (o.tremble) {
    const q = Math.sin(2 * Math.PI * F * 10 / FPS) * o.tremble;
    m.cb = clamp(m.cb + 0.3 * o.tremble + 0.22 * q); m.ml = clamp(m.ml + 0.3 * q, -1, 1); m.jy += q;
  }
  const own = gazeOf({ name });
  return { name, m, look: [gaze[0] - own[0], gaze[1] - own[1]], lag, sw };
}
