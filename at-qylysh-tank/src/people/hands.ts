// Close-up hands for the lens: five times too big (1000 units = 1 m), the grip or palm centre at card unit (0, 200), the sleeve leaving the card at the
// bottom or the outer side, ink 10 units. The same hand as the figures': round noodle fingers, flat paint, one soft shade, a few calm lines.
import type { HandKind, PersonSpec, V2 } from '../types';
import { G, INK, SHADE, SKIN, SKIN_SHADE, curve, ellipse, line, path, rounded, shadeOf } from './body';

const W = 10;                                    // the ink
const LINE_SKIN = '#B8796A';
interface Skin { col: string; shade: string; old?: boolean; glove?: boolean; line: string }
const SK: Skin = { col: SKIN, shade: SKIN_SHADE, line: LINE_SKIN };
const OLD: Skin = { col: '#F2D6C2', shade: SKIN_SHADE, old: true, line: '#A86A60' };
const GLOVE: Skin = { col: '#B5854A', shade: SHADE, glove: true, line: '#6E4A24' };

/** ink behind, flat paint, detail, shade */
function blot(g: G, p: Path2D, col: string, sh: number, shadeCol: string, detail?: () => void, ink = W, d = 18) {
  if (ink) { g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = ink * 2; g.stroke(p); g.save(); g.translate(0, -2.6); g.stroke(p); g.restore(); }
  g.fillStyle = col; g.fill(p);
  if (sh) shadeOf(g, p, sh, d, shadeCol);
  if (detail) { g.save(); g.clip(p); detail(); g.restore(); }
}
/** a finger: a smooth tapered noodle along its joints, round at both ends */
function noodle(pts: V2[], ws: number[]): Path2D {
  // sample a Catmull-Rom curve through the joints
  const P: V2[] = [], R: number[] = [], n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)];
    for (let j = 0; j < 8; j++) {
      const t = j / 8, t2 = t * t, t3 = t2 * t;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      P.push([f(0), f(1)]); R.push((ws[i] + (ws[i + 1] - ws[i]) * t) / 2);
    }
  }
  P.push(pts[n - 1]); R.push(ws[n - 1] / 2);
  const m = P.length, L: V2[] = [], Rr: V2[] = [], ang: number[] = [];
  for (let i = 0; i < m; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], q = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ang.push(q); L.push([P[i][0] - Math.sin(q) * R[i], P[i][1] + Math.cos(q) * R[i]]); Rr.push([P[i][0] + Math.sin(q) * R[i], P[i][1] - Math.cos(q) * R[i]]);
  }
  const p = new Path2D(); p.moveTo(...L[0]);
  for (const q of L) p.lineTo(...q);
  p.arc(P[m - 1][0], P[m - 1][1], R[m - 1], ang[m - 1] + Math.PI / 2, ang[m - 1] - Math.PI / 2, true);
  for (let i = m - 1; i >= 0; i--) p.lineTo(...Rr[i]);
  p.arc(P[0][0], P[0][1], R[0], ang[0] - Math.PI / 2, ang[0] + Math.PI / 2, true);
  p.closePath(); return p;
}
/** joint creases across a finger at joint i */
function crease(g: G, pts: V2[], ws: number[], i: number, sk: Skin, k = 1) {
  const a = pts[i - 1], b = pts[i + 1] ?? pts[i], q = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(q), ny = Math.cos(q), r = ws[i] * 0.3 * k, c = Math.cos(q), s = Math.sin(q), [x, y] = pts[i];
  for (const o of sk.old ? [-6, 2, 8] : [-3, 6]) curve(g, [x + nx * r + c * o, y + ny * r + s * o], [x + c * (o + 5), y + s * (o + 5)], [x - nx * r * (o > 5 ? 0.3 : 0.8) + c * o, y - ny * r * (o > 5 ? 0.3 : 0.8) + s * o], 3.6, sk.line);
}
function nail(g: G, pts: V2[], ws: number[], sk: Skin) {
  const a = pts[pts.length - 2], b = pts[pts.length - 1], q = Math.atan2(b[1] - a[1], b[0] - a[0]), w = ws[ws.length - 1];
  g.save(); g.translate(b[0], b[1]); g.rotate(q);
  const p = rounded([[-w * 0.55, -w * 0.3], [w * 0.3, -w * 0.27], [w * 0.34, w * 0.27], [-w * 0.55, w * 0.3]], w * 0.24);
  g.strokeStyle = sk.line; g.lineWidth = 6; g.stroke(p); g.fillStyle = sk.old ? '#EFCBBD' : '#FBDCD0'; g.fill(p);
  curve(g, [-w * 0.3, w * 0.13], [0, w * 0.17], [w * 0.18, w * 0.08], 3, '#FFF3EC');
  g.restore();
}
function finger(g: G, pts: V2[], ws: number[], sk: Skin, sh: number, o: { nail?: boolean; creases?: number[] } = {}) {
  blot(g, noodle(pts, ws), sk.col, sh, sk.shade, undefined, W, ws[0] * 0.3);
  for (const i of o.creases ?? [1]) if (i < pts.length) crease(g, pts, ws, i, sk);
  if (sk.glove) line(g, pts.map(p => [p[0] - ws[1] * 0.22, p[1]] as V2), 3, sk.line, [9, 8]);
  else if (o.nail) nail(g, pts, ws, sk);
}

// ------------------------------------------------------------------ sleeves
type Sleeve = NonNullable<PersonSpec['sleeve']>;
const CLOTHS: Record<Sleeve, { col: string; dark: string; light: string }> = {
  padded: { col: '#8B7B4C', dark: '#584C2E', light: '#A8975F' }, sheepskin: { col: '#B78752', dark: '#80592F', light: '#D4AA74' },
  mother: { col: '#454366', dark: '#2A2844', light: '#66638C' }, clerk: { col: '#6F665E', dark: '#47403C', light: '#8E847A' }, today: { col: '#3E6284', dark: '#27415A', light: '#5F86A8' },
};
/** from the wrist `a` out of the card at `b` */
function sleeve(g: G, kind: Sleeve, a: V2, b: V2, sh: number, wa = 128) {
  const c = CLOTHS[kind], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, q = Math.atan2(dy, dx);
  g.save(); g.translate(a[0], a[1]); g.rotate(q);
  const h = wa / 2, side = sh * -Math.sin(q) >= 0 ? 1 : -1;
  const p = path(o => { o.moveTo(0, h); o.bezierCurveTo(L * 0.3, h + 12, L * 0.6, h + 18, L + 90, h + 52); o.lineTo(L + 90, -h - 52); o.bezierCurveTo(L * 0.6, -h - 18, L * 0.3, -h - 12, 0, -h); o.closePath(); });
  blot(g, p, c.col, 0, SHADE, () => {
    g.fillStyle = SHADE; g.fillRect(0, side > 0 ? h * 0.34 : -h * 2.2, L + 90, h * 1.86);
    if (kind === 'padded' || kind === 'mother') for (let y = -h * 1.7; y <= h * 1.7; y += 42) { curve(g, [0, y * 0.7], [L * 0.5, y * 0.92], [L + 90, y * 1.2], 5, c.dark); curve(g, [6, y * 0.7 + 10], [L * 0.5, y * 0.92 + 11], [L + 90, y * 1.2 + 12], 2.6, 'rgba(255,240,200,0.45)', [8, 11]); }
    for (const [x, y, s] of [[58, -0.7, 1], [104, 0.6, -1], [160, -0.3, 1]]) curve(g, [x, y * h], [x + 30, y * h + s * 30], [x + 8, y * h + s * 66], 6.5, c.dark);
    if (kind === 'today') { line(g, [[0, h * 0.62], [L + 90, h]], 4, c.light, [12, 9]); }
  });
  // the cuff
  if (kind === 'sheepskin') {
    blot(g, rounded([[-14, h + 12], [44, h + 14], [46, -h - 14], [-14, -h - 12]], 22), '#EADCBB', 0, SHADE, () => { for (let i = 0; i < 14; i++) { const y = -h + (i * 37) % (h * 2), x = -4 + (i * 17) % 40; curve(g, [x, y - 8], [x + 12, y], [x, y + 8], 4, '#BFA880'); } });
  } else {
    blot(g, rounded([[-8, h + 5], [40, h + 8], [40, -h - 8], [-8, -h - 5]], 12), c.col, 0, SHADE, () => {
      g.fillStyle = SHADE; g.fillRect(-10, side > 0 ? h * 0.3 : -h * 2, 60, h * 1.7);
      line(g, [[30, -h - 10], [30, h + 10]], 4, c.dark); line(g, [[4, -h - 10], [4, h + 10]], 2.6, c.light, [8, 8]);
      if (kind === 'mother') { for (let y = -h; y < h; y += 24) line(g, [[9, y], [17, y + 12], [25, y]], 5, '#C4604C'); line(g, [[36, -h - 10], [36, h + 10]], 3, '#E2B45C'); }
    });
    if (kind === 'today' || kind === 'clerk') blot(g, ellipse(20, -side * h * 0.45, 9, 9), c.dark, 0, SHADE, undefined, 5);
  }
  g.restore();
}
function glovecuff(g: G, at: V2, q: number, sh: number) {
  g.save(); g.translate(at[0], at[1]); g.rotate(q);
  blot(g, rounded([[-26, 62], [30, 70], [30, -70], [-26, -62]], 14), '#8E6434', sh, SHADE, () => { line(g, [[14, -80], [14, 80]], 5, '#6E4A24'); line(g, [[2, -80], [2, 80]], 3, '#E3C08A', [9, 8]); });
  g.restore();
}

// ------------------------------------------------------------------ a fist round something upright at x = 0 (the right hand; mirrored for the left)
function fist(g: G, sk: Skin, sh: number, part: 'all' | 'back' | 'front', sl: Sleeve | null, open = 0) {
  if (part !== 'front') {
    if (sl) sleeve(g, sl, [86, 104], [190, -30], sh, 128);
    // wrist, heel and back of the hand, behind the hilt
    blot(g, path(o => {
      o.moveTo(44, 62); o.bezierCurveTo(20, 86, -14, 112, -28, 148); o.bezierCurveTo(-40, 190, -30, 244, 6, 262); o.bezierCurveTo(40, 284, 86, 270, 108, 236);
      o.bezierCurveTo(128, 200, 132, 160, 138, 130); o.lineTo(122, 92); o.closePath();
    }), sk.col, sh, sk.shade, () => {
      if (sk.glove) { curve(g, [30, 80], [60, 170], [56, 264], 4, sk.line, [10, 8]); }
      else { for (const [a, b] of [[[70, 236], [96, 140]], [[78, 204], [106, 138]]] as V2[][]) curve(g, a, [(a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2], b, 3.4, 'rgba(184,121,106,0.55)'); if (sk.old) for (const y of [128, 112]) curve(g, [70, y], [92, y - 8], [116, y + 2], 3.4, sk.line); }
    });
  }
  if (part !== 'back') {
    // four fingers over the grip, the little one first so that each upper one lies on the lower
    const ys = [146, 179, 213, 246], reach = [-34, -48, -54, -46];
    ys.forEach((y, i) => {
      const tip: V2 = [reach[i] - open * 16, y - 9 - open * 14];
      const pts: V2[] = [[66, y + 6], [8, y + 9 + open * 6], [-30 - open * 8, y + 3], tip], ws = i === 0 ? [32, 31, 29, 27] : [37, 36, 33, 30];
      finger(g, pts, ws, sk, sh, { creases: [1] });
      if (!sk.glove) curve(g, [52, y + 22], [66, y + 9], [56, y - 6], 3.6, sk.line);          // the knuckle
    });
    // the thumb lies over the top
    finger(g, [[104, 188], [80, 250], [36, 280 + open * 14], [-6 - open * 10, 272 + open * 26]], [52, 44, 34, 29], sk, sh, { nail: true, creases: [2] });
    if (!sk.glove) curve(g, [92, 206], [70, 226], [66, 252], 3.6, sk.line);
  }
}

// ------------------------------------------------------------------ an open hand, fingers up, palm centre (0, 0); thumb on the +x side
function flatHand(g: G, sk: Skin, sh: number, palmUp: boolean, spread = 1, cup = 0) {
  const palm = path(o => { o.moveTo(-32, -70); o.bezierCurveTo(-56, -44, -60, 6, -54, 36); o.quadraticCurveTo(-30, 52, 0, 50); o.quadraticCurveTo(30, 50, 52, 34); o.bezierCurveTo(62, 0, 54, -48, 32, -70); o.closePath(); });
  g.strokeStyle = INK; g.lineWidth = W * 2; g.lineJoin = 'round'; g.stroke(palm);
  finger(g, [[30, -44], [66, -10], [78 + spread * 8 - cup * 14, 32], [82 + spread * 10 - cup * 24, 62]], [46, 36, 30, 26], sk, sh, { nail: !palmUp, creases: [2] });
  // little, ring, middle, index
  const F: [number, number, number, number][] = [[-42, 66, -0.19, 25], [-15, 92, -0.055, 28], [13, 100, 0.035, 29], [40, 86, 0.15, 29]];
  for (const [x, len, a, w] of F) {
    const an = a * spread, l = len * (1 - cup * 0.22);
    const pts: V2[] = [[x, 24], [x + Math.sin(an) * l * 0.55, 30 + l * 0.52], [x + Math.sin(an) * l - cup * x * 0.1, 30 + l]];
    finger(g, pts, [w + 3, w, w - 3], sk, sh, { nail: !palmUp, creases: [1] });
    if (palmUp) curve(g, [x - w * 0.3, 52], [x, 46], [x + w * 0.3, 52], 3.4, sk.line);
  }
  g.fillStyle = sk.col; g.fill(palm);
  shadeOf(g, palm, sh, 16, sk.shade);
  // the thumb's mound joins the palm
  blot(g, noodle([[22, -46], [46, -20]], [44, 40]), sk.col, 0, sk.shade, undefined, 0);
  if (palmUp) {
    curve(g, [46, 6], [2, -8], [8, -60], 4.4, sk.line);                    // the life line
    curve(g, [-50, 22], [-12, 6], [34, 26], 4, sk.line); curve(g, [-50, 2], [-16, -10], [16, -4], 3.4, sk.line);
    g.fillStyle = 'rgba(232,130,115,0.20)'; g.fill(ellipse(22, -34, 24, 30, 0.6)); g.fill(ellipse(-30, -28, 18, 30, -0.2));
    if (sk.old) for (const y of [-56, -64]) curve(g, [-28, y], [0, y - 8], [28, y], 3.4, sk.line);
  } else {
    for (const [x] of F) curve(g, [x - 11, 30], [x, 42], [x + 11, 30], 3.6, sk.line);      // knuckles
    for (const x of [-30, -6, 18]) curve(g, [x * 0.9, 18], [x * 0.7, -12], [x * 0.4, -40], 3, 'rgba(184,121,106,0.45)');
    if (sk.old) for (const y of [-44, -56]) curve(g, [-30, y], [0, y + 7], [30, y - 2], 3.4, sk.line);
    if (sk.glove) { curve(g, [-54, 14], [0, 26], [54, 12], 4, sk.line, [10, 8]); }
  }
}
function placed(g: G, x: number, y: number, rot: number, mirror: boolean, k: number, fn: () => void) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(mirror ? -k : k, k); fn(); g.restore();
}

// ------------------------------------------------------------------ things in the hands
function strapStub(g: G, pts: [V2, V2, V2], w = 26) {
  curve(g, pts[0], pts[1], pts[2], w + 16, INK); curve(g, pts[0], pts[1], pts[2], w, '#6B4026'); curve(g, pts[0], pts[1], pts[2], 4, '#B07C50', [12, 10]);
}
function clothTail(g: G, pts: V2[], ws: number[], sh: number, thread = true) {
  const p = noodle(pts, ws);
  blot(g, p, '#F8F6F0', sh, SHADE, () => {
    for (const o of [-0.22, 0.2]) line(g, pts.map((q, i) => [q[0] + ws[i] * o, q[1]] as V2), 5, '#C4C0D4');
    if (thread) { const [x, y] = pts[pts.length - 1]; line(g, [[x - 50, y + 14], [x + 50, y + 8]], 8, '#B5493C'); }
  });
}
/** her silver bracelet: a wide band with a ram's-horn curl worked into it */
function braceletAt(g: G, at: V2, q: number) {
  g.save(); g.translate(at[0], at[1]); g.rotate(q);
  const b = rounded([[-17, 56], [17, 56], [17, -56], [-17, -56]], 12);
  blot(g, b, '#CDD3DF', 1, 'rgba(70,70,120,0.3)', () => {
    line(g, [[-10, -60], [-10, 60]], 3, '#7F879A'); line(g, [[10, -60], [10, 60]], 3, '#7F879A');
    for (let y = -36; y <= 36; y += 36) { curve(g, [0, y - 12], [-10, y - 6], [0, y], 3, '#6C7488'); curve(g, [0, y], [10, y + 6], [0, y + 12], 3, '#6C7488'); }
    line(g, [[-3, -60], [-3, -20]], 3, '#FFFFFF');
  }, 7);
  g.restore();
}

// ------------------------------------------------------------------ the kinds
export function paintHand(g: G, s: PersonSpec) {
  const kind: HandKind = s.hand ?? 'palms', part = s.handLayer ?? 'all', sh = s.shade!;
  const sl: Sleeve = s.sleeve ?? (kind === 'scarf' ? 'mother' : kind === 'lift' || kind === 'part' ? 'today' : 'padded');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const mirrored = (fn: () => void) => { g.save(); g.scale(-1, 1); fn(); g.restore(); };
  switch (kind) {
    case 'sabre': fist(g, SK, sh, part, sl); break;
    case 'grab': fist(g, SK, sh, part, sl, 1); break;
    case 'reins':
      mirrored(() => {
        // two straps lead up and away to the bit, their loose ends hang under the fist (the 3D reins carry on from the stubs)
        if (part !== 'front') { strapStub(g, [[4, 232], [-14, 320], [-74, 392]]); strapStub(g, [[18, 240], [6, 330], [-24, 408]]); strapStub(g, [[4, 160], [-30, 96], [-18, 30]], 22); }
        fist(g, SK, -sh, part, sl);
        if (part !== 'back') { strapStub(g, [[-8, 268], [6, 282], [24, 290]], 22); }
      });
      break;
    case 'palms': case 'give': {
      const give = kind === 'give';
      for (const e of [-1, 1]) {
        const c: V2 = [e * (give ? 96 : 66), 196], q = e * (give ? 0.2 : -0.08), w: V2 = [c[0] + e * 8, 128];
        sleeve(g, sl, [w[0] + e * 4, w[1] - 6], [e * 176, -30], sh, 100);
        // thumbs outward, palms to the sky
        placed(g, c[0], c[1], q, e < 0, give ? 0.98 : 1.04, () => flatHand(g, SK, e < 0 ? -sh : sh, true, 0.55, give ? 0.6 : 0.2));
      }
      break;
    }
    case 'stroke':
      sleeve(g, sl, [8, 112], [70, -30], sh, 112);
      placed(g, 0, 200, 0.12, true, 1.18, () => flatHand(g, SK, -sh, false, 0.9));
      break;
    case 'part':
      sleeve(g, sl, [98, 132], [214, 10], sh, 118);
      placed(g, 0, 200, 0.98, true, 1.2, () => flatHand(g, GLOVE, -sh, false, 0.6, 0.15));
      glovecuff(g, [88, 140], -0.6, sh);
      break;
    case 'lift':
      // a work glove closed round what it pulls out of the soil (the horseshoe, the sabre)
      fist(g, GLOVE, sh, part, sl, 0.35);
      if (part !== 'front') glovecuff(g, [90, 100], -0.92, sh);
      break;
    case 'scarf': {
      // his mother's hands tying the white scarf: the knot in the middle, a tail down, one hand on each side
      if (part !== 'front') {
        clothTail(g, [[-4, 196], [-34, 110], [-20, -40]], [70, 92, 110], sh);
        clothTail(g, [[6, 196], [44, 128], [40, 30]], [64, 80, 94], sh);
        for (const e of [-1, 1]) clothTail(g, [[0, 204], [e * 90, 238], [e * 232, 276]], [58, 72, 88], sh, false);
      }
      for (const e of [-1, 1]) {
        sleeve(g, sl, [e * 156, 168], [e * 228, 40], e * sh > 0 ? sh : -sh, 96);
        placed(g, e * 14, 0, 0, e < 0, 1, () => {
          const k = e < 0 ? -sh : sh;
          blot(g, noodle([[150, 170], [112, 206], [84, 224]], [82, 90, 72]), OLD.col, k, OLD.shade, () => { curve(g, [124, 160], [104, 190], [70, 214], 3.6, OLD.line); curve(g, [140, 200], [120, 218], [96, 238], 3.4, OLD.line); });
          finger(g, [[108, 190], [76, 168], [48, 174]], [34, 30, 26], OLD, k, { nail: true });
          finger(g, [[96, 204], [64, 190], [36, 194]], [34, 30, 26], OLD, k, { nail: true });
          finger(g, [[92, 232], [62, 244], [32, 226]], [36, 30, 25], OLD, k, { nail: true });
          finger(g, [[104, 196], [66, 208], [30, 208]], [40, 32, 27], OLD, k, { nail: true, creases: [1] });
          if (e > 0) { line(g, [[72, 176], [84, 156]], 17, INK); line(g, [[73, 174], [83, 158]], 9, '#E2B45C'); }
        });
        braceletAt(g, [e * 178, 150], e < 0 ? 0.52 : -0.52);
      }
      if (part !== 'back') {
        blot(g, path(o => { o.moveTo(-38, 222); o.bezierCurveTo(-20, 250, 30, 244, 36, 216); o.bezierCurveTo(46, 190, 20, 168, -6, 172); o.bezierCurveTo(-38, 172, -50, 200, -38, 222); o.closePath(); }), '#F8F6F0', sh, SHADE, () => {
          curve(g, [-30, 226], [6, 206], [14, 172], 5, '#C4C0D4'); curve(g, [-12, 240], [20, 222], [38, 196], 4.4, '#C4C0D4');
        });
      }
      break;
    }
  }
}
