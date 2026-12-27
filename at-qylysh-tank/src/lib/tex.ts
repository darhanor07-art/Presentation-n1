// Painted, tileable surfaces on canvases. Everything is cached by key and deterministic (no Math.random).
// Surfaces expect METRE uvs (src/lib/geo.ts): the texture's repeat is set so that it has the right size in the world.
import * as THREE from 'three';
import { rng } from './geo';

type G = CanvasRenderingContext2D;
export type MatOpts = {
  map?: THREE.Texture | null; bump?: THREE.Texture | null; bumpScale?: number; color?: string; rough?: number; metal?: number;
  emissive?: string; emi?: number; emiMap?: THREE.Texture | null; side?: THREE.Side; alphaTest?: number; transparent?: boolean; opacity?: number; vc?: boolean;
};
/** options of the ready-made surfaces: the mat options, plus rot (turn the pattern, radians; PI/2 = grain upright) and scale (size of the pattern) */
export type SurfOpts = MatOpts & { rot?: number; scale?: number };

const texCache = new Map<string, THREE.CanvasTexture>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const strSeed = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };

export function canvasTex(key: string, w: number, h: number, draw: (g: G, rnd: () => number) => void, o: { srgb?: boolean; repeat?: [number, number] } = {}): THREE.CanvasTexture {
  let t = texCache.get(key);
  if (t) return t;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, rng(strSeed(key)));
  t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  texCache.set(key, t);
  return t;
}

export function mat(key: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (m) return m;
  m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(o.color ?? '#ffffff'), roughness: o.rough ?? 0.75, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide,
    transparent: o.transparent ?? false, opacity: o.opacity ?? 1, alphaTest: o.alphaTest ?? 0, vertexColors: o.vc ?? false,
  });
  if (o.map) m.map = o.map;
  if (o.bump) { m.bumpMap = o.bump; m.bumpScale = o.bumpScale ?? 1; }
  if (o.emissive) m.emissive.set(o.emissive);
  if (o.emiMap) { m.emissiveMap = o.emiMap; if (!o.emissive) m.emissive.set('#ffffff'); }
  m.emissiveIntensity = o.emi ?? 1;
  if (o.transparent) m.depthWrite = (o.opacity ?? 1) > 0.95;
  m.name = key;
  matCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------ painting tools
const rgb = (c: string) => { const k = new THREE.Color(c).getHex(THREE.SRGBColorSpace); return [(k >> 16) & 255, (k >> 8) & 255, k & 255]; };
/** k > 0 toward warm light, k < 0 toward violet dark */
const tone = (c: number[], k: number) => {
  const to = k > 0 ? [255, 244, 224] : [40, 12, 52], a = Math.min(1, Math.abs(k));
  return `rgb(${c.map((v, i) => Math.round(v + (to[i] - v) * a)).join(',')})`;
};
/** tileable value noise: x, y in cells, the lattice repeats every px, py cells */
function vnoise(x: number, y: number, px: number, py: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (i: number, j: number) => {
    i = ((i % px) + px) % px; j = ((j % py) + py) % py;
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** add noise to the whole canvas: cells across, strength in grey levels (+-amp) */
function grain(g: G, cells: number, amp: number, seed: number, oct = 3) {
  const { width: w, height: h } = g.canvas, img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, a = 1, c = cells, sum = 0;
    for (let o = 0; o < oct; o++) { n += a * (vnoise(x / w * c, y / h * c, c, c, seed + o) - 0.5); sum += a; a *= 0.55; c *= 2; }
    const v = n / sum * 2 * amp, i = (y * w + x) * 4;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  g.putImageData(img, 0, 0);
}
/** draw something 9 times so that it wraps around the edges */
function wrap(g: G, x: number, y: number, r: number, f: (x: number, y: number) => void) {
  const { width: w, height: h } = g.canvas;
  for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    const X = x + dx, Y = y + dy;
    if (X > -r && X < w + r && Y > -r && Y < h + r) f(X, Y);
  }
}
function blob(g: G, x: number, y: number, r: number, col: string, alpha: number) {
  wrap(g, x, y, r, (X, Y) => {
    const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
    gr.addColorStop(0, `rgba(${col},${alpha})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2);
  });
}
const LIGHT = '255,240,215', DARK = '46,14,48';

/** a surface: paint(g = colour, hg = height) on W x H pixels covering mw x mh metres */
function surface(key: string, W: number, H: number, mw: number, mh: number, paint: (g: G, hg: G | null, rnd: () => number) => void, o: SurfOpts, def: MatOpts, hasBump = true): THREE.MeshStandardMaterial {
  const have = matCache.get(key);
  if (have) return have;
  let hcv: HTMLCanvasElement | null = null;
  const map = canvasTex(key + ':map', W, H, (g, rnd) => {
    if (hasBump) { hcv = document.createElement('canvas'); hcv.width = W; hcv.height = H; const hg = hcv.getContext('2d')!; hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H); paint(g, hg, rnd); }
    else paint(g, null, rnd);
  });
  const bump = hcv ? canvasTex(key + ':bump', W, H, g => g.drawImage(hcv!, 0, 0), { srgb: false }) : null;
  const s = o.scale ?? 1;
  for (const t of [map, bump]) if (t) { t.repeat.set(1 / (mw * s), 1 / (mh * s)); if (o.rot) t.rotation = o.rot; }
  const { rot, scale, ...rest } = o;
  return mat(key, { map, bump, ...def, ...rest });
}

// ------------------------------------------------------------------ wood
/** one board between y0 and y0 + bh, from x0 for len pixels; grain wraps with the canvas width */
function board(g: G, hg: G, rnd: () => number, base: number[], x0: number, y0: number, len: number, bh: number, knots: number) {
  const W = g.canvas.width, t = (rnd() - 0.5) * 0.22;
  const paintAt = (X: number) => {
    g.save(); hg.save();
    g.beginPath(); g.rect(X, y0, len, bh); g.clip(); hg.beginPath(); hg.rect(X, y0, len, bh); hg.clip();
    const r2 = rng((y0 * 7919 + x0 * 31 + len) | 0);
    g.fillStyle = tone(base, t); g.fillRect(X, y0, len, bh);
    // broad colour bands along the grain
    for (let i = 0; i < 7; i++) {
      const y = y0 + r2() * bh, th = bh * (0.04 + r2() * 0.16);
      g.fillStyle = `rgba(${r2() < 0.55 ? DARK : LIGHT},${0.05 + r2() * 0.09})`;
      const ph = r2() * 6.28, amp = bh * 0.05;
      g.beginPath();
      for (let x = 0; x <= len; x += 32) g.lineTo(X + x, y + Math.sin(x / len * 6.28 + ph) * amp);
      for (let x = len; x >= 0; x -= 32) g.lineTo(X + x, y + th + Math.sin(x / len * 12.56 + ph) * amp * 0.6);
      g.fill();
    }
    const kn: [number, number, number][] = [];
    for (let k = 0; k < knots; k++) if (r2() < 0.7) kn.push([x0 === X ? X + len * (0.1 + 0.8 * r2()) : X + len * (0.1 + 0.8 * r2()), y0 + bh * (0.25 + 0.5 * r2()), bh * (0.05 + r2() * 0.08)]);
    const lines = Math.max(6, Math.round(bh / 7));
    for (let i = 0; i < lines; i++) {
      const y = y0 + (i + r2()) / lines * bh, ph = r2() * 6.28, amp = 1 + r2() * bh * 0.035, f = 1 + (r2() * 3 | 0);
      const dark = r2() < 0.78;
      g.strokeStyle = `rgba(${dark ? DARK : LIGHT},${dark ? 0.12 + r2() * 0.28 : 0.1 + r2() * 0.14})`;
      g.lineWidth = 0.8 + r2() * r2() * 4;
      hg.strokeStyle = dark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.16)'; hg.lineWidth = g.lineWidth;
      g.beginPath(); hg.beginPath();
      for (let x = 0; x <= len; x += 8) {
        let yy = y + Math.sin(x / W * 6.283 * f + ph) * amp + Math.sin(x / W * 6.283 * (f * 3 + 1) + ph * 2) * amp * 0.25;
        for (const [kx, ky, kr] of kn) { const dx = (X + x - kx) / (kr * 5), dy = yy - ky; yy += Math.tanh(dy / (kr * 0.6)) * kr * 1.3 * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / (kr * 3)); }
        g.lineTo(X + x, yy); hg.lineTo(X + x, yy);
      }
      g.stroke(); hg.stroke();
    }
    for (const [kx, ky, kr] of kn) {
      for (let j = 4; j >= 1; j--) {
        g.beginPath(); g.ellipse(kx, ky, kr * j * 0.55, kr * j * 0.3, 0, 0, 6.29);
        if (j <= 2) { g.fillStyle = j === 1 ? tone(base, -0.62) : `rgba(${DARK},0.35)`; g.fill(); }
        else { g.strokeStyle = `rgba(${DARK},${0.3 - j * 0.04})`; g.lineWidth = 1.5; g.stroke(); }
      }
    }
    g.restore(); hg.restore();
  };
  paintAt(x0);
  if (x0 + len > W) paintAt(x0 - W);
}
function woodPaint(rows: number, joints: boolean, knots: number, gap: number, base: string) {
  return (g: G, hg: G | null, rnd: () => number) => {
    const W = g.canvas.width, H = g.canvas.height, c = rgb(base), bh = H / rows;
    for (let r = 0; r < rows; r++) {
      let x = rnd() * W;
      const cuts = joints && rnd() < 0.75 ? 2 : 1, first = W * (0.35 + rnd() * 0.3);
      for (let k = 0; k < cuts; k++) {
        const len = cuts === 1 ? W : k === 0 ? first : W - first;
        const x0 = x % W;
        board(g, hg!, rnd, c, x0, r * bh, len, bh, knots);
        if (joints) for (const [ctx, col] of [[g, tone(c, -0.6)], [hg!, '#101010']] as [G, string][]) { ctx.fillStyle = col; ctx.fillRect(x0 - gap / 2, r * bh, gap, bh); }
        x += len;
      }
      // the gap between boards, with a bevelled light edge below it
      g.fillStyle = tone(c, -0.62); g.fillRect(0, r * bh, W, gap);
      g.fillStyle = `rgba(${LIGHT},0.28)`; g.fillRect(0, r * bh + gap, W, 1.6);
      hg!.fillStyle = '#101010'; hg!.fillRect(0, r * bh, W, gap);
      hg!.fillStyle = 'rgba(0,0,0,0.35)'; hg!.fillRect(0, r * bh + gap, W, 2.5); hg!.fillRect(0, r * bh - 2.5, W, 2.5);
    }
    grain(g, 256, 7, 11, 2);
  };
}
/** furniture / joinery timber, grain along u (1.2 x 0.6 m) */
export function wood(key: string, base = '#B9783F', o: SurfOpts = {}) {
  return surface(key, 1024, 512, 1.2, 0.6, woodPaint(4, false, 1, 2.5, base), o, { rough: 0.55, bumpScale: 0.8 });
}
/** floor or wall boards of width plankW, running along u (2.4 m long pattern) */
export function planks(key: string, base: string, plankW = 0.14, o: SurfOpts = {}) {
  return surface(key, 1024, 1024, 2.4, plankW * 8, woodPaint(8, true, 2, 4, base), o, { rough: 0.45, bumpScale: 1.4 });
}

export function plaster(key: string, base: string, o: SurfOpts = {}) {
  return surface(key, 512, 512, 1.6, 1.6, (g, hg, rnd) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) blob(g, rnd() * 512, rnd() * 512, 30 + rnd() * 90, rnd() < 0.5 ? LIGHT : DARK, 0.035 + rnd() * 0.045);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * 512, y = rnd() * 512, a = rnd() * 3.14, l = 10 + rnd() * 26, light = rnd() < 0.5;
      wrap(g, x, y, l, (X, Y) => { g.strokeStyle = `rgba(${light ? LIGHT : DARK},0.05)`; g.lineWidth = 6 + l * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l * 0.5, Y + Math.sin(a) * l, X + Math.cos(a) * l, Y + Math.sin(a) * l * 0.4); g.stroke(); });
      wrap(hg!, x, y, l, (X, Y) => { hg!.strokeStyle = light ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'; hg!.lineWidth = 5; hg!.lineCap = 'round'; hg!.beginPath(); hg!.moveTo(X, Y); hg!.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); hg!.stroke(); });
    }
    grain(g, 128, 6, 3); grain(hg!, 96, 28, 5);
  }, o, { rough: 0.9, bumpScale: 0.7 });
}

export function tiles(key: string, base: string, grout: string, size = 0.15, o: SurfOpts = {}) {
  return surface(key, 512, 512, size * 4, size * 4, (g, hg, rnd) => {
    const c = rgb(base), T = 128, gw = 3;
    g.fillStyle = grout; g.fillRect(0, 0, 512, 512);
    hg!.fillStyle = '#202020'; hg!.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * T + gw, y = j * T + gw, s = T - gw * 2, v = (rnd() - 0.5) * 0.2;
      const gr = g.createLinearGradient(x, y, x + s * 0.7, y + s);
      gr.addColorStop(0, tone(c, v + 0.12)); gr.addColorStop(0.55, tone(c, v)); gr.addColorStop(1, tone(c, v - 0.09));
      g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, s, s, 7); g.fill();
      g.save(); g.clip();
      for (let k = 0; k < 5; k++) blob(g, x + rnd() * s, y + rnd() * s, 14 + rnd() * 30, rnd() < 0.5 ? LIGHT : DARK, 0.08);
      g.lineWidth = 5; g.strokeStyle = `rgba(${LIGHT},0.45)`; g.beginPath(); g.moveTo(x + 2.5, y + s - 6); g.lineTo(x + 2.5, y + 8); g.quadraticCurveTo(x + 2.5, y + 2.5, x + 8, y + 2.5); g.lineTo(x + s - 6, y + 2.5); g.stroke();
      g.strokeStyle = `rgba(${DARK},0.35)`; g.beginPath(); g.moveTo(x + s - 2.5, y + 6); g.lineTo(x + s - 2.5, y + s - 2.5); g.lineTo(x + 6, y + s - 2.5); g.stroke();
      g.strokeStyle = `rgba(${LIGHT},0.22)`; g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * 0.16, y + s * 0.34); g.quadraticCurveTo(x + s * 0.17, y + s * 0.17, x + s * 0.4, y + s * 0.15); g.stroke();
      g.restore();
      for (let k = 0; k < 6; k++) { hg!.fillStyle = `rgb(${110 + k * 18},${110 + k * 18},${110 + k * 18})`; hg!.beginPath(); hg!.roundRect(x + k, y + k, s - k * 2, s - k * 2, 7); hg!.fill(); }
    }
    grain(g, 256, 5, 7, 2);
  }, o, { rough: 0.22, bumpScale: 1.2 });
}

export function fabric(key: string, base: string, o: SurfOpts = {}) {
  return surface(key, 512, 512, 0.32, 0.32, (g, hg, rnd) => {
    const c = rgb(base), P = 8;
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 512 / P; j++) for (let i = 0; i < 512 / P; i++) {
      const over = (i + j) % 2 === 0, v = (rnd() - 0.5) * 0.12;
      g.fillStyle = tone(c, v + (over ? 0.07 : -0.09));
      hg!.fillStyle = over ? '#c0c0c0' : '#909090';
      for (const ctx of [g, hg!]) { ctx.beginPath(); if (over) ctx.roundRect(i * P + 0.5, j * P - 1, P - 1, P + 2, 3); else ctx.roundRect(i * P - 1, j * P + 0.5, P + 2, P - 1, 3); ctx.fill(); }
    }
    for (let k = 0; k < 90; k++) { const x = rnd() * 512, y = rnd() * 512, l = 20 + rnd() * 70, hor = rnd() < 0.5; wrap(g, x, y, l, (X, Y) => { g.fillStyle = `rgba(${rnd() < 0.5 ? LIGHT : DARK},0.13)`; g.fillRect(X, Y, hor ? l : 4, hor ? 4 : l); }); }
    for (let k = 0; k < 30; k++) blob(g, rnd() * 512, rnd() * 512, 50 + rnd() * 80, rnd() < 0.5 ? LIGHT : DARK, 0.07);
    grain(g, 64, 7, 9);
  }, o, { rough: 0.92, bumpScale: 0.9 });
}

export function knit(key: string, base: string, o: SurfOpts = {}) {
  return surface(key, 512, 512, 0.2, 0.2, (g, hg, rnd) => {
    const c = rgb(base), cw = 512 / 22, rh = 512 / 28;
    g.fillStyle = tone(c, -0.35); g.fillRect(0, 0, 512, 512);
    hg!.fillStyle = '#303030'; hg!.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 28; j++) for (let i = 0; i < 22; i++) {
      const v = (rnd() - 0.5) * 0.12;
      for (const side of [-1, 1]) {
        const x = (i + 0.5 + side * 0.23) * cw, y = (j + 0.5) * rh;
        wrap(g, x, y, rh * 1.3, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(-side * 0.5); g.fillStyle = tone(c, v + (side < 0 ? 0.05 : -0.04)); g.beginPath(); g.ellipse(0, 0, cw * 0.27, rh * 0.82, 0, 0, 6.29); g.fill(); g.fillStyle = `rgba(${LIGHT},0.18)`; g.beginPath(); g.ellipse(-1.5, -1, cw * 0.09, rh * 0.5, 0, 0, 6.29); g.fill(); g.restore(); });
        wrap(hg!, x, y, rh * 1.3, (X, Y) => { hg!.save(); hg!.translate(X, Y); hg!.rotate(-side * 0.5); hg!.fillStyle = '#909090'; hg!.beginPath(); hg!.ellipse(0, 0, cw * 0.27, rh * 0.82, 0, 0, 6.29); hg!.fill(); hg!.fillStyle = '#d8d8d8'; hg!.beginPath(); hg!.ellipse(0, 0, cw * 0.15, rh * 0.55, 0, 0, 6.29); hg!.fill(); hg!.restore(); });
      }
    }
    for (let k = 0; k < 25; k++) blob(g, rnd() * 512, rnd() * 512, 50 + rnd() * 80, rnd() < 0.5 ? LIGHT : DARK, 0.07);
    grain(g, 256, 6, 13, 2);
  }, o, { rough: 0.95, bumpScale: 1.3 });
}

export function leather(key: string, base: string, o: SurfOpts = {}) {
  return surface(key, 512, 512, 0.3, 0.3, (g, hg, rnd) => {
    const c = rgb(base), N = 44, cell = 512 / N, pts: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) pts.push((i + rnd()) * cell, (j + rnd()) * cell);
    const img = g.createImageData(512, 512), him = hg!.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const ci = Math.floor(x / cell), cj = Math.floor(y / cell); let a = 1e9, b = 1e9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = (ci + di + N) % N, j = (cj + dj + N) % N, k = (j * N + i) * 2;
        let dx = x - pts[k], dy = y - pts[k + 1];
        if (dx > 256) dx -= 512; else if (dx < -256) dx += 512; if (dy > 256) dy -= 512; else if (dy < -256) dy += 512;
        const d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const e = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / (cell * 0.45)), p = (y * 512 + x) * 4;
      for (let k = 0; k < 3; k++) img.data[p + k] = c[k] * (0.78 + 0.24 * e); img.data[p + 3] = 255;
      him.data[p] = him.data[p + 1] = him.data[p + 2] = 60 + 160 * e; him.data[p + 3] = 255;
    }
    g.putImageData(img, 0, 0); hg!.putImageData(him, 0, 0);
    for (let k = 0; k < 40; k++) blob(g, rnd() * 512, rnd() * 512, 40 + rnd() * 90, rnd() < 0.5 ? LIGHT : DARK, 0.1);
  }, o, { rough: 0.48, bumpScale: 0.9 });
}

export function paintedMetal(key: string, base: string, o: SurfOpts = {}) {
  return surface(key, 512, 512, 0.6, 0.6, (g, _h, rnd) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 40; k++) blob(g, rnd() * 512, rnd() * 512, 40 + rnd() * 90, rnd() < 0.5 ? LIGHT : DARK, 0.05);
    for (let k = 0; k < 50; k++) { const x = rnd() * 512, y = rnd() * 512, l = 6 + rnd() * 30, a = rnd() * 6.3; g.strokeStyle = `rgba(${LIGHT},${0.08 + rnd() * 0.15})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    grain(g, 256, 4, 17, 2);
  }, o, { rough: 0.35, metal: 0.3 }, false);
}

let envTex: THREE.CanvasTexture | null = null;
/** a little painted room for metals to reflect (equirectangular) */
function roomEnv() {
  if (envTex) return envTex;
  envTex = canvasTex('env:room', 256, 128, g => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#d9c6ff'); gr.addColorStop(0.4, '#6a4a86'); gr.addColorStop(0.55, '#c98552'); gr.addColorStop(1, '#2a1434');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff3d6'; g.fillRect(34, 24, 34, 30); g.fillStyle = '#ffd08a'; g.fillRect(150, 36, 16, 34); g.fillStyle = '#a8d8ff'; g.fillRect(208, 30, 26, 24);
  });
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.wrapT = THREE.ClampToEdgeWrapping;
  return envTex;
}
export function chrome(key: string, o: SurfOpts = {}) {
  const had = matCache.has(key);
  const { rot, scale, ...rest } = o;
  const m = mat(key, { color: '#e8e4f0', rough: 0.2, metal: 1, ...rest });
  if (!had) { m.envMap = roomEnv(); m.envMapIntensity = 1.1; }
  return m;
}
export function plastic(key: string, base: string, rough = 0.35, o: SurfOpts = {}) {
  const { rot, scale, ...rest } = o;
  return mat(key, { color: base, rough, ...rest });
}
export function snowMat(key: string) {
  return surface(key, 512, 512, 1.6, 1.6, (g, hg, rnd) => {
    g.fillStyle = '#e6ecfb'; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 110; k++) { const x = rnd() * 512, y = rnd() * 512, r = 18 + rnd() * 60, up = rnd() < 0.55; blob(g, x, y, r, up ? '255,252,246' : '160,160,235', 0.22); blob(hg!, x, y, r, up ? '255,255,255' : '0,0,0', 0.25); }
    grain(g, 256, 7, 19, 2); grain(hg!, 128, 16, 21, 2);
    for (let k = 0; k < 500; k++) { g.fillStyle = '#ffffff'; g.fillRect(rnd() * 510, rnd() * 510, 1.6, 1.6); }
  }, {}, { rough: 0.8, bumpScale: 1.1, emissive: '#3a3c78', emi: 0.16 });
}

/** unlit glowing surface for bulbs and lit windows; strength above 1 blooms (change .emissiveIntensity to dim) */
export function glow(key: string, color: string, strength = 2) {
  return mat(key, { color: '#000000', emissive: color, emi: strength, rough: 1 });
}
const spriteCache = new Map<string, THREE.SpriteMaterial>();
/** a radial soft sprite */
export function soft(key: string, color: string, opacity: number, additive = false): THREE.SpriteMaterial {
  let m = spriteCache.get(key);
  if (m) return m;
  const map = canvasTex('soft:dot', 128, 128, g => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 8; i++) { const u = i / 8; gr.addColorStop(u, `rgba(255,255,255,${Math.pow(1 - u * u, 2)})`); }
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  m = new THREE.SpriteMaterial({ map, color: new THREE.Color(color), opacity, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  m.name = key;
  spriteCache.set(key, m);
  return m;
}
