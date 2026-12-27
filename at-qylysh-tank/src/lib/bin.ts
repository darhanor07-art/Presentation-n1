// Reads the meshes baked by tools/bake/models.py, and the thin dark line that hero objects share with the painted people and horses.
import * as THREE from 'three';
import type { V3 } from '../types';

export interface BinPart { name: string; tex: string; geo: THREE.BufferGeometry; lo: V3; hi: V3 }
/** uint32 header length, JSON, then uint16 positions, int8x4 normals, float32 uv, uint32 indices */
export function readBin(src: Uint8Array): BinPart[] {
  const b = src.slice(), hl = new DataView(b.buffer).getUint32(0, true), o = 4 + hl, head = JSON.parse(new TextDecoder().decode(b.subarray(4, o)));
  return head.parts.map((p: any) => {
    const q = new Uint16Array(b.buffer, o + p.pos, p.n * 3), pos = new Float32Array(p.n * 3), nor = new Int8Array(b.buffer, o + p.nor, p.n * 4), n3 = new Float32Array(p.n * 3), hi: V3 = [-1e9, -1e9, -1e9];
    for (let i = 0; i < p.n; i++) for (let a = 0; a < 3; a++) { const v = p.min[a] + q[i * 3 + a] * p.sc[a]; pos[i * 3 + a] = v; if (v > hi[a]) hi[a] = v; n3[i * 3 + a] = nor[i * 4 + a] / 127; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n3, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.buffer, o + p.uv, p.n * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.buffer, o + p.idx, p.m * 3), 1));
    return { name: p.name, tex: p.tex, geo: g, lo: p.min, hi };
  });
}
/** normals averaged over all corners at one place, as attribute aOut: the ink hull of a hard-edged thing must not tear open at its edges */
export function smoothOut(g: THREE.BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, number[]>(), key = (i: number) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) ?? [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = m.get(key(i))!, l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  g.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); return g;
}
const inks = new Map<string, THREE.ShaderMaterial>();
/** the outline: a dark shell of `w` metres, kept between `lo` and `hi` px of a 1080 wide picture, fading into the haze like everything */
export function inkMat(w = 0.012, lo = 0.8, hi = 5): THREE.ShaderMaterial {
  const k = `${w}|${lo}|${hi}`; let m = inks.get(k);
  if (!m) inks.set(k, m = new THREE.ShaderMaterial({ side: THREE.BackSide, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uW: { value: new THREE.Vector3(w, lo, hi) } }]),
    vertexShader: `attribute vec3 aOut; uniform vec3 uW;
#include <common>
#include <fog_pars_vertex>
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * aOut); float px = distance(w.xyz, cameraPosition) * 2.0 / (projectionMatrix[0][0] * 1080.0);
  w.xyz += n * clamp(uW.x, uW.y * px, uW.z * px); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4(0.0080, 0.0037, 0.0044, 1.0);
#include <fog_fragment>
}` }));
  return m;
}
/** a mesh with its line; the line casts no shadow */
export function inked(geo: THREE.BufferGeometry, mat: THREE.Material, w = 0.012, lo = 0.8, hi = 5): THREE.Group {
  const g = new THREE.Group(), a = new THREE.Mesh(geo, mat); a.castShadow = a.receiveShadow = true; g.add(a);
  if (w > 0) { if (!geo.attributes.aOut) smoothOut(geo); const l = new THREE.Mesh(geo, inkMat(w, lo, hi)); l.name = 'ink'; g.add(l); }
  return g;
}
