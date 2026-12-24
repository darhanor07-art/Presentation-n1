// s12 (5В) «Ритм»: one move. The lens rises over the commander and flies between the pylons, the bridge fills with the whole battalion (a dissolve,
// both pictures through one lens), then the deck rolls, left, right, left, each time farther, and hundreds of men sway with it, together.
import type { FrameSpec, SegmentMod, V3 } from '../types';
import { amb, join, seg, tail, track } from '../film/kit';
import { br, mix, wrap } from '../film/bridge_men';
import { atRoad, officer, onBridge, raise } from '../film/bridge_post';
import s11, { P11 } from './s11';
import { L10 } from './s10';

const A = 360, L = 120;
const P1: V3 = [-30.5, 10.6, 0], L1: V3 = [0, 4.7, 0];
const bez = (a: V3, b: V3, c: V3, d: V3, u: number): V3 => [0, 1, 2].map(i => (1 - u) ** 3 * a[i] + 3 * (1 - u) ** 2 * u * b[i] + 3 * (1 - u) * u * u * c[i] + u ** 3 * d[i]) as V3;

/** the roll of the deck: its swing grows with every turn (the deck's extremes are on the frames 360 - 36 k), and on 360 it hangs */
function rolling(g: number, ph: number): { rl: number; rp: number } {
  const env = track(g, [[0, 0], [72, 0.025, 'lin'], [108, 0.045, 'lin'], [144, 0.075, 'lin'], [180, 0.11, 'lin'], [216, 0.15, 'lin'], [252, 0.19, 'lin'], [288, 0.23, 'lin'], [324, 0.27, 'lin'], [360, 0.3, 'lin']]);
  if (g >= A) return { rl: 0.3 - 0.016 * br(ph), rp: Math.PI / 2 };
  return { rl: env, rp: Math.PI / 2 + Math.PI * (g - A) / 36 };
}

const module: SegmentMod = {
  id: 's12',
  frame: f => {
    const g = wrap(f, A, L), base = amb('s12', g);
    const state = { ...base, ...rolling(g, base.ph), hv: mix(0.1, 0.03, seg(g, 0, 60)), hp: 4 * Math.PI * base.ph, brk: -1, rain: 1, wind: 1.5, flash: 0, hats: 0, calm: 0 };
    const u = seg(g, 0, 84), creep = seg(g, 84, A, 'lin');
    const p = bez(P11, [-46, 9.6, 0.2], [-37.5, 9.4, 0], P1, u), l = bez(L10, [-22, 5.6, -0.2], [-8, 4.6, 0], L1, u);
    p[0] += 0.8 * creep;
    const cam = { p, l, f: mix(42, 36, u), fd: mix(4.6, 26, u), ap: mix(7, 3.4, u) };
    const sabre = officer(raise, true);
    const spec: FrameSpec = { set: 'bridge', state, cam, ...join(s11, g, { from: 0, to: 0, caps: 14 }) };
    if (g <= 0) return { ...tail(s11, g), cam: { ...cam, p: P11, l: L10 }, ...join(s11, g, { from: 0, to: 0, caps: 14 }) };
    spec.crowd = onBridge(state);
    spec.actors = [sabre];
    if (g < 44) {
      // the picture as s11 left it, under the same lens; its own small sway dies away
      const old = tail(s11, g), s = { ...old.state!, rl: (old.state!.rl ?? 0) * (1 - seg(g, 0, 14)) };
      spec.under = { spec: { ...old, state: s, cam, crowd: atRoad(240, s) }, k: 1 - seg(g, 14, 44) };
    }
    return spec;
  },
};
export default module;
