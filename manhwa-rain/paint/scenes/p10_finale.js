/* Page 10 — finale_sky (vast storm cloud + distant lightning glow), finale_city (sea of lights), finale_roof (roof edge + two tiny figures) */
(function () {
  const P = PAINT, L = P.lib, PAL = L.PAL;

  P.register('finale_sky', { w: 1080, h: 1890, alpha: false, seed: 1001 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd;
    L.sky(c, { top: '#06090f', mid: '#161f2c', low: '#34465b', seed: 101, glowY: H * .98, glowA: .5, glow: '#7d6a4a', contrast: 1.6, scale: 1.4, washes: 18, strokes: 90 });
    // distant lightning glow inside the cloud mass (right) + a faint branch
    const gx = W * .76, gy = H * .38;
    L.glow(c, gx, gy, 760, '#7f9fd6', .5, 'screen'); L.glow(c, gx, gy, 340, '#cfe0ff', .45, 'screen'); L.glow(c, gx + 20, gy + 30, 90, '#ffffff', .6, 'screen');
    L.paint(c, (b, rnd) => { b.set('2H', '#000', .8); let x = gx, y = gy - 40; for (let i = 0; i < 9; i++) { const nx = x + (rnd() - .5) * 60, ny = y + 40 + rnd() * 50; b.line(x, y, nx, ny); if (i % 3 === 1) b.line(nx, ny, nx + (rnd() - .3) * 90, ny + 40); x = nx; y = ny; } }, { seed: 1011, mode: 'mask', color: '#e8f2ff', alpha: .35, gain: 1.8 });
    // vast dark anvil mass overhead, billowing, rim-lit from the lightning side
    L.glaze(c, [{ color: '#080c13', op: 160 }, { color: '#111a26', op: 120 }], (b, i, rnd) => { for (let j = 0; j < 12; j++) b.polygon(L.blobPts(rnd() * W, rnd() * H * (.45 + i * .1), 260 + rnd() * 300, 120 + rnd() * 160, { n: 16, rough: .38, rnd })); }, { seed: 1012, bleed: .4, tex: .65, border: .05, alpha: .7 });
    L.paint(c, (b, rnd) => { b.set('pastel', '#000', 1); for (let j = 0; j < 80; j++) { const x = gx - 350 + rnd() * 700, y = gy - 300 + rnd() * 600; b.line(x, y, x + 60 + rnd() * 100, y + (rnd() - .5) * 20); } }, { seed: 1013, mode: 'mask', color: '#9fb6cc', alpha: .22, gain: 1.4 });
    L.glow(c, W * .5, H * 1.02, 900, '#b88a50', .3, 'screen');
    L.fog(c, { y0: H * .8, y1: H, color: '#6d7f92', a: .35, seed: 102 });
    L.rain(c, { n: 220, ang: 10, len: [80, 240], w: 1.2, alpha: .14, color: '#aac0d6', seed: 103 });
    L.vignette(c, .5); L.grain(c, { a: .07 });
    return c;
  });

  P.register('finale_city', { w: 1080, h: 1512, alpha: true, seed: 1002 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd, HZ = Math.round(H * .26);
    // layered skylines: far (small, pale) at the horizon -> near (big, dark) lower, each filled down to the next
    const bands = [[HZ + 30, 40, 130, 20, 50, .8, 1], [HZ + 120, 60, 170, 26, 60, .62, 2], [HZ + 260, 80, 220, 34, 80, .45, 3], [HZ + 440, 100, 260, 46, 110, .3, 4], [HZ + 680, 130, 320, 60, 140, .14, 5], [HZ + 940, 160, 380, 80, 180, .05, 6]];
    bands.forEach(([base, hmin, hmax, wmin, wmax, far, i]) => {
      const lay = L.layer();
      L.skyline(lay, { x0: -30, x1: W + 30, base, hmin: hmin * .6, hmax, wmin, wmax, far, seed: 1020 + i, winDens: .55 - i * .03, winSize: [4 + i, 6 + i * 1.3], warm: .55, fillDown: 260, glazes: 1, steps: .4, antenna: .15, inkW: .45 });
      L.blit(c, lay);
      L.fog(c, { y0: base - 40, y1: base + 120, color: '#5d7790', a: .26 + (6 - i) * .02, seed: 1030 + i });
    });
    // rivers of headlights: avenues converging toward the horizon, drawn as dotted glowing curves (white/yellow), mirrored softly
    // winding streets of light: each starts at its own far point near the horizon, snakes toward the viewer, thinning with distance
    const ave = [[W * .12, HZ + 90, -60, 1.3], [W * .38, HZ + 60, 90, 2.1], [W * .64, HZ + 110, -110, 3.4], [W * .9, HZ + 70, 70, 4.2], [W * .5, HZ + 200, 40, 5.1]];
    ave.forEach(([ax, ay, drift, ph], ai) => {
      const pts = []; for (let i = 0; i <= 70; i++) { const t = i / 70, e = Math.pow(t, 1.9); pts.push([ax + drift * t * 2 + Math.sin(t * 5 + ph) * 70 * (.15 + t), ay + e * (H * .95 - ay)]); }
      c.save(); c.globalCompositeOperation = 'screen'; c.lineCap = 'round';
      for (let i = 1; i < pts.length - 1; i++) { const t = i / 70; for (let lane = -1; lane <= 1; lane += 2) { if (r() < .3) continue; const p = pts[i], dd = (2 + t * 14) * lane; const col = lane > 0 ? '#fff6dc' : '#ffcf7a'; const rad = .7 + t * 3.2; const x = p[0] + dd, y = p[1]; c.fillStyle = L.rgba(col, .3 + .6 * t); c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); if (t > .25) L.glow(c, x, y, rad * 6, col, .22, 'screen'); } }
      c.restore();
    });
    // broad atmospheric glow along the horizon
    L.glow(c, W * .5, HZ + 60, 900, '#c98a3a', .28, 'screen'); L.glow(c, W * .5, HZ + 40, 500, '#ffd98a', .14, 'screen');
    function lerp(a, b, t) { return a + (b - a) * t; }
    // glow of the city dome + bloom
    L.glow(c, W * .5, H * .62, 800, '#c98a3a', .22, 'screen'); L.glow(c, W * .5, H * .6, 360, '#ffd98a', .12, 'screen');
    L.bokeh(c, { n: 30, area: { x0: 0, y0: H * .45, x1: W, y1: H * .95 }, rmin: 6, rmax: 26, colors: [[PAL.yellow, 5], ['#FFD98A', 3], [PAL.mist, 2], [PAL.signal, 1]], a: .45, ring: .4, seed: 105 });
    L.fog(c, { y0: H * .55, y1: H * .75, color: '#6d8296', a: .3, seed: 106 });
    // fade the top (sky must show through above the horizon)
    c.save(); c.globalCompositeOperation = 'destination-in'; const m = c.createLinearGradient(0, HZ - 30, 0, HZ + 90); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = m; c.fillRect(0, 0, W, H); c.restore();
    L.rain(c, { n: 300, ang: 10, len: [60, 180], w: 1.2, alpha: .2, color: '#aac0d6', seed: 107, rect: { x0: 0, y0: HZ, x1: W, y1: H } });
    L.bloom(c, { blur: 24, a: .3, boost: 1.5, contrast: 1.6 });
    L.rough(c, { amp: 1.2, seed: 17 }); L.cleanAlpha(c); return c;
  });

  P.register('finale_roof', { w: 1080, h: 1512, alpha: true, seed: 1003 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd, TOP = Math.round(H * .70);
    // roof edge: parapet seen from above/behind, wet, lit by the lightning-cold sky
    c.save(); let g = c.createLinearGradient(0, TOP, 0, H); g.addColorStop(0, '#223040'); g.addColorStop(.06, '#141d28'); g.addColorStop(1, '#090d13'); c.fillStyle = g; c.beginPath(); c.moveTo(0, TOP + 6); c.lineTo(W, TOP - 4); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    // coping highlight + parapet face
    c.strokeStyle = 'rgba(170,200,230,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, TOP + 6); c.lineTo(W, TOP - 4); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, TOP + 14, W, 3);
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(540 + i * 14, TOP + 60); c.lineTo(540 + i * 220, H); c.stroke(); } for (let i = 1; i < 8; i++) { const y = TOP + 60 + Math.pow(i / 8, 1.7) * (H - TOP - 60); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.restore();
    // puddles reflecting the stormy sky and the city glow
    [[250, TOP + 150, 190, 24], [790, TOP + 240, 230, 34], [520, TOP + 380, 260, 44]].forEach(([px, py, rx, ry]) => {
      const pts = L.blobPts(px, py, rx, ry, { n: 22, rough: .15, rnd: r }); c.save(); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.clip();
      const g2 = c.createLinearGradient(0, py - ry, 0, py + ry); g2.addColorStop(0, '#5a7088'); g2.addColorStop(1, '#1a2634'); c.fillStyle = g2; c.globalAlpha = .75; c.fillRect(px - rx, py - ry, rx * 2, ry * 2); c.globalAlpha = 1; L.glow(c, px + rx * .3, py, rx * .6, '#cfe0ff', .25, 'screen'); c.restore();
      c.save(); c.strokeStyle = 'rgba(190,215,235,.45)'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.stroke(); c.restore();
    });
    // two tiny figures at the edge, seen from behind: ~140 px tall, feet just behind the coping
    const fy = TOP + 70, S = 3, big = L.layer(W * S / 3, 400 * S / 3);
    const fl = L.layer(540, 540); // draw in a 540-box at 2x then downscale to ~140px figures
    const bb = L.layer(1080, 1080); bb.fw = 1080; bb.fh = 1080;
    FIG.back(bb, { kind: 'merey', x: 410, y: 1060, h: 440 * 2 * .5 * 1.0 * 1.0, lx: -1, rimC: '#e8f2ff', rimA: .8 });
    FIG.back(bb, { kind: 'sanzhar', x: 600, y: 1060, h: 505, lx: 1, rimC: '#cfe0ff', rimA: .9 });
    // downscale: the 1080 box (figure ~500px) -> ~0.27 => ~135px tall
    const sc = .34; c.save(); c.drawImage(bb.canvas, 0, 0, bb.canvas.width, bb.canvas.height, W * .5 - 505 * sc - 0, fy - 1060 * sc, 1080 * sc, 1080 * sc); c.restore();
    // lightning-cold rim from the sky over the figures + soft contact shadow already inside
    L.glaze(c, ['#0a1017'], (b, i, rnd) => { for (let j = 0; j < 6; j++) b.polygon(L.blobPts(rnd() * W, TOP + 100 + rnd() * (H - TOP - 100), 200 + rnd() * 260, 60 + rnd() * 120, { n: 14, rough: .3, rnd })); }, { seed: 1031, opacity: 100, bleed: .45, tex: .8, border: .05, alpha: .45, atop: true });
    L.rain(c, { n: 160, ang: 10, len: [50, 150], w: 1.2, alpha: .22, color: '#aac0d6', seed: 108, rect: { x0: 0, y0: TOP - 60, x1: W, y1: H } });
    L.rough(c, { amp: 1.2, seed: 18 }); L.grain(c, { a: .05, atop: true }); L.cleanAlpha(c); return c;
  });
})();
