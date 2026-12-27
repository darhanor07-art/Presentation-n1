// The picture after the 3D pass: motion blur (lens and moving bodies), half-resolution depth of field, bloom and tone (FINAL), then the lens as an
// instrument (LENS): everything of Look that is glass, film or the eye. All LENS numbers are in `Post.look`, one block of uniforms.
import * as THREE from 'three';
import type { Look } from '../types';
import { hash } from '../lib/geo';

const VERT = `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function pass(frag: string, uniforms: Record<string, any>) {
  const u: Record<string, THREE.IUniform> = {};
  for (const k in uniforms) u[k] = { value: uniforms[k] };
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, uniforms: u, depthTest: false, depthWrite: false });
}
const COC = `
uniform float near, far, fd, ap;
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
float coc(float z){ float c = ap * (z - fd) / max(z, 1e-4); return clamp(c, -ap * 1.35, ap * 1.35); }`;

/** a moving body: its sphere now, how far it has come since F - 0.5, and the height below which lies the ground (which does not move with it) */
export interface Mover { c: THREE.Vector3; r: number; d: THREE.Vector3; floor: number }
const MAX_MOVERS = 10;
const MOTION = `uniform sampler2D tCol, tDep; uniform mat4 invVP, prevVP; uniform vec2 res; uniform vec4 mC[${MAX_MOVERS}], mD[${MAX_MOVERS}]; uniform vec3 eye; uniform float nearR; uniform int nm;
void main(){
  float d = texture2D(tDep, vUv).x;
  vec4 w = invVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); w /= w.w;
  float near = distance(w.xyz, eye);
  for (int i = 0; i < ${MAX_MOVERS}; i++) { if (i >= nm) break; if (w.y > mD[i].w && distance(w.xyz, mC[i].xyz) < mC[i].w) { w.xyz -= mD[i].xyz; break; } }
  vec4 q = prevVP * w; vec2 v = vUv - (q.xy / q.w * 0.5 + 0.5);
  if (near < nearR) v = vec2(0.0);        // what is fixed to the lens does not smear
  float l = length(v * res); float mx = res.y * 0.06; if (l > mx) v *= mx / l;
  vec3 c = vec3(0.0); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  for (int i = 0; i < 9; i++) c += texture2D(tCol, vUv + v * ((float(i) + j) / 8.0 - 0.5)).rgb;
  gl_FragColor = vec4(c / 9.0, 1.0);
}`;

// half size: colour in rgb, circle of confusion (half-buffer texels, signed) in alpha; the strongest near one wins
const DOWN = `uniform sampler2D tCol, tDep; uniform vec2 px; ${COC}
vec3 cap(vec3 c){ float m = max(c.r, max(c.g, c.b)); return m > 12.0 ? c * 12.0 / m : c; }
void main(){ vec3 c = vec3(0.0); float mn = 1e9, mx = -1e9;
  for (int i = 0; i < 4; i++) { vec2 q = vUv + px * 0.5 * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0);
    c += cap(texture2D(tCol, q).rgb); float k = coc(lin(texture2D(tDep, q).x)); mn = min(mn, k); mx = max(mx, k); }
  gl_FragColor = vec4(c * 0.25, mn < -0.5 ? mn : mx); }`;

const GATHER = `uniform sampler2D t; uniform vec2 px; uniform float R;
#define N 40
void main(){
  vec4 c0 = texture2D(t, vUv); float k0 = c0.a, a0 = abs(k0); 
  vec3 col = c0.rgb; float tot = 1.0, nr = 0.0;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.9;
  float a = jit; 
  for (int i = 1; i <= N; i++) {
    float r = R * sqrt((float(i) - 0.5) / float(N)); a += 2.39996323;
    vec4 s = texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px);
    float ks = s.a, as_ = abs(ks);
    if (ks > k0) as_ = min(as_, a0 * 2.0);
    float m = smoothstep(r - 1.0, r + 1.0, as_);
    col += s.rgb * m; tot += m; if (ks < -1.0 && ks < k0 - 1.0) nr += m * min(1.0, (R * R) / max(as_ * as_, 1.0));
  }
  gl_FragColor = vec4(col / tot, clamp(nr / float(N) * 1.25, 0.0, 1.0));
}`;
const TENT = `uniform sampler2D t; uniform vec2 px;
void main(){ vec2 o = px * 0.75; gl_FragColor = (texture2D(t, vUv + o) + texture2D(t, vUv - o) + texture2D(t, vUv + vec2(o.x, -o.y)) + texture2D(t, vUv + vec2(-o.x, o.y))) * 0.25; }`;

const BRIGHT = `uniform sampler2D t; uniform vec2 px; uniform float expo, thr;
void main(){ vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec3 s = texture2D(t, vUv + px * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0)).rgb * expo;
    float m = max(s.r, max(s.g, s.b)); float k = max(m - thr, 0.0); k = k * k / (k + 0.6); c += s * (min(k, 6.0) / max(m, 1e-4)); }
  gl_FragColor = vec4(c * 0.25, 1.0); }`;
const DUAL = `uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
  c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0); }`;
const UP = `uniform sampler2D t, tAdd; uniform vec2 px;
void main(){ vec3 c = texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb;
  gl_FragColor = vec4(c * 0.25 + texture2D(tAdd, vUv).rgb, 1.0); }`;

const FINAL = `uniform sampler2D tCol, tDep, tDof, tBloom; uniform vec2 px, outRes; uniform float expo, bloom, cocPx, useDof, sharp; ${COC}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }
void main(){
  vec3 c = texture2D(tCol, vUv).rgb;
  float blur = 0.0;
  if (useDof > 0.5) {
    vec4 d = texture2D(tDof, vUv);
    float k = abs(coc(lin(texture2D(tDep, vUv).x))) * cocPx;
    blur = max(smoothstep(0.7, 2.6, k), d.a);
  }
  if (sharp > 0.0 && blur < 0.5) {
    vec3 n = texture2D(tCol, vUv + vec2(px.x, 0.0)).rgb + texture2D(tCol, vUv - vec2(px.x, 0.0)).rgb + texture2D(tCol, vUv + vec2(0.0, px.y)).rgb + texture2D(tCol, vUv - vec2(0.0, px.y)).rgb;
    vec3 h = c - n * 0.25;
    c = max(c + clamp(h, -c * 0.25, c * 0.25) * sharp * (1.0 - blur * 2.0), 0.0);
  }
  if (useDof > 0.5) c = mix(c, texture2D(tDof, vUv).rgb, blur);
  c = c * expo + texture2D(tBloom, vUv).rgb * bloom;
  // grade: a touch of saturation, violet in the dark, warm in the light
  float Y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(Y), c, 1.08), 0.0);
  float shade = 1.0 - smoothstep(0.0, 0.22, Y);
  c = c * mix(vec3(1.0), vec3(0.96, 0.9, 1.12), shade) + vec3(0.0050, 0.0018, 0.0125) * shade;
  // hue-keeping shoulder: identity up to the knee
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.72) { float t = 0.72 + 0.28 * (1.0 - exp(-(m - 0.72) / 0.34)); c *= t / m; c = mix(c, vec3(t), 0.55 * smoothstep(1.4, 6.0, m)); }
  vec3 s = toSRGB(c);
  // lift the middle: the shade stays readable, black stays black, lights stay put
  float L = dot(s, vec3(0.2126, 0.7152, 0.0722)); float k = 1.0 - clamp(L, 0.0, 1.0);
  s *= 1.0 + 0.5 * k * k * k * smoothstep(0.0, 0.08, L);
  gl_FragColor = vec4(s, 1.0);
}`;

// Sun shafts at quarter size: where the open sky is bright (depth at infinity), then two radial blurs toward the sun.
const RAYMASK = `uniform sampler2D tPic, tDep; uniform vec2 px; uniform float near, far;
void main(){ vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec2 q = vUv + px * vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0);
    float z = texture2D(tDep, q).x * 2.0 - 1.0; z = 2.0 * near * far / (far + near - z * (far - near));
    vec3 s = texture2D(tPic, q).rgb; c += s * step(min(far * 0.6, 150.0), z) * smoothstep(0.62, 0.97, dot(s, vec3(0.3, 0.6, 0.1))); }
  gl_FragColor = vec4(c * 0.25, 1.0); }`;
const RAYS = `uniform sampler2D t; uniform vec2 sun; uniform float reach, aspect;
void main(){
  vec2 d = (sun - vUv) * reach / 12.0; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 c = vec3(0.0); float tot = 0.0;
  for (int i = 0; i < 12; i++) { vec2 q = vUv + d * (float(i) + j); float w = 1.0 - float(i) / 14.0;
    // only the neighbourhood of the sun throws shafts
    vec2 o = (q - sun) * vec2(1.0, aspect);
    c += texture2D(t, q).rgb * w * (reach > 0.5 ? exp(-dot(o, o) * 7.0) : 1.0); tot += w; }
  gl_FragColor = vec4(c / tot, 1.0); }`;
// how much open sky stands round the sun, once for the whole picture (the lens pass would ask it at every pixel)
const VIS = `uniform sampler2D t; uniform vec2 sun;
void main(){ vec2 c = clamp(sun, 0.01, 0.99); vec3 m = vec3(0.0);
  for (int i = 0; i < 9; i++) m += texture2D(t, c + vec2(float(i - (i / 3) * 3) - 1.0, float(i / 3) - 1.0) * vec2(0.018, 0.011)).rgb;
  gl_FragColor = vec4(m / 9.0, 1.0); }`;
// horizontal streak of the very bright: two blurs, fine then wide
const STREAK = `uniform sampler2D t; uniform float step_, thr;
void main(){ vec3 c = vec3(0.0); float tot = 0.0;
  for (int i = -8; i <= 8; i++) { float w = 1.0 - abs(float(i)) / 9.0; vec3 s = texture2D(t, vUv + vec2(float(i) * step_, 0.0)).rgb; c += max(s - thr, 0.0) * w; tot += w; }
  gl_FragColor = vec4(c / tot, 1.0); }`;

/** dust, fine scratches (r) and smudges (g) on the front glass */
function dirtTexture() {
  const c = document.createElement('canvas'); c.width = 540; c.height = 960;
  const g = c.getContext('2d')!, R = (i: number, k: number) => hash(i, k);
  g.fillStyle = '#000'; g.fillRect(0, 0, 540, 960); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {            // smudges and soft specks out of focus
    const x = R(i, 1) * 540, y = R(i, 2) * 960, r = i < 6 ? 50 + 70 * R(i, 3) : 7 + 18 * R(i, 3) ** 2, a = i < 6 ? 0.16 : 0.22 + 0.3 * R(i, 4);
    const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,255,0,${a * 0.8})`); q.addColorStop(0.72, `rgba(0,255,0,${a})`); q.addColorStop(1, 'rgba(0,255,0,0)');
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  for (let i = 0; i < 700; i++) {           // grains of dust
    const r = 0.45 + 2.2 * R(i, 7) ** 4; g.fillStyle = `rgba(255,0,0,${0.3 + 0.7 * R(i, 8)})`; g.beginPath(); g.ellipse(R(i, 5) * 540, R(i, 6) * 960, r, r * (0.6 + 0.6 * R(i, 9)), R(i, 10) * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 34; i++) {            // hairs and scratches
    const x = R(i, 11) * 540, y = R(i, 12) * 960, a = R(i, 13) * 6.283, l = 12 + 60 * R(i, 14) ** 2;
    g.strokeStyle = `rgba(255,0,0,${0.18 + 0.3 * R(i, 15)})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R(i, 16) - 0.5) * 18, y + Math.sin(a) * l * 0.5 + (R(i, 17) - 0.5) * 18, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

// The lens. tPic = the toned picture (sRGB), tDep = depth of the main pass, tBloom = the blurred lights (linear). uv is y up; px of the contract are y down.
const LENS = `uniform sampler2D tPic, tDep, tBloom; uniform vec2 outRes;
uniform vec3 uShake, uLift, uGamma, uGain, uSplitA, uSplitB, uSun; uniform float uSat, uCon, uSplit, uVig, uPulse, uGrain, uSeed, uCa, uLids;
uniform float uRays, uFlare, uDirt, uDrops, uRadial; uniform vec2 uAt;
uniform sampler2D tVis, tRays, tStreak, tDirt;
// x, y (0..1, y up), radius (of the width), how much longer than wide; they keep to the sides, away from faces and words
const vec4 DROP[8] = vec4[8](vec4(0.13, 0.83, 0.030, 1.2), vec4(0.87, 0.73, 0.020, 1.1), vec4(0.91, 0.31, 0.034, 1.3), vec4(0.07, 0.24, 0.017, 1.0),
  vec4(0.22, 0.09, 0.026, 1.15), vec4(0.78, 0.93, 0.014, 1.0), vec4(0.06, 0.58, 0.012, 1.0), vec4(0.72, 0.11, 0.019, 1.25));
vec3 pic(vec2 q, vec2 ca){ return uCa > 0.0 ? vec3(texture2D(tPic, q + ca).r, texture2D(tPic, q).g, texture2D(tPic, q - ca).b) : texture2D(tPic, q).rgb; }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  // jolt: the finished picture slides and turns, enlarged just enough that no edge comes in
  vec2 asp = vec2(1.0, outRes.y / outRes.x), p = (vUv - 0.5) * asp;
  float over = 1.0 + 2.0 * max(abs(uShake.x) / 1080.0, abs(uShake.y) / 1920.0) + abs(uShake.z) * 1.85;
  float cs = cos(uShake.z), sn = sin(uShake.z); p = mat2(cs, sn, -sn, cs) * p / over;
  vec2 uv = p / asp + 0.5 + vec2(-uShake.x / 1080.0, uShake.y / 1920.0) / over;
  vec2 r = (uv - 0.5) * asp; vec2 rn = r / length(0.5 * asp);          // 0 at the middle, 1 at the corner
  vec2 ca = rn * length(rn) * uCa / 1080.0 / asp;
  // drops on the glass bend the picture: a small upside-down view in each
  vec2 bend = vec2(0.0); float inDrop = 0.0, spark = 0.0, rimD = 0.0;
  if (uDrops > 0.0) {
    for (int i = 0; i < 8; i++) {
      vec4 D = DROP[i]; vec2 d = (vUv - D.xy) * asp / D.z; d.y /= D.w;
      d *= 1.0 + 0.16 * sin(atan(d.y, d.x) * 3.0 + float(i) * 2.1);
      float l = length(d); if (l >= 1.0) continue;
      float m = (1.0 - smoothstep(0.72, 1.0, l)) * min(1.0, uDrops * 1.5);
      bend -= d * D.z * (0.75 + 0.9 * l * l) * m / asp; inDrop = max(inDrop, m);
      rimD = max(rimD, smoothstep(0.55, 0.9, l) * (1.0 - smoothstep(0.9, 1.0, l)) * smoothstep(0.3, -0.6, d.y));
      spark = max(spark, (1.0 - smoothstep(0.08, 0.26, length(d - vec2(-0.34, 0.42)))) + 0.5 * (1.0 - smoothstep(0.0, 0.4, length((d - vec2(0.2, -0.55)) * vec2(1.0, 2.2)))));
    }
    // one smear, wiped across the upper right corner
    vec2 d = (vUv - vec2(0.84, 0.86)) * asp; d = mat2(0.8, -0.6, 0.6, 0.8) * d; d /= vec2(0.19, 0.04);
    float m = (1.0 - smoothstep(0.2, 1.0, length(d))) * uDrops;
    bend += vec2(sin(d.x * 9.0 + d.y * 4.0), cos(d.x * 7.0)) * 0.006 * m; inDrop = max(inDrop, m * 0.55);
  }
  vec2 q = uv + bend;
  vec3 s;
  if (uRadial > 0.0) {                     // zoom blur: longer the farther from its centre
    vec2 o = (q - vec2(uAt.x, 1.0 - uAt.y)) * asp; vec2 d = o / length(0.5 * asp) * uRadial / 1080.0 / asp;
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    s = vec3(0.0); for (int i = 0; i < 12; i++) s += pic(q - d * ((float(i) + j) / 12.0), ca);
    s /= 12.0;
  } else s = pic(q, ca);
  if (inDrop > 0.0) {
    vec2 o = vec2(5.0) / outRes;
    s = mix(s, (s + pic(q + o, ca) + pic(q - o, ca) + pic(q + vec2(o.x, -o.y), ca) + pic(q + vec2(-o.x, o.y), ca)) * 0.2, inDrop) * (1.0 - 0.32 * rimD * uDrops);
    s += spark * 0.55 * uDrops * (0.5 + texture2D(tBloom, vUv).rgb + 0.4 * texture2D(tPic, vUv).rgb) * step(0.01, inDrop);
  }
  // the light in the glass, added as on film (screen)
  vec3 add = vec3(0.0);
  float vis = 0.0; vec3 sunCol = vec3(1.0, 0.86, 0.62);
  vec2 off = max(max(-uSun.xy, uSun.xy - 1.0), 0.0); float inFrame = uSun.z > 0.5 ? 1.0 - smoothstep(0.0, 0.35, length(off * vec2(1.0, outRes.y / outRes.x))) : 0.0;
  if (inFrame > 0.0 && (uFlare > 0.0 || uDirt > 0.0)) {
    vec3 m = texture2D(tVis, vec2(0.5)).rgb; vis = smoothstep(0.02, 0.5, dot(m, vec3(0.333))) * inFrame;
    if (vis > 0.0) sunCol = mix(sunCol, m / max(max(m.r, max(m.g, m.b)), 1e-3), 0.5);
  }
  if (uRays > 0.0 && inFrame > 0.0) add += texture2D(tRays, uv).rgb * uRays * inFrame * 0.7 * vec3(1.06, 0.96, 0.82);
  if (uFlare > 0.0) {
    vec3 st = texture2D(tStreak, uv).rgb;
    add += st / (1.0 + st) * vec3(0.75, 0.8, 1.2) * uFlare * 1.5;
    if (vis > 0.0) {
      vec2 d = (vUv - uSun.xy) * asp;
      add += sunCol * vec3(1.0, 0.92, 0.85) * uFlare * vis * (0.34 * exp(-abs(d.y) / 0.005) * exp(-abs(d.x) / 0.38) + 0.1 * exp(-abs(d.y) / 0.028) * exp(-abs(d.x) / 0.22) + 0.1 * exp(-length(d) / 0.11));
      vec2 ax = (vec2(0.5) - uSun.xy) * asp, me = (vUv - 0.5) * asp + ax - ax;
      for (int i = 0; i < 4; i++) {
        float k = i == 0 ? 0.55 : i == 1 ? 1.25 : i == 2 ? 1.55 : 1.9, r = i == 0 ? 0.04 : i == 1 ? 0.022 : i == 2 ? 0.085 : 0.035;
        float l = length((vUv - (uSun.xy + (vec2(0.5) - uSun.xy) * k)) * asp) / r;
        add += (i == 2 ? vec3(0.3, 0.45, 0.8) : i == 1 ? vec3(0.9, 0.55, 0.35) : vec3(0.45, 0.8, 0.55)) * uFlare * vis * 0.075 * (1.0 - smoothstep(0.82, 1.0, l)) * (0.45 + 0.55 * smoothstep(0.3, 0.9, l));
      }
    }
  }
  if (uDirt > 0.0) {
    vec2 d = (vUv - uSun.xy) * asp; vec3 bl = texture2D(tBloom, vUv).rgb; vec2 dt = texture2D(tDirt, vUv).rg;
    vec3 lightOn = bl * 1.6 + sunCol * (0.75 * vis * exp(-length(d) / 0.42) + 0.035);
    add += (dt.r * 0.8 + dt.g * 0.45) * lightOn * uDirt;
  }
  s += add * clamp(1.0 - s * 0.75, 0.0, 1.0);
  // grade
  s = max(s * uGain + uLift * (1.0 - s), 0.0);
  s = pow(s, 1.0 / uGamma);
  s = (s - 0.5) * uCon + 0.5;
  float Y = dot(s, vec3(0.2126, 0.7152, 0.0722));
  s = mix(vec3(Y), s, uSat);
  vec3 tint = mix(uSplitA, uSplitB, smoothstep(0.1, 0.9, Y));
  s += (tint - dot(tint, vec3(0.2126, 0.7152, 0.0722))) * uSplit;
  // vignette; a heart beat pulls the edge in
  vec2 v = (vUv - 0.5) * asp * 0.62;
  s *= 1.0 - uVig * smoothstep(0.35 - 0.17 * uPulse, 1.05 - 0.35 * uPulse, length(v));
  // eyelids: two soft curved edges meet in the middle
  if (uLids > 0.0) {
    float x = (vUv.x - 0.5) * 2.0, y = vUv.y - 0.47, open = (1.0 - uLids) * 0.72 * (1.0 - 0.35 * x * x);
    float m = max(smoothstep(open - 0.07, open + 0.03, abs(y)) * smoothstep(0.0, 0.12, uLids), smoothstep(0.93, 1.0, uLids));
    s = mix(s, vec3(0.035, 0.012, 0.035), m);
  }
  vec2 cell = floor(gl_FragCoord.xy * 1080.0 / outRes.x / 1.6);
  float g = hash(cell + uSeed * 17.0) + hash(cell * 1.7 + uSeed * 31.0) - 1.0;
  s += g * uGrain * 0.085 * (1.0 - 0.5 * Y);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(s + (n - 0.5) / 255.0, 1.0);
}`;

const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const;

export interface PostArgs {
  near: number; far: number; fd: number; ap: number; expo: number; bloom: number;
  dof: boolean; post: boolean;
  motion?: { invVP: THREE.Matrix4; prevVP: THREE.Matrix4; eye: THREE.Vector3; nearR: number; movers: Mover[] } | null;
}

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** the uniforms of the lens pass */
function lensBlock() {
  const u = { uShake: V3(), uLift: V3(), uGamma: V3(1, 1, 1), uGain: V3(1, 1, 1), uSplitA: V3(0.5, 0.5, 0.5), uSplitB: V3(0.5, 0.5, 0.5), uSun: V3(),
    uSat: 1, uCon: 1, uSplit: 0, uVig: 0.22, uPulse: 0, uGrain: 0, uSeed: 0, uCa: 0, uLids: 0, uRays: 0, uFlare: 0, uDirt: 0, uDrops: 0, uRadial: 0, uAt: new THREE.Vector2(0.5, 0.5) };
  return Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) as { [K in keyof typeof u]: { value: (typeof u)[K] } };
}

export class Post {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private half: THREE.WebGLRenderTarget; private gat: THREE.WebGLRenderTarget; private tent: THREE.WebGLRenderTarget;
  private moved: THREE.WebGLRenderTarget | null = null;
  private toned: THREE.WebGLRenderTarget;
  look = lensBlock();
  private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = [];
  private m: Record<string, THREE.ShaderMaterial>;
  private mask: THREE.WebGLRenderTarget; private vis = new THREE.WebGLRenderTarget(1, 1, rtOpt); private rayA: THREE.WebGLRenderTarget; private ray: THREE.WebGLRenderTarget;
  private stA: THREE.WebGLRenderTarget; private st: THREE.WebGLRenderTarget; private dirt: THREE.Texture | null = null;
  /** milliseconds of each pass when timing is on */
  timing: ((name: string) => void) | null = null;

  constructor(private r: THREE.WebGLRenderer, private w: number, private h: number, private sw: number, private sh: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, undefined); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const hw = Math.max(2, sw >> 1), hh = Math.max(2, sh >> 1);
    this.half = new THREE.WebGLRenderTarget(hw, hh, rtOpt); this.gat = new THREE.WebGLRenderTarget(hw, hh, rtOpt); this.tent = new THREE.WebGLRenderTarget(hw, hh, rtOpt);
    for (let i = 0; i < 4; i++) { const o = [Math.max(2, hw >> (i + 1)), Math.max(2, hh >> (i + 1))]; this.down.push(new THREE.WebGLRenderTarget(o[0], o[1], rtOpt)); if (i < 3) this.up.push(new THREE.WebGLRenderTarget(o[0], o[1], rtOpt)); }
    this.toned = new THREE.WebGLRenderTarget(w, h, rtOpt);
    const small = (dx: number, dy: number) => new THREE.WebGLRenderTarget(Math.max(2, sw >> dx), Math.max(2, sh >> dy), rtOpt);
    this.mask = small(2, 2); this.rayA = small(2, 2); this.ray = small(2, 2); this.stA = small(2, 3); this.st = small(2, 3);
    const V = () => new THREE.Vector2(), v4 = () => Array.from({ length: MAX_MOVERS }, () => new THREE.Vector4()), c = { near: 0.1, far: 100, fd: 1, ap: 1 };
    this.m = {
      motion: pass(MOTION, { tCol: null, tDep: null, invVP: new THREE.Matrix4(), prevVP: new THREE.Matrix4(), res: V(), mC: v4(), mD: v4(), eye: new THREE.Vector3(), nearR: 0, nm: 0 }),
      down: pass(DOWN, { tCol: null, tDep: null, px: V(), ...c }),
      gather: pass(GATHER, { t: null, px: V(), R: 1 }),
      tent: pass(TENT, { t: null, px: V() }),
      bright: pass(BRIGHT, { t: null, px: V(), expo: 1, thr: 1.0 }),
      dual: pass(DUAL, { t: null, px: V() }),
      upm: pass(UP, { t: null, tAdd: null, px: V() }),
      lens: (() => { const m = pass(LENS, { tPic: null, tDep: null, tBloom: null, outRes: V(), tVis: null, tRays: null, tStreak: null, tDirt: null }); Object.assign(m.uniforms, this.look); return m; })(),
      raymask: pass(RAYMASK, { tPic: null, tDep: null, px: V(), near: 0.1, far: 300 }),
      vis: pass(VIS, { t: null, sun: V() }),
      rays: pass(RAYS, { t: null, sun: V(), reach: 1, aspect: 1 }),
      streak: pass(STREAK, { t: null, step_: 0, thr: 0 }),
      final: pass(FINAL, { tCol: null, tDep: null, tDof: null, tBloom: null, px: V(), outRes: V(), expo: 1, bloom: 0, cocPx: 1, useDof: 0, sharp: 0.35, ...c }),
    };
  }
  /** feeds the lens pass from spec.look; sun = uv (y up) of the light in the picture, z = 1 when it is ahead of the lens */
  setLook(L: Look, F: number, sun: THREE.Vector3) {
    const u = this.look, g = L.grade ?? {};
    u.uShake.value.set(...(L.shake ?? [0, 0, 0]));
    u.uLift.value.set(...(g.lift ?? [0, 0, 0])); u.uGamma.value.set(...(g.gamma ?? [1, 1, 1])); u.uGain.value.set(...(g.gain ?? [1, 1, 1]));
    u.uSat.value = g.sat ?? 1; u.uCon.value = g.con ?? 1; u.uSplit.value = g.split?.[2] ?? 0;
    if (g.split) [u.uSplitA.value, u.uSplitB.value].forEach((t, i) => { const c = new THREE.Color(g.split![i] as string).convertLinearToSRGB(); t.set(c.r, c.g, c.b); });
    u.uVig.value = L.vig ?? 0.22; u.uPulse.value = L.pulse ?? 0; u.uGrain.value = L.grain ?? 0; u.uSeed.value = F % 997; u.uCa.value = L.ca ?? 0; u.uLids.value = L.lids ?? 0;
    u.uRays.value = L.rays ?? 0; u.uFlare.value = L.flare ?? 0; u.uDirt.value = L.dirt ?? 0; u.uDrops.value = L.drops ?? 0; u.uRadial.value = L.radial ?? 0;
    u.uAt.value.set(...(L.at ?? [0.5, 0.5])); u.uSun.value.copy(sun);
  }
  private run(name: string, out: THREE.WebGLRenderTarget | null, u: Record<string, any>) {
    const m = this.m[name];
    for (const k in u) { const v = m.uniforms[k].value; if (v && v.isVector2) v.set(u[k][0], u[k][1]); else if (v && v.isMatrix4) v.copy(u[k]); else m.uniforms[k].value = u[k]; }
    this.quad.material = m;
    this.r.setRenderTarget(out);
    this.r.render(this.scene, this.cam);
  }
  /** color = the resolved main pass (or what the soft pass made of it) */
  render(rt: THREE.WebGLRenderTarget, color: THREE.Texture, a: PostArgs) {
    let col: THREE.Texture = color; const dep = rt.depthTexture!;
    const T = (n: string) => this.timing?.(n);
    if (a.motion && a.post) {
      this.moved ??= new THREE.WebGLRenderTarget(this.sw, this.sh, rtOpt);
      const mu = this.m.motion.uniforms, mv = a.motion.movers.slice(0, MAX_MOVERS);
      mv.forEach((m, i) => { mu.mC.value[i].set(m.c.x, m.c.y, m.c.z, m.r); mu.mD.value[i].set(m.d.x, m.d.y, m.d.z, m.floor); });
      mu.eye.value.copy(a.motion.eye);
      this.run('motion', this.moved, { tCol: col, tDep: dep, invVP: a.motion.invVP, prevVP: a.motion.prevVP, res: [this.sw, this.sh], nearR: a.motion.nearR, nm: mv.length });
      col = this.moved.texture; T('motion');
    }
    const hw = this.half.width, hh = this.half.height;
    const useDof = a.post && a.dof && a.ap > 0.2;
    // circle of confusion in texels of the half buffer
    const apH = a.ap * hw / 1080;
    if (a.post) {
      this.run('down', this.half, { tCol: col, tDep: dep, px: [1 / this.sw, 1 / this.sh], near: a.near, far: a.far, fd: a.fd, ap: useDof ? apH : 0 });
      T('half');
    }
    let soft = this.half;
    if (useDof) {
      this.run('gather', this.gat, { t: this.half.texture, px: [1 / hw, 1 / hh], R: apH * 1.35 });
      this.run('tent', this.tent, { t: this.gat.texture, px: [1 / hw, 1 / hh] });
      soft = this.tent; T('dof');
    }
    const bloom = a.post ? a.bloom : 0;
    if (bloom > 0) {
      this.run('bright', this.down[0], { t: soft.texture, px: [0.5 / hw, 0.5 / hh], expo: a.expo });
      for (let i = 1; i < 4; i++) this.run('dual', this.down[i], { t: this.down[i - 1].texture, px: [1 / this.down[i - 1].width, 1 / this.down[i - 1].height] });
      let low = this.down[3];
      for (let i = 2; i >= 0; i--) { this.run('upm', this.up[i], { t: low.texture, tAdd: this.down[i].texture, px: [1 / low.width, 1 / low.height] }); low = this.up[i]; }
      T('bloom');
    }
    this.run('final', this.toned, {
      tCol: col, tDep: dep, tDof: soft.texture, tBloom: bloom > 0 ? this.up[0].texture : null, px: [1 / this.sw, 1 / this.sh], outRes: [this.w, this.h],
      expo: a.expo, bloom: bloom * 0.28, cocPx: this.w / 1080, useDof: useDof ? 1 : 0, sharp: a.post ? 0.45 : 0, near: a.near, far: a.far, fd: a.fd, ap: a.ap,
    });
    T('final');
    const l = this.m.lens, k = this.look, sun = k.uSun.value, shafts = a.post && sun.z > 0.5 && (k.uRays.value > 0 || k.uFlare.value > 0 || k.uDirt.value > 0);
    if (shafts) {
      this.run('raymask', this.mask, { tPic: this.toned.texture, tDep: dep, px: [0.25 / this.mask.width, 0.25 / this.mask.height], near: a.near, far: a.far });
      this.run('vis', this.vis, { t: this.mask.texture, sun: [sun.x, sun.y] });
      if (k.uRays.value > 0) {
        this.run('rays', this.rayA, { t: this.mask.texture, sun: [sun.x, sun.y], reach: 0.92, aspect: this.h / this.w });
        this.run('rays', this.ray, { t: this.rayA.texture, sun: [sun.x, sun.y], reach: 0.92 / 12, aspect: this.h / this.w });
      }
    }
    if (k.uFlare.value > 0 && bloom > 0) {
      this.run('streak', this.stA, { t: this.up[0].texture, step_: 2.2 / this.stA.width, thr: 0.35 });
      this.run('streak', this.st, { t: this.stA.texture, step_: 15 / this.stA.width, thr: 0 });
    }
    if (k.uDirt.value > 0) this.dirt ??= dirtTexture();
    l.uniforms.tVis.value = shafts ? this.vis.texture : null; l.uniforms.tRays.value = shafts ? this.ray.texture : null;
    l.uniforms.tStreak.value = bloom > 0 ? this.st.texture : null; l.uniforms.tDirt.value = this.dirt;
    T('rays');
    l.uniforms.tPic.value = this.toned.texture; l.uniforms.tDep.value = dep; l.uniforms.tBloom.value = bloom > 0 ? this.up[0].texture : null; l.uniforms.outRes.value.set(this.w, this.h);
    this.quad.material = l; this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
    T('lens');
  }
}
