// s06 Football (304 f): the slipper in the top corner, a strike seen through the net, and the four things on the turf.
import type { Actor, Face, FrameSpec, Fx, Pose, Prop, SegmentMod, V2, V3 } from '../types';
import { POSES, blend, run } from '../hero/pose';
import { alive, blink, camera, drops, faces, flatLay, poses, propAt, restT, seg, steps, track, type CamKey } from '../film/kit';

const FRAMES = 304;
const BALL: V3 = [-0.62, 0, -0.35];
const LAY: V3 = [-0.2, 0.004, 2.4];
// goal frame (the same numbers as the set): local -> world
const YAW = Math.atan2(-1, 0.55);
const goal = (x: number, y: number, z: number): V3 => [3.4 + Math.cos(YAW) * x + Math.sin(YAW) * z, y, -2.2 - Math.sin(YAW) * x + Math.cos(YAW) * z];
const mix = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const bez = (a: V3, c: V3, b: V3, u: number): V3 => mix(mix(a, c, u), mix(c, b, u), u);

// ---------------------------------------------------------------- poses of this scene
const S = POSES.stand;
const akimbo: Pose = { ...S, head: [0, 4], tilt: -0.05, lean: -0.02,
  armL: { hand: [-47, 108], elbow: [-92, 130], shape: 'fist' }, armR: { hand: [47, 108], elbow: [92, 130], shape: 'fist' } };
const rollUp: Pose = { ...S, head: [-2, 7], tilt: -0.08,
  armL: { hand: [-80, 110], elbow: [-80, 154], shape: 'rest' }, armR: { hand: [80, 110], elbow: [80, 154], shape: 'rest' } };
const rollDown: Pose = { ...S, head: [3, -3], tilt: 0.09, sq: 0.05,
  armL: { hand: [-64, 88], elbow: [-60, 126], shape: 'rest' }, armR: { hand: [64, 88], elbow: [60, 126], shape: 'rest' } };
const sizeUp: Pose = { ...akimbo, turn: 0.42, tilt: -0.02, head: [4, 2] };
const watch: Pose = { ...POSES.kickHit, turn: 0.5, head: [3, 2], tilt: -0.02 };
const down: Pose = { ...S, turn: 0.4, head: [3, 0] };
const toSock: Pose = { ...POSES.lookFoot, head: [12, -16], tilt: 0.24 };
const atLens: Pose = { ...S, head: [0, 0], tilt: 0.06 };

const F = (name: Face['name'], look?: V2, brow?: number): Face => ({ name, look, brow });

// ---------------------------------------------------------------- the first shot: him, the ball, the slipper
const X0 = -2.18, XB = -1.16, XK = -1.14, Z = -0.17;      // where he stands, and where he plants the left foot
function hero1(f: number): Actor {
  let x = X0, pose: Pose;
  const k = 0.85, D = XB - X0;
  const gait = (g: number) => { const d = D * seg(g, 22, 40, 'lin') ** 1.3; return { d, p: run(steps(d, 80 * k / 200), 1, k) }; };
  if (f < 22) {
    pose = poses(f, [
      { at: 0, pose: akimbo }, { at: 9, pose: rollUp, hit: 6, wind: 0 }, { at: 14, pose: rollDown, hit: 5, wind: 0 },
      { at: 19, pose: sizeUp, hit: 4, wind: 0 }, { at: 22, pose: sizeUp },
    ]);
  } else if (f < 40) {
    const g = gait(f); x = X0 + g.d; pose = blend(sizeUp, g.p, seg(f, 22, 26));
  } else if (f < 43) {
    const u = seg(f, 40, 43); x = XB + (XK - XB) * u; pose = blend(gait(40).p, POSES.kickBack, u);
  } else if (f < 76) {
    x = XK;
    pose = f < 46 ? blend(POSES.kickBack, POSES.kickHit, seg(f, 43, 46, 'in')) : blend(POSES.kickHit, watch, seg(f, 52, 62));
  } else {
    x = XK;
    pose = poses(f, [
      { at: 75, pose: watch }, { at: 82, pose: down, hit: 6, wind: 0 }, { at: 88, pose: toSock, hit: 4, wind: 0 },
      { at: 92, pose: atLens, hit: 3, wind: 0 }, { at: 97, pose: POSES.armsUp, hit: 4, wind: 0 },
    ]);
  }
  const face = faces(f, [
    [0, F('proud', [0, 0])], [15, F('proud', [1, 0.15])], [21, F('proud', [0, 0])], [23, F('focus', [1, -0.4])],
    [45, F('effort', [1, -0.2])], [49, F('proud', [0.8, 0.5])], [58, F('grin', [1, 0.9])], [74, F('startled', [0.9, 0.6], 6)],
    [83, F('startled', [0.6, -1], 4)], [90, F('startled', [0, 0], 7)], [93, F('laugh')],
  ]);
  face.blink = blink(f, 61, [[20, 100]]);
  const still = f < 20 || f > 100;
  return {
    id: 'hero', pos: [x, 0, Z],
    spec: { outfit: 'hoodie', feetL: 'slippers', feetR: f < 46 ? 'slippers' : 'sock', face, pose: still ? alive(pose, f, 6) : pose, hair: { wind: f > 24 && f < 48 ? -0.45 : 0, ph: f * 0.7 }, shade: 1 },
  };
}

// the slipper: off the foot on 46, a long turning arc into the far top corner on 72, down the net, at rest on 88
const LAUNCH = propAt([XK, 0, Z], 1, [118, 52], 0.06);
const CORNER = goal(-1.22, 1.72, -0.74);
const REST = goal(-1.12, 0.005, -0.76);
function slipper(f: number): Prop | null {
  if (f < 46) return null;
  if (f < 72) {
    const t = (f - 46) / 26, u = 0.6 * t + 0.4 * (1 - (1 - t) ** 2);
    const ctrl: V3 = [(LAUNCH[0] + CORNER[0]) / 2 - 0.3, 3.45, (LAUNCH[2] + CORNER[2]) / 2 + 0.5];
    const p = bez(LAUNCH, ctrl, CORNER, u);
    return { id: 'slip', item: 'slipper', pos: p, rot: [1.15, -0.9 - u * Math.PI * 4.5, 0], s: 1.9 + 1.2 * Math.sin(Math.PI * Math.min(1, t * 1.15)) , contact: false };
  }
  const push = track(f, [[72, 0], [74, 1, 'out'], [78, 0.25], [82, 0]]);
  const fall = seg(f, 75, 87, 'in');
  const p = mix(goal(-1.22, 1.72, -0.74 - 0.22 * push), REST, fall);
  return { id: 'slip', item: 'slipper', pos: p, rot: [1.15 * (1 - fall), -0.9 - Math.PI * 4.5 + (YAW + 0.8 + 0.9 + Math.PI * 0.5) * fall, 0], s: 2.3 - 0.8 * fall, contact: fall >= 1 };
}

// ---------------------------------------------------------------- the second shot: through the net
const SPOT2: V3 = goal(0, 0, 3.9);
const EYE: V3 = goal(-0.006, 1.17, -1.45);      // his face sits inside one diamond of the net
const RIGHT: V3 = [-0.49, 0, -0.872], TOLENS: V3 = [0.872, 0, -0.49];
const at = (r: number, t: number, y = 0): V3 => [SPOT2[0] + RIGHT[0] * r + TOLENS[0] * t, y, SPOT2[2] + RIGHT[2] * r + TOLENS[2] * t];
const BALL2 = at(0.56, 0.12);
const HIT: V3 = goal(0.25, 1.0, -0.74);

function hero2(f: number): Actor {
  const k = 0.9, D = 0.9;
  const gait = (g: number) => { const d = D * seg(g, 126, 138, 'lin'); return { d, p: run(steps(d, 80 * k / 200) + 0.3, 1, k) }; };
  let r = 0, pose: Pose;
  if (f < 138) { const g = gait(f); r = g.d - D; pose = g.p; }
  else if (f < 140) { pose = blend(gait(138).p, POSES.kickBack, seg(f, 137, 140)); }
  else if (f < 150) { pose = blend(POSES.kickBack, POSES.kickHit, seg(f, 140, 142, 'in')); }
  else pose = poses(f, [
    { at: 149, pose: POSES.kickHit }, { at: 154, pose: { ...S, turn: 0.15 }, hit: 4, wind: 0 }, { at: 161, pose: POSES.fistPump, hit: 4, wind: 4 },
  ]);
  const face = faces(f, [[128, F('focus', [1, -0.2])], [141, F('effort')], [146, F('focus', [0, 0])], [155, F('joy')]]);
  return {
    id: 'hero', pos: at(r, 0), shadow: true,
    spec: { outfit: 'kit', feetL: 'turf', feetR: 'turf', face, pose: f > 164 ? alive(pose, f, 7) : pose, hair: { wind: f < 142 ? -0.4 : 0, ph: f * 0.7 }, shade: -1 },
  };
}
function ball2(f: number): Prop {
  let p = BALL2, spin = 0;
  if (f >= 142 && f < 152) {
    const u = (f - 142) / 10;
    p = bez(BALL2, mix(mix(BALL2, HIT, 0.5), [0, 1.9, 0], 0.0), [HIT[0], HIT[1] - 0.11, HIT[2]], u);
    p = [p[0], BALL2[1] + (HIT[1] - 0.11) * u + 0.35 * Math.sin(Math.PI * u), p[2]];
    spin = (f - 142) * 0.75;
  } else if (f >= 152) {
    const push = track(f, [[152, 0], [155, 1, 'out'], [161, 0.15], [166, 0]]);
    const fall = seg(f, 156, 167, 'in');
    p = mix(goal(0.25, 1.0 - 0.11, -0.74 - 0.08 * push), goal(0.4, 0, -0.66), fall);
    spin = 7.5 + 2.5 * seg(f, 152, 172, 'out');
  }
  return { id: 'ball2', item: 'ball', pos: p, rot: [spin, spin * 0.3, 0], contact: f < 143 || f > 170 };
}

// ---------------------------------------------------------------- the lens
const P1: V3 = [-0.05, 0.9, 4.25], L1: V3 = [0.3, 1.04, -1.0];
const cam1: CamKey[] = [
  { at: 0, p: [-0.3, 0.9, 4.45], l: [-0.05, 1.02, -1.0], f: 40, fd: 4.75, ap: 8 },
  { at: 44, p: P1, l: [0.15, 1.02, -1.0], f: 40, fd: 4.5, ap: 8 },
  { at: 47, p: P1, l: L1, f: 41.5, fd: 4.5, ap: 8, ease: 'out' },
  { at: 72, p: [0.25, 0.9, 4.1], l: [0.5, 1.3, -1.6], f: 41, fd: 5.8, ap: 4 },
  { at: 80, p: [0.2, 0.9, 4.15], l: [0.4, 1.22, -1.5], f: 40.5, fd: 4.5, ap: 6 },
  { at: 96, p: [-0.15, 0.92, 4.2], l: [0.15, 1.08, -1.0], f: 40, fd: 4.45, ap: 8 },
  { at: 127, p: [-0.35, 0.94, 3.9], l: [0.05, 1.08, -0.9], f: 40, fd: 4.15, ap: 8 },
];
const PUSH = (k: number): V3 => mix(EYE, goal(0, 1.3, 3.9), k * 0.35);
// the net is a soft lattice at the lens (wide open aperture), the focus stays on him
const cam2: CamKey[] = [
  { at: 128, p: PUSH(0), l: at(-0.1, 0, 1.6), f: 41, fd: 5.5, ap: 24 },
  { at: 142, p: PUSH(0.02), l: at(0, 0, 1.6), f: 40.5, fd: 5.4, ap: 24, ease: 'lin' },
  { at: 151, p: PUSH(0.03), l: at(0.03, 0, 1.59), f: 40, fd: 5.3, ap: 23, ease: 'lin' },
  { at: 154, p: PUSH(-0.025), l: at(0.03, 0, 1.59), f: 41.5, fd: 5.4, ap: 23, ease: 'out' },
  { at: 162, p: PUSH(0.01), l: at(0, 0, 1.58), f: 40.5, fd: 5.4, ap: 24 },
  { at: 183, p: PUSH(0.07), l: at(0, 0, 1.56), f: 39, fd: 5.1, ap: 24 },
];

// the warm side lamp edges him too thickly at full strength
const RIM = { warm: { rim: 1.3 } };

function frame(f: number): FrameSpec {
  const t = restT(f, FRAMES);
  if (f < 127.5) {      // the half frame before a cut already belongs to the new set-up, so the engine blurs nothing across it
    const props: Prop[] = [{ id: 'ball', item: 'ball', pos: BALL }];
    const sl = slipper(f);
    if (sl) props.push(sl);
    const fx: Fx[] = [];
    if (f >= 46 && f < 56) fx.push({ kind: 'puff', pos: [BALL[0] - 0.02, 0.24, Z + 0.05], u: (f - 46) / 10, s: 0.5, seed: 3 });
    // a thin glitter behind the slipper draws the arc for the back row of the hall
    if (f > 48 && f < 80) for (let i = 1; i <= 7; i++) {
      const g = f - i * 2.2;
      if (g > 47 && g < 72) fx.push({ kind: 'dust', pos: slipper(g)!.pos, u: 0.5 * (1 - i / 9), s: 0.7, seed: Math.round(20 + i) });
    }
    if (f >= 72 && f < 86) fx.push({ kind: 'spark', pos: [CORNER[0] - 0.12, CORNER[1], CORNER[2] + 0.2], u: (f - 72) / 14, s: 2.8, seed: 4 });
    const netU = track(f, [[71, 0], [74, 1, 'out'], [79, 0.15], [83, -0.18], [88, 0.08], [94, 0]]);
    const glow = track(f, [[62, 0], [71, 1], [86, 1], [94, 0]]);
    const extra = glow > 0 && sl ? [{ id: 'corner', pos: [sl.pos[0] - 0.35, sl.pos[1] + 0.25, sl.pos[2] + 0.45] as V3, col: '#fff2d8', i: 7 * glow, rim: 0 }] : [];
    return { set: 'turf', lights: RIM, state: { t, netU, netX: -1.22, netY: 1.7 }, cam: camera(f, cam1), actors: [hero1(f)], props, fx, extra };
  }
  if (f < 183.5) {
    const netU = track(f, [[151, 0], [154, 0.45, 'out'], [158, 0.28], [162, -0.12], [166, 0.25], [176, 0]]);
    const fx: Fx[] = [];
    if (f >= 142 && f < 152) fx.push({ kind: 'puff', pos: [BALL2[0], 0.05, BALL2[2]], u: (f - 142) / 10, s: 0.8, seed: 5 });
    return { set: 'turf', lights: RIM, state: { t, netU, netX: 0.25, netY: 1.0 }, cam: camera(f, cam2), actors: [hero2(f)], props: [ball2(f)], fx };
  }
  // flat-lay: the bag cut by the left edge, four things standing on one line, equal gaps
  const d = drops('s06', f, LAY, {
    turfShoes: { x: -0.47, z: 0.12, s: 1.5 },
    thermal: { x: -0.01, z: -0.03, s: 0.74 },
    jerseyShorts: { x: 0.49, z: -0.03, s: 0.74 },
    footballSocks: { x: 0.94, z: 0.0, s: 1.15 },
  });
  const landed = [192, 208, 224, 240].filter(a => f >= a).length;
  const bag: Prop = { id: 'bag', item: 'bag', pos: [LAY[0] - 1.15, LAY[1], LAY[2] - 0.04], rot: [0, 0.12, 0], s: 1.05, state: { open: 1, fill: 0.15 + 0.16 * landed } };
  const cam = flatLay(f, FRAMES, LAY, { w: 2.4, from: 184, kick: d.kick, to: 262 });
  return { set: 'turf', state: { t }, cam, props: [bag, ...d.props], fx: d.fx };
}

const mod: SegmentMod = { id: 's06', frame };
export default mod;
