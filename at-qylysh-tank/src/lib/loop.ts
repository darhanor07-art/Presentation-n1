// The living loop. When the action of a slide is over, the picture goes on breathing in a loop of T seconds (state.T) and state.ph runs 0..1
// through it, again and again; it runs the same way during the action. EVERYTHING ambient (wind, water, rain, flames, clouds, fireflies)
// must be a function of these two only and must come back to itself at ph = 1: use the helpers below, never state.t.
import type { State } from '../types';

export interface Clock { ph: number; T: number }
export const TAU = Math.PI * 2;
export const clock = (s: State): Clock => ({ ph: s.ph ?? (((s.t ?? 0) / (s.T ?? 4)) % 1), T: s.T ?? 4 });
export const frac = (x: number) => x - Math.floor(x);
/** how many whole turns of about `period` seconds fit in the loop (at least one) */
export const turns = (c: Clock, period: number) => Math.max(1, Math.round(c.T / period));
/** a sine of about `period` seconds, -1..1; `off` = offset in turns */
export const cyc = (c: Clock, period: number, off = 0) => Math.sin(TAU * (turns(c, period) * c.ph + off));
/** a saw 0..1 of about `period` seconds: the life of a drop, a spark, a ring; `off` = offset in turns */
export const saw = (c: Clock, period: number, off = 0) => frac(turns(c, period) * c.ph + off);
/** wind: a few sines of different speeds, about -1..1 */
export const gust = (c: Clock, off = 0) => 0.55 * cyc(c, 4, off) + 0.3 * cyc(c, 2, off * 1.7 + 0.13) + 0.15 * cyc(c, 1.3, off * 2.3 + 0.41);
/** something that drifts for ever (clouds, mist, foam) without a seam: draw it twice, displaced by `d` x speed, and mix by `w`.
 *  Two layers half a loop apart, each fades out before it jumps back. */
export const drift = (c: Clock): { d0: number; d1: number; w0: number; w1: number } => {
  const a = c.ph, b = frac(c.ph + 0.5), w = 1 - Math.abs(2 * a - 1);
  return { d0: a - 0.5, d1: b - 0.5, w0: w, w1: 1 - w };
};
