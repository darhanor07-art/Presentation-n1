/* v2 · back views (hood up) — merey_cross (P6), ots_merey_fg (P7 foreground), roof_pair (P8).
   Merey's back view measured on a grid over refs/_src/merey_turnaround.jpg (back view, 10 units ≈ 7.3 heads);
   Sanzhar's back from refs/_src/sanzhar_turnaround.jpg. One drawing function, different scale and light per use. */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;
  const MC = { mus: '#D6B23E', musSh: '#A98620', musDeep: '#6E5512', musHi: '#F2DC8C', jean: '#2B3550', jeanSh: '#1A2034', jeanHi: '#46557A',
               boot: '#D2AE3C', bootSh: '#9C7F22', sole: '#43454B', skin: '#E9C9B9', ink: '#4A3A10' };

  /* Merey from behind, hood up. P maps grid units; o: {step (0..1 right boot lifted), light:{dir,color,a}, cool:{dir,color,a}, wet} */
  function mereyBack(F, P, o = {}) {
    const Q = l => MH.pts(P, l), st = o.step == null ? 1 : o.step;
    const HOOD = Q([[.5, 1.85], [.42, 1.3], [.45, .75], [.6, .3], [.9, 0], [1.25, -.2], [1.55, -.3], [1.85, -.2], [2.2, .02], [2.48, .38], [2.6, .9], [2.62, 1.45], [2.55, 1.85], [2.3, 2.1], [1.5, 2.18], [.75, 2.1]]);
    const BODY = Q([[.42, 2.1], [1.5, 2.05], [2.58, 2.1], [2.62, 3.5], [2.64, 5.0], [2.72, 6.05], [1.5, 6.12], [.28, 6.05], [.36, 5.0], [.38, 3.5]]);
    const SL = Q([[.2, 2.05], [.52, 1.85], [.56, 2.6], [.48, 3.6], [.42, 4.5], [.38, 4.96], [.02, 4.93], [0, 4.4], [.05, 3.4], [.1, 2.6]]);
    const SR = Q([[2.48, 1.85], [2.8, 2.05], [2.9, 2.6], [2.95, 3.4], [3.0, 4.4], [2.98, 4.93], [2.62, 4.96], [2.58, 4.5], [2.52, 3.6], [2.44, 2.6]]);
    const HL = Q([[.08, 4.95], [.36, 4.97], [.36, 5.22], [.24, 5.32], [.12, 5.24]]), HR = Q([[2.64, 4.97], [2.92, 4.95], [2.88, 5.24], [2.76, 5.32], [2.64, 5.22]]);
    const LL = Q([[.78, 6.0], [1.42, 6.0], [1.4, 7.5], [1.36, 8.1], [.82, 8.1], [.76, 7.0]]);
    const LR = Q([[1.56, 6.0], [2.2, 6.0], [2.18, 7.3 - .1 * st], [2.06, 7.95 - .12 * st], [1.62, 7.95 - .12 * st], [1.58, 7.0]]);
    const BL = Q([[.72, 8.05], [1.46, 8.05], [1.47, 9.2], [1.5, 9.62], [1.4, 9.8], [.75, 9.8], [.68, 9.6], [.7, 9.2]]);
    const lift = .38 * st;
    const BR = Q([[1.58, 7.9 - lift * .3], [2.1, 7.9 - lift * .3], [2.14, 8.9 - lift * .5], [2.06, 9.3 - lift * .6], [1.98, 9.8 - lift], [1.62, 9.8 - lift], [1.56, 9.0 - lift * .4]]);
    const SOLE_R = Q([[1.6, 9.62 - lift], [2.0, 9.62 - lift], [1.98, 9.82 - lift], [1.62, 9.82 - lift]]);
    // masses
    [[LL, MC.jean], [LR, MC.jean], [BL, MC.boot], [BR, MC.boot], [HL, MC.skin], [HR, MC.skin], [SL, MC.mus], [SR, MC.mus], [BODY, MC.mus], [HOOD, MC.mus]]
      .forEach(([p, c]) => MH.fill(F, p, c));
    MH.fill(F, SOLE_R, MC.sole);
    MH.fill(F, Q([[.7, 9.62], [1.5, 9.62], [1.44, 9.82], [.74, 9.82]]), MC.sole, { smooth: false });
    // shading: coat sides and under the hood, jeans, boots (light from o.light.dir)
    MH.lin(F, BODY, P(.3, 3)[0], 0, P(2.7, 3)[0], 0, [[0, 'rgba(60,40,0,.35)'], [.45, 'rgba(60,40,0,0)'], [.6, 'rgba(60,40,0,0)'], [1, 'rgba(60,40,0,.4)']], 'multiply');
    MH.cel(F, BODY, Q([[.42, 2.1], [1.5, 2.05], [2.58, 2.1], [2.5, 2.5], [1.5, 2.45], [.5, 2.5]]), MC.musSh, { alpha: .8, soft: 3 });      // shadow under the hood
    [SL, SR].forEach(p => MH.lin(F, p, 0, P(0, 2)[1], 0, P(0, 5)[1], [[0, 'rgba(60,40,0,.1)'], [1, 'rgba(60,40,0,.35)']], 'multiply'));
    MH.lin(F, HOOD, P(1.5, -.1)[0], P(1.5, -.1)[1], P(1.5, 2)[0], P(1.5, 2)[1], [[0, 'rgba(255,245,200,.25)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(60,40,0,.4)']], 'source-atop');
    [LL, LR].forEach(p => MH.lin(F, p, 0, P(0, 6)[1], 0, P(0, 8.1)[1], [[0, 'rgba(0,0,20,.55)'], [.4, 'rgba(0,0,20,.1)'], [1, 'rgba(0,0,20,.25)']], 'multiply'));
    [BL, BR].forEach(p => MH.lin(F, p, P(.7, 8)[0], 0, P(2.2, 8)[0], 0, [[0, 'rgba(60,40,0,.3)'], [.5, 'rgba(0,0,0,0)'], [1, 'rgba(60,40,0,.3)']], 'multiply'));
    // folds & construction (A5: drop folds from the shoulder blades, yoke line, centre vent, hood seam + diaper folds, cuffs)
    const ink = (pts, w, a, c) => MH.ink(F, Q(pts), { w: w || 2.4, color: c || MC.ink, alpha: a == null ? .75 : a, w0: .15, w1: .15 });
    ink([[1.55, -.26], [1.56, .8], [1.5, 2.1]], 2.2, .7);
    ink([[1.38, .05], [1.28, .7], [1.22, 1.3]], 2.4, .55); ink([[1.76, .08], [1.88, .7], [1.98, 1.32]], 2.4, .55); ink([[.85, .5], [.75, 1.1], [.78, 1.6]], 2, .4); ink([[2.3, .55], [2.42, 1.1], [2.38, 1.6]], 2, .4);
    ink([[.8, 1.86], [1.15, 2.02], [1.5, 2.08], [1.86, 2.02], [2.22, 1.86]], 2.8, .85);
    ink([[.98, 1.6], [1.24, 1.76], [1.5, 1.8], [1.78, 1.76], [2.04, 1.6]], 2.2, .6);
    ink([[.5, 2.75], [1.5, 2.7], [2.5, 2.75]], 1.8, .5);
    ink([[1.5, 4.9], [1.5, 6.1]], 2.4, .8);
    ink([[.9, 2.9], [.85, 4.2], [.8, 5.6]], 2, .45); ink([[2.1, 2.9], [2.15, 4.2], [2.2, 5.6]], 2, .45);
    ink([[.02, 4.55], [.42, 4.58]], 2.4, .8); ink([[2.58, 4.58], [2.99, 4.55]], 2.4, .8);
    ink([[1.1, 6.4], [1.08, 7.7]], 1.6, .5, '#121726'); ink([[1.9, 6.4], [1.92, 7.6]], 1.6, .5, '#121726');
    ink([[.78, 8.6], [1.44, 8.6]], 1.6, .5, MC.bootSh);
    // outer contour (lost-and-found)
    [HOOD, SL, SR, BODY].forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2.6, color: MC.ink, alpha: .7, closed: true }));
    [LL, LR].forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2, color: '#0C0F1A', alpha: .7, closed: true }));
    [BL, BR].forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2.2, color: '#5A4612', alpha: .7, closed: true }));
    // light
    const lt = o.light || { dir: [.6, -1], color: '#FFD58E', a: .9 }, cl = o.cool;
    [HOOD, SL, SR, BODY, BL, BR].forEach(p => MH.rim(F, p, lt.dir, { w: o.rimW || 4, color: lt.color, a: lt.a, blur: 1.6 }));
    if (cl) [HOOD, SL, SR, BODY, LL, LR].forEach(p => MH.rim(F, p, cl.dir, { w: (o.rimW || 4) * .7, color: cl.color, a: cl.a, blur: 2 }));
    // wet: sheen streaks + beads
    MH.clip(F, HOOD, () => {
      F.globalCompositeOperation = 'screen';
      [[1.0, .1, 1.25, 1.4], [1.85, .05, 2.15, 1.3]].forEach(([a, b, c2, d]) => {
        const p1 = P(a, b), p2 = P(c2, d), g = F.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
        g.addColorStop(0, 'rgba(255,255,240,0)'); g.addColorStop(.5, 'rgba(255,255,240,.3)'); g.addColorStop(1, 'rgba(255,255,240,0)');
        F.strokeStyle = g; F.lineWidth = Math.max(3, (P(1, 0)[0] - P(0, 0)[0]) * .08); F.lineCap = 'round'; F.beginPath(); F.moveTo(p1[0], p1[1]); F.lineTo(p2[0], p2[1]); F.stroke();
      });
    });
    if (o.wet !== false) { MH.drops(F, HOOD, o.drops || 18, { seed: 31, rmin: 1.5, rmax: 3.6, a: .6 }); MH.drops(F, BODY, o.drops2 || 16, { seed: 32, rmin: 1.4, rmax: 3.2, a: .5 }); }
    if (o.paper !== false) { MH.paper(F, HOOD, { seed: 41, a: .2 }); MH.paper(F, BODY, { seed: 42, a: .2 }); }
  }

  /* Sanzhar from behind: long dark coat, short black hair, hands in the pockets (elbows out). */
  function sanzharBack(F, P, o = {}) {
    const Q = l => MH.pts(P, l);
    const HAIR = Q([[1.05, .6], [1.0, .35], [1.12, .12], [1.35, .02], [1.6, 0], [1.85, .05], [2.05, .22], [2.1, .45], [2.06, .75], [1.98, 1.0], [1.86, 1.12], [1.75, 1.2], [1.62, 1.1], [1.5, 1.22], [1.38, 1.1], [1.25, 1.16], [1.12, .98]]);
    const NECK = Q([[1.3, 1.05], [1.8, 1.05], [1.86, 1.5], [1.24, 1.5]]);
    const COAT = Q([[.55, 1.72], [1.1, 1.45], [1.55, 1.42], [2.0, 1.45], [2.55, 1.7], [2.8, 2.0], [2.98, 3.2], [3.05, 4.2], [2.86, 4.6], [2.74, 5.6], [2.78, 6.95], [1.55, 7.05], [.36, 6.95], [.4, 5.6], [.26, 4.6], [.08, 4.2], [.16, 3.2], [.32, 2.0]]);
    const LL = Q([[.92, 6.9], [1.4, 6.9], [1.38, 9.16], [.96, 9.16]]), LR = Q([[1.7, 6.9], [2.18, 6.9], [2.16, 9.16], [1.74, 9.16]]);
    const SL = Q([[.66, 9.86], [.8, 9.2], [1.4, 9.14], [1.46, 9.86]]), SR = Q([[1.68, 9.86], [1.72, 9.14], [2.3, 9.2], [2.46, 9.86]]);
    [[LL, '#16171C'], [LR, '#16171C'], [SL, '#0E0E11'], [SR, '#0E0E11'], [NECK, '#121318'], [COAT, '#2B2C33'], [HAIR, '#0D0F14']].forEach(([p, c]) => MH.fill(F, p, c));
    MH.lin(F, COAT, 0, P(0, 1.5)[1], 0, P(0, 7)[1], [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']], 'multiply');
    const ink = (pts, w, a) => MH.ink(F, Q(pts), { w: w || 2.4, color: '#08080A', alpha: a == null ? .9 : a, w0: .15, w1: .15 });
    ink([[1.55, 5.2], [1.55, 7.02]], 2.4); ink([[.6, 2.2], [.5, 3.4], [.38, 4.4]], 2.2, .7); ink([[2.5, 2.2], [2.62, 3.4], [2.76, 4.4]], 2.2, .7);
    ink([[1.0, 2.0], [1.55, 2.06], [2.1, 2.0]], 1.8, .6); ink([[.8, 5.0], [.86, 6.9]], 2, .6); ink([[2.3, 5.0], [2.26, 6.9]], 2, .6);
    MH.ink(F, COAT.concat([COAT[0]]), { w: 2.4, color: '#050507', alpha: .9, closed: true });
    const lt = o.light || { dir: [.3, -1], color: '#FFD58E', a: .9 }, cl = o.cool;
    [HAIR, COAT, SL, SR].forEach(p => MH.rim(F, p, lt.dir, { w: o.rimW || 4, color: lt.color, a: lt.a, blur: 1.5 }));
    if (cl) [HAIR, COAT, LL, LR].forEach(p => MH.rim(F, p, cl.dir, { w: (o.rimW || 4) * .7, color: cl.color, a: cl.a, blur: 2 }));
    if (o.paper !== false) MH.paper(F, COAT, { seed: 51, a: .22, blend: 'overlay' });
  }
  window.MB = { mereyBack, sanzharBack };

  // P6 — Merey stepping off the kerb (back view, hood up), lit by the cyan signal ahead-right and warm lamps
  P_.register('merey_cross', { w: 600, h: 1200, alpha: true, seed: 6601, kind: 'char' }, async (k) => {
    const F = L.layer(600, 1200), U = 112, P = MH.grid(300 - 1.5 * U, 1192 - 9.8 * U, U, U);
    mereyBack(F, P, { step: 1, light: { dir: [.7, -1], color: '#8FF0DC', a: .85 }, cool: { dir: [-1, -.3], color: '#FFD58E', a: .5 }, rimW: 4.5 });
    // cool night tint over everything (she stands in a dark street)
    const t = L.layer(600, 1200); L.fill(t, '#9AA3BC'); t.globalCompositeOperation = 'destination-in'; t.drawImage(F.canvas, 0, 0, 600, 1200);
    L.blit(F, t, { op: 'multiply', alpha: .4 });
    L.cleanAlpha(F); return F;
  });

  // P7 — over-the-shoulder foreground: hood + shoulder, huge, bottom-left, soft focus; lamp light ahead-right
  P_.register('ots_merey_fg', { w: 1080, h: 1512, alpha: true, seed: 7701, kind: 'layer' }, async (k) => {
    const F = L.layer(1080, 1512), U = 240, P = MH.grid(-230, 900, U, U);
    mereyBack(F, P, { step: 0, light: { dir: [.8, -1], color: '#FFD58E', a: .95 }, cool: { dir: [-1, .1], color: '#9FB6D8', a: .4 }, rimW: 9, drops: 40, drops2: 24 });
    const t = L.layer(1080, 1512); L.fill(t, '#A3ABC2'); t.globalCompositeOperation = 'destination-in'; t.drawImage(F.canvas, 0, 0, 1080, 1512);
    L.blit(F, t, { op: 'multiply', alpha: .35 });
    const out = L.layer(1080, 1512); L.blit(out, L.blurred(F, 7), {}); L.blit(out, L.blurred(F, 2.5), { alpha: .5 });
    L.cleanAlpha(out); return out;
  });

  // P8 — the two of them at the parapet, from behind (small)
  P_.register('roof_pair', { w: 540, h: 540, alpha: true, seed: 8802, kind: 'char' }, async (k) => {
    const F = L.layer(540, 540);
    const neon = { dir: [.8, -1], color: '#8FF0DC', a: .85 }, warm = { dir: [-1, -.2], color: '#FFD58E', a: .45 };
    sanzharBack(F, MH.grid(292, 532 - 9.86 * 50.5, 50.5, 50.5), { light: neon, cool: warm, rimW: 2.6, paper: false });
    mereyBack(F, MH.grid(110, 532 - 9.8 * 44.5, 44.5, 44.5), { step: 0, light: neon, cool: warm, rimW: 2.4, drops: 6, drops2: 4, paper: false });
    const t = L.layer(540, 540); L.fill(t, '#9AA3BC'); t.globalCompositeOperation = 'destination-in'; t.drawImage(F.canvas, 0, 0, 540, 540);
    L.blit(F, t, { op: 'multiply', alpha: .4 });
    L.cleanAlpha(F); return F;
  });
})();
