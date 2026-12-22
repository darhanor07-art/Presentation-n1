import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { PALETTE } from './data/problems.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (t) => 1 - Math.pow(1 - t, 2.2);

function subdivide(pts, closed, N) {
  const P = pts.slice();
  if (closed && !P[0].equals(P[P.length - 1])) P.push(P[0].clone());
  let total = 0; const L = [];
  for (let i = 1; i < P.length; i++) { const d = P[i].distanceTo(P[i - 1]); L.push(d); total += d; }
  const out = [];
  for (let i = 1; i < P.length; i++) {
    const n = Math.max(1, Math.round(N * L[i - 1] / total));
    for (let k = 0; k < n; k++) out.push(P[i - 1].clone().lerp(P[i], k / n));
  }
  out.push(P[P.length - 1].clone());
  return { pts: out, len: total };
}
const flat = (pts) => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; }); return a; };

export class Sides {
  /** ctx: {problem, focus, planeN, planeUp, labels(Labels), root, world} */
  constructor(ctx) {
    this.ctx = ctx; this.groups = new Map(); this.mats = [];
    this.realRoot = new THREE.Group(); this.realRoot.name = 'sides-real';
    this.bpRoot = new THREE.Group(); this.bpRoot.name = 'sides-bp';
    ctx.scene.add(this.realRoot); ctx.scene.add(this.bpRoot);
    this.pending = new Map(); this.bpBuilt = false;
    this.ui = 1; this.res = new THREE.Vector2(1920, 1080);
    this.ids = [];
  }

  lineMat(o) {
    const m = new LineMaterial(Object.assign({ worldUnits: false, transparent: true, depthTest: false, depthWrite: false }, o.base));
    m.userData.w = o.w; m.userData.dashK = o.dashK || 0;
    m.linewidth = o.w * this.ui; m.resolution.copy(this.res);
    if (o.dashed) { m.dashed = true; const s = this.ctx.f.size; m.dashSize = s * 0.04; m.gapSize = s * 0.03; m.dashScale = 1; }
    this.mats.push(m);
    return m;
  }
  resize(w, h, ui) {
    this.ui = ui; this.res.set(w, h);
    for (const m of this.mats) { m.linewidth = m.userData.w * ui; m.resolution.set(w, h); }
  }

  register(id, paths, opts = {}) {
    const ctx = this.ctx;
    const def = ctx.problem.sides[id] || { color: 'a', label: '' };
    let g = this.groups.get(id);
    if (g && !opts.append) { this._disposeGroup(g); g = null; }
    if (!g) {
      g = {
        id, def, opts, color: PALETTE[def.color] || '#fff', unknown: def.color === 'q', paths: [], revealT: -1,
        real: new THREE.Group(), bp: null, labels: [],
      };
      g.dashed = !!def.dashed || g.unknown;
      g.real.visible = true;
      this.realRoot.add(g.real);
      this.groups.set(id, g);
    }
    paths.forEach((pp, k) => {
      const pts = pp.pts || pp;
      const o = Object.assign({}, opts, pp.pts ? pp : {});
      const closed = !!o.closed || (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6);
      let P = pts.map((p) => p.clone());
      if (closed && (g.def.color === 'p' || g.def.color === 'q') && !g.def.area && o.offset !== 0 && o.kind !== 'diam' && o.kind !== 'radius') P = this._offsetClosed(P, o.offset ?? ctx.f.size * 0.05);
      g.paths.push({ pts: P, closed, o, anchor: (opts.anchors && opts.anchors[k]) || null });
    });
    this._build(g, opts.append);
    if (this.pending.has(id)) { g.revealT = this.pending.get(id); this.pending.delete(id); }
    if (!this.ids.includes(id)) this.ids.push(id);
    if (this.bpBuilt) { this._buildBp(g); }
    return g;
  }

  /** внешний сдвиг замкнутого контура в плоскости фигуры (миттер); последний = первый сохраняется */
  _offsetClosed(pts, d) {
    const n = this._plane().n, P = pts.slice();
    const dup = P.length > 1 && P[0].distanceTo(P[P.length - 1]) < 1e-6; if (dup) P.pop();
    const N = P.length, c = this._centroid(P), out = [];
    const nrm = (a, b) => { const e = new THREE.Vector3().subVectors(b, a).normalize(); const v = new THREE.Vector3().crossVectors(n, e).normalize(); const m = a.clone().add(b).multiplyScalar(0.5); if (v.dot(m.sub(c)) < 0) v.negate(); return v; };
    for (let i = 0; i < N; i++) {
      const a = P[(i + N - 1) % N], b = P[i], e = P[(i + 1) % N];
      const n1 = nrm(a, b), n2 = nrm(b, e), bis = n1.clone().add(n2).normalize();
      const k = d / Math.max(0.45, bis.dot(n1));
      out.push(b.clone().addScaledVector(bis, k));
    }
    if (dup) out.push(out[0].clone());
    return out;
  }

  _disposeGroup(g) {
    this.realRoot.remove(g.real); if (g.bp) this.bpRoot.remove(g.bp);
    [g.real, g.bp].forEach((r) => r && r.traverse((o) => { o.geometry && o.geometry.dispose(); }));
    g.labels.forEach((l) => l.remove());
    this.groups.delete(g.id);
  }

  _labelText(g, i, paths) {
    const d = g.def;
    if (d.labels) return d.labels[i] ?? null;
    if (d.all) return d.label;
    if (d.label != null) {
      let best = 0, bl = -1;
      paths.forEach((p, k) => { const l = this._len(p); if (l > bl + 1e-6) { bl = l; best = k; } });
      return i === best ? d.label : null;
    }
    return null;
  }
  _len(p) { let s = 0; for (let i = 1; i < p.pts.length; i++) s += p.pts[i].distanceTo(p.pts[i - 1]); return s; }

  _plane() {
    const c = this.ctx;
    return { n: c.planeN, up: c.planeUp, center: c.f.center };
  }
  _classify(g, p) {
    if (p.o.kind) return p.o.kind;
    if (p.closed) return p.pts.length >= 40 ? 'circle' : 'contour';
    return 'seg';
  }
  /** внешняя нормаль отрезка в плоскости фигуры */
  _outDir(a, b, c) {
    const { n } = this._plane();
    const d = new THREE.Vector3().subVectors(b, a).normalize();
    const out = new THREE.Vector3().crossVectors(n, d).normalize();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    if (out.dot(mid.sub(c)) < 0) out.negate();
    return out;
  }
  _centroid(pts) { const c = new THREE.Vector3(); pts.forEach((p) => c.add(p)); return c.multiplyScalar(1 / pts.length); }

  _build(g, append) {
    const ctx = this.ctx, size = ctx.f.size;
    const lineN = 110;
    const col = new THREE.Color(g.unknown ? '#ffffff' : g.color);
    if (!g.core) {
      g.core = this.lineMat({ w: 7, dashed: g.dashed, base: { color: col, opacity: 1 } });
      g.glow = this.lineMat({ w: 20, dashed: g.dashed, base: { color: col, opacity: 0.35, blending: THREE.AdditiveBlending } });
    }
    const start = append ? g.paths.findIndex((p) => !p.line) : 0;
    for (let i = Math.max(0, start); i < g.paths.length; i++) {
      const p = g.paths[i];
      if (p.line) continue;
      const kind = this._classify(g, p);
      p.kind = kind;
      const sub = subdivide(p.pts, p.closed, lineN);
      p.segN = sub.pts.length - 1;
      if (kind === 'tag') {            // метка без линии: только подпись у точки (масса, время, мощность …)
        p.line = [new THREE.Object3D(), new THREE.Object3D()]; p.geo = {}; p.prog = 0;
      } else {
        const geo = new LineGeometry(); geo.setPositions(flat(sub.pts));
        const core = new Line2(geo, g.core), glow = new Line2(geo, g.glow);
        [core, glow].forEach((l, k) => { l.frustumCulled = false; l.renderOrder = 1000 + k; if (g.dashed) l.computeLineDistances(); l.visible = false; g.real.add(l); });
        p.line = [core, glow]; p.geo = geo; p.prog = 0;
      }
      if (kind === 'vec') {            // вектор (сила, скорость): линия + конус-наконечник того же цвета на конце растущей линии
        const a0 = p.pts[0], b0 = p.pts[p.pts.length - 1], dv = new THREE.Vector3().subVectors(b0, a0), L0 = dv.length(); dv.normalize();
        const ch = size * (p.o.head ?? 0.11), cr = ch * 0.36;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 20), new THREE.MeshBasicMaterial({ color: col, depthTest: false, depthWrite: false, toneMapped: false }));
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv); cone.renderOrder = 1003; cone.frustumCulled = false; cone.visible = false;
        g.real.add(cone); p.cone = { mesh: cone, a: a0, d: dv, L: L0, ch };
      }
      // подпись
      const txt = this._labelText(g, i, g.paths);
      if (txt) {
        p.labelText = txt;
        const c = ctx.f.center;
        let anchor = p.anchor, out = null;
        if ((kind === 'seg' || kind === 'vec') && p.pts.length >= 2) {
          const a = p.pts[0], b = p.pts[p.pts.length - 1];
          out = p.o.out ? p.o.out.clone().normalize() : this._outDir(a, b, c);
          if (!anchor) anchor = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).addScaledVector(out, size * (p.o.labelOff ?? 0.1));
        } else if (kind === 'tag') {
          out = p.o.out ? p.o.out.clone().normalize() : this._plane().up.clone();
          if (!anchor) anchor = p.pts[0].clone();
        } else if (kind === 'diam' || kind === 'radius') {
          const a = p.pts[0], b = p.pts[p.pts.length - 1];
          const d = new THREE.Vector3().subVectors(b, a).normalize();
          out = new THREE.Vector3().crossVectors(this._plane().n, d).normalize();
          if (!anchor) anchor = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5).addScaledVector(out, size * 0.1);
        } else {
          const cc = this._centroid(p.pts);
          const up = this._plane().up;
          out = up.clone();
          if (!anchor) {
            let best = null, bv = -1e9;
            p.pts.forEach((q) => { const v = q.clone().sub(cc).dot(up); if (v > bv) { bv = v; best = q; } });
            anchor = best.clone().addScaledVector(up, size * 0.12);
          }
        }
        p.out = out;
        p.anchorReal = anchor;
        p.label = ctx.labels.create({
          text: txt, color: g.color, kind: g.unknown ? 'unk' : 'chip', anchor, out, id: g.id,
        });
        g.labels.push(p.label);
      }
    }
    // область
    if (g.def.area && !g.area) {
      const p0 = g.paths[0];
      const { n, up } = this._plane();
      const right = new THREE.Vector3().crossVectors(up, n).normalize();
      const o = p0.pts[0];
      const shp = new THREE.Shape(p0.pts.map((q) => new THREE.Vector2(q.clone().sub(o).dot(right), q.clone().sub(o).dot(up))));
      const geo = new THREE.ShapeGeometry(shp);
      const m = new THREE.MeshBasicMaterial({ color: g.color, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, m);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.makeBasis(right, up, n).setPosition(o);
      mesh.renderOrder = 990; mesh.frustumCulled = false;
      g.area = mesh; g.real.add(mesh);
      const cen = this._centroid(p0.pts);
      p0.anchorReal = cen;
      if (g.def.label) {
        if (p0.label) { p0.label.remove(); }
        p0.label = ctx.labels.create({ text: g.def.label, color: g.color, kind: 'chip', anchor: cen, out: up, id: g.id });
        g.labels.push(p0.label);
      }
    }
  }

  reveal(id, t) {
    const g = this.groups.get(id);
    if (!g) { if (!this.pending.has(id)) this.pending.set(id, t); return; }
    if (g.revealT < 0) g.revealT = t;
  }
  hideGroup(id) { const g = this.groups.get(id); if (g) { g.revealT = -1; g.paths.forEach((p) => p.label && p.label.hide()); } }
  isRevealed(id) { const g = this.groups.get(id); return !!g && g.revealT >= 0; }

  update(t) {
    for (const g of this.groups.values()) {
      if (g.revealT < 0) { if (g.real.visible && g.paths.length && g.paths[0].line && g.paths[0].line[0].visible) this._hideReal(g); continue; }
      g.paths.forEach((p, i) => {
        if (!p.line) return;
        const pr = clamp((t - g.revealT - i * 0.12) / 0.8);
        const e = easeOut(pr);
        p.line[0].visible = p.line[1].visible = pr > 0;
        if (pr > 0 && p.kind !== 'tag') { const c = Math.max(1, Math.round(e * p.segN)); p.geo.instanceCount = c; }
        if (p.cone) { const m = p.cone.mesh; m.visible = pr > 0.02; m.position.copy(p.cone.a).addScaledVector(p.cone.d, Math.max(0, p.cone.L * e - p.cone.ch / 2)); }
        if (p.label && pr >= 0.7) p.label.show(t);
      });
      if (g.area) {
        const e = clamp((t - g.revealT) / 0.8);
        g.area.material.opacity = 0.3 * easeOut(e);
        if (g.paths[0].label && e > 0.5) g.paths[0].label.show(t);
      }
    }
  }
  _hideReal(g) { g.paths.forEach((p) => { if (p.line) p.line[0].visible = p.line[1].visible = false; if (p.cone) p.cone.mesh.visible = false; }); if (g.area) g.area.material.opacity = 0; }

  // ───────────── чертёж ─────────────
  buildBlueprint() {
    if (this.bpBuilt) return;
    this.bpBuilt = true;
    for (const g of this.groups.values()) this._buildBp(g);
  }
  _buildBp(g) {
    const ctx = this.ctx, size = ctx.f.size;
    if (g.bp) { this.bpRoot.remove(g.bp); g.bp.traverse((o) => o.geometry && o.geometry.dispose()); }
    const grp = new THREE.Group();
    g.bp = grp; this.bpRoot.add(grp);
    const white = new THREE.Color('#ffffff');
    const lineMat = g.bpLine || (g.bpLine = this.lineMat({ w: 2.6, dashed: g.dashed, base: { color: white, opacity: 0.95 } }));
    const dimMat = g.bpDim || (g.bpDim = this.lineMat({ w: 1.7, base: { color: white, opacity: 0.85 } }));
    const dimPts = [], tri = [];
    const c = ctx.f.center, { n } = this._plane();
    const aLen = size * 0.05, aW = size * 0.016;
    const arrow = (tip, dir, perp, k = 1) => {
      const b = tip.clone().addScaledVector(dir, aLen * k);
      tri.push(tip, b.clone().addScaledVector(perp, aW * k), b.clone().addScaledVector(perp, -aW * k));
    };
    g.paths.forEach((p, i) => {
      const kind = p.kind || this._classify(g, p);
      const a = p.pts[0], b = p.pts[p.pts.length - 1];
      let bpAnchor = null;
      if (kind === 'seg') {
        const out = p.out || this._outDir(a, b, c);
        const off = size * (p.o.dim ?? 0.12);
        const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); d.normalize();
        const A = a.clone().addScaledVector(out, off), B = b.clone().addScaledVector(out, off);
        const ext = size * 0.03, gap = size * 0.012;
        dimPts.push(a.clone().addScaledVector(out, gap), a.clone().addScaledVector(out, off + ext));
        dimPts.push(b.clone().addScaledVector(out, gap), b.clone().addScaledVector(out, off + ext));
        dimPts.push(A, B);
        if (L > aLen * 2.6) { arrow(A, d, out); arrow(B, d.clone().negate(), out); }
        bpAnchor = A.clone().add(B).multiplyScalar(0.5);
        if (g.unknown || g.dashed) { /* q-отрезок: пунктир — сам отрезок */ lineAdd(grp, lineMat, p, 'main'); }
      } else if (kind === 'vec') {
        const out = p.out || this._outDir(a, b, c);
        const d = new THREE.Vector3().subVectors(b, a); d.normalize();
        const perp = new THREE.Vector3().crossVectors(n, d).normalize();
        lineAdd(grp, lineMat, p, 'main');
        arrow(b, d.clone().negate(), perp, 1.9);
        const ob = p.o.outBp ? p.o.outBp.clone().normalize() : out;   // outBp — вынос подписи на чертеже (если отличается от реальности)
        bpAnchor = a.clone().add(b).multiplyScalar(0.5).addScaledVector(ob, size * (p.o.dim ?? 0.08));
      } else if (kind === 'tag') {
        bpAnchor = p.anchorReal ? p.anchorReal.clone() : a.clone();
      } else if (kind === 'diam' || kind === 'radius') {
        const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); d.normalize();
        const perp = new THREE.Vector3().crossVectors(n, d).normalize();
        if (L > aLen * 2.6) { arrow(b, d.clone().negate(), perp); if (kind === 'diam') arrow(a, d, perp); }
        dimPts.push(a, b);
        const m = a.clone().add(b).multiplyScalar(0.5);
        if (kind === 'diam') { // метка центра
          const k = size * 0.04; const e1 = perp, e2 = d;
          dimPts.push(m.clone().addScaledVector(e1, -k), m.clone().addScaledVector(e1, k), m.clone().addScaledVector(e2, -k), m.clone().addScaledVector(e2, k));
        } else {
          const k = size * 0.04;
          dimPts.push(a.clone().addScaledVector(perp, -k), a.clone().addScaledVector(perp, k), a.clone().addScaledVector(d, -k), a.clone().addScaledVector(d, k));
        }
        bpAnchor = m.clone().addScaledVector(perp, size * 0.09);
      } else {
        // контур / окружность: основная линия
        lineAdd(grp, lineMat, p, 'main');
        bpAnchor = p.anchorReal ? p.anchorReal.clone() : null;
      }
      if (p.label) { p.label.bpAnchor = bpAnchor || p.anchorReal.clone(); p.label.dirty = true; }
      p.bpDone = true;
    });
    if (dimPts.length) {
      const geo = new LineSegmentsGeometry(); geo.setPositions(flat(dimPts));
      const ls = new LineSegments2(geo, dimMat); ls.frustumCulled = false; ls.renderOrder = 980; grp.add(ls);
    }
    if (tri.length) {
      const pos = flat(tri);
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 }));
      mm.renderOrder = 981; mm.frustumCulled = false; grp.add(mm);
    }
    if (g.def.area) {
      const m2 = g.area.clone(); m2.material = g.area.material.clone(); m2.material.opacity = 0.22; m2.material.color.set('#7fb2ff');
      grp.add(m2);
    }
    grp.traverse((o) => o.layers.set(1));
  }
  /** публичное: чертёж включён — подписи/линии групп, ещё не раскрытых, всё равно показываются */
  showAllInBp(t) {
    for (const g of this.groups.values()) g.paths.forEach((p) => { if (p.label) p.label.show(t); });
  }
  list() { return [...this.groups.values()]; }
}

function lineAdd(grp, mat, p, name) {
  const geo = new LineGeometry();
  const sub = subdivide(p.pts, p.closed, 160);
  geo.setPositions(flat(sub.pts));
  const l = new Line2(geo, mat); l.frustumCulled = false; l.renderOrder = 985;
  if (mat.dashed) l.computeLineDistances();
  l.name = name; grp.add(l);
}
