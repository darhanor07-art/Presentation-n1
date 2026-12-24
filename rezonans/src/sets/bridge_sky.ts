// The storm sky and the river of the bridge set. The sky is painted once into a data texture (R = cloud light, G = the torn bright slit,
// B = ragged scud) and coloured in a shader; the water reflects that very sky, so the slit lays a broken bright path on the river.
import * as THREE from 'three';
import { clamp, hash } from '../lib/geo';
import { clock, drift, turns } from '../lib/loop';
import type { State } from '../types';

export const SKY_U = {
  uSky: { value: null as THREE.Texture | null },
  uD0: { value: 0 }, uD1: { value: 0 }, uW0: { value: 1 }, uW1: { value: 0 },
  uFlash: { value: 0 }, uCalm: { value: 0 }, uHaze: { value: new THREE.Color('#53657f') },
};

// ---------------------------------------------------------------- noise
const vn = (x: number, y: number, s: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (i: number, j: number) => hash((i * 73856093) ^ (j * 19349663), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number, oct: number, s: number) => {
  let v = 0, a = 0.5, sum = 0;
  for (let o = 0; o < oct; o++) { v += a * vn(x, y, s + o * 17); sum += a; a *= 0.53; const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; }
  return v / sum;
};
const sm = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

function skyTexture(): THREE.DataTexture {
  const W = 1536, H = 512, d = new Uint8Array(W * H * 4);
  const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2));
  for (let j = 0; j < H; j++) {
    const v = j / (H - 1), el = v * v * Math.PI / 2, ce = Math.cos(el), se = Math.sin(el);
    for (let i = 0; i < W; i++) {
      const az = (i / W - 0.5) * Math.PI * 2;                 // 0 = toward -z, + toward +x
      const x = Math.sin(az) * ce, z = -Math.cos(az) * ce;
      const k = 1.5 / (se + 0.13), px = x * k, pz = z * k * 1.25;
      const wx = fbm(px * 0.55, pz * 0.55, 3, 5) - 0.5, wz = fbm(px * 0.55 + 7.3, pz * 0.55 + 2.1, 3, 9) - 0.5;
      const qx = px + wx * 2.6, qz = pz + wz * 2.6;
      const dn = fbm(qx * 0.9, qz * 0.9, 5, 21), out = fbm(qx * 0.99, qz * 0.99, 5, 21);
      const roll = fbm(qx * 0.34 + 3, qz * 0.34, 3, 33);
      const lit = clamp(0.5 + (dn - 0.5) * 1.9 + (roll - 0.5) * 1.3 + (dn - out) * 3.2);
      // the torn slit low behind the bridge, weaker tears up and down the river
      let str = 1.0 * bell(az - 0.12, 0.62) + 0.5 * bell(az + 1.62, 0.34) + 0.75 * bell(az - 1.62, 0.42) + 0.16;
      const n1 = fbm(az * 9, el * 30, 4, 41) - 0.5, n2 = fbm(az * 22 + 5, el * 85, 3, 43) - 0.5;
      const e = el + n1 * 0.055 + n2 * 0.022;
      const c0 = 0.068 + 0.022 * (fbm(az * 3, 0.5, 2, 47) - 0.5) * 2;
      let slit = str * sm(1.25, 0.25, Math.abs(e - c0) / (0.012 + 0.036 * clamp(str)));
      slit = Math.max(slit, 0.75 * bell(az - 0.3, 0.3) * sm(1.2, 0.2, Math.abs(e - 0.155 - (az - 0.3) * 0.05) / 0.018));
      slit = Math.max(slit, 0.5 * bell(az + 0.3, 0.22) * sm(1.2, 0.2, Math.abs(e - 0.125) / 0.012));
      slit *= 1 - 0.75 * sm(0.56, 0.72, fbm(az * 7 + 2, el * 70 + n1 * 3, 4, 51));      // dark rags across it
      const glowA = clamp(str) * Math.exp(-(((e - c0) / 0.09) ** 2)) * 0.38;
      slit = clamp(Math.max(slit, glowA));
      const scud = sm(0.56, 0.8, fbm(qx * 2.1 + 11, qz * 2.1, 5, 61)) * sm(0.015, 0.09, el);
      const o = (j * W + i) * 4;
      d[o] = Math.round(lit * 255); d[o + 1] = Math.round(slit * 255); d[o + 2] = Math.round(scud * 255); d[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export const SKY_GLSL = /* glsl */`
uniform sampler2D uSky; uniform float uD0, uD1, uW0, uW1, uFlash, uCalm; uniform vec3 uHaze;
vec3 skyColor(vec3 d){
  float el = asin(clamp(d.y, 0.0, 1.0)), u = atan(d.x, -d.z) / 6.2831853 + 0.5, v = sqrt(el / 1.5707963);
  vec4 s = texture2D(uSky, vec2(u, v));
  float R = uW0 * texture2D(uSky, vec2(u + uD0 * 0.016, v)).r + uW1 * texture2D(uSky, vec2(u + uD1 * 0.016, v)).r;
  float B = uW0 * texture2D(uSky, vec2(u + uD0 * 0.05, v + uD0 * 0.006)).b + uW1 * texture2D(uSky, vec2(u + uD1 * 0.05, v + uD1 * 0.006)).b;
  R = clamp((R - 0.5) * (1.0 + 0.25 * (1.0 - abs(uW0 - uW1))) + 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.030, 0.043, 0.088), vec3(0.135, 0.190, 0.305), smoothstep(0.14, 0.62, R));
  c = mix(c, vec3(0.37, 0.45, 0.62), smoothstep(0.58, 0.98, R));
  c *= mix(1.0, 0.62, smoothstep(0.2, 0.9, el));
  c = mix(uHaze, c, smoothstep(-0.005, 0.085, el));
  float g = s.g;
  c += vec3(0.20, 0.23, 0.30) * smoothstep(0.02, 0.5, g);
  c = mix(c, vec3(1.02, 0.94, 0.80) * 1.55, smoothstep(0.32, 0.95, g) * smoothstep(0.012, 0.035, el));
  c = mix(c, vec3(0.040, 0.054, 0.105) + c * 0.12, B * 0.8);
  c = mix(c, c * 1.35 + vec3(0.085, 0.10, 0.12), uCalm * smoothstep(0.0, 0.1, el));
  c += uFlash * vec3(0.55, 0.62, 0.95) * (0.10 + R * R * 1.3) * (0.35 + 0.65 * exp(-pow((u - 0.44) * 6.0, 2.0)));
  return c;
}`;

export function skyDome(): THREE.Mesh {
  SKY_U.uSky.value ??= skyTexture();
  const m = new THREE.ShaderMaterial({
    uniforms: SKY_U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; ${SKY_GLSL} void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(skyColor(d), 1.0); }`,
  });
  const me = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m);
  me.frustumCulled = false; me.renderOrder = -10;
  return me;
}

export function skyState(s: State) {
  const c = clock(s), d = drift(c);
  SKY_U.uD0.value = d.d0; SKY_U.uD1.value = d.d1; SKY_U.uW0.value = d.w0; SKY_U.uW1.value = d.w1;
  SKY_U.uFlash.value = s.flash ?? 0; SKY_U.uCalm.value = s.calm ?? 0;
}

// ---------------------------------------------------------------- swell (the same numbers in JS and in the shader)
// [amplitude, wavelength, dir x, dir z, period s]
const WAVES: [number, number, number, number, number][] = [[0.085, 19, 0.3, 0.95, 4], [0.045, 9.5, -0.62, 0.78, 2], [0.028, 5.2, 0.85, 0.52, 1.33], [0.016, 3.1, -0.2, 0.98, 1]];
const waveU = WAVES.map(([a, l, x, z]) => new THREE.Vector4(a, Math.PI * 2 / l * x, Math.PI * 2 / l * z, 0));
export function swellAt(x: number, z: number, s: State, amp = 1): number {
  const c = clock(s);
  let y = 0;
  WAVES.forEach(([a, , , , per], i) => { y += a * Math.sin(waveU[i].y * x + waveU[i].z * z - Math.PI * 2 * turns(c, per) * c.ph + i * 1.9); });
  return y * amp;
}

// ---------------------------------------------------------------- textures of the water
function ripples(): THREE.DataTexture {
  const N = 512, d = new Uint8Array(N * N * 4), gx = new Float32Array(N * N), gy = new Float32Array(N * N);
  for (let w = 0; w < 46; w++) {
    // whole numbers of waves across the tile; mostly running downstream (+v)
    const ky = Math.round(3 + hash(w, 1) * hash(w, 2) * 30), kx = Math.round((hash(w, 3) - 0.5) * 2 * (4 + ky * 0.8));
    const k = Math.hypot(kx, ky), amp = 1 / (k ** 0.95) * (0.5 + hash(w, 4)), ph = hash(w, 5) * 6.283;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = 6.2831853 * (kx * x + ky * y) / N + ph, c = Math.cos(a) * amp;
      gx[y * N + x] += c * kx; gy[y * N + x] += c * ky;
    }
  }
  let m = 0; for (let i = 0; i < N * N; i += 7) m += gx[i] * gx[i] + gy[i] * gy[i];
  const k = 0.33 / Math.sqrt(m / (N * N / 7));
  for (let i = 0; i < N * N; i++) { d[i * 4] = clamp(0.5 + gx[i] * k, 0, 1) * 255; d[i * 4 + 1] = clamp(0.5 + gy[i] * k, 0, 1) * 255; d[i * 4 + 2] = 255; d[i * 4 + 3] = 255; }
  return dataTex(d, N);
}
/** tileable noise: cells cx, cy */
const tn = (x: number, y: number, cx: number, cy: number, s: number) => {
  const X = x * cx, Y = y * cy, xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi;
  const h = (i: number, j: number) => hash(((i % cx + cx) % cx) * 4099 + ((j % cy + cy) % cy), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), e = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
};
function foamTex(): THREE.DataTexture {
  const N = 512, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, wob = (tn(x, y, 5, 4, 3) - 0.5) * 0.09 + (tn(x, y, 17, 13, 4) - 0.5) * 0.025;
    const a = 1 - Math.abs(tn(x + wob, y, 13, 2, 7) * 2 - 1), b = 1 - Math.abs(tn(x + wob, y, 29, 5, 8) * 2 - 1);
    const lace = tn(x + wob, y, 90, 64, 9) * 0.6 + tn(x, y, 190, 150, 10) * 0.4;
    const streak = clamp((a ** 9 * 1.2 + b ** 14 * 0.7) * sm(0.38, 0.72, tn(x, y, 6, 5, 11)) * sm(0.32, 0.62, lace) * 1.6);
    const fleck = sm(0.66, 0.82, tn(x, y, 110, 70, 12)) * sm(0.45, 0.8, tn(x, y, 9, 7, 13));
    const o = (j * N + i) * 4;
    d[o] = streak * 255; d[o + 1] = fleck * 255; d[o + 2] = lace * 255; d[o + 3] = 255;
  }
  return dataTex(d, N);
}
function dataTex(d: Uint8Array, N: number) {
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- the river
/** the water's edge: left bank (x < 0) and right bank */
export function edgeL(z: number) { return -39 + 8 * sm(30, 52, z) + 16 * sm(-95, -125, z) * sm(-200, -160, z) - 4 * sm(88, 130, z); }
export function edgeR(z: number) { return 39 + 3 * sm(70, 120, z); }

export const WATER_U = {
  ...SKY_U,
  uN: { value: null as THREE.Texture | null }, uF: { value: null as THREE.Texture | null },
  uPh: { value: 0 }, uTurn: { value: new THREE.Vector4(1, 2, 3, 4) }, uAmp: { value: 1 }, uDeck: { value: 1 }, uChop: { value: 1 },
  uWave: { value: waveU }, uLamp: { value: [] as THREE.Vector3[] }, uLampI: { value: 1 },
};

export function water(lamps: THREE.Vector3[]): THREE.Mesh {
  WATER_U.uN.value ??= ripples(); WATER_U.uF.value ??= foamTex();
  WATER_U.uLamp.value = lamps;
  const axis = (a: number, b: number, fa: number, fb: number, fine: number, coarse: number) => {
    const out: number[] = [];
    let x = a;
    while (x < b) { out.push(x); const d = x >= fa && x < fb ? fine : Math.min(coarse, fine + Math.max(fa - x, x - fb) * 0.12); x += Math.max(fine, d); }
    out.push(b); return out;
  };
  const xs = axis(-70, 70, -36, -12, 0.65, 4), zs = axis(-200, 190, 56, 86, 0.65, 5);
  const pos = new Float32Array(xs.length * zs.length * 3), ix: number[] = [];
  zs.forEach((z, j) => xs.forEach((x, i) => { const o = (j * xs.length + i) * 3; pos[o] = x; pos[o + 2] = z; }));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i; ix.push(a, a + xs.length, a + 1, a + 1, a + xs.length, a + xs.length + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({
    fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...WATER_U },
    vertexShader: /* glsl */`
#include <fog_pars_vertex>
uniform float uPh, uAmp; uniform vec4 uWave[4], uTurn;
varying vec3 vW; varying vec2 vSl;
void main(){
  vec3 p = position; vec2 sl = vec2(0.0); float far = 1.0 - smoothstep(60.0, 130.0, -p.z);
  for (int i = 0; i < 4; i++) { float a = uWave[i].y * p.x + uWave[i].z * p.z - 6.2831853 * uTurn[i] * uPh + float(i) * 1.9;
    p.y += uWave[i].x * sin(a) * uAmp * far; sl += uWave[i].x * cos(a) * uWave[i].yz * uAmp * far; }
  vW = p; vSl = sl;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`
#include <fog_pars_fragment>
uniform sampler2D uN, uF; uniform float uDeck, uChop, uLampI; uniform vec3 uLamp[8];
varying vec3 vW; varying vec2 vSl;
${SKY_GLSL}
vec2 rip(vec2 p){ return texture2D(uN, p).rg * 2.0 - 1.0; }
float boxHit(vec3 o, vec3 r, vec3 mn, vec3 mx){
  vec3 a = (mn - o) / r, b = (mx - o) / r, t0 = min(a, b), t1 = max(a, b);
  float n = max(max(t0.x, t0.y), t0.z), f = min(min(t1.x, t1.y), t1.z); return (f > max(n, 0.0)) ? 1.0 : 0.0; }
float rectD(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
void main(){
  vec3 V = normalize(cameraPosition - vW); float dist = distance(cameraPosition, vW);
  // the river runs toward +z: two copies of every ripple layer, each fading before it jumps back
  vec2 p = vW.xz;
  vec2 m0 = vec2(0.0, uD0 * 5.0), m1 = vec2(0.0, uD1 * 5.0);
  vec2 g = uW0 * rip((p - m0) / 11.0) + uW1 * rip((p - m1) / 11.0 + vec2(0.37, 0.61));
  vec2 h = uW0 * rip((p.yx * vec2(1.0, -1.0) - m0.yx) / 4.3 + 0.2) + uW1 * rip((p.yx * vec2(1.0, -1.0) - m1.yx) / 4.3 + 0.7);
  vec2 k = uW0 * rip((p - m0 * 0.6) / 1.7 + 0.5) + uW1 * rip((p - m1 * 0.6) / 1.7 + 0.13);
  float nearK = 1.0 - smoothstep(4.0, 45.0, dist);
  vec2 sl = vSl * 1.2 + (g * 0.16 + h.yx * 0.11 + k * 0.10 * nearK) * uChop * (1.0 + 0.3 * (1.0 - abs(uW0 - uW1)));
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
  float nv = max(dot(N, V), 0.02);
  vec3 r = reflect(-V, N); r.y = abs(r.y) * 0.95 + 0.012; r = normalize(r);
  float F = 0.045 + 0.955 * pow(1.0 - nv, 4.0);
  vec3 sky = skyColor(r);
  vec3 deep = vec3(0.008, 0.022, 0.036) + vec3(0.008, 0.022, 0.024) * max(0.0, sl.x * 2.0 + sl.y * 3.0 + 0.4) + vec3(0.01, 0.016, 0.022) * uCalm;
  vec3 col = deep + (sky * 0.92 - deep) * clamp(F, 0.0, 0.95);
  // what stands over the water, seen in it
  float shade = uDeck * boxHit(vW, r, vec3(-36.0, 4.7, -3.7), vec3(36.0, 5.3, 3.7));
  col = mix(col, vec3(0.010, 0.012, 0.022), shade * 0.72);
  float py = 0.0;
  for (int i = 0; i < 4; i++) { vec3 c = vec3(i < 2 ? -36.0 : 36.0, 0.0, (i == 0 || i == 2) ? -4.2 : 4.2);
    py = max(py, max(boxHit(vW, r, c + vec3(-1.9, -0.5, -1.0), c + vec3(1.9, 5.2, 1.0)), 0.8 * boxHit(vW, r, c + vec3(-0.55, 5.0, -0.55), c + vec3(0.55, 12.6, 0.55)))); }
  col = mix(col, vec3(0.050, 0.048, 0.056), py * 0.7 * step(34.0, abs(vW.x + r.x * 30.0)) );
  float quay = boxHit(vW, r, vec3(-70.0, -0.5, -110.0), vec3(-39.0, 4.5, 30.0)) + boxHit(vW, r, vec3(39.0, -0.5, -200.0), vec3(70.0, 4.5, 70.0));
  col = mix(col, vec3(0.022, 0.024, 0.032), min(quay, 1.0) * 0.6);
  // amber lanterns in the water
  for (int i = 0; i < 8; i++) { vec3 L = normalize(uLamp[i] - vW); float a = max(dot(r, L), 0.0);
    col += vec3(1.0, 0.52, 0.12) * uLampI * (pow(a, 900.0) * 1.6 + pow(a, 90.0) * 0.07) * smoothstep(110.0, 20.0, distance(uLamp[i], vW)); }
  // foam: streaks running downstream, flecks, collars round the piers and along the banks
  vec4 f0 = texture2D(uF, (p - vec2(0.0, uD0 * 4.6)) / vec2(17.0, 27.0)), f1 = texture2D(uF, (p - vec2(0.0, uD1 * 4.6)) / vec2(17.0, 27.0) + vec2(0.43, 0.29));
  vec4 q0 = texture2D(uF, (p - vec2(0.0, uD0 * 3.6)) / vec2(6.5, 7.5) + 0.3), q1 = texture2D(uF, (p - vec2(0.0, uD1 * 3.6)) / vec2(6.5, 7.5) + 0.8);
  float streak = max(f0.r * min(1.0, uW0 * 1.6), f1.r * min(1.0, uW1 * 1.6));
  float fleck = max(q0.g * min(1.0, uW0 * 1.6), q1.g * min(1.0, uW1 * 1.6));
  float lace = uW0 * q0.b + uW1 * q1.b;
  float dp = min(min(rectD(p, vec2(-36.0, 4.2), vec2(2.0, 1.1)), rectD(p, vec2(-36.0, -4.2), vec2(2.0, 1.1))), min(rectD(p, vec2(36.0, 4.2), vec2(2.0, 1.1)), rectD(p, vec2(36.0, -4.2), vec2(2.0, 1.1))));
  float ax = abs(abs(p.x) - 36.0), wz = p.y - 4.8;
  float wake = step(0.0, wz) * smoothstep(1.2, 0.1, abs(ax - 1.7 - wz * 0.13) - 0.1 * wz * 0.2) * exp(-wz / 11.0) * step(abs(p.x), 39.0);
  float eL = -39.0 + 8.0 * smoothstep(30.0, 52.0, p.y) + 16.0 * smoothstep(-95.0, -125.0, p.y) * smoothstep(-200.0, -160.0, p.y) - 4.0 * smoothstep(88.0, 130.0, p.y);
  float eR = 39.0 + 3.0 * smoothstep(70.0, 120.0, p.y);
  float shore = min(p.x - eL, eR - p.x);
  float collar = smoothstep(1.3, 0.0, dp + (0.5 - lace) * 1.4) + wake * 0.55 + smoothstep(1.1, 0.0, shore + (0.5 - lace) * 1.3) * 0.7;
  float foam = clamp(streak * 0.72 + fleck * 0.55 + collar * smoothstep(0.3, 0.62, lace + 0.08), 0.0, 1.0);
  col = mix(col, col * 0.55, smoothstep(5.0, 0.5, dp) * 0.6);
  vec3 foamC = vec3(0.30, 0.37, 0.50) + vec3(0.10) * uCalm + uFlash * vec3(0.4, 0.45, 0.6);
  col = mix(col, foamC, foam * (0.62 - 0.3 * smoothstep(40.0, 130.0, dist)));
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`,
  });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.castShadow = false; me.receiveShadow = false;
  return me;
}

export function waterState(s: State) {
  const c = clock(s), calm = s.calm ?? 0;
  WATER_U.uPh.value = c.ph;
  WATER_U.uTurn.value.set(turns(c, WAVES[0][4]), turns(c, WAVES[1][4]), turns(c, WAVES[2][4]), turns(c, WAVES[3][4]));
  WATER_U.uAmp.value = 1.15 - 0.45 * calm;
  WATER_U.uChop.value = (0.75 + 0.2 * (s.wind ?? 1.3)) * (1 - 0.35 * calm);
  WATER_U.uDeck.value = (s.brk ?? -1) < 0.9 ? 1 : 0;
}
