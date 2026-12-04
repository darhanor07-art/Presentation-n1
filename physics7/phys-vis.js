/* physics7 named visuals (slides 3, 4, 7, 8, 9, 11, 14, 15, 18, 26): SVG force arrows drawn with stroke animation, flights, the lens diagram, ... */
(function (global) {
  'use strict';
  var P = global.P7, VIS = P.VIS, Hh = global.VoxDeck.H;
  var mk = Hh.mk, mkS = Hh.mkS, svgBox = Hh.svgBox, ss = Hh.ss, f1 = Hh.f1, ez = Hh.ez, Q = Hh.Q, rnd = Hh.rnd, clamp = Hh.clamp;
  var qt = P.qt, prop = P.prop, lab = P.lab, arrow = P.simpleArrow, boxAnim = P.boxAnim;
  var INK = '#171716';

  function layer(X) { return svgBox(X.g, '', '0 0 1920 1080'); }
  function svgFade(X, el, k, d, dur) {   // svg elements: visibility + opacity (no transforms)
    el.setAttribute('visibility', 'hidden');
    X.on(function (c) { var t = qt(c, c.B[k] + d); if (t < 0) { ss(el, 'visibility', 'hidden'); return; } ss(el, 'visibility', 'visible'); ss(el, 'opacity', String(f1(Math.min(1, .25 + t / (dur || 300))))); });
    X.dur(k, d + (dur || 300) + 200);
  }
  function move(X, el, fn, k, d, dur) {   // el follows pos = fn(u) -> [dx, dy] (relative to its layout position) for u 0..1 during [beat k + d, + dur]
    X.on(function (c) {
      var t = qt(c, c.B[k] + d), u = t < 0 ? 0 : Math.min(1, t / dur), p = fn(u), rot = p[2] || 0;
      ss(el, 'transform', 'translate(' + f1(p[0]) + 'px,' + f1(p[1]) + 'px) rotate(' + f1(rot) + 'deg)');
    });
    X.dur(k, d + dur + 300);
  }
  function box(X, css, k, an, o) { var e = mk('', X.g, css); if (k != null) boxAnim(X, e, k, an || 'rise', o || {}); return e; }

  /* slide 3: the ball is thrown up, flies along a dotted arc and comes back; a big red ? */
  VIS.throw = function (X) {
    var sv = layer(X), P0 = [1250, 900], P1 = [1505, -160], P2 = [1780, 900];
    var B = function (u) { return [(1 - u) * (1 - u) * P0[0] + 2 * (1 - u) * u * P1[0] + u * u * P2[0], (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * P1[1] + u * u * P2[1]]; };
    mk('', X.g, 'left:1130px;top:936px;width:760px;height:12px;background:repeating-linear-gradient(135deg,#3a3a38 0 6px,transparent 6px 14px);opacity:.7');
    var N = 26, FL = 2000;
    for (var i = 1; i < N; i++) {
      var p = B(i / N), cc = mkS('circle', { cx: f1(p[0]), cy: f1(p[1]), r: 8, fill: RED_ }, sv);
      svgFade(X, cc, 1, FL * i / N + 60, 120);
    }
    var ball = prop(X, 'ball', P0[0], P0[1] - 75, 150, 0);
    move(X, ball, function (u) { var p = B(u); return [p[0] - P0[0], p[1] - P0[1], u * 540]; }, 1, 0, FL);
    var q = mk('p7-q', X.g, 'left:1415px;top:470px', '?'); boxAnim(X, q, 2, 'slam', { rot: -6, d: 200 }); q.style.transform = 'rotate(-6deg)';
  };
  var RED_ = '#B65255';

  /* slide 4: the puck slides far over ice and stops at once in sand; a big red ? */
  VIS.puck = function (X) {
    mk('', X.g, 'left:100px;top:800px;width:960px;height:140px;background:#D6E1E7;box-shadow:var(--shadow);background-image:repeating-linear-gradient(100deg,rgba(255,255,255,.7) 0 6px,transparent 6px 90px)');
    mk('', X.g, 'left:1060px;top:800px;width:790px;height:140px;background:#CDB48A;box-shadow:var(--shadow);background-image:radial-gradient(circle,rgba(70,50,20,.55) 2px,transparent 3px);background-size:22px 19px');
    var trail = mk('', X.g, 'left:190px;top:858px;width:790px;height:10px;background:var(--red);border-radius:5px;transform-origin:0 50%;transform:scaleX(0)');
    X.on(function (c) { var t = qt(c, c.B[1] + 150), e = t < 0 ? 0 : ez('outQuart')(Math.min(1, t / 2300)); ss(trail, 'transform', 'scaleX(' + f1(e) + ')'); ss(trail, 'visibility', t < 0 ? 'hidden' : 'visible'); });
    var p1 = prop(X, 'puck', 190, 825, 170, 0);
    move(X, p1, function (u) { return [790 * ez('outQuart')(u), 0]; }, 1, 150, 2300);
    var p2 = prop(X, 'puck', 1100, 825, 170, 0, { beat: 2, an: 'pop' });
    move(X, p2, function (u) { return [150 * ez('outQuad')(u), 0]; }, 2, 300, 380);
    var tk = mk('', X.g, 'left:1330px;top:790px;width:14px;height:160px;background:var(--red);transform:rotate(8deg)'); boxAnim(X, tk, 2, 'slam', { d: 700, rot: 8 });
    var q = mk('p7-q', X.g, 'left:1420px;top:300px', '?'); boxAnim(X, q, 3, 'slam', { rot: 7 }); q.style.transform = 'rotate(7deg)';
  };

  /* slide 7: Earth pulls every body: red arrows run in from all sides; F label */
  VIS.earth = function (X) {
    var cx = 1500, cy = 540, sv = layer(X);
    prop(X, 'earth', cx, cy, 580, 0);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + .2, c = Math.cos(a), s = Math.sin(a);
      arrow(X, sv, cx + 392 * c, cy + 392 * s, cx + 312 * c, cy + 312 * s, 1, i * 120, 380, 12);
    }
    var l = lab(X, 'F<sub>ауыр</sub>', 1650, 90, 3, 0, 'red', 'slam');
  };

  /* slide 8: Newton, the apple falls, the Moon does not */
  VIS.newton = function (X) {
    prop(X, 'newton', 1330, 330, 400, 3, { beat: 1, an: 'slide', from: 'r', dist: 200 });
    var sv = layer(X);
    prop(X, 'earth', 1560, 1330, 1150, 0);
    var str = mkS('path', { d: 'M1590,60 L1590,225', stroke: INK, 'stroke-width': 4, fill: 'none' }, sv);
    X.on(function (c) { var t = qt(c, c.B[2]); ss(str, 'opacity', t < 0 ? '1' : '0'); });
    var ap = prop(X, 'apple', 1590, 290, 130, 8);
    move(X, ap, function (u) { var e = u < .62 ? ez('inQuad')(u / .62) : 1, y = 340 * e; if (u > .62) y -= Math.sin(Math.PI * (u - .62) / .38) * 40 * (1 - (u - .62)); return [0, y, 8 * (1 - e)]; }, 2, 0, 1300);
    prop(X, 'moon', 1790, 330, 180, 0, { beat: 2, an: 'pop', d: 300 });
    arrow(X, sv, 1770, 450, 1680, 690, 3, 0, 600, 12);
    arrow(X, sv, 1590, 650, 1590, 740, 3, 300, 400, 12);
  };

  /* slide 9: the pull always points to the centre: plumb line, centre of gravity, people all around the Earth */
  VIS.earthpeople = function (X) {
    var cx = 1500, cy = 560, R = 245, sv = layer(X);
    prop(X, 'earth', cx, cy, 490, 0);
    prop(X, 'plumb', 1060, 520, 150, 0, { beat: 1, an: 'drop', h: 500 });
    arrow(X, sv, 1175, 230, 1175, 780, 1, 500, 700, 14);
    var dot = mkS('g', {}, sv);
    mkS('circle', { cx: 1060, cy: 819, r: 20, fill: RED_, stroke: '#fff', 'stroke-width': 3 }, dot);
    mkS('path', { d: 'M1028,819 L1092,819 M1060,787 L1060,851', stroke: INK, 'stroke-width': 4 }, dot);
    svgFade(X, dot, 2, 0, 250);
    for (var i = 0; i < 4; i++) {
      var th = -Math.PI / 2 + i * Math.PI / 2, px = cx + R * Math.cos(th), py = cy + R * Math.sin(th);
      var g = mkS('g', { transform: 'translate(' + f1(px) + ',' + f1(py) + ') rotate(' + (th * 180 / Math.PI + 90) + ') scale(1.05)' }, sv);
      mkS('circle', { cx: 0, cy: -112, r: 21, fill: '#EEEDED', stroke: INK, 'stroke-width': 8 }, g);
      mkS('path', { d: 'M0,-90 L0,-40 M0,-40 L-20,2 M0,-40 L20,2 M0,-80 L-28,-52 M0,-80 L28,-52', stroke: INK, 'stroke-width': 8, 'stroke-linecap': 'round', fill: 'none' }, g);
      svgFade(X, g, 3, i * 150, 250);
      arrow(X, sv, cx + (R - 6) * Math.cos(th), cy + (R - 6) * Math.sin(th), cx + 120 * Math.cos(th), cy + 120 * Math.sin(th), 3, 300 + i * 150, 500, 12);
    }
  };

  /* slide 11: dynamometer, the 100 g weight drops onto the hook, 1 N */
  VIS.dyn = function (X) {
    prop(X, 'dynamometer', 1600, 400, 100, 0);
    prop(X, 'weight', 1600, 880, 125, 0, { beat: 3, an: 'drop', h: 380 });
    lab(X, '1 Н', 1730, 205, 3, 900, 'red', 'slam');
  };

  /* slide 14: pulling force to the right, friction to the left, against the motion */
  VIS.pull = function (X) {
    var sv = layer(X);
    mk('', X.g, 'left:1180px;top:800px;width:700px;height:44px;background:#CFC3AC;box-shadow:var(--shadow);background-image:repeating-linear-gradient(135deg,rgba(60,50,30,.35) 0 4px,transparent 4px 16px)');
    var blk = prop(X, 'block', 1500, 680, 420, 0, { beat: 1, an: 'slide', dist: 260 });
    arrow(X, sv, 1730, 650, 1870, 650, 1, 500, 500, 14);
    lab(X, 'F<sub>тарт</sub>', 1700, 520, 1, 900, '', 'pop');
    arrow(X, sv, 1310, 740, 1190, 740, 2, 0, 500, 14);
    lab(X, 'F<sub>үйк</sub>', 1150, 780 - 160, 2, 500, 'red', 'pop');
    var mv = mkS('path', { d: 'M1320,540 L1640,540 M1610,520 L1640,540 L1610,560', stroke: '#3a3a38', 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round', 'stroke-dasharray': '2 16' }, sv);
    svgFade(X, mv, 3, 0, 400);
  };

  /* slide 15: a lens shows two rough surfaces with interlocking bumps, then molecules attract each other */
  VIS.lens = function (X) {
    var cx = 1520, cy = 580, R = 300, sv = layer(X);
    var defs = mkS('defs', {}, sv), cp = mkS('clipPath', { id: 'p7lc' }, defs); mkS('circle', { cx: cx, cy: cy, r: R - 8 }, cp);
    var r = rnd(15), tp = [], bt = [], i, N = 11, x0 = cx - 330, dx = 66;
    for (i = 0; i <= N; i++) { var x = x0 + i * dx; tp.push([x, 440 + (i % 2) * 74 + (r() - .5) * 12]); bt.push([x, (i % 2 ? 556 : 470) + (r() - .5) * 12]); }
    var pth = function (a) { return a.map(function (p, j) { return (j ? 'L' : 'M') + f1(p[0]) + ',' + f1(p[1]); }).join(''); };
    var g = mkS('g', { 'clip-path': 'url(#p7lc)' }, sv);
    mkS('path', { d: pth(tp) + 'L' + f1(tp[N][0]) + ',150 L' + f1(tp[0][0]) + ',150Z', fill: '#CFC8BC' }, g);
    mkS('path', { d: pth(bt) + 'L' + f1(bt[N][0]) + ',980 L' + f1(bt[0][0]) + ',980Z', fill: '#B3A893' }, g);
    var e1 = mkS('path', { d: pth(tp), fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }, g), e2 = mkS('path', { d: pth(bt), fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }, g);
    var ringC = mkS('circle', { cx: cx, cy: cy, r: R, fill: 'none', stroke: INK, 'stroke-width': 16 }, sv);
    var handle = mkS('path', { d: 'M' + f1(cx + R * .72) + ',' + f1(cy + R * .72) + ' L' + f1(cx + R * .72 + 120) + ',' + f1(cy + R * .72 + 120), stroke: '#6B4A2B', 'stroke-width': 42, 'stroke-linecap': 'round' }, sv);
    [g, ringC, handle].forEach(function (e) { svgFade(X, e, 1, 0, 350); });
    for (i = 1; i < N; i += 2) { var c1 = mkS('circle', { cx: f1(tp[i][0]), cy: f1(tp[i][1] + 12), r: 15, fill: 'none', stroke: RED_, 'stroke-width': 7 }, sv); svgFade(X, c1, 1, 500 + i * 70, 200); }
    // molecules (second, smaller lens)
    var mx = 1760, my = 150, mr = 125, g2 = mkS('g', {}, sv), cp2 = mkS('clipPath', { id: 'p7lm' }, defs); mkS('circle', { cx: mx, cy: my, r: mr - 6 }, cp2);
    var gm = mkS('g', { 'clip-path': 'url(#p7lm)' }, g2);
    mkS('rect', { x: mx - mr, y: my - mr, width: 2 * mr, height: mr - 14, fill: '#CFC8BC' }, gm); mkS('rect', { x: mx - mr, y: my + 14, width: 2 * mr, height: mr, fill: '#B3A893' }, gm);
    for (i = 0; i < 5; i++) {
      var ax = mx - 96 + i * 48; mkS('circle', { cx: ax, cy: my - 30, r: 13, fill: '#7F766A', stroke: INK, 'stroke-width': 3 }, gm); mkS('circle', { cx: ax, cy: my + 30, r: 13, fill: '#5E564B', stroke: INK, 'stroke-width': 3 }, gm);
      mkS('path', { d: 'M' + ax + ',' + (my - 14) + ' L' + ax + ',' + (my + 14), stroke: RED_, 'stroke-width': 5, 'stroke-dasharray': '6 6', 'stroke-linecap': 'round' }, gm);
    }
    mkS('circle', { cx: mx, cy: my, r: mr, fill: 'none', stroke: INK, 'stroke-width': 12 }, g2);
    svgFade(X, g2, 2, 0, 400);
    // beat 3: a table that looks smooth, the magnifier slides over it, zoom arrow to the big lens
    box(X, 'left:1480px;top:955px;width:400px;height:46px;background:#CFC3AC;box-shadow:var(--shadow)', 3, 'rise');
    prop(X, 'magnifier', 1700, 890, 230, 0, { beat: 3, an: 'slide', from: 'r', dist: 260, d: 300 });
    arrow(X, sv, 1570, 940, 1540, 890, 3, 600, 300, 10);
  };

  /* slide 18: a second block lands on the first one, N grows */
  VIS.blocks = function (X) {
    var sv = layer(X);
    mk('', X.g, 'left:1200px;top:800px;width:680px;height:44px;background:#CFC3AC;box-shadow:var(--shadow);background-image:repeating-linear-gradient(135deg,rgba(60,50,30,.35) 0 4px,transparent 4px 16px)');
    prop(X, 'block', 1540, 695, 440, 0);
    prop(X, 'block', 1540, 500, 440, 0, { beat: 2, an: 'drop', h: 520 });
    arrow(X, sv, 1540, 250, 1540, 395, 2, 600, 450, 14);
    lab(X, 'N', 1590, 250, 2, 1000, 'red', 'pop');
  };

  /* slide 10: 1 kg weight -> about 10 N */
  VIS.weight10 = function (X) {
    var e = mk('p7-ln plate nob', X.g, 'left:1300px;top:880px;font-size:64px;position:absolute', '1 кг <svg viewBox="0 0 70 30" width="64" height="28" style="position:static;vertical-align:middle"><path d="M2,15 L58,15 M44,3 L60,15 L44,27" fill="none" stroke="#EEEDED" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg> ≈ 10 Н');
    boxAnim(X, e, 4, 'slam', { rot: -1, d: 150 });
  };

  /* slide 26: three apple stickers on the apple tree */
  VIS.tree = function (X) {
    prop(X, 'tree', 1480, 540, 780, 0);
    prop(X, 'apple', 1480, 205, 150, -8, { beat: 1, an: 'drop', h: 300 });
    prop(X, 'apple', 1720, 470, 150, 10, { beat: 2, an: 'drop', h: 300 });
    prop(X, 'apple', 1250, 950, 150, -20, { beat: 3, an: 'drop', h: 300 });
  };
})(window);
