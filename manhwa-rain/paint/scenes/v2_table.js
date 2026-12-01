/* v2 · page 2 — Merey seated at the table, 3/4 back view (lost profile), cream roll-neck, raincoat over the chair back.
   Hair/bob and shoulder proportions from refs/_src/merey_turnaround.jpg (back + 3/4 views). 600x900, bottom-centre anchor. */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;
  P_.register('merey_table', { w: 600, h: 900, alpha: true, seed: 2202, kind: 'char' }, async (k) => {
    const W = 600, H = 900, F = L.layer(W, H);
    const C = { hair: '#1A1E28', hairHi: '#6C7FA0', skin: '#EBCDBE', skinSh: '#C89C90', knit: '#E9E1D2', knitSh: '#B4A992', knitDeep: '#8E846F',
                mus: '#D6B23E', musSh: '#A98620', wood: '#5B4636', woodHi: '#8A6E57', ink: '#3A2E26' };
    const HAIR = [[235, 95], [275, 60], [330, 48], [390, 58], [432, 95], [452, 150], [455, 215], [445, 275], [425, 318], [395, 330], [360, 322], [320, 332], [280, 330], [245, 318], [222, 285], [212, 230], [214, 160]];
    const CHEEK = [[436, 188], [457, 204], [466, 240], [462, 280], [448, 306], [430, 302], [442, 250]];
    const ROLL = [[268, 316], [412, 316], [424, 362], [258, 364]];
    const BACK = [[150, 420], [200, 372], [262, 350], [420, 350], [495, 374], [545, 424], [566, 520], [572, 700], [578, 900], [128, 900], [126, 700], [132, 520]];
    const RAIL = [[104, 640], [596, 626], [598, 674], [102, 688]];
    const COAT = [[90, 604], [200, 590], [330, 606], [470, 596], [604, 610], [612, 700], [594, 820], [566, 900], [150, 900], [112, 800], [86, 690]];
    const HOODH = [[118, 650], [196, 640], [262, 668], [270, 760], [236, 850], [176, 862], [126, 820], [108, 740]];

    // back (sweater), roll-neck, cheek, hair
    MH.fill(F, BACK, C.knit); MH.fill(F, ROLL, C.knit); MH.fill(F, CHEEK, C.skin);
    MH.lin(F, BACK, 130, 0, 580, 0, [[0, 'rgba(120,90,60,.25)'], [.45, 'rgba(0,0,0,0)'], [.8, 'rgba(60,70,110,.25)'], [1, 'rgba(60,70,110,.4)']], 'multiply');
    MH.cel(F, BACK, [[262, 350], [420, 350], [430, 410], [350, 425], [260, 410]], C.knitSh, { alpha: .7, soft: 6 });          // shadow under the hair/collar
    MH.cel(F, BACK, [[150, 420], [200, 372], [240, 380], [210, 520], [180, 700], [130, 700], [132, 520]], C.knitSh, { alpha: .55, soft: 8 });
    for (let x = 160; x < 570; x += 18) MH.ink(F, [[x, 420 + Math.abs(x - 350) * .12], [x + 4, 900]], { w: 2, color: C.knitDeep, alpha: .12, smooth: false });
    for (let x = 272; x < 412; x += 10) MH.ink(F, [[x, 318], [x + 1, 362]], { w: 2, color: C.knitDeep, alpha: .25, smooth: false });
    MH.cel(F, CHEEK, [[436, 188], [446, 196], [450, 300], [430, 302], [442, 250]], C.skinSh, { alpha: .8, soft: 2 });
    MH.fill(F, HAIR, C.hair);
    MH.cel(F, HAIR, [[214, 160], [235, 95], [275, 60], [300, 56], [262, 120], [245, 200], [250, 300], [245, 318], [222, 285], [212, 230]], '#0C0E14', { alpha: .8, soft: 4 });
    MH.cel(F, HAIR, [[300, 330], [360, 322], [395, 330], [425, 318], [430, 290], [380, 300], [320, 305]], '#0C0E14', { alpha: .7, soft: 3 });
    MH.strands(F, HAIR, [[[330, 52], [300, 140], [280, 240], [270, 320]], [[352, 52], [345, 150], [338, 250], [330, 326]], [[375, 56], [392, 150], [400, 250], [396, 326]],
                         [[400, 64], [428, 140], [440, 230], [432, 300]], [[300, 58], [265, 130], [242, 220], [240, 300]]].map(p => ({ pts: p, w: 2, color: '#2E3546' })));
    // gloss band (cool window light from the right)
    MH.cel(F, HAIR, [[300, 92], [350, 80], [405, 92], [438, 128], [430, 140], [400, 112], [350, 102], [305, 112]], C.hairHi, { alpha: .75, soft: 3 });
    // lost profile: a few lashes peeking past the cheek
    [[461, 226, 474, 220], [462, 231, 476, 229]].forEach(([a, b, c2, d]) => MH.ink(F, [[a, b], [c2, d]], { w: 2.2, color: '#1A1E28', smooth: false, w0: 1, w1: .1 }));
    // chair rail + posts, raincoat draped over the rail (mustard), its hood hanging down
    MH.fill(F, [[128, 684], [156, 684], [160, 900], [132, 900]], C.wood, { smooth: false }); MH.fill(F, [[546, 672], [572, 672], [576, 900], [550, 900]], C.wood, { smooth: false });
    MH.fill(F, RAIL, C.wood, { smooth: false }); MH.ink(F, [[104, 641], [596, 627]], { w: 3, color: C.woodHi, smooth: false, alpha: .8 });
    MH.fill(F, COAT, C.mus); MH.fill(F, HOODH, C.mus);
    MH.lin(F, COAT, 0, 600, 0, 900, [[0, 'rgba(255,250,220,.25)'], [.25, 'rgba(0,0,0,0)'], [1, 'rgba(70,45,0,.5)']], 'source-atop');
    MH.cel(F, HOODH, [[180, 700], [262, 668], [270, 760], [236, 850], [200, 830]], C.musSh, { alpha: .8, soft: 4 });
    [[[200, 610], [190, 720], [170, 860]], [[320, 612], [330, 740], [320, 890]], [[430, 604], [450, 740], [460, 890]], [[540, 616], [560, 740], [548, 880]], [[140, 660], [160, 760], [150, 850]]]
      .forEach(f => MH.ink(F, f, { w: 3, color: '#8A6A1A', alpha: .55, w0: .1, w1: .4 }));
    MH.ink(F, HOODH.concat([HOODH[0]]), { w: 2.4, color: '#6E5512', alpha: .7, closed: true });
    // contour ink (lost-and-found)
    MH.ink(F, HAIR.concat([HAIR[0]]), { w: 2.6, color: '#07080C', alpha: .6, closed: true });
    MH.ink(F, [[436, 188], [457, 204], [466, 240], [462, 280], [448, 306]], { w: 2.2, color: '#7A4A44', alpha: .8 });
    MH.ink(F, BACK.slice(0, 7), { w: 2.4, color: C.ink, alpha: .5 });
    MH.ink(F, COAT.concat([COAT[0]]), { w: 2.6, color: '#6E5512', alpha: .6, closed: true });
    // she is backlit by the window: her back falls into cool shadow (separates her from the cream дастарқан)
    { const t = L.layer(W, H); MH.fill(t, BACK, '#8E93A6'); MH.fill(t, ROLL, '#8E93A6'); MH.fill(t, CHEEK, '#B7B2C2'); L.blit(F, t, { op: 'multiply', alpha: .85 }); }
    // light: cool window rim on the right (she faces the window), warm lamp on the left/back
    MH.rim(F, HAIR, [1, -.3], { w: 4, color: '#BFD4F2', a: .9, blur: 1.5 });
    MH.rim(F, CHEEK, [1, -.2], { w: 3, color: '#DDE8F8', a: .9, blur: 1 });
    MH.rim(F, BACK, [1, -.5], { w: 4, color: '#BFD4F2', a: .7, blur: 2 });
    MH.rim(F, BACK, [-1, -.2], { w: 3, color: '#FFC88A', a: .5, blur: 2 });
    MH.rim(F, COAT, [-.4, -1], { w: 4, color: '#FFE3A8', a: .6, blur: 2 });
    MH.air(F, BACK, 170, 560, 260, '#FFB868', .18, 'screen');
    MH.paper(F, BACK, { seed: 21, a: .18 }); MH.paper(F, COAT, { seed: 22, a: .18 });
    L.cleanAlpha(F); return F;
  });
})();

/* v2 · page 2 insert — the mother's hand leaving the one кесе on the дастарқан (warm lamp light, maroon cardigan, thin bracelet) */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;
  P_.register('mother_hand', { w: 900, h: 600, alpha: false, seed: 2203, kind: 'plate' }, async (k) => {
    const W = 900, H = 600, c = L.layer(W, H);
    L.vgrad(c, [[0, '#D9CFBD'], [1, '#B9AD98']]);                        // the cloth, close
    L.paint(c, (b, rnd) => { for (let i = 0; i < 5; i++) { L.wc(b, i % 2 ? '#CFC3AD' : '#E4DBCB', 60, .3, .6); L.poly(b, L.blobPts(rnd.range(0, W), rnd.range(0, H), rnd.range(160, 300), rnd.range(80, 140), { n: 9, rough: .3, rnd })); } }, { seed: 3 });
    for (let x = -30; x < W + 40; x += 110) {                            // ornament band (same motif as the table)
      MH.ink(c, [[x, 540], [x + 24, 506], [x + 54, 513], [x + 49, 533], [x + 34, 528]], { w: 6, color: '#9C3B2E', w0: .6, w1: .6, alpha: .7 });
      MH.ink(c, [[x + 110, 540], [x + 86, 506], [x + 56, 513], [x + 61, 533], [x + 76, 528]], { w: 6, color: '#9C3B2E', w0: .6, w1: .6, alpha: .7 });
    }
    window.MHkese(c, 360, 330, 120);
    // steam
    [[330, 250, 300, 120], [380, 245, 410, 110], [355, 240, 350, 90]].forEach(([x0, y0, x1, y1], i) =>
      MH.ink(c, [[x0, y0], [x0 - 20 + i * 10, (y0 + y1) / 2], [x1, y1]], { w: 16, color: 'rgba(255,255,255,.18)', w0: .4, w1: .05 }));
    const F = L.layer(W, H);
    // maroon knit sleeve from the top-right, hand reaching down to the rim, fingers just leaving it
    const SLV = [[930, -20], [930, 230], [760, 260], [640, 200], [620, 120], [700, -20]];
    MH.fill(F, SLV, '#6E2A33');
    for (let i = 0; i < 9; i++) MH.ink(F, [[700 + i * 26, -10], [660 + i * 30, 210]], { w: 3, color: '#55202A', alpha: .4, smooth: false });
    MH.fill(F, [[640, 200], [700, 238], [760, 262], [742, 290], [640, 240], [618, 210]], '#5A2029');           // cuff rib
    const HAND = [[628, 214], [688, 252], [690, 300], [640, 330], [560, 330], [500, 318], [470, 300], [480, 284], [530, 286], [560, 270], [540, 248], [570, 230]];
    MH.fill(F, HAND, '#E6C3B0');
    const FING = [[[520, 296], [470, 304], [438, 318], [432, 330], [446, 336], [490, 326], [530, 316]],
                  [[540, 312], [490, 326], [462, 342], [462, 354], [478, 356], [520, 342], [552, 328]],
                  [[566, 322], [520, 346], [500, 362], [504, 374], [520, 372], [556, 352], [584, 332]]];
    FING.forEach(f => MH.fill(F, f, '#E6C3B0'));
    MH.cel(F, HAND, [[600, 300], [690, 300], [640, 330], [560, 330]], '#C69A88', { alpha: .7, soft: 3 });
    [HAND].concat(FING).forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2.2, color: '#8A5248', alpha: .85, closed: true }));
    // thin silver bracelet
    MH.ink(F, [[628, 222], [660, 246], [690, 262]], { w: 5, color: '#C9CDD4' }); MH.ink(F, [[628, 220], [690, 258]], { w: 1.4, color: '#FFFFFF', alpha: .8 });
    MH.rim(F, HAND, [-.6, -1], { w: 4, color: '#FFE2B8', a: .8, blur: 1.5 });
    MH.paper(F, SLV, { seed: 4, a: .25 });
    L.blit(c, L.blurred(F, 16), { op: 'multiply', alpha: .25 });
    L.blit(c, F, {});
    L.glow(c, 120, 80, 520, '#FFC36A', .25);
    L.grain(c, { a: .05, seed: 5 }); L.vignette(c, .35);
    return c;
  });
})();
