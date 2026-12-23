// The hero's head: hair, ears, face and expressions, painted around the head centre (x right, y down, card units).
// Flat paint, warm near-black ink, one soft shade. Pure functions of the spec.
import type { HeroSpec, FaceName } from '../types';

type G = CanvasRenderingContext2D;
type P = [number, number];

const INK = '#160C0E', SKIN = '#FDEFE2', SHADE = '#E2D0D6';
const HAIR = '#2A1D1B', DEEP = '#1C1213', GLINT = '#6B4A3E', LINE = '#0D0708';
const EYE = '#1A0E10', MOUTH = '#6A1F2A', TONGUE = '#E46F74', NOSE = '#C4856F';
const OUT = 7.5;                                   // head contour, units

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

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

// ------------------------------------------------------------------ head shape and ears
function facePath(turn: number): Path2D {
  const p = new Path2D(), t = turn * 5;
  p.moveTo(0, -69);
  p.bezierCurveTo(44, -69, 72, -46, 73 + t * 0.3, -12);
  p.bezierCurveTo(74 + t * 0.4, 8, 77 + t, 24, 75 + t, 40);
  p.bezierCurveTo(73 + t, 59, 60 + t, 71, 38 + t * 1.3, 76);
  p.bezierCurveTo(24 + t * 1.8, 79.5, 12 + t * 2, 80, 0 + t * 2, 80);
  p.bezierCurveTo(-12 + t * 2, 80, -24 + t * 1.8, 79.5, -38 + t * 1.3, 76);
  p.bezierCurveTo(-60 + t, 71, -73 + t, 59, -75 + t, 40);
  p.bezierCurveTo(-77 + t, 24, -74 + t * 0.4, 8, -73 + t * 0.3, -12);
  p.bezierCurveTo(-72, -46, -44, -69, 0, -69);
  p.closePath();
  return p;
}
function ear(g: G, side: 1 | -1, turn: number, k = 1) {
  const far = Math.max(0, turn * side), near = Math.max(0, -turn * side);
  if (far > 0.85) return;
  g.save();
  g.translate(side * (78 - near * 17 - far * 20), 11);
  g.scale(side * (1 - far * 0.4) * k, k);
  const p = new Path2D();
  p.moveTo(-6, -17);
  p.bezierCurveTo(8, -26, 19, -14, 16, 1);
  p.bezierCurveTo(14, 13, 8, 23, -1, 20);
  p.bezierCurveTo(-8, 17, -9, -10, -6, -17);
  g.strokeStyle = INK; g.lineWidth = 11; g.stroke(p);
  g.fillStyle = '#FBE3D6'; g.fill(p);
  g.strokeStyle = NOSE; g.lineWidth = 3.6;
  g.beginPath(); g.moveTo(1, -10); g.bezierCurveTo(11, -13, 12, 1, 5, 7); g.quadraticCurveTo(2, 10, 4, 12); g.stroke();
  g.restore();
}
function faceShade(g: G, face: Path2D, side: 1 | -1) {
  g.save();
  g.clip(face);
  const m = g.getTransform(), px = Math.hypot(m.a, m.b);
  const p = new Path2D();
  p.rect(-105, -95, 210, 200);
  const inner = new Path2D();
  inner.addPath(face, new DOMMatrix([0.985, 0, 0, 0.97, -13 * side, -9]));
  p.addPath(inner);
  g.filter = `blur(${(3.2 * px).toFixed(2)}px)`;
  g.fillStyle = SHADE; g.fill(p, 'evenodd');
  g.restore();
}

function cheek(g: G, x: number, y: number, r: number, a: number) {
  g.save();
  g.translate(x, y); g.scale(1, 0.68);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  gr.addColorStop(0, `rgba(242,128,122,${a})`); gr.addColorStop(0.55, `rgba(242,128,122,${a * 0.6})`); gr.addColorStop(1, 'rgba(242,128,122,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ------------------------------------------------------------------ features
type EyeKind = 'open' | 'oval' | 'arc' | 'shut' | 'squeeze' | 'round';
type MouthKind = FaceName;
interface Look {
  eye: EyeKind; lid?: number; size?: number; look?: P; low?: number;   // lid 0..1, low = cheek pushing the lower lid up
  by?: number; in?: number; arch?: number;                             // brows: lower(+)/raise(-), inner end up(+), arch
  blush?: number;
}
const FACES: Record<FaceName, Look> = {
  calm: { eye: 'open', lid: 0.02, by: -3, arch: 2.5 },
  smile: { eye: 'open', lid: 0.02, low: 0.5, by: -4.5, arch: 3, blush: 0.14 },
  grin: { eye: 'open', lid: 0.04, low: 0.45, by: -4, arch: 2, blush: 0.08 },
  laugh: { eye: 'arc', by: -7, arch: 3, blush: 0.12 },
  joy: { eye: 'oval', size: 1.12, by: -9, arch: 4, blush: 0.1 },
  sigh: { eye: 'open', lid: 0.45, look: [0, -0.9], by: -3, in: 9 },
  tired: { eye: 'open', lid: 0.55, look: [0, -0.2], by: 2, in: 3 },
  notbad: { eye: 'open', lid: 0.22, look: [0.85, 0.85], by: -9, arch: 2 },
  scrunch: { eye: 'squeeze', by: 4, in: -5 },
  proud: { eye: 'arc', by: -5, arch: 1, blush: 0.08 },
  focus: { eye: 'open', lid: 0.2, by: 4, in: -6 },
  startled: { eye: 'round', by: -13, arch: 5 },
  sleepy: { eye: 'open', lid: 0.72, low: 0.3, by: -2, in: 2, blush: 0.04 },
  yawn: { eye: 'shut', by: -8, in: 5, arch: 2 },
  hopeful: { eye: 'oval', size: 1, look: [0, 0.3], by: -7, in: 12 },
  effort: { eye: 'squeeze', by: 5, in: -8, blush: 0.15 },
  think: { eye: 'open', lid: 0.08, look: [-0.7, 1], by: -4, in: -1 },
  pant: { eye: 'open', lid: 0.28, by: -8, in: 10, blush: 0.18 },
};
const EYE_Y = -1.5, EYE_X = 31;

function stroke(g: G, col: string, w: number, draw: () => void) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); draw(); g.stroke(); }

function brow(g: G, side: 1 | -1, f: Look, extra: number, name: FaceName) {
  const one = name === 'think' && side === 1 ? -6 : 0;
  const y = -20 + (f.by ?? 0) * 0.85 - extra + one, inner = f.in ?? 0, arch = (f.arch ?? 0) * 0.8;
  g.save(); g.translate(side * EYE_X, y); g.scale(side, 1);      // x: -18 inner .. +19 outer
  const yi = 1.4 - inner * 0.8, yo = -0.4 + inner * 0.2;
  g.beginPath();
  g.moveTo(-18, yi - 4);
  g.bezierCurveTo(-7, yi - 5.6 - arch, 7, yo - 5.8 - arch, 20, yo - 1);
  g.quadraticCurveTo(21.5, yo + 1.8, 17, yo + 2);
  g.bezierCurveTo(6, yo + 2.2 - arch * 0.7, -6, yi + 3.6 - arch * 0.7, -16, yi + 5);
  g.quadraticCurveTo(-21, yi + 3.4, -18, yi - 4);
  g.fillStyle = '#231413'; g.fill();
  g.strokeStyle = '#231413'; g.lineWidth = 1.8; g.stroke();
  g.restore();
}

const dot = (g: G, col: string, x: number, y: number, r: number) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

function eye(g: G, side: 1 | -1, f: Look, blink: number, look: P) {
  g.save(); g.translate(side * EYE_X, EYE_Y); g.scale(side, 1);      // local x+ = outer corner
  const sz = f.size ?? 1, lx = look[0] * side, ly = -look[1];
  const shutLine = () => stroke(g, EYE, 4.8, () => { g.moveTo(-10.5, 0); g.quadraticCurveTo(0, 5, 10.5, 0); });
  if (f.eye === 'arc') {
    stroke(g, EYE, 5.4, () => { g.moveTo(-11, 3); g.quadraticCurveTo(0, -10, 11, 3); });
  } else if (f.eye === 'shut') {
    stroke(g, EYE, 5, () => { g.moveTo(-11, -1); g.quadraticCurveTo(0, 7, 11, -1); });
  } else if (f.eye === 'squeeze') {
    stroke(g, EYE, 6.2, () => { g.moveTo(-12, 3); g.quadraticCurveTo(-1, -5, 12, 0); });
    stroke(g, NOSE, 3, () => { g.moveTo(-9, -9); g.quadraticCurveTo(1, -13, 11, -10); g.moveTo(-8, 9); g.quadraticCurveTo(1, 12, 10, 9); });
  } else if (f.eye === 'round') {
    if (blink > 0.6) shutLine();
    else {
      g.beginPath(); g.ellipse(0, 0, 12, 12.5 * (1 - blink * 0.7), 0, 0, Math.PI * 2);
      g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = EYE; g.lineWidth = 4.2; g.stroke();
      dot(g, EYE, lx * 4, ly * 4, 4.4);
      dot(g, '#fff', lx * 4 - 1.5 * side, ly * 4 - 1.6, 1.4);
    }
  } else if (f.eye === 'oval') {
    if (blink > 0.9) shutLine();
    else {
      const k = 1 - blink;
      g.fillStyle = EYE; g.beginPath(); g.ellipse(lx * 2, ly * 2, 7.6 * sz, 10 * sz * k, 0, 0, Math.PI * 2); g.fill();
      if (k > 0.45) dot(g, '#fff', lx * 2 - 2.6 * side, ly * 2 - 3.6 * sz * k, 2.6);
    }
  } else {
    const k = clamp((f.lid ?? 0) + (1 - (f.lid ?? 0)) * blink), low = f.low ?? 0;
    if (k > 0.93) shutLine();
    else {
      // a flat-topped half oval under a straight lid line
      const top = -5.5, depth = 14.2 - low * 6, lid = top + k * depth * 0.82;
      const al = new Path2D();
      const bow = low > 0.25 ? 4.5 : 0;                      // smiling eyes: the lid line arches
      al.moveTo(-11, top); al.quadraticCurveTo(0, top - bow, 11, top);
      al.bezierCurveTo(11, top + depth * 1.32, -11, top + depth * 1.32, -11, top);
      const glance = Math.abs(look[0]) + Math.abs(look[1]) > 0.45;
      g.save();
      g.beginPath(); g.moveTo(-20, lid); g.lineTo(-11, lid); g.quadraticCurveTo(0, lid - bow, 11, lid); g.lineTo(20, lid); g.lineTo(20, 30); g.lineTo(-20, 30); g.closePath(); g.clip();
      if (glance) {
        g.fillStyle = '#FFFFFF'; g.fill(al);
        g.save(); g.clip(al); dot(g, EYE, lx * 5, lid + 4 + ly * 2.5, 6.6); g.restore();
        g.strokeStyle = EYE; g.lineWidth = 2; g.stroke(al);
      } else { g.fillStyle = EYE; g.fill(al); g.strokeStyle = EYE; g.lineWidth = 1.6; g.stroke(al); }
      dot(g, '#fff', (glance ? lx * 5 : 0) - 3 * side, lid + 3.4, k > 0.5 ? 1.7 : 2.3);
      g.restore();
      stroke(g, EYE, 3.8, () => { g.moveTo(-11.8, lid + (bow ? 0.4 : 0)); g.quadraticCurveTo(0, lid - bow - 0.3, 11.8, lid - 0.6); });
      if (low > 0.25) stroke(g, NOSE, 2.8, () => { g.moveTo(-9, top + depth + 4.5); g.quadraticCurveTo(0, top + depth + 0.5, 10, top + depth + 3); });   // the cheek pushing up
      else if (k > 0.4) stroke(g, NOSE, 2.2, () => { g.moveTo(-7, 12); g.quadraticCurveTo(0, 14, 8, 11); });
    }
  }
  g.restore();
}

function nose(g: G, name: FaceName) {
  stroke(g, NOSE, 4, () => { g.moveTo(2, 15); g.bezierCurveTo(4, 21, 10, 25, 6, 28); g.quadraticCurveTo(2, 30.5, -4, 28.5); });
  if (name === 'scrunch' || name === 'effort') {
    stroke(g, NOSE, 2.8, () => { g.moveTo(-9, 7); g.quadraticCurveTo(-4, 11, -8, 15); g.moveTo(-5, 1); g.quadraticCurveTo(0, -1, 5, 1); });
  }
}

function open(g: G, p: Path2D, opts: { teeth?: number; tongue?: P }) {
  g.strokeStyle = INK; g.lineWidth = 8.5; g.stroke(p);
  g.fillStyle = MOUTH; g.fill(p);
  g.save(); g.clip(p);
  if (opts.tongue) { g.fillStyle = TONGUE; g.beginPath(); g.ellipse(0, opts.tongue[1], opts.tongue[0], opts.tongue[0] * 0.55, 0, 0, Math.PI * 2); g.fill(); }
  if (opts.teeth !== undefined) { g.fillStyle = '#FFFDF8'; g.beginPath(); g.moveTo(-50, -30); g.lineTo(50, -30); g.lineTo(50, opts.teeth); g.quadraticCurveTo(0, opts.teeth + 4, -50, opts.teeth); g.closePath(); g.fill(); }
  g.restore();
}

function mouth(g: G, name: MouthKind) {
  g.save(); g.translate(0, 49);
  switch (name) {
    case 'calm':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, -0.5); g.bezierCurveTo(-7, 3, 7, 3, 17, -1); });
      break;
    case 'smile':
      stroke(g, INK, 5, () => { g.moveTo(-25, -4); g.bezierCurveTo(-13, 11, 13, 11, 26, -6); });
      break;
    case 'grin': {
      const p = new Path2D(); p.moveTo(-28, -5); p.quadraticCurveTo(0, 0, 28, -6); p.bezierCurveTo(22, 21, -22, 21, -28, -5); p.closePath();
      open(g, p, { teeth: 4.5, tongue: [15, 17] });
      break;
    }
    case 'laugh': {
      const p = new Path2D(); p.moveTo(-30, -8); p.quadraticCurveTo(0, -2, 30, -8); p.bezierCurveTo(28, 31, -28, 31, -30, -8); p.closePath();
      open(g, p, { teeth: 2, tongue: [20, 21] });
      break;
    }
    case 'joy': {
      const p = new Path2D(); p.moveTo(-31, -6); p.bezierCurveTo(-12, -1, 12, -1, 31, -6); p.bezierCurveTo(23, 23, -23, 23, -31, -6); p.closePath();
      open(g, p, { teeth: 3.5, tongue: [18, 18] });
      break;
    }
    case 'sigh': {
      const p = new Path2D(); p.ellipse(13, 2, 7, 5.5, -0.25, 0, Math.PI * 2);
      open(g, p, {});
      stroke(g, INK, 3.6, () => { g.moveTo(-10, 2); g.quadraticCurveTo(-2, -1, 5, 1); });
      stroke(g, '#A99AA6', 3.2, () => { g.moveTo(28, 3); g.quadraticCurveTo(36, 1, 42, 5); g.moveTo(26, 11); g.quadraticCurveTo(32, 12, 36, 17); });
      break;
    }
    case 'tired':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, 4); g.bezierCurveTo(-8, -2, 4, 4, 17, 2); });
      break;
    case 'notbad':
      stroke(g, INK, 5.2, () => { g.moveTo(-25, 5); g.bezierCurveTo(-17, -6, -8, -3, 0, -2); g.bezierCurveTo(8, -3, 17, -6, 25, 5); });
      stroke(g, INK, 3, () => { g.moveTo(-28, 3); g.lineTo(-23, 8); g.moveTo(28, 3); g.lineTo(23, 8); });
      stroke(g, NOSE, 3.4, () => { g.moveTo(-12, 15); g.quadraticCurveTo(0, 8, 12, 15); });
      break;
    case 'scrunch':
      stroke(g, INK, 5.6, () => { g.moveTo(-23, 2); g.bezierCurveTo(-14, -6, -6, 2, 0, -1); g.bezierCurveTo(6, 2, 14, -6, 23, 2); });
      stroke(g, NOSE, 3, () => { g.moveTo(-28, -4); g.quadraticCurveTo(-31, 2, -27, 8); g.moveTo(28, -4); g.quadraticCurveTo(31, 2, 27, 8); g.moveTo(-10, 13); g.quadraticCurveTo(0, 9, 10, 13); });
      break;
    case 'proud':
      stroke(g, INK, 4.8, () => { g.moveTo(-19, 0); g.bezierCurveTo(-8, 7, 10, 7, 22, -6); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(23, -12); g.quadraticCurveTo(28, -8, 27, -2); });
      break;
    case 'focus':
      stroke(g, INK, 5, () => { g.moveTo(-10, 2); g.quadraticCurveTo(2, -1, 13, 2); });
      break;
    case 'startled': {
      const p = new Path2D(); p.ellipse(0, 4, 7.5, 9, 0, 0, Math.PI * 2); open(g, p, {});
      break;
    }
    case 'sleepy':
      stroke(g, INK, 4.6, () => { g.moveTo(-17, -1); g.bezierCurveTo(-7, 6, 8, 6, 18, -3); });
      break;
    case 'yawn': {
      const p = new Path2D(); p.ellipse(-1, 3, 15, 18, 0, 0, Math.PI * 2);
      open(g, p, { teeth: -9, tongue: [13, 20] });
      break;
    }
    case 'hopeful':
      stroke(g, INK, 4.6, () => { g.moveTo(-14, -1); g.bezierCurveTo(-6, 7, 6, 7, 14, -1); });
      break;
    case 'effort': {
      const p = new Path2D(); p.moveTo(-26, -4); p.quadraticCurveTo(0, -8, 26, -4); p.quadraticCurveTo(30, 5, 23, 11); p.quadraticCurveTo(0, 8, -23, 11); p.quadraticCurveTo(-30, 5, -26, -4); p.closePath();
      g.strokeStyle = INK; g.lineWidth = 9; g.stroke(p); g.fillStyle = '#FFFDF8'; g.fill(p);
      stroke(g, INK, 2.6, () => { g.moveTo(-26, 3); g.quadraticCurveTo(0, 0, 26, 3); for (const x of [-13, 0, 13]) { g.moveTo(x, -5); g.lineTo(x, 9); } });
      break;
    }
    case 'think':
      stroke(g, INK, 4.8, () => { g.moveTo(-1, 3); g.bezierCurveTo(7, 0, 14, 2, 22, -4); });
      stroke(g, NOSE, 2.8, () => { g.moveTo(26, -7); g.quadraticCurveTo(29, -3, 27, 2); });
      break;
    case 'pant': {
      const p = new Path2D(); p.moveTo(-14, -3); p.quadraticCurveTo(0, -7, 14, -3); p.bezierCurveTo(20, 18, -20, 18, -14, -3); p.closePath();
      open(g, p, {});
      const t = new Path2D(); t.moveTo(-9, 7); t.quadraticCurveTo(0, 3, 9, 7); t.bezierCurveTo(12, 23, -12, 23, -9, 7); t.closePath();
      g.strokeStyle = INK; g.lineWidth = 5; g.stroke(t); g.fillStyle = TONGUE; g.fill(t);
      stroke(g, '#C9535E', 2.4, () => { g.moveTo(0, 8); g.lineTo(0, 16); });
      break;
    }
  }
  g.restore();
}
function drop(g: G, x: number, y: number, k: number) {
  g.save(); g.translate(x, y); g.scale(k, k); g.rotate(0.18);
  const p = new Path2D(); p.moveTo(0, -16); p.bezierCurveTo(3, -8, 10, 0, 9, 6); p.bezierCurveTo(8, 17, -8, 17, -9, 6); p.bezierCurveTo(-10, 0, -3, -8, 0, -16); p.closePath();
  g.strokeStyle = INK; g.lineWidth = 7; g.stroke(p); g.fillStyle = '#A9DCF5'; g.fill(p);
  stroke(g, '#FFFFFF', 3, () => { g.moveTo(-4, 4); g.quadraticCurveTo(-4, 9, 0, 10); });
  g.restore();
}

export function drawHead(g: G, s: HeroSpec): void {
  const d = dyn(s);
  const turn = clamp(s.pose?.turn ?? 0, -1, 1), side = s.shade ?? 1;
  const name: FaceName = s.face?.name ?? 'calm', f = FACES[name] ?? FACES.calm;
  const blink = clamp(s.face?.blink ?? 0), extra = s.face?.brow ?? 0;
  const lk = s.face?.look ?? [0, 0];
  const base = f.look ?? [0, 0];
  const look: P = [clamp(base[0] + lk[0], -1, 1), clamp(base[1] + lk[1], -1, 1)];
  const blush = (f.blush ?? 0) + (s.face?.blush ?? 0) * 0.5;

  g.save(); prep(g);
  const onFace = (e: 1 | -1) => -turn * e > 0.3;
  for (const e of [-1, 1] as const) if (!onFace(e)) ear(g, e, turn);

  const face = facePath(turn);
  g.strokeStyle = INK; g.lineWidth = OUT * 2;
  g.stroke(face);
  g.save(); g.translate(0, 3); g.lineWidth = OUT * 1.7; g.stroke(face); g.restore();   // heavier underneath
  g.fillStyle = SKIN; g.fill(face);
  faceShade(g, face, side);

  g.save(); g.clip(face);
  const fx = turn * 24, sx = 1 - 0.13 * Math.abs(turn);
  const lift = name === 'smile' || name === 'grin' || name === 'laugh' || name === 'joy' || name === 'proud' ? -3 : 0;
  for (const e of [-1, 1]) cheek(g, fx + e * 50 * sx, 31 + lift, 20, clamp(0.17 + blush * 0.4, 0, 0.55));
  g.restore();

  for (const e of [-1, 1] as const) if (onFace(e)) ear(g, e, turn);

  // features slide across the face with the turn
  g.save();
  g.translate(fx, name === 'proud' ? -4 : name === 'sigh' || name === 'tired' ? 2 : 0);
  g.scale(sx, 1);
  eye(g, -1, f, blink, look); eye(g, 1, f, blink, look);
  g.save(); g.translate(turn * 3, 0); nose(g, name); g.restore();
  mouth(g, name);
  g.fillStyle = '#4A2A24'; g.beginPath(); g.arc(38, 51, 2.8, 0, Math.PI * 2); g.fill();   // the mole
  g.restore();

  drawHairFront(g, d);

  // brows sit over any stray lock: they carry the expression
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  brow(g, -1, f, extra, name); brow(g, 1, f, extra, name);
  g.restore();

  const sweat = clamp(s.sweat ?? 0);
  if (sweat > 0.02) {
    drop(g, 68 + turn * 6, -22 + sweat * 12, 0.55 + 0.45 * sweat);
    if (sweat > 0.5) drop(g, -70 + turn * 6, -6 + sweat * 8, (sweat - 0.5) * 1.3 + 0.25);
  }
  g.restore();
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
