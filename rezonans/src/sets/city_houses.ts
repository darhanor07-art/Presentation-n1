// THE HOUSE FRONTS. REAL SIZES (m): ground floor 3.5, upper floors 2.85, window 1.15 x 1.75 (frame 0.09, sill 0.2 deep), balcony 0.7 deep with a 0.95 rail,
// shop fronts 2.7 high with awnings, cornice 0.35, houses 4..8 m wide and 12..18 m high. PARTS per front: wall block, plinth, floor bands, cornice and dentils,
// roof (tiled gable, mansard or flat with parapet), chimneys, tank, antennas, drainpipes, windows (surround, frame, bars, sill, lintel or arch, shutters,
// flower boxes), balconies with iron rails and plants, bay windows, shops, door, clock, cinema marquee without words, carved wooden balconies.
import * as THREE from 'three';
import { box, cyl, hash, tube, uvBox } from '../lib/geo';
import { mat, plaster, tiles, planks } from '../lib/tex';
import type { V3 } from '../types';
import { Bin, M4, V, waved } from './city_kit';
import type { Win } from './city_windows';

export const M = {
  get wall() { return waved(plaster('city_wall', '#ffffff', { vc: true })); },
  get brick() { return waved(mat('city_brick', { vc: true, map: brickTex(), rough: 0.85 })); },
  get trim() { return waved(mat('city_trim', { vc: true, rough: 0.7 })); },
  get roof() { return waved(tiles('city_roof', '#ffffff', '#6a6080', 0.22, { vc: true, rough: 0.6 }), 0.8); },
  get iron() { return waved(mat('city_iron', { vc: true, rough: 0.5, metal: 0.3 })); },
  get wood() { return waved(planks('city_wood', '#d8c8c0', 0.14, { vc: true })); },
  get leaf() { return waved(mat('city_green', { vc: true, rough: 0.8 })); },
  get glow() {
    const m = mat('city_shopglow', { vc: true, rough: 0.5, emissive: '#ffffff', emi: 0 });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
    m.customProgramCacheKey = () => 'cityGlow';
    return m;
  },
};
function brickTex() {
  const t = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!;
    g.fillStyle = '#b8a8a8'; g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) { const v = 205 + Math.floor(hash(r * 9 + ((i + 8) % 8), 2) * 50); g.fillStyle = `rgb(${v},${v - 6},${v - 8})`; g.fillRect(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); }
    return c;
  })());
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.5, 0.5); t.anisotropy = 4;
  return t;
}

export interface Front {
  /** centre of the foot of the wall, and the way it looks */
  c: V3; ry: number; w: number; floors: number;
  col: string; trim: string; frame?: string; roofCol?: string;
  brick?: boolean; cols: number; roof: 'gable' | 'mansard' | 'flat';
  win?: 'plain' | 'arch' | 'shutter' | 'tall'; topArch?: boolean; shutters?: string;
  balc?: (floor: number, col: number) => boolean; balcWood?: boolean; long?: number[];    // floors with a balcony over the whole width
  bay?: number[];                               // columns that stand out as a bay window
  shop?: 'awning' | 'arches' | 'cinema' | 'door' | 'none'; awn?: [string, string];
  clock?: boolean; hero?: [number, number]; depth?: number; tank?: boolean; boxes?: boolean; low?: boolean;
}

export interface Out { bin: Bin; wins: Win[]; chimneys: V3[]; heroWin: { p: V3; ry: number; w: number; h: number } | null; lines: V3[][] }

export function front(o: Out, f: Front, seed: number) {
  const { bin } = o;
  const G = 3.5, F = 2.85, H = G + f.floors * F + 0.45, D = f.depth ?? 4.5, w = f.w;
  const mtx = M4(f.c, f.ry);
  bin.m = mtx;
  const world = (x: number, y: number, z: number): V3 => { const v = V(x, y, z).applyMatrix4(mtx); return [v.x, v.y, v.z]; };
  const wm = f.brick ? M.brick : M.wall, frame = f.frame ?? '#e8ddd0';
  const R = (k: number) => hash(seed * 97 + k, 5);
  const B = (m: THREE.Material, x: number, y: number, z: number, bw: number, bh: number, bd: number, col: string) => bin.add(m, box(bw, bh, bd, x, y, z), col);

  bin.add(wm, box(w - 0.04, H, D, 0, H / 2, -D / 2), f.col);
  B(M.trim, 0, 0.3, 0.05, w, 0.6, 0.14, '#6a5c74');
  B(M.trim, 0, G + 0.02, 0.08, w + 0.02, 0.2, 0.2, f.trim);
  for (let i = 1; i < f.floors; i++) B(M.trim, 0, G + i * F + 0.02, 0.03, w, 0.1, 0.1, f.trim);
  B(M.trim, 0, H - 0.3, 0.12, w + 0.1, 0.14, 0.28, f.trim);
  B(M.trim, 0, H - 0.12, 0.2, w + 0.24, 0.2, 0.46, f.trim);
  for (let x = -w / 2 + 0.15; x < w / 2; x += 0.34) B(M.trim, x, H - 0.45, 0.1, 0.12, 0.14, 0.18, f.trim);
  // a drainpipe at one side
  const px = (R(1) < 0.5 ? -1 : 1) * (w / 2 - 0.14);
  bin.add(M.iron, tube([[px, H - 0.2, 0.3], [px, H - 0.6, 0.12], [px, 0.5, 0.12], [px + 0.1, 0.15, 0.3]], 0.055, 6), '#4c5a80');
  for (let y = 1.5; y < H - 1; y += 2.4) B(M.iron, px, y, 0.1, 0.17, 0.07, 0.12, '#38405c');

  // ---- roof
  const rc = f.roofCol ?? '#8a4a50';
  if (f.roof === 'flat') {
    B(M.trim, 0, H + 0.3, -0.05, w, 0.6, 0.2, f.col); B(M.trim, 0, H + 0.62, -0.05, w + 0.1, 0.08, 0.32, f.trim);
    B(M.roof, 0, H + 0.02, -D / 2, w - 0.1, 0.1, D, '#4a4460');
  } else {
    const rise = f.roof === 'mansard' ? 1.7 : 1.5 + R(2) * 0.6;
    const sh = new THREE.Shape();
    if (f.roof === 'mansard') { sh.moveTo(0.35, 0); sh.lineTo(-0.35, rise * 0.82); sh.lineTo(-D / 2, rise); sh.lineTo(-D + 0.35, rise * 0.82); sh.lineTo(-D - 0.1, 0); }
    else { sh.moveTo(0.4, 0); sh.lineTo(-D / 2, rise); sh.lineTo(-D - 0.4, 0); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: w - 0.05, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2 - 0.02, H, 0);
    bin.add(M.roof, uvBox(g), rc);
    // dormers, dark at night (their panes are windows too)
    if (f.roof === 'mansard') for (const x of [-w * 0.24, w * 0.24]) {
      B(M.trim, x, H + 0.66, -0.02, 0.95, 1.05, 0.5, f.col);
      const t = new THREE.Shape(); t.moveTo(-0.6, 0); t.lineTo(0, 0.42); t.lineTo(0.6, 0);
      const tg = new THREE.ExtrudeGeometry(t, { depth: 0.75, bevelEnabled: false }); tg.translate(x, H + 1.18, -0.45); bin.add(M.roof, uvBox(tg), rc);
      o.wins.push({ p: world(x, H + 0.66, 0.25), ry: f.ry, w: 0.62, h: 0.72, arch: true, wv: 0 });
    }
  }
  // chimneys, antennas, a water tank
  const top = f.roof === 'flat' ? H : H + 0.7;
  for (let k = 0; k < 2; k++) {
    const x = (k ? 1 : -1) * w * (0.12 + R(3 + k) * 0.25), z = -1.2 - R(5 + k) * 1.6, h = 1.4 + R(7 + k) * 0.7;
    B(M.brick, x, top + h / 2, z, 0.55, h, 0.5, '#a86458'); B(M.trim, x, top + h + 0.06, z, 0.68, 0.12, 0.62, '#5a4a60');
    for (const dx of [-0.13, 0.13]) bin.add(M.iron, cyl(0.09, 0.08, 0.3, 8).translate(x + dx, top + h + 0.1, z), '#7a4a44');
    if (k === 0 && R(9) < 0.6) o.chimneys.push(world(x, top + h + 0.45, z));
  }
  const ax = w * (R(10) - 0.5) * 0.7;
  bin.add(M.iron, cyl(0.025, 0.018, 2.2, 5).translate(ax, top, -1.8), '#2c3050');
  for (let i = 0; i < 4; i++) B(M.iron, ax, top + 1.35 + i * 0.22, -1.8, 0.62 - i * 0.09, 0.025, 0.025, '#2c3050');
  if (f.tank) {
    const x = -w * 0.26, z = -2.2, y = H + 0.9;
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.5, 0.5]) bin.add(M.iron, cyl(0.05, 0.05, 1, 5).translate(x + dx, H, z + dz), '#30344c');
    bin.add(M.wood, cyl(0.85, 0.85, 1.4, 16).translate(x, y, z), '#9a6a50');
    for (const dy of [0.2, 1.1]) bin.add(M.iron, new THREE.TorusGeometry(0.87, 0.028, 5, 20).rotateX(Math.PI / 2).translate(x, y + dy, z), '#38405c');
    bin.add(M.roof, cyl(0.98, 0.02, 0.6, 16).translate(x, y + 1.4, z), '#5a6488');
  }

  // ---- windows
  const cw = w / f.cols;
  const winAt = (x: number, yc: number, z: number, ww: number, wh: number, arch: boolean, floor: number, col: number) => {
    const hero = !!f.hero && f.hero[0] === floor && f.hero[1] === col;
    if (hero) { ww = 2.0; wh = 2.5; yc = G + floor * F + 1.55; arch = false; }
    const fz = z + 0.055;
    // surround, frame, glazing bars, sill, lintel
    B(M.trim, x, yc - wh / 2 - 0.06, z + 0.1, ww + 0.3, 0.1, 0.26, f.trim);
    for (const s of [-1, 1]) { B(M.trim, x + s * (ww / 2 + 0.075), yc - (arch ? wh * 0.14 : 0), z + 0.035, 0.11, arch ? wh * 0.72 : wh, 0.09, f.trim); B(M.wood, x + s * (ww / 2 - 0.025), yc - (arch ? wh * 0.14 : 0), fz, 0.07, arch ? wh * 0.72 : wh, 0.07, frame); }
    B(M.wood, x, yc - wh / 2 + 0.035, fz, ww, 0.07, 0.07, frame);
    if (arch) {
      const rr = ww / 2, ky = wh * 0.32;
      for (const [r, m, col2, zz, tr] of [[rr + 0.075, M.trim, f.trim, z + 0.035, 0.07], [rr - 0.025, M.wood, frame, fz, 0.042]] as [number, THREE.Material, string, number, number][]) {
        const tg = new THREE.TorusGeometry(r, tr, 4, 14, Math.PI); tg.scale(1, (ky + (r - rr)) / r, 1); tg.translate(x, yc + wh / 2 - ky, zz); bin.add(m, tg, col2);
      }
    } else {
      B(M.wood, x, yc + wh / 2 - 0.035, fz, ww, 0.07, 0.07, frame);
      B(M.trim, x, yc + wh / 2 + 0.09, z + 0.07, ww + 0.34, 0.16, 0.16, f.trim);
      if (f.win === 'tall') B(M.trim, x, yc + wh / 2 + 0.22, z + 0.1, ww + 0.46, 0.08, 0.24, f.trim);
    }
    if (!hero) {
      B(M.wood, x, yc - (arch ? wh * 0.1 : 0), z + 0.035, 0.05, arch ? wh * 0.8 : wh, 0.04, frame);
      B(M.wood, x, yc + wh * 0.16, z + 0.035, ww, 0.045, 0.04, frame);
    }
    if (f.shutters && !hero && (floor + col * 3 + seed) % 5 !== 0) for (const s of [-1, 1]) {
      const sx = x + s * (ww / 2 + 0.36);
      B(M.wood, sx, yc, z + 0.07, 0.44, wh, 0.05, f.shutters);
      for (let y = yc - wh / 2 + 0.14; y < yc + wh / 2 - 0.08; y += 0.16) B(M.wood, sx, y, z + 0.105, 0.34, 0.06, 0.03, f.shutters);
    }
    if (f.boxes !== false && !hero && hash(seed * 31 + floor * 7 + col, 2) < 0.24) {
      B(M.wood, x, yc - wh / 2 + 0.08, z + 0.28, ww * 0.85, 0.2, 0.18, '#7a4a3a');
      for (let i = 0; i < 7; i++) bin.add(M.leaf, new THREE.IcosahedronGeometry(0.1 + hash(i, seed) * 0.05, 0).translate(x - ww * 0.36 + i * ww * 0.12, yc - wh / 2 + 0.22 + hash(i, col) * 0.07, z + 0.28), i % 3 === 1 ? '#c8485a' : '#3f7a58');
    }
    const p = world(x, yc, z);
    o.wins.push({ p, ry: f.ry, w: ww - 0.08, h: wh - 0.06, arch, wv: 0, hero });
    if (hero) o.heroWin = { p, ry: f.ry, w: ww, h: wh };
  };

  const rail = (x: number, y: number, bw: number, z: number) => {
    const dep = 0.62;
    if (f.balcWood) {
      B(M.wood, x, y - 0.08, z + dep / 2, bw, 0.14, dep, '#8a5a40');
      for (let px2 = x - bw / 2 + 0.06; px2 <= x + bw / 2; px2 += (bw - 0.12) / Math.max(2, Math.round(bw / 1.4))) {
        B(M.wood, px2, y + 1.15, z + dep - 0.06, 0.09, 2.3, 0.09, '#a8744c');
        B(M.wood, px2, y - 0.34, z + 0.22, 0.08, 0.4, 0.4, '#7a4a34');
      }
      for (let px2 = x - bw / 2 + 0.1; px2 < x + bw / 2; px2 += 0.17) B(M.wood, px2, y + 0.42, z + dep - 0.04, 0.085, 0.8, 0.03, '#b8845a');
      B(M.wood, x, y + 0.86, z + dep - 0.04, bw, 0.08, 0.09, '#c8946a');
      B(M.wood, x, y + 2.28, z + dep - 0.06, bw, 0.14, 0.1, '#a8744c');
      for (let px2 = x - bw / 2 + 0.1; px2 < x + bw / 2; px2 += 0.2) bin.add(M.wood, cyl(0.075, 0.0, 0.16, 4).translate(px2, y + 2.05, z + dep - 0.05), '#c8946a');
    } else {
      B(M.trim, x, y - 0.08, z + dep / 2, bw, 0.14, dep, f.trim);
      for (const s of [-0.38, 0.38]) { const g = new THREE.TorusGeometry(0.34, 0.045, 4, 8, Math.PI / 2); g.rotateY(-Math.PI / 2); g.rotateZ(0); g.rotateX(Math.PI); g.translate(x + s * bw, y - 0.14, z + 0.04); bin.add(M.trim, g, f.trim); }
      const iron = '#262a48';
      B(M.iron, x, y + 0.9, z + dep - 0.04, bw, 0.055, 0.055, iron); B(M.iron, x, y + 0.14, z + dep - 0.04, bw, 0.03, 0.03, iron);
      for (let px2 = x - bw / 2 + 0.04; px2 <= x + bw / 2; px2 += 0.155) B(M.iron, px2, y + 0.45, z + dep - 0.04, 0.022, 0.9, 0.022, iron);
      for (let px2 = x - bw / 2 + 0.3; px2 < x + bw / 2 - 0.2; px2 += 0.62) bin.add(M.iron, new THREE.TorusGeometry(0.14, 0.012, 3, 10).translate(px2, y + 0.55, z + dep - 0.035), iron);
      for (const s of [-1, 1]) { B(M.iron, x + s * (bw / 2 - 0.02), y + 0.9, z + dep / 2, 0.04, 0.05, dep, iron); B(M.iron, x + s * (bw / 2 - 0.02), y + 0.45, z + dep * 0.5, 0.022, 0.9, 0.022, iron); }
    }
    // pots
    for (let i = 0; i < 2; i++) if (hash(Math.floor(x * 13 + y * 7) + i, 3) < 0.6) {
      const qx = x + (i ? 1 : -1) * bw * 0.34;
      bin.add(M.trim, cyl(0.1, 0.14, 0.24, 8).translate(qx, y, z + 0.4), '#b0624a');
      for (let k = 0; k < 6; k++) bin.add(M.leaf, new THREE.IcosahedronGeometry(0.11, 0).translate(qx + (hash(k, i) - 0.5) * 0.24, y + 0.34 + hash(k, 9) * 0.22, z + 0.4 + (hash(k, 4) - 0.5) * 0.18), k % 4 === 0 ? '#e0a03a' : '#3a6e50');
    }
  };

  for (let fl = 0; fl < f.floors; fl++) {
    const y0 = G + fl * F, arch = f.win === 'arch' || (!!f.topArch && fl === f.floors - 1);
    for (let c = 0; c < f.cols; c++) {
      const x = -w / 2 + cw * (c + 0.5), balc = !!f.balc?.(fl, c), bay = !!f.bay?.includes(c);
      const heroNear = !!f.hero && f.hero[0] === fl && Math.abs(f.hero[1] - c) === 1;
      let ww = Math.min(f.win === 'tall' ? 1.05 : 1.18, cw - (f.shutters ? 0.95 : 0.55)); if (heroNear) ww *= 0.8;
      const wh = balc || f.win === 'tall' ? 2.05 : 1.75, yc = y0 + (balc || f.win === 'tall' ? 1.2 : 1.45);
      const nudge = heroNear ? (c - f.hero![1]) * 0.22 : 0;
      let z = 0;
      if (bay && fl < f.floors - 1) {
        z = 0.5;
        B(wm, x, y0 + F / 2, 0.25, cw - 0.16, F - 0.04, 0.5, f.col);
        B(M.trim, x, y0 + 0.04, 0.28, cw - 0.04, 0.14, 0.62, f.trim); B(M.trim, x, y0 + F - 0.03, 0.28, cw - 0.04, 0.12, 0.62, f.trim);
        for (const s of [-1, 1]) B(M.trim, x + s * (cw / 2 - 0.12), y0 + F / 2, 0.5, 0.12, F, 0.08, f.trim);
        if (fl === 0) bin.add(M.trim, cyl(0.1, (cw - 0.2) / 2, 0.7, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45).translate(x, y0 - 0.66, 0.1), f.trim);
      }
      winAt(x + nudge, yc, z, ww, wh, arch && !balc, fl, c);
      if (balc && !f.long?.includes(fl)) rail(x + nudge, y0 + 0.14, f.hero && f.hero[0] === fl && f.hero[1] === c ? 2.5 : Math.min(cw - 0.14, 1.85), z);
    }
    if (f.long?.includes(fl)) rail(0, y0 + 0.14, w - 0.3, 0);
    if (f.hero && f.hero[0] === fl) { const x = -w / 2 + cw * (f.hero[1] + 0.5); rail(x, y0 + 0.3, 2.3, 0); }
  }

  // ---- the ground floor
  const shop = f.shop ?? 'door';
  const glowQ = (x: number, y: number, z: number, qw: number, qh: number, col: string) => bin.add(M.glow, box(qw, qh, 0.02, x, y, z), col);
  const door = (x: number) => {
    B(M.wood, x, 1.3, 0.05, 1.15, 2.5, 0.1, '#6a3a3c');
    for (const s of [-0.27, 0.27]) { B(M.wood, x + s, 0.75, 0.11, 0.4, 0.9, 0.05, '#80484a'); B(M.wood, x + s, 1.85, 0.11, 0.4, 0.9, 0.05, '#80484a'); }
    B(M.iron, x + 0.1, 1.3, 0.16, 0.08, 0.08, 0.08, '#e8b860');
    for (const s of [-1, 1]) B(M.trim, x + s * 0.68, 1.35, 0.1, 0.18, 2.7, 0.2, f.trim);
    B(M.trim, x, 2.72, 0.14, 1.7, 0.2, 0.32, f.trim);
    B(M.trim, x, 0.06, 0.35, 1.6, 0.12, 0.6, '#77708c');
    glowQ(x, 2.98, 0.02, 0.8, 0.26, '#55402a');
  };
  if (shop === 'door') {
    door(w * 0.1);
    for (const x of [-w * 0.3, w * 0.36]) {
      glowQ(x, 1.75, 0.012, 1.0, 1.35, '#1a2250');
      for (const s of [-1, 0, 1]) B(M.wood, x + s * 0.52, 1.75, 0.05, 0.06, 1.42, 0.06, frame);
      for (const s of [-0.7, 0.1, 0.7]) B(M.wood, x, 1.75 + s, 0.05, 1.1, 0.06, 0.06, frame);
      B(M.trim, x, 1.0, 0.1, 1.3, 0.1, 0.26, f.trim);
      for (let i = -3; i <= 3; i++) B(M.iron, x + i * 0.16, 1.55, 0.13, 0.022, 1.0, 0.022, '#262a48');
    }
  } else if (shop === 'arches') {
    const n = Math.max(2, Math.floor(w / 2.3)), sw = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + sw * (i + 0.5), r = sw * 0.36;
      glowQ(x, 1.15, 0.012, 2 * r, 2.1, i % 2 ? '#221c44' : '#2a2248');
      bin.add(M.glow, new THREE.CircleGeometry(r, 16, 0, Math.PI).translate(x, 2.2, 0.022), '#2a2248');
      bin.add(M.trim, new THREE.TorusGeometry(r + 0.09, 0.11, 5, 18, Math.PI).translate(x, 2.2, 0.06), f.trim);
      for (const s of [-1, 1]) { B(M.trim, x + s * (r + 0.09), 1.1, 0.07, 0.2, 2.2, 0.14, f.trim); B(M.trim, x + s * (r + 0.09), 2.2, 0.1, 0.3, 0.14, 0.2, f.trim); }
      B(M.wood, x, 1.4, 0.05, 0.07, 2.8, 0.05, '#5a3a48'); B(M.wood, x, 2.18, 0.05, 2 * r, 0.07, 0.05, '#5a3a48');
    }
  } else if (shop === 'awning' || shop === 'cinema') {
    const sw = shop === 'cinema' ? w - 0.9 : w * 0.62, x = shop === 'cinema' ? 0 : -w * 0.14;
    if (shop === 'awning') door(w * 0.34);
    glowQ(x, 1.5, 0.012, sw, 2.2, '#3a2c50');
    // things in the shop window: shelves, jars, loaves
    for (const y of [0.95, 1.6]) { B(M.wood, x, y, 0.06, sw - 0.2, 0.05, 0.09, '#8a5a40'); for (let i = 0; i < Math.floor(sw / 0.3); i++) bin.add(M.trim, hash(i, seed + y * 3) < 0.5 ? cyl(0.09, 0.07, 0.22, 7).translate(x - sw / 2 + 0.25 + i * 0.29, y + 0.02, 0.09) : new THREE.IcosahedronGeometry(0.11, 0).scale(1.2, 0.8, 0.7).translate(x - sw / 2 + 0.25 + i * 0.29, y + 0.12, 0.09), ['#d89a50', '#c86850', '#70a090', '#e8d8a8'][i % 4]); }
    for (let px2 = x - sw / 2; px2 <= x + sw / 2 + 0.01; px2 += sw / 3) B(M.wood, px2, 1.5, 0.08, 0.1, 2.25, 0.1, frame);
    B(M.wood, x, 2.62, 0.08, sw + 0.1, 0.12, 0.12, frame); B(M.wood, x, 0.36, 0.08, sw + 0.1, 0.16, 0.14, frame); B(M.wood, x, 2.05, 0.08, sw, 0.06, 0.08, frame);
    if (shop === 'awning') {
      const [a, b] = f.awn ?? ['#c8453c', '#f1e2c8'], n = Math.max(6, Math.round(sw / 0.34)), s = (sw + 0.3) / n;
      for (let i = 0; i < n; i++) {
        const sx = x - (sw + 0.3) / 2 + s * (i + 0.5);
        bin.add(M.trim, box(s, 0.05, 1.05).rotateX(0.42).translate(sx, 2.95, 0.5), i % 2 ? a : b);
        bin.add(M.trim, new THREE.CircleGeometry(s / 2, 8, Math.PI, Math.PI).translate(sx, 2.73, 0.99), i % 2 ? a : b);
      }
    } else {
      // the cinema: a marquee with bulbs, a tall blade with a painted star and a reel: no words
      B(M.trim, 0, 3.15, 0.55, w - 0.3, 0.7, 1.0, '#8a2e48'); B(M.trim, 0, 2.78, 0.58, w - 0.2, 0.1, 1.1, '#e8c070'); B(M.trim, 0, 3.52, 0.58, w - 0.2, 0.1, 1.1, '#e8c070');
      for (let px2 = -w / 2 + 0.3; px2 < w / 2 - 0.2; px2 += 0.27) for (const y of [2.88, 3.42]) bin.add(M.glow, new THREE.IcosahedronGeometry(0.055, 0).translate(px2, y, 1.08), '#ffd870');
      for (let i = -2; i <= 2; i++) { const st = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + Math.PI / 2, r = k % 2 ? 0.08 : 0.19; k ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); } bin.add(M.glow, new THREE.ShapeGeometry(st).translate(i * 0.75, 3.15, 1.065), '#ffcf60'); }
      B(M.trim, w / 2 - 0.25, 6.4, 0.55, 0.22, 4.4, 0.8, '#2e3a72');
      for (let y = 4.5; y < 8.5; y += 0.34) for (const z of [0.2, 0.92]) bin.add(M.glow, new THREE.IcosahedronGeometry(0.055, 0).translate(w / 2 - 0.37, y, z), '#ffd870');
      for (const s of [-0.14, 0.14]) { bin.add(M.glow, new THREE.TorusGeometry(0.3, 0.035, 4, 18).translate(w / 2 - 0.25 + s, 8.9, 0.97), '#70d0e0'); }
    }
  }
  if (f.clock) {
    const y = H + 0.1;
    B(wm, 0, y + 0.8, -0.25, 2.3, 1.7, 0.6, f.col); B(M.trim, 0, y + 1.72, -0.2, 2.6, 0.18, 0.8, f.trim);
    bin.add(M.roof, cyl(1.5, 0.02, 1.3, 4).rotateY(Math.PI / 4).scale(1, 1, 0.42).translate(0, y + 1.8, -0.25), rc);
    bin.add(M.iron, cyl(0.02, 0.02, 0.8, 5).translate(0, y + 3.0, -0.25), '#e8b860');
    bin.add(M.glow, new THREE.CircleGeometry(0.66, 32).translate(0, y + 0.82, 0.07), '#8a84a8');
    bin.add(M.trim, new THREE.TorusGeometry(0.7, 0.08, 6, 32).translate(0, y + 0.82, 0.08), '#e8c070');
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bin.add(M.iron, box(0.035, i % 3 ? 0.08 : 0.15, 0.02).translate(0, 0.53, 0).rotateZ(a).translate(0, y + 0.82, 0.09), '#1b1222'); }
    for (const [a, l, t] of [[0.95, 0.36, 0.06], [-1.25, 0.52, 0.04]]) bin.add(M.iron, box(t, l, 0.02).translate(0, l / 2 - 0.05, 0).rotateZ(a).translate(0, y + 0.82, 0.11), '#1b1222');
  }
  bin.m = null;
}
