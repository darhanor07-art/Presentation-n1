// The horses of the film, painted like the people: baked strides, flat coat with one soft violet shade, an ink hull, a crescent of the
// main lamp outside the ink. Neck, head, ears, stirrups, reins and eyes are posed here; everything is a pure function of the Beast.
import * as THREE from 'three';
import type { LampAt } from './card';
import type { Anchor, Beast, Clip, Coat, Pal } from '../types';
import { FLAT, eyeMaterial, eyePatch, lashes, type EyeData } from './eye';
// @ts-ignore  (esbuild: binary loader)
import G0 from '../../assets/horse_gallop.bin';
// @ts-ignore
import G1 from '../../assets/horse_gallop1.bin';
// @ts-ignore
import W0 from '../../assets/horse_walk.bin';
// @ts-ignore
import W1 from '../../assets/horse_walk1.bin';
// @ts-ignore
import S0 from '../../assets/horse_stand.bin';
// @ts-ignore
import S1 from '../../assets/horse_stand1.bin';

interface Part { name: string; n: number; ph: number; pos: Float32Array; nor: Int8Array; idx: Uint32Array; a0: Uint8Array; a1: Uint8Array; a2: Uint8Array; uv: Float32Array; rest: Float32Array; base: number }
interface Data { head: any; parts: Record<string, Part> }
const cache = new Map<Uint8Array, Data>();
function read(u8: Uint8Array): Data {
  const hit = cache.get(u8); if (hit) return hit;
  const b = u8.byteOffset % 4 ? u8.slice() : u8, dv = new DataView(b.buffer, b.byteOffset), hl = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), o = b.byteOffset + 4 + hl, parts: Record<string, Part> = {};
  for (const p of head.parts) {
    const q = new Uint16Array(b.buffer, o + p.pos, p.ph * p.n * 3), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) pos[i + k] = p.min[k] + q[i + k] * p.sc[k];
    const u = (off: number) => new Uint8Array(b.buffer, o + off, p.n * 4);
    parts[p.name] = { name: p.name, n: p.n, ph: p.ph, pos, nor: new Int8Array(b.buffer, o + p.nor, p.ph * p.n * 4), idx: new Uint32Array(b.buffer, o + p.idx, p.m * 3), a0: u(p.a0), a1: u(p.a1), a2: u(p.a2), uv: new Float32Array(b.buffer, o + p.uv, p.n * 2), rest: new Float32Array(b.buffer, o + p.rest, p.n * 3), base: 0 };
  }
  const d = { head, parts }; cache.set(u8, d); return d;
}
const FILES: Record<Clip, [Uint8Array, Uint8Array]> = { gallop: [G0, G1], walk: [W0, W1], stand: [S0, S1] };

// ---------------------------------------------------------------- paint
interface CoatPaint { coat: string; point: string; light: string; hair: string; glint: string; white: number; dapple: number }
export const COATS: Record<Coat, CoatPaint> = {
  hero: { coat: '#784F33', point: '#24151A', light: '#90623E', hair: '#1D1218', glint: '#3E2832', white: 1, dapple: 0 },
  bay: { coat: '#7E5238', point: '#2A1A1C', light: '#AC864E', hair: '#211519', glint: '#442C30', white: 0, dapple: 0 },
  black: { coat: '#27222C', point: '#141118', light: '#3A343F', hair: '#110E16', glint: '#38324A', white: 0, dapple: 0 },
  chestnut: { coat: '#8A5038', point: '#764218', light: '#BC8E46', hair: '#7A3518', glint: '#C06A2C', white: 0, dapple: 0 },
  grey: { coat: '#A3A0A8', point: '#57525F', light: '#D2CDC8', hair: '#6F6A76', glint: '#C4C0C8', white: 0, dapple: 1 },
  dun: { coat: '#B4976E', point: '#3C2926', light: '#DCBC86', hair: '#2E1F1C', glint: '#6E4C3C', white: 0, dapple: 0 },
};
const GEAR = ['#000000', '#000000', '#4C281A', '#2C1913', '#A27A34', '#837C6A', '#82847E', '#64606E', '#705638'];     // by material: coat, hair, leather, dark leather, brass, felt, greatcoat, iron, rope

const VERT = `attribute vec4 a0, a1, a2; attribute vec3 rest; varying vec3 vN, vW, vR; varying vec4 vA1, vA2; varying vec2 vUv; varying float vMat;
uniform float uInk, uPx, uMode, uPush; uniform vec2 uShift, uRes;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix) * normal); vN = n; vA1 = a1; vA2 = a2; vR = rest; vUv = uv; vMat = floor(a0.x * 255.0 + 0.5);
  float px = distance(w.xyz, cameraPosition) * uPx;                       // metres per pixel of a 1080 wide picture, here
  // the line: a few pixels on the screen, heavier under than over
  if (uMode > 0.5) w.xyz += n * min(uInk * px * (1.0 + 0.42 * max(-n.y, 0.0) - 0.20 * max(n.y, 0.0)), 0.030);
  if (uMode > 0.5 && uMode < 1.5) w.xyz += normalize(w.xyz - cameraPosition) * uPush;     // thin overlapping things: their line stays behind the neighbour
  vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  if (uMode > 1.5) gl_Position.xy += uShift * clamp(0.035 / px, 2.0, 7.0) * 2.0 / uRes * gl_Position.w; }`;
const FRAG = `uniform vec3 uAmb, uL[3], uDir[3], uFog, uFlat, uCoat, uPoint, uLightC, uHair, uGlint, uGear[9], uE; uniform float uExpo, uFogNear, uFogFar, uMode, uDim, uGray, uWhite, uDapple; uniform vec4 uTint;
varying vec3 vN, vW, vR; varying vec4 vA1, vA2; varying vec2 vUv; varying float vMat;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float edge(float v, float at){ float w = max(fwidth(v), 0.004); return smoothstep(at - w, at + w, v); }
${FLAT}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing && uMode < 0.5) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 c; float f = uFogFar > 0.0 ? smoothstep(uFogNear, uFogFar, distance(vW, cameraPosition)) : 0.0;
  if (uMode > 1.5) { if (int(vMat + 0.5) == 1 && vA1.b > 0.9 && vUv.y < 0.74) discard; gl_FragColor = vec4(uFlat * uDim / uExpo * (1.0 - f), 1.0); return; }
  if (uMode > 0.5) { c = uFlat * uDim; { float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(g), uGray); c = mix(c, uTint.rgb * 0.1, uTint.a); } gl_FragColor = vec4(mix(c / uExpo, uFog, f), 1.0); return; }
  float white = 0.0; vec3 paint; int m = int(vMat + 0.5);                         // a constant still arrives as 4.9999
  float ink = 0.0;
  if (m == 0) {
    paint = mix(uCoat, uLightC, smoothstep(0.30, 0.55, vA1.g));
    if (uDapple > 0.5) {                                                   // dapples hinted: soft pale rounds on the barrel and quarters
      vec3 q = vR * 13.0, i = floor(q); float d = 9.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = i + vec3(x, y, z); d = min(d, distance(q, o + vec3(h3(o), h3(o + 7.0), h3(o + 13.0)))); }
      paint = mix(paint, uLightC, smoothstep(0.50, 0.30, d) * 0.75 * smoothstep(0.65, 0.95, vR.y) * (1.0 - smoothstep(0.55, 1.0, vR.z)));
    }
    paint = mix(paint, uPoint, 0.5 * (smoothstep(0.22, 0.34, vA1.r) + smoothstep(0.64, 0.76, vA1.r)));
    white = edge(vA1.b, 0.5) * uWhite;
    paint = mix(paint, vec3(0.86, 0.76, 0.62), white);
    paint = mix(paint, mix(vec3(0.028, 0.018, 0.020), vec3(0.36, 0.25, 0.17), white), edge(vA1.a, 0.5));      // hooves: dark horn, pale under the sock
    ink = edge(vA2.b, 0.5);
  } else if (m == 1) {
    // three near-black tones; a thin streak on some locks; one soft broken band of light across the hanging ones
    paint = vA1.r > 0.75 ? uHair * vec3(1.75, 1.20, 0.80) : vA1.r > 0.25 ? mix(uHair, uGlint, 0.30) : uHair;
    float u = vUv.x, t = vUv.y;
    if (vA1.b > 0.9 && vA1.r > 0.75) paint = mix(uHair, uHair * vec3(3.0, 2.0, 1.3), smoothstep(0.25, 0.85, t));   // the flying mane: violet at the root, warm brown to the tip
    float streak = vA1.g * edge(u, 0.12) * (1.0 - edge(u, 0.55)) * edge(t, 0.16) * (1.0 - edge(t, 0.62));
    float band = vA1.b > 0.02 && vA1.b < 0.9 ? 0.75 * smoothstep(0.12, 0.05, abs(t - vA1.b - 0.05 * u)) : 0.0;
    paint = mix(paint, uGlint, max(streak, band));
  } else {
    paint = uGear[m];
    if (m == 2) paint = mix(paint, vec3(0.30, 0.13, 0.05), edge(max(abs(vUv.x), abs(vUv.y)), 0.80) * (1.0 - edge(max(abs(vUv.x), abs(vUv.y)), 0.87)));   // stitched edge of flaps
    if (m == 5) { float e = max(abs(vUv.x), abs(vUv.y)); paint = mix(paint, vec3(0.34, 0.09, 0.05), edge(e, 0.82) * (1.0 - edge(e, 0.90))); }   // a red stripe along the felt
    if (m == 6) paint *= 0.9 + 0.1 * step(0.5, fract(vR.x * 9.0));
  }
  vec3 E = uAmb; for (int i = 0; i < 3; i++) E += uL[i] * clamp((dot(N, uDir[i]) + 0.7) / 1.7, 0.0, 1.0);
  E = mix(vec3(dot(E, vec3(0.2126, 0.7152, 0.0722))), E, 0.7);
  float k = dot(N, uDir[0]), s = smoothstep(-0.14, -0.05, k);
  c = paintLit(paint, k, uE);
  c = mix(c, paint * uE * mix(vec3(0.74, 0.66, 0.76), vec3(1.0), s), white);
  vec3 H = normalize(uDir[0] + V);
  if (m == 0) {
    c *= mix(vec3(1.0), vec3(0.62, 0.52, 0.74), smoothstep(0.35, 0.55, vA2.r) * 0.7 + vA2.r * 0.15);
    // small painted lights on neck, shoulder and croup
    c *= 1.0 + 0.20 * edge(vA2.g * smoothstep(0.20, 0.80, dot(N, normalize(H + vec3(0.0, 0.35, 0.0)))), 0.48) * s;
  } else c += paint * E * (m == 4 || m == 7 ? 1.3 : 0.18) * smoothstep(0.90, 0.94, dot(N, H)) * s;
  c = mix(c, vec3(0.006, 0.003, 0.004), ink * 0.92);
  c *= uDim;
  { float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(g) * vec3(0.92, 0.97, 1.12), uGray); c = mix(c, uTint.rgb * (0.35 + 0.9 * g), uTint.a); }
  float mx = max(c.r, max(c.g, c.b)); if (mx > 0.9) c *= (0.9 + 0.12 * (1.0 - exp(-(mx - 0.9) * 3.0))) / mx;
  gl_FragColor = vec4(mix(c / uExpo, uFog, f), 1.0);
}`;

// ---------------------------------------------------------------- the neck: eight joints from the withers to the poll
const DOWN = [0.34, 0.29, 0.22, 0.13, -0.03, -0.10, -0.18, -0.27];        // share of the bend at each joint: the base goes down, the head stays hanging
const UP = [0.34, 0.30, 0.20, 0.10, -0.02, -0.08, -0.12, -0.14];
const TURN = [0.06, 0.10, 0.12, 0.14, 0.14, 0.15, 0.15, 0.14];
function chain(J: number[][], pitch: number, yaw: number, shares: number[], out: THREE.Matrix4[]) {
  const R = new THREE.Matrix4(), Q = new THREE.Matrix4(), T = new THREE.Matrix4();
  out[0].identity();
  for (let k = 0; k < 8; k++) {
    const [x, y, z] = J[k];
    R.makeRotationY(yaw * TURN[k]).multiply(Q.makeRotationX(pitch * shares[k]));
    T.makeTranslation(x, y, z).multiply(R).multiply(Q.makeTranslation(-x, -y, -z));
    out[k + 1].multiplyMatrices(out[k], T);
  }
}

interface Geo { geo: THREE.BufferGeometry; pos: THREE.BufferAttribute; nor: THREE.BufferAttribute }
interface Slot { body: THREE.Mesh; ink: THREE.Mesh; rim: THREE.Mesh }
const PARTS = ['body', 'ears', 'hair', 'saddle', 'bridle', 'halter'];
const INK: Record<string, number> = { body: 3.3, ears: 3.0, hair: 2.2, saddle: 2.1, bridle: 1.5, halter: 1.7, rope: 1.3 };     // px at 1080 wide

export class Horse {
  group = new THREE.Group();
  mirror = 0;                       // 0..1: the burning horizon and the tank in the eye (seen only close up)
  tremble = 0;                      // shifts the glint of the eye
  private lod: 0 | 1;
  private u: Record<string, THREE.IUniform>;
  private slots: Record<string, Slot> = {};
  private geos = new Map<string, Geo>();
  private key = '';
  private eyes: { simple: THREE.Mesh; macro: THREE.Group | null; holder: THREE.Group; key: string; at: THREE.Vector3 }[] = [];
  private data!: Data; private clip: Clip = 'stand';
  private T = Array.from({ length: 9 }, () => new THREE.Matrix4());
  private anchors: Record<string, THREE.Matrix4> = {};
  private blink = 0; private fright = 0; private rider = false;

  constructor(lod: 0 | 1) {
    this.lod = lod; this.group.rotation.order = 'YXZ';
    const v3 = () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], col = () => new THREE.Color();
    this.u = { uAmb: { value: new THREE.Vector3() }, uL: { value: v3() }, uDir: { value: v3() }, uFog: { value: new THREE.Vector3() }, uExpo: { value: 1 }, uFogNear: { value: 0 }, uFogFar: { value: 0 },
      uPx: { value: 0.001 }, uRes: { value: new THREE.Vector2(1080, 1920) }, uDim: { value: 1 }, uGray: { value: 0 }, uTint: { value: new THREE.Vector4() }, uE: { value: new THREE.Vector3() },
      uCoat: { value: col() }, uPoint: { value: col() }, uLightC: { value: col() }, uHair: { value: col() }, uGlint: { value: col() }, uWhite: { value: 0 }, uDapple: { value: 0 }, uGear: { value: GEAR.map(g => new THREE.Color(g)) },
      uBlink: { value: 0 }, uFright: { value: 0 }, uMirror: { value: 0 }, uTremble: { value: 0 } };
    for (const name of [...PARTS, 'rope']) {
      const mk = (mode: number, side: THREE.Side, flat: string, extra: any = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side, transparent: true, forceSinglePass: true,
        uniforms: { ...this.u, uMode: { value: mode }, uInk: { value: INK[name] }, uPush: { value: name === 'body' || name === 'ears' ? 0 : 0.011 }, uFlat: { value: new THREE.Color(flat) }, uShift: { value: new THREE.Vector2() } }, ...extra });
      const empty = new THREE.BufferGeometry();
      const body = new THREE.Mesh(empty, mk(0, THREE.DoubleSide, '#000000')), ink = new THREE.Mesh(empty, mk(1, THREE.BackSide, '#150B10'));
      const rim = new THREE.Mesh(empty, mk(2, THREE.DoubleSide, '#000000', { depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
      for (const m of [body, ink, rim]) { m.frustumCulled = false; m.visible = false; this.group.add(m); }
      body.castShadow = name !== 'rope';      // fixed: the stage turns it off for a Beast with shadow: false
      this.slots[name] = { body, ink, rim };
    }
    if (lod === 0) for (let i = 0; i < 2; i++) {
      const holder = new THREE.Group(), simple = new THREE.Mesh(new THREE.BufferGeometry(), eyeMaterial(this.u, false));
      simple.frustumCulled = false; holder.add(simple); holder.matrixAutoUpdate = false; this.group.add(holder);
      this.eyes.push({ simple, macro: null, holder, key: '', at: new THREE.Vector3() });
    }
  }

  private geometry(id: string, p: { n: number; idx: Uint32Array; a0: Uint8Array; a1: Uint8Array; a2: Uint8Array; uv: Float32Array; rest: Float32Array }): Geo {
    let g = this.geos.get(id); if (g) return g;
    const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(p.n * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(p.n * 3), 3);
    geo.setAttribute('position', pos); geo.setAttribute('normal', nor); geo.setIndex(new THREE.BufferAttribute(p.idx, 1));
    geo.setAttribute('a0', new THREE.BufferAttribute(p.a0, 4, true)); geo.setAttribute('a1', new THREE.BufferAttribute(p.a1, 4, true)); geo.setAttribute('a2', new THREE.BufferAttribute(p.a2, 4, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); geo.setAttribute('rest', new THREE.BufferAttribute(p.rest, 3));
    g = { geo, pos, nor }; this.geos.set(id, g); return g;
  }
  private use(name: string, g: Geo | null) {
    const s = this.slots[name];
    for (const m of [s.body, s.ink, s.rim]) { m.visible = !!g; if (g) m.geometry = g.geo; }
  }

  update(b: Beast) {
    const clip = b.clip, data = read(FILES[clip][this.lod]), H = data.head, n = H.ph;
    this.data = data; this.clip = clip;
    this.group.position.set(...b.pos); this.group.rotation.set(-(b.pitch ?? 0), b.yaw, b.roll ?? 0);             // pitch + = nose up this.group.scale.setScalar(b.s ?? 1); this.group.updateMatrixWorld(true);
    const coat = COATS[b.coat ?? 'hero'], u = this.u;
    for (const [k, v] of [['uCoat', coat.coat], ['uPoint', coat.point], ['uLightC', coat.light], ['uHair', coat.hair], ['uGlint', coat.glint]]) (u[k].value as THREE.Color).set(v);
    u.uWhite.value = coat.white; u.uDapple.value = coat.dapple;
    u.uDim.value = b.dim ?? 1; u.uGray.value = b.gray ?? 0;
    if (b.tint) { const t = new THREE.Color(b.tint); u.uTint.value.set(t.r, t.g, t.b, 0.45); } else u.uTint.value.set(0, 0, 0, 0);
    this.rider = !!b.rider;
    const neck = Math.max(-1, Math.min(1, b.neck ?? 0)), look = b.look ?? 0, ears = Math.max(-1, Math.min(1, b.ears ?? 0)), swing = b.swing ?? 0, tack = b.tack ?? 'none';
    this.blink = Math.max(0, Math.min(1, b.blink ?? 0)); this.fright = Math.max(0, Math.min(1, -ears * 1.4 - 0.4));
    u.uBlink.value = this.blink; u.uFright.value = this.fright;
    const x = (((b.ph % 1) + 1) % 1) * n, key = [clip, x.toFixed(5), neck, look, ears, swing, tack, this.rider].join('|');
    if (key === this.key) return;
    this.key = key;
    const i1 = Math.floor(x) % n, f = x - Math.floor(x), i0 = (i1 + n - 1) % n, i2 = (i1 + 1) % n, i3 = (i1 + 2) % n, f2 = f * f, f3 = f2 * f;
    const K = [-0.5 * f3 + f2 - 0.5 * f, 1.5 * f3 - 2.5 * f2 + 1, -1.5 * f3 + 2 * f2 + 0.5 * f, 0.5 * f3 - 0.5 * f2], I = [i0, i1, i2, i3];
    const mix = (get: (p: number) => number[]) => { const a = I.map(get); return a[1].map((_, k) => K[0] * a[0][k] + K[1] * a[1][k] + K[2] * a[2][k] + K[3] * a[3][k]); };
    // ---- the neck bend
    const J: number[][] = []; for (let k = 0; k < 9; k++) J.push(mix(p => H.neck[p][k]));
    const muzzle = mix(p => H.anchors[p].muzzle), shares = neck < 0 ? DOWN : UP;
    let pitch = neck < 0 ? 0 : -0.58 * neck;
    if (neck < 0) {                                        // find how far down brings the muzzle to the grass
      let lo = 0, hi = 3.2; const q = new THREE.Vector3(), target = muzzle[1] + (0.07 - muzzle[1]) * -neck;
      for (let it = 0; it < 18; it++) { const mid = (lo + hi) / 2; chain(J, mid, 0, shares, this.T); q.set(muzzle[0], muzzle[1], muzzle[2]).applyMatrix4(this.T[8]); if (q.y > target) lo = mid; else hi = mid; }
      pitch = lo;
    }
    chain(J, pitch, look, shares, this.T);
    const bent = neck !== 0 || look !== 0;
    const bentJ = J.map((j, k) => new THREE.Vector3(j[0], j[1], j[2]).applyMatrix4(this.T[k]));
    /** the neck's cross-section nearest to a point of the side view: distance from its middle line, half width and half depth there */
    const neckNear = (y: number, z: number) => {
      let best = 1e9, k = 0, t = 0;
      for (let i = 0; i < 8; i++) { const a = bentJ[i], b = bentJ[i + 1], dy = b.y - a.y, dz = b.z - a.z, q = Math.max(0, Math.min(1, ((y - a.y) * dy + (z - a.z) * dz) / (dy * dy + dz * dz + 1e-9))), d = Math.hypot(y - a.y - dy * q, z - a.z - dz * q); if (d < best) { best = d; k = i; t = q; } }
      return { d: best, w: H.neckW[k] * (1 - t) + H.neckW[k + 1] * t, h: H.neckH[k] * (1 - t) + H.neckH[k + 1] * t, cx: bentJ[k].x * (1 - t) + bentJ[k + 1].x * t };
    };
    // ---- ears: laid back or pricked, turned about their roots
    const axes = mix(p => H.head[p]), L = new THREE.Vector3(axes[0], axes[1], axes[2]).normalize(), A = new THREE.Vector3(axes[3], axes[4], axes[5]).normalize(), F = new THREE.Vector3(axes[6], axes[7], axes[8]).normalize();
    const laid = Math.max(0, -ears), back = ears > 0 ? -0.18 * ears : 0;
    const sense = A.clone().negate().applyAxisAngle(L, 0.3).dot(F) < -F.dot(A) ? 1 : -1;      // the sign that lays the ears toward the neck
    const earM = [0, 1].map(k => {
      // flat ears turn out, a little up and back: laid straight back they point at the rider and read as round knobs
      const sg = k ? -1 : 1, c = mix(p => H.ears[p][k]), M = new THREE.Matrix4().makeRotationAxis(L, back * sense);
      const e = A.clone().multiplyScalar(-0.28).addScaledVector(F, 0.92).addScaledVector(L, 0.30 * sg).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(e, new THREE.Vector3(sg * 0.78, 0.30, -0.55).normalize());
      M.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().slerp(q, laid)));
      const out = sg * 0.022 * laid;                                                             // and stay outside the mane
      return new THREE.Matrix4().makeTranslation(c[0] + L.x * out, c[1] + L.y * out, c[2] + L.z * out).multiply(M).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2]));
    });
    const bars = [0, 1].map(k => mix(p => H.bars[p][k]));
    // ---- the parts
    const wear: Record<string, boolean> = { body: true, ears: true, hair: true, saddle: tack === 'saddle', bridle: tack === 'saddle', halter: tack === 'halter' };
    const Te = this.T.map(m => m.elements), v = new THREE.Vector3(), nv = new THREE.Vector3();
    for (const name of PARTS) {
      if (!wear[name]) { this.use(name, null); continue; }
      const p = data.parts[name], g = this.geometry(clip + name, p), P = p.pos, N = p.nor, len = p.n * 3, out = g.pos.array as Float32Array, on = g.nor.array as Float32Array;
      const a = I[0] * len, bb = I[1] * len, c = I[2] * len, d = I[3] * len;
      for (let i = 0; i < len; i++) out[i] = K[0] * P[a + i] + K[1] * P[bb + i] + K[2] * P[c + i] + K[3] * P[d + i];
      for (let i = 0, j = 0; i < len; i += 3, j += 4) for (let k = 0; k < 3; k++) on[i + k] = (N[I[1] * p.n * 4 + j + k] * (1 - f) + N[I[2] * p.n * 4 + j + k] * f) / 127;
      // ears
      if (name === 'ears' && ears !== 0) for (let i = 0; i < p.n; i++) {
        const w = p.a0[i * 4 + 2] / 255; if (w <= 0) continue;
        const M = earM[p.a0[i * 4 + 3] > 127 ? 1 : 0];
        v.fromArray(out, i * 3); nv.copy(v).applyMatrix4(M); v.lerp(nv, w).toArray(out, i * 3);
        v.fromArray(on, i * 3).transformDirection(M); v.toArray(on, i * 3);
      }
      // empty stirrups swing about the saddle bar
      if (name === 'saddle' && swing !== 0) for (let i = 0; i < p.n; i++) {
        const w = p.a2[i * 4 + 3] / 255; if (w <= 0) continue;
        const bar = bars[out[i * 3] > 0 ? 0 : 1], q = -swing * Math.min(1, w * 1.25), cs = Math.cos(q), sn = Math.sin(q), y = out[i * 3 + 1] - bar[1], z = out[i * 3 + 2] - bar[2];
        out[i * 3 + 1] = bar[1] + y * cs - z * sn; out[i * 3 + 2] = bar[2] + y * sn + z * cs;
      }
      // the neck bend, by the baked weights; hanging hair keeps hanging
      if (bent) {
        const hairLike = name === 'hair', src = hairLike ? out.slice() : out;
        for (let i = 0; i < p.n; i++) {
          const s = (p.a0[i * 4 + 1] / 255) * 8; if (s <= 0) continue;
          const k = Math.min(7, s | 0), t = s - k, M = Te[k], Q = Te[k + 1], o = i * 3, X = src[o], Y = src[o + 1], Z = src[o + 2];
          for (let r = 0; r < 3; r++) {
            const m0 = M[r] * (1 - t) + Q[r] * t, m1 = M[r + 4] * (1 - t) + Q[r + 4] * t, m2 = M[r + 8] * (1 - t) + Q[r + 8] * t, m3 = M[r + 12] * (1 - t) + Q[r + 12] * t;
            out[o + r] = m0 * X + m1 * Y + m2 * Z + m3;
          }
          const nx = on[o], ny = on[o + 1], nz = on[o + 2];
          for (let r = 0; r < 3; r++) on[o + r] = (M[r] * (1 - t) + Q[r] * t) * nx + (M[r + 4] * (1 - t) + Q[r + 4] * t) * ny + (M[r + 8] * (1 - t) + Q[r + 8] * t) * nz;
          if (hairLike) {
            const root = p.rest[i * 3] | 0, g_ = p.rest[i * 3 + 1];
            if (g_ > 0) {                                   // gravity: the free end does not turn with the neck
              v.set(src[root * 3], src[root * 3 + 1], src[root * 3 + 2]); nv.copy(v).applyMatrix4(this.T[k]).lerp(v.clone().applyMatrix4(this.T[k + 1]), t);
              const w = g_ * Math.min(1, Math.abs(pitch) * 1.2);
              for (let r = 0; r < 3; r++) out[o + r] += ((nv.getComponent(r) + src[o + r] - v.getComponent(r)) - out[o + r]) * w;
              out[o + 1] = Math.max(out[o + 1], 0.015);
              if (pitch > 0.2) {                            // and lies on the lowered neck, not inside it
                const side = src[root * 3] > J[k][0] ? 1 : -1, near = neckNear(out[o + 1], out[o + 2]), in_ = near.d / near.h;
                const need = (in_ < 1 ? 1.2 * near.w * Math.sqrt(1 - in_ * in_) : 0) + 0.016 + 0.034 * Math.min(1, p.uv[i * 2 + 1] * 3);
                if (in_ < 1.3 && (out[o] - near.cx) * side < need) out[o] = near.cx + side * need;
                out[o] += side * 0.035 * p.uv[i * 2 + 1] * Math.min(1, pitch);
              }
            }
          }
        }
      }
      if (name === 'body' && neck < -0.8) for (let i = 0; i < p.n; i++) {
        const o = i * 3, y = out[o + 1]; if (p.a0[i * 4 + 1] > 2 || out[o + 2] < 0.12 || y > 0.85) continue;
        out[o] += Math.sign(out[o]) * 0.085 * Math.min(1, (-neck - 0.8) * 5) * (1 - y / 0.85);
      }
      g.pos.needsUpdate = g.nor.needsUpdate = true;
      this.use(name, g);
    }
    // ---- anchors
    const HEAD = ['poll', 'eyeL', 'eyeR', 'bit', 'muzzle', 'bitL', 'bitR', 'chin'];
    for (const name of Object.keys(H.anchors[0])) {
      const a = mix(p => H.anchors[p][name]);
      const ax = new THREE.Vector3(a[3], a[4], a[5]).normalize(), ay = new THREE.Vector3(a[6], a[7], a[8]), az = new THREE.Vector3().crossVectors(ax, ay).normalize(); ay.crossVectors(az, ax);
      const m = (this.anchors[name] ??= new THREE.Matrix4()).makeBasis(ax, ay, az).setPosition(a[0], a[1], a[2]);
      if (HEAD.includes(name)) m.premultiply(this.T[8]);
      if (neck < -0.8 && (name === 'hoof0' || name === 'hoof1')) m.elements[12] += Math.sign(a[0]) * 0.08 * Math.min(1, (-neck - 0.8) * 5);
    }
    this.ropes(tack, J, H);
    // ---- eyes
    if (this.lod === 0) this.eyes.forEach((e, k) => {
      const side = k === 0 ? 'eyeL' : 'eyeR', fr = mix(p => H.eye[side].f[p]);
      const ex = new THREE.Vector3(fr[3], fr[4], fr[5]).normalize(), ey = new THREE.Vector3(fr[6], fr[7], fr[8]), ez = new THREE.Vector3().crossVectors(ex, ey).normalize(); ey.crossVectors(ez, ex).normalize();
      e.holder.matrix.makeBasis(ex, ey, ez).setPosition(fr[0], fr[1], fr[2]).premultiply(this.T[8]);
      e.holder.matrixWorldNeedsUpdate = true;
      const id = clip + side;
      if (e.key !== id) { e.key = id; e.simple.geometry.dispose(); e.simple.geometry = eyePatch(this.eyeData(side), false); if (e.macro) { e.holder.remove(e.macro); e.macro = null; } }
    });
    this.group.updateMatrixWorld(true);
  }

  private eyeData(side: string): EyeData { const E = this.data.head.eye; return { G: E.G, R: E.R, h: E[side].h }; }

  /** reins from the bit rings to the rider's hand, or the loose rope of a halter: never through the neck */
  private ropes(tack: string, J: number[][], H: any) {
    if (tack === 'none') { this.use('rope', null); return; }
    const N = 20, at = (name: string) => new THREE.Vector3().setFromMatrixPosition(this.anchors[name]);
    const bentJ = J.map((j, k) => new THREE.Vector3(j[0], j[1], j[2]).applyMatrix4(this.T[k]));
    const clear = (p: THREE.Vector3, side: number) => {
      let best = 1e9, k = 0, t = 0;
      for (let i = 0; i < 8; i++) { const a = bentJ[i], b = bentJ[i + 1], dy = b.y - a.y, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((p.y - a.y) * dy + (p.z - a.z) * dz) / (dy * dy + dz * dz + 1e-9))), d = Math.hypot(p.y - a.y - dy * u, p.z - a.z - dz * u); if (d < best) { best = d; k = i; t = u; } }
      const w = H.neckW[k] * (1 - t) + H.neckW[k + 1] * t, h = H.neckH[k] * (1 - t) + H.neckH[k + 1] * t, cx = bentJ[k].x * (1 - t) + bentJ[k + 1].x * t;
      const inside = 1 - Math.min(1, Math.max(0, (best - h) / 0.08));
      if (inside > 0 && (p.x - cx) * side < w + 0.022) p.x += (cx + side * (w + 0.022) - p.x) * inside;
    };
    const paths: THREE.Vector3[][] = [], drop = !this.rider && this.clip !== 'gallop';      // nobody holds them: over the pommel
    if (tack === 'saddle') for (const side of [1, -1]) {
      const a = at(side > 0 ? 'bitL' : 'bitR'), hand = at(drop ? 'seat' : 'hand'); hand.x += side * 0.035; if (drop) { hand.y += 0.075; hand.z += 0.17; }
      const c = a.clone().lerp(hand, 0.5); c.y -= drop ? 0.24 : 0.11; c.x = side * 0.20;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < N; i++) { const t = i / (N - 1), p = a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(hand, t * t); if (i && i < N - 1) clear(p, side); pts.push(p); }
      for (let it = 0; it < 4; it++) for (let i = 1; i < N - 1; i++) { pts[i].lerp(pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(0.5), 0.5); }     // no kinks where the neck pushed
      for (let i = 1; i < N - 1; i++) clear(pts[i], side);
      for (let i = 1; i < N - 1; i++) pts[i].lerp(pts[i - 1].clone().add(pts[i + 1]).multiplyScalar(0.5), 0.4);
      paths.push(pts);
    } else {
      // the loose rope: hangs from the chin in a soft curve, its end lies on the ground
      const a = at('chin'), pts: THREE.Vector3[] = [], g0 = new THREE.Vector3(a.x + 0.10, 0.012, a.z - 0.02), c = new THREE.Vector3(a.x + 0.02, Math.min(a.y * 0.15, 0.2), a.z + 0.10), end = new THREE.Vector3(a.x + 0.42, 0.012, a.z - 0.36);
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), q = Math.min(1, t / 0.65), r = Math.max(0, (t - 0.65) / 0.35);
        const p = t <= 0.65 ? a.clone().multiplyScalar((1 - q) * (1 - q)).addScaledVector(c, 2 * q * (1 - q)).addScaledVector(g0, q * q) : g0.clone().lerp(end, r);
        p.x += Math.sin(r * 6.3) * 0.05; p.y = Math.max(0.012, p.y); pts.push(p);
      }
      paths.push(pts, pts);
    }
    let g = this.geos.get('rope');
    if (!g) {
      const n = 2 * N * 5, idx = new Uint32Array(2 * (N - 1) * 5 * 6), a0 = new Uint8Array(n * 4); let q = 0;
      for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) for (let k = 0; k < 5; k++) { const a = (s * N + i) * 5 + k, b = (s * N + i) * 5 + (k + 1) % 5, c = a + 5, d = b + 5; idx.set([a, b, d, a, d, c], q); q += 6; }
      g = this.geometry('rope', { n, idx, a0, a1: new Uint8Array(n * 4), a2: new Uint8Array(n * 4), uv: new Float32Array(n * 2), rest: new Float32Array(n * 3) });
    }
    const a0 = g.geo.getAttribute('a0') as THREE.BufferAttribute, mat = tack === 'saddle' ? 3 : 8; for (let i = 0; i < a0.count; i++) (a0.array as Uint8Array)[i * 4] = mat; a0.needsUpdate = true;
    const pos = g.pos.array as Float32Array, nor = g.nor.array as Float32Array, r = tack === 'saddle' ? 0.0085 : 0.012, T = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), Y = new THREE.Vector3(1, 0, 0);
    paths.forEach((pts, s) => pts.forEach((p, i) => {
      T.subVectors(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); e1.crossVectors(T, Y).normalize(); e2.crossVectors(T, e1);
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, o = ((s * N + i) * 5 + k) * 3, nx = e1.x * Math.cos(a) + e2.x * Math.sin(a), ny = e1.y * Math.cos(a) + e2.y * Math.sin(a), nz = e1.z * Math.cos(a) + e2.z * Math.sin(a);
        pos[o] = p.x + nx * r; pos[o + 1] = p.y + ny * r; pos[o + 2] = p.z + nz * r; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; }
    }));
    g.pos.needsUpdate = g.nor.needsUpdate = true;
    this.use('rope', g);
  }

  anchor(name: Anchor | 'muzzle' | 'hoof0' | 'hoof1' | 'hoof2' | 'hoof3'): THREE.Matrix4 {
    return new THREE.Matrix4().multiplyMatrices(this.group.matrixWorld, this.anchors[name] ?? new THREE.Matrix4());
  }

  light(cam: THREE.PerspectiveCamera, lamps: LampAt[], pal: Pal, order: number) {
    const u = this.u, right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3(); cam.matrixWorld.extractBasis(right, up, back);
    const centre = new THREE.Vector3(0, 1.2, 0).applyMatrix4(this.group.matrixWorld), eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const toCam = eye.clone().sub(centre).normalize();
    const got = lamps.map(l => { const to = l.pos.clone().sub(centre), d = Math.max(0.35, to.length()); to.normalize(); let k = l.i / (d * d) / Math.PI;
      if (l.dir) { const c = -to.dot(l.dir), x = Math.min(1, Math.max(0, (c - l.cosA) / Math.max(1e-4, l.cosB - l.cosA))); k *= 0.12 + 0.88 * x * x * (3 - 2 * x); } return { l, to, k }; }).sort((p, q) => q.k - p.k).slice(0, 3);
    const lum = (x: number, y: number, z: number) => 0.2126 * x + 0.7152 * y + 0.0722 * z, amb = new THREE.Color(pal.amb);
    let fl = 0; for (const g of got) fl += lum(g.l.col.r, g.l.col.g, g.l.col.b) * g.k * Math.min(1, Math.max(0, (toCam.dot(g.to) + 0.7) / 1.7));
    const share = Math.max(0.25, pal.level - Math.min(pal.level * 0.75, lum(amb.r, amb.g, amb.b) * pal.ambI)), scale = fl > 1e-4 ? share / fl : 0, front = fl > 0.02 ? 1 : fl / 0.02;
    u.uAmb.value.set(amb.r, amb.g, amb.b).multiplyScalar(pal.ambI).addScalar(share * (1 - front));
    const rim = new THREE.Color(0, 0, 0), shift = new THREE.Vector2(); let best = 0;
    for (let i = 0; i < 3; i++) { const g = got[i]; if (!g) { u.uL.value[i].set(0, 0, 0); u.uDir.value[i].set(0, 1, 0); continue; }
      u.uL.value[i].set(g.l.col.r, g.l.col.g, g.l.col.b).multiplyScalar(g.k * scale * front); u.uDir.value[i].copy(g.to);
      const x = g.to.dot(right), y = g.to.dot(up), len = Math.hypot(x, y), b = Math.max(0, -g.to.dot(toCam)), str = Math.min(0.95, g.l.rim * Math.min(0.9, Math.sqrt(g.k) * 0.9) * Math.min(1, len * 1.6) * (0.75 + 0.6 * b) * 1.1), mx = Math.max(g.l.col.r, g.l.col.g, g.l.col.b, 1e-4);
      if (str > best) { best = str; rim.setRGB((g.l.col.r / mx) ** 2 * str, (g.l.col.g / mx) ** 2 * str, (g.l.col.b / mx) ** 2 * str); shift.set(x / Math.max(len, 1e-4), y / Math.max(len, 1e-4)); } }
    u.uE.value.copy(u.uAmb.value);
    for (let i = 0; i < 3; i++) u.uE.value.addScaledVector(u.uL.value[i], Math.min(1, Math.max(0, (toCam.dot(u.uDir.value[i]) + 0.7) / 1.7)));
    u.uExpo.value = pal.expo || 1; u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect / 1080;
    if (pal.fog) { const f = new THREE.Color(pal.fog); u.uFog.value.set(f.r, f.g, f.b); u.uFogNear.value = pal.fogNear ?? 10; u.uFogFar.value = pal.fogFar ?? 60; } else u.uFogFar.value = 0;
    for (const s of Object.values(this.slots)) {
      s.rim.renderOrder = order; s.body.renderOrder = order + 1; s.ink.renderOrder = order + 1; s.rim.visible = s.body.visible && best > 0.02;
      const ru = (s.rim.material as THREE.ShaderMaterial).uniforms; ru.uFlat.value.copy(rim); ru.uShift.value.copy(shift);
    }
    // ---- close to an eye the eye is drawn in full
    u.uMirror.value = this.mirror; u.uTremble.value = this.tremble;
    this.eyes.forEach((e, k) => {
      const side = k === 0 ? 'eyeL' : 'eyeR';
      e.at.setFromMatrixPosition(e.holder.matrix).applyMatrix4(this.group.matrixWorld);
      const near = e.at.distanceTo(eye) < 0.9 * (this.group.scale.x || 1);
      if (near && !e.macro) {
        const d = this.eyeData(side);
        const skin = new THREE.Mesh(eyePatch(d, true), eyeMaterial(this.u, true)), hair = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#0d070a', side: THREE.DoubleSide, transparent: true }));
        skin.frustumCulled = hair.frustumCulled = false; e.macro = new THREE.Group(); e.macro.add(skin, hair); e.macro.userData.d = d; e.holder.add(e.macro); e.macro.updateMatrixWorld(true);
      }
      e.simple.visible = !near; e.simple.renderOrder = order + 2;
      if (e.macro) {
        e.macro.visible = near;
        const [skin, hair] = e.macro.children as THREE.Mesh[]; skin.renderOrder = order + 2; hair.renderOrder = order + 3;
        if (hair.userData.blink !== this.blink) { hair.userData.blink = this.blink; hair.geometry.dispose(); hair.geometry = lashes(e.macro.userData.d, this.blink); }
      }
    });
  }
}
