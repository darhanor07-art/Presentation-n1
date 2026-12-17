// The far layers of the street set: more panel blocks along both sides to z = -230 and behind the camera to z = +130 (cheap: one merged facade
// mesh with the windows baked into the tile, lit windows as additive overlays), second-row blocks in the gaps, the hill with the Almaty-style TV
// tower (red aviation lights blinking) and the Zailiysky Alatau as dark ridge silhouettes, the night sky (deep zenith, a warm city glow low down, a
// few stars, thin clouds), city lights along the horizon and ground fog. All of it a function of the palette name and t.
import * as THREE from 'three';
import { V3 } from './layout';
import * as X from './citytex';
import { bx, quad, put, merge, hash, planarUV, cy } from './citygeo';
import { tm } from './tex3';
import { glowTex } from './tex2';
import { inst, Item, LitLayer, litKey } from './streetblocks';
import { PalName, winDeath } from './streetstate';

// ------------------------------------------------------------------------------------------------ the palettes of the sky and the haze
export type SkyPal = { zen: string; mid: string; hor: string; glow: string; glowK: number; stars: number; cloud: string; cloudK: number; fog: string; fogK: number; ridge: string; ridgeFar: string; city: number };
export const SKY: Record<PalName, SkyPal> = {
  night:    { zen: '#0C1042', mid: '#1C2476', hor: '#3C3478', glow: '#FF9A50', glowK: 0.42, stars: 0.8, cloud: '#8F7CC8', cloudK: 1.0, fog: '#252C70', fogK: 1.0, ridge: '#080B28', ridgeFar: '#1E2458', city: 1 },
  strobe:   { zen: '#0C1042', mid: '#1C2476', hor: '#3C3478', glow: '#FF9A50', glowK: 0.42, stars: 0.7, cloud: '#8F7CC8', cloudK: 1.0, fog: '#252C70', fogK: 1.0, ridge: '#080B28', ridgeFar: '#1E2458', city: 1 },
  soul:     { zen: '#040C26', mid: '#0C2C56', hor: '#245C86', glow: '#7ABCE8', glowK: 0.3, stars: 0.6, cloud: '#3A6A9A', cloudK: 0.7, fog: '#2A5C86', fogK: 2.4, ridge: '#040A22', ridgeFar: '#143A62', city: 0.25 },
  corridor: { zen: '#070A32', mid: '#161C66', hor: '#3C3478', glow: '#FF9A50', glowK: 0.3, stars: 0.5, cloud: '#6A5C9A', cloudK: 0.3, fog: '#252C70', fogK: 0.5, ridge: '#080B28', ridgeFar: '#1E2458', city: 0.5 },
  dawn:     { zen: '#3848A0', mid: '#C27AAE', hor: '#FFB27A', glow: '#FFC888', glowK: 1.0, stars: 0, cloud: '#F0A0A0', cloudK: 0.9, fog: '#C898A8', fogK: 1.2, ridge: '#2A2458', ridgeFar: '#8A6A9E', city: 0.15 },
  predawn:  { zen: '#0A1250', mid: '#2A3E98', hor: '#7C9CE0', glow: '#F0B088', glowK: 0.7, stars: 0.3, cloud: '#8A9CD8', cloudK: 0.9, fog: '#34428A', fogK: 1.0, ridge: '#0A0E34', ridgeFar: '#2A3A74', city: 0.7 },
};
const C = (h: string) => { const c = new THREE.Color(); c.setStyle(h, THREE.NoColorSpace); return c; };   // display values, as written (the sky shader outputs display colours)
const Lc = (h: string) => new THREE.Color(h);                                                         // sRGB hex -> linear working colour (for the unlit meshes)

const SKY_FS = /* glsl */`
varying vec3 vDir; uniform vec3 uZen, uMid, uHor, uGlow, uCloud; uniform float uGlowK, uStars, uCloudK, uT;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = h3(vec3(i, 1.0)), b = h3(vec3(i + vec2(1, 0), 1.0)), c = h3(vec3(i + vec2(0, 1), 1.0)), d = h3(vec3(i + vec2(1, 1), 1.0)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float up = max(d.y, 0.0);
  vec3 col = mix(uHor, uMid, pow(smoothstep(0.0, 0.32, up), 0.8)); col = mix(col, uZen, smoothstep(0.22, 0.85, up));
  // the warm glow of the city low down, strongest toward the far end of the street (-z)
  float toward = 0.65 + 0.35 * max(0.0, dot(normalize(vec2(d.x, d.z) + 1e-4), vec2(0.0, -1.0)));
  col += uGlow * uGlowK * exp(-up * 7.0) * toward * 0.7;
  // thin clouds: streaks lit from below by the city glow
  if (d.y > 0.015) {
    vec2 p = d.xz / (d.y + 0.2) * 1.4; float c = fbm(p * vec2(0.8, 1.9) + vec2(uT * 0.004, 0.0)); c = smoothstep(0.42, 0.64, c) * smoothstep(0.015, 0.2, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
    vec3 cc = uCloud + uGlow * uGlowK * exp(-up * 5.0) * 0.5; col = mix(col, cc, c * uCloudK * 0.8);
    // stars
    vec3 sd = d * 700.0, id = floor(sd); float h = h3(id), tw = 0.6 + 0.4 * sin(uT * 2.0 + h * 40.0);
    float st = step(0.9988, h) * (0.4 + 0.6 * h3(id + 3.7)) * smoothstep(0.04, 0.35, up) * (1.0 - c * 0.9);
    col += vec3(1.0, 0.93, 0.82) * st * tw * uStars * 1.0;
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
  uniforms: { uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uGlowK: { value: 0 }, uStars: { value: 0 }, uCloudK: { value: 0 }, uT: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position,1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: SKY_FS,
});

// ------------------------------------------------------------------------------------------------ far blocks
type FarBlock = { x: number; z0: number; z1: number; floors: number; dir: 1 | -1; depth: number; tone: string };   // dir +1: the facade faces +x (a block on the left of the street)
const FB = 3.2, FH = 2.8;
const BLOCKS: FarBlock[] = [
  { x: -9.5, z0: -110, z1: -62, floors: 9, dir: 1, depth: 12, tone: '#C2B596' }, { x: -9.5, z0: -170, z1: -122, floors: 5, dir: 1, depth: 12, tone: '#CDBFA0' }, { x: -9.5, z0: -232, z1: -182, floors: 12, dir: 1, depth: 12, tone: '#B8AE96' },
  { x: 8.5, z0: -110, z1: -62, floors: 5, dir: -1, depth: 12, tone: '#D2CAAE' }, { x: 8.5, z0: -170, z1: -122, floors: 9, dir: -1, depth: 12, tone: '#C0B496' }, { x: 8.5, z0: -232, z1: -182, floors: 5, dir: -1, depth: 12, tone: '#CCC2A6' },
  { x: -9.5, z0: 24, z1: 74, floors: 9, dir: 1, depth: 12, tone: '#C9BC9C' }, { x: -9.5, z0: 86, z1: 134, floors: 5, dir: 1, depth: 12, tone: '#C0B496' }, { x: 8.5, z0: 26, z1: 76, floors: 5, dir: -1, depth: 12, tone: '#D2CAAE' }, { x: 8.5, z0: 88, z1: 136, floors: 9, dir: -1, depth: 12, tone: '#C4B898' },
  { x: -9.5, z0: 146, z1: 196, floors: 12, dir: 1, depth: 12, tone: '#BEB298' }, { x: 8.5, z0: 148, z1: 198, floors: 5, dir: -1, depth: 12, tone: '#CEC4A8' },
  // second row, seen through the gaps between the street's blocks
  { x: -34, z0: -62, z1: -30, floors: 12, dir: 1, depth: 14, tone: '#B6AC94' }, { x: 34, z0: -66, z1: -34, floors: 9, dir: -1, depth: 14, tone: '#C2B89C' }, { x: -34, z0: -118, z1: -86, floors: 9, dir: 1, depth: 14, tone: '#BDB19A' }, { x: 36, z0: -122, z1: -88, floors: 12, dir: -1, depth: 14, tone: '#B4AA92' },
  { x: -40, z0: 14, z1: 40, floors: 9, dir: 1, depth: 14, tone: '#C4B89C' }, { x: 40, z0: 18, z1: 46, floors: 12, dir: -1, depth: 14, tone: '#BAB09A' },
];
const buildCloser = (root: THREE.Group, lits: LitLayer[]) => {
  // a long block closing the street far behind the camera (z = 220), its facade facing -z, windows baked in the tile and lit ones over them
  const W = 160, H = 8 * FH, z = 220, g = put(new THREE.PlaneGeometry(W, H), 0, H / 2, z, 0, Math.PI, 0), p = g.attributes.position as THREE.BufferAttribute, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + W / 2) / 6.4; uv[i * 2 + 1] = p.getY(i) / FH; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  root.add(new THREE.Mesh(g, tm('farFacade#BFB397', X.farFacadeTex('BFB397', '#BFB397'), { rough: 0.9, bump: 2.2, rep: [1, 1] })));
  root.add(new THREE.Mesh(put(new THREE.PlaneGeometry(W, 14), 0, H + 0.02, z + 7, -Math.PI / 2, 0, 0), new THREE.MeshStandardMaterial({ color: '#2A2A34', roughness: 0.9 })));
  const winGeo = quad(1.5, 1.45, 0, 0, 0), LW = [0, 1, 2, 3].map((v) => new LitLayer(winGeo, new THREE.MeshBasicMaterial({ map: X.litTex(v), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); lits.push(...LW);
  for (let k = 0; k < Math.floor(W / 6.4); k++) for (let fl = 0; fl < 8; fl++) { const key = 777000 + k * 31 + fl; if (hash(key, 3) > 0.3) continue; const hh = hash(key, 4); LW[hh < 0.4 ? 0 : hh < 0.68 ? 1 : hh < 0.82 ? 2 : 3].add({ p: [-W / 2 + k * 6.4 + 1.2, fl * FH + 1.3, z - 0.03], ry: Math.PI }, 1.1, winDeath(hash(key, 5)), 0); }
  for (const l of LW) if (l.items.length) root.add(l.build(2));
};
const buildFarBlocks = (root: THREE.Group, lits: LitLayer[]) => {
  buildCloser(root, lits);
  const facade: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [], ends: THREE.BufferGeometry[] = [], bits: THREE.BufferGeometry[] = [];
  const winGeo = quad(1.5, 1.45, 0, 0, 0), balGeo = quad(2.7, 1.2, 0, 0, 0);
  const LW = [0, 1, 2, 3].map((v) => new LitLayer(winGeo, new THREE.MeshBasicMaterial({ map: X.litTex(v), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  const LB = [0, 1, 2].map((v) => new LitLayer(balGeo, new THREE.MeshBasicMaterial({ map: X.balcLitTex(v), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  lits.push(...LW, ...LB);
  BLOCKS.forEach((b, bi) => {
    const H = b.floors * FH, len = b.z1 - b.z0, zm = (b.z0 + b.z1) / 2, xc = b.x - b.dir * b.depth / 2;
    // the street-facing plane: UV in tile units shifted so the tile starts at the block's first module (a window bay)
    const f = put(new THREE.PlaneGeometry(len, H), b.x, H / 2, zm, 0, b.dir === 1 ? Math.PI / 2 : -Math.PI / 2, 0);
    const uv = new Float32Array((f.attributes.position.count) * 2), p = f.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); const d = b.dir === 1 ? b.z1 - z : z - b.z0; uv[i * 2] = d / 6.4 + hash(bi, 1) * 0 + 0; uv[i * 2 + 1] = y / FH; }
    f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); (f as THREE.BufferGeometry & { _tone?: string })._tone = b.tone;
    facade.push(f);
    roofs.push(put(new THREE.PlaneGeometry(b.depth, len), xc, H + 0.02, zm, -Math.PI / 2, 0, 0));
    for (const zz of [b.z0, b.z1]) { const e = put(new THREE.PlaneGeometry(b.depth, H), xc, H / 2, zz, 0, zz === b.z1 ? 0 : Math.PI, 0); ends.push(planarUV(e)); }
    bits.push(bx(b.depth + 0.3, 0.5, 0.3, xc, H + 0.25, b.z1), bx(b.depth + 0.3, 0.5, 0.3, xc, H + 0.25, b.z0), bx(0.3, 0.5, len, b.x, H + 0.25, zm), bx(3.4, 2.4, 3.0, xc, H + 1.2, zm + (hash(bi, 3) - 0.5) * len * 0.4));
    // lit windows: bay k of floor f sits at d = tile*6.4 + (k even ? 1.2 : 4.88) from the block's first edge
    const nb = Math.floor(len / 3.2);
    for (let k = 0; k < nb - 1; k++) for (let fl = 0; fl < b.floors; fl++) {
      const key = bi * 10000 + k * 100 + fl, odd = k % 2 === 1, d = Math.floor(k / 2) * 6.4 + (odd ? 4.88 : 1.2), z = b.dir === 1 ? b.z1 - d : b.z0 + d, y = fl * FH + (odd ? 1.66 : 1.3);
      if (hash(key, 3) > 0.34) continue;
      const hh = hash(key, 4), death = winDeath(hash(key, 5)), it: Item = { p: [b.x + b.dir * 0.03, y, z], ry: b.dir === 1 ? Math.PI / 2 : -Math.PI / 2 };
      if (odd) LB[Math.floor(hh * 3)].add(it, 1.1, death, 0); else LW[hh < 0.4 ? 0 : hh < 0.68 ? 1 : hh < 0.82 ? 2 : 3].add(it, 1.15, death, 0);
    }
  });
  // facade meshes grouped by tone (one material each), the rest merged
  const byTone = new Map<string, THREE.BufferGeometry[]>();
  facade.forEach((g) => { const k = (g as THREE.BufferGeometry & { _tone?: string })._tone!; (byTone.get(k) ?? byTone.set(k, []).get(k)!).push(g); });
  for (const [tone, gs] of byTone) { const m = new THREE.Mesh(merge(gs), tm('farFacade' + tone, X.farFacadeTex(tone.slice(1), tone), { rough: 0.9, bump: 2.2, rep: [1, 1] })); root.add(m); }
  root.add(new THREE.Mesh(merge(ends), tm('panelFarEnd', X.panelTex('B', '#D6CFB4', '#C4BCA0'), { rough: 0.9, bump: 2.4, rep: [1 / 6, 1 / 6], color: '#BDB6A8' })));
  root.add(new THREE.Mesh(merge(roofs), new THREE.MeshStandardMaterial({ color: '#2A2A34', roughness: 0.9 })));
  root.add(new THREE.Mesh(merge(bits), X.M.concrete([1 / 1.5, 1 / 1.5], '#8A8890')));
  for (const l of [...LW, ...LB]) if (l.items.length) root.add(l.build(2));
};

// ------------------------------------------------------------------------------------------------ the TV tower on its hill, and the mountains
const n1 = (x: number, s: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
const ridgeN = (x: number, s: number) => 1 - Math.abs(2 * n1(x, s) - 1);
const ridgeGeo = (w: number, hMax: number, seed: number) => {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 360;
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = (u - 0.5) * w;
    const r = 0.5 * ridgeN(u * 7, seed) + 0.3 * ridgeN(u * 19 + 3, seed + 1) + 0.14 * ridgeN(u * 53 + 7, seed + 2) + 0.06 * ridgeN(u * 141, seed + 3);
    const y = hMax * (0.14 + 0.86 * Math.pow(r, 1.6));
    pos.push(x, -40, 0, x, y, 0); const k = Math.min(1, y / hMax), snow = Math.max(0, (k - 0.62) / 0.38);
    col.push(0, 0, 0, 0.8 + 0.4 * k + snow * 1.6, 0.85 + 0.4 * k + snow * 1.7, 1.0 + 0.4 * k + snow * 2.2);
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
};
const buildTower = (root: THREE.Group) => {
  // a lattice base (four legs braced to a mast), a concrete shaft, an observation pod, a needle: the Almaty tower on Kok-Tobe, dark against the sky
  const g = new THREE.Group(); g.position.set(70, 0, -560); g.scale.setScalar(0.45); root.add(g);
  const parts: THREE.BufferGeometry[] = [];
  const H0 = 60;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    parts.push(cy(1.2, 0.8, 1, 0, 0, 0, 5)); const a = new THREE.Vector3(sx * 22, 0, sz * 22), b = new THREE.Vector3(sx * 4, H0, sz * 4), dir = b.clone().sub(a), len = dir.length();
    const leg = new THREE.CylinderGeometry(1.1, 1.6, len, 6); leg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); leg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); parts.push(leg);
  }
  for (let k = 1; k < 8; k++) { const y = (k / 8) * H0, r = 22 - (k / 8) * 18; parts.push(bx(r * 2, 1.2, 1.2, 0, y, r), bx(r * 2, 1.2, 1.2, 0, y, -r), bx(1.2, 1.2, r * 2, r, y, 0), bx(1.2, 1.2, r * 2, -r, y, 0)); }
  parts.push(cy(4, 3.2, 150, 0, H0 + 75, 0, 10), cy(3.2, 2.6, 60, 0, H0 + 180, 0, 8), cy(9, 9, 4, 0, H0 + 132, 0, 14), cy(11, 11, 10, 0, H0 + 140, 0, 14), cy(9, 9, 4, 0, H0 + 148, 0, 14), cy(0.9, 0.5, 70, 0, H0 + 245, 0, 6));
  g.add(new THREE.Mesh(merge(parts), new THREE.MeshBasicMaterial({ color: '#0A0C26', fog: false })));
  const lights: THREE.Sprite[] = [];
  for (const y of [H0 + 142, H0 + 214, H0 + 280]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#FF2A1A', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); s.position.set(0, y, 0); s.scale.setScalar(15); g.add(s); lights.push(s); }
  // the observation pod glows warm, a floodlit base, a few lights up the shaft
  const warm: THREE.Sprite[] = [];
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#FFC070', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, opacity: 0.9 })); s.position.set(Math.cos(a) * 11, H0 + 140, Math.sin(a) * 11); s.scale.setScalar(5); g.add(s); warm.push(s); }
  const flood = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#FF9A50', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, opacity: 0.5 })); flood.position.set(0, 20, 0); flood.scale.set(120, 80, 1); g.add(flood);
  return { g, lights };
};

// ------------------------------------------------------------------------------------------------ everything far
export type FarRig = { root: THREE.Group; update: (t: number, pal: PalName, cam: V3) => void };
export const buildFar = (): FarRig => {
  const root = new THREE.Group(), lits: LitLayer[] = [];
  // sky dome (follows the camera)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), skyMat()); sky.renderOrder = -10; sky.frustumCulled = false; root.add(sky);
  buildFarBlocks(root, lits);
  // ground beyond the street's end: a rising dark slope to the hill and the mountains
  const slope = new THREE.PlaneGeometry(2600, 1460, 60, 40); slope.rotateX(-Math.PI / 2); slope.translate(0, 0, -970);
  const sp = slope.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), u = Math.max(0, (-z - 240) / 700); const hill = 52 * Math.exp(-(((x - 70) / 260) ** 2 + ((z + 560) / 200) ** 2)); sp.setY(i, -0.06 + u * u * 120 + hill + 6 * Math.min(1, u * 3) * Math.sin(x * 0.01 + z * 0.013)); }
  slope.computeVertexNormals();
  const slopeMat = new THREE.MeshBasicMaterial({ color: '#0C1030', fog: false }); const sl = new THREE.Mesh(slope, slopeMat); root.add(sl);
  const tower = buildTower(root); tower.g.position.y = 52 + 1;
  // mountains: three ridges, the farthest palest (aerial perspective), a cold light on the peaks
  const ridgeMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), ridges: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; far: number }[] = [];
  [[-1700, 600, 3, 0, 0.0], [-1400, 420, 7, 0, 0.5], [-1150, 280, 11, 0, 1.0]].forEach(([z, h, seed, , far], i) => { const m = new THREE.Mesh(ridgeGeo(5200, h, seed), ridgeMat()); m.position.set(-100 + i * 120, 0, z); root.add(m); ridges.push({ m, mat: m.material as THREE.MeshBasicMaterial, far }); });
  // city lights across the horizon: warm points low over the slope and between the far blocks
  const cl: Item[] = [];
  for (let i = 0; i < 900; i++) { const z = -250 - Math.pow(hash(i, 1), 1.4) * 520, x = (hash(i, 2) - 0.5) * 900; const slopeY = Math.max(0, (-z - 240) / 700) ** 2 * 120; const y = slopeY + 1 + hash(i, 3) * 8; cl.push({ p: [x, y, z], s: 1.6 + hash(i, 4) * 3.4, c: ['#FFB060', '#FFD890', '#FFFFFF', '#FF9A4A', '#9ABCFF'][Math.floor(hash(i, 5) * 5)] }); }
  const cityMat = new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, opacity: 0.8 });
  const city = inst(new THREE.PlaneGeometry(1, 1), cityMat, cl, { order: -3 }); root.add(city);
  const cityBillboard = (cam: V3) => { city.quaternion.identity(); void cam; };
  // ground fog: soft puffs along the street axis (sprites face the camera)
  const fogs: { s: THREE.Sprite; base: number; z: number; y: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const z = i < 30 ? -14 - i * 7.5 + hash(i, 6) * 4 : 6 - (i - 30) * 5 - hash(i, 7) * 20, x = (hash(i, 8) - 0.5) * 22, y = 0.4 + hash(i, 9) * 2.4;
    const m = new THREE.SpriteMaterial({ map: X.hazeTex(), color: '#252C70', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false });
    const s = new THREE.Sprite(m); s.position.set(x, y, z); s.scale.set(16 + hash(i, 10) * 18, 4 + hash(i, 11) * 3.5, 1); s.renderOrder = 5; root.add(s); fogs.push({ s, base: 0.5 + hash(i, 12) * 0.5, z, y });
  }
  const cWork = new THREE.Color();
  const update = (t: number, pal: PalName, cam: V3) => {
    const P = SKY[pal] ?? SKY.night, u = (sky.material as THREE.ShaderMaterial).uniforms;
    sky.position.set(...cam);
    u.uZen.value.copy(C(P.zen)); u.uMid.value.copy(C(P.mid)); u.uHor.value.copy(C(P.hor)); u.uGlow.value.copy(C(P.glow)); u.uCloud.value.copy(C(P.cloud)); u.uGlowK.value = P.glowK; u.uStars.value = P.stars; u.uCloudK.value = P.cloudK; u.uT.value = t;
    const k = litKey(t, pal); lits.forEach((l) => l.apply(t, pal, k));
    // silhouettes take the palette: near ridge darkest, far ridge hazy
    ridges.forEach((r) => { cWork.copy(Lc(P.ridge)).lerp(Lc(P.ridgeFar), 0.35 + 0.65 * r.far); r.mat.color.copy(cWork); });
    (slopeMat.color as THREE.Color).copy(Lc(P.ridge)).lerp(Lc(P.ridgeFar), 0.25);
    ((tower.g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(Lc(P.ridge)).lerp(Lc(P.ridgeFar), 0.12);
    tower.lights.forEach((s, i) => { const blink = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 0.9); (s.material as THREE.SpriteMaterial).opacity = (pal === 'dawn' ? 0.4 : 1) * (0.35 + 0.65 * blink * blink); });
    cityMat.opacity = 0.8 * P.city; cityMat.color.setScalar(pal === 'dawn' ? 0.3 : 1);
    cityBillboard(cam);
    // fog: more of it in the soul world, thin at night; coloured like the haze; fades near the camera so it never fogs a face
    fogs.forEach((f, i) => { const m = f.s.material as THREE.SpriteMaterial; m.color.copy(Lc(P.fog)); const dist = Math.hypot(f.s.position.x - cam[0], f.z - cam[2]); const near = Math.min(1, Math.max(0, (dist - 5) / 18)); m.opacity = Math.min(0.55, 0.1 * P.fogK * f.base * near) * (i >= 30 && pal !== 'soul' ? 0.6 : 1); f.s.position.y = f.y + 0.15 * Math.sin(t * 0.3 + i); });
  };
  return { root, update };
};
