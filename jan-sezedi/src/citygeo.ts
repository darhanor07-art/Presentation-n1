// Geometry helpers for the city sets (street, corridor, vehicles): build parts in metres, merge them into one mesh, and give
// every part world-scaled UVs (u, v in metres) so a material's texture repeat is simply 1 / (tile size in metres).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

// move / rotate (x, y, z order) / scale a geometry in place and return it
export const put = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
  g.applyMatrix4(_m.compose(_p, _q, _s)); return g;
};
// world-scaled UVs by the dominant normal axis, signs chosen so text and ornaments read the right way round from outside
export const planarUV = (g: THREE.BufferGeometry, k = 1) => {
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    let u: number, v: number;
    if (ax >= ay && ax >= az) { u = -Math.sign(nx) * z; v = y; }
    else if (az >= ay) { u = Math.sign(nz) * x; v = y; }
    else { u = x; v = -Math.sign(ny) * z; }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
};
// a box with its centre at (x, y, z), turned about y; UVs in metres
export const bx = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => planarUV(put(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz));
// a box standing on y0 (its bottom face) rather than centred
export const bxb = (w: number, h: number, d: number, x = 0, y0 = 0, z = 0, ry = 0) => bx(w, h, d, x, y0 + h / 2, z, ry);
export const cy = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 12, rx = 0, rz = 0, ry = 0) => planarUV(put(new THREE.CylinderGeometry(r1, r0, h, seg), x, y, z, rx, ry, rz));
// a flat quad facing +z (w x h) centred at the origin, with UV 0..1 (for signs and textured panels); rotate with put()
export const quad = (w: number, h: number, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => put(new THREE.PlaneGeometry(w, h), x, y, z, rx, ry, rz);
// a tube along a polyline (wires, pipes, railings): round section, smooth normals, UV in metres along its length
export const tube = (pts: V3[], r: number, seg = 5, closed = false) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.2);
  const g = new THREE.TubeGeometry(c, Math.max(2, pts.length * 4), r, seg, closed);
  return g;
};
// merge parts into one geometry (non-indexed, position / normal / uv only; an optional colour per part for vertexColors)
export const merge = (parts: (THREE.BufferGeometry | [THREE.BufferGeometry, string | number])[]) => {
  const list = parts.map((q) => {
    const [g0, col] = Array.isArray(q) ? q : [q, undefined];
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    const c = new THREE.Color(col ?? '#ffffff'); const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  return mergeGeometries(list, false)!;
};
// cheap deterministic hash noise for placement (never Math.random)
export const hash = (i: number, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const sstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// Object.assign cannot write Object3D.position / rotation (read-only properties): copy them, assign the plain fields
export const assignObj = <T extends THREE.Object3D>(o: T, p: { position?: THREE.Vector3; rotation?: THREE.Euler; renderOrder?: number; castShadow?: boolean; receiveShadow?: boolean }) => {
  if (p.position) o.position.copy(p.position); if (p.rotation) o.rotation.copy(p.rotation);
  if (p.renderOrder !== undefined) o.renderOrder = p.renderOrder; if (p.castShadow !== undefined) o.castShadow = p.castShadow; if (p.receiveShadow !== undefined) o.receiveShadow = p.receiveShadow;
  return o;
};
