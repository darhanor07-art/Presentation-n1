// Стикерлер мен аватарлар: paintCat -> canvas -> ақ die-cut жиек + көлеңке. Бір рет салынып, dataURL ретінде кэштеледі.
import { paintCat, CATS, CW, CH } from '../cats/paint.js';
import { POSES, LEVEL_LOOK } from './poses.js';

export const LEVELS = ['pos', 'zero', 'neg'];
const K = 0.5, PAD = 24, BORDER = 10, MARGIN = 26;
let cache = null;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function renderCat(i, face, pose) {
  const big = mk(CW, CH), g = big.getContext('2d');
  paintCat(g, { cat: CATS[i], face, shut: 0, side: 1, sweat: 0, pose: POSES[pose] });
  return big;
}

function bbox(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}

export function getStickers() {
  if (cache) return cache;
  const SW = Math.round(CW * K) + PAD * 2, SH = Math.round(CH * K) + PAD * 2;
  const raw = [];
  let ux0 = 1e9, uy0 = 1e9, ux1 = -1, uy1 = -1;
  for (let i = 0; i < CATS.length; i++) {
    raw[i] = {};
    for (const lv of LEVELS) {
      const L = LEVEL_LOOK[lv], big = renderCat(i, L.face, L.pose);
      const A = mk(SW, SH), g = A.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(big, PAD, PAD, CW * K, CH * K);
      raw[i][lv] = A;
      const b = bbox(A); ux0 = Math.min(ux0, b[0]); uy0 = Math.min(uy0, b[1]); ux1 = Math.max(ux1, b[2]); uy1 = Math.max(uy1, b[3]);
    }
  }
  const bx = ux0 - BORDER, by = uy0 - BORDER, bw = ux1 - ux0 + 1 + BORDER * 2, bh = uy1 - uy0 + 1 + BORDER * 2;
  const FW = bw + MARGIN * 2, FH = bh + MARGIN * 2;
  const st = [], av = [];
  for (let i = 0; i < CATS.length; i++) {
    st[i] = {};
    for (const lv of LEVELS) {
      const A = raw[i][lv];
      const Bc = mk(SW, SH), bg = Bc.getContext('2d');
      for (let r = 0; r < 2; r++) {
        const n = r ? 10 : 20, rad = r ? BORDER * 0.5 : BORDER;
        for (let a = 0; a < n; a++) bg.drawImage(A, Math.cos((a / n) * 6.2832) * rad, Math.sin((a / n) * 6.2832) * rad);
      }
      bg.globalCompositeOperation = 'source-in'; bg.fillStyle = '#ffffff'; bg.fillRect(0, 0, SW, SH);
      const F = mk(FW, FH), fg = F.getContext('2d');
      fg.shadowColor = 'rgba(43,27,94,0.38)'; fg.shadowBlur = 11; fg.shadowOffsetY = 6;
      fg.drawImage(Bc, MARGIN - bx, MARGIN - by);
      fg.shadowColor = 'transparent'; fg.shadowBlur = 0; fg.shadowOffsetY = 0;
      fg.drawImage(A, MARGIN - bx, MARGIN - by);
      st[i][lv] = { url: F.toDataURL('image/png'), ar: FW / FH };
    }
    const big = renderCat(i, 'happy', 'idle'), S = 220, c = mk(S, S), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 6.2832); g.clip();
    g.fillStyle = ['#FFD9A8', '#FFC9CF', '#CFD6FF', '#C8F0D8'][i]; g.fillRect(0, 0, S, S);
    g.drawImage(big, 86, 30, 340, 340, 0, 8, S, S);
    av[i] = c.toDataURL('image/png');
  }
  cache = { st, av, ar: FW / FH };
  return cache;
}
