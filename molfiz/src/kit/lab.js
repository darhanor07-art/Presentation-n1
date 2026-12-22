import * as THREE from 'three';
import { mat, mesh, track, canvasTex } from './core.js';
import { box, cyl } from './geom.js';
import { orbitCam } from './cam.js';
import { glassMat, silProfile, circleSegs, METAL, mergedGeo, clamp, lerp, smooth, rng, CPK, gas, speedCtl } from './mol.js';

/* Лаборатория ортасы мен реквизит. Бет (орындық үстелі) y = 0 деңгейінде. Ақырет: жарық, түсі ашық. */

const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const SKIES = {
  blue: ['#9cc4ee', '#f1f6fb', '#e6dccb'], peach: ['#f6c9a6', '#fff2e2', '#e8d8c4'], mint: ['#a9dcc8', '#f0faf4', '#dfe6d4'],
  lilac: ['#c3b5ec', '#f6f1fc', '#e4dce8'], sun: ['#ffd98a', '#fff6dc', '#e8dcc0'], sea: ['#7fc3df', '#eaf7fb', '#d9e4de'],
};
/** stage(ctx, {sky, wall, bench, w, d, wallTint}) — жарық ашық зертхана: үстел + қабырға + еден */
export function stage(ctx, o = {}) {
  const R = ctx.root, w = o.w ?? 70, d = o.d ?? 14, H = 3.2;
  ctx.env({ sky: SKIES[o.sky || 'blue'], fog: null, sunI: 2.1, hemiI: 1.0, envI: 0.75, envLights: true, exposure: 1.02, sun: P3(-0.45, 0.85, 0.55), ...(o.env || {}) });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), mat(o.wallTex || 'wall_plaster', { repeat: o.wallTex ? [3, 1.5] : [9, 4], tint: o.wallTint || '#e7f0f7', rough: 0.95 }));
  wall.position.set(o.wallX ?? 0, -H + 20, o.wallZ ?? -d / 2 - 1.0); wall.receiveShadow = true; wall.userData.bp = 'hide'; R.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 100).rotateX(-Math.PI / 2), mat(o.floor || 'kitchen_tiles', { repeat: [32, 20], tint: o.floorTint || '#ffffff', rough: 0.5 }));
  floor.position.set(0, -H, 0); floor.receiveShadow = true; floor.userData.bp = 'hide'; R.add(floor);
  const top = box(w, 0.3, d, mat(o.bench || 'wood_light', { repeat: [w / 7, d / 7], tint: o.benchTint || '#ffffff', rough: 0.55, phys: { clearcoat: 0.25, clearcoatRoughness: 0.4 } }), { center: true }); top.position.set(0, -0.15, 0); top.userData.bp = 'hide'; top.castShadow = false; R.add(top);
  const front = box(w - 0.4, H - 0.3, d - 1.2, mat('wood_dark', { repeat: [w / 9, 1], tint: '#c9b8a8', rough: 0.7 }), { center: true }); front.position.set(0, -0.3 - (H - 0.3) / 2, 0); front.userData.bp = 'hide'; front.castShadow = false; R.add(front);
  if (o.shelf === true) {
    const sh = box(w * 0.7, 0.25, 2.2, mat('wood_dark', { repeat: 2, rough: 0.6 }), { center: true }); sh.position.set(o.shelfX ?? 0, 7.4, (o.wallZ ?? -d / 2 - 1.0) + 1.2); sh.userData.bp = 'hide'; R.add(sh);
    const rg = rng(11), G = [], cols = ['#2f8bd8', '#e85b4a', '#3cb371', '#f0b429', '#8e5bd6', '#2bb5c4'];
    for (let i = 0; i < 9; i++) { const hh = 1.0 + rg() * 1.0, rr = 0.34 + rg() * 0.18; const c = new THREE.CylinderGeometry(rr, rr, hh, 16).translate(-w * 0.31 + i * (w * 0.62 / 8), 7.52 + hh / 2, (o.wallZ ?? -d / 2 - 1.0) + 1.2); c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 3).map((_, k) => new THREE.Color(cols[i % cols.length]).toArray()[k % 3]), 3)); G.push(c); }
    const bm = new THREE.Mesh(mergedGeo(G), track(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.85 }))); bm.userData.bp = 'hide'; R.add(bm);
  }
  return { H, top };
}

/** diskBase(r) — зат астындағы металл тұғыр */
export function disk(r, h = 0.12, color = '#dfe5ec') { const m = cyl(r, r, h, METAL(color, 0.3), { seg: 40 }); m.userData.bp = 'hide'; return m; }

const latheMat = (c, o = {}) => track(new THREE.MeshPhysicalMaterial({ color: c, roughness: o.rough ?? 0.3, metalness: o.metal ?? 0.1, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 1.1 }));
/** tank({r,h,color}) — газ баллоны, сыртқы бояу + вентиль */
export function tank(o = {}) {
  const r = o.r ?? 1.0, h = o.h ?? 4.2, g = new THREE.Group();
  const pr = [[0, 0.02], [r * 0.85, 0.0], [r * 0.99, 0.08], [r, 0.3], [r, h * 0.74], [r * 0.96, h * 0.85], [r * 0.7, h * 0.94], [r * 0.34, h * 0.99], [r * 0.2, h]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(p[0], p[1])), 40), latheMat(o.color || '#2f6fd1', { rough: 0.28 }));
  body.castShadow = true; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.004, r * 1.004, h * 0.12, 40, 1, true).translate(0, h * 0.5, 0), latheMat(o.band || '#f2f4f7')); band.userData.bp = 'hide'; g.add(band);
  const neck = cyl(r * 0.2, r * 0.22, h * 0.08, METAL('#c8ccd2', 0.3), { seg: 16 }); neck.position.y = h * 0.995; g.add(neck);
  const valve = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, r * 0.32, r * 0.32), METAL('#d6a64a', 0.3)); valve.position.set(0, h * 1.07, 0); valve.userData.bp = 'hide'; g.add(valve);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(r * 0.32, r * 0.05, 8, 24).rotateX(Math.PI / 2), METAL('#c0392b', 0.4)); wheel.position.set(0, h * 1.14, 0); wheel.userData.bp = 'hide'; g.add(wheel);
  const foot = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, r * 0.05, 8, 36).rotateX(Math.PI / 2), METAL('#555c66', 0.5)); foot.position.y = 0.05; foot.userData.bp = 'hide'; g.add(foot);
  return g;
}
/** balloon(r,color) — әуе шары (жіппен) */
export function balloon(r = 1.5, color = '#e44b3f') {
  const g = new THREE.Group();
  const pr = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; pr.push(new THREE.Vector2(Math.sin(a) * r * (a > 2.2 ? 0.92 : 1), -Math.cos(a) * r * 1.12)); }
  const b = new THREE.Mesh(new THREE.LatheGeometry(pr, 36), track(new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.4, envMapIntensity: 1.4 })));
  b.position.y = r * 1.12; b.castShadow = true; b.userData.bpExtra = silProfile(pr.map((v) => [v.x, v.y])); g.add(b);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 0.22, 14).rotateX(Math.PI), b.material); knot.position.y = -r * 0.06; knot.userData.bp = 'hide'; g.add(knot);
  const curve = new THREE.CatmullRomCurve3([P3(0, -0.1, 0), P3(0.12, -r * 0.7, 0.05), P3(-0.1, -r * 1.4, 0), P3(0.06, -r * 2.1, 0.03)]);
  const s = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.018, 6), track(new THREE.MeshStandardMaterial({ color: '#dddddd', roughness: 0.8 }))); s.userData.bp = 'hide'; g.add(s);
  return g;
}
/** flask(r, neckR, neckH) — дөңгелек түпті колба */
export function flask(r = 1.4, neckR = 0.38, neckH = 1.2, o = {}) {
  const pr = [];
  for (let i = 0; i <= 22; i++) { const a = i / 22 * (Math.PI * 0.86); pr.push(new THREE.Vector2(Math.sin(a) * r, r - Math.cos(a) * r)); }
  const yTop = pr[pr.length - 1].y;
  pr.push(new THREE.Vector2(neckR * 1.05, yTop + r * 0.35), new THREE.Vector2(neckR, yTop + r * 0.6), new THREE.Vector2(neckR, yTop + r * 0.6 + neckH), new THREE.Vector2(neckR * 1.18, yTop + r * 0.6 + neckH + 0.06));
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.LatheGeometry(pr, 40), glassMat({ opacity: o.opacity ?? 0.16 })); m.renderOrder = 5; m.userData.bp = 'fill'; m.userData.bpExtra = silProfile(pr.map((v) => [v.x, v.y])); g.add(m);
  g.top = yTop + r * 0.6 + neckH; g.inner = (k = 0.9) => r * k;
  return g;
}
/** pot — мөлшерлі стақан (ашық цилиндр, дөңес жиек): ішіндегі сұйық деңгейі */
export function beaker(r, h, level, liquidColor = '#4aa8e8', o = {}) {
  const g = new THREE.Group();
  g.add(Object.assign(new THREE.Group(), {}));
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.97, h, 40, 1, true).translate(0, h / 2, 0), glassMat({ opacity: 0.17 })); gl.renderOrder = 5; gl.userData.bp = 'fill'; gl.userData.bpExtra = silProfile([[r, 0], [r * 0.97, 0], [r, 0], [r, h]]); g.add(gl);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.12, 40).translate(0, 0.06, 0), glassMat({ opacity: 0.3 })); bot.userData.bp = 'hide'; g.add(bot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.03, 8, 48).rotateX(Math.PI / 2).translate(0, h, 0), glassMat({ opacity: 0.5 })); rim.userData.bp = 'hide'; g.add(rim);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.94, 1, 40).translate(0, 0.5, 0), track(new THREE.MeshPhysicalMaterial({ color: liquidColor, transparent: true, opacity: o.liqOpacity ?? 0.5, roughness: 0.1, clearcoat: 1, envMapIntensity: 1.3, depthWrite: false })));
  liq.renderOrder = 4; liq.scale.y = Math.max(0.001, level); liq.position.y = 0.1; liq.userData.bp = 'hide'; g.add(liq);
  g.liquid = liq; g.setLevel = (lv) => { liq.scale.y = Math.max(0.001, lv); };
  return g;
}
/** ice cubes (мұз кубиктері) */
export function iceCubes(n, box_, seed = 5) {
  const R = rng(seed), g = new THREE.Group(); g.userData.bp = 'hide';
  const m = track(new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.08, transparent: true, opacity: 0.78, clearcoat: 1, envMapIntensity: 1.8 }));
  for (let i = 0; i < n; i++) {
    const s = 0.45 + R() * 0.25, c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m);
    c.position.set(lerp(box_[0], box_[1], R()), lerp(box_[2], box_[3], R()), lerp(box_[4], box_[5], R())); c.rotation.set(R() * 3, R() * 3, R() * 3); c.castShadow = true; g.add(c);
  }
  return g;
}
/** gasTube({len, r, color}) — разрядты түтік: ішінде жарқыраған газ, ұштарында электродтар (x осі бойынша) */
export function dischargeTube(o = {}) {
  const len = o.len ?? 6, r = o.r ?? 0.7, col = new THREE.Color(o.color || '#b266ff'), g = new THREE.Group();
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 36, 1, true).rotateZ(Math.PI / 2), glassMat({ opacity: 0.16 })); gl.renderOrder = 5; gl.userData.bp = 'fill'; g.add(gl);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, len * 0.98, 28).rotateZ(Math.PI / 2), track(new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.5), transparent: true, opacity: 0.7, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })));
  glow.userData.bp = 'hide'; g.add(glow);
  gl.userData.bpExtra = [-len / 2, r, 0, len / 2, r, 0, -len / 2, -r, 0, len / 2, -r, 0];
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.55, len * 0.96, 28).rotateZ(Math.PI / 2), track(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })));
  halo.userData.bp = 'hide'; g.add(halo);
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.55, 28).rotateZ(Math.PI / 2), METAL('#8b929c', 0.35)); cap.position.x = s * (len / 2 + 0.2); cap.castShadow = true; g.add(cap);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10).rotateZ(Math.PI / 2), METAL('#d6a64a', 0.3)); rod.position.x = s * (len / 2 + 0.75); rod.userData.bp = 'hide'; g.add(rod);
    const el = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 10).rotateZ(Math.PI / 2), METAL('#bfc5cc', 0.3)); el.position.x = s * (len / 2 - 0.4); el.userData.bp = 'hide'; g.add(el);
  }
  g.glow = glow; g.halo = halo; g.flicker = (t, k = 1) => { glow.material.opacity = (0.55 + 0.15 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23)) * k; halo.material.opacity = (0.13 + 0.04 * Math.sin(t * 5.3)) * k; };
  return g;
}
/** тұғыр + тік тіреу */
export function stand(h = 3, r = 0.08, base = 0.9) {
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const b = cyl(base, base, 0.18, METAL('#4c5560', 0.5), { seg: 28 }); g.add(b);
  const p = cyl(r, r, h, METAL('#c6ccd4', 0.3), { seg: 12 }); g.add(p);
  return g;
}
/** brass weight (гиря) */
export function weight(r, h, color = '#d6a64a') { const g = new THREE.Group(); const b = cyl(r, r * 1.08, h, METAL(color, 0.3), { seg: 24 }); g.add(b); const k = cyl(r * 0.28, r * 0.28, h * 0.35, METAL(color, 0.3), { seg: 12 }); k.position.y = h; g.add(k); g.userData.bp = 'hide'; return g; }
/** thin line between 3D points (жіп) */
export function thread(a, b, color = '#555', r = 0.012) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), track(new THREE.MeshBasicMaterial({ color })));
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.userData.bp = 'hide';
  m.set = (A, B) => { const dd = new THREE.Vector3().subVectors(B, A), l = dd.length(); m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(1, l / L, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dd.normalize()); };
  return m;
}
/** step times: S[i] — i-ші қадам басылған уақыт (немесе -100) */
export function steps(ctx, n) {
  const S = new Array(n + 1).fill(null);
  ctx.onStep((i, instant) => { for (let k = 1; k <= i; k++) if (S[k] === null) S[k] = instant ? -100 : ctx.t; });
  S.on = (k, t) => S[k] !== null && t >= S[k];
  S.since = (k, t) => (S[k] === null ? -1 : t - S[k]);
  S.cur = (t) => { let c = 0; for (let k = 1; k <= n; k++) if (S[k] !== null && t >= S[k]) c = k; return c; };
  return S;
}
/** бар подпись (chip) — show/hide + anchor */
export const chip = (ctx, text, color, kind = 'chip', o = {}) => ctx.label(text, Object.assign({ color, kind, anchor: P3() }, o));
export { P3, clamp, lerp, smooth, CPK, gas, speedCtl };

const Yv = new THREE.Vector3(0, 1, 0);
/** arrow3(color, {r, head, hr}) — көлемді вектор-көрсеткі; a.place(from, to) */
export function arrow3(color = '#FFB020', o = {}) {
  const r = o.r ?? 0.09, head = o.head ?? 0.5, hr = o.hr ?? r * 2.6;
  const g = new THREE.Group(); g.userData.bp = 'hide';
  const mt = track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.4, toneMapped: false }));
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14).translate(0, 0.5, 0), mt);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(hr, head, 20).translate(0, head / 2, 0), mt);
  g.add(shaft, cone); g.mat = mt;
  g.place = (a, b) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    g.visible = L > 0.02; if (!g.visible) return g;
    g.position.copy(a); g.quaternion.setFromUnitVectors(Yv, d.clone().normalize());
    const sl = Math.max(L - head, 0.001); shaft.scale.set(1, sl, 1); cone.position.y = sl; cone.scale.setScalar(L < head ? Math.max(0.2, L / head) : 1);
    return g;
  };
  return g;
}
/** balanceScale({arm, h}) — ожаулы таразы: update(angle) — иіндік бұрышы; panL/panR — табақшалар (Group) */
export function balanceScale(o = {}) {
  const arm = o.arm ?? 3.6, H = o.h ?? 4.6, g = new THREE.Group();
  const base = cyl(1.4, 1.6, 0.3, METAL('#4c5560', 0.5), { seg: 36 }); g.add(base);
  const col = cyl(0.12, 0.16, H, METAL('#c6ccd4', 0.28), { seg: 16 }); col.position.y = 0.3; g.add(col);
  const beam = new THREE.Group(); beam.position.y = H + 0.3; g.add(beam);
  const bb = new THREE.Mesh(new THREE.BoxGeometry(arm * 2 + 0.5, 0.2, 0.28), METAL('#d6a64a', 0.3)); bb.castShadow = true; beam.add(bb);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), METAL('#d6a64a', 0.3)); beam.add(hub);
  const pans = [-1, 1].map((sd) => {
    const pg = new THREE.Group(); g.add(pg);
    const disc = cyl(1.35, 1.2, 0.12, METAL('#e9eef5', 0.25), { seg: 40 }); pg.add(disc);
    const th = [thread(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), thread(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), thread(new THREE.Vector3(), new THREE.Vector3(0, 1, 0))];
    th.forEach((t) => g.add(t));
    return { pg, th, sd };
  });
  g.panL = pans[0].pg; g.panR = pans[1].pg; g.panLoadY = 0.12;
  g.update = (ang) => {
    beam.rotation.z = ang;
    pans.forEach(({ pg, th, sd }) => {
      const ex = Math.cos(ang) * arm * sd, ey = g.position.y * 0 + H + 0.3 + Math.sin(ang) * arm * sd;
      pg.position.set(ex, ey - 2.4, 0);
      th.forEach((t, i) => { const zz = (i - 1) * 0.8; t.set(new THREE.Vector3(ex, ey, 0), new THREE.Vector3(ex + zz * 0.0, ey - 2.35 + 0.1, zz)); });
    });
  };
  g.update(0);
  return g;
}

/** glassSphere(r) — шыны шар («үлкейткіш көпіршік») */
export function glassSphere(r, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24), glassMat({ opacity: o.opacity ?? 0.13, color: o.color }));
  m.renderOrder = 5; m.userData.bp = 'fill'; m.userData.bpExtra = circleSegs(r); return m;
}
/** snow(box, n, seed) — түсіп жатқан қар бөлшектері (InstancedMesh, уақыттың таза функциясы) */
export function snow(bx, n = 90, seed = 3) {
  const R = rng(seed), P = Array.from({ length: n }, () => ({ x: R(), y: R(), z: R(), sp: 0.5 + R() * 0.6, ph: R() * 6.28, r: 0.05 + R() * 0.06 }));
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), track(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })), n); im.frustumCulled = false; im.userData.bp = 'hide';
  const m = new THREE.Matrix4();
  im.tick = (t) => {
    P.forEach((p, i) => {
      const H = bx[3] - bx[2], y = bx[3] - ((p.y * H + t * p.sp * 0.9) % H);
      m.makeScale(p.r, p.r, p.r); m.setPosition(bx[0] + p.x * (bx[1] - bx[0]) + 0.25 * Math.sin(t * 0.9 + p.ph), y, bx[4] + p.z * (bx[5] - bx[4])); im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
  };
  im.tick(0); return im;
}
/** ghostify(group, opacity) — көшірмені жарым-жартылай мөлдір ету (жылдамдық іздері) */
export function ghostify(g, op = 0.3) {
  g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = op; o.material.depthWrite = false; o.castShadow = false; track(o.material); } });
  return g;
}
/** followLabel(ctx, id, fn(t) -> V3, idx) — тақырып жапсырмасы қозғалған заттың артынан жүреді */
export function followLabel(ctx, id, fn, idx = 0) {
  ctx.update((dt, t) => {
    const gr = ctx.sides.groups.get(id), p = gr && gr.paths[idx];
    if (!p || !p.label) return;
    const a = fn(t); p.label.anchor.copy(a); if (p.label.bpAnchor) p.label.bpAnchor.copy(a);
  });
}
/** cuLattice — мыс кристалл торы: InstancedMesh, тор түйіндері тербеледі */
export function cuLattice(n, sp, r, color = '#d9894a') {
  const cnt = n * n * n, im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), track(new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.75, clearcoat: 0.6, envMapIntensity: 1.5 })), cnt);
  im.frustumCulled = false; im.castShadow = true; const m = new THREE.Matrix4(), off = (n - 1) * sp / 2;
  im.tick = (t) => {
    let k = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++, k++) {
      const a = k * 1.7; m.makeScale(r, r, r); m.setPosition(i * sp - off + 0.04 * Math.sin(t * 5 + a), j * sp - off + 0.04 * Math.sin(t * 4.3 + a * 1.3), l * sp - off + 0.04 * Math.sin(t * 4.7 + a * 0.7)); im.setMatrixAt(k, m);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  im.tick(0); return im;
}

/** сахнадағы нысандар мен жапсырмалардың шекарасы (қабырға, еден, бет сияқты үлкен нысандар есепке алынбайды) */
function sceneBox(ctx, withTags = true) {
  const box = new THREE.Box3(), b = new THREE.Box3(), sz = new THREE.Vector3();
  ctx.root.updateMatrixWorld(true);
  ctx.root.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.userData.noFit || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); b.getSize(sz);
    if (sz.x > 24 || sz.z > 24 || !isFinite(sz.x)) return;
    box.union(b);
  });
  const add = (p) => box.expandByPoint(p);
  if (withTags) {
    for (const g of ctx.sides.groups.values()) g.paths.forEach((pp) => pp.pts.forEach(add));
    ctx.labels.list.forEach((l) => { if (l.anchor.lengthSq() > 1e-6) add(l.anchor); });
  }
  return box;
}
/** autoFit(ctx) — камера шеңберін сахнадағы нысандар мен жапсырмалардың шекарасына автоматты түрде келтіру (мысалдар) */
export function autoFit(ctx, o = {}) {
  const box = sceneBox(ctx), sz = new THREE.Vector3(), c = new THREE.Vector3();
  box.getCenter(c); box.getSize(sz);
  const hw = Math.max(sz.x / 2 + (o.padX ?? 1.0), 3.0), hh = Math.max(sz.y / 2 * 1.12 + (o.padY ?? 0.8), 2.6);
  const cc = P3(c.x, c.y, 0);
  ctx.focus(cc, Math.max(5, Math.max(hw, hh) * 0.85), { halfW: hw, halfH: hh });
  ctx.f.bp = { center: cc.clone().add(P3(0, 0, 0.4)), halfW: sz.x / 2 + 0.9, halfH: sz.y / 2 + 0.7 };
}
/** fitOrbit(ctx, {polar, az, off, frac}) — теория слайдтары: еркін камера нысандар шекарасына қарай (панельден оңға қалған аймаққа) */
export function fitOrbit(ctx, o = {}) {
  const box = sceneBox(ctx, true), sz = new THREE.Vector3(), c = new THREE.Vector3();
  box.getCenter(c); box.getSize(sz);
  const polar = o.polar ?? 66, az = o.az ?? 12, off = o.off ?? 0.235, D = Math.PI / 180;
  const bw = sz.x * Math.cos(az * D) + sz.z * Math.sin(az * D) + (o.padX ?? 1.0);
  const bh = sz.y * Math.sin(polar * D) + sz.z * Math.cos(polar * D) + (o.padY ?? 1.0);
  const dist = Math.max(bw / (1.2245 * (o.frac ?? 0.47)), bh / (0.689 * (o.vfrac ?? 0.88)));
  ctx.focus(c, Math.max(6, Math.max(sz.x, sz.y) * 0.8));
  ctx.camera(orbitCam({ center: c, dist, polar, azimuth: (t) => az + Math.sin(t * 0.2) * 3, fov: 38, off }));
}
