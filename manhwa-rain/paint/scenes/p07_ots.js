/* Page 7 — ots_bg: lone streetlamp cone in rain, wet pavement, dry circle at (.58,.80) */
(function () {
  const P = PAINT, L = P.lib, PAL = L.PAL;
  P.register('ots_bg', { w: 1080, h: 1512, alpha: false, seed: 701 }, async (k) => {
    const W = k.W, H = k.H, c = L.layer(), r = k.rnd, HZ = 800;
    const LX = W * .6, LY = H * .08, GX = W * .58, GY = H * .80;
    L.sky(c, { top: '#080c13', mid: '#111a25', low: '#1d2a39', seed: 71, glowY: HZ, glowA: .25, washes: 8, strokes: 30 });
    // distant buildings, blurred, with few windows
    const far = L.layer(); L.skyline(far, { base: HZ + 10, hmin: 120, hmax: 420, wmin: 60, wmax: 150, far: .7, seed: 711, winDens: .2, winSize: [7, 10], fillDown: 40, glazes: 1 }); L.blit(c, far, { blur: 4, alpha: .85 });
    L.fog(c, { y0: HZ - 200, y1: HZ + 60, color: '#4a6178', a: .4, seed: 72 });
    // wet pavement
    c.save(); let g = c.createLinearGradient(0, HZ, 0, H); g.addColorStop(0, '#16202c'); g.addColorStop(.5, '#0d141c'); g.addColorStop(1, '#090d13'); c.fillStyle = g; c.fillRect(0, HZ, W, H - HZ); c.restore();
    // paving seams in perspective
    c.save(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(540 + i * 10, HZ); c.lineTo(540 + i * 200, H); c.stroke(); } for (let i = 0; i < 12; i++) { const t = Math.pow(i / 12, 1.8), y = HZ + t * (H - HZ); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore();
    const wr = L.noiseAlpha(W, H, { sx: .15, sy: .15, oct: 4, seed: 7, lo: .4, hi: .75, color: '#3a4a5c', res: 4, max: .5 }); L.blit(c, wr, { op: 'screen', alpha: .22 });
    // lamp pole (right) with an arm curving to the lamp head at the apex
    const px = 930; c.save();
    const pg = c.createLinearGradient(px - 12, 0, px + 12, 0); pg.addColorStop(0, '#05080c'); pg.addColorStop(.4, '#243140'); pg.addColorStop(1, '#030507'); c.fillStyle = pg; c.fillRect(px - 10, 220, 20, HZ + 120 - 220);
    c.strokeStyle = '#05080c'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, 230); c.bezierCurveTo(px, 130, 800, 100, LX + 40, LY - 10); c.stroke();
    c.strokeStyle = 'rgba(140,170,200,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px - 6, 230); c.bezierCurveTo(px - 6, 136, 800, 106, LX + 40, LY - 17); c.stroke();
    // lamp head
    c.fillStyle = '#05080c'; c.beginPath(); c.moveTo(LX - 70, LY + 8); c.quadraticCurveTo(LX - 40, LY - 26, LX + 10, LY - 26); c.quadraticCurveTo(LX + 70, LY - 20, LX + 84, LY + 8); c.closePath(); c.fill(); c.restore();
    // light: cone to the ground, glows, bulb
    L.lampCone(c, LX, LY + 10, { angle: (GX - LX) / (GY - LY) * -(-57.3) * 0, spread: 22, len: GY - LY + 160, color: '#ffe2a0', a: .42, blur: 18 });
    L.lampCone(c, LX, LY + 10, { spread: 12, len: GY - LY + 60, color: '#fff0c8', a: .25, blur: 10 });
    L.glow(c, LX, LY + 14, 520, '#F2C230', .45, 'screen'); L.glow(c, LX, LY + 14, 160, '#fff3c8', .8, 'screen'); L.glow(c, LX, LY + 14, 44, '#ffffff', 1, 'screen');
    c.save(); c.fillStyle = '#fff6d8'; c.beginPath(); c.ellipse(LX, LY + 10, 44, 9, 0, 0, 7); c.fill(); c.restore();
    // light pool on the pavement (wet gloss) around the figure spot, then the DRY circle (matte, dark, no reflection)
    L.glow(c, GX, GY, 520, '#d9a642', .42, 'screen'); L.glow(c, GX, GY, 260, '#ffe9b0', .3, 'screen');
    L.lightStreaks(c, [{ x: LX, y: GY + 60, r: 60, color: '#ffe2a0', a: .5, len: 420 }, { x: LX + 4, y: GY + 60, r: 16, color: '#fff6dc', a: .6, len: 330 }, { x: GX - 260, y: GY + 130, r: 26, color: '#c9962a', a: .22, len: 260 }], { amp: 8, blur: 3 });
    // puddle glints around (not inside the dry circle)
    const glint = L.layer(); for (let i = 0; i < 50; i++) { const x = GX + (r() - .5) * 900, y = GY + (r() - .3) * 380; if (Math.pow((x - GX) / 190, 2) + Math.pow((y - GY) / 66, 2) < 1.2) continue; glint.fillStyle = L.rgba(r() < .7 ? '#ffe9b0' : '#9fb6cc', .1 + r() * .25); glint.beginPath(); glint.ellipse(x, y, 10 + r() * 30, 1.2 + r() * 2.6, 0, 0, 7); glint.fill(); } L.blit(c, glint, { op: 'screen' });
    // dry ellipse: matte dark asphalt, soft but readable edge with a thin wet rim
    const dx = GX, dy = GY, drx = 190, dry = 56;
    c.save(); c.filter = `blur(${5 * c.q}px)`; c.fillStyle = 'rgba(14,18,24,.96)'; c.beginPath(); c.ellipse(dx, dy, drx, dry, 0, 0, 7); c.fill(); c.restore();
    c.save(); c.beginPath(); c.ellipse(dx, dy, drx, dry, 0, 0, 7); c.clip(); const dg = c.createRadialGradient(dx, dy, 10, dx, dy, drx); dg.addColorStop(0, 'rgba(70,64,52,.5)'); dg.addColorStop(1, 'rgba(40,40,44,.25)'); c.fillStyle = dg; c.fillRect(dx - drx, dy - dry, drx * 2, dry * 2); c.restore();
    c.save(); c.strokeStyle = 'rgba(210,225,240,.35)'; c.lineWidth = 2; c.beginPath(); c.ellipse(dx, dy, drx + 2, dry + 1, 0, 0, 7); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 5; c.beginPath(); c.ellipse(dx, dy, drx - 4, dry - 3, 0, 3.4, 6.1); c.stroke(); c.restore();
    // baked rain: bright inside the cone, absent inside the dry circle
    L.rain(c, { n: 700, ang: 9, len: [60, 190], w: 1.3, alpha: .3, color: '#aac0d6', seed: 72, cone: { x: LX, y: LY, spread: 20, len: GY, color: '#fff0c8' }, rect: { x0: 0, y0: 0, x1: W, y1: H } });
    // tint of the cold ambient far from the lamp
    L.glaze(c, ['#0a1017'], (b, i, rnd) => { for (let j = 0; j < 8; j++) b.polygon(L.blobPts(rnd() * W, rnd() * H, 200 + rnd() * 240, 140 + rnd() * 240, { n: 14, rough: .3, rnd })); }, { seed: 721, opacity: 100, bleed: .45, tex: .7, border: .05, alpha: .45 });
    L.bloom(c, { blur: 28, a: .35, boost: 1.4, contrast: 1.6 });
    L.rough(c, { amp: 1.6, seed: 15 }); L.vignette(c, .6); L.grain(c, { a: .07 });
    return c;
  });
})();
