// Night sky: gradient dome, twinkling stars, milky way, moon with phase, 99 golden stars, "nur" light.
import * as THREE from 'three';
import { Smooth, clamp, mulberry32 } from './util.js';

const SKY_R = 480;
export const MOON_DIR = new THREE.Vector3(-0.5, 0.5, -0.7).normalize(); // light direction (back-left, above)
const MOON_VIS_DIR = new THREE.Vector3(-0.5, 0.3, -0.8).normalize(); // where the disc is drawn

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w;
}`;

const SKY_FS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uTwinkle;
uniform float uNur;
uniform float uPhase;       // radians, 0 = new, PI = full
uniform vec3 uMoonDir;
uniform vec3 uMoonR;
uniform vec3 uMoonU;
uniform float uMoonSize;
uniform vec3 uBandN;
varying vec3 vDir;

float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i), n100 = hash13(i + vec3(1,0,0)), n010 = hash13(i + vec3(0,1,0)), n110 = hash13(i + vec3(1,1,0));
  float n001 = hash13(i + vec3(0,0,1)), n101 = hash13(i + vec3(1,0,1)), n011 = hash13(i + vec3(0,1,1)), n111 = hash13(i + vec3(1,1,1));
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y), mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
float fbm(vec3 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}

vec3 starLayer(vec3 d, float sc, float dens, float sz, float bright){
  vec3 p = d * sc;
  vec3 id = floor(p);
  vec3 f = p - id;
  float h = hash13(id);
  if (h > dens) return vec3(0.0);
  vec3 c = vec3(hash13(id + 1.7), hash13(id + 3.1), hash13(id + 5.3)) * 0.6 + 0.2;
  float dist = length(f - c);
  float aa = length(fwidth(p)) * 0.7;
  float r = sz + aa;
  float s = smoothstep(r, 0.0, dist);
  s *= s;
  float mag = pow(hash13(id + 9.2), 5.0);
  float tw = 1.0 - uTwinkle * 0.45 * (0.5 + 0.5 * sin(uTime * (1.5 + h * 6.0) + h * 80.0));
  vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.68), hash13(id + 4.4));
  return tint * s * (0.25 + mag * 2.6) * tw * bright * (aa > 0.3 ? 0.35 : 1.0);
}

void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 hor = vec3(0.0075, 0.0105, 0.033);
  vec3 zen = vec3(0.0012, 0.0018, 0.0048);
  float up = clamp(y, 0.0, 1.0);
  vec3 col = mix(hor, zen, pow(up, 0.5));
  // warm glow near horizon opposite the camera
  col += vec3(0.30, 0.17, 0.08) * 0.10 * exp(-abs(y) * 14.0) * (0.5 + 0.5 * clamp(-d.z, 0.0, 1.0));
  float below = smoothstep(0.0, -0.18, y);
  col = mix(col, vec3(0.012, 0.017, 0.045), below);

  // milky way
  float band = dot(d, uBandN);
  float w = exp(-band * band / 0.016);
  float n1 = fbm(d * 4.0 + 1.3);
  float n2 = fbm(d * 13.0 - 4.0);
  float dust = smoothstep(0.5, 0.78, fbm(d * 7.5 + 9.0));
  float mw = w * (0.30 + 1.0 * n1) * (0.55 + 0.9 * n2) * (1.0 - dust * 0.65);
  mw *= smoothstep(-0.1, 0.25, y);
  vec3 mwCol = mix(vec3(0.22, 0.28, 0.52), vec3(0.62, 0.50, 0.38), n1);
  col += mwCol * mw * (0.09 + uNur * 0.30);

  // stars
  float horizonFade = smoothstep(-0.02, 0.12, y);
  vec3 st = vec3(0.0);
  st += starLayer(d, 55.0, 0.10, 0.07, 1.0);
  st += starLayer(d, 105.0, 0.14, 0.09, 0.85);
  st += starLayer(d, 210.0, 0.20, 0.12, 0.6) * (0.4 + 2.2 * w);
  col += st * horizonFade * (1.0 + uNur * 0.35);

  // moon
  float cd = dot(d, uMoonDir);
  float lit = 0.5 - 0.5 * cos(uPhase);
  if (cd > 0.9) {
    vec2 p = vec2(dot(d, uMoonR), dot(d, uMoonU)) / uMoonSize;
    float r2 = dot(p, p);
    float halo = exp(-(1.0 - cd) * 260.0) * 0.40 + exp(-(1.0 - cd) * 38.0) * 0.05;
    col += vec3(0.55, 0.65, 0.95) * halo * (0.08 + lit * 0.95);
    if (r2 < 1.0) {
      vec3 n = vec3(p, sqrt(1.0 - r2));
      vec3 L = normalize(vec3(sin(uPhase), 0.18, -cos(uPhase)));
      float diff = dot(n, L);
      float terminator = smoothstep(-0.02, 0.10, diff);
      float maria = fbm(vec3(p * 2.4, 3.0));
      float crater = fbm(vec3(p * 7.0, 8.0));
      vec3 alb = mix(vec3(0.62, 0.64, 0.70), vec3(0.98, 0.94, 0.84), smoothstep(0.35, 0.65, maria));
      alb *= 0.82 + 0.35 * crater;
      vec3 moonCol = alb * (terminator * max(diff, 0.15) * 2.3 + 0.010);
      float edge = smoothstep(1.0, 0.94, r2);
      col = mix(col, moonCol, edge * clamp(terminator + 0.16, 0.0, 1.0));
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const GOLD_VS = /* glsl */ `
attribute float aIdx;
attribute float aSize;
attribute float aSeed;
uniform float uReveal;
uniform float uDim;
uniform float uDpr;
uniform float uTime;
uniform float uPulse;
varying float vVis;
varying float vS;
varying float vSeed;
void main(){
  float v = clamp(uReveal * 99.0 - aIdx, 0.0, 1.0);
  vVis = v * uDim;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.9999;
  float tw = 0.88 + 0.12 * sin(uTime * 0.7 + aSeed * 50.0);
  float S = (11.0 + 5.0 * aSize) * uDpr * (1.0 + uPulse * 0.7);
  vS = S;
  gl_PointSize = v > 0.0 ? S : 0.0;
  vVis *= tw;
}`;
const GOLD_FS = /* glsl */ `
varying float vVis;
varying float vS;
varying float vSeed;
uniform float uPulse;
uniform float uDpr;
void main(){
  vec2 c = (gl_PointCoord - 0.5) * vS; // pixels from the centre
  float r2 = dot(c, c);
  float core = exp(-r2 / (1.3 * uDpr * uDpr + 0.3));
  float halo = exp(-r2 / (14.0 * uDpr * uDpr)) * 0.12;
  float ax = abs(c.x), ay = abs(c.y);
  float glint = (exp(-ay / (0.55 * uDpr)) * exp(-ax / (3.2 * uDpr)) + exp(-ax / (0.55 * uDpr)) * exp(-ay / (3.2 * uDpr))) * 0.55;
  float a = core + halo + glint;
  vec3 col = mix(vec3(1.0, 0.70, 0.20), vec3(1.0, 0.93, 0.66), core) * 2.4 * (1.0 + uPulse);
  gl_FragColor = vec4(col * a * vVis, a * vVis);
}`;

const NUR_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vH;
varying float vAng;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  vH = clamp((wp.y - 10.5) / 55.0, 0.0, 1.0);
  vAng = atan(wp.z, wp.x);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const NUR_FS = /* glsl */ `
uniform float uNur;
uniform float uTime;
uniform float uPulse;
varying vec3 vN;
varying vec3 vV;
varying float vH;
varying float vAng;
void main(){
  float f = abs(dot(normalize(vN), normalize(vV)));
  float edge = pow(f, 1.6);
  float rays = 0.82 + 0.18 * sin(vAng * 11.0 + uTime * 0.25) * sin(vAng * 5.0 - uTime * 0.17 + vH * 3.0);
  float fall = pow(1.0 - vH, 1.6) * smoothstep(0.0, 0.04, vH + 0.02);
  float a = edge * rays * fall * (uNur * 0.20 + uPulse * 0.25);
  gl_FragColor = vec4(vec3(1.0, 0.80, 0.42) * a * 1.6, a);
}`;

export function createSky(opts = {}) {
  const reducedMotion = !!opts.reducedMotion;
  const dur = reducedMotion ? 0.001 : 1.2;
  const group = new THREE.Group();
  group.name = 'Sky';

  // ---- dome ----
  const moonR = new THREE.Vector3().crossVectors(MOON_VIS_DIR, new THREE.Vector3(0, 1, 0)).normalize();
  const moonU = new THREE.Vector3().crossVectors(moonR, MOON_VIS_DIR).normalize();
  const uniforms = {
    uTime: { value: 0 },
    uTwinkle: { value: reducedMotion ? 0 : 1 },
    uNur: { value: 0 },
    uPhase: { value: Math.PI * 0.12 },
    uMoonDir: { value: MOON_VIS_DIR.clone() },
    uMoonR: { value: moonR },
    uMoonU: { value: moonU },
    uMoonSize: { value: 0.052 },
    uBandN: { value: new THREE.Vector3(0.8, 0.45, 0.14).normalize() },
  };
  const domeMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 48, 32), domeMat);
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  group.add(dome);

  // ---- 99 golden stars ----
  const N = 99;
  const rng = mulberry32(1448);
  const pos = new Float32Array(N * 3), idx = new Float32Array(N), size = new Float32Array(N), seed = new Float32Array(N);
  // visible cluster: in front of the default camera direction (-z), elevation 3..28 deg
  const dirs = [];
  for (let i = 0; i < N; i++) {
    const az = (rng() - 0.5) * 2 * 0.62 + (rng() - 0.5) * 0.2; // radians around -z
    const el = (0.05 + Math.pow(rng(), 0.8) * 0.45);
    dirs.push([az, el]);
  }
  // order by azimuth so thirds reveal as left/middle/right groups with a little shuffle
  const order = dirs.map((d, i) => i).sort((a, b) => dirs[a][0] - dirs[b][0]);
  // rebalance: month k -> every third star, keeps thirds spatially mixed
  const reveal = [];
  for (let k = 0; k < 3; k++) for (let i = k; i < N; i += 3) reveal.push(order[i]);
  reveal.forEach((src, i) => {
    const [az, el] = dirs[src];
    const x = Math.sin(az) * Math.cos(el), z = -Math.cos(az) * Math.cos(el), y = Math.sin(el);
    pos[i * 3] = x * (SKY_R - 40); pos[i * 3 + 1] = y * (SKY_R - 40); pos[i * 3 + 2] = z * (SKY_R - 40);
    idx[i] = i;
    size[i] = 0.7 + rng() * 0.8;
    seed[i] = rng();
  });
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gg.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1));
  gg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  gg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SKY_R * 2);
  const goldU = {
    uReveal: { value: 0 }, uDim: { value: 1 }, uDpr: { value: 1 }, uTime: uniforms.uTime, uPulse: { value: 0 },
  };
  const goldMat = new THREE.ShaderMaterial({
    vertexShader: GOLD_VS, fragmentShader: GOLD_FS, uniforms: goldU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const gold = new THREE.Points(gg, goldMat);
  gold.renderOrder = -90;
  gold.frustumCulled = false;
  group.add(gold);

  // ---- nur: cone of light over the crown + warm light ----
  const nurU = { uNur: { value: 0 }, uTime: uniforms.uTime, uPulse: { value: 0 } };
  const nurMat = new THREE.ShaderMaterial({
    vertexShader: NUR_VS, fragmentShader: NUR_FS, uniforms: nurU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const nurGeo = new THREE.CylinderGeometry(7.5, 1.1, 60, 40, 1, true);
  nurGeo.translate(0, 30 + 10.5, 0);
  const nur = new THREE.Mesh(nurGeo, nurMat);
  nur.renderOrder = 10;
  nur.frustumCulled = false;
  group.add(nur);
  const nurLight = new THREE.PointLight(0xffc766, 14, 24, 1.3);
  nurLight.position.set(0, 12.8, 1.2);
  group.add(nurLight);

  const names = new Smooth(0, dur), tawhid = new Smooth(0, dur);
  const dimN = new Smooth(1, dur), dimT = new Smooth(1, dur);
  const pulse = { names: 0, nur: 0 };
  let moonFrac = 0.1;
  setMoonDay(1);

  function setMoonDay(day) {
    const d = clamp(Number(day) || 1, 1, 30);
    const theta = (2 * Math.PI * (d + 0.9)) / 29.53;
    uniforms.uPhase.value = theta;
    moonFrac = 0.5 - 0.5 * Math.cos(theta);
    return moonFrac;
  }
  function setNames(v, instant) { names.set(clamp(v), instant); }
  function setNur(v, instant) { tawhid.set(clamp(v), instant); }
  function setHealth(hNames, hTawhid, instant) { dimN.set(0.55 + 0.45 * clamp(hNames), instant); dimT.set(clamp(hTawhid), instant); }
  function pulseNames() { pulse.names = 1; }
  function pulseNur() { pulse.nur = 1; }

  function update(dt, t, camera, pxScale, dpr = 1) {
    uniforms.uTime.value = t;
    dome.position.copy(camera.position);
    gold.position.copy(camera.position);
    let moving = false;
    for (const s of [names, tawhid, dimN, dimT]) if (s.update(dt)) moving = true;
    goldU.uReveal.value = names.v;
    goldU.uDim.value = dimN.v;
    goldU.uDpr.value = dpr;
    uniforms.uNur.value = tawhid.v * (0.55 + 0.45 * dimT.v);
    nurU.uNur.value = uniforms.uNur.value;
    for (const k of ['names', 'nur']) if (pulse[k] > 0) { pulse[k] = Math.max(0, pulse[k] - dt / 1.6); moving = true; }
    goldU.uPulse.value = pulse.names * pulse.names;
    nurU.uPulse.value = pulse.nur * pulse.nur;
    nurLight.intensity = 5 + uniforms.uNur.value * 22 + pulse.nur * pulse.nur * 24;
    nur.visible = nurU.uNur.value > 0.002 || pulse.nur > 0;
    gold.visible = names.v > 0.001;
    return moving;
  }

  function dispose() {
    dome.geometry.dispose(); domeMat.dispose();
    gg.dispose(); goldMat.dispose();
    nurGeo.dispose(); nurMat.dispose();
  }

  return {
    group, setMoonDay, setNames, setNur, setHealth, pulseNames, pulseNur, update, dispose, nurLight,
    get moonFraction() { return moonFrac; },
    moonLightDir: MOON_DIR,
  };
}
