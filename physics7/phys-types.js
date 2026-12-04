/* physics7 slide types (Vox detective desk, Kazakh lesson «Ауырлық күші және үйкеліс күші») on top of ../sequences/lib/vox-deck.js.
   Registers VoxDeck.TYPES: cover7, ideas, cards3, table7, yesno7, hw7. Every numbered «Экранда» line is one click (beat);
   each line enters with its own animation (words / type / write / slam / drop / slide / pop / rise) and key terms get a red hand-drawn
   underline, a red marker or a red ring AFTER the line has landed.  All animations are pure functions of (lt, B) quantised to 12 fps,
   no CSS filters. Kazakh text only in Inter / Oswald / Roboto Condensed / Caveat / Roboto Mono (see phys7.css). */
(function (global) {
  'use strict';
  var V = global.VoxDeck, TYPES = V.TYPES, Hh = V.H, XP = Hh.XP;
  var mk = Hh.mk, mkS = Hh.mkS, svgBox = Hh.svgBox, ss = Hh.ss, st = Hh.st, f1 = Hh.f1, clamp = Hh.clamp, esc = Hh.esc, Q = Hh.Q, ez = Hh.ez, rnd = Hh.rnd, mkImg = Hh.mkImg, ellipsePath = Hh.ellipsePath, ellFit = Hh.ellFit;
  var RED = '#B65255';
  var ROLES = { '1-АҒАЙ': 'r1', '2-АҒАЙ': 'r2', 'ЕКЕУІ': 'r3' };
  // natural pixel sizes of the cut-outs (layout before the lazy src arrives)
  var PS = { apple: [693, 709], earth: [945, 945], moon: [845, 845], jupiter: [945, 945], newton: [809, 1000], dynamometer: [199, 1392], weight: [343, 841], block: [1223, 543], puck: [783, 413], sled: [1389, 673], wheel: [943, 943], wardrobe: [761, 1280], sole: [406, 1100], 'sole-worn': [406, 1100], nail: [283, 1216], bearing: [965, 965], sandpaper: [1131, 801], pencils: [1336, 603], tree: [1193, 1542], plumb: [221, 1442], brake: [925, 925], 'gear-hot': [917, 923], ball: [725, 725], 'ice-sand': [1293, 583], magnifier: [1201, 1201] };

  /* ---------------------------------------------------------------- text */
  var STAR = '<svg class="p7-ic" viewBox="0 0 24 24" aria-hidden="true"><title>★</title><path d="M12 1.5L15 8.6L22.5 9.2L16.8 14.2L18.6 21.6L12 17.7L5.4 21.6L7.2 14.2L1.5 9.2L9 8.6Z" fill="#E8B21E" stroke="#171716" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  var CHECK = '<svg class="p7-ic" viewBox="0 0 24 24" aria-hidden="true"><title>✓</title><path d="M3 13L9.5 19.5L21 5" fill="none" stroke="#2E7D32" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function fmt(s) {   // escape; F_ауыр -> real subscript; μ -> micro sign (same glyph, inside the Latin subset of the bundled fonts); ★ ✓ -> inline svg (the fonts have no such glyphs)
    return esc(s).replace(/([A-Za-z])_([\u0400-\u04FF]+)/g, '$1<sub>$2</sub>').replace(/μ/g, '\u00b5').replace(/★/g, STAR).replace(/✓/g, CHECK);
  }
  var SUBRE = /([A-Za-z])_([\u0400-\u04FF]+)/;
  /* text -> html with key terms (data-k) and, for 'words' / 'type', one .u span per word / character */
  function rich(raw, kts, mode) {
    var segs = [{ s: raw }], N = 0;
    (kts || []).forEach(function (k, ki) {
      var out = [], done = false;
      segs.forEach(function (g) {
        if (done || g.k) { out.push(g); return; }
        var i = g.s.indexOf(k[0]);
        if (i < 0) { out.push(g); return; }
        done = true;
        if (i > 0) out.push({ s: g.s.slice(0, i) });
        out.push({ s: k[0], k: k[1] || 'u', ki: ki });
        if (i + k[0].length < g.s.length) out.push({ s: g.s.slice(i + k[0].length) });
      });
      if (!done && global.console) console.warn('key term not found:', k[0], 'in', raw);
      segs = out;
    });
    function unit(txt) { if (mode === 'none') return fmt(txt); N++; return '<span class="u" style="visibility:hidden">' + fmt(txt) + '</span>'; }
    function piece(s) {   // one word token (no spaces); only 'type' mode has to split F_ауыр itself
      var m = SUBRE.exec(s);
      if (mode !== 'type') return unit(s);
      if (!m) return Array.from(s).map(unit).join('');
      var h = m.index ? piece(s.slice(0, m.index)) : '';
      h += unit(m[1]) + '<sub>' + Array.from(m[2]).map(unit).join('') + '</sub>';
      var post = s.slice(m.index + m[0].length);
      return h + (post ? piece(post) : '');
    }
    var html = '';
    segs.forEach(function (g) {
      var inner = g.s.split(/(\s+)/).map(function (tok) { return /^\s+$/.test(tok) ? tok : tok === '' ? '' : piece(tok); }).join('');
      html += g.k ? '<span class="kt" data-k="' + g.k + '" data-ki="' + g.ki + '">' + inner + '</span>' : inner;
    });
    return { html: html, n: N };
  }

  /* ---------------------------------------------------------------- animation primitives */
  function qt(c, s) { var t = c.lt - s; return t >= 0 ? Math.floor(t / Q + 1e-9) * Q : -1; }
  var DURS = { slam: 420, drop: 700, slide: 560, pop: 480, rise: 520, write: 760, fade: 360 };
  /* whole element enters at beat k (+d): returns its duration in ms */
  function boxAnim(X, el, k, kind, o) {
    o = o || {}; var r0 = o.rot || 0, d = o.d || 0, dist = o.dist || 150, dir = o.from === 'r' ? 1 : -1, dur = o.dur || DURS[kind] || 500;
    if (o.card) { dir = 1; dist = Math.min(dist, 70); el.style.transformOrigin = '0 0'; }   // inside a ruled card nothing may cross the red margin line
    el.style.visibility = 'hidden';
    X.on(function (c) {
      var t = qt(c, c.B[k] + d);
      if (t < 0) { ss(el, 'visibility', 'hidden'); return; }
      var tx = 0, ty = 0, sc = 1, rot = r0, op = 1, clip = '', n = Math.floor(t / Q + 1e-9), e;
      switch (kind) {
        case 'slam': sc = [1.38, 1.18, 1.07, 1][Math.min(n, 3)]; rot = r0 + (o.card ? 0 : [-4, -2, -.8, 0][Math.min(n, 3)]); op = n === 0 ? .7 : 1; break;
        case 'drop': ty = t < 420 ? -(1 - ez('inQuad')(t / 420)) * (o.h || 130) : t < 640 ? -Math.sin(Math.PI * (t - 420) / 220) * 20 : 0; op = n === 0 ? .6 : 1; rot = r0 + (t < 420 ? -(1 - t / 420) * 3 : 0); break;
        case 'slide': e = 1 - ez('outQuart')(Math.min(1, t / dur)); tx = dir * e * dist; rot = r0 + dir * e * 4; op = .4 + .6 * Math.min(1, t / 200); break;
        case 'pop': sc = [.7, .92, 1.09, 1.03, 1][Math.min(n, 4)]; op = n === 0 ? .6 : 1; break;
        case 'rise': e = 1 - ez('outQuart')(Math.min(1, t / dur)); ty = e * 60; op = .35 + .65 * Math.min(1, t / 200); break;
        case 'write': e = ez('outQuad')(Math.min(1, t / dur)); clip = 'inset(-20% ' + f1((1 - e) * 100) + '% -20% -4%)'; break;
        default: op = Math.min(1, .25 + t / dur);
      }
      ss(el, 'visibility', 'visible'); ss(el, 'opacity', String(op));
      ss(el, 'transform', 'translate(' + f1(tx) + 'px,' + f1(ty) + 'px) rotate(' + f1(rot) + 'deg) scale(' + sc + ')');
      if (kind === 'write') ss(el, 'clipPath', clip);
    });
    X.dur(k, d + dur + 250);
    return d + dur;
  }
  /* word-by-word / typed reveal of the .u spans inside el */
  function reveal(X, el, k, mode, N, o) {
    o = o || {}; var us = el.querySelectorAll('.u'), stag = o.stag || 80, cps = o.cps || 34, d = o.d || 0;
    el.style.visibility = 'hidden';
    X.on(function (c) {
      var t = qt(c, c.B[k] + d), n = 0;
      if (t >= 0) n = Math.min(us.length, mode === 'type' ? Math.floor(t * cps / 1000) + 1 : Math.floor(t / stag) + 1);
      var was = el._n || 0;
      if (n !== was) { var a = Math.min(n, was), b = Math.max(n, was), v = n > was ? 'visible' : 'hidden'; for (var i = a; i < b; i++) ss(us[i], 'visibility', v); el._n = n; }
      ss(el, 'visibility', n > 0 ? 'visible' : 'hidden');
    });
    var land = d + (mode === 'type' ? us.length / cps * 1000 : us.length * stag) + 120;
    X.dur(k, land + 250);
    return land;
  }
  function lineAnim(X, el, k, an, N, df) {
    if (an === 'words' || an === 'type') return reveal(X, el, k, an, N, df);
    return boxAnim(X, el, k, an, { card: !df.at && !df.nocard, rot: df.rot || 0, d: df.d || 0, dist: df.dist, from: df.from, h: df.h });
  }
  /* key terms get a red hand underline / red marker / red ring once the line has landed */
  function decorate(X, line, k, land, dark) {
    var dc = { n: 0 };
    X.late.push(function () {
      var ks = line.querySelectorAll('.kt');
      Array.prototype.forEach.call(ks, function (kt, ii) {
        var kind = kt.getAttribute('data-k'); if (!kind || kind === 'none') return;
        var L = kt.offsetLeft, T = kt.offsetTop, w = kt.offsetWidth, h = kt.offsetHeight, d = land + 200 + ii * 300, r = rnd(900 + (kt.textContent.length * 7) + ii)();
        if (kind === 'u') {
          var sv = mkS('svg', { viewBox: '0 0 ' + f1(w + 16) + ' 26', 'class': 'p7-ul' + (dark ? ' dk' : '') }, line);
          sv.style.cssText = 'left:' + f1(L - 8) + 'px;top:' + f1(T + h - 14) + 'px;width:' + f1(w + 16) + 'px;height:26px';
          var p1 = mkS('path', { d: 'M6,' + f1(10 + r * 3) + ' Q' + f1(w * .5) + ',' + f1(3 + r * 5) + ' ' + f1(w + 8) + ',' + f1(8 + r * 4), 'stroke-width': 6 }, sv);
          var p2 = mkS('path', { d: 'M' + f1(w * .12) + ',20 Q' + f1(w * .6) + ',' + f1(15 + r * 4) + ' ' + f1(w + 2) + ',21', 'stroke-width': 4.5 }, sv);
          X.draw(p1, k, d, 420); X.draw(p2, k, d + 260, 380); X.dur(k, d + 800);
        } else if (kind === 'm') {
          var mm = mk('p7-redm' + (dark ? ' dk' : ''), line, 'left:' + f1(L - 10) + 'px;top:' + f1(T + h * .08) + 'px;width:' + f1(w + 20) + 'px;height:' + f1(h * .82) + 'px');
          mm.style.visibility = 'hidden';
          X.on(function (c) { var s = c.B[k] + d, p = c.p(s, 800, 'outQuad'); ss(mm, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(mm, 'clipPath', 'inset(0 ' + f1((1 - p) * 100) + '% 0 0)'); });
          X.dur(k, d + 1000);
        } else if (kind === 'o') {
          var rx = w / 2 + 34, ry = h / 2 + 20, pw = 2 * rx + 16, ph = 2 * ry + 16;
          var sv2 = mkS('svg', { viewBox: '0 0 ' + f1(pw) + ' ' + f1(ph), 'class': 'p7-ul' }, line);
          sv2.style.cssText = 'left:' + f1(L + w / 2 - pw / 2) + 'px;top:' + f1(T + h / 2 - ph / 2) + 'px;width:' + f1(pw) + 'px;height:' + f1(ph) + 'px';
          var p3 = mkS('path', { d: ellipsePath(pw / 2, ph / 2, rx, ry, 40 + ii, 2.6), 'class': 'vx-ell' }, sv2);
          X.draw(p3, k, d, 700); X.dur(k, d + 1000);
        }
      });
    });
  }
  /* a ring drawn around a whole element (formula plate) after it has landed */
  function ring(X, el, k, d, rx, ry) {
    X.late.push(function () {
      var w = el.offsetWidth, h = el.offsetHeight, R = rx != null ? rx : w / 2 + 56, Ry = ry != null ? ry : h / 2 + 36, pw = 2 * R + 16, ph = 2 * Ry + 16;
      var sv = mkS('svg', { viewBox: '0 0 ' + f1(pw) + ' ' + f1(ph), 'class': 'p7-ul' }, el);
      sv.style.cssText = 'left:' + f1(w / 2 - pw / 2) + 'px;top:' + f1(h / 2 - ph / 2) + 'px;width:' + f1(pw) + 'px;height:' + f1(ph) + 'px';
      var p = mkS('path', { d: ellipsePath(pw / 2, ph / 2, R, Ry, 77, 2.8), 'class': 'vx-ell' }, sv);
      X.draw(p, k, d, 800); X.dur(k, d + 1100);
    });
  }

  /* ---------------------------------------------------------------- building blocks */
  function badge(X, role) {
    var e = mk('p7-role ' + (ROLES[role] || 'r3'), X.g, '', '<i></i><span>' + esc(role) + '</span>'); return e;
  }
  function prop(X, src, cx, cy, w, rot, o) {
    o = o || {}; var ps = PS[src] || [1, 1], h = w * ps[1] / ps[0], parent = o.parent || X.g;
    var e = mk('vx-photo bare', parent, 'left:' + f1(cx - w / 2) + 'px;top:' + f1(cy - h / 2) + 'px;width:' + f1(w) + 'px;height:' + f1(h) + 'px;transform:rotate(' + (rot || 0) + 'deg)');
    mkImg(e, src, 'sh', Hh.LAZY, function () { e.classList.add('miss'); });
    if (o.beat != null) boxAnim(X, e, o.beat, o.an || 'pop', { rot: rot || 0, d: o.d || 0, dist: o.dist, from: o.from, h: o.h || 420 });
    return e;
  }
  function pcard(X, o) {
    var el = X.card(o.x, o.y, o.w, o.h || 100, o.rot == null ? -.7 : o.rot, 'p7' + (o.cls ? ' ' + o.cls : ''), '--ml:' + (o.ml || 66) + 'px');
    if (!o.h) el.style.height = 'auto';
    if (o.fs) el.style.setProperty('--fs', o.fs + 'px');
    if (o.pitch) el.style.setProperty('--pitch', o.pitch + 'px');
    if (o.tab) mk('vx-tab', el, '', esc(o.tab));
    var list = mk('p7-list', el, '');
    X.mainCard = el; X.pin = { x: o.x + o.w - 70, y: o.y + 10 };
    return { el: el, list: list };
  }
  /* lines: each def = {t, kt, an, st, at:[x,y], css, d, ring, ...}; flows in `parent` unless def.at */
  function lines(X, parent, defs, o) {
    o = o || {}; var out = [];
    defs.forEach(function (df, i) {
      var k = df.beat || i + 1, an = df.an || 'words', mode = (an === 'words' || an === 'type') ? an : 'none';
      var r = rich(df.t, df.kt, mode), par = df.at ? X.g : parent, css = df.css || '';
      if (df.at) css = 'position:absolute;left:' + df.at[0] + 'px;top:' + df.at[1] + 'px;' + (df.w ? 'width:' + df.w + 'px;' : '') + css;
      var el = mk('p7-ln' + (df.st ? ' ' + df.st : '') + (df.at ? ' nob' : ''), par, css, r.html);
      el.setAttribute('data-sc', k);
      if (df.fs) el.style.fontSize = df.fs + 'px';
      if (df.rot) el.style.transform = 'rotate(' + df.rot + 'deg)';
      var land = lineAnim(X, el, k, an, r.n, df);
      decorate(X, el, k, land, df.st === 'dk');
      if (df.ring) ring(X, el, k, land + 150, df.ringRx, df.ringRy);
      out.push(el);
    });
    return out;
  }
  function simpleArrow(X, svg, x1, y1, x2, y2, k, d, dur, w) {
    var a = Math.atan2(y2 - y1, x2 - x1), hl = 38, wd = w || 13;
    var sh = mkS('path', { d: 'M' + f1(x1) + ',' + f1(y1) + ' L' + f1(x2 - Math.cos(a) * 8) + ',' + f1(y2 - Math.sin(a) * 8), 'class': 'vx-thread', 'stroke-width': wd }, svg);
    var hd = mkS('path', { d: 'M' + f1(x2 - Math.cos(a - .46) * hl) + ',' + f1(y2 - Math.sin(a - .46) * hl) + ' L' + f1(x2) + ',' + f1(y2) + ' L' + f1(x2 - Math.cos(a + .46) * hl) + ',' + f1(y2 - Math.sin(a + .46) * hl), 'class': 'vx-thread', 'stroke-width': wd }, svg);
    X.draw(sh, k, d, dur); X.draw(hd, k, d + dur * .85, 220); X.dur(k, d + dur + 400);
    return [sh, hd];
  }
  function lab(X, html, x, y, k, d, cls, an) {
    var e = mk('p7-lab' + (cls ? ' ' + cls : ''), X.g, 'left:' + x + 'px;top:' + y + 'px', html);
    boxAnim(X, e, k, an || 'pop', { d: d || 0, rot: -1.5 }); return e;
  }
  function frame(X, sp) { badge(X, sp.role); }
  function notePos(X, sp) { return sp; }

  /* ---------------------------------------------------------------- cover (slide 1) */
  TYPES.cover7 = function (X, sp) {
    badge(X, sp.role);
    var t = X.newsprint(110, 130, 1130, 400, -1.3, '<div class="p7-h1" style="font-size:96px">' + esc(sp.title1) + ' <br>' + esc(sp.title2) + '</div>', 5, 'big');
    boxAnim(X, t, 0, 'slide', { rot: -1.3, d: 150, dist: 90 });
    var pl = X.plate(sp.tag, 'left:150px;top:600px;font-size:56px;transform:rotate(-1deg)', 0, 1400); X.dur(0, 3300); t.setAttribute('data-sc', 0); pl.setAttribute('data-sc', 0);
    prop(X, 'block', 1180, 880, 640, -2, { beat: 0, an: 'slide', from: 'r', d: 300, dist: 120 });
    prop(X, 'dynamometer', 1700, 480, 120, 3, { beat: 0, an: 'rise', d: 700 });
    var ap = prop(X, 'apple', 1180, 640, 250, 8);
    ap.style.visibility = 'hidden';
    X.on(function (c) {   // the apple falls from the top of the frame onto the block, bounces twice
      var t0 = qt(c, 600);
      if (t0 < 0) { ss(ap, 'visibility', 'hidden'); return; }
      var y = 0;
      if (t0 < 520) y = -(1 - ez('inQuad')(t0 / 520)) * 900; else if (t0 < 780) y = -Math.sin(Math.PI * (t0 - 520) / 260) * 90; else if (t0 < 960) y = -Math.sin(Math.PI * (t0 - 780) / 180) * 30;
      ss(ap, 'visibility', 'visible'); ss(ap, 'transform', 'translate(0px,' + f1(y) + 'px) rotate(' + f1(8 + (t0 < 520 ? (1 - t0 / 520) * -20 : 0)) + 'deg)');
    });
    X.pin = { x: 600, y: 130 };
  };

  /* ---------------------------------------------------------------- ideas: card (or free layout) + lines + props + named visual */
  var VIS = {};
  TYPES.ideas = function (X, sp) {
    badge(X, sp.role);
    var c = sp.card ? pcard(X, sp.card) : null;
    var ln = lines(X, c ? c.list : X.g, sp.defs, {});
    (sp.props || []).forEach(function (p) { prop(X, p.src, p.x, p.y, p.w, p.rot, p); });
    if (sp.vis && VIS[sp.vis]) VIS[sp.vis](X, sp, { card: c, lns: ln });
    if (sp.pin) X.pin = sp.pin;
    if (!X.pin) X.pin = { x: 960, y: 140 };
  };

  /* ---------------------------------------------------------------- cards3: sticker cards with a picture, one per click (2, 16, 21, 22) */
  TYPES.cards3 = function (X, sp) {
    badge(X, sp.role);
    var ANS = ['drop', 'slide', 'pop', 'rise'];
    sp.cards.forEach(function (cd, i) {
      var k = i + 1, an = cd.an || ANS[i % 4], el = mk('p7-gc', X.g, 'left:' + cd.x + 'px;top:' + cd.y + 'px;width:' + cd.w + 'px;height:' + cd.h + 'px;transform:rotate(' + (cd.rot || 0) + 'deg);--gfs:' + (cd.fs || 44) + 'px');
      mk('tapeA', el, '');
      var im = mk('vx-photo bare', el, 'left:' + f1((cd.w - cd.iw) / 2) + 'px;top:' + cd.iy + 'px;width:' + cd.iw + 'px;height:' + f1(cd.iw * PS[cd.img][1] / PS[cd.img][0]) + 'px');
      mkImg(im, cd.img, 'sh', Hh.LAZY, function () { im.classList.add('miss'); });
      var r = rich(cd.t, cd.kt, 'none'), tt = mk('ttl', el, 'top:' + cd.ty + 'px', r.html);
      tt.style.isolation = 'isolate'; tt.setAttribute('data-sc', k);
      var land = boxAnim(X, el, k, an, { rot: cd.rot || 0, dist: 170, from: i % 2 ? 'r' : 'l', h: 150 });
      decorate(X, tt, k, land + 150, false);
      if (cd.extra) cd.extra.forEach(function (e) { e(X, el, k); });
    });
    if (sp.foot) {
      var f = lines(X, X.g, [Object.assign({ beat: sp.cards.length + 1 }, sp.foot)], {})[0];
    }
    if (sp.timer) {
      var tm = mk('p7-tm', X.g, 'left:' + sp.timer.x + 'px;top:' + sp.timer.y + 'px');
      Hh.timer(X, tm, 0, 0, 1, sp.timer.sec);
    }
    X.pin = { x: sp.cards[0].x + sp.cards[0].w / 2, y: sp.cards[0].y };
  };

  /* ---------------------------------------------------------------- table rows (12, 17): [head] rows [foot] */
  TYPES.table7 = function (X, sp) {
    badge(X, sp.role);
    var c = pcard(X, sp.card); c.el.classList.add('clean'); X.mainCard = c.el;
    var k = 0, ys = sp.card.pad || 40, y = ys;
    sp.items.forEach(function (it, i) {
      k = i + 1;
      if (it.kind === 'row') {
        var row = mk('p7-row', c.el, 'top:' + y + 'px;height:' + (it.h || 150) + 'px'); row.style.cssText += ';display:flex;align-items:center;gap:30px;left:50px;right:30px;';
        var wrap = row; row.setAttribute('data-sc', k);
        if (it.icon) { var ic = mk('vx-photo bare', row, 'position:relative!important;flex:none;width:' + it.icon.w + 'px;height:' + f1(it.icon.w * PS[it.icon.src][1] / PS[it.icon.src][0]) + 'px;margin-right:' + (it.icon.mr || 0) + 'px'); mkImg(ic, it.icon.src, 'sh', Hh.LAZY); }
        var ra = rich(it.a, it.akt, 'none'), a = mk('a', row, 'position:static!important;flex:none', ra.html);
        if (it.aw !== 0) mk('', row, 'flex:none;width:' + (it.aw || 70) + 'px;height:30px', '<svg viewBox="0 0 70 30" width="100%" height="100%" style="position:static"><path d="M2,15 L58,15 M44,3 L60,15 L44,27" fill="none" stroke="' + RED + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
        var rb = rich(it.b, it.bkt, 'none'), b = mk('b', row, 'position:static!important;flex:none', rb.html);
        a.style.fontSize = (sp.rfs || 46) + 'px'; if (it.awid) a.style.width = it.awid + 'px'; b.style.fontSize = (sp.rbf || 62) + 'px';
        var land = boxAnim(X, row, k, it.an || 'slide', { dist: 160, from: 'l', rot: 0 });
        decorate(X, b, k, land, false);
        if (it.bar) {
          var bar = mk('p7-bar' + (it.bar.g ? ' g' : ''), c.el, 'left:' + it.bar.x + 'px;top:' + (y + (it.h || 150) / 2 - 17) + 'px;width:' + it.bar.w + 'px;transform:scaleX(0)'), bw = it.bar.w;
          bar.style.visibility = 'hidden';
          X.on(function (cc) { var t = qt(cc, cc.B[k] + land + 100); if (t < 0) { ss(bar, 'visibility', 'hidden'); return; } var e = ez('outQuart')(Math.min(1, t / 700)); ss(bar, 'visibility', 'visible'); ss(bar, 'transform', 'scaleX(' + f1(e) + ')'); });
          X.dur(k, land + 900);
        }
        y += (it.h || 150) + (it.gap || 14);
      } else {   // head / foot: ordinary line (flows or placed)
        var df = Object.assign({ beat: k, an: it.an || 'words' }, it);
        var el = lines(X, c.el, [df], {})[0];
        el.style.position = 'absolute'; el.style.left = (it.x != null ? it.x : 50) + 'px'; el.style.top = y + 'px'; if (it.w) el.style.width = it.w + 'px';
        el.classList.add('nob');
        y += (it.h || 100) + (it.gap || 14);
      }
    });
    c.el.style.height = (sp.card.h || y + 40) + 'px';
    (sp.props || []).forEach(function (p) { prop(X, p.src, p.x, p.y, p.w, p.rot, p); });
    if (sp.vis && VIS[sp.vis]) VIS[sp.vis](X, sp, { card: c });
  };

  /* ---------------------------------------------------------------- yes / no (24): statement on click, stamp ИӘ / ЖОҚ a few seconds later */
  TYPES.yesno7 = function (X, sp) {
    badge(X, sp.role);
    var c = pcard(X, sp.card); c.el.classList.add('clean'); X.mainCard = c.el;
    var rh = sp.rh || 150;
    sp.items.forEach(function (it, i) {
      var k = i + 1, y = 30 + i * rh;
      var r = rich(it.s, it.kt, 'words'), s = mk('s', c.el, 'top:' + y + 'px;left:70px;width:' + (sp.sw || 1050) + 'px', r.html);
      s.className = 's p7-ln nob'; s.setAttribute('data-sc', k); s.style.cssText += ';position:absolute;font:600 52px/1.2 var(--kk-body);isolation:isolate';
      var land = reveal(X, s, k, 'words', r.n, { stag: 70 });
      decorate(X, s, k, land, false);
      var yes = it.yes, d = land + (sp.wait || 3200);
      var stp = mk('p7-ynstamp ' + (yes ? 'yes' : 'no'), c.el, 'left:' + (sp.sx || 1170) + 'px;top:' + (y + 2) + 'px;transform:rotate(' + (yes ? -6 : 5) + 'deg)', yes ? 'ИӘ' : 'ЖОҚ');
      stp.style.visibility = 'hidden'; stp.setAttribute('data-cover', '1'); stp.setAttribute('data-sc', k);
      X.on(function (cc) {
        var t = qt(cc, cc.B[k] + d); if (t < 0) { ss(stp, 'visibility', 'hidden'); return; }
        var n = Math.floor(t / Q + 1e-9), sc = n === 0 ? 1.35 : n === 1 ? 1.14 : n === 2 ? 1.04 : 1;
        ss(stp, 'visibility', 'visible'); ss(stp, 'transform', 'rotate(' + (yes ? -6 : 5) + 'deg) scale(' + sc + ')');
      });
      var tot = d + 700;
      if (it.note) {
        var nt = mk('nt', c.el, 'left:' + ((sp.sx || 1170) + (yes ? 0 : 330)) + 'px;top:' + (y + 14) + 'px;width:' + (sp.nw || 330) + 'px', esc(it.note)); nt.style.visibility = 'hidden'; nt.setAttribute('data-sc', k);
        nt.style.cssText += ';font:700 48px/1.05 var(--kk-hand);color:var(--redd)';
        boxAnim(X, nt, k, 'write', { d: d + 500, dur: 600 }); tot = d + 1300;
      }
      X.dur(k, tot);
    });
    (sp.props || []).forEach(function (p) { prop(X, p.src, p.x, p.y, p.w, p.rot, p); });
    if (sp.vis && VIS[sp.vis]) VIS[sp.vis](X, sp, { card: c });
  };

  /* ---------------------------------------------------------------- question -> answer lines (6, 25): the question types in on the click, the answer is written a few seconds later */
  TYPES.qa7 = function (X, sp) {
    badge(X, sp.role);
    var c = pcard(X, sp.card); X.mainCard = c.el;
    sp.items.forEach(function (it, i) {
      var k = i + 1, parts = it.t.split(' → '), q = parts[0], a = parts[1];
      var wrap = mk('p7-ln nob', c.list, 'padding-bottom:' + (it.pb || 10) + 'px;line-height:' + (sp.lh || 64) + 'px;font-size:' + (sp.qf || 46) + 'px');
      var rq = rich(q, it.qkt, 'type'), qe = mk('', wrap, 'display:block;position:relative', rq.html);
      var ra = rich(a, it.akt, 'none'), ae = mk('', wrap, 'display:block;position:relative;margin-top:2px;color:var(--redd);font-family:' + (sp.af || 'var(--kk-hand)') + ';font-weight:700;font-size:' + (sp.afs || 54) + 'px;line-height:' + (sp.alh || 62) + 'px;isolation:isolate', ra.html);
      var landQ = reveal(X, qe, k, 'type', rq.n, { cps: 44 });
      var d = landQ + (sp.wait || 2600);
      var ar = boxAnim(X, ae, k, 'write', { d: d, dur: 800 });
      decorate(X, ae, k, ar, false);
      var bul = wrap; bul.style.position = 'relative';
      X.dur(k, ar + 1200);
      wrap.setAttribute('data-q', '1'); wrap.setAttribute('data-sc', k);
    });
    (sp.props || []).forEach(function (p) { prop(X, p.src, p.x, p.y, p.w, p.rot, p); });
    if (sp.vis && VIS[sp.vis]) VIS[sp.vis](X, sp, { card: c });
  };

  /* named visuals live in phys-vis.js */
  TYPES._vis = VIS;
  global.P7 = { VIS: VIS, rich: rich, boxAnim: boxAnim, reveal: reveal, decorate: decorate, ring: ring, lines: lines, prop: prop, pcard: pcard, badge: badge, lab: lab, simpleArrow: simpleArrow, qt: qt, PS: PS, RED: RED, fmt: fmt };
})(window);
