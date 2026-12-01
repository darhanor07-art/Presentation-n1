/* v2 · page 2 — the kitchen at dawn: one кесе on the дастарқан, rain on the window, a five-storey block outside.
   Contract: glass rect x .12–.88, y .08–.58 (the engine draws the fog + Merey's writing on it), sill y .60,
   table y .64–1.0, the кесе centred at (.64,.74). merey_table (seated, 3/4 back) and mother_hand are separate keys. */
(function () {
  const P_ = window.PAINT, L = P_.lib, MH = window.MH;

  /* a кесе (handleless tea bowl), white porcelain with a cobalt cotton-boll band, seen from slightly above */
  function kese(c, x, y, r, o = {}) {
    const h = r * .82;
    c.save();
    // shadow on the cloth
    c.fillStyle = 'rgba(40,30,20,.28)'; c.beginPath(); c.ellipse(x + r * .12, y + h * .98, r * 1.05, r * .26, 0, 0, 7); c.fill();
    // body (bowl): from rim ellipse down to a small foot
    c.beginPath(); c.moveTo(x - r, y); c.bezierCurveTo(x - r * .98, y + h * .65, x - r * .5, y + h, x - r * .32, y + h);
    c.lineTo(x + r * .32, y + h); c.bezierCurveTo(x + r * .5, y + h, x + r * .98, y + h * .65, x + r, y); c.closePath();
    let g = c.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, '#C9CCD6'); g.addColorStop(.35, '#F6F5F1'); g.addColorStop(.75, '#E4E3E0'); g.addColorStop(1, '#AEB2BE');
    c.fillStyle = g; c.fill();
    // cobalt band with simple cotton-boll motif
    c.save(); c.clip();
    c.fillStyle = '#2F4E9A'; c.fillRect(x - r, y + h * .2, r * 2, h * .12);
    for (let i = -4; i <= 4; i++) {            // cobalt leaf pairs (a simple folk motif) with a dot between them
      const bx = x + i * r * .26, by = y + h * .54; c.fillStyle = '#2F4E9A';
      c.beginPath(); c.ellipse(bx - r * .045, by, r * .03, r * .085, -.55, 0, 7); c.fill();
      c.beginPath(); c.ellipse(bx + r * .045, by, r * .03, r * .085, .55, 0, 7); c.fill();
      c.beginPath(); c.arc(bx + r * .13, by + r * .02, r * .018, 0, 7); c.fill(); }
    c.fillStyle = '#2F4E9A'; c.fillRect(x - r, y + h * .74, r * 2, h * .035);
    c.restore();
    // rim + tea
    c.fillStyle = '#F7F6F2'; c.beginPath(); c.ellipse(x, y, r, r * .3, 0, 0, 7); c.fill();
    g = c.createRadialGradient(x - r * .2, y - r * .05, r * .05, x, y, r * .9); g.addColorStop(0, '#B4652A'); g.addColorStop(.7, '#7A3A16'); g.addColorStop(1, '#4E2410');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y + r * .02, r * .88, r * .25, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,230,200,.35)'; c.beginPath(); c.ellipse(x - r * .3, y - r * .02, r * .25, r * .05, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(40,40,60,.5)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, r, r * .3, 0, 0, 7); c.stroke();
    c.restore();
  }
  window.MHkese = kese;

  P_.register('kitchen_bg', { w: 1080, h: 1512, alpha: false, seed: 2201, kind: 'plate' }, async (k) => {
    const W = 1080, H = 1512, c = L.layer(W, H);
    const gx0 = 130, gx1 = 950, gy0 = 121, gy1 = 877;           // glass rect
    /* ---- outside: dawn, rain, the five-storey block across the yard ---- */
    const out = L.layer(W, H);
    L.vgrad(out, [[0, '#53698A'], [.45, '#7F93AE'], [1, '#5E6E86']], gy0, gy1);
    L.paint(out, (b, rnd) => { for (let i = 0; i < 6; i++) { L.wc(b, i % 2 ? '#8EA0BA' : '#6B7F9E', 60, .35, .5); L.poly(b, L.blobPts(rnd.range(gx0, gx1), rnd.range(gy0, gy0 + 260), rnd.range(160, 300), rnd.range(50, 90), { n: 9, rough: .3, rnd })); } }, { seed: 4 });
    // the block (khrushchyovka): panel facade, windows grid, enclosed balconies, a few warm windows
    const bx0 = gx0 - 40, bx1 = gx1 + 60, by0 = gy0 + 210;
    MH.fill(out, [[bx0, by0], [bx1, by0 - 40], [bx1, gy1 + 40], [bx0, gy1 + 40]], '#5D6678', { smooth: false });
    L.paint(out, (b, rnd) => { for (let i = 0; i < 8; i++) { L.wc(b, i % 2 ? '#4E5668' : '#6A7386', 70, .2, .6); L.poly(b, [[bx0 + i * 120, by0 - 5 * i], [bx0 + i * 120 + 140, by0 - 5 * i - 6], [bx0 + i * 120 + 140, gy1 + 40], [bx0 + i * 120, gy1 + 40]]); } }, { seed: 5 });
    const rnd = L.rng(12);
    for (let row = 0; row < 5; row++) for (let col = 0; col < 7; col++) {
      const x = bx0 + 40 + col * 132, y = by0 + 26 + row * 112 - col * 5, w = 64, h = 62;
      const lit = rnd.chance(.18), warm = lit ? (rnd.chance(.7) ? '#F2C230' : '#FFE2A8') : null;
      MH.fill(out, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lit ? warm : '#2E3646', { smooth: false });
      if (lit) L.windowLight(out, x, y, w, h, warm, { a: .9, glowA: .3 });
      else { MH.fill(out, [[x + 4, y + 4], [x + w * .45, y + 4], [x + w * .45, y + h * .6], [x + 4, y + h * .6]], 'rgba(150,170,200,.18)', { smooth: false }); }
      MH.ink(out, [[x + w / 2, y], [x + w / 2, y + h]], { w: 3, color: '#8A93A4', smooth: false, alpha: .8 });
      if (col % 3 === 1) {   // enclosed balcony with mismatched glazing
        MH.fill(out, [[x - 18, y + h - 6], [x + w + 18, y + h - 6], [x + w + 18, y + h + 34], [x - 18, y + h + 34]], rnd.chance(.5) ? '#7C8597' : '#6E7788', { smooth: false });
        for (let q = 0; q < 4; q++) MH.ink(out, [[x - 18 + q * 30, y + h - 6], [x - 18 + q * 30, y + h + 34]], { w: 2, color: '#4A5263', smooth: false, alpha: .8 });
      }
    }
    // a wet poplar on the left of the yard + wires
    L.paint(out, (b, rnd) => { L.wc(b, '#3E4D58', 90, .4, .7); L.poly(b, L.blobPts(gx0 + 110, gy0 + 380, 170, 330, { n: 14, rough: .45, rnd })); L.wc(b, '#2C3842', 90, .3, .6); L.poly(b, L.blobPts(gx0 + 140, gy0 + 470, 120, 220, { n: 12, rough: .45, rnd })); }, { seed: 7 });
    L.wires(out, { pts: [[gx0 - 20, gy0 + 150], [gx1 + 30, gy0 + 120]], sag: 40, color: '#2A3140', hl: '#8EA0BA', w: 2 });
    L.rain(out, { n: 600, ang: 8, len: [30, 80], color: '#C9D6E4', w: .6, seed: 8, alpha: .55 });
    const blurOut = L.blurred(out, 4);
    /* ---- interior: wall, window frame with форточка, sill, table with дастарқан, the кесе ---- */
    L.vgrad(c, [[0, '#2B3346'], [.6, '#323B50'], [1, '#262C3C']]);
    L.paint(c, (b, rnd) => { for (let i = 0; i < 7; i++) { L.wc(b, i % 2 ? '#39435A' : '#252C3D', 55, .4, .7); L.poly(b, L.blobPts(rnd.range(0, W), rnd.range(0, H), rnd.range(200, 420), rnd.range(160, 380), { n: 10, rough: .4, rnd })); } }, { seed: 9 });
    // glass view (soft-focus outside)
    c.save(); c.beginPath(); c.rect(gx0, gy0, gx1 - gx0, gy1 - gy0); c.clip(); c.drawImage(blurOut.canvas, 0, 0, W, H); c.restore();
    // frame (old white-painted wood, in cool dawn shadow)
    const FR = '#B9C1CF', FRs = '#8C96A8';
    const bar = (x0, y0, x1, y1, col) => MH.fill(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], col, { smooth: false });
    bar(gx0 - 34, gy0 - 34, gx1 + 34, gy0, FR); bar(gx0 - 34, gy1, gx1 + 34, gy1 + 24, FR);
    bar(gx0 - 34, gy0 - 34, gx0, gy1 + 24, FR); bar(gx1, gy0 - 34, gx1 + 34, gy1 + 24, FRs);
    bar(532, gy0, 556, gy1, FR);                                           // centre mullion
    bar(gx0, 330, 532, 350, FR);                                           // the форточка transom (top-left vent pane)
    bar(328, gy0, 344, 330, FR);
    [[gx0, gy0, gx1, gy1]].forEach(() => { MH.ink(c, [[gx0, gy0], [gx1, gy0], [gx1, gy1], [gx0, gy1], [gx0, gy0]], { w: 3, color: '#5E6779', smooth: false, alpha: .8 }); });
    MH.ink(c, [[gx0 - 34, gy0 - 34], [gx1 + 34, gy0 - 34]], { w: 2, color: '#E6ECF4', smooth: false, alpha: .6 });
    // sill
    MH.fill(c, [[gx0 - 70, gy1 + 24], [gx1 + 70, gy1 + 24], [gx1 + 90, gy1 + 64], [gx0 - 90, gy1 + 64]], '#C8CFDA', { smooth: false });
    MH.fill(c, [[gx0 - 90, gy1 + 64], [gx1 + 90, gy1 + 64], [gx1 + 90, gy1 + 84], [gx0 - 90, gy1 + 84]], '#8E98AA', { smooth: false });
    // potted aloe on the sill (right)
    MH.fill(c, [[800, gy1 - 10], [870, gy1 - 10], [860, gy1 + 30], [810, gy1 + 30]], '#9A5B3C', { smooth: false });
    [[835, gy1 - 10, 790, gy1 - 90], [835, gy1 - 10, 845, gy1 - 120], [835, gy1 - 10, 885, gy1 - 80], [835, gy1 - 10, 812, gy1 - 110]]
      .forEach(([a, b2, x2, y2]) => MH.ink(c, [[a, b2], [(a + x2) / 2 + 6, (b2 + y2) / 2], [x2, y2]], { w: 12, color: '#4E6B54', w0: 1, w1: .05, taper: 1 }));
    // table + дастарқан (cream cloth with a ram's-horn ornament band along the front edge)
    const ty = 968;
    MH.fill(c, [[-20, ty], [W + 20, ty - 18], [W + 20, H + 10], [-20, H + 10]], '#E8E1D2', { smooth: false });
    L.paint(c, (b, rnd) => { for (let i = 0; i < 6; i++) { L.wc(b, i % 2 ? '#DCD2BF' : '#F1EBDF', 60, .3, .6); L.poly(b, L.blobPts(rnd.range(0, W), rnd.range(ty, H), rnd.range(200, 380), rnd.range(80, 160), { n: 9, rough: .3, rnd })); } }, { seed: 11 });
    const oy = 1420;
    for (let x = -40; x < W + 40; x += 90) {           // қошқар мүйіз (ram's horn) motif, simplified
      MH.ink(c, [[x, oy], [x + 20, oy - 28], [x + 44, oy - 22], [x + 40, oy - 6], [x + 28, oy - 10]], { w: 5, color: '#9C3B2E', w0: .6, w1: .6, alpha: .75 });
      MH.ink(c, [[x + 90, oy], [x + 70, oy - 28], [x + 46, oy - 22], [x + 50, oy - 6], [x + 62, oy - 10]], { w: 5, color: '#9C3B2E', w0: .6, w1: .6, alpha: .75 });
    }
    MH.ink(c, [[-20, oy + 18], [W + 20, oy + 10]], { w: 4, color: '#9C3B2E', smooth: false, alpha: .7 });
    MH.ink(c, [[-20, oy - 46], [W + 20, oy - 54]], { w: 3, color: '#9C3B2E', smooth: false, alpha: .6 });
    // light: cool dawn from the window onto wall/table, warm lamp pool from the left (the kitchen bulb)
    L.glow(c, 540, 500, 700, '#9FB6D8', .22);
    L.glow(c, 120, 1100, 620, '#FFC36A', .25);
    MH.lin(c, [[-20, ty - 30], [W + 20, ty - 48], [W + 20, H + 10], [-20, H + 10]], 0, ty, 0, H, [[0, 'rgba(170,190,220,.25)'], [1, 'rgba(0,0,0,0)']], 'screen');
    // table depth: cool far edge, warm lamp pool, darker near edge; soft cloth folds
    { const T = [[-20, ty], [W + 20, ty - 18], [W + 20, H + 10], [-20, H + 10]];
      MH.lin(c, T, 0, ty, 0, H, [[0, 'rgba(70,85,120,.45)'], [.25, 'rgba(70,85,120,.0)'], [.7, 'rgba(60,40,30,.0)'], [1, 'rgba(40,30,30,.55)']], 'multiply');
      MH.lin(c, T, 0, 0, W, 0, [[0, 'rgba(255,190,110,.18)'], [.5, 'rgba(0,0,0,0)'], [1, 'rgba(40,50,80,.25)']], 'source-atop');
      [[240, ty + 30, 200, H], [560, ty + 20, 590, H], [900, ty + 10, 960, H]].forEach(([x0, y0, x1, y1]) => MH.ink(c, [[x0, y0], [(x0 + x1) / 2 + 10, (y0 + y1) / 2], [x1, y1]], { w: 26, color: 'rgba(120,100,80,.10)', w0: .3, w1: .8 }));
      MH.fill(c, [[gx0 - 90, gy1 + 84], [gx1 + 90, gy1 + 84], [gx1 + 90, gy1 + 110], [gx0 - 90, gy1 + 110]], 'rgba(20,25,40,.35)', { smooth: false, blur: 8 }); }
    // the one кесе (steam drawn by the engine), and the empty place opposite (no cup)
    kese(c, 691, 1100, 58);
    // drops on the glass (static) — the engine adds moving drops on top
    MH.drops(c, [[gx0, gy0], [gx1, gy0], [gx1, gy1], [gx0, gy1]], 40, { seed: 15, rmin: 2, rmax: 4.5, a: .28 });
    L.bloom(c, { blur: 22, a: .2 }); L.grain(c, { a: .05, seed: 13 }); L.vignette(c, .3);
    return c;
  });
})();
