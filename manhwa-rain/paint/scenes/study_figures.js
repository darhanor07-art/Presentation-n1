/* study_figures — STUDY SHEET proving .claude/skills/figure-painting with FK (paint/figure.js).
   Row 1: mannequin turnaround (front / side / back) + male 8 H back, head-unit guides.
   Row 2: Merey (yellow PVC raincoat, back), Sanzhar (backlit long wool coat), black-silhouette squint test.
   Row 3: rainy street, horizon = eye level, crowd carrots with heads ON the horizon.
   Not a manhwa asset: written to assets/_review only in --quick mode; never part of the manifest. */
(function () {
  const P = PAINT, L = P.lib, W = 1080, H = 1512;
  const MEREY = { s: 62, heads: 7.25, view: 'back', gender: 'f', weightLeg: 'L', hipTilt: 10, shoulderTilt: 7, headTilt: -5, lean: .05, stride: 1.1, arms: { L: { u: -8, f: -3 }, R: { u: 17, f: 10 } } };
  const SANZH = { s: 60, heads: 8, view: 'front', gender: 'm', weightLeg: 'L', hipTilt: 8, shoulderTilt: 6, headTilt: 8, nod: .7, lean: .1, stride: .85, arms: { L: 'pockets', R: 'pockets' } };
  const COAT = { lit: '#34455c', mid: '#121a27', dark: '#05080d', deep: '#000' };
  const TROUSER = { lit: '#1c2634', mid: '#0b1017', dark: '#030507', deep: '#000' };

  function buildMerey(s, x, G, seed) {
    const pose = FK.pose(Object.assign({}, MEREY, { s, x, groundY: G }));
    return { pose, forms: [].concat(FK.legs(pose), FK.boots(pose), FK.raincoat(pose, { seed: seed || 4 })) };
  }
  function buildSanzhar(s, x, G, seed) {
    const pose = FK.pose(Object.assign({}, SANZH, { s, x, groundY: G }));
    return { pose, forms: [].concat(FK.legs(pose, { col: TROUSER, rim: .5 }), FK.shoes(pose), FK.longCoat(pose, { col: COAT, seed: seed || 3 }), FK.collar(pose, { col: COAT }), FK.pocketFlaps(pose), FK.headFront(pose)) };
  }
  const contactOf = (pose) => ['L', 'R'].map((k) => ({ x: pose.legs[k].ank[0], y: pose.G + 2, rx: pose.s * .34, ry: pose.s * .07, blur: pose.s * .05, a: .75 }));

  const text = (c, str, x, y, o = {}) => {
    c.save(); c.font = `${o.w || 600} ${o.size || 17}px CG`; c.fillStyle = o.color || 'rgba(196,210,224,.8)'; c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = (o.ls === undefined ? 1 : o.ls) + 'px'; c.fillText(str, x, y); c.restore();
  };
  const drizzle = (ctx, r, n, seed, o = {}) => { const rr = L.rng(seed), a = (o.ang === undefined ? 10 : o.ang) * Math.PI / 180; ctx.save(); ctx.beginPath(); ctx.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); ctx.clip(); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = r[0] + rr() * (r[2] - r[0]), y = r[1] + rr() * (r[3] - r[1]), l = (o.len || 50) * (.5 + rr()); ctx.strokeStyle = L.rgba(o.color || '#d6e2f0', (o.a || .2) * (.4 + rr() * .8)); ctx.lineWidth = (o.w || .9) * (.6 + rr() * .8); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sin(a) * l, y + Math.cos(a) * l); ctx.stroke(); } ctx.restore(); };
  const pencil = (ctx, lines, o = {}) => L.paint(ctx, (b, rnd) => { lines.forEach((l) => L.ink(b, l, { brush: o.brush || 'pen', color: '#000', w: o.w || .5, rnd, gap: o.gap === undefined ? .12 : o.gap, wig: o.wig === undefined ? .6 : o.wig, chunk: o.chunk || [40, 160] })); }, { seed: o.seed || 3, mode: 'mask', color: o.color || '#9fb4ca', alpha: o.alpha === undefined ? .4 : o.alpha, gain: o.gain || 1.8 });

  P.register('study_figures', { w: W, h: H, seed: 9100, kind: 'plate' }, async (k) => {
    if (document.fonts && document.fonts.load) { await document.fonts.load('600 40px CG'); await document.fonts.load('700 40px CG'); }
    const sheet = L.layer();
    /* ---------- paper: dark rainy night ---------- */
    L.vgrad(sheet, [[0, '#0f151e'], [.5, '#141c27'], [1, '#101720']]);
    L.paint(sheet, (b, rnd) => { L.wc(b, '#6e89a3', 60, .4, .4, .05); for (let i = 0; i < 18; i++) b.polygon(L.blobPts(rnd() * W, rnd() * H, 160 + rnd() * 260, 30 + rnd() * 60, { n: 14, rough: .3, rnd })); }, { seed: 91, mode: 'mask', color: '#5d7490', alpha: .12 });
    L.grain(sheet, { a: .05, seed: 9 });

    /* =============== ROW 1: mannequin turnaround =============== */
    const R1G = 536, G1 = 500, oy1 = R1G - G1;
    const ltM = { dir: [.55, -.8], color: '#dbe8f6', amb: '#3a5170' };
    const clay = { lit: '#dfe8f2', mid: '#8499b2', dark: '#2a394e', deep: '#101927' };
    const s1 = 62, tops = R1G - 7.25 * s1;
    // head-unit guide lines + numerals + landmark ticks (behind the figures)
    const gl = []; for (let n = 0; n <= 7; n++) { const y = tops + n * s1; gl.push([[96, y], [780, y]]); }
    gl.push([[96, tops + 7.25 * s1], [780, tops + 7.25 * s1]]);
    pencil(sheet, gl, { seed: 21, alpha: .3, w: .45, chunk: [60, 200], gap: .18 });
    for (let n = 1; n <= 7; n++) text(sheet, String(n), 784, tops + n * s1 + 5, { size: 14, color: 'rgba(160,180,200,.55)' });
    text(sheet, 'H', 784, tops + 5, { size: 14, color: 'rgba(160,180,200,.55)' });
    const mk = (opt, cx, seed) => {
      const c = L.layer(360, 620), pose = FK.pose(Object.assign({ s: s1, x: 180, groundY: G1 }, opt)), parts = FK.mannequin(pose);
      FK.paintMannequin(c, pose, parts, { light: ltM, col: clay, seed, rim: { w: .035, color: '#e9f3ff', lo: .1, hi: .5 }, contact: [{ x: 180, y: G1 + 2, rx: s1 * .7, ry: s1 * .09, blur: s1 * .06, a: .6 }] });
      FK.construct(c, pose, parts, { seed: seed + 5 });
      L.blit(sheet, c, { x: cx - 180, y: oy1, w: 360, h: 620 });
      return pose;
    };
    const pF = mk({ heads: 7.25, view: 'front', weightLeg: 'R', hipTilt: 8, shoulderTilt: 6, headTilt: 4, stride: .9, arms: { L: { u: -8, f: -3 }, R: { u: 6, f: 8 } } }, 200, 31);
    mk({ heads: 7.25, view: 'side', curve: 1 }, 420, 41);
    mk({ heads: 7.25, view: 'back', weightLeg: 'L', hipTilt: 8, shoulderTilt: 6, headTilt: -4, stride: .9, arms: { L: { u: -10, f: -5 }, R: { u: 12, f: 4 } } }, 640, 51);
    mk({ heads: 8, gender: 'm', view: 'back', weightLeg: 'R', hipTilt: 5, shoulderTilt: 4, headTilt: 3, stride: .8, arms: { L: { u: -9, f: -3 }, R: { u: 8, f: 5 } } }, 880, 61);
    // landmark ticks on the front figure
    const lm = pF.lm;
    [['иек', lm.chin], ['кеуде', lm.bust], ['кіндік', lm.navel], ['жамбас', lm.crotch], ['тізе', lm.knee]].forEach(([t, y]) => { text(sheet, t, 34, y - 3, { size: 14, color: 'rgba(214,226,238,.7)' }); });
    pencil(sheet, [[lm.chin, lm.bust, lm.navel, lm.crotch, lm.knee].map((y) => [[84, y], [150, y]])][0], { seed: 24, alpha: .6, w: .7, gap: 0 });
    text(sheet, 'Пропорция (бас бірлігі)', 40, 572, { size: 20, w: 700, color: 'rgba(222,232,242,.88)', ls: 1.4 });

    /* =============== ROW 2 =============== */
    const R2G = 1090, oy2 = R2G - G1, PT = 596, PB = 1206;
    const panel = (x0, x1, top, mid, bot, hor) => { sheet.save(); sheet.beginPath(); sheet.rect(x0, PT, x1 - x0, PB - PT); sheet.clip(); L.vgrad(sheet, [[0, top], [hor, mid], [hor + .001, mid], [1, bot]], PT, PB); sheet.restore(); };
    const frame = (x0, x1, col) => pencil(sheet, [[[x0, PT], [x1, PT], [x1, PB], [x0, PB], [x0, PT]]], { seed: x0, alpha: .5, w: .6, color: col || '#7f93aa', gap: .08, chunk: [80, 260] });
    const clipPanel = (x0, x1, fn) => { sheet.save(); sheet.beginPath(); sheet.rect(x0, PT, x1 - x0, PB - PT); sheet.clip(); fn(); sheet.restore(); };

    // ---- (a) Merey: lamp upper right, yellow macintosh, wet street ----
    const ax0 = 24, ax1 = 396;
    panel(ax0, ax1, '#0b121b', '#233246', '#0a0f16', .58); // fog glow at the horizon, black wet street
    clipPanel(ax0, ax1, () => {
      L.glow(sheet, 374, 640, 330, '#f2c230', .55); L.glow(sheet, 374, 640, 120, '#fff0b0', .5);
      L.lampCone(sheet, 374, 650, { angle: 24, spread: 24, len: 500, color: '#ffe08a', a: .18, blur: 14 });
      L.bokeh(sheet, { n: 7, area: { x0: ax0, y0: 880, x1: ax1, y1: 1060 }, rmin: 6, rmax: 22, colors: [['#f2c230', 3], ['#c5d0da', 2]], a: .35, seed: 5 });
      L.lightStreaks(sheet, [{ x: 330, y: 1088, r: 14, color: '#f2c230', a: .55, len: 110 }, { x: 150, y: 1086, r: 8, color: '#c5d0da', a: .25, len: 90 }], { amp: 4 });
    });
    const mer = buildMerey(MEREY.s, 180, G1, 4);
    const cM = L.layer(360, 620);
    FK.paintFigure(cM, mer.forms, { light: { dir: [.58, -.82], color: '#ffe6a6', amb: '#3d5878' }, s: MEREY.s, seed: 5, contact: contactOf(mer.pose), rim: { w: .06, color: '#fff2b8', lo: .08, hi: .5, a: 1 }, creases: { a: .5, light: '#fff4c0', la: .3 }, glaze: [{ color: '#6a4308', alpha: .2, only: ['pvc', 'rubber'] }, { color: '#fff0a0', alpha: .1, mode: 'mask', only: ['pvc'] }],
      casts: [{ from: 'hood', onto: 'coat', dist: .16, a: .5, color: '#3a2506' }, { from: 'sleeveL', onto: 'coat', dist: .1, a: .4, color: '#3a2506' }, { from: 'sleeveR', onto: 'coat', dist: .1, a: .4, color: '#3a2506' }] });
    FK.reflect(cM, G1, { len: 105, amp: 3.5, alpha: .8 });
    L.blit(sheet, cM, { x: 30, y: oy2, w: 360, h: 620 });
    drizzle(sheet, [ax0, PT, ax1, PB], 120, 61, { a: .22, len: 55 });
    frame(ax0, ax1);
    text(sheet, 'Мерей — артынан', ax0 + 14, PB - 12, { size: 20, w: 700 });

    // ---- (b) Sanzhar: backlit under a lamp ----
    const bx0 = 404, bx1 = 776;
    panel(bx0, bx1, '#0b121b', '#2b3a4e', '#0a0f16', .6);
    clipPanel(bx0, bx1, () => {
      L.glow(sheet, 520, 612, 360, '#ffcf8a', .85); L.glow(sheet, 520, 612, 130, '#fff1cf', .8);
      L.lampCone(sheet, 520, 620, { angle: 6, spread: 30, len: 560, color: '#ffd9a0', a: .3, blur: 12 });
      L.glow(sheet, 585, 1092, 150, '#ffcf8a', .5); // light pool on the ground at his feet
      L.bokeh(sheet, { n: 8, area: { x0: bx0, y0: 880, x1: bx1, y1: 1060 }, rmin: 6, rmax: 20, colors: [['#ffcf8a', 3], ['#c5d0da', 2]], a: .3, seed: 8 });
      L.lightStreaks(sheet, [{ x: 520, y: 1090, r: 22, color: '#ffcf8a', a: .5, len: 110 }], { amp: 5 });
    });
    const san = buildSanzhar(SANZH.s, 180, G1, 3);
    const cS = L.layer(360, 620);
    FK.paintFigure(cS, san.forms, { light: { dir: [-.45, -1], color: '#ffd29a', amb: '#26364c' }, s: SANZH.s, seed: 6, contact: contactOf(san.pose), rim: { w: .05, color: '#ffd9a0', lo: .1, hi: .55, a: 1 }, creases: { a: .35, light: '#9db5d0', la: .18 },
      casts: [{ from: 'head', onto: 'neck', dist: .07, a: .45 }, { from: 'sleeveL', onto: 'coat', dist: .1, a: .5 }, { from: 'sleeveR', onto: 'coat', dist: .1, a: .5 }], glaze: [{ color: '#0a1018', alpha: .35 }] });
    { const st = FK.hairStrands(san.pose, 11, 10);
      L.paint(cS, (b, rnd) => { b.set('cpencil', '#000', .6); st.forEach((p) => b.spline(p.map((q, i) => [q[0], q[1], .9 - i * .35]), .6)); }, { seed: 44, mode: 'mask', color: '#ffd9a0', alpha: .55, gain: 1.8 }); }
    FK.reflect(cS, G1, { len: 105, amp: 3.5, alpha: .75 });
    L.blit(sheet, cS, { x: 400, y: oy2, w: 360, h: 620 });
    drizzle(sheet, [bx0, PT, bx1, PB], 140, 62, { a: .2, len: 55, color: '#f0e6d2' });
    frame(bx0, bx1);
    text(sheet, 'Санжар — контржарық', bx0 + 14, PB - 12, { size: 20, w: 700 });

    // ---- (c) squint test: pure black silhouettes on fog ----
    const cx0 = 784, cx1 = 1056;
    clipPanel(cx0, cx1, () => { L.vgrad(sheet, [[0, '#9fb1c4'], [.7, '#c4d0dc'], [1, '#8b9db1']], PT, PB); });
    const sil = (s, x, G, mer_) => { const b = mer_ ? buildMerey(s, x, G, 4) : buildSanzhar(s, x, G, 3); FK.fillSilhouette(sheet, b.forms, '#06090d'); };
    sil(22, 868, 940, true); sil(22, 972, 940, false);
    sil(11, 868, 1100, true); sil(11, 972, 1100, false);
    pencil(sheet, [[[cx0, 960], [cx1, 960]], [[cx0, 1118], [cx1, 1118]]], { seed: 70, alpha: .25, color: '#2c3b4c', w: .5 });
    frame(cx0, cx1);
    text(sheet, 'Силуэт тексеру', cx0 + 14, PB - 12, { size: 20, w: 700, color: 'rgba(30,42,56,.9)' });

    /* =============== ROW 3: rainy street, horizon = eye level =============== */
    const SY0 = 1226, SY1 = 1496, HZ = 1304;
    sheet.save(); sheet.beginPath(); sheet.rect(24, SY0, W - 48, SY1 - SY0); sheet.clip();
    L.vgrad(sheet, [[0, '#101823'], [.9, '#33455a'], [1, '#3a4d63']], SY0, HZ); // sky fog to the horizon
    L.vgrad(sheet, [[0, '#2a3a4d'], [.16, '#1d2937'], [1, '#0c1119']], HZ, SY1); // wet street
    L.skyline(sheet, { x0: 20, x1: W - 20, base: HZ, hmin: 18, hmax: 72, wmin: 26, wmax: 70, far: .85, colTop: '#27364a', colBot: '#1a2635', seed: 71, winDens: .2, winSize: [3, 4], ink: false, antenna: .1, glazes: 1 });
    L.fog(sheet, { y0: HZ - 40, y1: HZ + 26, color: '#6e89a3', a: .45, seed: 5 });
    L.bokeh(sheet, { n: 16, area: { x0: 30, y0: HZ + 4, x1: W - 30, y1: HZ + 120 }, rmin: 5, rmax: 18, colors: [['#f2c230', 3], ['#ffcf8a', 2], ['#c5d0da', 2]], a: .3, seed: 9 });
    L.glow(sheet, 540, HZ + 40, 380, '#6e89a3', .28);
    // crowd: far -> near; every head centre sits ON the horizon
    const gray = ['#1a2330', '#161d29', '#222b3a', '#131a24', '#1f2938', '#10161f'], umb = ['#3a4a60', '#2c3a50', '#4a5a72', '#33435a', '#1f2c40'];
    const cr = [[96, 1320, 0], [250, 1318, 1], [418, 1323, 0], [592, 1321, 1], [770, 1319, 0], [905, 1324, 1], [985, 1322, 0], [330, 1334, 1], [700, 1338, 0], [140, 1350, 1], [860, 1352, 0], [480, 1366, 1], [1000, 1372, 0], [250, 1392, 1], [640, 1398, 0], [90, 1424, 0], [770, 1432, 1], [400, 1446, 1], [950, 1470, 0], [560, 1478, 1], [200, 1480, 0]];
    cr.sort((a, b) => a[1] - b[1]);
    const rr = L.rng(77);
    cr.forEach(([x, fy, um], i) => {
      const yellow = (x === 560 && fy === 1478), hu = (fy - HZ) / 6.75;
      FK.crowdFigure(sheet, { x, horizonY: HZ, footY: fy, seed: 100 + i, color: yellow ? '#e0b02a' : gray[i % gray.length], umbrella: um ? { color: yellow ? '#f2c230' : umb[i % umb.length], r: 1.9, h: .55, ribs: 8 } : (yellow ? { color: '#f2c230', r: 1.9, h: .55, ribs: 8 } : null), accent: null, lamp: '#cfe0f4', lampSide: x < 540 ? 1 : -1, hood: !um && i % 2 === 0, walk: (rr() - .5) * .5, lean: (rr() - .5) * .3, blur: hu < 5 ? .5 : 0, reflLen: Math.min(90, hu * 3.5), reflA: yellow ? .8 : .5 });
    });
    L.rain(sheet, { n: 160, ang: 10, len: [20, 60], color: '#cfdbe8', alpha: .2, rect: { x0: 24, y0: SY0, x1: W - 24, y1: SY1 }, seed: 63 });
    sheet.restore();
    // horizon line at eye level (dashed pencil) + label
    sheet.save(); sheet.setLineDash([12, 9]); sheet.strokeStyle = 'rgba(214,230,248,.6)'; sheet.lineWidth = 1; sheet.beginPath(); sheet.moveTo(26, HZ + .5); sheet.lineTo(W - 26, HZ + .5); sheet.stroke(); sheet.restore();
    pencil(sheet, [[[24, SY0], [W - 24, SY0], [W - 24, SY1], [24, SY1], [24, SY0]]], { seed: 82, alpha: .5, w: .6, color: '#7f93aa', gap: .08, chunk: [80, 260] });
    text(sheet, 'Көкжиек = бас деңгейі', W - 40, HZ - 8, { size: 19, w: 700, align: 'right', color: 'rgba(222,232,242,.9)' });

    L.vignette(sheet, .3);
    L.grain(sheet, { a: .04, seed: 12 });
    return sheet;
  });
})();
