/* v2 · page 7 — Sanzhar under the lamp, backlit (front view, right hand in the trouser pocket, left arm down with the steel watch).
   Points measured on a square grid laid over refs/_src/sanzhar_turnaround.jpg (front view, 9.85 units tall ≈ 8.2 heads).
   Overrides the v1 'sanzhar_fig' key (same size and anchor: 540x1260, feet at the bottom centre). */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;

  P_.register('sanzhar_fig', { w: 540, h: 1260, alpha: true, seed: 7101, kind: 'char' }, async (k) => {
    const W = 540, H = 1260, U = 121.8, P = MH.grid(75, 40, U, U), Q = l => MH.pts(P, l);
    const C = { coat: '#2B2C33', coatSh: '#17181D', coatDeep: '#0D0E12', knit: '#121318', trou: '#16171C', shoe: '#0E0E11',
                skin: '#7E676B', skinSh: '#5A474C', skinHi: '#A68A86', hair: '#0D0F14', rim: '#FFD58E', rimCool: '#9FB6D8' };
    const F = L.layer(W, H);

    const COAT_L = Q([[1.12, 1.45], [.95, 1.55], [.55, 1.72], [.36, 2.0], [.18, 2.9], [.08, 3.7], [.12, 4.3], [.3, 4.62], [.36, 5.5], [.38, 6.4], [.46, 7.05], [.86, 7.02], [1.22, 6.98], [1.3, 6.0], [1.12, 4.4], [1.0, 3.4], [1.05, 2.4], [1.12, 1.6]]);
    const COAT_R = Q([[1.95, 1.45], [2.15, 1.55], [2.55, 1.7], [2.78, 1.85], [2.92, 2.4], [3.0, 3.4], [2.98, 4.4], [2.95, 4.76], [2.7, 4.8], [2.72, 5.5], [2.78, 6.3], [2.72, 6.95], [2.35, 7.0], [2.0, 7.02], [1.95, 6.0], [2.05, 4.4], [2.1, 3.4], [2.02, 2.4], [1.95, 1.6]]);
    const KNIT = Q([[1.05, 1.42], [2.0, 1.42], [2.06, 3.0], [2.06, 4.35], [1.0, 4.35], [1.0, 3.0]]);
    const NECK = Q([[1.36, 1.1], [1.84, 1.1], [1.9, 1.58], [1.3, 1.58]]);
    const LEG_L = Q([[.86, 4.3], [1.36, 4.3], [1.39, 9.16], [.96, 9.16], [.88, 7.0]]);
    const LEG_R = Q([[1.68, 4.3], [2.2, 4.3], [2.25, 7.0], [2.18, 9.16], [1.76, 9.16], [1.7, 6.5]]);
    const SHOE_L = Q([[.7, 9.87], [.64, 9.66], [.74, 9.46], [.92, 9.3], [.98, 9.12], [1.38, 9.1], [1.42, 9.4], [1.47, 9.66], [1.4, 9.87]]);
    const SHOE_R = Q([[1.8, 9.87], [1.74, 9.62], [1.78, 9.12], [2.2, 9.12], [2.28, 9.3], [2.5, 9.46], [2.62, 9.66], [2.56, 9.87]]);
    const HAND = Q([[2.72, 4.82], [2.95, 4.8], [2.99, 5.2], [2.9, 5.46], [2.78, 5.43], [2.7, 5.1]]);
    const FACE = Q([[1.22, .55], [1.35, .4], [1.6, .36], [1.85, .42], [1.96, .6], [1.97, .85], [1.9, 1.05], [1.75, 1.2], [1.6, 1.27], [1.45, 1.2], [1.3, 1.05], [1.24, .85]]);
    const HAIR = Q([[1.02, .6], [.99, .36], [1.08, .18], [1.26, .07], [1.46, .02], [1.62, .03], [1.7, -.03], [1.78, .04], [1.96, .12], [2.1, .3], [2.13, .5], [2.08, .64], [1.95, .58], [1.6, .52], [1.25, .58], [1.1, .64]]);

    // flat masses, back to front
    [[LEG_L, C.trou], [LEG_R, C.trou], [SHOE_L, C.shoe], [SHOE_R, C.shoe], [KNIT, C.knit], [NECK, C.knit], [COAT_L, C.coat], [COAT_R, C.coat], [HAND, C.skin], [FACE, C.skin]]
      .forEach(([p, col]) => MH.fill(F, p, col));
    // coat form shadows (light from above-behind → the fronts fall into shade, edges catch light later)
    MH.lin(F, COAT_L, P(.2, 2)[0], 0, P(1.2, 2)[0], 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']], 'multiply');
    MH.lin(F, COAT_R, P(2.95, 2)[0], 0, P(1.95, 2)[0], 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']], 'multiply');
    MH.lin(F, COAT_L, 0, P(0, 1.6)[1], 0, P(0, 7)[1], [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']], 'multiply');
    MH.lin(F, COAT_R, 0, P(0, 1.6)[1], 0, P(0, 7)[1], [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']], 'multiply');
    // lapels and the arm hanging inside the right panel
    MH.ink(F, Q([[1.12, 1.5], [.9, 1.95], [.96, 2.7], [1.02, 3.4]]), { w: 3, color: C.coatDeep, w0: .5, w1: .3 });
    MH.ink(F, Q([[.9, 1.95], [1.06, 2.0]]), { w: 2.4, color: C.coatDeep });
    MH.ink(F, Q([[1.95, 1.5], [2.16, 1.95], [2.1, 2.7], [2.06, 3.4]]), { w: 3, color: C.coatDeep, w0: .5, w1: .3 });
    MH.ink(F, Q([[2.16, 1.95], [2.0, 2.0]]), { w: 2.4, color: C.coatDeep });
    MH.ink(F, Q([[2.55, 2.3], [2.6, 3.4], [2.66, 4.75]]), { w: 3, color: C.coatDeep, w0: .2, w1: .5 });
    MH.ink(F, Q([[.32, 2.4], [.55, 3.6], [.78, 4.3]]), { w: 3, color: C.coatDeep, w0: .2, w1: .6 });          // bent right arm under the sleeve
    // pipe folds below the pocket line, wavy hem (A5)
    [[[.55, 4.9], [.6, 6.0], [.62, 7.0]], [[.95, 4.8], [1.0, 5.9], [1.02, 7.0]], [[2.3, 5.0], [2.35, 6.0], [2.36, 6.98]], [[2.55, 4.95], [2.6, 6.0], [2.6, 6.95]]]
      .forEach(f => MH.ink(F, Q(f), { w: 2.6, color: C.coatDeep, alpha: .9, w0: .1, w1: .6 }));
    // flap pockets, buttons
    MH.ink(F, Q([[.42, 4.42], [.98, 4.4]]), { w: 2.4, color: C.coatDeep });
    MH.ink(F, Q([[2.18, 4.42], [2.72, 4.4]]), { w: 2.4, color: C.coatDeep });
    [[.98, 3.55], [.98, 4.55]].forEach(b => { const [x, y] = P(b[0], b[1]); F.fillStyle = '#0A0A0C'; F.beginPath(); F.arc(x, y, 5, 0, 7); F.fill(); });
    // turtleneck ribs, trouser creases, shoe shine
    MH.ink(F, Q([[1.36, 1.24], [1.84, 1.24]]), { w: 1.6, color: '#25262C' });
    MH.ink(F, Q([[1.12, 7.1], [1.14, 9.1]]), { w: 1.8, color: '#0A0A0D', alpha: .8 });
    MH.ink(F, Q([[1.98, 7.1], [1.96, 9.1]]), { w: 1.8, color: '#0A0A0D', alpha: .8 });
    MH.ink(F, Q([[.8, 9.5], [1.2, 9.34]]), { w: 3, color: '#5E6170', alpha: .8 });
    MH.ink(F, Q([[1.95, 9.34], [2.4, 9.5]]), { w: 3, color: '#5E6170', alpha: .8 });

    // face in shadow: planes only, eyes in the shade of the fringe, a faint blue glint
    MH.cel(F, FACE, Q([[1.22, .55], [1.98, .55], [1.98, .86], [1.6, .9], [1.22, .86]]), C.skinSh, { alpha: .9, soft: 2 });   // fringe shadow
    MH.cel(F, FACE, Q([[1.62, .8], [1.68, 1.0], [1.62, 1.05], [1.56, 1.0]]), C.skinSh, { alpha: .8, soft: 1 });             // nose
    MH.air(F, FACE, P(1.4, .98)[0], P(1.4, .98)[1], 18, C.skinHi, .35);
    MH.air(F, FACE, P(1.82, .98)[0], P(1.82, .98)[1], 18, C.skinHi, .35);
    [[1.42, .79], [1.79, .79]].forEach(e => {
      const [x, y] = P(e[0], e[1]);
      MH.ink(F, [[x - 12, y + 1], [x - 4, y - 3], [x + 6, y - 3], [x + 13, y + 1]], { w: 3.4, color: '#0B0B0E', smooth: false, w0: .6, w1: .4 });
      F.fillStyle = '#3B5592'; F.beginPath(); F.ellipse(x, y + 1.5, 4.2, 3.4, 0, 0, 7); F.fill();
      F.fillStyle = 'rgba(190,215,255,.9)'; F.beginPath(); F.arc(x - 1.2, y + .2, 1.2, 0, 7); F.fill();
    });
    MH.ink(F, Q([[1.31, .66], [1.48, .64]]), { w: 3, color: '#0B0B0E' });
    MH.ink(F, Q([[1.71, .64], [1.88, .66]]), { w: 3, color: '#0B0B0E' });
    MH.ink(F, Q([[1.52, 1.12], [1.6, 1.13], [1.69, 1.12]]), { w: 2, color: '#3A2A2E', alpha: .9 });
    MH.cel(F, FACE, Q([[1.3, 1.05], [1.45, 1.2], [1.6, 1.27], [1.75, 1.2], [1.9, 1.05], [1.9, 1.15], [1.6, 1.35], [1.3, 1.15]]), '#3E3034', { alpha: .7, soft: 2 });
    MH.fill(F, HAIR, C.hair);
    // fringe + side clumps: tapered strokes, thick at the root, pointed tips (manhwa hair)
    [[[1.3, .36], [1.28, .55], [1.3, .74], 15], [[1.46, .34], [1.47, .56], [1.49, .79], 16], [[1.62, .34], [1.62, .52], [1.64, .72], 14],
     [[1.76, .36], [1.78, .58], [1.8, .8], 15], [[1.9, .38], [1.93, .55], [1.93, .7], 12], [[1.14, .42], [1.1, .66], [1.13, .92], 13],
     [[2.04, .44], [2.07, .7], [2.04, .93], 13], [[1.2, .4], [1.19, .6], [1.21, .78], 10]]
      .forEach(st => { const w = st.pop(); MH.ink(F, Q(st), { w, color: C.hair, w0: 1, w1: .03, taper: 1.2 }); });

    // hand + the stopped watch
    MH.cel(F, HAND, Q([[2.72, 4.82], [2.8, 4.82], [2.84, 5.4], [2.78, 5.43], [2.7, 5.1]]), C.skinSh, { alpha: .8, soft: 1 });
    MH.fill(F, Q([[2.69, 4.7], [2.98, 4.68], [2.99, 4.82], [2.7, 4.84]]), '#101012', { smooth: false });
    { const [x, y] = P(2.86, 4.76); F.fillStyle = '#9AA0A8'; F.beginPath(); F.arc(x, y, 8, 0, 7); F.fill(); F.fillStyle = '#E8E6DF'; F.beginPath(); F.arc(x, y, 6, 0, 7); F.fill(); }

    // hair strands
    MH.strands(F, HAIR, [{ pts: Q([[1.2, .12], [1.12, .4], [1.1, .7]]), w: 1.5, color: '#2A3140' }, { pts: Q([[1.6, .05], [1.5, .35], [1.45, .6]]), w: 1.5, color: '#2A3140' }, { pts: Q([[1.9, .15], [1.95, .4], [1.98, .7]]), w: 1.5, color: '#2A3140' }], { smooth: false });

    // outer contour ink
    [COAT_L, COAT_R].forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2.6, color: '#050507', alpha: .9, closed: true }));
    MH.ink(F, FACE.concat([FACE[0]]), { w: 1.8, color: '#1A1214', alpha: .7, closed: true });

    // backlight: warm rim from the lamp above-behind (top edges), cool fill on the sides
    MH.rim(F, HAIR, [.1, -1], { w: 5, color: C.rim, a: 1, blur: 1.2, smooth: false });
    MH.rim(F, COAT_L, [-.35, -1], { w: 4, color: C.rim, a: .9, blur: 1.5 });
    MH.rim(F, COAT_R, [.35, -1], { w: 4.5, color: C.rim, a: .95, blur: 1.5 });
    MH.rim(F, COAT_L, [-1, -.1], { w: 2.5, color: C.rimCool, a: .45, blur: 2 });
    MH.rim(F, COAT_R, [1, -.1], { w: 2.5, color: C.rimCool, a: .5, blur: 2 });
    MH.rim(F, FACE, [0, -1], { w: 2, color: C.rim, a: .4, blur: 1.5 });
    MH.rim(F, HAND, [.3, -1], { w: 2, color: C.rim, a: .6, blur: 1 });
    [SHOE_L, SHOE_R].forEach(p => MH.rim(F, p, [0, -1], { w: 2.5, color: C.rim, a: .5, blur: 1.2 }));
    MH.air(F, HAIR, P(1.55, .05)[0], P(1.55, .05)[1], 60, C.rim, .45, 'screen');
    MH.air(F, COAT_R, P(2.6, 1.75)[0], P(2.6, 1.75)[1], 70, C.rim, .25, 'screen');
    MH.air(F, COAT_L, P(.6, 1.75)[0], P(.6, 1.75)[1], 70, C.rim, .2, 'screen');

    // wool texture (p5.brush), restrained
    MH.paper(F, COAT_L, { seed: 11, a: .25, blend: 'overlay' }); MH.paper(F, COAT_R, { seed: 12, a: .25, blend: 'overlay' });
    L.cleanAlpha(F);
    return F;
  });
})();
