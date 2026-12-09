/**
 * VoxDeck — Vox-style "detective desk" deck layer on top of ../marvix/lib/mx.js (stage fit, MX.ease, MX.rand, MX.ready, MX.seek contract).
 *
 * MODEL
 *  - World = one big desk. Every slide owns a 1920x1080 group placed at its own spot on the desk (world coords).
 *    A slide is a camera frame; the rig is ONE element (translate/rotate/scale about 0 0), camera moves are smooth (60 fps).
 *  - Everything inside the groups is a pure function of (lt, B): lt = ms since the slide was entered, B[k] = lt at which beat k
 *    was fired (B[0] = 0, Infinity = not yet). Element animations are quantised to 12 fps ("on twos"): p(start,dur) uses
 *    floor((lt-start)/83.3ms) — see ctx.p / quantised typing.
 *  - Capture (?capture=1): one deterministic timeline: slide i starts at S_i, beats fire at their default pauses, timers are frozen.
 *    window.MX.seek(ms) / MX.ready / MX.duration come from mx.js; our renderer hangs on reel.on().
 *  - Palette/timings from huashu-art-motion "Y2 · Vox" (y2_vox.md). MO.step/bezier idea ported (MIT) — own implementation here.
 */
(function (global) {
  'use strict';
  var qs = new URLSearchParams(location.search), CAP = qs.get('capture') === '1';
  var Q = 1000 / 12, W = 1920, H = 1080, INF = Infinity;
  var SINE = 'cubic-bezier(.37,0,.63,1)', TAIL = 'cubic-bezier(.33,0,.2,1)';
  var C = { ink: '#171716', paper: '#EEEDED', paper2: '#E0DCDA', red: '#B65255', redD: '#93403C', marker: 'rgba(218,207,8,.9)', desk: '#E4DDCF' };
  var IMG = 'assets/img/';
  var DUR = { drop: 2400, arc: 1600, push: 1300, string: 1300, lens: 1800, pullout: 1500, along: 1500, whip: 450, roll: 1200, turn: 1800, sheet: 1200, glide: 1100, cut: 0 };
  var PD = { under: .6, main: 1, props: 1.2, front: 1.8 };
  var POOL = ['newsprint-1', 'newsprint-2', 'newsprint-3', 'newsprint-4', 'graph-paper', 'map', 'ledger', 'coffee-ring', 'kraft-strip', 'pascal-paper'];
  var PROPS = ['paperclip', 'sticky-blank'], FRONTS = ['pencil', 'ruler'];
  var NS = 'http://www.w3.org/2000/svg';
  var ADV = .52;                       // model advance of one character of a number: Roboto Condensed 700 digits are .505 em wide
  var LAZY = !CAP;                     // collage images get their src when their slide is about to be shown (capture loads everything)
  var NOV = { 'paper-desk': 1, 'paper-sheet': 1 };   // no baked variants (tools/bake_variants.py writes assets/img/v/<name>-sh|bl.webp)
  var ASP = { pencil: 1416 / 169, ruler: 1400 / 215, paperclip: 436 / 1195, 'sticky-blank': 959 / 969 };   // natural w/h of collage props (layout before the lazy src arrives)
  var MAXLAY = 14;                     // collage budget: under + front pieces per slide

  /* ------------------------------------------------------------------ utils */
  function ez(n) { return MX.ease(n); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function f1(x) { return Math.round(x * 100) / 100; }
  function mk(cls, parent, css, html, tag) {
    var e = document.createElement(tag || 'div'); if (cls) e.className = cls; if (css) e.style.cssText = css;
    if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e;
  }
  function mkS(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e;
  }
  function svgBox(parent, css, vb) {
    var s = mkS('svg', { viewBox: vb || ('0 0 ' + W + ' ' + H), width: '100%', height: '100%' }, parent);
    s.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;' + (css || ''); return s;
  }
  function ss(el, k, v) { var c = el._c || (el._c = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v; } }
  function st(el, v) { if (el._t !== v) { el._t = v; el.textContent = v; } }
  /* <img> with a baked variant: kind 'sh' (shadow in alpha) | 'bl' (pre-blurred); falls back to the original file */
  function mkImg(parent, src, kind, lazy, onfail) {
    var full = IMG + (/\./.test(src) ? src : src + '.webp'), name = full.replace(/^.*\//, '').replace(/\.webp$/, ''), url = full, im = mk('', parent, '', null, 'img');
    if (kind && !NOV[name]) { url = IMG + 'v/' + name + '-' + kind + '.webp'; im.className = kind; }
    im.alt = ''; im.decoding = 'async';
    im.onerror = function () { if (url !== full) { url = full; im.className = ''; im.src = full; } else if (onfail) onfail(); };
    if (lazy) im.setAttribute('data-s', url); else im.src = url;
    return im;
  }
  function wake(x) {
    [x.g, x.gu, x.gp, x.gf].forEach(function (g) { var l = g.querySelectorAll('img[data-s]'); for (var i = 0; i < l.length; i++) { var im = l[i]; im.src = im.getAttribute('data-s'); im.removeAttribute('data-s'); if (im.decode) im.decode().catch(function () { }); } });   // decode off-screen: no first-paint hitch
  }
  var hn = function (t) { return /[0-9]/.test(t) ? ' hnum' : ''; };   // handwriting font is never used for numbers
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function nl(t) { return esc(t).replace(/&lt;br\s*\/?>|\n/g, '<br>'); }
  var rnd = function (seed) { return MX.rand(seed); };

  /* torn newsprint edge: polygon in px */
  function torn(w, h, seed) {
    var r = rnd(seed), pts = [], x, y, st = 22;
    for (x = 0; x < w; x += st) pts.push([x, r() * 7]);
    for (y = 0; y < h; y += st) pts.push([w - r() * 7, y]);
    for (x = w; x > 0; x -= st) pts.push([x, h - r() * 7]);
    for (y = h; y > 0; y -= st) pts.push([r() * 7, y]);
    return 'polygon(' + pts.map(function (p) { return f1(p[0]) + 'px ' + f1(p[1]) + 'px'; }).join(',') + ')';
  }
  /* hand-drawn red ellipse, one stroke, ends not closed and slightly crossed; returns svg path d */
  function ellipsePath(cx, cy, rx, ry, seed, pw) {   // pw = superellipse exponent (2 = ellipse); wide numbers get a boxier oval so the corners of their box stay inside
    var ex = 2 / (pw || 2);
    var r = rnd(seed), a0 = -2.5 + (r() - .5) * .3, sweep = Math.PI * 2 + .5, n = 72, d = '', i;
    var wob = [r() * 6, r() * 6, r() * 6];
    for (i = 0; i <= n; i++) {
      var t = i / n, a = a0 + t * sweep, k = 0.965 + .085 * t + .012 * Math.sin(a * 3 + wob[0]);
      var cs = Math.cos(a), sn = Math.sin(a);
      d += (i ? 'L' : 'M') + f1(cx + (cs < 0 ? -1 : 1) * Math.pow(Math.abs(cs), ex) * rx * k) + ',' + f1(cy + (sn < 0 ? -1 : 1) * Math.pow(Math.abs(sn), ex) * ry * k);
    }
    return d;
  }
  function sagPath(x1, y1, x2, y2, sag) {
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (sag == null ? Math.min(90, Math.hypot(x2 - x1, y2 - y1) * .12 + 24) : sag);
    return 'M' + f1(x1) + ',' + f1(y1) + ' Q' + f1(mx) + ',' + f1(my) + ' ' + f1(x2) + ',' + f1(y2);
  }

  /* ------------------------------------------------------------------ slide builder context (X) */
  function SlideX(deck, sp, idx) {
    this.deck = deck; this.sp = sp; this.i = idx; this.anims = []; this.late = []; this.beatDur = []; this.nb = sp.beats || 0;
    this.pin = null; this.lays = [];
  }
  var XP = SlideX.prototype;
  XP.on = function (fn) { this.anims.push(fn); return this; };
  XP.dur = function (k, ms) { if (!(this.beatDur[k] >= ms)) this.beatDur[k] = ms; if (k > this.nb) this.nb = k; };
  XP.box = function (cls, css, html, parent) { return mk(cls, parent || this.g, css, html); };
  XP.card = function (x, y, w, h, rot, cls, extra) {
    return mk('vx-card ' + (cls || ''), this.g, 'left:' + f1(x) + 'px;top:' + f1(y) + 'px;width:' + f1(w) + 'px;height:' + f1(h) + 'px;transform:rotate(' + (rot || 0) + 'deg);' + (extra || ''));
  };
  /* visible from beat k + d */
  XP.show = function (el, k, d) {
    el.style.visibility = 'hidden'; d = d || 0;
    return this.on(function (c) { ss(el, 'visibility', c.lt >= c.B[k] + d ? 'visible' : 'hidden'); });
  };
  XP.fade = function (el, k, d, dur, to) {
    el.style.opacity = 0; d = d || 0; to = to == null ? 1 : to;
    return this.on(function (c) { ss(el, 'opacity', f1(c.p(c.B[k] + d, dur || 250) * to)); });
  };
  XP.draw = function (path, k, d, dur, ease) {
    path.setAttribute('pathLength', 1); path.style.strokeDasharray = '1 1.01'; path.style.strokeDashoffset = 1; d = d || 0;
    return this.on(function (c) { var p = c.p(c.B[k] + d, dur, ease || 'cubic-bezier(.4,0,.3,1)'); ss(path, 'strokeDashoffset', p <= 0 ? '1' : String(f1(1 - p))); ss(path, 'visibility', c.lt >= c.B[k] + d ? 'visible' : 'hidden'); });
  };
  XP.write = function (el, k, d, dur) {   // handwriting: left-to-right clip reveal
    el.style.visibility = 'hidden'; d = d || 0;
    return this.on(function (c) {
      var s = c.B[k] + d, p = c.p(s, dur || 420);
      ss(el, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(el, 'clipPath', 'inset(-30% ' + f1((1 - p) * 100) + '% -30% -5%)');
    });
  };
  /* black label plate, printed 13 chars/s on 12 fps */
  var mctx = null;
  function fitPlate(e, text, par) {   // a plate never sticks out of its card (or the frame): shrink the font to the measured width
    mctx = mctx || document.createElement('canvas').getContext('2d');
    var fz = parseFloat(e.style.fontSize), left = parseFloat(e.style.left), maxR = par.classList && par.classList.contains('vx-card') ? par.offsetWidth - 16 : (+e.getAttribute('data-maxr') || W - 30);
    if (!(fz > 0) || isNaN(left) || !par.offsetWidth && par.classList) return;
    mctx.font = '700 ' + fz + 'px "Roboto Condensed"';
    var w = Math.max.apply(null, text.split('\n').map(function (l) { return mctx.measureText(l).width + l.length * fz * .02; })) + 52;
    if (left + w > maxR) e.style.fontSize = f1(Math.max(14, fz * (maxR - left - 52) / (w - 52))) + 'px';
  }
  XP.plate = function (text, css, k, d, cps, parent, cls) {
    var e = mk('vx-plate ' + (cls || ''), parent || this.g, css), n0 = text.length; cps = cps || 13; d = d || 0;
    this.late.push(function () { fitPlate(e, text, parent || e.parentNode); });
    e.style.visibility = 'hidden'; e.setAttribute('data-full', text);
    this.on(function (c) {
      var t = c.lt - (c.B[k] + d), n = 0;
      if (t >= 0) n = Math.min(n0, Math.floor(Math.floor(t / Q + 1e-9) * Q * cps / 1000) + 1);
      ss(e, 'visibility', n > 0 ? 'visible' : 'hidden'); st(e, text.slice(0, n));
    });
    this.dur(k, d + (text.length / cps) * 1000 + 350);
    return e;
  };
  XP.typed = function (el, text, k, d, cps) {   // plain typed text (no plate)
    var n0 = text.length; cps = cps || 24; d = d || 0; el.setAttribute('data-full', text);
    this.on(function (c) {
      var t = c.lt - (c.B[k] + d), n = 0;
      if (t >= 0) n = Math.min(n0, Math.floor(Math.floor(t / Q + 1e-9) * Q * cps / 1000) + 1);
      st(el, text.slice(0, n));
    });
    this.dur(k, d + (text.length / cps) * 1000 + 300);
    return el;
  };
  XP.stamp = function (text, css, rot, k, d, parent) {
    var e = mk('vx-stamp', parent || this.g, css, esc(text)); e.style.visibility = 'hidden'; e.setAttribute('data-cover', '1'); d = d || 0;
    this.on(function (c) {
      var t = c.lt - (c.B[k] + d), n = t >= 0 ? Math.floor(t / Q + 1e-9) : -1, sc = n < 0 ? 1 : n === 0 ? 1.12 : n === 1 ? 1.05 : 1;
      ss(e, 'visibility', n >= 0 ? 'visible' : 'hidden'); ss(e, 'transform', 'rotate(' + rot + 'deg) scale(' + sc + ')');
    });
    this.dur(k, d + 700);
    return e;
  };
  /* marker (yellow, multiply), reveal L->R */
  XP.marker = function (parent, css, k, d, dur) {
    var e = mk('vx-marker', parent, css); e.style.visibility = 'hidden'; d = d || 0;
    this.on(function (c) { var s = c.B[k] + d, p = c.p(s, dur || 900, 'outQuad'); ss(e, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(e, 'clipPath', 'inset(0 ' + f1((1 - p) * 100) + '% 0 0)'); });
    this.dur(k, d + (dur || 900) + 300);
    return e;
  };
  /* red ellipse around a measured text box: rx = w/2 + 30, ry = h/2 + 18 (never crosses a glyph) */
  function ellFit(sp, sv, path, seed) {
    var w = sp.offsetWidth, h = sp.offsetHeight, hw = w / 2, ih = h * .4, rx = hw + 30, ry = h / 2 + 18, pe = 2, T = function (p) { return .72 * Math.pow(.953, p); };
    var val = function (p, x, y) { return Math.pow(hw / x, p) + Math.pow(ih / y, p); };   // glyph-box corner inside the (super)ellipse, clear of the stroke
    var f = Math.min(1.3, Math.max(1, Math.sqrt(val(2, rx, ry) / T(2)))); rx *= f; ry *= Math.min(f, 1.06);
    while (val(pe, rx, ry) > T(pe) && pe < 4) pe += .5;
    if (val(pe, rx, ry) > T(pe)) rx = hw / Math.pow(Math.max(.05, T(pe) - Math.pow(ih / ry, pe)), 1 / pe);   // very wide text: boxier oval, then widen
    var pw = 2 * rx + 16, ph = 2 * ry + 16;
    sv.setAttribute('viewBox', '0 0 ' + f1(pw) + ' ' + f1(ph)); sv.style.width = f1(pw) + 'px'; sv.style.height = f1(ph) + 'px';
    sv.style.left = f1((w - pw) / 2) + 'px'; sv.style.top = f1((h - ph) / 2) + 'px';
    path.setAttribute('d', ellipsePath(pw / 2, ph / 2, rx, ry, seed || 7, pe));
  }
  /* answer in the red-ink number font with a red ellipse; el box centred at (cx, top) */
  XP.answer = function (parent, text, cx, top, fs, k, d, seed, opt) {
    opt = opt || {};
    var box = mk('vx-ans', parent, 'left:' + f1(cx) + 'px;top:' + f1(top) + 'px;font-size:' + f1(fs) + 'px'), sp = mk('vx-hand num', box, '', esc(text), 'span');
    var sv = svgBox(box, '', '0 0 10 10'), path = mkS('path', { d: '', 'class': 'vx-ell' }, sv); d = d || 0;
    var chip = opt.chip ? mk('vx-chipbg', box, 'visibility:hidden') : null;   // paper chip under an answer that sits on the collage
    if (chip) { box.insertBefore(chip, box.firstChild); this.show(chip, k, d); }
    this.late.push(function () {
      ellFit(sp, sv, path, seed);
      if (chip) { var cw0 = parseFloat(sv.style.width) - 8, ch0 = parseFloat(sv.style.height) - 8, w0 = sp.offsetWidth, h0 = sp.offsetHeight; chip.style.cssText += ';left:' + f1((w0 - cw0) / 2) + 'px;top:' + f1((h0 - ch0) / 2) + 'px;width:' + f1(cw0) + 'px;height:' + f1(ch0) + 'px'; }
      if (parent.classList && parent.classList.contains('vx-card') && parent.offsetWidth) {   // an answer under the last column must not stick out of the card
        var rx = parseFloat(sv.style.width) / 2 - 8, lo = rx + 22, hi = parent.offsetWidth - rx - 26; box.style.left = f1(clamp(cx, lo, Math.max(lo, hi))) + 'px';
      }
    });
    this.write(sp, k, d, 420); this.draw(path, k, d + 380, opt.ellDur || 800);
    this.dur(k, d + 380 + (opt.ellDur || 800) + 200);
    return box;
  };
  /* photo print: white frame + 2 pieces of tape. src in assets/img */
  XP.photo = function (src, x, y, w, h, rot, o) {
    o = o || {};
    var e = mk('vx-photo' + (o.bare ? ' bare' : ''), this.g, 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;transform:rotate(' + (rot || 0) + 'deg)');
    mkImg(e, src, o.bare ? 'sh' : '', false, function () { e.classList.add('miss'); });
    if (!o.bare) e.setAttribute('data-cover', '1');
    if (!o.still) { var r0 = rot || 0; this.on(function (c) { var p = c.p(0, 550, 'outQuart'); ss(e, 'transform', 'rotate(' + f1(r0 + 12 * (1 - p)) + 'deg)'); }); }
    if (!o.bare) { mk('vx-tape', e, 'left:-34px;top:-14px;transform:rotate(-38deg)'); mk('vx-tape', e, 'right:-40px;bottom:-10px;transform:rotate(-34deg)'); }
    return e;
  };
  /* layer item: layer = under|main|props|front; sx, sy = centre in screen px of this slide's REST frame; resolved after cameras are known */
  XP.lay = function (layer, src, sx, sy, w, rot, o) { var L = { layer: layer, src: src, sx: sx, sy: sy, w: w, rot: rot || 0, o: o || {} }; this.lays.push(L); return L; };
  XP.pinAt = function (parent, x, y) { return mk('vx-pin', parent || this.g, 'left:' + f1(x - 17) + 'px;top:' + f1(y - 17) + 'px'); };
  XP.newsprint = function (x, y, w, h, rot, html, seed, cls) {
    var e = mk('vx-clip ' + (cls || ''), this.g, 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;transform:rotate(' + (rot || 0) + 'deg)');
    var cp = torn(w, h, seed || 3);
    mk('vx-clip-sh a', e, 'clip-path:' + cp); mk('vx-clip-sh b', e, 'clip-path:' + cp);   // offset torn copies instead of a drop-shadow filter
    mk('vx-clip-in', e, '', null).style.clipPath = cp;
    mk('vx-clip-tx', e, '', html);
    return e;
  };

  /* ------------------------------------------------------------------ row layouts */
  function splitSeq(s) { return typeof s === 'string' ? s.split(/,\s+/) : s; }

  /* generic card: rows of numbers (+ arcs / tags / markers / answers / rule plates); also tables & double rows */
  function buildRows(X, sp) {
    var rows = sp.rows.map(function (r) { return Object.assign({ pre: '', arcBeat: 1, ansBeat: 2 }, r, { seq: splitSeq(r.seq) }); });
    var table = !!sp.table, L = sp.padL || 156, R = sp.padR || 100, cw = sp.w || 1500, maxC = 0, SEP = sp.sep || ',';
    var GAP = 1.5;
    function calc(g) {
      maxC = 0;
      rows.forEach(function (r) {
        var n = r.pre ? r.pre.length + 1.6 : 0; r.seq.forEach(function (s, i) { n += s.length + (i < r.seq.length - 1 ? g : 0); });
        r.chars = n; maxC = Math.max(maxC, n);
      });
    }
    calc(GAP);
    var cols = table ? rows[0].seq.length : 0, fsM = sp.fsMax || 118;
    if (!sp.w && !table) cw = clamp(Math.round(maxC * ADV * fsM + L + R + 40), 900, 1500);
    var avail = cw - L - R, minFs = (!sp.fsMax || sp.fsMax >= 56) && !table ? 56 : 36;
    if (!table && minFs === 56 && Math.floor(avail / (maxC * ADV)) < 56) {   // never below 56 px: tighten spacing, then widen the card
      GAP = 1.25; calc(GAP);
      if (Math.floor(avail / (maxC * ADV)) < 56) { GAP = 1; calc(GAP); }
      if (Math.floor(avail / (maxC * ADV)) < 56) { cw = Math.min(1840, Math.ceil(maxC * ADV * 56 + L + R + 10)); avail = cw - L - R; }
    }
    var fs = table ? clamp(sp.fs || 84, 36, 110) : clamp(Math.floor(avail / (maxC * ADV)), minFs, fsM);
    var colW = table ? (sp.colW || fs * 2.3) : 0;
    var cy = sp.padT || 88, any = false, tx0 = table ? (sp.tl != null ? L + sp.tl : L + (avail - cols * colW) / 2) : 0;
    rows.forEach(function (r) {
      r.hasArcs = !!(r.arcs || r.tags); r.arcZ = r.hasArcs ? Math.round(fs * (rows.length > 1 || table ? 1.32 : 1.05)) : Math.round(sp.rowGap == null ? fs * .35 : sp.rowGap);
      r.hasAns = !!(r.ans || (r.rule && rows.length > 1));
      r.ansZ = r.hasAns ? Math.round(fs * 1.72) : (r.f ? Math.round(fs * .72) : 0);
      r.y = cy + r.arcZ; cy += r.arcZ + fs + r.ansZ + (table ? Math.round(fs * .25) : 6);
    });
    var cardAns = sp.ans, cardRule = sp.rule;
    if (cardAns) cy += Math.round(fs * 1.72);
    if (cardRule && !cardAns && rows.length > 1 && !rows[rows.length - 1].hasAns) cy += Math.round(fs * .75);
    var hasEll = sp.ellipse || rows.some(function (r) { return r.ellipse; });
    var annoL = !table && sp.annos && !hasEll ? sp.annos : [], afs = 0, aLH = 0, annoY = cy;
    if (annoL.length) {
      var amx = 0; annoL.forEach(function (a) { amx = Math.max(amx, a.t.length); });
      afs = Math.min(Math.round(fs * .8), Math.floor((cw - L - 40) / (amx * .44))); aLH = Math.round(afs * 1.12); cy += annoL.length * aLH + 6 + (cardRule && rows.length > 1 ? 14 : 0);
    }
    var askH = 0;
    if (sp.ask) askH = Math.ceil(sp.ask.length * 20.5 / (cw - 80)) * 52 + 40;
    var ch = cy + (rows.length === 1 && (rows[0].rule || cardRule) ? 62 : 34) + (sp.padB || 0);
    var cx0 = sp.x != null ? sp.x : (W - cw) / 2 + (sp.dx || 0), cy0 = sp.y != null ? sp.y : (H - ch) / 2 + (sp.dy || 0);
    if ((sp.ask || sp.opts) && sp.y == null) cy0 = Math.max(sp.ask ? 36 + askH + 44 : 70, Math.min(cy0, H - (sp.opts ? (cardRule ? 200 : 130) : 30) - ch));
    var card = X.card(cx0, cy0, cw, ch, sp.rot == null ? -1 : sp.rot, sp.cls || '', L < 152 ? '--ml:' + Math.max(8, L - 40) + 'px' : '');   // red margin line stays >= 36 px left of the content
    X.mainCard = card; X.pin = { x: cx0 + cw / 2, y: cy0 };
    if (sp.id) mk('vx-id', card, '', esc(sp.id));
    if (sp.tab) mk('vx-tab', card, '', esc(sp.tab));
    function addEll(e, idx) {
      var tops = idx.map(function (k) { return rows[k].y; }), x1 = 1e9, x2 = -1e9;
      idx.forEach(function (k) { [].concat(e.i).forEach(function (ci) { var c = rows[k].cell[ci]; if (c) { x1 = Math.min(x1, c.cx - c.w / 2); x2 = Math.max(x2, c.cx + c.w / 2 + c.comma); } }); });
      var top = Math.min.apply(null, tops), bot = Math.max.apply(null, tops) + fs;
      var sv = svgBox(card, '', '0 0 ' + cw + ' ' + ch), pth = mkS('path', { d: ellipsePath((x1 + x2) / 2, (top + bot) / 2, (x2 - x1) / 2 + fs * .3, (bot - top) / 2 + fs * .42, 60 + idx[0]), 'class': 'vx-ell' }, sv);
      X.draw(pth, e.beat || 3, 0, 900); X.dur(e.beat || 3, 1300);
    }
    // cells
    var allQ = [];
    rows.forEach(function (r, ri) {
      var xs = L + (avail - maxC * ADV * fs) / 2, x0 = table ? 0 : xs + (r.pre ? (r.pre.length + 1.6) * ADV * fs : 0), cur = x0;
      r.els = [];
      var mkc = function (a, b, c, d) { var e = mk(a, b, c, d); r.els.push(e); return e; };
      if (r.f) mkc('vx-hand note f' + hn(r.f), card, 'left:' + f1(xs) + 'px;top:' + f1(r.y + fs * 1.02) + 'px;font-size:' + f1(fs * (hn(r.f) ? .42 : .5)) + 'px', esc(r.f));
      if (r.pre && !table) mkc('vx-num pre', card, 'left:' + f1(xs) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px', esc(r.pre));
      r.cell = []; r.arcMid = [];
      r.seq.forEach(function (s, i) {
        var w = s.length * ADV * fs, ccx;
        if (table) { ccx = tx0 + (i + .5) * colW; }
        else { ccx = cur + w / 2; cur += (s.length + GAP) * ADV * fs; }
        r.cell.push({ cx: ccx, w: w, comma: (table || i === r.seq.length - 1 || s === '?') ? 0 : fs * .27 });
        var q = s === '?', last = i === r.seq.length - 1;
        mkc('vx-num' + (q ? ' q' : ''), card, 'left:' + f1(ccx - w / 2) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px' + (q ? ';width:' + f1(w) + 'px;text-align:center' : ''), esc(s) + (table || last || q ? '' : SEP));
        if (q && !table && !last) mkc('vx-num', card, 'left:' + f1(ccx + w / 2 + fs * .3) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px',SEP);
        if (q) {
          r.qi = i; var qb = mkc('vx-qbox', card, 'left:' + f1(ccx - w / 2 - fs * .22) + 'px;top:' + f1(r.y + fs * .02) + 'px;width:' + f1(w + fs * .44) + 'px;height:' + f1(fs * .98) + 'px;transform:rotate(' + ((r.qi % 2 ? 1 : -1) * 1.4) + 'deg)');
        }
      });
      if (r.qi == null) r.qi = r.seq.length - 1;
      // arcs
      if (r.arcs) {
        var svg = svgBox(card, '', '0 0 ' + cw + ' ' + ch), yTop = r.y + fs * .13, lift = fs * .52;
        var lfs = fs * .54;   // one label size per row: the longest label must fit between neighbouring arcs
        r.arcs.forEach(function (a, i) { if (i < r.cell.length - 1) lfs = Math.min(lfs, .9 * (r.cell[i + 1].cx - r.cell[i].cx) / (Math.max(2, (typeof a === 'string' ? a : a.t).length) * .52)); });
        lfs = f1(lfs);
        r.arcs.forEach(function (a, i) {
          if (i >= r.cell.length - 1) return;
          var lab = typeof a === 'string' ? a : a.t, bk = typeof a === 'string' ? r.arcBeat : (a.beat || r.arcBeat);
          var x1 = r.cell[i].cx + r.cell[i].w * .25, x2 = r.cell[i + 1].cx - r.cell[i + 1].w * .3, mx = (x1 + x2) / 2; r.arcMid[i] = mx; var lf = lift * (.92 + rnd(ri * 50 + i + 3)() * .2);
          var ex = x2, ey = yTop, tx = x2 - mx, ty = ey - (yTop - 2 * lf), ang = Math.atan2(ty, tx), hl = fs * .2;
          var d = 'M' + f1(x1) + ',' + f1(yTop) + ' Q' + f1(mx) + ',' + f1(yTop - 2 * lf) + ' ' + f1(ex) + ',' + f1(ey) +
            ' M' + f1(ex - Math.cos(ang - .5) * hl) + ',' + f1(ey - Math.sin(ang - .5) * hl) + ' L' + f1(ex) + ',' + f1(ey) + ' L' + f1(ex - Math.cos(ang + .5) * hl) + ',' + f1(ey - Math.sin(ang + .5) * hl);
          var path = mkS('path', { d: d, 'class': 'vx-arc' }, svg), st0 = (i - (r.arcs.indexOf(a) < 0 ? 0 : 0)) * 120, first = 0;
          // stagger: index among arcs sharing the same beat
          var order = 0; r.arcs.forEach(function (b, j) { if (j < i && (typeof b === 'string' ? r.arcBeat : (b.beat || r.arcBeat)) === bk) order++; });
          X.draw(path, bk, order * 120, 250, 'outQuad');
          var tl = mk('vx-lab', card, 'left:' + f1(mx) + 'px;top:' + f1(yTop - lf - fs * .72) + 'px;font-size:' + lfs + 'px', esc(lab));   // long labels shrink so neighbours never touch
          X.show(tl, bk, order * 120 + 120);
          X.dur(bk, order * 120 + 700);
        });
      }
      if (r.arcs && r.arcs2) {   // second differences between neighbouring arc midpoints
        r.arcs2.forEach(function (lab, i) {
          if (i >= r.arcMid.length - 1) return;
          var bk = r.arcs2Beat || r.arcBeat, xm = (r.arcMid[i] + r.arcMid[i + 1]) / 2;
          var tl = mk('vx-lab s2', card, 'left:' + f1(xm) + 'px;top:' + f1(r.y - fs * .5) + 'px;font-size:' + f1(fs * .44) + 'px', esc(lab));
          X.show(tl, bk, i * 120 + 450); X.dur(bk, i * 120 + 1000);
        });
      }
      if (r.ellipse) addEll(r.ellipse, [ri]);
      if (r.tags) {
        var yy = r.y - fs * .62;
        r.tags.forEach(function (t, i) {
          if (!t) return;
          var order = 0; r.tags.forEach(function (b, j) { if (j < i && b) order++; });
          var tl = mk('vx-lab tag', card, 'left:' + f1(r.cell[i].cx) + 'px;top:' + f1(yy) + 'px;font-size:' + f1(fs * .5) + 'px', esc(t));
          var ul = mk('vx-ul', card, 'left:' + f1(r.cell[i].cx - r.cell[i].w * .55) + 'px;top:' + f1(r.y + fs * .98) + 'px;width:' + f1(r.cell[i].w * 1.1) + 'px');
          X.show(tl, r.arcBeat, order * 150); X.show(ul, r.arcBeat, order * 150 + 80);
          X.dur(r.arcBeat, order * 150 + 800);
        });
      }
      if (r.mark) {   // marker over cells (list of indices)
        r.mark.forEach(function (i, n) {
          var c = r.cell[i];
          X.marker(card, 'left:' + f1(c.cx - c.w / 2 - 12) + 'px;top:' + f1(r.y + fs * .12) + 'px;width:' + f1(c.w + 24) + 'px;height:' + f1(fs * .8) + 'px', r.markBeat || 1, n * 450, 700);
        });
      }
      // row answer
      if (r.ans) {
        var ax = r.ansX != null ? r.ansX : r.cell[r.qi].cx;
        X.answer(card, r.ans, ax, r.y + Math.max(fs * 1.26, fs * .84 + 32), fs * 1.0, r.ansBeat, r.ansDelay || 0, 11 + ri);
      }
      if (r.rule) {
        var rb = r.ruleBeat || r.ansBeat, rd = r.ruleDelay != null ? r.ruleDelay : 1050;
        if (rows.length > 1) X.plate(r.rule, 'left:' + L + 'px;top:' + f1(r.y + fs * 1.22) + 'px;font-size:' + f1(Math.min(46, fs * .55)) + 'px;transform:rotate(-1deg)', rb, rd, null, card);
        else X.plate(r.rule, 'left:' + L + 'px;top:' + f1(ch - 40) + 'px;font-size:44px;transform:rotate(-1.4deg)', rb, rd, null, card);
      }
    });
    if (cardAns) {
      var lr = rows[cardAns.row == null ? rows.length - 1 : cardAns.row], ax = cardAns.x === 'center' ? cw / 2 : cardAns.x === 'q' || cardAns.x == null ? lr.cell[lr.qi].cx : cardAns.x;
      X.answer(card, cardAns.t, ax, lr.y + Math.max(fs * 1.26, fs * .84 + 32), fs * 1.0, cardAns.beat || 2, cardAns.delay || 0, 17);
    }
    if (sp.ellipse) addEll(sp.ellipse, sp.ellipse.rows || rows.map(function (r, k) { return k; }));
    if (cardRule) X.plate(cardRule.t || cardRule, 'left:' + L + 'px;top:' + f1(ch - 40) + 'px;font-size:44px;transform:rotate(-1.4deg)', cardRule.beat || sp.ruleBeat || (cardAns && cardAns.beat) || 2, cardRule.delay != null ? cardRule.delay : 1050, null, card);
    rows.forEach(function (r) { if (r.beat) { r.els.forEach(function (e) { X.show(e, r.beat, 0); }); X.dur(r.beat, 800); } });
    if (sp.ask) { var ak = mk('vx-ask', X.g, 'left:' + f1(cx0) + 'px;top:36px;width:' + f1(cw) + 'px;transform:rotate(-.4deg)', esc(sp.ask)); }
    if (!table && hasEll && sp.annos) sp.annos.forEach(function (a) {   // note next to the circled pair
      var er = sp.ellipse ? (sp.ellipse.rows || rows.map(function (r, k) { return k; })) : rows.map(function (r, k) { return r.ellipse ? k : -1; }).filter(function (k) { return k >= 0; }), xr = 0, yc = 0;
      er.forEach(function (k) { var c = rows[k].cell[rows[k].cell.length - 1]; xr = Math.max(xr, c.cx + c.w / 2); yc += rows[k].y + fs * .1; });
      var el = mk('vx-hand note' + hn(a.t), card, 'left:' + f1(xr + fs * .5) + 'px;top:' + f1(yc / er.length) + 'px;font-size:' + f1(fs * (hn(a.t) ? .64 : .8)) + 'px', esc(a.t));
      X.write(el, a.beat, 0, 900); X.dur(a.beat, 1300);
    });
    annoL.forEach(function (a, i) {
      var el = mk('vx-hand note' + hn(a.t), card, 'left:' + L + 'px;top:' + f1(annoY + i * aLH) + 'px;font-size:' + f1(afs * (hn(a.t) ? .8 : 1)) + 'px', esc(a.t));
      X.write(el, a.beat, 0, 900); X.dur(a.beat, 1300);
    });
    // annotations to the right of a table
    (table ? sp.annos || [] : []).forEach(function (a, i) {
      var r = rows[a.row], tx = tx0 + cols * colW + 50;
      var el = mk('vx-hand note' + hn(a.t), card, 'left:' + f1(tx) + 'px;top:' + f1(r.y + fs * .02) + 'px;font-size:' + f1(fs * (hn(a.t) ? .64 : .8)) + 'px', esc(a.t));
      X.write(el, a.beat, 0, 900); X.dur(a.beat, 1300);
    });
    // photo / picture on the side
    if (sp.photo) {
      var ph = sp.photo, pr = ph.rot == null ? 4 : ph.rot;
      X.photo(ph.src, ph.x != null ? ph.x : cx0 + cw - 90, ph.y != null ? ph.y : cy0 + 40, ph.w, ph.h, pr, ph.o);
    }
    if (sp.sticky) {   // class question appears on a click (hard cut)
      var s = sp.sticky, el = mk('vx-sticky', X.g, 'left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;transform:rotate(' + (s.rot || 2) + 'deg)', '<b>' + esc(s.t) + '</b>'); el.setAttribute('data-cover', '1');
      X.show(el, s.beat, 0); X.dur(s.beat, 1400);
    }
    if (sp.opts) {
      var ofs = 46, ow = sp.opts.map(function (t) { return t.length * .6 * ofs + 46; }), tot = ow.reduce(function (a, b) { return a + b; }, 0) + 26 * (ow.length - 1);
      if (tot > 1840) { ofs = Math.floor(ofs * 1840 / tot); ow = sp.opts.map(function (t) { return t.length * .6 * ofs + 46; }); tot = ow.reduce(function (a, b) { return a + b; }, 0) + 26 * (ow.length - 1); }
      var ox = clamp(cx0 + (cw - tot) / 2, 30, W - 30 - tot), oy = Math.min(cy0 + ch + 56 + (cardRule ? 46 : 0), H - ofs - 72);
      if (sp.sticky) { var s0 = sp.sticky; if (s0.x < W / 2) ox = Math.max(ox, s0.x + s0.w + 40); else ox = Math.min(ox, s0.x - 40 - tot); }
      sp.opts.forEach(function (t, i) { mk('vx-opt', X.g, 'left:' + f1(ox) + 'px;top:' + f1(oy) + 'px;font-size:' + ofs + 'px;transform:rotate(' + ((i % 2 ? 1 : -1) * .6) + 'deg)', esc(t)); ox += ow[i] + 26; });
    }
    if (sp.stampText) X.stamp(sp.stampText.t, sp.stampText.css, sp.stampText.rot || -8, sp.stampText.beat, 0);
    return card;
  }

  /* ------------------------------------------------------------------ slide types */
  var TYPES = {};
  TYPES.rows = buildRows;

  TYPES.cover = function (X, sp) {
    X.photo('folder.webp', 110, 330, 780, 600, -3, { bare: true });
    mk('vx-folder-label', X.g, 'left:250px;top:610px;transform:rotate(-3deg)', 'ДЕЛО № ' + esc(sp.caseNo || '6'));
    X.newsprint(780, 100, 1000, 270, 1.4, '<div class="h1">' + nl(sp.coverTitle || 'ЧИСЛОВАЯ\nПОСЛЕДОВАТЕЛЬНОСТЬ') + '</div>', 5, 'big');
    X.photo('magnifier.webp', 1450, 500, 380, 380, 6, {});
    buildRows(X, { rows: [{ seq: sp.coverSeq || '1, 1, 2, 3, 5, 8, ?' }], w: 690, x: 740, y: 540, rot: -2, fsMax: 54, padL: 80, padR: 40, padT: 44 });
    X.plate(sp.coverTag || '6 класс · Математическая грамотность', 'left:600px;top:900px;font-size:44px;transform:rotate(-1.2deg)', 0, 1700);
    X.dur(0, 3200);
  };

  TYPES.board = function (X, sp) {
    var cs = sp.cards || ['2, 4, 6, 8, ?', '3, 6, 12, 24, ?', '1, 4, 9, 16, ?', '1, 1, 2, 3, 5, 8, ?'];
    var cards = [
      { seq: cs[0], x: 70, y: 110, r: -2 }, { seq: cs[1], x: 1090, y: 140, r: 1.6 },
      { seq: cs[2], x: 110, y: 540, r: 1.8 }, { seq: cs[3], x: 1050, y: 560, r: -1.4 }];
    var pins = [];
    cards.forEach(function (c, i) {
      var cd = buildRows(X, { rows: [{ seq: c.seq }], w: 760, x: c.x, y: c.y, rot: c.r, fsMax: 70, padL: 80, padR: 60, padT: 52, rowGap: 20, id: 'Улика ' + (i + 1) });
      var ch = parseFloat(cd.style.height), cwid = 760, k = [[1, 1], [-1, 1], [1, -1], [-1, -1]][i]; pins.push({ x: c.x + (k[0] > 0 ? cwid - 36 : 36), y: c.y + (k[1] > 0 ? ch - 22 : 22) });
    });
    X.mainCard = null; X.pin = { x: 960, y: 560 };
    var sv = svgBox(X.g, '', '0 0 1920 1080'), order = [0, 1, 3, 2, 0];
    X.g.insertBefore(sv, X.g.firstChild);   // string runs under the cards, never across their content
    for (var i = 0; i < 4; i++) {
      var a = pins[order[i]], b = pins[order[i + 1]], p = mkS('path', { d: sagPath(a.x, a.y, b.x, b.y), 'class': 'vx-thread' }, sv);
      X.draw(p, 1, i * 650, 500, 'inOut'); X.dur(1, i * 650 + 700);
    }
    pins.forEach(function (p) { X.pinAt(X.g, p.x, p.y); });
    X.plate(sp.plate || 'В каждом ряду спрятано правило', 'left:' + (sp.plate ? 440 : 470) + 'px;top:925px;font-size:' + (sp.plate ? 56 : 60) + 'px;transform:rotate(-1deg)', 2, 0);
  };

  TYPES.sunflower = function (X, sp) {
    var PW = 1000, px = 70, py = 40;
    X.photo('sunflower.webp', px, py, PW, PW * 1508 / 1497, 0, { bare: true, still: true }).classList.add('sf');
    // spirals (image coords -> group coords)
    var S = global.VOX_SPIRALS, k = PW / 1497, sv = svgBox(X.g, '', '0 0 1920 1080'), sv34 = svgBox(X.g, '', '0 0 1920 1080');
    if (S) {
      var toD = function (pl) { return pl.map(function (p, i) { return (i ? 'L' : 'M') + f1(px + p[0] * k) + ',' + f1(py + p[1] * k); }).join(''); };
      S.spirals34.forEach(function (pl, i) { var p = mkS('path', { d: toD(pl), 'class': 'vx-spiral a' }, sv34); X.draw(p, 2, 1100 + i * 45, 500, 'inOut'); });
      S.spirals55.forEach(function (pl, i) { var p = mkS('path', { d: toD(pl), 'class': 'vx-spiral b' }, sv); X.draw(p, 3, 500 + i * 35, 450, 'inOut'); });
    }
    X.on(function (c) { ss(sv34, 'opacity', f1(1 - .65 * c.p(c.B[3], 500))); });
    var clip = X.newsprint(1130, 230, 700, 500, 1.8, '<div class="kick">Улика 5</div><div class="h2">Леонардо Пизанский (Фибоначчи),</div><div class="h3">«Книга абака»,</div><div class="h2"><span class="y1202">1202</span> г.</div>', 9);
    // after the cut to the seed close-up (beat 2 + 850 ms) the clipping is not part of the scan: hide it (Vox: no half-visible neighbour labels)
    X.on(function (c) { ss(clip, 'visibility', c.lt >= c.B[2] + 850 ? 'hidden' : 'visible'); });
    X.late.push(function () {
      var sp2 = clip.querySelector('.y1202'), tx = clip.querySelector('.vx-clip-tx');
      var mkr = X.marker(tx, 'left:' + (sp2.offsetLeft - 8) + 'px;top:' + (sp2.offsetTop + sp2.offsetHeight * .28) + 'px;width:' + (sp2.offsetWidth + 16) + 'px;height:' + sp2.offsetHeight * .62 + 'px', 1, 0, 1200);
      X.on(function (c) { ss(mkr, 'display', c.lt >= c.B[2] + 850 ? 'none' : ''); });   // hide the marker together with the clipping
    });
    X.dur(1, 1900);
    // camera shots belong to the slide spec; caption after the cut
    X.plate('34 и 55 спиралей — соседние числа Фибоначчи', 'left:' + (px + PW * .5 - 440) + 'px;top:' + (py + PW * .58 + 270) + 'px;font-size:40px;transform:rotate(-1deg)', 3, 500 + 55 * 35 + 450);
    X.dur(2, 1100 + 34 * 45 + 900); X.dur(3, 500 + 55 * 35 + 450 + 1400);
    if (sp.ratio) { X.plate(sp.ratio, 'left:540px;top:190px;font-size:42px;transform:rotate(-1deg)', 4, 0); X.dur(4, 2200); }
  };

  TYPES.black = function (X, sp) {
    var card = X.card(160, 150, 1600, 780, -.8, 'black');
    var bt = sp.blackTitle || (sp.caseNo || /\n|<br>/.test(sp.title || '') ? sp.title : 'ЧИСЛОВАЯ\nПОСЛЕДОВАТЕЛЬНОСТЬ');
    mk('vx-black-t', card, '', '<span class="k">' + (sp.kText != null ? esc(sp.kText) : 'ДЕЛО № ' + esc(sp.caseNo || '6')) + '</span><div class="t">' + nl(bt) + '</div><div class="g">' + nl(sp.goal || 'Цель: найти правило ряда за 1 минуту') + '</div>');
    if (sp.sticker !== false) {
      var stk = mk('vx-sticker', X.g, 'left:1290px;top:765px;transform:rotate(3deg);padding-bottom:78px', nl(sp.sticker || 'В конце — Kahoot').replace(/<br>/g, ' ')); stk.style.width = '440px'; stk.setAttribute('data-cover', '1');
      X.stamp(sp.stampT || 'KAHOOT', 'left:1345px;top:845px;font-size:46px', -9, 1, 0);
    }
    X.mainCard = card; X.pin = { x: 960, y: 150 };
  };

  /* ------------------------------------------------------------------ task bank (slides 36..): one worksheet task per slide */
  var SYMC = { tri: '#2D5DA8', trio: '#2D5DA8', club: '#3E8E41', vee: '#E08A1E', cat: '#7EC3E6', cat2: '#D9B48A', mouse: '#8FA3B8', dog: '#8B5A2B', sun: '#F0A020', dot: '#C2307F', ring: '#C2307F', gear: '#3E8E41', star: '#1F2F6B', diamo: '#8B1F2A', rhomb: '#A06A9C', burst: '#F28A1E', penta: '#E8C21E', heart: '#7B3FA0', hex: '#2D6DB8', square: '#3E8E41', squareo: '#8a8a88', key: '#1F3A6B', phones: '#E08A1E', camera: '#6B3FA0' };
  function polyStar(n, ro, ri, rot) { var d = '', i; for (i = 0; i < n * 2; i++) { var a = rot + Math.PI * i / n, r = i % 2 ? ri : ro; d += (i ? 'L' : 'M') + f1(12 + Math.cos(a) * r) + ',' + f1(12 + Math.sin(a) * r); } return d + 'Z'; }
  function symSvg(name) {   // never a font glyph: every operator sign is an inline SVG (Kazakh-capable fonts lack them)
    var o = name.split(':'), k = o[0], c = o[1] === 'o' ? '#E08A1E' : SYMC[k] || '#171716', ln = '#171716', b;
    function face(fill, ears) { return ears + '<ellipse cx="12" cy="14" rx="9" ry="7.6" fill="' + fill + '" stroke="' + ln + '" stroke-width="1.1"/><circle cx="8.6" cy="13" r="1.2" fill="' + ln + '"/><circle cx="15.4" cy="13" r="1.2" fill="' + ln + '"/>'; }
    switch (k) {
      case 'tri': b = '<path d="M12 3L22 21H2Z" fill="' + c + '"/>'; break;
      case 'trio': b = '<path d="M12 3.5L21.5 20.5H2.5Z" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linejoin="round"/>'; break;
      case 'club': b = '<g fill="' + c + '"><circle cx="12" cy="7.5" r="4.6"/><circle cx="6.8" cy="14" r="4.6"/><circle cx="17.2" cy="14" r="4.6"/><path d="M12 12L9 22H15Z"/></g>'; break;
      case 'vee': b = '<path d="M3.5 4L12 20.5L20.5 4" fill="none" stroke="' + c + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'; break;
      case 'cat': case 'cat2': b = face(c, '<path d="M3.5 11L4.5 2.5L10.5 6.5ZM20.5 11L19.5 2.5L13.5 6.5Z" fill="' + c + '" stroke="' + ln + '" stroke-width="1.1" stroke-linejoin="round"/>') + '<path d="M11 16.2L13 16.2L12 17.4Z" fill="#B65255"/><path d="M2 14.5L7 15.5M2 18L7 17M22 14.5L17 15.5M22 18L17 17" stroke="' + ln + '" stroke-width=".8"/>'; break;
      case 'mouse': b = face(c, '<circle cx="5.5" cy="6.5" r="4" fill="' + c + '" stroke="' + ln + '" stroke-width="1.1"/><circle cx="18.5" cy="6.5" r="4" fill="' + c + '" stroke="' + ln + '" stroke-width="1.1"/>') + '<circle cx="12" cy="17.2" r="1.3" fill="#B65255"/>'; break;
      case 'dog': b = '<ellipse cx="4.5" cy="12" rx="3.2" ry="6.4" fill="#5b3a1c" stroke="' + ln + '" stroke-width="1"/><ellipse cx="19.5" cy="12" rx="3.2" ry="6.4" fill="#5b3a1c" stroke="' + ln + '" stroke-width="1"/>' + face(c, '') + '<ellipse cx="12" cy="17" rx="4" ry="3" fill="#D9B48A"/><ellipse cx="12" cy="15.8" rx="1.6" ry="1.1" fill="' + ln + '"/>'; break;
      case 'sun': b = '<circle cx="12" cy="12" r="5" fill="' + c + '"/><path d="M12 1.5V5M12 19V22.5M1.5 12H5M19 12H22.5M4.6 4.6L7 7M17 17L19.4 19.4M19.4 4.6L17 7M7 17L4.6 19.4" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>'; break;
      case 'dot': b = '<circle cx="12" cy="12" r="9" fill="' + c + '"/>'; break;
      case 'ring': b = '<circle cx="12" cy="12" r="8" fill="none" stroke="' + c + '" stroke-width="2.6"/>'; break;
      case 'gear': b = '<path fill-rule="evenodd" fill="' + c + '" d="' + polyStar(8, 11.5, 8, -Math.PI / 16).replace(/Z$/, 'Z') + 'M12 8.2a3.8 3.8 0 1 0 .01 0Z"/>'; break;
      case 'star': b = '<path d="' + polyStar(5, 11.5, 4.7, -Math.PI / 2) + '" fill="' + c + '"/>'; break;
      case 'diamo': b = '<path d="M12 2.5L21.5 12L12 21.5L2.5 12Z" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linejoin="round"/>'; break;
      case 'rhomb': b = '<path d="M12 2L22 12L12 22L2 12Z" fill="' + c + '"/>'; break;
      case 'burst': b = '<path d="' + polyStar(12, 11.5, 8.4, 0) + '" fill="' + c + '"/>'; break;
      case 'penta': b = '<path d="M12 2.2L21.6 9.2L17.9 20.5H6.1L2.4 9.2Z" fill="' + c + '" stroke="#B8960F" stroke-width="1.2" stroke-linejoin="round"/>'; break;
      case 'heart': b = '<path d="M12 21C4 15 2 11 2 7.6C2 4.6 4.3 3 6.7 3C9 3 11 4.4 12 6.4C13 4.4 15 3 17.3 3C19.7 3 22 4.6 22 7.6C22 11 20 15 12 21Z" fill="' + c + '"/>'; break;
      case 'hex': b = '<path d="M12 2L20.7 7V17L12 22L3.3 17V7Z" fill="' + c + '"/>'; break;
      case 'square': b = '<rect x="3" y="3" width="18" height="18" rx="1.5" fill="' + c + '"/>'; break;
      case 'squareo': b = '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5" fill="#FAFAF8" stroke="' + c + '" stroke-width="2"/>'; break;
      case 'key': b = '<rect x="2" y="6.5" width="17.5" height="11" rx="2.6" fill="' + c + '"/><rect x="19.5" y="10" width="2.8" height="4" rx="1" fill="' + c + '"/><circle cx="8" cy="12" r="2.2" fill="#EEEDED"/>'; break;
      case 'phones': b = '<path d="M4.5 15V12A7.5 7.5 0 0 1 19.5 12V15" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round"/><rect x="2.5" y="13.5" width="5" height="8" rx="2" fill="' + c + '"/><rect x="16.5" y="13.5" width="5" height="8" rx="2" fill="' + c + '"/>'; break;
      case 'camera': b = '<rect x="2" y="7" width="20" height="13" rx="2.4" fill="' + c + '"/><rect x="8" y="4" width="8" height="4" rx="1.2" fill="' + c + '"/><circle cx="12" cy="13.5" r="4.2" fill="#EEEDED"/><circle cx="12" cy="13.5" r="2.4" fill="' + c + '"/>'; break;
      default: b = '<circle cx="12" cy="12" r="8" fill="none" stroke="#171716" stroke-width="2"/>';
    }
    return '<svg class="vx-sg" viewBox="0 0 24 24" aria-hidden="true">' + b + '</svg>';
  }
  function opHtml(line) { return line.split(/(\{[a-z0-9:]+\})/).map(function (p) { return /^\{[a-z0-9:]+\}$/.test(p) ? symSvg(p.slice(1, -1)) : esc(p); }).join(''); }

  TYPES.task = function (X, sp) {
    var b = sp.item, hdr = b.sheet === 'T' ? 'Тест № 1 · № ' + b.n : 'Лист ' + b.sheet + ' · № ' + b.n, LET = 'ABCDE', i, j;
    var CW = 1780, CX = 70, TABH = 54, G1 = 58, G2 = 52, MARG = 64;   // card x/width; tab above the card; gaps card→options→rule; top/bottom margin
    // ---- geometry of the lower part first (options row or two-column list, rule plate), then the card gets what is left of the 1080 frame
    var unit = b.opts.reduce(function (a, o) { return a + (o.length + 3) * ADV + 1; }, 0), cfs0 = Math.min(60, Math.floor(1500 / unit)), longO = cfs0 < 44;
    var cfs = longO ? 40 : cfs0, pitch = Math.round(cfs * 1.5 + 18), chipH = Math.round(cfs * 1.5), optH = longO ? 2 * pitch + chipH : chipH + 8;
    var fp = 44, plH = fp + 28, maxR = b.key ? CX + CW - 440 : CX + CW - 30;
    if (b.key) plH = Math.max(plH, 126);
    var cardMax = H - 2 * MARG - TABH - G1 - optH - G2 - plH, card, ch;
    if (b.kind === 'seq') {
      var seqA = b.seq, sep = ',';
      if (typeof seqA === 'string' && seqA.indexOf(';') >= 0) { seqA = seqA.split(/;\s+/); sep = ';'; }
      card = buildRows(X, { rows: [{ seq: seqA }], w: CW, x: CX, y: 0, rot: -.5, fsMax: 161, padL: 156, padR: 60, padT: 150, padB: 100, rowGap: 20, tab: hdr, sep: sep });
      ch = parseFloat(card.style.height);
    } else if (b.kind === 'grid') {
      var rows = b.rows, nr = rows.length, nc = rows[0].length, labW = b.lab ? 130 : 0, maxL = 1, ask = !!b.ask;
      rows.forEach(function (r) { r.forEach(function (s) { maxL = Math.max(maxL, s.length); }); });
      var colW = (CW - 156 - 50 - labW) / nc;
      var fs = Math.min(112, Math.floor((colW - 20) / (maxL * ADV + .1)), Math.floor((cardMax - 94 - (ask ? 30 : 0)) / (nr * 1.3 + (ask ? .9 : 0))));
      var rh = fs * 1.3; ch = Math.round(70 + nr * rh + (ask ? fs * .9 + 30 : 0) + 24);
      card = X.card(CX, 0, CW, ch, -.5, ''); mk('vx-tab', card, '', esc(hdr)); X.mainCard = card;
      rows.forEach(function (r, ri) {
        var ty = 50 + ri * rh;
        if (b.lab) mk('vx-num pre', card, 'left:156px;top:' + f1(ty) + 'px;font-size:' + f1(fs * .8) + 'px', esc(b.lab[ri]));
        r.forEach(function (s, ci) {
          var q = s === '?', L0 = 156 + labW + ci * colW, letter = /^[A-Za-z]$/.test(s);
          mk('vx-num' + (q ? ' q' : letter ? ' f' : ''), card, 'left:' + f1(L0) + 'px;width:' + f1(colW) + 'px;text-align:center;top:' + f1(ty) + 'px;font-size:' + f1(fs) + 'px', esc(s));
          if (q) mk('vx-qbox', card, 'left:' + f1(L0 + colW / 2 - fs * .42) + 'px;top:' + f1(ty + fs * .02) + 'px;width:' + f1(fs * .84) + 'px;height:' + f1(fs * .98) + 'px;transform:rotate(' + ((ci % 2 ? 1 : -1) * 1.2) + 'deg)');
        });
      });
      if (ask) mk('vx-num f', card, 'left:' + (156 + labW) + 'px;top:' + f1(50 + nr * rh + 10) + 'px;font-size:' + f1(fs * .9) + 'px', esc(b.ask));
    } else {   // ops: stacked lines with inline SVG signs, the last line is the question (bold)
      var L = b.lines, mx = 0; L.forEach(function (l) { mx = Math.max(mx, l.replace(/\{[a-z0-9:]+\}/g, '##').length); });
      var fo = Math.min(112, Math.floor((CW - 156 - 90) / (mx * ADV)), Math.floor((cardMax - 100) / (L.length * 1.45)));
      ch = Math.round(80 + L.length * fo * 1.45 + 20); card = X.card(CX, 0, CW, ch, -.5, ''); mk('vx-tab', card, '', esc(hdr)); X.mainCard = card;
      L.forEach(function (l, li) { mk('vx-opline' + (li === L.length - 1 ? ' q' : ''), card, 'left:156px;top:' + f1(56 + li * fo * 1.45) + 'px;font-size:' + fo + 'px', opHtml(b.sheet === 'T' && b.n === 17 ? l.replace(/\{star\}/g, '{star:o}') : l)); });
    }
    // ---- vertical placement: tab + card + options + rule are one group centred in the frame
    var GH = TABH + ch + G1 + optH + G2 + plH, y0 = Math.max(MARG - 20, Math.round((H - GH) / 2 + TABH));
    card.style.top = y0 + 'px'; X.pin = { x: CX + CW / 2, y: y0 };
    // ---- options A..E: five chips spread evenly over the card width, or a two-column list when they do not fit one row
    var chips = [], top0 = y0 + ch + G1;
    function chip(k, left, top, wpx, pad, rot) {
      return mk('vx-chip', X.g, 'left:' + f1(left) + 'px;top:' + f1(top) + 'px;width:' + f1(wpx) + 'px;font-size:' + cfs + 'px;padding:' + pad + ';transform:rotate(' + rot + 'deg)', '<span class="tx">' + LET[k] + ') ' + esc(b.opts[k]) + '</span>');
    }
    var padc = f1(cfs * .19) + 'px ' + f1(cfs * .5) + 'px ' + f1(cfs * .25) + 'px';
    if (!longO) {
      var wd = b.opts.map(function (o) { return ((o.length + 3) * ADV + 1) * cfs; }), sum = wd.reduce(function (a, c) { return a + c; }, 0), m = 70, gap = (CW - 2 * m - sum) / 4, ox = CX + m;
      b.opts.forEach(function (o, k) { chips.push(chip(k, ox, top0, wd[k], padc, (k % 2 ? 1 : -1) * .5)); ox += wd[k] + gap; });
    } else {
      var wmax = Math.max.apply(null, b.opts.map(function (o) { return ((o.length + 3) * ADV + 1) * cfs; }));
      b.opts.forEach(function (o, k) { chips.push(chip(k, k < 3 ? CX + 100 : CX + CW / 2 + 30, top0 + (k % 3) * pitch, wmax, padc, (k % 2 ? 1 : -1) * .3)); });
    }
    // click 1: the correct option gets the red hand-drawn ellipse (sized from its measured text box) + a soft highlight
    var okc = chips[b.ok], tx = okc.firstChild, sv = svgBox(okc, '', '0 0 10 10'), path = mkS('path', { d: '', 'class': 'vx-ell' }, sv);
    X.late.push(function () { ellFit(tx, sv, path, 50 + b.n); sv.style.left = f1(parseFloat(sv.style.left) + tx.offsetLeft) + 'px'; sv.style.top = f1(parseFloat(sv.style.top) + tx.offsetTop) + 'px'; });
    X.draw(path, 1, 150, 800); X.dur(1, 1250);
    X.on(function (c) { ss(okc, 'background', c.lt >= c.B[1] ? '#E9E0AE' : ''); });
    // click 2: the rule as a black label plate (+ a sticky note when the worksheet key disagrees)
    var plTop = top0 + optH + G2, plLeft = CX + 30;
    var pl = X.plate(b.rule, 'left:' + plLeft + 'px;top:' + f1(plTop) + 'px;font-size:' + fp + 'px;transform:rotate(-1deg)', 2, 0);
    pl.setAttribute('data-maxr', maxR);
    if (b.key) { var st = mk('vx-sticky', X.g, 'left:' + (CX + CW - 430) + 'px;top:' + f1(plTop - 6) + 'px;width:430px;padding:16px 22px;font-size:28px;line-height:1.2;transform:rotate(2deg)', '<b>В ключе листа другой ответ — см. заметки (N)</b>'); st.setAttribute('data-cover', '1'); X.show(st, 2, 250); X.dur(2, 1600); }
  };

  TYPES.dossiers = function (X, sp) {
    var D = sp.dossiers || [['ТИП 1', 'Постоянная разность'], ['ТИП 2', 'Растущая разность'], ['ТИП 3', 'Умножение / деление'], ['ТИП 4', 'Чередование шагов'], ['ТИП 5', 'Ряд через одно']];
    var pos = [[150, 110, -2.5], [740, 150, 1.6], [1330, 100, -1], [420, 580, 2], [1030, 600, -2]];
    D.forEach(function (d, i) {
      var e = mk('vx-dossier', X.g, 'left:' + pos[i][0] + 'px;top:' + pos[i][1] + 'px;transform:rotate(' + pos[i][2] + 'deg)', '<i class="tabx"></i><span class="no">' + d[0] + '</span><b>' + esc(d[1]) + '</b><u></u><u></u><u></u>');
    });
    X.pin = { x: 960, y: 560 };
  };

  TYPES.protocol = function (X, sp) {
    var card = X.card(250, 90, 1420, 900, -.8, 'proto', '--ml:50px');
    mk('vx-proto-h', card, '', '<span>ПРОТОКОЛ ДЕТЕКТИВА</span><i>Дело № ' + esc(sp.caseNo || '6') + '</i>');
    var L = sp.items || ['1) Найди разности между соседними числами.', '2) Не подходит — проверь умножение и деление.', '3) Не подходит — посмотри на числа через одно.', '4) Проверь правило на всех членах ряда.'];
    var long = !!sp.items, yy = long ? 190 : 210, step = 125;
    L.forEach(function (t, i) {
      var e;
      if (long) {
        t = (/^\d/.test(t) ? '' : (i + 1) + ') ') + t;
        var words = t.split(' '), lines = [], cur = '';
        words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 56) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
        lines.push(cur); t = lines.join('\n');
        e = mk('vx-typed w', card, 'left:90px;top:' + yy + 'px'); yy += lines.length * 44 + 18;
        X.typed(e, t, i + 1, 100, 46);
      } else { e = mk('vx-typed', card, 'left:90px;top:' + (210 + i * step) + 'px'); X.typed(e, t, i + 1, 100, 22); }
    });
    X.stamp('ПРОВЕРЕНО', 'left:900px;top:' + (long ? Math.min(90 + yy + 10, 850) : 770) + 'px;font-size:100px', -8, L.length + 1, 0);
    X.mainCard = card; X.pin = { x: 960, y: 90 };
  };

  /* timer: two paper flip cards  mm | ss */
  function timer(X, parent, x, y, startBeat, totalSec) {
    var wrap = mk('vx-timer', parent || X.g, 'left:' + x + 'px;top:' + y + 'px'); X.live = true;
    var a = mk('vx-flip', wrap, '', '10'), colon = mk('vx-colon', wrap, '', ':'), b = mk('vx-flip', wrap, '', '00');
    X.on(function (c) {
      var rem = totalSec;
      if (!CAP && !c.settled && c.B[startBeat] < INF) rem = Math.max(0, totalSec - (c.now - (c.t0 + c.B[startBeat])) / 1000);
      var s = Math.ceil(rem - 1e-6); if (rem >= totalSec) s = totalSec;
      st(a, ('0' + Math.floor(s / 60)).slice(-2)); st(b, ('0' + (s % 60)).slice(-2));
      ss(wrap, 'opacity', c.B[startBeat] < INF ? '1' : '.55');
    });
    return wrap;
  }

  TYPES.work = function (X, sp) {
    var big = !!sp.tasks, card = big ? X.card(80, 50, 1000, 980, -1, '') : X.card(100, 120, 900, 820, -1.2, '');
    mk('vx-id', card, '', esc(sp.id || ''));
    mk('vx-work-t', card, '', '<div class="k">' + esc(sp.kicker) + '</div><div class="n' + (big ? ' tl' : '') + '">' + nl(sp.task || '') + '</div>' + (big ? '<div class="ts' + (sp.tasks.join('').length < 330 ? ' lg' : '') + '">' + sp.tasks.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>' : '') + (sp.bonus ? '<div class="b">' + esc(sp.bonus) + '</div>' : '') + (sp.sub ? '<div class="s">' + esc(sp.sub) + '</div>' : ''));
    timer(X, X.g, 1140, 100, 1, 600);
    if (sp.answers) {
      var shH = 115 + sp.answers.length * 74 + 30, sheet = big ? X.card(1110, 1040 - shH, 780, shH, 1.4, 'old', '--ml:20px') : X.card(1040, 470, 820, 570, 1.4, 'old', '--ml:20px');
      mk('vx-sheet-h', sheet, '', 'ОТВЕТЫ');
      sp.answers.forEach(function (t, i) {
        var e = mk('vx-typed xs', sheet, 'left:60px;top:' + (115 + i * 74) + 'px'); X.typed(e, t, 2, i * 520, 28);
      });
      X.pin = { x: 960, y: 560 };
    }
    if (sp.hint) {
      var hint = big ? X.card(1140, 420, 740, 480, 1.5, 'old', '--ml:20px') : X.card(1080, 440, 780, 420, 1.5, 'old', '--ml:20px');
      mk('vx-hint-c', hint, '', '<b>Подсказка</b><br>' + (sp.hintHead ? esc(sp.hintHead) + '<br>' : '') + '<i>' + esc(sp.hint) + '</i>');
      X.show(hint, 2, 0); X.dur(2, 1500);
    }
    X.mainCard = card; X.pin = big ? { x: 580, y: 50 } : { x: 550, y: 120 };
    X.dur(1, 1200);
  };

  TYPES.questions = function (X, sp) {
    var card = X.card(250, 110, 1420, 860, -.8, 'black');
    mk('vx-black-t q', card, '', '<span class="k">ИТОГ ЧАСТИ 1</span>');
    sp.lines.forEach(function (t, i) {
      var e = mk('vx-qline', card, 'top:' + (200 + i * 190) + 'px', '<i>' + (i + 1) + '</i><span>' + esc(t) + '</span>');
      X.show(e, i + 1, 0); X.dur(i + 1, 1300);
    });
    X.mainCard = card; X.pin = { x: 960, y: 110 };
  };

  TYPES.phys = function (X, sp) {
    X.plate(sp.plateText || 'Чётное — встаём, нечётное — садимся', 'left:' + (sp.plateText ? 330 : 380) + 'px;top:70px;font-size:62px;transform:rotate(-1deg)', 0, 0);
    var pos = [[120, 230, -1.8], [1000, 250, 1.4], [150, 670, 1.6], [1010, 690, -1.3]];
    sp.items.forEach(function (it, i) {
      var cd = buildRows(X, { rows: [{ seq: it.seq }], w: 780, x: pos[i][0], y: pos[i][1], rot: pos[i][2], fsMax: 60, padL: 70, padR: 60, padT: it.f ? 100 : 40, rowGap: 14 });
      if (it.f) mk('vx-num f', cd, 'left:70px;top:34px;font-size:46px', esc(it.f));
      var up = it.up, b = i + 1;
      var res = mk('vx-phys' + (it.ans ? '' : ' na'), cd, 'top:' + (parseFloat(cd.style.height) + 6) + 'px', (it.ans ? '<span class="vx-hand num">' + esc(it.ans) + '</span>' : '') + '<em>' + (up ? '↑ встаём' : it.f ? '↓ садимся' : '↓ сидим') + '</em>');
      if (it.ans) X.write(res.firstChild, b, 0, 350);
      var em = res.querySelector('em'); X.show(em, b, it.ans ? 300 : 0);
      res.style.visibility = 'visible'; X.dur(b, 1500);
    });
  };

  /* slide 24: Pascal triangle from card cells */
  TYPES.pascal = function (X, sp) {
    var R = sp.rows, cw = 140, chh = 96, stx = 160, sty = 152, cx0 = 520, y0 = 125, cells = [];
    R.forEach(function (row, r) {
      cells[r] = [];
      row.forEach(function (v, k) {
        var x = cx0 + (k - (row.length - 1) / 2) * stx, y = y0 + r * sty;
        cells[r][k] = { x: x, y: y, v: String(v) };
        var c = X.card(x - cw / 2, y - chh / 2, cw, chh, (rnd(r * 9 + k + 1)() - .5) * 2.4, 'blank');
        mk('vx-pnum' + (v === '?' ? ' q' : ''), c, '', esc(String(v)));
        if (v === '?') mk('vx-qbox', c, 'left:5px;top:5px;right:5px;bottom:5px');
      });
    });
    function find(a, b, c) {   // child whose left/right parents carry a and b
      for (var r = 1; r < cells.length; r++) for (var k = 0; k < cells[r].length; k++) {
        var L = cells[r - 1][k - 1], Rr = cells[r - 1][k]; if (!L || !Rr) continue;
        if (L.v === a && Rr.v === b && cells[r][k].v === c) return [[r - 1, k - 1], [r - 1, k], [r, k]];
      }
      return null;
    }
    var ar = sp.arrows;
    if (!ar) {
      ar = ['1 + 2 = 3', '3 + 3 = 6']; var qr = -1, qk = -1;
      cells.forEach(function (row, r) { row.forEach(function (c, k) { if (c.v === '?') { qr = r; qk = k; } }); });
      if (qr > 0) ar.push(cells[qr - 1][qk - 1].v + ' + ' + cells[qr - 1][qk].v + ' = ?');
    }
    var ab = sp.arrowBeat || 1, sv = svgBox(X.g, '', '0 0 1920 1080'), lab = 0;
    ar.forEach(function (a, i) {
      var tr = a, txt = null;
      if (typeof a === 'string') { var m = a.split(/\s*[+=]\s*/); tr = find(m[0], m[1], m[2]); txt = a; }
      if (!tr) return;
      [tr[0], tr[1]].forEach(function (pc, j) {
        var P = cells[pc[0]][pc[1]], Cc = cells[tr[2][0]][tr[2][1]];
        var x1 = P.x + (Cc.x - P.x) * .12, y1 = P.y + chh / 2 + 1, x2 = P.x + (Cc.x - P.x) * .62, y2 = Cc.y - chh / 2 - 2, ang = Math.atan2(y2 - y1, x2 - x1), hl = 17;
        var d = 'M' + f1(x1) + ',' + f1(y1) + ' L' + f1(x2) + ',' + f1(y2) + ' M' + f1(x2 - Math.cos(ang - .5) * hl) + ',' + f1(y2 - Math.sin(ang - .5) * hl) + ' L' + f1(x2) + ',' + f1(y2) + ' L' + f1(x2 - Math.cos(ang + .5) * hl) + ',' + f1(y2 - Math.sin(ang + .5) * hl);
        var path = mkS('path', { d: d, 'class': 'vx-arc' }, sv); X.draw(path, ab, i * 300 + j * 120, 260, 'outQuad');
      });
      if (txt) { var el = mk('vx-hand note chip hnum', X.g, 'left:1060px;top:' + (130 + lab * 100) + 'px;font-size:54px', esc(txt)); X.write(el, ab, i * 300 + 300, 500); lab++; }
      X.dur(ab, i * 300 + 900);
    });
    if (sp.ans) X.answer(X.g, sp.ans.t, 1580, y0 + 5 * sty - 62, 100, sp.ans.beat || 2, 0, 71, { chip: true });
    if (sp.rule) {
      var rb = sp.rule.beat || 3, rt = sp.rule.t || sp.rule, k2 = rt.indexOf(' — ');
      if (k2 > 0) rt = rt.slice(0, k2) + '\n' + rt.slice(k2 + 1);
      X.plate(rt, 'left:1110px;top:470px;font-size:40px;transform:rotate(-1deg)', rb, 0);
      for (var q = 0; q < R.length; q++) { var sm = mk('vx-hand note sum chip hnum', X.g, 'left:' + (cx0 + q * stx / 2 + cw / 2 + 40) + 'px;top:' + (y0 + q * sty - 40) + 'px;font-size:56px', '= ' + Math.pow(2, q)); X.show(sm, rb, 200 + q * 150); }
      X.dur(rb, 1700);
    }
    X.mainCard = null; X.pin = { x: cx0, y: y0 - 70 };
  };

  TYPES.table2 = buildRows;

  TYPES.ops = function (X, sp) {   // №24: four rows of operation pairs
    var card = X.card(160, 100, 1600, 880, -.8, '');
    mk('vx-id', card, '', '№ 24');
    var yy = 100;
    sp.lines.forEach(function (l, i) {
      mk('vx-ops', card, 'top:' + (yy + i * 150) + 'px', '<i>' + l[0] + '</i><span>' + esc(l[1]) + '</span>');
    });
    var last = mk('vx-ans', card, 'left:900px;top:' + (yy + 3 * 150 + 18) + 'px;font-size:72px;visibility:hidden');
    var hw = mk('vx-hand num', last, '', esc(sp.ans), 'span');
    var svg = svgBox(last, '', '0 0 10 10'), path = mkS('path', { 'class': 'vx-ell' }, svg);
    X.late.push(function () {
      var rx, fz = 72, cwd = card.offsetWidth || 1600;
      do { last.style.fontSize = fz + 'px'; ellFit(hw, svg, path, 21); rx = parseFloat(svg.style.width) / 2 - 8; fz -= 4; } while (fz >= 40 && 470 + 2.12 * rx > cwd - 24);
      last.style.left = Math.max(900, 470 + 1.06 * rx) + 'px'; });   // the stroke starts right of the row label and its '?'
    X.write(hw, 1, 0, 800); X.draw(path, 1, 760, 800); X.dur(1, 1900);
    last.style.visibility = 'visible';
    X.plate(sp.rule, 'left:760px;top:' + (yy + 3 * 150 + 120) + 'px;font-size:60px;transform:rotate(-1.3deg)', 2, 0, null, card);
    X.mainCard = card; X.pin = { x: 960, y: 100 };
  };

  TYPES.answers = function (X, sp) {
    var card = X.card(130, 110, 1660, 860, -.7, 'old', '--ml:30px');
    mk('vx-sheet-h', card, '', esc(sp.titleText || sp.title));
    sp.lines.forEach(function (t, i) {
      var e = mk('vx-typed sm', card, 'left:70px;top:' + (150 + i * 112) + 'px'); X.typed(e, t, i + 1, 0, 30); X.dur(i + 1, 1700);
    });
    X.mainCard = card; X.pin = { x: 960, y: 110 };
  };

  /* slide 31: finale + QR */
  TYPES.kahoot31 = function (X, sp) {
    var dk = X.card(100, 120, 940, 840, -1.4, 'black');
    mk('vx-black-t fin', dk, '', '<span class="k">ПОСЛЕДНЯЯ УЛИКА</span><div class="t">ФИНАЛЬНЫЙ<br>ДОПРОС</div><div class="g">Отсканируй QR-код<br>или открой <b>kahoot.it</b><br>и введи код игры</div>');
    var qr = X.card(1150, 70, 640, 640, 2, 'blank', 'padding:0'), svgHost = mk('vx-qr', qr, '');
    X.pinAt(qr, 320, 16);
    var addr = mk('vx-addr', X.g, 'left:1120px;top:735px;transform:rotate(1deg)', '');
    var pin = mk('vx-pinfield', X.g, 'left:1130px;top:830px;transform:rotate(-1deg)', '<i>PIN</i><b></b>');
    X.kahoot = { host: svgHost, addr: addr, pin: pin.querySelector('b') };
    X.pin = { x: 1470, y: 86 };
    X.on(function () { }); // static
  };

  TYPES.podium = function (X, sp) {
    X.photo('podium.webp', 480, 250, 960, 760, 0, { bare: true });
    X.plate('ТРОЙКА ЛУЧШИХ', 'left:640px;top:60px;font-size:80px;transform:rotate(-1deg)', 0, 0);
    [[650, 485, '2'], [1208, 575, '3'], [930, 275, '1']].forEach(function (p, i) {
      mk('vx-name', X.g, 'left:' + (p[0] - 150) + 'px;top:' + p[1] + 'px;transform:rotate(' + [-2, 2, 1][i] + 'deg)', '<i>' + p[2] + '</i>');
    });
  };

  TYPES.light = function (X, sp) {
    X.photo('traffic-light.webp', 220, 80, 520, 920, 0, { bare: true });
    var rows = [['red', 'Нужна помощь', 3, 185], ['yellow', 'Есть вопросы', 2, 389], ['green', 'Всё понял', 1, 589]];
    rows.forEach(function (r, i) {
      var e = mk('vx-lightlab ' + r[0], X.g, 'left:830px;top:' + r[3] + 'px;transform:rotate(' + [-1, 1, -1.5][i] + 'deg)', '<i></i><span>' + esc(r[1]) + '</span>');
      X.show(e, r[2], 0); X.dur(r[2], 1200);
    });
    X.plate('Рефлексия «Светофор»', 'left:830px;top:40px;font-size:56px;transform:rotate(-1deg)', 0, 0);
  };

  TYPES.hw = function (X, sp) {
    var tl = sp.tasks, card = tl ? X.card(300, 70, 1320, 880, -1.2, '', '--ml:60px') : X.card(300, 170, 1320, 700, -1.2, '', '--ml:60px');
    if (sp.caseNo) mk('vx-id', card, '', 'Дело № ' + esc(sp.caseNo));
    mk('vx-hw', card, '', '<div class="k">ДОМАШНЕЕ ЗАДАНИЕ</div>' + (tl ? '<div class="ts">' + tl.map(function (t, i) { return '<div><i>' + (i + 1) + '</i>' + esc(t) + '</div>'; }).join('') + '</div>' : '<div class="n">Лист 1.2: № 18, 20, 25</div>'));
    X.stamp('ДЕЛО ЗАКРЫТО', tl ? 'left:620px;top:800px;font-size:104px' : 'left:700px;top:610px;font-size:110px', -8, 1, 0);
    X.mainCard = card; X.pin = { x: 960, y: tl ? 70 : 170 };
  };

  /* slide 33: 2x5 grid, keys 1..9,0 push into a card; answer + rule */
  TYPES.grid10 = function (X, sp) {
    var cw = 900, chh = 180, gx = 20, gy = 22, x0 = 50, y0 = 46, fsAll = 50;
    X.focus = []; X.live = true;   // user events {at,k}
    X.cells = [];
    var qlen = 0; sp.items.forEach(function (it) { if (it.q) qlen = Math.max(qlen, it.q.length); });
    var fsq = qlen ? clamp(Math.floor(1260 / (qlen * .44)), 22, 30) : 34;
    sp.items.forEach(function (it) { if (it.q) return; var sq = splitSeq(it.seq), ch0 = 0; sq.forEach(function (s, j) { ch0 += s.length + (j < sq.length - 1 ? 1.3 : 0); }); fsAll = Math.min(fsAll, (cw - 160 - 30) / (ch0 * ADV)); });   // one font size for all cards
    sp.items.forEach(function (it, i) {
      var col = i % 2, row = Math.floor(i / 2), x = x0 + col * (cw + gx), y = y0 + row * (chh + gy);
      var c = X.card(x, y, cw, chh, [-.4, .5, .3, -.5, .4, -.3, .5, -.4, .3, -.5][i], 'mini');
      var seq = it.q ? [] : splitSeq(it.seq), chars = 0, sl = 0; seq.forEach(function (s) { sl += s.length; });
      var gg = seq.length > 1 ? clamp(((cw - 160 - 30) / (ADV * fsAll) - sl) / (seq.length - 1), 1.3, 1.7) : 2; chars = sl + gg * Math.max(0, seq.length - 1);
      var fs = fsAll, cur = 160 + ((cw - 190) - chars * ADV * fs) / 2;
      mk('vx-badge', c, '', String(it.n));
      if (it.q) mk('vx-gq', c, 'font-size:' + fsq + 'px', esc(it.q));
      var cells = [];
      seq.forEach(function (s, j) {
        mk('vx-num' + (s === '?' ? ' q' : ''), c, 'left:' + f1(cur) + 'px;top:18px;font-size:' + f1(fs) + 'px' + (s === '?' ? ';width:' + f1(ADV * fs) + 'px;text-align:center' : ''), esc(s) + (j < seq.length - 1 && s !== '?' ? ',' : ''));
        if (s === '?' && j < seq.length - 1) mk('vx-num', c, 'left:' + f1(cur + ADV * fs + fs * .3) + 'px;top:18px;font-size:' + f1(fs) + 'px', ',');
        if (s === '?') mk('vx-qbox', c, 'left:' + f1(cur - fs * .2) + 'px;top:' + f1(18 + fs * .02) + 'px;width:' + f1(s.length * ADV * fs + fs * .4) + 'px;height:' + f1(fs * .98) + 'px');
        cur += (s.length + gg) * ADV * fs;
      });
      var rt = it.rule;   // line break / font size of the rule plate are fitted to the MEASURED width after fonts load (X.late below)
      var ans = X.answer(c, it.ans, it.q ? 250 : 330, it.q ? 98 : 92, 50, 0, 0, 30 + i), rule = X.plate(rt, 'left:470px;top:104px;font-size:30px;transform:rotate(-1deg)', 0, 0, 13, c);
      // answer/rule reveal times are driven by focus events (see grid anim): neutralise per-beat anims by custom handler
      X.cells.push({ x: x, y: y, c: c, ans: ans, rule: rule, rtxt: rt, rfull: rt, k: i + 1 });
    });
    // replace the beat-driven anims for ans/rule with focus-driven ones
    var reveal = function (cell) { return cell.at; };
    // (answer/rule elements were created with beat 0 timings; we override them below)
    var mine = X.anims.splice(0, X.anims.length);   // drop all per-beat anims registered above (grid has none other)
    X.cells.forEach(function (cl) {
      var wr = cl.ans.firstChild, ell = cl.ans.querySelector('path'), plate = cl.rule;
      ss(cl.ans, 'visibility', 'visible');
      X.on(function (c) {
        var at = X.revealAt(c, cl.k), s = at + 650;
        var p = c.p(s, 420);
        ss(wr, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(wr, 'clipPath', 'inset(-30% ' + f1((1 - p) * 100) + '% -30% -5%)');
        var pe = c.p(s + 380, 800, 'cubic-bezier(.4,0,.3,1)'); ss(ell, 'strokeDashoffset', pe <= 0 ? '1' : String(f1(1 - pe))); ss(ell, 'visibility', c.lt >= s + 380 ? 'visible' : 'hidden');
        var t = c.lt - (s + 1000), n = 0; if (t >= 0) n = Math.min(cl.rtxt.length, Math.floor(Math.floor(t / Q + 1e-9) * Q * 13 / 1000) + 1);
        ss(plate, 'visibility', n > 0 ? 'visible' : 'hidden'); st(plate, cl.rtxt.slice(0, n));
      });
    });
    X.events = function (c) {   // all focus events: capture/beat ones + user ones
      var ev = [], seq = sp.focusSeq || [];
      for (var b = 1; b <= seq.length; b++) if (c.B[b] < INF) ev.push({ at: c.B[b], k: seq[b - 1] });
      X.focus.forEach(function (e) { ev.push({ at: e.at - (c.D || 0), k: e.k }); });
      ev.sort(function (a, b) { return a.at - b.at; }); return ev;
    };
    X.revealAt = function (c, k) { var ev = X.events(c); for (var i = 0; i < ev.length; i++) if (ev[i].k === k) return ev[i].at; return INF; };
    X.nb = (sp.focusSeq || []).length;
    for (var b = 1; b <= X.nb; b++) {   // the beat lasts until the focused card's rule plate is fully typed (answer 650 + 1000 ms lead, 13 cps)
      var fk = (sp.focusSeq || [])[b - 1], fc = fk > 0 ? X.cells[fk - 1] : null;
      X.dur(b, Math.max(2800, fc ? 650 + 1000 + fc.rfull.length / 13 * 1000 + 450 : 0));
    }
    X.late.push(function () {
      var mctx = document.createElement('canvas').getContext('2d');
      var pw = function (t, fz) { mctx.font = '700 ' + fz + 'px "Roboto Condensed"'; return Math.max.apply(null, t.split('\n').map(function (l) { return mctx.measureText(l).width + l.length * fz * .02; })) + 52; };
      X.cells.forEach(function (cl) {
        var t = cl.rfull, rl = 470, fz = 30, room = cw - 20;
        if (pw(t, fz) + rl > room) {
          rl = 410; fz = 26; var mid = t.length / 2, bi = -1;
          for (var z = 0; z < t.length; z++) if (t[z] === ' ' && (bi < 0 || Math.abs(z - mid) < Math.abs(bi - mid))) bi = z;
          if (bi > 0) t = t.slice(0, bi) + '\n' + t.slice(bi + 1);
          while (pw(t, fz) + rl > room && fz > 16) fz--;
        }
        cl.rtxt = t; cl.rule.setAttribute('data-full', t);
        cl.rule.style.left = rl + 'px'; cl.rule.style.top = (t.indexOf('\n') > 0 ? 96 : 104) + 'px'; cl.rule.style.fontSize = fz + 'px';
      });
    });
    // camera override
    X.camFn = function (c) { var r = X.camFn0(c), p = sp.pos, o = rot2(r.x, r.y, sp.wrot || 0); return { x: o[0] + p.cx, y: o[1] + p.cy, w: r.w, r: -(sp.wrot || 0) }; };
    X.camFn0 = function (c) {
      var ev = X.events(c), cur = { x: 0, y: 0, w: 1920 }, prev = cur, at = -INF;
      ev.forEach(function (e) {
        if (e.at > c.lt) return;
        prev = at === -INF ? cur : camTarget(prev, cur, c.lt, at); cur = e.k ? cardCam(e.k) : { x: 0, y: 0, w: 1920 }; at = e.at;
      });
      if (at === -INF) return { x: 0, y: 0, w: 1920 };
      return camTarget(prev, cur, c.lt, at);
    };
    function cardCam(k) { var cl = X.cells[k - 1]; return { x: cl.x + cw / 2 - 960, y: cl.y + chh / 2 - 540 - 6, w: 1060 }; }
    function camTarget(a, b, lt, at) { var e = ez(SINE)(clamp((lt - at) / 600, 0, 1)); return lerpCam(a, b, e); }
    X.pin = { x: 960, y: 40 };
  };

  /* ------------------------------------------------------------------ camera */
  function lerpCam(a, b, e) {
    var sa = Math.log(W / a.w), sb = Math.log(W / b.w), s = Math.exp(lerp(sa, sb, e));
    return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: W / s, r: lerp(a.r || 0, b.r || 0, e) };
  }
  var eS, eT, eIn, eExpo, eQ4, eQ4in;
  function easings() {
    eS = ez(SINE); eT = ez(TAIL); eIn = ez('cubic-bezier(.55,0,.8,.2)'); eExpo = ez('cubic-bezier(.87,0,.13,1)'); eQ4 = ez('outQuart'); eQ4in = ez('inQuart');
  }
  function bump(a, b, f, t) { return Math.pow(f * Math.max(a.w, b.w) / Math.sqrt(a.w * b.w), Math.sin(Math.PI * t)); }
  function rot2(x, y, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  /* camera of a transition at progress t (0..1): A = from camera, B = target camera */
  function trCam(tr, sp, A, B, t) {
    var type = tr.type, c;
    switch (type) {
      case 'glide': return lerpCam(A, B, eS(t));
      case 'string': return lerpCam(A, B, eT(t));
      case 'drop': if (tr.synth) return lerpCam(A, B, eT(t)); c = lerpCam(A, B, eT(t)); c.w *= bump(A, B, 2, t); return c;
      case 'arc': c = lerpCam(A, B, eS(t)); c.w *= bump(A, B, 2, t); return c;
      case 'pullout': c = lerpCam(A, B, eT(t)); c.w *= bump(A, B, 3, t); return c;
      case 'push': {
        var V = sp.viaW ? { x: sp.viaW[0], y: sp.viaW[1], w: 240, r: A.r || 0 } : { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, w: 240, r: A.r || 0 };
        return t < .5 ? lerpCam(A, V, eIn(t / .5)) : lerpCam(V, B, eT((t - .5) / .5));
      }
      case 'lens': {
        var Lc = { x: A.x, y: A.y, w: A.w / 6, r: A.r || 0 };
        return t < .5 ? lerpCam(A, Lc, eExpo(t / .5)) : lerpCam(Lc, B, eExpo((t - .5) / .5));
      }
      case 'sheet': return t < .42 ? { x: A.x, y: A.y, w: A.w, r: A.r || 0 } : { x: B.x, y: B.y, w: B.w, r: B.r || 0 };
      case 'whip': return lerpCam(A, B, eS(t));
      case 'roll': c = lerpCam(A, B, eS(t)); c.r += (sp.deg || 12) * Math.sin(Math.PI * t) * (sp.n % 2 ? 1 : -1); return c;
      case 'turn': return lerpCam(A, B, eS(t));
      case 'along': {
        var pts = [[A.x, A.y]].concat(sp.pathW || []).concat([[B.x, B.y]]), L = [0], k;
        for (k = 1; k < pts.length; k++) L[k] = L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        var tot = L[L.length - 1] || 1, d = eS(t) * tot;
        for (k = 1; k < pts.length - 1 && d > L[k]; k++);
        var sg = (d - L[k - 1]) / ((L[k] - L[k - 1]) || 1), cz = lerpCam(A, B, d / tot);
        cz.x = lerp(pts[k - 1][0], pts[k][0], clamp(sg, 0, 1)); cz.y = lerp(pts[k - 1][1], pts[k][1], clamp(sg, 0, 1)); return cz;
      }
    }
    return lerpCam(A, B, eS(t));
  }

  /* ------------------------------------------------------------------ deck */
  var SECT = [{ from: 1, to: 22, tone: '#E4DDCF', cols: 8 }, { from: 23, to: 31, tone: '#DCD8CC', cols: 5, wrot: -90 }, { from: 32, to: 35, tone: '#E2D9C6', cols: 4 }, { from: 36, to: 120, tone: '#E4DDCF', cols: 10 }];

  function layImg(src) { return IMG + (/\./.test(src) ? src : src + '.webp'); }
  function mkLayEl(parent, layerName, src, left, top, wl, rot, o, cover) {
    o = o || {};
    var e = mk('vx-lay ' + layerName, parent, 'left:' + f1(left) + 'px;top:' + f1(top) + 'px;width:' + f1(wl) + 'px;transform:translate(-50%,-50%) rotate(' + f1(rot) + 'deg);' + (o.op != null ? 'opacity:' + o.op + ';' : ''));
    // no CSS filters: shadow / blur come from baked variants (under -> 'sh', front or o.blur -> 'bl')
    var kind = layerName === 'under' ? 'sh' : (layerName === 'front' || o.blur) ? 'bl' : '';
    var im = mkImg(e, src, kind, LAZY && !o.eager && layerName !== 'main', function () { e.style.display = 'none'; });
    var nm = String(src).replace(/\.webp$/, ''); if (ASP[nm]) im.style.aspectRatio = String(ASP[nm]);
    if (o.auto) e.setAttribute('data-auto', '1');
    if (cover) e.setAttribute('data-cover', '1');
    return e;
  }

  function create(opts) {
    var stage = document.getElementById('stage'), slides = opts.slides, byN = {};
    IMG = opts.img || 'assets/img/';
    if (opts.asp) for (var an0 in opts.asp) ASP[an0] = opts.asp[an0];   // opt-in: natural w/h of the deck's own pieces
    if (opts.nov) opts.nov.forEach(function (nm) { NOV[nm] = 1; });
    var seamless = !!opts.seamless, sections = opts.sections || SECT;
    var KAH = { url: 'https://kahoot.it', pin: '' };
    var deck = { slides: slides, KAH: KAH, seamless: seamless, hint: opts.hint };
    easings();
    var saved = null; try { saved = localStorage.getItem('seq.kahootUrl'); } catch (e) { saved = null; }
    KAH.url = qs.get('kahoot') || saved || opts.kahootUrl || KAH.url;
    // positions (a section may be rotated about its centre: wrot)
    var y = 0, DX = 2400, DY = 1500, maxX = 0;
    sections.forEach(function (sc) {
      var n = sc.to - sc.from + 1, rows = Math.ceil(n / sc.cols), minx = 1e9, maxx = -1e9, pts = [], wr = sc.wrot || 0;
      for (var k = 0; k < n; k++) {
        var r = Math.floor(k / sc.cols), c = k % sc.cols; if (r % 2) c = sc.cols - 1 - c;
        var lx = 1500 + c * DX, ly = y + 900 + r * DY; pts.push([lx, ly]); minx = Math.min(minx, lx); maxx = Math.max(maxx, lx);
      }
      var ext = wr ? (maxx - minx) : (rows - 1) * DY, lcx = (minx + maxx) / 2, lcy = y + 900 + (rows - 1) * DY / 2, ncy = y + 900 + ext / 2;
      for (k = 0; k < n; k++) {
        var o = rot2(pts[k][0] - lcx, pts[k][1] - lcy, wr);
        byN[sc.from + k] = { cx: lcx + o[0], cy: ncy + o[1], wrot: wr }; maxX = Math.max(maxX, lcx + o[0]);
      }
      y += ext + DY + 900;
    });
    var worldW = maxX + 3000, worldH = y + 1500;
    // DOM: cam wrapper > under | main rig | props | front | screen fx
    var cam = mk('vx-cam', stage, '');
    var Lu = mk('vx-L', cam, ''), rig = mk('vx-rig', cam, ''), Lp = mk('vx-L', cam, ''), Lf = mk('vx-L', cam, '');
    mk('vx-under', Lu, 'width:' + Math.round(.6 * worldW + 12000) + 'px;height:' + Math.round(.6 * worldH + 12000) + 'px');
    var fxo = mk('vx-fxo', cam, ''), lensEl = mk('', fxo, 'display:none', null, 'img'), sheetEl = mk('', fxo, 'display:none', null, 'img');
    if (!opts.noFx) {   // opt-in noFx: the lens / sheet transition images are never created or loaded
      lensEl.src = layImg('magnifier'); lensEl.decoding = 'async'; lensEl.style.webkitMaskImage = lensEl.style.maskImage = 'radial-gradient(ellipse 27% 27% at 34.5% 34.5%, transparent 98%, #000 100%)';
      sheetEl.src = layImg('paper-sheet');
    }
    var desk = mk('vx-desk', rig, 'width:' + worldW + 'px;height:' + worldH + 'px');
    var X = [];
    slides.forEach(function (sp, i) {
      var pos = byN[sp.n]; sp.pos = pos; var wr = pos.wrot || 0; sp.wrot = wr;
      var x = new SlideX(deck, sp, i); X[i] = x; sp.X = x;
      x.g = mk('vx-g', desk, 'left:' + (pos.cx - W / 2) + 'px;top:' + (pos.cy - H / 2) + 'px;display:none' + (wr ? ';transform:rotate(' + wr + 'deg)' : ''));
      x.gu = mk('vx-LG', Lu, 'display:none'); x.gp = mk('vx-LG', Lp, 'display:none'); x.gf = mk('vx-LG', Lf, 'display:none');
      x.nb = sp.beats || 0;
      TYPES[sp.type](x, sp);
      x.nb = Math.max(x.nb, sp.beats || 0);
      var shots = sp.cam ? sp.cam.slice() : [];
      if (!shots.length || shots[0].beat != null) shots.unshift({ x: 0, y: 0, w: W });
      sp.shots = shots.map(function (s, j) {
        var o = rot2(s.x || 0, s.y || 0, wr);
        return { x: pos.cx + o[0], y: pos.cy + o[1], w: s.w || W, r: s.r != null ? s.r : -wr, beat: s.beat || 0, delay: s.delay || 0, dur: s.dur == null ? 1000 : s.dur, ease: s.ease || SINE };
      });
      sp.shots[0].beat = 0;
      sp.final = sp.shots[sp.shots.length - 1];
      var et = sp.enter || 'cut'; if (et === 'cut' && seamless) et = 'glide'; if (!(et in DUR)) et = 'glide';
      if (opts.noFx && (et === 'lens' || et === 'sheet')) et = 'glide';
      if (i === 0 && et !== 'drop') et = 'cut';
      sp.et = et; sp.enterMs = DUR[et]; sp.D = sp.enterMs ? sp.enterMs + 100 : 0;
      var e0 = 0; sp.shots.forEach(function (s, j) { if (j && s.beat === 0) e0 = Math.max(e0, s.delay + s.dur); });
      sp.E = sp.D + e0;
    });
    // via / path in world coordinates
    slides.forEach(function (sp, i) {
      var prev = slides[i - 1], B = sp.shots[0];
      if (sp.via && prev) {
        var c = prev.final, o = rot2((sp.via[0] - 960) * c.w / W, (sp.via[1] - 540) * c.w / W, -(c.r || 0));
        sp.viaW = [c.x + o[0], c.y + o[1]];
      }
      if (sp.path) sp.pathW = sp.path.map(function (q) { var o = rot2((q[0] - 960) * B.w / W, (q[1] - 540) * B.w / W, sp.wrot); return [sp.pos.cx + o[0], sp.pos.cy + o[1]]; });
    });
    // string threads between consecutive cards (enter:'string')
    slides.forEach(function (sp, i) {
      var x = X[i], prev = slides[i - 1];
      if (sp.et !== 'string' || !prev || !prev.X.pin || !x.pin || prev.wrot || sp.wrot) return;
      var a = { x: prev.pos.cx - W / 2 + prev.X.pin.x, y: prev.pos.cy - H / 2 + prev.X.pin.y }, b = x.pin, gx = sp.pos.cx - W / 2, gy = sp.pos.cy - H / 2;
      var sv = svgBox(desk, 'left:' + gx + 'px;top:' + gy + 'px;width:1920px;height:1080px;display:none', '0 0 1920 1080'), p = mkS('path', { d: sagPath(a.x - gx, a.y - gy, b.x, b.y, 140), 'class': 'vx-thread' }, sv);
      desk.insertBefore(sv, desk.firstChild); x.th = sv;   // drawn UNDER both cards: the string ends at the pins, never crosses card content
      p.setAttribute('pathLength', 1); p.style.strokeDasharray = '1 1.01'; p.style.strokeDashoffset = 1;
      x.on(function (c) { var q = c.pr(80, 1000, 'cubic-bezier(.4,0,.3,1)'); ss(p, 'strokeDashoffset', q <= 0 ? '1' : String(f1(1 - q))); ss(p, 'visibility', c.lt + c.D >= 80 ? 'visible' : 'hidden'); });
      x.pinAt(x.g, b.x, b.y).style.zIndex = 6;
      if (x.mainCard) {
        var rot = parseFloat(x.mainCard.style.transform.replace(/[^\d.\-]/g, ' ').trim().split(' ')[0]) || 0, mc = x.mainCard;
        x.on(function (c) { var e = c.pr(150, 550, 'outQuart'); ss(mc, 'transform', 'translate(' + f1(-760 * (1 - e)) + 'px,' + f1(-120 * (1 - e)) + 'px) rotate(' + f1(rot + 12 * (1 - e)) + 'deg)'); ss(mc, 'visibility', c.lt + c.D >= 150 ? 'visible' : 'hidden'); });
      }
    });
    // ---- layers: X.lay items, slide bg/layers, automatic collage / props / front along every segment
    function restToLayer(x, L) {
      var c0 = x.sp.shots[0], p = PD[L.layer], zp = Math.pow(W / c0.w, p), r = c0.r || 0, o = rot2(L.sx - 960, L.sy - 540, -r);
      return { X: p * c0.x + o[0] / zp, Y: p * c0.y + o[1] / zp, w: L.w / zp, rot: L.rot - r, zp: zp };
    }
    function layParent(x, layer) { return layer === 'under' ? x.gu : layer === 'props' ? x.gp : layer === 'front' ? x.gf : x.g; }
    function realize(x, L) {
      var o = L.o || {}, el, cover = L.layer !== 'under', tb;
      if (L.layer === 'main') { el = mkLayEl(x.g, 'main', L.src, L.sx, L.sy, L.w, L.rot, o, true); tb = 'translate(-50%,-50%) rotate(' + f1(L.rot) + 'deg)'; }
      else { var q = restToLayer(x, L); el = mkLayEl(layParent(x, L.layer), L.layer, L.src, q.X, q.Y, q.w, q.rot, o, cover); tb = 'translate(-50%,-50%) rotate(' + f1(q.rot) + 'deg)'; el._zp = q.zp; }
      if (L.layer === 'under' && o.op == null) el.style.opacity = '.7';
      var zp = el._zp || 1, an = o.anim, bk = o.beat != null ? o.beat : 1;
      if (an === 'drop') {
        el.style.visibility = 'hidden';
        x.on(function (c) {
          var t = c.lt - c.B[bk]; if (!(t >= 0)) { ss(el, 'visibility', 'hidden'); return; }
          t = Math.floor(t / Q + 1e-9) * Q; var yy = 0;
          if (t < 500) yy = -(1 - ez('inQuad')(t / 500)) * 1100 / zp; else if (t < 760) yy = -Math.sin(Math.PI * (t - 500) / 260) * 70 / zp;
          ss(el, 'visibility', 'visible'); ss(el, 'transform', 'translate(-50%,calc(-50% + ' + f1(yy) + 'px)) ' + tb.replace('translate(-50%,-50%) ', ''));
        });
        x.dur(bk, 1000);
      } else if (an === 'bounce') {
        x.live = true; var seg = [], tot = 0, k; for (k = 0; k < 5; k++) { seg[k] = Math.pow(.72, k); tot += seg[k]; }
        x.on(function (c) {
          var t0 = c.B[bk] < INF ? c.B[bk] : 0, t = c.settled ? 0 : Math.max(0, c.lt - t0); t = Math.floor(t / Q + 1e-9) * Q; t = (t % 2400) / 2400 * tot;
          var yy = 0, acc = 0; for (var j = 0; j < 5; j++) { if (t < acc + seg[j]) { var u = (t - acc) / seg[j]; yy = -Math.pow(.55, j) * 4 * u * (1 - u) * 300 / zp; break; } acc += seg[j]; }
          ss(el, 'transform', 'translate(-50%,calc(-50% + ' + f1(yy) + 'px)) ' + tb.replace('translate(-50%,-50%) ', ''));
        });
      } else if (an === 'topple') {
        el.style.transformOrigin = '50% 100%';
        x.on(function (c) {
          var t = c.lt - c.B[bk], a = 0; if (t >= 0) { t = Math.floor(t / Q + 1e-9) * Q; a = 80 * ez('inQuad')(clamp(t / 700, 0, 1)); }
          ss(el, 'transform', 'translate(-50%,-50%) rotate(' + f1(parseFloat(tb.match(/rotate\(([^d]+)deg/)[1]) + a) + 'deg)');
        });
        x.dur(bk, 1100);
      }
      return el;
    }
    var edgeSpots = [[70, 70], [1850, 70], [60, 1030], [1860, 1030]];
    slides.forEach(function (sp, i) {
      var x = X[i], r = rnd(7000 + sp.n * 61), k;
      (sp.layers || []).forEach(function (l) { x.lay(l.layer, l.src, l.sx, l.sy, l.w, l.rot, { anim: l.anim, beat: l.beat, blur: l.blur, op: l.op }); });
      // collage under the cards: <= MAXLAY under + front pieces in total (fewer, larger pieces), deterministic
      var budget = (sp.maxlay || MAXLAY) - 1 - (sp.bg || []).length - (sp.layers || []).filter(function (l) { return l.layer === 'under' || l.layer === 'front'; }).length;
      var cells = [[300, 240], [1620, 240], [960, 540], [300, 840], [1620, 840], [960, 200], [960, 880]], nloc = opts.noCollage ? 0 : Math.min(4 + Math.floor(r() * 2), Math.max(2, budget - 3));
      for (k = 0; k < nloc; k++) {
        var cc = cells[k], L = { layer: 'under', src: POOL[Math.floor(r() * POOL.length)], sx: cc[0] + (r() - .5) * 360, sy: cc[1] + (r() - .5) * 260, w: 1150 + r() * 650, rot: (r() - .5) * 30, o: { op: f1(.6 + r() * .2) } };
        realize(x, L);
      }
      (sp.bg || []).forEach(function (b) { realize(x, { layer: 'under', src: b.src, sx: b.sx, sy: b.sy, w: b.w, rot: b.rot || 0, o: { op: .85 } }); });
      // gap items along the path to the next slide
      var nx = slides[i + 1];
      if (nx && !opts.noCollage) {
        var A = sp.final, Bc = nx.shots[0], dist = Math.hypot(Bc.x - A.x, Bc.y - A.y), n = clamp(Math.round(dist * .6 / 330), 3, Math.max(3, budget - nloc));
        for (k = 0; k < n; k++) {
          var f = (k + .5) / n, cx = lerp(A.x, Bc.x, f), cy = lerp(A.y, Bc.y, f);
          mkLayEl(x.gu, 'under', POOL[Math.floor(r() * POOL.length)], .6 * cx + (r() - .5) * 1500, .6 * cy + (r() - .5) * 1000, 1700 + r() * 800, (r() - .5) * 36, { op: f1(.6 + r() * .2) }, false);
        }
        var ff = .4 + r() * .2, fx0 = lerp(A.x, Bc.x, ff), fy0 = lerp(A.y, Bc.y, ff);
        mkLayEl(x.gf, 'front', FRONTS[Math.floor(r() * 2)], 1.8 * fx0 + (r() - .5) * 500, 1.8 * fy0 + (r() - .5) * 500, 1000 + r() * 400, (r() - .5) * 50, { blur: 8, auto: 1 }, true);
        for (k = 0; k < 2; k++) { var fp = .44 + r() * .12; mkLayEl(x.gp, 'props', PROPS[Math.floor(r() * 2)], 1.2 * lerp(A.x, Bc.x, fp) + (r() - .5) * 500, 1.2 * lerp(A.y, Bc.y, fp) + (r() - .5) * 400, 160 + r() * 120, (r() - .5) * 90, { auto: 1 }, true); }
      }
      // one prop at a frame corner of the rest frame
      if (!sp.noProps && !opts.noCollage) {
        var e0 = Math.floor(r() * 4), eL = { layer: 'props', src: PROPS[Math.floor(r() * 2)], sx: 0, sy: 0, w: 120 + r() * 60, rot: (r() - .5) * 120, o: { eager: true } };
        eL.sx = edgeSpots[e0][0]; eL.sy = edgeSpots[e0][1];
        var eEl = realize(x, eL);
        x.edge = { el: eEl, n: 4, first: e0, place: function (k) { var sp0 = edgeSpots[(e0 + k) % 4], q = restToLayer(x, { layer: 'props', sx: sp0[0], sy: sp0[1], w: eL.w, rot: eL.rot }); eEl.style.left = f1(q.X) + 'px'; eEl.style.top = f1(q.Y) + 'px'; eEl.style.display = ''; } };
      }
      x.lays.forEach(function (L) { realize(x, L); });
    });
    // schedule (capture timeline)
    var total = 0;
    slides.forEach(function (sp, i) {
      var x = X[i], t = sp.E + (sp.first || 900); sp.capB = [0];
      for (var k = 1; k <= x.nb; k++) { sp.capB[k] = t; t += (x.beatDur[k] || sp.beatMs || 1500) + (sp.pause || 600); }
      if (!x.nb) t = sp.E;
      sp.hold = sp.hold || (x.nb ? 700 : 2600);
      sp.total = Math.round(t - (x.nb ? (sp.pause || 600) : 0) + sp.hold);
      sp.S = total; total += sp.total;
    });
    deck.total = total; deck.X = X; deck.byN = {}; slides.forEach(function (s) { deck.byN[s.n] = s; });
    return start(deck, stage, { cam: cam, layers: [[Lu, .6], [rig, 1], [Lp, 1.2], [Lf, 1.8]], lens: lensEl, sheet: sheetEl });
  }

  function start(deck, stage, R) {
    var slides = deck.slides, KAH = deck.KAH, vis = '', INFB = 12;
    function mkCtx() {
      var c = { lt: 0, B: [0], now: 0, t0: 0, settled: false, D: 0 };
      c.p = function (s, d, e) { var t = c.lt - s; if (!(t >= 0)) return 0; t = Math.floor(t / Q + 1e-9) * Q; var p = d > 0 ? Math.min(1, t / d) : 1; return e ? ez(e)(p) : p; };
      c.pr = function (s, d, e) { var t = c.lt + c.D - s; if (!(t >= 0)) return 0; t = Math.floor(t / Q + 1e-9) * Q; var p = d > 0 ? Math.min(1, t / d) : 1; return e ? ez(e)(p) : p; };
      return c;
    }
    var ctx = mkCtx(), cr = mkCtx(), scratch = [0];
    var reel = MX.reel({ stage: '#stage', w: W, h: H, duration: Math.max(1000, deck.total), fps: 60, loop: false, ui: false, autoplay: false });
    function setCam(c) {
      var z = W / c.w, r = f1(c.r || 0);
      for (var k = 0; k < R.layers.length; k++) {
        var p = R.layers[k][1], zp = Math.round(Math.pow(z, p) * 100000) / 100000;
        ss(R.layers[k][0], 'transform', 'translate(960px,540px) rotate(' + r + 'deg) scale(' + zp + ') translate(' + f1(-p * c.x) + 'px,' + f1(-p * c.y) + 'px)');
      }
      deck.camNow = c;
    }
    function camAt(sp, lt, B, D) {
      var sh = sp.shots, cur = { x: sh[0].x, y: sh[0].y, w: sh[0].w, r: sh[0].r };
      for (var i = 1; i < sh.length; i++) {
        var s = (sh[i].beat === 0 ? D : B[sh[i].beat]) + sh[i].delay; if (!(lt >= s)) break;
        var p = sh[i].dur > 0 ? clamp((lt - s) / sh[i].dur, 0, 1) : 1;
        cur = lerpCam(sh[i - 1], sh[i], ez(sh[i].ease)(p));
      }
      return cur;
    }
    var sB = [0]; for (var q0 = 1; q0 < 30; q0++) sB[q0] = -5e5;
    var sctx = mkCtx(); sctx.lt = 1e6; sctx.B = sB; sctx.settled = true;
    function endCam(sp) {
      var X = sp.X, c;
      if (X.camFn) { var f = X.focus; c = X.camFn(sctx); return c; }
      c = sp.final; return { x: c.x, y: c.y, w: c.w, r: c.r };
    }
    deck.endCam = endCam;
    function synthDrop(sp) { var b = sp.shots[0]; return { x: b.x, y: b.y, w: b.w * 2.2, r: -6 }; }
    var firstCam = function (sp) { var b = sp.shots[0]; return { x: b.x, y: b.y, w: b.w, r: b.r }; };
    function groupsOn(k, on) {   // only mounted groups cost layout / paint: everything else is display:none
      var x = slides[k].X, v = on ? '' : 'none'; ss(x.g, 'display', v); ss(x.gu, 'display', v); ss(x.gp, 'display', v); ss(x.gf, 'display', v); if (x.th) ss(x.th, 'display', v);
      if (on && LAZY && WAKE) wake(x);
    }
    var WAKE = true;   // false while runLate / fixProps cycle through every slide (must not load all images)
    function fx(tr, t, sp) {
      var lens = R.lens, sheet = R.sheet, on = tr && t < 1 ? tr.type : '';
      if (on === 'lens') {
        var tq = Math.floor(t * tr.ms / Q) * Q / tr.ms;
        var sz = 900 * Math.exp(Math.log(4.8) * eExpo(clamp((tq - .2) / .4, 0, 1))), ex = lerp(2400, 0, eQ4(clamp(tq / .28, 0, 1)));
        ss(lens, 'display', tq < .62 ? 'block' : 'none'); ss(lens, 'width', f1(sz) + 'px');
        ss(lens, 'left', f1(960 + ex - .345 * sz) + 'px'); ss(lens, 'top', f1(540 - .345 * sz) + 'px');
      } else ss(lens, 'display', 'none');
      if (on === 'sheet') {
        var ts = Math.floor(t * tr.ms / Q) * Q / tr.ms, x;
        if (ts < .3) x = lerp(3400, 0, eQ4(ts / .3)); else if (ts < .55) x = 0; else x = lerp(0, -3400, eQ4in(clamp((ts - .55) / .3, 0, 1)));
        ss(sheet, 'display', ts < .88 ? 'block' : 'none'); ss(sheet, 'width', '3000px'); ss(sheet, 'left', f1(960 + x - 1500) + 'px'); ss(sheet, 'top', '-1470px');
      } else ss(sheet, 'display', 'none');
    }
    /* tr = {type, ms, t (elapsed), from, to, prevI, all, synth}; D = element delay after the transition */
    function drawSlide(i, lt, B, tr, settled, now, t0, D) {
      var sp = slides[i], X = sp.X, j, k;
      var trOn = tr && tr.t < tr.ms + 60, key = i + '|' + (trOn ? (tr.all ? 'all' : tr.prevI) : -1);
      if (vis !== key) {
        for (k = 0; k < slides.length; k++) groupsOn(k, k === i || (trOn && (tr.all || k === tr.prevI)));
        if (LAZY && WAKE) { if (i + 1 < slides.length) wake(slides[i + 1].X); if (i > 0) wake(slides[i - 1].X); }   // prefetch both neighbours
        vis = key;
      }
      D = settled ? 0 : (D || 0);
      cr.lt = lt; cr.B = B; cr.settled = settled; cr.D = 0; cr.now = now; cr.t0 = t0;
      ctx.D = D; ctx.lt = settled ? lt : lt - D; ctx.settled = settled; ctx.now = now; ctx.t0 = t0 + D;
      var sb = scratch; sb.length = Math.max(B.length, 14);
      for (k = 0; k < sb.length; k++) { var bv = B[k]; sb[k] = bv === undefined ? INF : (bv > -1e5 && bv < 1e9 ? bv - D : bv); }
      ctx.B = sb;
      var a = X.anims; for (j = 0; j < a.length; j++) a[j](ctx);
      if (trOn && tr.prevI >= 0 && !tr.all) {   // previous slide frozen in its final state
        var pX = slides[tr.prevI].X, pb = [0]; for (k = 1; k <= pX.nb; k++) pb[k] = -5e5;
        var sv = [ctx.lt, ctx.B, ctx.settled, ctx.D]; ctx.lt = 1e6; ctx.B = pb; ctx.settled = true; ctx.D = 0;
        var pa = pX.anims; for (j = 0; j < pa.length; j++) pa[j](ctx);
        ctx.lt = sv[0]; ctx.B = sv[1]; ctx.settled = sv[2]; ctx.D = sv[3];
      }
      var c;
      if (tr && tr.ms > 0 && tr.t < tr.ms) {
        var t = clamp(tr.t / tr.ms, 0, 1), Bc = tr.to || firstCam(sp);
        c = trCam(tr, sp, tr.from, Bc, t); fx(tr, t, sp);
      } else {
        fx(null, 1, sp);
        c = settled ? (X.camFn ? X.camFn(sctx) : endCam(sp)) : (X.camFn ? X.camFn(cr) : camAt(sp, lt, B, D));
      }
      setCam(c);
    }
    function trFor(i, ms, t, prevI) {   // capture transition descriptor
      var sp = slides[i];
      if (!(sp.enterMs > 0)) return null;
      var prev = i > 0 ? slides[i - 1] : null;
      return { type: sp.et, ms: sp.enterMs, t: t, from: prev ? endCam(prev) : synthDrop(sp), prevI: prev ? i - 1 : -1, synth: !prev };
    }
    /* ---------- capture timeline: pure in ms */
    function drawCapture(ms) {
      var i = 0; while (i < slides.length - 1 && ms >= slides[i].S + slides[i].total) i++;
      var sp = slides[i];
      drawSlide(i, ms - sp.S, sp.capB, trFor(i, 0, ms - sp.S), false, 0, 0, sp.D);
      updateUI(i);
    }
    var seekMode = CAP;
    reel.on(function (ms) { if (seekMode) drawCapture(ms); });
    var origSeek = MX.seek; MX.seek = function (ms) { seekMode = true; origSeek(ms); };
    MX.deck = deck;
    if (CAP) { MX.ready.then(function () { runLate(); drawCapture(0); }); return deck; }

    /* ---------- interactive */
    var S = { i: 0, enterAt: 0, B: [0], fired: 0, prev: -1, settled: false, last: 0, tr: null, D: 0, act: 0 };
    var ui = mk('vx-ui', document.body, ''), notes = mk('vx-notes', document.body, ''), hint = mk('vx-hintbar', document.body, '', deck.hint || '→ далее · ← назад · N заметки · F экран · R заново');
    setTimeout(function () { hint.style.opacity = 0; }, 5000);
    function idxOf(n) { for (var i = 0; i < slides.length; i++) if (slides[i].n === n) return i; return 0; }
    function updateUI(i) {
      var sp = slides[i]; if (!ui) return; st(ui, sp.n + ' / ' + slides.length);
    }
    function label() {
      var sp = slides[S.i]; st(ui, sp.n + ' / ' + slides.length + (sp.X.nb ? '  ·  ' + Math.min(S.fired + (S.fired < sp.X.nb ? 1 : 0), sp.X.nb) + '/' + sp.X.nb : ''));
      notes.innerHTML = '<b>' + sp.n + ' · ' + esc(sp.title || '') + '</b>' + (sp.say ? '<p class="say">' + esc(sp.say) + '</p>' : '') + (sp.notes ? '<p>' + esc(sp.notes).replace(/\n/g, '<br>') + '</p>' : '');
      if (history.replaceState) history.replaceState(null, '', '#' + sp.n);
    }
    /* how: 'fwd' = the slide's own enter, 'back' = 0.6 s glide to the final state, 'jump' = arc, null = no transition */
    function go(n, settled, from, how) {
      var i = idxOf(n), sp = slides[i], now = performance.now(), nb = sp.X.nb, oldI = S.i, cam0 = deck.camNow;
      S.i = i; S.settled = !!settled; S.prev = settled ? -1 : (from != null ? idxOf(from) : -1);
      S.enterAt = settled ? now - 1e6 : now; S.B = [0]; S.fired = settled ? nb : 0; S.tr = null; S.D = 0;
      for (var k = 1; k <= Math.max(nb, 12); k++) S.B[k] = settled && k <= nb ? -5e5 : INF;
      if (sp.X.focus) sp.X.focus.length = 0;
      if (sp.X.kahoot) refreshKahoot(sp.X);
      if (cam0 && how) {
        if (how === 'back') S.tr = { type: 'glide', ms: 600, t0: now, t: 0, from: cam0, to: endCam(sp), prevI: oldI };
        else if (how === 'jump') S.tr = { type: 'arc', ms: DUR.arc, t0: now, t: 0, from: cam0, to: settled ? endCam(sp) : null, prevI: oldI, all: Math.abs(i - oldI) <= 36 && i !== oldI };   // long jumps (End / B over the 85-slide bank) mount only the two end slides, not the whole desk
        else if (how === 'fwd' && sp.enterMs > 0) { S.tr = { type: sp.et, ms: sp.enterMs, t0: now, t: 0, from: cam0, prevI: oldI }; S.D = sp.D; }
      } else if (!cam0 && !settled && sp.enterMs > 0 && i === 0) { S.tr = { type: sp.et, ms: sp.enterMs, t0: now, t: 0, from: synthDrop(sp), prevI: -1, synth: true }; S.D = sp.D; }
      label(); S.dirty = now; S.act = now;
    }
    function nextN(n) { return n >= slides[slides.length - 1].n ? 0 : n + 1; }
    function prevN(n) { return n === 32 ? 31 : n <= 1 ? 1 : n - 1; }
    function next() {
      var sp = slides[S.i], now = performance.now(), lt = now - S.enterAt;
      if (S.fired < sp.X.nb) { S.fired++; S.B[S.fired] = lt; S.act = now; label(); return; }
      var n = nextN(sp.n); if (n) go(n, false, sp.n, 'fwd');
    }
    function prev() { go(prevN(slides[S.i].n), true, null, 'back'); }
    function frame(now) {
      if (S.tr) { S.tr.t = now - S.tr.t0; if (S.tr.t > S.tr.ms + 80) S.tr = null; }
      // idle: nothing is moving (no transition, no live slide, every animation of the last click has finished) -> write no styles at all
      if (S.tr || slides[S.i].X.live || now - S.act < (S.settled ? 400 : 9000 + S.D)) drawSlide(S.i, now - S.enterAt, S.B, S.tr, S.settled, now, S.enterAt, S.D);
      requestAnimationFrame(frame);
    }
    /* kahoot link / PIN */
    function shortUrl(u) { return u.replace(/^https?:\/\//, '').replace(/\/$/, '').replace(/^www\./, ''); }
    function refreshKahoot(X) {
      var k = X.kahoot; if (!k) return;   // decks without the Kahoot slide (physics7)
      var u = KAH.url, s = shortUrl(u); k.addr.textContent = s.length > 25 ? s.slice(0, 24) + '…' : s;
      k.pin.textContent = KAH.pin || '';
      k.pin.parentNode.classList.toggle('set', !!KAH.pin);
      try {
        var qr = qrcode(0, 'M'); qr.addData(u); qr.make(); var n = qr.getModuleCount(), Z = 4, N = n + 2 * Z, d = '';
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + Z) + ',' + (r + Z) + 'h1v1h-1z';
        k.host.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 ' + N + ' ' + N + '" shape-rendering="crispEdges" width="100%" height="100%"><rect width="' + N + '" height="' + N + '" fill="' + C.paper + '"/><path d="' + d + '" fill="' + C.ink + '"/></svg>';
      } catch (e) { k.host.textContent = 'QR?'; }
    }
    deck.refreshKahoot = function () { refreshKahoot(slides[idxOf(31)].X); };
    function fixProps() {   // edge props go to the frame corner that keeps >= 40 px away from every text / cover of the rest frame
      slides.forEach(function (sp, i) {
        var x = sp.X; if (!x.edge) return;
        var Bf = [0]; for (var k = 1; k <= Math.max(x.nb, 1); k++) Bf[k] = -5e5;
        drawSlide(i, 1e6, Bf, null, true, 0, 0, 0); setCam(firstCam(sp));
        var rects = [], rg = document.createRange(), wk = document.createTreeWalker(x.g, NodeFilter.SHOW_TEXT);
        for (var n; (n = wk.nextNode());) { if (!n.nodeValue.trim()) continue; rg.selectNodeContents(n); var r = rg.getBoundingClientRect(); if (r.width > 1) rects.push(r); }
        x.g.querySelectorAll('[data-cover]').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width > 1) rects.push(r); });
        var ok = false;
        for (k = 0; k < 4 && !ok; k++) {
          x.edge.place(k); var pr = x.edge.el.getBoundingClientRect(); ok = true;
          rects.forEach(function (r) { if (!(pr.left > r.right + 40 || pr.right < r.left - 40 || pr.top > r.bottom + 40 || pr.bottom < r.top - 40)) ok = false; });
        }
        if (!ok) x.edge.el.style.display = 'none';
      });
      slides.forEach(function (sp, i) {   // collage front / prop pieces never overlap a card, plate, option or text (rest and final camera)
        var x = sp.X, pcs = [].slice.call(x.gp.querySelectorAll('[data-auto]')).concat([].slice.call(x.gf.querySelectorAll('[data-auto]')));
        if (!pcs.length) return;
        var Bf = [0]; for (var k = 1; k <= Math.max(x.nb, 1); k++) Bf[k] = -5e5;
        [firstCam(sp), endCam(sp)].forEach(function (cam) {
          drawSlide(i, 1e6, Bf, null, true, 0, 0, 0); setCam(cam);
          var rects = [], rg = document.createRange(), wk = document.createTreeWalker(x.g, NodeFilter.SHOW_TEXT);
          for (var n; (n = wk.nextNode());) { if (!n.nodeValue.trim()) continue; rg.selectNodeContents(n); var r = rg.getBoundingClientRect(); if (r.width > 1) rects.push(r); }
          x.g.querySelectorAll('.vx-card, .vx-plate, .vx-opt, .vx-ask, .vx-tile, .vx-sticky, .vx-sticker, .vx-clip, .vx-stamp').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width > 1) rects.push(r); });
          pcs.forEach(function (e) {
            if (e.style.display === 'none') return;
            var pr = (e.querySelector('img') || e).getBoundingClientRect();
            rects.forEach(function (r) { if (!(pr.left > r.right + 16 || pr.right < r.left - 16 || pr.top > r.bottom + 16 || pr.bottom < r.top - 16)) e.style.display = 'none'; });
          });
        });
      });
      vis = '';
    }
    function runLate() { WAKE = false; slides.forEach(function (sp, i) { groupsOn(i, true); sp.X.late.forEach(function (f) { f(); }); groupsOn(i, false); }); refreshKahoot(slides[idxOf(31)].X); fixProps(); WAKE = true; }
    function setKahootUrl(u) { KAH.url = u; try { localStorage.setItem('seq.kahootUrl', u); } catch (e) { } refreshKahoot(slides[idxOf(31)].X); }
    /* in-page dialog (prompt() is refused in sandboxed iframes) */
    var dlgOpen = false;
    function askText(title, value, cb) {
      var ov = mk('vx-dlg', document.body, ''), card = mk('vx-dlg-card', ov, ''), h = mk('vx-dlg-h', card, '', esc(title)), inp = mk('vx-dlg-in', card, '', null, 'input');
      var row = mk('vx-dlg-row', card, ''), ok = mk('vx-dlg-btn ok', row, '', 'Готово', 'button'), no = mk('vx-dlg-btn', row, '', 'Отмена', 'button');
      inp.type = 'text'; inp.value = value || ''; dlgOpen = true;
      function close(v) { if (!dlgOpen) return; dlgOpen = false; ov.remove(); if (v != null) cb(v); }
      ok.onclick = function () { close(inp.value); }; no.onclick = function () { close(null); };
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); close(inp.value); } else if (e.key === 'Escape') { e.preventDefault(); close(null); } });
      ov.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') close(null); });
      ['click', 'touchstart', 'touchend'].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); }); });
      inp.focus(); inp.select();
    }
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (dlgOpen) return;
      var K = e.key, used = true, sp = slides[S.i], on31 = sp.n === 31, on33 = sp.n === 33;
      if (K === 'ArrowRight' || K === ' ' || K === 'PageDown' || K === 'Enter' || K === 'ArrowDown') next();
      else if (K === 'ArrowLeft' || K === 'PageUp' || K === 'Backspace' || K === 'ArrowUp') prev();
      else if (K === 'Home') go(1, false, null, 'jump');
      else if (K === 'End') go(slides[slides.length - 1].n, true, null, 'jump');
      else if ((K === 'b' || K === 'B') && deck.byN[36]) go(36, false, null, 'jump');   // task bank
      else if (K === 'f' || K === 'F') { try { var fsP = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (fsP && fsP.catch) fsP.catch(function () {}); } catch (er) {} }
      else if (K === 'n' || K === 'N') notes.classList.toggle('on');
      else if (K === 'r' || K === 'R') go(sp.n, false, null, null);
      else if ((K === 'k' || K === 'K') && on31) { askText('Ссылка на игру Kahoot', KAH.url, function (u) { if (u && u.trim()) setKahootUrl(u.trim()); }); }
      else if ((K === 'p' || K === 'P') && on31) { askText('PIN игры Kahoot', KAH.pin, function (p) { KAH.pin = (p || '').trim(); refreshKahoot(sp.X); }); }
      else if (on33 && /^[0-9]$/.test(K)) { sp.X.focus.push({ at: performance.now() - S.enterAt, k: K === '0' ? 10 : +K }); S.act = performance.now(); }
      else if (on33 && K === 'Escape') { sp.X.focus.push({ at: performance.now() - S.enterAt, k: 0 }); S.act = performance.now(); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    var x0 = null;
    window.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    window.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) (dx < 0 ? next : prev)(); });
    window.addEventListener('click', function (e) { if (e.target === document.documentElement || e.target === document.body || stage.contains(e.target)) next(); });
    window.addEventListener('hashchange', function () { var h = parseInt(location.hash.slice(1), 10); if (h > 0 && h !== slides[S.i].n && deck.byN[h]) go(h, false, null, 'jump'); });
    MX.ready.then(function () {
      runLate();
      var h = parseInt(location.hash.slice(1), 10); go(h > 0 && deck.byN[h] ? h : 1, false);
      requestAnimationFrame(frame);
    });
    deck.go = go; deck.next = next; deck.prev = prev; deck.state = S;
    return deck;
  }

  /* helpers for slide types that live outside this file (physics7/phys-types.js) */
  global.VoxDeck = { create: create, TYPES: TYPES, C: C, H: { mk: mk, mkS: mkS, svgBox: svgBox, ss: ss, st: st, f1: f1, clamp: clamp, lerp: lerp, esc: esc, nl: nl, mkImg: mkImg, rnd: rnd, ellipsePath: ellipsePath, ellFit: ellFit, sagPath: sagPath, torn: torn, timer: timer, buildRows: buildRows, XP: XP, Q: Q, W: W, H: H, ADV: ADV, INF: INF, ez: ez, LAZY: LAZY } };
})(window);
