// Hygiene. 0-87: from behind the mirror he dries his big hair, then sweeps it back, pleased. 88: the flat-lay on the rug, nine things
// land one per beat beside the open bag.
import { camera, poses, faces, alive, blink, restT, seg, track, drops, flatLay } from '../film/kit';
import { POSES } from '../hero/pose';
import { prog } from '../lib/geo';
import type { Arm, FrameSpec, Pose, SegmentMod, V3 } from '../types';

const FRAMES = 304, CUT = 88;
const AT: V3 = [0.27, 0, -0.78];                 // a step back from the basin: the counter and the tap stay a soft edge at the lens

// ---------------------------------------------------------------- shot 1: the bathroom
const arm = (hx: number, hy: number, ex: number, ey: number, shape: Arm['shape'], front = true, rot = 0): Arm =>
  ({ hand: [hx, hy], elbow: [ex, ey], shape, front, rot });
// drying: the dryer at the viewer's left of the hair, the free hand in the other side of it
const DRY: Pose = { ...POSES.dry, tilt: 0.07, turn: -0.1 };
const ruffle = (hx: number, hy: number, tilt: number): Pose => ({ ...DRY, tilt, armR: arm(hx, hy, 116, 214, 'open') });
const UP_OUT = ruffle(98, 322, 0.085), UP_IN = ruffle(62, 342, 0.05);
const DOWN: Pose = { ...POSES.sweep, tilt: 0, turn: 0, armR: { ...POSES.stand.armR } };            // dryer down at his side
const SWEEP_A: Pose = { ...POSES.sweep, turn: 0.1, tilt: -0.02, armR: arm(30, 322, 116, 244, 'open') };
const SWEEP_B: Pose = { ...POSES.sweep, turn: 0.14, tilt: -0.1, armR: arm(96, 350, 118, 250, 'open') };
const DONE: Pose = { ...DOWN, tilt: -0.05, head: [0, 2] };

function bath(f: number): FrameSpec {
  const pose = poses(f, [
    { at: 0, pose: DRY },
    { at: 6, pose: DRY },
    { at: 14, pose: UP_OUT, hit: 7, wind: 0 },
    { at: 22, pose: UP_IN, hit: 6, wind: 0 },
    { at: 30, pose: UP_OUT, hit: 5, wind: 0 },
    { at: 38, pose: UP_IN, hit: 6, wind: 0 },
    { at: 46, pose: UP_OUT, hit: 5, wind: 0 },
    { at: 52, pose: UP_OUT },
    { at: 62, pose: DOWN, hit: 7, wind: 0 },
    { at: 65, pose: SWEEP_A, hit: 4, wind: 0 },
    { at: 72, pose: SWEEP_B, hit: 7, wind: 0 },
    { at: 75, pose: SWEEP_B },
    { at: 82, pose: DONE, hit: 6, wind: 0 },
  ]);
  const off = prog(f, 56, 62);                                   // the dryer is switched off and the hair settles
  const wind = 0.7 * (1 - off) + 0.07 * Math.sin(f * 2.1) * (1 - off);
  const face = faces(f, [
    [0, { name: 'proud', blush: 0.5 }],
    [58, { name: 'calm', look: [0, 0] }],
    [63, { name: 'proud' }],
    [74, { name: 'smile', look: [0, 0] }],
  ]);
  face.blink = f > 74 ? blink(f, 5) : 0;
  return {
    set: 'bath', state: { t: restT(f, FRAMES) },
    cam: camera(f, [
      { at: 0, p: [0, 1.43, 1.34], l: [-0.27, 1.36, -0.6], f: 40, ap: 8, fd: 2.12 },
      { at: CUT, p: [0, 1.42, 1.19], l: [-0.25, 1.36, -0.6], f: 40, ap: 8, fd: 1.98, ease: 'out' },
    ]),
    actors: [{
      id: 'hero', pos: AT,
      spec: {
        outfit: 'tee', feetL: 'slippers', feetR: 'slippers', towel: true, res: 4, shade: 1, face,
        pose: f >= 82 ? alive(pose, f, 2) : pose,
        hair: { wind, ph: f * 1.7, puff: 1.25 - 0.2 * off, sweep: track(f, [[64, 0], [72, 0.65, 'out']]) },
        holdL: { it: 'dryer' },
      },
    }],
  };
}

// ---------------------------------------------------------------- shot 2: the flat-lay
const LAY: V3 = [-0.04, 0.012, 0.7];              // puts the rug's ornament in the middle of the things
const W = 1.6;
// picture pixels (of the resting lens) -> metres from LAY on the plane h above it
function onRug(px: number, py: number, h = 0.02): { x: number; z: number } {
  const k = W / 1.58, F = 540 / Math.tan(19 * Math.PI / 180);
  const n = Math.hypot(1.25, 0.32), fy = -1.25 / n, fz = -0.32 / n;                 // forward (in y, z)
  const uy = -fz, uz = fy;                                                             // screen up
  const dx = (px - 960) / F, dv = (540 - py) / F;
  const ry = fy + uy * dv, rz = fz + uz * dv;
  const t = (1.25 * k - h) / -ry;
  return { x: dx * t, z: 0.32 * k + rz * t };
}
// the second number of each place is set so that the lower edges of a row, and with them the tapes, stand on one line
const ROW1 = 290, ROW2 = 690;
const PLACES = {
  toothbrush: { ...onRug(520, ROW1 - 8), s: 1.45 },
  toothpaste: { ...onRug(855, ROW1 - 4), s: 1.45 },
  towel: { ...onRug(1150, ROW1 + 44), s: 0.73 },
  shampoo: { ...onRug(1450, ROW1 + 10), s: 1.12 },
  gel: { ...onRug(1745, ROW1 + 12), s: 1.18 },
  razor: { ...onRug(675, ROW2 - 10), s: 1.6 },
  clipper: { ...onRug(975, ROW2 + 6), s: 2.6, ry: -Math.PI / 2 },
  comb: { ...onRug(1275, ROW2 - 18), s: 1.4, ry: Math.PI / 2 },
  dryer: { ...onRug(1590, ROW2 + 18), s: 1.0 },
};
const BAG = onRug(-5, 560, 0.2);

function lay(f: number): FrameSpec {
  const d = drops('s05', f, LAY, PLACES);
  // the bag takes a little more in with every landing
  const fill = 0.3 + [96, 112, 128, 144, 160, 176, 192, 208, 224].reduce((a, at) => a + 0.06 * seg(f, at, at + 6, 'out'), 0);
  return {
    set: 'room', state: { t: restT(f, FRAMES) },
    cam: flatLay(f, FRAMES, LAY, { w: W, from: CUT, kick: d.kick, to: 236 }),
    props: [
      { id: 'bag', item: 'bag', pos: [LAY[0] + BAG.x, LAY[1], LAY[2] + BAG.z], rot: [0, Math.PI / 2, 0], s: 0.94, state: { open: 1, fill } },
      ...d.props,
    ],
    fx: d.fx,
  };
}

const s05: SegmentMod = { id: 's05', frame: f => (f < CUT ? bath(f) : lay(f)) };
export default s05;
