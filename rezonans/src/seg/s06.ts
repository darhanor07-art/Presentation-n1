// 3B, A 376, L 188. The formula writes itself in light (overlay: rows at 40, 140, 214). 22 she notices, 32 arms down and looks up,
// her eyes follow the lines; 230 smile, 250 grin; 290 turns to him, 300 fists, 326 hands ready, 340-356 steps up behind him. Loop: waits.
import { alive, blink, faces, join, poses } from '../film/kit';
import { clock } from '../lib/loop';
import { FAM } from '../people/poses_family';
import { father, fatherPose, girl, lookBack, ropePts, seg, stepping, thDeg, track, waitX, yardSpec } from '../film/yard_motion';
import s05 from './s05';
import type { Pose, SegmentMod, V3 } from '../types';

const HOME = -1.2;
export const CAM06 = { p: [0.95, 1.46, 5.95] as V3, l: [0.75, 1.5, 0] as V3, f: 38, ap: 7 };

const seg06: SegmentMod = {
  id: 's06',
  frame(f) {
    const base = yardSpec('s06', f, { keys: [{ at: 0, p: [0.97, 1.5, 6.1], l: [0.75, 1.48, 0], f: 38, ap: 7 }, { at: 360, ...CAM06 }] });
    const c = clock(base.state);
    const end = waitX('s07', 94);
    const x = (g: number) => HOME + (end - HOME) * seg(g, 340, 358);
    let pose: Pose = poses(f, [
      { at: 0, pose: FAM.angry1 }, { at: 34, pose: FAM.lookUp, hit: 10, wind: 4 },
      { at: 236, pose: { ...FAM.lookUp, hip: [0, 4], tilt: -0.34 }, hit: 7 },
      { at: 290, pose: FAM.girlStand, hit: 8 }, { at: 304, pose: FAM.fists, hit: 6, wind: 6 }, { at: 328, pose: FAM.ready, hit: 7 },
    ]);
    const angry = 1 - seg(f, 22, 36);
    if (angry > 0) pose = { ...pose, sq: pose.sq + 0.05 * angry };
    if (f > 30) pose = alive(pose, 's06', f, 3);
    // she follows him with her whole body, hands ready
    const sway = seg(f, 330, 352) * thDeg('s06', f) / 3;
    pose = { ...pose, lean: pose.lean + 0.04 * sway, head: [pose.head[0] + 3 * sway, pose.head[1]] };
    pose = stepping(pose, x(f), x(f + 0.5) - x(f - 0.5));
    const face = faces(f, [
      [0, { name: 'angry', look: [1, 0.35] }], [22, { name: 'startled', look: [0.9, 0.8] }], [34, { name: 'wonder', look: [0.5, 0.9] }],
      [58, { name: 'wonder', look: [1, 0.85] }], [95, { name: 'wonder', look: [0.8, 0.8], brow: 4 }], [142, { name: 'wonder', look: [0.45, 0.6] }],
      [172, { name: 'wonder', look: [1, 0.55] }], [214, { name: 'wonder', look: [0.8, 0.35], brow: 6 }], [230, { name: 'smile', look: [0.8, 0.35] }],
      [252, { name: 'grin', look: [0.8, 0.4] }], [288, { name: 'grin', look: [1, -0.1] }], [300, { name: 'focus', look: [1, 0] }], [346, { name: 'focus', look: [1, 0.1] }],
    ]);
    if (f >= 356) face.look = [1, 0.1 + 0.15 * thDeg('s06', f) / 3];
    face.blink = blink('s06', f, 5, [[20, 40], [212, 260]]);

    // the father: looking round at her, then up at the light with her, then a smile back at her
    const back = track(f, [[40, 1], [56, 0], [292, 0], [306, 0.85], [346, 0.85], [362, 0]]);
    let dad = lookBack(fatherPose('s06', f), back);
    const up = track(f, [[52, 0], [66, 1], [284, 1], [296, 0]]);
    dad = { ...dad, tilt: dad.tilt - 0.15 * up, turn: dad.turn - 0.1 * up, head: [dad.head[0], dad.head[1] + 3 * up] };
    const dface = faces(f, [
      [0, { name: 'smile', look: [-1, -0.5], brow: 5 }], [38, { name: 'calm', look: [0.3, 0.3] }], [64, { name: 'wonder', look: [1, 0.8] }],
      [120, { name: 'content' }], [170, { name: 'calm', look: [1, 0.7], brow: 4 }], [232, { name: 'notbad', look: [0.8, 0.5] }],
      [296, { name: 'smile', look: [-1, -0.5], brow: 4 }], [360, { name: 'content' }],
    ]);
    if (dface.name !== 'content') dface.blink = blink('s06', f, 8);

    // the light of the writing on her face and the grass
    const lit = 0.25 * seg(f, 40, 90) + 0.25 * seg(f, 140, 180) + 0.5 * seg(f, 214, 244);
    const flare = f > 214 && f < 262 ? Math.sin((Math.PI * (f - 214)) / 48) ** 2 : 0;
    const k = Math.min(1, 0.45 * seg(f, 40, 110) + 0.3 * seg(f, 140, 190) + 0.25 * seg(f, 214, 250));
    return {
      ...base,
      actors: [father('s06', f, dface, { pose: dad }), girl('s06', f, { x: x(f), pose, face })],
      extra: lit > 0 ? [{ id: 'writing', pos: [0.9, 2.1, 1.3], col: '#ffc765', i: 9 * lit * (1 + 0.5 * flare + 0.04 * Math.sin(2 * Math.PI * c.ph * 4)) }] : [],
      props: lit > 0 ? [{ id: 'flies', item: 'yardFlies', pos: [2.5, 1.98, -0.15], state: { k, ph: c.ph }, contact: false }] : [],
      fx: flare > 0 ? [{ kind: 'dust', pos: [2.1, 1.6, 0], u: Math.min(0.999, (f - 214) / 48), s: 2.6, seed: 21 }] : [],
      pts: ropePts('s06', f),
      ...join(s05, f, { to: 1, caps: 14 }),
    };
  },
};
export default seg06;
