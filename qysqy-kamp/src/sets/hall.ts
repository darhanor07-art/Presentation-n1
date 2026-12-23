// The entrance hall of the cottage (s03, s11).
// REAL SIZES (m): back wall z = -2.5, side walls x = -3.3 and 3.0, ceiling 2.7 with beams 0.14 x 0.16; door leaf 1.0 x 2.15 x 0.06 at x = -0.9, hinge left,
// opens inward; narrow window 0.3 x 1.55; wainscot 1.1; hook rail 1.78, hat shelf 1.96; rack 0.95 x 0.32, three shelves; bench 0.8 x 0.38 x 0.46;
// stairs 0.82 wide, rise 0.2, run 0.26; radiator 0.75 x 0.6; boot 0.29 long.
// PARTS: tiles by the door and polished planks; wainscot, rails, plaster, beams; door (stiles, rails, panels, glass, wreath, lever), window; porch with
// snow, rails, lantern, spruces, mountains, sky; coats with sleeves, hoods, zips; scarves, hats; shoes and boots in pairs; bench, cushions, blanket, bag
// of skates; stairs, balusters, handrail; radiator with socks and mittens; notice board; pictures; skis, poles; plants; umbrella stand; runner, mat,
// melting snow; pendant and wall lamp; snow blown in by `gust`.
import * as THREE from 'three';
import { at, box, cyl, hash, lathe, rbox, smooth, tube } from '../lib/geo';
import { canvasTex, fabric, mat, planks, soft, tiles, wood } from '../lib/tex';
import type { SetBuilder, SetLight, V3 } from '../types';
import { Bin, V, count, grid, paint, paintMat, put, puffs, selfLit, snowLoft, snowVC, vnoise, type G } from './exterior_kit';

const DX0 = -1.4, DX1 = -0.4, DH = 2.15;              // the doorway
const WX0 = -0.27, WX1 = 0.03, WY0 = 0.5, WY1 = 2.05;   // the narrow window
const BZ = -2.5;

/** the Kazakh horn motif: two curls from one stem, painted around (0,0), size s */
function horns(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; g.lineWidth = s * 0.16;
  for (const m of [-1, 1]) {
    g.beginPath(); g.moveTo(0, s * 0.55); g.lineTo(0, 0);
    g.bezierCurveTo(m * s * 0.05, -s * 0.55, m * s * 0.75, -s * 0.55, m * s * 0.7, -s * 0.05);
    g.bezierCurveTo(m * s * 0.65, s * 0.3, m * s * 0.22, s * 0.22, m * s * 0.3, -s * 0.06); g.stroke();
  }
  g.restore();
}
const rugTex = (key: string, w: number, h: number, field: string, edge: string, motif: string) => canvasTex(key, w, h, (g, rnd) => {
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
  g.fillStyle = motif; g.fillRect(14, 14, w - 28, h - 28);
  g.fillStyle = edge; g.fillRect(24, 24, w - 48, h - 48);
  g.fillStyle = field; g.fillRect(64, 64, w - 128, h - 128);
  g.strokeStyle = motif;
  for (let x = 72; x < w - 50; x += 56) { horns(g, x, 46, 24); horns(g, x, h - 46, 24, Math.PI); }
  for (let y = 80; y < h - 60; y += 56) { horns(g, 46, y, 24, -Math.PI / 2); horns(g, w - 46, y, 24, Math.PI / 2); }
  for (let y = 130; y < h - 100; y += 150) for (let k = 0; k < 4; k++) horns(g, w / 2 + Math.sin(k * Math.PI / 2) * 30, y - Math.cos(k * Math.PI / 2) * 30, 44, k * Math.PI / 2);
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,230,200,0.10)' : 'rgba(40,0,30,0.14)'; g.fillRect(rnd() * w, rnd() * h, 2, 3); }
});

const build: SetBuilder = () => {
  const root = new THREE.Group(), bin = new Bin();
  const P = paintMat(), S = snowVC();
  const timber = wood('hall_wood', '#b8743c', { vc: true, rough: 0.5, emissive: '#140806' });
  const cloth = fabric('hall_cloth', '#e8e4ee', { vc: true, emissive: '#100a1c' });
  const gloss = mat('hall_gloss', { vc: true, rough: 0.34, emissive: '#0c0814' });
  const plasterM = mat('hall_plaster', { vc: true, rough: 0.92, emissive: '#1a1020', map: canvasTex('hall_stucco', 512, 512, (g, rnd) => {
    g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = rnd() < 0.5 ? 255 : 150; g.fillStyle = `rgba(${v},${v},${v},0.12)`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 2 + rnd() * 9, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
  }) });
  const floorM = planks('hall_floor', '#b56c34', 0.17, { rot: Math.PI / 2, rough: 0.34 });
  const tileM = tiles('hall_tile', '#8c7698', '#3c2c4c', 0.3, { rough: 0.2 });
  const lit = selfLit('hall_lit'); lit.emissiveIntensity = 2.4;
  const dim = selfLit('hall_dim'); dim.emissiveIntensity = 1.0;
  const vary = (hex: string, i: number, k = 0.24) => '#' + new THREE.Color(hex).multiplyScalar(1 - k / 2 + k * hash(i, 177)).getHexString();
  const B = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, col?: string, ry = 0) => bin.add(m, box(w, h, d, x, y, z, ry), col);
  const R = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, col: string, r = 0.02, rz = 0, ry = 0, rx = 0) => bin.add(m, at(rbox(w, h, d, r, 1), x, y, z, rx, ry, rz), col);
  const rod = (a: V3, b: V3, r: number, m: THREE.Material, col: string, seg = 8) => bin.add(m, tube([a, b], r, seg), col);
  const ball = (r: number, x: number, y: number, z: number, m: THREE.Material, col: string, sx = 1, sy = 1, sz = 1) => bin.add(m, new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, sz).translate(x, y, z), col);

  // ------------------------------------------------------------ floor
  const slab = (w: number, d: number, x: number, z: number, m: THREE.Material) => bin.add(m, box(w, 0.1, d, x, -0.05, z));
  slab(6.3, 1.5, -0.15, BZ + 0.75, tileM);
  slab(6.3, 4.8, -0.15, 1.4, floorM);
  R(6.3, 0.012, 0.05, -0.15, 0.002, -1.0, timber, '#e8b080', 0.005);

  // ------------------------------------------------------------ walls
  const HOLES: [number, number, number, number][] = [[DX0, 0, DX1, DH], [WX0, WY0, WX1, WY1]];
  const rects = (x0: number, x1: number, y0: number, y1: number, f: (a: number, b: number, c: number, d: number) => void) => {
    const xs = [x0, x1, ...HOLES.flatMap(h => [h[0], h[2]]).filter(x => x > x0 && x < x1)].sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], m = (a + b) / 2;
      let y = y0;
      for (const h of HOLES) if (m > h[0] && m < h[2]) { if (h[1] > y) f(a, b, y, Math.min(h[1], y1)); y = Math.max(y, h[3]); }
      if (y < y1) f(a, b, y, y1);
    }
  };
  rects(-3.3, 3.0, 0, 2.7, (a, b, c, d) => B(b - a, d - c, 0.14, (a + b) / 2, (c + d) / 2, BZ - 0.07, plasterM, '#f4cc98'));
  // wainscot of upright boards with a rail and a skirting
  for (let i = 0, x = -3.3; x < 2.99; x += 0.15, i++) rects(x, Math.min(3.0, x + 0.142), 0, 1.08, (a, b, c, d) => R(b - a - 0.006, d - c, 0.03, (a + b) / 2, (c + d) / 2, BZ + 0.015, timber, vary('#e8a878', i, 0.4), 0.008));
  rects(-3.3, 3.0, 1.08, 1.15, (a, b) => R(b - a, 0.07, 0.07, (a + b) / 2, 1.11, BZ + 0.035, timber, '#f4bc8a', 0.018));
  rects(-3.3, 3.0, 0, 0.11, (a, b) => R(b - a, 0.11, 0.05, (a + b) / 2, 0.055, BZ + 0.035, timber, '#a86c50', 0.012));
  // side walls
  for (const [x, s] of [[-3.3, 1], [3.0, -1]]) {
    B(0.1, 2.7, 5.9, x - s * 0.05, 1.35, BZ + 2.95, plasterM, '#dca474');
    for (let i = 0; i < 34; i++) R(0.03, 1.08, 0.142, x + s * 0.015, 0.54, BZ + 0.08 + i * 0.15, timber, vary('#e0a070', i + 90, 0.4), 0.008);
    R(0.07, 0.07, 5.1, x + s * 0.035, 1.11, BZ + 2.55, timber, '#f4bc8a', 0.018);
  }
  // ceiling boards and beams
  for (let i = 0; i < 25; i++) B(0.248, 0.06, 5.9, -3.18 + i * 0.252, 2.75, 0.4, timber, vary('#dcae88', i, 0.3));
  for (const z of [-2.38, -1.45, -0.25, 1.0]) R(6.3, 0.17, 0.15, -0.15, 2.635, z, timber, '#96604c', 0.02);
  for (const x of [-3.2, 2.92]) R(0.16, 2.7, 0.12, x, 1.35, BZ + 0.05, timber, '#a86c50', 0.02);
  for (const x of [-3.2, -1.9, 1.7, 2.92]) for (const s of [-1, 1]) if (!(x < -3 && s < 0) && !(x > 2.8 && s > 0)) rod([x, 2.25, BZ + 0.08], [x + s * 0.33, 2.58, BZ + 0.08], 0.035, timber, '#96604c');

  // ------------------------------------------------------------ door frame and window
  for (const x of [DX0 - 0.05, DX1 + 0.05]) R(0.11, DH + 0.1, 0.2, x, (DH + 0.1) / 2, BZ - 0.02, timber, '#f4b480', 0.015);
  R(1.34, 0.13, 0.22, -0.9, DH + 0.07, BZ - 0.02, timber, '#f4b480', 0.02);
  R(1.02, 0.03, 0.22, -0.9, 0.01, BZ - 0.03, gloss, '#8a7080', 0.006);
  for (const x of [WX0 - 0.03, WX1 + 0.03]) R(0.07, WY1 - WY0 + 0.1, 0.19, x, (WY0 + WY1) / 2, BZ - 0.03, timber, '#f4b480', 0.01);
  R(0.45, 0.08, 0.2, -0.12, WY1 + 0.05, BZ - 0.02, timber, '#f4b480', 0.015);
  R(0.47, 0.05, 0.24, -0.12, WY0 - 0.03, BZ, timber, '#f8c090', 0.012);
  R(0.022, WY1 - WY0, 0.03, -0.12, (WY0 + WY1) / 2, BZ - 0.08, timber, '#e8a878', 0.006);
  for (const y of [0.9, 1.3, 1.7]) R(0.3, 0.022, 0.03, -0.12, y, BZ - 0.08, timber, '#e8a878', 0.006);
  bin.add(S, snowLoft([[WX0 + 0.01, WY0 + 0.0, BZ - 0.12], [WX1 - 0.01, WY0 + 0.0, BZ - 0.12]], 0.09, 0.06, 3), '#ffffff');
  bin.add(P, at(lathe([[0, 0], [0.04, 0], [0.055, 0.08], [0.045, 0.08]], 12), -0.12, WY0, BZ + 0.06), '#c0603c');
  for (let i = 0; i < 8; i++) bin.add(P, at(new THREE.ConeGeometry(0.02, 0.13, 4), -0.12 + (hash(i, 2) - 0.5) * 0.05, WY0 + 0.13, BZ + 0.06, (hash(i, 3) - 0.5) * 1.2, 0, (hash(i, 4) - 0.5) * 1.2), '#3f9a5c');

  // glass reflections
  const glassM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x90a8ff, emissiveMap: canvasTex('hall_glass', 128, 512, g => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, 128, 512);
    for (const [y, w, a] of [[120, 60, 0.45], [220, 18, 0.3], [420, 40, 0.25]]) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(0, y + 90); g.lineTo(128, y - 40); g.lineTo(128, y - 40 + w); g.lineTo(0, y + 90 + w); g.fill(); }
  }), emissiveIntensity: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, roughness: 1, side: THREE.DoubleSide });
  glassM.name = 'hall_glassm';
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(WX1 - WX0, WY1 - WY0), glassM); g.position.set((WX0 + WX1) / 2, (WY0 + WY1) / 2, BZ - 0.07); root.add(g); }

  // ------------------------------------------------------------ the door leaf (turns about its left edge)
  const door = new THREE.Group(); door.position.set(DX0, 0, BZ + 0.02); root.add(door);
  const lever = new THREE.Group(); lever.position.set(0.88, 1.02, 0.045); door.add(lever);
  {
    const d = new Bin(), C = '#d8804c';
    const L = (w: number, h: number, th: number, x: number, y: number, z: number, m: THREE.Material, col: string, r = 0.01) => d.add(m, at(rbox(w, h, th, r, 1), x, y, z), col);
    for (const x of [0.07, 0.93]) L(0.13, 2.13, 0.06, x, 1.075, 0, timber, C);
    L(0.74, 0.2, 0.06, 0.5, 0.11, 0, timber, C); L(0.74, 0.14, 0.06, 0.5, 1.2, 0, timber, C); L(0.74, 0.16, 0.06, 0.5, 2.06, 0, timber, C);
    L(0.74, 0.9, 0.035, 0.5, 0.67, 0, timber, '#b4643c');
    for (const x of [0.32, 0.68]) for (const s of [-1, 1]) { L(0.29, 0.82, 0.014, x, 0.67, s * 0.022, timber, '#e89058', 0.006); L(0.2, 0.72, 0.012, x, 0.67, s * 0.031, timber, '#f0a068', 0.005); }
    for (const s of [-1, 1]) {
      L(0.04, 0.72, 0.02, 0.15, 1.63, s * 0.022, timber, '#f4b480'); L(0.04, 0.72, 0.02, 0.85, 1.63, s * 0.022, timber, '#f4b480');
      L(0.74, 0.04, 0.02, 0.5, 1.29, s * 0.022, timber, '#f4b480'); L(0.74, 0.04, 0.02, 0.5, 1.96, s * 0.022, timber, '#f4b480');
    }
    // wreath: fir sprigs, berries and a red bow on the glass
    for (let i = 0; i < 130; i++) {
      const a = i / 130 * Math.PI * 2, r = 0.17 + 0.045 * (hash(i, 8) - 0.5);
      d.add(P, at(new THREE.ConeGeometry(0.016, 0.1, 3), 0.5 + Math.cos(a) * r, 1.66 + Math.sin(a) * r, 0.05 + 0.035 * hash(i, 9), (hash(i, 10) - 0.5) * 0.8, 0, a + (i % 2 ? 0.5 : -0.4)), ['#2f8a5a', '#1f6a4a', '#4aa866'][i % 3]);
    }
    for (let i = 0; i < 11; i++) { const a = i * 2.4; d.add(gloss, new THREE.SphereGeometry(0.018, 8, 6).translate(0.5 + Math.cos(a) * 0.17, 1.66 + Math.sin(a) * 0.17, 0.09), '#e8443c'); }
    for (const s of [-1, 1]) { d.add(cloth, at(rbox(0.11, 0.06, 0.025, 0.012, 1), 0.5 + s * 0.06, 1.485, 0.095, 0, 0, s * 0.4), '#e0443c'); d.add(cloth, at(rbox(0.035, 0.14, 0.012, 0.005, 1), 0.5 + s * 0.035, 1.41, 0.09, 0, 0, s * 0.3), '#c83838'); }
    d.add(gloss, at(cyl(0.035, 0.035, 0.016, 14), 0.88, 1.02, 0.028, Math.PI / 2), '#e8b050');
    d.add(gloss, at(cyl(0.022, 0.022, 0.014, 10), 0.88, 0.9, 0.028, Math.PI / 2), '#e8b050');
    for (const y of [0.3, 1.1, 1.85]) d.add(gloss, at(cyl(0.016, 0.016, 0.12, 8), 0.0, y, 0.035), '#c99044');
    d.flush(door);
    const h = new Bin();
    h.add(gloss, at(cyl(0.016, 0.016, 0.05, 10), 0, 0, 0, Math.PI / 2), '#f4c060');
    h.add(gloss, at(rbox(0.15, 0.028, 0.026, 0.012, 2), -0.065, 0, 0.055), '#f4c060');
    h.flush(lever);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.7), glassM); pane.position.set(0.5, 1.63, 0); door.add(pane);
  }

  // ------------------------------------------------------------ outside: porch, railing, lantern, spruces, hills and the evening
  const ice = mat('hall_ice', { vc: true, rough: 0.15, emissive: '#3a4c88', emi: 0.6 });
  bin.add(S, grid(50, 30, (u, v) => { const x = -5 + 8 * u, z = BZ - 0.14 - 5.2 * v; return V(x, -0.02 + 0.07 * vnoise(x * 2, z * 2, 3) * Math.min(1, v * 6) * (Math.abs(x + 0.9) < 0.45 ? 0.3 : 1), z); }, () => new THREE.Color('#dce2ff')));
  for (let i = 0; i < 14; i++) { const x = -0.9 + (i % 2 ? 0.13 : -0.13) + (hash(i, 12) - 0.5) * 0.08; bin.add(P, at(new THREE.CircleGeometry(1, 10), x, 0.045, BZ - 0.3 - i * 0.2, -Math.PI / 2, 0, 0, [0.06, 0.1, 1]), '#8c88d0'); }
  const PZ = BZ - 1.9;
  for (const x of [-2.5, -1.62, 0.55, 1.4]) { R(0.13, 2.5, 0.13, x, 1.25, PZ, timber, '#b4806c', 0.02); bin.add(S, snowLoft([[x - 0.09, 1.02, PZ + 0.02], [x + 0.09, 1.02, PZ + 0.02]], 0.19, 0.1, 5 + x), '#ffffff'); }
  for (const [a, b] of [[-2.5, -1.62], [0.55, 1.4]] as [number, number][]) {
    for (const y of [0.25, 0.9]) R(b - a, 0.08, 0.07, (a + b) / 2, y, PZ, timber, '#c09078', 0.015);
    for (let x = a + 0.15; x < b - 0.08; x += 0.15) R(0.05, 0.65, 0.035, x, 0.57, PZ, timber, '#c09078', 0.008);
    bin.add(S, snowLoft([[a, 0.945, PZ], [b, 0.945, PZ]], 0.13, 0.11, 9 + a), '#ffffff');
  }
  R(4.3, 0.18, 0.16, -0.55, 2.55, PZ, timber, '#a87060', 0.02);
  for (let i = 0; i < 36; i++) { const x = -2.4 + i * 0.105, l = 0.05 + 0.2 * hash(i, 14) ** 2; bin.add(ice, at(new THREE.ConeGeometry(0.014 + l * 0.04, l, 5, 1, true), x, 2.45 - l / 2, PZ + 0.08, Math.PI), '#cfe0ff'); }
  for (let i = 0; i < 18; i++) { const u = (i + 0.5) / 18, x = -2.4 + u * 3.7; bin.add(lit, new THREE.OctahedronGeometry(0.022, 0).scale(1, 1.4, 1).translate(x, 2.36 - 0.14 * Math.abs(Math.sin(u * Math.PI * 3)), PZ + 0.1), ['#ffd27a', '#ffa648', '#ffe8b0'][i % 3]); }
  // path lantern and small fir outside
  bin.add(P, at(cyl(0.028, 0.025, 0.6, 8), -1.75, 0, BZ - 1.15), '#2a1c40');
  bin.add(lit, box(0.12, 0.17, 0.12, -1.75, 0.69, BZ - 1.15), '#ffbc58');
  bin.add(P, at(cyl(0.14, 0.01, 0.09, 4), -1.75, 0.78, BZ - 1.15, 0, Math.PI / 4), '#2a1c40');
  const fir = (x: number, z: number, h: number, seed: number) => {
    for (let t = 0; t < 8; t++) {
      const u = t / 8, r = h * 0.24 * (1 - u) + 0.07, y = h * (0.08 + 0.86 * u);
      const tier = (rr: number, hh: number, dy: number, col: string) => {
        const g = new THREE.ConeGeometry(rr, hh, 14, 1, true), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const k = i % 2 ? 1.12 : 0.76; p.setXYZ(i, p.getX(i) * k, p.getY(i) - (i % 2 ? 0.05 : 0) * h * 0.2, p.getZ(i) * k); }
        g.computeVertexNormals();
        return g.translate(x, y + dy, z);
      };
      bin.add(dim, tier(r, h * 0.17, 0, ''), ['#16385a', '#1c4462'][(t + seed) % 2]);
      bin.add(dim, tier(r * 0.68, h * 0.11, h * 0.042, ''), '#8c94d8');
    }
  };
  fir(-2.9, BZ - 3.4, 2.3, 1); fir(-1.95, BZ - 4.2, 1.5, 2); fir(-4.2, BZ - 4.3, 3.0, 3); fir(0.6, BZ - 4.0, 2.2, 4); fir(-0.45, BZ - 5.0, 1.3, 5); fir(1.7, BZ - 3.2, 1.8, 6);
  const sky = selfLit('hall_sky', { fog: false, side: THREE.DoubleSide });
  bin.add(sky, grid(4, 24, (u, v) => V(-8 + 14 * u, -1 + 7 * v, BZ - 5.6), (u, v) => {
    const y = -1 + 7 * v, a = new THREE.Color('#9a78c8'), b = new THREE.Color('#4c50a8'), c = new THREE.Color('#1c2660');
    return y < 1.6 ? a.lerp(b, smooth((y - 0.6) / 1)) : b.lerp(c, smooth((y - 1.6) / 2.2));
  }));
  for (const [dz, base, amp, col, cap, seed] of [[5.45, 0.95, 0.9, '#5a549c', '#d8b0d4', 2], [5.3, 0.45, 0.65, '#363872', '#8c88c4', 8]] as [number, number, number, string, string, number][]) {
    const h = (x: number) => base + amp * (vnoise(x * 0.9, seed, seed) + 0.35 * vnoise(x * 3.3, 1, seed) - 0.4);
    bin.add(sky, grid(80, 6, (u, v) => { const x = -8 + 14 * u; return V(x, -1 + (h(x) + 1) * v, BZ - dz); }, (u, v) => {
      const x = -8 + 14 * u, y = -1 + (h(x) + 1) * v;
      return new THREE.Color(h(x) - y < 0.2 + 0.14 * vnoise(x * 8, y * 8, 4) && h(x) > base ? cap : col);
    }));
  }
  for (let i = 0; i < 60; i++) bin.add(sky, new THREE.OctahedronGeometry(0.008 + 0.012 * hash(i, 16) ** 3, 0).translate(-5 + 7 * hash(i, 17), 1.6 + 1.8 * hash(i, 18), BZ - 5.2), '#ffffff');

  // ------------------------------------------------------------ coats, scarves, hats
  R(1.56, 0.13, 0.04, 1.2, 1.78, BZ + 0.05, timber, '#c88458', 0.012);
  R(1.62, 0.035, 0.27, 1.2, 1.955, BZ + 0.135, timber, '#f0b07c', 0.01);
  for (const x of [0.46, 1.2, 1.94]) rod([x, 1.79, BZ + 0.05], [x, 1.94, BZ + 0.22], 0.014, gloss, '#3a2c44');
  for (let i = 0; i < 9; i++) { const x = 0.5 + i * 0.175; bin.add(gloss, tube([[x, 1.77, BZ + 0.07], [x, 1.73, BZ + 0.12], [x, 1.76, BZ + 0.15]], 0.011, 6), '#f0b850'); }
  const shade = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const coat = (x: number, z: number, len: number, wid: number, col: string, col2: string, puffer: boolean, seed: number) => {
    const top = 1.72;
    const prof = (v: number) => {  // v 0 at the collar, 1 at the hem
      const w = wid * (v < 0.2 ? 0.34 + 0.66 * Math.sqrt(v / 0.2) : 1 - 0.14 * Math.sin((v - 0.2) * Math.PI) + 0.08 * smooth((v - 0.75) / 0.25));
      const quilt = puffer ? 0.8 + 0.2 * Math.abs(Math.sin(v * len * 26)) ** 0.5 : 1;
      return { w, d: (0.05 + 0.06 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.8)) * quilt };
    };
    bin.add(cloth, grid(18, 40, (u, v) => {
      const a = u * Math.PI * 2, q = 1 - v, p = prof(q), c = Math.cos(a), s = Math.sin(a);
      const fold = puffer ? 0 : Math.sin(u * 40 + seed) * 0.012 * q;
      return V(x + Math.sign(c) * Math.abs(c) ** 0.6 * p.w / 2, top - q * len, z - Math.sign(s) * Math.abs(s) ** 0.8 * (p.d + fold));
    }), col);
    bin.add(cloth, at(new THREE.CircleGeometry(1, 18), x, top - len + 0.003, z, Math.PI / 2, 0, 0, [prof(1).w / 2, prof(1).d, 1]), shade(col, 0.45));
    for (const s of [-1, 1]) {
      const sx = x + s * wid * 0.46;
      const pts: V3[] = [[x + s * wid * 0.3, top - 0.09, z + 0.01], [sx, top - 0.22, z + 0.06], [sx + s * 0.035, top - 0.46, z + 0.075], [sx + s * 0.015, top - 0.68, z + 0.085]];
      bin.add(cloth, tube(pts, 0.052, 9), shade(col, 0.92));
      bin.add(cloth, at(cyl(0.057, 0.057, 0.06, 12), sx + s * 0.013, top - 0.73, z + 0.085), col2);
    }
    bin.add(cloth, at(new THREE.TorusGeometry(0.075, 0.033, 8, 18), x, top - 0.03, z + 0.035, 1.2), col2);
    ball(0.11, x, top - 0.14, z - 0.01, cloth, shade(col, 0.85), 1.05, 1.1, 0.55);
    const zip: V3[] = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.97].map(v => [x, top - v * len, z + prof(v).d + 0.004]);
    bin.add(gloss, tube(zip, 0.006, 5), shade(col, 0.45));
    R(0.018, 0.04, 0.01, x, top - 0.2, z + prof(0.24).d + 0.012, gloss, '#f0c060', 0.004);
    for (const s of [-1, 1]) R(0.11, 0.024, 0.016, x + s * wid * 0.24, top - len * 0.68, z + prof(0.68).d + 0.003, cloth, col2, 0.006, s * 0.35);
  };
  coat(0.68, BZ + 0.2, 0.84, 0.33, '#d8483c', '#8c2c34', true, 1);
  coat(0.98, BZ + 0.15, 0.95, 0.34, '#2f5aa8', '#1c3468', false, 2);
  coat(1.3, BZ + 0.22, 0.78, 0.35, '#f0a832', '#8a5a2c', true, 3);
  coat(1.6, BZ + 0.15, 0.9, 0.33, '#5a8a58', '#e8dcc4', false, 4);
  coat(1.86, BZ + 0.21, 0.8, 0.31, '#8a4aa0', '#4a2860', true, 5);
  const scarf = (x: number, z: number, l1: number, l2: number, col: string, col2: string) => {
    for (const [dx, l] of [[-0.035, l1], [0.045, l2]]) {
      const n = Math.round(l / 0.07);
      for (let i = 0; i < n; i++) R(0.075, l / n + 0.004, 0.022, x + dx + Math.sin(i * 0.8) * 0.008, 1.7 - (i + 0.5) * l / n, z + Math.sin(i * 1.3) * 0.006, cloth, i % 4 === 2 ? col2 : col, 0.008, Math.sin(i * 0.9) * 0.04);
      for (let k = 0; k < 6; k++) rod([x + dx - 0.03 + k * 0.012, 1.7 - l, z], [x + dx - 0.033 + k * 0.013, 1.64 - l, z], 0.0035, cloth, col, 3);
    }
    bin.add(cloth, at(new THREE.TorusGeometry(0.055, 0.025, 8, 16, Math.PI), x, 1.69, z), col);
  };
  scarf(0.84, BZ + 0.35, 0.62, 0.45, '#f4f0e8', '#d8483c');
  scarf(1.46, BZ + 0.36, 0.5, 0.66, '#1e8c8a', '#f4e0b0');
  scarf(2.02, BZ + 0.25, 0.72, 0.55, '#e0553c', '#ffd27a');
  const beanie = (x: number, y: number, z: number, col: string, col2: string, pom = true) => {
    bin.add(cloth, at(lathe([[0.001, 0.13], [0.05, 0.118], [0.082, 0.08], [0.093, 0.03], [0.094, 0]], 16), x, y, z), col);
    bin.add(cloth, at(new THREE.TorusGeometry(0.09, 0.022, 8, 20), x, y + 0.022, z, Math.PI / 2), col2);
    if (pom) for (let i = 0; i < 1; i++) ball(0.035, x, y + 0.148, z, cloth, col2);
  };
  beanie(0.6, 1.975, BZ + 0.13, '#e0553c', '#fff4e0'); beanie(0.86, 1.975, BZ + 0.15, '#2f5aa8', '#ffd27a'); beanie(1.66, 1.975, BZ + 0.14, '#1e8c8a', '#f4f0e8'); beanie(1.9, 1.975, BZ + 0.12, '#8a4aa0', '#f0a832', false);
  R(0.34, 0.17, 0.22, 1.2, 2.06, BZ + 0.14, timber, '#e8c090', 0.015); R(0.36, 0.035, 0.24, 1.2, 2.155, BZ + 0.14, cloth, '#c8603c', 0.008);
  R(0.1, 0.06, 0.01, 1.2, 2.06, BZ + 0.255, P, '#fff4e0', 0.003);

  // ------------------------------------------------------------ shoes and boots
  const sole = (len: number, w: number, th: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w * 0.38, -len / 2 + 0.03);
    s.quadraticCurveTo(-w * 0.4, -len / 2, 0, -len / 2); s.quadraticCurveTo(w * 0.4, -len / 2, w * 0.38, -len / 2 + 0.03);
    s.quadraticCurveTo(w * 0.34, 0, w * 0.5, len * 0.22); s.quadraticCurveTo(w * 0.55, len / 2, 0, len / 2); s.quadraticCurveTo(-w * 0.55, len / 2, -w * 0.5, len * 0.22);
    s.quadraticCurveTo(-w * 0.34, 0, -w * 0.38, -len / 2 + 0.03);
    const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(Math.PI / 2); g.translate(0, th, 0);
    return g;
  };
  /** one shoe with its toe toward +z; kind 0 boot, 1 sneaker, 2 felt boot with fur */
  const shoe = (x: number, y: number, z: number, ry: number, kind: number, col: string, col2: string, rz = 0) => {
    const T = (g: G) => at(g, x, y, z, 0, ry, rz);
    const L = kind === 1 ? 0.26 : 0.27;
    bin.add(gloss, T(sole(L, 0.104, 0.027)), kind === 1 ? '#f4f0ff' : '#382838');
    const top = kind === 1 ? 0.062 : 0.07;
    bin.add(gloss, T(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.052, top, 0.085).translate(0, 0.027, 0.045)), col);
    bin.add(gloss, T(at(rbox(0.096, top, 0.14, 0.03, 1), 0, 0.027 + top / 2, -0.05)), col);
    if (kind === 1) {
      bin.add(gloss, T(at(new THREE.TorusGeometry(0.034, 0.011, 6, 14), 0, 0.09, -0.065, Math.PI / 2, 0, 0, [1, 1.35, 1])), col2);
      for (let k = 0; k < 3; k++) bin.add(gloss, T(box(0.05, 0.006, 0.008, 0, 0.1 - k * 0.008, -0.018 + k * 0.025)), '#fff4e0');
      for (const s of [-1, 1]) bin.add(gloss, T(box(0.004, 0.016, 0.12, s * 0.05, 0.055, 0.0)), col2);
    } else {
      const h = kind === 0 ? 0.11 : 0.15;
      bin.add(gloss, T(at(cyl(0.047, 0.051, h, 14), 0, 0.06, -0.056)), col);
      bin.add(cloth, T(at(new THREE.TorusGeometry(0.047, kind === 0 ? 0.014 : 0.024, 7, 16), 0, 0.06 + h, -0.056, Math.PI / 2)), col2);
      bin.add(P, T(at(new THREE.CircleGeometry(0.042, 14), 0, 0.058 + h, -0.056, -Math.PI / 2)), '#241428');
      if (kind === 0) for (let k = 0; k < 3; k++) bin.add(gloss, T(box(0.052, 0.008, 0.01, 0, 0.105 + k * 0.022, -0.004 - k * 0.004)), '#f0c060');
    }
  };
  const KINDS: [number, string, string][] = [[0, '#8a5030', '#f4e0c0'], [1, '#d8483c', '#fff4e0'], [2, '#6a6478', '#f4f0e8'], [0, '#2f4a80', '#c8d0f0'], [1, '#2f9a90', '#ffd27a'], [0, '#c88838', '#6a3c24'],
    [1, '#5a5cb0', '#f4f0ff'], [2, '#b0583c', '#e8d8c0'], [1, '#f0a832', '#4a3050'], [0, '#3a3048', '#e0553c'], [2, '#46705a', '#f4e8d0'], [1, '#e8e4f0', '#2f5aa8']];
  let pairs = 0;
  const pair = (x: number, y: number, z: number, k: number, ry = 0, messy = 0) => {
    const [kind, c, c2] = KINDS[k % KINDS.length];
    for (const s of [-1, 1]) {
      const j = hash(k * 3 + s, 21) - 0.5, dx = s * 0.058;
      shoe(x + dx * Math.cos(ry), y, z - dx * Math.sin(ry) + j * 0.03, ry + j * (0.12 + messy), kind, c, c2);
    }
    pairs++;
  };
  // the rack
  for (const x of [0.26, 1.21]) for (const z of [BZ + 0.07, BZ + 0.39]) R(0.035, 0.66, 0.035, x, 0.33, z, timber, '#e8a878', 0.008);
  for (const y of [0.05, 0.3, 0.56]) for (let k = 0; k < 4; k++) R(0.96, 0.018, 0.062, 0.735, y, BZ + 0.1 + k * 0.088, timber, vary('#f0b888', k + y * 10), 0.006);
  [0.06, 0.31, 0.57].forEach((y, row) => { for (let i = 0; i < 4; i++) { const k = row * 4 + i; const kk = row === 2 && KINDS[k % 12][0] !== 1 ? k : row < 2 && KINDS[k % 12][0] === 2 ? k + 1 : k; pair(0.38 + i * 0.238, y, BZ + 0.23, kk, (hash(k, 22) - 0.5) * 0.5 + 0.35); } });
  // under the bench, beside the door and on a tray by the mat
  pair(1.36, 0.0, -1.95, 4, 0.2, 0.3); pair(1.63, 0.0, -1.9, 9, -0.3, 0.2); pair(1.93, 0.0, -2.2, 2, 0.5);
  R(0.86, 0.02, 0.4, -2.04, 0.01, -1.72, gloss, '#3a3454', 0.008);
  pair(-2.24, 0.02, -1.74, 5, 0.3); pair(-1.88, 0.02, -1.68, 11, -0.2, 0.4);
  pair(0.0, 0.0, -2.22, 7, -0.15, 0.2); pair(1.42, 0.0, -2.3, 8, 0.1); pair(1.72, 0.0, -2.3, 3, -0.2);

  // ------------------------------------------------------------ bench
  for (let k = 0; k < 4; k++) R(0.86, 0.035, 0.088, 1.56, 0.44, -2.04 + k * 0.096, timber, vary('#f4bc88', k + 3), 0.01);
  for (const x of [1.17, 1.95]) for (const z of [-2.04, -1.76]) R(0.05, 0.43, 0.05, x, 0.215, z, timber, '#d8985c', 0.012);
  for (const z of [-2.04, -1.76]) R(0.74, 0.04, 0.03, 1.56, 0.34, z, timber, '#d8985c', 0.008);
  R(0.6, 0.07, 0.34, 1.47, 0.49, -1.9, cloth, '#c84a3c', 0.032);
  for (let i = 0; i < 6; i++) R(0.04, 0.008, 0.342, 1.22 + i * 0.1, 0.527, -1.9, cloth, i % 2 ? '#ffd27a' : '#f4f0e8', 0.003);
  R(0.24, 0.05, 0.27, 1.87, 0.485, -1.9, cloth, '#2f8f8a', 0.02); R(0.23, 0.045, 0.26, 1.875, 0.532, -1.9, cloth, '#e8dcc4', 0.02);
  // gloves left on it
  for (let i = 0; i < 2; i++) { const x = 1.34 + i * 0.11; R(0.08, 0.035, 0.13, x, 0.545, -1.88 + i * 0.03, cloth, '#2f5aa8', 0.017, 0, 0.3 - i * 0.5); R(0.035, 0.03, 0.05, x - 0.045, 0.545, -1.86 + i * 0.03, cloth, '#2f5aa8', 0.014, 0, 0.9); }

  // ------------------------------------------------------------ stairs up along the right wall
  const SX = 2.17, rise = 0.2, run = 0.26, z0 = 0.45, N = 11;
  for (let i = 0; i < N; i++) {
    const y = (i + 1) * rise, z = z0 - i * run;
    R(0.84, 0.045, run + 0.04, SX + 0.42, y - 0.022, z - run / 2, timber, vary('#f0b47c', i), 0.012);
    B(0.8, rise - 0.045, 0.025, SX + 0.42, y - rise / 2 - 0.022, z - 0.02, timber, '#b87850');
    R(0.46, 0.012, run, SX + 0.45, y + 0.006, z - run / 2 + 0.012, cloth, '#a83c40', 0.005);
    R(0.46, rise - 0.04, 0.012, SX + 0.45, y - rise / 2 - 0.01, z - 0.002, cloth, '#a83c40', 0.005);
    for (const s of [-1, 1]) R(0.025, 0.014, run, SX + 0.45 + s * 0.19, y + 0.009, z - run / 2 + 0.012, cloth, '#f0b850', 0.004);
    for (const f of [0.28, 0.76]) bin.add(timber, at(lathe([[0.018, 0], [0.018, 0.1], [0.028, 0.18], [0.015, 0.36], [0.022, 0.6], [0.018, 0.66 + f * rise]], 8), SX + 0.05, y, z - run * f), '#f4c898');
    B(0.04, y, run, SX + 0.8, y / 2, z - run / 2, timber, '#8a5844');
  }
  // the closed side below, the stringer and the handrail
  {
    const s = new THREE.Shape();
    s.moveTo(-z0, 0);
    for (let i = 0; i < N; i++) { s.lineTo(-(z0 - i * run), (i + 1) * rise - 0.045); s.lineTo(-(z0 - (i + 1) * run), (i + 1) * rise - 0.045); }
    s.lineTo(-(z0 - N * run), 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(SX, 0, 0);
    bin.add(timber, g, '#c4845c');
    rod([SX - 0.004, 0.06, z0 + 0.05], [SX - 0.004, N * rise - 0.1, z0 - N * run + 0.05], 0.028, timber, '#f4bc88');
    rod([SX + 0.05, rise + 0.9, z0 - 0.02], [SX + 0.05, N * rise + 0.86, z0 - N * run + 0.1], 0.036, timber, '#ffd0a0');
    R(0.11, 1.16, 0.11, SX + 0.04, 0.58, z0 + 0.04, timber, '#e8a870', 0.02); R(0.15, 0.04, 0.15, SX + 0.04, 1.18, z0 + 0.04, timber, '#f8c898', 0.014); ball(0.06, SX + 0.04, 1.25, z0 + 0.04, timber, '#f8c898');
    for (let k = 0; k < 3; k++) R(0.012, 0.3, 0.34, SX - 0.008, 0.28 + k * 0.01, -0.62 - k * 0.55, timber, '#e0a070', 0.004);
  }

  // ------------------------------------------------------------ radiator with drying socks and mittens
  for (let i = 0; i < 11; i++) R(0.052, 0.56, 0.1, -2.84 + i * 0.065, 0.45, BZ + 0.12, gloss, '#eee6f4', 0.024);
  for (const y of [0.22, 0.68]) rod([-2.87, y, BZ + 0.12], [-2.15, y, BZ + 0.12], 0.024, gloss, '#e4dcf0');
  rod([-2.12, 0.0, BZ + 0.1], [-2.12, 0.22, BZ + 0.12], 0.016, gloss, '#c99044');
  for (const [x, c, c2] of [[-2.72, '#d8483c', '#f4f0e8'], [-2.6, '#d8483c', '#f4f0e8'], [-2.34, '#2f8f8a', '#ffd27a']] as [number, string, string][]) {
    R(0.075, 0.24, 0.016, x, 0.63, BZ + 0.18, cloth, c, 0.007); R(0.078, 0.035, 0.02, x, 0.71, BZ + 0.18, cloth, c2, 0.006); R(0.078, 0.022, 0.02, x, 0.67, BZ + 0.18, cloth, c2, 0.006);
    R(0.09, 0.07, 0.022, x + 0.014, 0.49, BZ + 0.18, cloth, c, 0.01); R(0.075, 0.016, 0.11, x, 0.755, BZ + 0.13, cloth, c2, 0.007);
  }
  // ------------------------------------------------------------ notice board and framed mountains
  const flat = (key: string, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0, rz = 0) => {
    const m = mat(key, { map: tex, rough: 0.85, emissive: '#201820' });
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.rotation.set(0, ry, rz); me.receiveShadow = true; me.matrixAutoUpdate = false; me.updateMatrix(); root.add(me);
  };
  const BX = -2.45;
  R(0.9, 0.7, 0.035, BX, 1.63, BZ + 0.03, timber, '#f0b07c', 0.012);
  flat('hall_board', canvasTex('hall_boardt', 512, 384, (g, rnd) => {
    g.fillStyle = '#b98556'; g.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(90,50,30,0.35)' : 'rgba(255,220,170,0.3)'; g.fillRect(rnd() * 512, rnd() * 384, 3, 3); }
    const note = (x: number, y: number, w: number, h: number, a: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(40,10,30,0.25)'; g.fillRect(-w / 2 + 5, -h / 2 + 7, w, h); g.fillStyle = c; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); };
    const pin = (x: number, y: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - 2, y - 3, 2.5, 0, 7); g.fill(); };
    note(256, 132, 420, 210, -0.012, '#fff4e0');
    g.fillStyle = '#1b1222'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 56px "Noto Sans", "DejaVu Sans", sans-serif'; g.fillText('ҚЫСҚЫ КАМП', 256, 80, 390);
    g.strokeStyle = '#1e8c8a'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(70, 200); g.lineTo(140, 130); g.lineTo(178, 170); g.lineTo(230, 115); g.lineTo(318, 200); g.closePath(); g.stroke();
    g.fillStyle = '#e8a33c'; g.beginPath(); g.arc(380, 140, 22, 0, 7); g.fill();
    g.fillStyle = '#8a7c94'; for (let i = 0; i < 3; i++) g.fillRect(350 - i * 8, 176 + i * 15, 90, 6);
    pin(66, 40, '#e0443c'); pin(446, 36, '#2f5aa8');
    note(90, 305, 120, 100, -0.08, '#ffd86a'); note(232, 312, 130, 96, 0.05, '#a8dcf0'); note(388, 300, 140, 112, -0.04, '#f8b0b8');
    g.fillStyle = '#3a2444'; g.font = '700 30px "Noto Sans", "DejaVu Sans", sans-serif'; g.fillText('Кітап', 232, 312); g.fillText('Футбол', 388, 298);
    g.strokeStyle = '#7a4a20'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(52, 286 + i * 15); g.quadraticCurveTo(90, 280 + i * 15, 128 - rnd() * 20, 286 + i * 15); g.stroke(); }
    pin(90, 264, '#2f8f8a'); pin(232, 274, '#e8a33c'); pin(388, 254, '#8a4aa0');
  }), 0.82, 0.615, BX, 1.63, BZ + 0.05);
  const mountains = (n: number) => canvasTex('hall_mount' + n, 256, 192, g => {
    const sky = g.createLinearGradient(0, 0, 0, 192); sky.addColorStop(0, ['#3c56a8', '#e89860', '#5aa8c8'][n]); sky.addColorStop(1, ['#e8a8a0', '#f8d890', '#d8f0e8'][n]); g.fillStyle = sky; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#fff4e0'; g.beginPath(); g.arc(60 + n * 60, 48, 16, 0, 7); g.fill();
    for (const [pts, col] of [[[0, 150, 70, 60, 140, 140, 190, 80, 256, 150], '#5a5ca0'], [[0, 175, 60, 130, 120, 165, 180, 120, 256, 170], '#2f3470']] as [number[], string][]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 192); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i] + n * 9, pts[i + 1]); g.lineTo(256, 192); g.fill();
    }
    g.fillStyle = '#fff4e0'; for (const [x, y] of [[70, 60], [190, 80]]) { g.beginPath(); g.moveTo(x + n * 9, y); g.lineTo(x + 24 + n * 9, y + 30); g.lineTo(x + 8 + n * 9, y + 24); g.lineTo(x + n * 9, y + 34); g.lineTo(x - 22 + n * 9, y + 28); g.fill(); }
    g.fillStyle = '#1c2a4c'; for (let i = 0; i < 14; i++) { const x = i * 20 + 6, h = 22 + (i * 37) % 18; g.beginPath(); g.moveTo(x - 9, 192); g.lineTo(x, 192 - h); g.lineTo(x + 9, 192); g.fill(); }
  });
  const framed = (n: number, x: number, y: number, z: number, w: number, h: number, ry = 0) => {
    const T = (g: G) => at(g, x, y, z, 0, ry);
    bin.add(timber, T(rbox(w + 0.09, h + 0.09, 0.035, 0.012, 1)), '#f8c070');
    bin.add(P, T(at(rbox(w + 0.02, h + 0.02, 0.01, 0.003, 1), 0, 0, 0.018)), '#fff4e0');
    flat('hall_pic' + n, mountains(n), w - 0.05, h - 0.05, x + Math.sin(ry) * 0.026, y, z + Math.cos(ry) * 0.026, ry);
  };
  framed(0, -0.9, 2.38, BZ + 0.03, 0.46, 0.26);
  framed(1, 2.34, 2.05, BZ + 0.03, 0.4, 0.3);
  framed(2, -3.27, 1.75, -1.2, 0.55, 0.42, Math.PI / 2);
  framed(1, -3.27, 1.6, -0.3, 0.36, 0.46, Math.PI / 2);
  // key rack and clock between the board and the door
  R(0.32, 0.08, 0.025, -1.72, 1.45, BZ + 0.02, timber, '#f4bc88', 0.008);
  for (let i = 0; i < 4; i++) { const x = -1.83 + i * 0.075; bin.add(gloss, at(new THREE.TorusGeometry(0.018, 0.004, 6, 12), x, 1.39, BZ + 0.045), '#f0c060'); if (i !== 2) R(0.014, 0.06, 0.006, x, 1.34, BZ + 0.045, gloss, '#c8c0d8', 0.002); R(0.035, 0.035, 0.008, x + 0.008, 1.355, BZ + 0.052, gloss, ['#e0443c', '#1e8c8a', '#e8a33c', '#8a4aa0'][i], 0.006, 0.4); }
  bin.add(gloss, at(cyl(0.17, 0.17, 0.035, 28), -1.75, 2.02, BZ, Math.PI / 2), '#8a5030');
  bin.add(P, at(new THREE.CircleGeometry(0.14, 28), -1.75, 2.02, BZ + 0.037), '#fff4e0');
  for (let i = 0; i < 12; i++) bin.add(P, at(box(0.008, 0.025, 0.002), -1.75 + Math.sin(i * 0.524) * 0.115, 2.02 + Math.cos(i * 0.524) * 0.115, BZ + 0.04, 0, 0, -i * 0.524), '#3a2444');
  R(0.014, 0.09, 0.004, -1.75, 2.055, BZ + 0.043, P, '#2a1830', 0.002); R(0.07, 0.012, 0.004, -1.72, 2.02, BZ + 0.044, P, '#2a1830', 0.002);

  // ------------------------------------------------------------ skis and poles, umbrella stand, plants
  for (const [dx, col] of [[0, '#e0443c'], [0.085, '#e0443c']] as [number, string][]) {
    bin.add(gloss, tube([[-1.92 + dx, 0.02, -2.22], [-1.92 + dx, 0.9, -2.34], [-1.92 + dx, 1.72, -2.445], [-1.92 + dx, 1.82, -2.44], [-1.92 + dx, 1.88, -2.39]], 0.028, 8).scale(1, 1, 1), col);
    for (let k = 0; k < 3; k++) R(0.06, 0.035, 0.012, -1.92 + dx, 0.55 + k * 0.5, -2.27 - k * 0.072, gloss, '#fff4e0', 0.004, 0, 0, -0.14);
    R(0.05, 0.09, 0.05, -1.92 + dx, 0.82, -2.29, gloss, '#3a3048', 0.012, 0, 0, -0.14);
  }
  for (const dx of [-0.11, 0.2]) { rod([-1.92 + dx, 0.0, -2.2], [-1.9 + dx * 0.6, 1.3, -2.43], 0.01, gloss, '#c8c0d8'); bin.add(gloss, at(new THREE.TorusGeometry(0.045, 0.007, 5, 14), -1.92 + dx, 0.08, -2.215, Math.PI / 2), '#3a3048'); rod([-1.903 + dx * 0.62, 1.18, -2.41], [-1.9 + dx * 0.6, 1.3, -2.43], 0.018, gloss, '#3a3048'); }
  const plant = (x: number, z: number, s: number, seed: number) => {
    bin.add(gloss, at(lathe([[0, 0], [0.13, 0], [0.2, 0.3], [0.21, 0.34], [0.17, 0.34], [0.17, 0.3]], 20), x, 0, z, 0, 0, 0, s), '#c86040');
    bin.add(P, at(new THREE.CircleGeometry(0.17 * s, 18), x, 0.3 * s, z, -Math.PI / 2), '#4a2c28');
    for (let i = 0; i < 52; i++) {
      const a = hash(i, seed) * 6.28, up = hash(i, seed + 1), len = (0.24 + 0.16 * hash(i, seed + 2)) * s, r = (0.04 + 0.16 * (1 - up)) * s, y = (0.45 + up * 0.75) * s;
      const tx = x + Math.cos(a) * r, tz = z - Math.sin(a) * r;
      bin.add(P, tube([[x, 0.3 * s, z], [(x + tx) / 2, y * 0.8, (z + tz) / 2], [tx, y, tz]], 0.006 * s, 4), '#3a7a48');
      const g = new THREE.SphereGeometry(1, 8, 6).scale(len / 2, 0.008, len / 4.6).translate(len / 2 - 0.02, 0, 0);
      bin.add(gloss, at(g, tx, y, tz, 0, a, -0.2 - 0.5 * hash(i, seed + 3)), ['#2f8f55', '#46a85a', '#1f7454', '#5cb860'][i % 4]);
    }
  };
  plant(-3.0, -2.1, 1.05, 5); plant(-1.62, 1.0, 0.85, 9);
  bin.add(gloss, at(lathe([[0, 0], [0.12, 0], [0.12, 0.42], [0.135, 0.45], [0.11, 0.45], [0.11, 0.05]], 18), 2.72, 0, 0.75), '#2f5aa8');
  for (const [a, c] of [[0.2, '#e0443c'], [-0.18, '#f0a832']] as [number, string][]) { rod([2.72, 0.05, 0.75], [2.72 + a * 0.6, 0.9, 0.75 - a * 0.3], 0.009, gloss, '#5a5070'); bin.add(cloth, at(cyl(0.006, 0.05, 0.45, 10), 2.72 + a * 0.2, 0.34, 0.75 - a * 0.1, a * 0.3, 0, -a * 0.7), c); }

  // ------------------------------------------------------------ runner, mat, melting snow
  const rugPlane = (key: string, tex: THREE.Texture, w: number, d: number, x: number, y: number, z: number) => {
    const m = mat(key, { map: tex, rough: 0.95, emissive: '#140810' });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); top.position.set(x, y, z); top.receiveShadow = true; top.matrixAutoUpdate = false; top.updateMatrix(); root.add(top);
  };
  rugPlane('hall_runner', rugTex('hall_runnert', 384, 1024, '#a83840', '#4a2450', '#f0c070'), 0.95, 2.7, 0.62, 0.009, 0.55);
  for (let i = 0; i < 24; i++) for (const z of [-0.82, 1.92]) B(0.012, 0.005, 0.07, 0.16 + i * 0.04, 0.004, z, cloth, '#f4e0c0');
  R(1.0, 0.022, 0.6, -0.9, 0.011, -1.7, cloth, '#8a5838', 0.008);
  rugPlane('hall_mat', canvasTex('hall_matt', 384, 232, (g, rnd) => {
    g.fillStyle = '#a87448'; g.fillRect(0, 0, 384, 232);
    for (let i = 0; i < 7000; i++) { g.strokeStyle = rnd() < 0.5 ? 'rgba(70,35,20,0.45)' : 'rgba(255,215,160,0.4)'; g.lineWidth = 1.5; const x = rnd() * 384, y = rnd() * 232; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 6 - 3, y + rnd() * 8 - 4); g.stroke(); }
    g.strokeStyle = '#4a2440'; g.lineWidth = 8; g.strokeRect(14, 14, 356, 204);
    for (const x of [84, 192, 300]) { horns(g, x, 100, 40); horns(g, x, 140, 40, Math.PI); }
  }), 0.94, 0.55, -0.9, 0.0235, -1.7);
  const wet = new THREE.MeshStandardMaterial({ color: '#241838', roughness: 0.05, transparent: true, opacity: 0.34, depthWrite: false });
  wet.name = 'hall_wet';
  const puddle = (x: number, z: number, r: number, seed: number, m: THREE.Material, y = 0.004, col?: string) => {
    const g = new THREE.CircleGeometry(1, 20), p = g.attributes.position;
    for (let i = 1; i < p.count; i++) { const k = 0.6 + 0.7 * hash(i % 20, seed); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
    bin.add(m, at(g, x, y + seed * 0.00001, z, -Math.PI / 2, 0, 0, [r, r * 0.7, 1]), col);
  };
  for (const [x, z, r] of [[-1.3, -2.25, 0.16], [-0.5, -2.2, 0.13], [-1.45, -1.55, 0.1], [-0.3, -1.6, 0.12], [-0.75, -1.3, 0.09], [-1.02, -1.18, 0.07], [-0.55, -1.08, 0.075], [-1.9, -1.45, 0.08]]) puddle(x, z, r, Math.round(r * 997 + x * 31), wet);
  for (let i = 0; i < 70; i++) {
    const x = -1.45 + hash(i, 31) * 1.1, z = -2.38 + hash(i, 32) ** 2 * 1.3, on = x > -1.4 && x < -0.4 && z < -1.4 ? 0.024 : 0.003;
    bin.add(S, new THREE.OctahedronGeometry(0.006 + 0.022 * hash(i, 33) ** 3, 1).scale(1.3, 0.5, 1).translate(x, on + 0.003, z), '#eef0ff');
  }
  bin.shadow(wet, false, true);

  // ------------------------------------------------------------ lamps
  const LX = 0.0, LZ = -1.05, LY = 2.14;
  rod([LX, LY + 0.2, LZ], [LX, 2.72, LZ], 0.008, gloss, '#2a1c38', 5);
  bin.add(gloss, at(cyl(0.07, 0.07, 0.03, 16), LX, 2.53, LZ), '#c88840');
  const shadeG = [[0.26, 0], [0.24, 0.05], [0.15, 0.15], [0.05, 0.19], [0.04, 0.24]] as [number, number][];
  const copper = mat('hall_copper', { color: '#c8743c', rough: 0.3, metal: 0.6, emissive: '#3a1c08', side: THREE.FrontSide });
  bin.add(copper, at(lathe(shadeG, 24), LX, LY, LZ));
  bin.add(lit, at(lathe(shadeG.map(([r, y]) => [r * 0.96, y * 0.96] as [number, number]).reverse(), 24), LX, LY, LZ), '#c88444');
  bin.add(copper, at(new THREE.TorusGeometry(0.26, 0.012, 6, 28), LX, LY, LZ, Math.PI / 2));
  bin.add(lit, new THREE.SphereGeometry(0.066, 14, 10).translate(LX, LY + 0.035, LZ), '#fff0c8');
  const WLX = 0.25, WLY = 1.86;
  bin.add(gloss, at(cyl(0.06, 0.06, 0.025, 16), WLX, WLY - 0.08, BZ + 0.0, Math.PI / 2), '#c88840');
  bin.add(gloss, tube([[WLX, WLY - 0.08, BZ + 0.02], [WLX, WLY - 0.1, BZ + 0.12], [WLX, WLY - 0.04, BZ + 0.14]], 0.011, 6), '#c88840');
  bin.add(dim, at(cyl(0.085, 0.055, 0.15, 16), WLX, WLY - 0.035, BZ + 0.14), '#ffd096');
  for (const y of [-0.035, 0.115]) bin.add(gloss, at(new THREE.TorusGeometry(y < 0 ? 0.056 : 0.085, 0.007, 6, 20), WLX, WLY + y, BZ + 0.14, Math.PI / 2), '#c88840');
  bin.add(gloss, at(cyl(0.02, 0.02, 0.02, 8), WLX, WLY - 0.05, BZ + 0.14), '#c88840');

  for (const m of [lit, dim, sky]) bin.shadow(m, false, false);
  bin.shadow(timber, true, true);
  bin.flush(root);

  // soft halos of the lamps
  const halo = (x: number, y: number, z: number, s: number, o: number, key: string, col = '#ffb060') => { const h = new THREE.Sprite(soft(key, col, o, true)); h.position.set(x, y, z); h.scale.set(s, s, 1); root.add(h); return h; };
  halo(LX, LY - 0.03, LZ + 0.05, 0.75, 0.3, 'hall_h1');
  halo(WLX, WLY + 0.03, BZ + 0.25, 0.55, 0.22, 'hall_h2');
  halo(-1.75, 0.7, BZ - 1.05, 0.7, 0.35, 'hall_h3');

  // ------------------------------------------------------------ what moves
  const outside = puffs('hall_flakes', 160, '#e8ecff', 0.9, 0.9); root.add(outside);
  const gust = puffs('hall_gust', 420, '#f0f2ff', 1.0, 0.92); root.add(gust);
  const mist = puffs('hall_mist', 14, '#aab4ff', 0.5, 0.2); root.add(mist);
  const settle = puffs('hall_settle', 150, '#dfe4ff', 0.55, 0.9);
  settle.geometry.rotateX(0); root.add(settle);
  {
    const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
    for (let i = 0; i < 150; i++) {
      const u = hash(i, 41), x = -0.9 + (hash(i, 42) - 0.5) * (0.8 + u * 1.2), z = -2.4 + u * 1.7, k = 0.015 + 0.05 * hash(i, 43) ** 2;
      settle.setMatrixAt(i, new THREE.Matrix4().compose(V(x, 0.028 + hash(i, 44) * 0.002, z), q, V(k, k, k)));
    }
  }

  const lights: SetLight[] = [
    { id: 'pendant', pos: [LX, LY - 0.02, -0.7], col: '#ffc07a', i: 18, target: [-0.15, 0, -1.3], angle: 1.35, pen: 0.85, shadow: true, rim: 1.8 },
    { id: 'wall', pos: [WLX + 0.06, WLY + 0.05, BZ + 0.7], col: '#ff9c4c', i: 1.5, rim: 1.2 },
    { id: 'door', pos: [-1.0, 1.6, -3.1], col: '#6c8cff', i: 2, rim: 2.2 },
  ];

  const update = (s: Record<string, number>) => {
    const t = s.t ?? 0, o = smooth(s.door ?? 0), gu = Math.max(0, Math.min(1, s.gust ?? 0));
    door.rotation.y = -(s.door ?? 0) * 1.75;
    lever.rotation.z = Math.sin(Math.PI * Math.min(1, (s.door ?? 0) * 3)) * 0.6;
    lights[2].i = 2 + 12 * o;
    for (let i = 0; i < 160; i++) {
      const x = -4 + 5.6 * hash(i, 51) + Math.sin(t * 0.8 + i) * 0.1, z = BZ - 0.45 - 4.6 * hash(i, 52), v = 0.25 + 0.25 * hash(i, 53);
      put(outside, i, x, 3.2 * (1 - ((t * v / 3.2 + hash(i, 54)) % 1)), z, 0.012 + 0.02 * hash(i, 55));
    }
    for (let i = 0; i < 420; i++) {
      // each flake comes in through the doorway, swirls, spreads and sinks
      const u = (t * (0.45 + 0.35 * hash(i, 61)) + hash(i, 62)) % 1, sw = t * 3 + i;
      const x0 = -0.9 + (hash(i, 63) - 0.5) * 0.85, y0 = 0.15 + 1.85 * hash(i, 64);
      const x = x0 + (hash(i, 65) - 0.4) * 2.2 * u + Math.sin(sw + u * 7) * 0.13 * u;
      const y = Math.max(0.03, y0 + Math.cos(sw * 0.8 + u * 9) * 0.16 * u - u * u * (0.5 + hash(i, 66)));
      const z = BZ - 0.3 + u * (1.4 + 2.2 * hash(i, 67));
      const k = hash(i, 68) < gu ? Math.min(1, u * 6) * (1 - smooth((u - 0.75) / 0.25)) : 0;
      put(gust, i, x, y, z, k * (0.018 + 0.05 * hash(i, 69) ** 2));
    }
    for (let i = 0; i < 14; i++) {
      const u = (t * 0.5 + i / 14) % 1;
      put(mist, i, -0.9 + (hash(i, 71) - 0.5) * 0.9 + u * (hash(i, 72) - 0.3), 0.1 + 1.6 * hash(i, 73) * (1 - u * 0.5), BZ - 0.1 + u * 1.3, gu * (0.25 + 0.55 * u) * Math.sin(Math.PI * u));
    }
    outside.instanceMatrix.needsUpdate = gust.instanceMatrix.needsUpdate = mist.instanceMatrix.needsUpdate = true;
    settle.count = Math.round(150 * Math.max(gu, 0));
    settle.visible = settle.count > 0;
  };
  update({ t: 0 });

  const n = count(root);
  console.log(`hall: ${n.tris} triangles, ${n.calls} draw calls, ${pairs} pairs of shoes`);

  return {
    root,
    lights,
    pal: { bg: '#1c2054', hemiTop: '#5A5CE0', hemiBot: '#3A2470', hemi: 1.15, amb: '#7E74FF', ambI: 0.07, level: 1.05, expo: 2.0, bloom: 0.4 },
    mirror: { names: ['hall_floor', 'hall_tile'], y: 0, k: 0.45 },
    marks: { in0: [-0.9, 0, -3.4], mat: [-0.75, 0, -1.15], bench: [1.5, 0, -1.9], door: [-0.9, 0, -2.5] },
    update,
  };
};
export default build;
