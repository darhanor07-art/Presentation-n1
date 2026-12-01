/* =====================================================================
   manhwa-rain / paint/manhwa.js — Opus's manhwa drawing kit (window.MH)
   ---------------------------------------------------------------------
   Hand-authored drawing: every shape is a list of points the artist places
   (usually measured on a grid laid over the approved reference), smoothed
   with Catmull-Rom. Webtoon finish = clean tapered ink + flat base colour +
   cel shadow shapes + airbrush gradients + glossy hair bands + rim light,
   then a p5.brush paper/pigment pass so it sits in the painted world.

   MH.grid(x0,y0,sx,sy)          -> P(gx,gy) maps reference-grid units to px
   MH.pts(P, list)               -> [[x,y]...] from [[gx,gy]...]
   MH.sm(pts, closed, steps)     -> smoothed dense points (Catmull-Rom)
   MH.trace(ctx, pts, closed)    -> path on ctx (no fill/stroke)
   MH.fill(ctx, pts, style, {closed=true, smooth=true, alpha, op})
   MH.clip(ctx, pts, fn)         -> run fn() clipped to the smoothed shape
   MH.ink(ctx, pts, {w=3, w0=.25, w1=.25, color, alpha, closed, smooth, taper=.6})
                                  tapered brush line (filled polygon along the path)
   MH.cel(ctx, region, shadow, color, {alpha=1, soft=0, op})  shadow shape clipped to region
   MH.air(ctx, region, x,y,r, color, a=1, op='source-over')    airbrush radial blob clipped to region
   MH.lin(ctx, region, x0,y0,x1,y1, stops, op)               linear gradient wash clipped to region
   MH.strands(ctx, region, list, {color,w,alpha})            hair strand strokes clipped to region
   MH.rim(ctx, region, dir, {w=4,color,a=1,blur=1.5})         rim light on the side facing dir=[dx,dy]
   MH.drops(ctx, region, n, {seed, rmin, rmax, a})            water beads (wet raincoat)
   MH.paper(ctx, region, {seed, a})                           p5.brush pigment/paper texture, atop
   ===================================================================== */
(function () {
  'use strict';
  const L = window.PAINT.lib;
  const MH = (window.MH = {});

  MH.grid = (x0, y0, sx, sy) => (gx, gy) => [x0 + gx * sx, y0 + gy * (sy == null ? sx : sy)];
  MH.pts = (P, list) => list.map(p => P(p[0], p[1]));
  MH.sm = (pts, closed = true, steps = 10) => L.smooth(pts, closed, steps);

  MH.trace = (c, pts, closed = true) => {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    if (closed) c.closePath();
  };
  const prep = (pts, o) => (o && o.smooth === false ? pts : MH.sm(pts, o && o.closed === false ? false : true, (o && o.steps) || 10));

  MH.fill = (c, pts, style, o = {}) => {
    const p = prep(pts, o);
    c.save(); if (o.alpha != null) c.globalAlpha = o.alpha; if (o.op) c.globalCompositeOperation = o.op;
    if (o.blur) c.filter = 'blur(' + L.px(c, o.blur) + 'px)';
    MH.trace(c, p, true); c.fillStyle = typeof style === 'function' ? style(c) : style; c.fill(); c.restore();
  };

  MH.clip = (c, pts, fn, o = {}) => {
    const p = prep(pts, o);
    c.save(); MH.trace(c, p, true); c.clip(); fn(); c.restore();
  };

  /* tapered stroke: width profile rises from w0 to 1 and falls to w1 (fractions of w) */
  MH.ink = (c, pts, o = {}) => {
    const p = o.smooth === false ? pts : MH.sm(pts, !!o.closed, o.steps || 12);
    const n = p.length; if (n < 2) return;
    const w = o.w || 3, w0 = o.w0 == null ? .25 : o.w0, w1 = o.w1 == null ? .25 : o.w1, tp = o.taper == null ? .6 : o.taper;
    const L1 = [], R1 = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const t = i / (n - 1);
      let k = 1;
      if (!o.closed) {
        if (t < tp / 2) k = w0 + (1 - w0) * Math.sin((t / (tp / 2)) * Math.PI / 2);
        else if (t > 1 - tp / 2) k = w1 + (1 - w1) * Math.sin(((1 - t) / (tp / 2)) * Math.PI / 2);
      }
      if (o.press) k *= o.press(t);
      const hw = Math.max(.15, w * k / 2);
      L1.push([p[i][0] - dy * hw, p[i][1] + dx * hw]); R1.push([p[i][0] + dy * hw, p[i][1] - dx * hw]);
    }
    c.save(); if (o.alpha != null) c.globalAlpha = o.alpha; if (o.op) c.globalCompositeOperation = o.op;
    c.beginPath(); c.moveTo(L1[0][0], L1[0][1]);
    for (let i = 1; i < n; i++) c.lineTo(L1[i][0], L1[i][1]);
    for (let i = n - 1; i >= 0; i--) c.lineTo(R1[i][0], R1[i][1]);
    c.closePath(); c.fillStyle = o.color || '#241c1c'; c.fill();
    c.restore();
  };

  MH.cel = (c, region, shadow, color, o = {}) => {
    MH.clip(c, region, () => {
      MH.fill(c, shadow, color, { alpha: o.alpha == null ? 1 : o.alpha, op: o.op, blur: o.soft || 0, smooth: o.smooth, closed: true });
    }, { smooth: o.rsmooth });
  };

  MH.air = (c, region, x, y, r, color, a = 1, op = 'source-over') => {
    MH.clip(c, region, () => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, L.rgba(color, a)); g.addColorStop(1, L.rgba(color, 0));
      c.globalCompositeOperation = op; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  };

  MH.lin = (c, region, x0, y0, x1, y1, stops, op = 'source-over') => {
    MH.clip(c, region, () => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(s => g.addColorStop(s[0], s[1]));
      c.globalCompositeOperation = op; c.fillStyle = g; c.fillRect(0, 0, c.fw, c.fh);
    });
  };

  MH.strands = (c, region, list, o = {}) => {
    MH.clip(c, region, () => {
      list.forEach(s => MH.ink(c, s.pts || s, { w: s.w || o.w || 1.6, color: s.color || o.color || '#000', alpha: s.alpha == null ? (o.alpha == null ? 1 : o.alpha) : s.alpha, w0: .1, w1: .05, taper: .9, op: s.op || o.op }));
    });
  };

  /* rim light: region minus itself shifted AWAY from the light, blurred a touch */
  MH.rim = (c, region, dir, o = {}) => {
    const p = prep(region, o);
    const w = o.w || 4, dl = Math.hypot(dir[0], dir[1]) || 1, ux = dir[0] / dl, uy = dir[1] / dl;
    const t = L.layer(c.fw, c.fh);
    MH.trace(t, p, true); t.fillStyle = o.color || '#fff'; t.fill();
    t.save(); t.globalCompositeOperation = 'destination-out'; t.translate(-ux * w, -uy * w); MH.trace(t, p, true); t.fill(); t.restore();
    if (o.mask) { t.save(); t.globalCompositeOperation = 'destination-in'; MH.trace(t, prep(o.mask, {}), true); t.fill(); t.restore(); }
    L.blit(c, t, { op: o.op || 'source-over', alpha: o.a == null ? 1 : o.a, blur: o.blur == null ? 1.5 : o.blur });
  };

  MH.drops = (c, region, n, o = {}) => {
    const r = L.rng(o.seed || 7);
    MH.clip(c, region, () => {
      let xs = region.map(p => p[0]), ys = region.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let i = 0; i < n; i++) {
        const x = r.range(x0, x1), y = r.range(y0, y1), rr = r.range(o.rmin || 1.5, o.rmax || 4.5), a = o.a == null ? .9 : o.a;
        c.fillStyle = L.rgba('#3a2a08', .22 * a); c.beginPath(); c.ellipse(x + rr * .25, y + rr * .35, rr, rr * 1.15, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = L.rgba('#fff6d8', .55 * a); c.beginPath(); c.ellipse(x, y, rr * .9, rr, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = L.rgba('#ffffff', .95 * a); c.beginPath(); c.arc(x - rr * .3, y - rr * .35, rr * .32, 0, Math.PI * 2); c.fill();
      }
    });
  };

  MH.paper = (c, region, o = {}) => {
    const t = L.layer(c.fw, c.fh);
    L.paint(t, (b, rnd) => {
      const xs = region.map(p => p[0]), ys = region.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      b.noStroke();
      for (let i = 0; i < (o.n || 6); i++) {
        b.fill('#000000', o.op || 40); b.fillBleed(.25); b.fillTexture(.75, .2);
        const cx = rnd.range(x0, x1), cy = rnd.range(y0, y1);
        L.poly(b, L.blobPts(cx, cy, (x1 - x0) * rnd.range(.25, .5), (y1 - y0) * rnd.range(.2, .45), { n: 9, rough: .35, rnd }));
      }
    }, { seed: o.seed || 3, mode: 'mask', color: o.color || '#000', gain: o.gain || 1 });
    MH.clip(t, region, () => {}); // no-op keep API symmetric
    const m = L.layer(c.fw, c.fh); MH.trace(m, prep(region, {}), true); m.fillStyle = '#000'; m.fill();
    t.save(); t.globalCompositeOperation = 'destination-in'; t.drawImage(m.canvas, 0, 0, t.fw, t.fh); t.restore();
    L.blit(c, t, { op: o.blend || 'multiply', alpha: o.a == null ? .35 : o.a });
  };
})();
