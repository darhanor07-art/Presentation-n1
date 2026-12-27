// One painter for every whole person, seated or standing: a turnable trunk (elliptic sections projected at the view's yaw), noodle limbs given in
// card units, the clothes of cast.ts and the heads of heads.ts. Card units, y UP. stand.ts and rider.ts work out where the joints are.
import type { HandShape, PersonSpec, V2 } from '../types';
import { G, INK, SHADE, along, cuff, curve, ellipse, hand, inkOf, line, mix, paint, path, ring, rounded, shadeOf, tubeFill, tubeInk, tubeOf, tubeShade } from './body';
import type { Dress, Person } from './cast';
import { headBehind, headFront } from './heads';

export type V3 = [number, number, number];
export interface ArmF { sh: V2; el: V2; hand: V2; side: -1 | 1; d: number; shape: HandShape; rot?: number; order: 'back' | 'under' | 'over'; bare?: boolean; skip?: boolean }
export interface LegF { hip: V2; knee: V2; ankle: V2; face: number; rot: number; d: number; near: boolean; flap?: V2[] }
export interface Fig {
  s: PersonSpec; p: Person; yaw: number; sh: number; seated: boolean;
  T: (r: number, u: number, f: number) => V3;               // trunk frame (his right, up from the hip, forward) -> card x, y, depth toward the lens
  arms: ArmF[]; legs: LegF[];
  head: { x: number; y: number; tilt: number; turn: number; back: boolean };
  hem: number;
  extra?: { behind?: (g: G) => void; mid?: (g: G) => void; under?: (g: G) => void; over?: (g: G) => void; front?: (g: G) => void; held?: Map<ArmF, (g: G) => void> };
}

// ------------------------------------------------------------------ the trunk
const LV: [number, number, number, number][] = [             // u, half width, half depth, forward offset
  [-80, 56, 40, 0], [-56, 52, 36, 0], [-34, 45, 31, 0], [-16, 39, 28, 0], [4, 37, 26, 0], [22, 35, 24, 0], [48, 43, 29, 3], [72, 49, 26, 1], [88, 38, 21, 0], [99, 21, 16, 2],
];
export function sect(u: number): [number, number, number] {
  let i = 1; while (i < LV.length - 1 && LV[i][0] < u) i++;
  const a = LV[i - 1], b = LV[i], k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}
/** a point on the coat: phi 0 = front, +PI/2 = his right side */
export const surf = (F: Fig, phi: number, u: number, grow = 0): V3 => {
  const [a, b, o] = sect(u); return F.T((a + grow) * Math.sin(phi), u, o + (b + grow) * Math.cos(phi));
};
export const faces = (F: Fig, phi: number, u: number, m = 0) => { const [a, b] = sect(u); const nr = Math.sin(phi) / a, nf = Math.cos(phi) / b; return (nr * Math.sin(F.yaw) + nf * Math.cos(F.yaw)) / Math.hypot(nr, nf) > m; };
/** the two silhouette points of a section */
function edges(F: Fig, u: number, grow = 0): [V3, V3] {
  const [a, b] = sect(u), phi = Math.atan2(-(a + grow) * Math.cos(F.yaw), (b + grow) * Math.sin(F.yaw));
  const p = surf(F, phi, u, grow), q = surf(F, phi + Math.PI, u, grow);
  return p[0] > q[0] ? [p, q] : [q, p];
}
export function smooth(pts: V2[]): Path2D {
  const p = new Path2D(), n = pts.length, s = mix(pts[n - 1], pts[0], 0.5);
  p.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const m = mix(pts[i], pts[(i + 1) % n], 0.5); p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
  p.closePath(); return p;
}
const xy = (v: V3): V2 => [v[0], v[1]];
function trunkPath(F: Fig, hem: number, grow = 0): Path2D {
  const us = [hem, ...LV.map(l => l[0]).filter(u => u > hem + 8)];
  const right: V2[] = [], left: V2[] = [];
  for (const u of us) { const [r, l] = edges(F, u, grow); right.push(xy(r)); left.push(xy(l)); }
  const bot = xy(surf(F, F.yaw, hem - (F.seated ? 1 : 4), grow));
  const top = xy(F.T(0, 103, 1));
  const r0 = right[0], l0 = left[0];
  return smooth([mix(bot, r0, 0.5), r0, r0, ...right.slice(1), top, ...left.slice(1).reverse(), l0, l0, mix(bot, l0, 0.5), [bot[0], bot[1]]]);
}
/** visible part of a line that runs round the trunk at height u */
function round_(F: Fig, u: number, grow = 0, from = -1.45, to = 1.45): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= 14; i++) out.push(xy(surf(F, F.yaw + from + (to - from) * i / 14, u, grow)));
  return out;
}
/** visible part of a line that runs up the trunk from (phi0, u0) to (phi1, u1) */
function up(F: Fig, phi0: number, u0: number, phi1: number, u1: number, grow = 0): V2[][] {
  const runs: V2[][] = []; let cur: V2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, phi = phi0 + (phi1 - phi0) * t, u = u0 + (u1 - u0) * t;
    if (faces(F, phi, u, -0.06)) cur.push(xy(surf(F, phi, u, grow))); else if (cur.length) { runs.push(cur); cur = []; }
  }
  if (cur.length) runs.push(cur);
  return runs.filter(r => r.length > 1);
}
const stitch = (g: G, runs: V2[][], col: string, w = 2.2, dash?: number[]) => { for (const r of runs) line(g, r, w, col, dash); };
const band = (F: Fig, u0: number, u1: number, grow: number) => path(p => {
  const a = round_(F, u0, grow, -1.57, 1.57), b = round_(F, u1, grow, -1.57, 1.57).reverse();
  p.moveTo(a[0][0], a[0][1]); for (const q of a) p.lineTo(q[0], q[1]);
  for (const q of b) p.lineTo(q[0], q[1]); p.closePath();
});

function button(g: G, x: number, y: number, r: number, col: string) {
  paint(g, ellipse(x, y, r, r), col, 0, undefined, 2.2);
  g.fillStyle = 'rgba(255,245,215,0.7)'; g.fill(ellipse(x - r * 0.28, y + r * 0.3, r * 0.34, r * 0.34));
}
const hsh = (i: number, n: number) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
export function dust(g: G, x0: number, y0: number, x1: number, y1: number, k: number, seed: number) {
  if (k <= 0) return;
  g.fillStyle = `rgba(214,184,140,${0.5 * k})`;
  for (let i = 0; i < 70; i++) { const r = 1 + hsh(i, seed) * 2.2; g.beginPath(); g.arc(x0 + hsh(i, seed + 1) * (x1 - x0), y0 + hsh(i, seed + 2) ** 1.6 * (y1 - y0), r, 0, 7); g.fill(); }
}

export function trunk(g: G, F: Fig) {
  const d = F.p.dress, y = F.yaw, sh = F.sh, hem = F.hem, long = hem < -12, seed = (F.s.v ?? 0) * 7 + 3;
  const body = trunkPath(F, hem);
  const seamCol = d.kind === 'shade' ? d.dark : d.dark;
  const scarfOn = !!F.p.head && F.s.scarf !== 0 && (F.s.who === 'rider' || F.s.who === 'civil') && !(F.s.v ?? 0);
  paint(g, body, d.col, sh, () => {
    if (d.kind === 'padded' || d.kind === 'quilt') {
      // the quilted channels: a stitched groove, a soft roll of padding beside it
      for (let i = -7; i <= 7; i++) {
        const phi = i * 0.42 + 0.21;
        stitch(g, up(F, phi + 0.07, hem + 3, phi + 0.06, 90), 'rgba(255,240,200,0.16)', 5.4);
        stitch(g, up(F, phi, hem + 2, phi, 92), d.dark, 2.4);
        stitch(g, up(F, phi - 0.045, hem + 4, phi - 0.045, 90), 'rgba(246,232,190,0.55)', 1.2, [3, 6]);
      }
    } else {
      // long folds of heavy cloth
      for (const [phi, u0, u1] of [[0.9, hem + 2, 8], [-1.0, hem + 2, 4], [0.45, hem, -6], [-0.4, hem, -12], [1.9, hem + 4, 10], [-2.0, hem + 4, 10]]) if (u0 < u1) stitch(g, up(F, phi * 1.05, u0, phi * 0.8, u1), d.dark, 3);
      stitch(g, up(F, 1.05, 70, 0.55, 30), d.dark, 2.6); stitch(g, up(F, -1.1, 66, -0.6, 32), d.dark, 2.6);
    }
    if (d.kind === 'sheep') for (const p of [-0.95, 0.95, 2.4, -2.4]) stitch(g, up(F, p, hem, p * 0.9, 74), d.light, 2.2, [5, 5]);
    // the closing of the front, the seam of the back
    if (d.kind === 'quilt') stitch(g, up(F, 0.5, hem, -0.16, 92), d.dark, 3.6);
    else stitch(g, up(F, 0.03, hem, 0.03, 94), seamCol, 3.6);
    stitch(g, up(F, Math.PI, hem, Math.PI, long ? 16 : 92), d.dark, 3);
    if (long && !F.seated) stitch(g, up(F, Math.PI - 0.05, hem - 4, Math.PI, -12), INK, 4.6);
    if (d.patch) {
      const q = [[-1.06, 56], [-0.66, 58], [-0.64, 36], [-1.1, 34]].map(([p, u]) => xy(surf(F, p, u)));
      if (faces(F, -0.86, 46, 0.1)) { const pp = rounded(q, 3); paint(g, pp, '#69653F', 0, undefined, 1.8); line(g, [...q, q[0]].map(v => [v[0] * 0.92 + q.reduce((a, b) => a + b[0], 0) * 0.02, v[1] * 0.92 + q.reduce((a, b) => a + b[1], 0) * 0.02] as V2), 1.6, '#D9C998', [3.5, 3.5]); }
    }
    dust(g, edges(F, 0)[1][0], F.T(0, hem, 0)[1], edges(F, 0)[0][0], F.T(0, 60, 0)[1], F.s.grime ?? 0, seed);
  });
  if (d.kind === 'sheep') {
    // fur along the hem and up the front
    const fur = (pts: V2[], w: number) => { line(g, pts, w + 6, INK); line(g, pts, w, '#EADCBB'); line(g, pts, 2, '#BFA880', [2, 7]); };
    fur(round_(F, hem + 3, 0, -1.4, 1.4), 9);
    for (const r of up(F, 0.04, hem + 4, 0.04, 90, 1)) fur(r, 8);
  }
  // buttons
  const bcol = d.kind === 'shade' ? '#3B3350' : d.kind === 'sheep' ? '#4A3020' : d.kind === 'town' ? '#2A2028' : d.kind === 'great' ? '#6E5E50' : '#3A3228';
  if (d.kind !== 'quilt') for (const u of d.kind === 'shirt' ? [72, 56, 40] : d.kind === 'great' ? [66, 48] : [76, 60, 44, -2]) {
    if (u < hem + 8) continue;
    if (faces(F, 0.16, u, 0.05)) { const b = surf(F, 0.16, u, 1); button(g, b[0], b[1], 4.6, bcol); }
  }
  if (d.kind === 'shirt') for (const p of [-0.55, 0.55]) if (faces(F, p, 56, 0.1)) {
    const q = [[p - 0.28, 66], [p + 0.28, 66], [p + 0.26, 46], [p - 0.26, 46]].map(([a, u]) => xy(surf(F, a, u)));
    line(g, [...q, q[0]], 2.4, d.dark); line(g, [mix(q[0], q[3], 0.3), mix(q[1], q[2], 0.3)], 2.4, d.dark);
    const c = mix(q[0], q[1], 0.5); button(g, c[0], c[1] - 7, 2.8, bcol);
  }
  if (d.strap) {
    // the thin sabre strap over the right shoulder
    const runs = [...up(F, 1.25, 92, -1.25, 24, 1.5), ...up(F, Math.PI - 1.25, 92, Math.PI + 1.25, 24, 1.5)];
    for (const r of runs) { line(g, r, 9.4, INK); line(g, r, 5.2, '#5A3420'); line(g, r, 1.2, '#9A6A44'); }
  }
  if (d.belt) {
    const b = band(F, 14, 27, 1.6);
    paint(g, b, d.belt, sh, () => { if (d.buckle) { line(g, round_(F, 17, 2), 1.4, 'rgba(255,225,190,0.35)', [3, 4]); line(g, round_(F, 24, 2), 1.4, 'rgba(255,225,190,0.35)', [3, 4]); } }, 3.8, 9);
    if (faces(F, 0, 20, -0.04)) {
      const c = surf(F, 0.04, 20.5, 3), w = Math.max(5, 12 * Math.abs(Math.cos(y)));
      if (d.buckle) {
        paint(g, rounded([[c[0] - w, c[1] + 10], [c[0] + w, c[1] + 10], [c[0] + w, c[1] - 9], [c[0] - w, c[1] - 9]], 3.5), '#C9CED8', 0, () => line(g, [[c[0] - w, c[1] + 6], [c[0] - w * 0.4, c[1] + 8]], 2, '#fff'), 3.2);
        paint(g, rounded([[c[0] - w * 0.5, c[1] + 4.5], [c[0] + w * 0.5, c[1] + 4.5], [c[0] + w * 0.5, c[1] - 4], [c[0] - w * 0.5, c[1] - 4]], 1.5), d.belt, 0, undefined, 2);
        line(g, [[c[0] - w * 0.5, c[1]], [c[0] + w * 0.3, c[1]]], 2.6, '#8E96A6');
      } else {                                                   // a cloth belt knotted, ends hanging
        for (const [dx, l] of [[-7, 34], [6, 28]]) { const e: V2 = [c[0] + dx * 1.7, c[1] - l]; curve(g, [c[0], c[1]], [c[0] + dx * 1.5, c[1] - 10], e, 15, INK); curve(g, [c[0], c[1]], [c[0] + dx * 1.5, c[1] - 10], e, 8.4, d.belt); }
        paint(g, ellipse(c[0], c[1], 9, 7.6), d.belt, 0, undefined, 3.2);
      }
    }
  }
  if (!scarfOn) collar(g, F); else collarBand(g, F);
}
function collarBand(g: G, F: Fig) { const d = F.p.dress; paint(g, band(F, 88, 101, -2), d.col, F.sh, undefined, 3.6, 7); }
function collar(g: G, F: Fig) {
  const d = F.p.dress, sh = F.sh;
  if (d.kind === 'sheep') {
    // a wide turned-down collar of fleece
    for (const e of [-1, 1]) {
      const pts = [[0.02 * e, 50], [0.7 * e, 64], [1.45 * e, 88], [1.0 * e, 96], [0.2 * e, 76]].map(([p, u]) => xy(surf(F, p, u, 4)));
      if (faces(F, 0.5 * e, 82, -0.15)) paint(g, smooth(pts), '#EADCBB', e * sh > 0 ? sh : 0, () => { for (const [a, u] of [[0.3, 80], [0.6, 88], [0.9, 94], [0.45, 84]]) { const q = surf(F, a * e, u, 4); curve(g, [q[0] - 5, q[1]], [q[0], q[1] - 6], [q[0] + 5, q[1]], 1.8, '#BFA880'); } }, 4.4, 7);
    }
    return;
  }
  collarBand(g, F);
  if (d.kind === 'town') {
    if (faces(F, 0, 86, 0)) {
      const tri = [[-0.55, 96], [0, 58], [0.55, 96]].map(([p, u]) => xy(surf(F, p, u, 1)));
      paint(g, rounded(tri, 3), '#E9E4DA', 0, () => line(g, [tri[1], mix(tri[0], tri[2], 0.5)], 7, '#8E3B32'), 3);
      for (const e of [-1, 1]) paint(g, rounded([[0.62 * e, 98], [1.0 * e, 80], [0.55 * e, 70], [0.04 * e, 56], [0.34 * e, 84]].map(([p, u]) => xy(surf(F, p, u, 3))), 3), d.dark, 0, undefined, 3.2);
    }
    return;
  }
  if (d.kind === 'quilt') { stitch(g, up(F, 0.62, 100, -0.16, 74, 1), d.light, 3); return; }
  for (const e of [-1, 1]) stitch(g, up(F, 0.04, 66, 0.9 * e, 94, 2.5), INK, 3.4);
  for (const e of [-1, 1]) if (d.tabs && faces(F, 0.5 * e, 92, 0.12)) {
    // collar tabs: a blue lozenge piped in black
    const q = [[0.34, 76], [0.66, 90], [1.12, 88], [0.96, 72]].map(([p, u]) => xy(surf(F, p * e, u, 4)));
    paint(g, rounded(q, 2.5), '#2F68B4', 0, () => line(g, [q[0], q[2]], 1.6, '#7FA8DC'), 3);
  }
}

// ------------------------------------------------------------------ limbs
export function boot(g: G, F: Fig, l: LegF) {
  const d = F.p.dress, sh = F.sh, top = mix(l.ankle, l.knee, 0.62);
  const t = tubeOf(top, mix(top, l.ankle, 0.5), l.ankle, 28, 23);
  tubeInk(g, t, 5.4);
  const f = l.face, k = f < 0 ? -1 : 1, a = Math.abs(f);
  const front = 13 + 17 * a, heel = 13 - 2 * a;
  const foot = rounded([[-heel * k, 7], [-heel * k - k, -11], [front * k, -12], [(front + 1) * k, -3], [front * 0.55 * k, 2 + 2 * (1 - a)], [9 * k, 9]], 7);
  g.save(); g.translate(l.ankle[0], l.ankle[1]); g.rotate(l.rot); inkOf(g, foot, 5); g.restore();
  tubeFill(g, t, d.boots); tubeShade(g, t, sh);
  g.save(); g.translate(l.ankle[0], l.ankle[1]); g.rotate(l.rot);
  paint(g, foot, d.boots, sh, () => { g.fillStyle = 'rgba(255,225,195,0.16)'; g.fill(ellipse(front * 0.5 * k, -1, 7 + 5 * a, 3.6, 0)); }, 0, 7);
  line(g, [[-heel * k - 2 * k, -8], [(front + 1) * k, -8.6]], 3.4, '#1B1210');
  curve(g, [-6 * k, 8], [2 * k, -2], [10 * k, 6], 2.2, '#241812');
  g.clip(foot); dust(g, -18, -12, 30 * k, 2, F.s.grime ?? 0, 5);
  g.restore();
  ring(g, t, 0.04, 3.4, INK, 1); ring(g, t, 0.14, 2, '#705040', 0.9);
  curve(g, along(t, 0.72).p, [along(t, 0.8).p[0] + 6 * k, along(t, 0.8).p[1]], along(t, 0.8).p, 2.2, '#1F1612');
  if (d.spurs && F.seated !== undefined) spur(g, l, k, a);
}
function spur(g: G, l: LegF, k: number, a: number) {
  if (a < 0.3) return;
  const x = l.ankle[0] - k * 9, y = l.ankle[1] - 2;
  line(g, [[x + k * 6, y + 2], [x - k * 5, y - 1]], 6.4, INK); line(g, [[x + k * 6, y + 2], [x - k * 5, y - 1]], 2.6, '#C9CED8');
  paint(g, path(p => { for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6, r = i % 2 ? 2 : 4.6; p.lineTo(x - k * 7 + Math.cos(q) * r, y - 1.5 + Math.sin(q) * r); } p.closePath(); }), '#D8DDE6', 0, undefined, 2);
}
export function leg(g: G, F: Fig, l: LegF) {
  const d = F.p.dress, sh = F.sh;
  const t = tubeOf(l.hip, l.knee, mix(l.ankle, l.knee, 0.12), 38, 25, 0.55);
  tubeInk(g, t, 5.8); tubeFill(g, t, d.legs); tubeShade(g, t, sh);
  const k = l.face < 0 ? -1 : 1;
  const a = along(t, 0.18).p, b = along(t, 0.45).p, c = along(t, 0.7).p;
  curve(g, [a[0] - 7 * k, a[1]], [b[0] - 8 * k, b[1]], [c[0] - 6 * k, c[1]], 2, 'rgba(30,18,16,0.45)');
  for (const u of [0.5, 0.58]) ring(g, t, u, 2.2, 'rgba(30,18,16,0.4)', 0.55);
  boot(g, F, l);
}
/** a coat skirt lying over a seated thigh */
export function flap(g: G, F: Fig, l: LegF) {
  if (!l.flap) return;
  const d = F.p.dress, pts = l.flap;
  paint(g, smooth([pts[0], pts[0], pts[1], pts[2], pts[3], pts[3], pts[4], pts[5], pts[5]]), d.col, F.sh, () => {
    curve(g, mix(pts[0], pts[1], 0.5), pts[5], mix(pts[3], pts[4], 0.5), 3, d.dark);
    curve(g, pts[0], mix(pts[1], pts[4], 0.55), mix(pts[2], pts[3], 0.5), 2.4, d.dark);
    if (d.kind === 'padded') for (const u of [0.3, 0.7]) curve(g, mix(pts[0], pts[1], u), mix(pts[5], pts[2], u), mix(pts[4], pts[3], u), 2, d.dark);
    if (d.kind === 'sheep') line(g, [pts[1], pts[2], pts[3], pts[4]], 14, '#EADCBB');
    dust(g, pts[2][0] - 30, pts[2][1] - 10, pts[2][0] + 30, pts[2][1] + 40, F.s.grime ?? 0, 11);
  }, 5.2);
}
/** `part` 'upper' = shoulder to elbow (it goes under a cloth that covers the shoulders), 'fore' = from an inked round elbow to the hand */
export function arm(g: G, F: Fig, a: ArmF, part: 'all' | 'upper' | 'fore' = 'all') {
  if (a.skip) return;
  const d = F.p.dress, sh = F.sh, gloveCol = d.glove;
  const dx = a.hand[0] - a.el[0], dy = a.hand[1] - a.el[1], len = Math.hypot(dx, dy) || 1, dir = Math.atan2(dy, dx) + (a.rot ?? 0);
  const wrist: V2 = [a.hand[0] - dx / len * 9, a.hand[1] - dy / len * 9];
  if (part === 'upper') {
    const u = tubeOf(a.sh, mix(a.sh, a.el, 0.5), a.el, 31, 27);
    tubeInk(g, u); tubeFill(g, u, d.col); tubeShade(g, u, sh);
    return;
  }
  const t = part === 'fore' ? tubeOf(a.el, mix(a.el, wrist, 0.5), wrist, 27, 23) : tubeOf(a.sh, a.el, wrist, d.kind === 'shirt' ? 28 : 31, d.kind === 'shirt' ? 21 : 23);
  tubeInk(g, t); tubeFill(g, t, d.col); tubeShade(g, t, sh);
  if (a.order !== 'back' && part === 'all') {
    // the sleeve runs into the coat: no ink across the shoulder
    g.save(); g.clip(trunkPath(F, F.hem)); g.clip(ellipse(a.sh[0], a.sh[1] - 4, 22, 22)); tubeFill(g, t, d.col, 0, 0.45, 12); g.restore();
    curve(g, [a.sh[0] - a.side * 3, a.sh[1] + 9], [a.sh[0] - a.side * 14, a.sh[1] - 6], [a.sh[0] - a.side * 6, a.sh[1] - 22], 2.8, d.dark);
  }
  if (d.kind === 'padded' || d.kind === 'quilt') for (const u of [0.24, 0.4, 0.66, 0.8]) { ring(g, t, u, 2.4, d.dark, 0.95); ring(g, t, u + 0.025, 1.1, 'rgba(246,232,190,0.5)', 0.9); }
  else if (part === 'all') { ring(g, t, 0.48, 2.6, d.dark, 0.75); ring(g, t, 0.56, 2.4, d.dark, 0.5); }
  const e = along(t, 1);
  cuff(g, e.p, e.a, 27, d.kind === 'sheep' ? 17 : 12, d.kind === 'sheep' ? '#EADCBB' : d.kind === 'shade' ? d.dark : d.col, sh, 'rgba(0,0,0,0)');
  if (d.bracelet) { const c = along(t, 0.985); const nx = -Math.sin(c.a) * 10.5, ny = Math.cos(c.a) * 10.5; const q: V2 = [c.p[0] + Math.cos(c.a) * 4, c.p[1] + Math.sin(c.a) * 4]; line(g, [[q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]], 11, INK); line(g, [[q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]], 6, '#CDD3DF'); line(g, [[q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny]], 2, '#7F879A', [1.5, 4]); }
  const held = F.extra?.held?.get(a);
  const h = (part: 'all' | 'back' | 'front') => {
    if (gloveCol) {
      g.save(); g.translate(a.hand[0], a.hand[1]); g.rotate(dir);
      paint(g, rounded([[-11, -11], [13, -11], [13, 11], [-11, 11]], 10), gloveCol, 0, () => curve(g, [-6, 4], [4, 6], [10, 3], 2, '#3D354D'), 3.6);
      g.restore();
    } else hand(g, a.hand[0], a.hand[1], dir, a.shape, a.side, sh, part);
  };
  if (held) { h('back'); held(g); h('front'); } else h('all');
}

// ------------------------------------------------------------------ head
export function head(g: G, F: Fig) {
  const h = F.head, m = F.p.head;
  g.save(); g.translate(h.x, h.y); g.scale(1, -1); g.rotate(h.tilt); g.lineJoin = 'round'; g.lineCap = 'round';
  g.translate(0, 80); g.scale(0.9, 0.9); g.translate(0, -80);                  // grown men: smaller heads, scaled about the chin
  const s: PersonSpec = { ...F.s, pose: { ...F.s.pose, turn: h.turn } };
  if (h.back) headBehind(g, s, m); else headFront(g, s, m);
  g.restore();
}

/** a rolled greatcoat over the left shoulder to the right hip */
function roll(g: G, F: Fig) {
  const runs = [...up(F, -1.2, 96, 1.2, 8, 6), ...up(F, Math.PI + 1.2, 96, Math.PI - 1.2, 8, 6)];
  for (const r of runs) { line(g, r, 30, INK); line(g, r, 21, '#80746A'); line(g, r.map(p => [p[0] - 3, p[1] - 4] as V2), 7, SHADE); line(g, r.map(p => [p[0] + 2, p[1] + 3] as V2), 2, '#A89A8C'); }
}
/** a sling: clean cloth round the neck, the left forearm lies in it */
function sling(g: G, F: Fig) {
  const a = F.arms.find(q => q.side === 1) ?? F.arms[1];
  const n1 = xy(surf(F, -0.5, 96, 3)), n2 = xy(surf(F, 0.6, 96, 3));
  const c = mix(a.el, a.hand, 0.5);
  paint(g, smooth([n1, n1, [a.el[0] + 6, a.el[1] + 8], [a.el[0] + 4, a.el[1] - 12], [c[0], c[1] - 21], [a.hand[0] + 4, a.hand[1] - 6], [a.hand[0], a.hand[1] + 6], n2, n2]), '#EFEAE0', F.sh, () => { curve(g, n1, [c[0] + 14, c[1]], [a.el[0], a.el[1] - 8], 2.4, '#C3BBC8'); curve(g, n2, [c[0] - 4, c[1] + 8], [c[0] + 8, c[1] - 16], 2.4, '#C3BBC8'); }, 4.4);
}
/** a coat hung over the shoulders: the hanging half behind */
export function capeBehind(g: G, F: Fig) {
  const pts = ([[0.9, 96, 2], [1.7, 82, 20], [1.9, 20, 34], [2.3, -40, 40], [Math.PI, -46, 32], [-2.3, -40, 40], [-1.9, 20, 34], [-1.7, 82, 20], [-0.9, 96, 2]] as [number, number, number][]).map(([p, u, w]) => xy(surf(F, p, u, w)));
  // edge on, the hanging coat is a fall of cloth down his back
  const edge = ([[98, -6], [84, -30], [20, -46], [-42, -58], [-48, -44], [-40, -24], [20, -16], [78, 2]] as V2[]).map(([u, f]) => xy(F.T(0, u, f)));
  paint(g, smooth(Math.abs(Math.sin(F.yaw)) > 0.9 ? edge : pts), '#5D5348', F.sh, () => { for (const x of [-30, 30]) curve(g, xy(F.T(x * 0.6, 80, -20)), xy(F.T(x, 30, -30)), xy(F.T(x * 1.4, -30, -36)), 3.4, '#3E362E'); });
}
function capeFront(g: G, F: Fig) {
  for (const e of [-1, 1]) if (faces(F, e * 0.8, 70, -0.1)) {
    const q = [[0.55, 98], [1.5, 94], [1.6, 56], [1.25, -18], [0.85, -14], [0.6, 40]].map(([p, u]) => xy(surf(F, p * e, u, 9)));
    paint(g, smooth(q), '#6B6054', e * F.sh > 0 ? F.sh : 0, () => curve(g, q[0], q[5], q[4], 2.6, '#463E36'), 4.8);
  }
}

export function paintFigure(g: G, F: Fig) {
  const layer = F.s.layer ?? 'all', d = F.p.dress;
  const byD = [...F.legs].sort((a, b) => a.d - b.d);
  if (F.seated && layer === 'leg') {
    for (const l of byD) if (l.near) { leg(g, F, l); flap(g, F, l); }
    return;
  }
  F.extra?.behind?.(g);
  if (d.cape) capeBehind(g, F);
  for (const a of F.arms) if (a.order === 'back') arm(g, F, a);
  if (F.seated) for (const l of byD) { if (!l.near) { leg(g, F, l); flap(g, F, l); } }
  else {
    paint(g, smooth([[-30, 10], [30, 10], [28, -12], [0, -14], [-28, -12]].map(([x, u]) => xy(F.T(x, u, 0)))), d.legs, F.sh);
    for (const l of byD) leg(g, F, l);
  }
  trunk(g, F);
  if (d.roll && Math.abs(Math.sin(F.yaw)) < 0.9) roll(g, F);
  if (F.seated && layer === 'all') for (const l of byD) if (l.near) { leg(g, F, l); flap(g, F, l); }
  if (d.cape) capeFront(g, F);
  F.extra?.mid?.(g);
  for (const a of F.arms) if (a.order === 'under') arm(g, F, a);
  if (d.sling && !F.head.back) { sling(g, F); const a = F.arms[1]; hand(g, a.hand[0], a.hand[1], Math.atan2(a.hand[1] - a.el[1], a.hand[0] - a.el[0]), 'flat', a.side, F.sh); }
  F.extra?.under?.(g);
  // a cloth that covers head and shoulders falls over her raised arms: only what comes out below the hem lies on top of it
  const veiled = !!F.p.head.woman, raised = F.arms.filter(a => a.order === 'over');
  if (veiled) { raised.reverse(); for (const a of raised) arm(g, F, a, 'upper'); }
  head(g, F);
  for (const a of raised) arm(g, F, a, veiled ? 'fore' : 'all');
  F.extra?.over?.(g);
}
