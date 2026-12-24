// 3A, A 376, L 188. A big father, a small daughter, four pushes at the wrong moments.
// 70 too early (he is only coming back at her: a step back), 130 too late (he is gone: she pitches after him), 168 a run-up against him
// (nothing), 196 he comes back and sits her down (lands 208), 236 and 262 stamps, 288 folded arms. Loop: he still sways, she fumes.
import { alive, blink, faces, join, poses } from '../film/kit';
import { clock } from '../lib/loop';
import { FAM } from '../people/poses_family';
import { blend, run } from '../people/pose';
import { SWING_R, onFather } from '../lib/swing';
import { GK, contactX, father, fatherPose, girl, lookBack, palmAt, reach, sat, seg, stepping, th, track, yardSpec, type GirlState } from '../film/yard_motion';
import s04 from './s04';
import type { Fx, Pose, SegmentMod } from '../types';

const HOME = -1.2;
const lunge = reach(0.05, 0);
const touch = (f: number, p: Pose) => contactX(p, 0, th('s05', f), fatherPose('s05', f));
const bumped = FAM.bumped, stumble: Pose = { ...FAM.pushHard, lean: 0.55, sq: 0.1, head: [-58, -4], tilt: 0.14,
  armL: { hand: [128, 118], elbow: [62, 118], shape: 'open', rot: 1.4 }, armR: { hand: [136, 176], elbow: [104, 138], shape: 'open', rot: 0.9 },
  legL: { foot: [-72, 40], knee: [-40, 50], rot: -1 }, legR: { foot: [44, 12], knee: [56, 44] } };
const strain = reach(0.05, 1);

function theGirl(f: number): GirlState {
  const c = clock(yardSpec('s05', f, { keys: [{ at: 0, p: [0, 0, 1], l: [0, 0, 0], f: 30 }] }).state);
  const x = (g: number): number => {
    if (g < 60) return HOME;
    if (g < 70) return HOME + (touch(70, lunge) - HOME) * seg(g, 60, 70, 'in');
    if (g < 82) return touch(g, lunge);
    if (g < 92) return touch(82, lunge) + (HOME - 0.14 - touch(82, lunge)) * seg(g, 82, 92, 'out');
    if (g < 120) return HOME - 0.14;
    const past = touch(116, lunge) + 0.02;                                                      // where he was
    if (g < 134) return HOME - 0.14 + (past - HOME + 0.14) * seg(g, 120, 134, 'in');
    if (g < 142) return past + 0.1 * seg(g, 134, 142, 'out');
    if (g < 156) return past + 0.1 + (HOME - 0.55 - past - 0.1) * seg(g, 143, 156);
    if (g < 168) return HOME - 0.55 + (touch(168, strain) - HOME + 0.55) * seg(g, 157, 168, 'lin');
    if (g < 196) return touch(g, strain);
    if (g < 222) return touch(196, strain) + (HOME - 0.3 - touch(196, strain)) * seg(g, 196, 210, 'out');
    return HOME - 0.3 + 0.3 * seg(g, 222, 234);
  };
  const gx = x(f);
  let pose: Pose = poses(f, [
    { at: 0, pose: FAM.ready },
    { at: 62, pose: { ...FAM.ready, lean: -0.1, sq: 0.1 }, hit: 8, wind: 0 }, { at: 69, pose: lunge, hit: 4, wind: 0 }, { at: 80, pose: strain, hit: 6, wind: 0 },
    { at: 87, pose: bumped, hit: 4, wind: 0 }, { at: 106, pose: FAM.ready, hit: 8, wind: 0 },
    { at: 118, pose: { ...FAM.ready, lean: -0.14, sq: 0.12 }, hit: 6, wind: 4 }, { at: 132, pose: lunge, hit: 7, wind: 0 }, { at: 138, pose: stumble, hit: 4, wind: 0 },
    { at: 150, pose: FAM.fists, hit: 6, wind: 0 }, { at: 157, pose: { ...FAM.fists, lean: 0.2, sq: 0.15 }, hit: 4, wind: 0 },
    { at: 168, pose: strain, hit: 2, wind: 0 }, { at: 194, pose: { ...strain, sq: 0.2, lean: 0.4 }, hit: 20, wind: 0 },
    { at: 200, pose: bumped, hit: 4, wind: 0 }, { at: 209, pose: sat, hit: 7, wind: 0 }, { at: 214, pose: { ...sat, sq: 0, head: [0, 2] }, hit: 4, wind: 0 },
    { at: 228, pose: FAM.fists, hit: 7, wind: 0 }, { at: 232, pose: FAM.stampUp, hit: 4, wind: 2 }, { at: 236, pose: FAM.stampDown, hit: 3, wind: 0 },
    { at: 247, pose: FAM.fists, hit: 6, wind: 0 }, { at: 257, pose: FAM.stampUp, hit: 5, wind: 3 }, { at: 262, pose: FAM.stampDown, hit: 3, wind: 0 },
    { at: 274, pose: FAM.fists, hit: 6, wind: 0 }, { at: 290, pose: FAM.angry1, hit: 8, wind: 8 },
  ]);
  if (f >= 157 && f < 168) {                       // the run-up
    const r = run((gx - HOME) / (80 * GK), 1, 0.8);
    const k = seg(f, 157, 159) * (1 - seg(f, 165, 168));
    pose = blend(pose, { ...pose, legL: r.legL, legR: r.legR, hip: r.hip }, k);
  } else if (f < 156 || f > 214) pose = stepping(pose, gx, x(f + 0.5) - x(f - 0.5));
  // the hop when he sends her flying
  const y = f > 196 && f < 209 ? 0.14 * Math.sin((Math.PI * (f - 196)) / 13) : 0;
  // strain: a tremble
  if (f > 170 && f < 194) pose = { ...pose, head: [pose.head[0] + Math.sin(f * 2.4) * 1.6, pose.head[1]] };
  if (f >= 290) {                                   // she breathes hard through her nose
    const b = 0.5 - 0.5 * Math.cos(2 * Math.PI * c.ph * 4);
    const k = seg(f, 290, 310);
    pose = { ...pose, sq: pose.sq + 0.05 * (1 - b) * k, head: [pose.head[0], pose.head[1] + 3.5 * b * k] };
  } else if (f < 60) pose = alive(pose, 's05', f, 2);
  const face = faces(f, [
    [0, { name: 'focus', look: [1, 0.2] }], [59, { name: 'effort' }], [83, { name: 'startled', look: [1, 0] }], [95, { name: 'focus', look: [1, 0.1] }],
    [117, { name: 'effort' }], [133, { name: 'startled', look: [1, -0.2] }], [147, { name: 'angry', look: [1, 0.1] }], [156, { name: 'effort' }],
    [198, { name: 'stunned' }], [206, { name: 'scrunch' }], [214, { name: 'stunned', look: [0.8, 0.5] }], [224, { name: 'angry', look: [0.6, -0.4] }],
    [285, { name: 'angry', look: [1, 0.35] }],
  ]);
  if (face.name !== 'effort' && face.name !== 'scrunch') face.blink = blink('s05', f, 2, [[80, 100], [130, 145], [196, 225], [284, 300]]);
  return { x: gx, y, pose, face };
}

function theFather(f: number) {
  const back = track(f, [[206, 0], [216, -0.08], [226, 1]]);
  let pose = lookBack(fatherPose('s05', f), Math.max(0, back));
  // bumped: a little jolt of the head
  const j = f > 196 && f < 212 ? Math.sin((Math.PI * (f - 196)) / 16) : 0;
  pose = { ...pose, head: [pose.head[0], pose.head[1] + 5 * j] };
  // a glance down at her between the pushes
  pose = { ...pose, tilt: pose.tilt + 0.09 * track(f, [[84, 0], [96, 1], [110, 0]]) };
  const face = faces(f, [
    [0, { name: 'content' }], [50, { name: 'calm', look: [1, 0.2] }], [86, { name: 'calm', look: [-0.6, -0.4], brow: 3 }], [112, { name: 'content' }],
    [172, { name: 'calm', look: [0.5, 0.4], brow: 4 }], [197, { name: 'startled' }], [214, { name: 'calm', look: [-1, -0.5], brow: 5 }],
    [236, { name: 'notbad', look: [-1, -0.5], brow: 4 }], [300, { name: 'smile', look: [-1, -0.5], brow: 5 }],
  ]);
  if (face.name !== 'content') face.blink = blink('s05', f, 7, [[196, 216]]);
  return father('s05', f, face, { pose });
}

const seg05: SegmentMod = {
  id: 's05',
  frame(f) {
    const base = yardSpec('s05', f, { keys: [
      { at: 0, p: [0.3, 1.9, 9.4], l: [-0.6, 1.75, 0], f: 38, ap: 7 },
      { at: 156, p: [0.8, 1.6, 6.75], l: [0.5, 1.53, 0], f: 38, ap: 7 },
      { at: 340, p: [0.97, 1.5, 6.1], l: [0.75, 1.48, 0], f: 38, ap: 7 },
    ] });
    const g = theGirl(f);
    const c = clock(base.state);
    const fx: Fx[] = [];
    const puff = (t: number, len: number, x: number, s: number, seed: number) => {
      const u = (f - t) / len;
      if (u > 0 && u < 1) fx.push({ kind: 'puff', pos: [x, 0.02, 0.15], u, s, seed });
    };
    puff(84, 16, HOME - 0.05, 0.7, 3); puff(138, 14, g.x + 0.1, 0.7, 4); puff(208, 22, g.x - 0.05, 1.5, 5); puff(236, 18, HOME + 0.16, 1.1, 6); puff(262, 18, HOME + 0.16, 1.2, 7);
    if (f >= 70 && f < 80) fx.push({ kind: 'spark', pos: palmAt(g.x, 0, g.pose), u: (f - 70) / 10, s: 0.5, seed: 11 });
    if (f >= 168 && f < 180) fx.push({ kind: 'spark', pos: palmAt(g.x, 0, g.pose), u: (f - 168) / 12, s: 0.8, seed: 12 });
    // hot breath through her nose
    const bu = (c.ph * 4 + 0.6) % 1;
    if (f >= 300 && bu < 0.5) fx.push({ kind: 'breath', pos: [g.x + 0.13, 0.74, 0.12], u: bu * 2, s: 0.8, seed: 9, dir: [1, -0.35, 0.2] });
    const look = f < 62 ? { blur: 24 * (1 - seg(f, 20, 62)) } : undefined;
    const chest = onFather(SWING_R, th('s05', f), [-4, 150]);
    return {
      ...base,
      actors: [theFather(f), girl('s05', f, g)],
      fx, look,
      pts: { fobTo: chest },
      ...join(s04, f, { from: 14, to: 44, caps: 14, skip: ['fob'] }),
    };
  },
};
export default seg05;
