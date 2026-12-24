// The speaker: a young woman with a dark bob blown by the wind, a long red scarf whose end flies, a mustard coat, dark trousers, boots.
import type { PersonSpec, Pose } from '../types';
import { G, INK, LINE, along, cuff, curve, ellipse, line, paint, path, ring, rounded, tubeOf, hand } from './body';
import { armGeom } from './outfits';
import { drawFace, faceShade, stroke, type FaceStyle } from './face';
import { clamp, lerp, limb, melt } from './family_kit';
import { HIP_Y, hipJoint, kneeOf, torsoPoint } from './pose';
import type { Side, Wear } from './wear';

const COAT = '#E3A72F', COAT_D = '#B47A14', TROUSERS = '#33344E', BOOT = '#4A2F33', SCARF = '#D8342C', SCARF_D = '#9C1F1D', SCARF_L = '#F26A55';
const HAIR = '#261A22', HAIR_L = '#6A4A5E';

const wind = (s: PersonSpec) => clamp(s.hair?.wind ?? 0.6, -1, 1);
const phase = (s: PersonSpec) => s.hair?.ph ?? 0;

// ---------------------------------------------------------------- coat
function coatShape(): Path2D {
  return path(p => {
    p.moveTo(-28, 104);
    p.bezierCurveTo(-46, 100, -51, 88, -49, 72);
    p.bezierCurveTo(-47, 56, -41, 46, -41, 36);
    p.bezierCurveTo(-46, 10, -56, -18, -60, -40);
    p.quadraticCurveTo(0, -52, 60, -40);
    p.bezierCurveTo(56, -18, 46, 10, 41, 36);
    p.bezierCurveTo(41, 46, 47, 56, 49, 72);
    p.bezierCurveTo(51, 88, 46, 100, 28, 104);
    p.closePath();
  });
}
const torsoPath = (p: Pose) => {
  const q = new Path2D();
  q.addPath(coatShape(), new DOMMatrix().translate(p.hip[0], HIP_Y + p.hip[1]).rotate((-p.lean * 180) / Math.PI).scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq));
  return q;
};
function drawTorso(g: G, s: PersonSpec) {
  const p = s.pose, sh = s.shade!, dx = p.turn * 11, back = s.view === 'back';
  g.save();
  g.translate(p.hip[0], HIP_Y + p.hip[1]); g.rotate(-p.lean); g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  paint(g, coatShape(), COAT, sh, () => {
    for (const [a, c, b] of [[[-44, 60], [-32, 52], [-24, 56]], [[44, 58], [32, 50], [24, 54]], [[-30, 8], [-36, -18], [-42, -42]], [[32, 8], [38, -18], [44, -42]]] as [number, number][][])
      curve(g, a as [number, number], c as [number, number], b as [number, number], 2.8, COAT_D);
    curve(g, [-60, -32], [0, -44], [60, -32], 2, COAT_D, [4, 3]);
    if (back) { line(g, [[0, 36], [0, -48]], 3, COAT_D); }
  }, LINE, 14);
  if (!back) {
    // overlap of the fronts, buttons, belt and pockets
    curve(g, [dx + 6, 62], [dx + 12, 20], [dx + 8, -46], 3.4, INK);
    curve(g, [-40, 38], [dx, 30], [40, 38], 11, INK); curve(g, [-39, 38], [dx, 30], [39, 38], 6, '#8E5A10');
    paint(g, rounded([[dx - 4, 41], [dx + 14, 41], [dx + 14, 27], [dx - 4, 27]], 3), '#F4D58A', 0, undefined, 2.6);
    for (const y of [62, 49, 15, -2]) paint(g, ellipse(dx - 6, y, 3.8, 3.8), '#5A3612', 0, undefined, 2.2);
    for (const k of [-1, 1]) curve(g, [k * 22 + dx * 0.4, 20], [k * 32, 12], [k * 42, 2], 3, INK);
    for (const k of [-1, 1]) paint(g, rounded([[dx + k * 2, 70], [k * 25, 106], [k * 46, 90], [dx + k * 27, 66], [dx + k * 18, 72]], 3), COAT, k === sh ? sh : 0, undefined, 4.4, 6);
  }
  g.restore();
}

// ---------------------------------------------------------------- the scarf
/** the free end: from the knot it flies to the side the wind blows to, waving; periodic in ph */
function scarfTail(g: G, s: PersonSpec) {
  const w = wind(s), ph = phase(s), m = Math.abs(w), dir = w < 0 ? -1 : 1;
  const start = torsoPoint(s.pose, dir * 16 * Math.min(1, m * 4), 94);
  const pts: [number, number][] = [start], wid: number[] = [24];
  let [x, y] = start;
  const N = 14, len = 104 + 46 * Math.min(1, m * 2);      // hanging, it stays behind the coat
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    // angle below the horizontal at rest is -90 degrees; the wind lifts it toward level
    const lift = Math.min(1, m * 1.5) * Math.min(1, 0.25 + t * 1.6);
    const wave = Math.sin(ph - t * 6.6) * (0.16 + 0.5 * m) * t;
    const a = -Math.PI / 2 + lift * 1.5 + wave;
    x += dir * Math.cos(a) * len / N; y += Math.sin(a) * len / N;
    pts.push([x, y]); wid.push(24 + 14 * t * (0.75 + 0.25 * Math.cos(ph - t * 5)));
  }
  const L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / n, ny = (b[0] - a[0]) / n;
    L.push([pts[i][0] + nx * wid[i] / 2, pts[i][1] + ny * wid[i] / 2]); R.push([pts[i][0] - nx * wid[i] / 2, pts[i][1] - ny * wid[i] / 2]);
  }
  const shape = path(p => { p.moveTo(L[0][0], L[0][1]); for (const q of L) p.lineTo(q[0], q[1]); for (const q of [...R].reverse()) p.lineTo(q[0], q[1]); p.closePath(); });
  // the fringe
  const e = pts[N], f = pts[N - 1], n = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, ux = (e[0] - f[0]) / n, uy = (e[1] - f[1]) / n;
  for (let i = 0; i <= 5; i++) {
    const u = i / 5, qx = lerp(L[N][0], R[N][0], u), qy = lerp(L[N][1], R[N][1], u);
    line(g, [[qx, qy], [qx + ux * 13, qy + uy * 13]], 7, INK); line(g, [[qx, qy], [qx + ux * 12, qy + uy * 12]], 3, SCARF_L);
  }
  paint(g, shape, SCARF, 0, () => {
    line(g, pts.map((q, i) => [lerp(q[0], R[i][0], 0.45), lerp(q[1], R[i][1], 0.45)] as [number, number]), 9, 'rgba(110,8,30,0.35)');
    line(g, pts.map((q, i) => [lerp(q[0], L[i][0], 0.4), lerp(q[1], L[i][1], 0.4)] as [number, number]), 3, SCARF_L);
    for (const i of [N - 3, N - 2]) line(g, [L[i], R[i]], 3.4, '#FFE6C2');
  }, 5.6);
}
function scarfWrap(g: G, s: PersonSpec) {
  const sh = s.shade!, w = wind(s);
  g.save();
  const p = s.pose;
  g.translate(p.hip[0], HIP_Y + p.hip[1]); g.rotate(-p.lean); g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  // the short end down the chest
  if (s.view !== 'back') {
    const sway = Math.sin(phase(s) + 1) * 3 * Math.abs(w) + w * 6;
    const end = path(q => { q.moveTo(-30, 84); q.quadraticCurveTo(-32, 62, -34 + sway, 34); q.lineTo(-9 + sway, 32); q.quadraticCurveTo(-8, 62, -6, 82); q.closePath(); });
    for (let i = 0; i < 5; i++) line(g, [[-32 + i * 5.2 + sway, 34], [-32 + i * 5.2 + sway * 1.3, 24]], 3, SCARF_D);
    paint(g, end, SCARF, sh, () => { line(g, [[-40, 42], [0, 40]], 3.4, '#FFE6C2'); curve(g, [-20, 82], [-24, 60], [-22 + sway, 34], 2.6, SCARF_D); }, 5);
  }
  const band = path(q => { q.moveTo(-40, 104); q.bezierCurveTo(-30, 64, 30, 64, 40, 104); q.bezierCurveTo(30, 112, 14, 108, 0, 106); q.bezierCurveTo(-14, 108, -30, 112, -40, 104); q.closePath(); });
  paint(g, band, SCARF, sh, () => { curve(g, [-38, 100], [0, 70], [38, 100], 2.8, SCARF_D); curve(g, [-32, 108], [0, 86], [34, 106], 2.4, SCARF_L); }, 5.4);
  g.restore();
}

// ---------------------------------------------------------------- arms and legs
function drawSleeve(g: G, s: PersonSpec, _side: Side, geo: Parameters<Wear['sleeve']>[3], root: boolean) {
  const sh = s.shade!, t = { ...geo.tube, w0: 29, w1: 24 };
  limb(g, t, COAT, sh);
  if (root) melt(g, torsoPath(s.pose), { ...geo, tube: t }, COAT);
  ring(g, t, 0.55, 2.2, COAT_D, 0.75);
  const end = along(t, 1);
  cuff(g, end.p, end.a, 25, 12, '#C98C1C', sh, 'rgba(60,30,0,0.3)');
}
function drawLeg(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, leg = side === 'L' ? p.legL : p.legR;
  const t = tubeOf(hipJoint(p, side), kneeOf(p, side), leg.foot, 30, 23);
  limb(g, t, TROUSERS, s.shade!, 5.6);
  ring(g, t, 0.52, 2, 'rgba(8,6,20,0.6)', 0.5);
}
function drawFoot(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, leg = side === 'L' ? p.legL : p.legR, [x, y] = leg.foot, sh = s.shade!, k = side === 'L' ? -1 : 1;
  g.save(); g.translate(x, y); g.rotate(leg.rot ?? 0); g.scale(k, 1);
  paint(g, rounded([[-13, -4], [-13, 24], [13, 24], [14, 0]], 5), BOOT, sh * k, undefined, 4.8);
  paint(g, rounded([[-16, -4], [23, -5], [24, -12], [-15, -12]], 4), '#241519', 0, undefined, 3.8);
  paint(g, rounded([[-15, -8], [-13, 5], [2, 8], [24, -3], [22, -8]], 8), BOOT, sh * k, undefined, 3.6);
  paint(g, rounded([[-15, 27], [15, 27], [15, 21], [-15, 21]], 3), '#6E464A', 0, undefined, 3.4);
  stroke(g, 'rgba(255,255,255,0.3)', 2.4, () => { g.moveTo(8, -2); g.quadraticCurveTo(15, -2, 19, -5); });
  g.restore();
}

// ---------------------------------------------------------------- head
function headPath(turn: number): Path2D {
  const t = turn * 5;
  return path(p => {
    p.moveTo(0, -68);
    p.bezierCurveTo(44, -68, 70, -44, 71 + t * 0.3, -8);
    p.bezierCurveTo(72 + t, 22, 72 + t, 42, 56 + t, 61);
    p.bezierCurveTo(40 + t * 1.6, 76, 18 + t * 2, 79, t * 2, 79);
    p.bezierCurveTo(-18 + t * 2, 79, -40 + t * 1.6, 76, -56 + t, 61);
    p.bezierCurveTo(-72 + t, 42, -72 + t, 22, -71 + t * 0.3, -8);
    p.bezierCurveTo(-70, -44, -44, -68, 0, -68);
    p.closePath();
  });
}
/** the ends of the bob: blown to the side, fluttering */
function hairBack(g: G, s: PersonSpec) {
  const w = wind(s), ph = phase(s), turn = clamp(s.pose.turn, -1, 1), dx = -turn * 6;
  const at = (x: number, y: number, i: number): [number, number] => {
    const free = clamp((y + 30) / 90);
    return [x + dx + (w * 30 + Math.sin(ph + i * 1.6) * 6 * Math.abs(w)) * free, y - (Math.abs(w) * 12 + Math.sin(ph + i * 2.3) * 4 * Math.abs(w)) * free];
  };
  const m = path(p => {
    p.moveTo(dx, -92);
    p.bezierCurveTo(dx + 62, -94, dx + 98, -52, dx + 92, -6);
    let q = at(96, 30, 0), r = at(90, 62, 1); p.quadraticCurveTo(q[0], q[1], r[0], r[1]);
    q = at(72, 58, 2); r = at(70, 74, 3); p.quadraticCurveTo(q[0], q[1], r[0], r[1]);
    q = at(48, 66, 4); r = at(34, 56, 5); p.quadraticCurveTo(q[0], q[1], r[0], r[1]);
    p.lineTo(dx - 34, 56);
    q = at(-48, 66, 6); r = at(-70, 74, 7); p.quadraticCurveTo(q[0], q[1], r[0], r[1]);
    q = at(-72, 58, 8); r = at(-90, 62, 9); p.quadraticCurveTo(q[0], q[1], r[0], r[1]);
    q = at(-96, 30, 10); p.quadraticCurveTo(q[0], q[1], dx - 92, -6);
    p.bezierCurveTo(dx - 98, -52, dx - 62, -94, dx, -92);
    p.closePath();
  });
  paint(g, m, HAIR, 0, () => {
    for (const [x, i] of [[-80, 8], [-58, 6], [60, 3], [82, 1]]) {
      const a = at(x, 50, i);
      curve(g, [x * 0.8 + dx, -20], [x * 1.06 + dx, 14], a, 3, HAIR_L);
    }
  }, 6);
}
function hairFront(g: G, s: PersonSpec) {
  const w = wind(s), ph = phase(s), turn = clamp(s.pose.turn, -1, 1), dx = -turn * 6, t = turn * 7;
  const fl = Math.sin(ph) * 5 * Math.abs(w), b = w * 14 + fl;
  const cap = path(p => {
    p.moveTo(-78 + dx + b * 0.5, 40);
    p.bezierCurveTo(-90 + dx, 16, -92 + dx, -52, -52 + dx, -78);
    p.bezierCurveTo(-24 + dx, -96, 40 + dx, -94, 66 + dx, -70);
    p.bezierCurveTo(90 + dx, -46, 88 + dx, 6, 76 + dx + b, 40);
    p.quadraticCurveTo(66 + dx + b * 0.5, 20, 64, 2);
    p.bezierCurveTo(64, -18, 58, -30, 48 + t, -36);
    // the side-swept fringe, from a parting on the right
    p.bezierCurveTo(30 + t, -34, 8 + t, -30, -20 + t, -28);
    p.quadraticCurveTo(-4 + t, -40, 8 + t, -42);
    p.bezierCurveTo(-22 + t, -40, -48 + t, -30, -60 + t * 0.5, -10);
    p.bezierCurveTo(-68 + dx, 8, -64 + dx + b * 0.4, 28, -78 + dx + b * 0.5, 40);
    p.closePath();
  });
  g.strokeStyle = INK; g.lineWidth = 9; g.stroke(cap); g.fillStyle = HAIR; g.fill(cap);
  g.save(); g.clip(cap);
  curve(g, [34 + dx, -72], [-20 + dx, -70], [-52 + t, -36], 3.4, HAIR_L);
  curve(g, [40 + dx, -62], [4 + dx, -46], [-16 + t, -34], 2.8, HAIR_L);
  curve(g, [40 + dx, -74], [66 + dx, -52], [70 + dx, -18], 3, HAIR_L);
  curve(g, [-56 + dx, -64], [-82 + dx, -34], [-76 + dx + b * 0.5, 18], 3, HAIR_L);
  g.restore();
  // loose locks in the wind
  const d = w < 0 ? -1 : 1, m = Math.abs(w);
  stroke(g, INK, 3.2, () => {
    g.moveTo(d * 60 + dx, -68); g.bezierCurveTo(d * 92, -84 - fl, d * (92 + 26 * m), -56 + fl, d * (90 + 40 * m), -66 + fl * 1.6);
    g.moveTo(d * 74 + dx, 8); g.bezierCurveTo(d * 92, 12 + fl, d * (96 + 20 * m), 32 - fl, d * (92 + 38 * m), 20 - fl * 1.6);
  });
}
const style = (s: PersonSpec): FaceStyle => ({
  path: headPath, brow: HAIR, browW: 0.86, eye: 1.04, eyeY: 2, cheek: 0.1, noEars: true,
  skin: g => { for (const k of [-1, 1]) { curve(g, [k * 39, -4], [k * 43, -6], [k * 46, -10], 3, '#1A0E10'); curve(g, [k * 40, 1], [k * 44, 0], [k * 48, -2], 2.6, '#1A0E10'); } },
  front: g => hairFront(g, s),
});

export const SPEAKER: Wear = {
  headBack: (g, s) => { g.save(); g.translate(0, -4); hairBack(g, s); g.restore(); },
  head: (g, s) => { g.save(); g.translate(0, -4); drawFace(g, s, style(s)); g.restore(); },
  headBehind: (g, s) => {
    hairBack(g, s);
    const face = headPath(0);
    faceShade(g, face, s.shade ?? 1);
    const cap = path(p => { p.moveTo(-78, 46); p.bezierCurveTo(-98, -50, -56, -90, 0, -90); p.bezierCurveTo(56, -90, 98, -50, 78, 46); p.quadraticCurveTo(0, 74, -78, 46); p.closePath(); });
    paint(g, cap, HAIR, s.shade!, () => { for (const x of [-40, 0, 40]) curve(g, [x * 0.3, -82], [x * 1.3, -30], [x, 52], 3, HAIR_L); }, 6);
  },
  behind: scarfTail,
  pelvis: (g, s) => {
    const x = s.pose.hip[0], y = HIP_Y + s.pose.hip[1];
    paint(g, rounded([[x - 34, y + 12], [x + 34, y + 12], [x + 32, y - 14], [x - 32, y - 14]], 9), TROUSERS, 0, undefined, 6);
  },
  leg: drawLeg, foot: drawFoot, torso: drawTorso, sleeve: drawSleeve,
  neck: (g, s) => {
    scarfWrap(g, s);
    // a hand laid on the heart lies over the scarf
    for (const side of ['L', 'R'] as Side[]) {
      const a = side === 'L' ? s.pose.armL : s.pose.armR, geo = armGeom(s.pose, side);
      if (s.view !== 'back' && Math.abs(a.hand[0] - s.pose.hip[0]) < 30 && a.hand[1] > 110) hand(g, a.hand[0], a.hand[1], geo.dir + (a.rot ?? 0), a.shape ?? 'rest', side === 'L' ? -1 : 1, s.shade!);
    }
  },
  top: (g, s) => { if (s.view === 'back') { scarfWrap(g, s); } },
};