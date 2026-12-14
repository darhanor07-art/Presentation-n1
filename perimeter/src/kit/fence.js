import * as THREE from 'three';
import { mat, mesh, canvasTex } from './core.js';

/** ромбическая сетка-рабица с альфой (процедурная) */
export function netTexture(color = '#4f9a58', cells = 6) {
  return canvasTex((g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = Math.max(3, w / 90); g.lineCap = 'round';
    const s = w / cells;
    for (let i = -cells; i <= cells * 2; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + w, h); g.stroke();
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s - w, h); g.stroke();
    }
  }, 512, 512, { repeat: [1, 1] });
}

function pathSampler(path, closed) {
  const P = path.map((p) => p.clone()); if (closed && !P[0].equals(P[P.length - 1])) P.push(P[0].clone());
  const segs = []; let tot = 0;
  for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); segs.push({ a: P[i], b: P[i + 1], s: tot, l }); tot += l; }
  return {
    total: tot, segs,
    at(d) { d = Math.min(tot, Math.max(0, d)); const s = segs.find((q) => d <= q.s + q.l + 1e-9) || segs[segs.length - 1]; const f = s.l ? (d - s.s) / s.l : 0; return { p: s.a.clone().lerp(s.b, f), dir: s.b.clone().sub(s.a).normalize() }; },
  };
}
export { pathSampler };

/**
 * fenceAlong(path, {type:'wood'|'rail'|'net'|'picket', height, step, closed, partial, color, mesh})
 * Столбы стоят на пути; между ними — перекладины / штакетник / сетка.
 * g.setPartial(f) — доля длины (0..1) уже построенного ограждения (анимируется).
 */
export function fenceAlong(path, o = {}) {
  const type = o.type || 'wood', H = o.height ?? 1.2, step = o.step ?? 2;
  const closed = o.closed ?? (path.length > 2 && path[0].distanceTo(path[path.length - 1]) < 1e-6);
  const S = pathSampler(path, closed);
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const nPosts = Math.max(2, Math.round(S.total / step) + (closed ? 0 : 1));
  const postW = H * 0.07;
  const woodM = o.mat || mat(type === 'rail' ? 'wood_dark' : 'fence_wood', { repeat: [1, 1], rough: 0.85 });
  const metalM = new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.45, metalness: 0.8 });
  const postM = type === 'net' ? metalM : woodM;
  const postGeo = type === 'net' ? new THREE.CylinderGeometry(postW * 0.45, postW * 0.5, H * 1.05, 8) : new THREE.BoxGeometry(postW, H * 1.05, postW);
  postGeo.translate(0, H * 0.525, 0);
  const posts = new THREE.InstancedMesh(postGeo, postM, nPosts); posts.castShadow = true; posts.receiveShadow = true; posts.userData.bp = 'hide';
  const M = new THREE.Matrix4(); const pts = [];
  for (let i = 0; i < nPosts; i++) {
    const d = closed ? (i / nPosts) * S.total : (i / (nPosts - 1)) * S.total;
    const r = S.at(d); pts.push(d); M.makeTranslation(r.p.x, r.p.y, r.p.z); posts.setMatrixAt(i, M);
  }
  g.add(posts);
  // заполнение по сегментам-ломаной (каждый сегмент пути — отдельный «пролёт»)
  const infill = [];
  const addSpan = (a, b, s0, l) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length(); if (L < 1e-6) return;
    const yaw = Math.atan2(d.x, d.z) - Math.PI / 2;
    const holder = new THREE.Group(); holder.position.copy(a); holder.rotation.y = -Math.atan2(d.z, d.x);
    holder.userData = { s0, l };
    if (type === 'net') {
      const t = netTexture(o.color || '#4f9a58', Math.max(3, Math.round(L / (H * 0.18))));
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1);
      const nm = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, alphaTest: 0.2, depthWrite: false });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(L, H * 0.95), nm); pl.position.set(L / 2, H * 0.5, 0); pl.userData.bp = 'hide';
      holder.add(pl);
      const rail = mesh(new THREE.BoxGeometry(L, H * 0.025, H * 0.025), metalM); rail.position.set(L / 2, H * 0.98, 0); holder.add(rail);
    } else {
      const rails = type === 'picket' ? [0.3, 0.75] : [0.38, 0.8];
      rails.forEach((f) => { const r = mesh(new THREE.BoxGeometry(L, H * 0.06, H * 0.03), woodM); r.position.set(L / 2, H * f, postW * 0.55); holder.add(r); });
      if (type === 'picket') {
        const n = Math.floor(L / (H * 0.16));
        const pg = new THREE.BoxGeometry(H * 0.09, H * 0.9, H * 0.02); pg.translate(0, H * 0.45, 0);
        const im = new THREE.InstancedMesh(pg, woodM, n); im.castShadow = true; im.userData.bp = 'hide';
        for (let i = 0; i < n; i++) { M.makeTranslation((i + 0.5) * (L / n), 0, postW * 0.9); im.setMatrixAt(i, M); }
        holder.add(im);
      }
    }
    g.add(holder); infill.push(holder);
  };
  for (const s of S.segs) addSpan(s.a, s.b, s.s, s.l);
  const total = S.total;
  g.setPartial = (f) => {
    const dEnd = f * total;
    posts.count = pts.filter((d) => d <= dEnd + 1e-6).length;
    infill.forEach((h) => {
      const k = Math.min(1, Math.max(0, (dEnd - h.userData.s0) / h.userData.l));
      h.visible = k > 0.001; h.scale.x = Math.max(k, 1e-3);
    });
  };
  g.setPartial(o.partial ?? 1);
  return g;
}

/** postsAlong(path, step, count, {h, mat, start}) -> Group; g.posts[] — отдельные столбы (для анимации) */
export function postsAlong(path, step, count, o = {}) {
  const S = pathSampler(path, false), g = new THREE.Group(); g.posts = []; g.userData.bp = 'hide';
  const h = o.h ?? 1.4, w = o.w ?? h * 0.12;
  const m = o.mat || mat('wood_light', { repeat: [1, 2] });
  for (let k = 0; k < count; k++) {
    const r = S.at((o.start ?? 0) + k * step);
    const p = new THREE.Group(); p.position.copy(r.p);
    const body = mesh(new THREE.BoxGeometry(w, h, w), m); body.position.y = h / 2; p.add(body);
    const cap = mesh(new THREE.BoxGeometry(w * 1.3, w * 0.35, w * 1.3), m); cap.position.y = h + w * 0.17; p.add(cap);
    g.add(p); g.posts.push(p);
  }
  return g;
}
