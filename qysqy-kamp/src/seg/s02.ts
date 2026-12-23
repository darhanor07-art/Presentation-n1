// s02, exterior, 256 frames: the facade; the lens swoops to one lit window after another (reading, lecture, football), then back
// out: all three rooms lit and the other windows come on in a wave. He is one person: he is only in the room the lens is at.
import { alive, blink, camera, faces, poses, restT, seg, track } from '../film/kit';
import { POSES } from '../hero/pose';
import type { Actor, HeroSpec, Pose, SegmentMod, SetLight, V3 } from '../types';

const FRAMES = 256;
const F1 = 3.95, F3 = 0.75;                                 // floors of the upper rooms and of the games room

// ---------------------------------------------------------------- his poses
const reading: Pose = { ...POSES.sitChair, head: [0, -7], tilt: 0.05,
  armL: { hand: [-30, 126], elbow: [-70, 116], shape: 'grip' }, armR: { hand: [34, 126], elbow: [70, 116], shape: 'grip' } };
const readingUp: Pose = { ...reading, head: [1, 0], tilt: -0.05 };
const listen: Pose = { ...POSES.sitProud, turn: -0.05 };
const nodDown: Pose = { ...listen, head: [0, -9], tilt: -0.02 };
const holdBall: Pose = { ...POSES.stand, lean: 0.02, tilt: 0.05,
  armL: { hand: [-62, 122], elbow: [-86, 140], shape: 'flat', rot: -0.4 }, armR: { hand: [70, 94], elbow: [68, 134], shape: 'rest' } };
const thumb: Pose = { ...holdBall, tilt: -0.05, armR: { hand: [102, 168], elbow: [86, 128], shape: 'thumb', front: true } };
const waveA: Pose = { ...holdBall, tilt: -0.06, armR: { hand: [112, 252], elbow: [96, 176], shape: 'open', rot: -0.35, front: true } };
const waveB: Pose = { ...waveA, armR: { hand: [82, 258], elbow: [90, 176], shape: 'open', rot: 0.35, front: true } };

function actor(f: number): { a: Actor; extra: SetLight } | null {
  if (f < 89) return null;
  let spec: HeroSpec, pos: V3, lamp: SetLight;
  const room = f < 127 ? 1 : f < 161 ? 2 : 3;
  if (room === 1) {
    const face = faces(f, [[0, { name: 'focus', look: [0.1, -0.8] }], [106, { name: 'smile', look: [-0.3, -0.1] }]]);
    face.blink = blink(f, 8);
    pos = [3.93, F1, -0.98];
    spec = { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face, holdL: { it: 'book', s: 1.2 }, shade: -1,
      pose: alive(poses(f, [{ at: 0, pose: reading }, { at: 110, pose: readingUp, hit: 7 }]), f, 1) };
    lamp = { id: 'room', pos: [3.3, F1 + 2.0, -0.2], col: '#ffb46a', i: 5, rim: 1.0 };
  } else if (room === 2) {
    const face = faces(f, [[0, { name: 'smile', look: [-0.6, 0.15] }], [138, { name: 'notbad', look: [-0.4, 0] }], [153, { name: 'smile', look: [-0.3, 0] }]]);
    face.blink = blink(f, 9, [[138, 156]]);
    pos = [10.05, F1, -0.98];
    spec = { outfit: 'shirt', feetL: 'slippers', feetR: 'slippers', face, hair: { sweep: 0.7 }, shade: -1,
      pose: alive(poses(f, [{ at: 0, pose: listen }, { at: 142, pose: nodDown, hit: 6, wind: 5 }, { at: 151, pose: listen, hit: 8, wind: 0 }]), f, 2) };
    lamp = { id: 'room', pos: [10.6, F1 + 2.0, -0.2], col: '#ffc58a', i: 5, rim: 1.0 };
  } else {
    const face = faces(f, [[0, { name: 'grin' }], [170, { name: 'joy' }], [184, { name: 'grin' }], [214, { name: 'joy' }], [240, { name: 'smile' }]]);
    face.blink = blink(f, 10);
    pos = [9.85, F3, -0.95];
    spec = { outfit: 'kit', feetL: 'turf', feetR: 'turf', face, holdL: { it: 'ball' }, shade: 1,
      pose: alive(poses(f, [
        { at: 0, pose: holdBall }, { at: 172, pose: thumb, hit: 6 }, { at: 196, pose: holdBall, hit: 8, wind: 0 },
        { at: 219, pose: waveA, hit: 6 }, { at: 226, pose: waveB, hit: 5, wind: 0 }, { at: 232, pose: waveA, hit: 5, wind: 0 },
      ]), f, 3) };
    lamp = { id: 'room', pos: [9.2, F3 + 2.0, -0.15], col: '#ffe2b8', i: 5.5, rim: 1.0 };
  }
  const u = seg(f, room === 1 ? 91 : room === 2 ? 125 : 159, room === 1 ? 99 : room === 2 ? 131 : 165, 'out');
  lamp.i *= 0.25 + 0.75 * u;
  return { a: { id: 'hero', pos, spec, dim: 0.4 + 0.6 * u }, extra: lamp };
}

/** a room's light comes on with two quick steps, like a switch and a warming bulb */
const on = (f: number, at: number) => track(f, [[at - 1, 0.12], [at + 1, 0.75, 'out'], [at + 3, 0.6], [at + 7, 1, 'out']]);

// the wide view: the cottage in the right two thirds, open sky at the left for the chips (x 120-900)
const wide = { p: [-5.2, 2.0, 22.2] as V3, l: [-1.4, 6.4, 0] as V3, f: 41 };
const at = (x: number, y: number, z: number) => ({ p: [x - 0.6, y - 0.1, z] as V3, l: [x, y, 0] as V3, f: 38 });

const mod: SegmentMod = {
  id: 's02',
  frame(f) {
    const cam = camera(f, [
      { at: 0, p: [-3.9, 2.0, 19.8], l: [-1.1, 6.1, 0], f: 41, fd: 19, ap: 6 },
      { at: 87, p: [-3.2, 2.4, 18.2], l: [-0.5, 6.0, 0], f: 41, fd: 17.5, ap: 6, ease: 'lin' },
      { at: 99, ...at(4.0, 5.2, 4.9), fd: 5.7, ap: 8, ease: 'swoop' },
      { at: 121, ...at(4.0, 5.2, 4.55), fd: 5.35, ap: 8, ease: 'lin' },
      { at: 133, ...at(10.0, 5.2, 4.9), fd: 5.7, ap: 8, ease: 'swoop' },
      { at: 155, ...at(10.0, 5.2, 4.55), fd: 5.35, ap: 8, ease: 'lin' },
      { at: 167, ...at(10.0, 2.0, 4.9), fd: 5.7, ap: 8, ease: 'swoop' },
      { at: 189, ...at(10.0, 2.0, 4.55), fd: 5.35, ap: 8, ease: 'lin' },
      { at: 204, ...wide, fd: 22, ap: 6, ease: 'swoop' },
      { at: 255, p: [-5.5, 2.05, 22.8], l: [-1.5, 6.4, 0], f: 41, fd: 22.6, ap: 6, ease: 'out' },
    ]);
    const lit = actor(f);
    const wave = seg(f, 201, 217);
    const room = (at_: number) => f < 89 ? 0.22 : on(f, at_);
    return {
      set: 'exterior',
      state: { t: restT(f, FRAMES), win1: room(93), win2: room(127), win3: room(161), all: 0.35 + 0.65 * wave },
      cam,
      pal: { level: 1.1, amb: '#C4BCE8', ambI: 0.18 },
      lights: { porch: { rim: 0.7 }, windows: { rim: 0.7 }, sky: { rim: 0.6 } },
      actors: lit ? [lit.a] : [],
      extra: lit ? [lit.extra] : [],
    };
  },
};
export default mod;
