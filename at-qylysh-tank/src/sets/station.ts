// s04 «ҚЫЛЫШ»: a small steppe siding in May under blossoming apple trees: the echelon, the weapon crate at the open door, the queue, and the
// tarpaulin with the weapons of the echelon. Sun CH.spring. Track along x at z -5.5.
// STATE  t = world seconds (petals, grass, blossom and leaves sway, linen); wind = how much (default 1)
// MARKS  crate (0.6,0,-2.4) open weapon crate on trestles, empty; rifle (0.32,0.86,-2.36) = origin of the last rifle lying in it (rotate [0, PI/2, 0]);
//        clerk (0.2,0,-3.3), taker (1,0,-1.4), hero (0.55,0,-1.35), queue0..queue11 every 0.75 m to (9,0,2.5); sign (-1,0,16.5) letters 3.6 m;
//        petal (-0.35,0.95,-2.4) the free corner of the crate; door (-0.6,1.22,-4.15); chimney (of the engine, for steam)
//        tarp (-14,0,9) near edge middle, the sheet runs 21 m toward -x, 4.8 m wide; on it 10 rifles, 10 mortars, then the sabres
//        last = the middle of the very last sabre (NOT instanced: lay the detailed item there): blade toward -x, flat, edge +z;
//        lastGrip = its grip centre = the item's pos, with rot [0, 0, PI/2]
import * as THREE from 'three';
import type { SetBuilder, Solid, State, V3 } from '../types';
import { loadTex } from '../engine/assets';
import { CH, skyTurn, sunAt } from '../film/looks';
import { at, box, clamp, cyl, hash, lathe, rbox, rng, smooth, tube } from '../lib/geo';
import { canvasTex } from '../lib/tex';
import { blade, hilt, mortar } from '../lib/arms';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { readBin } from '../lib/bin';
import { Bin, M4, V, col, dome, heightGrid, inst, lam, limb, lines, lump, noise, tree, type G } from '../lib/town/kit';
import { placer } from '../lib/town/house';
import { FLOOR, RAIL, loco, trainMats, wagon } from '../lib/town/train';
import springUrl from '../../assets/sky/spring.jpg';
import barkUrl from '../../assets/tex/bark.jpg';
import rifleBin from '../../assets/items/riflelow.bin';
import rifleTex from '../../assets/items/riflelow_Image_0.jpg';

const TARP = { x0: -14, len: 21, z: 9, w: 4.8, y: 0.014 };
const QUEUE: V3[] = Array.from({ length: 12 }, (_, k) => { const d = 0.75 * (11 - k); return [+(9 - 0.91 * d).toFixed(2), 0, +(2.5 - 0.4146 * d).toFixed(2)]; });
/** what lies on the tarpaulin, as places: counts come from these lists */
const rifles = Array.from({ length: 10 }, (_, i): V3 => [-14.9 - Math.floor(i / 5) * 1.85, TARP.y + 0.006, TARP.z + (i % 5 - 2) * 0.72]);
const mortars = Array.from({ length: 10 }, (_, i): V3 => [-18.75 - Math.floor(i / 5) * 1.1, TARP.y, TARP.z + (i % 5 - 2) * 0.8]);
const sabres = Array.from({ length: 298 }, (_, i): V3 => { const row = Math.floor(i / 26), k = i % 26, n = row < 11 ? 26 : 12; return [-21.2 - row * 1.08, TARP.y + 0.017, +(TARP.z + (k - (n - 1) / 2) * 0.165).toFixed(4)]; });
export const COUNT = { rifles: rifles.length, mortars: mortars.length, sabres: sabres.length };

const onTarp = (x: number, z: number, m = 0) => x < TARP.x0 + m && x > TARP.x0 - TARP.len - m && Math.abs(z - TARP.z) < TARP.w / 2 + m;
const seg = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - dx * u, z - az - dz * u); };
/** how trodden: the queue's way, the loading place, a path through the orchard to the tarpaulin */
const trod = (x: number, z: number) => Math.max(1 - smooth((seg(x, z, 0.6, -1.3, 10, 2.9) - 0.45) / 0.8), 1 - smooth((Math.hypot((x - 0.4) / 1.6, z + 2.4) - 0.8) / 0.9),
  1 - smooth((seg(x, z, 10, 2.9, 17, 2.4) - 0.45) / 0.7), 0.85 * (1 - smooth((Math.min(seg(x, z, -0.5, -0.8, -5, 4), seg(x, z, -5, 4, -13.4, 8.6)) - 0.3) / 0.5)));
const ballast = (z: number) => smooth((1.75 - Math.abs(z + 5.5)) / 0.55);
function height(x: number, z: number) {
  const keep = Math.max(onTarp(x, z, 0.5) ? 1 : 0, trod(x, z), 1 - smooth((Math.hypot(x - 2, z + 1) - 5) / 3));
  let y = ((noise(x * 0.55, z * 0.55, 3) - 0.5) * 0.09 + (noise(x * 1.9, z * 1.9, 4) - 0.5) * 0.025) * (1 - keep) * (1 - ballast(z));
  const far = smooth((Math.hypot(x + 8, z - 8) - 70) / 60);
  return y + 0.2 * ballast(z) + far * (noise(x * 0.02, z * 0.02, 8) - 0.3) * 5;
}
function paint(x: number, z: number, c: THREE.Color) {
  const v = noise(x * 0.28, z * 0.28, 11), w = noise(x * 1.1, z * 1.1, 12), b = ballast(z), d = trod(x, z);
  c.set('#7ea83c').lerp(col('#aabc48'), smooth((v - 0.35) * 2.5)).lerp(col('#578a3a'), smooth((w - 0.55) * 3) * 0.7);
  const far = smooth((Math.hypot(x + 8, z - 8) - 55) / 30);
  if (far > 0) { const f = noise(Math.floor((x + z * 0.3) / 34) * 7.3, Math.floor(z / 21) * 5.1, 13); c.lerp(col(f < 0.35 ? '#b8b45c' : f < 0.55 ? '#8c6e50' : f < 0.8 ? '#6c9444' : '#c8c470'), far); }
  if (d > 0) c.lerp(col(w > 0.5 ? '#b89470' : '#a68260'), d * 0.92);
  if (b > 0) c.lerp(col('#8c8082'), clamp(b * 1.8));
  return 0;
}
const dabTex = () => {
  const t = canvasTex('st:dab', 512, 512, (g, r) => {
    g.fillStyle = '#d6d6d0'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const x = r() * 512, y = r() * 512, l = 4 + r() * 13, a = -1.57 + (r() - 0.5) * 2.4;
      g.strokeStyle = r() < 0.5 ? `rgba(255,255,226,${0.35 + r() * 0.5})` : `rgba(70,80,96,${0.18 + r() * 0.3})`; g.lineWidth = 1 + r() * 3; g.lineCap = 'round';
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
    }
  });
  t.repeat.set(1 / 2.6, 1 / 2.6); return t;
};
const canvasSheet = () => canvasTex('st:tarp', 2048, 512, (g, r) => {
  g.fillStyle = '#a4977a'; g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 420; i++) { const x = r() * 2048, y = r() * 512, R = 10 + r() * 70, gr = g.createRadialGradient(x, y, 0, x, y, R), c = r() < 0.5 ? '96,86,74' : r() < 0.5 ? '188,176,146' : '120,128,96'; gr.addColorStop(0, `rgba(${c},0.3)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R * 2); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,50,48,0.16)' : 'rgba(230,220,190,0.18)'; const h = r() < 0.5; g.fillRect(r() * 2048, r() * 512, h ? 4 + r() * 16 : 1.4, h ? 1.4 : 4 + r() * 16); }
  const seam = (x0: number, y0: number, x1: number, y1: number) => { const nx = y0 === y1 ? 0 : 1, ny = 1 - nx; g.strokeStyle = 'rgba(70,58,54,0.55)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(224,212,180,0.75)'; g.lineWidth = 1.6; g.setLineDash([9, 6]); for (const s of [-7, 7]) { g.beginPath(); g.moveTo(x0 + nx * s, y0 + ny * s); g.lineTo(x1 + nx * s, y1 + ny * s); g.stroke(); } g.setLineDash([]); };
  seam(0, 172, 2048, 172); seam(0, 340, 2048, 340); for (const x of [512, 1024, 1536]) seam(x, 0, x, 512);
  g.strokeStyle = 'rgba(96,82,66,0.75)'; g.lineWidth = 34; g.strokeRect(17, 17, 2014, 478); seam(0, 34, 2048, 34); seam(0, 478, 2048, 478); seam(34, 0, 34, 512); seam(2014, 0, 2014, 512);
});

/** sway of soft things, by where each instance stands */
const SWAY = { uT: { value: 0 }, uK: { value: 1 } };
function sway<T extends THREE.Material>(m: T, k: number, h: number): T {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, SWAY);
    s.vertexShader = 'uniform float uT, uK;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float p = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 0.9 + instanceMatrix[3].y * 2.0, w = clamp(position.y * ${(1 / h).toFixed(3)}, 0.0, 1.0);
    w = ${h > 0.05 ? 'w * w' : '1.0'}; float a = (sin(uT * 1.7 + p) + 0.4 * sin(uT * 3.9 + p * 2.3)) * ${k.toFixed(4)} * uK * w;
    transformed.x += a; transformed.z += a * 0.5; }`);
  };
  m.customProgramCacheKey = () => `st-sway${k}:${h}`; return m;
}

/** a tuft of blades of three segments, dark at the root, yellow-green at the tip */
function tuft(seed: number, n: number, H: number, W: number): G {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], cl: number[] = [], ix: number[] = [], lo = col('#4c7a30'), hi = col('#c4d45a'), c = new THREE.Color();
  for (let b = 0; b < n; b++) {
    const a = r() * 6.3, lean = 0.25 + r() * 0.6, h = H * (0.6 + r() * 0.6), ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, dx = Math.cos(a), dz = Math.sin(a), base = pos.length / 3;
    for (let s = 0; s <= 2; s++) {
      const u = s / 2, w = W * (1 - u * 0.95), out = lean * u * u * h; c.copy(lo).lerp(hi, u);
      for (const side of [-1, 1]) { pos.push(ox + dx * out - dz * side * w, h * (u - 0.25 * lean * u * u), oz + dz * out + dx * side * w); nor.push(dx * 0.3, 0.95, dz * 0.3); cl.push(c.r, c.g, c.b); }
      if (s < 2) { const k = base + s * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); return g;
}
/** apple blossom: `n` flowers of five cupped petals each on a little spray, with a few young leaves */
function spray(seed: number, n: number, kind: 0 | 1 | 2, leaves = 2): G {
  const petals = kind === 0;
  const r = rng(seed), pos: number[] = [], nor: number[] = [], cl: number[] = [], ix: number[] = [];
  const vert = (p: THREE.Vector3, nn: THREE.Vector3, c: THREE.Color) => { pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); cl.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const white = col('#ffffff'), pink = col('#fbb8c8'), heart = col('#e8b848'), leaf = col('#86b442');
  for (let f = 0; f < n; f++) {
    const d = V(r() - 0.5, r() - 0.3, r() - 0.5).normalize(), c = d.clone().multiplyScalar(0.05 + r() * 0.09), R = 0.036 + r() * 0.018, u = V(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u), tone = r() < 0.2 ? pink : white;
    if (u.lengthSq() < 0.1) u.set(1, 0, 0);
    const mid = vert(c, d, kind < 2 ? heart : tone), turn = r() * 6.3, k = kind < 2 ? 5 : 6;
    const dir = (a: number) => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    if (petals) for (let p = 0; p < 5; p++) {
      const a = turn + p * 1.2566, rim = (da: number, q: number) => c.clone().addScaledVector(dir(a + da), R * q).addScaledVector(d, R * 0.38 * q);
      const nn = d.clone().multiplyScalar(1.4).sub(dir(a)).normalize();
      const i1 = vert(rim(-0.55, 0.82), nn, tone), i2 = vert(rim(0, 1.12), nn, p % 2 ? white : tone), i3 = vert(rim(0.55, 0.82), nn, tone);
      ix.push(mid, i1, i2, mid, i2, i3);
    } else {
      const ring = Array.from({ length: k }, (_, p) => vert(c.clone().addScaledVector(dir(turn + p * 6.283 / k), R * 1.25).addScaledVector(d, R * 0.3), d, tone));
      for (let p = 0; p < k; p++) ix.push(mid, ring[p], ring[(p + 1) % k]);
    }
  }
  for (let l = 0; l < leaves; l++) {
    const d = V(r() - 0.5, r() - 0.6, r() - 0.5).normalize(), s = V(0, 1, 0).cross(d).normalize().multiplyScalar(0.025), base = d.clone().multiplyScalar(0.04), nn = V(0, 1, 0);
    const a = vert(base, nn, leaf), b = vert(base.clone().addScaledVector(d, 0.06).add(s), nn, leaf), c = vert(base.clone().addScaledVector(d, 0.14), nn, leaf), e = vert(base.clone().addScaledVector(d, 0.06).sub(s), nn, leaf);
    ix.push(a, b, c, a, c, e);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); return g;
}

/** bright steel: a cheap painted surrounding and a sun glint, each blade lying a hair differently so that they flash one after another */
function bladeMat(sun: V3) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uSunW = { value: V(...sun).normalize() };
    s.vertexShader = 'varying vec3 vJ;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float i = float(gl_InstanceID); vJ = fract(sin(vec3(i * 12.9898, i * 78.233, i * 39.425)) * 43758.5453) - 0.5; }`);
    s.fragmentShader = 'uniform vec3 uSunW; varying vec3 vJ;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), sv = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz);
    vec3 n = normalize(normal + normalize((viewMatrix * vec4(vJ.x, 0.0, vJ.z, 0.0)).xyz + 1e-4) * 0.16 * length(vJ.xz));
    vec3 R = reflect(-normalize(vViewPosition), n); float h = dot(R, up);
    vec3 env = mix(vec3(0.16, 0.22, 0.09), vec3(0.42, 0.6, 0.95), smoothstep(-0.1, 0.55, h)) + vec3(0.5) * exp(-pow((h - 0.32) * 7.0, 2.0));
    float g = max(dot(R, sv), 0.0);
    totalEmissiveRadiance += (env * 0.32 + vec3(1.0, 0.92, 0.75) * (pow(g, 140.0) * 5.0 + pow(g, 12.0) * 0.35)) * smoothstep(0.12, 0.45, vColor.b); }`);
  };
  m.customProgramCacheKey = () => 'st-blade'; return m;
}

const station: SetBuilder = () => {
  const root = new THREE.Group(), c = CH.spring, bin = new Bin(), solids: Solid[] = [], r = rng(17);
  const solid = (name: string, min: V3, max: V3) => solids.push({ name, min, max });
  const w = placer(bin, 0, 0);
  const sky = dome([loadTex(springUrl)], [skyTurn('spring', c.sun)]); root.add(sky.group);
  const woodT = canvasTex('town:grain2', 256, 256, (g, rr) => {
    g.fillStyle = '#e4dcd4'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) { const y = rr() * 256, x = rr() * 256, l = 20 + rr() * 130; g.strokeStyle = rr() < 0.6 ? `rgba(60,30,40,${0.1 + rr() * 0.3})` : `rgba(255,245,225,${0.2 + rr() * 0.3})`; g.lineWidth = 0.6 + rr() * 2.4; for (const dx of [-256, 0]) { g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx + l, y + rr() * 4 - 2); g.stroke(); } }
  });
  const wood = lam('st:wood', { map: woodT }), plain = lam('st:plain'), tm = trainMats(woodT);

  // ---------------------------------------------------------------- ground
  const xs = lines([[-190, 14], [-60, 4], [-37, 0.7], [-8, 0.25], [12, 0.8], [24, 4], [70, 14]], 190);
  const zs = lines([[-200, 14], [-70, 4], [-14, 0.6], [-7.4, 0.2], [2, 0.5], [18, 1.2], [40, 4], [80, 14]], 180);
  const G0 = heightGrid(xs, zs, height, paint, 1), ground = G0.ground;
  const gm = new THREE.Mesh(G0.geo, [lam('st:ground', { map: dabTex() })]); gm.receiveShadow = true; root.add(gm);

  // ---------------------------------------------------------------- the track: gravel, sleepers, rails, weeds
  {
    const stones: THREE.Matrix4[] = [], weeds: THREE.Matrix4[] = [];
    for (let i = 0; i < 1700; i++) { const x = -42 + r() * 70, z = -5.5 + (r() - 0.5) * 3.4; stones.push(M4([x, ground(x, z) + 0.015, z], [r() * 6, r() * 6, r() * 6], 0.5 + r() * r() * 1.3)); }
    inst(root, new THREE.OctahedronGeometry(0.05, 0), lam('st:stone', { vertexColors: false, flatShading: true }), stones, [col('#9c9094'), col('#b8aca4'), col('#7c7078'), col('#a89488')], false);
    for (let x = -80; x < 70; x += 0.62) { w(wood, box(0.24, 0.11, 2.5, x + (r() - 0.5) * 0.04, 0.245, -5.5, (r() - 0.5) * 0.04), ['#6a4c40', '#584038', '#7a5a48'][Math.floor(r() * 3)], false); for (const s of [-1, 1]) w(plain, box(0.14, 0.025, 0.2, x, 0.305, -5.5 + s * 0.79), '#5a3c34', false); }
    for (const s of [-1, 1]) {
      w(tm.iron, box(160, 0.03, 0.14, -5, 0.32, -5.5 + s * 0.79), '#7a5448', false); w(tm.iron, box(160, 0.07, 0.035, -5, 0.36, -5.5 + s * 0.79), '#6a4a44', false);
      w(tm.iron, box(160, 0.04, 0.072, -5, RAIL - 0.02, -5.5 + s * 0.79), '#c4c8d6', false);
    }
    for (let i = 0; i < 260; i++) { const x = -40 + r() * 66, z = -5.5 + (r() < 0.5 ? -1 : 1) * (r() < 0.8 ? 1.45 + r() * 0.5 : r() * 0.45); weeds.push(M4([x, ground(x, z), z], [0, r() * 6, 0], 0.5 + r() * 0.8)); }
    inst(root, tuft(91, 9, 0.28, 0.011), lam('st:blade', { side: THREE.DoubleSide }), weeds, undefined, false);
  }

  // ---------------------------------------------------------------- the echelon
  const chimneyAt: V3 = [0, 0, 0];
  {
    const Z = -5.5, add = (m: THREE.Material, g: G, cc?: string, cast?: boolean) => bin.add(m, g.translate(0, 0, Z), cc ?? '#ffffff', cast ?? true);
    wagon(add, tm, -7.3, false, -1, 3); wagon(add, tm, 0, true, 1, 6); wagon(add, tm, 7.4, false, 1, 5);
    const ch = loco(add, tm, -11.3); chimneyAt[0] = ch[0]; chimneyAt[1] = ch[1]; chimneyAt[2] = Z;
    for (const x of [-7.3, 0, 7.4]) solid('wagon', [x - 3.35, 0, -6.95], [x + 3.35, 3.9, -4.05]);
    solid('loco', [-25.3, 0, -6.95], [-11.3, 4.6, -4.05]);
    // the plank ramp from the open door down to the grass
    const z0 = -4.14, z1 = -2.72, len = Math.hypot(z1 - z0, FLOOR), a = Math.atan2(FLOOR, z1 - z0);
    for (let i = 0; i < 4; i++) w(wood, at(box(0.225, 0.05, len), -1.02 + i * 0.235, FLOOR / 2 + 0.02, (z0 + z1) / 2, a), i % 2 ? '#c89868' : '#b0805a');
    for (let k = 1; k < 7; k++) w(wood, box(0.96, 0.03, 0.05, -0.67, FLOOR * (1 - k / 7) + 0.07, z0 + (z1 - z0) * k / 7), '#7a5440');
  }

  // ---------------------------------------------------------------- the weapon crate on its trestles, empty
  {
    const x0 = -0.42, x1 = 1.62, z0 = -2.66, z1 = -2.1, y0 = 0.62, y1 = 0.95, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, green = '#74804c', deep = '#5c6a40', raw = '#d0a470';
    w(wood, box(x1 - x0, 0.035, z1 - z0, cx, y0, cz), raw);
    for (const z of [z0 + 0.018, z1 - 0.018]) for (const [y, cc] of [[y0 + 0.085, deep], [y0 + 0.245, green]] as const) w(wood, box(x1 - x0, 0.158, 0.034, cx, y, z), cc);
    for (const x of [x0 + 0.018, x1 - 0.018]) w(wood, box(0.034, y1 - y0, z1 - z0 - 0.04, x, (y0 + y1) / 2, cz), green);
    for (const z of [z0 + 0.02, z1 - 0.02]) w(wood, box(x1 - x0 - 0.01, 0.008, 0.03, cx, y1 + 0.001, z), raw);
    for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 - 0.004, z1 + 0.004]) { w(tm.iron, box(0.05, y1 - y0 + 0.01, 0.008, x, (y0 + y1) / 2, z), '#3c3440'); for (const y of [y0 + 0.05, y1 - 0.05]) w(tm.iron, at(new THREE.SphereGeometry(0.009, 6, 4), x, y, z + Math.sign(z - cz) * 0.006), '#c0b8b0', false); }
    for (const x of [x0 - 0.012, x1 + 0.012]) w(plain, tube([[x, 0.83, cz - 0.1], [x + Math.sign(x - cx) * 0.035, 0.77, cz - 0.05], [x + Math.sign(x - cx) * 0.035, 0.77, cz + 0.05], [x, 0.83, cz + 0.1]], 0.012, 6), '#c8b088');
    for (const x of [0.02, 1.18]) {                                                                        // the racks: a batten with notches
      w(wood, box(0.09, 0.13, z1 - z0 - 0.07, x, y0 + 0.08, cz), raw);
      for (let k = 0; k <= 5; k++) w(wood, box(0.085, 0.075, 0.036, x, y0 + 0.182, z0 + 0.053 + k * (z1 - z0 - 0.106) / 5), '#e0b682');
    }
    for (let i = 0; i < 300; i++) { const x = x0 + 0.1 + r() * (x1 - x0 - 0.2), z = z0 + 0.07 + r() * (z1 - z0 - 0.14); w(plain, at(new THREE.CylinderGeometry(0.003, 0.0025, 0.14, 3, 1, true), x, y0 + 0.028 + r() * 0.03, z, 0, (r() - 0.5) * 2.6, Math.PI / 2 + (r() - 0.5) * 0.35), i % 3 ? '#e8c46a' : '#f6dc94', false); }
    for (const x of [0.02, 1.18]) {
      w(wood, box(0.11, 0.08, 0.72, x, 0.56, cz), '#a87a54');
      for (const s of [-1, 1]) for (const e of [-1, 1]) w(wood, limb([[x + e * 0.02, 0.55, cz + s * 0.24], [x + e * 0.14, 0, cz + s * 0.36]], 0.034, 0.03, 6, 2), '#8c6448');
      w(wood, box(0.05, 0.05, 0.6, x, 0.24, cz), '#8c6448');
    }
    w(wood, at(box(2.04, 0.56, 0.035), cx + 0.25, 0.27, -2.86, -0.35), deep);
    solid('crate', [x0, 0, z0], [x1, y1, z1]);
  }

  // ---------------------------------------------------------------- stores, barrels, sacks, bales, the cart
  {
    const crateBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, cc: string) => {
      const p = placer(bin, x, z, ry, y);
      p(wood, box(sx, sy, sz, 0, sy / 2, 0), cc);
      for (const e of [-1, 1]) { p(wood, box(0.06, sy + 0.02, sz + 0.02, e * (sx / 2 - 0.08), sy / 2, 0), '#8a6444'); p(wood, box(sx + 0.01, 0.045, sz + 0.012, 0, sy / 2 + e * (sy / 2 - 0.03), 0), '#a87c54'); }
      if (y < 0.05) solid('stores', [x - sx / 2, 0, z - sz / 2], [x + sx / 2, sy + 0.5, z + sz / 2]);
    };
    crateBox(3.6, 0, -3.5, 1.6, 0.5, 0.6, 0.08, '#76804c'); crateBox(3.5, 0.5, -3.5, 1.5, 0.45, 0.55, -0.12, '#82885a'); crateBox(5.2, 0, -3.6, 0.8, 0.8, 0.7, 0.3, '#c49868');
    crateBox(-3.6, 0, -3.3, 1.7, 0.45, 0.6, -0.1, '#707848'); crateBox(-3.7, 0.45, -3.35, 1.2, 0.4, 0.5, 0.18, '#bc9060');
    for (const [x, z, s] of [[6.3, -3.4, 1], [6.95, -3.65, 0.9], [-5.3, -3.2, 1.05]]) {
      w(wood, lathe([[0, 0], [0.27, 0], [0.34, 0.42], [0.27, 0.86], [0, 0.86]], 18).scale(s, s, s).translate(x, 0, z), '#b07c50');
      for (const h of [0.1, 0.3, 0.58, 0.77]) w(tm.iron, at(new THREE.TorusGeometry((h > 0.2 && h < 0.7 ? 0.33 : 0.29) * s, 0.012 * s, 5, 24), x, h * s, z, Math.PI / 2), '#4a4450');
      solid('barrel', [x - 0.34, 0, z - 0.34], [x + 0.34, 0.9, z + 0.34]);
    }
    for (const [x, y, z, ry] of [[-2.5, 0, -3.7, 0.2], [-2.3, 0, -3.15, -0.4], [-2.45, 0.3, -3.45, 0.8], [2.4, 0, -3.8, 1.5], [7.9, 0, -3.5, 0.1], [8.2, 0.3, -3.55, -0.3]]) {
      const g = rbox(0.75, 0.36, 0.45, 0.17, 4), p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const k = 1 + 0.2 * (noise(p.getX(i) * 9 + x, p.getZ(i) * 9 + p.getY(i) * 7, 2) - 0.5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
      g.computeVertexNormals(); w(plain, g.rotateY(ry).translate(x, y + 0.17, z), y ? '#d0b88c' : '#bca478');
      w(plain, at(new THREE.ConeGeometry(0.07, 0.14, 7), x + Math.cos(ry) * 0.42, y + 0.2, z - Math.sin(ry) * 0.42, 0, ry, -Math.PI / 2), '#a88c64');
    }
    solid('sacks', [-2.9, 0, -4.0], [-2.0, 0.7, -2.9]); solid('sacks', [2.0, 0, -4.15], [2.8, 0.45, -3.45]); solid('sacks', [7.5, 0, -3.85], [8.6, 0.7, -3.2]);
    for (const [x, y, z, ry] of [[9.4, 0, -3.3, 0.1], [10.45, 0, -3.4, -0.15], [9.9, 0.55, -3.35, 0.05]]) {
      w(plain, rbox(0.98, 0.54, 0.6, 0.09, 3).rotateY(ry).translate(x, y + 0.27, z), '#d4b25c');
      for (const u of [-0.24, 0.24]) w(plain, box(0.02, 0.56, 0.62, u, 0, 0).rotateY(ry).translate(x, y + 0.27, z), '#8a6a3c');
      for (let i = 0; i < 90; i++) w(plain, at(new THREE.CylinderGeometry(0.004, 0.003, 0.14, 3, 1, true), x + (r() - 0.5) * 1.0, y + 0.55 + r() * 0.01, z + (r() - 0.5) * 0.62, 0, r() * 6.3, Math.PI / 2 + (r() - 0.5) * 0.8), '#f0d888', false);
    }
    solid('bales', [8.9, 0, -3.75], [11, 1.1, -3.0]);
    const k = placer(bin, -7.2, -1.3, 0.35);
    k(wood, box(2.2, 0.08, 1.15, 0, 0.82, 0), '#a87850');
    for (const s of [-1, 1]) {
      for (const y of [0.98, 1.16]) k(wood, box(2.2, 0.12, 0.05, 0, y, s * 0.56), '#b88458');
      for (const x of [-1.0, -0.35, 0.35, 1.0]) k(wood, box(0.06, 0.45, 0.06, x, 1.05, s * 0.57), '#7a5440');
      k(wood, at(new THREE.TorusGeometry(0.62, 0.05, 8, 32), 0.15, 0.66, s * 0.75), '#6a4838');
      k(tm.iron, at(new THREE.TorusGeometry(0.67, 0.016, 5, 32), 0.15, 0.66, s * 0.75), '#4a4450');
      for (let i = 0; i < 12; i++) k(wood, at(box(0.045, 0.6, 0.045), 0, 0.3, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(i / 12 * 6.283).setPosition(0.15, 0.66, s * 0.75)), '#9a6c48');
      k(wood, at(cyl(0.1, 0.1, 0.18, 12), 0.15, 0.66, s * 0.67, Math.PI / 2), '#6a4838');
      k(wood, limb([[-1.0, 0.8, s * 0.42], [-2.1, 0.45, s * 0.36], [-2.9, 0.05, s * 0.36]], 0.045, 0.035, 7, 8), '#a87850');
    }
    for (let i = 0; i < 260; i++) k(plain, at(new THREE.CylinderGeometry(0.006, 0.004, 0.34, 3, 1, true), (r() - 0.5) * 2.0, 0.9 + r() * 0.22 * (1 - Math.abs(r() - 0.5)), (r() - 0.5) * 1.0, 0, r() * 6.3, Math.PI / 2 + (r() - 0.5) * 0.7), i % 2 ? '#e0bc62' : '#c89c48', false);
    solid('cart', [-8.5, 0, -2.2], [-6.0, 1.3, -0.4]);
  }

  // ---------------------------------------------------------------- water crane, signal, telegraph line
  {
    w(tm.iron, at(lathe([[0.34, 0], [0.34, 0.25], [0.2, 0.4], [0.15, 3.4], [0.19, 3.5], [0.19, 3.75], [0.08, 3.95], [0, 4.0]], 20), -16.4, 0, -3.3), '#4a6c66');
    w(tm.iron, tube([[-16.4, 3.6, -3.3], [-16.4, 3.95, -3.8], [-16.4, 3.95, -4.9], [-16.4, 3.55, -5.25]], 0.11, 10), '#4a6c66');
    w(tm.iron, tube([[-16.4, 3.55, -5.25], [-16.35, 3.0, -5.32], [-16.3, 2.85, -5.4]], 0.09, 8), '#4a3830');
    w(tm.iron, tube([[-16.4, 3.4, -3.3], [-16.4, 3.85, -4.2]], 0.03, 5), '#2c262e');
    w(tm.iron, at(new THREE.TorusGeometry(0.19, 0.02, 6, 18), -16.4, 1.3, -3.08), '#a83a30');
    solid('water crane', [-16.75, 0, -3.65], [-16.05, 4, -2.95]);
    w(wood, limb([[13.6, 0, -7.8], [13.6, 5.6, -7.8]], 0.12, 0.08, 8, 3), '#e8e0d4');
    for (const y of [0.6, 1.8, 3.0]) w(plain, at(cyl(0.125, 0.12, 0.5, 10), 13.6, y, -7.8), '#b83c30');
    w(wood, at(box(1.3, 0.24, 0.05), 14.2, 5.25, -7.7, 0, 0, 0.55), '#c0402c'); w(wood, at(box(0.14, 0.25, 0.06), 14.55, 5.46, -7.69, 0, 0, 0.55), '#f4ecd8');
    w(tm.iron, box(0.22, 0.3, 0.2, 13.6, 5.0, -7.66), '#2c262e'); w(tm.iron, tube([[13.66, 5.1, -7.68], [13.7, 1.0, -7.68]], 0.01, 4), '#2c262e');
    for (let x = -62; x <= 64; x += 14) {
      w(wood, limb([[x, 0, -10.6], [x + (hash(x) - 0.5) * 0.2, 6.2, -10.6]], 0.13, 0.085, 7, 5), '#7c5c4c');
      for (const [y, wd] of [[6.05, 1.1], [5.65, 0.85]]) { w(wood, box(0.07, 0.07, wd, x, y, -10.6), '#6a4c40'); for (const s of [-1, 1]) w(plain, at(cyl(0.035, 0.025, 0.09, 7), x, y + 0.03, -10.6 + s * wd * 0.42), '#d8f0ec', false); }
      for (const [y, dz] of [[6.15, 0.46], [6.15, -0.46], [5.75, 0.36], [5.75, -0.36]]) if (x < 60) w(tm.iron, tube([[x, y, -10.6 + dz], [x + 3.5, y - 0.3, -10.6 + dz], [x + 7, y - 0.4, -10.6 + dz], [x + 10.5, y - 0.3, -10.6 + dz], [x + 14, y, -10.6 + dz]], 0.008, 3), '#3a3440', false);
    }
  }

  // ---------------------------------------------------------------- the station house with its bench, lamp and washing
  const linen: THREE.Group[] = [];
  {
    const h = placer(bin, 17.6, -0.4, -Math.PI / 2), ww = 5.4, d = 3.8, H = 2.8, glass = '#4c6c9c';
    h(plain, box(ww + 0.15, 0.4, d + 0.15, 0, 0.2, 0), '#8c7c80');
    h(wood, box(ww, H, d, 0, 0.4 + H / 2 - 0.2, 0), '#e0ac60');
    for (let u = -ww / 2 + 0.15; u < ww / 2; u += 0.3) h(wood, box(0.035, H - 0.2, 0.02, u, 0.4 + H / 2 - 0.2, d / 2 + 0.01), '#b88044', false);
    for (const s of [-1, 1]) { h(wood, box(0.16, H, 0.16, s * ww / 2, H / 2 + 0.2, d / 2), '#f4ecdc'); }
    for (const x of [-1.6, 1.6]) {
      h(wood, box(1.0, 1.25, 0.08, x, 1.65, d / 2 + 0.02), '#f4ecdc'); h(tm.iron, box(0.8, 1.05, 0.02, x, 1.65, d / 2 + 0.065), glass);
      h(wood, box(0.05, 1.05, 0.02, x, 1.65, d / 2 + 0.085), '#f4ecdc'); h(wood, box(0.8, 0.05, 0.02, x, 1.8, d / 2 + 0.085), '#f4ecdc'); h(wood, box(1.16, 0.12, 0.14, x, 2.34, d / 2 + 0.06), '#4c8070');
      for (const s of [-1, 1]) h(wood, box(0.34, 1.15, 0.05, x + s * 0.68, 1.65, d / 2 + 0.05), '#4c8070');
    }
    h(wood, box(1.05, 2.2, 0.08, 0, 1.3, d / 2 + 0.02), '#f4ecdc'); h(wood, box(0.85, 2.05, 0.05, 0, 1.23, d / 2 + 0.06), '#46695a');
    const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, 1.35); tri.closePath();
    for (const s of [-1, 1]) h(wood, new THREE.ExtrudeGeometry(tri, { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (ww / 2 - 0.05) - 0.04, H + 0.2, 0), '#d09c54');
    const hz = d / 2 + 0.6, len = Math.hypot(hz, 1.5), pitch = Math.atan2(1.5, hz);
    for (const s of [-1, 1]) {
      h(plain, at(box(ww + 0.7, 0.08, len), 0, H + 0.2 + 0.63, s * hz / 2, s * pitch), '#4c8474');
      for (let u = -ww / 2 - 0.3; u <= ww / 2 + 0.31; u += 0.42) h(plain, at(box(0.05, 0.05, len), u, H + 0.2 + 0.69, s * hz / 2, s * pitch), '#3c6c60', false);
      for (let u = -ww / 2 - 0.3; u <= ww / 2 + 0.3; u += 0.17) h(wood, at(new THREE.CircleGeometry(0.085, 8, Math.PI, Math.PI), u, H + 0.11, s * (hz - 0.01)), '#f4ecdc', false);
    }
    h(plain, box(0.5, 1.0, 0.5, 1.2, H + 1.6, 0), '#b45c40');
    // bench, bell, lamp post
    h(wood, box(1.7, 0.07, 0.4, -1.5, 0.48, d / 2 + 0.45), '#a87850'); h(wood, box(1.7, 0.3, 0.05, -1.5, 0.82, d / 2 + 0.25), '#a87850');
    for (const x of [-2.25, -0.75]) { h(tm.iron, box(0.07, 0.48, 0.36, x, 0.24, d / 2 + 0.45), '#2c262e'); h(tm.iron, box(0.05, 0.55, 0.05, x, 0.72, d / 2 + 0.26), '#2c262e'); }
    h(tm.iron, lathe([[0.15, 0], [0.11, 0.05], [0.09, 0.18], [0.04, 0.23], [0, 0.24]], 14).translate(0.85, 2.15, d / 2 + 0.22), '#d8a850');
    h(tm.iron, box(0.04, 0.04, 0.3, 0.85, 2.43, d / 2 + 0.15), '#2c262e');
    w(tm.iron, at(lathe([[0.16, 0], [0.08, 0.2], [0.05, 2.9], [0.07, 2.95]], 12), 14.4, 0, 2.4), '#2e4a44');
    w(plain, rbox(0.26, 0.34, 0.26, 0.05, 2).translate(14.4, 3.12, 2.4), '#fff0c0'); w(tm.iron, at(new THREE.ConeGeometry(0.25, 0.18, 8), 14.4, 3.38, 2.4), '#2e4a44');
    solid('station house', [15.7, 0, -3.1], [19.5, 4.6, 2.3]); solid('lamp', [14.25, 0, 2.25], [14.55, 3.4, 2.55]);
    // washing behind the house
    for (const z of [3.6, 7.0]) w(wood, limb([[19, 0, z], [19, 2.0, z]], 0.06, 0.05, 6, 2), '#7c5c4c');
    w(plain, tube([[19, 1.95, 3.6], [19, 1.78, 5.3], [19, 1.95, 7.0]], 0.008, 4), '#e8e0d4', false);
    const cloth = lam('st:linen', { side: THREE.DoubleSide, emissive: col('#4a4a60'), emissiveIntensity: 0.4 });
    [[4.2, 0.7, 0.8, '#f4f4f8'], [5.2, 0.5, 0.55, '#c8504a'], [6.2, 0.8, 0.95, '#e4ecf8']].forEach(([z, a, b, cc]) => {
      const lb = new Bin(), g = new THREE.Group(), q = new THREE.PlaneGeometry(a as number, b as number, 8, 6), p = q.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(p.getX(i) * 11) * (0.5 - p.getY(i) / (b as number)));
      q.computeVertexNormals(); lb.add(cloth, q.rotateY(Math.PI / 2).translate(0, -(b as number) / 2, 0), cc as string); lb.flush(g); g.position.set(19, 1.82, z as number); root.add(g); linen.push(g);
    });
  }

  // ---------------------------------------------------------------- the tarpaulin and the weapons
  {
    const geo = new THREE.PlaneGeometry(TARP.len, TARP.w, 150, 36).rotateX(-Math.PI / 2), p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), edge = Math.max(smooth((Math.abs(z) - 2.12) / 0.28), smooth((Math.abs(x) - TARP.len / 2 + 0.35) / 0.35));
      const fold = Math.pow(Math.max(0, Math.sin(x * 2.3 + z * 1.1 + 3 * noise(x * 0.6, z * 0.6, 3))), 8);
      p.setXYZ(i, x + TARP.x0 - TARP.len / 2, TARP.y - 0.004 + edge * (0.004 + 0.035 * fold + 0.018 * noise(x * 4, z * 4, 5)) + 0.005 * fold, z + TARP.z + edge * 0.05 * (noise(x * 1.7, z, 6) - 0.5));
    }
    geo.computeVertexNormals();
    const tm2 = new THREE.Mesh(geo, lam('st:tarp', { vertexColors: false, map: canvasSheet() })); tm2.receiveShadow = true; root.add(tm2);
    const rim = (z: number) => Array.from({ length: 43 }, (_, i): V3 => [TARP.x0 - i * 0.5, TARP.y + 0.006, TARP.z + z]);
    for (const s of [-1, 1]) w(plain, tube(rim(s * (TARP.w / 2)), 0.014, 5), '#857658', false);
    for (let x = TARP.x0 - 0.3; x > TARP.x0 - TARP.len; x -= 0.68) for (const s of [-1, 1]) w(tm.iron, at(new THREE.TorusGeometry(0.028, 0.008, 5, 12), x, TARP.y + 0.02, TARP.z + s * (TARP.w / 2 - 0.08), Math.PI / 2), '#c8a860', false);
    for (const [x, z] of [[0.12, -2.28], [0.15, 2.28], [20.85, -2.28], [20.86, 2.3], [5.3, -2.42], [10.6, 2.42], [15.7, -2.42], [5.6, 2.42]]) w(plain, lump(0.13, x * 3 + z).scale(1, 0.65, 0.85).translate(TARP.x0 - x, TARP.y + 0.06, TARP.z + z), '#a89c98');

    const rm = lam('st:rifle', { vertexColors: false, color: '#c4b4b0', map: loadTex(rifleTex), side: THREE.DoubleSide, emissive: col('#1c1418') });
    const lie = new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    for (const part of readBin(rifleBin)) inst(root, part.geo, rm, rifles.map(q => lie.clone().setPosition(...q)));
    // (lib/arms' outer merge drops the painted colours at present: paint it olive then; with colours it is used as painted)
    const mg = mortar(10), painted = !!mg.attributes.color;
    inst(root, mg, lam('st:mortar', { side: THREE.DoubleSide, emissive: col('#10140c'), vertexColors: painted, color: painted ? '#ffffff' : '#76845a' }), mortars.map(q => M4(q, [0, -Math.PI / 2, 0])));
    // every sabre but the last, which the scene lays in itself
    // merged here so that the painted colours of blade and hilt survive (lib/arms' sabreLow loses them)
    const sg = mergeGeometries([blade(3), hilt(5)].map(g => { g.deleteAttribute('aOut'); return g; }))!;
    inst(root, sg, bladeMat(c.sun), sabres.slice(0, -1).map((q, i) => M4(q, [0, (hash(i, 4) - 0.5) * 0.008, Math.PI / 2])));
  }

  // ---------------------------------------------------------------- the orchard
  const barkT = loadTex(barkUrl, { repeat: true }), bark = lam('st:bark', { map: barkT });
  const bloomM = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: col('#d0aaa6'), emissiveIntensity: 0.5 }), 0.022, 0.01);
  const near: THREE.Matrix4[] = [], far: THREE.Matrix4[] = [], close: THREE.Matrix4[] = [];
  const TREES: [number, number, number, boolean][] = [
    [-19, 4.3, 1.0, true], [-27.5, 4.2, 1.1, true], [-23, 14, 1.05, true], [-31.5, 13.8, 1.0, true], [-12.5, 14.6, 1.05, true], [-36.5, 6.5, 1.1, false],
    [-10.5, 20, 1.15, true], [10.5, 14.5, 1.1, true], [12.5, 6.8, 0.95, true], [-9, 30, 1.2, false], [-2, 24, 1.1, true], [6, 23.5, 1.15, true],
    [14, 25, 1.2, false], [2.5, 33, 1.25, false], [-17, 25, 1.1, false], [11, 36, 1.2, false], [-38.5, 16, 1.15, false], [-25, 27, 1.2, false],
    [-6.5, 41, 1.4, false], [4.5, 44, 1.45, false], [-15, 37, 1.35, false], [19, 33, 1.3, false], [-3, 52, 1.6, false], [13, 49, 1.5, false], [21, 18, 1.2, false], [-28, 40, 1.4, false]];
  {
    const trunks = new Bin(), put = (p: THREE.Vector3, k: number, hi: boolean, s: number, list = hi ? near : far) => {
      for (let i = 0; i < k; i++) list.push(M4([p.x + (r() - 0.5) * 0.42 * s, p.y + (r() - 0.5) * 0.36 * s, p.z + (r() - 0.5) * 0.42 * s], [r() * 6.3, r() * 6.3, r() * 6.3], (0.85 + r() * 0.65) * (hi ? 1.2 : 2.6)));
    };
    TREES.forEach(([x, z, s, hi], n) => {
      const t = tree(200 + n * 13, { base: [x, ground(x, z) - 0.05, z], trunk: 1.25 * s, r: 0.2 * s, spread: 1.0, levels: 3, kids: 3, len: 1.75 * s, up: 0.42, lean: (hash(n, 3) - 0.5) * 0.3, seg: 8, twig: 0.008 });
      t.wood.forEach((q, i) => trunks.add(bark, q, i < 8 ? '#e8ccc0' : '#c8a8a0'));
      for (const tip of t.tips) put(tip.p, hi ? (tip.level >= 3 ? 3 : 2) : 1, hi, s * 1.15);
      for (let k = 0; k < 9; k++) { const a = hash(k, n) * 6.3; trunks.add(bark, limb([[x, 0.25, z], [x + Math.cos(a) * 0.3, 0.04, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 0.55, -0.05, z + Math.sin(a) * 0.55]], 0.07 * s, 0.02, 6, 4), '#d8bcb0'); }
      solid('trunk', [x - 0.24, 0, z - 0.24], [x + 0.24, 2.0, z + 0.24]);
    });
    // long boughs that hang out over the tarpaulin, close past the lens
    for (const [x, z, s] of [[-19, 4.3, 1], [-27.5, 4.2, 1], [-23, 14, -1], [-31.5, 13.8, -1], [-12.5, 14.6, -1]] as const) for (let b = 0; b < 2; b++) {
      const dx = b ? -1.7 : 1.3, end = V(x + dx, 1.86 + 0.25 * b, TARP.z - s * 1.25 + (b - 0.5) * 0.3), from: V3 = [x, 1.5, z], mid: V3 = [x + dx * 0.45, 2.75, (z + end.z) / 2];
      trunks.add(bark, limb([from, mid, end.toArray() as V3], 0.07, 0.012, 6, 18, 0.2, b + 3), '#c8a8a0');
      const curve = new THREE.CatmullRomCurve3([V(...from), V(...mid), end.clone()]);
      for (let i = 4; i <= 14; i++) {
        const p = curve.getPoint(i / 14), q = p.clone().add(V((hash(i, b) - 0.5) * 0.7, (hash(i, b + 1) - 0.6) * 0.45, (hash(i, b + 2) - 0.5) * 0.6));
        trunks.add(bark, limb([p.toArray() as V3, q.toArray() as V3], 0.012, 0.005, 3, 2), '#c8a8a0');
        put(q, 3, true, 0.6, close); put(p, 1, true, 0.5, close);
      }
    }
    trunks.flush(root);
    const tints = [col('#ffffff'), col('#fff0f4'), col('#ffe0ea'), col('#fffaf0'), col('#f8c8d6')];
    const pick = (l: THREE.Matrix4[]) => l.map((_, i) => tints[Math.floor(hash(i, 21) * tints.length)]);
    inst(root, spray(5, 6, 0, 3), bloomM, close, pick(close)); inst(root, spray(6, 6, 1), bloomM, near, pick(near)); inst(root, spray(8, 3, 2, 1), bloomM, far, pick(far));
  }

  // ---------------------------------------------------------------- grass, dandelions, fallen petals
  {
    const grassM = sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: col('#1c2c08') }), 0.035, 0.22);
    const clear = (x: number, z: number) => !onTarp(x, z, 0.08) && ballast(z) < 0.1 && !(x > -0.6 && x < 1.8 && z > -2.85 && z < -1.9) && !(x > 15.6 && x < 19.6 && z > -3.2 && z < 2.4);
    const lists: THREE.Matrix4[][] = [[], []], cols = [col('#ffffff'), col('#e8f4c8'), col('#fff4b8'), col('#c8e4c0')];
    const sow = (n: number, x0: number, x1: number, z0: number, z1: number, k: number, s: number) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!clear(x, z) || trod(x, z) > r() * 0.55 || noise(x * 0.8, z * 0.8, 31) < 0.22) continue;
        lists[k].push(M4([x, ground(x, z) - 0.005, z], [0, r() * 6.3, 0], s * (0.6 + r() * 0.8)));
      }
    };
    sow(1700, -12, 9, -3.9, 9, 0, 0.8); sow(1200, -37, -12, 3.5, 14.5, 0, 0.8); sow(850, -13, 13, 9, 26, 1, 1.1); sow(600, -55, 30, -14, -7.3, 1, 1.3); sow(1000, -55, 40, 14, 55, 1, 1.5); sow(350, 9, 36, -3.8, 14, 1, 1.2);
    inst(root, tuft(2, 6, 0.2, 0.014), grassM, lists[0], cols, false); inst(root, tuft(3, 5, 0.3, 0.022), grassM, lists[1], cols, false);
    const heads: THREE.Matrix4[] = [], stems: THREE.Matrix4[] = [], puffs: THREE.Matrix4[] = [];
    for (let i = 0; i < 170; i++) {
      const cx = i % 3 === 0 ? -34 + r() * 22 : -9 + r() * 20, cz = i % 3 === 0 ? (r() < 0.5 ? 5.4 : 12.4) + (r() - 0.5) * 2 : -1 + r() * 17;
      for (let k = 0; k < 4; k++) {
        const x = cx + (r() - 0.5) * 0.8, z = cz + (r() - 0.5) * 0.8; if (!clear(x, z) || trod(x, z) > 0.4) continue;
        const y = ground(x, z), h = 0.07 + r() * 0.12;
        stems.push(M4([x, y + h / 2, z], [(r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3], [1, h, 1])); (r() < 0.1 ? puffs : heads).push(M4([x, y + h, z], [(r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6], 0.7 + r() * 0.6));
      }
    }
    inst(root, new THREE.CylinderGeometry(0.004, 0.004, 1, 3, 1, true), lam('st:stem', { vertexColors: false, color: '#78a838' }), stems, undefined, false);
    inst(root, new THREE.SphereGeometry(0.028, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), lam('st:dand', { vertexColors: false, color: '#ffd020', emissive: col('#6a4400') }), heads, undefined, false);
    inst(root, new THREE.IcosahedronGeometry(0.03, 1), lam('st:seed', { vertexColors: false, color: '#f4f4ee', emissive: col('#50505c'), flatShading: true }), puffs, undefined, false);
    const fallen: THREE.Matrix4[] = [], pg = new THREE.CircleGeometry(0.017, 4).scale(1, 0.75, 1).rotateX(-Math.PI / 2);
    const drop = (n: number, f: () => [number, number], lift: number) => { for (let i = 0; i < n; i++) { const [x, z] = f(); fallen.push(M4([x, (onTarp(x, z) ? TARP.y + 0.006 : ground(x, z) + lift * r()), z], [(r() - 0.5) * 0.5, r() * 6.3, (r() - 0.5) * 0.5], 0.7 + r() * 0.7)); } };
    for (const [x, z, s] of TREES) drop(170, () => { const a = r() * 6.3, d = Math.sqrt(r()) * 3.3 * s; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; }, 0.06);
    drop(900, () => [-9 + r() * 20, -3.6 + r() * 11], 0.012); drop(260, () => [TARP.x0 - r() * TARP.len, TARP.z + (r() - 0.5) * TARP.w], 0);
    inst(root, pg, sway(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: col('#8a5868'), emissiveIntensity: 0.5 }), 0.004, 0.01), fallen, [col('#ffffff'), col('#ffe4ec'), col('#f8c0d0')], false);
  }

  // ---------------------------------------------------------------- beyond: poplar lines, orchards, low hills
  {
    const crown = new THREE.IcosahedronGeometry(1, 1), p = crown.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * noise(p.getX(i) * 3.3 + p.getZ(i) * 2.1, p.getY(i) * 3.3, 41); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    crown.computeVertexNormals();
    const poplars: THREE.Matrix4[] = [], rounds: THREE.Matrix4[] = [];
    for (let b = 0; b < 34; b++) {
      const a = b / 34 * 6.283 + r() * 0.2, R = 62 + r() * 100, x0 = -8 + Math.cos(a) * R, z0 = 8 + Math.sin(a) * R, n = 5 + Math.floor(r() * 9), isP = r() < 0.55;
      for (let i = 0; i < n; i++) {
        const x = clamp(x0 - Math.sin(a) * i * 3 + r() * 2, -185, 185), z = clamp(z0 + Math.cos(a) * i * 3 + r() * 2, -195, 175), s = 0.8 + r() * 0.5, y = ground(x, z);
        if (isP) poplars.push(M4([x, y + 4 * s, z], [0, r() * 6, 0], [1.1 * s, 4.6 * s, 1.1 * s])); else rounds.push(M4([x, y + 1.6 * s, z], [0, r() * 6, 0], [2.4 * s, 1.9 * s, 2.4 * s]));
      }
    }
    const fm = lam('st:farwood', { vertexColors: false, emissive: col('#101c24') });
    inst(root, crown, fm, poplars, [col('#4c7c4c'), col('#5c8c48'), col('#3c6c50')], false, false);
    inst(root, crown, fm, rounds, [col('#f0d8e0'), col('#6c9c48'), col('#5c8c4c'), col('#e8c8d4')], false, false);
    for (const [x, z, sx, h, cc] of [[-130, -185, 100, 10, '#8cac88'], [50, -215, 130, 14, '#94b0a4'], [185, -110, 80, 9, '#8cac88'], [-205, 20, 70, 9, '#90ae8c'], [210, 60, 70, 8, '#90ae8c'], [60, 205, 100, 9, '#90ae8c'], [-110, 195, 90, 10, '#94b0a4']] as const) w(plain, new THREE.SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(sx, h, sx * 0.3).rotateY(Math.atan2(x, z)).translate(x, -0.6, z), cc, false);
  }
  bin.flush(root);

  const marks: Record<string, V3> = {
    crate: [0.6, 0, -2.4], rifle: [0.32, 0.86, -2.36], clerk: [0.2, 0, -3.3], taker: [1.0, 0, -1.4], hero: [0.55, 0, -1.35], sign: [-1, 0, 16.5], petal: [-0.35, 0.95, -2.4],
    door: [-0.6, FLOOR, -4.15], chimney: chimneyAt, tarp: [TARP.x0, 0, TARP.z],
  };
  QUEUE.forEach((q, i) => (marks[`queue${i}`] = q));
  const lg = sabres[sabres.length - 1];
  marks.lastGrip = [+lg[0].toFixed(3), lg[1], lg[2]]; marks.last = [+(lg[0] - 0.38).toFixed(3), lg[1], lg[2]];
  const white = new THREE.Color('#ffffff');
  const update = (s: State, cam: THREE.PerspectiveCamera) => {
    const t = s.t ?? 0, k = s.wind ?? 1;
    SWAY.uT.value = t; SWAY.uK.value = k;
    sky.group.position.set(cam.position.x, 0, cam.position.z); sky.set(0, -1, 0, white);
    linen.forEach((g, i) => (g.rotation.z = k * (0.14 + 0.09 * Math.sin(t * 2.3 + i * 1.9) + 0.04 * Math.sin(t * 4.7 + i))));
  };
  return { root, ground, solids, update, lights: [sunAt(c, [-1, 0, -1], 13)], pal: c.pal, marks };
};
export default station;
