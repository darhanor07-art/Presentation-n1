/* Мысал 1–2 (7–8 слайд) және Іс 1–4 (12–15 слайд, детектив). Сахна: сынып, көлбеу пюпитр, плиткалар / жазбалар, бір мысық. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { P3, clamp, outB, room, bgDesks, eio } from './stage.js';

const D2R = Math.PI / 180;
const SLOPE = 54 * D2R;
const BW = 12.2, BH = 4.94;

/* пюпитр: сына + көлбеу тақта; local(lx,ly)->әлем нүктесі */
function lectern(ctx, surfTex = 'chalkboard') {
  const R = ctx.root;
  const sh = new THREE.Shape(); [[1.6, 0], [1.6, 1.0], [-2.4, 3.9], [-2.4, 0]].forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const wg = new THREE.ExtrudeGeometry(sh, { depth: BW + 0.8, bevelEnabled: false }); wg.rotateY(-Math.PI / 2); wg.translate((BW + 0.8) / 2, 0, 0);
  const wedge = new THREE.Mesh(wg, kit.mat('wood_light', { repeat: [3, 1], rough: 0.35, tint: '#e7dcff' })); wedge.castShadow = wedge.receiveShadow = true; R.add(wedge);
  const grp = new THREE.Group(); grp.position.set(0, 2.45 + 0.05, -0.4 + 0.1); grp.rotation.x = -SLOPE; R.add(grp);
  const frame = kit.box(BW + 0.7, BH + 0.5, 0.2, kit.mat('wood_dark', { rough: 0.5, repeat: [3, 1] }), { center: true }); frame.position.z = 0.02; grp.add(frame);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), surfTex === 'chalkboard' ? kit.mat('chalkboard', { repeat: [1.4, 1], rough: 0.9, tint: '#cfe8dc' }) : kit.mat(surfTex, { repeat: [1.6, 1], rough: 0.95 })); surf.position.z = 0.125; surf.receiveShadow = true; surf.userData.bp = 'hide'; grp.add(surf);
  grp.updateMatrixWorld(true);
  return { grp, pt: (lx, ly, lz = 0.15) => grp.localToWorld(P3(lx, ly, lz)) };
}

/* spec: {row:[[text, role]…], rowH, t?: {text, at:'t'}, cat, react} */
function problemScene(ctx, spec) {
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([0.6, 2.6, 0], 9.5, { halfW: 7.3, halfH: 3.3 });
  ctx.f.bp = { center: P3(0.0, 2.6, 0.4), halfW: 3.9, halfH: 2.9 };
  ctx.view({ endPolar: 60, turn: 12, endDist: 0.92 });
  const R = ctx.root;
  room(ctx, { board: true, cork: true });
  bgDesks(ctx, [[-14, -3.2, 0.3], [15, -3.4, -0.2]]);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(26, 15).rotateX(-Math.PI / 2), kit.mat('rug', { repeat: [3, 2], rough: 0.9, tint: '#c9b5ee' })); rug.position.set(1, 0.02, 1); rug.receiveShadow = true; rug.userData.bp = 'hide'; R.add(rug);
  const L = lectern(ctx);
  // теңдеу плиткалары
  const row = kit.eqRow(spec.row, { h: spec.rowH || 1.5 });
  const sc = Math.min(1, (BW - 0.9) / row.width);
  row.group.scale.setScalar(sc); row.group.position.set(0, 0.55, 0.14); L.grp.add(row.group);
  row.group.userData.bp = 'fill';
  const rowH = (spec.rowH || 1.5) * sc, hw = row.width * sc / 2 + 0.35, rh = rowH / 2 + 0.3;
  const rc = (cx, cy, w, h) => [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map((p) => L.pt(cx + p[0], cy + p[1], 0.3));
  ctx.side('x', [rc(0, 0.55, hw, rh)], { closed: true, offset: 0, anchors: [L.pt(0, 0.55 + rh + 0.2, 0.3)] });
  ctx.side('q', [rc(0, -1.35, 3.3, 0.65)], { closed: true, offset: 0, kind: 'contour', anchors: [L.pt(0, -1.35 - 1.3, 0.4)] });
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, depthWrite: false }));
  slot.position.set(0, -1.35, 0.14); slot.userData.bp = 'hide'; L.grp.add(slot);
  const qm = kit.tile('?', 'q', { h: 1.0, w: 1.0 }); qm.position.set(0, -1.35, 0.2); L.grp.add(qm);
  // t плиткасы (Мысал 3): t = x² − 2x
  let tt = null;
  if (spec.tdef) {
    const tr = kit.eqRow(spec.tdef, { h: 1.0 }); tt = tr.group; tt.userData.w = tr.width;
    tt.position.set(-BW / 2 + tr.width / 2 + 0.6, -1.35, 0.2); tt.visible = false; L.grp.add(tt);
    ctx.side('t', [[tt.position.clone().applyMatrix4(L.grp.matrixWorld)]], { kind: 'tag' });
    qm.position.x = 3.2;
  }
  // x плиткаларының алмасуы: жарамсыз түбір плиткасы (Мысал 2)
  let bad = null;
  if (spec.bad) { bad = kit.tile(spec.bad, spec.badRole || 'bad', { h: 1.0 }); bad.position.set(spec.tdef ? 3.3 : 0, -1.35, 0.2); bad.userData.bs = spec.tdef ? 0.66 : 1; bad.visible = false; L.grp.add(bad); }
  // мысық
  const c = kit.cat(ctx, spec.cat, { pos: [6.5, 0, 1.9], h: 4.7, fadeTop: true, side: 1 });
  ctx.cats = ctx.cats || [];
  let lastStep = 0, stepT = 0;
  ctx.update((dt, t) => {
    const st = ctx.step();
    if (st !== lastStep) { lastStep = st; stepT = t; }
    const since = t - stepT;
    // тақта «дыхание» және q белгісі
    qm.rotation.y = Math.sin(t * 1.4) * 0.15; qm.position.z = 0.2 + Math.sin(t * 2) * 0.03;
    if (tt) { const rv = ctx.sides.groups.get('t'); const e = rv && rv.revealT >= 0 ? clamp((t - rv.revealT) / 0.5) : 0; tt.visible = e > 0; tt.scale.setScalar(Math.max(0.01, outB(e))); }
    if (spec.flips) { const rv = ctx.sides.groups.get('t'); const e = rv && rv.revealT >= 0 ? clamp((t - rv.revealT - 0.3) / 0.8) : 0; spec.flips.forEach((i, k) => row.tiles[i].userData.flip(eio(clamp(e * 1.4 - k * 0.2)))); }
    if (st === 2 && bad) { bad.visible = since > 0.3; bad.scale.setScalar(Math.max(0.01, outB(clamp((since - 0.3) / 0.5))) * bad.userData.bs); qm.visible = false; } else if (bad) { bad.visible = false; qm.visible = true; }
    spec.react(c, st, since, t, ctx);
    if (st === 0 && ctx.t > 0.6) { const rv = ctx.sides.groups.get('q'); if (rv && rv.revealT >= 0 && c.poseName !== 'think' && c.poseName !== 'point') { c.setPose('point'); } }
  });
  return { c, L };
}

const E = (t, r = 'n', o) => [t, r, o];
const OP = (t) => [t, 'op'];
const reactEx = (end) => (c, st, since) => {
  if (st === 0) { if (c.poseName !== 'idle' && since < 0.1 && c.poseName !== 'point') c.setPose('idle'); c.setFace('default'); }
  else if (st === 1) { c.setPose('think'); c.setFace('think'); }
  else end(c, since);
};
const happyEnd = (c, since) => { c.setPose(since > 0.2 ? 'cheer' : 'think'); c.setFace(since > 0.2 ? 'happy' : 'think'); c.hop = since > 0.2 && since < 2.4; };
const hintEnd = (c, since) => { c.setPose('think'); c.setFace(since > 0.4 ? 'think' : 'default'); c.hop = false; };

/* ───── Іс (детектив): күдікті шешім тақтада 5 қағаз-жазба түрінде ───── */
function caseScene(ctx, spec) {
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([0.6, 2.6, 0], 9.5, { halfW: 7.3, halfH: 3.3 });
  ctx.f.bp = { center: P3(0.0, 2.6, 0.4), halfW: 3.9, halfH: 2.9 };
  ctx.view({ endPolar: 60, turn: 12, endDist: 0.92 });
  const R = ctx.root;
  room(ctx, { board: true, cork: true });
  bgDesks(ctx, [[-14, -3.2, 0.3], [15, -3.4, -0.2]]);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(26, 15).rotateX(-Math.PI / 2), kit.mat('rug', { repeat: [3, 2], rough: 0.9, tint: '#c9b5ee' })); rug.position.set(1, 0.02, 1); rug.receiveShadow = true; rug.userData.bp = 'hide'; R.add(rug);
  const L = lectern(ctx, 'corkboard');
  const NX = -0.7, NW = 9.0, NH = 0.78, Y0 = 1.9, DY = 0.92;
  const pinM = new THREE.MeshStandardMaterial({ color: '#d92f2f', roughness: 0.3 }), strM = new THREE.MeshStandardMaterial({ color: '#c8202a', roughness: 0.6 });
  const notes = spec.lines.map((ln, i) => {
    const n = kit.tile(ln, 'n', { h: NH, w: NW, px: 128 }); n.position.set(NX, Y0 - i * DY, 0.17); n.rotation.z = (i % 2 ? 0.012 : -0.012); L.grp.add(n);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), pinM); pin.position.set(NX - NW / 2 - 0.35, Y0 - i * DY, 0.28); L.grp.add(pin);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 6).rotateZ(Math.PI / 2), strM); st.position.set(NX - NW / 2 - 0.18, Y0 - i * DY, 0.22); L.grp.add(st);
    return n;
  });
  const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, DY * 4, 6), strM); sl.position.set(NX - NW / 2 - 0.35, Y0 - DY * 2, 0.24); L.grp.add(sl);
  const lx = NX - NW / 2 - 0.55, rx = NX + NW / 2 + 0.2;
  const rc = (cx, cy, w, h) => [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map((p) => L.pt(cx + p[0], cy + p[1], 0.3));
  ctx.side('x', [rc(NX, Y0 - DY * 2, NW / 2 + 0.3, DY * 2 + 0.55)], { closed: true, offset: 0, anchors: [L.pt(NX, Y0 + 0.75, 0.3)] });
  ctx.side('q', [rc(5.3, Y0 - DY * 2, 0.62, 1.3)], { closed: true, offset: 0, kind: 'contour', anchors: [L.pt(5.3, Y0 - DY * 2 - 1.75, 0.4)] });
  const qm = kit.tile('?', 'q', { h: 1.0, w: 1.0 }); qm.position.set(5.3, Y0 - DY * 2, 0.2); L.grp.add(qm);
  // ұлғайтқыш әйнек (3D): жазбаларды баяу сканерлейді, ештеңені белгілемейді
  const lensG = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 10, 28), new THREE.MeshStandardMaterial({ color: '#E2B04A', roughness: 0.3, metalness: 0.5 })); lensG.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), new THREE.MeshBasicMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.16, depthWrite: false })); lensG.add(glass);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#7a4b2a', roughness: 0.6 })); hd.position.set(0.62, -0.62, 0); hd.rotation.z = Math.PI / 4; lensG.add(hd);
  lensG.userData.bp = 'hide'; ring.userData.bp = 'hide'; hd.userData.bp = 'hide'; lensG.position.z = 0.55; L.grp.add(lensG);
  const c = kit.cat(ctx, spec.cat, { pos: [6.5, 0, 1.9], h: 4.7, fadeTop: true, side: 1 }); c.setPose('lens');
  let lastStep = 0;
  ctx.update((dt, t) => {
    const st = ctx.step(); if (st !== lastStep) lastStep = st;
    qm.rotation.y = Math.sin(t * 1.4) * 0.15;
    const u = (t / 11) % 1, pp = u < 0.5 ? u * 2 : 2 - u * 2;   // тұрақты жылдамдық, ілмек: ешбір жолда тоқтамайды
    lensG.position.x = NX + Math.sin(t * 0.5) * 2.2; lensG.position.y = Y0 + 0.35 - pp * (DY * 4 + 0.7);
    c.setPose(st === 0 ? 'lens' : 'think'); c.setFace(st === 0 ? 'default' : 'think');
  });
  return { c, L };
}
const C = (cat) => (ctx) => caseScene(ctx, { cat, lines: ctx.problem.case });
export const EXAMPLE_SCENES = {
  1: (ctx) => problemScene(ctx, { cat: 1, row: [E('x⁴', 'x'), OP('+'), E('2x²', 'x'), OP('−'), E('3'), OP('='), E('0')], bad: 't₂ = −3 < 0 — жарамайды!',
    react: reactEx((c, since) => { if (since < 2.6) { c.setPose('shock'); c.setFace('shock'); c.sweat = 1; } else { c.sweat = 0; happyEnd(c, since - 2.4 + 0.3); } }) }),
  2: (ctx) => problemScene(ctx, { cat: 2, rowH: 1.2, tdef: [['t', 't'], ['=', 'op'], ['x', 'x'], ['−', 'op'], ['1', 'n']], flips: [0, 2], bad: 't₂ = −1 — жарайды!', badRole: 'ok',
    row: [E('(x − 1)²', 'x', { back: 't²', backRole: 't' }), OP('−'), E('2(x − 1)', 'x', { back: '2t', backRole: 't' }), OP('−'), E('3'), OP('='), E('0')],
    react: reactEx((c, since) => { if (since < 1.6) { c.setPose('shock'); c.setFace('shock'); c.sweat = 1; } else { c.sweat = 0; happyEnd(c, since - 1.4 + 0.3); } }) }),
};
export const PROBLEM_SCENES = { 1: C(0), 2: C(1), 3: C(2), 4: C(3) };
