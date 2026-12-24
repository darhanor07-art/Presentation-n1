// Small tools and painted textures of the yard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import type { V3 } from '../types';

export type G = THREE.BufferGeometry;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** collects parts per material, merges them into one mesh each. col = null keeps the geometry's own vertex colours */
export class Bin {
  private map = new Map<THREE.Material, { parts: G[]; cast: boolean; recv: boolean }>();
  add(m: THREE.Material, src: G, col: string | null = '#ffffff', cast = true, recv = true) {
    let e = this.map.get(m);
    if (!e) { e = { parts: [], cast, recv }; this.map.set(m, e); }
    const n = src.attributes.position.count, g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, src.attributes[name] ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (col === null && src.attributes.color) g.setAttribute('color', src.attributes.color);
    else {
      const c = new THREE.Color(col ?? '#ffffff'), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    g.setIndex(src.index ?? Array.from({ length: n }, (_, i) => i));
    e.parts.push(g);
  }
  flush(root: THREE.Object3D) {
    for (const [m, e] of this.map) {
      const mesh = new THREE.Mesh(mergeGeometries(e.parts, false)!, m);
      mesh.castShadow = e.cast; mesh.receiveShadow = e.recv; mesh.name = m.name; mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    this.map.clear();
  }
}

/** value noise 3D, 0..1 */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const h = (i: number, j: number, k: number) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const s = (t: number) => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), w = s(z - zi), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}

export interface LimbOpts { seg?: number; steps?: number; gnarl?: number; twist?: number; tint?: (p: THREE.Vector3, n: THREE.Vector3, u: number) => THREE.Color; dent?: (p: THREE.Vector3) => number; cap?: boolean }
/** a gnarled, tapering, twisting tube along a curve; radii = [u, r] keys. UVs in metres (u round, v along), vertex colours */
export function limb(pts: V3[], radii: [number, number][], o: LimbOpts = {}): G {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
  const len = curve.getLength(), seg = o.seg ?? 16, steps = o.steps ?? Math.max(6, Math.round(len * 9)), gn = o.gnarl ?? 0.18, tw = o.twist ?? 1.3;
  const rad = (u: number) => { let i = 0; while (i < radii.length - 2 && u > radii[i + 1][0]) i++; const [a, ra] = radii[i], [b, rb] = radii[i + 1]; return ra + (rb - ra) * Math.min(1, Math.max(0, (u - a) / (b - a))); };
  const frames = curve.computeFrenetFrames(steps, false);
  const pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [];
  const rmax = Math.max(...radii.map(r => r[1]));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, c = curve.getPointAt(u), r = rad(u), N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= seg; j++) {
      const a = (j % seg) / seg * Math.PI * 2, t = a + tw * u * len;
      const nx = N.x * Math.cos(a) + B.x * Math.sin(a), ny = N.y * Math.cos(a) + B.y * Math.sin(a), nz = N.z * Math.cos(a) + B.z * Math.sin(a);
      const k = 1 + gn * (0.55 * Math.sin(3 * t + u * 2) + 0.35 * Math.sin(5 * t - u * len * 2.1 + 2) + 1.4 * (noise3((c.x + nx * r) * 5, (c.y + ny * r) * 3.2, (c.z + nz * r) * 5) - 0.5));
      const p = V(c.x + nx * r * k, c.y + ny * r * k, c.z + nz * r * k);
      const d = o.dent?.(p) ?? 0;
      if (d) p.addScaledVector(V(nx, ny, nz), -d);
      pos.push(p.x, p.y, p.z); uv.push(j / seg * Math.max(1, Math.round(2 * Math.PI * rmax / 0.7)) * 0.7, u * len);
      const tint = o.tint?.(p, V(nx, ny, nz), u) ?? new THREE.Color(1, 1, 1);
      col.push(tint.r, tint.g, tint.b);
    }
  }
  const W = seg + 1;
  for (let i = 0; i < steps; i++) for (let j = 0; j < seg; j++) { const a = i * W + j; ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  if (o.cap !== false) {
    const tip = curve.getPointAt(1).addScaledVector(curve.getTangentAt(1), rad(1) * 1.2), n = pos.length / 3;
    pos.push(tip.x, tip.y, tip.z); uv.push(0, len); const c = o.tint?.(tip, V(0, 1, 0), 1) ?? new THREE.Color(1, 1, 1); col.push(c.r, c.g, c.b);
    for (let j = 0; j < seg; j++) ix.push(steps * W + j, steps * W + j + 1, n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  // weld the seam normals
  const nr = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= steps; i++) { const a = i * W, b = a + seg, v = V(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

// ------------------------------------------------------------------ paint
export function barkTex() {
  const paint = (bump: boolean) => (g: CanvasRenderingContext2D) => {
    const W = 512, H = 1024, r = rng(77);
    g.fillStyle = bump ? '#505050' : '#6a4a3c'; g.fillRect(0, 0, W, H);
    // long plates of bark between dark furrows
    for (let i = 0; i < 520; i++) {
      const x = r() * W, y = r() * H, w = 9 + r() * 24, h = 50 + r() * 190, k = r(), lean = (r() - 0.5) * 22;
      const col = bump ? `rgb(${140 + k * 90},${140 + k * 90},${140 + k * 90})` : ['#8a6650', '#7a5848', '#967260', '#74544c', '#a08068'][(r() * 5) | 0];
      for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
        const X = x + dx, Y = y + dy;
        if (X < -60 || X > W + 60 || Y < -250 || Y > H + 250) continue;
        g.fillStyle = bump ? '#202020' : '#3a2430';
        g.beginPath(); g.ellipse(X + 3, Y + 3, w * 0.62, h * 0.52, lean / h, 0, 7); g.fill();
        g.fillStyle = col; g.beginPath(); g.ellipse(X, Y, w * 0.5, h * 0.5, lean / h, 0, 7); g.fill();
        g.strokeStyle = bump ? 'rgba(255,255,255,0.35)' : 'rgba(255,214,170,0.26)'; g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(X - 2, Y, w * 0.34, h * 0.42, lean / h, 2.2, 4.3); g.stroke();
        g.strokeStyle = bump ? 'rgba(0,0,0,0.3)' : 'rgba(48,26,44,0.4)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(X - w * 0.3, Y + h * (k - 0.5) * 0.5); g.quadraticCurveTo(X, Y + h * (k - 0.5) * 0.5 + 6, X + w * 0.35, Y + h * (k - 0.5) * 0.5 - 3); g.stroke();
      }
    }
    if (!bump) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '190,200,150' : '255,220,180'},${0.12 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * W, r() * H, 2 + r() * 7, 2 + r() * 5, 0, 0, 7); g.fill(); }
  };
  const map = canvasTex('yard:bark', 512, 1024, paint(false)), bump = canvasTex('yard:barkh', 512, 1024, paint(true), { srgb: false });
  for (const t of [map, bump]) t.repeat.set(1 / 0.7, 1 / 1.4);
  return { map, bump };
}

/** a sprig of 6 or 7 painted leaves on a clear ground */
export function leafTex() {
  return canvasTex('yard:leaves', 256, 256, g => {
    const r = rng(5);
    const leaf = (x: number, y: number, a: number, L: number, w: number, col: string, lite: string) => {
      g.save(); g.translate(x, y); g.rotate(a);
      const path = () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.2, -w, L * 0.68, -w * 0.9, L, 0); g.bezierCurveTo(L * 0.68, w * 0.9, L * 0.2, w, 0, 0); };
      path(); g.fillStyle = col; g.fill();
      g.save(); path(); g.clip(); g.fillStyle = lite; g.fillRect(0, -w, L, w); g.restore();
      g.strokeStyle = 'rgba(236,250,170,0.85)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, 3, L * 0.94, 0); g.stroke();
      g.lineWidth = 1.1; for (let k = 1; k < 4; k++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(L * k * 0.2, 1); g.quadraticCurveTo(L * (k * 0.2 + 0.1), s * w * 0.35, L * (k * 0.2 + 0.17), s * w * 0.55); g.stroke(); }
      g.restore();
    };
    g.strokeStyle = '#6a5a30'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 240); g.quadraticCurveTo(118, 160, 132, 90); g.stroke();
    const greens = [['#5c9a32', '#76b43c'], ['#6aa836', '#8cc444'], ['#4c8a34', '#66a23c'], ['#7cb438', '#a2cc48']];
    const set: [number, number, number, number][] = [[128, 170, -2.75, 104], [124, 165, -0.45, 106], [126, 125, -2.3, 100], [130, 120, -0.9, 104], [132, 95, -1.6, 90], [120, 205, 2.75, 90], [132, 206, 0.35, 92]];
    set.forEach(([x, y, a, L], i) => { const c = greens[(i + 1) % 4]; leaf(x, y, a + (r() - 0.5) * 0.25, L, L * 0.34, c[0], c[1]); });
  });
}

/** short blades seen from above, for the lawn (2.4 m square) */
export function lawnTex() {
  return canvasTex('yard:lawn', 1024, 1024, (g, r) => {
    g.fillStyle = '#5a8a36'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 260; i++) {
      const x = r() * 1024, y = r() * 1024, R = 30 + r() * 80, c = r() < 0.5 ? '150,180,60' : '40,90,60';
      for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); gr.addColorStop(0, `rgba(${c},0.3)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + dx - R, y + dy - R, R * 2, R * 2);
      }
    }
    const cols = ['#6fa23c', '#4a7c32', '#86b646', '#3c6c34', '#9cc250', '#5c9038'];
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i++) {
      const x = r() * 1024, y = r() * 1024, a = -1.57 + (r() - 0.5) * 2.4, l = 9 + r() * 17;
      g.strokeStyle = cols[(r() * 6) | 0]; g.lineWidth = 2 + r() * 2.4;
      for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) {
        if (x + dx < -30 || x + dx > 1054 || y + dy < -30 || y + dy > 1054) continue;
        g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke();
      }
    }
  }, { repeat: [1, 1] });
}

/** a soft round dot, white, alpha falls off; for billboards */
export const dotTex = () => canvasTex('yard:dot', 64, 64, g => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});

/** many little billboards facing +z in one draw call */
export function sprites(n: number, additive: boolean, opacity = 1, map: THREE.Texture = dotTex()) {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, n);
  im.castShadow = im.receiveShadow = false; im.frustumCulled = false;
  const M = new THREE.Matrix4(), c = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) { im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.setColorAt(i, c); }
  const put = (i: number, x: number, y: number, z: number, s: number, col?: THREE.Color) => {
    M.makeScale(s, s, s).setPosition(x, y, z); im.setMatrixAt(i, M); if (col) im.setColorAt(i, col);
  };
  const done = () => { im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; };
  return { im, m, put, done };
}
