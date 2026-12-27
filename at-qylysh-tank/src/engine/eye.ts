// The horse's eyes. Far off: a painted almond laid on the baked surface of the head. Under 0.9 m: the same eye in relief
// (wet ball, lids with thickness, lashes, wrinkles, hair strokes) with a reflection painted on a canvas and curved over the ball.
import * as THREE from 'three';

export interface EyeData { G: number; R: number; h: number[] }        // heights of the head's skin around the eye, eye frame
export const EYE_A = 0.031, EYE_UP = 0.022, EYE_DN = 0.019;            // half width and heights of the opening, metres

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function skinHeight(d: EyeData, x: number, y: number) {
  const n = d.G - 1, u = clamp((x + d.R) / (2 * d.R)) * n, v = clamp((y + d.R) / (2 * d.R)) * n, i = Math.min(n - 1, u | 0), j = Math.min(n - 1, v | 0), a = u - i, b = v - j, H = (p: number, q: number) => d.h[p * d.G + q];
  return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
}
/** the two lid edges over x (metres, eye frame), slightly tilted like a horse's */
const lidTop = (x: number) => { const q = clamp(1 - (x / EYE_A) ** 2); return EYE_UP * Math.pow(q, 0.55) + x * 0.10; };
const lidBot = (x: number) => { const q = clamp(1 - (x / EYE_A) ** 2); return -EYE_DN * Math.pow(q, 0.72) + x * 0.10; };

// ------------------------------------------------------------------------------------------------ shader
/** the coat in flat painted steps: shade, half, light, with short edges. Lit = the coat colour itself, never brighter (E is the light on the whole animal) */
export const FLAT = `
vec3 paintLit(vec3 paint, float k, vec3 E){
  float l = dot(E, vec3(0.2126, 0.7152, 0.0722)); vec3 hue = mix(vec3(1.0), E / max(l, 1e-4), 0.30);
  float warm = smoothstep(1.7, 2.8, paint.r / max(paint.b, 1e-4));
  vec3 shade = mix(paint * vec3(0.56, 0.45, 0.68), paint * vec3(0.25, 0.23, 0.23) + vec3(0.003, 0.0, 0.005), warm);
  float mid = smoothstep(-0.14, -0.05, k), top = smoothstep(0.46, 0.55, k);
  return mix(shade, paint * mix(0.78, 1.0, top), mid) * hue * min(l, 1.0);
}
`;
const VERT = `varying vec2 vE; varying vec3 vN, vW; void main(){ vE = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `
uniform vec3 uAmb, uL[3], uDir[3], uFog, uCoat, uLightC, uE; uniform float uExpo, uFogNear, uFogFar, uDim, uGray, uBlink, uFright, uMirror, uTremble, uMacro; uniform vec4 uTint;
uniform sampler2D uRefl, uFur; varying vec2 vE; varying vec3 vN, vW;
const float A = ${EYE_A}, UP = ${EYE_UP}, DN = ${EYE_DN};
float top(float x){ float q = clamp(1.0 - x * x / (A * A), 0.0, 1.0); return UP * pow(q, 0.55) + x * 0.10; }
float bot(float x){ float q = clamp(1.0 - x * x / (A * A), 0.0, 1.0); return -DN * pow(q, 0.72) + x * 0.10; }
${FLAT}
float blob(vec2 p, vec2 c, vec2 r, float aa){ float d = length((p - c) / r); return 1.0 - smoothstep(1.0 - aa / min(r.x, r.y), 1.0 + aa / min(r.x, r.y), d); }
void main(){
  vec2 p = vE; float aa = max(fwidth(p.x), fwidth(p.y)) * 0.8;
  float yt = mix(top(p.x), bot(p.x) + 0.0015, uBlink), yb = bot(p.x);
  float inX = 1.0 - smoothstep(A - aa, A + aa, abs(p.x));
  float open_ = inX * smoothstep(-aa, aa, yt - p.y) * smoothstep(-aa, aa, p.y - yb) * (1.0 - smoothstep(0.93, 0.99, uBlink));
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N;
  vec3 E = uAmb; for (int i = 0; i < 3; i++) E += uL[i] * clamp((dot(N, uDir[i]) + 0.7) / 1.7, 0.0, 1.0);
  E = mix(vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))), E, 0.7);
  vec3 ink = vec3(0.0075, 0.0040, 0.0050);
  // ---- skin around the eye: coat, the pale ring, hair strokes and wrinkles from the painted sheet
  float rr = length((p - vec2(0.0, 0.002)) / vec2(0.050, 0.040));
  vec3 skin = mix(uCoat, uLightC, smoothstep(1.45, 1.0, rr) * smoothstep(0.55, 0.9, rr) * 0.55);
  if (uMacro > 0.5) {
    vec4 fur = texture2D(uFur, p / 0.22 + 0.5);
    float edge = 1.0 - smoothstep(0.065, 0.095, length(p));
    skin = mix(skin, skin * 0.45, fur.r * edge); skin = mix(skin, mix(uLightC, vec3(0.45, 0.25, 0.14), 0.35), fur.g * edge * 0.55);
    skin = mix(skin, skin * vec3(0.42, 0.32, 0.45), smoothstep(1.35, 0.9, rr) * 0.45);
  }
  vec3 c = paintLit(skin, dot(N, uDir[0]), uE);
  float lidW = uMacro > 0.5 ? 0.0046 : 0.0056;
  // the heavy upper lid line, running a little past the outer corner, and a fine lower one
  float ex = abs(p.x) < A ? 0.0 : abs(p.x) - A;
  float dTop = length(vec2(ex, p.y - yt)), taper = 1.0 - smoothstep(0.55 * A, 1.22 * A, abs(p.x)) * 0.75;
  float upper = (1.0 - smoothstep(lidW * taper - aa, lidW * taper + aa, abs(p.y - yt - lidW * 0.45 * taper))) * (1.0 - smoothstep(A * 1.12, A * 1.2, abs(p.x)));
  if (abs(p.x) > A) upper = (1.0 - smoothstep(lidW * taper * 0.7 - aa, lidW * taper * 0.7 + aa, abs(p.y - (p.x * 0.10 - (abs(p.x) - A) * 0.35)))) * (1.0 - smoothstep(A * 1.15, A * 1.22, abs(p.x)));
  float lower = (1.0 - smoothstep(0.0012 - aa, 0.0012 + aa, abs(p.y - yb + 0.0006))) * inX;
  // upper lid skin when it shuts
  float lidSkin = inX * smoothstep(-aa, aa, p.y - yt) * smoothstep(-aa, aa, top(p.x) - p.y);
  c = mix(c, paintLit(uCoat * 0.82, dot(N, uDir[0]), uE), lidSkin);
  // ---- the ball
  if (open_ > 0.001) {
    vec2 q = vec2(p.x / A, (p.y - p.x * 0.10) / ((UP + DN) * 0.5));
    float r = length(q);
    vec3 eye = mix(vec3(0.060, 0.020, 0.008), vec3(0.014, 0.006, 0.006), smoothstep(0.35, 0.95, r));
    eye = mix(eye, vec3(0.135, 0.045, 0.012), smoothstep(0.75, 0.0, length((q - vec2(0.12, -0.42)) * vec2(0.8, 1.5))) * 0.8);    // warm light inside the iris
    eye = mix(eye, vec3(0.004, 0.002, 0.003), blob(p, vec2(0.0, -0.001), vec2(0.0165, 0.0078), aa));                            // the horizontal pupil
    float white = uFright * smoothstep(0.62, 0.86, abs(q.x) + q.y * 0.12) * (p.x < 0.0 ? 1.0 : 0.45);
    eye = mix(eye, vec3(0.62, 0.55, 0.52), white);
    eye *= 0.55 + 0.45 * min(1.0, dot(E, vec3(0.333)));
    if (uMacro > 0.5 && uMirror > 0.001) {
      // curved as on a ball: the picture is compressed toward the rim
      vec2 m = vec2(p.x / (A * 0.93), (p.y + 0.0005 - p.x * 0.06) / 0.0195); float k = clamp(length(m), 0.0, 0.999);
      vec2 w = m / max(length(m), 1e-4) * (asin(k * 0.92) / asin(0.92));
      vec3 refl = texture2D(uRefl, vec2(w.x, w.y + w.x * w.x * 0.10) * 0.40 + vec2(0.495, 0.44)).rgb;
      float fade = 1.0 - smoothstep(0.80, 1.0, length(m));
      eye = mix(eye, refl * 0.92 + eye * 0.35, uMirror * fade);
    }
    // wet: a band of sky along the top of the ball, the lamp's glint, a small second light
    float sky = smoothstep(0.55, 0.0, length((q - vec2(0.05, 0.78)) * vec2(0.75, 2.6)));
    eye += vec3(0.16, 0.17, 0.30) * sky * (uMacro > 0.5 ? 0.8 : 0.6);
    vec3 key = uL[0] / max(max(uL[0].r, max(uL[0].g, uL[0].b)), 1e-4);
    vec2 sh = vec2(sin(uTremble * 47.0), cos(uTremble * 31.0)) * 0.0011 * min(abs(uTremble), 1.0);
    vec2 g0 = vec2(-0.0105, 0.0085) + sh;
    eye = mix(eye, mix(vec3(1.0), key, 0.35) * 1.15, blob(p, g0, uMacro > 0.5 ? vec2(0.0036, 0.0029) : vec2(0.0070, 0.0058), aa));
    eye = mix(eye, vec3(0.72, 0.70, 0.90), blob(p, vec2(0.0115, -0.0085) + sh * 0.6, uMacro > 0.5 ? vec2(0.0017, 0.0014) : vec2(0.0028, 0.0024), aa) * 0.85);
    eye *= 1.0 - 0.55 * smoothstep(0.009, 0.0, yt - p.y);                        // the shadow of the lid and lashes
    if (uMacro > 0.5) eye = mix(eye, vec3(0.11, 0.035, 0.028), smoothstep(0.0032, 0.0, p.y - yb) * 0.8);   // the wet inner rim
    c = mix(c, eye, open_);
    if (uMacro > 0.5) c += vec3(0.55, 0.45, 0.40) * (1.0 - smoothstep(0.00025, 0.0007, abs(p.y - yb - 0.0022))) * inX * open_ * smoothstep(0.9, 0.3, abs(q.x)) * 0.35;
  }
  c = mix(c, ink, max(upper, lower * 0.9));
  c *= uDim;
  { float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(g) * vec3(0.92, 0.97, 1.12), uGray); c = mix(c, uTint.rgb * (0.35 + 0.9 * g), uTint.a); }
  c /= uExpo;
  float f = uFogFar > 0.0 ? smoothstep(uFogNear, uFogFar, distance(vW, cameraPosition)) : 0.0; c = mix(c, uFog, f);
  // only the eye itself and, close up, a soft-edged round of skin are drawn
  float al;
  if (uMacro > 0.5) al = 1.0 - smoothstep(0.072, 0.100, length(p * vec2(0.92, 1.05)));
  else al = clamp(max(max(open_, lidSkin), max(upper, lower)), 0.0, 1.0);
  if (al < 0.01) discard;
  gl_FragColor = vec4(c, al);
}`;

export function eyeMaterial(shared: Record<string, THREE.IUniform>, macro: boolean) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ...shared, uMacro: { value: macro ? 1 : 0 }, uRefl: { value: macro ? reflection() : null }, uFur: { value: macro ? fur() : null } } });
}

// ------------------------------------------------------------------------------------------------ geometry, eye frame: x toward the muzzle, y up, z out of the head
export function eyePatch(d: EyeData, macro: boolean, blink = 0) {
  const nx = macro ? 161 : 25, ny = macro ? 161 : 21, hx = macro ? 0.105 : 0.042, hy = macro ? 0.105 : 0.034;
  const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), idx: number[] = [];
  const h0 = skinHeight(d, 0, 0);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const s = (i / (nx - 1)) * 2 - 1, t = (j / (ny - 1)) * 2 - 1, x = hx * (macro ? Math.sign(s) * Math.abs(s) ** 1.35 : s), y = hy * (macro ? Math.sign(t) * Math.abs(t) ** 1.35 : t);
    let z = skinHeight(d, x, y) + (macro ? 0.0022 : 0.0035);
    const yt = lidTop(x), yb = lidBot(x), yc = x * 0.10, inx = Math.abs(x) < EYE_A;
    const rr = Math.hypot(x / EYE_A, (y - yc) / ((EYE_UP + EYE_DN) / 2));
    // the ball stands out of the socket
    const ball = (skinHeight(d, x * 0.3, y * 0.3) * 0.3 + h0 * 0.7) + 0.011 * Math.sqrt(clamp(1 - (rr / 1.25) ** 2));
    const inside = inx ? smooth(-0.0015, 0.0022, yt - y) * smooth(-0.0015, 0.0022, y - yb) : 0;
    z = z * (1 - inside) + Math.max(z - 0.002, ball) * inside;
    if (macro) {
      // lids with thickness: a roll along each edge of the opening
      const ex = Math.max(0, Math.abs(x) - EYE_A), du = Math.hypot(ex, y - (yt + 0.0045)), dl = Math.hypot(ex, y - (yb - 0.0032)), fall = 1 - smooth(EYE_A * 0.85, EYE_A * 1.35, Math.abs(x));
      z += 0.0085 * Math.exp(-((du / 0.0046) ** 2)) * fall * (1 - inside) + 0.0048 * Math.exp(-((dl / 0.0036) ** 2)) * fall * (1 - inside);
      for (const [off, wid, depth] of [[0.017, 0.0022, 0.0022], [0.027, 0.0026, 0.0018], [-0.015, 0.002, 0.0016], [-0.024, 0.0025, 0.0014]]) {
        const base = off > 0 ? lidTop(x * 0.8) + off : lidBot(x * 0.8) + off;
        z -= depth * Math.exp(-(((y - base) / wid) ** 2)) * (1 - smooth(0.03, 0.05, Math.abs(x + (off > 0 ? 0.004 : -0.006))));
      }
      z += 0.006 * Math.exp(-(((y - (yt + 0.034)) / 0.014) ** 2) - ((x / 0.045) ** 2));       // the brow
    }
    const k = i * ny + j; pos.set([x, y, z], k * 3); uv.set([x, y], k * 2);
    if (i && j) { const a = k - ny - 1, b = k - 1, c = k, e = k - ny; idx.push(a, e, c, a, c, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** lashes of the macro eye: thin curved blades off the upper lid (and a few short ones below) */
export function lashes(d: EyeData, blink: number) {
  const pos: number[] = [], h0 = skinHeight(d, 0, 0), N = 7;
  const strand = (x: number, y: number, z: number, len: number, dx: number, dy: number, out: number, w: number) => {
    const P: number[][] = [];
    for (let k = 0; k <= N; k++) { const t = k / N; P.push([x + dx * len * t, y + dy * len * t * t + 0.25 * len * t * (dy < 0 ? 1 : 0), z + out * len * (t - 0.45 * t * t)]); }
    for (let k = 0; k < N; k++) {
      const a = P[k], b = P[k + 1], wa = w * (1 - k / N), wb = w * (1 - (k + 1) / N), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, sx = -ty / l, sy = tx / l;
      pos.push(a[0] - sx * wa, a[1] - sy * wa, a[2], a[0] + sx * wa, a[1] + sy * wa, a[2], b[0] + sx * wb, b[1] + sy * wb, b[2], a[0] - sx * wa, a[1] - sy * wa, a[2], b[0] + sx * wb, b[1] + sy * wb, b[2], b[0] - sx * wb, b[1] - sy * wb, b[2]);
    }
  };
  for (let i = 0; i < 46; i++) {
    const f = (i + 0.5) / 46, x = EYE_A * (-0.92 + 1.84 * f) + (hash(i) - 0.5) * 0.0016, y = lidTop(x) * (1 - blink) + (lidBot(x) + 0.0015) * blink + 0.0022;
    const z = Math.max(skinHeight(d, x, y), h0) + 0.0105;
    strand(x, y, z, 0.016 + 0.016 * Math.sin(Math.PI * f) * (0.6 + 0.4 * hash(i + 9)), 0.30 + 0.60 * (f - 0.5) + 0.2 * (hash(i + 3) - 0.5), -0.70 - 0.45 * hash(i + 5), 0.95, 0.00062);
  }
  for (let i = 0; i < 18; i++) {
    const f = (i + 0.5) / 18, x = EYE_A * (-0.7 + 1.4 * f), y = lidBot(x) - 0.0026;
    strand(x, y, skinHeight(d, x, y) + 0.0075, 0.005 + 0.003 * hash(i + 40), 0.4 * (f - 0.5) + 0.25, -0.9, 0.6, 0.00022);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

// ------------------------------------------------------------------------------------------------ painted sheets
const sheet = (size: number, paint: (g: CanvasRenderingContext2D, S: number) => void, srgb: boolean) => {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
};
let furT: THREE.Texture | null = null, reflT: THREE.Texture | null = null;

/** short hair strokes (red = darker, green = lighter) flowing round the eye, and the creases; the sheet covers 22 x 22 cm */
function fur() {
  return furT ??= sheet(1024, (g, S) => {
    const M = S / 0.22, X = (x: number) => S / 2 + x * M, Y = (y: number) => S / 2 - y * M;
    g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9000; i++) {
      const x = (hash(i) - 0.5) * 0.2, y = (hash(i + 0.37) - 0.5) * 0.2, ang = Math.atan2(y * 1.4, x) , r = Math.hypot(x, y * 1.3);
      // round the eye near by, along the face farther out
      const k = Math.min(1, Math.max(0, (r - 0.04) / 0.035)), a = (ang - Math.PI / 2) * (1 - k) + (-0.35 + 0.3 * Math.sin(y * 70)) * k;
      const len = 0.0035 + 0.004 * hash(i + 0.7), dx = Math.cos(a) * len, dy = Math.sin(a) * len;
      g.strokeStyle = i % 5 < 3 ? `rgba(255,0,0,${0.10 + 0.22 * hash(i + 2)})` : `rgba(0,255,0,${0.08 + 0.2 * hash(i + 4)})`; g.lineWidth = M * 0.00045;
      g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + dx * 0.5 - dy * 0.12), Y(y + dy * 0.5 + dx * 0.12), X(x + dx), Y(y + dy)); g.stroke();
    }
    for (const [off, w, al, x0, x1] of [[0.0165, 0.0017, 0.75, -0.034, 0.028], [0.0265, 0.0015, 0.55, -0.038, 0.022], [0.035, 0.0009, 0.35, -0.02, 0.03], [-0.0145, 0.0014, 0.6, -0.028, 0.036], [-0.0235, 0.0011, 0.45, -0.018, 0.04]]) {
      g.strokeStyle = `rgba(255,0,0,${al})`;
      for (let k = 0; k < 24; k++) {
        const a = x0 + (x1 - x0) * k / 24, b = x0 + (x1 - x0) * (k + 1.3) / 24, yy = (x: number) => (off > 0 ? lidTop(x * 0.8) : lidBot(x * 0.8)) + off;
        g.lineWidth = M * w * Math.sin(Math.PI * (k + 0.5) / 24); g.beginPath(); g.moveTo(X(a), Y(yy(a))); g.lineTo(X(b), Y(yy(b))); g.stroke();
      }
    }
  }, false);
}

/** what the eye sees: a low burning horizon, smoke, and a tank from the front with its gun on us */
export function reflection() {
  return reflT ??= sheet(1024, (g, S) => {
    const hz = 590;
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#1b1236'); sky.addColorStop(0.45, '#3d1f45'); sky.addColorStop(0.78, '#a4432c'); sky.addColorStop(0.93, '#f08a2c'); sky.addColorStop(1, '#ffd36a');
    g.fillStyle = sky; g.fillRect(0, 0, S, hz);
    const glow = (x: number, y: number, r: number, c0: string, c1: string) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    glow(250, hz - 10, 260, 'rgba(255,214,120,0.95)', 'rgba(255,150,40,0)'); glow(800, hz, 200, 'rgba(255,170,70,0.85)', 'rgba(255,120,30,0)');
    // smoke: piles of round painted puffs that lean with the wind
    const smoke = (x: number, base: number, high: number, wide: number, seed: number, col: string) => {
      for (let i = 0; i < 16; i++) {
        const t = i / 15, r = wide * (0.35 + 0.85 * t) * (0.75 + 0.5 * hash(seed + i)), px = x + t * t * 150 + (hash(seed + i * 3) - 0.5) * wide, py = base - t * high;
        g.fillStyle = col; g.globalAlpha = 0.92 - 0.45 * t; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
        g.globalAlpha = 0.5 * (1 - t); g.fillStyle = '#c8582c'; g.beginPath(); g.arc(px - r * 0.2, py + r * 0.3, r * 0.62, 0, 7); g.fill();
        g.globalAlpha = 0.85 - 0.45 * t; g.fillStyle = col; g.beginPath(); g.arc(px, py + r * 0.02, r * 0.6, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    };
    smoke(170, hz - 6, 420, 48, 3, '#24172c'); smoke(735, hz - 4, 500, 62, 41, '#1d1226'); smoke(900, hz, 260, 40, 77, '#2a1a30');
    const ground = g.createLinearGradient(0, hz, 0, S); ground.addColorStop(0, '#5a2a1c'); ground.addColorStop(0.25, '#2a1418'); ground.addColorStop(1, '#120a12');
    g.fillStyle = ground; g.fillRect(0, hz, S, S - hz);
    // tongues of flame along the horizon
    for (let i = 0; i < 90; i++) {
      const x = i < 55 ? 60 + 330 * hash(i + 100) : 620 + 340 * hash(i + 200), h = 14 + 52 * hash(i + 300) ** 2, w = 7 + 12 * hash(i + 400);
      g.fillStyle = i % 3 ? '#ffab2e' : '#ffe48a'; g.beginPath(); g.moveTo(x - w, hz + 4); g.quadraticCurveTo(x - w * 0.3, hz - h * 0.45, x + w * 0.6, hz - h); g.quadraticCurveTo(x + w * 0.2, hz - h * 0.3, x + w, hz + 4); g.fill();
    }
    for (let i = 0; i < 260; i++) { const x = S * hash(i + 500), y = hz + 8 + (S - hz) * hash(i + 600) ** 1.5, h = 8 + (y - hz) * 0.16; g.strokeStyle = i % 4 ? '#6b3a20' : '#b0642a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 * (hash(i + 700) - 0.5), y - h); g.stroke(); }
    // the tank, from the front, facing us
    const cx = 506, base = 742, ink = '#09060c', body = '#1b1520', edge = '#ff9b3a';
    const poly = (pts: number[][], fill: string, rim = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(cx + x, base + y) : g.moveTo(cx + x, base + y))); g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 7; g.strokeStyle = ink; g.stroke();
      if (rim) { g.lineWidth = 4; g.strokeStyle = edge; g.beginPath(); for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; if (y0 + y1 < -20 && Math.abs(x1 - x0) > Math.abs(y1 - y0)) { g.moveTo(cx + x0, base + y0 - 2); g.lineTo(cx + x1, base + y1 - 2); } } g.stroke(); } };
    glow(cx, base + 6, 230, 'rgba(6,3,8,0.85)', 'rgba(6,3,8,0)');
    for (const s of [-1, 1]) {
      poly([[s * 92, -96], [s * 172, -96], [s * 176, -6], [s * 160, 12], [s * 104, 12], [s * 92, -6]], '#140f18');
      for (let k = 0; k < 7; k++) { g.fillStyle = '#4a2c2c'; g.fillRect(cx + (s < 0 ? -166 : 100), base - 84 + k * 14, 62, 5); }
      poly([[s * 88, -112], [s * 184, -108], [s * 184, -92], [s * 88, -94]], '#241b28');
    }
    poly([[-100, -18], [-104, -96], [-86, -126], [86, -126], [104, -96], [100, -18]], body);
    poly([[-96, -92], [96, -92], [84, -124], [-84, -124]], '#2b2130');
    poly([[-82, -128], [-64, -206], [-38, -216], [44, -216], [70, -204], [84, -128]], '#221a28');
    poly([[-34, -216], [-30, -240], [26, -240], [30, -216]], '#1d1622');
    g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 62, base - 205); g.lineTo(cx + 92, base - 330); g.stroke();
    g.fillStyle = '#382a34'; for (const [x, y] of [[-60, -74], [56, -74]]) { g.beginPath(); g.arc(cx + x, base + y, 9, 0, 7); g.fill(); }
    g.fillStyle = '#05030a'; g.fillRect(cx - 62, base - 108, 30, 9); g.fillRect(cx + 34, base - 108, 24, 9);
    // the gun, pointing straight at the lens
    const ring = (r: number, col: string, dx = 0, dy = 0) => { g.fillStyle = col; g.beginPath(); g.arc(cx + dx, base - 166 + dy, r, 0, 7); g.fill(); };
    poly([[-42, -190], [42, -190], [46, -146], [-46, -146]], '#2a202e', false);
    ring(33, ink); ring(28, '#4a3440'); ring(28, edge, 0, -2); ring(27, '#33242f', 0, 1); ring(19, ink); ring(14, '#000000');
    g.strokeStyle = '#ffd08a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, base - 166, 23, -2.6, -1.0); g.stroke();
    // embers
    for (let i = 0; i < 70; i++) { g.fillStyle = i % 2 ? '#ffb040' : '#ffe9b0'; g.globalAlpha = 0.4 + 0.6 * hash(i + 900); g.beginPath(); g.arc(S * hash(i + 800), hz - 330 * hash(i + 850) ** 2, 1.5 + 2.5 * hash(i + 860), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }, true);
}
