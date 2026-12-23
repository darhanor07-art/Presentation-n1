// Everyday clothes. 0-143: the flat-lay on the bed cover, four things, two by two, beside the open bag. 144: night. In pyjamas on the edge
// of the bed he stretches with a yawn, takes his pillow, hugs it and smiles at us.
import { camera, poses, faces, alive, blink, restT, seg, drops, flatLay } from '../film/kit';
import { POSES } from '../hero/pose';
import type { Arm, FrameSpec, Pose, SegmentMod, V3 } from '../types';

const FRAMES = 272, CUT = 144;

// ---------------------------------------------------------------- shot 1: the flat-lay
const LAY: V3 = [-1.19, 0.55, -1.45];
const W = 1.68;
// picture pixels (of the resting lens) -> metres from LAY on the plane h above it
function onBed(px: number, py: number, h = 0.02): { x: number; z: number } {
  const k = W / 1.58, F = 540 / Math.tan(19 * Math.PI / 180);
  const n = Math.hypot(1.25, 0.32), fy = -1.25 / n, fz = -0.32 / n;
  const uy = -fz, uz = fy;
  const dx = (px - 960) / F, dv = (540 - py) / F;
  const ry = fy + uy * dv, rz = fz + uz * dv;
  const t = (1.25 * k - h) / -ry;
  return { x: dx * t, z: 0.32 * k + rz * t };
}
const COL1 = 835, COL2 = 1395, ROW1 = 285, ROW2 = 710;
const PLACES = {
  tshirt: { ...onBed(COL1, ROW1), s: 0.55 },
  trousers: { ...onBed(COL2, ROW1), s: 0.58 },
  underwear: { ...onBed(COL1, ROW2), s: 1.1 },
  socks: { ...onBed(COL2, ROW2), s: 0.98 },
};
const BAG = onBed(45, 560, 0.3);

function lay(f: number): FrameSpec {
  const d = drops('s09', f, LAY, PLACES);
  const fill = 0.5 + [16, 32, 48, 64].reduce((a, at) => a + 0.11 * seg(f, at, at + 6, 'out'), 0);
  return {
    set: 'room', state: { t: restT(f, FRAMES) },
    cam: flatLay(f, FRAMES, LAY, { w: W, from: 0, kick: d.kick, to: 100 }),
    props: [
      { id: 'bag', item: 'bag', pos: [LAY[0] + BAG.x, LAY[1] + 0.12, LAY[2] + BAG.z], rot: [0, Math.PI / 2, 0], s: 0.94, state: { open: 1, fill } },
      ...d.props,
    ],
    fx: d.fx,
  };
}

// ---------------------------------------------------------------- shot 2: the night
const AT: V3 = [-1.08, 0, -0.8];
const arm = (hx: number, hy: number, ex: number, ey: number, shape: Arm['shape'], front = false, rot = 0): Arm =>
  ({ hand: [hx, hy], elbow: [ex, ey], shape, front, rot });
const SIT = POSES.sitBed;
const REACH: Pose = { ...POSES.stretch, lean: 0.04, tilt: 0.1 };
const MORE: Pose = { ...REACH, hip: [0, 16], lean: 0.085, head: [3, 6], tilt: 0.17, armL: arm(-142, 270, -110, 202, 'fist', true), armR: arm(130, 302, 108, 220, 'open', true) };
// both hands to the pillow beside him, then it comes to his chest
const TAKE: Pose = { ...SIT, lean: -0.13, head: [-5, -2], tilt: -0.1, turn: -0.35, armL: arm(-128, 116, -108, 150, 'grip', true), armR: arm(-56, 104, 20, 92, 'grip', true) };
const HUG = POSES.hugPillow;
const SNUG: Pose = { ...HUG, head: [9, -9], tilt: 0.22 };
const LOOK: Pose = { ...HUG, head: [3, -3], tilt: 0.1, lean: 0.015 };

function night(f: number): FrameSpec {
  const pose = poses(f, [
    { at: CUT, pose: SIT },
    { at: 154, pose: REACH, hit: 6, wind: 4 },
    { at: 168, pose: MORE, hit: 10, wind: 0 },
    { at: 172, pose: MORE },
    { at: 181, pose: TAKE, hit: 6, wind: 0 },
    { at: 183, pose: TAKE },
    { at: 189, pose: HUG, hit: 6, wind: 0 },
    { at: 196, pose: HUG },
    { at: 204, pose: SNUG, hit: 7, wind: 0 },
    { at: 210, pose: SNUG },
    { at: 217, pose: LOOK, hit: 5, wind: 0 },
  ]);
  const face = faces(f, [
    [0, { name: 'sleepy' }],
    [149, { name: 'yawn' }],
    [176, { name: 'sleepy', look: [-0.8, -0.3] }],
    [187, { name: 'proud', blush: 0.5 }],
    [212, { name: 'smile', look: [0, 0], blush: 0.5 }],
  ]);
  face.blink = f > 214 ? blink(f, 9) : 0;
  const pillow = f >= 178;
  return {
    set: 'room', state: { t: restT(f, FRAMES), night: 1 },
    cam: camera(f, [
      { at: CUT, p: [-0.4, 1.2, 2.75], l: [-0.35, 1.13, -0.9], f: 40, ap: 8, fd: 3.6 },
      { at: FRAMES - 1, p: [-0.46, 1.18, 2.52], l: [-0.42, 1.12, -0.9], f: 40, ap: 8, fd: 3.36, ease: 'out' },
    ]),
    actors: [{
      id: 'hero', pos: AT,
      spec: {
        outfit: 'pyjama', feetL: 'slippers', feetR: 'slippers', res: 4, shade: 1, face,
        pose: f >= 218 ? alive(pose, f, 4) : pose,
        ...(pillow ? { holdL: { it: 'pillow' as const } } : {}),
      },
    }],
    // a soft warm lamp from the front left keeps his face out of the dark
    extra: [{ id: 'face', pos: [-1.9, 1.5, 0.45], col: '#ffc08a', i: 1.6, rim: 0.6 }],
  };
}

const s09: SegmentMod = { id: 's09', frame: f => (f < CUT ? lay(f) : night(f)) };
export default s09;
