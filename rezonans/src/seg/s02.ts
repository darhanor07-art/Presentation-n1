// s02 (1Б) «Мост рушится»: one breath of dread. 0-70 gust, the lens swoops from the drone to the deck in front of the men; 70-170 the march dies and the
// deck rolls; 170-262 the edge men hold on to the hangers; 262 lightning, the cable lashes across the lens; 270 cut to the wide: the bridge goes down;
// 385-450 silence; 450-520 one man stands up out of the river; 520-600 his face, and behind him no bridge.
import * as THREE from 'three';
import type { Actor, Cam, CrowdMan, Face, FrameSpec, Fx, Pose, Prop, SegmentMod, State, V2, V3 } from '../types';
import { alive, amb, armTo, join, poses, seg, track, type PoseKey } from '../film/kit';
import { cableAt, deckAt, manAt, pieceAt, pieceOf, pieceX, roadY, rollAt, PIECES, PILE_Z, SPAN } from '../lib/bridge_motion';
import { cell } from '../film/column';
import { clock, saw } from '../lib/loop';
import { clamp, hash, smooth } from '../lib/geo';
import { MIL, march } from '../people/poses_military';
import { br, mix, mix3, wrap, s01State, marching, MEN, stoodAt, stopFrame, isFront, isSecond, FRONT } from '../film/bridge_men';
import type { Man } from '../film/column';
import s01, { cam01 } from './s01';

const A = 600, L = 120;
const SNAP_AT = 262, CUT = 270, SWAP = 34, RISE = 452;

// ---------------------------------------------------------------- the numbers of the bridge
export function state02(g: number, base: State): State {
  if (g <= 0) return s01State(360, base);
  const after = g >= CUT;
  const flash = g >= SNAP_AT && g < CUT + 10 ? [0.4, 1, 0.6, 0.3, 0.8, 1, 0.7, 0.5, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08, 0.05, 0.03, 0.01][Math.floor(g - SNAP_AT)] ?? 0 : 0;
  return {
    ...base,
    hv: after ? 0 : track(g, [[0, 0.05], [60, 0.08], [150, 0.24], [250, 0.35]]),
    hp: after ? 0 : 2 * Math.PI * g / 47,
    rl: after ? 0.07 : track(g, [[0, 0.012], [60, 0.022], [110, 0.075], [175, 0.11], [245, 0.14]]),
    rp: after ? Math.PI / 2 : 2 * Math.PI * g / 60,
    brk: after ? track(g, [[CUT, 0], [385, 2.9, 'lin'], [450, 6, 'lin'], [520, 10, 'lin']]) : -1,
    rain: track(g, [[0, 1], [40, 1.4], [250, 1.2], [385, 1], [470, 0.45]]),
    wind: track(g, [[0, 1.3], [28, 2], [90, 1.6], [360, 1.4], [460, 0.65]]),
    flash, calm: after ? seg(g, 370, 480) : 0, hats: after ? seg(g, 325, 430) : 0,
  };
}

// ---------------------------------------------------------------- before the snap
const actorMen = MEN.filter(m => isFront(m) || isSecond(m));
const isActor = (m: Man) => isFront(m) || isSecond(m);
const grabSide = (m: Man): 1 | -1 | 0 => (!isFront(m) ? 0 : m.id % 4 === 0 ? -1 : m.id % 4 === 3 ? 1 : 0);   // 1 = the hanger near the drone's side (screen left on the deck)
const HANG_X = 4.5, POST_X = 4.57;
// the railing is solid: its inner face is 3.33 m across the deck, its top 1.2 m up
const RAIL_IN = 3.33, GRAB_Z = 2.78;
/** |z| no more than lim, by the share u */
const keepZ = (z: number, lim: number, u: number) => (Math.abs(z) > lim ? Math.sign(z) * mix(Math.abs(z), lim, u) : z);
/** when fear reaches him: startled, then panic */
const t1 = (m: Man) => 74 + Math.floor(hash(m.n * 9 + m.id, 41) * 18);
const t2 = (m: Man) => t1(m) + 22 + Math.floor(hash(m.n * 9 + m.id, 42) * 14);

function place(m: Man, f: number): { x: number; z: number; ph: number } {
  const p = stoodAt(m, f), side = grabSide(m);
  if (side) { const d = side > 0 ? 6 : 0, u = seg(f, 168 + d, 188 + d); p.x = mix(p.x, HANG_X, u); p.z = mix(p.z, side * GRAB_Z, u); }
  else p.z = keepZ(p.z, 2.7, seg(f, 60, 100));        // room for flung arms
  return p;
}

/** the point of a hanger h metres above the deck */
function onHanger(x: number, side: 1 | -1, h: number, s: State): V3 {
  const b = deckAt(x, side * 3.6, s).p, a = cableAt(x, side, s);
  return mix3(b, a, clamp(h / (a[1] - b[1])));
}

/** no hand and no elbow of a card goes into the railing: low down they are held inside it, only above its top may they reach over */
function inside(pose: Pose, pos: V3, yaw: number, roll: number, x: number, s: State): Pose {
  const r = rollAt(x, s), y0 = roadY(x, s), c = Math.cos(roll), n = Math.sin(roll), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const R: V3 = [c * rx, n, c * rz], U: V3 = [-n * rx, c, -n * rz];
  const keep = (p: V2): V2 => {
    const wy = pos[1] + (p[0] * R[1] + p[1] * U[1]) / 200 - y0, wz = pos[2] + (p[0] * R[2] + p[1] * U[2]) / 200;
    const z = wz * Math.cos(r) - wy * Math.sin(r), h = wy * Math.cos(r) + wz * Math.sin(r);       // in the deck's own frame
    const lim = 3.24 + seg(h, 1.22, 1.34), per = (R[2] * Math.cos(r) - R[1] * Math.sin(r)) / 200;
    return Math.abs(z) <= lim || Math.abs(per) < 1e-4 ? p : [p[0] - (z - Math.sign(z) * lim) / per, p[1]];
  };
  const arm = (a: Pose['armL']) => ({ ...a, hand: keep(a.hand), elbow: a.elbow && keep(a.elbow) });
  return { ...pose, armL: arm(pose.armL), armR: arm(pose.armR) };
}

function actor(m: Man, g: number, s: State, cam: Cam): Actor {
  const k = m.id % 4, side = grabSide(m), q = place(m, g), at = deckAt(q.x, q.z, s), r = rollAt(q.x, s);
  const stop = stopFrame(m), a = t1(m), b = t2(m), id = `m${m.n}_${m.id}`;
  const gear: 'musket' | 'none' = g < a + 3 ? 'musket' : 'none';
  const early: Pose = g < stop - 2 ? march(Math.round(q.ph * 7.5) / 7.5) : { ...MIL.halt, turn: 0.3 };
  const A_ = hash(m.id, 51) < 0.5 ? MIL.panicA : MIL.panicB, B_ = A_ === MIL.panicA ? MIL.panicB : MIL.panicA;
  let pose: Pose = early;
  if (g >= a) {
    const keys: PoseKey[] = [{ at: a, pose: early }, { at: a + 9, pose: MIL.startle, hit: 6, wind: 0 }, { at: b + 6, pose: MIL.brace, hit: 8, wind: 3 }];
    if (!side) {
      // they reel with the deck: one way, then the other
      let t = b + 26 + Math.floor(hash(m.id, 52) * 8);
      const turns = k % 2 ? [A_, MIL.brace, B_, A_, MIL.brace, B_] : [B_, A_, MIL.brace, B_, A_, B_];
      for (const p of turns) { keys.push({ at: t, pose: p, hit: 7, wind: 3 }); t += 30; }
    } else keys.push({ at: 160, pose: MIL.brace }, { at: 172, pose: side > 0 ? MIL.panicB : MIL.panicA, hit: 6, wind: 2 });
    pose = poses(g, keys);
  }
  let roll = -0.85 * r * seg(g, 60, 90);
  const yaw = Math.atan2(cam.p[0] - at.p[0], cam.p[2] - at.p[2]);
  if (side) {
    const d = side > 0 ? 6 : 0, on = seg(g, 180 + d, 191 + d, 'out');
    if (on > 0) {
      const grab = side > 0 ? MIL.grabL : MIL.grabR, sx = -side;       // sx: toward the railing, on the card
      roll = mix(roll, r * Math.sin(yaw), on);                          // he stands as the posts do
      // a point of the world as the lens sees it, on his rolled card
      const to = (w: V3): V2 => { const [X, Y] = armTo(at.p, 1, w, cam.p); return [X * Math.cos(roll) + Y * Math.sin(roll), Y * Math.cos(roll) - X * Math.sin(roll)]; };
      const hi = to(onHanger(HANG_X, side, 1.46, s)), lo = to(deckAt(POST_X, side * 3.27, s, 0.7).p);
      const outer: Pose['armL'] = { hand: hi, elbow: [sx * 80, Math.max(260, hi[1] - 28)], shape: 'grip', front: false, rot: 0 };
      const inner: Pose['armL'] = { hand: lo, elbow: [sx * 4, 112], shape: 'grip', front: true, rot: 0 };
      const held: Pose = { ...grab, armL: side > 0 ? outer : inner, armR: side > 0 ? inner : outer };
      const lv = (p: V2, q: V2, ux: number, uy: number): V2 => [mix(p[0], q[0], ux), mix(p[1], q[1], uy)];
      // the outer hand goes up first and only then out, over the rail
      const lerpArm = (p: Pose['armL'], q: Pose['armL'], out: boolean) => {
        const ux = out ? smooth((on - 0.3) / 0.7) : on, uy = out ? smooth(on * 1.8) : on;
        return { ...q, hand: lv(p.hand, q.hand, ux, uy), elbow: p.elbow && q.elbow ? lv(p.elbow, q.elbow, ux, uy) : q.elbow };
      };
      pose = on >= 1 ? held : { ...held, armL: lerpArm(pose.armL, held.armL, side > 0), armR: lerpArm(pose.armR, held.armR, side < 0), lean: mix(pose.lean, held.lean, on) };
    }
  }
  const face: Face = g < a - 3 ? { name: 'calm', look: [0.5, 0] } : g < b - 3 ? { name: 'startled', look: [hash(m.id, 6) < 0.5 ? -0.8 : 0.8, -0.3] }
    : side && g > 184 ? { name: k === 0 ? 'effort' : 'panic', look: [side > 0 ? -0.6 : 0.6, 0.1] } : { name: k === 2 && g > 150 && g < 225 ? 'startled' : 'panic', look: [(Math.floor(g / 34 + k) % 2 ? -0.7 : 0.6), -0.4] };
  if (!side && face.name === 'panic' && Math.floor((g + m.id * 17) / 38) % 3 === 1) face.name = k % 2 ? 'effort' : 'scrunch';
  if (hash(m.id + m.n, 61) < 0.5 && g >= stop && g < a - 3) face.name = 'think';
  return { id, pos: at.p, roll, contact: true, spec: { who: 'soldier', v: m.v, gear, hat: g < b + 30 || k % 2 === 0, face, pose: inside(g > b ? alive(pose, 's02', g, m.id) : pose, at.p, yaw, roll, q.x, s), res: 3 } };
}

/** the small men of the column before the snap */
function standing(g: number, s: State): CrowdMan[] {
  const out: CrowdMan[] = [];
  for (const m of MEN) {
    if (g >= SWAP && isActor(m)) continue;
    const q = place(m, g);
    let x = q.x, z = q.z, name: string, flip = false;
    const seed = m.n * 4 + (m.id % 4) + 900;
    const stop = stopFrame(m);
    // fear runs along the column from the lens outward
    const a = 80 + Math.min(40, Math.abs(x - 4) * 1.6) + 18 * hash(seed, 1);
    const edge = Math.abs(z) > 1.5 && hash(seed, 2) < 0.55 && Math.abs(x) < 33 && !(x > 5 && x < 12);
    let h = 0;
    const at0 = 150 + 60 * hash(seed, 3);
    if (edge) h = seg(g, at0, at0 + 20);
    const r = rollAt(x, s);
    z = keepZ(z, 2.6, seg(g, a - 12, a + 2));
    if (h > 0) { x = mix(x, -36 + 1.5 * Math.round((x + 36) / 1.5), h); z = mix(z, Math.sign(z) * GRAB_Z, seg(h, 0.6, 1)); }
    if (g < stop - 2 || (m.x >= 36 && g < a)) name = cell('w', m.v, q.ph);
    else if (g < a) name = `s${m.v}`;
    else if (h > 0.6) { name = `g${m.v}`; flip = z > 0; }
    else if (Math.abs(x) > 36) name = `s${m.v}`;
    else {
      const beat = Math.floor((g + 30 * hash(seed, 4)) / 24);
      name = hash(seed, 5) < 0.5 ? `p${m.v}.${beat % 2}` : `l${m.v}.${r > 0 ? 0 : 1}`;
    }
    const at = deckAt(x, z, s);
    out.push({ cell: name, pos: at.p, up: at.up, roll: -0.8 * r * (g > a ? 1 : 0) * (1 - seg(h, 0.3, 0.7)), flip });   // who holds on stands as the posts do
  }
  return out;
}

// ---------------------------------------------------------------- after the snap
/** how much deeper (or higher) the neighbouring slabs have gone than the one under x */
function step(x: number, s: State): number {
  const i = pieceOf(x), sunk = (j: number) => deckAt(pieceX(j), 0, s).p[1] - pieceAt(j, s).p[1];
  return Math.max(...[i - 1, i + 1].filter(j => j >= 0 && j < PIECES).map(j => Math.abs(sunk(j) - sunk(i))));
}
function fallen(g: number, s: State, cam: Cam, fx: Fx[]): CrowdMan[] {
  const out: CrowdMan[] = [];
  for (const m of MEN) {
    const q = place(m, CUT), seed = m.n * 4 + (m.id % 4) + 900;
    // behind the hard cut the ranks that had hurried past the lens close up again: no empty deck in the wide
    const closed = m.n > FRONT, x = closed ? q.x - 9.5 : q.x, z = clamp(closed ? m.z : q.z, -PILE_Z, PILE_Z);
    const w = manAt(x, z, seed, s);
    if (w.where === 'air' && w.p[1] < 0.5 && w.hit > -0.12 && w.hit < 0.55 && hash(seed, 71) < 0.45) fx.push({ kind: 'drops', pos: [w.p[0], 0.15, w.p[2] + 0.4], u: (w.hit + 0.12) / 0.67, s: 1.5, seed: seed % 91 + 1 });
    if (w.where === 'gone' || w.p[1] < -0.45) continue;
    let name: string, roll = 0, flip = false;
    if (w.where === 'air') { name = `f${m.v}.${Math.floor(g / 5 + seed) % 2}`; roll = w.turn; flip = hash(seed, 72) < 0.5; }
    else if (Math.abs(x) > 36) { name = `s${m.v}`; flip = x > 0; }
    else name = `p${m.v}.${Math.floor((g + seed * 7) / 9) % 2}`;
    let yaw: number | undefined, front = 0;
    if (Math.abs(x) <= SPAN) {
      // on the deck: not turned so far that a shoulder goes into the railing
      const toLens = Math.atan2(cam.p[0] - w.p[0], cam.p[2] - w.p[2]), most = Math.asin(clamp((RAIL_IN - Math.abs(w.across)) / 0.72));
      yaw = mix(clamp(toLens, -most, most), toLens, clamp(w.air / 0.15));
      // the neighbouring slab has moved: he is in front of its planks, not in them
      if (w.across < 2.2) front = 0.5 * clamp((step(x, s) - 0.03) / 0.25) * clamp((2.2 - w.across) / 0.4);
      // thrown: up and over everything
      if (w.air > 0) front = Math.max(front, 1.2 * clamp(w.air / 0.15) * clamp((w.p[1] - 0.3) / 1));
    }
    out.push({ cell: name, pos: w.p, up: w.up, roll, flip, yaw, front, contact: w.where === 'deck' });
  }
  return out;
}

// ---------------------------------------------------------------- the man who comes up
const MAN: V3 = [-25, -0.52, 72];
const BLINK = [0.5, 1, 1, 1, 1, 0.6, 0.25];
function survivor(g: number, s: State): Actor {
  const c = clock(s);
  const u = seg(g, RISE, 500, 'out');
  const pose = alive(poses(g, [{ at: RISE, pose: MIL.wadeRise }, { at: 482, pose: MIL.wadeRise }, { at: 508, pose: MIL.wadeStand, hit: 20, wind: 0 }]), 's02', g, 2);
  // eyes closed as he comes up; they open and stay empty. In the loop one slow heavy blink, the eyes falling
  let face: Face = { name: 'stunned', blink: g < 500 ? 1 : g < 503 ? 0.5 : 0 };
  const x = g - A - 54;
  if (x >= 0 && x < BLINK.length) face = { name: 'sigh', blink: BLINK[Math.floor(x)] };
  const hairPh = Math.floor(saw(c, 2) * 16) / 16 * 2 * Math.PI;
  return {
    id: 'survivor', pos: [MAN[0], mix(-1.55, MAN[1], u) + 0.008 * br(s.ph) * seg(g, A - 1, A + 1), MAN[2]], contact: false, shadow: false,
    spec: { who: 'survivor', v: 0, hat: false, wet: 1, res: 5, pose, face, hair: { wind: 0.15, ph: hairPh } },
  };
}

// ---------------------------------------------------------------- the lens
const bez = (a: V3, b: V3, c: V3, d: V3, u: number): V3 => [0, 1, 2].map(i => (1 - u) ** 3 * a[i] + 3 * (1 - u) ** 2 * u * b[i] + 3 * (1 - u) * u * u * c[i] + u ** 3 * d[i]) as V3;
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const END_P: V3 = [-25.42, 0.95, 74.97];
const END_L: V3 = [-22.83, 0.5, 65.31];

function cam02(g: number, s: State): Cam {
  const start = cam01(360, 0);
  if (g <= 0) return start;
  if (g < CUT) {
    const u = seg(g, 0, 74);
    const DP: V3 = [9.5, 7.15, 0.2], DL: V3 = [-2, 6.75, 0];
    let p = bez(start.p, [2, 17, 27], [13.5, 12.8, 3.5], DP, u);
    let l = bez(start.l, [2, 6, 0], [-2, 6.3, 0], DL, u);
    let f = mix(38, 40, u);
    // turn to one of those who hold on
    const k = seg(g, 172, 228);
    p = mix3(p, [8.3, 6.95, 1.35], k); l = mix3(l, [4.5, 6.55, 2.75], k); f = mix(f, 34, k);
    // the lens rides the deck: every heave is felt
    const ride = (roadY(8, s) - roadY(8, { ...s, hv: 0 })) * seg(g, 60, 90);
    p = [p[0], p[1] + ride * 0.55, p[2]]; l = [l[0], l[1] + ride, l[2]];
    const r = rollAt(4.5, s);
    const fd = mix(dist(start.p, start.l), mix(5.2, 4.1, k), u);
    return { p, l, f, roll: (start.roll ?? 0) * (1 - u) - 0.55 * r * seg(g, 62, 100), fd, ap: mix(8, 7, u) };
  }
  const W0: V3 = [9, 9.6, 44], W1: V3 = [6, 8.6, 40], WL: V3 = [-7.5, 4.7, 0];
  if (g < 385) {
    const p = mix3(W0, W1, seg(g, CUT, 385, 'lin'));
    return { p, l: WL, f: 37, roll: 0, fd: dist(p, WL), ap: 7 };
  }
  const MP: V3 = [-23.4, 1.3, 76.6], ML: V3 = [-23.6, -0.1, 66];
  const eye: V3 = [MAN[0], 0.7, MAN[2]];
  if (g < 478) {
    const u = seg(g, 385, 478);
    const p = bez(W1, [3, 1.5, 50], [-13, 1.3, 76], MP, u), l = bez(WL, [-10, 3.4, 4], [-23, 0.6, 40], ML, u);
    return { p, l, f: mix(37, 40, u), fd: mix(dist(W1, WL), dist(MP, eye), u * u), ap: mix(7, 7.5, u) };
  }
  const u = seg(g, 478, 598), p = mix3(MP, END_P, u), l = mix3(ML, END_L, u);
  const b = br(s.ph) * seg(g, A - 1, A + 20);
  p[0] += 0.025 * b; p[1] += 0.012 * b;
  return { p, l, f: mix(40, 34, u), fd: mix(dist(MP, eye), dist(END_P, eye), u), ap: mix(7.5, 5.5, u) };
}

/** the cable that lashes past the lens */
function whip(g: number, cam: Cam): Prop {
  const c = new THREE.PerspectiveCamera(); c.position.set(...cam.p); c.lookAt(...cam.l); if (cam.roll) c.rotateZ(cam.roll);
  const u = seg(g, SNAP_AT + 1, CUT, 'lin'), h = 0.6 * Math.tan(cam.f * Math.PI / 360), w = h * 16 / 9;
  // the pivot is just outside the upper left corner: the torn end lashes down through the whole frame
  const at = new THREE.Vector3(-1.12 * w, 0.55 * h, -0.6).applyQuaternion(c.quaternion).add(c.position);
  const q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), mix(0.42, -0.85, u)));
  const e = new THREE.Euler().setFromQuaternion(q);
  return { id: 'whip', item: 'bridgeWhip', pos: [at.x, at.y, at.z], rot: [e.x, e.y, e.z], s: 1.05, contact: false };
}

const module: SegmentMod = {
  id: 's02',
  frame: f => {
    const g = wrap(f, A, L), s = state02(g, amb('s02', f));
    const cam = cam02(g, s), fx: Fx[] = [];
    const spec: FrameSpec = { set: 'bridge', state: s, cam, fx, ...join(s01, g, { from: 0, to: 0, caps: 12 }) };
    if (g < CUT) {
      spec.crowd = g <= 0 ? marching(360, s) : standing(g, s);
      if (g >= SWAP) spec.actors = actorMen.map(m => actor(m, g, s, cam));
      if (g > SNAP_AT && g < CUT + 1) spec.props = [whip(g, cam)];
      if (g >= CUT - 1) spec.look = { white: 0.3 };
    } else {
      spec.crowd = fallen(g, s, cam, fx);
      if (g < CUT + 4) spec.look = { white: [0.5, 0.28, 0.12, 0.05][Math.floor(g - CUT)] };
      if (g >= RISE - 3) {
        spec.actors = [survivor(g, s)];
        spec.props = [{ id: 'foam', item: 'bridgeFoam', pos: [MAN[0], 0.035, MAN[2] + 0.04], state: { ph: s.ph * 2, a: seg(g, RISE - 3, RISE + 20) }, contact: false }];
      }
      // he breaks the surface
      if (g >= RISE && g < RISE + 34) fx.push({ kind: 'drops', pos: [MAN[0], 0.05, MAN[2] + 0.15], u: (g - RISE) / 34, s: 0.75, seed: 7 });
      if (g >= RISE + 8 && g < RISE + 40) fx.push({ kind: 'drops', pos: [MAN[0] - 0.1, 0.55, MAN[2] + 0.1], u: (g - RISE - 8) / 32, s: 0.3, seed: 12, dir: [0, -1, 0] });
      // water running off him: chin, hair, one sleeve
      if (g >= 506) [[0.02, 0.55, 30], [-0.19, 0.93, 40]].forEach(([dx, y, per], i) => {
        const u = (((g - A - i * 13) % per) + per) % per / per;
        if (u < 0.62) fx.push({ kind: 'drops', pos: [MAN[0] + dx, y - 0.22 * u * u, MAN[2] + 0.12], u: 0.08 + u * 0.3, s: 0.07, seed: 20 + i, dir: [0, -1, 0] });
      });
    }
    return spec;
  },
};
export default module;
