// s14 (6B): he puts his hand to the knob, the needle creeps through the stations, and the lens leaves: over the railing, above the roof,
// through the clouds into space, where the Earth hangs and its radio signals wake one after another.
//   0..44     he steps up to the set                  40..66   the hand goes to the knob, the lens with it to the close shot (there by 72)
//   70..200   the knob turns, 88 -> 97 МГц, the noise clears for a moment on each station (f 96, 127, 157, 195)
//   200..292  out over the railing, up past the roof, the forest falls away        255..330  clouds, dusk -> space (the picture changes at 293)
//   293..352  the Earth, the lens settling            340..446  the signals wake: sig_k at 340 + 6.6 k, ours0 at 433, ours1 at 440
import type { Cam, Clouds, FrameSpec, Pose, SegmentMod, V3 } from '../types';
import { alive, amb, blink, faces, seg, tail, track, yawTo } from '../film/kit';
import { AT_RADIO, atRadio, bez, breeze, hero } from '../film/earth_hero';
import { WIDE } from '../film/earth_cam';
import { blend, walk, WALK_STRIDE } from '../people/pose';
import { TAU } from '../lib/loop';
import { marks as earthMarks } from '../sets/earth_geo';
import { radioMarks } from '../sets/tower_radio';
import s13 from './s13';

const SWITCH = 293;
const { knob, radio } = radioMarks;
const STAND: V3 = [-0.5, 0, -0.35];
const YAW = 0.02;                       // how the card stands at the set: nearly square to the table
/** the close shot: his hand, the knob, the whole lit set */
const CLOSE: Cam = { p: [knob[0] - 0.12, knob[1] + 0.33, knob[2] + 1.93], l: [knob[0] - 0.09, knob[1] + 0.15, knob[2]], f: 32, fd: 1.76, ap: 6 };

export const tuneAt = (f: number) => track(f, [[70, 88], [96, 89.7], [106, 89.9, 'lin'], [127, 92], [136, 92.2, 'lin'], [157, 94.4], [166, 94.6, 'lin'], [195, 96.9], [200, 97]]);
const clear = (f: number) => [96, 127, 157, 195].reduce((a, t) => Math.max(a, Math.exp(-(((f - t) / 7) ** 2))), 0);
const mixV = (a: V3, b: V3, u: number): V3 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u) as V3;

function cabinCam(f: number): Cam {
  const start = { p: [0.25, 1.35, 3.5] as V3, l: [0.3, 1.05, -0.3] as V3, f: 36, fd: Math.hypot(0.25, 0.45, 3.85), ap: 5 };
  if (f < 200) {
    const u = seg(f, 14, 74), push = seg(f, 74, 200, 'lin');
    const p = mixV(start.p, CLOSE.p, u);
    p[2] -= 0.09 * push;
    return { p, l: mixV(start.l, CLOSE.l, u), f: start.f + (CLOSE.f - start.f) * u, fd: start.fd + (CLOSE.fd! - 0.09 * push - start.fd) * u, ap: start.ap + (CLOSE.ap! - start.ap) * u };
  }
  // the way out: slowly over the railing, then faster and faster up
  const x = seg(f, 200, 296, 'lin'), u = x * x * (1.7 - 0.7 * x);
  const a: V3 = [CLOSE.p[0], CLOSE.p[1], CLOSE.p[2] - 0.09];
  const p = bez(a, [0.1, 1.8, 7], [-5, 22, 40], [-8, 72, 96], u);
  const l = bez(CLOSE.l, [0.5, 1.2, -0.3], [0, 0.6, -1], [-1, 2, -8], u);
  return { p, l, f: 32 + 8 * seg(f, 200, 260), fd: Math.hypot(p[0] - 0.4, p[1] - 1, p[2] + 0.35), ap: 6 - 3 * seg(f, 200, 250) };
}

function spaceCam(f: number): Cam {
  const u = seg(f, SWITCH - 20, 372, 'out'), mix = (a: number, b: number) => a + (b - a) * u;
  const drift = seg(f, 372, 430) * Math.sin(TAU * ((f - 480) / 120)) * 0.22;
  return { p: [mix(0, WIDE.p[0]) + drift, mix(-6, WIDE.p[1]), mix(20, WIDE.p[2])], l: [0, mix(2.5, 0), 0], f: 36, fd: mix(12, WIDE.fd!), ap: WIDE.ap };
}

const module: SegmentMod = {
  id: 's14',
  frame: f => {
    const clouds: Clouds | undefined = f > 255 && f < 330 ? { u: seg(f, 255, 330, 'lin'), dir: 1, a: 'dusk', b: 'space' } : undefined;
    const state = amb('s14', f);

    if (f >= SWITCH) {
      state.sig = seg(f, 340, 446, 'lin'); state.others = 1; state.lock = 0; state.amp = 0; state.run = 0; state.tune = 97;
      const spec: FrameSpec = { set: 'earth', state, cam: spaceCam(f), pts: { sig0: earthMarks.sig0, sig1: earthMarks.sig1, sig2: earthMarks.sig2, ours0: earthMarks.ours0 } };
      if (clouds) spec.clouds = clouds;
      return spec;
    }

    const clr = clear(f);
    state.on = 1; state.lamp = 1; state.tune = tuneAt(f);
    state.noise = 1 - 0.88 * clr;
    state.music = 0.55 * clr;
    state.spark = seg(f, 214, 262);
    state.bough = 1 - seg(f, 198, 214);

    // him
    const cam = cabinCam(f);
    const go = seg(f, 6, 46, 'lin'), k = go * go * (3 - 2 * go);
    const pos = mixV(STAND, AT_RADIO, k);
    pos[2] = STAND[2] + (AT_RADIO[2] - STAND[2]) * seg(f, 6, 30);      // out in front of the table before he comes up to it
    const turned = (state.tune - 88) / 20 * 4.4;            // the knob's own turn
    const hand: V3 = [knob[0] - 0.085 - 0.006 * Math.sin(turned * 2), knob[1] - 0.03 + 0.008 * Math.sin(turned * 1.4), knob[2] + 0.02];
    const old = tail(s13, f).actors![0].spec.pose!;
    let pose: Pose = old;
    if (f > 6) {
      const step = walk(k * Math.hypot(AT_RADIO[0] - STAND[0], AT_RADIO[2] - STAND[2]) * 200 / WALK_STRIDE, 1, 0.85);
      step.turn = 0.7; step.head = [7, -2];
      pose = blend(old, step, seg(f, 6, 15));
    }
    const reach = seg(f, 34, 66);
    if (reach > 0) {
      const at = atRadio(hand, pos, cam.p, { yaw: YAW, rot: -0.25 - 0.55 * (turned - 0.66 * seg(f, 60, 72)), head: [6, -5 - 2 * clr], tilt: 0.09 + 0.05 * clr, turn: 0.6 });
      at.armR.rot = -0.2 + 0.5 * turned;
      pose = blend(pose, alive(at, 's14', f, 3), reach);
    }
    const face = faces(f, [[0, tail(s13, 0).actors![0].spec.face!], [20, { name: 'think', look: [1, -0.25] }], [64, { name: 'focus', look: [1, -0.3] }], [124, { name: 'think', look: [0.9, -0.3] }], [190, { name: 'think', look: [1, -0.1], brow: 2 }]]);
    face.blink = f < 30 ? tail(s13, 0).actors![0].spec.face!.blink : blink('s14', f, 8, [[88, 100], [120, 132]]);

    const man = hero(pos, pose, face, breeze(state));
    // the card turns from facing the lens to nearly square to the table, so that his fingers stay in front of the set
    const u = seg(f, 6, 40);
    if (u > 0) man.yaw = yawTo(pos, cam.p) * (1 - u) + YAW * u;
    const spec: FrameSpec = { set: 'tower', state, cam, actors: [man] };
    if (clouds) spec.clouds = clouds;
    return spec;
  },
};
export default module;
