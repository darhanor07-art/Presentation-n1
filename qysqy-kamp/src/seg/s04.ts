// s04, 192 frames. 0-35: s03 runs backwards (the first picture is its last). 36 cut: home, evening, the empty bag open beside him on
// the rug. 40 a smile at the bag, 56 one clap, 60-84 he rubs his hands, 88-128 his eyes follow the five chips (104 he points at them),
// 144 a glance and an open palm toward the bed, 160 back to us, thumb up, a warm smile to the end.
import { alive, blink, camera, faces, poses, restT } from '../film/kit';
import { POSES } from '../hero/pose';
import s03 from './s03';
import type { Pose, SegmentMod, V3 } from '../types';

const FRAMES = 192, CUT = 36;
const STAND: V3 = [-0.35, 0, -0.1], BAG: V3 = [0.33, 0, 0.3];

const lookBag: Pose = { ...POSES.relaxed, hip: [2, -2], head: [5, -7], tilt: 0.09, turn: 0.35 };
const apart: Pose = { ...POSES.clap, armL: { hand: [-58, 150], elbow: [-86, 122], shape: 'open', rot: 0.5 }, armR: { hand: [58, 150], elbow: [86, 122], shape: 'open', rot: -0.5 } };
const clap: Pose = POSES.clap;
const rubA: Pose = { ...POSES.rubHands };
const rubB: Pose = { ...POSES.rubHands, armL: { ...POSES.rubHands.armL, hand: [-7, 147] }, armR: { ...POSES.rubHands.armR, hand: [11, 137] } };
const watch: Pose = { ...POSES.relaxed, tilt: 0.05, turn: 0.22 };
const point: Pose = { ...watch, turn: 0.32, tilt: -0.04, armR: { hand: [124, 182], elbow: [84, 140], shape: 'point', front: true } };
const bed: Pose = { ...POSES.relaxed, turn: -0.45, tilt: -0.08, head: [-3, 0], armL: { hand: [-122, 148], elbow: [-84, 128], shape: 'open', rot: 0.25, front: true } };
const thumb: Pose = { ...POSES.thumbUp, armL: { hand: [-92, 170], elbow: [-86, 128], shape: 'thumb', front: true } };

const mod: SegmentMod = {
  id: 's04',
  frame(f) {
    if (f < CUT) {
      // slow start, fast middle, and it arrives on the very first frame of s03
      const u = Math.min(1, Math.max(0, f / (CUT - 1)));
      return s03.frame(Math.round(223 * (1 - Math.pow(u, 1.4))));
    }
    const cam = camera(f, [
      { at: CUT, p: [0.75, 1.25, 3.6], l: [0.62, 0.9, -0.8], f: 42, ap: 8, fd: 3.9 },
      { at: FRAMES - 1, p: [0.72, 1.25, 3.3], l: [0.56, 0.9, -0.8], f: 41, ap: 8, fd: 3.55, ease: 'out' },
    ]);
    const pose = poses(f, [
      { at: CUT, pose: POSES.relaxed }, { at: 43, pose: lookBag, hit: 6, wind: 0 },
      { at: 52, pose: apart, hit: 6 }, { at: 56, pose: clap, hit: 3, wind: 0 }, { at: 60, pose: rubA, hit: 3, wind: 0 },
      { at: 65, pose: rubB, hit: 4, wind: 0 }, { at: 70, pose: rubA, hit: 4, wind: 0 }, { at: 75, pose: rubB, hit: 4, wind: 0 }, { at: 80, pose: rubA, hit: 4, wind: 0 },
      { at: 92, pose: watch, hit: 8, wind: 0 }, { at: 106, pose: point, hit: 6 }, { at: 136, pose: watch, hit: 8, wind: 0 },
      { at: 148, pose: bed, hit: 7 }, { at: 164, pose: thumb, hit: 7 },
    ]);
    const face = faces(f, [
      [CUT, { name: 'calm', look: [0.5, -0.6] }], [40, { name: 'smile', look: [0.7, -0.8] }], [53, { name: 'grin', look: [0, 0] }],
      [84, { name: 'smile', look: [0.8, 0.5] }], [94, { name: 'smile', look: [0.9, 0.3] }], [103, { name: 'grin', look: [0.9, 0.15] }],
      [112, { name: 'smile', look: [0.9, -0.05] }], [120, { name: 'smile', look: [0.9, -0.25] }], [130, { name: 'smile', look: [0.3, 0] }],
      [143, { name: 'smile', look: [-0.9, -0.2] }], [159, { name: 'grin', look: [0, 0] }], [168, { name: 'smile', look: [0, 0] }],
    ]);
    face.blink = blink(f, 5, [[92, 124]]);
    return {
      set: 'room',
      state: { t: restT(f, FRAMES) },
      cam,
      pal: { level: 1.08 },
      actors: [{ id: 'hero', pos: STAND, spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face, pose: alive(pose, f, 4), shade: 1 } }],
      props: [{ id: 'bag', item: 'bag', pos: BAG, rot: [0, -0.22, 0], s: 1.05, state: { open: 1, fill: 0, mess: 0, zip: 0 } }],
    };
  },
};
export default mod;
