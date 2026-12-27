// s09 (1710-1860): dusk. A staff car, its headlights on a saddle in the grass, sabres standing in the field; the quotation stands in the sky.
// The only hard light is the headlamps: the set's shadow lamp is turned into them, so that the long shadows run toward the lens and sweep with the car.
//  frame      lens (p -> l, f)                        seen
//  1710-1724  (-5.3,.66,36.7)->(-7.4,1.55,24) 42      out of the grey of s08: saddle big and soft in the grass, a glow behind the rise
//  1724-1756  same, creeping                          the car comes over the rise, brakes at `stop`, nods; the saddle's shadow runs over the lens
//  1764-1850  push to (-5.55,.6,35.8)                 caps, stirrup, sabres in the grass; the officer stands up in the car, black, and stays still
//  1850-1860                                          the lamps go out
import { clamp } from '../lib/geo';
import { ground } from '../lib/steppe/land';
import { along, camera, handheld, join, seg } from '../film/kit';
import { CH, skyNo } from '../film/looks';
import { POSES } from '../people/pose';
import type { Actor, Beam, FrameSpec, Prop, SegmentMod, V3 } from '../types';
import s08 from './s08';

const G = (x: number, z: number, dy = 0): V3 => [x, ground(x, z) + dy, z];
// the saddle stands a little before its mark, side on: the lens sees pommel, seat and cantle low on the left
const BY: [number, number] = [-5.88, 33.86], SADDLE = G(BY[0], BY[1]);
const ROAD: V3[] = [[-16.4, 0, -14], [-15, 0, -3], [-11.5, 0, 10], [-8.5, 0, 23.3]];
const LEN = 38.2;

/** the car at frame F: it comes fast, brakes, turns a little aside and nods */
function car(F: number) {
  const x = clamp((F - 1710) / 46), u = 1 - (1 - x) ** 1.9, a = along(ROAD, u);
  const yaw = a.yaw + 0.3 * seg(F, 1738, 1756);
  const pos = G(a.p[0], a.p[2]);
  const local = (lx: number, ly: number, lz: number): V3 => [pos[0] + lx * Math.cos(yaw) + lz * Math.sin(yaw), pos[1] + ly, pos[2] - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const nod = F > 1752 ? 0.045 * Math.sin((F - 1752) * 0.42) * Math.exp(-(F - 1752) / 9) : 0;
  const on = 1 - seg(F, 1849, 1857, 'lin') * (1 + 0.25 * Math.sin(F * 2.1) * (F < 1855 ? 1 : 0));
  return { pos, yaw, local, nod, on: clamp(on), roll: u * LEN / 0.4 };
}

// sabres standing in the grass: x, z, lean across, lean along, turn, rust
const SABRES: [number, number, number, number, number][] = [[-6.9, 31.4, 0.17, -0.1, 1.2], [-5.62, 30.5, -0.26, 0.05, 1.9], [-7.75, 28.4, 0.08, 0.2, 1.5], [-6.15, 27.2, -0.12, -0.18, 1.4], [-5.45, 32.7, 0.3, 0.12, 1.75], [-7.45, 33.1, -0.2, 0.1, 1.3], [-6.7, 25.4, 0.22, 0, 1.6]];

function things(F: number): Prop[] {
  const out: Prop[] = SABRES.map(([x, z, a, b, yaw], i) => {
    const h = 0.68 + 0.04 * (i % 3);
    return { id: 'sab' + i, item: 'sabre', pos: [x + Math.sin(a) * h, ground(x, z) + Math.cos(a) * Math.cos(b) * h, z + Math.sin(b) * h], rot: [Math.PI + b, yaw, a], contact: false, state: { rust: 0.15, glint: 0, shine: 0.6 } };
  });
  out.push(
    { id: 'saddle', item: 'saddle', pos: G(BY[0], BY[1], -0.43), rot: [0, -1.38, 0], contact: false },
    { id: 'cap1', item: 'cap', pos: G(-5.43, 33.55, 0.05), rot: [0.3, 2.3, 0.15] },
    { id: 'cap2', item: 'cap', pos: G(-6.75, 30.0, 0.04), rot: [-0.2, 0.8, 0.4] },
    { id: 'stir', item: 'stirrup', pos: G(-5.82, 33.6, 0.03), rot: [0, 5.4, 0] },
    { id: 'kettle', item: 'kettle', pos: G(-7.05, 32.4, -0.02), rot: [0.5, 0.4, 1.1] },
  );
  // the torn rein lies over it, its free end stirs in the wind
  out.push({ id: 'rein', item: 'rope', pos: [BY[0] - 0.02, ground(BY[0], BY[1]) + 0.5, BY[1] + 0.05], contact: false, state: { x: 0.5 + 0.04 * Math.sin(F * 0.11), y: -0.49 + 0.04 * Math.max(0, Math.sin(F * 0.17)), z: 0.22 + 0.06 * Math.sin(F * 0.13), sag: 0.16 } });
  return out;
}

function frame(F: number): FrameSpec {
  const c = car(F), on = c.on;
  const cam = camera(F, [
    { at: 1710, p: [-5.12, 0.94, 37.4], l: [-7.3, 2.28, 24], f: 42, fd: 4.2, ap: 6 },
    { at: 1756, p: [-5.18, 0.93, 37.25], l: [-7.42, 2.24, 24], f: 42, fd: 5.2, ap: 5, ease: 'io' },
    { at: 1860, p: [-5.24, 0.92, 36.95], l: [-7.56, 2.1, 24], f: 40.5, fd: 5.4, ap: 5, ease: 'lin' },
  ]);
  const hh = handheld(F, 0.5, 9);
  cam.p = [cam.p[0] + hh.p[0], cam.p[1] + hh.p[1], cam.p[2] + hh.p[2]]; cam.l = [cam.l[0] + hh.l[0], cam.l[1] + hh.l[1], cam.l[2] + hh.l[2]]; cam.roll = hh.roll * 0.6;

  const lampL = c.local(0.62, 0.89 + 0, 2.1), lampR = c.local(-0.62, 0.89, 2.1), fwd: V3 = [Math.sin(c.yaw), -0.035, Math.cos(c.yaw)];
  const up = seg(F, 1718, 1740);                                    // the light swells as the car tops the rise
  const out = seg(F, 1849, 1860);
  // the shadow lamp: parallel, very low, from where the car is
  const mid = c.local(0, 0, 2), dx = mid[0] - SADDLE[0], dz = mid[2] - SADDLE[2], dl = Math.hypot(dx, dz) || 1, el = 0.13;
  const aim: V3 = [-6.4, 0, 30.5], dir: V3 = [dx / dl * Math.cos(el), Math.sin(el), dz / dl * Math.cos(el)];
  const beams: Beam[] = on > 0.01 ? [lampL, lampR].map((p, i) => ({ id: 'beam' + i, p, dir: fwd, len: 13, r0: 0.1, r1: 1.9, col: '#FFD9A0', i: 0.75 * on * (0.3 + 0.7 * up), t: F / 30 })) : [];

  const actors: Actor[] = [];
  if (F >= 1762) {
    // he stands up, stands, and at 1830 slowly lowers his head
    const rise = seg(F, 1762, 1800), bow = seg(F, 1816, 1842), p = c.local(-0.4, 1.3 - 0.7 * (1 - rise), 0.02), stand = POSES.shadeCar;
    const pose = { ...stand, head: [stand.head[0], stand.head[1] - 22 * bow] as [number, number], tilt: stand.tilt + 0.14 * bow };
    actors.push({ id: 'officer', pos: p, s: 0.9, contact: false, dim: 0.42, spec: { who: 'shade', v: 0, view: 'q', pose, face: { name: 'calm' }, res: 4 } });
  }
  actors.push({ id: 'driver', pos: c.local(0.42, 0.18, 0.05), s: 0.92, contact: false, dim: 0.35, spec: { who: 'shade', v: 1, view: 'front', pose: POSES.shadeCar, face: { name: 'calm' }, res: 3 } });

  return {
    set: 'steppe', state: { t: F / 30 * 0.6, sky: skyNo('dusk'), sky2: skyNo('dusk'), smokes: 0.45, wind: 0.45, tall: 0.27, trample: 0.6 },
    cam,
    pal: { ...CH.dusk.pal, bg: '#4A3A68', hemi: 0.95, hemiTop: '#5A6CE0', hemiBot: '#33285A', fog: '#6A527A', fogNear: 14, fogFar: 190, level: 0.95, expo: 1 },
    lights: { sun: { pos: [aim[0] + dir[0] * 120, aim[1] + dir[1] * 120, aim[2] + dir[2] * 120], target: aim, col: '#FFD6A0', i: 0.45 + 3.4 * on * (0.25 + 0.75 * up), rim: 2.4, sh: { r: 9, size: 2048, nb: 0.02 } } },
    extra: [{ id: 'rim', pos: [BY[0] - 0.35, 1.15, BY[1] - 0.9], col: '#FFC27A', i: 0.6 + 7 * on * (0.3 + 0.7 * up) }, { id: 'sky', pos: [-4.6, 1.8, 35.4], col: '#8C8CFF', i: 9 * (1 - out) }],
    props: [...things(F), { id: 'car', item: 'car', pos: c.pos, rot: [0, c.yaw, 0], state: { on, roll: c.roll, nod: c.nod, steer: 0.35 * seg(F, 1736, 1754) } }],
    actors, beams,
    smoke: [
      { id: 'cardust', kind: 'trail', pos: c.local(0, 0.1, -2.4), size: [1.4, 1.2, 0], n: 40, puff: 0.9, t: F / 30, path: Array.from({ length: 20 }, (_, i) => car(F - i * 2.5).local(0, 0.1, -2.4)), life: 1.6, op: 0.55 * (1 - seg(F, 1760, 1830)), col: '#8A6478', glow: on > 0.01 ? [{ p: c.local(0, 0.9, 1.6), r: 2.4, col: '#FFC880', i: 0.8 * on }] : undefined },
      { id: 'haze', kind: 'mist', pos: [-13, -0.2, -6], size: [40, 1.2, 14], n: 22, puff: 2.6, t: F / 30, seed: 91, col: '#8C5E78', op: 0.55, wind: [0.2, 0, 0], glow: F < 1746 && on > 0 ? [{ p: c.local(0, 1.2, 1), r: 5, col: '#FFD090', i: 1.6 * (1 - seg(F, 1734, 1746)) }] : undefined },
    ],
    // a few slow midges over the grass, lit by the lamps
    flurry: [{ id: 'midges', kind: 'mote', n: 90, box: [1.6, 0.28, 2.6], at: [-6.4, 0.45, 31.5], t: F / 30 * 0.35, wind: [0.05, 0.01, 0.03], size: 0.6, col: '#FFD8A0', op: 0.6 * on, seed: 92 }],
    look: { ...CH.dusk.look, grade: { ...CH.dusk.grade, sat: 0.94, split: ['#101850', '#F0C8A0', 0.2] }, vig: 0.5, flare: 0.3 * on, rays: 0, dim: 0.62 * out },
    ...join(s08, F, { from: 1711, to: 1727 }),
  };
}
const s09: SegmentMod = { id: 's09', from: 1710, to: 1860, frame };
export default s09;
