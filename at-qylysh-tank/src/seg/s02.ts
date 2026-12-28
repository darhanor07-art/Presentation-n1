// s02 · frames 120-270 · time stands (tau 0): only the lens, a few motes and the hero's face live. Heart beats 137 164 191 218 245.
// Points at tau 0 (lane x 0, faces -z): the hero's head (0, 2.45, -0.1), the horse's right eye (0.12, 1.57, -1.2), its ears y 2.0 z -0.95.
// frame   : lens                                     : seen
// 120-127 : out of the eyes forward, past the ear    : fists and sabre stay behind in the world
// 127-141 : past the right ear, whip round           : the horse's head from outside
// 141-172 : macro of the right eye, 0.42 > 0.30 m    : the tank and the burning horizon in it
// 172-198 : up and back, front-right of the rider    : the soldier, three-quarter view, riders hanging in the dust behind
// 198-240 : creeps in until the head is 620 px wide  : HIS FACE: dread, swallow, breath, brows, jaw, resolve; then past us at the gun
// 240-270 : down into the white scarf                : cloth fills the frame
import { shot, tankLight } from '../film/battle';
import { camera, handheld, pulse, seg, track, type CamKey } from '../film/kit';
import { hands, povCam, sunIn } from './s01';
import type { Cam, FrameSpec, Prop, SegmentMod, V3 } from '../types';

const EYE: V3 = [0.123, 1.572, -1.2];
const fromEye = (d: number): V3 => [EYE[0] + d * 0.8, EYE[1] + d * 0.12, EYE[2] - d * 0.59];
// the middle of the white scarf under his chin, where the lens ends
const SCARF: V3 = [0.08, 2.12, -0.3];

function lens(F: number): Cam {
  const s = povCam(120);
  const keys: CamKey[] = [
    { at: 120, ...s },
    // out along the horse's head: the cheek and the bridle pass
    { at: 129, p: [0.62, 2.12, -0.55], l: [0.06, 1.6, -1.5], f: 56, fd: 1.15, ap: 8, ease: 'io' },
    { at: 133, p: [0.82, 1.9, -1.25], l: [0.08, 1.56, -1.42], f: 50, fd: 0.85, ap: 9, ease: 'lin' },
    // the cheek strap and its buckle, held for a moment
    { at: 136, p: [0.66, 1.66, -1.02], l: [0.1, 1.5, -1.3], f: 44, fd: 0.6, ap: 8, ease: 'out' },
    { at: 138, p: [0.65, 1.65, -1.03], l: [0.1, 1.5, -1.29], f: 44, fd: 0.6, ap: 8, ease: 'lin' },
    { at: 144, p: fromEye(0.43), l: EYE, f: 40, fd: 0.44, ap: 10, ease: 'out' },
    { at: 170, p: fromEye(0.3), l: EYE, f: 40, fd: 0.3, ap: 11, ease: 'lin' },
    // while the title stands the head sits low, under it
    { at: 186, p: [1.5, 2.2, -3.35], l: [0.0, 2.53, -0.1], f: 49, fd: 3.6, ap: 10, ease: 'io' },
    { at: 204, p: [1.38, 2.34, -3.2], l: [0.02, 2.49, -0.1], f: 47, fd: 3.45, ap: 12, ease: 'lin' },
    { at: 224, p: [1.2, 2.35, -2.95], l: [0.02, 2.18, -0.12], f: 38.5, fd: 3.15, ap: 14 },
    { at: 240, p: [1.1, 2.35, -2.78], l: [0.02, 2.17, -0.12], f: 36, fd: 2.95, ap: 14, ease: 'lin' },
    { at: 252, p: [0.55, 2.22, -1.35], l: SCARF, f: 36, fd: 1.1, ap: 12, ease: 'in' },
    { at: 268, p: [0.19, 2.135, -0.55], l: SCARF, f: 34, fd: 0.27, ap: 10, ease: 'out' },
  ];
  const c = camera(F, keys), h = handheld(F, track(F, [[120, 0.5], [141, 0.15], [172, 0.15], [190, 0.5], [240, 0.35], [262, 0.1]]), 5);
  const k = seg(F, 120, 124);
  if (F < 124) { const a = povCam(F); c.p = a.p.map((v, i) => v + (c.p[i] - v) * k) as V3; c.l = a.l.map((v, i) => v + (c.l[i] - v) * k) as V3; }
  return { ...c, p: [c.p[0] + h.p[0] * k, c.p[1] + h.p[1] * k, c.p[2] + h.p[2] * k], l: [c.l[0] + h.l[0] * k, c.l[1] + h.l[1] * k, c.l[2] + h.l[2] * k], roll: (c.roll ?? 0) + h.roll * k + track(F, [[120, 0], [131, 0.06], [141, 0]]), near: F > 134 ? 0.04 : 0.1 };
}

const s02: SegmentMod = {
  id: 's02', from: 120, to: 270,
  frame(F): FrameSpec {
    const cam = lens(F), sun = sunIn(cam), gone = F >= 127;
    const hd = hands(F, 0), props: Prop[] = gone ? [] : [...hd.props];
    // the flying end of his white scarf sweeps over the lens from the right
    if (F >= 244) props.push({ id: 'cloth', item: 'whitecloth', on: 'lens', contact: false, s: track(F, [[244, 1], [262, 0.62, 'lin']]),
      pos: [track(F, [[244, 0.46], [248, 0.32, 'lin'], [256, 0.17, 'lin'], [264, 0.0, 'out'], [282, -0.02, 'lin']]), track(F, [[244, 0.05], [262, 0.0]]), track(F, [[244, -0.3], [262, -0.2, 'lin']])],
      rot: [0, 0, track(F, [[244, 0.3], [262, 0.1], [270, 0.08]])], state: { t: (F - 244) / 30, k: 1 } });
    const spec = shot(F, 0, cam, {
      still: 1, frozen: true, heroRider: F >= 124, flurryT: (F - 102) * 0.0035, flurry: F > 136 && F < 180 ? 0.35 : 0.8, kicks: F > 136 && F < 178 ? 0.4 : 1,
      aim: [0, 0, -0.5], r: F > 138 && F < 175 ? 3 : 9,
      hero: { ears: -0.35, mirror: 1, tremble: 0.5 + 0.5 * Math.sin(F * 0.4), neck: 0.02 },
      riders: {
        hero: {
          view: 'q', res: F > 180 ? 5 : 3, freeze: true, gallop: 0, seed: 7, heart: [191, 218, 245], lod: 0,
          keys: [
            [120, { name: 'dread', m: { pale: 0.75 } }],
            [196, { name: 'dread', m: { pale: 0.85, pu: 0.64, mo: 0.16 } }],
            [204, { name: 'dread', m: { mo: 0, mp: 0.75, cb: 0.55, jy: 4, lu: 0.35, pale: 0.8 } }, 4],
            [209, { name: 'dread', m: { mo: 0.1, mp: 0.1, nf: 1, cp: 0.25, jy: -1, pale: 0.7 } }, 4],
            [215, { name: 'resolve', m: { bi: 0.05, bo: -0.35, bk: 0.8, lu: 0.25, mp: 0.45, jw: 0.2, nf: 0.6, pale: 0.55 } }, 8],
            [221, { name: 'resolve', m: { lu: -0.02, jw: 1, mp: 0.7, pale: 0.3 } }, 5],
            [227, { name: 'resolve', m: { jw: 0.9, wet: 0.85, pale: 0, nf: 0.4 } }, 6],
          ],
          look: [[120, [0.05, 0]], [199, [0.1, -0.05]], [203, [0.0, -0.25]], [209, [0.05, 0]], [224, [0.42, 0.04]]],
        },
      },
      lens: {
        pulse: pulse(F, [137, 164, 191, 218, 245]) * 0.85,
        dirt: 0.24 * (1 - seg(F, 134, 142)) + 0.14 * seg(F, 172, 190) * (1 - seg(F, 244, 256)),
        rays: 0.45 * sun * (1 - seg(F, 240, 250)), flare: 0.2 * sun,
        radial: track(F, [[120, 0], [126, 5], [134, 4], [141, 0]]), ca: 1.4,
        vig: 0.5 - 0.3 * seg(F, 250, 266),
      },
      extraProps: props,
    });
    spec.actors = gone ? [] : hd.actors;
    spec.extra = tankLight(0);
    
    // as in the last frames of s01: only the grass blades hang: an ember, mote or ash flake near the lens reads as a dot or a crumb on his face
    spec.flurry = spec.flurry!.filter(f => f.id === 'grs');
    return spec;
  },
};
export default s02;
