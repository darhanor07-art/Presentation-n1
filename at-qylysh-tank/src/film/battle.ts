// The one world of the battle (s01, s02, s07) as a pure function of world time tau (seconds, 0 = the frozen instant): beasts with riders, the tank,
// smoke wall, the shell, clods, dust behind the riders, flying ash, far crowd rows. The charge runs toward -z; the hero's lane is x = 0, his horse at z = -11 tau.
// battle(F, tau, cam, opts) -> the lists of a FrameSpec (+ state, white, shake of the shell). shot() adds set, light, grade and look.
import * as THREE from 'three';
import { makeHorse, type AnchorName, type HorseLike } from '../engine/beasts';
import { ground } from '../lib/steppe/land';
import { act, type FaceKey } from '../people';
import { POSES } from '../people/pose';
import { blast, dustTrail, kicks } from './air';
import { ride } from './kit';
import { CH, air, mixCh, skyNo } from './looks';
import type { Beast, Burst, Cam, Coat, CrowdMan, FaceName, Flurry, Fx, FrameSpec, Look, Prop, Seat, SetLight, Smoke, V3, View } from '../types';
import { clamp, hash, smooth } from '../lib/geo';

export const SPEED = 11;
/** phase of the hero's stride at tau 0: all four hooves off the ground, a fore leg reaching */
export const PHF = 0.52;
/** the shell that bursts left of the lane (world time) */
export const TB = -0.44;

export interface Rd { id: string; x: number; z: number; v: number; coat: Coat; ph: number; sword: NonNullable<Seat['sword']>; face: FaceName; lean: number; speed: number; after: number; x1?: number }
const R = (id: string, x: number, z: number, v: number, coat: Coat, ph: number, sword: Rd['sword'], face: FaceName, lean: number, speed: number, after = speed, x1?: number): Rd =>
  ({ id, x, z, v, coat, ph, sword, face, lean, speed, after, x1 });
// places at tau 0. speed = before the frozen instant, after = once time runs again
export const RIDERS: Rd[] = [
  R('friend', -2.8, -7.5, 1, 'bay', 0.31, 'forward', 'cry', 0.16, 13.5, 11),
  R('r1', 3.5, -8.4, 2, 'grey', 0.74, 'forward', 'dread', 0.2, 11.3, 10.6),
  R('r2', -4.0, -12, 3, 'black', 0.12, 'up', 'shut', 0.08, 10.7),
  R('r3', 8.0, -11, 4, 'chestnut', 0.6, 'shoulder', 'grim', 0.12, 11.4),
  R('r4', -10.5, -6, 5, 'dun', 0.9, 'up', 'resolve', 0.18, 10.6),
  R('r5', 12, -4, 6, 'bay', 0.43, 'forward', 'grim', 0.14, 11.2),
  R('r6', -4.4, 3.2, 9, 'chestnut', 0.2, 'up', 'teeth', 0.22, 11.4, 14),
  R('r7', 3.4, 4.2, 8, 'black', 0.68, 'forward', 'cry', 0.18, 10.8, 13.6),
  R('r8', 6.8, 1.5, 7, 'bay', 0.04, 'up', 'grim', 0.1, 11.1),
  R('r9', -7.6, 6.5, 4, 'grey', 0.82, 'shoulder', 'resolve', 0.12, 10.7),
  R('r10', 0.9, 8.5, 6, 'dun', 0.36, 'up', 'cry', 0.16, 11.2, 11.2, 3.6),
  R('r11', -2.2, 10.5, 3, 'bay', 0.56, 'forward', 'grim', 0.14, 10.6),
  R('r12', 5.2, 11.5, 5, 'chestnut', 0.95, 'up', 'resolve', 0.2, 11.3),
  R('r13', -5.4, 14, 2, 'black', 0.25, 'shoulder', 'grim', 0.1, 10.9),
  R('r14', 2.6, 16, 9, 'bay', 0.7, 'up', 'teeth', 0.15, 11.1),
  R('r15', 9.5, 9, 1 + 6, 'dun', 0.47, 'forward', 'grim', 0.12, 10.7),
];

export interface Place { pos: V3; ph: number; yaw: number }
export function heroAt(tau: number): Place {
  const u = smooth(clamp(tau / 0.34)), du = tau > 0 && tau < 0.34 ? 6 * (tau / 0.34) * (1 - tau / 0.34) / 0.34 : 0;
  return { pos: [-1.9 * u, 0, -SPEED * tau], ph: PHF + SPEED * tau / 5.5, yaw: Math.PI + Math.atan(1.9 * du / SPEED) };
}
export function riderAt(r: Rd, tau: number): Place {
  const v = tau > 0 ? r.after : r.speed;
  let x = r.x, z = r.z - v * tau;
  // the friend comes from just behind our knee and draws away to the left
  if (r.id === 'friend') x = -1.9 - 0.9 * smooth(clamp((tau + 2) / 2));
  if (r.x1 !== undefined) x += (r.x1 - r.x) * smooth(clamp(tau / 0.7));
  // at the start the two ahead ride nearer our lane, then open out
  if (r.id === 'r1' || r.id === 'r2') x += (r.id === 'r1' ? -1.35 : 1.1) * smooth(clamp((-tau - 1.6) / 1.4));
  return { pos: [x, 0, z], ph: r.ph + v * tau / 5.5, yaw: Math.PI };
}
/** the tank: drives at us, brakes within half a second once time runs, its turret comes round onto the hero */
export function tankAt(tau: number): { pos: V3; turn: number; lift: number; nod: number; roll: number } {
  const z = -8.6 + (tau < -2 ? -10 + 1.5 * (tau + 2) : tau < 0 ? 5 * tau : tau < 0.5 ? 5 * tau - 5 * tau * tau : 1.25);
  const k = smooth(clamp((tau + 1.6) / 1.05)), x = tau - 0.5;
  const nod = x > -0.1 ? 0.035 * Math.exp(-Math.max(0, x) * 4) * Math.sin(Math.max(0, x + 0.1) * 11) : 0;
  return { pos: [1.2, 0, z], turn: -0.137 * k - 1.0 * smooth(clamp((tau - 0.7) / 1.8)), lift: 0.02 * k, nod: nod + 0.006 * Math.sin(tau * 23) * (tau < 0 ? 1 : 0), roll: tau < 0 ? 0.008 * Math.sin(tau * 17) : 0 };
}
/** the mouth of the gun at tau */
export function muzzleAt(tau: number): V3 {
  const t = tankAt(tau);
  return [t.pos[0] + Math.sin(t.turn) * 3.74, 2.06, t.pos[2] - 0.12 + Math.cos(t.turn) * 3.74];
}

/** the low sun caught by the dust: a warm lamp before the tank, so that its front is steel and not a black hole in the picture */
export function tankLight(tau: number): SetLight[] {
  const z = tankAt(tau).pos[2];
  return [{ id: 'tankfill', pos: [-4.2, 4.6, z + 2.6], col: '#FF9A5C', i: 30 }];
}

/** what a scene may change about one rider */
const horses: (HorseLike | undefined)[] = [];
/** the steppe is not flat: how far a horse must be raised so that no hoof goes into the ground */
function sunk(b: Beast): number {
  const h = (horses[b.lod ?? 0] ??= makeHorse(b.lod ?? 0));
  h.update(b); h.group.updateMatrixWorld(true);
  let y = 0;
  for (let i = 0; i < 4; i++) { const p = new THREE.Vector3().setFromMatrixPosition(h.anchor(('hoof' + i) as AnchorName)); y = Math.max(y, ground(p.x, p.z) - p.y); }
  return y;
}

export interface RiderOpts { keys?: FaceKey[]; view?: View; res?: number; turn?: number; look?: [number, [number, number]][]; heart?: number[]; freeze?: boolean; sword?: Rd['sword']; lod?: 0 | 1; seed?: number; gallop?: number; at?: Place; speed?: number; k?: number; flip?: boolean }
export interface BattleOpts {
  riders?: Record<string, RiderOpts>;          // 'hero' too
  heroRider?: boolean; hero?: Partial<Beast>;  // no rider on the hero while the lens is in his eyes
  hide?: string[];
  frozen?: boolean;                            // no faces move by themselves
  flurryT?: number; flurry?: number;           // motes keep drifting while time stands
  kicks?: number; dust?: number;               // 0..1
  blurClods?: boolean;
}

const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const phase = (p: number) => ((p % 1) + 1) % 1;

export function battle(F: number, tau: number, cam: Cam, o: BattleOpts = {}) {
  const beasts: Beast[] = [], smoke: Smoke[] = [], bursts: Burst[] = [], flurry: Flurry[] = [], fx: Fx[] = [], props: Prop[] = [], crowd: CrowdMan[] = [];
  const frozen = o.frozen ?? (tau === 0), dustK = o.dust ?? 1;
  // where the lens looks, flat: what lies behind it needs no clods
  const lx = cam.l[0] - cam.p[0], lz = cam.l[2] - cam.p[2], ll = Math.hypot(lx, lz) || 1;
  const ahead = (p: V3) => ((p[0] - cam.p[0]) * lx + (p[2] - cam.p[2]) * lz) / ll;

  const add = (id: string, at: Place, v: number, coat: Coat, sword: Rd['sword'], face: FaceName, lean: number, speed: number, idx: number, x0: number, z0: number, ph0: number) => {
    const ro = o.riders?.[id] ?? {}, d = dist(cam.p, [at.pos[0], 2.2, at.pos[2]]);
    const lod = ro.lod ?? (idx < 6 || d < 9 ? 0 : 1);
    const ph = phase(at.ph), res = ro.res ?? (d < 3.2 ? 5 : d < 6.5 ? 3 : d < 16 ? 2 : 1.5);
    const live = d < 9 || ro.keys;
    const f = live
      ? act(F, ro.keys ?? [[0, face]], { seed: ro.seed ?? 3 + idx, ph, gallop: ro.gallop ?? (frozen ? 0 : 1), freeze: ro.freeze ?? frozen, alive: frozen && !ro.keys ? 0 : 1, breath: 40, look: ro.look, heart: ro.heart })
      : { name: face };
    const b: Beast = {
      id, clip: 'gallop', ph: at.ph, pos: at.pos, yaw: at.yaw, coat, tack: 'saddle', lod, ears: id === 'hero' ? -0.2 : (hash(idx, 5) - 0.6), neck: (hash(idx, 7) - 0.5) * 0.25,
      roll: (hash(idx, 9) - 0.5) * 0.03,
      rider: id === 'hero' && o.heroRider === false ? null : {
        view: ro.view ?? 'auto', s: 1.1,
        spec: { who: 'rider', v, res, face: f, flip: ro.flip, scarf: v === 0 ? 1 : undefined, // the four seen close have clean skin: the painted specks show as little squares at that size
          grime: ['hero', 'friend', 'r1', 'r2'].includes(id) ? 0 : 0.25 + 0.3 * hash(idx, 3),
          pose: { ...POSES.stand, turn: ro.turn ?? 0 },
          seat: { sword: ro.sword ?? sword, k: ro.k, ph, wind: 1, arm: 'reins', lean: lean + 0.03 * Math.sin(2 * Math.PI * ph + idx), rise: id === 'hero' ? 0.12 : 0.1 * hash(idx, 13) } },
      },
      ...(id === 'hero' ? o.hero : {}),
    };
    b.pos = [b.pos[0], b.pos[1] + sunk(b), b.pos[2]];
    beasts.push(b);
    const ride0 = { from: [x0, 0, z0] as V3, yaw: Math.PI, speed, ph0 };
    const near = dist(cam.p, at.pos), infront = ahead(at.pos);
    // clods: only riders in the picture and near enough to show them
    if ((o.kicks ?? 1) > 0 && near < 17 && infront > -3) bursts.push(...kicks(id, ride0, tau, { n: near < 7 ? 9 : 5, power: 0.9 * (o.kicks ?? 1) }));
    // his dust hangs before the lens long after he has passed it: it fades with the way he has gone, it never goes out at once
    if (dustK > 0 && near < 34 && infront > -16) {
      const s = dustTrail(id + ':dust', ride0, tau, { width: 0.55, rise: 1.3, op: 0.8 * dustK * clamp((infront + 16) / 11), n: near < 14 ? 30 : 16, puff: 0.8, life: 1.8, col: '#E4C497' });
      s.holes = [{ p: cam.p, r: 1.6 }];
      smoke.push(s);
    }
  };

  const h = o.riders?.hero?.at ?? heroAt(tau);
  if (!o.hide?.includes('hero')) add('hero', h, 0, 'hero', 'up', 'resolve', 0.16, SPEED, 0, 0, 0, PHF);
  RIDERS.forEach((r, i) => {
    if (o.hide?.includes(r.id)) return;
    const at = o.riders?.[r.id]?.at ?? riderAt(r, tau), v = o.riders?.[r.id]?.speed ?? (tau > 0 ? r.after : r.speed);
    add(r.id, at, r.v, r.coat, r.sword, r.face, r.lean, v, i + 1, at.pos[0], at.pos[2] + v * tau, r.ph);
  });

  // two far rows of the charge behind
  for (const [row, z0, n] of [[0, 23, 15], [1, 31, 17]] as const) for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 2.5 + (hash(i, 31 + row) - 0.5) * 1.3, z = z0 + (hash(i, 37 + row) - 0.5) * 3 - SPEED * tau;
    const k = Math.floor(phase(hash(i, 41 + row) + SPEED * tau / 5.5) * 6), back = cam.p[2] > z;
    crowd.push({ cell: `rid${1 + ((i + row) % 4)}${back ? 'b' : ''}.${k}`, pos: [x, 0, z], s: 1.28 + 0.1 * hash(i, 43), contact: false });
  }

  // the tank and its dust
  const t = tankAt(tau);
  props.push({ id: 'tank', item: 'tank', pos: t.pos, state: { turn: t.turn, lift: t.lift, nod: t.nod, roll: t.roll } });
  const tz = (s: number) => tankAt(s).pos[2];
  smoke.push({ id: 'tankdust', kind: 'trail', pos: [1.2, 0.1, tz(tau) - 2.8], size: [1.5, 1.8, 0], n: 34, puff: 1.2, t: tau, life: 2.6,
    path: Array.from({ length: 16 }, (_, i): V3 => [1.2, 0.1, tz(tau - 2.6 * i / 15) - 2.8]), op: 0.8, col: '#C9A276', wind: [0.3, 0, 0] });
  // the smoke wall, golden at its edges, with a hole that travels with the tank
  const open = 1.6 + 2.6 * smooth(clamp((tau + 2.6) / 1.4));
  smoke.push({ id: 'wall', kind: 'wall', pos: [0, 0, -28], size: [84, 8.5, 8], n: 46, puff: 2.6, t: tau, seed: 3, op: 0.9, col: '#A9806A', wind: [0.6, 0, 0.1],
    holes: [{ p: [t.pos[0] - 0.3, 1.7, t.pos[2] + 1], r: open }, { p: cam.p, r: 3 }] });
  smoke.push({ id: 'wall2', kind: 'wall', pos: [-3, 0, -40], size: [110, 13, 6], n: 26, puff: 4.5, t: tau, seed: 8, op: 0.75, col: '#C99A78', wind: [0.5, 0, 0] });
  for (const [i, x, z, hh] of [[0, -24, -40, 15], [1, 19, -52, 19], [2, 34, -28, 12]] as const)
    smoke.push({ id: 'col' + i, kind: 'column', pos: [x, 0, z], size: [2.6, hh, 5], n: 18, t: tau + 20, seed: 11 + i, op: 0.85, col: '#4E3A48' });

  // the tracks throw earth ahead of them while it drives
  if (tau < 0.3) for (let k = Math.ceil((tau - 0.8) / 0.09); k * 0.09 <= Math.min(tau, 0.02); k++) for (const e of [-1.25, 1.25])
    bursts.push({ id: `trk:${k}:${e}`, kind: 'kick', pos: [1.2 + e, 0.05, tankAt(k * 0.09).pos[2] + 2.7], t: tau - k * 0.09, power: 1.4, n: 5, dir: [e * 0.3, 0, 1], seed: 300 + k * 2 + (e > 0 ? 1 : 0) });
  smoke.push({ id: 'exhaust', kind: 'trail', pos: [2, 1.7, tz(tau) - 3], size: [0.5, 2.2, 0], n: 14, puff: 0.65, t: tau, life: 1.8,
    path: Array.from({ length: 10 }, (_, i): V3 => [2, 1.7, tz(tau - 1.8 * i / 9) - 3]), op: 0.75, col: '#4E3E46', wind: [0.5, 0.2, 0] });
  // the shot of the last instant: what is left of it hangs as a torn ring while time stands, and drifts away once it runs
  if (tau > -0.0045 && tau < 0.5) {
    const m = muzzleAt(0);
    props.push({ id: 'shot', item: 'muzzlestar', pos: [m[0], m[1], m[2] + 0.12 + 0.6 * Math.max(0, tau)], s: 1 + Math.max(0, tau), state: { p: 5, op: 1 - clamp(tau / 0.5) }, contact: false });
  }
  // torn earth and sods in the air round the lens: they prove that time stands
  for (const [i, x, y, z] of [[1, 0.85, 1.45, -1.9], [2, -0.55, 2.5, -2.0], [3, -1.5, 2.6, -3.2], [4, -0.85, 1.6, -2.6], [5, 0.9, 1.2, -2.4], [6, -1.2, 2.05, -3.6], [7, -1.9, 1.5, -3.8]] as const)
    if (tau > -0.14) bursts.push({ id: 'air' + i, kind: 'earth', pos: [x, y, z], t: tau + 0.15, power: i < 2 ? 0.16 : 0.24, n: 2, seed: 600 + i * 7 });
  for (const [i, x, z, born] of [[0, -0.75, -2.3, -0.24], [1, 0.95, -2.9, -0.3], [2, -1.5, -4.2, -0.2]] as const)
    if (tau > born) bursts.push({ id: 'near' + i, kind: 'kick', pos: [x, 0.05, z], t: tau - born, power: 1.5, n: 7, dir: [x * 0.2, 0, 0.6], seed: 500 + i });
  // bright dust behind the tank, so that its outline cuts out
  smoke.push({ id: 'tankback', kind: 'mist', pos: [t.pos[0] - 0.6, 0.3, t.pos[2] - 5.5], size: [9, 3.6, 1.5], n: 16, puff: 1.6, t: tau, seed: 5, op: 0.8, col: '#F6D6A2', wind: [0.3, 0, 0] });

  // three shells
  const b0 = blast('shellC', [-4.6, 0, 19], tau + 3.45, { power: 1.0, seed: 23 });
  const b1 = blast('shellA', [-4.4, 0, -6], tau - TB, { power: 1.15, seed: 41 });
  const b2 = blast('shellB', [9, 0, -20], tau + 1.9, { power: 1.3, seed: 77 });
  for (const b of [b0, b1, b2]) if (b !== b0 || tau < -1) { bursts.push(...b.bursts); smoke.push(...b.smoke); }

  // the air round the lens: ash and sparks fly at us, torn grass, motes
  const ft = o.flurryT ?? tau, k = o.flurry ?? 1;
  if (k > 0) {
    flurry.push({ id: 'ash', kind: 'ash', n: Math.round(420 * k), box: [6, 3.5, 6], t: ft, wind: [0.5, 0.1, 5.5], fall: 0.35, size: 0.8, col: '#4A3440', seed: 4 });
    flurry.push({ id: 'mote', kind: 'mote', n: Math.round(520 * k), box: [5, 3, 5], t: ft, wind: [0.3, 0, 2.5], fall: 0.05, col: '#FFDC9C', seed: 9, op: 0.8 });
    flurry.push({ id: 'grs', kind: 'grass', n: Math.round(70 * k), box: [4, 2, 4], t: ft, wind: [0.4, 0.2, 4], fall: 0.4, seed: 17 });
    flurry.push({ id: 'spk', kind: 'spark', n: Math.round(40 * k), box: [6, 3, 6], t: ft, wind: [0.4, 0.3, 4.5], fall: 0.1, seed: 23, size: 0.8 });
  }
  const state = { sky: skyNo('battle'), t: tau + 8, hole: tau > TB ? 1 : 0, smokes: 0.9, trample: 0.4, tall: 0.55, tracks: 1 };
  return { beasts, props, smoke, bursts, flurry, fx, crowd, state, white: Math.max(b1.white, 0), shake: b1.shake };
}

/** a whole FrameSpec of the battle. still 0..1 = how far time has stopped (the colour drains). aim / r = the shadow of the sun */
export function shot(F: number, tau: number, cam: Cam, o: BattleOpts & { still?: number; aim?: V3; r?: number; lens?: Look; extraProps?: Prop[] } = {}): FrameSpec {
  const w = battle(F, tau, cam, o), ch = mixCh(CH.battle, CH.freeze, o.still ?? 0);
  const a = air(ch, o.aim ?? heroAt(tau).pos, o.r ?? 11, o.lens);
  return { set: 'steppe', state: w.state, cam, pal: a.pal, lights: a.lights, look: a.look, beasts: w.beasts, props: [...w.props, ...(o.extraProps ?? [])],
    crowd: w.crowd, smoke: w.smoke, bursts: w.bursts, flurry: w.flurry, fx: w.fx };
}
