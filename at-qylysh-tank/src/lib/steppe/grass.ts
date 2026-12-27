// The grass: real blades, instanced. Three rings of tufts round the lens plus drifts of flowers, chosen on the CPU cell by cell (hash of the cell, so
// nothing depends on the frame before), only what the lens can see. They grow out of the ground with distance; wind, colour and light in the shader.
import * as THREE from 'three';
import { clamp, hash, rng, smooth } from '../geo';
import { DIG, HOLE1, HOLES, SABRE, SADDLE, TANK, WELL, drift, ground, inSunflowers, laneAt, overDent, roadAt, tone, trackDent, vigor, vnoise } from './land';
import { fogCap, lambert, lin, v3 } from './shared';

type P = [number, number, number];
/** a little builder of blades and flat shapes. kind: 0 leaf, 1 stalk, 2 seed head, 3 feather awn, 4 wormwood, 5 petal (own colour) */
function builder() {
  const pos: number[] = [], nor: number[] = [], k: number[] = [], col: number[] = [], idx: number[] = [];
  const vert = (p: P, n: P, u: number, kind: number, c: THREE.Color | null) => {
    pos.push(...p); const l = Math.hypot(...n) || 1; nor.push(n[0] / l, n[1] / l, n[2] / l); k.push(u, kind); col.push(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0);
    return pos.length / 3 - 1;
  };
  return {
    vert, tri: (a: number, b: number, c: number) => idx.push(a, b, c),
    /** a tapering curved ribbon from `from`, leaning toward azimuth az */
    blade(from: P, h: number, az: number, lean: number, w: number, o: { seg?: number; kind?: number; droop?: number; twist?: number; u0?: number; u1?: number; tip?: number; c?: THREE.Color } = {}): P {
      const { seg = 3, kind = 0, droop = 0.3, twist = 1.2, u0 = 0, u1 = 1, tip = 0 } = o, dx = Math.cos(az), dz = Math.sin(az);
      const sa = az + Math.PI / 2 + (hash(pos.length, 5) - 0.5) * twist, sx = Math.cos(sa), sz = Math.sin(sa);
      const at = (t: number): P => { const r = h * lean * t ** 1.8; return [from[0] + dx * r, from[1] + h * (t - droop * lean * t ** 3), from[2] + dz * r]; };
      const n: P = [dx * 0.55, 0.75, dz * 0.55];
      let prev: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, p = at(t), ww = w / 2 * Math.max(tip, 1 - t ** 1.7 * 0.92), u = u0 + (u1 - u0) * t;
        const cur = i === seg && tip === 0 ? [vert(p, n, u, kind, o.c ?? null)] : [vert([p[0] - sx * ww, p[1], p[2] - sz * ww], n, u, kind, o.c ?? null), vert([p[0] + sx * ww, p[1], p[2] + sz * ww], n, u, kind, o.c ?? null)];
        if (prev.length) { if (cur.length === 2) idx.push(prev[0], prev[1], cur[1], prev[0], cur[1], cur[0]); else idx.push(prev[0], prev[1], cur[0]); }
        prev = cur;
      }
      return at(1);
    },
    /** a flat leaf or petal: a diamond from a to b, half width w */
    leaf(a: P, b: P, w: number, u: number, kind: number, c: THREE.Color | null = null, n: P = [0, 1, 0]) {
      const d: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      let s: P = [d[2] * n[1] - d[1] * n[2], d[0] * n[2] - d[2] * n[0], d[1] * n[0] - d[0] * n[1]];
      let l = Math.hypot(...s); if (l < 1e-6) { s = [1, 0, 0]; l = 1; }
      const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const i = vert(a, n, u, kind, c), j = vert([m[0] + s[0] / l * w, m[1] + s[1] / l * w, m[2] + s[2] / l * w], n, u, kind, c), q = vert(b, n, u, kind, c), t = vert([m[0] - s[0] / l * w, m[1] - s[1] / l * w, m[2] - s[2] / l * w], n, u, kind, c);
      idx.push(i, j, q, i, q, t);
    },
    geo() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    },
  };
}
type B = ReturnType<typeof builder>;
/** blades in a clump: n of them, radius rad, height h0..h1 */
function clump(b: B, r: () => number, n: number, rad: number, h0: number, h1: number, w: number, o: { seg?: number; lean?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * rad, out = d / rad;
    b.blade([Math.cos(a) * d, -0.01, Math.sin(a) * d], h0 + (h1 - h0) * r() * (1 - 0.3 * out), a + (r() - 0.5) * 1.2, (o.lean ?? 0.6) * (0.25 + out + 0.5 * r()), w * (0.7 + 0.6 * r()), { seg: o.seg ?? 3, droop: 0.25 + 0.3 * r() });
  }
}
function tuft(type: 'dense' | 'feather' | 'stalk' | 'worm', near: boolean, seed: number) {
  const b = builder(), r = rng(seed), W = near ? 1 : 1.9, seg = near ? 3 : 2;
  if (type === 'dense') clump(b, r, near ? 22 : 11, near ? 0.11 : 0.2, 0.16, 0.44, 0.013 * W, { seg });
  if (type === 'feather') {
    clump(b, r, near ? 11 : 6, near ? 0.08 : 0.15, 0.18, 0.4, 0.01 * W, { seg, lean: 0.75 });
    for (let i = 0; i < (near ? 8 : 5); i++) {
      const a = r() * 6.283, d = r() * 0.06;
      const top = b.blade([Math.cos(a) * d, 0, Math.sin(a) * d], 0.34 + r() * 0.2, a, 0.22 + r() * 0.2, 0.004 * W, { seg: 2, kind: 1, droop: 0.1, u1: 0.8, tip: 0.7 });
      // the awn: the shader lays it out down the wind
      for (let j = 0; j < (near ? 1 : 1); j++) b.blade(top, 0.1 + r() * 0.08, a, 0.45, 0.0045 * W, { seg: near ? 4 : 2, kind: 3, droop: 0.9, twist: 0.6 });
    }
  }
  if (type === 'stalk') {
    clump(b, r, near ? 9 : 4, 0.09, 0.12, 0.3, 0.012 * W, { seg: 2 });
    for (let i = 0; i < (near ? 7 : 4); i++) {
      const a = r() * 6.283, d = r() * 0.07, h = 0.38 + r() * 0.24;
      const top = b.blade([Math.cos(a) * d, 0, Math.sin(a) * d], h, a, 0.12 + r() * 0.3, 0.006 * W, { seg: 2, kind: 1, droop: 0.15, u1: 0.75, tip: 0.6 });
      const up: P = [top[0] + Math.cos(a) * 0.012, top[1] + 0.052, top[2] + Math.sin(a) * 0.012], w = 0.0065 * (near ? 1 : 2);
      b.leaf(top, up, w, 0.9, 2, null, [1, 0.3, 0]); if (near) b.leaf(top, up, w, 0.9, 2, null, [0, 0.3, 1]);
    }
  }
  if (type === 'worm') {
    for (let i = 0; i < (near ? 13 : 7); i++) {
      const a = r() * 6.283, d = r() * 0.1, h = 0.18 + r() * 0.2, lean = 0.2 + r() * 0.6, from: P = [Math.cos(a) * d, 0, Math.sin(a) * d];
      const top = b.blade(from, h, a, lean, 0.007 * W, { seg: 2, kind: 1, droop: 0.1, u1: 0.5, tip: 0.6 });
      for (let j = 0; j < (near ? 7 : 4); j++) {
        const t = 0.35 + 0.65 * (j / (near ? 7 : 4)), p: P = [from[0] + (top[0] - from[0]) * t * t, top[1] * t, from[2] + (top[2] - from[2]) * t * t], q = a + (r() - 0.5) * 5;
        b.leaf(p, [p[0] + Math.cos(q) * 0.04, p[1] + 0.035 + r() * 0.03, p[2] + Math.sin(q) * 0.04], (near ? 0.011 : 0.022), 0.35 + 0.65 * t, 4, null, [Math.cos(q) * 0.3, 0.8, Math.sin(q) * 0.3]);
      }
    }
  }
  return b.geo();
}
/** far ridges: a serrated comb of tussocks that catches the light */
function comb(seed: number) {
  const b = builder(), r = rng(seed);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 17; i++) {
    const x = (i / 16 - 0.5) * 2.6 + (r() - 0.5) * 0.2, z = (row - 0.5) * 0.8 + Math.sin(x * 2.1 + row * 2) * 0.25 + (r() - 0.5) * 0.3, h = (0.16 + 0.26 * r()) * (1 - 0.5 * Math.abs(x) / 1.5), w = 0.08 + 0.08 * r();
    const n: P = [(r() - 0.5) * 0.6, 0.8, 0.4];
    const a = b.vert([x - w, -0.02, z], n, 0.1, 0, null), c = b.vert([x + w, -0.02, z], n, 0.1, 0, null), d = b.vert([x + (r() - 0.5) * 0.2, h, z + (r() - 0.5) * 0.15], n, 1, 0, null);
    b.tri(a, c, d);
  }
  return b.geo();
}
function flower(type: number, seed: number) {
  const b = builder(), r = rng(seed);
  const red = lin('#e0341c'), red2 = lin('#ff6a2a'), blue = lin('#3f5fe0'), yellow = lin('#ffc81e'), white = lin('#e8e2d0'), dark = lin('#241218'), blue2 = lin('#7a8cff');
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.283, d = 0.03 + r() * 0.13, h = 0.24 + r() * 0.22;
    const top = b.blade([Math.cos(a) * d, 0, Math.sin(a) * d], h, a, 0.12 + 0.2 * r(), 0.006, { seg: 2, kind: 1, droop: 0.1, u1: 0.7, tip: 0.7 });
    b.blade([Math.cos(a) * d, 0, Math.sin(a) * d], h * 0.5, a + 2, 0.8, 0.012, { seg: 2 });
    const petal = (n: number, len: number, wid: number, lift: number, c: THREE.Color, at: P = top) => {
      for (let j = 0; j < n; j++) { const q = j / n * 6.283 + i; b.leaf(at, [at[0] + Math.cos(q) * len * 0.66, at[1] + lift * 0.66, at[2] + Math.sin(q) * len * 0.66], wid * 0.62, 0.9, 5, c, [Math.cos(q) * -0.35, 1, Math.sin(q) * -0.35]); }
    };
    if (type === 0) { petal(5, 0.04, 0.03, 0.022, i % 3 ? red : red2); petal(3, 0.012, 0.007, 0.018, dark); }
    else if (type === 1) { petal(8, 0.028, 0.008, 0.012, blue); petal(4, 0.012, 0.006, 0.016, blue2); }
    else {
      const c = type === 2 ? yellow : white;
      for (let j = 0; j < 6; j++) { const q = j * 1.05, e: P = [top[0] + Math.cos(q) * (j ? 0.022 : 0), top[1] + 0.014 + (j % 2) * 0.006, top[2] + Math.sin(q) * (j ? 0.022 : 0)]; petal(4, 0.017, 0.01, 0.003, c, e); }
    }
  }
  return b.geo();
}

const VHEAD = /* glsl */`
attribute vec3 iPos; attribute vec4 iA; attribute vec4 iB; attribute vec2 aK; attribute vec3 aC;
varying vec3 vC; varying vec3 vW; varying float vTr;
`;
const VBEGIN = /* glsl */`
vec3 transformed;
{
  float u = aK.x, kind = aK.y, seed = iA.w;
  vec3 q = position * vec3(iA.z, iA.y, iA.z);
  float cs = cos(iA.x), sn = sin(iA.x); q.xz = mat2(cs, -sn, sn, cs) * q.xz;
  // wind: waves of gust running over the field
  vec2 wd = vec2(0.92, 0.39);
  float ph = dot(iPos.xz, wd);
  float gust = 0.5 + 0.5 * sin(ph * 0.33 - uT * 2.3 + 2.0 * sin(dot(iPos.xz, vec2(-0.39, 0.92)) * 0.13 + uT * 0.21));
  gust = gust * gust * (0.6 + 0.4 * sin(ph * 0.071 - uT * 0.7));
  float fl = sin(uT * 5.3 + seed * 40.0 + ph * 1.7);
  float tr = iB.y;
  float hgt = max(q.y, 0.0);
  float sway = uWind * (1.0 - tr);
  vec2 off = wd * sway * (0.05 + 0.3 * gust + 0.022 * fl) * hgt * (0.3 + u * u);
  if (kind > 2.5 && kind < 3.5) { off += wd * sway * u * u * (0.09 + 0.09 * gust) * iA.y + vec2(-wd.y, wd.x) * sin(u * 7.0 - uT * 6.0 + seed * 20.0) * 0.025 * u * sway; q.y -= 0.03 * u * u * iA.y; }
  q.xz += off; q.y -= dot(off, off) * 0.55 / max(0.25, hgt + 0.1);
  // pressed down: laid along the lane
  if (tr > 0.001) { float a = seed * 6.283; vec2 lay = normalize(vec2(sin(a) * 0.6, -1.0 + cos(a) * 0.4)); q.xz += lay * hgt * tr * 0.85; q.y *= 1.0 - 0.82 * tr; }
  vec3 w = iPos + q;
  // nothing stands in the lens
  float dl = distance(w, cameraPosition);
  // awns and petals are pale and flat: they keep further off
  float nr = kind > 2.5 && kind < 3.5 ? 0.8 : (kind > 4.5 ? 0.4 : 0.0);
  w = mix(iPos, w, smoothstep(0.3 + nr, 0.75 + nr * 1.3, dl));
  transformed = w; vW = w;

  // colour: violet-brown at the root, the patch's own colour, pale tips
  float tn = iB.x;
  vec3 base = ${v3('#4a2c40')};
  float a1 = smoothstep(0.24, 0.42, tn), a2 = smoothstep(0.6, 0.76, tn);
  vec3 mid = mix(mix(${v3('#8c5638')}, ${v3('#b88634')}, a1), ${v3('#b3a06c')}, a2);
  vec3 tip = mix(mix(${v3('#dca25e')}, ${v3('#f6cf66')}, a1), ${v3('#fbeeb8')}, a2);
  if (iB.w > 0.5) { mid = ${v3('#777238')}; tip = ${v3('#cfc466')}; }
  float gk = smoothstep(0.0, 0.5, uGreen * 2.0 - (1.0 - u) - fract(seed * 7.3) * 0.45);
  base = mix(base, ${v3('#1f3a30')}, smoothstep(0.3, 1.0, uGreen));
  mid = mix(mid, mix(${v3('#3f7a26')}, ${v3('#6c9a2e')}, tn), gk);
  tip = mix(tip, mix(${v3('#a8d440')}, ${v3('#dbe870')}, tn), gk);
  vec3 c = u < 0.45 ? mix(base, mid, u / 0.45) : mix(mid, tip, (u - 0.45) / 0.55);
  float tr2 = u * u;
  if (kind > 1.5 && kind < 2.5) tr2 = 0.35;
  if (kind > 1.5 && kind < 2.5) c = mix(mix(${v3('#6e4434')}, ${v3('#c49a64')}, fract(seed * 3.7)), ${v3('#8aa83a')}, smoothstep(0.4, 0.9, uGreen));
  if (kind > 2.5 && kind < 3.5) { c = mix(${v3('#b8a47e')}, ${v3('#f2ead4')}, u); c = mix(c, ${v3('#e6edc8')}, uGreen * 0.6); tr2 = 0.35 + 0.45 * u; }
  if (kind > 3.5 && kind < 4.5) c = mix(${v3('#4c5052')}, ${v3('#b9c6a8')}, smoothstep(0.2, 1.0, u)) * (0.85 + 0.3 * fract(seed * 5.1));
  if (kind > 4.5) { c = aC; tr2 = 0.45; }
  c *= (0.82 + 0.36 * fract(seed * 13.7) + 0.3 * gust * u * sway) * (1.0 - 0.38 * iB.z);
  // snow: caught at the root and on the windward side, at last on all but the tall stalks
  if (uSnow > 0.0) {
    float windward = dot(normalize(vec2(q.x, q.z) + 0.0001), -wd);
    float s = smoothstep(-0.1, 0.35, uSnow * 1.25 - u * 0.95 + windward * 0.22 + fract(seed * 3.1) * 0.25 - 0.3) * smoothstep(0.0, 0.12, uSnow);
    s = max(s, smoothstep(0.75, 1.0, uSnow) * (kind > 0.5 && kind < 2.5 ? 0.2 : 0.75));
    c = mix(c, ${v3('#e4eafc')}, s); tr2 *= 1.0 - 0.8 * s;
  }
  c = mix(c, c * vec3(0.55, 0.5, 0.62), uWet * (1.0 - 0.5 * u));
  vC = c; vTr = tr2;
}
`;
const VNORMAL = /* glsl */`
vec3 objectNormal;
{ float cs = cos(iA.x), sn = sin(iA.x); objectNormal = vec3(normal.x * cs + normal.z * sn, normal.y, -normal.x * sn + normal.z * cs); }
`;
function grassMat(key: string, receive: boolean) {
  return lambert({
    key, vHead: VHEAD, vNormal: VNORMAL, vBegin: VBEGIN,
    fHead: 'varying vec3 vC; varying vec3 vW; varying float vTr;\n',
    fColor: 'diffuseColor.rgb = vC;',
    // one normal for both sides: a blade must not turn black seen from behind
    fNormal: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;',
    fLight: `{ float cl = cloudSun(vW.xz); reflectedLight.directDiffuse *= cl;
      #if NUM_DIR_LIGHTS > 0
        // the sun shines through the blades when it stands behind them
        float back = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0);
        float sh = ${receive ? '1.0' : '1.0'};
        reflectedLight.indirectDiffuse += vC * directionalLights[0].color * vTr * cl * sh * (0.05 + 0.34 * back * back);
      #endif
      reflectedLight.indirectDiffuse += vC * vC * 0.06; }`,
    fFog: fogCap('0.93'),
  }, { side: THREE.DoubleSide });
}

/** one kind of tuft: a pool of instances refilled from the lens every frame */
class Pool {
  mesh: THREE.Mesh; n = 0;
  private p: Float32Array; private a: Float32Array; private b: Float32Array; private attrs: THREE.InstancedBufferAttribute[];
  constructor(private geo: THREE.InstancedBufferGeometry, mat: THREE.Material, private max: number, receive: boolean) {
    this.p = new Float32Array(max * 3); this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4);
    this.attrs = ([['iPos', this.p, 3], ['iA', this.a, 4], ['iB', this.b, 4]] as const).map(([name, arr, size]) => { const x = new THREE.InstancedBufferAttribute(arr, size); x.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, x); return x; });
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = receive; this.mesh.castShadow = false; this.mesh.renderOrder = -3;     // before the ground, which then skips what the grass hides
  }
  add(x: number, y: number, z: number, yaw: number, h: number, w: number, seed: number, tn: number, tr: number, sage: number, dark = 0) {
    const i = this.n; if (i >= this.max) return;
    this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.a[i * 4] = yaw; this.a[i * 4 + 1] = h; this.a[i * 4 + 2] = w; this.a[i * 4 + 3] = seed;
    this.b[i * 4] = tn; this.b[i * 4 + 1] = tr; this.b[i * 4 + 2] = dark; this.b[i * 4 + 3] = sage;
  }
  flush() {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const x of this.attrs) { x.clearUpdateRanges(); x.addUpdateRange(0, Math.max(1, this.n) * x.itemSize); x.needsUpdate = true; }
  }
}

export interface GrassState { tall: number; snow: number; flowers: number; over: number; tracks: number; hole: number; open: number; trample: number; green: number }
/** places that keep the grass down [x, z, inner, outer, height left] */
const LOW: [number, number, number, number, number][] = [
  [SADDLE[0], SADDLE[1], 0.9, 2.2, 0.4], [SABRE[0], SABRE[1], 0.7, 3.2, 0.5], [DIG[0], DIG[1], 0.25, 1.6, 0.42], [WELL[0], WELL[1], 1.3, 2.6, 0.3], [TANK[0], TANK[1], 1.6, 3.4, 0.45],
  [-17, 8, 1.4, 2.6, 0.5], [16, -20, 0.4, 1.0, 0.5],
];

export function makeGrass() {
  const root = new THREE.Group();
  const nearMat = grassMat('near', true), midMat = grassMat('mid', false);
  const pool = (g: THREE.InstancedBufferGeometry, m: THREE.Material, max: number, receive: boolean) => { const p = new Pool(g, m, max, receive); root.add(p.mesh); return p; };
  const near = (['dense', 'feather', 'stalk', 'worm'] as const).map((t, i) => pool(tuft(t, true, 101 + i), nearMat, 5000, true));
  const mid = (['dense', 'feather', 'stalk', 'worm'] as const).map((t, i) => pool(tuft(t, false, 201 + i), midMat, 5000, false));
  const far = [pool(comb(7), midMat, 3500, false), pool(comb(8), midMat, 3500, false)];
  const blooms = [0, 1, 2, 3].map(i => pool(flower(i, 301 + i), nearMat, 1800, true));

  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), sph = new THREE.Sphere();
  const seen = (x: number, y: number, z: number, r: number) => { sph.center.set(x, y, z); sph.radius = r; return fr.intersectsSphere(sph); };

  /** what the place does to a tuft: null = nothing grows; else [height factor, trample, sink of the foot] */
  function place(x: number, z: number, s: GrassState, h: number): [number, number, number] | null {
    let k = 1, tr = 0, dy = 0;
    for (const [px, pz, a, b, v] of LOW) { const d = Math.hypot(x - px, z - pz); if (d < b) k *= v + (1 - v) * smooth((d - a) / (b - a)); }
    for (const [hx, hz, r] of HOLES) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 1.5) { if (d < 1.05 || h < 0.6 - (d - 1)) return null; k *= 0.7; } }
    if (s.hole > 0) { const d = Math.hypot(x - HOLE1[0], z - HOLE1[1]) / HOLE1[2]; if (d < 2.1) { if (h < s.hole * (1.9 - d)) return null; tr = Math.max(tr, s.hole * (1 - smooth((d - 1.2) / 0.9))); } }
    if (s.open > 0) { const d = Math.hypot(x - DIG[0], z - DIG[1]); if (d < 0.3 * s.open) return null; }
    const rd = roadAt(x, z).k * (1 - s.over); if (rd > 0.1) { if (h < rd * 0.93) return null; k *= 0.55; }
    if (inSunflowers(x, z)) { if (h < 0.75) return null; k *= 0.6; }
    const lane = laneAt(x, z) * s.trample;
    if (lane > 0) { tr = Math.max(tr, lane * (0.35 + 0.6 * h)); k *= 1 - 0.3 * lane; }
    if (s.tracks > 0) { const t = trackDent(x, z); if (t > 0.04) { if (h < t * s.tracks * 1.3) return null; tr = Math.max(tr, t * s.tracks * 0.9); dy -= t * s.tracks * 0.055; } }
    if (s.over > 0) { const o = overDent(x, z) * s.over; k *= 1 - 0.6 * o; dy -= 0.1 * o; }
    return [k, tr, dy];
  }

  return {
    root,
    update(cam: THREE.PerspectiveCamera, s: GrassState) {
      fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const cx = cam.position.x, cz = cam.position.z, cy = cam.position.y;
      for (const p of [...near, ...mid, ...far, ...blooms]) p.n = 0;
      const tallK = s.tall < 0.5 ? 0.35 + 1.3 * s.tall : 1 + 2.3 * (s.tall - 0.5);
      /** ring: tufts between r0 and r1, fading over f0 and f1 metres */
      const ring = (cell: number, r0: number, f0: number, r1: number, f1: number, salt: number, emit: (i: number, j: number, x: number, z: number, d: number, k: number) => void) => {
        const R = r1 + f1, i0 = Math.floor((cx - R) / cell), i1 = Math.ceil((cx + R) / cell), j0 = Math.floor((cz - R) / cell), j1 = Math.ceil((cz + R) / cell);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = (i + hash(i, j * 1031 + salt)) * cell, z = (j + hash(j, i * 1033 + salt + 1)) * cell;
          const d = Math.hypot(x - cx, z - cz, Math.max(0, cy - 3) * 0.7);
          if (d > R || d < r0) continue;
          const w = (f0 > 0 ? smooth((d - r0) / f0) : 1) * (1 - smooth((d - r1) / f1));
          const k = smooth((w * 1.3 - hash(i * 3 + salt, j * 5) - 0.02) * 3.5);
          if (k <= 0.02 || !seen(x, 0.3, z, cell + 1.1)) continue;
          emit(i, j, x, z, d, k);
        }
      };
      const tufts = (pools: Pool[], cell: number, salt: number, wide: number) => (i: number, j: number, x: number, z: number, _d: number, k: number) => {
        const h1 = hash(i + salt, j * 71), h2 = hash(i * 13, j + salt), h3 = hash(i * 29 + salt, j * 31);
        const vg = vigor(x, z), tn = tone(x, z);
        if (h1 > 0.3 + vg * 1.5) return;                        // bare patches
        const pl = place(x, z, s, h2);
        if (!pl) return;
        // which grass: feather in the pale drifts, stalks and wormwood in their own patches
        const wn = vnoise(x / 3.3, z / 3.3, 81), sn = vnoise(x / 4.6, z / 4.6, 83);
        const type = wn > 0.7 && h3 < 0.55 ? 3 : (tn > 0.55 && h3 < (tn - 0.5) * 3.4) || h3 < 0.04 ? 1 : sn > 0.6 && h3 > 0.45 ? 2 : h3 > 0.93 ? 2 : 0;
        let hs = tallK * (0.4 + 1.15 * vg * vg + 0.15 * vg) * (0.7 + 0.6 * h2) * pl[0];
        if (type === 0 && h3 > 0.86) hs *= 1.35;
        let kk = k;
        if (s.snow > 0) {
          const stalk = type === 2 || type === 1;
          hs *= 1 - (stalk ? 0.2 : 0.55) * smooth((s.snow * 1.3 - h2 * 0.8 - 0.1) * 1.6);
          if (!stalk) kk *= smooth((h1 - (s.snow - 0.62) * 2.0) * 5 + 0.5);
        }
        if (kk <= 0.03) return;
        hs = Math.min(hs, 2.3) * (0.35 + 0.65 * kk);
        pools[type].add(x, ground(x, z) + pl[2], z, h1 * 6.283 + h3 * 17, hs, wide * (0.75 + 0.5 * h3) * (0.4 + 0.6 * kk) * (0.8 + 0.2 * Math.min(1.5, hs)), h2, clamp(tn + (h3 - 0.5) * 0.22), pl[1], vnoise(x / 5.5, z / 5.5, 85) > 0.68 ? 1 : 0, s.over > 0 ? overDent(x, z) * s.over : 0);
      };
      ring(0.3, 0, 0, 10.5, 3.5, 1, tufts(near, 0.3, 1, 1));
      ring(0.62, 10.5, 3.5, 40, 12, 2, tufts(mid, 0.62, 2, 1.25));
      ring(2.3, 38, 14, 125, 40, 3, (i, j, x, z, d, k) => {
        const vg = vigor(x, z), h = hash(i, j * 91 + 5);
        if (h > 0.25 + vg * 1.3) return;
        const pl = place(x, z, s, hash(i * 3, j * 7 + 1));
        if (!pl) return;
        const hs = Math.min(1.8, tallK) * (0.35 + 1.1 * vg * vg) * (0.6 + 0.8 * h) * pl[0] * k * (1 - 0.55 * smooth((s.snow - 0.3) / 0.6));
        far[h < 0.5 ? 0 : 1].add(x, ground(x, z) - 0.02 + pl[2], z, (hash(i, j) - 0.5) * 1.3 + Math.atan2(cx - x, cz - z), hs, 0.8 + 0.5 * hash(j, i), hash(i * 7, j), clamp(tone(x, z) + (h - 0.5) * 0.3), 0, 0);
      });
      // flowers, in drifts; most along the old ruts and round the dig
      const fl = s.flowers * (1 - smooth(s.snow * 4));
      if (fl > 0.01) ring(0.45, 0, 0, 24, 9, 4, (i, j, x, z, _d, k) => {
        const nd = Math.hypot(x - DIG[0], z - DIG[1]);
        if (nd < 0.75) return;
        const rut = s.over > 0 ? overDent(x + 0.45, z) + overDent(x - 0.45, z) + overDent(x, z) : 0;
        const dens = fl * clamp(smooth((drift(x, z) - 0.45) * 2.6) * 0.9 + 0.5 * smooth(1 - nd / 7) + Math.min(1, rut) * s.over * 0.75 * (1 - 0.75 * overDent(x, z)));
        const h = hash(i * 17 + 3, j * 19);
        if (h > dens) return;
        const pl = place(x, z, s, hash(i, j * 23));
        if (!pl) return;
        // one colour to a drift, a few strangers
        let type = Math.min(3, Math.floor(vnoise(x / 4.2, z / 4.2, 87) ** 1 * 4.6 - 0.3));
        type = hash(i, j * 29 + 2) < 0.22 ? Math.floor(hash(j, i * 37) * 4) : Math.max(0, type);
        const hs = (0.55 + 0.45 * Math.min(1.8, tallK)) * (0.75 + 0.5 * hash(i * 5, j)) * (0.4 + 0.6 * k) * (nd < 1.3 ? 0.55 : 1) * (s.over > 0 && rut > 0.4 ? 0.7 : 1);
        blooms[type].add(x, ground(x, z) + pl[2], z, h * 40, hs, 0.85 + 0.4 * hash(j, i), hash(i, j), 0.5, pl[1] * 0.6, 0);
      });
      for (const p of [...near, ...mid, ...far, ...blooms]) p.flush();
    },
  };
}
