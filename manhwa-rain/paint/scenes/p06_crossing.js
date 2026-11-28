/* Page 6 — crossing_bg (night crossing, cyan-green pedestrian signal), crossing_car (dark car, motion blur, headlights facing RIGHT) */
(function () {
  const P = PAINT, L = P.lib, PAL = L.PAL;
  const SIG = '#5FD3C0';

  P.register('crossing_bg', { w: 1080, h: 1512, alpha: false, seed: 601 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd, HZ = 700;
    L.sky(c, { top: '#0b1018', mid: '#1b2635', low: '#33445a', seed: 61, glowY: HZ, glowA: .4, glow: '#8a6c43', washes: 8, strokes: 40 });
    // far + near skylines
    const far = L.layer(); L.skyline(far, { base: HZ + 10, hmin: 120, hmax: 380, wmin: 50, wmax: 120, far: .6, seed: 611, winDens: .4, winSize: [6, 9], fillDown: 40, glazes: 1 }); L.blit(c, far, { blur: 1.5 });
    const nearL = L.layer(); L.skyline(nearL, { x0: -30, x1: 400, base: HZ + 40, hmin: 380, hmax: 760, wmin: 130, wmax: 230, far: .1, seed: 612, winDens: .3, winSize: [10, 14], fillDown: 40, antenna: .1 });
    const nearR = L.layer(); L.skyline(nearR, { x0: 700, x1: 1110, base: HZ + 40, hmin: 300, hmax: 640, wmin: 120, wmax: 220, far: .15, seed: 613, winDens: .3, winSize: [10, 14], fillDown: 40 });
    L.blit(c, nearL); L.blit(c, nearR);
    L.fog(c, { y0: HZ - 180, y1: HZ + 40, color: '#5d7790', a: .35, seed: 62 });
    // road: dark wet asphalt with perspective
    c.save(); const rg = c.createLinearGradient(0, HZ + 30, 0, H); rg.addColorStop(0, '#1a2430'); rg.addColorStop(.4, '#0f161f'); rg.addColorStop(1, '#0a0f16'); c.fillStyle = rg; c.fillRect(0, HZ + 30, W, H - HZ - 30); c.restore();
    // pavements both sides
    c.save(); c.fillStyle = '#1c2632'; c.beginPath(); c.moveTo(0, HZ + 28); c.lineTo(210, HZ + 28); c.lineTo(-300, H); c.lineTo(0, H); c.fill(); c.beginPath(); c.moveTo(W, HZ + 28); c.lineTo(850, HZ + 28); c.lineTo(1380, H); c.lineTo(W, H); c.fill(); c.restore();
    // zebra in perspective: bars between two horizontal lines (a crossing seen from the kerb: horizontal bars receding)
    const zy = [790, 830, 850, 900, 925, 990, 1030, 1110, 1150, 1260, 1310, 1450, 1500, 1700]; c.save();
    for (let i = 0; i < zy.length - 1; i += 2) { const y0 = zy[i], y1 = zy[i + 1]; const t0 = (y0 - HZ) / (H - HZ), t1 = (y1 - HZ) / (H - HZ); const xl0 = lerp(300, -300, t0), xr0 = lerp(780, 1380, t0), xl1 = lerp(300, -300, t1), xr1 = lerp(780, 1380, t1); const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(150,168,186,.4)'); g.addColorStop(1, 'rgba(180,196,212,.55)'); c.fillStyle = g; c.beginPath(); c.moveTo(xl0, y0); c.lineTo(xr0, y0); c.lineTo(xr1, y1); c.lineTo(xl1, y1); c.closePath(); c.fill(); }
    c.restore();
    function lerp(a, b, t) { return a + (b - a) * t; }
    // wear on paint
    const wear = L.noiseAlpha(W, H, { sx: .1, sy: .25, oct: 5, seed: 9, lo: .45, hi: .7, color: '#0d131a', res: 4 }); L.blit(c, wear, { alpha: .3 });
    // lane dashes
    c.save(); c.fillStyle = 'rgba(190,205,220,.4)'; for (let i = 0; i < 4; i++) { const y = [740, 770, 830, 960][i]; } c.restore();
    // pedestrian signal on a pole (cyan-green, brightest saturated cluster) at (.72,.27)
    const sx = W * .72, sy = H * .27;
    c.save(); const pg = c.createLinearGradient(sx - 8, 0, sx + 8, 0); pg.addColorStop(0, '#0a0f16'); pg.addColorStop(.5, '#2a3746'); pg.addColorStop(1, '#05080c'); c.fillStyle = pg; c.fillRect(sx - 7, sy + 70, 14, HZ + 60 - sy - 70); c.restore();
    c.save(); c.fillStyle = '#06090e'; c.beginPath(); if (c.roundRect) c.roundRect(sx - 52, sy - 74, 104, 190, 10); else c.rect(sx - 52, sy - 74, 104, 190); c.fill(); c.strokeStyle = 'rgba(150,180,210,.35)'; c.lineWidth = 2; c.stroke();
    // red lamp (off) + green lamp (on)
    c.fillStyle = '#1a0d0f'; c.beginPath(); c.arc(sx, sy - 30, 32, 0, 7); c.fill(); c.restore();
    L.glow(c, sx, sy + 40, 560, SIG, .3, 'screen'); L.glow(c, sx, sy + 40, 220, '#b9fff2', .35, 'screen');
    c.save(); c.fillStyle = '#9ff2e2'; c.beginPath(); c.arc(sx, sy + 40, 38, 0, 7); c.fill();
    // walking pedestrian icon (dark on lit disc)
    c.fillStyle = '#0a2a28'; c.beginPath(); c.arc(sx, sy + 17, 6, 0, 7); c.fill(); c.strokeStyle = '#0a2a28'; c.lineCap = 'round'; c.lineWidth = 6; c.beginPath(); c.moveTo(sx, sy + 26); c.lineTo(sx, sy + 48); c.moveTo(sx, sy + 48); c.lineTo(sx - 10, sy + 66); c.moveTo(sx, sy + 48); c.lineTo(sx + 10, sy + 66); c.moveTo(sx, sy + 32); c.lineTo(sx - 12, sy + 44); c.moveTo(sx, sy + 32); c.lineTo(sx + 12, sy + 40); c.stroke(); c.restore();
    L.glow(c, sx, sy + 40, 90, '#e8fffb', .5, 'screen');
    // street lamps + shop bokeh
    [[140, 560, '#F2C230'], [960, 520, '#ffe3a0'], [420, 640, '#c5d0da']].forEach(([x, y, col]) => { L.glow(c, x, y, 300, col, .3, 'screen'); L.glow(c, x, y, 40, '#fff6dc', .8, 'screen'); });
    L.bokeh(c, { n: 26, area: { x0: 0, y0: 500, x1: W, y1: HZ + 20 }, rmin: 10, rmax: 40, colors: [[PAL.yellow, 5], [PAL.mist, 3], [PAL.rain, 2], [SIG, 2]], a: .6, ring: .5, seed: 63 });
    // wet road reflections: mirror of the world above the horizon + long streaks
    L.reflect(c, { y0: HZ + 35, y1: H, x0: 0, x1: W, span: 660, amp: 9, freq: .05, darken: .42, alpha: .8, fade: .7, tint: '#2a3a4a', tintA: .1 });
    L.lightStreaks(c, [{ x: sx, y: HZ + 60, r: 34, color: SIG, a: .75, len: 640 }, { x: sx + 20, y: HZ + 60, r: 14, color: '#d9fff8', a: .6, len: 500 }, { x: 140, y: HZ + 60, r: 28, color: PAL.yellow, a: .5, len: 560 }, { x: 960, y: HZ + 60, r: 26, color: '#ffe3a0', a: .45, len: 520 }, { x: 420, y: HZ + 60, r: 18, color: PAL.mist, a: .3, len: 360 }], { amp: 8, blur: 3 });
    // painterly glazes
    L.glaze(c, ['#10171f'], (b, i, rnd) => { for (let j = 0; j < 7; j++) b.polygon(L.blobPts(rnd() * W, HZ + rnd() * (H - HZ), 220 + rnd() * 260, 70 + rnd() * 160, { n: 14, rough: .3, rnd })); }, { seed: 621, opacity: 90, bleed: .45, tex: .8, border: .05, alpha: .4 });
    L.rain(c, { n: 380, ang: 10, len: [60, 200], w: 1.3, alpha: .22, color: '#aac0d6', seed: 64 });
    L.bloom(c, { blur: 26, a: .35, boost: 1.4, contrast: 1.6 });
    L.rough(c, { amp: 1.6, seed: 13 }); L.vignette(c, .5); L.grain(c, { a: .07 });
    return c;
  });

  P.register('crossing_car', { w: 1080, h: 720, alpha: true, seed: 602 }, async (k) => {
    const W = 1080, H = 720, c = L.layer(), r = k.rnd;
    const body = (x) => {
      const cc = L.layer(); const q = cc;
      q.fillStyle = '#05080c';
      // lower body (facing right): long hood on the right, boot on the left, roof cabin
      q.beginPath(); q.moveTo(x + 90, 520); q.lineTo(x + 90, 430); q.bezierCurveTo(x + 100, 395, x + 170, 385, x + 260, 380); q.lineTo(x + 330, 318); q.bezierCurveTo(x + 400, 262, x + 560, 252, x + 640, 270); q.bezierCurveTo(x + 700, 290, x + 760, 350, x + 800, 382); q.bezierCurveTo(x + 880, 392, x + 940, 410, x + 950, 450); q.lineTo(x + 950, 520); q.closePath(); q.fill();
      // wheel arches / wheels
      [[x + 260, 520, 66], [x + 760, 520, 66]].forEach(([wx, wy, wr]) => { q.fillStyle = '#010203'; q.beginPath(); q.arc(wx, wy, wr, 0, 7); q.fill(); q.strokeStyle = 'rgba(120,150,180,.5)'; q.lineWidth = 3; q.beginPath(); q.arc(wx, wy, wr - 3, 3.6, 5.2); q.stroke(); q.strokeStyle = 'rgba(40,55,72,.9)'; q.lineWidth = 8; q.beginPath(); q.arc(wx, wy, wr * .5, 0, 7); q.stroke(); });
      return cc;
    };
    // motion trail: ghost copies stretching to the left
    for (let i = 7; i >= 1; i--) { const t = body(-i * 34); L.blit(c, t, { alpha: .09 * (1 - i / 9), blur: 6 + i * 2 }); }
    const main = body(0);
    // windows: dark glass with a faint sky reflection, A/B pillars
    const mc = main; mc.save(); mc.globalCompositeOperation = 'source-atop';
    let g = mc.createLinearGradient(0, 270, 0, 380); g.addColorStop(0, 'rgba(110,137,163,.22)'); g.addColorStop(1, 'rgba(110,137,163,.05)'); mc.fillStyle = g;
    mc.beginPath(); mc.moveTo(350, 372); mc.lineTo(400, 300); mc.bezierCurveTo(470, 275, 560, 270, 620, 284); mc.bezierCurveTo(680, 310, 720, 345, 750, 374); mc.closePath(); mc.fill();
    mc.strokeStyle = 'rgba(0,0,0,.9)'; mc.lineWidth = 10; mc.beginPath(); mc.moveTo(555, 272); mc.lineTo(560, 376); mc.stroke();
    // body panels: cool rim on roof + shoulder line + lower sill, warm flare spill on the hood
    mc.strokeStyle = 'rgba(170,200,230,.7)'; mc.lineWidth = 3; mc.lineCap = 'round'; mc.beginPath(); mc.moveTo(330, 318); mc.bezierCurveTo(400, 262, 560, 252, 640, 270); mc.bezierCurveTo(700, 290, 740, 330, 760, 352); mc.stroke();
    mc.strokeStyle = 'rgba(120,150,180,.4)'; mc.lineWidth = 2; mc.beginPath(); mc.moveTo(190, 405); mc.lineTo(940, 425); mc.stroke();
    mc.strokeStyle = 'rgba(160,190,220,.28)'; mc.lineWidth = 2; mc.beginPath(); mc.moveTo(120, 480); mc.lineTo(930, 490); mc.stroke();
    mc.restore();
    L.blit(c, main, { blur: 1.2 });
    L.glaze(c, ['#0a1119'], (b, i, rnd) => { b.polygon(L.blobPts(520, 400, 460, 130, { n: 16, rough: .15, rnd })); }, { seed: 6021, opacity: 120, bleed: .2, tex: .8, border: .15, alpha: .5, atop: true });
    // tail light (dim red-orange would break palette: use faint dim amber) + headlights at the RIGHT, brightest near-white spot at (.9,.6)=(972,432)
    L.glow(c, 120, 440, 60, '#C9962A', .25, 'screen');
    const hx = 972, hy = 432;
    L.glow(c, hx, hy, 520, '#cfe0f4', .5, 'screen'); L.glow(c, hx, hy, 220, '#ffffff', .7, 'screen'); L.glow(c, hx - 30, hy + 8, 90, '#ffffff', 1, 'screen');
    c.save(); c.globalCompositeOperation = 'screen'; c.filter = `blur(${3 * c.q}px)`;
    [[hx, hy], [hx - 54, hy + 40]].forEach(([x, y], i) => { c.fillStyle = i ? 'rgba(255,255,255,.9)' : '#ffffff'; c.beginPath(); c.ellipse(x - 8, y, i ? 22 : 34, i ? 12 : 16, -.2, 0, 7); c.fill(); });
    // glare streaks
    [[hx, hy, 520, 7, .8], [hx, hy, 380, 3, 1], [hx, hy - 6, 300, 24, .22], [hx - 6, hy + 4, 360, 5, .5]].forEach(([x, y, len, th, a]) => { const gg = c.createLinearGradient(x - len, 0, x + len * .12, 0); gg.addColorStop(0, 'rgba(220,235,255,0)'); gg.addColorStop(.85, `rgba(235,245,255,${a})`); gg.addColorStop(1, 'rgba(235,245,255,0)'); c.fillStyle = gg; c.fillRect(x - len, y - th / 2, len * 1.12, th); });
    // starburst spikes
    c.strokeStyle = 'rgba(230,242,255,.55)'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(a) * (120 + (i % 2) * 90), hy + Math.sin(a) * (70 + (i % 2) * 40)); c.stroke(); }
    c.restore();
    // beam spilling on the wet road under the car (vertical reflection streaks)
    L.lightStreaks(c, [{ x: hx - 10, y: 560, r: 30, color: '#e8f2ff', a: .55, len: 150 }, { x: hx - 70, y: 560, r: 16, color: '#cfe0f4', a: .4, len: 120 }, { x: 260, y: 592, r: 12, color: '#6E89A3', a: .25, len: 100 }], { amp: 5, blur: 3 });
    // rain streaks in the light
    L.rain(c, { n: 160, ang: 10, len: [60, 160], w: 1.2, alpha: .35, color: '#e8f2ff', seed: 6022, rect: { x0: 600, y0: 150, x1: 1080, y1: 640 } });
    L.cleanAlpha(c); return c;
  });
})();
