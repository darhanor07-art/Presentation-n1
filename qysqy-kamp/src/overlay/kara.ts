// `kara`: a sentence spoken by the picture, word by word, with its key words highlighted afterwards.
import { AMBER, CREAM, INK, LILAC, Env, Rect, capHeight, clamp, exit, font, hash, inOut, lerp, measure, memo, outCubic, prog, put, roundRect, scrim, strSeed, textSprite } from './util';
import type { Cap } from './index';

interface Word { t: string; group: number; size: number; fnt: string; x: number; w: number; base: number; i: number; start: number }
interface Group { words: Word[]; x: number; w: number; base: number; size: number }

function layout(c: Cap) {
  return memo(`kara ${c.f0} ${c.text} ${c.size} ${c.x} ${c.y} ${c.align} ${c.hl}`, () => {
    let group = 0, inKey = false;
    const lines = c.text!.split('|').map((line) => line.split(' ').filter(Boolean).map((raw) => {
      const opens = raw.startsWith('*'), closes = /\*[^\p{L}\p{N}]*$/u.test(raw.slice(opens ? 1 : 0));
      if (opens) inKey = true;
      const w = { t: raw.replace(/\*/g, ''), group: inKey ? group : -1 };
      if (inKey && closes) { inKey = false; group++; }
      return w;
    }));
    const count = new Map<number, number>();
    for (const l of lines) for (const w of l) if (w.group >= 0) count.set(w.group, (count.get(w.group) ?? 0) + 1);
    const keyK = (g: number) => (g < 0 ? 1 : count.get(g)! > 1 ? 1.13 : 1.2);
    const room = c.align === 'c' ? 2 * Math.min(c.x!, 1920 - c.x!) - 90 : c.align === 'r' ? c.x! - 45 : 1870 - c.x!;
    const build = (S: number) => lines.map((line) => {
      let x = 0;
      const sized = line.map((w) => {
        const size = Math.round(S * keyK(w.group)), fnt = font('Inter', 900, size);
        return { ...w, size, fnt, w: measure(fnt, w.t) };
      });
      // room beside a key group: for its pill or marker, or for the size it grows to
      const room = (g: number) => {
        if (c.hl !== 'scale') return S * 0.17;
        const own = sized.filter((w) => w.group === g);
        return (own.reduce((a, w) => a + w.w, 0) + (own.length - 1) * S * 0.27) * 0.09;
      };
      const words: Word[] = sized.map((w, j) => {
        const prev = j ? sized[j - 1].group : -2;
        if (j) x += S * 0.27;
        if (j && prev >= 0 && prev !== w.group) x += room(prev);
        if (w.group >= 0 && prev !== w.group) x += room(w.group);
        const o = { ...w, x, base: 0, i: 0, start: 0 };
        x += w.w;
        return o;
      });
      const last = words[words.length - 1];
      return { words, w: x + (last.group >= 0 ? room(last.group) : 0), size: Math.max(...words.map((w) => w.size)) };
    });
    let S = c.size!, built = build(S);
    const widest = Math.max(...built.map((l) => l.w));
    if (widest > room) built = build((S = Math.floor(S * room / widest)));
    let base = 0, i = 0;
    const rects: Rect[] = [];
    built.forEach((l, li) => {
      if (li === 0) base = c.y! + capHeight(font('Inter', 900, l.size)) / 2;
      else base += Math.max(l.size, built[li - 1].size) * 1.08 + S * 0.2;
      const left = c.align === 'c' ? c.x! - l.w / 2 : c.align === 'r' ? c.x! - l.w : c.x!;
      for (const w of l.words) { w.x += left; w.base = base; w.i = i; w.start = c.f0 + 5 * i; i++; }
      rects.push({ x: left, y: base - l.size * 0.84, w: l.w, h: l.size * 1.02 });
    });
    const groups: Group[] = [];
    for (const l of built) for (const w of l.words) {
      if (w.group < 0) continue;
      const g = groups[w.group];
      if (!g) groups[w.group] = { words: [w], x: w.x, w: w.w, base: w.base, size: w.size };
      else { g.words.push(w); g.w = w.x + w.w - g.x; }
    }
    return { words: built.flatMap((l) => l.words), bases: built.map((l) => l.words[0].base), groups, rects, size: S, stands: c.f0 + 5 * (i - 1) + 6 };
  });
}

function word(env: Env, w: Word, col: string, x: number, y: number, a: number, blur: number) {
  put(env, textSprite(env.k, w.t, w.fnt, w.size, col, col !== INK), x, y, { a, blur });
}

// The highlighter: a slightly slanted stroke with rough edges.
function markerPath(env: Env, gr: Group, front: number, dy: number) {
  const { g } = env, s = gr.size, x0 = gr.x - s * 0.17, x1 = gr.x + gr.w + s * 0.17;
  const top = gr.base - s * 0.88 + dy, bot = gr.base + s * 0.25 + dy, seed = strSeed(gr.words[0].t);
  const end = lerp(x0, x1, front), n = 26, sl = (x: number) => -((x - x0) / (x1 - x0) - 0.5) * s * 0.11;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, end, i / n), y = top + sl(x) + (hash(i, seed) - 0.5) * s * 0.07;
    i ? g.lineTo(x, y) : g.moveTo(x + s * 0.05, y);
  }
  g.lineTo(end + s * 0.07, lerp(top, bot, 0.3) + sl(end));
  g.lineTo(end - s * 0.03, lerp(top, bot, 0.7) + sl(end));
  for (let i = n; i >= 0; i--) {
    const x = lerp(x0, end, i / n);
    g.lineTo(x, bot + sl(x) + (hash(i, seed + 5) - 0.5) * s * 0.07);
  }
  g.lineTo(x0 - s * 0.06, lerp(top, bot, 0.55) + sl(x0));
  g.closePath();
}

export function drawKara(env: Env, c: Cap) {
  const { g, f } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  const L = layout(c);
  L.rects.forEach((r, li) => {
    const own = L.words.filter((w) => w.base === L.bases[li]);
    const u = own.reduce((a, w) => a + prog(f, w.start, 8), 0) / own.length;
    scrim(env, [r], 0.55 * Math.min(1, u * 1.5) * ex.a, 0, ex.dy);
  });
  const hlAt = (i: number) => L.stands + i * 10;

  const draw = (w: Word, col: string | null, dx = 0, dy = 0, a = 1) => {
    const t = f - w.start;
    if (t < 0) return;
    const u = outCubic(prog(t, 0, 6));
    const y = w.base + 28 * (1 - u) + ex.dy + dy, al = u * ex.a * a, blur = Math.max(8 * (1 - u), ex.blur);
    if (col) return word(env, w, col, w.x + dx, y, al, blur);
    const next = w.i === L.words.length - 1 ? 4 : 5, turn = prog(t, next, 3);
    if (turn < 1) word(env, w, LILAC, w.x + dx, y, al, blur);
    if (turn > 0) word(env, w, CREAM, w.x + dx, y, al * turn, blur);
  };

  // plain words, and key words before their highlight
  for (const w of L.words) if (w.group < 0) draw(w, null);

  L.groups.forEach((gr, gi) => {
    const t = f - hlAt(gi), s = gr.size;
    if (t < 0) { for (const w of gr.words) draw(w, null); return; }
    if (c.hl === 'pill') {
      const u = inOut(prog(t, 0, 10));
      const h = s * 1.14, full = gr.w + s * 0.34, d = s * 0.22;
      const ph = lerp(d, h, Math.min(1, u * 1.6)), pw = lerp(d, full, u);
      const px = gr.x - s * 0.17 + (full - pw) * 0.12, py = gr.base - s * 0.32 - ph / 2 + ex.dy;
      if (u < 1) for (const w of gr.words) draw(w, null);
      g.save();
      g.globalAlpha = ex.a;
      g.shadowColor = 'rgba(27,18,34,.5)'; g.shadowBlur = 16 * env.k; g.shadowOffsetY = 6 * env.k;
      g.fillStyle = AMBER; roundRect(g, px, py, pw, ph, ph / 2); g.fill();
      g.restore();
      g.save(); if (u < 1) { roundRect(g, px, py, pw, ph, ph / 2); g.clip(); }   // full pill: the foot of a Д may poke out, in ink
      for (const w of gr.words) draw(w, INK);
      g.restore();
    } else if (c.hl === 'marker') {
      const u = inOut(prog(t, 0, 12));
      for (const w of gr.words) draw(w, null);
      if (u <= 0) return;
      g.save();
      g.globalAlpha = 0.92 * ex.a;
      g.fillStyle = AMBER; markerPath(env, gr, u, ex.dy); g.fill();
      g.restore();
      g.save(); markerPath(env, gr, u, ex.dy); g.clip();
      for (const w of gr.words) draw(w, INK);
      g.restore();
    } else if (c.hl === 'scale') {
      // 1 -> 1.18 with a breath of overshoot; the room for it was reserved by the layout
      const u = prog(t, 0, 8);
      const sc = u < 0.6 ? lerp(1, 1.205, outCubic(u / 0.6)) : lerp(1.205, 1.18, inOut((u - 0.6) / 0.4));
      const amber = prog(t, 0, 3);
      const cx = gr.x + gr.w / 2, cy = gr.base - s * 0.36 + ex.dy;
      g.save(); g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy);
      for (const w of gr.words) {
        if (amber < 1) draw(w, CREAM);
        draw(w, AMBER, 0, 0, amber);
      }
      g.restore();
    } else if (c.hl === 'shake') {
      const amp = t < 10 ? 1 - t / 14 : 0, set = prog(t, 4, 6), amber = prog(t, 0, 3);
      for (const w of gr.words) {
        let i = 0, x = w.x;
        for (const ch of w.t) {
          const cw = measure(w.fnt, w.t.slice(0, i + ch.length)) - measure(w.fnt, w.t.slice(0, i));
          const n = w.i * 31 + i;
          const jx = (hash(n, t + 1) - 0.5) * s * 0.12 * amp;
          const jy = (hash(n, t + 40) - 0.5) * s * 0.3 * amp + (hash(n, 9) - 0.5) * s * 0.17 * set;
          const rot = (hash(n, t + 80) - 0.5) * 0.45 * amp + (hash(n, 3) - 0.5) * 0.26 * set;
          g.save();
          g.translate(x + cw / 2 + jx, w.base - s * 0.36 + jy + ex.dy);
          g.rotate(rot);
          const lw = { ...w, t: ch };
          if (amber < 1) word(env, lw, CREAM, -cw / 2, s * 0.36, ex.a, ex.blur);
          word(env, lw, AMBER, -cw / 2, s * 0.36, ex.a * clamp(amber), ex.blur);
          g.restore();
          x += cw; i += ch.length;
        }
      }
    } else for (const w of gr.words) draw(w, AMBER);
  });
}
