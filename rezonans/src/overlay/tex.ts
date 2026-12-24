// A small maths typesetter for the TeX the film uses: STIX letters italic, digits and \text{} upright, {,} as a decimal
// comma, \pi \nu \cdot \approx =, \quad, scripts, \frac and \sqrt with a drawn radical. A formula becomes a flat list of
// primitives (glyphs and filled shapes) in writing order, relative to the left end of its baseline.
import { font, memo, metrics } from './util';

export interface Prim {
  ch?: string; font?: string; path?: Path2D;
  x: number; y: number;                 // glyph origin (shapes are already placed: 0, 0)
  x0: number; x1: number; y0: number; y1: number;
  weight: number;                       // share of the writing time
  along?: number;                       // a bar drawn while this many following primitives are written
}
export interface Box { w: number; asc: number; desc: number; prims: Prim[] }

type Node =
  | { t: 'var' | 'num' | 'op' | 'punct'; ch: string }
  | { t: 'text'; s: string }
  | { t: 'space'; em: number }
  | { t: 'frac'; n: Node[]; d: Node[] }
  | { t: 'sqrt'; c: Node[] }
  | { t: 'script'; base: Node; sub?: Node[]; sup?: Node[] };

export function parse(src: string): Node[] {
  let i = 0;
  const group = (): Node[] => {
    if (src[i] !== '{') return [atom()!];
    i++;
    const l = list();
    i++;
    return l;
  };
  const atom = (): Node | null => {
    const ch = src[i];
    if (ch === '\\') {
      const m = /^\\([a-zA-Z]+|.)/.exec(src.slice(i))!;
      i += m[0].length;
      const cmd = m[1];
      if (cmd === 'frac') { const n = group(); return { t: 'frac', n, d: group() }; }
      if (cmd === 'sqrt') return { t: 'sqrt', c: group() };
      if (cmd === 'text') { const end = src.indexOf('}', i); const s = src.slice(i + 1, end); i = end + 1; return { t: 'text', s }; }
      if (cmd === 'pi') return { t: 'var', ch: 'π' };
      if (cmd === 'nu') return { t: 'var', ch: 'ν' };
      if (cmd === 'cdot') return { t: 'op', ch: '·' };
      if (cmd === 'approx') return { t: 'op', ch: '≈' };
      if (cmd === 'quad') return { t: 'space', em: 0.9 };
      if (cmd === ' ' || cmd === ',') return { t: 'space', em: cmd === ' ' ? 0.24 : 0.17 };
      return { t: 'text', s: cmd };
    }
    if (ch === '{') {
      if (src.startsWith('{,}', i)) { i += 3; return { t: 'num', ch: ',' }; }
      return { t: 'text', s: '' };
    }
    i++;
    if (ch === ' ') return null;
    if (/[0-9]/.test(ch)) return { t: 'num', ch };
    if (ch === '=' || ch === '+') return { t: 'op', ch };
    if (ch === ',' || ch === '.') return { t: 'punct', ch };
    return { t: 'var', ch };
  };
  const list = (): Node[] => {
    const out: Node[] = [];
    while (i < src.length && src[i] !== '}') {
      if (src[i] === '^' || src[i] === '_') {
        const key = src[i++] === '^' ? 'sup' : 'sub';
        const last = out.pop()!;
        const s: Extract<Node, { t: 'script' }> = last.t === 'script' ? last : { t: 'script', base: last };
        s[key] = group();
        out.push(s);
        continue;
      }
      const a = atom();
      if (a) out.push(a);
    }
    return out;
  };
  return list();
}

const shift = (b: Box, dx: number, dy: number): Prim[] =>
  b.prims.map((p) => {
    let path = p.path;
    if (path) { const q = new Path2D(); q.addPath(path, new DOMMatrix([1, 0, 0, 1, dx, dy])); path = q; }
    return { ...p, path, x: p.path ? 0 : p.x + dx, y: p.path ? 0 : p.y + dy, x0: p.x0 + dx, x1: p.x1 + dx, y0: p.y0 + dy, y1: p.y1 + dy };
  });
const poly = (pts: [number, number][], weight: number): Prim => {
  const path = new Path2D();
  pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { path, x: 0, y: 0, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), weight };
};
const rect = (x: number, y: number, w: number, h: number, weight = 1) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], weight);

/** one word or letter; each letter is its own primitive, placed with the word's own kerning */
function glyphs(s: string, fnt: string, size: number): Box {
  const prims: Prim[] = [];
  let i = 0, asc = 0, desc = 0;
  for (const ch of s) {
    const x = metrics(fnt, s.slice(0, i)).width, m = metrics(fnt, ch);
    if (ch !== ' ') {
      prims.push({ ch, font: fnt, x, y: 0, x0: x - m.actualBoundingBoxLeft, x1: x + m.actualBoundingBoxRight, y0: -m.actualBoundingBoxAscent, y1: m.actualBoundingBoxDescent, weight: 1 });
      asc = Math.max(asc, m.actualBoundingBoxAscent); desc = Math.max(desc, m.actualBoundingBoxDescent);
    }
    i += ch.length;
  }
  return { w: metrics(fnt, s).width, asc: Math.max(asc, size * 0.5), desc, prims };
}

/** the maths axis and the weight of rules, in em */
const AXIS = 0.29, RULE = 0.066;

function operator(ch: string, size: number): Box {
  const a = -AXIS * size, t = RULE * size;
  if (ch === '·') {
    const p = new Path2D(), r = 0.068 * size, x = 0.1 * size;
    p.arc(x, a, r, 0, 7);
    return { w: 0.2 * size, asc: -a + r, desc: 0, prims: [{ path: p, x: 0, y: 0, x0: x - r, x1: x + r, y0: a - r, y1: a + r, weight: 1 }] };
  }
  const w = 0.6 * size;
  if (ch === '=') return { w, asc: -a + 0.14 * size, desc: 0, prims: [rect(0, a - 0.11 * size - t / 2, w, t, 0.5), rect(0, a + 0.11 * size - t / 2, w, t, 0.5)] };
  if (ch === '+') return { w, asc: -a + w / 2, desc: 0, prims: [rect(0, a - t / 2, w, t, 0.5), rect(w / 2 - t / 2, a - w / 2, t, w, 0.5)] };
  // ≈ : two waves of swelling weight
  const wave = (dy: number) => {
    const top: [number, number][] = [], bot: [number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, y = a + dy - Math.sin(u * 2 * Math.PI) * 0.05 * size, th = t * (0.65 + 0.55 * Math.sin(u * Math.PI));
      top.push([u * w, y - th / 2]); bot.unshift([u * w, y + th / 2]);
    }
    return poly([...top, ...bot], 0.5);
  };
  return { w, asc: -a + 0.18 * size, desc: 0, prims: [wave(-0.11 * size), wave(0.12 * size)] };
}

const isOp = (n: Node | undefined) => n?.t === 'op';

export function set(list: Node[], size: number, script = false): Box {
  const prims: Prim[] = [];
  let x = 0, asc = 0, desc = 0, prev: Node | undefined;
  for (const n of list) {
    let b: Box;
    let dy = 0;
    if (n.t === 'space') { x += n.em * size; prev = n; continue; }
    if (n.t === 'var') {
      b = glyphs(n.ch, font('Stix', 600, size, true), size);
      // italics lean out of their advance
      const over = b.prims[0]?.x1 ?? 0;
      b.w = Math.max(b.w, over) + 0.02 * size;
    } else if (n.t === 'num' || n.t === 'punct') {
      b = glyphs(n.ch, font('Stix', 600, size), size);
      if (n.t === 'punct') b.w += 0.17 * size;
    } else if (n.t === 'text') b = glyphs(n.s, font('Stix', 600, size), size);
    else if (n.t === 'op') b = operator(n.ch, size);
    else if (n.t === 'frac') b = frac(set(n.n, size, script), set(n.d, size, script), size);
    else if (n.t === 'sqrt') b = sqrt(set(n.c, size, script), size);
    else b = scripts(n as Extract<Node, { t: 'script' }>, size);
    if (prev && !script) {
      if (isOp(n) || isOp(prev)) x += (n.t === 'op' && n.ch === '·') || (prev.t === 'op' && prev.ch === '·') ? 0.2 * size : 0.27 * size;
      else if (n.t === 'sqrt' || n.t === 'frac') x += 0.08 * size;
      else if (prev.t === 'num' && n.t === 'var') x += 0.03 * size;
      else if (prev.t === 'var' && n.t === 'var') x += 0.02 * size;
    }
    prims.push(...shift(b, x, dy));
    x += b.w; asc = Math.max(asc, b.asc - dy); desc = Math.max(desc, b.desc + dy);
    prev = n;
  }
  return { w: x, asc, desc, prims };
}

function scripts(n: Extract<Node, { t: 'script' }>, size: number): Box {
  const base = set([n.base], size);
  const prims = [...base.prims];
  let w = base.w, asc = base.asc, desc = base.desc;
  if (n.sup) {
    const s = set(n.sup, size * 0.66, true), dy = -Math.max(0.38 * size, base.asc - s.asc * 0.55);
    prims.push(...shift(s, base.w + 0.04 * size, dy));
    w = Math.max(w, base.w + 0.04 * size + s.w); asc = Math.max(asc, s.asc - dy);
  }
  if (n.sub) {
    const s = set(n.sub, size * 0.66, true), dy = 0.17 * size;
    // under a slanted letter the index tucks in
    prims.push(...shift(s, base.w - (n.base.t === 'var' ? 0.03 * size : 0), dy));
    w = Math.max(w, base.w + s.w); desc = Math.max(desc, s.desc + dy);
  }
  return { w: w + 0.04 * size, asc, desc, prims };
}

function frac(n: Box, d: Box, size: number): Box {
  const t = RULE * size, gap = 0.13 * size, pad = 0.11 * size, a = AXIS * size;
  const w = Math.max(n.w, d.w) + pad * 2;
  const ny = -(a + t / 2 + gap + n.desc), dy = -a + t / 2 + gap + Math.max(d.asc, 0.62 * size);
  const bar = rect(0.02 * size, -a - t / 2, w - 0.04 * size, t, 1.5);
  return { w, asc: n.asc - ny, desc: d.desc + dy, prims: [...shift(n, (w - n.w) / 2, ny), bar, ...shift(d, (w - d.w) / 2, dy)] };
}

function sqrt(c: Box, size: number): Box {
  const t = RULE * size, top = -(c.asc + 0.14 * size + t), bot = c.desc + 0.05 * size, h = bot - top;
  const rw = 0.5 * size + 0.07 * h, w = rw + c.w + 0.14 * size;
  const mid = top + h * 0.55, e = 0.05 * size;
  // tick, heavy stroke down, fine stroke up into the bar
  const surd = poly([
    [0, mid + 0.02 * size], [0.27 * rw, mid - 0.07 * size], [0.57 * rw, bot - 0.24 * size], [rw - t * 0.5, top], [rw + t, top], [rw + t, top + t],
    [rw + t * 0.45, top + t], [0.6 * rw, bot], [0.49 * rw, bot], [0.17 * rw, mid + 0.03 * size], [0.02 * rw, mid + e + 0.03 * size],
  ], 1.6);
  const bar = poly([[rw, top], [w - 0.02 * size, top], [w - 0.02 * size, top + t * 2.3], [w - 0.02 * size - t * 0.75, top + t * 2.3], [w - 0.02 * size - t * 0.75, top + t], [rw, top + t]], 0);
  bar.along = c.prims.length;
  return { w, asc: -top + 0.02 * size, desc: bot, prims: [surd, bar, ...shift(c, rw + 0.07 * size, 0)] };
}

export const typeset = (tex: string, size: number): Box => memo(`tex ${size} ${tex}`, () => set(parse(tex), size));
