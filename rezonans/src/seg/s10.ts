// s10 (5А) «Вести?»: 0-100 the flight from the yard up into the evening sky and down out of storm clouds; the lens comes to rest behind the
// commander. His column waits in ranks on the road; before them the open portal of the pylons and the empty bridge, swaying.
import type { Clouds, FrameSpec, SegmentMod, V3 } from '../types';
import { alive, amb, join, seg, tail } from '../film/kit';
import { br, mix, mix3, wrap } from '../film/bridge_men';
import { atRoad, emptyState, flashAt, officer, stand } from '../film/bridge_post';
import s09 from './s09';

const A = 240, L = 120, SWITCH = 54;
export const P10: V3 = [-50.2, 7.55, 0.6], L10: V3 = [-30, 6.0, -0.3];
const bez = (a: V3, b: V3, c: V3, d: V3, u: number): V3 => [0, 1, 2].map(i => (1 - u) ** 3 * a[i] + 3 * (1 - u) ** 2 * u * b[i] + 3 * (1 - u) * u * u * c[i] + u ** 3 * d[i]) as V3;

const module: SegmentMod = {
  id: 's10',
  frame: f => {
    const g = wrap(f, A, L);
    const clouds: Clouds | undefined = g > 8 && g < 100 ? { u: seg(g, 8, 100, 'lin'), dir: g < SWITCH ? 1 : -1, a: 'evening', b: 'storm' } : undefined;
    const caps = join(s09, g, { from: 0, to: 0, caps: 14 });
    if (g < SWITCH) {
      const old = tail(s09, g), k = seg(g, 0, SWITCH + 6, 'in');
      if (g <= 0) return { ...old, ...caps };
      const { p, l } = old.cam;
      return { ...old, cam: { ...old.cam, p: [p[0], p[1] + 5 * k, p[2]], l: [l[0], l[1] + 17 * k, l[2]], fd: old.cam.fd ?? Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]) }, ...(clouds ? { clouds } : {}), ...caps };
    }
    const state = emptyState(amb('s10', g));
    state.flash = flashAt(g, 118) + flashAt(g, 193);
    // out of the clouds fast, then a soft landing behind his shoulder
    const u = 1 - (1 - Math.max(0, Math.min(1, (g - SWITCH) / (132 - SWITCH)))) ** 2.4;
    const p = bez([-64, 26, 5], [-61, 15, 3.6], [-53.5, 7.4, 1], P10, u), l = bez([-42, 9, 0], [-36, 5.5, -0.2], [-31, 6, -0.3], L10, u);
    const b = br(state.ph) * seg(g, A - 1, A + 20);
    p[1] += 0.035 * b; p[2] += 0.03 * b;
    // the lens breathes on while the storm blows
    p[0] += 0.0 * b;
    const spec: FrameSpec = {
      set: 'bridge', state, cam: { p, l, f: mix(46, 42, u), fd: mix(20, 5.5, u), ap: 7 },
      crowd: atRoad(0, state), actors: [officer(alive(stand, 's10', g, 4), false)], ...caps,
    };
    if (clouds) spec.clouds = clouds;
    return spec;
  },
};
export default module;
