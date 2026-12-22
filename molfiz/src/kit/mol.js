import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, track, canvasTex } from './core.js';

/* Молекулалық физика кiтi: молекулалар (InstancedMesh, уақыттың таза функциясы), шыны ыдыстар, манометр, термометр.
   Ешқандай Math.random(): барлығы тұқымды (seed), қозғалыс — фаза Φ(t) арқылы (жылдамдық ~ √T). */

const Y = new THREE.Vector3(0, 1, 0);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const fold = (u) => { const m = ((u % 2) + 2) % 2; return m <= 1 ? m : 2 - m; };

// ───────────────────────── CPK және түрлер ─────────────────────────
export const CPK = { H: '#f6f8fb', He: '#b88cff', O: '#ee2d2b', N: '#3563e8', C: '#3b3f48', Ar: '#27d3d8', Cu: '#d9894a', e: '#ffe14d', X: '#ff7a3d', Y: '#3da5ff', Ne: '#ff6fa8' };
const R_EL = { H: 0.62, He: 0.95, O: 0.9, N: 0.88, C: 0.88, Ar: 1.15, Cu: 1.0, e: 0.42, X: 0.85, Y: 0.85, Ne: 1.0 };
const at = (el, x = 0, y = 0, z = 0, r) => ({ el, p: [x, y, z], r: r ?? R_EL[el] });
export const SPECIES = {
  He: { atoms: [at('He')], bonds: [] },
  Ar: { atoms: [at('Ar')], bonds: [] },
  Ne: { atoms: [at('Ne')], bonds: [] },
  Cu: { atoms: [at('Cu')], bonds: [] },
  e: { atoms: [at('e')], bonds: [] },
  X: { atoms: [at('X')], bonds: [] },
  Y: { atoms: [at('Y')], bonds: [] },
  H2: { atoms: [at('H', -0.58), at('H', 0.58)], bonds: [[0, 1]] },
  O2: { atoms: [at('O', -0.78), at('O', 0.78)], bonds: [[0, 1]] },
  N2: { atoms: [at('N', -0.76), at('N', 0.76)], bonds: [[0, 1]] },
  H2O: { atoms: [at('O'), at('H', -0.98, -0.72), at('H', 0.98, -0.72)], bonds: [[0, 1], [0, 2]] },
  CO2: { atoms: [at('C'), at('O', -1.75), at('O', 1.75)], bonds: [[0, 1], [0, 2]] },
};

const mkSphereGeo = (seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
let _sph = null;
const atomMaterial = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 });
const bondMaterial = () => new THREE.MeshStandardMaterial({ color: '#cfd5de', roughness: 0.35, metalness: 0.55 });

function localMat(p, r) { return new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(), new THREE.Vector3(r, r, r)); }
function bondMat(pa, pb, rad) {
  const a = new THREE.Vector3(...pa), b = new THREE.Vector3(...pb), d = b.clone().sub(a), L = d.length();
  return new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(rad, L, rad));
}

/** speedCtl() — жылдамдық профилі: set(t, v, ramp) оқиғаларды жазады; phase(t) = ∫v dτ (детерминді, монотонды кэш) */
export function speedCtl(v0 = 1) {
  const ev = []; let cache = { t: 0, I: 0 };
  const v = (tau) => { let k = -1; for (let i = 0; i < ev.length; i++) if (ev[i].t <= tau) k = i; if (k < 0) return v0; const pv = k > 0 ? ev[k - 1].v : v0; return lerp(pv, ev[k].v, smooth((tau - ev[k].t) / ev[k].ramp)); };
  const ctl = {
    set(t, val, ramp = 1.2) { if (!ev.length || ev[ev.length - 1].t !== t) ev.push({ t, v: val, ramp }); cache = { t: 0, I: 0 }; },
    at: v,
    phase(t) {
      if (t < cache.t) cache = { t: 0, I: 0 };
      let { t: c, I } = cache; const h = 1 / 30;
      while (c + h <= t) { I += h * 0.5 * (v(c) + v(c + h)); c += h; }
      cache = { t: c, I }; return I + (t - c) * v(t);
    },
    reset() { ev.length = 0; cache = { t: 0, I: 0 }; },
  };
  return ctl;
}
/** phaseOf(v(t)) — кез келген жылдамдық функциясының интегралы Φ(t) (монотонды кэш, детерминді) */
export function phaseOf(vfn) {
  let cache = { t: 0, I: 0 };
  return (t) => {
    if (t < cache.t) cache = { t: 0, I: 0 };
    let { t: c, I } = cache; const h = 1 / 30;
    while (c + h <= t) { I += h * 0.5 * (vfn(c) + vfn(c + h)); c += h; }
    cache = { t: c, I }; return I + (t - c) * vfn(t);
  };
}
/** ∫ кесек-сызықты жылдамдық: pts [[t, v], …] */
export function profile(pts) {
  return (t) => {
    let I = 0;
    for (let i = 0; i < pts.length; i++) {
      const [t0, v0] = pts[i];
      if (i === pts.length - 1) { I += v0 * Math.max(0, t - t0); break; }
      const [t1, v1] = pts[i + 1];
      if (t <= t0) break;
      const dt = Math.min(t, t1) - t0, k = (v1 - v0) / (t1 - t0);
      I += v0 * dt + 0.5 * k * dt * dt;
      if (t <= t1) break;
    }
    return I;
  };
}

/**
 * gas({species:'He'|['N2','O2'], n, box:[x0,x1,y0,y1,z0,z1]|fn(t), phase:fn(t)|speedCtl, speed, s, seed, tumble, color, weights})
 * — молекулалар бұлты (InstancedMesh). Әр бөлшек: бастапқы нүкте (қалыпты координата) + жылдамдық, қабырғадан шағылысу (үшбұрыш толқын).
 */
export function gas(o) {
  const n = o.n ?? 60, s = o.s ?? 0.1, R = rng(o.seed ?? 3);
  const names = Array.isArray(o.species) ? o.species : [o.species || 'He'];
  const boxFn = typeof o.box === 'function' ? o.box : () => o.box;
  const phase = o.phase ? (o.phase.phase ? o.phase.phase.bind(o.phase) : o.phase) : (t) => t;
  const speed = o.speed ?? 1.4, tumble = o.tumble ?? 1.0;
  const b0 = boxFn(0), L0 = [b0[1] - b0[0], b0[3] - b0[2], b0[5] - b0[4]];
  const P = [];   // бөлшектер
  const atoms = [], bonds = [];   // [бөлшек, жергілікті матрица, түс]
  for (let i = 0; i < n; i++) {
    const nm = names[o.weights ? pickW(o.weights, R()) : i % names.length], sp = SPECIES[nm];
    const dir = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (dir.lengthSq() < 0.05) dir.set(1, 0.3, 0.2); dir.normalize().multiplyScalar(speed * (0.65 + 0.7 * R()));
    const ax = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize();
    P.push({ p0: [R(), R(), R()], v: [dir.x, dir.y, dir.z], ax: [ax.x, ax.y, ax.z], w: (sp.atoms.length > 1 ? (1.2 + 1.4 * R()) : 0) * tumble, a0: R() * 6.283, rad: s * 1.15 * (sp.atoms.length > 1 ? 2.0 : 1) });
    sp.atoms.forEach((a) => atoms.push([i, localMat(a.p.map((x) => x * s), a.r * s), new THREE.Color(o.color || CPK[a.el])]));
    sp.bonds.forEach(([a, b]) => bonds.push([i, bondMat(sp.atoms[a].p.map((x) => x * s), sp.atoms[b].p.map((x) => x * s), s * 0.2), null]));
  }
  const g = new THREE.Group(); g.userData.bp = 'hide';
  if (!_sph) _sph = mkSphereGeo(o.seg ?? 14);
  const am = new THREE.InstancedMesh(_sph, atomMaterial(), atoms.length); am.frustumCulled = false; track(am.material);
  atoms.forEach((a, k) => am.setColorAt(k, a[2])); am.instanceColor.needsUpdate = true;
  g.add(am);
  let bm = null;
  if (bonds.length) { bm = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), bondMaterial(), bonds.length); bm.frustumCulled = false; track(bm.material); g.add(bm); }
  const M = new Float32Array(9), pos = [0, 0, 0];
  const put = (mesh_, list, tt, bnd) => {
    const arr = mesh_.instanceMatrix.array; let lp = -1;
    for (let k = 0; k < list.length; k++) {
      const [pi, L] = list[k], q = P[pi];
      if (pi !== lp) { lp = pi; place(q, tt); }
      const e = L.elements, o16 = k * 16;
      for (let c = 0; c < 3; c++) {
        const x = e[c * 4], y = e[c * 4 + 1], z = e[c * 4 + 2];
        arr[o16 + c * 4] = M[0] * x + M[1] * y + M[2] * z; arr[o16 + c * 4 + 1] = M[3] * x + M[4] * y + M[5] * z; arr[o16 + c * 4 + 2] = M[6] * x + M[7] * y + M[8] * z; arr[o16 + c * 4 + 3] = 0;
      }
      const x = e[12], y = e[13], z = e[14];
      arr[o16 + 12] = pos[0] + M[0] * x + M[1] * y + M[2] * z; arr[o16 + 13] = pos[1] + M[3] * x + M[4] * y + M[5] * z; arr[o16 + 14] = pos[2] + M[6] * x + M[7] * y + M[8] * z; arr[o16 + 15] = 1;
    }
    mesh_.instanceMatrix.needsUpdate = true;
  };
  let PH = 0, BX = b0;
  const place = (q, t) => {
    for (let k = 0; k < 3; k++) {
      const L = BX[k * 2 + 1] - BX[k * 2], m = Math.min(q.rad, L * 0.45);
      const f = fold(q.p0[k] + q.v[k] * PH / L0[k]);
      pos[k] = BX[k * 2] + m + f * (L - 2 * m);
    }
    const th = q.a0 + q.w * PH, c = Math.cos(th), si = Math.sin(th), C = 1 - c, [x, y, z] = q.ax;
    M[0] = c + x * x * C; M[1] = x * y * C - z * si; M[2] = x * z * C + y * si;
    M[3] = y * x * C + z * si; M[4] = c + y * y * C; M[5] = y * z * C - x * si;
    M[6] = z * x * C - y * si; M[7] = z * y * C + x * si; M[8] = c + z * z * C;
  };
  const res = {
    group: g, atoms: am, count: n,
    update(t) { PH = phase(t); BX = boxFn(t); put(am, atoms, t); if (bm) put(bm, bonds, t); },
    setVisibleCount(k) { am.count = Math.min(atoms.length, k); },
    /** i-ші бөлшектің t уақыттағы орны (таза функция) */
    at(i, t) { const sp = PH, sb = BX; PH = phase(t); BX = boxFn(t); place(P[i]); const out = pos.slice(); PH = sp; BX = sb; return out; },
  };
  res.update(0);
  return res;
}
const pickW = (w, r) => { let a = 0; for (let i = 0; i < w.length; i++) { a += w[i]; if (r * w.reduce((x, y) => x + y, 0) <= a) return i; } return w.length - 1; };

/** molModel(name, {s, tumble}) — үлкен молекула моделі (жеке шарлар), таза функция: model.spin(t) */
export function molModel(name, o = {}) {
  const sp = SPECIES[name], s = o.s ?? 1, g = new THREE.Group(); g.userData.bp = o.bp ?? 'hide';
  const inner = new THREE.Group(); g.add(inner);
  const geo = new THREE.SphereGeometry(1, 28, 18);
  sp.atoms.forEach((a) => {
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: o.color || CPK[a.el], roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }));
    m.position.set(a.p[0] * s, a.p[1] * s, a.p[2] * s); m.scale.setScalar(a.r * s); m.castShadow = true; track(m.material); inner.add(m);
  });
  const bg = new THREE.CylinderGeometry(1, 1, 1, 14);
  sp.bonds.forEach(([a, b]) => {
    const m = new THREE.Mesh(bg, bondMaterial()); track(m.material);
    const A = new THREE.Vector3(...sp.atoms[a].p).multiplyScalar(s), B = new THREE.Vector3(...sp.atoms[b].p).multiplyScalar(s), d = B.clone().sub(A);
    m.position.copy(A.clone().add(B).multiplyScalar(0.5)); m.scale.set(0.2 * s, d.length(), 0.2 * s); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.castShadow = true; inner.add(m);
  });
  g.inner = inner;
  g.spin = (t, k = 0.6) => { inner.rotation.y = t * k; inner.rotation.x = 0.35 + 0.25 * Math.sin(t * 0.7 * k); };
  g.spin(0);
  return g;
}

/** чертеж үшін силуэт сызықтары: профиль [[r,y]…] → ±r екі жақ (алдынан көрініс) */
export function silProfile(pts) {
  const a = [];
  for (let i = 1; i < pts.length; i++) for (const sg of [-1, 1]) a.push(sg * pts[i - 1][0], pts[i - 1][1], 0, sg * pts[i][0], pts[i][1], 0);
  return a;
}
export function circleSegs(r, n = 48) { const a = []; for (let i = 0; i < n; i++) { const u = i / n * 6.2832, v = (i + 1) / n * 6.2832; a.push(Math.cos(u) * r, Math.sin(u) * r, 0, Math.cos(v) * r, Math.sin(v) * r, 0); } return a; }

// ───────────────────────── шыны ─────────────────────────
export function glassMat(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color || '#d4ebff', transparent: true, opacity: o.opacity ?? 0.15, roughness: 0.05, metalness: 0, envMapIntensity: o.env ?? 1.7,
    side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.04,
  });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float frs = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
      diffuseColor.a = clamp(diffuseColor.a + frs * ${(o.rim ?? 0.55).toFixed(2)}, 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'glass';
  return track(m);
}
const metalMat = (c = '#cfd6df', r = 0.32) => track(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.85, envMapIntensity: 1.2 }));
export const METAL = metalMat;

function planesGeo(w, h, d, open) {
  const G = [], mk = (pw, ph, px, py, pz, ry, rx) => { const g = new THREE.PlaneGeometry(pw, ph); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(px, py, pz); G.push(g); };
  mk(w, h, 0, h / 2, d / 2, 0); mk(w, h, 0, h / 2, -d / 2, Math.PI);
  mk(d, h, w / 2, h / 2, 0, Math.PI / 2); mk(d, h, -w / 2, h / 2, 0, -Math.PI / 2);
  mk(w, d, 0, 0, 0, 0, -Math.PI / 2);
  if (!open) mk(w, d, 0, h, 0, 0, Math.PI / 2);
  return mergeGeometries(G.map((x) => x.toNonIndexed()));
}
/** frameGeo — қырлардың тіректері (бір геометрияға біріктірілген) */
function frameGeo(w, h, d, t, open) {
  const G = [], bx = (sx, sy, sz, x, y, z) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z); G.push(g); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(t, h + t, t, sx * w / 2, h / 2, sz * d / 2);
  for (const sy of (open ? [0] : [0, h])) {
    for (const sz of [-1, 1]) bx(w + t, t, t, 0, sy, sz * d / 2);
    for (const sx of [-1, 1]) bx(t, t, d + t, sx * w / 2, sy, 0);
  }
  if (open) { for (const sz of [-1, 1]) bx(w + t, t * 0.7, t * 0.7, 0, h, sz * d / 2); for (const sx of [-1, 1]) bx(t * 0.7, t * 0.7, d + t, sx * w / 2, h, 0); }
  return mergeGeometries(G.map((x) => x.toNonIndexed()));
}
/** glassBox(w,h,d,{open,frame}) — төменгі орталық нүктесінен, шыны текше/параллелепипед */
export function glassBox(w, h, d, o = {}) {
  const g = new THREE.Group();
  const faces = new THREE.Mesh(planesGeo(w, h, d, o.open), glassMat(o)); faces.renderOrder = 5; faces.userData.bp = 'fill'; g.add(faces);
  const fr = new THREE.Mesh(frameGeo(w, h, d, o.t ?? Math.min(w, h, d) * 0.035, o.open), metalMat(o.frameColor)); fr.castShadow = true; fr.userData.bp = 'hide'; g.add(fr);
  g.faces = faces; return g;
}
/** glassCyl(r,h,{open,wall}) — шыны цилиндр */
export function glassCyl(r, h, o = {}) {
  const g = new THREE.Group();
  const side = new THREE.CylinderGeometry(r, r, h, 40, 1, true); side.translate(0, h / 2, 0);
  const sm = new THREE.Mesh(side, glassMat(o)); sm.renderOrder = 5; sm.userData.bp = 'fill'; sm.userData.bpExtra = silProfile([[r, 0], [r, h]]); g.add(sm);
  const bot = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), glassMat({ opacity: 0.28 })); bot.renderOrder = 5; bot.userData.bp = 'hide'; g.add(bot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.035, 8, 48).rotateX(Math.PI / 2).translate(0, h, 0), glassMat({ opacity: 0.45 })); rim.userData.bp = 'hide'; g.add(rim);
  return g;
}

// ───────────────────────── құралдар ─────────────────────────
/** gauge(R, {min,max,major,minor,value(t),unit,title,fmt,zone}) — манометр, +z жаққа қараған */
export function gauge(R, o = {}) {
  const g = new THREE.Group(), min = o.min ?? 0, max = o.max ?? 10, a0 = 225, a1 = -45;
  const ang = (v) => (lerp(a0, a1, (v - min) / (max - min))) * Math.PI / 180;
  const face = canvasTex((c, w, h) => {
    c.fillStyle = '#fbfbf6'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill();
    const cx = w / 2, cy = h / 2, rr = w / 2;
    if (o.zone) { c.lineWidth = rr * 0.07; c.strokeStyle = o.zone[2] || '#e2574c'; c.beginPath(); c.arc(cx, cy, rr * 0.88, -ang(o.zone[1]), -ang(o.zone[0])); c.stroke(); }
    c.strokeStyle = '#1b2230'; c.fillStyle = '#1b2230'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const major = o.major ?? 5, minor = o.minor ?? 5;
    for (let i = 0; i <= major * minor; i++) {
      const v = min + (max - min) * i / (major * minor), a = ang(v), big = i % minor === 0;
      c.lineWidth = big ? rr * 0.028 : rr * 0.014;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * rr * (big ? 0.72 : 0.78), cy - Math.sin(a) * rr * (big ? 0.72 : 0.78)); c.lineTo(cx + Math.cos(a) * rr * 0.84, cy - Math.sin(a) * rr * 0.84); c.stroke();
      if (big) { c.font = `800 ${Math.round(rr * 0.17)}px Inter`; const lab = (o.fmt || ((x) => String(Math.round(x * 100) / 100).replace('.', ',')))(v); c.fillText(lab, cx + Math.cos(a) * rr * 0.55, cy - Math.sin(a) * rr * 0.55); }
    }
    c.font = `800 ${Math.round(rr * 0.2)}px Inter`; if (o.title) c.fillText(o.title, cx, cy + rr * 0.34);
    c.font = `700 ${Math.round(rr * 0.15)}px Inter`; c.fillStyle = '#5b6575'; if (o.unit) c.fillText(o.unit, cx, cy + rr * 0.52);
  }, 512, 512);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.1, R * 1.1, R * 0.4, 40).rotateX(Math.PI / 2), metalMat('#aeb6c2', 0.4)); body.castShadow = true; g.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, R * 0.08, 12, 48).translate(0, 0, R * 0.2), metalMat('#e9eef5', 0.22)); ring.userData.bp = 'hide'; g.add(ring);
  const fm = new THREE.Mesh(new THREE.CircleGeometry(R, 48).translate(0, 0, R * 0.205), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 })); fm.userData.bp = 'hide'; g.add(fm);
  const nd = new THREE.Group(); nd.position.z = R * 0.23; g.add(nd);
  const ng = new THREE.Shape(); ng.moveTo(-R * 0.035, -R * 0.16); ng.lineTo(R * 0.035, -R * 0.16); ng.lineTo(R * 0.012, R * 0.82); ng.lineTo(-R * 0.012, R * 0.82); ng.closePath();
  const needle = new THREE.Mesh(new THREE.ShapeGeometry(ng), new THREE.MeshStandardMaterial({ color: '#d92d27', roughness: 0.4, emissive: '#6a0f0c', side: THREE.DoubleSide })); needle.userData.bp = 'hide'; nd.add(needle);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.08, R * 0.08, R * 0.08, 18).rotateX(Math.PI / 2), metalMat('#222')); hub.position.z = R * 0.24; hub.userData.bp = 'hide'; g.add(hub);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0, 24, 8, 0, 6.283, 0, 0.35).rotateX(Math.PI / 2).translate(0, 0, R * 0.0), glassMat({ opacity: 0.1, rim: 0.2 })); dome.userData.bp = 'hide'; dome.position.z = R * 0.2; g.add(dome);
  g.tick = (t) => { const v = typeof o.value === 'function' ? o.value(t) : (o.value ?? min); nd.rotation.z = ang(clamp(v, min, max)) - Math.PI / 2; };
  g.tick(0);
  return g;
}

/**
 * thermometer({h, lo, hi, step, value(t), scales:[{lo,hi,step,side:'L'|'R',unit,color}], marks:[{v,text,color}], w})
 * — тік термометр, +z жаққа қараған. y(v) — тақтайшадағы биіктік.
 */
export function thermometer(o = {}) {
  const h = o.h ?? 5, w = o.w ?? 1.1, lo = o.lo ?? 0, hi = o.hi ?? 100, b = h * 0.12;   // b — шардың бос аймағы
  const scales = o.scales || [{ lo, hi, step: o.step ?? 10, side: 'R', unit: o.unit || '°C', color: '#1b2230' }];
  const y = (v) => b + (h - 1.4 * b) * (v - lo) / (hi - lo);
  const g = new THREE.Group();
  const PH = 1024, PW = Math.round(clamp(PH * w / h, 200, 720)), lh = o.labelH ?? clamp(h * 0.045, 0.22, 0.4), fs = Math.round(lh * PH / h);
  const plate = canvasTex((c, cw, ch) => {
    c.fillStyle = '#fff8e8'; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = '#8a7a58'; c.lineWidth = 6; c.strokeRect(3, 3, cw - 6, ch - 6);
    const py = (v) => ch - (b + (h - 1.4 * b) * (v - lo) / (hi - lo)) / h * ch;
    (o.marks || []).forEach((m) => { c.fillStyle = m.color || '#2f8bd8'; c.globalAlpha = 0.22; c.fillRect(8, py(m.v) - 10, cw - 16, 20); c.globalAlpha = 1; });
    scales.forEach((sc) => {
      c.strokeStyle = sc.color || '#1b2230'; c.fillStyle = sc.color || '#1b2230'; c.textBaseline = 'middle';
      const right = sc.side !== 'L'; c.textAlign = right ? 'left' : 'right';
      const x0 = cw * (right ? 0.5 + 0.17 : 0.5 - 0.17), dir = right ? 1 : -1, tl = cw * 0.05;
      for (let v = sc.lo ?? lo; v <= (sc.hi ?? hi) + 1e-6; v += (sc.step ?? 10) / (sc.minor ?? 1)) {
        const vg = sc.map ? sc.map(v) : v;
        const yy = ch - (b + (h - 1.4 * b) * (vg - lo) / (hi - lo)) / h * ch;
        const ma = Math.abs((v - (sc.lo ?? lo)) / (sc.step ?? 10) - Math.round((v - (sc.lo ?? lo)) / (sc.step ?? 10))) < 1e-6;
        if (yy < fs * 1.4 || yy > ch - 6) continue;
        c.lineWidth = ma ? 5 : 2.5; c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + dir * tl * (ma ? 1.3 : 0.8), yy); c.stroke();
        if (ma) { c.font = `800 ${fs}px Inter`; c.fillText(String(Math.round(v * 100) / 100).replace('.', ',').replace('-', '−'), x0 + dir * (tl * 1.3 + cw * 0.02), yy); }
      }
      c.font = `800 ${Math.round(fs * 1.05)}px Inter`; c.textAlign = 'center'; c.fillText(sc.unit || '', cw * (right ? 0.5 + 0.25 : 0.5 - 0.25), fs * 0.85);
    });
  }, PW, PH);
  const pl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08).translate(0, h / 2, 0), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: plate, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: '#d9c9a0', roughness: 0.7 }))));
  pl.castShadow = true; g.add(pl);
  const tr = w * 0.085;
  { // сызба (blueprint): түтік, шар, сұйық деңгейі және шкала сызықтары
    const X = [], z = 0.06, ln = (x0, y0, x1, y1) => X.push(x0, y0, z, x1, y1, z), rT = tr * 1.6, rB = b * 0.62, cy = b * 0.65;
    const yT = h - b * 0.3, a0 = Math.asin(clamp(rT / rB, 0, 1)), yB = cy + rB * Math.cos(a0);
    ln(-rT, yB, -rT, yT); ln(rT, yB, rT, yT); ln(-rT, yT, rT, yT);
    for (let i = 0; i < 32; i++) { const p = (k) => Math.PI / 2 + a0 + (2 * Math.PI - 2 * a0) * k / 32; ln(Math.cos(p(i)) * rB, cy + Math.sin(p(i)) * rB, Math.cos(p(i + 1)) * rB, cy + Math.sin(p(i + 1)) * rB); }
    const ve = typeof o.value === 'function' ? o.value(1e3) : (o.value ?? lo), yv = y(clamp(ve, lo, hi));
    ln(-rT, yv, rT, yv); ln(-tr * 0.5, cy, -tr * 0.5, yv); ln(tr * 0.5, cy, tr * 0.5, yv);
    scales.forEach((sc) => { const dir = sc.side !== 'L' ? 1 : -1; for (let v = sc.lo ?? lo; v <= (sc.hi ?? hi) + 1e-6; v += sc.step ?? 10) { const yy = y(sc.map ? sc.map(v) : v); if (yy < h - 0.1) ln(dir * w * 0.2, yy, dir * w * 0.36, yy); } });
    pl.userData.bpExtra = X;
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(tr * 1.6, tr * 1.6, h - b * 1.3, 18, 1, true).translate(0, b + (h - b * 1.3) / 2, 0), glassMat({ opacity: 0.2 })); tube.position.z = 0.09; tube.userData.bp = 'hide'; g.add(tube);
  const bulbR = b * 0.62, bulb = new THREE.Mesh(new THREE.SphereGeometry(bulbR, 24, 16), new THREE.MeshStandardMaterial({ color: o.liquid || '#e02a2a', roughness: 0.25, emissive: '#5a0808', metalness: 0.2 })); bulb.position.set(0, b * 0.65, 0.09); bulb.userData.bp = 'hide'; g.add(bulb);
  const bg2 = new THREE.Mesh(new THREE.SphereGeometry(bulbR * 1.22, 24, 16), glassMat({ opacity: 0.22 })); bg2.position.copy(bulb.position); bg2.userData.bp = 'hide'; g.add(bg2);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr, 1, 14).translate(0, 0.5, 0), bulb.material); col.position.set(0, b * 0.9, 0.09); col.userData.bp = 'hide'; g.add(col);
  g.y = y; g.top = (v) => new THREE.Vector3(0, y(v), 0.1);
  g.tick = (t) => { const v = typeof o.value === 'function' ? o.value(t) : (o.value ?? lo); col.scale.y = Math.max(0.001, y(clamp(v, lo, hi)) - b * 0.9); };
  g.tick(0);
  return g;
}

/** thermoLabelPos — термометр тақтайшасындағы мәннің 3D орны */
export const atV = (g, v, x = 0) => g.localToWorld(new THREE.Vector3(x, g.y(v), 0.12));

/** pipe(a, b, r) — металл түтік */
export function pipe(a, b, r = 0.05, color = '#aab3bf') {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 12), metalMat(color, 0.35));
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.castShadow = true; m.userData.bp = 'hide';
  return m;
}
/** тізбектелген тоқтау: тұқымдалған кішкентай бөлшектер (электрондар т.б.) */
export const mergedGeo = (geos) => mergeGeometries(geos.map((x) => x.toNonIndexed()));
export { canvasTex, mesh };
