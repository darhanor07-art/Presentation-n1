// Tape labels of the items that land, and the coral marker ellipses.
import type { Proj } from '../types';
import { CORAL, INK, Env, Rect, capHeight, clamp, font, hash, inOut, measure, outCubic, prog, sprite, strSeed } from './util';
import type { Drop, Cap } from './index';

const M = 48, TH = 76, SIZE = 54;
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 8) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 8);
const inside = (r: Rect): Rect => ({ ...r, x: clamp(r.x, M, 1920 - M - r.w), y: clamp(r.y, M, 1080 - M - r.h) });

// Where each landed tape goes. A tape depends only on the ones that landed before it, so none ever moves.
function place(drops: Drop[], f: number, proj: Proj, obstacles: Rect[]) {
  const done: Rect[] = [];
  const out: { d: Drop; r: Rect }[] = [];
  const landed = drops.filter((d) => f >= d.f + 5).sort((a, b) => a.f - b.f);
  const items = landed.map((d) => proj.box(d.item));
  landed.forEach((d, n) => {
    const b = items[n];
    if (!b) return;
    const w = Math.ceil(measure(font('Caveat', 700, SIZE), d.label) + 66);
    let x = b.x + b.w / 2, y = b.y + b.h + TH / 2 + 6;
    if (Array.isArray(d.lab)) { x += d.lab[0]; y += d.lab[1]; }
    else if (d.lab) { x = d.lab.x; y = d.lab.y; }
    const want = inside({ x: x - w / 2, y: y - TH / 2, w, h: TH });
    // other items' boxes matter less than tapes and captions
    const others = items.filter((o, i) => o && i !== n) as Rect[];
    const cost = (r: Rect) =>
      [...done, ...obstacles].reduce((a, o) => a + overlap(r, o) * 100, 0) +
      others.reduce((a, o) => a + overlap(r, o) * 0.05, 0) +
      Math.hypot(r.x - want.x, (r.y - want.y) * 1.4);
    let best = want, bc = cost(want);
    for (let j = -6; j <= 6; j++) for (let i = -8; i <= 8; i++) {
      const r = inside({ ...want, x: want.x + i * 34, y: want.y + j * 28 });
      const q = cost(r);
      if (q < bc) { bc = q; best = r; }
    }
    done.push(best);
    out.push({ d, r: best });
  });
  return out;
}

function tape(k: number, label: string, w: number) {
  const seed = strSeed(label);
  return sprite(`tape ${label}`, k, w + 60, TH + 60, 30, 30, (g) => {
    const edge = () => {
      g.beginPath();
      g.moveTo(8, 3);
      for (let x = 8; x <= w - 8; x += 24) g.lineTo(x, 3 + (hash(x, seed) - 0.5) * 2.4);
      for (let i = 0; i <= 9; i++) g.lineTo(w - 4 + (hash(i, seed + 1) - 0.5) * 13, 3 + (i / 9) * (TH - 6));
      for (let x = w - 8; x >= 8; x -= 24) g.lineTo(x, TH - 3 + (hash(x, seed + 2) - 0.5) * 2.4);
      for (let i = 9; i >= 0; i--) g.lineTo(4 + (hash(i, seed + 3) - 0.5) * 13, 3 + (i / 9) * (TH - 6));
      g.closePath();
    };
    g.shadowColor = 'rgba(25,8,40,.55)'; g.shadowBlur = 12 * k; g.shadowOffsetY = 6 * k;
    edge(); g.fillStyle = '#FBEBCB'; g.fill();
    g.shadowColor = 'transparent';
    g.save(); edge(); g.clip();
    for (let i = 0; i < w / 3; i++) {
      g.strokeStyle = i % 2 ? 'rgba(160,115,55,.17)' : 'rgba(255,255,255,.6)';
      g.lineWidth = 1;
      const x = hash(i, seed + 4) * w, y = hash(i, seed + 5) * TH;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + hash(i, seed + 6) * 20, y + (hash(i, seed + 7) - 0.5) * 5); g.stroke();
    }
    g.restore();
    const f = font('Caveat', 700, SIZE);
    g.font = f; g.fillStyle = INK; g.textAlign = 'center';
    g.fillText(label, w / 2, TH / 2 + capHeight(f) / 2 - 1);
  });
}

export function drawDrops(env: Env, drops: Drop[], proj: Proj, obstacles: Rect[]) {
  const { g, f, k } = env;
  for (const { d, r } of place(drops, f, proj, obstacles)) {
    const u = outCubic(prog(f, d.f + 4, 6));
    if (u <= 0) continue;
    const sp = tape(k, d.label, r.w);
    g.save();
    g.translate(r.x + r.w / 2, r.y + r.h / 2);
    g.rotate((hash(strSeed(d.item), 2) - 0.5) * 6 * Math.PI / 180);
    g.translate(-r.w / 2, -r.h / 2);
    g.beginPath(); g.rect(-30, -30, 30 + (r.w + 30) * u, r.h + 60); g.clip();
    g.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    if (u < 1) {
      // the roll itself, at the unrolling end
      const x = -30 + (r.w + 30) * u;
      g.fillStyle = 'rgba(214,184,128,.95)'; g.fillRect(x - 13, 1, 13, r.h - 2);
      g.fillStyle = 'rgba(255,250,235,.8)'; g.fillRect(x - 9, 1, 3, r.h - 2);
    }
    g.restore();
  }
}

export function drawCircle(env: Env, c: Cap, proj: Proj) {
  const { g, f, k } = env;
  if (f < c.f0 || (c.f1 !== undefined && f >= c.f1)) return;
  const b = proj.box(c.on!);
  if (!b) return;
  const u = inOut(prog(f, c.f0, 10));
  if (u <= 0) return;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, seed = strSeed(c.on!);
  const rx = Math.min(b.w / 2 * 1.16 + 26, cx - 54, 1866 - cx), ry = Math.min(b.h / 2 * 1.16 + 26, cy - 54, 1026 - cy);
  const a0 = -2.5 + hash(seed, 1) * 0.5, turns = 1.15 * Math.PI * 2, n = 110;
  g.save();
  g.strokeStyle = CORAL; g.lineCap = 'round'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(30,8,40,.55)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 4 * k;
  g.lineWidth = 10;
  g.beginPath();
  for (let i = 0; i <= Math.ceil(n * u); i++) {
    const t = Math.min(i / n, u), a = a0 + turns * t;
    const wob = 1 + 0.022 * Math.sin(a * 3 + seed) + 0.014 * Math.sin(a * 7 + seed * 2) + 0.07 * (t - 0.5);
    const x = cx + Math.cos(a) * rx * wob, y = cy + Math.sin(a) * ry * wob;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  g.restore();
}
