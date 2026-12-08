/* 2D compositor: GL canvas -> text blur -> body censor blur -> blood -> lights -> grain/vignette -> text. Pure function of (t, info). */
var CMP = (function () {
  var U = UT, E = U.EASE, W = 1080, H = 1920, cv, ctx, gl, half, hctx, patch, pctx, vig, glowR, glowB, glowW, grainTiles = [], inited = false;
  var FONT = 'RC, "Roboto Condensed", Arial Narrow, sans-serif';
  var radial = function (r, g, b) { var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)'); gr.addColorStop(0.4, 'rgba(' + r + ',' + g + ',' + b + ',.35)'); gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return c; };
  var init = function (glCanvas, outCanvas) {
    gl = glCanvas; cv = outCanvas; cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    half = document.createElement('canvas'); half.width = W / 2; half.height = H / 2; hctx = half.getContext('2d');
    patch = document.createElement('canvas'); pctx = patch.getContext('2d');
    vig = document.createElement('canvas'); vig.width = W; vig.height = H; var vx = vig.getContext('2d'), g = vx.createRadialGradient(W / 2, H * 0.47, H * 0.28, W / 2, H * 0.5, H * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); vx.fillStyle = g; vx.fillRect(0, 0, W, H);
    glowR = radial(255, 40, 40); glowB = radial(50, 100, 255); glowW = radial(255, 245, 225);
    var rnd = U.rng(77); for (var k = 0; k < 4; k++) { var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), id = x.createImageData(256, 256);
      for (var i = 0; i < 65536; i++) { var v = rnd() > 0.5 ? 255 : 0; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = Math.floor(rnd() * 13); } x.putImageData(id, 0, 0); grainTiles.push(c); }
    inited = true;
  };
  /* ---- text helpers ---- */
  var wrap = function (text, font, maxW) {
    ctx.font = font; var words = text.split(' '), lines = [[]], cur = '';
    words.forEach(function (w) { var test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push([]); cur = w; } else cur = test; lines[lines.length - 1].push(w); });
    return lines;
  };
  var bigPres = function (t, b) { var i = U.ramp(t, b.t0 - 0.3, b.t0 + 0.25, E.softInOut); return b.last ? i : i * (1 - U.ramp(t, b.t1, b.t1 + 0.4, E.softInOut)); };
  var drawBig = function (t, b) {
    if (t < b.t0 || t > b.t1 + 0.45) return;
    var size = b.size || 104, font = '900 ' + size + 'px ' + FONT, lines = wrap(b.text, font, W * 0.86), lh = size * 1.08, total = lines.length * lh, y0 = H * (b.yc || 0.44) - total / 2 + lh * 0.8, n = 0, ex = b.last ? 0 : E.accelExit((t - b.t1) / 0.4);
    var cnt = lines.reduce(function (s, l) { return s + l.length; }, 0), stag = Math.min(0.13, 1.1 / cnt);
    ctx.save(); ctx.font = font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 4;
    lines.forEach(function (ln, li) {
      var sp = ctx.measureText(' ').width, widths = ln.map(function (w) { return ctx.measureText(w).width; }), tw = widths.reduce(function (s, v) { return s + v; }, 0) + sp * (ln.length - 1), x = (W - tw) / 2;
      ln.forEach(function (w, wi) {
        var a = E.softLand((t - b.t0 - n * stag) / 0.5); n++;
        var al = a * (1 - ex), dy = (1 - a) * 30 - ex * 30; if (al > 0.002) {
          ctx.globalAlpha = al; ctx.filter = a < 0.97 ? 'blur(' + ((1 - a) * 7).toFixed(1) + 'px)' : 'none'; ctx.fillStyle = b.color || '#fff'; ctx.fillText(w, x, y0 + li * lh + dy);
        }
        x += widths[wi] + sp;
      });
    });
    ctx.restore();
  };
  var rrect = function (x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  var drawCaption = function (t, c) {
    if (t < c.t0 || t > c.t1 + 0.4) return;
    var a = E.softLand((t - c.t0) / 0.5) * (1 - E.accelExit((t - c.t1) / 0.35)); if (a <= 0.002) return;
    var sz = c.size || 46, lh = sz * 1.26, font = '700 ' + sz + 'px ' + FONT, lines = wrap(c.text, font, W * 0.82).map(function (l) { return l.join(' '); }); ctx.save(); ctx.font = font; ctx.textAlign = 'center'; ctx.globalAlpha = a;
    var w = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + 56, h = lines.length * lh + 28, y = (c.y || 1500) + (1 - a) * 16;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; rrect((W - w) / 2, y - sz * 0.96, w, h, 22); ctx.fill(); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8;
    lines.forEach(function (l, i) { ctx.fillText(l, W / 2, y + i * lh); }); ctx.restore();
  };
  var drawCounter = function (t, c) {
    if (t < c.t0 || t > c.t1 + 0.35) return;
    var k = E.popOver((t - c.t0) / 0.6), a = Math.min(1, k) * (1 - E.accelExit((t - c.t1) / 0.3)); if (a <= 0.002) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 1380); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); ctx.font = '900 128px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd98a'; ctx.shadowColor = 'rgba(255,170,60,.8)'; ctx.shadowBlur = 30; ctx.fillText(c.text, 0, 0); ctx.restore();
  };
  var drawBubble = function (t, b, info) {
    if (t < b.t0 || t > b.t1 + 0.3) return; var an = info.heads[b.who]; if (!an) return;
    var k = E.popOver((t - b.t0) / 0.45), a = Math.min(1, (t - b.t0) / 0.15) * (1 - E.accelExit((t - b.t1) / 0.25)); if (a <= 0.002) return;
    var font = '700 42px ' + FONT, lines = wrap(b.text, font, 470).map(function (l) { return l.join(' '); }); ctx.save(); ctx.font = font; ctx.textAlign = 'center';
    var w = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + 52, h = lines.length * 52 + 30;
    var bx = U.clamp(an[0], w / 2 + 40, W - w / 2 - 40), by = Math.max(250, an[1] - 40 - h), ax = an[0], ay = Math.max(by + h + 18, an[1] - 14);
    ctx.globalAlpha = a; ctx.translate(bx, by + h + 28); ctx.scale(k, k); ctx.translate(-bx, -(by + h + 28));
    ctx.fillStyle = '#f5f5f0'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14; rrect(bx - w / 2, by, w, h, 26); ctx.fill();
    ctx.beginPath(); var tx = U.clamp(ax, bx - w / 2 + 40, bx + w / 2 - 40); ctx.moveTo(tx - 16, by + h - 2); ctx.lineTo(tx + 8, by + h - 2); ctx.lineTo(tx + (ax - tx) * 0.2, by + h + 30); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#15171c'; lines.forEach(function (l, i) { ctx.fillText(l, bx, by + 54 + i * 52); }); ctx.restore();
  };
  /* ---- blood ---- */
  var blob = function (cx, cy, rx, ry, seed, grow) {
    var r = U.rng(seed), pts = [], N = 40, ph = [r() * 6, r() * 6, r() * 6];
    ctx.beginPath(); for (var i = 0; i <= N; i++) { var a = i / N * 6.2832, k = 1 + 0.13 * Math.sin(a * 3 + ph[0]) + 0.08 * Math.sin(a * 5 + ph[1]) + 0.05 * Math.sin(a * 9 + ph[2]);
      var x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath();
  };
  var drawBlood = function (t, info) {
    var p = info.poolScr; if (!p || p.rx < 2) return; var pm = info.poolMod; if (pm) p = { x: p.x + pm.dx * p.rx, y: p.y + pm.dy * p.ry, rx: p.rx * pm.k, ry: p.ry * pm.k };
    ctx.save(); if (pm) ctx.globalAlpha = pm.a; var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(p.rx, 1)); g.addColorStop(0, 'rgba(78,8,10,.93)'); g.addColorStop(0.8, 'rgba(52,5,8,.9)'); g.addColorStop(1, 'rgba(36,4,6,.82)');
    ctx.translate(0, 0); ctx.fillStyle = g; blob(p.x, p.y, p.rx, p.ry, 11, 1); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(160,40,40,.10)'; ctx.beginPath(); ctx.ellipse(p.x - p.rx * 0.2, p.y - p.ry * 0.25, p.rx * 0.45, p.ry * 0.3, 0, 0, 6.2832); ctx.fill(); ctx.restore();
    /* impact droplets */
    var r = U.rng(5), tt = t - TL.T.wide[0]; ctx.save(); ctx.fillStyle = 'rgba(64,6,9,.9)';
    for (var i = 0; i < 9; i++) { var a = r() * 6.2832, d = (1.15 + r() * 0.7), sz = 3 + r() * 6, fl = U.clamp(tt / (0.25 + r() * 0.3), 0, 1), arc = Math.sin(fl * 3.14159) * 60 * (1 - fl * 0.2);
      var x = p.x + Math.cos(a) * p.rx * d * Math.min(1, 0.4 + fl * 0.6), y = p.y + Math.sin(a) * p.ry * d * Math.min(1, 0.4 + fl * 0.6) - arc * (fl < 1 ? 1 : 0); if (tt < 0) continue;
      ctx.beginPath(); ctx.ellipse(x, y, sz, sz * (fl < 1 ? 1.3 : 0.55), 0, 0, 6.2832); ctx.fill(); }
    ctx.restore();
  };
  var drawCensor = function (info) {
    var b = info.bodyBox; if (!b || info.censorA <= 0.003) return; var pad = 70, x0 = Math.max(0, Math.floor(b.x - b.rx - pad)), y0 = Math.max(0, Math.floor(b.y - b.ry - pad)), x1 = Math.min(W, Math.ceil(b.x + b.rx + pad)), y1 = Math.min(H, Math.ceil(b.y + b.ry + pad));
    var w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) return; patch.width = w; patch.height = h; pctx.filter = 'blur(13px)'; pctx.drawImage(gl, -x0, -y0); pctx.filter = 'none';
    pctx.globalCompositeOperation = 'destination-in'; pctx.save(); pctx.translate(b.x - x0, b.y - y0); pctx.scale(b.rx, b.ry); var g = pctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pctx.fillStyle = g; pctx.fillRect(-1.2, -1.2, 2.4, 2.4); pctx.restore(); pctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.globalAlpha = info.censorA === undefined ? 1 : info.censorA; ctx.drawImage(patch, x0, y0); ctx.restore();
  };
  /* extra blurred regions (out-of-focus figures): {x,y,rx,ry,blur} */
  var drawBlurs = function (info) {
    (info.blurs || []).forEach(function (b) { var pad = 40, x0 = Math.max(0, Math.floor(b.x - b.rx - pad)), y0 = Math.max(0, Math.floor(b.y - b.ry - pad)), x1 = Math.min(W, Math.ceil(b.x + b.rx + pad)), y1 = Math.min(H, Math.ceil(b.y + b.ry + pad)), w = x1 - x0, h = y1 - y0; if (w < 4 || h < 4) return;
      patch.width = w; patch.height = h; pctx.filter = 'blur(' + b.blur + 'px)'; pctx.drawImage(gl, -x0, -y0); pctx.filter = 'none'; pctx.globalCompositeOperation = 'destination-in'; pctx.save(); pctx.translate(b.x - x0, b.y - y0); pctx.scale(b.rx, b.ry);
      var g = pctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pctx.fillStyle = g; pctx.fillRect(-1.2, -1.2, 2.4, 2.4); pctx.restore(); pctx.globalCompositeOperation = 'source-over'; ctx.drawImage(patch, x0, y0); });
  };
  var glow = function (img, x, y, s, a) { ctx.globalAlpha = a; ctx.drawImage(img, x - s / 2, y - s / 2, s, s); };

  var draw = function (t, info) {
    var bl = 0, pres = 0, dk = 0.28; TL.big.forEach(function (b) { var p = bigPres(t, b); if (p * b.blur > bl) bl = p * b.blur; if (p > pres) { pres = p; dk = b.dk === undefined ? 0.28 : b.dk; } });
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    if (bl > 0.4) { hctx.filter = 'blur(' + (bl / 2).toFixed(2) + 'px)'; hctx.drawImage(gl, 0, 0, W / 2, H / 2); hctx.filter = 'none'; ctx.drawImage(half, 0, 0, W, H); } else ctx.drawImage(gl, 0, 0, W, H);
    ctx.restore();
    if (pres > 0.01) { ctx.fillStyle = 'rgba(0,0,0,' + (dk * pres).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    drawBlurs(info); drawCensor(info); drawBlood(t, info);
    if (info.fall) { var fa = info.fall, gr = ctx.createLinearGradient(fa.x, fa.y - fa.len, fa.x, fa.y); gr.addColorStop(0, 'rgba(235,240,245,0)'); gr.addColorStop(1, 'rgba(235,240,245,.55)'); ctx.save(); ctx.strokeStyle = gr; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fa.x + 4, fa.y - fa.len); ctx.lineTo(fa.x, fa.y - 20); ctx.stroke(); ctx.restore(); }
    if (info.shoes) { var sh = info.shoes; ctx.save(); [[-1, 0], [1, 0.5]].forEach(function (L) { var stp = Math.max(0, Math.sin((sh.step * 2 + L[1]) * 3.1416)), x = W / 2 + L[0] * 190, y = 1830 - 70 * sh.step - 30 * stp + 12 * Math.sin(sh.q * 8), g = ctx.createRadialGradient(x, y - 10, 5, x, y, 110); g.addColorStop(0, '#2a2c32'); g.addColorStop(1, '#07080a'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 90 - 24 * sh.step, 80 - 24 * sh.step, 0, 0, 6.2832); ctx.fill(); }); ctx.restore(); }
    /* police lights + ambulance headlight bloom */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (info.lights > 0.01) { var L = info.lights, ph = Math.sin(t * 1.3), pr = 0.5 + 0.5 * Math.sin(t * 3.4), pb = 1 - pr;
      glow(glowR, W * (0.3 + 0.35 * ph), H * 0.5, 1500, 0.34 * L * (0.35 + 0.65 * pr)); glow(glowB, W * (0.7 - 0.35 * ph), H * 0.5, 1500, 0.34 * L * (0.35 + 0.65 * pb));
      glow(glowR, W * 0.15, H * 0.12, 900, 0.18 * L * pr); glow(glowB, W * 0.88, H * 0.1, 900, 0.18 * L * pb);
      var am = U.ramp(t, TL.T.arrive[0], TL.T.arrive[0] + 3.3, E.softLand) * (t < TL.T.talk[1] ? 1 : 0); if (am > 0.01) glow(glowW, W * 0.82, H * 0.44, 320 + 380 * am, 0.5 * am * (0.85 + 0.15 * Math.sin(t * 8))); }
    ctx.restore();
    if (info.dvig) { var dv = info.dvig, sc = 2.6 - 1.6 * dv.v; ctx.save(); ctx.translate(dv.x, dv.y); ctx.scale(dv.rx * sc, dv.ry * sc); var dg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(0.45, 'rgba(0,0,0,' + (0.0).toFixed(2) + ')'); dg.addColorStop(0.75, 'rgba(0,0,0,' + (0.62 * dv.v).toFixed(3) + ')'); dg.addColorStop(1, 'rgba(0,0,0,' + (0.96 * dv.v).toFixed(3) + ')'); ctx.fillStyle = dg; ctx.fillRect(-W, -H, 2 * W, 2 * H); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = 1; ctx.drawImage(vig, 0, 0); var gi = Math.floor(t * 24) % 4; ctx.fillStyle = ctx.createPattern(grainTiles[gi], 'repeat'); ctx.save(); ctx.translate((gi * 97) % 256, (gi * 53) % 256); ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); ctx.restore();
    /* text */
    TL.captions.forEach(function (c) { drawCaption(t, c); }); TL.bubbles.forEach(function (b) { drawBubble(t, b, info); }); TL.counters.forEach(function (c) { drawCounter(t, c); });
    TL.big.forEach(function (b) { drawBig(t, b); });
    var ti = TL.title; if (t > ti.t0) { var a = E.softLand((t - ti.t0) / 0.8); ctx.save(); ctx.globalAlpha = a * 0.95; ctx.font = '900 76px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#ffb347'; ctx.shadowColor = 'rgba(255,150,40,.5)'; ctx.shadowBlur = 24;
      if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '10px'; ctx.fillText(ti.text.toUpperCase(), W / 2, 1140 + (1 - a) * 20); ctx.restore(); }
    /* flash / black / fades */
    var black = info.black || 0; if (t < 0.6) black = Math.max(black, 1 - E.softInOut(t / 0.6)); if (t > TL.DUR - 0.8) black = Math.max(black, E.softInOut((t - (TL.DUR - 0.8)) / 0.8));
    if (black > 0.002) { ctx.fillStyle = 'rgba(0,0,0,' + black.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (info.flash > 0.002) { ctx.fillStyle = 'rgba(255,255,255,' + info.flash.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  };
  return { init: init, draw: draw };
})();
