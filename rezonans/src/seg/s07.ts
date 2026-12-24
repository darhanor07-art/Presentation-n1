// 3V, A 564, L 188. In time. Pushes at the rear turning points 94, 188, 282, 376, 470: the swing goes 3, 9, 17, 26, 34, 42 degrees.
// She counts (two nods), stands stock still, one push; he: calm, eyebrows up (200), startled (290), laughing (390). 517 the top,
// time slows (stands by 531); she jumps for joy (505, 532). Loop: he hangs at the top, she cheers on tiptoe.
import { alive, blink, faces, join } from '../film/kit';
import { FAM } from '../people/poses_family';
import { blend } from '../people/pose';
import { PUSH07, father, fatherPose, girl, palmAt, pushAt, ring, ropePts, seg, stepping, track, waitX, yardSpec } from '../film/yard_motion';
import { cheer, laughing } from '../film/yard_right';
import s06, { CAM06 } from './s06';
import type { Face, Fx, Pose, SegmentMod } from '../types';

const WAIT = [...PUSH07.map(t => waitX('s07', t)), waitX('s08', 110)];

function theGirl(f: number) {
  // where she stands: after each push she steps back as far as the next arc needs
  const base = (g: number) => PUSH07.reduce((x, t, i) => x + (WAIT[i + 1] - WAIT[i]) * seg(g, t + 16, t + 46), WAIT[0]);
  let x = base(f), y = 0;
  const watch: Pose = alive(FAM.ready, 's07', f, 3);
  let pose = watch;
  PUSH07.forEach((t, i) => {
    const q = pushAt('s07', f, t, WAIT[i], watch);
    if (q) { x = f > t + 13 ? base(f) : q.x; y = q.y; pose = q.pose; }
    // she counts the beat
    for (const n of [t - 47, t - 26]) {
      const u = (f - n) / 10;
      if (u > 0 && u < 1) pose = { ...pose, head: [pose.head[0], pose.head[1] - 9 * Math.sin(Math.PI * u)], sq: pose.sq + 0.05 * Math.sin(Math.PI * u) };
    }
  });
  if (!PUSH07.some(t => f > t - 12 && f < t + 14)) pose = stepping(pose, x, base(f + 0.5) - base(f - 0.5));
  // joy: two jumps, then on tiptoe
  if (f > 486) {
    const c = cheer('s07', f, x), k = seg(f, 496, 506);
    const hop = (t: number) => (f > t && f < t + 22 ? 0.3 * Math.sin((Math.PI * (f - t)) / 22) : 0);
    const j = hop(505) + hop(532);
    const sq = Math.max(0, 1 - Math.abs(f - 501) / 6) + Math.max(0, 1 - Math.abs(f - 529) / 5);
    pose = blend(pose, blend(c.pose, FAM.jumpUp, Math.min(1, j / 0.15)), k);
    pose = { ...pose, sq: pose.sq + 0.16 * Math.min(1, sq), hip: [pose.hip[0], pose.hip[1] - 12 * Math.min(1, sq)] };
    const end = seg(f, 550, 564);
    y = j + (c.y ?? 0) * end;
  }
  const marks: [number, Face][] = [[0, { name: 'focus', look: [1, 0.1] }]];
  for (const [i, t] of PUSH07.entries()) marks.push([t - 3, { name: 'effort' }], [t + 10, { name: (['hopeful', 'smile', 'grin', 'grin', 'joy'] as const)[i], look: [1, 0.2 + 0.12 * i] }], [t + 44, { name: i < 3 ? 'focus' : 'smile', look: [1, 0.15] }]);
  marks.push([492, { name: 'joy' }]);
  let face = faces(f, marks.filter(m => m[0] < 500 || m[1].name === 'joy').sort((a, b) => a[0] - b[0]));
  if (f >= 548) face = cheer('s07', f, x).face;
  if (face.name !== 'effort' && face.name !== 'joy' && face.name !== 'laugh') face.blink = blink('s07', f, 4, PUSH07.map(t => [t - 30, t + 12] as [number, number]));
  return { x, y, pose, face, wind: f > 486 ? cheer('s07', f, x).wind : undefined };
}

const seg07: SegmentMod = {
  id: 's07',
  frame(f) {
    const base = yardSpec('s07', f, { keys: [
      { at: 0, ...CAM06 }, { at: 90, p: [0.55, 1.46, 5.9], l: [0.28, 1.5, 0], f: 38, ap: 7 },
      { at: 500, p: [0.45, 1.7, 7.5], l: [0.05, 1.78, 0], f: 40, ap: 7 },
    ] });
    const g = theGirl(f);
    let face = faces(f, [
      [0, { name: 'content' }], [70, { name: 'calm', look: [0.4, 0.2] }], [106, { name: 'calm', look: [-0.7, -0.4], brow: 3 }], [130, { name: 'content' }],
      [197, { name: 'calm', look: [-0.6, -0.5], brow: 9 }], [230, { name: 'notbad', look: [0.6, 0], brow: 5 }], [291, { name: 'startled' }],
      [318, { name: 'wonder', look: [-0.8, -0.4] }], [346, { name: 'grin' }], [386, { name: 'laugh' }],
    ]);
    if (f >= 564) face = laughing(f, 564);
    else if (face.name === 'calm' || face.name === 'wonder') face.blink = blink('s07', f, 7);
    let dad = fatherPose('s07', f);
    const laugh = track(f, [[386, 0], [396, 1]]);
    dad = { ...dad, tilt: dad.tilt - 0.12 * laugh, head: [dad.head[0], dad.head[1] + 3 * laugh] };
    const fx: Fx[] = [];
    PUSH07.forEach((t, i) => {
      if (f < t || f > t + 20) return;
      const q = pushAt('s07', t, t, WAIT[i], FAM.ready)!;
      fx.push(...ring(f, t, palmAt(q.x, q.y, q.pose), 31 + i, 0.8 + 0.12 * i));
    });
    for (const [t, x] of [[527, 1], [545, 2]]) if (f > t && f < t + 16) fx.push({ kind: 'puff', pos: [g.x, 0.02, 0.15], u: (f - t) / 16, s: 1, seed: 40 + x });
    return {
      ...base,
      actors: [father('s07', f, face, { pose: dad }), girl('s07', f, g)],
      fx,
      pts: f < 14 ? ropePts('s07', f) : undefined,
      ...join(s06, f, { to: 1, caps: 14 }),
    };
  },
};
export default seg07;
