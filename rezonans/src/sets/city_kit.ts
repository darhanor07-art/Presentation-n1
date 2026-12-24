// Shared by the night city: the merge bin, the golden wave (one set of uniforms for walls, cobbles, windows and roofs), instancing helpers.
import * as THREE from 'three';
import { mesh } from '../lib/geo';
import type { V3 } from '../types';

export type G = THREE.BufferGeometry;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the loop and the wave, shared by every shader of the set; written by city.ts update() */
export const U = {
  uPh: { value: 0 }, uN: { value: new THREE.Vector4(1, 2, 3, 4) },   // ph and whole turns in the loop for periods 4, 2, 1.33, 1 s
  uWave: { value: 0 }, uR: { value: 0 }, uRing: { value: 0 },           // wave 0..1, the radius of its front, how bright the rings are
  uW: { value: new THREE.Vector3(1, 1, 1) },                            // the three words: life 0..1 of each ring (0 or 1 = none)
  uVoice: { value: 0 }, uLamp: { value: 1 }, uPool: { value: 0 },
  uFog: { value: new THREE.Color('#222c6a') },
};

// The wave measures the way light runs: over the cobbles, then up the walls.
export const path = (p: V3) => Math.hypot(p[0], p[2]) + 0.7 * p[1];
const FRONT: [number, number][] = [[0, 0], [0.18, 16.9], [0.32, 19.8], [0.95, 38], [1, 46]];
export function frontR(w: number) {
  for (let i = 1; i < FRONT.length; i++) if (w <= FRONT[i][0]) return FRONT[i - 1][1] + (FRONT[i][1] - FRONT[i - 1][1]) * (w - FRONT[i - 1][0]) / (FRONT[i][0] - FRONT[i - 1][0]);
  return FRONT[FRONT.length - 1][1];
}

export const GOLD = '#FFB52E';
/** GLSL: the light of the rings at path distance d (0 = none) */
export const RINGS = `
uniform float uR, uRing, uVoice, uPh; uniform vec3 uW; uniform vec4 uN;
float band(float d, float r, float w){ float x = (d - r) / w; return exp(-x * x); }
float rings(float d){
  float g = 0.0;
  if (uRing <= 0.001 && uVoice <= 0.001 && uW.x * (1.0 - uW.x) <= 0.0 && uW.y * (1.0 - uW.y) <= 0.0 && uW.z * (1.0 - uW.z) <= 0.0) return 0.0;
  if (uRing > 0.001) g += uRing * (band(d, uR, 0.7) + 0.62 * band(d, uR - 3.0, 0.8) + 0.4 * band(d, uR - 5.9, 0.85) + 0.24 * band(d, uR - 8.6, 0.9) + 0.02 * (1.0 - smoothstep(uR - 2.0, uR, d)));
  for (int i = 0; i < 3; i++) { float k = i == 0 ? uW.x : (i == 1 ? uW.y : uW.z); if (k > 0.0 && k < 1.0) { float r = 0.5 + 13.0 * k; g += 0.95 * pow(1.0 - k, 1.3) * smoothstep(0.0, 0.08, k) * (band(d, r, 0.3 + 0.5 * k) + 0.4 * band(d, r - 1.5, 0.35)); } }
  if (uVoice > 0.001) { float u = fract(uN.x * uPh); g += uVoice * 0.32 * sin(3.14159 * u) * sin(3.14159 * u) * band(d, 1.0 + 17.0 * u, 0.75); }
  return g;
}`;

/** the wave's golden band runs over this (standard, not mirrored) material */
export function waved<T extends THREE.MeshStandardMaterial>(m: T, k = 1): T {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vCW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        vCW = (modelMatrix * cw).xyz; }`);
    sh.fragmentShader = `varying vec3 vCW;\n${RINGS}\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight += vec3(1.0, 0.46, 0.07) * rings(length(vCW.xz) + 0.7 * vCW.y) * (0.12 + 0.9 * diffuseColor.rgb) * ${k.toFixed(2)};
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cityWave' + k;
  return m;
}

/** non-indexed copy with a colour per vertex */
function paint(g: G, hex: string | undefined, k: number): G {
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
/** collects parts per material and turns each into one static mesh */
export class Bin {
  private parts = new Map<THREE.Material, { list: G[]; cast: boolean; receive: boolean }>();
  /** the matrix applied to everything added (a house front's place) */
  m: THREE.Matrix4 | null = null;
  add(mat: THREE.Material, g: G, hex?: string, k = 1) {
    let e = this.parts.get(mat);
    if (!e) this.parts.set(mat, (e = { list: [], cast: false, receive: true }));
    if (this.m) g.applyMatrix4(this.m);
    e.list.push(paint(g, hex, k));
    return this;
  }
  cast(mat: THREE.Material) { const e = this.parts.get(mat); if (e) e.cast = true; }
  flush(root: THREE.Object3D) {
    for (const [mat, e] of this.parts) {
      const me = mesh(join(e.list), mat, { cast: e.cast, receive: e.receive, name: mat.name });
      me.matrixAutoUpdate = false;
      root.add(me);
    }
    this.parts.clear();
  }
}

/** an instanced mesh with extra vec4 attributes; data rows: matrix + attributes */
export function instanced(geo: G, mat: THREE.Material, list: { m: THREE.Matrix4; a?: number[]; b?: number[] }[]) {
  const g = geo.clone(), n = list.length;
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  const im = new THREE.InstancedMesh(g, mat, n);
  list.forEach((q, i) => { im.setMatrixAt(i, q.m); a.set(q.a ?? [0, 0, 0, 0], i * 4); b.set(q.b ?? [0, 0, 0, 0], i * 4); });
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4));
  im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = false; im.receiveShadow = false;
  return im;
}
export const M4 = (p: V3, ry = 0, sx = 1, sy = 1, sz = 1, rz = 0) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), V(sx, sy, sz));
