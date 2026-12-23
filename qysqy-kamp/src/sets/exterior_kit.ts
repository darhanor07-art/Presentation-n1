// Small shared helpers of the exterior and the hall sets: a per-material merge bin, snow shapes, self-lit materials.
import * as THREE from 'three';
import { hash, mesh, tube } from '../lib/geo';
import { canvasTex, mat, snowMat } from '../lib/tex';
import type { V3 } from '../types';

export type G = THREE.BufferGeometry;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** non-indexed copy with a colour per vertex (hex, or keeping the colours it has) times k */
export function paint(g: G, hex?: string, k = 1): G {
  const n = g.index ? g.toNonIndexed() : g;
  const count = n.attributes.position.count;
  if (hex || !n.attributes.color) {
    const c = new THREE.Color(hex ?? '#ffffff').multiplyScalar(k), a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return n;
}

function join(list: G[]): G {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as [string, number][]) {
    const a = new Float32Array(n * size);
    let o = 0;
    for (const g of list) {
      const src = g.attributes[name];
      if (src) a.set((src.array as Float32Array).subarray(0, src.count * size), o);
      o += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
}

/** collects parts per material and turns each material into one static mesh */
export class Bin {
  private parts = new Map<THREE.Material, { list: G[]; cast: boolean; receive: boolean }>();
  add(m: THREE.Material, g: G, hex?: string, k = 1) {
    let e = this.parts.get(m);
    if (!e) this.parts.set(m, (e = { list: [], cast: true, receive: true }));
    e.list.push(paint(g, hex, k));
    return this;
  }
  shadow(m: THREE.Material, cast: boolean, receive = true) {
    const e = this.parts.get(m);
    if (e) { e.cast = cast; e.receive = receive; }
  }
  flush(root: THREE.Object3D) {
    for (const [m, e] of this.parts) {
      const me = mesh(join(e.list), m, { cast: e.cast, receive: e.receive, name: m.name });
      me.matrixAutoUpdate = false;
      root.add(me);
    }
    this.parts.clear();
  }
}

/** a material that shows its vertex colours as light of its own (times emissiveIntensity): sky, mountains, baked rooms */
export function selfLit(key: string, o: { fog?: boolean; map?: THREE.Texture; side?: THREE.Side } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, roughness: 1, vertexColors: true, side: o.side ?? THREE.FrontSide });
  if (o.map) m.emissiveMap = o.map;
  m.fog = o.fog ?? true;
  m.name = key;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;');
  };
  m.customProgramCacheKey = () => 'selflit';
  return m;
}

export const paintMat = () => mat('kit_paint', { vc: true, rough: 0.72 });
export const snowVC = () => snowMat2();
let snowM: THREE.MeshStandardMaterial | null = null;
function snowMat2() {
  if (snowM) return snowM;
  snowM = snowMat('kit_snow');
  snowM.vertexColors = true;
  snowM.emissive.set('#2a2c66');
  return snowM;
}

export function vnoise(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (i: number, j: number) => hash(i * 374761 + j * 668265, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** a parametric surface: f(u, v) gives the point; normals are computed and smooth; faces +(du x dv) */
export function grid(nu: number, nv: number, f: (u: number, v: number) => THREE.Vector3, col?: (u: number, v: number, p: THREE.Vector3) => THREE.Color): G {
  const pos: number[] = [], uv: number[] = [], cs: number[] = [], ix: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = f(i / nu, j / nv);
    pos.push(p.x, p.y, p.z); uv.push(p.x, p.y + p.z);
    if (col) { const c = col(i / nu, j / nv, p); cs.push(c.r, c.g, c.b); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    ix.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/**
 * A soft sausage of snow lying along a path: width w, height h, rounded ends, lumpy, its sides bulging a little over the edge below.
 * The path is the top surface of what it lies on, along its middle.
 */
export function snowLoft(path: V3[], w: number, h: number, seed = 1, lump = 0.22): G {
  const curve = path.length === 2 ? new THREE.LineCurve3(V(...path[0]), V(...path[1])) : new THREE.CatmullRomCurve3(path.map(p => V(...p)), false, 'centripetal');
  const len = curve.getLength(), nu = Math.max(5, Math.min(56, Math.round(len / Math.max(0.09, w * 0.75)))), nv = 6;
  return grid(nu, nv, (u, v) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = V(t.z, 0, -t.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    const up = V(0, 1, 0).addScaledVector(t, -t.y).normalize();
    const r = Math.min(len / 2, Math.max(w * 0.6, h));
    const e = Math.min(1, Math.min(u, 1 - u) * len / r), taper = Math.sqrt(Math.max(0.02, 1 - (1 - e) * (1 - e)));
    const n = 1 + (vnoise(u * len / 0.45, seed * 3.1, seed) - 0.5) * 2 * lump;
    const a = -0.35 + v * (Math.PI + 0.7), ca = Math.cos(a), sa = Math.sin(a);
    const x = -ca * w / 2 * (Math.abs(ca) ** -0.25) * taper;
    const y = (sa > 0 ? sa ** 0.75 * h * n : sa * h * 0.55) * taper;
    return p.addScaledVector(side, Math.max(-w * 0.62, Math.min(w * 0.62, x))).addScaledVector(up, y);
  });
}

/** icicles hanging from the line a-b */
export function icicles(bin: Bin, m: THREE.Material, a: V3, b: V3, count: number, lmin: number, lmax: number, seed = 3) {
  for (let i = 0; i < count; i++) {
    const u = (i + hash(i, seed) * 0.9) / count, l = lmin + (lmax - lmin) * hash(i, seed + 1) ** 2;
    const g = new THREE.ConeGeometry(0.011 + l * 0.055, l, 5, 1, true);
    g.rotateX(Math.PI);
    g.translate(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - l / 2, a[2] + (b[2] - a[2]) * u);
    bin.add(m, g, '#cfe0ff');
  }
}

/** a wire with small bulbs sagging between the points */
export function lightString(bin: Bin, wireM: THREE.Material, bulbM: THREE.Material, pts: V3[], sag: number, step: number, r: number) {
  for (let s = 0; s < pts.length - 1; s++) {
    const a = V(...pts[s]), b = V(...pts[s + 1]), mid = a.clone().lerp(b, 0.5); mid.y -= sag * 2;
    const c = new THREE.QuadraticBezierCurve3(a, mid, b), n = Math.max(2, Math.round(a.distanceTo(b) / step));
    bin.add(wireM, tube([0, 0.25, 0.5, 0.75, 1].map(u => c.getPoint(u).toArray() as V3), 0.006, 4), '#20182a');
    for (let i = 0; i < n; i++) {
      const p = c.getPoint((i + 0.5) / n);
      const bulb = new THREE.OctahedronGeometry(r, 0); bulb.scale(1, 1.35, 1); bulb.translate(p.x, p.y - r * 1.5, p.z);
      bin.add(bulbM, bulb, ['#ffd27a', '#ffb04a', '#ffe3a6'][i % 3]);
    }
  }
}

/** a soft round alpha for flakes, smoke, spill of light */
export const dotTex = () => canvasTex('kit_dot', 128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

/** n soft billboard quads (facing +z) in one draw call */
export function puffs(name: string, n: number, color: string, strength: number, opacity: number): THREE.InstancedMesh {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(color), emissiveIntensity: strength, roughness: 1, alphaMap: dotTexAlpha(), transparent: true, opacity, depthWrite: false });
  m.name = name;
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, n);
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.name = name;
  return im;
}
const dotTexAlpha = () => canvasTex('kit_dota', 128, 128, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#cccccc'); gr.addColorStop(1, '#000000');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}, { srgb: false });
export const put = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, sy = s) => {
  const M = new THREE.Matrix4().makeScale(Math.max(1e-4, s), Math.max(1e-4, sy), 1); M.setPosition(x, y, z);
  im.setMatrixAt(i, M);
};
export function count(root: THREE.Object3D) {
  let tris = 0, calls = 0;
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    calls++;
    const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += n * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
  });
  return { tris: Math.round(tris), calls };
}
