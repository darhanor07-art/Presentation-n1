// The sky of the yard: a painted dome (gradient, sun, moon, stars, drifting clouds), three ridges of soft hills and far birds.
import * as THREE from 'three';
import { canvasTex } from '../lib/tex';
import { rng } from '../lib/geo';
import { TAU, drift, turns, type Clock } from '../lib/loop';
import { noise3 } from './yard_kit';
import type { Mood } from './yard_light';

/** r = coverage, g = how much light it catches; wraps in u */
const cloudTex = () => canvasTex('yard:clouds', 1024, 256, g => {
  const r = rng(31), W = 1024;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, 256);
  g.globalCompositeOperation = 'lighten';
  const puff = (x: number, y: number, rx: number, ry: number, cov: number, lit: number) => {
    for (const dx of [-W, 0, W]) {
      g.save(); g.translate(x + dx, y); g.scale(rx, ry);
      const gr = g.createRadialGradient(0, -0.25, 0, 0, 0, 1);
      gr.addColorStop(0, `rgba(${cov},${lit},0,1)`); gr.addColorStop(0.6, `rgba(${cov},${lit * 0.7},0,0.85)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    }
  };
  // heaps: flat bottoms, round tops
  for (let i = 0; i < 34; i++) {
    const x = r() * W, y = 40 + r() * 185, s = (0.35 + r() * 0.9) * (1.15 - y / 400);
    for (let k = 0; k < 16; k++) { const u = r() * 2 - 1, R = (10 + 20 * r()) * s * (1.2 - Math.abs(u)); puff(x + u * 80 * s, y - R * 0.5, R * 1.7, R, 150 + 100 * r(), 130 + 120 * r()); }
    puff(x, y + 3, 120 * s, 7 * s, 170, 40);
  }
  // long thin streaks
  for (let i = 0; i < 60; i++) puff(r() * W, 30 + r() * 220, 30 + r() * 90, 2 + r() * 5, 60 + r() * 90, 100 + r() * 140);
}, { srgb: false });

export function makeSky(root: THREE.Group) {
  const u = {
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uCloud: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uDisc: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) },
    uGlowK: { value: 1 }, uDiscK: { value: 1 }, uDiscR: { value: 0.03 }, uMoonK: { value: 0 }, uStars: { value: 0 },
    uD: { value: new THREE.Vector4() }, uPh: { value: 0 }, uTw: { value: 4 }, map: { value: cloudTex() },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
uniform vec3 uTop, uMid, uHor, uGlow, uCloud, uShade, uDisc, uSun, uMoon; uniform float uGlowK, uDiscK, uDiscR, uMoonK, uStars, uPh, uTw; uniform vec4 uD; uniform sampler2D map;
varying vec3 vD;
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h13(i), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y), mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 d = normalize(vD);
  float e = d.y;
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.17, e));
  c = mix(c, uTop, smoothstep(0.12, 0.62, e));
  // warmth round the sun, strongest along the horizon
  float sa = max(dot(d, uSun), 0.0);
  float low = exp(-max(e, 0.0) * 5.5);
  c = mix(c, uGlow, clamp(uGlowK * (0.55 * pow(sa, 6.0) * (0.35 + low) + 0.3 * pow(sa, 40.0)), 0.0, 0.92));
  // stars and the milky way
  if (uStars > 0.001) {
    vec3 q = d * 90.0, i = floor(q), f = fract(q) - 0.5;
    float r = h13(i);
    float band = exp(-pow(dot(d, normalize(vec3(0.6, -0.55, 0.45))) * 4.0, 2.0));
    if (r > 0.935 - band * 0.05) {
      vec3 o = vec3(h13(i + 7.1), h13(i + 13.7), h13(i + 23.3)) - 0.5;
      float s = smoothstep(0.24, 0.02, length(f - o * 0.45));
      float big = pow(h13(i + 3.3), 5.0);
      float tw = 0.72 + 0.28 * sin(6.2831853 * (uPh * uTw * (1.0 + floor(r * 991.0 - floor(r * 991.0 / 3.0) * 3.0)) + r * 57.0));
      c += s * (0.35 + 2.6 * big) * tw * uStars * mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.9, 0.75), h13(i + 9.0)) * smoothstep(0.0, 0.1, e);
    }
    c += band * uStars * vec3(0.035, 0.04, 0.085) * (0.4 + vn(d * 11.0) + 0.6 * vn(d * 27.0)) * smoothstep(0.02, 0.3, e);
  }
  // moon
  if (uMoonK > 0.001) {
    vec3 mr = normalize(cross(uMoon, vec3(0, 1, 0))), mu = cross(mr, uMoon);
    vec2 p = vec2(dot(d, mr), dot(d, mu)) / 0.028;
    float R = length(p), front = step(0.0, dot(d, uMoon));
    float disc = smoothstep(1.02, 0.96, R) * front;
    float lit = smoothstep(-0.12, 0.2, p.x - (-0.62) * sqrt(max(0.0, 1.0 - p.y * p.y)));
    float crat = vn(vec3(p * 2.6, 1.0)) * 0.6 + vn(vec3(p * 6.0, 2.0)) * 0.4;
    vec3 mc = vec3(1.7, 1.55, 1.25) * (0.68 + 0.5 * smoothstep(0.3, 0.7, crat)) * (1.0 - 0.25 * R * R);
    c = mix(c, mix(c * 1.25 + vec3(0.02, 0.025, 0.05), mc, lit), disc * uMoonK);
    c += uMoonK * front * vec3(0.12, 0.14, 0.3) * exp(-max(R - 1.0, 0.0) * 0.8) * (1.0 - disc);
  }
  // sun: a soft-edged disc, a corona
  float ang = acos(clamp(dot(d, uSun), -1.0, 1.0));
  float big = smoothstep(0.035, 0.09, uDiscR);
  float disc = smoothstep(uDiscR * (1.04 + 0.08 * big), uDiscR * (0.9 - 0.12 * big), ang);
  c += uDisc * uDiscK * 0.12 * exp(-max(ang - uDiscR, 0.0) * mix(16.0, 9.0, big)) * min(uGlowK + 0.3, 1.0);
  vec3 sc = uDisc * uDiscK * mix(vec3(1.0), vec3(1.08, 1.05 - 0.28 * smoothstep(0.4, -0.7, (d.y - uSun.y) / uDiscR), 0.85), big);
  c = mix(c, sc, disc);
  // clouds: two layers that fade into each other as they drift
  float az = atan(d.x, -d.z) / 6.2831853;
  float cv = (e - 0.015) / 0.62;
  if (cv > 0.0 && cv < 1.0) {
    vec4 a = texture2D(map, vec2(az * 2.0 + uD.x, cv)), b = texture2D(map, vec2(az * 2.0 + 0.37 + uD.y, cv));
    vec2 t = a.rg * uD.z + b.rg * uD.w;
    float wob = vn(d * 38.0) * 0.5 + vn(d * 90.0) * 0.25;
    float cov = smoothstep(0.1, 0.75, t.x + (wob - 0.375) * 0.35) * smoothstep(0.0, 0.08, cv) * smoothstep(1.0, 0.6, cv);
    float lit = clamp(t.y / max(t.x, 0.01) + 0.5 * pow(sa, 5.0), 0.0, 1.2);
    vec3 cc = mix(uShade, uCloud, lit) + uGlow * pow(sa, 14.0) * uGlowK * 0.5;
    c = mix(c, cc, cov * (0.92 - disc * 0.62) * (1.0 - 0.45 * uStars));
  }
  c = mix(c, uHor * 0.85, smoothstep(0.0, -0.08, e));
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  m.name = 'yardSky';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 32), m);
  dome.renderOrder = 8;                 // after the garden: only the sky that shows is painted dome.frustumCulled = false; root.add(dome);

  // ---------------- hills: three rings behind the garden, each with a tree line
  const hills: { m: THREE.MeshBasicMaterial; k: number }[] = [];
  const ridge = (R: number, base: number, amp: number, seed: number, k: number) => {
    const n = 420, pos: number[] = [], col: number[] = [], ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (-0.62 + 1.24 * i / n) * Math.PI;
      const crest = base + amp * (noise3(a * 4.5, seed, 0.5) * 1.3 - 0.35 + noise3(a * 13, seed + 5, 0.5) * 0.35) + (seed < 20 ? Math.abs(noise3(a * 90, seed, 2.5) - 0.5) * 0.9 : noise3(a * 55, seed, 2.5) * 0.35);
      const x = Math.sin(a) * R, z = -Math.cos(a) * R;
      pos.push(x, -1, z, x, crest * 0.55, z, x, Math.max(0.05, crest), z);
      col.push(1.25, 1.2, 1.2, 0.95, 0.96, 1.0, 0.8, 0.82, 0.92);
      if (i < n) for (const j of [0, 1]) { const p = i * 3 + j; ix.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const hm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); hm.name = 'yardHill' + seed;
    root.add(new THREE.Mesh(g, hm));
    hills.push({ m: hm, k });
  };
  ridge(112, 6.0, 5.0, 31, 0.72);
  ridge(86, 2.4, 3.2, 22, 0.45);
  ridge(58, 1.1, 1.5, 11, 0.12);

  // ---------------- birds: a small flock far away
  const bm = new THREE.MeshBasicMaterial({ color: '#2a2048', side: THREE.DoubleSide, fog: false });
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.12, 0, 0.45, -0.1, 0], 3));
  const birds = new THREE.InstancedMesh(wing, bm, 14); birds.frustumCulled = false; root.add(birds);
  const o = new THREE.Object3D();

  return function update(md: Mood, c: Clock) {
    u.uTop.value.copy(md.top); u.uMid.value.copy(md.mid); u.uHor.value.copy(md.hor); u.uGlow.value.copy(md.glow);
    u.uCloud.value.copy(md.cloud); u.uShade.value.copy(md.shade); u.uDisc.value.copy(md.disc);
    u.uSun.value.copy(md.sunDir); u.uMoon.value.copy(md.moonDir);
    u.uGlowK.value = md.glowK; u.uDiscK.value = md.discK; u.uDiscR.value = md.discR * Math.PI / 180; u.uMoonK.value = md.moon; u.uStars.value = md.stars;
    const d = drift(c);
    u.uD.value.set(d.d0 * 0.022, d.d1 * 0.022, d.w0, d.w1); u.uPh.value = c.ph; u.uTw.value = turns(c, 3);
    hills.forEach(h => h.m.color.copy(md.hill).lerp(md.hor, h.k));
    const day = Math.max(0, 1 - md.stars * 2);
    birds.visible = day > 0.05;
    for (let i = 0; i < 7; i++) {
      const a = TAU * (c.ph + i * 0.031), flap = Math.sin(TAU * (turns(c, 0.8) * c.ph + i * 0.27)) * 0.55, sc = 0.55 + (i % 3) * 0.08;
      for (const side of [1, -1]) {
        o.position.set(14 + Math.cos(a) * 7 + (i % 3) * 1.6 + i * 0.4, 13 + (i % 4) * 0.9 + Math.sin(a * 2 + i) * 0.5, -75 + Math.sin(a) * 4);
        o.rotation.set(0, 0, side * flap); o.scale.set(side * sc, sc, sc); o.updateMatrix();
        birds.setMatrixAt(i * 2 + (side + 1) / 2, o.matrix);
      }
    }
    birds.instanceMatrix.needsUpdate = true;
  };
}
