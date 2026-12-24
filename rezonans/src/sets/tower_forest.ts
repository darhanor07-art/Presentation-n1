// The world round the tower: sky with the last red-gold line and first stars, three hill ridges, a winding river, 4000 spruces in three
// levels of detail (instanced, windy, lit by their own painted colours), drifting mist, birds.
// REAL SIZES (m): ground y = -9; spruces 3.5 .. 10.5 high, crown about 0.2 of the height in radius; river 7 .. 12 wide; hills 10 .. 30 at 140 .. 190.
import * as THREE from 'three';
import { at, cyl, hash } from '../lib/geo';
import { canvasTex, soft } from '../lib/tex';
import { clock, cyc, drift, saw, TAU } from '../lib/loop';
import { windy } from '../lib/wind';
import type { State } from '../types';
import { Bin, V, join, paint, type G } from './tower_kit';

const GY = -9;
export const riverX = (z: number) => -16 + 13 * Math.sin(z * 0.045) + 5 * Math.sin(z * 0.12 + 1);
const riverW = (z: number) => 4.2 + 1.4 * Math.sin(z * 0.07 + 2) + Math.max(0, -z - 40) * 0.012 + 7 * Math.exp(-(((z + 62) / 13) ** 2));
/** where the sun went: a little left of straight back */
const SUN = V(-0.34, 0, -0.94).normalize();

function flat(name: string, o: { fog?: boolean; side?: THREE.Side; map?: THREE.Texture } = {}) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: o.fog ?? true, side: o.side ?? THREE.FrontSide, map: o.map ?? null });
  m.name = name;
  return m;
}
const mix = (a: string, b: string, u: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, u)));

function geom(pos: number[], col: number[]): G {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
/** colour of a needle vertex: h 0..1 up the tree, out 0 at the trunk .. 1 at the tip, a = its direction */
function needle(h: number, out: number, a: number, k = 1): THREE.Color {
  const c = mix('#0a2836', '#1b5c58', h * 0.7 + out * 0.5 - 0.1);
  const sun = Math.max(0, Math.cos(a) * SUN.x + Math.sin(a) * SUN.z);
  c.lerp(new THREE.Color('#d08a62'), sun * sun * out * (0.25 + 0.4 * h));
  if (Math.sin(a) > 0.3) c.lerp(new THREE.Color('#3a86a0'), out * 0.22 * h);
  return c.multiplyScalar(k);
}

/** near: real boughs, each a drooping serrated blade */
function nearTree(seed: number): G {
  const pos: number[] = [], col: number[] = [];
  const tiers = 11, per = 6, seg = 3;
  const tri = (p: THREE.Vector3[], c: THREE.Color[]) => { for (let i = 0; i < 3; i++) { pos.push(p[i].x, p[i].y, p[i].z); col.push(c[i].r, c[i].g, c[i].b); } };
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, r = 0.24 * (1 - u) ** 0.85 + 0.02, y = 0.1 + 0.86 * u + r * 0.2;
    for (let k = 0; k < per; k++) {
      const a = (k + hash(t, seed) + hash(t * 11 + k, seed + 1) * 0.4) / per * TAU, l = r * (0.78 + 0.42 * hash(t * 13 + k, seed + 2)), yy = y + (hash(t * 7 + k, seed + 3) - 0.5) * 0.04;
      const dx = Math.cos(a), dz = Math.sin(a), rows: THREE.Vector3[][] = [], cs: THREE.Color[][] = [];
      for (let i = 0; i <= seg; i++) {
        const v = i / seg, w = l * 0.38 * Math.sin(Math.PI * Math.min(1, 0.14 + v * 0.86)) * (i % 2 ? 1 : 0.62) * (i === seg ? 0.1 : 1);
        const py = yy + l * (-0.4 * v + 0.24 * v * v * v), px = dx * l * v, pz = dz * l * v;
        rows.push([V(px + dz * w, py - l * 0.08, pz - dx * w), V(px, py + l * 0.06, pz), V(px - dz * w, py - l * 0.08, pz + dx * w)]);
        const tone = 0.85 + 0.3 * hash(t * 3 + k, seed + 7);
        cs.push([needle(u, v * 0.75, a, tone), needle(u, v + 0.15, a, tone * 1.12), needle(u, v * 0.75, a, tone * 0.82)]);
      }
      for (let i = 0; i < seg; i++) for (let s = 0; s < 2; s++) {
        tri([rows[i][s], rows[i][s + 1], rows[i + 1][s + 1]], [cs[i][s], cs[i][s + 1], cs[i + 1][s + 1]]);
        tri([rows[i][s], rows[i + 1][s + 1], rows[i + 1][s]], [cs[i][s], cs[i + 1][s + 1], cs[i + 1][s]]);
      }
    }
  }
  const trunk = paint(cyl(0.028, 0.006, 0.93, 6), '#3a2632');
  const top = paint(cyl(0.025, 0, 0.09, 6).translate(0, 0.91, 0), '#1d5c56');
  const g = geom(pos, col); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return join([g, trunk, top]);
}
/** mid: four or five skirts of branches with torn lower edges, dark under the tier above, light at the tips */
function tierTree(seed: number, tiers: number, sides: number, broad: number): G {
  const pos: number[] = [], col: number[] = [];
  const tri = (p: [THREE.Vector3, THREE.Color][]) => { for (const [v, c] of p) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } };
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, r = broad * (1 - u * 0.8) * (0.9 + 0.2 * hash(t, seed + 3)), y0 = 0.13 + 0.77 * u, gap = 0.77 / tiers, top = Math.min(1.02, y0 + gap * (t === tiers - 1 ? 1.9 : 1.45));
    const apex: [THREE.Vector3, THREE.Color] = [V(0, top, 0), needle(u, 0, 1.6, 0.55)];
    const rim: [THREE.Vector3, THREE.Color][] = [];
    for (let k = 0; k < sides; k++) {
      const tip = k % 2 === 0, a = (k + 0.5 * hash(t * 5 + k, seed) + t * 0.4) / sides * TAU;
      const rr = r * (tip ? 0.9 + 0.35 * hash(t * 17 + k, seed) : 0.52), yy = y0 + (tip ? -0.04 * hash(t + k * 3, seed) - 0.012 : gap * 0.3);
      const c = needle(u + 0.25, tip ? 1.15 : 0.45, a, tip ? 1.18 : 0.72);
      const sun = Math.cos(a) * SUN.x + Math.sin(a) * SUN.z;
      if (tip && sun > 0) c.lerp(new THREE.Color('#e8a270'), sun * 0.45);
      if (sun < -0.2) c.multiplyScalar(0.82);
      rim.push([V(Math.cos(a) * rr, yy, Math.sin(a) * rr), c]);
    }
    for (let k = 0; k < sides; k++) tri([apex, rim[(k + 1) % sides], rim[k]]);
  }
  return geom(pos, col);
}
/** far: three ragged cones */
function coneTree(seed: number, tiers: number, sides: number): G { return tierTree(seed, tiers, sides, 0.27); }

/** the path from the foot of the ladder round to the river */
const PATH: [number, number][] = [[3.4, 0.9], [4.6, 4], [3, 8], [-1, 9.5], [-4.5, 8], [-6.5, 10], [-9, 9.5], [-12, 11]];
function toPath(x: number, z: number) {
  let d = 1e9;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}
/** clearings: x, z, radius */
const GLADES: [number, number, number][] = [[0, 0, 7], [15, 9, 5.5], [-3, -34, 6], [22, -18, 6.5], [13, 27, 5], [-27, 12, 6], [31, -46, 7]];
const gladeAt = (x: number, z: number) => Math.max(0, ...GLADES.map(([gx, gz, r]) => 1 - Math.hypot(x - gx, z - gz) / r));

/** undergrowth: a fern (a fan of bent blades) and a bush (a lumpy dome) */
function fern(): G {
  const pos: number[] = [], col: number[] = [];
  const dark = new THREE.Color('#12403c'), lit = new THREE.Color('#2e6e5e');
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, dx = Math.cos(a), dz = Math.sin(a), mid = V(dx * 0.5, 0.55, dz * 0.5), tip = V(dx, 0.22, dz), w = 0.18;
    for (const [p, c] of [[V(0, 0.1, 0), dark], [V(mid.x + dz * w, mid.y, mid.z - dx * w), lit], [tip, lit], [V(0, 0.1, 0), dark], [tip, lit], [V(mid.x - dz * w, mid.y - 0.08, mid.z + dx * w), dark]] as [THREE.Vector3, THREE.Color][]) { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
  }
  return geom(pos, col);
}
function bush(): G {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, pos: number[] = [], col: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.4 * (hash(Math.round(x * 9) * 31 + Math.round(z * 9) * 7 + Math.round(y * 9), 4) - 0.5);
    pos.push(x * k, Math.max(-0.1, y * 0.7 + 0.3) * k, z * k);
    const c = mix('#0f3236', '#37705c', y * 0.7 + 0.35); if (x < -0.3) c.lerp(new THREE.Color('#8a7a62'), 0.35);
    col.push(c.r, c.g, c.b);
  }
  return geom(pos, col);
}

export interface Forest { root: THREE.Group; update: (s: State) => void; trees: number }

export function forest(): Forest {
  const root = new THREE.Group();
  const still = (o: THREE.Object3D) => { o.matrixAutoUpdate = false; o.updateMatrix(); root.add(o); return o; };

  // ------------------------------------------------------------ sky
  const skyStops: [number, string][] = [[-0.2, '#1d4257'], [0.0, '#46798a'], [0.04, '#5b93a0'], [0.1, '#3c7690'], [0.19, '#285678'], [0.34, '#1b3a66'], [0.6, '#152650'], [1.0, '#0f1838']];
  const skyAt = (e: number) => { let i = 0; while (i < skyStops.length - 2 && e > skyStops[i + 1][0]) i++; return mix(skyStops[i][1], skyStops[i + 1][1], (e - skyStops[i][0]) / (skyStops[i + 1][0] - skyStops[i][0])); };
  const R = 196, skyG = new THREE.SphereGeometry(R, 64, 44).toNonIndexed(), sp = skyG.attributes.position, sc = new Float32Array(sp.count * 3);
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i) / R, y = sp.getY(i) / R, z = sp.getZ(i) / R, h = Math.hypot(x, z) || 1, az = (x * SUN.x + z * SUN.z) / h, e = Math.asin(Math.max(-1, Math.min(1, y)));
    const c = skyAt(e), w = Math.max(0, az);
    // the red-gold line where the sun went, a rose flush above it
    c.lerp(new THREE.Color('#c9607a'), Math.pow(w, 3) * Math.exp(-(((e - 0.085) / 0.04) ** 2)) * 0.75);
    c.lerp(new THREE.Color('#ff8a48'), Math.pow(w, 2) * Math.exp(-(((e - 0.042) / 0.032) ** 2)) * 0.95);
    c.lerp(new THREE.Color('#ffd27a'), Math.pow(w, 8) * Math.exp(-(((e - 0.034) / 0.02) ** 2)));
    sc[i * 3] = c.r; sc[i * 3 + 1] = c.g; sc[i * 3 + 2] = c.b;
  }
  skyG.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sky = new THREE.Mesh(skyG, flat('tw_sky', { fog: false, side: THREE.BackSide })); sky.renderOrder = -10;
  still(sky);
  // long thin clouds lit from below
  const cloudTex = canvasTex('tw_cloud', 512, 128, (g, rnd) => {
    for (let i = 0; i < 110; i++) {
      const x = 80 + rnd() * 352, y = 64 + (rnd() - 0.5) * 36 * (1 - Math.abs(x - 256) / 256), rx = 20 + rnd() * 62;
      g.save(); g.translate(x, y); g.scale(1, 0.14 + rnd() * 0.1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    }
  });
  const cloudSpec: [number, number, number, number, string, number][] = [[-1.95, 0.105, 70, 8, '#e88a8a', 0.8], [-1.55, 0.15, 90, 9, '#7a6ca8', 0.7], [-1.15, 0.082, 55, 5, '#ffb07a', 0.75], [-2.35, 0.2, 80, 10, '#4f5890', 0.7], [-0.7, 0.19, 75, 9, '#56649a', 0.6], [-1.75, 0.29, 100, 12, '#34487c', 0.6], [0.4, 0.14, 80, 9, '#4a5a90', 0.55], [2.6, 0.18, 90, 10, '#4a5a90', 0.55]];
  const cp: number[] = [], cc: number[] = [], cu: number[] = [];
  for (const [a, e, w, h, col, op] of cloudSpec) {
    const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), o = new THREE.Object3D();
    o.position.set(Math.cos(a) * 184, Math.tan(e) * 184, Math.sin(a) * 184); o.lookAt(0, o.position.y * 0.7, 0); o.updateMatrix(); g.applyMatrix4(o.matrix);
    const c = new THREE.Color(col);
    for (let i = 0; i < g.attributes.position.count; i++) { cp.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); cu.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); cc.push(c.r, c.g, c.b, op); }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 4));
  const clouds = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: cloudTex, vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  clouds.renderOrder = -8; clouds.frustumCulled = false; root.add(clouds);
  // first stars
  const starG = new THREE.OctahedronGeometry(1, 0);
  const stars = [0, 1, 2].map(k => {
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true, depthWrite: false });
    const im = new THREE.InstancedMesh(starG, m, 110), M = new THREE.Matrix4();
    for (let i = 0; i < 110; i++) {
      const j = i * 3 + k, a = hash(j, 81) * TAU, e = 0.13 + 1.3 * hash(j, 82) ** 1.4, s = 0.17 + 0.42 * hash(j, 83) ** 4;
      M.makeScale(s, s, s).setPosition(Math.cos(a) * Math.cos(e) * 190, Math.sin(e) * 190, Math.sin(a) * Math.cos(e) * 190);
      im.setMatrixAt(i, M); im.setColorAt(i, new THREE.Color(['#cfd8ff', '#ffffff', '#ffe6c8'][j % 3]));
    }
    im.frustumCulled = false; root.add(im); return m;
  });

  // a thin young moon low on the right
  {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 3.4, -Math.PI / 2, Math.PI / 2, false);
    shape.quadraticCurveTo(4.6, 0, 0, -3.4);
    const az = 0.45, el = 0.118, at3 = V(Math.sin(az) * Math.cos(el) * 182, Math.sin(el) * 182, -Math.cos(az) * Math.cos(el) * 182);
    const moon = new THREE.Mesh(new THREE.ShapeGeometry(shape, 32), new THREE.MeshBasicMaterial({ color: '#fff3d0', fog: false, side: THREE.DoubleSide }));
    moon.position.copy(at3); moon.lookAt(0, 1.35, 0); moon.rotateZ(-0.5); still(moon); moon.lookAt(0, 1.35, 0); moon.rotateZ(-0.5); moon.updateMatrix();
    const halo = new THREE.Sprite(soft('tw_moonglow', '#cfd8ff', 0.3, true)); halo.material.fog = false; halo.position.copy(at3).multiplyScalar(0.99); halo.scale.set(20, 20, 1); root.add(halo);
  }

  // ------------------------------------------------------------ hills
  const vn = (x: number, s: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
  const hills = new Bin(), hillM = flat('tw_hill', { fog: false, side: THREE.DoubleSide });
  const ridge = (dist: number, base: number, amp: number, seed: number, low: string, top: string, trees: number) => {
    const n = 480, pos: number[] = [], col: number[] = [];
    const crest = (i: number) => {
      const a = (i % n) / n * TAU, k = (i % n) / n;
      const sunGap = 1 - 0.45 * Math.max(0, Math.cos(a) * SUN.x + Math.sin(a) * SUN.z) ** 6;
      return (base + amp * (vn(k * 18, seed) * 0.8 + vn(k * 47, seed + 1) * 0.3)) * sunGap + (i % 2 ? trees * (0.4 + hash(i % n, seed + 2)) : 0);
    };
    for (let i = 0; i < n; i++) {
      const q = (j: number, v: number): [THREE.Vector3, THREE.Color] => {
        const a = (j % n) / n * TAU, d = dist - (1 - v) * 3, y = v ? GY + crest(j) : GY - 1;
        const sun = Math.max(0, Math.cos(a) * SUN.x + Math.sin(a) * SUN.z);
        const c = v ? mix(top, '#8a5a7a', sun ** 4 * 0.45) : mix(low, '#6a6488', sun ** 4 * 0.35);
        return [V(Math.cos(a) * d, y, Math.sin(a) * d), c];
      };
      const a0 = q(i, 0), b0 = q(i + 1, 0), a1 = q(i, 1), b1 = q(i + 1, 1);
      for (const [p, c] of [a0, b0, b1, a0, b1, a1]) { pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); }
    }
    const g = geom(pos, col); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    hills.add(hillM, g);
  };
  ridge(188, 14, 11, 5, '#4d8092', '#3c6486', 0);
  ridge(174, 9, 9, 11, '#3d7080', '#2b4f72', 0.8);
  ridge(160, 5, 8, 23, '#2f5c6c', '#1f3f60', 1.6);
  hills.shadow(hillM, false, false); hills.flush(root);

  // ------------------------------------------------------------ ground and river
  const gp: number[] = [], gc: number[] = [], step = 5;
  const gcol = (x: number, z: number) => {
    const n = vn(x * 0.11 + 40, 3) * vn(z * 0.13 + 40, 4) + 0.5 * vn(x * 0.37 + z * 0.21 + 90, 5);
    const c = mix('#0b2430', '#1a4648', n);
    if (vn(x * 0.06 + 5, 14) * vn(z * 0.07 + 5, 15) > 0.42) c.lerp(new THREE.Color('#2c4a3a'), 0.7);
    c.lerp(new THREE.Color('#3b6a52'), Math.min(1, gladeAt(x, z) * 2.5) * (0.6 + 0.4 * vn(x * 0.5 + 9, 16)));
    const bank = Math.abs(x - riverX(z)) - riverW(z);
    if (bank < 3) c.lerp(new THREE.Color('#2b5a5c'), 1 - Math.max(0, bank) / 3);
    return c;
  };
  for (let x = -180; x < 180; x += step) for (let z = -180; z < 140; z += step) {
    if (Math.hypot(x, z) > 186) continue;
    for (const [px, pz] of [[x, z], [x, z + step], [x + step, z + step], [x, z], [x + step, z + step], [x + step, z]]) { const c = gcol(px, pz); gp.push(px, GY, pz); gc.push(c.r, c.g, c.b); }
  }
  still(new THREE.Mesh(geom(gp, gc), flat('tw_ground')));
  // the trodden path
  {
    const pp: number[] = [], pc: number[] = [];
    const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => V(x, GY + 0.05, z))), n = 80;
    const edge = (i: number, s: number) => { const q = curve.getPoint(i / n), t = curve.getTangent(i / n), w = 0.55 + 0.2 * vn(i * 0.4, 17); return V(q.x + t.z * w * s, q.y, q.z - t.x * w * s); };
    for (let i = 0; i < n; i++) for (const p of [edge(i, -1), edge(i, 1), edge(i + 1, 1), edge(i, -1), edge(i + 1, 1), edge(i + 1, -1)]) { pp.push(p.x, p.y, p.z); const c = mix('#4a4a48', '#74665a', vn(p.x * 0.9 + 3, 18)); pc.push(c.r, c.g, c.b); }
    still(new THREE.Mesh(geom(pp, pc), flat('tw_path', { side: THREE.DoubleSide })));
  }
  // the river: a ribbon that keeps the last light of the sky, ripples running down it
  const ripple = canvasTex('tw_ripple', 256, 512, (g, rnd) => {
    g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * 256, y = rnd() * 512, l = 8 + rnd() * 34, light = rnd() < 0.55;
      g.fillStyle = light ? `rgba(255,255,255,${0.35 + rnd() * 0.65})` : `rgba(30,30,60,${0.2 + rnd() * 0.3})`;
      for (const dy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x, y + dy, l, 1.2 + rnd() * 1.6, 0, 0, 7); g.fill(); }
    }
  });
  const rp: number[] = [], rc: number[] = [], ruv: number[] = [];
  const rcol = (z: number, u: number) => {
    const far = Math.min(1, Math.max(0, (-z - 10) / 90));
    const c = mix('#3f8c9c', '#e9a176', far);
    c.lerp(new THREE.Color('#ffd594'), Math.max(0, Math.sin(z * 0.06) - 0.3) * far);
    return c.lerp(new THREE.Color('#1c4f62'), Math.abs(u) ** 3 * 0.8);
  };
  for (let z = -156; z < 120; z += 2) {
    for (let k = 0; k < 4; k++) {
      const q = (zz: number, i: number): [number, number, number] => { const u = i / 2 - 1; return [riverX(zz) + u * riverW(zz), zz, u]; };
      for (const [x, zz, u] of [q(z, k), q(z + 2, k), q(z + 2, k + 1), q(z, k), q(z + 2, k + 1), q(z, k + 1)]) { const c = rcol(zz, u); rp.push(x, GY + 0.06, zz); rc.push(c.r, c.g, c.b); ruv.push((u + 1) * 0.5, zz / 26); }
    }
  }
  const rg = geom(rp, rc); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
  const riverM = flat('tw_river', { map: ripple }); riverM.color.setScalar(1.5);
  still(new THREE.Mesh(rg, riverM));

  // ------------------------------------------------------------ spruces
  const treeM = windy(flat('tw_tree', { side: THREE.DoubleSide }) as any, { k: 0.09, h0: 0.15, h1: 1 }) as unknown as THREE.MeshBasicMaterial;
  type Spot = [number, number, number];
  const near: Spot[] = [], mid: Spot[] = [], far: Spot[] = [];
  const free = (x: number, z: number) => Math.abs(x - riverX(z)) > riverW(z) + 1.2 && Math.hypot(x, z) > 6 && !(z > -1 && z < 16 && Math.abs(x) < 6.5) && toPath(x, z) > 1.7 && gladeAt(x, z) < 0.12;
  // a cut through the wood, so that the water glints at the lantern's height: nothing there stands higher than the line of sight
  const tallest = (x: number, z: number) => {
    const d = 3.5 - z, k = (x - 0.25) / Math.max(1, d);
    return z < -6 && k > -0.47 && k < -0.2 && d < 68 ? 10.35 * (1 - d / 70) - 0.6 : 99;
  };
  // a few chosen tall ones frame the view through the back of the cabin
  const chosen: Spot[] = [[-9.5, -15, 9.4], [-3.4, -24, 7.6], [-14.5, -23, 10], [3.5, -17, 8.8], [9, -12, 10.2], [13, -26, 9], [-12, -8, 7.4], [8, -4, 8], [-9, 3, 7.6], [10, 6, 7]];
  near.push(...chosen.map(([x, z, h]) => [x, z, Math.min(h, tallest(x, z))] as Spot).filter(q => q[2] > 1.6));
  const cell = (r0: number, r1: number, d: number, list: Spot[], seed: number, hmin: number, hmax: number) => {
    for (let x = -r1; x <= r1; x += d) for (let z = -r1; z <= r1; z += d) {
      const i = Math.round(x * 31 + z * 977 + seed * 7919), px = x + (hash(i, seed) - 0.5) * d * 1.5, pz = z + (hash(i, seed + 1) - 0.5) * d * 1.5, r = Math.hypot(px, pz);
      if (r < r0 || r >= r1 || !free(px, pz)) continue;
      // fewer behind the lens' side of the world
      if (pz > 55 || (pz > 30 && hash(i, seed + 4) < 0.4)) continue;
      const clump = vn(px * 0.09 + 30, 8) + vn(pz * 0.08 + 30, 9);
      if (clump < 0.62 && hash(i, seed + 6) < 0.45) continue;
      const h = Math.min(tallest(px, pz), (hmin + (hmax - hmin) * hash(i, seed + 2) ** 1.4) * (0.8 + clump * 0.2));
      if (h > 1.6) list.push([px, pz, h]);
    }
  };
  cell(9, 26, 5, near, 1, 4, 7);
  cell(26, 66, 3.8, mid, 2, 3.8, 8);
  cell(6, 26, 3.6, mid, 5, 2.2, 4.4);
  cell(66, 156, 3.9, far, 3, 4.5, 9);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0);
  const place = (g: G, list: Spot[], seed: number) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(g, treeM, list.length);
    list.forEach(([x, z, h], i) => {
      Q.setFromAxisAngle(up, (hash(i, seed) - 0.5) * 0.9);
      const w = h * (0.86 + 0.36 * hash(i, seed + 1));
      M.compose(V(x, GY - 0.1, z), Q, V(w, h, w)); im.setMatrixAt(i, M);
      const k = 0.82 + 0.36 * hash(i, seed + 2);
      im.setColorAt(i, new THREE.Color(k, k * (0.97 + 0.08 * hash(i, seed + 3)), k * 1.02));
    });
    im.frustumCulled = false; im.matrixAutoUpdate = false; root.add(im);
  };
  for (let v = 0; v < 3; v++) place(nearTree(v * 7 + 1), near.filter((_, i) => i % 3 === v), 40 + v);
  const close = mid.filter(([x, z]) => Math.hypot(x, z) < 40), off = mid.filter(([x, z]) => Math.hypot(x, z) >= 40);
  ([[5, 14, 0.25], [4, 14, 0.31], [5, 12, 0.2]] as const).forEach(([t, n, w], v) => place(tierTree(v * 5 + 2, t, n, w), close.filter((_, i) => i % 3 === v), 50 + v));
  ([[4, 10, 0.27], [4, 10, 0.22]] as const).forEach(([t, n, w], v) => place(tierTree(v * 7 + 3, t, n, w), off.filter((_, i) => i % 2 === v), 55 + v));
  // undergrowth round the tower
  const ferns: Spot[] = [], bushes: Spot[] = [];
  for (let i = 0; i < 2600; i++) {
    const r = 4 + 44 * Math.sqrt(hash(i, 91)) * (0.4 + 0.6 * hash(i, 94)), a = hash(i, 92) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x - riverX(z)) < riverW(z) + 0.8 || toPath(x, z) < 1.1) continue;
    // in patches
    if (vn(x * 0.22 + 7, 12) + vn(z * 0.22 + 7, 13) < 0.95) continue;
    (hash(i, 93) < 0.6 ? ferns : bushes).push([x, z, 0.3 + 0.45 * hash(i, 95)]);
  }
  place(fern(), ferns, 70); place(bush(), bushes, 71);
  for (let v = 0; v < 2; v++) place(coneTree(v * 3 + 9, 3, 7), far.filter((_, i) => i % 2 === v), 60 + v);

  // ------------------------------------------------------------ mist between the trees: two drifting copies
  const mistTex = canvasTex('tw_mist', 512, 256, (g, rnd) => {
    // ragged wisps: many thin streaks of different length round a few heaps, nothing with a clean outline
    const heaps: [number, number][] = [[150, 140], [250, 120], [350, 138], [300, 160], [200, 108]];
    for (let i = 0; i < 260; i++) {
      const [hx, hy] = heaps[i % heaps.length], x = hx + (rnd() - 0.5) * 190, y = hy + (rnd() - 0.5) * 66, r = 8 + rnd() * rnd() * 56;
      if (x - r * 2.2 < 4 || x + r * 2.2 > 508) continue;
      g.save(); g.translate(x, y); g.scale(2.2, 0.34 + rnd() * 0.4);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,255,255,0.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }
  });
  const spots: [number, number, number, number][] = [[-16, -34, 34, 0], [10, -46, 40, 1], [-30, -62, 56, 2], [22, -72, 50, 3], [-6, -88, 70, 4], [-48, -100, 66, 5], [40, -108, 70, 6], [4, -126, 90, 7], [-24, -20, 22, 8], [18, -18, 20, 9], [30, -36, 30, 10], [-44, -40, 40, 11], [-70, -76, 60, 12], [66, -60, 56, 13], [-12, -52, 26, 14], [-20, 14, 26, 15], [24, 18, 30, 16], [-36, 30, 34, 17], [-22, -112, 60, 18], [56, -130, 80, 19], [-70, -132, 80, 20], [-8, -30, 18, 21]];
  const mists = [0, 1].map(k => {
    const m = new THREE.MeshBasicMaterial({ map: mistTex, color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false, fog: true });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 0.5), m, spots.length);
    spots.forEach(([, z], i) => im.setColorAt(i, mix('#4f8aa4', '#b08ca8', Math.max(0, (-z - 40) / 90) + (i % 3) * 0.08)));
    im.frustumCulled = false; im.renderOrder = 2; im.name = 'tw_mist' + k; root.add(im); return im;
  });
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0));

  // ------------------------------------------------------------ birds going home
  const wing = [0, 0, 0, -0.5, 0, 0.06, -0.22, 0, 0.14, 0, 0, 0, 0.22, 0, 0.14, 0.5, 0, 0.06];
  const flock: [number, number, number][] = [[-15.5, 7.8, -62], [-13.6, 8.6, -66], [-17.6, 8.3, -65], [-11.8, 7.4, -62], [-19.5, 6.8, -70]];
  const birdG = new THREE.BufferGeometry();
  birdG.setAttribute('position', new THREE.Float32BufferAttribute(flock.flatMap(() => wing), 3));
  const birds = new THREE.Mesh(birdG, new THREE.MeshBasicMaterial({ color: '#16213a', side: THREE.DoubleSide })); birds.frustumCulled = false; root.add(birds);

  // the glow of the sunken sun
  const glowS = new THREE.Sprite(soft('tw_sunglow', '#ff8c50', 0.34, true)); glowS.material.fog = false;
  glowS.position.set(SUN.x * 150, 3, SUN.z * 150); glowS.scale.set(90, 20, 1); root.add(glowS);

  const trees = near.length + mid.length + far.length;
  return {
    root, trees,
    update(s: State) {
      const c = clock(s), d = drift(c);
      ripple.offset.y = c.ph;
      stars.forEach((m, k) => { m.opacity = 0.62 + 0.38 * cyc(c, 2, k * 0.33); });
      clouds.rotation.y = 0.012 * cyc(c, 4, 0.21);
      mists.forEach((im, k) => {
        const off = k ? d.d1 : d.d0, w = k ? d.w1 : d.w0;
        (im.material as THREE.MeshBasicMaterial).opacity = 0.62 * w;
        spots.forEach(([x, z, size, id], i) => {
          const sz = size * (k ? 0.86 : 1);
          M.compose(V(x + off * 7 * (id % 2 ? 1 : -1) + (k ? 5 : 0), GY + 3.3 + (id % 4) * 0.55 + (-z > 80 ? 1.6 : 0), z + (k ? 4 : 0)), tilt, V(sz, sz * 0.8, 1));
          im.setMatrixAt(i, M);
        });
        im.instanceMatrix.needsUpdate = true;
      });
      const bp = birdG.attributes.position as THREE.BufferAttribute;
      flock.forEach(([x, y, z], i) => {
        const bx = x + 1.6 * Math.sin(TAU * (c.ph + i * 0.03)), by = y + 0.35 * cyc(c, 4, i * 0.27), bz = z + 1.2 * Math.cos(TAU * (c.ph + i * 0.03));
        const flap = cyc(c, 0.66, i * 0.37), s = 1.15 + 0.2 * (i % 2);
        for (let j = 0; j < 6; j++) bp.setXYZ(i * 6 + j, bx + wing[j * 3] * s, by + (j === 1 || j === 5 ? flap * 0.26 : j === 2 || j === 4 ? flap * 0.12 : 0) * s, bz + wing[j * 3 + 2] * s);
      });
      bp.needsUpdate = true;
    },
  };
}
