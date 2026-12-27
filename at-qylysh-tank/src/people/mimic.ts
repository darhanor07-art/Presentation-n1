// The living face of this film: one parametric painter over muscle channels (types.ts, Mimic). A FaceName is a ready-made set of them; every channel is
// continuous, so any mix of two faces is a real in-between. Head space as in face.ts: centre origin, x right, y DOWN, skull top -69, chin 80.
import type { Face, FaceName, Mimic, PersonSpec, V2 } from '../types';
import { EYE, INK, MOUTH, NOSE, OUT, TONGUE, cheek, clamp, drop, lerp, stroke, type G, type P } from './face';

export const REST: Mimic = { bi: 0, bo: 0, bk: 0, lu: 0, ll: 0, ch: 0, pu: 1, wet: 0, tear: 0, nw: 0, nf: 0, nl: 0, mw: 0, mc: 0, ms: 0, mo: 0, mt: 0, mp: 0, ml: 0, jw: 0, cb: 0, cp: 0, pale: 0, vein: 0, jx: 0, jy: 0 };
export const CHANNELS = Object.keys(REST) as (keyof Mimic)[];
type M = Partial<Mimic>;

export const MIMICS: Record<FaceName, M> = {
  calm: {},
  smile: { mc: 0.7, ch: 0.45, nl: 0.2 },
  grin: { mc: 0.8, mo: 0.24, mw: 0.35, ch: 0.65, nl: 0.45 },
  laugh: { mc: 0.9, mo: 0.6, mw: 0.45, ch: 1, lu: -0.8, bi: 0.2, bo: 0.25, nl: 0.8 },
  joy: { mc: 0.9, mo: 0.42, mw: 0.35, ch: 0.6, bi: 0.35, bo: 0.4, nl: 0.5 },
  sigh: { lu: -0.45, mo: 0.14, mw: -0.5, bi: 0.4, nf: 0.3 },
  tired: { lu: -0.55, bi: 0.3, bo: -0.25, mc: -0.25, cp: -0.45, nl: 0.2 },
  notbad: { lu: -0.2, bi: -0.1, bo: 0.55, mc: -0.65, mp: 0.45, cb: 0.55 },
  scrunch: { lu: -0.95, nw: 1, bk: 0.8, bi: -0.3, mc: -0.2, ll: 0.8, nl: 0.7 },
  proud: { lu: -0.3, mc: 0.35, ms: 0.45, bo: 0.2 },
  focus: { lu: -0.15, bi: -0.35, bk: 0.4, mp: 0.3, ll: 0.3 },
  startled: { lu: 0.8, bi: 0.6, bo: 0.6, mo: 0.24, mw: -0.6, pu: 0.8 },
  sleepy: { lu: -0.66, bi: 0.1, bo: -0.1 },
  yawn: { lu: -0.95, mo: 0.95, mw: -0.3, bi: 0.4, bo: 0.3 },
  hopeful: { lu: 0.38, bi: 0.6, bo: 0.15, mo: 0.13, mc: 0.15, mw: -0.2, pu: 1.18, wet: 0.2 },
  effort: { lu: -0.7, ll: 0.8, bk: 0.8, bi: -0.5, mt: 0.8, jw: 0.8, nw: 0.3, pale: -0.6, nl: 0.6 },
  think: { bo: 0.3, ms: 0.5, mp: 0.3 },
  pant: { mo: 0.4, lu: -0.3, bi: 0.5, pale: -0.5, nf: 0.9, mw: -0.15 },
  panic: { lu: 1, pu: 0.65, bi: 1, bo: 0.4, mo: 0.6, mw: -0.1, mc: -0.4, pale: 0.8, nf: 0.6 },
  angry: { bi: -1, bo: 0.35, bk: 0.9, lu: -0.1, ll: 0.5, mc: -0.7, nf: 0.7, pale: -0.7, vein: 0.5, nl: 0.6, mp: 0.4 },
  stunned: { lu: 0.65, bi: 0.4, mo: 0.16, mw: -0.4, pu: 0.75, pale: 0.3 },
  content: { lu: -0.9, mc: 0.55, ch: 0.3 },
  shout: { mo: 0.7, mw: 0.2, lu: 0.2, bi: 0.2, nl: 0.6 },
  wonder: { lu: 0.6, bi: 0.6, bo: 0.7, mo: 0.2, mw: -0.6, pu: 1.18 },
  grim: { lu: -0.26, bi: -0.5, bo: 0.05, bk: 0.55, ll: 0.35, mc: -0.5, mp: 0.55, jw: 0.4, nl: 0.35 },
  dread: { lu: 0.9, pu: 0.66, bi: 0.85, bo: -0.05, bk: 0.38, mo: 0.12, mw: -0.42, mc: -0.2, pale: 0.8, nf: 0.4 },
  resolve: { lu: 0.08, bi: -0.7, bo: 0.2, bk: 0.7, ll: 0.5, mp: 0.55, mc: -0.15, jw: 0.85, nf: 0.55, nl: 0.25 },
  sorrow: { lu: -0.36, bi: 0.9, bo: -0.5, bk: 0.4, mc: -0.65, cb: 0.3, wet: 0.35, mw: -0.1 },
  cry: { mo: 0.95, mw: 0.6, mc: -0.15, nw: 0.55, bk: 0.9, bi: -0.8, bo: 0.3, nl: 1, pale: -0.6, vein: 1, lu: 0.22, ll: 0.55, nf: 0.8 },
  tender: { lu: -0.36, ch: 0.38, bi: 0.38, bo: -0.1, mc: 0.32, ll: 0.2, nl: 0.15 },
  shut: { lu: -1, bi: 0.12, mp: 0.12 },
  teeth: { mt: 0.92, jw: 1, bk: 0.82, bi: -0.72, bo: 0.2, ll: 0.7, mw: 0.55, nw: 0.4, nl: 0.85, lu: 0.05, pale: -0.4, nf: 0.6, vein: 0.4 },
  weep: { bi: 0.9, bo: -0.35, bk: 0.25, wet: 1, mc: 0.45, cb: 0.65, ch: 0.42, lu: 0.02, nl: 0.25, ml: -0.15 },
  listen: { lu: 0.28, ms: 0.55, bi: 0.15, bo: 0.25, mo: 0.07, mw: -0.4, pu: 0.9 },
  bitter: { ms: 0.75, mc: -0.35, mp: 0.4, lu: -0.42, ll: 0.45, bi: -0.25, bk: 0.4, nf: 0.75, nl: 0.55 },
};
/** where the eyes rest in a face (added to face.look) */
const GAZE: Partial<Record<FaceName, V2>> = { sigh: [0, -0.9], tired: [0, -0.25], notbad: [0.85, 0.7], think: [-0.7, 0.8], sorrow: [0, -0.45], tender: [0, -0.3], hopeful: [0, 0.3], shout: [0, 0.2], wonder: [0, 0.5], listen: [0.9, 0.05], bitter: [-0.25, -0.3], weep: [0, 0.1] };

/** what act() adds in a gallop: how far the viewer's left jowl lags behind (units), and where the hanging things still are */
export type LiveFace = Face & { lag?: number; sw?: number };
/** the channels a Face stands for: its name, then its own muscles, blink, brow lift and blush */
export function mimicOf(f?: Face): Mimic {
  const m: Mimic = { ...REST, ...MIMICS[f?.name ?? 'calm'], ...f?.m };
  if (f?.blink) m.lu = lerp(m.lu, -1, clamp(f.blink));
  if (f?.brow) { m.bi += f.brow / 9; m.bo += f.brow / 9; }
  if (f?.blush) m.pale -= f.blush * 0.5;
  return m;
}
export const gazeOf = (f?: Face): V2 => { const a = GAZE[f?.name ?? 'calm'] ?? [0, 0], b = f?.look ?? [0, 0]; return [clamp(a[0] + b[0], -1, 1), clamp(a[1] + b[1], -1, 1)]; };
/** a face between two faces, k 0 = a, 1 = b. The returned look already holds the resting gaze of both, so it is given in full */
export function mixFace(a: FaceName | Face, b: FaceName | Face, k: number): Face {
  const A = typeof a === 'string' ? { name: a } : a, B = typeof b === 'string' ? { name: b } : b, x = mimicOf(A), y = mimicOf(B), m = {} as Mimic;
  for (const c of CHANNELS) m[c] = lerp(x[c], y[c], k);
  const name = k < 0.5 ? A.name : B.name, p = gazeOf(A), q = gazeOf(B), own = GAZE[name] ?? [0, 0];
  return { name, m, look: [lerp(p[0], q[0], k) - own[0], lerp(p[1], q[1], k) - own[1]] };
}

// ------------------------------------------------------------------ one man's build
export type Nose = 'straight' | 'hawk' | 'broad' | 'short' | 'bump' | 'long' | 'round';
export interface Build {
  nose?: Nose; eyes?: 'narrow' | 'round' | 'hooded' | 'wide'; brows?: 'bushy' | 'thin' | 'joined' | 'gap';
  jaw?: 'square' | 'pointed' | 'cleft' | 'long' | 'round' | 'double';
  bones?: number; lips?: number; ears?: number;          // cheekbones 0..1, lip fullness and ear size (1 = plain)
  skin?: string; red?: number; freckles?: boolean; peel?: boolean;
  /** temperament: every expression is scaled by gain and shifted by add; asym lowers one brow */
  gain?: number; add?: M; asym?: number;
}
export const SKINS = ['#F9E6D2', '#F6DFC6', '#F2D7BA', '#EFD0B0', '#ECCAA6', '#E9C39C'];
const LIMIT: Partial<Record<keyof Mimic, [number, number]>> = { bi: [-1, 1], bo: [-1, 1], lu: [-1, 1], mw: [-1, 1], mc: [-1, 1], ms: [-1, 1], ml: [-1, 1], cp: [-1, 1], pale: [-1, 1], pu: [0.6, 1.2], jx: [-12, 12], jy: [-12, 12] };
function temper(m: Mimic, b: Build): Mimic {
  const out = { ...m }, gain = b.gain ?? 1;
  for (const c of CHANNELS) {
    if (c === 'jx' || c === 'jy' || c === 'tear') continue;
    let v = REST[c] + (m[c] - REST[c]) * gain;
    if (!(c === 'lu' && m.lu < -0.9)) v += b.add?.[c] ?? 0;         // a shut eye stays shut
    const [lo, hi] = LIMIT[c] ?? [0, 1];
    out[c] = clamp(v, lo, hi);
  }
  return out;
}
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const tone = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))))})`; };
const toHex = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };
/** his skin now: drained and cool, or warm with blood */
export const skinOf = (b: Build, pale: number) => { const s = b.skin ?? SKINS[0]; return pale > 0 ? toHex(s, '#EDEAEE', pale * 0.62) : toHex(s, '#EE9C82', -pale * 0.34); };

// ------------------------------------------------------------------ contour
/** the outline of the head; the lower part moves: jaw down, jaw muscle, cheeks, the jolt */
export function contour(turn: number, wide: V2, b: Build, m: Mimic, lag = 0): Path2D {
  const t = turn * 5, J = b.jaw;
  const corner = (J === 'square' ? 5 : J === 'pointed' ? -10 : J === 'round' ? -2 : J === 'long' ? -4 : J === 'double' ? 3 : 0) + m.jw * 3.4;
  const chin = (J === 'long' ? 6 : J === 'pointed' ? 3 : J === 'double' ? 3 : 0) + m.mo * 11;
  const bone = (b.bones ?? 0) * 3, cp = m.cp * 4.5;
  // a point of the outline: y says how much of the loose skin's movement it takes
  const at = (x: number, y: number): P => {
    const low = clamp((y - 4) / 68), loose = clamp((y - 8) / 40);
    let dx = 0;
    if (y > -4 && y < 34) dx += Math.sign(x) * bone * 0.7;
    if (y > 20 && y < 66) dx += Math.sign(x) * (cp + (y > 34 ? m.jw * 3.4 : 0));
    const jy = m.jy + (x < -20 ? lag : x > 20 ? 0 : lag / 2);
    if (y > 26 && y < 74) dx += Math.sign(x) * Math.max(0, -jy) * 0.45;
    if (y >= 55) dx += Math.sign(x) * corner * (Math.abs(x) > 20 ? 1 : 0.4);
    return [(x + dx + m.jx * loose) * wide[0], (y + chin * low * low - jy * loose) * wide[1]];
  };
  const p = new Path2D();
  const mv = (a: P) => p.moveTo(a[0], a[1]), c = (a: P, d: P, e: P) => p.bezierCurveTo(a[0], a[1], d[0], d[1], e[0], e[1]);
  mv(at(0, -69));
  c(at(44, -69), at(72, -46), at(73 + t * 0.3, -12));
  c(at(74 + t * 0.4, 8), at(77 + t, 24), at(75 + t, 40));
  c(at(73 + t, 59), at(60 + t, 71), at(38 + t * 1.3, 76));
  c(at(24 + t * 1.8, 79.5), at(12 + t * 2, 80), at(t * 2, 80));
  c(at(-12 + t * 2, 80), at(-24 + t * 1.8, 79.5), at(-38 + t * 1.3, 76));
  c(at(-60 + t, 71), at(-73 + t, 59), at(-75 + t, 40));
  c(at(-77 + t, 24), at(-74 + t * 0.4, 8), at(-73 + t * 0.3, -12));
  c(at(-72, -46), at(-44, -69), at(0, -69));
  p.closePath();
  return p;
}
function ear(g: G, side: 1 | -1, turn: number, k: number, skin: string, jy: number) {
  const far = Math.max(0, turn * side), near = Math.max(0, -turn * side);
  if (far > 0.85) return;
  g.save();
  g.translate(side * (78 - near * 17 - far * 20), 11 - jy * 0.3);
  g.scale(side * (1 - far * 0.4) * k, k);
  const p = new Path2D();
  p.moveTo(-6, -17); p.bezierCurveTo(8, -26, 19, -14, 16, 1); p.bezierCurveTo(14, 13, 8, 23, -1, 20); p.bezierCurveTo(-8, 17, -9, -10, -6, -17);
  g.strokeStyle = INK; g.lineWidth = 11; g.stroke(p);
  g.fillStyle = tone(skin, '#D99282', 0.14); g.fill(p);
  stroke(g, NOSE, 3.6, () => { g.moveTo(1, -10); g.bezierCurveTo(11, -13, 12, 1, 5, 7); g.quadraticCurveTo(2, 10, 4, 12); });
  g.restore();
}

// ------------------------------------------------------------------ skin relief
const BROWN = '122,58,52';
/** a fold: a tapered ink-brown stroke from a to b through c; alpha and width follow the muscle. fine: a soft shade on one side, a thin light on the other */
function fold(g: G, a: P, c: P, b: P, k: number, w: number, fine: boolean, col = BROWN) {
  if (k < 0.04) return;
  let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  if (ny < 0) { nx = -nx; ny = -ny; }                           // n looks down, away from the light
  if (fine) {
    stroke(g, `rgba(150,70,80,${0.13 * k})`, w * 2.6, () => { g.moveTo(a[0] + nx * w, a[1] + ny * w); g.quadraticCurveTo(c[0] + nx * w * 1.6, c[1] + ny * w * 1.6, b[0] + nx * w, b[1] + ny * w); });
    stroke(g, `rgba(255,250,240,${0.6 * k})`, w * 0.55, () => { g.moveTo(a[0] - nx * w, a[1] - ny * w); g.quadraticCurveTo(c[0] - nx * w * 1.4, c[1] - ny * w * 1.4, b[0] - nx * w, b[1] - ny * w); });
  }
  const h = w * (0.35 + 0.65 * Math.min(1, k));
  g.fillStyle = `rgba(${col},${Math.min(0.92, 0.25 + 0.75 * k)})`; g.beginPath(); g.moveTo(a[0], a[1]);
  g.quadraticCurveTo(c[0] + nx * h, c[1] + ny * h, b[0], b[1]); g.quadraticCurveTo(c[0] - nx * h, c[1] - ny * h, a[0], a[1]); g.fill();
}
/** a soft painted plane: a flat ellipse of shade or light */
function plane(g: G, x: number, y: number, rx: number, ry: number, a: number, col: string) {
  if (rx <= 0 || ry <= 0) return;
  g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill();
}

/** the same with no edge at all */
function soft(g: G, x: number, y: number, rx: number, ry: number, a: number, rgb: string, k: number) {
  if (k < 0.03) return;
  g.save(); g.translate(x, y); g.rotate(a); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(${rgb},${k})`); gr.addColorStop(0.55, `rgba(${rgb},${k * 0.6})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
}

/** a flat painted shape with one firm and one soft edge: full along a, gone at b */
function flat(g: G, a: P, b: P, k: number, draw: () => void) {
  const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
  gr.addColorStop(0, `rgba(128,58,92,${k})`); gr.addColorStop(0.45, `rgba(128,58,92,${k * 0.8})`); gr.addColorStop(1, 'rgba(128,58,92,0)');
  g.fillStyle = gr; g.beginPath(); draw(); g.fill();
}
/** under the brows, beside the nose and under the cheekbone away from the light, under the lower lip: each moves with its muscle */
function closePlanes(g: G, m: Mimic, b: Build, away: number, l: Lips) {
  for (const e of [-1, 1]) {
    const y = -15 - m.bi * 5 + m.bk * 1.6, yo = -15 - m.bo * 4 + m.bk;
    flat(g, [e * 30, (y + yo) / 2], [e * 30, (y + yo) / 2 + 8], 0.17, () => { g.moveTo(e * 11, y + 1); g.quadraticCurveTo(e * 30, (y + yo) / 2 - 5, e * 52, yo + 1); g.quadraticCurveTo(e * 30, (y + yo) / 2 + 9, e * 11, y + 1); });
  }
  const e = away, up = m.nw * 2.4, w = m.nf * 2.6;
  flat(g, [e * 7, 18], [e * (17 + w), 18], 0.17, () => { g.moveTo(e * 4, 2); g.quadraticCurveTo(e * 9, 15, e * (10 + w), 23 - up); g.quadraticCurveTo(e * (18 + w), 27 - up, e * (12 + w), 30 - up); g.quadraticCurveTo(e * (15 + w), 16, e * 4, 2); });
  const lift = m.ch * 6, hollow = clamp(-m.cp) + (b.bones ?? 0) * 0.5;
  flat(g, [e * 50, 24 - lift], [e * (46 - hollow * 4), 39 - lift + hollow * 5], 0.085 + hollow * 0.04, () => { g.moveTo(e * 72, 8 - lift * 0.6); g.bezierCurveTo(e * 62, 24 - lift, e * 50, 25 - lift, e * 45, 29 - lift); g.bezierCurveTo(e * 40, 36 - lift, e * 58, 42 - lift, e * 73, 32); });
  const x = (l.cl[0] + l.cr[0]) / 2, W = (l.cr[0] - l.cl[0]) * 0.32, top = l.lm + 6.5;
  flat(g, [x, top], [x, top + 6.5], 0.17, () => { g.moveTo(x - W, top + 1.5); g.quadraticCurveTo(x, top - 1.5, x + W, top + 1.5); g.quadraticCurveTo(x, top + 10, x - W, top + 1.5); });
}

// ------------------------------------------------------------------ eyes
const EYE_X = 31, EYE_Y = -1.5;
function eye(g: G, side: 1 | -1, m: Mimic, look: V2, b: Build, size: number, skin: string, age: number, fine: boolean) {
  const E = b.eyes, K = size, wx = E === 'narrow' ? 1.08 : E === 'round' ? 0.97 : 1, hy = E === 'narrow' ? 0.8 : E === 'round' ? 1.17 : 1;
  g.save(); g.translate(side * (EYE_X + (E === 'wide' ? 3.5 : 0)), EYE_Y); g.scale(side * K, K);      // local x+ = outer corner
  const lx = look[0] * side, ly = -look[1];
  let lu = m.lu + (E === 'hooded' ? -0.14 : 0);
  lu = clamp(lu + (ly > 0 ? -ly * 0.16 : -ly * 0.08) * (lu > -0.9 ? 1 : 0), -1, 1);          // the lids follow the gaze a little
  const shut = clamp(-lu), wide = clamp(lu);
  // corners and control heights of the two lids: rest is a flat-topped half oval
  let cy = lerp(-5.5, -2, wide), up = lerp(-5.5, -17.5, wide), low = 13.4 + wide * 1.5 - m.ll * 8.5 - m.ch * 6;
  if (shut > 0) { cy = lerp(-5.5, 0.5, shut); up = lerp(-5.5, 5.5, Math.pow(shut, 0.9)); low = lerp(low, 5.5, Math.pow(shut, 2)); }
  up *= hy; low = Math.max(up, low * hy);
  const w = 11.4 * wx, bot = 0.25 * cy + 0.75 * low, top = 0.25 * cy + 0.75 * up, gap = bot - top;
  const al = new Path2D(); al.moveTo(-w, cy); al.bezierCurveTo(-w * 0.62, up, w * 0.62, up, w, cy - 0.5 * wide); al.bezierCurveTo(w, low, -w, low, -w, cy);
  if (gap > 1.6) {
    const open = clamp(Math.max(wide / 0.55, Math.hypot(look[0], look[1]) * 1.5 - 0.35, (1 - m.pu) * 3));   // 0 = the plain dark eye of the old hand
    g.save(); g.clip(al);
    g.fillStyle = '#FFFDF9'; g.fill(al);
    const r = lerp(15.5, 8.4 * (0.45 + 0.55 * m.pu), open), ix = lx * 4.6, iy = lerp((top + bot) / 2, 0, open) + ly * 3;
    plane(g, ix, iy, r, r, 0, open > 0.02 ? tone(EYE, '#5A3424', open) : EYE);
    if (open > 0.05) { g.strokeStyle = EYE; g.lineWidth = 1.6; g.beginPath(); g.arc(ix, iy, r, 0, 7); g.stroke(); plane(g, ix, iy, r * 0.56 * m.pu, r * 0.56 * m.pu, 0, EYE); }
    if (wide > 0.2) plane(g, 0, up * 0.72, w, 2.4, 0, 'rgba(90,50,80,0.16)');
    const gy = lerp(Math.max(top + 3.6, (top + bot) / 2 - 3), iy - 3, open), big = 1 + m.wet * 0.45;
    plane(g, ix - 3 * side, gy, 2.3 * big, 2.3 * big, 0, '#fff');
    if (open > 0.5 || m.wet > 0.3) plane(g, ix + 2.8 * side, iy + 3.2, 1.2 * big, 1.2 * big, 0, 'rgba(255,255,255,0.9)');
    if (m.wet > 0.05) stroke(g, `rgba(190,226,248,${m.wet})`, 2 + m.wet * 2.6, () => { g.moveTo(-w, bot - 1.6); g.quadraticCurveTo(0, bot + 0.6, w, bot - 2.4); });
    g.restore();
    g.strokeStyle = EYE; g.lineWidth = 1.7; g.stroke(al);
    if (m.wet > 0.3) stroke(g, `rgba(255,255,255,${m.wet})`, 1.5, () => { g.moveTo(-6, bot + 0.2); g.quadraticCurveTo(0, bot + 1.6, 7, bot - 0.6); });
  }
  // the lid line carries the eye
  stroke(g, EYE, 4.2 + wide * 0.7 + shut * 0.7, () => { g.moveTo(-w - 0.8, cy + 0.2); g.bezierCurveTo(-w * 0.62, up - 0.3, w * 0.62, up - 0.3, w + 1, cy - 0.8 - 0.5 * wide); });
  if (shut > 0.85) stroke(g, EYE, 2, () => { g.moveTo(w - 1, cy + 0.6); g.lineTo(w + 3.4, cy + 3.4); });
  // the crease above the lid travels with it
  const cr = Math.max(E === 'hooded' ? 0.75 : 0, wide * 1.2 - 0.15, shut * 0.7, age * 0.35);
  if (cr > 0.1) fold(g, [-w * 0.8, top + cy * 0.2 - 3.4], [0, top - (E === 'hooded' ? 3.6 : 5.6) + shut * 1.5], [w * 0.95, top + cy * 0.2 - 4.2], cr * 0.8, 1.5, false);
  if (E === 'hooded') stroke(g, tone(skin, '#C08C8C', 0.34), 2.6, () => { g.moveTo(w * 0.1, top - 2.6); g.quadraticCurveTo(w * 0.9, top - 2, w + 2, cy - 0.5); });
  // under the eye: the tense lid, the pushed cheek
  const under = Math.max(m.ll, m.ch * 0.9, age * 0.3);
  if (under > 0.12 && shut < 0.97) fold(g, [-w * 0.75, bot + 4.6], [1, bot + 7.6 - m.ch * 5.5 - m.ll * 2], [w * 0.9, bot + 3 - m.ch * 1.5], under, 1.7, fine);
  const crow = clamp(Math.max(m.ch * 1.2 - 0.3, m.ll - 0.45, age - 0.6));
  if (crow > 0.05) { fold(g, [w + 3.5, -2], [w + 8, -4], [w + 12, -8], crow, 1.3, false); fold(g, [w + 3.5, 3], [w + 8, 4.5], [w + 12, 4], crow, 1.3, false); if (age > 0.6) fold(g, [w + 3, 7], [w + 7, 10], [w + 9, 13], crow, 1.1, false); }
  g.restore();
}

// ------------------------------------------------------------------ brows
function brow(g: G, side: 1 | -1, m: Mimic, b: Build, col: string, thick: number, arch: number, skin: string) {
  const s = m.ms * side * 0.38;                                  // one brow up with the mouth pulled to that side
  const bi = clamp(m.bi + s * 0.7, -1.1, 1.1) - (b.asym && side < 0 ? b.asym * 0.6 : 0), bo = clamp(m.bo + s, -1.1, 1.1) - (b.asym && side < 0 ? b.asym : 0);
  const K = thick * (b.brows === 'bushy' ? 1.28 : b.brows === 'thin' ? 0.74 : 1), lift = m.lu > 0 ? m.lu * 2 : 0;
  g.save(); g.translate(side * (EYE_X - m.bk * 3.5), -22.5 - lift + m.bk * 2.4); g.scale(side, 1);       // x: -18 inner .. +20 outer
  const yi = 1.4 - bi * 9.4 + Math.max(0, -bi) * 1.2, yo = -0.4 - bo * 6.6, mid = -5.6 - arch * 0.8 + (yi + yo) / 2;
  const kink = Math.max(0, bi) * (1 - Math.max(0, bo)) * 4.5;             // grief and fear: the inner half bends upward
  const tk = (u: number) => u * K, p = new Path2D();
  p.moveTo(-18, yi - tk(4) - m.bk * 1.4);
  p.bezierCurveTo(-9, yi - tk(4.6) - arch * 0.5 - kink * 0.4 - m.bk * 1.6, 7, mid - tk(1.6) + kink, 20, yo - tk(1));
  p.quadraticCurveTo(21.5, yo + tk(1.8), 17, yo + tk(2.2));
  p.bezierCurveTo(6, mid + tk(3.4) + kink, -6, yi + tk(3) - arch * 0.6, -16, yi + tk(5) + m.bk * 1);
  p.quadraticCurveTo(-21 - m.bk, yi + tk(3), -18, yi - tk(4) - m.bk * 1.4);
  p.closePath();
  g.fillStyle = col; g.fill(p); g.strokeStyle = col; g.lineWidth = 1.8; g.stroke(p);
  if (b.brows === 'bushy' || m.bk > 0.6) stroke(g, col, 2.2, () => { g.moveTo(-15, yi - tk(2)); g.lineTo(-20, yi - tk(5) - 1); g.moveTo(-8, yi - tk(3)); g.lineTo(-10, yi - tk(7)); if (b.brows === 'bushy') { g.moveTo(8, mid); g.lineTo(12, mid - tk(4)); g.moveTo(16, yo); g.lineTo(23, yo - 3); } });
  if (b.brows === 'joined') stroke(g, col, 2.4, () => { for (const [x, y] of [[-21, 0], [-24, 3], [-27, 0]]) { g.moveTo(x + 4, yi + y - 1); g.lineTo(x - 3, yi + y + 1); } });
  if (b.brows === 'gap' && side > 0) stroke(g, skin, 4, () => { g.moveTo(5, mid - tk(5)); g.lineTo(9, mid + tk(9)); });
  g.restore();
}

// ------------------------------------------------------------------ nose
function nose(g: G, b: Build, m: Mimic, skin: string, age: number, fine: boolean) {
  const N = b.nose ?? 'straight', up = m.nw * 2.6, wide = (N === 'broad' ? 4 : N === 'long' || N === 'hawk' ? -1 : 0) + m.nf * 3.4;
  if (fine) { stroke(g, 'rgba(178,100,96,0.18)', 6, () => { g.moveTo(3, 2); g.quadraticCurveTo(7, 14, 9 + (N === 'hawk' ? 3 : 0), 23); }); plane(g, -1.5, 23, 2.4, 4.6, 0.2, 'rgba(255,250,240,0.55)'); }
  const red = (b.red ?? 0) + clamp(-m.pale) * 0.3;
  if (red > 0.05) cheek(g, 1, 26 - up, 13 + (N === 'broad' || N === 'round' ? 3 : 0), Math.min(0.7, red * 0.65));
  stroke(g, tone(NOSE, '#7A3E38', 0.2), 4, () => {
    if (N === 'hawk') { g.moveTo(1, 7 - up); g.bezierCurveTo(10, 12, 14, 20, 10, 27 - up); g.quadraticCurveTo(7, 33 - up, 0, 29 - up); }
    else if (N === 'broad') { g.moveTo(3, 17); g.bezierCurveTo(4, 21, 9, 23, 7, 27 - up); g.quadraticCurveTo(0, 33 - up, -7, 27 - up); }
    else if (N === 'short') { g.moveTo(3, 19); g.quadraticCurveTo(9, 24 - up, 5, 27 - up); g.quadraticCurveTo(1, 28.5 - up, -3, 26.5 - up); }
    else if (N === 'bump') { g.moveTo(1, 8 - up); g.quadraticCurveTo(10, 12, 5, 17); g.quadraticCurveTo(3, 21, 10, 26 - up); g.quadraticCurveTo(6, 32 - up, -4, 29 - up); }
    else if (N === 'long') { g.moveTo(1, 7 - up); g.bezierCurveTo(3, 18, 9, 28, 7, 31 - up); g.quadraticCurveTo(3, 35 - up, -4, 31.5 - up); }
    else if (N === 'round') { g.moveTo(3, 16); g.quadraticCurveTo(4, 20, 7, 21 - up); g.bezierCurveTo(13, 27 - up, 7, 33 - up, -4, 29.5 - up); }
    else { g.moveTo(2, 15 - up * 0.5); g.bezierCurveTo(4, 21, 10, 25 - up, 6, 28 - up); g.quadraticCurveTo(2, 30.5 - up, -4, 28.5 - up); }
  });
  // the wings: they rise when the nose wrinkles and widen when he drags air
  const wing = Math.max(N === 'broad' || N === 'round' ? 0.85 : 0.25, m.nf, m.nw);
  for (const e of [-1, 1]) {
    const x = 1 + e * (9.5 + wide);
    stroke(g, `rgba(${BROWN},${0.35 + 0.55 * wing})`, 2 + wing * 1.2, () => { g.moveTo(x - e * 3, 21.5 - up); g.quadraticCurveTo(x + e * 2.6, 25 - up, x - e * 1.6, 29.5 - up); });
    if (m.nf > 0.12) plane(g, 1 + e * (4.6 + m.nf * 2.2), 30.4 - up, 1.4 + m.nf * 2.1, 0.8 + m.nf * 1.5, -e * 0.35, `rgba(70,22,30,${clamp(m.nf * 1.2)})`);
  }
  for (const e of [-1, 1]) {                                      // wrinkled at the root
    fold(g, [e * 3.5, 3], [e * 8, 6], [e * 13, 13], m.nw, 1.9, fine);
    fold(g, [e * 2.5, 9], [e * 6, 11], [e * 9, 16], m.nw * 1.5 - 0.6, 1.5, false);
  }
}

// ------------------------------------------------------------------ mouth
interface Lips { cl: P; cr: P; um: number; lm: number; open: boolean }
/** the two lip curves' key points (corners, middle of the upper and of the lower) */
function lips(m: Mimic): Lips {
  const W = 16.5 * (1 + m.mw * 0.46) + m.mt * 6 + m.mp * 1.5 - m.mo * 1.5 + m.mo * Math.max(0, m.mw) * 9;
  const Y = 49 - m.jy * 0.9, c = -m.mc * 5.4;
  const cl: P = [-W + m.jx, Y + c + m.ms * 3.6 + m.mo * 4 - m.mt * 0.5], cr: P = [W + m.jx, Y + c - m.ms * 6 + m.mo * 4 - m.mt * 0.5];
  const mid = Y + m.mc * 2.6;
  const um = mid - m.mt * 4.6 - m.mo * 3.4 - m.nw * 2 * clamp(m.mo * 3 + m.mt), lm = mid + m.mo * 27 + m.mt * 8;
  return { cl, cr, um, lm, open: lm - um > 1.4 };
}
function mouth(g: G, m: Mimic, b: Build, skin: string, age: number, fine: boolean) {
  const { cl, cr, um, lm, open } = lips(m), L = b.lips ?? 1, x = m.jx, W = (cr[0] - cl[0]) / 2, cy = (cl[1] + cr[1]) / 2;
  // under the lower lip: the soft plane that travels with it
  plane(g, x, lm + 7.5 + m.ml * 2, W * 0.55 * L, 2.6 * L, 0, `rgba(176,92,96,${0.2 + 0.1 * m.mp})`);
  if (!open) {
    const thin = 4.9 * (0.55 + 0.45 * L) - m.mp * 1.5, sag = m.mc * 2.6;
    if (L > 1.1) plane(g, x, um + 4.4 + sag * 0.3, W * 0.5, 2.6, 0, 'rgba(196,96,98,0.5)');
    // the pulled corner lifts the line beside it
    stroke(g, INK, thin, () => { g.moveTo(cl[0], cl[1]); g.bezierCurveTo(cl[0] * 0.45 + x * 0.55, um + sag + m.ms * 1.6, cr[0] * 0.45 + x * 0.55, um + sag - m.ms * 1.6, cr[0], cr[1]); });
  } else {
    const g0 = lm - um, sq = clamp(m.mo * 1.4 + m.mt * 0.6);
    // the corners are round: the lips turn into each other going straight up and down, no points
    const p = new Path2D(), up = um - 1.5 * sq;
    p.moveTo(cl[0], cl[1]);
    p.bezierCurveTo(cl[0] + W * 0.06, lerp(cl[1], up, 0.9), x - W * 0.55, up, x, up);
    p.bezierCurveTo(x + W * 0.55, up, cr[0] - W * 0.06, lerp(cr[1], up, 0.9), cr[0], cr[1]);
    p.bezierCurveTo(cr[0] + 1.5 * m.mo, lerp(cr[1], lm, 0.75), x + W * 0.62, lm + 1.5, x, lm + 1.5 * sq);
    p.bezierCurveTo(x - W * 0.62, lm + 1.5, cl[0] - 1.5 * m.mo, lerp(cl[1], lm, 0.75), cl[0], cl[1]);
    p.closePath();
    g.strokeStyle = INK; g.lineWidth = 3.4 + Math.min(5.4, g0 * 0.6); g.stroke(p);
    g.fillStyle = MOUTH; g.fill(p);
    g.save(); g.clip(p);
    const clench = m.mt > m.mo * 1.2 + 0.15;
    if (clench) {                                                   // bared and shut: two rows that meet
      g.fillStyle = '#FFFDF6'; g.fillRect(x - 60, um - 12, 120, g0 + 26);
      const bite = lerp(um, lm, 0.56);
      stroke(g, '#5A2630', 2.5, () => { g.moveTo(x - 50, bite + 1); g.quadraticCurveTo(x, bite - 1.5, x + 50, bite + 1); });
      stroke(g, 'rgba(120,70,80,0.75)', 1.6, () => { for (let i = -3; i <= 3; i++) { g.moveTo(x + i * 7.4, um - 8); g.lineTo(x + i * 7.6, bite - 1.5); g.moveTo(x + i * 7.4 + 3.7, bite + 1); g.lineTo(x + i * 7.6 + 3.7, lm + 8); } });
    } else {
      if (m.mo > 0.3) { plane(g, x, lm + 1, W * 0.72, Math.min(9, g0 * 0.34), 0, TONGUE); stroke(g, '#C9535E', 2, () => { g.moveTo(x, lm - g0 * 0.2); g.lineTo(x, lm - 2); }); }
      const t = um + Math.min(7.4, g0 * 0.44);
      if (g0 > 4) { g.fillStyle = '#FFFDF6'; g.beginPath(); g.moveTo(x - 60, um - 20); g.lineTo(x + 60, um - 20); g.lineTo(x + 60, t - 3); g.quadraticCurveTo(x, t + 4, x - 60, t - 3); g.fill(); }
      if (m.mo > 0.55) { g.fillStyle = '#F1E6DE'; g.beginPath(); g.moveTo(x - W, lm + 10); g.quadraticCurveTo(x, lm - 11, x + W, lm + 10); g.fill(); }
    }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 2; g.stroke(p);
  }
  // pressed: small creases at the corners; a corner drawn down leaves its own
  for (const [p, e] of [[cl, -1], [cr, 1]] as [P, number][]) {
    fold(g, [p[0] + e * 2.6, p[1] - 4.5], [p[0] + e * 4.6, p[1]], [p[0] + e * 2.6, p[1] + 5], m.mp * 1.3 - 0.25 + Math.max(0, m.ms * e) * 0.8, 1.6, false);
    fold(g, [p[0] + e * 1, p[1] + 1], [p[0] + e * 4, p[1] + 4], [p[0] + e * 3.4, p[1] + 10], -m.mc * 1.4 - 0.45, 1.6, fine);
  }
  // the lower lip pushed out, or drawn in and bitten
  if (m.ml > 0.08) fold(g, [x - W * 0.6, lm + 5.6], [x, lm + 10], [x + W * 0.6, lm + 5.6], m.ml, 2.4, fine);
  if (m.ml < -0.25) { const k = -m.ml; g.fillStyle = '#FFFDF6'; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 8, um + 1); g.quadraticCurveTo(x, um + 2 + k * 5, x + 8, um + 1); g.closePath(); g.fill(); g.stroke(); }
}

// ------------------------------------------------------------------ the whole face
export interface MStyle {
  wide: V2; b: Build; brow: string; browW: number; arch: number; eye: number; age: number; noEars?: boolean;
  skin?: (g: G, m: Mimic) => void;              // stubble, scar, grime: on the skin before the features
  beard?: (g: G, m: Mimic, lipTop: number, swing: number) => void;
  front?: (g: G, m: Mimic, swing: number) => void;   // hair and hat, not shifted by the turn
}
export function drawMimic(g: G, s: PersonSpec, st: MStyle): void {
  const turn = clamp(s.pose?.turn ?? 0, -1, 1), side = s.shade ?? 1, b = st.b, age = st.age, fine = (s.res ?? 3) >= 3.5;
  const m = temper(mimicOf(s.face), b), look = gazeOf(s.face), skin = skinOf(b, m.pale), A = 1 + age * 0.35;
  const onFace = (e: 1 | -1) => -turn * e > 0.3, ek = b.ears ?? 1;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  if (!st.noEars) for (const e of [-1, 1] as const) if (!onFace(e)) ear(g, e, turn, ek, skin, m.jy);
  const lag = (s.face as LiveFace | undefined)?.lag ?? 0;
  const face = contour(turn, st.wide, b, m, lag);
  g.strokeStyle = INK; g.lineWidth = OUT * 2; g.stroke(face);
  g.save(); g.translate(0, 3); g.lineWidth = OUT * 1.7; g.stroke(face); g.restore();
  g.fillStyle = skin; g.fill(face);
  g.save(); g.clip(face);
  // the one soft shade, away from the light
  {
    const k = g.getTransform(), px = Math.hypot(k.a, k.b), p = new Path2D(), inner = new Path2D();
    p.rect(-110, -100, 220, 220); inner.addPath(face, new DOMMatrix([0.985, 0, 0, 0.97, -13 * side, -9])); p.addPath(inner);
    g.filter = `blur(${(3.2 * px).toFixed(2)}px)`; g.fillStyle = tone(skin, '#A87FA0', 0.27); g.fill(p, 'evenodd'); g.filter = 'none';
  }
  const fx = turn * 24, sx = 1 - 0.13 * Math.abs(turn), ly = -m.jy, lx = m.jx;
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  for (const e of [-1, 1]) {
    const cy = 31 - m.ch * 6 + ly * 0.8 + m.mo * 3 - (e < 0 ? lag * 0.8 : 0);
    cheek(g, e * 50 + lx, cy, 20 + m.cp * 3, clamp(0.17 * (1 - m.pale) + m.ch * 0.1 - m.pale * 0.3, 0, 0.55));
    soft(g, e * 54 + lx, 42 + ly, 11, 24, e * 0.5, '132,70,100', -m.cp * 0.23);
    // cheekbone, lifted by the cheek
    const bn = (b.bones ?? 0) + m.ch * 0.4 + clamp(-m.cp) * 0.4 + age * 0.3;
    if (bn > 0.25) fold(g, [e * 63, 12 - m.ch * 5], [e * 52, 23 - m.ch * 6], [e * 37, 24 - m.ch * 5], bn * 0.38 - 0.05, 1.8, fine);
    if (m.pale > 0.3) plane(g, e * 33, 14, 13, 3.4, 0, `rgba(120,96,150,${(m.pale - 0.3) * 0.34})`);
    if (m.pale < -0.2) cheek(g, e * 68, 8, 15, -m.pale * 0.4);
  }
  if (b.freckles) for (let i = 0; i < 22; i++) plane(g, Math.sin(i * 7.3) * 40 + lx * 0.4, 20 + Math.cos(i * 3.1) * 8, 1.3, 1.3, 0, 'rgba(160,86,52,0.55)');
  if (b.peel) { cheek(g, 0, 20, 30, 0.22); for (let i = 0; i < 4; i++) plane(g, Math.sin(i * 5.1) * 11, 17 + Math.cos(i * 2.3) * 5, 1.9, 1.1, i, 'rgba(255,246,238,0.7)'); }
  st.skin?.(g, m);
  // jaw muscle: a soft swell in front of a soft hollow, and the short curved fold
  if (m.jw > 0.1) for (const e of [-1, 1]) {
    soft(g, e * 66 + lx, 50 + ly + m.mo * 5, 8, 18, -e * 0.3, '128,66,96', m.jw * 0.3);
    soft(g, e * 55 + lx, 50 + ly + m.mo * 5, 8, 14, -e * 0.3, '255,248,236', m.jw * 0.5);
    fold(g, [e * 64 + lx, 38 + ly], [e * 55 + lx, 50 + ly], [e * 60 + lx, 62 + ly + m.mo * 6], m.jw * 0.85 - 0.2, 1.8, false);
  }
  g.restore();
  g.restore();
  if (!st.noEars) for (const e of [-1, 1] as const) if (onFace(e)) ear(g, e, turn, ek, skin, m.jy);

  // ---- features slide across the face with the turn
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  // brow ridge: the plane above the eyes comes down with the brows
  for (const e of [-1, 1]) {
    const down = clamp(-m.bi) * 0.8 + m.bk * 0.3;
    if (down > 0.15) plane(g, e * 27, -13 + down * 2, 17, 3.6, e * 0.2, `rgba(140,70,92,${down * 0.2})`);
  }
  // forehead: waves over raised brows
  const rise = Math.max(m.bi, m.bo * 0.8, 0) * A;
  for (let i = 0; i < 3; i++) {
    const k = rise * 1.25 - 0.2 - i * 0.22 + age * 0.2 * (i < 2 ? 1 : 0);
    if (k < 0.04) continue;
    const y = -34 - i * 6.6 - Math.max(0, m.bi) * 3, w = 24 - i * 3, bend = m.bi * 5;
    fold(g, [-w, y + 3 - m.bo * 2], [-w * 0.5, y - bend - 2], [0, y + 1 - bend * 0.5], k, 1.7, fine);
    fold(g, [0, y + 1 - bend * 0.5], [w * 0.5, y - bend - 2], [w, y + 3 - m.bo * 2], k, 1.7, fine);
  }
  // between the brows: two upright folds and one across the root of the nose
  const knit = m.bk * A;
  for (const e of [-1, 1]) fold(g, [e * 6.6, -31 + m.bk * 2], [e * 3, -22], [e * 5.4, -12 + m.bk], knit * 1.2 - 0.22, 2.3, fine);
  fold(g, [-7, -8], [0, -5.4], [7, -8], knit * 1.2 - 0.55, 1.7, false);
  // from the wing of the nose past the corner of the mouth
  const l = lips(m), nl = Math.max(m.nl, m.ch * 0.6, age * 0.5, Math.abs(m.ms) * 0.4) * (0.7 + 0.3 * Math.min(1, age + Math.max(m.nl - 0.5, 0) * 2));
  for (const [p, e] of [[l.cl, -1], [l.cr, 1]] as [P, number][]) {
    const one = 1 + Math.max(0, m.ms * e) * 0.6;
    fold(g, [e * 13, 23 - m.nw * 2], [p[0] + e * (10 + nl * 4), 32 - m.ch * 4], [p[0] + e * (7 + nl * 2), p[1] + 2 + nl * 4], nl * one * 0.95 - 0.08, 2.5, fine);
  }
  if ((s.res ?? 3) >= 5) closePlanes(g, m, b, side, l);
  eye(g, -1, m, look, b, st.eye, skin, age, fine); eye(g, 1, m, look, b, st.eye, skin, age, fine);
  g.save(); g.translate(turn * 3 + lx * 0.2, ly * 0.2); nose(g, b, m, skin, age, fine); g.restore();
  mouth(g, m, b, skin, age, fine);
  // the chin
  const chinY = l.lm + 10 + m.ml;
  if (m.cb > 0.06) {
    fold(g, [-13 + lx, chinY + 5], [lx, chinY - 2 - m.cb * 3], [13 + lx, chinY + 5], m.cb, 2.2, fine);
    for (const [dx, dy, r] of [[-7, 9, 2], [3, 11, 2.4], [9, 8, 1.6], [-2, 7, 1.4]]) plane(g, dx + lx, chinY + dy, r, r * 0.7, 0, `rgba(140,60,66,${m.cb * 0.6})`);
  }
  // the cleft and the light on the chin stay well below the lip, and go down with the jaw
  const bottom = 80 + m.mo * 11, cl0 = Math.max(75.5 + m.mo * 10 + ly, l.lm + 9), cl1 = Math.min(cl0 + 3.5, bottom - 1.5 + ly);
  if (b.jaw === 'cleft' && cl1 - cl0 > 1.5) stroke(g, `rgba(${BROWN},0.55)`, 2.2, () => { g.moveTo(lx, cl0); g.lineTo(lx, cl1); });
  if (b.jaw === 'double') fold(g, [-22, 70 + ly + m.mo * 9], [0, 78 + ly + m.mo * 10], [22, 70 + ly + m.mo * 9], 0.6, 2, fine);
  const lit = Math.max(69 + ly + m.mo * 11, l.lm + 9.5);
  if (fine && lit < bottom - 6) plane(g, lx - 3, lit, 9, 3, 0, 'rgba(255,248,236,0.4)');
  // one tear down the cheek
  if (m.tear > 0.02) {
    const y = lerp(10, 64, m.tear), tx = -29 - Math.sin(m.tear * 2.6) * 11;
    stroke(g, 'rgba(150,196,232,0.7)', 3.2, () => { g.moveTo(-28, 10); g.quadraticCurveTo(-37, (10 + y) / 2, tx, y - 4); });
    plane(g, tx, y, 4.2, 5.4, 0, 'rgba(90,110,160,0.75)'); plane(g, tx, y - 0.4, 3.2, 4.4, 0, '#D5EEFC'); plane(g, tx - 1, y + 1.2, 1.3, 1.7, 0, '#FFFFFF');
  }
  const swing = (s.face as LiveFace | undefined)?.sw ?? m.jy;
  st.beard?.(g, m, l.um, swing);
  g.restore();

  st.front?.(g, m, swing);

  // ---- brows sit over any stray lock: they carry the expression
  g.save(); g.translate(fx, 0); g.scale(sx, 1);
  brow(g, -1, m, b, st.brow, st.browW, st.arch, skin); brow(g, 1, m, b, st.brow, st.browW, st.arch, skin);
  if (b.brows === 'joined') stroke(g, st.brow, 3, () => { const y = -22 - m.bi * 9; g.moveTo(-12, y + 2); g.quadraticCurveTo(0, y - 1, 12, y + 2); });
  if (m.vein > 0.05) {                                             // at the temple: the skin raised a little, a light beside it
    const k = Math.min(1, m.vein);
    stroke(g, tone(skin, '#A4545C', 0.42 * k), 1.4 + 1.2 * k, () => { g.moveTo(52, -3); g.quadraticCurveTo(48.5, -8, 52.5, -11); g.quadraticCurveTo(55, -13, 54, -16); });
    stroke(g, `rgba(255,246,238,${0.55 * k})`, 1.2, () => { g.moveTo(49.6, -3.4); g.quadraticCurveTo(46.2, -8, 50.4, -11.6); });
  }
  g.restore();

  const sweat = clamp(s.sweat ?? 0);
  if (sweat > 0.02) {
    drop(g, 66 + turn * 6, -22 + sweat * 12, 0.4 + 0.22 * sweat);
    if (sweat > 0.5) drop(g, -68 + turn * 6, -6 + sweat * 8, (sweat - 0.5) * 0.7 + 0.2);
  }
  g.restore();
}
