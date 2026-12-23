// `title`: huge Oswald capitals that land letter by letter, optionally in snow.
import { CREAM, Env, Sprite, canvas, capHeight, exit, font, hash, measure, memo, outExpo, prog, put, scrim, sprite, strSeed, textSprite, lerp } from './util';
import type { Cap } from './index';

interface Letter { ch: string; x: number; base: number; w: number; start: number; seed: number; line: number }

function layout(c: Cap) {
  return memo(`title ${c.f0} ${c.text} ${c.size} ${c.x} ${c.y} ${c.align}`, () => {
    const lines = c.text!.split('|');
    let size = c.size!;
    const room = c.align === 'c' ? 2 * Math.min(c.x!, 1920 - c.x!) - 90 : c.align === 'r' ? c.x! - 45 : 1875 - c.x!;
    const widest = Math.max(...lines.map((l) => measure(font('Oswald', 700, size), l)));
    if (widest > room) size = Math.floor(size * room / widest);
    const fnt = font('Oswald', 700, size), cap = capHeight(fnt);
    const count = c.text!.replace(/[| ]/g, '').length;
    const span = (c.f1 ?? Infinity) - c.f0;
    const gap = span < count * 2 + 20 ? 1.5 : span < count * 3 + 24 ? 2 : c.snow ? 2.5 : 3;
    const letters: Letter[] = [];
    const rects = [];
    let n = 0;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li], w = measure(fnt, line);
      const left = c.align === 'c' ? c.x! - w / 2 : c.align === 'r' ? c.x! - w : c.x!;
      const base = c.y! + cap / 2 + li * size * 1.06;
      let i = 0;
      for (const ch of line) {
        if (ch !== ' ') {
          letters.push({ ch, x: left + measure(fnt, line.slice(0, i)), base, w: measure(fnt, ch), start: c.f0 + Math.round(n * gap), seed: strSeed(ch) + n * 13, line: li });
          n++;
        }
        i += ch.length;
      }
      rects.push({ x: left, y: base - cap - 10, w, h: cap + 20 });
    }
    return { letters, rects, size, fnt, cap };
  });
}

// Snow lying on the tops of a letter: follows the glyph's upper contour wherever that is near cap height.
function snowCap(k: number, ch: string, fnt: string, size: number, cap: number): Sprite {
  const w = measure(fnt, ch), pad = 20, top = size * 1.15;
  return sprite(`snow ${fnt} ${ch}`, k, w + pad * 2, size * 1.6 + pad * 2, pad, pad + top, (g) => {
    const [c, cg] = canvas(w + pad * 2, size * 1.6 + pad * 2);
    cg.font = fnt; cg.fillStyle = '#000'; cg.fillText(ch, pad, pad + top);
    const d = cg.getImageData(0, 0, c.width, c.height).data;
    const tops: number[] = [];
    for (let x = 0; x < c.width; x++) {
      let y = 0;
      while (y < c.height && d[(y * c.width + x) * 4 + 3] < 128) y++;
      const rel = y - (pad + top);
      tops.push(y < c.height && rel < -cap * 0.84 ? rel : NaN);
    }
    const seed = strSeed(ch);
    let run: [number, number][] = [];
    const flush = () => {
      if (run.length > size * 0.05) {
        const n = run.length;
        const th = (i: number) => {
          const x = run[i][0], e = Math.min(1, Math.min(i, n - 1 - i) / (size * 0.055) + 0.18);
          const a = Math.floor(x / (size * 0.085)), u = x / (size * 0.085) - a;
          return size * (0.022 + 0.034 * lerp(hash(a, seed), hash(a + 1, seed), u * u * (3 - 2 * u))) * Math.sqrt(e);
        };
        const shape = (dy: number, k2: number) => {
          g.beginPath();
          g.moveTo(run[0][0] - 1, run[0][1] + 2);
          for (let i = 0; i < n; i++) g.lineTo(run[i][0], run[i][1] - th(i) * k2 + dy);
          g.lineTo(run[n - 1][0] + 1, run[n - 1][1] + 2);
          for (let i = n - 1; i >= 0; i--) g.lineTo(run[i][0], run[i][1] + size * 0.014 + size * 0.012 * hash(Math.floor(run[i][0] / 9), seed + 3) + dy);
          g.closePath(); g.fill();
        };
        g.shadowColor = 'rgba(40,20,80,.45)'; g.shadowBlur = 4 * k; g.shadowOffsetY = 3 * k;
        g.fillStyle = '#9FAEE6'; shape(0, 1);
        g.shadowColor = 'transparent';
        g.fillStyle = '#FBFCFF'; shape(-size * 0.015, 0.9);
      }
      run = [];
    };
    for (let x = 0; x < tops.length; x++) {
      if (Number.isNaN(tops[x]) || (run.length && Math.abs(tops[x] - run[run.length - 1][1]) > size * 0.03)) flush();
      if (!Number.isNaN(tops[x])) run.push([x - pad, tops[x]]);
    }
    flush();
  });
}

export function drawTitle(env: Env, c: Cap) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (f < c.f0 || !ex) return;
  const L = layout(c);
  L.rects.forEach((r, li) => {
    const own = L.letters.filter((l) => l.line === li);
    const u = own.reduce((a, l) => a + prog(f, l.start, 6), 0) / own.length;
    scrim(env, [r], 0.56 * Math.min(1, u * 1.5) * ex.a, 0, ex.dy);
  });
  // every landing knocks the letters that already stand
  let knock = 0;
  for (const l of L.letters) { const t = f - (l.start + 5); if (t >= 0 && t < 3) knock = Math.max(knock, [2, -1, 0.5][t]); }

  for (const l of L.letters) {
    const t = f - l.start;
    if (t < 0) continue;
    const u = outExpo(prog(t, 0, 6)), standing = t >= 6;
    const s = 1.35 - 0.35 * u, dy = -40 * (1 - u) + (standing ? knock : 0) + ex.dy;
    const sp = textSprite(k, l.ch, L.fnt, L.size, CREAM);
    const cx = l.x + l.w / 2, cy = l.base - L.cap / 2;
    g.save();
    g.translate(cx, cy + dy); g.scale(s, s);
    put(env, sp, -l.w / 2, L.cap / 2, { a: Math.min(1, u * 1.15) * ex.a, blur: Math.max(10 * (1 - u), ex.blur) });
    g.restore();
    if (c.snow && t >= 4) put(env, snowCap(k, l.ch, L.fnt, L.size, L.cap), l.x, l.base + dy, { a: prog(t, 4, 6) * ex.a, blur: ex.blur });
  }
  if (c.snow) {
    for (const l of L.letters) {
      const t = f - (l.start + 4);
      if (t < 0 || t > 14) continue;
      for (let i = 0; i < 11; i++) {
        const h = (n: number) => hash(l.seed + i * 7, n);
        const x = l.x + h(1) * l.w + (h(2) - 0.5) * 5 * t;
        const y = l.base - L.cap + h(3) * L.cap * 0.25 - (1 + 3 * h(4)) * t + 0.42 * t * t;
        g.globalAlpha = (1 - t / 15) * ex.a * 0.95;
        g.fillStyle = i % 3 ? '#FFFFFF' : '#C9D4FF';
        g.beginPath(); g.arc(x, y + ex.dy, 2.2 + 4 * h(5) * (1 - t / 22), 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1;
  }
}
