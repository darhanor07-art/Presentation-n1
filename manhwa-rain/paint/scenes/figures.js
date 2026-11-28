/* Figures (P2): window.FIG helpers + sanzhar_fig, ots_merey_fg, roof_pair.  No cartoon outlines: forms from gradients, folds, rim light. */
(function () {
  const P = PAINT, L = P.lib, PAL = L.PAL;
  const FIG = (window.FIG = {});
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, lerp = (a, b, t) => a + (b - a) * t;
  const sm = (pts, closed = true, st = 6) => L.smooth(pts, closed, st);
  const path = (c, pts, close = true) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); };
  const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  FIG.sm = sm; FIG.path = path;

  // rim light along a closed outline: strength follows how much the outward normal faces the light (dir = vector pointing TO the light)
  FIG.rim = function (c, pts, o = {}) {
    const d = o.dir || [0, -1], dl = Math.hypot(d[0], d[1]), dx = d[0] / dl, dy = d[1] / dl, pw = o.power || 2, sgn = area(pts) > 0 ? 1 : -1, n = pts.length;
    const t = L.layer(c.fw, c.fh); t.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], p = pts[i], q = pts[(i + 1) % n];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = sgn * ty, ny = -sgn * tx; // outward normal
      const w = Math.pow(Math.max(0, nx * dx + ny * dy + (o.bias || 0)), pw); if (w < .02) continue;
      t.strokeStyle = L.rgba(o.color || '#cfe0f4', Math.min(1, w * (o.a === undefined ? 1 : o.a))); t.lineWidth = (o.w || 3) * (.6 + .4 * w); t.beginPath(); t.moveTo(p[0], p[1]); t.lineTo(q[0], q[1]); t.stroke();
    }
    L.blit(c, t, { op: 'source-atop', blur: o.blur === undefined ? 1.2 : o.blur }); if (o.glow !== false) L.blit(c, t, { op: 'source-atop', blur: (o.blur || 1.2) * 5, alpha: .6 });
  };
  // fabric folds: strokes from (x,y) down following a gentle curve; dark crease + faint light flank
  FIG.folds = function (c, list, o = {}) {
    c.save(); c.lineCap = 'round';
    list.forEach(f => {
      const [x0, y0, x1, y1, bend, w] = f;
      const cx = (x0 + x1) / 2 + bend, cy = (y0 + y1) / 2;
      c.strokeStyle = L.rgba(o.dark || '#000', o.da === undefined ? .4 : o.da); c.lineWidth = w || 5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
      c.strokeStyle = L.rgba(o.light || '#6e89a3', o.la === undefined ? .13 : o.la); c.lineWidth = (w || 5) * .55; c.beginPath(); c.moveTo(x0 + (o.lx === undefined ? 4 : o.lx), y0); c.quadraticCurveTo(cx + (o.lx === undefined ? 4 : o.lx), cy, x1 + (o.lx === undefined ? 4 : o.lx), y1); c.stroke();
    });
    c.restore();
  };
  // paint mass of a closed outline with a gradient then clip-run fn
  FIG.mass = function (c, pts, grad, fn) { c.save(); path(c, pts); c.fillStyle = grad; c.fill(); c.clip(); if (fn) fn(); c.restore(); };
  // painterly texture over what is already there (brush glaze, multiply, atop)
  FIG.texture = function (c, col, polys, seed, alpha) {
    L.glaze(c, [{ color: col, op: 110 }], (b, i, rnd) => { polys.forEach(p => b.polygon(p)); }, { seed, bleed: .25, tex: .8, border: .15, alpha: alpha === undefined ? .5 : alpha, atop: true });
  };

  /* ------- standing figure seen from BEHIND (used by roof_pair, finale_roof). o: kind merey|sanzhar, x,y(feet),h, rimA, rimB ------- */
  FIG.back = function (c, o) {
    const h = o.h, X = o.x, Y = o.y; const U = (u, v) => [X + u * h, Y - v * h];
    const M = o.kind === 'merey';
    const base = M ? ['#7a5a12', '#c9962a', '#F2C230'] : ['#06090e', '#0e1520', '#1b2636'];
    const legC = M ? '#10161f' : '#090d13';
    // soft contact shadow
    c.save(); c.filter = `blur(${h * .02 * c.q}px)`; c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(X + h * .02, Y + h * .004, h * (M ? .17 : .15), h * .018, 0, 0, 7); c.fill(); c.restore();
    const parts = [];
    // legs + shoes
    const legs = (sx) => sm([U(sx * .018, M ? .40 : .31), U(sx * (M ? .078 : .08), M ? .40 : .31), U(sx * (M ? .07 : .07), .06), U(sx * (M ? .085 : .085), .012), U(sx * .018, .008)], true, 5);
    [-1, 1].forEach(sx => { const lg = legs(sx); FIG.mass(c, lg, (() => { const g = c.createLinearGradient(X - h * .1, 0, X + h * .1, 0); g.addColorStop(0, legC); g.addColorStop(1, L.shade(legC, .08)); return g; })()); });
    if (M) { // yellow rubber boots
      [-1, 1].forEach(sx => { const b = sm([U(sx * .017, .17), U(sx * .08, .17), U(sx * .075, .06), U(sx * .095, .012), U(sx * .016, .008)], true, 5); const g = c.createLinearGradient(X + sx * h * .017, 0, X + sx * h * .09, 0); g.addColorStop(0, '#8a5f14'); g.addColorStop(.5, '#d6a22a'); g.addColorStop(1, '#F2C230'); FIG.mass(c, b, g, () => { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(X - h * .2, Y - h * .02, h * .4, h * .03); }); FIG.rim(c, b, { dir: [o.lx || 1, -.6], color: '#fff2b0', a: .7, w: h * .008 }); });
    }
    // coat body
    const hem = M ? .38 : .27, sh = M ? .805 : .82, shw = M ? .15 : .135, hemw = M ? .2 : .175;
    const body = sm([U(-.03, sh + .035), U(-shw * .55, sh + .012), U(-shw, sh - .02), U(-shw - .012, sh - .09), U(-(shw - .005), .6), U(-hemw * .8, hem + .12), U(-hemw, hem), U(-hemw * .55, hem - .008), U(hemw * .55, hem - .008), U(hemw, hem), U(hemw * .8, hem + .12), U(shw - .005, .6), U(shw + .012, sh - .09), U(shw, sh - .02), U(shw * .55, sh + .012), U(.03, sh + .035)], true, 6);
    const lg = c.createLinearGradient(X - h * hemw, 0, X + h * hemw, 0); lg.addColorStop(0, base[0]); lg.addColorStop(.5, base[1]); lg.addColorStop(1, base[0]);
    const vg = c.createLinearGradient(0, Y - h * sh, 0, Y - h * hem); vg.addColorStop(0, 'rgba(255,255,255,.12)'); vg.addColorStop(.4, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
    FIG.mass(c, body, lg, () => {
      c.fillStyle = vg; c.fillRect(X - h * .3, Y - h * .9, h * .6, h * .6);
      const fl = []; for (let i = -3; i <= 3; i++) fl.push([X + i * h * .035, Y - h * (sh - .1), X + i * h * .05, Y - h * (hem + .005), i * h * .006, h * .004 + (i % 2) * h * .002]);
      FIG.folds(c, fl, { dark: M ? '#3b2806' : '#000', da: M ? .4 : .55, light: M ? '#ffe9a0' : '#6e89a3', la: M ? .2 : .12, lx: h * .006 });
      c.strokeStyle = L.rgba(M ? '#4a3208' : '#000', .6); c.lineWidth = h * .004; c.beginPath(); c.moveTo(X, Y - h * (sh - .02)); c.lineTo(X, Y - h * (hem + .005)); c.stroke(); // back seam / vent
      if (M) { c.strokeStyle = 'rgba(255,238,160,.3)'; c.lineWidth = h * .01; c.beginPath(); c.moveTo(X - h * .09, Y - h * .74); c.quadraticCurveTo(X - h * .12, Y - h * .55, X - h * .15, Y - h * .42); c.stroke(); }
    });
    // arms (hang beside the torso; Sanzhar has hands in pockets -> elbows slightly out)
    [-1, 1].forEach(sx => {
      const ar = M ? sm([U(sx * (shw - .01), sh - .035), U(sx * (shw + .03), sh - .06), U(sx * (shw + .048), .55), U(sx * (shw + .052), .44), U(sx * (shw + .018), .43), U(sx * (shw - .03), .55), U(sx * (shw - .03), sh - .08)], true, 6) : sm([U(sx * (shw - .01), sh - .03), U(sx * (shw + .025), sh - .055), U(sx * (shw + .045), .62), U(sx * (shw + .035), .5), U(sx * (shw + .005), .44), U(sx * (shw - .035), .5), U(sx * (shw - .03), sh - .08)], true, 6);
      const g = c.createLinearGradient(X + sx * h * (shw - .03), 0, X + sx * h * (shw + .05), 0); g.addColorStop(0, base[0]); g.addColorStop(.6, base[1]); g.addColorStop(1, base[0]);
      FIG.mass(c, ar, g, () => { FIG.folds(c, [[X + sx * h * (shw + .005), Y - h * .7, X + sx * h * (shw + .02), Y - h * .47, sx * h * .004, h * .004], [X + sx * h * (shw + .03), Y - h * .72, X + sx * h * (shw + .035), Y - h * .52, 0, h * .003]], { dark: M ? '#3b2806' : '#000', da: .5, light: M ? '#ffe9a0' : '#6e89a3', la: .14 }); });
      FIG.rim(c, ar, { dir: [sx * (o.lx || 1) > 0 ? sx : sx * .3, -.7], color: o.rimC || (M ? '#fff2b0' : '#a9c8e6'), a: o.rimA === undefined ? .8 : o.rimA, w: h * .006, power: 2.2 });
    });
    FIG.rim(c, body, { dir: [o.lx || 1, -.8], color: o.rimC || (M ? '#fff2b0' : '#a9c8e6'), a: o.rimA === undefined ? .85 : o.rimA, w: h * .007, power: 2 });
    // neck + head (+ hood for Merey)
    if (M) {
      const hood = sm([U(-.082, sh + .018), U(-.092, sh + .09), U(-.078, .965), U(-.04, 1.0), U(.01, 1.012), U(.058, .995), U(.088, .945), U(.09, sh + .08), U(.078, sh + .018), U(.03, sh - .005), U(-.03, sh - .005)], true, 6);
      const g = c.createRadialGradient(X - h * .02, Y - h * .96, h * .01, X, Y - h * .92, h * .12); g.addColorStop(0, '#fbe27a'); g.addColorStop(.35, '#F2C230'); g.addColorStop(.8, '#b88620'); g.addColorStop(1, '#6e4c10');
      // hair tips under the hood
      c.save(); c.fillStyle = '#0d1117'; c.beginPath(); c.ellipse(X, Y - h * (sh + .004), h * .062, h * .018, 0, 0, 7); c.fill(); c.restore();
      FIG.mass(c, hood, g, () => { c.strokeStyle = 'rgba(80,50,6,.6)'; c.lineWidth = h * .004; c.beginPath(); c.moveTo(X, Y - h * (sh + .01)); c.quadraticCurveTo(X + h * .004, Y - h * .93, X + h * .004, Y - h * 1.01); c.stroke(); FIG.folds(c, [[X - h * .05, Y - h * .88, X - h * .06, Y - h * .96, h * .004, h * .004], [X + h * .05, Y - h * .88, X + h * .062, Y - h * .96, h * .004, h * .004]], { dark: '#5a3a08', da: .4, light: '#fff3b0', la: .2 }); });
      FIG.rim(c, hood, { dir: [o.lx || 1, -.9], color: '#fff6c4', a: .95, w: h * .008, power: 1.6 });
      // wet sheen on shoulder + hood
      c.save(); c.globalCompositeOperation = 'screen'; c.filter = `blur(${h * .006 * c.q}px)`; c.fillStyle = 'rgba(255,246,200,.35)'; c.beginPath(); c.ellipse(X - h * .035, Y - h * .955, h * .012, h * .03, .3, 0, 7); c.fill(); c.restore();
    } else {
      c.save(); // neck
      const neck = sm([U(-.026, .895), U(-.03, .835), U(.03, .835), U(.026, .895)], true, 4); path(c, neck); c.fillStyle = '#14161d'; c.fill(); c.restore();
      const head = sm([U(-.047, .93), U(-.046, .96), U(-.03, .995), U(.0, 1.006), U(.032, .995), U(.047, .96), U(.046, .93), U(.036, .895), U(.0, .885), U(-.036, .895)], true, 5);
      const g = c.createRadialGradient(X + h * .01, Y - h * .995, h * .005, X, Y - h * .95, h * .08); g.addColorStop(0, '#2a2f3a'); g.addColorStop(.5, '#10131a'); g.addColorStop(1, '#07090d');
      FIG.mass(c, head, g, () => { c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(X, Y - h * .91, h * .05, h * .03, 0, 0, 7); c.fill(); });
      FIG.rim(c, head, { dir: [o.lx || 1, -1], color: o.rimC || '#bcd6f0', a: 1, w: h * .005, power: 1.4 });
      // collar
      const col = sm([U(-.062, .835), U(-.04, .88), U(.0, .865), U(.04, .88), U(.062, .835), U(.03, .81), U(-.03, .81)], true, 4); FIG.mass(c, col, '#0c1119'); FIG.rim(c, col, { dir: [o.lx || 1, -1], color: '#a9c8e6', a: .6, w: h * .004 });
    }
    return;
  };

  /* ---------------- sanzhar_fig: front view, long dark coat, hands in pockets, backlit, face in shadow ---------------- */
  P.register('sanzhar_fig', { w: 540, h: 1260, alpha: true, seed: 7100 }, async (k) => {
    const S = 2, c = L.layer(540 * S, 1260 * S); c.scale(S, S); c.fw = 540; c.fh = 1260; // paint at 2x then downscale
    const X = 270, Y = 1236, h = 1190; const U = (u, v) => [X + u * h, Y - v * h];
    const BASE = ['#05080c', '#0c121b', '#1a2433'];
    const LDIR = [.18, -1]; // lamp above, a little to the right
    // shadow on ground
    c.save(); c.filter = `blur(${10 * S * c.q}px)`; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(X, Y + 2, 150, 16, 0, 0, 7); c.fill(); c.restore();
    // legs (trousers) + shoes (wet shine)
    [-1, 1].forEach(sx => {
      const lg = sm([U(sx * .012, .30), U(sx * .082, .30), U(sx * .072, .12), U(sx * .068, .05), U(sx * .082, .02), U(sx * .11, .006), U(sx * .014, .004)], true, 5);
      const g = c.createLinearGradient(X + sx * h * .012, 0, X + sx * h * .085, 0); g.addColorStop(0, '#07090d'); g.addColorStop(1, '#10161f');
      FIG.mass(c, lg, g, () => { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(X - 200, Y - h * .3, 400, h * .08); });
      // shoe highlight
      c.save(); c.strokeStyle = 'rgba(190,215,240,.5)'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + sx * h * .09, Y - h * .012); c.quadraticCurveTo(X + sx * h * .11, Y - h * .012, X + sx * h * .108, Y - h * .006); c.stroke(); c.restore();
    });
    // ground contact reflection streaks of the lamp under the shoes (wet street)
    // torso / coat
    const coat = sm([U(-.03, .868), U(-.07, .85), U(-.123, .822), U(-.128, .79), U(-.112, .62), U(-.118, .46), U(-.128, .28), U(-.136, .255), U(-.05, .245), U(0, .25), U(.05, .245), U(.136, .255), U(.128, .28), U(.118, .46), U(.112, .62), U(.128, .79), U(.123, .822), U(.07, .85), U(.03, .868)], true, 6);
    const hg = c.createLinearGradient(X - h * .15, 0, X + h * .15, 0); hg.addColorStop(0, BASE[0]); hg.addColorStop(.45, BASE[1]); hg.addColorStop(.62, '#0a0f17'); hg.addColorStop(1, BASE[0]);
    FIG.mass(c, coat, hg, () => {
      const vg = c.createLinearGradient(0, Y - h * .86, 0, Y - h * .25); vg.addColorStop(0, 'rgba(120,150,185,.22)'); vg.addColorStop(.25, 'rgba(120,150,185,.05)'); vg.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = vg; c.fillRect(X - 200, Y - h * .9, 400, h * .7);
      // folds of the long coat (vertical) + placket and buttons
      const f = []; for (let i = -4; i <= 4; i++) if (i && (i & 1)) f.push([X + i * h * .022, Y - h * (.58 - Math.abs(i) * .02), X + i * h * .036, Y - h * .255, i * 2, 4 + (i & 1) * 2]);
      FIG.folds(c, f, { dark: '#000', da: .55, light: '#7f9bb8', la: .13, lx: 5 });
      c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X + 4, Y - h * .78); c.lineTo(X + 6, Y - h * .255); c.stroke(); c.strokeStyle = 'rgba(120,150,185,.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X + 9, Y - h * .78); c.lineTo(X + 11, Y - h * .255); c.stroke();
      for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(2,3,5,.9)'; c.beginPath(); c.arc(X + 7 + i * 1.2, Y - h * (.7 - i * .1), 5, 0, 7); c.fill(); c.fillStyle = 'rgba(150,175,205,.3)'; c.beginPath(); c.arc(X + 6, Y - h * (.7 - i * .1) - 1.5, 1.8, 0, 7); c.fill(); }
      // belt/waist fold
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 6; c.beginPath(); c.moveTo(X - h * .11, Y - h * .56); c.quadraticCurveTo(X, Y - h * .545, X + h * .11, Y - h * .56); c.stroke();
    });
    FIG.rim(c, coat, { dir: LDIR, color: '#aac8e6', a: .8, w: 4, power: 2.4 });
    // arms: sleeves with hands in pockets
    [-1, 1].forEach(sx => {
      const ar = sm([U(sx * .122, .83), U(sx * .140, .80), U(sx * .147, .68), U(sx * .140, .56), U(sx * .134, .46), U(sx * .128, .42), U(sx * .104, .425), U(sx * .099, .5), U(sx * .099, .62), U(sx * .104, .76)], true, 6);
      const g = c.createLinearGradient(X + sx * h * .09, 0, X + sx * h * .17, 0); g.addColorStop(0, '#05080c'); g.addColorStop(.55, '#0f1621'); g.addColorStop(1, '#070a10');
      FIG.mass(c, ar, g, () => { FIG.folds(c, [[X + sx * h * .13, Y - h * .76, X + sx * h * .14, Y - h * .5, 0, 4], [X + sx * h * .115, Y - h * .72, X + sx * h * .12, Y - h * .46, 0, 3.5], [X + sx * h * .15, Y - h * .6, X + sx * h * .15, Y - h * .44, 0, 4]], { dark: '#000', da: .55, light: '#7f9bb8', la: .14 });
        c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(X + sx * h * .13, Y - h * .43, h * .03, h * .012, 0, 0, 7); c.fill(); });
      FIG.rim(c, ar, { dir: [sx * .8, -1], color: '#aac8e6', a: .75, w: 3.5, power: 2 });
      // pocket flap with a dark opening
      c.save(); c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + sx * h * .098, Y - h * .47); c.lineTo(X + sx * h * .075, Y - h * .4); c.stroke(); c.restore();
    });
    // collar (raised) + neck shadow + scarf-less throat
    const neck = sm([U(-.028, .9), U(-.03, .84), U(.03, .84), U(.028, .9)], true, 4); path(c, neck); c.fillStyle = '#0b0e14'; c.fill();
    const colL = sm([U(-.03, .87), U(-.052, .89), U(-.078, .86), U(-.092, .826), U(-.05, .805), U(-.02, .78)], true, 5), colR = sm([U(.03, .87), U(.052, .89), U(.078, .86), U(.092, .826), U(.05, .805), U(.02, .78)], true, 5);
    [colL, colR].forEach((cp, i) => { const g = c.createLinearGradient(0, Y - h * .9, 0, Y - h * .78); g.addColorStop(0, '#1c2735'); g.addColorStop(1, '#06090d'); FIG.mass(c, cp, g); FIG.rim(c, cp, { dir: [0, -1], color: '#cfe2f6', a: .85, w: 3.4, power: 1.5 }); });
    // head: in shadow. dark skin planes, hair with rim light, a sliver of rim on the cheek
    const head = sm([U(-.05, .945), U(-.052, .965), U(-.04, .995), U(-.015, 1.008), U(.02, 1.008), U(.044, .99), U(.054, .96), U(.05, .925), U(.036, .89), U(.0, .878), U(-.034, .89), U(-.048, .92)], true, 5);
    const hdg = c.createRadialGradient(X + h * .02, Y - h * .94, h * .005, X, Y - h * .94, h * .09); hdg.addColorStop(0, '#2b2c36'); hdg.addColorStop(.5, '#14161e'); hdg.addColorStop(1, '#07090d');
    FIG.mass(c, head, hdg, () => {
      // eye sockets / nose / mouth hints, very dark
      c.fillStyle = 'rgba(0,0,0,.55)'; [[-.02, .945], [.022, .945]].forEach(([u, v]) => { const p = U(u, v); c.beginPath(); c.ellipse(p[0], p[1], 9, 5, 0, 0, 7); c.fill(); });
      c.fillStyle = 'rgba(255,255,255,.06)'; const nb = U(.004, .925); c.beginPath(); c.ellipse(nb[0], nb[1], 4, 9, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(0,0,0,.4)'; const mp = U(0, .9); c.beginPath(); c.ellipse(mp[0], mp[1], 12, 3.5, 0, 0, 7); c.fill();
      const jg = c.createLinearGradient(X - h * .05, 0, X + h * .05, 0); jg.addColorStop(0, 'rgba(0,0,0,.5)'); jg.addColorStop(.5, 'rgba(0,0,0,0)'); jg.addColorStop(1, 'rgba(120,150,190,.18)'); c.fillStyle = jg; c.fillRect(X - 80, Y - h * 1.02, 160, 200);
    });
    // hair: short, swept, catching the lamp
    const hair = sm([U(-.054, .95), U(-.052, .985), U(-.034, 1.012), U(.004, 1.02), U(.04, 1.008), U(.056, .98), U(.055, .95), U(.044, .965), U(.02, .975), U(-.015, .978), U(-.04, .968)], true, 5);
    FIG.mass(c, hair, '#06080c', () => { c.strokeStyle = 'rgba(120,150,190,.25)'; c.lineWidth = 1.4; for (let i = 0; i < 14; i++) { const p = U(-.04 + i * .0065, .998 + Math.sin(i * .8) * .008); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 6, p[1] + 16); c.stroke(); } });
    FIG.rim(c, hair, { dir: [0, -1], color: '#dbeaff', a: 1, w: 3, power: 1.1 });
    FIG.rim(c, head, { dir: [.5, -.5], color: '#9db9d8', a: .45, w: 2, power: 2.6 });
    // painterly texture + hatch
    FIG.texture(c, '#0b1018', [sm([U(-.16, .9), U(.16, .9), U(.17, .25), U(-.17, .25)], true, 2)], 7101, .35);
    L.paint(c, (b, rnd) => { b.set('2H', '#000', .8); for (let i = 0; i < 70; i++) { const p = U(-.13 + rnd() * .26, .3 + rnd() * .5); b.line(p[0], p[1], p[0] + (rnd() - .5) * 6, p[1] + 20 + rnd() * 50); } }, { seed: 7102, mode: 'mask', color: '#6e89a3', alpha: .14, atop: true, gain: 1.5 });
    const out = L.layer(540, 1260); L.blit(out, c, { w: 540, h: 1260 }); L.rough(out, { amp: .7, seed: 5, freq: .05 }); L.cleanAlpha(out);
    return out;
  });

  /* ---------------- roof_pair: two figures from behind at the parapet ---------------- */
  P.register('roof_pair', { w: 540, h: 540, alpha: true, seed: 8300 }, async (k) => {
    const S = 2, c = L.layer(540 * S, 540 * S); c.scale(S, S); c.fw = 540; c.fh = 540;
    FIG.back(c, { kind: 'merey', x: 205, y: 534, h: 440, lx: -1, rimC: '#ffefa8', rimA: .75 });
    FIG.back(c, { kind: 'sanzhar', x: 335, y: 534, h: 505, lx: 1, rimC: '#9fc8d6', rimA: .45 });
    // neon/city light spill onto both: cool teal from right, faint warm from left
    c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, 0, 540, 0); g.addColorStop(0, 'rgba(255,214,120,.07)'); g.addColorStop(1, 'rgba(95,211,192,.14)'); c.fillStyle = g; c.fillRect(0, 0, 540, 540); c.restore();
    const out = L.layer(540, 540); L.blit(out, c, { w: 540, h: 540 }); L.rough(out, { amp: .6, seed: 4, freq: .05 }); L.cleanAlpha(out);
    return out;
  });

  /* ---------------- ots_merey_fg: Merey from behind, big, bottom-left, soft focus ---------------- */
  P.register('ots_merey_fg', { w: 1080, h: 1512, alpha: true, seed: 7200 }, async (k) => {
    const W = 1080, H = 1512, c = L.layer(), r = k.rnd;
    const Y0 = '#7a560f', Y1 = '#c18f1f', Y2 = '#F2C230', Y3 = '#ffe27a';
    const hx = 270, hy = 1150; // hood centre
    const LDIR = [.9, -.6]; // lamp upper right
    // back + shoulders (bulky raincoat), running off the bottom/left of the frame
    const back = sm([[-120, 1300], [-60, 1250], [60, 1215], [150, 1255], [330, 1262], [470, 1240], [585, 1285], [640, 1420], [670, H + 40], [-120, H + 40]], true, 8);
    let g = c.createLinearGradient(-100, 0, 660, 0); g.addColorStop(0, '#5a3d0a'); g.addColorStop(.35, Y1); g.addColorStop(.75, '#d9a323'); g.addColorStop(1, '#6a480d');
    FIG.mass(c, back, g, () => {
      const vg = c.createLinearGradient(0, 1200, 0, H); vg.addColorStop(0, 'rgba(255,240,170,.28)'); vg.addColorStop(.4, 'rgba(255,240,170,0)'); vg.addColorStop(1, 'rgba(40,24,2,.55)'); c.fillStyle = vg; c.fillRect(-120, 1200, 800, 340);
      // fabric folds from the shoulder blades downward + seam
      const f = []; for (let i = 0; i < 9; i++) { const x0 = 40 + i * 60 + (r() - .5) * 20; f.push([x0, 1300 + r() * 20, x0 + (i - 4) * 14 + (r() - .5) * 30, H + 10, (r() - .5) * 40, 6 + r() * 10]); }
      FIG.folds(c, f, { dark: '#4a3206', da: .45, light: '#fff0a8', la: .22, lx: 9 });
      c.strokeStyle = 'rgba(74,50,6,.6)'; c.lineWidth = 6; c.beginPath(); c.moveTo(270, 1280); c.lineTo(285, H + 20); c.stroke();
      // arm swing sleeve bulge on the right
      c.fillStyle = 'rgba(40,24,2,.25)'; c.beginPath(); c.ellipse(560, 1450, 90, 170, .25, 0, 7); c.fill();
    });
    FIG.rim(c, back, { dir: LDIR, color: '#fff2b0', a: .9, w: 7, power: 1.6, blur: 3 });
    // nape: dark hair tips + collar band under the hood
    c.save(); c.fillStyle = '#0c1016'; c.beginPath(); c.ellipse(hx + 4, 1262, 118, 40, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(30,38,50,.6)'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(hx - 90 + i * 12, 1272 + (i % 3) * 5, 6, 14, .1 * (i - 8), 0, 7); c.fill(); } c.restore();
    // hood: big dome, centre seam, drawstring tension, slight turn to the right (toward Sanzhar)
    const hood = sm([[hx - 215, 1255], [hx - 238, 1150], [hx - 205, 1005], [hx - 110, 905], [hx + 15, 870], [hx + 140, 905], [hx + 235, 1015], [hx + 262, 1150], [hx + 225, 1245], [hx + 120, 1285], [hx, 1295], [hx - 120, 1285]], true, 8);
    const hg = c.createRadialGradient(hx + 90, 960, 20, hx, 1100, 300); hg.addColorStop(0, Y3); hg.addColorStop(.3, Y2); hg.addColorStop(.7, '#b88620'); hg.addColorStop(1, '#5e400b');
    FIG.mass(c, hood, hg, () => {
      c.strokeStyle = 'rgba(80,50,6,.65)'; c.lineWidth = 6; c.beginPath(); c.moveTo(hx + 18, 1285); c.quadraticCurveTo(hx + 34, 1080, hx + 22, 876); c.stroke(); c.strokeStyle = 'rgba(255,240,160,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx + 28, 1280); c.quadraticCurveTo(hx + 44, 1080, hx + 32, 880); c.stroke();
      FIG.folds(c, [[hx - 150, 1230, hx - 175, 1060, 14, 7], [hx + 110, 1240, hx + 150, 1060, -16, 7], [hx - 80, 1250, hx - 100, 1020, 8, 5], [hx + 70, 1250, hx + 90, 1020, -8, 5]], { dark: '#5a3a08', da: .38, light: '#fff3b0', la: .22, lx: 6 });
      // face-side shading: hood is rounder toward Sanzhar; shadow on the left (away from lamp)
      const sg = c.createLinearGradient(hx - 240, 0, hx + 260, 0); sg.addColorStop(0, 'rgba(50,30,2,.5)'); sg.addColorStop(.5, 'rgba(50,30,2,0)'); sg.addColorStop(1, 'rgba(255,240,170,.18)'); c.fillStyle = sg; c.fillRect(hx - 260, 860, 540, 450);
    });
    FIG.rim(c, hood, { dir: LDIR, color: '#fff6c4', a: 1, w: 8, power: 1.5, blur: 3 });
    // wet sheen + beads
    c.save(); c.globalCompositeOperation = 'screen'; c.filter = `blur(${5 * c.q}px)`; [[hx + 130, 980, 20, 70, .6], [hx - 130, 1090, 14, 50, -.2], [420, 1350, 70, 18, .3], [90, 1380, 60, 14, -.3]].forEach(([x, y, rx, ry, rot]) => { c.fillStyle = 'rgba(255,248,205,.45)'; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); }); c.restore();
    for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = r(); const bx = hx + Math.cos(a) * 230 * d, by = 1130 + Math.sin(a) * 200 * d; if (by > 1280 || by < 880) continue; const br = 3 + r() * 5; c.fillStyle = 'rgba(70,44,4,.45)'; c.beginPath(); c.ellipse(bx + 1.5, by + 2, br, br, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,250,225,.7)'; c.beginPath(); c.ellipse(bx - .8, by - 1, br * .6, br * .55, 0, 0, 7); c.fill(); }
    // painterly mottling (brush) then soft focus
    FIG.texture(c, '#c98a14', [hood, back], 7201, .35);
    L.rough(c, { amp: 3, seed: 8, freq: .012 });
    const soft = L.blurred(c, 5); const out = L.layer(); L.blit(out, soft, { alpha: .8 }); L.blit(out, L.blurred(c, 1.4), { alpha: .55 });
    L.grain(out, { a: .05, atop: true }); L.cleanAlpha(out);
    return out;
  });
})();
