// The girl, five years old: a big round head with two bouncy pigtails, a sunny yellow dress, white tights, red shoes. Her card is
// shown at 0.62, so her ink is heavier and her head group is a little larger than the grown-ups'.
import type { PersonSpec, Pose, V2 } from '../types';
import { G, INK, LINE, SHADE, SKIN, SKIN_SHADE, curve, ellipse, line, paint, path, ring, rounded, tubeOf } from './body';
import { OUT, drawFace, faceShade, stroke, type FaceStyle } from './face';
import { clamp, lerp, limb, melt, roundEyes, sideShoe } from './family_kit';
import { HIP_Y, elbowOf, hipJoint, kneeOf, torsoPoint } from './pose';
import type { Side, Wear } from './wear';

const DRESS = '#FFC933', DRESS_D = '#D98E12', WHITE = '#FFF9EF', TIGHTS = '#F6F3F8', RED = '#E0402F', RED_D = '#A8261C';
const HAIR = '#A8693A', HAIR_D = '#76431F', HAIR_L = '#DA9A5C';
const INKW = LINE * 1.2;
const HEAD_K = 1.12;

// ---------------------------------------------------------------- dress
function dressShape(): Path2D {
  return path(p => {
    p.moveTo(-26, 100);
    p.bezierCurveTo(-40, 96, -45, 84, -43, 68);
    p.bezierCurveTo(-42, 56, -38, 48, -38, 40);
    p.bezierCurveTo(-46, 16, -60, -12, -70, -34);
    p.quadraticCurveTo(-58, -46, -42, -39);
    p.quadraticCurveTo(-28, -50, -14, -41);
    p.quadraticCurveTo(0, -51, 14, -41);
    p.quadraticCurveTo(28, -50, 42, -39);
    p.quadraticCurveTo(58, -46, 70, -34);
    p.bezierCurveTo(60, -12, 46, 16, 38, 40);
    p.bezierCurveTo(38, 48, 42, 56, 43, 68);
    p.bezierCurveTo(45, 84, 40, 96, 26, 100);
    p.closePath();
  });
}
const torsoMatrix = (p: Pose) => new DOMMatrix().translate(p.hip[0], HIP_Y + p.hip[1]).rotate((-p.lean * 180) / Math.PI).scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
const torsoPath = (p: Pose) => { const q = new Path2D(); q.addPath(dressShape(), torsoMatrix(p)); return q; };

function drawTorso(g: G, s: PersonSpec) {
  const p = s.pose, sh = s.shade!, dx = p.turn * 11, back = s.view === 'back';
  g.save();
  g.translate(p.hip[0], HIP_Y + p.hip[1]); g.rotate(-p.lean); g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  paint(g, dressShape(), DRESS, sh, () => {
    // the folds of the skirt and its hem band
    for (const [x, x2] of [[-22, -40], [2, 4], [26, 44]]) curve(g, [x * 0.8 + dx * 0.4, 30], [(x + x2) / 2 - 3, 0], [x2, -42], 3, DRESS_D);
    curve(g, [-70, -26], [0, -44], [70, -26], 3.4, WHITE);
    curve(g, [-70, -18], [0, -36], [70, -18], 2, DRESS_D, [4, 4]);
  }, INKW, 14);
  // the waist seam and the one pocket
  curve(g, [-37, 42], [dx, 34], [37, 42], 4, DRESS_D);
  if (!back) {
    const px = dx + 19;
    const pocket = rounded([[px - 15, 26], [px + 15, 26], [px + 13, 2], [px, -4], [px - 13, 2]], 6);
    paint(g, pocket, DRESS, sh, undefined, 3.4);
    line(g, [[px - 13, 20], [px + 13, 20]], 2.4, DRESS_D, [3.5, 3]);
    // a little flower on it
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; g.fillStyle = WHITE; g.fill(ellipse(px + Math.cos(a) * 4.6, 10 + Math.sin(a) * 4.6, 3.6, 3.6)); }
    g.fillStyle = RED; g.fill(ellipse(px, 10, 2.8, 2.8));
    for (const y of [66, 53]) paint(g, ellipse(dx, y, 3.4, 3.4), WHITE, 0, undefined, 2.4);
    // round white collar
    for (const k of [-1, 1]) {
      const c = path(q => { q.moveTo(dx, 93); q.bezierCurveTo(dx + k * 6, 78, dx + k * 30, 66, dx * 0.6 + k * 37, 90); q.quadraticCurveTo(dx * 0.5 + k * 36, 101, k * 27, 103); q.closePath(); });
      paint(g, c, WHITE, k === sh ? sh : 0, undefined, 4.4, 6);
    }
  } else {
    paint(g, rounded([[-28, 104], [28, 104], [34, 90], [-34, 90]], 6), WHITE, 0, undefined, 4.4);
    line(g, [[0, 90], [0, 42]], 2.4, DRESS_D);
  }
  g.restore();
}

// ---------------------------------------------------------------- arms and legs
function drawSleeve(g: G, s: PersonSpec, side: Side, geo: Parameters<Wear['sleeve']>[3], root: boolean) {
  const sh = s.shade!, k = side === 'L' ? -1 : 1, p = s.pose;
  // a child's shoulders are narrow; reaching to the right, the near shoulder also comes round toward the middle
  const at = geo.tube.pts[0], reach = side === 'L' ? clamp((p.armL.hand[0] - at[0] - 60) / 60) : 0;
  const t = { ...tubeOf([at[0] - k * 8 + reach * 22, at[1] - reach * 4], elbowOf(p, side), geo.wrist, 23, 18.5) };
  limb(g, t, SKIN, sh, 5.6, SKIN_SHADE);
  if (root) melt(g, torsoPath(s.pose), { ...geo, tube: t }, DRESS, 22, 14);
  // the puffed sleeve: a soft ball along the upper arm with a white band
  const a = t.pts[0], b = t.pts[5], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  g.save(); g.translate(a[0], a[1] - 1); g.rotate(ang);
  const puff = path(p => { p.moveTo(-9, 8); p.bezierCurveTo(-4, 26, 24, 26, 27, 12); p.lineTo(27, -12); p.bezierCurveTo(24, -26, -4, -26, -9, -8); p.closePath(); });
  paint(g, puff, DRESS, 0, () => {
    for (const y of [-9, 0, 9]) curve(g, [26, y], [20, y * 1.15], [13, y * 1.2], 2.2, DRESS_D);
    g.fillStyle = SHADE; const up = -Math.sin(ang) * sh - Math.cos(ang) * 0.6 > 0; g.fillRect(-12, up ? 8 : -30, 42, 22);
  }, 5.6);
  paint(g, rounded([[23, -14], [31, -13], [31, 13], [23, 14]], 3.5), WHITE, 0, undefined, 4);
  g.restore();
}
function drawLeg(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, leg = side === 'L' ? p.legL : p.legR, knee = kneeOf(p, side), sh = s.shade!;
  const hip = hipJoint(p, side), ankle = leg.foot;
  const t = tubeOf([hip[0] * 0.85 + p.hip[0] * 0.15, hip[1]], knee, ankle, 27, 20);
  limb(g, t, TIGHTS, sh, INKW - 1);
  ring(g, t, 0.55, 2, 'rgba(90,70,110,0.45)', 0.5);
}
function drawFoot(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, leg = side === 'L' ? p.legL : p.legR, [x, y] = leg.foot, rot = leg.rot ?? 0, sh = s.shade!, k = side === 'L' ? -1 : 1;
  // turned well to the right and stepping: both shoes point where she goes
  if (p.turn > 0.6 && Math.abs(p.legR.foot[0] - p.legL.foot[0]) > 70) {
    sideShoe(g, x, y, rot, RED, RED_D, 0.95, sh, 6);
    g.save(); g.translate(x, y); g.rotate(rot);
    curve(g, [-12, 3], [0, 10], [10, 4], 6.4, INK); curve(g, [-12, 3], [0, 10], [10, 4], 3.2, RED);
    g.restore();
    return;
  }
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, 1);
  const out = p.turn * k > 0 ? 3 : 0;
  paint(g, rounded([[-15, -5], [20 + out, -5], [21 + out, -12], [-14, -12]], 4), RED_D, 0, undefined, 4.6);
  paint(g, rounded([[-14, -7], [-12, 7], [6, 8], [21 + out, -1], [20 + out, -8]], 8), RED, sh * k, undefined, 5.4);
  g.fillStyle = TIGHTS; g.fill(ellipse(-1, 7, 9.5, 4.6));
  curve(g, [-13, 2], [0, 14], [11, 3], 7, INK); curve(g, [-12.5, 2], [0, 13.5], [10.5, 3], 3.6, RED);
  paint(g, ellipse(10, 4, 2.8, 2.8), '#FFD98A', 0, undefined, 2);
  stroke(g, 'rgba(255,255,255,0.65)', 2.6, () => { g.moveTo(9, -3); g.quadraticCurveTo(14, -2, 17 + out, -5); });
  g.restore();
}

// ---------------------------------------------------------------- head
function headPath(turn: number, puff: number): Path2D {
  const t = turn * 5, c = puff * 11;
  return path(p => {
    p.moveTo(0, -70);
    p.bezierCurveTo(46, -70, 75, -42, 75 + t * 0.3, -4);
    p.bezierCurveTo(75 + t, 18, 77 + t + c, 26, 76 + t + c, 40);
    p.bezierCurveTo(74 + t + c, 64, 40 + t * 1.5, 79, t * 2, 79);
    p.bezierCurveTo(-40 + t * 1.5, 79, -74 + t - c, 64, -76 + t - c, 40);
    p.bezierCurveTo(-77 + t - c, 26, -75 + t, 18, -75 + t * 0.3, -4);
    p.bezierCurveTo(-75, -42, -46, -70, 0, -70);
    p.closePath();
  });
}
interface Dyn { turn: number; wind: number; ph: number; tilt: number; dx: number }
const dyn = (s: PersonSpec): Dyn => {
  const turn = clamp(s.pose.turn, -1, 1);
  return { turn, wind: clamp(s.hair?.wind ?? 0, -1, 1), ph: s.hair?.ph ?? 0, tilt: s.pose.tilt, dx: -turn * 7 };
};
/** one pigtail: its bunch hangs from the tie at the side of the head; gravity keeps it upright whatever the head does */
function pigtail(g: G, d: Dyn, k: -1 | 1) {
  // turned to the right the far (right) one hides a little behind the head
  const far = Math.max(0, d.turn * k), near = Math.max(0, -d.turn * k);
  const x = k * (74 - far * 13 + near * 3) + d.dx * 0.8, y = -36;
  const up = clamp(-d.tilt / 0.3);                   // she looks up: the bunches drop behind her
  const sway = Math.sin(d.ph + (k > 0 ? 1.7 : 0)) * (0.1 + 0.16 * Math.abs(d.wind));
  // angle from straight down, + = toward the viewer's right
  const a = k * lerp(0.62, 0.2, up) + d.wind * 0.55 + sway - d.tilt * 0.9;
  g.save(); g.translate(x, y + up * 14); g.rotate(-a);
  const sc = 1 - far * 0.12;
  g.scale(sc, sc);
  const bunch = path(p => {
    p.moveTo(-9, 2);
    p.bezierCurveTo(-32, 14, -36, 48, -20, 68);
    p.quadraticCurveTo(-12, 80, 2 + k * 8, 86);
    p.quadraticCurveTo(k * 2, 72, 10, 70);
    p.quadraticCurveTo(16, 76, 22 + k * 4, 74);
    p.bezierCurveTo(36, 56, 32, 16, 9, 2);
    p.closePath();
  });
  g.strokeStyle = INK; g.lineWidth = 13; g.stroke(bunch); g.fillStyle = HAIR; g.fill(bunch);
  g.save(); g.clip(bunch);
  curve(g, [-2, 8], [-24, 34], [-8, 68], 4.5, HAIR_D);
  curve(g, [6, 8], [20, 38], [8, 66], 3.6, HAIR_D);
  curve(g, [2, 14], [-8, 34], [0, 56], 3.4, HAIR_L);
  curve(g, [12, 22], [24, 38], [20, 58], 2.6, HAIR_L);
  g.restore();
  g.restore();
}
function bobble(g: G, d: Dyn, k: -1 | 1) {
  const far = Math.max(0, d.turn * k), near = Math.max(0, -d.turn * k);
  const x = k * (74 - far * 13 + near * 3) + d.dx * 0.8, y = -36 + clamp(-d.tilt / 0.3) * 14, r = 14 * (1 - far * 0.1);
  paint(g, ellipse(x, y, r, r), RED, 0, undefined, 5.4);
  g.fillStyle = 'rgba(120,10,20,0.3)'; g.beginPath(); g.arc(x, y, r, 0.1, Math.PI * 0.9); g.fill();
  g.fillStyle = '#FFD0C4'; g.fill(ellipse(x - 4.5, y - 5, 4.2, 3.2, -0.5));
}
function hairBack(g: G, d: Dyn) {
  const mass = path(p => {
    p.moveTo(-66 + d.dx, 40);
    p.bezierCurveTo(-98 + d.dx, 20, -94 + d.dx, -86, d.dx, -90);
    p.bezierCurveTo(94 + d.dx, -86, 98 + d.dx, 20, 66 + d.dx, 40);
    p.quadraticCurveTo(0, 62, -66 + d.dx, 40);
    p.closePath();
  });
  pigtail(g, d, -1); pigtail(g, d, 1);
  paint(g, mass, HAIR, 0, undefined, 6);
}
/** the straight fringe and the side locks */
function hairFront(g: G, d: Dyn) {
  const t = d.turn * 8, dx = d.dx * 0.6;
  const cap = path(p => {
    p.moveTo(-77 + dx, 26);
    p.quadraticCurveTo(-86 + dx, 20, -83 + dx, -2);
    p.bezierCurveTo(-90 + dx, -58, -54 + dx, -90, dx, -90);
    p.bezierCurveTo(54 + dx, -90, 90 + dx, -58, 82 + dx, -2);
    p.quadraticCurveTo(83 + dx, 14, 74 + dx, 24);
    p.bezierCurveTo(62, 8, 68, -12, 60 + t * 0.5, -30);
    // the fringe, a little ragged
    p.quadraticCurveTo(46 + t, -35, 38 + t, -33);
    p.quadraticCurveTo(32 + t, -30, 26 + t, -36);
    p.quadraticCurveTo(14 + t, -31, 2 + t, -34);
    p.quadraticCurveTo(-6 + t, -30, -12 + t, -37);
    p.quadraticCurveTo(-28 + t, -31, -38 + t, -34);
    p.quadraticCurveTo(-46 + t, -29, -58 + t * 0.5, -32);
    p.bezierCurveTo(-68, -16, -58 + dx, 8 + Math.max(0, d.turn) * 6, -77 + dx, 26);
    p.closePath();
  });
  g.strokeStyle = INK; g.lineWidth = 9; g.stroke(cap); g.fillStyle = HAIR; g.fill(cap);
  g.save(); g.clip(cap);
  for (const x of [-42, -16, 8, 32, 52]) curve(g, [x * 0.45 + dx, -84], [x * 0.95 + t * 0.5, -64], [x + t, -36], 2.6, HAIR_D);
  curve(g, [-60 + dx, -46], [-48 + dx, -74], [-18 + dx, -80], 6, HAIR_L);
  curve(g, [-6 + dx, -82], [8 + dx, -84], [22 + dx, -80], 5, HAIR_L);
  g.restore();
  // one stray curl on top
  stroke(g, INK, 3.4, () => { g.moveTo(dx + 4, -90); g.bezierCurveTo(dx + 6, -106, dx + 24, -108, dx + 22, -98); });
}
function style(s: PersonSpec, d: Dyn): FaceStyle {
  const puff = s.face.name === 'angry' ? 1 : s.face.name === 'effort' ? 0.6 : 0;
  return {
    path: t => headPath(t, puff), brow: '#8A5030', browW: 0.6, eye: 1.22, eyeY: 5, eyeX: 1, cheek: 0.34 + puff * 0.35, noEars: true,
    beard: (g, face) => {
      if (face === 'calm' || face === 'smile' || face === 'grin' || face === 'hopeful') roundEyes(g, s, [33, 4], 9.6, 11.6);
      else if (face === 'focus' || face === 'think') roundEyes(g, s, [33, 4], 9.6, 11.6, 0.22);
    },
    front: g => hairFront(g, d),
  };
}
function drawHead(g: G, s: PersonSpec) {
  const d = dyn(s);
  g.save();
  g.translate(0, -6); g.scale(HEAD_K, HEAD_K);
  // the chin line, heavier than the grown-ups'
  const puff = s.face.name === 'angry' ? 1 : s.face.name === 'effort' ? 0.6 : 0;
  g.strokeStyle = INK; g.lineWidth = OUT * 2.4; g.stroke(headPath(d.turn, puff));
  // head tipped back: the eyes go up with it
  const up = clamp(-s.pose.tilt / 0.25), look = s.face.look ?? [0, 0];
  const t: PersonSpec = up > 0 ? { ...s, face: { ...s.face, look: [look[0] + 0.45 * up, look[1] + 0.8 * up] } } : s;
  drawFace(g, t, style(t, d));
  bobble(g, d, -1); bobble(g, d, 1);
  g.restore();
}
function drawHeadBack(g: G, s: PersonSpec) {
  g.save(); g.translate(0, -6); g.scale(HEAD_K, HEAD_K);
  hairBack(g, dyn(s));
  g.restore();
}
function drawHeadFromBehind(g: G, s: PersonSpec) {
  const d = dyn(s);
  g.save(); g.translate(0, -6); g.scale(HEAD_K, HEAD_K);
  d.dx = 0; d.turn = 0;
  pigtail(g, d, -1); pigtail(g, d, 1);
  const face = headPath(0, 0);
  paint(g, face, SKIN, 0, undefined, 8.4);
  faceShade(g, face, s.shade ?? 1);
  const cap = path(p => { p.moveTo(-78, 46); p.bezierCurveTo(-96, -50, -56, -90, 0, -90); p.bezierCurveTo(56, -90, 96, -50, 78, 46); p.quadraticCurveTo(0, 94, -78, 46); p.closePath(); });
  paint(g, cap, HAIR, s.shade!, () => {
    line(g, [[0, -88], [0, 66]], 4, '#F3CDB4');
    for (const k of [-1, 1]) { curve(g, [k * 4, -60], [k * 40, -54], [k * 70, -34], 3, HAIR_D); curve(g, [k * 4, -10], [k * 36, -6], [k * 70, -30], 3, HAIR_D); curve(g, [k * 6, 34], [k * 46, 16], [k * 72, -26], 3, HAIR_D); }
  }, 6);
  bobble(g, d, -1); bobble(g, d, 1);
  g.restore();
}

export const GIRL: Wear = {
  headBack: drawHeadBack, head: drawHead, headBehind: drawHeadFromBehind,
  pelvis: (g, s) => {
    const x = s.pose.hip[0], y = HIP_Y + s.pose.hip[1];
    paint(g, rounded([[x - 30, y + 12], [x + 30, y + 12], [x + 28, y - 12], [x - 28, y - 12]], 10), TIGHTS, 0, undefined, INKW - 1);
  },
  leg: drawLeg, foot: drawFoot, torso: drawTorso, sleeve: drawSleeve,
  neck: (g, s) => {
    // a small neck shadow where the chin sits on the collar
    const q: V2 = torsoPoint(s.pose, s.pose.turn * 10, 94);
    g.fillStyle = 'rgba(120,60,90,0.16)'; g.fill(ellipse(q[0], q[1], 26, 7, -s.pose.lean));
  },
};
