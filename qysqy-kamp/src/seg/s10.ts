// s10, room, 256 frames. The overfull bag on the rug: 14 he hops up, 22 lands sitting on it and it squashes, 44-58 and 66-86 he pulls the
// zip shut in two pulls, 88 arms up. 112 cut: the neat bag on his shoulder, thumb up, still, beside the big paper list.
import { alive, armTo, blink, camera, faces, poses, restT, seg, track } from '../film/kit';
import { POSES } from '../hero/pose';
import type { FrameSpec, Pose, SegmentMod, V3 } from '../types';

const FRAMES = 256, CUT = 112;
const BAG: V3 = [0.08, 0, 0.35], S = 1.2;
const JUMP = 14, LAND = 22;

const hips: Pose = { ...POSES.stand, head: [3, -8], tilt: 0.08, turn: 0.2, armL: { hand: [-52, 100], elbow: [-98, 126], shape: 'fist' }, armR: { hand: [52, 100], elbow: [98, 126], shape: 'fist' } };
const crouch: Pose = { ...hips, hip: [0, -14], sq: 0.3, head: [0, -20], armL: { hand: [-84, 92], elbow: [-84, 128], shape: 'fist' }, armR: { hand: [84, 92], elbow: [84, 128], shape: 'fist' } };
const air: Pose = { ...POSES.armsUp, legL: { foot: [-40, 34], knee: [-46, 62] }, legR: { foot: [40, 34], knee: [46, 62] } };
const sit = (y: number, sq: number): Pose => ({ ...POSES.sitBag, hip: [0, y], sq });

function packing(f: number): FrameSpec {
  const cam = camera(f, [
    { at: 0, p: [0.55, 1.0, 3.2], l: [0.5, 0.84, -0.2], f: 41, ap: 9, fd: 2.75 },
    { at: CUT - 1, p: [0.53, 1.0, 3.02], l: [0.48, 0.84, -0.2], f: 41, ap: 9, fd: 2.55, ease: 'lin' },
  ]);
  const zip = track(f, [[44, 0], [58, 0.55, 'io'], [66, 0.55], [86, 1, 'io']]);
  const sq = track(f, [[LAND, 0], [LAND + 3, 1, 'out'], [LAND + 9, 0.8], [87, 0.8], [96, 0.6]]);
  // on the way: from the floor beside the bag, up, and down onto it
  const u = seg(f, JUMP, LAND, 'lin');
  const x = track(f, [[JUMP, -0.55], [LAND, BAG[0] + 0.04, 'lin']]), z = track(f, [[JUMP, 0.05], [LAND, BAG[2] - 0.05, 'lin']]);
  const y = f < JUMP ? 0 : f < LAND ? 0.13 * u + 0.2 * 4 * u * (1 - u) : 0.13 - 0.13 * sq;
  const pos: V3 = [x, y, z];
  // the slider, in card units: the left hand stays on it
  const sl: V3 = [BAG[0] + S * (-0.235 + 0.47 * zip), S * 0.3 * (1 - 0.45 * sq), BAG[2] + 0.06];
  const h = armTo(pos, 1, sl, cam.p);
  const pull: Pose = { ...sit(-26, 0.16), lean: -0.13 + 0.17 * zip, head: [-6 + 10 * zip, -14], tilt: -0.1 + 0.16 * zip, turn: -0.2 + 0.25 * zip,
    armL: { hand: [h[0], h[1]], elbow: [-88, 78], shape: 'grip', front: true }, armR: { hand: [66, 70], elbow: [92, 104], shape: 'fist' } };
  const pose = poses(f, [
    { at: 0, pose: hips }, { at: 11, pose: crouch, hit: 6, wind: 0 }, { at: 16, pose: air, hit: 3, wind: 0 }, { at: LAND, pose: sit(-14, 0), hit: 4, wind: 0 },
    { at: LAND + 3, pose: sit(-32, 0.34), hit: 3, wind: 0 }, { at: LAND + 9, pose: sit(-24, 0.05), hit: 6, wind: 0 },
    { at: 42, pose: pull, hit: 7, wind: 0 }, { at: 86, pose: pull }, { at: 92, pose: { ...sit(-20, 0), head: [0, 4], armL: air.armL, armR: air.armR }, hit: 5, wind: 0 },
  ]);
  const face = faces(f, [
    [0, { name: 'think', look: [0.6, -0.8] }], [9, { name: 'focus', look: [0.5, -0.6] }], [16, { name: 'effort', look: [0, -0.4] }], [26, { name: 'smile', look: [0, -0.3] }],
    [36, { name: 'focus', look: [-0.7, -0.9] }], [44, { name: 'effort', look: [-0.6, -0.9] }], [59, { name: 'focus', look: [-0.2, -0.9] }], [66, { name: 'effort', look: [0, -0.9] }],
    [88, { name: 'joy', look: [0, 0] }],
  ]);
  return {
    set: 'room', state: { t: f / 30 }, cam, pal: { level: 1.08 },
    actors: [{ id: 'hero', pos, contact: f < JUMP, spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face, pose, shade: 1 } }],
    props: [{ id: 'bag', item: 'bag', pos: BAG, rot: [0, 0, 0], s: S, state: { open: 1, fill: 1, zip, sq, mess: 0 } }],
    fx: f >= LAND && f < LAND + 14 ? [{ kind: 'puff', pos: [BAG[0], 0.03, BAG[2] + 0.2], u: (f - LAND) / 14, s: 1.3, seed: 4 }] : [],
  };
}

const AT: V3 = [-0.42, 0.02, 0.0];
const thumb: Pose = { ...POSES.bagShoulder, armL: { hand: [-92, 170], elbow: [-86, 128], shape: 'thumb', front: true }, tilt: -0.05 };

function list(f: number): FrameSpec {
  const pose = poses(f, [{ at: CUT, pose: POSES.bagShoulder }, { at: 124, pose: thumb, hit: 6, wind: 5 }]);
  const face = faces(f, [[CUT, { name: 'grin', look: [0, 0] }], [136, { name: 'smile', look: [0.8, 0.2] }], [206, { name: 'smile', look: [0, 0] }]]);
  face.blink = blink(f, 10);
  return {
    set: 'room', state: { t: restT(f, FRAMES) }, pal: { level: 1.08 },
    cam: camera(f, [
      { at: CUT, p: [0.95, 1.2, 3.15], l: [0.92, 1.0, -0.8], f: 41, ap: 12, fd: 3.35 },
      { at: FRAMES - 1, p: [0.94, 1.2, 3.0], l: [0.9, 1.0, -0.8], f: 41, ap: 12, fd: 3.22, ease: 'out' },
    ]),
    actors: [{ id: 'hero', pos: AT, spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', bag: 'neat', face, pose: f > 125 ? alive(pose, f, 6) : pose, shade: 1 } }],
  };
}

const s10: SegmentMod = { id: 's10', frame: f => (f < CUT - 0.5 ? packing(f) : list(f)) };
export default s10;
