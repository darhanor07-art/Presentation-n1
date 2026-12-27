// The weapons of the echelon as plain geometry with painted vertex colours: for single items (src/items/arms.ts) and for hundreds of instances (the tarpaulin in the station set).
import * as THREE from 'three';
import { at, clamp, cyl, lathe, merge, rbox, tube } from './geo';
type G = THREE.BufferGeometry;
interface Ring { y: number; z?: number; rx: number; rz: number }
/** elliptic rings along y, closed at both ends; uv.y runs 0..1 along the thing */
export function sweep(rings: Ring[], seg = 14): G {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], n = rings.length;
  rings.forEach((r, j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; pos.push(Math.cos(a) * r.rx, r.y, (r.z ?? 0) + Math.sin(a) * r.rz); uv.push(i / seg, j / (n - 1)); } });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const [j, up] of [[0, 0], [n - 1, 1]]) { const c = pos.length / 3; pos.push(0, rings[j].y, rings[j].z ?? 0); uv.push(0.5, up); for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; if (up) ix.push(c, a + 1, a); else ix.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const BLADE = { y0: 0.07, len: 0.81, bow: 0.105 };
/** the middle of the blade at t 0..1 (grip centre at the origin, blade along +y, edge toward +z, so the tip falls back toward -z) */
export const bladeAt = (t: number): [number, number, number] => [0, BLADE.y0 + BLADE.len * t, -BLADE.bow * t * t];
/** the shashka: a long quiet curve, one fuller, no guard */
export function blade(steps = 34): G {
  // half section from the back to the edge: thickness, place across the width, paint
  const S: [number, number, string][] = [[0.0034, -0.5, '#8b96a9'], [0.0036, -0.42, '#d5dce6'], [0.0030, -0.33, '#d5dce6'], [0.0016, -0.24, '#76829a'], [0.0016, -0.02, '#93a0b5'], [0.0029, 0.08, '#e3e9f1'], [0.0021, 0.27, '#c3ccd9'], [0.0009, 0.42, '#f6f9fc'], [0.0, 0.5, '#ffffff']];
  const pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [], c = new THREE.Color(), m = S.length;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, [, y, z] = bladeAt(t), w = 0.036 * (1 - 0.22 * t), tip = clamp((t - 0.87) / 0.13), cut = 1 - tip * tip, fl = 1 - 0.5 * t;          // toward the tip the edge runs up to the back
      for (const [th, q, paint] of S) { const zz = -0.5 + (q + 0.5) * Math.max(0.02, cut); pos.push(side * th * fl * Math.max(0.15, Math.sqrt(cut)), y, z + zz * w); uv.push(q + 0.5, t); c.set(t > 0.80 && (q < 0.07 && q > -0.4) ? '#d5dce6' : t < 0.04 ? '#aab4c4' : paint); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < steps; j++) for (let i = 0; i < m - 1; i++) { const a = base + j * m + i, b = a + m; if (side > 0) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  for (let j = 0; j < steps; j++) { const a = j * m, b = a + m, o = (steps + 1) * m; ix.push(a, a + o, b, b, a + o, b + o); }                        // the flat back
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** walnut grip with slanting grooves, brass ferrule, brass head with its beak toward the edge */
export function hilt(seg = 16): G {
  const grip: Ring[] = [], N = seg > 8 ? 26 : 4;
  for (let i = 0; i <= N; i++) { const u = i / N, w = 1 + 0.10 * Math.sin(u * Math.PI) - (seg > 8 ? 0.07 * (Math.sin(u * Math.PI * 14) > 0.55 ? 1 : 0) : 0); grip.push({ y: -0.062 + 0.118 * u, rx: 0.0135 * w, rz: 0.0175 * w, z: 0.002 * Math.sin(u * Math.PI) }); }
  const ferrule: Ring[] = [{ y: 0.054, rx: 0.0145, rz: 0.0195 }, { y: 0.056, rx: 0.0162, rz: 0.0215 }, { y: 0.066, rx: 0.0162, rz: 0.0215 }, { y: 0.072, rx: 0.0125, rz: 0.0185 }];
  const head: Ring[] = [{ y: -0.060, rx: 0.0150, rz: 0.0190 }, { y: -0.064, rx: 0.0162, rz: 0.0210 }, { y: -0.080, rx: 0.0155, rz: 0.0230, z: 0.002 }, { y: -0.095, rx: 0.0145, rz: 0.0245, z: 0.006 }, { y: -0.108, rx: 0.0125, rz: 0.0225, z: 0.012 }, { y: -0.117, rx: 0.0085, rz: 0.0150, z: 0.019 }, { y: -0.120, rx: 0.0030, rz: 0.0060, z: 0.023 }];
  const parts: [G, string][] = [[sweep(grip, seg), '#6b3f24'], [sweep(ferrule, seg), '#d9a441'], [sweep(head, seg), '#d9a441']];
  if (seg > 8) parts.push([at(rbox(0.034, 0.030, 0.004, 0.0015, 1), 0, -0.099, 0.020, 0.5), '#8a5f1f']);                                            // the slot in the head
  return merge(parts);
}
/** one light sabre for instancing (about 190 triangles) */
export const sabreLow = (): G => merge([blade(5), hilt(6)].map(g => { g.deleteAttribute('aOut'); return g; }));
/** 50 mm company mortar, 0.75 m high when it stands: a tube on a round plate with two legs. Tube leans toward +z */
export function mortar(seg = 14): G {
  const green = '#5d6a45', dark = '#3b4433', steel = '#8d8f8c', lean = 0.62;
  const tubeG = merge([[lathe([[0.012, -0.03], [0.030, -0.025], [0.034, 0.0], [0.034, 0.05], [0.0305, 0.055], [0.0305, 0.60], [0.035, 0.605], [0.035, 0.64], [0.0265, 0.64], [0.0255, 0.52]], seg), green], [at(cyl(0.040, 0.040, 0.035, seg), 0, 0.37, 0), dark], [at(cyl(0.0255, 0.0255, 0.002, seg), 0, 0.55, 0), '#120c10']]);
  const plate = merge([[lathe([[0, 0.0], [0.135, 0.0], [0.142, 0.012], [0.120, 0.026], [0.05, 0.036], [0, 0.04]], seg + 6), dark], ...[0, 1, 2, 3].map(i => [at(rbox(0.02, 0.02, 0.10, 0.004, 1), Math.sin(i * Math.PI / 2) * 0.075, 0.034, Math.cos(i * Math.PI / 2) * 0.075, 0, i * Math.PI / 2), green] as [G, string])]);
  const top: [number, number, number] = [0, 0.06 + Math.cos(lean) * 0.39, Math.sin(lean) * 0.39];
  const legs = [-1, 1].flatMap(s => [[tube([top, [s * 0.10, 0.18, top[2] + 0.13], [s * 0.19, 0.01, top[2] + 0.24]], 0.0095, 6), green], [at(cyl(0.022, 0.016, 0.012, 8), s * 0.19, 0, top[2] + 0.24), dark]] as [G, string][]);
  return merge([plate, at(tubeG, 0, 0.055, 0, lean), ...legs.map(l => merge([l])), merge([[at(cyl(0.012, 0.012, 0.11, 8), -0.055, top[1] - 0.02, top[2] + 0.02, 0, 0, -Math.PI / 2), steel], [at(cyl(0.024, 0.024, 0.010, 10), 0.055, top[1] - 0.02, top[2] + 0.02, 0, 0, -Math.PI / 2), dark]])]);
}
