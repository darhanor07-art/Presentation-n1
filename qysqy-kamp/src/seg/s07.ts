// s07 Collared clothes (256 f): in behind the pillar in a hoodie, out in a collar; the front row and one "not bad" nod; two shirts on the table.
import type { Actor, Face, FrameSpec, Fx, Pose, Prop, SegmentMod, V2, V3 } from '../types';
import { POSES, blend, walk } from '../hero/pose';
import { alive, blink, camera, drops, faces, flatLay, poses, restT, seg, steps, track, type CamKey } from '../film/kit';

const FRAMES = 256;
const SWAP = 44;                        // the frame on which the pillar hides all of him
const Z = -0.1;                         // the aisle he strolls along
const SEAT: V3 = [0.9, 0, -0.71];
const LAY: V3 = [-3.2, 0.752, 2.7];
const F = (name: Face['name'], look?: V2, brow?: number): Face => ({ name, look, brow });
const S = POSES.stand;

// ---------------------------------------------------------------- the walk
const V = 0.037;                        // metres per frame: an easy stroll
const X44 = -0.37;                      // here the lens, the pillar (x -0.6) and he are in one line
const AHEAD = 0.65;                     // he walks this far right of the lens
const xAt = (f: number) => (f <= 46 ? X44 + V * (f - 43.5) : track(f, [[46, X44 + V * 2.5], [62, 0.3, 'lin'], [78, 0.74, 'out']]));
const proud: Pose = { ...S, head: [1, 6], tilt: -0.06, lean: -0.025,
  armL: { hand: [-62, 98], elbow: [-70, 138] }, armR: { hand: [62, 98], elbow: [70, 138] } };

function stroll(f: number): Pose {
  const k = 1.1;
  const w = walk(steps(xAt(f) - xAt(0), 48 * k / 200), 1, k);
  // hands stay close to the body: the whole of him is narrower than the pillar
  const side = (a: Pose['armL'], s: number) => ({ ...a, hand: [s * 56 + (a.hand[0] - s * 68) * 0.45, a.hand[1]] as V2, elbow: [s * 66, 136] as V2 });
  return { ...w, armL: side(w.armL, -1), armR: side(w.armR, 1), turn: 0.34 };
}

function walker(f: number): Actor {
  const after = f >= SWAP;
  let pose = stroll(f);
  if (after) {
    pose = { ...pose, head: [pose.head[0], pose.head[1] + 6 * seg(f, 46, 52)], tilt: pose.tilt - 0.06 * seg(f, 46, 52) };
    pose = blend(pose, proud, seg(f, 70, 79));
  }
  const face = after
    ? faces(f, [[44, F('proud', [0.7, 0.3])], [66, F('proud', [0, 0])], [74, F('smile', [0, 0], 2)]])
    : faces(f, [[0, F('smile', [0.5, 0.1])], [14, F('smile', [-0.7, 0.6])], [28, F('smile', [0.8, 0.4])], [38, F('smile', [0.3, 0])]]);
  face.blink = blink(f, 71, [[36, 60]]);
  return {
    id: 'hero', pos: [xAt(f), 0, Z],
    spec: {
      outfit: after ? 'shirt' : 'hoodie', feetL: 'slippers', feetR: 'slippers', face, pose: f > 80 ? alive(pose, f, 8) : pose,
      hair: after ? { sweep: 0.75, puff: 0.86 } : { puff: 0.86 }, shade: 1,
    },
  };
}

// ---------------------------------------------------------------- the front row
// seated he is drawn a hand's width lower than standing, knees out toward the lens: from the front that is what reads as sitting
const chair = (y: number): Pose => ({ ...POSES.sitProud, hip: [0, -y],
  armL: { ...POSES.sitProud.armL, hand: [-30, 92 - y], elbow: [-70, 120 - y] }, armR: { ...POSES.sitProud.armR, hand: [30, 92 - y], elbow: [70, 120 - y] },
  legL: { foot: [-37, 12], knee: [-42, 72] }, legR: { foot: [37, 12], knee: [42, 72] } });
const ready: Pose = { ...proud, hip: [0, 8], head: [0, 6] };
const landed: Pose = { ...chair(19), sq: 0.2, head: [0, -5], tilt: 0 };
const upright: Pose = { ...chair(17), sq: 0, head: [0, 7], tilt: -0.05 };
const notbad: Pose = { ...upright, turn: 0.34, head: [3, 8], tilt: -0.08 };
const nodDown: Pose = { ...notbad, head: [5, -10], tilt: 0.04, sq: 0.03 };

function sitter(f: number): Actor {
  const pose = poses(f, [
    { at: 84, pose: proud }, { at: 91, pose: ready, hit: 4, wind: 0 }, { at: 96, pose: landed, hit: 5, wind: 0 }, { at: 102, pose: upright, hit: 5, wind: 0 },
    { at: 114, pose: notbad, hit: 6, wind: 4 }, { at: 122, pose: notbad }, { at: 128, pose: nodDown, hit: 6, wind: 0 }, { at: 136, pose: notbad, hit: 8, wind: 0 },
    { at: 143, pose: notbad },
  ]);
  const face = faces(f, [
    [84, F('smile', [0, 0])], [93, F('calm', [0, -0.3])], [99, F('proud', [0, 0])], [111, F('notbad', [0.9, 0.1], 2)], [134, F('smile', [0.5, 0])],
  ]);
  face.blink = blink(f, 72, [[90, 143]]);
  const z = track(f, [[91, -0.6], [96, SEAT[2], 'in']]);
  return {
    id: 'hero', pos: [SEAT[0], 0, z],
    spec: { outfit: 'shirt', feetL: 'slippers', feetR: 'slippers', face, pose: f > 137 ? alive(pose, f, 9) : pose, hair: { sweep: 0.75, puff: 0.86 }, shade: 1 },
  };
}

// ---------------------------------------------------------------- the lens
const trackCam = (f: number) => ({ p: [xAt(f) - AHEAD, 1.2, 2.9] as V3, l: [xAt(f) - AHEAD, 1.08, -0.6] as V3, f: 44 });
function cam1(f: number) {
  const a = trackCam(Math.min(f, 46));
  const keys: CamKey[] = [
    { at: 46, ...a, fd: 3.0, ap: 8 },
    { at: 62, p: [0.25, 1.3, 4.35], l: [-0.02, 1.46, -0.6], f: 40.5, fd: 4.5, ap: 8, ease: 'io' },
    { at: 83, p: [0.38, 1.3, 4.5], l: [0.02, 1.48, -0.6], f: 39.5, fd: 4.65, ap: 8, ease: 'out' },
  ];
  return f < 46 ? { ...a, fd: 3.0, ap: 8 } : camera(f, keys);
}
const cam2: CamKey[] = [
  { at: 84, p: [0.9, 1.32, 3.15], l: [0.45, 1.14, -0.9], f: 37, fd: 3.9, ap: 9 },
  { at: 111, p: [0.9, 1.3, 2.85], l: [0.48, 1.14, -0.9], f: 36.5, fd: 3.6, ap: 9 },
  { at: 143, p: [0.9, 1.29, 2.6], l: [0.52, 1.14, -0.9], f: 36, fd: 3.35, ap: 9 },
];

function frame(f: number): FrameSpec {
  const t = restT(f, FRAMES);
  if (f < 83.5) {       // the half frame before a cut already belongs to the new set-up, so the engine blurs nothing across it
    const fx: Fx[] = [];
    if (f >= 52 && f < 70) {
      fx.push({ kind: 'spark', pos: [xAt(f) + 0.36, 1.78, 0.02], u: (f - 52) / 16, s: 0.9, seed: 7 });
      fx.push({ kind: 'spark', pos: [xAt(f) - 0.3, 0.9, 0.05], u: (f - 55) / 15, s: 0.6, seed: 9 });
    }
    return { set: 'lecture', state: { t }, cam: cam1(f), actors: [walker(f)], fx };
  }
  if (f < 143.5) return { set: 'lecture', state: { t }, cam: camera(f, cam2), actors: [sitter(f)] };
  // flat-lay on the wooden table: the bag cut by the left edge, two shirts side by side, equal gaps
  const d = drops('s07', f, LAY, {
    whiteShirt: { x: -0.137, z: -0.02 },
    checkShirt: { x: 0.318, z: -0.02 },
  });
  const landedN = (f >= 152 ? 1 : 0) + (f >= 176 ? 1 : 0);
  const bag: Prop = { id: 'bag', item: 'bag', pos: [LAY[0] - 0.72, LAY[1], LAY[2] + 0.0], rot: [0, 0.12, 0], s: 0.95, state: { open: 1, fill: 0.55 + 0.15 * landedN } };
  const cam = flatLay(f, FRAMES, LAY, { w: 1.25, from: 144, kick: d.kick, to: 214 });
  // the table stands away from the set's lamps: a warm reading lamp over it, and less of the violet fill
  return {
    set: 'lecture', state: { t }, cam, props: [bag, ...d.props], fx: d.fx,
    pal: { hemiTop: '#C9B8E8', hemiBot: '#6A4038' }, extra: [{ id: 'reading', pos: [LAY[0] - 0.55, LAY[1] + 1.1, LAY[2] - 0.35], col: '#FFE3B4', i: 4.2 }],
  };
}

const mod: SegmentMod = { id: 's07', frame };
export default mod;
