// The old tree. Real sizes (m): trunk foot at (-3.2, 0, -0.7), 1.0 across at the roots, 0.62 at breast height, fork at 2.9;
// two level limbs at y 3.1 from the trunk to x +0.9 and x -7.3, coming forward to z -0.12 where the ropes hang (radius 0.088 there);
// upper limbs to y 5.5; crown 11 x 3 x 4.5 of about 7000 leaf sprigs 0.25-0.4. Parts: trunk (gnarled, twisted), 9 roots, hollow with a lip,
// limbs, twigs, bird house, moss (vertex colour), rope-rubbed bark.
import * as THREE from 'three';
import { at, box, cyl, rng, smooth, clamp } from '../lib/geo';
import { mat, wood } from '../lib/tex';
import { windy, windyShadow } from '../lib/wind';
import { Bin, V, barkTex, leafTex, limb, noise3, type LimbOpts } from './yard_kit';
import type { Mood } from './yard_light';
import type { V3 } from '../types';

export const TRUNK: V3 = [-3.2, 0, -0.7];
const moss = new THREE.Color('#7ea83a'), pale = new THREE.Color(1.12, 1.08, 1.02), shadeC = new THREE.Color(0.6, 0.5, 0.56), hollowC = new THREE.Color(0.05, 0.03, 0.05);
const HOLE = V(-3.14, 1.28, -0.33);
const barkTint: NonNullable<LimbOpts['tint']> = (p, n) => {
  const c = new THREE.Color(1, 1, 1);
  c.lerp(pale, clamp(noise3(p.x * 2.2, p.y * 1.3, p.z * 2.2) * 2 - 0.8));
  c.lerp(shadeC, clamp(0.9 - noise3(p.x * 3.4 + 9, p.y * 1.7, p.z * 3.4) * 2));
  const up = smooth((n.y - 0.35) / 0.5), foot = smooth((0.75 - p.y) / 0.65), back = smooth((-n.x - 0.2) / 0.6) * smooth((2.3 - p.y) / 1.5);
  const k = clamp((up * 0.9 + foot * 0.8 + back * 0.55) * (noise3(p.x * 7, p.y * 7, p.z * 7) * 2.6 - 0.75));
  c.lerp(moss, k);
  const h = Math.hypot((p.x - HOLE.x) / 0.13, (p.y - HOLE.y) / 0.25);
  if (p.z > -0.75) c.lerp(hollowC, smooth((1.15 - h) / 0.35));
  return c;
};

export function makeTree(root: THREE.Group) {
  const bark = barkTex();
  const bm = mat('yardBark', { map: bark.map, bump: bark.bump, bumpScale: 3.2, vc: true, rough: 0.92, emissive: '#1a0e18', emi: 0.35 });
  const add = (g: THREE.BufferGeometry, cast = true) => parts.push({ g, cast });
  const parts: { g: THREE.BufferGeometry; cast: boolean }[] = [];
  const o = (x: Partial<LimbOpts> = {}): LimbOpts => ({ tint: barkTint, ...x });

  // trunk
  add(limb([[-3.2, -0.15, -0.7], [-3.17, 0.45, -0.68], [-3.27, 1.15, -0.72], [-3.14, 1.95, -0.66], [-3.2, 2.7, -0.72], [-3.2, 3.15, -0.76]],
    [[0, 0.6], [0.14, 0.4], [0.3, 0.33], [0.62, 0.3], [0.85, 0.34], [1, 0.3]],
    o({ seg: 44, steps: 60, gnarl: 0.15, twist: 0.9, dent: p => (p.z > -0.7 ? 0.16 * smooth(1.5 - Math.hypot((p.x - HOLE.x) / 0.13, (p.y - HOLE.y) / 0.26)) : 0) })));
  // the lip of the hollow
  const lip: V3[] = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2 + 0.3; lip.push([HOLE.x + Math.cos(a) * 0.135, HOLE.y + Math.sin(a) * 0.255, -0.385 - 0.035 * Math.cos(a) ** 2 + 0.012 * Math.sin(a * 3)]); }
  add(limb(lip, [[0, 0.035], [0.4, 0.052], [1, 0.035]], o({ seg: 8, gnarl: 0.3, cap: false })));
  // roots
  const R = rng(12);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + R() * 0.4, L = 0.75 + R() * 0.55, x = Math.cos(a), z = Math.sin(a), b = (R() - 0.5) * 0.35;
    add(limb([[TRUNK[0] + x * 0.2, 0.55 - R() * 0.15, TRUNK[2] + z * 0.2], [TRUNK[0] + x * 0.45, 0.17, TRUNK[2] + z * 0.45], [TRUNK[0] + (x - z * b) * 0.72, 0.045, TRUNK[2] + (z + x * b) * 0.72], [TRUNK[0] + x * L - z * b, -0.06, TRUNK[2] + z * L + x * b]],
      [[0, 0.17], [0.4, 0.11], [1, 0.02]], o({ seg: 9, gnarl: 0.22 })));
  }
  // the two swing limbs, mirror twins about the trunk
  for (const s of [1, -1]) {
    const X = (d: number) => TRUNK[0] + s * d;
    add(limb([[X(0.05), 2.45, -0.74], [X(0.45), 2.93, -0.68], [X(1.0), 3.14, -0.5], [X(1.9), 3.165, -0.27], [X(2.7), 3.135, -0.13], [X(3.2), 3.13, -0.12], [X(3.65), 3.15, -0.12], [X(4.15), 3.24, -0.14]],
      [[0, 0.24], [0.16, 0.175], [0.4, 0.122], [0.62, 0.095], [0.72, 0.088], [0.85, 0.08], [1, 0.045]], o({ seg: 14, gnarl: 0.08, twist: 0.7 })));
    // knuckles and side shoots
    add(limb([[X(1.6), 3.18, -0.34], [X(1.95), 3.55, -0.75], [X(2.5), 3.85, -1.3], [X(2.9), 4.35, -1.5]], [[0, 0.085], [1, 0.022]], o({ seg: 8 })));
    add(limb([[X(3.75), 3.17, -0.13], [X(4.1), 3.5, -0.4], [X(4.6), 3.68, -0.55], [X(5.1), 4.0, -0.5]], [[0, 0.055], [1, 0.015]], o({ seg: 7 })));
    add(limb([[X(0.8), 3.08, -0.56], [X(1.15), 3.55, -0.2], [X(1.3), 4.15, 0.0], [X(1.7), 4.7, 0.1]], [[0, 0.075], [1, 0.018]], o({ seg: 8 })));
  }
  // upper limbs into the crown
  const UP: V3[][] = [
    [[-3.2, 2.9, -0.76], [-3.05, 3.75, -0.85], [-2.5, 4.5, -0.75], [-2.35, 5.35, -0.95]],
    [[-3.25, 2.95, -0.78], [-3.75, 3.7, -1.05], [-4.35, 4.45, -1.2], [-4.45, 5.3, -1.4]],
    [[-3.2, 2.8, -0.85], [-3.35, 3.6, -1.6], [-2.9, 4.2, -2.3], [-2.6, 4.9, -2.6]],
    [[-3.2, 3.0, -0.72], [-3.3, 4.2, -0.45], [-3.6, 4.9, -0.2], [-3.4, 5.7, -0.3]],
  ];
  UP.forEach((p, i) => add(limb(p, [[0, 0.2 - i * 0.012], [0.45, 0.11], [1, 0.025]], o({ seg: 11, gnarl: 0.14 }))));

  // ------------------------------------------------ crown: clumps of sprigs
  const r = rng(404);
  const clumps: { c: THREE.Vector3; r: number; n: number }[] = [];
  const clump = (x: number, y: number, z: number, rad: number, n: number) => clumps.push({ c: V(x, y, z), r: rad, n });
  // lowest height allowed at a place: nothing may hang into the swings' arcs or in front of the rope tops
  const floorAt = (x: number, z: number) => {
    let f = z < -0.6 ? 3.1 : 3.34;
    for (const px of [0, -6.4]) if (z > -0.8 && Math.abs(x - px) < 0.5) f = 3.66;
    if (x > 0.5) f = Math.max(f, 3.35);
    return f;
  };
  const fill = (n: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
    let made = 0;
    for (let i = 0; i < n * 8 && made < n; i++) {
      const x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1, q = x * x + y * y + z * z;
      if (q > 1 || q < 0.1) continue;
      const X = cx + x * rx, Y = cy + y * ry, Z = cz + z * rz, rad = 0.3 + r() * 0.24;
      if (Y - rad * 0.5 < floorAt(X, Z)) continue;
      if (clumps.some(k => Math.hypot(k.c.x - X, k.c.y - Y, k.c.z - Z) < (k.r + rad) * 0.55)) continue;
      clump(X, Y, Z, rad, Math.round(30 * (rad / 0.4) ** 1.6)); made++;
    }
  };
  fill(70, -3.2, 4.65, -0.9, 3.2, 1.65, 2.0);
  fill(30, -3.2, 5.4, -1.3, 2.6, 1.0, 1.8);
  fill(30, -0.6, 4.25, -0.7, 2.2, 1.05, 1.4);
  fill(34, -6.2, 4.3, -0.8, 2.6, 1.15, 1.5);
  fill(34, -3.0, 4.2, -2.6, 5.0, 1.2, 1.1);
  // heaps sitting along the limbs, before and behind, so that the wood runs into the leaves
  for (const s of [1, -1]) for (const [d, y, z, rad] of [[0.95, 3.62, -0.95, 0.34], [1.5, 3.45, 0.02, 0.26], [1.85, 3.5, -0.75, 0.36], [2.55, 3.55, -0.5, 0.33], [2.3, 3.33, -0.7, 0.3], [3.7, 3.5, -0.55, 0.3], [4.05, 3.38, 0.02, 0.2], [3.0, 3.75, 0.08, 0.3], [1.2, 3.9, -0.1, 0.34]])
    clump(TRUNK[0] + s * d, y + (s > 0 ? 0.03 : -0.02), z, rad, Math.round(26 * (rad / 0.32) ** 1.4));
  // a low ragged fringe
  for (const [x, y, z] of [[-4.55, 3.42, -0.45], [-1.9, 3.45, -0.55], [-4.0, 3.55, 0.05], [-2.35, 3.6, 0.1], [-3.1, 3.75, 0.25], [-8.2, 3.3, -0.35], [-8.55, 3.75, -0.2],
    [-5.0, 3.55, -1.0], [-1.35, 3.6, -1.0], [0.9, 3.55, -0.5], [1.3, 3.95, -0.7], [-0.9, 3.8, 0.0], [-5.5, 3.85, 0.0], [-7.4, 3.75, -0.1], [0.05, 4.0, -0.35], [-6.4, 4.05, -0.3]]) clump(x, y, z, 0.3, 24);

  // outliers that break the round of the crown
  for (const [x, y, z, rad] of [[-3.7, 6.35, -1.1, 0.42], [-2.1, 6.2, -1.2, 0.32], [-5.4, 5.85, -0.9, 0.36], [-0.7, 5.55, -0.9, 0.34], [1.45, 4.75, -0.9, 0.34], [2.05, 4.2, -0.8, 0.24], [-8.75, 4.55, -0.7, 0.36], [-9.1, 3.85, -0.6, 0.26], [-7.6, 5.4, -1.0, 0.3], [0.5, 5.3, -0.7, 0.24]])
    clump(x, y, z, rad, Math.round(24 * (rad / 0.32) ** 1.4));

  // twigs from the nearest limb to some clumps
  const spine: THREE.Vector3[] = [];
  for (const s of [1, -1]) for (let d = 0.6; d < 4; d += 0.3) spine.push(V(TRUNK[0] + s * d, 3.16, d < 2 ? -0.4 : -0.13));
  for (const p of UP) { const cv = new THREE.CatmullRomCurve3(p.map(q => V(...q))); for (let u = 0.2; u <= 1; u += 0.2) spine.push(cv.getPointAt(u)); }
  clumps.forEach((k, i) => {
    if (i % 3) return;
    let best = spine[0]; for (const s of spine) if (s.distanceToSquared(k.c) < best.distanceToSquared(k.c)) best = s;
    if (best.distanceTo(k.c) > 2.2 || best.distanceTo(k.c) < 0.6) return;
    const mid = best.clone().lerp(k.c, 0.5); mid.y -= 0.05; mid.x += (r() - 0.5) * 0.5 + (k.c.x - best.x) * 0.25; mid.z += (r() - 0.5) * 0.3;
    add(limb([best.toArray() as V3, mid.toArray() as V3, k.c.toArray() as V3], [[0, 0.032], [1, 0.007]], o({ seg: 5, steps: 6, gnarl: 0.1, cap: false })), false);
  });
  // hanging withies with their own little leaves
  const sprigs: THREE.Vector3[] = [];
  for (const [x, y, z] of [[-4.75, 3.12, -0.45], [-1.7, 3.14, -0.5], [-8.05, 3.1, -0.3], [1.05, 3.15, -0.3], [-3.75, 3.2, 0.1], [-2.6, 3.25, 0.15]]) {
    const top = V(x, y + 0.45, z - 0.1), end = V(x + (r() - 0.5) * 0.25, y - 0.18, z);
    add(limb([top.toArray() as V3, top.clone().lerp(end, 0.55).add(V(0.09, 0.04, 0)).toArray() as V3, end.toArray() as V3], [[0, 0.012], [1, 0.004]], o({ seg: 4, steps: 6, gnarl: 0, cap: false })), false);
    for (let i = 0; i < 9; i++) sprigs.push(top.clone().lerp(end, 0.15 + i * 0.1).add(V((r() - 0.5) * 0.13, (r() - 0.5) * 0.08, (r() - 0.5) * 0.13)));
  }

  for (const cast of [true, false]) {
    const bin = new Bin();
    for (const p of parts) if (p.cast === cast) bin.add(bm, p.g, null, cast, true);
    bin.flush(root);
  }

  // bird house on the trunk, facing the lens
  {
    const bin = new Bin(), red = wood('yardBirdW', '#c8783c', { rot: Math.PI / 2, vc: true }), roof = wood('yardBirdR', '#8a3c30', { vc: true });
    const T = (g: THREE.BufferGeometry) => at(g, -2.93, 2.02, -0.33, 0, 0.3, -0.04);
    bin.add(red, T(box(0.24, 0.28, 0.18, 0, 0, 0)));
    const gable = new THREE.Shape(); gable.moveTo(-0.12, 0); gable.lineTo(0.12, 0); gable.lineTo(0, 0.1); gable.closePath();
    bin.add(red, T(new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }).translate(0, 0.14, -0.09)));
    for (const s of [1, -1]) bin.add(roof, T(at(box(0.19, 0.025, 0.25), -s * 0.072, 0.2, 0.01, 0, 0, s * 0.69)));
    bin.add(mat('yardHole', { color: '#180c14', vc: true }), T(at(new THREE.CircleGeometry(0.045, 20), 0, 0.04, 0.092)));
    bin.add(roof, T(at(new THREE.TorusGeometry(0.048, 0.009, 8, 20), 0, 0.04, 0.092)));
    bin.add(roof, T(at(cyl(0.01, 0.01, 0.08, 8), 0, -0.04, 0.08, Math.PI / 2)));
    bin.add(roof, T(box(0.28, 0.025, 0.21, 0, -0.152, 0)));
    bin.flush(root);
  }

  // ------------------------------------------------ leaves
  const map = leafTex();
  const lm = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.72, emissive: new THREE.Color(0.1, 0.1, 0.02), emissiveMap: map }); lm.name = 'yardLeaf';
  const w = { k: 0.06, h0: -0.7, h1: 0.5, flutter: 0.014 };
  windy(lm, w);
  const patch = lm.onBeforeCompile.bind(lm);
  lm.onBeforeCompile = (sh, rd) => {
    patch(sh, rd);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\n totalEmissiveRadiance *= vColor.rgb * vColor.rgb;\n#endif');
  };
  lm.customProgramCacheKey = () => 'yardLeaf';
  const card = new THREE.PlaneGeometry(1, 1, 2, 1);
  { const p = card.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.01) p.setZ(i, 0.13); card.computeVertexNormals(); }
  const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Z = V(0, 0, 1), mid = V(-3.2, 3.6, -1.2);
  const leaf = (p: THREE.Vector3, out: THREE.Vector3, size: number) => {
    const n = out.clone().multiplyScalar(0.7).add(V((r() - 0.5) * 1.1, 0.55 + (r() - 0.5) * 0.8, 0.45 + (r() - 0.5) * 0.8)).normalize();
    q.setFromUnitVectors(Z, n); q2.setFromAxisAngle(Z, Math.PI + (r() - 0.5) * 2.4); q.multiply(q2);
    // sun side (upper, right and behind) lighter and yellower, deep inside cooler and darker
    const sun = clamp(0.5 + out.x * 0.35 + out.y * 0.45 + (p.x + 3.2) * 0.04 + (noise3(p.x * 1.7, p.y * 1.7, p.z * 1.7) - 0.5) * 1.3);
    const c = new THREE.Color(0.6, 0.78, 0.9).lerp(new THREE.Color(1.38, 1.3, 0.72), sun);
    c.multiplyScalar(0.82 + r() * 0.34);
    list.push({ m: new THREE.Matrix4().compose(p, q, V(size, size, size)), c });
  };
  for (const k of clumps) {
    for (let i = 0; i < k.n; i++) {
      const d = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (d.lengthSq() > 1) d.multiplyScalar(0.6);
      const p = k.c.clone().add(V(d.x * k.r * 1.25, d.y * k.r * 0.75, d.z * k.r));
      const out = d.clone().normalize().multiplyScalar(0.7).add(p.clone().sub(mid).normalize().multiplyScalar(0.5));
      leaf(p, out, 0.24 + r() * 0.15);
    }
  }
  for (const p of sprigs) leaf(p, V(0.2, 0.1, 0.8), 0.17 + r() * 0.07);
  const im = new THREE.InstancedMesh(card, lm, list.length);
  list.forEach((l, i) => { im.setMatrixAt(i, l.m); im.setColorAt(i, l.c); });
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.name = 'yardLeaves';
  im.customDepthMaterial = windyShadow({ ...w, map, alphaTest: 0.45 });
  root.add(im);

  return {
    leaves: list.length,
    update(md: Mood) {
      lm.emissive.copy(md.leaf).multiplyScalar(md.leafK);
      lm.color.setScalar(1 - 0.2 * smooth((md.sunDir.y - 0.45) / 0.35));      // a high sun would bleach the crown
      bm.emissive.copy(md.hemiT).multiplyScalar(0.035);
    },
  };
}
