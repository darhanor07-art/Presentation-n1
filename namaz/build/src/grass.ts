// Шөп: әр сабағы бөлек нағыз геометрия, камера айналасында шексіз оралып тұрады. Орны мен түрін видеокарта есептейді, процессор тек көрінетін шаршыларды береді.
import * as THREE from 'three';
import { hash, rng, v3 } from './util';
import { U, worldMat } from './env';
import { LANDF, maskAt } from './land';

const MAXB = 120;
const WIND = /* glsl */`
vec2 windAt(vec2 p, float seed, float u){ vec2 wd = vec2(.92, .39); float ph = dot(p, wd); float g = .5 + .5 * sin(ph * .33 - uT * 1.7 + 2.0 * sin(dot(p, vec2(-.39, .92)) * .13 + uT * .21)); g = g * g * (.6 + .4 * sin(ph * .071 - uT * .5)); float fl = sin(uT * 4.1 + seed * 40.0 + ph * 1.7); return wd * uWind * (.05 + .28 * g + .020 * fl) + vec2(-wd.y, wd.x) * uWind * .018 * sin(uT * 3.1 + seed * 60.0); }
`;
const VS = (near: boolean, M: number) => /* glsl */`
in vec4 aB; uniform vec3 uBlk[${MAXB}]; uniform vec4 uR; uniform float uCell, uTall, uDense; out vec3 vC; out float vF; out vec3 vW;
${LANDF}
${WIND}
float shV(vec3 w){ vec3 q = (uShM * vec4(w, 1.0)).xyz; vec2 e = abs(q.xy - .5); if (max(e.x, e.y) > .495) return 1.0; q.z -= uShK.z * 2.5; return textureLod(uSh, q, 0.0); }
void main(){
  int b = gl_InstanceID / ${M * M}, c = gl_InstanceID - b * ${M * M}; vec2 id = uBlk[b].xy + vec2(float(c % ${M}), float(c / ${M})); vec2 r = h22(id * 1.37 + 3.1), r2 = h22(id * .91 + 71.3); float r3 = h21(id + 17.7); vec2 p = (id + r) * uCell;
  float u = position.y, side = position.x; vec4 m = maskAt(p), f = field(p); vec3 se = season(p); float d = length(vec3(p.x, hgt(p) * .0, p.y) - vec3(cameraPosition.x, 0.0, cameraPosition.z)); d = length(vec2(d, max(cameraPosition.y - hgt(p) - 3.0, 0.0) * .8));
  float cover = 1.0 - smoothstep(.08, .5, max(m.r, max(m.g, m.b))); float vg = f.g, tn = f.r;
  float k = smoothstep(uR.x, uR.x + uR.y + .01, d + (r3 - .5) * uR.y) * (1.0 - smoothstep(uR.z - uR.w, uR.z, d + (r.x - .5) * uR.w));
  float h0 = hgt(p); float town = smoothstep(118.0, 50.0, length(p - vec2(4.0, 0.0))), riv = smoothstep(46.0, 16.0, abs(p.x - 98.0)), gk = clamp(max(town * .85, riv * .9) + se.z * .8 + (f.b - .5) * .5, 0.0, 1.0) * (1.0 - .9 * se.y);
  k *= step(r2.x, .3 + vg * 1.5) * cover * step(r2.y, uDense) * smoothstep(52.0, 26.0, h0) * smoothstep(-.75, -.2, h0) * (1.0 - se.x * .85);
  float typ = r3, feather = step(.55, tn) * step(typ, (tn - .5) * 3.0) * (1.0 - gk), stalk = (1.0 - feather) * step(.82, typ);
  float hs = uTall * (.42 + 1.05 * vg * vg + .15 * vg) * (.7 + .6 * r2.y) * mix(.55, 1.0, cover) * mix(1.0, .72, gk * .7);
  hs *= .4 + .6 * k; float kind = aB.w; float az = aB.x + r.x * 6.283, W = ${near ? '1.0' : '1.9'};
  float long_ = step(.5, kind) * max(feather, stalk); float h = mix(.16 + .28 * aB.z, .40 + .22 * aB.z, long_) * hs; float out_ = aB.y; float lean = mix(.6 * (.25 + out_ + .5 * aB.z), .18 + .25 * aB.z, long_), dr = .25 + .3 * aB.z;
  vec2 dir = vec2(cos(az), sin(az)), sd = vec2(cos(az + 1.5708 + (aB.z - .5) * 1.2), sin(az + 1.5708 + (aB.z - .5) * 1.2)); float t = u; float rr = h * lean * pow(t, 1.8);
  vec3 q = vec3(dir.x * (rr + out_ * .11 * W), h * (t - dr * lean * t * t * t) - .01, dir.y * (rr + out_ * .11 * W));
  vec2 wv = windAt(p, r3 + aB.z * .2, u); vec2 off = wv * h * (.35 + u * u) * 1.5; if (long_ > .5) off *= 1.5; q.xz += off; q.y -= dot(off, off) * .55 / max(.25, h + .1);
  float w = (long_ > .5 ? mix(.005, .0035, feather) : .012) * W * (.7 + .6 * aB.z); float wid = w * max(0.0, 1.0 - pow(t, 1.7) * .96);
  if (long_ > .5) { float hd = smoothstep(.72, .84, t) * smoothstep(1.02, .9, t); wid = w * .7 + hd * mix(.010, .018, feather) * W; }
  q.xz += sd * side * wid; vec3 wp = vec3(p.x, h0, p.y) + q * step(.02, k);
  // камераға тым жақын шөп жоғалады: объективті жаппайды
  float dl = distance(wp, cameraPosition); wp = mix(vec3(p.x, h0 - .02, p.y), wp, smoothstep(.45, .95, dl)); if (k < .02) wp = vec3(p.x, h0 - .3, p.y);
  // түсі
  vec3 bs = ${v3('#4a3c30')}; float a1 = smoothstep(.24, .42, tn), a2 = smoothstep(.6, .76, tn); vec3 mid = mix(mix(${v3('#8a6e44')}, ${v3('#a88a46')}, a1), ${v3('#a89c74')}, a2), tip = mix(mix(${v3('#cdb070')}, ${v3('#e6c878')}, a1), ${v3('#f4e8b8')}, a2);
  float g2 = smoothstep(.1, .6, gk * 1.3 - fract(r3 * 7.3) * .3); bs = mix(bs, ${v3('#22382a')}, g2); mid = mix(mid, mix(${v3('#44752a')}, ${v3('#6c9434')}, tn), g2); tip = mix(tip, mix(${v3('#9cc448')}, ${v3('#cfdc74')}, tn), g2);
  mid = mix(mid, ${v3('#b8742a')}, se.y * .8); tip = mix(tip, ${v3('#eab24e')}, se.y * .8);
  vec3 cl = u < .45 ? mix(bs, mid, u / .45) : mix(mid, tip, (u - .45) / .55); if (long_ > .5) cl = mix(mix(cl, ${v3('#c8a66e')}, smoothstep(.6, .8, u)), mix(${v3('#b8a47e')}, ${v3('#f2ead4')}, u), feather); cl *= .82 + .36 * fract(r3 * 13.7);
  float sh = shV(vec3(p.x, h0 + .12, p.y)) ; vec3 n = normalize(vec3(dir.x * .5, .8, dir.y * .5)); vec3 vd = normalize(wp - cameraPosition); float bk = max(dot(vd, uSun), 0.0), tr = long_ > .5 ? .5 : u * u;
  vec3 amb = mix(uGnd, uSky, .55 + .35 * u) * (.45 + .55 * u); float nl = clamp(dot(n, uSun) * .7 + .3, 0.0, 1.0); vC = cl * (uSunC * sh * (nl * (.35 + .65 * u) + tr * (.10 + .62 * bk * bk)) + amb); vW = wp; vF = 1.0;
  ${near ? '' : ''}
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FS = /* glsl */`in vec3 vC; in float vF; in vec3 vW; void main(){ vec3 c = vC + vC * lampAt(vW, vec3(0, 1, 0)) * .8; o = vec4(fogged(c, vW), 1.0); }`;
const COMBV = (M: number) => /* glsl */`
in vec4 aB; uniform vec3 uBlk[${MAXB}]; uniform vec4 uR; uniform float uCell, uTall, uDense; out vec3 vC; out float vF; out vec3 vW;
${LANDF}
void main(){ int b = gl_InstanceID / ${M * M}, c = gl_InstanceID - b * ${M * M}; vec2 id = uBlk[b].xy + vec2(float(c % ${M}), float(c / ${M})); vec2 r = h22(id * 1.37 + 9.1), r2 = h22(id * .91 + 31.3); vec2 p = (id + r) * uCell; vec4 m = maskAt(p), f = field(p); vec3 se = season(p); float d = distance(p, cameraPosition.xz), h0 = hgt(p); d = length(vec2(d, max(cameraPosition.y - h0 - 3.0, 0.0) * .8));
  float cover = 1.0 - smoothstep(.05, .4, max(m.r, max(m.g, m.b))); float k = smoothstep(uR.x, uR.x + uR.y, d) * (1.0 - smoothstep(uR.z - uR.w, uR.z, d)) * cover * step(r2.x, .25 + f.g * 1.3) * smoothstep(50.0, 20.0, h0) * smoothstep(-.6, .1, h0) * (1.0 - se.x);
  float a = atan(cameraPosition.x - p.x, cameraPosition.z - p.y) + (r.y - .5) * 1.2; float hs = uTall * (.35 + 1.0 * f.g * f.g) * (.6 + .8 * r2.y) * k; vec2 q = vec2(position.x, position.z) * (.8 + .5 * r.x); vec3 wp = vec3(p.x + cos(a) * q.x + sin(a) * q.y, h0 - .03 + position.y * hs, p.y - sin(a) * q.x + cos(a) * q.y); wp.xz += vec2(.92, .39) * uWind * position.y * hs * .2 * (sin(dot(p, vec2(.3, .13)) - uT * 1.7)); if (k < .02) wp = vec3(p.x, h0 - .5, p.y);
  float u = aB.x, tn = f.r, a1 = smoothstep(.24, .42, tn), a2 = smoothstep(.6, .76, tn), town = smoothstep(118.0, 50.0, length(p - vec2(4.0, 0.0))), riv = smoothstep(46.0, 16.0, abs(p.x - 98.0)), gk = clamp(max(town * .85, riv * .9) + se.z * .8 + (f.b - .5) * .5, 0.0, 1.0) * (1.0 - .9 * se.y);
  vec3 lo = mix(mix(${v3('#7c6444')}, ${v3('#967c46')}, a1), ${v3('#9a8e64')}, a2), hi = mix(mix(${v3('#cca264')}, ${v3('#e4c26c')}, a1), ${v3('#ece0b0')}, a2); lo = mix(lo, ${v3('#4e7030')}, smoothstep(.2, .7, gk)); hi = mix(hi, ${v3('#a8bc58')}, smoothstep(.2, .7, gk)); vec3 cl = mix(lo, hi, u) * (.85 + .3 * r2.y);
  vec3 vd = normalize(wp - cameraPosition); float bk = max(dot(vd, uSun), 0.0); vC = cl * (uSunC * (.35 + .35 * u + .5 * u * bk * bk) * (1.0 - uCloud * .25) + mix(uGnd, uSky, .7) * (.6 + .4 * u)); vW = wp; vF = 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`;
const FLV = (M: number) => /* glsl */`
in vec4 aB; uniform vec3 uBlk[${MAXB}]; uniform vec4 uR; uniform float uCell, uTall, uDense; out vec3 vC; out float vF; out vec3 vW;
${LANDF}
${WIND}
float shV(vec3 w){ vec3 q = (uShM * vec4(w, 1.0)).xyz; vec2 e = abs(q.xy - .5); if (max(e.x, e.y) > .495) return 1.0; q.z -= uShK.z * 2.5; return textureLod(uSh, q, 0.0); }
void main(){ int b = gl_InstanceID / ${M * M}, c = gl_InstanceID - b * ${M * M}; vec2 id = uBlk[b].xy + vec2(float(c % ${M}), float(c / ${M})); vec2 r = h22(id * 1.7 + 19.1), r2 = h22(id * 1.13 + 5.3); vec2 p = (id + r) * uCell; vec4 m = maskAt(p), f = field(p); vec3 se = season(p); float h0 = hgt(p), d = distance(p, cameraPosition.xz);
  float cover = 1.0 - smoothstep(.05, .35, max(m.r, max(m.g, m.b))); float k = (1.0 - smoothstep(uR.z - uR.w, uR.z, d)) * cover * step(r2.x, smoothstep(.5, .95, f.a) * .8 + se.z * .25) * smoothstep(30.0, 20.0, h0) * smoothstep(-.4, .2, h0) * (1.0 - se.x) * (1.0 - se.y);
  float ty = floor(fract(field(p * .31 + 77.0).g * 1.7 + step(.8, r2.y) * r.x) * 4.0); float i = aB.x, sg = hash_(i + r.x * 9.0); float az = i * 2.4 + r.y * 6.0, hh = (.22 + .22 * hash_(i * 3.1 + r.y * 7.0)) * (.7 + .5 * f.g); vec2 dir = vec2(cos(az), sin(az)); vec2 wv = windAt(p, r.x, 1.0) * hh * 1.1;
  vec3 top = vec3(dir.x * .10 + dir.x * hh * .2 + wv.x, hh, dir.y * .10 + dir.y * hh * .2 + wv.y), q; vec3 cl; float kind = aB.w;
  if (kind < .5) { float u = position.y; q = mix(vec3(dir.x * .08, 0.0, dir.y * .08), top, vec3(u * u, u, u * u)); q.x += position.x * .0035; q.z += position.x * .002; cl = mix(${v3('#2f4a22')}, ${v3('#7c9a3c')}, u); }
  else { float n = ty < .5 ? 5.0 : ty < 1.5 ? 8.0 : ty < 2.5 ? 6.0 : 8.0, j = aB.y; if (j >= n) { q = top; } else { float an = j / n * 6.2832 + sg * 6.0, len = ty < .5 ? .040 : ty < 1.5 ? .030 : ty < 2.5 ? .024 : .034, wd = ty < .5 ? .026 : ty < 1.5 ? .0075 : ty < 2.5 ? .012 : .0085, lf = ty < .5 ? .022 : ty < 1.5 ? .014 : .005; float u = position.y; q = top + vec3(cos(an) * len * u - sin(an) * position.x * wd, lf * u, sin(an) * len * u + cos(an) * position.x * wd); }
    cl = ty < .5 ? mix(${v3('#c02a18')}, ${v3('#ff6a34')}, position.y) : ty < 1.5 ? mix(${v3('#3450c8')}, ${v3('#7c92ff')}, position.y) : ty < 2.5 ? mix(${v3('#e0a010')}, ${v3('#ffdc4a')}, position.y) : mix(${v3('#e8c860')}, ${v3('#fff8ea')}, smoothstep(.1, .4, position.y)); }
  vec3 wp = vec3(p.x, h0, p.y) + q * k; float dl = distance(wp, cameraPosition); wp = mix(vec3(p.x, h0 - .05, p.y), wp, smoothstep(.6, 1.1, dl)); if (k < .05) wp = vec3(p.x, h0 - .4, p.y); float sh = shV(vec3(p.x, h0 + .2, p.y)); vec3 vd = normalize(wp - cameraPosition); float bk = max(dot(vd, uSun), 0.0);
  vC = cl * (uSunC * sh * (.55 + .4 * bk * bk) + mix(uGnd, uSky, .8)); vW = wp; vF = 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`.replace('void main(){', 'float hash_(float x){ return fract(sin(x * 12.9898) * 43758.5453); }\nvoid main(){');

class Ring {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; blk = new Float32Array(MAXB * 3); geo: THREE.InstancedBufferGeometry;
  constructor(base: THREE.BufferGeometry, vs: string, public M: number, public cell: number, public R: [number, number, number, number], public tall = 1) {
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = base.index; for (const k in base.attributes) this.geo.setAttribute(k, base.attributes[k]); this.geo.instanceCount = 0;
    this.mat = worldMat(vs, FS, { uBlk: { value: this.blk }, uR: { value: new THREE.Vector4(...R) }, uCell: { value: cell }, uTall: { value: tall }, uDense: { value: 1 } }, { side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 5;
  }
}
const bladeGeo = (n: number, seg: number, longs: number, seed: number) => { const P: number[] = [], B: number[] = [], I: number[] = [], r = rng(seed); for (let b = 0; b < n; b++) { const a = b * 2.399 + r() * .6, o = Math.sqrt(r()), h = r(), k = b < longs ? 1 : 0, s = k ? Math.max(seg, 4) : seg, i0 = P.length / 3; for (let i = 0; i <= s; i++) { const u = k && s >= 4 ? [0, .45, .74, .86, 1][Math.min(i, 4)] : i / s; if (i === s && !k) { P.push(0, 1, 0); B.push(a, o, h, k); } else { P.push(-1, u, 0, 1, u, 0); B.push(a, o, h, k, a, o, h, k); } } for (let i = 0; i < s; i++) { const q = i0 + i * 2; if (i === s - 1 && !k) I.push(q, q + 1, q + 2); else I.push(q, q + 1, q + 3, q, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); return g; };
const combGeo = () => { const P: number[] = [], B: number[] = [], I: number[] = []; for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const x = (i / 8 - .5) * 2.4 + (hash(i, row) - .5) * .2, z = (row - .5) * .7 + (hash(i, row + 5) - .5) * .4, h = (.16 + .28 * hash(i, row + 9)) * (1 - .5 * Math.abs(x) / 1.4), w = .12 + .10 * hash(i, row + 3), k = P.length / 3; P.push(x - w, 0, z, x + w, 0, z, x + (hash(i, 7) - .5) * .2, h, z); B.push(0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0); I.push(k, k + 1, k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); return g; };
const flowerGeo = () => { const P: number[] = [], B: number[] = [], I: number[] = []; for (let s = 0; s < 4; s++) { let k = P.length / 3; for (const u of [0, .5, 1]) { P.push(-1, u, 0, 1, u, 0); B.push(s, 0, 0, 0, s, 0, 0, 0); } for (let i = 0; i < 2; i++) { const q = k + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); } for (let j = 0; j < 8; j++) { k = P.length / 3; for (const [x, y] of [[0, 0], [1, .55], [0, 1], [-1, .55]]) { P.push(x, y, 0); B.push(s, j, 0, 1); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); return g; };

export class Grass {
  root = new THREE.Group(); rings: Ring[]; private fr = new THREE.Frustum(); private M = new THREE.Matrix4(); private sph = new THREE.Sphere(); private paved = new Map<number, boolean>(); on = true; density = 1;
  constructor() {
    this.rings = [new Ring(bladeGeo(15, 3, 4, 3), VS(true, 8), 8, .33, [0, 0, 12, 3.5]), new Ring(bladeGeo(8, 2, 2, 5), VS(false, 8), 8, .68, [8.5, 3.5, 44, 12], 1.05), new Ring(combGeo(), COMBV(6), 6, 2.3, [34, 14, 150, 40], 1.25), new Ring(flowerGeo(), FLV(6), 6, .46, [0, 0, 26, 9])]; for (const r of this.rings) this.root.add(r.mesh); void U;
  }
  quality(d: number) { this.density = d; for (const r of this.rings) r.mat.uniforms.uDense.value = d; }
  update(cam: THREE.PerspectiveCamera, ground: (x: number, z: number) => number) {
    this.root.visible = this.on; if (!this.on) return; this.fr.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const cx = cam.position.x, cz = cam.position.z, hy = Math.max(0, cam.position.y - ground(cx, cz) - 3) * .8;
    this.rings.forEach((r, ri) => {
      const S = r.M * r.cell, R = r.R[2], n = Math.ceil(R / S), i0 = Math.floor(cx / S), j0 = Math.floor(cz / S), L: [number, number, number][] = [];
      if (hy < R) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const bi = i0 + i, bj = j0 + j, x = (bi + .5) * S, z = (bj + .5) * S, d = Math.hypot(x - cx, z - cz); if (d - S * .71 > R || d + S * .71 < r.R[0]) continue; const key = ((bi + 4096) * 8192 + bj + 4096) * 4 + ri; let pv = this.paved.get(key); if (pv === undefined) { let c = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const m = maskAt(x + (a / 3 - .5) * S, z + (b / 3 - .5) * S); if (Math.max(m[0], m[1], m[2]) > 135) c++; } pv = c === 16; this.paved.set(key, pv); } if (pv) continue; this.sph.center.set(x, ground(x, z) + .3, z); this.sph.radius = S * .71 + .9; if (!this.fr.intersectsSphere(this.sph)) continue; L.push([bi * r.M, bj * r.M, d]); }
      if (L.length > MAXB) { L.sort((a, b) => a[2] - b[2]); L.length = MAXB; } L.forEach((b, i) => r.blk.set(b, i * 3)); r.geo.instanceCount = L.length * r.M * r.M; r.mesh.visible = L.length > 0; });
  }
}
