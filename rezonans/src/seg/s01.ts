// s01 (1А) «Анже, 1850»: the drone comes down toward the battalion that crosses the bridge in the storm. A column without beginning or end.
import type { Cam, SegmentMod, V3 } from '../types';
import { amb, seg } from '../film/kit';
import { br, marching, mix3, s01State, wrap, mix } from '../film/bridge_men';

export const A = 360, L = 120;
const P0: V3 = [-34, 25, 66], P1: V3 = [-10, 13.5, 41];
const L0: V3 = [4, 6, -4], L1: V3 = [4, 6.4, 0];

/** the drone: one eased move, at rest on frame 360; afterwards it only hangs in the wind */
export function cam01(g: number, ph: number): Cam {
  const u = seg(g, 0, A, (g / A) < 0 ? 'io' : 'lin');
  const e = u * u * (3 - 2 * u) * 0.55 + (1 - Math.cos(Math.PI * u)) / 2 * 0.45;
  const p = mix3(P0, P1, e), l = mix3(L0, L1, e);
  const b = br(ph) * seg(g, A - 1, A + 30);
  p[0] += 0.22 * b; p[1] += 0.16 * b;
  return { p, l, f: 38, roll: mix(0.008, 0, e), fd: Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]), ap: 8 };
}

const module: SegmentMod = {
  id: 's01',
  frame: f => {
    const g = wrap(f, A, L), state = s01State(g, amb('s01', f));
    return { set: 'bridge', state, cam: cam01(g, state.ph), crowd: marching(g, state) };
  },
};
export default module;
