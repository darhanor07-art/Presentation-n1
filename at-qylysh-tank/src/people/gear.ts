// The things of the division: sabre and scabbard, rifle with bayonet, list, and the white scarf. Card units, y UP.
import type { V2 } from '../types';
import { G, INK, curve, ellipse, line, paint, path, rounded } from './body';
import { faces, smooth, surf, type Fig, type V3 } from './figure';

/** how long a thing may be from (x, y) along (dx, dy) without leaving the card */
export const room = (x: number, y: number, dx: number, dy: number, want: number) =>
  Math.max(0, Math.min(want, dy > 0.01 ? (424 - y) / dy : 1e9, dy < -0.01 ? (y + 22) / -dy : 1e9, dx > 0.01 ? (202 - x) / dx : 1e9, dx < -0.01 ? (x + 202) / -dx : 1e9));

const BRASS = '#D9A441', STEEL = '#E6ECF5';
/** a cavalry sabre: the grip at (x, y), the blade along the unit vector d, `L` long from the hand to the point; curve = +-1 which way it bows */
export function sabre(g: G, x: number, y: number, d: V2, L: number, bow = 1, hilt = true) {
  g.save(); g.translate(x, y); g.rotate(Math.atan2(d[1], d[0]));           // local x+ along the blade
  if (L > 18) {
    const b = -bow, T = (u: number) => b * 13 * u * u;                      // the curve of the blade
    const blade = path(o => {
      o.moveTo(12, 4.6); o.quadraticCurveTo(L * 0.58, 4.6 + T(0.35), L, T(1));
      o.quadraticCurveTo(L * 0.62, -5.4 + T(0.5), 12, -5); o.closePath();
    });
    paint(g, blade, STEEL, 0, () => {
      curve(g, [18, 0.6], [L * 0.55, T(0.35) + 0.6], [L - 16, T(0.86)], 2.2, '#8793AC');
      curve(g, [20, -3 * bow], [L * 0.55, T(0.38) - 3 * bow], [L - 24, T(0.8) - 2 * bow], 1.6, '#FFFFFF');
    }, 3.8);
  }
  if (hilt) {
    paint(g, rounded([[-15, -5], [10, -5], [10, 5], [-15, 5]], 3), '#33242A', 0, () => { for (let i = -11; i < 8; i += 5) line(g, [[i, -5], [i + 3, 5]], 1.5, '#7A6470'); }, 3.2);
    paint(g, rounded([[8, -12], [15, -12], [15, 12], [8, 12]], 3), BRASS, 0, undefined, 3);
    curve(g, [12, 11 * bow], [6, 27 * bow], [-18, 3 * bow], 7.6, INK); curve(g, [12, 11 * bow], [6, 27 * bow], [-18, 3 * bow], 3.6, BRASS);
    paint(g, ellipse(-18, 0, 5.4, 5.8), BRASS, 0, undefined, 3);
  }
  g.restore();
}
/** the scabbard from its mouth to its tip, slightly curved, with brass bands and the two slings */
export function scabbard(g: G, a: V2, b: V2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(dy, dx));
  const s = dx > 0 ? -1 : 1;
  const p = path(o => { o.moveTo(0, -7); o.quadraticCurveTo(L * 0.55, -7 + 9 * s, L, 7 * s - 2.6); o.quadraticCurveTo(L + 5, 7 * s + 2, L - 2, 7 * s + 4); o.quadraticCurveTo(L * 0.5, 7 + 9 * s, 0, 7); o.closePath(); });
  paint(g, p, '#2E2328', 0, () => { curve(g, [6, -2], [L * 0.55, -2 + 9 * s], [L - 10, 7 * s], 2.2, '#6E5A66'); g.fillStyle = BRASS; for (const x of [0, L * 0.34, L * 0.62, L - 13]) g.fillRect(x, -20, x ? 7 : 9, 40); }, 4.2);
  g.restore();
}
/** a Mosin rifle with its bayonet, from the butt at `a` to the point of the bayonet at `b` */
export function rifle(g: G, a: V2, b: V2) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  line(g, [[L * 0.68, 0], [L * 0.86, 0]], 11, INK); line(g, [[L * 0.68, 0], [L * 0.86, 0]], 4.4, '#8E97AA');
  paint(g, path(o => { o.moveTo(L * 0.85, 3); o.lineTo(L, 0); o.lineTo(L * 0.85, -2.4); o.closePath(); }), STEEL, 0, undefined, 3);
  const stock = path(o => { o.moveTo(0, 8); o.lineTo(0, -12); o.quadraticCurveTo(L * 0.12, -9, L * 0.2, -4.6); o.lineTo(L * 0.66, -4.4); o.lineTo(L * 0.68, 4.4); o.lineTo(L * 0.2, 6); o.quadraticCurveTo(L * 0.1, 9, 0, 8); o.closePath(); });
  paint(g, stock, '#8A5329', 0, () => { line(g, [[L * 0.2, -1.4], [L * 0.64, -1.4]], 2.6, '#5C3416'); line(g, [[8, 3], [L * 0.17, 1.6]], 2, '#B9773F'); }, 4.2);
  for (const u of [0.46, 0.62]) paint(g, rounded([[L * u, -6], [L * u + 6, -6], [L * u + 6, 6], [L * u, 6]], 2), '#6E7486', 0, undefined, 2.4);
  paint(g, rounded([[L * 0.26, 3], [L * 0.4, 3], [L * 0.4, 9], [L * 0.26, 9]], 2), '#8E97AA', 0, undefined, 2.4);
  line(g, [[L * 0.3, 8], [L * 0.31, 15]], 6, INK); line(g, [[L * 0.3, 8], [L * 0.31, 15]], 2.6, '#8E97AA');
  curve(g, [L * 0.12, -10], [L * 0.38, -18], [L * 0.62, -6], 3, '#5A3A22');     // the sling
  g.restore();
}
export function paper(g: G, x: number, y: number) {
  g.save(); g.translate(x, y); g.rotate(-0.12);
  paint(g, rounded([[-20, -10], [20, -10], [20, 40], [-20, 40]], 3), '#EFE6CC', 0, () => { for (let i = 0; i < 6; i++) line(g, [[-14, 32 - i * 7], [12 - (i * 5) % 9, 32 - i * 7]], 1.8, '#6E6258'); line(g, [[8, 32], [8, -6]], 1.4, '#B5493C'); }, 4);
  g.restore();
}

// ------------------------------------------------------------------ the white scarf
export const WHITE = '#F8F6F0', FOLD = '#B9B5CC';
/** the two tails in the trunk's frame: hanging on the chest in still air, streaming back over his left shoulder at full gallop */
export function tails(yaw: number, m: number, wind: number, ph: number): V3[][] {
  const w = Math.max(0, Math.min(1, wind)), c = Math.cos(yaw), lat = 0.42 + 0.75 * Math.abs(c);
  // turned three-quarters, the tails go over the shoulder that carries them clear of his head in the picture; else over his left
  const side = Math.abs(c) > 0.9 || Math.abs(c) < 0.1 ? -m : Math.sign(c);
  return [0, 1].map(i => {
    const o: V3 = [(i ? -13 : -1) * (1 - w) * m + (16 + i * 8) * w * side, 60 + 22 * w - i * 3, 33 - (i * 2) - 48 * w];
    const still: V3 = [(i ? -0.16 : 0.1) * m, -1, 0.07], flow: V3 = [side * (lat + i * 0.2), 0.02 - i * 0.34, -1];
    const d: V3 = [still[0] + (flow[0] - still[0]) * w, still[1] + (flow[1] - still[1]) * w, still[2] + (flow[2] - still[2]) * w];
    const n = Math.hypot(...d), len = (i ? 42 : 60) * (1 - w) + (i ? 80 : 108) * w;
    const out: V3[] = [];
    for (let j = 0; j <= 9; j++) {
      const t = j / 9, wave = Math.sin(ph * Math.PI * 2 - j * 0.85 + i * 2.1) * 13 * w * t + Math.sin(ph * Math.PI * 2 + i) * 1.5 * t;
      out.push([o[0] + d[0] / n * len * t, o[1] + d[1] / n * len * t + wave, o[2] + d[2] / n * len * t]);
    }
    return out;
  });
}
function ribbon(g: G, pts: V2[], i: number, sh: number) {
  const n = pts.length, a: V2[] = [], b: V2[] = [];
  for (let j = 0; j < n; j++) {
    const p = pts[Math.max(0, j - 1)], q = pts[Math.min(n - 1, j + 1)];
    let nx = -(q[1] - p[1]), ny = q[0] - p[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = 9 + 5 * (j / (n - 1)) + Math.sin(j * 1.3 + i) * 1.4;
    a.push([pts[j][0] + nx * w, pts[j][1] + ny * w]); b.push([pts[j][0] - nx * w, pts[j][1] - ny * w]);
  }
  const end = pts[n - 1], prev = pts[n - 2], ex = end[0] - prev[0], ey = end[1] - prev[1], el = Math.hypot(ex, ey) || 1;
  const fr: V2[] = [0.1, 0.36, 0.64, 0.9].map(u => [a[n - 1][0] + (b[n - 1][0] - a[n - 1][0]) * u, a[n - 1][1] + (b[n - 1][1] - a[n - 1][1]) * u]);
  for (const f of fr) line(g, [f, [f[0] + ex / el * 11, f[1] + ey / el * 11]], 7.4, INK);
  for (const f of fr) line(g, [f, [f[0] + ex / el * 11, f[1] + ey / el * 11]], 3, WHITE);
  const p = smooth([a[0], a[0], ...a.slice(1, -1), a[n - 1], a[n - 1], b[n - 1], b[n - 1], ...b.slice(1, -1).reverse(), b[0], b[0]]);
  paint(g, p, WHITE, sh, () => {
    line(g, pts.map((q, j) => [q[0] * 0.55 + a[j][0] * 0.45, q[1] * 0.55 + a[j][1] * 0.45] as V2), 3, FOLD);
    line(g, pts.slice(2).map((q, j) => [q[0] * 0.55 + b[j + 2][0] * 0.45, q[1] * 0.55 + b[j + 2][1] * 0.45] as V2), 2.2, FOLD);
    line(g, [a[n - 2], b[n - 2]], 3.4, '#B5493C');                           // his mother's thread woven into the end
  }, 4.8);
}
/** tails behind (depth < 0) or before the body */
export function scarfTails(g: G, F: Fig, list: V3[][], front: boolean) {
  list.forEach((t, i) => {
    const pts = t.map(v => F.T(...v)), d = pts.reduce((a, v) => a + v[2], 0) / pts.length;
    if ((d > -6) === front) ribbon(g, pts.map(v => [v[0], Math.max(-22, v[1])] as V2), i, F.sh);
  });
}
/** the thick folds round his neck */
export function scarfNeck(g: G, F: Fig) {
  const xy = (phi: number, u: number, grow: number): V2 => { const v = surf(F, phi, u, grow); return [v[0], v[1]]; };
  const lo: V2[] = [], hi: V2[] = [];
  for (let i = 0; i <= 10; i++) {
    const phi = F.yaw - 1.57 + i * 0.314, front = Math.max(0, Math.cos(phi));
    lo.push(xy(phi, 70 - 10 * front, 14)); hi.push(xy(phi, 101 - 6 * front, 8));
  }
  const roll = smooth([lo[0], ...lo, lo[10], hi[10], ...hi.slice().reverse(), hi[0]]);
  if (faces(F, 0.3, 70, -0.2)) {
    // the knot and two short folds lying on the breast
    const fold = (p0: number, p1: number, u: number, sh: number) => paint(g, smooth([xy(p0, 76, 9), xy(p0, 76, 9), xy(p0 - 0.04, u + 8, 7), xy((p0 + p1) / 2, u - 3, 8), xy(p1 + 0.04, u + 6, 7), xy(p1, 76, 9), xy(p1, 76, 9)]), WHITE, sh, () => curve(g, xy((p0 + p1) / 2, 76, 8), xy((p0 + p1) / 2 + 0.1, (u + 76) / 2, 9), xy((p0 + p1) / 2 - 0.05, u + 6, 9), 2.8, FOLD), 4.6);
    fold(-0.85, 0.12, 30, F.sh); fold(-0.1, 0.75, 42, F.sh);
  }
  paint(g, roll, WHITE, F.sh, () => {
    for (const [u, k] of [[86, 1], [76, -1]]) { const a = xy(F.yaw - 1.2, u + 2 * k, 9), c = xy(F.yaw + 0.1 * k, u - 9, 9), b = xy(F.yaw + 1.2, u + 3, 9); curve(g, a, c, b, 2.8, FOLD); }
  }, 5);
  if (faces(F, 0, 80, 0.2)) { const k = xy(0.05, 62, 15); paint(g, ellipse(k[0], k[1], 17, 13, 0.25), WHITE, F.sh, () => curve(g, [k[0] - 8, k[1] + 4], [k[0], k[1] - 3], [k[0] + 9, k[1] + 3], 2.6, FOLD), 4.4); }
}
