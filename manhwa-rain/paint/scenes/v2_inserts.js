/* v2 · inserts — hand_grab (P6) and watch_0317 (P7, P9).
   Hand proportions measured on a grid over refs/_src/sanzhar_heads.jpg (panel 6: left wrist, steel watch). */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;
  const SK = { skin: '#F1D3C6', sh: '#D7A99B', deep: '#B98276', line: '#7A4A44', nail: '#F6DCD4' };

  function watchFace(c, x, y, r, o = {}) {
    // case, dial, 12 indices, hands stopped at 03:17 (hour hand just past 3, minute hand on 17)
    let g = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r * 1.08);
    g.addColorStop(0, '#E9ECEF'); g.addColorStop(.6, '#8E959E'); g.addColorStop(1, '#3E434A');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.08, 0, 7); c.fill();
    c.fillStyle = '#2A2D33'; c.beginPath(); c.arc(x, y, r * .97, 0, 7); c.fill();
    g = c.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r * .95);
    g.addColorStop(0, '#FBFAF6'); g.addColorStop(1, '#D9D6CC');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * .93, 0, 7); c.fill();
    c.strokeStyle = '#3A3D44'; c.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 - Math.PI / 2, r0 = r * (i % 3 ? .78 : .7), r1 = r * .86;
      c.lineWidth = r * (i % 3 ? .03 : .055);
      c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke();
    }
    for (let i = 0; i < 60; i++) { if (i % 5 === 0) continue; const a = i / 60 * Math.PI * 2 - Math.PI / 2; c.lineWidth = r * .01; c.beginPath(); c.moveTo(x + Math.cos(a) * r * .84, y + Math.sin(a) * r * .84); c.lineTo(x + Math.cos(a) * r * .87, y + Math.sin(a) * r * .87); c.stroke(); }
    const hand = (ang, len, w, col) => { const a = ang - Math.PI / 2; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - Math.cos(a) * r * .12, y - Math.sin(a) * r * .12); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke(); };
    hand((3 + 17 / 60) / 12 * Math.PI * 2, r * .5, r * .07, '#24272D');     // hour
    hand(17 / 60 * Math.PI * 2, r * .78, r * .045, '#24272D');               // minute
    hand(0, r * .8, r * .015, '#A2363A');                                     // second hand, stopped at 12
    c.fillStyle = '#24272D'; c.beginPath(); c.arc(x, y, r * .06, 0, 7); c.fill();
    // crystal reflections (a warm lamp streak) — the glass is dry
    c.save(); c.beginPath(); c.arc(x, y, r * .93, 0, 7); c.clip();
    c.globalCompositeOperation = 'screen';
    g = c.createLinearGradient(x - r, y - r, x + r * .2, y + r * .2); g.addColorStop(0, 'rgba(255,230,190,.0)'); g.addColorStop(.45, 'rgba(255,230,190,.28)'); g.addColorStop(.6, 'rgba(255,230,190,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
    // crown
    c.fillStyle = '#8E959E'; c.fillRect(x + r * 1.06, y - r * .12, r * .16, r * .24);
  }

  P_.register('watch_0317', { w: 900, h: 640, alpha: false, seed: 9317, kind: 'plate' }, async (k) => {
    const W = 900, H = 640, c = L.layer(W, H);
    L.vgrad(c, [[0, '#121826'], [1, '#1E283A']]);
    L.bokeh(c, { n: 26, area: { x0: 0, y0: 0, x1: W, y1: H }, rmin: 16, rmax: 48, colors: [['#F2C230', 2], ['#FFE2A8', 1], ['#7FA0C8', 2]], a: .4, ring: .5, seed: 3 });
    L.rain(c, { n: 260, ang: 10, len: [30, 80], color: '#9FB4CC', w: .5, seed: 4, alpha: .4 });
    const F = L.layer(W, H);
    // coat sleeve (right), knit cuff, wrist across the frame
    MH.fill(F, [[620, 80], [910, 40], [910, 640], [640, 640], [600, 470], [585, 230]], '#25262C', { smooth: false });
    MH.fill(F, [[520, 130], [640, 110], [655, 560], [530, 560]], '#111216', { smooth: false });
    for (let x = 530; x < 650; x += 11) MH.ink(F, [[x, 125], [x + 4, 555]], { w: 2, color: '#24252B', smooth: false });
    const WR = [[-20, 190], [540, 150], [545, 520], [-20, 560]];
    MH.fill(F, WR, SK.skin, { smooth: false });
    MH.lin(F, WR, 0, 150, 0, 560, [[0, 'rgba(255,255,255,0)'], [.55, 'rgba(160,90,80,.0)'], [1, 'rgba(150,80,70,.45)']], 'multiply');
    MH.ink(F, [[-20, 192], [540, 152]], { w: 3, color: SK.line, smooth: false, alpha: .8 });
    MH.ink(F, [[-20, 558], [545, 518]], { w: 3, color: SK.line, smooth: false, alpha: .8 });
    // strap
    MH.fill(F, [[300, 160], [450, 150], [460, 530], [310, 545]], '#16161A', { smooth: false });
    MH.ink(F, [[305, 170], [312, 538]], { w: 2, color: '#3A3B42', smooth: false }); MH.ink(F, [[448, 160], [455, 525]], { w: 2, color: '#3A3B42', smooth: false });
    watchFace(F, 378, 342, 150);
    MH.rim(F, WR, [-1, -.6], { w: 4, color: '#FFD9A8', a: .7, blur: 2 });
    MH.paper(F, WR, { seed: 6, a: .15 });
    L.blit(c, F, {});
    L.bloom(c, { blur: 18, a: .2 }); L.grain(c, { a: .05, seed: 9 }); L.vignette(c, .35);
    return c;
  });

  P_.register('hand_grab', { w: 960, h: 640, alpha: false, seed: 6602, kind: 'plate' }, async (k) => {
    const W = 960, H = 640, c = L.layer(W, H);
    L.vgrad(c, [[0, '#0F1522'], [1, '#1C2536']]);
    L.glow(c, 40, 260, 460, '#FFF1C8', .32); L.glow(c, 20, 280, 150, '#FFFFFF', .45);           // the headlight glare (left)
    L.bokeh(c, { n: 18, area: { x0: 300, y0: 0, x1: W, y1: H }, rmin: 14, rmax: 40, colors: [['#5FD3C0', 2], ['#F2C230', 1], ['#9DB6FF', 1]], a: .35, ring: .5, seed: 5 });
    const rainL = L.layer(W, H); L.rain(rainL, { n: 380, ang: 10, len: [30, 90], color: '#C8D6E6', w: .6, seed: 7, alpha: .55 });
    L.blit(c, rainL, { op: 'screen' });
    const U = 96, P = MH.grid(20, -40, U, 76.2 * 1.06), Q = l => MH.pts(P, l);
    const F = L.layer(W, H);
    // her wet mustard sleeve, passing left → right under his hand
    const SLV = Q([[-.6, 4.5], [2.0, 4.35], [4.0, 4.4], [5.4, 4.6], [5.5, 7.1], [4.0, 7.35], [2.0, 7.4], [-.6, 7.5]]);
    MH.fill(F, SLV, '#D6B23E');
    MH.lin(F, SLV, 0, P(0, 4.4)[1], 0, P(0, 7.4)[1], [[0, 'rgba(255,250,220,.35)'], [.3, 'rgba(0,0,0,0)'], [.75, 'rgba(70,45,0,.25)'], [1, 'rgba(70,45,0,.55)']], 'source-atop');
    MH.fill(F, Q([[4.5, 4.5], [5.4, 4.6], [5.5, 7.1], [4.6, 7.2]]), '#B8952E');                    // turned-up cuff
    MH.ink(F, Q([[4.5, 4.5], [4.6, 7.2]]), { w: 2.6, color: '#6E5512', alpha: .8 });
    [[[.5, 4.6], [.9, 5.8], [1.0, 7.2]], [[3.2, 4.5], [3.4, 6.0], [3.3, 7.3]]].forEach(f => MH.ink(F, Q(f), { w: 2.2, color: '#8A6A1A', alpha: .5, w0: .1, w1: .1 }));
    // his coat sleeve + knit cuff + wrist
    MH.fill(F, Q([[7.2, 2.9], [10.6, 2.0], [10.6, 7.6], [7.4, 7.4], [6.9, 6.3], [6.9, 3.6]]), '#25262C');
    MH.fill(F, Q([[6.5, 3.15], [7.35, 3.05], [7.42, 6.3], [6.58, 6.05]]), '#111216');
    for (let g = 6.6; g < 7.35; g += .12) MH.ink(F, Q([[g, 3.12], [g + .03, 6.15]]), { w: 1.8, color: '#25262B', smooth: false });
    const WRIST = Q([[4.8, 3.32], [6.7, 3.18], [6.72, 5.9], [4.8, 6.0]]);
    MH.fill(F, WRIST, SK.skin);
    // back of the hand on top of her sleeve, knuckles at the left, fingers wrapping DOWN the near side of the sleeve
    const HAND = Q([[4.85, 3.3], [3.8, 2.98], [2.7, 2.78], [2.0, 2.86], [1.42, 3.25], [1.05, 3.85], [.95, 4.6], [1.1, 4.95], [2.0, 5.1], [3.2, 5.15], [4.3, 5.3], [4.85, 5.9]]);
    MH.fill(F, HAND, SK.skin);
    const FING = [
      [[1.15, 4.3], [1.0, 5.3], [1.05, 6.3], [1.3, 6.85], [1.62, 6.9], [1.72, 6.4], [1.62, 5.4], [1.68, 4.6]],
      [[1.72, 4.55], [1.66, 5.5], [1.74, 6.6], [2.0, 7.08], [2.34, 7.06], [2.4, 6.5], [2.3, 5.5], [2.38, 4.7]],
      [[2.42, 4.7], [2.38, 5.6], [2.48, 6.6], [2.72, 7.0], [3.04, 6.95], [3.08, 6.4], [3.0, 5.6], [3.08, 4.8]],
      [[3.12, 4.82], [3.1, 5.6], [3.2, 6.35], [3.42, 6.7], [3.7, 6.62], [3.7, 6.1], [3.62, 5.5], [3.72, 4.95]]];
    FING.forEach(f => { const p = Q(f); MH.fill(F, p, SK.skin); MH.lin(F, p, P(1, 4.6)[0], P(1, 4.6)[1], P(1, 7)[0], P(1, 7)[1], [[0, 'rgba(0,0,0,0)'], [1, 'rgba(160,90,80,.35)']], 'multiply'); });
    // knuckle planes, tendons, nails, finger joints (lost-and-found brown-red line like the ref)
    MH.cel(F, HAND, Q([[1.0, 3.95], [1.45, 3.4], [2.0, 3.12], [2.0, 3.6], [1.5, 4.1], [1.1, 4.6]]), SK.sh, { alpha: .8, soft: 3 });
    MH.cel(F, HAND, Q([[2.0, 5.1], [3.2, 5.15], [4.3, 5.3], [4.85, 5.9], [4.85, 5.4], [3.6, 4.7], [2.2, 4.62]]), SK.sh, { alpha: .65, soft: 4 });
    [[[1.9, 3.55], [3.4, 3.7], [4.6, 3.95]], [[2.0, 4.1], [3.5, 4.2], [4.6, 4.5]]].forEach(t => MH.ink(F, Q(t), { w: 1.6, color: SK.deep, alpha: .45, w0: .2, w1: .2 }));
    FING.forEach((f, i) => { const tip = f[3], base = f[1]; MH.ink(F, Q([[base[0] + .05, base[1] + .5], [base[0] + .4, base[1] + .55]]), { w: 1.6, color: SK.deep, alpha: .5 });
      const [nx, ny] = P(tip[0] + .15, tip[1] - .15); F.fillStyle = SK.nail; F.beginPath(); F.ellipse(nx, ny, 7, 9, .3, 0, 7); F.fill(); });
    [HAND].concat(FING.map(f => Q(f))).forEach(p => MH.ink(F, p.concat([p[0]]), { w: 2.4, color: SK.line, alpha: .85, closed: true }));
    // the steel watch on his wrist (stopped)
    MH.fill(F, Q([[5.35, 3.05], [6.2, 3.0], [6.28, 6.05], [5.42, 6.1]]), '#16161A');
    { const [x, y] = P(5.82, 4.55); watchFace(F, x, y, 70); }
    // night tone on skin (keeps it from reading as a white glove), then the headlight rim
    { const t = L.layer(W, H); MH.fill(t, HAND, '#B9BCCF'); FING.forEach(f => MH.fill(t, Q(f), '#B9BCCF')); MH.fill(t, WRIST, '#B9BCCF');
      L.blit(F, t, { op: 'multiply', alpha: .7 }); }
    MH.air(F, HAND, P(1.2, 3.6)[0], P(1.2, 3.6)[1], 160, '#FFE9C8', .35, 'screen');
    // light: headlight from the left → hot rim on the knuckles and the sleeve top; cool on the right
    MH.rim(F, HAND, [-1, -.4], { w: 5, color: '#FFF4D6', a: .9, blur: 1.5 });
    FING.forEach(f => MH.rim(F, Q(f), [-1, -.2], { w: 3.5, color: '#FFF4D6', a: .8, blur: 1.2 }));
    MH.rim(F, SLV, [-.3, -1], { w: 5, color: '#FFF4D6', a: .85, blur: 2 });
    // wet sleeve (beads + streaks) — his hand stays dry
    MH.drops(F, SLV, 46, { seed: 13, rmin: 2.5, rmax: 6, a: .8 });
    MH.paper(F, SLV, { seed: 8, a: .2 }); MH.paper(F, HAND, { seed: 9, a: .12 });
    L.blit(c, L.blurred(F, 14), { op: 'multiply', alpha: .3 });
    L.blit(c, F, {});
    // rain in front, kept off his hand
    const fr = L.layer(W, H); L.rain(fr, { n: 160, ang: 10, len: [50, 130], color: '#DDE7F2', w: .8, seed: 11, alpha: .55 });
    const m = L.layer(W, H); MH.fill(m, HAND, '#000'); FING.forEach(f => MH.fill(m, Q(f), '#000'));
    fr.save(); fr.globalCompositeOperation = 'destination-out'; fr.drawImage(L.blurred(m, 6).canvas, 0, 0, W, H); fr.restore();
    L.blit(c, fr, { op: 'screen' });
    L.bloom(c, { blur: 20, a: .15 }); L.grain(c, { a: .05, seed: 12 }); L.vignette(c, .3);
    return c;
  });
})();
