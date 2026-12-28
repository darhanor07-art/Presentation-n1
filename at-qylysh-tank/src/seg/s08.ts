// s08 (1470-1710): silence. Riderless horses out of the smoke, the hero's horse with the white scarf, the column of prisoners, the friend.
// World: steppe, ash light; the lens looks toward -z, the column walks to the right (+x).
//  frame      lens (p -> l, f)                       seen
//  1470-1484  (0,.95,30.5)->(0,1,24) 48              only grey, moving
//  1484-1540  creeps down to (0,.8,30.2)             first horse (bay) comes out of the smoke toward and past on the right; stirrups swing 1504
//  1540-1570  (0,.8,30.2)->(0,1,26) 50               lost cap in the grass at the lens; grey and chestnut cross behind
//  1575-1625  (0,1.35,30.7)->(.1,1.15,26) 50         the hero's horse stops half turned, white scarf on the saddle, turns its head to us
//  1625-1660  passes the saddle on its far side      scarf close; the smoke opens on the column
//  1662-1710  (1.25,1.55,23.9)->friend 41            the friend comes level, looks, his eyes open, weeps, bows his head and walks on; light falls
import { clamp, hash } from '../lib/geo';
import { ground } from '../lib/steppe/land';
import { camera, handheld, join, seg, track, type CamKey } from '../film/kit';
import { CH, skyNo, sunAt } from '../film/looks';
import { act, capWalk } from '../people';
import s07 from './s07';
import type { Actor, Beast, Coat, CrowdMan, FrameSpec, Pose, SegmentMod, V3 } from '../types';

const G = (x: number, z: number, dy = 0): V3 => [x, ground(x, z) + dy, z];
const WALK = 1.7;

// ---------------------------------------------------------------- the horses
/** a riderless horse walking in a straight line: at frame f0 it is at (x0, z0), v = metres per frame */
function stray(id: string, F: number, coat: Coat, x0: number, z0: number, f0: number, vx: number, vz: number, ph0: number, lod: 0 | 1): Beast {
  const x = x0 + vx * (F - f0), z = z0 + vz * (F - f0), d = Math.hypot(vx, vz) * (F - f0);
  return { id, clip: 'walk', ph: ph0 + d / WALK, pos: G(x, z), yaw: Math.atan2(vx, vz), coat, tack: 'saddle', lod,
    swing: 0.28 * Math.sin((F - 1504) * 0.17 + ph0 * 6) * (0.6 + 0.4 * Math.sin(F * 0.05)), neck: -0.12 + 0.05 * Math.sin(F * 0.06 + ph0 * 5), ears: -0.1 };
}
const HSTOP: [number, number] = [0.25, 26.3];
function hero(F: number): Beast {
  // walks in from the smoke at the right and comes to rest half turned
  const u = clamp((F - 1506) / 100), e = 1 - (1 - u) ** 1.7, x = 2.5 + (HSTOP[0] - 2.5) * e, z = 22.6 + (HSTOP[1] - 22.6) * e, d = Math.hypot(HSTOP[0] - 2.5, HSTOP[1] - 22.6) * e;
  const yaw = track(F, [[1506, -0.55], [1570, -0.6], [1606, -1.02]]), stands = F >= 1604;
  return { id: 'hero', clip: stands ? 'stand' : 'walk', ph: stands ? (F - 1604) / 105 : 0.18 + d / WALK, pos: G(x, z), yaw, coat: 'hero', tack: 'saddle', lod: 0,
    neck: track(F, [[1506, -0.2], [1555, -0.2], [1564, -0.32], [1576, -0.12], [1600, -0.1], [1622, 0.12]]),
    look: track(F, [[1596, 0], [1624, 0.95]]) + 0.03 * Math.sin(F * 0.05), ears: track(F, [[1590, -0.2], [1606, 1]]),
    blink: F > 1634 && F < 1640 ? 1 - Math.abs(F - 1637) / 3 : 0,
    swing: 0.16 * Math.sin(F * 0.19) * (1 - 0.7 * seg(F, 1606, 1650)) };
}

// ---------------------------------------------------------------- the column
const PATH: [number, number][] = [[-62, -52], [-30, -8], [-13, 15.5], [-4.5, 20.3], [1.25, 20.8], [26, 21]];
const LEN = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
const TOTAL = LEN.reduce((a, b) => a + b, 0), SF = TOTAL - (26 - 1.25);     // the friend's place on the path at 1664
function on(s: number, side: number): [number, number] {
  let i = 0; s = clamp(s, 0, TOTAL);
  while (i < LEN.length - 1 && s > LEN[i]) s -= LEN[i++];
  const a = PATH[i], b = PATH[i + 1], k = s / LEN[i], dx = (b[0] - a[0]) / LEN[i], dz = (b[1] - a[1]) / LEN[i];
  return [a[0] + (b[0] - a[0]) * k + dz * side, a[1] + (b[1] - a[1]) * k - dx * side];
}
const SPEED = 0.5 / 30, frac = (x: number) => x - Math.floor(x);
// the near men: [offset along the path, lane (+ = farther from the lens), who, scale]
const NEAR: [number, number, number, number][] = [[1.35, -0.5, 2, 1.02], [-1.4, -0.55, 0, 0.99], [2.6, 0.25, 4, 0.96], [-2.55, 0.15, 3, 1.03], [-0.55, -1.35, 5, 1], [3.9, -0.9, 1, 1.01], [-3.9, -0.6, 2, 0.97], [0.75, -1.9, 0, 0.98], [-5.2, 0.1, 4, 1], [5.2, 0.1, 5, 0.99]];
function column(F: number, cam: V3): { actors: Actor[]; crowd: CrowdMan[] } {
  const t = (F - 1664) * SPEED, actors: Actor[] = [], crowd: CrowdMan[] = [];
  NEAR.forEach(([o, lane, v, s], i) => {
    const d = SF + o + t * (1 + 0.04 * (hash(i, 3) - 0.5)), [x, z] = on(d, -lane), p = capWalk(frac(d / (0.6 * s) + hash(i, 5)));
    actors.push({ id: 'cap' + i, pos: G(x, z), s, spec: { who: 'captive', v, view: 'side', pose: p, face: { name: v % 3 === 2 ? 'shut' : v % 2 ? 'sorrow' : 'tired', look: [0.2, -0.6] }, res: 3.5 }, dim: 0.82, tint: '#8C84A6' });
  });
  // the friend: walks, sees the horse with the white scarf, and the eyes follow it
  const d = SF + t, [x, z] = on(d, 0), w = capWalk(frac(d / 0.6 + 0.1)), sees = seg(F, 1662, 1672), bow = seg(F, 1693, 1708);
  const pose: Pose = { ...w, head: [w.head[0] * (1 - sees) + 1 * sees + 6 * bow, w.head[1] * (1 - sees) + 1 * sees - 17 * bow], tilt: w.tilt * (1 - sees) - 0.02 * sees + 0.2 * bow, turn: 0.25 * sees * (1 - bow) };
  const face = act(F, [
    [1600, { name: 'tired', m: { pale: 0.3 } }],
    [1672, { name: 'sorrow', m: { lu: 0.75, bi: 0.95, bo: -0.1, pu: 0.85, wet: 0.45, mo: 0.14, pale: 0.4 } }, 9],
    [1684, { name: 'weep', m: { mc: -0.35, mp: 0.75, wet: 1, tear: 0.55, bi: 1, cb: 0.85, lu: 0.1, mo: 0 } }, 10],
    [1698, { name: 'sorrow', m: { lu: -0.55, wet: 1, tear: 0.85, mp: 0.8, bi: 0.8, cb: 0.7 } }, 9],
  ], { seed: 6, breath: 14, tremble: 0.7 * seg(F, 1678, 1686), look: [[1600, [0.1, -0.7]], [1662, [0.1, -0.5]], [1665, [-0.15, -0.1]], [1696, [0, -0.9]]] });
  actors.push({ id: 'friend', pos: G(x, z), s: 1, spec: { who: 'captive', v: 6, view: F < 1663 ? 'side' : 'q', pose, face, res: F > 1640 ? 6 : 4 }, dim: 1.12 });
  // everybody else, two and three abreast, out to the horizon
  for (let lane = -1; lane <= 1; lane++) for (let i = 0; ; i++) {
    const h = hash(i, lane + 9), s0 = i * 1.02 + h * 0.4 + lane * 0.31 + 0.6;
    if (s0 > TOTAL + 3) break;
    const s = s0 + t, rel = s - SF - t;
    if (rel > -6.2 && rel < 6.4 && lane < 1) continue;
    const [px, pz] = on(s, -(lane * 0.95 + (h - 0.5) * 0.3) - (lane === 1 ? 0.5 : 0));
    if (Math.hypot(px - cam[0], pz - cam[2]) < 4.5) continue;
    crowd.push({ cell: `cap${(i * 5 + lane + 7) % 6}.${Math.floor(frac(s / 0.6 + h) * 8)}`, pos: G(px, pz), s: 0.96 + 0.08 * hash(i, 41 + lane), contact: pz > 10, dim: 0.82, lit: 0.75 });
  }
  // the far column, from edge to edge on the horizon
  for (let i = 0; i < 260; i++) {
    const h = hash(i, 77), x2 = -75 + i * 0.6 + h * 0.3 + t, z2 = -34 - (i % 3) * 1.1 - 2.5 * Math.sin(x2 * 0.06);
    crowd.push({ cell: `cap${i % 6}.${Math.floor(frac(x2 / 0.6 + h) * 8)}`, pos: G(x2, z2), s: 1.02 + 0.1 * h, contact: false, dim: 0.85, lit: 0.65 });
  }
  return { actors, crowd };
}

// ---------------------------------------------------------------- the frame
function frame(F: number): FrameSpec {
  const fx = 1.25 + (F - 1664) * SPEED;      // the friend, along x
  const keys: CamKey[] = [
    { at: 1470, p: [0, 0.98, 30.6], l: [0, 1.0, 24], f: 48, fd: 6 },
    { at: 1500, p: [0, 0.92, 30.5], l: [0.25, 1.0, 24], f: 48, fd: 6.5 },
    { at: 1542, p: [0, 0.84, 30.25], l: [0.05, 0.6, 26], f: 52, fd: 2.65, ap: 7 },
    { at: 1570, p: [0, 0.9, 30.3], l: [0.05, 0.75, 26.5], f: 51, fd: 4.2, ap: 7 },
    { at: 1602, p: [0.0, 1.28, 30.85], l: [0.1, 1.08, 26.3], f: 49, fd: 4.4 },
    { at: 1626, p: [0.05, 1.36, 30.55], l: [0.05, 1.15, 26.3], f: 47, fd: 4.0, ap: 10 },
    { at: 1641, p: [2.0, 2.2, 28.3], l: [0.2, 1.3, 26.0], f: 44, fd: 2.3, ap: 8 },
    { at: 1654, p: [3.0, 2.7, 26.5], l: [1.0, 1.0, 21.5], f: 43, fd: 4.5, ap: 9, ease: 'lin' },
    { at: 1669, p: [1.3, 1.52, 24.0], l: [1.28, 1.02, 20.8], f: 41, fd: 3.2, ap: 11, ease: 'out' },
  ];
  const cam = camera(F, keys), hh = handheld(F, F < 1660 ? 0.8 : 0.45, 8);
  if (F >= 1669) { const k = seg(F, 1669, 1710, 'lin'); cam.p = [fx + 0.05, 1.52 - 0.02 * k, 24.0 - 0.25 * k]; cam.l = [fx + 0.03, 1.02 - 0.03 * k, 20.8]; cam.fd = 3.2 - 0.25 * k; }
  cam.p = [cam.p[0] + hh.p[0], cam.p[1] + hh.p[1], cam.p[2] + hh.p[2]]; cam.l = [cam.l[0] + hh.l[0], cam.l[1] + hh.l[1], cam.l[2] + hh.l[2]]; cam.roll = hh.roll;

  const beasts: Beast[] = [];
  if (F >= 1478 && F < 1622) beasts.push(stray('h1', F, 'bay', 0.75, 23.2, 1484, 0.0085, 0.062, 0.1, 0));
  if (F >= 1502 && F < 1650) beasts.push(stray('h2', F, 'grey', -3.3, 23.4, 1528, 0.062, -0.004, 0.45, 0));
  if (F >= 1522 && F < 1700) beasts.push(stray('h3', F, 'chestnut', 3.6, 21.9, 1534, -0.042, -0.002, 0.8, 1));
  // one comes close past the lens on the left, another walks away across the middle
  if (F >= 1500 && F < 1575) beasts.push({ ...stray('h4', F, 'black', -0.95, 24.6, 1515, -0.011, 0.085, 0.65, 0), swing: 0.4 * Math.sin(F * 0.23) });
  if (F >= 1496 && F < 1640) beasts.push(stray('h5', F, 'dun', 0.25, 22.7, 1515, -0.027, 0.022, 0.3, 1));
  beasts.push(hero(F));

  const col = F > 1530 ? column(F, cam.p) : { actors: [], crowd: [] };
  const props: FrameSpec['props'] = [
    { id: 'scarf', item: 'scarfOn', pos: [0, 0.005, -0.02], on: { beast: 'hero', at: 'seat' }, state: { t: F / 30 * 0.6, wind: 0.22 + 0.1 * Math.sin(F * 0.07) } },
    { id: 'cap', item: 'lostcap', pos: G(-0.1, 28.35, 0.07), rot: [-0.06, 0.2, 0.12], s: 1.15 },
  ];
  const clear = seg(F, 1484, 1640), dark = seg(F, 1678, 1712);
  const smoke: FrameSpec['smoke'] = [
    { id: 'veil', kind: 'wall', pos: [0, -0.3, 22.7 - 0.8 * seg(F, 1560, 1640)], size: [16, 3.4, 2.4], n: 90, puff: 0.8, t: F / 30 * 0.45, seed: 81, col: '#B4A9AC', op: 0.72 - 0.6 * clear, wind: [0.3, 0.03, 0] },
    { id: 'low', kind: 'mist', pos: [0, -0.1, 18], size: [26, 0.9, 12], n: 24, puff: 1.6, t: F / 30 * 0.45, seed: 82, col: '#B9AEB2', op: 0.5 - 0.3 * clear, wind: [0.2, 0, 0] },
    { id: 'far', kind: 'wall', pos: [0, -1, -48], size: [120, 7, 8], n: 34, puff: 4.5, t: F / 30 * 0.45, seed: 83, col: '#A89CA6', op: 0.55, wind: [0.4, 0, 0] },
  ];
  if (F < 1504) for (let i = 0; i < 2; i++) smoke.push({ id: 'front' + i, kind: 'mist', pos: [(i ? 0.9 : -1) + (F - 1470) * (i ? -0.02 : 0.025), i ? 0.2 : -0.2, 28.2 - i * 1.4], size: [4.5, 2.4, 1], n: 16, puff: 0.6 + 0.2 * i, t: F / 30, seed: 84 + i, col: i ? '#C9BEBC' : '#77707C', op: 0.75 * (1 - seg(F, 1486, 1504)), wind: [i ? -0.6 : 0.7, 0.12, 0] });

  const sun = sunAt(CH.ash, [0.4, 0, 24], 9);
  return {
    ...join(s07, F, { from: 1470, to: 1480 }),
    set: 'steppe', state: { t: F / 30 * 0.45, sky: skyNo('ash'), sky2: skyNo('dusk'), skyK: 0.3 * dark, skyDim: 0.25 * dark, smokes: 0.7, wind: 0.45, tall: 0.36, trample: 0.8 },
    cam, pal: { ...CH.ash.pal, level: 1.18 - 0.28 * dark, ambI: 0.85, expo: 1 - 0.12 * dark, fogNear: 6, fogFar: 140 },
    lights: { sun: { ...sun, i: CH.ash.E * (1 - 0.55 * dark) } },
    extra: F > 1625 ? [{ id: 'fill', pos: [fx - 1.6, 2.4, 22.8], col: '#FFE6D0', i: 4 * seg(F, 1650, 1668) * (1 - 0.6 * dark) }] : [],
    beasts, actors: col.actors, crowd: col.crowd, props, smoke,
    flurry: [...(F < 1510 ? [{ id: 'flakes', kind: 'mote' as const, col: '#6E6672', n: 90, box: [0.8, 1.3, 1.6] as V3, t: F / 30, wind: [0.2, 0, 0] as V3, fall: 0.25, size: 1.7, op: 0.95, seed: 86 }] : []), { id: 'ash', kind: 'mote', col: '#7A7280', n: 420, box: [3.5, 2, 4], t: F / 30 * 0.45, wind: [0.25, 0, 0.05], fall: 0.12, size: 0.8, op: 0.75, seed: 85 }],
    fx: F >= 1560 && F < 1580 ? [{ kind: 'breath', pos: [HSTOP[0] - 0.95, 1.25, 26.25], u: (F - 1560) / 20, s: 1.6, seed: 8, dir: [-1, -0.2, 0.4] }] : [],
    look: { ...CH.ash.look, grade: { ...CH.ash.grade, sat: 0.5 }, vig: 0.4 + 0.15 * dark, rays: 0, ca: 0, dim: 0.1 * dark, blur: 7 * seg(F, 1642, 1647) * (1 - seg(F, 1650, 1660)),
      tint: F < 1500 ? ['#8E858C', 0.7 * (1 - seg(F, 1478, 1500))] : undefined },
  };
}
const s08: SegmentMod = { id: 's08', from: 1470, to: 1710, frame };
export default s08;
