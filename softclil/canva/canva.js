/* Soft CLIL - "Canva academic" deck engine + per-type layouts. No libraries.
   Content: ../scenario.js (window.CLIL_SC), sizes: ../assets/img/sizes.js (window.CLIL_IMG).
   Every scenario line in `lines` is ONE click; `auto` lines appear at slide entry (staggered 120 ms).
   Line markup: **Label:** at the start = bold term label; any other **term** = marker (y yellow / u purple underline / o pink / p lavender).
   Animations are CSS (transform / opacity / clip-path only); state = {n, step}, every element with data-k shows when step >= k. */
(function () {
  'use strict';
  var SC = window.CLIL_SC, IMG = window.CLIL_IMG || {}, TOTAL = 28;
  var QS = new URLSearchParams(location.search), CAP = QS.get('capture') === '1';
  var stage = document.getElementById('stage'), ctr = document.getElementById('ctr'), notes = document.getElementById('notes');
  var slides = [], cur = 0, step = 0, notesOn = false, outTimer = 0;

  /* ------------------------------------------------------------ helpers */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function fmt(s) { return esc(s).replace(/≠/g, '<span class="ne">≠</span>'); }
  function mk(tag, cls, parent, html, css) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (css) e.style.cssText = css;
    if (parent) parent.appendChild(e);
    return e;
  }
  function box(x, y, w, h) { return 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;' + (h != null ? 'height:' + h + 'px;' : ''); }
  function parse(raw) {
    var label = null, m = /^\*\*([^*]+:)\*\*\s*/.exec(raw);
    if (m) { label = m[1]; raw = raw.slice(m[0].length); }
    var segs = [], re = /\*\*([^*]+)\*\*/g, last = 0, mm, t = 0;
    while ((mm = re.exec(raw))) { if (mm.index > last) segs.push({ s: raw.slice(last, mm.index) }); segs.push({ s: mm[1], k: t++ }); last = mm.index + mm[0].length; }
    if (last < raw.length) segs.push({ s: raw.slice(last) });
    return { label: label, segs: segs };
  }
  function plain(raw) { return raw.replace(/\*\*/g, ''); }
  /* raw line -> html. Terms get one .hl span per word (the marker is drawn word by word, also across line breaks). */
  function rich(raw, kinds) {
    var P = parse(raw), h = '', wi = 0;
    if (P.label) {
      var lm = /^(\d\d)\s+(.*)$/.exec(P.label);
      h += '<b class="lb">' + (lm ? '<span class="num">' + lm[1] + '</span> ' + fmt(lm[2]) : fmt(P.label)) + '</b> ';
    }
    P.segs.forEach(function (g) {
      if (g.k == null) { h += fmt(g.s); return; }
      var kind = (kinds && kinds[g.k]) || 'y';
      h += g.s.split(/\s+/).filter(Boolean).map(function (w) { return '<span class="hl ' + kind + '" style="--i:' + (wi++) + '">' + fmt(w) + '</span>'; }).join(' ');
    });
    return h;
  }
  var TICK = '<svg class="tk" viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="29" fill="#3fae6a"/><path d="M16 30l9 9 17-20" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ------------------------------------------------------------ decorations */
  var BLOB1 = 'M0 0H360C395 62 372 128 318 168C262 210 285 262 225 300C168 336 70 318 0 350Z';
  var BLOB2 = 'M0 0H440C480 70 446 150 384 192C322 234 348 304 270 344C190 384 70 342 0 376Z';
  function blob(S, path, w, h, color, pos, flip, dl, fx, fy) {
    var d = mk('div', 'd', S, '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="transform:scale(' + flip + ')"><path d="' + path + '" fill="' + color + '"/></svg>', pos + '--dl:' + dl + 's;--fx:' + fx + 'px;--fy:' + fy + 'px;');
    return d;
  }
  function doodle(S, svg, pos, dl, fx, fy) { return mk('div', 'd', S, svg, pos + '--dl:' + dl + 's;--fx:' + fx + 'px;--fy:' + fy + 'px;'); }
  function ring(r, c) { return '<svg width="' + (2 * r + 8) + '" height="' + (2 * r + 8) + '"><circle cx="' + (r + 4) + '" cy="' + (r + 4) + '" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="5"/></svg>'; }
  function hatch(id, r, side) {   // grey hatched half disc, flat side on the stage edge
    var w = r, h = 2 * r, d = side === 'l' ? 'M0 0A' + r + ' ' + r + ' 0 0 1 0 ' + h + 'Z' : 'M' + w + ' 0A' + r + ' ' + r + ' 0 0 0 ' + w + ' ' + h + 'Z';
    return '<svg width="' + w + '" height="' + h + '"><defs><pattern id="' + id + '" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#f3f4f7"/><line x1="0" y1="0" x2="0" y2="12" stroke="#b9bdc9" stroke-width="4"/></pattern></defs><path d="' + d + '" fill="url(#' + id + ')"/></svg>';
  }
  function plus(c) { return '<svg width="40" height="40"><path d="M20 4V36M4 20H36" stroke="' + c + '" stroke-width="5" stroke-linecap="round"/></svg>'; }
  function dot(r, c) { return '<svg width="' + 2 * r + '" height="' + 2 * r + '"><circle cx="' + r + '" cy="' + r + '" r="' + r + '" fill="' + c + '"/></svg>'; }
  function decorate(S, n, th, bar) {
    var v = n % 2, i = 'h' + n;
    if (th === 'A') {
      if (v === 0) {
        blob(S, BLOB1, 420, 350, '#f6c6d0', 'left:0;top:0;', 1, 0, -120, -100);
        blob(S, BLOB2, 480, 376, '#c8cdea', 'right:0;bottom:0;', '-1,-1', .12, 120, 100);
        doodle(S, ring(46, '#f0a35e'), 'left:1660px;top:-54px;', .3, 0, -60);
        doodle(S, hatch(i, 64, 'l'), 'left:0;top:520px;', .4, -80, 0);
        doodle(S, plus('#9a6fd0'), 'left:22px;top:900px;', .5, -40, 0);
        doodle(S, dot(9, '#f0a35e'), 'left:1868px;top:180px;', .55, 40, 0);
      } else {
        blob(S, BLOB2, 480, 376, '#c8cdea', 'right:0;top:0;', '-1,1', 0, 120, -100);
        blob(S, BLOB1, 420, 350, '#f6c6d0', 'left:0;bottom:0;', '1,-1', .12, -120, 100);
        doodle(S, ring(46, '#f0a35e'), 'left:210px;top:-54px;', .3, 0, -60);
        doodle(S, hatch(i, 64, 'r'), 'right:0;top:520px;', .4, 80, 0);
        doodle(S, plus('#f0a35e'), 'left:1858px;top:900px;', .5, 40, 0);
        doodle(S, dot(9, '#9a6fd0'), 'left:30px;top:180px;', .55, -40, 0);
      }
    } else {
      if (v === 0) {
        blob(S, BLOB1, 420, 350, '#f6c6d0', 'right:0;bottom:0;', '-1,-1', 0, 120, 100);
        doodle(S, ring(40, '#f0a35e'), 'left:14px;top:176px;', .3, -60, 0);
        doodle(S, dot(10, '#9a6fd0'), 'left:1860px;top:176px;', .5, 40, 0);
      } else {
        blob(S, BLOB2, 480, 376, '#c8cdea', 'left:0;bottom:0;', '1,-1', 0, -120, 100);
        doodle(S, ring(40, '#f0a35e'), 'left:1862px;top:176px;', .3, 60, 0);
        doodle(S, dot(10, '#e0708a'), 'left:30px;top:176px;', .5, -40, 0);
      }
    }
  }

  /* ------------------------------------------------------------ per-slide config
     th: theme A (pastel blobs) / B (navy header band); m: mirror (text right, picture left);
     body [x,y,w,h] flex box (content centred vertically); photo [x,y,w,h]; props [src, cx, cy, height, rotation];
     K: marker kinds by line index; L: per-line options. */
  var STD_BODY = [80, 185, 1170, 830], STD_PHOTO = [1330, 185, 510, 400];
  function cfgOf(n) { var c = CFG[n] || {}; c.body = c.body || STD_BODY; c.photo = c.photo || STD_PHOTO; c.th = c.th || 'A'; c.bar = c.bar == null ? (c.th === 'A' && n % 2 === 1) : c.bar; return c; }
  var CFG = {
    2: { fs: 60, K: { 2: ['o'] }, L: { 2: { cls: 'big' } }, props: [['pie', 1470, 850, 250, -6], ['lantern', 1745, 830, 330, 5]] },
    3: { K: { 3: ['u'] }, L: { 2: { chips: 1 } }, props: [['books', 1590, 850, 300, 4]] },
    4: { fs: 52, m: 1, props: [['compass', 1590, 850, 320, -8]] },
    5: { th: 'B', fs: 56, props: [['dictionary', 1590, 850, 260, 5]] },
    6: { m: 1, mark: 'dot', props: [['dombyra', 1450, 850, 290, 5], ['yurt', 1730, 860, 230, -3]] },
    7: { fs: 52, th: 'B', props: [['magnifier', 1590, 850, 240, 12]] },
    8: { fs: 60, K: { 1: [], 2: ['y'] }, props: [['pie', 1470, 850, 250, -6], ['lantern', 1745, 830, 330, 5]] },
    9: { L: { 0: { cls: 'big' }, 2: { chips: 1, bd: 1 } }, props: [['puzzle', 1590, 850, 280, 8]] },
    10: { m: 1, fs: 56, props: [['saukele', 1480, 830, 330, -4], ['bubbles', 1700, 850, 200, 4]] },
    11: { th: 'B', fs: 56, props: [['puzzle', 1590, 850, 250, 6]] },
    12: { fs: 62, props: [['handshake', 1590, 850, 260, -4]] },
    13: { fs: 60, props: [['phone', 1480, 840, 300, -6], ['passport', 1730, 850, 240, 7]] },
    14: { th: 'B', m: 1, fs: 50, props: [['magnifier', 1590, 850, 240, -10]] },
    15: { photo: [680, 410, 560, 310], props: [['kese', 360, 565, 230, -4], ['teacup', 1560, 565, 215, 4]] },
    16: { fs: 52, m: 1, mark: 'n', props: [['yurt', 1470, 860, 240, -3], ['kese', 1740, 850, 220, 5]] },
    17: { fs: 68, L: { 0: { cls: 'big strike fit' }, 1: { cls: 'big' } }, props: [['books', 1590, 850, 300, -4]] },
    18: { fs: 52, dense: 1, body: [80, 185, 1760, 670], photo: [1180, 872, 660, 158], props: [['baursak', 230, 952, 160, -6], ['dombyra', 470, 952, 170, 6], ['saukele', 640, 952, 170, -4]] },
    19: { fs: 54, th: 'B', dense: 1, body: [80, 172, 1760, 858], photo: [1590, 14, 260, 128], props: [['microphone', 110, 100, 140, 8], ['masks', 270, 100, 110, -6]] },
    20: { fs: 52, m: 1, props: [['newspaper', 1450, 850, 250, 5], ['headphones', 1740, 850, 290, -6]] },
    21: { fs: 58, K: { 1: ['y', 'u', 'y'] }, props: [['laptop', 1490, 850, 230, 3], ['headphones', 1760, 850, 280, -6]] },
    22: { fs: 50, th: 'B', dense: 1, mark: 'tick', body: [80, 185, 1760, 640], photo: [1080, 850, 760, 182], props: [['stamp', 300, 940, 160, -5], ['compass', 640, 940, 170, 7]] },
    23: { fs: 50, th: 'B', dense: 1, mark: 'nr', body: [80, 172, 1760, 858], photo: [1590, 14, 260, 128], props: [['stamp', 110, 90, 110, 6], ['hourglass', 290, 100, 140, -4]] },
    24: { th: 'B', fs: 48, props: [['dictionary', 1590, 850, 260, 5]] },
    25: { fs: 54, th: 'B', dense: 1, mark: 'plus', body: [80, 172, 1760, 858], photo: [1590, 14, 260, 128], props: [['students', 150, 100, 150, 3]] },
    26: { th: 'B', fs: 58, props: [['students', 1470, 850, 260, 3], ['bubbles', 1740, 850, 220, -6]] },
    27: { th: 'B', props: [['newspaper', 1590, 850, 240, 5]] }
  };

  /* ------------------------------------------------------------ slide building */
  function mx(c, x, w) { return c.m ? 1920 - x - w : x; }
  function addPhoto(S, c, sc) {
    var p = c.photo, e = mk('div', 'ph', S, '<img alt="" data-src="img/' + sc.scene + '.webp" decoding="async">', box(mx(c, p[0], p[2]), p[1], p[2], p[3]));
    return e;
  }
  function addProps(S, c, sc, base) {
    (c.props || []).forEach(function (p, i) {
      var r = IMG[p[0]] || [1, 1], h = p[3], w = Math.round(h * r[0] / r[1]), cx = c.m ? 1920 - p[1] : p[1];
      mk('div', 'prop', S, '<img alt="" data-src="../assets/img/' + p[0] + '.webp" style="width:100%;height:100%;display:block">',
        box(Math.round(cx - w / 2), Math.round(p[2] - h / 2), w, h) + '--r:' + (c.m ? -p[4] : p[4]) + 'deg;--dl:' + ((base || .9) + i * .18) + 's');
    });
  }
  function bodyEl(S, c, cls) { var b = c.body; return mk('div', 'body ' + (c.dense ? 'dense ' : '') + (cls || ''), S, null, box(mx(c, b[0], b[2]), b[1], b[2], b[3]) + (c.fs ? '--fs:' + c.fs + 'px;' : '')); }
  function lineEl(parent, raw, k, c, i, extra) {
    var o = (c.L && c.L[i]) || {}, e = mk('div', 'ln ' + (o.cls || '') + (extra ? ' ' + extra : ''), parent, rich(raw, c.K && c.K[i]));
    e.setAttribute('data-k', k); e.setAttribute('data-line', i);
    if (/\bstrike\b/.test(o.cls || '')) e.classList.add('strike');
    return e;
  }
  function chipLine(parent, raw, k, c, i, bd) {
    var j = raw.lastIndexOf(': '), pre = raw.slice(0, j + 1), items = raw.slice(j + 2).split(' · ');
    var e = mk('div', 'ln', parent, '<span class="pre">' + esc(pre) + '</span> <div class="chips" data-join=" · ">' + items.map(function (t, q) { return '<span class="chip' + (bd ? ' bd' : '') + '" style="--i:' + q + '">' + esc(t) + '</span>'; }).join('') + '</div>');
    e.setAttribute('data-k', k); e.setAttribute('data-line', i);
    return e;
  }
  function panel(parent, k, cls, css) { var p = mk('div', 'pn ' + (cls || ''), parent, null, css); p.setAttribute('data-k', k); return p; }
  function subEls(c, sc) {
    if (sc.type === 'refs' || sc.type === 'cover') return [];
    return sc.auto.filter(function (a) { return a.trim().toLowerCase() !== sc.title.trim().toLowerCase(); });
  }
  function ln0(parent, text, cls) { var e = mk('div', 'ln ' + cls, parent, esc(text)); e.setAttribute('data-k', 0); e.setAttribute('data-auto', 1); return e; }

  var TYPES = {};
  TYPES.ideas = function (S, c, sc) {
    var b = bodyEl(S, c), pn = panel(b, 1, 'stack'), lines = sc.lines, pills = c.pills;
    if (sc.n === 13) {
      lineEl(pn, lines[0], 1, c, 0);
      var row = mk('div', 'pillrow', b);
      for (var q = 1; q < lines.length; q++) { var pe = mk('div', 'ln pill', row, esc(lines[q])); pe.setAttribute('data-k', q + 1); pe.setAttribute('data-line', q); }
      return;
    }
    lines.forEach(function (raw, i) {
      var o = (c.L && c.L[i]) || {};
      if (o.chips) chipLine(pn, raw, i + 1, c, i, o.bd); else lineEl(pn, raw, i + 1, c, i);
    });
  };
  TYPES.quote = function (S, c, sc) {
    var b = bodyEl(S, c), pn = panel(b, 1, 'qt');
    var st = mk('div', 'stack', pn);
    sc.lines.forEach(function (raw, i) {
      if (sc.n === 12 && i === 0) return;   // line 1 = the title itself (its marker is drawn on click 1)
      lineEl(st, raw, i + 1, c, i, 'q' + (i ? ' k2' : ''));
    });
    if (sc.n === 12) { pn.setAttribute('data-k', 2); }
  };
  TYPES.list = function (S, c, sc) {
    var b = bodyEl(S, c), subs = subEls(c, sc), hasSub = subs.length > 0;
    var pn = panel(b, hasSub ? 0 : 1, 'list m-' + (c.mark || 'n'));
    subs.forEach(function (t) { ln0(pn, t, 'sub'); });
    sc.lines.forEach(function (raw, i) {
      var e = lineEl(pn, raw, i + 1, c, i, 'li');
      if (c.mark === 'tick') e.insertAdjacentHTML('afterbegin', TICK);
    });
  };
  TYPES.steps = function (S, c, sc) {
    var b = bodyEl(S, c), subs = subEls(c, sc);
    subs.forEach(function (t) { ln0(b, t, 'sub').style.cssText = 'text-align:center;margin-bottom:22px'; });
    var col = mk('div', 'stack', b), ac = ['#3d6fc4', '#9a6fd0', '#e0708a'];
    sc.lines.forEach(function (raw, i) {
      var e = lineEl(col, raw, i + 1, c, i, 'pn step'); e.style.setProperty('--ac', ac[i % 3]);
    });
  };
  TYPES.cards = function (S, c, sc) {
    var b = bodyEl(S, c), col = mk('div', 'stack', b), ac = ['#3d6fc4', '#9a6fd0', '#e0708a', '#f0a35e'];
    var chk = sc.n === 24;
    sc.lines.forEach(function (raw, i) {
      var last = sc.n === 11 && i === 2;
      var e = lineEl(col, raw, i + 1, c, i, last ? 'banner' : 'pn card' + (chk ? ' chkc big' : ''));
      if (!last) e.style.setProperty('--ac', ac[i % 4]);
      if (chk) e.insertAdjacentHTML('beforeend', TICK);
    });
  };
  TYPES.compare = function (S, c, sc) {
    var top = panel(mk('div', '', S, null, 'position:absolute;z-index:5;' + box(80, 185, 1760, 200)), 1, '', 'height:100%;display:flex;align-items:center');
    top.parentNode.style.cssText += 'display:block';
    lineEl(top, sc.lines[0], 1, c, 0);
    var ac = ['#3d6fc4', '#e0708a'];
    var halves = [[80, 'kese', 0], [1280, 'teacup', 1]];
    halves.forEach(function (h) { mk('div', 'half', S, null, box(h[0], 410, 560, 310) + 'background:' + (h[2] ? '#fdeef1' : '#e9f0fb') + ';--ac:' + ac[h[2]]); });
    var bot = mk('div', '', S, null, 'position:absolute;z-index:5;' + box(80, 750, 1760, 280));
    var pn = panel(bot, 2, '', 'height:100%;display:flex;align-items:center');
    chipLine(pn, sc.lines[1], 2, c, 1, false);
  };
  TYPES.refs = function (S, c, sc) {
    var b = bodyEl(S, c), pn = panel(b, 0, 'refs'), col = pn;
    sc.auto.slice(1).forEach(function (t) { var e = mk('div', 'ln ref', col, esc(t)); e.setAttribute('data-k', 0); e.setAttribute('data-auto', 1); });
    pn.setAttribute('data-k', 0);
  };
  TYPES.cover = function (S, c, sc) {
    var close = sc.n === 28;
    if (!close) {
      var top = mk('div', 'cv cv-top', S);
      sc.auto.slice(0, 2).forEach(function (t, i) { var e = ln0(top, t, i ? 'u' : ''); e.style.fontSize = '36px'; });
      var col = mk('div', 'cv', S, null, 'display:flex;flex-direction:column;justify-content:center;gap:26px;' + box(90, 190, 1080, 560));
      ln0(col, sc.auto[2], 'cv-title'); ln0(col, sc.auto[3], 'cv-subt');
      var by = mk('div', 'cv', S, null, 'display:flex;flex-direction:column;gap:6px;' + box(90, 800, 1080, 230));
      ln0(by, 'Presented by:', 'cv-by xt'); ln0(by, sc.auto[4], 'cv-name'); ln0(by, 'Atyrau, 2026', 'cv-place xt');
    } else {
      var col2 = mk('div', 'cv', S, null, 'display:flex;flex-direction:column;justify-content:center;gap:40px;' + box(90, 190, 1080, 700));
      var t1 = mk('div', 'ln cv-title', col2, esc(sc.lines[0])); t1.setAttribute('data-k', 1); t1.setAttribute('data-line', 0);
      var t2 = mk('div', 'ln cv-q', col2, esc(sc.lines[1])); t2.setAttribute('data-k', 2); t2.setAttribute('data-line', 1);
    }
  };

  function buildSlide(n) {
    var sc = SC[n], c = cfgOf(n), cover = sc.type === 'cover';
    var S = mk('section', 'slide t-' + c.th, stage); S.setAttribute('data-n', n);
    if (cover) { c.th = 'A'; S.className = 'slide t-A'; }
    decorate(S, n, c.th, c.bar);
    if (c.th === 'B') mk('div', 'band', S);
    if (c.bar || cover) mk('div', 'bar', S);
    if (!cover) {
      var h = mk('h1', 'ttl', S, '<span class="t">' + (n === 12 ? rich('**' + sc.title + '**') : esc(sc.title)) + '</span>');
      if (n === 12) { h.setAttribute('data-k', 1); h.setAttribute('data-line', 0); }
    }
    if (cover) c.photo = [1230, 230, 590, 540], c.props = [['globe', 1330, 790, 400, 6]];
    if (n === 27) { c.body = [80, 185, 1330, 830]; c.photo = [1470, 185, 370, 300]; c.props = [['newspaper', 1655, 660, 240, 5]]; }
    TYPES[sc.type === 'cover' ? 'cover' : sc.type](S, c, sc);
    addPhoto(S, c, sc); addProps(S, c, sc, cover ? 1.3 : .9);
    slides[n] = S;
    return S;
  }

  /* ------------------------------------------------------------ engine */
  function kEls(S) { return Array.prototype.slice.call(S.querySelectorAll('[data-k]')); }
  function render(n, st, enter) {
    var S = slides[n], els = kEls(S), a = 0;
    els.forEach(function (e) {
      var k = +e.getAttribute('data-k');
      if (enter && k === 0) { e.style.transitionDelay = (e.classList.contains('pn') ? 650 : 760 + (a++) * 120) + 'ms'; }
      e.classList.toggle('in', k <= st);
    });
  }
  function loadImgs(n) {
    [n - 1, n, n + 1].forEach(function (m) {
      var S = slides[m]; if (!S) return;
      Array.prototype.forEach.call(S.querySelectorAll('img[data-src]'), function (im) { if (!im.getAttribute('src')) im.setAttribute('src', im.getAttribute('data-src')); });
    });
  }
  function clamp(n) { return Math.max(1, Math.min(TOTAL, n)); }
  function show(n, st, replay) {
    n = clamp(n); st = Math.max(0, Math.min(SC[n].lines.length, st));
    var changed = n !== cur;
    if (changed || replay) {
      if (!slides[n]) buildSlide(n);
      loadImgs(n);
      var S = slides[n], old = slides[cur];
      if (old && old !== S) {
        old.classList.remove('on', 'play'); old.classList.add('out');
        (function (o) { setTimeout(function () { o.classList.remove('out'); }, 380); })(old);
      }
      kEls(S).forEach(function (e) { e.classList.remove('in'); e.style.transitionDelay = ''; });
      S.classList.remove('out', 'play'); S.classList.add('on');
      void S.offsetWidth;
      S.classList.add('play');
      cur = n; step = st;
      render(n, st, true);
    } else { step = st; render(n, st, false); }
    ctr.textContent = n + ' / ' + TOTAL;
    try { history.replaceState(null, '', '#' + n); } catch (e) { location.hash = n; }
    if (notesOn) drawNotes();
  }
  function next() { var L = SC[cur].lines.length; if (step < L) show(cur, step + 1); else if (cur < TOTAL) show(cur + 1, 0); }
  function back() { if (step > 0) show(cur, step - 1); else if (cur > 1) show(cur - 1, SC[cur - 1].lines.length); }
  function drawNotes() {
    var sc = SC[cur];
    notes.innerHTML = '<h3>' + cur + '. ' + esc(sc.title) + '</h3><div class="clk">' + esc(sc.clock) + ' · click ' + step + ' / ' + sc.lines.length + '</div>' +
      '<h4>Say</h4><p>' + esc(sc.say) + '</p><h4>Clicks</h4><ol>' + (sc.lines.length ? sc.lines.map(function (l, i) { return '<li class="' + (i + 1 < step ? 'done' : i + 1 === step ? 'cur' : '') + '">' + esc(plain(l)) + '</li>'; }).join('') : '<li>(no clicks - everything appears by itself)</li>') + '</ol>';
  }
  function fit() { var s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = 'scale(' + s + ')'; }
  function fullscreen() {
    try {
      var d = document, p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key, used = true;
    if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageDown') next();
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') back();
    else if (k === 'Home') show(1, 0);
    else if (k === 'End') show(TOTAL, SC[TOTAL].lines.length);
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 'n' || k === 'N') { notesOn = !notesOn; notes.hidden = !notesOn; if (notesOn) drawNotes(); }
    else if (k === 'r' || k === 'R') show(cur, 0, true);
    else used = false;
    if (used) e.preventDefault();
  });
  document.getElementById('page').addEventListener('click', function () { next(); });
  addEventListener('resize', fit);
  addEventListener('hashchange', function () { var n = parseInt(location.hash.slice(1), 10); if (n && n !== cur) show(n, 0); });

  if (CAP && QS.get('anim') !== '1') stage.classList.add('instant');
  fit();
  for (var i = 1; i <= TOTAL; i++) buildSlide(i);   // DOM only; pictures stay lazy (data-src)
  if (CAP) window.CANVA_DECK = {
    slides: slides,
    go: function (n, st) { show(n, st == null ? SC[clamp(n)].lines.length : st); },
    state: function () { return { n: cur, step: step, steps: SC[cur].lines.length, total: TOTAL }; }
  };
  var start = parseInt(location.hash.slice(1), 10);
  show(start >= 1 && start <= TOTAL ? start : 1, 0, true);
})();
