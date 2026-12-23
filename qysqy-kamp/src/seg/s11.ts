// s11, hall, 160 frames: the same hall, calm. The door opens gently, he walks in with the neat bag (to 34), the door closes behind
// him; 40-52 one boot slips off and stands on the mat, the foot in the whole sock with the ornament goes forward on its heel (58);
// 60 proud, 66 and 74 the foot wiggles, 88 to us with a smile, 96 thumb up, held to the end.
import { alive, blink, camera, faces, poses, propAt, restT, seg, steps, track } from '../film/kit';
import { POSES, walk } from '../hero/pose';
import type { Fx, Pose, Prop, SegmentMod, V3 } from '../types';

const FRAMES = 160;
const FROM: V3 = [-0.92, 0, -2.9], MAT: V3 = [-0.75, 0, -1.15];
const LEN = Math.hypot(MAT[0] - FROM[0], MAT[2] - FROM[2]);

const carry: Pose = { ...POSES.bagShoulder };
const unboot: Pose = { ...carry, hip: [-7, -2], lean: -0.04, tilt: 0.08, head: [-1, -5],
  legL: { foot: [-22, 12], knee: [-22, 51], rot: 0 }, legR: { foot: [27, 40], knee: [44, 66], rot: -0.3 } };
const show: Pose = { ...POSES.toeShow, armR: carry.armR, armL: { hand: [-74, 99], elbow: [-71, 137], shape: 'rest' } };
const proud: Pose = { ...show, head: [-1, 3], tilt: -0.08 };
const thumb: Pose = { ...proud, tilt: -0.05, armL: { hand: [-102, 168], elbow: [-86, 128], shape: 'thumb', front: true } };

const mod: SegmentMod = {
  id: 's11',
  frame(f) {
    const u = seg(f, 0, 34, 'lin'), k = u < 0.7 ? u / 0.85 : 1 - (1 - u) * (1 - u) / (0.51);   // even steps, braking into the stop
    const pos: V3 = [FROM[0] + (MAT[0] - FROM[0]) * k, 0, FROM[2] + (MAT[2] - FROM[2]) * k];
    const gait = walk(steps(LEN * k, 0.36), 1, 1.0);
    const coming: Pose = { ...gait, turn: 0.08, lean: gait.lean * 0.3, armR: carry.armR };
    const still = poses(f, [
      { at: 34, pose: carry }, { at: 45, pose: unboot, hit: 6, wind: 4 }, { at: 58, pose: show, hit: 7, wind: 0 },
      { at: 63, pose: proud, hit: 4, wind: 0 }, { at: 98, pose: thumb, hit: 6, wind: 8 },
    ]);
    let pose: Pose = f < 29 ? coming : f < 34 ? poses(f, [{ at: 29, pose: coming }, { at: 34, pose: carry, hit: 5, wind: 0 }]) : still;
    // the toes say hello, twice
    for (const a of [66, 74]) if (f >= a && f < a + 6) pose = { ...pose, legR: { ...pose.legR, rot: (pose.legR.rot ?? 0) + 0.16 * Math.sin(2 * Math.PI * (f - a) / 6) } };

    const face = faces(f, [
      [0, { name: 'smile', look: [0.2, 0] }], [38, { name: 'smile', look: [0.5, -1] }], [58, { name: 'proud', look: [0.2, -0.3] }],
      [64, { name: 'proud', look: [0.6, -0.9] }], [84, { name: 'smile', look: [0, 0] }], [95, { name: 'grin', look: [0, 0] }], [120, { name: 'smile', look: [0, 0] }],
    ]);
    face.blink = blink(f, 6, [[58, 98]]);

    const props: Prop[] = [];
    if (f >= 46) {
      const s0 = propAt(MAT, 1, [30, 12], 0.05), v = seg(f, 46, 52, 'out');
      const to: V3 = [-0.22, 0, -1.3];
      props.push({ id: 'boot', item: 'boot', pos: [s0[0] + (to[0] - s0[0]) * v, 0.07 * Math.sin(Math.PI * seg(f, 46, 52, 'lin')), s0[2] + (to[2] - s0[2]) * v], rot: [0, 0.5 * v, 0] });
    }
    // fresh snow on his shoulders
    const fx: Fx[] = [];
    const walking = f < 29;
    for (const [side, seed] of [[-1, 2], [1, 7]] as const) fx.push({ kind: 'snowburst', pos: [pos[0] + side * 0.2, 0.95 + (walking ? gait.hip[1] / 200 : 0), pos[2] + 0.07], u: 0.02, s: 0.34, seed, dir: [0, 0.2, 0.3] });
    if (f >= 6 && f < 30) fx.push({ kind: 'snowburst', pos: [-0.95, 1.9, -2.45], u: (f - 6) / 24, s: 0.5, seed: 11, dir: [0.1, -0.3, 1] });

    const door = track(f, [[0, 0.05], [16, 0.9, 'out'], [36, 0.9], [56, 0, 'io']]);
    const cam = camera(f, [
      { at: 0, p: [0.45, 1.12, 2.7], l: [0.3, 0.98, -1.4], f: 42, ap: 8, fd: 4.0 },
      { at: FRAMES - 1, p: [0.45, 1.12, 2.45], l: [0.25, 0.95, -1.4], f: 42, ap: 8, fd: 3.65, ease: 'out' },
    ]);
    return {
      set: 'hall',
      state: { t: restT(f, FRAMES), door, gust: track(f, [[0, 0], [10, 0.22], [34, 0.12], [54, 0]]) },
      cam,
      pal: { level: 1.08 },
      lights: { pendant: { rim: 1.2 }, door: { rim: 1.2 } },
      actors: f < 3 ? [] : [{ id: 'hero', pos, spec: { outfit: 'coat', feetL: 'boots', feetR: f < 46 ? 'boots' : 'sockOrn', bag: 'neat', face, pose: alive(pose, f < 34 ? 0 : f, 6), shade: -1 } }],
      extra: [{ id: 'bounce', pos: [0.6, 1.4, 0.9], col: '#ffc890', i: 2 }],
      props,
      fx,
    };
  },
};
export default mod;
