// Copied from ../rezonans/src/overlay (our code).
// The cloud passage: the lens goes up (dir 1) or down (-1) through a layer of cloud. Big painted puffs, lit from above,
// rush past; around the middle the frame is wholly covered. Everything is a smooth function of u.
import type { CloudTone, Clouds } from '../types';
import { type G, canvas, clamp, hash, lerp, smooth } from './text';

const cache = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  let v = cache.get(key) as T | undefined;
  if (v === undefined) {
    v = make();
    cache.set(key, v);
    if (cache.size > 600) cache.delete(cache.keys().next().value as string);
  }
  return v;
}
function mix(a: string, b: string, u: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(u))).toString(16).padStart(2, '0')).join('');
}

// lit = the sunny tops, mid = the body, shade = the bellies, rim = the bright edge; top/bot = the light inside the cloud
interface Tone { lit: string; mid: string; shade: string; rim: string; top: string; bot: string; seed: number }
const TONES: Record<CloudTone, Tone> = {
  evening: { lit: '#FFE0A8', mid: '#F2A184', shade: '#7D5A9C', rim: '#FFF4CE', top: '#D58A93', bot: '#8A659F', seed: 1 },
  storm: { lit: '#AEBBD2', mid: '#606E90', shade: '#2C3154', rim: '#D9EEFF', top: '#65728F', bot: '#343A5C', seed: 2 },
  dusk: { lit: '#FFC4B4', mid: '#8B7FA8', shade: '#265A6E', rim: '#FFE2D2', top: '#7C7A9B', bot: '#2F5C72', seed: 3 },
  space: { lit: '#5C6FB4', mid: '#243066', shade: '#0C1136', rim: '#CFE6FF', top: '#1D2756', bot: '#0B0F30', seed: 4 },
  night: { lit: '#8C8AD6', mid: '#3F3C84', shade: '#1B1848', rim: '#C9CCFF', top: '#3A3778', bot: '#1D1A4A', seed: 5 },
  dawn: { lit: '#FFE3C0', mid: '#F7A9B4', shade: '#8C9CCF', rim: '#FFF8E2', top: '#F0B0B0', bot: '#A3ACD8', seed: 6 },
};

const PW = 768, PH = 480, KINDS = 6;
const vnoise = (x: number, y: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const h = (i: number, j: number) => hash(i + j * 57, s);
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), a), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), a), b);
};
const fbm = (x: number, y: number, s: number) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;

/** the shape of one puff: a thickness field (round heads piled on a broad base), its edge torn by noise */
function shape(kind: number): { alpha: Float32Array; light: Float32Array; rim: Float32Array; low: Float32Array } {
  return memo(`puffshape ${kind}`, () => {
    const W = PW / 2, H = PH / 2, n = W * H;
    const balls: [number, number, number][] = [];
    const rnd = (i: number) => hash(i, kind * 13 + 7);
    for (let i = 0; i < 6; i++) balls.push([W * (0.22 + (0.56 * i) / 5), H * (0.62 + 0.06 * rnd(i)), H * (0.17 + 0.06 * rnd(i + 9))]);
    for (let i = 0; i < 9; i++) {
      const t = rnd(i + 20), x = W * (0.2 + 0.6 * t), up = 1 - Math.abs(t - 0.5) * 1.5;
      balls.push([x, H * (0.56 - 0.2 * up * rnd(i + 40)), H * (0.11 + 0.14 * up * (0.5 + rnd(i + 60)))]);
    }
    let hgt = new Float32Array(n);
    const alpha = new Float32Array(n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wx = x + (fbm(x / 24, y / 24, kind + 11) - 0.5) * 22, wy = y + (fbm(x / 24, y / 24, kind + 23) - 0.5) * 20;
      // the nearest head wins: each one keeps its own round, and they meet in soft creases
      let top = 0, edge = -1e3;
      balls.forEach(([bx, by, r], j) => {
        const d = Math.hypot(wx - bx, wy - by);
        edge = Math.max(edge, r - d);
        if (d < r) top = Math.max(top, Math.sqrt(r * r - d * d) + (j % 5) * 1.5);
      });
      const i = y * W + x;
      hgt[i] = top + (fbm(x / 22, y / 22, kind + 31) - 0.5) * 7 * clamp(edge / 8 + 0.3);
      const wisp = (fbm(x / 15, y / 15, kind + 41) - 0.5) * 26;
      // nothing may touch the sprite's frame
      const m = smooth(0, 14, Math.min(x, W - x, y, H - y));
      alpha[i] = smooth(-9, 14, edge + wisp) * m;
    }
    // soften: two passes of a box blur, so that the light rolls over the heads like paint
    const blur = (src: Float32Array, R: number, dx: number, dy: number) => {
      const out = new Float32Array(n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let sum = 0;
        for (let t = -R; t <= R; t++) sum += src[clamp(y + dy * t, 0, H - 1) * W + clamp(x + dx * t, 0, W - 1)];
        out[y * W + x] = sum / (2 * R + 1);
      }
      return out;
    };
    for (let pass = 0; pass < 2; pass++) hgt = blur(blur(hgt, 7, 1, 0), 7, 0, 1);
    const light = new Float32Array(n), rim = new Float32Array(n), low = new Float32Array(n);
    const lx = -0.42, ly = -0.8, lz = 0.43;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const at = (dx: number, dy: number) => hgt[clamp(y + dy, 0, H - 1) * W + clamp(x + dx, 0, W - 1)];
      const nx = (at(-3, 0) - at(3, 0)) / 6, ny = (at(0, -3) - at(0, 3)) / 6, nz = 0.8;
      const l = Math.hypot(nx, ny, nz);
      light[i] = clamp((nx * lx + ny * ly + nz * lz) / l * 0.56 + 0.52);
      // the rim: thin cloud whose light-ward neighbour is empty
      const sx = clamp(x - 5, 0, W - 1), sy = clamp(y - 9, 0, H - 1);
      rim[i] = clamp((alpha[i] - alpha[sy * W + sx]) * 1.4);
      low[i] = smooth(0.46, 0.84, y / H + (fbm(x / 30, y / 30, kind + 51) - 0.5) * 0.3);
    }
    return { alpha, light, rim, low };
  });
}

function puff(tone: CloudTone, kind: number): HTMLCanvasElement {
  return memo(`puff ${tone} ${kind}`, () => {
    const T = TONES[tone], S = shape(kind), W = PW / 2, H = PH / 2;
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lit = rgb(T.lit), mid = rgb(T.mid), shade = rgb(T.shade), rim = rgb(T.rim);
    const [c, g] = canvas(W, H);
    const d = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const l = S.light[i], a = smooth(0.28, 0.55, l), b = smooth(0.55, 0.92, l), low = S.low[i] * 0.75, r = S.rim[i] * 0.9;
      for (let j = 0; j < 3; j++) {
        let v = lerp(shade[j], mid[j], a);
        v = lerp(v, lit[j], b);
        v = lerp(v, shade[j], low);
        v = lerp(v, rim[j], r);
        d.data[i * 4 + j] = v;
      }
      d.data[i * 4 + 3] = S.alpha[i] * 255;
    }
    g.putImageData(d, 0, 0);
    const [big, bg] = canvas(PW, PH);
    bg.imageSmoothingQuality = 'high'; bg.drawImage(c, 0, 0, PW, PH);
    return big;
  });
}

/** the soft mottled light inside the cloud, one tile per tone */
function inside(tone: CloudTone): HTMLCanvasElement {
  return memo(`inside ${tone}`, () => {
    const T = TONES[tone], W = 240, H = 270;
    const [c, g] = canvas(W, H);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, T.top); gr.addColorStop(1, T.bot);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = hash(i, T.seed) * W, y = hash(i, T.seed + 9) * H, r = 18 + hash(i, T.seed + 3) * 52;
      const col = i % 3 === 0 ? T.lit : i % 3 === 1 ? T.mid : T.shade;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col + '48'); rg.addColorStop(1, col + '00');
      g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    return c;
  });
}

const COUNT = 22;
/** everything in a cloud is soft: it is painted at half size and laid over the picture in one stroke, four times cheaper */
export function drawClouds(out: G, c: Clouds, W: number, H: number): void {
  const u = c.u;
  if (u <= 0.02 || u >= 0.98) return;
  const [layer, g] = canvas(W / 2, H / 2);
  paint(g, c, layer.width, layer.height);
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalCompositeOperation = 'source-over'; out.filter = 'none'; out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'low';
  out.drawImage(layer, 0, 0, W, H);
  out.restore();
}
function paint(g: G, c: Clouds, W: number, H: number): void {
  const u = c.u;
  const tone = smooth(0.38, 0.62, u);
  const vis = smooth(0.02, 0.1, u) * (1 - smooth(0.9, 0.98, u));
  g.save();
  g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.imageSmoothingQuality = 'low';
  const base = g.globalAlpha;

  // the veil: wholly opaque from 0.44 to 0.56
  const cover = smooth(0.24, 0.44, u) * (1 - smooth(0.56, 0.76, u));
  if (cover > 0) {
    const travel = c.dir * (u - 0.5) * 900;
    g.globalAlpha = base * cover;
    if (tone < 1 || cover < 1) g.drawImage(inside(c.a), 0, 0, 1920, 1080);
    if (tone > 0) { g.globalAlpha = base * (cover >= 1 ? tone : cover * tone); g.drawImage(inside(c.b), 0, 0, 1920, 1080); }
    // great dim masses drifting within, so that it is never a flat fog
    for (let i = 0; i < 6; i++) {
      const w = 1500 + 700 * hash(i, 81), h = (w * PH) / PW;
      const x = hash(i, 82) * 1920 - w / 2 + (i - 2.5) * 60 * (u - 0.5);
      const y = ((i + 0.5) / 6) * 1500 - 210 - h / 2 + travel * (0.6 + 0.5 * hash(i, 83));
      const a = base * cover * 0.55;
      if (tone < 1) { g.globalAlpha = a * (1 - tone); g.drawImage(puff(c.a, i % KINDS), x, y, w, h); }
      if (tone > 0) { g.globalAlpha = a * tone; g.drawImage(puff(c.b, i % KINDS), x, y, w, h); }
    }
  }

  // puffs rushing past: far and small first, near and fast over them
  for (let i = 0; i < COUNT; i++) {
    const near = i / (COUNT - 1);
    // when this one is level with the lens; neighbours in depth are spread over the whole passage
    const tc = 0.14 + 0.72 * ((i * 7 + 3) % COUNT) / (COUNT - 1);
    const speed = 1.9 + 2.6 * near;                               // screen heights per unit of u
    const travel = (u - tc) * speed * 1080;
    const grow = Math.exp(clamp(travel / 1080, -1.4, 1.4) * 0.34);
    const w = (760 + 900 * near + 260 * hash(i, 5)) * grow, h = (w * PH) / PW;
    const y = 540 + c.dir * travel * 1.05;
    if (y + h / 2 < 0 || y - h / 2 > 1080) continue;
    const side = ((i * 5) % COUNT) / (COUNT - 1);
    const x = 960 + ((side - 0.5) * 2100 + (hash(i, 6) - 0.5) * 300) * (1 + (u - tc) * (0.5 + near));
    const a = base * vis * (0.86 + 0.14 * near);
    g.save();
    g.translate(x, y);
    if (hash(i, 8) > 0.5) g.scale(-1, 1);
    const kind = i % KINDS;
    if (tone < 1) { g.globalAlpha = a * (1 - tone * tone); g.drawImage(puff(c.a, kind), -w / 2, -h / 2, w, h); }
    if (tone > 0) { g.globalAlpha = a * tone; g.drawImage(puff(c.b, kind), -w / 2, -h / 2, w, h); }
    g.restore();
  }
  g.restore();
}
