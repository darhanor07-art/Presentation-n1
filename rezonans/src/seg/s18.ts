// 8B, A 188, L 188. The same hang. The lens glides (0-170) until swing and girl stand as rimmed shapes against the low sun, right of the
// middle; calm sky at the left for the last title (60). She lets her arms down (24-60) and just watches him.
import { alive, blink, faces, join, poses } from '../film/kit';
import { FAM } from '../people/poses_family';
import { father, fatherPose, girl, seg, waitX, yardSpec } from '../film/yard_motion';
import { cheer, laughing } from '../film/yard_right';
import s17, { H_END } from './s17';
import type { SegmentMod } from '../types';

const seg18: SegmentMod = {
  id: 's18',
  frame(f) {
    const base = yardSpec('s18', f, { h: H_END, keys: [
      { at: 0, p: [0.35, 1.55, 8.2], l: [-0.05, 1.85, 0], f: 40, ap: 7 },
      { at: 176, p: [2.3, 0.95, 9.8], l: [-2.35, 2.2, 0.8], f: 40, ap: 7 },
    ] });
    const x = waitX('s08', 110);
    const c = cheer('s18', f, x);
    const watch = alive(FAM.lookUp, 's18', f, 2);
    const pose = f >= 66 ? watch : poses(f, [{ at: 0, pose: c.pose }, { at: 30, pose: c.pose }, { at: 56, pose: FAM.girlStand, hit: 22, wind: 0 }, { at: 66, pose: watch, hit: 8, wind: 0 }]);
    const face = f < 28 ? c.face : faces(f, [[28, { name: 'smile', look: [1, 0.4] }]]);
    if (f >= 28) face.blink = blink('s18', f, 3);
    const rim = seg(f, 20, 160);
    let dad = fatherPose('s17', 658);
    dad = { ...dad, tilt: dad.tilt - 0.12, head: [dad.head[0], dad.head[1] + 3] };
    const dface = f < 34 ? laughing(f, 188) : faces(f, [[34, { name: 'content' }]]);
    const dadA = father('s18', f, dface, { pose: dad });
    const girlA = girl('s18', f, { x, y: (c.y ?? 0) * (1 - seg(f, 24, 40)), pose, face, wind: 0.12 });
    return {
      ...base,
      actors: [{ ...dadA, dim: 1 - 0.42 * rim }, { ...girlA, dim: 1 - 0.42 * rim }],
      lights: { ...base.lights, sun: { ...base.lights!.sun, rim: 3.6 + 0.4 * rim } },
      ...join(s17, f, { to: 1, caps: 14 }),
    };
  },
};
export default seg18;
