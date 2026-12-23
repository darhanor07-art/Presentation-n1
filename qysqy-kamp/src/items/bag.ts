// The hero's duffel, the prop of nearly every scene. 0.62 (x) x 0.32 x 0.34 (z), standing on y = 0, lens side +z.
// Parts: teal canvas body with soft folds, darker reinforced ends, lining, zip (tapes, teeth, slider, leather puller), lip piping,
// two mustard webbing straps with box-X joints, two hand grips with leather wraps, shoulder strap on metal rings, front pocket,
// round leather patch with a ram's-horn ornament, a heap of folded clothes, a hanging sleeve and towel end.
// State: open, fill, zip (opening closes behind the slider from left to right), sq (sat on), mess. Everything is rebuilt from the state alone.
import * as THREE from 'three';
import type { ItemBuilder, ItemHandle, State } from '../types';
import { mat, canvasTex } from '../lib/tex';
import { horn, line, stitch, hsh } from './cloth_lib';
import type { P } from './cloth_lib';

const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const spow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
const HL = 0.31, MOUTH = 0.235, CY = 0.14, DMAX = 1.0;
type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type S = { open: number; fill: number; zip: number; sq: number; mess: number };

const hyOf = (s: S) => 1 - 0.45 * s.sq;
const zipX = (s: S) => mix(-MOUTH, MOUTH, s.zip);
/** how far the mouth gapes at x, 0..1 */
function gape(x: number, s: S): number {
  const a = zipX(s), L = MOUTH - a;
  if (s.open <= 0 || x <= a || x >= MOUTH || L < 0.004) return 0;
  return s.open * Math.pow(Math.sin(Math.PI * (x - a) / L), 0.55) * Math.min(1, Math.sqrt(L / 0.36));
}
const endK = (x: number) => 1 - 0.17 * Math.pow(cl((Math.abs(x) - 0.235) / 0.075), 2);
/** a point of the canvas: sgn = +1 front, -1 back; phi = angle from the top zip line (0) to the bottom (PI) */
function surf(x: number, sgn: number, phi: number, s: S): V {
  const o = gape(x, s), ph = phi + DMAX * o * (1 - phi / Math.PI) ** 3, th = Math.PI / 2 - sgn * ph;
  const c = Math.cos(th), sn = Math.sin(th), e = sn > 0 ? 0.8 : 0.45;
  let z = 0.163 * spow(c, e), y = CY + (sn > 0 ? 0.172 : 0.14) * spow(sn, e);
  const r = 1 + 0.022 * Math.sin(x * 29 + sgn * 2 + phi * 3.1) * Math.sin(phi * 1.9 + x * 9) + 0.022 * Math.sin(x * 61 - phi * 6 * sgn) * Math.exp(-(((phi - 1.95) / 0.45) ** 2));
  const k = endK(x);
  z *= r * k; y = CY + (y - CY) * r * k;
  const plump = s.fill * (0.55 + 0.45 * s.zip), tw = Math.max(0, sn), mid = Math.max(0, Math.cos(x * Math.PI / 0.66));
  y -= (1 - plump) * 0.042 * mid * tw ** 1.5 * (1 - o * 0.5);
  y += plump * 0.02 * mid * tw * (s.open > 0.5 && o > 0 ? 0 : 1);
  z *= 1 + 0.07 * plump * mid * Math.sin(Math.PI * cl(y / 0.3));
  const lw = Math.exp(-((phi / 0.55) ** 2)) * o;
  z += sgn * 0.062 * lw; y -= 0.012 * lw;
  // somebody sits on it
  z *= 1 + s.sq * (0.24 * Math.sin(Math.PI * cl(y / 0.31, 0.06, 0.94)) + 0.02);
  y *= hyOf(s);
  y -= 0.04 * s.sq * Math.exp(-((x / 0.14) ** 2)) * tw;
  const X = x * (1 + 0.085 * s.sq * Math.sin(Math.PI * cl(y / (0.31 * hyOf(s)), 0.1, 0.9)));
  return v3(X, Math.max(y, 0.0065), z);
}
/** the same, lifted off the canvas by d */
function lifted(x: number, sgn: number, phi: number, s: S, d: number): V {
  const p = surf(x, sgn, phi, s);
  const n = v3(0, p.y - CY * hyOf(s), p.z).normalize();
  return p.addScaledVector(n, d);
}
const rowPhi = (u: number): [number, number] => (u < 0.5 ? [-1, u * 2 * Math.PI] : [1, (1 - u) * 2 * Math.PI]);   // back lip -> bottom -> front lip

// ------------------------------------------------------------------ geometry that is recomputed from the state
interface Dyn { mesh: THREE.Mesh; up: (s: S) => void }
function dynGrid(nu: number, nv: number, f: (u: number, v: number, s: S) => V, m: THREE.Material, uvf?: (u: number, v: number) => P, flip = false): Dyn {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.push(...(uvf ? uvf(i / nu, j / nv) : [i / nu, j / nv]));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true;
  return {
    mesh, up: s => {
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv, s), k = (j * (nu + 1) + i) * 3; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    },
  };
}
/** a round (or flattened) cord through control points */
function dynCord(pts: (s: S) => V[], n: number, seg: number, rx: number, m: THREE.Material, ry = rx, len: (s: S) => number = () => 1): Dyn {
  let curve: THREE.CatmullRomCurve3, key: S | null = null, frames: [V, V, V][] = [];
  const build = (s: S) => {
    if (key === s) return; key = s;
    curve = new THREE.CatmullRomCurve3(pts(s), false, 'centripetal'); frames = [];
    const L = Math.max(0.02, len(s));
    for (let i = 0; i <= n; i++) {
      const t = i / n * L, p = curve.getPoint(t), tg = curve.getTangent(t);
      let a = v3(0, 1, 0).cross(tg); if (a.lengthSq() < 0.02) a = v3(1, 0, 0).cross(tg); a.normalize();
      frames.push([p, a, tg.clone().cross(a).normalize()]);
    }
  };
  return dynGrid(n, seg, (u, v, s) => {
    build(s);
    const [p, a, b] = frames[Math.round(u * n)], w = v * Math.PI * 2;
    return p.clone().addScaledVector(a, Math.cos(w) * rx).addScaledVector(b, Math.sin(w) * ry);
  }, m, undefined, true);
}

// ------------------------------------------------------------------ painted materials
function canvasMat(key: string, base: string, dark: string, light: string, o: { rough?: number; rep?: number; side?: THREE.Side; emi?: number } = {}) {
  const weave = (bg: string, a: string, b: string) => (g: CanvasRenderingContext2D, rnd: () => number) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 8) {
      const over = ((x + y) / 8) % 2 === 0;
      g.fillStyle = over ? b : a; g.globalAlpha = 0.35 + rnd() * 0.25;
      over ? g.fillRect(x + 0.5, y + 2, 7.5, 4) : g.fillRect(x + 2, y + 0.5, 4, 7.5);
    }
    g.globalAlpha = 0.18; for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < 0.5 ? a : b; g.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 12, 2); }
  };
  const k = o.rep ?? 9;
  return mat(key, {
    map: canvasTex(key, 256, 256, weave(base, dark, light), { repeat: [k, k] }), bump: canvasTex('bag_weave_b', 256, 256, weave('#808080', '#404040', '#d0d0d0'), { srgb: false, repeat: [k, k] }),
    bumpScale: 1.4, rough: o.rough ?? 0.82, side: o.side, emissive: o.emi ? base : undefined, emi: o.emi,
  });
}

function bag(): ItemHandle {
  const root = new THREE.Group(), dyn: Dyn[] = [];
  const add = (d: Dyn) => { dyn.push(d); root.add(d.mesh); return d; };
  const teal = canvasMat('bag_teal', '#1F918E', '#0E5E63', '#58C4B8');
  const deep = canvasMat('bag_deep', '#146068', '#0A3A46', '#2F8B8C');
  const lining = canvasMat('bag_lining', '#125058', '#072A36', '#22707A', { side: THREE.BackSide, emi: 0.2 });
  const mustard = '#E8A33C';
  const strapTex = canvasTex('bag_strap', 128, 1024, (g, rnd) => {
    g.fillStyle = mustard; g.fillRect(0, 0, 128, 1024);
    for (let y = 0; y < 1024; y += 9) { g.fillStyle = 'rgba(150,88,18,0.38)'; g.fillRect(0, y, 128, 3.5); }
    for (let x = 8; x < 128; x += 16) { g.fillStyle = `rgba(255,220,140,${0.2 + rnd() * 0.2})`; g.fillRect(x, 0, 5, 1024); }
    for (const x of [16, 112]) stitch2(g, x, 0, x, 1024);
  });
  function stitch2(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) { g.save(); g.strokeStyle = '#FFF1CE'; g.lineWidth = 5; g.setLineDash([15, 10]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore(); }
  const web = mat('bag_web', { map: strapTex, rough: 0.7, side: THREE.DoubleSide });
  const boxX = canvasTex('bag_boxx', 128, 128, g => {
    g.fillStyle = '#DB9430'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#8c5512'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
    g.strokeStyle = '#FFF1CE'; g.lineWidth = 6; g.setLineDash([13, 8]); g.strokeRect(16, 16, 96, 96);
    g.beginPath(); g.moveTo(16, 16); g.lineTo(112, 112); g.moveTo(112, 16); g.lineTo(16, 112); g.stroke();
  });
  const joint = mat('bag_joint', { map: boxX, rough: 0.7, side: THREE.DoubleSide });
  const leather = mat('bag_leather', { color: '#8A4A28', rough: 0.55, side: THREE.DoubleSide });
  const tape = mat('bag_tape', { color: '#12474F', rough: 0.7, side: THREE.DoubleSide });
  const pipe = mat('bag_pipe', { color: mustard, rough: 0.6 });
  const metal = mat('bag_metal', { color: '#E8EAF2', rough: 0.3, metal: 0.65 });
  const brass = mat('bag_brass', { color: '#F0C25E', rough: 0.3, metal: 0.6 });

  // ---------------- body: middle, two reinforced ends, lining
  const NR = 36;
  const body = (x0: number, x1: number, nx: number, m: THREE.Material, shrink = 1) => add(dynGrid(nx, NR, (u, v, s) => {
    const [sg, ph] = rowPhi(v), p = surf(mix(x0, x1, u), sg, ph, s);
    if (shrink !== 1) { const c = CY * hyOf(s); p.y = Math.max(0.006, c + (p.y - c) * shrink); p.z *= shrink; }
    return p;
  }, m, (u, v) => [mix(x0, x1, u), v * 1.0]));
  body(-MOUTH, MOUTH, 32, teal);
  body(-HL, -MOUTH, 5, deep); body(MOUTH, HL, 5, deep);
  for (const sx of [-1, 1]) add(dynGrid(NR, 4, (u, v, s) => {
    const [sg, ph] = rowPhi(u), p = surf(sx * HL, sg, ph, s), r = 1 - v, c = v3(p.x, CY * hyOf(s), 0);
    const q = c.clone().lerp(p, r); q.x += sx * (0.016 * (1 - r * r) + 0.02 * s.sq * (1 - r));
    return q;
  }, deep, (u, v) => { const a = u * Math.PI * 2, r = (1 - v) * 0.17; return [Math.cos(a) * r, Math.sin(a) * r]; }, sx < 0));
  body(-0.292, 0.292, 22, lining, 0.95);
  for (const sx of [-1, 1]) add(dynGrid(NR, 1, (u, v, s) => {
    const [sg, ph] = rowPhi(u), p = surf(sx * 0.292, sg, ph, s), c = v3(p.x, CY * hyOf(s), 0);
    p.y = c.y + (p.y - c.y) * 0.95; p.z *= 0.95; return p.lerp(c, v);
  }, lining, undefined, sx < 0));
  // seams where the ends are sewn on, and piping round the end faces
  for (const x of [-MOUTH, MOUTH, -HL, HL]) add(dynCord(s => Array.from({ length: 29 }, (_, i) => { const [sg, ph] = rowPhi(i / 28); return lifted(x, sg, Math.max(ph, 0.02), s, 0.0015); }), 36, 4, Math.abs(x) === HL ? 0.0065 : 0.0048, Math.abs(x) === HL ? pipe : tape));

  // inside: the seams of the lining and a small zipped pocket on the back wall
  const within = (x: number, sg: number, ph: number, s: S) => { const p = surf(x, sg, ph, s), c = CY * hyOf(s); p.y = Math.max(0.01, c + (p.y - c) * 0.93); p.z *= 0.93; return p; };
  const inSeam = mat('bag_inseam', { color: '#2C8B90', rough: 0.8 });
  for (const x of [-0.19, 0.19]) add(dynCord(s => Array.from({ length: 21 }, (_, i) => { const [sg, ph] = rowPhi(i / 20); return within(x, sg, Math.max(ph, 0.1), s); }), 24, 3, 0.004, inSeam));
  const pk: [number, number][] = [[-0.11, 1.05], [0, 1.05], [0.11, 1.05], [0.11, 1.55], [0.11, 2.05], [0, 2.05], [-0.11, 2.05], [-0.11, 1.55], [-0.11, 1.05]];
  add(dynCord(s => pk.map(([x, ph]) => within(x, -1, ph, s)), 28, 3, 0.0035, inSeam));
  add(dynCord(s => [-0.085, 0, 0.085].map(x => within(x, -1, 1.22, s)), 12, 5, 0.0042, metal));

  // ---------------- zip: lip piping, tapes, teeth, slider and puller
  for (const sg of [-1, 1]) {
    add(dynCord(s => Array.from({ length: 25 }, (_, i) => surf(mix(-MOUTH, MOUTH, i / 24), sg, 0.012, s)), 36, 5, 0.0055, pipe));
    add(dynGrid(28, 1, (u, v, s) => lifted(mix(-MOUTH, MOUTH, u), sg, 0.035 + v * 0.17, s, 0.0016), tape, undefined, sg > 0));
  }
  const NT = 40;
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.0055, 0.0095), metal, NT * 2); teeth.castShadow = true; teeth.frustumCulled = false; root.add(teeth);
  const slider = new THREE.Group();
  { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.013, 0.024), brass); b.position.y = 0.005;
    const br = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0026, 6, 14), brass); br.position.set(0.004, 0.016, 0); br.rotation.y = 0.35;
    const tag = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(0, -0.008); sh.lineTo(0.042, -0.014); sh.quadraticCurveTo(0.062, 0, 0.042, 0.014); sh.lineTo(0, 0.008); sh.closePath();
    const tg = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false, curveSegments: 6 }), leather); tg.rotation.x = -Math.PI / 2;
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.009, 10), brass); dot.position.set(0.04, 0.004, 0);
    tag.add(tg, dot); tag.position.set(0.008, 0.018, 0.004); tag.rotation.set(0, -0.6, -0.55);
    slider.add(b, br, tag); slider.traverse(c => { c.castShadow = true; }); root.add(slider); }
  for (const x of [-0.247, 0.247]) add(dynGrid(3, 8, (u, v, s) => { const sg = v < 0.5 ? -1 : 1; return lifted(x + (u - 0.5) * 0.028, sg, Math.abs(v - 0.5) * 0.55, s, 0.006); }, leather));

  // ---------------- webbing straps with box-X joints, hand grips
  const SX = 0.142;
  for (const sx of [-SX, SX]) {
    add(dynGrid(2, 40, (u, v, s) => { const [sg, ph] = rowPhi(v); return lifted(sx + (u - 0.5) * 0.04, sg, ph, s, 0.0055); }, web, (u, v) => [u, v]));
    for (const sg of [-1, 1]) add(dynGrid(4, 5, (u, v, s) => lifted(sx + (u - 0.5) * 0.05, sg, 0.66 + v * 0.33, s, 0.0085), joint, (u, v) => [u, v], sg > 0));
  }
  for (const sg of [-1, 1]) {
    const pts = (s: S) => {
      const a = lifted(-SX, sg, 0.7, s, 0.01), b = lifted(SX, sg, 0.7, s, 0.01), o = s.open * (1 - s.zip * s.zip), q = s.sq;
      const rise = mix(mix(0.105, 0.012, o), -0.01, q), out = sg * mix(mix(-0.055 + (sg > 0 ? 0 : -0.004), 0.085, o), 0.09, q);
      const at = (u: number, h: number, w: number) => a.clone().lerp(b, u).add(v3(0, rise * h, out * w));
      return [a, at(0.04, 0.55, 0.4), at(0.2, 0.95, 0.9), at(0.5, 1.05, 1), at(0.8, 0.95, 0.9), at(0.96, 0.55, 0.4), b];
    };
    add(dynCord(pts, 28, 6, 0.009, web, 0.006));
    add(dynCord(s => { const c = new THREE.CatmullRomCurve3(pts(s), false, 'centripetal'); return Array.from({ length: 7 }, (_, i) => c.getPoint(0.34 + i / 6 * 0.32)); }, 10, 8, 0.0145, leather));
  }

  // ---------------- front pocket, its zip, the leather patch
  const P0 = 1.0, P1 = 2.14, PX = 0.108;
  const pocketLift = (u: number, v: number) => 0.0045 + 0.02 * Math.pow(Math.max(0, Math.sin(Math.PI * cl(u, 0.0, 1))), 0.35) * Math.pow(Math.max(0, Math.sin(Math.PI * cl(v))), 0.4);
  const pocketHalf = (v: number) => PX * (1 - 0.3 * Math.pow(Math.abs(v - 0.5) * 2, 6));
  add(dynGrid(16, 14, (u, v, s) => lifted((u - 0.5) * 2 * pocketHalf(v), 1, mix(P0, P1, v), s, pocketLift(u, v) - (u === 0 || u === 1 || v === 0 || v === 1 ? 0.004 : 0)), teal, (u, v) => [u * 0.22, v * 0.18]));
  const edge = (i: number, n: number): [number, number] => { const t = (i / n) * 4; return t < 1 ? [t, 0] : t < 2 ? [1, t - 1] : t < 3 ? [3 - t, 1] : [0, 4 - t]; };
  add(dynCord(s => Array.from({ length: 41 }, (_, i) => { const [u, v] = edge(i, 40); return lifted((u - 0.5) * 2 * pocketHalf(v), 1, mix(P0, P1, v), s, 0.0045); }), 56, 5, 0.0045, pipe));
  const zv = 0.13;
  add(dynCord(s => Array.from({ length: 9 }, (_, i) => lifted((i / 8 - 0.5) * 0.17, 1, mix(P0, P1, zv), s, pocketLift(0.1 + i / 10, zv) + 0.001)), 24, 6, 0.0045, tape));
  add(dynCord(s => Array.from({ length: 9 }, (_, i) => lifted((i / 8 - 0.5) * 0.17, 1, mix(P0, P1, zv), s, pocketLift(0.1 + i / 10, zv) + 0.0048)), 24, 5, 0.0018, metal));
  add(dynCord(s => [0, 1, 2].map(i => lifted(0.078 + i * 0.006, 1, mix(P0, P1, zv) + i * 0.15, s, pocketLift(0.85, zv + i * 0.15) + 0.008 - i * 0.001)), 10, 6, 0.0065, leather, 0.004));
  const patchTex = canvasTex('bag_patch', 256, 256, (g, rnd) => {
    g.fillStyle = '#B4662F'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(90,40,15,0.2)' : 'rgba(255,190,120,0.18)'; g.fillRect(rnd() * 256, rnd() * 256, 3, 3); }
    g.strokeStyle = '#7a3d18'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 121, 0, 7); g.stroke();
    g.strokeStyle = '#FFE7BC'; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.setLineDash([]);
    horn(g, 128, 126, 182, '#FFF0CE');
  });
  const patchM = mat('bag_patch', { map: patchTex, rough: 0.55, side: THREE.DoubleSide });
  const PR = 0.049, PC = 1.56;
  add(dynGrid(28, 3, (u, v, s) => {
    const a = u * Math.PI * 2, r = v * PR, x = r * Math.cos(a), ph = PC - r * Math.sin(a) / 0.235;
    return lifted(x, 1, ph, s, pocketLift(0.5 + x / (2 * PX), (ph - P0) / (P1 - P0)) + 0.0045 - (v === 1 ? 0.002 : 0));
  }, patchM, (u, v) => { const a = u * Math.PI * 2; return [0.5 + 0.5 * v * Math.cos(a), 0.5 + 0.5 * v * Math.sin(a)]; }));

  // ---------------- shoulder strap on rings
  const rings: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0045, 5, 14), metal); r.rotation.y = Math.PI / 2 + sx * 0.5; r.castShadow = true; root.add(r); rings.push(r);
    add(dynGrid(2, 4, (u, v, s) => { const h = hyOf(s); return v3(sx * (HL * (1 + 0.04 * s.sq) + 0.019 + 0.02 * s.sq + (v === 0 ? -0.004 : 0.003 * v)), (0.158 + v * 0.052) * h, (u - 0.5) * 0.034); }, leather, undefined, sx > 0));
  }
  const ringAt = (sx: number, s: S) => v3(sx * (HL * (1 + 0.04 * s.sq) + 0.028 + 0.02 * s.sq), 0.21 * hyOf(s), 0);
  const strapPts = (s: S) => {
    const L = ringAt(-1, s), R = ringAt(1, s), sz = 1 + 0.2 * s.sq;
    return [L, v3(L.x - 0.022, L.y * 0.5, 0.075), v3(-0.34, 0.008, 0.165 * sz), v3(-0.22, 0.006, 0.232 * sz), v3(0, 0.006, 0.212 * sz), v3(0.2, 0.006, 0.245 * sz), v3(0.345, 0.008, 0.16 * sz), v3(R.x + 0.022, R.y * 0.5, 0.075), R];
  };
  { let k: S | null = null, c: THREE.CatmullRomCurve3;
    const ribbon = (t0: number, t1: number, n: number, half: number, lift: number, m: THREE.Material, uvLen: number) => add(dynGrid(2, n, (u, v, s) => {
      if (k !== s) { k = s; c = new THREE.CatmullRomCurve3(strapPts(s), false, 'centripetal'); }
      const t = mix(t0, t1, v), p = c.getPoint(t), tg = c.getTangent(t), a = v3(0, 1, 0).cross(tg).normalize();
      p.addScaledVector(a, (u - 0.5) * 2 * half); p.y = Math.max(0.0035, p.y) + lift; return p;
    }, m, (u, v) => [u, v * uvLen]));
    ribbon(0, 1, 64, 0.019, 0, web, 1.4);
    ribbon(0.41, 0.59, 16, 0.027, 0.005, leather, 1);
  }

  // ---------------- the clothes inside
  const bundles: [number, number, number, number, number, number, number, string, string][] = [   // x, z, y at full, w, h, d, turn, colour, trim
    [-0.125, -0.04, 0.07, 0.21, 0.07, 0.15, 0.08, '#3A4A8A', '#8FA6F0'], [0.11, 0.035, 0.072, 0.22, 0.072, 0.15, -0.1, '#9A6636', '#E0B075'], [0.0, -0.03, 0.12, 0.24, 0.06, 0.16, 0.14, '#AEB4C0', '#5d6478'],
    [-0.14, 0.035, 0.158, 0.19, 0.058, 0.14, -0.14, '#45AEE6', '#FFC229'], [0.12, -0.028, 0.165, 0.2, 0.06, 0.15, 0.1, '#FFC49C', '#16807E'], [-0.01, 0.038, 0.2, 0.21, 0.052, 0.13, -0.05, '#E8603F', '#FFF4E0'],
    [-0.11, -0.036, 0.232, 0.2, 0.05, 0.14, 0.2, '#ECF0F2', '#8e9cc4'], [0.095, 0.022, 0.24, 0.21, 0.052, 0.14, -0.2, '#2B4C86', '#6FB8EA'], [-0.14, 0.015, 0.28, 0.17, 0.048, 0.14, 0.28, '#EBA22C', '#9a5a08'],
    [0.14, -0.012, 0.285, 0.15, 0.048, 0.14, 0.34, '#A2958B', '#FF8A4C'], [-0.005, -0.015, 0.292, 0.19, 0.05, 0.145, -0.08, '#F4ECD9', '#1E8C8A'], [-0.055, 0.006, 0.33, 0.17, 0.042, 0.125, 0.16, '#45AEE6', '#1F2A5E'],
    [0.085, 0.0, 0.325, 0.14, 0.04, 0.12, -0.3, '#C9434F', '#FFD7B6'],
  ];
  const knitTex = canvasTex('bag_heap_knit', 128, 128, (g, rnd) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 6) { g.fillStyle = '#b4b4b4'; g.fillRect(x, 0, 3, 128); }
    for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < 0.5 ? '#585858' : '#c8c8c8'; g.fillRect(rnd() * 128, rnd() * 128, 3, 2); }
  }, { srgb: false, repeat: [3, 2] });
  const heapWeave = mat('bag_heap', { vc: true, rough: 0.92, emissive: '#2a1430', emi: 0.22, bump: knitTex, bumpScale: 1.3 });
  const heap = bundles.map(([, , , w, h, d, , col, trim], i) => {
    const g = new THREE.BoxGeometry(w, h, d, 8, 6, 5), p = g.attributes.position as THREE.BufferAttribute, cols: number[] = [], r = Math.min(h * 0.46, 0.028);
    const c1 = new THREE.Color(col), c2 = new THREE.Color(trim), base: number[] = [];
    for (let k = 0; k < p.count; k++) {
      const q = v3().fromBufferAttribute(p, k), row = Math.round((q.y / h + 0.5) * 6), fx = q.x / w + 0.5, fz = q.z / d + 0.5;
      const core = v3(cl(q.x, -w / 2 + r, w / 2 - r), cl(q.y, -h / 2 + r, h / 2 - r), cl(q.z, -d / 2 + r, d / 2 - r)), n = q.clone().sub(core);
      if (n.lengthSq() > 1e-9) q.copy(core).addScaledVector(n.normalize(), r);
      const fold = row === 2 || row === 4;                                              // the layers of the folding
      if (fold) { q.x *= 0.95; q.z *= 0.93; }
      if (q.y > 0) q.y += 0.007 * Math.sin(q.x * 41 + q.z * 29 + i * 3) + 0.004 * Math.sin(q.x * 90 - q.z * 70 + i) - (Math.abs(fx - 0.62 - 0.12 * (fz - 0.5)) < 0.04 ? 0.006 : 0);
      else q.y += 0.006 * Math.sin(q.x * 37 + i);
      base.push(q.x, q.y, q.z);
      const isTrim = (fz < 0.12 && i % 2 === 0) || (Math.abs(fx - 0.2) < 0.03 && i % 3 === 1);      // a waistband or a placket
      const c = isTrim ? c2 : c1, sh = fold ? 0.5 : (row === 3 ? 0.85 : 0.95 + 0.1 * hsh(k, i));
      cols.push(c.r * sh, c.g * sh, c.b * sh);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const me = new THREE.Mesh(g, heapWeave); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; root.add(me);
    return { me, base };
  });
  const updateHeap = (s: S) => {
    heap.forEach(({ me, base }, i) => {
      const [bx, bz, by, , , , turn] = bundles[i];
      const k = cl(s.fill * 1.6 - (i / bundles.length) * 0.6);
      me.visible = k > 0.02;
      if (!me.visible) return;
      const p = me.geometry.attributes.position as THREE.BufferAttribute, ca = Math.cos(turn), sa = Math.sin(turn), y0 = mix(0.05, by, cl(s.fill * 1.15));
      for (let j = 0; j < p.count; j++) {
        const lx = base[j * 3], ly = base[j * 3 + 1], lz = base[j * 3 + 2];
        const x = cl(bx + lx * ca + lz * sa, -0.27, 0.27), z = bz - lx * sa + lz * ca;
        let y = y0 + ly * (0.4 + 0.6 * k) + lx * 0.12 * Math.sin(i * 2.3);
        // stay inside the canvas, and under it wherever it is shut
        const m = gape(x, s), lid = surf(x, 1, 0.01, { ...s, sq: 0 }).y - 0.02 - (1 - m) * 0.012;
        if (m < 0.35) y = Math.min(y, mix(lid - Math.abs(z) * 0.25, y, m / 0.35));
        const zmax = mix(0.14, 0.075, cl((y - 0.19) / 0.11)) + (m > 0.3 ? 0.02 : 0);
        p.setXYZ(j, x * (1 + 0.05 * s.sq), Math.max(0.012, y) * hyOf(s), cl(z, -zmax, zmax) * (1 + 0.15 * s.sq));
      }
      p.needsUpdate = true; me.geometry.computeVertexNormals();
    });
  };

  // ---------------- a sleeve and a towel end hanging out over the front
  const check = canvasTex('bag_sleeve', 128, 128, g => {
    g.fillStyle = '#2B4C86'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(111,184,234,0.6)'; for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 13, 128); g.fillRect(0, i, 128, 13); }
    g.fillStyle = '#1EC8B4'; for (let i = 22; i < 128; i += 32) { g.fillRect(i, 0, 3, 128); g.fillRect(0, i, 128, 3); }
  }, { repeat: [3, 2] });
  const sleeveM = mat('bag_sleeve', { map: check, rough: 0.85 }), cuffM = mat('bag_cuff', { color: '#1F2A5E', rough: 0.85 });
  const towelTex = canvasTex('bag_towel', 128, 256, (g, rnd) => {
    g.fillStyle = '#FFF1DC'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(190,150,110,0.3)' : 'rgba(255,255,255,0.6)'; g.fillRect(rnd() * 128, rnd() * 256, 3, 3); }
    g.fillStyle = '#F2643D'; g.fillRect(0, 186, 128, 26); g.fillRect(0, 222, 128, 9);
    for (let x = 4; x < 128; x += 10) line(g, [[x, 244], [x + 1, 256]] as P[], '#c9a67a', 3);
    stitch(g, [[6, 0], [6, 240]] as P[], '#d9b98c', 2);
  });
  const towelM = mat('bag_towel', { map: towelTex, rough: 0.95, side: THREE.DoubleSide });
  const hang = (x: number, dx: number, s: S) => [v3(x, surf(x, 1, 0, s).y - 0.07, 0.02), surf(x, 1, 0, s).add(v3(0, 0.022, -0.012)), lifted(x + dx * 0.2, 1, 0.34, s, 0.032),
    lifted(x + dx * 0.55, 1, 0.8, s, 0.034), lifted(x + dx * 0.85, 1, 1.25, s, 0.033), lifted(x + dx, 1, 1.66, s, 0.036)];
  const messLen = (s: S) => mix(0.3, 1, cl(s.mess));
  const messy: Dyn[] = [
    add(dynCord(s => hang(-0.085, -0.06, s), 20, 10, 0.033, sleeveM, 0.014, messLen)),
    add(dynCord(s => { const c = new THREE.CatmullRomCurve3(hang(-0.085, -0.06, s), false, 'centripetal'), L = messLen(s); return [c.getPoint(L * 0.9), c.getPoint(L * 0.97), c.getPoint(Math.min(1, L * 1.03))]; }, 5, 12, 0.036, cuffM, 0.017)),
  ];
  { let k: S | null = null, c: THREE.CatmullRomCurve3;
    messy.push(add(dynGrid(8, 18, (u, v, s) => {
      if (k !== s) { k = s; c = new THREE.CatmullRomCurve3(hang(0.165, 0.02, s), false, 'centripetal'); }
      const p = c.getPoint(v * messLen(s) * 0.94); p.x += (u - 0.5) * 0.085 * (0.8 + 0.2 * v); p.z += 0.005 * Math.sin(u * 9) * v + 0.004; p.y += 0.004 * Math.sin(u * 7 + 1) * v;
      return p;
    }, towelM, (u, v) => [u, 1 - v])));
  }

  // ---------------- apply a state
  let last = '';
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = v3(1, 1, 1);
  const set = (st: State) => {
    const s: S = { open: cl(st.open ?? 0), fill: cl(st.fill ?? 0), zip: cl(st.zip ?? 0), sq: cl(st.sq ?? 0), mess: cl(st.mess ?? 0) };
    if (s.open < 0.001) s.zip = 1;                    // a shut bag is a zipped bag
    const key = [s.open, s.fill, s.zip, s.sq, s.mess].map(v => v.toFixed(4)).join();
    if (key === last) return; last = key;
    for (const d of dyn) if (s.mess > 0.005 || !messy.includes(d)) d.up(s);
    for (const d of messy) d.mesh.visible = s.mess > 0.005;
    updateHeap(s);
    for (let i = 0; i < NT; i++) for (const sg of [-1, 1]) {
      const x = mix(-MOUTH + 0.004, MOUTH - 0.004, i / (NT - 1)) + (sg > 0 ? 0.002 : -0.002);
      const p = lifted(x, sg, 0.024, s, 0.0035), q = lifted(x, sg, 0.09, s, 0.0035), d = q.sub(p).normalize();
      Q.setFromUnitVectors(v3(0, 0, sg), d);
      M.compose(p, Q, one); teeth.setMatrixAt(i * 2 + (sg > 0 ? 1 : 0), M);
    }
    teeth.instanceMatrix.needsUpdate = true;
    const xs = zipX(s);
    slider.position.copy(surf(xs, 1, 0, { ...s, open: 0 }));
    if (s.open > 0) slider.position.y = surf(xs - 0.001, 1, 0, s).y;
    slider.position.z = 0; slider.position.y += 0.004;
    slider.rotation.y = xs > 0.19 ? -2.6 : 0;                     // at the right end the puller hangs back
    rings.forEach((r, i) => r.position.copy(ringAt(i ? 1 : -1, s)));
  };
  set({});
  return { root, set };
}

export const items: Record<string, ItemBuilder> = { bag };
