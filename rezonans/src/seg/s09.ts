// 4B, A 376, L 188. The grey swing fades (0-50), the lens moves in (to 96); calm space at the left for frequency text. In time: pushes at
// 110, 204, 298, a gold ring each; 359 he stands at the top. Loop: hang and cheer.
import { faces, join } from '../film/kit';
import { FAM } from '../people/poses_family';
import { PUSH08, girl, palmAt, pushAt, ring, seg, waitX, yardSpec } from '../film/yard_motion';
import { goldArc, highDad, laughing, rightGirl } from '../film/yard_right';
import s08, { CAM08, leftSide, thLeft } from './s08';
import type { Actor, Fx, SegmentMod } from '../types';

const seg09: SegmentMod = {
  id: 's09',
  frame(f) {
    const left = 1 - seg(f, 4, 52);
    const base = yardSpec('s09', f, { left, thL: left > 0 ? thLeft(376 + (f % 188)) : 0, keys: [{ ...CAM08, at: 0 }, { at: 96, p: [-3.8, 2.1, 11], l: [-3.9, 2.15, 0], f: 38, ap: 7 }] });
    const face = f < 345 ? faces(f, [[0, { name: 'laugh', blush: 0.4 }], [47, { name: 'joy', blush: 0.4 }], [96, { name: 'grin' }], [112, { name: 'laugh', blush: 0.4 }], [160, { name: 'grin' }], [208, { name: 'laugh', blush: 0.4 }], [256, { name: 'joy', blush: 0.4 }], [302, { name: 'laugh', blush: 0.4 }]]) : laughing(f, 376);
    const fx: Fx[] = [];
    for (const t of PUSH08) {
      if (f < t || f > t + 30) continue;
      const q = pushAt('s09', t, t, waitX('s08', PUSH08[0]), FAM.ready)!, p = palmAt(q.x, q.y, q.pose);
      fx.push(...ring(f, t, p, 60 + t, 1.5));
      if (f > t + 4) fx.push({ kind: 'ring', pos: p, u: Math.min(0.999, (f - t - 4) / 26), s: 3, seed: 3 });
    }
    const ghosts: Actor[] = left > 0.01 ? leftSide('s09', 376 + f).map(a => ({ ...a, opacity: left, contact: left > 0.6 })) : [];
    return {
      ...base,
      actors: [...ghosts, highDad('s09', f, face), girl('s09', f, rightGirl('s09', f))],
      props: [goldArc('s09', f, 1 - 0.45 * seg(f, 30, 100)),
        ...(left > 0.01 ? [{ id: 'arcL', item: 'yardArcGrey', pos: [-6.4, 3.05, -0.3] as [number, number, number], state: { from: -0.064, to: 0.064, head: thLeft(376 + (f % 188)), k: 0.95 * left }, contact: false }] : [])],
      fx,
      ...join(s08, f, { to: 1, caps: 14 }),
    };
  },
};
export default seg09;
