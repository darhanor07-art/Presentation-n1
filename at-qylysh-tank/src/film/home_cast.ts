// Small shared helpers of the home and station scenes (s03, s04): one flake or petal placed exactly in front of the lens.
import { hash } from '../lib/geo';
import { seg } from './kit';
import type { Cam, Flurry, V3 } from '../types';

/** a point `d` metres ahead of the lens, x to the right and y up of its axis (metres) */
export function ahead(c: Cam, d: number, x = 0, y = 0): V3 {
  const f = [c.l[0] - c.p[0], c.l[1] - c.p[1], c.l[2] - c.p[2]], n = Math.hypot(...f) || 1; f.forEach((v, i) => (f[i] = v / n));
  let r = [-f[2], 0, f[0]]; const m = Math.hypot(...r) || 1; r = r.map(v => v / m);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return [0, 1, 2].map(i => c.p[i] + f[i] * d + r[i] * x + u[i] * y) as V3;
}

/** ONE piece of a flurry exactly at P. The engine scatters pieces from hashes of the id; here the wind that carries piece 0
 *  to P is solved for (same formula as the flurry layer). `spin` = its own seconds: it turns with them */
export function one(id: string, kind: 'snow' | 'petal', P: V3, spin: number, size = 1, col?: string, op = 1): Flurry {
  let seed = 0; for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) | 0;
  const H = (k: number) => hash(k, seed), speed = 0.7 + 0.6 * H(4), ph = H(5) * 6.283, sway = kind === 'petal' ? 0.16 : 0.08, rate = 0.8 + 1.4 * H(6);
  const t = 1 + Math.max(0, spin), L = 8;
  const s = [Math.sin(t * rate + ph) * sway, Math.sin(t * rate * 1.7 + ph * 2) * sway * 0.4, Math.cos(t * rate * 0.8 + ph) * sway];
  const wind = [0, 1, 2].map(a => (P[a] - H(1 + a) * L - s[a]) / (t * speed)) as V3;
  return { id, kind, n: 1, box: [L / 2, L / 2, L / 2], at: P, t, wind, fall: 0, size, col, op };
}

/** the big flake that turns into the petal (512-546), 0.25 m before the lens: s03 and s04 both draw it, so that it is one thing across the seam */
export function turning(F: number, c: Cam): Flurry[] {
  if (F < 512) return [];
  const u = seg(F, 512, 530, 'out'), P = ahead(c, 0.9 - 0.65 * u, 0.035 * (1 - u), 0.02 * (1 - u)), m = seg(F, 534, 546);
  return [
    ...(m < 1 ? [one('flk:9', 'snow', P, (F - 512) / 30, 2.0 - 0.5 * m, '#FFFFFF', (1 - m) * seg(F, 512, 516))] : []),
    ...(m > 0 ? [one('pet:a', 'petal', P, (F - 540) / 30, 1.5, '#FFE6EC', m)] : []),
  ];
}
