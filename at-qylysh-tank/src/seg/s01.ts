// s01 · frames 0-120 · first person at full gallop until time stops (world time of src/film/battle.ts, tau -3.23 .. 0).
// frame : lens                         : seen
// 0-11  : over the ears, a little down : the working neck, riders ahead in the smoke, the dark shape of the tank
// 11-30 : whip left 0.95-1.1, hold     : THE FRIEND knee to knee, shouting, sabre forward, he draws ahead
// 31-58 : whip right -0.32             : our fist with the sabre rises; glint along the blade 46-54
// 58-92 : front, fov 74 > 60           : the tank breaks out of the smoke, its turret comes round; 72 ears flat; 84 the shell left
// 92-102: time runs out                : blur dies, clods come to hang
// 102-120: frozen                      : the lens still breathes and creeps 0.1 m in; a heart beat at 110; the gun a black hole
import * as THREE from 'three';
import { heroAt, muzzleAt, shot, tankLight, RIDERS, SPEED } from '../film/battle';
import { handheld, pov, pulse, seg, shake, track, worldTime } from '../film/kit';
import { CH } from '../film/looks';
import { hash } from '../lib/geo';
import type { Actor, Cam, FrameSpec, Prop, SegmentMod, V3 } from '../types';

export const tauAt = (F: number) => worldTime(F, [[0, 1], [92, 1], [102, 0]], 102);

/** the eyes of the hero: stride, whips of the head, the creep while time stands */
export function povCam(F: number): Cam {
  const tau = tauAt(F), h = heroAt(tau);
  const turn = track(F, [[0, 0], [11, 0], [16, 1.1, 'swoop'], [23, 0.93, 'out'], [30, 0.78], [36, -0.34, 'swoop'], [54, -0.3], [66, 0.02], [84, 0], [88, 0.17, 'out'], [100, -0.05]]);
  const pitch = track(F, [[0, -0.14], [11, -0.13], [16, 0.03], [30, 0.02], [36, -0.08], [56, -0.07], [69, -0.035], [100, -0.062]]);
  const f = track(F, [[0, 74], [60, 74], [69, 72], [100, 48]]);
  const c = pov(h.pos, Math.PI, h.ph, { pitch, turn, f, bob: 1 });
  // dolly zoom on the tank: the lens draws back and up as it narrows, so the ears keep their size while the tank swells
  const back = Math.tan(36 * Math.PI / 180) / Math.tan(f * Math.PI / 360) - 1, u = seg(F, 69, 100);
  const up = 0.3 * u, bz = Math.max(0, back) * u;
  const hh = handheld(F, track(F, [[0, 1.3], [92, 1.1], [104, 0.5]]), 3), creep = 0.16 * seg(F, 96, 120, 'lin');
  return { p: [c.p[0] + hh.p[0], c.p[1] + hh.p[1] + up, c.p[2] + hh.p[2] + bz - creep], l: [c.l[0] + hh.l[0] * 2, c.l[1] + hh.l[1] * 2 + up, c.l[2] + bz - creep], f, roll: (c.roll ?? 0) + hh.roll,
    fd: track(F, [[0, 15], [5, 15], [11, 6], [13, 2.2], [30, 2.6], [38, 1.2], [56, 1.6], [66, 9], [100, 6.5]]), ap: track(F, [[0, 4], [6, 4], [16, 9], [66, 6]]) };
}

/** Euler of the sabre item for a blade pointing along `d`, its flat toward the lens behind */
function bladeRot(d: V3): V3 {
  const y = new THREE.Vector3(...d).normalize(), x = new THREE.Vector3(0.25, 0, 1).addScaledVector(y, -y.z - 0.25 * y.x).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
}

/** our own two hands, fixed to the body (not to the lens): they swing with the stride and stay behind when the lens leaves them */
export function hands(F: number, tau = tauAt(F)): { actors: Actor[]; props: Prop[] } {
  const h = heroAt(tau), eye = pov(h.pos, Math.PI, h.ph).p, a = 2 * Math.PI * h.ph;
  const at = (r: number, u: number, fwd: number): V3 => [eye[0] + r, eye[1] + u, eye[2] - fwd];
  const sway = 0.016 * Math.sin(a + 0.7);
  const left = at(-0.15, -0.47 + sway, 0.62 + 0.012 * Math.sin(a));
  const g = track<V3>(F, [[0, [0.42, -0.8, 0.5]], [31, [0.42, -0.8, 0.55]], [43, [0.27, -0.33, 0.66], 'out'], [62, [0.29, -0.35, 0.66]], [78, [0.33, -0.43, 0.66]], [100, [0.43, -0.44, 0.68]]]);
  const grip = at(g[0], g[1] - 0.6 * sway, g[2]);
  // blade up, forward and a little left toward the tank, its flat turned to us
  const rot = bladeRot([-0.24 + 0.15 * seg(F, 66, 92) + 0.02 * Math.sin(a), 0.9, -0.42 + 0.025 * Math.sin(a + 2)]);
  const sleeve = { who: 'hand' as const, sleeve: 'padded' as const, res: 3 };
  const actors: Actor[] = [
    { id: 'lh', spec: { ...sleeve, hand: 'reins' }, pos: left, s: 0.16, roll: -0.12 },
    { id: 'rhb', spec: { ...sleeve, hand: 'sabre', handLayer: 'back' }, pos: grip, s: 0.17, roll: 0.3, front: -0.04 },
    { id: 'rhf', spec: { ...sleeve, hand: 'sabre', handLayer: 'front' }, pos: grip, s: 0.17, roll: 0.3, front: 0.05 },
  ];
  const glint = track(F, [[45, 0.02], [55, 1, 'io']]), shine = F > 45 && F < 56 ? Math.sin(Math.PI * (F - 45) / 11) : 0.12;
  return { actors, props: [{ id: 'sabre', item: 'sabre', pos: grip, rot, s: 0.82, state: { glint, shine }, contact: false }] };
}

/** how much of the low sun is in the picture, 0..1 */
export function sunIn(c: Cam): number {
  const s = CH.battle.sun, f = [c.l[0] - c.p[0], c.l[1] - c.p[1], c.l[2] - c.p[2]], l = Math.hypot(f[0], f[2]), h = Math.hypot(s[0], s[2]);
  const ang = Math.acos(Math.max(-1, Math.min(1, (f[0] * s[0] + f[2] * s[2]) / (l * h))));
  const half = Math.atan(Math.tan(c.f * Math.PI / 360) * 0.5625);
  return Math.max(0, Math.min(1, (half + 0.3 - ang) / 0.3));
}

/** the gun fires as time runs out: a white core, pointed tongues of fire thrown at us, one warm blaze over the whole picture */
function flash(spec: FrameSpec, F: number, tau: number) {
  const m = muzzleAt(tau), at: V3 = [m[0], m[1], m[2] + 0.1], k = F < 99 ? 0 : F < 100 ? 1 : 0.75;
  spec.smoke!.push({ id: 'flashcore', kind: 'burst', pos: at, size: [0.04, 0.05, 0.04], n: 2, puff: 0.05 + 0.12 * k, t: 0.05, op: 0.2,
    glow: [{ p: at, r: F < 99 ? 0.22 : 0.42, col: '#FFFBE8', i: 14 }, { p: at, r: F < 99 ? 0.4 : 0.9, col: '#FFC44A', i: F < 99 ? 4 : 7 }] });
  if (k > 0) spec.beams = ([[-1, 0.45, 0.9], [0.7, 0.9, 0.62], [1, -0.15, 1.05], [0.15, -1, 0.55], [-0.75, -0.6, 0.72], [-0.1, 1, 0.8]] as const).map(([x, y, len], i) => (
    { id: 'tongue' + i, p: at, dir: [x, y, 0.55 + 0.2 * hash(i, 5)] as V3, len: len * 1.05 * k, r0: 0.13, r1: 0.008, col: i % 2 ? '#FFD870' : '#FFF2C0', i: 7 * k }));
  spec.extra = [...tankLight(tau), { id: 'flash', pos: [at[0], at[1] + 0.3, at[2] + 0.9], col: '#FFA040', i: F < 99 ? 20 : 70 * k }];
  if (F >= 100) { spec.pal = { ...spec.pal, expo: 2.6 }; spec.look!.grade = { ...spec.look!.grade, gain: [1.12, 1.0, 0.82] }; }
}

/** the jolt of every second hoof beat, dying as time stops */
function beat(F: number, tau: number): [number, number, number] {
  const ph = heroAt(tau).ph, t = Math.min(((ph - 0.083) % 0.5 + 0.5) % 0.5, 1) / 0.18;
  const k = (t < 1 ? Math.sin(Math.PI * t * 1.5) * (1 - t) : 0) * (1 - seg(F, 92, 100));
  return [k * 1.2, k * 4.5, k * 0.0012];
}

const s01: SegmentMod = {
  id: 's01', from: 0, to: 120,
  frame(F): FrameSpec {
    const tau = tauAt(F), cam = povCam(F), still = seg(F, 98, 104), sun = sunIn(cam);
    const blow = shake(F, 84.1, { amp: 34, hz: 11, dur: 0.55, seed: 4 }), b = beat(F, tau), k = 1 - seg(F, 90, 102);
    const hd = hands(F, tau);
    const spec = shot(F, tau, cam, {
      still, heroRider: false, dust: 0.45 + 0.55 * seg(F, 30, 50), frozen: F >= 101, aim: heroAt(tau).pos, r: 12,
      hero: { ears: F < 72 ? 0.35 : 0.35 - 1.05 * seg(F, 72, 76, 'out'), neck: 0.05 * Math.sin(2 * Math.PI * heroAt(tau).ph + 1) },
      flurryT: tau,
      riders: {
        ...Object.fromEntries(RIDERS.filter(r => r.z < 0 && r.id !== 'friend').map(r => [r.id, { view: 'qb' as const }])),
        ...(F < 32 ? { r1: { view: 'qb' as const, sword: 'up' as const } } : {}),
        friend: {
          sword: F < 40 ? 'up' : 'forward', view: F < 40 ? 'q' : undefined, res: F > 10 && F < 34 ? 5 : undefined, lod: 0, turn: F < 40 ? -0.15 : 0, gallop: F < 92 ? 1 : 0, seed: 21,
          keys: [[0, 'resolve'], [12, 'resolve'], [17, { name: 'cry', m: { mo: 0.95, vein: 0.8 } }, 4], [27, { name: 'cry', m: { mo: 0.55 } }, 5], [30, 'cry', 3], [46, 'teeth']],
          look: [[0, [0.3, 0]], [15, [-0.35, -0.15]], [26, [0.5, 0]]],
        },
      },
      lens: {
        shake: [blow[0] + b[0], blow[1] + b[1], blow[2] + b[2]],
        pulse: pulse(F, [110]) * 0.8,
        dirt: 0.14 + 0.34 * seg(F, 84, 90) * (0.6 + 0.4 * sun),
        rays: 0.6 * sun, flare: 0.3 * sun,
        radial: 7 * seg(F, 64, 92, 'in') * (1 - seg(F, 94, 101)) + 10 * (F >= 84 && F < 92 ? 1 - (F - 84) / 8 : 0), at: [0.56, 0.47],
        ca: 1.1 + 2 * seg(F, 70, 90) * k + 0.4,
        vig: 0.4 + 0.1 * still,
      },
      extraProps: hd.props,
    });
    spec.actors = hd.actors;
    // one more of ours far ahead at the start, for depth
    if (F < 40) spec.crowd!.push({ cell: `rid2b.${Math.floor((((heroAt(tau).ph * 1.0) % 1) + 1) % 1 * 6)}`, pos: [3.4, 0, 17 - SPEED * (tau + 3.23)], s: 1.3 });
    spec.look!.white = F >= 84 && F < 86 ? (F < 85 ? 0.35 : 0.18) : 0;
    spec.extra = tankLight(tau);
    if (F >= 98 && F < 101) flash(spec, F, tau);
    return spec;
  },
};
export default s01;
