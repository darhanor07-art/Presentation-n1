// A washed-out steppe ravine at dawn (s06), running along x. Stream and stones on the floor (z about 0), a trodden terrace for passing horses at z -2.6,
// the south slope (toward +z, rim z 7.5, 3.8 m) with ledges for the infantry, who face -z into the dawn, the north slope (rim z -9, 4.2 m) with a worn
// saddle round x 0 where the riders come out against the rising sun, and the steppe beyond both rims.
// The sun stands low behind the north bank; by intent the ground does not shadow it, so the south slope and the faces there take the pink of the dawn.
// state: t (s), wind 0..3 (default 1), sun 0..1 (the edge of light grows on the north rim and its grass), ember 0..1 (the small dying fire, default 0.7).
// marks: man0..man13, ramp0 (foot), ramp1 (edge), ramp2 (steppe), pass0, pass1, quiet, fire.
// lights: 'sun', 'ember' (point, warm, from below; set by state.ember). ground(x,z) is the mesh itself; solids: big stones and the wheel.
import * as THREE from 'three';
import type { SetBuilder, Solid, State, V3 } from '../types';
import { at, box, clamp, cyl, hash, lathe, lerp, merge, rbox, rng, smooth, tube } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import { loadTex } from '../engine/assets';
import { fbm, vnoise } from '../lib/land/noise';
import { grassMat, tuftGeo, GRASS } from '../lib/land/grass';
import { CH, skyTurn, sunAt } from '../film/looks';
import skyUrl from '../../assets/sky/dawn.jpg';
import mudUrl from '../../assets/tex/mud.jpg';
import mudBUrl from '../../assets/tex/mud_b.jpg';
import grassUrl from '../../assets/tex/grass_thin.jpg';

// ---------------------------------------------------------------- the shape of the ground
const FIRE: [number, number] = [2.35, 2.45];
/** the bend of the ravine: far along x it turns, so that no lens looks out of its end */
const bend = (x: number) => Math.sign(x) * Math.min(26, 0.028 * Math.max(0, Math.abs(x) - 9) ** 2);
const saddleW = (x: number) => smooth((3.6 - Math.abs(x)) / 1.4);
const quietW = (x: number, z: number) => smooth((x - 1.7) / 0.9) * smooth((7.5 - x) / 0.9) * smooth((z + 1.4) / 0.6) * smooth((3.7 - z) / 0.7);
const streamZ = (x: number) => 0.25 + 0.45 * Math.sin(x * 0.42) + 0.2 * Math.sin(x * 1.13);
/** 14 places: [x, z]. Two uneven rows: the lower leans at the toe, the upper a metre higher */
const MEN: [number, number][] = [
  [-5.6, 3.55], [-4.55, 4.6], [-3.6, 3.45], [-2.7, 4.55], [-1.75, 3.6], [-0.85, 4.65], [0.15, 3.45],
  [1.1, 4.55], [1.65, 3.5], [2.75, 4.5], [3.6, 3.75], [4.45, 4.75], [5.3, 3.8], [5.95, 4.8],
];
function raw(x: number, zz: number) {
  const z = zz - bend(x), w = saddleW(x);
  // erosion: narrow grooves that run down the banks
  const gv = x + 0.7 * fbm(x * 0.5, z * 0.35, 2, 3), groove = Math.pow(1 - Math.abs(vnoise(gv * 1.15, z * 0.12, 7) * 2 - 1), 4);
  const lumps = (fbm(x * 0.9, z * 0.9, 3, 4) - 0.5) * 0.36 + (fbm(x * 3.1, z * 3.1, 2, 5) - 0.5) * 0.08;
  let h = 0.02 + lumps * 0.3;
  if (z > 2.7) {                                     // south bank
    const rim = 7.5 + (vnoise(x * 0.7, 1, 8) - 0.5) * 0.8, u = clamp((z - 2.7) / (rim - 2.7)), bank = smooth((u - 0.86) / 0.1);
    h = 3.8 * (0.8 * u + 0.2 * smooth(u)) * (1 - bank * 0.14) + 3.8 * 0.14 * bank * smooth((u - 0.9) / 0.1);
    if (z < rim) h += lumps - groove * 0.3 * Math.sin(Math.PI * clamp(u));
    else h = 3.8 + (fbm(x * 0.09, z * 0.09, 3, 2) - 0.45) * 1.6 * smooth((z - rim) / 8) + lumps * 0.25;
  } else if (z < -1.5) {                             // terrace, then the north bank
    const ter = 0.35 + lumps * 0.08;
    h = lerp(h, ter, smooth((-1.5 - z) / 0.6));
    if (z < -4.9) {
      const rim = -9 + (vnoise(x * 0.6, 4, 9) - 0.5) * 0.9 * (1 - w), u = clamp((-4.9 - z) / (-4.9 - rim)), bank = smooth((u - 0.84) / 0.11);
      let n = 0.35 + 3.85 * (0.82 * u + 0.18 * smooth(u)) * (1 - bank * 0.15 * (1 - u) * 5);
      if (z >= rim) n += (lumps - groove * 0.42 * Math.sin(Math.PI * u));
      else n = 4.2 + (fbm(x * 0.08, z * 0.08, 3, 6) - 0.45) * 1.3 * smooth((rim - z) / 8) + lumps * 0.2;
      h = n;
    }
    if (w > 0 && z < -4.4) {                         // the saddle: an even trodden way up, lower than the rim round it
      const u = clamp((-4.4 - z) / 4.6), r = z >= -9 ? 0.35 + 3.15 * (0.85 * u + 0.15 * smooth(u)) : 3.5 + 0.7 * smooth((-9 - z) / 9);
      h = lerp(h, r + lumps * 0.12, w);
    }
  }
  const q = quietW(x, z); h = lerp(h, 0.05 + lumps * 0.04, q);
  const d = Math.abs(z - streamZ(x)); h -= (1 - smooth((d - 0.12) / 0.45)) * 0.11 * (1 - q);
  return h;
}
/** the ledges the men have worn: flat at the height of the slope there, a little hollow behind */
const LEDGE = MEN.map(([x, z]) => ({ x, z, y: raw(x, z) - 0.02 }));
function shaped(x: number, z: number) {
  let h = raw(x, z);
  for (const l of LEDGE) { const d = Math.hypot((x - l.x) / 0.62, (z - l.z - 0.05) / 0.42); if (d < 1.35) h = lerp(h, l.y, 1 - smooth((d - 0.55) / 0.8)); }
  return h;
}
/** grid lines: fine near the middle, coarser outward */
function axis(lo: number, a: number, b: number, hi: number, step: number) {
  const v: number[] = [];
  for (let x = a; x <= b; x += step) v.push(x);
  for (let s = step, x = v[v.length - 1]; x < hi;) { s *= 1.09; x += s; v.push(x); }
  for (let s = step, x = a; x > lo;) { s *= 1.09; x -= s; v.unshift(x); }
  return v;
}

const build: SetBuilder = () => {
  const root = new THREE.Group(), c = CH.dawn;
  const xs = axis(-85, -10, 10, 85, 0.15), zs = axis(-95, -12, 10, 60, 0.15), nx = xs.length, nz = zs.length, HG = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) HG[j * nx + i] = shaped(xs[i], zs[j]);
  const find = (a: number[], v: number) => { let lo = 0, hi = a.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
  const ground = (x: number, z: number) => {
    const i = find(xs, x), j = find(zs, z), a = clamp((x - xs[i]) / (xs[i + 1] - xs[i])), b = clamp((z - zs[j]) / (zs[j + 1] - zs[j])), k = j * nx + i;
    return a + b <= 1 ? HG[k] + (HG[k + 1] - HG[k]) * a + (HG[k + nx] - HG[k]) * b : HG[k + nx + 1] + (HG[k + nx] - HG[k + nx + 1]) * (1 - a) + (HG[k + 1] - HG[k + nx + 1]) * (1 - b);
  };
  const slopeAt = (x: number, z: number) => Math.hypot(ground(x + 0.12, z) - ground(x - 0.12, z), ground(x, z + 0.12) - ground(x, z - 0.12)) / 0.24;

  // ---------------- the ground: vertex paint for what it is, two photo details in world space
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), aG = new Float32Array(nx * nz), aR = new Float32Array(nx * nz), ix: number[] = [], C = new THREE.Color(), T = new THREE.Color();
  const P = (h: string) => new THREE.Color(h);
  const EARTH = P('#9a6e56'), DARK = P('#5e3e40'), PALE = P('#bc9270'), RED = P('#96563e'), TURF = P('#6e7040'), DRY = P('#a89262'), PATH = P('#a88468'), WET = P('#48383e');
  /** how much living turf stands here */
  const turfAt = (x: number, z: number) => {
    const zz = z - bend(x), s = slopeAt(x, z), beyond = zz > 7.7 || zz < -9.2;
    let g = beyond ? 1 : clamp((fbm(x * 0.8, z * 0.8, 3, 11) - 0.42) * 4 + (s < 0.5 ? 0.3 : 0));
    if (zz > -3.75 && zz < -1.45) g *= 0.08;
    g *= 1 - saddleW(x) * (zz < -4.2 && zz > -16 ? 0.96 : 0);
    g *= 1 - quietW(x, zz) * 0.75;
    for (const l of LEDGE) if (Math.hypot(x - l.x, (z - l.z) * 1.4) < 0.75) g *= 0.15;
    if (Math.abs(zz - streamZ(x)) < 0.4) g *= 0.1;
    return g;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = HG[k], zz = z - bend(x);
    pos.set([x, y, z], k * 3);
    const near = Math.abs(x) < 16 && z > -16 && z < 14, s = near ? slopeAt(x, z) : 0.1, g = near ? turfAt(x, z) : 1;
    // earth in layers
    const band = y * 2.3 + fbm(x * 0.35, z * 0.35, 2, 13) * 2.2, f = band - Math.floor(band), which = hash(Math.floor(band), 3);
    C.copy(which < 0.28 ? DARK : which < 0.55 ? RED : which < 0.8 ? EARTH : PALE);
    if (f < 0.12) C.lerp(DARK, 0.6);
    if (s < 0.6) C.lerp(EARTH, smooth((0.6 - s) / 0.3));
    T.copy(TURF).lerp(DRY, clamp(fbm(x * 0.4, z * 0.4, 2, 15) * 2.4 - 0.8));
    if (zz < -8.3 || zz > 7.2) T.multiplyScalar(0.62);                     // the sun grazes the top: keep the turf there dark, so the blades read
    C.lerp(T, g);
    if (zz > -3.75 && zz < -1.45) C.lerp(PATH, 0.75);
    const w = saddleW(x) * (zz < -4.3 && zz > -18 ? 1 : 0); C.lerp(PATH, w * 0.85 * (0.7 + 0.6 * vnoise(x * 3, z * 1.2, 2)));
    // ruts and churned earth on the way up and along the terrace
    const rut = w * (1 - smooth((Math.abs(Math.abs(x + 0.2 * Math.sin(zz * 1.7)) - 0.75) - 0.12) / 0.35)) + (zz > -3.6 && zz < -1.6 ? 0.5 * (1 - smooth(Math.abs(Math.abs(zz + 2.6) - 0.45) / 0.25)) : 0);
    C.lerp(DARK, clamp(rut * (0.35 + 0.9 * vnoise(x * 4, z * 3.3, 23))));
    C.lerp(PATH, quietW(x, zz) * 0.6);
    const d = Math.abs(zz - streamZ(x)); if (d < 0.75) C.lerp(WET, 1 - smooth((d - 0.3) / 0.45));
    if (Math.hypot(x - FIRE[0], z - FIRE[1]) < 0.42) C.lerp(DARK, 0.8);
    C.multiplyScalar(0.86 + 0.28 * vnoise(x * 5, z * 5, 21));
    col.set([C.r, C.g, C.b], k * 3);
    aG[k] = g; aR[k] = smooth((-7.6 - zz) / 1.1) * smooth((zz + 10.4) / 1.2);
    if (i < nx - 1 && j < nz - 1) ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aG', new THREE.BufferAttribute(aG, 1)); geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1)); geo.setIndex(ix); geo.computeVertexNormals();
  const mud = loadTex(mudUrl, { repeat: true }), bump = loadTex(mudBUrl, { repeat: true, srgb: false }), turf = loadTex(grassUrl, { repeat: true });
  const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, bumpMap: bump, bumpScale: 2.2 });
  bump.repeat.set(1, 1);
  gm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tMud: { value: mud }, tTurf: { value: turf }, uRim: GRASS.uRim });
    sh.vertexShader = 'attribute float aG, aR; varying float vG, vR; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = aG; vR = aR; vWp = position;').replace('#include <uv_vertex>', '#include <uv_vertex>\n #ifdef USE_BUMPMAP\n vBumpMapUv = position.xz * 0.45 + vec2(0.0, position.y * 0.3);\n #endif');
    sh.fragmentShader = 'uniform sampler2D tMud, tTurf; uniform float uRim; varying float vG, vR; varying vec3 vWp;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vWp.xz * 0.45 + vec2(0.0, vWp.y * 0.3);
        float dm = dot(texture2D(tMud, q).rgb, vec3(0.333)), dg = dot(texture2D(tTurf, q * 1.3).rgb, vec3(0.333));
        diffuseColor.rgb *= mix(clamp(0.35 + dm * 5.0, 0.55, 1.7), clamp(0.3 + dg * 9.0, 0.6, 1.6), vG);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.34, 0.24) * vR * uRim * 0.3;`);
  };
  gm.customProgramCacheKey = () => 'ravine-ground';
  const terrain = new THREE.Mesh(geo, gm); terrain.receiveShadow = true; root.add(terrain);

  // ---------------- sky and the far steppe
  const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.5625), new THREE.MeshBasicMaterial({ map: loadTex(skyUrl), side: THREE.BackSide, fog: false }));
  dome.rotation.y = skyTurn('dawn', c.sun); root.add(dome);
  for (const [rad, hi, colr, seed] of [[92, 5.5, '#4c4478', 3], [150, 12, '#7a68a0', 9]] as [number, number, string, number][]) {
    const n = 240, p: number[] = [], id: number[] = [];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, x = Math.sin(a) * rad, z = Math.cos(a) * rad, top = 4 + hi * fbm(Math.sin(a) * 4 + 5, Math.cos(a) * 4, 4, seed); p.push(x, -2, z, x, top, z); if (i) { const k = i * 2; id.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
    root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colr, side: THREE.DoubleSide, fog: false })));
  }

  // ---------------- grass
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  const r = rng(5);
  const scatter = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, pick: () => [number, number, number, string] | null) => {
    const m = new THREE.InstancedMesh(geo, mat, n); let k = 0;
    for (let i = 0; i < n * 6 && k < n; i++) {
      const q = pick(); if (!q) continue;
      const [x, z, s, colr] = q, y = ground(x, z);
      m.setMatrixAt(k, M.compose(V.set(x, y - 0.015, z), Q.setFromEuler(E.set((r() - 0.5) * 0.3, r() * 6.3, (r() - 0.5) * 0.3)), S.set(s, s * (0.75 + 0.5 * r()), s)));
      m.setColorAt(k++, C.set(colr).multiplyScalar(0.8 + 0.4 * r()));
    }
    m.count = k; m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m;
  };
  const greens = ['#6c7c3e', '#80823e', '#988a4c', '#59704a', '#a89658'];
  const grass = grassMat(1);
  const anyOf = (a: string[]) => a[(r() * a.length) | 0];
  // banks and floor near the lens
  scatter(tuftGeo(9, 0.24, 0.017, 0.45, 11), grass, 2850, () => { const x = -13 + r() * 26, z = -10.5 + r() * 19.5; return r() < turfAt(x, z) - 0.1 ? [x, z, 0.6 + r() * 0.8, anyOf(greens)] : null; });
  // thick on the rims, against the sky
  scatter(tuftGeo(11, 0.36, 0.014, 0.55, 12), grass, 1800, () => { const x = -16 + r() * 32, north = r() < 0.65, zz = north ? -8.35 - r() * r() * 3 : 7.25 + r() * r() * 2.6, z = zz + bend(x); return north && saddleW(x) > 0.25 ? null : [x, z, 0.65 + r() * 0.7, anyOf(greens)]; });
  // tufts that hold on at the sides of the worn way and along the terrace
  scatter(tuftGeo(9, 0.26, 0.015, 0.6, 16), grass, 300, () => { const q = r(); if (q < 0.6) return [(r() < 0.5 ? -1 : 1) * (2.3 + r() * 1.8), -5 - r() * 6, 0.6 + r() * 0.8, anyOf(greens)]; return [-10 + r() * 20, r() < 0.5 ? -3.8 - r() * 0.9 : -1.6 + r() * 0.9, 0.4 + r() * 0.7, anyOf(greens)]; });
  // the steppe beyond
  scatter(tuftGeo(7, 0.3, 0.022, 0.6, 13), grass, 1900, () => { const x = -34 + r() * 68, north = r() < 0.65, z = (north ? -9.5 - r() * r() * 30 : 8.5 + r() * r() * 20) + bend(x); return saddleW(x) > 0.3 && z > -18 && north ? null : [x, z, 0.8 + r() * 0.9, anyOf(greens)]; });
  // feather grass: long pale plumes
  const feather = tuftGeo(14, 0.52, 0.007, 1.1, 14, true);
  scatter(feather, grass, 520, () => { const x = -18 + r() * 36, q = r(), zz = q < 0.4 ? -8.9 - r() * 4 : q < 0.6 ? -11 - r() * 18 : q < 0.82 ? 7.2 + r() * 4 : 3 + r() * 4, z = zz + bend(x); return (saddleW(x) > 0.2 && zz < 0) || vnoise(x * 0.6, z * 0.6, 31) < 0.45 || turfAt(x, z) < 0.15 ? null : [x, z, 0.6 + r() * 0.6, anyOf(['#d8c8a8', '#c8b4a0', '#e4d4b4'])]; });
  // wormwood: silver-green domes
  const worm = tuftGeo(26, 0.3, 0.012, 0.8, 15);
  scatter(worm, grass, 90, () => { const x = -14 + r() * 28, z = (r() < 0.5 ? -10.5 + r() * 5 : 5.4 + r() * 4) + bend(x); return saddleW(x) > 0.1 && z < 0 ? null : [x, z, 0.8 + r() * 0.7, anyOf(['#8e9c84', '#9aa690', '#7c8a78'])]; });
  // wild rose: leafy bushes with pale pink blossom
  const rose = (() => {
    const q = rng(33), parts: [THREE.BufferGeometry, string][] = [];
    for (let i = 0; i < 330; i++) { const a = q() * 6.28, u = q() * 2 - 1, rr = Math.cbrt(q()), rs = Math.sqrt(1 - u * u) * rr; parts.push([at(new THREE.CircleGeometry(0.045 + q() * 0.02, 5), Math.cos(a) * rs * 0.55, 0.42 + u * rr * 0.36, Math.sin(a) * rs * 0.55, -1.2 + q(), q() * 6, 0), q() < 0.5 ? '#4e6236' : '#66703a']); }
    for (let i = 0; i < 16; i++) { const a = q() * 6.28, b = q() * 1.2; parts.push([at(new THREE.CircleGeometry(0.05, 5), Math.cos(a) * Math.cos(b) * 0.56, 0.42 + Math.sin(b) * 0.38, Math.sin(a) * Math.cos(b) * 0.56, -1.0, a, 0), '#f0b4c4']); }
    for (let i = 0; i < 9; i++) parts.push([tube([[0, 0, 0], [(q() - 0.5) * 0.5, 0.4, (q() - 0.5) * 0.5], [(q() - 0.5) * 0.9, 0.6 + q() * 0.25, (q() - 0.5) * 0.9]], 0.008, 4), '#5a3c34']);
    return merge(parts);
  })();
  const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  for (const [x, z, s] of [[-6.7, 6.1, 1.1], [6.8, 5.6, 1], [-8.4, -7.4, 1.2], [5.4, -8.3, 1], [-3.9, -9.6, 0.9], [2.2, 7.3, 0.8], [9.5, -6.2, 1.3], [-10, 3.8, 1.2]] as [number, number, number][]) {
    const m = new THREE.Mesh(rose, matte); m.position.set(x, ground(x, z) - 0.05, z); m.scale.setScalar(s); m.rotation.y = hash(x * 7 | 0, 2) * 6; m.castShadow = m.receiveShadow = true; root.add(m);
  }

  // ---------------- stones, sods, roots
  const rock = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = 0.72 + 0.5 * vnoise(V.x * 2.3 + V.z, V.y * 2.3 - V.z, 41); p.setXYZ(i, V.x * k, V.y * k * 0.62, V.z * k); } g.computeVertexNormals(); return g; })();
  const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const stones = scatter(rock, stoneMat, 700, () => { const x = -12 + r() * 24, q = r(); if (q < 0.55) return [x, streamZ(x) + bend(x) + (r() - 0.5) * 1.1, 0.02 + r() * r() * 0.09, anyOf(['#8a7a80', '#a89490', '#6a5c68'])]; const z = -9 + r() * 16; return [x, z, 0.015 + r() * r() * 0.07, anyOf(['#94786a', '#b09884', '#6e5a5a'])]; });
  stones.castShadow = true;
  // pebbles and clods on the trodden ways, so that the foreground is never bare
  scatter(rock, stoneMat, 420, () => { const q = r(), x = q < 0.45 ? -3.4 + r() * 6.8 : -9 + r() * 18, z = q < 0.45 ? -4.4 - r() * 5.4 : -5.2 + r() * 4.4; return [x, z, 0.012 + r() ** 3 * 0.075, anyOf(['#7a5c54', '#a8887a', '#5e4a4c'])]; }).castShadow = false;
  const solids: Solid[] = [];
  ([[-7.2, 1.1, 0.42], [7.9, -0.9, 0.5], [-4.4, 1.55, 0.24], [6.6, 3.0, 0.3], [-9.6, -0.6, 0.6], [3.7, -6.0, 0.34], [-4.7, -6.3, 0.3], [10.5, 1.4, 0.7]] as [number, number, number][]).forEach(([x, z, s], i) => {
    const y = ground(x, z), m = new THREE.Mesh(rock, stoneMat.clone()); (m.material as THREE.MeshStandardMaterial).color.set(i % 2 ? '#8c7880' : '#a08a84'); m.position.set(x, y + s * 0.2, z); m.scale.setScalar(s); m.rotation.y = i * 2.1; m.castShadow = m.receiveShadow = true; root.add(m);
    solids.push({ name: `stone${i}`, min: [x - s * 0.9, y - 0.1, z - s * 0.9], max: [x + s * 0.9, y + s * 0.75, z + s * 0.9] });
  });
  // sods that hang over the lips, with their roots
  const roots: [THREE.BufferGeometry, string][] = [];
  const sod = scatter(rock, stoneMat, 170, () => { const x = -15 + r() * 30, north = r() < 0.6; if (north && saddleW(x) > 0.15) return null; return [x, (north ? -8.78 + r() * 0.15 : 7.28 - r() * 0.15) + bend(x), (north ? 0.04 + r() * 0.05 : 0.06 + r() * 0.1), anyOf(['#8a7450', '#94824e', '#806048'])]; });
  sod.castShadow = false;
  for (let i = 0; i < 90; i++) {
    const x = -13 + r() * 26, north = r() < 0.6; if (north && saddleW(x) > 0.1) continue;
    const s = north ? 1 : -1, z0 = (north ? -8.75 : 7.2) + bend(x), len = 0.35 + r() * 0.9, pts: V3[] = [];
    for (let k = 0; k < 4; k++) { const u = k / 3, px = x + (r() - 0.5) * 0.22 * u, pz = z0 + s * u * len * 0.8; pts.push([px, ground(px, pz) + 0.09 - 0.07 * u + (r() - 0.5) * 0.05, pz]); }
    roots.push([tube(pts, 0.006 + r() * 0.012, 4), r() < 0.5 ? '#c49a74' : '#8a6650']);
  }
  const rm = new THREE.Mesh(merge(roots), matte); root.add(rm);
  // hoof marks up the ramp
  const hoof = new THREE.InstancedMesh(new THREE.TorusGeometry(0.065, 0.022, 4, 9, Math.PI * 1.5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#684448', roughness: 1 }), 170);
  for (let i = 0; i < 170; i++) {
    const x = (i % 2 ? 0.75 : -0.75) + (r() - 0.5) * 1.3, z = i < 130 ? -4.3 - r() * 6.5 : -3.6 + r() * 2 - 0.1, px = i < 130 ? x : -9 + r() * 18, y = ground(px, z);
    const nrm = V.set(ground(px - 0.1, z) - ground(px + 0.1, z), 0.2, ground(px, z - 0.1) - ground(px, z + 0.1)).normalize();
    Q.setFromUnitVectors(S.set(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(S, (i < 130 ? Math.PI * 0.75 : Math.PI * 0.25) + (r() - 0.5) * 0.6));
    hoof.setMatrixAt(i, M.compose(V.set(px, y + 0.008, z), Q, new THREE.Vector3(0.75, 0.5, 0.95)));
  }
  root.add(hoof);

  // ---------------- what the men have with them
  const things: [THREE.BufferGeometry, string][] = [];
  const set = (x: number, z: number, yaw: number, tilt: number, parts: [THREE.BufferGeometry, string][], lift = 0) => { const y = ground(x, z) + lift; for (const [g, cl] of parts) things.push([at(g, 0, 0, 0, tilt, 0, 0).applyMatrix4(M.makeRotationY(yaw).setPosition(x, y, z)), cl]); };
  const pack = (): [THREE.BufferGeometry, string][] => [[at(rbox(0.36, 0.34, 0.22, 0.09), 0, 0.17, 0), '#8a7a50'], [at(rbox(0.3, 0.13, 0.24, 0.05), 0, 0.3, 0.01), '#a08c5c'], [at(box(0.035, 0.36, 0.235), -0.09, 0.18, 0), '#4e3a30'], [at(box(0.035, 0.36, 0.235), 0.09, 0.18, 0), '#4e3a30']];
  const roll = (colr: string): [THREE.BufferGeometry, string][] => [[at(cyl(0.11, 0.11, 0.62, 12), 0.31, 0.11, 0, 0, 0, Math.PI / 2), colr], ...[-0.17, 0.17].map(k => [at(cyl(0.117, 0.117, 0.045, 12), k + 0.022, 0.11, 0, 0, 0, Math.PI / 2), '#4a342c'] as [THREE.BufferGeometry, string])];
  set(-6.5, 3.2, 0.5, 0, pack()); set(-3.0, 2.75, -0.4, 0, pack()); set(0.9, 2.7, 0.9, 0, pack()); set(6.6, 2.6, -0.8, 0, pack()); set(3.2, 3.15, 0.3, 0, roll('#8c8260')); set(-0.9, 2.65, -0.5, 0, roll('#6e7452')); set(-5.0, 2.7, 0.2, 0, roll('#9a8a66')); set(5.2, 2.9, 0.1, 0, roll('#73705c'), 0);
  // ammunition boxes, stacked askew
  const crate = (dx: number, dy: number, yaw: number): [THREE.BufferGeometry, string][] => [[at(rbox(0.52, 0.19, 0.28, 0.012), 0, 0.095, 0), '#6e7048'], [at(box(0.53, 0.03, 0.29), 0, 0.17, 0), '#565a38'], [at(box(0.04, 0.2, 0.29), -0.19, 0.095, 0), '#3e3a38'], [at(box(0.04, 0.2, 0.29), 0.19, 0.095, 0), '#3e3a38']].map(([g, cl]) => [at(g as THREE.BufferGeometry, dx, dy, 0, 0, yaw, 0), cl as string]);
  set(-7.4, 2.5, 0.35, 0, [...crate(0, 0, 0), ...crate(0.55, 0, 0.12), ...crate(0.22, 0.195, -0.25)]);
  // a kettle and two mugs by the fire
  set(FIRE[0] + 0.5, FIRE[1] - 0.12, 0, 0, [[lathe([[0, 0], [0.11, 0], [0.13, 0.06], [0.115, 0.17], [0.06, 0.2], [0, 0.2]], 14), '#4a4652'], [tube([[-0.1, 0.17, 0], [-0.06, 0.29, 0], [0.06, 0.29, 0], [0.1, 0.17, 0]], 0.009, 5), '#2e2a34'], [tube([[0.11, 0.07, 0], [0.19, 0.15, 0], [0.22, 0.19, 0]], 0.018, 6), '#4a4652'], [at(cyl(0.045, 0.05, 0.08, 10), 0.28, 0, 0.06), '#8a8e96'], [at(cyl(0.045, 0.05, 0.08, 10), -0.26, 0, -0.04), '#7e828c']]);
  // the fire: a ring of stones, charred sticks
  set(FIRE[0], FIRE[1], 0, 0, [...Array.from({ length: 9 }, (_, i) => [at(new THREE.IcosahedronGeometry(0.06 + 0.025 * hash(i, 4), 0), Math.cos(i * 0.7) * 0.27, 0.02, Math.sin(i * 0.7) * 0.27), '#6a5a60'] as [THREE.BufferGeometry, string]), ...[0, 1, 2, 3].map(i => [at(cyl(0.028, 0.022, 0.4, 6).translate(0, -0.2, 0), 0, 0.05 + i * 0.008, 0, Math.PI / 2, i * 0.8 + 0.3, 0), '#2a1c20'] as [THREE.BufferGeometry, string])]);
  // a broken cart wheel against the north toe
  {
    const wheel: [THREE.BufferGeometry, string][] = [[new THREE.TorusGeometry(0.55, 0.045, 6, 34, Math.PI * 1.65), '#7a5638'], [new THREE.TorusGeometry(0.585, 0.016, 4, 34, Math.PI * 1.5), '#4a3a42'], [at(cyl(0.11, 0.11, 0.2, 12).translate(0, -0.1, 0), 0, 0, 0, Math.PI / 2, 0, 0), '#5e402c']];
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, len = i === 9 ? 0.25 : i === 8 ? 0.38 : 0.53; wheel.push([at(box(len, 0.05, 0.04), Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0, 0, 0, a), '#8c6642']); }
    const m = new THREE.Mesh(merge(wheel), matte), x = -5.6, z = -4.6, y = ground(x, z); m.position.set(x, y + 0.45, z - 0.1); m.rotation.set(-0.42, 0.35, 0.7); m.castShadow = m.receiveShadow = true; root.add(m);
    solids.push({ name: 'wheel', min: [x - 0.6, y, z - 0.4], max: [x + 0.6, y + 1.05, z + 0.25] });
  }
  const tm = new THREE.Mesh(merge(things), matte); tm.castShadow = tm.receiveShadow = true; root.add(tm);

  // ---------------- water, embers
  const U = { uT: { value: 0 }, uSunK: { value: 0 } };
  {
    const p: number[] = [], side: number[] = [], id: number[] = [];
    for (let i = 0, x = -26; x <= 26; x += 0.16, i++) {
      const z = streamZ(x) + bend(x), w = 0.05 + 0.17 * vnoise(x * 0.9, 2, 51) ** 2, y = ground(x, z) + 0.045;
      p.push(x, y, z - w, x, y, z + w); side.push(-1, 1); if (i) { const k = i * 2; id.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(id);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute float aSide; varying float vS; varying vec3 vW; void main(){ vS = aSide; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uT; varying float vS; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 4375.5); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ float a = vn(vec2(vW.x * 2.2 - uT * 0.7, vW.z * 6.0)), b = vn(vec2(vW.x * 7.0 - uT * 1.6, vW.z * 15.0));
          vec3 c = mix(vec3(0.05, 0.06, 0.20), vec3(0.50, 0.28, 0.42), smoothstep(0.35, 0.75, a));
          c += vec3(0.9, 0.45, 0.4) * smoothstep(0.76, 0.95, b);
          gl_FragColor = vec4(c, smoothstep(1.0, 0.35, abs(vS)) * (0.45 + 0.4 * a)); }`,
    }));
    root.add(m);
  }
  const glowTex = canvasTex('ravine:glow', 64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,0.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const fy = ground(...FIRE), coals = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false }), 22);
  for (let i = 0; i < 22; i++) { const a = hash(i, 61) * 6.28, d = Math.sqrt(hash(i, 62)) * 0.16, s = 0.018 + 0.022 * hash(i, 63); coals.setMatrixAt(i, M.makeScale(s, s * 0.6, s).setPosition(FIRE[0] + Math.cos(a) * d, fy + 0.04, FIRE[1] + Math.sin(a) * d)); coals.setColorAt(i, C.set('#ff7a20').multiplyScalar(0.3 + 2.6 * hash(i, 64) ** 2)); }
  root.add(coals);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff6a24', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  halo.position.set(FIRE[0], fy + 0.14, FIRE[1]); root.add(halo);

  // ---------------- lights and the frame
  const sun = { ...sunAt(c, [0, 0.5, 0], 12) };
  const ember = { id: 'ember', pos: [FIRE[0] - 0.1, fy + 0.5, FIRE[1] - 0.25] as V3, col: '#ff8a3c', i: 2, rim: 0.8 };
  const update = (s: State) => {
    const t = s.t ?? 0, k = clamp(s.sun ?? 0), e = clamp(s.ember ?? 0.7), flick = 1 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7);
    GRASS.uT.value = t; GRASS.uWind.value = s.wind ?? 1; GRASS.uRim.value = 0.18 + 0.82 * k; U.uT.value = t;
    ember.i = 3.2 * e * flick;
    coals.visible = halo.visible = e > 0.01;
    halo.scale.setScalar(0.55 * e * flick); (halo.material as THREE.SpriteMaterial).opacity = 0.55 * e;
    (dome.material as THREE.MeshBasicMaterial).color.setScalar(1 + 0.3 * k);
  };
  update({ t: 0 });

  const m: Record<string, V3> = {};
  const mk = (name: string, x: number, z: number) => (m[name] = [x, ground(x, z), z]);
  MEN.forEach(([x, z], i) => mk(`man${i}`, x, z));
  mk('ramp0', 0, -4.5); mk('ramp1', 0, -9); mk('ramp2', 0, -30); mk('pass0', -12, -2.6 + bend(-12)); mk('pass1', 12, -2.6 + bend(12)); mk('quiet', 4.6, 1.2); mk('fire', ...FIRE);

  return { root, ground, marks: m, solids, update: s => update(s), lights: [sun, ember], pal: c.pal };
};
export default build;
