// The girl at the right swing while it is high: the end of s07, then s08 and s09 (one and the same motion).
import { clock } from '../lib/loop';
import { FAM } from '../people/poses_family';
import { blend } from '../people/pose';
import { alive, amb, blink, faces } from './kit';
import { SWING_R } from '../lib/swing';
import { DEG, PUSH08, father, fatherPose, pushAt, seg, stepping, th, waitX, type GirlState } from './yard_motion';
import type { Actor, Face, Pose, Prop } from '../types';

/** the joy of the loop: on tiptoe, arms up, bobbing and laughing */
export function cheer(id: string, f: number, x: number): GirlState {
  const c = clock(amb(id, f)), b = Math.abs(Math.sin(Math.PI * c.ph * 8));
  const p: Pose = blend(FAM.tiptoe, FAM.jumpUp, 0.18 * b);
  return { x, y: 0.035 * b, pose: { ...p, tilt: p.tilt + 0.06 * Math.sin(2 * Math.PI * c.ph * 4) },
    face: { name: c.ph % 0.5 < 0.3 ? 'laugh' : 'joy' }, wind: 0.25 * Math.sin(2 * Math.PI * c.ph * 4) };
}

/** s08 and s09: from the cheer to the waiting hands, three pushes, and back to the cheer */
export function rightGirl(id: 's08' | 's09', f: number): GirlState {
  const X = waitX(id, PUSH08[0]);
  if (f >= 340) {
    const k = seg(f, 340, 362), c = cheer(id, f, X);
    if (k >= 1) return c;
    const before = rightGirl(id, 339.9);
    return { x: before.x + (X - before.x) * k, y: (c.y ?? 0) * k, pose: blend(before.pose, c.pose, k), face: { name: 'joy' } };
  }
  // out of the cheer of the slide before
  const down = seg(f, 30, 52);
  const c = cheer(id, f, X);
  const watch: Pose = alive(FAM.waitWatch, id, f, 3);
  const ready = down >= 1 ? watch : blend(c.pose, FAM.ready, down);
  let x = X, y = (c.y ?? 0) * (1 - down), pose = ready;
  for (const t of PUSH08) {
    const q = pushAt(id, f, t, X, ready);
    if (q) { x = q.x; y = q.y; pose = q.pose; }
  }
  // small nods on the beat
  for (const t of PUSH08) for (const n of [t - 47, t - 24]) {
    const u = (f - n) / 9;
    if (u > 0 && u < 1) pose = { ...pose, head: [pose.head[0], pose.head[1] - 7 * Math.sin(Math.PI * u)] };
  }
  const face = faces(f, [
    [0, { name: 'joy' }], [30, { name: 'focus', look: [0.9, 0.2] }],
    [107, { name: 'effort' }], [119, { name: 'smile', look: [1, 0.1] }], [150, { name: 'focus', look: [1, 0.1] }],
    [201, { name: 'effort' }], [213, { name: 'grin', look: [1, 0.2] }], [250, { name: 'focus', look: [1, 0.1] }],
    [295, { name: 'effort' }], [307, { name: 'grin', look: [1, 0.3] }], [330, { name: 'joy' }],
  ]);
  if (f < 290 && face.name !== 'joy') face.blink = blink(id, f, 4, [[100, 125], [195, 220]]);
  return { x, y, pose: stepping(pose, x, 0), face };
}


// ---------------------------------------------------------------- the father up there, and what his seat has swept
/** laughing for as long as he is high: one breath a swing, the loop in step */
export function laughing(f: number, from: number): Face {
  const n = Math.floor(((((f - from) % 94) + 94) % 94) / 47);
  return { name: n ? 'joy' : 'laugh', blush: 0.4 };
}
export function highDad(id: 's07' | 's08' | 's09', f: number, face: Face, laugh = 1): Actor {
  const d = fatherPose(id, f);
  return father(id, f, face, { pose: { ...d, tilt: d.tilt - 0.12 * laugh, head: [d.head[0], d.head[1] + 3 * laugh] } });
}
/** the gold arc under the right seat: it grows with what has been swept since the start of s08 */
export function goldArc(id: 's08' | 's09', f: number, k: number): Prop {
  const head = th(id, f);
  let from = head, to = head;
  if (id === 's09' || f >= 376) { from = -42 * DEG; to = 42 * DEG; }
  else for (let g = 20; g <= f; g += 3) { const a = th(id, g); from = Math.min(from, a); to = Math.max(to, a); }
  if (id === 's08' && f < 376) to = Math.max(to, th(id, 0));
  return { id: 'arcR', item: 'yardArcGold', pos: [SWING_R[0], SWING_R[1], -0.3], state: { from, to, head, k }, contact: false };
}
