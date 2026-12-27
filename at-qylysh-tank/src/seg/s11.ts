// s11 (2010-2172): today. Two work gloves part the grass, a horseshoe comes out of the soil, the old blade lies beside it; the lens rises over
// two overgrown ruts, and far off a horse lifts its head and looks at us. Hard stop.
//  frame      lens (p -> l, f)                                  seen
//  2010-2040  0.8 m above the dig, looking down, 44             out of the grass of s10; the gloves part it
//  2040-2076  creeps closer                                     the horseshoe comes up (2040), the rusted blade beside it (2060)
//  2076-2150  rises to 3 m, turns up to the horizon, 31         ruts with flowers to the horizon, the horse grazing 28 m off
//  2125-2171  at rest from 2150                                 the horse lifts its head, pricks its ears, looks at us; grass and cloud live
import { ground, MARKS, overX } from '../lib/steppe/land';
import { handheld, join, seg, track } from '../film/kit';
import { CH, skyNo, sunAt } from '../film/looks';
import type { Actor, Beast, Cam, FrameSpec, Prop, SegmentMod, V3 } from '../types';
import s10 from './s10';

const D = MARKS().dig, GY = ground(D[0], D[2]);
const rel = (x: number, y: number, z: number): V3 => [D[0] + x, GY + y, D[2] + z];
const HZ = 54, HX = overX(HZ) + 0.45, HY = ground(HX, HZ);

function lens(F: number): Cam {
  const up = seg(F, 2072, 2150), turn = seg(F, 2072, 2138), near = seg(F, 2012, 2072, 'lin');
  const p0: V3 = rel(0.03, 0.86 - 0.08 * near, 0.8 - 0.08 * near), p1: V3 = [HX - 0.3, GY + 2.7, D[2] + 4.0];
  const l0: V3 = rel(0.0, 0.04, -0.03), l1: V3 = [HX + 0.1, HY + 2.2, HZ];
  const m = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const p = m(p0, p1, up), l = m(l0, l1, turn), hh = handheld(F, 0.4 * (1 - 0.7 * seg(F, 2120, 2150)), 11);
  return { p: [p[0] + hh.p[0], p[1] + hh.p[1], p[2] + hh.p[2]], l: [l[0] + hh.l[0], l[1] + hh.l[1], l[2] + hh.l[2]], f: 44 - 13 * up, roll: hh.roll * 0.4,
    fd: track<number>(F, [[2010, 1.1], [2084, 1.1], [2138, 26]]), ap: track<number>(F, [[2010, 6], [2076, 6], [2130, 2.5]]) };
}

function frame(F: number): FrameSpec {
  const cam = lens(F);
  const actors: Actor[] = [], props: Prop[] = [];
  const glove = (id: string, grip: V3, flip: boolean, roll: number, kind: 'part' | 'lift', layer: 'all' | 'back' | 'front', front?: number): Actor =>
    ({ id, pos: grip, s: 0.2, roll, front, spec: { who: 'hand', hand: kind, sleeve: 'today', flip, handLayer: layer, res: 4 } });

  // the gloves part the grass, and keep it open
  const open = seg(F, 2014, 2036), leave = seg(F, 2068, 2090);
  if (F < 2092) {
    actors.push(glove('left', rel(-0.05 - 0.14 * open - 0.14 * leave, 0.11 - 0.02 * open, 0.06 + 0.1 * leave), false, -0.55 - 0.25 * open, 'part', 'all'));
    if (F < 2036) actors.push(glove('right', rel(0.05 + 0.13 * open, 0.11 - 0.02 * open, 0.05), true, 0.55 + 0.25 * open, 'part', 'all'));
  }
  // the horseshoe: in the soil, then up in the right glove
  const lift = seg(F, 2040, 2058), shoe: V3 = rel(0.025 + 0.045 * lift + 0.2 * leave, 0.014 + 0.158 * lift, 0.02 + 0.03 * lift + 0.12 * leave);
  const held = F >= 2036 && F < 2092;
  if (held) {
    const g: V3 = [shoe[0] + 0.012, shoe[1] - 0.045, shoe[2]];
    actors.push(glove('hold-b', g, false, 0.25, 'lift', 'back'), glove('hold-f', g, false, 0.25, 'lift', 'front', 0.06));
  }
  props.push({ id: 'shoe', item: 'horseshoe', pos: held ? shoe : F < 2036 ? rel(0.025, 0.014, 0.02) : rel(0.07, 0.016, 0.07), s: 1.15, contact: false,
    rot: held ? [-1.45 + 0.75 * lift, 0, 0.3 - 0.3 * lift + 0.04 * Math.sin(F * 0.09)] : [-1.45, 0, 0.3], state: { clean: 0.35 + 0.45 * seg(F, 2056, 2072) } });
  // the old blade, rusted through, lying in the soil beside it
  props.push({ id: 'blade', item: 'sabre', pos: rel(-0.36, 0.022, -0.05), rot: [0, 0.28, -Math.PI / 2], contact: false, state: { rust: 1, shine: 0.15, glint: F < 2076 ? seg(F, 2062, 2076, 'lin') : 0 } });

  const raise = seg(F, 2122, 2140);
  const horse: Beast = { id: 'far', clip: 'stand', ph: F / 96, pos: [HX, HY, HZ], yaw: -Math.PI / 2 + 0.3, coat: 'hero', tack: 'none',
    neck: -1 + 1.32 * raise + 0.03 * Math.sin(F * 0.21) * (1 - raise), look: track<number>(F, [[2126, 0], [2146, 1.15]]), ears: track<number>(F, [[2124, -0.1], [2132, 1]]),
    blink: F > 2157 && F < 2163 ? 1 - Math.abs(F - 2160) / 3 : 0 };

  const wide = seg(F, 2076, 2130), sun = sunAt(CH.today, [D[0], GY, D[2] - 22 * wide], 5 + 22 * wide);
  return {
    set: 'steppe',
    state: { t: (F - 2010) / 30 + 3, sky: skyNo('today'), sky2: skyNo('today'), drift: 6, over: 1, flowers: 1, green: 1, trample: 0, smokes: 0, wind: 1.25,
      tall: 0.3 + 0.12 * wide, opened: 1, shadeClouds: 0.42 },
    cam, pal: { ...CH.today.pal, level: 1.3 }, lights: { sun },
    beasts: [horse], actors, props,
    flurry: [
      { id: 'seed', kind: 'mote', n: 260, box: [2.5, 1.5, 3.5], t: F / 30, wind: [0.45, 0.06, 0], size: 0.8, col: '#FFFBE8', op: 0.75, seed: 111 },
      { id: 'petals', kind: 'petal', n: 26, box: [2.2, 0.9, 6], at: [HX, HY + 1.0, 73], t: F / 30, wind: [0.3, 0.12, 0], fall: 0.05, size: 0.9, col: '#FFFFFF', op: 0.95 * wide, seed: 112 },
    ],
    look: { ...CH.today.look, grade: CH.today.grade, rays: 0, flare: 0, vig: 0.22 },
    ...join(s10, F, { from: 2010, to: 2020 }),
  };
}
const s11: SegmentMod = { id: 's11', from: 2010, to: 2172, frame };
export default s11;
