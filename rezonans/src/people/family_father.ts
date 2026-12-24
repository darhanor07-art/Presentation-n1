// The father: a big soft bear of a man. Blue knitted sweater with rolled sleeves, jeans, brown shoes, short dark hair, a broad beard.
// On the swing (spec.rope) he is seen from the side, facing right, and this painter also paints the near rope and puts his hands on it
// and on the set's far rope, just behind.
import type { FaceName, PersonSpec, Pose, V2 } from '../types';
import { G, INK, LINE, SHADE, SKIN, SKIN_SHADE, along, curve, ellipse, line, paint, path, ring, rounded, shadeOf, tubeInk, tubeFill, tubeShade, tubeOf } from './body';
import { drawFace, faceShade, stroke, type FaceStyle } from './face';
import { bigHand, clamp, lerp, limb, melt, roundEyes, sideShoe } from './family_kit';
import { armGeom, type ArmGeom } from './outfits';
import { FAR_DX } from './poses_family';
import { HIP_Y, elbowOf, hipJoint, kneeOf, shoulderAt } from './pose';
import type { Side, Wear } from './wear';

const SWEATER = '#2F6FB5', SWEATER_D = '#22568F', KNIT_L = '#4F8FD0', JEANS = '#4A5578', JEANS_FAR = '#353E5C', SHOE = '#8A5230', SOLE = '#4A2E22';
const HAIR = '#3A251C', HAIR_D = '#22150F', HAIR_L = '#6E4A34';
const HAND_K = 1.32;

/** 0 = seen from the front, 1 = in profile facing right (his thighs point there) */
const profile = (p: Pose) => clamp(((kneeOf(p, 'L')[0] + kneeOf(p, 'R')[0]) / 2 - p.hip[0] - 12) / 55);

// ---------------------------------------------------------------- torso
function torsoShape(a: number): Path2D {
  // [front view, profile] for every coordinate; in profile the back is straighter and the belly leads
  const x = (f: number, s: number) => lerp(f, s, a);
  return path(p => {
    p.moveTo(x(-36, -46), 110);
    p.bezierCurveTo(x(-66, -72), 106, x(-76, -80), 92, x(-74, -77), 72);
    p.bezierCurveTo(x(-72, -74), 52, x(-72, -70), 36, x(-75, -68), 22);
    p.bezierCurveTo(x(-78, -70), 8, x(-72, -66), -6, x(-64, -52), -13);
    p.quadraticCurveTo(x(0, 4), -19, x(64, 58), -13);
    p.bezierCurveTo(x(72, 80), -6, x(78, 93), 8, x(75, 91), 24);
    p.bezierCurveTo(x(72, 88), 42, x(72, 70), 56, x(74, 66), 74);
    p.bezierCurveTo(x(76, 64), 94, x(66, 52), 106, x(36, 32), 110);
    p.closePath();
  });
}
function torsoMatrix(p: Pose) {
  return new DOMMatrix().translate(p.hip[0], HIP_Y + p.hip[1]).rotate((-p.lean * 180) / Math.PI).scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
}
const torsoPath = (p: Pose) => { const q = new Path2D(); q.addPath(torsoShape(profile(p)), torsoMatrix(p)); return q; };

function drawTorso(g: G, s: PersonSpec) {
  const p = s.pose, a = profile(p), sh = s.shade!, back = s.view === 'back';
  g.save();
  g.translate(p.hip[0], HIP_Y + p.hip[1]); g.rotate(-p.lean); g.scale(1 + 0.1 * p.sq, 1 - 0.18 * p.sq);
  const body = torsoShape(a), dx = lerp(p.turn * 12, 22, a);
  paint(g, body, SWEATER, sh, () => {
    // knit: ribs and two cables down the front
    for (let x = -80; x <= 84; x += 11) curve(g, [x + dx * 0.2, -14], [x * 1.12 + dx * 0.5, 45], [x * 0.8 + dx * 0.3, 108], 1.3, 'rgba(14,30,70,0.18)');
    for (const k of back ? [] : [-1, 1]) {
      const cx = dx + k * lerp(34, 25, a);
      for (let y = 6; y < 84; y += 13) {
        curve(g, [cx - 5, y], [cx + 8, y + 6], [cx - 4, y + 13], 3.4, KNIT_L);
        curve(g, [cx + 5, y], [cx - 8, y + 6], [cx + 4, y + 13], 3.4, SWEATER_D);
      }
    }
    for (const [x0, y0, x1, y1] of [[-70, 62, -46, 54], [70, 58, 48, 50], [-68, 18, -46, 20], [66, 16, 46, 22]]) curve(g, [x0, y0], [(x0 + x1) / 2, y1 - 3], [x1, y1], 2.6, SWEATER_D);
  }, LINE, 17);
  // ribbed hem
  g.save(); g.clip(body);
  g.fillStyle = SWEATER_D; g.fillRect(-100, -40, 200, 40);
  for (let x = -90; x < 96; x += 6.4) line(g, [[x, -22], [x, -1]], 2.2, '#17406E');
  line(g, [[-100, 0], [100, 0]], 3, INK);
  g.restore();
  // collar
  if (!back) {
    const cx = lerp(p.turn * 9, 8, a);
    curve(g, [cx - 35, 111], [cx, 76], [cx + 35, 108], 17, INK);
    curve(g, [cx - 34, 111], [cx, 78], [cx + 34, 109], 10.5, SWEATER_D);
    curve(g, [cx - 32, 111], [cx, 79], [cx + 32, 109], 2, KNIT_L, [2.5, 4]);
  }
  g.restore();
}

// ---------------------------------------------------------------- arms
const sleeveGeo = (geo: ArmGeom) => ({ ...geo.tube, w0: 40, w1: 28 });
function drawArm(g: G, s: PersonSpec, side: Side, geo: ArmGeom, root: boolean, dim = false) {
  const sh = s.shade!, t = sleeveGeo(geo), col = dim ? '#26598F' : SWEATER;
  limb(g, t, dim ? '#E8D2C8' : SKIN, sh, 5.6, SKIN_SHADE);       // the bare forearm first
  const el = elbowOf(s.pose, side);
  // where along the tube the elbow is: the sleeve is rolled a little below it
  let u = 0.5, best = 1e9;
  for (let i = 0; i <= 30; i++) { const q = along(t, i / 30).p, d = Math.hypot(q[0] - el[0], q[1] - el[1]); if (d < best) { best = d; u = i / 30; } }
  const roll = clamp(u - 0.07, 0.34, 0.72);
  const top = { ...t, w0: 44, w1: 40 };
  tubeInk(g, top, 5.6, 0, roll); tubeFill(g, top, col, 0, roll); tubeShade(g, top, sh, SHADE, 0, roll - 0.04);
  if (root) melt(g, torsoPath(s.pose), { ...geo, tube: top }, col, 27, 15);
  // the rolled cuff
  const q = along(t, roll), w = q.w + 9;
  g.save(); g.translate(q.p[0], q.p[1]); g.rotate(q.a);
  paint(g, rounded([[-9, w / 2], [7, w / 2 - 1], [7, -w / 2 + 1], [-9, -w / 2]], 6), col, sh, () => {
    line(g, [[-1, -w / 2], [-1, w / 2]], 2, '#17406E');
    for (let y = -w / 2 + 5; y < w / 2 - 3; y += 6) line(g, [[-9, y], [-2, y]], 1.6, '#17406E');
  }, 4);
  g.restore();
  // a few hairs on the forearm
  for (const v of [0.8, 0.87]) { const h = along(t, v).p; curve(g, [h[0] - 3, h[1] + 3], [h[0], h[1] + 5], [h[0] + 3, h[1] + 2], 1.3, '#B08A72'); }
}

// ---------------------------------------------------------------- the ropes
function rope(g: G, x: number, y0: number, y1: number, col: string) {
  line(g, [[x, y0], [x, y1]], 8, INK);
  line(g, [[x, y0], [x, y1]], 5, col);
  for (let y = y0 + 4; y < y1 - 4; y += 7.5) line(g, [[x - 2.2, y - 1.6], [x + 2.2, y + 1.6]], 1.6, 'rgba(70,40,20,0.65)');
}
/** the hands go to the ropes (the far one is FAR_DX from the near one): the pose's hands are moved sideways onto spec.rope */
function onRopes(s: PersonSpec) {
  if (!s.rope) return;
  const p = s.pose, x = s.rope[0];
  const move = (side: Side, at: number) => {
    const a = side === 'L' ? p.armL : p.armR, el = elbowOf(p, side), d = at - a.hand[0];
    return { ...a, front: false, hand: [at, a.hand[1]] as V2, elbow: [el[0] + d * 0.4, el[1]] as V2 };
  };
  s.pose = { ...p, armL: move('L', x), armR: move('R', x + FAR_DX) };
}

// ---------------------------------------------------------------- head
function headPath(turn: number): Path2D {
  const t = turn * 5;
  return path(p => {
    p.moveTo(0, -70);
    p.bezierCurveTo(46, -70, 72, -46, 74 + t * 0.3, -10);
    p.bezierCurveTo(76 + t, 26, 80 + t, 46, 70 + t, 62);
    p.bezierCurveTo(56 + t, 80, 28 + t * 2, 84, t * 2, 84);
    p.bezierCurveTo(-28 + t * 2, 84, -56 + t, 80, -70 + t, 62);
    p.bezierCurveTo(-80 + t, 46, -76 + t, 26, -74 + t * 0.3, -10);
    p.bezierCurveTo(-72, -46, -46, -70, 0, -70);
    p.closePath();
  });
}
function beard(g: G, face: FaceName, turn: number) {
  // the features slide with the turned head: the beard still has to reach back to the far jaw
  const t = Math.max(0, turn), X = (x: number) => x * (x < 0 ? 1 + 0.34 * t : 1 - 0.07 * t);
  const outer = path(p => {
    p.moveTo(X(-74), -2);
    p.bezierCurveTo(X(-68), 14, X(-62), 28, X(-44), 31);
    p.bezierCurveTo(X(-30), 33, X(-16), 30, X(0), 33);
    p.bezierCurveTo(X(16), 30, X(30), 33, X(44), 31);
    p.bezierCurveTo(X(62), 28, X(68), 14, X(74), -2);
    p.bezierCurveTo(X(84), 22, X(85), 46, X(75), 61);
    p.quadraticCurveTo(X(76), 72, X(63), 73);
    p.quadraticCurveTo(X(59), 85, X(43), 83);
    p.quadraticCurveTo(X(34), 94, X(18), 90);
    p.quadraticCurveTo(X(5), 98, X(-8), 91);
    p.quadraticCurveTo(X(-24), 96, X(-36), 85);
    p.quadraticCurveTo(X(-54), 88, X(-60), 74);
    p.quadraticCurveTo(X(-76), 72, X(-74), 60);
    p.bezierCurveTo(X(-84), 44, X(-83), 22, X(-74), -2);
    p.closePath();
  });
  // a window of skin round the mouth, wide enough for every mouth
  const wide = face === 'laugh' || face === 'joy' || face === 'shout' || face === 'panic';
  const hole = ellipse(0, wide ? 55 : 51, wide ? 37 : 33, wide ? 23 : 17);
  const both = new Path2D(); both.addPath(outer); both.addPath(hole);
  g.save();
  g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(outer);
  g.fillStyle = HAIR; g.fill(both, 'evenodd');
  g.save(); g.clip(both, 'evenodd');
  for (const [x, y, x2, y2] of [[-68, 26, -60, 50], [-58, 48, -46, 68], [-38, 72, -24, 82], [-6, 78, 4, 89], [24, 76, 38, 80], [50, 64, 62, 50], [66, 40, 72, 24]])
    curve(g, [x, y], [(x + x2) / 2 - 7, (y + y2) / 2 + 4], [x2, y2], 2.8, HAIR_L);
  g.restore();
  g.strokeStyle = HAIR_D; g.lineWidth = 2.4; g.stroke(hole);
  // moustache: two soft wings that leave the mouth free
  const lift = wide || face === 'grin' ? -3 : 0;
  for (const k of [-1, 1]) {
    const m = path(p => {
      p.moveTo(0, 33 + lift);
      p.bezierCurveTo(k * 14, 25 + lift, k * 34, 30 + lift, k * 43, 46 + lift);
      p.quadraticCurveTo(k * 48, 49 + lift, k * 52, 44 + lift);
      p.quadraticCurveTo(k * 50, 58 + lift, k * 37, 54 + lift);
      p.bezierCurveTo(k * 26, 43 + lift, k * 12, 40 + lift, 0, 42 + lift);
      p.closePath();
    });
    g.strokeStyle = INK; g.lineWidth = 5.4; g.stroke(m); g.fillStyle = '#48301F'; g.fill(m);
    curve(g, [k * 7, 35 + lift], [k * 24, 32 + lift], [k * 36, 46 + lift], 2.2, HAIR_L);
  }
  g.restore();
}
function hairFront(g: G, turn: number) {
  const dx = -turn * 5;
  const cap = path(p => {
    p.moveTo(-76 + dx, 14);
    p.bezierCurveTo(-92 + dx, -40, -68 + dx, -76, -34 + dx, -82);
    p.quadraticCurveTo(-22 + dx, -92, -8 + dx, -85);
    p.quadraticCurveTo(8 + dx, -96, 20 + dx, -84);
    p.quadraticCurveTo(38 + dx, -90, 46 + dx, -76);
    p.bezierCurveTo(74 + dx, -68, 90 + dx, -36, 76 + dx, 14);
    p.lineTo(66 + dx, 10);
    p.bezierCurveTo(70, -12, 66, -28, 52, -40);
    p.bezierCurveTo(36, -52, 22, -42, 6, -46);
    p.bezierCurveTo(-12, -50, -32, -55, -50, -43);
    p.bezierCurveTo(-64, -32, -68 + dx, -12, -66 + dx, 10);
    p.closePath();
  });
  g.strokeStyle = INK; g.lineWidth = 11; g.stroke(cap); g.fillStyle = HAIR; g.fill(cap);
  g.save(); g.clip(cap);
  for (const [x, y, x2, y2] of [[-58, -48, -30, -74], [-34, -56, -4, -78], [-8, -54, 24, -76], [20, -54, 48, -68], [48, -46, 68, -48], [-70, -18, -66, -44], [72, -14, 72, -34]])
    curve(g, [x + dx * 0.5, y], [(x + x2) / 2 - 3, (y + y2) / 2 - 8], [x2 + dx, y2], 3, HAIR_L);
  g.restore();
}
const STYLE = (s: PersonSpec, turn: number): FaceStyle => ({
  path: headPath, brow: HAIR, browW: 1.1, eye: 1, eyeY: 2,
  skin: (g) => {
    for (const k of [-1, 1]) { curve(g, [k * 48, -4], [k * 53, -5], [k * 57, -9], 2.2, '#C4856F'); curve(g, [k * 48, 4], [k * 53, 5], [k * 56, 8], 2.2, '#C4856F'); }
    curve(g, [-20, -46], [0, -50], [18, -46], 2, 'rgba(196,133,111,0.55)');
  },
  beard: (g, face) => {
    if (face === 'calm' || face === 'smile' || face === 'grin') roundEyes(g, s, [31, 0], 7.4, 8.6);
    beard(g, face, turn);
    // a broad kind nose over the moustache
    const n = path(p => { p.moveTo(-8, 18); p.bezierCurveTo(-18, 24, -13, 35, 0, 34); p.bezierCurveTo(15, 35, 19, 23, 7, 16); });
    g.strokeStyle = '#B5745F'; g.lineWidth = 4; g.fillStyle = '#F9D9CC'; g.fill(n); g.stroke(n);
  },
  front: (g) => hairFront(g, turn),
});
function drawHead(g: G, s: PersonSpec) {
  // a big man: the head sits high and is a little smaller against his shoulders
  g.save(); g.translate(0, -9); g.scale(0.95, 0.95);
  drawFace(g, s, STYLE(s, clamp(s.pose.turn, -1, 1)));
  g.restore();
}
function drawHeadFromBehind(g: G, s: PersonSpec) {
  g.translate(0, -9); g.scale(0.95, 0.95);
  const face = headPath(0);
  for (const k of [-1, 1]) paint(g, ellipse(k * 76, 12, 11, 18), SKIN, 0, undefined, 5);
  paint(g, face, SKIN, 0, undefined, 7.5);
  faceShade(g, face, s.shade ?? 1);
  const cap = path(p => { p.moveTo(-74, 36); p.bezierCurveTo(-92, -40, -52, -88, 0, -88); p.bezierCurveTo(52, -88, 92, -40, 74, 36); p.quadraticCurveTo(0, 74, -74, 36); p.closePath(); });
  paint(g, cap, HAIR, 0, undefined, 6);
  stroke(g, HAIR_L, 3, () => { g.moveTo(12, -54); g.bezierCurveTo(-10, -66, -24, -36, -2, -34); g.moveTo(-40, -20); g.quadraticCurveTo(-30, 10, -36, 34); g.moveTo(34, -18); g.quadraticCurveTo(44, 8, 34, 36); });
}

// ---------------------------------------------------------------- legs
function drawLeg(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, sh = s.shade!, a = profile(p), k = side === 'L' ? -1 : 1;
  const leg = side === 'L' ? p.legL : p.legR, knee = kneeOf(p, side), ankle = leg.foot;
  const h0 = hipJoint(p, side), hip: V2 = [lerp(h0[0] * 1.3, side === 'L' ? p.hip[0] - 16 : p.hip[0] + 6, a), lerp(h0[1], side === 'L' ? 105 : 113, a)];
  const far = a > 0.5 && side === 'R', col = far ? JEANS_FAR : JEANS;
  const d = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]) || 1, cut = Math.min(0.5, 6 / d);
  const end: V2 = [ankle[0] + (knee[0] - ankle[0]) * cut, ankle[1] + (knee[1] - ankle[1]) * cut];
  if (a > 0.5) {
    const shin = tubeOf(knee, [(knee[0] + end[0]) / 2, (knee[1] + end[1]) / 2], end, 38, 31);
    const thigh = tubeOf(hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2], knee, 46, 41);
    limb(g, shin, col, sh, 5.8);
    ring(g, shin, 0.84, 3, 'rgba(14,10,30,0.55)', 0.96);
    limb(g, thigh, col, sh, 5.8);
    tubeFill(g, shin, col, 0, 0.2);
    curve(g, [hip[0] + 26, hip[1] + 13], [(hip[0] + knee[0]) / 2 + 6, (hip[1] + knee[1]) / 2 + 16], [knee[0] - 6, knee[1] + 13], 1.8, '#8C98BC', [4, 3]);
    curve(g, [knee[0] - 20, knee[1] - 6], [knee[0] - 8, knee[1] - 3], [knee[0] - 6, knee[1] - 15], 2.4, 'rgba(14,10,30,0.5)');
    return;
  }
  const t = tubeOf(hip, knee, end, 46, 33);
  limb(g, t, col, sh, 5.8);
  ring(g, t, 0.52, 2.4, 'rgba(14,10,30,0.4)', 0.6);
  ring(g, t, 0.9, 3, 'rgba(14,10,30,0.55)', 0.96);
  g.beginPath();
  for (let i = 0; i <= 8; i++) { const q = along(t, 0.14 + i * 0.09); g.lineTo(q.p[0] + k * q.w * 0.3, q.p[1]); }
  g.strokeStyle = '#8C98BC'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]);
}
function drawFoot(g: G, s: PersonSpec, side: Side) {
  const p = s.pose, leg = side === 'L' ? p.legL : p.legR, [x, y] = leg.foot, sh = s.shade!;
  if (profile(p) > 0.5) { sideShoe(g, x, y, leg.rot ?? 0, side === 'R' ? '#6B3E24' : SHOE, SOLE, 1.22, sh); return; }
  const k = side === 'L' ? -1 : 1;
  g.save(); g.translate(x, y); g.rotate(leg.rot ?? 0); g.scale(k * 1.15, 1.15);
  paint(g, rounded([[-18, -4], [24, -4], [25, -11], [-17, -11]], 3.5), SOLE, 0, undefined, 3.8);
  paint(g, rounded([[-16, -6], [-13, 12], [12, 12], [25, -2], [23, -7]], 9), SHOE, sh * k, undefined, 4.4);
  line(g, [[-3, 8], [7, 4]], 2.2, INK); line(g, [[-2, 3], [8, -1]], 2.2, INK);
  g.restore();
}

export const FATHER: Wear = {
  // the first part painted: the place to put the hands on the ropes
  headBack: (_g, s) => onRopes(s),
  head: drawHead, headBehind: drawHeadFromBehind,
  behind: (g, s) => { if (s.rope) drawArm(g, s, 'R', armGeom(s.pose, 'R'), false, true); },
  pelvis: (g, s) => {
    const p = s.pose, x = p.hip[0], y = HIP_Y + p.hip[1];
    if (profile(p) > 0.5) paint(g, rounded([[x - 52, y + 24], [x + 48, y + 24], [x + 52, y - 4], [x + 30, y - 11], [x - 42, y - 11], [x - 56, y + 4]], 14), JEANS, s.shade!, undefined, 6);
    else paint(g, rounded([[x - 52, y + 16], [x + 52, y + 16], [x + 50, y - 10], [x + 8, y - 20], [x - 8, y - 20], [x - 50, y - 10]], 10), JEANS, 0, undefined, 6);
  },
  leg: drawLeg,
  waist: (g, s) => {
    const x = s.pose.hip[0], y = HIP_Y + s.pose.hip[1];
    g.fillStyle = JEANS; g.fill(rounded([[x - 46, y + 16], [x + 46, y + 16], [x + 44, y - 9], [x + 3, y - 15], [x - 3, y - 15], [x - 44, y - 9]], 6));
    line(g, [[x, y - 6], [x, y - 22]], 3.2, INK);
  },
  foot: drawFoot,
  torso: drawTorso,
  sleeve: (g, s, side, geo, root) => { if (s.rope && side === 'R') return; drawArm(g, s, side, geo, root); },
  neck: (g, s) => {
    const p = s.pose, sh = s.shade!;
    const hands = (['L', 'R'] as Side[]).map(side => {
      const a = side === 'L' ? p.armL : p.armR, geo = armGeom(p, side);
      return { side, a, dir: geo.dir + (a.rot ?? 0), geo };
    });
    if (!s.rope) {
      for (const h of hands) if (!h.a.front) bigHand(g, h.a.hand, h.dir, h.a.shape ?? 'rest', h.side === 'L' ? -1 : 1, sh, HAND_K);
      return;
    }
    const [l, r] = hands, rx = s.rope[0];
    // the far hand on the far rope (the set's, just behind the near one): it peeks out above the near hand
    bigHand(g, r.a.hand, 0.05, 'grip', -1, sh, HAND_K * 0.92);
    rope(g, rx, 80, 430, '#C99A5C');
    g.save();
    g.clip(ellipse(l.a.hand[0] - 18, l.a.hand[1] - 6, 30, 30));
    drawArm(g, s, 'L', l.geo, false);
    g.restore();
    bigHand(g, l.a.hand, 0.05, 'grip', -1, sh, HAND_K);
  },
};
