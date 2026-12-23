// `rewind`: a tape running backwards over the picture.
import { AMBER, CREAM, Env, canvas, capHeight, font, hash, prog, roundRect, scrim } from './util';
import type { Cap } from './index';

type C = [HTMLCanvasElement, CanvasRenderingContext2D];
let buf: C | null = null, tint: C | null = null, ghost: C | null = null;   // scratch only, repainted every frame

export function drawRewind(env: Env, c: Cap) {
  const { g, f, k } = env;
  const f1 = c.f1 ?? c.f0 + 36;
  if (f < c.f0 || f >= f1) return;
  const W = g.canvas.width, H = g.canvas.height, t = f - c.f0;
  const amp = Math.min(1, prog(f, c.f0 - 2, 4), prog(f1 - f, 0, 5));
  if (!buf || buf[0].width !== W || buf[0].height !== H) { buf = canvas(W, H); tint = canvas(W / 4, H / 4); ghost = canvas(W / 4, H / 4); }
  const [b, bg] = buf, [tc, tg] = tint!, [gc, gg] = ghost!;
  bg.drawImage(g.canvas, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  // strips shifted sideways
  let y = 0;
  for (let i = 0; y < H; i++) {
    const h = Math.ceil((10 + hash(i, t) * 70) * k);
    const big = hash(i, t * 3 + 1) > 0.86 ? 5 : 1;
    const dx = Math.round((hash(i, t * 3 + 2) - 0.5) * 22 * big * amp * k);
    if (dx) {
      g.drawImage(b, 0, y, W, h, dx, y, W, h);
      g.drawImage(b, dx > 0 ? 0 : W + dx, y, Math.abs(dx), h, dx > 0 ? 0 : W + dx, y, Math.abs(dx), h);
    }
    y += h;
  }
  // colour offset: a red ghost to the right and a blue one to the left, mixed small and laid over once
  g.imageSmoothingEnabled = false;
  tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, tc.width, tc.height);
  tg.drawImage(b, 11 * k / 4, 0, tc.width, tc.height);
  tg.globalCompositeOperation = 'multiply'; tg.fillStyle = '#ff2a55'; tg.fillRect(0, 0, tc.width, tc.height);
  gg.drawImage(b, -11 * k / 4, 0, tc.width, tc.height);
  gg.globalCompositeOperation = 'multiply'; gg.fillStyle = '#20c8ff'; gg.fillRect(0, 0, tc.width, tc.height);
  gg.globalCompositeOperation = 'source-over';
  tg.globalCompositeOperation = 'lighter'; tg.drawImage(gc, 0, 0);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.2 * amp;
  g.drawImage(tc, 0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = true;
  // noise bands moving up
  for (let n = 0; n < 3; n++) {
    const bh = (38 + n * 16) * k;
    const by = ((((n * 0.37 - t * (0.045 + n * 0.012)) % 1) + 1) % 1) * (H + bh) - bh;
    g.fillStyle = `rgba(225,215,255,${0.13 * amp})`; g.fillRect(0, by, W, bh);
    for (let i = 0; i < 150; i++) {
      g.fillStyle = `rgba(255,250,240,${(0.25 + 0.6 * hash(i, t + n)) * amp})`;
      g.fillRect(hash(i, t * 7 + n) * W, by + hash(i, t * 5 + n + 9) * bh, (8 + 60 * hash(i, n + 2)) * k, (1 + 2 * hash(i, 4)) * k);
    }
  }
  g.restore();
  // the deck's read-out
  scrim(env, [{ x: 80, y: 66, w: 560, h: 100 }], 0.6 * amp);
  g.save();
  g.globalAlpha = amp;
  g.fillStyle = AMBER;
  const nudge = (t % 6) < 3 ? 0 : -6;
  for (let i = 0; i < 2; i++) {
    const x = 90 + i * 54 + nudge;
    g.beginPath(); g.moveTo(x, 116); g.lineTo(x + 58, 80); g.lineTo(x + 58, 152); g.closePath(); g.fill();
  }
  if (Math.floor(t / 5) % 2 === 0) { g.beginPath(); g.arc(250, 116, 13, 0, 7); g.fill(); }
  const left = 5 * (1 - t / (f1 - c.f0));
  const text = `00:${String(Math.floor(left)).padStart(2, '0')}.${Math.floor((left % 1) * 10)}${Math.floor((left * 100) % 10)}`;
  const fnt = font('Oswald', 700, 80);
  g.font = fnt; g.fillStyle = CREAM; g.textAlign = 'center';
  g.shadowColor = 'rgba(27,18,34,.8)'; g.shadowBlur = 10 * k; g.shadowOffsetY = 4 * k;
  let x = 310;
  for (const ch of text) { const w = /\d/.test(ch) ? 46 : 24; g.fillText(ch, x + w / 2, 116 + capHeight(fnt) / 2); x += w; }
  roundRect(g, 90, 176, 530 * (1 - t / (f1 - c.f0)), 6, 3); g.fillStyle = AMBER; g.fill();
  g.restore();
}
