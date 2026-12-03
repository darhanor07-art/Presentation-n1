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
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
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
  function ellipsePath(cx, cy, rx, ry, seed) {
    var r = rnd(seed), a0 = -2.5 + (r() - .5) * .3, sweep = Math.PI * 2 + .5, n = 72, d = '', i;
    var wob = [r() * 6, r() * 6, r() * 6];
    for (i = 0; i <= n; i++) {
      var t = i / n, a = a0 + t * sweep, k = 0.965 + .085 * t + .012 * Math.sin(a * 3 + wob[0]);
      d += (i ? 'L' : 'M') + f1(cx + Math.cos(a) * rx * k) + ',' + f1(cy + Math.sin(a) * ry * k);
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
  XP.plate = function (text, css, k, d, cps, parent, cls) {
    var e = mk('vx-plate ' + (cls || ''), parent || this.g, css), n0 = text.length; cps = cps || 13; d = d || 0;
    e.style.visibility = 'hidden';
    this.on(function (c) {
      var t = c.lt - (c.B[k] + d), n = 0;
      if (t >= 0) n = Math.min(n0, Math.floor(Math.floor(t / Q + 1e-9) * Q * cps / 1000) + 1);
      ss(e, 'visibility', n > 0 ? 'visible' : 'hidden'); st(e, text.slice(0, n));
    });
    this.dur(k, d + (text.length / cps) * 1000 + 350);
    return e;
  };
  XP.typed = function (el, text, k, d, cps) {   // plain typed text (no plate)
    var n0 = text.length; cps = cps || 24; d = d || 0;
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
  /* handwritten answer with red ellipse; el box centred at (cx, top) */
  XP.answer = function (parent, text, cx, top, fs, k, d, seed, opt) {
    opt = opt || {};
    var box = mk('vx-ans', parent, 'left:' + f1(cx) + 'px;top:' + f1(top) + 'px;font-size:' + f1(fs) + 'px'), sp = mk('vx-hand', box, '', esc(text), 'span');
    var sv = svgBox(box, '', '0 0 10 10'), path = mkS('path', { d: '', 'class': 'vx-ell' }, sv); d = d || 0;
    this.late.push(function () {
      var w = sp.offsetWidth, h = sp.offsetHeight, pw = w + fs * 1.1, ph = h * .86 + 24;
      sv.setAttribute('viewBox', '0 0 ' + f1(pw) + ' ' + f1(ph)); sv.style.width = f1(pw) + 'px'; sv.style.height = f1(ph) + 'px';
      sv.style.left = f1((w - pw) / 2) + 'px'; sv.style.top = f1((h - ph) / 2 + h * .04) + 'px';
      path.setAttribute('d', ellipsePath(pw / 2, ph / 2, pw / 2 - 5, ph / 2 - 5, seed || 7));
    });
    this.write(sp, k, d, 420); this.draw(path, k, d + 380, opt.ellDur || 800);
    this.dur(k, d + 380 + (opt.ellDur || 800) + 200);
    return box;
  };
  /* photo print: white frame + 2 pieces of tape. src in assets/img */
  XP.photo = function (src, x, y, w, h, rot, o) {
    o = o || {};
    var e = mk('vx-photo' + (o.bare ? ' bare' : ''), this.g, 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;transform:rotate(' + (rot || 0) + 'deg)');
    var im = mk('', e, '', null, 'img'); im.src = IMG + src; im.alt = ''; im.onerror = function () { e.classList.add('miss'); };
    e.setAttribute('data-cover', '1');
    if (!o.still) { var r0 = rot || 0; this.on(function (c) { var p = c.p(0, 550, 'outQuart'); ss(e, 'transform', 'rotate(' + f1(r0 + 12 * (1 - p)) + 'deg)'); }); }
    if (!o.bare) { mk('vx-tape', e, 'left:-34px;top:-14px;transform:rotate(-38deg)'); mk('vx-tape', e, 'right:-40px;bottom:-10px;transform:rotate(-34deg)'); }
    return e;
  };
  /* layer item: layer = under|main|props|front; sx, sy = centre in screen px of this slide's REST frame; resolved after cameras are known */
  XP.lay = function (layer, src, sx, sy, w, rot, o) { var L = { layer: layer, src: src, sx: sx, sy: sy, w: w, rot: rot || 0, o: o || {} }; this.lays.push(L); return L; };
  XP.pinAt = function (parent, x, y) { return mk('vx-pin', parent || this.g, 'left:' + f1(x - 17) + 'px;top:' + f1(y - 17) + 'px'); };
  XP.newsprint = function (x, y, w, h, rot, html, seed, cls) {
    var e = mk('vx-clip ' + (cls || ''), this.g, 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;transform:rotate(' + (rot || 0) + 'deg)');
    mk('vx-clip-in', e, 'clip-path:' + torn(w, h, seed || 3), null).style.clipPath = torn(w, h, seed || 3);
    mk('vx-clip-tx', e, '', html);
    return e;
  };

  /* ------------------------------------------------------------------ row layouts */
  function splitSeq(s) { return typeof s === 'string' ? s.split(/,\s*/) : s; }

  /* generic card: rows of numbers (+ arcs / tags / markers / answers / rule plates); also tables & double rows */
  function buildRows(X, sp) {
    var rows = sp.rows.map(function (r) { return Object.assign({ pre: '', arcBeat: 1, ansBeat: 2 }, r, { seq: splitSeq(r.seq) }); });
    var table = !!sp.table, L = sp.padL || 150, R = sp.padR || 100, cw = sp.w || 1500, maxC = 0;
    rows.forEach(function (r) {
      var n = r.pre ? r.pre.length + 1 : 0; r.seq.forEach(function (s, i) { n += s.length + (i < r.seq.length - 1 ? 2 : 0); });
      r.chars = n; maxC = Math.max(maxC, n);
    });
    var cols = table ? rows[0].seq.length : 0, fsM = sp.fsMax || 118;
    if (!sp.w && !table) cw = clamp(Math.round(maxC * .6 * fsM + L + R + 40), 900, 1500);
    var avail = cw - L - R;
    var fs = table ? clamp(sp.fs || 84, 36, 110) : clamp(Math.floor(avail / (maxC * .6)), 36, fsM);
    var colW = table ? (sp.colW || fs * 2.3) : 0;
    var cy = sp.padT || 88, any = false, tx0 = table ? (sp.tl != null ? L + sp.tl : L + (avail - cols * colW) / 2) : 0;
    rows.forEach(function (r) {
      r.hasArcs = !!(r.arcs || r.tags); r.arcZ = r.hasArcs ? Math.round(fs * (rows.length > 1 || table ? 1.32 : 1.05)) : Math.round(sp.rowGap == null ? fs * .35 : sp.rowGap);
      r.hasAns = !!(r.ans || (r.rule && rows.length > 1));
      r.ansZ = r.hasAns ? Math.round(fs * 1.72) : 0;
      r.y = cy + r.arcZ; cy += r.arcZ + fs + r.ansZ + (table ? Math.round(fs * .25) : 6);
    });
    var cardAns = sp.ans, cardRule = sp.rule;
    if (cardAns) cy += Math.round(fs * 1.72);
    var ch = cy + (rows.length === 1 && (rows[0].rule || cardRule) ? 62 : 34) + (sp.padB || 0);
    var cx0 = sp.x != null ? sp.x : (W - cw) / 2 + (sp.dx || 0), cy0 = sp.y != null ? sp.y : (H - ch) / 2 + (sp.dy || 0);
    var card = X.card(cx0, cy0, cw, ch, sp.rot == null ? -1 : sp.rot, sp.cls || '');
    X.mainCard = card; X.pin = { x: cx0 + cw / 2, y: cy0 + 14 };
    if (sp.id) mk('vx-id', card, '', esc(sp.id));
    if (sp.tab) mk('vx-tab', card, '', esc(sp.tab));
    // cells
    var allQ = [];
    rows.forEach(function (r, ri) {
      var xs = L + (avail - maxC * .6 * fs) / 2, x0 = table ? 0 : xs + (r.pre ? (r.pre.length + 1) * .6 * fs : 0), cur = x0;
      if (r.pre && !table) mk('vx-num pre', card, 'left:' + f1(xs) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px', esc(r.pre));
      r.cell = [];
      r.seq.forEach(function (s, i) {
        var w = s.length * .6 * fs, ccx;
        if (table) { ccx = tx0 + (i + .5) * colW; }
        else { ccx = cur + w / 2; cur += (s.length + 2) * .6 * fs; }
        r.cell.push({ cx: ccx, w: w });
        var q = s === '?', last = i === r.seq.length - 1;
        mk('vx-num' + (q ? ' q' : ''), card, 'left:' + f1(ccx - w / 2) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px', esc(s) + (table || last || q ? '' : ','));
        if (q && !table && !last) mk('vx-num', card, 'left:' + f1(ccx + w / 2 + fs * .3) + 'px;top:' + f1(r.y) + 'px;font-size:' + f1(fs) + 'px', ',');
        if (q) {
          r.qi = i; var qb = mk('vx-qbox', card, 'left:' + f1(ccx - w / 2 - fs * .22) + 'px;top:' + f1(r.y + fs * .02) + 'px;width:' + f1(w + fs * .44) + 'px;height:' + f1(fs * .98) + 'px;transform:rotate(' + ((r.qi % 2 ? 1 : -1) * 1.4) + 'deg)');
        }
      });
      if (r.qi == null) r.qi = r.seq.length - 1;
      // arcs
      if (r.arcs) {
        var svg = svgBox(card, '', '0 0 ' + cw + ' ' + ch), yTop = r.y + fs * .13, lift = fs * .52;
        r.arcs.forEach(function (a, i) {
          if (i >= r.cell.length - 1) return;
          var lab = typeof a === 'string' ? a : a.t, bk = typeof a === 'string' ? r.arcBeat : (a.beat || r.arcBeat);
          var x1 = r.cell[i].cx + r.cell[i].w * .25, x2 = r.cell[i + 1].cx - r.cell[i + 1].w * .3, mx = (x1 + x2) / 2, lf = lift * (.92 + rnd(ri * 50 + i + 3)() * .2);
          var ex = x2, ey = yTop, tx = x2 - mx, ty = ey - (yTop - 2 * lf), ang = Math.atan2(ty, tx), hl = fs * .2;
          var d = 'M' + f1(x1) + ',' + f1(yTop) + ' Q' + f1(mx) + ',' + f1(yTop - 2 * lf) + ' ' + f1(ex) + ',' + f1(ey) +
            ' M' + f1(ex - Math.cos(ang - .5) * hl) + ',' + f1(ey - Math.sin(ang - .5) * hl) + ' L' + f1(ex) + ',' + f1(ey) + ' L' + f1(ex - Math.cos(ang + .5) * hl) + ',' + f1(ey - Math.sin(ang + .5) * hl);
          var path = mkS('path', { d: d, 'class': 'vx-arc' }, svg), st0 = (i - (r.arcs.indexOf(a) < 0 ? 0 : 0)) * 120, first = 0;
          // stagger: index among arcs sharing the same beat
          var order = 0; r.arcs.forEach(function (b, j) { if (j < i && (typeof b === 'string' ? r.arcBeat : (b.beat || r.arcBeat)) === bk) order++; });
          X.draw(path, bk, order * 120, 250, 'outQuad');
          var tl = mk('vx-lab', card, 'left:' + f1(mx) + 'px;top:' + f1(yTop - lf - fs * .72) + 'px;font-size:' + f1(fs * .62) + 'px', esc(lab));
          X.show(tl, bk, order * 120 + 120);
          X.dur(bk, order * 120 + 700);
        });
      }
      if (r.tags) {
        var yy = r.y - fs * .62;
        r.tags.forEach(function (t, i) {
          if (!t) return;
          var order = 0; r.tags.forEach(function (b, j) { if (j < i && b) order++; });
          var tl = mk('vx-lab tag', card, 'left:' + f1(r.cell[i].cx) + 'px;top:' + f1(yy) + 'px;font-size:' + f1(fs * .6) + 'px', esc(t));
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
        X.answer(card, r.ans, ax, r.y + fs * 1.26, fs * 1.0, r.ansBeat, r.ansDelay || 0, 11 + ri);
      }
      if (r.rule) {
        var rb = r.ruleBeat || r.ansBeat, rd = r.ruleDelay != null ? r.ruleDelay : 1050;
        if (rows.length > 1) X.plate(r.rule, 'left:' + L + 'px;top:' + f1(r.y + fs * 1.22) + 'px;font-size:' + f1(Math.min(46, fs * .55)) + 'px;transform:rotate(-1deg)', rb, rd, null, card);
        else X.plate(r.rule, 'left:' + (L - 30) + 'px;top:' + f1(ch - 40) + 'px;font-size:44px;transform:rotate(-1.4deg)', rb, rd, null, card);
      }
    });
    if (cardAns) {
      var lr = rows[cardAns.row == null ? rows.length - 1 : cardAns.row], ax = cardAns.x === 'center' ? cw / 2 : cardAns.x === 'q' || cardAns.x == null ? lr.cell[lr.qi].cx : cardAns.x;
      X.answer(card, cardAns.t, ax, lr.y + fs * 1.26, fs * 1.0, cardAns.beat || 2, cardAns.delay || 0, 17);
    }
    if (cardRule) X.plate(cardRule.t || cardRule, 'left:' + (L - 30) + 'px;top:' + f1(ch - 40) + 'px;font-size:44px;transform:rotate(-1.4deg)', cardRule.beat || 2, cardRule.delay != null ? cardRule.delay : 1050, null, card);
    // annotations to the right of a table
    (sp.annos || []).forEach(function (a, i) {
      var r = rows[a.row], tx = tx0 + cols * colW + 50;
      var el = mk('vx-hand note', card, 'left:' + f1(tx) + 'px;top:' + f1(r.y + fs * .02) + 'px;font-size:' + f1(fs * .8) + 'px', esc(a.t));
      X.write(el, a.beat, 0, 900); X.dur(a.beat, 1300);
    });
    // photo / picture on the side
    if (sp.photo) {
      var ph = sp.photo, pr = ph.rot == null ? 4 : ph.rot;
      X.photo(ph.src, ph.x != null ? ph.x : cx0 + cw - 90, ph.y != null ? ph.y : cy0 + 40, ph.w, ph.h, pr, ph.o);
    }
    if (sp.sticky) {   // class question appears on a click (hard cut)
      var s = sp.sticky, el = mk('vx-sticky', X.g, 'left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;transform:rotate(' + (s.rot || 2) + 'deg)', '<b>' + esc(s.t) + '</b>');
      X.show(el, s.beat, 0); X.dur(s.beat, 1400);
    }
    if (sp.stampText) X.stamp(sp.stampText.t, sp.stampText.css, sp.stampText.rot || -8, sp.stampText.beat, 0);
    return card;
  }

  /* ------------------------------------------------------------------ slide types */
  var TYPES = {};
  TYPES.rows = buildRows;

  TYPES.cover = function (X, sp) {
    X.photo('folder.webp', 110, 330, 780, 600, -3, { bare: true });
    mk('vx-folder-label', X.g, 'left:250px;top:610px;transform:rotate(-3deg)', 'ДЕЛО № 6');
    X.newsprint(780, 100, 1000, 270, 1.4, '<div class="h1">ЧИСЛОВАЯ<br>ПОСЛЕДОВАТЕЛЬНОСТЬ</div>', 5, 'big');
    X.photo('magnifier.webp', 1450, 500, 380, 380, 6, {});
    buildRows(X, { rows: [{ seq: '1, 1, 2, 3, 5, 8, ?' }], w: 690, x: 740, y: 540, rot: -2, fsMax: 54, padL: 80, padR: 40, padT: 44 });
    X.plate('6 класс · Математическая грамотность', 'left:600px;top:900px;font-size:44px;transform:rotate(-1.2deg)', 0, 1700);
    X.dur(0, 3200);
  };

  TYPES.board = function (X, sp) {
    var cards = [
      { seq: '2, 4, 6, 8, ?', x: 70, y: 110, r: -2 }, { seq: '3, 6, 12, 24, ?', x: 1090, y: 140, r: 1.6 },
      { seq: '1, 4, 9, 16, ?', x: 110, y: 540, r: 1.8 }, { seq: '1, 1, 2, 3, 5, 8, ?', x: 1050, y: 560, r: -1.4 }];
    var pins = [];
    cards.forEach(function (c, i) {
      var cd = buildRows(X, { rows: [{ seq: c.seq }], w: 760, x: c.x, y: c.y, rot: c.r, fsMax: 70, padL: 80, padR: 60, padT: 52, rowGap: 20, id: 'Улика ' + (i + 1) });
      var ch = parseFloat(cd.style.height), cwid = 760, k = [[1, 1], [-1, 1], [1, -1], [-1, -1]][i]; pins.push({ x: c.x + (k[0] > 0 ? cwid - 36 : 36), y: c.y + (k[1] > 0 ? ch - 22 : 22) });
    });
    X.mainCard = null; X.pin = { x: 960, y: 560 };
    var sv = svgBox(X.g, '', '0 0 1920 1080'), order = [0, 1, 3, 2, 0];
    for (var i = 0; i < 4; i++) {
      var a = pins[order[i]], b = pins[order[i + 1]], p = mkS('path', { d: sagPath(a.x, a.y, b.x, b.y), 'class': 'vx-thread' }, sv);
      X.draw(p, 1, i * 650, 500, 'inOut'); X.dur(1, i * 650 + 700);
    }
    pins.forEach(function (p) { X.pinAt(X.g, p.x, p.y); });
    X.plate('В каждом ряду спрятано правило', 'left:470px;top:925px;font-size:60px;transform:rotate(-1deg)', 2, 0);
  };

  TYPES.sunflower = function (X, sp) {
    var PW = 1000, px = 70, py = 40;
    X.photo('sunflower.webp', px, py, PW, PW * 1508 / 1497, 0, { bare: true }).classList.add('sf');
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
      X.marker(tx, 'left:' + (sp2.offsetLeft - 8) + 'px;top:' + (sp2.offsetTop + sp2.offsetHeight * .28) + 'px;width:' + (sp2.offsetWidth + 16) + 'px;height:' + sp2.offsetHeight * .62 + 'px', 1, 0, 1200);
    });
    X.dur(1, 1900);
    // camera shots belong to the slide spec; caption after the cut
    X.plate('34 и 55 спиралей — соседние числа Фибоначчи', 'left:' + (px + PW * .5 - 440) + 'px;top:' + (py + PW * .58 + 300) + 'px;font-size:40px;transform:rotate(-1deg)', 3, 500 + 55 * 35 + 450);
    X.dur(2, 1100 + 34 * 45 + 900); X.dur(3, 500 + 55 * 35 + 450 + 1400);
  };

  TYPES.black = function (X, sp) {
    var card = X.card(160, 150, 1600, 780, -.8, 'black');
    mk('vx-black-t', card, '', '<span class="k">ДЕЛО № 6</span><div class="t">ЧИСЛОВАЯ<br>ПОСЛЕДОВАТЕЛЬНОСТЬ</div><div class="g">Цель: найти правило ряда за 1 минуту</div>');
    var stk = mk('vx-sticker', X.g, 'left:1330px;top:690px;transform:rotate(5deg)', 'В конце —<br>Kahoot');
    X.stamp('KAHOOT', 'left:1180px;top:520px;font-size:84px', -9, 1, 0);
    X.mainCard = card; X.pin = { x: 960, y: 160 };
  };

  TYPES.dossiers = function (X, sp) {
    var D = [['ТИП 1', 'Постоянная разность'], ['ТИП 2', 'Растущая разность'], ['ТИП 3', 'Умножение / деление'], ['ТИП 4', 'Чередование шагов'], ['ТИП 5', 'Ряд через одно']];
    var pos = [[150, 110, -2.5], [740, 150, 1.6], [1330, 100, -1], [420, 580, 2], [1030, 600, -2]];
    D.forEach(function (d, i) {
      var e = mk('vx-dossier', X.g, 'left:' + pos[i][0] + 'px;top:' + pos[i][1] + 'px;transform:rotate(' + pos[i][2] + 'deg)', '<i class="tabx"></i><span class="no">' + d[0] + '</span><b>' + esc(d[1]) + '</b><u></u><u></u><u></u>');
    });
    X.pin = { x: 960, y: 560 };
  };

  TYPES.protocol = function (X, sp) {
    var card = X.card(250, 90, 1420, 900, -.8, 'proto');
    mk('vx-proto-h', card, '', '<span>ПРОТОКОЛ ДЕТЕКТИВА</span><i>Дело № 6</i>');
    var L = ['1) Найди разности между соседними числами.', '2) Не подходит — проверь умножение и деление.', '3) Не подходит — посмотри на числа через одно.', '4) Проверь правило на всех членах ряда.'];
    L.forEach(function (t, i) {
      var e = mk('vx-typed', card, 'left:90px;top:' + (210 + i * 125) + 'px');
      X.typed(e, t, i + 1, 100, 22);
    });
    X.stamp('ПРОВЕРЕНО', 'left:900px;top:770px;font-size:100px', -8, 5, 0);
    X.mainCard = card; X.pin = { x: 960, y: 100 };
  };

  /* timer: two paper flip cards  mm | ss */
  function timer(X, parent, x, y, startBeat, totalSec) {
    var wrap = mk('vx-timer', parent || X.g, 'left:' + x + 'px;top:' + y + 'px');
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
    var card = X.card(100, 120, 900, 820, -1.2, '');
    mk('vx-id', card, '', esc(sp.id || ''));
    mk('vx-work-t', card, '', '<div class="k">' + esc(sp.kicker) + '</div><div class="n">' + esc(sp.task) + '</div>' + (sp.bonus ? '<div class="b">' + esc(sp.bonus) + '</div>' : '') + (sp.sub ? '<div class="s">' + esc(sp.sub) + '</div>' : ''));
    timer(X, X.g, 1140, 100, 1, 600);
    if (sp.answers) {
      var sheet = X.card(1040, 470, 820, 570, 1.4, 'old');
      mk('vx-sheet-h', sheet, '', 'ОТВЕТЫ');
      sp.answers.forEach(function (t, i) {
        var e = mk('vx-typed xs', sheet, 'left:60px;top:' + (115 + i * 74) + 'px'); X.typed(e, t, 2, i * 520, 28);
      });
      X.pin = { x: 960, y: 560 };
    }
    if (sp.hint) {
      var hint = X.card(1080, 440, 780, 420, 1.5, 'old');
      mk('vx-hint-c', hint, '', '<b>Подсказка</b><br>к №13 и №22:<br><i>' + esc(sp.hint) + '</i>');
      X.show(hint, 2, 0); X.dur(2, 1500);
    }
    X.mainCard = card; X.pin = { x: 550, y: 130 };
    X.dur(1, 1200);
  };

  TYPES.questions = function (X, sp) {
    var card = X.card(250, 110, 1420, 860, -.8, 'black');
    mk('vx-black-t q', card, '', '<span class="k">ИТОГ ЧАСТИ 1</span>');
    sp.lines.forEach(function (t, i) {
      var e = mk('vx-qline', card, 'top:' + (200 + i * 190) + 'px', '<i>' + (i + 1) + '</i><span>' + esc(t) + '</span>');
      X.show(e, i + 1, 0); X.dur(i + 1, 1300);
    });
    X.mainCard = card; X.pin = { x: 960, y: 120 };
  };

  TYPES.phys = function (X, sp) {
    X.plate('Чётное — встаём, нечётное — садимся', 'left:380px;top:70px;font-size:62px;transform:rotate(-1deg)', 0, 0);
    var pos = [[120, 230, -1.8], [1000, 250, 1.4], [150, 610, 1.6], [1010, 640, -1.3]];
    sp.items.forEach(function (it, i) {
      var cd = buildRows(X, { rows: [{ seq: it.seq }], w: 780, x: pos[i][0], y: pos[i][1], rot: pos[i][2], fsMax: 60, padL: 70, padR: 60, padT: 40, rowGap: 14 });
      var up = it.up, b = i + 1;
      var res = mk('vx-phys', cd, '', '<span class="vx-hand">' + esc(it.ans) + '</span><em>' + (up ? '↑ встаём' : '↓ сидим') + '</em>');
      X.write(res.firstChild, b, 0, 350); var em = res.querySelector('em'); X.show(em, b, 300);
      res.style.visibility = 'visible'; X.dur(b, 1500);
    });
  };

  TYPES.table2 = buildRows;

  TYPES.ops = function (X, sp) {   // №24: four rows of operation pairs
    var card = X.card(160, 100, 1600, 880, -.8, '');
    mk('vx-id', card, '', '№ 24');
    var yy = 100;
    sp.lines.forEach(function (l, i) {
      mk('vx-ops', card, 'top:' + (yy + i * 150) + 'px', '<i>' + l[0] + '</i><span>' + esc(l[1]) + '</span>');
    });
    var last = mk('vx-ans', card, 'left:900px;top:' + (yy + 3 * 150 + 18) + 'px;font-size:84px;visibility:hidden');
    var hw = mk('vx-hand', last, '', esc(sp.ans), 'span');
    var svg = svgBox(last, '', '0 0 10 10'), path = mkS('path', { 'class': 'vx-ell' }, svg);
    X.late.push(function () { var w = hw.offsetWidth, h = hw.offsetHeight, pw = w + 100, ph = h * .86 + 24; svg.setAttribute('viewBox', '0 0 ' + pw + ' ' + ph); svg.style.width = pw + 'px'; svg.style.height = ph + 'px'; svg.style.left = (w - pw) / 2 + 'px'; svg.style.top = (h - ph) / 2 + 'px'; path.setAttribute('d', ellipsePath(pw / 2, ph / 2, pw / 2 - 5, ph / 2 - 5, 21)); });
    X.write(hw, 1, 0, 800); X.draw(path, 1, 760, 800); X.dur(1, 1900);
    last.style.visibility = 'visible';
    X.plate(sp.rule, 'left:760px;top:' + (yy + 3 * 150 + 120) + 'px;font-size:60px;transform:rotate(-1.3deg)', 2, 0, null, card);
    X.mainCard = card; X.pin = { x: 960, y: 110 };
  };

  TYPES.answers = function (X, sp) {
    var card = X.card(130, 110, 1660, 860, -.7, 'old');
    mk('vx-sheet-h', card, '', esc(sp.titleText || sp.title));
    sp.lines.forEach(function (t, i) {
      var e = mk('vx-typed sm', card, 'left:70px;top:' + (150 + i * 112) + 'px'); X.typed(e, t, i + 1, 0, 30); X.dur(i + 1, 1700);
    });
    X.mainCard = card; X.pin = { x: 960, y: 120 };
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
    var card = X.card(300, 170, 1320, 700, -1.2, '');
    mk('vx-hw', card, '', '<div class="k">ДОМАШНЕЕ ЗАДАНИЕ</div><div class="n">Лист 1.2: № 18, 20, 25</div>');
    X.stamp('ДЕЛО ЗАКРЫТО', 'left:700px;top:610px;font-size:110px', -8, 1, 0);
    X.mainCard = card; X.pin = { x: 960, y: 180 };
  };

  /* slide 33: 2x5 grid, keys 1..9,0 push into a card; answer + rule */
  TYPES.grid10 = function (X, sp) {
    var cw = 900, chh = 180, gx = 20, gy = 22, x0 = 50, y0 = 46;
    X.focus = [];   // user events {at,k}
    X.cells = [];
    sp.items.forEach(function (it, i) {
      var col = i % 2, row = Math.floor(i / 2), x = x0 + col * (cw + gx), y = y0 + row * (chh + gy);
      var c = X.card(x, y, cw, chh, [-.4, .5, .3, -.5, .4, -.3, .5, -.4, .3, -.5][i], 'mini');
      var seq = splitSeq(it.seq), chars = 0; seq.forEach(function (s, j) { chars += s.length + (j < seq.length - 1 ? 2 : 0); });
      var fs = Math.min(46, (cw - 150 - 30) / (chars * .6)), cur = 135 + ((cw - 165) - chars * .6 * fs) / 2;
      mk('vx-badge', c, '', String(it.n));
      var cells = [];
      seq.forEach(function (s, j) {
        mk('vx-num' + (s === '?' ? ' q' : ''), c, 'left:' + f1(cur) + 'px;top:18px;font-size:' + f1(fs) + 'px', esc(s) + (j < seq.length - 1 && s !== '?' ? ',' : ''));
        if (s === '?' && j < seq.length - 1) mk('vx-num', c, 'left:' + f1(cur + .6 * fs + fs * .3) + 'px;top:18px;font-size:' + f1(fs) + 'px', ',');
        if (s === '?') mk('vx-qbox', c, 'left:' + f1(cur - fs * .2) + 'px;top:' + f1(18 + fs * .02) + 'px;width:' + f1(s.length * .6 * fs + fs * .4) + 'px;height:' + f1(fs * .98) + 'px');
        cur += (s.length + 2) * .6 * fs;
      });
      var ans = X.answer(c, it.ans, 330, 92, 50, 0, 0, 30 + i), rule = X.plate(it.rule, 'left:470px;top:104px;font-size:30px;transform:rotate(-1deg)', 0, 0, 13, c);
      // answer/rule reveal times are driven by focus events (see grid anim): neutralise per-beat anims by custom handler
      X.cells.push({ x: x, y: y, c: c, ans: ans, rule: rule, rtxt: it.rule, k: i + 1 });
    });
    // replace the beat-driven anims for ans/rule with focus-driven ones
    var reveal = function (cell) { return cell.at; };
    // (answer/rule elements were created with beat 0 timings; we override them below)
    var mine = X.anims.splice(0, X.anims.length);   // drop all per-beat anims registered above (grid has none other)
    X.cells.forEach(function (cl) {
      var wr = cl.ans.firstChild, ell = cl.ans.querySelector('path'), plate = cl.rule, txt = cl.rtxt;
      ss(cl.ans, 'visibility', 'visible');
      X.on(function (c) {
        var at = X.revealAt(c, cl.k), s = at + 650;
        var p = c.p(s, 420);
        ss(wr, 'visibility', c.lt >= s ? 'visible' : 'hidden'); ss(wr, 'clipPath', 'inset(-30% ' + f1((1 - p) * 100) + '% -30% -5%)');
        var pe = c.p(s + 380, 800, 'cubic-bezier(.4,0,.3,1)'); ss(ell, 'strokeDashoffset', pe <= 0 ? '1' : String(f1(1 - pe))); ss(ell, 'visibility', c.lt >= s + 380 ? 'visible' : 'hidden');
        var t = c.lt - (s + 1000), n = 0; if (t >= 0) n = Math.min(txt.length, Math.floor(Math.floor(t / Q + 1e-9) * Q * 13 / 1000) + 1);
        ss(plate, 'visibility', n > 0 ? 'visible' : 'hidden'); st(plate, txt.slice(0, n));
      });
    });
    X.events = function (c) {   // all focus events: capture/beat ones + user ones
      var ev = [], seq = sp.focusSeq || [];
      for (var b = 1; b <= seq.length; b++) if (c.B[b] < INF) ev.push({ at: c.B[b], k: seq[b - 1] });
      X.focus.forEach(function (e) { ev.push(e); });
      ev.sort(function (a, b) { return a.at - b.at; }); return ev;
    };
    X.revealAt = function (c, k) { var ev = X.events(c); for (var i = 0; i < ev.length; i++) if (ev[i].k === k) return ev[i].at; return INF; };
    X.nb = (sp.focusSeq || []).length;
    for (var b = 1; b <= X.nb; b++) X.dur(b, 2800);
    // camera override
    X.camFn = function (c) { var r = X.camFn0(c), p = sp.pos; return { x: r.x + p.cx, y: r.y + p.cy, w: r.w }; };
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

  /* offline Kahoot slide (36..45) */
  TYPES.quiz = function (X, sp) {
    var dk = mk('vx-dark', X.g, '');
    mk('vx-qno', X.g, '', 'ВОПРОС <b>' + sp.q + '</b> / 10');
    var cw = 1620, card = buildRows(X, { rows: [{ seq: sp.seq }], w: cw, x: 240, y: 90, rot: -.5, fsMax: 84, padL: 90, padR: 90, padT: 46, rowGap: 24, padB: -6 });
    var shapes = ['▲', '◆', '●', '■'], cols = ['red', 'blue', 'yellow', 'green'], tiles = [];
    sp.answers.forEach(function (a, i) {
      var col = i % 2, row = Math.floor(i / 2), x = 70 + col * 900, y = 560 + row * 240;
      var t = mk('vx-tile ' + cols[i], X.g, 'left:' + x + 'px;top:' + y + 'px;transform:rotate(' + [-.5, .4, .3, -.4][i] + 'deg)', '<i>' + shapes[i] + '</i><span>' + esc(a) + '</span>');
      tiles.push(t);
      if (i + 1 === sp.correct) {
        var tw = a.length * .6 * 96, sv = svgBox(t, '', '0 0 780 200'), path = mkS('path', { d: ellipsePath(200 + tw / 2, 100, tw / 2 + 48, 80, 40 + sp.q), 'class': 'vx-ell' }, sv);
        sv.style.width = '780px'; sv.style.height = '200px'; X.draw(path, 1, 200, 800);
        X.stamp('ВЕРНО', 'left:' + (x + 500) + 'px;top:' + (y + 62) + 'px;font-size:58px', -8, 1, 1000).classList.add('on-tile');
      } else { X.on(function (c) { ss(t, 'opacity', c.lt >= c.B[1] + 150 ? '.28' : '1'); }); }
    });
    X.plate(sp.rule, 'left:240px;top:' + 410 + 'px;font-size:50px;transform:rotate(-1deg)', 1, 1200);
    // timer ring
    var R = 62, ring = mk('vx-ring', X.g, ''), sv2 = svgBox(ring, '', '0 0 150 150');
    mkS('circle', { cx: 75, cy: 75, r: R, 'class': 'bg' }, sv2); var arc = mkS('circle', { cx: 75, cy: 75, r: R, 'class': 'fg', pathLength: 1 }, sv2);
    arc.style.strokeDasharray = '1 1.01'; var num = mk('vx-ringn', ring, '', String(sp.time));
    X.on(function (c) {
      var el = 0;
      if (!CAP && !c.settled) el = Math.min(sp.time, ((c.B[1] < INF ? c.B[1] : c.lt) - 0) / 1000);
      if (c.settled) el = 0;
      var rem = sp.time - el; ss(arc, 'strokeDashoffset', String(f1(1 - rem / sp.time))); st(num, String(Math.ceil(rem - 1e-6)));
      ss(arc, 'stroke', rem < 6 ? C.red : '#EEEDED');
    });
    X.dur(1, 2600); X.mainCard = null; X.pin = { x: 960, y: 100 };
  };

  /* ------------------------------------------------------------------ camera */
  function lerpCam(a, b, e) {
    var sa = Math.log(W / a.w), sb = Math.log(W / b.w), s = Math.exp(lerp(sa, sb, e));
    return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: W / s, r: lerp(a.r || 0, b.r || 0, e) };
  }

  /* ------------------------------------------------------------------ deck */
  var SECT = [{ from: 1, to: 22, tone: '#E4DDCF', cols: 8 }, { from: 23, to: 31, tone: '#DCD8CC', cols: 5 }, { from: 32, to: 35, tone: '#E2D9C6', cols: 4 }, { from: 36, to: 45, tone: '#2a2a28', cols: 5 }];

  function create(opts) {
    var stage = document.getElementById('stage'), slides = opts.slides, byN = {}, order = [];
    var KAH = { url: 'https://kahoot.it', pin: '' };
    var deck = { slides: slides, KAH: KAH };
    // kahoot link
    var saved = null; try { saved = localStorage.getItem('seq.kahootUrl'); } catch (e) { saved = null; }
    KAH.url = qs.get('kahoot') || saved || opts.kahootUrl || KAH.url;
    // positions
    var y = 0, DX = 2400, DY = 1500, regions = [];
    SECT.forEach(function (sc) {
      var n = sc.to - sc.from + 1, rows = Math.ceil(n / sc.cols), minx = 1e9, maxx = -1e9;
      for (var k = 0; k < n; k++) {
        var r = Math.floor(k / sc.cols), c = k % sc.cols; if (r % 2) c = sc.cols - 1 - c;
        var s = byN[sc.from + k] = { cx: 1500 + c * DX, cy: y + 900 + r * DY };
        minx = Math.min(minx, s.cx); maxx = Math.max(maxx, s.cx);
      }
      regions.push({ x: minx - 1500, y: y - 300, w: maxx - minx + 3000, h: rows * DY + 600, tone: sc.tone, dark: sc.tone === '#2a2a28' });
      y += rows * DY + 900;
    });
    var worldW = 1500 + 8 * DX + 1500, worldH = y + 600;
    // DOM
    var rig = mk('vx-rig', stage, ''), desk = mk('vx-desk', rig, 'width:' + worldW + 'px;height:' + worldH + 'px');
    regions.forEach(function (r) { mk('vx-region' + (r.dark ? ' dark' : ''), desk, 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px;background-color:' + r.tone); });
    var X = [];
    slides.forEach(function (sp, i) {
      var pos = byN[sp.n]; sp.pos = pos;
      var x = new SlideX(deck, sp, i); X[i] = x; sp.X = x;
      x.g = mk('vx-g', desk, 'left:' + (pos.cx - W / 2) + 'px;top:' + (pos.cy - H / 2) + 'px;visibility:hidden');
      x.nb = sp.beats || 0;
      TYPES[sp.type](x, sp);
      x.nb = Math.max(x.nb, sp.beats || 0);
      // cam shots (relative to slide centre)
      var shots = sp.cam ? sp.cam.slice() : [];
      if (!shots.length || shots[0].beat != null) shots.unshift({ x: 0, y: 0, w: W });
      sp.shots = shots.map(function (s, j) { return { x: pos.cx + (s.x || 0), y: pos.cy + (s.y || 0), w: s.w || W, beat: s.beat || 0, delay: s.delay || 0, dur: s.dur == null ? 1000 : s.dur, ease: s.ease || SINE }; });
      if (sp.shots.length > 0) sp.shots[0].beat = 0;
      sp.final = sp.shots[sp.shots.length - 1];
      sp.enterMs = sp.enter === 'glide' ? 1100 : sp.enter === 'string' ? 1300 : 0;
      var e0 = 0; sp.shots.forEach(function (s, j) { if (j && s.beat === 0) e0 = Math.max(e0, s.delay + s.dur); });
      sp.E = Math.max(sp.enterMs, e0);
    });
    // string threads between consecutive cards (enter:'string')
    slides.forEach(function (sp, i) {
      var x = X[i], prev = slides[i - 1];
      if (sp.enter !== 'string' || !prev || !prev.X.pin || !x.pin) return;
      var a = { x: prev.pos.cx - W / 2 + prev.X.pin.x, y: prev.pos.cy - H / 2 + prev.X.pin.y }, b = x.pin, gx = sp.pos.cx - W / 2, gy = sp.pos.cy - H / 2;
      var sv = svgBox(x.g, 'z-index:5', '0 0 1920 1080'), p = mkS('path', { d: sagPath(a.x - gx, a.y - gy, b.x, b.y, 140), 'class': 'vx-thread' }, sv);
      x.draw(p, 0, 80, 1000, 'inOut'); x.pinAt(x.g, b.x, b.y).style.zIndex = 6;
      if (x.mainCard) {
        var rot = parseFloat(x.mainCard.style.transform.replace(/[^\d.\-]/g, ' ').trim().split(' ')[0]) || 0, mc = x.mainCard;
        x.on(function (c) { var e = c.p(150, 550, 'outQuart'); ss(mc, 'transform', 'translate(' + f1(-760 * (1 - e)) + 'px,' + f1(-120 * (1 - e)) + 'px) rotate(' + f1(rot + 12 * (1 - e)) + 'deg)'); ss(mc, 'visibility', c.lt >= 150 ? 'visible' : 'hidden'); });
      }
    });
    // schedule (capture timeline)
    var total = 0;
    slides.forEach(function (sp, i) {
      var x = X[i], t = sp.E + (sp.first || 900); sp.capB = [0];
      for (var k = 1; k <= x.nb; k++) { sp.capB[k] = t; t += (x.beatDur[k] || sp.beatMs || 1500) + (sp.pause || 600); }
      if (!x.nb) t = sp.E;
      sp.hold = sp.hold || (x.nb ? 700 : 2600);
      sp.total = Math.round(t - (x.nb ? (sp.pause || 600) : 0) + sp.hold);
      if (sp.quiz) { /* quiz: question shown 3 s before the answer */ }
      sp.S = total; total += sp.total;
    });
    deck.total = total; deck.X = X; deck.byN = {}; slides.forEach(function (s) { deck.byN[s.n] = s; });
    return start(deck, stage, rig);
  }

  function start(deck, stage, rig) {
    var slides = deck.slides, KAH = deck.KAH, ctx = { lt: 0, B: [0], now: 0, t0: 0, settled: false }, vis = -1, prevShown = -1;
    ctx.p = function (s, d, e) {
      var t = ctx.lt - s; if (!(t >= 0)) return 0; t = Math.floor(t / Q + 1e-9) * Q;
      var p = d > 0 ? Math.min(1, t / d) : 1; return e ? ez(e)(p) : p;
    };
    var reel = MX.reel({ stage: '#stage', w: W, h: H, duration: Math.max(1000, deck.total), fps: 60, loop: false, ui: false, autoplay: false });
    var world = reel.world;
    // the rig was created inside #stage before reel moved children into .mx-world — fine.
    function setCam(cam) {
      var s = W / cam.w;
      rig.style.transform = 'translate(960px,540px) rotate(' + f1(cam.r || 0) + 'deg) scale(' + (Math.round(s * 100000) / 100000) + ') translate(' + f1(-cam.x) + 'px,' + f1(-cam.y) + 'px)';
    }
    function camAt(sp, lt, B, prevFinal) {
      var sh = sp.shots, cur = sh[0];
      if (sp.enterMs && prevFinal && !ctx.settled) cur = lerpCam(prevFinal, sh[0], ez(sp.enter === 'string' ? TAIL : SINE)(clamp(lt / sp.enterMs, 0, 1)));
      else cur = { x: sh[0].x, y: sh[0].y, w: sh[0].w };
      for (var i = 1; i < sh.length; i++) {
        var s = B[sh[i].beat] + sh[i].delay; if (!(lt >= s)) break;
        var p = sh[i].dur > 0 ? clamp((lt - s) / sh[i].dur, 0, 1) : 1;
        cur = lerpCam(sh[i - 1], sh[i], ez(sh[i].ease)(p));
      }
      return cur;
    }
    function drawSlide(i, lt, B, prevI, settled, now, t0) {
      var sp = slides[i], X = sp.X;
      ctx.lt = lt; ctx.B = B; ctx.settled = settled; ctx.now = now; ctx.t0 = t0;
      var showPrev = prevI >= 0 && sp.enterMs > 0 && lt < sp.enterMs + 60 && !settled;
      if (vis !== i || prevShown !== (showPrev ? prevI : -1)) {
        for (var k = 0; k < slides.length; k++) { var on = k === i || (showPrev && k === prevI); ss(slides[k].X.g, 'visibility', on ? 'visible' : 'hidden'); }
        vis = i; prevShown = showPrev ? prevI : -1;
      }
      var a = X.anims; for (var j = 0; j < a.length; j++) a[j](ctx);
      if (showPrev) {   // previous slide frozen in its final state
        var save = [ctx.lt, ctx.B, ctx.settled], pb = [0]; for (var q = 1; q <= slides[prevI].X.nb; q++) pb[q] = -5e5;
        ctx.lt = 1e6; ctx.B = pb; ctx.settled = true; var pa = slides[prevI].X.anims; for (j = 0; j < pa.length; j++) pa[j](ctx);
        ctx.lt = save[0]; ctx.B = save[1]; ctx.settled = save[2];
      }
      var cam = X.camFn ? X.camFn(ctx) : camAt(sp, lt, B, showPrev || prevI >= 0 ? slides[prevI] && slides[prevI].final : null);
      setCam(cam);
    }
    /* ---------- capture timeline: pure in ms */
    function drawCapture(ms) {
      var i = 0; while (i < slides.length - 1 && ms >= slides[i].S + slides[i].total) i++;
      var sp = slides[i], prevI = i > 0 && sp.enter !== 'cut' ? i - 1 : -1;
      drawSlide(i, ms - sp.S, sp.capB, prevI, false, 0, 0);
      updateUI(i);
    }
    var seekMode = CAP;
    reel.on(function (ms) { if (seekMode) drawCapture(ms); });
    var origSeek = MX.seek; MX.seek = function (ms) { seekMode = true; origSeek(ms); };
    MX.deck = deck;
    if (CAP) { MX.ready.then(function () { runLate(); drawCapture(0); }); return deck; }

    /* ---------- interactive */
    var S = { i: 0, enterAt: 0, B: [0], fired: 0, prev: -1, settled: false, last: 0 };
    var ui = mk('vx-ui', document.body, ''), notes = mk('vx-notes', document.body, ''), hint = mk('vx-hintbar', document.body, '', '→ далее · ← назад · N заметки · F экран · R заново');
    setTimeout(function () { hint.style.opacity = 0; }, 5000);
    function idxOf(n) { for (var i = 0; i < slides.length; i++) if (slides[i].n === n) return i; return 0; }
    function updateUI(i) {
      var sp = slides[i]; if (!ui) return; st(ui, sp.n + ' / 45');
    }
    function label() {
      var sp = slides[S.i]; st(ui, sp.n + ' / 45' + (sp.X.nb ? '  ·  ' + Math.min(S.fired + (S.fired < sp.X.nb ? 1 : 0), sp.X.nb) + '/' + sp.X.nb : ''));
      notes.innerHTML = '<b>' + sp.n + ' · ' + esc(sp.title || '') + '</b>' + (sp.say ? '<p class="say">' + esc(sp.say) + '</p>' : '') + (sp.notes ? '<p>' + esc(sp.notes).replace(/\n/g, '<br>') + '</p>' : '');
      if (history.replaceState) history.replaceState(null, '', '#' + sp.n);
    }
    function go(n, settled, from) {
      var i = idxOf(n), sp = slides[i], now = performance.now(), nb = sp.X.nb;
      S.i = i; S.settled = !!settled; S.prev = settled ? -1 : (from != null ? idxOf(from) : -1);
      S.enterAt = settled ? now - 1e6 : now; S.B = [0]; S.fired = settled ? nb : 0;
      for (var k = 1; k <= Math.max(nb, 12); k++) S.B[k] = settled && k <= nb ? -5e5 : INF;
      if (sp.X.focus) sp.X.focus.length = 0;
      if (sp.X.kahoot) refreshKahoot(sp.X);
      label(); S.dirty = now;
    }
    function nextN(n) { return n === 31 ? 32 : n === 35 ? 0 : n === 45 ? 32 : n + 1; }
    function prevN(n) { return n === 32 || n === 36 ? 31 : n <= 1 ? 1 : n - 1; }
    function next() {
      var sp = slides[S.i], now = performance.now(), lt = now - S.enterAt;
      if (S.fired < sp.X.nb) { S.fired++; S.B[S.fired] = lt; label(); return; }
      var n = nextN(sp.n); if (n) go(n, false, sp.n);
    }
    function prev() { go(prevN(slides[S.i].n), true); }
    function frame(now) {
      var sp = slides[S.i];
      drawSlide(S.i, now - S.enterAt, S.B, S.prev, S.settled, now, S.enterAt);
      requestAnimationFrame(frame);
    }
    /* kahoot link / PIN */
    function shortUrl(u) { return u.replace(/^https?:\/\//, '').replace(/\/$/, '').replace(/^www\./, ''); }
    function refreshKahoot(X) {
      var k = X.kahoot, u = KAH.url, s = shortUrl(u); k.addr.textContent = s.length > 25 ? s.slice(0, 24) + '…' : s;
      k.pin.textContent = KAH.pin || '';
      k.pin.parentNode.classList.toggle('set', !!KAH.pin);
      try {
        var qr = qrcode(0, 'M'); qr.addData(u); qr.make(); var n = qr.getModuleCount(), Z = 4, N = n + 2 * Z, d = '';
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + Z) + ',' + (r + Z) + 'h1v1h-1z';
        k.host.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 ' + N + ' ' + N + '" shape-rendering="crispEdges" width="100%" height="100%"><rect width="' + N + '" height="' + N + '" fill="' + C.paper + '"/><path d="' + d + '" fill="' + C.ink + '"/></svg>';
      } catch (e) { k.host.textContent = 'QR?'; }
    }
    deck.refreshKahoot = function () { refreshKahoot(slides[idxOf(31)].X); };
    function runLate() { slides.forEach(function (sp) { sp.X.late.forEach(function (f) { f(); }); }); refreshKahoot(slides[idxOf(31)].X); }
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
      else if (K === 'Home') go(1, false);
      else if (K === 'End') go(35, true);
      else if (K === 'f' || K === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
      else if (K === 'n' || K === 'N') notes.classList.toggle('on');
      else if (K === 'r' || K === 'R') go(sp.n, false, null);
      else if ((K === 'k' || K === 'K') && on31) { askText('Ссылка на игру Kahoot', KAH.url, function (u) { if (u && u.trim()) setKahootUrl(u.trim()); }); }
      else if ((K === 'p' || K === 'P') && on31) { askText('PIN игры Kahoot', KAH.pin, function (p) { KAH.pin = (p || '').trim(); refreshKahoot(sp.X); }); }
      else if ((K === 'o' || K === 'O') && on31) go(36, false, null);
      else if (on33 && /^[0-9]$/.test(K)) { sp.X.focus.push({ at: performance.now() - S.enterAt, k: K === '0' ? 10 : +K }); }
      else if (on33 && K === 'Escape') { sp.X.focus.push({ at: performance.now() - S.enterAt, k: 0 }); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    var x0 = null;
    window.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    window.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) (dx < 0 ? next : prev)(); });
    window.addEventListener('click', function (e) { if (e.target === document.documentElement || e.target === document.body || stage.contains(e.target)) next(); });
    window.addEventListener('hashchange', function () { var h = parseInt(location.hash.slice(1), 10); if (h > 0 && h !== slides[S.i].n && deck.byN[h]) go(h, false); });
    MX.ready.then(function () {
      runLate();
      var h = parseInt(location.hash.slice(1), 10); go(h > 0 && deck.byN[h] ? h : 1, false);
      requestAnimationFrame(frame);
    });
    deck.go = go; deck.next = next; deck.prev = prev; deck.state = S;
    return deck;
  }

  global.VoxDeck = { create: create, TYPES: TYPES, C: C };
})(window);
