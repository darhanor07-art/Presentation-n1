// 8A, A 658, L 188. Every day. 0-90 the lens goes up from the night city into the stars (skies cross 40-62) and comes down to the yard at
// sunrise. One push = one day: 141, 235, 329, 423, 517, 611; between them the sun races over, night, dawn; she goes home and comes back.
// Day 1 almost nothing (she looks, shrugs), day 2 a little, then it adds up: 1.5, 3.5, 9, 19, 31, 43 degrees. 658 full height in gold.
import { alive, blink, faces, join, poses, tail } from '../film/kit';
import { FAM } from '../people/poses_family';
import { blend, run } from '../people/pose';
import { GK, PUSH17, father, fatherPose, girl, palmAt, pushAt, ring, seg, shrug, track, waitX, yardSpec, type GirlState } from '../film/yard_motion';
import { cheer, laughing } from '../film/yard_right';
import s16 from './s16';
import type { Face, Fx, Pose, SegmentMod } from '../types';

export const H_END = 19.9;
const hermite = (f: number, a: number, b: number, p: number, q: number, m: number, n: number) => {
  const d = b - a, u = Math.min(1, Math.max(0, (f - a) / d)), u2 = u * u, u3 = u2 * u;
  return p * (2 * u3 - 3 * u2 + 1) + m * d * (u3 - 2 * u2 + u) + q * (-2 * u3 + 3 * u2) + n * d * (u3 - u2);
};
/** the hour: 24 a day of 94 frames, slow at every push (which happen in the morning), the last day stops in the golden evening */
const RATE = (0.3 * 24) / 94;
export function hour(f: number): number {
  if (f <= 40) return 3;
  if (f < 141) return hermite(f, 40, 141, 3, 7.5, 0, RATE);
  if (f < 611) return 7.5 + (24 * (f - 141)) / 94 - (24 / (2 * Math.PI)) * 0.7 * Math.sin((2 * Math.PI * (f - 141)) / 94);
  return hermite(f, 611, 658, 127.5, 120 + H_END, RATE, 0);
}

const WAIT = [...PUSH17.map(t => waitX('s17', t)), waitX('s08', 110)];
const AWAY = 1.25;                                             // how far toward home she goes each evening
const DAYS: { marks: [number, Face][]; pose: [number, Pose, number][] }[] = [
  { marks: [[11, { name: 'think', look: [1, 0.3] }], [23, { name: 'sigh', look: [0, 0] }]], pose: [[14, FAM.lookUp, 6], [27, shrug, 7]] },
  { marks: [[11, { name: 'hopeful', look: [1, 0.3] }], [19, { name: 'smile', look: [1, 0.2] }]], pose: [[15, FAM.lookUp, 6], [27, FAM.clapHands, 6]] },
  { marks: [[10, { name: 'grin', look: [1, 0.3] }]], pose: [[18, FAM.fists, 6]] },
  { marks: [[10, { name: 'joy' }]], pose: [[18, FAM.clapHands, 6]] },
  { marks: [[10, { name: 'joy' }]], pose: [[18, FAM.tiptoe, 6]] },
];

export function theGirl17(f: number): GirlState {
  const ready: Pose = alive(FAM.ready, 's17', f, 6);
  if (f >= 624) {
    const c = cheer('s17', f, WAIT[6]), k = seg(f, 624, 646);
    const q = pushAt('s17', Math.min(f, 624), 611, WAIT[5], ready)!;
    const hop = f > 634 && f < 656 ? 0.3 * Math.sin((Math.PI * (f - 634)) / 22) : 0;
    if (k >= 1) return { ...c, y: (c.y ?? 0) * seg(f, 656, 658) + hop, pose: hop ? blend(c.pose, FAM.jumpUp, hop / 0.3) : c.pose };
    return { x: q.x + (WAIT[6] - q.x) * k, y: hop, pose: blend(q.pose, c.pose, k), face: { name: 'joy' } };
  }
  // which day: the one whose push is the last behind her
  let i = -1;
  for (let j = 0; j < PUSH17.length; j++) if (f >= PUSH17[j] + 13) i = j;
  const home = WAIT[i + 1];
  let x = home, y = 0, opacity = 1, pose = ready, face: Face = { name: 'focus', look: [1, 0.15] };
  if (i < 0) {                                                  // the first morning: she comes out to him
    const k = seg(f, 90, 118, 'lin');
    x = home - AWAY * (1 - k);
    opacity = seg(f, 90, 100);
    if (k < 1) pose = run((x - home) / (80 * GK), 1, 0.55);
    face = f < 122 ? { name: 'smile', look: [1, 0.2] } : face;
  } else if (i < 5) {
    const t = PUSH17[i], d = f - t, day = DAYS[i], stay = WAIT[i];
    const go = seg(d, 30, 50, 'in'), back = seg(d, 56, 80, 'out');
    if (d < 30) {
      x = stay;
      pose = poses(d, [{ at: 12, pose: ready }, ...day.pose.map(([at, p, hit]) => ({ at, pose: p, hit, wind: 0 }))]);
      face = faces(d, [[0, { name: 'focus', look: [1, 0.2] }], ...day.marks]);
    } else if (d < 52) {
      x = stay - AWAY * go; opacity = 1 - seg(d, 40, 50); pose = run((x - stay) / (80 * GK), -1, 0.55);
      face = { name: i < 1 ? 'sigh' : 'grin' };
    } else {
      x = home - AWAY * (1 - back); opacity = seg(d, 56, 64);
      pose = back < 0.98 ? run((x - home) / (80 * GK), 1, 0.55) : blend(run(0, 1, 0), ready, seg(d, 79, 85));
      face = { name: d < 82 ? 'smile' : 'focus', look: [1, 0.15] };
    }
  }
  for (const [j, t] of PUSH17.entries()) {
    const q = pushAt('s17', f, t, WAIT[j], ready);
    if (q) { x = q.x; y = q.y; pose = q.pose; opacity = 1; face = f > t - 4 ? { name: f < t + 9 ? 'effort' : 'focus', look: [1, 0.2] } : face; }
  }
  if (face.name === 'focus' || face.name === 'smile') face.blink = blink('s17', f, 6, PUSH17.map(t => [t - 8, t + 30] as [number, number]));
  return { x, y, pose, face, opacity };
}

function dadFace(f: number): Face {
  if (f >= 658) return laughing(f, 658);
  const face = faces(f, [
    [0, { name: 'content' }], [128, { name: 'calm', look: [-0.8, -0.5] }], [160, { name: 'content' }], [222, { name: 'calm', look: [-0.8, -0.5] }],
    [256, { name: 'smile', look: [-0.8, -0.5], brow: 4 }], [330, { name: 'calm', look: [0.3, 0], brow: 8 }], [356, { name: 'smile', look: [-0.7, -0.4], brow: 5 }],
    [424, { name: 'startled' }], [446, { name: 'grin' }], [522, { name: 'laugh', blush: 0.4 }], [560, { name: 'joy', blush: 0.4 }], [612, { name: 'laugh', blush: 0.4 }],
  ]);
  if (face.name === 'calm' || face.name === 'smile') face.blink = blink('s17', f, 9);
  return face;
}

const seg17: SegmentMod = {
  id: 's17',
  frame(f) {
    const base = yardSpec('s17', f, { h: hour(f), keys: [
      { at: 0, p: [0.5, 1.6, 8.4], l: [0.2, 9.5, 0], f: 40, ap: 6 }, { at: 34, p: [0.5, 1.6, 8.4], l: [0.2, 8.6, 0], f: 40, ap: 6 },
      { at: 122, p: [0.45, 1.7, 7.6], l: [0.0, 1.7, 0], f: 40, ap: 7 }, { at: 360, p: [0.45, 1.7, 7.6], l: [0.0, 1.75, 0], f: 40, ap: 7 },
      { at: 640, p: [0.35, 1.55, 8.2], l: [-0.05, 1.85, 0], f: 40, ap: 7 },
    ] });
    let dad = fatherPose('s17', f);
    const laugh = track(f, [[520, 0], [532, 1]]);
    dad = { ...dad, tilt: dad.tilt - 0.12 * laugh, head: [dad.head[0], dad.head[1] + 3 * laugh] };
    const g = theGirl17(f);
    const fx: Fx[] = [];
    PUSH17.forEach((t, i) => {
      if (f < t || f > t + 20) return;
      const q = pushAt('s17', t, t, WAIT[i], FAM.ready)!;
      fx.push(...ring(f, t, palmAt(q.x, q.y, q.pose), 70 + i, 0.8 + 0.14 * i));
    });
    // out of the night city: its lens tilts up to the stars, the two skies cross
    let under = {};
    if (f < 62) {
      const t = tail(s16, f), up = seg(f, 0, 56) * 1.2;
      const d = [t.cam.l[0] - t.cam.p[0], t.cam.l[1] - t.cam.p[1], t.cam.l[2] - t.cam.p[2]], len = Math.hypot(...d);
      const el = Math.asin(d[1] / len), az = Math.atan2(d[0], -d[2]), e = el + (1.0 - el) * Math.min(1, up);
      under = join(s16, f, { from: 40, to: 62, caps: 14, spec: { ...t, cam: { ...t.cam, l: [t.cam.p[0] + Math.sin(az) * Math.cos(e) * len, t.cam.p[1] + Math.sin(e) * len, t.cam.p[2] - Math.cos(az) * Math.cos(e) * len] } } });
    }
    return {
      ...base,
      actors: f < 40 ? [] : [father('s17', f, dadFace(f), { pose: dad }), girl('s17', f, g)],
      fx,
      ...under,
    };
  },
};
export default seg17;
