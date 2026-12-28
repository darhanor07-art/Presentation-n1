// Every head of the division and of home: the shared face kit plus hair, moustaches, wrinkles and hats. Head space: origin at the head centre, x right,
// y DOWN; skull top -69, chin 80. Grown heads are later painted 0.90 about the chin (see figure.ts). turn -1..1 slides what is near the lens.
import type { Mimic, PersonSpec } from '../types';
import { INK, OUT, SKIN, clamp, ear, facePath, stroke, type G, type P } from './face';
import { contour, drawMimic, mimicOf, skinOf, tone, type Build, type MStyle } from './mimic';

export type HatKind = 'none' | 'ushanka' | 'ushankaDown' | 'pilotka' | 'helmet' | 'cap' | 'capGoggles' | 'tymaq' | 'kimeshek' | 'peaked' | 'takiya' | 'brim';
export interface Man {
  hat: HatKind; tip?: number;                    // hat tipped, radians
  hair?: [string, string, string];               // main, dark, glint
  wide?: [number, number];                       // head shape
  brow?: string; browW?: number; arch?: number; eye?: number;
  mous?: 0 | 1 | 2 | 3;                          // 1 short, 2 drooping, 3 thin young
  grey?: boolean;                                // grey moustache and stubble
  stubble?: number; lines?: number; scar?: boolean; glasses?: boolean; bandage?: boolean; high?: boolean;   // high: bandage clear of the brows
  beard?: boolean;                               // the old man's white beard
  woman?: boolean; old?: boolean;
  dim?: boolean;                                 // shades: no features
  build?: Build;                                 // bones, nose, eyes, skin and temperament (mimic.ts)
}

export const HAIR: [string, string, string] = ['#211719', '#0F0A0C', '#54424C'];
export const GREY: [string, string, string] = ['#A8A4AB', '#76717C', '#E2DFE5'];
export const SALT: [string, string, string] = ['#57505A', '#332D36', '#A8A2AE'];
const FUR: [string, string, string] = ['#97929A', '#6C6772', '#C2BEC6'];
const FOX: [string, string, string] = ['#C06A2E', '#8A431C', '#EDA45C'];
export const STAR = '#D63A30';

export const shape = (d: (p: Path2D) => void) => { const p = new Path2D(); d(p); return p; };
export function ink(g: G, p: Path2D, col: string, w = 4.4) { g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = w * 2; g.stroke(p); g.save(); g.translate(0, 1.6); g.stroke(p); g.restore(); g.fillStyle = col; g.fill(p); }
const inside = (g: G, p: Path2D, f: () => void) => { g.save(); g.clip(p); f(); g.restore(); };
export const quad = (g: G, col: string, w: number, a: P, c: P, b: P) => stroke(g, col, w, () => { g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]); });
const hsh = (i: number, n = 1) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
/** the baked side shade of anything on the head: the half away from the light */
function sideShade(g: G, p: Path2D, side: number, d = 14) {
  g.save(); g.clip(p);
  const q = new Path2D(); q.rect(-300, -300, 600, 600); q.addPath(p, new DOMMatrix().translate(-side * d, -d * 0.55));
  g.fillStyle = 'rgba(48,22,82,0.22)'; g.fill(q, 'evenodd'); g.restore();
}
/** a soft outline of little tufts round a closed list of points: fur */
function furPath(pts: P[], bump = 3.2, step = 13): Path2D {
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  let cx = 0, cy = 0; for (const q of pts) { cx += q[0] / pts.length; cy += q[1] / pts.length; }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / step));
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, v = (j + 1) / n, mx = a[0] + (b[0] - a[0]) * u, my = a[1] + (b[1] - a[1]) * u;
      const L = Math.hypot(mx - cx, my - cy) || 1, h = bump * (0.7 + hsh(i * 17 + j, 3) * 0.7);
      p.quadraticCurveTo(mx + (mx - cx) / L * h * 2, my + (my - cy) / L * h * 2, a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v);
    }
  }
  p.closePath(); return p;
}
/** fur inside a shape: short curved strokes, dark and light */
function furTex(g: G, p: Path2D, x0: number, y0: number, x1: number, y1: number, col: [string, string, string], n: number, seed = 1) {
  inside(g, p, () => {
    for (let i = 0; i < n; i++) {
      const x = x0 + hsh(i, seed) * (x1 - x0), y = y0 + hsh(i, seed + 1) * (y1 - y0), l = 5 + hsh(i, seed + 2) * 5, a = (x / 90) * 0.9 + (hsh(i, seed + 3) - 0.5) * 0.7;
      quad(g, i % 3 ? col[1] : col[2], i % 3 ? 2.2 : 1.8, [x, y], [x + Math.sin(a) * l * 0.3 + 2, y + l * 0.5], [x + Math.sin(a) * l, y + l * 0.8]);
    }
  });
}
export function star(g: G, x: number, y: number, r: number, squash = 1) {
  const p = new Path2D();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; const X = x + Math.cos(a) * q * squash, Y = y + Math.sin(a) * q; if (i) p.lineTo(X, Y); else p.moveTo(X, Y); }
  p.closePath();
  g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = r * 0.55; g.stroke(p); g.fillStyle = STAR; g.fill(p);
  stroke(g, '#F7837A', r * 0.14, () => { g.moveTo(x - r * 0.3 * squash, y - r * 0.2); g.lineTo(x, y - r * 0.68); });
  stroke(g, '#8F1D1C', r * 0.14, () => { g.moveTo(x, y); g.lineTo(x + r * 0.36 * squash, y + r * 0.5); g.moveTo(x, y); g.lineTo(x + r * 0.62 * squash, y - r * 0.18); });
}

// ------------------------------------------------------------------ head shape, hair
export const pathFor = (m: Man) => (turn: number) => {
  const w = m.wide ?? [0.98, 1], q = new Path2D(); q.addPath(facePath(turn), new DOMMatrix().scale(w[0], w[1])); return q;
};
/** short cropped hair at the temples, below whatever he wears */
function temples(g: G, col: [string, string, string], turn: number, long = 0) {
  for (const e of [-1, 1]) {
    const far = Math.max(0, turn * e), near = Math.max(0, -turn * e);
    if (far > 0.8) continue;
    g.save(); g.translate(e * (-far * 8 - near * 14) + turn * 4, 0); g.scale(e, 1);
    const p = shape(q => { q.moveTo(50, -54); q.quadraticCurveTo(78, -46, 76, -22); q.quadraticCurveTo(76, -6, 71, 4 + long); q.quadraticCurveTo(68, -10, 63, -10); q.quadraticCurveTo(64, -30, 48, -42); q.closePath(); });
    ink(g, p, col[0], 3.2);
    quad(g, col[2], 2.2, [66, -40], [71, -26], [70, -14]);
    g.restore();
  }
}
/** bare head: a young man's crop over the forehead */
function crop(g: G, col: [string, string, string], turn: number, wind: number, ph: number) {
  g.save(); g.translate(turn * 8, 0);
  const f = wind * (7 + Math.sin(ph) * 3);
  const p = shape(q => {
    q.moveTo(-75, -12); q.bezierCurveTo(-86, -66, -50, -88, 0, -87); q.bezierCurveTo(52, -89, 85, -64, 75, -12);
    q.quadraticCurveTo(68, -30, 60, -38); q.quadraticCurveTo(52, -46, 40 - f, -45); q.quadraticCurveTo(26, -50, 14 - f, -40); q.quadraticCurveTo(10, -50, -8, -49);
    q.quadraticCurveTo(-22, -52, -34 - f, -42); q.quadraticCurveTo(-38, -50, -54, -44); q.quadraticCurveTo(-68, -34, -75, -12); q.closePath();
  });
  ink(g, p, col[0], 4);
  for (const [a, c, b] of [[[-52, -56], [-36, -76], [-8, -78]], [[0, -62], [18, -76], [44, -70]], [[30, -56], [48, -60], [60, -46]]] as P[][]) quad(g, col[2], 2.8, a, c, b);
  g.restore();
}

// ------------------------------------------------------------------ hats (front view and three-quarter)
function tie(g: G, x: number, y: number, e: number, wind: number, ph: number) {
  const sw = Math.sin(ph + e) * 5, ex = x + e * (10 + wind * 16) + sw, ey = y + 46 - wind * 30 + sw * 0.6;
  for (const [w, c] of [[6.4, INK], [2.8, '#C9C4CC']] as [number, string][]) quad(g, c, w, [x, y], [x + e * (20 + wind * 8), y + 24 - wind * 12], [ex, ey]);
  ink(g, shape(q => q.ellipse(ex, ey, 3.4, 5, 0.3, 0, 7)), '#C9C4CC', 2.2);
}
function ushanka(g: G, turn: number, sh: number, wind: number, ph: number, down: boolean, col = FUR) {
  const t = turn * 6, sx = turn * 24;
  if (down) {
    for (const e of [-1, 1]) {
      if (turn * e > 0.75) continue;
      const n = Math.max(0, -turn * e) * 16;
      g.save(); g.translate(-e * n + t, 0); g.scale(e, 1);
      const p = furPath([[54, -40], [86, -30], [88, 20], [80, 50], [66, 52], [58, 22], [56, -8]], 2.8);
      ink(g, p, col[0]); furTex(g, p, 50, -40, 90, 54, col, 26, 7 + e); sideShade(g, p, sh * e, 10);
      for (const [w, c] of [[6, INK], [2.6, '#C9C4CC']] as [number, string][]) quad(g, c, w, [72, 50], [76 - wind * 14, 66], [68 - wind * 30 + Math.sin(ph + e) * 4, 82]);
      g.restore();
    }
  }
  // crown
  const crown = furPath([[-80 + t, -30], [-83 + t, -64], [-62 + t, -96], [-24 + t, -108], [24 + t, -108], [62 + t, -96], [83 + t, -64], [80 + t, -30], [56 + t, -46], [t, -52], [-56 + t, -46]], 3);
  ink(g, crown, col[1], 4.8); furTex(g, crown, -82, -110, 82, -34, [col[1], '#4E4A56', col[0]], 60, 3); sideShade(g, crown, sh);
  // the ear flaps, turned up and tied on top
  if (!down) for (const e of [-1, 1]) {
    const far = Math.max(0, turn * e);
    if (far > 0.85) continue;
    g.save(); g.translate(t + turn * 8 * (turn * e < 0 ? -1 : 0.3), 0); g.scale(e * (1 - far * 0.45), 1);
    const p = furPath([[46, -48], [68, -40], [87, -30], [91, -52], [80, -80], [52, -98], [42, -88]], 2.8);
    ink(g, p, col[0], 4); furTex(g, p, 40, -100, 92, -30, col, 26, 11 + e); sideShade(g, p, sh * e, 9);
    g.restore();
  }
  // the front flap turned up, with the star
  const fx = sx * 0.8, k = 1 - 0.18 * Math.abs(turn);
  const flap = furPath([[fx - 52 * k, -46], [fx - 57 * k, -74], [fx - 40 * k, -90], [fx, -94], [fx + 40 * k, -90], [fx + 57 * k, -74], [fx + 52 * k, -46], [fx + 22, -52], [fx - 22, -52]], 2.6, 12);
  ink(g, flap, col[0], 4.2); furTex(g, flap, fx - 56, -94, fx + 56, -46, col, 44, 21);
  inside(g, flap, () => { g.fillStyle = 'rgba(255,250,255,0.16)'; g.beginPath(); g.ellipse(fx - sh * 16, -82, 34, 13, 0, 0, 7); g.fill(); });
  sideShade(g, flap, sh, 10);
  star(g, fx + turn * 5, -70, 14, k);
  // tie strings: one hangs loose
  if (!down) {
    if (turn < 0.75) tie(g, 80 + t - Math.max(0, turn) * 10, -34, 1, wind, ph);
    if (turn > 0.4) tie(g, -66 + t, -34, -1, wind * 0.8, ph + 2);
    else { for (const [w, c] of [[6, INK], [2.6, '#C9C4CC']] as [number, string][]) quad(g, c, w, [-80 + t, -34], [-92 - wind * 10, -24 - wind * 6], [-86 - wind * 22 + Math.sin(ph) * 3, -10 - wind * 14]); }
    // the bow on the crown
    for (const e of [-1, 1]) ink(g, shape(q => q.ellipse(t + e * 9, -108, 8, 4.4, e * 0.4, 0, 7)), '#B7B1BC', 2.6);
    ink(g, shape(q => q.arc(t, -106, 3.6, 0, 7)), '#B7B1BC', 2.6);
  }
}
const KHAKI = '#8C8050';
function pilotka(g: G, turn: number, sh: number) {
  const t = turn * 9;
  const p = shape(q => { q.moveTo(-76 + t, -34); q.quadraticCurveTo(-72, -82, -30 + t, -92); q.quadraticCurveTo(t, -84, 34 + t, -100); q.quadraticCurveTo(76, -82, 76 + t, -34); q.quadraticCurveTo(40, -50, t, -48); q.quadraticCurveTo(-40, -50, -76 + t, -34); q.closePath(); });
  ink(g, p, KHAKI, 4.6);
  inside(g, p, () => { quad(g, '#635A36', 3.4, [-74 + t, -52], [t, -76], [78 + t, -56]); quad(g, '#B5AA74', 2, [-58 + t, -72], [-30 + t, -86], [t, -76]); });
  sideShade(g, p, sh);
  star(g, turn * 26, -62, 11, 1 - 0.2 * Math.abs(turn));
}
function helmet(g: G, turn: number, sh: number, col = '#667055', badge = true) {
  const t = turn * 10;
  const p = shape(q => { q.moveTo(-90 + t, -24); q.quadraticCurveTo(-78 + t, -34, -76 + t, -52); q.bezierCurveTo(-70 + t, -118, 70 + t, -118, 76 + t, -52); q.quadraticCurveTo(78 + t, -34, 90 + t, -24); q.quadraticCurveTo(56, -46, t, -46); q.quadraticCurveTo(-56, -46, -90 + t, -24); q.closePath(); });
  ink(g, p, col, 5);
  inside(g, p, () => { quad(g, 'rgba(255,252,230,0.35)', 7, [-56 + t, -66], [-40 + t, -94], [-8 + t, -102]); quad(g, '#444C38', 3, [-80 + t, -44], [t, -62], [80 + t, -44]); });
  sideShade(g, p, sh, 18);
  if (badge) star(g, turn * 30, -74, 13, 1 - 0.2 * Math.abs(turn));
}
function cap(g: G, turn: number, sh: number, col: string, goggles: boolean, glass = '#A9D2DE') {
  const t = turn * 8;
  const p = shape(q => { q.moveTo(-76 + t, -36); q.bezierCurveTo(-98 + t, -92, -40 + t, -108, t, -104); q.bezierCurveTo(48 + t, -108, 98 + t, -90, 76 + t, -36); q.quadraticCurveTo(t, -58, -76 + t, -36); q.closePath(); });
  ink(g, p, col, 4.8); inside(g, p, () => quad(g, 'rgba(20,10,30,0.4)', 3, [-70 + t, -60], [t, -92], [72 + t, -60])); sideShade(g, p, sh);
  const peak = shape(q => { q.moveTo(-54 + turn * 26, -44); q.quadraticCurveTo(turn * 34, -62, 54 + turn * 26, -44); q.quadraticCurveTo(turn * 34, -34, -54 + turn * 26, -44); q.closePath(); });
  ink(g, peak, '#3A3038', 3.8);
  if (goggles) {
    quad(g, INK, 10, [-78 + t, -56], [t, -84], [78 + t, -56]); quad(g, '#6A4A30', 5, [-78 + t, -56], [t, -84], [78 + t, -56]);
    for (const e of [-1, 1]) {
      const x = turn * 26 + e * 27 * (1 - 0.15 * Math.abs(turn));
      ink(g, shape(q => q.ellipse(x, -73, 20, 15, e * 0.1, 0, 7)), '#A67C45', 3.4);
      ink(g, shape(q => q.ellipse(x, -73, 13, 9.5, e * 0.1, 0, 7)), glass, 2.4);
      quad(g, '#fff', 3, [x - 8, -74], [x - 5, -80], [x + 2, -80]);
    }
  }
}
/** the peaked cap of the man in the car: a tall crown, a black peak, nothing on it */
function peaked(g: G, turn: number) {
  const t = turn * 8;
  const p = shape(q => { q.moveTo(-70 + t, -40); q.quadraticCurveTo(-90 + t, -62, -88 + t, -84); q.quadraticCurveTo(-60 + t, -122, 8 + t, -118); q.quadraticCurveTo(74 + t, -112, 88 + t, -78); q.quadraticCurveTo(88 + t, -58, 70 + t, -40); q.quadraticCurveTo(t, -58, -70 + t, -40); q.closePath(); });
  ink(g, p, '#241E2B', 4.8);
  quad(g, '#4A4258', 3, [-68 + t, -54], [t, -72], [68 + t, -54]);
  const peak = shape(q => { q.moveTo(-68 + turn * 24, -42); q.quadraticCurveTo(turn * 30, -60, 68 + turn * 24, -42); q.quadraticCurveTo(turn * 34, -18, -68 + turn * 24, -42); q.closePath(); });
  ink(g, peak, '#15111B', 3.6);
  quad(g, '#6E6684', 2.6, [-44 + turn * 26, -40], [turn * 30, -34], [30 + turn * 26, -36]);
}
function tymaq(g: G, turn: number, sh: number, wind: number, ph: number) {
  const t = turn * 7;
  // the ear flaps hang to the jaw
  for (const e of [-1, 1]) {
    if (turn * e > 0.75) continue;
    g.save(); g.translate(t - e * Math.max(0, -turn * e) * 18, 0); g.scale(e, 1);
    const sw = Math.sin(ph + e) * 3 - wind * 8;
    const p = furPath([[52, -44], [88, -36], [98, 4], [94 + sw, 44], [78 + sw, 56], [66, 28], [60, -10]], 3.8);
    ink(g, p, FOX[0]); furTex(g, p, 52, -44, 98, 56, FOX, 30, 31 + e); sideShade(g, p, sh * e, 11);
    g.restore();
  }
  // the crown of dark cloth with its seams, then the fur brim
  const top = shape(q => { q.moveTo(-60 + t, -66); q.bezierCurveTo(-54 + t, -124, -16 + t, -142, t, -144); q.bezierCurveTo(16 + t, -142, 54 + t, -124, 60 + t, -66); q.closePath(); });
  ink(g, top, '#2F5560', 4.6);
  inside(g, top, () => { for (const x of [-34, 0, 34]) quad(g, '#D9A84A', 2.6, [t, -142], [t + x * 0.8, -112], [t + x, -68]); });
  sideShade(g, top, sh);
  ink(g, shape(q => q.arc(t, -145, 6, 0, 7)), '#D9A84A', 2.8);
  const brim = furPath([[-88 + t, -40], [-80 + t, -78], [-42 + t, -90], [t, -92], [42 + t, -90], [80 + t, -78], [88 + t, -40], [52 + t, -48], [t, -50], [-52 + t, -48]], 4.6);
  ink(g, brim, FOX[0], 4.6); furTex(g, brim, -90, -92, 90, -40, FOX, 64, 41); sideShade(g, brim, sh);
}
function takiya(g: G, turn: number, sh: number) {
  const t = turn * 8;
  const p = shape(q => { q.moveTo(-64 + t, -50); q.quadraticCurveTo(-58 + t, -100, t, -100); q.quadraticCurveTo(58 + t, -100, 64 + t, -50); q.quadraticCurveTo(t, -66, -64 + t, -50); q.closePath(); });
  ink(g, p, '#3A4763', 4.6); inside(g, p, () => { for (let x = -48; x <= 48; x += 24) star(g, x + t, -72, 0); quad(g, '#E5D8B8', 3, [-64 + t, -58], [t, -75], [64 + t, -58]); }); sideShade(g, p, sh);
}
function brim(g: G, turn: number, sh: number) {
  const t = turn * 8;
  ink(g, shape(q => q.ellipse(t, -48, 96, 15, 0, 0, 7)), '#4A3E48', 4.6);
  const p = shape(q => { q.moveTo(-66 + t, -50); q.quadraticCurveTo(-62 + t, -108, -22 + t, -104); q.quadraticCurveTo(t, -94, 22 + t, -104); q.quadraticCurveTo(62 + t, -108, 66 + t, -50); q.quadraticCurveTo(t, -38, -66 + t, -50); q.closePath(); });
  ink(g, p, '#5A4C56', 4.6); inside(g, p, () => quad(g, '#2A2028', 11, [-70 + t, -58], [t, -46], [70 + t, -58])); sideShade(g, p, sh);
}

// ------------------------------------------------------------------ the mother's kimeshek
const CLOTH_W = '#F6F2EA', STITCH = '#B5493C';
/** the white cloth that falls from the head over the shoulders and breast; `front` cuts the opening for the face */
export function kimeshek(g: G, turn: number, sh: number, back: boolean, wind: number) {
  const t = turn * 8, w = wind * 10;
  const outer = shape(q => {
    q.moveTo(t, -108); q.bezierCurveTo(-58 + t, -112, -97 + t, -70, -93 + t, -6); q.bezierCurveTo(-90, 36, -88 - w, 66, -94 - w, 88);
    q.quadraticCurveTo(-54, 112, -18 + t, 122); q.quadraticCurveTo(t, 136, 20 + t, 122); q.quadraticCurveTo(56, 112, 90 - w, 88);
    q.bezierCurveTo(84, 66, 90 + t, 36, 93 + t, -6); q.bezierCurveTo(97 + t, -70, 58 + t, -112, t, -108); q.closePath();
  });
  const hole = shape(q => { const x = turn * 22, k = 1 - 0.1 * Math.abs(turn); q.moveTo(x, -50); q.bezierCurveTo(x + 46 * k, -52, x + 66 * k, -28, x + 65 * k, 14); q.bezierCurveTo(x + 64 * k, 60, x + 34 * k, 86, x, 87); q.bezierCurveTo(x - 34 * k, 86, x - 64 * k, 60, x - 65 * k, 14); q.bezierCurveTo(x - 66 * k, -28, x - 46 * k, -52, x, -50); q.closePath(); });
  const all = new Path2D(); all.addPath(outer); if (!back) all.addPath(hole);
  g.strokeStyle = INK; g.lineJoin = 'round'; g.lineWidth = 10; g.stroke(outer);
  g.fillStyle = CLOTH_W; g.fill(all, 'evenodd');
  g.save(); g.clip(all, 'evenodd');
  for (const e of [-1, 1]) { quad(g, '#CFC8D4', 3.4, [e * 76 + t, -20], [e * 66, 46], [e * 76, 94]); quad(g, '#CFC8D4', 3, [e * 50 + t, 90], [e * 36, 102], [e * 42, 116]); }
  if (back) { quad(g, '#CFC8D4', 3.6, [-6, -60], [-14, 40], [-2, 140]); quad(g, '#CFC8D4', 3, [-70, -40], [0, -10], [70, -40]); }
  sideShade(g, outer, sh, 22);
  // the stitched edge along the hem
  stroke(g, STITCH, 3.4, () => { g.setLineDash([7, 5]); g.moveTo(-86 - w, 82); g.quadraticCurveTo(-52, 101, -18 + t, 112); g.quadraticCurveTo(t, 125, 20 + t, 112); g.quadraticCurveTo(54, 101, 82 - w, 82); });
  g.setLineDash([]);
  g.restore();
  if (!back) {
    g.strokeStyle = INK; g.lineWidth = 7; g.stroke(hole);
    g.save(); g.clip(outer); g.save(); g.clip(all, 'evenodd');
    g.strokeStyle = STITCH; g.lineWidth = 16; g.setLineDash([3, 6]); g.stroke(hole); g.setLineDash([]); g.restore(); g.restore();
  }
  // the turban wound on top
  const wrap = shape(q => { q.moveTo(-84 + t, -48); q.bezierCurveTo(-92 + t, -108, -40 + t, -132, t, -131); q.bezierCurveTo(44 + t, -132, 92 + t, -106, 84 + t, -48); q.quadraticCurveTo(t, back ? -36 : -78, -84 + t, -48); q.closePath(); });
  ink(g, wrap, CLOTH_W, 4.6);
  inside(g, wrap, () => { quad(g, '#CFC8D4', 3.4, [-80 + t, -68], [t, -112], [82 + t, -80]); quad(g, '#CFC8D4', 3, [-60 + t, -104], [t + 6, -96], [66 + t, -58]); });
  sideShade(g, wrap, sh, 16);
}

// ------------------------------------------------------------------ faces
function moustache(g: G, m: Man, x: number, y: number) {
  if (!m.mous) return;
  const col = m.grey ? GREY : HAIR;
  g.save(); g.translate(x, 0);
  if (m.mous === 3) {                                            // a first moustache: a few soft strokes
    for (const e of [-1, 1]) quad(g, 'rgba(60,40,44,0.45)', 3, [e * 3, 39 + y], [e * 13, 36 + y], [e * 21, 42 + y]);
    g.restore(); return;
  }
  const d = m.mous === 2 ? 12 : 1;
  const p = shape(q => {
    q.moveTo(1, 34 + y); q.bezierCurveTo(14, 30 + y, 23, 36 + y, 27, 44 + y); q.quadraticCurveTo(31, 49 + y + d * 0.6, m.mous === 2 ? 32 : 36, 47 + y + d);
    q.bezierCurveTo(30, 52 + y + d, 18, 48 + y, 11, 43 + y); q.quadraticCurveTo(5, 40 + y, 0, 41 + y); q.quadraticCurveTo(-6, 40 + y, -12, 43 + y);
    q.bezierCurveTo(-19, 48 + y, -31, 52 + y + d, m.mous === 2 ? -33 : -37, 47 + y + d); q.quadraticCurveTo(-30, 49 + y + d * 0.6, -26, 44 + y); q.bezierCurveTo(-22, 36 + y, -12, 30 + y, 1, 34 + y); q.closePath();
  });
  ink(g, p, col[0], 2.2);
  quad(g, col[2], 1.8, [6, 36 + y], [17, 37 + y], [23, 44 + y]);
  g.restore();
}
function skinDetails(g: G, m: Man, grime: number, mm: Mimic) {
  if (m.stubble) {
    g.save(); g.translate(mm.jx, 34 - mm.jy); g.scale(1, 1 + mm.mo * 0.2); g.translate(0, -34);
    g.fillStyle = m.grey ? 'rgba(140,132,146,0.30)' : 'rgba(80,62,86,0.22)';
    g.beginPath(); g.moveTo(-62, 34); g.bezierCurveTo(-40, 58, -24, 34, 0, 35); g.bezierCurveTo(24, 34, 40, 58, 62, 34); g.bezierCurveTo(66, 70, 34, 86, 0, 84); g.bezierCurveTo(-34, 86, -66, 70, -62, 34); g.fill();
    g.fillStyle = m.grey ? '#8D8794' : '#4E3A46';
    for (let i = 0; i < Math.round(70 * m.stubble); i++) { const x = (hsh(i, 2) - 0.5) * 108, y = 56 + hsh(i, 5) * 22 - Math.abs(x) * 0.14; if (Math.abs(x) < 24 && y < 62) continue; g.fillRect(x, y, 1.9, 1.9); }
    g.restore();
  }
  if (m.lines) {
    const c = `rgba(166,92,88,${0.2 + 0.2 * m.lines})`;
    for (const y of m.lines > 0.6 ? [-42, -34] : [-38]) quad(g, c, 2.4, [-24, y + 2], [0, y - 2], [24, y + 2]);
    for (const e of [-1, 1]) {
      quad(g, c, 2.4, [e * 20, 15], [e * 31, 20], [e * 42, 14]);
    }
  }
  if (m.scar) { quad(g, '#C98478', 3.2, [-57, 8], [-47, 20], [-44, 38]); quad(g, '#FBEDE4', 1.4, [-55, 10], [-46, 20], [-43, 34]); }
  if (grime > 0) {
    for (const [x, y, rx, ry, a] of [[-46, 30, 22, 9, 0.2], [50, 16, 13, 7, -0.3], [14, -34, 24, 8, 0.1], [34, 58, 14, 8, 0.4]]) {
      g.fillStyle = `rgba(150,108,72,${0.13 * grime})`; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill();
    }
    g.fillStyle = `rgba(110,78,56,${0.5 * grime})`;
    for (let i = 0; i < 44; i++) g.fillRect((hsh(i, 8) - 0.5) * 124, -40 + hsh(i, 9) * 116, 1.8, 1.8);
  }
}
function glasses(g: G, turn: number) {
  const fx = turn * 24, sx = 1 - 0.13 * Math.abs(turn);
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  for (const e of [-1, 1]) {
    g.beginPath(); g.ellipse(e * 32, -1, 20, 19, 0, 0, 7); g.fillStyle = 'rgba(190,220,240,0.14)'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4.2; g.stroke();
    quad(g, '#fff', 2.8, [e * 32 - 13, -5], [e * 32 - 10, -12], [e * 32 - 2, -13]);
    quad(g, INK, 3.4, [e * 52, -4], [e * 64, -8], [e * 74, 0]);
  }
  quad(g, INK, 3.4, [-12, -4], [0, -10], [12, -4]);
  g.restore();
}
function whiteBeard(g: G, mm: Mimic, y: number) {
  g.save(); g.translate(mm.jx, mm.mo * 9 - mm.jy);
  const p = shape(q => {
    q.moveTo(-58, 30); q.bezierCurveTo(-40, 52, -22, 36, 0, 40); q.bezierCurveTo(22, 36, 40, 52, 58, 30); q.bezierCurveTo(72, 62, 50, 82, 36, 92);
    q.quadraticCurveTo(34, 112, 12, 116); q.quadraticCurveTo(6, 136, 0, 138); q.quadraticCurveTo(-8, 132, -14, 116); q.quadraticCurveTo(-36, 112, -38, 92); q.bezierCurveTo(-54, 82, -74, 60, -58, 30); q.closePath();
  });
  ink(g, p, '#F1EEF0', 3.6);
  for (const e of [-1, 1]) { quad(g, '#B9B3C0', 2.6, [e * 40, 60], [e * 34, 86], [e * 16, 100]); quad(g, '#B9B3C0', 2.4, [e * 14, 64], [e * 16, 96], [e * 2, 122]); }
  g.restore();
  moustache(g, { hat: 'none', mous: 2, grey: true }, mm.jx, y);
}
function bandage(g: G, turn: number, high = false) {
  const t = turn * 8, up = high ? 13 : 5;                          // it lies on the skull: higher up the head is narrower, the ends turn in with it
  const p = shape(q => {
    q.moveTo(-77 + up * 0.7 + t, -30); q.bezierCurveTo(-40, -58, 40, -70, 77 - up + t, -52 + up * 0.1);
    q.quadraticCurveTo(79 - up * 0.25 + t, -40, 77 + t, -20);
    q.bezierCurveTo(40, -40, -40, -28, -76 + t, -2); q.quadraticCurveTo(-79 + up * 0.2 + t, -18, -77 + up * 0.7 + t, -30); q.closePath();
  });
  ink(g, p, '#F1EDE4', 4);
  inside(g, p, () => { quad(g, '#C3BBC8', 2.4, [-76, -16], [0, -46], [77, -36]); quad(g, '#C3BBC8', 2, [-50, -44], [-30, -30], [-22, -26]); });
}

/** the whole head from the front or three-quarter */
export function headFront(g: G, s: PersonSpec, m: Man) {
  const turn = clamp(s.pose.turn, -1, 1), sh = s.shade ?? 1, wind = s.hair?.wind !== undefined ? Math.abs(s.hair.wind) : 0, ph = s.hair?.ph ?? 0;
  const hat = s.hat === false && m.hat !== 'kimeshek' ? 'none' : m.hat, grime = clamp(s.grime ?? 0), col = m.hair ?? (m.grey ? SALT : HAIR);
  if (m.dim) { shadeHead(g, turn, m); return; }
  const b = m.build ?? {};
  const st: MStyle = {
    wide: m.wide ?? [0.98, 1], b, age: m.lines ?? (m.old ? 0.8 : 0), brow: m.brow ?? (m.grey ? '#57505A' : '#1F1416'), browW: m.browW ?? 1.15, arch: m.arch ?? 1, eye: m.eye ?? 1,
    noEars: hat === 'kimeshek' || hat === 'tymaq' || hat === 'ushankaDown',
    skin: (q, mm) => skinDetails(q, m, grime, mm),
    beard: (q, mm, top, sw) => { const y = top - 49 + (mm.jy - sw) * 0.8; if (m.beard) whiteBeard(q, mm, y - mm.mo * 4); else moustache(q, m, mm.jx, y); },
    front: (q, _mm, sw) => {
      const flap = sw * 1.3;                                        // the flaps of the hat and loose locks jump with the skin
      if (m.woman) {                                             // grey-threaded hair parted under the cloth
        const p = shape(o => { o.moveTo(-68, -10); o.bezierCurveTo(-66, -62, -24, -62, turn * 18, -52); o.bezierCurveTo(34, -64, 70, -56, 68, -10); o.lineTo(80, -70); o.lineTo(-80, -70); o.closePath(); });
        ink(q, p, SALT[0], 3); quad(q, SALT[2], 2.4, [turn * 18, -54], [-34, -56], [-58, -28]); quad(q, SALT[2], 2.4, [turn * 18 + 6, -54], [42, -58], [60, -30]);
        kimeshek(q, turn, sh, false, wind);
        return;
      }
      if (hat === 'none') crop(q, col, turn, wind, ph); else if (hat !== 'ushankaDown' && hat !== 'tymaq') temples(q, col, turn);
      q.save(); if (m.tip) { q.translate(0, -30); q.rotate(m.tip); q.translate(0, 30); }
      if (hat === 'ushanka' || hat === 'ushankaDown') q.translate(0, -5);
      if (hat === 'ushanka' || hat === 'ushankaDown') { q.translate(0, -flap * 0.45); ushanka(q, turn, sh, wind - flap * 0.09, ph, hat === 'ushankaDown'); }
      else if (hat === 'pilotka') pilotka(q, turn, sh);
      else if (hat === 'helmet') helmet(q, turn, sh);
      else if (hat === 'cap' || hat === 'capGoggles') cap(q, turn, sh, hat === 'cap' ? '#5B5560' : '#4F4638', hat === 'capGoggles');
      else if (hat === 'peaked') peaked(q, turn);
      else if (hat === 'tymaq') tymaq(q, turn, sh, wind, ph);
      else if (hat === 'takiya') takiya(q, turn, sh);
      else if (hat === 'brim') brim(q, turn, sh);
      q.restore();
      if (m.bandage) { q.save(); if (m.high) q.translate(0, -17); bandage(q, turn, m.high); q.restore(); }
      if (m.glasses) glasses(q, turn);
    },
  };
  drawMimic(g, s, st);
  if (m.woman) {                                                 // the lines of fifty years, soft
    g.save(); g.translate(turn * 24, 0); g.lineCap = 'round';
    for (const e of [-1, 1]) { quad(g, 'rgba(170,96,92,0.5)', 2.2, [e * 24, 14], [e * 34, 18], [e * 43, 12]); quad(g, 'rgba(170,96,92,0.45)', 2.2, [e * 22, 36], [e * 29, 42], [e * 28, 52]); }
    g.restore();
  }
}
/** a nearly black head with a single lit edge: the shades */
function shadeHead(g: G, turn: number, m: Man) {
  const face = pathFor(m)(turn), car = m.hat !== 'helmet';
  // the two in the car stand against the last light: without ears and a face lighter than coat and cap their outline reads as a chimney
  if (car) for (const e of [-1, 1]) {
    const x = e * 71 - turn * 7;
    ink(g, shape(q => q.ellipse(x, 14, 13, 19, e * 0.12, 0, 7)), '#8A6A78', 6);
    quad(g, '#4E3A50', 3, [x - e * 4, 4], [x + e * 5, 10], [x - e * 2, 24]);
  }
  ink(g, face, car ? '#9A7684' : '#2B2434', 6);
  if (car) {
    // deep under the peak, a long nose, a mouth like a line: a man, but nobody in particular
    inside(g, face, () => {
      quad(g, 'rgba(38,24,48,0.55)', 46, [84, -40], [88, 20], [60, 92]);
      quad(g, '#2A1D33', 30, [-84, -26], [turn * 24, -8], [84, -26]);
      for (const e of [-1, 1]) quad(g, '#D9B8B0', 3.4, [turn * 24 + e * 27 - 8, 4], [turn * 24 + e * 27, 7], [turn * 24 + e * 27 + 8, 4]);
      quad(g, '#4A3148', 5, [6 + turn * 26, 6], [18 + turn * 28, 32], [2 + turn * 26, 36]);
      quad(g, '#4A3148', 5, [-15 + turn * 24, 54], [turn * 24, 50], [15 + turn * 24, 55]);
    });
    if (m.hat === 'peaked') peaked(g, turn); else cap(g, turn, 1, '#2A2434', false);
    return;
  }
  inside(g, face, () => { quad(g, '#4B4260', 5, [-58 + turn * 10, -20], [-66, 40], [-30, 70]); quad(g, '#171220', 16, [-70, -34], [turn * 24, -20], [78, -34]); quad(g, '#3D354D', 3, [4 + turn * 24, 8], [12 + turn * 24, 28], [2 + turn * 24, 34]); quad(g, '#3D354D', 3.4, [-14 + turn * 24, 50], [turn * 24, 47], [14 + turn * 24, 50]); });
  helmet(g, turn, 1, '#2E2838', false);
}

/** a fur hat from behind. It must never read as a face with nothing on it: flaps down, the fur goes all round the head; flaps up, hair down to
 *  the ear lobes, then a short nape narrower than the head, and both ears */
function ushankaBehind(g: G, s: PersonSpec, m: Man, turn: number, sh: number, wind: number, ph: number, down: boolean) {
  const t = -turn * 5, b = m.build ?? {};
  if (!down) {
    const mm = mimicOf(s.face), skin = skinOf(b, mm.pale), n = -turn * 8;
    const nape = shape(q => {
      q.moveTo(-72, -32); q.bezierCurveTo(-76, 6, -68, 34, -42 + n, 42); q.quadraticCurveTo(-31 + n, 48, -33 + n, 84);
      q.quadraticCurveTo(n, 91, 33 + n, 84); q.quadraticCurveTo(31 + n, 48, 42 + n, 42); q.bezierCurveTo(68, 34, 76, 6, 72, -32); q.closePath();
    });
    ink(g, nape, skin, 6);
    inside(g, nape, () => { g.fillStyle = tone(skin, '#A87FA0', 0.3); g.beginPath(); g.ellipse(n, 40, 46, 9, 0, 0, 7); g.fill(); });     // under the skull
    sideShade(g, nape, sh, 16);
    for (const e of [-1, 1]) quad(g, 'rgba(170,96,92,0.5)', 2.6, [n + e * 14, 52], [n + e * 11, 66], [n + e * 15, 80]);
    // cropped hair down to the ear lobes, a little lower in the middle: the head stays round, only a short nape shows below
    const hair = shape(q => {
      q.moveTo(-72, -32); q.bezierCurveTo(-77, 2, -73, 24, -60, 36); q.quadraticCurveTo(-52, 33, -45, 42); q.quadraticCurveTo(-36, 37, -28 + t, 47);
      q.quadraticCurveTo(-19 + t, 43, -11 + t, 52); q.quadraticCurveTo(-4 + t, 47, 3 + t, 55); q.quadraticCurveTo(9 + t, 47, 17 + t, 51);
      q.quadraticCurveTo(24 + t, 43, 32 + t, 46); q.quadraticCurveTo(39, 37, 47, 41); q.quadraticCurveTo(53, 33, 60, 36); q.bezierCurveTo(73, 24, 77, 2, 72, -32); q.closePath();
    });
    inside(g, nape, () => { g.save(); g.translate(n * 0.3, 8); g.fillStyle = 'rgba(96,52,112,0.34)'; g.fill(hair); g.restore(); });     // its shadow on the nape
    const col = m.hair ?? (m.grey ? SALT : ['#3A2A28', '', '#80605A']);
    ink(g, hair, col[0], 3.4);
    inside(g, hair, () => {
      for (const [x, y, x2, y2] of [[-55, -6, -48, 27], [-30, -14, -25, 24], [-4, 6, -6, 44], [19, -12, 17, 22], [36, 8, 30, 38]]) quad(g, col[2], 2.8, [x + t, y], [(x + x2) / 2 + t + (x < 0 ? -9 : 8), (y + y2) / 2], [x2 + t, y2]);
    });
    sideShade(g, hair, sh, 16);
    for (const e of [-1, 1] as const) ear(g, e, -turn * 0.4, 1.04);
  }
  g.save(); if (m.tip) { g.translate(0, -30); g.rotate(-m.tip); g.translate(0, 30); }
  if (down) {
    // fur from the crown to below the jaw: round above, the two flaps drawing together towards the knot under his chin
    const p = furPath([[-83 + t, -42], [-80 + t, -72], [-58 + t, -97], [-22 + t, -108], [22 + t, -108], [58 + t, -97], [80 + t, -72], [83 + t, -42], [87, -8], [80, 24], [64, 50], [42, 66], [16, 62], [0, 52], [-16, 62], [-42, 66], [-64, 50], [-80, 24], [-87, -8]], 3);
    ink(g, p, FUR[0], 5); furTex(g, p, -88, -110, 88, 68, FUR, 180, 51); sideShade(g, p, sh, 22);
    quad(g, FUR[1], 4.4, [-78 + t, -42], [t, -14], [78 + t, -42]);                                  // the seam round the crown and the one down to the knot
    quad(g, FUR[1], 4.4, [t, -28], [t * 1.3, 12], [0, 51]);
    quad(g, FUR[2], 2.2, [-72 + t, -36], [t, -9], [72 + t, -36]);
    for (const e of [-1, 1]) tie(g, e * 5, 56, e, wind * 0.3, ph);                        // the ribbon ends
  } else {
    const p = furPath([[-82 + t, -22], [-84 + t, -64], [-62 + t, -96], [-24 + t, -108], [24 + t, -108], [62 + t, -96], [84 + t, -64], [82 + t, -22], [44, -16], [0, -14], [-44, -16]], 3);
    ink(g, p, FUR[0], 4.8); furTex(g, p, -84, -110, 84, -14, FUR, 110, 51); sideShade(g, p, sh, 20);
    const f = furPath([[-60 + t, -26], [-66 + t, -66], [-30 + t, -82], [30 + t, -82], [66 + t, -66], [60 + t, -26], [0, -20]], 2.4);   // the back flap, folded up
    ink(g, f, FUR[0], 3.4); furTex(g, f, -66, -82, 66, -20, FUR, 44, 53); sideShade(g, f, sh, 12);
    tie(g, 80 + t, -30, 1, wind, ph);
  }
  for (const e of [-1, 1]) ink(g, shape(q => q.ellipse(t + e * 9, -107, 8, 4.4, e * 0.4, 0, 7)), '#B7B1BC', 2.6);
  g.restore();
}

/** the whole head from behind; turn > 0 shows a sliver of the cheek on that side */
export function headBehind(g: G, s: PersonSpec, m: Man) {
  const turn = clamp(s.pose.turn, -1, 1), sh = s.shade ?? 1, wind = s.hair?.wind !== undefined ? Math.abs(s.hair.wind) : 0, ph = s.hair?.ph ?? 0;
  const col = m.hair ?? (m.grey ? SALT : HAIR), hat = s.hat === false && m.hat !== 'kimeshek' ? 'none' : m.hat;
  if (m.woman) { kimeshek(g, -turn * 0.3, sh, true, wind); return; }
  if (hat === 'ushanka' || hat === 'ushankaDown') { ushankaBehind(g, s, m, turn, sh, wind, ph, hat === 'ushankaDown'); return; }
  const b = m.build ?? {}, mm = mimicOf(s.face), skin = skinOf(b, mm.pale);
  const skull = contour(-turn * 0.4, m.wide ?? [0.98, 1], b, mm);
  g.strokeStyle = INK; g.lineWidth = OUT * 2; g.stroke(skull); g.fillStyle = m.dim ? '#2B2434' : skin; g.fill(skull);
  for (const e of [-1, 1] as const) ear(g, e, -turn * 0.4, 0.92);
  const hair = shape(q => {
    q.moveTo(-73, 6); q.bezierCurveTo(-86, -56, -58, -82, 0, -82); q.bezierCurveTo(58, -82, 86, -56, 73 - turn * 20, 6);
    q.quadraticCurveTo(64 - turn * 22, 24, 40 - turn * 16, 28); q.quadraticCurveTo(22, 22, 14, 38); q.quadraticCurveTo(6, 28, 0, 42); q.quadraticCurveTo(-10, 28, -18, 38); q.quadraticCurveTo(-26, 22, -44, 28); q.quadraticCurveTo(-66, 24, -73, 6); q.closePath();
  });
  if (m.dim) ink(g, hair, '#211B29', 4);
  else {
    ink(g, hair, col[0], 4.2);
    inside(g, hair, () => { for (const [a, c, b] of [[[0, -30], [-30, -6], [-42, 24]], [[4, -30], [-4, 4], [-8, 30]], [[8, -30], [30, -6], [24, 26]], [[10, -34], [50, -10], [52, 30]]] as P[][]) quad(g, col[2], 2.4, a, c, b); });
    sideShade(g, hair, sh, 20);
  }
  g.save(); if (m.tip) { g.translate(0, -30); g.rotate(-m.tip); g.translate(0, 30); }
  const t = -turn * 5;
  if (hat === 'pilotka') pilotka(g, -turn, sh);
  else if (hat === 'helmet') helmet(g, -turn * 0.5, sh, m.dim ? '#2E2838' : undefined, !m.dim);
  else if (hat === 'cap' || hat === 'capGoggles' || hat === 'peaked') {
    const p = shape(q => { q.moveTo(-78 + t, -28); q.bezierCurveTo(-98, -90, -40, -108, t, -106); q.bezierCurveTo(40, -108, 98, -90, 78 + t, -28); q.quadraticCurveTo(t, -16, -78 + t, -28); q.closePath(); });
    ink(g, p, m.dim ? '#241E2B' : '#57505C', 4.8); sideShade(g, p, sh);
  } else if (hat === 'tymaq') {
    tymaq(g, 0, sh, wind, ph);
    const f = furPath([[-70, -48], [70, -48], [78, 30], [46, 70], [0, 78], [-46, 70], [-78, 30]], 4);
    ink(g, f, FOX[0]); furTex(g, f, -78, -48, 78, 78, FOX, 80, 61); sideShade(g, f, sh, 18);
  } else if (hat === 'takiya') takiya(g, -turn * 0.5, sh);
  else if (hat === 'brim') brim(g, -turn * 0.5, sh);
  else { const c = shape(q => { q.moveTo(-74, -10); q.bezierCurveTo(-86, -70, -50, -90, 0, -89); q.bezierCurveTo(50, -90, 86, -70, 74, -10); q.quadraticCurveTo(0, -34, -74, -10); q.closePath(); }); ink(g, c, col[0], 4); quad(g, col[2], 3, [-48, -46], [-20, -78], [20, -74]); }
  g.restore();
  if (m.bandage) { g.save(); g.scale(-1, 1); bandage(g, turn); g.restore(); }
}
