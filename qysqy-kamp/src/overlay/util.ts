// Shared painting helpers of the captions. Everything is drawn in 1920x1080 units; `env.k` = W / 1920.
// Caches hold only things that depend on their key, so a frame stays a pure function of f.
export const CREAM = '#FFF4E0', INK = '#1B1222', AMBER = '#FFB52E', CORAL = '#FF6A4D', LILAC = '#BCB0D0', TEAL = '#1E8C8A';
export const SW = 1920, SH = 1080;
export type G = CanvasRenderingContext2D;
export interface Env { g: G; k: number; f: number }
export interface Rect { x: number; y: number; w: number; h: number }

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const prog = (f: number, a: number, dur: number) => clamp((f - a) / dur);
export const outCubic = (u: number) => 1 - (1 - u) ** 3;
export const outExpo = (u: number) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u));
export const inOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
export const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7 + 0.5) * 43758.5453; return v - Math.floor(v); };
export const strSeed = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
export const font = (fam: 'Oswald' | 'Inter' | 'Caveat', weight: number, size: number) => `${weight} ${size}px Cap${fam}`;

const cache = new Map<string, unknown>();
export function memo<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) {
    v = make();
    cache.set(key, v);
    if (cache.size > 900) cache.delete(cache.keys().next().value as string);
  }
  return v;
}
export function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
let mg: G | null = null;
export function measure(f: string, t: string): number {
  mg ??= canvas(8, 8)[1];
  mg.font = f;
  return mg.measureText(t).width;
}
export function capHeight(f: string): number {
  return memo(`cap ${f}`, () => { mg ??= canvas(8, 8)[1]; mg.font = f; return mg.measureText('Н').actualBoundingBoxAscent; });
}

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
export interface Put { a?: number; blur?: number; s?: number; rot?: number }
export function put(env: Env, sp: Sprite, x: number, y: number, o: Put = {}) {
  const { g, k } = env, a = o.a ?? 1;
  if (a <= 0.003) return;
  g.save();
  g.globalAlpha *= a;
  const level = Math.round((o.blur ?? 0) / 1.6) * 1.6;
  if (level > 0) sp = blurred(sp, k, +level.toFixed(1));
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.s && o.s !== 1) g.scale(o.s, o.s);
  g.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
  g.restore();
}
// Text with its tight soft shadow; anchor = left end of the baseline.
export function textSprite(k: number, t: string, f: string, size: number, col: string, shadow = true): Sprite {
  const w = measure(f, t), pad = 26;
  return sprite(`t ${f} ${col} ${shadow} ${t}`, k, w + pad * 2, size * 1.6 + pad * 2, pad, pad + size * 1.15, (g) => {
    g.font = f; g.fillStyle = col; g.textBaseline = 'alphabetic';
    if (shadow) { g.shadowColor = 'rgba(27,18,34,.78)'; g.shadowBlur = Math.max(5, size * 0.13) * k; g.shadowOffsetY = Math.max(2, size * 0.045) * k; }
    g.fillText(t, 0, 0);
  });
}
export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}
// The soft dark-violet scrim shaped to a block: blurred ink shapes, painted at quarter resolution.
export function scrim(env: Env, rects: Rect[], alpha: number, dx = 0, dy = 0) {
  if (alpha <= 0.003 || !rects.length) return;
  const x0 = Math.min(...rects.map((r) => r.x)), y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w)), y1 = Math.max(...rects.map((r) => r.y + r.h));
  const M = 120, q = 0.2;
  const sp = sprite(`scrim ${rects.map((r) => [r.x - x0, r.y - y0, r.w, r.h].map(Math.round).join(',')).join(';')}`, q, x1 - x0 + M * 2, y1 - y0 + M * 2, M, M, (g) => {
    const [c, cg] = canvas((x1 - x0 + M * 2) * q, (y1 - y0 + M * 2) * q);
    cg.setTransform(q, 0, 0, q, M * q, M * q);
    cg.fillStyle = '#1D0F33';
    for (const r of rects) { roundRect(cg, r.x - x0 - 26, r.y - y0 - 14, r.w + 52, r.h + 28, 80); cg.fill(); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${36 * q}px)`; g.drawImage(c, 0, 0); g.restore();
  });
  put(env, sp, x0 + dx, y0 + dy, { a: alpha });
}
// The common exit: 5 frames, up 18 px, blur, fade. Returns null once the block is gone.
export function exit(f: number, f1: number | undefined, dur = 5): { a: number; dy: number; blur: number } | null {
  if (f1 === undefined) return { a: 1, dy: 0, blur: 0 };
  if (f >= f1) return null;
  const u = prog(f, f1 - dur - 1, dur);
  return { a: 1 - u * u, dy: -18 * u, blur: 8 * u };
}
