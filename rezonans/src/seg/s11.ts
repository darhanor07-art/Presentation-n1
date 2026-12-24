// s11 (5Б) «Сбить шаг!»: the same place, a slow push-in under the formula. f 146 the sabre goes up, f 156 the column sets off onto the bridge,
// every man in his own rhythm; by the end they hang mid-stride in slow motion.
import type { FrameSpec, SegmentMod, V3 } from '../types';
import { alive, amb, join, poses, seg } from '../film/kit';
import { br, mix3, wrap } from '../film/bridge_men';
import { atRoad, emptyState, flashAt, officer, raise, stand } from '../film/bridge_post';
import s10, { L10, P10 } from './s10';

const A = 240, L = 120;
export const P11: V3 = [-49.35, 7.45, 0.4];

const module: SegmentMod = {
  id: 's11',
  frame: f => {
    const g = wrap(f, A, L), state = emptyState(amb('s11', g));
    state.flash = flashAt(g, 148);
    const u = seg(g, 0, A, 'io'), p = mix3(P10, P11, u);
    const b = br(state.ph) * seg(g, A - 1, A + 20);
    p[1] += 0.03 * b; p[2] += 0.025 * b;
    const pose = poses(g, [{ at: 0, pose: stand }, { at: 134, pose: stand }, { at: 151, pose: raise, hit: 7, wind: 9 }]);
    const spec: FrameSpec = {
      set: 'bridge', state, cam: { p, l: L10, f: 42, fd: 5.5 - 0.9 * u, ap: 7 },
      crowd: atRoad(g, state), actors: [officer(alive(pose, 's11', g, 4), g >= 140)], ...join(s10, g, { from: 0, to: 0, caps: 10 }),
    };
    return spec;
  },
};
export default module;
