// s10 (1860-2010): a sabre in the ground while the years run over it. Behind it two different pictures:
// the LEGEND, an old faded painting (sepia, standing still: a rider leaps at a tank), and the TRUTH, sharp and in colour (riders go away from us through the gap between tanks).
//  frame      lens (angle round the sabre, radius)          seen
//  1860-1884  -0.8 rad, 2.2 m, out of the dark              dawn, bare autumn earth, the sun begins to run
//  1866-1945  -0.55, 1.85, looking a little past            the painting beside the sabre; 1884 snow falls and covers
//  1928-1952  swings to 0.4                                 thaw, wet, then green; the painting dissolves 1936-1945
//  1945-1988  0.4..0.5, 1.6, focus on the riders            they ride into the bright dust in the gap and are gone in it; flowers, dry gold
//  1976-2001                                                snow again; the tanks sink into it
//  1994-2010                                                the lens sinks into the grass that closes over everything
import * as THREE from 'three';
import { ground, MARKS } from '../lib/steppe/land';
import { handheld, ride, seg, track } from '../film/kit';
import { CH, mixCh, skyNo, sunAt, type Chapter, type SkyName } from '../film/looks';
import { dustTrail, kicks } from '../film/air';
import type { Beast, Coat, FrameSpec, Prop, SegmentMod, Smoke, V3 } from '../types';

const S = MARKS().sabre;
/** a place seen from the sabre along the look of lens angle th: D metres beyond it, side metres to the right */
const at = (th: number, D: number, side: number, dy = 0): V3 => {
  const x = S[0] - Math.sin(th) * D + Math.cos(th) * side, z = S[2] - Math.cos(th) * D - Math.sin(th) * side;
  return [x, ground(x, z) + dy, z];
};
/** yaw of something that moves fwd away from the lens and side to the right */
const heading = (th: number, fwd: number, side: number) => Math.atan2(-Math.sin(th) * fwd + Math.cos(th) * side, -Math.cos(th) * fwd - Math.sin(th) * side);
const OLD = -0.56, NEW = 0.45;

// ---------------------------------------------------------------- the years
const SEASONS: [number, Chapter, SkyName][] = [
  [1860, CH.dawn, 'dawn'], [1878, CH.sunset, 'seasons'], [1896, CH.winter, 'winter'], [1940, CH.battle, 'battle'], [1964, CH.spring, 'spring'],
  [1976, CH.battle, 'battle'], [1987, CH.winter, 'winter'], [2005, CH.today, 'today'],
];
function season(F: number) {
  let i = 0; while (i + 1 < SEASONS.length && SEASONS[i + 1][0] <= F) i++;
  const a = SEASONS[i], b = SEASONS[Math.min(i + 1, SEASONS.length - 1)], k = b[0] > a[0] ? seg(F, b[0] - 14, b[0]) : 0;
  return { c: mixCh(a[1], b[1], k), sky: a[2], sky2: b[2], k };
}

function sabre(F: number): Prop {
  const lean = track<number>(F, [[1864, 0.05], [1920, 0.13], [1960, 0.24], [2000, 0.44, 'lin']]), sink = 0.15 * seg(F, 1880, 2004, 'lin');
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean), d = new THREE.Vector3(0, 1, 0).applyQuaternion(q), L = 0.76 - sink;
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -1.5)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ'), y = ground(S[0], S[2]);
  return { id: 'sabre', item: 'sabre', pos: [S[0] + d.x * L, y + d.y * L, S[2] + d.z * L], rot: [e.x, e.y, e.z], contact: false,
    state: { rust: seg(F, 1884, 1996, 'lin'), glint: F < 1884 ? seg(F, 1866, 1882) : 0, shine: 1 - 0.45 * seg(F, 1900, 1990) } };
}

const lensAngle = (F: number) => track<number>(F, [[1860, -0.82], [1884, -0.66, 'out'], [1928, -0.5, 'lin'], [1952, 0.4], [1996, 0.52, 'lin'], [2010, 0.6]]);
function lens(F: number) {
  const th = lensAngle(F);
  const r = track<number>(F, [[1860, 2.2], [1928, 1.85, 'lin'], [1996, 1.6, 'lin'], [2010, 0.8]]);
  const sink = seg(F, 1994, 2010, 'in');
  const h = 0.56 - 0.3 * sink, hh = handheld(F, 0.35, 10), g = ground(S[0], S[2]);
  const p = at(th, -r, 0); p[1] = g + h;
  // while the painting stands, the lens looks past the sabre, so that the sabre stands beside horse, rider and tank
  const old = seg(F, 1862, 1880) * (1 - seg(F, 1934, 1950)), side = -0.245 * old, far = seg(F, 1940, 1950) * (1 - seg(F, 1984, 1996));
  return { p: [p[0] + hh.p[0], p[1] + hh.p[1], p[2] + hh.p[2]] as V3, l: [S[0] + Math.cos(th) * side + hh.l[0] * 0.4, g + 0.63 + 0.12 * old - 0.55 * sink + hh.l[1] * 0.4, S[2] - Math.sin(th) * side] as V3, f: 40,
    fd: r + far * 13, ap: 8 - 5.5 * far - 5 * old, roll: hh.roll * 0.5 };
}

// ---------------------------------------------------------------- the plain picture: the field, the years, and (from 1938) what really happened
function field(F: number): FrameSpec {
  const { c, sky, sky2, k } = season(F);
  const snow = track<number>(F, [[1884, 0], [1906, 1], [1924, 1], [1946, 0], [1977, 0], [1990, 0.9], [1996, 0.8], [2008, 0]]);
  const az = -2.2 + (F - 1860) * 0.052, el = 0.22 + 0.5 * Math.abs(Math.sin((F - 1860) * 0.042 + 0.4));
  const sun = sunAt(c, S, 7), dir: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const smoke: Smoke[] = [], beasts: Beast[] = [], props: Prop[] = [sabre(F)], bursts: NonNullable<FrameSpec['bursts']> = [];

  if (F >= 1933 && F < 2002) {
    // two dark tanks and the gap between them; in the next winter the field takes them
    const gone = 0.35 * seg(F, 1980, 1990) + 0.65 * seg(F, 1991, 2001, 'in');
    ([[-4.9, 24, 0.35], [5.0, 25, -0.4]] as const).forEach(([side, Dt, turn], i) =>
      props.push({ id: 'row' + i, item: 'tankfar', pos: at(NEW, Dt, side, -3 * gone), rot: [0.05 * gone * (i ? 1 : -1), heading(NEW, -1, i ? -0.45 : 0.45), 0.08 * gone], state: { turn, lift: 0.03 }, contact: false }));
    // bright dust stands in the middle of the gap; at the end it rolls forward and takes the riders
    const settle = seg(F, 1987, 2000), swallow = seg(F, 1972, 1986);
    smoke.push({ id: 'gold', kind: 'wall', pos: at(NEW, 42 - 16 * swallow, 0.5, -0.5 - 3 * settle), size: [13 - 4 * swallow, 4.2, 2.5], n: 46, puff: 1.5, t: F / 30, seed: 120, col: '#F4D095', op: (0.7 + 0.3 * swallow) * (1 - settle), wind: [0.3, 0.1, 0] });
    smoke.push({ id: 'col', kind: 'column', pos: at(NEW, 60, -9), size: [1.6, 10, 2], n: 20, puff: 1.4, t: F / 30, seed: 101, col: '#6E5A68', op: 0.8 * (1 - settle) });
  }
  if (F >= 1938 && F < 1989) {
    // the riders ride away from us into the gap; they shrink a little faster than the road alone would make them
    const small = 1 - 0.45 * seg(F, 1948, 1984, 'lin');
    const men: [number, number, Coat, number][] = [[1.4, 11.5, 'hero', 0], [-1.3, 16, 'grey', 2], [2.9, 17, 'bay', 4], [0.2, 20.5, 'black', 1], [2.0, 23, 'chestnut', 6], [-0.8, 25, 'dun', 3]];
    const t = (F - 1948) / 30;
    men.forEach(([side, D0, coat, v], i) => {
      const road = { from: at(NEW, D0, side), yaw: heading(NEW, 46 - D0, 0.6 - side), speed: 13.5 + (i % 3) * 0.4, ph0: i * 0.37 };
      const q = ride(t, road); q.pos[1] = ground(q.pos[0], q.pos[2]) + 0.025;
      beasts.push({ id: 'r' + i, clip: 'gallop', ph: q.ph, pos: q.pos, yaw: road.yaw, coat, tack: 'saddle', lod: i < 3 ? 0 : 1, ears: -0.6, s: small,
        rider: { s: 1.1 * small, spec: { who: 'rider', v, seat: { sword: i % 3 === 2 ? 'shoulder' : i % 2 ? 'forward' : 'up', ph: q.ph - Math.floor(q.ph), wind: 1, rise: 0.45 }, face: { name: 'resolve' } } } });
      if (i > 4) smoke.push(dustTrail('dust' + i, road, t, { width: 0.3, rise: 0.5, puff: 0.45, op: 0.25, col: '#E4BC84' }));
      bursts.push(...kicks('k' + i, road, t, { n: 4 }));
    });
  }
  const falling = F < 1924 || (F > 1976 && F < 1996) ? snow : 0;
  const th = lensAngle(F);
  return {
    set: 'steppe',
    state: { t: (F - 1860) / 30, sky: skyNo(sky), sky2: skyNo(sky2), skyK: k, drift: 55, smokes: 0.25, wind: 0.8 + 0.7 * seg(F, 1884, 1900) * (1 - seg(F, 1920, 1940)), trample: 0,
      snow, wet: track<number>(F, [[1920, 0], [1934, 1], [1942, 0.6], [1952, 0]]), green: track<number>(F, [[1932, 0], [1946, 1], [1964, 1], [1974, 0], [2000, 0], [2010, 0.8]]),
      flowers: track<number>(F, [[1942, 0], [1954, 1], [1966, 1], [1974, 0], [1998, 0], [2010, 0.7]]),
      tall: track<number>(F, [[1860, 0.2], [1936, 0.2], [1956, 0.28], [1972, 0.45], [1980, 0.3], [1990, 0.45], [2006, 1]]), shadeClouds: 0.3 },
    cam: lens(F),
    pal: c.pal, lights: { sun: { ...sun, pos: [S[0] + dir[0] * 120, S[1] + dir[1] * 120, S[2] + dir[2] * 120] } },
    // the sabre never goes black: a violet inside from our side, an edge of warm light from behind
    extra: [{ id: 'fill', pos: at(th, -0.6, -0.45, 0.95), col: '#B49CFF', i: 2.6 }, { id: 'edge', pos: at(th, 0.4, 0.35, 1.0), col: '#FFC888', i: 3 }],
    props, beasts, bursts, smoke,
    flurry: [
      ...(falling > 0.02 ? [{ id: 'snow', kind: 'snow' as const, n: 1500, box: [3, 2.2, 4] as V3, t: F / 30, wind: [0.5, 0, 0.1] as V3, fall: 0.8, size: 1.1, op: Math.min(1, falling * 1.4), seed: 102 }] : []),
      ...(F > 1944 && F < 1972 ? [{ id: 'petal', kind: 'petal' as const, n: 260, box: [2.5, 1.6, 3.5] as V3, t: F / 30, wind: [0.8, 0.1, 0] as V3, fall: 0.2, size: 0.8, seed: 103 }] : []),
      { id: 'grass', kind: 'grass', n: 120, box: [2.5, 1.2, 3], t: F / 30, wind: [1.4, 0.1, 0.2], fall: 0.1, op: 0.8 * (1 - snow), seed: 104 },
    ],
    look: { ...c.look, grade: c.grade, vig: 0.42, rays: 0, flare: 0, dim: 0.62 * (1 - seg(F, 1860, 1878)) },
  };
}

// ---------------------------------------------------------------- the painting
/** the arm and the raised blade, laid where the lens of frame 1900 sees them left of the rider's head, a little behind him; it stands in the world with the rest */
function blow(horse: V3, dth: number, dy: number): Prop {
  const cam = lens(1900), P = new THREE.Vector3(...cam.p), m = new THREE.Matrix4().lookAt(P, new THREE.Vector3(...cam.l), new THREE.Vector3(0, 1, 0));
  const d = new THREE.Vector3(horse[0], horse[1] + 1.4, horse[2]).sub(P).dot(new THREE.Vector3(0, 0, -1).applyMatrix4(m)) - 0.1, F = 960 / Math.tan(20 * Math.PI / 180);
  const q = new THREE.Vector3((332 - 540) / F * d, -(808 - 960) / F * d, -d).applyMatrix4(m).add(P), up = new THREE.Vector3(0, 1, 0);
  // it turns round the sabre with the rest of the picture
  q.sub(new THREE.Vector3(...S)).applyAxisAngle(up, dth).add(new THREE.Vector3(...S)); q.y += dy;
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeRotationY(dth).multiply(m));
  return { id: 'blow', item: 'mythblade', pos: [q.x, q.y, q.z], rot: [e.x, e.y, e.z], s: d / F, contact: false };
}
function legend(F: number): FrameSpec {
  const base = field(F);
  // a leap painted once and never moving: fore legs up, the sabre high, the tank filling the right half
  // (the whole old picture sits a little right and low, to leave room for the raised blade)
  // the lens creeps round the sabre and the far picture goes most of the way with it, or the hilt would cross the rider's face
  const dth = 0.9 * (lensAngle(Math.min(F, 1928)) - lensAngle(1896)), old = OLD + dth, horse0 = at(OLD, 8.0, -2.07, 0.21);
  const horse = at(old, 8.0, -2.07, 0.21), tank = at(old, 9.4, 0.93, -0.25);
  const beasts: Beast[] = [{ id: 'myth', clip: 'gallop', ph: 0.42, pos: horse, yaw: heading(old, 0.12, 1), pitch: -0.42, coat: 'black', tack: 'saddle', neck: 0.45, ears: 0.4, lod: 0, contact: false,
    rider: { spec: { who: 'rider', v: 3, seat: { sword: 'none', ph: 0.42, wind: 1, rise: 0.7 }, face: { name: 'resolve' }, res: 5 } } }];
  const props: Prop[] = [sabre(F), blow(horse0, dth, horse[1] - horse0[1]), { id: 'myth-tank', item: 'tank', pos: tank, s: 0.82, rot: [0, heading(old, -0.75, -1), 0], state: { turn: 0.8, lift: -0.14 } }];
  const puffs = (id: string, D: number, side: number, w: number, h: number, seed: number): Smoke => ({ id, kind: 'burst', pos: at(old, D, side), size: [w, h, w * 0.5], n: 24, puff: 0.5, t: 1.6, seed, col: '#E8D8BA', op: 0.85 });
  return {
    ...base, beasts, props, bursts: [], smoke: [puffs('c1', 7.6, -3.42, 0.9, 1.3, 111), puffs('c2', 9.5, -1.38, 1.3, 0.6, 112),
      { id: 'back', kind: 'wall', pos: at(old, 22, 0), size: [24, 4, 3], n: 40, puff: 1.8, t: 3, seed: 114, col: '#CDB494', op: 0.8 }],
    extra: [{ id: 'fill', pos: at(old, 4, -1.5, 2.2), col: '#FFE8C0', i: 18 }],
    look: { ...base.look, grade: { sat: 0.2, con: 0.94, gain: [1.08, 0.98, 0.82], lift: [0.045, 0.025, 0.005], split: ['#3C2410', '#FFE8BC', 0.35] }, vig: 0.85, grain: 0.85, ca: 0 },
  };
}

function frame(F: number): FrameSpec {
  // the painting comes out of the dawn, and in the thaw it gives way to what was
  const k = seg(F, 1866, 1878) * (1 - seg(F, 1936, 1945));
  if (k >= 0.999) return legend(F);
  const plain = field(F);
  if (k > 0.001) plain.under = { spec: legend(F), k };
  return plain;
}
const s10: SegmentMod = { id: 's10', from: 1860, to: 2010, frame };
export default s10;
