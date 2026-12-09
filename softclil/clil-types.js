/* softclil slide types (Vox desk, English deck "Integrating Soft CLIL in High School") on top of ../sequences/lib/vox-deck.js.
   Registers VoxDeck.TYPES: clCover, clIdeas, clList, clQuote, clSteps, clCards, clCompare, clRefs.
   Every numbered scenario line is ONE click (beat k); lines marked auto are beat 0 and appear by themselves on entry.
   Markup of a raw line: a line that STARTS with **Label:** -> bold title of the row / card / step;
   any other **term** -> key-term mark drawn right after the line has landed ('y' yellow marker, 'u' red underline, 'o' red oval, 'm' red marker).
   Entrance animations (words / type / write / slam / drop / slide / pop / rise) are pure functions of (lt, B) quantised to 12 fps.
   No CSS filters anywhere: pictures come from baked variants (tools/bake_variants.py). Only the generated pieces of assets/img are used. */
(function (global) {
  'use strict';
  var V = global.VoxDeck, TYPES = V.TYPES, Hh = V.H;
  var mk = Hh.mk, mkS = Hh.mkS, ss = Hh.ss, f1 = Hh.f1, esc = Hh.esc, Q = Hh.Q, ez = Hh.ez, rnd = Hh.rnd, mkImg = Hh.mkImg, ellipsePath = Hh.ellipsePath, LAZY = Hh.LAZY;
  var IMGS = global.CLIL_IMG || {};

  /* ---------------------------------------------------------------- text */
  var NE = '<svg class="cl-ne" viewBox="0 0 48 48" aria-hidden="true"><title>≠</title><path d="M5 18H43"/><path d="M5 31H43"/><path d="M31 3L17 45"/></svg>';
  function fmt(s) { return esc(s).replace(/≠/g, NE); }   // the bundled fonts have no U+2260: drawn as a red svg
  /* raw line -> {label, segs, terms, plain} */
  function parse(raw) {
    var label = null, m = /^\*\*([^*]+:)\*\*\s*/.exec(raw);
    if (m) { label = m[1]; raw = raw.slice(m[0].length); }
    var segs = [], terms = 0, re = /\*\*([^*]+)\*\*/g, last = 0, mm;
    while ((mm = re.exec(raw))) { if (mm.index > last) segs.push({ s: raw.slice(last, mm.index) }); segs.push({ s: mm[1], k: terms++ }); last = mm.index + mm[0].length; }
    if (last < raw.length) segs.push({ s: raw.slice(last) });
    return { label: label, segs: segs, terms: terms };
  }
  /* parsed line -> html; mode 'words' / 'type' wrap every word / character into a hidden .u span, 'none' = plain */
  function rich(P, mode, kinds) {
    var N = 0;
    function unit(t) { if (mode === 'none') return fmt(t); N++; return '<span class="u" style="visibility:hidden">' + fmt(t) + '</span>'; }
    function words(s) {
      return s.split(/(\s+)/).map(function (tok) { if (tok === '' || /^\s+$/.test(tok)) return tok; return mode === 'type' ? Array.from(tok).map(unit).join('') : unit(tok); }).join('');
    }
    var html = '';
    if (P.label) html += '<b class="lb">' + words(P.label) + '</b> ';
    P.segs.forEach(function (g) {
      var h = words(g.s);
      html += g.k != null ? '<span class="kt ' + ((kinds[g.k] || 'y') === 'y' ? 'ky' : 'kb' + (kinds[g.k] === 'o' ? ' ko' : '')) + '" data-ki="' + g.k + '">' + h + '</span>' : h;
    });
    return { html: html, n: N };
  }

  /* ---------------------------------------------------------------- animation primitives (as in physics7) */
  function qt(c, s) { var t = c.lt - s; return t >= 0 ? Math.floor(t / Q + 1e-9) * Q : -1; }
  var DURS = { slam: 420, drop: 700, slide: 560, pop: 480, rise: 520, write: 760, fade: 360 };
  function boxAnim(X, el, k, kind, o) {
    o = o || {}; var r0 = o.rot || 0, d = o.d || 0, dist = o.dist || 150, dir = o.from === 'r' ? 1 : -1, dur = o.dur || DURS[kind] || 500;
    if (o.card) { dir = 1; dist = Math.min(dist, 60); el.style.transformOrigin = '0 0'; }
    el.style.visibility = 'hidden';
    X.on(function (c) {
      var t = qt(c, c.B[k] + d);
      if (t < 0) { ss(el, 'visibility', 'hidden'); return; }
      var tx = 0, ty = 0, sc = 1, rot = r0, op = 1, clip = '', n = Math.floor(t / Q + 1e-9), e;
      switch (kind) {
        case 'slam': sc = [1.3, 1.14, 1.05, 1][Math.min(n, 3)]; rot = r0 + (o.card ? 0 : [-4, -2, -.8, 0][Math.min(n, 3)]); op = n === 0 ? .7 : 1; break;
        case 'drop': ty = t < 420 ? -(1 - ez('inQuad')(t / 420)) * (o.hd || 130) : t < 640 ? -Math.sin(Math.PI * (t - 420) / 220) * 20 : 0; op = n === 0 ? .6 : 1; rot = r0 + (t < 420 ? -(1 - t / 420) * 3 : 0); break;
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
  function reveal(X, el, k, mode, o) {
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
  function lineAnim(X, el, k, an, o) {
    if (an === 'words' || an === 'type') return reveal(X, el, k, an, { d: o.d, cps: o.cps, stag: o.stag });
    return boxAnim(X, el, k, an, { card: !o.free, rot: o.rot || 0, d: o.d || 0, dist: o.dist, from: o.from, hd: o.hd });
  }

  /* ---------------------------------------------------------------- marks */
  function marks(X, el, k, land, kinds) {
    Array.prototype.forEach.call(el.querySelectorAll('.kt'), function (kt, ii) {
      var kind = kinds[ii] || 'y', d = land + 200 + ii * 320;
      if (kind === 'y') {   // yellow marker: a background wipe, works across line breaks
        X.on(function (c) { var s = c.B[k] + d; ss(kt, 'backgroundSize', f1(c.p(s, 520, 'outQuad') * 100) + '% 56%'); });
        X.dur(k, d + 700);
        return;
      }
      X.late.push(function () {
        var L = kt.offsetLeft, T = kt.offsetTop, w = kt.offsetWidth, h = kt.offsetHeight, r = rnd(900 + kt.textContent.length * 7 + ii)();
        if (kind === 'u') {
          var sv = mkS('svg', { viewBox: '0 0 ' + f1(w + 16) + ' 26', 'class': 'cl-ul' }, el);
          sv.style.cssText = 'left:' + f1(L - 8) + 'px;top:' + f1(T + h - 14) + 'px;width:' + f1(w + 16) + 'px;height:26px';
          var p1 = mkS('path', { d: 'M6,' + f1(10 + r * 3) + ' Q' + f1(w * .5) + ',' + f1(3 + r * 5) + ' ' + f1(w + 8) + ',' + f1(8 + r * 4), 'stroke-width': 6 }, sv);
          var p2 = mkS('path', { d: 'M' + f1(w * .12) + ',20 Q' + f1(w * .6) + ',' + f1(15 + r * 4) + ' ' + f1(w + 2) + ',21', 'stroke-width': 4.5 }, sv);
          X.draw(p1, k, d, 420); X.draw(p2, k, d + 260, 380); X.dur(k, d + 800);
        } else if (kind === 'm') {
          var mm = mk('cl-redm', el, 'left:' + f1(L - 10) + 'px;top:' + f1(T + h * .08) + 'px;width:' + f1(w + 20) + 'px;height:' + f1(h * .82) + 'px');
          mm.style.visibility = 'hidden';
          X.on(function (c) { var s = c.B[k] + d, p = c.p(s, 800, 'outQuad'); ss(mm, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(mm, 'clipPath', 'inset(0 ' + f1((1 - p) * 100) + '% 0 0)'); });
          X.dur(k, d + 1000);
        } else if (kind === 'o') {
          var fz = parseFloat(getComputedStyle(kt).fontSize) || 56, rx = w / 2 * 1.6 + 10, ry = fz * .8, pw = 2 * rx + 16, ph = 2 * ry + 16;
          var sv2 = mkS('svg', { viewBox: '0 0 ' + f1(pw) + ' ' + f1(ph), 'class': 'cl-ul' }, el);
          var u0 = kt.querySelector('.u'), cy = u0 ? u0.offsetTop + u0.offsetHeight / 2 : T + h / 2;   // centre on the glyphs, not on the line box
          sv2.style.cssText = 'left:' + f1(L + w / 2 - pw / 2) + 'px;top:' + f1(cy - ph / 2) + 'px;width:' + f1(pw) + 'px;height:' + f1(ph) + 'px';
          var p3 = mkS('path', { d: ellipsePath(pw / 2, ph / 2, rx, ry, 40 + ii, 2), 'class': 'vx-ell' }, sv2);
          X.draw(p3, k, d, 700); X.dur(k, d + 1000);
        }
      });
    });
  }
  /* hand-drawn red strike-through over a (shrink-wrapped) line */
  function strike(X, el, k, d) {
    X.late.push(function () {
      var w = el.offsetWidth, h = el.offsetHeight;
      var sv = mkS('svg', { viewBox: '0 0 ' + f1(w + 40) + ' ' + f1(h), 'class': 'cl-ul' }, el);
      sv.style.cssText = 'left:-20px;top:0;width:' + f1(w + 40) + 'px;height:' + f1(h) + 'px';
      var y = h * .56;
      var p1 = mkS('path', { d: 'M4,' + f1(y + 6) + ' Q' + f1(w * .3) + ',' + f1(y - 10) + ' ' + f1(w * .55) + ',' + f1(y + 4) + ' T' + f1(w + 36) + ',' + f1(y - 4), 'stroke-width': 9, 'class': 'cl-st' }, sv);
      var p2 = mkS('path', { d: 'M14,' + f1(y + 20) + ' Q' + f1(w * .4) + ',' + f1(y + 6) + ' ' + f1(w + 24) + ',' + f1(y + 12), 'stroke-width': 6, 'class': 'cl-st' }, sv);
      X.draw(p1, k, d, 520); X.draw(p2, k, d + 330, 420); X.dur(k, d + 900);
    });
  }
  /* hand-drawn green tick at the right end of a row, drawn after the row has landed */
  function tick(X, el, k, d, cls) {
    var sv = mkS('svg', { viewBox: '0 0 100 100', 'class': 'cl-tick' + (cls ? ' ' + cls : '') }, el);
    var p = mkS('path', { d: 'M10,56 L38,86 L92,14' }, sv);
    X.draw(p, k, d, 420); X.dur(k, d + 700);
    return sv;
  }
  function cross(X, k, d, x, y, w) {   // red hand-drawn X over a prop
    var sv = mkS('svg', { viewBox: '0 0 100 100', 'class': 'cl-cross' }, X.g);
    sv.style.cssText = 'left:' + f1(x - w / 2) + 'px;top:' + f1(y - w / 2) + 'px;width:' + w + 'px;height:' + w + 'px;z-index:7';
    X.draw(mkS('path', { d: 'M12,10 L90,92' }, sv), k, d, 320); X.draw(mkS('path', { d: 'M90,8 L10,90' }, sv), k, d + 300, 320); X.dur(k, d + 800);
  }

  /* ---------------------------------------------------------------- building blocks */
  /* one scenario line: o = {k, an, mk, base, cls, css, at:[x,y], w, fs, rot, d, strike, tick, free, ai} */
  function line(X, parent, raw, o) {
    o = o || {};
    var k = o.k, an = o.an || 'words', mode = (an === 'words' || an === 'type') ? an : 'none', P = parse(raw);
    var kinds = Array.isArray(o.mk) ? o.mk : P.terms ? [o.mk || 'y', o.mk || 'y', o.mk || 'y', o.mk || 'y'] : [];
    var r = rich(P, mode, kinds), css = o.css || '', par = parent;
    if (o.at) { par = X.g; css = 'left:' + o.at[0] + 'px;top:' + o.at[1] + 'px;' + (o.w ? 'width:' + o.w + 'px;' : '') + css; }
    else if (o.w) css = 'width:' + o.w + 'px;' + css;
    var el = mk((o.base || 'cl-ln') + (o.cls ? ' ' + o.cls : '') + (o.at ? ' cl-abs' : ''), par, css, r.html);
    el.setAttribute('data-sc', k); if (k === 0) el.setAttribute('data-ai', o.ai || 0);
    if (o.fs) el.style.fontSize = o.fs + 'px';
    var land = lineAnim(X, el, k, an, { free: !!(o.at || o.free), rot: o.rot, d: o.d, cps: o.cps, stag: o.stag, dist: o.dist, from: o.from, hd: o.hd });
    if (o.rot && mode !== 'none') el.style.transform = 'rotate(' + o.rot + 'deg)';
    marks(X, el, k, land, kinds);
    Array.prototype.forEach.call(el.querySelectorAll('svg.cl-ne path'), function (p, i) { X.draw(p, k, land + 150 + i * 150, 260); });
    if (o.strike) strike(X, el, k, land + 260);
    if (o.tick) tick(X, el, k, land + 200);
    el._land = land;
    return el;
  }
  function chipLine(X, parent, raw, o) {   // "prefix: a · b · c": the prefix lands by words, then the chips pop one after another (one click)
    var i = raw.lastIndexOf(': '), pre = raw.slice(0, i + 1), items = raw.slice(i + 2).split(' · '), k = o.k;
    var box = mk('cl-ln chipln' + (o.at ? ' cl-abs' : ''), o.at ? X.g : parent, o.at ? 'left:' + o.at[0] + 'px;top:' + o.at[1] + 'px;' + (o.w ? 'width:' + o.w + 'px' : '') : '');
    box.setAttribute('data-sc', k);
    var P = parse(pre), r = rich(P, 'words', []), pe = mk('cl-pre', box, '', r.html);
    if (o.fs) pe.style.fontSize = o.fs + 'px';
    var land = reveal(X, pe, k, 'words', { stag: 80 }), row = mk('cl-chips ' + (o.kind || 'chip'), box, ''), d = land + 100;
    items.forEach(function (t, j) {
      var ch = mk('cl-' + (o.kind || 'chip'), row, '', esc(t)); ch.setAttribute('data-c', 'C' + (j + 1));
      var rot = [-2.5, 2, -1.5, 2.5][j % 4]; ch.style.transform = 'rotate(' + rot + 'deg)';
      if (o.cfs) ch.style.fontSize = o.cfs + 'px';
      boxAnim(X, ch, k, 'pop', { rot: rot, d: d + j * 260 });
    });
    X.dur(k, d + items.length * 260 + 500);
    return box;
  }
  /* a cut-out sticker: x, y = centre, w x h = box the picture is fitted into (aspect kept from CLIL_IMG); appears on beat `beat` (default 0) */
  function prop(X, o) {
    var ds = IMGS[o.src] || [1, 1], s = Math.min(o.w / ds[0], (o.h || o.w) / ds[1]), w = ds[0] * s, h = ds[1] * s;
    var e = mk('vx-photo bare cl-prop', X.g, 'left:' + f1(o.x - w / 2) + 'px;top:' + f1(o.y - h / 2) + 'px;width:' + f1(w) + 'px;height:' + f1(h) + 'px;transform:rotate(' + (o.rot || 0) + 'deg)');
    e.setAttribute('data-cover', '1');
    mkImg(e, o.src, 'sh', LAZY, function () { e.classList.add('miss'); });
    boxAnim(X, e, o.beat || 0, o.an || 'pop', { rot: o.rot || 0, d: o.d || 0, dist: o.dist, from: o.from, hd: o.hd || 420, free: true });
    return e;
  }
  function props(X, sp) { (sp.props || []).forEach(function (p) { prop(X, p); }); }
  function paper(X, o, cls) {   // paper card / sheet: fixed box (h) or shrink-wrapped (no h)
    var el = mk('cl-card ' + (cls || '') + (o.cls ? ' ' + o.cls : ''), X.g, 'left:' + o.x + 'px;top:' + o.y + 'px;width:' + o.w + 'px;' + (o.h ? 'height:' + o.h + 'px;' : '') + 'transform:rotate(' + (o.rot == null ? -.6 : o.rot) + 'deg);' + (o.fs ? '--fs:' + o.fs + 'px;' : ''));
    if (!X.mainCard) { X.mainCard = el; X.pin = { x: o.x + o.w - 80, y: o.y + 12 }; }
    if (o.vc) X.late.push(function () { el.style.top = f1((1080 - el.offsetHeight) / 2) + 'px'; });   // centred vertically in the frame
    return el;
  }
  function plate(X, raw, o) {   // big black plate (header / title); o.k default 0 = auto
    var el = line(X, X.g, raw, Object.assign({ k: 0, an: 'slam', base: 'cl-hd', free: true, at: [o.x, o.y] }, o));
    return el;
  }
  function head(X, sp) {   // auto header plate of a list (beat 0)
    if (!sp.head) return;
    return plate(X, sp.auto[0], Object.assign({ x: 60, y: 50, fs: 76, ai: 0, d: 100, rot: -1 }, sp.head, { x: sp.head.x == null ? 60 : sp.head.x, y: sp.head.y == null ? 50 : sp.head.y }));
  }
  function anOf(sp, i, dflt) { var a = (sp.an || [])[i]; return a || dflt[i % dflt.length]; }

  /* ---------------------------------------------------------------- clCover: slide 1 (everything auto, in sequence) and slide 28 (two clicks) */
  TYPES.clCover = function (X, sp) {
    if (sp.close) {
      prop(X, sp.globe);
      line(X, X.g, sp.lines[0], { k: 1, an: 'slam', base: 'cl-hd', free: true, at: sp.at1 || [110, 330], fs: sp.fs1 || 128, rot: -1.5 });
      line(X, X.g, sp.lines[1], { k: 2, an: 'slam', base: 'cl-stamp', free: true, at: sp.at2 || [420, 640], fs: sp.fs2 || 120, rot: -5 });
      X.pin = { x: 960, y: 140 };
      return;
    }
    var a = sp.auto, T = sp.t || {};
    var strip = mk('cl-inst', X.g, 'left:70px;top:60px;width:' + (sp.stripW || 1480) + 'px;transform:rotate(-.8deg)');
    [0, 1].forEach(function (i) { var e = mk('cl-instln', strip, '', fmt(a[i])); e.setAttribute('data-sc', 0); e.setAttribute('data-ai', i); });
    boxAnim(X, strip, 0, 'slide', { rot: -.8, d: T.strip || 250, dist: 120, free: true });
    line(X, X.g, a[2], { k: 0, ai: 2, an: 'slam', base: 'cl-hd cl-title', free: true, at: sp.titleAt || [90, 250], fs: sp.fsT || 112, rot: -1.2, d: T.title || 1100, w: sp.titleW || 1300 });
    var el = line(X, X.g, a[3], { k: 0, ai: 3, an: 'type', base: 'cl-sub', free: true, at: sp.subAt || [90, 700], fs: sp.fsS || 60, d: T.sub || 2200, cps: 30 });
    line(X, X.g, a[4], { k: 0, ai: 4, an: 'slam', base: 'cl-stamp', free: true, at: sp.nameAt || [120, 880], fs: sp.fsN || 70, rot: -3, d: T.name || 4600 });
    prop(X, Object.assign({ beat: 0, d: 700, an: 'drop' }, sp.globe));
    X.pin = { x: 1200, y: 150 };
  };

  /* ---------------------------------------------------------------- clIdeas: card (or free layout) + one line per click */
  TYPES.clIdeas = function (X, sp) {
    var c = sp.card ? paper(X, sp.card, 'cl-ideas' + (sp.quote ? ' quote' : '')) : null;
    sp.lines.forEach(function (raw, i) {
      var o = Object.assign({ k: i + 1, an: anOf(sp, i, ['words']) }, (sp.L || [])[i]);
      if (o.an === undefined) o.an = 'words';
      if (o.chips) chipLine(X, c, raw, o); else line(X, c, raw, o);
    });
    props(X, sp);
    if (!X.pin) X.pin = { x: 960, y: 140 };
  };
  TYPES.clQuote = function (X, sp) { TYPES.clIdeas(X, Object.assign({}, sp, { quote: true })); };

  /* ---------------------------------------------------------------- clList: auto header + one strip per click */
  TYPES.clList = function (X, sp) {
    var R = sp.rows || {}, mark = R.mark || 'n';
    var sh = null;
    if (sp.sheet) { sh = paper(X, sp.sheet, 'cl-sheet'); boxAnim(X, sh, 0, 'rise', { rot: sp.sheet.rot == null ? -.6 : sp.sheet.rot, d: 50, free: true }); }
    var hd = head(X, sp);
    var col = mk('cl-col', X.g, 'left:' + R.x + 'px;top:' + R.y + 'px;width:' + R.w + 'px;--gap:' + (R.gap || 14) + 'px;--fs:' + (R.fs || 52) + 'px');
    sp.lines.forEach(function (raw, i) {
      var o = Object.assign({ k: i + 1, an: anOf(sp, i, ['slide', 'words', 'drop', 'rise', 'pop']), base: 'cl-row m-' + mark + (R.flat ? ' flat' : '') + (R.sticky ? ' sticky' : ''), free: !R.flat, from: 'l', dist: 130, hd: 100 }, (sp.L || [])[i]);
      if (mark === 'tick') o.tick = true;
      if (R.flat) o.free = false;
      if (!R.flat) o.rot = (i % 2 ? .5 : -.4);
      var el = line(X, col, raw, o); el.setAttribute('data-n', i + 1);
      if (R.flat && !el.style.transform) el.style.transform = 'none';
    });
    if (sp.fit && sh) X.late.push(function () {   // sheet shrink-wraps the rows; header + sheet block centred vertically
      var ch = col.offsetHeight, tot = 110 + ch + 90, y0 = (1080 - tot) / 2;
      hd.style.top = f1(y0) + 'px'; sh.style.top = f1(y0 + 110) + 'px'; sh.style.height = f1(ch + 90) + 'px'; col.style.top = f1(y0 + 110 + 45) + 'px';
    });
    if (sp.cross) cross(X, sp.cross.beat, 900, sp.cross.x, sp.cross.y, sp.cross.w);
    props(X, sp);
    X.pin = { x: 1500, y: 140 };
  };

  /* ---------------------------------------------------------------- clSteps: header + three paper steps going up like a staircase */
  TYPES.clSteps = function (X, sp) {
    head(X, sp);
    sp.steps.forEach(function (st, i) {
      var k = i + 1, riser = mk('cl-riser', X.g, 'left:' + st.x + 'px;top:' + (st.y + 20) + 'px;width:' + st.w + 'px;height:' + (1080 - st.y - 20) + 'px');
      boxAnim(X, riser, k, 'rise', { d: 0, free: true, dur: 420 });
      var el = line(X, X.g, sp.lines[i], { k: k, an: anOf(sp, i, ['drop', 'slide', 'pop']), base: 'cl-card cl-step', at: [st.x, st.y], w: st.w, rot: st.rot, free: true, from: 'l', hd: 160, d: 120 });
    });
    props(X, sp);
    X.pin = { x: 1500, y: 140 };
  };

  /* ---------------------------------------------------------------- clCards: big cards (label + text), a 2x2 grid, a banner, green check cards */
  TYPES.clCards = function (X, sp) {
    var C = sp.cards, n = sp.lines.length;
    if (sp.head) head(X, sp);
    sp.lines.forEach(function (raw, i) {
      var cd = C[i], k = i + 1;
      if (cd.banner) { line(X, X.g, raw, Object.assign({ k: k, an: 'slam', base: 'cl-banner', free: true, at: [cd.x, cd.y], w: cd.w, rot: cd.rot || -.6 }, (sp.L || [])[i])); return; }
      var el = line(X, X.g, raw, Object.assign({ k: k, an: anOf(sp, i, ['drop', 'slide', 'pop', 'rise']), base: 'cl-card cl-big' + (sp.green ? ' cl-chk' : ''), free: true, at: [cd.x, cd.y], w: cd.w, rot: cd.rot == null ? (i % 2 ? .7 : -.7) : cd.rot, from: i % 2 ? 'r' : 'l', hd: 150, dist: 150 }, (sp.L || [])[i]));
      if (cd.h) el.style.minHeight = cd.h + 'px';
      if (sp.green) tick(X, el, k, el._land + 150, 'big');
    });
    props(X, sp);
    X.pin = { x: 960, y: 140 };
  };

  /* ---------------------------------------------------------------- clCompare: split screen, two halves with their own prop, line 1 on top, line 2 (+chips) below */
  TYPES.clCompare = function (X, sp) {
    sp.halves.forEach(function (h, i) {
      var el = mk('cl-card cl-half', X.g, 'left:' + h.x + 'px;top:' + h.y + 'px;width:' + h.w + 'px;height:' + h.h + 'px;transform:rotate(' + (h.rot || 0) + 'deg)');
      boxAnim(X, el, 0, i ? 'slide' : 'slide', { rot: h.rot || 0, d: 150 + i * 250, dist: 200, from: i ? 'r' : 'l', free: true });
    });
    sp.lines.forEach(function (raw, i) {
      var o = Object.assign({ k: i + 1, an: anOf(sp, i, ['words']) }, (sp.L || [])[i]);
      var el = o.chips ? chipLine(X, null, raw, Object.assign({}, o, { at: sp.lineAt[i], w: sp.lineW[i] })) : line(X, null, raw, Object.assign({}, o, { at: sp.lineAt[i], w: sp.lineW[i], base: 'cl-card cl-strip' }));
      if (o.chips) el.classList.add('cl-card', 'cl-strip');
    });
    props(X, sp);
    X.pin = { x: 960, y: 140 };
  };

  /* ---------------------------------------------------------------- clRefs: header + typed reference list on a sheet (all auto, one after another) */
  TYPES.clRefs = function (X, sp) {
    var sh = paper(X, sp.sheet, 'cl-sheet cl-refs'); boxAnim(X, sh, 0, 'rise', { rot: sp.sheet.rot == null ? -.4 : sp.sheet.rot, d: 100, free: true });
    head(X, sp);
    var col = mk('cl-col refs', X.g, 'left:' + sp.col.x + 'px;top:' + sp.col.y + 'px;width:' + sp.col.w + 'px');
    for (var i = 1; i < sp.auto.length; i++) line(X, col, sp.auto[i], { k: 0, ai: i, an: 'type', base: 'cl-ref', cps: 120, d: 700 + (i - 1) * (sp.gapMs || 1000), fs: sp.fs || 30 });
    props(X, sp);
    X.pin = { x: 1500, y: 140 };
  };

  global.CLIL = { parse: parse, rich: rich, line: line, prop: prop, boxAnim: boxAnim };
})(window);
