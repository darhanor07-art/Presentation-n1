// Ағаштар: нағыз бұтақтар + мыңдаған жапырақ (әрқайсысы геометрия), желде қозғалады. Қарағаш, терек, жеміс ағашы; мезгілі түсімен беріледі.
import * as THREE from 'three';
import { Bin, clamp, col, hash, L, lerp, rng, smooth, tube, V, v3, vnoise } from './util';
import { U, worldMat } from './env';

export interface TreeO { h: number; trunk: number; r: number; spread: number; levels: number; kids: number; len: number; up: number; lean?: number; leaves: number; leaf: number; fuzz: number; top?: number }
export const SPECIES: Record<string, TreeO> = {
  elm: { h: 8, trunk: 2.5, r: .24, spread: .8, levels: 3, kids: 3, len: 2.7, up: .58, leaves: 9, leaf: .62, fuzz: .62 },
  poplar: { h: 12, trunk: 2.4, r: .21, spread: .2, levels: 3, kids: 4, len: 3.9, up: 1.9, leaves: 8, leaf: .55, fuzz: .45 },
  apple: { h: 4.6, trunk: 1.35, r: .15, spread: .85, levels: 3, kids: 3, len: 1.62, up: .5, leaves: 8, leaf: .44, fuzz: .42 },
  big: { h: 9.5, trunk: 2.9, r: .36, spread: .86, levels: 4, kids: 3, len: 2.7, up: .52, leaves: 6, leaf: .66, fuzz: .62 },
};
interface Tip { p: THREE.Vector3; d: THREE.Vector3 }
function grow(seed: number, o: TreeO) {
  const r = rng(seed), b = new Bin(), tips: Tip[] = []; const wood = '#8c7a66';
  const limb = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, lv: number) => {
    const side = V(r() - .5, r() - .5, r() - .5).multiplyScalar(len * .34), mid = from.clone().addScaledVector(dir, len * .5).add(side), end = from.clone().addScaledVector(dir, len).add(side.multiplyScalar(.4)); end.y += len * o.up * .22; const thin = lv >= o.levels;
    b.add(tube([from, mid, end], rad, thin ? .008 : rad * .6, thin ? 3 : lv === 1 ? 7 : 4, lv < 2 ? .3 : 0, seed + lv, thin ? 2 : lv === 1 ? 5 : 3), { uv: true, l: L.bark, k: .55, c: wood });
    if (lv >= o.levels - 1) { tips.push({ p: end, d: dir }); tips.push({ p: mid, d: dir }); if (thin) tips.push({ p: mid.clone().lerp(end, .5), d: dir }); } if (thin) return;
    const n = o.kids + (r() < .4 ? 1 : 0), turn = r() * 6.3; for (let k = 0; k < n; k++) { const a = turn + k / n * 6.283 + (r() - .5), t = k === 0 ? 1 : .35 + r() * .65, st = t > .5 ? mid.clone().lerp(end, t * 2 - 1) : from.clone().lerp(mid, t * 2), d = V(Math.cos(a) * o.spread, o.up + (r() - .5) * .5, Math.sin(a) * o.spread).addScaledVector(dir, .55).normalize(); limb(st, d, len * (.62 + r() * .22), rad * (t > .9 ? .6 : .45), lv + 1); } };
  const top = V((o.lean ?? 0) * o.trunk + (r() - .5) * .2, o.trunk, (r() - .5) * .2); b.add(tube([V(0, -.25, 0), V(.05, o.trunk * .45, -.04), top], o.r * 1.18, o.r * .8, 10, .3, seed, 7), { uv: true, l: L.bark, k: .55, c: wood });
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + r() * .5; b.add(tube([V(Math.cos(a) * o.r * .5, .34, Math.sin(a) * o.r * .5), V(Math.cos(a) * o.r * 1.35, .07, Math.sin(a) * o.r * 1.35), V(Math.cos(a) * o.r * 2.6, -.08, Math.sin(a) * o.r * 2.6)], o.r * .44, o.r * .12, 6, .3, seed + k, 4), { uv: true, l: L.bark, k: .55, c: wood }); }
  const n = o.kids + 1; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r() * 1.2, up = k === 0 ? 1.6 + o.up : o.up; limb(top.clone().add(V(0, -r() * o.trunk * .2, 0)), V(Math.cos(a) * o.spread, up, Math.sin(a) * o.spread).normalize(), o.len * (.8 + r() * .35), o.r * .55, 1); }
  return { b, tips };
}
/** жапырақты бұтақша суреттері: 2×2 түр, RGB – реңк, A – пішін */
function spray() { const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d')!, r = rng(41); for (let q = 0; q < 4; q++) { const H = W / 2; g.save(); g.beginPath(); g.rect((q % 2) * H, (q >> 1) * H, H, H); g.clip(); g.translate((q % 2) * H + H / 2, (q >> 1) * H + H * .97); const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); const k = Math.round(v * 255), L2 = g.createLinearGradient(-w, 0, w, 0); L2.addColorStop(0, `rgb(${k * .78 | 0},${k * .78 | 0},${k * .78 | 0})`); L2.addColorStop(.49, `rgb(${k * .86 | 0},${k * .86 | 0},${k * .86 | 0})`); L2.addColorStop(.52, `rgb(${k},${k},${k})`); L2.addColorStop(1, `rgb(${k * .94 | 0},${k * .94 | 0},${k * .94 | 0})`); g.fillStyle = L2; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 1.25, -l * .25, w * .95, -l * .72, 0, -l); g.bezierCurveTo(-w * .95, -l * .72, -w * 1.25, -l * .25, 0, 0); g.fill(); g.strokeStyle = `rgba(255,255,230,.34)`; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -l * .9); g.stroke(); g.restore(); };
    const bend = (r() - .5) * .5; g.strokeStyle = 'rgb(120,104,84)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(bend * 60, -H * .45, bend * 130, -H * .8); g.stroke(); const n = 11 + (q % 2) * 2; for (let i = 0; i < n; i++) { const u = i / (n - 1), t = .12 + u * .72, x = bend * 130 * t * t * 1.3, y = -H * t * .98, s = i % 2 ? 1 : -1, a = i === n - 1 ? bend : s * (1.25 - .55 * u) + (r() - .5) * .35, l = H * (.34 - .12 * Math.abs(u - .4)) * (.85 + .3 * r()); leaf(x, y, a, l, l * .24, .62 + .38 * r()); } for (let i = 0; i < 5; i++) { const u = r(), y = -H * (.25 + .55 * u); leaf(bend * 40, y, (r() - .5) * 2.4, H * .25, H * .062, .55 + .3 * r()); } g.restore(); }
  // мөлдір жердің түсін жапырақ реңкімен толтыру: шетінде қара жиек шықпайды
  const d = g.getImageData(0, 0, W, W), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 8) a[i] = a[i + 1] = a[i + 2] = 190; const t = new THREE.DataTexture(new Uint8Array(a.buffer), W, W, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }
let sprayT: THREE.DataTexture | null = null;
const LEAF_V = /* glsl */`out vec2 vQ;
in vec3 aP; in vec4 aR; in vec3 aN; uniform vec3 uC0, uC1, uC2; uniform float uFall, uLeafN; out vec3 vC; out vec3 vW;
#ifdef USE_INSTANCING
#endif
float shV(vec3 w, float b){ vec3 q = (uShM * vec4(w, 1.0)).xyz; vec2 e = abs(q.xy - .5); if (max(e.x, e.y) > .495) return 1.0; q.z -= uShK.z * 2.0 + b; return textureLod(uSh, q, 0.0); }
void main(){
  mat4 IM = mat4(1.0);
  #ifdef USE_INSTANCING
  IM = instanceMatrix;
  #endif
  float s = aR.w; vec3 c = aP; float ph = s * 40.0 + IM[3].x * .7; float gust = .5 + .5 * sin(uT * .9 + IM[3].x * .21 + IM[3].z * .17 + c.y * .2); c += (vec3(.05, .0, .03) * sin(uT * 1.1 + c.y * .5 + IM[3].z) + vec3(.03, .02, .02) * sin(uT * 2.3 + c.x * 1.7 + c.z)) * uWind * (.5 + gust) * smoothstep(1.0, 7.0, c.y);
  float fl = sin(uT * (3.0 + 3.0 * s) + ph) * .35 * uWind * (.5 + gust); float a = aR.x + fl * .4, b = aR.y + fl; vec3 ax = vec3(cos(a) * cos(b), sin(b), sin(a) * cos(b)), up = normalize(mix(vec3(0, 1, 0), aN, .5) + .5 * vec3(sin(a * 3.1), .3, cos(a * 2.3))), sd = normalize(cross(ax, up)), nn = cross(sd, ax); nn *= sign(nn.y + .001);
  float keep = step(s, uLeafN); vec3 q = c + (ax * position.y + sd * position.x + nn * position.z) * aR.z * keep; float vi = floor(fract(s * 31.7) * 4.0); vQ = (vec2(position.x + .5, 1.0 - position.y) * .98 + .01 + vec2(mod(vi, 2.0), floor(vi / 2.0))) * .5; vec4 w = modelMatrix * IM * vec4(q, 1.0); vW = w.xyz;
  vec3 N = normalize(mat3(modelMatrix) * mat3(IM) * normalize(aN * .75 + nn * .45)); vec3 cw = (modelMatrix * IM * vec4(c + aN * .25, 1.0)).xyz; float sh = shV(cw, .0004) * .8 + .2 * shV(cw + uSun * .7, .0); vec3 vd = normalize(vW - cameraPosition); float bk = max(dot(vd, uSun), 0.0), nl = clamp(dot(N, uSun) * .62 + .38, 0.0, 1.0);
  float in_ = aR.w * 0.0 + clamp(length(aN) , 0.0, 1.0); float ao = smoothstep(.05, .9, in_); vec3 al = mix(uC0, uC1, fract(s * 7.13) * .7 + .3 * ao); al = mix(al, uC2, smoothstep(.72, 1.0, fract(s * 13.7)) * .8); al *= .82 + .3 * fract(s * 23.1);
  vC = al * (uSunC * sh * (nl * .9 + (.06 + .55 * bk * bk * bk) * 1.1) * (.55 + .45 * ao) + mix(uGnd, uSky, N.y * .35 + .6) * (.36 + .64 * ao)); gl_Position = projectionMatrix * viewMatrix * w; }`;
const LEAF_F = `in vec3 vC; in vec3 vW; in vec2 vQ; uniform sampler2D uSpray; void main(){ vec4 t = texture(uSpray, vQ); vec2 px = vec2(length(dFdx(vQ)), length(dFdy(vQ))) * 512.0; float lod = log2(max(max(px.x, px.y), 1.0)); float a = t.a * (1.0 + lod * .22); if (a < .42) discard; vec3 vC_ = vC * (t.r * t.r * 1.55 + .12); vec3 c = vC_ + vC_ * lampAt(vW, normalize(vec3(0, -1, 0))) * .9; o = vec4(fogged(c, vW), 1.0); }`;
export const WOOD_TAG = 'wood';
/** бір түп ағаштың геометриясы (бір рет құрылып, көп жерге қойылады) */
export class TreeKind {
  wood: THREE.BufferGeometry; leaf: THREE.InstancedBufferGeometry | THREE.BufferGeometry; n: number; shadowLeaf: THREE.BufferGeometry; tips: Tip[];
  C: THREE.Vector3; R = 0;
  /** жеңіл нұсқа: жапырағы аз, бірақ ірі */
  lod(share: number, scale: number) { return this.leaves(Math.max(2, Math.round(this.o.leaves * share)), this.o.leaf * scale, 77); }
  trunkShadow() { return this.limbs ?? this.wood; } limbs: THREE.BufferGeometry | null = null;
  private leaves(cnt: number, big: number, sd0: number) { const r = rng(this.seed + sd0), o = this.o, C = this.C, R = this.R, P: number[] = [], A: number[] = [], N: number[] = [], Q: number[] = [], I: number[] = []; const Lf = [[-.5, 0, .04], [.5, 0, .04], [.5, 1, -.06], [-.5, 1, -.06]]; let k = 0;
    for (const t of this.tips) for (let i = 0; i < cnt; i++) { const p = t.p.clone().add(V(r() - .5, r() - .5, r() - .5).multiplyScalar(o.fuzz * 2 * Math.cbrt(r()))).addScaledVector(t.d, -r() * .3), n = p.clone().sub(C); const m = clamp(n.length() / R * 1.05, .02, 1); n.normalize().multiplyScalar(m); const a = r() * 6.283, b = (r() - .6) * 1.6, sz = big * (.7 + .7 * r()), sd = r(); for (const q of Lf) { P.push(q[0], q[1], q[2]); Q.push(p.x, p.y, p.z); A.push(a, b, sz, sd); N.push(n.x, n.y, n.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('aP', new THREE.Float32BufferAttribute(Q, 3)); lg.setAttribute('aR', new THREE.Float32BufferAttribute(A, 4)); lg.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); lg.setIndex(I); lg.boundingSphere = new THREE.Sphere(C.clone(), R + 1.5); return lg; }
  constructor(private seed: number, public o: TreeO) {
    const g = grow(seed, o); this.tips = g.tips; this.wood = g.b.geo(); const r = rng(seed + 5); const C = this.C = V(); g.tips.forEach(t => C.add(t.p)); C.multiplyScalar(1 / g.tips.length); let R = 0; g.tips.forEach(t => R = Math.max(R, t.p.distanceTo(C))); this.R = R; const big = o.leaf; const lg = this.leaves(o.leaves, big, 5); this.n = lg.index!.count / 6; this.leaf = lg;
    // көлеңке үшін: бұтақ ұшындағы кесек жапырақ шоқтары (аз үшбұрыш, жұмсақ теңбіл көлеңке)
    const S: number[] = [], J: number[] = []; let m = 0; g.tips.forEach((t, i) => { for (let q = 0; q < 3; q++) { const p = t.p.clone().add(V(r() - .5, r() - .5, r() - .5).multiplyScalar(o.fuzz * 1.5)), s = big * (.62 + r() * .45), ax = V(r() - .5, r() - .5, r() - .5).normalize(), bx = V(r() - .5, r() - .5, r() - .5).cross(ax).normalize(); for (const [u, v] of [[-1, -.4], [.2, -1], [1, .3], [-.1, 1]]) { S.push(p.x + (ax.x * u + bx.x * v) * s, p.y + (ax.y * u + bx.y * v) * s, p.z + (ax.z * u + bx.z * v) * s); } J.push(m, m + 1, m + 2, m, m + 2, m + 3); m += 4; } void i; });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); sg.setIndex(J); sg.boundingSphere = lg.boundingSphere.clone(); this.shadowLeaf = sg;
  }
}
export const leafMat = (c0: string, c1: string, c2: string) => worldMat(LEAF_V, LEAF_F, { uC0: { value: col(c0) }, uC1: { value: col(c1) }, uC2: { value: col(c2) }, uFall: { value: 0 }, uLeafN: { value: 1 }, uSpray: { value: sprayT ??= spray() } }, { side: THREE.DoubleSide });
void U; void hash; void lerp; void smooth; void v3; void vnoise;
