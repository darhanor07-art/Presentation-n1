// The hero's head: his hair, painted around the head centre (x right, y down, card units); the face itself comes from face.ts.
// Flat paint, warm near-black ink, one soft shade. Pure functions of the spec.
import type { HeroSpec } from '../types';
import { G, INK, OUT, P, SHADE, SKIN, clamp, drawFace, ear, facePath, lerp, stroke } from './face';

const HAIR = '#2A1D1B', DEEP = '#1C1213', GLINT = '#6B4A3E', LINE = '#0D0708';

// ------------------------------------------------------------------ hair locks
// A lock is a ribbon that bends and ends in an open hook. Written as a walk:
// x y (root), heading in degrees (0 = right, -90 = up), length, bend (degrees turned over the whole length),
// hook (extra degrees turned over the last part), width, wave (S-bend), glint
type Lock = readonly number[];

// behind the face: the loose curls that make the outline. The left side lies flatter.
const BACK: Lock[] = [
  [-64, -4, 140, 36, -20, -175, 20, 0, 0],
  [-60, -24, 168, 40, -45, -160, 27, 10, 0],
  [-56, -44, 196, 44, -45, 165, 30, 8, 1],
  [-50, -60, 220, 48, -55, -170, 31, 10, 1],
  [-42, -82, 232, 56, 40, 215, 29, 10, 1],
  [-16, -96, 244, 50, -55, -215, 27, 8, 1],
  [-52, -76, -76, 116, 104, 150, 44, 6, 1],     // the big wave on top, leaning to the right
  [-20, -86, -84, 92, 112, 165, 36, 5, 1],
  [38, -86, -62, 48, 45, 210, 27, 8, 0],
  [54, -62, -38, 52, 62, 170, 33, 8, 0],
  [64, -42, -6, 46, 30, -180, 31, 10, 0],
  [66, -22, 14, 42, 40, 185, 29, 8, 0],
  [66, -4, 50, 36, 30, -185, 23, 6, 0],
];
// over the skull: overlapping waves, painted over the face
const CROWN: Lock[] = [
  [8, -82, 212, 72, -45, -165, 30, 10, 1],
  [-6, -68, 196, 60, -60, -150, 28, 8, 1],
  [-36, -64, 165, 44, -55, -165, 26, 8, 0],
  [20, -66, -18, 62, 75, 160, 31, 10, 0],
  [36, -50, 25, 42, 50, 180, 24, 6, 0],
  [14, -100, -46, 56, 80, 190, 23, 6, 1],
  [-42, -68, -58, 104, 100, 145, 40, 8, 1],
];
// thin wiry curls standing off the outline
const STRAY: Lock[] = [
  [-78, -70, 208, 52, 40, 265, 2.9, 0, 0],
  [-90, -34, 176, 38, -30, -250, 2.6, 0, 0],
  [-60, -110, 232, 50, 40, 260, 2.8, 0, 0],
  [-10, -128, 256, 42, -40, -270, 2.9, 0, 0],
  [44, -114, -62, 46, 50, 270, 2.9, 0, 0],
  [80, -88, -36, 46, 40, 250, 2.7, 0, 0],
  [94, -50, -8, 40, 30, 270, 2.7, 0, 0],
  [90, -10, 34, 36, -40, -250, 2.5, 0, 0],
  [-82, -2, 156, 34, 30, 240, 2.5, 0, 0],
];
// over the ear tops
const SIDES: Lock[] = [
  [-56, -52, 122, 48, -28, -160, 23, 10, 1],
  [-68, -34, 128, 34, -40, 175, 17, 8, 0],
  [56, -52, 58, 48, 30, 160, 23, 10, 0],
  [68, -34, 52, 34, 40, -170, 17, 8, 0],
];
// the fringe: how it falls, and how it looks combed up and back (same index = same lock)
const FRINGE: Lock[] = [
  [-34, -68, 154, 50, -80, -140, 24, 8, 1],     // C-shaped curls either side of the V
  [-4, -82, 158, 68, -82, -150, 31, 10, 1],
  [-4, -72, 122, 40, -20, -190, 19, 6, 0],
  [14, -72, 58, 38, 20, 190, 19, 6, 0],
  [10, -86, 20, 66, 82, 155, 32, 10, 1],
  [36, -70, 36, 50, 74, 160, 23, 8, 0],
];
const SWEPT: Lock[] = [
  [-54, -46, 252, 66, 122, 40, 27, 20, 1],
  [-42, -56, 258, 82, 122, 40, 34, 22, 1],
  [-25, -62, -98, 94, 116, 45, 36, 22, 1],
  [-6, -65, -94, 90, 112, 50, 35, 22, 1],
  [16, -63, -84, 80, 112, 60, 33, 20, 1],
  [36, -55, -68, 58, 112, 90, 26, 16, 0],
];
// loose curls that stay at the temples when the rest is combed back
const TEMPLE: Lock[] = [
  [-48, -54, 108, 64, -34, -300, 10, 16, 0],
  [54, -50, 68, 56, 34, 310, 9, 16, 0],
];

const ease = (u: number) => u * u * (3 - 2 * u);
interface Dyn { puff: number; wind: number; ph: number; sweep: number; turn: number; dx: number; light: 1 | -1 }
const dyn = (s: HeroSpec): Dyn => ({
  puff: clamp(s.hair?.puff ?? 1, 0.6, 1.9), wind: clamp(s.hair?.wind ?? 0, -1, 1), ph: s.hair?.ph ?? 0,
  sweep: ease(clamp(s.hair?.sweep ?? 0)), turn: clamp(s.pose?.turn ?? 0, -1, 1), dx: -(s.pose?.turn ?? 0) * 6, light: (s.shade ?? 1) === 1 ? -1 : 1,
});

const N = 16;
interface Shape { c: P[]; h: number[]; turn: number; thin: boolean }   // centre line, half widths, hook direction

/** walk one lock, with puff, wind and turn applied */
function grow(l: Lock, i: number, d: Dyn, amount = 1, root = 1, comb = 0): Shape {
  const [x0, y0, a0, len0, bend, hook, w, wave] = l;
  const thin = w < 6, len = len0 * (thin ? 1 : 1.03), k = 1 + (d.puff - 1) * 0.55 * amount, ky = 1 + (d.puff - 1) * 0.3 * amount;
  const flut = Math.sin(d.ph + i * 1.9) * 7 * Math.abs(d.wind);
  const c: P[] = [], h: number[] = [];
  let x = x0, y = y0;
  for (let j = 0; j <= N * (thin ? 2 : 1); j++) {
    const n = N * (thin ? 2 : 1), t = j / n;
    const free = (y0 < -55 ? 1 : 0.7) * amount * Math.pow(t, 1.4);
    c.push([x * k + d.dx + (d.wind * 32 + flut * 0.6) * free + (y0 < -60 ? d.wind * 10 : 0),
      -20 + (y + 20) * ky + (flut + Math.abs(d.wind) * 7) * free]);
    const prof = t < 0.3 ? 0.84 + 0.53 * t : Math.max(0.08 + 0.2 * comb, Math.pow((1 - t) / 0.7, 1.05));
    h.push(thin ? w * 0.5 * (1 - 0.3 * t) : w * 0.5 * prof * (1 + (k - 1) * 0.8) * Math.min(1, root + t * 2.6));
    const tm = (j + 0.5) / n, from = thin ? 0.4 : 0.5;
    const e = Math.max(0, (tm - from) / (1 - from));
    const a = (a0 + bend * tm + wave * Math.sin(tm * Math.PI * 2) + hook * (thin ? Math.pow(e, 1.2) : 0.72 * Math.pow(e, 1.4))) * Math.PI / 180;
    x += Math.cos(a) * len / n; y += Math.sin(a) * len / n;
  }
  // while it is being combed back, a lock stays under the outline of the rest of the hair
  if (comb > 0) for (let j = 0; j < c.length; j++) {
    const [px, py] = c[j];
    if (py > -20) continue;
    const u = (px - d.dx) / (90 * k), v = (py + 20) / (100 * ky), r = Math.hypot(u, v), max = 1 + 0.5 * (1 - comb);
    if (r > max) c[j] = [d.dx + u * (max / r) * 90 * k, -20 + v * (max / r) * 100 * ky];
  }
  return { c, h, turn: Math.sign(hook) || 1, thin };
}
const norm = (s: Shape, i: number): P => {                         // unit normal, to the right of travel
  const a = s.c[Math.max(0, i - 1)], b = s.c[Math.min(s.c.length - 1, i + 1)];
  const tx = b[0] - a[0], ty = b[1] - a[1], n = Math.hypot(tx, ty) || 1;
  return [-ty / n, tx / n];
};
/** the ribbon from sample i0 on: one side out, a round end, the other side back */
function ribbon(s: Shape, i0 = 0): Path2D {
  const p = new Path2D(), n = s.c.length - 1;
  const L: P[] = [], R: P[] = [];
  for (let i = i0; i <= n; i++) {
    const [x, y] = s.c[i], r = s.h[i], [nx, ny] = norm(s, i);
    L.push([x + nx * r, y + ny * r]); R.push([x - nx * r, y - ny * r]);
  }
  const run = (q: P[]) => {
    for (let i = 1; i < q.length - 1; i++) p.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    p.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
  };
  p.moveTo(L[0][0], L[0][1]);
  run(L);
  const [ex, ey] = norm(s, n), ea = Math.atan2(ey, ex);
  p.arc(s.c[n][0], s.c[n][1], s.h[n], ea, ea - Math.PI, true);
  R.reverse();
  p.lineTo(R[0][0], R[0][1]);
  run(R);
  const [sx, sy] = norm(s, i0), sa = Math.atan2(sy, sx);
  p.arc(s.c[i0][0], s.c[i0][1], s.h[i0], sa + Math.PI, sa, true);
  p.closePath();
  return p;
}
/** a stroke following the lock, k = -1 .. 1 across its width */
function along(g: G, s: Shape, k: number, from: number, to: number, col: string, w: number) {
  const n = s.c.length - 1;
  g.beginPath();
  for (let i = Math.round(from * n), first = true; i <= Math.round(to * n); i++, first = false) {
    const [nx, ny] = norm(s, i), x = s.c[i][0] + nx * s.h[i] * k, y = s.c[i][1] + ny * s.h[i] * k;
    if (first) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
function strand(g: G, s: Shape, extra = 0) {                       // a wiry single curl: ink only
  along(g, s, 0, 0, 1, INK, s.h[0] * 2 + extra);
}
/** one painted lock: its own contour, fill, the deeper side, the curl line, maybe a warm glint */
function paintLock(g: G, s: Shape, i: number, d: Dyn, glint: boolean, edge: number, root = 0.28) {
  if (edge > 0) { g.strokeStyle = LINE; g.lineWidth = edge * 2; g.stroke(ribbon(s, Math.round(root * N))); }
  g.fillStyle = HAIR; g.fill(ribbon(s));
  const [nx, ny] = norm(s, N >> 1);
  const lit = nx * d.light - ny * 0.8 > 0 ? 1 : -1;
  along(g, s, -lit * 0.5, 0.15, 0.7, DEEP, 4.5);
  along(g, s, s.turn * 0.1, 0.72, 0.9, LINE, 1.7);               // the line that winds into the hook
  if (glint && i % 4 !== 2) {
    along(g, s, lit * 0.42, 0.22, 0.84, GLINT, 2.4);
    if (i % 3 === 0) along(g, s, lit * 0.05, 0.36, 0.6, GLINT, 1.5);
  }
}

function blob(g: Path2D, pts: P[]) {
  const n = pts.length;
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  g.closePath();
}
const scaled = (pts: P[], d: Dyn, amount = 1): P[] => {
  const k = 1 + (d.puff - 1) * 0.55 * amount, ky = 1 + (d.puff - 1) * 0.3 * amount;
  return pts.map(([x, y]) => [x * k + d.dx + (y < -60 ? d.wind * 12 : 0), -20 + (y + 20) * ky]);
};
const MASS: P[] = [[-72, 16], [-84, -18], [-84, -58], [-62, -90], [-30, -104], [10, -112], [48, -108], [78, -88], [94, -54], [90, -14], [74, 22], [0, 14]];

interface Front { sh: Shape; glint: boolean; edge: number; comb?: boolean }
function frontShapes(d: Dyn): Front[] {
  const out: Front[] = [];
  let i = 20;
  const sw = d.sweep;
  for (const l of CROWN) {
    const q = l.slice(); q[1] -= 6 * sw; q[2] += (l[2] < 0 ? 6 : 0) * sw;     // the top lies back with the fringe
    out.push({ sh: grow(q, i++, d), glint: !!l[8], edge: 1.6 });
  }
  for (const l of SIDES) out.push({ sh: grow(l, i++, d, 0.7), glint: !!l[8], edge: 1.6 });
  const fr = FRINGE.map((l, j) => l.map((v, k) => lerp(v, SWEPT[j][k], sw)));
  // outer locks first so that the ones by the parting lie on top; combed back they overlap left over right
  const order = sw > 0.5 ? [5, 4, 3, 2, 1, 0] : [0, 5, 1, 4, 2, 3];
  for (const j of order) out.push({ sh: grow(fr[j], 40 + j, d, lerp(0.3, 0.8, sw), 1 - 0.85 * clamp(sw * 1.6 - 0.3), clamp(sw * 2.5)), glint: !!fr[j][8], edge: 1.8, comb: sw > 0.5 });
  if (sw > 0.25) for (const [j, l] of TEMPLE.entries()) {
    const q = l.slice(); q[3] *= (sw - 0.25) / 0.75;
    out.push({ sh: grow(q, 50 + j, d, 0.6), glint: false, edge: 2 });
  }
  return out;
}
/** the scalp: covers the skull down to a ragged hairline, which lifts when the hair is combed back */
function capPath(d: Dyn): Path2D {
  const sw = d.sweep, k = 1 + (d.puff - 1) * 0.4;
  const p = new Path2D();
  const X = (x: number) => x + d.dx * 0.4, Y = (a: number, b: number) => lerp(a, b, sw);
  p.moveTo(X(-77), -12);
  p.bezierCurveTo(X(-90 * k), -60 * k, X(-52), -98 * k, X(0), -98 * k);
  p.bezierCurveTo(X(52), -98 * k, X(90 * k), -60 * k, X(77), -12);
  const line: P[] = [
    [70, Y(-6, -10)], [65, Y(-32, -37)], [52, Y(-42, -51)], [40, Y(-43, -57)], [26, Y(-48, -55)], [12, Y(-52, -58)],
    [3, Y(-66, -56)], [-8, Y(-50, -59)], [-24, Y(-46, -55)], [-40, Y(-44, -57)], [-54, Y(-40, -49)], [-65, Y(-31, -37)], [-70, Y(-6, -10)],
  ];
  for (let i = 0; i < line.length; i++) {
    const a = line[i];
    if (i === 0) p.lineTo(X(a[0]), a[1]);
    else { const b = line[i - 1]; p.quadraticCurveTo(X((a[0] + b[0]) / 2 + 2 * (1 - sw)), lerp(Math.min(a[1], b[1]) - 3, Math.min(a[1], b[1]) - 0.5, sw), X(a[0]), a[1]); }
  }
  p.closePath();
  return p;
}
function prep(g: G) { g.lineJoin = 'round'; g.lineCap = 'round'; }

/** one contour round a set of locks and the mass under them: ink first, paint over */
function underlay(g: G, mass: Path2D, locks: Shape[], stray: Shape[]) {
  g.strokeStyle = INK; g.lineWidth = 11;
  g.stroke(mass);
  for (const sh of locks) g.stroke(ribbon(sh));
  for (const sh of stray) strand(g, sh);
  g.fillStyle = HAIR; g.fill(mass);
}

export function drawHairBack(g: G, s: HeroSpec): void {
  const d = dyn(s);
  g.save(); prep(g);
  const mass = new Path2D(); blob(mass, scaled(MASS, d));
  const back = BACK.map((l, i) => grow(l, i, d));
  underlay(g, mass, [...back, ...frontShapes(d).map((f) => f.sh)], STRAY.map((l, i) => grow(l, i + 60, d)));
  back.forEach((sh, i) => paintLock(g, sh, i, d, !!BACK[i][8], 1.5));
  g.restore();
}

function drawHairFront(g: G, d: Dyn) {
  const cap = capPath(d), front = frontShapes(d);
  // the contour against the face
  g.strokeStyle = INK; g.lineWidth = 7;
  g.save(); g.clip(facePath(d.turn)); g.stroke(cap); g.restore();
  g.lineWidth = 5.5;
  for (const f of front) if (!f.comb) g.stroke(ribbon(f.sh));
  g.fillStyle = HAIR; g.fill(cap);
  front.forEach((f, i) => {
    if (!f.comb) { paintLock(g, f.sh, i, d, f.glint, f.edge); return; }
    // combed back: no contour round each lock, only long lines that run with the wave
    g.fillStyle = HAIR; g.fill(ribbon(f.sh));
    along(g, f.sh, 0.45, 0.14, 0.76, DEEP, 5);
    along(g, f.sh, 0.9, 0.2, 0.7, LINE, 2.4);
    along(g, f.sh, -0.3, 0.2, 0.74, GLINT, 2.4);
    if (i % 2 === 0) along(g, f.sh, 0.12, 0.34, 0.62, GLINT, 1.6);
  });
}

export function drawHead(g: G, s: HeroSpec): void {
  const d = dyn(s);
  drawFace(g, s, { mole: true, front: (q) => { q.save(); prep(q); drawHairFront(q, d); q.restore(); } });
}

// ------------------------------------------------------------------ from behind
const REAR: Lock[] = [   // curls spiralling out of the crown whorl
  [8, -66, 206, 90, -40, -165, 33, 8, 1],
  [6, -62, 180, 92, -55, -170, 32, 10, 1],
  [4, -58, 150, 80, -50, -170, 32, 8, 1],
  [6, -54, 122, 92, -20, 170, 31, 10, 1],
  [12, -52, 95, 86, 15, -175, 33, 8, 1],
  [16, -54, 66, 86, 30, 170, 32, 10, 0],
  [18, -58, 34, 86, 30, 180, 31, 8, 0],
  [20, -62, 0, 80, 40, 165, 32, 10, 0],
  [18, -68, -32, 76, 55, 170, 32, 8, 0],
  [14, -70, -72, 58, 75, 185, 29, 6, 1],
  [8, -68, -122, 62, 60, -185, 28, 6, 1],
  [-22, -54, 150, 58, -40, -185, 24, 8, 0],
  [34, -40, 64, 54, 30, 190, 24, 8, 0],
  [-16, -26, 100, 56, -30, -190, 26, 8, 0],
  [-30, -4, 112, 54, -30, -200, 27, 10, 1],
  [34, -8, 68, 54, 30, 200, 27, 10, 0],
  [2, 6, 94, 44, 30, -210, 24, 8, 0],
];
const EARLOCKS: Lock[] = [
  [-58, -34, 138, 52, -40, -180, 21, 8, 0],
  [58, -34, 42, 52, 40, 180, 21, 8, 0],
];
const REARMASS: P[] = [[-58, 40], [-82, 6], [-86, -50], [-62, -90], [-30, -104], [10, -112], [48, -108], [78, -88], [90, -50], [84, 6], [60, 40], [30, 54], [0, 50], [-30, 54]];

export function drawHeadFromBehind(g: G, s: HeroSpec): void {
  const d = dyn(s);
  const turn = clamp(s.pose?.turn ?? 0, -1, 1);
  d.dx = turn * 5; d.sweep = 0;
  g.save(); prep(g);
  // nape
  const nape = new Path2D();
  nape.moveTo(-34, 20); nape.lineTo(-32, 70); nape.quadraticCurveTo(0, 82, 32, 70); nape.lineTo(34, 20); nape.closePath();
  g.strokeStyle = INK; g.lineWidth = OUT * 2; g.stroke(nape); g.fillStyle = SKIN; g.fill(nape);
  g.save(); g.clip(nape); g.fillStyle = SHADE; g.beginPath(); g.ellipse(turn * 4, 44, 46, 18, 0, 0, Math.PI * 2); g.fill(); g.restore();

  const mass = new Path2D(); blob(mass, scaled(REARMASS, d));
  const outer = BACK.map((l, i) => grow(l, i, d));
  const rear = REAR.map((l, i) => grow(l, i + 80, d, 0.8));
  underlay(g, mass, [...outer, ...rear], STRAY.map((l, i) => grow(l, i + 60, d)));
  outer.forEach((sh, i) => paintLock(g, sh, i, d, !!BACK[i][8], 1.5));
  // small ears, the curls above fall half over them
  ear(g, -1, -turn * 0.4, 0.72); ear(g, 1, -turn * 0.4, 0.72);
  rear.forEach((sh, i) => paintLock(g, sh, i, d, !!REAR[i][8], 1.8));
  EARLOCKS.forEach((l, j) => paintLock(g, grow(l, 90 + j, d, 0.7), j, d, false, 2.2));
  // the whorl
  const wx = 11 + d.dx, wy = -62;
  stroke(g, LINE, 3, () => { g.moveTo(wx + 9, wy - 2); g.bezierCurveTo(wx + 8, wy - 14, wx - 12, wy - 12, wx - 10, wy + 1); g.bezierCurveTo(wx - 8, wy + 9, wx + 4, wy + 8, wx + 3, wy); });
  stroke(g, GLINT, 2.2, () => { g.moveTo(wx - 17, wy - 4); g.quadraticCurveTo(wx - 14, wy - 19, wx + 2, wy - 19); });
  g.restore();
}
