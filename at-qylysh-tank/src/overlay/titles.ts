// The twenty titles of timeline.json, one painter per kind. F = global film frame; a = appears, b = begins to leave.
// Titles stay between y 230 and y 1090: the captions own 1150..1240.
import TL from '../timeline.json';
import { AMBER, CREAM, type Art, type Font, type G, advance, art, canvas, capHeight, clamp, descent, hash, inter, lerp, metrics, osw, outCubic, put, smooth, stamp, wrap } from './text';

interface Title { id: string; kind: string; a: number; b: number; text: string; row?: number; small?: string; num?: string; head?: string; strong?: string }
const ALL = (TL as unknown as { titles: Title[] }).titles;
const LEFT = 90, WIDTH = 900, CX = 540;

/** how many frames a title needs to leave after b */
const OUT: Record<string, number> = { hook: 5, title: 8, number: 7, head: 6, count: 6, date: 8, blow: 5, quote: 14, truth: 7 };
/** 1 before b, then falling to 0 */
const staying = (t: Title, F: number) => 1 - smooth(0, OUT[t.kind], F - t.b);

/** a word that hits: 4 frames from `from` x size with a streak to exactly 1.0, then one frame of light */
function hit(g: G, a: Art, lit: Art, x: number, y: number, f: number, cx: number, cy: number, s: number, al: number, from = 1.35) {
  const u = clamp(f / 4), k = lerp(from, 1, outCubic(u)) * s;
  put(g, a, 'halo', x, y, { s: k, cx, cy, a: al * clamp((f + 1) / 2) });
  if (u < 1) for (let i = 3; i >= 1; i--) put(g, a, 'face', x, y, { s: k * (1 + 0.075 * i * (1 - u)), cx, cy, a: al * 0.2 * (1 - u * 0.6) });
  put(g, a, 'face', x, y, { s: k, cx, cy, a: al * clamp(0.55 + f / 4) });
  if (f >= 4 && f < 5) put(g, lit, 'face', x, y, { s: k, cx, cy, a: al * 0.6, add: true });
}

// ------------------------------------------------------------------ hook: three stacked lines
interface HookLine { f: Font; x: number; base: number; mid: number }
/** sizes and places come from the first three hooks; the return in s07 stands in exactly the same places */
function hookLayout(): HookLine[] {
  const out: HookLine[] = [];
  let bottom = 0;
  for (const t of ALL.filter(q => q.kind === 'hook').slice(0, 3)) {
    const m = metrics(osw(200), t.text), ink = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 200;
    const size = Math.min(230, (WIDTH / 1.025) / ink), f = osw(size);
    const top = Math.max([290, 480, 670][t.row!], bottom + 34), base = top + capHeight(f);
    bottom = base + descent(f, t.text);
    out.push({ f, x: LEFT + 6 + metrics(f, t.text).actualBoundingBoxLeft, base, mid: (top + base) / 2 });
  }
  return out;
}
function hook(g: G, t: Title, F: number) {
  const L = hookLayout()[t.row!], quiet = t.id.startsWith('w'), f = F - t.a;
  const words = t.text.split(' '), noun = words.pop()!, first = words.join(' ') + ' ';
  const u = clamp((F - t.b) / OUT.hook);                        // toward the lens
  const creep = 1 + 0.01 * clamp((f - 4) / (t.b - t.a - 4)), al = 1 - u;
  const parts: [string, string, number][] = [[first.trim(), CREAM, L.x], [noun, AMBER, L.x + advance(L.f, first)]];
  g.save();
  if (u > 0) { g.translate(CX, 560); g.scale(1 + 0.15 * u, 1 + 0.15 * u); g.translate(-CX, -560); }
  g.translate(LEFT, L.mid); g.scale(creep, creep); g.translate(-LEFT, -L.mid);
  const cx = LEFT + WIDTH / 2;
  if (quiet) {
    const k = smooth(0, 9, f);
    for (const layer of ['halo', 'face'] as const) for (const [s, col, x] of parts) put(g, art(L.f, s, col), layer, x, L.base, { a: al * k });
  } else for (const [s, col, x] of parts) hit(g, art(L.f, s, col), art(L.f, s, '#FFFFFF'), x, L.base, f, cx, L.mid, 1, al);
  g.restore();
}

// ------------------------------------------------------------------ the division's name: letters out of dust
let noise: HTMLCanvasElement[] | null = null;
/** 17 threshold masks of one clumpy noise, from nothing to whole */
function masks() {
  if (noise) return noise;
  const N = 96, val = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) val[y * N + x] = 0.55 * hash((x >> 3) + 97 * (y >> 3), 5) + 0.45 * hash(x + N * y, 9);
  const rank = [...val.keys()].sort((p, q) => val[p] - val[q]), order = new Float32Array(N * N);
  rank.forEach((cell, i) => (order[cell] = (i + 0.5) / (N * N)));
  return (noise = Array.from({ length: 17 }, (_, l) => {
    const [c, g] = canvas(N * 3, N * 3);
    g.fillStyle = '#000';
    for (let i = 0; i < N * N; i++) if (order[i] < l / 16) g.fillRect((i % N) * 3, Math.floor(i / N) * 3, 3, 3);
    return c;
  }));
}
function dissolved(a: Art, p: number): HTMLCanvasElement {
  const [c, g] = canvas(a.face.width, a.face.height);
  g.drawImage(a.face, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = g.createPattern(masks()[Math.round(clamp(p) * 16)], 'repeat')!;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
function division(g: G, t: Title, F: number) {
  const words = t.text.split(' '), lines = [words.slice(0, 2).join(' '), words.slice(2).join(' ')];
  const keep = staying(t, F), lift = -24 * (1 - keep);
  let n = 0, top = 290;
  const letters: { a: Art; x: number; y: number; p: number; i: number }[] = [];
  for (const line of lines) {
    const size = Math.min(160, (WIDTH * 0.97 * 100) / advance(osw(100), line)), f = osw(size);
    const base = top + capHeight(f), x0 = CX - advance(f, line) / 2;
    [...line].forEach((ch, i) => {
      if (ch === ' ') return;
      const col = /[\d-]/.test(ch) ? AMBER : CREAM;
      const p = clamp((F - t.a - n) / 9);
      letters.push({ a: art(f, ch, col), x: x0 + advance(f, line.slice(0, i)) - 80 * (1 - outCubic(p)), y: base + lift, p, i: n++ });
    });
    top = base + descent(f, line) + 34;
  }
  for (const l of letters) put(g, l.a, 'halo', l.x, l.y, { a: keep * l.p });
  for (const l of letters) {
    if (l.p <= 0) continue;
    if (l.p >= 1) { put(g, l.a, 'face', l.x, l.y, { a: keep }); continue; }
    g.save(); g.globalAlpha *= keep;
    g.drawImage(dissolved(l.a, l.p), l.x - l.a.ox, l.y - l.a.oy);
    // the dust the letter is gathering itself from
    g.fillStyle = '#FFE3B0';
    for (let k = 0; k < 14; k++) {
      const s = l.i * 31 + k, far = (1 - l.p) * (30 + 130 * hash(s, 1)), r = 1.2 + 2.6 * hash(s, 2);
      g.globalAlpha = keep * (1 - l.p) * (0.4 + 0.6 * hash(s, 3));
      g.fillRect(l.x + hash(s, 4) * l.a.w - far, l.y - hash(s, 5) * l.a.oy * 0.6 + (hash(s, 6) - 0.5) * far * 0.6, r, r);
    }
    g.restore();
  }
  const sf = inter(600, 46, 9), small = art(sf, t.small!, CREAM, 2.5);
  stamp(g, small, CX - (small.w - 9) / 2, top + 36 + lift, { a: keep * smooth(26, 40, F - t.a) });
}

// ------------------------------------------------------------------ numbers that roll like a counter
function counter(g: G, t: Title, F: number) {
  const lonely = t.text.length < 4, f: Font = lonely ? inter(200, 250, 14) : osw(300);
  const base = lonely ? 540 : 545, cap = capHeight(f), digits = [...t.text];
  const slot = lonely ? advance(inter(200, 250), '0') + 16 : Math.max(...[...'0123456789'].map(d => advance(f, d))) + 4;
  const keep = staying(t, F), grow = 1 + 0.08 * (1 - keep);
  const x0 = CX - (slot * digits.length) / 2;
  g.save(); g.translate(CX, base - cap / 2); g.scale(grow, grow); g.translate(-CX, -(base - cap / 2));
  const speed = lonely ? 0.42 : 1.35, one: Font = { ...f, track: 0 };
  const cells = digits.map((d, i) => {
    const lock = t.a + (lonely ? 14 + 7 * i : 8 + 2 * i);
    return { d: Number(d), lock, x: x0 + slot * (i + 0.5) };
  });
  const enter = clamp((F - t.a) / (lonely ? 10 : 3));
  const edge = lonely ? 4 : 9;
  for (const c of cells) {
    const a = art(one, String(c.d), AMBER, edge);
    if (F >= c.lock) put(g, a, 'halo', c.x - a.w / 2, base, { a: keep });
  }
  for (const c of cells) {
    const left = c.lock - F;
    if (left <= 0) {
      const pop = lonely ? 1 : 1 + 0.09 * clamp(1 - -left / 3);
      const a = art(one, String(c.d), AMBER, edge);
      put(g, a, 'face', c.x - a.w / 2, base, { a: keep, s: pop, cx: c.x, cy: base - cap / 2 });
      continue;
    }
    const v = left * speed, n = Math.floor(v), fr = v - n, step = cap * 1.25;
    g.save(); g.beginPath(); g.rect(c.x - slot / 2 - 8, base - cap - 36, slot + 16, cap + 72); g.clip();
    for (let k = -1; k <= 1; k++) {
      // the value still to run through lies above and drops in
      const d = (((c.d - n - k) % 10) + 10) % 10, a = art(one, String(d), AMBER, edge);
      const y = base + (fr - k) * step, al = enter * keep * clamp(1.15 - Math.abs(fr - k));
      put(g, a, 'face', c.x - a.w / 2, y, { a: al * 0.9 });
      if (!lonely) put(g, a, 'face', c.x - a.w / 2, y - 22, { a: al * 0.25 });
    }
    g.restore();
  }
  const last = cells[cells.length - 1].lock;
  const sf = lonely ? inter(600, 54, 7) : osw(110), small = art(sf, t.small!, CREAM, lonely ? 2.5 : 4);
  const k = lonely ? smooth(last - 4, last + 20, F) : smooth(last - 3, last + 4, F);
  stamp(g, small, CX - (small.w - (sf.track ?? 0)) / 2, base + (lonely ? 130 : 160) + (1 - k) * 14, { a: keep * k });
  g.restore();
}

// ------------------------------------------------------------------ the first echelon: a list that builds
const COL = 488, GAP = 38;
function heading(g: G, t: Title, F: number) {
  const f = osw(96), a = art(f, t.text, CREAM, 4), k = outCubic(clamp((F - t.a) / 7));
  stamp(g, a, CX - a.w / 2, 270 + capHeight(f) - 18 * (1 - k), { a: k * staying(t, F) });
}
function count(g: G, t: Title, F: number) {
  const rows = ALL.filter(q => q.kind === 'count'), last = t.row === rows.length - 1, keep = staying(t, F);
  const nf = osw(160), wf = osw(104), grow = last ? 1 + 0.22 * smooth(6, 20, F - t.a) : 1;
  const base = [535, 700, 865, 1020][t.row!] + (last ? 40 * smooth(6, 20, F - t.a) : 0);
  const next = rows[t.row! + 1], old = next ? smooth(0, 5, F - next.a) : 0;
  const nw = advance(nf, t.num!), nx = COL - nw, wx = COL + GAP, f = F - t.a, cy = base - capHeight(nf) / 2;
  g.save();
  g.translate(COL + GAP / 2, base); g.scale(grow, grow); g.translate(-(COL + GAP / 2), -base);
  const out = 1 + 0.06 * (1 - keep);
  const draw = (s: string, font: Font, col: string, dim: string, x: number, pcx: number) => {
    const a = art(font, s, col, 4);
    if (old <= 0) hit(g, a, art(font, s, '#FFFFFF', 4), x, base, f, pcx, cy, out, keep, 1.3);
    else {
      stamp(g, a, x, base, { a: keep, s: out, cx: pcx, cy });
      put(g, art(font, s, dim, 4), 'face', x, base, { a: keep * old, s: out, cx: pcx, cy });
    }
  };
  draw(t.num!, nf, AMBER, '#C78D23', nx, COL - nw / 2);
  draw(t.text, wf, CREAM, '#C7BEAF', wx, wx + advance(wf, t.text) / 2);
  g.restore();
}

// ------------------------------------------------------------------ date: wiped in by a line of light
function wiped(g: G, s: string, f: Font, col: string, base: number, u: number, al: number) {
  const a = art(f, s, col, 4), x = CX - a.w / 2, x0 = x - 50, x1 = x + a.w + 50, wx = lerp(x0, x1, u);
  if (u <= 0) return;
  g.save();
  if (u < 1) { g.beginPath(); g.rect(0, 0, wx, 1920); g.clip(); }
  stamp(g, a, x, base, { a: al });
  g.restore();
  if (u < 1) {
    const h = capHeight(f) * 0.95, cy = base - capHeight(f) / 2;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= al * Math.min(1, 4 * (1 - u));
    g.translate(Math.min(wx, 985), cy);
    for (const [rx, ry, c] of [[46, h, '255,181,46,.65'], [9, h * 0.9, '255,244,224,1']] as const) {
      g.save(); g.scale(rx, ry);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, `rgba(${c})`); r.addColorStop(1, 'rgba(255,181,46,0)');
      g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.restore();
  }
}
function date(g: G, t: Title, F: number) {
  const df = osw(200), sf = osw(Math.min(100, (WIDTH * 0.97 * 100) / advance(osw(100), t.small!))), keep = staying(t, F);
  const base = 300 + capHeight(df);
  wiped(g, t.text, df, AMBER, base, clamp((F - t.a + 1) / 8), keep);
  wiped(g, t.small!, sf, CREAM, base + 70 + capHeight(sf), clamp((F - t.a - 5) / 8), keep);
}

// ------------------------------------------------------------------ blow: one word a beat, the last word the biggest
/** the words before the last one share the first row, the last word has a row of its own: y 250 .. about 760, the faces come below */
function blow(g: G, t: Title, F: number) {
  const words = t.text.split(' '), last = words.length - 1, lead = words.slice(0, last).join(' ');
  const fit = (w: string, most: number) => osw(Math.min(most, (WIDTH * 0.96 * 100) / advance(osw(100), w)));
  const lf = fit(lead, 190), bf = fit(words[last], 300);
  const since = F - (t.a + 6 * last + 3), keep = staying(t, F);
  const q = since > 0 && since < 14 ? Math.exp(-since / 4) : 0;
  const top1 = 250 + capHeight(lf), top2 = top1 + descent(lf, lead) + 30 + capHeight(bf);
  const x0 = CX - advance(lf, lead) / 2;
  g.save();
  g.translate(Math.sin(since * 2.6) * 11 * q, Math.cos(since * 3.4) * 9 * q);
  words.forEach((w, i) => {
    const big = i === last, f = big ? bf : lf, base = big ? top2 : top1, a = art(f, w, big ? AMBER : CREAM, big ? 6 : 4.5);
    const x = big ? CX - a.w / 2 : x0 + advance(f, words.slice(0, i).join(' ') + (i ? ' ' : ''));
    const age = F - t.a - 6 * i, out = 1 + 0.12 * (1 - keep);
    // on leaving, the row grows as one: words that grew each about its own middle would run into one another
    const far = big ? 0 : (out - 1) * (x + a.w / 2 - CX);
    if (age >= 0) hit(g, a, art(f, w, '#FFFFFF', big ? 6 : 4.5), x + far, base, age, big ? CX : x + far + a.w / 2, base - capHeight(f) / 2, out, keep);
  });
  g.restore();
}

// ------------------------------------------------------------------ words that come one by one (quote, truth)
interface Word { a: Art; x: number; y: number }
function set(lines: string[][], f: Font, first: number, lead: number, col: (w: string) => string): Word[] {
  return lines.flatMap((line, row) => {
    const s = line.join(' '), x0 = CX - advance(f, s) / 2;
    let at = 0;
    return line.map(w => {
      const x = x0 + advance(f, s.slice(0, at));
      at += w.length + 1;
      return { a: art(f, w, col(w)), x, y: first + row * lead };
    });
  });
}
function flow(g: G, words: Word[], F: number, start: number, step: number, fade: number, al: number, rise: number) {
  const k = (i: number) => smooth(0, fade, F - start - i * step);
  words.forEach((w, i) => put(g, w.a, 'halo', w.x, w.y + rise * (1 - k(i)), { a: al * k(i) }));
  words.forEach((w, i) => put(g, w.a, 'face', w.x, w.y + rise * (1 - k(i)), { a: al * k(i) }));
}
/** a lone dash stays with the word before it */
const tokens = (s: string) => s.replace(/ ([–—-])( |$)/g, '\u00a0$1$2').split(' ');
function quote(g: G, t: Title, F: number) {
  const keep = 1 - smooth(-6, OUT.quote, F - t.b), drift = -10 * clamp((F - t.a) / (t.b - t.a));
  const hf = inter(600, 50, 3), head = art(hf, t.head!, AMBER, 2.5);
  stamp(g, head, CX - (head.w - 3) / 2, 370 + drift, { a: keep * smooth(0, 10, F - t.a) });
  const f = inter(600, 68), lines = wrap(f, tokens(t.text), 840), words = set(lines, f, 500 + drift, 100, () => CREAM);
  const step = (0.45 * (t.b - t.a) - 8 - 10) / (words.length - 1);
  flow(g, words, F, t.a + 8, step, 10, keep, 0);
}
function truth(g: G, t: Title, F: number) {
  const second = t.id !== ALL.find(q => q.kind === 'truth')!.id, keep = staying(t, F);
  const f = osw(second ? 108 : 90), lines = wrap(f, tokens(t.text), 896);
  const strong = (w: string) => w.replace(/[^\p{L}]/gu, '') === t.strong;
  const words = set(lines, f, 300 + capHeight(f), f.size * 1.42, w => (strong(w) ? (second ? AMBER : '#CFC6BA') : second ? CREAM : '#E4DBCB'));
  flow(g, words, F, t.a, 5, 8, keep, 12);
}

const PAINT: Record<string, (g: G, t: Title, F: number) => void> = { hook, title: division, number: counter, head: heading, count, date, blow, quote, truth };
export function drawTitles(g: G, F: number) {
  // the growing last row of the list must lie over the others, so the order of the file is kept
  for (const t of ALL) {
    if (F < t.a || F >= t.b + OUT[t.kind]) continue;
    g.save(); PAINT[t.kind](g, t, F); g.restore();
  }
}
