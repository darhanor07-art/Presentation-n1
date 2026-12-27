// Text as cached art: every piece is two layers, a soft violet halo and the face with its thin ink edge, so that neighbours never darken each other.
// A cache entry depends only on its key, so a frame stays a pure function of F.
export const CREAM = '#FFF4E0', AMBER = '#FFB52E', INK = '#160C0E';
export type G = CanvasRenderingContext2D;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const outCubic = (u: number) => 1 - (1 - u) ** 3;
export const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const hash = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7 + 0.5) * 43758.5453; return v - Math.floor(v); };

export interface Font { fam: 'Oswald' | 'Inter'; weight: number; size: number; track?: number }
export const osw = (size: number): Font => ({ fam: 'Oswald', weight: 700, size });
export const inter = (weight: number, size: number, track = 0): Font => ({ fam: 'Inter', weight, size, track });
const css = (f: Font) => `${f.weight} ${f.size}px Aq${f.fam}`;

const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) {
    cache.set(key, (v = make()));
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  }
  return v;
}
export function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
let mg: G | null = null;
export function metrics(f: Font, t: string): TextMetrics {
  mg ??= canvas(8, 8)[1];
  mg.font = css(f); mg.letterSpacing = `${f.track ?? 0}px`;
  return mg.measureText(t);
}
export const advance = (f: Font, t: string) => metrics(f, t).width;
export const capHeight = (f: Font) => metrics(f, 'Н').actualBoundingBoxAscent;
export const descent = (f: Font, t: string) => metrics(f, t).actualBoundingBoxDescent;

export interface Art { face: HTMLCanvasElement; halo: HTMLCanvasElement; ox: number; oy: number; w: number }
/** the word with its origin (left end of the baseline) at (ox, oy); w = advance width */
export function art(f: Font, t: string, fill: string, edge = Math.max(3, f.size * 0.035)): Art {
  return memo(`${css(f)} ${f.track} ${fill} ${edge} ${t}`, () => {
    const m = metrics(f, t), pad = Math.ceil(36 + f.size * 0.45);
    const l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent;
    const W = l + r + pad * 2, H = up + down + pad * 2, ox = pad + l, oy = pad + up;
    const set = (g: G) => { g.font = css(f); g.letterSpacing = `${f.track ?? 0}px`; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = edge * 2; };
    const [halo, h] = canvas(W, H);
    set(h);
    // only the shadows are wanted: the letters themselves are drawn far outside and their shadow is thrown back
    const far = 4000;
    const cast = (blur: number, dy: number, col: string) => {
      h.shadowColor = col; h.shadowBlur = blur; h.shadowOffsetX = far; h.shadowOffsetY = dy;
      h.strokeText(t, ox - far, oy);
    };
    cast(Math.max(26, f.size * 0.38), f.size * 0.04, 'rgba(34,10,56,.75)');
    cast(Math.max(9, f.size * 0.12), Math.max(3, f.size * 0.045), 'rgba(34,10,56,.85)');
    const [face, g] = canvas(W, H);
    set(g);
    g.strokeText(t, ox, oy);
    g.fillStyle = fill; g.fillText(t, ox, oy);
    return { face, halo, ox, oy, w: m.width };
  });
}
export interface Put { a?: number; s?: number; cx?: number; cy?: number; add?: boolean }
/** draw one layer with the origin at (x, y); s scales about (cx, cy), by default the origin */
export function put(g: G, a: Art, layer: 'face' | 'halo', x: number, y: number, o: Put = {}) {
  const al = o.a ?? 1;
  if (al <= 0.004) return;
  g.save();
  g.globalAlpha *= Math.min(1, al);
  if (o.add) g.globalCompositeOperation = 'lighter';
  if (o.s && o.s !== 1) { const cx = o.cx ?? x, cy = o.cy ?? y; g.translate(cx, cy); g.scale(o.s, o.s); g.translate(-cx, -cy); }
  g.drawImage(a[layer], x - a.ox, y - a.oy);
  g.restore();
}
export const stamp = (g: G, a: Art, x: number, y: number, o: Put = {}) => { put(g, a, 'halo', x, y, o); put(g, a, 'face', x, y, o); };

/** fewest lines within max, and among those the most even */
export function wrap(f: Font, words: string[], max: number): string[][] {
  const n = words.length;
  for (let k = 1; k <= n; k++) {
    let best: string[][] | null = null, score = Infinity;
    const go = (from: number, left: number, acc: string[][], widest: number) => {
      if (left === 1) {
        const line = words.slice(from), w = Math.max(widest, advance(f, line.join(' ')));
        if (w <= max && w < score) { score = w; best = [...acc, line]; }
        return;
      }
      for (let to = from + 1; to <= n - left + 1; to++) go(to, left - 1, [...acc, words.slice(from, to)], Math.max(widest, advance(f, words.slice(from, to).join(' '))));
    };
    go(0, k, [], 0);
    if (best) return best;
  }
  return words.map(w => [w]);
}
