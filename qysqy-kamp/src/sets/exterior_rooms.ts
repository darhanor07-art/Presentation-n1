// The three rooms behind the big picture windows. Real sizes: opening 3.4 x 2.3 m, room 3.9 wide, 2.7 high, 2.2 deep (z -0.25 .. -2.45).
// The light inside is baked into the vertex colours (the set has no real lamp to spare) and shown as light of its own, so `level` dims a room.
// reading: two bookshelves with every book, armchair, floor lamp, side table with mug, rug, framed mountain, plant.
// lecture: lectern with gooseneck microphone, easel board with simple drawings, one chair, pendant, clock, curtains.
// games: green sports floor with lines, small goal with net, ball rack with balls, a loose ball, cones, pennants.
import * as THREE from 'three';
import { at, box, cyl, hash, lathe, rbox, tube } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import type { V3 } from '../types';
import { Bin, grid, paint, selfLit, V, type G } from './exterior_kit';

type Lamp = { p: V3; col: string; i: number };
const grainTex = () => canvasTex('ext_grain', 256, 256, (g, rnd) => {
  g.fillStyle = '#ececec'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const v = rnd() < 0.5 ? 255 : 170;
    g.fillStyle = `rgba(${v},${v},${v},0.16)`;
    g.fillRect(rnd() * 256, rnd() * 256, 8 + rnd() * 40, 1 + rnd() * 2);
  }
});

class Room {
  parts: G[] = [];
  glows: G[] = [];
  material: THREE.MeshStandardMaterial;
  constructor(public key: string, public cx: number, public fy: number, public lamps: Lamp[]) {
    this.material = selfLit('ext_room_' + key, { map: grainTex() });
  }
  /** x relative to the room's middle, y above its floor, z in the world */
  add(g: G, col: string, x = 0, y = 0, z = 0) {
    g.translate(this.cx + x, this.fy + y, z);
    this.parts.push(paint(g, col));
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, col: string, ry = 0) { return this.add(box(w, h, d, 0, 0, 0, ry), col, x, y, z); }
  soft(w: number, h: number, d: number, x: number, y: number, z: number, col: string, r = 0.05, rx = 0, ry = 0, rz = 0) { return this.add(at(rbox(w, h, d, r, 1), 0, 0, 0, rx, ry, rz), col, x, y, z); }
  rod(a: V3, b: V3, r: number, col: string) { return this.add(tube([a, b], r, 6), col); }
  glow(g: G, col: string, x: number, y: number, z: number) { g.translate(this.cx + x, this.fy + y, z); this.glows.push(paint(g, col)); }
  /** walls, floor and ceiling, fine grids so the baked light can fall across them */
  shell(wall: string, floor: (x: number, z: number) => THREE.Color, ceil: string, skirting: string) {
    const x0 = this.cx - 1.95, x1 = this.cx + 1.95, y0 = this.fy, y1 = this.fy + 2.7, z0 = -2.45, z1 = -0.24;
    const w = new THREE.Color(wall), c = new THREE.Color(ceil);
    const flat = (col: THREE.Color) => () => col;
    this.parts.push(paint(grid(30, 20, (u, v) => V(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z0), flat(w))));
    this.parts.push(paint(grid(16, 20, (u, v) => V(x0, y0 + (y1 - y0) * v, z1 + (z0 - z1) * u), flat(w))));
    this.parts.push(paint(grid(16, 20, (u, v) => V(x1, y0 + (y1 - y0) * v, z0 + (z1 - z0) * u), flat(w))));
    this.parts.push(paint(grid(44, 26, (u, v) => V(x0 + (x1 - x0) * u, y0, z1 + (z0 - z1) * v), (u, v, p) => floor(p.x - this.cx, p.z))));
    this.parts.push(paint(grid(20, 12, (u, v) => V(x0 + (x1 - x0) * u, y1, z0 + (z1 - z0) * v), flat(c))));
    this.box(3.9, 0.1, 0.03, 0, 0.05, z0 + 0.015, skirting);
    for (const s of [-1, 1]) this.box(0.03, 0.1, 2.2, s * 1.935, 0.05, -1.35, skirting);
  }
  finish(bin: Bin, glowM: THREE.Material) {
    const tmp = new THREE.Color();
    const lamps = this.lamps.map(l => ({ p: V(this.cx + l.p[0], this.fy + l.p[1], l.p[2]), c: new THREE.Color(l.col), i: l.i }));
    const d = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
    for (const g of this.parts) {
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
        // violet fill, stronger from above; corners and the floor edge darker
        let r = 0.13 + 0.05 * n.y, gg = 0.10 + 0.04 * n.y, b = 0.2 + 0.06 * n.y;
        for (const l of lamps) {
          d.copy(l.p).sub(p); const dist = d.length(); d.divideScalar(dist || 1);
          const k = l.i * Math.max(0, 0.3 + 0.7 * n.dot(d)) / (1 + dist * dist * 0.9);
          r += l.c.r * k; gg += l.c.g * k; b += l.c.b * k;
        }
        const ex = Math.min(1, (1.95 - Math.abs(p.x - this.cx)) / 0.3), ez = Math.min(1, (p.z + 2.45) / 0.3);
        const ao = 0.72 + 0.28 * Math.max(0, Math.min(1, n.z > 0.9 ? ex : n.x !== 0 && Math.abs(n.x) > 0.9 ? ez : Math.min(ex, ez)));
        tmp.fromBufferAttribute(C, i);
        C.setXYZ(i, tmp.r * r * ao, tmp.g * gg * ao, tmp.b * b * ao);
      }
      bin.add(this.material, g);
    }
    for (const g of this.glows) bin.add(glowM, g);
    bin.shadow(this.material, false, false);
    this.parts = []; this.glows = [];
  }
}

const BOOKS = ['#c4453a', '#2f8f8a', '#e6a532', '#3d5aa8', '#7a3f8c', '#4f9a52', '#e8dcc4', '#b8622e', '#27406e', '#d96a7a'];
function bookshelf(r: Room, x: number, w: number, seed: number) {
  const z = -2.3, wood = '#8a4f27';
  for (const s of [-1, 1]) r.box(0.045, 2.15, 0.3, x + s * w / 2, 1.075, z, wood);
  r.box(w, 2.15, 0.02, x, 1.075, z - 0.14, '#5a2f1c');
  r.soft(w + 0.1, 0.07, 0.34, x, 2.19, z, '#9c5c2e', 0.015);
  for (let k = 0; k < 6; k++) r.box(w, 0.04, 0.3, x, 0.08 + k * 0.41, z, wood);
  for (let k = 0; k < 5; k++) {
    let u = -w / 2 + 0.04, i = 0;
    const base = 0.1 + k * 0.41;
    while (u < w / 2 - 0.08) {
      const h = hash(seed * 100 + k * 40 + i, 2), bw = 0.028 + 0.035 * hash(seed + k * 31 + i, 5), bh = 0.21 + 0.12 * h;
      const col = BOOKS[Math.floor(hash(seed * 7 + k * 13 + i, 9) * BOOKS.length)];
      if (hash(k * 19 + i, seed + 3) > 0.9 && u < w / 2 - 0.3) {   // a small pile lying flat
        for (let j = 0; j < 3; j++) r.soft(0.2 - j * 0.02, 0.045, 0.2, x + u + 0.11, base + 0.025 + j * 0.047, z + 0.02, BOOKS[(i + j * 3 + k) % BOOKS.length], 0.006);
        u += 0.23;
      } else {
        const lean = hash(k * 23 + i, seed) > 0.93 ? 0.22 : 0;
        r.add(at(box(bw, bh, 0.2), 0, 0, 0, 0, 0, -lean), col, x + u + bw / 2 + lean * 0.12, base + bh / 2, z + 0.02 + 0.025 * h);
        r.box(bw * 0.9, 0.012, 0.004, x + u + bw / 2 + lean * 0.12, base + bh * 0.76, z + 0.122 + 0.025 * h, '#f4d890');
        u += bw + 0.004 + lean * 0.3;
      }
      i++;
    }
  }
}
function lampShade(r: Room, x: number, y: number, z: number, rad: number, h: number) {
  r.glow(lathe([[rad, 0], [rad * 0.62, h]], 20), '#ffc77a', x, y, z);
  r.glow(at(new THREE.CircleGeometry(rad * 0.95, 20), 0, 0, 0, Math.PI / 2), '#fff0cc', x, y + 0.01, z);
  r.add(at(new THREE.TorusGeometry(rad, 0.012, 6, 24), 0, 0, 0, Math.PI / 2), '#7a3d20', x, y, z);
  r.add(at(new THREE.TorusGeometry(rad * 0.62, 0.01, 6, 24), 0, 0, 0, Math.PI / 2), '#7a3d20', x, y + h, z);
}
function picture(r: Room, x: number, y: number, w: number, h: number) {
  const z = -2.43;
  r.soft(w + 0.1, h + 0.1, 0.04, x, y, z, '#e0a94a', 0.012);
  r.box(w, h, 0.01, x, y, z + 0.022, '#6f8fe0');
  for (const [dx, s, col] of [[-w * 0.18, 0.75, '#3b3f86'], [w * 0.17, 1, '#2d2f6c']] as [number, number, string][]) {
    const tri = new THREE.Shape(); const bw = w * 0.35 * s, th = h * 0.7 * s;
    tri.moveTo(-bw, 0); tri.lineTo(bw, 0); tri.lineTo(0, th);
    r.add(new THREE.ShapeGeometry(tri), col, x + dx, y - h / 2, z + 0.029 + s * 0.002);
    const cap = new THREE.Shape(); cap.moveTo(-bw * 0.35, th * 0.65); cap.lineTo(bw * 0.35, th * 0.65); cap.lineTo(0, th);
    r.add(new THREE.ShapeGeometry(cap), '#fff4e0', x + dx, y - h / 2, z + 0.033 + s * 0.002);
  }
}
function curtain(r: Room, x: number, col: string) {
  const z = -0.36;
  r.add(grid(14, 16, (u, v) => V((u - 0.5) * 0.42 * (1 - 0.3 * Math.sin(Math.PI * Math.min(1, v * 1.6)) * (v > 0.2 ? 1 : 0.4)), v * 2.55, Math.sin(u * Math.PI * 6) * 0.035)), col, x, 0.02, z);
  r.rod([-1.95, 2.6, z], [1.95, 2.6, z], 0.018, '#c98a3c');
  r.soft(0.3, 0.07, 0.1, x, 0.95, z + 0.03, '#e8a33c', 0.02);
}
function ball(r: number, c1: string, c2: string): G {
  const g = new THREE.IcosahedronGeometry(r, 3);
  const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const centres: THREE.Vector3[] = [];
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i); if (!centres.some(c => c.distanceTo(v) < 0.1)) centres.push(v.normalize()); }
  const P = g.attributes.position, col = new Float32Array(P.count * 3), n = new Float32Array(P.count * 3), a = new THREE.Color(c1), b = new THREE.Color(c2), m = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(q.fromBufferAttribute(P, i + k)); m.normalize();
    const dark = centres.some(c => c.angleTo(m) < 0.34);
    for (let k = 0; k < 3; k++) {
      const C = dark ? b : a; col.set([C.r, C.g, C.b], (i + k) * 3);
      q.fromBufferAttribute(P, i + k).normalize(); n.set([q.x, q.y, q.z], (i + k) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}
function addBall(r: Room, x: number, y: number, z: number, rad = 0.11, c1 = '#f6f2ff', c2 = '#241a3c') {
  const g = ball(rad, c1, c2); g.rotateX(0.4 + x); g.rotateY(z * 3);
  g.translate(r.cx + x, r.fy + y, z); r.parts.push(g);
}

function reading(r: Room) {
  const plank = new THREE.Color();
  r.shell('#d78a52', (x, z) => plank.set('#a8632f').multiplyScalar(0.8 + 0.35 * hash(Math.floor((z + 3) / 0.2), 4) - (Math.abs(((z + 3) / 0.2) % 1) < 0.12 ? 0.25 : 0)).clone(), '#c99a72', '#7c4524');
  bookshelf(r, -1.33, 1.1, 1);
  bookshelf(r, 1.33, 1.1, 2);
  picture(r, 0, 1.75, 0.8, 0.52);
  // rug with rings and a border
  r.add(at(new THREE.CircleGeometry(1.0, 40), 0, 0, 0, -Math.PI / 2, 0, 0, [1, 1, 0.75]), '#b83f3a', 0, 0.006, -1.2);
  for (const [k, col] of [[0.86, '#f2c66a'], [0.62, '#2f8f8a'], [0.38, '#f2c66a']] as [number, string][]) r.add(at(new THREE.RingGeometry(k - 0.05, k, 40), 0, 0, 0, -Math.PI / 2, 0, 0, [1, 1, 0.75]), col, 0, 0.009, -1.2);
  // armchair
  const teal = '#1f9a92', tz = -1.5, ax = -0.05;
  r.soft(0.92, 0.22, 0.78, ax, 0.25, tz, teal, 0.07);
  r.soft(0.64, 0.16, 0.62, ax, 0.41, tz + 0.08, '#27ada3', 0.07);
  r.soft(0.88, 0.92, 0.24, ax, 0.78, tz - 0.3, teal, 0.11, -0.12);
  for (const s of [-1, 1]) {
    r.soft(0.19, 0.34, 0.74, ax + s * 0.44, 0.5, tz + 0.02, teal, 0.08);
    r.add(at(cyl(0.11, 0.11, 0.72, 14), 0, 0, -0.36, Math.PI / 2), '#24a199', ax + s * 0.45, 0.68, tz + 0.02);
    for (const q of [-0.3, 0.3]) r.add(cyl(0.025, 0.04, 0.14, 8), '#4a2614', ax + s * 0.38, 0, tz + q);
  }
  r.soft(0.36, 0.34, 0.11, ax - 0.2, 0.68, tz - 0.12, '#e8a33c', 0.05, -0.2, 0.2, 0.1);
  r.soft(0.3, 0.02, 0.5, ax + 0.45, 0.8, tz + 0.02, '#d9556a', 0.008);
  r.soft(0.02, 0.4, 0.5, ax + 0.56, 0.62, tz + 0.02, '#d9556a', 0.008);
  // floor lamp
  r.add(cyl(0.17, 0.15, 0.03, 20), '#c98a3c', 0.85, 0, -1.55);
  r.rod([0.85, 0, -1.55], [0.85, 1.55, -1.55], 0.016, '#c98a3c');
  lampShade(r, 0.85, 1.48, -1.55, 0.24, 0.3);
  // side table, mug, books
  r.add(cyl(0.27, 0.27, 0.035, 24), '#9c5c2e', -0.82, 0.55, -1.15);
  r.add(cyl(0.04, 0.03, 0.55, 10), '#7c4524', -0.82, 0, -1.15);
  r.add(cyl(0.17, 0.05, 0.05, 16), '#7c4524', -0.82, 0, -1.15);
  for (let j = 0; j < 3; j++) r.soft(0.24 - j * 0.025, 0.045, 0.17, -0.87, 0.608 + j * 0.047, -1.15, BOOKS[j * 2 + 1], 0.007, 0, j * 0.35);
  r.add(lathe([[0, 0], [0.045, 0], [0.05, 0.1], [0.04, 0.1], [0.038, 0.02]], 14), '#fff0dc', -0.68, 0.585, -1.05);
  r.add(at(new THREE.TorusGeometry(0.03, 0.009, 6, 14), 0, 0, 0), '#fff0dc', -0.625, 0.635, -1.05);
  // plant
  r.add(lathe([[0, 0], [0.11, 0], [0.16, 0.26], [0.13, 0.26]], 16), '#c0603c', 1.58, 0, -0.85);
  leaves(r, 1.58, 0.28, -0.85, 30, 0.34, 7);
  curtain(r, -1.75, '#c4453a'); curtain(r, 1.75, '#c4453a');
  r.add(cyl(0.008, 0.008, 0.35, 6), '#40222a', 0, 2.35, -1.4);
  lampShade(r, 0, 2.18, -1.4, 0.22, 0.18);
}
function leaves(r: Room, x: number, y: number, z: number, n: number, h: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * 6.28, up = hash(i, seed + 1), len = 0.14 + 0.12 * hash(i, seed + 2);
    const g = new THREE.SphereGeometry(1, 7, 5); g.scale(len / 2, 0.012, len / 4.5); g.translate(len / 2, 0, 0);
    g.rotateZ(1.2 - up * 1.3); g.rotateY(a);
    r.add(g, ['#2f8f55', '#48ad5c', '#1f7454'][i % 3], x + Math.cos(a) * 0.03, y + up * h, z - Math.sin(a) * 0.03);
  }
}

function boardTex() {
  return canvasTex('ext_board', 512, 384, g => {
    g.fillStyle = '#f7f2ea'; g.fillRect(0, 0, 512, 384);
    g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (col: string, pts: number[]) => { g.strokeStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const ring = (col: string, x: number, y: number, r: number) => { g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.stroke(); };
    line('#2d4a9c', [40, 190, 120, 70, 170, 140, 220, 50, 310, 190, 40, 190]);
    line('#2d4a9c', [190, 100, 220, 50, 252, 100, 235, 90, 220, 108, 205, 90, 190, 100]);
    ring('#e8892c', 390, 95, 40);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; line('#e8892c', [390 + Math.cos(a) * 54, 95 + Math.sin(a) * 54, 390 + Math.cos(a) * 74, 95 + Math.sin(a) * 74]); }
    line('#1e8c8a', [60, 250, 130, 235, 200, 262, 200, 340, 130, 315, 60, 330, 60, 250]); line('#1e8c8a', [200, 262, 270, 235, 340, 250, 340, 330, 270, 315, 200, 340]);
    line('#c4453a', [370, 330, 370, 290, 410, 290, 410, 250, 450, 250, 450, 215]); line('#c4453a', [432, 228, 450, 210, 468, 228]);
    g.fillStyle = '#7a3f8c'; for (let i = 0; i < 3; i++) g.fillRect(230 + i * 4, 280 + i * 17, 90 - i * 22, 7);
  });
}
function lecture(r: Room, root: THREE.Group) {
  const plank = new THREE.Color();
  r.shell('#c97a4a', (x, z) => plank.set('#8f5230').multiplyScalar(0.8 + 0.35 * hash(Math.floor((x + 3) / 0.22), 8) - (Math.abs(((x + 3) / 0.22) % 1) < 0.1 ? 0.25 : 0)).clone(), '#c99a72', '#6c3a20');
  // timber wainscot
  for (let i = 0; i < 26; i++) r.soft(0.14, 0.95, 0.025, -1.875 + i * 0.15, 0.55, -2.43, i % 2 ? '#8c502a' : '#995a2e', 0.008);
  r.soft(3.9, 0.06, 0.06, 0, 1.04, -2.41, '#b06c34', 0.015);
  // lectern: foot, column with panel, sloped top with lip, microphone on a gooseneck, papers
  const lx = -1.1, lz = -1.15;
  r.soft(0.56, 0.08, 0.42, lx, 0.04, lz, '#6c3a20', 0.02);
  r.soft(0.4, 0.98, 0.28, lx, 0.57, lz, '#a86230', 0.025);
  r.soft(0.3, 0.72, 0.02, lx, 0.56, lz + 0.145, '#c58040', 0.008);
  r.add(at(new THREE.RingGeometry(0.06, 0.085, 4), 0, 0, 0), '#ffd27a', lx, 0.68, lz + 0.158);
  r.soft(0.62, 0.06, 0.45, lx, 1.12, lz, '#b86e36', 0.015, 0.28);
  r.soft(0.58, 0.035, 0.035, lx, 1.09, lz + 0.22, '#6c3a20', 0.008);
  r.soft(0.3, 0.008, 0.24, lx - 0.04, 1.158, lz, '#fff4e0', 0.002, 0.28, 0.12);
  r.add(tube([[0, 0, 0], [0.01, 0.2, 0.01], [0.09, 0.33, 0.08], [0.17, 0.37, 0.14]], 0.011, 8), '#3a3350', lx + 0.16, 1.12, lz - 0.14);
  r.add(at(new THREE.SphereGeometry(0.042, 14, 10), 0, 0, 0, 0, 0, 0, [1.25, 0.95, 0.95]), '#57506e', lx + 0.34, 1.49, lz + 0.01);
  r.add(at(new THREE.TorusGeometry(0.03, 0.008, 6, 14), 0, 0, 0, 0, 1.1), '#e8a33c', lx + 0.3, 1.49, lz - 0.01);
  // easel board
  const bx = 1.02, bz = -2.05;
  for (const s of [-1, 1]) r.rod([bx + s * 0.6, 0, bz + 0.12], [bx + s * 0.34, 1.95, bz - 0.05], 0.022, '#a86230');
  r.rod([bx, 0, bz - 0.4], [bx, 1.9, bz - 0.06], 0.022, '#8c502a');
  r.soft(1.24, 0.94, 0.04, bx, 1.4, bz + 0.02, '#8c502a', 0.012);
  r.soft(1.2, 0.05, 0.09, bx, 0.92, bz + 0.07, '#8c502a', 0.012);
  for (let i = 0; i < 3; i++) r.soft(0.12, 0.025, 0.025, bx - 0.3 + i * 0.17, 0.958, bz + 0.085, ['#c4453a', '#1e8c8a', '#2d4a9c'][i], 0.01);
  const bm = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: boardTex(), roughness: 1 });
  bm.name = 'ext_boardm';
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.855), bm);
  board.position.set(r.cx + bx, r.fy + 1.4, bz + 0.045); root.add(board);
  // one chair facing the lens
  const hx = 0.12, hz = -1.28, wc = '#b86e36';
  r.soft(0.46, 0.05, 0.44, hx, 0.46, hz, wc, 0.015);
  r.soft(0.4, 0.04, 0.38, hx, 0.5, hz + 0.01, '#d9556a', 0.018);
  for (const s of [-1, 1]) {
    r.rod([hx + s * 0.19, 0, hz + 0.18], [hx + s * 0.19, 0.46, hz + 0.18], 0.023, wc);
    r.rod([hx + s * 0.2, 0, hz - 0.22], [hx + s * 0.19, 0.98, hz - 0.21], 0.025, wc);
  }
  r.soft(0.42, 0.11, 0.035, hx, 0.91, hz - 0.21, wc, 0.014);
  for (const s of [-1, 0, 1]) r.soft(0.05, 0.36, 0.022, hx + s * 0.1, 0.68, hz - 0.21, wc, 0.008);
  // clock, pictures, shelf
  r.add(at(new THREE.CircleGeometry(0.17, 28), 0, 0, 0), '#fff4e0', -0.05, 1.95, -2.42);
  r.add(at(new THREE.TorusGeometry(0.175, 0.022, 8, 30), 0, 0, 0), '#6c3a20', -0.05, 1.95, -2.41);
  r.box(0.016, 0.11, 0.006, -0.05, 2.0, -2.405, '#2a1830'); r.box(0.085, 0.016, 0.006, -0.01, 1.95, -2.405, '#2a1830');
  picture(r, -1.25, 1.85, 0.55, 0.4);
  r.soft(0.8, 0.04, 0.2, -0.45, 1.4, -2.34, '#8c502a', 0.01);
  for (let i = 0; i < 9; i++) r.soft(0.04, 0.2 + 0.07 * hash(i, 3), 0.14, -0.78 + i * 0.047, 1.52 + 0.035 * hash(i, 3), -2.34, BOOKS[(i * 3) % BOOKS.length], 0.005);
  r.add(lathe([[0, 0], [0.06, 0], [0.08, 0.12], [0.06, 0.12]], 14), '#c0603c', -0.18, 1.42, -2.33);
  leaves(r, -0.18, 1.54, -2.33, 12, 0.1, 17);
  curtain(r, -1.75, '#2f6fa8'); curtain(r, 1.75, '#2f6fa8');
  r.add(cyl(0.008, 0.008, 0.4, 6), '#40222a', -0.5, 2.3, -1.4);
  lampShade(r, -0.5, 2.12, -1.4, 0.24, 0.2);
  r.add(at(new THREE.CircleGeometry(0.8, 36), 0, 0, 0, -Math.PI / 2, 0, 0, [1.3, 1, 0.7]), '#2f7f86', 0, 0.006, -1.3);
  r.add(at(new THREE.RingGeometry(0.64, 0.7, 36), 0, 0, 0, -Math.PI / 2, 0, 0, [1.3, 1, 0.7]), '#f2c66a', 0, 0.009, -1.3);
}

function games(r: Room) {
  const turf = new THREE.Color();
  r.shell('#4a86c8', (x, z) => {
    const band = Math.floor((x + 3) / 0.45) % 2;
    turf.set(band ? '#2f9a44' : '#3cae50').multiplyScalar(0.88 + 0.24 * hash(Math.round(x * 40) * 977 + Math.round(z * 40), 6));
    const d = Math.hypot(x - 0.1, z + 1.1);
    if (Math.abs(d - 0.55) < 0.035 || Math.abs(z + 1.9) < 0.035) turf.set('#f2f6ff');
    return turf.clone();
  }, '#b9c4ee', '#27406e');
  for (let i = 0; i < 20; i++) r.soft(0.185, 0.9, 0.03, -1.86 + i * 0.196, 0.46, -2.43, i % 2 ? '#c98a4a' : '#d99a55', 0.01);
  r.soft(3.9, 0.07, 0.05, 0, 0.95, -2.41, '#f4f0ff', 0.015);
  // small goal 1.6 x 1.05 with a diamond net
  const gx = 0.55, zf = -1.72, zb = -2.28, w = 0.78, h = 1.05;
  const P = (x: number, y: number, z: number): V3 => [gx + x, y, z];
  for (const s of [-1, 1]) {
    r.rod(P(s * w, 0, zf), P(s * w, h, zf), 0.032, '#f6f3ff');
    r.rod(P(s * w, h, zf), P(s * w, h * 0.82, zb), 0.016, '#e4e0f4');
    r.rod(P(s * w, 0, zf), P(s * w, 0, zb), 0.016, '#e4e0f4');
    r.rod(P(s * w, 0, zb), P(s * w, h * 0.82, zb), 0.016, '#e4e0f4');
  }
  r.rod(P(-w, h, zf), P(w, h, zf), 0.032, '#f6f3ff');
  r.rod(P(-w, h * 0.82, zb), P(w, h * 0.82, zb), 0.014, '#e4e0f4');
  r.rod(P(-w, 0, zb), P(w, 0, zb), 0.014, '#e4e0f4');
  const net = (a: V3, b: V3) => r.add(tube([a, b], 0.0042, 3), '#cfd2f0');
  const H = h * 0.82, step = 0.13;
  for (const dir of [1, -1]) for (let k = -w * 2 - H; k < w * 2 + H; k += step) {
    const pts: [number, number][] = [];
    for (const y of [0, H]) { const x = (k + dir * y); if (Math.abs(x) <= w) pts.push([x, y]); }
    for (const x of [-w, w]) { const y = (x - k) / dir; if (y > 0 && y < H) pts.push([x, y]); }
    if (pts.length >= 2) net(P(pts[0][0], pts[0][1], zb), P(pts[1][0], pts[1][1], zb));
  }
  for (const s of [-1, 1]) for (let y = 0.13; y < H; y += step) net(P(s * w, y, zf), P(s * w, y, zb));
  for (let x = -w + 0.13; x < w; x += step) net(P(x, h, zf), P(x, H, zb));
  // ball rack at the left
  const rx = -1.45, rz = -1.55;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) r.rod([rx + sx * 0.3, 0, rz + sz * 0.17], [rx + sx * 0.3, 1.0, rz + sz * 0.17], 0.017, '#e8a33c');
  for (const y of [0.18, 0.56, 0.94]) {
    for (const sz of [-1, 1]) r.rod([rx - 0.3, y, rz + sz * 0.14], [rx + 0.3, y, rz + sz * 0.14], 0.014, '#e8a33c');
    if (y < 0.9) for (let i = 0; i < 2; i++) addBall(r, rx - 0.14 + i * 0.28, y + 0.11, rz, 0.115, i ? '#ffd23c' : '#f6f2ff', i ? '#2d4a9c' : '#241a3c');
  }
  addBall(r, rx, 1.06, rz, 0.115, '#ff7a45', '#f6f2ff');
  addBall(r, -0.62, 0.11, -0.72);
  for (let i = 0; i < 3; i++) {
    const x = 1.45 + (i % 2) * 0.22, z = -0.75 - i * 0.28;
    r.soft(0.19, 0.025, 0.19, x, 0.012, z, '#ff7a2c', 0.008);
    r.add(cyl(0.07, 0.012, 0.25, 14), '#ff8a30', x, 0.02, z);
    r.add(cyl(0.047, 0.035, 0.05, 14), '#fff4e0', x, 0.11, z);
  }
  // pennants, scoreboard and a sports bag bench
  for (let i = 0; i < 13; i++) {
    const tri = new THREE.Shape(); tri.moveTo(-0.11, 0); tri.lineTo(0.11, 0); tri.lineTo(0, -0.22);
    r.add(new THREE.ShapeGeometry(tri), BOOKS[i % 5], -1.8 + i * 0.3, 2.45 - Math.sin(i / 12 * Math.PI) * 0.16, -2.37);
  }
  r.soft(0.82, 0.42, 0.06, -0.55, 1.78, -2.41, '#1f2350', 0.02);
  for (const [dx, seg] of [[-0.24, 0], [0.24, 1]]) {
    r.glow(at(new THREE.TorusGeometry(0.08, 0.016, 6, 4), 0, 0, 0, 0, 0, Math.PI / 4, [0.8, 1.35, 1]), seg ? '#ffb52e' : '#ff7a45', -0.55 + dx, 1.78, -2.37);
  }
  r.glow(box(0.03, 0.03, 0.01), '#ffffff', -0.55, 1.82, -2.37); r.glow(box(0.03, 0.03, 0.01), '#ffffff', -0.55, 1.73, -2.37);
  r.soft(0.95, 0.07, 0.3, 1.35, 0.4, -2.1, '#c98a4a', 0.02);
  for (const s of [-1, 1]) r.box(0.06, 0.38, 0.26, 1.35 + s * 0.38, 0.19, -2.1, '#5a5a8a');
  r.soft(0.38, 0.2, 0.22, 1.2, 0.54, -2.1, '#c4453a', 0.09);
  for (const x of [-0.9, 0.9]) r.glow(box(0.9, 0.04, 0.14), '#fff2d8', x, 2.66, -1.35);
}

/** returns for each room its own materials: the baked room and its lamps */
export function buildRooms(root: THREE.Group, bin: Bin) {
  const rooms = [
    new Room('1', 4.0, 3.95, [{ p: [0.85, 1.55, -1.35], col: '#ffb468', i: 1.5 }, { p: [0, 2.1, -0.9], col: '#ffc98a', i: 1.3 }, { p: [-1.0, 1.6, -0.6], col: '#ffa050', i: 0.5 }]),
    new Room('2', 10.0, 3.95, [{ p: [-0.5, 2.1, -1.1], col: '#ffc282', i: 1.9 }, { p: [1.1, 2.2, -0.9], col: '#ffd9a8', i: 0.9 }]),
    new Room('3', 10.0, 0.75, [{ p: [-0.9, 2.4, -1.0], col: '#ffe6bd', i: 1.6 }, { p: [0.9, 2.4, -1.0], col: '#ffe6bd', i: 1.6 }]),
  ];
  reading(rooms[0]);
  lecture(rooms[1], root);
  games(rooms[2]);
  return rooms.map((r, i) => {
    const lamp = selfLit('ext_roomlamp_' + (i + 1));
    r.finish(bin, lamp);
    bin.shadow(lamp, false, false);
    return { room: r.material, lamp };
  });
}
