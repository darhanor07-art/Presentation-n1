// 4A, A 376, L 188. The two swings. He swings on high (pushes at 110, 204, 298); the lens draws back (0-90) and finds the same father and
// girl on the other branch, washed grey: she pushes just as hard, at random, and he hardly moves. Gold arc wide, grey arc tiny.
// 96 / 112 the labels, 300 РЕЗОНАНС (overlay). Loop: the good one hangs at the top; the grey one goes on, hopelessly.
import { alive, blink, faces, join, poses } from '../film/kit';
import { FAM, swing } from '../people/poses_family';
import { SWING_L, SWING_R } from '../lib/swing';
import { DEG, PUSH08, contactX, father, girl, palmAt, pushAt, reach, ring, seg, stepping, waitX, yardSpec } from '../film/yard_motion';
import { goldArc, highDad, laughing, rightGirl } from '../film/yard_right';
import s07 from './s07';
import type { CamKey } from '../film/kit';
import type { Actor, Fx, Pose, SegmentMod } from '../types';

export const CAM08: CamKey = { at: 90, p: [-3.2, 2.0, 11.3], l: [-3.2, 1.85, 0], f: 38, ap: 6 };
const HOME = -6.4 - 1.22;
const low = reach(0.05, 0);
// her tries on the left: [frame, how hard]. The last three come round every loop
const TRIES = [64, 101, 152, 181, 236, 259, 309, 342], AGAIN = [33, 68, 139];

/** the other swing: a few degrees, never building */
export const thLeft = (f: number) => (2.6 + 1.1 * Math.sin((2 * Math.PI * 3 * f) / 188)) * Math.cos((2 * Math.PI * f) / 94 + 1.3) * DEG;

export function leftSide(id: string, f: number): Actor[] {
  const g = f < 376 ? f : 376 + ((f - 376) % 188);
  const a = thLeft(g) * seg(g, 0, 30);
  const dadPose = swing(a / (3.7 * DEG), 0.06);
  const times = [...TRIES, ...AGAIN.map(t => 376 + t), ...AGAIN.map(t => 564 + t)];
  let t = -999;
  for (const v of times) if (v <= g + 8 && v > t) t = v;
  const d = g - t;
  // wait, lunge, shove at him, reel back
  const keys = t < 0 ? [{ at: 0, pose: FAM.ready }] : [
    { at: t - 8, pose: FAM.ready }, { at: t, pose: low, hit: 4, wind: 4 }, { at: t + 6, pose: reach(0.05, 1), hit: 4, wind: 0 },
    { at: t + 14, pose: (times.indexOf(t) % 2 ? FAM.bumped : FAM.fists) as Pose, hit: 6, wind: 0 }, { at: t + 24, pose: FAM.ready, hit: 6, wind: 0 },
  ];
  const at = (h: number): number => {
    if (t < 0) return HOME;
    const touch = contactX(low, 0, thLeft(t + Math.min(7, Math.max(0, h - t))), dadPose, SWING_L);
    const go = seg(h, t - 7, t), back = seg(h, t + 8, t + 19);
    return HOME + (touch - HOME) * go * (1 - back);
  };
  let pose: Pose = poses(g, keys);
  if (d > 16 || d < -7) pose = alive(pose, 's08', f, 9);
  pose = stepping(pose, at(g), at(g + 0.5) - at(g - 0.5));
  const gray = { gray: 0.85, tint: '#7F8DB0' };
  const face = faces(d, [[-99, { name: 'focus', look: [1, 0.1] }], [-3, { name: 'effort' }], [10, { name: times.indexOf(t) % 2 ? 'pant' : 'angry', look: [1, -0.1] }], [20, { name: 'focus', look: [1, 0.1] }]]);
  const dad = father(id, f, { name: 'content', blink: blink(id, f, 12) }, { pivot: SWING_L, thRad: a, pose: dadPose });
  return [{ ...dad, id: 'dadL', ...gray }, girl(id, f, { x: at(g), pose, face, wind: 0.05 }, { id: 'girlL', ...gray })];
}

const seg08: SegmentMod = {
  id: 's08',
  frame(f) {
    const base = yardSpec('s08', f, { thL: thLeft(f < 376 ? f : 376 + ((f - 376) % 188)) * seg(f, 0, 30), keys: [{ at: 0, p: [0.45, 1.7, 7.5], l: [0.05, 1.78, 0], f: 40, ap: 7 }, CAM08] });
    const face = f < 345 ? faces(f, [[0, { name: 'laugh', blush: 0.4 }], [47, { name: 'joy', blush: 0.4 }], [96, { name: 'grin' }], [112, { name: 'laugh', blush: 0.4 }], [160, { name: 'grin' }], [208, { name: 'laugh', blush: 0.4 }], [256, { name: 'joy', blush: 0.4 }], [302, { name: 'laugh', blush: 0.4 }]]) : laughing(f, 376);
    const fx: Fx[] = [];
    for (const t of PUSH08) {
      if (f < t || f > t + 20) continue;
      const q = pushAt('s08', t, t, waitX('s08', PUSH08[0]), FAM.ready)!;
      fx.push(...ring(f, t, palmAt(q.x, q.y, q.pose), 50 + t, 1.5));
    }
    const grey = seg(f, 64, 100);
    let lf = 0, lt = 0;
    for (let g = 0; g <= Math.min(f, 188); g += 4) { lf = Math.min(lf, thLeft(g)); lt = Math.max(lt, thLeft(g)); }
    return {
      ...base,
      actors: [...leftSide('s08', f), highDad('s08', f, face), girl('s08', f, rightGirl('s08', f))],
      props: [goldArc('s08', f, seg(f, 20, 60)),
        { id: 'arcL', item: 'yardArcGrey', pos: [SWING_L[0], SWING_L[1], -0.3], state: { from: lf, to: lt, head: thLeft(f < 376 ? f : 376 + ((f - 376) % 188)), k: 0.95 * grey }, contact: false }],
      fx,
      pts: { labL: [SWING_L[0] - 0.2, -0.35, 0.4], labR: [SWING_R[0] - 0.2, -0.35, 0.4] },
      ...join(s07, f, { to: 1, caps: 14 }),
    };
  },
};
export default seg08;
