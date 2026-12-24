// Drawing kit and the bare parts of the body: ink, soft baked shade, limb tubes, hands, feet.
// The canvas is already in card units with y UP (see index.ts).
import type { Feet, HandShape, V2 } from '../types';

export type G = CanvasRenderingContext2D;
export const INK = '#160C0E';
export const SKIN = '#FDEFE2';
export const SKIN_SHADE = 'rgba(206,108,122,0.20)';
export const SHADE = 'rgba(48,22,82,0.20)';
export const LINE = 6.6;          // visible ink of a contour
export const SEAM = 3.6;

export const mix = (a: V2, b: V2, u: number): V2 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];

export function path(d: (p: Path2D) => void): Path2D { const p = new Path2D(); d(p); return p; }
/** closed smooth shape: [x, y] corners, each rounded with radius r */
export function rounded(pts: V2[], r: number): Path2D {
  const p = new Path2D(), n = pts.length;
  const s = mix(pts[n - 1], pts[0], 0.5);
  p.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = mix(a, pts[(i + 1) % n], 0.5);
    p.arcTo(a[0], a[1], b[0], b[1], r);
    p.lineTo(b[0], b[1]);
  }
  p.closePath();
  return p;
}
export function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); return p;
}
export function capsule(x0: number, y0: number, x1: number, y1: number, r: number): Path2D {
  const a = Math.atan2(y1 - y0, x1 - x0), p = new Path2D();
  p.arc(x0, y0, r, a + Math.PI / 2, a + Math.PI * 1.5);
  p.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2);
  p.closePath();
  return p;
}

/** ink behind a shape, a little heavier along the bottom */
export function inkOf(g: G, p: Path2D, w = LINE) {
  g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = w * 2;
  g.stroke(p);
  g.save(); g.translate(0, -1.8); g.stroke(p); g.restore();
}
/** one baked soft shade on the side away from the light (shade = which side it is on) */
export function shadeOf(g: G, p: Path2D, shade: number, d = 13, col = SHADE) {
  g.save();
  g.clip(p);
  const q = new Path2D();
  q.rect(-600, -400, 1200, 1200);
  q.addPath(p, new DOMMatrix().translate(-shade * d, d * 0.55));
  g.fillStyle = col;
  g.fill(q, 'evenodd');
  g.restore();
}
/** ink, flat paint, detail clipped to the shape, shade */
export function paint(g: G, p: Path2D, col: string | CanvasPattern, shade = 0, detail?: (g: G) => void, ink = LINE, d = 13) {
  if (ink > 0) inkOf(g, p, ink);
  g.fillStyle = col; g.fill(p);
  if (detail) { g.save(); g.clip(p); detail(g); g.restore(); }
  if (shade) shadeOf(g, p, shade, d, col === SKIN ? SKIN_SHADE : SHADE);
}
export function line(g: G, pts: V2[], w = SEAM, col = INK, dash?: number[]) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  if (dash) g.setLineDash(dash);
  g.stroke();
  if (dash) g.setLineDash([]);
}
export function curve(g: G, a: V2, c: V2, b: V2, w = SEAM, col = INK, dash?: number[]) {
  g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  if (dash) g.setLineDash(dash);
  g.stroke();
  if (dash) g.setLineDash([]);
}

// ---------------------------------------------------------------- limb tubes
export interface Tube { pts: V2[]; at: number[]; len: number; w0: number; w1: number }
/** shoulder -> elbow -> hand (or hip -> knee -> ankle) as a smooth centre line */
export function tubeOf(a: V2, e: V2, b: V2, w0: number, w1: number, round = 0.45): Tube {
  const p0 = mix(a, e, 1 - round), p1 = mix(e, b, round), pts: V2[] = [];
  const seg = (u: V2, v: V2, n: number) => { for (let i = 0; i < n; i++) pts.push(mix(u, v, i / n)); };
  seg(a, p0, 7);
  for (let i = 0; i < 12; i++) { const t = i / 12; pts.push(mix(mix(p0, e, t), mix(e, p1, t), t)); }
  seg(p1, b, 7); pts.push(b);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, len: at[at.length - 1] || 1, w0, w1 };
}
/** point, direction and width at a fraction of the tube's length */
export function along(t: Tube, u: number): { p: V2; a: number; w: number } {
  const s = Math.min(1, Math.max(0, u)) * t.len;
  let i = 1; while (i < t.pts.length - 1 && t.at[i] < s) i++;
  const a = t.pts[i - 1], b = t.pts[i], d = t.at[i] - t.at[i - 1];
  const k = d > 0 ? (s - t.at[i - 1]) / d : 0;
  return { p: mix(a, b, k), a: Math.atan2(b[1] - a[1], b[0] - a[0]), w: t.w0 + (t.w1 - t.w0) * (s / t.len) };
}
function section(t: Tube, from: number, to: number): { p: V2; w: number }[] {
  const out = [along(t, from)];
  for (let i = 1; i < t.pts.length - 1; i++) { const u = t.at[i] / t.len; if (u > from && u < to) out.push({ p: t.pts[i], a: 0, w: t.w0 + (t.w1 - t.w0) * u }); }
  out.push(along(t, to));
  return out;
}
/** neighbouring pieces of nearly the same width go into one stroke */
function strokeSection(g: G, sec: { p: V2; w: number }[], col: string | CanvasPattern, extra: number, dx = 0, dy = 0, wk = 1) {
  g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  let cur = -1;
  for (let i = 1; i < sec.length; i++) {
    const w = Math.round((((sec[i - 1].w + sec[i].w) / 2) * wk + extra) * 1.6) / 1.6;
    if (w !== cur) {
      if (cur >= 0) g.stroke();
      g.beginPath(); g.lineWidth = cur = w;
      g.moveTo(sec[i - 1].p[0] + dx, sec[i - 1].p[1] + dy);
    }
    g.lineTo(sec[i].p[0] + dx, sec[i].p[1] + dy);
  }
  if (cur >= 0) g.stroke();
}
export function tubeInk(g: G, t: Tube, ink = LINE - 0.8, from = 0, to = 1) {
  const s = section(t, from, to);
  strokeSection(g, s, INK, ink * 2);
  strokeSection(g, s, INK, ink * 2, 0, -1.6);
}
export function tubeFill(g: G, t: Tube, col: string | CanvasPattern, from = 0, to = 1, grow = 0) {
  strokeSection(g, section(t, from, to), col, grow);
}
/** the shade stripe of a tube: one path, so the alpha does not pile up */
export function tubeShade(g: G, t: Tube, shade: number, col = SHADE, from = 0, to = 1) {
  if (!shade) return;
  const s = section(t, from, to);
  g.beginPath();
  for (let i = 0; i < s.length; i++) {
    const a = s[Math.max(0, i - 1)].p, b = s[Math.min(s.length - 1, i + 1)].p;
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
    if (nx * shade - ny * 0.6 < 0) { nx = -nx; ny = -ny; }
    const x = s[i].p[0] + nx * s[i].w * 0.27, y = s[i].p[1] + ny * s[i].w * 0.27;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.strokeStyle = col; g.lineWidth = Math.min(t.w0, t.w1) * 0.42; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke();
}
/** a line across the tube at fraction u (seams, cuffs), slightly curved */
export function ring(g: G, t: Tube, u: number, w = SEAM, col = INK, k = 1) {
  const q = along(t, u), nx = -Math.sin(q.a), ny = Math.cos(q.a), r = (q.w / 2) * k;
  curve(g, [q.p[0] + nx * r, q.p[1] + ny * r], [q.p[0] + Math.cos(q.a) * 4, q.p[1] + Math.sin(q.a) * 4], [q.p[0] - nx * r, q.p[1] - ny * r], w, col);
}
/** a ribbed cuff: a band with its own ink that ends the sleeve or the leg */
export function cuff(g: G, p: V2, a: number, wide: number, long: number, col: string, shade: number, rib = 'rgba(22,12,14,0.28)') {
  g.save(); g.translate(p[0], p[1]); g.rotate(a);
  const q = rounded([[-long, wide / 2], [2, wide / 2 - 1], [2, -wide / 2 + 1], [-long, -wide / 2]], 4);
  paint(g, q, col, 0, () => {
    for (let y = -wide / 2 + 4; y < wide / 2 - 2; y += 4.6) line(g, [[-long, y], [3, y]], 1.6, rib);
  }, 3.6);
  if (shade) {
    const up = -Math.sin(a) * shade - Math.cos(a) * 0.6 > 0;
    g.fillStyle = SHADE; g.fillRect(-long, up ? wide * 0.12 : -wide * 0.45, long + 1, wide * 0.33);
  }
  g.restore();
}

// ---------------------------------------------------------------- hands
/** the hand is made of blobs: all their ink first, then all their skin, so they read as one shape */
function blobs(g: G, list: Path2D[], shade: number, creases?: () => void, ink = 3.9) {
  for (const p of list) inkOf(g, p, ink);
  g.fillStyle = SKIN;
  for (const p of list) g.fill(p);
  if (shade) shadeOf(g, list[0], shade, 6, SKIN_SHADE);      // only the palm: overlapping blobs would cancel out
  creases?.();
}
/**
 * `dir` = direction from the wrist to the fingers (radians, y up); side -1 = viewer's left hand. `part`: 'all', or 'back' then
 * 'front' around something held (the palm behind it, the fingers over it).
 */
export function hand(g: G, x: number, y: number, dir: number, shape: HandShape, side: -1 | 1, shade: number, part: 'all' | 'back' | 'front' = 'all') {
  g.save();
  g.translate(x, y);
  if (part !== 'all') {
    g.rotate(dir);
    if (side > 0) g.scale(1, -1);
    if (part === 'back') blobs(g, [ellipse(-2, 0, 12, 11.5)], shade);
    else {
      // curled fingers over the thing (one soft block with creases), then the thumb
      paint(g, rounded([[0, -10], [12, -10], [12, 12], [0, 12]], 5.5), SKIN, 0, undefined, 3.6);
      for (const yy of [-4.5, 1, 6.5]) line(g, [[4.5, yy], [11.5, yy]], 2);
      paint(g, capsule(-9, -11.5, 2, -13, 4.4), SKIN, 0, undefined, 3.4);
    }
    g.restore();
    return;
  }
  if (shape === 'thumb') {
    // the thumb always points up, the knuckles toward the body
    g.rotate(dir);
    g.restore(); g.save(); g.translate(x, y); g.scale(side, 1);
    blobs(g, [rounded([[-13, -12], [12, -12], [13, 9], [-12, 10]], 9), capsule(3, 7, 6, 22, 5.6)], shade, () => {
      for (const yy of [-6, 0.5]) curve(g, [-13, yy], [-5, yy - 1.5], [3, yy], 2.6);
      curve(g, [-3, 9], [2, 6], [9, 8], 2.4);
    });
    g.restore();
    return;
  }
  g.rotate(dir);
  if (side > 0) g.scale(1, -1);       // the thumb is on the inner side
  if (shape === 'open') {
    const list = [ellipse(-2, 0, 10.5, 11)];
    const f: [number, number][] = [[-0.7, 17], [-0.22, 20], [0.26, 19.5], [0.74, 16.5]];
    for (const [a, l] of f) list.push(capsule(Math.cos(a) * 4, Math.sin(a) * 6, Math.cos(a) * l, Math.sin(a) * l, 3.5));
    list.push(capsule(-4, -7, 1, -18, 4));
    blobs(g, list, shade, () => {
      for (const a of [-0.46, 0.02, 0.5]) line(g, [[Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a) * 17, Math.sin(a) * 17]], 2.2);
    }, 3.6);
  } else if (shape === 'flat') {
    blobs(g, [rounded([[-11, -10.5], [17, -9], [17, 9], [-11, 10.5]], 8.5), capsule(-4, -8, 6, -13.5, 4.2)], shade, () => {
      for (const yy of [-3.2, 3.2]) line(g, [[6, yy], [16, yy]], 2.2);
      curve(g, [-5, -8], [2, -9], [6, -10], 2.2);
    });
  } else if (shape === 'point') {
    blobs(g, [ellipse(-1, 1, 11.5, 12), capsule(3, -6, 23, -6.5, 4.6)], shade, () => {
      for (const yy of [1, 7]) curve(g, [2, yy], [8, yy + 0.5], [12, yy - 1], 2.4);
      curve(g, [-6, -2], [1, -4], [4, 0], 2.4);
    });
  } else if (shape === 'fist' || shape === 'grip') {
    blobs(g, [rounded([[-11, -12], [13, -12], [13, 12], [-11, 12]], 9.5)], shade, () => {
      for (const yy of [-5.5, 0.5, 6.5]) curve(g, [13, yy], [8, yy + 1], [3, yy], 2.4);
      curve(g, [-6, -11], [4, -9], [3, -1], 2.8);
    });
  } else {
    blobs(g, [ellipse(1, 0, 13.5, 11.5), capsule(-3, -7, 7, -11.5, 4.6)], shade, () => {
      curve(g, [-1, -7.5], [5, -7], [9, -9], 2.2);
      for (const yy of [-1.5, 4.5]) line(g, [[9, yy], [13.5, yy]], 2);
    });
  }
  g.restore();
}

// ---------------------------------------------------------------- feet
const SOCK_GREY = '#9EA3B0';
function laces(g: G, pts: V2[], col: string) {
  for (const [x, y] of pts) { line(g, [[x - 5, y - 2], [x + 5, y + 2]], 2.2, col); line(g, [[x - 5, y + 2], [x + 5, y - 2]], 2.2, col); }
}
function zig(g: G, x0: number, x1: number, y: number, h: number, col: string, w: number) {
  const p: V2[] = [];
  for (let x = x0, i = 0; x <= x1; x += 5, i++) p.push([x, y + (i % 2 ? h : 0)]);
  line(g, p, w, col);
}
/**
 * A foot seen from the front, toes turned a little outward. (x, y) = the ankle; the sole is 12 below it. rot turns it.
 * Beyond about 63 degrees the sole shows (a heel-stand). `s` mirrors: -1 = viewer's left foot.
 */
export function foot(g: G, x: number, y: number, rot: number, kind: Feet, s: -1 | 1, shade: number) {
  g.save();
  g.translate(x, y);
  if (Math.abs(rot) > 1.1) { g.rotate(rot - Math.sign(rot) * Math.PI / 2 - s * 0.06); soleView(g, kind, s, shade); g.restore(); return; }
  g.rotate(rot);
  g.scale(s, 1);                       // from here on +x is outward
  const sh = shade * s;
  if (kind === 'boots') {
    const top = rounded([[-14, -4], [-14, 28], [14, 28], [15, 0]], 5);
    paint(g, top, '#C98A45', sh, () => { line(g, [[-15, 21], [15, 21]], 2, '#8F5B2A', [4, 3]); }, 4.8);
    const sole = rounded([[-18, -3], [26, -4], [27, -13], [-17, -13]], 4.5);
    const toe = rounded([[-17, -9], [-15, 4], [-2, 8], [17, 3], [27, -3], [25, -9]], 8);
    paint(g, sole, '#4A3128', sh, () => { for (let i = -14; i < 26; i += 7) line(g, [[i, -13], [i, -10]], 2, INK); }, 3.8);
    paint(g, toe, '#D79A52', sh, () => {
      curve(g, [-16, -4], [6, 4], [27, -5], 1.8, '#8F5B2A', [4, 3]);
    }, 3.4);
    paint(g, rounded([[-16, 31], [16, 31], [16, 25], [-16, 25]], 3), '#8F5B2A', sh, undefined, 3.6);
    line(g, [[-6, 23], [-4, 8]], 2.2, '#8F5B2A'); line(g, [[7, 23], [8, 8]], 2.2, '#8F5B2A');
    laces(g, [[1, 19], [2, 12]], '#4A2A1C');
  } else if (kind === 'slippers') {
    paint(g, rounded([[-13, -6], [-12, 12], [13, 12], [15, -4]], 6), SOCK_GREY, sh);
    paint(g, rounded([[-17, -5], [25, -5], [26, -13], [-17, -13]], 4), '#22346A', sh, () => { line(g, [[-18, -9], [28, -9]], 1.6, '#3D57A0'); }, 4);
    paint(g, rounded([[-13, -6], [21, -6], [22, 1], [-12, 2]], 3.5), SOCK_GREY, 0, undefined, 3.2);
    for (const t of [2, 9, 16]) line(g, [[t, -5], [t + 0.8, -2]], 1.6, '#676C7C');
    const strap = rounded([[-16, -1], [-13, 9], [1, 12], [17, 7], [21, -1]], 4.5);
    paint(g, strap, '#2F478F', sh, () => { for (let i = -9; i < 18; i += 6) line(g, [[i, 2], [i + 2, 8]], 2.2, '#4D68B8'); }, 3.2);
  } else if (kind === 'turf') {
    for (let i = -13; i <= 23; i += 7.2) paint(g, ellipse(i, -12, 2.8, 3.2), '#2B1B1E', 0, undefined, 2.4);
    paint(g, rounded([[-16, -3], [26, -4], [26, -10], [-16, -10]], 3), '#3A2628', 0, undefined, 3.6);
    paint(g, rounded([[-14, -6], [-13, 10], [0, 13], [12, 6], [26, -2], [25, -7]], 7), '#F0592B', sh, () => {
      line(g, [[9, -7], [15, 8]], 3.4, '#FFD9A0'); line(g, [[16, -7], [21, 4]], 3.4, '#FFD9A0');
      curve(g, [-15, -3], [6, 1], [27, -4], 1.6, '#8C2A12', [3, 3]);
    }, 4.4);
    paint(g, rounded([[-11, 6], [7, 6], [9, 13], [-12, 13]], 3.4), '#C43E1C', 0, undefined, 3);
    laces(g, [[-2, 7], [1, 2], [4, -2]], '#FFFFFF');
  } else if (kind === 'bare') {
    const p = rounded([[-12, -12], [-11, 10], [11, 10], [13, 0], [25, -5], [24, -12]], 8);
    paint(g, p, SKIN, sh, undefined, 4.6);
    for (const t of [5, 11, 17]) curve(g, [t, -12], [t + 1.5, -9], [t + 1, -6], 2.2);
  } else {
    const col = kind === 'sockOrn' ? '#FBEFD6' : SOCK_GREY;
    const p = rounded([[-13, -12], [-13, 21], [13, 21], [14, 1], [26, -4], [25, -12]], 7.5);
    paint(g, p, col, sh, () => {
      curve(g, [-14, -5], [-4, 3], [3, -13], 2.4, kind === 'sockOrn' ? '#C9AE82' : '#777C8C');   // heel seam
      if (kind === 'sockOrn') {
        g.fillStyle = '#1E7F7C'; g.fillRect(-15, 7, 31, 13);
        zig(g, -15, 16, 10, 6, '#FBEFD6', 2.6);
        line(g, [[-15, 6], [16, 6]], 3.4, '#B5493C'); line(g, [[-15, 20], [16, 20]], 3, '#B5493C');
        for (let i = -8; i < 24; i += 8) paint(g, rounded([[i, -4], [i + 2.6, -1], [i, 2], [i - 2.6, -1]], 0.5), '#B5493C', 0, undefined, 0);
      } else {
        for (let i = -12; i < 15; i += 4.4) line(g, [[i, 14], [i, 22]], 1.6, '#6F7484');
        line(g, [[-15, 13], [16, 13]], 2, '#6F7484');
      }
    }, 4);
    line(g, [[17, -4], [20, -11]], 1.8, kind === 'sockOrn' ? '#C9AE82' : '#777C8C');
    if (kind === 'sockTorn') {
      paint(g, ellipse(16, -5, 6.2, 5.2, -0.3), '#5E6272', 0, undefined, 1.2);
      paint(g, ellipse(16.5, -5.2, 4.6, 4.2, -0.3), SKIN, 0, undefined, 1.4);
      curve(g, [14.8, -3.4], [16.8, -2], [18.8, -3.6], 1.3, '#C98F86');
    }
  }
  g.restore();
}
/** heel on the ground, toes up: the sole faces the lens */
function soleView(g: G, kind: Feet, s: -1 | 1, shade: number) {
  g.scale(s, 1);
  const sh = shade * s;
  g.scale(0.9, 0.9);
  const out = rounded([[-11, -16], [-17, 14], [-13, 30], [12, 31], [18, 16], [12, -16]], 11);
  if (kind === 'turf' || kind === 'boots' || kind === 'slippers') {
    const base = kind === 'turf' ? '#3A2628' : kind === 'boots' ? '#4A3128' : '#22346A';
    paint(g, out, base, sh, () => {
      if (kind === 'turf') for (let j = -10; j < 30; j += 8) for (let i = -11; i < 16; i += 8) paint(g, ellipse(i + (j % 2 ? 2 : 0), j, 2.1, 2.1), '#F0592B', 0, undefined, 0.8);
      else for (let j = -10; j < 30; j += 7) zig(g, -16, 18, j, 3, kind === 'boots' ? '#2A1A14' : '#4D68B8', 2.4);
    });
    return;
  }
  if (kind === 'bare') {
    paint(g, out, SKIN, sh);
    for (let i = 0; i < 5; i++) paint(g, ellipse(-10 + i * 5.6, 31 - Math.abs(i - 1) * 1.6, i === 0 ? 4.6 : 3.4, i === 0 ? 5.6 : 4.2), SKIN, 0, undefined, 3);
    return;
  }
  const col = kind === 'sockOrn' ? '#FBEFD6' : SOCK_GREY;
  paint(g, out, col, sh, () => {
    curve(g, [-18, 17], [0, 23], [19, 17], 2.4, kind === 'sockOrn' ? '#B5493C' : '#777C8C');
    curve(g, [-16, -4], [0, 3], [17, -4], 2.4, kind === 'sockOrn' ? '#B5493C' : '#777C8C');
    if (kind === 'sockOrn') {
      g.fillStyle = '#1E7F7C'; g.fillRect(-20, -18, 40, 10);
      zig(g, -20, 20, -16, 5, '#FBEFD6', 2.4);
    }
  });
  if (kind === 'sockTorn') {
    paint(g, ellipse(-5, 25, 6, 6.4), '#5E6272', 0, undefined, 1.2);
    paint(g, ellipse(-5, 25.6, 4.4, 5), SKIN, 0, undefined, 1.6);
    curve(g, [-8, 29], [-5, 31], [-2, 29], 1.5, '#C98F86');
  }
}
