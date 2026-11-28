/* Page 8 — roof_sky (cloud break + city glow), roof_deck (parapet at y~.62, water tank, back of neon sign, puddles) */
(function () {
  const P = PAINT, L = P.lib, PAL = L.PAL;
  const SIG = '#5FD3C0';

  P.register('roof_sky', { w: 1080, h: 1890, alpha: false, seed: 801 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer();
    L.sky(c, { top: '#0a0f17', mid: '#1f2b3a', low: '#42566c', seed: 81, glowY: H * .95, glowA: .55, glow: '#9a7a4a', contrast: 1.4, washes: 16, strokes: 80 });
    // the break in the clouds: a luminous cool opening
    const bx = W * .42, by = H * .34;
    L.glow(c, bx, by, 620, '#9fb6cc', .55, 'screen'); L.glow(c, bx, by, 300, '#dbe8f4', .5, 'screen'); L.glow(c, bx, by, 110, '#ffffff', .4, 'screen');
    // cloud masses closing around the break (dark glazes), then rim light on their edges
    L.glaze(c, [{ color: '#0e1621', op: 150 }], (b, i, rnd) => { for (let j = 0; j < 16; j++) { const a = j / 16 * 6.283; b.polygon(L.blobPts(bx + Math.cos(a) * (330 + rnd() * 120), by + Math.sin(a) * (260 + rnd() * 100), 160 + rnd() * 200, 90 + rnd() * 120, { n: 14, rough: .35, rnd })); } }, { seed: 811, bleed: .4, tex: .6, border: .05, alpha: .75 });
    L.paint(c, (b, rnd) => { b.set('pastel', '#000', 1); for (let j = 0; j < 60; j++) { const a = rnd() * 6.283, d = 160 + rnd() * 150; const x = bx + Math.cos(a) * d * 1.3, y = by + Math.sin(a) * d; b.line(x, y, x + Math.cos(a + 1.57) * 80, y + Math.sin(a + 1.57) * 40); } }, { seed: 812, mode: 'mask', color: '#c5d0da', alpha: .25, gain: 1.5 });
    // sunrise-like city glow at the base
    L.glow(c, W * .5, H * 1.02, 900, '#c98a3a', .35, 'screen'); L.glow(c, W * .2, H * .9, 500, '#7d97b3', .15, 'screen');
    L.fog(c, { y0: H * .75, y1: H, color: '#7d8da0', a: .3, seed: 82 });
    L.rain(c, { n: 200, ang: 10, len: [80, 220], w: 1.2, alpha: .14, color: '#aac0d6', seed: 83 });
    L.vignette(c, .45); L.grain(c, { a: .07 });
    return c;
  });

  P.register('roof_deck', { w: 1080, h: 1512, alpha: true, seed: 802 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd;
    const PB = Math.round(H * .605);     // parapet base line (people's feet are at .62)
    const PT = Math.round(H * .50);      // parapet top edge
    const NX = W * .72, NY = H * .34;    // neon sign centre
    // distant skyline beyond the parapet (soft, atmospheric)
    const far = L.layer(); L.skyline(far, { base: PT + 6, hmin: 60, hmax: 250, wmin: 40, wmax: 110, far: .65, seed: 821, winDens: .35, winSize: [5, 8], fillDown: 0, glazes: 1, antenna: .25 });
    L.blit(c, far, { blur: 1.6 });
    const far2 = L.layer(); L.skyline(far2, { base: PT + 6, hmin: 30, hmax: 130, wmin: 40, wmax: 100, far: .4, seed: 822, winDens: .4, winSize: [6, 9], fillDown: 0, glazes: 1 }); L.blit(c, far2, { alpha: .95 });
    L.fog(c, { y0: PT - 140, y1: PT + 10, color: '#5d7790', a: .4, seed: 83 });
    L.bokeh(c, { n: 18, area: { x0: 0, y0: PT - 120, x1: W, y1: PT }, rmin: 5, rmax: 18, colors: [[PAL.yellow, 4], [PAL.mist, 3], [SIG, 2]], a: .5, seed: 84 });
    // water tank on legs (left)
    const tx = 190, ty = H * .27, tw = 190, th = 230;
    c.save();
    c.strokeStyle = '#060a0f'; c.lineWidth = 12; c.lineCap = 'round'; [[tx - 70, ty + th, tx - 90, PT + 20], [tx + 70, ty + th, tx + 90, PT + 20], [tx, ty + th, tx, PT + 20]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
    c.lineWidth = 7; c.beginPath(); c.moveTo(tx - 82, ty + th + 120); c.lineTo(tx + 82, ty + th + 120); c.moveTo(tx - 78, ty + th + 60); c.lineTo(tx + 80, ty + th + 125); c.stroke();
    const tg = c.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0); tg.addColorStop(0, '#05080c'); tg.addColorStop(.25, '#1b2633'); tg.addColorStop(.45, '#2e3f52'); tg.addColorStop(1, '#04060a'); c.fillStyle = tg;
    c.beginPath(); c.moveTo(tx - tw / 2, ty); c.lineTo(tx - tw / 2, ty + th); c.bezierCurveTo(tx - tw / 2, ty + th + 30, tx + tw / 2, ty + th + 30, tx + tw / 2, ty + th); c.lineTo(tx + tw / 2, ty); c.bezierCurveTo(tx + tw / 2, ty - 50, tx - tw / 2, ty - 50, tx - tw / 2, ty); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 5; [.3, .62].forEach(t => { c.beginPath(); c.moveTo(tx - tw / 2, ty + th * t); c.quadraticCurveTo(tx, ty + th * t + 20, tx + tw / 2, ty + th * t); c.stroke(); });
    c.strokeStyle = 'rgba(160,200,215,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx - tw / 2 + 4, ty + 6); c.lineTo(tx - tw / 2 + 4, ty + th); c.stroke(); // rim from the neon side is on the right
    c.strokeStyle = L.rgba(SIG, .55); c.lineWidth = 3; c.beginPath(); c.moveTo(tx + tw / 2 - 3, ty + 6); c.lineTo(tx + tw / 2 - 3, ty + th); c.stroke();
    c.restore();
    // antenna + wires
    c.save(); c.strokeStyle = '#05080c'; c.lineWidth = 4; c.beginPath(); c.moveTo(470, PT); c.lineTo(470, H * .26); c.moveTo(440, H * .31); c.lineTo(500, H * .31); c.moveTo(450, H * .34); c.lineTo(490, H * .34); c.stroke(); c.restore();
    L.wires(c, { pts: [[470, H * .26], [W * .5, H * .3], [NX - 200, H * .29]], sag: 24, w: 2 });
    // neon sign from behind: steel frame, struts, catwalk, neon spilling around the edges
    const sw = 400, sh = 250, sx0 = NX - sw / 2, sy0 = NY - sh / 2;
    L.glow(c, NX, NY, 560, SIG, .3, 'screen'); L.glow(c, NX, NY, 260, '#9bf0e0', .25, 'screen');
    c.save();
    c.strokeStyle = '#05080c'; c.lineWidth = 12; [[sx0 + 40, sy0 + sh, sx0 + 20, PT + 20], [sx0 + sw - 40, sy0 + sh, sx0 + sw - 20, PT + 20], [NX, sy0 + sh, NX, PT + 20]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }); c.lineWidth = 6; c.beginPath(); c.moveTo(sx0 + 30, sy0 + sh + 80); c.lineTo(NX, PT - 30); c.lineTo(sx0 + sw - 30, sy0 + sh + 80); c.stroke();
    const bg = c.createLinearGradient(sx0, sy0, sx0 + sw, sy0 + sh); bg.addColorStop(0, '#070b10'); bg.addColorStop(1, '#10181f'); c.fillStyle = bg; c.fillRect(sx0, sy0, sw, sh);
    // lattice on the back
    c.strokeStyle = 'rgba(70,95,115,.5)'; c.lineWidth = 4; for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(sx0, sy0 + i * sh / 5); c.lineTo(sx0 + sw, sy0 + i * sh / 5); c.stroke(); } for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(sx0 + i * sw / 8, sy0); c.lineTo(sx0 + i * sw / 8 + 30, sy0 + sh); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 10; c.strokeRect(sx0, sy0, sw, sh);
    // neon tubes leaking light around the frame edges and through the gaps
    c.globalCompositeOperation = 'screen'; c.lineCap = 'round';
    const tubes = [[sx0 - 6, sy0 + 18, sx0 + sw + 6, sy0 + 18, SIG], [sx0 - 6, sy0 + sh - 18, sx0 + sw + 6, sy0 + sh - 18, SIG], [sx0 - 8, sy0, sx0 - 8, sy0 + sh, '#fff0b8'], [sx0 + sw + 8, sy0, sx0 + sw + 8, sy0 + sh, SIG], [sx0 + 40, sy0 + sh * .5, sx0 + sw - 40, sy0 + sh * .5, '#9bf0e0']];
    tubes.forEach(([a, b, d, e, col]) => { c.strokeStyle = L.rgba(col, .35); c.lineWidth = 22; c.filter = `blur(${8 * c.q}px)`; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); c.filter = 'none'; c.strokeStyle = L.rgba(col, .95); c.lineWidth = 6; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
    c.restore();
    L.glow(c, NX, NY, 120, '#e8fffb', .55, 'screen');
    // PARAPET: inner face between PT and PB, wet concrete, coping on top
    c.save(); let pg = c.createLinearGradient(0, PT, 0, PB); pg.addColorStop(0, '#2a3644'); pg.addColorStop(.12, '#1a232e'); pg.addColorStop(1, '#0c1219'); c.fillStyle = pg; c.fillRect(-10, PT, W + 20, PB - PT);
    pg = c.createLinearGradient(0, PT - 22, 0, PT + 2); pg.addColorStop(0, '#46586b'); pg.addColorStop(1, '#2a3644'); c.fillStyle = pg; c.fillRect(-10, PT - 20, W + 20, 22);
    c.fillStyle = 'rgba(190,215,235,.55)'; c.fillRect(-10, PT - 21, W + 20, 2.5); c.fillStyle = L.rgba(SIG, .25); c.fillRect(W * .45, PT - 21, W * .5, 2.5);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; for (let x = 70; x < W; x += 180 + (r() * 60 | 0)) { c.beginPath(); c.moveTo(x, PT + 2); c.lineTo(x + (r() - .5) * 6, PB); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-10, PB - 6, W + 20, 6); c.restore();
    // stains and drips on the parapet face (brush)
    L.paint(c, (b, rnd) => { b.set('charcoal', '#000', .9); for (let i = 0; i < 40; i++) { const x = rnd() * W, y = PT + 10 + rnd() * 20; b.line(x, y, x + (rnd() - .5) * 6, y + 30 + rnd() * (PB - PT - 40)); } }, { seed: 823, mode: 'mask', color: '#05080c', alpha: .5, atop: true });
    // roof deck floor: wet tar, seams, puddles with neon reflection
    c.save(); const fg = c.createLinearGradient(0, PB, 0, H); fg.addColorStop(0, '#18222d'); fg.addColorStop(.5, '#0f161e'); fg.addColorStop(1, '#090d13'); c.fillStyle = fg; c.fillRect(-10, PB, W + 20, H - PB + 10);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(540 + i * 14, PB); c.lineTo(540 + i * 220, H); c.stroke(); } for (let i = 1; i < 9; i++) { const y = PB + Math.pow(i / 9, 1.7) * (H - PB); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore();
    const puddles = [[330, 1150, 230, 48], [760, 1290, 290, 62], [540, 1010, 150, 24], [150, 1400, 190, 56], [900, 1070, 130, 20]];
    puddles.forEach(([px, py, rx, ry], i) => {
      const pts = L.blobPts(px, py, rx, ry, { n: 24, rough: .16, rnd: r });
      c.save(); path(pts); c.clip(); const g2 = c.createLinearGradient(px, py - ry, px, py + ry); g2.addColorStop(0, '#2f4458'); g2.addColorStop(.5, '#16222e'); g2.addColorStop(1, '#0b1118'); c.fillStyle = g2; c.fillRect(px - rx, py - ry, rx * 2, ry * 2);
      // neon reflection (teal, long vertical smear toward the sign) + sky
      L.glow(c, NX - 60 + (px - 540) * .15, py, rx * 1.1, SIG, .35, 'screen'); L.glow(c, NX - 60 + (px - 540) * .15, py, rx * .35, '#d9fff8', .5, 'screen'); L.glow(c, px - rx * .5, py, rx * .6, '#9fb6cc', .15, 'screen');
      for (let j = 0; j < 4; j++) { c.strokeStyle = `rgba(200,225,240,${.3 - j * .05})`; c.lineWidth = 1.4; c.beginPath(); c.ellipse(px + (r() - .5) * rx * .8, py + (r() - .5) * ry * .6, 6 + j * 12, (6 + j * 12) * .25, 0, 0, 7); c.stroke(); }
      c.restore();
      c.save(); c.strokeStyle = 'rgba(190,215,235,.5)'; c.lineWidth = 2; path(pts); c.stroke(); c.restore();
    });
    function path(pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
    L.lightStreaks(c, [{ x: NX - 60, y: PB + 20, r: 80, color: SIG, a: .3, len: 560 }, { x: NX - 55, y: PB + 20, r: 18, color: '#d9fff8', a: .45, len: 460 }], { amp: 9, blur: 4 });
    // neon spill onto the parapet and floor
    L.glow(c, NX, PT, 420, SIG, .22, 'screen');
    L.glaze(c, ['#0a1017'], (b, i, rnd) => { for (let j = 0; j < 6; j++) b.polygon(L.blobPts(rnd() * W, PB + rnd() * (H - PB), 200 + rnd() * 240, 80 + rnd() * 160, { n: 14, rough: .3, rnd })); }, { seed: 824, opacity: 100, bleed: .45, tex: .8, border: .05, alpha: .4, atop: true });
    L.bloom(c, { blur: 24, a: .3, boost: 1.4, contrast: 1.6 });
    L.rough(c, { amp: 1.4, seed: 16 }); L.grain(c, { a: .05, atop: true }); L.cleanAlpha(c);
    return c;
  });
})();
