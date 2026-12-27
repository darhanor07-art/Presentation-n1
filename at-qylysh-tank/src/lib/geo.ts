// Shared geometry helpers. Every function returns a BufferGeometry with position, normal, uv. UVs are in METRES
// (box projection: faces looking up/down use x,z; front/back use x,y; sides use z,y; so wood grain and planks run along u).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { V3 } from '../types';

type G = THREE.BufferGeometry;
export function clamp(x: number, a = 0, b = 1) { return x < a ? a : x > b ? b : x; }
export function lerp(a: number, b: number, u: number) { return a + (b - a) * u; }
export function smooth(u: number) { u = clamp(u); return u * u * (3 - 2 * u); }
export function prog(t: number, a: number, b: number) { return clamp((t - a) / (b - a || 1e-9)); }
export function hash(i: number, s = 0) {
  let h = Math.imul((i | 0) ^ 0x2c1b3c6d, 0x297a2d39) ^ Math.imul((s | 0) + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(seed: number): () => number {
  let a = (Math.floor(seed) | 0) ^ 0x6d2b79f5;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** re-project the uv from positions by each vertex normal; k = scale (uv = metres * k) */
export function uvBox(geo: G, k = 1): G {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = -p.getZ(i); } else if (ax >= az) { u = -p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); } else { u = p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** a box centred at x,y,z, turned ry about y */
export function box(w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): G {
  const g = uvBox(new THREE.BoxGeometry(w, h, d));
  if (ry) g.rotateY(ry);
  return g.translate(x, y, z);
}

/** rounded box centred at the origin */
export function rbox(w: number, h: number, d: number, r = 0.01, seg = 3): G {
  seg = Math.max(1, Math.round(seg));
  r = Math.max(1e-5, Math.min(r, w / 2 * 0.999, h / 2 * 0.999, d / 2 * 0.999));
  const n = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const p = g.attributes.position as THREE.BufferAttribute, nr = g.attributes.normal as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  const half = [w / 2, h / 2, d / 2], c = [0, 0, 0], inner = [0, 0, 0], dir = [0, 0, 0];
  const perFace = (n + 1) * (n + 1);
  for (let i = 0; i < p.count; i++) {
    const src = [p.getX(i), p.getY(i), p.getZ(i)];
    for (let a = 0; a < 3; a++) {
      const k = Math.round((src[a] + 0.5) * n), inn = half[a] - r;
      c[a] = k <= seg ? -inn - r * Math.tan((seg - k) / seg * Math.PI / 4) : inn + r * Math.tan((k - seg - 1) / seg * Math.PI / 4);
      inner[a] = clamp(c[a], -inn, inn); dir[a] = c[a] - inner[a];
    }
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    for (let a = 0; a < 3; a++) { dir[a] /= l; c[a] = inner[a] + dir[a] * r; }
    p.setXYZ(i, c[0], c[1], c[2]); nr.setXYZ(i, dir[0], dir[1], dir[2]);
    const face = Math.floor(i / perFace);   // +x -x +y -y +z -z
    if (face === 0) uv.setXY(i, -c[2], c[1]); else if (face === 1) uv.setXY(i, c[2], c[1]); else if (face === 2) uv.setXY(i, c[0], -c[2]);
    else if (face === 3) uv.setXY(i, c[0], c[2]); else if (face === 4) uv.setXY(i, c[0], c[1]); else uv.setXY(i, -c[0], c[1]);
  }
  g.clearGroups();
  return g;
}

/** stands on y = 0; r0 = bottom radius, r1 = top */
export function cyl(r0: number, r1: number, h: number, seg = 24): G {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  const side = (seg + 1) * 2, circ = 2 * Math.PI * Math.max(r0, r1), slant = Math.hypot(h, r1 - r0);
  for (let i = 0; i < p.count; i++) {
    if (i < side) uv.setXY(i, uv.getX(i) * circ, uv.getY(i) * slant);
    else uv.setXY(i, p.getX(i), -p.getZ(i) * Math.sign(n.getY(i) || 1));
  }
  g.clearGroups();
  return g;
}

/** profile [radius, y] from bottom to top, turned about y; smooth normals */
export function lathe(pts: [number, number][], seg = 32): G {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const len = [0]; let rmax = 0;
  for (let j = 0; j < pts.length; j++) { rmax = Math.max(rmax, pts[j][0]); if (j) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); }
  const circ = 2 * Math.PI * rmax;
  for (let i = 0; i <= seg; i++) for (let j = 0; j < pts.length; j++) uv.setXY(i * pts.length + j, i / seg * circ, len[j]);
  return g;
}

/** a round tube through the points (Catmull-Rom); open ends */
export function tube(pts: V3[], r: number, seg = 8, closed = false): G {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal');
  const len = curve.getLength();
  const steps = pts.length === 2 && !closed ? 1 : Math.min(240, Math.max(8, (pts.length - (closed ? 0 : 1)) * 8));
  const g = new THREE.TubeGeometry(curve, steps, r, seg, closed);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * 2 * Math.PI * r);
  return g;
}

/** a THREE.Shape in xy, extruded along +z from z = 0; the bevel grows the outline and the thickness by `bevel` */
export function extrude(shape: THREE.Shape, depth: number, bevel = 0): G {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 14 });
  if (bevel > 0) g.translate(0, 0, bevel);
  g.clearGroups();
  return uvBox(g);
}

/** faces +z, uv 0..1 */
export function plane(w: number, h: number): G { return new THREE.PlaneGeometry(w, h); }

/** scale, rotate (Euler XYZ), move: in place, returns the geometry */
export function at(geo: G, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | V3 = 1): G {
  if (Array.isArray(s)) geo.scale(s[0], s[1], s[2]); else if (s !== 1) geo.scale(s, s, s);
  if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ')));
  return geo.translate(x, y, z);
}

/** merge parts into one geometry; [geo, '#colour'] gives vertex colours (use a material with vc: true) */
export function merge(parts: (G | [G, string])[]): G {
  const coloured = parts.some(p => Array.isArray(p) || !!p.attributes.color);          // geometry that is painted already keeps its colours
  const list = parts.map(part => {
    const src = Array.isArray(part) ? part[0] : part;
    const g = new THREE.BufferGeometry();
    const count = src.attributes.position.count;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, src.attributes[name] ?? new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    if (src.index) g.setIndex(src.index);
    else { const ix = new Array(count); for (let i = 0; i < count; i++) ix[i] = i; g.setIndex(ix); }
    if (coloured) {
      let col = src.attributes.color as THREE.BufferAttribute | undefined;
      if (Array.isArray(part) || !col) {
        const c = new THREE.Color(Array.isArray(part) ? part[1] : '#ffffff'), a = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
        col = new THREE.BufferAttribute(a, 3);
      }
      g.setAttribute('color', col);
    }
    return g;
  });
  return mergeGeometries(list, false)!;
}

export function mesh(geo: G, mat: THREE.Material, o: { cast?: boolean; receive?: boolean; name?: string } = {}): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true;
  if (o.name) m.name = o.name;
  return m;
}
export function group(...children: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); if (children.length) g.add(...children); return g; }
