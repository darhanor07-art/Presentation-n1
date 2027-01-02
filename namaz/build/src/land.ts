// Жер: бір тұтас бедер, фото қабаттары бар шынайы топырақ, тас көше, дала. «Қылыш, ат, танк» фильмінің әдісімен.
import * as THREE from 'three';
import { clamp, fbm, hash, lerp, smooth, ss, v3, vnoise, cv } from './util';
import { AVENUE, BACK, FORT, GARDEN, HILL, HOUSES, LANE_E, LANE_W, MOSQUE, PAVILION, PEAK, RIVER_W, SQUARE, STREET, TEA, WORKSHOP, HOME, riverX, BRIDGE_Z } from './plan';
import { COMMON, LIGHT, U, worldMat } from './env';

export const FC = [-40, -40], FS = 640;
/** қаладан алыстық: 0 = қала ішінде тегіс */
const outTown = (x: number, z: number) => { const dx = Math.max(-58 - x, x - 74, 0), dz = Math.max(-112 - z, z - 78, 0); return Math.hypot(dx, dz); };
function mountain(x: number, z: number) {
  const dx = x - PEAK[0], dz = z - PEAK[1], d = Math.hypot(dx, dz * .96), R = 150; if (d > R) return 0; const k = 1 - d / R, a = Math.atan2(dz, dx);
  const rid = 1 - Math.abs(2 * vnoise(Math.cos(a) * 2.6 + 9 + d / 90, Math.sin(a) * 2.6 + 9, 5) - 1), r2 = 1 - Math.abs(2 * fbm(x / 31, z / 31, 9, 3) - 1);
  let h = 66 * Math.pow(k, 1.45) + 32 * Math.exp(-Math.pow(d / 30, 1.15)) + (rid * 24 + r2 * 15 - 12) * smooth(k * 3) * (1 - smooth((k - .74) / .2)) * .95; h += (fbm(x / 9, z / 9, 13, 3) - .5) * 8 * smooth(k * 2.4) * (1 - .75 * smooth((k - .86) / .1));
  const top = 92; return lerp(Math.min(h, top + 1.2), top, 1 - ss(2.6, 5.2, d));
}
export function H0(x: number, z: number): number {
  const o = outTown(x, z), w = smooth(o / 70); let h = (fbm(x / 95, z / 95, 3, 3) - .5) * 9 * w + (fbm(x / 21, z / 21, 7, 3) - .5) * 1.5 * smooth(o / 18);
  const hd = Math.hypot((x - HILL[0]) * .8, z - HILL[1]); h = lerp(h, 15.5 * Math.exp(-((hd / 47) ** 2)) + h * .35, smooth(1 - hd / 130));
  // шоқының төбесі жайпақ
  h = lerp(15.3, h, ss(5, 17, hd));
  h += mountain(x, z);
  // өзен алқабы
  const rx = Math.abs(x - riverX(z)); const bank = ss(RIVER_W + 9, RIVER_W - 1, rx); h = lerp(h, -.25, ss(40, 20, rx) * .85); h = lerp(h, -2.9 - .5 * vnoise(x / 3, z / 3, 21), bank);
  if (rx > RIVER_W - 1 && rx < RIVER_W + 12) h += .22 * (vnoise(x / 2.1, z / 2.1, 23) - .5);
  // көпірге апарар жол
  const rd = Math.abs(z - BRIDGE_Z); if (x > 56 && rx > RIVER_W + .5 && x < riverX(z)) h = lerp(h, .05, ss(6, 2.8, rd));
  const gd = Math.hypot(x - GARDEN[0], z - GARDEN[1]); h = lerp(h, .0, ss(15, 8, gd));
  const av = Math.max(Math.abs(x) - 56, 0), ad = Math.hypot(av, z - AVENUE.z); h = lerp(h, .02, ss(26, 10, ad));
  return h;
}
const N = 640;
let HG: Float32Array;
/** бедердің биіктігі (1 м тор, екі сызықты) */
export function ground(x: number, z: number): number {
  const u = (x - FC[0]) / FS * N + N / 2 - .5, v = (z - FC[1]) / FS * N + N / 2 - .5; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return H0(x, z);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (HG[k] * (1 - a) + HG[k + 1] * a) * (1 - b) + (HG[k + N] * (1 - a) + HG[k + N + 1] * a) * b;
}
export const grassy = { mask: null as Uint8ClampedArray | null };
export const MC = [0, -20], MS = 256, MN = 1280;
export function maskAt(x: number, z: number): [number, number, number, number] { const i = Math.floor((x - MC[0]) / MS * MN + MN / 2), j = Math.floor((z - MC[1]) / MS * MN + MN / 2); if (i < 0 || j < 0 || i >= MN || j >= MN || !grassy.mask) return [0, 0, 0, 255]; const k = (j * MN + i) * 4, m = grassy.mask; return [m[k], m[k + 1], m[k + 2], m[k + 3]]; }

export function bakeFields() {
  HG = new Float32Array(N * N); const half = new Uint16Array(N * N); const X = (i: number) => FC[0] + (i + .5 - N / 2) * FS / N, Z = (j: number) => FC[1] + (j + .5 - N / 2) * FS / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = H0(X(i), Z(j)); HG[j * N + i] = h; half[j * N + i] = THREE.DataUtils.toHalfFloat(h); }
  const ht = new THREE.DataTexture(half, N, N, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true; U.uHgt.value = ht;
  const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X(i), z = Z(j), k = (j * N + i) * 4; d[k] = 255 * clamp((fbm(x / 15, z / 15, 11, 3) - .5) * 2.3 + .5); d[k + 1] = 255 * clamp((fbm(x / 6.5, z / 6.5, 23, 3) * .65 + vnoise(x / 24, z / 24, 29) * .35 - .5) * 2.4 + .55); d[k + 2] = 255 * fbm(x / 34, z / 34, 71, 3); d[k + 3] = 255 * clamp((fbm(x / 7, z / 7, 37, 3) - .5) * 3 + .45); }
  const ft = new THREE.DataTexture(d, N, N); ft.minFilter = THREE.LinearMipmapLinearFilter; ft.magFilter = THREE.LinearFilter; ft.generateMipmaps = true; ft.wrapS = ft.wrapT = THREE.MirroredRepeatWrapping; ft.needsUpdate = true; U.uField.value = ft;
}
/** қала жерінің маскасы: R = тас төсеніш, G = топырақ жол, B = тақта тас, A = үй түбіндегі көлеңке */
export function bakeMask() {
  const s = MN / MS, px = (x: number) => (x - MC[0]) * s + MN / 2, pz = (z: number) => (z - MC[1]) * s + MN / 2;
  const layer = (f: (g: CanvasRenderingContext2D) => void, blur = 0) => cv(MN, MN, g => { g.fillStyle = '#000'; g.fillRect(0, 0, MN, MN); g.fillStyle = g.strokeStyle = '#fff'; if (blur) g.filter = `blur(${blur}px)`; f(g); }).getContext('2d')!.getImageData(0, 0, MN, MN).data;
  const rect = (g: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number) => g.fillRect(px(x0), pz(z0), (x1 - x0) * s, (z1 - z0) * s);
  const line = (g: CanvasRenderingContext2D, w: number, ...p: number[]) => { g.lineWidth = w * s; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(px(p[i]), pz(p[i + 1])) : g.moveTo(px(p[i]), pz(p[i + 1])); g.stroke(); };
  const cob = layer(g => { rect(g, STREET.x0 - .6, STREET.z0 - 6, STREET.x1 + .8, STREET.z1 + 4); rect(g, SQUARE.x0 - 1.6, SQUARE.z0, SQUARE.x1 + .5, SQUARE.z1); rect(g, 8, LANE_E.z0, 30, LANE_E.z1); rect(g, -42, LANE_W.z0, -8, LANE_W.z1); g.beginPath(); g.arc(px(FORT.c[0]), pz(FORT.c[1]), FORT.r * s * 1.02, 0, 7); g.fill(); rect(g, -3.4, -112, 3.4, -100); }, 1.2);
  const dirt = layer(g => { line(g, 5.2, 26, 18.2, 84, 18.2); line(g, 4.2, 110, 18.2, 128, 19); line(g, 5, -40, -29.5, -60, -29, -128, -20); line(g, 4.4, 0, -108, 0, -134); line(g, 4.2, -60, AVENUE.z + 7, 60, AVENUE.z + 7); line(g, 5, 0, 68, -2, 90, -4, 108); line(g, 2.2, 60, 18, 60, -2); line(g, 2.4, 78, 18, 82, 30, 83, 40); g.globalAlpha = .62; for (const [x, z, , w, d] of BACK) { g.beginPath(); g.ellipse(px(x), pz(z), (w * .95) * s, (d * .95) * s, 0, 0, 7); g.fill(); } g.globalAlpha = .8; rect(g, 8, -58, 26, 72); rect(g, -26, 48, -8, 72); rect(g, -26, -60, -8, -33); }, 5);
  const flag = layer(g => { rect(g, MOSQUE.cx - MOSQUE.hw - 3.4, -MOSQUE.hd - 3.6, -12.2, MOSQUE.hd + 3.6); rect(g, PAVILION.x0, PAVILION.z0, PAVILION.x1 + .6, PAVILION.z1); rect(g, WORKSHOP.x0 - 3.4, WORKSHOP.z0 - .8, WORKSHOP.x0 + .4, WORKSHOP.z1 + .6); rect(g, TEA.x0 - 3.4, TEA.z0 - .4, TEA.x0 + .4, TEA.z1 + .6); }, 1);
  const ao = layer(g => { const b = (x0: number, z0: number, x1: number, z1: number) => rect(g, x0 - .1, z0 - .1, x1 + .1, z1 + .1); for (const h of HOUSES) b(h.x0, h.z0, h.x1, h.z1); for (const h of [WORKSHOP, TEA, HOME]) b(h.x0, h.z0, h.x1, h.z1); const m = MOSQUE; b(m.cx - m.hw - 1, -m.hd - 1, m.cx + m.hw + 1, m.hd + 1); for (const [x, z, a, w, d] of BACK) { g.save(); g.translate(px(x), pz(z)); g.rotate(-a); g.fillRect(-w / 2 * s, -d / 2 * s, w * s, d * s); g.restore(); } }, 4.5);
  const d = new Uint8ClampedArray(MN * MN * 4); for (let i = 0; i < MN * MN * 4; i += 4) { d[i] = cob[i]; d[i + 1] = dirt[i]; d[i + 2] = flag[i]; d[i + 3] = 255 - ao[i] * .8; } grassy.mask = d;
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), MN, MN); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uMask.value = t;
}
export const LANDF = /* glsl */`
vec4 maskAt(vec2 p){ vec2 u = (p - vec2(${MC[0].toFixed(1)}, ${MC[1].toFixed(1)})) / ${MS.toFixed(1)} + .5; vec2 e = abs(u - .5); return max(e.x, e.y) > .498 ? vec4(0, 0, 0, 1) : texture(uMask, u); }
/** аллеядағы бес мезгіл: x = қар, y = сары жапырақ, z = жасыл */
vec3 season(vec2 p){ float y = p.y - ${AVENUE.z.toFixed(1)}; if (abs(y) > 24.0) return vec3(0); float e = (texture(uField, p / 90.0).b - .5) * 9.0 + (texture(uField, p / 23.0).g - .5) * 2.2; float a = smoothstep(11.0, 6.5, length(vec2(p.x, y * .9)) + e), w = smoothstep(12.0, 7.5, length(vec2(p.x - 22.0, y * .9)) + e); float g = smoothstep(13.0, 7.0, min(length(vec2(p.x + 44.0, y * .8)), min(length(vec2(p.x + 22.0, y * .8)), length(vec2(p.x - 44.0, y * .8)))) + e); return vec3(w, a, g); }
`;
const FIX = '';
void COMMON; void LIGHT; void HOME;

export function makeLand(far = true) {
  const root = new THREE.Group(), mat = worldMat(FIX + `out vec3 vW, vN; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, GROUND_FS);
  // торлар: сахна бар жер ұсақ, алыс жер ірі
  const C = 40, span = FS / C; const geo = (x0: number, z0: number, size: number, cell: number, skirt: number) => {
    const n = Math.round(size / cell), m = n + 3, P = new Float32Array(m * m * 3), Nn = new Int8Array(m * m * 3), I: number[] = [], e = Math.max(.5, cell * .5), h = (x: number, z: number) => ground(x, z);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const ii = clamp(i - 1, 0, n), jj = clamp(j - 1, 0, n), x = x0 + ii * cell, z = z0 + jj * cell, k = (j * m + i) * 3, edge = i === 0 || j === 0 || i === m - 1 || j === m - 1; P[k] = x; P[k + 1] = h(x, z) - (edge ? skirt : 0); P[k + 2] = z; const nx = h(x - e, z) - h(x + e, z), nz = h(x, z - e) - h(x, z + e), l = Math.hypot(nx, 2 * e, nz); Nn[k] = nx / l * 127; Nn[k + 1] = 2 * e / l * 127; Nn[k + 2] = nz / l * 127; }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3, true)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
  const near = (x: number, z: number, px: number, pz: number) => Math.hypot(Math.max(Math.abs(x - px) - C / 2, 0), Math.max(Math.abs(z - pz) - C / 2, 0));
  for (let j = 0; j < span; j++) for (let i = 0; i < span; i++) {
    const x0 = FC[0] - FS / 2 + i * C, z0 = FC[1] - FS / 2 + j * C, cx = x0 + C / 2, cz = z0 + C / 2; let cell = 5; const inT = cx > -70 && cx < 80 && cz > -120 && cz < 80;
    if (inT) cell = 4; if (Math.abs(cx - riverX(cz)) < 34 && Math.abs(cz - 20) < 120) cell = 1.25; if (near(cx, cz, HILL[0], HILL[1]) < 14) cell = 1; if (near(cx, cz, PEAK[0], PEAK[1]) < 10) cell = .625; else if (near(cx, cz, PEAK[0], PEAK[1]) < 90) cell = 2; if (near(cx, cz, -76, -30) < 10) cell = 2;
    const m = new THREE.Mesh(geo(x0, z0, C, cell, .5), mat); m.matrixAutoUpdate = false; root.add(m);
  }
  if (far) { const g = geo(FC[0] - 1120, FC[1] - 1120, 2240, 40, 0), P = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), d = Math.max(Math.abs(x - FC[0]), Math.abs(z - FC[1])); if (d < FS / 2 - 41) P.setY(i, -30); else if (d < FS / 2 + 10) P.setY(i, P.getY(i) - 1.2); } const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; root.add(m); }
  return { root, mat };
}
const GROUND_FS = FIX + /* glsl */`
in vec3 vW, vN;
#define fld field
${LANDF}
vec4 gl(float l, vec2 u){ return texture(uGr, vec3(u, l)); }
vec3 ml(vec4 t){ vec3 c = t.rgb * 2.0; return c * c; }
bool gNear; vec2 gX, gY;
vec3 hg3(float l, mat2 R, float s, float a, float amp){ if (!gNear) return vec3(0); vec2 ux = R * gX / s, uy = R * gY / s, u = R * vW.xz / s; return vec3(a, textureGrad(uGr, vec3(u + ux, l), ux, uy).a - a, textureGrad(uGr, vec3(u + uy, l), ux, uy).a - a) * amp; }
const mat2 I2 = mat2(1, 0, 0, 1), Q2 = mat2(.8, .6, -.6, .8);
void main(){
  vec2 p = vW.xz; vec3 V = vW - cameraPosition; float dist = length(V); vec3 n = normalize(vN);
  vec4 m = maskAt(p), fl = fld(p), fm = fld(p * 3.7 + 91.0), fx = fld(p * 17.0 + 13.0); vec3 se = season(p);
  float tn = fl.r + (fm.r - .5) * .5, vg = fl.g, farK = smoothstep(7.0, 45.0, dist);
  vec2 q = mat2(.8, .6, -.6, .8) * p; gX = dFdx(p); gY = dFdy(p); gNear = dist < 34.0;
  float steep = smoothstep(.86, .66, n.y), high = smoothstep(60.0, 88.0, vW.y + (fm.g - .5) * 26.0);
  // көшедегі маскалардың жиегі: шу мен тас биіктігі арқылы табиғи
  float e1 = (fx.g - .5) * .5 + (fm.g - .5) * .35;
  vec4 a0 = gl(0.0, p / 2.6), a1 = gl(1.0, q / 2.1); float g0 = a0.a * .5 + a1.a * .5;
  float det = mix(ml(a0).g, ml(a1).g, .5) * mix(1.0, ml(gl(1.0, p / 13.0)).g, .45);
  // шөп еденінің бояуы: түбінде қоңыр, алыста бүкіл даланың түсі
  vec3 rust = mix(${v3('#5e4a36')}, ${v3('#9c8450')}, farK), gold = mix(${v3('#7a6238')}, ${v3('#c4a65c')}, farK), silver = mix(${v3('#857656')}, ${v3('#cdbd88')}, farK), sage = mix(${v3('#4f5233')}, ${v3('#87894a')}, farK);
  vec3 c = mix(rust, gold, smoothstep(.22, .45, tn)); c = mix(c, silver, smoothstep(.6, .78, tn)); c = mix(c, sage, smoothstep(.55, .72, fm.g) * .85);
  vec3 green = mix(mix(${v3('#33401f')}, ${v3('#6f8638')}, farK), mix(${v3('#48582a')}, ${v3('#8f9c48')}, farK), tn);
  // қала мен өзен маңы жасыл, дала алтын
  float town = smoothstep(118.0, 50.0, length(p - vec2(4.0, 0.0))), riv = smoothstep(46.0, 16.0, abs(p.x - 98.0)); float gk = clamp(max(town * .85, riv * .9) + se.z * .8 + (fl.b - .5) * .5, 0.0, 1.0) * (1.0 - .9 * se.y);
  c = mix(c, green, smoothstep(.15, .85, gk * 1.25 - fx.g * .25)); c *= clamp(det, .42, 1.8) * (.82 + .36 * fm.g); vec3 hh = hg3(0.0, I2, 2.6, a0.a, .018) + hg3(1.0, Q2, 2.1, a1.a, .018);
  // жалаңаш жер
  float bare = smoothstep(.40, .14, vg + (fx.r - .5) * .5) * (1.0 - .55 * gk); vec4 a2 = gl(2.0, q / 1.9); vec3 earth = mix(${v3('#5e4636')}, ${v3('#957450')}, fm.r) * clamp(ml(a2).g, .4, 1.9); c = mix(c, earth, bare * (.9 - .45 * farK)); hh = mix(hh, hg3(2.0, Q2, 1.9, a2.a, .036), bare);
  // топырақ жол
  float wd = smoothstep(.34, .62, m.g + e1 * .8 * (1.0 - abs(m.g * 2.0 - 1.0)) + (fx.r - .5) * .22); if (wd > .004) { vec4 a4 = gl(4.0, p / 2.4), a3 = gl(3.0, q / 2.2); float k3 = smoothstep(.42, .7, fm.r); vec3 dc = mix(${v3('#9a7c5a')} * ml(a4), ${v3('#8b7459')} * ml(a3), k3) * (.86 + .3 * fm.g); c = mix(c, dc, wd); hh = mix(hh, mix(hg3(4.0, I2, 2.4, a4.a, .012), hg3(3.0, Q2, 2.2, a3.a, .032), k3), wd); }
  // тас төсеніш пен тақта тас
  float j = 0.0;
  float wb = smoothstep(.4, .6, m.b); if (wb > .004) { vec4 a6 = gl(6.0, p / 3.3); vec3 sc = ${v3('#9a8c76')} * ml(a6) * (.88 + .24 * fm.r); c = mix(c, sc, wb); hh = mix(hh, hg3(6.0, I2, 3.3, a6.a, .030), wb); j = wb; }
  float wc = smoothstep(.38, .62, m.r + e1 * .5 * (1.0 - abs(m.r * 2.0 - 1.0))) * (1.0 - wb); if (wc > .004) { vec4 a5 = gl(5.0, p / 2.15); float ja = smoothstep(.14, .46, a5.a + (fx.g - .5) * .2); vec3 sc = ${v3('#94897a')} * ml(a5) * (.84 + .32 * fm.r) * mix(vec3(1), vec3(1.06, .99, .9), fl.r); vec3 sand = ${v3('#8a7356')} * (.8 + .4 * fx.b); sc = mix(sand * .86, max(sc, sand * .42), ja); float worn = smoothstep(.58, .8, fm.g * .7 + fl.g * .35); sc = mix(sc, sand, worn * .35 * (1.0 - ja * .6)); c = mix(c, sc, wc); hh = mix(hh, hg3(5.0, I2, 2.15, a5.a, .036), wc); j = max(j, wc); }
  // жартас пен қар: тек тауда
  if (vW.y > 9.0 || steep > .01) { float rk = max(steep, smoothstep(30.0, 62.0, vW.y + (fm.r - .5) * 30.0) * .92) * smoothstep(2.5, 12.0, vW.y); if (abs(p.x - 98.0) < 34.0) rk *= .0;
    vec3 bl = pow(abs(n), vec3(4.0)); bl /= bl.x + bl.y + bl.z; vec4 r1 = gl(7.0, vec2(vW.z, -vW.y) / 7.0) * bl.x + gl(7.0, vec2(vW.x, -vW.y) / 7.0) * bl.z + gl(3.0, p / 4.0) * bl.y; vec4 r2 = gl(7.0, vec2(vW.x + vW.z, -vW.y) / 31.0);
    vec3 rc = mix(${v3('#6b5d52')}, ${v3('#9a8468')}, fl.r) * ml(r1) * mix(1.0, ml(r2).g, .7); c = mix(c, rc, rk); hh = mix(hh, vec3(r1.a, dFdx(r1.a), dFdy(r1.a)) * .16, rk);
    float sn = high * smoothstep(.5, .78, n.y + (r1.a - .5) * .3); vec3 sc = ${v3('#dde6f6')} * (.9 + .16 * fm.b); c = mix(c, sc, sn); hh = mix(hh, hg3(9.0, Q2, 2.6, gl(9.0, q / 2.6).a, .03), sn); }
  // аллея: күзгі жапырақ пен қар
  if (se.x + se.y > .01) { float lf = smoothstep(.45, .62, h21(floor(p * 11.0)) * .6 + fx.g * .5) * se.y; vec3 lc = mix(${v3('#b5641c')}, ${v3('#e0a52e')}, h21(floor(p * 11.0) + 7.0)); c = mix(c, lc * (.7 + .5 * fx.r), lf * .85);
    vec3 sn = mix(${v3('#b9c6ee')}, ${v3('#eef1fc')}, smoothstep(.3, .7, fm.b)) * clamp(ml(gl(9.0, q / 2.6)).g, .8, 1.15); float cv = smoothstep(.1, .55, se.x + (fx.r - .5) * .4); c = mix(c, sn, cv); hh = mix(hh, hg3(9.0, Q2, 2.6, gl(9.0, q / 2.6).a, .05), cv); }
  // өзен жағасы: дымқыл құм
  float rb = smoothstep(.35, -1.0, vW.y) * smoothstep(40.0, 20.0, abs(p.x - 98.0)); if (rb > .01) { vec4 a3 = gl(3.0, p / 1.7); vec3 sc = ${v3('#9b8767')} * ml(a3); float wet = smoothstep(-.75, -1.25, vW.y); sc *= mix(vec3(1), vec3(.48, .46, .5), wet); c = mix(c, sc, smoothstep(.2, .7, rb + (fx.g - .5) * .5)); hh = mix(hh, hg3(3.0, I2, 1.7, a3.a, .04), rb); }
  c *= mix(vec3(.50, .47, .56), vec3(1), m.a);
  // үлкен алыс дақтар
  float farF = smoothstep(70.0, 190.0, dist); c = mix(c, c * mix(vec3(.66, .6, .68), vec3(1.26, 1.2, 1.0), smoothstep(.38, .62, fld(vec2(p.x * .55, p.y * 2.3) * .6 + 40.0).b)), farF * (1.0 - high));
  // бедер: биіктік картасының туындысы
  float bk = smoothstep(34.0, 9.0, dist) * mix(.9, 1.2, j); if (bk > .01) { vec3 sx = dFdx(vW), sy = dFdy(vW); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float dt = dot(sx, r1); if (abs(dt) > 1e-9) { vec3 nn = abs(dt) * n - sign(dt) * (hh.y * r1 + hh.z * r2) * bk; n = normalize(nn); } }
  float nl = clamp(dot(n, uSun), 0.0, 1.0), sh = shadowAt(vW + vec3(0, .02, 0), 0.0) * cloudSun(p); vec3 L = uSunC * nl * sh + (ambient(n) + lampAt(vW, n)) * m.a;
  // көшенің тасы төмен күнде жылтырайды
  vec3 v = V / dist, hv = normalize(uSun - v); float sp = pow(max(dot(n, hv), 0.0), 36.0) * (.10 + .9 * pow(1.0 - max(dot(-v, n), 0.0), 4.0)) * max(j, rb) ; vec3 col = c * L + uSunC * sp * sh * .28;
  o = vec4(fogged(col, vW), 1.0);
}`;
