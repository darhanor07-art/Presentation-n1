// Shared painting helpers of the captions. Everything is drawn in 1920x1080 units; `env.k` = W / 1920.
// Caches hold only things that depend on their key, so a frame stays a pure function of f.
import type { Proj } from '../types';

export const CREAM = '#FFF4E0', INK = '#1B1222', AMBER = '#FFB52E', OUT = '#160C0E';
export const SW = 1920, SH = 1080, MARGIN = 90;
export type G = CanvasRenderingContext2D;
/** A = the slide's action length, L = its loop. `caps` = the slide's other captions (the dimension line keeps clear of the fob). */
export interface Env { g: G; k: number; f: number; A: number; L: number; proj: Proj; caps: Cap[] }
export interface Row { f: number; tex: string; size?: number; style?: string; step?: string; pulse?: number; flash?: [number, string] }
export interface Cap {
  kind: string; f0: number; f1?: number; x?: number; y?: number; size?: number; align?: string; style?: string; text?: string; sub?: string;
  len?: number; period?: number; to?: string; y0?: number; y1?: number; at?: string; at0?: string; at1?: string; side?: number; lab?: number;
  row?: number; glow?: boolean; rows?: Row[]; r?: number; first?: number; count?: number; flash?: number; keys?: [number, number][]; col?: string;
}

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const prog = (f: number, a: number, dur: number) => clamp((f - a) / dur);
export const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const outCubic = (u: number) => 1 - (1 - u) ** 3;
export const outExpo = (u: number) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u));
export const inOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
export const outBack = (u: number, s = 1.7) => 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2;
export const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7 + 0.5) * 43758.5453; return v - Math.floor(v); };
export const mod = (a: number, n: number) => ((a % n) + n) % n;
/** 0..1 through the loop; 0 during the action (and at A, so anything that is 0 at phase 0 joins without a jump) */
export const loopPh = (env: Env) => (env.f >= env.A ? mod(env.f - env.A, env.L) / env.L : 0);
export function mix(a: string, b: string, u: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(u))).toString(16).padStart(2, '0')).join('');
}

export type Fam = 'Oswald' | 'Inter' | 'Stix';
export const font = (fam: Fam, weight: number, size: number, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px Cap${fam}`;

const cache = new Map<string, unknown>();
export function memo<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) {
    v = make();
    cache.set(key, v);
    if (cache.size > 600) cache.delete(cache.keys().next().value as string);
  }
  return v;
}
export function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
let mg: G | null = null;
export function metrics(f: string, t: string): TextMetrics {
  mg ??= canvas(8, 8)[1];
  mg.font = f;
  return mg.measureText(t);
}
export const measure = (f: string, t: string) => metrics(f, t).width;
export const capHeight = (f: string) => memo(`cap ${f}`, () => metrics(f, 'Н').actualBoundingBoxAscent);

// A piece of artwork cached at device resolution: (ax, ay) is its anchor in logical units.
export interface Sprite { key: string; c: HTMLCanvasElement; ax: number; ay: number; w: number; h: number }
export function sprite(key: string, k: number, w: number, h: number, ax: number, ay: number, draw: (g: G) => void): Sprite {
  return memo(`${key}@${k}`, () => {
    const [c, g] = canvas(w * k, h * k);
    g.setTransform(k, 0, 0, k, ax * k, ay * k);
    draw(g);
    return { key: `${key}@${k}`, c, ax, ay, w: c.width / k, h: c.height / k };
  });
}
// Blurred versions are made once, at half resolution, for a few blur radii: a live filter per letter costs too much.
function blurred(sp: Sprite, k: number, level: number): Sprite {
  return memo(`blur${level} ${sp.key}`, () => {
    const q = k / 2, pad = level * 3;
    const [c, g] = canvas((sp.w + pad * 2) * q, (sp.h + pad * 2) * q);
    g.filter = `blur(${(level * q).toFixed(2)}px)`;
    g.drawImage(sp.c, pad * q, pad * q, sp.w * q, sp.h * q);
    return { key: `blur${level} ${sp.key}`, c, ax: sp.ax + pad, ay: sp.ay + pad, w: c.width / q, h: c.height / q };
  });
}
export interface Put { a?: number; blur?: number; s?: number; rot?: number; add?: boolean }
export function put(env: Env, sp: Sprite, x: number, y: number, o: Put = {}) {
  const { g, k } = env, a = o.a ?? 1;
  if (a <= 0.003) return;
  g.save();
  g.globalAlpha *= a;
  if (o.add) g.globalCompositeOperation = 'lighter';
  const level = Math.round((o.blur ?? 0) / 1.6) * 1.6;
  if (level > 0) sp = blurred(sp, k, +level.toFixed(1));
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.s && o.s !== 1) g.scale(o.s, o.s);
  g.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
  g.restore();
}

/** The house style of words over a moving picture: soft violet shadow, ink contour, flat fill. Canvas shadows ignore the transform, hence k. */
export function ink(g: G, k: number, t: string, x: number, y: number, fill: string | CanvasGradient, size: number, o: { line?: number; glow?: string } = {}) {
  const line = o.line ?? Math.max(5, size * 0.11);
  g.save();
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = line;
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = size * 0.3 * k; g.strokeText(t, x, y); }
  g.shadowColor = 'rgba(22,10,36,.75)'; g.shadowBlur = Math.max(8, size * 0.2) * k; g.shadowOffsetY = Math.max(3, size * 0.05) * k;
  g.strokeText(t, x, y);
  g.shadowColor = 'transparent';
  g.fillStyle = fill; g.fillText(t, x, y);
  g.restore();
}
export function inkSprite(k: number, t: string, f: string, size: number, col: string, line?: number): Sprite {
  const w = measure(f, t), pad = 40 + size * 0.2;
  return sprite(`i ${f} ${col} ${line} ${t}`, k, w + pad * 2, size * 1.6 + pad * 2, pad, pad + size * 1.15, (g) => {
    g.font = f;
    ink(g, k, t, 0, 0, col, size, { line });
  });
}
export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}
/** a soft round light (additive) or shade, stretched to an ellipse */
export function bloom(g: G, x: number, y: number, rx: number, ry: number, rgb: string, a: number, add = true) {
  if (a <= 0.003 || rx <= 0 || ry <= 0) return;
  g.save();
  if (add) g.globalCompositeOperation = 'lighter';
  g.translate(x, y); g.scale(rx, ry);
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
  g.restore();
}
/** a little four-pointed light */
export function twinkle(g: G, x: number, y: number, r: number, a: number) {
  if (a <= 0.01 || r <= 0) return;
  bloom(g, x, y, r * 1.6, r * 1.6, '255,190,70', a * 0.8);
  g.save(); g.globalAlpha *= clamp(a); g.fillStyle = '#FFF8DC';
  g.beginPath();
  for (let i = 0; i < 8; i++) { const an = (i * Math.PI) / 4, rr = i % 2 ? r * 0.18 : r; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
  g.closePath(); g.fill();
  g.restore();
}
// The soft dark-violet scrim shaped to a block: blurred ink shapes, painted at quarter resolution.
export function scrim(env: Env, x: number, y: number, w: number, h: number, alpha: number) {
  if (alpha <= 0.003) return;
  const M = 120, q = 0.2, W = Math.round(w), H = Math.round(h);
  const sp = sprite(`scrim ${W}x${H}`, q, W + M * 2, H + M * 2, M, M, (g) => {
    const [c, cg] = canvas((W + M * 2) * q, (H + M * 2) * q);
    cg.setTransform(q, 0, 0, q, M * q, M * q);
    cg.fillStyle = '#1D0F33';
    roundRect(cg, -26, -14, W + 52, H + 28, 90); cg.fill();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${40 * q}px)`; g.drawImage(c, 0, 0); g.restore();
  });
  put(env, sp, x, y, { a: alpha });
}
/** The common exit: 12 frames after f1, up a little, blur, fade. Returns null once the block is gone. */
export function exit(f: number, f1: number | undefined): { a: number; dy: number; blur: number } | null {
  if (f1 === undefined || f <= f1) return { a: 1, dy: 0, blur: 0 };
  if (f >= f1 + 12) return null;
  const u = (f - f1) / 12;
  return { a: 1 - u * u * (3 - 2 * u), dy: -18 * u, blur: 8 * u };
}
