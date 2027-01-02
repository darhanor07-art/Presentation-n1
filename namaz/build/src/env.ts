// Орта: тәулік мезгілдері, аспан, күн көлеңкесі, шамдар картасы, тұман. Барлық материал осы uniform-дерді оқиды.
import * as THREE from 'three';
import { clamp, col, lerp, smooth, V } from './util';
import type { Grade } from './gl';

const val = <T,>(v: T) => ({ value: v });
export const U = {
  uT: val(0), uWind: val(1), uSun: val(V(0, 1, 0)), uSunC: val(new THREE.Color()), uSky: val(new THREE.Color()), uGnd: val(new THREE.Color()), uFog: val(new THREE.Color()), uFogS: val(new THREE.Color()), uFogP: val(new THREE.Vector4(30, 400, .95, 90)),
  uSh: val<THREE.Texture | null>(null), uShM: val(new THREE.Matrix4()), uShK: val(new THREE.Vector4(1, 1 / 2048, .0012, 0)),
  uLamp: val<THREE.Texture | null>(null), uLampR: val(new THREE.Vector4(-64, -64, 1 / 128, 0)), uNight: val(0), uCloud: val(0), uField: val<THREE.Texture | null>(null), uHgt: val<THREE.Texture | null>(null), uMask: val<THREE.Texture | null>(null), uGr: val<THREE.Texture | null>(null), uBl: val<THREE.Texture | null>(null), uWet: val(0), uSnow: val(0), uPx: val(1),
};
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uT, uWind, uNight, uCloud, uWet, uSnow, uPx; uniform vec3 uSun, uSunC, uSky, uGnd, uFog, uFogS; uniform vec4 uFogP, uShK, uLampR; uniform sampler2DShadow uSh; uniform mat4 uShM; uniform sampler2D uLamp, uField, uHgt, uMask; uniform sampler2DArray uGr, uBl;
#define FIELD 640.0
#define FCEN vec2(-40.0, -40.0)
vec4 field(vec2 p){ return texture(uField, (p - FCEN) / FIELD + .5); }
float hgt(vec2 p){ return textureLod(uHgt, (p - FCEN) / FIELD + .5, 0.0).r; }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
`;
export const LIGHT = /* glsl */`
float shadowAt(vec3 w, float b){
  vec3 q = (uShM * vec4(w, 1.0)).xyz; vec2 e = abs(q.xy - .5); float m = max(e.x, e.y); if (m > .498 || q.z > .999) return 1.0;
  q.z -= uShK.z + b; float r = uShK.y; float s = texture(uSh, q) * 2.0;
  s += texture(uSh, q + vec3(1.3 * r, .5 * r, 0)) + texture(uSh, q + vec3(-.5 * r, 1.3 * r, 0)) + texture(uSh, q + vec3(-1.3 * r, -.5 * r, 0)) + texture(uSh, q + vec3(.5 * r, -1.3 * r, 0));
  return mix(s / 6.0, 1.0, smoothstep(.42, .495, m)) * uShK.x + 1.0 - uShK.x;
}
float cloudSun(vec2 p){ if (uCloud < .01) return 1.0; float n = texture(uField, (p + vec2(uT * 3.4, uT * 1.3)) / 760.0).b; return 1.0 - uCloud * .7 * smoothstep(.46, .62, n); }
vec3 lampAt(vec3 w, vec3 n){
  if (uLampR.w < .003) return vec3(0); vec2 u = (w.xz - uLampR.xy) * uLampR.z; vec2 e = abs(u - .5); if (max(e.x, e.y) > .498) return vec3(0);
  vec4 a = texture(uLamp, u); float l = a.r + a.g + a.b; if (l < .0005) return vec3(0); float d = 1.0 / 256.0; vec2 g = vec2(dot(texture(uLamp, u + vec2(d, 0)).rgb, vec3(1)) - dot(texture(uLamp, u - vec2(d, 0)).rgb, vec3(1)), dot(texture(uLamp, u + vec2(0, d)).rgb, vec3(1)) - dot(texture(uLamp, u - vec2(0, d)).rgb, vec3(1)));
  float hy = a.a / max(l, .001) - w.y; vec3 L = normalize(vec3(g / max(l, .001) * 3.2, clamp(hy * .32, -1.2, 1.4) + .12)).xzy; float k = clamp(dot(n, L) * .72 + .34, 0.0, 1.0);
  return a.rgb * k * uLampR.w / (1.0 + .045 * hy * hy);
}
vec3 fogged(vec3 c, vec3 w){ vec3 v = w - cameraPosition; float d = length(v); v /= d; float f = 1.0 - exp(-pow(max(d - uFogP.x - max(cameraPosition.y - 4.0, 0.0) * 1.4, 0.0) / (uFogP.y * (1.0 + max(cameraPosition.y - 4.0, 0.0) * .012)), 1.15) * 1.7); f = min(f, uFogP.z) * mix(1.0, exp(-max(w.y - 24.0, 0.0) / uFogP.w), .8); float s = pow(max(dot(v, uSun), 0.0), 5.0); return mix(c, mix(uFog, uFogS, s), f); }
vec3 ambient(vec3 n){ return mix(uGnd, uSky, n.y * .5 + .5); }
/** беттің толық жарығы */
vec3 shade(vec3 alb, vec3 n, vec3 w, float ao, float wrap){ float nl = clamp((dot(n, uSun) + wrap) / (1.0 + wrap), 0.0, 1.0), sh = nl > .001 ? shadowAt(w + n * .03, 0.0) * cloudSun(w.xz) : 0.0; return alb * (uSunC * nl * sh + (ambient(n) + lampAt(w, n)) * ao); }
vec3 bumpN(vec3 n, vec3 w, float h0, float hx, float hy, float k){ vec3 sx = dFdx(w), sy = dFdy(w), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * ((hx - h0) * r1 + (hy - h0) * r2) * k; return normalize(abs(det) * n - g); }
`;
export function worldMat(vs: string, fs: string, uniforms: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: COMMON + vs, fragmentShader: COMMON + LIGHT + 'layout(location = 0) out vec4 o;\n' + fs, uniforms: { ...U, ...uniforms }, ...o });
}

// ---------- тәулік ----------
export interface Look { sky: number; az: number; el: number; sun: string; e: number; hs: string; hsE: number; hg: string; hgE: number; fog: string; fogS: string; near: number; far: number; cap: number; stars: number; moon: number; lamp: number; cloud: number; exp: number; sat: number; con: number; lift: [number, number, number]; gain: [number, number, number]; rays: number; bloom: number; vig: number; skyE: number; glow: number; snow?: number }
const D2R = Math.PI / 180;
const base: Look = { sky: 4, az: 24, el: 54, sun: '#FFF2D8', e: 2.6, hs: '#AFC6EE', hsE: 1.0, hg: '#8F8A70', hgE: .6, fog: '#C4D6EA', fogS: '#F4EEDC', near: 40, far: 620, cap: .93, stars: 0, moon: 0, lamp: 0, cloud: .6, exp: .82, sat: 1.1, con: 1.06, lift: [.006, .004, .018], gain: [1.03, 1.0, .96], rays: .15, bloom: .42, vig: .26, skyE: 1.28, glow: .5 };
const mk = (o: Partial<Look>): Look => ({ ...base, ...o });
export const LOOKS: Record<string, Look> = {
  night: mk({ sky: 0, az: 48, el: 40, sun: '#9DB6FF', e: .5, hs: '#4A62B4', hsE: .62, hg: '#2A3260', hgE: .55, fog: '#101C40', fogS: '#22356C', near: 20, far: 340, stars: 1, moon: 1, lamp: 1, cloud: 0, exp: 1.05, sat: 1.06, con: 1.05, lift: [.004, .006, .022], gain: [1.05, 1.0, .95], rays: 0, bloom: .8, vig: .42, skyE: .9, glow: .25 }),
  predawn: mk({ sky: 1, az: 84, el: 5, sun: '#FFAE8C', e: .5, hs: '#7482D0', hsE: .95, hg: '#4A4470', hgE: .8, fog: '#56548A', fogS: '#E69A80', near: 16, far: 300, stars: .55, moon: 0, lamp: .85, cloud: 0, exp: 1.0, sat: 1.06, con: 1.05, lift: [.008, .006, .028], gain: [1.05, .99, .96], rays: .5, bloom: .7, vig: .4, skyE: .95, glow: .5 }),
  dawn: mk({ sky: 2, az: 84, el: 9, sun: '#FFBE8A', e: 2.3, hs: '#A09CE4', hsE: .78, hg: '#6E5C66', hgE: .5, fog: '#C79CA8', fogS: '#FFCB96', near: 18, far: 360, lamp: .25, cloud: .15, exp: .88, sat: 1.1, con: 1.06, lift: [.010, .004, .026], gain: [1.05, .99, .94], rays: .75, bloom: .58, vig: .34, skyE: 1.05, glow: .8 }),
  morning: mk({ sky: 3, az: 62, el: 32, sun: '#FFE7BE', e: 2.75, hs: '#9CB6F2', hsE: .86, hg: '#8A8266', hgE: .56, fog: '#BFD1E8', fogS: '#FFF0D0', near: 34, far: 560, cloud: .55, exp: .8, rays: .35, bloom: .45, glow: .55 }),
  noon: mk({}),
  after: mk({ sky: 5, az: -34, el: 42, sun: '#FFE6B6', e: 2.8, hs: '#9FB6EC', hsE: .84, hg: '#8C7E60', hgE: .56, fog: '#CDD2DC', fogS: '#FFE8C0', near: 36, far: 560, cloud: .6, exp: .8, gain: [1.05, 1.0, .94], rays: .3, glow: .6 }),
  golden: mk({ sky: 6, az: -40, el: 20, sun: '#FFCF8E', e: 2.9, hs: '#A8A8D6', hsE: .98, hg: '#8C7460', hgE: .72, fog: '#DDB58E', fogS: '#FFD892', near: 24, far: 430, cloud: .25, exp: .82, sat: 1.12, con: 1.07, lift: [.012, .004, .026], gain: [1.06, 1.0, .92], rays: .8, bloom: .55, vig: .34, skyE: 1.05, glow: .9 }),
  sunset: mk({ sky: 7, az: -84, el: 7, sun: '#FF9C5A', e: 2.5, hs: '#9684DE', hsE: .68, hg: '#6A4A76', hgE: .46, fog: '#CF8478', fogS: '#FFB070', near: 18, far: 360, lamp: .5, cloud: 0, exp: .9, sat: 1.12, con: 1.07, lift: [.014, .003, .03], gain: [1.07, .98, .92], rays: .9, bloom: .62, vig: .38, skyE: 1.02, glow: 1 }),
  dusk: mk({ sky: 8, az: -82, el: 9, sun: '#FF9678', e: .55, hs: '#6A74D4', hsE: .85, hg: '#4A3A72', hgE: .7, fog: '#4A4480', fogS: '#D87A70', near: 16, far: 300, stars: .45, lamp: 1, cloud: 0, exp: 1.02, sat: 1.08, con: 1.05, lift: [.008, .005, .028], gain: [1.06, .99, .95], rays: .4, bloom: .78, vig: .42, skyE: .95, glow: .4 }),
  winter: mk({ sky: 9, az: -38, el: 24, sun: '#FFE4C4', e: 2.0, hs: '#B4C6FA', hsE: 1.0, hg: '#AEB8DA', hgE: .74, fog: '#CFD8EC', fogS: '#FFF0DA', near: 20, far: 330, cloud: 0, exp: .78, sat: 1.02, con: 1.05, rays: .3, bloom: .5, glow: .45, snow: 1 }),
};
const SUNUV: [number, number][] = [];
export interface SkyAssets { color: THREE.Texture; detail: THREE.DataArrayTexture; meta: { name: string; d: number; u: number; el: number }[] }

export interface Lamp { x: number; y: number; z: number; r: number; c: THREE.Color; i: number; k: number }

export class Env {
  sky: THREE.Mesh; mat: THREE.ShaderMaterial; grade: Grade = { exp: 1, sat: 1, con: 1, lift: new THREE.Color(), gain: new THREE.Color(), vig: .3, bloom: .5, rays: 0, grain: .016 };
  shRT: THREE.WebGLRenderTarget; shCam = new THREE.OrthographicCamera(-50, 50, 50, -50, 1, 260); shScene = new THREE.Scene(); shSize: number; shHalf = 46;
  lampRT: THREE.WebGLRenderTarget; lamps: Lamp[] = []; private lScene = new THREE.Scene(); private lMesh: THREE.InstancedMesh; private lCam = new THREE.OrthographicCamera(-64, 64, 64, -64, -10, 10); private lA = new Float32Array(256 * 4); private lB = new Float32Array(256 * 4); lampDirty = true; lampGain = 1;
  sunDir = V(0, 1, 0); cur: Look = { ...base };
  constructor(private r: THREE.WebGLRenderer, A: SkyAssets, shSize = 2048) {
    this.shSize = shSize; for (const m of A.meta) SUNUV.push([m.u, m.el]);
    this.mat = worldMat(`out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`, SKYF + `in vec3 vD; void main(){ o = vec4(skyAt(normalize(vD), 1.0), 1.0); }`,
      { ...SKYU, }, { side: THREE.BackSide, depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth });
    SKYU.sC.value = A.color; SKYU.sD.value = A.detail; A.meta.forEach((m, i) => SKYD[i] = m.d);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), this.mat); this.sky.frustumCulled = false; this.sky.renderOrder = 50;
    const dt = new THREE.DepthTexture(shSize, shSize, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
    this.shRT = new THREE.WebGLRenderTarget(shSize, shSize, { depthBuffer: true, depthTexture: dt, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.uSh.value = dt; U.uShK.value.y = 1 / shSize;
    this.lampRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.uLamp.value = this.lampRT.texture;
    const g = new THREE.PlaneGeometry(2, 2); g.setAttribute('a', new THREE.InstancedBufferAttribute(this.lA, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(this.lB, 4));
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `in vec4 a, b; out vec2 q; out vec4 vb; out float vh; void main(){ q = position.xy; vb = b; vh = a.z; gl_Position = vec4((a.xy + position.xy * a.w) / 64.0, 0.0, 1.0); }`, fragmentShader: `precision highp float; in vec2 q; in vec4 vb; in float vh; layout(location = 0) out vec4 o; void main(){ float d = dot(q, q); if (d > 1.0) discard; float f = (1.0 - d) * (1.0 - d) / (1.0 + 9.0 * d); vec3 c = vb.rgb * vb.a * f; o = vec4(c, (c.r + c.g + c.b) * vh); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false });
    this.lMesh = new THREE.InstancedMesh(g, m, 256); this.lMesh.frustumCulled = false; this.lScene.add(this.lMesh);
  }
  addLamp(x: number, y: number, z: number, r = 7, c = '#FFB060', i = 1): Lamp { const l: Lamp = { x, y, z, r, c: col(c), i, k: 1 }; this.lamps.push(l); this.lampDirty = true; return l; }
  /** a мен b арасындағы мезгіл */
  set(a: Look, b: Look = a, k = 0) {
    const c = this.cur, n = (f: keyof Look) => (c as any)[f] = lerp(a[f] as number, b[f] as number, k), C = (f: 'sun' | 'hs' | 'hg' | 'fog' | 'fogS') => col(a[f]).lerp(col(b[f]), k);
    (['e', 'hsE', 'hgE', 'near', 'far', 'cap', 'stars', 'moon', 'lamp', 'cloud', 'exp', 'sat', 'con', 'rays', 'bloom', 'vig', 'skyE', 'glow'] as (keyof Look)[]).forEach(n);
    const dir = (l: Look) => { const e = l.el * D2R, z = l.az * D2R; return V(Math.cos(e) * Math.sin(z), Math.sin(e), Math.cos(e) * Math.cos(z)); }; let az = lerp(a.az, b.az, k); const el = lerp(a.el, b.el, k); if (Math.abs(a.az - b.az) > 200) az = b.az > a.az ? lerp(a.az + 360, b.az, k) : lerp(a.az, b.az + 360, k);
    void dir; c.az = az; c.el = el; const e = el * D2R, z = az * D2R; this.sunDir.set(Math.cos(e) * Math.sin(z), Math.sin(e), Math.cos(e) * Math.cos(z)); U.uSun.value.copy(this.sunDir);
    // мезгіл ауысқанда күн түсі ортасында бәсеңдейді: екі бағыт бірден жарық түсірмейді
    U.uSunC.value.copy(C('sun')).multiplyScalar(c.e); U.uSky.value.copy(C('hs')).multiplyScalar(c.hsE); U.uGnd.value.copy(C('hg')).multiplyScalar(c.hgE); U.uFog.value.copy(C('fog')); U.uFogS.value.copy(C('fogS')); U.uFogP.value.set(c.near, c.far, c.cap, 90); U.uCloud.value = c.cloud; U.uNight.value = c.lamp; U.uLampR.value.w = c.lamp * this.lampGain; U.uSnow.value = lerp(a.snow ?? 0, b.snow ?? 0, k);
    const g = this.grade; g.exp = c.exp; g.sat = c.sat; g.con = c.con; g.vig = c.vig; g.bloom = c.bloom; g.rays = c.rays; g.lift.setRGB(lerp(a.lift[0], b.lift[0], k), lerp(a.lift[1], b.lift[1], k), lerp(a.lift[2], b.lift[2], k)); g.gain.setRGB(lerp(a.gain[0], b.gain[0], k), lerp(a.gain[1], b.gain[1], k), lerp(a.gain[2], b.gain[2], k));
    SKYU.uA.value.set(a.sky, SKYD[a.sky], SUNUV[a.sky][0], az * D2R); SKYU.uB.value.set(b.sky, SKYD[b.sky], SUNUV[b.sky][0], az * D2R); SKYU.uE.value.set(SUNUV[a.sky][1], SUNUV[b.sky][1], el, 0); SKYU.uM.value.set(k, c.skyE, c.stars, c.moon); SKYU.uGlow.value.set(c.glow, 0, 0, 0); const moonAz = 128 * D2R, me = 34 * D2R; SKYU.uMoon.value.set(Math.cos(me) * Math.sin(moonAz), Math.sin(me), Math.cos(me) * Math.cos(moonAz));
  }
  /** көлеңке: назардағы нүкте айналасы, тексельге тіреліп қозғалады */
  shadow(focus: THREE.Vector3, half = this.shHalf) {
    const c = this.shCam, d = this.sunDir, y = Math.max(d.y, .12), dir = V(d.x, y, d.z).normalize(), up = Math.abs(dir.y) > .98 ? V(0, 0, 1) : V(0, 1, 0); c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 1; c.far = 300;
    const z = dir, x = V().crossVectors(up, z).normalize(), yy = V().crossVectors(z, x), tx = half * 2 / this.shSize, px = Math.round(focus.dot(x) / tx) * tx, py = Math.round(focus.dot(yy) / tx) * tx, pz = focus.dot(z);
    c.position.copy(x).multiplyScalar(px).addScaledVector(yy, py).addScaledVector(z, pz + 150); c.matrixAutoUpdate = false; c.matrix.makeBasis(x, yy, z).setPosition(c.position); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrix).invert(); c.updateProjectionMatrix();
    U.uShM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); U.uShK.value.z = .00035 + .0006 * (half / 46);
    c.matrixWorldAutoUpdate = false; this.r.setRenderTarget(this.shRT); this.r.clear(true, true, false); this.r.render(this.shScene, c); this.r.setRenderTarget(null);
  }
  lampMap() {
    if (!this.lampDirty) return; this.lampDirty = false; let n = 0; for (const l of this.lamps) { const p = l.i * l.k; if (p < .003 || n >= 256) continue; this.lA.set([l.x, l.z, l.y, l.r], n * 4); this.lB.set([l.c.r, l.c.g, l.c.b, p], n * 4); n++; }
    this.lMesh.count = n; this.lMesh.visible = n > 0; const g = this.lMesh.geometry; (g.attributes.a as THREE.BufferAttribute).needsUpdate = true; (g.attributes.b as THREE.BufferAttribute).needsUpdate = true;
    this.r.setRenderTarget(this.lampRT); this.r.setClearColor(0, 0); this.r.clear(true, false, false); this.r.render(this.lScene, this.lCam); this.r.setRenderTarget(null);
  }
}
const SKYD: number[] = [];
export const SKYU: Record<string, THREE.IUniform> = { sC: val<any>(null), sD: val<any>(null), uA: val(new THREE.Vector4()), uB: val(new THREE.Vector4()), uE: val(new THREE.Vector4()), uM: val(new THREE.Vector4()), uGlow: val(new THREE.Vector4()), uMoon: val(V(0, 1, 0)) };
/** аспанның түсі: су мен айна да осыны оқиды */
export const SKYF = /* glsl */`
uniform sampler2D sC; uniform sampler2DArray sD; uniform vec4 uA, uB, uE, uM, uGlow; uniform vec3 uMoon;
vec3 plate(vec3 d, vec4 a, float e0){ float az = atan(d.x, d.z), el = degrees(asin(clamp(d.y, -1.0, 1.0))), u = fract(a.z - (az - a.w) / 6.2831853), v = clamp((90.0 - max(el, -10.5)) / 101.25, .004, .996); vec3 c = textureLod(sC, vec2(u, (a.x + clamp(v, .006, .994)) / 10.0), 0.0).rgb; c *= textureLod(sD, vec3(u, v, a.y), 0.0).r * 2.0; return c * c; }
vec3 skyAt(vec3 d, float det){
  vec3 c = plate(d, uA, uE.x); if (uM.x > .001) c = mix(c, plate(d, uB, uE.y), uM.x); c *= uM.y; c = max(c, mix(uFog * .55, uSky * .10, smoothstep(.0, .35, d.y))); float s = max(dot(d, uSun), 0.0);
  c += uSunC * uGlow.x * (pow(s, 900.0) * 5.0 * (1.0 - uM.w) + pow(s, 64.0) * .16 + pow(s, 9.0) * .055);
  float up = smoothstep(.0, .22, d.y);
  if (uM.z > .01 && det > .5) {
    float mw = textureLod(sD, vec3(fract(atan(d.x, d.z) / 6.2831853 + .12), clamp((90.0 - degrees(asin(clamp(d.y, -1., 1.)))) / 101.25, 0., 1.), 7.0), 0.0).r; c += vec3(.10, .12, .22) * mw * mw * uM.z * up * smoothstep(.25, .5, d.y) * 1.6;
    vec3 q = d * 210.0; vec3 id = floor(q); vec3 f = fract(q) - .5; float r = fract(sin(dot(id, vec3(127.1, 311.7, 74.7))) * 43758.5453), r2 = fract(r * 97.31), r3 = fract(r * 413.7); if (r > .972) { vec3 o3 = vec3(r2, r3, fract(r * 777.7)) - .5; float ds = length(f - o3 * .5), m = pow(r2, 7.0); float tw = .75 + .25 * sin(uT * (1.5 + 4.0 * r3) + r * 90.0); c += mix(vec3(.75, .84, 1.0), vec3(1.0, .86, .7), r3) * smoothstep(.30 + .16 * m, .0, ds) * (.35 + 3.2 * m) * tw * uM.z * up; }
  }
  if (uM.w > .01) { float m = dot(d, uMoon); c += vec3(.55, .66, 1.0) * uM.w * (pow(max(m, 0.0), 180.0) * .22 + pow(max(m, 0.0), 1800.0) * .5); vec3 t = normalize(cross(uMoon, vec3(0, 1, 0))), b = cross(t, uMoon); vec2 p = vec2(dot(d, t), dot(d, b)) / .021; if (m > 0.0) { float a = smoothstep(1.0, .93, length(p)), k = smoothstep(.96, 1.04, length(p - vec2(.42, .2))); c = mix(c, vec3(1.0, .97, .88) * 2.6, a * k * uM.w); } }
  return c;
}
`;
