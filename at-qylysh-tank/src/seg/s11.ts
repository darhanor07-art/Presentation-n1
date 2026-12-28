// s11 (2010-2172): today. A horseshoe in the earth, then on two open palms (the picture of s04, now without a weapon); the lens rises; and the
// picture that stays: a horse on a low rise against a great white cloud, the old post with the white cloth, gusts in the grass, its eyes on us. Hard stop.
//  frame      lens                                               seen
//  2010-2036  0.55 m above the soil, looking down, 44            the horseshoe half in the dark earth, the rusted blade beside it, two bare hands push the earth aside
//  2033-2043  a sleeve wipes across
//  2038-2076  same, a little back                                two open palms, the whole horseshoe on them; the sun goes over the iron; the palms weigh it
//  2076-2092  rises from the dig                                 two overgrown ruts with flowers to the horizon
//  2092-2171  1.2 m, long (30), very slow push                   horse against the cloud, post and cloth at the left; gusts at 2112, 2126, 2140; head up 2142-2150, blink 2160
import * as THREE from 'three';
import { ground, MARKS, overX } from '../lib/steppe/land';
import { handheld, join, seg, track } from '../film/kit';
import { CH, skyNo, sunAt } from '../film/looks';
import type { Actor, Beast, Cam, Flurry, FrameSpec, Prop, SegmentMod, State, V3 } from '../types';
import s10 from './s10';

const D = MARKS().dig, GY = ground(D[0], D[2]);
const rel = (x: number, y: number, z: number): V3 => [D[0] + x, GY + y, D[2] + z];
const LIFT = 0.07;        // the painted earth lies this much over the set's own pit, so that nothing of it shows through
const SHOE = rel(0, LIFT + 0.006, 0);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** the state of the meadow of today; the sky is turned so that the great cloud stands where it is wanted */
function meadow(F: number, more: State = {}): State {
  const t = (F - 2010) / 30 + 3, turn = 2.96 + (F - 2150) * 0.0004;
  return { t, sky: skyNo('today'), sky2: skyNo('today'), drift: turn / (t * 0.0022), over: 1, flowers: 1, green: 1, trample: 0, smokes: 0, wind: 1.25, tall: 0.3, shadeClouds: 0.42, ...more };
}
const look = (vig = 0.22, blur = 0) => ({ ...CH.today.look, grade: CH.today.grade, rays: 0, flare: 0, vig, blur });
const soft = (F: number) => (F >= 2036 && F <= 2040 ? 14 - 3 * Math.abs(F - 2038) : 0);
/** a point given in the lens's own axes (x right, y up, z toward the viewer) in the world */
function fromLens(cam: Cam, x: number, y: number, z: number): V3 {
  const f = new THREE.Vector3(cam.l[0] - cam.p[0], cam.l[1] - cam.p[1], cam.l[2] - cam.p[2]).normalize();
  const r = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), u = r.clone().cross(f);
  const p = new THREE.Vector3(...cam.p).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, -z);
  return [p.x, p.y, p.z];
}
const nearCam = (F: number, k: number): Cam => {
  const hh = handheld(F, 0.12, 11);
  return { p: [SHOE[0] + hh.p[0], SHOE[1] + 0.49 - 0.02 * k + hh.p[1], SHOE[2] + 0.27 - 0.01 * k], l: [SHOE[0] + hh.l[0] * 0.2, SHOE[1] + hh.l[1] * 0.2, SHOE[2] - 0.015], f: 44, fd: 0.55, ap: 7 };
};
const blade: Prop = { id: 'blade', item: 'sabre', pos: rel(-0.02, LIFT + 0.018, 0.19), rot: [-Math.PI / 2, 0, -0.55], contact: false, state: { rust: 1, shine: 0.2, glint: 0 } };
const hand = (id: string, pos: V3, s: number, roll: number, flip: boolean, kind: 'part' | 'palms' | 'stroke'): Actor =>
  ({ id, pos, s, roll, on: 'lens', contact: false, front: kind === 'palms' ? 0 : 0.3, spec: { who: 'hand', hand: kind, sleeve: 'today', flip, res: 5 } });

/** the sleeve that crosses the lens between the two pictures */
function wipe(F: number): Actor[] {
  if (F < 2036 || F > 2040) return [];
  return [hand('wipe', [0.11 - 0.22 * seg(F, 2036, 2040, 'lin'), -0.01, -0.2], 0.085, 0.25, false, 'part')];
}

// ---------------------------------------------------------------- the horseshoe in the earth
function earth(F: number): FrameSpec {
  const cam = nearCam(F, seg(F, 2010, 2040, 'lin'));
  const push = seg(F, 2021, 2028), wide = seg(F, 2028, 2036);
  const crumbs: Flurry = { id: 'crumbs', kind: 'mote', n: 50, at: rel(0, LIFT + 0.05, 0.02), box: [0.14, 0.05, 0.1], t: F / 30, fall: 0.25, wind: [0, 0, 0.02], size: 0.3, col: '#5c3424', op: push * (1 - seg(F, 2034, 2040)), seed: 121 };
  return {
    set: 'steppe', state: meadow(F, { opened: 1, tall: 0.16, wind: 0.8, shadeClouds: 0 }), cam,
    pal: { ...CH.today.pal, level: 1.3 }, lights: { sun: sunAt(CH.today, SHOE, 2.5) },
    extra: [{ id: 'edge', pos: rel(-0.12, 0.2, -0.1), col: '#FFE6C0', i: 0.55 }],
    props: [{ id: 'soil', item: 'soil', pos: rel(0, LIFT, 0), contact: false }, { id: 'shoe', item: 'oldshoe', pos: rel(0, LIFT + 0.008, 0), rot: [-Math.PI / 2 + 0.06, 0.05, 0.17], s: 0.9, contact: false, state: { clean: 0.22 } }, blade],
    actors: [
      // the same bare hands as on the next picture, seen from behind: they come from the lower corners and stop under the iron
      hand('left', [-0.072 - 0.016 * wide - 0.06 * (1 - push), -0.121 - 0.006 * wide - 0.09 * (1 - push), -0.5], 0.095, -0.52 + 0.14 * wide, true, 'stroke'),
      hand('right', [0.072 + 0.016 * wide + 0.06 * (1 - push), -0.121 - 0.006 * wide - 0.09 * (1 - push), -0.5], 0.095, 0.52 - 0.14 * wide, false, 'stroke'),
      ...wipe(F),
    ],
    flurry: [crumbs],
    look: look(0.35, soft(F)),
  };
}

// ---------------------------------------------------------------- on two open palms
function palms(F: number): FrameSpec {
  const hh = handheld(F, 0.12, 11);
  const cam: Cam = { p: [SHOE[0] + hh.p[0], SHOE[1] + 0.92 + hh.p[1], SHOE[2] + 0.5], l: [SHOE[0] + hh.l[0] * 0.2, SHOE[1] + 0.02, SHOE[2] - 0.015], f: 44, fd: 0.55, ap: 7 };
  const weigh = seg(F, 2062, 2074), sway = Math.sin(F * 0.09) * 0.0008, z = -0.48 + 0.02 * weigh, y = -0.045 + 0.004 * weigh + sway;
  const sun = seg(F, 2050, 2066, 'lin');
  const q = fromLens(cam, 0.035, -0.09, z), k = (cam.p[1] - GY - 0.2) / (cam.p[1] - q[1]);
  const under: V3 = [cam.p[0] + (q[0] - cam.p[0]) * k, GY + 0.2, cam.p[2] + (q[2] - cam.p[2]) * k];
  return {
    set: 'steppe', state: meadow(F, { opened: 0, tall: 0.42, wind: 1.1, shadeClouds: 0.55 }), cam: { ...cam, fd: 0.48, ap: 8 },
    pal: { ...CH.today.pal, level: 1.3 }, lights: { sun: sunAt(CH.today, SHOE, 2.5) },
    extra: [{ id: 'glint', pos: fromLens(cam, -0.22 + 0.44 * sun, 0.1, z + 0.09), col: '#FFE2B0', i: 0.05 + 0.55 * (sun < 0.5 ? Math.sin(Math.PI * sun) : 0.6 + 0.4 * Math.sin(Math.PI * sun)) }],
    props: [
      { id: 'under', item: 'handshade', pos: under, s: 0.26, contact: false },
      { id: 'arms', item: 'sleeves', on: 'lens', pos: [0, y, z - 0.001], rot: [0, 0, 0.1], s: 0.138, contact: false },
      // its shadow on the skin
      { id: 'cast', item: 'shoeshade', on: 'lens', pos: [0.005, y + 0.007, z + 0.02], rot: [0, 0, 0.17], s: 0.14, contact: false },
      { id: 'held', item: 'oldshoe', on: 'lens', pos: [0, y + 0.012, z + 0.03], rot: [-0.12, 0.1 * Math.sin(Math.PI * sun) - 0.05, 0.17], s: 0.85, contact: false, state: { clean: 0.25 + 0.55 * seg(F, 2052, 2064) } }],
    actors: [hand('palms', [0, y, z], 0.138, 0.1, false, 'palms'), ...wipe(F)],
    flurry: [{ id: 'trickle', kind: 'mote', n: 45, at: fromLens(cam, 0.005, y - 0.07, z + 0.02), box: [0.035, 0.07, 0.02], t: F / 30, fall: 0.3, size: 0.28, col: '#5c3424', op: 0.9 * (1 - seg(F, 2066, 2076)), seed: 122 }],
    look: look(0.34, soft(F)),
  };
}

// ---------------------------------------------------------------- up over the ruts
function rise(F: number): FrameSpec {
  const up = seg(F, 2072, 2104, 'io'), turn = seg(F, 2072, 2098), HX = overX(54);
  const a: Cam = palms(F).cam, m = (p: V3, q: V3, k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  const cam: Cam = { p: m(a.p, [HX - 0.3, GY + 2.6, D[2] + 3.5], up), l: m(a.l, [HX + 0.1, 0.9, 54], turn), f: 44 - 8 * up, fd: track<number>(F, [[2076, 0.5], [2090, 14]]), ap: 5 };
  const wide = seg(F, 2076, 2092);
  return {
    set: 'steppe', state: meadow(F, { tall: 0.34 + 0.1 * wide }), cam,
    pal: { ...CH.today.pal, level: 1.3 }, lights: { sun: sunAt(CH.today, [D[0], GY, D[2] - 20 * wide], 5 + 22 * wide) },
    flurry: [{ id: 'seed', kind: 'mote', n: 260, box: [2.5, 1.5, 3.5], t: F / 30, wind: [0.45, 0.06, 0], size: 0.8, col: '#FFFBE8', op: 0.75, seed: 111 }],
    look: look(),
  };
}

// ---------------------------------------------------------------- the picture that stays
const LX = -14.2, HORSE: V3 = [-12.95, ground(-12.95, -3) + 0.005, -3], POST: V3 = [-14.9, ground(-14.9, 8.2), 8.2];
const GUSTS = [2112, 2126, 2140];
function last(F: number): FrameSpec {
  const push = seg(F, 2092, 2178, 'lin'), hh = handheld(F, 0.25, 12), eye = ground(LX, 14) + 1.2;
  const cam: Cam = { p: [LX + hh.p[0], eye + hh.p[1], 14.4 - 0.65 * push], l: [LX + hh.l[0], eye + 0.45, -3], f: 29, fd: 16, ap: 4.6, roll: hh.roll * 0.25 };
  let surge = 0;
  const props: Prop[] = [
    { id: 'post', item: 'hitchpost', pos: POST, rot: [0, -0.3, -0.035], s: 1.14 },
    { id: 'cloth', item: 'ribbon', pos: [POST[0] + 0.12, POST[1] + 2.0, POST[2]], contact: false, state: { t: F / 30, wind: 0.7 + 0.12 * Math.sin(F * 0.07) } },
  ];
  const gust: State = {};
  GUSTS.forEach((g, i) => {
    const u = (F - g) / 22;
    surge = Math.max(surge, u > 0 && u < 1.5 ? Math.sin(Math.PI * u / 1.5) : 0);
    gust['g' + (i + 1)] = 10 - 13 * clamp01(u); gust['k' + (i + 1)] = u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 0.6 : 0;
  });
  props.push({ id: 'grass', item: 'meadow', pos: [0, 0, 0], contact: false, state: { ...gust, x: LX, z0: -5.5, z1: 11.5, t: F / 30 } });
  const raise = seg(F, 2142, 2150);
  const horse: Beast = { id: 'far', clip: 'stand', ph: F / 80, pos: HORSE, yaw: -Math.PI / 2 + 0.22, pitch: 0.175, coat: 'hero', tack: 'none',
    neck: -0.72 + 1.12 * raise + 0.04 * Math.sin(F * 0.19) * (1 - raise), look: track<number>(F, [[2143, 0], [2154, 1.2]]), ears: track<number>(F, [[2141, -0.15], [2147, 1]]),
    blink: F > 2157 && F < 2163 ? 1 - Math.abs(F - 2160) / 3 : 0 };
  // low from the right and behind: a burning edge along back and mane
  const sun = sunAt(CH.today, HORSE, 14), dir = [0.72, 0.36, -0.6], n = 110;
  return {
    set: 'steppe', state: meadow(F, { tall: 0.62, wind: 1.25 + 0.9 * surge, shadeClouds: 0.16 }), cam,
    pal: { ...CH.today.pal, level: 1.28 },
    lights: { sun: { ...sun, pos: [HORSE[0] + dir[0] * n, HORSE[1] + dir[1] * n, HORSE[2] + dir[2] * n], col: '#FFE9C0', rim: 3 } },
    beasts: [horse], props,
    smoke: [{ id: 'cloud', kind: 'cloud', pos: [HORSE[0] + 3.2, eye + 3, -85], size: [19, 7.5, 4], n: 64, puff: 2.6, t: F / 90, seed: 131, col: '#FFF6E6', lit: 2.4, op: 0.8, wind: [0.5, 0, 0],
      glow: [{ p: [HORSE[0] + 12, eye + 14, -78], r: 24, col: '#FFF0D8', i: 0.55 }] }],
    // a warm light on the old wood and the cloth, from the side of the sun
    extra: [{ id: 'wood', pos: [POST[0] + 1.3, POST[1] + 1.6, POST[2] + 1.0], col: '#FFE2B4', i: 2.5 }, { id: 'edge', pos: [HORSE[0] + 0.7, HORSE[1] + 2.4, HORSE[2] - 1.3], col: '#FFDC9C', i: 14 }],
    flurry: [
      { id: 'seed', kind: 'mote', n: 420, box: [2.4, 1.3, 5], t: F / 30, wind: [0.5, 0.05, -0.5 - 1.5 * surge], size: 0.85, col: '#FFFBE8', op: 0.8, seed: 123 },
      { id: 'blown', kind: 'grass', n: 90, box: [2.5, 1, 5], t: F / 30, wind: [0.7, 0.08, -0.8 - 2 * surge], fall: 0.05, size: 0.6, op: 0.15 + 0.35 * surge, seed: 124 },
    ],
    look: look(0.24),
  };
}

function frame(F: number): FrameSpec {
  if (F < 2038) return { ...earth(F), ...join(s10, F, { from: 2010, to: 2018 }) };
  if (F < 2076) return palms(F);
  if (F < 2088) return { ...rise(F), under: { spec: palms(F), k: 1 - seg(F, 2076, 2086) } };
  if (F < 2092) return rise(F);
  if (F < 2104) return { ...last(F), under: { spec: rise(F), k: 1 - seg(F, 2092, 2104) } };
  return last(F);
}
const s11: SegmentMod = { id: 's11', from: 2010, to: 2172, frame };
export default s11;
