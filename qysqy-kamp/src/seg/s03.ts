// s03, hall, 224 frames. Quiet hall; 10 the handle, 14 the door flies open and snow blows in; he runs to the mat (36), pulls off the
// boots (dropped on 50 and 66), puts the messy bag down (70-82) and bends over it. 88 closer: he rummages, the face falls (104), the sigh
// (112). From 146 the lens pushes to his chest and head; 158 he looks up, hopeful; from 176 a small smile.
import { alive, blink, camera, faces, poses, propAt, restT, seg, steps, track } from '../film/kit';
import { POSES, run } from '../hero/pose';
import type { Arm, Fx, Held, Pose, Prop, SegmentMod, V3, V2 } from '../types';

const FRAMES = 224;
const IN: V3 = [-0.9, 0, -3.4], MAT: V3 = [-0.75, 0, -1.15];
const BAG: V3 = [-0.74, 0, -0.9];
const RUN0 = 15, ARRIVE = 36;

// ---------------------------------------------------------------- poses
const mirrorArm = (a: Arm): Arm => ({ ...a, hand: [-a.hand[0], a.hand[1]], elbow: a.elbow && [-a.elbow[0], a.elbow[1]], rot: -(a.rot ?? 0) });
const flip = (v: V2): V2 => [-v[0], v[1]];
const mirror = (p: Pose): Pose => ({ hip: flip(p.hip), lean: -p.lean, sq: p.sq, head: flip(p.head), tilt: -p.tilt, turn: -p.turn,
  armL: mirrorArm(p.armR), armR: mirrorArm(p.armL),
  legL: { foot: flip(p.legR.foot), knee: p.legR.knee && flip(p.legR.knee), rot: -(p.legR.rot ?? 0) },
  legR: { foot: flip(p.legL.foot), knee: p.legL.knee && flip(p.legL.knee), rot: -(p.legL.rot ?? 0) } });

const arrive: Pose = { ...POSES.stand, hip: [0, 3], head: [-3, 6], tilt: -0.07, armL: { hand: [-84, 116], elbow: [-74, 144], shape: 'open' }, armR: { hand: [66, 108], elbow: [80, 140], shape: 'fist' } };
const grab: Pose = POSES.bootOff;                                        // right boot: both hands at it
const pulled: Pose = { ...POSES.bootOff, sq: 0.08, lean: 0.03, head: [2, -4], tilt: 0.02,
  armR: { hand: [88, 92], elbow: [86, 130], shape: 'grip' }, armL: { hand: [-58, 96], elbow: [-74, 134], shape: 'open' } };
const off: Pose = { ...POSES.stand, sq: 0.1, head: [0, -6], armR: { hand: [80, 80], elbow: [80, 124], shape: 'open' }, armL: { hand: [-72, 98], elbow: [-70, 134], shape: 'rest' } };
// the bag: reach for the strap, swing it round, set it down
const strap: Pose = { ...POSES.bagShoulder, armL: { hand: [8, 140], elbow: [-60, 122], shape: 'grip' } };
const lower: Pose = { ...POSES.bagLook, sq: 0.62, hip: [0, -20], head: [0, -26], armL: { hand: [-26, 62], elbow: [-72, 96], shape: 'grip' }, armR: { hand: [30, 62], elbow: [72, 96], shape: 'grip' } };
const peek: Pose = { ...lower, sq: 0.52, head: [0, -28], tilt: -0.05, armL: { hand: [-42, 63], elbow: [-78, 98], shape: 'grip' }, armR: { hand: [42, 63], elbow: [78, 98], shape: 'grip' } };
const dig: Pose = { ...peek, tilt: 0.07, head: [4, -31], armR: { hand: [4, 55], elbow: [62, 82], shape: 'grip' } };
const dig2: Pose = { ...peek, tilt: -0.02, armR: { hand: [50, 90], elbow: [86, 112], shape: 'open' } };
const sighPose: Pose = { ...POSES.sigh, sq: 0.2, head: [0, -17], tilt: -0.1,
  armL: { hand: [-58, 74], elbow: [-66, 114], shape: 'rest' }, armR: { hand: [58, 74], elbow: [66, 114], shape: 'rest' } };
const hope: Pose = { ...POSES.hopeful, head: [2, 3] };

const TIMES = { off1: 45, drop1: 47, land1: 50, off2: 61, drop2: 63, land2: 66, bagOff: 73, bagDown: 82 };

function body(f: number): Pose {
  if (f < ARRIVE) {
    const u = seg(f, RUN0, ARRIVE, 'lin'), d = 2.25 * (1.25 * u - 0.25 * u * u);
    const r = run(steps(d, 0.45), 1, 0.9);
    // he comes at the lens: face the front, lean less
    const front: Pose = { ...r, turn: 0.1, lean: r.lean * 0.3, head: [1, -2] };
    return poses(f, [{ at: ARRIVE - 4, pose: front }, { at: ARRIVE, pose: arrive, hit: 4, wind: 0 }]);
  }
  return poses(f, [
    { at: 36, pose: arrive }, { at: 43, pose: grab, hit: 4, wind: 2 }, { at: 46, pose: pulled, hit: 3, wind: 0 }, { at: 49, pose: off, hit: 3, wind: 0 },
    { at: 53, pose: POSES.stand, hit: 4, wind: 0 },
    { at: 59, pose: mirror(grab), hit: 4, wind: 2 }, { at: 62, pose: mirror(pulled), hit: 3, wind: 0 }, { at: 65, pose: mirror(off), hit: 3, wind: 0 },
    { at: 69, pose: POSES.stand, hit: 4, wind: 0 }, { at: 73, pose: strap, hit: 4, wind: 0 }, { at: 82, pose: lower, hit: 8, wind: 0 },
    { at: 90, pose: peek, hit: 6, wind: 0 },
    { at: 95, pose: dig, hit: 4, wind: 0 }, { at: 99, pose: dig2, hit: 4, wind: 0 }, { at: 103, pose: dig, hit: 4, wind: 0 }, { at: 108, pose: peek, hit: 4, wind: 0 },
    { at: 122, pose: sighPose, hit: 9, wind: 7 },
    { at: 160, pose: hope, hit: 8, wind: 8 },
  ]);
}

const mod: SegmentMod = {
  id: 's03',
  frame(f) {
    const cam = camera(f, [
      { at: 0, p: [0.35, 1.15, 2.9], l: [0.1, 1.0, -1.4], f: 44, ap: 8, fd: 4.2 },
      { at: 88, p: [0.33, 1.14, 2.55], l: [0.08, 1.0, -1.4], f: 44, ap: 8, fd: 3.7, ease: 'io' },
      { at: 88, cut: true, p: [0.45, 1.15, 2.25], l: [0.2, 0.9, -1.15], f: 38, ap: 9, fd: 3.3 },
      { at: 146, p: [0.43, 1.15, 2.1], l: [0.18, 0.91, -1.15], f: 38, ap: 9, fd: 3.15, ease: 'lin' },
      { at: 223, p: [0.3, 1.18, 1.45], l: [0.0, 1.27, -1.15], f: 37, ap: 10, fd: 2.6, ease: 'io' },
    ]);
    const u = seg(f, RUN0, ARRIVE, 'lin'), k = 1.25 * u - 0.25 * u * u;
    const pos: V3 = f < ARRIVE ? [IN[0] + (MAT[0] - IN[0]) * k, 0, IN[2] + (MAT[2] - IN[2]) * k] : MAT;

    const face = faces(f, [
      [0, { name: 'effort' }], [34, { name: 'pant', look: [0, -0.3] }], [40, { name: 'focus', look: [0.3, -0.9] }], [54, { name: 'pant', look: [-0.3, -0.7] }],
      [58, { name: 'focus', look: [-0.3, -0.9] }], [68, { name: 'calm', look: [0.3, -0.5] }], [86, { name: 'calm', look: [0, -1], brow: 3 }], [104, { name: 'tired', look: [0, -0.9] }],
      [112, { name: 'sigh', look: [0, -1] }], [137, { name: 'tired', look: [0, -0.7] }], [155, { name: 'hopeful', look: [0, 0.1] }], [176, { name: 'smile', look: [0, 0.05] }],
    ]);
    face.blink = blink(f, 1, [[104, 118], [150, 170]]);

    const pose = body(f);
    const holdR = f >= TIMES.off1 && f < TIMES.drop1 ? { it: 'boot' as Held, s: 1 } : undefined;
    const holdL = f >= TIMES.off2 && f < TIMES.drop2 ? { it: 'boot' as Held, s: 1 } : undefined;

    // the boots: out of his hand, down, one small hop
    const props: Prop[] = [];
    const boot = (id: string, from: number, land: number, hand: V2, to: V3, rot: V3) => {
      if (f < from) return;
      const start = propAt(MAT, 1, hand, 0.06, cam.p);
      const v = seg(f, from, land, 'lin');
      const hop = f > land && f < land + 5 ? 0.045 * Math.sin(Math.PI * (f - land) / 5) : 0;
      const p: V3 = [start[0] + (to[0] - start[0]) * v, (start[1] - 0.1) * (1 - v * v) + to[1] + hop, start[2] + (to[2] - start[2]) * v];
      props.push({ id, item: 'boot', pos: p, rot: [rot[0] * v, rot[1], rot[2] * v], contact: f >= land });
    };
    boot('boot1', TIMES.drop1, TIMES.land1, [88, 92], [-0.2, 0, -1.08], [0, 0.55, 0]);
    boot('boot2', TIMES.drop2, TIMES.land2, [-88, 92], [-1.27, 0.055, -1.12], [0, -0.7, 1.5]);

    // the bag: from his shoulder to the floor in front of him
    if (f >= TIMES.bagOff) {
      const v = seg(f, TIMES.bagOff, TIMES.bagDown, 'io');
      const s0 = propAt(MAT, 1, [62, 104], 0.14, cam.p);
      const y = (s0[1] - 0.17) * (1 - v) * (1 - v * 0.2);
      props.push({ id: 'bag', item: 'bag', pos: [s0[0] + (BAG[0] - s0[0]) * v, f >= TIMES.bagDown ? 0 : y, s0[2] + (BAG[2] - s0[2]) * v],
        rot: [0, -0.08, -0.35 * (1 - v)], state: { open: 0.15 + 0.55 * seg(f, 82, 90), fill: 0.35, mess: 1, zip: 0, sq: f >= 82 && f < 86 ? 0.15 * (1 - (f - 82) / 4) : 0 },
        contact: f >= TIMES.bagDown });
    }

    const fx: Fx[] = [];
    if (f >= 15 && f < 44) fx.push({ kind: 'snowburst', pos: [-0.95, 1.15, -2.4], u: (f - 15) / 29, s: 1.1, seed: 3, dir: [0.15, -0.05, 1] });
    if (f >= 38 && f < 54) fx.push({ kind: 'breath', pos: [pos[0] + 0.1, 1.08, pos[2] + 0.12], u: (f - 38) / 16, s: 1.1, seed: 5, dir: [0.7, -0.1, 0.4] });
    if (f >= 113 && f < 138) fx.push({ kind: 'breath', pos: [MAT[0] + 0.07, 0.93, MAT[2] + 0.14], u: (f - 113) / 25, s: 1.25, seed: 8, dir: [0.75, -0.3, 0.3] });

    const door = track(f, [[9, 0], [12, 0.04, 'out'], [14, 0.05], [19, 1, 'out'], [40, 0.96], [60, 0, 'in']]);
    const gust = track(f, [[13, 0], [20, 1, 'out'], [32, 0.85], [70, 0, 'io']]);
    const running = f < ARRIVE;
    return {
      set: 'hall',
      state: { t: restT(f, FRAMES), door, gust },
      cam,
      pal: { level: 1.08 },
      lights: { pendant: { rim: 1.3 }, door: { rim: 1.4 } },
      actors: f < 14 ? [] : [{
        id: 'hero', pos,
        spec: {
          outfit: 'coat', feetL: f < TIMES.off2 ? 'boots' : 'sock', feetR: f < TIMES.off1 ? 'boots' : 'sockTorn',
          bag: f < TIMES.bagOff ? 'messy' : undefined, holdL, holdR, shade: -1, face,
          pose: f >= 165 ? alive(pose, f, 2) : pose,
          hair: { wind: track(f, [[14, 0], [20, -0.8], [ARRIVE, -0.6], [52, 0]]), ph: Math.min(f, 56) * 0.8, puff: track(f, [[14, 1], [22, 1.12], [56, 1]]) },
        },
        contact: !running || pos[2] > -2.6,
      }],
      // a soft bounce off the honey floor under his face once the lens is close
      extra: [{ id: 'bounce', pos: [0.6, 1.5, 0.9], col: '#ffc890', i: 2.2 * seg(f, 88, 89) }],
      props,
      fx,
    };
  },
};
export default mod;
