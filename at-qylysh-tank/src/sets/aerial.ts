// The land from high above at the last light (second half of s05): a painted model of fields, river, woods, hamlets and balkas, and the story in it:
// people and carts in the middle, two armoured columns that close a ring round them, a red-gold line on the ground. 1 unit = 10 m.
// state: t (s: water, clouds, dust, the uneasy crowd), ring 0..1 (heads of the columns along their ways; 1 = closed), line 0..1 (the line draws itself
// up to the heads), shut 0..1 (one pulse of light runs once round the ring), night 0..1 (the sun goes, windows and fires stay), cloud 0..1 (thin sheets and their shadows).
// marks: men, smoke0..smoke7 (for the engine's smoke columns), hamlet0..7, bridge0.., meetA, meetB (where the ends of the ring meet).
// The lens: p about (0, 230, 80), l (0, 0, 0), fov 60, far 900, near 5 (up = -z comes from the tilt). The set lights and hazes itself (its own materials,
// no fog, no shadow lamp), so any chapter's pal and lights may be laid on it.
import * as THREE from 'three';
import type { SetBuilder, State, V3 } from '../types';
import { at, box, clamp, cyl, hash, lerp, merge, rng, smooth } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import { loadTex } from '../engine/assets';
import { distLine, fbm, path, spline, vnoise, type P2 } from '../lib/land/noise';
import { CH, sunAt } from '../film/looks';
import fieldsUrl from '../../assets/tex/fields.jpg';

const SUN = new THREE.Vector3(...CH.sunset.sun).normalize();
const AWAY: P2 = [-SUN.x / Math.hypot(SUN.x, SUN.z), -SUN.z / Math.hypot(SUN.x, SUN.z)];    // shadows run this way
const SLEN = 4.2;                                                                             // shadow length per unit of height (painted: a little shorter than true)
// the painted ground covers this rectangle; outside it the picture mirrors itself
const X0 = -170, Z0 = -290, TW = 340, TD = 460, TEX_W = 3072, TEX_H = 4096;

// ---------------------------------------------------------------- the plan of the land
const wig = (l: P2[], amp: number, per: number): P2[] => l.map((p, i) => {
  const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const k = amp * Math.sin(i * 2 / per + 1.3 * Math.sin(i * 0.73 / per)); return [p[0] - (b[1] - a[1]) / d * k, p[1] + (b[0] - a[0]) / d * k];
});
const RIVER = wig(spline([[190, -250], [95, -158], [60, -118], [18, -94], [-28, -82], [-60, -88], [-82, -62], [-72, -24], [-80, 10], [-66, 44], [-84, 80], [-108, 108], [-190, 150]], 2), 2.6, 9);
const OXBOWS: [number, number, number, number, number][] = [[-91, -52, 6.5, 1.4, 4.4], [-60, 24, 5, 3.6, 4.2], [-64, -70, 5.5, 5.2, 4], [46, -92, 6, 0.2, 3.8], [-97, 68, 7, 2.2, 4.6]];
const ROADS: P2[][] = [
  [[-190, 34], [-110, 8], [-74, 3], [-48, 16], [-12, 9], [20, -5], [60, -24], [110, -32], [190, -62]],
  [[-26, -300], [-8, -152], [6, -94], [1, -44], [10, 0], [30, 40], [27, 90], [42, 190]],
  [[-98, -34], [-55, -110], [-28, -128], [10, -122], [46, -140], [120, -150]],
  [[-190, 70], [-108, 58], [-56, 66], [-24, 82], [20, 96], [72, 94], [120, 60], [190, 55]],
  [[66, -64], [80, -20], [70, 36], [72, 94]],
].map(r => spline(r as P2[], 3));
const BALKAS: P2[][] = [
  [[66, 82], [46, 70], [30, 58], [16, 52], [13, 38], [20, 28]], [[46, 70], [44, 52], [52, 40]],
  [[-62, 92], [-42, 74], [-30, 56], [-34, 42], [-26, 30]], [[-30, 56], [-16, 58], [-6, 66]],
  [[150, -28], [104, -48], [80, -42], [62, -34]], [[-150, -60], [-118, -52], [-98, -66]],
].map(r => wig(spline(r as P2[], 2), 1.2, 3));
const HAMLETS: [number, number, number][] = [[24, -68, 30], [-24, 82, 34], [68, -66, 24], [-57, 64, 26], [72, 94, 30], [-30, -127, 24], [46, -141, 22], [-102, -32, 24]];
const WOODS: [number, number, number, number][] = [[64, 14, 9, 15], [-44, 112, 17, 10], [-44, -128, 12, 14], [30, -128, 16, 9], [58, -104, 9, 13], [-62, -46, 6, 9], [34, 104, 13, 8], [-70, 12, 5, 12],[-106, -108, 30, 24], [84, -106, 26, 22], [98, 4, 20, 44], [-108, 28, 18, 30], [-48, 132, 36, 17], [58, 70, 9, 12], [18, -192, 54, 30], [-84, -196, 40, 32],
  [134, 100, 36, 60], [-150, 104, 30, 48], [126, -170, 40, 40], [-140, -170, 26, 56], [30, 140, 26, 16], [-90, 180, 50, 24], [100, 175, 50, 30], [-25, -240, 60, 24], [110, -240, 50, 30]];
/** the ring the columns close: radius by angle, the same for both so that their ends meet */
const ringR = (a: number) => 45 + 2.4 * Math.sin(3 * a + 1) + 1.3 * Math.sin(5 * a);
const onRing = (a: number, off = 0): P2 => [Math.cos(a) * (ringR(a) - off), Math.sin(a) * (ringR(a) - off)];
function columnWay(side: number) {
  const way: P2[] = side === 0 ? [[-72, -136], [-64, -102], [-56, -70], [-49, -32], onRing(Math.PI, 0)] : [[66, 134], [56, 100], [52, 66], [48, 32], onRing(0, 0)];
  const lead = spline(way, 3), a0 = side === 0 ? Math.PI : 0;
  const arc: P2[] = []; for (let i = 1; i <= 60; i++) arc.push(onRing(a0 - Math.PI * i / 60));
  const full = path([...lead, ...arc]), entry = path(lead).total;
  return { ...full, entry, a0 };
}
const COL = [columnWay(0), columnWay(1)];

// ---------------------------------------------------------------- height
const STEP = 1.5, GX0 = -180, GX1 = 180, GZ0 = -300, GZ1 = 180, NX = Math.round((GX1 - GX0) / STEP) + 1, NZ = Math.round((GZ1 - GZ0) / STEP) + 1;
const riverHalf = (z: number) => 2.3 + 1.3 * vnoise(z * 0.05, 3);
function rawHeight(x: number, z: number) {
  const dr = distLine(x, z, RIVER);
  let h = Math.max(0, fbm(x / 62 + 3.1, z / 62 + 8.7, 3, 5) - 0.36) * 17 + Math.max(0, fbm(x / 24, z / 24, 2, 9) - 0.4) * 3.2;
  h *= 1 - 0.55 * smooth((60 - Math.hypot(x, z)) / 30);                        // the middle is calmer, so that the ring reads
  h = 0.25 * smooth(dr / 8) + h * smooth((dr - 6) / 22);
  for (const b of BALKAS) { const d = distLine(x, z, b); if (d < 6) h -= (1 - smooth((d - 0.6) / 3.6)) * 2.3; }
  const hw = riverHalf(z);
  if (dr < hw + 1.5) h = lerp(-0.85, h, smooth((dr - hw * 0.4) / (hw * 0.6 + 1.5)));
  return h;
}

// ---------------------------------------------------------------- things that stand (placed once, painted shadows)
interface Thing { x: number; z: number; r: number; h: number; col: string; yaw?: number; w?: number; d?: number }
function place() {
  const r = rng(41), trees: Thing[] = [], poplars: Thing[] = [], houses: (Thing & { wall: string })[] = [], yards: [number, number, number][] = [];
  const free = (x: number, z: number, m: number) => distLine(x, z, RIVER) > riverHalf(z) + m * 0.8 && ROADS.every(q => distLine(x, z, q) > m) && COL.every(c => distLine(x, z, c.line) > m + 2.2) && BALKAS.every(q => distLine(x, z, q) > m * 0.7);
  const greens = ['#3f5a22', '#4e6826', '#5f7528', '#35502a', '#6e7628', '#7c6c24', '#445e30'];
  const crown = (x: number, z: number, k = 1) => trees.push({ x, z, r: (0.55 + r() * 0.45) * k, h: (0.9 + r() * 0.7) * k, col: greens[(r() * greens.length) | 0] });
  // hamlets: a street or two of whitewashed houses with gardens and orchards
  HAMLETS.forEach(([hx, hz, n], hi) => {
    const a = r() * 3.14, c = Math.cos(a), s = Math.sin(a), mine: [number, number][] = [];
    for (let tries = 0; mine.length < n && tries < n * 14; tries++) {
      const row = ((r() * 4) | 0) - 1.5, u = (r() - 0.5) * (14 + n * 0.45), v = row * 4.6 + (r() - 0.5) * 1.6, x = hx + c * u - s * v, z = hz + s * u + c * v;
      if (mine.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.5) || !free(x, z, 1.4)) continue;
      mine.push([x, z]);
      const roof = ['#c9963e', '#b77c34', '#a8482e', '#8f5a3a', '#cfa552', '#77808a', '#b85a34'][(r() * 7) | 0];
      houses.push({ x, z, r: 0, h: 0.95 + r() * 0.3, col: roof, wall: r() < 0.75 ? '#f3e6d0' : '#c99a72', yaw: -a + (r() < 0.25 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.2, w: 1.55 + r() * 0.7, d: 0.95 + r() * 0.3 });
      if (r() < 0.6) yards.push([x + (r() - 0.5) * 3, z + 1.7 + r(), -a]);
      for (let k = 0; k < 3; k++) if (r() < 0.55) { const tx = x + (r() - 0.5) * 4, tz = z + (r() - 0.5) * 4; if (free(tx, tz, 0.8)) crown(tx, tz, 0.75); }
    }
    // an orchard in rows beside the street
    const ox = hx + c * (10 + n * 0.25) * (hi % 2 ? 1 : -1), oz = hz + s * (10 + n * 0.25) * (hi % 2 ? 1 : -1);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const u = (i - 2.5) * 1.8, v = (j - 2) * 1.8, x = ox + c * u - s * v, z = oz + s * u + c * v; if (free(x, z, 0.8)) trees.push({ x, z, r: 0.52, h: 0.8, col: r() < 0.2 ? '#8a7a2a' : '#5c7a2c' }); }
  });
  // woods: irregular blobs of crowns
  for (const [cx, cz, rx, rz] of WOODS) {
    for (let x = cx - rx; x <= cx + rx; x += 1.35) for (let z = cz - rz; z <= cz + rz; z += 1.35) {
      const px = x + (r() - 0.5) * 1.1, pz = z + (r() - 0.5) * 1.1, e = Math.hypot((px - cx) / rx, (pz - cz) / rz) + (fbm(px / 9, pz / 9, 2, 3) - 0.5) * 1.1;
      if (e < 0.86 && free(px, pz, 1.2) && !HAMLETS.some(h => Math.hypot(px - h[0], pz - h[1]) < 13) && px > GX0 && px < GX1 && pz > GZ0 && pz < GZ1) crown(px, pz, 1.05);
    }
  }
  // copses, bushes in the balkas, willows along the water
  for (let i = 0; i < 150; i++) {
    const cx = GX0 + r() * (GX1 - GX0), cz = -230 + r() * 390, inside = Math.hypot(cx, cz) < 40; if (inside && r() < 0.8) continue;
    const n = inside ? 3 + r() * 5 : 4 + r() * 16; for (let k = 0; k < n; k++) { const x = cx + (r() - 0.5) * 6, z = cz + (r() - 0.5) * 5; if (free(x, z, 1)) crown(x, z, 0.8); }
  }
  for (const b of BALKAS) for (let i = 0; i < b.length; i++) for (let k = 0; k < 2; k++) if (r() < 0.55) crown(b[i][0] + (r() - 0.5) * 2.4, b[i][1] + (r() - 0.5) * 2.4, 0.55);
  for (let i = 0; i < RIVER.length; i++) for (let k = 0; k < 2; k++) {
    if (vnoise(i * 0.09 + k * 7, 2) < 0.52) continue;
    const [x, z] = RIVER[i], side = k ? 1 : -1, x2 = x + side * (riverHalf(z) + 1.3 + r() * 2.4), z2 = z + (r() - 0.5) * 3;
    if (x2 > GX0 && x2 < GX1 && z2 > GZ0 && z2 < GZ1 && distLine(x2, z2, RIVER) > riverHalf(z2) + 0.8 && ROADS.every(q => distLine(x2, z2, q) > 1.5) && COL.every(c => distLine(x2, z2, c.line) > 3.5)) trees.push({ x: x2, z: z2, r: 0.6 + r() * 0.5, h: 0.9 + r() * 0.5, col: r() < 0.5 ? '#7a8a3a' : '#5a7430' });
  }
  // rows of poplars beside the roads
  const rows: [number, number, number, number][] = [[0, 30, 112, 1], [0, 168, 214, -1], [1, 150, 225, 1], [1, 318, 372, -1], [3, 120, 205, -1], [3, 232, 300, 1], [4, 20, 90, 1], [2, 40, 100, 1]];
  for (const [ri, a, b, side] of rows) { const p = path(ROADS[ri]); for (let s = a; s < Math.min(b, p.total); s += 2.5) { const q = p.at(s), x = q.x - q.dz * 1.5 * side, z = q.z + q.dx * 1.5 * side; if (distLine(x, z, RIVER) > 5 && COL.every(c => distLine(x, z, c.line) > 3.2)) poplars.push({ x, z, r: 0.34 + r() * 0.1, h: 2.3 + r() * 0.8, col: r() < 0.3 ? '#56662a' : '#2f4a2a' }); } }
  return { trees, poplars, houses, yards };
}

// ---------------------------------------------------------------- the painted ground
const CROPS = ['#4f7a40', '#668c3a', '#97a040', '#c8a44a', '#dcc266', '#a8854a', '#7e5446', '#63424a', '#4c3a42', '#96764e', '#bba866', '#5c8250', '#a87468', '#80684e', '#c4ae4e', '#3f6436', '#7c9050', '#47704a'];
type Burnt = [number, number, number];
function paintGround(g: CanvasRenderingContext2D, things: ReturnType<typeof place>, craters: Burnt[], burnt: Burnt[]) {
  const W = g.canvas.width, H = g.canvas.height, S = W / TW, X = (x: number) => (x - X0) * S, Y = (z: number) => (z - Z0) * (H / TD), r = rng(5);
  const poly = (p: P2[]) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath(); };
  const line = (p: P2[], w: number, col: string, dash?: number[]) => { g.strokeStyle = col; g.lineWidth = w * S; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash?.map(d => d * S) ?? []); g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.stroke(); g.setLineDash([]); };
  const blob = (x: number, z: number, rx: number, rz: number, col: string, soft = 1) => {
    g.save(); g.translate(X(x), Y(z)); g.scale(rx * S, rz * S);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, col); gr.addColorStop(1 - soft * 0.7, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  };
  g.fillStyle = '#8f8a44'; g.fillRect(0, 0, W, H);
  // fields: a jittered grid, turned differently in each district, many cells cut into narrow strips
  const CW = 17, CD = 15;
  const corner = (i: number, j: number): P2 => {
    const x = X0 - 20 + i * CW + (hash(i * 97 + j, 1) - 0.5) * CW * 0.55, z = Z0 - 20 + j * CD + (hash(i * 97 + j, 2) - 0.5) * CD * 0.6;
    return [x + (fbm(x / 80, z / 80, 2, 11) - 0.5) * 46, z + (fbm(x / 80 + 9, z / 80, 2, 12) - 0.5) * 46];
  };
  const mix = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const parcel = (q: P2[], col: string, plow: number) => {
    g.fillStyle = col; poly(q); g.fill();
    g.save(); poly(q); g.clip();
    const cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2, e = plow ? [q[1][0] - q[0][0], q[1][1] - q[0][1]] : [q[3][0] - q[0][0], q[3][1] - q[0][1]], l = Math.hypot(e[0], e[1]) || 1, dx = e[0] / l, dz = e[1] / l;
    const sp = 0.55 + r() * 0.65, R = 17;
    for (const [c, off, w] of [['rgba(58,30,44,0.20)', 0, 0.36], ['rgba(255,232,150,0.17)', 0.5, 0.26]] as [string, number, number][]) {
      g.strokeStyle = c; g.lineWidth = sp * w * S; g.beginPath();
      for (let o = -R; o < R; o += sp) { const px = cx - dz * (o + off * sp), pz = cz + dx * (o + off * sp); g.moveTo(X(px - dx * R), Y(pz - dz * R)); g.lineTo(X(px + dx * R), Y(pz + dz * R)); }
      g.stroke();
    }
    for (let k = 0; k < 3; k++) blob(cx + (r() - 0.5) * 12, cz + (r() - 0.5) * 12, 2 + r() * 6, 2 + r() * 5, r() < 0.5 ? 'rgba(255,220,120,0.16)' : 'rgba(50,40,60,0.16)');
    g.restore();
  };
  for (let i = 0; i * CW < TW + 40; i++) for (let j = 0; j * CD < TD + 40; j++) {
    const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    const kind = r(), base = CROPS[(r() * CROPS.length) | 0];
    if (kind < 0.45) {
      const n = 2 + ((r() * 4) | 0), across = r() < 0.5;
      for (let k = 0; k < n; k++) {
        const a = k / n, b = (k + 1) / n;
        const s = across ? [mix(q[0], q[1], a), mix(q[0], q[1], b), mix(q[3], q[2], b), mix(q[3], q[2], a)] : [mix(q[0], q[3], a), mix(q[1], q[2], a), mix(q[1], q[2], b), mix(q[0], q[3], b)];
        parcel(s, CROPS[(r() * CROPS.length) | 0], across ? 0 : 1); line([s[0], across ? s[3] : s[1]], 0.3, 'rgba(230,205,130,0.55)');
      }
    } else parcel(q, base, r() < 0.5 ? 0 : 1);
    line([q[3], q[0], q[1]], 0.6, r() < 0.3 ? 'rgba(58,66,30,0.8)' : 'rgba(214,188,116,0.6)');
    if (r() < 0.16) for (let k = 0; k < 26; k++) { const p = mix(q[0], q[1], k / 26); blob(p[0], p[1], 0.7, 0.6, 'rgba(48,62,26,0.85)', 0.6); }
  }
  // the meadows along the water, with pools
  line(RIVER, 24, 'rgba(96,120,44,0.35)'); line(RIVER, 15, 'rgba(78,112,42,0.6)'); line(RIVER, 10, 'rgba(58,94,44,0.75)');
  for (let i = 0; i < RIVER.length; i++) {
    const [x, z] = RIVER[i];
    if (r() < 0.6) blob(x + (r() - 0.5) * 20, z + (r() - 0.5) * 20, 0.8 + r() * 3, 0.6 + r() * 2, r() < 0.6 ? 'rgba(52,88,36,0.6)' : 'rgba(150,160,60,0.55)');
    if (r() < 0.09) blob(x + (r() < 0.5 ? -1 : 1) * (5 + r() * 5), z + (r() - 0.5) * 6, 0.6 + r() * 1.3, 0.4 + r(), 'rgba(150,170,205,0.9)', 0.3);
  }
  for (const [x, z, rad] of OXBOWS) { blob(x, z, rad * 1.5, rad * 1.2, 'rgba(58,92,44,0.85)', 0.7); }
  line(RIVER, 7.6, 'rgba(226,196,130,0.55)'); line(RIVER, 6, 'rgba(52,60,40,0.9)');
  // balkas: a dark lip, a shaded side, a green floor
  for (const b of BALKAS) {
    line(b, 6.4, 'rgba(150,104,62,0.55)'); line(b, 4.6, 'rgba(70,40,46,0.8)');
    line(b.map(([x, z]) => [x + 0.7, z + 0.9] as P2), 2.2, 'rgba(96,108,44,0.9)'); line(b.map(([x, z]) => [x - 0.9, z - 1.1] as P2), 0.9, 'rgba(255,196,120,0.55)');
  }
  // the middle: trodden pale pasture, so that the dark little figures read
  blob(0, 2, 40, 36, 'rgba(216,188,112,0.62)', 1); blob(-6, 8, 22, 18, 'rgba(226,200,128,0.55)', 1);
  for (let i = 0; i < 240; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 38; blob(Math.cos(a) * d, Math.sin(a) * d, 0.6 + r() * 2.6, 0.5 + r() * 2, r() < 0.5 ? 'rgba(116,108,48,0.45)' : 'rgba(240,215,150,0.45)'); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() * 36, x = Math.cos(a) * d, z = Math.sin(a) * d, b = r() * 6.28, l = 4 + r() * 14; line(spline([[x, z], [x + Math.cos(b) * l * 0.5 + r() * 3, z + Math.sin(b) * l * 0.5], [x + Math.cos(b) * l, z + Math.sin(b) * l]], 2), 0.25 + r() * 0.35, 'rgba(122,84,56,0.55)'); }
  // roads
  for (const p of ROADS) { line(p, 2.3, 'rgba(92,70,40,0.55)'); line(p, 1.45, '#d9b783'); line(p, 0.22, 'rgba(128,88,62,0.8)'); }
  for (const c of COL) { line(c.line, 3.4, 'rgba(120,86,54,0.28)'); line(c.line.map(([x, z]) => [x + 0.6, z] as P2), 0.3, 'rgba(96,62,46,0.45)'); line(c.line.map(([x, z]) => [x - 0.6, z] as P2), 0.3, 'rgba(96,62,46,0.45)'); }
  // yards and gardens
  for (const [hx, hz, n] of HAMLETS) blob(hx, hz, 8 + n * 0.22, 7 + n * 0.16, 'rgba(172,150,86,0.6)', 0.8);
  for (const [x, z, a] of things.yards) {
    g.save(); g.translate(X(x), Y(z)); g.rotate(a); const w = (1.4 + r()) * S, d = (1.1 + r() * 0.8) * S;
    g.fillStyle = r() < 0.5 ? '#5e4034' : '#5f7c34'; g.fillRect(-w / 2, -d / 2, w, d); g.strokeStyle = 'rgba(190,210,90,0.75)'; g.lineWidth = 0.12 * S;
    for (let k = -w / 2 + 3; k < w / 2; k += 0.3 * S) { g.beginPath(); g.moveTo(k, -d / 2); g.lineTo(k, d / 2); g.stroke(); }
    g.strokeStyle = 'rgba(70,44,40,0.8)'; g.strokeRect(-w / 2, -d / 2, w, d); g.restore();
  }
  // shell craters and burnt patches
  for (const [x, z, s] of burnt) { for (let k = 0; k < 26; k++) blob(x + (r() - 0.5) * s * 1.6, z + (r() - 0.5) * s * 1.2, s * (0.15 + r() * 0.4), s * (0.12 + r() * 0.3), 'rgba(40,24,30,0.72)'); }
  for (const [x, z, s] of craters) {
    for (let k = 0; k < 9; k++) { const a = r() * 6.28; line([[x + Math.cos(a) * s * 0.7, z + Math.sin(a) * s * 0.7], [x + Math.cos(a) * s * (1.3 + r()), z + Math.sin(a) * s * (1.3 + r())]], s * 0.2, 'rgba(96,66,48,0.45)'); }
    blob(x, z, s * 1.15, s * 1.05, 'rgba(172,128,88,0.9)', 0.4); blob(x, z, s * 0.72, s * 0.66, 'rgba(52,32,36,0.95)', 0.35); blob(x - AWAY[0] * s * 0.3, z - AWAY[1] * s * 0.3, s * 0.3, s * 0.26, 'rgba(255,196,128,0.55)');
  }
  // forest floor, then every shadow in one wash so that they never stack
  for (const t of things.trees) { g.fillStyle = 'rgba(44,56,28,0.7)'; g.beginPath(); g.arc(X(t.x), Y(t.z), t.r * 1.15 * S, 0, 7); g.fill(); }
  const sh = document.createElement('canvas'); sh.width = W >> 1; sh.height = H >> 1;
  const q = sh.getContext('2d')!; q.scale(0.5, 0.5); q.fillStyle = '#2c1a52';
  const ang = Math.atan2(AWAY[1], AWAY[0]);
  const shadow = (x: number, z: number, rad: number, h: number) => {
    const l = h * SLEN, cx = x + AWAY[0] * l * 0.5, cz = z + AWAY[1] * l * 0.5;
    q.beginPath(); q.ellipse(X(cx), Y(cz), (l * 0.5 + rad * 0.7) * S, rad * S * 0.82, ang, 0, 7); q.fill();
  };
  for (const t of things.trees) shadow(t.x, t.z, t.r, t.h * 0.75);
  for (const t of things.poplars) shadow(t.x, t.z, t.r * 1.05, t.h);
  for (const t of things.houses) shadow(t.x, t.z, t.w! * 0.42, t.h * 0.8);
  g.globalAlpha = 0.6; g.drawImage(sh, 0, 0, W, H); g.globalAlpha = 1;
}

// ---------------------------------------------------------------- shaders
const U = {
  uT: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 0.6 }, uSun: { value: SUN.clone() }, uHead: { value: new THREE.Vector2() }, uFrom: { value: new THREE.Vector2() },
  uLine: { value: 0 }, uShut: { value: 0 },
};
// the light of the model: violet shade, apricot sun, both sink to blue at night; a warm haze toward the far (upper) end
const LIGHT = `uniform float uT, uNight, uCloud; uniform vec3 uSun;
  vec3 amb(){ return mix(vec3(0.34, 0.36, 0.68), vec3(0.11, 0.13, 0.36), uNight); }
  vec3 sunC(){ return mix(mix(vec3(1.12, 0.84, 0.56), vec3(0.80, 0.34, 0.36), smoothstep(0.0, 0.55, uNight)), vec3(0.04, 0.05, 0.14), smoothstep(0.45, 1.0, uNight)); }
  vec3 haze(vec3 c, vec3 w){ float d = distance(w, cameraPosition); float k = smoothstep(190.0, 520.0, d) * 0.6 + 0.04;
    return mix(c, mix(vec3(0.62, 0.30, 0.30), vec3(0.055, 0.055, 0.17), uNight), k); }`;
const NOISE = `float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;

function groundMat(map: THREE.Texture, detail: THREE.Texture, cloud: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tMap: { value: map }, tDet: { value: detail }, tCl: { value: cloud } },
    vertexShader: `attribute float aVis; varying vec3 vW, vN; varying float vVis;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vVis = aVis; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHT} uniform sampler2D tMap, tDet, tCl; varying vec3 vW, vN; varying float vVis;
      void main(){
        vec2 uv = vec2((vW.x - (${X0}.0)) / ${TW}.0, 1.0 - (vW.z - (${Z0}.0)) / ${TD}.0);
        vec3 a = texture2D(tMap, uv).rgb;
        float det = texture2D(tDet, vW.xz / 37.0).g, det2 = texture2D(tDet, vW.xz / 11.0).g;
        a *= clamp(0.55 + 2.2 * det, 0.75, 1.3) * clamp(0.72 + 1.4 * det2, 0.85, 1.18);
        vec3 n = normalize(vN);
        float k = clamp(0.62 + 2.6 * (dot(n, uSun) - uSun.y), 0.0, 1.55) * vVis;
        float cl = texture2D(tCl, vW.xz / 260.0 + vec2(uT * 0.006, uT * 0.002)).a;
        k *= 1.0 - 0.5 * cl * uCloud;
        vec3 c = a * (amb() + sunC() * k);
        gl_FragColor = vec4(haze(c, vW), 1.0);
      }`,
  });
}
/** solids (crowns, houses, vehicles, figures): vertex colour x instance colour, one sun, violet fill, a lit edge */
const solidMat = () => new THREE.ShaderMaterial({
  uniforms: { ...U }, vertexColors: true,
  vertexShader: `varying vec3 vW, vN, vC;
    void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal; vC = color;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; mat3 m = mat3(instanceMatrix); n = m * (n / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC *= instanceColor;
      #endif
      vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(n); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${LIGHT} varying vec3 vW, vN, vC;
    void main(){ vec3 n = normalize(vN); float s = max(0.0, dot(n, uSun));
      float k = smoothstep(-0.05, 0.75, s) * 1.45 + max(0.0, n.y) * 0.28;
      vec3 c = vC * (amb() * (0.82 + 0.3 * n.y) + sunC() * k);
      gl_FragColor = vec4(haze(c, vW), 1.0); }`,
});

function waterMat(cloud: THREE.Texture, dim = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tCl: { value: cloud }, uDim: { value: dim } },
    vertexShader: `attribute float aSide; varying vec3 vW; varying float vS; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; vS = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: `${LIGHT} ${NOISE} uniform sampler2D tCl; uniform float uDim; varying vec3 vW; varying float vS;
      void main(){
        // the sky lies in it: violet-blue with bands of copper and pink cloud, brighter toward the sunset end
        float far = smoothstep(120.0, -170.0, vW.z);
        float c1 = vn(vW.xz * vec2(0.035, 0.09) + vec2(uT * 0.05, 0.0)), c2 = vn(vW.xz * 0.16 - vec2(0.0, uT * 0.08));
        vec3 sky = mix(vec3(0.10, 0.15, 0.48), vec3(0.82, 0.38, 0.32), smoothstep(0.30, 0.72, c1 + far * 0.3 - 0.12));
        sky = mix(sky, vec3(1.15, 0.70, 0.40), smoothstep(0.55, 0.9, c2 + far * 0.25 - 0.1) * 0.8);
        float rip = vn(vW.xz * vec2(0.9, 2.4) + vec2(uT * 0.7, uT * 0.4));
        float glint = smoothstep(0.74, 0.93, rip) * smoothstep(0.35, 0.8, vn(vW.xz * 0.12 + uT * 0.11));
        sky += vec3(2.2, 1.35, 0.6) * glint * (0.35 + 0.65 * far);
        sky *= mix(vec3(1.0), vec3(0.20, 0.24, 0.52), uNight);
        float bank = smoothstep(0.62, 1.0, abs(vS));
        sky *= uDim;
        sky = mix(sky, vec3(0.06, 0.05, 0.10), bank * (vS > 0.0 ? 0.75 : 0.45));
        gl_FragColor = vec4(haze(sky, vW), 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- the set
const build: SetBuilder = () => {
  const root = new THREE.Group();
  // height grid
  const H = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(GX0 + i * STEP, GZ0 + j * STEP);
  const ground = (x: number, z: number) => {
    const u = clamp((x - GX0) / STEP, 0, NX - 1.001), v = clamp((z - GZ0) / STEP, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b;
  };
  // long shadows of the hills: march toward the low sun
  const tan = SUN.y / Math.hypot(SUN.x, SUN.z) * 1.15;
  const visAt = (x: number, z: number) => {
    const h0 = ground(x, z) + 0.12; let v = 1;
    for (let d = 2; d < 46; d += 2.2) { const over = ground(x - AWAY[0] * d, z - AWAY[1] * d) - (h0 + d * tan); if (over > -0.25) v = Math.min(v, 1 - smooth((over + 0.25) / 0.9)); if (v <= 0) break; }
    return v;
  };

  const r = rng(77);
  const craters: Burnt[] = [], burnt: Burnt[] = [[-19, -16, 4.5], [25, 13, 3.6], [7, -31, 3.2], [-30, 23, 3], [12, 24, 2]];
  for (let i = 0; i < 110; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * (i < 80 ? 36 : 70), s = 0.45 + r() * r() * 1.5; craters.push([Math.cos(a) * d, Math.sin(a) * d, s]); }
  const things = place();
  const map = canvasTex('aerial:ground', TEX_W, TEX_H, g => paintGround(g, things, craters, burnt));
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.anisotropy = 8;
  const detail = loadTex(fieldsUrl, { repeat: true });
  const cloudTex = canvasTex('aerial:cloud', 512, 512, (g, rnd) => {
    // wisps: many soft ellipses gathered in a few drifts, wrapped so that the sheet tiles
    for (let c = 0; c < 11; c++) {
      const cx = rnd() * 512, cy = rnd() * 512;
      for (let i = 0; i < 46; i++) {
        const x = cx + (rnd() - 0.5) * 190, y = cy + (rnd() - 0.5) * 70, rx = 16 + rnd() * 50, ry = rx * (0.22 + rnd() * 0.3);
        for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
          g.save(); g.translate(x + dx, y + dy); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          gr.addColorStop(0, 'rgba(255,255,255,0.11)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
        }
      }
    }
  });

  // terrain: the fine grid, then a coarse apron that runs far past anything the lens can reach
  const gmat = groundMat(map, detail, cloudTex);
  const sheet = (xs: number[], zs: number[], skip: (x0: number, z0: number, x1: number, z1: number) => boolean, drop = 0) => {
    const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), vis = new Float32Array(nx * nz), ix: number[] = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = xs[i], z = zs[j], k = j * nx + i, inside = x >= GX0 && x <= GX1 && z >= GZ0 && z <= GZ1; pos.set([x, ground(x, z) - drop, z], k * 3); vis[k] = inside ? visAt(x, z) : 1; }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { if (skip(xs[i], zs[j], xs[i + 1], zs[j + 1])) continue; const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aVis', new THREE.BufferAttribute(vis, 1)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, gmat); root.add(m); return m;
  };
  sheet(Array.from({ length: NX }, (_, i) => GX0 + i * STEP), Array.from({ length: NZ }, (_, i) => GZ0 + i * STEP), () => false);
  const range = (a: number, b: number, s: number) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
  sheet(range(-540, 540, 12), range(-660, 420, 12), (x0, z0, x1, z1) => x0 >= GX0 && x1 <= GX1 && z0 >= GZ0 && z1 <= GZ1, 0.6);

  // water: the river and the ox-bows
  const water = waterMat(cloudTex), still = waterMat(cloudTex, 0.55);
  water.side = still.side = THREE.DoubleSide;
  const ribbon = (line: P2[], half: (p: P2, k: number) => number, y: (p: P2) => number, mat: THREE.Material = water) => {
    const pos: number[] = [], side: number[] = [], ix: number[] = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, w = half(p, i / (line.length - 1));
      pos.push(p[0] + nx * w, y(p), p[1] + nz * w, p[0] - nx * w, y(p), p[1] - nz * w); side.push(1, -1);
      if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat); root.add(m); return m;
  };
  ribbon(RIVER, p => riverHalf(p[1]), () => -0.18);
  for (const [x, z, rad, a0, arc] of OXBOWS) {
    const l: P2[] = []; for (let i = 0; i <= 22; i++) { const a = a0 + arc * i / 22; l.push([x + Math.cos(a) * rad, z + Math.sin(a) * rad * 0.7]); }
    let top = -9; for (const p of l) top = Math.max(top, ground(p[0], p[1]));
    ribbon(l, (_p, k) => 1.25 * Math.sin(Math.PI * clamp(k, 0.04, 0.96)) ** 0.6, p => Math.max(ground(p[0], p[1]), Math.min(top, 0.2)) + 0.12, still);
  }

  // ---------------- static things
  const solid = solidMat(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, sx: number, sy = sx, sz = sx) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(sx, sy, sz)));
  const inst = (geo: THREE.BufferGeometry, n: number, mat: THREE.Material = solid) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; root.add(m); return m; };
  const white = (g: THREE.BufferGeometry, col = '#ffffff') => merge([[g, col]]);
  // a crown is three lumps, so that it reads as foliage and not as a bead
  const lump = (x: number, y: number, z: number, s: number) => new THREE.IcosahedronGeometry(s, 0).translate(x, y, z);
  const crownGeo = (() => { const g = white(merge([lump(0, 0.62, 0, 0.82), lump(0.45, 0.4, 0.3, 0.6), lump(-0.45, 0.38, -0.22, 0.55)])); const p = g.attributes.position, n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { P.set(p.getX(i), p.getY(i) - 0.3, p.getZ(i)).normalize().lerp(S.set(n.getX(i), n.getY(i), n.getZ(i)), 0.45).normalize(); n.setXYZ(i, P.x, P.y, P.z); } return g; })();
  const trees = inst(crownGeo, things.trees.length);
  const vis = (x: number, z: number) => 0.45 + 0.55 * visAt(x, z);
  things.trees.forEach((t, i) => { put(trees, i, t.x, ground(t.x, t.z), t.z, hash(i, 3) * 6.3, t.r, t.h * 0.78, t.r); trees.setColorAt(i, C.set(t.col).multiplyScalar((0.85 + 0.4 * hash(i, 4)) * vis(t.x, t.z))); });
  const popl = inst(white(new THREE.SphereGeometry(1, 7, 6).translate(0, 1, 0)), things.poplars.length);
  things.poplars.forEach((t, i) => { put(popl, i, t.x, ground(t.x, t.z), t.z, 0, t.r, t.h * 0.5, t.r); popl.setColorAt(i, C.set(t.col).multiplyScalar(vis(t.x, t.z))); });
  // houses: white walls, a gable roof with overhang, a chimney
  const walls = inst(white(at(box(1, 0.55, 1), 0, 0.27, 0)), things.houses.length);
  const roofGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.62, 0.52); s.lineTo(0.62, 0.52); s.lineTo(0, 1.05); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1.12, bevelEnabled: false }); g.translate(0, 0, -0.56); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return merge([[g, '#ffffff'], [at(box(0.09, 0.4, 0.14), 0.22, 0.95, 0.12), '#8a7a7a']]); })();
  const roofs = inst(roofGeo, things.houses.length);
  things.houses.forEach((t, i) => { const y = ground(t.x, t.z) - 0.05, v = vis(t.x, t.z); put(walls, i, t.x, y, t.z, t.yaw!, t.w!, t.h, t.d!); put(roofs, i, t.x, y, t.z, t.yaw!, t.w!, t.h, t.d!); walls.setColorAt(i, C.set(t.wall).multiplyScalar(v)); roofs.setColorAt(i, C.set(t.col).multiplyScalar(v)); });
  // a church with a green dome in the biggest hamlet, ricks and haystacks in the fields
  {
    const g = merge([[at(box(2.2, 1.2, 1.4), 0, 0.6, 0), '#f6ead6'], [at(box(1, 2.4, 1), -1.4, 1.2, 0), '#f6ead6'], [at(new THREE.SphereGeometry(0.62, 10, 8), -1.4, 2.75, 0, 0, 0, 0, [1, 1.15, 1]), '#3f8a70'], [at(new THREE.ConeGeometry(0.1, 0.7, 6), -1.4, 3.7, 0), '#e8b848'], [at(box(2.3, 0.35, 1.5), 0, 1.35, 0), '#3f7a68']]);
    const m = new THREE.Mesh(g, solid); m.position.set(-19, ground(-19, 92), 92); m.rotation.y = 0.5; root.add(m);
    const rick = inst(white(at(new THREE.ConeGeometry(1, 1.3, 7), 0, 0.6, 0)), 90); let n = 0;
    for (let k = 0; k < 30; k++) { const cx = -110 + r() * 220, cz = -150 + r() * 280; if (Math.hypot(cx, cz) < 55 || distLine(cx, cz, RIVER) < 9) continue; for (let i = 0; i < 3 && n < 90; i++) { const x = cx + i * 2.1 + r(), z = cz + r() * 1.5; put(rick, n, x, ground(x, z), z, r() * 6, 0.55 + r() * 0.2); rick.setColorAt(n, C.set('#e2b554')); n++; } }
    rick.count = n;
  }
  // bridges where a road or the way of a column crosses the river
  const bridges: V3[] = [];
  for (const way of [ROADS[0], ROADS[1], COL[0].line]) {
    const p = path(way);
    for (let s = 0; s < p.total; s += 0.5) {
      const q = p.at(s); if (distLine(q.x, q.z, RIVER) > 0.5 || bridges.some(b => Math.hypot(b[0] - q.x, b[2] - q.z) < 14)) continue;
      const len = 10, g = merge([[box(len, 0.3, 2.1), '#c49a6a'], ...[-1, 1].map(k => [at(box(len, 0.22, 0.18), 0, 0.42, k * 1.02), '#8a5a3c'] as [THREE.BufferGeometry, string]),
        ...[-3, -1, 1, 3].map(k => [at(box(0.5, 1.1, 2.3), k, -0.5, 0), '#6a4a44'] as [THREE.BufferGeometry, string])]);
      const m = new THREE.Mesh(g, solid); m.position.set(q.x, 0.45, q.z); m.rotation.y = Math.atan2(-q.dz, q.dx); root.add(m); bridges.push([q.x, 0.6, q.z]); break;
    }
  }

  // ---------------- the columns
  const tankGeo = merge([
    [at(box(0.34, 0.34, 2.1), -0.42, 0.19, 0), '#3a3038'], [at(box(0.34, 0.34, 2.1), 0.42, 0.19, 0), '#3a3038'],
    [at(box(0.95, 0.34, 1.85), 0, 0.45, -0.04), '#56623e'], [at(box(0.8, 0.1, 0.5), 0, 0.58, 0.72, -0.35), '#6c7448'],
    [at(cyl(0.44, 0.34, 0.34, 8), 0, 0.62, -0.18), '#9aa066'], [at(box(0.14, 0.12, 1.25), 0, 0.8, 0.66), '#4e5640'], [at(cyl(0.14, 0.12, 0.1, 8), -0.12, 0.96, -0.3), '#565e44'],
  ]);
  const lorryGeo = merge([
    [at(box(0.86, 0.22, 2.0), 0, 0.36, 0), '#3e3440'], [at(box(0.82, 0.55, 0.52), 0, 0.72, 0.68), '#646e50'], [at(box(0.74, 0.3, 0.36), 0, 0.55, 1.08), '#59624a'],
    [at(box(0.96, 0.62, 1.25), 0, 0.8, -0.34), '#b69b72'], [at(cyl(0.48, 0.48, 1.25, 8), 0, 0, 0, Math.PI / 2, 0, 0, [1, 1, 0.45]), '#c4a87c'],
    ...[-1, 1].flatMap(k => [0.7, -0.65].map(z => [at(box(0.2, 0.34, 0.4), k * 0.45, 0.18, z), '#2c2430'] as [THREE.BufferGeometry, string])),
  ]);
  const NV = 42, GAP = 4.3;
  const isTank = (i: number) => i < 24 || i % 3 === 0;
  let nT = 0, nL = 0; for (let i = 0; i < NV; i++) isTank(i) ? nT++ : nL++;
  const tanks = inst(tankGeo, nT * 2), lorries = inst(lorryGeo, nL * 2);
  // flat soft shadows of everything that moves
  const shadowTex = canvasTex('aerial:blob', 128, 64, g => { g.save(); g.translate(64, 32); g.scale(2, 1); const q = g.createRadialGradient(0, 0, 6, 0, 0, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,0.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); g.restore(); });
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#1c0e40', map: shadowTex, transparent: true, depthWrite: false, opacity: 0.62, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const cast = (mesh: THREE.InstancedMesh, i: number, x: number, z: number, len: number, wide: number) => put(mesh, i, x - AWAY[0] * wide * 0.3, ground(x, z) + 0.1, z - AWAY[1] * wide * 0.3, Math.atan2(-AWAY[1], AWAY[0]), len, 1, wide);
  const vShadow = inst(shadowGeo, NV * 2, shadowMat);

  // dust: soft puffs, lit from the sun's side
  const PUFFS = 7, HEADP = 40, ND = NV * 2 * PUFFS + HEADP * 2;
  const puffGeo = new THREE.PlaneGeometry(2, 2), aA = new THREE.InstancedBufferAttribute(new Float32Array(ND * 2), 2); puffGeo.setAttribute('aA', aA);
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aA; varying vec2 vU, vA; varying vec3 vW;
      void main(){ vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); vU = position.xy; vA = aA; vW = c.xyz;
        vec4 v = viewMatrix * c; v.xy += position.xy * s; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `${LIGHT} ${NOISE} varying vec2 vU, vA; varying vec3 vW;
      void main(){ float d = length(vU); if (d > 1.0) discard;
        float n = vn(vU * 2.3 + vA.y * 37.0) * 0.65 + vn(vU * 5.1 + vA.y * 11.0) * 0.35;
        float a = vA.x * smoothstep(1.0, 0.25, d + (n - 0.5) * 0.9);
        float side = clamp(0.5 + dot(vU, normalize(vec2(uSun.x, -uSun.z))) * 0.9 + (n - 0.5), 0.0, 1.0);
        vec3 c = vec3(0.86, 0.62, 0.45) * (amb() * 1.05 + sunC() * side * 0.9);
        gl_FragColor = vec4(haze(c, vW), a); }`,
  });
  const dust = inst(puffGeo, ND, dustMat); dust.renderOrder = 5;

  // the line on the ground: a narrow hot core and a soft glow, additive
  const lineMat = new THREE.ShaderMaterial({
    uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aL; varying vec4 vL; void main(){ vL = aL; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uLine, uShut, uNight; uniform vec2 uHead, uFrom; varying vec4 vL;
      void main(){ // aL: arc length, side -1..1, which column, angle round the ring (turns)
        float head = vL.z < 0.5 ? uHead.x : uHead.y, from = vL.z < 0.5 ? uFrom.x : uFrom.y;
        float to = mix(from, head, uLine);
        if (vL.x > to + 0.6 || uLine <= 0.0) discard;
        float tail = smoothstep(from, from + 40.0, vL.x), y = abs(vL.y);
        // once the ring has nearly closed, the way they came goes out and only the ring is left
        float entry = vL.z < 0.5 ? ${COL[0].entry.toFixed(1)} : ${COL[1].entry.toFixed(1)};
        tail *= mix(1.0, smoothstep(entry - 12.0, entry + 1.0, vL.x), smoothstep(0.7, 0.92, head / ${COL[0].total.toFixed(1)}));
        float d0 = fract(vL.w - uShut); float pulse = uShut > 0.0 && uShut < 1.0 ? exp(-pow(min(d0, 1.0 - d0) * 9.0, 2.0)) : 0.0;
        float core = smoothstep(0.24, 0.08, y), glow = pow(max(0.0, 1.0 - y), 2.4 - 1.4 * pulse);
        float tip = smoothstep(16.0, 0.0, to - vL.x) * step(to, ${COL[0].total.toFixed(1)} - 1.5);
        float live = 0.88 + 0.12 * sin(vL.x * 0.5 - uT * 5.0);
        float closed = step(0.001, uShut) * 0.25 * min(1.0, uShut * 4.0);
        vec3 c = vec3(2.6, 1.05, 0.22) * core + vec3(0.85, 0.09, 0.03) * glow;
        c += (vec3(2.4, 1.6, 0.7) * core + vec3(1.0, 0.4, 0.1) * glow) * (tip * 1.1 + pulse * 3.5 + closed);
        float a = tail * smoothstep(to + 0.6, to - 0.6, vL.x) * min(1.0, uLine * 6.0);
        gl_FragColor = vec4(c * live * a * (1.0 + 0.25 * uNight), 1.0); }`,
  });
  COL.forEach((c, side) => {
    const pos: number[] = [], L: number[] = [], ix: number[] = [], start = c.entry - 90;
    let n = 0;
    for (let s = start; ; s += 1) {
      const e = Math.min(s, c.total), p = c.at(e), inward = 4.4;
      // inside the columns: toward the middle of the land
      const nx = -p.dz, nz = p.dx, k = nx * -p.x + nz * -p.z > 0 ? 1 : -1;
      const x = p.x + nx * k * inward, z = p.z + nz * k * inward;
      const ang = c.a0 - Math.PI * clamp((e - c.entry) / (c.total - c.entry)), turn = (((Math.PI - ang) / (2 * Math.PI)) % 1 + 1) % 1;
      for (const w of [-1, 1]) { const qx = x + nx * w * 2.1, qz = z + nz * w * 2.1; pos.push(qx, ground(qx, qz) + 0.55, qz); L.push(e, w, side, turn); }
      if (n) { const i = n * 2; ix.push(i - 2, i, i - 1, i - 1, i, i + 1); }
      n++; if (s >= c.total) break;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 4)); g.setIndex(ix);
    const m = new THREE.Mesh(g, lineMat); m.renderOrder = 3; m.frustumCulled = false; root.add(m);
  });

  // ---------------- the people in the middle
  const skin = '#d8a880';
  const manGeo = merge([[at(cyl(0.2, 0.13, 0.55, 5), 0, 0, 0), '#ffffff'], [at(new THREE.IcosahedronGeometry(0.15, 0), 0, 0.68, 0), skin]]);
  const horseGeo = merge([[at(box(0.34, 0.36, 0.95), 0, 0.52, 0), '#ffffff'], [at(box(0.18, 0.46, 0.22), 0, 0.76, 0.52, 0.55), '#ffffff'], [at(box(0.16, 0.18, 0.38), 0, 0.98, 0.74, 0.25), '#dddddd'], [at(box(0.08, 0.2, 0.28), 0, 0.55, -0.55, -0.6), '#555555'],
    ...[-0.12, 0.12].flatMap(x => [-0.34, 0.34].map(z => [at(box(0.09, 0.36, 0.1), x, 0.18, z), '#999999'] as [THREE.BufferGeometry, string]))]);
  const cartGeo = merge([[at(box(0.62, 0.26, 0.95), 0, 0.42, -0.2), '#a9784e'], [at(box(0.5, 0.22, 0.6), 0, 0.62, -0.24), '#e4d4ae'], ...[-1, 1].map(k => [at(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 8), k * 0.38, 0.28, -0.24, 0, 0, Math.PI / 2), '#4a3430'] as [THREE.BufferGeometry, string]),
    [at(box(0.28, 0.3, 0.72), 0, 0.44, 0.78), '#5a3a2c'], [at(box(0.15, 0.36, 0.18), 0, 0.66, 1.14, 0.5), '#5a3a2c']]);
  type Small = { kind: number; g: number; dx: number; dz: number; yaw: number; ph: number; col: string };
  const smalls: Small[] = [], groups: { x: number; z: number; yaw: number; ph: number }[] = [];
  const gr = rng(912);
  for (let k = 0; k < 26; k++) {
    let x = 0, z = 0;
    for (let t = 0; t < 40; t++) { const a = gr() * 6.28, d = Math.sqrt(gr()) * 30; x = Math.cos(a) * d; z = Math.sin(a) * d; if (groups.every(g => Math.hypot(g.x - x, g.z - z) > 8)) break; }
    groups.push({ x, z, yaw: gr() * 6.28, ph: gr() * 6.28 });
    const n = 9 + ((gr() * 18) | 0), file = gr() < 0.4;
    for (let i = 0; i < n; i++) {
      const q = gr(), kind = q < 0.68 ? 0 : q < 0.89 ? 1 : 2;
      const dx = file ? (gr() - 0.5) * 1.8 : (gr() - 0.5) * 7, dz = file ? (i - n / 2) * 0.75 : (gr() - 0.5) * 6;
      const col = kind === 0 ? ['#6a5a38', '#57503c', '#4a3c3c', '#8a7048', '#3e3848', '#9a8660'][(gr() * 6) | 0] : kind === 1 ? ['#6a3a26', '#3a2620', '#8a5a34', '#c8b8a0'][(gr() * 4) | 0] : '#ffffff';
      smalls.push({ kind, g: k, dx, dz, yaw: file ? groups[k].yaw : gr() * 6.28, ph: gr() * 6.28, col });
    }
  }
  const counts = [0, 1, 2].map(k => smalls.filter(s => s.kind === k).length);
  const small = [manGeo, horseGeo, cartGeo].map((g, k) => inst(g, counts[k]));
  { const c = [0, 0, 0]; for (const s of smalls) small[s.kind].setColorAt(c[s.kind]++, C.set(s.col)); }
  const sShadow = inst(shadowGeo, smalls.length, shadowMat);

  // ---------------- lights of the night: windows, small fires, lamps of the columns
  const glowTex = canvasTex('aerial:glow', 64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,0.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const lights: [number, number, number, number, string][] = [];
  things.houses.forEach((t, i) => { if (hash(i, 8) < 0.55) lights.push([t.x + (hash(i, 9) - 0.5), ground(t.x, t.z) + 0.9, t.z + 0.6, 0.55, '#ffb050']); });
  const fires: [number, number, number][] = [...burnt.map(b => [b[0], b[1], 2.4] as [number, number, number])];
  for (let i = 0; i < 34; i++) { const a = hash(i, 14) * 6.28, d = Math.sqrt(hash(i, 15)) * 33; fires.push([Math.cos(a) * d, Math.sin(a) * d, 0.7 + hash(i, 16)]); }
  for (const [x, z, s] of fires) lights.push([x, ground(x, z) + 0.6, z, s * 0.6, '#ff7a28']);
  const glows = lights.map(() => 0);
  const lightMat = new THREE.ShaderMaterial({
    uniforms: { ...U, tG: { value: glowTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vU; varying vec3 vC; varying float vP; void main(){ vU = uv; vC = instanceColor; vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); vP = c.x * 3.1 + c.z * 1.7;
      vec4 v = viewMatrix * c; v.xy += position.xy * s; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D tG; uniform float uNight, uT; varying vec2 vU; varying vec3 vC; varying float vP;
      void main(){ float k = smoothstep(0.1, 0.8, uNight) * (0.8 + 0.2 * sin(uT * 7.0 + vP)); gl_FragColor = vec4(vC * pow(texture2D(tG, vU).a, 2.0) * 3.5 * k, 1.0); }`,
  });
  const lamps = inst(new THREE.PlaneGeometry(2, 2), glows.length, lightMat); lamps.renderOrder = 6;
  lights.forEach(([x, y, z, s, c], i) => { lamps.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, y, z)); lamps.setColorAt(i, C.set(c)); });

  // ---------------- thin high cloud between the lens and the land, mostly off the middle
  const sheets: { m: THREE.Mesh; x: number; z: number; v: number; op: number }[] = [];
  const cloudSheet = canvasTex('aerial:sheet', 512, 256, (g, rnd) => {
    for (let i = 0; i < 260; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()), x = 256 + Math.cos(a) * d * 190, y = 128 + Math.sin(a) * d * 70 + Math.sin(x * 0.03) * 16, rx = 14 + rnd() * 44, ry = rx * (0.2 + rnd() * 0.3);
      g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); const lit = rnd() < 0.5 ? '255,206,170' : rnd() < 0.5 ? '255,240,220' : '190,160,220';
      q.addColorStop(0, `rgba(${lit},0.13)`); q.addColorStop(1, `rgba(${lit},0)`); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
  });
  ([[-92, 66, -108, 150, 1], [88, 78, -52, 120, 0.9], [-84, 86, 36, 100, 0.8], [66, 62, 74, 110, 0.85], [10, 90, -190, 220, 1], [-52, 70, 112, 90, 0.6]] as const).forEach(([x, y, z, w, op], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cloudSheet, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = 10 + i; m.position.set(x, y, z); root.add(m); sheets.push({ m, x, z, v: 1.1 + (i % 3) * 0.5, op });
  });

  // ---------------- the frame
  const update = (s: State) => {
    const t = s.t ?? 0, ring = clamp(s.ring ?? 0.15), night = clamp(s.night ?? 0), cloud = clamp(s.cloud ?? 0.7);
    U.uT.value = t; U.uNight.value = night; U.uCloud.value = cloud; U.uLine.value = clamp(s.line ?? 0); U.uShut.value = s.shut ?? 0;
    U.uHead.value.set(ring * COL[0].total, ring * COL[1].total); U.uFrom.value.set(COL[0].entry - 90, COL[1].entry - 90);
    for (const q of sheets) { q.m.position.x = q.x + t * q.v; (q.m.material as THREE.MeshBasicMaterial).opacity = cloud * q.op; (q.m.material as THREE.MeshBasicMaterial).color.setScalar(lerp(1, 0.22, night)); q.m.visible = cloud > 0.01; }
    let it = 0, il = 0, iv = 0, id = 0;
    const puff = (x: number, y: number, z: number, size: number, a: number, seed: number) => { dust.setMatrixAt(id, M.makeScale(size, size, size).setPosition(x, y, z)); aA.setXY(id, a, seed); id++; };
    COL.forEach((c, side) => {
      const head = ring * c.total;
      for (let i = 0; i < NV; i++) {
        const sd = head - i * GAP - (i ? hash(i, side + 31) * 0.8 : 0), p = c.at(sd), lane = (hash(i, side + 30) - 0.5) * 1.2, x = p.x - p.dz * lane, z = p.z + p.dx * lane;
        const y = Math.max(ground(x, z), distLine(x, z, RIVER) < 5 ? 0.6 : -9), yaw = Math.atan2(p.dx, p.dz) + (hash(i, 33) - 0.5) * 0.12, tank = isTank(i);
        if (tank) put(tanks, it++, x, y, z, yaw, 1.7); else put(lorries, il++, x, y, z, yaw, 1.5);
        cast(vShadow, iv++, x, z, 7, 2.6);
        // dust rises behind each, drifts outward from the ring and thins
        const out = Math.hypot(x, z) || 1;
        for (let k = 0; k < PUFFS; k++) {
          const u = ((t * (0.34 + 0.1 * hash(k, i)) + hash(i * 13 + k, side)) % 1 + 1) % 1, back = 2 + u * 7 + k * 0.25, q = c.at(sd - back), drift = 1 + u * (4 + 4 * hash(k, i + 7)) + (hash(k + i * 9, 5) - 0.5) * 1.4;
          const px = q.x - q.dz * lane + q.x / out * drift, pz = q.z + q.dx * lane + q.z / out * drift;
          puff(px, ground(px, pz) + 0.7 + u * 2.6, pz, 0.7 + u * 3, 0.46 * Math.min(1, u * 4) * (1 - u) ** 0.8, hash(i * 11 + k, side + 2));
        }
      }
      // the cloud at the head
      for (let k = 0; k < HEADP; k++) {
        const u = ((t * 0.22 + hash(k, side + 50)) % 1 + 1) % 1, back = 5 + hash(k, side + 51) * 24 * (0.35 + u), q = c.at(head - back), out = Math.hypot(q.x, q.z) || 1, d = 2.5 + u * 7 + hash(k, side + 52) * 2;
        const px = q.x + q.x / out * d, pz = q.z + q.z / out * d;
        puff(px, ground(px, pz) + 1 + u * 5, pz, 1.6 + u * 4.2, 0.3 * Math.min(1, u * 5) * (1 - u), hash(k, side + 53));
      }
    });
    aA.needsUpdate = true;
    // the people: each group creeps and turns, each one fidgets
    const cnt = [0, 0, 0]; let is = 0;
    const press = smooth((ring - 0.55) / 0.45);                    // as the ring closes they draw together
    for (const q of smalls) {
      const g = groups[q.g], k = 1 - 0.1 * press;
      const gx = (g.x + 1.6 * Math.sin(t * 0.21 + g.ph) + 0.6 * Math.sin(t * 0.55 + g.ph * 2)) * k, gz = (g.z + 1.4 * Math.cos(t * 0.17 + g.ph * 1.3)) * k;
      const x = gx + q.dx + 0.32 * Math.sin(t * (0.8 + 0.5 * (q.ph % 1)) + q.ph), z = gz + q.dz + 0.32 * Math.cos(t * 0.9 + q.ph * 1.7);
      const y = ground(x, z), yaw = q.yaw + 0.5 * Math.sin(t * 0.7 + q.ph * 3);
      put(small[q.kind], cnt[q.kind]++, x, y + (q.kind === 0 ? 0.04 * Math.abs(Math.sin(t * 6 + q.ph)) : 0), z, yaw, q.kind === 0 ? 1.4 : 1.35);
      cast(sShadow, is++, x, z, q.kind === 0 ? 3 : 4, q.kind === 0 ? 0.65 : q.kind === 1 ? 1.1 : 1.45);
    }
    for (const m of [tanks, lorries, vShadow, dust, ...small, sShadow]) m.instanceMatrix.needsUpdate = true;
    shadowMat.opacity = 0.62 * (1 - 0.8 * night);
  };
  update({ t: 0 });

  const marks: Record<string, V3> = { men: [0, ground(0, 0), 0] };
  ([[-19, -16], [25, 13], [7, -31], [-30, 23], [22, -68], [-57, 64], [68, -66], [-102, -32]] as P2[]).forEach(([x, z], i) => (marks[`smoke${i}`] = [x, ground(x, z), z]));
  HAMLETS.forEach(([x, z], i) => (marks[`hamlet${i}`] = [x, ground(x, z), z]));
  bridges.forEach((b, i) => (marks[`bridge${i}`] = b));
  const [ax, az] = onRing(0, 4.4), [bx, bz] = onRing(Math.PI, 4.4);
  marks.meetA = [ax, ground(ax, az) + 0.5, az]; marks.meetB = [bx, ground(bx, bz) + 0.5, bz];

  return {
    root, ground, marks, update: s => update(s),
    lights: [{ ...sunAt(CH.sunset, [0, 0, 0], 60), shadow: false }],
    pal: { ...CH.sunset.pal, fog: undefined, bg: '#8a5260' },
  };
};
export default build;
