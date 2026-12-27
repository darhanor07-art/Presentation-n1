// Bursts (spec.bursts): solid pieces on ballistic paths (gravity, linear drag) that land on set.ground() and stay. earth = a shell (~70 clods of
// 3-22 cm, grass sods, grit, up to 5 m), kick = one hoof (4-7 clods thrown along dir; they sink away between 0.7 and 0.9 s), snow = a kick in
// white, water = drops and a small crown that are gone when they fall back. t = seconds since the blow, < 0 = nothing. power scales size and speed.
import * as THREE from 'three';
import { hash } from '../lib/geo';
import type { Burst, FrameSpec } from '../types';
import type { Layer, LayerCtx } from './layers';
import { skyOf } from './light';

const G = 9.81, MAXN = 2600;
/** a lumpy stone: an icosahedron pushed about by noise, faceted like a brush stroke */
function lump(seed: number, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = Math.round(x * 90) + Math.round(y * 90) * 211 + Math.round(z * 90) * 4111, k = 0.62 + 0.72 * hash(key, seed);
    p.setXYZ(i, x * k, y * k * 0.82, z * k);
  }
  g.computeVertexNormals(); return g;
}
/** a sod: a flat lump of earth with a tuft on it */
function sod() {
  const base = lump(41).scale(1, 0.55, 1), pos: number[] = Array.from(base.attributes.position.array), col: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) col.push(1, 1, 1);
  for (let k = 0; k < 16; k++) {
    const a = hash(k, 3) * 6.283, r = hash(k, 5) * 0.75, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.9 + hash(k, 7), lx = (hash(k, 9) - 0.5) * 1.3, lz = (hash(k, 11) - 0.5) * 1.3;
    pos.push(x - 0.09, 0.2, z, x + 0.09, 0.2, z, x + lx, 0.2 + h, z + lz);
    for (let i = 0; i < 3; i++) col.push(4.2, 4.6, 1.3);        // the blades: a dry yellow-green over the earth colour
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}

const VERT = `
attribute vec3 aCol; varying vec3 vN, vW, vC; varying float vZ;
void main(){
  mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.0);
  vN = normalize(mat3(M) * normal); vW = w.xyz; vC = instanceColor * aCol;
  vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = `precision highp float;
uniform vec3 uSunDir, uSun, uTop, uBot, uFog, uEye; uniform float fogNear, fogFar, uWet;
varying vec3 vN, vW, vC; varying float vZ;
void main(){
  vec3 V = normalize(uEye - vW), n = normalize(vN); if (dot(n, V) < 0.0) n = -n;
  float ndl = dot(n, uSunDir), lit = smoothstep(-0.02, 0.3, ndl);
  vec3 fill = mix(uBot, uTop, clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 col = vC * (fill * 1.5 + uSun * lit * 0.95);
  // a warm crescent on the edge that turns to the light
  float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0) * max(dot(n, uSunDir) + 0.55, 0.0) * max(dot(-V, uSunDir) + 0.35, 0.0);
  col += uSun * (vC * 1.5 + 0.03) * rim;
  if (uWet > 0.5) { col += uSun * pow(max(dot(reflect(-V, n), uSunDir), 0.0), 20.0) * 1.5 + uTop * pow(1.0 - max(dot(n, V), 0.0), 2.0); }
  col = mix(col, uFog, smoothstep(fogNear, fogFar, vZ));
  gl_FragColor = vec4(col, 1.0);
}`;
const INK = `
uniform float fogNear, fogFar; varying float vZ;
void main(){
  mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.0); vec3 n = normalize(mat3(M) * normal);
  float px = distance(w.xyz, cameraPosition) * 2.0 / (projectionMatrix[0][0] * 1080.0);
  w.xyz += n * clamp(0.006, 0.8 * px, 3.5 * px); vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const INKF = `precision highp float; uniform vec3 uFog; uniform float fogNear, fogFar; varying float vZ;
void main(){ gl_FragColor = vec4(mix(vec3(0.010, 0.004, 0.008), uFog, smoothstep(fogNear, fogFar, vZ)), 1.0); }`;

interface Kit { mesh: THREE.InstancedMesh; ink: THREE.InstancedMesh | null; n: number; nk: number }
const COLS = { earth: ['#6E4448', '#86583F', '#553247', '#96663F'], sod: ['#70483E'], snow: ['#F2F4FF', '#DCE2FA', '#FFF8F0'], water: ['#C8DCF4', '#E8F2FF'] };

export class BurstLayer implements Layer {
  group = new THREE.Group();
  private kits = new Map<string, Kit>();
  private uni = {
    uSunDir: { value: new THREE.Vector3() }, uSun: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() }, uEye: { value: new THREE.Vector3() }, fogNear: { value: 1e5 }, fogFar: { value: 2e5 },
  };

  private kit(name: string): Kit {
    let k = this.kits.get(name);
    if (k) return k;
    const geo = name === 'sod' ? sod() : name === 'drop' ? new THREE.IcosahedronGeometry(1, 1) : name === 'grit' ? lump(77, 0) : lump(Number(name.slice(-1)) * 13 + 5);
    if (!geo.attributes.color) geo.setAttribute('aCol', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); else geo.setAttribute('aCol', geo.attributes.color);
    geo.deleteAttribute('color');
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: name === 'sod' ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...this.uni, uWet: { value: name === 'drop' ? 1 : 0 } } });
    const mesh = new THREE.InstancedMesh(geo, mat, MAXN); mesh.frustumCulled = false; mesh.castShadow = name !== 'drop' && name !== 'grit';
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    let ink: THREE.InstancedMesh | null = null;
    if (name.startsWith('clod')) {
      ink = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: INK, fragmentShader: INKF, side: THREE.BackSide, uniforms: { uFog: this.uni.uFog, fogNear: this.uni.fogNear, fogFar: this.uni.fogFar } }), MAXN);
      ink.frustumCulled = false; this.group.add(ink);
    }
    this.group.add(mesh);
    k = { mesh, ink, n: 0, nk: 0 }; this.kits.set(name, k);
    return k;
  }

  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();
  private put(name: string, x: number, y: number, z: number, q: THREE.Quaternion, sx: number, sy: number, sz: number, col: string, shade: number, lined: boolean) {
    const k = this.kit(name);
    if (k.n >= MAXN) return;
    this.m.compose(this.v.set(x, y, z), q, this.s.set(sx, sy, sz));
    k.mesh.setMatrixAt(k.n, this.m); k.mesh.setColorAt(k.n, this.c.set(col).multiplyScalar(shade)); k.n++;
    if (lined && k.ink) k.ink.setMatrixAt(k.nk++, this.m);
  }

  update(spec: FrameSpec, ctx: LayerCtx) {
    for (const k of this.kits.values()) { k.n = 0; k.nk = 0; }
    const list = spec.bursts ?? [];
    if (list.length) {
      const sky = skyOf(ctx), u = this.uni;
      u.uSunDir.value.copy(sky.dir); u.uSun.value.copy(sky.sun); u.uTop.value.copy(sky.top); u.uBot.value.copy(sky.bot); u.uFog.value.copy(sky.fog);
      u.uEye.value.copy(ctx.camera.position); u.fogNear.value = sky.fogNear; u.fogFar.value = sky.fogFar;
      for (const b of list) this.one(b, ctx);
    }
    for (const k of this.kits.values()) {
      k.mesh.count = k.n; k.mesh.visible = k.n > 0; k.mesh.instanceMatrix.needsUpdate = true; if (k.mesh.instanceColor) k.mesh.instanceColor.needsUpdate = true;
      if (k.ink) { k.ink.count = k.nk; k.ink.visible = k.nk > 0; k.ink.instanceMatrix.needsUpdate = true; }
    }
  }

  private one(b: Burst, ctx: LayerCtx) {
    const t = b.t;
    if (!(t >= 0)) return;
    let seed = b.seed ?? 0; for (let i = 0; i < b.id.length; i++) seed = (Math.imul(seed, 31) + b.id.charCodeAt(i)) | 0;
    const H = (i: number, k: number) => hash(i * 29 + k, seed);
    const power = b.power ?? 1, [px, py, pz] = b.pos, ground = (x: number, z: number) => ctx.set.ground(x, z);
    const small = b.kind === 'kick' || b.kind === 'snow', water = b.kind === 'water';
    const n = b.n ?? (b.kind === 'earth' ? Math.round(70 * Math.min(2, power)) : small ? 4 + Math.floor(H(0, 99) * 4) : Math.round(80 * power));
    const dir = new THREE.Vector3(...(b.dir ?? [0, 0, 0])); if (dir.lengthSq() > 1e-6) dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const ax = new THREE.Vector3(), q = this.q;
    /** one piece: start, speed, radius, drag */
    const piece = (i: number, name: string, ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, r: number, drag: number, col: string, lined: boolean) => {
      const x0 = px + ox, z0 = pz + oz, y0 = Math.max(py + oy, ground(x0, z0) + r * 0.4);
      const at = (s: number): [number, number, number] => {
        const e = (1 - Math.exp(-drag * s)) / drag;
        return [x0 + vx * e, y0 + (vy + G / drag) * e - G * s / drag, z0 + vz * e];
      };
      const floor = (p: [number, number, number]) => ground(p[0], p[2]) + r * 0.3;
      // when does it come down? march until under the ground, then halve
      let s = t, p = at(t), landed = false;
      if (vy - G * t < 0 || p[1] < floor(p)) {
        const step = 0.08; let a = 0;
        for (let u = step; u < t + step; u += step) {
          const v = Math.min(u, t), pv = at(v);
          if (pv[1] < floor(pv) && v > 0.02) { let lo = a, hi = v; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2, pm = at(m); if (pm[1] < floor(pm)) hi = m; else lo = m; } s = hi; p = at(s); p[1] = floor(p); landed = true; break; }
          a = v;
        }
      }
      if (water && landed) return;
      let k = 1;
      if (small && b.kind === 'kick') { const fade = Math.min(1, Math.max(0, (t - 0.7) / 0.2)); k = 1 - fade; if (k <= 0.02) return; }
      if (name === 'drop') {
        // a drop is drawn out along its speed
        const e = Math.exp(-drag * s); ax.set(vx * e, (vy + G / drag) * e - G / drag, vz * e); const sp = ax.length();
        q.setFromUnitVectors(this.v.set(0, 1, 0), ax.normalize());
        this.put(name, p[0], p[1], p[2], q, r, r * (1 + Math.min(2.6, sp * 0.45)), r, col, 1, false);
        return;
      }
      ax.set(H(i, 11) - 0.5, H(i, 12) - 0.5, H(i, 13) - 0.5).normalize();
      const spin = (H(i, 14) - 0.5) * (name === 'sod' ? 5 : 16);
      if (name === 'sod' && landed) q.setFromAxisAngle(ax.set(0, 1, 0), H(i, 15) * 6.283);
      else q.setFromAxisAngle(ax, H(i, 15) * 6.283 + spin * s);
      this.put(name, p[0], p[1], p[2], q, r * k, r * k, r * k, col, 0.85 + 0.3 * H(i, 16), lined);
    };
    if (b.kind === 'earth') {
      const sp = Math.sqrt(Math.min(1.6, power)), col = COLS.earth;
      for (let i = 0; i < n; i++) {
        const a = H(i, 1) * 6.283, rad = H(i, 2), big = H(i, 3) ** 3.2, r = (0.015 + 0.095 * big) * Math.min(1.3, 0.6 + 0.4 * power);
        const vy = (3.2 + 7.4 * H(i, 4)) * sp * (1 - 0.35 * big), vr = (0.25 + 2.5 * rad * rad) * sp;
        piece(i, 'clod' + (i % 4), Math.cos(a) * 0.3 * rad, 0.03, Math.sin(a) * 0.3 * rad, Math.cos(a) * vr, vy, Math.sin(a) * vr, r, 0.28 + 0.25 * H(i, 5), col[i % 4], r > 0.042);
      }
      for (let i = 0; i < Math.round(n * 2.2); i++) {
        const j = i + 1000, a = H(j, 1) * 6.283, vr = (0.2 + 2.2 * H(j, 2)) * sp, vy = (2 + 9 * H(j, 4)) * sp;
        piece(j, 'grit', Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2, Math.cos(a) * vr, vy, Math.sin(a) * vr, 0.006 + 0.013 * H(j, 3), 0.7 + 0.8 * H(j, 5), col[j % 4], false);
      }
      for (let i = 0; i < Math.round(5 * power); i++) {
        const j = i + 2000, a = H(j, 1) * 6.283, vr = (0.8 + 2.2 * H(j, 2)) * sp, vy = (3.5 + 4 * H(j, 4)) * sp;
        piece(j, 'sod', Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3, Math.cos(a) * vr, vy, Math.sin(a) * vr, 0.07 + 0.05 * H(j, 3), 0.55, COLS.sod[0], false);
      }
    } else if (small) {
      const sp = Math.sqrt(power), col = b.kind === 'snow' ? COLS.snow : COLS.earth;
      for (let i = 0; i < n; i++) {
        const fwd = (1.4 + 2.6 * H(i, 1)) * sp, sd = (H(i, 2) - 0.5) * 1.6 * sp, vy = (0.9 + 1.8 * H(i, 3)) * sp, r = (0.006 + 0.02 * H(i, 4) ** 2) * Math.min(2, sp);
        piece(i, i % 3 ? 'clod' + (i % 4) : 'grit', (H(i, 6) - 0.5) * 0.09, 0.02, (H(i, 7) - 0.5) * 0.09, dir.x * fwd + side.x * sd, vy, dir.z * fwd + side.z * sd, r, 0.6, col[i % col.length], r > 0.018 && b.kind === 'kick');
      }
      for (let i = 0; i < n * 3; i++) {
        const j = i + 500, fwd = (0.6 + 3 * H(j, 1)) * sp, sd = (H(j, 2) - 0.5) * 2 * sp, vy = (0.5 + 2.2 * H(j, 3)) * sp;
        piece(j, 'grit', (H(j, 6) - 0.5) * 0.12, 0.02, (H(j, 7) - 0.5) * 0.12, dir.x * fwd + side.x * sd, vy, dir.z * fwd + side.z * sd, 0.003 + 0.005 * H(j, 4), 1.4, col[j % col.length], false);
      }
    } else {
      const sp = Math.sqrt(power);
      for (let i = 0; i < n; i++) {
        const crown = i < n * 0.55, a = crown ? i / (n * 0.55) * 6.283 + H(i, 1) * 0.12 : H(i, 1) * 6.283;
        const vr = (crown ? 0.75 + 0.25 * H(i, 2) : 0.15 + 0.9 * H(i, 2)) * sp, vy = (crown ? 1.3 + 0.5 * H(i, 3) : 1.2 + 2.8 * H(i, 3) ** 2) * sp, r = (0.004 + 0.009 * H(i, 4) ** 2) * Math.min(1.6, sp);
        piece(i, 'drop', Math.cos(a) * 0.06, 0.005, Math.sin(a) * 0.06, Math.cos(a) * vr + dir.x * sp, vy + dir.y * sp, Math.sin(a) * vr + dir.z * sp, r, 0.5, COLS.water[i % 2], false);
      }
    }
  }
}
