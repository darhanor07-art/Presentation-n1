// What flies and floats: rain in three depths, spray, fountains and rings of the fall, chimney smoke and river mist, shakos, planks and a drum.
// REAL SIZES (m): shako 0.24 across x 0.22 high, plank 1.6-3 x 0.24 x 0.07, drum 0.44 across x 0.34.
import * as THREE from 'three';
import { at, box, clamp, cyl, hash, lathe, merge, smooth, tube } from '../lib/geo';
import { canvasTex, mat } from '../lib/tex';
import { PIECES, pieceAt, pieceOf, pieceX, releaseAt } from '../lib/bridge_motion';
import { clock, cyc, saw, turns } from '../lib/loop';
import { swellAt } from './bridge_sky';
import type { State, V3 } from '../types';

const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
export const SURVIVOR: V3 = [-25, -0.52, 72];

// ---------------------------------------------------------------- rain
export function rain(root: THREE.Group) {
  const N = 13000, P = new Float32Array(N * 3), K = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const layer = i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2;
    // near drops are thin and short, far ones long and thick (they stand for curtains)
    P.set([-78 + 126 * hash(i, 1), 30 * hash(i, 2), -42 + 139 * hash(i, 3)], i * 3);
    K.set([[0.32, 0.55, 0.95][layer], [0.006, 0.012, 0.03][layer], [0.52, 0.42, 0.3][layer] * (0.6 + 0.8 * hash(i, 4))], i * 3);
  }
  const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 3));
  const u = { ...fogU(), uFall: { value: 0 }, uSlant: { value: 0.2 }, uA: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    fog: true, transparent: true, depthWrite: false, uniforms: u, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
#include <fog_pars_vertex>
attribute vec3 aP, aK; uniform float uFall, uSlant; varying float vA; varying vec2 vUv;
void main(){
  float band = floor(aP.y / 10.0) * 10.0, y = band + mod(aP.y - band - uFall, 10.0);
  vec3 C = vec3(aP.x + (15.0 - y) * uSlant, y, aP.z);
  vec3 A = normalize(vec3(uSlant, -1.0, 0.06)), E = cameraPosition - C; float d = length(E);
  float w = max(aK.y, d * 0.0014);
  vec3 side = normalize(cross(A, E));
  vec3 p = C + A * position.y * aK.x + side * position.x * w;
  vA = aK.z * clamp(aK.y / w * 1.7, 0.36, 1.0) * smoothstep(2.0, 9.0, d); vUv = uv;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`
#include <fog_pars_fragment>
uniform float uA; varying float vA; varying vec2 vUv;
void main(){
  float a = vA * uA * (1.0 - abs(vUv.x - 0.5) * 2.0) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y) * 2.0;
  gl_FragColor = vec4(vec3(0.50, 0.61, 0.84), a);
  #include <fog_fragment>
}`,
  });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 20; root.add(me);
  return (s: State) => {
    const c = clock(s), r = s.rain ?? 0.6;
    u.uFall.value = 10 * turns(c, 1) * c.ph;
    u.uSlant.value = 0.1 + 0.12 * (s.wind ?? 1.3);
    u.uA.value = clamp(0.55 + 0.45 * r, 0, 1.4);
    g.instanceCount = Math.round(N * clamp(r / 1.4));
    me.visible = r > 0.01;
  };
}

// ---------------------------------------------------------------- soft billboards
class Sprites {
  private P: Float32Array; private S: Float32Array; private C: Float32Array; private g: THREE.InstancedBufferGeometry; private n = 0;
  mesh: THREE.Mesh;
  constructor(private max: number, order: number) {
    this.P = new Float32Array(max * 3); this.S = new Float32Array(max * 3); this.C = new Float32Array(max * 4);
    const base = new THREE.PlaneGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    for (const [n, a, k] of [['aP', this.P, 3], ['aS', this.S, 3], ['aC', this.C, 4]] as const) g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k));
    const spray = canvasTex('br_spray', 128, 128, (q, rnd) => {
      q.fillStyle = '#000'; q.fillRect(0, 0, 128, 128);
      const blob = (x: number, y: number, r: number, a: number) => { const gr = q.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(x - r, y - r, r * 2, r * 2); };
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 42; blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 8 + rnd() * 14, 0.2); }
      for (let i = 0; i < 260; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 58; blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + rnd() * 2.6, 0.8); }
    }, { srgb: false });
    const m = new THREE.ShaderMaterial({
      fog: true, transparent: true, depthWrite: false, uniforms: { ...fogU(), uT: { value: spray } },
      vertexShader: /* glsl */`
#include <fog_pars_vertex>
attribute vec3 aP, aS; attribute vec4 aC; varying vec4 vC; varying vec2 vUv; varying float vK;
void main(){
  float a = atan(1.0, 1.0); vec2 q = position.xy * aS.xy;
  vec4 mvPosition = viewMatrix * vec4(aP, 1.0);
  float tilt = aS.z > 0.5 ? 0.0 : aS.z; q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * q;
  mvPosition.xy += q; vC = aC; vUv = uv; vK = aS.z > 0.5 ? 1.0 : 0.0; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: /* glsl */`
#include <fog_pars_fragment>
uniform sampler2D uT; varying vec4 vC; varying vec2 vUv; varying float vK;
void main(){
  float a = vK > 0.5 ? texture2D(uT, vUv).r : smoothstep(1.0, 0.25, length(vUv * 2.0 - 1.0));
  gl_FragColor = vec4(vC.rgb, vC.a * a);
  #include <fog_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, w: number, h: number, kind: number, r: number, g: number, b: number, a: number) {
    if (a <= 0.004 || this.n >= this.max) return;
    const i = this.n++;
    this.P.set([x, y, z], i * 3); this.S.set([w, h, kind], i * 3); this.C.set([r, g, b, Math.min(1, a)], i * 4);
  }
  end() { this.g.instanceCount = this.n; for (const k of ['aP', 'aS', 'aC']) this.g.attributes[k].needsUpdate = true; this.mesh.visible = this.n > 0; }
}

// ---------------------------------------------------------------- rings and foam lying on the water
class Rings {
  mesh: THREE.InstancedMesh; private A: THREE.InstancedBufferAttribute; private n = 0;
  constructor(private max: number) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aA', this.A);
    const noise = canvasTex('br_ringn', 256, 256, (q, rnd) => {
      q.fillStyle = '#404040'; q.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1400; i++) { const v = (rnd() * 255) | 0, x = rnd() * 256, y = rnd() * 256, r = 2 + rnd() * rnd() * 14; q.fillStyle = `rgba(${v},${v},${v},0.7)`; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { q.beginPath(); q.arc(x + dx, y + dy, r, 0, 7); q.fill(); } }
    }, { srgb: false });
    const m = new THREE.ShaderMaterial({
      fog: true, transparent: true, depthWrite: false, uniforms: { ...fogU(), uT: { value: noise } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: /* glsl */`
#include <fog_pars_vertex>
attribute vec3 aA; varying vec3 vA; varying vec2 vP, vW;
void main(){ vA = aA; vP = position.xz; vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xz; vec4 mvPosition = modelViewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: /* glsl */`
#include <fog_pars_fragment>
uniform sampler2D uT; varying vec3 vA; varying vec2 vP, vW;
void main(){
  float r = length(vP), n = texture2D(uT, vW * 0.23 + vA.z).r, n2 = texture2D(uT, vW * 0.61 - vA.z).r;
  float a;
  if (vA.y < 0.5) { float q = r + (n - 0.5) * 0.14; float arc = smoothstep(0.25, 0.56, texture2D(uT, vP * 0.34 + vA.z * 3.7).r);   // broken arcs, never a drawn circle
    a = (smoothstep(0.55, 0.88, q) * smoothstep(1.0, 0.9, q) * (0.2 + n2) + 0.6 * smoothstep(0.3, 0.5, q) * smoothstep(0.62, 0.52, q) * n2) * arc; }
  else a = smoothstep(1.0, 0.3, r + (n - 0.5) * 0.9) * smoothstep(0.42, 0.78, n2 * 0.7 + n * 0.4);
  gl_FragColor = vec4(vec3(0.50, 0.61, 0.80), min(a * 1.6, 1.0) * vA.x);
  #include <fog_fragment>
}`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  begin() { this.n = 0; }
  add(s: State, x: number, z: number, r: number, a: number, kind: 0 | 1, seed: number) {
    if (a <= 0.004 || this.n >= this.max) return;
    const i = this.n++, M = new THREE.Matrix4().makeScale(r, 1, r);
    M.setPosition(x, swellAt(x, z, s) + 0.07 + 0.001 * (i % 9), z);
    this.mesh.setMatrixAt(i, M); this.A.setXYZ(i, a, kind, seed);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.A.needsUpdate = true; this.mesh.visible = this.n > 0; }
}

// ---------------------------------------------------------------- everything on and over the water
export function effects(root: THREE.Group, chimneys: V3[]) {
  const air = new Sprites(5200, 12), rings = new Rings(260);
  root.add(air.mesh, rings.mesh);

  /** one plunge: a crown of drops, a standing column, a cloud of spray. h = seconds since it struck, k = size */
  const splash = (s: State, x: number, z: number, h: number, k: number, seed: number, drops: number) => {
    const life = 1.3 + 0.9 * k;
    if (h <= 0 || h >= 4.6) return;
    if (h < life) {
      const u = h / life;
      for (let i = 0; i < drops; i++) {
        const a = hash(seed, i) * 6.283, v = (0.6 + 2.6 * hash(seed, i + 40)) * k, vy = (3.2 + 6.5 * hash(seed, i + 80)) * Math.sqrt(k);
        const y = vy * h - 4.9 * h * h;
        if (y < -0.15) continue;
        const r = 0.3 * k + v * h, d = (0.1 + 0.2 * hash(seed, i + 120)) * (0.55 + k);
        air.add(x + Math.cos(a) * r, y + 0.1, z + Math.sin(a) * r, d, d * (1 + Math.abs(vy - 9.8 * h) * 0.22), -Math.cos(a) * 0.3 * Math.min(1, h * 2), 0.62, 0.72, 0.92, 0.9 * (1 - u * u));
      }
      // the column that stands up and falls back
      const up = Math.sin(Math.PI * Math.min(1, h / (life * 0.75)));
      for (let i = 0; i < 4; i++) {
        const q = (i + 0.5) / 4, hh = 5.8 * k * up * (0.75 + 0.5 * hash(seed, 5));
        air.add(x + (hash(seed, i + 7) - 0.5) * k, hh * q * 0.8 + 0.1, z + (hash(seed, i + 9) - 0.5) * k * 0.6, (2.3 - q * 1.2) * k * (0.9 + h * 0.6), hh * 0.6 + 0.3, 1, 0.7, 0.78, 0.94, 1.1 * (1 - u) * Math.min(1, h * 8));
      }
    }
    // spray hanging in the air, carried downwind
    const uc = h / 2.8;
    if (uc < 1) for (let i = 0; i < 3; i++) {
      const sz = (2.0 + 4.4 * uc) * k * (0.7 + 0.6 * hash(seed, i + 200));
      air.add(x + (i - 1) * k * 0.9 * (1 + uc) + uc * 1.6, 0.35 * sz + uc * 0.6 * i * 0.5, z + (hash(seed, i + 220) - 0.5) * 1.5, sz, sz * 0.75, 1, 0.40, 0.50, 0.70, 0.75 * (1 - uc) * Math.min(1, h * 4));
    }
    rings.add(s, x, z, (0.5 + 1.35 * h) * (0.6 + k * 0.6), 0.85 * (1 - h / 4.6) * Math.min(1, h * 6), 0, hash(seed, 1));
    if (h < 3.4) rings.add(s, x, z, (0.9 + 0.55 * h) * k * 1.5, 0.8 * (1 - h / 3.4) * Math.min(1, h * 4), 1, hash(seed, 2));
  };

  const men = Array.from({ length: 92 }, (_, i) => {
    const x = -35 + 70 * ((i + hash(i, 301)) / 92), z = -0.8 + 5.6 * hash(i, 302);
    return { x, z, t: releaseAt(pieceOf(x)) + 1.05 + 0.75 * hash(i, 303) };
  });
  const mist = Array.from({ length: 26 }, (_, i) => ({ x: -55 + 120 * hash(i, 401), z: -70 - 80 * hash(i, 402), y: 1.5 + 2.5 * hash(i, 403), w: 16 + 20 * hash(i, 404) }));

  return (s: State) => {
    const c = clock(s), t = s.brk ?? -1, W = s.wind ?? 1.3;
    air.begin(); rings.begin();
    for (const m of mist) air.add(m.x + cyc(c, 4, hash(m.w | 0, 1)) * 1.4, m.y, m.z, m.w, m.w * 0.22, 0, 0.14, 0.2, 0.33, 0.2);
    // mist and broken water at the piers
    for (const sx of [-36, 36]) for (const z of [-4.4, 4.4]) for (let i = 0; i < 7; i++) {
      const u = saw(c, 1.3, i / 7 + z * 0.1 + sx * 0.03), side = Math.sign(sx);
      air.add(sx - side * (2.1 + hash(i, 5) * 0.5), 0.1 + Math.sin(u * Math.PI) * (0.35 + 0.5 * hash(i, 6)), z - 1 + 2.4 * hash(i, 7) + u * 0.8, 0.4 + u * 0.6, 0.25 + u * 0.3, 1, 0.45, 0.55, 0.76, 0.4 * Math.sin(u * Math.PI));
    }
    chimneys.forEach((p, k) => {
      if (k % 2) return;
      for (let i = 0; i < 7; i++) {
        const u = saw(c, 4, i / 7 + hash(k, 8)), sz = 0.45 + 2.2 * u;
        air.add(p[0] + u * (1.2 + u * 3.4) * W, p[1] + u * (2.2 - 1.2 * u * Math.min(1.4, W)) + Math.sin(u * 9 + k) * 0.25 * u, p[2] + Math.cos(u * 7 + i) * 0.4 * u, sz * 1.15, sz, 0, 0.17, 0.2, 0.30, 0.5 * Math.min(1, u * 7) * (1 - u));
      }
    });
    if (t >= 0) {
      for (let i = 0; i < PIECES; i++) {
        const P = pieceAt(i, s);
        if (P.hit <= 0) continue;
        const end = i === 0 || i === PIECES - 1;
        splash(s, end ? pieceX(i) * 0.93 : pieceX(i), P.p[2] + 0.6, P.hit, end ? 0.55 : 1.0 + 0.3 * hash(i, 9), i + 11, 30);
      }
      men.forEach((m, i) => splash(s, m.x, m.z, t - m.t, 0.42 + 0.18 * hash(i, 304), i + 500, 9));
      // afterwards: slow rings and patches of foam where they went down (they live on the loop, not on brk)
      const fade = smooth((t - 2.6) / 3);
      if (fade > 0) {
        for (let i = 0; i < 34; i++) {
          const x = -30 + 60 * hash(i, 601), z = -3 + 14 * hash(i, 602), u = saw(c, 4, hash(i, 603));
          rings.add(s, x, z + u * 0.8, 0.4 + 2.4 * u, 0.95 * fade * Math.sin(Math.PI * u) * (1 - u * 0.45), 0, hash(i, 604));
          rings.add(s, -31 + 62 * hash(i, 605) + 0.3 * cyc(c, 4, hash(i, 606)), -4 + 22 * hash(i, 607) + 0.4 * cyc(c, 4, hash(i, 608)), 1.2 + 2.6 * hash(i, 609), 0.85 * fade, 1, hash(i, 610));
        }
      }
      // the water closes round the place where one of them will stand up
      const near = smooth((t - 3) / 2);
      for (let i = 0; i < 3; i++) { const u = saw(c, 4, i / 3); rings.add(s, SURVIVOR[0], SURVIVOR[2], 0.35 + 1.1 * u, 0.6 * near * Math.sin(Math.PI * u) * (1 - u * 0.4), 0, 0.3); }
      rings.add(s, SURVIVOR[0], SURVIVOR[2], 0.72, 0.6 * near, 1, 0.7);
    }
    air.end(); rings.end();
  };
}

// ---------------------------------------------------------------- what floats afterwards
export function flotsam(root: THREE.Group) {
  const shako = merge([
    [lathe([[0.001, 0], [0.108, 0], [0.112, 0.04], [0.128, 0.2], [0.12, 0.215], [0.001, 0.215]], 16), '#2a2736'],
    [lathe([[0.114, 0.025], [0.117, 0.06]], 16), '#b8913f'],
    [at(new THREE.CylinderGeometry(0.165, 0.165, 0.012, 14, 1, false, -1.1, 2.2), 0, 0.012, 0.0, 0.16), '#1c1a26'],
    [at(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 10), 0, 0.125, 0.122, Math.PI / 2), '#e0b552'],
    [at(new THREE.SphereGeometry(0.048, 10, 8), 0, 0.265, 0.07), '#e0362c'],
  ]);
  const plank = merge([[box(2.2, 0.07, 0.24), '#a98b6c'], [box(0.3, 0.075, 0.2, 1.15, 0, 0.03, 0.25), '#c9a982'], [box(0.06, 0.085, 0.25, -0.6, 0, 0), '#3a3540']]);
  const rail = merge([[box(2.4, 0.11, 0.13), '#b49574'], [box(0.12, 0.11, 1.0, -0.9, 0, 0.45), '#a88a6b'], [box(0.12, 0.11, 1.0, 0.5, 0, 0.45), '#a88a6b'], [box(1.6, 0.07, 0.06, -0.2, 0, 0.45, 0.6), '#9a7e62']]);
  const drum = merge([
    [at(cyl(0.22, 0.22, 0.32, 20), 0, 0, 0), '#2f4a8c'],
    [at(cyl(0.232, 0.232, 0.05, 20), 0, 0.0, 0), '#b4342c'], [at(cyl(0.232, 0.232, 0.05, 20), 0, 0.29, 0), '#b4342c'],
    [at(cyl(0.205, 0.205, 0.012, 20), 0, 0.335, 0), '#e8dcc0'],
    ...Array.from({ length: 10 }, (_, i) => [tube([[Math.cos(i * 0.628) * 0.226, 0.04, Math.sin(i * 0.628) * 0.226], [Math.cos(i * 0.628 + 0.314) * 0.226, 0.3, Math.sin(i * 0.628 + 0.314) * 0.226], [Math.cos(i * 0.628 + 0.628) * 0.226, 0.04, Math.sin(i * 0.628 + 0.628) * 0.226]], 0.006, 3), '#e8d9a8'] as [THREE.BufferGeometry, string]),
  ]);
  const m = mat('br_float', { vc: true, rough: 0.4 });
  type It = { x: number; z: number; ry: number; rx: number; rz: number; y: number; s: number };
  const make = (geo: THREE.BufferGeometry, list: It[]) => { const im = new THREE.InstancedMesh(geo, m, list.length); im.frustumCulled = false; im.castShadow = false; root.add(im); return { im, list }; };
  const spread = (n: number, seed: number, y: number): It[] => Array.from({ length: n }, (_, i) => {
    let x = -27 + 52 * hash(i, seed), z = -1 + Math.pow(hash(i, seed + 1), 1.3) * 52;
    if (Math.hypot(x - SURVIVOR[0], z - SURVIVOR[2]) < 4) x += 8;
    return { x, z, ry: hash(i, seed + 2) * 6.28, rx: (hash(i, seed + 3) - 0.5) * 0.3, rz: (hash(i, seed + 4) - 0.5) * 0.3, y, s: 1 };
  });
  // some close to the lens of the close-up, round the man in the water: [x, z, turn, lean]
  const nearHats: It[] = ([[-22.1, 68.6, 0.4, 0.25], [-23.55, 69.7, 2.4, 1.35], [-19.4, 66.2, 1.2, -0.3], [-20.3, 70.0, 4.0, 0.2], [-24.9, 66.4, 5.2, 1.5], [-17.2, 63, 0.8, 0.1], [-22.4, 62.5, 3.1, -1.4], [-16.2, 68, 2.0, 0.3]] as const)
    .map(([x, z, ry, rz]) => ({ x, z, ry, rx: 0.1, rz, y: Math.abs(rz) > 1 ? 0.09 : -0.02, s: 1.12 }));
  const sets = [
    make(shako, [...nearHats, ...spread(28, 701, -0.05).map((p, i) => i % 3 === 0 ? { ...p, rz: 1.45, y: 0.09 } : p)]),
    make(plank, [{ x: -21.1, z: 66.9, ry: 0.5, rx: 0, rz: 0.04, y: 0.02, s: 1 }, { x: -18.2, z: 59, ry: -0.9, rx: 0, rz: 0, y: 0.02, s: 1.1 }, ...spread(24, 711, 0.01)]),
    make(rail, [{ x: -14.5, z: 57, ry: 2.2, rx: 0.08, rz: 0.1, y: 0.03, s: 1 }, ...spread(8, 721, 0.02)]),
    make(drum, [{ x: -20.9, z: 64.6, ry: 0.7, rx: -0.28, rz: 0.42, y: -0.04, s: 1.15 }]),
  ];
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), S = new THREE.Vector3();
  return (s: State) => {
    const c = clock(s), h = clamp(s.hats ?? 0);
    sets.forEach(({ im, list }, k) => {
      im.visible = h > 0.02;
      if (!im.visible) return;
      list.forEach((p, i) => {
        const o = hash(i, k + 31), x = p.x + 0.12 * cyc(c, 4, o), z = p.z + 0.3 * cyc(c, 4, o + 0.25);
        const y = swellAt(x, z, s, 1.15 - 0.45 * (s.calm ?? 0)) + p.y + 0.015 * cyc(c, 2, o * 3) - (1 - h) * 0.5;
        e.set(p.rx + 0.09 * cyc(c, 2, o), p.ry + 0.12 * cyc(c, 4, o + 0.4), p.rz + 0.1 * cyc(c, 2, o + 0.6));
        M.compose(v.set(x, y, z), q.setFromEuler(e), S.setScalar(p.s)); im.setMatrixAt(i, M);
      });
      im.instanceMatrix.needsUpdate = true;
    });
  };
}

/** a jagged stroke of lightning far behind the bridge */
export function bolt(root: THREE.Group) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#dfe6ff').multiplyScalar(3), fog: false, transparent: true, depthWrite: false });
  const g: THREE.BufferGeometry[] = [];
  const stroke = (x: number, y: number, z: number, n: number, dy: number, r: number, seed: number) => {
    const pts: V3[] = [[x, y, z]];
    for (let i = 0; i < n; i++) { x += (hash(i, seed) - 0.5) * 9; y -= dy * (0.6 + 0.8 * hash(i, seed + 1)); pts.push([x, y, z]); }
    for (let i = 0; i < n; i++) g.push(tube([pts[i], pts[i + 1]], r * (1 - i / n * 0.6), 4));
    return pts;
  };
  const main = stroke(12, 36, -185, 10, 3.4, 0.45, 3);
  stroke(...main[3], 4, 3, 0.22, 8); stroke(...main[6], 3, 3, 0.18, 19);
  const me = new THREE.Mesh(merge(g), m); me.frustumCulled = false; root.add(me);
  return (s: State) => { const f = clamp(s.flash ?? 0); me.visible = f > 0.3; m.opacity = clamp((f - 0.3) * 2); };
}
