/**
 * MXDeck — presentation layer on top of mx.js (marvix.motion style). Load AFTER mx.js, with mx.css. No other deps, offline.
 *
 *   <link rel="stylesheet" href="../lib/mx.css"><div id="stage"></div>
 *   <script src="../lib/mx.js"></script><script src="../lib/mx-deck.js"></script>
 *   <script>MXDeck.create({ title:'Тақырып', slides:[ {preset:'hook', headline:'...', hero:'a.svg', notes:'...'}, ... ] })</script>
 *
 * GRAMMAR (baked into every slide, see STYLE.md): enter = camera pull-back settle (cam.from -> 1, outCubic/outExpo 1.2-1.7 s),
 * then a slow +2 % breath; staged reveals on BEATS; exit = push-in (ease-in, `exit` ms, default 330, +16 %) then a HARD CUT.
 * The whole deck is ONE deterministic MX timeline (slide i starts at S[i] = sum of previous dur+exit), so
 *   ?capture=1 + window.MX.seek(ms)  renders every beat auto-advanced at its default pause (MX.duration = deck total).
 *   node marvix/tools/capture.mjs marvix/template/index.html out --w 1920 --h 1080 --fps 30 --dur <MX.duration>
 *
 * KEYS: Right/Space/PageDown/Enter/Down = next beat, or (no more beats) exit push-in + next slide | Left/PageUp/Backspace/Up =
 *   previous slide (settled) | Home/End | F fullscreen | N speaker notes | R replay slide | A autoplay | #n in the URL opens slide n.
 *   Touch: swipe left/right.
 *
 * MXDeck.create(opts)
 *   stage '#stage'   w,h (default 1920x1080)  orient:'portrait' -> 1080x1920   title (furniture, top-left)   fps (autoMB scale, 60)
 *   transition 'cut'   default transition into every slide    exit 330   default exit ms     grain .05   furniture true
 *   slides: [ SLIDE... ]
 *
 * SLIDE (plain data) = { preset, ...preset keys, plus the common keys below }
 *   preset       one of the names below (MXDeck.presets)
 *   beats        [0, t1, t2..] slide-local ms at which each beat starts revealing. beats[0] is always 0 (auto). The clock waits
 *                at every beat start (and at `dur`) for a key press; autoplay/capture never wait. Missing -> preset default.
 *   dur          ms before the exit push-in starts (default = preset dur, grows if you move beats later)
 *   exit         exit push-in length in ms (0 = none; last slide has none)
 *   transition   'cut'|'flash'|'blurCut'|'whip'|'defocus'  = the cut INTO this slide (flash = white burst, blurCut = blur step,
 *                whip = vertical whip pan, defocus = new slide arrives out of focus)
 *   palette      'cream'|'noir'|'concrete'|'white'|'black' or an object overriding {bg,ink,mute,acc,acc2,hot,red,line,dim}
 *   pace         ms per spoken word for karaoke (default per preset ~200)        times  explicit karaoke word times (ms) for the main text
 *   cam          {from:1.4, in:1500, ease:'outCubic', origin:'50% 50%', breathe:.02, push:.16}   camera override
 *   notes        speaker notes (N key)          loop:true  (gallery slides: wrap the clock instead of waiting)
 *   furniture:false  hide the title/number micro text
 *
 * PRESETS (keys; strings may contain \n; images are URLs relative to the page; every key is optional)
 *   hook          noir     hero  headline  caption  giant (blurred DOF word)  beats [0, caption]
 *   pillKaraoke   cream    hero  pill  title  body  props:[{src,x,y,w,h,edge:'left'|'right'|'top'|'bottom'}]  dots(4) page(1)  beats [0, body]
 *   statement     cream    hero  line (white, shadowed)  key (gradient words)  dof (giant blurred word)  beats [0, key]
 *   impact        noir     hero  label (decoded mono)  title (tracking tightens)  key (gold word)  sub  beats [0, key]
 *   connectTwo    cream    a:{src,label}  b:{src,label}  top  text (pill karaoke)  body  beats [0, pill, body]
 *   editorialQuote cream   quote  mark (phrase inverted)  author  script (hand-written)  tag('004')  rail  beats [0, author+punch]
 *   concreteStop  concrete object  title (serif word by word)  giant (condensed word)  spec:['top-left','top-right','bottom']  beats [0, giant]
 *   phoneProof    white    text  key (orange marker)  screen:{name,stat,sub,lines}  note  beats [0, marker]
 *   finale        black    quote  author  cta  beats [0, author]       (fade from black 1.6 s linear, oval vignette, no exit)
 *   Custom preset: MXDeck.register('name', {palette, dur, beats:[0,..], cam:{...}, furniture}, function build(X, c){ ... })
 *     X: scene (MX scene: anim/karaoke/typeChars/decode/marker/draw/...), cam (parent element), pal, W,H,port,k (font scale),
 *     Z.obj / Z.txt zones, beat(i), kt(text,at,pace), box(css,html), t(css,text), img(src,x,y,w,h), col(css), blk(parent,css,html),
 *     svg(css,inner), fit(text,maxPx,widthPx,ratio), dur, ex.
 *
 * AUTHORING A SLIDE (5 lines):
 *   { preset:'statement', hero:'a/eye.svg', line:'Назар — валюта', key:'ең қымбат', dof:'назар',
 *     beats:[0, 2200], transition:'flash', notes:'Айтатын сөз...' }
 *
 * API: MXDeck.create() -> {reel, slides:[{S,dur,ex,beats}], total, go(i), next(), prev()}; also window.MX.deck.
 */
(function (global) {
  'use strict';
  var MX = global.MX;
  if (!MX) throw new Error('MXDeck: load mx.js first');
  var CAPTURE = MX.capture;
  var PRESETS = {};

  /* ------------------------------------------------------------------ palettes */
  var PAL = {
    cream: { bg: '#f8e0c6', ink: '#151107', mute: '#c8b9a8', acc: '#fa8c00', acc2: '#f58f2c', hot: '#fc5c00', red: '#b60712', line: 'rgba(150,100,60,.45)', dim: '#3b3027', vig: .26 },
    noir: { bg: '#070706', ink: '#fdfbfc', mute: '#6e6b68', acc: '#e9963f', acc2: '#fbe8bf', hot: '#fc5c00', red: '#c1121f', line: 'rgba(255,255,255,.3)', dim: '#a2a09e', vig: .55 },
    concrete: { bg: '#c3c3c3', ink: '#171516', mute: '#9c9c9c', acc: '#ff5a14', acc2: '#ff5a14', hot: '#ff5a14', red: '#c1121f', line: 'rgba(23,21,22,.5)', dim: '#3a3a3a', vig: .32 },
    white: { bg: '#f6f5f2', ink: '#111111', mute: '#c9c6c0', acc: '#fa8c00', acc2: '#ffb347', hot: '#fc5c00', red: '#b60712', line: 'rgba(0,0,0,.25)', dim: '#4a4743', vig: .12 },
    black: { bg: '#000000', ink: '#fdfbfc', mute: '#5c5a58', acc: '#c1121f', acc2: '#e9963f', hot: '#c1121f', red: '#c1121f', line: 'rgba(255,255,255,.3)', dim: '#a2a09e', vig: .7 }
  };
  var BGX = { // paper / concrete textures (pure CSS)
    cream: 'repeating-linear-gradient(90deg,rgba(150,100,50,.06) 0 1px,transparent 1px 120px),',
    concrete: 'radial-gradient(ellipse at 30% 20%,rgba(255,255,255,.28),transparent 60%),radial-gradient(ellipse at 80% 90%,rgba(0,0,0,.14),transparent 55%),',
    noir: 'radial-gradient(ellipse at 50% 40%,rgba(255,255,255,.05),transparent 65%),'
  };

  /* ----------------------------------------------------------------------- css */
  var CSS = '.mxd-a{position:absolute}.mxd-slide{position:absolute;inset:0;overflow:hidden}' +
    '.mxd-img img{display:block;width:100%;height:100%;object-fit:contain}.mxd-sh img{filter:drop-shadow(0 18px 22px rgba(60,30,10,.38))}' +
    '.mxd-gold{background:linear-gradient(180deg,#e8933a 0%,#f0ac52 30%,#f6cf8a 70%,#fbe8bf 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}' +
    '.mxd-gk .mx-w{background:linear-gradient(90deg,#ff8a2a,#ffc24a 50%,#ff8a2a);background-size:200% 100%;background-position:calc(var(--g,0)*100%) 0;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;padding-right:.02em}' +
    '.mxd-micro{font:400 13px/1 var(--mx-mono-kk);letter-spacing:.12em;text-transform:uppercase;opacity:.5}' +
    '.mxd-ui{position:fixed;right:14px;bottom:10px;font:11px/1 var(--mx-mono-kk);color:#fff;background:rgba(0,0,0,.5);padding:5px 9px;border-radius:99px;opacity:.4;z-index:99;pointer-events:none;transition:opacity .3s}' +
    '.mxd-hint{position:fixed;left:14px;bottom:10px;font:11px/1 var(--mx-mono-kk);color:#fff;background:rgba(0,0,0,.5);padding:5px 9px;border-radius:99px;opacity:.7;z-index:99;pointer-events:none;transition:opacity 1s}' +
    '.mxd-notes{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);width:min(900px,86vw);padding:16px 22px;border-radius:14px;background:rgba(10,10,10,.88);color:#f3efe8;font:400 18px/1.45 var(--mx-sans);z-index:98;display:none;white-space:pre-wrap}' +
    '.mxd-notes.on{display:block}.mxd-notes b{display:block;font:700 11px/1 var(--mx-mono-kk);letter-spacing:.14em;color:#fa8c00;margin-bottom:8px}' +
    'html.mx-capture .mxd-ui,html.mx-capture .mxd-hint,html.mx-capture .mxd-notes{display:none!important}';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  /* -------------------------------------------------------------------- utils */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>'); }
  function px(n) { return Math.round(n * 100) / 100 + 'px'; }
  function words(s) { return String(s || '').trim().split(/\s+/).filter(Boolean); }
  function merge(a, b) { var r = {}, k; for (k in a) r[k] = a[k]; for (k in b) if (b[k] !== undefined) r[k] = b[k]; return r; }
  function register(name, defaults, build) { PRESETS[name] = { name: name, defaults: defaults, build: build }; return PRESETS[name]; }

  /* ------------------------------------------------------------------- create */
  function create(o) {
    o = o || {};
    var port = o.orient === 'portrait', W = o.w || (port ? 1080 : 1920), H = o.h || (port ? 1920 : 1080); port = H > W;
    var k = port ? .64 : 1;
    var Z = port ? { obj: { x: 70, y: 90, w: 940, h: 820 }, txt: { x: 90, y: 960, w: 900, h: 800 } }
      : { obj: { x: 90, y: 80, w: 830, h: 920 }, txt: { x: 1000, y: 150, w: 800, h: 780 } };
    var stageEl = document.querySelector(o.stage || '#stage');
    var specs = [], total = 0, n = o.slides.length;
    o.slides.forEach(function (s, i) {
      var p = PRESETS[s.preset]; if (!p) throw new Error('MXDeck: unknown preset ' + s.preset);
      var d = p.defaults, c = merge(d, s), db = d.beats || [0], beats = (s.beats || db).slice();
      for (var j = beats.length; j < db.length; j++) beats[j] = db[j];
      beats[0] = 0; c.beats = beats;
      var tail = (d.dur || 6000) - (db[db.length - 1] || 0);
      c.dur = s.dur != null ? s.dur : Math.max(d.dur || 6000, beats[beats.length - 1] + tail);
      c.ex = (i === n - 1 && s.exit == null) ? 0 : (s.exit != null ? s.exit : (o.exit != null ? o.exit : 330));
      c.p = p; c.S = total; c.i = i; total += c.dur + c.ex; specs.push(c);
    });
    var reel = MX.reel({ stage: o.stage || '#stage', w: W, h: H, duration: total, fps: 60, loop: false, ui: false, autoplay: false });
    MX.grain(null, { opacity: o.grain == null ? .05 : o.grain, fps: 24 });

    specs.forEach(function (c, i) {
      var pal = merge(PAL[c.palette || 'cream'] || PAL.cream, typeof c.palette === 'object' ? c.palette : null), p = c.p;
      var sec = document.createElement('section'); sec.className = 'mxd-slide';
      sec.style.background = (BGX[typeof c.palette === 'string' ? c.palette : 'cream'] || '') + 'linear-gradient(' + pal.bg + ',' + pal.bg + ')';
      var cam = document.createElement('div'); cam.className = 'mx-cam'; sec.appendChild(cam); reel.world.appendChild(sec);
      var scene = reel.scene(sec, { start: c.S, end: c.S + c.dur + c.ex });
      var X = makeX(reel, scene, sec, cam, c, pal, { W: W, H: H, port: port, k: k, Z: Z, n: n });
      p.build(X, c);
      var cm = merge({ from: 1.4, in: 1500, ease: 'outCubic', origin: '50% 50%', breathe: .02, push: .16 }, merge(p.defaults.cam || {}, c.cam || {}));
      var sc = [[0, cm.from], [cm.in, 1, cm.ease], [Math.max(cm.in + 1, c.dur), 1 + cm.breathe, 'linear']];
      if (c.ex > 0) sc.push([c.dur + c.ex, (1 + cm.breathe) * (1 + cm.push), 'in']);
      scene.cam({ scale: sc }, { origin: cm.origin });
      if (c.furniture !== false && o.furniture !== false && p.defaults.furniture !== false) {
        var dark = c.palette === 'noir' || c.palette === 'black', fc = dark ? '#fdfbfc' : pal.ink;
        var m1 = X.box('left:' + W * .04 + 'px;top:' + H * .045 + 'px;color:' + fc, esc(o.title || ''), 'mxd-micro');
        var m2 = X.box('right:' + W * .04 + 'px;bottom:' + H * .045 + 'px;color:' + fc, (i + 1 < 10 ? '0' : '') + (i + 1) + ' / ' + (n < 10 ? '0' : '') + n, 'mxd-micro');
        scene.anim(m1, { opacity: [[300, 0], [700, .5]] }); scene.anim(m2, { opacity: [[300, 0], [700, .5]] });
        m1.style.opacity = 0; m2.style.opacity = 0; m1.style.zIndex = m2.style.zIndex = 21;
      }
      MX.vignette(sec, { strength: pal.vig });
      // transition into this slide (cut = nothing)
      var tr = i > 0 ? (c.transition || o.transition || 'cut') : 'cut';
      if (tr === 'flash') reel.flash({ at: c.S });
      else if (tr === 'blurCut') reel.blurCut({ at: c.S, hold: 300, px: 24 });
      else if (tr === 'whip') reel.whip({ at: c.S, dir: 'up', dur: 380 });
      else if (tr === 'defocus') reel.defocus({ at: c.S, in: 50, out: 500, px: 20 });
    });
    reel.seek(0);

    /* ------------------------------------------------------------- interactive */
    var api = { reel: reel, total: total, W: W, H: H, slides: specs.map(function (c) { return { S: c.S, dur: c.dur, ex: c.ex, beats: c.beats, notes: c.notes, preset: c.preset }; }) };
    var S = { i: 0, lt: 0, r: 0, auto: false, last: 0, cyc: 0 }, ui, notes, hint;
    var nb = function (c) { return c.beats.length; };
    function hold(c, r) { return r < nb(c) ? (c.beats[r + 1] != null ? c.beats[r + 1] : c.dur) : c.dur + c.ex; }
    function cap() { var c = specs[S.i]; return S.auto ? c.dur + c.ex : hold(c, S.r); }
    function render() { reel.seek(specs[S.i].S + S.lt); }
    function label() {
      if (!ui) return; var c = specs[S.i], beat = Math.min(S.r + 1, nb(c));
      ui.textContent = (S.i + 1) + ' / ' + n + (nb(c) > 1 ? '  ·  ' + beat + '/' + nb(c) : '') + (S.auto ? '  ·  AUTO' : '');
      if (notes) notes.innerHTML = '<b>' + (S.i + 1) + ' / ' + n + ' · ' + esc(c.preset).toUpperCase() + '</b>' + esc(c.notes || '—');
      if (history.replaceState) history.replaceState(null, '', '#' + (S.i + 1));
    }
    function go(i, settled) {
      i = Math.max(0, Math.min(n - 1, i)); var c = specs[i]; S.i = i; S.cyc = 0;
      if (settled) { S.lt = c.dur; S.r = nb(c) - 1; } else { S.lt = 0; S.r = 0; }
      S.last = performance.now(); render(); label();
    }
    function next() {
      var c = specs[S.i]; S.auto = false;
      if (S.r < nb(c)) S.r++;
      if (c.loop && S.r >= nb(c)) S.lt = Math.max(S.lt, c.dur);   // looping (gallery) slides leave at once
      label();
    }
    function prev() { S.auto = false; go(S.i > 0 ? S.i - 1 : 0, true); }
    function tick(now) {
      var dt = Math.min(100, now - S.last); S.last = now;
      var c = specs[S.i], cp = cap();
      if (S.lt < cp) S.lt = Math.min(cp, S.lt + dt);
      if (c.loop && S.lt >= c.dur && (S.r < nb(c) || S.auto) && !(S.auto && ++S.cyc > 1)) { S.lt = 0; }
      else if (c.ex > 0 && S.lt >= c.dur + c.ex && (S.r >= nb(c) || S.auto)) {
        if (S.i < n - 1) { var a = S.auto; go(S.i + 1); S.auto = a; label(); return requestAnimationFrame(tick); }
      }
      if (S.auto && S.i === n - 1 && S.lt >= c.dur) { S.auto = false; label(); }
      render(); requestAnimationFrame(tick);
    }
    api.go = go; api.next = next; api.prev = prev; api.state = S;
    MX.deck = api;
    if (CAPTURE) return api;

    ui = document.createElement('div'); ui.className = 'mxd-ui'; document.body.appendChild(ui);
    notes = document.createElement('div'); notes.className = 'mxd-notes'; document.body.appendChild(notes);
    hint = document.createElement('div'); hint.className = 'mxd-hint'; hint.textContent = '→ келесі · ← артқа · N жазба · F экран · R қайта · A авто'; document.body.appendChild(hint);
    setTimeout(function () { hint.style.opacity = 0; }, 4500);
    var h0 = parseInt(location.hash.slice(1), 10);
    go(h0 > 0 ? h0 - 1 : 0, false);
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var K = e.key, used = true;
      if (K === 'ArrowRight' || K === ' ' || K === 'PageDown' || K === 'Enter' || K === 'ArrowDown') next();
      else if (K === 'ArrowLeft' || K === 'PageUp' || K === 'Backspace' || K === 'ArrowUp') prev();
      else if (K === 'Home') { S.auto = false; go(0); } else if (K === 'End') { S.auto = false; go(n - 1, true); }
      else if (K === 'f' || K === 'F') { try { var fsP = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (fsP && fsP.catch) fsP.catch(function () {}); } catch (er) {} }
      else if (K === 'n' || K === 'N') notes.classList.toggle('on');
      else if (K === 'r' || K === 'R') { S.auto = false; go(S.i); }
      else if (K === 'a' || K === 'A') { S.auto = !S.auto; S.cyc = 0; label(); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }   // stops mx.js's own reel key handlers (capture phase, window first)
    }, true);
    var x0 = null;
    window.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    window.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) (dx < 0 ? next : prev)(); });
    window.addEventListener('hashchange', function () { var h = parseInt(location.hash.slice(1), 10); if (h > 0 && h - 1 !== S.i) go(h - 1); });
    MX.ready.then(function () { S.last = performance.now(); render(); requestAnimationFrame(tick); });
    return api;
  }

  /* ------------------------------------------------------------------ X helpers */
  function makeX(reel, scene, sec, cam, c, pal, g) {
    var X = { scene: scene, cam: cam, sec: sec, pal: pal, W: g.W, H: g.H, port: g.port, k: g.k, Z: g.Z, dur: c.dur, ex: c.ex, c: c, n: g.n };
    X.beat = function (i) { return c.beats[i] != null ? c.beats[i] : c.beats[c.beats.length - 1]; };
    X.kt = function (text, at, pace) { var p = pace || c.pace || 200, r = []; words(text).forEach(function (w, i) { r.push(Math.round(at + i * p)); }); return r; };
    X.box = function (css, html, cls, parent) { var e = document.createElement('div'); e.className = 'mxd-a' + (cls ? ' ' + cls : ''); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; (parent || cam).appendChild(e); return e; };
    X.t = function (css, text, cls, parent) { return X.box('line-height:1.05;' + css, esc(text), cls, parent); };
    X.blk = function (parent, css, html, cls) { var e = document.createElement('div'); if (cls) e.className = cls; if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; parent.appendChild(e); return e; };
    X.col = function (css) { return X.box('display:flex;flex-direction:column;justify-content:center;gap:' + px(26 * g.k) + ';' + css); };
    X.img = function (src, x, y, w, h, cls) {
      var e = X.box('left:' + px(x) + ';top:' + px(y) + ';width:' + px(w) + ';height:' + px(h), '', 'mxd-img ' + (cls || ''));
      var im = document.createElement('img'); im.src = src; im.alt = ''; e.appendChild(im); return e;
    };
    X.svg = function (css, inner) { return X.box(css, '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ' + g.W + ' ' + g.H + '" style="overflow:visible">' + inner + '</svg>'); };
    X.fit = function (text, max, width, ratio) { return Math.round(Math.min(max, width / (Math.max(1, String(text).length) * (ratio || .55)))); };
    X.pillW = function (text, fs) { return Math.round(String(text).length * fs * .62 + fs * 1.3); };
    return X;
  }

  /* ================================================================== PRESETS */
  var SANS = 'var(--mx-sans)', COND = 'var(--mx-cond-kk)', SERIF = 'var(--mx-serif-kk)', MONO = 'var(--mx-mono-kk)', HAND = 'var(--mx-hand)';

  /* 1. HOOK (noir) — rack-focus hero rise (Dd9 0.10), headline settle outQuart 1150, red bar wipe 1000 ease, typed caption, giant DOF word outExpo */
  register('hook', { palette: 'noir', dur: 7600, beats: [0, 2600], cam: { from: 1.5, in: 1500, origin: '50% 55%' } }, function (X, c) {
    var S = X.scene, P = X.pal, Z = X.Z, k = X.k, W = X.W, H = X.H, t1 = X.beat(1);
    if (c.giant) {
      var gs = X.fit(c.giant, 560 * k, W * .96, .5);
      var gw = X.t('left:0;width:' + W + 'px;text-align:center;top:' + px(H * (X.port ? .34 : .5)) + ';font:700 ' + px(gs) + '/1 ' + COND + ';text-transform:uppercase;color:' + P.red + ';filter:blur(14px)', c.giant);
      S.anim(gw, { x: [[300, W * .55], [920, 0, 'outExpo']], opacity: [[300, 0], [340, .62]] });
    }
    if (c.hero) {
      var h = X.img(c.hero, Z.obj.x, Z.obj.y, Z.obj.w, Z.obj.h, 'mxd-sh');
      S.anim(h, { y: [[0, H * .42], [550, 0, 'outCubic']], blur: [[0, 30], [650, 0, 'linear']], scale: [[0, 1.33], [275, 1, 'out']], opacity: [[0, 0], [90, 1]] }, { origin: '50% 100%' });
    }
    var col = X.col('left:' + Z.txt.x + 'px;top:' + Z.txt.y + 'px;width:' + Z.txt.w + 'px;height:' + Z.txt.h + 'px;z-index:3');
    var hl = X.blk(col, 'font:800 ' + px(108 * k) + '/1.04 ' + SANS + ';color:' + P.ink, esc(c.headline));
    var bar = X.blk(col, 'height:' + px(12 * k) + ';width:' + px(300 * k) + ';background:' + P.red);
    var cap = X.blk(col, 'font:400 ' + px(32 * k) + '/1.35 ' + MONO + ';color:' + P.dim, esc(c.caption));
    S.anim(hl, { scale: [[0, 1.5], [1150, 1, 'outQuart']] }, { origin: '0% 50%' });
    S.karaoke(hl, c.times || X.kt(c.headline, 250, c.pace || 170), { from: P.mute, to: P.ink, dur: 150 });
    S.anim(bar, { clipR: [[900, 100], [1900, 0, 'ease']] });
    S.typeChars(cap, { at: t1, per: 45, dur: 120 });
  });

  /* 2. PILL + KARAOKE (cream) — pill grows from a dot, anchored left, inOut 420 (DYw 0.03); karaoke title; paragraph; breathing props; dots; construction circles */
  register('pillKaraoke', { palette: 'cream', dur: 8400, beats: [0, 3000], cam: { from: 1.4, in: 1500, origin: '70% 50%' } }, function (X, c) {
    var S = X.scene, P = X.pal, Z = X.Z, k = X.k, W = X.W, H = X.H, t1 = X.beat(1), d = Math.min(Z.obj.w, Z.obj.h) * .96;
    var ox = Z.obj.x + Z.obj.w / 2, oy = Z.obj.y + Z.obj.h / 2;
    var ring = X.svg('left:0;top:0;width:' + W + 'px;height:' + H + 'px',
      '<g fill="none" stroke="' + P.line + '" stroke-width="1.5"><circle cx="' + ox + '" cy="' + oy + '" r="' + d / 2 + '"/><circle cx="' + ox + '" cy="' + oy + '" r="' + d * .34 + '"/><path d="M' + (ox - d / 2 - 40) + ' ' + oy + 'H' + (ox + d / 2 + 40) + 'M' + ox + ' ' + (oy - d / 2 - 40) + 'V' + (oy + d / 2 + 40) + '"/></g>');
    S.draw(ring, { at: 150, dur: 900, ease: 'outCubic' });
    if (c.hero) { var hi = X.img(c.hero, ox - d * .3, oy - d * .3, d * .6, d * .6, 'mxd-sh'); S.anim(hi, { scale: [[0, 1.3], [1300, 1, 'outCubic']], opacity: [[0, 0], [150, 1]] }); }
    var fs = 56 * k, pw = X.pillW(c.pill || '', fs);
    var col = X.col('left:' + Z.txt.x + 'px;top:' + Z.txt.y + 'px;width:' + Z.txt.w + 'px;height:' + Z.txt.h + 'px;gap:' + px(30 * k) + ';justify-content:center');
    var dots = c.dots || 4, page = c.page || 1, dh = '';
    for (var i = 1; i <= dots; i++) dh += '<span style="position:relative;margin-right:' + 22 + 'px;font:600 16px/1 ' + SANS + ';color:' + P.dim + '">0' + i + '<i style="position:absolute;left:50%;margin-left:-3px;top:26px;width:6px;height:6px;border-radius:50%;background:' + P.dim + ';opacity:' + (i === page ? 1 : .3) + '"></i></span>';
    var pg = X.blk(col, 'height:44px', dh);
    var pill = X.blk(col, 'width:' + pw + 'px;height:' + px(fs * 1.9) + ';border-radius:999px;background:linear-gradient(180deg,#fa9c00,#f58f2c);box-shadow:inset 0 3px 0 rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:700 ' + px(fs) + '/1 ' + SANS + ';letter-spacing:-.02em', '<span>' + esc(c.pill) + '</span>');
    var title = X.blk(col, 'font:800 ' + px(84 * k) + '/1.06 ' + SANS + ';letter-spacing:-.02em;color:' + P.ink, esc(c.title));
    var body = X.blk(col, 'font:400 ' + px(32 * k) + '/1.48 ' + SANS + ';color:' + P.dim, esc(c.body));
    S.anim(pg, { y: [[0, 37], [1100, 0, 'outCubic']], opacity: [[0, 0], [200, 1]] });
    S.anim(pill, { scale: [[30, .03], [450, 1, 'inOut']], opacity: [[0, 0], [31, 1, 'step']] }, { origin: '0% 50%' });
    S.anim(pill.firstChild, { opacity: [[300, 0], [480, 1]] });
    S.karaoke(title, c.times || X.kt(c.title, 450, c.pace || 190), { from: P.mute, to: P.ink, dur: 170, ease: 'linear' });
    S.anim(body, { opacity: [[t1, 0], [t1 + 700, 1, 'outQuad']], y: [[t1, 28], [t1 + 700, 0, 'outCubic']] });
    (c.props || []).forEach(function (p) {
      var im = X.img(p.src, p.x, p.y, p.w, p.h, 'mxd-sh'), e = p.edge || 'left', ax = (e === 'left' || e === 'right') ? 'x' : 'y', sg = (e === 'left' || e === 'top') ? -1 : 1, off = sg * (ax === 'x' ? p.w : p.h) * .9, ch = {};
      ch[ax] = [[0, off], [1100, 0, 'outCubic'], [X.dur, off * .3, 'linear'], [X.dur + X.ex, off * .75, 'inQuad']];
      S.anim(im, ch);
    });
  });

  /* 3. STATEMENT OVER OBJECT (cream) — hero cut-out over an orange card, shadowed white text, gradient key words, DOF word outExpo, window-blind shadows */
  register('statement', { palette: 'cream', dur: 7600, beats: [0, 2400], cam: { from: 1.45, in: 1500, origin: '50% 45%' } }, function (X, c) {
    var S = X.scene, P = X.pal, W = X.W, H = X.H, k = X.k, t1 = X.beat(1), cx = W / 2;
    var hh = X.port ? H * .46 : H * .9, hy = X.port ? 150 : 40, cw = hh * .52;
    var bands = X.box('left:0;top:0;width:' + W + 'px;height:' + H + 'px');
    [.12, .34, .56, .8].forEach(function (f) { X.box('left:' + px(W * f) + ';top:' + px(-H * .4) + ';width:120px;height:' + px(H * 2.6) + ';background:rgba(110,70,30,.12);filter:blur(40px);transform:rotate(-35deg)', '', '', bands); });
    S.anim(bands, { x: [[0, 0], [X.dur + X.ex, 60, 'linear']] });
    X.box('left:0;width:' + W + 'px;height:1.5px;top:' + px(H * .72) + ';background:' + P.line); X.box('left:0;width:' + W + 'px;height:1.5px;top:' + px(H * .72 + 12) + ';background:' + P.line);
    if (c.dof) {
      var ds = X.fit(c.dof, 330 * (X.port ? .8 : 1), W * .8, .56);
      var dw = X.t('right:' + px(W * .14) + ';top:' + px(H * (X.port ? .52 : .56)) + ';font:800 ' + px(ds) + '/1 ' + SANS + ';color:#f6a46a;filter:blur(7px)', c.dof);
      S.anim(dw, { x: [[t1 + 300, W * .5], [t1 + 920, 0, 'outExpo']], y: [[X.dur - 600, 0], [X.dur + X.ex, 300, 'inQuad']], opacity: [[t1 + 300, 0], [t1 + 330, .7]] });
    }
    var card = X.box('left:' + px(cx - cw / 2) + ';top:' + px(hy + hh * .12) + ';width:' + px(cw) + ';height:' + px(hh * .76) + ';background:#fa8640');
    S.anim(card, { y: [[0, 320], [990, 0, 'outExpo']], opacity: [[0, 0], [60, 1]] });
    if (c.hero) {
      var hero = X.img(c.hero, cx - hh / 2, hy, hh, hh, 'mxd-sh');
      S.anim(hero, { y: [[0, 60], [900, 0, 'outCubic']], opacity: [[0, 0], [150, 1]], x: [[X.dur - 100, 0], [X.dur + X.ex, -110, 'std']] });
    }
    var l1 = X.t('left:' + px(W * .05) + ';width:' + px(W * .9) + ';text-align:center;top:' + px(H * (X.port ? .66 : .765)) + ';font:800 ' + px(80 * k) + '/1.05 ' + SANS + ';color:#f7f5ef;text-shadow:0 4px 14px rgba(0,0,0,.45)', c.line);
    S.karaoke(l1, X.kt(c.line, 250, c.pace || 160), { from: '#f7f5ef', to: '#f7f5ef', dur: 1, fade: 150, blur: 6 });
    if (c.key) {
      var kl = X.t('left:' + px(W * .05) + ';width:' + px(W * .9) + ';text-align:center;top:' + px(H * (X.port ? .66 : .765) + 92 * k) + ';font:800 ' + px(88 * k) + '/1.05 ' + SANS, c.key, 'mxd-gk');
      S.karaoke(kl, X.kt(c.key, t1 + 100, 150), { from: '#ff8a2a', to: '#ff8a2a', dur: 1, fade: 150, blur: 6 });
      Array.prototype.forEach.call(kl.querySelectorAll('.mx-w'), function (w) { S.anim(w, { grad: [[t1 + 400, 0], [t1 + 720, 1, 'inOut']] }); });
    }
  });

  /* 4. IMPACT (noir) — hero pull-back outExpo, decoded label, tracking tighten + contrast ramp + blur->sharp title, gold gradient keyword */
  register('impact', { palette: 'noir', dur: 7400, beats: [0, 2300], cam: { from: 1.3, in: 1400, ease: 'outExpo', origin: '35% 55%' } }, function (X, c) {
    var S = X.scene, P = X.pal, Z = X.Z, k = X.k, W = X.W, H = X.H, t1 = X.beat(1);
    if (c.hero) {
      var h = X.img(c.hero, Z.obj.x, Z.obj.y, Z.obj.w, Z.obj.h, 'mxd-sh');
      S.anim(h, { scale: [[0, 1.5], [1300, 1, 'outExpo']], opacity: [[0, 0], [100, 1]] }, { origin: '50% 60%' });
    }
    X.box('left:' + Z.txt.x + 'px;top:' + px(Z.txt.y - 10) + ';width:' + px(Z.txt.w) + ';height:1px;background:' + P.line);
    var lb = X.t('left:' + Z.txt.x + 'px;top:' + px(Z.txt.y + 18) + ';font:700 ' + px(30 * k) + '/1 ' + MONO + ';color:' + P.dim, c.label || '');
    S.decode(lb, { at: 100, dur: 420, charset: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+?' });
    var col = X.col('left:' + Z.txt.x + 'px;top:' + px(Z.txt.y + 80) + ';width:' + Z.txt.w + 'px;height:' + px(Z.txt.h - 80) + ';gap:' + px(10 * k) + ';justify-content:flex-start');
    var fsT = X.fit(c.title || '', 150 * k, Z.txt.w, .5);
    var ti = X.blk(col, 'font:700 ' + px(fsT) + '/1.02 ' + COND + ';text-transform:uppercase;color:' + P.ink + ';white-space:nowrap', esc(c.title));
    var key = X.blk(col, 'font:700 ' + px(X.fit(c.key || '', 190 * k, Z.txt.w, .5)) + '/1.02 ' + COND + ';text-transform:uppercase;white-space:nowrap;width:max-content', esc(c.key), 'mxd-gold');
    var sub = X.blk(col, 'margin-top:' + px(24 * k) + ';font:300 ' + px(38 * k) + '/1.35 ' + SANS + ';color:' + P.dim, esc(c.sub));
    S.anim(ti, { opacity: [[160, 0], [260, 1]], color: [[160, '#8a8a8a'], [460, '#fdfbfc', 'linear']], blur: [[160, 10], [460, 0, 'linear']], ls: [[260, .08], [700, 0, 'outQuad']] });
    S.anim(key, { opacity: [[t1, 0], [t1 + 100, 1]], blur: [[t1, 8], [t1 + 100, 0]], sx: [[t1, .8], [t1 + 340, 1, 'outQuad']] }, { origin: '0% 50%' });
    S.anim(sub, { opacity: [[t1 + 400, 0], [t1 + 900, 1, 'outQuad']], y: [[t1 + 400, 24], [t1 + 900, 0, 'outCubic']] });
  });

  /* 5. CONNECT TWO (cream) — two objects slide in from both sides (outCubic / outQuart + autoMB), connector lines draw on, mono labels, pill karaoke */
  register('connectTwo', { palette: 'cream', dur: 9000, beats: [0, 2700, 5500], cam: { from: 1.6, in: 1600, origin: '50% 50%' } }, function (X, c) {
    var S = X.scene, P = X.pal, k = X.k, W = X.W, H = X.H, t1 = X.beat(1), t2 = X.beat(2), a = c.a || {}, b = c.b || {};
    var ow = X.port ? W * .4 : W * .22, oh = ow * .95, oy = X.port ? H * .34 : H * .27, ax = X.port ? W * .08 : W * .16, bx = W - ax - ow;
    var big = X.box('left:' + px(W * .5 - H * .45) + ';top:' + px(H * .5 - H * .45) + ';width:' + px(H * .9) + ';height:' + px(H * .9) + ';border:1.5px solid ' + P.line + ';border-radius:50%');
    var A = X.img(a.src, ax, oy, ow, oh, 'mxd-sh'), B = X.img(b.src, bx, oy, ow, oh, 'mxd-sh');
    S.anim(A, { x: [[40, -ow * 2.2], [680, 0, 'outCubic']] }, { autoMB: { k: .5, axis: 'x', max: 60 } });
    S.anim(B, { x: [[80, ow * 2.2], [600, 0, 'outQuart']] }, { autoMB: { k: .5, axis: 'x', max: 60 } });
    var ly = oy + oh + 64 * k, acx = ax + ow / 2, bcx = bx + ow / 2, lf = 34 * k;
    var ln = X.svg('left:0;top:0;width:' + W + 'px;height:' + H + 'px', '<g fill="none" stroke="' + P.hot + '" stroke-width="2.5" stroke-linejoin="round"><path d="M' + acx + ' ' + (oy + oh + 10) + 'V' + ly + 'H' + bcx + 'V' + (oy + oh + 10) + '"/></g><circle cx="' + acx + '" cy="' + (oy + oh + 10) + '" r="4" fill="' + P.hot + '"/><circle cx="' + bcx + '" cy="' + (oy + oh + 10) + '" r="4" fill="' + P.hot + '"/>');
    S.draw(ln, { at: 260, dur: 420, ease: 'outCubic' });
    [[a.label, acx], [b.label, bcx]].forEach(function (p, i) {
      var l = X.t('left:' + px(p[1] - 220) + ';width:440px;text-align:center;top:' + px(ly + 22) + ';font:700 ' + px(lf) + '/1 ' + MONO + ';color:' + P.ink, p[0] || '');
      S.typeChars(l, { at: 480 + i * 100, per: 70, dur: 130 });
    });
    if (c.top) { var tp = X.t('left:0;width:' + W + 'px;text-align:center;top:' + px(H * .1) + ';font:400 ' + px(54 * k) + '/1 ' + SANS + ';color:#261c1a', c.top); S.decode(tp, { at: 330, dur: 320 }); }
    var fs = 58 * k, pw = X.pillW(c.text || '', fs);
    var pill = X.box('left:' + px((W - pw) / 2) + ';top:' + px(H * (X.port ? .16 : .18)) + ';width:' + pw + 'px;height:' + px(fs * 1.7) + ';border-radius:999px;background:linear-gradient(180deg,#fa9b01,#f96e06);box-shadow:0 10px 22px rgba(250,110,6,.28),inset 0 2px 0 rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;font:600 ' + px(fs) + '/1 ' + SANS + ';color:#fff;white-space:pre', '<span>' + esc(c.text) + '</span>');
    S.anim(pill, { opacity: [[t1, 0], [t1 + 70, 1]] });
    S.karaoke(pill.firstChild, X.kt(c.text, t1 + 80, c.pace || 150), { from: 'rgba(255,255,255,.35)', to: '#ffffff', dur: 120, fade: 60, blur: 3 });
    var body = X.t('left:' + px(W * .1) + ';width:' + px(W * .8) + ';text-align:center;top:' + px(H * (X.port ? .76 : .86)) + ';font:400 ' + px(32 * k) + '/1.45 ' + SANS + ';color:#2c2420', c.body);
    S.anim(body, { opacity: [[t2, 0], [t2 + 500, 1]], y: [[t2, 30], [t2 + 500, 0, 'outCubic']] });
  });

  /* 6. EDITORIAL QUOTE (cream poster) — layout furniture, big quote mark, karaoke sentence, inverted marker, blur-punch zoom (Dd9 12.25), script write-on */
  register('editorialQuote', { palette: 'cream', dur: 9400, beats: [0, 5600], cam: { from: 1.3, in: 1500, origin: '50% 50%' } }, function (X, c) {
    var S = X.scene, P = X.pal, k = X.k, W = X.W, H = X.H, t1 = X.beat(1), sx = W * .08;
    MX.furniture(X.cam, { rails: [{ x: W * .035, y: H * .2, h: H * .6, text: c.rail || 'MARVIX · ПОСТЕР · 16:9' }], barcode: { x: W - sx - 150, y: H - H * .045 - 46, w: 150, h: 34, color: P.ink },
      tabs: [{ text: c.tag || '004', x: W - sx - 70, y: H * .045 }], ticks: { x: sx, y: H * .94, n: 40, step: 12, len: 12, dir: 'h' } });
    var grp = X.box('left:0;top:0;width:' + W + 'px;height:' + H + 'px');
    var qm = X.t('left:' + px(W * .075) + ';top:' + px(H * .09) + ';font:700 ' + px(480 * k) + '/1 ' + SERIF + ';color:' + P.acc2, '“', '', grp);
    S.anim(qm, { scale: [[0, .5], [450, 1, 'outCubic']], opacity: [[0, 0], [150, 1]] }, { origin: '30% 70%' });
    var q = c.quote || '', html = esc(q);
    if (c.mark && q.indexOf(c.mark) >= 0) html = esc(q.slice(0, q.indexOf(c.mark))) + '<span class="mxd-mk" style="display:inline-block">' + esc(c.mark) + '</span>' + esc(q.slice(q.indexOf(c.mark) + c.mark.length));
    var qt = X.box('left:' + px(W * .12) + ';top:' + px(H * (X.port ? .28 : .3)) + ';width:' + px(W * .76) + ';font:italic 600 ' + px(76 * k) + '/1.2 ' + SERIF + ';color:' + P.ink + ';letter-spacing:-.01em', html, '', grp);
    var kt = c.times || X.kt(q, 500, c.pace || 215);
    S.karaoke(qt, kt, { from: P.mute, to: P.ink, dur: 160 });
    var mkEl = qt.querySelector('.mxd-mk');
    if (mkEl) S.marker(mkEl, { at: kt[kt.length - 1] + 500, dur: 600, ease: 'std', color: P.ink, mode: 'invert' });
    var au = X.t('left:' + px(W * .12) + ';top:' + px(H * (X.port ? .68 : .67)) + ';font:700 ' + px(24 * k) + '/1 ' + MONO + ';letter-spacing:.1em;text-transform:uppercase;color:' + P.dim, c.author || '', '', grp);
    S.anim(au, { opacity: [[t1 + 200, 0], [t1 + 450, 1]], x: [[t1 + 200, -30], [t1 + 650, 0, 'outCubic']] });
    var sc = X.t('left:' + px(W * .12) + ';top:' + px(H * (X.port ? .72 : .72)) + ';font:700 ' + px(130 * k) + '/1 ' + HAND + ';color:' + P.red + ';transform-origin:0 50%', c.script || '', '', grp);
    S.anim(sc, { clipR: [[t1 + 450, 100], [t1 + 1350, 0, 'linear']], rot: [[0, -4]] }, { origin: '0% 50%' });
    // blur-punch: blur in 130 ms, cut to +16 % while blurred, blur out 200 ms (stays punched in)
    S.anim(grp, { blur: [[t1, 0], [t1 + 130, 10, 'inQuad'], [t1 + 330, 0, 'outQuad']], scale: [[t1 + 130, 1], [t1 + 130.5, 1.16, 'step']] }, { origin: '45% 45%' });
  });

  /* 7. CONCRETE STOP (concrete grey) — object in a spec frame with barcode/labels, serif title word by word, giant condensed word letters L->R */
  register('concreteStop', { palette: 'concrete', dur: 8200, beats: [0, 3200], cam: { from: 1.35, in: 1500, origin: '30% 50%' } }, function (X, c) {
    var S = X.scene, P = X.pal, Z = X.Z, k = X.k, W = X.W, H = X.H, t1 = X.beat(1), o = Z.obj, sp = c.spec || ['ОБЪЕКТ / 001', 'ЕРЕЖЕ', '№ 09'];
    if (c.giant) {
      var gs = X.fit(c.giant, 420 * k, W * .92, .5);
      var gw = X.t('left:0;width:' + W + 'px;text-align:center;top:' + px(H * (X.port ? .5 : .56)) + ';font:700 ' + px(gs) + '/1 ' + COND + ';text-transform:uppercase;color:#121212;white-space:nowrap', c.giant);
      S.typeChars(gw, { at: t1, per: 50, dur: 140, fromY: 0, fromScale: 1.15, fromBlur: 3 });
    }
    var fx = o.x + 30, fy = o.y + 50, fw = o.w - 60, fh = o.h - (X.port ? 60 : 190);
    var fr = X.svg('left:0;top:0;width:' + W + 'px;height:' + H + 'px', '<g fill="none" stroke="' + P.ink + '" stroke-width="2"><rect x="' + fx + '" y="' + fy + '" width="' + fw + '" height="' + fh + '"/></g><g stroke="' + P.acc + '" stroke-width="5" fill="none"><path d="M' + fx + ' ' + (fy + 46) + 'V' + fy + 'H' + (fx + 46) + 'M' + (fx + fw - 46) + ' ' + (fy + fh) + 'H' + (fx + fw) + 'V' + (fy + fh - 46) + '"/></g>');
    S.draw(fr, { at: 100, dur: 800, ease: 'outCubic' });
    MX.furniture(X.cam, { barcode: { x: fx + fw - 170, y: fy + 18, w: 150, h: 34, color: P.ink }, tabs: [{ text: sp[1], x: fx + fw - 90, y: fy - 40 }] });
    var lt = X.t('left:' + px(fx) + ';top:' + px(fy - 30) + ';color:' + P.ink, sp[0], 'mxd-micro'); var lb = X.t('left:' + px(fx) + ';top:' + px(fy + fh + 26) + ';color:' + P.ink, sp[2], 'mxd-micro');
    lt.style.fontSize = lb.style.fontSize = '16px'; S.anim(lt, { opacity: [[300, 0], [600, .6]] }); S.anim(lb, { opacity: [[300, 0], [600, .6]] });
    if (c.object) {
      var pad = 36, im = X.img(c.object, fx + pad, fy + pad, fw - 2 * pad, fh - 2 * pad, 'mxd-sh');
      S.anim(im, { scale: [[0, 1.25], [1100, 1, 'outCubic']], opacity: [[0, 0], [160, 1]] });
    }
    var ti = X.t('left:' + Z.txt.x + 'px;top:' + px(Z.txt.y) + ';width:' + Z.txt.w + 'px;font:600 italic ' + px(88 * k) + '/1.1 ' + SERIF + ';color:' + P.ink, c.title);
    S.karaoke(ti, c.times || X.kt(c.title, 700, c.pace || 260), { from: P.mute, to: P.ink, dur: 200 });
    var ul = X.box('left:' + Z.txt.x + 'px;top:' + px(Z.txt.y - 26) + ';width:' + px(140 * k) + ';height:8px;background:' + P.acc); S.anim(ul, { clipR: [[400, 100], [800, 0, 'ease']] });
  });

  /* 8. PHONE PROOF (white) — phone flip-in + settle outExpo (DZ 12.05), push-in std, orange marker sweep 900 std (DZ 13.10) */
  register('phoneProof', { palette: 'white', dur: 8000, beats: [0, 3000], cam: { from: 1.0, in: 1000, origin: '50% 50%' } }, function (X, c) {
    var S = X.scene, P = X.pal, Z = X.Z, k = X.k, W = X.W, H = X.H, t1 = X.beat(1), sr = c.screen || {};
    var grp = X.box('left:0;top:0;width:' + W + 'px;height:' + H + 'px');
    var ph = X.port ? Math.min(Z.obj.h, 820) : Z.obj.h - 20, pw = ph * .49, px0 = Z.obj.x + (Z.obj.w - pw) / 2, py0 = Z.obj.y + (Z.obj.h - ph) / 2;
    var lines = (sr.lines || ['', '']).map(function (l) { return '<div style="height:' + px(ph * .018) + ';border-radius:99px;background:#e6e3de;width:' + (60 + Math.round(l.length % 4) * 10) + '%"></div>'; }).join('');
    var phone = X.box('left:' + px(px0) + ';top:' + px(py0) + ';width:' + px(pw) + ';height:' + px(ph) + ';border-radius:' + px(pw * .14) + ';background:#0e0e0e;box-shadow:0 40px 70px rgba(0,0,0,.28);padding:' + px(pw * .035) + ';box-sizing:border-box', '', '', grp);
    var scr = X.blk(phone, 'width:100%;height:100%;border-radius:' + px(pw * .11) + ';background:#fff;overflow:hidden;display:flex;flex-direction:column;gap:' + px(ph * .02) + ';padding:' + px(pw * .07) + ';box-sizing:border-box',
      '<div style="display:flex;align-items:center;gap:10px;font:700 ' + px(pw * .06) + '/1 ' + SANS + ';color:#111"><i style="width:' + px(pw * .11) + ';height:' + px(pw * .11) + ';border-radius:50%;background:linear-gradient(135deg,#fa8c00,#fc5c00)"></i>' + esc(sr.name || '@marvix') + '</div>' +
      '<div style="flex:1;border-radius:' + px(pw * .05) + ';background:linear-gradient(160deg,#ffb347,#fa8c00 60%,#fc5c00);display:flex;align-items:center;justify-content:center;font:800 ' + px(pw * .3) + '/1 ' + SANS + ';color:#fff;text-shadow:0 4px 12px rgba(0,0,0,.2)">' + esc(sr.stat || '9') + '</div>' +
      '<div style="font:700 ' + px(pw * .065) + '/1.2 ' + SANS + ';color:#111">' + esc(sr.sub || '') + '</div>' + lines);
    S.anim(phone, { ry: [[0, -75], [1700, 0, 'outExpo']], scale: [[0, 1.9], [1700, 1, 'outExpo']], rot: [[0, 12], [1700, -4, 'outExpo']], opacity: [[0, 0], [120, 1]], y: [[0, H * .3], [1700, 0, 'outExpo']] }, { origin: '50% 50%' });
    var col = X.col('left:' + Z.txt.x + 'px;top:' + Z.txt.y + 'px;width:' + Z.txt.w + 'px;height:' + Z.txt.h + 'px');
    var q = c.text || '', key = c.key || '', i = key ? q.indexOf(key) : -1;
    var html = i >= 0 ? esc(q.slice(0, i)) + '<span class="mxd-mk" style="display:inline-block">' + esc(key) + '</span>' + esc(q.slice(i + key.length)) : esc(q);
    var tx = X.blk(col, 'font:800 ' + px(88 * k) + '/1.1 ' + SANS + ';letter-spacing:-.02em;color:' + P.ink, html);
    var nt = X.blk(col, 'font:400 ' + px(26 * k) + '/1.4 ' + MONO + ';color:' + P.dim, esc(c.note));
    S.karaoke(tx, c.times || X.kt(q, 700, c.pace || 200), { from: P.mute, to: P.ink, dur: 160 });
    var mk = tx.querySelector('.mxd-mk'); if (mk) S.marker(mk, { at: t1, dur: 900, ease: 'std', color: P.acc });
    S.anim(nt, { opacity: [[t1 + 500, 0], [t1 + 900, 1]], y: [[t1 + 500, 20], [t1 + 900, 0, 'outCubic']] });
    S.anim(grp, { scale: [[t1, 1], [t1 + 1000, 1.06, 'std']] }, { origin: '30% 50%' });
  });

  /* 9. FINALE (black) — fade from black 1.6 s LINEAR (DB 68.3), karaoke quote, oval vignette, long hold, no exit */
  register('finale', { palette: 'black', dur: 9600, beats: [0, 4800], cam: { from: 1.08, in: 2000, origin: '50% 50%', breathe: .03 } }, function (X, c) {
    var S = X.scene, P = X.pal, k = X.k, W = X.W, H = X.H, t1 = X.beat(1);
    var q = X.t('left:' + px(W * .12) + ';width:' + px(W * .76) + ';text-align:center;top:' + px(H * (X.port ? .34 : .3)) + ';font:italic 600 ' + px(88 * k) + '/1.2 ' + SERIF + ';color:' + P.ink, c.quote);
    S.karaoke(q, c.times || X.kt(c.quote, 1500, c.pace || 250), { from: P.mute, to: P.ink, dur: 170 });
    var ln = X.svg('left:0;top:0;width:' + W + 'px;height:' + H + 'px', '<path d="M' + W * .44 + ' ' + H * (X.port ? .62 : .68) + 'H' + W * .56 + '" stroke="' + P.red + '" stroke-width="3" fill="none"/>');
    S.draw(ln, { at: t1, dur: 500, ease: 'outCubic' });
    var au = X.t('left:0;width:' + W + 'px;text-align:center;top:' + px(H * (X.port ? .64 : .71)) + ';font:700 ' + px(26 * k) + '/1 ' + MONO + ';letter-spacing:.16em;text-transform:uppercase;color:' + P.dim, c.author || '');
    S.typeChars(au, { at: t1 + 200, per: 45, dur: 120 });
    var cta = X.t('left:0;width:' + W + 'px;text-align:center;top:' + px(H * (X.port ? .72 : .8)) + ';font:600 ' + px(42 * k) + '/1.2 ' + SANS + ';color:' + P.ink, c.cta || '');
    S.anim(cta, { opacity: [[t1 + 900, 0], [t1 + 1500, 1]], y: [[t1 + 900, 20], [t1 + 1500, 0, 'outCubic']] });
    var ov = X.box('left:0;top:0;width:100%;height:100%;pointer-events:none;background:radial-gradient(ellipse 62% 56% at 50% 50%,rgba(0,0,0,0) 40%,rgba(0,0,0,.92) 100%)');
    ov.style.zIndex = 31;
    var bl = document.createElement('div'); bl.className = 'mx-black'; bl.style.zIndex = 60; X.sec.appendChild(bl);
    S.anim(bl, { opacity: [[0, 1], [1600, 0, 'linear']] });
  });

  global.MXDeck = { create: create, register: register, presets: PRESETS, palettes: PAL, esc: esc };
})(window);
