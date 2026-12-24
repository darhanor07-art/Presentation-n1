// s15 (6V): our two waves meet, fall into step and grow; then down through the clouds, back to the cabin, where the radio plays and he listens.
//   0..150    the lens comes to the two gold dots (their arc just under the planet's edge); the foreign signals dim (0..110)
//   110..190  the station's wave and the tower's run toward each other, half a wave apart; 150..190 the needle's last touch, 97 -> 100
//   194..266  THE LOCK: crest slides onto crest          232..300  the joined wave grows into a shining arch
//   300..372  down through the clouds, space -> dusk (the picture changes at 338)     338..440  in through the open front
//   376..     the radio plays, eyes closed; 420 a slow smile; A.. he nods on every 15th frame (16 beats in the loop of 240)
import type { Cam, Clouds, FrameSpec, Fx, SegmentMod, V3 } from '../types';
import { alive, amb, blink, faces, join, seg, tail, track } from '../film/kit';
import { AT_RADIO, atRadio, bez, breeze, hero } from '../film/earth_hero';
import { near, swing, WIDE } from '../film/earth_cam';
import { frac, TAU } from '../lib/loop';
import { marks as earthMarks, OURS1 } from '../sets/earth_geo';
import { radioMarks } from '../sets/tower_radio';
import s14 from './s14';

const SWITCH = 338, A = 480;
const { knob, radio } = radioMarks;
const PTS = { sig0: earthMarks.sig0, sig1: earthMarks.sig1, sig2: earthMarks.sig2, ours0: earthMarks.ours0, ours1: earthMarks.ours1 };
// (the lens looks almost straight north here: it must stay farther from the screen than its aim, or "up" would flip)
const NEAR = near(0.8, 16.8, 1.45, 27), GROWN = near(0.8, 16.4, 1.55, 26);
const mixV = (a: V3, b: V3, u: number): V3 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u) as V3;

function spaceCam(f: number): Cam {
  let c = f < 165 ? swing(WIDE, NEAR, seg(f, 4, 165)) : swing(NEAR, GROWN, seg(f, 185, 300));
  // the dive: down toward the tower's dot
  const u = seg(f, 298, 368, 'in');
  if (u > 0) {
    const down: Cam = { p: [OURS1[0] * 11.5, OURS1[1] * 11.5 - 0.8, OURS1[2] * 11.5 + 0.8], l: [OURS1[0] * 10, OURS1[1] * 10, OURS1[2] * 10], f: 34, fd: 2, ap: 2 };
    c = swing(c, down, u);
  }
  return c;
}

/** the portrait he ends in: his face large, the playing radio beside it */
const END: Cam = { p: [0.1, 1.42, 2.64], l: [0.36, 1.19, -0.3], f: 34, fd: 2.71, ap: 6 };
function cabinCam(f: number): Cam {
  const x = seg(f, SWITCH - 24, 446, 'lin'), u = 1 - (1 - x) ** 2.7;
  const p = bez([-4, 30, 46], [-3.2, 17, 28], [0.2, 1.6, 8], END.p, u);
  const l = bez([-2, -3, -14], [-0.8, -1, -5], [0.3, 1.1, -0.4], END.l, u);
  return { p, l, f: 40 + (END.f - 40) * u, fd: Math.hypot(p[0] - 0.2, p[1] - 1.25, p[2] + 0.14), ap: 3 + 3 * u };
}

const module: SegmentMod = {
  id: 's15',
  frame: f => {
    if (f <= 0) return { ...tail(s14, 0), caps: join(s14, 0, { to: 0 }).caps };
    const clouds: Clouds | undefined = f > 300 && f < 374 ? { u: seg(f, 300, 374, 'lin'), dir: -1, a: 'space', b: 'dusk' } : undefined;
    const state = amb('s15', f);
    const old = f < 16 ? join(s14, f, { from: 0, to: 0, caps: 16 }).caps : undefined;

    if (f < SWITCH) {
      state.sig = 1; state.tune = track(f, [[150, 97], [190, 100]]);
      state.others = 1 - 0.8 * seg(f, 10, 110) - 0.08 * seg(f, 200, 260);
      state.run = seg(f, 108, 188);
      state.lock = seg(f, 194, 266);
      state.amp = seg(f, 232, 300);
      const spec: FrameSpec = { set: 'earth', state, cam: spaceCam(f), pts: PTS };
      if (old) spec.caps = old;
      if (clouds) spec.clouds = clouds;
      return spec;
    }

    const music = seg(f, 374, 420);
    state.on = 1; state.lamp = 1; state.noise = 0; state.tune = 100; state.music = music;
    state.spark = 1 - seg(f, 346, 396);
    state.bough = seg(f, 396, 432);
    const cam = cabinCam(f);

    // he listens: the head goes with the beat, sixteen in the loop
    const beat = seg(f, 440, A) * (0.5 + 0.5 * Math.cos(TAU * 16 * state.ph));
    const sway = seg(f, 440, A) * Math.sin(TAU * 2 * state.ph);
    const hand: V3 = [knob[0] - 0.09, knob[1] - 0.045, knob[2] + 0.04];
    let pose = atRadio(hand, AT_RADIO, END.p, { rot: 0.15, lean: 0.035 + 0.008 * sway, head: [3 + 1.5 * sway, 1 - 5 * beat], tilt: 0.1 + 0.035 * sway + 0.035 * beat, turn: 0.18, dip: 3 + 1.5 * beat });
    pose = alive(pose, 's15', f, 3);
    const face = faces(f, [[0, { name: 'calm', look: [0.8, -0.2] }], [430, { name: 'content' }]]);
    // the eyes close as the music opens, the smile comes after
    face.blink = f < 430 ? seg(f, 384, 398, 'lin') : 0;
    face.blush = 0.5 * seg(f, 430, 462);

    // notes of light drifting up out of the grille
    const fx: Fx[] = [];
    if (music > 0.5) for (let i = 0; i < 5; i++) {
      const u = frac(4 * state.ph + i / 5);
      fx.push({ kind: 'spark', pos: [radio[0] + 0.28 - 0.3 * u + 0.05 * Math.sin(TAU * (u + i * 0.37)), radio[1] + 0.05 + 0.7 * u, radio[2] + 0.34], u: 0.12 + 0.8 * u, s: 0.22 + 0.08 * (i % 2), seed: i + 3 });
      fx.push({ kind: 'dust', pos: [radio[0] - 0.05, radio[1] + 0.12 + 0.25 * u, radio[2] + 0.25], u, s: 0.6, seed: i + 11 });
    }
    const spec: FrameSpec = { set: 'tower', state, cam, actors: [hero(AT_RADIO, pose, face, breeze(state))], fx, pts: PTS };
    if (clouds) spec.clouds = clouds;
    return spec;
  },
};
export default module;
