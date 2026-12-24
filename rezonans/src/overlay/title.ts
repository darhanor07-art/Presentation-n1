// `title`: huge Oswald capitals that land letter by letter; in the loop one slow glint runs over them once per L.
// `stamp`: place and year, like the engraved plate of an old book.
import { CREAM, Cap, Env, MARGIN, canvas, capHeight, clamp, exit, font, ink, inkSprite, loopPh, measure, memo, outExpo, prog, put, scrim, smooth, sprite, inOut } from './util';

interface Letter { ch: string; x: number; base: number; w: number; start: number; line: number }

function layout(c: Cap) {
  return memo(`title ${c.f0} ${c.text} ${c.size} ${c.x} ${c.y} ${c.align}`, () => {
    const lines = c.text!.split('|');
    let size = c.size!;
    const x = c.x!;
    const room = c.align === 'c' ? 2 * (Math.min(x, 1920 - x) - MARGIN) : c.align === 'r' ? x - MARGIN : 1920 - MARGIN - x;
    const widest = Math.max(...lines.map((l) => measure(font('Oswald', 700, size), l)));
    if (widest > room) size = Math.floor((size * room) / widest);
    const fnt = font('Oswald', 700, size), cap = capHeight(fnt), lead = size * 1.12;
    const count = c.text!.replace(/[| ]/g, '').length;
    const gap = count > 16 ? 2 : 3;
    const letters: Letter[] = [], rects: { x: number; y: number; w: number; h: number }[] = [];
    let n = 0;
    // keep the block inside the frame's margins
    const top = Math.max(MARGIN, Math.min(c.y! - cap / 2, 1080 - MARGIN - cap - (lines.length - 1) * lead));
    lines.forEach((line, li) => {
      const w = measure(fnt, line);
      const left = c.align === 'c' ? x - w / 2 : c.align === 'r' ? x - w : x;
      const base = top + cap + li * lead;
      let i = 0;
      for (const ch of line) {
        if (ch !== ' ') {
          letters.push({ ch, x: left + measure(fnt, line.slice(0, i)), base, w: measure(fnt, ch), start: c.f0 + Math.round(n * gap), line: li });
          n++;
        }
        i += ch.length;
      }
      rects.push({ x: left, y: base - cap - 10, w, h: cap + 20 });
    });
    return { letters, rects, size, fnt, cap };
  });
}

export function drawTitle(env: Env, c: Cap) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const L = layout(c);
  L.rects.forEach((r, li) => {
    const own = L.letters.filter((l) => l.line === li);
    const u = own.reduce((a, l) => a + prog(f, l.start, 6), 0) / own.length;
    scrim(env, r.x, r.y + ex.dy, r.w, r.h, 0.5 * Math.min(1, u * 1.5) * ex.a);
  });
  // every landing knocks the letters that already stand
  let knock = 0;
  for (const l of L.letters) { const t = f - (l.start + 5); if (t >= 0 && t < 3) knock = Math.max(knock, [2, -1, 0.5][Math.floor(t)]); }

  for (const l of L.letters) {
    const t = f - l.start;
    if (t < 0) continue;
    const u = outExpo(prog(t, 0, 6));
    const s = 1.35 - 0.35 * u, dy = -40 * (1 - u) + (t >= 6 ? knock : 0) + ex.dy;
    const sp = inkSprite(k, l.ch, L.fnt, L.size, CREAM, L.size * 0.085);
    const cx = l.x + l.w / 2, cy = l.base - L.cap / 2;
    g.save();
    g.translate(cx, cy + dy); g.scale(s, s);
    put(env, sp, -l.w / 2, L.cap / 2, { a: Math.min(1, u * 1.15) * ex.a, blur: Math.max(10 * (1 - u), ex.blur) });
    g.restore();
  }

  // the glint: a slanted band of warm light crossing the letters, only in the loop, absent at its seam
  const ph = loopPh(env), u = (ph - 0.3) / 0.36;
  if (u <= 0 || u >= 1 || ex.a < 0.99) return;
  const x0 = Math.min(...L.rects.map((r) => r.x)) - 20, y0 = L.rects[0].y - 20;
  const w = Math.max(...L.rects.map((r) => r.x + r.w)) + 20 - x0, h = L.rects[L.rects.length - 1].y + L.rects[L.rects.length - 1].h + 20 - y0;
  const mask = sprite(`glintmask ${c.text} ${L.size} ${c.x} ${c.y}`, k, w, h, 0, 0, (mg) => {
    mg.font = L.fnt; mg.fillStyle = '#fff';
    for (const l of L.letters) mg.fillText(l.ch, l.x - x0, l.base - y0);
  });
  const [tmp, tg] = canvas(mask.c.width, mask.c.height);
  const skew = tmp.height * 0.45, bw = 180 * k, px = -bw - skew + inOut(u) * (tmp.width + 2 * bw + skew);
  const gr = tg.createLinearGradient(px, 0, px + bw, bw * 0.45);
  gr.addColorStop(0, 'rgba(255,190,70,0)'); gr.addColorStop(0.5, 'rgba(255,208,110,.95)'); gr.addColorStop(1, 'rgba(255,190,70,0)');
  tg.fillStyle = gr; tg.fillRect(0, 0, tmp.width, tmp.height);
  tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask.c, 0, 0);
  // over cream an additive light would not show: the band turns the letters golden
  g.globalAlpha *= 0.85; g.drawImage(tmp, x0, y0, mask.w, mask.h);
}

export function drawStamp(env: Env, c: Cap) {
  const { g, k, f } = env;
  const ex = exit(f, c.f1);
  if (!ex) return;
  const size = c.size!, x = c.x!, y = c.y!, t = f - c.f0;
  const big = font('Stix', 600, size, true), small = font('Stix', 600, size * 0.54);
  const w = measure(big, c.text!);
  const digits = [...(c.sub ?? '')], sp = size * 0.19;
  const sw = digits.reduce((a, d) => a + measure(small, d), 0) + sp * (digits.length - 1);
  const wide = Math.max(w, sw) + 24, mid = x + wide / 2;
  g.globalAlpha *= ex.a;
  g.translate(0, ex.dy);
  scrim(env, x, y - size * 0.75, wide, size * 1.55, 0.55 * prog(t, 0, 14) * ex.a);
  // the name, letter by letter, rising softly out of the paper
  g.font = big;
  let i = 0;
  for (const ch of c.text!) {
    const u = smooth(0, 1, prog(t, i * 3, 12));
    if (u > 0) {
      g.save(); g.globalAlpha *= u;
      ink(g, k, ch, mid - w / 2 + measure(big, c.text!.slice(0, i)), y + (1 - u) * 16, CREAM, size, { line: size * 0.07 });
      g.restore();
    }
    i++;
  }
  // the rule: thick and thin, opening from a small lozenge in its middle
  const r = smooth(0, 1, prog(t, 14, 20));
  if (r > 0) {
    const ry = y + size * 0.27, half = (wide / 2) * r;
    g.save();
    g.shadowColor = 'rgba(22,10,36,.9)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 2 * k;
    g.fillStyle = CREAM;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(mid + s * 16, ry - 2.6); g.lineTo(mid + s * Math.max(16, half), ry - 0.8); g.lineTo(mid + s * Math.max(16, half), ry + 0.8); g.lineTo(mid + s * 16, ry + 2.6);
      g.closePath(); g.fill();
      g.fillRect(Math.min(mid + s * 16, mid + s * half * 0.86), ry + 7, Math.max(0, half * 0.86 - 16), 1.6);
    }
    const d = 9 * clamp(r * 3);
    g.fillStyle = '#FFC861';
    g.beginPath(); g.moveTo(mid, ry - d + 2); g.lineTo(mid + d, ry + 2); g.lineTo(mid, ry + d + 2); g.lineTo(mid - d, ry + 2); g.closePath(); g.fill();
    g.restore();
    // one quiet glimmer runs along the rule in the loop
    const u = (loopPh(env) - 0.3) / 0.4;
    if (u > 0 && u < 1) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const gx = mid - wide / 2 + wide * inOut(u), gr = g.createRadialGradient(gx, ry, 0, gx, ry, 40);
      gr.addColorStop(0, `rgba(255,200,100,${0.7 * Math.sin(Math.PI * u)})`); gr.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = gr; g.fillRect(gx - 40, ry - 7, 80, 18);
      g.restore();
    }
  }
  // the year, widely spaced
  g.font = small;
  let cx = mid - sw / 2;
  digits.forEach((d, j) => {
    const u = smooth(0, 1, prog(t, 26 + j * 4, 12));
    if (u > 0) {
      g.save(); g.globalAlpha *= u;
      ink(g, k, d, cx, y + size * 0.8 + (1 - u) * -10, CREAM, size * 0.54, { line: size * 0.05 });
      g.restore();
    }
    cx += measure(small, d) + sp;
  });
}
