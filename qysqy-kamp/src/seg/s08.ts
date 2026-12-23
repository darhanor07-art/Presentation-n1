// s08 Tech and notebook (320 f): the phone dies and comes back, a book page by the fire, notes in the front row, six things on the table.
// Calm and clear; nothing is played for laughs.
import type { Actor, Face, FrameSpec, Pose, Prop, SegmentMod, SetLight, V2, V3 } from '../types';
import { POSES } from '../hero/pose';
import { alive, blink, camera, drops, faces, flatLay, poses, propAt, restT, seg, track, yawTo, type CamKey } from '../film/kit';

const FRAMES = 320;
const F = (name: Face['name'], look?: V2, brow?: number): Face => ({ name, look, brow });
const S = POSES.stand;

// ---------------------------------------------------------------- the desk: phone on its stand, its screen toward him (-z)
const K = 1.45;                                   // phone, stand and plug a little over life size so the back row reads them
const ST: V3 = [1.46, 0.745, -0.84];
const LEAN = 70 * Math.PI / 180;
function desk(on: number, charge: number, plugAt: number | null): Prop[] {
  const out: Prop[] = [
    { id: 'stand', item: 'phoneStand', pos: ST, rot: [0, Math.PI, 0], s: K },
    { id: 'phone', item: 'phone', pos: [ST[0], ST[1] + 0.0825 * K, ST[2] + 0.0097 * K], rot: [-LEAN, Math.PI, 0], s: K, state: { on, pct: 1, charge }, contact: false },
  ];
  // the plug slides over the desk into the foot of the phone (from below, as the lens sees it)
  if (plugAt !== null) out.push({ id: 'plug', item: 'plug', pos: [ST[0], ST[1] + 0.0146 * K, ST[2] - (0.014 + 0.038) * K - 0.11 * plugAt], rot: [0, Math.PI, Math.PI / 2], s: K, contact: plugAt <= 0 });
  return out;
}
const glowAt = (i: number, col: string): SetLight[] => (i > 0.02 ? [{ id: 'screen', pos: [ST[0] - 0.06, 1.0, ST[2] - 0.2], col, i, rim: 1.6 }] : []);

// ---------------------------------------------------------------- him at the desk
const hold: Pose = { ...POSES.sitDesk, head: [-2, -8], tilt: 0.05, turn: -0.1 };
const lost: Pose = { ...POSES.sitDesk, head: [-2, -12], tilt: -0.06, turn: -0.1, sq: 0.1 };
const back: Pose = { ...POSES.sitDesk, head: [0, 0], tilt: 0.05 };
const thumb: Pose = { ...back, tilt: 0.08, armR: { ...POSES.thumbUp.armL, hand: [100, 208], elbow: [90, 152] } };

function atDesk(f: number): Actor {
  const pose = poses(f, [
    { at: 20, pose: hold }, { at: 37, pose: lost, hit: 6, wind: 0 }, { at: 47, pose: lost },
    { at: 62, pose: back }, { at: 72, pose: thumb, hit: 5, wind: 4 }, { at: 95, pose: thumb },
  ]);
  const face = faces(f, [[20, F('smile', [0.2, -0.8])], [33, F('tired', [0.2, -0.8], 5)], [61.5, F('smile', [0.2, -0.6])], [68, F('smile', [0, 0], 2)]]);
  face.blink = blink(f, 81, [[28, 40]]);
  return {
    id: 'hero', pos: [1.35, 0, -1.55],
    spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face, pose: alive(pose, f, 11), shade: 1 },
  };
}

// ---------------------------------------------------------------- by the fire, over his shoulder
const CHAIR: V3 = [-2.36, 0, -1.72];
const EYE_A: V3 = [-1.62, 1.62, 0.28], EYE_B: V3 = [-1.72, 1.57, 0.02];
const reading: Pose = {
  ...POSES.sitChair, head: [-6, -4], tilt: -0.08, turn: 0.35,
  armL: { hand: [-20, 130], elbow: [-70, 122], shape: 'grip' }, armR: { hand: [92, 182], elbow: [98, 124], shape: 'grip' },
};
function byFire(f: number): { actor: Actor; tablet: Prop; light: SetLight } {
  const eye: V3 = [EYE_A[0] + (EYE_B[0] - EYE_A[0]) * seg(f, 96, 143, 'lin'), EYE_A[1] + (EYE_B[1] - EYE_A[1]) * seg(f, 96, 143, 'lin'), EYE_A[2] + (EYE_B[2] - EYE_A[2]) * seg(f, 96, 143, 'lin')];
  const hand = reading.armR.hand;
  const p = propAt(CHAIR, 1, [hand[0] + 14, hand[1] + 30], 0.06, eye);
  const yaw = yawTo(p, eye);
  const face = faces(f, [[96, F('smile', [0.8, 0])], [132, F('smile', [0.9, 0.1], 2)]]);
  return {
    actor: { id: 'hero', pos: CHAIR, spec: { outfit: 'hoodie', feetL: 'slippers', feetR: 'slippers', face, pose: alive(reading, f, 12), view: 'back', shade: -1 } },
    tablet: { id: 'tab', item: 'tablet', pos: p, rot: [1.4, yaw, 0], s: 1.75, state: { on: 1, page: seg(f, 118, 130) }, contact: false },
    light: { id: 'screen', pos: [p[0] - 0.12, p[1] + 0.05, p[2] - 0.05], col: '#fff0d8', i: 0.35, rim: 1.0 },
  };
}

// ---------------------------------------------------------------- front row: he listens, then writes
const sat = (o: Partial<Pose>): Pose => ({
  ...POSES.sitChair, hip: [0, -17], legL: { foot: [-37, 12], knee: [-42, 72] }, legR: { foot: [37, 12], knee: [42, 72] }, ...o,
});
const listen = sat({ head: [4, 6], tilt: -0.05, turn: 0.3, armL: { hand: [-26, 100], elbow: [-70, 112], shape: 'grip' }, armR: { hand: [18, 104], elbow: [70, 112], shape: 'grip' } });
const writing = sat({ head: [1, -10], tilt: 0.1, turn: 0.06, sq: 0.08, armL: { hand: [-27, 104], elbow: [-72, 108], shape: 'grip' }, armR: { hand: [14, 116], elbow: [74, 110], shape: 'grip', rot: 0.2 } });
const glance: Pose = { ...writing, head: [4, 3], tilt: -0.03, turn: 0.3 };

function inRow(f: number): Actor {
  let pose = poses(f, [
    { at: 144, pose: listen }, { at: 156, pose: writing, hit: 6, wind: 4 }, { at: 168, pose: writing }, { at: 173, pose: glance, hit: 5, wind: 0 },
    { at: 179, pose: glance }, { at: 184, pose: writing, hit: 5, wind: 0 }, { at: 195, pose: writing },
  ]);
  // the pen: small strokes that travel along a line
  const stroke = f >= 156 && f < 170 ? 1 : f >= 184 ? 1 : 0;
  if (stroke) {
    const h = pose.armR.hand;
    pose = { ...pose, armR: { ...pose.armR, hand: [h[0] + 4 * Math.sin(f * 2.1) + ((f % 14) / 14 - 0.5) * 7, h[1] + 1.6 * Math.cos(f * 2.1)] } };
  }
  const face = faces(f, [[144, F('smile', [0.9, 0.3])], [153, F('calm', [0.1, -1])], [170, F('smile', [0.9, 0.3], 2)], [181, F('calm', [0.1, -1])], [190, F('smile', [0.1, -1])]]);
  face.blink = blink(f, 83);
  return {
    id: 'hero', pos: [0.9, 0, -0.71],
    spec: {
      outfit: 'shirt', feetL: 'slippers', feetR: 'slippers', face, pose: alive(pose, f, 13), hair: { sweep: 0.75, puff: 0.86 }, shade: 1,
      holdL: { it: 'notebook', s: 1.15, rot: 0.08 }, holdR: { it: 'pen', s: 1.25 },
    },
  };
}

// ---------------------------------------------------------------- the lens
const insert = (f: number, a: number, b: number, k0: number, k1: number) => {
  const k = k0 + (k1 - k0) * seg(f, a, b, 'out');
  const l: V3 = [ST[0] + 0.15, 0.875, ST[2]];
  return { p: [l[0] + 0.02 * k, l[1] + 0.34 * k, l[2] - 0.72 * k] as V3, l, f: 31, fd: 0.8 * k, ap: 11 };
};
// the lens looks down a little, so the desk lamp passes under his chin
const deskCam: CamKey[] = [
  { at: 20, p: [0.92, 2.12, 1.55], l: [0.86, 1.1, -1.35], f: 34, fd: 3.3, ap: 9 },
  { at: 47, p: [0.92, 2.1, 1.45], l: [0.87, 1.1, -1.35], f: 34, fd: 3.2, ap: 9 },
  { at: 62, p: [0.92, 2.1, 1.45], l: [0.87, 1.1, -1.35], f: 34, fd: 3.2, ap: 9 },
  { at: 95, p: [0.95, 2.05, 1.22], l: [0.92, 1.1, -1.35], f: 34, fd: 2.98, ap: 9 },
];
const rowCam: CamKey[] = [
  { at: 144, p: [0.85, 1.3, 2.95], l: [0.42, 1.09, -0.9], f: 35, fd: 3.7, ap: 9 },
  { at: 195, p: [0.88, 1.28, 2.65], l: [0.48, 1.07, -0.9], f: 34.5, fd: 3.4, ap: 9 },
];

const LAY: V3 = [-3.2, 0.752, 2.7];

function frame(f: number): FrameSpec {
  const t = restT(f, FRAMES);
  const room = { t, night: 0.6 };
  if (f < 19.5) return { set: 'room', state: room, cam: insert(f, 0, 19, 1.06, 0.96), props: desk(1, 0, null) };
  if (f < 47.5) {
    const on = track(f, [[30, 1], [33, 0, 'lin']]);
    return { set: 'room', state: room, cam: camera(f, deskCam), actors: [atDesk(f)], props: desk(on, 0, null), extra: glowAt(0.09 * on, '#cfe2ff') };
  }
  if (f < 61.5) {
    const on = f >= 54 ? 1 : 0;
    const slide = track(f, [[47, 1], [52, 0, 'in']]);
    return { set: 'room', state: room, cam: insert(f, 48, 61, 1.02, 0.94), props: desk(on, on, slide) };
  }
  if (f < 95.5) return { set: 'room', state: room, cam: camera(f, deskCam), actors: [atDesk(f)], props: desk(1, 1, 0), extra: glowAt(0.045, '#e4eeff') };
  if (f < 143.5) {
    const b = byFire(f), u = seg(f, 96, 143, 'lin');
    const p: V3 = [EYE_A[0] + (EYE_B[0] - EYE_A[0]) * u, EYE_A[1] + (EYE_B[1] - EYE_A[1]) * u, EYE_A[2] + (EYE_B[2] - EYE_A[2]) * u];
    const l: V3 = [-2.22, 1.34, -2.2];
    return { set: 'lecture', state: { t }, cam: { p, l, f: 38, fd: Math.hypot(p[0] - b.tablet.pos[0], p[1] - b.tablet.pos[1], p[2] - b.tablet.pos[2]), ap: 8 }, actors: [b.actor], props: [b.tablet], extra: [b.light] };
  }
  if (f < 195.5) return { set: 'lecture', state: { t }, cam: camera(f, rowCam), actors: [inRow(f)] };
  // flat-lay on a clear wooden table: two rows of three, the bag cut by the left edge
  const d = drops('s08', f, LAY, {
    laptop: { x: -0.16, z: -0.125, s: 0.92 },
    tablet: { x: 0.17, z: -0.125, s: 1.0 },
    phone: { x: 0.45, z: -0.125, s: 1.35, state: { on: 1, pct: 100, charge: 0 } },
    charger: { x: -0.16, z: 0.13, s: 1.35 },
    notebook: { x: 0.17, z: 0.13, s: 0.95 },
    pen: { x: 0.45, z: 0.13, s: 1.45, ry: 0.5 },
  });
  const n = [204, 220, 236, 252, 268, 276].filter(a => f >= a).length;
  const bag: Prop = { id: 'bag', item: 'bag', pos: [LAY[0] - 0.71, LAY[1], LAY[2]], rot: [0, 0.12, 0], s: 0.95, state: { open: 1, fill: 0.4 + 0.1 * n } };
  const cam = flatLay(f, FRAMES, LAY, { w: 1.22, from: 196, kick: d.kick, to: 290 });
  return {
    set: 'lecture', state: { t }, cam, props: [bag, ...d.props], fx: d.fx,
    pal: { hemiTop: '#C9B8E8', hemiBot: '#6A4038' }, extra: [{ id: 'reading', pos: [LAY[0] - 1.25, LAY[1] + 0.95, LAY[2] - 0.55], col: '#FFE3B4', i: 7 }],
  };
}

const mod: SegmentMod = { id: 's08', frame };
export default mod;
