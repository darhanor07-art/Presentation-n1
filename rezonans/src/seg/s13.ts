// s13 (6A) «Радио»: up out of the storm over the bridge, through the clouds, down over the evening forest into the lookout cabin,
// where the old radio comes alive by itself.
//   0..58     the last picture of s12, the lens rising and tilting up       8..100  the cloud passage (switch of pictures under it)
//   54..195   one eased flight from high above the forest to the medium view through the open front
//   195..232  he stands, arms easy, looking out over the forest, at peace
//   232       the radio wakes: the dial stutters on, torn arcs of noise      238 he starts and turns    262..290 he cups his ear to it, puzzled
import type { Clouds, FrameSpec, Pose, SegmentMod, V3 } from '../types';
import { alive, amb, blink, faces, poses, seg, tail, track } from '../film/kit';
import { clock, gust, saw, TAU } from '../lib/loop';
import { POSES } from '../people/pose';
import { dropout } from '../sets/tower_radio';
import s12 from './s12';

const SWITCH = 54;
const STAND: V3 = [-0.5, 0, -0.35];

// ---------------------------------------------------------------- his three states
const P = (o: Partial<Pose>): Pose => ({ ...POSES.relaxed, ...o });
/** turned to the forest on the left, arms easy at his sides */
const LOOK: Pose = P({ hip: [3, -1], lean: -0.015, turn: -0.72, head: [-5, 1], tilt: -0.04,
  armL: { hand: [-64, 94], elbow: [-70, 132] }, armR: { hand: [60, 93], elbow: [70, 132] } });
const START: Pose = P({ hip: [-5, 2], lean: -0.085, sq: 0, turn: 0.72, head: [0, 6], tilt: -0.07,
  armL: { hand: [-96, 138], elbow: [-78, 128], shape: 'open', rot: -0.5 }, armR: { hand: [76, 162], elbow: [84, 126], shape: 'open', rot: 0.4 } });
/** he listens: a hand behind his ear, head and chest to the set */
const LEAN: Pose = P({ hip: [-4, -3], lean: 0.11, sq: 0.04, turn: 0.55, head: [6, -4], tilt: 0.14,
  armL: { hand: [-66, 92], elbow: [-70, 132] }, armR: { hand: [125, 236], elbow: [131, 164], shape: 'open', rot: -0.3, front: true },
  legL: POSES.stand.legL, legR: POSES.stand.legR });

// ---------------------------------------------------------------- the lens
const bez = (a: V3, b: V3, c: V3, d: V3, u: number): V3 => [0, 1, 2].map(i => (1 - u) ** 3 * a[i] + 3 * (1 - u) ** 2 * u * b[i] + 3 * (1 - u) * u * u * c[i] + u ** 3 * d[i]) as V3;
/** comes out of the clouds already moving, settles softly on frame 195 */
function flight(f: number) {
  const x = Math.max(0, Math.min(1, (f - SWITCH) / (195 - SWITCH))), u = 1 - (1 - x) ** 2.5;
  const p = bez([-4, 30, 46], [-3.2, 17, 28], [0.3, 1.5, 9], [0.25, 1.35, 3.5], u);
  const l = bez([-2, -3, -14], [-0.8, -1, -5], [0.3, 1.0, -0.4], [0.3, 1.05, -0.3], u);
  const fd = Math.hypot(p[0], p[1] - 0.9, p[2] + 0.35);
  return { p, l, f: 40 - 4 * u, fd, ap: 8 - 3 * u };
}

const module: SegmentMod = {
  id: 's13',
  frame: f => {
    const clouds: Clouds | undefined = f > 8 && f < 100 ? { u: seg(f, 8, 100, 'lin'), dir: 1, a: 'storm', b: 'dusk' } : undefined;
    if (f < SWITCH) {
      const old = tail(s12, f), k = seg(f, 0, SWITCH + 6, 'in');
      const { p, l } = old.cam;
      return { ...old, cam: { ...old.cam, p: [p[0], p[1] + 16 * k, p[2]], l: [l[0], l[1] + 44 * k, l[2]], ...(k > 0 && old.cam.fd === undefined ? { fd: Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]) } : {}) }, ...(clouds ? { clouds } : {}) };
    }
    const state = amb('s13', f), c = clock(state);
    state.on = track(f, [[232, 0], [234, 0.85, 'lin'], [237, 0.1, 'lin'], [240, 1, 'lin'], [243, 0.25, 'lin'], [249, 1, 'lin']]);
    state.noise = seg(f, 232, 240, 'lin');
    state.tune = 88; state.music = 0; state.lamp = 1;
    state.spark = 1 - seg(f, 58, 112);
    state.bough = seg(f, 158, 196);          // the near spruce bough comes into the corner only as the lens arrives

    let pose = poses(f, [
      { at: 0, pose: LOOK }, { at: 236, pose: LOOK },
      { at: 247, pose: START, hit: 8, wind: 4 }, { at: 262, pose: START },
      { at: 286, pose: LEAN, hit: 18, wind: 0 },
    ]);
    pose = alive(pose, 's13', f, 3);
    const face = faces(f, [[0, { name: 'smile', look: [-1, 0.15] }], [236, { name: 'startled', look: [1, -0.1] }], [268, { name: 'wonder', look: [1, -0.2], brow: 2 }]]);
    // when the station is lost his brows go up
    if (f > 268 && dropout(c)) face.brow = (face.brow ?? 0) + 8;
    face.blink = blink('s13', f, 5, [[228, 300]]);
    // hair in the evening breeze, in a few steps so that the painted cards repeat
    const hair = { wind: Math.round((0.18 + 0.16 * gust(c, 0.3)) * 20) / 20, ph: Math.floor(saw(c, 1.33) * 20) / 20 * TAU };

    const spec: FrameSpec = {
      set: 'tower', state, cam: flight(f),
      actors: [{ id: 'hero', pos: STAND, spec: { who: 'hero', outfit: 'hoodie', feetL: 'boots', feetR: 'boots', pose, face, hair } }],
    };
    if (clouds) spec.clouds = clouds;
    return spec;
  },
};
export default module;
