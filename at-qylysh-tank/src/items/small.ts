// The small props. All face +z; all stand on y = 0 unless said otherwise. Everything is a pure function of the state.
// bucket     galvanised, 0.30 m, water with rings. state ring 0..1 (strength), t
// saddle     cavalry saddle as on a horse, y 0 = under the girth. anchor seat
// saddleDown the same lying tipped on the grass, stirrups beside it, girth trailing
// stirrup    one stirrup lying with its strap
// cap        fur hat with ear flaps, tipped on the ground
// scarfOn    white scarf, ORIGIN = its knot (hangs below y 0). state t, wind 0..1; the tails cross to +x and hang beyond x 0.34
// rope       hemp rope from the origin to state x,y,z, sagging `sag` m
// horseshoe  ORIGIN = its middle, upright, facing +z. state clean 0..1
// crate      open weapon crate 1.35 x 0.36 x 0.42 (w, h, d), racks, straw, rope handles
// kettle     soot-bottomed camp kettle, 0.25 m
import * as THREE from 'three';
import type { ItemBuilder, ItemHandle, State, V3 } from '../types';
import saddleBin from '../../assets/items/saddle.bin';
import hatBin from '../../assets/items/hat.bin';
import shoeBin from '../../assets/items/horseshoe.bin';
import { inkMat, inked, readBin } from '../lib/bin';
import { at, box, clamp, cyl, hash, lathe, merge, rbox, rng, tube } from '../lib/geo';
import { canvasTex, leather, wood } from '../lib/tex';

type G = THREE.BufferGeometry;
const col = (c: string) => new THREE.Color(c);
/** vertex colours from a painter of position and normal */
function paint(g: G, f: (p: THREE.Vector3, n: THREE.Vector3, i: number) => THREE.Color): G {
  const P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 3), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const c = f(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i), i); a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** smooth value noise in space, 0..1 */
function noise(x: number, y: number, z: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), w = f(z - zi);
  let out = 0;
  for (let i = 0; i < 8; i++) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; out += hash(xi + a + 57 * (yi + b) + 3251 * (zi + c), s) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
  return out;
}
const std = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08, ...o });
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ bucket
const BUCKET = { r0: 0.118, r1: 0.152, h: 0.3, water: 0.245 };
const wallR = (y: number) => BUCKET.r0 + (BUCKET.r1 - BUCKET.r0) * y / BUCKET.h;
/** the zinc: crystal patches, streaks down from the rim, rust rising from the bottom */
function zinc() {
  return canvasTex('small:zinc', 1024, 512, (g, rnd) => {
    g.fillStyle = '#9aa3b4'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * 1024, y = rnd() * 512, r = 8 + rnd() * 30;
      g.fillStyle = ['rgba(214,224,240,.22)', 'rgba(80,82,112,.2)', 'rgba(150,170,190,.2)'][i % 3];
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = k + rnd(); g.lineTo(x + Math.cos(a) * r * (0.5 + rnd()), y + Math.sin(a) * r * (0.5 + rnd())); } g.fill();
    }
    for (let i = 0; i < 120; i++) { const x = rnd() * 1024, l = 40 + rnd() * 260; g.fillStyle = `rgba(${rnd() < 0.6 ? '52,34,64' : '240,244,255'},${0.05 + rnd() * 0.12})`; g.fillRect(x, rnd() * 80, 2 + rnd() * 8, l); }
    for (let i = 0; i < 700; i++) { const x = rnd() * 1024, k = rnd() ** 2.5, y = 512 - k * 190; g.fillStyle = `rgba(${120 + rnd() * 70},${62 + rnd() * 30},30,${0.5 * (1 - k)})`; g.beginPath(); g.arc(x, y, 2 + rnd() * 11 * (1 - k), 0, 7); g.fill(); }
    for (let i = 0; i < 160; i++) { const x = rnd() * 1024, y = rnd() * 512; g.strokeStyle = `rgba(240,245,255,${0.2 + rnd() * 0.35})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 14); g.stroke(); }
    g.fillStyle = 'rgba(60,40,70,.5)'; g.fillRect(250, 0, 4, 512);                         // the folded seam
    g.fillStyle = 'rgba(235,240,255,.45)'; g.fillRect(255, 0, 3, 512);
  });
}
// height of the water: three sources of rings; the same sum in the shader (with its slope) and here for what floats
const SRC: [number, number, number, number][] = [[0.012, -0.018, 1, 0], [-0.075, 0.05, 0.5, 2.1], [0.066, 0.072, 0.4, 4.4]];   // x, z, share, phase
const KR = 190, WT = 13;
const amp = (ring: number) => 0.00025 + 0.0019 * ring * ring + 0.0007 * ring;
function waterH(x: number, z: number, t: number, ring: number) {
  let h = 0;
  for (const [sx, sz, k, ph] of SRC) { const r = Math.hypot(x - sx, z - sz); h += k * Math.sin(r * KR - t * WT + ph) * Math.exp(-r * 9) * Math.min(1, r * 40); }
  return h * amp(ring);
}
const WATER_VERT = `uniform float uT, uA; varying vec3 vW, vN; varying vec2 vL;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 p = position; float h = 0.0; vec2 d = vec2(0.0);
  ${SRC.map(([x, z, k, ph]) => `{ vec2 q = p.xz - vec2(${x}, ${z}); float r = max(length(q), 1e-4), e = exp(-r * 9.0), m = min(1.0, r * 40.0), a = r * ${KR}.0 - uT * ${WT}.0 + ${ph.toFixed(1)};
    h += ${k.toFixed(2)} * sin(a) * e * m; d += ${k.toFixed(2)} * e * m * (${KR}.0 * cos(a) - 9.0 * sin(a)) * q / r; }`).join('\n  ')}
  p.y += h * uA; vL = position.xz;
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(-d.x * uA, 1.0, -d.y * uA));
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const WATER_FRAG = `uniform vec3 uLow, uMid, uTop, uDeep, uCloud; uniform float uT; varying vec3 vW, vN; varying vec2 vL;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = reflect(-v, n);
  // the little sky in the bucket: warm copper low, violet high, two soft clouds; it slides with the normal, so the rings show
  float e = clamp(r.y + (r.x * 0.35 + r.z * 0.2) - 0.05, 0.0, 1.0);
  vec3 sky = mix(uLow, uMid, smoothstep(0.3, 0.62, e)); sky = mix(sky, uTop, smoothstep(0.6, 0.93, e));
  vec2 c = vL * 9.0 + r.xz * 2.4;
  float cl = smoothstep(0.55, 1.0, sin(c.x * 1.7 + sin(c.y * 2.3)) * 0.6 + sin(c.y * 3.1 - c.x) * 0.5);
  sky = mix(sky, uCloud, cl * 0.55);
  float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
  vec3 o = mix(uDeep, sky, clamp(0.55 + 1.6 * fr, 0.0, 1.0));
  // the inner wall standing over the water darkens it, more on the side under the lens
  float rim = length(vL) / 0.1425;
  o = mix(o, uDeep, smoothstep(0.72, 1.0, rim) * 0.75);
  o += vec3(1.0, 0.82, 0.55) * max(0.0, n.x * 0.5 - n.z) * 0.35;
  // the sun, broken into pieces by the waves
  vec2 s = vL - vec2(-0.045, -0.05) + n.xz * 0.11;
  o += vec3(7.0, 5.2, 3.0) * exp(-dot(s, s) * 9000.0) + vec3(0.5, 0.3, 0.15) * exp(-dot(s, s) * 700.0);
  gl_FragColor = vec4(o, 1.0);
#include <fog_fragment>
}`;
const bucket: ItemBuilder = () => {
  const root = new THREE.Group(), R = BUCKET;
  const map = zinc(), metal = new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.3 });
  const inner = new THREE.MeshStandardMaterial({ map, color: '#8f889c', roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide });
  const outer = lathe([[0.001, 0.006], [R.r0 - 0.006, 0.006], [R.r0, 0], [R.r0 + 0.001, 0.012], [R.r1, R.h]], 56);
  outer.attributes.uv.array.forEach((v, i, a: any) => (a[i] = i % 2 ? v / 0.33 : v / 0.96));
  root.add(inked(outer, metal, 0.0022, 0.8, 4));
  const wall = lathe([[R.r1 - 0.004, R.h], [R.r0 - 0.004, 0.015], [0.001, 0.015]], 56);
  wall.attributes.uv.array.forEach((v, i, a: any) => (a[i] = i % 2 ? v / 0.33 : v / 0.96));
  root.add(new THREE.Mesh(wall, inner));
  const bright = new THREE.MeshStandardMaterial({ map, color: '#e8ecf8', roughness: 0.35, metalness: 0.35 });
  for (const [y, t] of [[R.h, 0.0058], [0.205, 0.0035], [0.078, 0.0035], [0.008, 0.0045]] as const) {
    const g = new THREE.TorusGeometry(wallR(y) + (y === R.h ? -0.001 : 0.0008), t, 8, 64).rotateX(Math.PI / 2).translate(0, y, 0);
    root.add(y === R.h ? inked(g, bright, 0.0016, 0.7, 3) : new THREE.Mesh(g, bright));
  }
  const iron = std({ roughness: 0.55, metalness: 0.35 });
  const hw: [G, string][] = [];
  for (const s of [-1, 1]) {
    const x = s * (wallR(0.27) + 0.004);
    hw.push([at(rbox(0.008, 0.046, 0.032, 0.003), x, 0.272, 0), '#6d6a7c']);
    for (const dz of [-0.009, 0.009]) hw.push([at(new THREE.SphereGeometry(0.0038, 8, 6), x + s * 0.004, 0.26, dz), '#c8c4d0']);
    hw.push([at(new THREE.TorusGeometry(0.009, 0.003, 6, 14), x + s * 0.004, 0.292, 0, 0, Math.PI / 2), '#6d6a7c']);
  }
  // the bail lies back against the far side, so that the water stays open
  const bx = wallR(0.29) + 0.008, pts: V3[] = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16, up = Math.sin(a) * 0.175, tilt = 1.93; pts.push([-Math.cos(a) * bx, 0.292 + Math.cos(tilt) * up, -Math.sin(tilt) * up]); }
  hw.push([tube(pts, 0.0036, 8), '#625e6e']);
  const grip = pts[8];
  hw.push([at(cyl(0.011, 0.011, 0.085, 12).translate(0, -0.0425, 0), grip[0], grip[1], grip[2], 0, 0, Math.PI / 2), '#8a5a34']);
  root.add(inked(merge(hw), iron, 0.0012, 0.7, 3));
  // water
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uT: { value: 0 }, uA: { value: amp(0) }, uLow: { value: col('#F0A060') }, uMid: { value: col('#C4667E') }, uTop: { value: col('#4A3A8E') }, uDeep: { value: col('#1E1630') }, uCloud: { value: col('#FFD9A8') },
  }]);
  const disc = new THREE.RingGeometry(0.0004, wallR(R.water) - 0.0045, 96, 56).rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(disc, new THREE.ShaderMaterial({ uniforms: u, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, fog: true }));
  water.position.y = R.water; root.add(water);
  // petals
  const petal = new THREE.CircleGeometry(1, 14);
  const pp = petal.attributes.position;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), w = 0.62 + 0.3 * y - (y > 0.75 ? (1 - Math.abs(x) * 3) * 0.08 : 0); pp.setXYZ(i, x * w * 0.0115, 0.0022 * (x * x + y * y * 0.6), y * 0.0155 * (y > 0.8 && Math.abs(x) < 0.15 ? 0.82 : 1)); }
  petal.computeVertexNormals();
  paint(petal, p => col('#d8788f').lerp(col('#ffe9ec'), clamp((p.z + 0.016) / 0.02)));
  const pm = std({ roughness: 0.6, side: THREE.DoubleSide, emissive: '#402028' });
  const petals = ([[-0.052, 0.022, 0.4], [0.061, -0.035, 2.3], [0.018, 0.082, 4.0], [0.078, 0.038, 5.4]] as const).map(([x, z, a], i) => {
    const m = new THREE.Mesh(petal, pm); root.add(m); return { m, x, z, a, i };
  });
  const set = (s: State) => {
    const t = s.t ?? 0, ring = clamp(s.ring ?? 0);
    u.uT.value = t; u.uA.value = amp(ring);
    for (const p of petals) {
      const x = p.x + Math.sin(t * 0.31 + p.i * 2) * 0.004, z = p.z + Math.cos(t * 0.27 + p.i) * 0.004, e = 0.006;
      p.m.position.set(x, R.water + waterH(x, z, t, ring) + 0.0014, z);
      p.m.rotation.set(-Math.atan((waterH(x, z + e, t, ring) - waterH(x, z - e, t, ring)) / (2 * e)), p.a + Math.sin(t * 0.4 + p.i) * 0.18, Math.atan((waterH(x + e, z, t, ring) - waterH(x - e, z, t, ring)) / (2 * e)), 'XZY');
    }
  };
  set({ t: 0 });
  return { root, set };
};

// ------------------------------------------------------------------ saddle and stirrups
let parts: Record<string, G> | null = null;
const saddleParts = () => (parts ??= Object.fromEntries(readBin(saddleBin).map(p => [p.name, p.geo])));
/** edges where the surface turns sharply: there leather is worn pale and stitched */
function creases(g: G, deg: number) {
  const P = g.attributes.position, ix = g.index!.array, key = (i: number) => `${Math.round(P.getX(i) * 1e3)},${Math.round(P.getY(i) * 1e3)},${Math.round(P.getZ(i) * 1e3)}`;
  const edges = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3[] }>();
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map(k => V(0, 0, 0).fromBufferAttribute(P as THREE.BufferAttribute, ix[i + k]));
    const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
    for (let e = 0; e < 3; e++) {
      const p = key(ix[i + e]), q = key(ix[i + (e + 1) % 3]), k = p < q ? p + q : q + p;
      if (!edges.has(k)) edges.set(k, { a: v[e], b: v[(e + 1) % 3], n: [] });
      edges.get(k)!.n.push(n);
    }
  }
  const limit = Math.cos(deg * Math.PI / 180);
  return [...edges.values()].filter(e => e.n.length === 2 && e.n[0].dot(e.n[1]) < limit);
}
/** pale piping along the creases with a row of stitches beside it */
function seams(g: G): G {
  const out: [G, string][] = [];
  creases(g, 48).forEach((e, i) => {
    const d = e.b.clone().sub(e.a), len = d.length();
    if (len < 0.004) return;
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), m = e.a.clone().add(e.b).multiplyScalar(0.5);
    out.push([new THREE.CylinderGeometry(0.0022, 0.0022, len * 1.15, 4, 1, true).applyQuaternion(q).translate(m.x, m.y, m.z), hash(i, 3) < 0.6 ? '#b9804c' : '#8d5a34']);
    if (i % 2 === 0) {
      const inw = e.n[0].clone().add(e.n[1]).normalize(), side = inw.clone().cross(d).normalize(), s = m.clone().addScaledVector(side, 0.007).addScaledVector(inw, 0.001);
      out.push([new THREE.BoxGeometry(0.0022, Math.min(0.006, len * 0.6), 0.0022).applyQuaternion(q).translate(s.x, s.y, s.z), '#e0c490']);
    }
  });
  return merge(out);
}
const hide = () => leather('small:saddle', '#efe6dc', { vc: true, scale: 0.55, rough: 0.55 });
function boxUv(g: G) {
  const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); if (ax > ay && ax > az) uv.setXY(i, P.getZ(i), P.getY(i)); else if (ay > az) uv.setXY(i, P.getX(i), P.getZ(i)); else uv.setXY(i, P.getX(i), P.getY(i)); }
  return g;
}
/** three browns: dark seat, warm flaps, redder lower skirts; blotches of wear */
const brown = (g: G) => paint(boxUv(g.clone()), (p, n) => {
  const c = col(p.y > 0.78 && n.y > 0.35 ? '#764026' : p.y > 0.66 ? '#9a5a30' : '#b4713a');
  c.lerp(col('#c58c56'), clamp((noise(p.x * 17, p.y * 17, p.z * 17, 4) - 0.55) * 2.4) * (0.35 + 0.4 * clamp(n.y)));
  return c.lerp(col('#2c1420'), clamp((noise(p.x * 31, p.y * 31, p.z * 31, 8) - 0.6) * 2.2) * 0.7);
});
const steelPaint = (g: G) => paint(g.clone(), (p, n) => col('#8b8797').lerp(col('#e4e2ee'), clamp(n.y * 0.7 + (noise(p.x * 60, p.y * 60, p.z * 60, 2) - 0.6) * 1.5)).lerp(col('#80441f'), clamp((noise(p.x * 45, p.y * 45, p.z * 45, 6) - 0.62) * 4)));
const leatherPart = (g: G) => inked(brown(g), hide(), 0.0032, 0.8, 4);
const steelPart = (g: G) => inked(steelPaint(g), std({ roughness: 0.4, metalness: 0.35 }), 0.0022, 0.7, 3);
function body(): THREE.Group {
  const g = new THREE.Group(), P = saddleParts();
  g.add(leatherPart(P.leather_saddle), new THREE.Mesh(seams(P.leather_saddle), std({ roughness: 0.6 })), steelPart(P.metal_saddle));
  g.children[1].castShadow = false;
  return g;
}
const saddle: ItemBuilder = () => {
  const root = new THREE.Group(), P = saddleParts(), seat = new THREE.Object3D();
  root.add(body(), steelPart(P.metal_stirrup), leatherPart(P.strap_leg), leatherPart(P.strap_s), leatherPart(P.leather_girth));
  seat.position.set(0, 0.83, 0.025); root.add(seat);
  return { root, anchors: { seat } };
};
/** one stirrup cut out of the pair (side +1 or -1), centred, its lowest point at y 0 */
function oneStirrup(side: number): G {
  const g = saddleParts().metal_stirrup, P = g.attributes.position, ix = g.index!.array, keep: number[] = [];
  for (let i = 0; i < ix.length; i += 3) if (P.getX(ix[i]) * side > 0) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const c = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) c.setAttribute(k, g.attributes[k]);
  c.setIndex(keep);
  const out = c.toNonIndexed(), p = out.attributes.position, b = new THREE.Box3();
  for (let i = 0; i < p.count; i++) b.expandByPoint(V(0, 0, 0).fromBufferAttribute(p as THREE.BufferAttribute, i));
  const m = b.getCenter(V(0, 0, 0));
  return out.translate(-m.x, -b.min.y, -m.z);
}
/** a flat leather strap along a path on the ground, with a lying ink edge */
function strap(pts: V3[], w: number, th: number, c: string): THREE.Group {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n = 60, out: [G, string][] = [];
  for (let i = 0; i < n; i++) {
    const a = curve.getPoint(i / n), b = curve.getPoint((i + 1) / n), d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().normalize()), m = a.add(b).multiplyScalar(0.5);
    const piece = (pw: number, ph: number, x: number, y: number, col: string) => out.push([new THREE.BoxGeometry(pw, ph, len * 1.12).translate(x, y, 0).applyQuaternion(q).translate(m.x, m.y, m.z), col]);
    piece(w, th, 0, 0, hash(i, 9) < 0.15 ? '#a8713f' : c);
    for (const s of [-1, 1]) { piece(0.006, th * 1.1, s * (w / 2 + 0.002), -0.001, '#1d1018'); if (i % 2 === 0) piece(0.0025, 0.002, s * (w / 2 - 0.006), th / 2 + 0.0008, '#d9bd8a'); }
  }
  const g = new THREE.Group(), m = new THREE.Mesh(merge(out), std({ roughness: 0.55 }));
  m.castShadow = m.receiveShadow = true; g.add(m); return g;
}
const buckle = (x: number, y: number, z: number, ry: number) => inked(merge([[box(0.07, 0.008, 0.009, 0, 0, -0.028), '#b9b4c4'], [box(0.07, 0.008, 0.009, 0, 0, 0.028), '#b9b4c4'], [box(0.009, 0.008, 0.062, -0.031, 0, 0), '#a09bac'], [box(0.009, 0.008, 0.062, 0.031, 0, 0), '#a09bac'], [box(0.007, 0.007, 0.06, 0, 0.006, 0), '#e2dfea']]).applyMatrix4(new THREE.Matrix4().makeRotationY(ry)).translate(x, y, z), std({ metalness: 0.35, roughness: 0.4 }), 0.0016, 0.7, 2.5);
const saddleDown: ItemBuilder = () => {
  const root = new THREE.Group(), tipped = body(), turn = new THREE.Group();
  turn.add(tipped); tipped.position.y = -0.72;
  turn.rotation.order = 'YXZ'; turn.rotation.set(0.03, 1.3, 1.15);
  turn.updateMatrixWorld(true);
  turn.position.y = -new THREE.Box3().setFromObject(turn, true).min.y - 0.012;
  root.add(turn);
  const stirrup = (side: number, x: number, z: number, ry: number) => {
    const g = new THREE.Group(), s = steelPart(oneStirrup(side).translate(0, -0.108, 0));
    // lay it flat: the arch in the ground plane, the tread on edge
    s.rotation.x = -Math.PI / 2; s.position.y = 0.052; g.add(s); g.position.set(x, 0, z); g.rotation.y = ry; return g;
  };
  root.add(stirrup(1, 0.47, 0.21, -0.7), stirrup(-1, -0.43, -0.24, 2.3));
  root.add(strap([[0.06, 0.2, 0.08], [0.2, 0.07, 0.14], [0.32, 0.016, 0.1], [0.43, 0.025, 0.17]], 0.034, 0.008, '#6e3a20'));
  root.add(strap([[-0.1, 0.12, -0.08], [-0.24, 0.02, -0.07], [-0.33, 0.016, -0.17], [-0.41, 0.025, -0.22]], 0.034, 0.008, '#6e3a20'));
  // the girth trailing away
  root.add(strap([[0.02, 0.17, 0.02], [0.05, 0.08, 0.2], [0.1, 0.014, 0.33], [-0.04, 0.012, 0.47], [-0.27, 0.012, 0.45], [-0.4, 0.012, 0.56]], 0.085, 0.01, '#8d6a44'), buckle(-0.425, 0.016, 0.58, -0.75));
  return { root };
};
const stirrup: ItemBuilder = () => {
  const root = new THREE.Group(), s = steelPart(oneStirrup(1).translate(0, -0.108, 0));
  s.rotation.set(-Math.PI / 2 + 0.16, 0, 0); s.position.y = 0.064; root.add(s);
  root.add(strap([[0, 0.11, -0.09], [0.02, 0.014, -0.17], [-0.07, 0.01, -0.27], [-0.04, 0.012, -0.39]], 0.034, 0.008, '#6e3a20'), buckle(-0.04, 0.02, -0.41, 0.15));
  return { root };
};

// ------------------------------------------------------------------ cap: the painted ushanka of src/people/heads.ts, made soft and dropped
/** grey-lilac fur in flat tones with short soft strokes; one canvas covers TILE metres and wraps */
const TILE = 0.34;
function furMat(key: string, base: string, a: string, b: string) {
  const map = canvasTex('small:fur:' + key, 512, 512, (g, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    g.lineCap = 'round';
    for (let i = 0; i < 230; i++) {
      const x = r() * 512, y = r() * 512, l = 24 + r() * 20, an = (r() - 0.5) * 0.9;
      g.strokeStyle = i % 3 ? a : b; g.lineWidth = i % 3 ? 7 : 6;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.sin(an) * l * 0.3 + 6, y + dy + l * 0.5, x + dx + Math.sin(an) * l, y + dy + l * 0.8); g.stroke(); }
    }
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 1, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22 });
}
/** flat uv in metres over the tile */
function uvTile(g: G) { const P = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + P.getZ(i) * 0.6) / TILE, (P.getY(i) + P.getZ(i) * 0.4) / TILE); return g; }
/** a flap: its outline a row of soft bumps, like furPath of the painted heads; thick, curled by `bend` */
function flap(pts: [number, number][], bend: number, seed: number): G {
  const s = new THREE.Shape(), cx = pts.reduce((v, q) => v + q[0], 0) / pts.length, cy = pts.reduce((v, q) => v + q[1], 0) / pts.length;
  s.moveTo(...pts[0]);
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.018));
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, v = (j + 1) / n, mx = a[0] + (b[0] - a[0]) * u, my = a[1] + (b[1] - a[1]) * u, L = Math.hypot(mx - cx, my - cy) || 1, h = 0.0055 * (0.7 + 0.7 * hash(i * 17 + j, seed));
      s.quadraticCurveTo(mx + (mx - cx) / L * h * 2, my + (my - cy) / L * h * 2, a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v);
    }
  });
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -0.006);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - bend * (P.getX(i) - cx) ** 2);
  g.clearGroups(); g.computeVertexNormals();
  return uvTile(g);
}
const star = (r: number, depth: number) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
};
const cap: ItemBuilder = () => {
  const root = new THREE.Group(), tip = new THREE.Group();
  const under = furMat('crown', '#6C6772', '#4E4A56', '#97929A'), over = furMat('flap', '#97929A', '#6C6772', '#C2BEC6');
  const ink = (g: G, m: THREE.Material) => inked(g, m, 0.0045, 1.4, 6);
  // the crown, soft and pushed in on one side
  const crown = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), P = crown.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), dent = Math.exp(-((x + 0.45) ** 2 + (y - 0.85) ** 2 + z * z) * 5);
    P.setXYZ(i, x * 0.118 * (1 + 0.05 * Math.sin(y * 7 + z * 5)), y * 0.112 * (1 - 0.3 * dent), z * 0.098);
  }
  crown.computeVertexNormals();
  const dome = ink(uvTile(crown), under);
  tip.add(dome);
  tip.add(new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(Math.PI / 2).scale(0.114, 1, 0.095).translate(0, -0.021, 0), new THREE.MeshStandardMaterial({ color: '#3a2a34', roughness: 1, side: THREE.DoubleSide })));
  // front flap turned up with the star
  const front = new THREE.Group();
  front.add(ink(flap([[-0.084, 0], [-0.092, 0.05], [-0.062, 0.08], [0, 0.088], [0.062, 0.08], [0.092, 0.05], [0.084, 0], [0, -0.008]], 2.6, 2), over));
  const rim = new THREE.Mesh(star(0.033, 0.002), new THREE.MeshBasicMaterial({ color: '#160C0E' })), face = new THREE.Mesh(star(0.025, 0.003), new THREE.MeshStandardMaterial({ color: '#D63A30', roughness: 0.6, emissive: '#D63A30', emissiveIntensity: 0.25 }));
  rim.position.set(0, 0.04, 0.012); face.position.set(0, 0.04, 0.0125); front.add(rim, face);
  front.position.set(0, -0.012, 0.098); front.rotation.x = -0.2; tip.add(front);
  // ear flaps fallen open, the neck flap behind
  const ear: [number, number][] = [[-0.046, 0], [-0.042, -0.07], [-0.022, -0.1], [0.012, -0.102], [0.038, -0.078], [0.046, 0]];
  const strings: [G, string][] = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Group();
    e.add(ink(flap(ear, 4, 5 + side), over));
    e.position.set(side * 0.108, 0.004, 0.005);
    e.rotation.order = 'ZYX'; e.rotation.set(0, side * Math.PI / 2, side * (side > 0 ? 1.25 : 0.75));
    tip.add(e); e.updateMatrix();
    const end = V(0, -0.098, 0).applyMatrix4(e.matrix);
    strings.push([tube([[end.x, end.y, end.z], [end.x + side * 0.03, end.y - 0.012, end.z + 0.025], [end.x + side * 0.022, end.y - 0.02, end.z + 0.07], [end.x + side * 0.05, end.y - 0.028, end.z + 0.095]], 0.0032, 6), '#C9C4CC']);
  }
  tip.add(inked(merge(strings), std({ roughness: 0.9 }), 0.0022, 0.8, 3));
  const back = ink(flap([[-0.08, 0], [-0.07, -0.05], [0, -0.064], [0.07, -0.05], [0.08, 0]], 3, 9), over);
  back.position.set(0, 0.004, -0.09); back.rotation.x = 0.5; tip.add(back);
  // lying on its back, leaning to one side, so that the front with the star looks up
  tip.rotation.set(-0.85, 0.12, 0.2);
  tip.updateMatrixWorld(true);
  // the crown rests on the ground; whatever of the soft flaps would reach below it lies flat on the grass instead
  tip.position.y = -new THREE.Box3().setFromObject(dome, true).min.y - 0.012;
  tip.updateMatrixWorld(true);
  const done = new Set<G>(), v = V(0, 0, 0);
  tip.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || done.has(m.geometry)) return;
    done.add(m.geometry);
    const P = m.geometry.attributes.position as THREE.BufferAttribute, back = m.matrixWorld.clone().invert();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
      if (v.y < -0.004) { v.y = -0.004 + v.y * 0.04; v.applyMatrix4(back); P.setXYZ(i, v.x, v.y, v.z); }
    }
    m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
  });
  root.add(tip);
  return { root };
};

// ------------------------------------------------------------------ the scarf
/** a mesh of fixed topology whose vertices are rewritten every frame */
function live(rows: number, cols: number, mat: THREE.Material, flip = false) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(rows * cols * 3), color = new Float32Array(rows * cols * 3), ix: number[] = [];
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + cols; if (flip) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setIndex(ix);
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  const put = (j: number, i: number, p: THREE.Vector3, c: THREE.Color) => { const k = (j * cols + i) * 3; pos.set([p.x, p.y, p.z], k); color.set([c.r, c.g, c.b], k); };
  const done = () => { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); };
  return { mesh, put, done };
}
const scarfOn: ItemBuilder = () => {
  const root = new THREE.Group(), cloth = std({ roughness: 0.92, side: THREE.DoubleSide, emissive: '#9c8f82' });
  // the own light follows the paint, so that the ink edge stays dark and the white stays warm
  cloth.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); };
  cloth.customProgramCacheKey = () => 'small:scarf';
  const white = col('#F4EDE6'), shade = col('#B9B5CC'), red = col('#B5493C'), dirt = col('#8a7260'), ink = col('#241630');
  const N = 36, ACROSS = [-0.5, -0.45, -0.25, -0.2, -0.15, 0.13, 0.18, 0.23, 0.45, 0.5];
  const tails = [{ len: 0.8, z: 0.075, ph: 0, w: 0.16 }, { len: 0.66, z: -0.085, ph: 2.4, w: 0.155 }].map(s => ({ ...s, m: live(N, ACROSS.length, cloth), fr: live(2, 56, cloth) }));
  for (const t of tails) { t.fr.mesh.geometry.setIndex(Array.from({ length: 14 }, (_, k) => { const a = k * 4; return [a, a + 1, 56 + a, a + 1, 56 + a + 1, 56 + a]; }).flat()); root.add(t.m.mesh, t.fr.mesh); }
  // the knot: two fat turns of cloth and a wrap across them
  const knot: G[] = [at(new THREE.TorusGeometry(0.028, 0.02, 10, 20), 0, 0, 0, Math.PI / 2, 0.3, 0), at(new THREE.SphereGeometry(0.034, 16, 12), 0.008, 0.002, 0.004, 0, 0, 0, [1.25, 0.75, 1.1]), at(new THREE.TorusGeometry(0.033, 0.013, 8, 20), 0.014, 0, 0, 0, Math.PI / 2, 0.4)];
  const kg = merge(knot);
  paint(kg, (p, n) => white.clone().lerp(shade, clamp(0.45 - n.y * 0.6 + (noise(p.x * 90, p.y * 90, p.z * 90, 1) - 0.5))));
  root.add(inked(kg, cloth, 0.004, 0.9, 4));
  const set = (s: State) => {
    const time = s.t ?? 0, wind = clamp(s.wind ?? 0.4);
    for (const [n, t] of tails.entries()) {
      // over the flap and out to the side first, then hanging: nothing comes nearer the middle line than the flank
      const spine: THREE.Vector3[] = [], lead = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.13, 0.012, t.z * 0.6), V(0.27, -0.03, t.z), V(0.355, -0.11, t.z * 1.15)]);
      const L = lead.getLength(), ds = t.len / (N - 1), p = V(0.355, -0.11, t.z * 1.15);
      let from = 0;
      for (let j = 0; j < N; j++) {
        const d = j * ds;
        if (d <= L) { spine.push(lead.getPointAt(d / L)); from = j; continue; }
        const q = d - L, gain = clamp(q / 0.22);
        const a = 0.12 + wind * (1.25 - 0.12 * n) * clamp(0.45 + q * 2) + gain * (0.1 + 0.3 * wind) * Math.sin(time * (5 + 3 * wind) - d * 11 + t.ph) + gain * 0.1 * Math.sin(time * 2.3 - d * 5 + t.ph * 2);
        const step = j === from + 1 ? q : ds;
        p.x = Math.max(0.355, p.x + Math.sin(a) * step);
        p.y -= Math.cos(a) * step;
        p.z = t.z * 1.15 + gain * (0.02 + 0.06 * wind) * Math.sin(time * 4.1 - d * 8 + t.ph * 1.7);
        spine.push(p.clone());
      }
      const edge: THREE.Vector3[] = [];
      for (let j = 0; j < N; j++) {
        const d = j * ds, u = j / (N - 1), dir = spine[Math.min(N - 1, j + 1)].clone().sub(spine[Math.max(0, j - 1)]).normalize();
        const tw = 0.85 + 0.45 * Math.sin(d * 6 + t.ph + time * 1.7 * wind) * clamp(d * 3);
        const across = V(0, 0, 1).applyAxisAngle(dir, tw).projectOnPlane(dir).normalize(), nrm = across.clone().cross(dir).normalize();
        const wide = t.w * clamp(0.3 + d * 2.6);
        ACROSS.forEach((a, i) => {
          const fold = Math.sin(a * 11 + d * 7 + t.ph), v = spine[j].clone().addScaledVector(across, a * wide).addScaledVector(nrm, fold * 0.011 * clamp(d * 4) * (1.2 - u * 0.5));
          if (spine[j].y < -0.12) v.x = Math.max(v.x, 0.335);
          const edged = i === 0 || i === ACROSS.length - 1;
          const stripe = j >= N - 6 && j <= N - 4, folded = i === 3 || i === 6;          // two thin lilac folds
          const c = edged ? ink.clone() : stripe ? red.clone() : white.clone().lerp(shade, folded ? 0.9 : u < 0.1 ? 0.3 : 0);
          if (n === 0 && !edged && !stripe) c.lerp(dirt, clamp((noise(a * 5 + 3, d * 13, 0.5, 11) - 0.42) * 3) * clamp(1 - Math.abs(d - 0.56) / 0.11) * 0.85);
          t.m.put(j, i, v, c);
          if (j === N - 1) edge.push(v);
        });
      }
      // fringe: fourteen little tassels from the end
      const dir = spine[N - 1].clone().sub(spine[N - 2]).normalize(), a = edge[0], b = edge[edge.length - 1], across = b.clone().sub(a).normalize();
      for (let k = 0; k < 14; k++) {
        const base = a.clone().lerp(b, (k + 0.5) / 14), end = base.clone().addScaledVector(dir, 0.022 + 0.008 * hash(k, n)).addScaledVector(across, 0.008 * Math.sin(time * 9 * wind + k * 2.1));
        for (let e = 0; e < 2; e++) {
          const o = across.clone().multiplyScalar((e ? 1 : -1) * 0.0036);
          t.fr.put(0, k * 4 + e, base.clone().add(o), shade.clone().lerp(white, 0.7));
          t.fr.put(1, k * 4 + e, end.clone().addScaledVector(o, 0.35), white);
        }
        for (let e = 2; e < 4; e++) { t.fr.put(0, k * 4 + e, base, white); t.fr.put(1, k * 4 + e, base, white); }
      }
      t.m.done(); t.fr.done();
    }
  };
  set({ t: 0 });
  return { root, set };
};

// ------------------------------------------------------------------ rope
const rope: ItemBuilder = () => {
  const root = new THREE.Group(), N = 420, S = 7;
  const strands = [0, 1, 2].map(() => live(N, S, std({ roughness: 0.95 }), true));
  const core = live(N, S, inkMat(0.0022, 0.7, 3), true), out = new Float32Array(N * S * 3);
  core.mesh.geometry.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); core.mesh.castShadow = false;
  for (const s of strands) root.add(s.mesh);
  root.add(core.mesh);
  const tones = [col('#c9a468'), col('#a98350'), col('#b99560')];
  const set = (s: State) => {
    const E = V(s.x ?? 1.2, s.y ?? 0, s.z ?? 0), sag = s.sag ?? 0.12;
    const P = (u: number) => E.clone().multiplyScalar(u).add(V(0, -sag * 4 * u * (1 - u), 0));
    let len = 0;
    for (let i = 1; i <= 24; i++) len += P(i / 24).distanceTo(P((i - 1) / 24));
    const turns = len / 0.052;
    const side = V(-E.z, 0, E.x).lengthSq() > 1e-8 ? V(-E.z, 0, E.x).normalize() : V(1, 0, 0);
    for (let j = 0; j < N; j++) {
      const u = j / (N - 1), p = P(u), d = P(Math.min(1, u + 0.002)).sub(P(Math.max(0, u - 0.002))).normalize(), a = side, b = d.clone().cross(a).normalize();
      for (let i = 0; i < S; i++) {
        const an = i / (S - 1) * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(an)).addScaledVector(b, Math.sin(an));
        const v = p.clone().addScaledVector(n, 0.007);
        core.put(j, i, v, tones[0]); out.set([n.x, n.y, n.z], (j * S + i) * 3);
        strands.forEach((st, k) => {
          const tw = u * turns * Math.PI * 2 + k * Math.PI * 2 / 3, c = p.clone().addScaledVector(a, Math.cos(tw) * 0.0032).addScaledVector(b, Math.sin(tw) * 0.0032);
          st.put(j, i, c.addScaledVector(n, 0.0043), tones[k].clone().multiplyScalar(0.8 + 0.35 * hash(Math.floor(u * len * 90) + k * 999, 2)));
        });
      }
    }
    for (const st of strands) st.done();
    core.done(); core.mesh.geometry.attributes.aOut.needsUpdate = true;
    core.mesh.visible = true;
  };
  set({});
  return { root, set };
};

// ------------------------------------------------------------------ horseshoe
const horseshoe: ItemBuilder = () => {
  const root = new THREE.Group(), g = readBin(shoeBin)[0].geo;
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(V(0, 0, 0));
  g.translate(-c.x, -c.y, -c.z);
  // no photo skin (it carries a stamp): rust in three flat tones, and a polished rim where wear and cleaning bare the iron
  const u = { uClean: { value: 0 } }, m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vO = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vO; uniform float uClean;\n' +
      'float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n' +
      'float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = vn(vP * 75.0) * 0.7 + vn(vP * 210.0) * 0.3;
        vec3 rust = mix(vec3(0.17, 0.045, 0.018), vec3(0.38, 0.11, 0.03), smoothstep(0.38, 0.42, nz));
        rust = mix(rust, vec3(0.6, 0.25, 0.06), smoothstep(0.6, 0.63, nz));
        vec3 iron = mix(vec3(0.3, 0.2, 0.17), vec3(0.45, 0.33, 0.26), smoothstep(0.48, 0.52, nz));
        diffuseColor.rgb = mix(rust, iron, uClean * (1.0 - smoothstep(0.3, 0.75, nz)));
        float edge = smoothstep(0.12, 0.45, 1.0 - abs(normalize(vO).z));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.42), edge * uClean);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.08 + vec3(0.9, 0.55, 0.25) * edge * uClean * 0.45;');
  };
  m.customProgramCacheKey = () => 'small:shoe';
  root.add(inked(g, m, 0.0016, 0.9, 4));
  // nail holes and two bent nails: points of the iron near the front face, spread along the arc
  const P = g.attributes.position, front = (x: number, y: number) => {
    let best = -1, d = 1e9;
    for (let i = 0; i < P.count; i++) { const k = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2 - P.getZ(i) * 0.002; if (k < d) { d = k; best = i; } }
    return V(0, 0, 0).fromBufferAttribute(P as THREE.BufferAttribute, best);
  };
  const b = g.boundingBox!, hw = (b.max.x - b.min.x) / 2, hh = (b.max.y - b.min.y) / 2, marks: [G, string][] = [];
  [200, 235, 270, -25, 10, 45, 110, 75].forEach((deg, i) => {
    const a = deg * Math.PI / 180, q = front(Math.cos(a) * hw * 0.74, Math.sin(a) * hh * 0.74);
    marks.push([at(box(0.0055, 0.0042, 0.002), q.x, q.y, q.z + 0.0008, 0, 0, a), '#140a10']);
    if (i % 3 === 1) marks.push([at(cyl(0.002, 0.0014, 0.012, 7), q.x, q.y, q.z, Math.PI / 2 - 0.5, 0, a), '#8a5a40'], [at(new THREE.SphereGeometry(0.0033, 8, 6), q.x, q.y, q.z + 0.001), '#a57050']);
  });
  root.add(new THREE.Mesh(merge(marks), std({ roughness: 0.6, metalness: 0.3 })));
  const clumps = new THREE.Group(), r = rng(5), dirt: [G, string][] = [];
  for (let i = 0; i < 90; i++) {
    const a = (r() < 0.7 ? 3.6 + r() * 2.3 : r() * 6.28), q = front(Math.cos(a) * hw * (0.6 + r() * 0.45), Math.sin(a) * hh * (0.6 + r() * 0.45)), s = 0.0016 + r() * r() * 0.0065;
    const lump = new THREE.IcosahedronGeometry(s, 0).rotateX(r() * 3).rotateY(r() * 3).scale(1.2, 0.85, 0.7).translate(q.x, q.y, q.z);
    dirt.push([lump, ['#6a4630', '#4a2e22', '#8a6440'][i % 3]]);
  }
  // a few dry roots caught in it
  for (let i = 0; i < 6; i++) { const q = front((r() - 0.5) * hw * 2, -hh * (0.3 + r() * 0.6)); dirt.push([tube([[q.x, q.y, q.z + 0.001], [q.x + (r() - 0.5) * 0.03, q.y - r() * 0.012, q.z + 0.006], [q.x + (r() - 0.5) * 0.06, q.y - r() * 0.02, q.z]], 0.0006, 4), '#c0a060']); }
  clumps.add(new THREE.Mesh(merge(dirt), std({ roughness: 1, flatShading: true })));
  root.add(clumps);
  const set = (s: State) => {
    const k = clamp(s.clean ?? 0);
    u.uClean.value = k; clumps.visible = k < 0.95;
    clumps.scale.setScalar(1 - 0.12 * k); clumps.position.y = -0.008 * k;
    clumps.children.forEach(o => ((o as THREE.Mesh).geometry.setDrawRange(0, Math.floor((1 - k) * (o as THREE.Mesh).geometry.index!.count / 3) * 3)));
  };
  set({ t: 0 });
  return { root, set };
};

// ------------------------------------------------------------------ crate
/** stencilled numbers on the wood, nothing else */
const stencil = (text: string, w: number, h: number) => {
  const t = canvasTex('small:stencil:' + text, 512, 128, (g, r) => {
    g.font = '700 82px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1c1018'; g.fillText(text, 256, 66);
    g.globalCompositeOperation = 'destination-out';
    for (let x = 36; x < 512; x += 49) g.fillRect(x, 0, 3, 128);                           // bridges of the stencil
    for (let i = 0; i < 500; i++) { g.globalAlpha = r(); g.fillRect(r() * 512, r() * 128, 2 + r() * 7, 2 + r() * 4); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
};
const crate: ItemBuilder = () => {
  const root = new THREE.Group(), W = 1.35, H = 0.36, D = 0.42, T = 0.022, r = rng(9);
  const pine = wood('small:pine', '#b8874e', { scale: 0.7 }), dark = wood('small:pine-dark', '#8a5c36', { scale: 0.7 });
  const add = (g: G, m: THREE.Material = pine, w = 0.0028) => root.add(inked(g, m, w, 0.8, 4));
  add(box(W, T, D, 0, T / 2 + 0.008, 0), dark);
  const ph = (H - 0.008) / 3;
  for (let k = 0; k < 3; k++) {
    const y = 0.008 + ph * (k + 0.5);
    for (const s of [-1, 1]) {
      add(rbox(W, ph - 0.005, T, 0.004, 1).translate(0, y, s * (D / 2 - T / 2)), (k + (s > 0 ? 0 : 1)) % 3 === 1 ? dark : pine);
      add(rbox(T, ph - 0.005, D - T * 2, 0.004, 1).translate(s * (W / 2 - T / 2), y, 0), k % 2 ? dark : pine);
    }
  }
  const iron: [G, string][] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(box(0.055, H, 0.016, sx * (W / 2 - 0.06), H / 2, sz * (D / 2 + 0.007)), dark);
    iron.push([box(0.03, H + 0.004, 0.004, sx * (W / 2 - 0.012), H / 2, sz * (D / 2 + 0.002)), '#5e5666'], [box(0.004, H + 0.004, 0.03, sx * (W / 2 + 0.002), H / 2, sz * (D / 2 - 0.012)), '#5e5666']);
    for (const y of [0.04, 0.16, 0.3]) iron.push([at(new THREE.SphereGeometry(0.006, 8, 5), sx * (W / 2 - 0.06), y, sz * (D / 2 + 0.016)), '#b8b0bc'], [at(new THREE.SphereGeometry(0.005, 8, 5), sx * (W / 2 - 0.012), y + 0.02, sz * (D / 2 + 0.006)), '#9a8c90']);
  }
  root.add(inked(merge(iron), std({ roughness: 0.5, metalness: 0.35 }), 0.0014, 0.7, 2.5));
  // the racks: a board with five seats for the barrels
  for (const x of [-0.4, 0.42]) {
    const s = new THREE.Shape(), half = D / 2 - T, top = 0.275;
    s.moveTo(-half, 0.03); s.lineTo(half, 0.03); s.lineTo(half, top);
    for (let i = 4; i >= 0; i--) { const c = -half + (i + 0.5) * half * 2 / 5; s.lineTo(c + 0.026, top); s.absarc(c, top - 0.028, 0.026, 0.25, Math.PI - 0.25, true); s.lineTo(c - 0.026, top); }
    s.lineTo(-half, top); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false, curveSegments: 8 }).rotateY(Math.PI / 2).translate(x - 0.022, 0, 0);
    add(g, pine, 0.002);
  }
  // rope handles
  for (const s of [-1, 1]) {
    const x = s * (W / 2);
    add(tube([[x, 0.25, -0.09], [x + s * 0.035, 0.22, -0.07], [x + s * 0.05, 0.15, 0], [x + s * 0.035, 0.22, 0.07], [x, 0.25, 0.09]], 0.011, 8), std({ vertexColors: false, color: '#bd9a62', roughness: 0.95 }), 0.002);
    for (const z of [-0.09, 0.09]) add(rbox(0.03, 0.05, 0.05, 0.006, 1).translate(x + s * 0.008, 0.252, z), dark);
  }
  // straw
  const straw: [G, string][] = [], shades = ['#e8c468', '#c99a44', '#f3da8c', '#9c7434'];
  for (let i = 0; i < 1300; i++) {
    const spill = i > 1230, x = spill ? (r() - 0.5) * 1.5 : (r() - 0.5) * (W - 0.1), z = spill ? D / 2 + 0.03 + r() * 0.14 : (r() - 0.5) * (D - 0.09);
    const y = spill ? 0.004 + r() * 0.008 : T + 0.012 + r() * r() * 0.085, a = r() * Math.PI, l = 0.04 + r() * 0.09;
    const g = new THREE.BoxGeometry(l, 0.0022, 0.004).rotateZ((r() - 0.5) * (spill ? 0.08 : 0.7)).rotateY(a).translate(x, y, z);
    straw.push([g, shades[i % 4]]);
  }
  const sm = new THREE.Mesh(merge(straw), std({ roughness: 0.9 })); sm.castShadow = sm.receiveShadow = true; root.add(sm);
  // the lid stands against the back
  const lid = new THREE.Group();
  for (let k = 0; k < 3; k++) lid.add(inked(rbox(W, D / 3 - 0.006, T, 0.004, 1).translate(0, (k + 0.5) * D / 3, 0), k === 1 ? dark : pine, 0.0028, 0.8, 4));
  for (const x of [-0.45, 0.45]) lid.add(inked(box(0.06, D, 0.014, x, D / 2, 0.018), dark, 0.0022, 0.8, 4));
  lid.position.set(0.05, 0.004, -D / 2 - 0.17); lid.rotation.x = 0.33; root.add(lid);
  const n1 = stencil('298 · 42', 0.46, 0.115); n1.position.set(-0.18, 0.18, D / 2 + 0.0015); root.add(n1);
  const n2 = stencil('0517', 0.24, 0.06); n2.position.set(0.36, 0.085, D / 2 + 0.0015); root.add(n2);
  return { root };
};

// ------------------------------------------------------------------ kettle
const kettle: ItemBuilder = () => {
  const root = new THREE.Group(), tin = std({ roughness: 0.45, metalness: 0.3 });
  const enamel = (p: THREE.Vector3) => col('#5d7468').lerp(col('#8ea396'), clamp((noise(p.x * 30, p.y * 30, p.z * 30, 3) - 0.5) * 2))
    .lerp(col('#1c1418'), clamp((0.075 - p.y + (noise(p.x * 45, p.y * 45, p.z * 45, 4) - 0.5) * 0.07) * 22))
    .lerp(col('#a8623a'), clamp((noise(p.x * 55, p.y * 55, p.z * 55, 8) - 0.7) * 6));
  const b = lathe([[0.001, 0], [0.078, 0], [0.092, 0.014], [0.098, 0.07], [0.09, 0.13], [0.066, 0.165], [0.052, 0.172], [0.052, 0.18]], 48);
  root.add(inked(paint(b, enamel), tin, 0.0022, 0.8, 4));
  const lid = lathe([[0.056, 0.178], [0.052, 0.19], [0.03, 0.202], [0.001, 0.206]], 40);
  root.add(inked(paint(lid, p => enamel(p).lerp(col('#d8dcd4'), p.y < 0.188 ? 0.5 : 0)), tin, 0.0018, 0.8, 3));
  root.add(inked(paint(at(new THREE.SphereGeometry(0.014, 14, 10), 0, 0.215, 0), () => col('#2a2028')), tin, 0.0016, 0.7, 3));
  // spout toward +z
  const curve = new THREE.CatmullRomCurve3([V(0, 0.055, 0.085), V(0, 0.09, 0.128), V(0, 0.135, 0.145), V(0, 0.172, 0.172)]);
  const sp = new THREE.TubeGeometry(curve, 24, 1, 12), sq = sp.attributes.position;
  for (let j = 0; j <= 24; j++) { const c = curve.getPointAt(j / 24), rr = 0.022 - 0.012 * j / 24; for (let i = 0; i <= 12; i++) { const k = j * 13 + i, v = V(0, 0, 0).fromBufferAttribute(sq as THREE.BufferAttribute, k).sub(c).multiplyScalar(rr).add(c); sq.setXYZ(k, v.x, v.y, v.z); } }
  root.add(inked(paint(sp, enamel), tin, 0.002, 0.8, 3));
  const wire: [G, string][] = [];
  const pts: V3[] = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; pts.push([Math.cos(a) * 0.072, 0.162 + Math.sin(a) * 0.11, -Math.sin(a) * 0.028]); }
  wire.push([tube(pts, 0.0034, 8), '#56505e'], [at(cyl(0.01, 0.01, 0.06, 12).translate(0, -0.03, 0), 0, 0.272, -0.028, 0, 0, Math.PI / 2), '#8a5a34']);
  for (const s of [-1, 1]) wire.push([at(rbox(0.012, 0.028, 0.02, 0.004), s * 0.07, 0.155, 0), '#56505e']);
  root.add(inked(merge(wire), std({ roughness: 0.55, metalness: 0.3 }), 0.0014, 0.7, 2.5));
  return { root };
};

export const items: Record<string, ItemBuilder> = { bucket, saddle, saddleDown, stirrup, cap, scarfOn, rope, horseshoe, crate, kettle };
export type { ItemHandle };
