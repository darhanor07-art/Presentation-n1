// The soft pass: painted smoke, dust, mist and cloud (spec.smoke) and the beams (spec.beams, ./beam), drawn at half size into an own
// premultiplied target against the full-size depth, then laid over the picture with a depth-aware upsample. Pure function of each Smoke's t.
// Trail: path = the emitter's positions over the last `life` seconds (newest first); size[0] = sideways spread, size[1] = how high it rises.
import * as THREE from 'three';
import { hash } from '../lib/geo';
import type { FrameSpec, Smoke } from '../types';
import type { LayerCtx, SoftPass } from './layers';
import { lampsAt, skyOf } from './light';
import { Beams } from './beam';

const MAX = 640, HOLES = 12, GLOWS = 8, CELL = 192;

// ---------------------------------------------------------------- the painted puffs
/** 4 cauliflower shapes: R density, G/B normal x/y of the lumps (0.5 = straight at us), A inner brush detail */
let atlas: THREE.DataTexture | null = null;
function puffAtlas() {
  if (atlas) return atlas;
  const S = CELL * 2, data = new Uint8Array(S * S * 4);
  const vn = (x: number, y: number, s: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (p: number, q: number) => hash(p * 57 + q * 131, s);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  };
  for (let c = 0; c < 4; c++) {
    const blobs: [number, number, number][] = [[0, -0.04, 0.5]];
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + hash(i, c + 3) * 0.7, d = 0.36 + 0.13 * hash(i, c + 5); blobs.push([Math.cos(a) * d * 1.08, Math.sin(a) * d * 0.9, 0.2 + 0.13 * hash(i, c + 7)]); }
    for (let i = 0; i < 26; i++) { const a = hash(i, c + 11) * 6.283, d = 0.24 + 0.34 * hash(i, c + 13); blobs.push([Math.cos(a) * d, Math.sin(a) * d * 0.88 + 0.05, 0.07 + 0.09 * hash(i, c + 17)]); }
    const H = new Float32Array(CELL * CELL), D = new Float32Array(CELL * CELL);
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const w = (vn(x / 11, y / 11, c + 21) - 0.5) * 0.07 + (vn(x / 4.5, y / 4.5, c + 23) - 0.5) * 0.03;
      const px = (x + 0.5) / CELL * 2 - 1 + w, py = (y + 0.5) / CELL * 2 - 1 + w * 0.6;
      let h = 0, sd = -9, sum = 0;
      for (const [bx, by, br] of blobs) {
        const d = Math.hypot(px - bx, py - by), k = br - d;
        if (k > sd) sd = k;
        if (k > 0) { const z = Math.sqrt(br * br - d * d) + (br < 0.4 ? 0.16 * (1 - Math.hypot(bx, by)) : 0); sum += Math.exp(z * 22); if (z > h) h = z; }
      }
      H[y * CELL + x] = sum > 0 ? Math.log(sum) / 22 : 0;
      // soft below, crisper on the lit crown, and nothing at the cell's edge
      const soft = 0.09 + 0.11 * Math.max(0, -py) + 0.08 * vn(x / 23, y / 23, c + 29);
      let a = Math.min(1, Math.max(0, (sd + 0.035) / soft)); a = a * a * (3 - 2 * a);
      const e = Math.max(Math.abs((x + 0.5) / CELL * 2 - 1), Math.abs((y + 0.5) / CELL * 2 - 1));
      D[y * CELL + x] = a * Math.min(1, Math.max(0, (0.97 - e) * 12));
    }
    const at = (x: number, y: number) => H[Math.max(0, Math.min(CELL - 1, y)) * CELL + Math.max(0, Math.min(CELL - 1, x))];
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const gx = (at(x + 3, y) - at(x - 3, y)) / (6 * 2 / CELL), gy = (at(x, y + 3) - at(x, y - 3)) / (6 * 2 / CELL);
      let nx = -gx * 0.6, ny = -gy * 0.6, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l;
      // half the lump, half the whole puff as a ball: one big light side and one big shade side
      const px = (x + 0.5) / CELL * 2 - 1, py = (y + 0.5) / CELL * 2 - 1;
      nx = nx * 0.62 + px * 0.55; ny = ny * 0.62 + py * 0.55;
      const i = ((c >> 1) * CELL + y) * S * 4 + ((c & 1) * CELL + x) * 4;
      data[i] = Math.round(D[y * CELL + x] * 255);
      data[i + 1] = Math.round(Math.min(1, Math.max(0, nx * 0.5 + 0.5)) * 255); data[i + 2] = Math.round(Math.min(1, Math.max(0, ny * 0.5 + 0.5)) * 255);
      data[i + 3] = Math.round((vn(x / 17, y / 17, c + 31) * 0.65 + vn(x / 7, y / 7, c + 33) * 0.35) * 255);
    }
  }
  atlas = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  atlas.magFilter = THREE.LinearFilter; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.generateMipmaps = true; atlas.needsUpdate = true;
  return atlas;
}

const SVERT = `
attribute vec3 iPos, iAdd; attribute vec4 iSize, iCol, iAux;
varying vec2 vUv; varying vec3 vW, vAdd, vAxisX, vAxisY; varying vec4 vCol, vAux; varying float vZ, vR; varying vec2 vRot, vQ;
void main(){
  vQ = position.xy;
  float c = cos(iSize.z), s = sin(iSize.z);
  vec2 q = position.xy; q.x *= sign(iAux.w);
  vec2 o = mat2(c, s, -s, c) * q;          // turned picture on an upright, possibly flat, sheet
  o *= iSize.xy;
  vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += o;
  vW = (inverse(viewMatrix) * mv).xyz;
  float cell = iSize.w;
  vUv = (position.xy * 0.5 + 0.5 + vec2(mod(cell, 2.0), floor(cell / 2.0))) * 0.5;
  vRot = vec2(c, s); vCol = iCol; vAux = iAux; vAdd = iAdd; vZ = -mv.z; vR = min(iSize.x, iSize.y);
  gl_Position = projectionMatrix * mv;
}`;
const SFRAG = `precision highp float;
uniform sampler2D tPuff, tDep; uniform vec2 res; uniform float near, far, fogNear, fogFar; uniform vec3 uSunDir, uSunView, uSun, uTop, uBot, uFog, uEye;
uniform vec4 hP[${HOLES}], gP[${GLOWS}]; uniform vec3 gC[${GLOWS}]; uniform int nh, ng;
varying vec2 vUv; varying vec3 vW, vAdd; varying vec4 vCol, vAux; varying float vZ, vR; varying vec2 vRot, vQ;
void main(){
  vec4 t = texture2D(tPuff, vUv);
  float sf = abs(vAux.w) - 1.0, flip = sign(vAux.w);           // sf = how soft this puff is (mist, dust)
  float dens = mix(t.r, t.r * (1.0 - smoothstep(0.15, 1.0, length(vQ))) * 1.25, sf) * vCol.a;
  if (dens < 0.004) discard;
  float zs = texture2D(tDep, gl_FragCoord.xy / res).x * 2.0 - 1.0; zs = 2.0 * near * far / (far + near - zs * (far - near));
  float soft = clamp((zs - vZ + min(vR * 0.65, 0.75) * t.r) / 0.5, 0.0, 1.0);
  dens *= soft * smoothstep(0.45, 1.5, vZ);
  if (vAux.z > 0.0) for (int i = 0; i < ${HOLES}; i++) { if (i >= nh) break;
    if (mod(floor(vAux.z / exp2(float(i))), 2.0) > 0.5) dens *= smoothstep(0.65, 1.15, distance(vW, hP[i].xyz) / hP[i].w + (t.a - 0.5) * 0.4); }
  if (dens < 0.004) discard;
  vec2 n2 = t.gb * 2.0 - 1.0; n2.x *= flip; n2 = mat2(vRot.x, vRot.y, -vRot.y, vRot.x) * n2;
  float nz = sqrt(max(0.05, 1.0 - dot(n2, n2)));
  vec3 n = normalize(vec3(n2, nz));
  // one painted light side and one shade side, with a brush-soft border
  float ndl = dot(n, normalize(uSunView + vec3(0.0, 0.25, 0.3))) + (t.a - 0.5) * 0.5;
  float lit = smoothstep(0.0, 0.7, ndl + vQ.y * 0.2);
  float glint = smoothstep(0.62, 0.98, ndl);
  vec3 fill = mix(uBot, uTop, clamp(n.y * 0.6 + 0.55, 0.0, 1.0));
  vec3 paint = vCol.rgb * (0.88 + 0.24 * t.a);
  vec3 shade = paint * (fill * 1.05 + uSun * 0.03) * vAux.x;
  vec3 sunny = paint * uSun * 0.72 * vAux.y * (0.82 + 0.28 * glint) * mix(0.7, 1.0, vAux.x);
  vec3 col = mix(shade, shade * 0.5 + sunny, lit);
  // looking into the sun: the thin edges glow gold, the thick middle stays in shade
  vec3 V = normalize(vW - uEye); float fwd = max(dot(V, uSunDir), 0.0); float f4 = fwd * fwd * fwd * fwd;
  float thin = 1.0 - smoothstep(0.1, 0.95, t.r);
  col += uSun * vec3(1.0, 0.82, 0.55) * vAux.y * (f4 * (0.07 + 0.6 * thin * thin * (1.0 - 0.6 * sf)) + f4 * f4 * f4 * 0.3);
  col *= 0.86 + 0.24 * smoothstep(-0.7, 0.7, vQ.y);          // every mass falls from a light crown to a darker foot
  col += vAdd * paint;
  for (int i = 0; i < ${GLOWS}; i++) { if (i >= ng) break;
    float g = max(0.0, 1.0 - distance(vW, gP[i].xyz) / gP[i].w); col += gC[i] * g * g * (0.55 + 0.9 * (t.a * t.r)); }
  col = mix(col, uFog, smoothstep(fogNear, fogFar, vZ) * 0.92);
  float a = min(dens, 0.985);
  gl_FragColor = vec4(col * a, a);
}`;
const COMP = `precision highp float; varying vec2 vUv;
uniform sampler2D tCol, tAir, tDep; uniform vec2 half_; uniform float near, far;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main(){
  vec3 c = texture2D(tCol, vUv).rgb;
  float z = lin(texture2D(tDep, vUv).x);
  vec2 p = vUv * half_ - 0.5, f = fract(p), b = floor(p) + 0.5;
  vec4 sum = vec4(0.0); float tot = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(mod(float(i), 2.0), floor(float(i) / 2.0)), q = (b + o) / half_;
    float w = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y) + 0.002;
    w /= 0.02 + abs(lin(texture2D(tDep, q).x) - z) / z;
    sum += texture2D(tAir, q) * w; tot += w;
  }
  sum /= tot;
  gl_FragColor = vec4(c * (1.0 - sum.a) + sum.rgb, 1.0);
}`;

// ---------------------------------------------------------------- where the puffs are
interface Puff { x: number; y: number; z: number; sx: number; sy: number; rot: number; cell: number; a: number; shade: number; flip: number; s: Smoke; mask: number; d: number }
const DEF: Record<Smoke['kind'], { col: string; op: number }> = {
  wall: { col: '#C7A595', op: 0.93 }, column: { col: '#8C6C74', op: 0.92 }, trail: { col: '#C4926C', op: 0.9 },
  burst: { col: '#A88470', op: 0.85 }, mist: { col: '#D4CDEC', op: 0.4 }, cloud: { col: '#FFF0E4', op: 0.95 },
};
const SOFT: Partial<Record<Smoke['kind'], number>> = { mist: 0.95, trail: 0.12, burst: 0.3, column: 0.2 };
const sm = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const fr = (x: number) => x - Math.floor(x);
function seedOf(s: Smoke) { let h = s.seed ?? 0; for (let i = 0; i < s.id.length; i++) h = (Math.imul(h, 31) + s.id.charCodeAt(i)) | 0; return h; }

export function puffsOf(s: Smoke, ground: (x: number, z: number) => number, out: Omit<Puff, 's' | 'mask' | 'd'>[] = []) {
  const n = Math.max(0, Math.min(MAX, Math.round(s.n))), seed = seedOf(s), t = s.t, w = s.wind ?? [0, 0, 0], [px, py, pz] = s.pos, [sx, sy, sz] = s.size, op = s.op ?? DEF[s.kind].op;
  const H = (i: number, k: number) => hash(i * 61 + k, seed);
  const add = (i: number, x: number, y: number, z: number, rx: number, ry: number, a: number, shade: number, rot: number) => {
    if (a * op > 0.01) out.push({ x, y, z, sx: rx, sy: ry, rot, cell: Math.floor(H(i, 20) * 4) % 4, a: a * op, shade, flip: H(i, 21) < 0.5 ? -1 : 1 });
  };
  /** wraps q into [-half, half]; fade = 0 at the walls when it is moving that way */
  const wrap = (q: number, half: number, moving: number): [number, number] => {
    if (Math.abs(moving) < 1e-3 || half < 1e-3) return [q, 1];
    const u = fr((q + half) / (2 * half)); return [u * 2 * half - half, sm(0, 0.14, Math.min(u, 1 - u))];
  };
  if (s.kind === 'wall' || s.kind === 'cloud' || s.kind === 'mist') {
    const mist = s.kind === 'mist', cloud = s.kind === 'cloud';
    const R = s.puff ?? (mist ? Math.max(0.6, sx / Math.sqrt(n + 1) * 0.9) : cloud ? Math.max(sx, sy) * 0.27 : sy * 0.42);
    for (let i = 0; i < n; i++) {
      // golden-ratio steps along the bank, so that it never leaves a bare gap
      const ux = fr(i * 0.618034 + H(i, 1) * 0.12 + H(0, 9)), uz = fr(i * 0.754877 + H(i, 3) * 0.2), uy = cloud ? H(i, 2) : mist ? H(i, 2) : Math.pow(fr(i * 0.569840 + H(i, 2) * 0.25), 1.35);
      const [x, fx] = wrap((ux - 0.5) * sx + w[0] * t, sx / 2, w[0]), [z, fz] = wrap((uz - 0.5) * sz + w[2] * t, sz / 2, w[2]);
      const boil = 0.55 + 0.9 * H(i, 4), ph = H(i, 5) * 6.283, b = R * 0.13;
      const bx = Math.sin(t * 0.55 * boil + ph) * b, by = Math.sin(t * 0.43 * boil + ph * 2.3) * b * 0.8;
      const grow = 1 + 0.09 * Math.sin(t * 0.7 * boil + ph * 3.1);
      const rot = (H(i, 6) - 0.5) * 1.1 + Math.sin(t * 0.21 * boil + ph) * 0.22;
      if (mist) {
        const r = R * (0.75 + 0.6 * H(i, 7)) * grow, y = ground(px + x, pz + z) - py + sy * (0.15 + 0.6 * uy);
        add(i, px + x + bx, py + y + by * 0.2, pz + z, r * 1.5, Math.min(r * 0.42, sy * 0.9 + 0.1), fx * fz * (0.6 + 0.4 * H(i, 8)), 1.1, rot * 0.1);
      } else if (cloud) {
        const r = R * (0.65 + 0.7 * H(i, 7)) * grow;
        add(i, px + x + bx, py + uy * sy + by, pz + z, r, r * 0.78, fx * fz, 1.7 + 0.5 * uy, rot);
      } else if (i % 8 === 5) {
        // a torn wisp: long, thin and faint, pulled out over the shoulder of the masses
        const r = R * (0.7 + 0.4 * H(i, 7)) * grow;
        add(i, px + x + bx * 2, py + sy * (0.55 + 0.35 * H(i, 9)) + by, pz + z, r * 1.7, r * 0.42, fx * fz * 0.45, 1.05, (H(i, 6) - 0.5) * 0.7);
      } else {
        // big masses that all stand on each other: none small enough, or high enough, to float loose
        const r = R * (1.18 - 0.3 * uy) * (0.85 + 0.35 * H(i, 7)) * grow;
        const lift = Math.sin(ux * 17 + H(0, 3) * 9) * 0.14 + Math.sin(ux * 41) * 0.07;       // an uneven crown
        add(i, px + x + bx, py + r * 0.45 + uy * Math.max(0, sy - r * 1.3) * (0.95 + lift) + by, pz + z, r * 1.12, r * 0.94, fx * fz, 0.55 + 0.6 * uy, rot);
      }
    }
  } else if (s.kind === 'column') {
    const R = s.puff ?? sx, hgt = sy, drift = sz, rise = Math.max(0.3, hgt / 9);
    const wl = Math.hypot(w[0], w[2]), dx = wl > 0.01 ? w[0] / wl : 1, dz = wl > 0.01 ? w[2] / wl : 0;
    for (let i = 0; i < n; i++) {
      const u = fr(i / n + H(i, 1) * 0.6 / n + t * rise / hgt), ph = H(i, 2) * 6.283, r = R * (0.45 + 1.15 * u) * (0.8 + 0.4 * H(i, 3));
      const bend = drift * u * u, wig = R * 0.45 * u;
      add(i, px + dx * bend + (H(i, 4) - 0.5) * R * (0.6 + u) + Math.sin(t * 0.6 + ph + u * 7) * wig, py + u * hgt + R * 0.2, pz + dz * bend + (H(i, 5) - 0.5) * R * (0.6 + u) + Math.cos(t * 0.5 + ph) * wig,
        r, r * 0.95, sm(0, 0.04, u) * (1 - sm(0.62, 1, u)), 0.28 + 1.0 * u, (H(i, 6) - 0.5) * 2 + t * (H(i, 7) - 0.5) * 0.3);
    }
  } else if (s.kind === 'trail') {
    const path = s.path ?? [s.pos], life = s.life ?? 2.5, dt = life / Math.max(1, n), R = s.puff ?? 0.6, k0 = Math.floor(t / dt), spread = sx, lift = sy;
    for (let j = 0; j <= n; j++) {
      const k = k0 - j, tb = (k + 0.5 * hash(k, seed + 1)) * dt, age = t - tb, u = age / life;
      if (age < 0 || u >= 1) continue;
      const f = u * (path.length - 1), i0 = Math.min(path.length - 1, Math.floor(f)), i1 = Math.min(path.length - 1, i0 + 1), v = f - i0, a = path[i0], b = path[i1];
      const g = Math.sqrt(u), r = R * (0.55 + 0.85 * g) * (0.75 + 0.5 * H(k, 2));
      const ox = (H(k, 3) - 0.5) * 2 * spread * (0.35 + 0.65 * g), oz = (H(k, 4) - 0.5) * 2 * spread * (0.35 + 0.65 * g);
      const x = a[0] + (b[0] - a[0]) * v + ox + w[0] * age, z = a[2] + (b[2] - a[2]) * v + oz + w[2] * age;
      const y = a[1] + (b[1] - a[1]) * v + w[1] * age + r * 0.42 + lift * g * (0.3 + 0.7 * H(k, 5));
      add(k & 4095, x, y, z, r * 1.12, r * 0.86, sm(0, 0.12, age) * Math.pow(1 - u, 1.15), 0.8 + 0.5 * u, (H(k, 6) - 0.5) * 2.4 + age * (H(k, 7) - 0.5) * 0.5);
    }
  } else if (s.kind === 'burst') {
    if (t < 0) return out;
    const R = s.puff ?? sx * 0.7, go = 1 - Math.exp(-t / 0.13), drift = 1 - Math.exp(-t / 3), fade = 1 - sm(1.8, 6.2, t);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, a = i * 2.39996 + H(i, 1), up = Math.pow(H(i, 2), 0.8), rad = sx * Math.sqrt(H(i, 3)) * (1 - 0.55 * up);
      const k = go * (0.86 + 0.14 * H(i, 4)) + drift * 0.22, r = R * (0.25 + 0.6 * go + 0.55 * drift) * (0.65 + 0.6 * H(i, 5)) * (1.15 - 0.3 * up);
      add(i, px + Math.cos(a) * rad * k * (1 + 0.5 * drift) + w[0] * t, py + up * sy * k + r * 0.3 - 0.1 * drift * u + w[1] * t, pz + Math.sin(a) * rad * k * (1 + 0.5 * drift) + w[2] * t,
        r, r * 0.95, sm(0, 0.04, t + 0.012) * fade * (1 - 0.3 * u * sm(0.4, 3, t)), 0.3 + 0.75 * up + 0.3 * drift, (H(i, 6) - 0.5) * 3 + go * (H(i, 7) - 0.5) * 1.4 + t * (H(i, 8) - 0.5) * 0.2);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the pass
const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const;

export class SmokePass implements SoftPass {
  private half: THREE.WebGLRenderTarget; private out: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene(); private flat = new THREE.Scene(); private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private geo = new THREE.InstancedBufferGeometry(); private mat: THREE.ShaderMaterial; private mesh: THREE.Mesh; private comp: THREE.ShaderMaterial;
  private beams = new Beams();
  private attr: Record<string, THREE.InstancedBufferAttribute> = {};

  constructor(private w: number, private h: number) {
    this.half = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), rtOpt);
    this.out = new THREE.WebGLRenderTarget(w, h, rtOpt);
    const g = this.geo;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, n] of [['iPos', 3], ['iSize', 4], ['iCol', 4], ['iAux', 4], ['iAdd', 3]] as const) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); this.attr[k] = a; g.setAttribute(k, a); }
    const v3 = () => ({ value: new THREE.Vector3() }), n = () => ({ value: 0 });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: SVERT, fragmentShader: SFRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tPuff: { value: puffAtlas() }, tDep: { value: null }, res: { value: new THREE.Vector2() }, near: n(), far: n(), fogNear: n(), fogFar: n(),
        uSunDir: v3(), uSunView: v3(), uSun: v3(), uTop: v3(), uBot: v3(), uFog: v3(), uEye: v3(),
        hP: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, gP: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4()) },
        gC: { value: Array.from({ length: GLOWS }, () => new THREE.Vector3()) }, nh: n(), ng: n() },
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0;
    this.scene.add(this.mesh, this.beams.group);
    this.comp = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: COMP, depthTest: false, depthWrite: false,
      uniforms: { tCol: { value: null }, tAir: { value: this.half.texture }, tDep: { value: null }, half_: { value: new THREE.Vector2(this.half.width, this.half.height) }, near: n(), far: n() } });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const q = new THREE.Mesh(tri, this.comp); q.frustumCulled = false; this.flat.add(q);
  }

  render(r: THREE.WebGLRenderer, color: THREE.Texture, depth: THREE.Texture, spec: FrameSpec, ctx: LayerCtx): THREE.Texture {
    const smokes = spec.smoke ?? [], cam = ctx.camera;
    const count = smokes.length ? this.fill(smokes, ctx) : 0;
    const beams = this.beams.update(spec.beams ?? [], depth, this.half.width, this.half.height, ctx);
    if (!count && !beams) return color;
    this.mesh.visible = count > 0; this.geo.instanceCount = count;
    this.mat.uniforms.tDep.value = depth;
    const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.half); r.clear(); r.render(this.scene, cam);
    r.setClearColor(old, oa);
    const u = this.comp.uniforms; u.tCol.value = color; u.tDep.value = depth; u.near.value = cam.near; u.far.value = cam.far;
    r.setRenderTarget(this.out); r.render(this.flat, this.ortho);
    return this.out.texture;
  }

  private fill(smokes: Smoke[], ctx: LayerCtx): number {
    const cam = ctx.camera, u = this.mat.uniforms, V = cam.matrixWorldInverse.elements, f = cam.projectionMatrix.elements[5], fx = cam.projectionMatrix.elements[0];
    const sky = skyOf(ctx), ground = (x: number, z: number) => ctx.set.ground(x, z);
    let nh = 0, ng = 0;
    const list: Puff[] = [], tmp: Omit<Puff, 's' | 'mask' | 'd'>[] = [];
    for (const s of smokes) {
      let mask = 0;
      for (const h of s.holes ?? []) if (nh < HOLES) { u.hP.value[nh].set(h.p[0], h.p[1], h.p[2], Math.max(0.01, h.r)); mask += 2 ** nh++; }
      for (const g of s.glow ?? []) if (ng < GLOWS && g.i > 0) { const c = new THREE.Color(g.col).multiplyScalar(g.i); u.gP.value[ng].set(g.p[0], g.p[1], g.p[2], Math.max(0.01, g.r)); u.gC.value[ng].set(c.r, c.g, c.b); ng++; }
      tmp.length = 0; puffsOf(s, ground, tmp);
      for (const p of tmp) {
        const vx = V[0] * p.x + V[4] * p.y + V[8] * p.z + V[12], vy = V[1] * p.x + V[5] * p.y + V[9] * p.z + V[13], d = -(V[2] * p.x + V[6] * p.y + V[10] * p.z + V[14]);
        if (d < 0.5) continue;
        const cap = 0.55 * d / f;                 // no puff taller than about half the picture: overdraw stays bounded
        const k = Math.min(1, cap / Math.max(p.sx, p.sy));
        const ext = Math.max(p.sx, p.sy) * k * 1.42;
        if (Math.abs(vx) - ext > d / fx || Math.abs(vy) - ext > d / f) continue;
        list.push({ ...p, sx: p.sx * k, sy: p.sy * k, s, mask, d });
      }
    }
    list.sort((a, b) => b.d - a.d);
    if (list.length > MAX) list.splice(0, list.length - MAX);
    const A = this.attr, lamp = new THREE.Color(), cols = new Map<Smoke, THREE.Color>();
    list.forEach((p, i) => {
      let c = cols.get(p.s); if (!c) cols.set(p.s, c = new THREE.Color(p.s.col ?? DEF[p.s.kind].col));
      A.iPos.setXYZ(i, p.x, p.y, p.z); A.iSize.setXYZW(i, p.sx, p.sy, p.rot, p.cell);
      A.iCol.setXYZW(i, c.r, c.g, c.b, p.a); A.iAux.setXYZW(i, p.shade, p.s.lit ?? 1, p.mask, p.flip * (1 + (SOFT[p.s.kind] ?? 0)));
      lampsAt(ctx, p.x, p.y, p.z, lamp); A.iAdd.setXYZ(i, lamp.r * 0.6, lamp.g * 0.6, lamp.b * 0.6);
    });
    for (const a of Object.values(A)) { a.clearUpdateRanges(); a.addUpdateRange(0, list.length * a.itemSize); a.needsUpdate = true; }
    u.res.value.set(this.half.width, this.half.height); u.near.value = cam.near; u.far.value = cam.far; u.fogNear.value = sky.fogNear; u.fogFar.value = sky.fogFar;
    const sv = sky.dir.clone().transformDirection(cam.matrixWorldInverse);
    u.uSunDir.value.copy(sky.dir); u.uSunView.value.copy(sv); u.uSun.value.set(sky.sun.r, sky.sun.g, sky.sun.b); u.uTop.value.set(sky.top.r, sky.top.g, sky.top.b);
    u.uBot.value.set(sky.bot.r, sky.bot.g, sky.bot.b); u.uFog.value.set(sky.fog.r, sky.fog.g, sky.fog.b); u.uEye.value.copy(cam.position); u.nh.value = nh; u.ng.value = ng;
    return list.length;
  }
}
