// s04 (2Б) «Одна секунда»: the same blurred picture, darker, for the fob and the formula.
import type { SegmentMod } from '../types';
import { join, seg, tail } from '../film/kit';
import { wrap, mix } from '../film/bridge_men';
import s03 from './s03';
import s02 from './s02';

const A = 480, L = 120;
const module: SegmentMod = {
  id: 's04',
  frame: f => {
    const g = wrap(f, A, L), u = seg(g, 0, 40);
    return { ...tail(s02, g), look: { blur: 24, dim: mix(0.28, 0.55, u), zoom: 1.05 }, ...join(s03, g, { from: 0, to: 0, caps: 12 }) };
  },
};
export default module;
