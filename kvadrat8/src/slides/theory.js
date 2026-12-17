/* Слайдтар 1–6: топқа бөлу, жылдам 6, мақсат, алмастыру идеясы, биквадрат теңдеу, алгоритм. */
import * as THREE from 'three';
import * as kit from '../kit/index.js';
import { CATS } from '../cats/cat.js';
import { T } from '../strings.js';
import { PALETTE } from '../data/problems.js';
import { P3, clamp, eio, outC, outB, lerp, stepTimes, curStep, chip, room, bgDesks, visitCam } from './stage.js';

const GROUP_COL = ['#F2A65A', '#FCF9F4', '#B9BCC9', '#D9B38C'];

/* ───────── 1. Топқа бөлінейік ───────── */
function groups(ctx) {
  const R = ctx.root;
  ctx.focus([0, 2.6, 0], 12);
  room(ctx, { cork: true });
  bgDesks(ctx);
  const st = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 6), kit.mat('rug', { repeat: [4, 1], rough: 0.8, tint: '#e9defa' })); st.position.set(0, 0.25, 0); st.receiveShadow = st.castShadow = true; R.add(st);
  const xs = [-7.8, -2.6, 2.6, 7.8], cs = [], lb = [];
  xs.forEach((x, i) => {
    const c = kit.cat(ctx, i, { pos: [x, 0.5, 0.4], h: 4.8, side: x > 0 ? 1 : -1 }); c.setPose(i === 0 ? 'hold' : i === 3 ? 'hold' : 'idle'); cs.push(c);
    const l = chip(ctx, CATS[i].name, GROUP_COL[i]); l.el.style.font = '800 28px/1 Inter'; l.anchor.set(x, 5.9 + (i % 2) * 1.0, 0.4); lb.push(l);
  });
  const S = stepTimes(ctx, 3);
  const centers = xs.map((x) => P3(x, 3.0, 0.4));
  const cam = visitCam(centers, { over: P3(0.6, 3.2, 0), hold: 3.4, move: 1.1, intro: 7.0 });
  ctx.update((dt, t) => {
    lb.forEach((l, i) => { if (t > 0.7 + i * 0.35) l.show(t); });
    const k = Math.floor((t - 7.0) / 3.4); const act = t > 7.0 ? ((k % 4) + 4) % 4 : -1;
    cs.forEach((c, i) => { const on = i === act; c.setFace(on ? 'happy' : 'default'); c.hop = false; if (i === 0 || i === 3) c.setPose(on ? 'cheer' : 'hold'); else c.setPose(on ? 'wave' : 'idle'); });
  });
  ctx.camera(kit.orbitCam({ center: (t) => cam(t), dist: (t) => (t < 7 ? 30 : 18), polar: 78, azimuth: (t) => Math.sin(t * 0.25) * 8, fov: 38 }));
}

/* ───────── 2. Жылдам 6 ───────── */
const BLITZ = [['D?', 'D = b² − 4ac'], ['D < 0', 'түбірі жоқ'], ['Виет', 'x₁ + x₂ = −p\nx₁·x₂ = q'], ['x² = 9', 'x = ±3'], ['x² = −4', 'түбірі жоқ'], ['t² − 5t + 6 = 0', 't = 2 және 3']];
function blitz(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, -1], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(17.5, 8.2); bd.position.set(-1.0, 6.2, -6.8); R.add(bd);
  const cards = BLITZ.map(([q, a], i) => {
    const g = new THREE.Group();
    const f = kit.tile(String(i + 1), 'n', { h: 2.6, w: 4.8, fs: 120, px: 160, back: a, backFs: 50, backRole: 'ok' });
    g.add(f); g.position.set(-6.4 + (i % 3) * 5.4, 8.0 - Math.floor(i / 3) * 3.4, -6.45); R.add(g);
    return { g, f, base: g.position.clone() };
  });
  const c = kit.cat(ctx, 1, { pos: [8.4, 0, 0.6], h: 4.7, side: 1 });
  const S = stepTimes(ctx, 12);
  ctx.update((dt, t) => {
    const k = curStep(S, t), qi = Math.floor((k + 1) / 2) - 1, isA = k > 0 && k % 2 === 0;
    cards.forEach((cd, i) => {
      const on = i === qi, done = i < qi || (i === qi && isA);
      const fl = on && isA ? clamp((t - S[k] - 0.15) / 0.6) : done ? 1 : 0;
      cd.f.userData.flip(eio(fl));
      const e = on ? clamp((t - (S[isA ? k - 1 : k] ?? 0)) / 0.5) : 0;
      cd.g.position.set(cd.base.x, cd.base.y + (on ? 0.2 : 0), cd.base.z + (on ? outC(e) * 0.8 : 0));
      cd.g.scale.setScalar(on ? 1 + 0.12 * outC(e) : 1);
    });
    if (k === 0) { c.setPose('idle'); c.setFace('default'); }
    else if (!isA) { c.setPose('think'); c.setFace('think'); } else { c.setPose('cheer'); c.setFace('happy'); c.hop = t - S[k] < 1.2; }
  });
  ctx.camera(kit.orbitCam({ center: P3(0.5, 4.6, -2), dist: 29, polar: 82, azimuth: (t) => Math.sin(t * 0.2) * 4 - 2, fov: 38 }));
}

/* ───────── 3. Мақсат ───────── */
function goal(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, -1], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(19, 8.2); bd.position.set(-1.5, 6.2, -6.8); R.add(bd);
  const eq = kit.eqRow([['x⁴', 'x'], ['−', 'op'], ['5x²', 'x'], ['+', 'op'], ['4', 'n'], ['=', 'op'], ['0', 'n']], { h: 1.7 });
  eq.group.position.set(-1.5, 8.6, -6.4); R.add(eq.group);
  const code = kit.tile('8.2.2.7', 't', { h: 1.3 }); code.position.set(-1.5, 6.3, -6.4); R.add(code);
  const ds = [0, 1, 2].map((i) => { const d = kit.tile(String(i + 1), 'n', { h: 1.8, w: 1.8, fs: 110, back: '✓', backRole: 'ok' }); d.position.set(-6.5 + i * 5, 3.7, -6.4); R.add(d); return d; });
  const c = kit.cat(ctx, 2, { pos: [8.4, 0, 0.6], h: 4.7, side: 1 }); c.setPose('point');
  const S = stepTimes(ctx, 5);
  ctx.update((dt, t) => {
    const k = curStep(S, t);
    code.visible = k >= 2; code.scale.setScalar(k >= 2 ? Math.max(0.01, outB(clamp((t - S[2]) / 0.5))) : 0.01);
    ds.forEach((d, i) => { const on = k >= 3 + i; d.visible = true; const fl = on ? clamp((t - S[3 + i] - 0.1) / 0.6) : 0; d.userData.flip(eio(fl)); });
    c.setFace(k >= 3 ? 'happy' : 'default');
  });
  ctx.camera(kit.orbitCam({ center: P3(0.5, 4.6, -2), dist: 29, polar: 82, azimuth: (t) => Math.sin(t * 0.2) * 4 - 2, fov: 38 }));
}

/* ───────── 4. Алмастыру идеясы ───────── */
function idea(ctx) {
  const R = ctx.root;
  ctx.focus([0, 4.2, -1], 13);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(19, 8.2); bd.position.set(-1.5, 6.2, -6.8); R.add(bd);
  const row = kit.eqRow([['x⁴', 'x', { w: 4.4, back: '(x²)²', backRole: 'x' }], ['−', 'op'], ['5x²', 'x', { back: '5t', backRole: 't' }], ['+', 'op'], ['4', 'n'], ['=', 'op'], ['0', 'n']], { h: 1.7 });
  row.group.position.set(-1.5, 7.9, -6.4); R.add(row.group);
  const [a, , b] = row.tiles;
  const a2 = kit.tile('(x²)²', 'x', { h: 1.9, w: 4.4, back: 't²', backRole: 't' }); a2.position.copy(a.position); a2.visible = false; row.group.add(a2);
  const tag = kit.tile('t = x²', 't', { h: 1.5 }); tag.position.set(-1.5, 5.0, -6.3); tag.visible = false; R.add(tag);
  const res = kit.eqRow([['t²', 't'], ['−', 'op'], ['5t', 't'], ['+', 'op'], ['4', 'n'], ['=', 'op'], ['0', 'n']], { h: 1.4 });
  res.group.position.set(-1.5, 3.0, -6.3); res.group.visible = false; R.add(res.group);
  const sp = [0, 1, 2, 3, 4, 5].map(() => { const s = kit.sparkle('#FFE14D', 0.9); s.visible = false; R.add(s); return s; });
  const c = kit.cat(ctx, 0, { pos: [8.4, 0, 0.6], h: 4.7, side: 1 });
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    const k = curStep(S, t);
    row.group.visible = k >= 1; row.group.scale.setScalar(k >= 1 ? Math.max(0.01, outB(clamp((t - S[1]) / 0.6))) : 0.01);
    a.userData.flip(k >= 2 ? eio(clamp((t - S[2] - 0.1) / 0.7)) : 0);
    a.visible = k < 3; a2.visible = k >= 3; a2.userData.flip(k >= 3 ? eio(clamp((t - S[3] - 0.1) / 0.7)) : 0);
    b.userData.flip(k >= 3 ? eio(clamp((t - S[3] - 0.5) / 0.7)) : 0);
    // (x²)² плиткасы үшінші қадамда t²-ге ауысады
    tag.visible = k >= 3; tag.scale.setScalar(k >= 3 ? Math.max(0.01, outB(clamp((t - S[3] - 0.3) / 0.5))) : 0.01);
    res.group.visible = k >= 4; res.group.scale.setScalar(k >= 4 ? Math.max(0.01, outB(clamp((t - S[4]) / 0.6))) : 0.01);
    sp.forEach((s, i) => { const e = k >= 4 ? clamp((t - S[4] - 0.2 - i * 0.08) / 1.2) : 0; s.visible = e > 0 && e < 1; s.position.set(-1.5 + (i - 2.5) * 2.1, 3.2 + Math.sin(e * 3.14) * 1.2 + i % 2, -5.9); s.material.opacity = 1 - e; s.scale.setScalar(0.5 + 0.7 * Math.sin(e * 3.14)); });
    c.setPose(k >= 4 ? 'cheer' : k >= 2 ? 'point' : 'idle'); c.setFace(k >= 4 ? 'happy' : k >= 3 ? 'wink' : 'default'); c.hop = k >= 4 && t - S[4] < 2;
  });
  ctx.camera(kit.orbitCam({ center: P3(0.5, 4.6, -2), dist: 29, polar: 82, azimuth: (t) => Math.sin(t * 0.2) * 4 - 2, fov: 38 }));
}

/* ───────── 5. Биквадрат теңдеу: t ≥ 0 ───────── */
function bisq(ctx) {
  const R = ctx.root;
  ctx.focus([0, 2.6, 0], 12);
  room(ctx, { cork: true, board: false });
  const bd = kit.chalkBoard(14, 4.2); bd.position.set(-2.5, 7.4, -6.8); R.add(bd);
  const eq = kit.eqRow([['a', 'n'], ['x⁴', 'x'], ['+', 'op'], ['b', 'n'], ['x²', 'x'], ['+', 'op'], ['c', 'n'], ['=', 'op'], ['0', 'n']], { h: 1.5 });
  eq.group.position.set(-2.5, 7.4, -6.4); R.add(eq.group);
  // сан түзуі: үстелдегі жолақ, x∈[-5,5]
  const nl = new THREE.Group(); nl.position.set(0, 0.8, 2.2); R.add(nl);
  const neg = kit.box(7.4, 0.25, 2.4, kit.mat('#7a7390', { rough: 0.8 })); neg.position.x = -3.7; nl.add(neg);
  const posM = new THREE.MeshStandardMaterial({ color: '#7BE15A', roughness: 0.5, emissive: '#2f9a2a', emissiveIntensity: 0.0 });
  const pos = kit.box(7.4, 0.25, 2.4, posM); pos.position.x = 3.7; nl.add(pos);
  const ticks = [];
  for (let i = -4; i <= 4; i++) {
    const tk = kit.tile(String(i).replace('-', '−'), i < 0 ? 'op' : 'n', { h: 0.9, w: 0.9, fs: 70 }); tk.position.set(i * 1.75, 0.9, 1.5); tk.rotation.x = -0.5; nl.add(tk); ticks.push(tk);
  }
  const cross = kit.tile('×', 'bad', { h: 2.4, w: 2.4, fs: 190 }); cross.position.set(-3.7, 1.6, 0.4); cross.visible = false; nl.add(cross);
  const tmark = kit.tile('t ≥ 0', 'ok', { h: 1.3 }); tmark.position.set(3.9, 2.3, 0.4); tmark.visible = false; nl.add(tmark);
  const sh = kit.tile('t = x²', 't', { h: 1.3 }); sh.position.set(-2.5, 4.6, -6.3); sh.visible = false; R.add(sh);
  const gl = kit.glow('#7BE15A', 11, 0.0); gl.position.set(3.7, 1.5, 1.4); nl.add(gl);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshStandardMaterial({ color: PALETTE.t, roughness: 0.3, emissive: '#7a3cff', emissiveIntensity: 0.35 })); ball.castShadow = true; nl.add(ball);
  const c = kit.cat(ctx, 1, { pos: [8.4, 0, 1.6], h: 4.7, side: 1 });
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    const k = curStep(S, t);
    sh.visible = k >= 2; sh.scale.setScalar(k >= 2 ? Math.max(0.01, outB(clamp((t - S[2]) / 0.5))) : 0.01);
    const lit = k >= 3 ? clamp((t - S[3]) / 0.8) : 0;
    posM.emissiveIntensity = 0.6 * lit; gl.material.opacity = 0.7 * lit; tmark.visible = k >= 3; tmark.scale.setScalar(k >= 3 ? Math.max(0.01, outB(clamp((t - S[3] - 0.2) / 0.5))) : 0.01);
    const cr = k >= 4 ? clamp((t - S[4]) / 0.5) : 0; cross.visible = cr > 0; cross.scale.setScalar(Math.max(0.01, outB(cr)));
    // шар: оң жақта жүреді; k≥4 теріс жаққа барып қайтады
    const bx = k >= 4 ? lerp(2.4, -2.6, eio(clamp((t - S[4] - 0.2) / 1.0))) : 2.4 + Math.sin(t * 1.2) * 1.2;
    ball.position.set(bx, 0.9 + Math.abs(Math.sin(t * 3)) * (k >= 4 ? 0.2 : 0.5), 0);
    if (k >= 4 && t - S[4] < 3) { c.setPose('shock'); c.setFace('shock'); c.sweat = 1; } else { c.sweat = 0; c.setPose(k >= 3 ? 'point' : 'idle'); c.setFace(k >= 3 ? 'happy' : 'default'); }
  });
  ctx.camera(kit.orbitCam({ center: P3(0, 3.4, 0), dist: 29, polar: 64, azimuth: (t) => Math.sin(t * 0.2) * 4 - 2, fov: 38 }));
}

/* ───────── 6. Алгоритм (чертёж стилі) ───────── */
function algo(ctx) {
  const R = ctx.root;
  ctx.plane({ normal: P3(0, 0, 1), up: P3(0, 1, 0) });
  ctx.focus([0, 3, 0], 12, { halfW: 8, halfH: 5 });
  ctx.env({ sunI: 0, hemiI: 0.4 });
  ctx.lights = [];
  const labels = ['1\nt = x²\nt ≥ 0', '2\nt² … = 0\nD / Виет', '3\nt < 0\nалып тастау', '4\nx² = t\nx = ±√t'];
  const items = labels.map((tx, i) => {
    const g = new THREE.Group(); const p = kit.tile(tx, 'n', { h: 3.4, w: 4.4, fs: 46, px: 256 });
    g.add(p); g.position.set(-2.6 + (i % 2) * 5.2, 5.0 - Math.floor(i / 2) * 4.0, 0); R.add(g);
    return g;
  });
  const S = stepTimes(ctx, 4);
  ctx.update((dt, t) => {
    items.forEach((g, i) => { const on = S[i + 1] !== null && t >= S[i + 1]; const e = on ? clamp((t - S[i + 1]) / 0.6) : 0; g.visible = on; g.scale.setScalar(Math.max(0.01, outB(e))); });
  });
  ctx.camera(kit.orbitCam({ center: P3(-1.5, 3.2, 0), dist: 36, polar: 90, azimuth: 0, fov: 24 }));
}

export const THEORY = {
  1: { title: 'Топқа бөлінейік', kicker: 'ТОПҚА БӨЛУ', build: groups, lines: [
    { t: 'Карточкаңдағы {k:мысықты тап} — сол сенің {k:тобың}.' },
    { t: '{k:4 топ}: Батыр, Күшті, Сәнқой, Мерекелік мысық.' },
    { t: 'Бірдей мысықтар {k:бір үстелге} отырады.' },
  ] },
  2: { title: 'Жылдам 6', compact: true, kicker: 'ЕСКЕ ТҮСІРУ', build: blitz, lines: [
    { t: '1. Дискриминанттың формуласы?' }, { t: '→ {k:D = b² − 4ac}' },
    { t: '2. D < 0 болса, түбір нешеу?' }, { t: '→ {k:түбірі жоқ}' },
    { t: '3. Виет теоремасы: x² + px + q = 0?' }, { t: '→ {k:x₁ + x₂ = −p, x₁·x₂ = q}' },
    { t: '4. x² = 9 болса, x = ?' }, { t: '→ {k:x = ±3}' },
    { t: '5. x² = −4 болса, x = ?' }, { t: '→ {k:түбірі жоқ}' },
    { t: '6. t² − 5t + 6 = 0 болса, t = ?' }, { t: '→ {k:t = 2 және t = 3}' },
  ] },
  3: { title: 'Бүгінгі сабақ', kicker: 'САБАҚ МАҚСАТЫ', build: goal, lines: [
    { t: 'Тақырып: {k:квадрат теңдеулерге келтірілетін теңдеулер}.' },
    { t: 'Оқу мақсаты {f:8.2.2.7}: теңдеуді {k:жаңа айнымалы} арқылы шешу.' },
    { num: 1, t: 'Жаңа айнымалы енгізіп, {k:квадрат теңдеуге} келтіреді.' },
    { num: 2, t: 'Квадрат теңдеуді шешіп, {k:түбірлерін} табады.' },
    { num: 3, t: 'Алғашқы айнымалының {k:мәндерін} анықтайды.' },
  ] },
  4: { title: 'Алмастыру идеясы', kicker: 'ЖАҢА ТАҚЫРЫП', build: idea, lines: [
    { t: 'Теңдеуді қарастырайық: {f:x⁴ − 5x² + 4 = 0}.' },
    { t: 'Дәреже ережесі: {f:x⁴ = (x²)²}.' },
    { t: 'Жаңа айнымалы: {f:t = x²}. Әр {f:x²} плиткасы {f:t} болып ауысады.' },
    { t: '{f:t² − 5t + 4 = 0} — бұл {k:квадрат теңдеу}!' },
  ] },
  5: { title: 'Биквадрат теңдеу', kicker: 'ЖАҢА ТАҚЫРЫП', build: bisq, lines: [
    { t: '{f:ax⁴ + bx² + c = 0}, мұнда {f:a ≠ 0}.' },
    { t: 'Жаңа айнымалы: {f:t = x²}, сонда {f:at² + bt + c = 0}.' },
    { t: 'Квадрат кез келген санда {k:теріс болмайды}: {f:t ≥ 0}.' },
    { t: '{f:t < 0} болса — {k:түбір жарамайды}, оны алып тастаймыз.' },
  ] },
  6: { title: 'Алгоритм', kicker: T.algorithm, bpStyle: true, build: algo, lines: [
    { num: true, t: '{k:Жаңа айнымалы} енгіз және шартын жаз: {f:t = x², t ≥ 0}.' },
    { num: true, t: '{k:Квадрат теңдеуді} шеш (D немесе Виет).' },
    { num: true, t: '{k:Жарамсыз} түбірлерді алып тастаңдар.' },
    { num: true, t: '{k:Кері алмастыру}: {f:x² = t}, жауабын жаз.' },
  ] },
};
