/* Теория слайдтары (16): мәтін әр шертуге бір жол; сахналар — уақыттың таза функциялары (Math.random жоқ).
   Формулалық карталар — cards.js; 40-слайд — формулалар жинағы. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { cardLines, GRID, miniCard, qBox, fBox, bList } from './cards.js';
import { PALETTE } from '../data/problems.js';

const { mat: M, clamp, lerp, smooth, steps, chip, stage, gas, glassBox, glassCyl, beaker, thermometer, gauge, molModel, speedCtl, phaseOf, arrow3, METAL, rng } = kit;
const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EK = '‹ov:E›‹sb:к›';
const V = '‹ov:v›';
const outB = (x) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const pop = (o, since, dur = 0.7) => { const k = since < 0 ? 0 : clamp(since / dur); o.visible = k > 0.001; o.scale.setScalar(Math.max(0.001, outB(k))); };
const camTo = (ctx, c, dist, polar = 66, az = 14, extra = {}) => { ctx.fitFree = Object.assign({ polar, az, off: 0.225, frac: 0.5 }, extra); };
const T = (n, d) => d;
const kw = (t) => ({ t });

export const THEORY = {};

/* ───────── 1. Молекулалық физика ───────── */
THEORY[1] = {
  title: 'Молекулалық физика', kicker: '', noH2: true, fit: [48, 46, 44, 42, 40], cls: 'wide',
  lines: [
    kw('{k:Молекулалық физика} — жылулық құбылыстарды қарастыратын физика бөлімі.'),
    kw('Жылулық құбылыстар: {a:температураның өзгеруі} мен {a:фазалық ауысу}.'),
    { html: '<div class="br"><b>Термодинамика</b> — ішкі құрылымын ескермей, тек энергия түрленулерін зерттейді.</div>', cls: 'brw' },
    { html: '<div class="br b2"><b>МКТ</b> — зат атомдар мен молекулалардан тұрады деген болжамға сүйенеді.</div>', cls: 'brw' },
  ],
  build(ctx) {
    ctx.focus([0, 1.8, 0], 13); stage(ctx, { sky: 'blue', w: 34, d: 12 });
    const R = ctx.root, S = steps(ctx, 4), r = 1.5, h = 3.7, X = [-4.7, 0, 4.7];
    const ice = [kit.mat('#d8f1ff', { transparent: true, opacity: 0.42, rough: 0.1 })];
    const b0 = beaker(r, h, 0.001), b1 = beaker(r, h, 2.1, '#4aa8e8'), b2 = beaker(r, h, 0.001);
    [b0, b1, b2].forEach((b, i) => { b.position.set(X[i], 0, 0); R.add(b); });
    const blk = kit.box(2.0, 1.55, 2.0, ice[0]); blk.position.set(X[0], 0.14, 0); blk.userData.bp = 'hide'; blk.castShadow = false; R.add(blk);
    const mk = (i, sp, n, y1, spd, s = 0.17) => { const g = gas({ species: sp, n, s, seed: 5 + i, speed: spd, tumble: spd > 1 ? 1 : 0.3, box: [X[i] - 1.15, X[i] + 1.15, 0.3, y1, -1.15, 1.15] }); R.add(g.group); return g; };
    const g0 = mk(0, 'H2O', 30, 1.65, 0.09), g1 = mk(1, 'H2O', 30, 2.1, 0.75), g2 = mk(2, 'H2O', 18, 3.5, 2.7);
    const burner = kit.bunsen(X[2], 0, () => 1, { big: 1 }); burner.position.set(X[2], -0.02, 0); burner.scale.setScalar(0.9); burner.visible = false; R.add(burner);
    const lab = [['0 °C · мұз', '#7ad3ff'], ['+50 °C · су', '#4aa8e8'], ['100 °C · бу', '#ff8a4a']].map(([t, c], i) => { const l = chip(ctx, t, c); l.anchor.set(X[i], 4.6, 0); return l; });
    const ar = arrow3('#ff7a3d', { r: 0.09, head: 0.55, hr: 0.28 }); ar.place(P3(-5.2, 6.0, 0), P3(5.4, 6.0, 0)); ar.visible = false; R.add(ar);
    const lT = chip(ctx, 'T ↑  молекулалар жылдамдығы ↑', '#ff7a3d'); lT.anchor.set(0, 6.9, 0);
    ctx.update((dt, t) => {
      g0.update(t); g1.update(t); g2.update(t);
      burner.tick(t); burner.visible = S.on(2, t);
      lab.forEach((l, i) => { if (S.on(2, t)) l.show(t); else l.hide(); });
      ar.visible = S.on(2, t); if (S.on(2, t)) lT.show(t); else lT.hide();
    });
    camTo(ctx, [0, 2.2, 0], 22.5, 66, 12);
  },
};

/* ───────── 2. МКТ қағидалары ───────── */
THEORY[2] = {
  title: 'МКТ-ның негізгі қағидалары', kicker: 'ТЕОРИЯ',
  lines: [
    { t: 'Барлық дене {k:атомдардан} тұрады.', num: true },
    { t: 'Атомдар {k:үздіксіз} және {k:ретсіз} қозғалады.', num: true },
    { t: 'Атомдар бір-біріне {a:тартылады}, ал өте жақын қашықтықта {a:тебіледі}.', num: true },
  ],
  build(ctx) {
    ctx.focus([1.2, 1.8, 0], 13); stage(ctx, { sky: 'mint', w: 34, d: 12, wallTint: '#e5f3ea' });
    const R = ctx.root, S = steps(ctx, 3), sc = speedCtl(0);
    ctx.onStep((i, inst) => { if (i === 2) sc.set(inst ? -100 : ctx.t, 1.8, 1.2); });
    const bx = glassBox(5.6, 3.9, 3.4); bx.position.set(-3.9, 0, 0); R.add(bx);
    const g = gas({ species: ['He', 'Ne', 'Ar', 'H2', 'O2', 'N2'], n: 24, s: 0.2, seed: 9, phase: sc, box: [-6.6, -1.2, 0.2, 3.6, -1.5, 1.5] }); R.add(g.group);
    const A = kit.sphere(0.8, M('#3da5ff', { rough: 0.25, phys: { clearcoat: 1 } }), { seg: 28 }), B = kit.sphere(0.8, M('#ff7a3d', { rough: 0.25, phys: { clearcoat: 1 } }), { seg: 28 });
    const pair = new THREE.Group(); pair.position.set(4.8, 1.7, 0); R.add(pair); pair.add(A, B);
    const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 70 }, (_, i) => P3(i / 69, Math.sin(i * 0.9) * 0.22, Math.cos(i * 0.9) * 0.22))), 120, 0.05, 6), METAL('#aab3bf', 0.3)); sp.castShadow = true; pair.add(sp);
    const ped = kit.disk(3.6, 0.14); ped.position.set(4.8, 0, 0); R.add(ped);
    const att = [arrow3('#7BE15A', { r: 0.1, head: 0.5 }), arrow3('#7BE15A', { r: 0.1, head: 0.5 })], rep = [arrow3('#FF5A5F', { r: 0.1, head: 0.5 }), arrow3('#FF5A5F', { r: 0.1, head: 0.5 })];
    [...att, ...rep].forEach((a) => { a.visible = false; R.add(a); });
    const lF = chip(ctx, '', '#7BE15A'), lg = chip(ctx, 'атомдар', '#29C5F6'), lm = chip(ctx, 'ретсіз қозғалыс', '#FFB020');
    lg.anchor.set(-3.9, 4.6, 0); lm.anchor.set(-3.9, 5.5, 0);
    let st = '';
    ctx.update((dt, t) => {
      g.update(t); g.group.visible = S.on(1, t); bx.visible = S.on(1, t);
      if (S.on(1, t)) lg.show(t); else lg.hide(); if (S.on(2, t)) lm.show(t); else lm.hide();
      const on3 = S.on(3, t), k = S.since(3, t);
      pair.visible = ped.visible = on3; pair.scale.setScalar(on3 ? outB(clamp(k / 0.7)) : 0.001);
      const d = 3.0 + 1.1 * Math.sin(t * 1.7), x0 = -d / 2, x1 = d / 2;
      A.position.x = x0; B.position.x = x1; sp.position.x = x0 + 0.8; sp.scale.x = Math.max(0.05, d - 1.6);
      const f = d - 3.0, a = Math.abs(f) * 0.9 + 0.35;
      const wa = pair.position.x;
      att.forEach((o, i) => { o.visible = on3 && f > 0.15; if (!o.visible) return; const xs = wa + (i ? x1 : x0); o.place(P3(xs, 3.1, 0), P3(xs + (i ? -a : a), 3.1, 0)); });
      rep.forEach((o, i) => { o.visible = on3 && f < -0.15; if (!o.visible) return; const xs = wa + (i ? x1 : x0); o.place(P3(xs, 3.1, 0), P3(xs + (i ? a : -a), 3.1, 0)); });
      const s2 = f > 0.15 ? 'тартылу' : f < -0.15 ? 'тебілу' : '';
      if (s2 !== st) { st = s2; if (s2) { lF.set(s2); lF.el.style.setProperty('--c', f > 0 ? '#7BE15A' : '#FF5A5F'); } }
      if (on3 && s2) lF.show(t); else lF.hide(); lF.anchor.set(wa, 4.2, 0);
    });
    camTo(ctx, [0.9, 1.9, 0], 24, 66, 12);
  },
};

/* ───────── 3. Атом және молекула ───────── */
THEORY[3] = {
  title: 'Атом және молекула', kicker: 'ТЕОРИЯ',
  lines: [
    kw('{k:Атом} — дененің бөлінбейтін ең ұсақ бөлшегі.'),
    kw('{k:Молекула} — заттың химиялық қасиетіне ие ең кіші бөлігі.'),
    kw('Мысалы: H₂O, O₂, CO₂ — молекулалар; He — бір атомды газ.'),
  ],
  build(ctx) {
    ctx.focus([1.0, 1.8, 0], 13); stage(ctx, { sky: 'peach', w: 36, d: 12, wallTint: '#f6e8d9' });
    const R = ctx.root, S = steps(ctx, 3);
    const defs = [['He', -6.2, 'He · атом', '#b88cff', 1], ['H2O', -2.6, 'H₂O', '#ff6a4d', 2], ['O2', 1.6, 'O₂', '#ee2d2b', 2], ['CO2', 6.4, 'CO₂', '#b4bcc8', 2]];
    const items = defs.map(([nm, x, tx, c, st]) => {
      const m = molModel(nm, { s: 0.95 }); m.position.set(x, 2.4, 0); R.add(m);
      const d = kit.disk(1.5, 0.16); d.position.set(x, 0, 0); R.add(d);
      const l = chip(ctx, tx, c); l.anchor.set(x, 4.6, 0);
      return { m, l, st, x, d };
    });
    ctx.update((dt, t) => {
      items.forEach((it, i) => {
        const k = S.since(it.st, t); pop(it.m, k); it.d.visible = k >= 0; it.m.position.y = 2.4 + 0.18 * Math.sin(t * 1.3 + i); it.m.spin(t + i * 2, 0.55);
        if (k > 0.5) it.l.show(t); else it.l.hide();
      });
    });
    camTo(ctx, [1.0, 2.4, 0], 25, 66, 12);
  },
};

/* ───────── 4. Диффузия ───────── */
THEORY[4] = {
  title: 'Диффузия', kicker: 'ТЕОРИЯ',
  lines: [
    kw('{k:Диффузия} — бір заттың молекулаларының екінші заттың молекулалары арасына еніп кетуі.'),
    kw('Молекулалар ретсіз қозғалатындықтан, заттар өздігінен {a:араласады}.'),
  ],
  build(ctx) {
    ctx.focus([0.8, 1.8, 0], 13); stage(ctx, { sky: 'lilac', w: 34, d: 12, wallTint: '#ece6f6' });
    const R = ctx.root, S = steps(ctx, 2), W = 9.4, D = 3.6;
    const bx = glassBox(W, 3.8, D); R.add(bx);
    const part = kit.box(0.14, 3.7, D - 0.1, kit.mat('#9db1c9', { transparent: true, opacity: 0.55, rough: 0.2 })); part.position.set(0, 0.04, 0); part.castShadow = false; R.add(part);
    const x0 = -W / 2 + 0.1, x1 = W / 2 - 0.1;
    const e = (t) => (S[1] === null ? 0 : smooth((t - S[1] - 0.9) / 3.2));
    const gl = gas({ species: 'X', n: 36, s: 0.22, seed: 21, color: '#3da5ff', speed: 1.7, box: (t) => [x0, lerp(-0.15, x1, e(t)), 0.3, 3.5, -D / 2 + 0.1, D / 2 - 0.1] });
    const gr = gas({ species: 'Y', n: 36, s: 0.22, seed: 22, color: '#ff6a4d', speed: 1.7, box: (t) => [lerp(0.15, x0, e(t)), x1, 0.3, 3.5, -D / 2 + 0.1, D / 2 - 0.1] });
    R.add(gl.group, gr.group);
    const l1 = chip(ctx, 'Зат 1', '#3da5ff'), l2 = chip(ctx, 'Зат 2', '#ff6a4d'), l3 = chip(ctx, 'диффузия', '#FFB020');
    l1.anchor.set(-2.4, 4.9, 0); l2.anchor.set(2.4, 4.9, 0); l3.anchor.set(0, 5.9, 0);
    ctx.update((dt, t) => {
      gl.update(t); gr.update(t);
      part.position.y = 0.04 + 3.9 * smooth((S[1] === null ? 0 : t - S[1]) / 1.4);
      l1.show(t); l2.show(t); if (S.on(1, t) && e(t) > 0.3) l3.show(t); else l3.hide();
    });
    camTo(ctx, [0, 2.0, 0], 24, 64, 10);
  },
};

/* ───────── 5. Броундық қозғалыс ───────── */
THEORY[5] = {
  title: 'Броундық қозғалыс', kicker: 'ТЕОРИЯ',
  lines: [
    kw('{k:Броундық қозғалыс} — сұйықта немесе газда қалқып жүрген өте ұсақ қатты бөлшектің молекулалар соққысынан бейберекет қозғалуы.'),
    kw('Бөлшек көрінеді, ал соққы беретін {a:молекулалар көрінбейді}.'),
  ],
  build(ctx) {
    ctx.focus([0.6, 2.0, 0], 13); stage(ctx, { sky: 'sea', w: 34, d: 12, wallTint: '#dff0f6' });
    const R = ctx.root, S = steps(ctx, 2), W = 8.0, H = 5.0, D = 3.2;
    const bx = glassBox(W, H, D); R.add(bx);
    const g = gas({ species: 'He', n: 130, s: 0.085, seed: 33, color: '#7aa8d8', speed: 3.4, box: [-W / 2 + 0.1, W / 2 - 0.1, 0.2, H - 0.1, -D / 2 + 0.1, D / 2 - 0.1] }); R.add(g.group);
    const gm = new THREE.IcosahedronGeometry(0.55, 3), pa = gm.attributes.position, rg = rng(4);
    for (let i = 0; i < pa.count; i++) { const k = 1 + 0.06 * (rg() - 0.5); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k, pa.getZ(i) * k); }
    gm.computeVertexNormals();
    const pollen = new THREE.Mesh(gm, kit.mat('#f1d46b', { rough: 0.55, phys: { sheen: 0.6, clearcoat: 0.3 } })); pollen.castShadow = true; R.add(pollen);
    // бейберекет жол: көптеген жиіліктердің қосындысы (таза функция), қабырғадан қайтарылады
    const wk = Array.from({ length: 9 }, (_, i) => ({ f: 1.1 + i * 0.93 + rg(), p: rg() * 6.28, a: 1 / (1 + i * 0.35), q: rg() * 6.28, b: rg() * 6.28 }));
    const rw = (t) => { let x = 0, y = 0, z = 0; wk.forEach((w, i) => { x += w.a * Math.sin(w.f * t * 0.9 + w.p); y += w.a * Math.sin(w.f * t * 1.1 + w.q); z += 0.4 * w.a * Math.sin(w.f * t + w.b); }); return P3(clamp(x * 0.72, -3.2, 3.2), 2.5 + clamp(y * 0.55, -1.9, 1.9), clamp(z * 0.4, -1.0, 1.0)); };
    const N = 520, TT = 46, pts = Array.from({ length: N }, (_, i) => rw(i / (N - 1) * TT));
    const trail = kit.trailLine(pts, '#ff7a3d', { width: 4, glow: 10 }); R.add(trail);
    const l1 = chip(ctx, 'тозаң бөлшегі', '#f1d46b'), l2 = chip(ctx, 'молекулалар', '#7aa8d8'), l3 = chip(ctx, 'траектория', '#ff7a3d');
    ctx.update((dt, t) => {
      g.update(t); const p = clamp(t / TT); trail.set(p);
      const q = rw(Math.min(t, TT)); pollen.position.copy(q); pollen.rotation.set(t * 0.7, t * 0.5, 0);
      l1.anchor.set(q.x + 1.4, q.y + 0.9, q.z); l1.show(t);
      l2.anchor.set(-2.8, 5.4, 0); l3.anchor.set(2.8, 5.4, 0);
      if (S.on(2, t)) l2.show(t); else l2.hide(); if (t > 5) l3.show(t); else l3.hide();
    });
    camTo(ctx, [0.2, 2.5, 0], 23, 66, 10);
  },
};

/* ───────── 6. Зат мөлшері ───────── */
THEORY[6] = {
  title: 'Зат мөлшері', kicker: 'ФОРМУЛА', cls: 'cards', fit: [44, 42, 40, 38, 36],
  lines: [
    kw('{k:Зат мөлшері} ν — бөлшектер санының өлшемі: 1 моль = {a:6,02·10²³} бөлшек.'),
    ...cardLines('nu'),
  ],
  build(ctx) {
    ctx.focus([2.0, 1.8, 0], 12); stage(ctx, { sky: 'sun', w: 34, d: 12, wallTint: '#f7ecd0' });
    const R = ctx.root, S = steps(ctx, 4);
    const fk = kit.flask(2.1, 0.55, 1.3); fk.position.set(0, 0.0, 0); R.add(fk);
    const st = kit.disk(1.6, 0.14, '#9aa5b3'); R.add(st);
    const g = gas({ species: 'H2', n: 40, s: 0.17, seed: 7, speed: 1.9, box: [-1.7, 1.7, 0.35, 3.6, -1.7, 1.7] }); R.add(g.group);
    const c1 = chip(ctx, '1 моль', '#FFB020'), c2 = chip(ctx, 'N = 6,02·10²³', '#29C5F6'), c3 = chip(ctx, 'ν = N : Nₐ', '#7BE15A');
    c1.anchor.set(0, 6.3, 0); c2.anchor.set(0, 7.5, 0); c3.anchor.set(4.2, 3.0, 0);
    ctx.update((dt, t) => { g.update(t); if (S.on(1, t)) c1.show(t); else c1.hide(); if (S.on(2, t)) c2.show(t); else c2.hide(); if (S.on(3, t)) c3.show(t); else c3.hide(); });
    camTo(ctx, [0.2, 3.1, 0], 17, 68, 12, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 7. Мольдік масса ───────── */
const SUBST = [['H₂', 'H2', 2, '#f6f8fb'], ['He', 'He', 4, '#b88cff'], ['H₂O', 'H2O', 18, '#ee6a55'], ['O₂', 'O2', 32, '#ee2d2b']];
THEORY[7] = {
  title: 'Мольдік масса және масса', kicker: 'ФОРМУЛА', cls: 'cards', fit: [44, 42, 40, 38, 36],
  lines: [...cardLines('M'), ...cardLines('m')],
  build(ctx) {
    ctx.focus([2.0, 3.0, 0], 12); stage(ctx, { sky: 'blue', w: 34, d: 12 });
    const R = ctx.root, S = steps(ctx, 6);
    const bal = kit.balanceScale({ arm: 3.8, h: 4.4 }); R.add(bal);
    const vials = SUBST.map(([lbl, sp, m, c], i) => {
      const grp = new THREE.Group(); const gl = glassCyl(0.8, 1.7, { opacity: 0.2 }); grp.add(gl);
      const gg = gas({ species: sp, n: 6, s: 0.14, seed: 3 + i, speed: 1.2, box: [-0.55, 0.55, 0.2, 1.5, -0.55, 0.55] }); grp.add(gg.group);
      R.add(grp); return { grp, gg, lbl, m };
    });
    const wt = kit.weight(0.75, 0.5); R.add(wt);
    const lab = chip(ctx, '', '#FFB020'); lab.el.style.setProperty('--c', '#FFB020');
    let shown = -1;
    ctx.update((dt, t) => {
      const cs = S.cur(t), k = cs === 0 ? 0 : Math.min(3, cs - 1), ts = cs === 0 ? -100 : S[Math.min(cs, 4)], since = t - ts;
      const pm = k === 0 ? SUBST[0][2] : SUBST[k - 1][2], nm = SUBST[k][2];
      const L = lerp(pm, nm, smooth(since / 0.5)), Rm = lerp(pm, nm, smooth((since - 1.0) / 0.8));
      bal.update(clamp((L - Rm) * 0.012, -0.25, 0.25));
      vials.forEach((v, i) => { v.grp.visible = i === k; v.gg.update(t); });
      const pl = bal.panL.position, pr = bal.panR.position;
      vials[k].grp.position.set(pl.x, pl.y + 0.08, 0);
      wt.position.set(pr.x, pr.y + 0.06, 0); wt.scale.set(1, 0.35 + Rm / 32 * 2.2, 1);
      if (cs >= 1) { if (shown !== k) { shown = k; lab.set(`${SUBST[k][0]} · 1 моль: M = ${SUBST[k][2]} г/моль`); } lab.show(t); } else lab.hide();
      lab.anchor.set(0, 8.6, 0);
    });
    camTo(ctx, [0, 4.0, 0], 21, 70, 10, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 11. Концентрация ───────── */
THEORY[11] = {
  title: 'Молекулалар концентрациясы', kicker: 'ФОРМУЛА', cls: 'cards', fit: [44, 42, 40, 38, 36],
  lines: [kw('{k:Концентрация} — көлем бірлігіндегі молекулалар саны.'), ...cardLines('n')],
  build(ctx) {
    ctx.focus([1.8, 1.8, 0], 12); stage(ctx, { sky: 'mint', w: 34, d: 12, wallTint: '#e5f3ea' });
    const R = ctx.root, S = steps(ctx, 4), a = 3.6;
    const mkC = (x, n, seed) => { const b = glassBox(a, a, a); b.position.set(x, 0.0, 0); R.add(b); const g = gas({ species: 'He', n, s: 0.2, seed, speed: 1.7, box: [x - a / 2 + 0.05, x + a / 2 - 0.05, 0.25, a - 0.05, -a / 2 + 0.05, a / 2 - 0.05] }); R.add(g.group); return g; };
    const g1 = mkC(-3.0, 9, 14), g2 = mkC(3.0, 40, 15);
    const l1 = chip(ctx, 'n₁ — сирек', '#29C5F6'), l2 = chip(ctx, 'n₂ — тығыз', '#FF5A5F'), l3 = chip(ctx, 'V₁ = V₂', '#FFB020');
    l1.anchor.set(-3.0, 4.7, 0); l2.anchor.set(3.0, 4.7, 0); l3.anchor.set(0, 6.0, 0);
    ctx.update((dt, t) => { g1.update(t); g2.update(t); if (S.on(1, t)) { l1.show(t); l2.show(t); } else { l1.hide(); l2.hide(); } if (S.on(2, t)) l3.show(t); else l3.hide(); });
    camTo(ctx, [0, 2.0, 0], 19, 66, 10, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 14. Термодинамикалық параметрлер ───────── */
const frow = `<div class="frow"><div class="fqb"><b>p</b> → Қысым → [Па]</div><div class="fqb"><b>V</b> → Көлем → [м³]</div><div class="fqb"><b>T</b> → Температура → [К]</div></div>`;
THEORY[14] = {
  title: 'Термодинамикалық параметрлер', kicker: 'ТЕОРИЯ', cls: 'cards', fit: [44, 42, 40, 38, 36],
  lines: [
    kw('Газдың күйін үш параметр сипаттайды: {a:p}, {a:V}, {a:T}.'),
    { html: frow, cls: 'cf' },
    kw('{k:Температура} — молекулалардың хаосты қозғалысының орташа кинетикалық энергиясының өлшемі.'),
    kw('{k:Термометр} — температураны өлшейтін аспап.'),
  ],
  build(ctx) {
    ctx.focus([1.6, 2.0, 0], 12); stage(ctx, { sky: 'blue', w: 34, d: 12 });
    const S = steps(ctx, 4);
    const Tk = (t) => { const k = S[3] === null ? 0 : smooth((t - S[3] - 0.4) / 5); return lerp(150, 400, k); };
    const hh = (t) => 2.6;
    const rig = kit.pvt(ctx, { x: -0.4, T: Tk, h: hh, Tref: 275, href: 2.6, pRef: 1.0, gaugeMax: 2, n: 30, s: 0.17 });
    const lp = chip(ctx, 'p', '#FF4FA0', 'letter'), lv = chip(ctx, 'V', '#29C5F6', 'letter'), lt = chip(ctx, 'T', '#7BE15A', 'letter');
    ctx.update((dt, t) => {
      lp.anchor.copy(rig.gaugeAt()); lv.anchor.set(-0.4, 4.7, 0); lt.anchor.copy(rig.thermoTop(Tk(t))).add(P3(1.2, 0.2, 0));
      if (S.on(1, t)) { lp.show(t); lv.show(t); lt.show(t); } else { lp.hide(); lv.hide(); lt.hide(); }
    });
    camTo(ctx, [2.0, 2.5, 0], 22, 66, 12, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 15. Температура шкалалары ───────── */
THEORY[15] = {
  title: 'Температура шкалалары', kicker: 'ФОРМУЛА', cls: 'cards', fit: [42, 40, 38, 36],
  lines: [
    kw('{k:Цельсий} (1742): 0 °C мұз ериді, 100 °C су қайнайды.'),
    kw('{k:Кельвин} (1848): 0 К — абсолют ноль.'),
    kw('{k:Фаренгейт} (1724): 32 °F және 212 °F.'),
    kw('{k:Реомюр} (1730): 0 °R және 80 °R.'),
    ...cardLines('T'),
  ],
  build(ctx) {
    ctx.focus([2.2, 3.3, 0], 12); stage(ctx, { sky: 'sea', w: 36, d: 12, wallTint: '#dff0f6' });
    const R = ctx.root, S = steps(ctx, 4), h = 6.6;
    const sc = [
      { name: 'Цельсий', unit: '°C', m: 0, b: 100, step: 20, col: '#2f8bd8', x: -4.35 },
      { name: 'Кельвин', unit: 'К', m: 273, b: 373, step: 20, col: '#7a4bd8', x: -1.45 },
      { name: 'Фаренгейт', unit: '°F', m: 32, b: 212, step: 36, col: '#d9822b', x: 1.45 },
      { name: 'Реомюр', unit: '°R', m: 0, b: 80, step: 16, col: '#2fa36b', x: 4.35 },
    ];
    const th = sc.map((s, i) => {
      const sp = s.b - s.m, lo = s.m - 0.18 * sp, hi = s.b + 0.22 * sp;
      const t = thermometer({ h, w: 2.5, labelH: 0.3, lo, hi, scales: [{ lo: s.m, hi: s.b, step: s.step, side: 'R', unit: s.unit, color: '#1b2230' }], marks: [{ v: s.m, color: '#2f8bd8' }, { v: s.b, color: '#e0572b' }], value: (tt) => s.m + sp * (0.5 + 0.5 * Math.sin(tt * 0.55 - 1.2)) });
      t.position.set(s.x, 0, 0); R.add(t);
      const l = chip(ctx, s.name, s.col); l.anchor.set(s.x, h + 1.1, 0);
      return { t, l, s };
    });
    const yM = th[0].t.y(0) + 0.0, yB = th[0].t.y(100);
    const ln = (y, c) => { const b = kit.box(11.4, 0.035, 0.035, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); b.position.set(0.05, y, 0.16); b.userData.bp = 'hide'; b.castShadow = false; R.add(b); return b; };
    const lm = ln(yM, '#2f8bd8'), lb = ln(yB, '#e0572b');
    ctx.update((dt, t) => {
      th.forEach((o, i) => { const k = S.since(i + 1, t); pop(o.t, k, 0.8); o.t.tick(t); if (k > 0.3) o.l.show(t); else o.l.hide(); });
      lm.visible = lb.visible = S.on(1, t);
    });
    camTo(ctx, [1.6, 3.8, 0], 25, 76, 8, { off: 0.25, frac: 0.43 });
  },
};

/* ───────── 21. Идеал газ ───────── */
THEORY[21] = {
  title: 'Идеал газ', kicker: '', noH2: true, cls: 'cards', fit: [42, 40, 38, 36],
  lines: [
    kw('{k:Идеал газ} — молекулалары шексіз аз көлем алатын және тек соқтығысқанда әрекеттесетін газ.'),
    qBox(['p', 'Қысым', '[Па]']),
    fBox(`p = ‹fr:1|3› m₀ n ${V}² = ‹fr:2|3› n ${EK}`),
    fBox('p = n · k · T'),
    fBox(`ρ = n · m₀  ⇒  p = ‹fr:1|3› ρ ${V}²`),
    bList([['n', 'концентрация', '[м⁻³]'], ['m₀', 'молекула массасы', '[кг]'], ['k', 'Больцман тұрақтысы', '[k = 1,38·10⁻²³ Дж/К]'], ['ρ', 'газ тығыздығы', '[кг/м³]']]),
  ],
  build(ctx) {
    ctx.focus([1.6, 2.0, 0], 12); stage(ctx, { sky: 'lilac', w: 34, d: 12, wallTint: '#ece6f6' });
    const R = ctx.root, S = steps(ctx, 8), W = 5.4, D = 3.4, H = 4.0;
    const bx = glassBox(W, H, D); bx.position.set(-0.4, 0.2, 0); R.add(bx);
    const g = gas({ species: 'He', n: 38, s: 0.19, seed: 12, speed: 2.1, box: [-0.4 - W / 2 + 0.06, -0.4 + W / 2 - 0.06, 0.4, H + 0.1, -D / 2 + 0.06, D / 2 - 0.06] }); R.add(g.group);
    const wallx = -0.4 + W / 2;
    const ga = gauge(1.15, { min: 0, max: 4, major: 4, minor: 5, title: 'p', unit: '×10⁵ Па', value: (t) => 2.0 + 0.07 * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 11.7) }); ga.position.set(wallx + 2.4, 3.0, 0.2); R.add(ga);
    R.add(kit.pipe(P3(wallx - 0.1, 1.4, 0), P3(wallx + 2.4, 1.4, 0), 0.07), kit.pipe(P3(wallx + 2.4, 1.4, 0), P3(wallx + 2.4, 1.9, 0.1), 0.07));
    const arr = [0, 5, 11].map((i) => { const a = arrow3('#ff7a3d', { r: 0.06, head: 0.34, hr: 0.16 }); R.add(a); return { a, i }; });
    const lv = chip(ctx, '', '#29C5F6'); lv.el.style.setProperty('--c', '#29C5F6'); lv.set('‹ov:v›');
    const lp = chip(ctx, 'p', '#FF4FA0', 'letter'), lm = chip(ctx, 'm₀', '#FFB020', 'letter');
    ctx.update((dt, t) => {
      g.update(t); ga.tick(t);
      arr.forEach(({ a, i }) => { const p = g.at(i, t), q = g.at(i, t + 0.06); const d = P3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize().multiplyScalar(1.2); a.place(P3(p[0], p[1], p[2]), P3(p[0] + d.x, p[1] + d.y, p[2] + d.z)); a.visible = S.on(2, t); });
      const p5 = g.at(0, t); lv.anchor.set(p5[0] + 0.3, p5[1] + 0.9, p5[2]); if (S.on(2, t)) lv.show(t); else lv.hide();
      lp.anchor.set(wallx + 2.4, 4.6, 0.2); if (S.on(2, t)) lp.show(t); else lp.hide();
      const q9 = g.at(3, t); lm.anchor.set(q9[0], q9[1] + 0.7, q9[2]); if (S.on(3, t)) lm.show(t); else lm.hide();
    });
    camTo(ctx, [1.0, 2.3, 0], 21, 66, 12, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 24. Орташа кинетикалық энергия ───────── */
THEORY[24] = {
  title: 'Орташа кинетикалық энергия', kicker: '', cls: 'cards', fit: [42, 40, 38, 36],
  lines: [...cardLines('Ek'), ...cardLines('R')],
  build(ctx) {
    ctx.focus([2.0, 2.0, 0], 12); stage(ctx, { sky: 'sun', w: 36, d: 12, wallTint: '#f7ecd0' });
    const R = ctx.root, S = steps(ctx, 6), W = 4.4, D = 3.2, H = 3.6;
    const mk = (x, n, spd, c, tc) => {
      const b = glassBox(W, H, D, { color: tc }); b.position.set(x, 0, 0); R.add(b);
      const g = gas({ species: 'He', n, s: 0.18, seed: 40 + n, speed: spd, color: c, box: [x - W / 2 + 0.06, x + W / 2 - 0.06, 0.2, H - 0.06, -D / 2 + 0.06, D / 2 - 0.06] }); R.add(g.group); return g;
    };
    const X1 = -3.1, X2 = 3.1;
    const g1 = mk(X1, 22, 0.55, '#3da5ff', '#bfe0ff'), g2 = mk(X2, 22, 2.6, '#ff6a4d', '#ffd0c4');
    const th1 = thermometer({ h: 4.4, w: 2.0, lo: 0, hi: 700, step: 100, unit: 'К', value: () => 200 }), th2 = thermometer({ h: 4.4, w: 2.0, lo: 0, hi: 700, step: 100, unit: 'К', value: () => 700 });
    th1.position.set(X1 - 3.4, 0, 0.3); th2.position.set(X2 + 3.4, 0, 0.3); R.add(th1, th2);
    const c1 = chip(ctx, 'T₁ — суық: ‹ov:E›‹sb:к› кіші', '#3da5ff'), c2 = chip(ctx, 'T₂ — ыстық: ‹ov:E›‹sb:к› үлкен', '#ff6a4d');
    c1.anchor.set(X1, 5.0, 0); c2.anchor.set(X2, 5.0, 0);
    ctx.update((dt, t) => { g1.update(t); g2.update(t); th1.tick(t); th2.tick(t); if (S.on(2, t)) c1.show(t); else c1.hide(); if (S.on(2, t)) c2.show(t); else c2.hide(); });
    camTo(ctx, [0, 2.2, 0], 27, 66, 8, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 29. Орташа квадраттық жылдамдық ───────── */
THEORY[29] = {
  title: 'Орташа квадраттық жылдамдық', kicker: 'ФОРМУЛА', cls: 'cards', fit: [42, 40, 38, 36],
  lines: [kw('Жеңіл молекула — {a:жылдам}: H₂ тез, O₂ баяу.'), ...cardLines('v')],
  build(ctx) {
    ctx.focus([2.2, 0, 0], 13); stage(ctx, { sky: 'blue', w: 40, d: 24, wallZ: -12 });
    const R = ctx.root, S = steps(ctx, 6), r1 = 4.2, r2 = 6.4;
    const track = new THREE.Mesh(new THREE.RingGeometry(3.2, 7.4, 96).rotateX(-Math.PI / 2), kit.mat('track', { repeat: 1, tint: '#ffffff', rough: 0.8 }));
    track.position.y = 0.02; track.receiveShadow = true; R.add(track);
    const uv = track.geometry.attributes.uv, pos = track.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) { const x = pos.getX(i), z = pos.getZ(i), rr = Math.hypot(x, z), a = Math.atan2(z, x); uv.setXY(i, (rr - 3.2) / 4.2, a / Math.PI * 6); }
    const line = kit.box(4.2, 0.03, 0.18, new THREE.MeshBasicMaterial({ color: '#ffffff' }), { center: true }); line.position.set(5.3, 0.06, 0); line.userData.bp = 'hide'; R.add(line);
    const mh = molModel('H2', { s: 1.15 }), mo = molModel('O2', { s: 1.15 }); R.add(mh, mo);
    const wH = 1.6, wO = wH * r1 / r2 / 4;
    const aH = arrow3('#29C5F6', { r: 0.08, head: 0.45, hr: 0.22 }), aO = arrow3('#FF5A5F', { r: 0.08, head: 0.45, hr: 0.22 }); R.add(aH, aO);
    const lH = chip(ctx, 'H₂ · жылдам', '#29C5F6'), lO = chip(ctx, 'O₂ · баяу', '#FF5A5F');
    ctx.update((dt, t) => {
      const e = Math.max(0, t - 0.6), a1 = -e * wH, a2 = -e * wO;
      mh.position.set(Math.cos(a1) * r1, 1.3, Math.sin(a1) * r1); mo.position.set(Math.cos(a2) * r2, 1.3, Math.sin(a2) * r2);
      mh.spin(t * 2, 0.9); mo.spin(t, 0.5);
      const tH = P3(Math.sin(a1), 0, -Math.cos(a1)).multiplyScalar(2.4), tO = P3(Math.sin(a2), 0, -Math.cos(a2)).multiplyScalar(0.6);
      aH.place(P3().copy(mh.position).setY(2.9), P3().copy(mh.position).setY(2.9).add(tH)); aO.place(P3().copy(mo.position).setY(2.9), P3().copy(mo.position).setY(2.9).add(tO));
      lH.anchor.copy(mh.position).setY(4.3); lO.anchor.copy(mo.position).setY(4.3); lH.show(t); lO.show(t);
    });
    camTo(ctx, [0, 0.3, 0.8], 20, 52, 6, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 33. Менделеев–Клапейрон ───────── */
THEORY[33] = {
  title: 'Менделеев–Клапейрон теңдеуі', kicker: 'ФОРМУЛА', cls: 'cards', fit: [42, 40, 38, 36],
  lines: [...cardLines('MK')],
  build(ctx) {
    ctx.focus([1.8, 2.0, 0], 12); stage(ctx, { sky: 'sun', w: 34, d: 12, wallTint: '#f7ecd0' });
    const S = steps(ctx, 3);
    const Tk = (t) => 300 + 100 * Math.sin(t * 0.45);
    const hh = (t) => 2.3 + 0.9 * Math.sin(t * 0.45 + 1.4);
    const rig = kit.pvt(ctx, { x: -0.6, T: Tk, h: hh, Tref: 300, href: 2.3, pRef: 1.0, gaugeMax: 2, n: 32, s: 0.17, tLo: 0, tHi: 500, tStep: 100, flame: (t) => 0.4 + 0.5 * Math.sin(t * 0.45) });
    const l1 = chip(ctx, 'pV = νRT', '#FFB020'), l2 = chip(ctx, 'ν = m : M', '#29C5F6'), l3 = chip(ctx, 'ν = N : Nₐ', '#7BE15A');
    const lp = chip(ctx, 'p', '#FF4FA0', 'letter'), lv = chip(ctx, 'V', '#29C5F6', 'letter'), lt = chip(ctx, 'T', '#7BE15A', 'letter');
    ctx.update((dt, t) => {
      l1.anchor.set(-0.6, 5.8, 0); l2.anchor.set(-2.4, 7.0, 0); l3.anchor.set(1.4, 7.0, 0);
      lp.anchor.copy(rig.gaugeAt()); lv.anchor.copy(rig.pistonAt(t)).add(P3(0, 0.5, 0)); lt.anchor.copy(rig.thermoTop(Tk(t))).add(P3(1.2, 0.2, 0));
      if (S.on(1, t)) { l1.show(t); lp.show(t); lv.show(t); lt.show(t); } else { l1.hide(); lp.hide(); lv.hide(); lt.hide(); }
      if (S.on(2, t)) l2.show(t); else l2.hide(); if (S.on(3, t)) l3.show(t); else l3.hide();
    });
    camTo(ctx, [2.2, 2.7, 0], 23, 66, 12, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 37. Дальтон заңы ───────── */
THEORY[37] = {
  title: 'Дальтон заңы', kicker: 'ФОРМУЛА', cls: 'cards', fit: [42, 40, 38, 36],
  lines: [kw('{k:Дальтон заңы}: газ қоспасының қысымы — құрамындағы газдардың {a:парциал қысымдарының қосындысы}.'), ...cardLines('D')],
  build(ctx) {
    ctx.focus([2.4, 2.0, 0], 12); stage(ctx, { sky: 'peach', w: 38, d: 12, wallTint: '#f6e8d9' });
    const R = ctx.root, S = steps(ctx, 5), W = 3.4, D = 3.0, H = 3.4;
    const mk = (x, sp, n, c, seed, val, title) => {
      const b = glassBox(W, H, D); b.position.set(x, 0, 0); R.add(b);
      const g = gas({ species: sp, n, s: 0.17, seed, speed: 1.9, color: c, box: [x - W / 2 + 0.06, x + W / 2 - 0.06, 0.2, H - 0.06, -D / 2 + 0.06, D / 2 - 0.06] }); R.add(g.group);
      const ga = gauge(0.85, { min: 0, max: 3, major: 3, minor: 5, title, unit: '×10⁵ Па', value: (t) => val + 0.03 * Math.sin(t * 6 + x) }); ga.position.set(x, H + 1.5, 0.2); R.add(ga);
      R.add(kit.pipe(P3(x, H, 0), P3(x, H + 0.6, 0.1), 0.07));
      return { g, ga };
    };
    const A = mk(-4.4, 'X', 14, '#3da5ff', 51, 1.0, 'p₁'), B = mk(0, 'Y', 14, '#ff6a4d', 52, 0.8, 'p₂');
    const bx = glassBox(W + 0.4, H, D); bx.position.set(5.0, 0, 0); R.add(bx);
    const gm = gas({ species: ['X', 'Y'], n: 28, s: 0.17, seed: 53, speed: 1.9, box: [5.0 - W / 2 - 0.14, 5.0 + W / 2 + 0.14, 0.2, H - 0.06, -D / 2 + 0.06, D / 2 - 0.06] }); R.add(gm.group);
    const gt = gauge(0.85, { min: 0, max: 3, major: 3, minor: 5, title: 'p', unit: '×10⁵ Па', value: (t) => 1.8 + 0.03 * Math.sin(t * 6) }); gt.position.set(5.0, H + 1.5, 0.2); R.add(gt); R.add(kit.pipe(P3(5.0, H, 0), P3(5.0, H + 0.6, 0.1), 0.07));
    const pl = [chip(ctx, 'p₁', '#3da5ff', 'letter'), chip(ctx, 'p₂', '#ff6a4d', 'letter'), chip(ctx, 'p = p₁ + p₂', '#FFB020')];
    pl[0].anchor.set(-4.4, 7.2, 0); pl[1].anchor.set(0, 7.2, 0); pl[2].anchor.set(5.0, 7.5, 0);
    const pp = [P3(-2.2, 2.0, 0), P3(2.5, 2.0, 0)].map((p, i) => { const l = chip(ctx, i ? '+' : '+', '#ffffff', 'plain'); l.anchor.copy(p); return l; });
    ctx.update((dt, t) => {
      A.g.update(t); B.g.update(t); gm.update(t); A.ga.tick(t); B.ga.tick(t); gt.tick(t);
      if (S.on(1, t)) { pl[0].show(t); pl[1].show(t); } else { pl[0].hide(); pl[1].hide(); }
      if (S.on(2, t)) { pl[2].show(t); pp[0].show(t); pp[1].hide(); } else { pp[0].hide(); pp[1].hide(); pl[2].hide(); }
    });
    camTo(ctx, [0.4, 3.0, 0], 26, 68, 10, { off: 0.25, frac: 0.46 });
  },
};

/* ───────── 40. Формулалар жинағы ───────── */
THEORY[40] = {
  title: 'Формулалар жинағы', kicker: '', bpStyle: false, noPanel: true,
  build(ctx) {
    ctx.focus([0, 3, 0], 14); ctx.env({ sky: ['#bfe3f6', '#fbfdff', '#e9f1f7'], fog: null, sunI: 1.8, hemiI: 1.1, envI: 0.6, envLights: true });
    const R = ctx.root, rg = rng(77);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ color: '#f4f9fd', roughness: 0.9 })); board.position.set(0, 3, -6); board.receiveShadow = true; R.add(board);
    const gs = [];
    [['He', '#b88cff'], ['H2', '#6fb6ff'], ['H2O', '#ff8a6a'], ['N2', '#3563e8'], ['O2', '#ee2d2b']].forEach(([sp, c], i) => {
      const g = gas({ species: sp, n: 14, s: 0.35, seed: 90 + i, speed: 0.5, color: sp === 'H2O' ? undefined : undefined, box: [-14, 14, -5, 11, -5, -2] }); R.add(g.group); gs.push(g);
    });
    const root = document.createElement('div'); root.className = 'gridwrap'; ctx.hud.appendChild(root);
    root.innerHTML = `<div class="gtitle">Формулалар жинағы</div><div class="grid">${GRID.map(([id, q]) => miniCard(id, q)).join('')}</div>`;
    const cards = [...root.querySelectorAll('.mc')];
    ctx.update((dt, t) => {
      gs.forEach((g) => g.update(t));
      cards.forEach((c, i) => {
        const k = clamp((t - 0.35 - i * 0.16) / 0.7), e = 1 - Math.pow(1 - k, 3), side = i % 3 === 0 ? -1 : i % 3 === 2 ? 1 : 0;
        c.style.opacity = String(Math.min(1, k * 1.6));
        c.style.transform = `translate(${(side * 260 * (1 - e)).toFixed(1)}px,${(120 * (1 - e) * (side ? 0.3 : 1)).toFixed(1)}px) scale(${(0.86 + 0.14 * e).toFixed(3)}) rotate(${(side * 6 * (1 - e)).toFixed(2)}deg)`;
      });
    });
    ctx.camera(kit.orbitCam({ center: P3(0, 3, 0), dist: 26, polar: 84, azimuth: (t) => Math.sin(t * 0.15) * 4, fov: 38, off: 0 }));
  },
};
