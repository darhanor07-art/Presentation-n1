// Value noise, fbm and polyline distance for the landscape sets (aerial, ravine). Deterministic: everything comes from hash().
import { hash, smooth } from '../geo';

export function vnoise(x: number, y: number, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), h = (a: number, b: number) => hash(a * 7349 + b, s);
  const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;                 // 0..1
}
export function fbm(x: number, y: number, oct = 3, s = 0) {
  let v = 0, a = 1, n = 0;
  for (let o = 0; o < oct; o++) { v += a * vnoise(x, y, s + o * 17); n += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; }
  return v / n;                                                                  // 0..1
}
export type P2 = [number, number];
/** a smooth curve through the points (Catmull-Rom), about one sample per `step` */
export function spline(pts: P2[], step = 2): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** distance from a point to a polyline */
export function distLine(x: number, z: number, line: P2[]) {
  let best = 1e18;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], bx = line[i + 1][0] - ax, bz = line[i + 1][1] - az, px = x - ax, pz = z - az;
    const t = Math.max(0, Math.min(1, (px * bx + pz * bz) / (bx * bx + bz * bz || 1))), dx = px - bx * t, dz = pz - bz * t, d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
/** a polyline measured by its length: at(s) = point and unit direction; before the start and past the end it goes straight on */
export function path(line: P2[]) {
  const len = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = len[len.length - 1];
  const at = (s: number) => {
    let lo = 0, hi = line.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (len[m] <= s) lo = m; else hi = m - 1; }
    const [ax, az] = line[lo], [bx, bz] = line[lo + 1], l = len[lo + 1] - len[lo] || 1, k = (s - len[lo]) / l;
    return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, dx: (bx - ax) / l, dz: (bz - az) / l };
  };
  return { at, total, line, len };
}
