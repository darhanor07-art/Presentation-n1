// The winter cottage hostel at dusk (s01, s02).
// REAL SIZES (m): facade in z = 0, x 0..15; stone plinth to 0.6; storeys at 0.45, 3.7, 6.9, 10; ridge 15.5 at x 7.5; eaves 0.8 wide; boards 0.2 high;
// picture windows 3.4 x 2.3; door 1.1 x 2.2 under a porch 3.1 x 2.3 with four steps (rise 0.11, run 0.3); balconies 1.1 deep, rail 1.0; snow 0.3 thick.
// PARTS: ground height field with trodden path and banks; plinth stones; boards, corner and belt beams; small windows with frames, sills, curtains;
// three furnished rooms (exterior_rooms.ts); balconies with rails and brackets; roof slabs, rafters, snow blankets and lips, icicles; chimney and smoke;
// porch with posts, roof, door, lantern, mat, shovel, firewood, sled; string lights; six path lanterns; fences; spruces in three sizes, one branch at the lens;
// three mountain ridges, sky, stars, crescent moon; falling snow.
import * as THREE from 'three';
import { at, box, cyl, hash, lathe, rbox, smooth, tube } from '../lib/geo';
import { canvasTex, glow, mat, soft, wood } from '../lib/tex';
import type { SetBuilder, V3 } from '../types';
import { Bin, V, count, grid, icicles, lightString, paint, paintMat, put, puffs, selfLit, snowLoft, snowVC, vnoise, type G } from './exterior_kit';
import { buildRooms } from './exterior_rooms';

type Hole = [number, number, number, number];   // x0, y0, x1, y1
const BIG: Hole[] = [[2.3, 4.05, 5.7, 6.35], [8.3, 4.05, 11.7, 6.35], [8.3, 0.85, 11.7, 3.15]];
const DOOR: Hole = [3.82, 0.45, 4.98, 2.72];
const PATH: [number, number][] = [[-12, 14.6], [-9, 13], [-5, 10.5], [-1.5, 8], [1.8, 5.8], [3.9, 4.2], [4.4, 3.4]];
const LENS = { p: V(-4, 1.4, 20), l: V(3.6, 5.2, 0), f: 42 };
/** a world point from the s01 lens: screen x, y in -1..1, at distance d along the lens */
const fromLens = (x: number, y: number, d: number) => {
  const f = LENS.l.clone().sub(LENS.p).normalize(), r = f.clone().cross(V(0, 1, 0)).normalize(), u = r.clone().cross(f);
  const t = Math.tan(LENS.f / 2 * Math.PI / 180);
  return LENS.p.clone().addScaledVector(f, d).addScaledVector(r, x * t * 16 / 9 * d).addScaledVector(u, y * t * d);
};

const pathCurve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => V(x, 0, z)), false, 'centripetal');
const pathPts = pathCurve.getSpacedPoints(120);
function pathDist(x: number, z: number) {
  let d = 1e9;
  for (const p of pathPts) { const k = (p.x - x) ** 2 + (p.z - z) ** 2; if (k < d) d = k; }
  return Math.sqrt(d);
}
/** height of the snow */
function ground(x: number, z: number) {
  const d = pathDist(x, z);
  const off = smooth((d - 0.6) / 0.8);
  let h = 0.05 * off + 0.08 * Math.exp(-((d - 1.35) ** 2) * 3) * off;
  h += off * (vnoise(x / 3.1, z / 3.1, 2) * 0.28 + vnoise(x / 1.1, z / 1.1, 5) * 0.12 - 0.13) * smooth((d - 0.6) / 2);
  h += 0.012 * (vnoise(x / 0.22, z / 0.22, 9) - 0.5) * (1 - off) * 2;
  // drifts banked against the house, none on the porch and before the games window
  if (x > -1 && x < 16 && z > 0 && z < 1.6) h += 0.28 * (1 - z / 1.6) * smooth((Math.abs(x - 4.45) - 1.7) / 0.6) * (x > 8 && x < 12 ? 0.3 : 1);
  if (x > 2.7 && x < 6.1 && z < 3.9) h *= smooth((Math.max(Math.abs(x - 4.4) - 1.2, z - 3.3)) / 0.6);
  const far = smooth((Math.hypot(x - 5, z - 4) - 24) / 14);
  h += far * vnoise(x / 9, z / 9, 7) * 2.2;
  return Math.max(-0.01, h);
}

const build: SetBuilder = () => {
  const root = new THREE.Group();
  const bin = new Bin();
  const P = paintMat(), S = snowVC();
  const timber = wood('ext_timber', '#b4672f', { vc: true, rough: 0.62, emissive: '#1c0c10' });
  const trim = mat('ext_trim', { vc: true, rough: 0.6, emissive: '#24203c' });
  const stone = mat('ext_stone', { vc: true, rough: 0.92, bump: canvasTex('ext_rock', 256, 256, (g, rnd) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const v = rnd() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},0.3)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 7, 0, 7); g.fill(); }
  }, { srgb: false }), bumpScale: 2 });
  const ice = mat('ext_ice', { vc: true, rough: 0.12, metal: 0.2, emissive: '#41558f', emi: 0.55, transparent: true, opacity: 0.8 });
  const bulbs = selfLit('ext_bulbs'); bulbs.emissiveIntensity = 3.2;
  const lamps = selfLit('ext_lamps'); lamps.emissiveIntensity = 1.6;
  const vary = (hex: string, i: number, k = 0.28) => '#' + new THREE.Color(hex).multiplyScalar(1 - k / 2 + k * hash(i, 77)).getHexString();
  const B = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, col: string, ry = 0) => bin.add(m, box(w, h, d, x, y, z, ry), col);
  const R = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, col: string, r = 0.02, rz = 0, ry = 0, rx = 0) => bin.add(m, r >= 0.03 || (w > 0.7 && h > 0.08) ? at(rbox(w, h, d, r, 1), x, y, z, rx, ry, rz) : at(box(w, h, d), x, y, z, rx, ry, rz), col);
  const rod = (a: V3, b: V3, r: number, m: THREE.Material, col: string) => bin.add(m, tube([a, b], r, 6), col);

  // ------------------------------------------------------------ walls of boards
  const holes = [...BIG, DOOR];
  let bi = 0;
  const boardsRow = (y0: number, y1: number, xa: number, xb: number) => {
    const cuts = [y0, y1];
    for (const h of holes) for (const y of [h[1], h[3]]) if (y > y0 + 0.005 && y < y1 - 0.005) cuts.push(y);
    cuts.sort((a, b) => a - b);
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], b = cuts[c + 1], mid = (a + b) / 2;
      let spans: [number, number][] = [[xa, xb]];
      for (const h of holes) if (mid > h[1] && mid < h[3]) spans = spans.flatMap(([s, e]) => (h[2] <= s || h[0] >= e ? [[s, e]] : [[s, h[0]], [h[2], e]].filter(([p, q]) => q - p > 0.02)) as [number, number][]);
      for (const [s, e] of spans) {
        // long boards with a joint here and there
        let x = s;
        while (x < e - 0.01) {
          let nx = Math.min(e, x + 2.5 + 3 * hash(bi, 11));
          if (e - nx < 0.6) nx = e;
          const tilt = hash(bi, 13) * 0.012;
          const g = box(nx - x - 0.012, b - a - 0.018, 0.07, (x + nx) / 2, mid, -0.04 + tilt);
          const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + hash(bi, 3) * 5, uv.getY(i) * 0.7 + hash(bi, 4));
          bin.add(timber, g, vary(y0 > 9.9 ? '#e0c4a8' : '#ffe2c8', bi, 0.5));
          x = nx; bi++;
        }
      }
    }
  };
  for (let y = 0.6; y < 9.99; y += 0.2) boardsRow(y, Math.min(10, y + 0.2), 0, 15);
  const roofY = (x: number) => 15.5 - Math.abs(x - 7.5) * 0.72;
  for (let y = 10; y < 15.3; y += 0.2) { const half = (15.45 - y - 0.1) / 0.72; boardsRow(y, y + 0.2, Math.max(0, 7.5 - half), Math.min(15, 7.5 + half)); }
  // backing behind the gaps
  const backing = (x0: number, y0: number, x1: number, y1: number) => B(x1 - x0, y1 - y0, 0.05, (x0 + x1) / 2, (y0 + y1) / 2, -0.12, P, '#2b1420');
  for (const [x0, x1, hs] of [[0, 2.3, []], [2.3, 5.7, [[0.45, 2.72], [4.05, 6.35]]], [5.7, 8.3, []], [8.3, 11.7, [[0.85, 3.15], [4.05, 6.35]]], [11.7, 15, []]] as [number, number, number[][]][]) {
    let y = 0;
    for (const [a, b] of hs) {
      if (x0 === 2.3 && a < 1) { backing(x0, y, x1, a); backing(x0, a, DOOR[0], b); backing(DOOR[2], a, x1, b); } else backing(x0, y, x1, a);
      y = b;
    }
    backing(x0, y, x1, 10);
  }
  for (let y = 10; y < 14.9; y += 0.8) { const half = (15.3 - y - 0.8) / 0.72; backing(7.5 - half, y, 7.5 + half, y + 0.8); }
  // left side wall, seen from the first lens
  for (let y = 0.6, i = 0; y < 9.6; y += 0.2, i++) bin.add(timber, box(0.07, 0.182, 8.3, 0.0, y + 0.1, -4.2), vary('#e8c4a8', i, 0.5));
  B(14.9, 9.6, 0.1, 7.5, 4.8, -8.3, P, '#2b1420');
  // corner boards and belt beams
  for (const x of [0.02, 14.98]) B(0.2, 9.4, 0.2, x, 5.3, 0.0, timber, '#c99a80');
  for (const [y, z] of [[3.68, 0.03], [6.83, 0.03], [10, 0.06]]) {
    const half = y > 9 ? 7.3 : 7.55;
    for (const [a, b] of y < 4 ? [[-0.05, 2.75], [6.15, 15.05]] : [[7.5 - half, 7.5 + half]]) {
      R(b - a, 0.17, 0.14, (a + b) / 2, y, z, timber, '#9a7058', 0.02);
      if (y > 9) bin.add(S, snowLoft([[a + 0.2, y + 0.09, 0.09], [b - 0.2, y + 0.09, 0.09]], 0.22, 0.09, 5), '#ffffff');
      else if (y < 4) bin.add(S, snowLoft([[a + 0.05, y + 0.09, 0.08], [b - 0.05, y + 0.09, 0.08]], 0.16, 0.06, 8), '#ffffff');
    }
  }
  for (let x = 0.5; x < 15; x += 1.0) for (const y of [3.55, 6.7]) if (!(x > 2.2 && x < 5.8 && y < 4) && !(y > 6 && (x > 1.5 && x < 6.5 || x > 7.8 && x < 12.7))) R(0.14, 0.14, 0.2, x, y, 0.08, timber, '#c99a80', 0.015);

  // ------------------------------------------------------------ plinth of stones
  const stoneCols = ['#8c84a8', '#a49ab4', '#766e94', '#b4a4b0', '#8a7c90'];
  for (let row = 0; row < 2; row++) {
    let x = -0.1 - (row % 2) * 0.25, i = 0;
    while (x < 15.1) {
      const w = 0.35 + 0.35 * hash(row * 50 + i, 21);
      const cx = Math.min(15.1, x + w / 2);
      if (!(cx > 3.6 && cx < 5.2 && row > 0)) bin.add(stone, at(rbox(w - 0.025, 0.28, 0.22 + 0.05 * hash(i, row), 0.06, 1), cx, 0.15 + row * 0.3, 0.0), stoneCols[(i * 3 + row) % 5]);
      x += w; i++;
    }
    for (let j = 0; j < 16; j++) bin.add(stone, box(0.22, 0.175, 0.5, 0, 0.1 + row * 0.2, -0.25 - j * 0.52 - (row % 2) * 0.2), stoneCols[(j + row) % 5]);
  }
  B(15, 0.6, 0.1, 7.5, 0.3, -0.12, stone, '#4a3c5c');

  // ------------------------------------------------------------ windows
  const WHITE = '#efe6f2', FR = '#a5562c';
  // big picture windows: deep wooden reveals, a white frame, two slim mullions, a sill with snow
  BIG.forEach(([x0, y0, x1, y1], n) => {
    const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (const x of [x0 - 0.03, x1 + 0.03]) B(0.06, h + 0.12, 0.3, x, cy, -0.11, timber, '#ffd9b8');
    B(w, 0.06, 0.3, cx, y1 + 0.03, -0.11, timber, '#ffd9b8');
    B(w, 0.1, 0.3, cx, y0 - 0.05, -0.11, timber, '#ffd9b8');
    for (const x of [x0 - 0.07, x1 + 0.07]) R(0.15, h + 0.28, 0.08, x, cy, 0.04, trim, WHITE);
    R(w + 0.42, 0.16, 0.11, cx, y1 + 0.1, 0.05, trim, WHITE);
    R(w + 0.52, 0.05, 0.16, cx, y1 + 0.2, 0.07, trim, WHITE);
    bin.add(S, snowLoft([[x0 - 0.24, y1 + 0.23, 0.08], [x1 + 0.24, y1 + 0.23, 0.08]], 0.2, 0.11, 31 + n), '#ffffff');
    R(w + 0.34, 0.09, 0.2, cx, y0 - 0.07, 0.07, trim, WHITE);
    bin.add(S, snowLoft([[x0 - 0.14, y0 - 0.03, 0.12], [x0 + 0.55, y0 - 0.03, 0.12]], 0.14, 0.08, 41 + n), '#ffffff');
    bin.add(S, snowLoft([[x1 - 0.75, y0 - 0.03, 0.12], [x1 + 0.14, y0 - 0.03, 0.12]], 0.14, 0.09, 51 + n), '#ffffff');
    icicles(bin, ice, [x0, y0 - 0.11, 0.15], [x1, y0 - 0.11, 0.15], 13, 0.04, 0.16, 61 + n);
    for (const x of [cx - 1.13, cx + 1.13]) R(0.055, h, 0.05, x, cy, -0.02, trim, WHITE, 0.012);
    for (const y of [y0 + 0.025, y1 - 0.025]) R(w, 0.055, 0.05, cx, y, -0.02, trim, WHITE, 0.012);
    for (const x of [x0 + 0.025, x1 - 0.025]) R(0.055, h, 0.05, x, cy, -0.02, trim, WHITE, 0.012);
  });
  // glass: only the reflections, so nothing stands between the lens and the rooms
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8fa4ff, emissiveMap: canvasTex('ext_glass', 512, 256, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    for (const [x, w, a] of [[60, 46, 0.5], [128, 14, 0.35], [380, 70, 0.28], [470, 12, 0.3]]) {
      g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - 120, 256); g.lineTo(x - 120, 256); g.fill();
    }
  }), emissiveIntensity: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, roughness: 1 });
  glassMat.name = 'ext_glassm';
  for (const [x0, y0, x1, y1] of BIG) { const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), glassMat); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.03); root.add(g); }
  const roomMats = buildRooms(root, bin);
  const boardM = (root.children.find(o => ((o as THREE.Mesh).material as THREE.Material)?.name === 'ext_boardm') as THREE.Mesh).material as THREE.MeshStandardMaterial;

  // small windows: four painted insides in one sheet (curtains, a plant, a lamp, a dim one)
  const paneTex = canvasTex('ext_panes', 1024, 320, (g, rnd) => {
    for (let k = 0; k < 4; k++) {
      const x = k * 256, gr = g.createRadialGradient(x + 128 + (k - 1) * 40, 90, 10, x + 128, 160, 240);
      gr.addColorStop(0, ['#fff0c0', '#ffe0a0', '#ffd8b0', '#8a7ab8'][k]); gr.addColorStop(0.5, ['#ffb556', '#ff9c48', '#f08a50', '#46427e'][k]); gr.addColorStop(1, ['#b4542c', '#9c3c34', '#80345a', '#201c48'][k]);
      g.fillStyle = gr; g.fillRect(x, 0, 256, 320);
      g.fillStyle = 'rgba(70,20,40,0.45)'; g.fillRect(x, 230, 256, 8);
      for (let i = 0; i < 9; i++) g.fillRect(x + 20 + i * 13, 196 + rnd() * 14, 10, 34);
      if (k === 0 || k === 2) { g.beginPath(); g.moveTo(x + 150, 90); g.lineTo(x + 205, 90); g.lineTo(x + 220, 130); g.lineTo(x + 135, 130); g.fill(); g.fillRect(x + 175, 130, 5, 100); }
      if (k === 1) for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(x + 180 + (rnd() - 0.5) * 70, 220 - rnd() * 80, 18, 6, rnd() * 3, 0, 7); g.fill(); }
      for (const s of [0, 1]) {
        const c = ['#c8483c', '#e0a23c', '#2f8f8a', '#3c3670'][k], e = s ? x + 256 : x, d = s ? -1 : 1;
        g.fillStyle = c; g.beginPath(); g.moveTo(e, 0); g.lineTo(e + d * 90, 0); g.quadraticCurveTo(e + d * 20, 170, e + d * 58, 320); g.lineTo(e, 320); g.fill();
        for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(40,0,30,0.28)'; g.lineWidth = 6; g.beginPath(); g.moveTo(e + d * (12 + i * 20), 0); g.quadraticCurveTo(e + d * (4 + i * 4), 170, e + d * (8 + i * 12), 320); g.stroke(); }
      }
    }
  });
  paneTex.wrapS = paneTex.wrapT = THREE.ClampToEdgeWrapping;
  const paneM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: paneTex, roughness: 1 });
  paneM.name = 'ext_panem';
  let wi = 0;
  const windowAt = (cx: number, cy: number, w: number, h: number, z: number, kind: number, ry = 0, shutters = false) => {
    const T = (g: G) => at(g, cx, cy, z, 0, ry);
    const pane = new THREE.PlaneGeometry(w, h); const uv = pane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (kind + 0.01 + uv.getX(i) * 0.98) / 4);
    bin.add(paneM, T(pane.translate(0, 0, 0.012)));
    for (const s of [-1, 1]) bin.add(trim, T(box(0.09, h + 0.18, 0.08, s * (w / 2 + 0.045), 0, 0.03)), WHITE);
    bin.add(trim, T(box(w + 0.28, 0.1, 0.1, 0, h / 2 + 0.05, 0.04)), WHITE);
    bin.add(trim, T(box(w + 0.26, 0.08, 0.17, 0, -h / 2 - 0.04, 0.07)), WHITE);
    bin.add(trim, T(box(0.035, h, 0.025, 0, 0, 0.03)), WHITE);
    bin.add(trim, T(box(w, 0.035, 0.025, 0, h * 0.17, 0.032)), WHITE);
    bin.add(S, T(snowLoft([[-w / 2 - 0.1, -h / 2 + 0.01, 0.1], [w / 2 + 0.1, -h / 2 + 0.01, 0.1]], 0.16, 0.085, 70 + wi)), '#ffffff');
    if (shutters) for (const s of [-1, 1]) {
      bin.add(trim, T(box(0.34, h + 0.06, 0.04, s * (w / 2 + 0.28), 0, 0.02)), '#2f8a86');
      for (let k = 0; k < 7; k++) bin.add(trim, T(box(0.27, 0.035, 0.02, s * (w / 2 + 0.28), -h / 2 + 0.2 + k * (h - 0.35) / 6, 0.048)), '#46a8a0');
    }
    wi++;
  };
  windowAt(1.3, 2.05, 0.85, 1.25, 0, 0, 0, true);
  windowAt(2.6, 2.05, 0.6, 1.25, 0, 3);
  windowAt(7.0, 2.1, 1.0, 1.3, 0, 2);
  windowAt(13.4, 2.05, 1.3, 1.3, 0, 1, 0, true);
  windowAt(1.15, 5.15, 0.85, 1.35, 0, 1, 0, true);
  windowAt(7.0, 5.2, 0.9, 1.4, 0, 0);
  windowAt(13.45, 5.15, 1.2, 1.35, 0, 2, 0, true);
  for (const x of [3.4, 4.45, 9.5, 10.55]) windowAt(x, 8.0, 0.8, 1.9, 0, x < 4 || x > 10 ? 0 : 1);
  windowAt(0.95, 8.3, 0.75, 1.05, 0, 2); windowAt(14.05, 8.3, 0.75, 1.05, 0, 0); windowAt(5.6, 8.3, 0.6, 1.05, 0, 3); windowAt(11.7, 8.3, 0.6, 1.05, 0, 1);
  windowAt(7.35, 8.3, 0.85, 1.2, 0, 2);
  windowAt(5.0, 10.95, 0.8, 0.9, 0, 1); windowAt(10.0, 10.95, 0.8, 0.9, 0, 3);
  for (const [z, y, k] of [[-1.8, 2.0, 0], [-4.6, 2.0, 3], [-1.8, 5.2, 2], [-4.6, 5.2, 1], [-3.2, 8.2, 0]]) windowAt(-0.04, y, 0.9, 1.25, z, k, -Math.PI / 2);
  // the triangular window of the gable
  {
    const tri = new THREE.Shape(); tri.moveTo(-1.35, 0); tri.lineTo(1.35, 0); tri.lineTo(0, 1.95);
    const g = new THREE.ShapeGeometry(tri); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.01 + (p.getX(i) + 1.35) / 2.7 * 0.23, p.getY(i) / 1.95);
    bin.add(paneM, g.translate(7.5, 11.25, 0.015));
    const C: V3[] = [[6.15, 11.25, 0.04], [8.85, 11.25, 0.04], [7.5, 13.2, 0.04]];
    for (let i = 0; i < 3; i++) rod(C[i], C[(i + 1) % 3], 0.075, trim, WHITE);
    rod([7.5, 11.25, 0.04], [7.5, 13.2, 0.04], 0.028, trim, WHITE); rod([6.8, 12.26, 0.04], [8.2, 12.26, 0.04], 0.028, trim, WHITE);
    bin.add(S, snowLoft([[6.05, 11.3, 0.11], [8.95, 11.3, 0.11]], 0.2, 0.12, 91), '#ffffff');
  }

  // ------------------------------------------------------------ balconies
  for (const [x0, x1, n] of [[1.75, 6.25, 0], [8.05, 12.55, 1]]) {
    const y = 6.88, d = 1.1, cx = (x0 + x1) / 2;
    for (let i = 0; i < 6; i++) B(x1 - x0, 0.07, d / 6 - 0.012, cx, y - 0.04, 0.03 + (i + 0.5) * d / 6, timber, vary('#d9a888', i));
    R(x1 - x0 + 0.1, 0.2, 0.1, cx, y - 0.12, d + 0.04, timber, '#b4866a');
    for (const x of [x0 + 0.1, x1 - 0.1]) { rod([x, y - 0.12, 0.6], [x, y - 0.5, 0.04], 0.06, timber, '#a87a60'); B(0.1, 0.14, d, x, y - 0.14, d / 2, timber, '#a87a60'); }
    for (const x of [x0, x1]) R(0.13, 1.14, 0.13, x, y + 0.53, d, timber, '#e8b898', 0.02);
    for (const ry of [0.14, 0.98]) {
      R(x1 - x0, 0.09, 0.09, cx, y + ry, d, timber, '#ffd2ac');
      for (const x of [x0, x1]) R(0.09, 0.09, d, x, y + ry, d / 2, timber, '#ffd2ac');
    }
    for (let x = x0 + 0.2, i = 0; x < x1 - 0.1; x += 0.2, i++) R(i % 3 === 1 ? 0.13 : 0.06, 0.8, 0.035, x, y + 0.56, d, timber, vary('#ffc89c', i), 0.012);
    for (const x of [x0, x1]) for (let z = 0.2; z < d; z += 0.22) R(0.035, 0.8, 0.07, x, y + 0.56, z, timber, '#f0bc94', 0.012);
    bin.add(S, snowLoft([[x0 - 0.05, y + 1.03, d], [x1 + 0.05, y + 1.03, d]], 0.19, 0.15, 101 + n), '#ffffff');
    for (const x of [x0, x1]) bin.add(S, snowLoft([[x, y + 1.03, 0.1], [x, y + 1.03, d - 0.1]], 0.17, 0.12, 111 + n + x), '#ffffff');
    bin.add(S, snowLoft([[x0 + 0.2, y - 0.01, d - 0.2], [x1 - 0.2, y - 0.01, d - 0.2]], 0.3, 0.1, 121 + n), '#e8ecff');
    icicles(bin, ice, [x0, y - 0.22, d + 0.05], [x1, y - 0.22, d + 0.05], 24, 0.05, 0.24, 131 + n);
    lightString(bin, P, bulbs, [[x0, y + 0.94, d + 0.1], [cx, y + 0.94, d + 0.1], [x1, y + 0.94, d + 0.1]], 0.16, 0.26, 0.028);
  }

  // ------------------------------------------------------------ roof
  const EY = 9.55, ang = Math.atan2(15.5 - EY, 8.3), Zf = 0.95, Zb = -8.6;
  for (const s of [-1, 1]) {
    const ex = 7.5 + s * 8.3, len = Math.hypot(8.3, 15.5 - EY);
    const dir = V(-s * Math.cos(ang), Math.sin(ang), 0), nor = V(s * Math.sin(ang), Math.cos(ang), 0);
    const on = (t: number, up: number, z: number): V3 => [ex + dir.x * t + nor.x * up, EY + dir.y * t + nor.y * up, z];
    const slab = (lx: number, ly: number, lz: number, t: number, up: number, z: number, m: THREE.Material, col: string) => bin.add(m, at(box(lx, ly, lz), ...on(t, up, z), 0, 0, -s * ang), col);
    // under boards, rafters showing under the eaves, barge boards along the verge
    for (let i = 0; i < 24; i++) slab(len / 24 - 0.015, 0.06, Zf - Zb, (i + 0.5) * len / 24, -0.02, (Zf + Zb) / 2, timber, vary('#b88468', i, 0.4));
    slab(len, 0.14, Zf - Zb - 0.06, len / 2, 0.08, (Zf + Zb) / 2, P, '#3c2038');
    for (let t = 0.5; t < len; t += 0.95) slab(0.14, 0.18, 0.8, t, -0.14, 0.5, timber, '#e0ac88');
    slab(len + 0.05, 0.34, 0.1, len / 2, -0.04, Zf, timber, '#e8b490');
    slab(len + 0.05, 0.1, 0.14, len / 2, 0.14, Zf + 0.01, trim, WHITE);
    slab(0.12, 0.26, Zf - Zb, 0.02, -0.03, (Zf + Zb) / 2, timber, '#c89474');
    // the blanket and its rounded lips
    bin.add(S, grid(50, 24, (u, v) => {
      const t = -0.06 + u * (len + 0.06), z = Zf - 0.1 - v * (Zf - 0.1 - Zb);
      const h = 0.2 + 0.2 * Math.min(1, Math.min(u * len, (Zf - 0.1 - z) + 0.15) / 0.35) * (0.8 + 0.5 * vnoise(t * 0.8, z * 0.8, 12));
      const p = on(t, h, z); return V(...p);
    }), '#ffffff');
    const fr = grid(50, 1, (u, v) => V(...on(-0.06 + u * (len + 0.06), 0.14 + v * 0.14, Zf - 0.1)));
    bin.add(S, s > 0 ? fr : grid(50, 1, (u, v) => V(...on(-0.06 + (1 - u) * (len + 0.06), 0.14 + v * 0.14, Zf - 0.1))), '#d4daff');
    bin.add(S, snowLoft([0, 0.25, 0.5, 0.75, 1].map(u => on(u * len + 0.02, 0.21, Zf - 0.02)), 0.55, 0.44, 140 + s, 0.3), '#ffffff');
    bin.add(S, snowLoft([on(0.1, 0.16, Zf - 0.3), on(0.1, 0.16, -3), on(0.1, 0.16, Zb)], 0.55, 0.3, 150 + s, 0.3), '#ffffff');
    icicles(bin, ice, on(-0.04, -0.05, 0.9), on(-0.04, -0.05, -7), 46, 0.08, 0.45, 160 + s);
    icicles(bin, ice, on(0.2, -0.2, Zf + 0.06), on(len - 0.5, -0.2, Zf + 0.06), 34, 0.03, 0.2, 170 + s);
    lightString(bin, P, bulbs, [0, 0.2, 0.4, 0.6, 0.8, 1].map(u => on(0.15 + u * (len - 0.3), -0.2, Zf + 0.1)), 0.13, 0.3, 0.036);
  }
  bin.add(S, snowLoft([[7.5, 15.7, Zf - 0.15], [7.5, 15.75, -4], [7.5, 15.7, Zb]], 0.8, 0.28, 181), '#ffffff');
  R(0.16, 1.1, 0.14, 7.5, 14.8, Zf + 0.05, timber, '#f0bc94');   // king post
  rod([6.45, 14.45, Zf - 0.02], [8.55, 14.45, Zf - 0.02], 0.065, timber, '#e0ac88');

  // chimney: stones, cap, snow
  const chx = 11.7, chz = -2.4;
  for (let row = 0; row < 16; row++) for (let i = 0; i < 2; i++) {
    const w = i === (row % 2) ? 0.66 : 0.44, x = chx - 0.55 + (i === 0 ? w / 2 : 1.1 - w / 2);
    for (const z of [chz + 0.3, chz - 0.3]) bin.add(stone, at(rbox(w - 0.02, 0.29, 0.34, 0.06, 1), x, 11.4 + row * 0.3, z), stoneCols[(row * 3 + i * 2) % 5]);
  }
  R(1.34, 0.14, 1.16, chx, 16.24, chz, stone, '#b0a4c0', 0.04);
  bin.add(S, snowLoft([[chx - 0.6, 16.3, chz], [chx + 0.6, 16.3, chz]], 1.05, 0.22, 191), '#ffffff');
  for (const x of [-0.25, 0.25]) bin.add(P, at(cyl(0.14, 0.12, 0.35, 12), chx + x, 16.35, chz), '#8a4a3c');

  // ------------------------------------------------------------ porch
  const boardsX = (x0: number, x1: number, y: number, z0: number, z1: number, n: number, col: string) => { for (let i = 0; i < n; i++) R(x1 - x0, 0.06, (z1 - z0) / n - 0.012, (x0 + x1) / 2, y - 0.03, z0 + (i + 0.5) * (z1 - z0) / n, timber, vary(col, i + 40), 0.01); };
  boardsX(2.95, 5.95, 0.45, 0.05, 2.25, 11, '#e0b090');
  for (let i = 0; i < 9; i++) bin.add(stone, at(rbox(0.34, 0.36, 0.2, 0.05, 1), 3.1 + i * 0.335, 0.19, 2.12), stoneCols[i % 5]);
  for (let k = 0; k < 4; k++) {
    const top = 0.45 - k * 0.1125, z = 2.25 + k * 0.29;
    boardsX(3.4, 5.4, top - 0.0, z, z + 0.32, 2, '#f0c4a0');
    B(2.0, Math.max(0.03, top - 0.06), 0.28, 4.4, (top - 0.06) / 2, z + 0.13, stone, '#8a7ea4');
    for (const x of [3.52, 5.28]) bin.add(S, snowLoft([[x, top, z + 0.04], [x, top, z + 0.3]], 0.22, 0.07, 200 + k + x), '#ffffff');
  }
  for (const x of [3.05, 5.87]) {
    R(0.16, 2.95, 0.16, x, 1.9, 2.13, timber, '#f4c098', 0.03);
    R(0.24, 0.14, 0.24, x, 0.52, 2.13, trim, WHITE); R(0.23, 0.1, 0.23, x, 3.0, 2.13, trim, WHITE);
    rod([x, 2.65, 2.13], [x + (x < 4 ? 0.45 : -0.45), 3.12, 2.13], 0.045, timber, '#e0ac88');
    R(0.08, 0.08, 2.0, x, 1.3, 1.1, timber, '#ffd2ac');
    for (let z = 0.3; z < 2.0; z += 0.26) R(0.045, 0.82, 0.045, x, 0.88, z, timber, '#f0bc94', 0.01);
    bin.add(S, snowLoft([[x, 1.34, 0.2], [x, 1.34, 1.95]], 0.14, 0.09, 210 + x), '#ffffff');
  }
  R(3.1, 0.18, 0.16, 4.46, 3.2, 2.13, timber, '#c08c70');
  {
    const x0 = 2.75, x1 = 6.2, zf = 2.55, y = (z: number) => 3.68 - z * 0.14;
    for (let i = 0; i < 18; i++) B((x1 - x0) / 18 - 0.012, 0.05, zf, x0 + (i + 0.5) * (x1 - x0) / 18, y(zf / 2) - 0.03, zf / 2, timber, vary('#e8b08c', i + 9));
    bin.shadow(timber, true, true);
    R(x1 - x0 + 0.1, 0.18, 0.09, (x0 + x1) / 2, y(zf) - 0.02, zf, timber, '#e0ac88');
    bin.add(S, grid(30, 12, (u, v) => { const z = 0.05 + v * (zf - 0.2); return V(x0 + u * (x1 - x0), y(z) + 0.2 + 0.06 * vnoise(u * 8, v * 5, 4), z); }), '#ffffff');
    bin.add(S, snowLoft([[x0, y(zf) + 0.07, zf - 0.14], [x1, y(zf) + 0.07, zf - 0.14]], 0.4, 0.22, 221, 0.3), '#ffffff');
    for (const x of [x0 + 0.08, x1 - 0.08]) bin.add(S, snowLoft([[x, y(0.1) + 0.06, 0.1], [x, y(zf - 0.2) + 0.06, zf - 0.2]], 0.34, 0.22, 230 + x), '#ffffff');
    icicles(bin, ice, [x0, y(zf) - 0.1, zf + 0.04], [x1, y(zf) - 0.1, zf + 0.04], 22, 0.05, 0.22, 240);
    lightString(bin, P, bulbs, [[x0, y(zf) - 0.1, zf + 0.08], [4.45, y(zf) - 0.1, zf + 0.08], [x1, y(zf) - 0.1, zf + 0.08]], 0.12, 0.2, 0.026);
  }
  // door: white frame, two leaves with glass, handles, wreath
  for (const x of [3.8, 5.0]) R(0.12, 2.36, 0.12, x, 1.63, 0.03, trim, WHITE);
  R(1.42, 0.14, 0.14, 4.4, 2.84, 0.04, trim, WHITE);
  const doorGlass: number[] = [4.11, 4.69];
  for (const x of doorGlass) {
    R(0.55, 2.24, 0.08, x, 1.58, -0.03, timber, '#c8603c', 0.01);
    R(0.4, 0.62, 0.04, x, 0.95, 0.02, timber, '#f09a60', 0.015);
    const pane = new THREE.PlaneGeometry(0.34, 0.9); const uv = pane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.08 + uv.getX(i) * 0.1);
    bin.add(paneM, pane.translate(x, 1.95, 0.018));
    for (const dx of [-0.19, 0.19]) R(0.04, 0.98, 0.04, x + dx, 1.95, 0.025, trim, WHITE, 0.008);
    for (const dy of [-0.47, 0, 0.47]) R(0.42, 0.04, 0.04, x, 1.95 + dy, 0.025, trim, WHITE, 0.008);
  }
  for (const x of [4.34, 4.46]) { bin.add(P, at(new THREE.SphereGeometry(0.035, 10, 8), x, 1.45, 0.08), '#ffc860'); R(0.03, 0.14, 0.015, x, 1.45, 0.035, P, '#c9903c', 0.006); }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, r = 0.17 + 0.025 * (hash(i, 5) - 0.5);
    bin.add(P, at(new THREE.ConeGeometry(0.028, 0.11, 4), 4.11 + Math.cos(a) * r, 2.05 + Math.sin(a) * r, 0.08 + 0.03 * hash(i, 6), 0, 0, a + 0.5), ['#2f7f55', '#1f6a4a', '#46985c'][i % 3]);
    if (i % 8 === 0) bin.add(P, at(new THREE.SphereGeometry(0.022, 8, 6), 4.11 + Math.cos(a) * r, 2.05 + Math.sin(a) * r, 0.13), '#e0443c');
  }
  R(0.13, 0.05, 0.03, 4.11, 1.87, 0.12, P, '#e0443c', 0.012);
  // wall lantern, mat, house number
  R(0.06, 0.3, 0.04, 3.42, 2.25, 0.03, P, '#2a1c38'); rod([3.42, 2.38, 0.03], [3.42, 2.4, 0.2], 0.012, P, '#2a1c38');
  bin.add(lamps, at(cyl(0.065, 0.09, 0.2, 8), 3.42, 2.12, 0.2), '#ffd690');
  bin.add(P, at(cyl(0.13, 0.015, 0.1, 8), 3.42, 2.32, 0.2), '#2a1c38'); bin.add(P, at(cyl(0.075, 0.075, 0.03, 8), 3.42, 2.09, 0.2), '#2a1c38');
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; rod([3.42 + Math.cos(a) * 0.09, 2.11, 0.2 + Math.sin(a) * 0.09], [3.42 + Math.cos(a) * 0.07, 2.32, 0.2 + Math.sin(a) * 0.07], 0.007, P, '#2a1c38'); }
  R(0.95, 0.025, 0.55, 4.4, 0.465, 0.45, P, '#8a4a3c', 0.01); R(0.82, 0.012, 0.43, 4.4, 0.478, 0.45, P, '#c8783c', 0.004); R(0.6, 0.012, 0.25, 4.4, 0.483, 0.45, P, '#8a4a3c', 0.004);
  // snow shovel
  rod([5.55, 0.7, 0.35], [5.72, 1.75, 0.07], 0.022, P, '#d9a05c');
  R(0.36, 0.34, 0.035, 5.52, 0.62, 0.38, P, '#e0553c', 0.014, 0.12, 0, -0.2); R(0.14, 0.04, 0.04, 5.73, 1.76, 0.07, P, '#e0553c', 0.012, 0.16);
  // firewood under a small roof
  for (let row = 0; row < 6; row++) for (let i = 0; i < 12 - (row % 2); i++) {
    const r = 0.075 + 0.018 * hash(row * 20 + i, 31), x = 6.25 + i * 0.15 + (row % 2) * 0.075, y = 0.12 + row * 0.14, z = 0.36 + 0.03 * hash(i, row);
    bin.add(timber, at(cyl(r, r, 0.5, 9), x, y, z - 0.25, Math.PI / 2), vary('#c89878', row * 9 + i, 0.5));
    bin.add(P, at(new THREE.CircleGeometry(r * 0.9, 9), x, y, z + 0.252), vary('#f0c288', row * 7 + i, 0.3));
    bin.add(P, at(new THREE.RingGeometry(r * 0.35, r * 0.45, 9), x, y, z + 0.254), '#b07c4c');
  }
  for (const x of [6.12, 8.02]) R(0.08, 1.05, 0.08, x, 0.52, 0.55, timber, '#d0a080');
  R(2.05, 0.06, 0.72, 7.07, 1.09, 0.38, timber, '#b88468', 0.015, 0, 0, 0.12);
  bin.add(S, snowLoft([[6.1, 1.11, 0.4], [8.05, 1.11, 0.4]], 0.66, 0.2, 251), '#ffffff');
  // a wooden sled standing on its end against the left side of the porch
  {
    const T = (g: G) => at(at(g, 0, 0, 0, -0.16), 2.45, 0.16, 2.35, 0, 0.8);
    for (const x of [-0.24, 0.24]) {
      bin.add(P, T(tube([[x, 0.02, 0.2], [x, 0.9, 0.2], [x, 1.08, 0.14], [x, 1.12, 0.0], [x, 0.98, -0.02]], 0.024, 6)), '#e0443c');
      for (const y of [0.25, 0.8]) bin.add(timber, T(tube([[x, y, 0.2], [x, y, 0.04]], 0.02, 6)), '#f0bc94');
      bin.add(timber, T(tube([[x, 0.05, 0.03], [x, 0.98, 0.03]], 0.026, 6)), '#f0bc94');
    }
    for (let i = 0; i < 4; i++) bin.add(timber, T(at(rbox(0.11, 0.95, 0.028, 0.01, 1), -0.19 + i * 0.127, 0.5, 0.0)), vary('#ffcc98', i));
    bin.add(P, T(tube([[-0.2, 0.95, -0.03], [-0.05, 0.62, -0.08], [0.2, 0.95, -0.03]], 0.009, 5)), '#e8dcc4');
    bin.add(S, snowLoft([[2.24, 1.25, 2.33], [2.55, 1.25, 2.0]], 0.13, 0.07, 270), '#ffffff');
  }

  // ------------------------------------------------------------ the ground
  const snowA = new THREE.Color('#dfe4ff'), snowPath = new THREE.Color('#a9a6e0'), warm = new THREE.Color('#ffd4b0'), tmp = new THREE.Color();
  const xs = (u: number) => { const t = u * 2 - 1; return 2 + 62 * Math.sign(t) * (0.38 * Math.abs(t) + 0.62 * Math.abs(t) ** 3); };
  const zs = (v: number) => { const t = v * 2 - 1; return 9 + Math.sign(t) * (0.4 * Math.abs(t) + 0.6 * Math.abs(t) ** 3) * (t > 0 ? 24 : 55); };
  bin.add(S, grid(104, 94, (u, v) => { const x = xs(u), z = zs(1 - v); return V(x, ground(x, z), z); }, (u, v, p) => {
    const d = pathDist(p.x, p.z);
    tmp.copy(snowA).lerp(snowPath, (1 - smooth((d - 0.45) / 0.5)) * (0.55 + 0.45 * vnoise(p.x * 4, p.z * 4, 3)));
    const w = Math.max(0, 1 - Math.hypot((p.x - 10) / 2.6, (p.z - 1.2) / 3)) + Math.max(0, 1 - Math.hypot((p.x - 4.4) / 2.4, (p.z - 3) / 2.6));
    tmp.lerp(warm, Math.min(0.8, w));
    return tmp.multiplyScalar(0.9 + 0.2 * vnoise(p.x * 0.7, p.z * 0.7, 15));
  }));
  bin.shadow(S, true, true);
  // footprints along the path, two by two
  const len = pathCurve.getLength();
  for (let k = 0, s = 1.2; s < len - 0.3; s += 0.36, k++) {
    const u = s / len, p = pathCurve.getPointAt(u), t = pathCurve.getTangentAt(u), side = k % 2 ? 0.13 : -0.13;
    const x = p.x + t.z * side + (hash(k, 3) - 0.5) * 0.06, z = p.z - t.x * side + (hash(k, 4) - 0.5) * 0.06, y = ground(x, z) + 0.008, ry = Math.atan2(t.x, t.z) + (hash(k, 5) - 0.5) * 0.3;
    for (const [dz, rx, rz] of [[0.05, 0.065, 0.1], [-0.11, 0.05, 0.05]]) {
      const hole = new THREE.CircleGeometry(1, 10); hole.scale(rx, rz, 1); hole.rotateX(-Math.PI / 2); hole.translate(0, 0, dz);
      bin.add(P, at(hole, x, y, z, 0, ry), '#8a84cc');
      const rim = new THREE.RingGeometry(1, 1.3, 10, 1, 0, Math.PI); rim.scale(rx, rz, 1); rim.rotateX(-Math.PI / 2); rim.translate(0, 0.004, dz);
      bin.add(P, at(rim, x, y, z, 0, ry), '#e8ecff');
    }
  }
  // lumps of thrown snow along the path and clumps everywhere
  for (let i = 0; i < 260; i++) {
    const u = hash(i, 41), p = pathCurve.getPointAt(u), t = pathCurve.getTangentAt(u), side = (hash(i, 42) < 0.5 ? -1 : 1) * (0.7 + hash(i, 43) * 1.1);
    const x = p.x + t.z * side, z = p.z - t.x * side;
    if (Math.abs(x - 4.4) < 1.5 && z < 3.8) continue;
    const g = new THREE.OctahedronGeometry(0.03 + 0.08 * hash(i, 44) ** 2, 0); g.scale(1, 0.55, 1);
    bin.add(S, g.translate(x, ground(x, z) + 0.015, z), '#f0f2ff');
  }
  // dry grass tufts and twigs poking out
  for (let i = 0; i < 90; i++) {
    const x = -12 + hash(i, 51) * 30, z = 2 + hash(i, 52) * 14;
    if (pathDist(x, z) < 1.1 || (Math.abs(x - 4.4) < 2.4 && z < 4)) continue;
    for (let k = 0; k < 6; k++) bin.add(P, at(new THREE.ConeGeometry(0.008, 0.16 + 0.18 * hash(i * 9 + k, 53), 3), x + (hash(k, i) - 0.5) * 0.16, ground(x, z) + 0.07, z + (hash(k + 9, i) - 0.5) * 0.16, (hash(k, i + 3) - 0.5) * 0.7, 0, (hash(k, i + 5) - 0.5) * 0.9), ['#a8825c', '#8a6450', '#c0a070'][k % 3]);
  }
  // sparkles in the snow
  for (let i = 0; i < 420; i++) {
    const x = -13 + hash(i, 61) * 30, z = 0.8 + hash(i, 62) ** 1.3 * 17;
    bin.add(bulbs, new THREE.OctahedronGeometry(0.004 + 0.008 * hash(i, 63) ** 3, 0).translate(x, ground(x, z) + 0.012, z), '#7884c0');
  }

  // ------------------------------------------------------------ lanterns and fences
  const lanternAt: [number, number][] = [];
  [[0.14, 1], [0.3, -1], [0.45, 1], [0.6, 1], [0.74, 1], [0.93, 1]].forEach(([u, s], i) => {
    const p = pathCurve.getPointAt(u), t = pathCurve.getTangentAt(u);
    const x = p.x + t.z * s * 1.15, z = p.z - t.x * s * 1.15, y = ground(x, z) - 0.03;
    lanternAt.push([x, z]);
    bin.add(P, at(cyl(0.035, 0.03, 0.55, 8), x, y, z), '#2a1c40');
    R(0.22, 0.035, 0.22, x, y + 0.56, z, P, '#2a1c40');
    bin.add(lamps, at(box(0.15, 0.2, 0.15), x, y + 0.68, z), '#ffc468');
    for (const dx of [-0.085, 0.085]) for (const dz of [-0.085, 0.085]) B(0.018, 0.22, 0.018, x + dx, y + 0.68, z + dz, P, '#2a1c40');
    bin.add(P, at(cyl(0.17, 0.02, 0.1, 4), x, y + 0.79, z, 0, Math.PI / 4), '#2a1c40');
    bin.add(S, at(new THREE.SphereGeometry(0.12, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), x, y + 0.83, z, 0, 0, 0, [1, 0.75, 1]), '#ffffff');
  });
  // snowy shrubs with rowan berries, low in the near corners of the first lens
  const shrub = (x: number, z: number, s: number, seed: number) => {
    const y = ground(x, z);
    for (let i = 0; i < 26; i++) {
      const a = hash(i, seed) * 6.28, r = (0.15 + 0.4 * hash(i, seed + 1)) * s, h = (0.3 + 0.55 * hash(i, seed + 2)) * s;
      const tip: V3 = [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
      rod([x + Math.cos(a) * r * 0.15, y, z + Math.sin(a) * r * 0.15], tip, 0.008 * s, timber, '#8a6470');
      if (i % 2 === 0) bin.add(S, new THREE.OctahedronGeometry(0.075 * s, 1).scale(1.3, 0.6, 1.1).translate(tip[0], tip[1] + 0.02, tip[2]), '#f2f4ff');
      if (i % 4 === 1) for (let k = 0; k < 6; k++) bin.add(P, new THREE.OctahedronGeometry(0.024 * s, 1).translate(tip[0] + (hash(k, i) - 0.5) * 0.09 * s, tip[1] - 0.02 - hash(k, i + 1) * 0.06 * s, tip[2] + (hash(k, i + 2) - 0.5) * 0.09 * s), '#e23c34');
    }
    bin.add(S, new THREE.IcosahedronGeometry(0.42 * s, 1).scale(1.3, 0.35, 1).translate(x, y, z), '#e8ecff');
  };
  { const a = fromLens(0.78, -0.9, 9), b = fromLens(-0.93, -0.92, 9.5); shrub(a.x, a.z, 1.15, 301); shrub(b.x, b.z, 0.9, 311); shrub(a.x + 1.4, a.z - 1.6, 0.8, 321); shrub(16.2, 3.4, 1.3, 331); shrub(1.2, 1.0, 0.8, 341); }

  const fence = (pts: [number, number][]) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], n = Math.round(Math.hypot(bx - ax, bz - az) / 1.2);
      for (let i = 0; i <= n; i++) {
        const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, y = ground(x, z);
        R(0.13, 0.95, 0.13, x, y + 0.4, z, timber, vary('#c09078', i), 0.025, (hash(i, s + 7) - 0.5) * 0.08);
        bin.add(S, at(new THREE.SphereGeometry(0.11, 8, 5), x, y + 0.9, z, 0, 0, 0, [1, 0.7, 1]), '#ffffff');
        if (i < n) {
          const x2 = ax + (bx - ax) * (i + 1) / n, z2 = az + (bz - az) * (i + 1) / n, y2 = ground(x2, z2);
          for (const h of [0.38, 0.7]) rod([x, y + h, z], [x2, y2 + h, z2], 0.038, timber, '#b4846c');
          bin.add(S, snowLoft([[x + 0.05, y + 0.735, z], [x2 - 0.05, y2 + 0.735, z2]], 0.1, 0.08, 260 + i), '#ffffff');
        }
      }
    }
  };
  fence([[-20, 3], [-12, 4.6], [-6.5, 4], [-2.5, 1.2], [-0.6, -0.6]]);
  fence([[15.8, 1.2], [17.5, 5], [22, 7.5]]);

  // ------------------------------------------------------------ spruces
  const needle = mat('ext_needle', { vc: true, rough: 0.85, side: THREE.DoubleSide, emissive: '#04101c' });
  // one bough pointing along +x, 1 m long: a drooping serrated blade; `snow` lays a narrower pad on it
  const bough = (seg: number, halfW: number, lift: number, to = 1) => {
    const pos: number[] = [], ix: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg * to, w = halfW * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) * (i % 2 ? 1 : 0.62) * (i === seg ? 0.15 : 1);
      const y = -0.34 * u + 0.2 * u * u * u + lift;
      pos.push(u, y - 0.07, -w, u, y + 0.045, 0, u, y - 0.07, w);
      if (i < seg) { const a = i * 3; ix.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.setIndex(ix); g.computeVertexNormals();
    return g.toNonIndexed();
  };
  const greens = ['#1f5a58', '#2a6a5c', '#174a58', '#246256'];
  const spruce = (x: number, z: number, h: number, det: number, seed: number) => {
    const y0 = ground(x, z) - 0.1, tiers = det > 1 ? 19 : det > 0 ? 13 : 9, per = det > 1 ? 8 : det > 0 ? 7 : 6, seg = det > 1 ? 6 : det > 0 ? 4 : 3, R0 = h * 0.19;
    bin.add(timber, at(cyl(h * 0.028, h * 0.006, h * 0.9, 7), x, y0, z), '#6a4a50');
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers, r = R0 * (1 - u) ** 0.85 + h * 0.02, y = y0 + h * (0.09 + 0.87 * u) + r * 0.22;
      for (let k = 0; k < per; k++) {
        const a = (k + hash(t, seed) + hash(t * 11 + k, seed + 1) * 0.35) / per * Math.PI * 2, l = r * (0.82 + 0.36 * hash(t * 13 + k, seed + 2)), yy = y + (hash(t * 7 + k, seed + 3) - 0.5) * h * 0.02;
        const place = (g: G) => at(g, x, yy, z, 0, a, 0, l);
        bin.add(needle, place(bough(seg, 0.36, 0)), greens[(t + k) % 4]);
        if (hash(t * 5 + k, seed + 4) > (det > 0 ? 0.14 : 0.4)) bin.add(S, place(bough(seg, 0.2 + 0.07 * hash(k, t), 0.05, 0.86)), t % 3 ? '#e4e9ff' : '#f6f7ff');
      }
    }
    bin.add(needle, at(cyl(h * 0.02, 0, h * 0.07, 7), x, y0 + h * 0.94, z), greens[1]);
    bin.add(S, at(cyl(h * 0.011, 0, h * 0.035, 7), x, y0 + h * 0.985, z), '#ffffff');
  };
  spruce(17.4, 1.2, 11.5, 2, 1); spruce(19.6, 5.2, 7.2, 2, 2); spruce(16.4, 6.6, 3.2, 1, 3); spruce(20.5, -3, 13.5, 1, 4); spruce(23.5, 3, 9, 1, 5);
  spruce(-3.6, -3.2, 5.6, 2, 6); spruce(-6.4, -1.5, 3.8, 1, 7); spruce(-9.5, -7, 6.4, 1, 8); spruce(-13.5, 2.5, 4.2, 1, 9); spruce(-1.7, -6, 4.4, 1, 10);
  spruce(-10.2, 17.2, 8, 1, 11);
  for (let i = 0; i < 26; i++) {
    const x = i < 13 ? -32 + i * 2.5 : i < 18 ? 0 + (i - 13) * 4 : 19 + (i - 18) * 2.6, z = -13 - 9 * hash(i, 71);
    spruce(x, z, 3.4 + 2.8 * hash(i, 72) + (x > 16 ? 4 : 0), 0, 20 + i);
  }
  // the near bough reaching into the top left of the first lens
  {
    const C = (x: number, y: number, d: number) => fromLens(x, y, d).toArray() as V3;
    const limbs: V3[][] = [
      [C(-1.45, 1.12, 3.4), C(-1.12, 0.93, 3.2), C(-0.92, 0.86, 3.1), C(-0.7, 0.76, 3.0)],
      [C(-1.12, 0.93, 3.2), C(-1.0, 0.76, 3.3), C(-0.9, 0.6, 3.35)],
      [C(-1.3, 1.0, 3.3), C(-1.14, 0.72, 3.1), C(-1.02, 0.55, 3.05)],
    ];
    limbs.forEach((l, n) => {
      bin.add(timber, tube(l, 0.02 - n * 0.004, 6), '#5a3c44');
      const c = new THREE.CatmullRomCurve3(l.map(p => V(...p)));
      for (let i = 0; i < 30; i++) {
        const u = i / 30, p = c.getPointAt(u), t = c.getTangentAt(u), a = Math.atan2(-t.z, t.x) + (i % 2 ? 1 : -1) * (0.8 + 0.5 * hash(i, n));
        const l2 = 0.24 * (1 - u * 0.6) + 0.05 * hash(i, n + 3), tiltz = (hash(i, n + 5) - 0.5) * 0.7;
        bin.add(needle, at(bough(7, 0.17, 0), p.x, p.y, p.z, 0, a, tiltz, l2), greens[i % 4]);
        if (i % 2 === 0) bin.add(S, at(bough(6, 0.12, 0.09, 0.8), p.x, p.y, p.z, 0, a, tiltz, l2), '#e8ecff');
        for (let k = 0; k < 4; k++) bin.add(needle, at(new THREE.ConeGeometry(0.004, 0.09, 3), p.x + (hash(i * 4 + k, n) - 0.5) * 0.07, p.y - 0.035, p.z + (hash(i * 4 + k, n + 1) - 0.5) * 0.07, 0, 0, (hash(k, i) - 0.5) * 1.4 + Math.PI), greens[k]);
      }
      bin.add(S, snowLoft(l.map(p => [p[0], p[1] + 0.012, p[2]] as V3), 0.075, 0.05, 280 + n, 0.5), '#eef0ff');
    });
  }

  // ------------------------------------------------------------ sky, moon, stars, mountains
  const sky = selfLit('ext_sky', { fog: false });
  const skyCol = (e: number) => {
    const stops: [number, string][] = [[-0.1, '#7a6cc8'], [0.02, '#b07ac0'], [0.07, '#8a6cc4'], [0.16, '#5656b0'], [0.3, '#35408c'], [0.55, '#1f2a66'], [1.0, '#121a48']];
    let i = 0; while (i < stops.length - 2 && e > stops[i + 1][0]) i++;
    return new THREE.Color(stops[i][1]).lerp(new THREE.Color(stops[i + 1][1]), Math.max(0, Math.min(1, (e - stops[i][0]) / (stops[i + 1][0] - stops[i][0]))));
  };
  const O = V(3, 0, 8);
  bin.add(sky, grid(48, 30, (u, v) => {
    const a = -u * Math.PI * 2, e = -0.12 + v * (Math.PI / 2 + 0.1);
    return V(O.x + Math.cos(a) * Math.cos(e) * 92, Math.sin(e) * 92, O.z + Math.sin(a) * Math.cos(e) * 92);
  }, (u, v, p) => skyCol(p.y / 92 + 0.025 * (vnoise(p.x / 22, p.y / 5, 33) - 0.5))));
  bin.shadow(sky, false, false);
  const stars = selfLit('ext_stars', { fog: false }); stars.emissiveIntensity = 1.5;
  for (let i = 0; i < 380; i++) {
    const a = -Math.PI * (0.02 + 0.96 * hash(i, 81)), e = 0.12 + 1.1 * hash(i, 82) ** 1.5;
    const s = 0.05 + 0.13 * hash(i, 83) ** 4;
    bin.add(stars, new THREE.OctahedronGeometry(s, 0).translate(O.x + Math.cos(a) * Math.cos(e) * 88, Math.sin(e) * 88, O.z + Math.sin(a) * Math.cos(e) * 88), ['#c8d0ff', '#ffffff', '#ffe6c8'][i % 3]);
  }
  bin.shadow(stars, false, false);
  {
    const m = fromLens(0.82, 0.8, 80), moon = new THREE.Shape();
    moon.absarc(0, 0, 1.6, -Math.PI / 2, Math.PI / 2, false);
    moon.quadraticCurveTo(2.0, 0, 0, -1.6);
    const g = new THREE.ShapeGeometry(moon, 40); g.lookAt(LENS.p.clone().sub(m)); g.translate(m.x, m.y, m.z);
    bin.add(stars, g, '#fff2d8');
    const halo = new THREE.Sprite(soft('ext_halo', '#8a96ff', 0.35, true)); halo.position.copy(m).add(V(0.8, 0, 0)); halo.scale.set(11, 11, 1); root.add(halo);
  }
  // three ridges: each a band from the valley up to a jagged crest, snow on the high faces with the last light
  const range = selfLit('ext_range', { fog: false });
  range.side = THREE.DoubleSide;
  sky.side = THREE.DoubleSide;
  const ridge = (dist: number, base: number, amp: number, seed: number, low: string, mid: string, cap: string) => {
    const crest = (a: number) => base + amp * (Math.max(0, vnoise(a * 7, seed, seed) - 0.15) * 0.95 + Math.abs(vnoise(a * 19, seed + 3, seed) - 0.5) * 0.55 + vnoise(a * 61, 2, seed) * 0.1);
    const nu = 130, lowC = new THREE.Color(low), midC = new THREE.Color(mid), capC = new THREE.Color(cap);
    bin.add(range, grid(nu, 8, (u, v) => {
      const a = -Math.PI * (-0.12 + 1.24 * u), h = crest(a);
      const d = dist + (1 - v) * 4;
      return V(O.x + Math.cos(a) * d, -2 + (h + 2) * v, O.z + Math.sin(a) * d);
    }, (u, v, p) => {
      const a = -Math.PI * (-0.12 + 1.24 * u), h = crest(a), slope = crest(a - 0.012) - h;
      const depth = h - p.y, jag = vnoise(a * 90, p.y * 0.9, seed + 9) * 2.6 + vnoise(a * 33, p.y * 0.35, seed + 8) * 2;
      const snowy = depth + jag < amp * 0.36 + 1.2 && h > base + amp * 0.22;
      const c = lowC.clone().lerp(midC, smooth((p.y - 1) / (base + amp * 0.5)));
      if (snowy) c.copy(capC).lerp(midC, slope > 0 ? 0.62 : 0.05);
      return c;
    }));
  };
  ridge(84, 9, 11, 5, '#7468bc', '#4a4a96', '#e8b4cc');
  ridge(70, 5, 8, 11, '#66599f', '#383a80', '#aaa2dc');
  ridge(55, 2.2, 4.2, 17, '#4c4488', '#262a62', '#6e70ac');
  bin.shadow(range, false, false);
  bin.shadow(bulbs, false, false); bin.shadow(lamps, false, false); bin.shadow(ice, false, true); bin.shadow(paneM, false, false);
  bin.flush(root);

  // ------------------------------------------------------------ light spill on the snow and halos
  const spill = (name: string, cx: number, cz: number, w: number, d: number, col: string, k: number) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(col), emissiveIntensity: k, alphaMap: canvasTex('ext_spill', 128, 128, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
      const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#777'); gr.addColorStop(1, '#000');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }, { srgb: false }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, roughness: 1 });
    m.name = name;
    const g = new THREE.PlaneGeometry(w, d, 24, 24); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, ground(x, z) + 0.03, z); }
    const me = new THREE.Mesh(g, m); root.add(me); return m;
  };
  const spill3 = spill('ext_spill3', 10, 2.0, 4.6, 4.4, '#ff9c40', 0.22);
  spill('ext_spilld', 4.4, 4.2, 3.8, 3.2, '#ff9c40', 0.14);
  const spillA = spill('ext_spilla', 13.4, 1.7, 2.6, 3.2, '#ff9c40', 0.16);
  const spillB = spill('ext_spillb', 1.4, 1.8, 2.6, 3.4, '#ff9c40', 0.16);
  const halo = (x: number, y: number, z: number, s: number, o: number, key: string, col = '#ff9a3c') => { const h = new THREE.Sprite(soft(key, col, o, true)); h.position.set(x, y, z); h.scale.set(s, s, 1); root.add(h); };
  halo(3.42, 2.22, 0.35, 1.1, 0.4, 'ext_h1');
  for (const [x, z] of lanternAt) halo(x, ground(x, z) + 0.66, z, 0.9, 0.32, 'ext_h2');

  // ------------------------------------------------------------ what moves: smoke and falling snow
  const smoke = puffs('ext_smoke', 18, '#8f88c8', 0.55, 0.34); root.add(smoke);
  const flakes = puffs('ext_flakes', 720, '#e8ecff', 0.95, 0.9); root.add(flakes);
  const update = (s: Record<string, number>) => {
    const t = s.t ?? 0;
    for (let i = 0; i < 18; i++) {
      const u = (t * 0.09 + i / 18) % 1;
      put(smoke, i, chx + 0.15 + u * u * 2.6 + Math.sin(u * 7 + i) * 0.22 * u, 16.55 + u * 3.6, chz + Math.cos(i * 2.3) * 0.2 * u, (0.35 + 1.5 * u) * Math.min(1, u * 8) * (1 - smooth((u - 0.7) / 0.3)));
    }
    for (let i = 0; i < 720; i++) {
      const layer = i < 90 ? 0 : i < 330 ? 1 : 2;   // near, middle, far
      const x0 = layer === 0 ? -8 + hash(i, 91) * 18 : layer === 1 ? -14 + hash(i, 91) * 34 : -24 + hash(i, 91) * 56;
      const z0 = layer === 0 ? 9 + hash(i, 92) * 8 : layer === 1 ? 1.6 + hash(i, 92) * 8 : -12 + hash(i, 92) * 14;
      const H = layer === 0 ? 8 : 17, v = 0.4 + 0.35 * hash(i, 93);
      const y = H * (1 - ((t * v / H + hash(i, 94)) % 1)) - 0.3;
      const x = x0 + Math.sin(t * (0.6 + hash(i, 95)) + i) * 0.22 + t * 0.12, z = z0 + Math.cos(t * 0.7 + i * 1.7) * 0.15;
      const hidden = z < 0.4 && x > -0.5 && x < 15.5 && y < roofY(x) + 0.5;
      put(flakes, i, x, y, z, hidden ? 0 : (layer === 0 ? 0.028 : layer === 1 ? 0.036 : 0.06) * (0.6 + 0.8 * hash(i, 96)));
    }
    smoke.instanceMatrix.needsUpdate = true; flakes.instanceMatrix.needsUpdate = true;
    ['win1', 'win2', 'win3'].forEach((k, i) => {
      const u = s[k] ?? 1;
      roomMats[i].room.emissiveIntensity = 0.1 + 0.95 * u;
      roomMats[i].lamp.emissiveIntensity = 0.12 + 1.5 * u;
      if (i === 1) boardM.emissiveIntensity = 0.08 + 0.62 * u;
      if (i === 2) spill3.emissiveIntensity = 0.03 + 0.2 * u;
    });
    const all = s.all ?? 1;
    paneM.emissiveIntensity = 0.12 + 1.0 * all;
    spillA.emissiveIntensity = spillB.emissiveIntensity = 0.02 + 0.15 * all;
  };
  update({ t: 0 });

  const n = count(root);
  console.log(`exterior: ${n.tris} triangles, ${n.calls} draw calls`);

  const inY = 3.95;
  const marks: Record<string, V3> = {
    porch: [4.4, 0.45, 1.6], in1: [4.0, inY, -0.9], in2: [10.0, inY, -0.9], in3: [10.0, 0.75, -0.9],
    seat1: [3.95, inY, -0.98], seat2: [10.12, inY, -0.98], win1: [4.0, 5.2, 0], win2: [10.0, 5.2, 0], win3: [10.0, 2.0, 0],
  };
  [1, 2, 3, 4, 5].forEach((k, i) => { marks['path' + i] = [PATH[k][0], 0, PATH[k][1]]; });

  return {
    root,
    lights: [
      { id: 'porch', pos: [4.4, 3.02, 1.95], col: '#ffb25c', i: 26, target: [4.3, 0, 2.5], angle: 1.3, pen: 0.8, shadow: true, rim: 2.2 },
      { id: 'windows', pos: [8.6, 3.2, 4.2], col: '#ff9e50', i: 38, rim: 1.6 },
      { id: 'sky', pos: [-16, 22, 20], col: '#8494ff', i: 900, rim: 1.0 },
    ],
    pal: { bg: '#35408c', hemiTop: '#4A5CC8', hemiBot: '#2A2150', hemi: 0.75, amb: '#A9B4F0', ambI: 0.16, level: 0.95, expo: 1, bloom: 0.55, fog: '#5a54a8', fogNear: 38, fogFar: 150 },
    marks,
    update,
  };
};
export default build;
