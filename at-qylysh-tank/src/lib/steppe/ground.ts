// The ground: one watertight height field, a quadtree of cells that are small where the lens comes close (0.04 m at the dig, 0.12 m at the other marks,
// 0.5 m on the lanes) and large far out. Painted plates are blended in the shader by baked masks and by the state.
import * as THREE from 'three';
import { loadTex } from '../../engine/assets';
import { smooth } from '../geo';
import { DIG, HOLE1, HOLES, SABRE, SADDLE, WELL, ground, inSunflowers, laneAt, overX, roadAt, TANK, vnoise } from './land';
import { U, fogCap, lambert, v3 } from './shared';
import gDry from '../../../assets/tex/grass_dry.jpg';
import gThin from '../../../assets/tex/grass_thin.jpg';
import gGreen from '../../../assets/tex/grass_green.jpg';
import eDry from '../../../assets/tex/earth_dry.jpg';
import soil from '../../../assets/tex/soil.jpg';
import mud from '../../../assets/tex/mud.jpg';
import tracks from '../../../assets/tex/tracks.jpg';
import burnt from '../../../assets/tex/burnt.jpg';
import snow from '../../../assets/tex/snow.jpg';
import mudB from '../../../assets/tex/mud_b.jpg';
import thinB from '../../../assets/tex/grass_thin_b.jpg';
import snowB from '../../../assets/tex/snow_b.jpg';

/** the smallest cell wanted at a point (metres) */
function want(x: number, z: number, size: number): number {
  const h = size / 2, cx = x + h, cz = z + h;
  const near = (px: number, pz: number) => Math.hypot(Math.max(Math.abs(cx - px) - h, 0), Math.max(Math.abs(cz - pz) - h, 0));
  let s = 32;
  const lx = Math.max(Math.abs(cx) - h - 9, 0), lz = Math.max(-48 - cz - h, cz - h - 66, 0), l = Math.hypot(lx, lz);
  if (l < 0.01) s = 0.5; else if (l < 26) s = 1; else if (l < 80) s = 2; else if (l < 170) s = 8; else if (l < 280) s = 16;
  for (const [px, pz] of [SABRE, SADDLE, WELL]) if (near(px, pz) < 2.2) s = Math.min(s, 0.125);
  const d = near(...DIG);
  if (d < 0.55) s = Math.min(s, 0.03125); else if (d < 2) s = Math.min(s, 0.125);
  for (const [px, pz, r] of [...HOLES, HOLE1]) if (near(px, pz) < r * 1.5) s = Math.min(s, 0.25);
  // along both sets of ruts
  if (cz + h > -55 && cz - h < 82) { const m = Math.abs(cx - overX(cz)) - h; if (m < 1.9) s = Math.min(s, cz > 30 ? 0.25 : 0.5); }
  if (cz - h < -9 && cz + h > -48 && Math.abs(cx - TANK[0]) - h < 1.8) s = Math.min(s, 0.25);
  return s;
}

function mesh(): THREE.BufferGeometry {
  const U0 = 1 / 32, ROOT = 4096, SPAN = 4;       // integer units of 1/32 m, roots of 128 m, 8 x 8 roots = 1024 m
  const leaves = new Map<number, number>(), K = (x: number, z: number) => (x + 40000) * 100000 + (z + 40000);
  const split = (x: number, z: number, s: number) => {
    if (s * U0 > want(x * U0, z * U0, s * U0) + 1e-6) { const h = s / 2; split(x, z, h); split(x + h, z, h); split(x, z + h, h); split(x + h, z + h, h); } else leaves.set(K(x, z), s);
  };
  for (let i = -SPAN; i < SPAN; i++) for (let j = -SPAN; j < SPAN; j++) split(i * ROOT, j * ROOT, ROOT);
  // corners of all leaves; an edge takes every corner that finer neighbours put on it, so there are no cracks
  const xs = new Map<number, Set<number>>(), zs = new Map<number, Set<number>>();
  const put = (m: Map<number, Set<number>>, k: number, v: number) => { let s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(v); };
  for (const [k, s] of leaves) {
    const x = Math.floor(k / 100000) - 40000, z = (k % 100000) - 40000;
    for (const [a, b] of [[x, z], [x + s, z], [x, z + s], [x + s, z + s]]) { put(xs, b, a); put(zs, a, b); }
  }
  const sorted = (m: Map<number, Set<number>>) => new Map([...m].map(([k, s]) => [k, [...s].sort((a, b) => a - b)]));
  const rows = sorted(xs), cols = sorted(zs);
  const between = (list: number[], a: number, b: number) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] <= a) lo = m + 1; else hi = m; } const out: number[] = []; for (; lo < list.length && list[lo] < b; lo++) out.push(list[lo]); return out; };
  const pos: number[] = [], ids = new Map<number, number>(), index: number[] = [];
  const vert = (x: number, z: number) => {
    const k = K(x, z); let i = ids.get(k);
    if (i === undefined) { i = pos.length / 3; ids.set(k, i); pos.push(x * U0, ground(x * U0, z * U0), z * U0); }
    return i;
  };
  for (const [k, s] of leaves) {
    const x = Math.floor(k / 100000) - 40000, z = (k % 100000) - 40000;
    const top = between(rows.get(z)!, x, x + s), right = between(cols.get(x + s)!, z, z + s), bot = between(rows.get(z + s)!, x, x + s), left = between(cols.get(x)!, z, z + s);
    if (!top.length && !right.length && !bot.length && !left.length) {
      const a = vert(x, z), b = vert(x + s, z), c = vert(x + s, z + s), d = vert(x, z + s);
      index.push(a, d, b, b, d, c);
      continue;
    }
    const ring = [vert(x, z), ...top.map(v => vert(v, z)), vert(x + s, z), ...right.map(v => vert(x + s, v)), vert(x + s, z + s), ...bot.reverse().map(v => vert(v, z + s)), vert(x, z + s), ...left.reverse().map(v => vert(x, v))];
    const mid = vert(x + s / 2, z + s / 2);
    for (let i = 0; i < ring.length; i++) index.push(mid, ring[(i + 1) % ring.length], ring[i]);
  }
  const g = new THREE.BufferGeometry(), n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  // normals from the height function itself, smooth across cell sizes
  const nor = new Float32Array(n * 3), mask = new Float32Array(n * 4), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2], far = Math.abs(x) > 90 || Math.abs(z) > 150, e = far ? 4 : 0.12;
    v.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize();
    nor.set([v.x, v.y, v.z], i * 3);
    // baked masks: r = thrown dark earth round the holes, g = trampled lane, b = road, a = sunflower field
    let h = 0;
    for (const [hx, hz, r] of HOLES) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 2.6) h = Math.max(h, (1 - smooth((d - 0.9) / 1.3)) * (d < 1.1 ? 1 : 0.55 + 0.9 * vnoise(x * 2.6, z * 2.6, 63))); }
    mask.set([Math.min(1, h), far ? 0 : laneAt(x, z), far ? 0 : roadAt(x, z).k, inSunflowers(x, z) ? 1 : 0], i * 4);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aM', new THREE.BufferAttribute(mask, 4));
  return g;
}

const DENTS = `
float overX(float z){ float a = max(0.0, 70.0 - z); return -9.0 + 1.8 * sin(a * 0.03) * smoothstep(0.0, 25.0, a); }
float overDent(vec2 p){ if (p.y > 81.0) return 0.0; float q = (abs(p.x - overX(p.y)) - 1.25) / 0.34; return exp(-q*q*q*q) * smoothstep(80.0, 76.0, p.y); }
float trackDent(vec2 p){ if (p.y > -9.3) return 0.0; float q = (abs(p.x - ${TANK[0].toFixed(2)}) - 1.25) / 0.22; return exp(-q*q*q*q); }
float hole1(vec2 p){ return length(p - vec2(${HOLE1[0]}, ${HOLE1[1]})) / ${HOLE1[2].toFixed(2)}; }
float digD(vec2 p){ vec2 q = p - vec2(${DIG[0].toFixed(1)}, ${DIG[1].toFixed(1)}); return length(q) + 0.035 * sin(atan(q.y, q.x) * 5.0) + 0.02 * sin(atan(q.y, q.x) * 11.0 + 1.0); }
float heightState(vec2 p, vec4 fl){
  float h = 0.0;
  if (uOver > 0.0) h -= uOver * 0.1 * overDent(p);
  if (uTracks > 0.0) h -= uTracks * 0.055 * trackDent(p);
  if (uHole > 0.0) { float d = hole1(p); h += uHole * ((d < 1.0 ? -0.3 * (1.0 - d * d) : 0.0) + 0.13 * exp(-pow((d - 1.12) / 0.26, 2.0))); }
  if (uOpen > 0.0) { float d = digD(p); h -= uOpen * (0.035 * smoothstep(0.17, 0.06, d) - 0.022 * exp(-pow((d - 0.2) / 0.05, 2.0))); }
  return h;
}
`;

export function makeGround(): THREE.Mesh {
  const tx = (u: string, srgb = true) => loadTex(u, { srgb, repeat: true, aniso: 8 });
  const uniforms: Record<string, THREE.IUniform> = {};
  for (const [k, u, s] of [['tDry', gDry, 1], ['tThin', gThin, 1], ['tGreen', gGreen, 1], ['tEarth', eDry, 1], ['tSoil', soil, 1], ['tMud', mud, 1], ['tTrk', tracks, 1], ['tBurnt', burnt, 1], ['tSnow', snow, 1], ['tMudB', mudB, 0], ['tThinB', thinB, 0], ['tSnowB', snowB, 0]] as const)
    uniforms[k] = { value: tx(u, !!s) };
  const m = lambert({
    key: 'ground', uniforms,
    vHead: `attribute vec4 aM; varying vec4 vM; varying vec3 vW;\n${DENTS}`,
    vBegin: `vec3 transformed = vec3(position); vM = aM;
      { vec2 p = position.xz; vec4 fl = field(p);
        transformed.y += heightState(p, fl);
        // drifts
        if (uSnow > 0.0) transformed.y += smoothstep(0.35, 1.0, uSnow) * (0.015 + 0.075 * smoothstep(0.35, 0.75, field(p * 7.0).b) * (1.0 - 0.7 * smoothstep(4.0, 0.0, length(p - vec2(${SABRE[0].toFixed(1)}, ${SABRE[1].toFixed(1)}))))); }
      vW = transformed;`,
    fHead: `varying vec4 vM; varying vec3 vW;
      uniform sampler2D tDry, tThin, tGreen, tEarth, tSoil, tMud, tTrk, tBurnt, tSnow, tMudB, tThinB, tSnowB;
      ${DENTS}
      float gH = 0.0, gWet = 0.0;
      float lum(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }`,
    fColor: `{
      vec2 p = vW.xz; float dist = length(vW - cameraPosition);
      vec4 fl = field(p), fm = field(p * 3.7 + 91.0), fx = field(p * 17.0 + 13.0);
      float tn = fl.r + (fm.r - 0.5) * 0.5, vg = fl.g;
      // two sizes of each plate, turned against each other: no repeats
      vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * p;
      float dDry = lum(texture2D(tDry, p / 2.3).rgb) / 0.46, dThin = lum(texture2D(tThin, q / 1.7).rgb) / 0.052, dEarth = lum(texture2D(tEarth, q / 3.1).rgb) / 0.22;
      float det = mix(dDry, dThin, 0.5) * mix(1.0, lum(texture2D(tThin, p / 13.0).rgb) / 0.052, 0.45);
      float farK = smoothstep(7.0, 45.0, dist);
      // the grass floor: dark litter at the lens, the colour of the whole sward far off
      vec3 rust = mix(${v3('#684238')}, ${v3('#9c7a4a')}, farK), gold = mix(${v3('#86633a')}, ${v3('#c9a356')}, farK), silver = mix(${v3('#8f7d5c')}, ${v3('#d3c08c')}, farK), sage = mix(${v3('#5c5a38')}, ${v3('#8f8a4a')}, farK);
      vec3 c = mix(rust, gold, smoothstep(0.22, 0.45, tn));
      c = mix(c, silver, smoothstep(0.6, 0.78, tn));
      c = mix(c, sage, smoothstep(0.62, 0.75, fm.g) * 0.8);
      vec3 green = mix(mix(${v3('#33401f')}, ${v3('#6f9632')}, farK), mix(${v3('#44582a')}, ${v3('#93ae3c')}, farK), tn);
      c = mix(c, green, smoothstep(0.0, 1.0, uGreen * 1.25 - fx.g * 0.25));
      c *= clamp(det, 0.45, 1.75) * (0.82 + 0.36 * fm.g);
      // bare earth where little grows
      float bare = smoothstep(0.42, 0.16, vg + (fx.r - 0.5) * 0.5);
      vec3 earth = mix(${v3('#5e3f3c')}, ${v3('#9a7452')}, fm.r) * clamp(dEarth, 0.5, 1.5);
      bare *= (1.0 - 0.65 * uGreen) * (1.0 - 0.5 * uOver);
      c = mix(c, earth, bare * (0.9 - 0.45 * farK));
      gH = lum(vec3(texture2D(tThinB, q / 1.7).r)) * 0.03 + bare * texture2D(tMudB, p / 1.9).r * 0.025;
      // streaks of field and fallow far out
      float farF = smoothstep(55.0, 150.0, dist);
      c = mix(c, c * mix(vec3(0.62, 0.52, 0.62), vec3(1.3, 1.22, 1.0), smoothstep(0.38, 0.62, field(vec2(p.x * 0.55, p.y * 2.3) * 0.6 + 40.0).b)), farF);
      // lanes, road, sunflower furrows
      float lane = vM.g;
      vec3 trod = ${v3('#76553f')} * clamp(dEarth, 0.6, 1.4);
      c = mix(c, trod, smoothstep(0.25, 0.85, lane + (fx.g - 0.5) * 0.7) * 0.6);
      if (vM.b > 0.0) {
        float rk = smoothstep(0.1, 0.7, vM.b + (fx.r - 0.5) * 0.4) * (1.0 - uOver);
        c = mix(c, ${v3('#a07c5c')} * clamp(dEarth, 0.6, 1.4) * (0.85 + 0.3 * fm.r), rk * 0.85);
        gH -= rk * 0.012;
      }
      if (vM.a > 0.0) { float fur = 0.5 + 0.5 * sin(p.x * 7.8); c = mix(c, mix(${v3('#54382f')}, ${v3('#8c6c48')}, fur) * clamp(dEarth, 0.6, 1.5), vM.a * 0.85); gH += fur * 0.035 * vM.a; }
      // thrown earth of the old holes
      float hk = smoothstep(0.25, 0.8, vM.r + (fx.g - 0.5) * 0.8);
      if (hk > 0.0) {
        vec3 dk = ${v3('#382325')} * clamp(lum(texture2D(tMud, p / 1.6).rgb) / 0.14, 0.4, 2.2);
        dk = mix(dk, texture2D(tBurnt, q / 2.0).rgb * vec3(1.0, 0.85, 0.9), 0.45);
        c = mix(c, dk, hk); gH += hk * texture2D(tMudB, p / 1.6).r * 0.07;
      }
      // the hole of s01
      if (uHole > 0.0) {
        float d = hole1(p), k = uHole * smoothstep(2.4, 0.9, d + (fx.r - 0.5) * 1.1);
        c = mix(c, ${v3('#2e1c20')} * clamp(lum(texture2D(tMud, p / 1.1).rgb) / 0.13, 0.5, 2.2), k); gH += k * texture2D(tMudB, p / 1.1).r * 0.06;
      }
      // flowers far off are dabs of colour
      if (uFlowers > 0.0) {
        float k = uFlowers * smoothstep(0.5, 0.8, fl.a) * smoothstep(14.0, 36.0, dist) * step(0.62, field(p * 41.0).g);
        vec3 fc = fx.b > 0.55 ? ${v3('#c8381f')} : (fx.b > 0.45 ? ${v3('#e8b826')} : (fx.b > 0.39 ? ${v3('#4a62c8')} : ${v3('#e8e4d8')}));
        c = mix(c, fc, k * 0.85);
      }
      // the old ruts today: soft, low, green and full of flowers
      if (uOver > 0.0) {
        float o = overDent(p) * uOver, mid = exp(-pow((p.x - overX(p.y)) / 0.6, 2.0)) * step(p.y, 80.0) * uOver;
        vec3 oc = mix(mix(${v3('#1e3014')}, ${v3('#355c1e')}, farK), mix(${v3('#35541e')}, ${v3('#5a8028')}, farK), fx.g) * clamp(dThin, 0.6, 1.5);
        c = mix(c, oc, smoothstep(0.08, 0.7, o + (fx.r - 0.5) * 0.25));
        c *= 1.0 + 0.18 * mid;
        float dab = step(0.66, field(p * 53.0 + 7.0).r) * smoothstep(0.1, 0.5, o) * smoothstep(8.0, 20.0, dist);
        c = mix(c, fx.b > 0.5 ? ${v3('#e8c030')} : ${v3('#f2eee6')}, dab * 0.35);
      }
      // fresh ruts in the mud, with the print of the links
      if (uTracks > 0.0 && p.y < -9.3) {
        float ax = abs(p.x - ${TANK[0].toFixed(2)}) - 1.25, band = smoothstep(0.27, 0.19, abs(ax)) * uTracks, halo = smoothstep(0.8, 0.2, abs(ax) + (fx.g - 0.5) * 0.6) * uTracks;
        float link = fract((p.y + abs(ax) * 0.35) / 0.17), bar = smoothstep(0.08, 0.2, link) * smoothstep(0.62, 0.48, link);
        vec3 md = ${v3('#4a2f2a')} * clamp(lum(texture2D(tTrk, p / 0.9).rgb) / 0.075, 0.6, 1.6);
        c = mix(c, md * 1.3, halo * 0.6);
        c = mix(c, md * mix(1.25, 0.55, bar), band);
        gH += band * (-bar * 0.025) + halo * (1.0 - band) * texture2D(tMudB, p / 0.8).r * 0.035;
      }
      // a patch of soil laid open
      if (uOpen > 0.0) {
        float d = digD(p), k = smoothstep(0.2, 0.13, d) * uOpen, k2 = smoothstep(0.34, 0.18, d + (fx.r - 0.5) * 0.12) * uOpen;
        vec3 so = texture2D(tSoil, p / 0.55).rgb * vec3(0.95, 0.82, 0.8);
        c = mix(c, so * 1.35, k2 * 0.8); c = mix(c, so * 0.8, k);
        gH += max(k, k2) * lum(texture2D(tMud, p / 0.45).rgb) * 0.09;
      }
      // melting: dark, shining in the hollows
      if (uWet > 0.0) {
        c *= mix(vec3(1.0), vec3(0.5, 0.45, 0.55), uWet);
        gWet = uWet * smoothstep(0.52, 0.34, fm.g + (fx.g - 0.5) * 0.3);
      }
      // snow: hollows and ruts first, then everywhere
      if (uSnow > 0.0) {
        float hol = fm.b * 0.7 + fx.g * 0.3 - bare * 0.08 - overDent(p) * 0.15 - trackDent(p) * 0.12 - vM.r * 0.1;
        float cov = smoothstep(-0.06, 0.06, uSnow * 0.92 - 0.14 - hol * 0.95 + (1.0 - clamp(det, 0.0, 1.6)) * 0.08 * (1.0 - uSnow));
        cov = max(cov, smoothstep(0.82, 1.0, uSnow)) * smoothstep(0.0, 0.08, uSnow);
        vec3 sn = mix(${v3('#b9c6ee')}, ${v3('#eef1fc')}, smoothstep(0.32, 0.68, field(p * 7.0).b)) * clamp(lum(texture2D(tSnow, q / 2.6).rgb) / 0.55, 0.75, 1.12) * (0.93 + 0.14 * fx.g);
        c = mix(c, sn, cov);
        gH = mix(gH, texture2D(tSnowB, q / 2.6).r * 0.05 + field(p * 19.0).b * 0.04, cov); gWet *= 1.0 - cov;
      }
      gH += heightState(p, fl) * 0.7;
      c *= mix(vec3(1.0), vec3(0.6, 0.55, 0.7), gWet);
      diffuseColor.rgb = c;
    }`,
    fNormal: `#include <normal_fragment_begin>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(gH), dFdy(gH));
        dh *= smoothstep(45.0, 8.0, length(vViewPosition));
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`,
    fLight: `{ reflectedLight.directDiffuse *= cloudSun(vW.xz);
      if (gWet > 0.0) { float f = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        #ifdef USE_FOG
        reflectedLight.indirectDiffuse += fogColor * gWet * (0.04 + 0.75 * f);
        #endif
      } }`,
    fFog: fogCap('0.9'),
  });
  const g = new THREE.Mesh(mesh(), m);
  g.receiveShadow = true; g.frustumCulled = false;
  return g;
}
