// The lens in space, shared by s14 and s15: the wide view of the hanging Earth, and the near view where the arc between our two dots
// lies just under the planet's edge, so that the waves stand up against the dark.
import type { Cam, V3 } from '../types';
import { add, mul, norm, OURS_MID, slerp } from '../sets/earth_geo';

export const WIDE: Cam = { p: [0, 0, 34], l: [0, 0, 0], f: 36, fd: 25, ap: 1 };

/** beta = how far (radians) the lens has swung south from above the arc, dist = from the planet's centre, look = height of the aim over the ground */
export function near(beta: number, dist: number, look: number, fov: number): Cam {
  const m = OURS_MID, a = Math.atan2(m[1], m[2]) - beta, h = Math.hypot(m[1], m[2]);
  const c = norm([m[0], Math.sin(a) * h, Math.cos(a) * h]);
  return { p: mul(c, dist), l: mul(m, 10 + look), f: fov, fd: dist - 10, ap: 1.6 };
}
/** between two lenses in space: the place turns round the planet (never through it) */
export function swing(a: Cam, b: Cam, u: number): Cam {
  const len = (v: V3) => Math.hypot(...v), mix = (x: number, y: number) => x + (y - x) * u;
  const p = mul(slerp(norm(a.p), norm(b.p), u), mix(len(a.p), len(b.p)));
  return { p, l: add(a.l, mul(add(b.l, mul(a.l, -1)), u)), f: mix(a.f, b.f), fd: mix(a.fd!, b.fd!), ap: mix(a.ap!, b.ap!) };
}
