/* Мысал 1–3 (7–9 слайд) және Есеп 1–4 (12–15 слайд). Сахна: сынып, көлбеу пюпитрдегі теңдеу-плиткалар, бір мысық. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { P3, clamp, outB, room, bgDesks, eio } from './stage.js';

const D2R = Math.PI / 180;
const SLOPE = 54 * D2R;
const BW = 12.2, BH = 4.94;

/* пюпитр: сына + көлбеу тақта; local(lx,ly)->әлем нүктесі */
function lectern(ctx) {
  const R = ctx.root;
  const sh = new THREE.Shape(); [[1.6, 0], [1.6, 1.0], [-2.4, 3.9], [-2.4, 0]].forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const wg = new THREE.ExtrudeGeometry(sh, { depth: BW + 0.8, bevelEnabled: false }); wg.rotateY(-Math.PI / 2); wg.translate((BW + 0.8) / 2, 0, 0);
  const wedge = new THREE.Mesh(wg, kit.mat('wood_light', { repeat: [3, 1], rough: 0.35, tint: '#e7dcff' })); wedge.castShadow = wedge.receiveShadow = true; R.add(wedge);
  const grp = new THREE.Group(); grp.position.set(0, 2.45 + 0.05, -0.4 + 0.1); grp.rotation.x = -SLOPE; R.add(grp);
  const frame = kit.box(BW + 0.7, BH + 0.5, 0.2, kit.mat('wood_dark', { rough: 0.5, repeat: [3, 1] }), { center: true }); frame.position.z = 0.02; grp.add(frame);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), kit.mat('chalkboard', { repeat: [1.4, 1], rough: 0.9, tint: '#cfe8dc' })); surf.position.z = 0.125; surf.receiveShadow = true; surf.userData.bp = 'hide'; grp.add(surf);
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
    tt = kit.tile(spec.tdef, 't', { h: 1.0 }); tt.position.set(-BW / 2 + tt.userData.w / 2 + 0.6, -1.35, 0.2); tt.visible = false; L.grp.add(tt);
    ctx.side('t', [[tt.position.clone().applyMatrix4(L.grp.matrixWorld)]], { kind: 'tag' });
    qm.position.x = 3.2;
  }
  // x плиткаларының алмасуы: жарамсыз түбір плиткасы (Мысал 2)
  let bad = null;
  if (spec.bad) { bad = kit.tile(spec.bad, 'bad', { h: 1.0 }); bad.position.set(0, -1.35, 0.2); bad.visible = false; L.grp.add(bad); }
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
    if (st === 2 && bad) { bad.visible = since > 0.3; bad.scale.setScalar(Math.max(0.01, outB(clamp((since - 0.3) / 0.5)))); qm.visible = false; } else if (bad) { bad.visible = false; qm.visible = true; }
    spec.react(c, st, since, t, ctx);
    if (st === 0 && ctx.t > 0.6) { const rv = ctx.sides.groups.get('q'); if (rv && rv.revealT >= 0 && c.poseName !== 'think' && c.poseName !== 'point') { c.setPose('point'); } }
  });
  return { c, L };
}

const E = (t, r = 'n') => [t, r];
const OP = (t) => [t, 'op'];
const reactEx = (end) => (c, st, since) => {
  if (st === 0) { if (c.poseName !== 'idle' && since < 0.1 && c.poseName !== 'point') c.setPose('idle'); c.setFace('default'); }
  else if (st === 1) { c.setPose('think'); c.setFace('think'); }
  else end(c, since);
};
const happyEnd = (c, since) => { c.setPose(since > 0.2 ? 'cheer' : 'think'); c.setFace(since > 0.2 ? 'happy' : 'think'); c.hop = since > 0.2 && since < 2.4; };
const hintEnd = (c, since) => { c.setPose('think'); c.setFace(since > 0.4 ? 'think' : 'default'); c.hop = false; };

export const EXAMPLE_SCENES = {
  1: (ctx) => problemScene(ctx, { cat: 0, row: [E('x⁴', 'x'), OP('−'), E('5x²', 'x'), OP('+'), E('4'), OP('='), E('0')], react: reactEx(happyEnd) }),
  2: (ctx) => problemScene(ctx, { cat: 1, row: [E('x⁴', 'x'), OP('+'), E('2x²', 'x'), OP('−'), E('3'), OP('='), E('0')], bad: 't₂ = −3 < 0 — жарамайды!',
    react: reactEx((c, since) => { if (since < 2.6) { c.setPose('shock'); c.setFace('shock'); c.sweat = 1; } else { c.sweat = 0; happyEnd(c, since - 2.4 + 0.3); } }) }),
  3: (ctx) => problemScene(ctx, { cat: 2, rowH: 1.2, tdef: 't = x² − 2x', row: [E('(x² − 2x)²', 'x'), OP('−'), E('2(x² − 2x)', 'x'), OP('−'), E('3'), OP('='), E('0')], react: reactEx(happyEnd) }),
};
export const PROBLEM_SCENES = {
  1: (ctx) => problemScene(ctx, { cat: 0, row: [E('x⁴', 'x'), OP('−'), E('10x²', 'x'), OP('+'), E('9'), OP('='), E('0')], react: reactEx(hintEnd) }),
  2: (ctx) => problemScene(ctx, { cat: 1, row: [E('x⁴', 'x'), OP('+'), E('3x²', 'x'), OP('−'), E('4'), OP('='), E('0')], react: reactEx(hintEnd) }),
  3: (ctx) => problemScene(ctx, { cat: 2, rowH: 1.2, row: [E('(x² + x)²', 'x'), OP('−'), E('8(x² + x)', 'x'), OP('+'), E('12'), OP('='), E('0')], react: reactEx(hintEnd) }),
  4: (ctx) => problemScene(ctx, { cat: 3, rowH: 1.2, row: [E('(2x − 1)²', 'x'), OP('−'), E('5(2x − 1)', 'x'), OP('+'), E('4'), OP('='), E('0')], react: reactEx(hintEnd) }),
};
