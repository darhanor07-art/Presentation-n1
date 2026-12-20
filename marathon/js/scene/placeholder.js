// Procedural stand-in for assets/palm.glb + palm.json.
// Produces the SAME contract (node names, attributes `_grow` `_rad` `_along` `_frond`, morph `Spear`,
// palm.json structure) so palm.js has a single code path. Used when the real asset is missing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './util.js';

const TRUNK_H = 9;
const trunkR = (y) => THREE.MathUtils.lerp(0.26, 0.19, y / TRUNK_H);
const rnd = (r, a, b) => a + (b - a) * r();

function geo(arrays) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arrays.pos, 3));
  if (arrays.col) g.setAttribute('color', new THREE.Float32BufferAttribute(arrays.col, 3));
  if (arrays.along) g.setAttribute('_along', new THREE.Float32BufferAttribute(arrays.along, 1));
  if (arrays.frond) g.setAttribute('_frond', new THREE.Float32BufferAttribute(arrays.frond, 1));
  g.computeVertexNormals();
  if (arrays.delta) {
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(arrays.delta, 3)];
    g.morphTargetsRelative = true;
  }
  return g;
}

/** One pinnate frond in local space: rachis starts at origin, leans toward +X, binormal +Z. */
function buildFrond(o) {
  const {
    L = 4, th0 = 0.5, kappa = 1, n = 56, leaf = 0.34, w = 0.011, cA, cB, rng, dry = 0,
    frondId = 0, spine = 0.22, spear = false, skip = 0, rach,
  } = o;
  const pos = [], col = [], along = [], frond = [], delta = [];
  const pts = [];
  let x = 0, y = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const th = th0 + kappa * Math.pow(t, 1.35);
    pts.push({ x, y, th, t });
    x += (Math.sin(th) * L) / n;
    y += (Math.cos(th) * L) / n;
  }
  const push = (p, c, a, d = [0, 0, 0]) => {
    pos.push(p[0], p[1], p[2]);
    col.push(c.r, c.g, c.b);
    along.push(a);
    frond.push(frondId);
    delta.push(d[0], d[1], d[2]);
  };
  // rachis ribbon
  const rc = rach || cA;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const wa = THREE.MathUtils.lerp(0.035, 0.007, a.t), wb = THREE.MathUtils.lerp(0.035, 0.007, b.t);
    push([a.x, a.y, -wa], rc, a.t); push([a.x, a.y, wa], rc, a.t); push([b.x, b.y, wb], rc, b.t);
    push([a.x, a.y, -wa], rc, a.t); push([b.x, b.y, wb], rc, b.t); push([b.x, b.y, -wb], rc, b.t);
  }
  // leaflets
  const tmp = new THREE.Color();
  for (let i = 2; i < n; i++) {
    const p = pts[i];
    const T = new THREE.Vector3(Math.sin(p.th), Math.cos(p.th), 0);
    const N = new THREE.Vector3(Math.cos(p.th), -Math.sin(p.th), 0);
    const isSpine = p.t < spine;
    const prof = Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * p.t)), 0.75);
    for (const s of [-1, 1]) {
      if (skip && rng() < skip) continue;
      const grp = (i + (s > 0 ? 1 : 0)) % 3;
      const ang = [0.55, 0.0, -0.5][grp] + (rng() - 0.5) * 0.25;
      const d = new THREE.Vector3(0, 0, s * Math.cos(ang)).addScaledVector(N, -Math.sin(ang)).addScaledVector(T, 0.42 + (rng() - 0.5) * 0.12).normalize();
      let len = leaf * prof * (0.85 + rng() * 0.3);
      let ww = w;
      if (isSpine) { len = 0.06 + 0.1 * (p.t / spine); ww = w * 0.55; }
      if (dry) len *= 0.55 + rng() * 0.5;
      const base = new THREE.Vector3(p.x, p.y, 0);
      const droop = (isSpine ? 0.05 : 0.2 + dry * 0.55) * len;
      const tip = base.clone().addScaledVector(d, len);
      tip.y -= droop;
      const folded = base.clone().addScaledVector(T, len * 0.95);
      const dl = folded.clone().sub(tip);
      tmp.copy(cA).lerp(cB, rng());
      const cBase = tmp.clone().multiplyScalar(0.65);
      const cTip = tmp.clone().multiplyScalar(1.1);
      const t0 = new THREE.Vector3(-T.x, -T.y, 0).multiplyScalar(ww);
      push([base.x + t0.x, base.y + t0.y, 0], cBase, p.t);
      push([base.x - t0.x, base.y - t0.y, 0], cBase, p.t);
      push([tip.x, tip.y, tip.z], cTip, Math.min(1, p.t + len / L), [dl.x, dl.y, dl.z]);
    }
  }
  return { pos, col, along, frond, delta: spear ? delta : null };
}

function frondGeometry(o) {
  const a = buildFrond(o);
  return geo(a);
}

const leafMat = () =>
  new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 });

// ---- roots -----------------------------------------------------------------------------------
class RootBuilder {
  constructor(seg = 6) {
    this.seg = seg;
    this.pos = []; this.nor = []; this.grow = []; this.rad = []; this.idx = [];
    this.count = 0;
  }
  /** pts: [{p:Vector3, r:number, g:number}] */
  addPath(pts) {
    const seg = this.seg;
    const base = this.count;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(pts.length - 1, i + 1)].p;
      const T = b.clone().sub(a).normalize();
      let U = Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const A = new THREE.Vector3().crossVectors(T, U).normalize();
      const B = new THREE.Vector3().crossVectors(T, A).normalize();
      for (let s = 0; s < seg; s++) {
        const ang = (s / seg) * Math.PI * 2;
        const nrm = A.clone().multiplyScalar(Math.cos(ang)).addScaledVector(B, Math.sin(ang));
        const p = pts[i].p.clone().addScaledVector(nrm, pts[i].r);
        this.pos.push(p.x, p.y, p.z);
        this.nor.push(nrm.x, nrm.y, nrm.z);
        this.grow.push(pts[i].g);
        this.rad.push(pts[i].r);
      }
      this.count += seg;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      for (let s = 0; s < seg; s++) {
        const a = base + i * seg + s, b = base + i * seg + ((s + 1) % seg);
        const c = a + seg, d = b + seg;
        this.idx.push(a, c, b, b, c, d);
      }
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('_grow', new THREE.Float32BufferAttribute(this.grow, 1));
    g.setAttribute('_rad', new THREE.Float32BufferAttribute(this.rad, 1));
    g.setIndex(this.idx);
    return g;
  }
}

const clampBox = (p) => {
  p.x = THREE.MathUtils.clamp(p.x, -8.4, 8.4);
  p.y = THREE.MathUtils.clamp(p.y, -7.5, 0.1);
  p.z = THREE.MathUtils.clamp(p.z, -3.4, 1.9);
  return p;
};

function walk({ start, dir, step, n, wander, r0, r1, g0, g1, rng, pull = null, gAt = null }) {
  const pts = [];
  const p = start.clone();
  const d = dir.clone().normalize();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ p: p.clone(), r: THREE.MathUtils.lerp(r0, r1, Math.pow(t, 0.8)), g: gAt ? gAt(t) : THREE.MathUtils.lerp(g0, g1, t) });
    d.x += (rng() - 0.5) * wander; d.y += (rng() - 0.5) * wander * 0.6; d.z += (rng() - 0.5) * wander;
    if (pull) d.addScaledVector(pull, 0.1);
    d.normalize();
    p.addScaledVector(d, step);
    clampBox(p);
  }
  return pts;
}

function rootSystems(rng) {
  const out = {};
  const paths = {};
  // taproot: 3 deep mains + rootlets
  {
    const rb = new RootBuilder(6);
    const mains = [];
    const tgt = [[0.05, 0.1], [-0.35, 0.55], [0.4, -0.5]];
    for (let k = 0; k < 3; k++) {
      const n = 28;
      const pts = walk({
        start: new THREE.Vector3(tgt[k][0] * 0.15, 0, tgt[k][1] * 0.15), dir: new THREE.Vector3(tgt[k][0] * 0.12, -1, tgt[k][1] * 0.12),
        step: 6.7 / n, n, wander: 0.18, r0: 0.07 - k * 0.01, r1: 0.009, g0: 0, g1: 0.7, rng,
        pull: new THREE.Vector3(-tgt[k][0] * 0.3, 0, -tgt[k][1] * 0.3),
      });
      mains.push(pts);
      rb.addPath(pts);
    }
    for (let k = 0; k < 46; k++) {
      const m = mains[k % 3];
      const i = 3 + Math.floor(rng() * (m.length - 5));
      const side = rng() * Math.PI * 2;
      const n = 6 + Math.floor(rng() * 5);
      const g0 = m[i].g;
      const pts = walk({
        start: m[i].p, dir: new THREE.Vector3(Math.cos(side), -0.35 - rng() * 0.3, Math.sin(side)), step: rnd(rng, 0.1, 0.16), n,
        wander: 0.35, r0: 0.014, r1: 0.003, g0, g1: Math.min(1, g0 + (1 - g0) * rnd(rng, 0.4, 1)), rng,
      });
      rb.addPath(pts);
    }
    out.Root_quran = rb.geometry();
    paths.quran = mains[0].map((q) => [q.p.x, q.p.y, q.p.z, q.g]);
  }
  const lateral = (name, count, d0, d1, rBase, subs) => {
    const rb = new RootBuilder(5);
    let best = null;
    for (let k = 0; k < count; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const depth = rnd(rng, d0, d1);
      const n = 34;
      const zz = (rng() - 0.5) * 2.2;
      const first = walk({ start: new THREE.Vector3(side * 0.05, -0.1, 0), dir: new THREE.Vector3(side * 0.2, -1, 0), step: depth / 4, n: 4, wander: 0.05, r0: rBase * 1.5, r1: rBase * 1.3, g0: 0, g1: 0, rng });
      const tail = first[first.length - 1].p;
      const main = walk({
        start: tail, dir: new THREE.Vector3(side, -0.04 * (rng() - 0.3), zz * 0.1), step: rnd(rng, 0.2, 0.25), n, wander: 0.28, r0: rBase * 1.3, r1: rBase * 0.25, g0: 0, g1: 1, rng,
        pull: new THREE.Vector3(0, 0.02, -tail.z * 0.05),
      });
      const full = first.concat(main).map((q, i, a) => ({ ...q, g: i < first.length ? 0 : (i - first.length + 1) / (a.length - first.length) }));
      rb.addPath(full);
      if (k === 0) best = full;
      for (let s = 0; s < subs; s++) {
        const i = 6 + Math.floor(rng() * (full.length - 12));
        const g0 = full[i].g;
        const bn = 7 + Math.floor(rng() * 7);
        const sub = walk({
          start: full[i].p, dir: new THREE.Vector3(side * 0.4, (rng() - 0.5) * 0.7 - 0.2, (rng() - 0.5) * 1.2), step: rnd(rng, 0.12, 0.2), n: bn,
          wander: 0.4, r0: rBase * 0.5, r1: rBase * 0.1, g0, g1: Math.min(1, g0 + 0.3 + rng() * 0.5), rng,
        });
        rb.addPath(sub);
      }
    }
    out[name] = rb.geometry();
    return best.map((q) => [q.p.x, q.p.y, q.p.z, q.g]);
  };
  paths.kitap = lateral('Root_kitap', 6, 0.3, 1.0, 0.035, 3);
  paths.kitap2 = lateral('Root_kitap2', 5, 1.0, 2.0, 0.03, 3);
  paths.rnk = lateral('Root_rnk', 5, 2.0, 3.2, 0.02, 4);
  // collar
  {
    const rb = new RootBuilder(5);
    for (let k = 0; k < 40; k++) {
      const a = rng() * Math.PI * 2;
      const start = new THREE.Vector3(Math.cos(a) * 0.2, rnd(rng, -0.4, 0.15), Math.sin(a) * 0.2);
      const pts = walk({ start, dir: new THREE.Vector3(Math.cos(a), -0.35, Math.sin(a)), step: 0.08, n: 8, wander: 0.2, r0: 0.05, r1: 0.012, g0: 0, g1: 0, rng });
      rb.addPath(pts);
    }
    out.RootCollar = rb.geometry();
  }
  return { geos: out, paths };
}

// ---- main builder ------------------------------------------------------------------------------
export function buildPlaceholder() {
  const rng = mulberry32(20261210);
  const root = new THREE.Group();
  root.name = 'PalmPlaceholder';
  const json = { version: 1, units: 'm', up: 'Y', armor: [], flowers: [], bunches: [], anchors: {}, paths: {}, farPalms: [] };
  const add = (name, geometry, material, pos, quat) => {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    if (pos) m.position.copy(pos);
    if (quat) m.quaternion.copy(quat);
    root.add(m);
    return m;
  };
  const stdMat = (hex, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0, ...extra });

  // trunk
  {
    const g = new THREE.CylinderGeometry(1, 1, TRUNK_H, 18, 36, true);
    g.translate(0, TRUNK_H / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const r = trunkR(y) * (1 + 0.035 * Math.sin(y * 38) + 0.012 * Math.sin(y * 7 + p.getX(i) * 5));
      p.setXYZ(i, p.getX(i) * r, y, p.getZ(i) * r);
    }
    g.computeVertexNormals();
    add('Trunk', g, stdMat(0x3a2b1d, 0.95));
    const heart = new THREE.SphereGeometry(0.42, 14, 10);
    heart.scale(1, 0.8, 1);
    add('CrownHeart', heart, stdMat(0x3d2c1c, 1), new THREE.Vector3(0, 9.05, 0));
  }

  const cGreenA = new THREE.Color('#6f8059'), cGreenB = new THREE.Color('#8fa070');
  // mature fronds, merged
  {
    const list = [];
    const rings = [
      { n: 12, th: 1.45, k: 0.95, y: 8.75, L: [3.7, 4.4] },
      { n: 12, th: 1.1, k: 1.0, y: 9.05, L: [3.8, 4.5] },
      { n: 8, th: 0.6, k: 1.1, y: 9.3, L: [3.5, 4.2] },
    ];
    let id = 0;
    const total = 32;
    for (const rg of rings) {
      for (let i = 0; i < rg.n; i++) {
        const phi = (i / rg.n) * Math.PI * 2 + rng() * 0.4 + id * 0.1;
        const g = frondGeometry({
          L: rnd(rng, rg.L[0], rg.L[1]), th0: rg.th + (rng() - 0.5) * 0.25, kappa: rg.k + (rng() - 0.5) * 0.3, cA: cGreenA, cB: cGreenB, rng,
          frondId: id / total, rach: new THREE.Color('#8a8a5a'),
        });
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(phi).setPosition(0, rg.y, 0));
        // rotation then translation: compose properly
        list.push(g);
        id++;
      }
    }
    // fix: applyMatrix4 with makeRotationY().setPosition keeps rotation + translation (single matrix)
    add('Fronds', mergeGeometries(list), leafMat());
  }

  // new fronds
  const newCfg = [['tahajjud', 4], ['duha', 3], ['sunnah', 3], ['tarawih', 3]];
  let nf = 0;
  for (const [norm, K] of newCfg) {
    for (let k = 0; k < K; k++) {
      const g = frondGeometry({
        L: rnd(rng, 2.0, 3.4), th0: rnd(rng, 0.2, 0.55), kappa: 0.55, n: 44, leaf: 0.26, cA: new THREE.Color('#9fb04a'), cB: new THREE.Color('#b9c45c'), rng,
        frondId: nf / 13, spear: true, rach: new THREE.Color('#b5b86a'),
      });
      const m = add(`NewFrond_${norm}_${k}`, g, leafMat(), new THREE.Vector3(0, 9.45, 0));
      m.rotation.y = nf * 2.399 + 0.3;
      m.morphTargetDictionary = { Spear: 0 };
      m.morphTargetInfluences = [1];
      nf++;
    }
  }

  // dry fronds
  for (let i = 0; i < 10; i++) {
    const phi = i * 2.399 + 1.1;
    const g = frondGeometry({
      L: rnd(rng, 2.8, 3.5), th0: rnd(rng, 2.6, 3.0), kappa: 0.25, n: 40, leaf: 0.3, dry: 1, skip: 0.2, cA: new THREE.Color('#a88f52'), cB: new THREE.Color('#6b5530'), rng,
      frondId: i / 10, rach: new THREE.Color('#7a6238'),
    });
    const m = add(`DryFrond_${i}`, g, leafMat(), new THREE.Vector3(Math.cos(phi) * 0.3, 8.65, -Math.sin(phi) * 0.3));
    m.rotation.y = phi;
  }

  // flowers: 7 units
  const spatheMat = stdMat(0x7a5a38, 0.7);
  const strandMat = stdMat(0xe9dcb4, 0.6, { side: THREE.DoubleSide });
  const blossomGeo = new THREE.IcosahedronGeometry(0.008, 0);
  const upY = new THREE.Vector3(0, 1, 0), zAx = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 7; i++) {
    const phi = i * 2.399 + 0.5;
    const r = 0.62, y = 8.35 + (i % 3) * 0.25;
    const pivot = new THREE.Vector3(Math.cos(phi) * r, y, -Math.sin(phi) * r);
    const q0 = new THREE.Quaternion().setFromAxisAngle(upY, phi).multiply(new THREE.Quaternion().setFromAxisAngle(zAx, -0.45));
    const half = (side) => {
      const g = new THREE.SphereGeometry(1, 10, 8);
      g.scale(0.055, 0.34, 0.075);
      g.translate(side * 0.045, 0.3, 0);
      return g;
    };
    add(`Spathe_${i}_L`, half(-1), spatheMat, pivot, q0);
    add(`Spathe_${i}_R`, half(1), spatheMat, pivot, q0);
    // strands fan
    const pos = [];
    const blossoms = [];
    const fanQ = q0;
    for (let s = 0; s < 56; s++) {
      const a = (s / 56 - 0.5) * 1.6;
      const b = (rng() - 0.5) * 0.9;
      const len = rnd(rng, 0.28, 0.42);
      const dir = new THREE.Vector3(Math.sin(a), Math.cos(a) * Math.cos(b), Math.sin(b)).normalize();
      const baseP = new THREE.Vector3(0, 0.45, 0);
      const tipP = baseP.clone().addScaledVector(dir, len);
      tipP.y -= len * 0.18;
      const side = new THREE.Vector3(0, 0, 0.004);
      pos.push(baseP.x - side.x, baseP.y, baseP.z - 0.004, baseP.x, baseP.y, baseP.z + 0.004, tipP.x, tipP.y, tipP.z);
      for (let j = 0; j < 3; j++) {
        const q = tipP.clone().lerp(baseP, j * 0.12 + 0.02 * rng());
        const w = q.clone().applyQuaternion(fanQ).add(pivot);
        const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rng() - 0.5, 1, rng() - 0.5).normalize(), rng() * 3);
        blossoms.push([+w.x.toFixed(4), +w.y.toFixed(4), +w.z.toFixed(4), +rot.x.toFixed(4), +rot.y.toFixed(4), +rot.z.toFixed(4), +rot.w.toFixed(4), +(0.8 + rng() * 0.5).toFixed(3)]);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sg.computeVertexNormals();
    add(`Strands_${i}`, sg, strandMat, pivot, q0);
    const axL = zAx.clone().applyAxisAngle(upY, phi);
    const axR = axL.clone().negate();
    json.flowers.push({
      pivot: pivot.toArray().map((v) => +v.toFixed(4)),
      hinge: { L: axL.toArray().map((v) => +v.toFixed(4)), R: axR.toArray().map((v) => +v.toFixed(4)) },
      angle: 0.95,
      blossoms,
    });
  }
  add('Blossom', blossomGeo, stdMat(0xf1e6c0, 0.5));

  // bunches
  const stalkMat = stdMat(0xc98a2c, 0.6);
  const dateGeoBase = new THREE.SphereGeometry(0.0125, 8, 6);
  dateGeoBase.scale(1, 1.8, 1);
  dateGeoBase.translate(0, -0.0225, 0);
  for (let i = 0; i < 8; i++) {
    const phi = i * 2.399 + 2.2;
    const out = new THREE.Vector3(Math.cos(phi), 0, -Math.sin(phi));
    const pivot = new THREE.Vector3(out.x * 0.42, 8.15 - (i % 2) * 0.15, out.z * 0.42);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), out.clone().multiplyScalar(0.35).add(new THREE.Vector3(0, 0.2, 0)),
      out.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.12, 0)), out.clone().multiplyScalar(1.05).add(new THREE.Vector3(0, -0.2, 0)),
    ]);
    const tube = new THREE.TubeGeometry(curve, 14, 0.018, 5, false);
    add(`Stalk_${i}`, tube, stalkMat, pivot);
    const end = curve.getPoint(1);
    const pos = [];
    const dates = [];
    for (let s = 0; s < 48; s++) {
      const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 0.16;
      const top = end.clone().add(new THREE.Vector3(Math.cos(a) * rr * 0.4, 0, Math.sin(a) * rr * 0.4));
      const bot = top.clone().add(new THREE.Vector3(Math.cos(a) * rr, -rnd(rng, 0.35, 0.62), Math.sin(a) * rr));
      pos.push(top.x - 0.002, top.y, top.z, top.x + 0.002, top.y, top.z, bot.x, bot.y, bot.z);
      const nd = 7;
      for (let j = 0; j < nd; j++) {
        const q = top.clone().lerp(bot, 0.28 + (j / nd) * 0.72);
        const w = q.add(pivot);
        dates.push([+w.x.toFixed(4), +w.y.toFixed(4), +w.z.toFixed(4), 0, +Math.sin(a / 2).toFixed(4), 0, +Math.cos(a / 2).toFixed(4), +(0.85 + rng() * 0.3).toFixed(3)]);
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.computeVertexNormals();
    add(`BunchStrands_${i}`, bg, stdMat(0xd29a38, 0.6, { side: THREE.DoubleSide }), pivot);
    json.bunches.push({ pivot: pivot.toArray().map((v) => +v.toFixed(4)), dates });
  }
  add('DateFruit', dateGeoBase, stdMat(0x6f8f3a, 0.4));

  // armor stub + instances
  {
    const g = new THREE.ConeGeometry(0.1, 0.3, 4, 1);
    g.translate(0, 0.15, 0);
    g.scale(1, 1, 0.55);
    g.rotateX(0.65);
    add('Armor', g, stdMat(0x6a5236, 0.95));
    const n = 280;
    for (let i = 0; i < n; i++) {
      const o = i / (n - 1);
      const y = 0.35 + o * 8.3;
      const psi = i * 2.39996;
      const rr = trunkR(y) * 0.93;
      const q = new THREE.Quaternion().setFromAxisAngle(upY, psi);
      const s = THREE.MathUtils.lerp(1.1, 0.8, o);
      json.armor.push([+(Math.sin(psi) * rr).toFixed(4), +y.toFixed(4), +(Math.cos(psi) * rr).toFixed(4), +q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4), +s.toFixed(3), +o.toFixed(4)]);
    }
  }

  // roots
  {
    const { geos, paths } = rootSystems(rng);
    const rootMat = () => new THREE.MeshStandardMaterial({ color: 0xd2a56a, roughness: 0.8, metalness: 0, emissive: 0x3a2410 });
    for (const k of ['Root_quran', 'Root_kitap', 'Root_kitap2', 'Root_rnk']) add(k, geos[k], rootMat());
    add('RootCollar', geos.RootCollar, rootMat());
    json.paths = paths;
  }

  json.anchors = {
    crown: [0, 9.4, 0], spear: [0, 10.4, 0], flowers: [0.5, 8.6, 0.6], dates: [0.7, 7.7, -0.3], dry: [0.3, 8.0, 0.2], trunkMid: [0.25, 4.5, 0],
    trunkBase: [0, 0.3, 0], laterals_kitap: [3.5, -0.7, 0.3], laterals_kitap2: [3.5, -1.5, 0.3], laterals_rnk: [3.5, -2.6, 0.3],
    taprootTop: [0, -0.6, 0], taprootTip: [0, -6.6, 0], water: [0, -7.2, 0], sky: [0, 42, -60],
  };
  return { root, json };
}
