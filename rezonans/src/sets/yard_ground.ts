// The lawn: a painted ground with large soft mottling, real blades in tufts (denser round the swings and the tree), clover, daisies, fallen
// leaves, pebbles, and a few tall grass heads and wildflowers close to the lens at the corners.
import * as THREE from 'three';
import { at, clamp, rng, smooth } from '../lib/geo';
import { mat } from '../lib/tex';
import { windy } from '../lib/wind';
import { Bin, V, lawnTex, noise3 } from './yard_kit';
import { TRUNK } from './yard_tree';

/** 0 on the worn earth, 1 on the lawn */
const lawnAt = (x: number, z: number) => Math.min(...[0, -6.4].map(px => clamp((Math.hypot((x - px) / 1.15, (z + 0.02) / 0.5) - 0.55) / 0.55)));

export function makeGround(root: THREE.Group) {
  // ---------------- the ground
  const g = new THREE.PlaneGeometry(110, 90, 100, 76).rotateX(-Math.PI / 2).translate(-2, 0, -20);
  const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
  const c = new THREE.Color(), warm = new THREE.Color(1.3, 1.16, 0.7), cool = new THREE.Color(0.66, 0.84, 0.92);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    uv.setXY(i, x / 2.4, -z / 2.4);
    const n = noise3(x * 0.55, 0.3, z * 0.55) * 0.65 + noise3(x * 1.7, 2.3, z * 1.7) * 0.35;
    c.copy(cool).lerp(warm, smooth((n - 0.32) / 0.36));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const gm = mat('yardLawn', { map: lawnTex(), vc: true, rough: 0.95 });
  const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; ground.renderOrder = 6; ground.matrixAutoUpdate = false; root.add(ground);

  // ---------------- blades
  const r = rng(61);
  const tuft = (n: number, h: number, w: number, spread: number, seed: number) => {
    const q = rng(seed), pos: number[] = [], nrm: number[] = [], cl: number[] = [];
    for (let b = 0; b < n; b++) {
      const a = q() * 6.28, lean = (0.25 + q() * 0.6) * h, H = h * (0.55 + 0.45 * q()), rr = q() * spread, dx = Math.cos(a), dz = Math.sin(a), ox = dx * rr, oz = dz * rr, sx = -dz * w, sz = dx * w;
      const P = (s: number, u: number) => [ox + dx * lean * u * u + sx * s, H * u * (1 - 0.18 * u * u), oz + dz * lean * u * u + sz * s];
      const v = [P(-1, 0), P(1, 0), P(0.7, 0.6), P(-0.7, 0.6), P(0, 1)];
      for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const t of [v[i], v[j], v[k]]) {
        pos.push(...t); nrm.push(dx * 0.2, 0.96, dz * 0.2); const s = 0.6 + 0.75 * t[1] / H; cl.push(s, s, s * 0.9);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    return g;
  };
  const flat = <T extends THREE.MeshStandardMaterial>(m: T) => {
    const before = m.onBeforeCompile.bind(m);
    m.onBeforeCompile = (sh, rd) => { before(sh, rd); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
    const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + 'flat';
    return m;
  };
  const bm = flat(windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), { k: 0.022, h0: 0, h1: 0.11 })); bm.name = 'yardBlade';
  const tones = ['#4f8a34', '#64a03a', '#7cb240', '#3f7a38', '#98bc46'].map(x => new THREE.Color(x));
  const im = new THREE.InstancedMesh(tuft(5, 0.11, 0.0055, 0.05, 3), bm, 3600);
  const M = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = V(0, 1, 0), cc = new THREE.Color();
  let n = 0;
  const put = (x: number, z: number, s: number, sy: number) => {
    if (n >= 3600) return;
    M.compose(V(x, 0, z), qt.setFromAxisAngle(up, r() * 6.28), V(s, s * sy, s)); im.setMatrixAt(n, M);
    const k = noise3(x * 0.55, 0.3, z * 0.55);
    cc.copy(tones[(r() * 5) | 0]).multiplyScalar(0.82 + 0.4 * k); im.setColorAt(n, cc); n++;
  };
  // round the trunk and along the roots, then the field: thick near the swings, thinning away
  for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = 0.45 + r() * r() * 0.9; put(TRUNK[0] + Math.cos(a) * d * 1.2, TRUNK[2] + Math.sin(a) * d, 0.9 + r() * 0.6, 1.2); }
  for (let i = 0; i < 16000 && n < 3600; i++) {
    const x = -11.5 + r() * 17.5, z = -4.8 + r() * r() * 5 + r() * 5.2;
    const k = lawnAt(x, z);
    if (r() > k) continue;
    put(x, z, 0.65 + r() * 0.6, (0.45 + 0.75 * noise3(x * 1.3, 5, z * 1.3)) * (0.4 + 0.6 * k));
  }
  im.count = n; im.receiveShadow = true; im.frustumCulled = false; root.add(im);

  // ---------------- clover and daisies
  const small = (geo: THREE.BufferGeometry, count: number, name: string, place: (i: number, o: THREE.Object3D, c: THREE.Color) => void) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }); m.name = name;
    const inst = new THREE.InstancedMesh(geo, m, count), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < count; i++) { c.set('#ffffff'); o.scale.setScalar(1); o.rotation.set(0, 0, 0); place(i, o, c); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, c); }
    inst.receiveShadow = true; inst.frustumCulled = false; root.add(inst);
  };
  const disc = (rad: number, x: number, y: number, z: number, seg: number, colr: string) => {
    const d = new THREE.CircleGeometry(rad, seg).rotateX(-Math.PI / 2).translate(x, y, z).toNonIndexed();
    const k = new THREE.Color(colr), a = new Float32Array(d.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i + 1] = k.g; a[i + 2] = k.b; }
    d.setAttribute('color', new THREE.BufferAttribute(a, 3)); return d;
  };
  const join = (list: THREE.BufferGeometry[]) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) { const all: number[] = []; for (const l of list) all.push(...(l.attributes[name].array as Float32Array)); g.setAttribute(name, new THREE.Float32BufferAttribute(all, 3)); }
    return g;
  };
  const patch = (k: number, spread: number): [number, number] => {
    const cx = -10.5 + ((k * 0.6180339) % 1) * 15.5, cz = -4.2 + ((k * 0.7548776) % 1) * 10.2, a = r() * 6.28, d = Math.sqrt(r()) * spread;
    return [cx + Math.cos(a) * d * 1.4, cz + Math.sin(a) * d];
  };
  small(join([0, 1, 2].map(i => disc(0.017, Math.cos(i * 2.094) * 0.016, 0, Math.sin(i * 2.094) * 0.016, 6, '#5ea040'))), 520, 'yardClover', (i, o, c) => {
    const [x, z] = patch(i % 34, 0.42);
    o.position.set(x, 0.035 + r() * 0.03, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5); o.scale.setScalar(lawnAt(x, z) > 0.5 ? 0.8 + r() * 0.6 : 0); c.setScalar(0.8 + r() * 0.45);
  });
  const petals: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const d = disc(0.01, 0.017, 0, 0, 4, '#fff6e8'); d.scale(1.25, 1, 0.55); d.rotateY(a); petals.push(d); }
  petals.push(disc(0.0095, 0, 0.004, 0, 8, '#ffc22e'));
  small(join(petals), 200, 'yardDaisy', (i, o) => {
    const [x, z] = patch(40 + (i % 26), 0.5);
    o.position.set(x, 0.055 + r() * 0.04, z); o.rotation.set(0.25 + r() * 0.35, (r() - 0.5) * 1.2, (r() - 0.5) * 0.4); o.scale.setScalar(lawnAt(x, z) > 0.6 ? 0.8 + r() * 0.55 : 0);
  });
  small(join([(() => { const d = disc(0.045, 0, 0, 0, 7, '#ffffff'); d.scale(1, 1, 0.55); return d; })()]), 170, 'yardFallen', (i, o, c) => {
    const a = r() * 6.28, d = 0.5 + r() * 2.4, x = i < 90 ? TRUNK[0] + Math.cos(a) * d * 1.3 : -9 + r() * 12, z = i < 90 ? TRUNK[2] + Math.sin(a) * d : -2 + r() * 4;
    o.position.set(x, 0.012 + r() * 0.03, z); o.rotation.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4); o.scale.setScalar(0.5 + r() * 0.6);
    c.set(['#c8a030', '#a8b83c', '#c87830', '#8aa838'][(r() * 4) | 0]);
  });

  // ---------------- pebbles
  const bin = new Bin(), sm = mat('yardStone', { vc: true, rough: 0.9 });
  for (let i = 0; i < 70; i++) {
    const s = 0.012 + r() * r() * 0.04, x = (i % 2 ? 0 : -6.4) + (r() - 0.5) * 2.2, z = (r() - 0.5) * 1.3;
    if (Math.abs(z) < 0.15 && Math.abs(x % 6.4) < 0.3) continue;
    bin.add(sm, at(new THREE.IcosahedronGeometry(s, 0), x, s * 0.25, z, r(), r() * 3, r(), [1.3, 0.6, 1]), ['#a89488', '#8a7a80', '#b8a090'][i % 3], false);
  }
  // ---------------- a path of flat stepping stones from the house across the front of the lawn
  const path = new THREE.CatmullRomCurve3([V(-10.6, 0, -9.4), V(-9.6, 0, -3.4), V(-8.7, 0, 1.0), V(-6.0, 0, 2.7), V(-2.6, 0, 3.3), V(0.9, 0, 3.0), V(3.6, 0, 1.7), V(5.8, 0, -0.4), V(8.6, 0, -1.6)]);
  const steps = Math.round(path.getLength() / 0.6);
  for (let i = 0; i <= steps; i++) {
    const q = path.getPointAt(Math.min(1, Math.max(0, (i + (r() - 0.5) * 0.45) / steps))), t = path.getTangentAt(i / steps);
    const g = new THREE.CylinderGeometry(0.12 + r() * 0.11, 0.15 + r() * 0.11, 0.035, 9);
    const pp = g.attributes.position; for (let k = 0; k < pp.count; k++) { const a = Math.atan2(pp.getZ(k), pp.getX(k)), w = 1 + 0.16 * Math.sin(a * 3 + i) + 0.08 * Math.sin(a * 5 + i * 2); pp.setXYZ(k, pp.getX(k) * w, pp.getY(k), pp.getZ(k) * w * 0.8); }
    g.computeVertexNormals();
    bin.add(sm, at(g, q.x + (r() - 0.5) * 0.08, 0.006, q.z + (r() - 0.5) * 0.28, 0, Math.atan2(-t.z, t.x) + (r() - 0.5) * 0.4, 0), ['#8c8a6c', '#7c7c68', '#98906c'][i % 3], false);
  }
  // a ball left on the grass and a watering can
  const ball = (x: number, z: number) => { bin.add(sm, at(new THREE.SphereGeometry(0.11, 16, 12), x, 0.11, z), '#d84a3c'); bin.add(sm, at(new THREE.TorusGeometry(0.109, 0.014, 6, 28), x, 0.11, z, 1.2, 0.3), '#f4e4c8'); };
  ball(-4.45, 0.75);
  {
    const x = 4.35, z = -1.3, col = '#4c9cb0';
    bin.add(sm, at(new THREE.CylinderGeometry(0.11, 0.125, 0.22, 16), x, 0.11, z), col);
    bin.add(sm, at(new THREE.TorusGeometry(0.1, 0.014, 6, 20, Math.PI), x, 0.22, z), col);
    bin.add(sm, at(new THREE.CylinderGeometry(0.014, 0.028, 0.27, 8), x - 0.2, 0.17, z, 0, 0, 0.95), col);
    bin.add(sm, at(new THREE.CylinderGeometry(0.042, 0.016, 0.05, 12), x - 0.32, 0.255, z, 0, 0, 0.95), '#8cc8d4');
  }
  bin.flush(root);

  // ---------------- soft things near the lens: long grass with seed heads, and flowers, only at the corners
  const tm = flat(windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), { k: 0.09, h0: 0, h1: 0.8 })); tm.name = 'yardTall';
  const spots: [number, number, number][] = [   // x, z, height
    [2.75, 5.0, 1.12], [3.15, 4.5, 0.95], [2.45, 5.7, 0.75], [3.6, 3.6, 0.75], [4.4, 2.2, 0.6], [-4.3, 5.2, 0.8], [-4.9, 4.3, 0.65], [-8.6, 4.6, 0.95], [-9.3, 3.4, 0.8], [-7.9, 6.0, 0.7], [3.0, 1.2, 0.4], [-1.9, 5.9, 0.5], [0.9, 5.2, 0.42], [4.9, -0.5, 0.55], [-9.2, 0.6, 0.6]];
  const big = new THREE.InstancedMesh(tuft(26, 1, 0.006, 0.16, 9), tm, spots.length * 3);
  let k = 0;
  const heads = new Bin(), hm = windy(mat('yardHead', { vc: true, rough: 0.85, emissive: '#2a1808' }), { k: 0.09, h0: 0, h1: 0.8 });
  for (const [x, z, h] of spots) {
    for (let j = 0; j < 3; j++) {
      M.compose(V(x + (r() - 0.5) * 0.4, 0, z + (r() - 0.5) * 0.35), qt.setFromAxisAngle(up, r() * 6.28), V(h * 0.75, h * (0.55 + r() * 0.3), h * 0.75));
      big.setMatrixAt(k, M); big.setColorAt(k, cc.copy(tones[(r() * 5) | 0])); k++;
    }
    for (let j = 0; j < 9; j++) {
      const bx = x + (r() - 0.5) * 0.5, bz = z + (r() - 0.5) * 0.4, H = h * (0.65 + r() * 0.4), tx = bx + (r() - 0.5) * 0.22, tz = bz + (r() - 0.5) * 0.15;
      const stalk = new THREE.CylinderGeometry(0.0022, 0.004, 1, 3, 3, true).translate(0, 0.5, 0);
      stalk.applyMatrix4(new THREE.Matrix4().compose(V(bx, 0, bz), new THREE.Quaternion().setFromUnitVectors(up, V(tx - bx, H, tz - bz).normalize()), V(1, Math.hypot(tx - bx, H, tz - bz), 1)));
      heads.add(hm, stalk, '#8a9a48', false, true);
      if (j % 3 === 0) {
        const colr = ['#f4eadc', '#e890a8', '#9c8ae8', '#ffd048'][(j / 3 + Math.round(Math.abs(x))) % 4 | 0];
        for (let q = 0; q < 6; q++) heads.add(hm, at(new THREE.SphereGeometry(0.02, 5, 3), tx + Math.cos(q * 1.047) * 0.024, H, tz + Math.sin(q * 1.047) * 0.018, 0, 0, 0, [1, 0.45, 1]), colr, false);
        heads.add(hm, at(new THREE.SphereGeometry(0.015, 5, 3), tx, H + 0.006, tz), '#ffb828', false);
      } else for (let q = 0; q < 7; q++) heads.add(hm, at(new THREE.OctahedronGeometry(0.0085, 0), tx + (r() - 0.5) * 0.02, H - q * 0.015, tz + (r() - 0.5) * 0.02, 0, 0, (r() - 0.5) * 0.6, [1, 2, 1]), '#e8c878', false);
    }
  }
  big.receiveShadow = true; big.frustumCulled = false; root.add(big);
  heads.flush(root);
}
