/* v2 · page 8 hero panel — Merey looks back over her shoulder, straight at the reader.
   Drawn by hand-placed points measured on a 10x10 grid over refs/_src/merey_heads.jpg (panel 6).
   Grid units -> px through P(); the figure is painted in day colours, then graded into the rooftop night. */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;

  P_.register('merey_turn', { w: 1080, h: 1350, alpha: false, seed: 8801, kind: 'plate' }, async (k) => {
    const W = 1080, H = 1350;
    const S = 1.45, P = MH.grid(-13, 198, 90 * S, 76.2 * S), Q = l => MH.pts(P, l);
    const C = {
      mus: '#D6B23E', musSh: '#A98620', musDeep: '#6E5512', musHi: '#F2DC8C',
      skin: '#F3D7C8', skinSh: '#DDAA9C', skinDeep: '#C28A7E', blush: '#EE9C98',
      hair: '#15171E', hairHi: '#55657F', ink: '#221A1A',
      white: '#F3EFEA', iris: '#45291A', irisLo: '#7A5234', pupil: '#1B120F', lip: '#EAA6A2', lipLine: '#B0645F'
    };

    /* ---------------- background: rooftop at night, out of focus ---------------- */
    const bg = L.layer(W, H);
    L.vgrad(bg, [[0, '#0B111C'], [.45, '#18233A'], [1, '#2A3550']]);
    L.paint(bg, (b, rnd) => {           // cloud mass glazes
      for (let i = 0; i < 7; i++) { L.wc(b, i % 2 ? '#2B3954' : '#1A2438', 70, .3, .6); L.poly(b, L.blobPts(rnd.range(0, W), rnd.range(0, H * .55), rnd.range(220, 420), rnd.range(90, 180), { n: 10, rough: .3, rnd })); }
    }, { seed: 31 });
    // neon sign (back side of the pharmacy sign) glowing up-right, defocused
    const neon = L.layer(W, H);
    neon.save(); neon.translate(780, 300); neon.rotate(-.04);
    neon.font = '700 120px "DejaVu Sans", sans-serif'; neon.textAlign = 'center';
    neon.fillStyle = '#7FF0DA'; neon.fillText('ДӘРІХАНА', 0, 0); neon.restore();
    L.blit(bg, L.blurred(neon, 26), { op: 'screen', alpha: .9 });
    L.blit(bg, L.blurred(neon, 7), { op: 'screen', alpha: .55 });
    L.glow(bg, 780, 260, 420, '#3FCFB8', .32);
    L.glow(bg, 160, 1250, 520, '#F2C230', .20);
    L.bokeh(bg, { n: 46, area: { x0: 0, y0: 560, x1: W, y1: H }, rmin: 14, rmax: 46, colors: [['#F2C230', 3], ['#FFE2A8', 2], ['#7FE6D6', 2], ['#9DB6FF', 1]], a: .5, ring: .5, seed: 12 });
    L.bokeh(bg, { n: 20, area: { x0: 0, y0: 0, x1: W, y1: 560 }, rmin: 8, rmax: 24, colors: [['#7FE6D6', 2], ['#C5D0DA', 1]], a: .35, ring: .4, seed: 13 });
    L.rain(bg, { n: 520, ang: 10, len: [30, 90], color: '#9FB4CC', w: .5, seed: 5, alpha: .45 });

    /* ---------------- figure (day colours) ---------------- */
    const F = L.layer(W, H);
    const COAT = Q([[2.30, 9.9], [2.3, 8.3], [2.36, 7.3], [2.55, 6.75], [2.95, 6.55], [3.35, 6.62], [3.6, 6.8], [4.6, 6.72], [5.6, 6.52], [6.6, 6.36], [7.15, 6.46], [7.62, 7.0], [8.08, 7.75], [8.4, 8.6], [8.5, 9.9]]);
    const HOOD = Q([[2.45, .95], [3.0, .55], [3.9, .22], [4.9, .05], [5.9, .12], [6.62, .46], [7.08, 1.02], [7.38, 2.0], [7.72, 3.2], [7.96, 4.5], [7.86, 5.42], [7.45, 6.02], [7.12, 6.46], [6.4, 6.6], [5.6, 6.92], [4.8, 7.06], [4.1, 7.02], [3.55, 6.9], [3.0, 7.0], [2.45, 6.8], [2.0, 4.8], [1.9, 3.0], [2.1, 1.7]]);
    const OPEN = Q([[2.6, 1.05], [3.6, 1.14], [4.4, 1.68], [4.84, 2.62], [4.92, 3.8], [4.78, 4.9], [4.42, 5.7], [3.96, 6.22], [3.46, 6.6], [3.14, 6.66], [2.7, 6.3], [2.2, 5.0], [2.05, 3.0], [2.3, 1.62]]);
    const HAIR = Q([[2.55, 1.05], [3.3, .98], [4.0, 1.28], [4.45, 1.84], [4.58, 2.7], [4.32, 2.42], [3.92, 1.98], [3.42, 1.9], [3.0, 2.02], [2.7, 2.42], [2.52, 3.2], [2.46, 4.35], [2.6, 5.3], [2.9, 5.96], [3.32, 6.38], [2.62, 6.4], [2.14, 5.92], [1.94, 5.0], [1.78, 4.0], [1.74, 3.0], [1.94, 2.0], [2.24, 1.4]]);
    const FACE = Q([[2.86, 2.08], [3.5, 1.94], [4.16, 2.1], [4.5, 2.62], [4.56, 3.4], [4.5, 4.2], [4.34, 4.85], [4.08, 5.4], [3.72, 5.82], [3.34, 6.03], [3.08, 5.9], [2.92, 5.6], [2.74, 5.2], [2.6, 4.76], [2.54, 4.3], [2.45, 3.9], [2.5, 3.3], [2.64, 2.6]]);
    const NECK = Q([[3.3, 5.95], [3.98, 5.66], [4.05, 6.45], [3.42, 6.62]]);

    // coat + hood base
    MH.fill(F, COAT, C.mus); MH.fill(F, HOOD, C.mus);
    // hood interior (dark cavity around the face)
    MH.fill(F, OPEN, '#86681A', { blur: 3 });
    MH.air(F, OPEN, P(4.5, 4.4)[0], P(4.5, 4.4)[1], 240, '#3E2F08', .45);
    // coat/hood cel shadows (light from upper-left in the day pass)
    MH.cel(F, HOOD, Q([[6.2, .4], [7.1, 1.0], [7.4, 2.0], [7.75, 3.2], [7.95, 4.5], [7.86, 5.42], [7.4, 6.05], [6.9, 6.0], [6.95, 4.6], [6.75, 3.0], [6.45, 1.6]]), C.musSh, { alpha: .9, soft: 3 });
    MH.cel(F, HOOD, Q([[3.5, 6.7], [4.8, 6.95], [5.7, 6.85], [6.6, 6.5], [7.1, 6.45], [6.4, 6.2], [5.4, 6.3], [4.5, 6.45]]), C.musSh, { alpha: .9, soft: 2 });
    MH.cel(F, COAT, Q([[4.0, 7.05], [5.0, 7.1], [6.2, 6.9], [7.15, 6.5], [7.62, 7.0], [8.1, 7.8], [8.45, 8.8], [8.5, 9.9], [7.6, 9.9], [7.2, 8.4], [6.4, 7.6], [5.2, 7.5]]), C.musSh, { alpha: .75, soft: 4 });
    MH.lin(F, COAT, P(3, 7)[0], P(3, 7)[1], P(3, 9.9)[0], P(3, 9.9)[1], [[0, 'rgba(0,0,0,0)'], [1, 'rgba(60,40,0,.35)']], 'multiply');
    // hood highlight band (top-left rim of the shell) + rim edge of the opening
    MH.cel(F, HOOD, Q([[2.6, .9], [3.1, .55], [3.95, .26], [4.9, .12], [5.6, .16], [4.9, .4], [3.9, .62], [3.1, .95]]), C.musHi, { alpha: .8, soft: 4 });
    MH.ink(F, Q([[2.5, .98], [3.6, 1.1], [4.44, 1.64], [4.9, 2.62], [5.0, 3.8], [4.88, 4.7]]), { w: 6, color: C.musHi, alpha: .7, w0: .5, w1: .1 });
    MH.ink(F, Q([[4.84, 4.95], [4.46, 5.76], [3.98, 6.3], [3.46, 6.66]]), { w: 5, color: '#7A5E16', alpha: .8, w0: .3, w1: .2 });

    // neck + face skin
    MH.fill(F, NECK, '#C99C93'); MH.lin(F, NECK, 0, P(0, 5.7)[1], 0, P(0, 6.5)[1], [[0, 'rgba(90,50,60,.55)'], [1, 'rgba(90,50,60,.1)']], 'multiply');
    MH.fill(F, FACE, C.skin);
    // face plane shadow: side of the face toward the hood (right) + under-brow + nose side
    MH.cel(F, FACE, Q([[4.24, 2.35], [4.5, 2.7], [4.56, 3.5], [4.5, 4.2], [4.34, 4.85], [4.08, 5.4], [3.85, 5.62], [4.06, 4.9], [4.2, 4.0], [4.24, 3.0]]), C.skinSh, { alpha: .8, soft: 3 });
    MH.cel(F, FACE, Q([[2.86, 2.08], [3.5, 1.95], [4.16, 2.1], [4.3, 2.3], [3.7, 2.38], [3.1, 2.42], [2.75, 2.55]]), C.skinSh, { alpha: .65, soft: 3 });   // fringe shadow
    MH.cel(F, FACE, Q([[3.17, 3.85], [3.27, 4.4], [3.22, 4.66], [3.05, 4.75], [3.1, 4.3]]), C.skinSh, { alpha: .7, soft: 1.5 });          // nose side
    MH.cel(F, FACE, Q([[2.9, 5.56], [3.36, 5.72], [3.76, 5.6], [3.6, 5.9], [3.3, 6.0], [3.04, 5.85]]), C.skinSh, { alpha: .55, soft: 2 });  // under lip/chin
    MH.air(F, FACE, P(3.88, 4.45)[0], P(3.88, 4.45)[1], 52, C.blush, .55);
    MH.air(F, FACE, P(2.62, 4.5)[0], P(2.62, 4.5)[1], 26, C.blush, .45);
    MH.air(F, FACE, P(3.0, 4.62)[0], P(3.0, 4.62)[1], 14, C.blush, .45);   // nose tip warmth

    // hair (over the face edges)
    MH.fill(F, HAIR, '#232938');
    MH.cel(F, HAIR, Q([[2.55, 1.05], [3.3, .98], [4.0, 1.28], [4.45, 1.84], [4.58, 2.7], [4.32, 2.42], [3.92, 1.98], [3.42, 1.9], [3.0, 2.02], [2.7, 2.42], [2.5, 3.2], [2.46, 4.35], [2.6, 5.3], [2.9, 5.96], [2.7, 6.0], [2.35, 5.2], [2.28, 4.0], [2.34, 2.9], [2.5, 2.1]]), '#0C0E15', { alpha: .95, soft: 3 });
    MH.cel(F, HAIR, Q([[1.74, 3.0], [1.94, 2.0], [2.24, 1.4], [2.55, 1.05], [2.3, 1.9], [2.05, 2.8], [1.9, 3.8], [1.95, 5.0], [2.14, 5.92], [1.95, 5.0], [1.78, 4.0]]), '#0C0E15', { alpha: .8, soft: 3 });
    MH.strands(F, HAIR, [
      { pts: Q([[2.7, 1.1], [2.4, 2.2], [2.15, 3.6], [2.2, 5.0], [2.55, 6.1]]), w: 3, color: '#2D3446' },
      { pts: Q([[3.1, 1.05], [2.7, 2.1], [2.42, 3.4], [2.36, 4.8], [2.7, 6.0]]), w: 2.2, color: '#252B3A' },
      { pts: Q([[3.6, 1.1], [3.2, 1.6], [2.9, 2.05]]), w: 2.5, color: '#2D3446' },
      { pts: Q([[4.2, 1.5], [3.8, 1.75], [3.3, 1.95]]), w: 2, color: '#2D3446' },

      { pts: Q([[1.95, 2.4], [1.85, 3.5], [1.95, 4.8], [2.2, 5.8]]), w: 2.4, color: '#262C3B' }
    ]);
    // glossy highlight band (broken, per clump)
    
    MH.strands(F, HAIR, [{ pts: Q([[2.1, 2.75], [2.0, 3.4], [2.04, 4.3]]), w: 1.2, color: '#4A5670', alpha: .55 }, { pts: Q([[2.36, 2.66], [2.24, 3.3], [2.24, 4.2]]), w: 1, color: '#4A5670', alpha: .45 }]);
    MH.cel(F, HAIR, Q([[1.9, 4.9], [2.05, 4.6], [2.15, 4.85], [2.3, 4.62], [2.36, 4.95], [2.2, 5.1], [2.0, 5.12]]), C.hairHi, { alpha: .55, soft: 1, smooth: false });
    MH.cel(F, HAIR, Q([[2.95, 1.35], [3.45, 1.22], [3.85, 1.4], [3.4, 1.5], [3.05, 1.6]]), C.hairHi, { alpha: .75, soft: 1.5 });
    // fringe: strands falling from the centre part across the forehead (drawn over the face)
    [[[3.4, 1.84], [3.2, 2.2], [3.02, 2.62], [2.92, 2.98], 13], [[3.18, 1.88], [2.98, 2.25], [2.84, 2.66], 10], [[3.58, 1.86], [3.5, 2.24], [3.4, 2.56], 8],
     [[3.74, 1.88], [3.92, 2.2], [4.04, 2.56], [4.1, 2.86], 12], [[3.96, 1.96], [4.18, 2.3], [4.3, 2.7], 9]]
      .forEach(st => { const w = st.pop(); MH.ink(F, Q(st), { w, color: '#161A24', w0: 1, w1: .02, taper: 1.1 }); });
    [[[3.36, 1.9], [3.16, 2.3], [3.02, 2.7]], [[3.78, 1.92], [3.95, 2.3], [4.04, 2.66]]]
      .forEach(st => MH.ink(F, Q(st), { w: 2.2, color: '#4E5B76', alpha: .55, w0: .6, w1: .05 }));
    MH.ink(F, Q([[3.3, 1.92], [3.12, 2.3], [2.98, 2.7]]), { w: 1, color: '#55607A', alpha: .5, w0: .5, w1: .05 });
    // a few strands crossing the cheek / out of the hood
    MH.ink(F, Q([[2.62, 2.5], [2.52, 3.4], [2.58, 4.4], [2.82, 5.3]]), { w: 1.6, color: C.hair, alpha: .9, w0: .1, w1: .05 });
    MH.ink(F, Q([[4.35, 2.2], [4.48, 2.9], [4.5, 3.6]]), { w: 1.4, color: C.hair, alpha: .85, w0: .1, w1: .05 });

    // eyes ---------------------------------------------------------
    const eye = (o) => {
      const up = Q(o.up), lo = Q(o.lo), wh = up.concat(lo.slice().reverse());
      MH.fill(F, wh, C.white, { smooth: true });
      MH.clip(F, wh, () => {
        const [ix, iy] = P(o.ix, o.iy), rx = o.r * 90 * S * (o.squash || 1), ry = o.r * 90 * S;
        let g = F.createRadialGradient(ix, iy + ry * .35, ry * .1, ix, iy, ry);
        g.addColorStop(0, C.irisLo); g.addColorStop(.7, C.iris); g.addColorStop(1, '#2A1A10');
        F.fillStyle = g; F.beginPath(); F.ellipse(ix, iy, rx, ry, 0, 0, Math.PI * 2); F.fill();
        F.fillStyle = C.pupil; F.beginPath(); F.ellipse(ix, iy, rx * .42, ry * .42, 0, 0, Math.PI * 2); F.fill();
        // upper lid shadow on the eyeball
        const sh = F.createLinearGradient(0, iy - ry * 1.2, 0, iy); sh.addColorStop(0, 'rgba(60,30,30,.55)'); sh.addColorStop(1, 'rgba(60,30,30,0)');
        F.fillStyle = sh; F.fillRect(ix - rx * 3, iy - ry * 1.4, rx * 6, ry * 1.4);
        F.fillStyle = '#ffffff'; F.beginPath(); F.ellipse(ix - rx * .32, iy - ry * .36, rx * .24, ry * .22, 0, 0, Math.PI * 2); F.fill();
        F.fillStyle = 'rgba(255,255,255,.8)'; F.beginPath(); F.arc(ix + rx * .3, iy + ry * .38, rx * .1, 0, Math.PI * 2); F.fill();
      }, { smooth: true });
      MH.ink(F, up, { w: o.lw, color: C.ink, w0: .35, w1: .9, taper: .5 });         // heavy upper lid line
      MH.ink(F, lo.slice(0, Math.max(2, lo.length - 1)), { w: o.lw * .22, color: '#8A5A52', alpha: .55, w0: .1, w1: .6 });
      (o.lashes || []).forEach(l => MH.ink(F, Q(l), { w: o.lw * .55, color: C.ink, w0: 1, w1: .05, taper: 1 }));
      if (o.crease) MH.ink(F, Q(o.crease), { w: 1.4, color: '#8C5A52', alpha: .55, w0: .2, w1: .2 });
    };
    eye({ up: [[3.42, 3.74], [3.62, 3.47], [4.0, 3.36], [4.35, 3.42], [4.55, 3.58]], lo: [[4.5, 3.66], [4.25, 3.93], [3.86, 3.99], [3.5, 3.83]],
          ix: 3.96, iy: 3.68, r: .31, lw: 8, crease: [[3.52, 3.3], [3.95, 3.16], [4.4, 3.28]],
          lashes: [[[4.42, 3.5], [4.62, 3.36]], [[4.52, 3.58], [4.74, 3.5]], [[4.25, 3.43], [4.38, 3.27]]] });
    eye({ up: [[2.36, 4.0], [2.5, 3.82], [2.76, 3.77], [2.96, 3.9]], lo: [[2.93, 4.02], [2.7, 4.16], [2.42, 4.09]],
          ix: 2.71, iy: 3.96, r: .21, squash: .74, lw: 6, lashes: [[[2.38, 3.97], [2.24, 3.9]]] });
    // brows (sad: inner ends raised)
    MH.ink(F, Q([[3.34, 3.06], [3.62, 2.94], [3.98, 2.88], [4.3, 2.92], [4.5, 3.04]]), { w: 7.5, color: '#2B1F1D', w0: 1, w1: .15, taper: .9 });
    MH.ink(F, Q([[2.42, 3.46], [2.68, 3.3], [2.96, 3.22]]), { w: 3.4, color: '#2B1F1D', w0: .3, w1: .6, taper: .8 });
    // nose + mouth
    MH.ink(F, Q([[3.05, 4.58], [2.94, 4.62], [3.02, 4.7]]), { w: 2, color: '#A0645C', alpha: .9, w0: .3, w1: .3 });
    MH.fill(F, Q([[2.97, 5.19], [3.2, 5.12], [3.5, 5.2], [3.42, 5.33], [3.16, 5.39], [3.0, 5.28]]), C.lip);
    MH.ink(F, Q([[2.95, 5.2], [3.15, 5.15], [3.36, 5.18], [3.52, 5.23]]), { w: 2.6, color: C.lipLine, w0: .3, w1: .3 });
    MH.air(F, FACE, P(3.18, 5.31)[0], P(3.18, 5.31)[1], 9, '#ffffff', .35);

    // outline ink (lost-and-found: heavier on the shadow side, light on lit edges)
    MH.ink(F, Q([[2.86, 2.08], [2.64, 2.6], [2.5, 3.3], [2.45, 3.9], [2.54, 4.3], [2.6, 4.76], [2.74, 5.2], [2.92, 5.6], [3.08, 5.9], [3.34, 6.03], [3.72, 5.82], [4.08, 5.4]]), { w: 3.2, color: C.ink, alpha: .85, w0: .3, w1: .6 });
    MH.ink(F, HOOD.slice(0, 13), { w: 4.5, color: '#4A3A10', alpha: .9, w0: .5, w1: .8 });
    MH.ink(F, Q([[2.3, 9.9], [2.33, 8.3], [2.52, 7.45], [3.02, 7.0]]), { w: 4, color: '#4A3A10', alpha: .9, w0: .8, w1: .4 });
    MH.ink(F, Q([[7.15, 6.46], [7.62, 7.0], [8.08, 7.75], [8.4, 8.6], [8.5, 9.9]]), { w: 4.5, color: '#4A3A10', alpha: .9, w0: .5, w1: .9 });
    MH.ink(F, HAIR.slice(15).concat([HAIR[0]]), { w: 2, color: '#05060A', alpha: .6, w0: .4, w1: .3 });
    // seams, folds, snap
    MH.ink(F, Q([[4.95, .14], [6.2, 1.0], [7.0, 2.4], [7.35, 4.0], [7.4, 5.2]]), { w: 2.2, color: '#7E6214', alpha: .7, w0: .3, w1: .3 });
    [[[6.7, 5.1], [7.05, 5.6], [7.38, 6.2]], [[5.8, 5.6], [6.2, 6.1], [6.6, 6.5]], [[4.5, 7.3], [5.0, 8.1], [5.5, 8.9]], [[6.0, 7.1], [6.45, 7.9], [6.8, 8.7]], [[7.0, 7.25], [7.35, 8.0], [7.6, 8.8]]]
      .forEach(f => MH.ink(F, Q(f), { w: 2.4, color: '#7E6214', alpha: .6, w0: .15, w1: .1 }));
    const [bx, by] = P(2.92, 7.85); F.fillStyle = '#6B6A62'; F.beginPath(); F.arc(bx, by, 9, 0, Math.PI * 2); F.fill(); F.fillStyle = '#C9C6B8'; F.beginPath(); F.arc(bx - 2, by - 2, 4, 0, Math.PI * 2); F.fill();

    // paper / pigment texture over the figure
    MH.paper(F, HOOD, { seed: 4, a: .25 }); MH.paper(F, COAT, { seed: 5, a: .22 });

    /* ---------------- night grade + light ---------------- */
    const SIL = Q([[2.3, 9.9], [2.33, 8.3], [2.52, 7.45], [2.5, 6.2], [2.0, 4.8], [1.74, 3.0], [1.94, 2.0], [2.45, .95], [3.0, .55], [3.9, .22], [4.9, .05], [5.9, .12], [6.62, .46], [7.08, 1.02], [7.38, 2.0], [7.72, 3.2], [7.96, 4.5], [7.86, 5.42], [7.45, 6.02], [7.62, 7.0], [8.08, 7.75], [8.4, 8.6], [8.5, 9.9]]);
    // cool night multiply, stronger away from the neon
    MH.lin(F, FACE, P(4.6, 2)[0], P(4.6, 2)[1], P(2.6, 6)[0], P(2.6, 6)[1], [[0, '#E2DCE6'], [1, '#F2E6E0']], 'multiply');
    
    MH.cel(F, FACE, Q([[2.86, 2.08], [3.5, 1.94], [4.16, 2.1], [4.5, 2.62], [4.5, 2.9], [4.0, 2.55], [3.5, 2.48], [3.0, 2.6], [2.7, 2.85]]), '#C9A6B2', { alpha: .55, soft: 6, op: 'multiply' });
    [HOOD, COAT].forEach(R => MH.lin(F, R, P(8, 1)[0], P(8, 1)[1], P(2, 9)[0], P(2, 9)[1], [[0, '#C3CEDF'], [.55, '#9AA6C0'], [1, '#7C87A6']], 'multiply'));
    // neon key light from the upper right on the hood & cheek
    MH.air(F, SIL, P(7.4, 2.2)[0], P(7.4, 2.2)[1], 360, '#5FD3C0', .35, 'screen');
    MH.air(F, FACE, P(4.4, 3.2)[0], P(4.4, 3.2)[1], 120, '#7FE6D6', .07, 'screen');
    MH.air(F, FACE, P(3.4, 4.2)[0], P(3.4, 4.2)[1], 190, '#FFE3CF', .12, 'screen');
    MH.rim(F, SIL, [1, -.7], { w: 6, color: '#9FF5E4', a: .85, blur: 2 });
    // warm city rim from the lower left on hair/cheek/collar
    MH.rim(F, SIL, [-1, .35], { w: 4, color: '#F6C46A', a: .55, blur: 2 });
    MH.air(F, FACE, P(2.6, 4.6)[0], P(2.6, 4.6)[1], 70, '#F6C46A', .15, 'screen');
    // wet raincoat: sheen streaks + beads
    MH.clip(F, SIL, () => {
      F.globalCompositeOperation = 'screen';
      [[5.2, .6, 6.4, 3.4], [6.1, .9, 7.2, 4.4], [3.4, .7, 4.0, 1.3], [5.0, 7.1, 6.0, 9.6]].forEach(([a, b, c2, d]) => {
        const p1 = P(a, b), p2 = P(c2, d); const g = F.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
        g.addColorStop(0, 'rgba(255,255,240,0)'); g.addColorStop(.5, 'rgba(255,255,240,.22)'); g.addColorStop(1, 'rgba(255,255,240,0)');
        F.strokeStyle = g; F.lineWidth = 10; F.lineCap = 'round'; F.beginPath(); F.moveTo(p1[0], p1[1]); F.lineTo(p2[0], p2[1]); F.stroke();
      });
    });
    MH.drops(F, HOOD, 26, { seed: 21, rmin: 2.2, rmax: 5, a: .55 });
    MH.drops(F, COAT, 14, { seed: 22, rmin: 2, rmax: 4.5, a: .5 });
    // a raindrop on the cheek (or a tear?) — one drop just under the near eye
    { const [tx, ty] = P(3.84, 4.25); F.fillStyle = 'rgba(255,255,255,.75)'; F.beginPath(); F.ellipse(tx, ty, 4, 6, 0, 0, Math.PI * 2); F.fill(); F.fillStyle = 'rgba(255,255,255,1)'; F.beginPath(); F.arc(tx - 1.2, ty - 2, 1.6, 0, Math.PI * 2); F.fill(); }

    /* ---------------- compose ---------------- */
    const out = L.layer(W, H);
    L.blit(out, bg, {});
    // soft drop shadow / atmosphere between figure and bg
    L.blit(out, L.blurred(F, 18), { op: 'multiply', alpha: .25 });
    L.blit(out, F, {});
    // foreground rain (in front of her), a few out-of-focus big streaks
    const fr = L.layer(W, H);
    L.rain(fr, { n: 260, ang: 10, len: [40, 120], color: '#C8D6E6', w: .7, seed: 9, alpha: .5 });
    const fr2 = L.layer(W, H); L.rain(fr2, { n: 40, ang: 10, len: [160, 320], color: '#DDE7F2', w: 2.2, seed: 10, alpha: .5 });
    L.blit(fr, L.blurred(fr2, 3), { alpha: .6 });
    { const [fx, fy] = P(3.5, 4.0); const g = fr.createRadialGradient(fx, fy, 60, fx, fy, 260);   // keep the rain off her face
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      fr.save(); fr.globalCompositeOperation = 'destination-out'; fr.fillStyle = g; fr.fillRect(0, 0, W, H); fr.restore(); }
    L.blit(out, fr, { op: 'screen' });
    L.bloom(out, { blur: 24, a: .22 });
    L.grain(out, { a: .05, seed: 8 });
    L.vignette(out, .3);
    return out;
  });
})();
