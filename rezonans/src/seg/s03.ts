// s03 (2А) «Что погубило их?»: the living close-up of s02 goes out of focus behind the title. The picture beneath is exactly s02's loop (120 frames,
// kept by the engine once it is blurred): only `look` changes.
import type { SegmentMod } from '../types';
import { seg, tail } from '../film/kit';
import { wrap, mix } from '../film/bridge_men';
import s02 from './s02';

const A = 120, L = 120;
const module: SegmentMod = {
  id: 's03',
  frame: f => {
    const g = wrap(f, A, L), u = seg(g, 0, 45);
    return { ...tail(s02, g), ...(g > 0 ? { look: { blur: mix(0, 24, u), dim: mix(0, 0.28, u), zoom: mix(1, 1.05, u) } } : {}) };
  },
};
export default module;
