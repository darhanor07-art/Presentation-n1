// The white scarf that sweeps over the lens (s02): a soft wide cloth, three slow folds, fine weave, pale violet in the hollows, one red stripe at the hem.
// whitecloth: 0.5 x 0.56 m in the x-y plane round the origin, faces +z; its left edge curls toward +z (soft when it is near the lens). state t (flutter), k 0..1 = how much it still waves.
import * as THREE from 'three';
import type { ItemBuilder } from '../types';
import { canvasTex } from '../lib/tex';
import { hash } from '../lib/geo';

const W = 0.5, H = 0.56, NX = 90, NY = 100;

const whitecloth: ItemBuilder = () => {
  const geo = new THREE.PlaneGeometry(W, H, NX, NY), P = geo.attributes.position as THREE.BufferAttribute, base = Float32Array.from(P.array);
  const col = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3); geo.setAttribute('color', col);
  const weave = canvasTex('cloth:weave', 256, 256, g => {
    g.fillStyle = '#f2f0ee'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(150,130,150,${0.08 + 0.1 * hash(i, 3)})`; g.fillRect(i, 0, 1.6, 256); g.fillStyle = `rgba(150,130,150,${0.07 + 0.1 * hash(i, 9)})`; g.fillRect(0, i, 256, 1.6); }
    for (let i = 0; i < 700; i++) { g.fillStyle = hash(i, 1) < 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(140,120,140,0.3)'; g.fillRect(hash(i, 4) * 256, hash(i, 5) * 256, 1.5 + 5 * hash(i, 6), 1.5); }
  }, { repeat: [5, 5.6] });
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: weave, vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  m.frustumCulled = false;
  const root = new THREE.Group(); root.add(m);
  const lit = new THREE.Color('#F2E9DD'), shade = new THREE.Color('#BDB2D2'), red = new THREE.Color('#A8443C'), c = new THREE.Color();
  return { root, set: s => {
    const t = s.t ?? 0, k = s.k ?? 1;
    // depth of the cloth at (u, v): slanting folds that travel, small ripples, the free edge curling to the lens
    const z = (x: number, y: number) => 0.022 * Math.sin((x * 0.9 + y * 0.45) / W * 13 - t * 7) + 0.010 * Math.sin((x * 0.4 - y) / H * 17 - t * 9 + 1.3) * k + 0.003 * Math.sin((x + y * 1.7) * 90 - t * 14) * k + 0.09 * Math.max(0, -x / W * 2 - 0.55) ** 2;
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], wav = 0.012 * Math.sin(y * 19 - t * 8) * k * Math.max(0, -x / W * 2);
      P.setXYZ(i, x + wav, y, z(x, y));
      const e = 0.004, dx = (z(x + e, y) - z(x - e, y)) / (2 * e), dy = (z(x, y + e) - z(x, y - e)) / (2 * e), n = Math.hypot(dx, dy, 1);
      const d = Math.max(0, Math.min(1, 0.6 + (-dx * 0.55 + -dy * 0.35) / n * 1.7));
      c.copy(shade).lerp(lit, d * d * (3 - 2 * d));
      const v = y / H + 0.5;
      if (x / W < -0.43 && x / W > -0.47 || v > 0.33 && v < 0.355) c.multiply(red).multiplyScalar(1.25);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    P.needsUpdate = col.needsUpdate = true;
  } };
};
// muzzlestar: the gun's flash, seen head on (faces +z, origin at the muzzle). state p: 1 a small white point, 2 a star of tongues (1.15 m), 3 the biggest (1.5 m),
// 4 the core gone hollow, 5 what hangs in the standing time: a torn, uneven ring of pale gun smoke (about 0.9 x 0.7 m). state op = its opacity
const muzzlestar: ItemBuilder = () => {
  const root = new THREE.Group();
  const mat = (depth: boolean) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false, transparent: true, depthWrite: depth });
  const fire = new THREE.Mesh(new THREE.BufferGeometry(), mat(true)), smoke = new THREE.Mesh(new THREE.BufferGeometry(), mat(false));
  fire.frustumCulled = smoke.frustumCulled = false; root.add(smoke, fire);
  const build = (m: THREE.Mesh, pos: number[], col: number[]) => {
    m.geometry.dispose(); const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); m.geometry = g; m.visible = pos.length > 0;
  };
  const rgb = (c: string, k: number, a = 1) => { const x = new THREE.Color(c).multiplyScalar(k); return [x.r, x.g, x.b, a]; };
  const white = rgb('#FFF8DC', 3.2), gold = rgb('#FFC640', 2.2), orange = rgb('#F26A14', 1.3);
  return { root, set: s => {
    const p = Math.round(s.p ?? 5), op = s.op ?? 1, P: number[] = [], C: number[] = [];
    const tri = (a: number[], b: number[], c: number[], ca: number[], cb: number[], cc: number[], Po = P, Co = C) => { Po.push(...a, ...b, ...c); Co.push(...ca, ...cb, ...cc); };
    const at = (a: number, r: number, z = 0) => [Math.cos(a) * r, Math.sin(a) * r, z];
    // one pointed tongue from radius r0 to r1: white at the root, gold, orange at the tip
    const tongue = (a: number, r0: number, r1: number, w: number, z: number) => {
      const mid = r0 + (r1 - r0) * 0.42, da = (q: number, r: number) => a + q / Math.max(0.05, r);
      tri(at(da(w, r0), r0, z), at(da(-w, r0), r0, z), at(da(w * 0.55, mid), mid, z), white, white, gold);
      tri(at(da(-w, r0), r0, z), at(da(-w * 0.55, mid), mid, z), at(da(w * 0.55, mid), mid, z), white, gold, gold);
      tri(at(da(w * 0.55, mid), mid, z), at(da(-w * 0.55, mid), mid, z), at(a + 0.05 * (hash(a * 7, 3) - 0.5), r1, z), gold, gold, orange);
    };
    const disc = (r: number, z: number, c0: number[], c1: number[]) => { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, b = (i + 1) / 28 * 6.283; tri([0, 0, z], at(a, r * (0.86 + 0.28 * hash(i, 41)), z), at(b, r * (0.86 + 0.28 * hash((i + 1) % 28, 41)), z), c0, c1, c1); } };
    if (p === 1) { disc(0.125, 0.01, white, gold); for (let i = 0; i < 6; i++) tongue(i * 1.05 + 0.3, 0.08, 0.17, 0.025, 0); }
    if (p === 2 || p === 3 || p === 4) {
      const L = [0.56, 0.3, 0.5, 0.36, 0.6, 0.42, 0.55, 0.33, 0.46], g = p === 2 ? 1 : p === 3 ? 1.34 : 1.2;
      for (let i = 0; i < 9; i++) {
        // (the title stands just above the muzzle: the upward tongues are short)
        const a = i / 9 * 6.283 + 0.35 * (hash(i, 17) - 0.5) + 0.2, r1 = Math.min(L[i] * g, Math.sin(a) > 0.3 ? 0.24 / Math.sin(a) : 9), r0 = p === 4 ? Math.min(0.24, r1 * 0.6) : 0.1;
        tongue(a, r0, r1, p === 4 ? 0.035 : 0.07, 0.002 * i);
      }
      if (p !== 4) { disc(p === 2 ? 0.2 : 0.23, 0.03, white, gold); }
    }
    build(fire, P, C);
    const Q: number[] = [], D: number[] = [];
    if (p === 5) {
      // gun smoke, not a drawn circle: an oval turned a little, heavy at the lower left, thin at the top, torn open twice
      const N = 80, T = 0.34, place = (a: number, r: number, z: number) => { const x = Math.cos(a) * r * 1.14, y = Math.sin(a) * r * 0.84; return [x * Math.cos(T) - y * Math.sin(T), x * Math.sin(T) + y * Math.cos(T) - 0.11, z]; };
      const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      const torn = (a: number) => Math.min(1, Math.max(0, (apart(a, 0.25) - 0.16) / 0.3)) * Math.min(1, Math.max(0, (apart(a, 2.2) - 0.1) / 0.25));
      for (let layer = 0; layer < 4; layer++) for (let i = 0; i < N; i++) {
        const node = (j: number) => {
          const k = j % N, a = k / N * 6.283, n = (q: number, seed: number) => { const x = k / N * q, i0 = Math.floor(x), u = x - i0; return hash(i0 % q, seed) * (1 - u) + hash((i0 + 1) % q, seed) * u; };
          const heavy = Math.max(0, Math.cos(a - 3.9)) ** 2, thin = Math.max(0, Math.sin(a - T)) ** 3;
          const r = 0.34 + 0.13 * (n(11, 5 + layer) - 0.5) + 0.025 * (layer - 1.5) + 0.03 * heavy;
          const w = (0.012 + 0.06 * n(17, 9 + layer) ** 2) * (1 + 1.7 * heavy) * (1 - 0.6 * thin), al = op * torn(a) * Math.max(0, n(9, 21 + layer) * 1.5 - 0.3 + 0.4 * heavy) * 0.48 * (1 - 0.35 * thin);
          const c = layer % 2 ? rgb('#F4E2C8', 1.0, al) : rgb('#B9A4A6', 0.8, al);
          return { i: place(a, r - w, -0.008 * layer), m: place(a, r, -0.008 * layer), o: place(a, r + w, -0.008 * layer), c, z: [c[0], c[1], c[2], 0] };
        };
        const u = node(i), v = node(i + 1);
        tri(u.i, u.m, v.m, u.z, u.c, v.c, Q, D); tri(u.i, v.m, v.i, u.z, v.c, v.z, Q, D);
        tri(u.m, u.o, v.o, u.c, u.z, v.z, Q, D); tri(u.m, v.o, v.m, u.c, v.z, v.c, Q, D);
      }
    }
    build(smoke, Q, D);
  } };
};
export const items: Record<string, ItemBuilder> = { whitecloth, muzzlestar };
